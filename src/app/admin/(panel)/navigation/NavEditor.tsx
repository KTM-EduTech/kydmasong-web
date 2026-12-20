"use client";
import { useState } from "react";
import { ArrowLeftToLine, ArrowRightToLine, CheckCircle2, Plus, Save, Trash2 } from "@/components/icons";
import clsx from "clsx";
import { saveMenu } from "@/app/admin/actions/site";
import type { NavItem } from "@/lib/types";
import { SortableList } from "@/components/admin/Sortable";
import { Button, PageHeading, Select, StatusBadge, TextInput, Toggle, useConfirm, useToast, useUnsavedWarning } from "@/components/admin/ui";

/**
 * Nesting depth per menu (0 = flat). The header allows 3 levels:
 *   0 top-level link / menu trigger → 1 dropdown link or mega menu column → 2 link inside a column.
 * Keep in sync with MAX_DEPTH in src/app/admin/actions/site.ts.
 */
const MAX_DEPTH: Record<string, number> = { header: 2 };

const MENUS = [
  { key: "header", label: "Main menu (header)", nested: true },
  { key: "footer_resources", label: "Footer: Resources" },
  { key: "footer_quick_links", label: "Footer: Quick links" },
  { key: "footer_tools", label: "Footer: Tools" },
  { key: "footer_legal", label: "Footer: Legal links" },
] as const;

type Item = Pick<NavItem, "id" | "parent_id" | "label" | "page_id" | "url" | "open_in_new_tab" | "is_button" | "enabled">;
type PageOpt = { id: string; title: string; slug: string; status: string };

/** Flat list where every item is followed by its children (depth-first); depth comes from parent_id. */
function ordered(items: NavItem[], menu: string): Item[] {
  const mine = items.filter((i) => i.menu === menu);
  const out: Item[] = [];
  const walk = (parent: string | null) =>
    mine
      .filter((i) => i.parent_id === parent)
      .sort((a, b) => a.position - b.position)
      .forEach((i) => {
        out.push(i);
        walk(i.id);
      });
  walk(null);
  return out;
}

/** Depth of each item in a flat list (0 = top level). */
function depthsOf(xs: Item[]): Map<string, number> {
  const d = new Map<string, number>();
  for (const i of xs) d.set(i.id, i.parent_id && d.has(i.parent_id) ? d.get(i.parent_id)! + 1 : 0);
  return d;
}

/**
 * Rebuild parent_id from wanted depths: each item can be at most one level deeper than the item above it
 * (and never deeper than maxDepth); its parent is the nearest item above it one level up.
 */
function withDepths(xs: Item[], want: (i: Item) => number, maxDepth: number): Item[] {
  const stack: string[] = [];
  let prev = -1;
  return xs.map((i) => {
    const depth = Math.max(0, Math.min(want(i), prev + 1, maxDepth));
    stack[depth] = i.id;
    prev = depth;
    return { ...i, parent_id: depth ? stack[depth - 1] : null };
  });
}

