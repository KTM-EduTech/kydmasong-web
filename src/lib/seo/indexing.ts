import type { Metadata } from "next";

// Who may be indexed.
// - Deploy Previews, branch deploys and other non-production builds are ALWAYS noindex, whatever else is set.
// - Production is never forced to noindex by code. The only production switch is NEXT_PUBLIC_NOINDEX=1,
//   which Kyd sets or removes himself in Netlify (Production context).
//
// NEXT_PUBLIC_DEPLOY_CONTEXT comes from netlify.toml ([context.*.environment]) and is inlined at build time,
// so pages regenerated later (ISR) keep the same answer. Netlify's own CONTEXT variable is the fallback.

export type IndexingEnv = { deployContext: string; noindexFlag: string | undefined };

function readEnv(): IndexingEnv {
  return {
    // Literal process.env.NEXT_PUBLIC_* reads so Next.js can inline them.
    deployContext: (process.env.NEXT_PUBLIC_DEPLOY_CONTEXT || process.env.CONTEXT || "").trim(),
    noindexFlag: process.env.NEXT_PUBLIC_NOINDEX,
  };
}

/** True on any Netlify build that is not the production deploy (deploy-preview, branch-deploy, dev). */
export function isNonProductionDeploy(env: IndexingEnv = readEnv()): boolean {
  return env.deployContext !== "" && env.deployContext !== "production";
}

/** True when the whole site must stay out of search engines. */
export function isSiteNoindex(env: IndexingEnv = readEnv()): boolean {
  return isNonProductionDeploy(env) || env.noindexFlag === "1";
}

export const NOINDEX: NonNullable<Metadata["robots"]> = { index: false, follow: false };

/**
 * A page's robots metadata. Page metadata replaces the root layout's robots value, so every page that sets
 * its own robots must go through this, or a preview could become indexable.
 */
export function robotsFor(pageRobots?: Metadata["robots"], env: IndexingEnv = readEnv()): Metadata["robots"] {
  return isSiteNoindex(env) ? NOINDEX : pageRobots;
}
