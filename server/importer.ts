import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import { sanitizeDocumentHtml } from "./sanitize.js";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".docx"] as const;

export interface ImportedContent {
  suggestedTitle: string;
  html: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function plainTextToHtml(raw: string): string {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return "<p></p>";
  }

  const paragraphs = normalized.split(/\n{2,}/).map((block) => {
    const escapedLines = block.split("\n").map((line) => escapeHtml(line));
    return `<p>${escapedLines.join("<br>")}</p>`;
  });

  return paragraphs.join("");
}

export async function parseUploadedFile(
  originalName: string,
  buffer: Buffer
): Promise<ImportedContent> {
  const ext = path.extname(originalName).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext as (typeof SUPPORTED_EXTENSIONS)[number])) {
    throw new Error(
      `Unsupported file type "${ext || "unknown"}". Supported formats: .txt, .md, .docx.`
    );
  }

  if (buffer.length === 0) {
    throw new Error("The uploaded file is empty.");
  }

  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 2 MB upload limit.");
  }

  const baseName = path.basename(originalName, ext).trim();
  const suggestedTitle = baseName.slice(0, 120) || "Imported document";

  let rawHtml = "";
  if (ext === ".txt") {
    rawHtml = plainTextToHtml(buffer.toString("utf8"));
  } else if (ext === ".md") {
    const markdown = buffer.toString("utf8");
    const parsed = await marked.parse(markdown, { async: true });
    rawHtml = parsed;
  } else {
    try {
      const result = await mammoth.convertToHtml({ buffer });
      rawHtml = result.value;
    } catch {
      throw new Error("Could not read this .docx file. Make sure it is a valid Word document.");
    }
  }

  const html = sanitizeDocumentHtml(rawHtml);
  return { suggestedTitle, html };
}
