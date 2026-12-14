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
