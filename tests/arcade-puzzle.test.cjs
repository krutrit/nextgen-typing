const test = require('node:test');
const assert = require('node:assert/strict');

const ArcadeCore = require('../src/arcade/core.js');

test('ArcadeCore exists and exports puzzle game factories', () => {
  assert.ok(ArcadeCore, 'ArcadeCore module must exist in src/arcade/core.js');
  assert.equal(typeof ArcadeCore.createRuneCoder, 'function');
  assert.equal(typeof ArcadeCore.createCrystalReflector, 'function');
  assert.equal(typeof ArcadeCore.createDungeonRelic, 'function');
});

test('Rune Coder: command queue execution, char unlocking, and victory', () => {
  const lessonChars = ['ก', 'ด', 'า', 'ส'];
  const game = ArcadeCore.createRuneCoder({ lessonChars, gridWidth: 5, gridHeight: 5 });

  assert.equal(game.status, 'planning');
  assert.ok(game.targetChar);
  assert.ok(lessonChars.includes(game.targetChar));

  // Step 1: Forward to (1, 0)
  game.addCommand('forward');
  // Step 2: Unlock gate at (2, 0) by typing target character
  game.addCharCommand(game.targetChar);
  // Step 3: Forward through unlocked gate to (2, 0)
  game.addCommand('forward');
  // Step 4: Forward to portal at (3, 0)
  game.addCommand('forward');

  assert.equal(game.queue.length, 4);

  // Spacebar executes the program
  const result = game.execute();
  assert.equal(result.success, true);
  assert.equal(game.status, 'won');
});

test('Rune Coder: fails and resets when hitting obstacle or missing char', () => {
  const lessonChars = ['ฟ', 'ห'];
  const game = ArcadeCore.createRuneCoder({ lessonChars, gridWidth: 4, gridHeight: 4 });

  // Add too many forward commands (hitting wall or locked gate)
  for (let i = 0; i < 6; i++) game.addCommand('forward');

  const result = game.execute();
  assert.equal(result.success, false);
  assert.equal(game.status, 'failed');

  // Reset back to planning
  game.reset();
  assert.equal(game.status, 'planning');
  assert.equal(game.queue.length, 0);
});

test('Crystal Reflector: raycast reflection and typing energize trigger', () => {
  const lessonChars = ['a', 's', 'd'];
  const game = ArcadeCore.createCrystalReflector({ lessonChars, gridWidth: 5, gridHeight: 5 });

  assert.ok(game.laser);
  assert.ok(game.mirrors.length > 0);
  assert.ok(lessonChars.includes(game.obelisk.char));

  // Move hero near mirror using arrows
  const mirror = game.mirrors[0];
  game.hero.x = mirror.x;
  game.hero.y = mirror.y - 1; // adjacent

  // Spacebar rotates mirror angle
  const oldAngle = mirror.angle;
  game.interactSpacebar();
  assert.notEqual(mirror.angle, oldAngle);

  // Align both mirrors to their solution angles
  game.mirrors.forEach(m => { m.angle = m.solutionAngle; });
  const alignedBeam = game.traceBeam();
  assert.equal(alignedBeam.hitsObelisk, true);

  // Type matching lesson character to energize obelisk and open exit
  assert.equal(game.isEnergized, false);
  const typedSuccess = game.typeChar(game.obelisk.char);
  assert.equal(typedSuccess, true);
  assert.equal(game.isEnergized, true);
  assert.equal(game.status, 'won');
});

test('Dungeon Relic: Sokoban push, letter unlock, and spacebar undo', () => {
  const lessonChars = ['ม', 'ย', 'ร'];
  const game = ArcadeCore.createDungeonRelic({ lessonChars, gridWidth: 6, gridHeight: 6 });

  assert.ok(game.chests.length > 0);
  assert.ok(game.targets.length > 0);
  assert.equal(game.chests.length, game.targets.length);

  const initialChest = game.chests[0];
  assert.ok(initialChest.locked); // initial chain lock

  // Move hero to chest
  game.hero.x = initialChest.x - 1;
  game.hero.y = initialChest.y;

  // Attempting to push locked chest fails
  const pushedLocked = game.moveHero('right');
  assert.equal(pushedLocked, false);
  assert.equal(game.chests[0].x, game.hero.x + 1);

  // Press lesson character to unlock chest chain
  const unlocked = game.typeChar(initialChest.char);
  assert.equal(unlocked, true);
  assert.equal(game.chests[0].locked, false);

  // Push unlocked chest
  const oldChestX = game.chests[0].x;
  const pushed = game.moveHero('right');
  assert.equal(pushed, true);
  assert.equal(game.chests[0].x, oldChestX + 1);

  // Spacebar undos last move
  game.interactSpacebar();
  assert.equal(game.chests[0].x, oldChestX);
});

test('ArcadeBridge exports required lifecycle methods and lobby management', () => {
  const ArcadeBridge = require('../src/arcade/bridge.js');
  assert.ok(ArcadeBridge);
  assert.equal(typeof ArcadeBridge.openLobby, 'function');
  assert.equal(typeof ArcadeBridge.closeLobby, 'function');
  assert.equal(typeof ArcadeBridge.launchGame, 'function');
  assert.equal(typeof ArcadeBridge.dispose, 'function');
});

