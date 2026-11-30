"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { BookIcon, CheckCircle2, ChevronDown, Search, X } from "@/components/icons";
import { PART_ICONS } from "./part-icons";
import { useProgress } from "./progress";

export type HelpNavData = {
  parts: { id: string; title: string; icon: string; chapters: { id: string; title: string; time: string; summary: string }[] }[];
};
export type HelpSearchEntry = { chapter: string; anchor: string | null; heading: string; text: string };


/** Help centre frame: guide navigation (expandable parts, progress) and search, next to the page content. */
export function HelpShell({ nav, search, children }: { nav: HelpNavData; search: HelpSearchEntry[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = pathname.split("/")[3] ?? null;
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="guide-shell -mx-1 flex flex-col gap-6 lg:flex-row lg:items-start">
      <aside className="lg:sticky lg:top-20 lg:w-64 lg:shrink-0" aria-label="Guide">
        <GuideSearch nav={nav} entries={search} />
        <button
          type="button"
          className="mt-3 flex w-full items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold lg:hidden"
          aria-expanded={mobileOpen}
          aria-controls="guide-nav"
          onClick={() => setMobileOpen((v) => !v)}
        >
          Guide contents <ChevronDown size={14} className={clsx("transition", mobileOpen && "rotate-180")} />
        </button>
        <div id="guide-nav" className={clsx("mt-3 lg:block", mobileOpen ? "block" : "hidden")}>
          <GuideNav nav={nav} current={current} onNavigate={() => setMobileOpen(false)} />
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function GuideNav({ nav, current, onNavigate }: { nav: HelpNavData; current: string | null; onNavigate: () => void }) {
  const progress = useProgress();
  const done = new Set(progress.completed);
  const total = nav.parts.reduce((n, p) => n + p.chapters.length, 0);
  const completed = nav.parts.reduce((n, p) => n + p.chapters.filter((c) => done.has(c.id)).length, 0);
  const currentPart = nav.parts.find((p) => p.chapters.some((c) => c.id === current))?.id;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (id: string) => open[id] ?? (currentPart ? currentPart === id : id === "A");

  return (
    <nav className="rounded-2xl border border-line bg-surface p-3 text-sm">
      <Link href="/admin/help" onClick={onNavigate} className={clsx("block rounded-lg px-3 py-2 font-semibold", current === null ? "bg-gold text-on-gold" : "hover:bg-bg-alt")} aria-current={current === null ? "page" : undefined}>
        Guide home
      </Link>
      <div className="px-3 pb-2 pt-3">
        <div className="flex justify-between text-xs text-muted">
          <span>Your progress</span>
          <span>
            {completed}/{total} chapters
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-alt" role="progressbar" aria-label="Chapters completed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
          <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(completed / total) * 100}%` }} />
        </div>
      </div>
      <ul className="mt-1 space-y-1">
        {nav.parts.map((p) => {
          const Icon = PART_ICONS[p.icon] ?? BookIcon;
          const partDone = p.chapters.filter((c) => done.has(c.id)).length;
          const expanded = isOpen(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-semibold hover:bg-bg-alt"
                aria-expanded={expanded}
                aria-controls={`guide-part-${p.id}`}
                onClick={() => setOpen((o) => ({ ...o, [p.id]: !expanded }))}
              >
                <Icon size={14} className="guide-accent w-4" />
                <span className="flex-1">
                  <span className="text-muted">{p.id}.</span> {p.title}
                </span>
                <span className="text-xs font-normal text-muted">
                  {partDone}/{p.chapters.length}
                </span>
                <ChevronDown size={12} className={clsx("transition", expanded && "rotate-180")} />
              </button>
              <ul id={`guide-part-${p.id}`} hidden={!expanded} className="mb-2 ml-5 border-l border-line pl-2">
                {p.chapters.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/admin/help/${c.id}`}
                      onClick={onNavigate}
                      aria-current={current === c.id ? "page" : undefined}
                      className={clsx("flex items-start gap-2 rounded-md px-2.5 py-1.5", current === c.id ? "bg-gold/30 font-semibold text-ink" : "text-muted hover:bg-bg-alt hover:text-ink")}
                    >
                      <span className="flex-1">{c.title}</span>
                      {done.has(c.id) && <CheckCircle2 size={13} className="guide-done mt-0.5" label="Completed" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type Hit = HelpSearchEntry & { score: number; chapterTitle: string };

function GuideSearch({ nav, entries }: { nav: HelpNavData; entries: HelpSearchEntry[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const titles = useMemo(() => Object.fromEntries(nav.parts.flatMap((p) => p.chapters.map((c) => [c.id, c.title]))), [nav]);

  const hits = useMemo<Hit[]>(() => {
    const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
    if (!terms.length) return [];
    return entries
      .map((e) => {
        const chapterTitle = titles[e.chapter] ?? "";
        const head = `${e.heading} ${chapterTitle}`.toLowerCase();
        const body = e.text.toLowerCase();
        let score = 0;
        for (const t of terms) {
          if (head.includes(t)) score += 5;
          else if (body.includes(t)) score += 1;
          else return null;
        }
        return { ...e, chapterTitle, score };
      })
      .filter((h): h is Hit => h !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [q, entries, titles]);

  // "/" focuses the search box from anywhere in the guide (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (h: Hit) => {
    setQ("");
    input.current?.blur();
    router.push(`/admin/help/${h.chapter}${h.anchor ? `#${h.anchor}` : ""}`);
  };

  const showList = focused && q.trim().length > 1;
  const snippet = (text: string) => {
    const first = q.toLowerCase().split(/\s+/).find((t) => t.length > 1) ?? "";
    const i = text.toLowerCase().indexOf(first);
    const start = Math.max(0, i - 50);
    return (start > 0 ? "…" : "") + text.slice(start, start + 140) + (text.length > start + 140 ? "…" : "");
  };

  return (
    <div className="relative" role="search">
      <label htmlFor="guide-search" className="sr-only">
        Search the guide
      </label>
      <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        id="guide-search"
        type="search"
        autoComplete="off"
        placeholder="Search the guide  ( / )"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        onKeyDown={(e) => {
          if (!hits.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % hits.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + hits.length) % hits.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(hits[active]);
          } else if (e.key === "Escape") {
            setQ("");
          }
        }}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && hits[active] ? `${listId}-${active}` : undefined}
        className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-9 text-sm placeholder:text-muted focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold"
      />
      {q && (
        <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink" onClick={() => setQ("")} aria-label="Clear search">
          <X size={12} />
        </button>
      )}
      {showList && (
        <ul id={listId} role="listbox" aria-label="Search results" className="absolute z-30 mt-2 max-h-[70vh] w-full overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl lg:w-[28rem]">
          {hits.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted" role="option" aria-selected={false} aria-disabled>
              No results for “{q}”. Try a different word, such as “publish” or “image”.
            </li>
          ) : (
            hits.map((h, i) => (
              <li
                key={`${h.chapter}-${h.anchor}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(h)}
                onMouseEnter={() => setActive(i)}
                className={clsx("cursor-pointer rounded-lg px-3 py-2.5", i === active && "bg-bg-alt")}
              >
                <p className="text-sm font-semibold">{h.heading}</p>
                <p className="text-xs text-muted">{h.chapterTitle}</p>
                {h.text && <p className="mt-1 line-clamp-2 text-xs text-muted">{snippet(h.text)}</p>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
