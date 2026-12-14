// src/arcade/puzzle_switchyard.js - 16-Bit Side-View Sky Railway Track Switching Puzzle
// Powers "สถานีรถไฟลอยฟ้า (Pixel Switchyard)" (pixel_switchyard) in NextGen Typing Arcade.
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

(function () {
'use strict';

const VIEW_W = 640;
const VIEW_H = 360;
const LANE_YS = [110, 180, 250];
const TUNNEL_X = 36;
const STATION_X = 568;
const CROSSOVER_LEN = 58;
const SWITCH_HIT_RADIUS = 32;
const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

const STATION_PALETTES = [
  {
    lane: 0,
    color: 'red',
    name: 'สถานีแดง',
    shortLabel: 'แดง',
    primary: '#ef4444',
    dark: '#991b1b',
    light: '#fca5a5',
    trim: '#fde047',
    hint: 'ตู้สีแดงต้องไปสถานีแดง!'
  },
  {
    lane: 1,
    color: 'blue',
    name: 'สถานีน้ำเงิน',
    shortLabel: 'น้ำเงิน',
    primary: '#3b82f6',
    dark: '#1d4ed8',
    light: '#93c5fd',
    trim: '#e0f2fe',
    hint: 'ตู้สีน้ำเงินต้องไปสถานีน้ำเงิน!'
  },
  {
    lane: 2,
    color: 'gold',
    name: 'สถานีทอง',
    shortLabel: 'ทอง',
    primary: '#f59e0b',
    dark: '#b45309',
    light: '#fde68a',
    trim: '#fef9c3',
    hint: 'ตู้สีทองต้องไปสถานีทอง!'
  }
];

const COLOR_TO_PALETTE = {
  red: STATION_PALETTES[0],
  blue: STATION_PALETTES[1],
  gold: STATION_PALETTES[2]
};

const COLOR_KEYS = ['red', 'blue', 'gold'];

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

function buildSwitchLayout(stage, lessonChars, charOffset = 0, jitterSeed = 0) {
  let specs;
  if (stage <= 1) {
    // Stage 1: 2 switches from middle lane (1 -> 0 and 1 -> 2), all 3 stations reachable
    specs = [
      { x: 205, fromLane: 1, altLane: 0 },
      { x: 385, fromLane: 1, altLane: 2 }
    ];
  } else if (stage === 2) {
    // Stage 2: 3 switches (entry lanes 0 & 1 both reach all 3 stations)
    specs = [
      { x: 170, fromLane: 0, altLane: 1 },
      { x: 305, fromLane: 1, altLane: 0 },
      { x: 435, fromLane: 1, altLane: 2 }
    ];
  } else {
    // Stage 3+: 4 switches (all 3 entry lanes reach all 3 stations)
    specs = [
      { x: 150, fromLane: 0, altLane: 1 },
      { x: 255, fromLane: 2, altLane: 1 },
      { x: 365, fromLane: 1, altLane: 0 },
      { x: 465, fromLane: 1, altLane: 2 }
    ];
  }

  return specs.map((spec, idx) => {
    const jitter = jitterSeed > 0 ? (((jitterSeed + idx * 7) % 3) - 1) * 10 : 0;
    const x = clamp(spec.x + jitter, 130, 485);
    const ch = lessonChars[(idx + charOffset) % lessonChars.length];
    return {
      id: `sw_${idx}`,
      index: idx,
      x,
      y: LANE_YS[spec.fromLane],
      fromLane: spec.fromLane,
      altLane: spec.altLane,
      active: false,
      signalRed: false,
      char: ch,
      flashTimer: 0
    };
  });
}

function allowedEntryLanes(stage) {
  if (stage <= 1) return [1];
  if (stage === 2) return [1, 0];
  return [1, 0, 2];
}

function createClouds() {
  return [
    { x: 70, y: 42, w: 64, speed: 0.12 },
    { x: 230, y: 28, w: 84, speed: 0.08 },
    { x: 430, y: 48, w: 72, speed: 0.14 },
    { x: 560, y: 30, w: 56, speed: 0.1 }
  ];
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
    gameKey: 'pixel_switchyard',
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
    lanes: LANE_YS.slice(),
    stations: STATION_PALETTES.map(s => ({
      lane: s.lane,
      y: LANE_YS[s.lane],
      x: STATION_X,
      color: s.color,
      name: s.name,
      shortLabel: s.shortLabel
    })),
    switches: [],
    selectedSwitch: 0,
    trains: [],
    deliveredCount: 0,
    targetDeliveries: 4 + startStage * 2,
    particles: [],
    clouds: createClouds(),
    time: 0,
    _events: [],
    _trainSeq: 0,
    _spawnTimer: 0,
    _colorCursor: 0,
    _charOffset: 0,
    _jitterSeed: 0,

    pushEvent(type, x, y, extra = {}) {
      this._events.push({ type, x, y, ...extra });
    },

    drainEvents() {
      const out = this._events.slice();
      this._events.length = 0;
      return out;
    },

    _trainSpeedForStage() {
      return clamp(0.92 + (this.stage - 1) * 0.14, 0.92, 1.65);
    },

    _maxConcurrentTrains() {
      if (this.stage <= 1) return 1;
      if (this.stage === 2) return 2;
      return Math.min(4, 2 + Math.floor((this.stage - 1) / 2));
    },

    _spawnIntervalFrames() {
      if (this.stage <= 1) return 190;
      if (this.stage === 2) return 165;
      return Math.max(95, 145 - (this.stage - 3) * 10);
    },

    _spawnTrain(forcedColor = null, forcedLane = null) {
      const entryLanes = allowedEntryLanes(this.stage);
      const lane = forcedLane !== null && forcedLane !== undefined
        ? forcedLane
        : entryLanes[this._trainSeq % entryLanes.length];

      // Avoid spawning directly on top of a train still inside the tunnel mouth
      const blocked = this.trains.some(t => !t.delivered && t.lane === lane && t.x < 105);
      if (blocked) return null;

      const color = forcedColor || COLOR_KEYS[this._colorCursor % COLOR_KEYS.length];
      this._colorCursor += 1;
      this._trainSeq += 1;

      const train = {
        id: `train_${this._trainSeq}`,
        x: TUNNEL_X + 6,
        y: LANE_YS[lane],
        lane,
        color,
        speed: this._trainSpeedForStage(),
        stopped: false,
        delivered: false,
        wrongStation: false,
        switching: null,
        passedSwitches: {},
        smokeTimer: 0,
        wheelPhase: 0
      };
      this.trains.push(train);
      this.pushEvent('train_spawn', train.x, train.y, { trainId: train.id, color: train.color, lane: train.lane });
      return train;
    },

    _spawnParticles(x, y, color, count = 8, speedScale = 1) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (this.time % 1) * 0.4;
        const spd = (0.7 + (i % 3) * 0.55) * speedScale;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 0.5,
          life: 22 + (i % 4) * 5,
          maxLife: 34,
          size: 3 + (i % 2) * 2,
          color
        });
      }
    },

    _buildStage() {
      this.status = 'playing';
      this.hearts = this.maxHearts;
      this.deliveredCount = 0;
      this.targetDeliveries = 4 + this.stage * 2;
      this.hintMessage = { text: '', timer: 0 };
      this.trains = [];
      this.particles = [];
      this._events = [];
      this._trainSeq = 0;
      this._spawnTimer = this._spawnIntervalFrames();
      this._colorCursor = (this.stage - 1) % COLOR_KEYS.length;

      this.switches = buildSwitchLayout(this.stage, this.lessonChars, this._charOffset, this._jitterSeed);
      this.selectedSwitch = 0;

      // Spawn the first train immediately so the stage is alive from frame 0
      this._spawnTrain();
    },

    reset() {
      this.score = 0;
      this._buildStage();
      return this;
    },

    nextStage() {
      this.stage += 1;
      this._charOffset = (this._charOffset + 1) % this.lessonChars.length;
      this._jitterSeed = 0;
      this._buildStage();
      return this;
    },

    randomizeStage() {
      this._charOffset = (this._charOffset + 1) % this.lessonChars.length;
      this._jitterSeed += 1;
      this.score = 0;
      this._buildStage();
      return this;
    },

    setPointer(vx, vy, inBounds = true) {
      this.pointer.x = clamp(Number(vx) || 0, 0, VIEW_W);
      this.pointer.y = clamp(Number(vy) || 0, 0, VIEW_H);
      this.pointer.inBounds = Boolean(inBounds);
    },

    _findSwitchAt(vx, vy) {
      let best = null;
      let bestDist = Infinity;
      for (const sw of this.switches) {
        const sy = LANE_YS[sw.fromLane];
        const dTrack = Math.hypot(vx - sw.x, vy - sy);
        const dPost = Math.hypot(vx - sw.x, vy - (sy - 20));
        const d = Math.min(dTrack, dPost);
        if (d <= SWITCH_HIT_RADIUS && d < bestDist) {
          bestDist = d;
          best = sw;
        }
      }
      return best;
    },

    _toggleSwitchDirection(sw, source = 'mouse') {
      sw.active = !sw.active;
      sw.flashTimer = 20;
      this.selectedSwitch = sw.index;
      this._spawnParticles(sw.x, LANE_YS[sw.fromLane], '#fde047', 6, 0.9);
      this.pushEvent('switch_toggle', sw.x, LANE_YS[sw.fromLane], {
        switchId: sw.id,
        active: sw.active,
        char: sw.char,
        source
      });
    },

    _toggleSwitchSignal(sw) {
      sw.signalRed = !sw.signalRed;
      sw.flashTimer = 20;
      this.selectedSwitch = sw.index;
      this._spawnParticles(sw.x, LANE_YS[sw.fromLane] - 20, sw.signalRed ? '#ef4444' : '#22c55e', 6, 0.8);
      this.pushEvent('signal_toggle', sw.x, LANE_YS[sw.fromLane] - 20, {
        switchId: sw.id,
        signalRed: sw.signalRed
      });
    },

    handleMouseAction(button, vx, vy, opts = {}) {
      this.setPointer(vx, vy, true);
      if (this.status !== 'playing') return { handled: false };

      const sw = this._findSwitchAt(this.pointer.x, this.pointer.y);
      if (!sw) return { handled: false };

      const isSignalClick = button === 2 || (button === 0 && Boolean(opts && opts.shiftKey));
      if (isSignalClick) {
        this._toggleSwitchSignal(sw);
        return {
          handled: true,
          action: 'signal',
          switchId: sw.id,
          signalRed: sw.signalRed
        };
      }

      if (button === 0) {
        this._toggleSwitchDirection(sw, 'mouse');
        return {
          handled: true,
          action: 'switch',
          switchId: sw.id,
          active: sw.active
        };
      }

      return { handled: false };
    },

    handleKeyAction(key) {
      if (this.status !== 'playing') return { handled: false };
      if (!this.switches.length) return { handled: false };

      if (key === 'ArrowLeft' || key === 'ArrowUp') {
        this.selectedSwitch = (this.selectedSwitch - 1 + this.switches.length) % this.switches.length;
        const sw = this.switches[this.selectedSwitch];
        this.pushEvent('select_switch', sw.x, LANE_YS[sw.fromLane], { switchId: sw.id, index: this.selectedSwitch });
        return { handled: true, action: 'select', selectedSwitch: this.selectedSwitch, switchId: sw.id };
      }

      if (key === 'ArrowRight' || key === 'ArrowDown') {
        this.selectedSwitch = (this.selectedSwitch + 1) % this.switches.length;
        const sw = this.switches[this.selectedSwitch];
        this.pushEvent('select_switch', sw.x, LANE_YS[sw.fromLane], { switchId: sw.id, index: this.selectedSwitch });
        return { handled: true, action: 'select', selectedSwitch: this.selectedSwitch, switchId: sw.id };
      }

      if (key === ' ' || key === 'Space' || key === 'Spacebar' || key === 'Enter') {
        const sw = this.switches[this.selectedSwitch];
        if (!sw) return { handled: false };
        this._toggleSwitchDirection(sw, 'keyboard');
        return { handled: true, action: 'switch', switchId: sw.id, active: sw.active };
      }

      return { handled: false };
    },

    castSpell(char) {
      if (this.status !== 'playing') return { hit: false };
      const typed = typeof char === 'string' ? char.trim() : '';
      if (!typed) return { hit: false };

      const matches = this.switches.filter(sw => charsMatch(sw.char, typed));
      if (matches.length === 0) return { hit: false };

      // Prefer the matching switch with the closest approaching train on its fromLane
      let chosen = matches[0];
      if (matches.length > 1) {
        let bestScore = Infinity;
        for (const sw of matches) {
          let dist = 1000 + sw.index;
          for (const tr of this.trains) {
            if (!tr.delivered && tr.lane === sw.fromLane && tr.x <= sw.x) {
              dist = Math.min(dist, sw.x - tr.x);
            }
          }
          if (dist < bestScore) {
            bestScore = dist;
            chosen = sw;
          }
        }
      }

      const bonus = 25;
      this.score += bonus;
      this._toggleSwitchDirection(chosen, 'spell');
      this.pushEvent('spell_switch', chosen.x, LANE_YS[chosen.fromLane], {
        switchId: chosen.id,
        active: chosen.active,
        char: chosen.char,
        bonus
      });

      return {
        hit: true,
        switchId: chosen.id,
        active: chosen.active,
        char: chosen.char,
        bonus
      };
    },

    _handleArrival(train) {
      train.delivered = true;
      const station = STATION_PALETTES[train.lane] || STATION_PALETTES[1];
      const trainPalette = COLOR_TO_PALETTE[train.color] || STATION_PALETTES[0];

      if (train.color === station.color) {
        this.deliveredCount += 1;
        this.score += 100 + this.stage * 20;
        this.hintMessage = { text: `เยี่ยมมาก! ส่งขบวนถึง${station.name} 🚂✨`, timer: 80 };
        this._spawnParticles(STATION_X, LANE_YS[train.lane], trainPalette.primary, 12, 1.3);
        this.pushEvent('train_delivered', STATION_X, LANE_YS[train.lane], {
          trainId: train.id,
          color: train.color,
          station: station.color,
          deliveredCount: this.deliveredCount
        });

        if (this.deliveredCount >= this.targetDeliveries) {
          this.status = 'won';
          this.pushEvent('victory', VIEW_W / 2, VIEW_H / 2, {
            stage: this.stage,
            score: this.score
          });
        }
      } else {
        train.wrongStation = true;
        this.hearts = Math.max(0, this.hearts - 1);
        this.hintMessage = { text: trainPalette.hint, timer: 135 };
        this._spawnParticles(STATION_X, LANE_YS[train.lane], '#ef4444', 10, 1.1);
        this.pushEvent('wrong_station', STATION_X, LANE_YS[train.lane], {
          trainId: train.id,
          color: train.color,
          station: station.color,
          hearts: this.hearts,
          hint: trainPalette.hint
        });

        if (this.hearts <= 0) {
          this.status = 'lost';
          this.pushEvent('game_over', VIEW_W / 2, VIEW_H / 2, {
            stage: this.stage,
            score: this.score
          });
        }
      }
    },

    update(keysHeld = {}, dt = 1) {
      if (this.status !== 'playing') return;

      const step = clamp(Number(dt) || 1, 0.1, 3);
      this.time += step;

      // Clouds drift gently
      for (const c of this.clouds) {
        c.x += c.speed * step;
        if (c.x - c.w > VIEW_W + 20) c.x = -c.w;
      }

      // Hint timer
      if (this.hintMessage.timer > 0) {
        this.hintMessage.timer = Math.max(0, this.hintMessage.timer - step);
        if (this.hintMessage.timer <= 0) this.hintMessage.text = '';
      }

      // Switch flash timers
      for (const sw of this.switches) {
        if (sw.flashTimer > 0) sw.flashTimer = Math.max(0, sw.flashTimer - step);
      }

      // Particles update
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.life -= step;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Update trains (front-most first so following trains queue behind stopped trains)
      const activeTrains = this.trains.filter(t => !t.delivered).sort((a, b) => b.x - a.x);

      for (const tr of activeTrains) {
        if (this.status !== 'playing') break;

        // Check red signal ahead on this train's lane
        let mustStop = false;
        if (!tr.switching) {
          for (const sw of this.switches) {
            if (sw.signalRed && sw.fromLane === tr.lane) {
              const distToSwitch = sw.x - tr.x;
              if (distToSwitch >= 14 && distToSwitch <= 46) {
                mustStop = true;
                break;
              }
            }
          }
        }

        // Queue safely behind another train on the same lane
        if (!mustStop) {
          for (const other of activeTrains) {
            if (other === tr || other.delivered) continue;
            if (other.lane === tr.lane && other.x > tr.x && (other.x - tr.x) <= 58) {
              mustStop = true;
              break;
            }
          }
        }

        tr.stopped = mustStop;

        if (!tr.stopped) {
          tr.x += tr.speed * step;
          tr.wheelPhase += 0.25 * step;

          // Puffing pixel steam smoke
          tr.smokeTimer += step;
          if (tr.smokeTimer >= 16) {
            tr.smokeTimer = 0;
            this.particles.push({
              x: tr.x + 8,
              y: tr.y - 24,
              vx: -0.25,
              vy: -0.45,
              life: 24,
              maxLife: 24,
              size: 4,
              color: '#f8fafc'
            });
          }

          // Smooth diagonal crossover interpolation
          if (tr.switching) {
            const span = Math.max(1, tr.switching.endX - tr.switching.startX);
            const t = clamp((tr.x - tr.switching.startX) / span, 0, 1);
            tr.y = tr.switching.fromY + (tr.switching.toY - tr.switching.fromY) * t;
            if (t >= 1) {
              tr.y = tr.switching.toY;
              tr.switching = null;
            }
          } else {
            // Check switches on current lane
            for (const sw of this.switches) {
              if (tr.passedSwitches[sw.id]) continue;
              if (sw.fromLane === tr.lane && tr.x >= sw.x && tr.x <= sw.x + 14) {
                tr.passedSwitches[sw.id] = true;
                if (sw.active) {
                  const fromY = LANE_YS[sw.fromLane];
                  const toY = LANE_YS[sw.altLane];
                  tr.lane = sw.altLane;
                  tr.switching = {
                    startX: sw.x,
                    endX: sw.x + CROSSOVER_LEN,
                    fromY,
                    toY
                  };
                  this.pushEvent('train_diverted', sw.x, fromY, {
                    trainId: tr.id,
                    switchId: sw.id,
                    fromLane: sw.fromLane,
                    toLane: sw.altLane
                  });
                }
                break;
              }
            }
          }

          // Check station arrival
          if (tr.x >= STATION_X) {
            this._handleArrival(tr);
          }
        }
      }

      // Clean out delivered trains from active list
      for (let i = this.trains.length - 1; i >= 0; i--) {
        if (this.trains[i].delivered) {
          this.trains.splice(i, 1);
        }
      }

      if (this.status !== 'playing') return;

      // Spawn next train if needed
      const remainingNeeded = this.targetDeliveries - this.deliveredCount;
      const maxConcurrent = this._maxConcurrentTrains();
      if (this.trains.length < maxConcurrent && this.trains.length < remainingNeeded) {
        this._spawnTimer -= step;
        if (this._spawnTimer <= 0 || this.trains.length === 0) {
          const spawned = this._spawnTrain();
          if (spawned) {
            this._spawnTimer = this._spawnIntervalFrames();
          }
        }
      }
    }
  };

  game._buildStage();
  return game;
}

