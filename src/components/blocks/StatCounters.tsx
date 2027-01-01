"use client";
import { useEffect, useRef, useState } from "react";
import { Award, BookOpen, Clock, Code, FolderKanban, Globe, GraduationCap, Rocket, Star, Users, type IconProps } from "@/components/icons";
import { countAt, easeOut, percentOf, type Counter, type CounterIcon } from "@/lib/counters";

const ICONS: Record<Exclude<CounterIcon, "none">, (p: IconProps) => React.ReactNode> = {
  students: GraduationCap,
  people: Users,
  book: BookOpen,
  rocket: Rocket,
  projects: FolderKanban,
  code: Code,
  clock: Clock,
  award: Award,
  star: Star,
  globe: Globe,
};
const DURATION = 2000;
const VISIBLE = 0.25; // share of the counters that must be on screen before they start

/** Enough of the element is on screen and not covered by the cookie bar along the bottom. */
function isSeen(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const bottom = window.innerHeight - (document.querySelector<HTMLElement>(".consent-bar")?.offsetHeight ?? 0);
  return Math.min(r.bottom, bottom) - Math.max(r.top, 0) >= Math.min(r.height, bottom) * VISIBLE;
}

/**
 * Counts up once per page load, the first time the counters can be seen. The page arrives with the final
 * figures in it, so they are right without JavaScript, in search results, in print and with reduced motion;
 * CSS (.kyd-count) keeps them invisible only until this script is ready, so they never flash before zero.
 * Screen readers always get the final figure; the moving digits are hidden from them.
 */
export function StatCounters({ items }: { items: Counter[] }) {
  const ref = useRef<HTMLDListElement>(null);
  const [progress, setProgress] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let start = 0;
    const count = (now: number) => {
      start ||= now;
      const p = Math.min((now - start) / DURATION, 1);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(count);
    };
    // Runs only while the counters are on screen and have not started. Checking each frame also catches the
    // cookie bar being closed, which uncovers them without any scrolling.
    const wait = (now: number) => {
      if (!isSeen(el)) frame = requestAnimationFrame(wait);
      else {
        io.disconnect();
        count(now);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      setReady(true);
      setProgress(0);
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(wait);
    });
    const finish = () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      setReady(true);
      setProgress(1);
    };
    io.observe(el);
    window.addEventListener("beforeprint", finish);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeprint", finish);
    };
  }, []);

  // Two columns on phones and tablets (an odd last card takes the full row); one tidy row on desktop where it fits.
  const n = items.length;
  const wide = n === 3 || n === 6 ? "lg:grid-cols-3" : n === 5 ? "lg:grid-cols-5" : n > 3 ? "lg:grid-cols-4" : "";
  const columns = n === 1 ? "" : `grid-cols-2 max-lg:[&>:last-child:nth-child(odd)]:col-span-2 ${wide}`;
  return (
    <dl ref={ref} data-ready={ready || undefined} className={`grid gap-3.5 md:gap-6 ${columns}`}>
      {items.map((c, i) => {
        const Icon = c.icon === "none" ? null : ICONS[c.icon];
        const percent = percentOf(c.value);
        return (
          <div
            key={i}
            className="flex min-w-0 flex-col items-center rounded-[1.75rem] border border-on-band/15 bg-on-band/5 px-3 py-7 text-center transition duration-300 ease-[ease] hover:-translate-y-2 hover:border-gold/60 hover:bg-on-band/10 hover:shadow-[0_18px_40px_rgb(0_0_0/0.3)] md:px-6 md:py-9"
          >
            {/* The label comes first for screen readers (term, then value) and is placed below the figure on screen. */}
            <dt className="order-3 mt-3 text-sm font-medium text-on-band/80 md:text-base">{c.label}</dt>
            {Icon && (
              <dd className="order-1 mb-4 text-gold" aria-hidden>
                <Icon size={28} />
              </dd>
            )}
            <dd className="order-2 max-w-full font-display text-[clamp(2.1rem,5vw,3.75rem)] leading-none tracking-wide text-gold [overflow-wrap:anywhere]">
              <span className="sr-only">{c.value}</span>
              <span aria-hidden className="kyd-count">{countAt(c.value, progress)}</span>
            </dd>
            {percent !== null && (
              <dd className="order-4 mt-auto w-full pt-5" aria-hidden>
                <span className="block h-2.5 rounded-full bg-on-band/15">
                  <span className="kyd-count relative block h-full min-w-2.5 rounded-full bg-gold" style={{ width: `${easeOut(progress) * percent}%` }}>
                    <span className="absolute -right-[7px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-[3px] border-gold bg-white" />
                  </span>
                </span>
              </dd>
            )}
            {!c.verified && (
              <dd className="order-5 mt-3 rounded-full border border-dashed border-on-band/50 px-3 py-1 text-xs">Preview only: not verified</dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}
