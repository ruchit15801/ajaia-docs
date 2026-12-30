import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type Database from "better-sqlite3";
import { createApp } from "../server/app.js";
import { createDatabase, DEMO_PASSWORD } from "../server/db.js";

describe("Ajaia Docs API", () => {
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createDatabase(":memory:");
    app = createApp(db);
  });

  afterEach(() => {
    db.close();
  });

  async function loginAs(email: string) {
    const agent = request.agent(app);
    const res = await agent
      .post("/api/auth/login")
      .send({ email, password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    return agent;
  }

  it("rejects unauthenticated access to documents", async () => {
    const res = await request(app).get("/api/docs");
    expect(res.status).toBe(401);
  });

  it("rejects invalid login credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ruchit.15801@gmail.com", password: "wrong-password" });
    expect(res.status).toBe(401);
  });

  it("creates, renames, updates rich text, and reopens a document", async () => {
    const ruchit = await loginAs("ruchit.15801@gmail.com");

    const createRes = await ruchit
      .post("/api/docs")
      .send({ title: "Sprint Plan" });
    expect(createRes.status).toBe(201);
    const docId = createRes.body.document.id as string;

    const richHtml =
      "<h1>Sprint Plan</h1><p><strong>Bold</strong>, <em>italic</em>, <u>underline</u></p><ul><li><p>Task A</p></li></ul>";

    const patchRes = await ruchit
      .patch(`/api/docs/${docId}`)
      .send({ title: "Sprint Plan v2", content: richHtml });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.document.title).toBe("Sprint Plan v2");

    const getRes = await ruchit.get(`/api/docs/${docId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.document.title).toBe("Sprint Plan v2");
    expect(getRes.body.document.content).toContain("<strong>Bold</strong>");
    expect(getRes.body.document.content).toContain("<u>underline</u>");
    expect(getRes.body.document.content).toContain("<ul>");
  });

  it("enforces owner, editor, viewer, and revoked sharing permissions", async () => {
    const ruchit = await loginAs("ruchit.15801@gmail.com");
    const maya = await loginAs("maya@ajaia.test");
    const liam = await loginAs("liam@ajaia.test");

    const created = await ruchit.post("/api/docs").send({ title: "Shared Spec" });
    const docId = created.body.document.id as string;

    // Unshared collaborator cannot read the document.
    const liamDenied = await liam.get(`/api/docs/${docId}`);
    expect(liamDenied.status).toBe(403);

    // Owner shares with Maya as viewer.
    const shareViewer = await ruchit
      .post(`/api/docs/${docId}/shares`)
      .send({ email: "maya@ajaia.test", role: "viewer" });
    expect(shareViewer.status).toBe(200);

    const mayaSharedList = await maya.get("/api/docs?scope=shared");
    expect(mayaSharedList.status).toBe(200);
    expect(mayaSharedList.body.documents.some((d: { id: string }) => d.id === docId)).toBe(true);

    const mayaRead = await maya.get(`/api/docs/${docId}`);
    expect(mayaRead.status).toBe(200);
    expect(mayaRead.body.document.accessRole).toBe("viewer");

    const mayaEditBlocked = await maya
      .patch(`/api/docs/${docId}`)
      .send({ content: "<p>Blocked edit</p>" });
    expect(mayaEditBlocked.status).toBe(403);

    // Owner upgrades Maya to editor.
    const shareEditor = await ruchit
      .post(`/api/docs/${docId}/shares`)
      .send({ email: "maya@ajaia.test", role: "editor" });
    expect(shareEditor.status).toBe(200);

    const mayaEditAllowed = await maya
      .patch(`/api/docs/${docId}`)
      .send({ content: "<p>Updated by Maya</p>" });
    expect(mayaEditAllowed.status).toBe(200);
    expect(mayaEditAllowed.body.document.content).toContain("Updated by Maya");

    // Editor still cannot delete or manage shares.
    const mayaDeleteBlocked = await maya.delete(`/api/docs/${docId}`);
    expect(mayaDeleteBlocked.status).toBe(403);

    const mayaShareBlocked = await maya
      .post(`/api/docs/${docId}/shares`)
      .send({ email: "liam@ajaia.test", role: "viewer" });
    expect(mayaShareBlocked.status).toBe(403);

    // Owner revokes Maya's access.
    const revoke = await ruchit.delete(`/api/docs/${docId}/shares/user-maya`);
    expect(revoke.status).toBe(200);

    const mayaAfterRevoke = await maya.get(`/api/docs/${docId}`);
    expect(mayaAfterRevoke.status).toBe(403);
  });

  it("imports .md and .txt files and rejects unsupported extensions", async () => {
    const ruchit = await loginAs("ruchit.15801@gmail.com");

    const mdBuffer = Buffer.from("# Release Notes\n\n- Added **import** support\n", "utf8");
    const mdRes = await ruchit
      .post("/api/docs/import")
      .attach("file", mdBuffer, "release-notes.md");

    expect(mdRes.status).toBe(201);
    expect(mdRes.body.document.title).toBe("release-notes");
    expect(mdRes.body.document.content).toContain("<h1>Release Notes</h1>");
    expect(mdRes.body.document.content).toContain("<strong>import</strong>");

    const docId = mdRes.body.document.id as string;
    const txtBuffer = Buffer.from("Follow up paragraph from text file.", "utf8");
    const appendRes = await ruchit
      .post("/api/docs/import")
      .field("documentId", docId)
      .field("mode", "append")
      .attach("file", txtBuffer, "notes.txt");

    expect(appendRes.status).toBe(200);
    expect(appendRes.body.document.content).toContain("Release Notes");
    expect(appendRes.body.document.content).toContain("Follow up paragraph from text file.");

    const pdfBuffer = Buffer.from("%PDF-1.4 fake", "utf8");
    const badRes = await ruchit
      .post("/api/docs/import")
      .attach("file", pdfBuffer, "brief.pdf");
    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toContain(".txt, .md, .docx");
  });

  it("strips unsafe HTML tags and event handlers on save", async () => {
    const ruchit = await loginAs("ruchit.15801@gmail.com");
    const created = await ruchit.post("/api/docs").send({
      title: "Security check",
      content: '<p onclick="alert(1)">Hello</p><script>alert(2)</script>'
    });
    expect(created.status).toBe(201);
    expect(created.body.document.content).toBe("<p>Hello</p>");
  });
});
