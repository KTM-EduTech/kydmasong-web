import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock } from "@/components/icons";
import { GuideArticle } from "@/components/admin/help/GuideArticle";
import { MarkComplete } from "@/components/admin/help/ChapterProgress";
import { getChapter } from "@/lib/user-guide";

type Props = { params: Promise<{ chapter: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = getChapter((await params).chapter);
  if (!found) return { title: "Help & guides" };
  return { title: `${found.chapter.title} · Help`, description: found.chapter.summary, robots: { index: false, follow: false } };
}

export default async function HelpChapter({ params }: Props) {
  const found = getChapter((await params).chapter);
  if (!found) notFound();
  const { chapter, part, prev, next } = found;
  const toc = chapter.toc.filter((t) => t.level === 2);

  return (
    <div className="flex flex-col gap-8 2xl:flex-row 2xl:items-start">
      <article className="min-w-0 max-w-3xl flex-1" aria-labelledby="chapter-title">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
          <Link href="/admin/help" className="hover:text-ink hover:underline">
            Help &amp; guides
          </Link>{" "}
          / <span>Part {part.id}: {part.title}</span>
        </nav>
        <header className="mb-8 border-b-4 border-gold pb-6">
          <h1 id="chapter-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {chapter.title}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted">{chapter.summary}</p>
          {chapter.time && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-bg-alt px-3 py-1 text-xs font-semibold text-muted">
              <Clock size={11} /> {chapter.time === "Reference" ? "Reference" : `${chapter.time} read`}
            </p>
          )}
        </header>

        {toc.length > 2 && (
          <details className="mb-6 rounded-xl border border-line bg-surface px-4 py-3 text-sm 2xl:hidden">
            <summary className="cursor-pointer font-semibold">On this page</summary>
            <TocList toc={toc} />
          </details>
        )}

        <GuideArticle html={chapter.html} />

        <footer className="guide-noprint mt-10 border-t border-line pt-6">
          <MarkComplete id={chapter.id} />
          <nav aria-label="Chapters" className="mt-6 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link href={`/admin/help/${prev.id}`} rel="prev" className="group rounded-2xl border border-line bg-surface p-4 hover:border-navy">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <ArrowLeft size={11} /> Previous
                </span>
                <span className="mt-1 block font-semibold">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/admin/help/${next.id}`} rel="next" className="group rounded-2xl border border-line bg-surface p-4 text-right hover:border-navy">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  Next <ArrowRight size={11} />
                </span>
                <span className="mt-1 block font-semibold">{next.title}</span>
              </Link>
            )}
          </nav>
        </footer>
      </article>

      {toc.length > 2 && (
        <aside className="hidden w-56 shrink-0 2xl:sticky 2xl:top-20 2xl:block" aria-label="On this page">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">On this page</p>
          <TocList toc={toc} />
        </aside>
      )}
    </div>
  );
}

function TocList({ toc }: { toc: { id: string; text: string }[] }) {
  return (
    <ul className="mt-2 space-y-1.5 border-l border-line text-sm">
      {toc.map((t) => (
        <li key={t.id}>
          <a href={`#${t.id}`} className="-ml-px block border-l-2 border-transparent pl-3 text-muted hover:border-gold hover:text-ink">
            {t.text}
          </a>
        </li>
      ))}
    </ul>
  );
}
