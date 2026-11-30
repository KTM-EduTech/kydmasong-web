import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookIcon, BookOpen, Clock, FilePdf } from "@/components/icons";
import { PART_ICONS } from "@/components/admin/help/part-icons";
import { ProgressOverview } from "@/components/admin/help/ChapterProgress";
import { getGuideMeta, getGuideNav } from "@/lib/user-guide";

export const metadata: Metadata = {
  title: "Help & guides",
  description: "Getting started guide, tutorials, feature reference and troubleshooting for the KTM EduTech content manager.",
  robots: { index: false, follow: false },
};

const PART_BLURBS: Record<string, string> = {
  A: "Sign in, secure your account and find your way around.",
  B: "Step-by-step walkthroughs for everyday tasks.",
  C: "Every field, button and setting, with its limits.",
  D: "What messages mean and how to fix common problems.",
  E: "Publishing, rollback, maintenance and what is not available yet.",
};

const POPULAR = ["edit-a-page", "homepage-hero", "media-library", "add-a-project", "menus", "troubleshooting"];

export default function HelpHome() {
  const meta = getGuideMeta();
  const nav = getGuideNav();
  const chapters = Object.fromEntries(nav.parts.flatMap((p) => p.chapters.map((c) => [c.id, c])));

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-band px-6 py-10 text-on-band sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">KTM EduTech · Help &amp; guides</p>
        <h1 className="mt-3 max-w-2xl font-display text-4xl uppercase leading-tight sm:text-5xl">Getting started with your content manager</h1>
        <p className="mt-4 max-w-2xl text-base text-on-band/85">
          Everything you need to keep www.kydmasong.net up to date: signing in, editing pages, managing images and menus, answering enquiries, and what to do when
          something does not go to plan.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/admin/help/welcome" className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-navy hover:brightness-95">
            Start the guide <ArrowRight size={14} />
          </Link>
          <a href={`/admin/help-files/${meta.pdf}?download=1`} className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold hover:bg-white/10">
            <FilePdf size={15} /> Download PDF
          </a>
          <a href={`/admin/help-files/${meta.epub}?download=1`} className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold hover:bg-white/10">
            <BookOpen size={15} /> Download EPUB
          </a>
        </div>
        <p className="mt-5 text-xs text-on-band/70">
          Version {meta.version} · applies to {meta.appliesTo}
        </p>
      </section>

      <ProgressOverview nav={nav} />

      <section aria-labelledby="guide-parts">
        <h2 id="guide-parts" className="mb-4 text-xl font-semibold">
          Browse the guide
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {nav.parts.map((p) => {
            const Icon = PART_ICONS[p.icon] ?? BookIcon;
            return (
              <article key={p.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold text-navy">
                    <Icon size={17} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Part {p.id}</p>
                    <h3 className="font-semibold">{p.title}</h3>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted">{PART_BLURBS[p.id]}</p>
                <ul className="mt-3 space-y-1 text-sm">
                  {p.chapters.map((c) => (
                    <li key={c.id}>
                      <Link href={`/admin/help/${c.id}`} className="underline decoration-gold decoration-2 underline-offset-4 hover:decoration-current">
                        {c.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="guide-popular">
        <h2 id="guide-popular" className="mb-4 text-xl font-semibold">
          Popular tasks
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {POPULAR.filter((id) => chapters[id]).map((id) => (
            <li key={id}>
              <Link href={`/admin/help/${id}`} className="group block h-full rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-navy hover:shadow-lg">
                <p className="font-semibold">{chapters[id].title}</p>
                <p className="mt-1 text-sm text-muted">{chapters[id].summary}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                  <Clock size={11} /> {chapters[id].time}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-muted">
        Guide built on {meta.builtOn}. The PDF suits printing; the EPUB suits e-readers and phones. Both contain the same chapters as this online guide.
      </p>
    </div>
  );
}
