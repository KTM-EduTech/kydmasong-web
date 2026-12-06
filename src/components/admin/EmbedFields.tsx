"use client";

import { useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { CheckCircle2, Globe, RefreshCw, AlertTriangle } from "@/components/icons";
import { checkEmbedUrl, getEmbedDomains } from "@/app/admin/actions/embeds";
import { EmbedView } from "@/components/blocks/EmbedFrame";
import { CHECK_LABEL, parseEmbedUrl, readSnippet, resolveEmbed, URL_PROBLEM_TEXT, type EmbedCheck, type SnippetFrame } from "@/lib/embeds";
import { Button, Field, inputCls } from "./ui";

type Data = Record<string, unknown>;
type Patch = (p: Data) => void;
type Device = "desktop" | "tablet" | "mobile";

/** The approved hosts from Settings, loaded once per editor session. */
let domainsCache: Promise<string[]> | null = null;
function useApprovedDomains(): string[] | null {
  const [domains, setDomains] = useState<string[] | null>(null);
  useEffect(() => {
    domainsCache ??= getEmbedDomains().then((r) => (r.ok ? (r.data ?? []) : []));
    let live = true;
    domainsCache.then((d) => live && setDomains(d));
    return () => {
      live = false;
    };
  }, []);
  return domains;
}

/* ----------------------------------------------------------------- Website embed: URL */

export function EmbedUrlField({ label, data, onPatch }: { label: string; data: Data; onPatch: Patch }) {
  const approved = useApprovedDomains();
  const url = typeof data.url === "string" ? data.url : "";
  const check = (data.check ?? null) as EmbedCheck | null;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const local = url && approved ? parseEmbedUrl(url, approved) : null;
  const localProblem = local && !local.ok ? URL_PROBLEM_TEXT[local.problem] : null;

  const runCheck = (target: string) =>
    start(async () => {
      setError(null);
      const r = await checkEmbedUrl(target);
      if (!r.ok) return setError(r.error);
      onPatch({ check: r.data });
    });

  return (
    <div className="space-y-3">
      <Field label={label} help="Paste the full address, e.g. https://sites.google.com/view/your-site. Then select Check embedding.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            inputMode="url"
            value={url}
            placeholder="https://"
            onChange={(e) => onPatch({ url: e.target.value, check: null })}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== url) onPatch({ url: v, check: null });
            }}
            className={inputCls}
            aria-invalid={Boolean(localProblem)}
            aria-describedby="embed-url-status"
          />
          <Button variant="secondary" onClick={() => runCheck(url)} disabled={!url || pending || Boolean(localProblem)}>
            <RefreshCw size={14} className={pending ? "animate-spin" : undefined} /> {pending ? "Checking…" : "Check embedding"}
          </Button>
        </div>
      </Field>
      <div id="embed-url-status" aria-live="polite">
        {localProblem ? <StatusLine tone="bad" text={localProblem} /> : error ? <StatusLine tone="bad" text={error} /> : <CheckStatus check={check} hasUrl={Boolean(url)} />}
      </div>
      <EmbedPreview type="website_embed" data={data} approved={approved} />
    </div>
  );
}

/* ----------------------------------------------------------------- Embed code: iframe snippet */

function parseSnippetInBrowser(html: string) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const elements = Array.from(doc.body.querySelectorAll("*")).map((el) => ({
    tag: el.tagName.toLowerCase(),
    attrs: Object.fromEntries(Array.from(el.attributes).map((a) => [a.name.toLowerCase(), a.value])),
  }));
  return readSnippet(elements);
}

