# Odd Wool — "The Midnight Flock" Visual Identity Handoff

Date: 2026-12-20
Project: **Hunch** (Odd Wool)
Status: **Ready for Copilot review & selective runtime integration.** No application code or `apps/web/public/` files were modified.

## Visual Concept

**The Midnight Flock** wraps Odd Wool's tactile tabletop card game in a cozy, moonlit emerald pasture — warm, playful, slightly suspicious, never horror. Distant neutral ivory sheep stay together on the horizon while one expressive Black Sheep with a signature **gold wool curl** keeps a sly eye on the cards.

## Palette

| Role                 | Hex                               | Usage                                            |
| -------------------- | --------------------------------- | ------------------------------------------------ |
| Midnight pasture sky | `#081210` / `#0D1E1A`             | Launch & backdrop base                           |
| Pasture hills        | `#112620` / `#153028` / `#0E201B` | Subtle horizon layers                            |
| Existing felt        | `#12151C`                         | Active tabletop surface                          |
| Existing dark panel  | `#1C212E`                         | Cards, banners, sheep wool                       |
| Odd Wool emerald     | `#10B981`                         | Flock stitching, active glows, echo rings        |
| Soft mint accents    | `#6EE7B7` / `#A7F3D0`             | Clouds, escape trails, sweat highlight           |
| Wool gold            | `#F59E0B` / `#FBBF24`             | Signature curl, Black Sheep stitching, fireflies |
| Ivory card face      | `#FBF8F1`                         | Flock cards, eyes, crescent moon, wordmark       |
| Alert coral          | `#EF4444`                         | Caught brow accent only                          |
| Ink                  | `#111827`                         | High-contrast strokes on ivory/gold              |

## Master Character Logic

Every pose in `runtime-svg/mascot/` shares **one identical rounded scalloped sheep silhouette** (`viewBox="0 0 120 100"`, readable at **48 px**!) with **10 named editable `<g id="...">` groups**:

- `shadow`, `left-ear`, `right-ear`, `wool-body`, `gold-curl`, `eyebrows`, `eyes`, `mouth`, `sweat`, `crown`
- Unused optional layers (`sweat` outside `sweating`, `crown` outside `victory`) remain cleanly present at `opacity="0"` so designers or Copilot can animate or toggle them cleanly.
- Signature traits: **one gold wool curl** on top, **two angular geometric ears**, rounded non-speech-bubble cloud body, friendly & slightly suspicious expressions.

## Animation Timing & Reduced Motion

Full frame-by-frame specification: **[motion/timing-table.md](motion/timing-table.md)**.

- Launch splash: **`1,080 ms`** one-shot (`900–1200 ms` target)
- Caught reveal: **max `780 ms`** one-shot (`transform` + `opacity` only; verdict/controls interactive from `0 ms`)
- Escaped reveal: **max `850 ms`** one-shot (sheep slips behind fence; `transform` + `opacity` only)
- **Reduced motion (`prefers-reduced-motion: reduce`):** swap directly to `odd-wool-launch-reduced-motion.svg`, `mascot-caught.svg` + `caught-layer-resting-halo.svg`, or `mascot-escaped.svg` + `escaped-layer-trail.svg` + `escaped-layer-resting-badge.svg`.

## Preserving 48 px Controls & `375×667` Visibility

- Background (`moonlit-flock-background.svg`) keeps the **entire central 55% clear**; faint clouds stay near top corners and fence posts sit in the lower corners away from primary buttons.
- All reveal layers use `pointer-events: none` and fit inside a compact `220×140` stage strictly above the verdict headline.
- Verified inside `375×667` and `390×844` portrait mockups: header buttons (`48×48`), 16-word grid tiles (`min-height: 48 px`), vote cards (`52 px`), accordion (`48 px`), and bottom action bar (`48 px`) all remain legible and unclipped inside `100dvh`.

## Runtime SVGs Intended for Integration (Total: `61,237 B` = `59.8 KB` uncompressed)

