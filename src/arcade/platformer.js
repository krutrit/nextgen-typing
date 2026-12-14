// src/arcade/platformer.js - 16-bit Side-View Multi-Genre Arcade Engine
// Powers 3 genuinely distinct 16-bit Side-View genres:
//   1. rune_coder        -> 'mario_platformer' (Classic Super Mario World Platformer + ? Blocks)
//   2. crystal_reflector -> 'shmup_shooter'    (Gradius-style 4-Way Space/Sky Shooter + Lasers + Homing Rune Missiles)
//   3. dungeon_relic     -> 'minecart_runner'  (Donkey Kong Country-style High-Speed Minecart Runner + Duck + Relic Gates)
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

(function () {
'use strict';

const VIEW_W = 640;
const VIEW_H = 360;
const GROUND_Y = 290;

const SUBMODE_MAP = {
  rune_coder: 'mario_platformer',
  crystal_reflector: 'shmup_shooter',
  dungeon_relic: 'minecart_runner'
};

const BIOME_MAP = {
  rune_coder: 'elven_glade',
  crystal_reflector: 'crystal_spire',
  dungeon_relic: 'sun_temple'
};

function pickChar(chars, idx) {
  const pool = (Array.isArray(chars) && chars.length > 0) ? chars : ['ก', 'ด', 'า', 'ส'];
  return pool[idx % pool.length];
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// ============================================================================
// LEVEL GENERATORS (One per 16-bit Side-View Genre)
// ============================================================================

function generateMarioLevel(lessonChars, stage) {
  const segments = Math.min(11, 6 + Math.floor(stage * 0.8));
  const platforms = [];
  const coins = [];
  const springs = [];
  const questionBlocks = [];
  const targets = [];

  // Starting safe landing zone with an immediate ? Block
  platforms.push({ x: 0, y: GROUND_Y, w: 260, h: 70, kind: 'ground' });
  questionBlocks.push({
    id: 'qb_start',
    x: 154,
    y: GROUND_Y - 76,
    w: 28,
    h: 28,
    hit: false,
    reward: 'coin',
    bumpTimer: 0
  });

  let cursorX = 260;
  let charIdx = 0;

  for (let s = 0; s < segments; s++) {
    // Kid-friendly jumpable gap
    const gap = 54 + ((s * 17 + stage * 11) % 28);
    cursorX += gap;

    const segW = 196 + ((s * 29 + stage * 13) % 70);
    const elevOffset = s % 2 === 1 ? -18 : 0;
    const groundY = clamp(GROUND_Y + elevOffset, 210, GROUND_Y);

    platforms.push({ x: cursorX, y: groundY, w: segW, h: VIEW_H - groundY, kind: 'ground' });

    // Floating brick platform
    const floatW = 92;
    const floatX = cursorX + Math.floor((segW - floatW) / 2);
    const floatY = groundY - 72;
    platforms.push({ x: floatX, y: floatY, w: floatW, h: 16, kind: 'float' });

    // Golden ? Block reachable by jumping from the ground
    questionBlocks.push({
      id: `qb_${s}`,
      x: cursorX + 36,
      y: groundY - 76,
      w: 28,
      h: 28,
      hit: false,
      reward: s % 3 === 2 ? 'star' : 'coin',
      bumpTimer: 0
    });

    // Coins arc above floating platform
    for (let c = 0; c < 3; c++) {
      coins.push({
        id: `c_${s}_${c}`,
        x: floatX + 16 + c * 28,
        y: floatY - 22,
        collected: false
      });
    }

    // Bounce spring on alternating segments
    if (s % 2 === 0) {
      springs.push({
        x: cursorX + segW - 44,
        y: groundY - 12,
        w: 24,
        h: 12,
        bounceTimer: 0
      });
    }

    // Patrolling Forest Slime carrying a lesson character
    const ch = pickChar(lessonChars, charIdx++);
    const patrolMin = cursorX + 42;
    const patrolMax = cursorX + segW - 42;
    targets.push({
      id: `t_${s}`,
      kind: 'slime',
      char: ch,
      x: cursorX + Math.floor(segW * 0.62),
      y: groundY - 26,
      w: 26,
      h: 26,
      minX: patrolMin,
      maxX: Math.max(patrolMin + 10, patrolMax),
      vx: 0.75 * (s % 2 === 0 ? -1 : 1),
      defeated: false
    });

    cursorX += segW;
  }

  // Final Victory Goal Platform
  cursorX += 56;
  const goalPlatW = 240;
  platforms.push({ x: cursorX, y: GROUND_Y, w: goalPlatW, h: 70, kind: 'ground' });

  const goal = {
    x: cursorX + 120,
    y: GROUND_Y - 56,
    w: 32,
    h: 56
  };

  return {
    worldWidth: cursorX + goalPlatW,
    platforms,
    coins,
    springs,
    questionBlocks,
    targets,
    asteroids: [],
    stalactites: [],
    targetDefeats: 0,
    goal
  };
}

function generateShmupLevel(lessonChars, stage) {
  const worldWidth = 2200 + stage * 260;
  const targetDefeats = 8 + stage * 2;
  const platforms = [];
  const coins = [];
  const targets = [];
  const asteroids = [];

  // Scenic sky/space sector markers (non-colliding in 4-way flight; keeps platforms >= 4)
  for (let i = 0; i < 6; i++) {
    platforms.push({
      x: i * 380,
      y: VIEW_H - 12,
      w: 160,
      h: 12,
      kind: 'sky_marker'
    });
  }

  // Unshielded orange asteroids / drones destroyable by Spacebar cyan lasers
  const asteroidCount = 12 + stage * 3;
  for (let i = 0; i < asteroidCount; i++) {
    const ax = 360 + i * Math.floor((worldWidth - 520) / asteroidCount) + ((i * 23) % 45);
    const ay = 52 + ((i * 67 + stage * 31) % 232);
    asteroids.push({
      id: `ast_${i}`,
      kind: i % 3 === 0 ? 'mini_drone' : 'asteroid',
      x: ax,
      y: ay,
      w: 26,
      h: 26,
      vx: -(1.1 + ((i % 3) * 0.32) + stage * 0.08),
      vy: ((i % 3) - 1) * 0.28,
      alive: true
    });
  }

  // Shielded Crystal Cruisers carrying lessonChars (destroyed by castSpell homing missile)
  const cruiserCount = Math.max(6, 5 + stage * 2);
  for (let i = 0; i < cruiserCount; i++) {
    const ch = pickChar(lessonChars, i);
    const cx = 440 + i * Math.floor((worldWidth - 620) / cruiserCount);
    const baseY = 64 + ((i * 79 + stage * 29) % 210);
    targets.push({
      id: `cruiser_${i}`,
      kind: 'cruiser',
      shielded: true,
      char: ch,
      x: cx,
      y: baseY,
      baseY,
      phase: i * 1.1,
      w: 34,
      h: 28,
      minX: 0,
      maxX: worldWidth,
      vx: -(0.85 + stage * 0.08),
      defeated: false
    });
  }

  // Floating star coins in space
  for (let i = 0; i < 14; i++) {
    coins.push({
      id: `sc_${i}`,
      x: 300 + i * 145,
      y: 70 + ((i * 53) % 210),
      collected: false
    });
  }

  const goal = {
    x: worldWidth - 160,
    y: 120,
    w: 44,
    h: 120
  };

  return {
    worldWidth,
    platforms,
    coins,
    springs: [],
    questionBlocks: [],
    targets,
    asteroids,
    stalactites: [],
    targetDefeats,
    goal
  };
}

function generateMinecartLevel(lessonChars, stage) {
  const segments = Math.min(11, 7 + Math.floor(stage * 0.7));
  const platforms = [];
  const coins = [];
  const stalactites = [];
  const targets = [];

  // Starting safe mine track
  platforms.push({ x: 0, y: GROUND_Y, w: 320, h: 70, kind: 'rail' });

  let cursorX = 320;
  let charIdx = 0;

  for (let s = 0; s < segments; s++) {
    // Jumpable mine rail gap
    const gap = 64 + ((s * 19 + stage * 9) % 28);
    cursorX += gap;

    const segW = 260 + ((s * 31 + stage * 13) % 80);
    const elevOffset = s % 3 === 1 ? -16 : 0;
    const groundY = clamp(GROUND_Y + elevOffset, 230, GROUND_Y);

    platforms.push({ x: cursorX, y: groundY, w: segW, h: VIEW_H - groundY, kind: 'rail' });

    // Arc of gold coins over the gap
    for (let c = 0; c < 3; c++) {
      coins.push({
        id: `mc_${s}_${c}`,
        x: cursorX - gap + Math.floor((gap / 4) * (c + 1)),
        y: groundY - 46 - (c === 1 ? 16 : 0),
        collected: false
      });
    }

    // Low hanging cave stalactite: bottom sits at groundY - 20
    // Standing hero (h=28 -> top at groundY - 28) hits it; ducking hero (h=16 -> top at groundY - 16) clears it safely!
    stalactites.push({
      id: `st_${s}`,
      x: cursorX + 58,
      y: groundY - 72,
      w: 30,
      h: 52
    });

    // Locked Golden Relic Gate on the track carrying a lesson character
    const ch = pickChar(lessonChars, charIdx++);
    targets.push({
      id: `gate_${s}`,
      kind: 'relic_gate',
      isGate: true,
      char: ch,
      x: cursorX + Math.floor(segW * 0.68),
      y: groundY - 56,
      w: 28,
      h: 56,
      minX: cursorX + Math.floor(segW * 0.68),
      maxX: cursorX + Math.floor(segW * 0.68),
      vx: 0,
      defeated: false
    });

    cursorX += segW;
  }

  // Final Mine Exit Platform
  cursorX += 64;
  const goalPlatW = 260;
  platforms.push({ x: cursorX, y: GROUND_Y, w: goalPlatW, h: 70, kind: 'rail' });

  const goal = {
    x: cursorX + 130,
    y: GROUND_Y - 56,
    w: 36,
    h: 56
  };

  return {
    worldWidth: cursorX + goalPlatW,
    platforms,
    coins,
    springs: [],
    questionBlocks: [],
    targets,
    asteroids: [],
    stalactites,
    targetDefeats: 0,
    goal
  };
}

function generateLevelBySubmode(submode, lessonChars, stage) {
  if (submode === 'shmup_shooter') return generateShmupLevel(lessonChars, stage);
  if (submode === 'minecart_runner') return generateMinecartLevel(lessonChars, stage);
  return generateMarioLevel(lessonChars, stage);
}

// ============================================================================
// GAME FACTORY
// ============================================================================

function createGame(gameKey = 'rune_coder', options = {}) {
  const lessonChars = (Array.isArray(options.lessonChars) && options.lessonChars.length > 0)
    ? options.lessonChars
    : ['ก', 'ด', 'า', 'ส'];

  const submode = SUBMODE_MAP[gameKey] || 'mario_platformer';
  const biome = BIOME_MAP[gameKey] || 'elven_glade';

  const game = {
    mode: 'platformer',
    type: gameKey,
    gameKey,
    submode,
    biome,
    lessonChars,
    stage: options.stage || 1,
    status: 'playing', // 'playing' | 'won' | 'lost'
    hearts: 3,
    maxHearts: 3,
    score: 0,
    coinsCollected: 0,
    defeatedCount: 0,
    targetDefeats: 0,
    worldWidth: 1600,
    cameraX: 0,
    tick: 0,
    platforms: [],
    coins: [],
    springs: [],
    questionBlocks: [],
    targets: [],
    asteroids: [],
    stalactites: [],
    lasers: [],
    projectiles: [],
    pointer: { x: 140, y: 180, inBounds: false },
    goal: { x: 1400, y: GROUND_Y - 56, w: 32, h: 56 },
    hero: {
      x: 64,
      y: GROUND_Y - 28,
      w: 24,
      h: 28,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: 6,
      invulnTimer: 0,
      safeX: 64,
      safeY: GROUND_Y - 28,
      inCart: false,
      ducking: false,
      fireCooldown: 0,
      shieldTimer: 0,
      shieldMaxDuration: 120,
      shieldCooldown: 0,
      shieldMaxCooldown: 180
    },

    // Compatibility aliases so callers using camX/cameraX, enemies/targets, goalX/goal.x stay 100% in sync
    get camX() {
      return this.cameraX;
    },
    set camX(v) {
      this.cameraX = v;
    },
    get enemies() {
      return this.targets;
    },
    set enemies(v) {
      this.targets = v;
    },
    get goalX() {
      return this.goal ? this.goal.x : 0;
    },
    set goalX(v) {
      if (this.goal) this.goal.x = v;
    },

    buildStage() {
      const level = generateLevelBySubmode(this.submode, this.lessonChars, this.stage);
      this.worldWidth = level.worldWidth;
      this.platforms = level.platforms;
      this.coins = level.coins;
      this.springs = level.springs;
      this.questionBlocks = level.questionBlocks;
      this.targets = level.targets;
      this.asteroids = level.asteroids;
      this.stalactites = level.stalactites;
      this.targetDefeats = level.targetDefeats || 0;
      this.goal = level.goal;
      this.lasers = [];
      this.projectiles = [];
      this.cameraX = 0;
      this.tick = 0;
      this.defeatedCount = 0;
      this.hearts = this.maxHearts;
      this.status = 'playing';

      if (this.submode === 'shmup_shooter') {
        this.hero = {
          x: 90,
          y: 166,
          w: 28,
          h: 22,
          vx: 0,
          vy: 0,
          facing: 1,
          onGround: false,
          coyoteTimer: 0,
          invulnTimer: 0,
          safeX: 90,
          safeY: 166,
          inCart: false,
          ducking: false,
          fireCooldown: 0,
          shieldTimer: 0,
          shieldMaxDuration: 120,
          shieldCooldown: 0,
          shieldMaxCooldown: 180
        };
      } else if (this.submode === 'minecart_runner') {
        const baseSpeed = 3.2 + this.stage * 0.25;
        this.hero = {
          x: 64,
          y: GROUND_Y - 28,
          w: 26,
          h: 28,
          vx: baseSpeed,
          vy: 0,
          facing: 1,
          onGround: true,
          coyoteTimer: 6,
          invulnTimer: 0,
          safeX: 64,
          safeY: GROUND_Y - 28,
          inCart: true,
          ducking: false,
          fireCooldown: 0
        };
      } else {
        this.hero = {
          x: 64,
          y: GROUND_Y - 28,
          w: 24,
          h: 28,
          vx: 0,
          vy: 0,
          facing: 1,
          onGround: true,
          coyoteTimer: 6,
          invulnTimer: 0,
          safeX: 64,
          safeY: GROUND_Y - 28,
          inCart: false,
          ducking: false,
          fireCooldown: 0
        };
      }
    },

    reset() {
      this.buildStage();
    },

    nextStage() {
      this.stage++;
      this.buildStage();
    },

    randomizeStage() {
      this.stage = Math.max(1, this.stage);
      this.lessonChars = [...this.lessonChars].sort(() => Math.random() - 0.5);
      this.buildStage();
    },

    setPointer(vx, vy, inBounds = true) {
      if (typeof vx === 'number' && Number.isFinite(vx)) {
        this.pointer.x = clamp(vx, 0, VIEW_W);
      }
      if (typeof vy === 'number' && Number.isFinite(vy)) {
        this.pointer.y = clamp(vy, 0, VIEW_H);
      }
      this.pointer.inBounds = !!inBounds;
    },

    handleMouseAction(button, vx, vy, opts = {}) {
      if (typeof vx === 'number' && typeof vy === 'number') {
        this.setPointer(vx, vy, true);
      }
      const isRight = (button === 2) || (button === 0 && !!opts.shiftKey);
      if (this.status !== 'playing' || this.submode !== 'shmup_shooter') {
        return isRight
          ? { action: 'shield', activated: false }
          : { action: 'fire', fired: false };
      }

      if (!isRight && button === 0) {
        if (this.hero.fireCooldown <= 0) {
          this.lasers.push({
            x: this.hero.x + this.hero.w,
            y: this.hero.y + this.hero.h / 2 - 2,
            vx: 11,
            w: 16,
            h: 4,
            alive: true,
            color: '#38bdf8'
          });
          this.hero.fireCooldown = 8;
          return { action: 'fire', fired: true };
        }
        return { action: 'fire', fired: false };
      }

      if (isRight) {
        if (this.hero.shieldTimer <= 0 && this.hero.shieldCooldown <= 0) {
          this.hero.shieldTimer = this.hero.shieldMaxDuration;
          this.hero.shieldCooldown = this.hero.shieldMaxCooldown;
          return { action: 'shield', activated: true };
        }
        return { action: 'shield', activated: false };
      }

      return { action: 'none' };
    },

    damageHero(respawnToSafe = true) {
      if (this.hero.invulnTimer > 0 || this.status !== 'playing') return false;
      this.hearts = Math.max(0, this.hearts - 1);
      if (this.hearts <= 0) {
        this.status = 'lost';
      } else {
        if (respawnToSafe) {
          this.hero.x = this.hero.safeX;
          this.hero.y = this.hero.safeY - 10;
          this.hero.vx = this.submode === 'minecart_runner' ? (3.2 + this.stage * 0.25) : 0;
          this.hero.vy = 0;
          if (this.hero.ducking) {
            this.hero.ducking = false;
            this.hero.h = 28;
          }
        }
        this.hero.invulnTimer = 90; // ~1.5s invulnerability
      }
      return true;
    },

    castSpell(char) {
      if (this.status !== 'playing' || !char) return { hit: false };

      const minVisX = this.cameraX - 60;
      const maxVisX = this.cameraX + VIEW_W + 120;
      let best = null;
      let bestDist = Infinity;

      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.defeated || t.char !== char) continue;
        if (t.x < minVisX || t.x > maxVisX) continue;
        const d = Math.abs(t.x - this.hero.x);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }

      if (!best) return { hit: false };

      best.defeated = true;
      this.defeatedCount++;
      this.score += best.isGate ? 120 : 100;
      if (this.submode === 'mario_platformer') {
        this.hero.facing = best.x >= this.hero.x ? 1 : -1;
      }

      this.projectiles.push({
        x: this.hero.x + this.hero.w / 2,
        y: this.hero.y + this.hero.h / 2,
        tx: best.x + best.w / 2,
        ty: best.y + best.h / 2,
        life: 1.0,
        kind: this.submode === 'shmup_shooter' ? 'missile' : 'spell',
        color: this.biome === 'crystal_spire' ? '#38bdf8' : (this.biome === 'sun_temple' ? '#facc15' : '#4ade80')
      });

      // Check shmup defeat-count victory immediately if reached via spell
      if (this.submode === 'shmup_shooter' && this.targetDefeats > 0 && this.defeatedCount >= this.targetDefeats) {
        this.status = 'won';
        this.score += 250;
      }

      return { hit: true, target: best };
    },

    updateProjectiles(step) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += (pr.tx - pr.x) * 0.42 * step;
        pr.y += (pr.ty - pr.y) * 0.42 * step;
        pr.life -= 0.1 * step;
        if (pr.life <= 0) this.projectiles.splice(i, 1);
      }
    },

    collectCoins(events) {
      const h = this.hero;
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if (c.collected) continue;
        if (Math.hypot((h.x + h.w / 2) - c.x, (h.y + h.h / 2) - c.y) < 22) {
          c.collected = true;
          this.coinsCollected++;
          this.score += 25;
          events.coin = true;
        }
      }
    },

    // ------------------------------------------------------------------------
    // SUBMODE 1: MARIO PLATFORMER (rune_coder)
    // ------------------------------------------------------------------------
    updateMario(input, step, events) {
      const h = this.hero;
      const maxSpeed = 3.6;
      const accel = 0.65 * step;

      // Horizontal movement
      if (input.right && !input.left) {
        h.vx = Math.min(maxSpeed, h.vx + accel);
        h.facing = 1;
      } else if (input.left && !input.right) {
        h.vx = Math.max(-maxSpeed, h.vx - accel);
        h.facing = -1;
      } else {
        h.vx *= Math.pow(0.76, step);
        if (Math.abs(h.vx) < 0.08) h.vx = 0;
      }

      // Coyote time & Jump
      if (h.onGround) {
        h.coyoteTimer = 6;
      } else if (h.coyoteTimer > 0) {
        h.coyoteTimer = Math.max(0, h.coyoteTimer - step);
      }

      if ((input.jump || input.up) && h.coyoteTimer > 0) {
        h.vy = -9.4;
        h.onGround = false;
        h.coyoteTimer = 0;
        events.jumped = true;
      }

      // Gravity
      h.vy = Math.min(12, h.vy + 0.46 * step);

      // Move X & clamp to world bounds
      h.x = clamp(h.x + h.vx * step, 4, this.worldWidth - h.w - 4);

      // Move Y & resolve platform + ? block collisions
      const prevTop = h.y;
      const prevBottom = h.y + h.h;
      h.y += h.vy * step;
      h.onGround = false;

      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        const horizOverlap = h.x + h.w > p.x + 2 && h.x < p.x + p.w - 2;
        if (horizOverlap && h.vy >= 0 && prevBottom <= p.y + 8 && h.y + h.h >= p.y) {
          h.y = p.y - h.h;
          h.vy = 0;
          h.onGround = true;
          if (p.kind === 'ground' && p.w >= 120) {
            h.safeX = clamp(h.x, p.x + 16, p.x + p.w - h.w - 16);
            h.safeY = p.y - h.h;
          }
        }
      }

      // Golden ? Question Blocks (bonk from underneath OR stand on top)
      for (let i = 0; i < this.questionBlocks.length; i++) {
        const qb = this.questionBlocks[i];
        if (qb.bumpTimer > 0) qb.bumpTimer = Math.max(0, qb.bumpTimer - step);

        const horizOverlap = h.x + h.w > qb.x + 2 && h.x < qb.x + qb.w - 2;
        if (!horizOverlap) continue;

        // Bonk from underneath while jumping upward
        if (h.vy < 0 && prevTop >= qb.y + qb.h - 10 && h.y <= qb.y + qb.h) {
          h.y = qb.y + qb.h;
          h.vy = 1.2;
          if (!qb.hit) {
            qb.hit = true;
            qb.bumpTimer = 10;
            this.coinsCollected++;
            this.score += qb.reward === 'star' ? 100 : 50;
            events.coin = true;
            events.blockHit = true;
          }
        } else if (h.vy >= 0 && prevBottom <= qb.y + 8 && h.y + h.h >= qb.y) {
          // Stand on top of ? block
          h.y = qb.y - h.h;
          h.vy = 0;
          h.onGround = true;
        }
      }

      // Bounce Springs
      for (let i = 0; i < this.springs.length; i++) {
        const sp = this.springs[i];
        if (sp.bounceTimer > 0) sp.bounceTimer = Math.max(0, sp.bounceTimer - step);
        if (
          h.vy >= 0 &&
          h.x + h.w > sp.x && h.x < sp.x + sp.w &&
          h.y + h.h >= sp.y && h.y + h.h <= sp.y + sp.h + 10
        ) {
          h.vy = -12.6;
          h.onGround = false;
          sp.bounceTimer = 14;
          events.bounced = true;
        }
      }

      this.collectCoins(events);

      // Update patrolling slimes & check collision
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.defeated) continue;
        t.x += t.vx * step;
        if (t.x <= t.minX) { t.x = t.minX; t.vx = Math.abs(t.vx); }
        else if (t.x >= t.maxX) { t.x = t.maxX; t.vx = -Math.abs(t.vx); }

        if (
          h.invulnTimer <= 0 &&
          h.x + 4 < t.x + t.w - 4 && h.x + h.w - 4 > t.x + 4 &&
          h.y + 4 < t.y + t.h - 4 && h.y + h.h - 4 > t.y + 4
        ) {
          if (this.damageHero(true)) events.damaged = true;
        }
      }

      this.updateProjectiles(step);

      // Pit fall check
      if (h.y > VIEW_H + 24) {
        if (this.damageHero(true)) events.damaged = true;
      }

      // Goal Flagpole check
      if (
        h.x + h.w >= this.goal.x - 10 &&
        h.x <= this.goal.x + this.goal.w + 10 &&
        h.y + h.h >= this.goal.y - 16
      ) {
        this.status = 'won';
        this.score += 250;
        events.won = true;
      }

      // Smooth side-scrolling camera follow
      const targetCamX = clamp(h.x - VIEW_W * 0.35, 0, Math.max(0, this.worldWidth - VIEW_W));
      this.cameraX += (targetCamX - this.cameraX) * Math.min(1, 0.16 * step);
    },

    // ------------------------------------------------------------------------
    // SUBMODE 2: SPACE/SKY SHOOTER (crystal_reflector - Gradius style)
    // ------------------------------------------------------------------------
    updateShmup(input, step, events) {
      const h = this.hero;
      const scrollSpeed = 1.6 * step;

      // Auto-scroll camera continuously right
      const prevCamX = this.cameraX;
      this.cameraX = Math.min(Math.max(0, this.worldWidth - VIEW_W), this.cameraX + scrollSpeed);
      const camDelta = this.cameraX - prevCamX;

      // Decrement Energy Shield duration & cooldown
      if (h.shieldTimer > 0) h.shieldTimer = Math.max(0, h.shieldTimer - step);
      if (h.shieldCooldown > 0) h.shieldCooldown = Math.max(0, h.shieldCooldown - step);

      // Free 4-way flight (ZERO ground gravity!) — Mouse Steering + Arrow Keys fallback/override
      const moveSpeed = 3.8;
      const hasKeyX = !!(input.left || input.right);
      const hasKeyY = !!(input.up || input.down);
      const pointerActive = !!(this.pointer && this.pointer.inBounds);
      const lerpFactor = Math.min(1, 0.28 * step);

      h.facing = 1;
      h.onGround = false;

      const minHeroX = this.cameraX + 32;
      const maxHeroX = Math.min(this.worldWidth - h.w - 4, this.cameraX + 560);

      if (hasKeyX) {
        if (input.right && !input.left) h.vx = moveSpeed;
        else if (input.left && !input.right) h.vx = -moveSpeed;
        h.x = clamp(h.x + camDelta + h.vx * step, minHeroX, maxHeroX);
      } else if (pointerActive) {
        const targetX = clamp(this.cameraX + clamp(this.pointer.x, 32, 560), minHeroX, maxHeroX);
        const baseX = h.x + camDelta;
        h.x = clamp(baseX + (targetX - baseX) * lerpFactor, minHeroX, maxHeroX);
        h.vx = 0;
      } else {
        h.vx *= Math.pow(0.7, step);
        h.x = clamp(h.x + camDelta + h.vx * step, minHeroX, maxHeroX);
      }

      if (hasKeyY) {
        if (input.down && !input.up) h.vy = moveSpeed;
        else if (input.up && !input.down) h.vy = -moveSpeed;
        h.y = clamp(h.y + h.vy * step, 36, 304);
      } else if (pointerActive) {
        const targetY = clamp(this.pointer.y, 36, 304);
        h.y = clamp(h.y + (targetY - h.y) * lerpFactor, 36, 304);
        h.vy = 0;
      } else {
        h.vy *= Math.pow(0.7, step);
        h.y = clamp(h.y + h.vy * step, 36, 304);
      }

      // Rapid Cyan Laser Firing (Spacebar / fire)
      if (h.fireCooldown > 0) h.fireCooldown = Math.max(0, h.fireCooldown - step);
      if ((input.fire || input.jump) && h.fireCooldown <= 0) {
        this.lasers.push({
          x: h.x + h.w,
          y: h.y + h.h / 2 - 2,
          vx: 11,
          w: 16,
          h: 4,
          alive: true,
          color: '#38bdf8'
        });
        h.fireCooldown = 8;
        events.fired = true;
      }

      // Move lasers & collide with unshielded asteroids/drones
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const l = this.lasers[i];
        l.x += l.vx * step;
        if (l.x > this.cameraX + VIEW_W + 60) {
          l.alive = false;
        }
        if (l.alive) {
          for (let j = 0; j < this.asteroids.length; j++) {
            const a = this.asteroids[j];
            if (!a.alive) continue;
            if (
              l.x < a.x + a.w && l.x + l.w > a.x &&
              l.y < a.y + a.h && l.y + l.h > a.y
            ) {
              l.alive = false;
              a.alive = false;
              this.defeatedCount++;
              this.score += 50;
              events.laserHit = true;
              break;
            }
          }
        }
        if (!l.alive) this.lasers.splice(i, 1);
      }

      // Helper to clear nearby hazards when kid takes a hit
      const clearNearbyHazards = () => {
        for (let i = 0; i < this.asteroids.length; i++) {
          const a = this.asteroids[i];
          if (a.alive && Math.hypot(a.x - h.x, a.y - h.y) < 120) {
            a.alive = false;
          }
        }
      };

      // Update asteroids & check hero collision
      for (let i = 0; i < this.asteroids.length; i++) {
        const a = this.asteroids[i];
        if (!a.alive) continue;
        if (a.x < this.cameraX + VIEW_W + 140 && a.x > this.cameraX - 80) {
          a.x += a.vx * step;
          a.y = clamp(a.y + a.vy * step, 40, 300);
          if (a.y <= 40 || a.y >= 300) a.vy = -a.vy;
        }
        const shieldPad = h.shieldTimer > 0 ? 4 : -4;
        if (
          h.x - shieldPad < a.x + a.w - 4 && h.x + h.w + shieldPad > a.x + 4 &&
          h.y - shieldPad < a.y + a.h - 4 && h.y + h.h + shieldPad > a.y + 4
        ) {
          if (h.shieldTimer > 0) {
            a.alive = false;
            this.score += 15;
            events.shieldBlock = true;
          } else if (h.invulnTimer <= 0) {
            a.alive = false;
            if (this.damageHero(false)) {
              events.damaged = true;
              clearNearbyHazards();
            }
          }
        }
      }

      // Update Shielded Crystal Cruisers (targets) & check hero collision
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.defeated) continue;
        if (t.x < this.cameraX + VIEW_W + 160 && t.x > this.cameraX - 80) {
          t.x += t.vx * step;
          t.y = clamp((t.baseY || t.y) + Math.sin(this.tick * 0.06 + (t.phase || 0)) * 16, 40, 294);
        } else if (t.x <= this.cameraX - 80 && this.cameraX + VIEW_W + 80 < this.worldWidth) {
          // Recycle off-screen undefeated cruiser ahead so rune targets remain available
          t.x = this.cameraX + VIEW_W + 80;
        }

        const shieldPad = h.shieldTimer > 0 ? 4 : -4;
        if (
          h.x - shieldPad < t.x + t.w - 4 && h.x + h.w + shieldPad > t.x + 4 &&
          h.y - shieldPad < t.y + t.h - 4 && h.y + h.h + shieldPad > t.y + 4
        ) {
          if (h.shieldTimer > 0) {
            t.defeated = true;
            this.score += 15;
            events.shieldBlock = true;
          } else if (h.invulnTimer <= 0) {
            t.defeated = true;
            if (this.damageHero(false)) {
              events.damaged = true;
              clearNearbyHazards();
            }
          }
        }
      }

      this.collectCoins(events);
      this.updateProjectiles(step);

      // Victory: defeatedCount >= targetDefeats OR hero reaches goalX
      if (
        (this.targetDefeats > 0 && this.defeatedCount >= this.targetDefeats) ||
        h.x + h.w >= this.goal.x - 10
      ) {
        this.status = 'won';
        this.score += 250;
        events.won = true;
      }
    },

    // ------------------------------------------------------------------------
    // SUBMODE 3: HIGH-SPEED MINECART RUNNER (dungeon_relic - DKC style)
    // ------------------------------------------------------------------------
    updateMinecart(input, step, events) {
      const h = this.hero;
      h.inCart = true;
      h.facing = 1;

      const baseSpeed = 3.2 + this.stage * 0.25;
      let targetVx = baseSpeed;
      if (input.left && !input.right) {
        targetVx = Math.max(1.8, baseSpeed - 1.3);
      } else if (input.right && !input.left) {
        targetVx = baseSpeed + 1.1;
      }
      h.vx += (targetVx - h.vx) * Math.min(1, 0.25 * step);

      // Ducking shrinks hero hitbox height (28 -> 16) while grounded
      if (input.down && h.onGround) {
        if (!h.ducking) {
          h.ducking = true;
          h.y += 12;
          h.h = 16;
        }
      } else if (h.ducking) {
        h.ducking = false;
        h.y -= 12;
        h.h = 28;
      }

      // Coyote time & Jump over rail gaps
      if (h.onGround) {
        h.coyoteTimer = 6;
      } else if (h.coyoteTimer > 0) {
        h.coyoteTimer = Math.max(0, h.coyoteTimer - step);
      }

      if ((input.jump || input.up) && h.coyoteTimer > 0) {
        if (h.ducking) {
          h.ducking = false;
          h.y -= 12;
          h.h = 28;
        }
        h.vy = -9.8;
        h.onGround = false;
        h.coyoteTimer = 0;
        events.jumped = true;
      }

      // Gravity
      h.vy = Math.min(12.5, h.vy + 0.46 * step);

      // Move X & Y
      h.x = clamp(h.x + h.vx * step, 4, this.worldWidth - h.w - 4);
      const prevBottom = h.y + h.h;
      h.y += h.vy * step;
      h.onGround = false;

      // Resolve rail platform landing
      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        const horizOverlap = h.x + h.w > p.x + 2 && h.x < p.x + p.w - 2;
        if (horizOverlap && h.vy >= 0 && prevBottom <= p.y + 10 && h.y + h.h >= p.y) {
          h.y = p.y - h.h;
          h.vy = 0;
          h.onGround = true;
          if (p.w >= 120) {
            h.safeX = clamp(h.x, p.x + 16, p.x + p.w - h.w - 16);
            h.safeY = p.y - 28;
          }
        }
      }

      this.collectCoins(events);

      // Low hanging Stalactites collision (safe if ducking!)
      for (let i = 0; i < this.stalactites.length; i++) {
        const st = this.stalactites[i];
        if (
          h.invulnTimer <= 0 &&
          h.x + 3 < st.x + st.w - 3 && h.x + h.w - 3 > st.x + 3 &&
          h.y + 2 < st.y + st.h && h.y + h.h > st.y + 2
        ) {
          if (this.damageHero(false)) events.damaged = true;
        }
      }

      // Locked Golden Relic Gates (typing smashes open; hitting closed gate costs 1 heart, smashes gate, keeps rolling!)
      for (let i = 0; i < this.targets.length; i++) {
        const g = this.targets[i];
        if (g.defeated) continue;
        if (
          h.x + h.w - 2 > g.x && h.x + 2 < g.x + g.w &&
          h.y + h.h > g.y && h.y < g.y + g.h
        ) {
          g.defeated = true; // Smash gate open so cart keeps rolling smoothly
          if (h.invulnTimer <= 0) {
            if (this.damageHero(false)) events.damaged = true;
          }
        }
      }

      this.updateProjectiles(step);

      // Pit fall check (respawns safely on previous rail checkpoint)
      if (h.y > VIEW_H + 24) {
        if (this.damageHero(true)) events.damaged = true;
      }

      // Mine Exit Goal check
      if (
        h.x + h.w >= this.goal.x - 10 &&
        h.x <= this.goal.x + this.goal.w + 10 &&
        h.y + h.h >= this.goal.y - 16
      ) {
        this.status = 'won';
        this.score += 250;
        events.won = true;
      }

      // Camera leads slightly ahead of the speeding minecart
      const targetCamX = clamp(h.x - VIEW_W * 0.28, 0, Math.max(0, this.worldWidth - VIEW_W));
      this.cameraX += (targetCamX - this.cameraX) * Math.min(1, 0.22 * step);
    },

    update(input = {}, dt = 1) {
      const events = {
        jumped: false,
        bounced: false,
        coin: false,
        blockHit: false,
        fired: false,
        laserHit: false,
        shieldBlock: false,
        damaged: false,
        won: false
      };
      if (this.status !== 'playing') return events;

      const step = clamp(dt || 1, 0.25, 2.2);
      this.tick += step;
      if (this.hero.invulnTimer > 0) {
        this.hero.invulnTimer = Math.max(0, this.hero.invulnTimer - step);
      }

      if (this.submode === 'shmup_shooter') {
        this.updateShmup(input, step, events);
      } else if (this.submode === 'minecart_runner') {
        this.updateMinecart(input, step, events);
      } else {
        this.updateMario(input, step, events);
      }

      return events;
    }
  };

  game.buildStage();
  return game;
}

const ArcadePlatformer = {
  createGame
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadePlatformer;
}
if (typeof window !== 'undefined') {
  window.ArcadePlatformer = ArcadePlatformer;
}
})();
