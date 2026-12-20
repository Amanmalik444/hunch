# Hunch

Hunch is a mobile-first party game hub for friends on a voice call. Odd Wool is the first playable game. See [MASTER_BLUEPRINT.md](./MASTER_BLUEPRINT.md) for the architecture and progress, and [docs/HANDOFF_STATE.md](./docs/HANDOFF_STATE.md) for the current handoff.

## Repository and local setup

- GitHub: [Amanmalik444/hunch](https://github.com/Amanmalik444/hunch).
- The maintainer plans to rename the local folder to `/Users/aman/Desktop/hunch` after closing VS Code.
- Use the Node version pinned in `.nvmrc` and pnpm 10+. Keep the host's default Node version unchanged:

  ```sh
  node -v
  source ~/.nvm/nvm.sh && nvm use
  node -v && pnpm -v
  pnpm install --frozen-lockfile
  ```

- After moving the folder, pnpm's generated shims can retain the old absolute path. If an ordinary install does not refresh them, `pnpm install --force --frozen-lockfile` recreates dependencies and shims.

## Production and naming

The existing production site remains at https://mobile-web-party.mercer-party.workers.dev. The Worker name, `RoomServer` Durable Object binding and storage, and live URL have not been renamed. Do not change them or deploy a production migration without separate approval.

Internal packages still use `@mwp/*`. The existing share-card image still displays the old project name; changing its artwork and deploying the new metadata require separate approval.

## Checks

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm format:check && pnpm build
pnpm exec playwright test
```
