"use client";
import { useCallback, useState } from "react";
import { AlertTriangle, RefreshCw, ShieldCheck } from "@/components/icons";
import { browserClient } from "@/lib/supabase/browser";
import { Button, Card, PageHeading, TextInput, useConfirm, useToast } from "@/components/admin/ui";

/** Non-secret view of a Supabase MFA factor (no secrets or QR data). */
export type FactorSummary = { id: string; friendly_name?: string; factor_type: string; status: string };

const toSummaries = (all: FactorSummary[]): FactorSummary[] =>
  all.map((f) => ({ id: f.id, friendly_name: f.friendly_name, factor_type: f.factor_type, status: f.status }));

/**
 * initialFactors comes from the server (see page.tsx). null means the status could not be read,
 * in which case we show an error with a retry button instead of offering setup.
 */
export function AccountSecurity({ email, initialFactors }: { email: string; initialFactors: FactorSummary[] | null }) {
  const toast = useToast();
  const confirm = useConfirm();
  const supabase = browserClient();
  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [factors, setFactors] = useState<FactorSummary[]>(initialFactors ?? []);
  const [mfaState, setMfaState] = useState<"ready" | "checking" | "error">(initialFactors ? "ready" : "error");
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");

  /** Re-reads the factors. Returns the fresh list, or null if the check failed. */
  const load = useCallback(async (): Promise<FactorSummary[] | null> => {
    setMfaState("checking");
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error || !data) {
      setMfaState("error");
      return null;
    }
    const next = toSummaries(data.all as FactorSummary[]);
    setFactors(next);
    setMfaState("ready");
    return next;
  }, [supabase]);

  const changePassword = async () => {
    if (pw.next.length < 12) return toast("error", "Use at least 12 characters.");
    if (pw.next !== pw.confirm) return toast("error", "The passwords do not match.");
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    if (error) return toast("error", error.message);
    setPw({ next: "", confirm: "" });
    toast("ok", "Password changed");
  };

  const startEnroll = async () => {
    // Re-check first so a stale page can never create a second factor for an account that already has one.
    const current = await load();
    if (!current) return toast("error", "Could not check your two-factor status. Try again.");
    if (current.some((f) => f.status === "verified")) return toast("ok", "Two-factor authentication is already enabled.");
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
    if (error) return toast("error", error.message);
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const verifyEnroll = async () => {
    if (!enroll) return;
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.trim() });
    if (error) return toast("error", "That code did not work. Try the newest code.");
    setEnroll(null);
    setCode("");
    toast("ok", "Two-factor sign-in is on.");
    void load();
  };

  const verified = factors.filter((f) => f.status === "verified");

  return (
    <>
      <PageHeading title="Account & security" description={`Signed in as ${email}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Change password">
          <TextInput label="New password" type="password" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} help="At least 12 characters." />
          <TextInput label="Confirm new password" type="password" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} />
          <Button onClick={changePassword} disabled={!pw.next}>
            Change password
          </Button>
        </Card>
        <Card title="Two-factor sign-in (recommended)">
          {mfaState === "error" && verified.length === 0 ? (
            <div className="space-y-3" role="alert">
              <p className="flex items-center gap-2 text-sm font-semibold text-red-700 [[data-theme=dark]_&]:text-red-300">
                <AlertTriangle size={18} /> Could not check your two-factor status.
              </p>
              <p className="text-sm text-muted">Nothing has been changed. Check your connection and try again.</p>
              <Button variant="secondary" onClick={() => void load()}>
                <RefreshCw size={15} /> Try again
              </Button>
            </div>
          ) : verified.length > 0 ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 [[data-theme=dark]_&]:text-emerald-300">
                <ShieldCheck size={18} /> Two-factor authentication enabled
              </p>
              <p className="text-sm text-muted">A code from your authenticator app is required at sign-in.</p>
              {verified.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
                  <span>
                    {f.friendly_name || "Authenticator app"}
                    {f.factor_type !== "totp" && <span className="ml-1 text-xs text-muted">({f.factor_type})</span>}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (!(await confirm({ title: "Turn off two-factor?", body: "Your account will be protected by your password only.", confirmLabel: "Turn off", danger: true }))) return;
                      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
                      if (error) return toast("error", error.message);
                      toast("ok", "Two-factor turned off");
                      void load();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </>
          ) : enroll ? (
            <div className="space-y-4">
              <p className="text-sm">Scan this QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…), then enter the 6-digit code.</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enroll.qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded-lg bg-white p-2" />
              <p className="break-all text-xs text-muted">Or enter this key manually: {enroll.secret}</p>
              <TextInput label="6-digit code" value={code} onChange={setCode} />
              <Button onClick={verifyEnroll} disabled={code.trim().length < 6}>
                Verify and turn on
              </Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted">Adds a one-time code from your phone to every sign-in.</p>
              <Button onClick={startEnroll} disabled={mfaState === "checking"}>
                Set up two-factor
              </Button>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
