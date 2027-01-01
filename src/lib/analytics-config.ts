// Where analytics and its consent banner are used. Both values are inlined at build time.
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
const CONTEXT = process.env.NEXT_PUBLIC_DEPLOY_CONTEXT ?? "";

/**
 * - Production with a valid Measurement ID: that ID (GA4 after consent).
 * - Deploy Preview: null ID, so the banner can be reviewed but GA4 can never load.
 * - Anywhere else, or no ID: undefined (no banner, no GA4).
 */
export function analyticsConfig(context = CONTEXT, id = GA_ID): { gaId: string | null } | undefined {
  if (context === "deploy-preview") return { gaId: null };
  if (context === "production" && /^G-[A-Z0-9]+$/.test(id)) return { gaId: id };
  return undefined;
}
