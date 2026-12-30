import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { hashPassword } from "./auth.js";

export const DEMO_USERS = [
  {
    id: "user-ruchit",
    name: "Ruchit Lukhi",
    email: "ruchit.15801@gmail.com"
  },
  {
    id: "user-maya",
    name: "Maya Patel",
    email: "maya@ajaia.test"
  },
  {
    id: "user-liam",
    name: "Liam Chen",
    email: "liam@ajaia.test"
  }
] as const;

export const DEMO_PASSWORD = "ajaia-demo-2026";

export function createDatabase(dbPath: string): Database.Database {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_shares (
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('editor', 'viewer')),
      created_at TEXT NOT NULL,
      PRIMARY KEY (document_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);
  `);

  seedInitialData(db);
  return db;
}

function seedInitialData(db: Database.Database): void {
  const row = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (row.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  const insertUser = db.prepare(
    "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  const insertDoc = db.prepare(
    "INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertShare = db.prepare(
    "INSERT INTO document_shares (document_id, user_id, role, created_at) VALUES (?, ?, ?, ?)"
  );

  const seedTx = db.transaction(() => {
    for (const user of DEMO_USERS) {
      insertUser.run(user.id, user.name, user.email, passwordHash, now);
    }

    const firstDocId = crypto.randomUUID();
    const secondDocId = crypto.randomUUID();

    insertDoc.run(
      firstDocId,
      "Product Scope Notes",
      [
        "<h1>Product Scope Notes</h1>",
        "<p>This draft covers the core workflows we are prioritizing for our internal document editor.</p>",
        "<h2>Core capabilities</h2>",
        "<ul>",
        "<li><p><strong>Rich text editing</strong> with headings, <em>emphasis</em>, <u>underline</u>, and lists.</p></li>",
        "<li><p>File import for .txt, .md, and .docx drafts.</p></li>",
        "<li><p>Explicit owner, editor, and viewer sharing permissions.</p></li>",
        "</ul>",
        "<h2>Open questions</h2>",
        "<ol>",
        "<li><p>Do we need document export before or after version history?</p></li>",
        "<li><p>Should editors be allowed to invite additional viewers?</p></li>",
        "</ol>"
      ].join(""),
      "user-ruchit",
      now,
      now
    );

    insertShare.run(firstDocId, "user-maya", "editor", now);

    insertDoc.run(
      secondDocId,
      "Team Onboarding Checklist",
      [
        "<h1>Team Onboarding Checklist</h1>",
        "<p>Shared reference for new hires joining engineering.</p>",
        "<h2>First week</h2>",
        "<ol>",
        "<li><p>Clone the main repository and run the local seed script.</p></li>",
        "<li><p>Review the API access rules in the architecture note.</p></li>",
        "<li><p>Pair with an <em>existing maintainer</em> on one bug fix.</p></li>",
        "</ol>",
        "<p><u>Note:</u> Contact Maya if any workspace access is missing.</p>"
      ].join(""),
      "user-maya",
      now,
      now
    );

    insertShare.run(secondDocId, "user-ruchit", "viewer", now);
  });

  seedTx();
}