export function NavEditor({ items, pages }: { items: NavItem[]; pages: PageOpt[] }) {
  const [menu, setMenu] = useState<(typeof MENUS)[number]["key"]>("header");
  const [lists, setLists] = useState<Record<string, Item[]>>(() => Object.fromEntries(MENUS.map((m) => [m.key, ordered(items, m.key)])));
  const [selected, setSelected] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Time of the last successful save; shown next to the button until the next edit. */
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  useUnsavedWarning(dirty);
  const list = lists[menu];
  const maxDepth = MAX_DEPTH[menu] ?? 0;
  const nested = maxDepth > 0;
  const depth = depthsOf(list);
  // A top-level item whose children have children is shown on the site as a mega menu.
  const isMega = (id: string) => list.some((c) => c.parent_id === id && list.some((g) => g.parent_id === c.id));
  const setList = (next: Item[]) => {
    setLists((l) => ({ ...l, [menu]: next }));
    setDirty(true);
    setSavedAt(null);
  };
  const upd = (id: string, patch: Partial<Item>) => setList(list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  // After a drag, items keep their depth where possible (clamped to fit their new place).
  const normalise = (xs: Item[]) => withDepths(xs, (i) => depth.get(i.id) ?? 0, maxDepth);
  // An item and everything nested under it, in list order.
  const descendants = (id: string): Set<string> => {
    const out = new Set<string>([id]);
    for (const i of list) if (i.parent_id && out.has(i.parent_id)) out.add(i.id);
    return out;
  };
  // Indent/outdent moves the item together with its children.
  const shift = (id: string, by: 1 | -1) => {
    const moving = descendants(id);
    setList(withDepths(list, (i) => (depth.get(i.id) ?? 0) + (moving.has(i.id) ? by : 0), maxDepth));
  };

  const save = async () => {
    setSaving(true);
    const r = await saveMenu(menu, list);
    setSaving(false);
    if (!r.ok) return toast("error", r.error);
    setDirty(false);
    setSavedAt(new Date());
    toast("ok", "Menu saved. The website is updated.");
  };

  const sel = list.find((i) => i.id === selected);
  const pageLabel = (id: string | null) => pages.find((p) => p.id === id);

  return (
    <>
      <PageHeading
        title="Navigation"
        description="Edit the header and footer menus. Drag to reorder; indent an item to put it in a dropdown. In the main menu, indent a dropdown item once more to turn its parent into a mega menu column."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={saving || !dirty}>
              <Save size={16} /> {saving ? "Saving…" : "Save menu"}
            </Button>
            {/* Saving can take several seconds (database + website refresh), so the result stays visible. */}
            <span role="status" aria-live="polite" className="text-sm text-muted">
              {saving ? (
                "Saving and updating the website. This can take up to 15 seconds."
              ) : savedAt && !dirty ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <CheckCircle2 size={14} aria-hidden /> Saved at {savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. The website is updated.
                </span>
              ) : null}
            </span>
          </div>
        }
      />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist">
        {MENUS.map((m) => (
          <button
            key={m.key}
            role="tab"
            aria-selected={menu === m.key}
            onClick={async () => {
              if (dirty && !(await confirm({ title: "Unsaved changes", body: "Switch menus without saving?", confirmLabel: "Discard changes" }))) return;
              if (dirty) {
                setLists(Object.fromEntries(MENUS.map((x) => [x.key, ordered(items, x.key)])));
                setDirty(false);
              }
              setMenu(m.key);
              setSelected(null);
            }}
            className={clsx("rounded-full px-4 py-2 text-sm font-semibold", menu === m.key ? "bg-navy text-white" : "border border-line bg-surface")}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div>
          <SortableList
            items={list}
            onReorder={(next) => setList(nested ? normalise(next) : next)}
            render={(i, handle, idx) => {
              const page = pageLabel(i.page_id);
              const d = depth.get(i.id) ?? 0;
              const prevDepth = idx > 0 ? (depth.get(list[idx - 1].id) ?? 0) : -1;
              const canIndent = nested && idx > 0 && d < maxDepth && d <= prevDepth;
              const isColumn = d === 1 && list.some((g) => g.parent_id === i.id);
              return (
                <div
                  className={clsx(
                    "flex items-center gap-2 rounded-xl border bg-surface px-2 py-2",
                    selected === i.id ? "border-navy ring-2 ring-gold/60" : "border-line",
                    d === 1 && "ml-10",
                    d === 2 && "ml-20",
                    !i.enabled && "opacity-60",
                  )}
                >
                  {handle}
                  <button className="min-w-0 flex-1 text-left" onClick={() => setSelected(i.id)}>
                    <span className="block font-semibold">{i.label || "Untitled"}</span>
                    <span className="block truncate text-xs text-muted">
                      {page ? `Page: ${page.title}${page.status !== "published" ? " (draft, hidden)" : ""}` : i.url}
                    </span>
                  </button>
                  {d === 0 && isMega(i.id) && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-navy">Mega menu</span>}
                  {isColumn && <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-muted">Column</span>}
                  {i.is_button && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-navy">Gold button</span>}
                  {!i.enabled && <StatusBadge status="hidden" />}
                  {nested && d > 0 && (
                    <button
                      className="rounded-lg p-2 hover:bg-bg-alt"
                      onClick={() => shift(i.id, -1)}
                      aria-label={`Move ${i.label || "item"} one level out`}
                      title="Outdent (one level out)"
                    >
                      <ArrowLeftToLine size={16} />
                    </button>
                  )}
                  {canIndent && (
                    <button
                      className="rounded-lg p-2 hover:bg-bg-alt"
                      onClick={() => shift(i.id, 1)}
                      aria-label={d === 0 ? `Move ${i.label || "item"} into the dropdown above` : `Move ${i.label || "item"} into the mega menu column above`}
                      title={d === 0 ? "Indent into dropdown" : "Indent into mega menu column"}
                    >
                      <ArrowRightToLine size={16} />
                    </button>
                  )}
                  <button
                    className="rounded-lg p-2 text-red-700 hover:bg-red-50"
                    aria-label={`Remove ${i.label}`}
                    onClick={() => {
                      const gone = descendants(i.id);
                      setList(withDepths(list.filter((x) => !gone.has(x.id)), (x) => depth.get(x.id) ?? 0, maxDepth));
                      if (selected === i.id) setSelected(null);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            }}
          />
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => {
              const id = `tmp-${Math.random().toString(36).slice(2)}`;
              setList([...list, { id, parent_id: null, label: "New link", page_id: null, url: "/", open_in_new_tab: false, is_button: false, enabled: true }]);
              setSelected(id);
            }}
          >
            <Plus size={16} /> Add item
          </Button>
        </div>
        <aside className="rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-24 lg:self-start">
          {sel ? (
            <div className="space-y-4">
              <h2 className="font-semibold">Edit item</h2>
              <TextInput label="Label" value={sel.label} onChange={(v) => upd(sel.id, { label: v })} max={80} />
              <Select
                label="Links to"
                value={sel.page_id ? "page" : "url"}
                onChange={(v) => upd(sel.id, v === "page" ? { page_id: pages[0]?.id ?? null, url: null } : { page_id: null, url: "/" })}
                options={[
                  { value: "page", label: "A page on this site" },
                  { value: "url", label: "A URL (external site or path)" },
                ]}
              />
              {sel.page_id ? (
                <Select
                  label="Page"
                  value={sel.page_id}
                  onChange={(v) => upd(sel.id, { page_id: v })}
                  options={pages.map((p) => ({ value: p.id, label: `${p.title}${p.status !== "published" ? " (draft)" : ""}` }))}
                  help="If the page is unpublished, the link hides itself automatically."
                />
              ) : (
                <TextInput label="URL" value={sel.url ?? ""} onChange={(v) => upd(sel.id, { url: v })} help="e.g. /contact-us or https://github.com/KTM-EduTech" />
              )}
              <Toggle label="Enabled" checked={sel.enabled} onChange={(v) => upd(sel.id, { enabled: v })} help="Disabled items are kept but not shown." />
              <Toggle label="Open in a new tab" checked={sel.open_in_new_tab} onChange={(v) => upd(sel.id, { open_in_new_tab: v })} />
              {menu === "header" && !sel.parent_id && (
                <Toggle label="Show as gold button" checked={sel.is_button} onChange={(v) => upd(sel.id, { is_button: v })} />
              )}
              {menu === "header" && (depth.get(sel.id) ?? 0) === 1 && list.some((g) => g.parent_id === sel.id) && (
                <p className="rounded-xl bg-bg-alt p-3 text-xs text-muted">
                  This item is a <strong>mega menu column heading</strong>. To show it as plain text instead of a link, choose
                  “A URL” and enter <code>#</code>.
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Select an item to edit its label, destination and options.</p>
          )}
        </aside>
      </div>
    </>
  );
}
