"use server";
import { assertAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { checkEmbeddable } from "@/lib/embed-check";
import type { EmbedCheck } from "@/lib/embeds";
import type { ActionResult } from "@/lib/admin/util";

/** The approved hosts, so the editor preview applies exactly the same rules as the public page. */
export async function getEmbedDomains(): Promise<ActionResult<string[]>> {
  await assertAdmin();
  const s = await getSettings();
  return { ok: true, data: s.embed_domains };
}

/** "Check embedding" in the editor. Admin only; the URL must be on the approved list (see lib/embed-check.ts). */
export async function checkEmbedUrl(url: unknown): Promise<ActionResult<EmbedCheck>> {
  await assertAdmin();
  if (typeof url !== "string" || url.length > 2000) return { ok: false, error: "Enter a web address." };
  const s = await getSettings();
  return { ok: true, data: await checkEmbeddable(url, s.embed_domains) };
}
