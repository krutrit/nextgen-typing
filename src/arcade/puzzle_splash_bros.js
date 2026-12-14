/**
 * Splash Flip Bros (ปืนฉีดน้ำตีลังกา) — 16-Bit Side-View Recoil-Physics Puzzle
 * Inspired by Bullet Bros: Hold to hop & spin in slow-motion, release to fire water blaster
 * & propel with recoil physics across tropical piers, floating rafts, and red water-balloon barrels!
 * Pure JS (zero DOM), wrapped in IIFE for browser global safety.
 */
(function () {
  'use strict';

  const VIEW_W = 640;
  const VIEW_H = 360;
  const WATER_Y = 278;
  const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function sanitizeLessonChars(chars) {
    if (!Array.isArray(chars) || chars.length === 0) return DEFAULT_CHARS.slice();
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const c = String(chars[i] || '').trim();
      if (c && !out.includes(c)) out.push(c);
    }
    return out.length > 0 ? out : DEFAULT_CHARS.slice();
  }

  function charsMatch(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    return /^[a-zA-Z]$/.test(a) && /^[a-zA-Z]$/.test(b) && a.toLowerCase() === b.toLowerCase();
  }

  function buildStageLayout(stage, lessonChars) {
    const idx = ((stage - 1) % 5);
    const pickChar = (n) => lessonChars[n % lessonChars.length];

    // 5 handcrafted, progressively richer Bullet-Bros-style beach layouts
    const layouts = [
      // Stage 1: Classic Pier -> Floating Raft with 2 Red Barrels -> Right Pier Target
      {
        spawn: { x: 112, y: 214 },
        maxAmmo: 5,
        platforms: [
          { x: 0, y: 244, w: 148, h: 116, kind: 'cliff' },
          { x: 138, y: 246, w: 40, h: 12, kind: 'pier' },
          { x: 310, y: 266, w: 120, h: 14, kind: 'raft' },
          { x: 492, y: 246, w: 148, h: 12, kind: 'pier' },
          { x: 545, y: 244, w: 95, h: 116, kind: 'cliff' }
        ],
        barrels: [
          { id: 'b1', x: 344, y: 248, r: 16, exploded: false },
          { id: 'b2', x: 396, y: 248, r: 16, exploded: false }
        ],
        targets: [
          { id: 't1', x: 536, y: 224, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: null }
        ]
      },
      // Stage 2: Twin Targets + Shielded Rune Target + Mid Island
      {
        spawn: { x: 96, y: 214 },
        maxAmmo: 5,
        platforms: [
          { x: 0, y: 244, w: 132, h: 116, kind: 'cliff' },
          { x: 240, y: 224, w: 108, h: 14, kind: 'pier' },
          { x: 375, y: 264, w: 96, h: 14, kind: 'raft' },
          { x: 500, y: 236, w: 140, h: 124, kind: 'cliff' }
        ],
        barrels: [
          { id: 'b1', x: 294, y: 206, r: 16, exploded: false },
          { id: 'b2', x: 424, y: 246, r: 16, exploded: false }
        ],
        targets: [
          { id: 't1', x: 266, y: 204, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: null },
          { id: 't2', x: 552, y: 214, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(0) }
        ]
      },
      // Stage 3: Stepped Sky Piers & Chain Barrel Blast
      {
        spawn: { x: 88, y: 214 },
        maxAmmo: 6,
        platforms: [
          { x: 0, y: 244, w: 124, h: 116, kind: 'cliff' },
          { x: 195, y: 200, w: 92, h: 14, kind: 'pier' },
          { x: 330, y: 168, w: 100, h: 14, kind: 'pier' },
          { x: 465, y: 226, w: 175, h: 134, kind: 'cliff' }
        ],
        barrels: [
          { id: 'b1', x: 240, y: 182, r: 16, exploded: false },
          { id: 'b2', x: 380, y: 150, r: 16, exploded: false },
          { id: 'b3', x: 510, y: 208, r: 16, exploded: false }
        ],
        targets: [
          { id: 't1', x: 356, y: 148, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: null },
          { id: 't2', x: 558, y: 204, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(1) }
        ]
      },
      // Stage 4: Raft Archipelago + Two Shielded Targets
      {
        spawn: { x: 84, y: 214 },
        maxAmmo: 6,
        platforms: [
          { x: 0, y: 244, w: 118, h: 116, kind: 'cliff' },
          { x: 175, y: 262, w: 96, h: 14, kind: 'raft' },
          { x: 315, y: 218, w: 98, h: 14, kind: 'pier' },
          { x: 455, y: 262, w: 96, h: 14, kind: 'raft' },
          { x: 560, y: 210, w: 80, h: 150, kind: 'cliff' }
        ],
        barrels: [
          { id: 'b1', x: 224, y: 244, r: 16, exploded: false },
          { id: 'b2', x: 364, y: 200, r: 16, exploded: false },
          { id: 'b3', x: 502, y: 244, r: 16, exploded: false }
        ],
        targets: [
          { id: 't1', x: 342, y: 198, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(0) },
          { id: 't2', x: 594, y: 188, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(2) }
        ]
      },
      // Stage 5: Grand Lagoon Finale — 3 Targets!
      {
        spawn: { x: 80, y: 214 },
        maxAmmo: 7,
        platforms: [
          { x: 0, y: 244, w: 114, h: 116, kind: 'cliff' },
          { x: 180, y: 196, w: 96, h: 14, kind: 'pier' },
          { x: 312, y: 260, w: 114, h: 14, kind: 'raft' },
          { x: 446, y: 180, w: 92, h: 14, kind: 'pier' },
          { x: 545, y: 238, w: 95, h: 122, kind: 'cliff' }
        ],
        barrels: [
          { id: 'b1', x: 228, y: 178, r: 16, exploded: false },
          { id: 'b2', x: 368, y: 242, r: 16, exploded: false },
          { id: 'b3', x: 492, y: 162, r: 16, exploded: false }
        ],
        targets: [
          { id: 't1', x: 204, y: 176, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: null },
          { id: 't2', x: 472, y: 160, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(1) },
          { id: 't3', x: 584, y: 216, r: 16, alive: true, vx: 0, vy: 0, knockback: false, shieldChar: pickChar(3) }
        ]
      }
    ];

    const chosen = layouts[idx];
    return {
      spawn: { x: chosen.spawn.x, y: chosen.spawn.y },
      maxAmmo: chosen.maxAmmo,
      platforms: chosen.platforms.map((p) => ({ ...p })),
      barrels: chosen.barrels.map((b) => ({ ...b })),
      targets: chosen.targets.map((t) => ({ ...t }))
    };
  }

  function createGame(lessonChars, stage = 1) {
    const cleanChars = sanitizeLessonChars(lessonChars);
    const game = {
      mode: 'puzzle_16bit',
      gameKey: 'splash_bros',
      width: VIEW_W,
      height: VIEW_H,
      waterY: WATER_Y,
      stage: Math.max(1, stage || 1),
      status: 'playing',
      hearts: 3,
      maxHearts: 3,
      score: 0,
      lessonChars: cleanChars,
      pointer: { x: 320, y: 180, inBounds: false },
      hintMessage: { text: 'กดค้างคลิกซ้ายหรือ Space เพื่อหมุนเล็ง ปล่อยเพื่อยิงและดีดตัว!', timer: 240 },
      events: [],
      tick: 0,
      ammo: 5,
      maxAmmo: 5,
      refillChar: cleanChars[0],
      platforms: [],
      barrels: [],
      targets: [],
      bullets: [],
      splashes: [],
      hero: {
        x: 112,
        y: 214,
        vx: 0,
        vy: 0,
        r: 16,
        angle: -0.25,
        spinDir: 1,
        onGround: true,
        holding: false,
        facing: 1
      },
      spawn: { x: 112, y: 214 }
    };

    function loadStage(st) {
      game.stage = Math.max(1, st || 1);
      const layout = buildStageLayout(game.stage, game.lessonChars);
      game.spawn = { ...layout.spawn };
      game.maxAmmo = layout.maxAmmo;
      game.ammo = layout.maxAmmo;
      game.refillChar = game.lessonChars[(game.stage - 1) % game.lessonChars.length];
      game.platforms = layout.platforms;
      game.barrels = layout.barrels;
      game.targets = layout.targets;
      game.bullets = [];
      game.splashes = [];
      game.status = 'playing';
      game.hero = {
        x: layout.spawn.x,
        y: layout.spawn.y,
        vx: 0,
        vy: 0,
        r: 16,
        angle: -0.2,
        spinDir: 1,
        onGround: true,
        holding: false,
        facing: 1
      };
    }

    function pushEvent(ev) {
      game.events.push(ev);
    }

    function explodeBarrel(barrel) {
      if (barrel.exploded) return;
      barrel.exploded = true;
      game.score += 40;
      pushEvent({ type: 'spark', x: barrel.x, y: barrel.y, color: '#ef4444', text: 'BOOM 💦' });
      game.splashes.push({ x: barrel.x, y: barrel.y, r: 8, maxR: 86, life: 22, color: '#38bdf8' });

      // Knock out nearby targets & chain-explode nearby barrels
      const blastRadius = 96;
      for (const t of game.targets) {
        if (!t.alive) continue;
        const dx = t.x - barrel.x;
        const dy = t.y - barrel.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= blastRadius) {
          if (t.shieldChar) {
            t.shieldChar = null;
            game.hintMessage = { text: 'แรงระเบิดทำลายโล่รูนแล้ว!', timer: 90 };
          } else {
            t.alive = false;
            game.score += 100;
            pushEvent({ type: 'unlock', x: t.x, y: t.y, color: '#38bdf8', text: '+100 💦' });
          }
        }
      }
      for (const other of game.barrels) {
        if (!other.exploded && Math.hypot(other.x - barrel.x, other.y - barrel.y) <= blastRadius) {
          explodeBarrel(other);
        }
      }
    }

    game.setPointer = function (vx, vy, inBounds = true) {
      game.pointer.x = clamp(vx, 0, VIEW_W);
      game.pointer.y = clamp(vy, 0, VIEW_H);
      game.pointer.inBounds = !!inBounds;
    };

    game.handlePressStart = function () {
      if (game.status !== 'playing') return { started: false };
      if (game.hero.holding) return { started: false };
      game.hero.holding = true;
      // Bullet Bros signature hop into air when pressing & holding!
      if (game.hero.onGround) {
        game.hero.vy = -6.8;
        game.hero.onGround = false;
      } else {
        game.hero.vy = Math.min(game.hero.vy, -2.5);
      }
      pushEvent({ type: 'click', x: game.hero.x, y: game.hero.y, color: '#38bdf8' });
      return { started: true };
    };

    game.handlePressRelease = function () {
      if (game.status !== 'playing') return { fired: false };
      if (!game.hero.holding) return { fired: false };
      game.hero.holding = false;

      if (game.ammo <= 0) {
        game.hintMessage = { text: `น้ำหมด! พิมพ์ "${game.refillChar}" เติมน้ำ หรือคลิกขวารีเซ็ต`, timer: 130 };
        pushEvent({ type: 'bump', x: game.hero.x, y: game.hero.y, color: '#f59e0b' });
        return { fired: false, reason: 'no_ammo' };
      }

      game.ammo -= 1;
      const aim = game.hero.angle;
      const dirX = Math.cos(aim);
      const dirY = Math.sin(aim);

      // Fire water blaster projectile
      game.bullets.push({
        x: game.hero.x + dirX * 18,
        y: game.hero.y + dirY * 18,
        vx: dirX * 11.5,
        vy: dirY * 11.5,
        r: 6,
        alive: true,
        mega: false
      });

      // Apply Bullet Bros recoil impulse opposite to shot direction!
      const recoilStrength = 7.4;
      game.hero.vx = clamp(-dirX * recoilStrength, -9.5, 9.5);
      game.hero.vy = clamp(-dirY * recoilStrength - 2.0, -10.0, 6.0);
      game.hero.onGround = false;
      game.hero.facing = dirX >= 0 ? 1 : -1;

      game.splashes.push({ x: game.hero.x + dirX * 16, y: game.hero.y + dirY * 16, r: 4, maxR: 22, life: 12, color: '#7dd3fc' });
      pushEvent({ type: 'click', x: game.hero.x, y: game.hero.y, color: '#38bdf8' });
      return { fired: true, angle: aim };
    };

    game.handleMouseAction = function (button, vx, vy, opts = {}) {
      if (typeof vx === 'number' && typeof vy === 'number') {
        game.setPointer(vx, vy, true);
      }
      if (game.status !== 'playing') return { ok: false };
      const isRight = button === 2 || (button === 0 && !!opts.shiftKey);
      if (isRight) {
        // Right-click = Quick Retry (classic Bullet Bros instant restart)
        loadStage(game.stage);
        game.hintMessage = { text: 'เริ่มด่านใหม่ทันที! กดค้างเพื่อหมุนเล็ง', timer: 100 };
        pushEvent({ type: 'click', x: game.hero.x, y: game.hero.y, color: '#fbbf24' });
        return { ok: true, action: 'retry' };
      }
      if (button === 0) {
        return game.handlePressStart();
      }
      return { ok: false };
    };

    game.handleKeyAction = function (key) {
      if (game.status !== 'playing') return { ok: false };
      if (key === ' ' || key === 'Enter') {
        return game.handlePressStart();
      }
      if (key === 'ArrowLeft') {
        game.hero.angle -= 0.25;
        return { ok: true };
      }
      if (key === 'ArrowRight') {
        game.hero.angle += 0.25;
        return { ok: true };
      }
      if (key === 'r' || key === 'R') {
        loadStage(game.stage);
        return { ok: true, action: 'retry' };
      }
      return { ok: false };
    };

    game.castSpell = function (ch) {
      if (game.status !== 'playing' || !ch) return { hit: false };
      const clean = String(ch).trim();
      if (!clean) return { hit: false };

      // Priority 1: break matching rune shield on a target
      for (const t of game.targets) {
        if (t.alive && t.shieldChar && charsMatch(t.shieldChar, clean)) {
          t.shieldChar = null;
          game.ammo = game.maxAmmo;
          game.score += 60;
          game.splashes.push({ x: t.x, y: t.y, r: 6, maxR: 42, life: 16, color: '#facc15' });
          game.hintMessage = { text: `ทำลายโล่ "${clean}" + เติมน้ำเต็มถัง! 💦`, timer: 110 };
          pushEvent({ type: 'unlock', x: t.x, y: t.y, color: '#facc15', text: `⚡ ${clean}` });
          return { hit: true, type: 'shield_break', target: t };
        }
      }

      // Priority 2: any lessonChar refills water tank when low or matching refillChar
      const isLessonChar = game.lessonChars.some((lc) => charsMatch(lc, clean));
      if (isLessonChar && (game.ammo < game.maxAmmo || charsMatch(game.refillChar, clean))) {
        game.ammo = game.maxAmmo;
        game.refillChar = game.lessonChars[(game.lessonChars.indexOf(game.refillChar) + 1) % game.lessonChars.length];
        game.score += 20;
        game.splashes.push({ x: game.hero.x, y: game.hero.y, r: 6, maxR: 34, life: 14, color: '#38bdf8' });
        game.hintMessage = { text: 'เติมแรงดันน้ำเต็มถังแล้ว! 💦', timer: 90 };
        pushEvent({ type: 'unlock', x: game.hero.x, y: game.hero.y, color: '#38bdf8', text: 'REFILL 💦' });
        return { hit: true, type: 'refill' };
      }

      return { hit: false };
    };

    game.update = function (_keysHeld, dt = 1) {
      const step = clamp(dt || 1, 0.2, 2.5);
      game.tick += step;
      if (game.hintMessage.timer > 0) {
        game.hintMessage.timer = Math.max(0, game.hintMessage.timer - step);
      }

      if (game.status !== 'playing') return;

      // Update splash rings
      for (let i = game.splashes.length - 1; i >= 0; i--) {
        const s = game.splashes[i];
        s.life -= step;
        s.r += ((s.maxR - s.r) * 0.22) * step;
        if (s.life <= 0) game.splashes.splice(i, 1);
      }

      // Slow-motion factor while holding to spin & aim (Bullet Bros feel!)
      const timeScale = game.hero.holding ? 0.35 : 1.0;
      const h = game.hero;

      if (h.holding) {
        h.angle += 0.085 * h.spinDir * step;
      }

      // Hero gravity & integration
      h.vy += 0.34 * step * timeScale;
      h.x += h.vx * step * timeScale;
      h.y += h.vy * step * timeScale;
      h.vx *= Math.pow(0.985, step * timeScale);

      // Keep inside horizontal walls with bouncy rebound
      if (h.x < h.r) { h.x = h.r; h.vx = Math.abs(h.vx) * 0.6; }
      if (h.x > VIEW_W - h.r) { h.x = VIEW_W - h.r; h.vx = -Math.abs(h.vx) * 0.6; }
      if (h.y < h.r + 36) { h.y = h.r + 36; h.vy = Math.abs(h.vy) * 0.3; }

      // Platform landing collision
      h.onGround = false;
      for (const p of game.platforms) {
        if (h.x + h.r * 0.7 > p.x && h.x - h.r * 0.7 < p.x + p.w) {
          const prevBottom = h.y - h.vy * step * timeScale + h.r;
          const currBottom = h.y + h.r;
          if (h.vy >= 0 && prevBottom <= p.y + 12 && currBottom >= p.y) {
            h.y = p.y - h.r;
            h.vy = 0;
            h.vx *= 0.72;
            h.onGround = true;
          }
        }
      }

      // Update water bullets
      for (let i = game.bullets.length - 1; i >= 0; i--) {
        const b = game.bullets[i];
        b.x += b.vx * step;
        b.y += b.vy * step;
        b.vy += 0.14 * step; // slight water arc

        // Out of bounds or water splash
        if (b.x < -20 || b.x > VIEW_W + 20 || b.y > WATER_Y + 12 || b.y < -20) {
          if (b.y >= WATER_Y) {
            game.splashes.push({ x: b.x, y: WATER_Y, r: 4, maxR: 22, life: 12, color: '#bae6fd' });
          }
          b.alive = false;
        }

        // Hit red barrels
        if (b.alive) {
          for (const barrel of game.barrels) {
            if (!barrel.exploded && Math.hypot(b.x - barrel.x, b.y - barrel.y) <= barrel.r + b.r + 4) {
              b.alive = false;
              explodeBarrel(barrel);
              break;
            }
          }
        }

        // Hit targets
        if (b.alive) {
          for (const t of game.targets) {
            if (!t.alive) continue;
            if (Math.hypot(b.x - t.x, b.y - t.y) <= t.r + b.r + 6) {
              b.alive = false;
              if (t.shieldChar) {
                game.hintMessage = { text: `ติดโล่รูน! พิมพ์ "${t.shieldChar}" เพื่อทำลายโล่ก่อน`, timer: 120 };
                pushEvent({ type: 'bump', x: t.x, y: t.y, color: '#facc15' });
              } else {
                t.alive = false;
                game.score += 100;
                game.splashes.push({ x: t.x, y: t.y, r: 6, maxR: 38, life: 16, color: '#38bdf8' });
                pushEvent({ type: 'unlock', x: t.x, y: t.y, color: '#38bdf8', text: '+100 💦' });
              }
              break;
            }
          }
        }

        if (!b.alive) game.bullets.splice(i, 1);
      }

      // Check victory (all targets splashed!)
      const remaining = game.targets.filter((t) => t.alive).length;
      if (remaining === 0) {
        game.status = 'won';
        game.score += 150;
        pushEvent({ type: 'win', x: VIEW_W / 2, y: VIEW_H / 2, color: '#4ade80', text: 'SPLASH CLEAR!' });
        return;
      }

      // Check water fall -> humorous splash & instant friendly respawn on starting pier!
      if (h.y > WATER_Y + 14) {
        game.splashes.push({ x: h.x, y: WATER_Y, r: 8, maxR: 46, life: 18, color: '#bae6fd' });
        pushEvent({ type: 'bump', x: h.x, y: WATER_Y, color: '#38bdf8', text: 'ตูม! 💦' });
        h.x = game.spawn.x;
        h.y = game.spawn.y;
        h.vx = 0;
        h.vy = 0;
        h.angle = -0.2;
        h.holding = false;
        h.onGround = true;
        game.ammo = game.maxAmmo;
        game.hintMessage = { text: 'ตกน้ำซ่า! ลองกะมุมยิงใหม่อีกครั้งนะ 💦', timer: 110 };
      }
    };

    game.drainEvents = function () {
      const out = game.events.slice();
      game.events.length = 0;
      return out;
    };

    game.reset = function () { loadStage(game.stage); };
    game.nextStage = function () { loadStage(game.stage + 1); };
    game.randomizeStage = function () { loadStage((game.stage % 5) + 1); };

    loadStage(game.stage);
    return game;
  }

  function render(ctx, view, game) {
    if (!ctx || !game) return;
    ctx.imageSmoothingEnabled = false;

    // 1. Tropical 16-bit Sky Bands (Bullet Bros beach sunset/daylight feel)
    const skyBands = ['#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd'];
    const bandH = Math.ceil(WATER_Y / skyBands.length);
    for (let i = 0; i < skyBands.length; i++) {
      ctx.fillStyle = skyBands[i];
      ctx.fillRect(0, i * bandH, VIEW_W, bandH);
    }

    // 2. Fluffy 16-bit Clouds
    ctx.fillStyle = '#fef3c7';
    const clouds = [[270, 56, 72, 22], [520, 74, 58, 18], [96, 48, 52, 16]];
    for (const [cx, cy, cw, ch] of clouds) {
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillRect(cx + 12, cy - 10, cw - 24, 12);
    }

    // 3. Distant 16-Bit City Skyline Silhouette (just like Bullet Bros!)
    ctx.fillStyle = '#64748b';
    const buildings = [
      [18, 130, 28, 150], [52, 158, 22, 122], [116, 146, 30, 134], [156, 124, 34, 156],
      [212, 152, 26, 128], [248, 118, 36, 162], [296, 140, 28, 140], [344, 110, 38, 170],
      [394, 148, 26, 132], [430, 126, 34, 154], [478, 154, 24, 126], [516, 122, 32, 158],
      [564, 144, 28, 136], [600, 132, 30, 148]
    ];
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx, by, bw, bh);
    }

    // 4. Curved 16-Bit Palm Tree on Starting Island
    ctx.fillStyle = '#92400e';
    for (let i = 0; i < 9; i++) {
      const px = Math.round(38 + i * 8 + (i * i) * 0.45);
      const py = Math.round(238 - i * 11);
      ctx.fillRect(px, py, 10, 13);
    }
    // Palm Fronds
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(102, 124, 56, 12);
    ctx.fillRect(114, 112, 36, 14);
    ctx.fillRect(88, 136, 28, 10);
    ctx.fillRect(146, 136, 26, 10);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(116, 116, 26, 6);

    // 5. Turquoise Lagoon Water + Animated Wave Shimmer
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, WATER_Y, VIEW_W, VIEW_H - WATER_Y);
    ctx.fillStyle = '#22d3ee';
    const waveShift = Math.floor((game.tick * 0.8) % 32);
    for (let x = -32; x < VIEW_W + 32; x += 32) {
      ctx.fillRect(x + waveShift, WATER_Y, 18, 4);
      ctx.fillRect(x + 12 - waveShift, WATER_Y + 18, 14, 3);
    }

    // 6. Islands, Cliffs, Wooden Piers & Floating Rafts
    for (const p of game.platforms) {
      if (p.kind === 'cliff') {
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(p.x + 6, p.y + 18, p.w - 12, p.h - 18);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x, p.y - 4, p.w, 10);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(p.x, p.y - 4, p.w, 4);
      } else if (p.kind === 'raft') {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(p.x, p.y + 8, p.w, 6);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(p.x, p.y, p.w, 10);
        ctx.fillStyle = '#92400e';
        for (let rx = p.x + 8; rx < p.x + p.w - 4; rx += 14) {
          ctx.fillRect(rx, p.y, 3, 10);
        }
      } else {
        // Wooden pier
        ctx.fillStyle = '#b45309';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(p.x + 8, p.y + p.h, 8, Math.max(0, WATER_Y - p.y));
        ctx.fillRect(p.x + p.w - 16, p.y + p.h, 8, Math.max(0, WATER_Y - p.y));
      }
    }

    // 7. Red Water-Balloon Barrels on Rafts/Piers
    for (const b of game.barrels) {
      if (b.exploded) continue;
      const bx = Math.round(b.x - 14);
      const by = Math.round(b.y - 16);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx, by, 28, 30);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx + 3, by + 3, 10, 24);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bx - 1, by + 6, 30, 4);
      ctx.fillRect(bx - 1, by + 20, 30, 4);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💦', b.x, b.y);
    }

    // 8. Targets (Cute Beach Dummies / Crabs + Optional Rune Shield)
    for (const t of game.targets) {
      if (!t.alive) continue;
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      // Body (bright yellow shirt like Bullet Bros target, pixel art style)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(tx - 10, ty + 6, 8, 10);
      ctx.fillRect(tx + 2, ty + 6, 8, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(tx - 11, ty - 8, 22, 16);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(tx - 8, ty - 22, 16, 14);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(tx - 5, ty - 17, 3, 3);
      ctx.fillRect(tx + 2, ty - 17, 3, 3);

      // Rune Shield Aura & Typing Badge
      if (t.shieldChar) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.strokeRect(tx - 18, ty - 28, 36, 48);
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(tx - 15, ty - 52, 30, 22);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx - 15, ty - 52, 30, 22);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 15px "Sarabun", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.shieldChar, tx, ty - 41);
      }
    }

    // 9. Hero (16-Bit Striped Splash Bro with Water Blaster + Aim Guide!)
    const h = game.hero;
    ctx.save();
    ctx.translate(Math.round(h.x), Math.round(h.y));

    // Aim dotted line while holding (super helpful for kids!)
    if (h.holding) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      if (ctx.setLineDash) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(h.angle) * 95, Math.sin(h.angle) * 95);
      ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);
    }

    ctx.rotate(h.angle);
    // Striped shirt body (nod to Bullet Bros!)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10, -8, 20, 18);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10, -6, 20, 3);
    ctx.fillRect(-10, 0, 20, 3);
    ctx.fillRect(-10, 6, 20, 3);
    // Head + headband
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-7, -20, 14, 12);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-8, -19, 16, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, -14, 3, 3);
    // Water Blaster pointing along +X (direction of aim)
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(8, -4, 16, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(10, -2, 12, 4);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(22, -3, 4, 6);
    ctx.restore();

    // 10. Water Bullets & Splash Rings
    for (const b of game.bullets) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 5), 10, 10);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(Math.round(b.x - 3), Math.round(b.y - 3), 6, 6);
    }
    for (const s of game.splashes) {
      ctx.strokeStyle = s.color || '#bae6fd';
      ctx.lineWidth = 3;
      ctx.strokeRect(Math.round(s.x - s.r), Math.round(s.y - s.r), Math.round(s.r * 2), Math.round(s.r * 2));
    }

    // 11. Top-Left SNES HUD (Stage, Water Ammo, Targets Left, Score)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(10, 8, 290, 32);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 8, 290, 32);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px "Sarabun", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const remTargets = game.targets.filter((t) => t.alive).length;
    ctx.fillText(`ด่าน ${game.stage} | 💦 ${game.ammo}/${game.maxAmmo} | 🎯 ${remTargets} | ⭐ ${game.score}`, 18, 24);

    // Refill Key Badge on Top-Right
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(VIEW_W - 166, 8, 156, 32);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W - 166, 8, 156, 32);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.fillText(`พิมพ์ "${game.refillChar}" เติมน้ำ 💦`, VIEW_W - 88, 24);

    // Hint Banner
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(110, 48, 420, 26);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(110, 48, 420, 26);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px "Sarabun", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.hintMessage.text, VIEW_W / 2, 61);
    }

    // Bottom SNES Guide Bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, VIEW_H - 28, VIEW_W, 28);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 12px "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🖱️/Space กดค้างหมุนเล็ง → ปล่อยยิงดีดตัว 💦 | 🖱️ขวา เริ่มด่านใหม่ | ⌨️ พิมพ์อักษรทำลายโล่/เติมน้ำ', VIEW_W / 2, VIEW_H - 14);
  }

  const ArcadePuzzleSplashBros = { createGame, render };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ArcadePuzzleSplashBros;
  }
  if (typeof window !== 'undefined') {
    window.ArcadePuzzleSplashBros = ArcadePuzzleSplashBros;
  }
})();