test('index.html contains Arcade assets and safe mini-game integration', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const indexHtml = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

  // Verify stylesheet and script inclusion
  assert.ok(indexHtml.includes('src/arcade/style.css'), 'index.html must include arcade/style.css');
  assert.ok(indexHtml.includes('src/arcade/core.js'), 'index.html must include arcade/core.js');
  assert.ok(indexHtml.includes('src/arcade/view.js'), 'index.html must include arcade/view.js');
  assert.ok(indexHtml.includes('src/arcade/bridge.js'), 'index.html must include arcade/bridge.js');

  // Verify button exists with updated label
  assert.ok(indexHtml.includes('id="btn-mini-game"'), 'index.html must contain btn-mini-game');
  assert.ok(indexHtml.includes('มินิเกมประลองปัญญา'), 'btn-mini-game must display arcade title');

  // Verify header direct launch button has been removed so game is gated behind lesson completion
  assert.strictEqual(indexHtml.includes('id="header-btn-arcade"'), false, 'index.html must NOT contain header-btn-arcade');

  // Verify focus and input isolation
  assert.ok(indexHtml.includes('ArcadeBridge.activeSession'), 'focusInput/handleGlobalKeydown must check ArcadeBridge.activeSession');
});

test('ArcadeView: drawRoundedRect falls back safely when ctx.roundRect is unavailable', () => {
  const ArcadeView = require('../src/arcade/view.js');
  let rectCalled = false;
  const mockCtx = {
    rect: () => { rectCalled = true; },
    // simulate older browser where roundRect is undefined
    roundRect: undefined
  };
  const mockCanvas = { getContext: () => mockCtx, width: 100, height: 100 };
  const view = new ArcadeView(mockCanvas);

  assert.equal(typeof view.drawRoundedRect, 'function');
  view.drawRoundedRect(0, 0, 50, 50, 5);
  assert.equal(rectCalled, true, 'Should use rect fallback when roundRect is undefined');
});

test('ArcadeBridge: launchGame initializes without ReferenceError and sets activeSession', () => {
  const ArcadeCore = require('../src/arcade/core.js');
  const ArcadeView = require('../src/arcade/view.js');
  const ArcadeBridge = require('../src/arcade/bridge.js');

  global.ArcadeCore = ArcadeCore;
  global.ArcadeView = ArcadeView;

  const mockCtx = {
    fillRect: () => {},
    strokeRect: () => {},
    fillText: () => {},
    strokeText: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    stroke: () => {},
    fill: () => {},
    setLineDash: () => {},
    roundRect: () => {}
  };

  const mockCanvas = {
    getContext: () => mockCtx,
    width: 640,
    height: 470
  };

  const mockElement = {
    id: '',
    className: '',
    innerHTML: '',
    style: {},
    querySelectorAll: () => [],
    appendChild: () => {},
    remove: () => {},
    getContext: () => mockCtx
  };

  global.document = {
    createElement: () => ({ ...mockElement }),
    body: { appendChild: () => {} },
    getElementById: (id) => (id === 'arcade-canvas' ? mockCanvas : { ...mockElement })
  };
  global.window = {
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  global.requestAnimationFrame = () => 1;
  global.cancelAnimationFrame = () => {};

  // This should succeed without throwing ReferenceError
  ArcadeBridge.launchGame('rune_coder', ['ก', 'ด', 'า']);

  assert.ok(ArcadeBridge.activeSession, 'activeSession should be set');
  assert.equal(ArcadeBridge.activeSession.gameKey, 'rune_coder');
  assert.ok(ArcadeBridge.activeSession.game);
  assert.ok(ArcadeBridge.activeSession.view);

  ArcadeBridge.dispose();
  assert.equal(ArcadeBridge.activeSession, null);
});

test('Rune Coder 2.5D: cardinal commands, execution trace, and procedural solvable stages', () => {
  const lessonChars = ['ก', 'ด', 'า', 'ส', 'ว'];
  for (let stage = 1; stage <= 3; stage++) {
    const game = ArcadeCore.createRuneCoder({ lessonChars, stage, random: true });
    assert.equal(game.stage, stage);
    assert.equal(game.biome, 'elven_glade');
    assert.ok(Array.isArray(game.solutionQueue) && game.solutionQueue.length >= 3, 'Procedural stage must provide a valid solutionQueue');

    // Feed solution commands into queue
    for (const step of game.solutionQueue) {
      if (step.type === 'move') game.addCommand(step.cmd);
      else if (step.type === 'char') game.addCharCommand(step.char);
    }

    const result = game.execute();
    assert.equal(result.success, true, `Stage ${stage} solutionQueue must succeed`);
    assert.equal(game.status, 'won');
    assert.ok(Array.isArray(result.trace) && result.trace.length > 0, 'execute() must return step-by-step animation trace');

    // Verify nextStage advances stage cleanly
    game.nextStage();
    assert.equal(game.stage, stage + 1);
    assert.equal(game.status, 'planning');
  }
});

test('Crystal Reflector 2.5D: procedural solvable optics stages, obstacle collision, and nextStage', () => {
  const lessonChars = ['a', 's', 'd', 'f'];
  for (let stage = 1; stage <= 3; stage++) {
    const game = ArcadeCore.createCrystalReflector({ lessonChars, stage, random: true });
    assert.equal(game.stage, stage);
    assert.equal(game.biome, 'crystal_spire');
    assert.ok(game.mirrors.length >= 2);
    assert.equal(typeof game.moveHero, 'function', 'CrystalReflector must expose obstacle-aware moveHero');

    // Align all mirrors to their solutionAngle and verify beam hits obelisk
    game.mirrors.forEach(m => { m.angle = m.solutionAngle; });
    const beam = game.traceBeam();
    assert.equal(beam.hitsObelisk, true, `Stage ${stage} beam must hit obelisk when mirrors aligned`);

    assert.equal(game.typeChar(game.obelisk.char), true);
    assert.equal(game.status, 'won');

    game.nextStage();
    assert.equal(game.stage, stage + 1);
    assert.equal(game.status, 'playing');
  }
});

test('Dungeon Relic 2.5D: procedural temple stages scale chests and support nextStage', () => {
  const lessonChars = ['ม', 'ย', 'ร', 'น'];
  const stage1 = ArcadeCore.createDungeonRelic({ lessonChars, stage: 1, random: true });
  assert.equal(stage1.stage, 1);
  assert.equal(stage1.biome, 'sun_temple');
  assert.equal(stage1.chests.length, 1);
  assert.equal(stage1.targets.length, 1);

  const stage2 = ArcadeCore.createDungeonRelic({ lessonChars, stage: 2, random: true });
  assert.equal(stage2.stage, 2);
  assert.ok(stage2.chests.length >= 2, 'Stage 2+ should have at least 2 chests');
  assert.equal(stage2.chests.length, stage2.targets.length);

  stage1.nextStage();
  assert.equal(stage1.stage, 2);
  assert.equal(stage1.status, 'playing');
});

test('ArcadeView 2.5D: renders all 3 biomes safely without roundRect/ellipse and supports particles', () => {
  const ArcadeView = require('../src/arcade/view.js');
  const noop = () => {};
  const gradMock = { addColorStop: noop };
  const legacyCtx = {
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    rect: noop,
    stroke: noop,
    fill: noop,
    setLineDash: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    createLinearGradient: () => gradMock,
    createRadialGradient: () => gradMock,
    measureText: () => ({ width: 40 })
  };
  const canvas = { getContext: () => legacyCtx, width: 800, height: 560 };
  const view = new ArcadeView(canvas);

  assert.equal(typeof view.spawnBurst, 'function');
  view.spawnBurst(400, 280, '#fbbf24', 8);

  const g1 = ArcadeCore.createRuneCoder({ lessonChars: ['ก', 'ด'], stage: 1, random: true });
  const g2 = ArcadeCore.createCrystalReflector({ lessonChars: ['a', 's'], stage: 1, random: true });
  const g3 = ArcadeCore.createDungeonRelic({ lessonChars: ['ม', 'ย'], stage: 1, random: true });

  assert.doesNotThrow(() => view.renderRuneCoder(g1));
  assert.doesNotThrow(() => view.renderCrystalReflector(g2));
  assert.doesNotThrow(() => view.renderDungeonRelic(g3));
});

test('ArcadeBridge: Lettercraft 3D option is removed from lobby and all 9 16-bit games (4 action + 5 puzzle) are available', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');
  assert.strictEqual(bridgeSrc.includes('data-game="lettercraft_3d"'), false, 'Lobby must not offer lettercraft_3d');
  assert.strictEqual(bridgeSrc.includes('นักสำรวจ 3 มิติ'), false, 'Lobby must not show 3D explorer card');
  // 4 Action-Adventure games
  assert.ok(bridgeSrc.includes('data-game="rune_coder"'), 'Lobby must contain rune_coder');
  assert.ok(bridgeSrc.includes('data-game="crystal_reflector"'), 'Lobby must contain crystal_reflector');
  assert.ok(bridgeSrc.includes('data-game="dungeon_relic"'), 'Lobby must contain dungeon_relic');
  assert.ok(bridgeSrc.includes('data-game="wizard_bastion"'), 'Lobby must contain wizard_bastion');
  // 5 Critical-Thinking Puzzle games
  assert.ok(bridgeSrc.includes('data-game="steam_pipe"'), 'Lobby must contain steam_pipe');
  assert.ok(bridgeSrc.includes('data-game="counterweight_bridge"'), 'Lobby must contain counterweight_bridge');
  assert.ok(bridgeSrc.includes('data-game="prism_cavern"'), 'Lobby must contain prism_cavern');
  assert.ok(bridgeSrc.includes('data-game="codebot_steps"'), 'Lobby must contain codebot_steps');
  assert.ok(bridgeSrc.includes('data-game="pixel_switchyard"'), 'Lobby must contain pixel_switchyard');
});

