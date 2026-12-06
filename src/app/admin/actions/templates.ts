"use server";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { dbError, logActivity, type ActionResult } from "@/lib/admin/util";
import { MAX_TEMPLATE_DESCRIPTION, MAX_TEMPLATE_NAME, isMissingTableError, parseTemplate, snapshotSections, validateTemplate, type Template } from "@/lib/templates";

const NOT_SET_UP = "Templates aren't set up on this database yet. Ask for the templates migration to be applied.";

const inputSchema = z.object({
  kind: z.enum(["section", "page"]),
  name: z.string().trim().min(1, "Give the template a name.").max(MAX_TEMPLATE_NAME),
  description: z.string().trim().max(MAX_TEMPLATE_DESCRIPTION).default(""),
  sections: z.array(z.object({ type: z.string(), label: z.string().nullable().optional(), data: z.record(z.string(), z.unknown()), visible: z.boolean().optional() })),
});

function templateError(error: { code?: string; message: string }, kind: string, name: string): string {
  if (isMissingTableError(error)) return NOT_SET_UP;
  if (error.code === "23505") return `${kind ? `A ${kind} template` : "Another template of this type"} called "${name}" already exists. Choose another name, or delete the old one under Templates.`;
  return dbError(error);
}

/** Saves a snapshot of one section (kind "section") or of a page's sections (kind "page"). */
export async function saveTemplate(input: z.input<typeof inputSchema>): Promise<ActionResult<{ template: Template }>> {
  const ctx = await assertAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const sections = snapshotSections(parsed.data.sections);
  const problem = validateTemplate({ ...parsed.data, sections });
  if (problem) return { ok: false, error: problem };
  const { data, error } = await ctx.supabase
    .from("section_templates")
    .insert({ kind: parsed.data.kind, name: parsed.data.name, description: parsed.data.description, sections })
    .select("id, kind, name, description, sections, updated_at")
    .single();
  if (error) return { ok: false, error: templateError(error, parsed.data.kind, parsed.data.name) };
  const template = parseTemplate(data);
  if (!template) return { ok: false, error: "The template was saved but could not be read back. Reload the page." };
  await logActivity(ctx, "created", "template", template.id, template.name);
  return { ok: true, data: { template } };
}

/** Renames a template or changes its description (its sections stay as saved). */
export async function updateTemplate(id: string, input: { name: string; description: string }): Promise<ActionResult> {
  const ctx = await assertAdmin();
  const parsed = z
    .object({ id: z.string().uuid(), name: z.string().trim().min(1, "Give the template a name.").max(MAX_TEMPLATE_NAME), description: z.string().trim().max(MAX_TEMPLATE_DESCRIPTION) })
    .safeParse({ id, ...input });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { data, error } = await ctx.supabase
    .from("section_templates")
    .update({ name: parsed.data.name, description: parsed.data.description })
    .eq("id", parsed.data.id)
    .select("kind")
    .maybeSingle();
  if (error) return { ok: false, error: templateError(error, "", parsed.data.name) };
  if (!data) return { ok: false, error: "That template no longer exists." };
  await logActivity(ctx, "updated", "template", parsed.data.id, parsed.data.name);
  return { ok: true };
}

/** Deletes a template. Pages built from it are not affected (they hold their own copies). */
export async function deleteTemplate(id: string): Promise<ActionResult> {
  const ctx = await assertAdmin();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Unknown template." };
  const { data, error } = await ctx.supabase.from("section_templates").delete().eq("id", id).select("name").maybeSingle();
  if (error) return { ok: false, error: templateError(error, "", "") };
  if (data) await logActivity(ctx, "deleted", "template", id, data.name as string);
  return { ok: true };
}
