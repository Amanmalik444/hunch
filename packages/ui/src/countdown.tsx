import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

export function remainingMs(phaseEndsAt: number, clockOffsetMs: number, nowMs: number): number {
  return Math.max(0, phaseEndsAt - (nowMs + clockOffsetMs));
}

interface Anchor {
  key: number;
  left: number;
}

/**
 * The bar drains on the compositor via a CSS `scaleX` animation anchored to the server deadline;
 * React only re-renders once per second for the readable text and on resync.
 */
export function SyncedCountdownBar({
  phaseEndsAt,
  clockOffsetMs,
  durationMs,
  label = "seconds left",
}: {
  phaseEndsAt: number;
  clockOffsetMs: number;
  durationMs: number;
  label?: string;
}) {
  const [now, setNow] = useState(Date.now);
  const [anchor, setAnchor] = useState<Anchor>(() => ({
    key: 0,
    left: remainingMs(phaseEndsAt, clockOffsetMs, Date.now()),
  }));
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    function tick() {
      const current = Date.now();
      setNow(current);
      const left = remainingMs(phaseEndsAt, clockOffsetMs, current);
      if (left > 0) timeout = setTimeout(tick, left % 1000 || 1000);
    }
    function resync() {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timeout);
      setAnchor((previous) => ({
        key: previous.key + 1,
        left: remainingMs(phaseEndsAt, clockOffsetMs, Date.now()),
      }));
      tick();
    }
    resync();
    document.addEventListener("visibilitychange", resync);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", resync);
    };
  }, [phaseEndsAt, clockOffsetMs]);
  const seconds = Math.ceil(remainingMs(phaseEndsAt, clockOffsetMs, now) / 1000);
  const style = {
    "--from": Math.min(1, anchor.left / Math.max(1, durationMs)),
    "--steps": Math.max(1, Math.ceil(anchor.left / 1000)),
    animationDuration: `${anchor.left}ms`,
  } as CSSProperties;
  return (
    <div className="grid gap-1">
      <span role="timer" className="text-sm tabular-nums">
        {seconds} {label}
      </span>
      <div className="h-2 overflow-hidden rounded-full bg-felt" aria-hidden="true">
        <div
          key={anchor.key}
          className={`countdown-fill h-full origin-left ${seconds <= 10 ? "bg-alert-coral" : "bg-warn"}`}
          style={style}
        />
      </div>
    </div>
  );
}
