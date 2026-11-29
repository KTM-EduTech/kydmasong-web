import { requireAdmin } from "@/lib/auth";
import { AccountSecurity, type FactorSummary } from "./AccountSecurity";

export const metadata = { title: "Account & security" };

export default async function AccountPage() {
  const { supabase, email } = await requireAdmin();
  // Read the signed-in admin's two-factor status on the server, so the page never
  // shows "Set up two-factor" while the browser is still checking. Read-only call.
  const { data, error } = await supabase.auth.mfa.listFactors();
  // Only non-secret fields are passed to the browser. null means "could not check".
  const initialFactors: FactorSummary[] | null = error
    ? null
    : (data?.all ?? []).map((f) => ({ id: f.id, friendly_name: f.friendly_name, factor_type: f.factor_type, status: f.status }));
  return <AccountSecurity email={email} initialFactors={initialFactors} />;
}
