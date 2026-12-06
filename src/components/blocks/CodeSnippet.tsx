import { CODE_LANGUAGE_OPTIONS } from "@/lib/code-languages";
import { CopyCodeButton } from "./CopyCodeButton";

export const CODE_LANGUAGES = CODE_LANGUAGE_OPTIONS;
export const MAX_CODE_LENGTH = 20000;

/**
 * Shows code AS TEXT for visitors to read and copy. It is never run: React escapes every character, so
 * <script> or HTML in a snippet is displayed literally. (To show another website, use an embed section.)
 */
export function CodeSnippet({ code, language, filename, lineNumbers, wrap, copy, compact }: {
  code: string;
  language: string;
  filename?: string;
  lineNumbers?: boolean;
  wrap?: boolean;
  copy?: boolean;
  compact?: boolean;
}) {
  const text = code.replace(/\r\n?/g, "\n").replace(/\n+$/, "").slice(0, MAX_CODE_LENGTH);
  if (!text.trim()) return null;
  const lang = CODE_LANGUAGES.find((l) => l.value === language) ?? CODE_LANGUAGES[0];
  const label = [filename, lang.value !== "text" ? lang.label : ""].filter(Boolean).join(" · ") || "Code";
  return (
    <figure className={`kyd-code ${compact ? "kyd-code-compact" : ""}`} data-lang={lang.value}>
      <figcaption className="kyd-code-bar">
        <span className="kyd-code-label">{label}</span>
        {copy !== false && <CopyCodeButton text={text} />}
      </figcaption>
      <pre tabIndex={0} aria-label={`${label}, code`} data-wrap={wrap ? "" : undefined} data-lines={lineNumbers ? "" : undefined}>
        <code>
          {lineNumbers
            ? text.split("\n").map((line, i) => (
                <span key={i} className="kyd-code-line">
                  {line || " "}
                  {"\n"}
                </span>
              ))
            : text}
        </code>
      </pre>
    </figure>
  );
}
