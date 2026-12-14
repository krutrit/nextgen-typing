// src/arcade/puzzle_prism.js - 16-Bit Side-View Crystal Cavern Light & Mirror Optics Puzzle
// Powers "ถ้ำผลึกสะท้อนแสง (Prism Cavern)" (prism_cavern) in NextGen Typing Arcade.
// Pure JS with zero DOM dependencies for deterministic unit testing and 60 FPS performance.

(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.ArcadePuzzlePrism = api;
  } else if (root && typeof root === 'object') {
    root.ArcadePuzzlePrism = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const VIEW_W = 640;
  const VIEW_H = 360;
  const COLS = 7;
  const ROWS = 4;
  const TILE_W = 68;
  const TILE_H = 62;
  const GRID_X = Math.floor((VIEW_W - COLS * TILE_W) / 2); // 82
  const GRID_Y = 58;
  const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

  const DIRS = {
    right: { dc: 1, dr: 0 },
    left: { dc: -1, dr: 0 },
    down: { dc: 0, dr: 1 },
    up: { dc: 0, dr: -1 }
  };

  const PRISM_PALETTE = [
    { name: 'magenta', beamColor: '#f472b6', body: '#db2777', light: '#fbcfe8' },
    { name: 'gold', beamColor: '#facc15', body: '#eab308', light: '#fef08a' },
    { name: 'emerald', beamColor: '#34d399', body: '#10b981', light: '#a7f3d0' },
    { name: 'violet', beamColor: '#c084fc', body: '#9333ea', light: '#e9d5ff' }
  ];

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

  // Deterministic Mulberry32 PRNG for reproducible & varied solvable stages
  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function next() {
      s |= 0;
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }

  function reflectDir(dir, angle) {
    if (angle === '/') {
      if (dir === 'right') return 'up';
      if (dir === 'up') return 'right';
      if (dir === 'left') return 'down';
      if (dir === 'down') return 'left';
    } else if (angle === '\\') {
      if (dir === 'right') return 'down';
      if (dir === 'down') return 'right';
      if (dir === 'left') return 'up';
      if (dir === 'up') return 'left';
    }
    return dir;
  }

  function mirrorAngleForTurn(inDir, outDir) {
    if (reflectDir(inDir, '/') === outDir) return '/';
    if (reflectDir(inDir, '\\') === outDir) return '\\';
    return '/';
  }

  function getCellCenter(col, row) {
    return {
      x: GRID_X + col * TILE_W + TILE_W / 2,
      y: GRID_Y + row * TILE_H + TILE_H / 2
    };
  }

  function pixelToCell(vx, vy) {
    const col = Math.floor((vx - GRID_X) / TILE_W);
    const row = Math.floor((vy - GRID_Y) / TILE_H);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return { col, row };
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
      gameKey: 'prism_cavern',
      width: VIEW_W,
      height: VIEW_H,
      cols: COLS,
      rows: ROWS,
      gridX: GRID_X,
      gridY: GRID_Y,
      tileW: TILE_W,
      tileH: TILE_H,
      stage: startStage,
      status: 'playing', // 'playing' | 'won' | 'lost'
      hearts: 3,
      maxHearts: 3,
      score: 0,
      moves: 0,
      lessonChars: sanitizedChars,
      pointer: { x: 320, y: 180, inBounds: false },
      hoverCell: null,
      cursorCol: 1,
      cursorRow: 1,
      hintMessage: { text: '', timer: 0 },
      events: [],
      grid: [],
      mirrors: [],
      prisms: [],
      rocks: [],
      emitterRow: 0,
      receiverRow: 2,
      beamSegments: [],
      beamEndPoint: null,
      beamHitsReceiver: false,
      beamBlockedBy: null,
      beamBlockedTile: null,
      animTime: 0,
      winAnimTimer: 0,
      _variantSeed: 0,
      _charCursor: 0,

      getCellCenter(col, row) {
        return getCellCenter(col, row);
      },

      pixelToCell(vx, vy) {
        return pixelToCell(vx, vy);
      },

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

      getCloudyCrystals() {
        return this.prisms.filter(p => p.cloudyChar !== null);
      },

      buildStage() {
        const seed = (this.stage * 7919 + this._variantSeed * 104729 + 31337) >>> 0;
        const rng = createRng(seed);

        this.status = 'playing';
        this.hearts = this.maxHearts;
        this.moves = 0;
        this.winAnimTimer = 0;
        this.hintMessage = { text: 'คลิกหมุนกระจก & พิมพ์อักษรขัดผลึกขุ่น 💎', timer: 160 };
        this.events = [];

        // Initialize empty 7x4 grid
        const grid = [];
        for (let r = 0; r < ROWS; r++) {
          const rowArr = [];
          for (let c = 0; c < COLS; c++) {
            rowArr.push({ col: c, row: r, type: 'empty' });
          }
          grid.push(rowArr);
        }

        // Construct a guaranteed non-self-intersecting orthogonal ray path from (0, r0) to (6, rLast)
        // Strictly increasing turn columns guarantee zero path self-intersection.
        const allRows = [0, 1, 2, 3];
        const pickOtherRow = (prev) => pick(rng, allRows.filter(r => r !== prev));

        let turnCols;
        if (this.stage === 1) {
          turnCols = [pick(rng, [2, 3])];
        } else if (this.stage <= 3) {
          const c1 = pick(rng, [1, 2]);
          const c2 = pick(rng, [4, 5]);
          turnCols = [c1, c2];
        } else {
          // Stage 4+: 2 or 3 vertical jogs (4 or 6 mirrors)
          turnCols = (this.stage % 2 === 0) ? [1, 3, 5] : [1, 4];
        }

        const r0 = pick(rng, allRows);
        const rowSeq = [r0];
        for (let i = 0; i < turnCols.length; i++) {
          rowSeq.push(pickOtherRow(rowSeq[rowSeq.length - 1]));
        }

        this.emitterRow = rowSeq[0];
        this.receiverRow = rowSeq[rowSeq.length - 1];

        // Trace the solution waypoints and record every path cell & mirror corner
        const pathSet = new Set();
        const straightCells = [];
        const mirrorSpecs = [];

        let curCol = 0;
        let curRow = rowSeq[0];
        pathSet.add(`${curCol},${curRow}`);

        for (let i = 0; i < turnCols.length; i++) {
          const targetCol = turnCols[i];
          const nextRow = rowSeq[i + 1];

          // Horizontal leg right from curCol to targetCol
          for (let c = curCol; c < targetCol; c++) {
            pathSet.add(`${c},${curRow}`);
            if (!(i > 0 && c === curCol)) {
              straightCells.push({ col: c, row: curRow });
            }
          }

          // Corner 1 at (targetCol, curRow): right -> down/up
          const vDir = nextRow > curRow ? 'down' : 'up';
          const angle1 = mirrorAngleForTurn('right', vDir);
          pathSet.add(`${targetCol},${curRow}`);
          mirrorSpecs.push({ col: targetCol, row: curRow, solutionAngle: angle1 });

          // Vertical leg from curRow to nextRow along targetCol
          const stepR = nextRow > curRow ? 1 : -1;
          for (let r = curRow + stepR; r !== nextRow; r += stepR) {
            pathSet.add(`${targetCol},${r}`);
            straightCells.push({ col: targetCol, row: r });
          }

          // Corner 2 at (targetCol, nextRow): down/up -> right
          const angle2 = mirrorAngleForTurn(vDir, 'right');
          pathSet.add(`${targetCol},${nextRow}`);
          mirrorSpecs.push({ col: targetCol, row: nextRow, solutionAngle: angle2 });

          curCol = targetCol;
          curRow = nextRow;
        }

        // Final horizontal leg from curCol+1 to COLS-1
        for (let c = curCol + 1; c < COLS; c++) {
          pathSet.add(`${c},${curRow}`);
          straightCells.push({ col: c, row: curRow });
        }

        // Place mirrors
        const mirrors = [];
        for (const spec of mirrorSpecs) {
          const tile = {
            col: spec.col,
            row: spec.row,
            type: 'mirror',
            angle: spec.solutionAngle,
            solutionAngle: spec.solutionAngle,
            flashTimer: 0
          };
          grid[spec.row][spec.col] = tile;
          mirrors.push(tile);
        }

        // Scramble mirrors so the puzzle never starts already solved
        const scrambleCount = Math.min(mirrors.length, Math.max(1, Math.ceil(mirrors.length * 0.6)));
        const mirrorIndices = mirrors.map((_, idx) => idx);
        for (let i = mirrorIndices.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = mirrorIndices[i];
          mirrorIndices[i] = mirrorIndices[j];
          mirrorIndices[j] = tmp;
        }
        for (let i = 0; i < scrambleCount; i++) {
          const m = mirrors[mirrorIndices[i]];
          m.angle = m.solutionAngle === '/' ? '\\' : '/';
        }

        // Place 1-2 Color Prisms on straight (non-mirror) path cells, starting cloudy
        // Prefer cells at or after the first mirror column so the initial beam always reaches mirrors[0] immediately!
        const desiredPrisms = this.stage === 1 ? 1 : 2;
        const afterFirstMirror = straightCells.filter(cell => cell.col >= turnCols[0]);
        const nonEmitter = straightCells.filter(cell => !(cell.col === 0 && cell.row === this.emitterRow));
        const pool = afterFirstMirror.length >= desiredPrisms
          ? afterFirstMirror
          : (nonEmitter.length >= desiredPrisms ? nonEmitter : straightCells);

        // Shuffle pool deterministically
        const shuffledPool = pool.slice();
        for (let i = shuffledPool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = shuffledPool[i];
          shuffledPool[i] = shuffledPool[j];
          shuffledPool[j] = tmp;
        }

        const prisms = [];
        const prismCount = Math.min(desiredPrisms, shuffledPool.length);
        for (let i = 0; i < prismCount; i++) {
          const cell = shuffledPool[i];
          const pal = PRISM_PALETTE[(this.stage + i) % PRISM_PALETTE.length];
          const cloudyChar = this._nextChar();
          const tile = {
            col: cell.col,
            row: cell.row,
            type: 'prism',
            colorName: pal.name,
            beamColor: pal.beamColor,
            bodyColor: pal.body,
            lightColor: pal.light,
            cloudyChar,
            polished: false,
            sparkleTimer: 0
          };
          grid[cell.row][cell.col] = tile;
          prisms.push(tile);
        }

        // Place Rock obstacles strictly on off-path empty cells
        const offPathCells = [];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!pathSet.has(`${c},${r}`)) {
              offPathCells.push({ col: c, row: r });
            }
          }
        }
        for (let i = offPathCells.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = offPathCells[i];
          offPathCells[i] = offPathCells[j];
          offPathCells[j] = tmp;
        }
        const rockCount = Math.min(offPathCells.length, 3 + Math.min(4, this.stage));
        const rocks = [];
        for (let i = 0; i < rockCount; i++) {
          const cell = offPathCells[i];
          const tile = {
            col: cell.col,
            row: cell.row,
            type: 'rock',
            variant: (cell.col + cell.row + this.stage) % 3
          };
          grid[cell.row][cell.col] = tile;
          rocks.push(tile);
        }

        this.grid = grid;
        this.mirrors = mirrors;
        this.prisms = prisms;
        this.rocks = rocks;

        // Place keyboard cursor on the first scrambled mirror for quick playability
        const firstScrambled = mirrors.find(m => m.angle !== m.solutionAngle) || mirrors[0];
        if (firstScrambled) {
          this.cursorCol = firstScrambled.col;
          this.cursorRow = firstScrambled.row;
        } else {
          this.cursorCol = 0;
          this.cursorRow = this.emitterRow;
        }

        this.traceBeam();
      },

      traceBeam() {
        const segments = [];
        let dir = 'right';
        let color = '#38bdf8'; // bright cyan crystal beam
        let col = 0;
        let row = this.emitterRow;

        const startY = getCellCenter(0, this.emitterRow).y;
        let lastX = GRID_X - 20;
        let lastY = startY;

        let hitsReceiver = false;
        let blockedBy = null;
        let blockedTile = null;
        const visited = new Set();

        const pushSeg = (x2, y2, segColor) => {
          if (Math.abs(x2 - lastX) < 0.01 && Math.abs(y2 - lastY) < 0.01) return;
          const prev = segments[segments.length - 1];
          // Merge collinear consecutive segments of the same color
          if (
            prev &&
            prev.color === segColor &&
            ((Math.abs(prev.y1 - prev.y2) < 0.01 && Math.abs(lastY - y2) < 0.01 && Math.abs(prev.y2 - lastY) < 0.01) ||
              (Math.abs(prev.x1 - prev.x2) < 0.01 && Math.abs(lastX - x2) < 0.01 && Math.abs(prev.x2 - lastX) < 0.01))
          ) {
            prev.x2 = x2;
            prev.y2 = y2;
          } else {
            segments.push({ x1: lastX, y1: lastY, x2, y2, color: segColor });
          }
          lastX = x2;
          lastY = y2;
        };

        for (let step = 0; step < 48; step++) {
          // Check grid exit
          if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
            if (col >= COLS && row === this.receiverRow && dir === 'right') {
              const recvY = getCellCenter(COLS - 1, this.receiverRow).y;
              pushSeg(GRID_X + COLS * TILE_W + 20, recvY, color);
              hitsReceiver = true;
            } else {
              // Clamp to cavern border
              const edgeX = clamp(lastX + DIRS[dir].dc * (TILE_W / 2), GRID_X, GRID_X + COLS * TILE_W);
              const edgeY = clamp(lastY + DIRS[dir].dr * (TILE_H / 2), GRID_Y, GRID_Y + ROWS * TILE_H);
              pushSeg(edgeX, edgeY, color);
              blockedBy = 'wall';
            }
            break;
          }

          const stateKey = `${col},${row},${dir}`;
          if (visited.has(stateKey)) {
            blockedBy = 'loop';
            break;
          }
          visited.add(stateKey);

          const tile = this.grid[row][col];
          const center = getCellCenter(col, row);

          if (tile.type === 'rock') {
            const stopX = center.x - DIRS[dir].dc * (TILE_W * 0.42);
            const stopY = center.y - DIRS[dir].dr * (TILE_H * 0.42);
            pushSeg(stopX, stopY, color);
            blockedBy = 'rock';
            blockedTile = tile;
            break;
          }

          if (tile.type === 'prism') {
            pushSeg(center.x, center.y, color);
            if (tile.cloudyChar !== null) {
              blockedBy = 'cloudy';
              blockedTile = tile;
              break;
            }
            color = tile.beamColor;
            col += DIRS[dir].dc;
            row += DIRS[dir].dr;
            continue;
          }

          if (tile.type === 'mirror') {
            pushSeg(center.x, center.y, color);
            dir = reflectDir(dir, tile.angle);
            col += DIRS[dir].dc;
            row += DIRS[dir].dr;
            continue;
          }

          // Empty cell: advance straight through center
          pushSeg(center.x, center.y, color);
          col += DIRS[dir].dc;
          row += DIRS[dir].dr;
        }

        this.beamSegments = segments;
        this.beamEndPoint = { x: lastX, y: lastY, color };
        this.beamHitsReceiver = hitsReceiver;
        this.beamBlockedBy = blockedBy;
        this.beamBlockedTile = blockedTile;

        return {
          segments: this.beamSegments,
          hitsReceiver: this.beamHitsReceiver,
          blockedBy: this.beamBlockedBy,
          blockedTile: this.beamBlockedTile
        };
      },

      _checkWin() {
        if (this.status !== 'playing') return false;
        if (this.beamHitsReceiver && this.getCloudyCrystals().length === 0) {
          this.status = 'won';
          this.winAnimTimer = 1;
          this.score += 150 + this.stage * 50;
          this.hintMessage = { text: '✨ แสงทะลุประตูผลึกแล้ว! เยี่ยมมาก!', timer: 200 };
          const recvCenter = {
            x: GRID_X + COLS * TILE_W + 24,
            y: getCellCenter(COLS - 1, this.receiverRow).y
          };
          this.pushEvent('victory', recvCenter.x, recvCenter.y, {
            text: 'PRISM CLEAR! 💎',
            color: '#facc15'
          });
          return true;
        }
        return false;
      },

      _rotateTileAt(col, row) {
        if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
          return { handled: false, rotated: false };
        }
        const tile = this.grid[row][col];
        const center = getCellCenter(col, row);
        if (tile.type === 'mirror') {
          tile.angle = tile.angle === '/' ? '\\' : '/';
          tile.flashTimer = 14;
          this.moves++;
          this.traceBeam();
          this.pushEvent('rotate', center.x, center.y, {
            color: '#38bdf8',
            angle: tile.angle
          });
          this._checkWin();
          return { handled: true, rotated: true, tile };
        }
        if (tile.type === 'prism' && tile.cloudyChar !== null) {
          this.hintMessage = {
            text: `พิมพ์อักษร "${tile.cloudyChar}" เพื่อขัดผลึก ⌨️`,
            timer: 130
          };
          this.pushEvent('bump', center.x, center.y, {
            text: `⌨️ ${tile.cloudyChar}`,
            color: '#facc15'
          });
          return { handled: true, rotated: false, needsTyping: true, tile };
        }
        return { handled: true, rotated: false, tile };
      },

      setPointer(vx, vy, inBounds = true) {
        const clampedX = clamp(Number(vx) || 0, 0, VIEW_W);
        const clampedY = clamp(Number(vy) || 0, 0, VIEW_H);
        this.pointer.x = clampedX;
        this.pointer.y = clampedY;
        this.pointer.inBounds = Boolean(inBounds);
        this.hoverCell = this.pointer.inBounds ? pixelToCell(clampedX, clampedY) : null;
      },

      handleMouseAction(button, vx, vy, opts = {}) {
        if (this.status !== 'playing') {
          return { handled: false, reason: 'not_playing' };
        }

        let effectiveButton = button;
        if (button === 0 && opts && opts.shiftKey) {
          effectiveButton = 2;
        }
        if (effectiveButton !== 0 && effectiveButton !== 2) {
          return { handled: false, reason: 'unsupported_button' };
        }

        this.setPointer(vx, vy, true);
        const cell = pixelToCell(this.pointer.x, this.pointer.y);
        if (!cell) {
          return { handled: false, reason: 'out_of_grid' };
        }

        this.cursorCol = cell.col;
        this.cursorRow = cell.row;
        const result = this._rotateTileAt(cell.col, cell.row);
        return { ...result, button: effectiveButton };
      },

      handleKeyAction(key) {
        if (this.status !== 'playing') {
          return { handled: false, reason: 'not_playing' };
        }

        if (key === 'ArrowLeft') {
          this.cursorCol = Math.max(0, this.cursorCol - 1);
          const c = getCellCenter(this.cursorCol, this.cursorRow);
          this.pushEvent('queue', c.x, c.y, { color: '#94a3b8' });
          return { handled: true, moved: true, col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowRight') {
          this.cursorCol = Math.min(COLS - 1, this.cursorCol + 1);
          const c = getCellCenter(this.cursorCol, this.cursorRow);
          this.pushEvent('queue', c.x, c.y, { color: '#94a3b8' });
          return { handled: true, moved: true, col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowUp') {
          this.cursorRow = Math.max(0, this.cursorRow - 1);
          const c = getCellCenter(this.cursorCol, this.cursorRow);
          this.pushEvent('queue', c.x, c.y, { color: '#94a3b8' });
          return { handled: true, moved: true, col: this.cursorCol, row: this.cursorRow };
        }
        if (key === 'ArrowDown') {
          this.cursorRow = Math.min(ROWS - 1, this.cursorRow + 1);
          const c = getCellCenter(this.cursorCol, this.cursorRow);
          this.pushEvent('queue', c.x, c.y, { color: '#94a3b8' });
          return { handled: true, moved: true, col: this.cursorCol, row: this.cursorRow };
        }
        if (key === ' ' || key === 'Space' || key === 'Spacebar' || key === 'Enter') {
          return this._rotateTileAt(this.cursorCol, this.cursorRow);
        }
        return { handled: false };
      },

      castSpell(char) {
        if (this.status !== 'playing' || !char) {
          return { hit: false };
        }

        const cloudy = this.getCloudyCrystals();
        if (cloudy.length === 0) {
          return { hit: false };
        }

        // Prefer the cloudy crystal currently blocking the beam if it matches
        let target = null;
        if (
          this.beamBlockedBy === 'cloudy' &&
          this.beamBlockedTile &&
          charsMatch(this.beamBlockedTile.cloudyChar, char)
        ) {
          target = this.beamBlockedTile;
        } else {
          target = cloudy.find(p => charsMatch(p.cloudyChar, char)) || null;
        }

        if (!target) {
          return { hit: false };
        }

        const matchedChar = target.cloudyChar;
        target.cloudyChar = null;
        target.polished = true;
        target.sparkleTimer = 28;
        this.score += 50;
        this.hintMessage = { text: '✨ ขัดผลึกใสวิ้งแล้ว! แสงทะลุผ่านได้!', timer: 110 };

        const center = getCellCenter(target.col, target.row);
        this.pushEvent('unlock', center.x, center.y, {
          text: `✨ ${matchedChar}`,
          color: target.beamColor
        });

        this.traceBeam();
        this._checkWin();

        return { hit: true, tile: target, char: matchedChar };
      },

      update(keysHeld, dt = 16.667) {
        const step = Math.max(0.2, Math.min(2.5, (Number(dt) || 16.667) / 16.667));
        this.animTime += step * 0.05;

        if (this.hintMessage.timer > 0) {
          this.hintMessage.timer = Math.max(0, this.hintMessage.timer - step);
        }

        for (const m of this.mirrors) {
          if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - step);
        }
        for (const p of this.prisms) {
          if (p.sparkleTimer > 0) p.sparkleTimer = Math.max(0, p.sparkleTimer - step);
        }
        if (this.status === 'won') {
          this.winAnimTimer += step;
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
        this._variantSeed++;
        this.buildStage();
      }
    };

    game.buildStage();
    return game;
  }

  // ==================== 16-BIT SIDE-VIEW CRYSTAL CAVERN RENDERER ====================
  // Strictly ZERO createRadialGradient, ZERO roundRect, ZERO ellipse for headless safety & 60 FPS!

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

  function drawCavernBackground(ctx, game) {
    // 16-bit layered horizontal sky/cavern bands
    ctx.fillStyle = '#090d1f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = '#0e1530';
    ctx.fillRect(0, 44, VIEW_W, 96);
    ctx.fillStyle = '#131d3f';
    ctx.fillRect(0, 140, VIEW_W, 100);
    ctx.fillStyle = '#18244d';
    ctx.fillRect(0, 240, VIEW_W, 90);

    // Side stone walls (left emitter wall & right receiver wall)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 42, GRID_X - 8, 288);
    ctx.fillRect(GRID_X + COLS * TILE_W + 8, 42, VIEW_W - (GRID_X + COLS * TILE_W + 8), 288);

    // Stone brick lines on side walls
    ctx.fillStyle = '#0f172a';
    for (let y = 52; y < 326; y += 22) {
      ctx.fillRect(0, y, GRID_X - 8, 2);
      ctx.fillRect(GRID_X + COLS * TILE_W + 8, y, 80, 2);
    }
    // Inner bevel highlights on cavern walls
    ctx.fillStyle = '#334155';
    ctx.fillRect(GRID_X - 10, 42, 3, 288);
    ctx.fillRect(GRID_X + COLS * TILE_W + 8, 42, 3, 288);

    // Ceiling pixel stalactites (y = 42..58)
    for (let x = GRID_X; x < GRID_X + COLS * TILE_W; x += 28) {
      const h = 8 + ((x * 7) % 9);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, 42, 18, Math.floor(h * 0.6));
      ctx.fillRect(x + 4, 42 + Math.floor(h * 0.6), 10, Math.floor(h * 0.4));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 8, 42 + h - 2, 2, 2);
    }

    // Glowing cavern floor ledges (y = 308..330)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(GRID_X - 8, 308, COLS * TILE_W + 16, 22);
    ctx.fillStyle = '#334155';
    ctx.fillRect(GRID_X - 8, 308, COLS * TILE_W + 16, 3);
    for (let x = GRID_X + 12; x < GRID_X + COLS * TILE_W - 12; x += 48) {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(x, 314, 6, 4);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(x + 22, 317, 5, 4);
    }

    // Subtle twinkling background crystal glints
    const pulse = Math.sin(game.animTime * 2.2);
    ctx.fillStyle = pulse > 0 ? '#7dd3fc' : '#38bdf8';
    const glints = [
      [110, 82], [235, 118], [405, 76], [512, 148], [168, 265], [462, 272]
    ];
    for (let i = 0; i < glints.length; i++) {
      const [gx, gy] = glints[i];
      const s = ((i + Math.floor(game.animTime)) % 3 === 0) ? 3 : 2;
      ctx.fillRect(gx, gy, s, s);
    }
  }

  function drawEmitterAndReceiver(ctx, game) {
    // 1. Left Wall Light Emitter
    const emY = getCellCenter(0, game.emitterRow).y;
    drawPixelBox(ctx, 18, emY - 22, 46, 44, '#1e293b', '#64748b', '#475569');
    // Glowing lens nozzle
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(54, emY - 12, 14, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(58, emY - 8, 10, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(62, emY - 4, 6, 8);
    // Emitter crystal emblem
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(28, emY - 8, 16, 16);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(32, emY - 4, 8, 8);

    // 2. Right Wall Crystal Door Receiver
    const rx = GRID_X + COLS * TILE_W + 10;
    const rcY = getCellCenter(COLS - 1, game.receiverRow).y;
    const lit = game.beamHitsReceiver || game.status === 'won';

    // Ornate stone doorframe
    drawPixelBox(
      ctx,
      rx,
      rcY - 26,
      46,
      52,
      lit ? '#3b0764' : '#1e1b4b',
      lit ? '#facc15' : '#6366f1',
      lit ? '#fef08a' : '#818cf8'
    );

    // Inner crystal door gem
    ctx.fillStyle = lit ? '#facc15' : '#4338ca';
    ctx.fillRect(rx + 8, rcY - 16, 30, 32);
    ctx.fillStyle = lit ? '#fef08a' : '#818cf8';
    ctx.fillRect(rx + 14, rcY - 10, 18, 20);
    ctx.fillStyle = lit ? '#ffffff' : '#c7d2fe';
    ctx.fillRect(rx + 19, rcY - 5, 8, 10);

    // Receiver socket on left edge of door
    ctx.fillStyle = lit ? '#fde047' : '#38bdf8';
    ctx.fillRect(rx - 4, rcY - 7, 6, 14);
  }

  function drawGridAndTiles(ctx, game) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = GRID_X + c * TILE_W;
        const y = GRID_Y + r * TILE_H;
        const tile = game.grid[r][c];

        // Recessed cavern grid cell
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(15, 23, 42, 0.55)' : 'rgba(30, 41, 59, 0.42)';
        ctx.fillRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);

        const cx = x + TILE_W / 2;
        const cy = y + TILE_H / 2;

        if (tile.type === 'rock') {
          // 16-bit chiseled cavern boulder
          drawPixelBox(ctx, x + 8, y + 8, TILE_W - 16, TILE_H - 16, '#334155', '#0f172a', '#64748b');
          ctx.fillStyle = '#475569';
          ctx.fillRect(x + 14, y + 14, TILE_W - 28, TILE_H - 28);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x + 16, y + TILE_H - 20, TILE_W - 30, 6);
          // Small amethyst crystal embedded in rock
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(cx - 5, cy - 5, 6, 6);
          ctx.fillStyle = '#e9d5ff';
          ctx.fillRect(cx - 4, cy - 4, 2, 2);
        } else if (tile.type === 'mirror') {
          // Pedestal base
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(cx - 12, cy + 16, 24, 6);
          ctx.fillStyle = '#475569';
          ctx.fillRect(cx - 8, cy + 12, 16, 4);

          const isFlash = tile.flashTimer > 0;
          const dx = 18;
          const dy = tile.angle === '/' ? -18 : 18;

          // Mirror metal backing
          ctx.save();
          ctx.lineCap = 'square';
          ctx.strokeStyle = isFlash ? '#facc15' : '#94a3b8';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(cx - dx, cy - dy);
          ctx.lineTo(cx + dx, cy + dy);
          ctx.stroke();

          // Reflective crystal surface
          ctx.strokeStyle = isFlash ? '#fef08a' : '#38bdf8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(cx - dx, cy - dy);
          ctx.lineTo(cx + dx, cy + dy);
          ctx.stroke();

          // Specular white sheen
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - dx + 4, cy - dy + (dy > 0 ? 4 : -4));
          ctx.lineTo(cx + dx - 4, cy + dy - (dy > 0 ? 4 : -4));
          ctx.stroke();
          ctx.restore();

          // Center pivot gem
          ctx.fillStyle = isFlash ? '#facc15' : '#e0f2fe';
          ctx.fillRect(cx - 3, cy - 3, 6, 6);
        } else if (tile.type === 'prism') {
          const isCloudy = tile.cloudyChar !== null;
          // Faceted diamond crystal
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx, cy - 20);
          ctx.lineTo(cx + 18, cy);
          ctx.lineTo(cx, cy + 20);
          ctx.lineTo(cx - 18, cy);
          ctx.closePath();
          ctx.fillStyle = isCloudy ? '#64748b' : tile.bodyColor;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = isCloudy ? '#cbd5e1' : tile.lightColor;
          ctx.stroke();

          // Inner facet
          ctx.beginPath();
          ctx.moveTo(cx, cy - 11);
          ctx.lineTo(cx + 10, cy);
          ctx.lineTo(cx, cy + 11);
          ctx.lineTo(cx - 10, cy);
          ctx.closePath();
          ctx.fillStyle = isCloudy ? '#94a3b8' : tile.lightColor;
          ctx.fill();
          ctx.restore();

          if (isCloudy) {
            // Golden SNES typing badge showing required lessonChar
            const badgeW = 28;
            const badgeH = 24;
            const bx = cx - badgeW / 2;
            const by = cy - badgeH / 2;
            drawPixelBox(ctx, bx, by, badgeW, badgeH, '#422006', '#facc15', '#fef08a');
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 15px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tile.cloudyChar, cx, cy + 1);
          } else if (tile.sparkleTimer > 0) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(cx - 14, cy - 14, 4, 4);
            ctx.fillRect(cx + 10, cy - 12, 4, 4);
            ctx.fillRect(cx - 12, cy + 10, 4, 4);
          }
        }

        // Hover highlight (mouse)
        if (game.hoverCell && game.hoverCell.col === c && game.hoverCell.row === r) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 3, y + 3, TILE_W - 6, TILE_H - 6);
        }

        // Keyboard cursor brackets
        if (game.cursorCol === c && game.cursorRow === r && game.status === 'playing') {
          ctx.fillStyle = '#facc15';
          const b = 10;
          const t = 3;
          // Top-left
          ctx.fillRect(x + 3, y + 3, b, t);
          ctx.fillRect(x + 3, y + 3, t, b);
          // Top-right
          ctx.fillRect(x + TILE_W - 3 - b, y + 3, b, t);
          ctx.fillRect(x + TILE_W - 3 - t, y + 3, t, b);
          // Bottom-left
          ctx.fillRect(x + 3, y + TILE_H - 3 - t, b, t);
          ctx.fillRect(x + 3, y + TILE_H - 3 - b, t, b);
          // Bottom-right
          ctx.fillRect(x + TILE_W - 3 - b, y + TILE_H - 3 - t, b, t);
          ctx.fillRect(x + TILE_W - 3 - t, y + TILE_H - 3 - b, t, b);
        }
      }
    }
  }

  function drawLaserBeam(ctx, game) {
    if (!Array.isArray(game.beamSegments) || game.beamSegments.length === 0) return;

    const rainbowColors = ['#38bdf8', '#f472b6', '#facc15', '#34d399', '#c084fc'];
    const rainbowColor = rainbowColors[Math.floor(game.animTime * 4) % rainbowColors.length];

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    for (const seg of game.beamSegments) {
      const segColor = game.status === 'won' ? rainbowColor : seg.color;

      // Outer glow layer (crisp stroke, ZERO createRadialGradient)
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = segColor;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Mid glow layer
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = segColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Bright white laser core
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }

    // Impact pixel spark at beam endpoint
    if (game.beamEndPoint) {
      const ep = game.beamEndPoint;
      ctx.globalAlpha = 1;
      ctx.fillStyle = game.status === 'won' ? '#facc15' : ep.color;
      ctx.fillRect(ep.x - 5, ep.y - 5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ep.x - 2, ep.y - 2, 4, 4);
    }

    ctx.restore();
  }

  function drawHudAndGuides(ctx, game) {
    // Top SNES HUD bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW_W, 42);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 40, VIEW_W, 2);

    // Stage pill
    drawPixelBox(ctx, 10, 7, 88, 26, '#1e293b', '#38bdf8', null);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`💎 ด่าน ${game.stage}`, 18, 20);

    // Score pill
    drawPixelBox(ctx, 106, 7, 118, 26, '#1e293b', '#facc15', null);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`⭐ ${game.score}`, 116, 20);

    // Cloudy crystals counter
    const cloudyLeft = game.getCloudyCrystals().length;
    drawPixelBox(
      ctx,
      232,
      7,
      138,
      26,
      cloudyLeft === 0 ? '#064e3b' : '#312e81',
      cloudyLeft === 0 ? '#34d399' : '#a855f7',
      null
    );
    ctx.fillStyle = cloudyLeft === 0 ? '#a7f3d0' : '#e9d5ff';
    ctx.fillText(cloudyLeft === 0 ? '✨ ผลึกใสครบแล้ว' : `🔮 ผลึกขุ่น: ${cloudyLeft}`, 242, 20);

    // Hint message on right side of top bar
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(game.hintMessage.text, VIEW_W - 12, 20);
    }

    // Bottom SNES Guide Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 330, VIEW_W, 30);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 330, VIEW_W, 2);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🖱️ซ้าย/ขวา หมุนกระจก | ⌨️ พิมพ์อักษรขัดผลึก | ⬅️⬆️⬇️➡️ เลือกช่อง', VIEW_W / 2, 346);

    // Victory overlay banner
    if (game.status === 'won') {
      drawPixelBox(ctx, 130, 126, 380, 96, 'rgba(15, 23, 42, 0.92)', '#facc15', '#fef08a');
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💎 ผ่านด่านถ้ำผลึกสะท้อนแสง!', VIEW_W / 2, 158);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('กด Space / Enter เพื่อไปด่านถัดไป', VIEW_W / 2, 192);
    }
  }

  function render(ctx, view, game, dt = 16.667) {
    if (!ctx || !game) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    drawCavernBackground(ctx, game);
    drawGridAndTiles(ctx, game);
    drawEmitterAndReceiver(ctx, game);
    drawLaserBeam(ctx, game);
    drawHudAndGuides(ctx, game);

    if (view && typeof view.renderEffects === 'function') {
      view.renderEffects(dt);
    }

    ctx.restore();
  }

  return {
    createGame,
    render
  };
});
