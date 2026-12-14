const test = require('node:test');
const assert = require('node:assert/strict');

const ArcadePuzzlePrism = require('../src/arcade/puzzle_prism.js');

function createMinimalMockCtx() {
  const calls = [];
  const record = (name) => (...args) => { calls.push({ name, args }); };
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    save: record('save'),
    restore: record('restore'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    clearRect: record('clearRect'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    stroke: record('stroke'),
    fill: record('fill'),
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    setLineDash: record('setLineDash')
    // Intentionally omits roundRect, ellipse, createRadialGradient
  };
}

test('ArcadePuzzlePrism exports UMD contract createGame and render', () => {
  assert.equal(typeof ArcadePuzzlePrism.createGame, 'function');
  assert.equal(typeof ArcadePuzzlePrism.render, 'function');

  const game = ArcadePuzzlePrism.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'prism_cavern');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(typeof game.pointer.x, 'number');
  assert.equal(typeof game.pointer.y, 'number');
  assert.equal(typeof game.pointer.inBounds, 'boolean');
  assert.equal(typeof game.hintMessage.text, 'string');
  assert.equal(typeof game.hintMessage.timer, 'number');

  // Contract methods
  for (const method of [
    'update',
    'setPointer',
    'handleMouseAction',
    'handleKeyAction',
    'castSpell',
    'drainEvents',
    'reset',
    'nextStage',
    'randomizeStage',
    'traceBeam'
  ]) {
    assert.equal(typeof game[method], 'function', `game.${method} must be a function`);
  }
});

test('createGame falls back to default Thai lessonChars when invalid input given', () => {
  const g1 = ArcadePuzzlePrism.createGame([], 1);
  assert.deepEqual(g1.lessonChars, ['ก', 'ด', 'า', 'ส']);

  const g2 = ArcadePuzzlePrism.createGame(null, 2);
  assert.deepEqual(g2.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(g2.stage, 2);
});

test('Every generated stage (1..8 + randomizeStage) is 100% guaranteed solvable', () => {
  const chars = ['ก', 'ด', 'า', 'ส', 'ฟ', 'ห'];
  for (let stage = 1; stage <= 8; stage++) {
    const game = ArcadePuzzlePrism.createGame(chars, stage);
    assert.equal(game.status, 'playing', `Stage ${stage} must start in playing status`);
    assert.ok(game.mirrors.length >= 2, `Stage ${stage} must have at least 2 mirrors`);
    assert.ok(game.prisms.length >= 1, `Stage ${stage} must have at least 1 prism`);
    assert.ok(game.getCloudyCrystals().length >= 1, `Stage ${stage} must start with at least 1 cloudy crystal`);

    // Must NOT start already won
    assert.equal(game.status, 'playing');

    // Apply all solution angles and polish all cloudy crystals -> MUST win!
    for (const m of game.mirrors) {
      m.angle = m.solutionAngle;
    }
    for (const p of game.getCloudyCrystals()) {
      const res = game.castSpell(p.cloudyChar);
      assert.equal(res.hit, true, `Stage ${stage} castSpell(${p.cloudyChar}) must polish crystal`);
    }
    game.traceBeam();
    assert.equal(game.beamHitsReceiver, true, `Stage ${stage} solved configuration must hit receiver`);
    assert.equal(game.status, 'won', `Stage ${stage} solved configuration must win`);
  }

  // Test randomizeStage multiple times
  const randGame = ArcadePuzzlePrism.createGame(chars, 3);
  for (let i = 0; i < 6; i++) {
    randGame.randomizeStage();
    assert.equal(randGame.status, 'playing');
    for (const m of randGame.mirrors) {
      m.angle = m.solutionAngle;
    }
    for (const p of randGame.getCloudyCrystals()) {
      randGame.castSpell(p.cloudyChar);
    }
    assert.equal(randGame.beamHitsReceiver, true, `Randomized run ${i} must hit receiver when solved`);
    assert.equal(randGame.status, 'won', `Randomized run ${i} must win when solved`);
  }
});

test('Mirror rotation via Left-Click, Right-Click, Shift+Left-Click, and Keyboard redirects laser beam', () => {
  const game = ArcadePuzzlePrism.createGame(['ก', 'ด', 'า', 'ส'], 1);
  const firstMirror = game.mirrors[0];
  const center = game.getCellCenter(firstMirror.col, firstMirror.row);

  const initialAngle = firstMirror.angle;
  const initialSegments = JSON.stringify(game.beamSegments);

  // Left-click rotates mirror
  const leftRes = game.handleMouseAction(0, center.x, center.y);
  assert.equal(leftRes.handled, true);
  assert.equal(leftRes.rotated, true);
  assert.notEqual(firstMirror.angle, initialAngle);
  assert.notEqual(JSON.stringify(game.beamSegments), initialSegments);

  // Right-click rotates it back
  const rightRes = game.handleMouseAction(2, center.x, center.y);
  assert.equal(rightRes.handled, true);
  assert.equal(rightRes.rotated, true);
  assert.equal(firstMirror.angle, initialAngle);

  // Shift + Left-Click acts as Right-Click
  const shiftRes = game.handleMouseAction(0, center.x, center.y, { shiftKey: true });
  assert.equal(shiftRes.handled, true);
  assert.equal(shiftRes.rotated, true);
  assert.notEqual(firstMirror.angle, initialAngle);

  // Middle click ignored
  const midRes = game.handleMouseAction(1, center.x, center.y);
  assert.equal(midRes.handled, false);

  // Keyboard arrow navigation + Space rotates selected mirror
  game.cursorCol = 0;
  game.cursorRow = 0;
  for (let c = 0; c < firstMirror.col; c++) game.handleKeyAction('ArrowRight');
  for (let r = 0; r < firstMirror.row; r++) game.handleKeyAction('ArrowDown');
  assert.equal(game.cursorCol, firstMirror.col);
  assert.equal(game.cursorRow, firstMirror.row);

  const beforeKeyAngle = firstMirror.angle;
  const keyRes = game.handleKeyAction(' ');
  assert.equal(keyRes.handled, true);
  assert.equal(keyRes.rotated, true);
  assert.notEqual(firstMirror.angle, beforeKeyAngle);
});

test('Cloudy crystal blocks laser beam until polished via castSpell(char), then beam reaches receiver and wins', () => {
  const game = ArcadePuzzlePrism.createGame(['a', 's', 'd', 'f'], 1);

  // Align all mirrors to their solution angles first
  for (const m of game.mirrors) {
    m.angle = m.solutionAngle;
  }
  game.traceBeam();

  // Because at least one prism is still cloudy, beam must be blocked and game not won yet
  const cloudyList = game.getCloudyCrystals();
  assert.ok(cloudyList.length >= 1);
  assert.equal(game.beamHitsReceiver, false, 'Cloudy crystal must block beam from reaching receiver');
  assert.equal(game.status, 'playing', 'Game must not win while cloudy crystals block the beam');

  // Wrong character should not polish any crystal
  const wrongRes = game.castSpell('z');
  assert.equal(wrongRes.hit, false);
  assert.equal(game.getCloudyCrystals().length, cloudyList.length);

  // Polish each cloudy crystal with its matching lessonChar (case-insensitive for ASCII)
  for (const p of cloudyList) {
    const res = game.castSpell(p.cloudyChar.toUpperCase());
    assert.equal(res.hit, true);
    assert.equal(p.cloudyChar, null);
    assert.equal(p.polished, true);
  }

  assert.equal(game.getCloudyCrystals().length, 0);
  assert.equal(game.beamHitsReceiver, true);
  assert.equal(game.status, 'won');
  assert.ok(game.score > 0);

  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'unlock'), 'Polishing must emit unlock event');
  assert.ok(events.some(e => e.type === 'victory'), 'Winning must emit victory event');
  assert.equal(game.drainEvents().length, 0, 'drainEvents must clear queue');
});

