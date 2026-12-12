"use client";
import { useState } from "react";
import { Bookmark, Pencil, Templates, Trash2 } from "@/components/icons";
import { deleteTemplate, updateTemplate } from "@/app/admin/actions/templates";
import { SECTION_BY_TYPE } from "@/lib/sections";
import { MAX_TEMPLATE_DESCRIPTION, MAX_TEMPLATE_NAME, templateSummary, type Template } from "@/lib/templates";
import { Button, Card, Modal, PageHeading, TextArea, TextInput, useConfirm, useToast } from "@/components/admin/ui";

const when = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export function TemplatesList({ available, templates }: { available: boolean; templates: Template[] }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState(templates);
  const [editing, setEditing] = useState<Template | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const startEdit = (t: Template) => {
    setEditing(t);
    setName(t.name);
    setDescription(t.description);
  };
  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    const r = await updateTemplate(editing.id, { name, description });
    setBusy(false);
    if (!r.ok) return toast("error", r.error);
    setItems((xs) => xs.map((x) => (x.id === editing.id ? { ...x, name: name.trim(), description: description.trim() } : x)));
    setEditing(null);
    toast("ok", "Template updated");
  };
  const remove = async (t: Template) => {
    const ok = await confirm({
      title: "Delete template?",
      body: `"${t.name}" will be deleted. Pages that were built from it keep their own copies and are not changed.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const r = await deleteTemplate(t.id);
    if (!r.ok) return toast("error", r.error);
    setItems((xs) => xs.filter((x) => x.id !== t.id));
    toast("ok", "Template deleted");
  };

  const groups: { kind: Template["kind"]; title: string; hint: string }[] = [
    { kind: "section", title: "Section templates", hint: "One section each. Add them with Add section → Your templates." },
    { kind: "page", title: "Page templates", hint: "A whole page's sections. Use them with Pages → New page → Start from, or Add section → Your templates." },
  ];

  return (
    <>
      <PageHeading
        title="Templates"
        description="Reusable copies of sections and pages. Using a template adds a copy; editing or deleting a template never changes pages built from it."
      />
      {!available ? (
        <Card>
          <p className="text-sm text-muted">Templates aren&rsquo;t set up on this database yet. Ask for the templates migration to be applied.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => {
            const list = items.filter((t) => t.kind === g.kind);
            return (
              <Card key={g.kind} title={g.title}>
                <p className="mb-4 text-sm text-muted">{g.hint}</p>
                {list.length === 0 ? (
                  <p className="text-sm text-muted">
                    None yet. In a page, use{" "}
                    {g.kind === "section" ? "the bookmark icon on a section (Save as template)" : "Save page as template at the top"}.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {list.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-start gap-3 py-3">
                        <span className="mt-1 text-muted" aria-hidden>
                          {t.kind === "page" ? <Templates size={16} /> : <Bookmark size={16} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{t.name}</p>
                          <p className="text-sm text-muted">
                            {templateSummary(t)}
                            {t.kind === "page" && `: ${t.sections.map((s) => SECTION_BY_TYPE[s.type]?.name ?? s.type).join(", ")}`}
                            {t.updated_at && ` · updated ${when(t.updated_at)}`}
                          </p>
                          {t.description && <p className="mt-1 text-sm">{t.description}</p>}
                        </div>
                        <div className="flex gap-1">
                          <button className="rounded-lg p-2 hover:bg-bg-alt" aria-label={`Rename ${t.name}`} title="Rename or describe" onClick={() => startEdit(t)}>
                            <Pencil size={16} />
                          </button>
                          <button className="rounded-lg p-2 text-red-700 hover:bg-red-50" aria-label={`Delete ${t.name}`} title="Delete" onClick={() => remove(t)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Rename template">
        <div className="space-y-4">
          <TextInput label="Template name" value={name} onChange={setName} required max={MAX_TEMPLATE_NAME} />
          <TextArea label="Description (optional)" value={description} onChange={setDescription} max={MAX_TEMPLATE_DESCRIPTION} rows={2} />
          <p className="text-sm text-muted">To change a template&rsquo;s content, edit a page, save it again as a template, then delete the old one.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={busy || !name.trim()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
