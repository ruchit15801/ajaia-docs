import { Router } from "express";
import type Database from "better-sqlite3";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createAuthMiddleware,
  setSessionCookie,
  verifyPassword,
  verifySessionToken,
  type AuthUser
} from "../auth.js";
import { DEMO_USERS } from "../db.js";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.")
});

const switchSchema = z.object({
  userId: z.string().min(1, "User ID is required.")
});

export function createAuthRouter(db: Database.Database): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(db);

  router.get("/me", (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    let currentUser: AuthUser | null = null;

    if (typeof token === "string") {
      const userId = verifySessionToken(token);
      if (userId) {
        currentUser =
          (db
            .prepare("SELECT id, name, email FROM users WHERE id = ?")
            .get(userId) as AuthUser | undefined) ?? null;
      }
    }

    res.json({
      user: currentUser,
      demoUsers: DEMO_USERS
    });
  });

  router.post("/login", (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid login input." });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const row = db
      .prepare("SELECT id, name, email, password_hash FROM users WHERE lower(email) = ?")
      .get(email) as (AuthUser & { password_hash: string }) | undefined;

    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    setSessionCookie(res, row.id);
    res.json({
      user: { id: row.id, name: row.name, email: row.email }
    });
  });

  // Restrict instant switching to the seeded demo accounts so reviewers can test sharing quickly.
  router.post("/switch", (req, res) => {
    const parsed = switchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Select a valid demo account." });
      return;
    }

    const isSeededDemo = DEMO_USERS.some((u) => u.id === parsed.data.userId);
    if (!isSeededDemo) {
      res.status(403).json({ error: "Quick switch is limited to seeded demo accounts." });
      return;
    }

    const user = db
      .prepare("SELECT id, name, email FROM users WHERE id = ?")
      .get(parsed.data.userId) as AuthUser | undefined;

    if (!user) {
      res.status(404).json({ error: "Demo account not found." });
      return;
    }

    setSessionCookie(res, user.id);
    res.json({ user });
  });

  router.post("/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get("/users", requireAuth, (req, res) => {
    const users = db
      .prepare("SELECT id, name, email FROM users WHERE id != ? ORDER BY name ASC")
      .all(req.user!.id) as AuthUser[];

    res.json({ users });
  });

  return router;
}