test('reset() and nextStage() transition cleanly and update() advances timers', () => {
  const game = ArcadePuzzlePrism.createGame(['ก', 'ด', 'า', 'ส'], 1);
  game.setPointer(120, 140, true);
  assert.equal(game.pointer.x, 120);
  assert.equal(game.pointer.y, 140);
  assert.equal(game.pointer.inBounds, true);

  game.hintMessage = { text: 'test', timer: 10 };
  game.update({}, 16.667);
  assert.ok(game.hintMessage.timer < 10);

  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');

  game.score = 300;
  game.reset();
  assert.equal(game.score, 0);
  assert.equal(game.status, 'playing');
});

test('render(ctx, view, game, dt) draws safely on minimal headless mock canvas without roundRect/ellipse/createRadialGradient', () => {
  const game = ArcadePuzzlePrism.createGame(['ก', 'ด', 'า', 'ส'], 2);
  game.setPointer(200, 150, true);

  const ctx = createMinimalMockCtx();
  assert.doesNotThrow(() => {
    ArcadePuzzlePrism.render(ctx, null, game, 16.667);
  });

  assert.ok(ctx.calls.some(c => c.name === 'fillRect'), 'render should draw rectangles');
  assert.ok(ctx.calls.some(c => c.name === 'stroke'), 'render should stroke laser beam/mirrors');
  assert.ok(ctx.calls.some(c => c.name === 'fillText'), 'render should draw HUD and crystal badges');

  // Verify won state also renders cleanly
  for (const m of game.mirrors) m.angle = m.solutionAngle;
  for (const p of game.getCloudyCrystals()) game.castSpell(p.cloudyChar);
  assert.equal(game.status, 'won');

  assert.doesNotThrow(() => {
    ArcadePuzzlePrism.render(ctx, null, game, 16.667);
  });
});
