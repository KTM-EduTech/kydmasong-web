"use client";
/**
 * Admin → Settings → "Navbar style". Every control is optional: "Default" / an empty colour keeps the
 * stylesheet default from the --nav-* tokens in src/app/globals.css. See src/lib/navbar.ts.
 */
import { useState } from "react";
import { RefreshCw } from "@/components/icons";
import { NAVBAR_DEFAULTS, type NavbarColours, type NavbarSettings } from "@/lib/navbar";
import { Button, Card, Field, Select, Toggle, inputCls } from "@/components/admin/ui";

const COLOUR_FIELDS: { key: keyof NavbarColours; label: string; help?: string }[] = [
  { key: "bg", label: "Bar background", help: "Shown once the page scrolls (or always, if not transparent at top)." },
  { key: "text", label: "Link text" },
  { key: "text_hover", label: "Link text on hover" },
  { key: "text_active", label: "Current page link" },
  { key: "hover_bg", label: "Hover highlight" },
  { key: "accent", label: "Accent (underline, column rule)" },
  { key: "border", label: "Borders" },
  { key: "panel_bg", label: "Panel background", help: "Dropdowns and mega menus." },
  { key: "panel_text", label: "Panel links" },
  { key: "panel_text_hover", label: "Panel links on hover / current" },
  { key: "panel_heading", label: "Mega menu column headings" },
];

