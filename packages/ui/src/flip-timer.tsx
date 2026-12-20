import { m, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { remainingMs } from "./countdown.tsx";

export type FlipTimerKind = "peek" | "guess" | "flip" | "accusation";
export const FINAL_HEARTBEAT_MS = 15_000;

export function inFinalHeartbeatWindow(leftMs: number) {
  return leftMs <= FINAL_HEARTBEAT_MS && leftMs > 0;
}

export function timerCopy(kind: FlipTimerKind, flipped: boolean) {
  if (kind === "peek") return "private role peek";
  if (kind === "guess") return "to guess the word";
  if (kind === "flip") return "timer flipping";
  return flipped ? "to accuse the Mole" : "to discuss";
}

export function SyncedFlipTimer({
  phaseEndsAt,
  clockOffsetMs,
  durationMs,
  kind,
  onFinalHeartbeat,
}: {
  phaseEndsAt: number;
  clockOffsetMs: number;
  durationMs: number;
  kind: FlipTimerKind;
  onFinalHeartbeat?: () => void;
}) {
  const reduced = useReducedMotion();
  const finalHeartbeatSent = useRef<number | null>(null);
  const [left, setLeft] = useState(() => remainingMs(phaseEndsAt, clockOffsetMs, Date.now()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      const next = remainingMs(phaseEndsAt, clockOffsetMs, Date.now());
      setLeft(next);
      if (next > 0) timer = setTimeout(update, next % 1000 || 1000);
    }
    update();
    return () => {
      clearTimeout(timer);
    };
  }, [clockOffsetMs, phaseEndsAt]);
  useEffect(() => {
    if (!inFinalHeartbeatWindow(left) || !onFinalHeartbeat) return;
    if (finalHeartbeatSent.current === phaseEndsAt) return;
    finalHeartbeatSent.current = phaseEndsAt;
    onFinalHeartbeat();
  }, [left, onFinalHeartbeat, phaseEndsAt]);
  const seconds = Math.ceil(left / 1000);
  const urgent = inFinalHeartbeatWindow(left);
  const flipped = kind === "accusation";
  return (
    <div
      className={`mole-flip-timer grid justify-items-center gap-1 ${urgent ? "mole-flip-timer-urgent" : ""}`}
      data-kind={kind}
      data-urgent={urgent}
    >
      <m.div
        className="relative grid size-16 place-items-center rounded-full border-4 border-warn bg-felt"
        initial={false}
        animate={{ rotateY: kind === "flip" ? (reduced ? 0 : 180) : 0 }}
        transition={{ duration: 0.7, ease: "easeInOut" }}
        aria-hidden="true"
      >
        <span className="size-8 rounded-full border-2 border-mole-crimson" />
        <span className="absolute h-7 w-1 origin-top rotate-45 bg-warn" />
      </m.div>
      <span role="timer" className="text-sm font-bold tabular-nums">
        {seconds}s {timerCopy(kind, flipped)}
      </span>
      <span className="sr-only">Timer duration {Math.ceil(durationMs / 1000)} seconds</span>
    </div>
  );
}
