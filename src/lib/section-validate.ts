/**
 * Save-time checks for section content (run by the savePage action, and by the tests).
 * The renderers are already defensive; these checks stop oversized or confusing content being stored.
 */
import { BLOCK_BY_KIND, MAX_BLOCKS_PER_COLUMN } from "./blocks";
import { SECTION_BY_TYPE } from "./sections";
import { cleanAnchor } from "./section-style";

export const MAX_SECTION_JSON = 150_000; // characters of JSON per section

type In = { type: string; data: Record<string, unknown> };

/** Returns an editor-friendly error message, or null when every section is acceptable. */
export function validateSections(sections: In[]): string | null {
  const anchors = new Map<string, number>();
  for (let i = 0; i < sections.length; i++) {
    const { type, data } = sections[i];
    const name = `Section ${i + 1} (${SECTION_BY_TYPE[type]?.name ?? type})`;
    if (JSON.stringify(data).length > MAX_SECTION_JSON) return `${name} is too large to save. Split it into smaller sections.`;
    const style = data.style;
    if (style !== undefined && (typeof style !== "object" || style === null || Array.isArray(style))) return `${name}: its appearance settings are not valid.`;
    const anchor = style ? cleanAnchor((style as Record<string, unknown>).anchor) : null;
    if (anchor) {
      if (anchors.has(anchor)) return `${name} uses the anchor name "${anchor}", which section ${anchors.get(anchor)! + 1} already uses. Anchor names must be unique on a page.`;
      anchors.set(anchor, i);
    }
    if (type === "layout") {
      for (const col of ["col1", "col2", "col3", "col4"]) {
        const v = data[col];
        if (v === undefined || v === null) continue;
        if (!Array.isArray(v)) return `${name}: ${col.replace("col", "column ")} is not valid.`;
        if (v.length > MAX_BLOCKS_PER_COLUMN) return `${name}: ${col.replace("col", "column ")} has more than ${MAX_BLOCKS_PER_COLUMN} blocks.`;
        for (const b of v) {
          if (!b || typeof b !== "object" || Array.isArray(b) || typeof (b as Record<string, unknown>).kind !== "string" || !((b as Record<string, unknown>).kind as string in BLOCK_BY_KIND)) {
            return `${name}: ${col.replace("col", "column ")} contains a block type this site doesn't recognise. Remove it and add it again.`;
          }
        }
      }
    }
  }
  return null;
}
