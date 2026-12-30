# Ajaia Docs submission

Candidate: Ruchit Lukhi (ruchit.15801@gmail.com)

## Links

- Live deployment: https://ajaia-docs-14v2.onrender.com
- Walkthrough video: https://drive.google.com/file/d/17E-6K0cKV0urP-c9sNASGGhkzLW6wvCa/view?usp=drivesdk
- Google Drive folder: https://drive.google.com/drive/folders/1IrM4TcqiT099xB3rxkRnbOOeN7qu9RZF
- GitHub repository: https://github.com/ruchit15801/ajaia-docs

The Google Drive folder holds the full source code (excluding build and database artifacts) along with `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`, `WALKTHROUGH_VIDEO.txt`, and the walkthrough video.

## Test accounts for sharing

Three accounts are seeded automatically on first boot and share the password `ajaia-demo-2026`.

| Name | Email | Password |
| :--- | :--- | :--- |
| Ruchit Lukhi | `ruchit.15801@gmail.com` | `ajaia-demo-2026` |
| Maya Patel | `maya@ajaia.test` | `ajaia-demo-2026` |
| Liam Chen | `liam@ajaia.test` | `ajaia-demo-2026` |

You can sign in with email and password, click a seeded user on the login screen, or switch users from the Active account dropdown in the header to test owner, editor, viewer, and unshared access. Two starter documents are also seeded on first run: `Product Scope Notes` (owned by Ruchit, shared with Maya as editor) and `Team Onboarding Checklist` (owned by Maya, shared with Ruchit as viewer).

## Running locally

Requirements: Node.js 20 or newer and npm. No external database or paid service is needed.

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
4. Run TypeScript checks and the API integration tests:
   ```bash
   npm run typecheck
   npm test
   ```

## What is working

Users can create blank documents, rename titles inline, delete documents they own, filter by All accessible, Owned by me, or Shared with me, and search by title. The Tiptap editor supports normal text, headings 1 through 3, bold, italic, underline, bulleted and numbered lists, undo/redo, and clear formatting. Edits autosave on a 700 ms debounce and can also be saved manually with Save now or `Ctrl+S`.

File import accepts `.txt`, `.md`, and `.docx` files up to 2 MB, with the limits shown in both the upload modal and `README.md`. You can upload a file from the workspace to create a new document or import it into an open draft in append or replace mode. Unsupported extensions and oversized files return `400` validation errors.

Owners can share documents by email with editor or viewer roles, update roles, or remove access. Express route handlers check permissions on the server and return `403 Forbidden` when a viewer or unshared user attempts an unauthorized edit, share, or delete. Documents, users, and shares persist in SQLite (`better-sqlite3` in WAL mode) across refreshes and restarts, and all saved or imported HTML passes through a `sanitize-html` tag allowlist with attributes stripped.

`tests/api.test.ts` runs 6 Vitest and Supertest integration tests against an isolated in-memory SQLite database covering unauthenticated access, invalid login, create/rename/edit/reopen persistence, owner/editor/viewer/revoked permissions, `.md` and `.txt` imports plus `.pdf` rejection, and XSS sanitization.

## What was deprioritized

To finish a tested slice inside the 4 to 6 hour timebox, I skipped real-time WebSocket multi-cursor presence, document version history, inline comments, PDF/Markdown export, and external object storage for raw binary attachments.

## What I would build next (with 2 to 4 more hours)

1. Optimistic concurrency on `PATCH /api/docs/:id` using a version or `updatedAt` check that returns `409 Conflict` when two editors overlap, instead of last-write-wins.
2. Revision snapshots in a `document_versions` table so users can browse and restore earlier drafts.
3. Markdown and PDF export directly from the editor top bar.

## Architecture and AI workflow notes

In `ARCHITECTURE.md`, I chose React 19, Vite, TypeScript, Tiptap, Express, Zod, Multer, `marked`, `mammoth`, `sanitize-html`, and SQLite. Storing sanitized HTML lets browser edits and imported `.txt`, `.md`, and `.docx` drafts share one storage and rendering path.

In `AI_WORKFLOW.md`, I used an AI coding assistant to scaffold Express routes, TypeScript configs, and Supertest boilerplate, and ran a contrast script that caught a low-contrast muted color (`#8A847A` at 3.43:1, replaced with `#57534E` at 7.05:1). During verification, I fixed an infinite Tiptap autosave loop caused by `setEditable(editable)` firing `onUpdate` before hydration (resolved with `emitUpdate = false` and separate hydration sequence tracking), fixed a 375 px mobile header overflow on the account switcher, stripped all HTML attributes in `sanitize-html`, removed a Windows-incompatible `NODE_ENV` script from `package.json`, and pinned Node `22.14.0` plus `--include=dev` in `render.yaml` for Render builds.
