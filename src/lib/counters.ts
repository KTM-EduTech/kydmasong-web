/**
 * Impact counters ("stats" section): reading the saved counters and working out how each value counts up.
 * Pure functions, shared by the renderer (server), the animation (browser) and the tests.
 */

/** Icons an editor can choose for a counter. The pictures are mapped in components/blocks/StatCounters.tsx. */
export const COUNTER_ICONS = [
  { value: "none", label: "No icon" },
  { value: "students", label: "Graduation cap (learners)" },
  { value: "people", label: "People" },
  { value: "book", label: "Open book (lessons)" },
  { value: "rocket", label: "Rocket (activities, launches)" },
  { value: "projects", label: "Diagram (projects)" },
  { value: "code", label: "Code (development)" },
  { value: "clock", label: "Clock (time, years)" },
  { value: "award", label: "Award" },
  { value: "star", label: "Star (feedback)" },
  { value: "globe", label: "Globe" },
] as const;
export type CounterIcon = (typeof COUNTER_ICONS)[number]["value"];

export type Counter = { value: string; label: string; icon: CounterIcon; verified: boolean };

/**
 * Counters to show. Visitors only ever get figures marked as verified; `includeUnverified` is for the
 * admin's draft preview. Anything without both a value and a label is left out.
 */
export function readCounters(raw: unknown, includeUnverified = false): Counter[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return raw
    .filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === "object" && !Array.isArray(i))
    .map((i) => ({
      value: text(i.value),
      label: text(i.label),
      icon: COUNTER_ICONS.find((o) => o.value === i.icon)?.value ?? ("none" as const),
      verified: i.verified === true,
    }))
    .filter((c) => c.value && c.label && (c.verified || includeUnverified));
}

export type CountTarget = { prefix: string; suffix: string; target: number; decimals: number; grouped: boolean };

/**
 * Splits "1,250+" into the number to count and the text around it. Returns null for values that should
 * not count up because they hold no number, or more than one ("24/7", "2019–2026").
 */
export function parseCount(value: string): CountTarget | null {
  const m = /^([^\d]*)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?([^\d]*)$/.exec(value.trim());
  if (!m) return null;
  const target = Number(m[2].replace(/,/g, "") + (m[3] ?? ""));
  if (!Number.isFinite(target) || target <= 0) return null;
  return { prefix: m[1], suffix: m[4], target, decimals: m[3] ? m[3].length - 1 : 0, grouped: m[2].includes(",") };
}

/** The pace of the count and its bar: quick start, gentle finish. */
export const easeOut = (progress: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, progress)), 3);

/** How full the bar under a percentage is ("98%" → 98). Null for everything else: other figures have no maximum to compare with. */
export function percentOf(value: string): number | null {
  const c = parseCount(value);
  return c && !c.prefix.trim() && /^\s*%/.test(c.suffix) && c.target <= 100 ? c.target : null;
}

/** The text part-way through the count. `progress` runs from 0 to 1; at 1 the value is shown exactly as typed. */
export function countAt(value: string, progress: number): string {
  const c = progress < 1 ? parseCount(value) : null;
  if (!c) return value;
  const scale = 10 ** c.decimals;
  const n = Math.floor(easeOut(progress) * c.target * scale) / scale;
  return `${c.prefix}${n.toLocaleString("en-GB", { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals, useGrouping: c.grouped })}${c.suffix}`;
}
