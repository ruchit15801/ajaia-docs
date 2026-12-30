import path from "node:path";
import { createApp } from "./app.js";
import { createDatabase } from "./db.js";

const port = Number(process.env.PORT) || 3001;
const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "ajaia-docs.db");
const serveClient =
  process.env.NODE_ENV === "production" || import.meta.url.includes("/dist/");

const db = createDatabase(dbPath);
const app = createApp(db, { serveClient });

app.listen(port, () => {
  console.log(`Ajaia Docs server listening on http://localhost:${port}`);
});