// ============================================================================
// 16-BIT SNES/GBA PIXEL ART RENDERER
// Zero createRadialGradient, zero roundRect, zero ellipse — safe on headless mock canvas
// ============================================================================

function drawPixelCloud(ctx, x, y, w) {
  const px = Math.round(x);
  const py = Math.round(y);
  const h = Math.round(w * 0.28);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(px + 8, py, w - 16, h);
  ctx.fillRect(px, py + 5, w, h - 3);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(px + 4, py + h - 1, w - 8, 4);
}

function drawViaductAndTracks(ctx, game) {
  // Stone viaduct pillars & arches below each track
  for (let lane = 0; lane < LANE_YS.length; lane++) {
    const y = LANE_YS[lane];
    const deckY = y + 6;
    const pillarH = lane < 2 ? 62 : 95;

    // Viaduct stone beam
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, deckY, VIEW_W, 9);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, deckY, VIEW_W, 2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, deckY + 7, VIEW_W, 2);

    // Repeating stone arches & columns
    for (let ax = 54; ax < VIEW_W - 64; ax += 96) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(ax, deckY + 9, 14, pillarH);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ax + 2, deckY + 9, 4, pillarH);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ax + 11, deckY + 9, 3, pillarH);

      // Pixel arch spandrels
      ctx.fillStyle = '#475569';
      ctx.fillRect(ax + 14, deckY + 9, 12, 10);
      ctx.fillRect(ax + 14, deckY + 19, 6, 8);
      ctx.fillRect(ax + 70, deckY + 9, 12, 10);
      ctx.fillRect(ax + 76, deckY + 19, 6, 8);
    }

    // Wooden railway sleepers (cross-ties)
    ctx.fillStyle = '#78350f';
    for (let sx = 32; sx < STATION_X; sx += 14) {
      ctx.fillRect(sx, y - 1, 5, 7);
    }

    // Steel rails
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(30, y, STATION_X - 24, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(30, y + 4, STATION_X - 24, 2);
  }
}