| File                                                    | Dimensions | Bytes     | Integration Location                                          |
| ------------------------------------------------------- | ---------- | --------- | ------------------------------------------------------------- |
| `runtime-svg/background/moonlit-flock-background.svg`   | `430x932`  | `1,798 B` | OddWoolStage ambient backdrop (pointer-events: none)          |
| `runtime-svg/launch/odd-wool-launch-final.svg`          | `430x932`  | `7,855 B` | Odd Wool launch splash / reduced-motion frame                 |
| `runtime-svg/launch/odd-wool-launch-idle.svg`           | `430x932`  | `7,870 B` | Odd Wool launch splash / reduced-motion frame                 |
| `runtime-svg/launch/odd-wool-launch-reduced-motion.svg` | `430x932`  | `7,864 B` | Odd Wool launch splash / reduced-motion frame                 |
| `runtime-svg/lobby/odd-wool-lobby-tile.svg`             | `260x130`  | `4,603 B` | Hub / Lobby game tile artwork (no baked text)                 |
| `runtime-svg/mascot/mascot-caught.svg`                  | `120x100`  | `2,249 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-escaped.svg`                 | `120x100`  | `2,335 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-idle.svg`                    | `120x100`  | `2,348 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-listening.svg`               | `120x100`  | `2,314 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-peeking.svg`                 | `120x100`  | `2,339 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-sweating.svg`                | `120x100`  | `2,354 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-thinking.svg`                | `120x100`  | `2,358 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/mascot/mascot-victory.svg`                 | `120x100`  | `2,336 B` | OddWoolStage mascot / phase moods                             |
| `runtime-svg/reveal/caught-layer-resting-halo.svg`      | `220x140`  | `422 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/reveal/caught-layer-spotlight.svg`         | `220x140`  | `404 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/reveal/caught-layer-wool-sparks.svg`       | `220x140`  | `705 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/reveal/escaped-layer-burst.svg`            | `220x140`  | `640 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/reveal/escaped-layer-resting-badge.svg`    | `220x140`  | `501 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/reveal/escaped-layer-trail.svg`            | `220x140`  | `882 B`   | OddWoolStage Round reveal effect layer (pointer-events: none) |
| `runtime-svg/roles/card-back.svg`                       | `160x224`  | `3,460 B` | PrivateCard / PressToRevealCard (privacy-safe role visuals)   |
| `runtime-svg/roles/role-black-sheep.svg`                | `160x224`  | `3,074 B` | PrivateCard / PressToRevealCard (privacy-safe role visuals)   |
| `runtime-svg/roles/role-close-words.svg`                | `160x224`  | `1,108 B` | PrivateCard / PressToRevealCard (privacy-safe role visuals)   |
| `runtime-svg/roles/role-flock.svg`                      | `160x224`  | `1,418 B` | PrivateCard / PressToRevealCard (privacy-safe role visuals)   |

## Reference-Only / Master Files (Do NOT ship into `apps/web/public/`)

| File                                          | Dimensions | Bytes       | Status           |
| --------------------------------------------- | ---------- | ----------- | ---------------- |
| `mockups/odd-wool-375x667-caught.png`         | `375x667`  | `54,374 B`  | reference-only   |
| `mockups/odd-wool-375x667-launch.png`         | `375x667`  | `98,409 B`  | reference-only   |
| `mockups/odd-wool-375x667-peek.png`           | `375x667`  | `63,039 B`  | reference-only   |
| `mockups/odd-wool-390x844-clues.png`          | `390x844`  | `47,687 B`  | reference-only   |
| `mockups/odd-wool-390x844-escaped.png`        | `390x844`  | `51,992 B`  | reference-only   |
| `mockups/odd-wool-390x844-launch.png`         | `390x844`  | `133,688 B` | reference-only   |
| `mockups/odd-wool-390x844-reduced-motion.png` | `390x844`  | `51,500 B`  | reference-only   |
| `mockups/odd-wool-390x844-vote.png`           | `390x844`  | `50,888 B`  | reference-only   |
| `motion/odd-wool-caught-storyboard.png`       | `1034x356` | `64,214 B`  | reference-only   |
| `motion/odd-wool-escaped-storyboard.png`      | `1034x356` | `56,157 B`  | reference-only   |
| `motion/odd-wool-identity-preview.gif`        | `240x460`  | `104,312 B` | reference-only   |
| `motion/odd-wool-launch-storyboard.png`       | `1034x356` | `45,292 B`  | reference-only   |
| `motion/timing-table.md`                      | `text`     | `4,568 B`   | reference-only   |
| `source/odd-wool-background-master.svg`       | `430x932`  | `1,850 B`   | reference-master |
| `source/odd-wool-caught-master.svg`           | `220x140`  | `3,427 B`   | reference-master |
| `source/odd-wool-escaped-master.svg`          | `220x140`  | `3,991 B`   | reference-master |
| `source/odd-wool-launch-master.svg`           | `430x932`  | `7,856 B`   | reference-master |
| `source/odd-wool-mascot-master.svg`           | `600x356`  | `20,566 B`  | reference-master |
| `source/odd-wool-role-cards-master.svg`       | `880x310`  | `13,115 B`  | reference-master |

## Known Compromises & Integration Notes

1. **`moonlit-flock-background.svg` aspect scaling:** Add `preserveAspectRatio="xMidYMax slice"` (or CSS `object-cover`) when rendering full-bleed inside `375×667` so the horizon curve spans edge-to-edge cleanly without side margins (in the static HTML mockup `375` vs `430` showed slight left/right softness at extreme hill edges).
2. **`ODD WOOL` launch wordmark:** Uses system font fallbacks (`Georgia` / `Helvetica, Arial`) rather than embedded font files to obey the zero-embedded-font rule; final glyph widths may shift slightly across iOS vs Android.
3. **Privacy safety:** No secret words, player names, or game state are baked into any runtime SVG. Role cards show **role emblems only** (`role-close-words.svg` stays deliberately ambiguous).
4. **GIF preview:** `motion/odd-wool-identity-preview.gif` (`240×460`, `104,312 B`, `7` encoded frames, `4.75 s` loop) is a compact review tour only — runtime animations must use pure CSS / `motion/react` `transform` + `opacity` on the SVGs.
