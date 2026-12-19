---
applyTo: "packages/games/**,packages/core/**,apps/server/**"
---

# Engine & Server Rules

- Game engines in `packages/games/*` are pure TypeScript `GameModule` implementations (see `MASTER_BLUEPRINT.md` §3.4). No imports from `cloudflare:*`, `partyserver`, `partysocket`, DOM APIs, or `apps/*`.
- `initGame`, `applyAction`, `projectStateForPlayer`, and `isGameOver` are deterministic and side-effect free. Randomness comes only from the injected `CryptoRng`; time comes only from the `nowMs` argument.
- Never send unprojected state. The server iterates connections and sends `JSON.stringify(module.projectStateForPlayer(state, conn.playerId))` per socket. `this.broadcast(...)` with game state is forbidden.
- Every hidden-information game ships a Vitest zero-leak test asserting the serialized projection for an unauthorized player contains no secret word, coordinate, number, role, or imposter ID.
- Validate every inbound WebSocket payload with a Zod discriminated union and check it against the current FSM phase. Actions must be idempotent: duplicate taps must never double-advance a phase.
- Use Web Crypto (`crypto.randomUUID()`, `crypto.getRandomValues()`) for tokens, room codes, and shuffles. `Math.random()` is banned (lint-enforced).
- No module-level mutable state in Workers or Durable Objects; isolates are reused. Always `await` or `ctx.waitUntil()` async work.
- `RoomServer` keeps `static options = { hibernate: true }`. No tick loops; send snapshots only on meaningful transitions. Timers use server `phaseEndsAt` (epoch ms) and Durable Object alarms.
- `Env` comes from `wrangler types` (`worker-configuration.d.ts`). Never hand-write it; rerun `pnpm cf-typegen` after editing `wrangler.jsonc`.
- Write engine tests (FSM + privacy) before any React screen for a game.
