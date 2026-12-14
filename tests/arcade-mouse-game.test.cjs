const test = require('node:test');
const assert = require('node:assert/strict');

const ArcadeMouseQuest = require('../src/arcade/mouse_quest.js');

test('createGame initializes wizard_bastion state, lessonChars fallback, and gentle stage 1 roster', () => {
  const game = ArcadeMouseQuest.createGame(['ก', 'ด', 'า'], 1);
  assert.equal(game.mode, 'mouse_arcade');
  assert.equal(game.gameKey, 'wizard_bastion');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.equal(game.combo, 0);
  assert.equal(game.defeatedCount, 0);
  assert.equal(game.targetDefeats, 8);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า']);
  assert.ok(['move', 'combat', 'rune'].includes(game.phase));
  assert.equal(game.hero.x, 320);
  assert.equal(game.hero.y, 200);
  assert.equal(game.hero.r, 14);
  assert.equal(game.pillars.length, 0, 'Stage 1 should have 0 pillars for gentle onboarding');

  // Stage 1 starts with 1 slime_fire, 1 golem_ice, 1 bat_rune spaced safely away from hero
  const types = game.enemies.map(e => e.type);
  assert.ok(types.includes('slime_fire'), 'Stage 1 must spawn slime_fire');
  assert.ok(types.includes('golem_ice'), 'Stage 1 must spawn golem_ice');
  assert.ok(types.includes('bat_rune'), 'Stage 1 must spawn bat_rune');
  for (const e of game.enemies) {
    const dist = Math.hypot(e.x - game.hero.x, e.y - game.hero.y);
    assert.ok(dist >= 100, `Enemy ${e.type} must spawn with safe spacing from hero (got ${dist})`);
  }

  // Fallback lessonChars when empty/invalid
  const fallbackGame = ArcadeMouseQuest.createGame([], 2);
  assert.deepEqual(fallbackGame.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(fallbackGame.targetDefeats, 10);
  assert.ok(fallbackGame.pillars.length >= 2 && fallbackGame.pillars.length <= 4, 'Stage 2+ must spawn 2-4 stone pillars');
});

test('4-way Arrow movement clamps inside arena bounds and collides with stone pillars', () => {
  const game = ArcadeMouseQuest.createGame(['a', 's'], 1);
  game.enemies = []; // isolate movement

  // Move left to wall
  for (let i = 0; i < 200; i++) game.update({ left: true, right: false, up: false, down: false }, 1);
  assert.equal(game.hero.x, 32);
  assert.equal(game.hero.facing, -1);

  // Move right to wall
  for (let i = 0; i < 300; i++) game.update({ left: false, right: true, up: false, down: false }, 1);
  assert.equal(game.hero.x, 608);
  assert.equal(game.hero.facing, 1);

  // Move up to top wall
  for (let i = 0; i < 200; i++) game.update({ left: false, right: false, up: true, down: false }, 1);
  assert.equal(game.hero.y, 56);

  // Move down to bottom wall
  for (let i = 0; i < 200; i++) game.update({ left: false, right: false, up: false, down: true }, 1);
  assert.equal(game.hero.y, 316);

  // Pillar collision on stage 2
  const stage2 = ArcadeMouseQuest.createGame(['a', 's'], 2);
  stage2.enemies = [];
  const p = stage2.pillars[0];
  // Place hero just left of pillar and push right into it
  stage2.hero.x = p.x - stage2.hero.r - 2;
  stage2.hero.y = p.y + p.h / 2;
  for (let i = 0; i < 20; i++) stage2.update({ left: false, right: true, up: false, down: false }, 1);
  assert.ok(stage2.hero.x <= p.x - stage2.hero.r + 0.5, 'Hero must not pass through stone pillar');
});

test('setAim updates crosshair, aimAngle, and Left-Click defeats slime_fire with +8px hitbox forgiveness', () => {
  const game = ArcadeMouseQuest.createGame(['ก', 'ด'], 1);
  const slime = game.enemies.find(e => e.type === 'slime_fire');
  slime.x = 450;
  slime.y = 200;
  game.drainEvents();

  game.setAim(450, 200, true);
  assert.equal(game.crosshair.x, 450);
  assert.equal(game.crosshair.y, 200);
  assert.equal(game.crosshair.inBounds, true);
  assert.ok(Math.abs(game.hero.aimAngle) < 0.01);

  // Click within +8px forgiveness outside slime.r
  const clickX = slime.x + slime.r + 6;
  const clickY = slime.y;
  const res = game.handleMouseAction(0, clickX, clickY, { now: 1000 });
  assert.equal(res.handled, true);
  assert.equal(res.hit, true);
  assert.equal(slime.alive, false);
  assert.equal(game.defeatedCount, 1);
  assert.ok(game.projectiles.some(p => p.type === 'fire'));

  const evs = game.drainEvents();
  assert.ok(evs.some(e => e.type === 'fire'));
  assert.ok(evs.some(e => e.type === 'defeat'));
});

test('Right-Click and Shift+Left-Click defeat golem_ice on stage 1-3; stage 4+ requires Right-Click then Left-Click combo', () => {
  // Stage 1: Right-click defeats directly
  const g1 = ArcadeMouseQuest.createGame(['ก', 'ด'], 1);
  const golem1 = g1.enemies.find(e => e.type === 'golem_ice');
  golem1.x = 200;
  golem1.y = 200;
  const r1 = g1.handleMouseAction(2, 200, 200, { now: 1000 });
  assert.equal(r1.hit, true);
  assert.equal(golem1.alive, false);
  assert.equal(golem1.shield, 0);

  // Stage 2: Shift + Left-Click acts as Right-Click trackpad fallback
  const g2 = ArcadeMouseQuest.createGame(['ก', 'ด'], 2);
  let golem2 = g2.enemies.find(e => e.type === 'golem_ice');
  if (!golem2) {
    golem2 = { id: 'g_test', x: 220, y: 180, vx: 0, vy: 0, r: 16, type: 'golem_ice', color: 'blue', hp: 1, maxHp: 1, shield: 1, char: '', chars: [], charIndex: 0, alive: true, hitFlash: 0, speed: 0.6 };
    g2.enemies.push(golem2);
  }
  const r2 = g2.handleMouseAction(0, golem2.x, golem2.y, { shiftKey: true, now: 2000 });
  assert.equal(r2.action, 'frost');
  assert.equal(r2.hit, true);
  assert.equal(golem2.alive, false);

  // Stage 4: Right-Click breaks blue shield & turns it orange (hp: 1), then Left-Click defeats it
  const g4 = ArcadeMouseQuest.createGame(['ก', 'ด'], 4);
  let golem4 = g4.enemies.find(e => e.type === 'golem_ice');
  if (!golem4) {
    golem4 = { id: 'g_s4', x: 420, y: 180, vx: 0, vy: 0, r: 16, type: 'golem_ice', color: 'blue', hp: 1, maxHp: 1, shield: 1, char: '', chars: [], charIndex: 0, alive: true, hitFlash: 0, speed: 0.7 };
    g4.enemies.push(golem4);
  }
  const breakRes = g4.handleMouseAction(2, golem4.x, golem4.y, { now: 3000 });
  assert.equal(breakRes.hit, true);
  assert.equal(golem4.shield, 0);
  assert.equal(golem4.color, 'orange');
  assert.equal(golem4.hp, 1);
  assert.equal(golem4.alive, true, 'On stage 4+, Right-Click breaks shield without instant defeat');

  const finishRes = g4.handleMouseAction(0, golem4.x, golem4.y, { now: 3200 });
  assert.equal(finishRes.hit, true);
  assert.equal(golem4.alive, false, 'Follow-up Left-Click defeats unshielded orange golem');
});

test('Wrong-button click shows gentle Thai hint without losing hearts, and 120ms debounce blocks double-clicks', () => {
  const game = ArcadeMouseQuest.createGame(['ก', 'ด'], 1);
  const golem = game.enemies.find(e => e.type === 'golem_ice');
  const slime = game.enemies.find(e => e.type === 'slime_fire');
  game.drainEvents();

  // Left-click on shielded ice golem -> hint 'ลองคลิกขวา ❄️'
  const w1 = game.handleMouseAction(0, golem.x, golem.y, { now: 1000 });
  assert.equal(w1.wrongButton, true);
  assert.equal(game.hearts, 3, 'Wrong click must NOT lose hearts');
  assert.equal(game.hintMessage.text, 'ลองคลิกขวา ❄️');
  assert.ok(game.hintMessage.timer > 0);
  assert.ok(game.drainEvents().some(e => e.type === 'wrong_click'));

  // Debounced click within 120ms (at 1050ms) is ignored
  const debounced = game.handleMouseAction(2, slime.x, slime.y, { now: 1050 });
  assert.equal(debounced.handled, false);
  assert.equal(debounced.debounced, true);

  // Right-click on fire slime after 120ms -> hint 'ลองคลิกซ้าย 🔥'
  const w2 = game.handleMouseAction(2, slime.x, slime.y, { now: 1150 });
  assert.equal(w2.wrongButton, true);
  assert.equal(game.hearts, 3);
  assert.equal(game.hintMessage.text, 'ลองคลิกซ้าย 🔥');
});

test('castSpell defeats matching rune enemy (Thai & ASCII case-insensitive), emits lightning, and rune phase slows enemies 0.5x', () => {
  const game = ArcadeMouseQuest.createGame(['ก', 'A'], 1);
  const bat = game.enemies.find(e => e.type === 'bat_rune');
  bat.char = 'A';
  bat.chars = ['A'];
  bat.charIndex = 0;
  game.hearts = 2; // hurt so heart pickup can spawn
  game.drainEvents();

  // Lowercase 'a' matches 'A'
  const res = game.castSpell('a');
  assert.equal(res.hit, true);
  assert.equal(bat.alive, false);
  assert.ok(game.projectiles.some(p => p.type === 'lightning'));
  const evs = game.drainEvents();
  assert.ok(evs.some(e => e.type === 'lightning'));
  assert.ok(evs.some(e => e.type === 'defeat'));

  // Verify 'rune' phase moves enemies at 0.5x speed compared to 'combat' phase
  const gSpeed = ArcadeMouseQuest.createGame(['ก'], 1);
  const testSlime = gSpeed.enemies.find(e => e.type === 'slime_fire');
  gSpeed.enemies = [testSlime];
  testSlime.x = 500;
  testSlime.y = 200;
  gSpeed.phase = 'combat';
  gSpeed.update({}, 1);
  const combatDelta = 500 - testSlime.x;

  testSlime.x = 500;
  testSlime.y = 200;
  gSpeed.phase = 'rune';
  gSpeed.update({}, 1);
  const runeDelta = 500 - testSlime.x;

  assert.ok(combatDelta > 0);
  assert.ok(Math.abs(runeDelta - combatDelta * 0.5) < 0.05, `Expected rune phase delta (${runeDelta}) to be 0.5x combat delta (${combatDelta})`);
});

test('Pickups, hero hurt knockback + 1.8s invulnTimer, loss at 0 hearts, win at targetDefeats, reset & nextStage', () => {
  const game = ArcadeMouseQuest.createGame(['ก', 'ด'], 1);
  game.enemies = [];
  game.hearts = 2;
  game.pickups = [
    { id: 'p1', x: 330, y: 200, r: 10, type: 'star', collected: false, bobPhase: 0 },
    { id: 'p2', x: 332, y: 200, r: 10, type: 'heart', collected: false, bobPhase: 0 }
  ];
  game.update({}, 1);
  assert.equal(game.score, 50);
  assert.equal(game.hearts, 3);
  assert.ok(game.pickups.every(p => p.collected));

  // Hurt hero via enemy contact -> invulnTimer = 108, knockback
  game.enemies = [{
    id: 'e_hurt', x: 325, y: 200, vx: 0, vy: 0, r: 14,
    type: 'slime_fire', color: 'orange', hp: 1, maxHp: 1, shield: 0,
    char: '', chars: [], charIndex: 0, alive: true, hitFlash: 0, speed: 0.5
  }];
  game.drainEvents();
  game.update({}, 1);
  assert.equal(game.hearts, 2);
  assert.equal(game.hero.invulnTimer, 108);
  assert.ok(game.hero.x < 320, 'Hero should be knocked back away from enemy on the right');
  assert.ok(game.drainEvents().some(e => e.type === 'hurt'));

  // Invulnerability prevents immediate second hit
  game.enemies[0].x = game.hero.x;
  game.enemies[0].y = game.hero.y;
  game.update({}, 1);
  assert.equal(game.hearts, 2);

  // Losing all hearts sets status = 'lost'
  game.hero.invulnTimer = 0;
  game.hearts = 1;
  game.update({}, 1);
  assert.equal(game.hearts, 0);
  assert.equal(game.status, 'lost');

  // Reset restores playing state
  game.reset();
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.defeatedCount, 0);

  // Win condition when defeatedCount >= targetDefeats
  game.defeatedCount = game.targetDefeats;
  game.update({}, 1);
  assert.equal(game.status, 'won');

  // nextStage advances stage and targetDefeats
  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.targetDefeats, 10);
  assert.equal(game.status, 'playing');

  // randomizeStage keeps valid playing state
  game.randomizeStage();
  assert.equal(game.status, 'playing');
});

