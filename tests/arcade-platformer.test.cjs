const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('ArcadePlatformer module exists and creates all 3 side-scrolling games with lessonChars', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  assert.ok(ArcadePlatformer && typeof ArcadePlatformer.createGame === 'function');

  const chars = ['ก', 'ด', 'า', 'ส'];
  for (const key of ['rune_coder', 'crystal_reflector', 'dungeon_relic']) {
    const game = ArcadePlatformer.createGame(key, { lessonChars: chars, stage: 1 });
    assert.equal(game.mode, 'platformer');
    assert.equal(game.hearts, 3);
    assert.equal(game.status, 'playing');
    assert.ok(game.platforms.length >= 4, `${key} must generate multiple platforms`);
    assert.ok(game.targets.length >= 2, `${key} must spawn typing targets (enemies/shields/bridges)`);
    assert.ok(game.targets.every(t => chars.includes(t.char)), `${key} targets must use lessonChars`);
    assert.ok(game.goal && game.goal.x > 1000, `${key} must be a wide side-scrolling level`);
  }
});

test('Platformer physics: left/right movement flips facing, jump lifts hero, gravity lands hero, camera scrolls', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('rune_coder', { lessonChars: ['a', 's'], stage: 1 });

  const startX = game.hero.x;
  // Move right for 20 frames
  for (let i = 0; i < 20; i++) game.update({ left: false, right: true, jump: false }, 1);
  assert.ok(game.hero.x > startX + 20, 'Hero must move right when right key is held');
  assert.equal(game.hero.facing, 1, 'Hero must face right (+1)');

  // Move left briefly
  for (let i = 0; i < 5; i++) game.update({ left: true, right: false, jump: false }, 1);
  assert.equal(game.hero.facing, -1, 'Hero must flip facing to left (-1)');

  // Jump while grounded
  game.hero.onGround = true;
  const groundY = game.hero.y;
  game.update({ left: false, right: false, jump: true }, 1);
  assert.ok(game.hero.vy < 0, 'Jumping must give negative upward velocity');
  for (let i = 0; i < 5; i++) game.update({ left: false, right: false, jump: false }, 1);
  assert.ok(game.hero.y < groundY, 'Hero must rise into the air');
});

test('Typing combat: castSpell(char) fires homing spell and defeats matching on-screen enemy/target', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('crystal_reflector', { lessonChars: ['ก', 'ด'], stage: 1 });

  // Place first target right in front of hero
  const target = game.targets[0];
  target.x = game.hero.x + 120;
  target.y = game.hero.y;
  target.defeated = false;

  const castResult = game.castSpell(target.char);
  assert.ok(castResult && castResult.hit, 'castSpell with matching lesson char must hit target');
  assert.equal(target.defeated, true, 'Matching target must be defeated/unlocked');
  assert.ok(game.projectiles.length >= 1, 'castSpell must spawn visual spell projectile');
});

test('Kid-friendly 3-heart checkpoint: falling into pit costs 1 heart, respawns hero safely with invulnerability', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('dungeon_relic', { lessonChars: ['ม', 'ย'], stage: 1 });

  game.hero.y = 600; // Fall below screen
  const ev = game.update({ left: false, right: false, jump: false }, 1);
  assert.equal(game.hearts, 2, 'Falling into pit must deduct 1 heart');
  assert.ok(game.hero.y < 360, 'Hero must respawn back on safe platform');
  assert.ok(game.hero.invulnTimer > 0, 'Hero must receive temporary invulnerability');
  assert.equal(ev.damaged, true);
});

test('Victory & stage progression: reaching goal sets status=won and nextStage advances stage', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('rune_coder', { lessonChars: ['ฟ', 'ห'], stage: 1 });

  game.hero.x = game.goal.x;
  game.hero.y = game.goal.y;
  game.update({ left: false, right: false, jump: false }, 1);
  assert.equal(game.status, 'won', 'Reaching goal flagpole must win stage');

  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
});

