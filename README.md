# Ajaia Docs

A lightweight collaborative document editor built for the Ajaia Full Stack Product Engineer assignment. Users can create, rename, edit, save, and share rich-text documents, as well as import existing `.txt`, `.md`, and `.docx` files directly into editable drafts.

## Core Capabilities

- **Document creation and editing:** Create blank documents, edit titles inline, format prose with headings (H1, H2, H3), bold, italic, underline, bulleted lists, and numbered lists, with debounced autosave (700 ms) and manual save (`Ctrl+S` / `Cmd+S`).
- **File upload and import:** Upload `.txt`, `.md`, or `.docx` files (up to 2 MB) to create a new editable document or append/replace content inside an existing draft. Unsupported formats and oversized files are rejected on both the client and server.
- **Sharing and access control:** Each document has an explicit owner. Owners can grant `Editor` or `Viewer` access to other users, change roles, or revoke access. The workspace separates `All accessible`, `Owned by me`, and `Shared with me` views and displays ownership and permission level on every document.
- **Persistence:** Documents, user accounts, and share permissions are stored in SQLite (`data/ajaia-docs.db` by default) so formatting and sharing state survive refreshes and restarts.

## Seeded Demo Accounts

Three teammate accounts are seeded automatically on first boot so sharing can be tested right away. All three share the same demo password: `ajaia-demo-2026`.

| Name | Email | Password |
| :--- | :--- | :--- |
| Ruchit Lukhi | `ruchit.15801@gmail.com` | `ajaia-demo-2026` |
| Maya Patel | `maya@ajaia.test` | `ajaia-demo-2026` |
| Liam Chen | `liam@ajaia.test` | `ajaia-demo-2026` |

You can sign in with the email and password form, click any seeded account on the login screen, or use the account switcher in the top header to test how a shared document behaves for an Owner, Editor, Viewer, or unshared teammate.

## Local Setup

Requirements: Node.js 20 or newer and npm.

1. Install dependencies:

```bash
npm install
```

2. Optional: copy `.env.example` to `.env` if you want to customize the port, database file path, or session secret. Defaults work out of the box for local development.

3. Start both the Express API server (`http://localhost:3001`) and Vite dev client (`http://localhost:5173`):

```bash
npm run dev
```

4. Open `http://localhost:5173` in your browser.

## Production Build

```bash
npm run build
npm start
```

This builds the React frontend into `dist/client`, compiles the Express server into `dist/server`, and serves both on `http://localhost:3001` (or `process.env.PORT`).

## Verification

Run TypeScript type checking and the API integration test suite:

```bash
npm run typecheck
npm test
```

## Supported Upload Formats

- `.txt`: Plain text converted into paragraphs while preserving line breaks.
- `.md`: Markdown parsed with `marked` into headings, emphasis, and lists.
- `.docx`: Word documents converted via `mammoth` into rich-text HTML.
- Maximum file size: 2 MB. All imported HTML passes through the same `sanitize-html` allowlist used for editor saves.

## Deployment Notes

The included `render.yaml` and `Dockerfile` deploy the app as a single Node.js web service with zero external paid dependencies. Note that on Render's free tier, local disk is ephemeral unless a persistent disk is attached, so `render.yaml` points `DATABASE_PATH` to `/tmp/ajaia-docs.db`. For durable production storage across deploys, swap the SQLite layer for a managed Postgres instance or attach a persistent volume.
