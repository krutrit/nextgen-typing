const test = require('node:test');
const assert = require('node:assert/strict');

const SplashBros = require('../src/arcade/puzzle_splash_bros.js');

function createMockCtx() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    fill() {},
    stroke() {},
    fillText() {},
    setLineDash() {}
  };
}

test('Splash Flip Bros: creates 16-bit side-view beach puzzle with hero, platforms, raft barrels & targets', () => {
  const game = SplashBros.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'splash_bros');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.ok(game.platforms.length >= 2, 'should have starting and destination islands/piers');
  assert.ok(game.targets.length >= 1, 'should have at least one target to splash');
  assert.ok(game.barrels.length >= 1, 'should have water-balloon barrels on raft');
});

test('Splash Flip Bros: holding press spins hero in slow-motion; releasing fires splash & applies recoil velocity', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  const startAngle = game.hero.angle;
  const startY = game.hero.y;

  // Hold press (Left-Click down or Space down)
  game.handlePressStart();
  assert.equal(game.hero.holding, true);
  assert.ok(game.hero.vy < 0, 'holding press should hop hero into air');

  for (let i = 0; i < 12; i++) game.update({}, 1);
  assert.notEqual(game.hero.angle, startAngle, 'hero should rotate while holding');
  assert.ok(game.hero.y < startY, 'hero should lift off pier during hold');

  // Release press -> fires water bullet & applies recoil impulse
  const ammoBefore = game.ammo;
  const res = game.handlePressRelease();
  assert.equal(res.fired, true);
  assert.equal(game.hero.holding, false);
  assert.equal(game.bullets.length, 1);
  assert.equal(game.ammo, ammoBefore - 1);
  // Recoil should push hero opposite to bullet direction
  const b = game.bullets[0];
  assert.ok(b.vx * game.hero.vx <= 0 || b.vy * game.hero.vy <= 0, 'recoil must oppose bullet direction');
});

test('Splash Flip Bros: water bullet hitting red barrel triggers splash blast knocking nearby targets', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  const barrel = game.barrels[0];
  const target = game.targets[0];
  // Position target near barrel to test blast physics
  target.x = barrel.x + 24;
  target.y = barrel.y;
  target.shieldChar = null;

  game.bullets.push({ x: barrel.x, y: barrel.y, vx: 8, vy: 0, r: 6, alive: true, mega: false });
  game.update({}, 1);

  assert.equal(barrel.exploded, true, 'barrel should explode on hit');
  assert.equal(target.alive, false, 'nearby unshielded target should be knocked out by blast');
});

test('Splash Flip Bros: castSpell(char) breaks shielded target rune or refills ammo', () => {
  const game = SplashBros.createGame(['ก', 'ด', 'า'], 2);
  game.ammo = 0;
  const shielded = game.targets.find((t) => t.shieldChar);
  if (shielded) {
    const ch = shielded.shieldChar;
    const res = game.castSpell(ch);
    assert.equal(res.hit, true);
    assert.equal(shielded.shieldChar, null, 'shield should be removed by typing lesson char');
    assert.ok(game.ammo > 0, 'casting rune spell should also refill water ammo');
  } else {
    const res = game.castSpell('ก');
    assert.equal(res.hit, true);
    assert.ok(game.ammo > 0, 'typing lesson char should refill water tank');
  }
});

test('Splash Flip Bros: falling into water splashes & safely resets hero to pier without game over', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  game.hero.x = 300;
  game.hero.y = game.waterY + 30;
  game.update({}, 1);

  assert.equal(game.status, 'playing', 'falling into water should retry cleanly');
  assert.ok(game.hero.y < game.waterY, 'hero should respawn back on starting pier');
  assert.ok(game.ammo === game.maxAmmo, 'respawn refills ammo');
});

test('Splash Flip Bros: knocking out all targets wins stage and nextStage advances', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  for (const t of game.targets) t.alive = false;
  game.update({}, 1);
  assert.equal(game.status, 'won');

  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');
  assert.ok(game.targets.some((t) => t.alive));
});

test('Splash Flip Bros: right-click quick-resets stage and render() draws cleanly on mock canvas', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  game.ammo = 0;
  game.handleMouseAction(2, 100, 100, {});
  assert.equal(game.ammo, game.maxAmmo, 'right-click quick-reset refills ammo and resets stage');

  const ctx = createMockCtx();
  assert.doesNotThrow(() => {
    SplashBros.render(ctx, null, game, 1);
  });
});

test('Splash Flip Bros: computeAimRay extends full screen to reach distant barrels/targets (not stubbed at 95px)', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  const target = game.targets[0];
  // Aim hero directly at the distant right-side target (> 350px away)
  game.hero.angle = Math.atan2(target.y - game.hero.y, target.x - game.hero.x);
  const ray = SplashBros.computeAimRay(game);
  assert.ok(ray.dist >= 300, `laser ray must reach distant targets (got ${ray.dist}px)`);
  assert.equal(ray.hitType, 'target', 'ray aimed at target should lock onto target');
});

test('Splash Flip Bros: hero has squash/stretch, recoil kickback, limb animation & targets ragdoll-tumble when hit', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  const initialLimb = game.hero.limbPhase;
  game.handlePressStart();
  for (let i = 0; i < 6; i++) game.update({}, 1);
  assert.ok(game.hero.limbPhase > initialLimb, 'hero limbPhase should animate during jump/spin');

  game.handlePressRelease();
  assert.ok(game.hero.recoilTimer > 0, 'blaster recoilTimer should trigger on shot');
  assert.notEqual(game.hero.scaleX, 1, 'squash-and-stretch should deform on shot/recoil');

  // Hit target -> enters ragdoll knockback tumble
  const target = game.targets[0];
  target.shieldChar = null;
  game.bullets.push({ x: target.x, y: target.y, vx: 14, vy: 0, r: 6, alive: true, mega: false });
  game.update({}, 1);
  assert.equal(target.alive, false);
  assert.equal(target.knockback, true, 'hit target should tumble with ragdoll knockback');
});

test('Splash Flip Bros: holding triggers Bullet-Time slow-motion and slows spin further when laser locks on target', () => {
  const game = SplashBros.createGame(['ก', 'ด'], 1);
  // 1. Aim at empty sky while holding -> true Bullet-Time slow-mo & gentle spin
  game.hero.angle = -Math.PI / 2;
  game.handlePressStart();
  const angleBeforeSky = game.hero.angle;
  game.update({}, 1);
  const skyDelta = Math.abs(game.hero.angle - angleBeforeSky);
  assert.ok(game.slowMoFactor <= 0.18, `holding must engage strong slow-motion (got ${game.slowMoFactor})`);
  assert.ok(skyDelta > 0 && skyDelta <= 0.045, `spin speed must be gentle for kids (got ${skyDelta})`);

  // 2. Aim directly at target while holding -> extra aim-assist slowdown!
  const target = game.targets[0];
  game.hero.angle = Math.atan2(target.y - game.hero.y, target.x - game.hero.x);
  const angleBeforeLock = game.hero.angle;
  game.update({}, 1);
  const lockDelta = Math.abs(game.hero.angle - angleBeforeLock);
  assert.ok(lockDelta < skyDelta, `spin should slow down further when locked on target (${lockDelta} < ${skyDelta})`);
});
