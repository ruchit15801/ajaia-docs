import crypto from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import multer from "multer";
import { z } from "zod";
import { createAuthMiddleware } from "../auth.js";
import { MAX_UPLOAD_BYTES, parseUploadedFile } from "../importer.js";
import { sanitizeDocumentHtml } from "../sanitize.js";

type AccessRole = "owner" | "editor" | "viewer";

interface DocumentRow {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  owner_name: string;
  owner_email: string;
}

interface ShareRow {
  user_id: string;
  name: string;
  email: string;
  role: "editor" | "viewer";
  created_at: string;
}

const createDocSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().max(500_000).optional()
});

const updateDocSchema = z
  .object({
    title: z.string().trim().min(1, "Document title cannot be empty.").max(160).optional(),
    content: z.string().max(500_000, "Document is too large.").optional()
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: "Provide a title or content to update."
  });

const shareSchema = z.object({
  email: z.string().trim().email("Enter a valid collaborator email."),
  role: z.enum(["editor", "viewer"])
});

function loadDocumentAccess(
  db: Database.Database,
  docId: string,
  userId: string
): { doc: DocumentRow; accessRole: AccessRole } | { missing: true } | { forbidden: true } {
  const doc = db
    .prepare(
      `SELECT d.id, d.title, d.content, d.owner_id, d.created_at, d.updated_at,
              u.name AS owner_name, u.email AS owner_email
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       WHERE d.id = ?`
    )
    .get(docId) as DocumentRow | undefined;

  if (!doc) {
    return { missing: true };
  }

  if (doc.owner_id === userId) {
    return { doc, accessRole: "owner" };
  }

  const share = db
    .prepare("SELECT role FROM document_shares WHERE document_id = ? AND user_id = ?")
    .get(docId, userId) as { role: "editor" | "viewer" } | undefined;

  if (!share) {
    return { forbidden: true };
  }

  return { doc, accessRole: share.role };
}

function listDocumentShares(db: Database.Database, docId: string) {
  const rows = db
    .prepare(
      `SELECT s.user_id, u.name, u.email, s.role, s.created_at
       FROM document_shares s
       JOIN users u ON u.id = s.user_id
       WHERE s.document_id = ?
       ORDER BY u.name ASC`
    )
    .all(docId) as ShareRow[];

  return rows.map((row) => ({
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at
  }));
}

function formatDocument(
  doc: DocumentRow,
  accessRole: AccessRole,
  shares: ReturnType<typeof listDocumentShares>
) {
  return {
    id: doc.id,
    title: doc.title,
    content: doc.content,
    ownerId: doc.owner_id,
    ownerName: doc.owner_name,
    ownerEmail: doc.owner_email,
    accessRole,
    shares,
    createdAt: doc.created_at,
    updatedAt: doc.updated_at
  };
}

