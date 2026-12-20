"use client";
/**
 * Site header: logo, main menu (simple dropdowns + mega menus), theme toggle, gold button(s), mobile menu.
 *
 * WHERE TO EDIT
 * - Menu items: Admin → Navigation → "Main menu (header)" (table `nav_items`, no code change).
 *     Level 1  top-level link or menu trigger
 *     Level 2  dropdown link, or, if it has its own children, a mega menu COLUMN heading
 *     Level 3  links inside a mega menu column
 *   A top-level item becomes a MEGA MENU as soon as any of its level-2 items has level-3 items.
 *   Otherwise it keeps the original simple dropdown. Give a column heading the URL "#" to show it
 *   as plain text instead of a link.
 * - Look: the --nav-* / --mega-* tokens in src/app/globals.css (defaults), or Admin → Settings →
 *   Navbar style (overrides, see src/lib/navbar.ts). Avoid hard-coding colours in this file.
 *
 * Mega menus whose top-level item has a real URL (not "#") start with a "View all …" link to that page,
 * so the parent page stays reachable once its menu item becomes a button.
 *
 * Accessibility: disclosure pattern (button + aria-expanded + aria-controls). Enter/Space toggles,
 * ArrowDown opens and moves to the first link, Escape closes and returns focus to the trigger,
 * tabbing out of a menu closes it. Hover opens menus only for a mouse pointer.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X, ArrowUpRight, ArrowRight } from "@/components/icons";
import type { ResolvedNavItem } from "@/lib/types";
import type { NavbarSettings } from "@/lib/navbar";
import { ThemeToggle } from "./ThemeToggle";

type Props = {
  items: ResolvedNavItem[];
  logoUrl: string;
  logoAlt: string;
  logoOnBadge: boolean;
  siteName: string;
  position?: NavbarSettings["position"];
  transparentAtTop?: boolean;
};

const isExternal = (href: string) => /^https?:\/\//.test(href);
/** A column heading with no real destination ("#" or empty) is shown as text, not a link. */
const isPlaceholder = (href: string) => href === "" || href === "#";
/** A mega menu's parent with its own page gets a "View all …" link at the top of the panel. */
const hasOverview = (item: ResolvedNavItem) => isMegaMenu(item) && !isPlaceholder(item.href);
/** True when any of the item's children has children of its own. */
export const isMegaMenu = (item: ResolvedNavItem) => item.children.some((c) => c.children.length > 0);

