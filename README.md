<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/hunch-hero-dark.svg?v=2">
  <source media="(prefers-color-scheme: light)" srcset="./assets/hunch-hero-light.svg?v=2">
  <img alt="Hunch - Multiplayer party game hub" src="./assets/hunch-hero-dark.svg?v=2" width="100%">
</picture>

<p align="center">
  <a href="https://mobile-web-party.mercer-party.workers.dev"><b>Play Live Demo</b></a> &nbsp;&middot;&nbsp;
  <a href="./MASTER_BLUEPRINT.md"><b>Architecture &amp; Blueprint</b></a> &nbsp;&middot;&nbsp;
  <a href="./e2e"><b>Playwright E2E Suite</b></a>
</p>

Mobile-first multiplayer party game hub for friends playing together on a voice call. No app install, no login wall: open a link, join a room, and play.

## Playable games

- **Odd Wool** (`packages/games/odd-wool`): social word-deduction game (imposter word hybrid)
- **Hidden Mole** (`packages/games/hidden-mole`): 20-questions deduction with a hidden traitor

## Why it is built this way

- **Server-authoritative rooms on the edge:** Cloudflare Workers and Durable Objects (`partyserver`) manage each room's lifecycle, timers, and reconnects without running a traditional database server.
- **Shared state and strict privacy:** game engines run as finite state machines inside workspace packages with Vitest privacy tests verifying secret roles and hidden words never leak to other players.
- **Mobile-first voice-call UX:** designed for 375px to 430px portrait screens as a crisp card, timer, and voting stage while discussion happens over voice chat.
- **End-to-end verification:** unit tests (Vitest), type checks, lint/format checks, and multi-player Playwright browser tests (`e2e/`).

## Tech stack

- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS 4, Motion, Phosphor Icons, PartySocket
- **Backend / Edge:** Cloudflare Workers, Durable Objects, PartyServer, Zod 4
- **Monorepo & Quality:** pnpm workspaces, ESLint 10, Prettier, Vitest 5, Playwright

## Repository layout

```text
apps/
  web/         React SPA/PWA client
  server/      Cloudflare Worker + Durable Object room server
packages/
  core/        Shared room protocols, types, and schemas
  ui/          Mobile-first tabletop UI kit
  games/
    odd-wool/      Odd Wool game engine and state machine
    hidden-mole/   Hidden Mole game engine and state machine
e2e/           Playwright multi-player, room, and layout specs
```

## Local development

Requires Node 24 (`.nvmrc`) and `pnpm` 10+.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Verification checks

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm format:check && pnpm build
pnpm exec playwright test
```

## Architecture and roadmap

See [MASTER_BLUEPRINT.md](./MASTER_BLUEPRINT.md) for the full design, phase gates, and upcoming games.
