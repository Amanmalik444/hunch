import { m, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { WoolMascotMood } from "./visuals.ts";
import { visuals } from "./visuals.ts";

export function OddWoolBackground() {
  return (
    <img
      src={visuals.background}
      alt=""
      aria-hidden="true"
      data-testid="odd-wool-background"
      className="odd-wool-background pointer-events-none absolute inset-0 -z-10 h-full w-full"
    />
  );
}

export function OddWoolMascot({
  mood,
  className = "mx-auto h-16 w-20",
}: {
  mood: WoolMascotMood;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const animated = mood === "caught" || mood === "escaped" || mood === "victory";
  const restingScale =
    mood === "caught" ? 0.94 : mood === "escaped" ? 0.92 : mood === "victory" ? 1.06 : 1;
  const restingRotate = mood === "caught" ? -8 : mood === "escaped" ? 6 : 0;
  return (
    <m.img
      src={visuals.mascots[mood]}
      alt=""
      aria-hidden="true"
      data-testid="odd-wool-mascot"
      data-mood={mood}
      className={className}
      initial={reduced || !animated ? false : { scale: 0.9, opacity: 0.5 }}
      animate={{ scale: restingScale, opacity: 1, rotate: restingRotate }}
      transition={{ duration: 0.78, ease: "easeOut" }}
    />
  );
}

function RevealLayer({
  src,
  label,
  animate,
  className = "",
  reducedMotion = false,
  motionOnly = false,
}: {
  src: string;
  label: string;
  animate: {
    scale: readonly [number, ...number[]];
    opacity: readonly [number, ...number[]];
    rotate?: readonly [number, ...number[]];
  };
  className?: string;
  reducedMotion?: boolean;
  motionOnly?: boolean;
}) {
  const finalScale = animate.scale.at(-1) ?? animate.scale[0];
  const finalOpacity = animate.opacity.at(-1) ?? animate.opacity[0];
  const finalRotate = animate.rotate?.at(-1);
  return (
    <m.img
      src={src}
      alt=""
      aria-hidden="true"
      data-reveal-layer={label}
      data-reveal-motion={motionOnly || undefined}
      className={`odd-wool-reveal-layer pointer-events-none ${className}`}
      style={{ x: "-50%", y: "-50%" }}
      initial={
        reducedMotion
          ? false
          : {
              scale: animate.scale[0],
              opacity: animate.opacity[0],
              ...(animate.rotate ? { rotate: animate.rotate[0] } : {}),
            }
      }
      animate={{
        scale: reducedMotion ? finalScale : [...animate.scale],
        opacity: reducedMotion ? finalOpacity : [...animate.opacity],
        ...(finalRotate !== undefined
          ? { rotate: reducedMotion ? finalRotate : [...(animate.rotate ?? [finalRotate])] }
          : {}),
      }}
      transition={{ duration: 0.78, ease: "easeOut" }}
    />
  );
}

export function CaughtReveal({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <div className="odd-wool-reveal" data-testid="caught-reveal">
      {!reduced && (
        <>
          <RevealLayer
            src={visuals.reveals.caught.spotlight}
            label="spotlight"
            motionOnly
            animate={{ scale: [0.76, 1.18], opacity: [0, 0.9, 0] }}
          />
          <RevealLayer
            src={visuals.reveals.caught.sparks}
            label="sparks"
            motionOnly
            animate={{ scale: [0.78, 1.16], opacity: [0, 1, 0], rotate: [0, 18] }}
          />
        </>
      )}
      <RevealLayer
        src={visuals.reveals.caught.halo}
        label="halo"
        reducedMotion={reduced === true}
        animate={{ scale: [0.96, 1], opacity: [0, 1] }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

export function EscapedReveal({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <div className="odd-wool-reveal" data-testid="escaped-reveal">
      <RevealLayer
        src={visuals.reveals.escaped.trail}
        label="trail"
        reducedMotion={reduced === true}
        animate={{ scale: [1, 1], opacity: [0, 0.95] }}
      />
      {!reduced && (
        <RevealLayer
          src={visuals.reveals.escaped.burst}
          label="burst"
          motionOnly
          animate={{ scale: [0.72, 1.14], opacity: [0, 1, 0], rotate: [0, 12] }}
        />
      )}
      <RevealLayer
        src={visuals.reveals.escaped.badge}
        label="badge"
        reducedMotion={reduced === true}
        animate={{ scale: [0.96, 1], opacity: [0, 1] }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

const splashKey = (roomCode: string, seq: number) => `mwp:odd-wool:splash:${roomCode}:${seq}`;

function splashNeeded(roomCode: string, seq: number) {
  try {
    return sessionStorage.getItem(splashKey(roomCode, seq)) !== "1";
  } catch (error) {
    console.warn("Could not read Odd Wool splash state", error);
    return true;
  }
}

export function OddWoolLaunch({ roomCode, gameSeq }: { roomCode: string; gameSeq: number }) {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(() => splashNeeded(roomCode, gameSeq));
  const [finalFrame, setFinalFrame] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(splashKey(roomCode, gameSeq), "1");
    } catch (error) {
      console.warn("Could not store Odd Wool splash state", error);
    }
    const timers = [
      window.setTimeout(
        () => {
          setFinalFrame(true);
        },
        reduced ? 0 : 680,
      ),
      window.setTimeout(
        () => {
          setLeaving(true);
        },
        reduced ? 240 : 920,
      ),
      window.setTimeout(
        () => {
          setVisible(false);
        },
        reduced ? 420 : 1080,
      ),
    ];
    return () => {
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [gameSeq, reduced, roomCode, visible]);
  if (!visible) return null;
  return (
    <m.div
      className="odd-wool-launch pointer-events-none fixed inset-0 z-20"
      data-testid="odd-wool-launch"
      aria-hidden="true"
      initial={reduced ? false : { opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: reduced ? 0.18 : 0.16 }}
    >
      <m.img
        src={
          reduced ? visuals.launch.reduced : finalFrame ? visuals.launch.final : visuals.launch.idle
        }
        alt=""
        className="h-full w-full object-cover"
        initial={reduced ? false : { scale: 1.04, opacity: 0.72 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
      />
    </m.div>
  );
}
