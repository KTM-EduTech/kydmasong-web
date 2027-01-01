"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight } from "@/components/icons";

/**
 * A row of cards that scrolls sideways. Swiping, trackpads and momentum come from the browser (CSS scroll
 * snapping); this adds buttons, dots and arrow keys. It never moves by itself, and it still scrolls
 * without JavaScript. The controls appear only when there are more cards than fit.
 */
export function Carousel({ label, itemName, items }: { label: string; itemName: string; items: ReactNode[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [view, setView] = useState({ index: 0, perView: items.length });
  const [announce, setAnnounce] = useState("");
  /** The card a button or key is scrolling to. While set, the label shows it instead of following the scroll. */
  const target = useRef<number | null>(null);
  const settle = useRef(0);
  const count = items.length;

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const [a, b] = [el.children[0], el.children[1]] as (HTMLElement | undefined)[];
      if (!a || !b) return;
      const step = b.offsetLeft - a.offsetLeft;
      if (step <= 0) return;
      const perView = Math.max(1, Math.min(count, Math.round(el.clientWidth / step)));
      const index = Math.max(0, Math.min(count - perView, target.current ?? Math.round(el.scrollLeft / step)));
      setView((v) => (v.index === index && v.perView === perView ? v : { index, perView }));
    };
    // The scroll has finished, or the visitor has taken over: follow the real position again.
    const release = () => {
      window.clearTimeout(settle.current);
      target.current = null;
      measure();
    };
    const onScroll = () => {
      // Fallback for browsers without "scrollend".
      window.clearTimeout(settle.current);
      settle.current = window.setTimeout(release, 400);
      measure();
    };
    const takeover = ["scrollend", "wheel", "touchstart"];
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    takeover.forEach((e) => el.addEventListener(e, release, { passive: true }));
    return () => {
      ro.disconnect();
      window.clearTimeout(settle.current);
      el.removeEventListener("scroll", onScroll);
      takeover.forEach((e) => el.removeEventListener(e, release));
    };
  }, [count]);

  const { index, perView } = view;
  const last = Math.max(0, count - perView);
  const range = (i: number) => (perView > 1 ? `${i + 1}–${i + perView} of ${count}` : `${i + 1} of ${count}`);

  const go = (to: number) => {
    const el = track.current;
    const i = Math.max(0, Math.min(last, to));
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card || i === index) return;
    target.current = i;
    setView({ index: i, perView });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: card.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: still ? "instant" : "smooth" });
    setAnnounce(`Showing ${itemName} ${range(i)}`);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[e.key];
    if (to === undefined || !last) return;
    e.preventDefault();
    go(to);
  };

  // aria-disabled rather than disabled: a button that disables itself on the last card would drop keyboard focus.
  const arrow = (dir: -1 | 1) => {
    const off = dir < 0 ? index === 0 : index === last;
    return (
      <button
        type="button"
        aria-label={dir < 0 ? "Previous" : "Next"}
        aria-disabled={off}
        onClick={() => go(index + dir)}
        className={clsx("grid h-11 w-11 place-items-center rounded-full border border-line transition", off ? "cursor-default opacity-40" : "hover:border-gold hover:bg-gold hover:text-navy")}
      >
        {dir < 0 ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
      </button>
    );
  };

  return (
    <div role="group" aria-roledescription="carousel" aria-label={label}>
      <ul
        ref={track}
        tabIndex={last ? 0 : undefined}
        aria-label={label}
        onKeyDown={onKeyDown}
        className="kyd-carousel"
        data-count={Math.min(count, 2)}
      >
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
      {last > 0 && (
        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="min-w-20 text-sm font-medium text-muted" aria-hidden>
            {range(index)}
          </p>
          {last < 8 && (
            <div className="hidden justify-center sm:flex">
              {Array.from({ length: last + 1 }, (_, i) => (
                <button key={i} type="button" aria-label={`Show ${itemName} ${range(i)}`} aria-current={i === index ? "true" : undefined} onClick={() => go(i)} className="group grid h-8 w-8 place-items-center">
                  <span className={clsx("h-2.5 rounded-full transition-all duration-300", i === index ? "w-6 bg-gold ring-1 ring-ink/40" : "w-2.5 bg-ink/50 group-hover:bg-ink")} />
                </button>
              ))}
            </div>
          )}
          <div className="flex min-w-20 justify-end gap-2">
            {arrow(-1)}
            {arrow(1)}
          </div>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
