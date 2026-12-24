# Repo Workflow & Sandbox Protocol (`One Nation, Under, ME.`)

Dominic's standing workflow rule for all contributors and assistants working on `DominicVII/the-long-session`:

## 1. Test in an Isolated Sandbox First
- **Never test experimental or half-finished edits directly on live `main`.** The online GitHub Pages site (`https://dominicvii.github.io/the-long-session/`) is Dominic's live playable game and must never be frozen or broken.
- Develop and verify every change in an **isolated sandbox copy** (a separate branch/worktree or local sandbox server such as `C:\Users\Admin\the-long-session-sandbox` on port `8090`, or an isolated headless browser server).
- Run ESM syntax checks (`node --check --input-type=module < file`) and verify the live game boots cleanly with zero page errors against a **read-only copy** of Dominic's save before merging or pushing to `main`.

## 2. Rebase Cleanly on Live `main` Before Pushing
- Multiple contributors (including Dominic, Claude, Neptune, and Jupiter) ship updates to `main`.
- Always fetch the latest `main` tip immediately before merging or opening a PR so concurrent updates (such as `index.html` import maps, `js/main.js` hooks, or `version.json`) are never overwritten by stale branch copies.
- Every push to `main` must:
  1. Register any new JS module in `index.html`'s import map.
  2. Bump all `?v=` query strings in `index.html`, `const BUILD = '...'` in `js/main.js`, and `version.json` to the new build stamp.
  3. Push only completed, verified items to `main`.

## 3. Standing Rules
- Never modify or upload original save files; always test on read-only copies.
- Never force-push, rewrite pushed history, or delete branches unless Dominic explicitly asks.
- Zero hardcoded main character: every player and NPC uses the same world, election, AI, and role rules.
- No arbitrary RNG: world, economy, and sports systems must be driven by genuine cause-and-effect and live physics.
- No generic background NPCs: staff, coaches, referees, announcers, spectators, and bettors must be real named citizens in the world roster (`G.seed.npcs`).
