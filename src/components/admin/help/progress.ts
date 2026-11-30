"use client";

import { useSyncExternalStore } from "react";

/**
 * Guide progress (completed chapters and ticked checklist items), kept in this browser only.
 * localStorage can be unavailable (private mode, blocked storage), so every access is guarded
 * and the guide keeps working without it.
 */
export type Progress = { completed: string[]; checks: Record<string, boolean> };

const KEY = "ktm-guide-progress-v1";
const EVENT = "ktm-guide-progress";
const EMPTY: Progress = { completed: [], checks: {} };
let cache: { raw: string | null; value: Progress } = { raw: null, value: EMPTY };

function read(): Progress {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache.value;
  }
  if (raw === cache.raw) return cache.value;
  let value = EMPTY;
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.completed) && typeof parsed.checks === "object") value = parsed;
  } catch {
    value = EMPTY;
  }
  cache = { raw, value };
  return value;
}

function write(next: Progress) {
  const raw = JSON.stringify(next);
  cache = { raw, value: next };
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    /* storage unavailable: keep the in-memory copy for this visit */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function setChapterComplete(id: string, done: boolean) {
  const p = read();
  const completed = done ? Array.from(new Set([...p.completed, id])) : p.completed.filter((c) => c !== id);
  write({ ...p, completed });
}

export function setCheck(key: string, value: boolean) {
  const p = read();
  write({ ...p, checks: { ...p.checks, [key]: value } });
}

export function getChecks(): Record<string, boolean> {
  return read().checks;
}

export function resetProgress() {
  write(EMPTY);
}
