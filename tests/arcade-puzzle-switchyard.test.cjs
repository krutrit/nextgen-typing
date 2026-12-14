const test = require('node:test');
const assert = require('node:assert/strict');

const Switchyard = require('../src/arcade/puzzle_switchyard.js');

function createMinimalMockCanvasCtx() {
  const calls = [];
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() { calls.push(['save']); },
    restore() { calls.push(['restore']); },
    fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    strokeRect(x, y, w, h) { calls.push(['strokeRect', x, y, w, h]); },
    beginPath() { calls.push(['beginPath']); },
    closePath() { calls.push(['closePath']); },
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); },
    fill() { calls.push(['fill']); },
    stroke() { calls.push(['stroke']); },
    fillText(text, x, y) { calls.push(['fillText', String(text), x, y]); }
  };
}

test('createGame initializes unified puzzle_16bit contract, 3 lanes, stations, switches, and lessonChars fallback', () => {
  const game = Switchyard.createGame(['ก', 'ด', 'า', 'ส'], 1);

  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'pixel_switchyard');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.deepEqual(game.pointer, { x: 320, y: 180, inBounds: false });
  assert.deepEqual(game.hintMessage, { text: '', timer: 0 });
  assert.deepEqual(game.lanes, [110, 180, 250]);
  assert.equal(game.stations.length, 3);
  assert.deepEqual(game.stations.map(s => s.color), ['red', 'blue', 'gold']);
  assert.equal(game.switches.length, 2, 'Stage 1 should have 2 track switches');
  assert.equal(game.targetDeliveries, 6, 'Stage 1 targetDeliveries should be 4 + stage * 2');
  assert.equal(game.deliveredCount, 0);
  assert.equal(game.trains.length, 1, 'Stage starts with 1 emerging steam train');

  // Fallback lessonChars and higher stage switch counts
  const fallbackStage3 = Switchyard.createGame([], 3);
  assert.deepEqual(fallbackStage3.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(fallbackStage3.switches.length, 4, 'Stage 3+ should have 4 track switches');
  assert.equal(fallbackStage3.targetDeliveries, 10);
});

test('Switch toggles via Left-Click, castSpell(char) with bonus points, and keyboard arrows + Space/Enter', () => {
  const game = Switchyard.createGame(['ฟ', 'ห', 'ก', 'ด'], 1);
  const sw0 = game.switches[0];
  const sw1 = game.switches[1];

  assert.equal(sw0.active, false);
  assert.equal(sw0.char, 'ฟ');

  // Left-click directly on switch 0
  const leftRes = game.handleMouseAction(0, sw0.x, game.lanes[sw0.fromLane]);
  assert.equal(leftRes.handled, true);
  assert.equal(leftRes.action, 'switch');
  assert.equal(sw0.active, true);

  // castSpell flips matching switch and awards bonus points
  const scoreBefore = game.score;
  const spellRes = game.castSpell(sw0.char);
  assert.equal(spellRes.hit, true);
  assert.equal(spellRes.switchId, sw0.id);
  assert.equal(sw0.active, false, 'castSpell should toggle switch 0 back to false');
  assert.ok(game.score > scoreBefore, 'castSpell should award bonus points');

  // Keyboard navigation + Space toggles switch 1
  game.selectedSwitch = 0;
  const navRes = game.handleKeyAction('ArrowRight');
  assert.equal(navRes.handled, true);
  assert.equal(game.selectedSwitch, 1);

  assert.equal(sw1.active, false);
  const spaceRes = game.handleKeyAction('Space');
  assert.equal(spaceRes.handled, true);
  assert.equal(sw1.active, true);

  const enterRes = game.handleKeyAction('Enter');
  assert.equal(enterRes.handled, true);
  assert.equal(sw1.active, false);

  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'switch_toggle'));
  assert.ok(events.some(e => e.type === 'spell_switch'));
  assert.equal(game.drainEvents().length, 0, 'drainEvents should clear queue');
});

test('Right-Click (and Shift+Left-Click) toggles red signal light and safely stops approaching train', () => {
  const game = Switchyard.createGame(['a', 's', 'd', 'f'], 1);
  const sw0 = game.switches[0];
  const train = game.trains[0];

  // Position train just before sw0 on its fromLane
  train.lane = sw0.fromLane;
  train.y = game.lanes[sw0.fromLane];
  train.x = sw0.x - 32;
  train.stopped = false;

  // Right-click on switch 0 turns signal red
  const sigRes = game.handleMouseAction(2, sw0.x, game.lanes[sw0.fromLane]);
  assert.equal(sigRes.handled, true);
  assert.equal(sigRes.action, 'signal');
  assert.equal(sw0.signalRed, true);

  const frozenX = train.x;
  for (let i = 0; i < 20; i++) {
    game.update({}, 1);
  }
  assert.equal(train.stopped, true, 'Train must pause safely at red signal');
  assert.equal(train.x, frozenX, 'Stopped train must not advance past red signal');

  // Shift + Left-Click toggles signal back to green
  const greenRes = game.handleMouseAction(0, sw0.x, game.lanes[sw0.fromLane], { shiftKey: true });
  assert.equal(greenRes.handled, true);
  assert.equal(greenRes.action, 'signal');
  assert.equal(sw0.signalRed, false);

  game.update({}, 1);
  assert.equal(train.stopped, false, 'Train should resume once signal turns green');
  assert.ok(train.x > frozenX, 'Resumed train should move forward');
});

