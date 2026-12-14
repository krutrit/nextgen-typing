const test = require('node:test');
const assert = require('node:assert/strict');

const Counterweight = require('../src/arcade/puzzle_counterweight.js');

function createMockCtx() {
  const calls = [];
  const record = (name) => (...args) => { calls.push({ name, args }); };
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save: record('save'),
    restore: record('restore'),
    translate: record('translate'),
    rotate: record('rotate'),
    scale: record('scale'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    rect: record('rect'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    clearRect: record('clearRect'),
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    setLineDash: record('setLineDash'),
    // Intentionally omit roundRect, ellipse, and createRadialGradient to verify compatibility
    createRadialGradient() {
      throw new Error('createRadialGradient must NOT be called in 16-bit puzzle renderer');
    }
  };
}

test('Counterweight Bridge: UMD export and unified puzzle contract', () => {
  assert.equal(typeof Counterweight.createGame, 'function');
  assert.equal(typeof Counterweight.render, 'function');

  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'counterweight_bridge');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.ok(game.pointer && typeof game.pointer.x === 'number' && typeof game.pointer.y === 'number');
  assert.ok(game.hintMessage && typeof game.hintMessage.text === 'string');

  for (const fn of [
    'update', 'setPointer', 'handleMouseAction', 'handleKeyAction',
    'castSpell', 'drainEvents', 'reset', 'nextStage', 'randomizeStage'
  ]) {
    assert.equal(typeof game[fn], 'function', `game.${fn} must be a function`);
  }
});

test('Counterweight Bridge: fallback lessonChars when input is empty or invalid', () => {
  const g1 = Counterweight.createGame([], 1);
  assert.deepEqual(g1.lessonChars, ['ก', 'ด', 'า', 'ส']);
  const g2 = Counterweight.createGame(null, 2);
  assert.deepEqual(g2.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(g2.stage, 2);
});

test('Counterweight Bridge: stages 1..6 and randomizeStage are guaranteed solvable', () => {
  const chars = ['ก', 'ด', 'า', 'ส', 'ว'];
  for (let stage = 1; stage <= 6; stage++) {
    const game = Counterweight.createGame(chars, stage);
    assert.equal(game.stage, stage);
    assert.ok(game.targetWeight > 0, 'targetWeight must be positive');
    assert.equal(game.rightWeight, game.targetWeight);
    assert.ok(Array.isArray(game.trayWeights) && game.trayWeights.length >= 4);
    assert.ok(Array.isArray(game.solutionWeights) && game.solutionWeights.length >= 1);

    const sum = game.solutionWeights.reduce((acc, w) => acc + w, 0);
    assert.equal(sum, game.targetWeight, `Stage ${stage} solutionWeights must sum to targetWeight`);

    const trayKgSet = new Set(game.trayWeights.map(w => w.kg));
    for (const w of game.solutionWeights) {
      assert.ok(trayKgSet.has(w), `Solution weight ${w} kg must exist in trayWeights`);
    }

    // Verify each tray weight has a lessonChars rune
    for (const tw of game.trayWeights) {
      assert.ok(chars.includes(tw.char), `Tray weight rune '${tw.char}' must come from lessonChars`);
    }
  }

  const randGame = Counterweight.createGame(chars, 2);
  randGame.randomizeStage();
  const randSum = randGame.solutionWeights.reduce((acc, w) => acc + w, 0);
  assert.equal(randSum, randGame.targetWeight, 'Randomized stage must remain solvable');
});

test('Counterweight Bridge: castSpell conjures matching weight onto left pan', () => {
  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.leftWeight, 0);
  assert.equal(game.placedWeights.length, 0);

  const firstTray = game.trayWeights[0];
  const ok = game.castSpell(firstTray.char);
  assert.equal(ok, true);
  assert.equal(game.placedWeights.length, 1);
  assert.equal(game.leftWeight, firstTray.kg);

  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'unlock'), 'castSpell should emit an unlock event');

  // Unknown char returns false and does not place a weight
  const bad = game.castSpell('ฮ');
  assert.equal(bad, false);
  assert.equal(game.placedWeights.length, 1);
});

test('Counterweight Bridge: left-click tray places weight, right-click & Shift+Left-Click remove weight', () => {
  const game = Counterweight.createGame(['a', 's', 'd', 'f'], 2);
  const w0 = game.trayWeights[0];
  const w1 = game.trayWeights[1];

  // Left-click tray item 0
  const placed0 = game.handleMouseAction(0, w0.x + w0.w / 2, w0.y + w0.h / 2, { shiftKey: false });
  assert.equal(placed0, true);
  assert.equal(game.placedWeights.length, 1);
  assert.equal(game.leftWeight, w0.kg);

  // Left-click tray item 1
  const placed1 = game.handleMouseAction(0, w1.x + w1.w / 2, w1.y + w1.h / 2, { shiftKey: false });
  assert.equal(placed1, true);
  assert.equal(game.placedWeights.length, 2);
  assert.equal(game.leftWeight, w0.kg + w1.kg);

  // Middle-click is ignored
  const mid = game.handleMouseAction(1, w0.x + w0.w / 2, w0.y + w0.h / 2, {});
  assert.equal(mid, false);
  assert.equal(game.placedWeights.length, 2);

  // Right-click removes last weight
  const removedRight = game.handleMouseAction(2, 320, 180, {});
  assert.equal(removedRight, true);
  assert.equal(game.placedWeights.length, 1);
  assert.equal(game.leftWeight, w0.kg);

  // Shift + Left-Click also removes weight
  const removedShift = game.handleMouseAction(0, 320, 180, { shiftKey: true });
  assert.equal(removedShift, true);
  assert.equal(game.placedWeights.length, 0);
  assert.equal(game.leftWeight, 0);
});

