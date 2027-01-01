"use client";
import { useEffect, useRef, useState } from "react";
import { Award, BookOpen, Clock, Code, FolderKanban, Globe, GraduationCap, Rocket, Star, Users, type IconProps } from "@/components/icons";
import { countAt, type Counter, type CounterIcon } from "@/lib/counters";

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
const DURATION = 1800;

/**
 * Counts up once, the first time the counters scroll into view. The page arrives with the final figures
 * in it, so they are right without JavaScript, in search results, in print and with reduced motion.
 * Counters already on screen when the page loads stay as they are: resetting them would flash.
 * Screen readers always get the final figure; the moving digits are hidden from them.
 */
export function StatCounters({ items }: { items: Counter[] }) {
  const ref = useRef<HTMLDListElement>(null);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let armed = false;
    const finish = () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      setProgress(1);
    };
    const run = () => {
      io.disconnect();
      let start = 0;
      const tick = (now: number) => {
        start ||= now;
        const p = Math.min((now - start) / DURATION, 1);
        setProgress(p);
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!armed) {
          if (entry.isIntersecting) return io.disconnect();
          armed = true;
          setProgress(0);
        } else if (entry.intersectionRatio >= 0.25) run();
      },
      { threshold: [0, 0.25] },
    );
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
    <dl ref={ref} className={`grid gap-3.5 md:gap-6 ${columns}`}>
      {items.map((c, i) => {
        const Icon = c.icon === "none" ? null : ICONS[c.icon];
        return (
          <div
            key={i}
            className="flex min-w-0 flex-col items-center rounded-[1.75rem] border border-on-band/15 bg-on-band/5 px-3 py-7 text-center transition duration-300 hover:-translate-y-1 hover:border-gold/60 hover:bg-on-band/10 md:px-6 md:py-9"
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
              <span aria-hidden>{countAt(c.value, progress)}</span>
            </dd>
            {!c.verified && (
              <dd className="order-4 mt-3 rounded-full border border-dashed border-on-band/50 px-3 py-1 text-xs">Preview only: not verified</dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}
