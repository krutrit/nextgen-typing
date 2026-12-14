# Design Document: 8-bit Pixel Art Full-Screen RPG Arcade

**Date:** 2026-12-14  
**Status:** Approved by User  

## 1. Goals
1. Transform all 3 MMORPG Puzzle Arcade games into an authentic **8-bit NES / Game Boy Color Fantasy RPG** visual style using procedural `16×16` pixel sprite matrices cached on offscreen canvases (0 KB external assets).
2. Render natively at **16:9 `640×360`** with `imageSmoothingEnabled = false` and CSS `image-rendering: pixelated` scaled to **Full Viewport (`100vw × 100vh`)** plus an interactive **`[⛶ เต็มจอ]`** browser Fullscreen API toggle.
3. Keep Thai characters and tone marks crisp and legible on Rune Gates, Chests, Obelisks, and the classic Dragon Quest-style blue-white RPG bottom HUD bar.
4. Upgrade `ArcadeSFX` to authentic 8-bit NES Chiptune (`square` / `triangle` arpeggios).

## 2. Isolation & Zero Side-Effects
- Scoped strictly to `src/arcade/view.js`, `src/arcade/bridge.js`, `src/arcade/style.css`, and `tests/arcade-puzzle.test.cjs`.
- `src/arcade/core.js`, typing engine (`index.html`), Backspace mode, Mechanical SFX, `gradeTargets`, and `code.gs` are completely untouched.