test('Arcade Performance: snappy hero tween responsiveness (>= 50% movement in frame 1)', () => {
  const ArcadeView = require('../src/arcade/view.js');
  const mockCanvas = { getContext: () => ({}), width: 800, height: 560 };
  const view = new ArcadeView(mockCanvas);

  const mockGame = { hero: { x: 0, y: 0 } };
  view.syncHeroTween(mockGame);
  assert.equal(view.heroVisual.x, 0);

  // Hero moves to x = 1
  mockGame.hero.x = 1;
  const v1 = view.syncHeroTween(mockGame);
  // Must close at least 0.5 (50%) of the distance on frame 1 to avoid sluggish/dragging feel
  assert.ok(v1.x >= 0.5, `Hero tween rate must be snappy (>= 0.5), got ${v1.x}`);
});

test('Arcade Performance: ArcadeView caches diorama island to eliminate per-frame tile re-draws', () => {
  const ArcadeView = require('../src/arcade/view.js');
  const mockCanvas = { getContext: () => ({}), width: 800, height: 560 };
  const view = new ArcadeView(mockCanvas);

  assert.equal(typeof view.getCachedIsland, 'function', 'ArcadeView must provide getCachedIsland method');
});

test('Arcade Performance: Rune Coder playback step speed is fast and energetic (stepMs <= 160)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  const match = bridgeSrc.match(/const\s+stepMs\s*=\s*(\d+);/);
  assert.ok(match, 'bridge.js must define stepMs for Rune Coder playback');
  const stepMs = Number(match[1]);
  assert.ok(stepMs <= 160, `stepMs must be <= 160ms for fast energetic playback, got ${stepMs}ms`);
});

