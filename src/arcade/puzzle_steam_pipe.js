// src/arcade/puzzle_steam_pipe.js - 16-bit Side-View Cutaway Steam Factory Puzzle
// "โรงงานท่อไอน้ำ (Steam Pipe Quest)" for NextGen Typing Arcade.
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

(function (root) {
  'use strict';

  const VIEW_W = 640;
  const VIEW_H = 360;
  const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

  // 4-bit directional bitmask: Top(N)=1, Right(E)=2, Bottom(S)=4, Left(W)=8
  const DIR_N = 1;
  const DIR_E = 2;
  const DIR_S = 4;
  const DIR_W = 8;

  const DIRS = [
    { bit: DIR_N, dc: 0, dr: -1, opp: DIR_S },
    { bit: DIR_E, dc: 1, dr: 0, opp: DIR_W },
    { bit: DIR_S, dc: 0, dr: 1, opp: DIR_N },
    { bit: DIR_W, dc: -1, dr: 0, opp: DIR_E }
  ];

  // Base masks at rotation = 0
  const BASE_MASKS = {
    straight: DIR_E | DIR_W,          // horizontal
    elbow: DIR_N | DIR_E,             // top-right
    tee: DIR_N | DIR_E | DIR_W,       // top-right-left
    cross: DIR_N | DIR_E | DIR_S | DIR_W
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

  function isAsciiLetter(ch) {
    return typeof ch === 'string' && ch.length === 1 &&
      ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'));
  }

  function charsMatch(targetChar, typedChar) {
    if (!targetChar || !typedChar) return false;
    if (targetChar === typedChar) return true;
    if (isAsciiLetter(targetChar) && isAsciiLetter(typedChar)) {
      return targetChar.toLowerCase() === typedChar.toLowerCase();
    }
    return false;
  }

  function rotateMaskCW(mask, steps) {
    let m = mask & 15;
    const n = ((steps % 4) + 4) % 4;
    for (let i = 0; i < n; i++) {
      m = ((m << 1) & 15) | ((m & 8) ? 1 : 0);
    }
    return m;
  }

  function computePipeMask(type, rotation, fixedMask) {
    if (type === 'source' || type === 'goal') {
      return fixedMask & 15;
    }
    const base = BASE_MASKS[type] || BASE_MASKS.straight;
    return rotateMaskCW(base, rotation);
  }

  function getGridDimsForStage(stage) {
    if (stage <= 1) return { cols: 5, rows: 3 };
    if (stage === 2) return { cols: 5, rows: 4 };
    if (stage === 3) return { cols: 6, rows: 4 };
    return { cols: 7, rows: 4 };
  }

  function dirBetween(c1, r1, c2, r2) {
    if (c2 === c1 + 1 && r2 === r1) return DIR_E;
    if (c2 === c1 - 1 && r2 === r1) return DIR_W;
    if (c2 === c1 && r2 === r1 + 1) return DIR_S;
    if (c2 === c1 && r2 === r1 - 1) return DIR_N;
    return 0;
  }

  function findTypeAndRotationForMask(requiredMask) {
    // Check straight first
    for (let rot = 0; rot < 2; rot++) {
      if (rotateMaskCW(BASE_MASKS.straight, rot) === requiredMask) {
        return { type: 'straight', rotation: rot };
      }
    }
    // Check elbow
    for (let rot = 0; rot < 4; rot++) {
      if (rotateMaskCW(BASE_MASKS.elbow, rot) === requiredMask) {
        return { type: 'elbow', rotation: rot };
      }
    }
    return { type: 'tee', rotation: 0 };
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function createGame(lessonCharsInput, stageInput) {
    let rawChars = lessonCharsInput;
    let initialStage = stageInput === undefined ? 1 : stageInput;
    if (lessonCharsInput && !Array.isArray(lessonCharsInput) && typeof lessonCharsInput === 'object') {
      rawChars = lessonCharsInput.lessonChars;
      initialStage = lessonCharsInput.stage || 1;
    }

    const lessonChars = sanitizeLessonChars(rawChars);
    const startStage = Math.max(1, Math.floor(Number(initialStage) || 1));

    const game = {
      mode: 'puzzle_16bit',
      gameKey: 'steam_pipe',
      width: VIEW_W,
      height: VIEW_H,
      stage: startStage,
      status: 'playing', // 'playing' | 'won' | 'lost'
      hearts: 3,
      maxHearts: 3,
      score: 0,
      moves: 0,
      repairedCount: 0,
      lessonChars,
      pointer: { x: 320, y: 180, inBounds: false },
      hintMessage: { text: '', timer: 0 },

      // Grid & Layout
      cols: 5,
      rows: 3,
      tileSize: 64,
      gridX: 160,
      gridY: 84,
      sourceRow: 1,
      goalRow: 1,
      grid: [],
      solutionPath: [],

      // Cursor & Hover
      cursorCol: 1,
      cursorRow: 1,
      hoveredCell: null,
      hoveredValveBtn: false,
      valveBtn: { x: 14, y: 244, w: 84, h: 36 },

      // Flow & Visual State
      reachedGoal: false,
      pressurizedCount: 0,
      leakPoints: [],
      time: 0,
      steamOffset: 0,
      steamRushTimer: 0,
      particles: [],
      _puffCooldown: 0,
      _events: [],

      pushEvent(type, x, y, meta) {
        this._events.push(Object.assign({ type, x, y }, meta || {}));
      },

      drainEvents() {
        const out = this._events.slice();
        this._events.length = 0;
        return out;
      },

      getTile(col, row) {
        if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
        return this.grid[row][col];
      },

      getTileCenter(col, row) {
        return {
          x: this.gridX + col * this.tileSize + this.tileSize / 2,
          y: this.gridY + row * this.tileSize + this.tileSize / 2
        };
      },

      pointToCell(vx, vy) {
        const col = Math.floor((vx - this.gridX) / this.tileSize);
        const row = Math.floor((vy - this.gridY) / this.tileSize);
        if (col >= 0 && col < this.cols && row >= 0 && row < this.rows) {
          return { col, row };
        }
        return null;
      },

      isPointInValveBtn(vx, vy) {
        const b = this.valveBtn;
        return vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h;
      },

      spawnParticles(x, y, color, count, kind) {
        const maxParticles = 70;
        for (let i = 0; i < count; i++) {
          if (this.particles.length >= maxParticles) this.particles.shift();
          const angle = Math.random() * Math.PI * 2;
          const speed = kind === 'steam' ? (0.4 + Math.random() * 1.1) : (1.0 + Math.random() * 2.4);
          this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: kind === 'steam' ? (-0.6 - Math.random() * 1.1) : (Math.sin(angle) * speed - 0.8),
            r: kind === 'steam' ? (3 + Math.random() * 4) : (2 + Math.random() * 2.5),
            color,
            kind: kind || 'spark',
            life: kind === 'steam' ? (24 + Math.random() * 20) : (18 + Math.random() * 16),
            maxLife: kind === 'steam' ? 44 : 34
          });
        }
      },

      _buildStage() {
        const dims = getGridDimsForStage(this.stage);
        this.cols = dims.cols;
        this.rows = dims.rows;

        // Compute centered grid box between Boiler (left) and Robot (right)
        const areaX = 108;
        const areaW = 424;
        const areaY = 54;
        const areaH = 264;
        this.tileSize = Math.min(64, Math.floor(areaW / this.cols), Math.floor(areaH / this.rows));
        this.gridX = Math.floor(areaX + (areaW - this.cols * this.tileSize) / 2);
        this.gridY = Math.floor(areaY + (areaH - this.rows * this.tileSize) / 2);

        this.status = 'playing';
        this.reachedGoal = false;
        this.steamRushTimer = 0;
        this.particles = [];
        this.moves = 0;
        this.hintMessage = { text: '', timer: 0 };

        // Pick sourceRow and goalRow
        this.sourceRow = Math.floor(Math.random() * this.rows);
        this.goalRow = Math.floor(Math.random() * this.rows);
        if (this.rows >= 3 && this.goalRow === this.sourceRow && Math.random() < 0.7) {
          this.goalRow = (this.sourceRow + 1 + Math.floor(Math.random() * (this.rows - 1))) % this.rows;
        }

        // Build guaranteed simple self-avoiding path from (0, sourceRow) to (cols-1, goalRow)
        const path = [{ col: 0, row: this.sourceRow }];
        let curRow = this.sourceRow;

        for (let c = 1; c <= this.cols - 2; c++) {
          path.push({ col: c, row: curRow });
          // Decide vertical bend in this column
          let targetRow = curRow;
          if (c === this.cols - 2) {
            targetRow = this.goalRow;
          } else if (Math.random() < 0.72) {
            targetRow = Math.floor(Math.random() * this.rows);
          }
          const stepDir = targetRow > curRow ? 1 : -1;
          while (curRow !== targetRow) {
            curRow += stepDir;
            path.push({ col: c, row: curRow });
          }
        }
        path.push({ col: this.cols - 1, row: this.goalRow });
        this.solutionPath = path;

        // Initialize empty grid
        const grid = [];
        for (let r = 0; r < this.rows; r++) {
          const rowArr = [];
          for (let c = 0; c < this.cols; c++) {
            rowArr.push(null);
          }
          grid.push(rowArr);
        }

        // Populate solution path tiles
        for (let i = 0; i < path.length; i++) {
          const cell = path[i];
          if (i === 0) {
            const next = path[1];
            const outDir = dirBetween(cell.col, cell.row, next.col, next.row);
            const fixedMask = DIR_W | outDir;
            grid[cell.row][cell.col] = {
              col: cell.col,
              row: cell.row,
              type: 'source',
              fixed: true,
              fixedMask,
              rotation: 0,
              solutionRotation: 0,
              mask: fixedMask,
              onSolutionPath: true,
              locked: false,
              lockedChar: null,
              rustLevel: 0,
              pressurized: true,
              flowOrder: 0,
              animAngle: 0,
              shakeTimer: 0,
              repairedFlash: 0
            };
          } else if (i === path.length - 1) {
            const prev = path[i - 1];
            const inDir = dirBetween(cell.col, cell.row, prev.col, prev.row);
            const fixedMask = DIR_E | inDir;
            grid[cell.row][cell.col] = {
              col: cell.col,
              row: cell.row,
              type: 'goal',
              fixed: true,
              fixedMask,
              rotation: 0,
              solutionRotation: 0,
              mask: fixedMask,
              onSolutionPath: true,
              locked: false,
              lockedChar: null,
              rustLevel: 0,
              pressurized: false,
              flowOrder: -1,
              animAngle: 0,
              shakeTimer: 0,
              repairedFlash: 0
            };
          } else {
            const prev = path[i - 1];
            const next = path[i + 1];
            const inDir = dirBetween(cell.col, cell.row, prev.col, prev.row);
            const outDir = dirBetween(cell.col, cell.row, next.col, next.row);
            const reqMask = inDir | outDir;
            const spec = findTypeAndRotationForMask(reqMask);
            grid[cell.row][cell.col] = {
              col: cell.col,
              row: cell.row,
              type: spec.type,
              fixed: false,
              fixedMask: 0,
              rotation: spec.rotation,
              solutionRotation: spec.rotation,
              mask: computePipeMask(spec.type, spec.rotation, 0),
              onSolutionPath: true,
              locked: false,
              lockedChar: null,
              rustLevel: 0,
              pressurized: false,
              flowOrder: -1,
              animAngle: 0,
              shakeTimer: 0,
              repairedFlash: 0
            };
          }
        }

        // Fill remaining non-path cells with decorative decoy pipes
        const decoyTypes = ['straight', 'elbow', 'elbow', 'tee'];
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (!grid[r][c]) {
              const dtype = decoyTypes[Math.floor(Math.random() * decoyTypes.length)];
              const rot = Math.floor(Math.random() * 4);
              grid[r][c] = {
                col: c,
                row: r,
                type: dtype,
                fixed: false,
                fixedMask: 0,
                rotation: rot,
                solutionRotation: rot,
                mask: computePipeMask(dtype, rot, 0),
                onSolutionPath: false,
                locked: false,
                lockedChar: null,
                rustLevel: 0,
                pressurized: false,
                flowOrder: -1,
                animAngle: 0,
                shakeTimer: 0,
                repairedFlash: 0
              };
            }
          }
        }

        this.grid = grid;

        // Collect interior path tiles
        const interior = [];
        for (let i = 1; i < path.length - 1; i++) {
          interior.push(grid[path[i].row][path[i].col]);
        }

        // Place 1-3 rusted/locked valves on interior path tiles
        const targetLocks = Math.min(
          interior.length,
          Math.min(3, this.stage <= 1 ? 1 : (this.stage <= 3 ? 2 : 3))
        );
        const lockCandidates = shuffleInPlace(interior.slice());
        for (let i = 0; i < targetLocks; i++) {
          const t = lockCandidates[i];
          t.locked = true;
          t.lockedChar = this.lessonChars[i % this.lessonChars.length];
          t.rustLevel = 1;
        }

        // Scramble rotations on interior path tiles (ensure unlocked ones also need turning)
        const scrambleCandidates = shuffleInPlace(interior.slice());
        const scrambleCount = Math.min(interior.length, Math.max(2, Math.ceil(interior.length * 0.65)));
        for (let i = 0; i < scrambleCount; i++) {
          const t = scrambleCandidates[i];
          const delta = t.type === 'straight' ? 1 : (1 + Math.floor(Math.random() * 3));
          t.rotation = (t.rotation + delta) % 4;
          t.mask = computePipeMask(t.type, t.rotation, 0);
        }

        // Ensure at least one unlocked interior tile is misrotated
        const unlockedInterior = interior.filter(t => !t.locked);
        if (unlockedInterior.length > 0 && unlockedInterior.every(t => t.mask === computePipeMask(t.type, t.solutionRotation, 0))) {
          const t = unlockedInterior[0];
          t.rotation = (t.rotation + 1) % 4;
          t.mask = computePipeMask(t.type, t.rotation, 0);
        }

        // Initial flow computation (guarantee not already won on frame 0)
        this.computeFlow(false);
        if (this.reachedGoal && interior.length > 0) {
          const t = interior[0];
          t.rotation = (t.rotation + 1) % 4;
          t.mask = computePipeMask(t.type, t.rotation, 0);
          this.computeFlow(false);
        }

        // Place initial cursor on first interior path tile
        if (interior.length > 0) {
          this.cursorCol = interior[0].col;
          this.cursorRow = interior[0].row;
        } else {
          this.cursorCol = 1;
          this.cursorRow = this.sourceRow;
        }
      },

      computeFlow(allowWin) {
        const shouldCheckWin = allowWin !== false;
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const tile = this.grid[r][c];
            tile.pressurized = false;
            tile.flowOrder = -1;
          }
        }

        const sourceTile = this.getTile(0, this.sourceRow);
        const goalTile = this.getTile(this.cols - 1, this.goalRow);
        const queue = [];
        const leaks = [];
        let count = 0;

        if (sourceTile && !sourceTile.locked) {
          sourceTile.pressurized = true;
          sourceTile.flowOrder = 0;
          queue.push(sourceTile);
          count = 1;
        }

        while (queue.length > 0) {
          const cur = queue.shift();
          for (let i = 0; i < DIRS.length; i++) {
            const d = DIRS[i];
            if ((cur.mask & d.bit) === 0) continue;

            // Ignore boiler left intake and goal right exhaust as leaks
            if (cur.type === 'source' && d.bit === DIR_W) continue;
            if (cur.type === 'goal' && d.bit === DIR_E) continue;

            const nc = cur.col + d.dc;
            const nr = cur.row + d.dr;
            const neighbor = this.getTile(nc, nr);

            if (neighbor && !neighbor.locked && (neighbor.mask & d.opp) !== 0) {
              if (!neighbor.pressurized) {
                neighbor.pressurized = true;
                neighbor.flowOrder = cur.flowOrder + 1;
                count += 1;
                queue.push(neighbor);
              }
            } else {
              // Open leak point at edge of tile
              const center = this.getTileCenter(cur.col, cur.row);
              leaks.push({
                x: center.x + d.dc * (this.tileSize * 0.45),
                y: center.y + d.dr * (this.tileSize * 0.45),
                dc: d.dc,
                dr: d.dr
              });
            }
          }
        }

        this.pressurizedCount = count;
        this.leakPoints = leaks;
        this.reachedGoal = Boolean(goalTile && goalTile.pressurized);

        if (shouldCheckWin && this.reachedGoal && this.status === 'playing') {
          this.status = 'won';
          this.score += 150;
          this.steamRushTimer = 75;
          this.hintMessage = { text: 'ไอน้ำเดินเครื่องสำเร็จ! +150 🎉', timer: 180 };

          const gCenter = this.getTileCenter(goalTile.col, goalTile.row);
          this.spawnParticles(gCenter.x + 24, gCenter.y, '#38bdf8', 16, 'steam');
          this.spawnParticles(gCenter.x + 24, gCenter.y, '#facc15', 14, 'spark');
          this.pushEvent('victory', gCenter.x, gCenter.y, { text: 'สำเร็จ! +150', color: '#4ade80' });
        }

        return {
          reachedGoal: this.reachedGoal,
          pressurizedCount: this.pressurizedCount,
          leaks: this.leakPoints.length
        };
      },

      setPointer(vx, vy, inBounds) {
        const x = clamp(Number(vx) || 0, 0, VIEW_W);
        const y = clamp(Number(vy) || 0, 0, VIEW_H);
        const inside = Boolean(inBounds);
        this.pointer = { x, y, inBounds: inside };
        if (inside) {
          this.hoveredCell = this.pointToCell(x, y);
          this.hoveredValveBtn = this.isPointInValveBtn(x, y);
        } else {
          this.hoveredCell = null;
          this.hoveredValveBtn = false;
        }
      },

      rotateTile(col, row, dir) {
        if (this.status !== 'playing') return { handled: false, rotated: false };
        const tile = this.getTile(col, row);
        if (!tile) return { handled: false, rotated: false };

        const center = this.getTileCenter(col, row);
        if (tile.fixed) {
          this.hintMessage = { text: 'ท่อหัว-ท้ายยึดติดผนังแล้ว หมุนท่อตรงกลางได้เลย!', timer: 90 };
          this.pushEvent('bump', center.x, center.y, { color: '#94a3b8' });
          return { handled: true, rotated: false, reason: 'fixed' };
        }

        if (tile.locked) {
          tile.shakeTimer = 14;
          this.hintMessage = {
            text: `วาล์วขึ้นสนิม! พิมพ์อักษร "${tile.lockedChar}" เพื่อซ่อม ⌨️`,
            timer: 130
          };
          this.spawnParticles(center.x, center.y, '#f97316', 6, 'spark');
          this.pushEvent('bump', center.x, center.y, { text: `พิมพ์ ${tile.lockedChar}`, color: '#facc15' });
          return { handled: true, rotated: false, reason: 'locked', lockedChar: tile.lockedChar };
        }

        const step = dir < 0 ? 3 : 1;
        tile.rotation = (tile.rotation + step) % 4;
        tile.mask = computePipeMask(tile.type, tile.rotation, 0);
        tile.animAngle = dir < 0 ? (Math.PI / 2) : (-Math.PI / 2);
        this.moves += 1;

        this.pushEvent('queue', center.x, center.y, { color: '#38bdf8' });
        this.computeFlow(true);

        return {
          handled: true,
          rotated: true,
          col,
          row,
          rotation: tile.rotation,
          reachedGoal: this.reachedGoal
        };
      },

      triggerSteamCheck() {
        if (this.status !== 'playing') return { handled: false };
        const flow = this.computeFlow(true);
        if (flow.reachedGoal) {
          return { handled: true, action: 'steam_check', won: true };
        }

        // Puff steam at leak points and give kid-friendly hint
        for (let i = 0; i < this.leakPoints.length; i++) {
          const lp = this.leakPoints[i];
          this.spawnParticles(lp.x, lp.y, '#e0f2fe', 5, 'steam');
        }
        const remainingLocks = [];
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (this.grid[r][c].locked) remainingLocks.push(this.grid[r][c].lockedChar);
          }
        }
        if (remainingLocks.length > 0) {
          this.hintMessage = {
            text: `ไอน้ำยังไปไม่ถึง! พิมพ์ "${remainingLocks[0]}" ซ่อมวาล์วสนิม หรือหมุนท่อให้ต่อกัน`,
            timer: 140
          };
        } else {
          this.hintMessage = {
            text: 'ไอน้ำยังรั่วอยู่! ลองหมุนท่อให้เชื่อมต่อจนถึงหุ่นยนต์ด้านขวา',
            timer: 130
          };
        }
        this.pushEvent('bump', this.valveBtn.x + this.valveBtn.w / 2, this.valveBtn.y, { color: '#38bdf8' });
        return { handled: true, action: 'steam_check', won: false, leaks: flow.leaks };
      },

      handleMouseAction(button, vx, vy, opts) {
        if (this.status !== 'playing') return { handled: false };
        if (button === 1) return { handled: false }; // Ignore middle-click

        this.setPointer(vx, vy, true);

        if (this.isPointInValveBtn(this.pointer.x, this.pointer.y)) {
          return this.triggerSteamCheck();
        }

        const cell = this.pointToCell(this.pointer.x, this.pointer.y);
        if (!cell) return { handled: false };

        this.cursorCol = cell.col;
        this.cursorRow = cell.row;

        const isCCW = (button === 2) || Boolean(opts && opts.shiftKey);
        return this.rotateTile(cell.col, cell.row, isCCW ? -1 : 1);
      },

      handleKeyAction(key) {
        if (this.status !== 'playing') return { handled: false };
        if (key === 'ArrowLeft') {
          this.cursorCol = Math.max(0, this.cursorCol - 1);
          return { handled: true, action: 'move', col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowRight') {
          this.cursorCol = Math.min(this.cols - 1, this.cursorCol + 1);
          return { handled: true, action: 'move', col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowUp') {
          this.cursorRow = Math.max(0, this.cursorRow - 1);
          return { handled: true, action: 'move', col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowDown') {
          this.cursorRow = Math.min(this.rows - 1, this.cursorRow + 1);
          return { handled: true, action: 'move', col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'Enter' || key === ' ' || key === 'Space' || key === 'Spacebar') {
          const tile = this.getTile(this.cursorCol, this.cursorRow);
          if (tile && tile.fixed) {
            return this.triggerSteamCheck();
          }
          return this.rotateTile(this.cursorCol, this.cursorRow, 1);
        }
        return { handled: false };
      },

      castSpell(char) {
        if (this.status !== 'playing') return { matched: false, unlocked: false };
        if (typeof char !== 'string' || !char.trim()) return { matched: false, unlocked: false };
        const typed = char.trim();

        // Prefer locked tile under cursor if matching
        let target = null;
        const curTile = this.getTile(this.cursorCol, this.cursorRow);
        if (curTile && curTile.locked && charsMatch(curTile.lockedChar, typed)) {
          target = curTile;
        } else {
          for (let r = 0; r < this.rows && !target; r++) {
            for (let c = 0; c < this.cols; c++) {
              const t = this.grid[r][c];
              if (t.locked && charsMatch(t.lockedChar, typed)) {
                target = t;
                break;
              }
            }
          }
        }

        if (!target) {
          return { matched: false, unlocked: false };
        }

        target.locked = false;
        target.rustLevel = 0;
        target.repairedFlash = 26;
        this.score += 50;
        this.repairedCount += 1;

        const center = this.getTileCenter(target.col, target.row);
        this.spawnParticles(center.x, center.y, '#facc15', 14, 'spark');
        this.spawnParticles(center.x, center.y, '#38bdf8', 6, 'steam');
        this.hintMessage = { text: `ซ่อมวาล์ว "${target.lockedChar}" สำเร็จ! +50 ✨`, timer: 100 };
        this.pushEvent('unlock', center.x, center.y, { text: `ซ่อม ${target.lockedChar}! +50`, color: '#facc15' });

        this.computeFlow(true);
        return {
          matched: true,
          unlocked: true,
          col: target.col,
          row: target.row,
          char: target.lockedChar,
          reachedGoal: this.reachedGoal
        };
      },

      update(keysHeld, dt) {
        const step = Math.min(2.5, Math.max(0.1, Number(dt) || 1));
        this.time += step;
        this.steamOffset = (this.steamOffset + step * 1.8) % 20;

        if (this.hintMessage.timer > 0) {
          this.hintMessage.timer = Math.max(0, this.hintMessage.timer - step);
        }
        if (this.steamRushTimer > 0) {
          this.steamRushTimer = Math.max(0, this.steamRushTimer - step);
        }

        // Smooth tile animations
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const tile = this.grid[r][c];
            if (Math.abs(tile.animAngle) > 0.01) {
              tile.animAngle *= Math.pow(0.68, step);
              if (Math.abs(tile.animAngle) <= 0.02) tile.animAngle = 0;
            }
            if (tile.shakeTimer > 0) {
              tile.shakeTimer = Math.max(0, tile.shakeTimer - step);
            }
            if (tile.repairedFlash > 0) {
              tile.repairedFlash = Math.max(0, tile.repairedFlash - step);
            }
          }
        }

        // Ambient steam puffs from boiler chimney & open leaks
        this._puffCooldown -= step;
        if (this._puffCooldown <= 0) {
          this._puffCooldown = this.status === 'won' ? 10 : 22;
          // Boiler chimney puff
          this.spawnParticles(44, 72, '#cbd5e1', 1, 'steam');
          // Random leak puff
          if (this.status === 'playing' && this.leakPoints.length > 0) {
            const lp = this.leakPoints[Math.floor(Math.random() * this.leakPoints.length)];
            this.spawnParticles(lp.x, lp.y, '#e0f2fe', 1, 'steam');
          }
          // Celebratory robot steam puff
          if (this.status === 'won') {
            this.spawnParticles(584, 96, '#4ade80', 1, 'steam');
          }
        }

        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
          const p = this.particles[i];
          p.x += p.vx * step;
          p.y += p.vy * step;
          if (p.kind === 'spark') {
            p.vy += 0.08 * step;
          } else {
            p.r += 0.05 * step;
          }
          p.life -= step;
          if (p.life <= 0) {
            this.particles.splice(i, 1);
          }
        }
      },

      reset() {
        this.hearts = this.maxHearts;
        this._buildStage();
      },

      nextStage() {
        this.stage += 1;
        this._buildStage();
      },

      randomizeStage() {
        this._buildStage();
      }
    };

    game._buildStage();
    return game;
  }

  // ==================== 16-BIT SIDE-VIEW CUTAWAY FACTORY RENDERER ====================

  function drawPixelBox(ctx, x, y, w, h, fill, border, highlight) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (highlight) {
      ctx.fillStyle = highlight;
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
    }
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  function drawFactoryBackdrop(ctx, game) {
    // Deep industrial wall base
    ctx.fillStyle = '#1e1628';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Warm brick courses in cutaway chamber
    const brickH = 14;
    const brickW = 28;
    for (let y = 42; y < 330; y += brickH) {
      const rowIdx = Math.floor((y - 42) / brickH);
      const offset = (rowIdx % 2) * (brickW / 2);
      for (let x = -brickW; x < VIEW_W + brickW; x += brickW) {
        const bx = x + offset;
        ctx.fillStyle = ((rowIdx + Math.floor(x / brickW)) % 3 === 0) ? '#2b2038' : '#241a30';
        ctx.fillRect(bx + 1, y + 1, brickW - 2, brickH - 2);
      }
    }

    // Steel ceiling girder & rivets
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 40, VIEW_W, 10);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 40, VIEW_W, 3);
    ctx.fillStyle = '#94a3b8';
    for (let rx = 12; rx < VIEW_W; rx += 32) {
      ctx.fillRect(rx, 44, 3, 3);
    }

    // Factory floor grating
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 320, VIEW_W, 12);
    ctx.fillStyle = '#1e293b';
    for (let gx = 8; gx < VIEW_W; gx += 16) {
      ctx.fillRect(gx, 323, 8, 5);
    }

    // Recessed metal mounting panel behind pipe grid
    const pad = 8;
    drawPixelBox(
      ctx,
      game.gridX - pad,
      game.gridY - pad,
      game.cols * game.tileSize + pad * 2,
      game.rows * game.tileSize + pad * 2,
      '#141222',
      '#475569',
      '#334155'
    );
  }

  function drawBoiler(ctx, game) {
    const srcCenter = game.getTileCenter(0, game.sourceRow);
    const bx = 14;
    const by = 92;
    const bw = 82;
    const bh = 140;

    // Chimney
    drawPixelBox(ctx, 34, 52, 22, 44, '#475569', '#0f172a', '#64748b');
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(30, 50, 30, 6);

    // Main cast-iron boiler tank
    drawPixelBox(ctx, bx, by, bw, bh, '#3f3f46', '#0f172a', '#71717a');

    // Brass bands
    ctx.fillStyle = '#b45309';
    ctx.fillRect(bx + 2, by + 20, bw - 4, 8);
    ctx.fillRect(bx + 2, by + bh - 26, bw - 4, 8);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(bx + 4, by + 22, bw - 8, 2);

    // Pressure gauge dial
    const gx = bx + bw / 2;
    const gy = by + 54;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(gx, gy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Animated pressure needle
    const needleAngle = -Math.PI * 0.75 + Math.sin(game.time * 0.12) * 0.25 + (game.reachedGoal ? 1.1 : 0.4);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needleAngle) * 11, gy + Math.sin(needleAngle) * 11);
    ctx.stroke();

    // Glowing firebox window
    const flicker = Math.sin(game.time * 0.25) > 0 ? '#f97316' : '#fb923c';
    drawPixelBox(ctx, bx + 16, by + 84, bw - 32, 24, '#7c2d12', '#1e1b4b', null);
    ctx.fillStyle = flicker;
    ctx.fillRect(bx + 20, by + 90, bw - 40, 14);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx + 26, by + 96, bw - 52, 8);

    // Connecting brass pipe stub into source tile
    const stubY = srcCenter.y;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bx + bw - 2, stubY - 10, game.gridX - (bx + bw) + 4, 20);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx + bw - 2, stubY - 5, game.gridX - (bx + bw) + 4, 8);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(bx + bw - 4, stubY - 13, 8, 26);

    // Label
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('หม้อไอน้ำ', bx + bw / 2, by + bh + 12);

    // Clickable Release Steam Valve Button
    const btn = game.valveBtn;
    const isHover = game.hoveredValveBtn && game.status === 'playing';
    drawPixelBox(
      ctx,
      btn.x,
      btn.y,
      btn.w,
      btn.h,
      isHover ? '#0284c7' : '#0369a1',
      isHover ? '#fef08a' : '#38bdf8',
      '#7dd3fc'
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('💨 ปล่อยไอน้ำ', btn.x + btn.w / 2, btn.y + btn.h / 2);
  }

  function drawGoalRobot(ctx, game) {
    const goalCenter = game.getTileCenter(game.cols - 1, game.goalRow);
    const rx = 544;
    const ry = 104;
    const rw = 82;
    const rh = 136;
    const won = game.status === 'won';

    // Connecting intake pipe stub from goal tile
    const gridRight = game.gridX + game.cols * game.tileSize;
    ctx.fillStyle = won ? '#0284c7' : '#78350f';
    ctx.fillRect(gridRight - 2, goalCenter.y - 10, rx - gridRight + 4, 20);
    ctx.fillStyle = won ? '#38bdf8' : '#d97706';
    ctx.fillRect(gridRight - 2, goalCenter.y - 5, rx - gridRight + 4, 8);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(rx - 4, goalCenter.y - 13, 8, 26);

    // Antenna
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(rx + rw / 2 - 2, ry - 18, 4, 18);
    ctx.fillStyle = won ? '#4ade80' : '#facc15';
    ctx.beginPath();
    ctx.arc(rx + rw / 2, ry - 20, 6, 0, Math.PI * 2);
    ctx.fill();

    // Robot body (retro 16-bit teal/copper)
    drawPixelBox(ctx, rx, ry, rw, rh, won ? '#0f766e' : '#334155', '#0f172a', won ? '#2dd4bf' : '#64748b');

    // Screen Face
    drawPixelBox(ctx, rx + 10, ry + 14, rw - 20, 42, '#0f172a', '#94a3b8', null);

    // Eyes & Smile
    if (won) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(rx + 20, ry + 26, 10, 6);
      ctx.fillRect(rx + 50, ry + 26, 10, 6);
      // Happy mouth
      ctx.fillRect(rx + 26, ry + 42, 28, 4);
      ctx.fillRect(rx + 22, ry + 38, 4, 4);
      ctx.fillRect(rx + 54, ry + 38, 4, 4);
    } else {
      const blink = Math.floor(game.time / 45) % 6 === 0;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(rx + 22, ry + (blink ? 30 : 26), 8, blink ? 2 : 8);
      ctx.fillRect(rx + 50, ry + (blink ? 30 : 26), 8, blink ? 2 : 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(rx + 30, ry + 43, 20, 3);
    }

    // Chest meter & spinning gear indicator
    drawPixelBox(ctx, rx + 14, ry + 68, rw - 28, 46, '#1e293b', '#64748b', null);
    const barFill = won ? 1 : (game.pressurizedCount / Math.max(1, game.solutionPath.length));
    ctx.fillStyle = won ? '#4ade80' : '#38bdf8';
    const barW = Math.floor((rw - 36) * clamp(barFill, 0, 1));
    ctx.fillRect(rx + 18, ry + 76, barW, 12);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 18, ry + 76, rw - 36, 12);

    ctx.fillStyle = won ? '#86efac' : '#cbd5e1';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(won ? 'POWER ON!' : 'รอไอน้ำ', rx + rw / 2, ry + 102);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('หุ่นยนต์เตาอบ', rx + rw / 2, ry + rh + 14);
  }

  function drawPipeTile(ctx, game, tile) {
    const ts = game.tileSize;
    const x = game.gridX + tile.col * ts;
    const y = game.gridY + tile.row * ts;
    const cx = x + ts / 2;
    const cy = y + ts / 2;

    // Subtle cell background
    ctx.fillStyle = (tile.col + tile.row) % 2 === 0 ? '#1b182c' : '#171426';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);

    // Repaired flash glow
    if (tile.repairedFlash > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
    }

    const shakeX = tile.shakeTimer > 0 ? (Math.sin(tile.shakeTimer * 1.8) * 3) : 0;

    ctx.save();
    ctx.translate(cx + shakeX, cy);
    if (tile.animAngle) {
      ctx.rotate(tile.animAngle);
    }

    const half = ts / 2;
    const pipeW = Math.max(14, Math.floor(ts * 0.34));
    const innerW = Math.max(6, Math.floor(pipeW * 0.45));
    const pressurized = tile.pressurized && !tile.locked;

    const outerColor = tile.locked ? '#572816' : (pressurized ? '#0369a1' : '#92400e');
    const midColor = tile.locked ? '#9a3412' : (pressurized ? '#38bdf8' : '#d97706');
    const hiColor = tile.locked ? '#c2410c' : (pressurized ? '#e0f2fe' : '#fbbf24');

    // Helper to draw a pipe arm in a direction
    const drawArm = (bit, color, width) => {
      ctx.fillStyle = color;
      if (bit === DIR_N) ctx.fillRect(-width / 2, -half, width, half);
      if (bit === DIR_S) ctx.fillRect(-width / 2, 0, width, half);
      if (bit === DIR_W) ctx.fillRect(-half, -width / 2, half, width);
      if (bit === DIR_E) ctx.fillRect(0, -width / 2, half, width);
    };

    // 1. Dark outline layer
    for (let i = 0; i < DIRS.length; i++) {
      if (tile.mask & DIRS[i].bit) {
        drawArm(DIRS[i].bit, '#0f0d1a', pipeW + 4);
      }
    }
    ctx.fillStyle = '#0f0d1a';
    ctx.fillRect(-(pipeW + 4) / 2, -(pipeW + 4) / 2, pipeW + 4, pipeW + 4);

    // 2. Main metallic body
    for (let i = 0; i < DIRS.length; i++) {
      if (tile.mask & DIRS[i].bit) {
        drawArm(DIRS[i].bit, outerColor, pipeW);
      }
    }
    ctx.fillStyle = outerColor;
    ctx.fillRect(-pipeW / 2, -pipeW / 2, pipeW, pipeW);

    // 3. Inner pressurized steam or brass sheen
    for (let i = 0; i < DIRS.length; i++) {
      if (tile.mask & DIRS[i].bit) {
        drawArm(DIRS[i].bit, midColor, pipeW - 6);
      }
    }
    ctx.fillStyle = midColor;
    ctx.fillRect(-(pipeW - 6) / 2, -(pipeW - 6) / 2, pipeW - 6, pipeW - 6);

    // 4. Specular / animated steam core
    for (let i = 0; i < DIRS.length; i++) {
      if (tile.mask & DIRS[i].bit) {
        drawArm(DIRS[i].bit, hiColor, innerW);
      }
    }

    // Animated steam flow dots inside pressurized pipes
    if (pressurized) {
      ctx.fillStyle = '#ffffff';
      const pulse = Math.floor(game.steamOffset) % 10;
      if (tile.mask & DIR_E) ctx.fillRect(pulse + 2, -2, 4, 4);
      if (tile.mask & DIR_W) ctx.fillRect(-pulse - 6, -2, 4, 4);
      if (tile.mask & DIR_S) ctx.fillRect(-2, pulse + 2, 4, 4);
      if (tile.mask & DIR_N) ctx.fillRect(-2, -pulse - 6, 4, 4);
    }

    // 5. Bolted flanges at pipe ends
    const flangeCol = tile.locked ? '#7c2d12' : '#b45309';
    ctx.fillStyle = flangeCol;
    if (tile.mask & DIR_N) ctx.fillRect(-pipeW / 2 - 2, -half, pipeW + 4, 4);
    if (tile.mask & DIR_S) ctx.fillRect(-pipeW / 2 - 2, half - 4, pipeW + 4, 4);
    if (tile.mask & DIR_W) ctx.fillRect(-half, -pipeW / 2 - 2, 4, pipeW + 4);
    if (tile.mask & DIR_E) ctx.fillRect(half - 4, -pipeW / 2 - 2, 4, pipeW + 4);

    // Fixed Source/Goal rivet markers
    if (tile.fixed) {
      ctx.fillStyle = tile.type === 'source' ? '#38bdf8' : '#4ade80';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-5, -5, 10, 10);
    }

    ctx.restore();

    // Rusted / Locked Valve Badge (unrotated so text is always crisp & readable)
    if (tile.locked) {
      // Iron rust cross bars
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + ts - 8, y + ts - 8);
      ctx.moveTo(x + ts - 8, y + 8);
      ctx.lineTo(x + 8, y + ts - 8);
      ctx.stroke();

      // Golden lessonChar lock badge
      const bw = 28;
      const bh = 28;
      const bx = cx - bw / 2 + shakeX;
      const by = cy - bh / 2;
      drawPixelBox(ctx, bx, by, bw, bh, '#1e1b4b', '#facc15', '#fef08a');

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.lockedChar || '?', cx + shakeX, cy + 1);
    }

    // Hover outline
    if (game.hoveredCell && game.hoveredCell.col === tile.col && game.hoveredCell.row === tile.row) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
    }

    // Active Keyboard/Grid Cursor brackets
    if (game.cursorCol === tile.col && game.cursorRow === tile.row) {
      const pulse = Math.sin(game.time * 0.2) > 0 ? '#facc15' : '#fef08a';
      ctx.strokeStyle = pulse;
      ctx.lineWidth = 2.5;
      const m = 3;
      const len = 10;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x + m, y + m + len);
      ctx.lineTo(x + m, y + m);
      ctx.lineTo(x + m + len, y + m);
      // Top-right
      ctx.moveTo(x + ts - m - len, y + m);
      ctx.lineTo(x + ts - m, y + m);
      ctx.lineTo(x + ts - m, y + m + len);
      // Bottom-left
      ctx.moveTo(x + m, y + ts - m - len);
      ctx.lineTo(x + m, y + ts - m);
      ctx.lineTo(x + m + len, y + ts - m);
      // Bottom-right
      ctx.moveTo(x + ts - m - len, y + ts - m);
      ctx.lineTo(x + ts - m, y + ts - m);
      ctx.lineTo(x + ts - m, y + ts - m - len);
      ctx.stroke();
    }
  }

  function drawHUD(ctx, game) {
    // Top SNES HUD bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW_W, 40);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 38, VIEW_W, 2);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`🔧 โรงงานท่อไอน้ำ • ด่าน ${game.stage}`, 12, 20);

    // Count remaining rusted locks
    let lockedCount = 0;
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        if (game.grid[r][c].locked) lockedCount++;
      }
    }

    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = lockedCount > 0 ? '#fb923c' : '#4ade80';
    ctx.fillText(
      lockedCount > 0 ? `🔒 วาล์วสนิม: ${lockedCount}` : '✅ วาล์วพร้อมหมดแล้ว',
      250,
      20
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`คะแนน: ${game.score}`, VIEW_W - 14, 20);

    // Hint Toast Banner
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      const bw = 420;
      const bh = 28;
      const bx = (VIEW_W - bw) / 2;
      const by = 46;
      drawPixelBox(ctx, bx, by, bw, bh, 'rgba(15, 23, 42, 0.92)', '#facc15', null);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.hintMessage.text, VIEW_W / 2, by + bh / 2);
    }

    // Victory Banner
    if (game.status === 'won') {
      const bw = 410;
      const bh = 74;
      const bx = (VIEW_W - bw) / 2;
      const by = (VIEW_H - bh) / 2 - 6;
      drawPixelBox(ctx, bx, by, bw, bh, 'rgba(15, 23, 42, 0.94)', '#4ade80', '#86efac');
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎉 ไอน้ำเดินเครื่องสำเร็จ! +150', VIEW_W / 2, by + 26);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('กด Space / Enter หรือปุ่ม "ด่านถัดไป" เพื่อลุยต่อ!', VIEW_W / 2, by + 54);
    }

    // Bottom SNES Guide Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 332, VIEW_W, 28);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 332, VIEW_W, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '🖱️ซ้าย/ขวา หมุนท่อ | ⌨️ พิมพ์อักษรซ่อมวาล์วสนิม | ⬅️⬆️⬇️➡️ เลือกช่อง',
      VIEW_W / 2,
      347
    );
  }

  function render(ctx, view, game, dt) {
    if (!ctx || !game) return;
    ctx.save();
    if ('imageSmoothingEnabled' in ctx) {
      ctx.imageSmoothingEnabled = false;
    }

    drawFactoryBackdrop(ctx, game);
    drawBoiler(ctx, game);
    drawGoalRobot(ctx, game);

    // Draw all pipe tiles
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        drawPipeTile(ctx, game, game.grid[r][c]);
      }
    }

    // Draw particles (steam puffs & repair sparks)
    for (let i = 0; i < game.particles.length; i++) {
      const p = game.particles[i];
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'steam') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
      }
      ctx.restore();
    }

    drawHUD(ctx, game);
    ctx.restore();
  }

  const ArcadePuzzleSteamPipe = {
    createGame,
    render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ArcadePuzzleSteamPipe;
  }
  if (typeof window !== 'undefined') {
    window.ArcadePuzzleSteamPipe = ArcadePuzzleSteamPipe;
  } else if (root && typeof root === 'object') {
    root.ArcadePuzzleSteamPipe = ArcadePuzzleSteamPipe;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
