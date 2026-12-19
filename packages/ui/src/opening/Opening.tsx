import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { haptic } from "../audio/SoundEngine.ts";
import type { SoundEngine } from "../audio/SoundEngine.ts";
import "./opening.css";

const pieces = [
  [-118, -57, -24, -47, 8, -22],
  [-60, -98, 14, -24, -3, -11],
  [28, -109, -19, 0, -7, 0],
  [112, -59, 22, 24, -3, 11],
  [103, 23, -12, 47, 8, 22],
  [-105, 48, 14, -69, 40, -12],
  [80, 82, -16, 66, 42, 14],
  [-33, 84, 11, 0, 62, 0],
] as const;

const openingPrompt = "Tap to dig into the Islamic Dessert 🥧";

function Piece({ index }: { index: number }) {
  if (index < 5) {
    return (
      <svg viewBox="0 0 64 84" width="64" height="84">
        <rect x="1" y="1" width="62" height="82" rx="8" fill="var(--color-ivory)" />
        <rect
          x="6"
          y="6"
          width="52"
          height="72"
          rx="4"
          fill="var(--color-ink)"
          stroke="var(--color-warn)"
        />
        <path
          d="M32 23 47 42 32 61 17 42Z"
          fill="none"
          stroke="var(--color-warn)"
          strokeWidth="2"
        />
        <path d="M32 33 39 42 32 51 25 42Z" fill="var(--color-warn)" />
      </svg>
    );
  }
  if (index < 7) {
    return (
      <svg viewBox="0 0 64 84" width="64" height="84">
        <rect x="13" y="23" width="38" height="38" rx="9" fill="var(--color-ivory)" />
        <path
          d="M23 33h.1m8.9 9h.1m8.9 9h.1"
          stroke="var(--color-ink)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 84" width="64" height="84">
      <path d="M17 63v-8l10-14-3-8a8 8 0 1 1 16 0l-3 8 10 14v8z" fill="var(--color-warn)" />
    </svg>
  );
}

export function Opening({
  sound,
  muted,
  onDone,
}: {
  sound: SoundEngine;
  muted: boolean;
  onDone: () => void;
}) {
  const [stage, setStage] = useState<"waiting" | "gather" | "reveal" | "leave">("waiting");
  const reduced = useReducedMotion();
  const still = muted || reduced === true;
  const art = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const started = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    trigger.current?.focus();
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
    };
  }, []);

  function start() {
    if (started.current) {
      sound.stop();
      onDone();
      return;
    }
    started.current = true;
    if (still) {
      setStage("leave");
      timers.current.push(setTimeout(onDone, 320));
      return;
    }
    for (const piece of art.current?.querySelectorAll<HTMLElement>(".opening-piece") ?? []) {
      piece.style.setProperty("--from", getComputedStyle(piece).transform);
    }
    setStage("gather");
    void sound.play("opening");
    timers.current.push(
      setTimeout(() => {
        setStage("reveal");
        haptic("peek");
      }, 570),
      setTimeout(() => {
        setStage("leave");
      }, 1500),
      setTimeout(onDone, 1950),
    );
  }

  return (
    <section className="opening" data-stage={stage} data-still={still} aria-label={openingPrompt}>
      <div ref={art} className="opening-art" aria-hidden="true">
        {pieces.map(([x, y, rotation, endX, endY, endRotation], index) => (
          <div
            className="opening-piece"
            key={index}
            style={
              {
                "--start": `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                "--end": `translate(${endX}px, ${endY}px) rotate(${endRotation}deg)`,
                "--delay": `${index * -0.41}s`,
              } as CSSProperties
            }
          >
            <Piece index={index} />
          </div>
        ))}
      </div>
      <h1 className="opening-title">{openingPrompt}</h1>
      <button
        ref={trigger}
        type="button"
        onClick={start}
        className="opening-trigger"
        aria-label={stage === "waiting" ? openingPrompt : "Skip opening"}
      >
        <span className="sr-only">{stage === "waiting" ? openingPrompt : "Skip opening"}</span>
      </button>
    </section>
  );
}
