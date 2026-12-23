# Sliding Puzzle — Spec

718labs client-only PWA. Zero-build vanilla HTML/CSS/ES modules, no server components.

## Game
- Sizes 3×3 / 4×4 (default) / 5×5 numbered tiles; Picture mode slices an original
  in-code SVG scene (sun/mountains/sea/boat) across tiles with home-number badges and Peek.
- Solvable shuffle guaranteed: random walk from solved (parity-safe by construction);
  engine also exposes classic inversion-parity `isSolvable` and rejects unsolvable saves.
- Input: unified Pointer Events — tap/click any tile in the blank's row/column to slide
  the segment, swipe/drag for single-tile slides, arrow keys/WASD, U/Z undo.
  Hover styles gated behind `@media (hover:hover) and (pointer:fine)`; no hover-only actions.
- Moves/timer/placed HUD, undo (segment-aware), win dialog + share.
- Daily scramble: date-seeded, same for everyone, size rotates by weekday, streak tracked;
  stale daily saves auto-discarded.
- Stats: played/won, best moves/time per size+mode, daily streak/done. Save/resume in localStorage.
- Web Audio slide/win sounds with mute; dark/felt/light themes; rules dialog.

## Standard (718labs games)
- Mobile-first responsive, modern clean gamey, no horizontal scroll, board fits viewport height.
- PWA from day one: `manifest.webmanifest` (standalone, 192/512/maskable), `sw.js` precache +
  offline (network-first navigation, cache-first static), install button / iOS hint via
  `src/pwa.js`, permanent "Install on your phone" section in rules dialog.
- Favicons PNG/ICO/Apple-touch at repo root (binary, web-upload route).
- Versioned assets `?v=20261223-sp01`; bump version + SW cache name together on any CSS/JS change.
- `.nojekyll`. Engine pure/DOM-free (`src/engine.js`), tests in `tests/`.

## Files
`index.html`, `manifest.webmanifest`, `sw.js`, `src/app.js`, `src/engine.js`, `src/pwa.js`,
`src/styles/tokens.css`, `src/styles/app.css`, `tests/engine.test.mjs`, `tests/pwa.test.mjs`,
icons at root.
