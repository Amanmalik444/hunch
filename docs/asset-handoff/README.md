# Mobile Web Party — Asset Research & Production Handoff (for Copilot)

Updated: 2026-12-19  
Owner of integration/code: **Copilot (VS Code)**  
Scope: Revised Odd Wool caught reveal around the existing `BlackSheepMascot` silhouette, optional `Micah` standalone package handoff, share card kept **as-is**, and corrected GIF metadata. **No application code, dependencies, configs, or `apps/web/public/` files were modified.**

> **Do not bundle preview, context mockup, storyboard, recipe, or master files into `apps/web/public/`.**

---

## 1. Revised Odd Wool Reveal: Sheep Caught, Final Guess Failed

Built directly around the existing **`BlackSheepMascot`** SVG path from `apps/web/src/games/odd-wool/OddWoolStage.tsx` (lines `101–156`, `viewBox="0 0 120 90"`) and the real Round Reveal verdict UI (`RoomFrame.tsx` + `OddWoolStage.tsx:487–577`).

- **Moment:** `reveal.outcome === "caught"` — _"The Flock caught the Black Sheep."_ (final guess missed).
- **Immediate usability:** Verdict headline, Black Sheep name, Secret word, `"Votes & scores"` `<details>`, and `"Ready for next round"` button are **visible and tappable from `t = 0.00 s`**. Effect layers sit strictly behind/around the sheep with `pointer-events: none`.
- **No new runtime:** Pure transparent SVG layers animated with existing `motion/react` or CSS (`transform` + `opacity` only), **once-only (`1x`)**, `0.78 s` active sequence.

### Files (`motion/`)