function drawTunnelEntrance(ctx, game) {
  const entries = allowedEntryLanes(game.stage);
  // Mountain/stone wall on left
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 68, 42, 268);
  ctx.fillStyle = '#475569';
  ctx.fillRect(34, 68, 8, 268);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 68, 42, 5);

  for (let lane = 0; lane < LANE_YS.length; lane++) {
    const y = LANE_YS[lane];
    const isOpen = entries.includes(lane);
    // Stone arch frame
    ctx.fillStyle = '#64748b';
    ctx.fillRect(4, y - 28, 36, 34);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(4, y - 28, 36, 3);
    // Tunnel opening
    ctx.fillStyle = isOpen ? '#0f172a' : '#475569';
    ctx.fillRect(8, y - 22, 28, 28);
    if (isOpen) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(34, y - 26, 4, 4);
    }
  }
}

function drawStations(ctx) {
  for (const st of STATION_PALETTES) {
    const y = LANE_YS[st.lane];
    const sx = STATION_X - 4;
    const sw = 72;

    // Platform base
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx, y + 2, sw, 8);
    ctx.fillStyle = st.trim;
    ctx.fillRect(sx, y + 2, sw, 2);

    // Station building walls
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx + 8, y - 26, 56, 28);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(sx + 8, y - 26, 4, 28);

    // Color-coded pitched 16-bit roof
    ctx.fillStyle = st.dark;
    ctx.fillRect(sx + 2, y - 34, 68, 10);
    ctx.fillStyle = st.primary;
    ctx.fillRect(sx + 6, y - 40, 60, 10);
    ctx.fillStyle = st.light;
    ctx.fillRect(sx + 12, y - 43, 48, 4);

    // Glowing station windows & arched door
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx + 16, y - 19, 10, 9);
    ctx.fillRect(sx + 46, y - 19, 10, 9);
    ctx.fillStyle = st.dark;
    ctx.fillRect(sx + 30, y - 19, 12, 21);

    // Color badge on roof
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx + 14, y - 38, 44, 13);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px "Kanit", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.shortLabel, sx + 36, y - 31);
  }
}