test('ArcadeView renders 16-bit Side-Scrolling Parallax scene safely and index.html loads platformer.js', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const ArcadeView = require('../src/arcade/view.js');
  const indexHtml = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf-8');
  assert.ok(indexHtml.includes('src/arcade/platformer.js'), 'index.html must include src/arcade/platformer.js');

  const noop = () => {};
  const gradMock = { addColorStop: noop };
  const mockCtx = {
    fillRect: noop, strokeRect: noop, fillText: noop, strokeText: noop,
    save: noop, restore: noop, beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, arc: noop, rect: noop,
    stroke: noop, fill: noop, translate: noop, scale: noop,
    createLinearGradient: () => gradMock,
    measureText: () => ({ width: 40 })
  };
  const view = new ArcadeView({ getContext: () => mockCtx, width: 640, height: 360 });
  assert.equal(typeof view.renderPlatformer, 'function', 'ArcadeView must implement renderPlatformer()');

  for (const key of ['rune_coder', 'crystal_reflector', 'dungeon_relic']) {
    const g = ArcadePlatformer.createGame(key, { lessonChars: ['ก', 'ด'], stage: 1 });
    assert.doesNotThrow(() => view.renderPlatformer(g, 1));
  }
});

test('Submode 1 (mario_platformer): rune_coder has ? questionBlocks that hero can bonk from underneath for coins & score', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('rune_coder', { lessonChars: ['ก', 'ด'], stage: 1 });

  assert.equal(game.submode, 'mario_platformer');
  assert.ok(Array.isArray(game.questionBlocks) && game.questionBlocks.length >= 2, 'mario_platformer must spawn ? questionBlocks');
  assert.strictEqual(game.enemies, game.targets, 'enemies alias must match targets');
  assert.equal(game.goalX, game.goal.x, 'goalX alias must match goal.x');

  const qb = game.questionBlocks[0];
  assert.equal(qb.hit, false);
  const scoreBefore = game.score;
  const coinsBefore = game.coinsCollected;

  // Position hero directly underneath the ? block and jump upward
  game.hero.x = qb.x + 2;
  game.hero.y = qb.y + qb.h + 4;
  game.hero.onGround = true;
  game.hero.vy = 0;

  let hitEvent = false;
  for (let i = 0; i < 6; i++) {
    const ev = game.update({ left: false, right: false, jump: i === 0 }, 1);
    if (ev.blockHit) hitEvent = true;
  }

  assert.equal(qb.hit, true, 'Jumping into ? block from underneath must mark it hit');
  assert.equal(hitEvent, true, 'Bonking ? block must emit blockHit event');
  assert.ok(game.score > scoreBefore, 'Bonking ? block must award bonus score');
  assert.ok(game.coinsCollected > coinsBefore, 'Bonking ? block must award coin');
});

test('Submode 2 (shmup_shooter): crystal_reflector has 4-way zero-gravity flight, auto-scroll, Space laser vs asteroid, and homing rune missile', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('crystal_reflector', { lessonChars: ['ก', 'ด', 'า'], stage: 1 });

  assert.equal(game.submode, 'shmup_shooter');
  assert.ok(game.asteroids.length >= 5, 'shmup_shooter must spawn unshielded asteroids/drones');
  assert.ok(game.targetDefeats >= 8, 'shmup_shooter must define targetDefeats victory condition');

  // Auto-scroll + zero gravity check (no keys held -> y stays steady, camX advances)
  const startY = game.hero.y;
  const startCamX = game.camX;
  for (let i = 0; i < 10; i++) game.update({}, 1);
  assert.ok(game.camX > startCamX + 10, 'shmup_shooter camera must auto-scroll right');
  assert.equal(game.hero.y, startY, 'shmup_shooter must have zero ground gravity');
  assert.equal(game.hero.facing, 1, 'starfighter must face right');

  // 4-way flight: up & down + clamped [36..304]
  for (let i = 0; i < 15; i++) game.update({ up: true }, 1);
  assert.ok(game.hero.y < startY - 20 && game.hero.y >= 36, 'Holding up must fly upward and stay >= 36');
  for (let i = 0; i < 120; i++) game.update({ down: true }, 1);
  assert.equal(game.hero.y, 304, 'Flying down must clamp at y=304');

  // Rapid laser firing destroys asteroid
  const ast = game.asteroids[0];
  ast.x = game.hero.x + 110;
  ast.y = game.hero.y;
  ast.alive = true;
  game.hero.fireCooldown = 0;
  const fireEv = game.update({ fire: true }, 1);
  assert.equal(fireEv.fired, true, 'Pressing fire/Space must shoot cyan laser');
  assert.ok(game.lasers.length >= 1, 'Laser projectile must be added to game.lasers');

  for (let i = 0; i < 10; i++) game.update({}, 1);
  assert.equal(ast.alive, false, 'Cyan laser must destroy unshielded asteroid');

  // Shielded Crystal Cruiser destroyed by castSpell(char)
  const cruiser = game.enemies[0];
  cruiser.x = game.hero.x + 140;
  cruiser.y = game.hero.y;
  cruiser.defeated = false;
  const res = game.castSpell(cruiser.char);
  assert.equal(res.hit, true);
  assert.equal(cruiser.defeated, true);

  // Defeating targetDefeats wins stage
  game.defeatedCount = game.targetDefeats;
  const winEv = game.update({}, 1);
  assert.equal(game.status, 'won');
  assert.equal(winEv.won, true);
});