| File                                                | Dimensions / Bytes                  | Role                                                                                                                                                                                   |
| --------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion/layers/layer-spotlight-ring.svg`            | `220×132`, **322 B**                | Transparent expanding gold/emerald ellipse ring behind sheep                                                                                                                           |
| `motion/layers/layer-burst-sparks.svg`              | `220×132`, **672 B**                | Transparent 7-spark burst (clears bottom verdict text)                                                                                                                                 |
| `motion/layers/layer-resting-halo.svg`              | `220×132`, **344 B**                | Transparent quiet dashed gold + emerald resting halo                                                                                                                                   |
| `motion/odd-wool-caught-static.svg`                 | `220×132`, **838 B**                | **Static reduced-motion frame** (existing caught sheep at `rotate(-8deg) scale(0.94)` + resting halo, transparent)                                                                     |
| `motion/odd-wool-caught-static.png`                 | `440×264`, **19,215 B**             | 2× RGBA raster fallback of static frame                                                                                                                                                |
| `motion/odd-wool-caught-375x667.png`                | `375×667`                           | **Context mockup** at `t = 0.28 s` (peak burst) — _do not ship_                                                                                                                        |
| `motion/odd-wool-caught-390x844.png`                | `390×844`                           | **Context mockup** at `t = 0.28 s` (peak burst) — _do not ship_                                                                                                                        |
| `motion/odd-wool-caught-390x844-reduced-motion.png` | `390×844`                           | **Context mockup** static reduced-motion state — _do not ship_                                                                                                                         |
| `motion/odd-wool-caught-preview.gif`                | `346×286`, **121,061 B (118.2 KB)** | Review preview GIF — **15 encoded frames**, **1,500 ms (1.50 s)** loop (`50 ms × 14 + 800 ms` final hold), loops continuously for review only _(verified via Pillow `Image.n_frames`)_ |
| `motion/odd-wool-caught-storyboard.png`             | `1090×260`                          | 5-beat storyboard + reduced-motion target — _do not ship_                                                                                                                              |
| `motion/build_odd_wool_caught.py`                   | Python 3 recipe                     | **Editable, reproducible source** (uses Python 3 + Pillow + `rsvg-convert` + headless Chromium)                                                                                        |

### Once-Only Timing Table (`transform` + `opacity`, `1x`, zero layout shift)

| Beat              | Time (`s`)  | Layer                                         | `transform`                                                               | `opacity`                                                    |
| ----------------- | ----------- | --------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1. Caught jolt    | `0.00–0.14` | Existing `BlackSheepMascot`                   | `translateY(0 → 3px) rotate(0 → -12deg) scale(1.0 → 0.89)`                | `1` _(verdict/controls already `1` & interactive)_           |
| 2. Spotlight ring | `0.10–0.50` | `layer-spotlight-ring.svg`                    | Gold `scale(0.75 → 1.28)`; emerald echo `scale(0.81 → 1.29)`              | `0 → 0.88 → 0` (emerald `0 → 0.68 → 0`)                      |
| 3. Spark burst    | `0.14–0.64` | `layer-burst-sparks.svg`                      | Radial expand + `translateY(+6px)` + `rotate(70°)`                        | `0 → 1 → 0`                                                  |
| 4. Settle & halo  | `0.14–0.78` | `BlackSheepMascot` + `layer-resting-halo.svg` | Sheep springs to `rotate(-8deg) scale(0.94)` (`OddWoolStage.tsx:109–110`) | Halo fades `0 → 1` (stays static after `0.78 s`)             |
| Reduced motion    | `0.00`      | `prefers-reduced-motion: reduce`              | Static (`rotate(-8deg) scale(0.94)`)                                      | Show `odd-wool-caught-static.svg` / resting halo immediately |

### Superseded v1 Pilot (metadata corrected)

- `motion/odd-wool-reveal-preview.gif` _(standalone badge — superseded by `odd-wool-caught-*`)_: **corrected metadata = 17 encoded frames, 1,550 ms (1.55 s) total loop** (`50 ms × 16 + 750 ms` final hold; Pillow's `optimize=True` merged the final two identical frames).

---

## 2. Optional Avatar Upgrade: `@dicebear/micah@9.4.3` (CC BY 4.0)

Status: **Optional** — existing 4 CC0 styles (`thumbs`, `lorelei`, `notionists`, `pixel-art`) stay untouched and remain completely viable without adding `micah`.

- **Exact pinned standalone package** _(matches `packages/ui/package.json` — do **not** install `@dicebear/collection`)_:
  - `@dicebear/micah@9.4.3` (runtime dependencies: **none**; uses already-installed `@dicebear/core@9.4.3`)
  - Tarball: `https://registry.npmjs.org/@dicebear/micah/-/micah-9.4.3.tgz`
  - Integrity: `sha512-+76eH3Scu8jfiSbhGjK3OBWeTK+qiuKxrlZFimevaIUzNe6UjqEeaiBUg9R7LPAx3CNIXJOLhuzkHPEkOSnXtg==`
  - npm SPDX field: `(MIT AND CC-BY-4.0)` _(code: MIT; artwork: CC BY 4.0)_
- **Integration note:** `AvatarChooser` (`packages/ui/src/table.tsx:153`) currently uses `grid-cols-4` for the 4 style buttons; adding `micah` optionally requires either a 5-button layout or replacing a slot. Saved seeds use `style:seed` (`micah:<seed>`), leaving all existing choices intact.

### Package Size vs Per-Image SVG Weight (kept strictly separate)