function drawSwitches(ctx, game) {
  for (const sw of game.switches) {
    const fromY = LANE_YS[sw.fromLane];
    const altY = LANE_YS[sw.altLane];
    const isSelected = sw.index === game.selectedSwitch;

    // Diagonal crossover track
    ctx.save();
    ctx.lineWidth = sw.active ? 5 : 3;
    ctx.strokeStyle = sw.active ? '#f59e0b' : '#475569';
    ctx.beginPath();
    ctx.moveTo(sw.x, fromY + 2);
    ctx.lineTo(sw.x + CROSSOVER_LEN, altY + 2);
    ctx.stroke();

    if (sw.active) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(sw.x, fromY + 1);
      ctx.lineTo(sw.x + CROSSOVER_LEN, altY + 1);
      ctx.stroke();
    }
    ctx.restore();

    // Switch junction plate on track
    ctx.fillStyle = sw.active ? '#f59e0b' : '#334155';
    ctx.fillRect(sw.x - 10, fromY - 4, 20, 12);
    ctx.fillStyle = sw.active ? '#fef08a' : '#94a3b8';
    ctx.fillRect(sw.x - 8, fromY - 2, 16, 8);

    // Direction arrow indicator on plate
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const dirArrow = !sw.active ? '→' : (sw.altLane < sw.fromLane ? '↗' : '↘');
    ctx.fillText(dirArrow, sw.x, fromY + 2);

    // Signal Lamp Post (right next to switch)
    const postX = sw.x - 16;
    const postTopY = fromY - 34;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(postX, postTopY, 4, 34);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(postX - 4, postTopY - 2, 12, 18);

    // Red & Green lenses
    ctx.fillStyle = sw.signalRed ? '#ef4444' : '#450a0a';
    ctx.fillRect(postX - 2, postTopY, 8, 6);
    if (sw.signalRed) {
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(postX, postTopY + 1, 4, 3);
    }
    ctx.fillStyle = !sw.signalRed ? '#22c55e' : '#052e16';
    ctx.fillRect(postX - 2, postTopY + 8, 8, 6);
    if (!sw.signalRed) {
      ctx.fillStyle = '#bbf7d0';
      ctx.fillRect(postX, postTopY + 9, 4, 3);
    }

    // Golden lessonChars Switch Signpost
    const signX = sw.x + 2;
    const signY = fromY - 36;
    const flash = sw.flashTimer > 0;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(signX + 6, signY + 18, 4, 16);
    ctx.fillStyle = flash ? '#fef08a' : (isSelected ? '#fbbf24' : '#d97706');
    ctx.fillRect(signX - 6, signY - 2, 28, 22);
    ctx.fillStyle = flash ? '#ffffff' : '#fef3c7';
    ctx.fillRect(signX - 4, signY, 24, 18);

    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 13px "Kanit", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sw.char, signX + 8, signY + 9);

    // Selected switch bracket highlight
    if (isSelected) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.strokeRect(sw.x - 24, fromY - 40, 52, 52);
    }
  }
}

