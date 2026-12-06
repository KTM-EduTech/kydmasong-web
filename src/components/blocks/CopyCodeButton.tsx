"use client";
import { useState } from "react";
import { Check, ClipboardCopy } from "@/components/icons";

/** Copies a code snippet to the clipboard and says so (also to screen readers). */
export function CopyCodeButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" onClick={copy} className="kyd-code-copy">
      {state === "done" ? <Check size={13} aria-hidden /> : <ClipboardCopy size={13} aria-hidden />}
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}</span>
    </button>
  );
}
