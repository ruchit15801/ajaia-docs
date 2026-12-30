# Ajaia Docs: Full Stack Product Engineer Submission

Candidate: Ruchit Lukhi (ruchit.15801@gmail.com)

## Submission Links

- **Live Deployment URL:** https://ajaia-docs-14v2.onrender.com
- **GitHub Repository:** https://github.com/ruchit15801/ajaia-docs
- **Google Drive Folder (Source, Docs, and Notes):** https://drive.google.com/drive/folders/1IrM4TcqiT099xB3rxkRnbOOeN7qu9RZF
- **Walkthrough Video URL:** [Pending — paste your 3-5 minute unlisted Loom or YouTube video URL here before submitting]

*(All deliverables listed in the prompt are inside the Google Drive folder: full source code, `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`, and `WALKTHROUGH_VIDEO.txt`.)*

---

## Seeded Test Accounts (For Testing Sharing Flows)

All three accounts are seeded automatically on first boot and share the same password: **`ajaia-demo-2026`**.

| Name | Email | Password |
| :--- | :--- | :--- |
| Ruchit Lukhi | `ruchit.15801@gmail.com` | `ajaia-demo-2026` |
| Maya Patel | `maya@ajaia.test` | `ajaia-demo-2026` |
| Liam Chen | `liam@ajaia.test` | `ajaia-demo-2026` |

You can sign in via the email/password form, use the one-click demo buttons on the login screen, or switch users directly from the **Active account** dropdown in the top header to verify `Owner`, `Editor`, `Viewer`, and unshared access behavior.

Two starter documents are also seeded on first run (`Product Scope Notes` owned by Ruchit and shared with Maya as Editor; `Team Onboarding Checklist` owned by Maya and shared with Ruchit as Viewer).

---

## Local Setup and Run Instructions

**Requirements:** Node.js 20+ and npm. Zero external paid services or databases required.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server (Express API on `http://localhost:3001` and Vite client on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
3. Or build and run the production bundle on `http://localhost:3001`:
   ```bash
   npm run build
   npm start
   ```
4. Run TypeScript checks and the automated API integration tests:
   ```bash
   npm run typecheck
   npm test
   ```

---

## What Is Working End to End

- **Document creation and rich-text editing:** Create blank documents, rename titles inline, delete owned documents, filter by ownership (`All accessible`, `Owned by me`, `Shared with me`), and search by title. The Tiptap editor supports Normal text, Heading 1 to 3, Bold, Italic, Underline, Bulleted lists, Numbered lists, Undo/Redo, and Clear formatting, with 700 ms debounced autosave plus explicit `Save now` / `Ctrl+S`.
- **File upload and import:** Supports `.txt`, `.md`, and `.docx` files up to 2 MB (clearly stated in both the UI and `README.md`). Users can upload a file from the workspace to create a new editable document, or import directly into an open draft (`Append` or `Replace`). Unsupported file types and oversized files are rejected with clear `400` validation errors.
- **Sharing and server-enforced permissions:** Document owners can share by email with `Editor` or `Viewer` roles, update roles, and revoke access. Permissions are enforced in Express route handlers (`owner`, `editor`, `viewer`, `403 Forbidden` for unauthorized edits/shares/deletes) as well as in the UI (`View only` mode).
- **Persistence and input safety:** Documents, users, and shares persist in SQLite (`better-sqlite3`, WAL mode) across page refreshes and server restarts. All rich-text saves and imported HTML pass through a strict `sanitize-html` tag allowlist with attributes stripped.
- **Automated testing:** `tests/api.test.ts` runs 6 integration tests (Vitest + Supertest against an isolated in-memory SQLite DB) covering auth rejection, invalid login, create/rename/edit/reopen persistence, owner/editor/viewer/revoked sharing rules, `.md`/`.txt` import plus `.pdf` rejection, and XSS sanitization.

---

## What Is Incomplete / Intentionally Deprioritized

To deliver a reliable, tested product slice within the 4 to 6 hour timebox, I intentionally deprioritized:

- Real-time multi-cursor presence and WebSocket synchronization (chose single-writer debounced autosave instead).
- Document version history and revision restore.
- Inline comments or suggestion mode.
- Exporting documents out to PDF or Markdown.
- External cloud object storage for raw binary attachments.

---

## What I Would Build Next (With Another 2 to 4 Hours)

1. **Optimistic concurrency detection:** Add a version or `updatedAt` check on `PATCH /api/docs/:id` that returns `409 Conflict` when two editors overwrite each other, prompting a reload/merge instead of last-write-wins.
2. **Version history snapshots:** Persist periodic drafts in a `document_versions` table so users can inspect or restore earlier versions.
3. **Markdown and PDF export:** Add clean download options directly from the editor top bar.

---

## Architecture and AI Workflow Summary

- **Architecture (`ARCHITECTURE.md`):** Built with React 19, Vite, TypeScript, Tiptap, Express, Zod, Multer, `marked`, `mammoth`, `sanitize-html`, and SQLite. Storing sanitized HTML allows browser edits and imported `.txt`/`.md`/`.docx` drafts to share one storage and rendering pipeline.
- **AI Workflow (`AI_WORKFLOW.md`):** Used an AI coding assistant to scaffold Express routes, TypeScript configs, and Supertest boilerplate. During verification, I caught and fixed an infinite autosave loop caused by Tiptap's `setEditable(editable)` firing `onUpdate` before content hydration finished (fixed via `emitUpdate = false` and separate load hydration tracking), fixed a 375 px mobile header overflow on the account switcher, tightened `sanitize-html` to disallow all attributes, and fixed a Windows-incompatible `NODE_ENV` script in `package.json`.