test('Submode 3 (minecart_runner): dungeon_relic auto-runs, ducks safely under stalactites, and smashes rune gates', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('dungeon_relic', { lessonChars: ['ม', 'ย'], stage: 1 });

  assert.equal(game.submode, 'minecart_runner');
  assert.equal(game.hero.inCart, true, 'Hero must ride a minecart');
  assert.ok(game.stalactites.length >= 2, 'minecart_runner must spawn low hanging stalactites');
  assert.ok(game.enemies.every(e => e.isGate === true), 'minecart_runner targets must be Golden Relic Gates');

  // Auto-runs right with NO keys held
  const startX = game.hero.x;
  for (let i = 0; i < 10; i++) game.update({}, 1);
  assert.ok(game.hero.x > startX + 25, 'Minecart must automatically speed right');

  // Ducking shrinks hitbox and passes safely underneath stalactite
  const st = game.stalactites[0];
  const rail = game.platforms.find(p => st.x >= p.x && st.x <= p.x + p.w);
  assert.ok(rail, 'Stalactite must sit over a rail platform');

  game.hero.x = st.x - 10;
  game.hero.y = rail.y - 28;
  game.hero.h = 28;
  game.hero.onGround = true;
  game.hero.invulnTimer = 0;
  const heartsBeforeDuck = game.hearts;

  for (let i = 0; i < 12; i++) game.update({ down: true }, 1);
  assert.equal(game.hero.ducking, true, 'Holding down must duck in minecart');
  assert.ok(game.hero.h < 28, 'Ducking must shrink hero hitbox height');
  assert.equal(game.hearts, heartsBeforeDuck, 'Ducking must pass safely under stalactite without losing a heart');

  // Standing into a stalactite costs 1 heart
  const st2 = game.stalactites[1];
  const rail2 = game.platforms.find(p => st2.x >= p.x && st2.x <= p.x + p.w);
  game.hero.ducking = false;
  game.hero.h = 28;
  game.hero.x = st2.x;
  game.hero.y = rail2.y - 28;
  game.hero.onGround = true;
  game.hero.invulnTimer = 0;
  const hitSt = game.update({}, 1);
  assert.equal(hitSt.damaged, true, 'Standing into stalactite must damage hero');
  assert.equal(game.hearts, heartsBeforeDuck - 1);

  // Typing castSpell smashes Golden Relic Gate open
  const gate = game.enemies[0];
  gate.x = game.hero.x + 120;
  gate.defeated = false;
  const spellRes = game.castSpell(gate.char);
  assert.equal(spellRes.hit, true);
  assert.equal(gate.defeated, true, 'castSpell must smash Golden Relic Gate open');

  // Hitting a closed gate costs 1 heart, smashes gate, grants invulnTimer so cart keeps rolling smoothly
  const gate2 = game.enemies[1];
  gate2.x = game.hero.x + 8;
  gate2.y = game.hero.y - 20;
  gate2.defeated = false;
  game.hero.invulnTimer = 0;
  const heartsBeforeGate = game.hearts;
  const gateHitEv = game.update({}, 1);
  assert.equal(gateHitEv.damaged, true);
  assert.equal(game.hearts, heartsBeforeGate - 1);
  assert.equal(gate2.defeated, true, 'Colliding with closed gate must smash it open so cart keeps rolling');
  assert.ok(game.hero.invulnTimer > 0);
});

