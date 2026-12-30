import fs from "node:fs";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import type Database from "better-sqlite3";
import { createAuthRouter } from "./routes/auth.js";
import { createDocsRouter } from "./routes/docs.js";

export function createApp(db: Database.Database, options?: { serveClient?: boolean }) {
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", createAuthRouter(db));
  app.use("/api/docs", createDocsRouter(db));

  if (options?.serveClient) {
    const clientDir = path.resolve(process.cwd(), "dist/client");
    if (fs.existsSync(clientDir)) {
      app.use(express.static(clientDir));
      app.get("*", (req, res, next) => {
        if (req.path.startsWith("/api/")) {
          next();
          return;
        }
        res.sendFile(path.join(clientDir, "index.html"));
      });
    }
  }

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found." });
  });

  return app;
}