| Package (`@9.4.3`)                          | Package Tarball          | Package Unpacked Size    | Per-Image SVG Weight (12 seeds, no bg) | Artwork License                   |
| ------------------------------------------- | ------------------------ | ------------------------ | -------------------------------------- | --------------------------------- |
| **`@dicebear/micah`** _(Optional)_          | **`14,206 B` (13.9 KB)** | **`60,162 B` (58.8 KB)** | `3,989–6,904 B` (**`5,020 B` avg**)    | **CC BY 4.0** _(credit required)_ |
| `@dicebear/open-peeps` _(Optional CC0 alt)_ | `108,320 B` (105.8 KB)   | `285,861 B` (279.2 KB)   | `8,499–14,083 B` (**`10,471 B` avg**)  | CC0 1.0                           |
| `@dicebear/lorelei` _(installed)_           | `52,952 B` (51.7 KB)     | `186,435 B` (182.1 KB)   | `4,964–7,806 B` (**`6,356 B` avg**)    | CC0 1.0                           |
| `@dicebear/notionists` _(installed)_        | `123,862 B` (121.0 KB)   | `410,076 B` (400.5 KB)   | `11,172–20,327 B` (**`15,622 B` avg**) | CC0 1.0                           |
| `@dicebear/pixel-art` _(installed)_         | `10,534 B` (10.3 KB)     | `65,551 B` (64.0 KB)     | `1,528–1,947 B` (**`1,729 B` avg**)    | CC0 1.0                           |
| `@dicebear/thumbs` _(installed)_            | `7,744 B` (7.6 KB)       | `40,757 B` (39.8 KB)     | `1,535–1,797 B` (**`1,674 B` avg**)    | CC0 1.0                           |

### Reproducible Seeds & Render Settings

- **Exact 12 seeds (used for `avatars/micah/*.svg` & `avatars/avatar-comparison-sheet.png`):**  
  `["ace", "breeze", "cedar", "dice", "ember", "felt", "glyph", "hazel", "ink", "jade", "knot", "linen"]`
- **Sample SVG endpoint (research/preview only, no background):**  
  `https://api.dicebear.com/9.x/micah/svg?seed=<seed>`
- **In-app render call matching `packages/ui/src/table.tsx:30,53–66`:**
  ```ts
  const pastel = ["b6e3f4", "c0aede", "d1d4f9", "ffd5dc", "ffdfbf"];
  createAvatar(micah, { seed, size: 64, backgroundColor: pastel }).toDataUri();
  ```

### Required Credit & Modifications (if `Micah` is shipped)

- **Original source:** _Avatar Illustration System_ by Micah Lanier — https://www.figma.com/community/file/829741575478342595 (artist: https://dribbble.com/micahlanier)
- **License:** CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
- **Modifications:** Remixed into composable SVG parts by DiceBear (`@dicebear/micah@9.4.3`); rendered in-app at `size: 64` inside a circular CSS mask over the 5-color `pastel` backdrop array. Sample SVGs in `avatars/micah/` have no background baked in.
- **Exact UI credit line:**
  > Avatars ("Micah") by Micah Lanier, remixed via DiceBear (`@dicebear/micah@9.4.3`), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: remixed into SVG parts; rendered inside circular pastel backdrops.

---

## 3. Share Card (Kept As-Is)

No changes made to `share-art/share-card-v3.jpg` (`1200×630`, `76,055 B` / `74.3 KB`, CC0 `open-peeps`), `share-art/share-card-comparison.png`, or `masters/share-card-v3-master.png`. Proposed `og:image` path remains `/share-card-v3.jpg` with alt text: `"Mobile Web Party game night card with five illustrated friends above two tabletop card backs"`.

---

## 4. Safety & Remaining Real-Device QA

- **SVG safety audit:** All 96 downloaded DiceBear sample SVGs + all 4 new `motion/` SVGs (`layers/*.svg`, `odd-wool-caught-static.svg`) + `odd-wool-reveal-static.svg` scanned cleanly with **0 unsafe flags** (no `<script>`, `<foreignObject>`, inline `on*` handlers, `<image>`, `data:` URIs, `@import`, or external URLs beyond standard `xmlns`).
- **Remaining QA for Copilot:** Verify `odd-wool-caught` one-shot feel on real iOS Safari + modest Android while a WhatsApp call is active (`prefers-reduced-motion` on & off, `375×667` / `390×844` `100dvh`), verify WhatsApp link preview caching if `/share-card-v3.jpg` is deployed, and manually check Kenney ZIPs before adopting any sprite packs in Phase 4+.
- Full metadata: `credits/CREDITS.md`, `credits/manifest.json`, `credits/manifest.csv` (43 rows).
