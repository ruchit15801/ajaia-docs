import sanitizeHtml from "sanitize-html";

// Restrict stored document markup to the exact tags our Tiptap toolbar emits.
const ALLOWED_TAGS = [
  "p",
  "br",
  "h1",
  "h2",
  "h3",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "blockquote"
];

export function sanitizeDocumentHtml(dirty: string): string {
  const cleaned = sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: "discard"
  }).trim();

  // Tiptap expects at least one paragraph node when a document is empty.
  return cleaned.length > 0 ? cleaned : "<p></p>";
}
