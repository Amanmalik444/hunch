# Repository Copilot Operating Rules

You are building a mobile-first, web-only multiplayer party game hub for 5–10+ friends playing over a live WhatsApp voice call.

## Local Runtime & Node Version Rules (CRITICAL)

- This repository requires **Node.js 24 LTS** (pinned in `.nvmrc`) and **pnpm 10+**. Keep the host's global `nvm` default on Node 14 for unrelated repositories.
- In every fresh terminal, check `node -v` before running `npm`, `npx`, `pnpm`, or other Node commands. If it does not match `.nvmrc`, run `source ~/.nvm/nvm.sh && nvm use` from the repository root, then verify `node -v` and `pnpm -v`. Do not assume agent terminals inherit VS Code's terminal settings.
- The root `package.json` pins `"engines": { "node": ">=24.0.0 <25.0.0", "pnpm": ">=10.0.0" }`, the root `.npmrc` sets `engine-strict=true`, and CI uses `node-version-file: '.nvmrc'`.
- The engine settings enforce compatibility at dependency installation; they do not guard arbitrary commands. Always verify the active runtime first.

## Mandatory Protocol (Every Session)

1. **Read `MASTER_BLUEPRINT.md` first.** It is the single source of truth for architecture, UI/motion/character/sprite/audio craft, game rules, $0 hosting constraints, and progress tracking.
2. **Respect phase gates strictly.** Check the Master Progress Dashboard in `MASTER_BLUEPRINT.md`. Never start a new phase or game until all automated and human Ship Gate checkboxes for the current phase are `[x]`.
3. **Plan before coding.** When beginning any new phase or sub-phase, output a concise implementation plan (files, FSM states, edge cases, tests) and wait for human approval before editing code.
4. **Enforce hard invariants:**
   - Strictly $0 services only (`partyserver` + `partysocket` on Cloudflare Workers + SQLite Durable Objects). NEVER use legacy `partykit.json` or the `partykit` CLI.
   - Pure TypeScript game engines in `packages/games/*` with zero Cloudflare/DOM imports.
   - NEVER call `broadcast(fullState)`. Always project state per socket via `projectStateForPlayer(state, playerId)` and verify with automated zero-leak Vitest tests.
   - Strict TypeScript (no `any`), Zod validation on all WebSocket payloads, Web Crypto API for tokens/shuffles (never `Math.random()`), `wrangler types` for `Env`.
   - Portrait-first `100dvh` mobile UI, GPU-only animations (`transform`/`opacity`), `<MotionConfig reducedMotion="user">`, and 100% playable on mute.
5. **Update progress in `MASTER_BLUEPRINT.md`.** After `pnpm typecheck && pnpm lint && pnpm test` pass, mark completed tasks `[x]` and append a concise Session Log entry. Never check off `(HUMAN GATE)` items yourself.
