# Architecture Note: Ajaia Docs

## Goal and Scope Prioritization

Under a 4 to 6 hour timebox, trying to build real-time CRDT multi-cursor editing alongside solid persistence, file import, and access control would leave every surface fragile. I prioritized three things that matter most in a reliable internal document tool:

1. **Coherent rich-text editing:** Choosing Tiptap (ProseMirror) instead of raw `contentEditable` or `document.execCommand` avoids cross-browser selection bugs and gives reliable HTML serialization for headings, bold, italic, underline, and lists.
2. **Server-enforced sharing and sanitization:** Access checks (`owner`, `editor`, `viewer`) and HTML sanitization happen in Express route handlers before touching SQLite, never only in React UI state.
3. **Zero-friction setup for reviewers:** Using SQLite via `better-sqlite3` and serving the Vite bundle from Express keeps local runs and single-container deployment free of external databases or paid keys.

## Stack Overview

- **Frontend:** React 19, TypeScript, Vite, Tiptap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/extension-placeholder`).
- **Backend:** Express, Zod for request payload validation, Multer (in-memory upload buffer), `marked` for `.md`, `mammoth` for `.docx`, and `sanitize-html` for strict tag filtering.
- **Database:** SQLite (`better-sqlite3`) with WAL journal mode and foreign keys enabled.

## Data Model and Persistence

Three tables cover the product requirements:

- `users`: stores seeded user IDs, names, unique emails, and `scrypt` password hashes with per-user salts.
- `documents`: stores `id` (UUID), `title`, sanitized HTML `content`, `owner_id`, `created_at`, and `updated_at`.
- `document_shares`: composite primary key `(document_id, user_id)` with `role` constrained to `'editor' | 'viewer'` and `ON DELETE CASCADE` cleanup when a document is deleted.

Documents are stored as sanitized HTML strings rather than raw ProseMirror JSON so imported `.txt`, `.md`, and `.docx` files flow through the exact same storage and rendering path as browser edits.

## Security and Access Control

- **Session cookies:** `POST /api/auth/login` and `POST /api/auth/switch` issue an `httpOnly`, `SameSite=Lax` cookie signed with HMAC-SHA256. Instant switching (`POST /api/auth/switch`) is restricted strictly to the seeded demo user IDs.
- **Role enforcement:**
  - `GET /api/docs/:id` requires ownership or a row in `document_shares`.
  - `PATCH /api/docs/:id` and draft file imports require `owner` or `editor` role. Viewers receive `403 Forbidden`.
  - `DELETE /api/docs/:id`, `POST /api/docs/:id/shares`, and `DELETE /api/docs/:id/shares/:userId` require `owner` role.
- **XSS defense:** `sanitizeDocumentHtml` strips all attributes and restricts tags to `p, br, h1, h2, h3, strong, b, em, i, u, ul, ol, li, blockquote` on both `PATCH` and file import.

## File Import Pipeline

`POST /api/docs/import` accepts multipart form data (`.txt`, `.md`, `.docx`, up to 2 MB):

1. Validates file extension, non-empty buffer, and byte limit before parsing.
2. Converts `.txt` to escaped paragraphs, `.md` via `marked`, and `.docx` via `mammoth`.
3. Runs the output through `sanitizeDocumentHtml`.
4. Creates a new document using the filename (or custom title) or appends/replaces content in an existing document when `documentId` is passed by an owner or editor.

## Intentional Deprioritizations and Next Steps

To keep the slice focused and tested within the timebox, I intentionally skipped live WebSocket cursors, nested folder hierarchies, and binary attachment storage outside document text.

With another 2 to 4 hours, the highest-value next steps would be:

1. **Optimistic concurrency / conflict detection:** Include an `updatedAt` or `version` token on `PATCH /api/docs/:id` so two editors saving around the same time receive a `409 Conflict` prompt instead of silently overwriting each other.
2. **Document revision snapshots:** Record periodic snapshots in a `document_versions` table so users can inspect or restore prior drafts.
3. **Markdown and PDF export:** Add clean client/server export options so documents can leave the workspace as easily as they enter it.
