/**
 * Section and page templates (Stage 3). Pure functions only, shared by the editor, the server actions
 * and the tests.
 *
 * A template is a SNAPSHOT. Saving copies sections into public.section_templates; using a template copies
 * them back into a page as ordinary sections. Nothing stays linked: editing or deleting a template never
 * changes pages built from it, and editing those pages never changes the template.
 *
 * Page templates hold sections only. A page's title, address, status and SEO fields are never copied.
 */
import { SECTION_BY_TYPE } from "./sections";
import { validateSections } from "./section-validate";

export const MAX_TEMPLATE_SECTIONS = 40;
export const MAX_TEMPLATE_NAME = 80;
export const MAX_TEMPLATE_DESCRIPTION = 300;

export type TemplateKind = "section" | "page";
export type TemplateSection = { type: string; label: string | null; data: Record<string, unknown>; visible: boolean };
export type Template = { id: string; kind: TemplateKind; name: string; description: string; sections: TemplateSection[]; updated_at: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Copies sections for storing in a template: type, admin label, content and visibility only (no ids, no review flags). */
export function snapshotSections(sections: { type: string; label?: string | null; data: unknown; visible?: boolean }[]): TemplateSection[] {
  return sections
    .filter((s) => s.type in SECTION_BY_TYPE && isObj(s.data))
    .map((s) => ({
      type: s.type,
      label: typeof s.label === "string" && s.label.trim() ? s.label.trim().slice(0, 80) : null,
      data: structuredClone(s.data as Record<string, unknown>),
      visible: s.visible !== false,
    }));
}

/**
 * Reads a stored row defensively. Sections of a type this version of the site doesn't know are left out
 * (they would not render anyway); a row with nothing usable left returns null.
 */
export function parseTemplate(row: unknown): Template | null {
  if (!isObj(row)) return null;
  const kind = row.kind === "section" || row.kind === "page" ? row.kind : null;
  if (!kind || typeof row.id !== "string" || typeof row.name !== "string" || !Array.isArray(row.sections)) return null;
  const sections = snapshotSections(
    row.sections.filter(isObj).map((s) => ({ type: String(s.type ?? ""), label: typeof s.label === "string" ? s.label : null, data: s.data, visible: s.visible !== false })),
  );
  if (!sections.length) return null;
  return {
    id: row.id,
    kind,
    name: row.name,
    description: typeof row.description === "string" ? row.description : "",
    sections: kind === "section" ? sections.slice(0, 1) : sections.slice(0, MAX_TEMPLATE_SECTIONS),
    updated_at: typeof row.updated_at === "string" ? row.updated_at : "",
  };
}

/** Checks a template before saving. Returns an editor-friendly message, or null when it can be saved. */
export function validateTemplate(input: { kind: string; name: string; description?: string; sections: TemplateSection[] }): string | null {
  if (input.kind !== "section" && input.kind !== "page") return "Unknown template type.";
  const name = input.name.trim();
  if (!name) return "Give the template a name.";
  if (name.length > MAX_TEMPLATE_NAME) return `Template names can be up to ${MAX_TEMPLATE_NAME} characters.`;
  if ((input.description ?? "").length > MAX_TEMPLATE_DESCRIPTION) return `Descriptions can be up to ${MAX_TEMPLATE_DESCRIPTION} characters.`;
  if (!input.sections.length) return input.kind === "page" ? "This page has no sections to save." : "There is no section to save.";
  if (input.kind === "section" && input.sections.length !== 1) return "A section template holds exactly one section.";
  if (input.sections.length > MAX_TEMPLATE_SECTIONS) return `A page template can hold up to ${MAX_TEMPLATE_SECTIONS} sections. This page has ${input.sections.length}.`;
  if (input.sections.some((s) => !(s.type in SECTION_BY_TYPE))) return "The template contains a section type this site doesn't recognise.";
  return validateSections(input.sections.map((s) => ({ type: s.type, data: s.data })));
}

/** Short description of what a template contains, e.g. "Layout (columns and blocks)" or "5 sections". */
export function templateSummary(t: Template): string {
  if (t.kind === "section") return SECTION_BY_TYPE[t.sections[0].type]?.name ?? t.sections[0].type;
  return `${t.sections.length} section${t.sections.length === 1 ? "" : "s"}`;
}

/** Postgres/PostgREST errors that mean the templates table doesn't exist on this database yet. */
export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = error.message ?? "";
  return error.code === "42P01" || error.code === "PGRST205" || (/section_templates/.test(msg) && /does not exist|could not find/i.test(msg));
}
