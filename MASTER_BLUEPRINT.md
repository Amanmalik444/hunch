# Hunch — Pocket Tabletop Multiplayer Game Hub

> **SINGLE SOURCE OF TRUTH FOR GITHUB COPILOT & HUMAN MAINTAINERS**
> Follow every rule, architecture constraint, design standard, and phase gate in this file strictly.
> Track all progress directly in the checkboxes and Session Log inside this file.

---

## Project Name & Repository

- The project is **Hunch**, formerly Mobile Web Party. The repository is [Amanmalik444/hunch](https://github.com/Amanmalik444/hunch).
- The maintainer plans to move the local folder to `/Users/aman/Desktop/hunch` after closing VS Code; until then the existing folder remains in use.
- The production Worker name, `RoomServer` Durable Object binding and existing `mobile-web-party` workers.dev URL are unchanged. Any production migration requires separate approval.
- Internal `@mwp/*` package names remain unchanged. The existing share image still contains the former name.

---

## 0. Copilot Execution Protocol (Read Before Every Task)

1. **Locate Active Work:** Inspect Section 1 (**Master Progress Dashboard**) and jump to the first unchecked item in the active phase.
2. **Plan -> Implement -> Test -> Copilot Review -> Gate:**
   - **Plan:** Before writing code for any new phase/sub-phase, identify the files to touch, state transitions, edge cases, and tests. Proceed without waiting for approval unless a decision is genuinely blocked or the maintainer explicitly requests a pause.
   - **Small PRs / Slices:** Keep each implementation pass focused (~150–350 lines of logic) so every state transition can be reviewed cleanly.
   - **Test-First Engine Rule:** Write and pass Vitest FSM + zero-secret-leak tests **before** building React screens for any game.
   - **Verify Before Checking Off:** Run `pnpm typecheck && pnpm lint && pnpm test` (plus `npx wrangler types --check` whenever `wrangler.jsonc` changes), relevant builds and automated browser tests, then review the changes against Section 7. Record commands and outcomes.
3. **Progress Tracking Rules:**
   - Change `[ ]` to `[x]` ONLY after code is implemented, all applicable Copilot-run checks pass, and the Copilot review finds no unresolved blocking issues.
   - Use `[~]` for in-progress tasks if a session ends mid-slice, and document exact next steps in the **Session Log**.
   - **Optional External Validation:** Real-device, WhatsApp-call, and independent human review are useful follow-ups, but are never prerequisites for progress or a Ship Gate. Copilot must clearly note what browser/device emulation cannot verify; if the maintainer later requests external testing, track its findings separately and address any confirmed issues.
   - Never start Game `N+1` until Game `N` passes its **Copilot Ship Gate** completely.

---

## 1. Master Progress Dashboard

| Phase             | Milestone                                                                        | Status  | Copilot Verification Gate                                  | Optional External Validation          |
| :---------------- | :------------------------------------------------------------------------------- | :------ | :--------------------------------------------------------- | :------------------------------------ |
| **Phase 0** | Monorepo, Copilot Harness & $0 Cloudflare Pipeline                               | `[x]` | `[x]` CI + Free Deploy + protocol smoke tests            | Reported complete: 2-phone ping       |
| **Phase 1** | Pocket Tabletop UI Kit, Avatars, Sprites, Motion & Audio (`/dev/kit`)          | `[x]` | `[x]` Unit + accessibility + viewport + build checks     | Real-device motion, call & mute check |
| **Phase 2** | Shared Room Shell (`PartyServer`), Reconnect & Mobile Survival Layer           | `[x]` | `[x]` DO recovery + reconnect + multi-context race tests | Real-phone lock/switch chaos test     |
| **Phase 3** | **Game 1: Odd Wool** (Blacksheep / Imposter Word Hybrid)                   | `[x]` | `[x]` Privacy + 5-player Playwright E2E + Copilot review | WhatsApp-call play sessions           |
| **Phase 4** | **Game 2: Hidden Mole** (Insider — 20 Questions + Traitor)                | `[x]` | `[x]` Timer + privacy + E2E + Copilot review             | WhatsApp-call play sessions           |
| **Phase 5** | **Game 3: Zero to Hundred** (Ito — Hidden-Number Co-op Scale)             | `[ ]` | `[ ]` Order FSM + privacy + E2E + Copilot review         | WhatsApp-call play sessions           |
| **Phase 6** | **Game 4: Crownfall** (Avalon — 5-Mission Hidden-Role Deduction)          | `[ ]` | `[ ]` 5–10p matrix + privacy + E2E + Copilot review     | WhatsApp-call play sessions           |
| **Phase 7** | **Game 5: Mind Dial** (Wavelength) &/or **Bluff Stack** (Skull)      | `[ ]` | `[ ]` Dial/auction FSM + E2E + Copilot review            | WhatsApp-call play sessions           |
| **Phase 8** | **Game 6+: Complex Engines** (Dawn Patrol / Court of Lies / Shadow Senate) | `[ ]` | `[ ]` Concurrency + privacy + E2E + Copilot review       | WhatsApp-call play sessions           |

---

## 2. Product Vision & Non-Negotiable Principles

- **Core Users:** 5 friends across different cities playing simultaneously while on a live **WhatsApp voice call**, with seamless scaling to **6–10+ players** as more friends join.
- **Taste DNA:** High-agency thinking games — psychological deduction, bluffing, lateral word association, and reading how friends think. Zero filler, zero twitch-reflex clutter.
- **Format:** Mobile-first, **web-only** SPA/PWA (`375px–430px` portrait primary; desktop responsive secondary). Zero app installs, zero login walls.
- **Voice-Call First:** The phone is a crisp secret card, voting controller, timer, and reveal stage. **90% of discussion happens over WhatsApp voice** — do NOT build text-chat bloat.
- **No-Compromise Quality Bar:** Ship one deeply polished game at a time. Every game must feel like an indie tabletop studio release before starting the next.

---

## 3. Zero-Cost ($0) Infrastructure & Technical Architecture

### 3.1 Hosting & Database Rules ($0 Only — No Credit Card)

- **Production All-in-One Stack:** **Cloudflare Workers + Static Assets + `partyserver` + `partysocket` + SQLite-backed Durable Objects** (`hibernate: true`).
  - **Free Tier Guardrails:** 100,000 Worker requests/day; 100,000 Durable Object requests/day; 13,000 GB-s/day; 5M SQLite row reads/day; 100K SQLite row writes/day; 5 GB SQLite storage. Incoming WebSocket messages bill at a 20:1 ratio; outgoing messages and protocol pings are free.
  - **Efficiency Rule:** Always enable `static options = { hibernate: true }`. Never run high-frequency tick loops (e.g., 10Hz/60Hz). Send event-driven diffs/snapshots and server timestamps (`phaseEndsAt`) only on meaningful state transitions.
  - **DEPRECATED — DO NOT USE:** Legacy hosted `PartyKit`, `partykit.json`, or the `partykit` CLI (platform shut down October 23, 2026). Do NOT use `boardgame.io` (maintenance slowed). Do NOT use Supabase/Render/Railway free tiers for live rooms (7-day pausing or 5–15 min cold-start sleep breaks game nights).
- **Local Dev & Live Playtest Tunnel (MacBook):**
  - Run local dev on macOS and share instantly on WhatsApp via **Cloudflare Quick Tunnel**: `cloudflared tunnel --url http://localhost:5173` (paired with `caffeinate -i` so the MacBook stays awake during test calls).
- **Zero Lock-In Portability Rule:**
  - Keep 100% of game logic inside pure TypeScript packages (`packages/games/*`) with **zero Cloudflare, WebSocket, or DOM imports**.
  - If self-hosting via Podman (e.g., Oracle Cloud Always Free VM or local MacBook) is ever needed, only the thin `apps/server` room adapter (~150 lines) should need replacement.

### 3.2 Approved Tech Stack

- **Local Runtime:** Node.js 24 LTS, pinned to `24.24.0` in [`.nvmrc`](./.nvmrc). Use `nvm use` from the repository root without changing the host default.
- **Package Manager & Monorepo:** pnpm 10+ workspaces.
- **Frontend (`apps/web`):** React 19, Vite, `@cloudflare/vite-plugin`, `@vitejs/plugin-react`, TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`), `motion` (`motion/react` with `LazyMotion` + `m`), `partysocket`, Zod.
- **Backend (`apps/server`):** Cloudflare Workers + `partyserver` + SQLite Durable Objects (`wrangler.jsonc`).
  - `compatibility_date`: `"2026-02-24"` or later (ensures `storage.deleteAll()` also deletes alarms).
  - `compatibility_flags`: `["nodejs_compat"]`.
  - Generate `Env` types via `npx wrangler types` — **never hand-write `Env`**.
- **Testing:** Vitest + `@cloudflare/vitest-plugin` (unit + Durable Object hibernation/eviction tests) + Playwright (multi-context `390x844` mobile E2E tests).

### 3.3 Target Monorepo Layout

```text
.
├── MASTER_BLUEPRINT.md
├── .github/
│   ├── copilot-instructions.md
│   ├── instructions/
│   │   ├── engine.instructions.md        # applyTo: "packages/games/**,apps/server/**"
│   │   ├── ui-motion.instructions.md     # applyTo: "apps/web/**,packages/ui/**"
│   │   └── review.instructions.md        # PR / security / mobile UX audit checklist
│   ├── agents/
│   │   ├── planner.agent.md              # Read-only blueprint & edge-case architect
│   │   └── reviewer.agent.md             # Read-only security, concurrency & UX critic
│   └── workflows/
│       └── ci.yml                        # typecheck, lint, wrangler types --check, vitest
├── .vscode/
│   └── mcp.json                          # @playwright/mcp@latest for mobile visual QA
├── packages/
│   ├── core/                             # GameModule interface, Zod wire schemas, PRNG (Web Crypto)
│   ├── ui/                               # Pocket Tabletop design kit, avatars, sprites, motion, audio
│   └── games/
│       ├── odd-wool/                     # Game 1: Blacksheep Hybrid
│       ├── hidden-mole/                  # Game 2: Insider
│       ├── zero-to-hundred/              # Game 3: Ito
│       ├── crownfall/                    # Game 4: Avalon
│       ├── mind-dial/                    # Game 5A: Wavelength
│       └── bluff-stack/                  # Game 5B: Skull
├── apps/
│   ├── server/                           # Cloudflare Worker entry + RoomServer (PartyServer DO)
│   └── web/                              # React 19 mobile-first SPA/PWA + /dev/kit showcase
├── e2e/                                  # Playwright 5-player mobile E2E suites
├── wrangler.jsonc
└── package.json
```

### 3.4 Mandatory Server & Security Invariants

1. **Pure `GameModule` Plugin Contract (`packages/core/src/game-module.ts`):**
   Every game MUST implement this deterministic interface with zero side effects. `ctx` carries `nowMs` and a Web Crypto-backed `rng`; states must be JSON-serializable because rooms persist them:

```ts
export interface GameModule<State, Action, Config, View> {
  readonly id: string;
  readonly version: number; // bump on persisted-state shape change
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly configSchema: z.ZodType<Config>;
  readonly actionSchema: z.ZodType<Action>;
  defaultConfig(playerCount: number): Config;
  startError?(playerCount: number, config: Config): string | null;
  publicConfig?(config: Config): unknown; // config shown to non-hosts
  initGame(players: readonly RoomPlayer[], config: Config, ctx: GameContext): State;
  applyAction(state: State, playerId: string, action: Action, ctx: GameContext): ActionResult<State>;
  projectStateForPlayer(state: State, playerId: string): View;
  isGameOver(state: State): boolean;
  nextDeadline(state: State): number | null; // server epoch ms for the room alarm
  onDeadline(state: State, ctx: GameContext): State;
  forceNextPhase(state: State, ctx: GameContext): State; // host escape hatch
  removePlayer?(state: State, playerId: string, ctx: GameContext): State | null; // null ends the game
}
```

   Each game package also exports a `GameMeta` (`id`, `name`, `tagline`, `minPlayers`, `maxPlayers`, `minutes`) and its Zod view schema from DOM-free modules that `apps/web` may import; the engine itself is imported only by `apps/server`. Returning the identical state object for a no-op action (duplicate tap) lets the room skip persistence and broadcast. `action_rejected` reasons are shown to players, so engines return short readable sentences.

2. **Unbreakable Hidden-Information Wall:**
   - **FORBIDDEN:** `this.broadcast(JSON.stringify(fullState))`.
   - The server MUST iterate over connected sockets and send `JSON.stringify(module.projectStateForPlayer(state, conn.playerId))` individually.
   - Every hidden-role game MUST include automated Vitest assertions proving `JSON.stringify(projectStateForPlayer(state, unauthorizedId))` does not contain any secret word, imposter ID, or hidden role.
3. **Cryptography & State Hygiene:**
   - Use **Web Crypto API** (`crypto.randomUUID()`, `crypto.getRandomValues()`) for session tokens, room codes, and Fisher-Yates shuffles. NEVER use `Math.random()` for secrets or shuffling.
   - NEVER store request/room state in module-level global variables (Cloudflare isolates are reused).
   - Always `await` or `ctx.waitUntil()` async work.
   - All actions MUST be **idempotent** and validated against the current FSM phase via Zod discriminated unions (duplicate taps over laggy 4G must never double-advance phases).
4. **Server-Authoritative Time:**
   - Store `phaseEndsAt: number | null` (UTC epoch ms) on the server and use Durable Object Alarms where needed. Clients compute remaining time visually from `phaseEndsAt` (adjusted by initial server-clock offset), never trusting client `setInterval` as game truth.

### 3.5 Mobile Browser Survival Layer (WhatsApp Voice Companion)

Mobile OSes suspend background WebSockets aggressively (iOS Safari freezes tabs within seconds without firing `onclose`; Android Chrome throttles background timers to 60s; cellular NAT drops idle mappings at ~30s; Cloudflare free tier WS idle timeout is 100s; Wi-Fi-to-5G transitions emit close code `1006`). Build these six defenses into Phase 2:

1. **Heartbeat & Silent-Disconnect Detection:** Send an app-level `ping` every **25 seconds**; expect `pong`. After **3 missed pongs**, force-close the socket, trigger immediate `PartySocket` reconnect, and show a subtle non-blocking "Reconnecting..." pill.
2. **Instant Foreground Resync:** On `document.visibilitychange === "visible"` and `window` `online` events, immediately verify socket health and send `SYNC_REQUEST` to fetch a fresh projected snapshot.
3. **Zero-Login Session Reclaim:** Store `{ playerId, sessionToken, nickname, avatarSeed }` in `localStorage`. Joining `/r/ABCD` automatically reclaims the exact seat, role, and cards after a browser kill or Safari reload.
4. **Defensive Screen Wake Lock:** Call `navigator.wakeLock.request("screen")` wrapped in `try/catch` during active games; re-acquire on `visibilitychange`; release on returning to lobby. Treat as a convenience, never the sole reconnect strategy.
5. **Host Escape Hatch Drawer:** Always give the room host (with automatic host migration if host disconnects >45s) controls for **Force Next Phase**, **Kick / Replace Inactive Player**, **Switch Game**, and **Play Again (Same Room)**.
6. **Clean Room Codes:** 4 uppercase letters excluding ambiguous glyphs (`I`, `O`, `L`, `0`, `1`) plus one-tap **Copy / Share to WhatsApp** link (`https://<host>/r/ABCD`).

---

## 4. Creative Craft Standards: UI, Animations, Characters, Sprites & Sounds

### 4.1 Visual Identity — "Pocket Tabletop"

- **Canvas & Surfaces:** Dark-mode-first lounge tailored for late-night WhatsApp calls:
  - App Background: `#12151C` (deep slate felt)
  - Elevated Panels: `#1C212E` with subtle `1px solid rgba(255,255,255,0.08)` borders
  - Physical Tactile Card Face: `#FBF8F1` (warm ivory paper) with `#111827` crisp ink
  - Text Primary / Secondary: `#F8FAFC` / `#94A3B8` (WCAG AA contrast minimum)
- **Per-Game Accent Themes (CSS `@theme` Variables):**
  - _Odd Wool (Blacksheep):_ Emerald `#10B981` + Wool Gold `#F59E0B` + Alert Coral `#EF4444`
  - _Hidden Mole (Insider):_ Amber `#F59E0B` + Crimson `#DC2626`
  - _Zero to Hundred (Ito):_ Vivid Spectrum Cyan `#06B6D4` -> Violet `#8B5CF6` -> Rose `#F43F5E`
  - _Crownfall (Avalon):_ Royal Indigo `#4F46E5` + Gold `#EAB308` + Shadow Crimson `#E11D48`
  - _Mind Dial (Wavelength):_ Electric Teal `#14B8A6` + Sunset Orange `#F97316`
- **Mobile Portrait Ergonomics (Non-Negotiable):**
  - Fit active turn screens inside `100dvh` with **zero unintentional scrolling** on `375x667` (iPhone SE) and `390x844` (iPhone 14/15/16) viewports.
  - Anchor primary controls (_Hold to Peek_, _Submit_, _Lock Vote_) in the **bottom thumb zone** respecting `env(safe-area-inset-bottom)`.
  - Minimum tap target: `48px x 48px`.
  - **Accessibility:** Never rely on color alone for roles, votes, or states — always combine color + icon + text label + proper `aria-label` / `aria-live` announcements.

### 4.2 Signature Shared UI Components (`packages/ui`)

- `PressToRevealCard`: Secret role/word stays hidden behind a tactile card back and reveals **only while the user presses and holds** (prevents shoulder-surfing near family/roommates), with subtle 3D spring lift.
- `AvatarRing`: Compact horizontal/curved player bar showing DiceBear avatar, name, connection status dot, active-turn halo, and voted/submitted checkmark.
- `PhaseBanner`: Full-width high-contrast phase header + `SyncedCountdownBar` driven by server `phaseEndsAt`.
- `BottomActionBar`: Sticky lower thumb-zone bar for primary/secondary actions.
- `HostDrawer`: Slide-up bottom sheet for host escape hatches and game settings.

### 4.3 Animation & Motion Choreography (60fps on Budget Android)

- **Tier 1 — Native CSS `@keyframes` / Transitions (0 KB JS):** Button press scales (`scale(0.97)`), pulsing turn rings, connection dots, micro-feedback (`180–300ms`).
- **Tier 2 — `motion/react` via `LazyMotion` + `m` (`domAnimation` / lazy `domMax`):**
  - `AnimatePresence` for smooth phase transitions (`500–700ms`) and dramatic card exits.
  - `layout` / `layoutId` spring transitions for vote reveals, seat shifts, and _Zero to Hundred_ card reordering.
  - Touch drag physics (`useMotionValue` + `useSpring`) for _Mind Dial_'s rotary dial.
  - Default tactile spring: `{ type: "spring", stiffness: 340, damping: 24 }`.
- **Tier 3 — Mascots & Celebrations:**
  - Start with **layered animated SVG mascots + `motion/react`** supporting 5 explicit emotional states (`idle`, `peeking`, `thinking`, `sweating`, `caught_or_victory`).
  - Optional future polish upgrade: lightweight **Rive (`.riv`)** state machines or compressed **dotLottie (`.lottie`)** one-shot victory confetti. Keep total initial bundle lightweight over 4G.
- **Hard Performance & A11y Rules:**
  - **GPU-ONLY RULE:** Animate ONLY `transform` and `opacity`. NEVER animate `width`, `height`, `top`, `left`, `padding`, or `margin`.
  - Wrap the app root in `<MotionConfig reducedMotion="user">`.

### 4.4 Characters, Avatars & Sprites (Clean Free Licenses Only)

- **Player Avatars:** **DiceBear** (`@dicebear/core` + CC0 collections [Thumbs](https://www.dicebear.com/styles/thumbs/), [Lorelei](https://www.dicebear.com/styles/lorelei/), [Notionists](https://www.dicebear.com/styles/notionists/), and [Pixel Art](https://www.dicebear.com/styles/pixel-art/)) rendered locally. Players pick from ready-made faces in a "Pick your look" sheet. `avatarSeed` stores `style:seed` (unprefixed seeds stay Thumbs, max 48 chars); non-Thumbs collections lazy-load. Zero uploads, zero storage cost. Pin all collections to the same core version.
- **Share Preview:** `index.html` Open Graph tags point to `/share-card-vN.jpg` (1200×630, built from CC0 DiceBear Open Peeps faces; sources and credits in `docs/asset-handoff/credits/`). Bump `N` when the art changes so WhatsApp refetches.
- **Sprites & Icons:** Maintain strict visual consistency by using **one cohesive free system**:
  - UI & Status Icons: **Phosphor Icons** (`@phosphor-icons/react`, MIT).
  - Tabletop / Role / Token Sprites: **Kenney Board Game Icons / Emotes** (CC0 Public Domain) and/or **Game-Icons.net** (CC BY 3.0 — include credit in app About modal if used).
- **Custom Role Cards:** Hand-crafted, clean geometric SVG portraits per game (e.g., _Black Sheep_, _Flock Member_, _Mole_, _Master_, _Seer_, _Guardian_, _Assassin_) so everything renders razor-sharp on Retina screens and remains 100% IP-clean.

### 4.5 Sound Design & Haptics (WhatsApp Call-Safe)

- **100% Mute-Safe Rule:** iOS Safari can duck or alter web audio during active WhatsApp CallKit sessions. Therefore, **every sound cue MUST be paired with an unmistakable visual cue** (pulsing border, screen-edge glow, spring shake, or banner).
- **Zero-Asset Procedural SFX (`packages/ui/src/audio/SoundEngine.ts`):**
  - Synthesize warm, cozy tabletop sounds procedurally using the **Web Audio API** (or tiny open-source **ZzFX** parameters) — zero MP3 downloads, zero latency, zero licensing risk.
  - Required Sound Presets: `tap` (soft wooden click), `cardFlip` (crisp paper whoosh), `peekHold` (subtle low chime), `voteLock` (warm marimba thud), `tickFinal10` (gentle heartbeat tick), `revealGood` (bright chord), `revealCaught` (playful tension sting), `victory` (short celebratory arpeggio).
- **iOS Safari & WhatsApp Safety:**
  - Resume/unlock `AudioContext` inside the user's first gesture ("Join Room" / "Create Room").
  - Keep Safari's default `ambient` audio behavior — NEVER force `playback` session mode or use silent-audio `NoSleep.js` hacks that interrupt WhatsApp audio.
  - Provide a persistent **1-tap Mute/Sound toggle** in the top header (saved in `localStorage`).
- **Haptics:** Trigger light Android vibrations via `navigator.vibrate?.([15])` on card peeks and `navigator.vibrate?.([25, 40, 25])` on turn starts; cleanly no-op on unsupported browsers (iOS Safari).

---

## 5. Intellectual Property & Original Content Hygiene

- **Protected (NEVER Copy):** Commercial game titles (_UNO_, _Codenames_, _Wavelength_, _Avalon_, _Secret Hitler_, _Coup_, _The Chameleon_, _Insider_, _Ito_, _Skull_), logos, card artwork, rulebook wording, and publisher word/prompt decks.
- **Unprotected (Safe to Adapt & Remix):** Underlying game mechanics, voting math, turn structures, and hidden-role deduction systems.
- **Original Naming Registry:**
  - Game 1: **Odd Wool** (Blacksheep + Chameleon + Undercover Hybrid)
  - Game 2: **Hidden Mole** (20-Questions + Traitor)
  - Game 3: **Zero to Hundred** (Hidden-Number Scale Co-op)
  - Game 4: **Crownfall** (5-Mission Hidden-Role Deduction)
  - Game 5A/5B: **Mind Dial** (Spectrum Scale) / **Bluff Stack** (Tile-Flipping Auction)
  - Game 6+: **Dawn Patrol** (10-Min Role Swap) / **Court of Lies** (Bluff & Challenge) / **Shadow Senate** (Re-themed Policy Deduction)
- **Original Word & Prompt Packs:** Author 100% original decks tailored to Indian + global friend groups across Bollywood, Music & Mehfil, Campus & JMI '23, Delhi to Patna, Street Food, Shaadi Season, Desi Life, Code, Fly & MBA, Office Life, Cities & Travel, Cricket, and Pop Culture & Tech, plus a **Custom Inside-Joke Pack** paste box per room.

---

## 6. Phased Execution Plan & Live Progress Tracker

---

### PHASE 0 — Monorepo, Copilot Harness & $0 Deployment Pipeline

**Goal:** Establish a strict, fast TypeScript workspace deploying for $0 to Cloudflare Workers, with Copilot-verifiable CI and deployment checks.

- **0.1 Plan & Config**

  - [X] Confirm pnpm workspace structure (`apps/web`, `apps/server`, `packages/core`, `packages/ui`, `packages/games/*`).
  - [X] Create path-scoped Copilot instruction files (`.github/instructions/engine.instructions.md`, `ui-motion.instructions.md`, `review.instructions.md`) and custom agents (`.github/agents/planner.agent.md`, `reviewer.agent.md`).
  - [X] Configure `.vscode/mcp.json` with `@playwright/mcp@latest`.
- **0.2 Implement**

  - [X] Initialize root `package.json`, strict `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint + Prettier.
  - [X] Set root `package.json` engines to Node `>=24.0.0 <25.0.0` and pnpm `>=10.0.0`, and set `engine-strict=true` in the root `.npmrc`.
  - [X] Configure `wrangler.jsonc` with `compatibility_date: "2026-02-24"` (or later), `compatibility_flags: ["nodejs_compat"]`, `durable_objects` binding (`RoomServer`), `migrations` (`new_sqlite_classes: ["RoomServer"]`), and static assets pointing to Vite build output.
  - [X] Configure `apps/web/vite.config.ts` with `@cloudflare/vite-plugin`, `@vitejs/plugin-react`, and `@tailwindcss/vite`.
  - [X] Implement minimal `RoomServer extends Server` (`partyserver`) with `static options = { hibernate: true }` and a `/api/health` + WebSocket ping-pong echo test.
  - [X] Run `npx wrangler types` to generate typed `Env` bindings.
  - [X] Create `.github/workflows/ci.yml` with `actions/setup-node` using `node-version-file: '.nvmrc'` and run `pnpm typecheck`, `pnpm lint`, `npx wrangler types --check`, and `pnpm test`.
- **0.3 Test & Review**

  - [X] Configure Vitest + `@cloudflare/vitest-plugin` and pass a smoke Durable Object test.
  - [X] Deploy to Cloudflare Workers Free tier (`npx wrangler deploy`) and verify HTTPS + WSS works on `*.workers.dev`.
- **0.4 Phase 0 Ship Gate**

  - [X] CI passes green on GitHub.
  - [X] Automated HTTPS health and WebSocket ping/pong smoke checks pass against the free deployment.

  - Optional external validation: two real phones (iOS + Android) connect to the live ping room. The maintainer reported this passed; it is not a progression requirement.

---

### PHASE 1 — Pocket Tabletop Design System, Characters, Sprites, Motion & Sound

**Goal:** Craft reusable visual, character, animation, and WhatsApp-safe audio primitives and verify behavior with automated browser, accessibility, and performance checks.

- **1.1 Plan & Design Tokens**

  - [X] Define Tailwind v4 `@theme` tokens (`packages/ui/src/theme.css`) for the dark felt lounge, ivory card surfaces, typography scale, spacing, and per-game accent variables.
  - [X] Select and pin one cohesive DiceBear avatar style + Phosphor Icons + Kenney CC0 tabletop sprites.
- **1.2 Implement (`packages/ui`)**

  - [X] Build `AvatarBadge` & `AvatarPicker` (DiceBear local SVG generation + randomize button + color ring).
  - [X] Build `PressToRevealCard` (hold-to-peek privacy reveal with spring lift, accessible fallback toggle for keyboard/a11y).
  - [X] Build `AvatarRing`, `PhaseBanner`, `SyncedCountdownBar`, `BottomActionBar`, `ToastBanner`, and `HostDrawer`.
  - [X] Build `MascotFrame` component structure supporting 5 reactive emotional states (`idle`, `peeking`, `thinking`, `sweating`, `victory`).
  - [X] Wrap app root in `<LazyMotion features={domAnimation}>` and `<MotionConfig reducedMotion="user">`.
  - [X] Build the tap-to-start **Opening** (`packages/ui/src/opening/`), played on every app open including `/r/ABCD` invite links: 5 SVG cards, 2 dice and a pawn float apart on the felt (CSS `transform` keyframes); a **"Deal Me In"** button (`48px+`, thumb zone) waits for a tap; the tap unlocks the shared `AudioContext` inside the gesture, plays a quiet procedural riffle-shuffle + wooden thud + warm chord, and the pieces glide from wherever they float into a fanned deck under the **Islamic Dessert** wordmark (~2s), then the overlay fades into the app. A second tap skips. Mute and reduced motion keep the tap gate but show the finished frame with no motion or sound; the room socket connects behind the overlay. Visual twin for every sound; `navigator.vibrate?.([15])` on the thud.
  - [X] Build `SoundEngine.ts` (procedural Web Audio API / ZzFX synthesizer with 8 presets, first-gesture unlock, `localStorage` mute toggle, Android `navigator.vibrate` wrapper).
  - [X] Create interactive `/dev/kit` showcase route in `apps/web` demonstrating every component, animation state, and sound cue.
- **1.3 Review & Test**

  - [X] Run the Copilot review checklist and automated browser checks: only `transform`/`opacity` animations, `48px+` touch targets, WCAG AA contrast, and no horizontal overflow at `375x667`.
  - [X] Add unit tests for `SoundEngine` (safe no-op when muted or unsupported) and `SyncedCountdownBar`.
- **1.4 Phase 1 Ship Gate**

  - [X] Build and automated tests pass, including keyboard/reduced-motion/muted flows, accessibility checks, and mobile-viewport browser coverage.
  - [X] Copilot review confirms the Section 7 checklist passes; record any limits of browser-based performance/device emulation.

  - Optional external validation: check `/dev/kit` on physical iOS and Android devices during a WhatsApp call.

---

### PHASE 2 — Shared Multiplayer Room Shell & Mobile Survival Layer

**Goal:** Build a rock-solid, game-agnostic multiplayer room platform that survives iOS screen locks, Android tab switches, and WhatsApp calls.

- **2.1 Plan**

  - [X] Define shared Zod client/server message schemas in `packages/core/src/protocol.ts` (`JOIN_ROOM`, `RECLAIM_SEAT`, `PING`, `PONG`, `SYNC_REQUEST`, `SET_READY`, `UPDATE_PROFILE`, `SELECT_GAME`, `UPDATE_CONFIG`, `START_GAME`, `GAME_ACTION`, `HOST_COMMAND`, `LEAVE_ROOM`, `STATE_SNAPSHOT`, `ERROR`). Client messages are strict objects; server messages strip unknown keys so cached clients survive additive deploys.
  - [X] Define `GameModule` plugin registry (`packages/core/src/registry.ts`), plus the pure room reducer (`packages/core/src/room.ts`) that the Durable Object only adapts.
- **2.2 Implement (`apps/server` + `apps/web`)**

  - [X] Implement `RoomServer` (`PartyServer` SQLite Durable Object):
    - 4-letter room creation (Web Crypto, excluding `I/O/L`), player seat registry, `sessionToken` validation, SQLite snapshot persistence on every state transition.
    - Per-socket state projection loop (`projectStateForPlayer`) — NEVER broadcast unprojected state.
    - Automatic host migration if current host stays disconnected beyond grace window (45s).
    - Host Escape Hatch commands (`FORCE_NEXT_PHASE`, `KICK_PLAYER`, `RESET_TO_LOBBY`, `SWITCH_GAME`, plus `TRANSFER_HOST` and `PLAY_AGAIN`).
    - Automatic stale-room cleanup via Durable Object Alarm (`deleteAll()`): 30 min after every player is offline or all seats leave, or 6 h without activity. Up to 12 seats.
  - [X] Implement the room client (`apps/web/src/room/client.ts` `RoomClient` + `useRoom` hook over `PartySocket`):
    - `localStorage` seat persistence (`playerId`, `sessionToken`; profile stored separately; seats pruned after 7 days).
    - 25-second `PING`/`PONG` heartbeat with forced reconnect after 3 missed pongs.
    - `document.visibilitychange` + `online` + `pageshow` listener sending `SYNC_REQUEST` immediately, with a 4 s watchdog that reconnects a frozen socket.
    - Defensive `useWakeLock` hook (`try/catch`, re-acquire on `visibilitychange`).
  - [X] Build Landing Screen (`Create Room` / `Join 4-Letter Code`) and shared **Lobby Lounge UI** (one-tap WhatsApp invite link, local DiceBear avatar shuffle, player readiness ring, game selector carousel, Host Drawer).
- **2.3 Review & Test**

  - [X] Copilot review for race conditions, duplicate sockets per player, session hijacking, and memory leaks.
  - [X] Write Vitest + `@cloudflare/vitest-plugin` tests covering: seat reclaim, host migration, duplicate connections, invalid Zod payloads, and `evictDurableObject` SQLite hibernation recovery. (core 39, Workers runtime 15, `RoomClient` 18.)
  - [X] Add multi-context browser tests for visibility/reconnect behavior and simulated offline/reconnect transitions. (`e2e/room.spec.ts`, `e2e/layout.spec.ts`: create/join/ready, reload reclaim, leave acknowledgement/retry, kick + rejoin, host transfer, second-tab takeover, offline/online + `visibilitychange` resync, unknown room, token-free frames, 12-seat lobby and Landing at `375x667` and `390x844`; contexts and bot sockets close after each test.)
- **2.4 Phase 2 Ship Gate**

  - [X] All server + client tests pass in CI.
  - [X] Copilot review confirms session-token checks, idempotent reclaim, per-socket state projection, and Section 7 compliance.

  - Optional external validation: **5-Phone Chaos Test** with screen locks, app switching, and network loss. It can reveal real-device behavior that browser simulation cannot guarantee.

---

### PHASE 3 — GAME 1: Odd Wool (Blacksheep / Secret-Word Imposter Hybrid)

**New Platform Primitive:** Simultaneous secret role/word distribution, timed voting with tie-breaks, and caught-imposter final-word steal.

#### Phase 3A — Blueprint, Pure Engine & Original Word Packs (Zero UI)

- [X] **Plan:** Document FSM (`LOBBY -> ROLE_PEEK -> CLUE_ROUND -> DISCUSSION_VOTE -> TIE_BREAK -> IMPOSTER_STEAL -> ROUND_RESULT`) and exact rules for all 3 modes:
  1. **16-Word Grid** (_Chameleon-style:_ 4x4 topic grid visible to all; Flock knows the secret coordinate, Black Sheep does not).
  2. **Close-Word Spy** (_Undercover-style:_ Flock gets Word A e.g. "Chai", Spy gets closely related Word B e.g. "Filter Coffee" — neither knows for sure who has the odd word).
  3. **Blind Sheep** (_Classic Blacksheep / Mr. White:_ Flock gets secret word + category; Black Sheep gets blank card).
- [X] **Auto-Scaling Rules:** 3–6 players = 1 imposter default; 7–10+ players = host toggle for 2 imposters (or 1 Close-Word Spy + 1 Blind Sheep).
- [X] **Curate Original Content (`packages/games/odd-wool/data/`):**
  - [X] 504 original Indian & global word sets across 12 curated categories: 96 grids × 16 words and 408 close-word pairs (Bollywood, Music & Mehfil, Campus & JMI '23, Delhi to Patna, Street Food, Shaadi Season, Desi Life, Code, Fly & MBA, Office Life, Cities & Travel, Cricket, Pop Culture & Tech).
  - [X] Support custom inside-joke pack paste input per room.
- [X] **Implement Engine (`packages/games/odd-wool/`):** Pure `GameModule` implementation, Web Crypto shuffling, idempotent voting, tie-break handling, caught-imposter final guess steal, score tracking across rounds.
- [X] **Security & Unit Tests (Vitest):**
  - [X] Test all 3 modes at 3, 5, 7, and 10 players.
  - [X] Test tied votes, host force-advance, duplicate vote taps, and caught-imposter correct vs. wrong final guess.
  - [X] **Mandatory Zero-Leak Privacy Test:** Assert serialized `projectStateForPlayer(state, blackSheepId)` NEVER contains the secret word or coordinate in Grid/Blind modes, and never leaks who else is Flock vs. Spy.
- [X] Copilot review of engine and tests passed.

#### Phase 3B — UI, Characters, Mascot, Animations & Audio

- [X] Create custom SVG role emblems (_Flock Member_, _Black Sheep_, and neutral Close-Word role) and a reactive **Black Sheep SVG Mascot** with `idle`, `peeking`, `sweating`, `caught`, and `victory` states. During clues, the current speaker takes the spotlight instead.
- [X] Build portrait mobile screens (`100dvh`, zero unintended page scroll):
  - [X] Mode & pack selector inside Lobby settings.
  - [X] `PressToRevealCard` showing secret word / coordinate / blank imposter card + first-clue badge.
  - [X] Crisp 4x4 tap-to-inspect topic grid (for _16-Word Grid_ mode).
  - [X] One-tap avatar voting screen with live vote count (choices hidden until all lock in).
  - [X] Sequential vote-reveal animation (`motion/react` + `voteLock` / `revealCaught` SFX).
  - [X] High-tension **Black Sheep Final Word Steal** spotlight with a server-synced countdown.
  - [X] Round summary + scoreboard + one-tap **Play Again / Switch Mode**.
- [X] Copilot mobile UX and performance review passed.
- [X] Integrate the original **Midnight Flock** identity: moonlit pasture backdrop, 8-state expressive sheep mascot, privacy-safe role cards, launch splash, lobby artwork, and distinct caught/escaped reveal layers. All runtime art remains lazy-loaded and reduced-motion safe.

#### Phase 3C — Automated E2E & Real-Device WhatsApp Playtesting

- [X] Write Playwright E2E test (`e2e/odd-wool.spec.ts`) spinning up **5 isolated mobile contexts (`390x844`)**, playing a full round of each mode, asserting private role/word projections in DOM/network frames, and verifying "Play Again". Add 375x667 overflow and touch-target coverage through the full round.
- [X] Deploy Game 1 to Cloudflare Workers Free tier.

- Optional external validation: play sessions with friends across physical iOS/Android devices and WhatsApp calls; log any feedback separately.

#### Phase 3D — Polish Sprint & Game 1 Ship Gate

- [X] Resolve all blocking defects found by automated tests and Copilot review; document known limitations or non-blocking polish work.
- [X] **COPILOT SHIP GATE:** Privacy tests, full-round multi-context E2E for all modes, required CI checks, and Copilot review pass. **DO NOT START PHASE 4 UNTIL CHECKED.**

- Optional external validation: confirm call quality, physical-device behavior, and subjective polish with players.

#### Phase 3 maintenance: WhatsApp clue handoff

- [X] Keep the last player's private card open until they release it or the existing peek timer expires. During clues, show the speaker and who's next, offer a private re-peek, and keep **Pass the clue** in the speaker's thumb zone.
- [X] Prompt players to make their case on the call before voting without imposing a wait. Spotlight the verdict and words; keep the vote breakdown and scores one tap away.
- [X] **Playtest follow-up:** Maintainer completed a five-player Close Words round on WhatsApp and reported the group loved it; clue handoff and pacing were successful enough to proceed. Keep Phase 4 paused until the polish integration is verified.

---

### PHASE 4 — GAME 2: Hidden Mole (Insider — 20 Questions + Traitor)

**New Platform Primitive:** Server-synced **Flip Timer** (5-minute guess countdown that flips to elapsed time on word solve) + per-player question tracker.

- [X] **Plan:** Spec FSM (`ROLE_PEEK -> QUESTION_PHASE -> WORD_SOLVED_FLIP -> ACCUSATION_VOTE -> RESULT`), roles (1 Master, 1 Mole, `N-2` Citizens; optional _Accomplice/Follower_ toggle at 6+ players), and "Everyone Loses" timeout rule.
- [X] **Implement Engine + Tests (`packages/games/hidden-mole/`):**

  - [X] Server-authoritative timer flip math (`discussionDurationMs = elapsedGuessMs`).
  - [X] 320 original Indian & global secret nouns/concepts.
  - [X] Vitest suite: timeout loss, exact flip math, game-sequence-stale action protection, guesser tie-breaking, Follower scaling, **Zero-Leak Privacy Tests** (Citizens never receive secret word or Mole ID; Master sees word but NOT Mole ID).
- [X] **Implement UI, Sprites & Audio:**

  - [X] Custom Master / Mole / Follower / Citizen SVG badges + reactive Mole mascot.
  - [X] Animated flipping sandglass/ring timer (`SyncedFlipTimer`) + Master quick-tap `Yes` / `No` / `Unsure` / `Word Guessed!` buttons with answer chips and independent per-player question counters.
  - [X] Subtle heartbeat SFX during final 15 seconds + mute-safe pulsing screen rim.
- [X] **Review, E2E & Ship Gate:**

  - [X] Copilot review + 5-context Playwright E2E pass at 390×844 and 375×667, plus 10-player internal-overflow coverage.
  - [X] **COPILOT SHIP GATE:** Timer, privacy, required CI, and E2E checks pass with no blocking review findings. **DO NOT START PHASE 5 UNTIL CHECKED.**

  - Optional external validation: WhatsApp-call play sessions and polish feedback.

---

### PHASE 5 — GAME 3: Zero to Hundred (Ito — Hidden-Number Cooperative Scale)

**New Platform Primitive:** Shared **Tap-to-Slot Consensus Ordering Board** (`motion/react` `layoutId` swaps — far more reliable on phones than raw drag-and-drop).

- [ ] **Plan:** Spec FSM (`THEME_SELECT -> NUMBER_PEEK -> DISCUSSION_ORDER -> DOMINO_REVEAL -> ROUND_RESULT`), unique secret numbers `1–100` (Web Crypto dealt), lives/streak tracker, scaling cleanly from 2 to 10+ players.
- [ ] **Implement Engine + Tests (`packages/games/zero-to-hundred/`):**

  - [ ] 150+ funny, debate-sparking Indian & global scale prompts (e.g., "Things you'd fight a bear over", "Excuses for being late to a wedding", "Street foods by chaos level").
  - [ ] Server consensus order array + idempotent slot swaps + ascending-order validation.
  - [ ] Vitest suite including **Zero-Leak Privacy Tests** (no player receives another player's secret number before `DOMINO_REVEAL`).
- [ ] **Implement UI, Sprites & Audio:**

  - [ ] Tactile numbered card backs + `PressToRevealCard` with color-coded 1–100 gauge bar.
  - [ ] Tap-to-Slot consensus board with smooth `layoutId` spring swaps.
  - [ ] Theatrical left-to-right **Domino Flip Reveal** with ascending Web Audio musical pitch per valid card and comedic buzzer on out-of-order collision.
- [ ] **Review, E2E & Ship Gate:**

  - [ ] Copilot review + 5-context Playwright E2E test pass.
  - [ ] **COPILOT SHIP GATE:** Order FSM, privacy, required CI, and E2E checks pass with no blocking review findings. **DO NOT START PHASE 6 UNTIL CHECKED.**

  - Optional external validation: WhatsApp-call play sessions and polish feedback.

---

### PHASE 6 — GAME 4: Crownfall (The Resistance: Avalon — Hidden-Role Deduction)

**New Platform Primitive:** Multi-round Quest FSM + compact mobile **Vote History Matrix** + automated 5–10 player role/vision engine (eliminating eyes-closed scripts).

- [ ] **Plan & Exact Scaling Rules (Encode Strictly):**

  - [ ] Player-count table:
    - `5p`: 3 Good / 2 Evil | Missions `2-3-2-3-3` | Default Roles: **Seer (Merlin), Watcher (Percival), 1 Guardian vs. Deceiver (Morgana), Assassin** _(skip Hidden Lord/Mordred at 5p so Seer isn't crippled)_.
    - `6p`: 4 Good / 2 Evil | Missions `2-3-4-3-4`.
    - `7p`: 4 Good / 3 Evil | Missions `2-3-3-4*-4` (`*` = **Mission 4 requires 2 Fails**); unlock Rogue (Oberon) + Optional Oracle Token (Lady of the Lake).
    - `8p`: 5 Good / 3 Evil | Missions `3-4-4-5*-5`; unlock Hidden Lord (Mordred).
    - `9p`: 6 Good / 3 Evil | Missions `3-4-4-5*-5`.
    - `10p`: 6 Good / 4 Evil | Missions `3-4-4-5*-5`.
  - [ ] Core Rules: Tied team vote = Rejected; **5 consecutive rejected proposals = instant Evil victory**; Good players can ONLY submit Success (enforced server-side); after 3 Good successes, Evil gets 1 **Assassination Guess** on the Seer.
- [ ] **Implement Engine + Tests (`packages/games/crownfall/`):**

  - [ ] Automated role-vision projection (Seer sees Evil except Hidden Lord; Watcher sees Seer + Deceiver without distinguishing; Evil sees Evil except Rogue).
  - [ ] Comprehensive Vitest suite testing every count from 5p to 10p, 2-Fail Mission 4 rule, 5-rejection loss, Good-cannot-Fail enforcement, and **Zero-Leak Privacy Tests** for every role combination.
- [ ] **Implement UI, Sprites & Audio:**

  - [ ] Original medieval/noir SVG Role Crests + private role-vision card.
  - [ ] Ultra-scannable slide-up **Vote History Matrix** drawer (who proposed, who went, who approved/rejected per round).
  - [ ] Theatrical **Quest Card Shuffle & Flip** reveal animation (shuffled server-side via Web Crypto before reveal so submission order never leaks who failed).
- [ ] **Review, E2E & Ship Gate:**

  - [ ] Copilot review + 5-player & 7-player Playwright E2E tests pass.
  - [ ] **COPILOT SHIP GATE:** 5–10-player matrix, privacy, required CI, and E2E checks pass with no blocking review findings. **DO NOT START PHASE 7 UNTIL CHECKED.**

  - Optional external validation: WhatsApp-call play sessions and polish feedback.

---

### PHASE 7 — GAME 5: Mind Dial (Wavelength) &/or Bluff Stack (Skull)

**New Platform Primitive:** Interactive SVG touch rotary dial (_Mind Dial_) and/or hidden disc stack + escalating auction (_Bluff Stack_).

- [ ] **Option 5A — Mind Dial (Wavelength):**

  - [ ] **5-Player Parity Fix:** Default to **Cooperative Mode** at <=5 players (1 Psychic + 4 Guessers debating one shared dial); automatically unlock **Team vs. Team Mode** at 6+ players.
  - [ ] Curate 200+ original spectrum pairs (Indian + global concepts).
  - [ ] Build smooth SVG semicircular touch dial (`useMotionValue` + `useSpring`) with dramatic shutter-open bullseye reveal (2/3/4-point wedges) + Privacy Tests (target angle hidden from Guessers until locked).
- [ ] **Option 5B — Bluff Stack (Skull):**

  - [ ] Pure FSM for 3–8 players: 3 Flowers + 1 Skull per player; place disc or open auction bid; Challenger flips ALL own discs first, then chooses opponents' top discs one by one; hitting a Skull loses 1 disc (random if opponent's skull, player's choice if own skull); win 2 challenges or be last standing.
  - [ ] Tactile stacked coaster sprites with wooden thud SFX and nail-biting tap-to-flip reveals.
- [ ] **Review, E2E & Ship Gate:**

  - [ ] Copilot review + 5-context Playwright E2E test pass.
  - [ ] **COPILOT SHIP GATE:** Dial/auction FSM, privacy, required CI, and E2E checks pass with no blocking review findings.

  - Optional external validation: WhatsApp-call play sessions and polish feedback.

---

### PHASE 8 — GAME 6+ (Advanced Engines — Only After Shared Platform Is Battle-Tested)

Build sequentially using the same Plan -> Engine + Privacy Tests -> UI/Motion/Audio -> E2E -> Copilot Review -> Ship Gate process. Optional external playtesting may follow each automated gate:

- [ ] **Dawn Patrol (One Night Ultimate Werewolf):**
  - [ ] Ordered Night Action Queue (`Werewolves -> Seer -> Robber -> Troublemaker -> Drunk -> Insomniac`, skipping Doppelgänger in v1) + 3 center cards + simultaneous 1-vote reveal (ties kill all tied; 1 vote each kills nobody).
- [ ] **Court of Lies (Coup + 7–10p Scaling):**
  - [ ] Deterministic real-time Challenge/Block interrupt stack with visible countdown rings and "All Pass" fast-forward.
  - [ ] Exact deck scaling: 15 cards (3x5 roles) for 3–6p, 20 cards (4x5) for 7–8p, 25 cards (5x5) for 9–10p; mandatory Coup at 10+ coins.
- [ ] **Shadow Senate (Re-themed Policy Deduction — Original Theme Only):**
  - [ ] 17-card biased policy deck (6 Reform / 11 Shadow); 5–6p (Secret Leader sees ally, 3rd Policy Peek, 4th/5th Exec+Veto), 7–8p (Leader blind, 2nd Investigate, 3rd Special Election), 9–10p (Leader blind, 1st & 2nd Investigate).

---

## 7. Copilot Pre-PR Verification & Review Checklist

Copilot runs the applicable checks and reviews every change against this list before marking a task or Ship Gate complete. Record exact commands and results in the Session Log. Independent human or Copilot review may be requested later, but is not a prerequisite to merge or progress.

- [X] **No Secret Leaks:** No unprojected `fullState` ever crosses the WebSocket; automated privacy tests verify unauthorized client payloads.
- [X] **No Race Conditions:** Duplicate clicks, out-of-phase events, and stale reconnects are rejected or handled idempotently; cover relevant cases with tests.
- [X] **Mobile Ergonomics:** Browser tests cover `375x667`; no unintended overflow; `48px+` thumb-zone buttons; safe-area insets respected.
- [X] **Animation & Audio Craft:** Only `transform`/`opacity` animated; `reducedMotion="user"` active; playable on mute; no unnecessary audio asset bloat.
- [X] **$0 & Portability Hygiene:** No paid/card-gated services added; zero Cloudflare imports inside `packages/games/*`; `wrangler types --check` clean when applicable; Web Crypto used instead of `Math.random()`.
- [X] **Tests & Build:** Relevant unit/integration/browser tests, typecheck, lint, and build pass; failures or unavailable checks are reported explicitly and not counted as passing.
- [X] **Copilot Review:** Inspect the complete task diff for regressions, missed edge cases, and invariant violations; resolve blocking findings before checking off work.
- [X] **Blueprint Updated:** Relevant progress checkboxes and Session Log entry updated in `MASTER_BLUEPRINT.md`.

---

## 8. Architecture Decision Log (ADR)

| Date       | Decision                                                                                                                                              | Rationale                                                                                                                                                                       |
| :--------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-19 | Selected **Cloudflare Workers + `partyserver` + SQLite Durable Objects** ($0 Free Tier)                                                       | No credit card required, zero cold-start sleep, WebSocket hibernation, embedded SQLite, replaces retired hosted PartyKit.                                                       |
| 2026-12-19 | Selected **MacBook + `cloudflared` Quick Tunnel** for mid-sprint playtests                                                                    | Instant HTTPS/WSS testing on real friends' phones during WhatsApp calls without 24/7 home-server maintenance.                                                                   |
| 2026-12-19 | Sequenced roadmap: **Odd Wool -> Hidden Mole -> Zero to Hundred -> Crownfall -> Mind Dial / Bluff Stack -> Advanced**                           | Maximizes 5-player WhatsApp voice-call joy while stacking one new reusable multiplayer primitive per game.                                                                      |
| 2026-12-19 | Mandated **Pure TypeScript `GameModule` + Per-Socket Projection**                                                                             | Guarantees zero secret leaks, deterministic Vitest testing, and instant portability away from Cloudflare if ever needed.                                                        |
| 2026-12-19 | Pinned **`@cloudflare/vite-plugin` 1.x** (1.72.3) instead of 2.x                                                                              | 2.x stops reading `wrangler.jsonc` and requires `cloudflare.config.ts`; 1.x keeps one `wrangler.jsonc` shared by Vite, Vitest, `wrangler types`, and deploy.            |
| 2026-12-19 | Pinned **TypeScript 6.0.x** instead of 7.x                                                                                                      | `typescript-eslint` 8.76 supports TypeScript `<6.1.0`; revisit when it supports 7.x.                                                                                        |
| 2026-12-19 | Room logic is a **pure reducer** in `packages/core/src/room.ts`; `RoomServer` only loads, reduces, persists, and sends per-seat projections | Every race (duplicate taps, reclaim, kick, host grace, deadlines) is unit-testable without Workers; the Durable Object stays a thin adapter.                                    |
| 2026-12-19 | Clients generate `playerId` + `sessionToken` with `crypto.randomUUID()` and persist them before the first `JOIN_ROOM`                         | A reload mid-join reuses the same credentials, so a seat is never duplicated; tokens never appear in any snapshot (tested in core, server, and E2E).                            |
| 2026-12-19 | Room state is one synchronous `ctx.storage.kv` value; socket identity is a server-issued `sid` in hibernation-safe connection state               | No `await` between load and write, so events cannot interleave; the client-supplied `connection.id` is never trusted.                                                       |
| 2026-12-19 | Raw `"ping"` heartbeats use `setWebSocketAutoResponse`; JSON `PING` is answered by the object with server time                                  | Heartbeats do not wake a hibernated object or bill duration; JSON pings give the clock offset used for timers.                                                                  |
| 2026-12-19 | Unknown-room sockets close on their first frame (fallback 1 s), not inside `onConnect`                                                              | Behind the local Vite/miniflare proxy a close sent before the client speaks arrived after ~10 s; the client always sends `PING` on open, so the close now lands in under 1 s. |
| 2026-12-19 | Game packages split `meta`/`protocol` (client-safe) from `engine` (server only); `apps/web` lazy-loads each game Stage                        | Keeps bundles small and engines out of the browser; the client Zod-parses each view and shows "Update needed" on a mismatch instead of crashing.                                |
| 2026-12-19 | Opening plays once per tab; a same-tab reload skips it (sessionStorage)                                                                               | iOS reloads mid-game should land straight back at the table; audio unlock moves to the first `pointerdown` anywhere.                                                          |
| 2026-12-19 | Added `eslint-plugin-react-hooks` 7.1.1 (`recommended-latest`) for `apps/web` and `packages/ui`                                               | Catches stale closures, effect state loops, and ref misuse that strict TypeScript cannot.                                                                                       |
| 2026-12-20 | Added a per-IP, SHA-256-fingerprinted **CreationLimiter SQLite Durable Object** for room creation                                                   | Preserves $0 hosting while bounding unauthenticated room creation; the limiter stores only a hash and bounded counter/window, never a raw IP.                                    |
| 2026-12-20 | Added Playwright WebKit coverage beside Chromium for critical iPhone flows                                                                         | The app’s highest-risk target is mobile Safari; CI now exercises iPhone-sized WebKit landing, reconnect, Odd Wool, and Hidden Mole paths.                                          |

---

## 9. Session Progress Log (Append After Every Copilot Session)

> **Format:** `YYYY-MM-DD | Phase X.Y | Completed: ... | Tests: ... | Next Step: ... | Blockers/Notes: ...`

- `2026-12-19` | `Setup` | Completed: Created `MASTER_BLUEPRINT.md` and `.github/copilot-instructions.md` single source of truth. | Tests: N/A | Next Step: Begin **Phase 0.1** (Plan pnpm monorepo, Copilot instruction/agent files, and Cloudflare Workers `wrangler.jsonc` scaffold). | Blockers/Notes: None.
- `2026-12-19` | `Phase 0.1–0.3` | Completed: pnpm workspace (`apps/web`, `apps/server`, `packages/core`, `packages/ui`, `packages/games/*`), Copilot path instructions + planner/reviewer agents + Playwright MCP, strict TS 6 / ESLint (no `any`, `Math.random` banned, pure-engine import guard) / Prettier, engines + `engine-strict`, `wrangler.jsonc` (SQLite DO `RoomServer`, assets SPA fallback), hibernating `RoomServer` ping/pong + presence with Zod validation, `/api/health`, generated `Env`, Vite + React 19 + Tailwind v4 ping page, CI workflow. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `wrangler types --check`, `pnpm test` (5 Workers-runtime smoke tests), `pnpm build`, `wrangler deploy --dry-run` all pass locally. | Next Step: Cloudflare login + `pnpm run deploy`, verify HTTPS/WSS on `mobile-web-party.<subdomain>.workers.dev`, confirm GitHub CI green. | Blockers/Notes: Needs free Cloudflare account. Deploy uses the Vite-generated `apps/web/dist/mobile_web_party/wrangler.json`.
- `2026-12-19` | `Phase 0.3–0.4` | Completed: registered `mercer-party` workers.dev subdomain, deployed to https://mobile-web-party.mercer-party.workers.dev (version `dbb4d589`), CI green on GitHub (`amanm16/mobile-web-party`, actions on Node 24 majors). | Tests: live `/api/health` 200, `/` and `/r/ABCD` 200 (SPA), `/api/nope` 404, WSS 2-socket presence, PING→PONG (~150 ms), invalid payload → `ERROR` without close. | Next Step: begin Phase 1.1. | Blockers/Notes: Redeploy with `pnpm run deploy` (uses existing Wrangler OAuth login).
- `2026-12-19` | `Phase 0.4` | Completed: recorded the maintainer's confirmation that the optional two-phone ping check passed; Phase 0 automated checks and free deployment checks are complete. | Tests: CI and live HTTP/WSS checks are recorded above; physical-device result is maintainer-reported. | Next Step: plan Phase 1. | Blockers/Notes: physical-device checks are optional and do not block progress.
- `2026-12-19` | `Phase 1` | Completed: shared UI kit, locally generated avatars, CC0 sprites, procedural sound, tap-to-start opening, and `/dev/kit`; reviewed against Section 7. No new game or socket state crosses the wire. | Tests: `pnpm typecheck && pnpm lint && pnpm test && pnpm format:check && pnpm build` passed (9 tests). Playwright verified opening keyboard/skip, mute persistence, reduced-motion invite entry and ping, card hold/keyboard, drawer Escape, sprites, and 48px controls without overflow at 375×667 and 390×844. Measured text contrast: 6.27:1 or better for the checked pairs. | Next Step: shared room platform (Phase 2). | Blockers/Notes: browser checks do not establish physical-device frame rate, vibration, or WhatsApp audio behavior. Phase 1 verified locally, not deployed.
- `2026-12-19` | `Blueprint process` | Completed: replaced blocking human ship gates with Copilot verification gates and optional external validation; updated progress criteria and the Copilot pre-PR checklist. | Tests: Documentation-only change; no test run required. | Next Step: start Phase 1.1 using the Copilot plan/implement/test/review workflow. | Blockers/Notes: optional real-device and independent reviews remain available on request.
- `2026-12-19` | `Phase 2 and Phase 3` | Completed: hardened leave/reconnect/unknown-room handling, registered and integrated Odd Wool with three modes, private role cards, scoring/replay, and custom pack settings; reviewed against Section 7. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (151 tests), `pnpm format:check`, `pnpm build`, `pnpm cf-typecheck`, and `pnpm exec playwright test --workers=1` (15 tests) pass. GitHub Actions [CI](https://github.com/amanm16/mobile-web-party/actions/runs/50494717305) passed on commit `66063c72`. Live smoke test verified health, stage asset, three-player WebSocket start at `peek`, and no session-token leakage. Deployed version `0f2de27d-09b9-4984-9114-c3089a031b25`. | Next Step: stop after Phase 3 as requested; Phase 4 is not started. | Blockers/Notes: physical-device WhatsApp playtesting is optional. Build warns that the main client chunk is 510.86 kB; Odd Wool is separately lazy-loaded (12.57 kB).
- `2026-12-19` | `Phase 3 maintenance` | Completed: Open Graph metadata and a 1200×630 WhatsApp share card built from CC0 DiceBear faces; "Pick your look" avatar sheet with four CC0 DiceBear styles (Blobs, Portraits, Sketches, Pixel), 12 ready-made faces per style, and lazy-loaded portrait collections. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (154 tests), `pnpm format:check`, `pnpm build`, and Playwright (avatar pick carries into the lobby at 375×667 and 390×844, no overflow, 48px targets). Main JS grew 5 kB; portrait styles load as separate chunks. | Deployment: `25641c9e-bb0e-423d-9c58-978a79397224`. Next Step: none; Phase 4 not started. | Notes: WhatsApp caches previews per URL; older shares keep the old preview.
- `2026-12-19` | `Phase 3 maintenance` | Completed: release-to-finish peek, speaker and next-up cues, private re-peek, thumb-zone clue handoff, talk-before-voting cue, and verdict-first results. Server rules, timers, and per-player projections are unchanged. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (154), `pnpm format:check`, `pnpm build`, and `pnpm exec playwright test --workers=1` (17). Browser coverage includes all three modes, last-player hold, private re-peek after reload, keyboard dismissal, and mobile layout. | Deployment: `b1812e69-6fa0-44d3-ab8b-f19caae8c942`. Verified live health, home and invite HTML, and the updated Odd Wool client bundle. | Next Step: play one five-player Close Words round on a real WhatsApp call; Phase 4 remains paused.
- `2026-12-19` | `Phase 3 maintenance` | Completed: integrated Antigravity's caught reveal (sheep jolt, spotlight ring, spark burst, resting halo; `transform`/`opacity` only, once, static halo under reduced motion) and switched the share card to `/share-card-v3.jpg` (CC0 Open Peeps, 76 kB). Made the asset recipe portable (`RSVG_CONVERT` / `CHROME_BIN` or PATH). Committed the asset handoff with credits under `docs/asset-handoff/`. Micah avatars not adopted (CC BY credit needed; current four CC0 styles kept). | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (154), `pnpm format:check`, `pnpm build`, and Playwright (17), including a caught outcome at 375×667 with full and reduced motion, verdict in view, no overflow, 48px targets. | Deployment: `f20d79d2-790f-412a-8bd2-d245f327b3a7`; live health and `og:image` verified. | Next Step: five-player Close Words round on a real WhatsApp call; Phase 4 remains paused. | Notes: links shared before this keep the cached v2 preview.
- `2026-12-19` | `Phase 3 maintenance` | Completed: game-table home and invite join screens. Avatar sits at a felt table with a fanned card hand (tap to change), centered nameplate name field, Islamic Dessert wordmark, "Tonight's game" Odd Wool tile, four-tile room code entry, and a raised gold "Create a room" button. Card bob is `transform`-only and `motion-safe`. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (154), and Playwright (17) incl. home and join with no overflow and 48px targets at 375×667 and 390×844. | Next Step: five-player Close Words round on a real WhatsApp call; Phase 4 remains paused.
- `2026-12-19` | `Phase 3 maintenance` | Completed: weighted Black Sheep selection using the last ten rounds, preserving private history across games in the same room while keeping repeats possible. New rooms start fresh. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (157), `pnpm build`, and Playwright (17). | Deployment: `e086ec21-9811-4e5b-985b-5e317e626f57`. Odd Wool state version bumped; existing active games reset on deployment.
- `2026-12-20` | `Phase 3 maintenance` | Completed: one-shot clue-speaker shine with a static reduced-motion highlight, plus procedural turn, screen, and interaction sounds with mute support. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (157), `pnpm format:check`, `pnpm build`, and Playwright (18), including turn changes, reduced motion, and muted audio. | Deployment: `ba184c25-8e0a-481f-82fb-42db5829098e`; live health and updated client asset verified. | Notes: Real-phone audio during a WhatsApp call remains unverified.
- `2026-12-20` | `Hunch rename` | Completed: renamed the GitHub repository to `Amanmalik444/hunch`, updated `origin` and safe local branding, retained `@mwp/*`, existing share art, and production Worker/DO names and route. | Tests: `pnpm typecheck`, `pnpm lint`, `pnpm test` (157), `pnpm format:check`, `pnpm build`, and Playwright (18); GitHub redirect and live health verified. | Next Step: close VS Code before the maintainer moves the local folder; see `docs/HANDOFF_STATE.md`. | Notes: Hunch metadata has not been deployed.
- `2026-12-20` | `Phase 3 maintenance` | Completed: fixed guest Odd Wool settings showing zero custom-pack counts by using the public summary while keeping custom words private; added a Playwright regression. | Tests: Node `v24.24.0`, pnpm `10.34.10`; `pnpm typecheck`, `pnpm lint`, `pnpm test` (157), `pnpm build`, Playwright (19), and changed-file Prettier check passed. Full `pnpm format:check` flags the pre-existing formatting of `.mcp.json` and `.vscode/mcp.json`; left untouched. | Next Step: five-player Close Words WhatsApp playtest; Phase 4 remains paused. | Notes: the build retains the existing >500 kB main client chunk warning; physical-device playtesting remains unverified.
- `2026-12-20` | `Phase 3 content maintenance` | Completed: expanded Odd Wool to 12 categories (96 grids, 1,536 grid words, 408 close pairs, 504 total sets), added the four validated packs, curated all eight existing packs, added bounded 24-item room-session content avoidance with legacy history parsing, checked the 12-pack selector at both mobile sizes, and fixed the guest custom-pack false validation warning. | Tests: Node `v24.24.0`, pnpm `10.34.10`; Odd Wool tests (75), `pnpm typecheck`, `pnpm lint`, full `pnpm test` (160), `pnpm build`, Playwright (20), and changed-file Prettier check passed. | Next Step: five-player Close Words WhatsApp playtest; Phase 4 remains paused. | Notes: existing grid IDs and persisted game-state shape are preserved; no deploy performed. Build retains the >500 kB main client chunk warning.
- `2026-12-20` | `Phase 3 visual maintenance` | Completed: integrated Antigravity's original Midnight Flock identity across launch, lobby, background, role-card, 8 mascot poses, caught, and escaped states; added room-scoped splash persistence and full/reduced-motion mobile E2E coverage while preserving privacy and 48px thumb-zone controls. Marked the maintainer-reported WhatsApp playtest complete. | Tests: Node `v24.24.0`, pnpm `10.34.10`; Odd Wool (75), `pnpm typecheck`, `pnpm lint`, full `pnpm test` (160), `pnpm build`, Playwright (20), `pnpm format:check`, SVG safety scan, and `git diff --check` passed. | Next Step: begin Phase 4 only after explicit approval. | Notes: runtime art adds 4.6 kB for the lobby tile and 59.8 kB to the lazy-loaded Odd Wool stage; no production deployment performed and Phase 4 remains untouched.
- `2026-12-20` | `Phase 3 deployment` | Deployed the completed Hunch branding, 12-pack Odd Wool content, repeat-avoidance, Midnight Flock identity, and privacy UX to the unchanged `mobile-web-party` Worker and RoomServer binding. | Verification: live `/api/health` 200, new lobby SVG 200, and a three-player WSS room reached `1:peek`; projected payloads exposed the secret only to Flock and no top-level secret fields. | Deployment: Worker version `05fe14b5-f2d5-4ab5-a97e-07df13fc149b` at https://mobile-web-party.mercer-party.workers.dev. | Next Step: begin Phase 4 only after explicit approval.
- `2026-12-20` | `Phase 4` | Completed: Hidden Mole pure engine with 320-entry mixed Desi/global deck, 4–10 players, 6+ optional Follower, exact five-minute guess-to-discussion flip, game-sequence-stale-action protection, zero-leak projection, player-removal/reconnect safety, shared flip timer, mobile role/question/vote/result UI, original crimson-dossier role art, and 15-second muted-safe heartbeat. | Tests: Node `v24.24.0`, pnpm `10.34.10`; Hidden Mole 28, workspace 191, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm cf-typecheck`, Playwright 23, and `git diff --check` passed. E2E covers 5-player 390×844 and 375×667 plus 10-player 375×667 internal fit. | Deployment: version `6cb5238a-96bb-4329-a190-45c4e80e3e06`; live four-player WSS role projection reached `question_phase`, only Master/Mole received the secret, and stale sequence 0 was ignored. | Next Step: pause before Phase 5; external WhatsApp playtesting is optional.
- `2026-12-20` | `Landing UX maintenance` | Completed: identity-first landing flow, explicit face confirmation marker, room-code card moved above the lineup, fixed-height vertical list for 2 live + 7 upcoming games, active-room rejoin dialog, and 30-minute close window when every player is offline or all seats leave. Fixed legacy-profile bypass, delayed retained-seat reclaim until confirmation, refreshed the confirmed profile after reclaim, and hid invite actions while identity is incomplete. | Tests: Node `v24.24.0`, pnpm `10.34.10`; `pnpm typecheck`, `pnpm lint`, 194 unit/integration tests, `pnpm format:check`, `pnpm build`, `pnpm cf-typecheck`, and all 27 Playwright tests passed at 375×667 and 390×844. | Deployment: version `d8de6876-a5f8-4a81-85ba-841443a73f65`; live status endpoint returned the correct code, host, player count, and connected count. | Notes: target-device scope is Safari on iPhone 15 Pro/16/17 and Chrome on Samsung S21 FE; Phase 5 remains untouched; main bundle retains the existing >500 kB warning.
- `2026-12-20` | `Phase 0–4 audit remediation` | Completed: bounded same-origin room creation with a 4 KB streaming body cap and a $0 SHA-256-per-IP SQLite DO limiter (6 per 10 minutes), expiry-before-reconnect enforcement, immediate Worker-level 4004 plus alarm fallback for unknown rooms, iPhone-sized WebKit CI coverage, 30-minute expiry test wording, and current handoff/version correction. | Tests: Node `v24.24.0`, pnpm `10.34.10`; 196 unit/integration tests, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm cf-typecheck`, 41 Playwright tests (27 Chromium + 14 WebKit), and `git diff --check` passed. | Deployment: version `35d31994-1380-4db6-9258-2b91749dbc4b`; live health 200, cross-origin create 403, valid create/status 201/200, and silent unknown room closed 4004 in 530 ms. | Notes: includes non-destructive Wrangler `v2` migration for `CreationLimiter`; Phase 5 remains untouched.
- `2026-12-20` | `Landing keyboard fix` | Fixed the landing name field remount after the first valid character by keeping the avatar/name controls in one stable React DOM path while only switching CSS layout. | Tests: Node `v24.24.0`, pnpm `10.34.10`; `pnpm typecheck`, `pnpm lint`, web 20 tests, build, and landing Playwright coverage passed in Chromium (11) plus iPhone WebKit (6), including active focus after the first letter. | Next Step: deploy. | Notes: Phase 5 remains untouched.
