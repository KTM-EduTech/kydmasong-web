import { jsonLdString } from "@/lib/seo/structured-data";

/** Renders schema.org JSON-LD. The data is built by our own helpers, never from raw user HTML. */
export function StructuredData({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
