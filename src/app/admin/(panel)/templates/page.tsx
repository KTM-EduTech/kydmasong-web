import { requireAdmin } from "@/lib/auth";
import { loadTemplates } from "@/lib/admin/templates";
import { TemplatesList } from "./TemplatesList";

export const metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const ctx = await requireAdmin();
  const state = await loadTemplates(ctx);
  return <TemplatesList available={state.available} templates={state.templates} />;
}