test('Arcade Performance: zero-blur CSS, capped DPR <= 1.25, and Delta-Time render loop', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const cssSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/style.css'), 'utf-8');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  assert.strictEqual(cssSrc.includes('backdrop-filter'), false, 'style.css must not use expensive backdrop-filter blur over 60fps canvas');
  assert.ok(bridgeSrc.includes('Math.min(window.devicePixelRatio, 1.25)'), 'bridge.js must cap DPR at 1.25 to avoid 4x HiDPI overdraw');
  assert.ok(bridgeSrc.includes('16.667') || bridgeSrc.includes('lastFrameTime'), 'bridge.js render loop must compute Delta-Time (dt) for frame-rate independent animation');
});

test('Arcade Performance: view.js caches parsed walls, avoids per-frame radial gradients on entities, and supports dt', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const viewSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/view.js'), 'utf-8');
  const ArcadeView = require('../src/arcade/view.js');

  assert.ok(viewSrc.includes('getParsedWalls'), 'ArcadeView must cache parsed wall coordinates via getParsedWalls()');
  // Entity draw helpers must not allocate createRadialGradient every frame
  const torchBlock = viewSrc.slice(viewSrc.indexOf('drawTempleWall('), viewSrc.indexOf('drawFloatingKeyBadge('));
  assert.strictEqual(torchBlock.includes('createRadialGradient'), false, 'drawTempleWall must not call createRadialGradient every frame');
  const portalBlock = viewSrc.slice(viewSrc.indexOf('drawWarpPortal('), viewSrc.indexOf('drawRelicChest('));
  assert.strictEqual(portalBlock.includes('createRadialGradient'), false, 'drawWarpPortal must not call createRadialGradient every frame');

  // Verify dt advances view.time proportionally
  const noop = () => {};
  const gradMock = { addColorStop: noop };
  const mockCtx = {
    fillRect: noop, strokeRect: noop, fillText: noop, strokeText: noop,
    save: noop, restore: noop, beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, quadraticCurveTo: noop, arc: noop, rect: noop,
    stroke: noop, fill: noop, setLineDash: noop, translate: noop, rotate: noop, scale: noop,
    createLinearGradient: () => gradMock, createRadialGradient: () => gradMock,
    measureText: () => ({ width: 40 })
  };
  const view = new ArcadeView({ getContext: () => mockCtx, width: 800, height: 560 });
  const g = ArcadeCore.createRuneCoder({ lessonChars: ['ก', 'ด'], stage: 1, random: true });
  view.renderRuneCoder(g, 2.0);
  assert.equal(view.time, 2.0, 'renderRuneCoder(game, dt) must advance view.time by dt for frame-rate independence');
});

test('Arcade 8-bit Pixel Mode: view.js provides pixel sprite engine with imageSmoothingEnabled=false', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const viewSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/view.js'), 'utf-8');
  const ArcadeView = require('../src/arcade/view.js');

  assert.ok(viewSrc.includes('imageSmoothingEnabled = false'), 'view.js must disable image smoothing for crisp 8-bit pixels');
  const view = new ArcadeView({ getContext: () => ({}), width: 640, height: 360 });
  assert.equal(typeof view.drawPixelSprite, 'function', 'ArcadeView must expose drawPixelSprite() for 8-bit sprite rendering');
});

test('Arcade 8-bit Fullscreen: style.css uses pixelated 100vw/100vh layout and bridge.js provides fullscreen toggle', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const cssSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/style.css'), 'utf-8');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  assert.ok(cssSrc.includes('image-rendering: pixelated'), 'style.css must enforce image-rendering: pixelated');
  assert.ok(cssSrc.includes('100vw') && cssSrc.includes('100vh'), 'style.css must expand game stage to full viewport (100vw x 100vh)');
  assert.ok(bridgeSrc.includes('id="arcade-btn-fullscreen"'), 'bridge.js must include fullscreen toggle button');
  assert.ok(bridgeSrc.includes('requestFullscreen'), 'bridge.js must support Browser Fullscreen API');
  assert.ok(bridgeSrc.includes('640') && bridgeSrc.includes('360'), 'bridge.js must initialize 16:9 640x360 pixel canvas');
});

test('Arcade 16-bit SNES/GBA Upgrade: view.js uses 16x16 shaded pixel sprites and bridge.js reflects 16-BIT RPG', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const viewSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/view.js'), 'utf-8');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  const spriteBlock = viewSrc.match(/hero_elven_0:\s*\[([\s\S]*?)\]/);
  assert.ok(spriteBlock, 'view.js must define hero_elven_0 sprite matrix');
  const rows = spriteBlock[1].match(/'[^']+'/g) || [];
  assert.equal(rows.length, 16, `16-bit hero sprite must have 16 pixel rows, got ${rows.length}`);
  assert.equal(rows[0].length - 2, 16, `16-bit hero sprite must have 16 pixel columns, got ${rows[0].length - 2}`);
  assert.ok(bridgeSrc.includes('16-BIT'), 'bridge.js must reflect 16-BIT RPG branding');
});