function NavLink({
  item,
  className,
  onClick,
  active,
  children,
}: {
  item: ResolvedNavItem;
  className?: string;
  onClick?: () => void;
  active?: boolean;
  children?: React.ReactNode;
}) {
  const ext = item.open_in_new_tab || isExternal(item.href);
  return (
    <Link
      href={item.href}
      className={className}
      onClick={onClick}
      data-active={active ? "true" : undefined}
      aria-current={active ? "page" : undefined}
      {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {item.label}
      {children}
      {ext && <ArrowUpRight size={14} className="ml-1 inline opacity-60" aria-hidden />}
      {ext && <span className="sr-only"> (opens in a new tab)</span>}
    </Link>
  );
}

export function Header({ items, logoUrl, logoAlt, logoOnBadge, siteName, position = "sticky", transparentAtTop = true }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAt = useRef(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on route change (state derived during render).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
    setOpenMenu(null);
  }

  // Escape closes whatever is open and puts focus back where it came from; outside click closes menus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openMenu) {
        triggers.current.get(openMenu)?.focus();
        setOpenMenu(null);
      } else if (open) {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open, openMenu]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  // Hover (mouse only): open at once, close after a short delay so the pointer can travel to the panel.
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const hoverOpen = (id: string) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    if (openMenu !== id) hoverOpenedAt.current = Date.now();
    setOpenMenu(id);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpenMenu(null), 180);
  };
  // Tabbing out of a menu closes it.
  const blurClose = (e: React.FocusEvent<HTMLElement>) => {
    const item = e.currentTarget; // read now: React clears currentTarget after the handler returns
    if (item.contains(e.relatedTarget as Node | null)) return;
    const id = item.dataset.menu;
    setOpenMenu((m) => (m === id ? null : m));
  };
  const focusFirstLink = useCallback((id: string) => {
    requestAnimationFrame(() => document.getElementById(`nav-panel-${id}`)?.querySelector<HTMLElement>("a")?.focus());
  }, []);

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const activeDeep = (item: ResolvedNavItem): boolean => active(item.href) || item.children.some(activeDeep);
  const regular = items.filter((i) => !i.is_button);
  const buttons = items.filter((i) => i.is_button);

  const trigger = (item: ResolvedNavItem) => (
    <button
      type="button"
      ref={(el) => {
        if (el) triggers.current.set(item.id, el);
        else triggers.current.delete(item.id);
      }}
      aria-expanded={openMenu === item.id}
      aria-controls={`nav-panel-${item.id}`}
      onClick={() => {
        // A click straight after hover-opening should not immediately close the menu again.
        if (openMenu === item.id && Date.now() - hoverOpenedAt.current < 400) return;
        setOpenMenu(openMenu === item.id ? null : item.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setOpenMenu(item.id);
          focusFirstLink(item.id);
        }
      }}
      data-active={activeDeep(item) ? "true" : undefined}
      className="nav-link"
    >
      {item.label}
      <ChevronDown size={13} className={`transition ${openMenu === item.id ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );

  return (
    <>
      <header
        className="site-header"
        data-position={position}
        data-solid={!transparentAtTop || scrolled ? "true" : "false"}
        data-open={open ? "true" : "false"}
      >
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-navy">
          Skip to content
        </a>
        <div className="nav-bar container-site flex items-center justify-between gap-6">
          <Link href="/" className="flex shrink-0 items-center" aria-label={`${siteName} home`}>
            {logoUrl ? (
              <span className={logoOnBadge ? "rounded-xl bg-navy px-3 py-1.5" : ""}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoUrl} alt={logoAlt} className="h-9 w-auto" />
              </span>
            ) : (
              <span className="nav-brand text-lg font-semibold">{siteName}</span>
            )}
          </Link>

          <nav ref={navRef} aria-label="Main" className="hidden lg:block">
            <ul className="nav-list flex items-center">
              {regular.map((item) => {
                if (!item.children.length) {
                  return (
                    <li key={item.id}>
                      <NavLink item={item} className="nav-link" active={active(item.href)} />
                    </li>
                  );
                }
                const isOpen = openMenu === item.id;
                const mega = isMegaMenu(item);
                return (
                  <li
                    key={item.id}
                    data-menu={item.id}
                    // Simple dropdowns hang from their trigger; mega menus span the header (positioned by <header>).
                    className={mega ? "static" : "relative"}
                    onPointerEnter={hoverOpen(item.id)}
                    onPointerLeave={hoverClose}
                    onBlur={blurClose}
                  >
                    {trigger(item)}
                    {mega ? (
                      <MegaPanel item={item} open={isOpen} active={active} />
                    ) : (
                      <div id={`nav-panel-${item.id}`} data-open={isOpen} className="nav-panel-wrap absolute left-0 top-full pt-3">
                        <ul className="nav-panel min-w-60 p-2">
                          {item.children.map((c) => (
                            <li key={c.id}>
                              <NavLink item={c} className="nav-panel-link" active={active(c.href)} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle className="nav-tool" />
            {buttons.map((b) => (
              <NavLink
                key={b.id}
                item={b}
                className="hidden rounded-full bg-gold px-5 py-2.5 text-[15px] font-semibold text-on-gold transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gold/30 sm:inline-flex"
              />
            ))}
            <button
              ref={burgerRef}
              type="button"
              className="nav-tool grid h-10 w-10 place-items-center rounded-full border border-line lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
            </button>
          </div>
        </div>

        {/* Mobile navigation (below lg): accordions; mega menus become nested accordions per column. */}
        <div
          id="mobile-nav"
          className={`nav-mobile fixed inset-x-0 bottom-0 overflow-y-auto transition lg:hidden ${
            open ? "visible opacity-100" : "invisible opacity-0"
          }`}
        >
          <nav aria-label="Mobile" className="container-site py-6">
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.id} className="nav-mobile-item py-2">
                  {item.children.length ? (
                    <details className="group">
                      <summary
                        className="nav-mobile-top flex cursor-pointer list-none items-center justify-between py-2 text-xl font-medium"
                        data-active={activeDeep(item) ? "true" : undefined}
                      >
                        {item.label}
                        <ChevronDown size={20} className="transition group-open:rotate-180" aria-hidden />
                      </summary>
                      <MobileChildren item={item} close={() => setOpen(false)} active={active} activeDeep={activeDeep} />
                    </details>
                  ) : (
                    <NavLink item={item} className="nav-mobile-top block py-2 text-xl font-medium" active={active(item.href)} onClick={() => setOpen(false)} />
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      {/* Only takes up space when the bar is "fixed" (see .nav-spacer in globals.css). */}
      <div className="nav-spacer" aria-hidden />
    </>
  );
}

/** Desktop mega menu: level-2 items with children become columns; plain level-2 links form a first column. */
function MegaPanel({ item, open, active }: { item: ResolvedNavItem; open: boolean; active: (href: string) => boolean }) {
  const loose = item.children.filter((c) => !c.children.length);
  const columns = item.children.filter((c) => c.children.length);
  const count = columns.length + (loose.length ? 1 : 0);
  return (
    <div id={`nav-panel-${item.id}`} data-open={open} className="nav-panel-wrap absolute inset-x-0 top-full">
      <div className="container-site pt-2">
        <div className="nav-panel mega-panel">
          {hasOverview(item) && (
            <NavLink item={{ ...item, label: `View all ${item.label}` }} className="mega-overview" active={active(item.href)}>
              <ArrowRight size={12} aria-hidden />
            </NavLink>
          )}
          <div className="mega-grid" style={{ "--mega-cols": count } as React.CSSProperties}>
            {loose.length > 0 && (
              <ul aria-label={item.label}>
                {loose.map((c) => (
                  <li key={c.id}>
                    <NavLink item={c} className="nav-panel-link" active={active(c.href)} />
                  </li>
                ))}
              </ul>
            )}
            {columns.map((col) => {
              const headingId = `mega-col-${col.id}`;
              return (
                <div key={col.id}>
                  {isPlaceholder(col.href) ? (
                    <p id={headingId} className="mega-heading">
                      {col.label}
                    </p>
                  ) : (
                    <NavLink item={col} className="mega-heading" active={active(col.href)}>
                      <ArrowRight size={11} className="mega-heading-arrow inline" aria-hidden />
                    </NavLink>
                  )}
                  <ul aria-labelledby={isPlaceholder(col.href) ? headingId : undefined} aria-label={isPlaceholder(col.href) ? undefined : col.label}>
                    {col.children.map((l) => (
                      <li key={l.id}>
                        <NavLink item={l} className="nav-panel-link" active={active(l.href)} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Mobile: simple dropdown children as before; mega menu columns as nested accordions. */
function MobileChildren({
  item,
  close,
  active,
  activeDeep,
}: {
  item: ResolvedNavItem;
  close: () => void;
  active: (href: string) => boolean;
  activeDeep: (item: ResolvedNavItem) => boolean;
}) {
  return (
    <ul className="pb-2 pl-3">
      {hasOverview(item) && (
        <li>
          <NavLink item={{ ...item, label: `View all ${item.label}` }} className="nav-mobile-sub block py-2 font-medium" active={active(item.href)} onClick={close} />
        </li>
      )}
      {item.children.map((c) =>
        c.children.length ? (
          <li key={c.id}>
            <details className="group/col">
              <summary
                className="nav-mobile-top flex cursor-pointer list-none items-center justify-between py-2 font-medium"
                data-active={activeDeep(c) ? "true" : undefined}
              >
                {c.label}
                <ChevronDown size={16} className="transition group-open/col:rotate-180" aria-hidden />
              </summary>
              <ul className="nav-mobile-col pb-1 pl-3">
                {!isPlaceholder(c.href) && (
                  <li>
                    <NavLink item={c} className="nav-mobile-sub block py-2 font-medium" active={active(c.href)} onClick={close} />
                  </li>
                )}
                {c.children.map((l) => (
                  <li key={l.id}>
                    <NavLink item={l} className="nav-mobile-sub block py-2" active={active(l.href)} onClick={close} />
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ) : (
          <li key={c.id}>
            <NavLink item={c} className="nav-mobile-sub block py-2" active={active(c.href)} onClick={close} />
          </li>
        ),
      )}
    </ul>
  );
}
