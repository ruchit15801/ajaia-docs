import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { DocumentDetail, DocumentSummary, User } from "../types";
import { ImportModal } from "./ImportModal";
import { ShareModal } from "./ShareModal";

interface WorkspaceProps {
  currentUser: User;
  onOpenDocument: (documentId: string) => void;
}

type ScopeTab = "all" | "owned" | "shared";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function roleLabel(role: DocumentSummary["accessRole"]): string {
  if (role === "owner") return "Owner";
  if (role === "editor") return "Editor";
  return "Viewer";
}

export function Workspace({ currentUser, onOpenDocument }: WorkspaceProps) {
  const [scope, setScope] = useState<ScopeTab>("all");
  const [query, setQuery] = useState("");
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [counts, setCounts] = useState({ all: 0, owned: 0, shared: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<DocumentDetail | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listDocuments(scope, query);
      setDocuments(res.documents);
      setCounts(res.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load documents.");
    } finally {
      setLoading(false);
    }
  }, [scope, query]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments, currentUser.id]);

  async function handleCreateDocument() {
    setActionError(null);
    setCreating(true);
    try {
      const res = await api.createDocument({ title: "Untitled document" });
      onOpenDocument(res.document.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not create document.");
      setCreating(false);
    }
  }

  async function handleOpenShare(docId: string) {
    setActionError(null);
    try {
      const res = await api.getDocument(docId);
      setShareTarget(res.document);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not load sharing settings.");
    }
  }

  async function handleDelete(docId: string) {
    setActionError(null);
    setDeletingId(docId);
    try {
      await api.deleteDocument(docId);
      setConfirmDeleteId(null);
      await loadDocuments();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete document.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="workspace-main">
      <div className="workspace-top">
        <div>
          <h1 className="workspace-heading">Documents</h1>
          <p className="workspace-sub">
            Signed in as {currentUser.name} ({currentUser.email})
          </p>
        </div>

        <div className="workspace-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowImport(true)}
            disabled={creating}
          >
            Import file
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCreateDocument}
            disabled={creating}
          >
            {creating ? "Creating..." : "New document"}
          </button>
        </div>
      </div>

      {actionError && (
        <div className="alert alert-error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="btn btn-ghost btn-compact"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="workspace-controls">
        <div className="tab-group" role="tablist" aria-label="Document ownership filter">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={scope === "all"}
            onClick={() => setScope("all")}
          >
            All accessible ({counts.all})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={scope === "owned"}
            onClick={() => setScope("owned")}
          >
            Owned by me ({counts.owned})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={scope === "shared"}
            onClick={() => setScope("shared")}
          >
            Shared with me ({counts.shared})
          </button>
        </div>

        <input
          id="workspace-search"
          name="search"
          type="search"
          aria-label="Search documents by title"
          className="search-input"
          placeholder="Search by title..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {loading ? (
        <div className="state-box" role="status">
          <h2>Loading documents...</h2>
          <p>Fetching documents you own and drafts shared with your account.</p>
        </div>
      ) : error ? (
        <div className="state-box" role="alert">
          <h2>Could not load documents</h2>
          <p>{error}</p>
          <div className="state-actions">
            <button type="button" className="btn btn-primary" onClick={loadDocuments}>
              Retry
            </button>
          </div>
        </div>
      ) : documents.length === 0 ? (
        <div className="state-box">
          <h2>
            {query.trim()
              ? "No documents match your search"
              : scope === "shared"
                ? "No documents shared with you yet"
                : "No documents yet"}
          </h2>
          <p>
            {query.trim()
              ? "Clear the search filter to see all documents in this view."
              : scope === "shared"
                ? "When a teammate shares a document with your email, it appears here."
                : "Create a blank document or import a .txt, .md, or .docx file."}
          </p>
          <div className="state-actions">
            {query.trim() ? (
              <button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>
                Clear search
              </button>
            ) : scope !== "shared" ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowImport(true)}
                >
                  Import file
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateDocument}
                >
                  New document
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div className="doc-list-panel">
            <table className="doc-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Owner</th>
                  <th>Access</th>
                  <th>Updated</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  const isOwner = doc.accessRole === "owner";
                  const confirming = confirmDeleteId === doc.id;
                  return (
                    <tr key={doc.id}>
                      <td>
                        <button
                          type="button"
                          className="doc-title-btn"
                          onClick={() => onOpenDocument(doc.id)}
                        >
                          {doc.title}
                        </button>
                      </td>
                      <td>
                        {isOwner ? (
                          <span>You</span>
                        ) : (
                          <span>
                            {doc.ownerName}{" "}
                            <span style={{ color: "var(--ink-secondary)", fontSize: "13px" }}>
                              ({doc.ownerEmail})
                            </span>
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`role-tag role-${doc.accessRole}`}>
                          {roleLabel(doc.accessRole)}
                        </span>
                        {isOwner && doc.shareCount > 0 && (
                          <span
                            style={{
                              marginLeft: "8px",
                              fontSize: "12px",
                              color: "var(--ink-secondary)"
                            }}
                          >
                            Shared ({doc.shareCount})
                          </span>
                        )}
                      </td>
                      <td style={{ color: "var(--ink-secondary)", fontSize: "13px" }}>
                        {formatTimestamp(doc.updatedAt)}
                      </td>
                      <td>
                        <div className="row-actions">
                          {confirming ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger btn-compact"
                                disabled={deletingId === doc.id}
                                onClick={() => handleDelete(doc.id)}
                              >
                                {deletingId === doc.id ? "Deleting..." : "Confirm delete"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-compact"
                                disabled={deletingId === doc.id}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-compact"
                                onClick={() => onOpenDocument(doc.id)}
                              >
                                Open
                              </button>
                              {isOwner && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-compact"
                                    onClick={() => handleOpenShare(doc.id)}
                                  >
                                    Share
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-compact"
                                    onClick={() => setConfirmDeleteId(doc.id)}
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="doc-cards">
            {documents.map((doc) => {
              const isOwner = doc.accessRole === "owner";
              const confirming = confirmDeleteId === doc.id;
              return (
                <article key={doc.id} className="doc-card">
                  <div className="doc-card-head">
                    <button
                      type="button"
                      className="doc-title-btn"
                      onClick={() => onOpenDocument(doc.id)}
                    >
                      {doc.title}
                    </button>
                    <span className={`role-tag role-${doc.accessRole}`}>
                      {roleLabel(doc.accessRole)}
                    </span>
                  </div>
                  <div className="doc-card-meta">
                    {isOwner ? "Owned by you" : `Shared by ${doc.ownerName}`} | Updated{" "}
                    {formatTimestamp(doc.updatedAt)}
                  </div>
                  <div className="doc-card-actions">
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger btn-compact"
                          disabled={deletingId === doc.id}
                          onClick={() => handleDelete(doc.id)}
                        >
                          {deletingId === doc.id ? "Deleting..." : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact"
                          onClick={() => onOpenDocument(doc.id)}
                        >
                          Open
                        </button>
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-compact"
                              onClick={() => handleOpenShare(doc.id)}
                            >
                              Share
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-compact"
                              onClick={() => setConfirmDeleteId(doc.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={(doc) => {
            setShowImport(false);
            onOpenDocument(doc.id);
          }}
        />
      )}

      {shareTarget && (
        <ShareModal
          documentId={shareTarget.id}
          documentTitle={shareTarget.title}
          ownerName={shareTarget.ownerName}
          ownerEmail={shareTarget.ownerEmail}
          isOwner={shareTarget.accessRole === "owner"}
          shares={shareTarget.shares}
          onSharesChange={(nextShares) => {
            setShareTarget((prev) => (prev ? { ...prev, shares: nextShares } : null));
            loadDocuments();
          }}
          onClose={() => setShareTarget(null)}
        />
      )}
    </main>
  );
}
