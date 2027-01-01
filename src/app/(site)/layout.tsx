import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { AnalyticsConsent } from "@/components/site/AnalyticsConsent";
import { AnalyticsEvents } from "@/components/site/AnalyticsEvents";
import { FramedLinkGuard } from "@/components/site/FramedLinkGuard";
import { getNav, getSettings, isPreview } from "@/lib/data";
import Link from "next/link";
import { StructuredData } from "@/components/site/StructuredData";
import { siteStructuredData } from "@/lib/seo/structured-data";
import { navbarCss } from "@/lib/navbar";
import { analyticsConfig } from "@/lib/analytics-config";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, menus, preview] = await Promise.all([getSettings(), getNav(), isPreview()]);
  // Navbar style overrides from Admin → Settings → Navbar style (validated values only; see src/lib/navbar.ts).
  const navCss = navbarCss(settings.navbar);
  const analytics = preview ? undefined : analyticsConfig();
  return (
    <>
      {navCss && <style>{navCss}</style>}
      {preview && (
        <div className="sticky top-0 z-[60] flex items-center justify-center gap-4 bg-gold px-4 py-2 text-sm font-medium text-navy">
          Preview mode: you are seeing drafts.
          <Link href="/api/preview/exit" prefetch={false} className="underline">
            Exit preview
          </Link>
        </div>
      )}
      {/* First in the page, so keyboard and screen-reader users meet the choice before the content. */}
      {analytics && <AnalyticsConsent gaId={analytics.gaId} />}
      <Header
        items={menus.header ?? []}
        logoUrl={settings.logo_url}
        logoAlt={settings.logo_alt}
        logoOnBadge={settings.logo_on_navy_badge}
        siteName={settings.site_name}
        position={settings.navbar.position}
        transparentAtTop={settings.navbar.transparent_at_top}
      />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Footer settings={settings} menus={menus} analytics={analytics} />
      {analytics?.gaId && <AnalyticsEvents />}
      <FramedLinkGuard />
      <StructuredData data={siteStructuredData(settings)} />
    </>
  );
}