/** Hints shown as placeholders: the stylesheet defaults these colours resolve to. */
const DEFAULT_HINT: Record<"light" | "dark", Record<keyof NavbarColours, string>> = {
  light: { bg: "#F7F7FB", text: "navy 72%", text_hover: "#232450", text_active: "#232450", hover_bg: "#EEEEF6", accent: "#FEDC69", border: "navy 12%", panel_bg: "#FFFFFF", panel_text: "navy 72%", panel_text_hover: "#232450", panel_heading: "#232450" },
  dark: { bg: "#14152F", text: "white 74%", text_hover: "#F5F5FA", text_active: "#F5F5FA", hover_bg: "#1B1C3D", accent: "#FEDC69", border: "white 14%", panel_bg: "#232450", panel_text: "white 74%", panel_text_hover: "#F5F5FA", panel_heading: "#F5F5FA" },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

function ColourField({ label, help, value, hint, onChange }: { label: string; help?: string; value: string; hint: string; onChange: (v: string) => void }) {
  const invalid = value !== "" && !HEX.test(value);
  return (
    <Field label={label} help={invalid ? "Use the format #RRGGBB, or clear it to use the default." : help}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={HEX.test(value) ? value : HEX.test(hint) ? hint : "#232450"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-10 w-12 shrink-0 cursor-pointer rounded border border-line"
          aria-label={`${label} colour picker`}
        />
        <input
          className={inputCls}
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder={`Default (${hint})`}
          aria-label={`${label} hex value`}
          aria-invalid={invalid}
        />
        {value && (
          <button type="button" className="shrink-0 rounded-lg p-2 text-muted hover:bg-bg-alt hover:text-ink" onClick={() => onChange("")} aria-label={`Reset ${label} to default`} title="Use default">
            <RefreshCw size={14} />
          </button>
        )}
      </div>
    </Field>
  );
}

/** Select over a few sensible numeric values; "" = default (null). */
function NumberSelect({ label, value, onChange, values, unit, defaultLabel, help }: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  values: number[];
  unit: string;
  defaultLabel: string;
  help?: string;
}) {
  return (
    <Select
      label={label}
      value={value === null ? "" : String(value)}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      options={[{ value: "", label: `Default (${defaultLabel})` }, ...values.map((n) => ({ value: String(n), label: `${n}${unit}` }))]}
      help={help}
    />
  );
}

export function NavbarStyleCard({ value, onChange }: { value: NavbarSettings; onChange: (v: NavbarSettings) => void }) {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const set = <K extends keyof NavbarSettings>(k: K, v: NavbarSettings[K]) => onChange({ ...value, [k]: v });
  const setColour = (k: keyof NavbarColours, v: string) => onChange({ ...value, [mode]: { ...value[mode], [k]: v } });

  return (
    <Card
      title="Navbar style"
      className="lg:col-span-2"
      actions={
        <Button variant="secondary" size="sm" onClick={() => onChange(NAVBAR_DEFAULTS)}>
          <RefreshCw size={14} /> Reset all to defaults
        </Button>
      }
    >
      <p className="text-sm text-muted">
        Changes the site header and its dropdown / mega menus. Leave a value on <em>Default</em> to keep the KTM EduTech design-system look
        (Navy #232450, Gold #FEDC69, Poppins, glass blur). Menu <em>links</em> are edited under Navigation.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Layout & behaviour</h3>
          <Select
            label="Position"
            value={value.position}
            onChange={(v) => set("position", v as NavbarSettings["position"])}
            options={[
              { value: "sticky", label: "Sticky: stays at the top while scrolling (current)" },
              { value: "fixed", label: "Fixed: always on top, page scrolls underneath" },
              { value: "static", label: "Static: scrolls away with the page" },
            ]}
          />
          <Toggle
            label="Transparent at the top of the page"
            checked={value.transparent_at_top}
            onChange={(v) => set("transparent_at_top", v)}
            help="On: see-through until the visitor scrolls, then the glass background appears (current). Off: the background is always shown."
          />
          <div className="grid grid-cols-2 gap-4">
            <NumberSelect label="Bar height" value={value.height} onChange={(v) => set("height", v)} values={[56, 64, 72, 80, 88, 96, 104]} unit=" px" defaultLabel="80 px" />
            <NumberSelect label="Background opacity" value={value.bg_opacity} onChange={(v) => set("bg_opacity", v)} values={[60, 70, 75, 80, 85, 90, 95, 100]} unit="%" defaultLabel="85%" help="Below 100% lets the blur show through." />
            <NumberSelect label="Glass blur" value={value.blur} onChange={(v) => set("blur", v)} values={[0, 4, 8, 12, 16, 24, 32, 40]} unit=" px" defaultLabel="24 px" help="0 turns the blur off." />
            <NumberSelect label="Font size" value={value.font_size} onChange={(v) => set("font_size", v)} values={[13, 14, 15, 16, 17, 18]} unit=" px" defaultLabel="15 px" />
            <Select
              label="Font weight"
              value={value.font_weight === null ? "" : String(value.font_weight)}
              onChange={(v) => set("font_weight", v === "" ? null : Number(v))}
              options={[
                { value: "", label: "Default (Medium 500)" },
                { value: "400", label: "Regular 400" },
                { value: "500", label: "Medium 500" },
                { value: "600", label: "Semibold 600" },
                { value: "700", label: "Bold 700" },
              ]}
            />
            <NumberSelect label="Link padding (left/right)" value={value.link_padding_x} onChange={(v) => set("link_padding_x", v)} values={[8, 10, 12, 14, 16, 20, 24]} unit=" px" defaultLabel="16 px" />
            <NumberSelect label="Space between links" value={value.gap} onChange={(v) => set("gap", v)} values={[0, 2, 4, 8, 12, 16, 24]} unit=" px" defaultLabel="4 px" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Colours</h3>
            <div className="flex gap-1 rounded-full border border-line p-1" role="tablist" aria-label="Colour mode">
              {(["light", "dark"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${mode === m ? "bg-navy text-white" : "text-muted"}`}
                >
                  {m === "light" ? "Light mode" : "Dark mode"}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {COLOUR_FIELDS.map((f) => (
              <ColourField
                key={`${mode}-${f.key}`}
                label={f.label}
                help={f.help}
                value={value[mode][f.key]}
                hint={DEFAULT_HINT[mode][f.key]}
                onChange={(v) => setColour(f.key, v)}
              />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