test('ArcadeBridge.clientToVirtual maps 16:9, 21:9 (pillarbox), and 4:3 (letterbox) coordinates accurately', () => {
  const ArcadeBridge = require('../src/arcade/bridge.js');
  assert.equal(typeof ArcadeBridge.clientToVirtual, 'function');

  // 16:9 exact match (1280x720 at left: 100, top: 50)
  const r16_9 = { left: 100, top: 50, width: 1280, height: 720 };
  const center16 = ArcadeBridge.clientToVirtual(r16_9, 100 + 640, 50 + 360, 640, 360);
  assert.ok(Math.abs(center16.x - 320) < 0.5);
  assert.ok(Math.abs(center16.y - 180) < 0.5);
  assert.equal(center16.inBounds, true);

  // 21:9 wide container (1680x720 -> active 16:9 box is 1280x720, pillarbox offsetX = 200)
  const r21_9 = { left: 0, top: 0, width: 1680, height: 720 };
  const leftEdge21 = ArcadeBridge.clientToVirtual(r21_9, 200, 360, 640, 360);
  assert.ok(Math.abs(leftEdge21.x - 0) < 0.5);
  assert.ok(Math.abs(leftEdge21.y - 180) < 0.5);
  assert.equal(leftEdge21.inBounds, true);

  const inPillar21 = ArcadeBridge.clientToVirtual(r21_9, 50, 360, 640, 360);
  assert.equal(inPillar21.x, 0);
  assert.equal(inPillar21.inBounds, false);

  // 4:3 tall container (640x480 -> active 16:9 box is 640x360, letterbox offsetY = 60)
  const r4_3 = { left: 0, top: 0, width: 640, height: 480 };
  const topEdge43 = ArcadeBridge.clientToVirtual(r4_3, 320, 60, 640, 360);
  assert.ok(Math.abs(topEdge43.x - 320) < 0.5);
  assert.ok(Math.abs(topEdge43.y - 0) < 0.5);
  assert.equal(topEdge43.inBounds, true);

  const inLetterbox43 = ArcadeBridge.clientToVirtual(r4_3, 320, 10, 640, 360);
  assert.equal(inLetterbox43.y, 0);
  assert.equal(inLetterbox43.inBounds, false);
});

