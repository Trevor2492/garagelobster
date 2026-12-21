"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

/** Bottom-of-screen toast with optional Undo and a draining countdown ring. */
export function DeleteSnackbar({
  message,
  seconds,
  onUndo,
  onDismiss,
}: {
  message: string;
  seconds?: number;
  onUndo?: () => void;
  onDismiss: () => void;
}) {
  const [left, setLeft] = useState(seconds ?? 0);

  useEffect(() => {
    if (!seconds) return;
    const tick = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(tick);
  }, [seconds]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 animate-in fade-in-0 slide-in-from-bottom-4"
    >
      <div className="flex items-center gap-3 rounded-full bg-foreground py-2 pl-5 pr-2 text-sm text-background shadow-lg">
        <span className="font-medium">{message}</span>
        {onUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="rounded-full px-3 py-1 font-semibold uppercase tracking-wide underline-offset-4 transition-colors hover:bg-background/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background"
          >
            Undo
          </button>
        )}
        {seconds ? (
          <span className="relative flex h-7 w-7 items-center justify-center" aria-label={`${left} seconds to undo`}>
            <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="14" cy="14" r="12" fill="none" strokeWidth="2.5" className="stroke-background/25" />
              <circle
                cx="14"
                cy="14"
                r="12"
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={100}
                className="stroke-background"
                style={{ animation: `snackbar-countdown ${seconds}s linear forwards` }}
              />
            </svg>
            <span className="text-xs font-semibold tabular-nums" aria-hidden>
              {left}
            </span>
          </span>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-background/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
