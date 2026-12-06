"use client";
import { useId } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "@/components/icons";
import type { Field } from "@/lib/sections";
import { plainToDoc } from "@/lib/richtext/plain";
import type { Block } from "@/lib/blocks";
import { BlocksField } from "./BlocksField";
import { EmbedCodeField, EmbedUrlField } from "./EmbedFields";
import { MediaField } from "./MediaPicker";
import { RichTextEditor } from "./RichTextEditor";
import { Button, Select, StringList, TextArea, TextInput, Toggle, Field as FieldWrap, inputCls } from "./ui";

type Data = Record<string, unknown>;

/** Renders an editable form for a list of field definitions (used by page sections). */
export function AutoForm({ fields, value, onChange, mediaUrls }: { fields: Field[]; value: Data; onChange: (v: Data) => void; mediaUrls: Record<string, string> }) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  // A select with no saved value shows (and behaves as) its first option.
  const current = (key: string) => {
    const v = value[key];
    if (typeof v === "string" && v) return v;
    const f = fields.find((x) => x.key === key);
    return f?.type === "select" ? f.options[0]?.value ?? "" : "";
  };
  const visible = fields.filter((f) => !f.showIf || f.showIf.equals.includes(current(f.showIf.key)));
  return (
    <div className="space-y-4">
      {visible.map((f) => (
        f.type === "embedUrl" ? (
          <EmbedUrlField key={f.key} label={f.label} data={value} onPatch={(p) => onChange({ ...value, ...p })} />
        ) : f.type === "embedCode" ? (
          <EmbedCodeField key={f.key} label={f.label} data={value} onPatch={(p) => onChange({ ...value, ...p })} />
        ) : (
          <FieldInput key={f.key} field={f} value={value[f.key]} onChange={(v) => set(f.key, v)} mediaUrls={mediaUrls} />
        )
      ))}
    </div>
  );
}

function FieldInput({ field: f, value, onChange, mediaUrls }: { field: Field; value: unknown; onChange: (v: unknown) => void; mediaUrls: Record<string, string> }) {
  switch (f.type) {
    case "text":
      return <TextInput label={f.label} value={(value as string) ?? ""} onChange={onChange} max={f.max} help={f.help} required={f.required} />;
    case "url":
      return <TextInput label={f.label} value={(value as string) ?? ""} onChange={onChange} help={f.help ?? "A page path like /contact-us, or a full https:// address"} />;
    case "textarea":
      return <TextArea label={f.label} value={(value as string) ?? ""} onChange={onChange} max={f.max} help={f.help ?? "Leave a blank line between paragraphs."} />;
    case "richtext":
      // Fields that used to be plain text open as paragraphs, so older content is kept.
      return <RichTextEditor label={f.label} value={typeof value === "string" ? plainToDoc(value) : value} onChange={onChange} help={f.help} />;
    case "media":
      return <MediaField label={f.label} value={(value as string) ?? null} onChange={(id) => onChange(id)} preview={value ? mediaUrls[value as string] : undefined} help={f.help} />;
    case "boolean":
      return <Toggle label={f.label} checked={Boolean(value)} onChange={onChange} help={f.help} />;
    case "number":
      return <NumberInput field={f} value={value} onChange={onChange} />;
    case "code":
      return <CodeInput field={f} value={typeof value === "string" ? value : ""} onChange={onChange} />;
    case "select":
      return <Select label={f.label} value={(value as string) ?? f.options[0].value} onChange={onChange} options={f.options} help={f.help} />;
    case "strings":
      return <StringList label={f.label} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} help={f.help} />;
    case "items":
      return <ItemsField field={f} value={Array.isArray(value) ? (value as Data[]) : []} onChange={onChange} mediaUrls={mediaUrls} />;
    case "blocks":
      return <BlocksField label={f.label} help={f.help} value={Array.isArray(value) ? (value as Block[]) : []} onChange={onChange} mediaUrls={mediaUrls} />;
    case "embedUrl":
    case "embedCode":
      return null; // rendered by AutoForm with access to the whole section
  }
}

/** Code field: monospace, no spell-check or auto-correct, keeps indentation as pasted. Shown as text, never run. */
function CodeInput({ field: f, value, onChange }: { field: Extract<Field, { type: "code" }>; value: string; onChange: (v: unknown) => void }) {
  const id = useId();
  const max = f.max ?? 20000;
  return (
    <FieldWrap label={f.label} help={f.help ?? "Paste or type the code. Visitors see it exactly as written; it is never run on the site."} htmlFor={id} count={value.length} max={max}>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        rows={Math.min(Math.max(value.split("\n").length + 1, 6), 24)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        className={`${inputCls} font-mono text-[13px] leading-relaxed`}
      />
    </FieldWrap>
  );
}

/** Number field with its label linked to the input (screen readers announce the label). */
function NumberInput({ field: f, value, onChange }: { field: Extract<Field, { type: "number" }>; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  return (
    <FieldWrap label={f.label} help={f.help} htmlFor={id}>
      <input
        id={id}
        type="number"
        min={f.min}
        max={f.max}
        value={typeof value === "number" ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={inputCls}
      />
    </FieldWrap>
  );
}

function ItemsField({ field, value, onChange, mediaUrls }: { field: Extract<Field, { type: "items" }>; value: Data[]; onChange: (v: Data[]) => void; mediaUrls: Record<string, string> }) {
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <FieldWrap label={field.label} help={field.help}>
      <ol className="space-y-3">
        {value.map((item, i) => (
          <li key={i} className="rounded-xl border border-line bg-bg/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">
                {field.itemLabel} {i + 1}
              </span>
              <div className="flex gap-1">
                <button type="button" className="rounded p-1 hover:bg-bg-alt disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                  <ChevronUp size={16} />
                </button>
                <button type="button" className="rounded p-1 hover:bg-bg-alt disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="Move down">
                  <ChevronDown size={16} />
                </button>
                <button type="button" className="rounded p-1 text-red-700 hover:bg-red-50" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove ${field.itemLabel} ${i + 1}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <AutoForm fields={field.fields} value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} mediaUrls={mediaUrls} />
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="sm" onClick={() => onChange([...value, {}])}>
        <Plus size={15} /> Add {field.itemLabel.toLowerCase()}
      </Button>
    </FieldWrap>
  );
}