test('ArcadeView 16-Bit Side-View: renders all 4 distinct games safely without roundRect/ellipse or per-frame radial gradients', () => {
  const ArcadeView = require('../src/arcade/view.js');
  const noop = () => {};
  let radialCalled = false;
  const gradMock = { addColorStop: noop };
  const legacyCtx = {
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    rect: noop,
    stroke: noop,
    fill: noop,
    setLineDash: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    createLinearGradient: () => gradMock,
    createRadialGradient: () => { radialCalled = true; return gradMock; },
    measureText: () => ({ width: 40 })
  };
  const view = new ArcadeView({ getContext: () => legacyCtx, width: 640, height: 360 });

  // 1. Mario Platformer
  const marioGame = {
    mode: 'platformer',
    gameKey: 'rune_coder',
    submode: 'mario_platformer',
    status: 'playing',
    hearts: 3, maxHearts: 3, score: 50,
    camX: 40, goalX: 1200,
    platforms: [{ x: 0, y: 290, w: 400, h: 70 }],
    questionBlocks: [{ id: 'q1', x: 180, y: 210, w: 28, h: 28, hit: false }],
    springs: [], coins: [{ x: 200, y: 180, collected: false }],
    enemies: [{ x: 260, y: 264, w: 26, h: 26, char: 'ก', defeated: false }],
    projectiles: [],
    hero: { x: 80, y: 262, w: 24, h: 28, vx: 2, vy: 0, facing: 1, onGround: true, invulnTimer: 0 }
  };

  // 2. Shmup Space Shooter
  const shmupGame = {
    mode: 'platformer',
    gameKey: 'crystal_reflector',
    submode: 'shmup_shooter',
    status: 'playing',
    hearts: 3, maxHearts: 3, score: 120,
    defeatedCount: 2, targetDefeats: 10,
    camX: 120, goalX: 1600,
    platforms: [], coins: [], springs: [],
    lasers: [{ x: 240, y: 150, vx: 11, alive: true }],
    asteroids: [{ x: 420, y: 140, w: 24, h: 24, alive: true }],
    enemies: [{ x: 520, y: 110, w: 40, h: 30, char: 'ด', alive: true, defeated: false }],
    projectiles: [{ x: 300, y: 130, color: '#fde047' }],
    hero: { x: 180, y: 150, w: 28, h: 24, vx: 1.6, vy: 0, facing: 1, invulnTimer: 0 }
  };

  // 3. Minecart Runner
  const minecartGame = {
    mode: 'platformer',
    gameKey: 'dungeon_relic',
    submode: 'minecart_runner',
    status: 'playing',
    hearts: 3, maxHearts: 3, score: 90,
    camX: 60, goalX: 1500,
    platforms: [{ x: 0, y: 290, w: 500, h: 70 }],
    stalactites: [{ id: 's1', x: 280, y: 28, w: 30, h: 210 }],
    coins: [{ x: 220, y: 240, collected: false }],
    springs: [],
    enemies: [{ x: 380, y: 234, w: 28, h: 56, char: 'า', isGate: true, defeated: false }],
    projectiles: [],
    hero: { x: 120, y: 262, w: 28, h: 28, vx: 3.4, vy: 0, facing: 1, onGround: true, ducking: true, inCart: true, invulnTimer: 0 }
  };

  // 4. Side-View Castle Defense (Pixel Wizard's Bastion)
  const bastionGame = {
    mode: 'mouse_arcade',
    gameKey: 'wizard_bastion',
    viewMode: 'side_view',
    groundY: 288,
    stage: 2,
    status: 'playing',
    phase: 'combat',
    hearts: 3, maxHearts: 3, score: 200,
    defeatedCount: 3, targetDefeats: 10,
    platforms: [{ x: 90, y: 215, w: 120, h: 16 }, { x: 430, y: 215, w: 120, h: 16 }],
    dangerZones: [{ x: 300, y: 276, r: 28, timer: 40, maxTimer: 96, active: false }],
    pickups: [{ x: 160, y: 274, type: 'star', collected: false }],
    enemies: [
      { type: 'slime_fire', color: 'orange', x: 120, y: 272, r: 15, alive: true, shield: 0 },
      { type: 'golem_ice', color: 'blue', x: 480, y: 150, r: 17, alive: true, shield: 1 },
      { type: 'bat_rune', color: 'gold', x: 320, y: 95, r: 15, alive: true, char: 'ส', chars: ['ส'], charIndex: 0 }
    ],
    projectiles: [{ type: 'fire', x: 240, y: 220 }, { type: 'frost', x: 400, y: 160, life: 12 }],
    hero: { x: 320, y: 274, vx: 0, vy: 0, r: 14, facing: 1, onGround: true, aimAngle: -0.4, invulnTimer: 0 },
    crosshair: { x: 460, y: 150, inBounds: true, lastAction: 'frost', feedbackTimer: 6 }
  };

  assert.doesNotThrow(() => view.renderPlatformer(marioGame, 1));
  assert.doesNotThrow(() => view.renderPlatformer(shmupGame, 1));
  assert.doesNotThrow(() => view.renderPlatformer(minecartGame, 1));
  assert.doesNotThrow(() => view.renderMouseArcade(bastionGame, 1));
  assert.strictEqual(radialCalled, false, 'Side-view 16-bit renderers must never call createRadialGradient per frame');
});

test('ArcadeBridge: lobby showcases 4 distinct 16-bit Side-View genres and supports fire key', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  assert.ok(bridgeSrc.includes('นักผจญภัยป่าเอลฟ์'), 'Lobby must include Mario-style Elven Platformer');
  assert.ok(bridgeSrc.includes('ยานพิฆาตคริสตัล'), 'Lobby must include Gradius-style Space Shooter');
  assert.ok(bridgeSrc.includes('รถรางเหมืองทองคำ'), 'Lobby must include Donkey Kong-style Minecart Rush');
  assert.ok(bridgeSrc.includes('ปราสาทจอมเวทพิกเซล'), 'Lobby must include Side-View Castle Defense');
  assert.ok(bridgeSrc.includes('keysHeld.fire = true'), 'bridge.js must wire Space to keysHeld.fire for shmup_shooter');
});

