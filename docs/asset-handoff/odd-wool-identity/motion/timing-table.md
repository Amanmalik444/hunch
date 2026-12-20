# Odd Wool — Midnight Flock Motion Timing Table

All animations are **once-only (`1x`)**, lightweight, and achievable with existing **CSS or `motion/react`**.

## Explicit Safety Confirmations

- **Only `transform` and `opacity` are animated.**
- **No `width`, `height`, `top`, `left`, `padding`, or `margin` is animated** (zero layout thrash or CLS).
- **Verdict text and controls are immediately visible and tappable from `t = 0 ms`** (never hidden behind opacity `0` or a delay).
- **All decorative reveal and background layers use `pointer-events: none`.**
- **Reduced motion (`prefers-reduced-motion: reduce`) renders static artwork immediately** with zero moving sparks, drifting hills, or zooming rings.
- **All motion is safe at `375×667` and `390×844`** (`100dvh`, no horizontal overflow, no shrinking of `48×48 px` touch targets).
- **Zero new runtime dependencies** (no Lottie, Rive, video, or external CDN assets).

---

## 1. Launch Splash One-Shot (`900–1200 ms`, target `1080 ms`)

| Beat                    | Window (ms) | Layer / SVG Group                                        | `transform`                                                                            | `opacity`                      | Easing                      |
| ----------------------- | ----------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------ | --------------------------- |
| 1. Flock drift          | `0–240`     | `#ivory-flock` (left/right sub-groups)                   | `translateX(-26px → 0)` / `translateX(26px → 0)`                                       | `0.42 → 0.78`                  | `easeOut`                   |
| 2. Black Sheep eye peek | `240–460`   | `#hero-black-sheep` (`#eyes`, `#eyebrows`, `#gold-curl`) | `translateY(2px → 0) scale(0.98 → 1.0)`                                                | `#eyes`: swap/reveal `0.2 → 1` | `cubic-bezier(.22,1,.36,1)` |
| 3. Card fan gather      | `420–760`   | `#card-fan` (left, center, right)                        | Left `rotate(-2° → -16°)`; Right `rotate(2° → 16°)`; Center `translateY(10px → -12px)` | `0.18 → 1.0`                   | `spring(340, 26)`           |
| 4. Wordmark settle      | `680–1080`  | `#wordmark` (`ODD WOOL`)                                 | `translateY(12px → 0)`                                                                 | `0 → 1`                        | `easeOut`                   |
| 5. Fireflies glow       | `120–980`   | `#fireflies`                                             | `translateY(4px → 0)`                                                                  | `0.30 → 0.95` (then static)    | `easeOut`                   |
| Reduced motion          | `0`         | `odd-wool-launch-reduced-motion.svg`                     | None                                                                                   | `1` (static final frame)       | N/A                         |

---

## 2. Caught Reveal One-Shot (Max `780 ms`)

**Trigger:** `view.phase === "result" && reveal.outcome === "caught"` (Flock caught Black Sheep; final guess missed).
**Verdict text & controls:** `opacity: 1`, interactive at `0 ms`.

| Beat              | Window (ms) | Layer / File                                          | `transform`                             | `opacity`                 | Easing            |
| ----------------- | ----------- | ----------------------------------------------------- | --------------------------------------- | ------------------------- | ----------------- |
| 1. Sheep jolt     | `0–140`     | `mascot-caught.svg`                                   | `rotate(0° → -11°) scale(1.0 → 0.90)`   | `1`                       | `easeOut`         |
| 2. Spotlight ring | `100–480`   | `caught-layer-spotlight.svg`                          | `scale(0.76 → 1.18)`                    | `0 → 0.90 → 0`            | `easeOut`         |
| 3. Wool sparks    | `140–620`   | `caught-layer-wool-sparks.svg`                        | `scale(0.78 → 1.16) rotate(0° → 18°)`   | `0 → 1 → 0`               | `easeOut`         |
| 4. Sheep settle   | `140–520`   | `mascot-caught.svg`                                   | `rotate(-11° → -8°) scale(0.90 → 0.94)` | `1`                       | `spring(340, 24)` |
| 5. Resting halo   | `420–780`   | `caught-layer-resting-halo.svg`                       | `scale(0.96 → 1.0)`                     | `0 → 1` (holds static)    | `easeOut`         |
| Reduced motion    | `0`         | `mascot-caught.svg` + `caught-layer-resting-halo.svg` | `rotate(-8°) scale(0.94)`               | `1` (no sparks/ring zoom) | N/A               |

---

## 3. Escaped Reveal One-Shot (Max `850 ms`)

**Trigger:** `view.phase === "result" && reveal.outcome === "stolen"` (or escape outcomes: `tie` / `no_votes`).
**Verdict text & controls:** `opacity: 1`, interactive at `0 ms`.

| Beat               | Window (ms) | Layer / File                                                                         | `transform`                                            | `opacity`                         | Easing    |
| ------------------ | ----------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------ | --------------------------------- | --------- |
| 1. Sheep slip      | `0–220`     | `mascot-escaped.svg`                                                                 | `translateX(-16px → -6px) rotate(0° → 6°) scale(0.92)` | `1`                               | `easeOut` |
| 2. Trail & fence   | `120–560`   | `escaped-layer-trail.svg`                                                            | `translateX(10px → 0)`                                 | `0 → 0.95` (fence settles static) | `easeOut` |
| 3. Mint-gold burst | `180–680`   | `escaped-layer-burst.svg`                                                            | `scale(0.72 → 1.14) rotate(0° → 12°)`                  | `0 → 1 → 0`                       | `easeOut` |
| 4. Settled badge   | `460–850`   | `escaped-layer-resting-badge.svg`                                                    | `scale(0.96 → 1.0)`                                    | `0 → 1` (holds static)            | `easeOut` |
| Reduced motion     | `0`         | `mascot-escaped.svg` + `escaped-layer-trail.svg` + `escaped-layer-resting-badge.svg` | `translateX(-4px) rotate(6°) scale(0.92)`              | `1` (no burst)                    | N/A       |

---

## 4. Reference Preview GIF Metadata (Verified via Pillow)

- File: `motion/odd-wool-identity-preview.gif`
- Dimensions: `240×460`
- Byte size: `104,312 B` (`101.9 KB`)
- Encoded frames: **`7`** (`[350, 650, 650, 650, 800, 800, 850] ms`)
- Total loop duration: **`4,750 ms` (`4.75 s`)** — continuous review tour only, **not** for runtime shipping.
