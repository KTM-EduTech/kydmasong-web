import { requireAdmin } from "@/lib/auth";
import { loadTemplates } from "@/lib/admin/templates";
import { templateSummary } from "@/lib/templates";
import { PagesList } from "./PagesList";

export const metadata = { title: "Pages" };

export default async function PagesIndex({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const ctx = await requireAdmin();
  const { supabase } = ctx;
  const { templates } = await loadTemplates(ctx);
  const pageTemplates = templates.filter((t) => t.kind === "page").map((t) => ({ id: t.id, name: t.name, summary: templateSummary(t) }));
  const { data } = await supabase
    .from("pages")
    .select("id, title, slug, status, needs_review, updated_at, sort_order")
    .order("sort_order")
    .order("title");
  return <PagesList pages={data ?? []} openNew={(await searchParams).new === "1"} pageTemplates={pageTemplates} />;
}