test('Routing trains to matching color stations increments deliveredCount and wins stage', () => {
  const game = Switchyard.createGame(['ก', 'ด', 'า', 'ส'], 1);
  const sw0 = game.switches[0]; // lane 1 -> lane 0 (red)
  const sw1 = game.switches[1]; // lane 1 -> lane 2 (gold)

  // Test diverting a red train via sw0 to lane 0 (red station)
  const redTrain = game.trains[0];
  redTrain.color = 'red';
  redTrain.lane = 1;
  redTrain.y = game.lanes[1];
  redTrain.x = sw0.x - 10;
  sw0.active = true;

  for (let i = 0; i < 450 && !redTrain.delivered; i++) {
    game.update({}, 1);
  }
  assert.equal(redTrain.delivered, true);
  assert.equal(redTrain.lane, 0, 'Active switch 0 must divert train onto lane 0 (red)');
  assert.equal(game.deliveredCount, 1);
  assert.equal(game.hearts, 3);
  assert.ok(game.score >= 100);

  // Deliver remaining trains to reach targetDeliveries and win
  game.deliveredCount = game.targetDeliveries - 1;
  game.trains = [];
  const finalTrain = game._spawnTrain('gold', 1);
  sw0.active = false;
  sw1.active = true; // divert lane 1 -> lane 2 (gold)

  for (let i = 0; i < 650 && game.status === 'playing'; i++) {
    game.update({}, 1);
  }
  assert.equal(finalTrain.delivered, true);
  assert.equal(finalTrain.lane, 2);
  assert.equal(game.deliveredCount, game.targetDeliveries);
  assert.equal(game.status, 'won');

  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'victory'));
});

test('Wrong station arrival costs 1 heart with friendly Thai hint and loses at 0 hearts', () => {
  const game = Switchyard.createGame(['ก', 'ด', 'า', 'ส'], 1);

  // Send a red train straight into lane 1 (blue station)
  const t1 = game.trains[0];
  t1.color = 'red';
  t1.lane = 1;
  t1.y = game.lanes[1];
  t1.x = 560;

  for (let i = 0; i < 20 && !t1.delivered; i++) {
    game.update({}, 1);
  }

  assert.equal(t1.delivered, true);
  assert.equal(t1.wrongStation, true);
  assert.equal(game.hearts, 2);
  assert.equal(game.status, 'playing');
  assert.equal(game.hintMessage.text, 'ตู้สีแดงต้องไปสถานีแดง!');

  // Lose remaining 2 hearts -> game status becomes 'lost'
  for (let miss = 0; miss < 2; miss++) {
    game.trains = [];
    const bad = game._spawnTrain('gold', 1);
    bad.x = 562;
    for (let i = 0; i < 20 && !bad.delivered; i++) {
      game.update({}, 1);
    }
  }
  assert.equal(game.hearts, 0);
  assert.equal(game.status, 'lost');
});

test('reset, nextStage, randomizeStage, and setPointer maintain valid state', () => {
  const game = Switchyard.createGame(['ก', 'ด', 'า', 'ส'], 1);
  game.setPointer(123, 210, true);
  assert.deepEqual(game.pointer, { x: 123, y: 210, inBounds: true });

  game.score = 450;
  game.hearts = 1;
  game.reset();
  assert.equal(game.score, 0);
  assert.equal(game.hearts, 3);
  assert.equal(game.status, 'playing');
  assert.equal(game.stage, 1);

  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.switches.length, 3);
  assert.equal(game.targetDeliveries, 8);

  const prevChars = game.switches.map(s => s.char);
  game.randomizeStage();
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.notDeepEqual(game.switches.map(s => s.char), prevChars, 'randomizeStage should rotate switch chars');
});

test('render draws 16-bit viaduct, tracks, switches, trains, HUD, and guide bar safely on minimal mock canvas', () => {
  const game = Switchyard.createGame(['ก', 'ด', 'า', 'ส'], 2);
  game.setPointer(205, 180, true);
  game.switches[0].active = true;
  game.switches[1].signalRed = true;
  game.trains[0].stopped = true;
  game.hintMessage = { text: 'ตู้สีแดงต้องไปสถานีแดง!', timer: 60 };

  const ctx = createMinimalMockCanvasCtx();
  assert.doesNotThrow(() => {
    Switchyard.render(ctx, { width: 640, height: 360 }, game, 1);
  });

  const textCalls = ctx.calls.filter(c => c[0] === 'fillText').map(c => c[1]);
  assert.ok(textCalls.some(t => t.includes('🖱️ซ้าย สับราง')), 'Bottom guide bar text must be rendered');
  assert.ok(textCalls.some(t => t.includes('ด่าน 2')), 'Stage HUD must be rendered');
  assert.ok(textCalls.some(t => t.includes('ตู้สีแดงต้องไปสถานีแดง!')), 'Hint banner must be rendered');
  assert.ok(ctx.calls.some(c => c[0] === 'fillRect'), 'Must draw 16-bit pixel rectangles');

  // Also verify won/lost overlay renders cleanly
  game.status = 'won';
  assert.doesNotThrow(() => {
    Switchyard.render(ctx, { width: 640, height: 360 }, game, 1);
  });
});