function drawTrain(ctx, tr) {
  const pal = COLOR_TO_PALETTE[tr.color] || STATION_PALETTES[0];
  const x = Math.round(tr.x);
  const y = Math.round(tr.y);
  const wheelOffset = Math.floor(tr.wheelPhase) % 2;

  // Cargo Car (behind locomotive)
  const cx = x - 34;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx, y - 16, 22, 13);
  ctx.fillStyle = pal.primary;
  ctx.fillRect(cx + 2, y - 14, 18, 9);
  ctx.fillStyle = pal.light;
  ctx.fillRect(cx + 2, y - 14, 18, 3);
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx + 4, y - 18, 14, 3);

  // Coupling bar
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(cx + 22, y - 7, 5, 3);

  // Locomotive Body
  const lx = x - 8;
  // Cabin
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(lx, y - 22, 13, 19);
  ctx.fillStyle = pal.primary;
  ctx.fillRect(lx + 2, y - 20, 9, 15);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(lx + 4, y - 17, 5, 5);
  // Roof
  ctx.fillStyle = pal.dark;
  ctx.fillRect(lx - 2, y - 24, 17, 4);

  // Boiler
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(lx + 11, y - 16, 15, 13);
  ctx.fillStyle = pal.primary;
  ctx.fillRect(lx + 12, y - 14, 12, 9);
  ctx.fillStyle = pal.light;
  ctx.fillRect(lx + 12, y - 14, 12, 3);

  // Brass smokestack
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(lx + 18, y - 23, 5, 8);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(lx + 17, y - 25, 7, 3);

  // Headlight & cowcatcher
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(lx + 25, y - 13, 3, 4);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(lx + 25, y - 7, 4, 5);

  // Wheels (cargo + locomotive)
  const wheelXs = [cx + 4, cx + 15, lx + 3, lx + 12, lx + 20];
  for (const wx of wheelXs) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(wx, y - 4, 5, 5);
    ctx.fillStyle = wheelOffset === 0 ? '#fde047' : '#cbd5e1';
    ctx.fillRect(wx + 1, y - 3, 3, 3);
  }

  // Stopped indicator badge
  if (tr.stopped) {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(x - 14, y - 38, 30, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px "Kanit", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('หยุด!', x + 1, y - 32);
  }
}

