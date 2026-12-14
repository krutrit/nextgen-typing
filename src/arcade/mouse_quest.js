// src/arcade/mouse_quest.js - 16-bit Top-Down Mouse + Keyboard Arena Engine
// Powers "Pixel Wizard's Bastion" (wizard_bastion) in NextGen Typing Arcade.
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

const VIEW_W = 640;
const VIEW_H = 360;
const ARENA_MIN_X = 32;
const ARENA_MAX_X = 608;
const ARENA_MIN_Y = 56;
const ARENA_MAX_Y = 316;
const HERO_RADIUS = 14;
const HERO_SPEED = 2.6;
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

function resolveCircleRect(entity, rect) {
  const closestX = clamp(entity.x, rect.x, rect.x + rect.w);
  const closestY = clamp(entity.y, rect.y, rect.y + rect.h);
  const dx = entity.x - closestX;
  const dy = entity.y - closestY;
  const distSq = dx * dx + dy * dy;
  const r = entity.r || HERO_RADIUS;

  if (distSq >= r * r) return false;

  if (distSq === 0) {
    // Center inside rect: push out along nearest edge
    const leftDist = Math.abs(entity.x - rect.x);
    const rightDist = Math.abs(rect.x + rect.w - entity.x);
    const topDist = Math.abs(entity.y - rect.y);
    const bottomDist = Math.abs(rect.y + rect.h - entity.y);
    const minDist = Math.min(leftDist, rightDist, topDist, bottomDist);
    if (minDist === leftDist) entity.x = rect.x - r;
    else if (minDist === rightDist) entity.x = rect.x + rect.w + r;
    else if (minDist === topDist) entity.y = rect.y - r;
    else entity.y = rect.y + rect.h + r;
    return true;
  }

  const dist = Math.sqrt(distSq);
  const overlap = r - dist;
  entity.x += (dx / dist) * overlap;
  entity.y += (dy / dist) * overlap;
  return true;
}

