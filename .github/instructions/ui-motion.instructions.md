---
applyTo: "apps/web/**,packages/ui/**"
---

# UI, Motion & Audio Rules

- Portrait-first: active screens fit `100dvh` with zero unintended scrolling on `375x667` and `390x844`. Primary actions sit in the bottom thumb zone and respect `env(safe-area-inset-bottom)`.
- Minimum tap target `48px x 48px`. Never rely on color alone: pair color with icon, text label, and `aria-label` / `aria-live`.
- Animate ONLY `transform` and `opacity`. Never animate `width`, `height`, `top`, `left`, `padding`, or `margin`.
- Use CSS transitions/keyframes for micro-feedback; use `motion/react` via `LazyMotion` + `m` for phase transitions and layout springs. The app root is wrapped in `<MotionConfig reducedMotion="user">`. Default spring: `{ type: "spring", stiffness: 340, damping: 24 }`.
- Use the Pocket Tabletop palette and Tailwind v4 `@theme` tokens from `MASTER_BLUEPRINT.md` §4.1. No ad-hoc colors.
- Sound is procedural (Web Audio / ZzFX) with zero audio files. Every sound cue has a matching visual cue; the game is 100% playable on mute. Unlock `AudioContext` on the first user gesture; never force a `playback` audio session or use silent-audio hacks.
- Haptics use `navigator.vibrate?.(...)` and must no-op safely where unsupported.
- Countdown UI derives from server `phaseEndsAt` plus a clock offset, never from a client `setInterval` as truth.
- The client never receives or stores secrets it is not authorized to see; render only the projected view from the server.
- Avatars: DiceBear generated locally. Icons: Phosphor. Sprites: Kenney CC0 / Game-Icons.net (credit in About). No copyrighted game names, art, or rule text.
