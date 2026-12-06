/** Small pieces shared by the section renderers (Blocks.tsx) and the layout blocks (LayoutBlocks.tsx). */
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { Reveal } from "@/components/site/Reveal";

export type D = Record<string, unknown>;
export const str = (d: D, k: string) => (typeof d[k] === "string" ? (d[k] as string).trim() : "");
export const arr = <T,>(d: D, k: string) => (Array.isArray(d[k]) ? (d[k] as T[]) : []);
export const isExternal = (href: string) => /^https?:\/\//.test(href);

export function Btn({ href, label, variant = "gold" }: { href: string; label: string; variant?: "gold" | "outline" | "navy" }) {
  if (!href || !label) return null;
  const ext = isExternal(href);
  const cls = {
    gold: "bg-gold text-navy hover:shadow-xl hover:shadow-gold/30",
    navy: "bg-navy text-white hover:shadow-xl hover:shadow-navy/30",
    outline: "border border-line text-ink hover:border-ink",
  }[variant];
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-semibold transition duration-300 hover:-translate-y-0.5 ${cls}`}
      {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {label}
      {ext ? (
        <ArrowUpRight size={17} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
      ) : (
        <ArrowRight size={17} className="transition group-hover:translate-x-1" aria-hidden />
      )}
      {ext && <span className="sr-only"> (opens in a new tab)</span>}
    </Link>
  );
}

export function SectionHead({ d, center = false }: { d: D; center?: boolean }) {
  const eyebrow = str(d, "eyebrow");
  const heading = str(d, "heading");
  const intro = str(d, "intro");
  if (!eyebrow && !heading && !intro) return null;
  return (
    <Reveal className={`mb-12 max-w-3xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      {heading && <h2 className="h2">{heading}</h2>}
      {intro && <p className="mt-5 text-lg text-muted">{intro}</p>}
    </Reveal>
  );
}

/** Site paths, in-page anchors, web and email links only; javascript:, data: and protocol-relative (//) links are dropped. */
export const safeHref = (u: string) => (/^(https?:\/\/|\/(?!\/)|#|mailto:)/.test(u) ? u : "");