test('ArcadeBridge & index.html: wires all 5 16-bit Side-View Puzzle modules cleanly', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const indexHtml = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf-8');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');

  const expectedScripts = [
    'src/arcade/puzzle_steam_pipe.js',
    'src/arcade/puzzle_counterweight.js',
    'src/arcade/puzzle_prism.js',
    'src/arcade/puzzle_codebot.js',
    'src/arcade/puzzle_switchyard.js',
    'src/arcade/puzzle_splash_bros.js'
  ];
  for (const s of expectedScripts) {
    assert.ok(indexHtml.includes(s), `index.html must include ${s}`);
  }

  assert.ok(bridgeSrc.includes('โหมดแอ็กชัน-ผจญภัย 16-Bit (4 เกม)'), 'Lobby must show Action-Adventure section');
  assert.ok(bridgeSrc.includes('โหมดฝึกคิดวิเคราะห์ Puzzle 16-Bit (6 เกม)'), 'Lobby must show Puzzle section');
  assert.ok(bridgeSrc.includes("game.mode === 'puzzle_16bit'"), 'bridge.js must handle puzzle_16bit mode');

  // Verify runtime launch of a mock puzzle_16bit module keeps cursor visible and calls render
  const ArcadeView = require('../src/arcade/view.js');
  const ArcadeBridge = require('../src/arcade/bridge.js');
  global.ArcadeView = ArcadeView;

  let rendered = false;
  let updated = false;
  let pointerCalled = false;
  let mouseCalled = false;
  let keyCalled = false;
  let spellCalled = false;

  const mockPuzzleMod = {
    createGame(chars, stage) {
      return {
        mode: 'puzzle_16bit',
        gameKey: 'steam_pipe',
        stage: stage || 1,
        status: 'playing',
        width: 640,
        height: 360,
        lessonChars: chars,
        pointer: { x: 0, y: 0, inBounds: false },
        setPointer() { pointerCalled = true; },
        handleMouseAction() { mouseCalled = true; },
        handleKeyAction() { keyCalled = true; },
        castSpell() { spellCalled = true; },
        update() { updated = true; },
        drainEvents() { return [{ type: 'queue', x: 100, y: 100, text: 'ok' }]; },
        reset() {},
        nextStage() { this.stage += 1; }
      };
    },
    render() { rendered = true; }
  };

  const listeners = { canvas: {}, window: {} };
  const addedClasses = new Set();
  const mockCtx = {
    fillRect: () => {}, strokeRect: () => {}, fillText: () => {}, strokeText: () => {},
    save: () => {}, restore: () => {}, beginPath: () => {}, closePath: () => {},
    moveTo: () => {}, lineTo: () => {}, arc: () => {}, stroke: () => {}, fill: () => {},
    setLineDash: () => {}, roundRect: () => {}, rect: () => {}
  };
  const mockCanvas = {
    getContext: () => mockCtx,
    width: 640,
    height: 360,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }),
    classList: {
      add: (c) => addedClasses.add(c),
      remove: (c) => addedClasses.delete(c)
    },
    addEventListener: (ev, fn) => { listeners.canvas[ev] = fn; }
  };
  const mockElement = {
    id: '', className: '', innerHTML: '', style: {},
    querySelectorAll: () => [], appendChild: () => {}, remove: () => {},
    getContext: () => mockCtx
  };

  global.document = {
    createElement: () => ({ ...mockElement }),
    body: { appendChild: () => {} },
    getElementById: (id) => (id === 'arcade-canvas' ? mockCanvas : { ...mockElement })
  };
  global.window = {
    ArcadePuzzleSteamPipe: mockPuzzleMod,
    addEventListener: (ev, fn) => { listeners.window[ev] = fn; },
    removeEventListener: () => {}
  };
  let rafCb = null;
  global.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  global.cancelAnimationFrame = () => {};

  ArcadeBridge.launchGame('steam_pipe', ['ก', 'ด']);
  assert.ok(ArcadeBridge.activeSession, 'activeSession should be created for steam_pipe');
  assert.equal(addedClasses.has('arcade-canvas--aim'), false, 'puzzle_16bit must NOT hide cursor with arcade-canvas--aim');

  // Exercise canvas mouse, window keydown, and one RAF frame
  listeners.canvas.mousemove({ clientX: 120, clientY: 80 });
  listeners.canvas.mousedown({ button: 0, clientX: 120, clientY: 80, shiftKey: false, preventDefault: () => {} });
  listeners.window.keydown({ code: 'ArrowRight', key: 'ArrowRight', preventDefault: () => {}, stopImmediatePropagation: () => {} });
  listeners.window.keydown({ code: 'KeyG', key: 'ก', preventDefault: () => {}, stopImmediatePropagation: () => {} });
  if (rafCb) rafCb(100);

  assert.equal(pointerCalled, true, 'mousemove must call game.setPointer');
  assert.equal(mouseCalled, true, 'mousedown must call game.handleMouseAction');
  assert.equal(keyCalled, true, 'Arrow keydown must call game.handleKeyAction');
  assert.equal(spellCalled, true, 'Char keydown must call game.castSpell');
  assert.equal(updated, true, 'RAF loop must call game.update');
  assert.equal(rendered, true, 'RAF loop must call activePuzzleMod.render');

  ArcadeBridge.dispose();
  delete global.window.ArcadePuzzleSteamPipe;
});

