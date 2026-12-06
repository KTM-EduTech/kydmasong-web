import Image from "next/image";
import { mediaUrl, type MediaMap } from "@/lib/media";

const OPTIMIZED_HOSTS = new Set(
  [
    (() => {
      try {
        return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
      } catch {
        return "";
      }
    })(),
    "ik.imagekit.io",
    "d1yei2z3i6k35z.cloudfront.net",
  ].filter(Boolean),
);

type Props = {
  id?: string | null;
  media: MediaMap;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fill?: boolean;
  altOverride?: string;
};

/** Renders a media-library image by id with its stored alt text. */
export function MediaImage({ id, media, className, sizes = "100vw", priority, fill, altOverride }: Props) {
  const m = id ? media[id] : undefined;
  if (!m) return null;
  const src = mediaUrl(m);
  if (!src) return null;
  const alt = altOverride ?? m.alt ?? "";
  let host = "";
  try {
    host = new URL(src).hostname;
  } catch {}
  const isSvg = m.mime_type === "image/svg+xml" || src.split("?")[0].endsWith(".svg");
  if (!OPTIMIZED_HOSTS.has(host) || isSvg || m.mime_type === "image/gif") {
    // Width and height (when the library knows them) let the browser reserve space: no layout shift.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={m.width ?? undefined}
        height={m.height ?? undefined}
        // With `fill`, cover the positioned parent exactly as next/image would.
        className={fill ? `absolute inset-0 h-full w-full object-cover ${className ?? ""}` : className}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
      />
    );
  }
  if (fill) {
    return <Image src={src} alt={alt} fill sizes={sizes} className={`object-cover ${className ?? ""}`} priority={priority} />;
  }
  // Unknown size (e.g. an image added by URL): "fill" would stretch it over the nearest positioned
  // ancestor or collapse it to nothing. Placeholder dimensions plus `height: auto` let the browser use
  // the picture's real aspect ratio as soon as it loads, so it is never stretched or cropped.
  const w = m.width ?? 1600;
  const h = m.height ?? 1000;
  return (
    <Image
      src={src}
      alt={alt}
      width={w}
      height={h}
      sizes={sizes}
      className={className}
      style={m.width && m.height ? undefined : { height: "auto" }}
      priority={priority}
    />
  );
}
