# Mobile Web Party — Asset Credits & License Notices

Date checked: 2026-12-19  
Repository status: Unmodified app code (handoff assets live only under `docs/asset-handoff/`).

## Optional Asset Attribution (required _only_ if shipped)

### Micah Avatar Style — **OPTIONAL** (CC BY 4.0)

- **Pinned standalone package:** `@dicebear/micah@9.4.3` _(matches `@dicebear/core@9.4.3` already installed in `packages/ui/package.json`; zero additional runtime dependencies; do **not** install `@dicebear/collection`)_
- **npm SPDX field:** `(MIT AND CC-BY-4.0)` — Code: MIT License, Copyright (c) 2024 Florian Körner; Design: CC BY 4.0
- **Tarball / integrity:** `https://registry.npmjs.org/@dicebear/micah/-/micah-9.4.3.tgz` (`sha512-+76eH3Scu8jfiSbhGjK3OBWeTK+qiuKxrlZFimevaIUzNe6UjqEeaiBUg9R7LPAx3CNIXJOLhuzkHPEkOSnXtg==`)
- **Original work:** _Avatar Illustration System_ by Micah Lanier — https://www.figma.com/community/file/829741575478342595 (artist: https://dribbble.com/micahlanier)
- **Style license page:** https://www.dicebear.com/licenses/
- **License deed:** Creative Commons Attribution 4.0 International (CC BY 4.0) — https://creativecommons.org/licenses/by/4.0/
- **Modifications to state under CC BY 4.0:**
  1. Remixed into composable deterministic SVG parts by DiceBear (`@dicebear/micah@9.4.3`).
  2. In-app rendering applies `size: 64`, `backgroundColor: ["b6e3f4", "c0aede", "d1d4f9", "ffd5dc", "ffdfbf"]`, and a CSS circular mask (`border-radius: 50%`).
  3. Reference sample SVGs in `avatars/micah/` were fetched unmodified from `https://api.dicebear.com/9.x/micah/svg?seed=<seed>` (no background baked in).
- **Exact credit text (place in About/Credits sheet or "Pick your look" footer if enabled):**
  > Avatars ("Micah") by Micah Lanier, remixed via DiceBear (`@dicebear/micah@9.4.3`), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: remixed into SVG parts; rendered inside circular pastel backdrops.

## No-Attribution Public Domain / CC0 1.0 Assets

### Open Peeps Avatar Style — Optional CC0 runner-up & used in `share-card-v3.jpg`

- **Pinned standalone package:** `@dicebear/open-peeps@9.4.3` _(npm `license` field reports `MIT` for the code wrapper; artwork is CC0 1.0 per https://www.dicebear.com/licenses/)_
- **Creator:** Pablo Stanley (https://www.openpeeps.com/)
- **License:** CC0 1.0 Universal — https://creativecommons.org/publicdomain/zero/1.0/
- **Attribution:** Not required.

### Existing Baseline Styles (already installed in `packages/ui/package.json` at `9.4.3`)

- `@dicebear/thumbs@9.4.3` — By DiceBear — CC0 1.0
- `@dicebear/pixel-art@9.4.3` — By DiceBear — CC0 1.0
- `@dicebear/lorelei@9.4.3` — Remix of _Lorelei_ by Lisa Wischofsky (https://www.figma.com/community/file/1198749693280469639) — CC0 1.0
- `@dicebear/notionists@9.4.3` — Remix of _Notionists_ by Zoish (https://heyzoish.gumroad.com/l/notionists) — CC0 1.0

### Share Card Candidate (`share-art/share-card-v3.jpg`, kept as-is)

- **Composition:** Original HTML/SVG/CSS layout using system Georgia/system-ui type
- **Portraits:** 5 CC0 1.0 `open-peeps` SVGs (`ace`, `hazel`, `knot`, `felt`, `dice`) by Pablo Stanley via DiceBear v9
- **Attribution:** Not required.

### Odd Wool "Caught" Reveal Motion Pilot (`motion/odd-wool-caught-*` & `motion/layers/*`)

- **Origin:** Original procedural SVG layers built around the repository's existing `BlackSheepMascot` silhouette (`apps/web/src/games/odd-wool/OddWoolStage.tsx:115,122-123`)
- **Editable source / recipe:** `motion/build_odd_wool_caught.py` (Python 3 + Pillow + `rsvg-convert` + headless Chromium; zero third-party artwork or new app runtime)

### Verified Shared Tabletop Sprite Sources (Phase 4+ reference; not bundled)

- **AustinGabriel/Public-Domain-and-CC0-Playing-Cards** — https://github.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards — CC0 1.0 Universal (`LICENSE` verified 2026-12-19)
- **Kenney `board-game-icons` / `boardgameinfo`** — https://kenney-assets.itch.io/board-game-icons & https://kenney-assets.itch.io/boardgameinfo — CC0 1.0 Universal _(`kenney.nl` returned HTTP 403 to automated curl; inspect ZIPs manually)_
- **Game-icons.net** — https://game-icons.net/about.html — CC BY 3.0 (requires per-author credit)

## Rejected / Excluded Sources

- **Multiavatar** — Custom Multiavatar v1.0 license (restricts repackaging/competing services) + neon palette clash.
- **`avataaars` / `bottts`** — Artist's own custom terms (not CC0/CC BY).
- **`croodles`** — Thin linework disappears at 40 px.
- **`big-smile` / `toon-head`** — Read too youthful/cartoonish for an adult group game.
- **Lottie / Rive runtimes** — Unnecessary bundle weight for a 0.78 s SVG/CSS/Motion one-shot.