test('bridge.js prevents contextmenu on canvas only and removes .arcade-canvas--aim cleanly', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const bridgeSrc = fs.readFileSync(path.join(__dirname, '../src/arcade/bridge.js'), 'utf-8');
  assert.ok(/canvas\.addEventListener\(\s*['"]contextmenu['"]/.test(bridgeSrc), 'contextmenu must be attached to canvas');
  assert.ok(!/window\.addEventListener\(\s*['"]contextmenu['"]/.test(bridgeSrc), 'contextmenu must NOT be attached globally to window');
  assert.ok(!/document\.addEventListener\(\s*['"]contextmenu['"]/.test(bridgeSrc), 'contextmenu must NOT be attached globally to document');
  assert.ok(bridgeSrc.includes('arcade-canvas--aim'), 'bridge.js must manage .arcade-canvas--aim class');
});

test('ArcadeView.renderMouseArcade renders wizard_bastion safely on headless mock canvas', () => {
  const ArcadeView = require('../src/arcade/view.js');
  const noop = () => {};
  const gradMock = { addColorStop: noop };
  const mockCtx = {
    fillRect: noop, strokeRect: noop, fillText: noop, strokeText: noop,
    save: noop, restore: noop, beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, arc: noop, rect: noop,
    stroke: noop, fill: noop, translate: noop, scale: noop,
    setLineDash: noop, drawImage: noop, clearRect: noop,
    createLinearGradient: () => gradMock,
    measureText: () => ({ width: 40 })
  };
  const view = new ArcadeView({ getContext: () => mockCtx, width: 640, height: 360 });
  assert.equal(typeof view.renderMouseArcade, 'function');

  const game = ArcadeMouseQuest.createGame(['ก', 'ด', 'า'], 2);
  game.setAim(400, 160, true);
  game.handleMouseAction(0, 400, 160, { now: 1000 });
  game.dangerZones.push({ id: 'dz1', x: 240, y: 220, r: 34, timer: 60, maxTimer: 120, active: false, resolved: false });
  game.hintMessage = { text: 'ลองคลิกขวา ❄️', timer: 60 };

  assert.doesNotThrow(() => view.renderMouseArcade(game, 1));
});
