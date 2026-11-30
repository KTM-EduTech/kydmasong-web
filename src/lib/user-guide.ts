import "server-only";
import data from "@/generated/user-guide.json";

/**
 * The user guide at /admin/help. Generated from docs/user-guide/ by scripts/user-guide/build.mjs —
 * edit the Markdown sources there and rebuild; never edit src/generated/user-guide.json by hand.
 */
export type GuideTocItem = { level: number; id: string; text: string };
export type GuideChapter = { id: string; part: string; title: string; summary: string; time: string; html: string; toc: GuideTocItem[] };
export type GuidePart = { id: string; title: string; icon: string; chapters: string[] };
export type GuideSearchEntry = { chapter: string; anchor: string | null; heading: string; text: string };
export type GuideMeta = { title: string; subtitle: string; version: string; appliesTo: string; builtOn: string; pdf: string; epub: string };

type GuideData = { meta: GuideMeta; parts: GuidePart[]; chapters: Record<string, GuideChapter>; search: GuideSearchEntry[] };
const guide = data as unknown as GuideData;

/** Lightweight outline for navigation (no chapter HTML). */
export type GuideNav = { parts: { id: string; title: string; icon: string; chapters: { id: string; title: string; time: string; summary: string }[] }[] };

export function getGuideMeta(): GuideMeta {
  return guide.meta;
}

export function getGuideNav(): GuideNav {
  return {
    parts: guide.parts.map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon,
      chapters: p.chapters.map((id) => {
        const c = guide.chapters[id];
        return { id, title: c.title, time: c.time, summary: c.summary };
      }),
    })),
  };
}

export function getGuideSearch(): GuideSearchEntry[] {
  return guide.search;
}

export function getChapter(id: string): { chapter: GuideChapter; part: GuidePart; prev: GuideChapter | null; next: GuideChapter | null } | null {
  const chapter = guide.chapters[id];
  if (!chapter) return null;
  const order = guide.parts.flatMap((p) => p.chapters);
  const i = order.indexOf(id);
  return {
    chapter,
    part: guide.parts.find((p) => p.id === chapter.part)!,
    prev: i > 0 ? guide.chapters[order[i - 1]] : null,
    next: i < order.length - 1 ? guide.chapters[order[i + 1]] : null,
  };
}
