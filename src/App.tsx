import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { AuthScreen } from "./components/AuthScreen";
import { EditorView } from "./components/EditorView";
import { Header } from "./components/Header";
import { Workspace } from "./components/Workspace";
import type { User } from "./types";

function parseDocIdFromHash(): string | null {
  const hash = window.location.hash;
  if (hash.startsWith("#/docs/")) {
    const id = hash.slice("#/docs/".length).trim();
    return id || null;
  }
  return null;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(parseDocIdFromHash);

  const loadSession = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      const res = await api.getMe();
      setUser(res.user);
      setDemoUsers(res.demoUsers);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Could not connect to server.");
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    function onHashChange() {
      setActiveDocId(parseDocIdFromHash());
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function openDocument(id: string) {
    window.location.hash = `#/docs/${id}`;
    setActiveDocId(id);
  }

  function navigateHome() {
    window.location.hash = "#/";
    setActiveDocId(null);
  }

  async function handleLogin(email: string, password: string) {
    const res = await api.login(email, password);
    setUser(res.user);
  }

  async function handleSwitchUser(userId: string) {
    setSwitching(true);
    try {
      const res = await api.switchDemoUser(userId);
      setUser(res.user);
    } finally {
      setSwitching(false);
    }
  }

  async function handleLogout() {
    setSwitching(true);
    try {
      await api.logout();
      setUser(null);
      navigateHome();
    } finally {
      setSwitching(false);
    }
  }

  if (booting) {
    return (
      <main className="workspace-main">
        <div className="state-box" role="status">
          <h2>Loading Ajaia Docs...</h2>
          <p>Checking your workspace session.</p>
        </div>
      </main>
    );
  }

  if (bootError) {
    return (
      <main className="workspace-main">
        <div className="state-box" role="alert">
          <h2>Connection error</h2>
          <p>{bootError}</p>
          <div className="state-actions">
            <button type="button" className="btn btn-primary" onClick={loadSession}>
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        demoUsers={demoUsers}
        onLogin={handleLogin}
        onSwitchDemo={handleSwitchUser}
      />
    );
  }

  return (
    <div className="app-shell">
      <Header
        user={user}
        demoUsers={demoUsers}
        onNavigateHome={navigateHome}
        onSwitchUser={handleSwitchUser}
        onLogout={handleLogout}
        switching={switching}
      />

      {activeDocId ? (
        <EditorView documentId={activeDocId} currentUser={user} onBack={navigateHome} />
      ) : (
        <Workspace currentUser={user} onOpenDocument={openDocument} />
      )}
    </div>
  );
}
