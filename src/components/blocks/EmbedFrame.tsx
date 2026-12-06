import clsx from "clsx";
import { ArrowUpRight, Globe } from "@/components/icons";
import type { ResolvedEmbed } from "@/lib/embeds";

/**
 * Renders a resolved Website embed / Embed code section. No hooks, so the same markup is used by the public
 * page (server) and the admin preview (client): what you preview is what gets published.
 */
export function EmbedView({ embed, preview = false, device }: { embed: ResolvedEmbed; preview?: boolean; device?: "desktop" | "tablet" | "mobile" }) {
  if (embed.kind === "empty") {
    return preview ? <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{embed.message}</p> : null;
  }
  if (embed.kind === "link") return <EmbedFallback url={embed.url} host={embed.host} message={embed.message} />;

  const { layout } = embed;
  const radius = layout.radius === "large" ? "rounded-[1.75rem]" : layout.radius === "small" ? "rounded-lg" : "rounded-none";
  const style: React.CSSProperties & Record<string, string | number> = {};
  if (embed.aspect) style.aspectRatio = embed.aspect;
  else {
    style["--embed-h-d"] = `${layout.height_desktop}px`;
    style["--embed-h-t"] = `${layout.height_tablet}px`;
    style["--embed-h-m"] = `${layout.height_mobile}px`;
  }
  // The admin preview shows one device at a time, so it uses that device's height directly.
  if (!embed.aspect && device) style.height = `${layout[`height_${device}`]}px`;
  if (layout.min_height) style.minHeight = `${layout.min_height}px`;

  return (
    <figure className="m-0 w-full min-w-0">
      <div
        className={clsx(
          "relative w-full max-w-full overflow-hidden bg-surface",
          radius,
          layout.border && "border border-line",
          !embed.aspect && !device && "h-[var(--embed-h-m)] md:h-[var(--embed-h-t)] lg:h-[var(--embed-h-d)]",
        )}
        style={style}
      >
        <iframe
          src={embed.src}
          title={embed.title}
          className="absolute inset-0 h-full w-full border-0"
          loading="lazy"
          sandbox={embed.sandbox}
          allow={embed.allow}
          referrerPolicy="strict-origin-when-cross-origin"
          scrolling={layout.scrolling === "no" ? "no" : undefined}
        />
      </div>
      {embed.link && (
        <figcaption className="mt-4">
          <a href={embed.link} target="_blank" rel="noopener noreferrer" className="link-underline inline-flex items-center gap-1 text-sm font-medium">
            Open in a new tab <ArrowUpRight size={14} aria-hidden />
            <span className="sr-only"> (opens {new URL(embed.link).hostname})</span>
          </a>
        </figcaption>
      )}
    </figure>
  );
}

/** Shown instead of a frame when a website cannot be embedded. */
export function EmbedFallback({ url, host, message }: { url: string; host: string; message: string }) {
  return (
    <div className="@container rounded-[1.75rem] border border-line bg-surface">
      <div className="flex flex-col items-start gap-4 p-6 @lg:flex-row @lg:items-center @lg:p-8">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold text-navy">
        <Globe size={20} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold [overflow-wrap:anywhere]">{host}</p>
        <p className="mt-1 text-sm text-muted">{message}</p>
      </div>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gold px-6 py-3 text-[15px] font-semibold text-navy transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gold/30">
          Open in a new tab <ArrowUpRight size={14} aria-hidden />
        </a>
      )}
      </div>
    </div>
  );
}