export function EmbedCodeField({ label, data, onPatch }: { label: string; data: Data; onPatch: Patch }) {
  const approved = useApprovedDomains();
  const snippet = typeof data.snippet === "string" ? data.snippet : "";
  const frame = (data.frame ?? null) as SnippetFrame | null;
  const check = (data.check ?? null) as EmbedCheck | null;
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const read = (code: string) => {
    if (!code.trim()) {
      setError(null);
      setNotes([]);
      onPatch({ snippet: code, frame: null, check: null });
      return;
    }
    const r = parseSnippetInBrowser(code);
    if (!r.ok) {
      setError(r.error);
      setNotes([]);
      onPatch({ snippet: code, frame: null, check: null });
      return;
    }
    setError(null);
    setNotes(r.notes);
    onPatch({ snippet: code, frame: r.frame, check: null });
  };

  const srcProblem = frame?.src && approved ? (() => {
    const p = parseEmbedUrl(frame.src, approved);
    return p.ok ? null : URL_PROBLEM_TEXT[p.problem];
  })() : null;

  return (
    <div className="space-y-3">
      <Field label={label} help="Paste the code from the website's Share or Embed option. It must contain one <iframe>. Scripts and other markup are removed, never run.">
        <textarea
          value={snippet}
          onChange={(e) => onPatch({ snippet: e.target.value })}
          onBlur={(e) => read(e.target.value)}
          rows={5}
          spellCheck={false}
          placeholder={'<iframe src="https://…" width="640" height="480"></iframe>'}
          className={clsx(inputCls, "font-mono text-xs")}
          aria-describedby="embed-code-status"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => read(snippet)} disabled={!snippet.trim()}>
          Read embed code
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!frame?.src || pending || Boolean(srcProblem)}
          onClick={() =>
            start(async () => {
              const r = await checkEmbedUrl(frame!.src);
              if (r.ok) onPatch({ check: r.data });
              else setError(r.error);
            })
          }
        >
          <RefreshCw size={14} className={pending ? "animate-spin" : undefined} /> {pending ? "Checking…" : "Check embedding"}
        </Button>
      </div>
      <div id="embed-code-status" aria-live="polite" className="space-y-1.5">
        {error && <StatusLine tone="bad" text={error} />}
        {frame && !error && (
          <p className="text-sm text-muted">
            Embeds <span className="font-mono text-ink">{safeHost(frame.src)}</span>
            {frame.width && frame.height ? ` · ${frame.width} × ${frame.height}` : ""}
          </p>
        )}
        {notes.map((n) => (
          <StatusLine key={n} tone="info" text={n} />
        ))}
        {srcProblem ? <StatusLine tone="bad" text={srcProblem} /> : frame && !error ? <CheckStatus check={check} hasUrl /> : null}
      </div>
      <EmbedPreview type="embed_code" data={data} approved={approved} />
    </div>
  );
}

/* ----------------------------------------------------------------- shared pieces */

function safeHost(u: string) {
  try {
    return new URL(u).hostname;
  } catch {
    return u;
  }
}

function StatusLine({ tone, text }: { tone: "good" | "bad" | "info"; text: string }) {
  const Icon = tone === "good" ? CheckCircle2 : tone === "bad" ? AlertTriangle : Globe;
  return (
    <p className={clsx("flex items-start gap-2 text-sm", tone === "good" && "text-green-700", tone === "bad" && "text-red-700", tone === "info" && "text-muted")}>
      <Icon size={14} className="mt-0.5 shrink-0" aria-hidden /> <span>{text}</span>
    </p>
  );
}

function CheckStatus({ check, hasUrl }: { check: EmbedCheck | null; hasUrl: boolean }) {
  if (!hasUrl) return null;
  if (!check) return <StatusLine tone="info" text="Not checked yet. Select Check embedding to find out whether this website allows itself to be shown here." />;
  const when = new Date(check.checked_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
  const tone = check.status === "embeddable" ? "good" : check.status === "unknown" ? "info" : "bad";
  const after =
    check.status === "embeddable"
      ? ""
      : check.status === "unknown"
        ? " The frame will still be shown, with an “Open in a new tab” link."
        : " Visitors will see an “Open in a new tab” card instead of a frame.";
  return <StatusLine tone={tone} text={`${CHECK_LABEL[check.status]}: ${check.reason}${after} (checked ${when})`} />;
}

const DEVICES: { id: Device; label: string; width: string }[] = [
  { id: "desktop", label: "Desktop", width: "100%" },
  { id: "tablet", label: "Tablet", width: "768px" },
  { id: "mobile", label: "Mobile", width: "390px" },
];

function EmbedPreview({ type, data, approved }: { type: "website_embed" | "embed_code"; data: Data; approved: string[] | null }) {
  const [device, setDevice] = useState<Device>("desktop");
  if (!approved) return null;
  const embed = resolveEmbed(type, data, approved);
  if (embed.kind === "empty") return null;
  return (
    <div className="rounded-xl border border-line bg-bg-alt/60 p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Preview</p>
        <div role="group" aria-label="Preview size" className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-xs">
          {DEVICES.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={device === d.id}
              onClick={() => setDevice(d.id)}
              className={clsx("rounded-md px-2.5 py-1 font-semibold", device === d.id ? "bg-navy text-white" : "text-muted hover:text-ink")}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="mx-auto" style={{ width: DEVICES.find((d) => d.id === device)!.width, maxWidth: "100%" }}>
          <EmbedView embed={embed} preview device={device} />
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">
        This is how the section will look once saved. A blank frame usually means the website refused to be shown inside another site; use Check embedding to confirm.
      </p>
    </div>
  );
}
