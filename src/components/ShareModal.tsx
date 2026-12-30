import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import type { DocumentShare, ShareRole, User } from "../types";

interface ShareModalProps {
  documentId: string;
  documentTitle: string;
  ownerName: string;
  ownerEmail: string;
  isOwner: boolean;
  shares: DocumentShare[];
  onSharesChange: (shares: DocumentShare[]) => void;
  onClose: () => void;
}

export function ShareModal({
  documentId,
  documentTitle,
  ownerName,
  ownerEmail,
  isOwner,
  shares,
  onSharesChange,
  onClose
}: ShareModalProps) {
  const [teammates, setTeammates] = useState<User[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    api
      .listUsers()
      .then((res) => {
        if (active) {
          setTeammates(res.users);
        }
      })
      .catch(() => {
        // Non-fatal: manual email entry still works even if teammate suggestions fail.
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAddShare(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError("Enter a teammate email address.");
      return;
    }

    setBusy(true);
    try {
      const res = await api.shareDocument(documentId, email.trim(), role);
      onSharesChange(res.shares);
      setNotice(`Updated access for ${email.trim()}.`);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share document.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(targetEmail: string, nextRole: ShareRole) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.shareDocument(documentId, targetEmail, nextRole);
      onSharesChange(res.shares);
      setNotice(`Updated permission for ${targetEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update permission.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(targetUserId: string, targetName: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.revokeShare(documentId, targetUserId);
      onSharesChange(res.shares);
      setNotice(`Removed access for ${targetName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove access.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
      >
        <div className="modal-header">
          <h2 id="share-modal-title" className="modal-title">
            Share "{documentTitle}"
          </h2>
          <button type="button" className="btn btn-ghost btn-compact" onClick={onClose}>
            Close
          </button>
        </div>

        <p style={{ marginTop: 0, color: "var(--ink-secondary)", fontSize: "14px" }}>
          Owner: <strong>{ownerName}</strong> ({ownerEmail})
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="alert alert-info" role="status">
            <span>{notice}</span>
          </div>
        )}

        {isOwner ? (
          <form onSubmit={handleAddShare}>
            <div className="share-form-row">
              <div>
                <label htmlFor="share-email-input" style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "4px" }}>
                  Teammate email
                </label>
                <input
                  id="share-email-input"
                  name="shareEmail"
                  type="email"
                  list="teammate-suggestions"
                  className="text-input"
                  placeholder="maya@ajaia.test"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={busy}
                  required
                />
                <datalist id="teammate-suggestions">
                  {teammates.map((member) => (
                    <option key={member.id} value={member.email}>
                      {member.name}
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="share-role-select" style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "4px" }}>
                  Role
                </label>
                <select
                  id="share-role-select"
                  name="shareRole"
                  className="select-input"
                  value={role}
                  onChange={(event) => setRole(event.target.value as ShareRole)}
                  disabled={busy}
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                Grant access
              </button>
            </div>
          </form>
        ) : (
          <p className="helper-text" style={{ marginBottom: "14px" }}>
            Only the document owner can add or remove collaborators.
          </p>
        )}

        <div>
          <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px" }}>
            People with access ({shares.length + 1})
          </div>
          {shares.length === 0 ? (
            <p className="helper-text">Not shared with anyone else yet.</p>
          ) : (
            <ul className="share-list">
              {shares.map((share) => (
                <li key={share.userId} className="share-item">
                  <div>
                    <div style={{ fontWeight: 500 }}>{share.name}</div>
                    <div style={{ fontSize: "12px", color: "var(--ink-secondary)" }}>
                      {share.email}
                    </div>
                  </div>
                  <div className="share-item-actions">
                    {isOwner ? (
                      <>
                        <select
                          aria-label={`Role for ${share.name}`}
                          className="select-input"
                          style={{ width: "auto", minHeight: "36px" }}
                          value={share.role}
                          disabled={busy}
                          onChange={(event) =>
                            handleRoleChange(share.email, event.target.value as ShareRole)
                          }
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-danger btn-compact"
                          disabled={busy}
                          onClick={() => handleRevoke(share.userId, share.name)}
                        >
                          Remove
                        </button>
                      </>
                    ) : (
                      <span className={`role-tag role-${share.role}`}>
                        {share.role === "editor" ? "Editor" : "Viewer"}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
