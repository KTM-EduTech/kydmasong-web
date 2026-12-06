"use client";
import { catchError, type ErrorInfo } from "next/error";

/**
 * Wraps one page section. If that section fails to render, it is left out and the rest of the page
 * still shows. Visitors see nothing broken; the error is logged for the browser console and server log.
 * redirect() and notFound() are not caught (catchError lets Next.js handle them).
 */
function SectionFallback(props: { type: string }, { error }: ErrorInfo) {
  console.error(`Section "${props.type}" could not be shown`, error instanceof Error ? error.message : "");
  return null;
}

export const SectionBoundary = catchError(SectionFallback);
