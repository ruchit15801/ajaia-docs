import { useState, type FormEvent } from "react";
import type { User } from "../types";

interface AuthScreenProps {
  demoUsers: User[];
  onLogin: (email: string, password: string) => Promise<void>;
  onSwitchDemo: (userId: string) => Promise<void>;
}

export function AuthScreen({ demoUsers, onLogin, onSwitchDemo }: AuthScreenProps) {
  const [email, setEmail] = useState("ruchit.15801@gmail.com");
  const [password, setPassword] = useState("ajaia-demo-2026");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoClick(userId: string) {
    setError(null);
    setSubmitting(true);
    try {
      await onSwitchDemo(userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch demo account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span style={{ fontWeight: 600, fontSize: "16px" }}>Ajaia Docs</span>
        </div>

        <h1 id="auth-heading" className="auth-title">
          Sign in to your workspace
        </h1>
        <p className="auth-subtitle">
          Use your email and password, or choose a seeded teammate account below to test sharing.
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="text-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="text-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="divider-label">Seeded demo accounts (password: ajaia-demo-2026)</div>
        <div className="demo-user-list">
          {demoUsers.map((demoUser) => (
            <button
              key={demoUser.id}
              type="button"
              className="demo-user-btn"
              disabled={submitting}
              onClick={() => handleDemoClick(demoUser.id)}
            >
              <span>
                <strong>{demoUser.name}</strong>
                <span className="demo-user-email">{demoUser.email}</span>
              </span>
              <span className="demo-user-action">Continue</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
