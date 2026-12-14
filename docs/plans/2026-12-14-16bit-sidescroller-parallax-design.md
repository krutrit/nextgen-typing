# Design Document: 16-bit Side-Scrolling Platformer with 3-Layer Parallax Scrolling

**Date:** 2026-12-14  
**Status:** Approved by User  

## 1. Architecture
- **Physics & Procedural Level Engine (`src/arcade/platformer.js`)**: Pure JavaScript UMD module powering 3 side-scrolling biomes (`rune_coder` -> Elven Mario World, `crystal_reflector` -> Crystal Mega Man X, `dungeon_relic` -> Sun Temple Sonic) with smooth acceleration, gravity, coyote time, AABB platforms, bounce springs, patrolling monsters/drones/bridges tagged with `lessonChars`, homing spell projectiles, 3-heart checkpoint respawn, and smooth `cameraX` tracking.
- **16-bit Parallax Renderer (`src/arcade/view.js`)**: `renderPlatformer(game, dt)` draws 3-layer parallax backgrounds (`0.15x` sky/mountains, `0.45x` mid-ground silhouettes, `1.0x` foreground tiles/sprites) at `640×360` pixelated fullscreen (`100vw × 100vh`) with directional hero flipping (Left/Right) and crisp Thai character badges.
- **Input Bridge (`src/arcade/bridge.js`)**: Isolated `AbortController` tracks held keys (`ArrowLeft`, `ArrowRight`, `Space`/`ArrowUp`) via `keydown` + `keyup` and casts typing spells immediately on lesson character keypresses with 16-bit SNES Synth SFX.

## 2. Zero Side-Effects
- `src/arcade/core.js`, typing engine (`index.html` logic), Backspace mode, Mechanical SFX, `gradeTargets`, and `code.gs` remain untouched.
- `index.html` adds only `<script src="src/arcade/platformer.js"></script>`.
