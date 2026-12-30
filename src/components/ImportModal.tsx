import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import type { DocumentDetail } from "../types";

interface ImportModalProps {
  targetDocumentId?: string;
  onImported: (doc: DocumentDetail) => void;
  onClose: () => void;
}

const ACCEPTED_EXTENSIONS = [".txt", ".md", ".docx"];
const MAX_BYTES = 2 * 1024 * 1024;

export function ImportModal({ targetDocumentId, onImported, onClose }: ImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"append" | "replace">("append");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleFilePick(picked: File | null) {
    setError(null);
    if (!picked) {
      setFile(null);
      return;
    }

    const lower = picked.name.toLowerCase();
    const hasSupportedExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!hasSupportedExt) {
      setFile(null);
      setError("Unsupported file type. Supported formats: .txt, .md, and .docx.");
      return;
    }

    if (picked.size > MAX_BYTES) {
      setFile(null);
      setError("File exceeds the 2 MB upload limit.");
      return;
    }

    setFile(picked);
    if (!targetDocumentId && !title.trim()) {
      const dotIndex = picked.name.lastIndexOf(".");
      setTitle(dotIndex > 0 ? picked.name.slice(0, dotIndex) : picked.name);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Select a .txt, .md, or .docx file first.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const res = await api.importFile(file, {
        title: !targetDocumentId && title.trim() ? title.trim() : undefined,
        documentId: targetDocumentId,
        mode: targetDocumentId ? mode : undefined
      });
      onImported(res.document);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import file.");
    } finally {
      setUploading(false);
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
        aria-labelledby="import-modal-title"
      >
        <div className="modal-header">
          <h2 id="import-modal-title" className="modal-title">
            {targetDocumentId ? "Import file into draft" : "Import file as document"}
          </h2>
          <button type="button" className="btn btn-ghost btn-compact" onClick={onClose}>
            Close
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="file-drop-box">
            <label htmlFor="import-file-input" style={{ display: "block", fontWeight: 500, marginBottom: "8px" }}>
              Choose a file to upload
            </label>
            <input
              id="import-file-input"
              name="importFile"
              type="file"
              accept=".txt,.md,.docx"
              onChange={(event) => handleFilePick(event.target.files?.[0] ?? null)}
              disabled={uploading}
            />
            <p className="helper-text">
              Supported file types: .txt, .md, and .docx (maximum 2 MB).
            </p>
          </div>

          {!targetDocumentId ? (
            <div className="form-field">
              <label htmlFor="import-doc-title">Document title (optional)</label>
              <input
                id="import-doc-title"
                name="importTitle"
                type="text"
                className="text-input"
                placeholder="Defaults to the uploaded filename"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                disabled={uploading}
              />
            </div>
          ) : (
            <div className="form-field">
              <span style={{ display: "block", fontSize: "13px", fontWeight: 500, marginBottom: "4px" }}>
                Import placement
              </span>
              <div className="radio-row">
                <label className="radio-option">
                  <input
                    type="radio"
                    name="import-mode"
                    value="append"
                    checked={mode === "append"}
                    onChange={() => setMode("append")}
                    disabled={uploading}
                  />
                  <span>Append to current draft</span>
                </label>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="import-mode"
                    value="replace"
                    checked={mode === "replace"}
                    onChange={() => setMode("replace")}
                    disabled={uploading}
                  />
                  <span>Replace current draft</span>
                </label>
              </div>
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={uploading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={uploading || !file}>
              {uploading ? "Importing..." : targetDocumentId ? "Import into draft" : "Create document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
