## Local Runtime & Node Version Rules (CRITICAL)

- This repository requires **Node.js 24 LTS** (pinned in `.nvmrc`) and **pnpm 10+**. Keep the host's global `nvm` default on Node 14 for unrelated repositories.
- In every fresh terminal, check `node -v` before running `npm`, `npx`, `pnpm`, or other Node commands. If it does not match `.nvmrc`, run `source ~/.nvm/nvm.sh && nvm use` from the repository root, then verify `node -v` and `pnpm -v`. Do not assume agent terminals inherit VS Code's terminal settings.
- In Phase 0, set `"engines": { "node": ">=24.0.0 <25.0.0", "pnpm": ">=10.0.0" }` in the root `package.json`, add `engine-strict=true` to the root `.npmrc`, and set `node-version-file: '.nvmrc'` in the CI `actions/setup-node` step.
- The engine settings enforce compatibility at dependency installation; they do not guard arbitrary commands. Always verify the active runtime first.