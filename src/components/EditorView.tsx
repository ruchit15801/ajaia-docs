import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { api } from "../api";
import type { DocumentDetail, User } from "../types";
import { ImportModal } from "./ImportModal";
import { ShareModal } from "./ShareModal";

interface EditorViewProps {
  documentId: string;
  currentUser: User;
  onBack: () => void;
}

type SaveState = "saved" | "dirty" | "saving" | "error";

export function EditorView({ documentId, currentUser, onBack }: EditorViewProps) {
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const canEdit = doc ? doc.accessRole === "owner" || doc.accessRole === "editor" : false;

  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const latestTitleRef = useRef("");
  const latestContentRef = useRef("<p></p>");
  const canEditRef = useRef(false);
  const isHydratingRef = useRef(false);
  const loadSeqRef = useRef(0);
  const hydratedSeqRef = useRef(0);

  canEditRef.current = canEdit;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] }
      }),
      Underline,
      Placeholder.configure({
        placeholder: "Start writing your document..."
      })
    ],
    content: "<p></p>",
    editable: false,
    onUpdate: ({ editor: activeEditor }) => {
      if (isHydratingRef.current || !canEditRef.current) {
        return;
      }
      latestContentRef.current = activeEditor.getHTML();
      scheduleSave();
    }
  });

  const commitSave = useCallback(async () => {
    if (!canEditRef.current || !dirtyRef.current) {
      return;
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const trimmedTitle = latestTitleRef.current.trim() || "Untitled document";
    const contentToSave = latestContentRef.current;

    dirtyRef.current = false;
    setSaveState("saving");
    setSaveError(null);

    try {
      const res = await api.updateDocument(documentId, {
        title: trimmedTitle,
        content: contentToSave
      });
      setDoc((prev) =>
        prev
          ? {
              ...prev,
              title: res.document.title,
              content: res.document.content,
              updatedAt: res.document.updatedAt
            }
          : res.document
      );
      if (trimmedTitle !== latestTitleRef.current) {
        setTitle(res.document.title);
        latestTitleRef.current = res.document.title;
      }
      // Keep dirty status only if the user typed again while the save request was in flight.
      if (!dirtyRef.current) {
        setSaveState("saved");
      }
    } catch (err) {
      dirtyRef.current = true;
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Could not save changes.");
    }
  }, [documentId]);

  function scheduleSave() {
    dirtyRef.current = true;
    setSaveState("dirty");
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      commitSave();
    }, 700);
  }

  const loadDocument = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    dirtyRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    try {
      const res = await api.getDocument(documentId);
      loadSeqRef.current += 1;
      setDoc(res.document);
      setTitle(res.document.title);
      latestTitleRef.current = res.document.title;
      latestContentRef.current = res.document.content;
      setSaveState("saved");
      setSaveError(null);
    } catch (err) {
      setDoc(null);
      setLoadError(err instanceof Error ? err.message : "Could not open document.");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument, currentUser.id]);

  // Hydrate Tiptap only when a new document load or import completes, never on autosave ack.
  useEffect(() => {
    if (!editor || !doc) {
      return;
    }

    const editable = doc.accessRole === "owner" || doc.accessRole === "editor";
    isHydratingRef.current = true;
    try {
      if (editor.isEditable !== editable) {
        editor.setEditable(editable, false);
      }

      if (hydratedSeqRef.current !== loadSeqRef.current) {
        hydratedSeqRef.current = loadSeqRef.current;
        if (editor.getHTML() !== doc.content) {
          editor.commands.setContent(doc.content, false);
        }
      }
    } finally {
      isHydratingRef.current = false;
    }
  }, [editor, doc]);

  // Support Ctrl+S / Cmd+S inside the editor.
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canEditRef.current) {
          dirtyRef.current = true;
          commitSave();
        }
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [commitSave]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleBackClick() {
    if (dirtyRef.current && canEditRef.current) {
      await commitSave();
    }
    onBack();
  }

  function handleTitleChange(nextValue: string) {
    setTitle(nextValue);
    latestTitleRef.current = nextValue;
    scheduleSave();
  }

  function handleBlockStyleChange(value: string) {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (value === "paragraph") {
      chain.setParagraph().run();
    } else if (value === "h1") {
      chain.toggleHeading({ level: 1 }).run();
    } else if (value === "h2") {
      chain.toggleHeading({ level: 2 }).run();
    } else if (value === "h3") {
      chain.toggleHeading({ level: 3 }).run();
    }
  }

  function getActiveBlockStyle(): string {
    if (!editor) return "paragraph";
    if (editor.isActive("heading", { level: 1 })) return "h1";
    if (editor.isActive("heading", { level: 2 })) return "h2";
    if (editor.isActive("heading", { level: 3 })) return "h3";
    return "paragraph";
  }

  if (loading) {
    return (
      <main className="workspace-main">
        <div className="state-box" role="status">
          <h2>Loading document...</h2>
          <p>Opening saved content and permissions.</p>
        </div>
      </main>
    );
  }

  if (loadError || !doc) {
    return (
      <main className="workspace-main">
        <div className="state-box" role="alert">
          <h2>Unable to open document</h2>
          <p>{loadError ?? "Document not found."}</p>
          <div className="state-actions">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              Back to documents
            </button>
            <button type="button" className="btn btn-primary" onClick={loadDocument}>
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <div className="editor-topbar">
        <div className="editor-topbar-inner">
          <div className="editor-title-group">
            <button type="button" className="btn btn-secondary btn-compact" onClick={handleBackClick}>
              Back
            </button>
            <input
              id="doc-title-input"
              name="documentTitle"
              type="text"
              aria-label="Document title"
              className="title-input"
              value={title}
              disabled={!canEdit}
              onChange={(event) => handleTitleChange(event.target.value)}
              onBlur={() => {
                if (dirtyRef.current) {
                  commitSave();
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
            />
          </div>

          <div className="editor-actions">
            {canEdit ? (
              <span
                className={`save-status ${saveState === "error" ? "save-status-error" : ""}`}
                role="status"
              >
                {saveState === "saving"
                  ? "Saving..."
                  : saveState === "dirty"
                    ? "Unsaved changes"
                    : saveState === "error"
                      ? saveError || "Save failed"
                      : "Saved"}
              </span>
            ) : (
              <span className="role-tag role-viewer">View only</span>
            )}

            {canEdit && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={() => {
                    dirtyRef.current = true;
                    commitSave();
                  }}
                  disabled={saveState === "saving"}
                >
                  Save now
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={() => setShowImport(true)}
                >
                  Import file
                </button>
              </>
            )}

            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={() => setShowShare(true)}
            >
              Share ({doc.shares.length + 1})
            </button>
          </div>
        </div>
      </div>

      {canEdit ? (
        <div className="toolbar-wrap" role="toolbar" aria-label="Text formatting">
          <div className="toolbar-inner">
            <select
              id="editor-block-style"
              name="blockStyle"
              aria-label="Text style"
              className="tool-select"
              value={getActiveBlockStyle()}
              onChange={(event) => handleBlockStyleChange(event.target.value)}
              disabled={!editor}
            >
              <option value="paragraph">Normal text</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className="tool-btn"
              aria-label="Bold"
              aria-pressed={editor?.isActive("bold") ?? false}
              onClick={() => editor?.chain().focus().toggleBold().run()}
              disabled={!editor}
              style={{ fontWeight: 700 }}
            >
              B
            </button>
            <button
              type="button"
              className="tool-btn"
              aria-label="Italic"
              aria-pressed={editor?.isActive("italic") ?? false}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              disabled={!editor}
              style={{ fontStyle: "italic" }}
            >
              I
            </button>
            <button
              type="button"
              className="tool-btn"
              aria-label="Underline"
              aria-pressed={editor?.isActive("underline") ?? false}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              disabled={!editor}
              style={{ textDecoration: "underline" }}
            >
              U
            </button>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className="tool-btn"
              aria-label="Bulleted list"
              aria-pressed={editor?.isActive("bulletList") ?? false}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              disabled={!editor}
            >
              Bullets
            </button>
            <button
              type="button"
              className="tool-btn"
              aria-label="Numbered list"
              aria-pressed={editor?.isActive("orderedList") ?? false}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              disabled={!editor}
            >
              Numbered
            </button>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className="tool-btn"
              aria-label="Undo"
              onClick={() => editor?.chain().focus().undo().run()}
              disabled={!editor?.can().undo()}
            >
              Undo
            </button>
            <button
              type="button"
              className="tool-btn"
              aria-label="Redo"
              onClick={() => editor?.chain().focus().redo().run()}
              disabled={!editor?.can().redo()}
            >
              Redo
            </button>
            <button
              type="button"
              className="tool-btn"
              aria-label="Clear formatting"
              onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
              disabled={!editor}
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="toolbar-wrap">
          <div className="toolbar-inner">
            <span style={{ fontSize: "14px", color: "var(--ink-secondary)" }}>
              Read-only mode. Shared with you by {doc.ownerName} ({doc.ownerEmail}).
            </span>
          </div>
        </div>
      )}

      <main className="editor-canvas-wrap">
        <div className="editor-meta-strip">
          <span>
            {doc.accessRole === "owner"
              ? "Owner: You"
              : `Owner: ${doc.ownerName} | Your access: ${doc.accessRole === "editor" ? "Editor" : "Viewer"}`}
          </span>
          <span>Supports Bold, Italic, Underline, Headings, and Lists</span>
        </div>

        <article className="paper-sheet">
          <EditorContent editor={editor} />
        </article>
      </main>

      {showShare && (
        <ShareModal
          documentId={doc.id}
          documentTitle={doc.title}
          ownerName={doc.ownerName}
          ownerEmail={doc.ownerEmail}
          isOwner={doc.accessRole === "owner"}
          shares={doc.shares}
          onSharesChange={(nextShares) =>
            setDoc((prev) => (prev ? { ...prev, shares: nextShares } : null))
          }
          onClose={() => setShowShare(false)}
        />
      )}

      {showImport && (
        <ImportModal
          targetDocumentId={doc.id}
          onClose={() => setShowImport(false)}
          onImported={(updatedDoc) => {
            dirtyRef.current = false;
            loadSeqRef.current += 1;
            setDoc(updatedDoc);
            latestContentRef.current = updatedDoc.content;
            if (editor) {
              isHydratingRef.current = true;
              try {
                editor.commands.setContent(updatedDoc.content, false);
                hydratedSeqRef.current = loadSeqRef.current;
              } finally {
                isHydratingRef.current = false;
              }
            }
            setSaveState("saved");
            setShowImport(false);
          }}
        />
      )}
    </div>
  );
}
