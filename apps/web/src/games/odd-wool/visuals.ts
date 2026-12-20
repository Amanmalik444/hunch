import background from "./assets/background/moonlit-flock-background.svg?url";
import launchIdle from "./assets/launch/odd-wool-launch-idle.svg?url";
import launchFinal from "./assets/launch/odd-wool-launch-final.svg?url";
import launchReduced from "./assets/launch/odd-wool-launch-reduced-motion.svg?url";
import mascotCaught from "./assets/mascot/mascot-caught.svg?url";
import mascotEscaped from "./assets/mascot/mascot-escaped.svg?url";
import mascotIdle from "./assets/mascot/mascot-idle.svg?url";
import mascotListening from "./assets/mascot/mascot-listening.svg?url";
import mascotPeeking from "./assets/mascot/mascot-peeking.svg?url";
import mascotSweating from "./assets/mascot/mascot-sweating.svg?url";
import mascotThinking from "./assets/mascot/mascot-thinking.svg?url";
import mascotVictory from "./assets/mascot/mascot-victory.svg?url";
import caughtHalo from "./assets/reveal/caught-layer-resting-halo.svg?url";
import caughtSpotlight from "./assets/reveal/caught-layer-spotlight.svg?url";
import caughtSparks from "./assets/reveal/caught-layer-wool-sparks.svg?url";
import escapedBadge from "./assets/reveal/escaped-layer-resting-badge.svg?url";
import escapedBurst from "./assets/reveal/escaped-layer-burst.svg?url";
import escapedTrail from "./assets/reveal/escaped-layer-trail.svg?url";
import cardBack from "./assets/roles/card-back.svg?url";
import roleBlackSheep from "./assets/roles/role-black-sheep.svg?url";
import roleCloseWords from "./assets/roles/role-close-words.svg?url";
import roleFlock from "./assets/roles/role-flock.svg?url";

export type WoolMascotMood =
  "idle" | "peeking" | "listening" | "thinking" | "sweating" | "caught" | "escaped" | "victory";

export const visuals = {
  background,
  cardBack,
  launch: { idle: launchIdle, final: launchFinal, reduced: launchReduced },
  mascots: {
    idle: mascotIdle,
    peeking: mascotPeeking,
    listening: mascotListening,
    thinking: mascotThinking,
    sweating: mascotSweating,
    caught: mascotCaught,
    escaped: mascotEscaped,
    victory: mascotVictory,
  },
  reveals: {
    caught: { halo: caughtHalo, sparks: caughtSparks, spotlight: caughtSpotlight },
    escaped: { badge: escapedBadge, burst: escapedBurst, trail: escapedTrail },
  },
  roles: {
    sheep: roleBlackSheep,
    unknown: roleCloseWords,
    flock: roleFlock,
  },
} as const;
