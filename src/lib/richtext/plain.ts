/** Browser-safe helpers for rich text fields (no sanitiser needed: the output is a document, not HTML). */

/**
 * Plain text (blank lines between paragraphs, single line breaks inside) -> a rich text document.
 * Used when a field that used to be plain text is opened in the rich text editor, so nothing is lost.
 */
export function plainToDoc(text: string): { type: "doc"; content: unknown[] } {
  const paras = text
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n\s*\n/)
    .filter((p) => p.trim());
  if (!paras.length) return { type: "doc", content: [{ type: "paragraph" }] };
  return {
    type: "doc",
    content: paras.map((p) => {
      const lines = p.trim().split("\n");
      const content: unknown[] = [];
      lines.forEach((line, i) => {
        if (i > 0) content.push({ type: "hardBreak" });
        if (line) content.push({ type: "text", text: line });
      });
      return content.length ? { type: "paragraph", content } : { type: "paragraph" };
    }),
  };
}

