"use client";

import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, CheckCircle2, Undo2 } from "@/components/icons";
import { resetProgress, setChapterComplete, useProgress } from "./progress";
import { useConfirm } from "@/components/admin/ui";
import type { HelpNavData } from "./HelpShell";

/** "Mark as complete" at the end of a chapter. */
export function MarkComplete({ id }: { id: string }) {
  const done = useProgress().completed.includes(id);
  return (
    <button
      type="button"
      onClick={() => setChapterComplete(id, !done)}
      aria-pressed={done}
      className={clsx(
        "inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition",
        done ? "border border-line bg-surface hover:border-ink/40" : "bg-gold text-on-gold hover:brightness-95",
      )}
    >
      <CheckCircle2 size={16} className={done ? "guide-done" : undefined} />
      {done ? "Completed – mark as not done" : "Mark as complete"}
    </button>
  );
}

/** Progress summary on the guide home page, with a link to the next unfinished chapter. */
export function ProgressOverview({ nav }: { nav: HelpNavData }) {
  const progress = useProgress();
  const confirm = useConfirm();
  const done = new Set(progress.completed);
  const all = nav.parts.flatMap((p) => p.chapters);
  const count = all.filter((c) => done.has(c.id)).length;
  const next = all.find((c) => !done.has(c.id));
  const pct = Math.round((count / all.length) * 100);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Your progress</p>
          <p className="text-sm text-muted">
            {count} of {all.length} chapters completed · saved in this browser only
          </p>
        </div>
        <p className="guide-accent font-display text-3xl">{pct}%</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg-alt" role="progressbar" aria-label="Chapters completed" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={count}>
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-5">
        {nav.parts.map((p) => {
          const n = p.chapters.filter((c) => done.has(c.id)).length;
          return (
            <li key={p.id} className="rounded-lg bg-bg-alt px-3 py-2 text-xs">
              <span className="font-semibold">{p.id}</span> · {n}/{p.chapters.length}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {next ? (
          <Link href={`/admin/help/${next.id}`} className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-on-gold hover:brightness-95">
            {count === 0 ? "Start with" : "Continue with"}: {next.title} <ArrowRight size={14} />
          </Link>
        ) : (
          <p className="text-sm font-semibold">All chapters completed. Well done.</p>
        )}
        {(count > 0 || Object.keys(progress.checks).length > 0) && (
          <button
            type="button"
            className="inline-flex items-center gap-2 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
            onClick={async () => {
              if (await confirm({ title: "Reset your progress?", body: "Completed chapters and ticked checklist items in this browser will be cleared.", confirmLabel: "Reset" })) resetProgress();
            }}
          >
            <Undo2 size={13} /> Reset progress
          </button>
        )}
      </div>
    </div>
  );
}
