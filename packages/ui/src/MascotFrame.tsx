import { m } from "motion/react";

export const mascotMoods = ["idle", "peeking", "thinking", "sweating", "victory"] as const;
type Mood = (typeof mascotMoods)[number];

const faces: Record<Mood, string> = {
  idle: "M37 63q13 8 26 0",
  peeking: "M43 64h14",
  thinking: "M41 68q10-8 20-4",
  sweating: "M39 68q11-12 22 0",
  victory: "M35 61q15 23 30 0z",
};

export function MascotFrame({ mood }: { mood: Mood }) {
  return (
    <figure className="grid justify-items-center gap-1">
      <m.svg
        viewBox="0 0 100 100"
        className="size-32"
        aria-hidden="true"
        animate={{ rotate: mood === "thinking" ? -8 : 0, scale: mood === "victory" ? 1.08 : 1 }}
      >
        <rect x="9" y="9" width="82" height="82" rx="24" fill="var(--color-ivory)" />
        <ellipse cx="34" cy="44" rx="4" ry={mood === "peeking" ? 2 : 6} fill="var(--color-ink)" />
        <ellipse cx="66" cy="44" rx="4" ry="6" fill="var(--color-ink)" />
        <path
          d={faces[mood]}
          stroke="var(--color-ink)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        {mood === "sweating" && <path d="M79 20q11 18 0 18t0-18" fill="var(--color-order-cyan)" />}
      </m.svg>
      <figcaption className="capitalize">{mood}</figcaption>
    </figure>
  );
}