function buildPillars(stage) {
  if (stage <= 1) return [];
  if (stage === 2) {
    return [
      { x: 168, y: 158, w: 36, h: 36 },
      { x: 436, y: 158, w: 36, h: 36 }
    ];
  }
  if (stage === 3) {
    return [
      { x: 158, y: 176, w: 36, h: 36 },
      { x: 446, y: 176, w: 36, h: 36 },
      { x: 302, y: 98, w: 36, h: 36 }
    ];
  }
  return [
    { x: 164, y: 112, w: 36, h: 36 },
    { x: 440, y: 112, w: 36, h: 36 },
    { x: 164, y: 234, w: 36, h: 36 },
    { x: 440, y: 234, w: 36, h: 36 }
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
      y: 200,
      vx: 0,
      vy: 0,
      r: HERO_RADIUS,
      facing: 1,
      aimAngle: 0,
      invulnTimer: 0,
      walkPhase: 0
    },
    crosshair: {
      x: 320,
      y: 180,
      inBounds: false,
      lastAction: null,
      feedbackTimer: 0
    },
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
      const baseSpeed = 0.55 + Math.min(0.45, (this.stage - 1) * 0.08);
      if (type === 'slime_fire') {
        return {
          id, x, y, vx: 0, vy: 0, r: 15,
          type: 'slime_fire',
          color: 'orange',
          hp: 1, maxHp: 1, shield: 0,
          char: '', chars: [], charIndex: 0,
          alive: true, hitFlash: 0,
          speed: baseSpeed
        };
      }
      if (type === 'golem_ice') {
        return {
          id, x, y, vx: 0, vy: 0, r: 17,
          type: 'golem_ice',
          color: 'blue',
          hp: 1, maxHp: 1, shield: 1,
          char: '', chars: [], charIndex: 0,
          alive: true, hitFlash: 0,
          speed: baseSpeed * 0.82
        };
      }
      if (type === 'boss_rune') {
        const len = Math.min(3, 2 + Math.floor((this.stage - 3) / 2));
        const chars = [];
        for (let i = 0; i < len; i++) chars.push(this._nextChar());
        return {
          id, x, y, vx: 0, vy: 0, r: 20,
          type: 'boss_rune',
          color: 'gold',
          hp: chars.length, maxHp: chars.length, shield: 0,
          char: chars[0], chars, charIndex: 0,
          alive: true, hitFlash: 0,
          speed: baseSpeed * 0.65
        };
      }
      // bat_rune
      const ch = this._nextChar();
      return {
        id, x, y, vx: 0, vy: 0, r: 15,
        type: 'bat_rune',
        color: 'gold',
        hp: 1, maxHp: 1, shield: 0,
        char: ch, chars: [ch], charIndex: 0,
        alive: true, hitFlash: 0,
        speed: baseSpeed * 0.78
      };
    },

    _pickSafeSpawnPoint() {
      const anchors = [
        { x: 96, y: 100 },
        { x: 544, y: 100 },
        { x: 96, y: 276 },
        { x: 544, y: 276 },
        { x: 320, y: 82 },
        { x: 320, y: 292 },
        { x: 80, y: 196 },
        { x: 560, y: 196 }
      ];
      for (let i = 0; i < anchors.length; i++) {
        const pt = anchors[(this._spawnCursor + i) % anchors.length];
        const dist = Math.hypot(pt.x - this.hero.x, pt.y - this.hero.y);
        if (dist >= 120) {
          this._spawnCursor = (this._spawnCursor + i + 1) % anchors.length;
          return { x: pt.x, y: pt.y };
        }
      }
      return { x: 96, y: 100 };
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
      const pt = this._pickSafeSpawnPoint();
      this.enemies.push(this._makeEnemy(type, pt.x, pt.y));
    },

    _spawnPickup(type, x, y) {
      const px = clamp(x, ARENA_MIN_X + 16, ARENA_MAX_X - 16);
      const py = clamp(y, ARENA_MIN_Y + 16, ARENA_MAX_Y - 16);
      this.pickups.push({
        id: `pk_${this._nextId++}`,
        x: px,
        y: py,
        r: 10,
        type,
        collected: false,
        bobPhase: 0
      });
    },

    _spawnDangerZone() {
      const x = clamp(this.hero.x + ((this._nextId % 2 === 0 ? 1 : -1) * 18), ARENA_MIN_X + 36, ARENA_MAX_X - 36);
      const y = clamp(this.hero.y + ((this._nextId % 3 === 0 ? 1 : -1) * 14), ARENA_MIN_Y + 36, ARENA_MAX_Y - 36);
      const maxTimer = this.stage <= 2 ? 120 : 96; // 1.6s–2.0s telegraphed warning
      this.dangerZones.push({
        id: `dz_${this._nextId++}`,
        x,
        y,
        r: 34,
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

      // Drop helpful pickups for arrow-key collection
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

      // Knockback away from threat
      let dx = this.hero.x - sourceX;
      let dy = this.hero.y - sourceY;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) {
        dx = -this.hero.facing;
        dy = 0;
      } else {
        dx /= dist;
        dy /= dist;
      }
      this.hero.x = clamp(this.hero.x + dx * 28, ARENA_MIN_X, ARENA_MAX_X);
      this.hero.y = clamp(this.hero.y + dy * 28, ARENA_MIN_Y, ARENA_MAX_Y);
      for (const pillar of this.pillars) {
        resolveCircleRect(this.hero, pillar);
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
      this.pillars = buildPillars(this.stage);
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
        y: 200,
        vx: 0,
        vy: 0,
        r: HERO_RADIUS,
        facing: 1,
        aimAngle: 0,
        invulnTimer: 0,
        walkPhase: 0
      };
      this.crosshair = {
        x: 320,
        y: 180,
        inBounds: false,
        lastAction: null,
        feedbackTimer: 0
      };

      // Gentle opening wave: 1 slime_fire, 1 golem_ice, 1 bat_rune spaced safely from hero
      this.enemies.push(this._makeEnemy('slime_fire', 120, 128));
      this.enemies.push(this._makeEnemy('golem_ice', 520, 128));
      this.enemies.push(this._makeEnemy('bat_rune', 320, 82));

      // Starter star pickup to encourage arrow-key movement
      this._spawnPickup('star', 320, 286);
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

      // Ice Golem with active blue shield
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
        // Left-clicked a shielded ice golem -> gentle hint, no heart loss
        this.hintMessage = { text: 'ลองคลิกขวา ❄️', timer: 120 };
        this.pushEvent('wrong_click', target.x, target.y, { text: this.hintMessage.text, color: '#38bdf8' });
        return { handled: true, action: spellType, hit: false, defeated: false, wrongButton: true, target };
      }

      // Fire Slime OR unshielded orange Golem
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

      // 3. Hero 4-way Arrow movement
      let moveX = 0;
      let moveY = 0;
      if (keysHeld.left) moveX -= 1;
      if (keysHeld.right) moveX += 1;
      if (keysHeld.up) moveY -= 1;
      if (keysHeld.down) moveY += 1;

      if (moveX !== 0 || moveY !== 0) {
        const mag = Math.hypot(moveX, moveY);
        moveX /= mag;
        moveY /= mag;
        h.vx = moveX * HERO_SPEED;
        h.vy = moveY * HERO_SPEED;
        h.x += h.vx * step;
        h.y += h.vy * step;
        h.walkPhase += 0.22 * step;
        if (moveX < 0) h.facing = -1;
        else if (moveX > 0) h.facing = 1;
      } else {
        h.vx = 0;
        h.vy = 0;
      }

      // Clamp to arena bounds & resolve stone pillar collisions
      h.x = clamp(h.x, ARENA_MIN_X, ARENA_MAX_X);
      h.y = clamp(h.y, ARENA_MIN_Y, ARENA_MAX_Y);
      for (const pillar of this.pillars) {
        resolveCircleRect(h, pillar);
      }
      h.x = clamp(h.x, ARENA_MIN_X, ARENA_MAX_X);
      h.y = clamp(h.y, ARENA_MIN_Y, ARENA_MAX_Y);

      // 4. Pickups collection
      for (const p of this.pickups) {
        if (p.collected) continue;
        p.bobPhase += 0.1 * step;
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

      // 5. Danger zones (telegraphed Arrow-key dodge circles)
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
          const dist = Math.hypot(h.x - dz.x, h.y - dz.y);
          if (dist <= dz.r + h.r * 0.5) {
            this._hurtHero(dz.x, dz.y);
          }
          this.dangerZones.splice(i, 1);
        }
      }

      // 6. Enemy movement & contact damage
      const speedMult = this.phase === 'rune' ? 0.5 : 1.0;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - step);

        const dx = h.x - e.x;
        const dy = h.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const moveSpd = e.speed * speedMult;
        e.vx = (dx / dist) * moveSpd;
        e.vy = (dy / dist) * moveSpd;
        e.x = clamp(e.x + e.vx * step, ARENA_MIN_X, ARENA_MAX_X);
        e.y = clamp(e.y + e.vy * step, ARENA_MIN_Y, ARENA_MAX_Y);

        for (const pillar of this.pillars) {
          resolveCircleRect(e, pillar);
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
