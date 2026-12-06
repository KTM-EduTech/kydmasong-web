"use client";
import { useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Copy, Plus, Trash2 } from "@/components/icons";
import { BLOCK_BY_KIND, BLOCK_DEFS, MAX_BLOCKS_PER_COLUMN, type Block } from "@/lib/blocks";
import { AutoForm } from "./AutoForm";
import { Field as FieldWrap } from "./ui";

/** Short text that identifies a block in its collapsed row. */
function blockSummary(b: Block): string {
  const pick = (k: string) => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  if (b.kind === "buttons" && Array.isArray(b.items)) return (b.items as { label?: string }[]).map((i) => i.label).filter(Boolean).join(" · ");
  if (b.kind === "list" && Array.isArray(b.items)) return `${b.items.length} point${b.items.length === 1 ? "" : "s"}`;
  if (b.kind === "map") return b.source === "current" ? "Current location" : b.source === "url" ? pick("url") : "Main base";
  return pick("text") || pick("title") || pick("caption") || pick("value") || pick("url") || "";
}

/** Editor for a column's list of content blocks. */
export function BlocksField({ label, help, value, onChange, mediaUrls }: { label: string; help?: string; value: Block[]; onChange: (v: Block[]) => void; mediaUrls: Record<string, string> }) {
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const full = value.length >= MAX_BLOCKS_PER_COLUMN;

  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
    setOpen(open === i ? i + d : open);
  };
  const add = (kind: string) => {
    const def = BLOCK_BY_KIND[kind];
    onChange([...value, { kind, ...structuredClone(def.defaults) }]);
    setOpen(value.length);
    setAdding(false);
  };

  return (
    <FieldWrap label={label} help={help}>
      <div className="rounded-xl border border-line bg-bg/60 p-3">
        {value.length === 0 && <p className="px-1 py-2 text-sm text-muted">No blocks yet. This column will be empty.</p>}
        <ol className="space-y-2">
          {value.map((b, i) => {
            const def = BLOCK_BY_KIND[b.kind];
            const isOpen = open === i;
            const summary = blockSummary(b);
            return (
              <li key={i} className="rounded-lg border border-line bg-surface">
                <div className="flex items-center gap-1 px-2 py-1.5">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                    {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{def?.name ?? `Unknown block (${b.kind})`}</span>
                      {summary && <span className="block truncate text-xs text-muted">{summary}</span>}
                    </span>
                  </button>
                  <button type="button" className="rounded p-1.5 hover:bg-bg-alt disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${def?.name ?? "block"} ${i + 1} up`}>
                    <ChevronUp size={15} />
                  </button>
                  <button type="button" className="rounded p-1.5 hover:bg-bg-alt disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={`Move ${def?.name ?? "block"} ${i + 1} down`}>
                    <ChevronDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="rounded p-1.5 hover:bg-bg-alt disabled:opacity-30"
                    disabled={full}
                    onClick={() => onChange([...value.slice(0, i + 1), structuredClone(b), ...value.slice(i + 1)])}
                    aria-label={`Duplicate ${def?.name ?? "block"} ${i + 1}`}
                  >
                    <Copy size={15} />
                  </button>
                  <button
                    type="button"
                    className="rounded p-1.5 text-red-700 hover:bg-red-50"
                    onClick={() => {
                      onChange(value.filter((_, j) => j !== i));
                      setOpen(null);
                    }}
                    aria-label={`Remove ${def?.name ?? "block"} ${i + 1}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                {isOpen && def && (
                  <div className="border-t border-line p-4">
                    <p className="mb-3 text-sm text-muted">{def.description}</p>
                    <AutoForm fields={def.fields} value={b} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...v, kind: b.kind } : x)))} mediaUrls={mediaUrls} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {adding ? (
          <div className="mt-3 rounded-lg border border-line bg-surface p-3">
            <p className="mb-2 text-sm font-semibold" id="add-block-title">
              Add a block
            </p>
            <ul className="grid gap-2 sm:grid-cols-2" aria-labelledby="add-block-title">
              {BLOCK_DEFS.map((d) => (
                <li key={d.kind}>
                  <button type="button" className="h-full w-full rounded-lg border border-line px-3 py-2 text-left transition hover:border-navy hover:bg-bg-alt" onClick={() => add(d.kind)}>
                    <span className="block text-sm font-semibold">{d.name}</span>
                    <span className="block text-xs text-muted">{d.description}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-2 text-sm text-muted underline" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line px-3 py-2 text-sm font-medium hover:border-navy disabled:opacity-40"
            onClick={() => setAdding(true)}
            disabled={full}
          >
            <Plus size={14} /> Add block{full ? ` (maximum ${MAX_BLOCKS_PER_COLUMN})` : ""}
          </button>
        )}
      </div>
    </FieldWrap>
  );
}
