// src/arcade/platformer.js - 16-bit Side-Scrolling Platformer Physics & Level Engine
// Powers 3 side-view adventures (Elven Mario, Crystal Mega Man X, Sun Temple Sonic)
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

const VIEW_W = 640;
const VIEW_H = 360;
const GROUND_Y = 290;

function pickChar(chars, idx) {
  const pool = (Array.isArray(chars) && chars.length > 0) ? chars : ['ก', 'ด', 'า', 'ส'];
  return pool[idx % pool.length];
}

function generateSideScrollLevel(gameKey, lessonChars, stage) {
  const isSonic = gameKey === 'dungeon_relic';
  const isMega = gameKey === 'crystal_reflector';
  const segments = Math.min(11, 6 + Math.floor(stage * 0.8));
  const platforms = [];
  const coins = [];
  const springs = [];
  const targets = [];

  // Starting safe landing zone
  platforms.push({ x: 0, y: GROUND_Y, w: 260, h: 70, kind: 'ground' });

  let cursorX = 260;
  let charIdx = 0;

  for (let s = 0; s < segments; s++) {
    // Kid-friendly jumpable gap (never too wide)
    const gap = 54 + ((s * 17 + stage * 11) % 28);
    cursorX += gap;

    const segW = 190 + ((s * 29 + stage * 13) % 70);
    const elevOffset = isMega ? (((s % 3) - 1) * 26) : (s % 2 === 1 ? -18 : 0);
    const groundY = Math.max(210, Math.min(GROUND_Y, GROUND_Y + elevOffset));

    platforms.push({ x: cursorX, y: groundY, w: segW, h: VIEW_H - groundY, kind: 'ground' });

    // Floating high platform with coins/rings above every segment
    const floatW = 92;
    const floatX = cursorX + Math.floor((segW - floatW) / 2);
    const floatY = groundY - 68;
    platforms.push({ x: floatX, y: floatY, w: floatW, h: 16, kind: 'float' });

    // Coins / Rings arc
    for (let c = 0; c < 3; c++) {
      coins.push({
        id: `c_${s}_${c}`,
        x: floatX + 16 + c * 28,
        y: floatY - 22,
        collected: false
      });
    }

    // Bounce Spring pad (especially iconic in Sonic/Temple, and bonus in other worlds)
    if (isSonic || s % 2 === 0) {
      springs.push({
        x: cursorX + 24,
        y: groundY - 12,
        w: 24,
        h: 12,
        bounceTimer: 0
      });
    }

    // Typing Target (Slime / Crystal Drone / Relic Guardian) carrying a lesson character
    const ch = pickChar(lessonChars, charIdx++);
    const enemyKind = isMega ? 'drone' : (isSonic ? 'guardian' : 'slime');
    const patrolMin = cursorX + 42;
    const patrolMax = cursorX + segW - 42;
    targets.push({
      id: `t_${s}`,
      kind: enemyKind,
      char: ch,
      x: cursorX + Math.floor(segW * 0.62),
      y: isMega ? floatY - 28 : groundY - 26,
      w: 26,
      h: 26,
      minX: patrolMin,
      maxX: Math.max(patrolMin + 10, patrolMax),
      vx: (isMega ? 1.05 : 0.75) * (s % 2 === 0 ? -1 : 1),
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
    targets,
    goal
  };
}

function createGame(gameKey = 'rune_coder', options = {}) {
  const lessonChars = (Array.isArray(options.lessonChars) && options.lessonChars.length > 0)
    ? options.lessonChars
    : ['ก', 'ด', 'า', 'ส'];

  const biomeMap = {
    rune_coder: 'elven_glade',
    crystal_reflector: 'crystal_spire',
    dungeon_relic: 'sun_temple'
  };

  const game = {
    mode: 'platformer',
    type: gameKey,
    biome: biomeMap[gameKey] || 'elven_glade',
    lessonChars,
    stage: options.stage || 1,
    status: 'playing', // 'playing' | 'won' | 'lost'
    hearts: 3,
    maxHearts: 3,
    score: 0,
    coinsCollected: 0,
    defeatedCount: 0,
    worldWidth: 1600,
    cameraX: 0,
    platforms: [],
    coins: [],
    springs: [],
    targets: [],
    projectiles: [],
    goal: { x: 1400, y: GROUND_Y - 56, w: 32, h: 56 },
    hero: {
      x: 64,
      y: GROUND_Y - 28,
      w: 24,
      h: 28,
      vx: 0,
      vy: 0,
      facing: 1, // 1 = right, -1 = left
      onGround: false,
      coyoteTimer: 0,
      invulnTimer: 0,
      safeX: 64,
      safeY: GROUND_Y - 28
    },

    buildStage() {
      const level = generateSideScrollLevel(this.type, this.lessonChars, this.stage);
      this.worldWidth = level.worldWidth;
      this.platforms = level.platforms;
      this.coins = level.coins;
      this.springs = level.springs;
      this.targets = level.targets;
      this.goal = level.goal;
      this.projectiles = [];
      this.cameraX = 0;
      this.hearts = this.maxHearts;
      this.status = 'playing';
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
        safeY: GROUND_Y - 28
      };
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

    damageHero() {
      if (this.hero.invulnTimer > 0 || this.status !== 'playing') return false;
      this.hearts = Math.max(0, this.hearts - 1);
      if (this.hearts <= 0) {
        this.status = 'lost';
      } else {
        this.hero.x = this.hero.safeX;
        this.hero.y = this.hero.safeY - 10;
        this.hero.vx = 0;
        this.hero.vy = 0;
        this.hero.invulnTimer = 90; // ~1.5s invulnerability
      }
      return true;
    },

    castSpell(char) {
      if (this.status !== 'playing' || !char) return { hit: false };

      // Find nearest visible undefeated target matching char
      const minVisX = this.cameraX - 60;
      const maxVisX = this.cameraX + VIEW_W + 80;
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
      this.score += 100;
      this.hero.facing = best.x >= this.hero.x ? 1 : -1;

      this.projectiles.push({
        x: this.hero.x + this.hero.w / 2,
        y: this.hero.y + this.hero.h / 2,
        tx: best.x + best.w / 2,
        ty: best.y + best.h / 2,
        life: 1.0,
        color: this.biome === 'crystal_spire' ? '#38bdf8' : (this.biome === 'sun_temple' ? '#facc15' : '#4ade80')
      });

      return { hit: true, target: best };
    },

    update(input = {}, dt = 1) {
      const events = { jumped: false, bounced: false, coin: false, damaged: false, won: false };
      if (this.status !== 'playing') return events;

      const step = Math.min(2.2, Math.max(0.25, dt || 1));
      const h = this.hero;
      const maxSpeed = this.type === 'dungeon_relic' ? 4.4 : 3.6;
      const accel = 0.65 * step;

      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - step);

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

      if (input.jump && h.coyoteTimer > 0) {
        h.vy = -9.4;
        h.onGround = false;
        h.coyoteTimer = 0;
        events.jumped = true;
      }

      // Gravity
      h.vy = Math.min(12, h.vy + 0.46 * step);

      // Move X & clamp to world bounds
      h.x = Math.max(4, Math.min(this.worldWidth - h.w - 4, h.x + h.vx * step));

      // Move Y & resolve platform landing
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
            h.safeX = Math.max(p.x + 16, Math.min(p.x + p.w - h.w - 16, h.x));
            h.safeY = p.y - h.h;
          }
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

      // Coins / Rings collection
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

      // Update patrolling enemies & check collision
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.defeated) continue;
        t.x += t.vx * step;
        if (t.x <= t.minX) { t.x = t.minX; t.vx = Math.abs(t.vx); }
        else if (t.x >= t.maxX) { t.x = t.maxX; t.vx = -Math.abs(t.vx); }

        // AABB hero vs enemy collision
        if (
          h.invulnTimer <= 0 &&
          h.x + 4 < t.x + t.w - 4 && h.x + h.w - 4 > t.x + 4 &&
          h.y + 4 < t.y + t.h - 4 && h.y + h.h - 4 > t.y + 4
        ) {
          if (this.damageHero()) events.damaged = true;
        }
      }

      // Update spell projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += (pr.tx - pr.x) * 0.42 * step;
        pr.y += (pr.ty - pr.y) * 0.42 * step;
        pr.life -= 0.1 * step;
        if (pr.life <= 0) this.projectiles.splice(i, 1);
      }

      // Pit fall check
      if (h.y > VIEW_H + 24) {
        if (this.damageHero()) events.damaged = true;
      }

      // Goal Flagpole / Portal check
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
      const targetCamX = Math.max(0, Math.min(this.worldWidth - VIEW_W, h.x - VIEW_W * 0.35));
      this.cameraX += (targetCamX - this.cameraX) * Math.min(1, 0.16 * step);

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