function drawHUD(ctx, game) {
  // Top-left SNES HUD panel
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(10, 8, 300, 34);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 8, 300, 34);

  // Hearts
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < game.maxHearts; i++) {
    ctx.fillStyle = i < game.hearts ? '#ef4444' : '#334155';
    ctx.fillText('♥', 20 + i * 18, 25);
  }

  // Stage, Deliveries, Score
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 12px "Kanit", "Sarabun", sans-serif';
  ctx.fillText(`ด่าน ${game.stage}`, 82, 25);

  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`🚂 ${game.deliveredCount}/${game.targetDeliveries}`, 132, 25);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`คะแนน ${game.score}`, 206, 25);

  // Hint message banner
  if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(170, 50, 300, 26);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(170, 50, 300, 26);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px "Kanit", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.hintMessage.text, 320, 63);
  }

  // Bottom guide bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 2);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px "Kanit", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🖱️ซ้าย สับราง | 🖱️ขวา ไฟแดงหยุดรถ | ⌨️ พิมพ์อักษรสับรางไว', VIEW_W / 2, VIEW_H - 12);
}

function render(ctx, view, game, dt = 1) {
  if (!ctx || !game) return;

  // 1. 16-Bit Sunset Sky Bands (no radial gradient required)
  const skyBands = [
    { y: 0, h: 72, color: '#1e1b4b' },
    { y: 72, h: 66, color: '#312e81' },
    { y: 138, h: 64, color: '#7c2d12' },
    { y: 202, h: 62, color: '#c2410c' },
    { y: 264, h: 96, color: '#ea580c' }
  ];
  for (const band of skyBands) {
    ctx.fillStyle = band.color;
    ctx.fillRect(0, band.y, VIEW_W, band.h);
  }

  // Distant pixel mountains silhouette
  ctx.fillStyle = '#3b1d5a';
  ctx.beginPath();
  ctx.moveTo(0, 334);
  ctx.lineTo(90, 230);
  ctx.lineTo(190, 290);
  ctx.lineTo(310, 215);
  ctx.lineTo(430, 285);
  ctx.lineTo(540, 225);
  ctx.lineTo(640, 280);
  ctx.lineTo(640, 334);
  ctx.closePath();
  ctx.fill();

  // Drifting clouds
  if (Array.isArray(game.clouds)) {
    for (const c of game.clouds) {
      drawPixelCloud(ctx, c.x, c.y, c.w);
    }
  }

  // 2. Viaduct bridges & 3 parallel railway tracks
  drawViaductAndTracks(ctx, game);

  // 3. Left tunnel entrance & right destination stations
  drawTunnelEntrance(ctx, game);
  drawStations(ctx);

  // 4. Track switches, diagonal crossovers, red/green signals, lessonChars signposts
  drawSwitches(ctx, game);

  // 5. Steam trains
  for (const tr of game.trains) {
    if (!tr.delivered) drawTrain(ctx, tr);
  }

  // 6. Particles (smoke & sparkles)
  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // 7. Pointer hover ring
  if (game.pointer && game.pointer.inBounds) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(Math.round(game.pointer.x) - 6, Math.round(game.pointer.y) - 6, 12, 12);
  }

  // 8. SNES HUD & Bottom Guide Bar
  drawHUD(ctx, game);

  // 9. Win / Lost Banner Overlay
  if (game.status === 'won' || game.status === 'lost') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(150, 120, 340, 108);
    ctx.strokeStyle = game.status === 'won' ? '#22c55e' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(150, 120, 340, 108);

    ctx.fillStyle = game.status === 'won' ? '#86efac' : '#fca5a5';
    ctx.font = 'bold 20px "Kanit", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      game.status === 'won' ? '🎉 ผ่านด่านสถานีลอยฟ้าแล้ว!' : '🚂 รถไฟหลงสถานี ลองใหม่อีกครั้ง!',
      VIEW_W / 2,
      158
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px "Kanit", "Sarabun", sans-serif';
    ctx.fillText(`คะแนนรวม: ${game.score} | ส่งขบวนสำเร็จ ${game.deliveredCount}/${game.targetDeliveries}`, VIEW_W / 2, 194);
  }
}

const ArcadePuzzleSwitchyard = {
  createGame,
  render
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadePuzzleSwitchyard;
}
if (typeof window !== 'undefined') {
  window.ArcadePuzzleSwitchyard = ArcadePuzzleSwitchyard;
}
})();
