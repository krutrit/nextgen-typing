// src/arcade/mouse_quest.js - 16-bit Side-View Castle Defense Engine (Mouse + Keyboard)
// Powers "Pixel Wizard's Bastion" (wizard_bastion) in NextGen Typing Arcade.
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

(function () {
'use strict';

const VIEW_W = 640;
const VIEW_H = 360;
const GROUND_Y = 288;
const ARENA_MIN_X = 24;
const ARENA_MAX_X = 616;
const ARENA_MIN_Y = 48;
const HERO_RADIUS = 14;
const HERO_SPEED = 3.0;
const GRAVITY = 0.48;
const JUMP_VY = -9.2;
const HITBOX_FORGIVENESS = 8;
const CLICK_DEBOUNCE_MS = 120;
const INVULN_FRAMES = 108; // 1.8 seconds at 60 FPS
const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];
const PHASE_SEQUENCE = ['combat', 'rune', 'move'];
const PHASE_DURATION = 240; // 4 seconds per paced phase

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sanitizeLessonChars(chars) {
  if (!Array.isArray(chars)) return DEFAULT_CHARS.slice();
  const cleaned = chars
    .filter(c => typeof c === 'string' && c.trim().length > 0)
    .map(c => c.trim());
  return cleaned.length > 0 ? cleaned : DEFAULT_CHARS.slice();
}

function isAsciiLetter(ch) {
  return typeof ch === 'string' && ch.length === 1 && ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'));
}

function charsMatch(targetChar, typedChar) {
  if (!targetChar || !typedChar) return false;
  if (targetChar === typedChar) return true;
  if (isAsciiLetter(targetChar) && isAsciiLetter(typedChar)) {
    return targetChar.toLowerCase() === typedChar.toLowerCase();
  }
  return false;
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function buildPlatforms(stage) {
  if (stage <= 1) {
    return [
      { x: 260, y: 215, w: 120, h: 16 }
    ];
  }
  return [
    { x: 90, y: 215, w: 120, h: 16 },
    { x: 430, y: 215, w: 120, h: 16 }
  ];
}

function createGame(lessonCharsInput, stageInput = 1) {
  // Support both createGame(lessonChars, stage) and createGame({ lessonChars, stage })
  let rawChars = lessonCharsInput;
  let initialStage = stageInput;
  if (lessonCharsInput && !Array.isArray(lessonCharsInput) && typeof lessonCharsInput === 'object') {
    rawChars = lessonCharsInput.lessonChars;
    initialStage = lessonCharsInput.stage || 1;
  }

  const sanitizedChars = sanitizeLessonChars(rawChars);
  const startStage = Math.max(1, Math.floor(Number(initialStage) || 1));

  const game = {
    mode: 'mouse_arcade',
    gameKey: 'wizard_bastion',
    viewMode: 'side_view',
    groundY: GROUND_Y,
    width: VIEW_W,
    height: VIEW_H,
    stage: startStage,
    status: 'playing', // 'playing' | 'won' | 'lost'
    hearts: 3,
    maxHearts: 3,
    score: 0,
    combo: 0,
    defeatedCount: 0,
    targetDefeats: 8 + (startStage - 1) * 2,
    lessonChars: sanitizedChars,
    phase: 'combat', // 'move' | 'combat' | 'rune'
    phaseTimer: PHASE_DURATION,
    hero: {
      x: 320,
      y: GROUND_Y - HERO_RADIUS,
      vx: 0,
      vy: 0,
      r: HERO_RADIUS,
      facing: 1,
      aimAngle: 0,
      invulnTimer: 0,
      walkPhase: 0,
      onGround: true,
      dropTimer: 0
    },
    crosshair: {
      x: 320,
      y: 180,
      inBounds: false,
      lastAction: null,
      feedbackTimer: 0
    },
    platforms: [],
    pillars: [],
    dangerZones: [],
    pickups: [],
    enemies: [],
    projectiles: [],
    hintMessage: { text: '', timer: 0 },
    events: [],

    _nextId: 1,
    _charCursor: 0,
    _spawnCursor: 0,
    _spawnCooldown: 90,
    _dangerCooldown: 180,
    _lastClickTime: null,

    pushEvent(type, x, y, extra = {}) {
      this.events.push({ type, x, y, ...extra });
    },

    drainEvents() {
      const copy = this.events.slice();
      this.events.length = 0;
      return copy;
    },

    _nextChar() {
      const ch = this.lessonChars[this._charCursor % this.lessonChars.length];
      this._charCursor++;
      return ch;
    },

    _makeEnemy(type, x, y) {
      const id = `e_${this._nextId++}`;
      const baseSpeed = 0.6 + Math.min(0.45, (this.stage - 1) * 0.08);
      if (type === 'slime_fire') {
        const r = 15;
        return {
          id,
          x: clamp(x, ARENA_MIN_X, ARENA_MAX_X),
          y: GROUND_Y - r,
          vx: 0,
          vy: 0,
          r,
          type: 'slime_fire',
          color: 'orange',
          flying: false,
          hp: 1,
          maxHp: 1,
          shield: 0,
          char: '',
          chars: [],
          charIndex: 0,
          alive: true,
          hitFlash: 0,
          speed: baseSpeed
        };
      }
      if (type === 'golem_ice') {
        const baseY = clamp(y, 95, 210);
        return {
          id,
          x: clamp(x, ARENA_MIN_X, ARENA_MAX_X),
          y: baseY,
          baseY,
          hoverPhase: (this._nextId * 1.1) % (Math.PI * 2),
          vx: 0,
          vy: 0,
          r: 17,
          type: 'golem_ice',
          color: 'blue',
          flying: true,
          hp: 1,
          maxHp: 1,
          shield: 1,
          char: '',
          chars: [],
          charIndex: 0,
          alive: true,
          hitFlash: 0,
          speed: baseSpeed * 0.85
        };
      }
      if (type === 'boss_rune') {
        const len = Math.min(3, 2 + Math.floor((this.stage - 3) / 2));
        const chars = [];
        for (let i = 0; i < len; i++) chars.push(this._nextChar());
        const baseY = clamp(y, 75, 155);
        return {
          id,
          x: clamp(x, ARENA_MIN_X, ARENA_MAX_X),
          y: baseY,
          baseY,
          hoverPhase: (this._nextId * 0.9) % (Math.PI * 2),
          vx: 0,
          vy: 0,
          r: 20,
          type: 'boss_rune',
          color: 'gold',
          flying: true,
          hp: chars.length,
          maxHp: chars.length,
          shield: 0,
          char: chars[0],
          chars,
          charIndex: 0,
          alive: true,
          hitFlash: 0,
          speed: baseSpeed * 0.65
        };
      }
      // bat_rune
      const ch = this._nextChar();
      const baseY = clamp(y, 75, 155);
      return {
        id,
        x: clamp(x, ARENA_MIN_X, ARENA_MAX_X),
        y: baseY,
        baseY,
        hoverPhase: (this._nextId * 1.3) % (Math.PI * 2),
        vx: 0,
        vy: 0,
        r: 15,
        type: 'bat_rune',
        color: 'gold',
        flying: true,
        hp: 1,
        maxHp: 1,
        shield: 0,
        char: ch,
        chars: [ch],
        charIndex: 0,
        alive: true,
        hitFlash: 0,
        speed: baseSpeed * 0.78
      };
    },

    _pickSafeSpawnPoint(type) {
      let anchors;
      if (type === 'slime_fire') {
        anchors = [
          { x: 40, y: GROUND_Y - 15 },
          { x: 600, y: GROUND_Y - 15 },
          { x: 64, y: GROUND_Y - 15 },
          { x: 576, y: GROUND_Y - 15 }
        ];
      } else if (type === 'golem_ice') {
        anchors = [
          { x: 56, y: 155 },
          { x: 584, y: 155 },
          { x: 96, y: 120 },
          { x: 544, y: 185 }
        ];
      } else {
        anchors = [
          { x: 88, y: 100 },
          { x: 552, y: 100 },
          { x: 320, y: 88 },
          { x: 160, y: 132 },
          { x: 480, y: 132 }
        ];
      }

      for (let i = 0; i < anchors.length; i++) {
        const pt = anchors[(this._spawnCursor + i) % anchors.length];
        const dist = Math.hypot(pt.x - this.hero.x, pt.y - this.hero.y);
        if (dist >= 120) {
          this._spawnCursor = (this._spawnCursor + i + 1) % anchors.length;
          return { x: pt.x, y: pt.y };
        }
      }
      // Fallback to farthest anchor
      let farthest = anchors[0];
      let bestDist = -1;
      for (const pt of anchors) {
        const d = Math.hypot(pt.x - this.hero.x, pt.y - this.hero.y);
        if (d > bestDist) {
          bestDist = d;
          farthest = pt;
        }
      }
      return { x: farthest.x, y: farthest.y };
    },

    _spawnNextEnemy() {
      const aliveCount = this.enemies.filter(e => e.alive).length;
      if (this.defeatedCount + aliveCount >= this.targetDefeats) return;

      const remainingToSpawn = this.targetDefeats - (this.defeatedCount + aliveCount);
      let type;
      if (this.stage >= 3 && remainingToSpawn === 1 && !this.enemies.some(e => e.alive && e.type === 'boss_rune')) {
        type = 'boss_rune';
      } else {
        const cycle = ['slime_fire', 'golem_ice', 'bat_rune'];
        type = cycle[this._spawnCursor % cycle.length];
      }
      const pt = this._pickSafeSpawnPoint(type);
      this.enemies.push(this._makeEnemy(type, pt.x, pt.y));
    },

    _spawnPickup(type, x, y) {
      const px = clamp(x, ARENA_MIN_X + 16, ARENA_MAX_X - 16);
      const py = clamp(y, ARENA_MIN_Y + 16, GROUND_Y - 10);
      this.pickups.push({
        id: `pk_${this._nextId++}`,
        x: px,
        y: py,
        vy: 0,
        r: 10,
        type,
        collected: false,
        onGround: false,
        bobPhase: 0
      });
    },

    _spawnDangerZone() {
      const x = clamp(this.hero.x + ((this._nextId % 2 === 0 ? 1 : -1) * 18), ARENA_MIN_X + 32, ARENA_MAX_X - 32);
      const y = GROUND_Y - 12;
      const maxTimer = this.stage <= 2 ? 120 : 96; // 1.6s–2.0s telegraphed warning
      this.dangerZones.push({
        id: `dz_${this._nextId++}`,
        x,
        y,
        r: 28,
        timer: maxTimer,
        maxTimer,
        active: false,
        resolved: false
      });
    },

    _checkWinCondition() {
      if (this.status === 'playing' && this.defeatedCount >= this.targetDefeats) {
        this.status = 'won';
        this.score += 250;
        this.pushEvent('win', this.hero.x, this.hero.y, { text: 'STAGE CLEAR!', color: '#facc15' });
      }
    },

    _defeatEnemy(enemy, pointsBase) {
      enemy.alive = false;
      this.defeatedCount++;
      this.combo++;
      const gained = pointsBase + this.combo * 10;
      this.score += gained;
      this.pushEvent('defeat', enemy.x, enemy.y, { text: `+${gained}`, color: enemy.color });

      // Drop helpful pickups that fall onto balconies / castle bridge
      const hasActiveHeart = this.pickups.some(p => !p.collected && p.type === 'heart');
      if (this.hearts < this.maxHearts && !hasActiveHeart && (enemy.type === 'bat_rune' || enemy.type === 'boss_rune' || this.defeatedCount % 3 === 0)) {
        this._spawnPickup('heart', enemy.x, enemy.y);
      } else if (this.defeatedCount % 2 === 0) {
        this._spawnPickup('star', enemy.x, enemy.y);
      }

      this._checkWinCondition();
    },

    _hurtHero(sourceX, sourceY) {
      if (this.status !== 'playing' || this.hero.invulnTimer > 0) return false;
      this.hearts = Math.max(0, this.hearts - 1);
      this.combo = 0;
      this.hero.invulnTimer = INVULN_FRAMES;

      // Side-view horizontal knockback away from threat + tiny recoil hop
      let dir = this.hero.x >= sourceX ? 1 : -1;
      if (Math.abs(this.hero.x - sourceX) < 0.001) {
        dir = -this.hero.facing;
      }
      this.hero.x = clamp(this.hero.x + dir * 28, ARENA_MIN_X, ARENA_MAX_X);
      if (this.hero.onGround) {
        this.hero.vy = -3.8;
        this.hero.onGround = false;
      }

      this.pushEvent('hurt', this.hero.x, this.hero.y, { text: '-1 ♥', color: '#ef4444' });

      if (this.hearts <= 0) {
        this.status = 'lost';
        this.pushEvent('lose', this.hero.x, this.hero.y, { text: 'TRY AGAIN', color: '#ef4444' });
      }
      return true;
    },

    buildStage() {
      this.status = 'playing';
      this.hearts = this.maxHearts;
      this.combo = 0;
      this.defeatedCount = 0;
      this.targetDefeats = 8 + (this.stage - 1) * 2;
      this.phase = 'combat';
      this.phaseTimer = PHASE_DURATION;
      this.platforms = buildPlatforms(this.stage);
      this.pillars = [];
      this.dangerZones = [];
      this.pickups = [];
      this.enemies = [];
      this.projectiles = [];
      this.events = [];
      this.hintMessage = { text: '', timer: 0 };
      this._spawnCooldown = 90;
      this._dangerCooldown = 180;
      this._lastClickTime = null;

      this.hero = {
        x: 320,
        y: GROUND_Y - HERO_RADIUS,
        vx: 0,
        vy: 0,
        r: HERO_RADIUS,
        facing: 1,
        aimAngle: 0,
        invulnTimer: 0,
        walkPhase: 0,
        onGround: true,
        dropTimer: 0
      };
      this.crosshair = {
        x: 320,
        y: 180,
        inBounds: false,
        lastAction: null,
        feedbackTimer: 0
      };

      // Gentle opening wave: 1 ground slime_fire, 1 mid-sky golem_ice, 1 upper-sky bat_rune
      this.enemies.push(this._makeEnemy('slime_fire', 80, GROUND_Y - 15));
      this.enemies.push(this._makeEnemy('golem_ice', 540, 165));
      this.enemies.push(this._makeEnemy('bat_rune', 320, 105));

      // Starter star pickup on the first balcony to encourage jumping with ArrowUp
      const starterPlat = this.platforms[0];
      if (starterPlat) {
        this._spawnPickup('star', starterPlat.x + starterPlat.w / 2, starterPlat.y - 10);
      } else {
        this._spawnPickup('star', 180, GROUND_Y - 10);
      }
    },

    reset() {
      this.score = 0;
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

    setAim(vx, vy, inBounds = true) {
      const clampedX = clamp(Number(vx) || 0, 0, VIEW_W);
      const clampedY = clamp(Number(vy) || 0, 0, VIEW_H);
      this.crosshair.x = clampedX;
      this.crosshair.y = clampedY;
      this.crosshair.inBounds = Boolean(inBounds);
      this.hero.aimAngle = Math.atan2(clampedY - this.hero.y, clampedX - this.hero.x);
      if (this.crosshair.inBounds && Math.abs(clampedX - this.hero.x) > 4) {
        this.hero.facing = clampedX >= this.hero.x ? 1 : -1;
      }
    },

    handleMouseAction(button, vx, vy, opts = {}) {
      if (this.status !== 'playing') {
        return { handled: false, reason: 'not_playing' };
      }

      // Trackpad fallback: Shift + Left-Click acts as Right-Click
      let effectiveButton = button;
      if (button === 0 && opts && opts.shiftKey) {
        effectiveButton = 2;
      }
      if (effectiveButton !== 0 && effectiveButton !== 2) {
        return { handled: false, reason: 'unsupported_button' };
      }

      const now = (opts && typeof opts.now === 'number') ? opts.now : Date.now();
      if (!(opts && opts.ignoreDebounce) && this._lastClickTime !== null && (now - this._lastClickTime) < CLICK_DEBOUNCE_MS) {
        return { handled: false, debounced: true };
      }
      this._lastClickTime = now;

      this.setAim(vx, vy, true);
      const tx = this.crosshair.x;
      const ty = this.crosshair.y;

      const spellType = effectiveButton === 0 ? 'fire' : 'frost';
      const spellColor = spellType === 'fire' ? '#ff7b29' : '#38bdf8';
      this.crosshair.lastAction = spellType;
      this.crosshair.feedbackTimer = 14;

      const dx = tx - this.hero.x;
      const dy = ty - this.hero.y;
      const dist = Math.hypot(dx, dy) || 1;
      this.projectiles.push({
        x: this.hero.x,
        y: this.hero.y,
        vx: (dx / dist) * 14,
        vy: (dy / dist) * 14,
        tx,
        ty,
        type: spellType,
        color: spellColor,
        life: 1
      });
      this.pushEvent(spellType, tx, ty, { color: spellColor });

      // Find best hit enemy: direct click within (r + 8px) first, then ray tolerance along hero->click
      let target = null;
      let bestDist = Infinity;

      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - tx, e.y - ty);
        if (d <= e.r + HITBOX_FORGIVENESS && d < bestDist) {
          bestDist = d;
          target = e;
        }
      }

      if (!target) {
        let bestRayDist = Infinity;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const segDist = pointToSegmentDist(e.x, e.y, this.hero.x, this.hero.y, tx, ty);
          if (segDist <= e.r + HITBOX_FORGIVENESS) {
            const dToClick = Math.hypot(e.x - tx, e.y - ty);
            if (dToClick < bestRayDist) {
              bestRayDist = dToClick;
              target = e;
            }
          }
        }
      }

      if (!target) {
        return { handled: true, action: spellType, hit: false, defeated: false, wrongButton: false, target: null };
      }

      // Rune enemies require keyboard typing
      if (target.type === 'bat_rune' || target.type === 'boss_rune') {
        this.hintMessage = { text: `พิมพ์อักษร ${target.char} ⌨️`, timer: 120 };
        this.pushEvent('wrong_click', target.x, target.y, { text: this.hintMessage.text, color: '#facc15' });
        return { handled: true, action: spellType, hit: false, defeated: false, wrongButton: true, target };
      }

      // Flying Ice Gargoyle (golem_ice) with active blue shield
      if (target.type === 'golem_ice' && target.shield > 0) {
        if (effectiveButton === 2) {
          target.shield = 0;
          target.hitFlash = 12;
          if (this.stage <= 3) {
            target.hp = 0;
            this._defeatEnemy(target, 120);
            return { handled: true, action: spellType, hit: true, defeated: true, wrongButton: false, target };
          }
          // Stage 4+: break shield and turn orange (hp: 1) for Left-Click combo!
          target.color = 'orange';
          target.hp = 1;
          this.hintMessage = { text: 'เกราะแตกแล้ว! คลิกซ้าย 🔥', timer: 90 };
          this.pushEvent('hit_enemy', target.x, target.y, { text: 'BREAK! ❄️', color: '#38bdf8' });
          return { handled: true, action: spellType, hit: true, defeated: false, wrongButton: false, target };
        }
        // Left-clicked a shielded ice gargoyle -> gentle hint, no heart loss
        this.hintMessage = { text: 'ลองคลิกขวา ❄️', timer: 120 };
        this.pushEvent('wrong_click', target.x, target.y, { text: this.hintMessage.text, color: '#38bdf8' });
        return { handled: true, action: spellType, hit: false, defeated: false, wrongButton: true, target };
      }

      // Ground Fire Slime OR unshielded orange Gargoyle
      if (effectiveButton === 0) {
        target.hp -= 1;
        target.hitFlash = 10;
        if (target.hp <= 0) {
          this._defeatEnemy(target, 100);
          return { handled: true, action: spellType, hit: true, defeated: true, wrongButton: false, target };
        }
        this.pushEvent('hit_enemy', target.x, target.y, { color: '#ff7b29' });
        return { handled: true, action: spellType, hit: true, defeated: false, wrongButton: false, target };
      }

      // Right-clicked an orange enemy -> gentle hint, no heart loss
      this.hintMessage = { text: 'ลองคลิกซ้าย 🔥', timer: 120 };
      this.pushEvent('wrong_click', target.x, target.y, { text: this.hintMessage.text, color: '#ff7b29' });
      return { handled: true, action: spellType, hit: false, defeated: false, wrongButton: true, target };
    },

    castSpell(char) {
      if (this.status !== 'playing') return { hit: false };
      const typed = (typeof char === 'string') ? char.trim() : '';
      if (!typed) return { hit: false };

      let target = null;
      let bestDist = Infinity;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.type !== 'bat_rune' && e.type !== 'boss_rune') continue;
        if (!charsMatch(e.char, typed)) continue;
        const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }

      if (!target) return { hit: false };

      this.crosshair.lastAction = 'lightning';
      this.crosshair.feedbackTimer = 16;

      const dx = target.x - this.hero.x;
      const dy = target.y - this.hero.y;
      const dist = Math.hypot(dx, dy) || 1;
      this.projectiles.push({
        x: this.hero.x,
        y: this.hero.y,
        vx: (dx / dist) * 18,
        vy: (dy / dist) * 18,
        tx: target.x,
        ty: target.y,
        type: 'lightning',
        color: '#facc15',
        life: 1
      });
      this.pushEvent('lightning', target.x, target.y, { text: target.char, color: '#facc15' });

      target.charIndex++;
      target.hp = Math.max(0, target.hp - 1);
      target.hitFlash = 12;

      if (target.charIndex < target.chars.length && target.hp > 0) {
        target.char = target.chars[target.charIndex];
        this.pushEvent('hit_enemy', target.x, target.y, { text: '⚡', color: '#facc15' });
        return { hit: true, defeated: false, enemy: target };
      }

      this._defeatEnemy(target, 150);
      return { hit: true, defeated: true, enemy: target };
    },

    update(keysHeld = {}, dt = 1) {
      if (this.status !== 'playing') return;

      const step = clamp(Number(dt) || 1, 0.1, 3);
      const h = this.hero;

      // 1. Check win condition early in case defeats already reached target
      if (this.defeatedCount >= this.targetDefeats) {
        this._checkWinCondition();
        return;
      }

      // 2. Timers
      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - step);
      if (h.dropTimer > 0) h.dropTimer = Math.max(0, h.dropTimer - step);
      if (this.crosshair.feedbackTimer > 0) this.crosshair.feedbackTimer = Math.max(0, this.crosshair.feedbackTimer - step);
      if (this.hintMessage.timer > 0) {
        this.hintMessage.timer = Math.max(0, this.hintMessage.timer - step);
        if (this.hintMessage.timer <= 0) this.hintMessage.text = '';
      }

      // Phase pacing (alternates combat -> rune -> move so kids don't clash controls)
      this.phaseTimer -= step;
      if (this.phaseTimer <= 0) {
        const idx = PHASE_SEQUENCE.indexOf(this.phase);
        this.phase = PHASE_SEQUENCE[(idx + 1) % PHASE_SEQUENCE.length];
        this.phaseTimer = PHASE_DURATION;
      }

      // 3. Side-View Hero Physics (Walk Left/Right, Jump with ArrowUp, Drop through balcony with ArrowDown)
      let moveX = 0;
      if (keysHeld.left) moveX -= 1;
      if (keysHeld.right) moveX += 1;

      if (moveX !== 0) {
        h.vx = moveX * HERO_SPEED;
        h.x += h.vx * step;
        h.walkPhase += 0.24 * step;
        h.facing = moveX < 0 ? -1 : 1;
      } else {
        h.vx = 0;
      }
      h.x = clamp(h.x, ARENA_MIN_X, ARENA_MAX_X);

      // Drop through balcony platform cleanly when pressing Down on a balcony
      if (keysHeld.down && h.onGround && h.y < GROUND_Y - h.r - 1) {
        h.dropTimer = 14;
        h.onGround = false;
        h.y += 4;
        h.vy = 1.5;
      } else if ((keysHeld.up || keysHeld.jump) && h.onGround) {
        h.vy = JUMP_VY;
        h.onGround = false;
      }

      // Vertical gravity & one-way balcony / ground landing
      const prevBottom = h.y + h.r;
      h.vy = Math.min(14, h.vy + GRAVITY * step);
      h.y += h.vy * step;
      const newBottom = h.y + h.r;
      h.onGround = false;

      if (h.vy >= 0 && h.dropTimer <= 0) {
        for (const plat of this.platforms) {
          const withinX = (h.x + h.r * 0.6 >= plat.x) && (h.x - h.r * 0.6 <= plat.x + plat.w);
          if (withinX && prevBottom <= plat.y + 6 && newBottom >= plat.y) {
            h.y = plat.y - h.r;
            h.vy = 0;
            h.onGround = true;
            break;
          }
        }
      }

      if (h.y + h.r >= GROUND_Y) {
        h.y = GROUND_Y - h.r;
        h.vy = 0;
        h.onGround = true;
      }
      if (h.y < ARENA_MIN_Y) {
        h.y = ARENA_MIN_Y;
        if (h.vy < 0) h.vy = 0;
      }

      // 4. Pickups gravity & collection
      for (const p of this.pickups) {
        if (p.collected) continue;
        p.bobPhase += 0.1 * step;
        if (!p.onGround) {
          const pPrevBottom = p.y + p.r;
          p.vy = Math.min(6, (p.vy || 0) + 0.25 * step);
          p.y += p.vy * step;
          const pNewBottom = p.y + p.r;
          for (const plat of this.platforms) {
            if (p.x >= plat.x && p.x <= plat.x + plat.w && pPrevBottom <= plat.y + 6 && pNewBottom >= plat.y) {
              p.y = plat.y - p.r;
              p.vy = 0;
              p.onGround = true;
              break;
            }
          }
          if (!p.onGround && pNewBottom >= GROUND_Y) {
            p.y = GROUND_Y - p.r;
            p.vy = 0;
            p.onGround = true;
          }
        }
        const dist = Math.hypot(h.x - p.x, h.y - p.y);
        if (dist <= h.r + p.r + 6) {
          p.collected = true;
          if (p.type === 'heart') {
            if (this.hearts < this.maxHearts) {
              this.hearts = Math.min(this.maxHearts, this.hearts + 1);
              this.pushEvent('pickup', p.x, p.y, { text: '+1 ♥', color: '#f43f5e' });
            } else {
              this.score += 50;
              this.pushEvent('pickup', p.x, p.y, { text: '+50', color: '#facc15' });
            }
          } else {
            this.score += 50;
            this.pushEvent('pickup', p.x, p.y, { text: '+50 ★', color: '#facc15' });
          }
        }
      }

      // 5. Sky-dropping Danger Zones (telegraphed vertical sky-beam/meteor strike zones)
      if (this.phase === 'move' || this.stage >= 2) {
        this._dangerCooldown -= step;
        if (this._dangerCooldown <= 0 && this.dangerZones.length < 2) {
          this._spawnDangerZone();
          this._dangerCooldown = this.stage <= 2 ? 220 : 165;
        }
      }
      for (let i = this.dangerZones.length - 1; i >= 0; i--) {
        const dz = this.dangerZones[i];
        dz.timer -= step;
        if (dz.timer <= 0 && !dz.resolved) {
          dz.active = true;
          dz.resolved = true;
          if (Math.abs(h.x - dz.x) <= dz.r + h.r * 0.5) {
            this._hurtHero(dz.x, dz.y);
          }
          this.dangerZones.splice(i, 1);
        }
      }

      // 6. Side-View Enemy movement & contact damage
      const speedMult = this.phase === 'rune' ? 0.5 : 1.0;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - step);

        const dx = h.x - e.x;
        const moveSpd = e.speed * speedMult;

        if (!e.flying) {
          // Ground slime marches along castle rampart bridge
          e.vx = Math.abs(dx) > 1 ? Math.sign(dx) * moveSpd : 0;
          e.vy = 0;
          e.x = clamp(e.x + e.vx * step, ARENA_MIN_X, ARENA_MAX_X);
          e.y = GROUND_Y - e.r;
        } else if (e.type === 'golem_ice') {
          // Flying Ice Gargoyle glides across mid-sky (y: 95..210)
          e.vx = Math.abs(dx) > 2 ? Math.sign(dx) * moveSpd : 0;
          e.hoverPhase = (e.hoverPhase || 0) + 0.06 * speedMult * step;
          e.baseY = clamp(typeof e.baseY === 'number' ? e.baseY : e.y, 95, 210);
          const targetY = clamp(e.baseY + Math.sin(e.hoverPhase) * 14, 95, 210);
          e.vy = (targetY - e.y) * 0.2;
          e.x = clamp(e.x + e.vx * step, ARENA_MIN_X, ARENA_MAX_X);
          e.y = clamp(e.y + e.vy * step, 95, 210);
        } else {
          // Rune Bat / Rune Boss drifts across upper sky (y: 75..155)
          e.vx = Math.abs(dx) > 2 ? Math.sign(dx) * moveSpd : 0;
          e.hoverPhase = (e.hoverPhase || 0) + 0.05 * speedMult * step;
          e.baseY = clamp(typeof e.baseY === 'number' ? e.baseY : e.y, 75, 155);
          const targetY = clamp(e.baseY + Math.sin(e.hoverPhase) * 12, 75, 155);
          e.vy = (targetY - e.y) * 0.2;
          e.x = clamp(e.x + e.vx * step, ARENA_MIN_X, ARENA_MAX_X);
          e.y = clamp(e.y + e.vy * step, 75, 155);
        }

        const contactDist = Math.hypot(h.x - e.x, h.y - e.y);
        if (contactDist <= h.r + e.r - 2) {
          this._hurtHero(e.x, e.y);
          if (this.status !== 'playing') return;
        }
      }

      // 7. Projectiles update
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += (pr.tx - pr.x) * Math.min(1, 0.45 * step);
        pr.y += (pr.ty - pr.y) * Math.min(1, 0.45 * step);
        pr.life -= 0.1 * step;
        if (pr.life <= 0) this.projectiles.splice(i, 1);
      }

      // 8. Wave spawning
      const maxConcurrent = Math.min(5, 3 + Math.floor((this.stage - 1) / 2));
      const aliveCount = this.enemies.filter(e => e.alive).length;
      if (aliveCount < maxConcurrent && (this.defeatedCount + aliveCount) < this.targetDefeats) {
        this._spawnCooldown -= step;
        if (this._spawnCooldown <= 0 || aliveCount === 0) {
          this._spawnNextEnemy();
          this._spawnCooldown = Math.max(45, 95 - this.stage * 8);
        }
      }
    }
  };

  game.buildStage();
  return game;
}

const ArcadeMouseQuest = {
  createGame
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadeMouseQuest;
}
if (typeof window !== 'undefined') {
  window.ArcadeMouseQuest = ArcadeMouseQuest;
}
})();