export function createDocsRouter(db: Database.Database): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(db);
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES }
  });

  router.use(requireAuth);

  router.get("/", (req, res) => {
    const scope = typeof req.query.scope === "string" ? req.query.scope : "all";
    const search = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const userId = req.user!.id;

    const rows = db
      .prepare(
        `SELECT d.id, d.title, d.owner_id, d.created_at, d.updated_at,
                u.name AS owner_name, u.email AS owner_email,
                CASE WHEN d.owner_id = ? THEN 'owner' ELSE s.role END AS access_role,
                (SELECT COUNT(*) FROM document_shares ds WHERE ds.document_id = d.id) AS share_count
         FROM documents d
         JOIN users u ON u.id = d.owner_id
         LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = ?
         WHERE d.owner_id = ? OR s.user_id = ?
         ORDER BY d.updated_at DESC`
      )
      .all(userId, userId, userId, userId) as Array<{
      id: string;
      title: string;
      owner_id: string;
      created_at: string;
      updated_at: string;
      owner_name: string;
      owner_email: string;
      access_role: AccessRole;
      share_count: number;
    }>;

    const filtered = rows.filter((row) => {
      if (scope === "owned" && row.access_role !== "owner") {
        return false;
      }
      if (scope === "shared" && row.access_role === "owner") {
        return false;
      }
      if (search && !row.title.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    res.json({
      documents: filtered.map((row) => ({
        id: row.id,
        title: row.title,
        ownerId: row.owner_id,
        ownerName: row.owner_name,
        ownerEmail: row.owner_email,
        accessRole: row.access_role,
        shareCount: row.share_count,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      })),
      counts: {
        all: rows.length,
        owned: rows.filter((r) => r.access_role === "owner").length,
        shared: rows.filter((r) => r.access_role !== "owner").length
      }
    });
  });

  router.post("/", (req, res) => {
    const parsed = createDocSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid document payload." });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const title = parsed.data.title || "Untitled document";
    const content = sanitizeDocumentHtml(parsed.data.content ?? "<p></p>");

    db.prepare(
      "INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(id, title, content, req.user!.id, now, now);

    const created = loadDocumentAccess(db, id, req.user!.id);
    if ("doc" in created) {
      res.status(201).json({
        document: formatDocument(created.doc, created.accessRole, [])
      });
      return;
    }

    res.status(500).json({ error: "Document could not be loaded after creation." });
  });

  router.post(
    "/import",
    (req: Request, res: Response, next: NextFunction) => {
      upload.single("file")(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
          res.status(400).json({ error: "File exceeds the 2 MB upload limit." });
          return;
        }
        if (err) {
          res.status(400).json({ error: "File upload failed." });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: "Choose a .txt, .md, or .docx file to upload." });
        return;
      }

      try {
        const imported = await parseUploadedFile(req.file.originalname, req.file.buffer);
        const targetDocId =
          typeof req.body?.documentId === "string" && req.body.documentId.trim().length > 0
            ? req.body.documentId.trim()
            : null;
        const mode = req.body?.mode === "replace" ? "replace" : "append";
        const now = new Date().toISOString();

        if (targetDocId) {
          const access = loadDocumentAccess(db, targetDocId, req.user!.id);
          if ("missing" in access) {
            res.status(404).json({ error: "Target document not found." });
            return;
          }
          if ("forbidden" in access || access.accessRole === "viewer") {
            res.status(403).json({ error: "You do not have edit access to this document." });
            return;
          }

          const combinedHtml =
            mode === "replace" || access.doc.content === "<p></p>"
              ? imported.html
              : sanitizeDocumentHtml(`${access.doc.content}${imported.html}`);

          db.prepare("UPDATE documents SET content = ?, updated_at = ? WHERE id = ?").run(
            combinedHtml,
            now,
            targetDocId
          );

          const updated = loadDocumentAccess(db, targetDocId, req.user!.id);
          if ("doc" in updated) {
            res.status(200).json({
              document: formatDocument(
                updated.doc,
                updated.accessRole,
                listDocumentShares(db, targetDocId)
              )
            });
            return;
          }
        }

        const customTitle =
          typeof req.body?.title === "string" && req.body.title.trim().length > 0
            ? req.body.title.trim().slice(0, 160)
            : imported.suggestedTitle;

        const id = crypto.randomUUID();
        db.prepare(
          "INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).run(id, customTitle, imported.html, req.user!.id, now, now);

        const created = loadDocumentAccess(db, id, req.user!.id);
        if ("doc" in created) {
          res.status(201).json({
            document: formatDocument(created.doc, created.accessRole, [])
          });
          return;
        }

        res.status(500).json({ error: "Imported document could not be loaded." });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not parse uploaded file.";
        res.status(400).json({ error: message });
      }
    }
  );

  router.get("/:id", (req, res) => {
    const access = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("missing" in access) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if ("forbidden" in access) {
      res.status(403).json({ error: "You do not have access to this document." });
      return;
    }

    const shares = listDocumentShares(db, req.params.id);
    res.json({ document: formatDocument(access.doc, access.accessRole, shares) });
  });

  router.patch("/:id", (req, res) => {
    const access = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("missing" in access) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if ("forbidden" in access || access.accessRole === "viewer") {
      res.status(403).json({ error: "Only owners and editors can modify this document." });
      return;
    }

    const parsed = updateDocSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update payload." });
      return;
    }

    const nextTitle = parsed.data.title ?? access.doc.title;
    const nextContent =
      parsed.data.content !== undefined
        ? sanitizeDocumentHtml(parsed.data.content)
        : access.doc.content;
    const now = new Date().toISOString();

    db.prepare("UPDATE documents SET title = ?, content = ?, updated_at = ? WHERE id = ?").run(
      nextTitle,
      nextContent,
      now,
      req.params.id
    );

    const updated = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("doc" in updated) {
      res.json({
        document: formatDocument(updated.doc, updated.accessRole, listDocumentShares(db, req.params.id))
      });
      return;
    }

    res.status(500).json({ error: "Document update could not be verified." });
  });

  router.delete("/:id", (req, res) => {
    const access = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("missing" in access) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if ("forbidden" in access || access.accessRole !== "owner") {
      res.status(403).json({ error: "Only the document owner can delete this document." });
      return;
    }

    db.prepare("DELETE FROM documents WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
  });

  router.post("/:id/shares", (req, res) => {
    const access = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("missing" in access) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if ("forbidden" in access || access.accessRole !== "owner") {
      res.status(403).json({ error: "Only the document owner can manage sharing." });
      return;
    }

    const parsed = shareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid share input." });
      return;
    }

    const target = db
      .prepare("SELECT id, name, email FROM users WHERE lower(email) = ?")
      .get(parsed.data.email.toLowerCase()) as { id: string; name: string; email: string } | undefined;

    if (!target) {
      res.status(404).json({ error: "No user found with that email address." });
      return;
    }

    if (target.id === access.doc.owner_id) {
      res.status(400).json({ error: "The document owner already has full access." });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO document_shares (document_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(document_id, user_id) DO UPDATE SET role = excluded.role`
    ).run(req.params.id, target.id, parsed.data.role, now);

    res.json({ shares: listDocumentShares(db, req.params.id) });
  });

  router.delete("/:id/shares/:targetUserId", (req, res) => {
    const access = loadDocumentAccess(db, req.params.id, req.user!.id);
    if ("missing" in access) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if ("forbidden" in access || access.accessRole !== "owner") {
      res.status(403).json({ error: "Only the document owner can revoke access." });
      return;
    }

    const result = db
      .prepare("DELETE FROM document_shares WHERE document_id = ? AND user_id = ?")
      .run(req.params.id, req.params.targetUserId);

    if (result.changes === 0) {
      res.status(404).json({ error: "Share entry not found." });
      return;
    }

    res.json({ shares: listDocumentShares(db, req.params.id) });
  });

  return router;
}
