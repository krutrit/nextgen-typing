// src/arcade/puzzle_counterweight.js - 16-bit Side-View Castle Canyon Physics Lever/Scale Puzzle
// "สะพานตาชั่งอัศวินจิ๋ว" (Counterweight Bridge / counterweight_bridge) for NextGen Typing Arcade.
// Pure JS UMD module with zero DOM dependencies and minimal-canvas-safe 16-bit renderer.

(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArcadePuzzleCounterweight = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  const VIEW_W = 640;
  const VIEW_H = 360;
  const DECK_Y = 198;
  const PIVOT_X = 320;
  const PIVOT_Y = 204;
  const BEAM_HALF_W = 174;
  const LEFT_CLIFF_EDGE = 136;
  const RIGHT_CLIFF_EDGE = 504;
  const GOAL_X = 556;
  const MAX_PLACED = 6;
  const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

  const WEIGHT_PALETTE = {
    1: { fill: '#38bdf8', hi: '#bae6fd', shadow: '#0369a1', text: '#082f49' },
    2: { fill: '#4ade80', hi: '#bbf7d0', shadow: '#15803d', text: '#052e16' },
    3: { fill: '#fbbf24', hi: '#fef08a', shadow: '#b45309', text: '#451a03' },
    4: { fill: '#fb923c', hi: '#fed7aa', shadow: '#c2410c', text: '#431407' },
    5: { fill: '#f87171', hi: '#fecaca', shadow: '#b91c1c', text: '#450a0a' },
    6: { fill: '#c084fc', hi: '#e9d5ff', shadow: '#7e22ce', text: '#3b0764' },
    7: { fill: '#f472b6', hi: '#fbcfe8', shadow: '#be185d', text: '#500724' }
  };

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

  function uniqueOrder(arr) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (!seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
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

  function splitTargetBlocks(targetWeight) {
    if (targetWeight <= 5) return [targetWeight];
    if (targetWeight <= 10) {
      const a = Math.ceil(targetWeight / 2);
      const b = targetWeight - a;
      return [a, b];
    }
    const a = Math.ceil(targetWeight / 3);
    const b = Math.ceil((targetWeight - a) / 2);
    const c = targetWeight - a - b;
    return [a, b, c].filter(v => v > 0);
  }

  function buildTrayLayout(trayKgs, lessonChars) {
    const distinct = uniqueOrder(lessonChars);
    const count = trayKgs.length;
    const cardW = count >= 5 ? 88 : 98;
    const cardH = 48;
    const gap = count >= 5 ? 12 : 16;
    const totalW = count * cardW + (count - 1) * gap;
    const startX = Math.round((VIEW_W - totalW) / 2);
    const y = 274;

    return trayKgs.map((kg, idx) => {
      const pal = WEIGHT_PALETTE[kg] || WEIGHT_PALETTE[3];
      return {
        id: `tray_${idx}_${kg}`,
        kg,
        char: distinct[idx % distinct.length],
        x: startX + idx * (cardW + gap),
        y,
        w: cardW,
        h: cardH,
        fill: pal.fill,
        hi: pal.hi,
        shadow: pal.shadow,
        textColor: pal.text,
        unlocked: false,
        pulseTimer: 0
      };
    });
  }

  function pickStageConfig(stage, lessonChars, randomized, prevTarget) {
    let trayKgs;
    let solutionWeights;

    if (!randomized) {
      if (stage === 1) {
        trayKgs = [1, 2, 3, 5];
        solutionWeights = [2, 3]; // 5 kg
      } else if (stage === 2) {
        trayKgs = [1, 2, 3, 5];
        solutionWeights = [2, 5]; // 7 kg
      } else if (stage === 3) {
        trayKgs = [1, 2, 4, 5];
        solutionWeights = [4, 5]; // 9 kg
      } else if (stage === 4) {
        trayKgs = [2, 3, 5, 6];
        solutionWeights = [6, 6]; // 12 kg
      } else {
        trayKgs = [1, 2, 3, 5, 7];
        const presets = [
          [7, 5, 2],       // 14
          [7, 5, 3],       // 15
          [7, 7, 2],       // 16
          [7, 5, 3, 2],    // 17
          [7, 7, 3, 1]     // 18
        ];
        solutionWeights = presets[(stage - 5) % presets.length].slice();
      }
    } else {
      if (stage <= 2) {
        trayKgs = [1, 2, 3, 5];
      } else if (stage === 3) {
        trayKgs = [1, 2, 4, 5];
      } else if (stage === 4) {
        trayKgs = [2, 3, 5, 6];
      } else {
        trayKgs = [1, 2, 3, 5, 7];
      }

      const minCount = stage <= 1 ? 2 : 2;
      const maxCount = Math.min(4, stage + 1);
      let bestSolution = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const pickCount = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
        const picked = [];
        for (let i = 0; i < pickCount; i++) {
          picked.push(trayKgs[Math.floor(Math.random() * trayKgs.length)]);
        }
        const sum = picked.reduce((a, b) => a + b, 0);
        bestSolution = picked;
        if (sum !== prevTarget) break;
      }
      solutionWeights = bestSolution;
    }

    const targetWeight = solutionWeights.reduce((a, b) => a + b, 0);
    const trayWeights = buildTrayLayout(trayKgs, lessonChars);
    const targetBlocks = splitTargetBlocks(targetWeight);

    return {
      trayWeights,
      solutionWeights,
      targetWeight,
      targetBlocks
    };
  }

  function createGame(lessonCharsInput, stageInput = 1) {
    let rawChars = lessonCharsInput;
    let initialStage = stageInput;
    if (lessonCharsInput && !Array.isArray(lessonCharsInput) && typeof lessonCharsInput === 'object') {
      rawChars = lessonCharsInput.lessonChars;
      initialStage = lessonCharsInput.stage || 1;
    }

    const sanitizedChars = sanitizeLessonChars(rawChars);
    const startStage = Math.max(1, Math.floor(Number(initialStage) || 1));

    const game = {
      mode: 'puzzle_16bit',
      gameKey: 'counterweight_bridge',
      width: VIEW_W,
      height: VIEW_H,
      stage: startStage,
      status: 'playing', // 'playing' | 'won' | 'lost'
      hearts: 3,
      maxHearts: 3,
      score: 0,
      lessonChars: sanitizedChars,
      pointer: { x: 320, y: 180, inBounds: false },
      hintMessage: { text: '', timer: 0 },

      // Counterweight bridge state
      targetWeight: 5,
      leftWeight: 0,
      rightWeight: 5,
      balanced: false,
      tiltAngle: 0.18,
      targetTiltAngle: 0.18,
      tiltVel: 0,
      maxPlaced: MAX_PLACED,
      trayWeights: [],
      placedWeights: [],
      targetBlocks: [],
      solutionWeights: [],

      // Clickable right-cliff CROSS trigger
      crossTrigger: { x: 514, y: 120, w: 114, h: 78 },

      // 16-bit Knight state
      knight: {
        x: 68,
        y: DECK_Y,
        vx: 0,
        vy: 0,
        facing: 1,
        walkPhase: 0,
        bouncing: false,
        bounceCount: 0
      },

      autoCrossing: false,
      keyWalkTimer: 0,
      keyWalkDir: 0,
      time: 0,
      events: [],
      _nextWeightId: 1,

      pushEvent(type, x, y, extra = {}) {
        this.events.push({ type, x, y, ...extra });
      },

      drainEvents() {
        const copy = this.events.slice();
        this.events.length = 0;
        return copy;
      },

      setHint(text, duration = 150) {
        this.hintMessage.text = text;
        this.hintMessage.timer = duration;
      },

      _recalcBalance() {
        this.leftWeight = this.placedWeights.reduce((sum, w) => sum + w.kg, 0);
        this.rightWeight = this.targetWeight;
        this.balanced = (this.leftWeight === this.rightWeight);

        if (this.balanced) {
          this.targetTiltAngle = 0;
        } else if (this.leftWeight < this.rightWeight) {
          const diff = this.rightWeight - this.leftWeight;
          this.targetTiltAngle = clamp(0.08 + diff * 0.025, 0.09, 0.24);
        } else {
          const diff = this.leftWeight - this.rightWeight;
          this.targetTiltAngle = -clamp(0.08 + diff * 0.025, 0.09, 0.24);
        }
      },

      _loadStage(stageNum, randomized = false) {
        const prevTarget = this.targetWeight;
        this.stage = Math.max(1, Math.floor(Number(stageNum) || 1));
        this.status = 'playing';
        this.hearts = this.maxHearts;
        this.placedWeights = [];
        this.autoCrossing = false;
        this.keyWalkTimer = 0;
        this.keyWalkDir = 0;
        this.knight = {
          x: 68,
          y: DECK_Y,
          vx: 0,
          vy: 0,
          facing: 1,
          walkPhase: 0,
          bouncing: false,
          bounceCount: 0
        };

        const cfg = pickStageConfig(this.stage, this.lessonChars, randomized, prevTarget);
        this.trayWeights = cfg.trayWeights;
        this.solutionWeights = cfg.solutionWeights;
        this.targetWeight = cfg.targetWeight;
        this.targetBlocks = cfg.targetBlocks;
        this._recalcBalance();
        this.tiltAngle = this.targetTiltAngle;
        this.tiltVel = 0;
        this.hintMessage = { text: '', timer: 0 };
      },

      _placeWeightFromTray(tw, eventType = 'queue') {
        if (this.status !== 'playing') return false;
        if (this.placedWeights.length >= this.maxPlaced) {
          this.setHint('จานซ้ายเต็มแล้ว! คลิกขวาเพื่อหยิบลูกตุ้มออก', 130);
          this.pushEvent('wrong_click', PIVOT_X - 95, PIVOT_Y - 24, {
            text: 'จานซ้ายเต็ม!',
            color: '#fcd34d'
          });
          return false;
        }
        tw.unlocked = true;
        tw.pulseTimer = 24;

        this.placedWeights.push({
          id: `pw_${this._nextWeightId++}`,
          kg: tw.kg,
          char: tw.char,
          fill: tw.fill,
          hi: tw.hi,
          shadow: tw.shadow,
          textColor: tw.textColor,
          dropAnim: 1
        });

        // Give a crisp physical impulse to the seesaw beam
        this.tiltVel -= 0.028;
        this._recalcBalance();

        const panX = PIVOT_X - 95;
        const panY = PIVOT_Y - 18;
        if (this.balanced) {
          this.setHint('⚖️ สมดุลเป๊ะเลย! กด ➡️ หรือคลิกธงขวาเพื่อเดินข้ามสะพาน!', 180);
          this.pushEvent(eventType, panX, panY, {
            text: `+${tw.kg} kg ✨ สมดุล!`,
            color: '#4ade80'
          });
        } else {
          this.pushEvent(eventType, panX, panY, {
            text: `+${tw.kg} kg`,
            color: '#fde047'
          });
        }
        return true;
      },

      _removePlacedWeight(index = -1) {
        if (this.status !== 'playing') return false;
        if (this.placedWeights.length === 0) {
          this.setHint('ยังไม่มีลูกตุ้มบนฝั่งซ้ายให้หยิบออก', 90);
          return false;
        }
        const removeIdx = (index >= 0 && index < this.placedWeights.length)
          ? index
          : this.placedWeights.length - 1;
        const removed = this.placedWeights.splice(removeIdx, 1)[0];
        this.tiltVel += 0.025;
        this._recalcBalance();
        this.pushEvent('undo', PIVOT_X - 95, PIVOT_Y - 20, {
          text: `-${removed.kg} kg`,
          color: '#fb923c'
        });
        return true;
      },

      startCrossing() {
        if (this.status !== 'playing' || this.knight.bouncing) return false;
        this.autoCrossing = true;
        this.knight.facing = 1;
        return true;
      },

      setPointer(vx, vy, inBounds = true) {
        this.pointer.x = clamp(Number(vx) || 0, 0, VIEW_W);
        this.pointer.y = clamp(Number(vy) || 0, 0, VIEW_H);
        this.pointer.inBounds = Boolean(inBounds);
      },

      castSpell(char) {
        if (this.status !== 'playing' || !char) return false;
        const match = this.trayWeights.find(tw => charsMatch(tw.char, char));
        if (!match) return false;
        return this._placeWeightFromTray(match, 'unlock');
      },

      handleMouseAction(button, vx, vy, opts = {}) {
        if (button === 1) return false; // ignore middle-click
        this.setPointer(vx, vy, true);
        if (this.status !== 'playing') return false;

        const isRightAction = (button === 2) || (button === 0 && Boolean(opts && opts.shiftKey));
        if (isRightAction) {
          // Check if clicking a specific placed weight on the left pan
          const cosA = Math.cos(this.tiltAngle);
          const sinA = Math.sin(this.tiltAngle);
          let hitIdx = -1;
          for (let i = this.placedWeights.length - 1; i >= 0; i--) {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const lx = -124 + col * 30;
            const ly = -20 - row * 24;
            const wx = PIVOT_X + lx * cosA - ly * sinA;
            const wy = PIVOT_Y + lx * sinA + ly * cosA;
            if (Math.hypot(vx - wx, vy - wy) <= 22) {
              hitIdx = i;
              break;
            }
          }
          return this._removePlacedWeight(hitIdx);
        }

        if (button === 0) {
          // 1. Hit-test tray weights (+6px kid-friendly padding)
          for (const tw of this.trayWeights) {
            if (
              vx >= tw.x - 6 && vx <= tw.x + tw.w + 6 &&
              vy >= tw.y - 6 && vy <= tw.y + tw.h + 6
            ) {
              return this._placeWeightFromTray(tw, 'queue');
            }
          }

          // 2. Hit-test right-side CROSS trigger / Castle Flag
          const ct = this.crossTrigger;
          if (
            vx >= ct.x - 8 && vx <= ct.x + ct.w + 8 &&
            vy >= ct.y - 8 && vy <= ct.y + ct.h + 16
          ) {
            this.startCrossing();
            this.pushEvent('step', this.knight.x, this.knight.y - 16);
            return true;
          }
        }

        return false;
      },

      handleKeyAction(key) {
        if (this.status !== 'playing') return false;
        if (key === 'ArrowRight') {
          this.knight.facing = 1;
          this.keyWalkDir = 1;
          this.keyWalkTimer = 10;
          return true;
        }
        if (key === 'ArrowLeft') {
          this.knight.facing = -1;
          this.autoCrossing = false;
          this.keyWalkDir = -1;
          this.keyWalkTimer = 10;
          return true;
        }
        if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
          return this.startCrossing();
        }
        if (key === 'Backspace') {
          return this._removePlacedWeight(-1);
        }
        return false;
      },

      update(keysHeld = {}, dtInput = 1) {
        const dt = clamp(Number(dtInput) || 1, 0.1, 2.5);
        this.time += dt;

        // Spring-damped seesaw rotation
        const angleDiff = this.targetTiltAngle - this.tiltAngle;
        this.tiltVel = (this.tiltVel + angleDiff * 0.16 * dt) * Math.pow(0.76, dt);
        this.tiltAngle += this.tiltVel * dt;
        if (Math.abs(angleDiff) < 0.002 && Math.abs(this.tiltVel) < 0.002) {
          this.tiltAngle = this.targetTiltAngle;
          this.tiltVel = 0;
        }

        // Decay timers
        if (this.hintMessage.timer > 0) {
          this.hintMessage.timer = Math.max(0, this.hintMessage.timer - dt);
        }
        for (const tw of this.trayWeights) {
          if (tw.pulseTimer > 0) tw.pulseTimer = Math.max(0, tw.pulseTimer - dt);
        }
        for (const pw of this.placedWeights) {
          if (pw.dropAnim > 0) pw.dropAnim = Math.max(0, pw.dropAnim - 0.12 * dt);
        }
        if (this.keyWalkTimer > 0) {
          this.keyWalkTimer = Math.max(0, this.keyWalkTimer - dt);
          if (this.keyWalkTimer === 0) this.keyWalkDir = 0;
        }

        const k = this.knight;

        // Humorous bounce-back arc when stepping on an unbalanced seesaw
        if (k.bouncing) {
          k.x += k.vx * dt;
          k.vy += 0.42 * dt;
          k.y += k.vy * dt;
          if (k.x < 44) {
            k.x = 44;
            k.vx = Math.abs(k.vx) * 0.3;
          }
          if (k.y >= DECK_Y) {
            k.y = DECK_Y;
            k.vx = 0;
            k.vy = 0;
            k.x = clamp(k.x, 48, 108);
            k.bouncing = false;
            k.facing = 1;
          }
          return;
        }

        if (this.status !== 'playing') return;

        // Determine walking direction
        let moveDir = 0;
        if (keysHeld && keysHeld.right) {
          moveDir = 1;
        } else if (keysHeld && keysHeld.left) {
          moveDir = -1;
          this.autoCrossing = false;
        } else if (this.autoCrossing) {
          moveDir = 1;
        } else if (this.keyWalkTimer > 0) {
          moveDir = this.keyWalkDir;
        }

        if (moveDir !== 0) {
          k.facing = moveDir;
          k.x = clamp(k.x + moveDir * 2.7 * dt, 36, 590);
          k.walkPhase += 0.24 * dt;
        }

        // Check if Knight stepped onto the seesaw bridge
        if (k.x > LEFT_CLIFF_EDGE + 6 && k.x < RIGHT_CLIFF_EDGE) {
          if (!this.balanced) {
            // Bounce Knight humorously back to left cliff — ZERO heart loss!
            k.bouncing = true;
            k.vx = -3.8;
            k.vy = -5.6;
            k.bounceCount++;
            this.autoCrossing = false;
            this.keyWalkTimer = 0;

            const diff = Math.abs(this.rightWeight - this.leftWeight);
            if (this.leftWeight < this.rightWeight) {
              this.tiltVel += 0.055;
              this.setHint(`ซ้ายเบาไป! เพิ่มน้ำหนักฝั่งซ้ายอีก ${diff} kg`, 180);
              this.pushEvent('bump', k.x, k.y - 20, {
                text: 'ซ้ายเบาไป!',
                color: '#fbbf24'
              });
            } else {
              this.tiltVel -= 0.055;
              this.setHint(`ซ้ายหนักไป! หยิบออก ${diff} kg (คลิกขวา)`, 180);
              this.pushEvent('bump', k.x, k.y - 20, {
                text: 'ซ้ายหนักไป!',
                color: '#fb923c'
              });
            }
            return;
          }
          // Balanced bridge stays flat
          k.y = DECK_Y + Math.sin(this.tiltAngle) * (k.x - PIVOT_X);
        } else {
          k.y = DECK_Y;
        }

        // Victory check when Knight reaches Castle Flag on Right Cliff
        if (k.x >= GOAL_X) {
          this.status = 'won';
          this.autoCrossing = false;
          this.score += 100 + this.stage * 25;
          this.setHint('🎉 ยอดเยี่ยม! อัศวินจิ๋วข้ามสะพานตาชั่งสำเร็จ!', 240);
          this.pushEvent('win', GOAL_X, DECK_Y - 30, {
            text: `🏆 ผ่านด่าน ${this.stage}!`,
            color: '#fde047'
          });
        }
      },

      reset() {
        this._loadStage(this.stage, false);
      },

      nextStage() {
        this._loadStage(this.stage + 1, false);
      },

      randomizeStage() {
        this._loadStage(this.stage, true);
      }
    };

    game._loadStage(startStage, false);
    return game;
  }

  // ---------------------------------------------------------------------------
  // 16-Bit SNES Side-View Renderer (Zero createRadialGradient, No roundRect/ellipse)
  // ---------------------------------------------------------------------------

  function drawPixelBox(ctx, x, y, w, h, fill, hi, shadow, border) {
    ctx.fillStyle = border || '#0f172a';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (hi) {
      ctx.fillStyle = hi;
      ctx.fillRect(x, y, w, 3);
      ctx.fillRect(x, y, 3, h);
    }
    if (shadow) {
      ctx.fillStyle = shadow;
      ctx.fillRect(x, y + h - 3, w, 3);
      ctx.fillRect(x + w - 3, y, 3, h);
    }
  }

  function drawKnight16Bit(ctx, knight, status, time) {
    const x = Math.round(knight.x);
    const y = Math.round(knight.y);
    const dir = knight.facing >= 0 ? 1 : -1;
    const step = Math.sin(knight.walkPhase) * 2.5;
    const cheer = status === 'won' ? Math.abs(Math.sin(time * 0.25)) * 5 : 0;

    ctx.save();
    ctx.translate(x, y - cheer);
    if (dir < 0) ctx.scale(-1, 1);

    // Shadow on ground (only when not high in air)
    if (!knight.bouncing) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(-10, -2, 20, 4);
    }

    // Fluttering red cape
    const capeWave = Math.sin(time * 0.18 + knight.walkPhase) * 2;
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-12, -22, 7, 13 + Math.round(capeWave * 0.5));
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-11, -21, 5, 10);

    // Legs / boots
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, -8 + Math.round(step), 5, 8);
    ctx.fillRect(1, -8 - Math.round(step), 5, 8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-7, -2 + Math.round(step), 6, 3);
    ctx.fillRect(1, -2 - Math.round(step), 6, 3);

    // Armored torso
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-9, -24, 18, 17);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-7, -22, 14, 13);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-6, -21, 5, 10);
    // Gold belt
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-7, -12, 14, 3);

    // Shield (front)
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(4, -21, 8, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(6, -19, 4, 8);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(5, -20, 2, 10);

    // Helmet + Plume
    ctx.fillStyle = '#dc2626'; // red plume
    ctx.fillRect(-5, -39, 9, 4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-4, -39, 5, 2);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-8, -35, 16, 13);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-6, -33, 12, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-5, -32, 4, 4);
    // Visor slit
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, -29, 6, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -28, 3, 1);

    ctx.restore();
  }

  function drawSkyAndBackground(ctx, time) {
    // 16-bit banded sunset/twilight canyon sky (zero createRadialGradient!)
    const skyBands = [
      { y: 0, h: 46, c: '#1e1b4b' },
      { y: 46, h: 42, c: '#312e81' },
      { y: 88, h: 40, c: '#4338ca' },
      { y: 128, h: 38, c: '#6366f1' },
      { y: 166, h: 44, c: '#818cf8' },
      { y: 210, h: 150, c: '#1e293b' }
    ];
    for (const b of skyBands) {
      ctx.fillStyle = b.c;
      ctx.fillRect(0, b.y, VIEW_W, b.h);
    }

    // Crisp pixel stars in upper sky
    ctx.fillStyle = '#fef08a';
    const stars = [[42, 22], [118, 34], [210, 18], [295, 28], [410, 20], [512, 32], [590, 16]];
    for (let i = 0; i < stars.length; i++) {
      const tw = (Math.floor(time * 0.08 + i) % 2 === 0) ? 2 : 1;
      ctx.fillRect(stars[i][0], stars[i][1], tw, tw);
    }

    // Pixel clouds drifting slowly
    ctx.fillStyle = 'rgba(224, 231, 255, 0.35)';
    const cOffset = (time * 0.18) % (VIEW_W + 120);
    const clouds = [
      { x: (80 + cOffset) % (VIEW_W + 120) - 60, y: 54, w: 54 },
      { x: (310 + cOffset * 0.7) % (VIEW_W + 120) - 60, y: 42, w: 68 },
      { x: (500 + cOffset * 0.85) % (VIEW_W + 120) - 60, y: 68, w: 48 }
    ];
    for (const cl of clouds) {
      const cx = Math.round(cl.x);
      ctx.fillRect(cx, cl.y, cl.w, 10);
      ctx.fillRect(cx + 8, cl.y - 6, cl.w - 16, 6);
    }

    // Distant canyon mountains & castle towers silhouette
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(0, 210);
    ctx.lineTo(70, 142);
    ctx.lineTo(155, 192);
    ctx.lineTo(245, 134);
    ctx.lineTo(350, 185);
    ctx.lineTo(445, 128);
    ctx.lineTo(540, 178);
    ctx.lineTo(640, 138);
    ctx.lineTo(640, 220);
    ctx.lineTo(0, 220);
    ctx.closePath();
    ctx.fill();

    // Distant castle silhouette on center-right peak
    ctx.fillStyle = '#312e81';
    ctx.fillRect(430, 96, 30, 42);
    ctx.fillRect(426, 92, 8, 8);
    ctx.fillRect(441, 92, 8, 8);
    ctx.fillRect(456, 92, 8, 8);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(442, 108, 6, 8);

    // Deep canyon chasm mist
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(130, 210, 380, 150);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(130, 244, 380, 18);
  }

  function drawCliffsAndCastle(ctx, game) {
    // Left Cliff (Knight start)
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, DECK_Y, LEFT_CLIFF_EDGE, VIEW_H - DECK_Y);
    ctx.fillStyle = '#334155';
    for (let by = DECK_Y + 14; by < VIEW_H; by += 20) {
      ctx.fillRect(0, by, LEFT_CLIFF_EDGE - 6, 2);
      ctx.fillRect(36, by, 2, 20);
      ctx.fillRect(88, by + 8, 2, 12);
    }
    // Mossy grass cap
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, DECK_Y, LEFT_CLIFF_EDGE, 8);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, DECK_Y, LEFT_CLIFF_EDGE, 3);

    // Right Cliff (Castle Goal)
    ctx.fillStyle = '#475569';
    ctx.fillRect(RIGHT_CLIFF_EDGE, DECK_Y, VIEW_W - RIGHT_CLIFF_EDGE, VIEW_H - DECK_Y);
    ctx.fillStyle = '#334155';
    for (let by = DECK_Y + 14; by < VIEW_H; by += 20) {
      ctx.fillRect(RIGHT_CLIFF_EDGE + 6, by, VIEW_W - RIGHT_CLIFF_EDGE, 2);
      ctx.fillRect(RIGHT_CLIFF_EDGE + 48, by, 2, 20);
    }
    ctx.fillStyle = '#15803d';
    ctx.fillRect(RIGHT_CLIFF_EDGE, DECK_Y, VIEW_W - RIGHT_CLIFF_EDGE, 8);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(RIGHT_CLIFF_EDGE, DECK_Y, VIEW_W - RIGHT_CLIFF_EDGE, 3);

    // Mini Castle Tower + Flagpole on Right Cliff
    ctx.fillStyle = '#64748b';
    ctx.fillRect(584, 122, 56, DECK_Y - 122);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(584, 122, 6, DECK_Y - 122);
    // Battlements
    for (let bx = 582; bx < 638; bx += 14) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx, 114, 9, 10);
    }
    // Castle arch door
    ctx.fillStyle = '#451a03';
    ctx.fillRect(600, 166, 22, 32);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(604, 178, 4, 4);

    // Golden Castle Flagpole at GOAL_X
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(GOAL_X - 2, 134, 4, DECK_Y - 134);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(GOAL_X - 4, 130, 8, 6);
    const wave = Math.sin(game.time * 0.16) * 2;
    ctx.fillStyle = game.balanced ? '#22c55e' : '#ef4444';
    ctx.fillRect(GOAL_X + 2, 136, 24, 14);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(GOAL_X + 20, 138 + Math.round(wave), 6, 10);

    // Interactive "ข้ามสะพาน ➡️" trigger badge above right cliff
    const ct = game.crossTrigger;
    const hovered = game.pointer.inBounds &&
      game.pointer.x >= ct.x - 6 && game.pointer.x <= ct.x + ct.w + 6 &&
      game.pointer.y >= ct.y - 6 && game.pointer.y <= ct.y + ct.h + 10;

    const btnFill = game.balanced
      ? (hovered ? '#22c55e' : '#16a34a')
      : (hovered ? '#475569' : '#334155');
    const btnBorder = game.balanced ? '#fde047' : '#94a3b8';
    drawPixelBox(ctx, ct.x + 2, ct.y - 16, 108, 24, btnFill, null, null, btnBorder);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.balanced ? 'ข้ามสะพาน ➡️' : 'ลองเดินข้าม ➡️', ct.x + 56, ct.y - 4);
  }

  function drawSeesawBridge(ctx, game) {
    // Center stone fulcrum pillar rising from canyon floor
    ctx.fillStyle = '#334155';
    ctx.fillRect(PIVOT_X - 18, PIVOT_Y + 6, 36, VIEW_H - PIVOT_Y);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(PIVOT_X - 14, PIVOT_Y + 6, 8, VIEW_H - PIVOT_Y);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(PIVOT_X - 24, PIVOT_Y, 48, 10);

    // Rotating wooden seesaw beam
    ctx.save();
    ctx.translate(PIVOT_X, PIVOT_Y);
    ctx.rotate(game.tiltAngle);

    // Beam shadow & wood plank
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-BEAM_HALF_W - 2, -9, BEAM_HALF_W * 2 + 4, 18);
    ctx.fillStyle = game.balanced ? '#b45309' : '#92400e';
    ctx.fillRect(-BEAM_HALF_W, -7, BEAM_HALF_W * 2, 14);
    ctx.fillStyle = game.balanced ? '#fde047' : '#d97706';
    ctx.fillRect(-BEAM_HALF_W, -7, BEAM_HALF_W * 2, 3);

    // Wooden plank dividers
    ctx.fillStyle = '#451a03';
    for (let px = -BEAM_HALF_W + 24; px < BEAM_HALF_W; px += 28) {
      ctx.fillRect(px, -7, 2, 14);
    }

    // Left Pan Platform (holds player weights)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-144, -12, 98, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-142, -11, 94, 3);

    // Draw Placed Weights on Left Pan
    for (let i = 0; i < game.placedWeights.length; i++) {
      const pw = game.placedWeights[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const wx = -138 + col * 30;
      const wy = -33 - row * 24 - Math.round((pw.dropAnim || 0) * 18);
      drawPixelBox(ctx, wx, wy, 26, 20, pw.fill, pw.hi, pw.shadow, '#0f172a');
      ctx.fillStyle = pw.textColor || '#0f172a';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pw.kg}`, wx + 13, wy + 10);
    }

    // Right Pan Platform (holds target stone blocks)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(46, -12, 98, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(48, -11, 94, 3);

    // Draw Target Stone Blocks on Right Pan
    const blocks = game.targetBlocks || [game.targetWeight];
    const blockW = blocks.length === 1 ? 56 : (blocks.length === 2 ? 40 : 28);
    const totalBW = blocks.length * blockW + (blocks.length - 1) * 4;
    const startBX = Math.round(95 - totalBW / 2);
    for (let i = 0; i < blocks.length; i++) {
      const bx = startBX + i * (blockW + 4);
      const bh = 26 + (blocks[i] >= 5 ? 6 : 0);
      const by = -12 - bh;
      drawPixelBox(ctx, bx, by, blockW, bh, '#64748b', '#cbd5e1', '#334155', '#0f172a');
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${blocks[i]}kg`, bx + blockW / 2, by + bh / 2);
    }

    ctx.restore();

    // Iron pivot axle cap (drawn on top of beam center)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(PIVOT_X - 8, PIVOT_Y - 8, 16, 16);
    ctx.fillStyle = game.balanced ? '#4ade80' : '#f59e0b';
    ctx.fillRect(PIVOT_X - 5, PIVOT_Y - 5, 10, 10);

    // Clear Numeric Weight Comparison Labels above the bridge
    const labelY = 104;
    // Left weight pill
    drawPixelBox(ctx, 184, labelY, 96, 26, '#0f172a', null, null, '#38bdf8');
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ซ้าย: ${game.leftWeight} kg`, 232, labelY + 13);

    // Center comparison symbol (=, <, >)
    const sym = game.balanced ? '=' : (game.leftWeight < game.rightWeight ? '<' : '>');
    const symBg = game.balanced ? '#16a34a' : '#d97706';
    drawPixelBox(ctx, 304, labelY, 32, 26, symBg, null, null, '#fde047');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(sym, 320, labelY + 14);

    // Right target weight pill
    drawPixelBox(ctx, 360, labelY, 96, 26, '#0f172a', null, null, '#f59e0b');
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`ขวา: ${game.rightWeight} kg`, 408, labelY + 13);
  }

  function drawWeightTray(ctx, game) {
    // Tray backdrop panel
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 262, VIEW_W, 72);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 262, VIEW_W, 2);

    for (const tw of game.trayWeights) {
      const hovered = game.pointer.inBounds &&
        game.pointer.x >= tw.x - 4 && game.pointer.x <= tw.x + tw.w + 4 &&
        game.pointer.y >= tw.y - 4 && game.pointer.y <= tw.y + tw.h + 4;
      const lift = (hovered || tw.pulseTimer > 0) ? -3 : 0;
      const border = tw.pulseTimer > 0 ? '#fde047' : (hovered ? '#f8fafc' : '#0f172a');

      drawPixelBox(ctx, tw.x, tw.y + lift, tw.w, tw.h, '#1e293b', '#334155', '#0f172a', border);

      // Mini weight block preview on left side of card
      drawPixelBox(ctx, tw.x + 8, tw.y + 10 + lift, 28, 28, tw.fill, tw.hi, tw.shadow, '#0f172a');
      ctx.fillStyle = tw.textColor;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${tw.kg}`, tw.x + 22, tw.y + 24 + lift);

      // Weight kg label
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${tw.kg} kg`, tw.x + 42, tw.y + 18 + lift);

      // Lesson char rune badge
      drawPixelBox(ctx, tw.x + 42, tw.y + 27 + lift, 40, 15, '#4c1d95', null, null, '#fde047');
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`[ ${tw.char} ]`, tw.x + 62, tw.y + 35 + lift);
    }
  }

  function drawHudAndGuide(ctx, game) {
    // Top-left SNES HUD bar
    drawPixelBox(ctx, 10, 10, 290, 34, 'rgba(15, 23, 42, 0.88)', null, null, '#f59e0b');
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Stage
    ctx.fillStyle = '#fde047';
    ctx.fillText(`⚖️ ด่าน ${game.stage}`, 18, 27);

    // Hearts
    let heartsStr = '';
    for (let i = 0; i < game.maxHearts; i++) {
      heartsStr += i < game.hearts ? '♥' : '♡';
    }
    ctx.fillStyle = '#f43f5e';
    ctx.fillText(heartsStr, 96, 27);

    // Score
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`คะแนน ${game.score}`, 144, 27);

    // Balance status pill
    ctx.fillStyle = game.balanced ? '#4ade80' : '#fbbf24';
    ctx.fillText(game.balanced ? 'สมดุล!' : 'ยังไม่สมดุล', 230, 27);

    // Friendly Hint Banner (center top)
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      drawPixelBox(ctx, 110, 56, 420, 28, 'rgba(15, 23, 42, 0.92)', null, null, '#fde047');
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.hintMessage.text, VIEW_W / 2, 70);
    }

    // Bottom Guide Bar
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 334, VIEW_W, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 334, VIEW_W, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '⌨️ พิมพ์อักษรเสกลูกตุ้ม | 🖱️ซ้าย วาง / 🖱️ขวา หยิบออก | ➡️ เดินข้ามสะพาน',
      VIEW_W / 2,
      348
    );
  }

  function render(ctx, view, game, dt = 1) {
    if (!ctx || !game) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    drawSkyAndBackground(ctx, game.time || 0);
    drawCliffsAndCastle(ctx, game);
    drawSeesawBridge(ctx, game);
    drawKnight16Bit(ctx, game.knight, game.status, game.time || 0);
    drawWeightTray(ctx, game);
    drawHudAndGuide(ctx, game);

    ctx.restore();
  }

  return {
    createGame,
    render
  };
});
