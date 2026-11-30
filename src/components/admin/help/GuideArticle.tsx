"use client";

import { useEffect, useRef } from "react";
import { getChecks, setCheck } from "./progress";

/**
 * Renders one generated chapter (trusted HTML built from docs/user-guide/content by the build script)
 * and adds the interactive parts: copy buttons, knowledge checks and remembered checklists.
 */
export function GuideArticle({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    // Copy-to-clipboard on code blocks.
    root.querySelectorAll("pre").forEach((pre) => {
      if (pre.parentElement?.classList.contains("code-block")) return;
      const wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.replaceWith(wrap);
      wrap.appendChild(pre);
      pre.tabIndex = 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-button";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "Copy code to clipboard");
      btn.addEventListener("click", async () => {
        const text = pre.innerText.trim();
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "Copied";
        } catch {
          const range = document.createRange();
          range.selectNodeContents(pre);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          btn.textContent = "Press Ctrl+C";
        }
        setTimeout(() => (btn.textContent = "Copy"), 2000);
      });
      wrap.appendChild(btn);
    });

    // Checklists: restore and remember ticks.
    const checks = getChecks();
    root.querySelectorAll<HTMLInputElement>("input[data-check]").forEach((box) => {
      box.checked = Boolean(checks[box.dataset.check!]);
    });
    const onChange = (e: Event) => {
      const box = e.target as HTMLInputElement;
      if (box.matches("input[data-check]")) setCheck(box.dataset.check!, box.checked);
    };

    // Knowledge checks: one attempt shows the right answer and the explanation; "Try again" resets.
    const onClick = (e: MouseEvent) => {
      const option = (e.target as HTMLElement).closest<HTMLButtonElement>(".quiz-option");
      if (!option) return;
      const quiz = option.closest<HTMLElement>(".quiz")!;
      const options = Array.from(quiz.querySelectorAll<HTMLButtonElement>(".quiz-option"));
      const right = option.dataset.correct === "true";
      options.forEach((o) => {
        o.disabled = true;
        if (o.dataset.correct === "true") o.dataset.state = "correct";
      });
      if (!right) option.dataset.state = "wrong";
      const feedback = quiz.querySelector<HTMLElement>(".quiz-feedback")!;
      const result = feedback.querySelector<HTMLElement>(".quiz-result")!;
      result.textContent = right ? "Correct." : "Not quite – the correct answer is highlighted.";
      feedback.hidden = false;
      if (!quiz.querySelector(".quiz-retry")) {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "quiz-retry mt-3 text-sm font-semibold underline decoration-gold decoration-2 underline-offset-4";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => {
          options.forEach((o) => {
            o.disabled = false;
            delete o.dataset.state;
          });
          feedback.hidden = true;
          retry.remove();
          options[0].focus();
        });
        feedback.appendChild(retry);
      }
      result.setAttribute("tabindex", "-1");
      result.focus();
    };

    root.addEventListener("change", onChange);
    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("change", onChange);
      root.removeEventListener("click", onClick);
    };
  }, [html]);

  // The HTML is generated at build time from the guide's own Markdown sources in the repository.
  return <div ref={ref} className="guide-content" dangerouslySetInnerHTML={{ __html: html }} />;
}
