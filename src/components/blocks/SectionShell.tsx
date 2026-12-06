import type { ReactNode } from "react";
import type { MediaMap } from "@/lib/media";
import { isDarkBackground, parseStyle } from "@/lib/section-style";
import { MediaImage } from "./MediaImage";

/**
 * Applies a section's "Appearance" settings (background, spacing, width, alignment, visibility, anchor)
 * around ANY section type, so the 21 existing renderers need no changes. Without settings it returns
 * the section untouched: older content renders exactly as before.
 */
export function SectionShell({ style, media, children }: { style: unknown; media: MediaMap; children: ReactNode }) {
  const s = parseStyle(style);
  if (!s) return <>{children}</>;
  const dark = isDarkBackground(s);
  return (
    <div
      id={s.anchor ?? undefined}
      className="kyd-shell"
      data-bg={s.background ?? undefined}
      data-pt={s.spaceTop ?? undefined}
      data-pb={s.spaceBottom ?? undefined}
      data-width={s.width ?? undefined}
      data-align={s.align ?? undefined}
      data-show={s.showOn ?? undefined}
      // Navy and image backgrounds use the site's dark colour tokens, so every component inside keeps readable contrast.
      data-theme={dark ? "dark" : undefined}
    >
      {s.background === "image" && s.backgroundImage && media[s.backgroundImage] && (
        <div className="kyd-shell-bg" data-overlay={s.overlay} aria-hidden>
          <MediaImage id={s.backgroundImage} media={media} fill sizes="100vw" altOverride="" />
        </div>
      )}
      {children}
    </div>
  );
}
