# Hunch: Handoff State

We just renamed the project to Hunch. The GitHub repository is [Amanmalik444/hunch](https://github.com/Amanmalik444/hunch); `origin` points there. The former repository URL redirected successfully when checked on 2026-12-20.

## Status

- Phases 0–4 are complete. Odd Wool and Hidden Mole are playable; Phase 5 has not started.
- Production is at https://mobile-web-party.mercer-party.workers.dev. Current Worker version `35d31994-1380-4db6-9258-2b91749dbc4b` includes both playable games, the Midnight Flock identity, landing redesign, and the Phase 0–4 audit hardening.
- The committed game has 12 curated packs, bounded recent-content avoidance, weighted Black Sheep selection, the Midnight Flock launch/background/role/mascot/reveal identity, one-shot clue-speaker highlight, and procedural sounds.
- The maintainer completed a five-player Close Words round on WhatsApp and reported that the group loved it. Real-device clue handoff and pacing are therefore maintainer-validated.
- The private opening copy remains “Islamic Dessert 🥧”. The existing share image still displays “Mobile Web Party”; the image and the handoff's `share-art/` directory were not changed.
- Internal workspace packages retain the `@mwp/*` scope. Consider renaming them separately only if useful.
- The user reported exporting this chat as `chat.json` on the Desktop; it is not part of this repository.

## Next steps and constraints

- Close VS Code before the user moves the existing local folder to `/Users/aman/Desktop/hunch`, then reopen that folder. Do not move it while the workspace is open.
- Generated pnpm shims contain absolute paths to the old folder. After the move, select Node 24 with `nvm use` and run `pnpm install --frozen-lockfile`; if old shim paths remain, `pnpm install --force --frozen-lockfile` recreates dependencies and shims. The checked VS Code settings use the home directory rather than the project path; Playwright's browser cache is under the home directory.
- Hidden Mole supports 4–10 players, a 320-entry deck, optional 6+ Follower, exact guessing-to-discussion timer flip, game-sequence-stale action protection, private role projections, and original crimson-dossier role/mascot visuals.
- Begin Phase 5 only after explicit approval; do not treat the completed Phase 4 gate as permission to start it automatically.
- Landing now requires an explicit name and face selection before room actions or other cards appear. Legacy profiles without `mwp:avatar-confirmed` are deliberately treated as unconfirmed. Once complete, “Got a room code?” appears first, followed by a fixed-height vertical list of 2 live and 7 upcoming game cards and the stationary Create Room action. Saved active rooms show a rejoin dialog on Home. A room now expires 30 minutes after every player disconnects or all seats leave.
- Primary browser targets are Safari on iPhone 15 Pro, iPhone 16, and iPhone 17, plus Chrome on Samsung S21 FE. CI now includes a critical iPhone-sized WebKit project alongside Chromium coverage.
- The Phase 0–4 audit added a 4 KB room-create cap, same-origin enforcement, hashed per-IP 6-per-10-minute `CreationLimiter` SQLite Durable Object, alarm-backed silent unknown-room cleanup, and Chromium + iPhone WebKit CI.
- The Phase 0–4 audit added a 4 KB streaming room-create cap, same-origin enforcement, hashed per-IP 6-per-10-minute `CreationLimiter` SQLite Durable Object, expiry-before-reconnect handling, immediate Worker-level unknown-room close plus alarm fallback, and Chromium + iPhone WebKit CI.
- Audit deployment version `35d31994-1380-4db6-9258-2b91749dbc4b` was live-smoked: health 200, cross-origin create 403, valid create/status 201/200, and a silent unknown room closed with 4004 in 530 ms.
- Production version `d8de6876-a5f8-4a81-85ba-841443a73f65` includes the landing redesign and 30-minute no-connection expiry. Live verification confirmed the new `/api/rooms/:code` status endpoint returns the expected host name and player/connection counts.
- Update share artwork to Hunch separately if desired. Obtain approval before deploying branding or making any live-production changes.
- Keep the Worker name `mobile-web-party`, the `RoomServer` Durable Object class/binding and migrations, and the existing workers.dev URL unchanged unless a production migration is separately approved. A migration would need a storage-preservation plan, the generated Worker build/deploy path, the Open Graph image URL, invite links, documentation, and any external integrations reviewed.

## Verification

On 2026-12-20, Node `v24.24.0` and pnpm `10.34.10` were used. The following passed after the local rename edits:

```sh
pnpm typecheck
pnpm lint
pnpm test                 # 157 tests
pnpm format:check
pnpm build
pnpm exec playwright test # 18 tests
```

The build reported an existing warning about a client chunk exceeding 500 kB. The live health endpoint and the GitHub repository redirect were checked; real-device WhatsApp audio has not been verified.

The completed Midnight Flock integration was verified on 2026-12-20 with Node `v24.24.0` and pnpm `10.34.10`: Odd Wool tests (75), workspace typecheck, lint, all unit/integration tests (160), build, Playwright (20), formatting, SVG safety scan, and `git diff --check` passed. The main client retains the existing >500 kB warning; Odd Wool visuals are lazy-loaded into a 59.8 kB stage chunk, plus the 4.6 kB lobby tile.

Deployment version `05fe14b5-f2d5-4ab5-a97e-07df13fc149b` was verified live: `/api/health` returned 200, the Midnight Flock lobby SVG returned 200, and a fresh three-player WebSocket game reached `1:peek` with projected secret visibility and no top-level secret leakage.

Phase 4 was verified on 2026-12-20 with Node `v24.24.0` and pnpm `10.34.10`: Hidden Mole 28 tests, 191 total unit/integration tests, typecheck, lint, formatting, build, Wrangler type check, and 23 Playwright tests passed. The browser suite covers full five-player flows at 375×667 and 390×844 plus a ten-player 375×667 internal-layout assertion.

Deployment version `6cb5238a-96bb-4329-a190-45c4e80e3e06` was verified live: `/api/health` returned 200, the Hidden Mole client chunk loaded, and a four-player WebSocket room reached `question_phase` with exactly one Master and Mole, secret visibility limited to those roles, Citizen Mole identity hidden, and a stale game-sequence action ignored.
