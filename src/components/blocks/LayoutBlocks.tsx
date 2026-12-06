import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, Quote } from "@/components/icons";
import { Reveal } from "@/components/site/Reveal";
import { cleanBlocks, layoutPreset, type Block } from "@/lib/blocks";
import { getSettings } from "@/lib/data";
import { googleMapsEmbedUrl, mapsEmbedForCoords } from "@/lib/maps";
import type { MediaMap } from "@/lib/media";
import { renderRichText, richOrPlainHtml } from "@/lib/richtext/render";
import { EMBED_SANDBOX, embedAspectRatio, toEmbedUrl } from "@/lib/sections";
import { HighlightedHeading } from "./HeroFigures";
import { MediaThumb, lightboxItem } from "./ImageView";
import { Lightbox } from "./Lightbox";
import { CodeSnippet } from "./CodeSnippet";
import { Btn, SectionHead, isExternal, safeHref, str, type D } from "./shared";

/* ---------------------------------------------------------------- Layout */
/**
 * Layout section: a heading plus 1–4 columns of content blocks. Column arrangement, alignment,
 * spacing and stacking come from the section's settings; content comes from the blocks.
 */
export async function LayoutSection({ d, media }: { d: D; media: MediaMap }) {
  const preset = layoutPreset(d.columns);
  const columns = [d.col1, d.col2, d.col3, d.col4].slice(0, preset.cols).map(cleanBlocks);
  const rendered = await Promise.all(columns.map((blocks) => Promise.all(blocks.map((b) => renderBlockSafely(b, media)))));
  const stack = d.stack === "lg" || d.stack === "never" ? d.stack : "md";
  const valign = ["top", "center", "bottom", "stretch"].includes(String(d.valign)) ? String(d.valign) : "top";
  const gap = d.gap === "sm" || d.gap === "lg" ? d.gap : "md";
  const colStyle = d.column_style === "card" || d.column_style === "outline" ? d.column_style : "plain";
  if (rendered.every((col) => col.every((el) => el === null)) && !str(d, "heading") && !str(d, "intro")) return null;
  return (
    <section className="py-16 md:py-24">
      <div className="container-site">
        <SectionHead d={d} />
        <div
          className="kyd-layout"
          data-stack={stack}
          data-valign={valign}
          data-gap={gap}
          data-reverse={d.reverse_mobile === true ? "" : undefined}
          style={{ "--kyd-cols": preset.template } as CSSProperties}
        >
          {rendered.map((blocks, i) => (
            <Reveal key={i} className={`kyd-col kyd-col-${colStyle}`} delay={i * 80}>
              {blocks}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** One faulty block is left out (and logged) instead of breaking its section. */
async function renderBlockSafely(b: Block, media: MediaMap): Promise<ReactNode> {
  try {
    return await renderBlock(b, media);
  } catch (err) {
    unstable_rethrow(err);
    console.error(`Layout block "${b.kind}" could not be rendered and was left out:`, err instanceof Error ? err.message : err);
    return null;
  }
}

async function renderBlock(b: Block, media: MediaMap): Promise<ReactNode> {
  switch (b.kind) {
    case "heading": return HeadingBlock({ b });
    case "text": return TextBlock({ b });
    case "image": return ImageBlockItem({ b, media });
    case "buttons": return ButtonsBlock({ b });
    case "embed": return EmbedBlock({ b });
    case "map": return await MapBlock({ b });
    case "list": return ListBlock({ b });
    case "code": return typeof b.code === "string" ? <div className="kyd-block"><CodeSnippet code={b.code} language={str(b, "language")} filename={str(b, "filename")} lineNumbers={b.line_numbers === true} compact /></div> : null;
    case "card": return CardBlock({ b, media });
    case "quote": return QuoteBlock({ b });
    case "stat": return StatBlock({ b });
    case "spacer": return SpacerBlock({ b });
    default: return null;
  }
}

/* ---------------------------------------------------------------- Blocks */
function HeadingBlock({ b }: { b: Block }) {
  const text = str(b, "text");
  if (!text) return null;
  const size = b.size === "medium" || b.size === "small" ? b.size : "large";
  const cls = size === "large" ? "h2" : size === "medium" ? "text-2xl font-semibold leading-tight md:text-3xl" : "text-xl font-semibold leading-snug";
  return (
    <div className="kyd-block">
      {str(b, "eyebrow") && <p className="eyebrow mb-4">{str(b, "eyebrow")}</p>}
      {size === "large" ? (
        <HighlightedHeading as="h2" className={cls} heading={text} highlight={str(b, "highlight")} />
      ) : (
        <h3 className={cls}>{text}</h3>
      )}
    </div>
  );
}

function TextBlock({ b }: { b: Block }) {
  const html = renderRichText(b.body);
  if (!html) return null;
  return <div className="kyd-block rt" dangerouslySetInnerHTML={{ __html: html }} />;
}

function ImageBlockItem({ b, media }: { b: Block; media: MediaMap }) {
  const id = str(b, "media_id");
  if (!id || !media[id]) return null;
  const caption = str(b, "caption");
  const alt = str(b, "alt");
  const onClick = b.on_click === "link" || b.on_click === "none" ? b.on_click : "zoom";
  const href = onClick === "link" ? safeHref(str(b, "link_url")) : "";
  const thumb = <MediaThumb id={id} media={media} aspect={b.aspect} altOverride={alt} sizes="(min-width: 1024px) 50vw, 100vw" />;
  const item = onClick === "zoom" ? lightboxItem(id, media, caption, alt) : null;
  if (item) return <Lightbox items={[item]} thumbs={[thumb]} className="kyd-block" itemClassName="rounded-[1.5rem]" showCaptions />;
  return (
    <figure className="kyd-block">
      {href ? (
        <Link href={href} className="block overflow-hidden rounded-[1.5rem]" {...(isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {thumb}
        </Link>
      ) : (
        <div className="overflow-hidden rounded-[1.5rem]">{thumb}</div>
      )}
      {caption && <figcaption className="mt-3 text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}

type BtnItem = { label?: string; url?: string; style?: string };
function ButtonsBlock({ b }: { b: Block }) {
  const items = (Array.isArray(b.items) ? (b.items as BtnItem[]) : [])
    .slice(0, 3)
    .map((i) => ({ label: (i.label ?? "").trim(), url: safeHref((i.url ?? "").trim()), style: i.style === "navy" || i.style === "outline" ? i.style : "gold" }))
    .filter((i) => i.label && i.url);
  if (!items.length) return null;
  return (
    <div className="kyd-block kyd-btns flex flex-wrap gap-3">
      {items.map((i, n) => (
        <Btn key={n} href={i.url} label={i.label} variant={i.style as "gold" | "navy" | "outline"} />
      ))}
    </div>
  );
}

function Frame({ src, title, ratio, height }: { src: string; title: string; ratio: string | null; height: number }) {
  return (
    <div className="kyd-block overflow-hidden rounded-[1.5rem] border border-line bg-surface">
      <iframe
        src={src}
        title={title}
        className={ratio ? "block w-full" : "block max-h-[85vh] w-full"}
        style={ratio ? { aspectRatio: ratio } : { height }}
        loading="lazy"
        allow="fullscreen; encrypted-media"
        allowFullScreen
        sandbox={EMBED_SANDBOX}
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}

const clampHeight = (v: unknown, fallback: number, max = 1400) => (typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(v, 200), max) : fallback);

function EmbedBlock({ b }: { b: Block }) {
  const src = toEmbedUrl(str(b, "url"));
  if (!src) return null;
  return <Frame src={src} title={str(b, "title") || "Embedded content"} ratio={embedAspectRatio(b.size ?? "16:9")} height={clampHeight(b.height, 480)} />;
}

async function MapBlock({ b }: { b: Block }) {
  const height = clampHeight(b.height, 360, 900);
  if (b.source === "url") {
    const src = googleMapsEmbedUrl(str(b, "url"));
    return src ? <Frame src={src} title={str(b, "title") || "Map"} ratio={null} height={height} /> : null;
  }
  const s = await getSettings();
  const current = b.source === "current";
  const lat = current ? s.current_location_lat : s.primary_location_lat;
  const lng = current ? s.current_location_lng : s.primary_location_lng;
  const label = current ? s.current_location_label : s.primary_location_label;
  if (lat === null || lng === null) return null;
  return <Frame src={mapsEmbedForCoords(lat, lng)} title={str(b, "title") || `Map showing ${label || (current ? "current location" : "main base")}`} ratio={null} height={height} />;
}

function ListBlock({ b }: { b: Block }) {
  const items = (Array.isArray(b.items) ? b.items : []).filter((x): x is string => typeof x === "string" && !!x.trim());
  if (!items.length) return null;
  const icon = b.icon === "arrow" ? "arrow" : b.icon === "dot" ? "dot" : "check";
  return (
    <ul className="kyd-block space-y-3">
      {items.map((t, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-[0.3em] grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold text-navy" aria-hidden>
            {icon === "check" ? <Check size={11} /> : icon === "arrow" ? <ArrowRight size={11} /> : <span className="h-1.5 w-1.5 rounded-full bg-navy" />}
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function CardBlock({ b, media }: { b: Block; media: MediaMap }) {
  const title = str(b, "title");
  const text = richOrPlainHtml(b.text);
  const id = str(b, "media_id");
  const hasImg = !!id && !!media[id];
  if (!title && !text && !hasImg) return null;
  const href = safeHref(str(b, "link_url"));
  const linkLabel = str(b, "link_label");
  const tone = b.tone === "navy" || b.tone === "outline" ? b.tone : "surface";
  const ext = isExternal(href);
  return (
    <article className="kyd-block kyd-card" data-tone={tone} data-theme={tone === "navy" ? "dark" : undefined}>
      {hasImg && <MediaThumb id={id} media={media} aspect={b.aspect ?? "16:9"} sizes="(min-width: 1024px) 33vw, 100vw" />}
      <div className="p-6">
        {title && <h3 className="text-xl font-semibold leading-snug">{title}</h3>}
        {text && <div className={`rt-compact ${title ? "mt-2 " : ""}text-muted`} dangerouslySetInnerHTML={{ __html: text }} />}
        {href && linkLabel && (
          <Link href={href} className="link-underline mt-4 inline-flex items-center gap-1 font-medium" {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {linkLabel}
            {ext ? <ArrowUpRight size={14} aria-hidden /> : <ArrowRight size={14} aria-hidden />}
            {ext && <span className="sr-only"> (opens in a new tab)</span>}
          </Link>
        )}
      </div>
    </article>
  );
}

function QuoteBlock({ b }: { b: Block }) {
  const text = str(b, "text");
  if (!text) return null;
  return (
    <figure className="kyd-block">
      <Quote size={28} className="text-gold" aria-hidden />
      <blockquote className="mt-3 text-xl font-medium leading-relaxed md:text-2xl">{text}</blockquote>
      {str(b, "attribution") && <figcaption className="mt-4 font-medium text-muted">— {str(b, "attribution")}</figcaption>}
    </figure>
  );
}

function StatBlock({ b }: { b: Block }) {
  const value = str(b, "value");
  if (!value) return null;
  return (
    <div className="kyd-block">
      <p className="font-display text-5xl tracking-wide md:text-6xl">{value}</p>
      {str(b, "label") && <p className="mt-2 text-muted">{str(b, "label")}</p>}
    </div>
  );
}

function SpacerBlock({ b }: { b: Block }) {
  const size = b.size === "sm" || b.size === "lg" ? b.size : "md";
  return <div className="kyd-spacer" data-size={size} aria-hidden>{b.line === true && <hr className="border-line" />}</div>;
}
