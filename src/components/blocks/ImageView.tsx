import { mediaUrl, type MediaMap } from "@/lib/media";
import { imageAspectRatio } from "@/lib/sections";
import { MediaImage } from "./MediaImage";
import type { LightboxItem } from "./Lightbox";

/** Viewer entry for a media-library image: the original file, its alt text and real size. */
export function lightboxItem(id: string, media: MediaMap, caption = "", altOverride = ""): LightboxItem | null {
  const m = media[id];
  const src = mediaUrl(m);
  if (!m || !src) return null;
  return { src, alt: altOverride || m.alt || caption || "", caption: caption || undefined, width: m.width, height: m.height };
}

/**
 * A media-library image at its own shape, or cropped into a fixed shape ("16:9", "1:1"…).
 * Fixed shapes reserve their space before the picture loads, so nothing jumps.
 */
export function MediaThumb({
  id,
  media,
  aspect,
  sizes,
  priority,
  className = "",
  altOverride,
}: {
  id: string;
  media: MediaMap;
  aspect?: unknown;
  sizes: string;
  priority?: boolean;
  className?: string;
  altOverride?: string;
}) {
  const ratio = imageAspectRatio(aspect);
  if (ratio) {
    return (
      <span className={`relative block w-full ${className}`} style={{ aspectRatio: ratio }}>
        <MediaImage id={id} media={media} fill sizes={sizes} priority={priority} altOverride={altOverride || undefined} />
      </span>
    );
  }
  return <MediaImage id={id} media={media} sizes={sizes} priority={priority} className={`block h-auto w-full ${className}`} altOverride={altOverride || undefined} />;
}
