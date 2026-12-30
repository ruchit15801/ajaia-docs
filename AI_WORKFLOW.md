# AI Workflow Note

## AI Tools Used

I used an AI coding assistant inside my IDE to scaffold repetitive boilerplate, draft integration test cases, and double-check accessibility and edge-case handling across the frontend and backend.

## Where AI Materially Sped Up Work

- **Scaffolding full-stack plumbing:** Generating the initial Express route structure, TypeScript configurations (`tsconfig.json` and `tsconfig.server.json`), and typed `fetch` wrapper saved time on setup so more effort went into permission rules and editor UX.
- **Test matrix generation:** Drafting the Supertest + Vitest suite for role transitions (`viewer` -> `editor` -> revoked), file import rejections, and HTML sanitization checks gave quick confidence in backend boundaries.
- **Contrast math check:** Running a quick Python script to check WCAG AA contrast ratios for all text and surface pairs caught a secondary muted color (`#8A847A`) that only passed 3.43:1, which I replaced with `#57534E` (7.05:1).

## What AI Output I Changed or Rejected

- **Cross-platform start script:** The initial `package.json` draft used `NODE_ENV=production node ...`, which fails in Windows PowerShell. I removed the inline environment variable assignment and simplified `npm start` to work across Windows and Linux.
- **Editor hydration and autosave race:** During browser verification, the initial Tiptap `editor.setEditable(editable)` call triggered `onUpdate` by default before document content finished hydrating, causing an autosave loop and overwriting reloaded content with an empty paragraph. Passing `false` for `emitUpdate` and separating load/import hydration sequence numbers from autosave responses eliminated the loop and preserved formatted content across reloads.
- **Mobile header overflow:** On a 375 px viewport, the account switcher `<select>` expanded to fit long email options and pushed the workspace cards off-screen. Constraining `min-width: 0` and `max-width: 100%` on the flex containers and switcher fixed the overflow.
- **Workspace UI clutter and copy:** I rejected generic dashboard boilerplate (stat cards, activity feeds, and vague copy) in favor of a single document table with explicit `Owner`, `Editor`, and `Viewer` labels plus complete loading, empty, and retryable error states.
- **HTML sanitization:** I tightened the server sanitizer to drop all HTML attributes (`allowedAttributes: {}`) and limit tags strictly to what the Tiptap toolbar produces.

## Verification

Every change was verified before delivery through three checks:

1. `npm run typecheck` across both browser (`src/`) and Node (`server/`) TypeScript targets.
2. `npm test` running the automated Vitest + Supertest suite against an isolated in-memory SQLite database.
3. `npm run build` and running the compiled production server locally, clicking through sign-in, document creation, formatting, save/reopen across refresh, file upload (`.txt` and `.md`), and sharing between seeded accounts.