test('Counterweight Bridge: unbalanced crossing bounces Knight back with friendly Thai hint and zero heart loss', () => {
  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 1);
  // Left is 0 kg < targetWeight -> unbalanced ("ซ้ายเบาไป!")
  assert.equal(game.balanced, false);

  // Walk Knight right onto bridge
  for (let i = 0; i < 60; i++) {
    game.update({ right: true }, 1);
    if (game.knight.bouncing) break;
  }

  assert.equal(game.knight.bouncing, true, 'Unbalanced bridge must bounce the Knight back');
  assert.equal(game.status, 'playing', 'Unbalanced bounce must not lose the game');
  assert.equal(game.hearts, 3, 'Zero heart loss on unbalanced bounce');
  assert.ok(game.hintMessage.text.includes('ซ้ายเบาไป!'), `Expected light hint, got: ${game.hintMessage.text}`);

  // Let bounce settle back on left cliff
  for (let i = 0; i < 80; i++) {
    game.update({}, 1);
  }
  assert.equal(game.knight.bouncing, false);
  assert.ok(game.knight.x <= 135, 'Knight should return to left cliff after bounce');

  // Now overload left side (> rightWeight) -> "ซ้ายหนักไป!"
  const heaviest = game.trayWeights.reduce((a, b) => (b.kg > a.kg ? b : a));
  while (game.leftWeight <= game.rightWeight) {
    game.castSpell(heaviest.char);
  }
  assert.ok(game.leftWeight > game.rightWeight);
  assert.equal(game.balanced, false);

  for (let i = 0; i < 60; i++) {
    game.update({ right: true }, 1);
    if (game.knight.bouncing) break;
  }
  assert.equal(game.knight.bouncing, true);
  assert.equal(game.hearts, 3, 'Zero heart loss on heavy bounce');
  assert.ok(game.hintMessage.text.includes('ซ้ายหนักไป!'), `Expected heavy hint, got: ${game.hintMessage.text}`);
});

test('Counterweight Bridge: balanced bridge flattens and Knight crosses to Castle Flag to win', () => {
  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 2);

  // Solve using solutionWeights via castSpell
  for (const kg of game.solutionWeights) {
    const item = game.trayWeights.find(w => w.kg === kg);
    assert.ok(item, `Tray item for ${kg} kg should exist`);
    assert.equal(game.castSpell(item.char), true);
  }

  assert.equal(game.leftWeight, game.rightWeight);
  assert.equal(game.balanced, true);

  // Update a few frames so tiltAngle settles near 0
  for (let i = 0; i < 30; i++) game.update({}, 1);
  assert.ok(Math.abs(game.tiltAngle) < 0.05, 'Balanced seesaw beam must flatten near 0 rad');

  // Walk Knight across using ArrowRight
  for (let i = 0; i < 300; i++) {
    game.update({ right: true }, 1);
    if (game.status === 'won') break;
  }

  assert.equal(game.status, 'won', 'Balanced crossing must reach Castle Flag and win');
  assert.ok(game.score > 0, 'Winning must award score');
  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'win' || e.type === 'victory'), 'Winning must emit win/victory event');

  // Advance to nextStage
  const prevStage = game.stage;
  game.nextStage();
  assert.equal(game.stage, prevStage + 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.placedWeights.length, 0);
});

test('Counterweight Bridge: clicking right-side CROSS trigger walks Knight across when balanced', () => {
  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 1);
  for (const kg of game.solutionWeights) {
    const item = game.trayWeights.find(w => w.kg === kg);
    game.castSpell(item.char);
  }
  assert.equal(game.balanced, true);

  // Click the right-side CROSS trigger
  const trigger = game.crossTrigger;
  assert.ok(trigger);
  const clicked = game.handleMouseAction(0, trigger.x + trigger.w / 2, trigger.y + trigger.h / 2, {});
  assert.equal(clicked, true);

  for (let i = 0; i < 300; i++) {
    game.update({}, 1);
    if (game.status === 'won') break;
  }
  assert.equal(game.status, 'won', 'Clicking CROSS trigger should walk Knight to victory');
});

test('Counterweight Bridge: render works safely on minimal headless mock canvas without createRadialGradient/roundRect/ellipse', () => {
  const game = Counterweight.createGame(['ก', 'ด', 'า', 'ส'], 1);
  game.setPointer(200, 290, true);
  game.castSpell(game.trayWeights[0].char);
  game.update({}, 1);

  const ctx = createMockCtx();
  const mockView = { ctx, width: 640, height: 360 };

  assert.doesNotThrow(() => {
    Counterweight.render(ctx, mockView, game, 1);
  });

  assert.ok(ctx.calls.some(c => c.name === 'fillRect'), 'Renderer must draw rectangles');
  assert.ok(ctx.calls.some(c => c.name === 'rotate'), 'Renderer must rotate seesaw beam');
  assert.ok(ctx.calls.some(c => c.name === 'fillText'), 'Renderer must draw HUD and weight labels');

  // Verify bottom guide bar text is rendered
  const textCalls = ctx.calls.filter(c => c.name === 'fillText').map(c => String(c.args[0]));
  assert.ok(
    textCalls.some(t => t.includes('พิมพ์อักษรเสกลูกตุ้ม') && t.includes('เดินข้ามสะพาน')),
    'Renderer must draw bottom Thai guide bar'
  );
});
