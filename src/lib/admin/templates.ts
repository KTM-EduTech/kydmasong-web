import "server-only";
import type { AdminContext } from "@/lib/auth";
import { isMissingTableError, parseTemplate, type Template } from "@/lib/templates";

export type TemplatesState = { available: boolean; templates: Template[] };

/**
 * Loads every template for the admin. If the templates table doesn't exist on this database yet (the
 * migration hasn't been applied), templates are simply switched off instead of breaking the editor.
 */
export async function loadTemplates(ctx: Pick<AdminContext, "supabase">): Promise<TemplatesState> {
  const { data, error } = await ctx.supabase
    .from("section_templates")
    .select("id, kind, name, description, sections, updated_at")
    .order("kind")
    .order("name");
  if (error) {
    if (!isMissingTableError(error)) console.error("Templates could not be loaded:", error.message);
    return { available: false, templates: [] };
  }
  return { available: true, templates: (data ?? []).map(parseTemplate).filter((t): t is Template => t !== null) };
}
