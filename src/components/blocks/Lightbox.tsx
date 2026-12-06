"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "@/components/icons";

export type LightboxItem = {
  src: string;
  alt: string;
  caption?: string;
  width?: number | null;
  height?: number | null;
};

type Props = {
  items: LightboxItem[];
  /** One server-rendered thumbnail per item, in the same order. */
  thumbs: ReactNode[];
  /** Classes for the wrapper around all thumbnails (e.g. a grid). */
  className?: string;
  /** Classes for each clickable thumbnail. */
  itemClassName?: string;
  /** Optional caption shown under each thumbnail, outside the button. */
  showCaptions?: boolean;
};

/**
 * Clickable images that open in an accessible full-screen viewer.
 *
 * - Native <dialog> + showModal(): focus moves into the viewer, Escape closes it, and the browser
 *   returns focus to the thumbnail that opened it. Background scrolling is locked in globals.css.
 * - Left/Right arrow keys and swipes move between images in the same group.
 * - The full-size picture is only requested when the viewer opens.
 */
export function Lightbox({ items, thumbs, className, itemClassName, showCaptions }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);
  const count = items.length;

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();
  const step = useCallback(
    (delta: number) => setIndex((i) => (i === null || count < 2 ? i : (i + delta + count) % count)),
    [count],
  );

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => setIndex(null);
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  const item = index === null ? null : items[index];
  const label = (it: LightboxItem) => `Enlarge image${it.alt ? `: ${it.alt}` : it.caption ? `: ${it.caption}` : ""}`;

  return (
    <>
      <div className={className}>
        {thumbs.map((thumb, i) => (
          // Never enlarge a picture beyond its own size (that is what makes small images look blurry).
          <figure key={i} className="min-w-0" style={items[i].width ? { maxWidth: items[i].width!, marginInline: "auto" } : undefined}>
            <button
              type="button"
              className={`kyd-zoom ${itemClassName ?? ""}`}
              onClick={() => open(i)}
              aria-haspopup="dialog"
              aria-label={label(items[i])}
            >
              {thumb}
              <span className="kyd-zoom-hint" aria-hidden>
                <ZoomIn size={16} />
              </span>
            </button>
            {showCaptions && items[i].caption && <figcaption className="mt-3 text-sm text-muted">{items[i].caption}</figcaption>}
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="kyd-lightbox"
        aria-label={count > 1 ? "Image viewer" : "Enlarged image"}
        // Clicking the dark area around the picture closes the viewer.
        onClick={(e) => (e.target === e.currentTarget || (e.target as HTMLElement).dataset.backdrop) && close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          else if (e.key === "ArrowLeft") step(-1);
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start !== null && end !== undefined && Math.abs(end - start) > 50) step(end < start ? 1 : -1);
        }}
      >
        {item && (
          <div className="kyd-lightbox-stage" data-backdrop="1">
            <figure className="kyd-lightbox-figure">
              {/* Plain <img>: the original file, shown whole at its own aspect ratio. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={item.src}
                src={item.src}
                alt={item.alt}
                width={item.width ?? undefined}
                height={item.height ?? undefined}
                decoding="async"
              />
              {(item.caption || count > 1) && (
                <figcaption>
                  {item.caption && <span>{item.caption}</span>}
                  {count > 1 && (
                    <span className="kyd-lightbox-count" aria-live="polite">
                      {index! + 1} of {count}
                    </span>
                  )}
                </figcaption>
              )}
            </figure>
          </div>
        )}
        <button type="button" onClick={close} className="kyd-lightbox-btn kyd-lightbox-close" aria-label="Close image viewer">
          <X size={22} aria-hidden />
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} className="kyd-lightbox-btn kyd-lightbox-prev" aria-label="Previous image">
              <ChevronLeft size={22} aria-hidden />
            </button>
            <button type="button" onClick={() => step(1)} className="kyd-lightbox-btn kyd-lightbox-next" aria-label="Next image">
              <ChevronRight size={22} aria-hidden />
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
