---
applyTo: "**"
---

# Review Checklist (PRs and `@reviewer` audits)

Flag any change that violates one of these. Report concrete file/line evidence, not style nits.

- **No secret leaks:** no unprojected state crosses the WebSocket; an automated privacy test covers unauthorized player payloads.
- **No race conditions:** duplicate taps, out-of-phase actions, and stale reconnects are rejected or idempotent. No duplicate sockets per seat.
- **Session security:** `sessionToken` checked on reclaim; tokens and room codes use Web Crypto; no `Math.random()`.
- **Mobile ergonomics:** zero horizontal or unintended vertical scroll on `375x667`; `48px+` thumb-zone controls; safe-area insets respected.
- **Animation & audio craft:** only `transform`/`opacity` animated; `reducedMotion="user"` active; every sound has a visual twin; no audio asset bloat.
- **$0 & portability:** no paid or card-gated services; no Cloudflare/DOM imports in `packages/games/*`; `wrangler types --check` clean; no module-level mutable state in Workers.
- **Strictness:** no `any`, no unchecked casts of socket payloads; Zod validates every inbound message.
- **Blueprint updated:** relevant checkboxes and Session Log entry in `MASTER_BLUEPRINT.md`; human gates left unchecked.