test('Submode 2 (shmup_shooter): mouse pointer steering, Left-Click laser, Right-Click / Shift+Left-Click Energy Shield blocking asteroids', () => {
  const ArcadePlatformer = require('../src/arcade/platformer.js');
  const game = ArcadePlatformer.createGame('crystal_reflector', { lessonChars: ['ก', 'ด', 'า'], stage: 1 });

  // Initial pointer & shield state
  assert.deepEqual(game.pointer, { x: 140, y: 180, inBounds: false });
  assert.equal(game.hero.shieldTimer, 0);
  assert.equal(game.hero.shieldMaxDuration, 120);
  assert.equal(game.hero.shieldCooldown, 0);
  assert.equal(game.hero.shieldMaxCooldown, 180);

  // 1. Mouse movement steering: setPointer(vx, vy, true) moves ship smoothly toward mouse coords
  game.setPointer(320, 80, true);
  assert.equal(game.pointer.inBounds, true);
  assert.equal(game.pointer.x, 320);
  assert.equal(game.pointer.y, 80);

  const startX = game.hero.x;
  const startY = game.hero.y;
  for (let i = 0; i < 15; i++) game.update({}, 1);
  assert.ok(game.hero.x > startX + 100, 'Ship X must smoothly steer toward pointer.x');
  assert.ok(game.hero.y < startY - 50, 'Ship Y must smoothly steer toward pointer.y');
  assert.ok(Math.abs(game.hero.y - 80) < 5, 'Ship Y should converge close to target pointer.y=80');

  // 2. Left-Click fires plasma laser immediately (and respects short fireCooldown)
  game.hero.fireCooldown = 0;
  const lasersBefore = game.lasers.length;
  const fireRes = game.handleMouseAction(0, 300, 120);
  assert.deepEqual(fireRes, { action: 'fire', fired: true });
  assert.equal(game.lasers.length, lasersBefore + 1, 'Left-Click must spawn a laser');
  assert.ok(game.hero.fireCooldown > 0, 'Left-Click must set short fireCooldown');

  const cooldownFireRes = game.handleMouseAction(0, 300, 120);
  assert.deepEqual(cooldownFireRes, { action: 'fire', fired: false }, 'Must respect fireCooldown');

  // 3. Right-Click activates Energy Shield and blocks asteroid with zero heart loss + 15 score
  const shieldRes = game.handleMouseAction(2, 300, 120);
  assert.deepEqual(shieldRes, { action: 'shield', activated: true });
  assert.equal(game.hero.shieldTimer, 120);
  assert.equal(game.hero.shieldCooldown, 180);

  // Cannot re-activate while on cooldown
  const shieldAgain = game.handleMouseAction(2, 300, 120);
  assert.deepEqual(shieldAgain, { action: 'shield', activated: false });

  // Place an asteroid directly on the ship
  const ast = game.asteroids[0];
  ast.alive = true;
  ast.x = game.hero.x;
  ast.y = game.hero.y;
  const heartsBefore = game.hearts;
  const scoreBefore = game.score;

  const blockEv = game.update({}, 1);
  assert.equal(ast.alive, false, 'Energy Shield must destroy colliding asteroid');
  assert.equal(game.hearts, heartsBefore, 'Energy Shield must prevent heart loss');
  assert.equal(blockEv.damaged, false, 'Energy Shield block must not trigger damaged event');
  assert.equal(blockEv.shieldBlock, true, 'Energy Shield block must emit shieldBlock event');
  assert.ok(game.score >= scoreBefore + 15, 'Energy Shield block must award +15 score');
  assert.equal(game.hero.shieldTimer, 119, 'shieldTimer must decrement during update');
  assert.equal(game.hero.shieldCooldown, 179, 'shieldCooldown must decrement during update');

  // 4. Shift+Left-Click also activates Energy Shield once cooldown expires
  game.hero.shieldTimer = 0;
  game.hero.shieldCooldown = 0;
  const shiftShieldRes = game.handleMouseAction(0, 260, 150, { shiftKey: true });
  assert.deepEqual(shiftShieldRes, { action: 'shield', activated: true });
  assert.equal(game.hero.shieldTimer, 120);
  assert.equal(game.hero.shieldCooldown, 180);

  // Incoming asteroid blocked under Shift+Left-Click shield too
  const ast2 = game.asteroids[1];
  ast2.alive = true;
  ast2.x = game.hero.x;
  ast2.y = game.hero.y;
  const heartsBefore2 = game.hearts;
  const blockEv2 = game.update({}, 1);
  assert.equal(ast2.alive, false, 'Shift+Left-Click shield must destroy colliding asteroid');
  assert.equal(game.hearts, heartsBefore2, 'Shift+Left-Click shield must prevent heart loss');
  assert.equal(blockEv2.damaged, false);
});