test('ArcadeBridge Auto-Fullscreen: enters fullscreen on launchGame, syncs button label, handles rejection, and exits cleanly on close', async () => {
  const ArcadeCore = require('../src/arcade/core.js');
  const ArcadeView = require('../src/arcade/view.js');
  const ArcadeBridge = require('../src/arcade/bridge.js');

  assert.equal(typeof ArcadeBridge.requestAutoFullscreen, 'function', 'ArcadeBridge must expose requestAutoFullscreen()');

  global.ArcadeCore = ArcadeCore;
  global.ArcadeView = ArcadeView;

  const mockCtx = {
    fillRect: () => {}, strokeRect: () => {}, fillText: () => {}, strokeText: () => {},
    save: () => {}, restore: () => {}, beginPath: () => {}, closePath: () => {},
    moveTo: () => {}, lineTo: () => {}, arc: () => {}, stroke: () => {}, fill: () => {},
    setLineDash: () => {}, roundRect: () => {}, rect: () => {}
  };
  const mockCanvas = {
    getContext: () => mockCtx,
    width: 640,
    height: 360,
    classList: { add: () => {}, remove: () => {} }
  };

  let fsRequestedOn = null;
  let fsRequestCalls = 0;
  let exitFsCalls = 0;
  let fsMode = 'resolve'; // 'resolve' | 'reject' | 'throw'
  const docListeners = {};
  const createdContainers = [];
  const elementsById = {
    'arcade-canvas': mockCanvas,
    'arcade-btn-fullscreen': { id: 'arcade-btn-fullscreen', textContent: '⛶ เต็มจอ', onclick: null },
    'arcade-btn-lobby': { id: 'arcade-btn-lobby', onclick: null },
    'arcade-game-exit': { id: 'arcade-game-exit', onclick: null },
    'arcade-btn-reset': { id: 'arcade-btn-reset', onclick: null },
    'arcade-btn-shuffle': { id: 'arcade-btn-shuffle', onclick: null },
    'arcade-stage-pill': { id: 'arcade-stage-pill', textContent: '' },
    'arcade-stars-pill': { id: 'arcade-stars-pill', textContent: '' }
  };

  const makeMockContainer = () => {
    const el = {
      id: '',
      className: '',
      innerHTML: '',
      style: {},
      querySelectorAll: () => [],
      appendChild: () => {},
      remove: () => {},
      requestFullscreen() {
        fsRequestCalls++;
        fsRequestedOn = el;
        if (fsMode === 'throw') throw new Error('Fullscreen blocked');
        if (fsMode === 'reject') return Promise.reject(new Error('Fullscreen denied'));
        global.document.fullscreenElement = el;
        return Promise.resolve();
      }
    };
    createdContainers.push(el);
    return el;
  };

  global.document = {
    fullscreenElement: null,
    webkitFullscreenElement: null,
    documentElement: {
      requestFullscreen() {
        fsRequestCalls++;
        fsRequestedOn = global.document.documentElement;
        return Promise.resolve();
      }
    },
    createElement: () => makeMockContainer(),
    body: { appendChild: () => {} },
    getElementById: (id) => elementsById[id] || { id, textContent: '', remove: () => {}, onclick: null },
    addEventListener: (ev, fn) => { docListeners[ev] = fn; },
    removeEventListener: () => {},
    exitFullscreen() {
      exitFsCalls++;
      global.document.fullscreenElement = null;
      return Promise.reject(new Error('Exit fullscreen rejected safely'));
    }
  };
  global.window = {
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  global.requestAnimationFrame = () => 1;
  global.cancelAnimationFrame = () => {};

  // 1. launchGame auto-requests fullscreen on the mounted overlay container
  let exitedCallbackCalled = false;
  ArcadeBridge.launchGame('rune_coder', ['ก', 'ด'], () => { exitedCallbackCalled = true; });
  assert.equal(fsRequestCalls, 1, 'launchGame must automatically request fullscreen once');
  assert.equal(fsRequestedOn, createdContainers[0], 'requestFullscreen must target the mounted game overlay container');

  // 2. Already in fullscreen -> requestAutoFullscreen returns false without re-requesting
  assert.equal(ArcadeBridge.requestAutoFullscreen(createdContainers[0]), false, 'Should return false when already in fullscreen');
  assert.equal(fsRequestCalls, 1, 'Should not call requestFullscreen again when already fullscreen');

  // 3. fullscreenchange syncs button label between ⤢ ย่อจอ and ⛶ เต็มจอ
  assert.equal(typeof docListeners.fullscreenchange, 'function', 'launchGame must attach fullscreenchange listener on document');
  global.document.fullscreenElement = createdContainers[0];
  docListeners.fullscreenchange();
  assert.equal(elementsById['arcade-btn-fullscreen'].textContent, '⤢ ย่อจอ', 'Button label must show ⤢ ย่อจอ in fullscreen');

  global.document.fullscreenElement = null;
  docListeners.fullscreenchange();
  assert.equal(elementsById['arcade-btn-fullscreen'].textContent, '⛶ เต็มจอ', 'Button label must show ⛶ เต็มจอ after exiting fullscreen');

  // 4. Switching to lobby does NOT force exitFullscreen prematurely
  global.document.fullscreenElement = createdContainers[0];
  elementsById['arcade-btn-lobby'].onclick();
  assert.equal(exitFsCalls, 0, 'Switching to lobby should not force exitFullscreen');
  ArcadeBridge.closeLobby();

  // 5. Rejected Promise and sync throw from requestFullscreen never throw unhandled errors
  global.document.fullscreenElement = null;
  fsMode = 'reject';
  assert.doesNotThrow(() => ArcadeBridge.launchGame('rune_coder', ['ก', 'ด'], () => { exitedCallbackCalled = true; }));
  await new Promise((r) => setImmediate(r)); // flush microtasks to ensure no unhandledRejection

  fsMode = 'throw';
  assert.doesNotThrow(() => ArcadeBridge.requestAutoFullscreen(createdContainers[createdContainers.length - 1]));

  // 6. Clicking close button (✕ ออกจากเกม) cleanly exits fullscreen (even if exitFullscreen rejects)
  global.document.fullscreenElement = createdContainers[createdContainers.length - 1];
  assert.equal(typeof elementsById['arcade-game-exit'].onclick, 'function');
  elementsById['arcade-game-exit'].onclick();
  await new Promise((r) => setImmediate(r));
  assert.equal(exitFsCalls, 1, 'Clicking arcade-game-exit must call document.exitFullscreen()');
  assert.equal(exitedCallbackCalled, true, 'onExit callback must be invoked on close');
  assert.equal(ArcadeBridge.activeSession, null, 'activeSession must be cleared on close');
});

test('Browser global scope: all index.html arcade scripts load without SyntaxError and launch all 9 distinct games', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');

  const rootDir = path.join(__dirname, '..');
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

  // Parse all <script src="src/arcade/..."> tags from index.html in exact order
  const scriptRegex = /<script\s+[^>]*src=["'](src\/arcade\/[^"'?]+)(?:\?[^"']*)?["'][^>]*><\/script>/gi;
  const scriptRelPaths = [];
  let match;
  while ((match = scriptRegex.exec(indexHtml)) !== null) {
    scriptRelPaths.push(match[1]);
  }

  assert.ok(scriptRelPaths.length >= 10, `Expected at least 10 arcade scripts in index.html, found ${scriptRelPaths.length}`);

  const mockGrad = { addColorStop: () => {} };
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    imageSmoothingEnabled: false,
    fillRect: () => {},
    strokeRect: () => {},
    clearRect: () => {},
    fillText: () => {},
    strokeText: () => {},
    measureText: () => ({ width: 20 }),
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    clip: () => {},
    stroke: () => {},
    fill: () => {},
    setLineDash: () => {},
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => mockGrad
  };

  const makeMockEl = (id = '') => ({
    id,
    className: '',
    innerHTML: '',
    textContent: '',
    style: {},
    width: 640,
    height: 360,
    onclick: null,
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }),
    querySelectorAll: () => [],
    querySelector: () => null,
    appendChild: () => {},
    remove: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  });

  const mockCanvas = makeMockEl('arcade-canvas');

  // Shared browser-like global sandbox with NO module / exports
  const sandbox = {
    console,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    JSON,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    performance: { now: () => 0 },
    AbortController: global.AbortController,
    document: {
      fullscreenElement: null,
      webkitFullscreenElement: null,
      documentElement: makeMockEl('html'),
      body: { appendChild: () => {} },
      createElement: () => makeMockEl('div'),
      getElementById: (id) => (id === 'arcade-canvas' ? mockCanvas : makeMockEl(id)),
      addEventListener: () => {},
      removeEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const context = vm.createContext(sandbox);

  // Load every arcade script in exact index.html order into ONE shared browser global scope
  for (const relPath of scriptRelPaths) {
    const fullPath = path.join(rootDir, relPath);
    const code = fs.readFileSync(fullPath, 'utf8');
    vm.runInContext(code, context, { filename: relPath });
  }

  // Verify all expected globals registered cleanly on window
  assert.ok(sandbox.ArcadeCore, 'window.ArcadeCore must be defined');
  assert.ok(sandbox.ArcadePlatformer, 'window.ArcadePlatformer must be defined');
  assert.ok(sandbox.ArcadeMouseQuest, 'window.ArcadeMouseQuest must be defined');
  assert.ok(sandbox.ArcadePuzzleSteamPipe, 'window.ArcadePuzzleSteamPipe must be defined');
  assert.ok(sandbox.ArcadePuzzleCounterweight, 'window.ArcadePuzzleCounterweight must be defined');
  assert.ok(sandbox.ArcadePuzzlePrism, 'window.ArcadePuzzlePrism must be defined');
  assert.ok(sandbox.ArcadePuzzleCodeBot, 'window.ArcadePuzzleCodeBot must be defined');
  assert.ok(sandbox.ArcadePuzzleSwitchyard, 'window.ArcadePuzzleSwitchyard must be defined');
  assert.ok(sandbox.ArcadePuzzleSplashBros, 'window.ArcadePuzzleSplashBros must be defined');
  assert.ok(sandbox.ArcadeView, 'window.ArcadeView must be defined');
  assert.ok(sandbox.ArcadeBridge, 'window.ArcadeBridge must be defined');

  const Bridge = sandbox.ArcadeBridge;
  const lessonChars = ['ก', 'ด', 'า', 'ส'];

  const expectedGames = [
    { key: 'rune_coder', check: (s) => assert.equal(s.game.submode, 'mario_platformer') },
    { key: 'crystal_reflector', check: (s) => assert.equal(s.game.submode, 'shmup_shooter') },
    { key: 'dungeon_relic', check: (s) => assert.equal(s.game.submode, 'minecart_runner') },
    { key: 'wizard_bastion', check: (s) => assert.equal(s.game.mode, 'mouse_arcade') },
    { key: 'steam_pipe', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzleSteamPipe); } },
    { key: 'counterweight_bridge', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzleCounterweight); } },
    { key: 'prism_cavern', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzlePrism); } },
    { key: 'codebot_steps', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzleCodeBot); } },
    { key: 'pixel_switchyard', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzleSwitchyard); } },
    { key: 'splash_bros', check: (s) => { assert.equal(s.game.mode, 'puzzle_16bit'); assert.equal(s.activePuzzleMod, sandbox.ArcadePuzzleSplashBros); } }
  ];

  const launchedKeys = new Set();
  for (const spec of expectedGames) {
    Bridge.launchGame(spec.key, lessonChars);
    assert.ok(Bridge.activeSession, `launchGame('${spec.key}') must create activeSession`);
    assert.equal(Bridge.activeSession.gameKey, spec.key);
    assert.ok(Bridge.activeSession.game, `launchGame('${spec.key}') must create game instance`);
    spec.check(Bridge.activeSession);
    launchedKeys.add(spec.key);
    Bridge.dispose();
  }

  assert.equal(launchedKeys.size, 10, 'All 10 distinct games must launch cleanly');
});
