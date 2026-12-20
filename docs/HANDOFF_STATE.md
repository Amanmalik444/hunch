# Hunch: Handoff State

We just renamed the project to Hunch. The GitHub repository is [Amanmalik444/hunch](https://github.com/Amanmalik444/hunch); `origin` points there. The former repository URL redirected successfully when checked on 2026-12-20.

## Status

- Phases 0–3 are complete; Odd Wool is the first playable game. Phase 4 has not started.
- Production is at https://mobile-web-party.mercer-party.workers.dev. Current Worker version `05fe14b5-f2d5-4ab5-a97e-07df13fc149b` includes Hunch metadata, 12 Odd Wool categories, repeat avoidance, and the Midnight Flock identity.
- The committed game has 12 curated packs, bounded recent-content avoidance, weighted Black Sheep selection, the Midnight Flock launch/background/role/mascot/reveal identity, one-shot clue-speaker highlight, and procedural sounds.
- The maintainer completed a five-player Close Words round on WhatsApp and reported that the group loved it. Real-device clue handoff and pacing are therefore maintainer-validated.
- The private opening copy remains “Islamic Dessert 🥧”. The existing share image still displays “Mobile Web Party”; the image and the handoff's `share-art/` directory were not changed.
- Internal workspace packages retain the `@mwp/*` scope. Consider renaming them separately only if useful.
- The user reported exporting this chat as `chat.json` on the Desktop; it is not part of this repository.

## Next steps and constraints

- Close VS Code before the user moves the existing local folder to `/Users/aman/Desktop/hunch`, then reopen that folder. Do not move it while the workspace is open.
- Generated pnpm shims contain absolute paths to the old folder. After the move, select Node 24 with `nvm use` and run `pnpm install --frozen-lockfile`; if old shim paths remain, `pnpm install --force --frozen-lockfile` recreates dependencies and shims. The checked VS Code settings use the home directory rather than the project path; Playwright's browser cache is under the home directory.
- Begin Phase 4 only after explicit approval; do not treat the completed Phase 3 deployment as permission to start it automatically.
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
