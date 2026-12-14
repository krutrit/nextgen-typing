// src/arcade/puzzle_codebot.js - 16-bit Side-View Mini-Coding Platformer Puzzle
// Powers "🤖 หุ่นยนต์น้อยผจญภัย (Code-Bot Steps)" (codebot_steps) in NextGen Typing Arcade.
// Pure JS UMD module with zero DOM dependencies and safe headless canvas rendering.

(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.ArcadePuzzleCodeBot = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const VIEW_W = 640;
  const VIEW_H = 360;
  const COLS = 8;
  const COL_W = 72;
  const TRACK_X = 32;
  const LEVEL_0_Y = 212;
  const LEVEL_1_Y = 162;
  const MAX_PROGRAM = 12;
  const DEFAULT_CHARS = ['ก', 'ด', 'า', 'ส'];

  const PALETTE_Y = 302;
  const PALETTE_H = 44;
  const PALETTE_W = 142;
  const PALETTE_GAP = 12;
  const PALETTE_START_X = 18;

  const SLOT_Y = 256;
  const SLOT_H = 36;
  const SLOT_W = 45;
  const SLOT_GAP = 3;
  const SLOT_START_X = 56;

  // Curated, 100% solvable 8-column factory track layouts
  const STAGE_LAYOUTS = [
    {
      id: 'lab_intro',
      name: 'ห้องทดลองพื้นฐาน',
      tiles: ['floor', 'floor', 'pit', 'floor', 'gate', 'floor', 'floor', 'goal']
    },
    {
      id: 'spring_workshop',
      name: 'แท่นสปริงและชั้นลอย',
      tiles: ['floor', 'ledge', 'ledge', 'spring', 'pit', 'floor', 'gate', 'goal']
    },
    {
      id: 'double_hop',
      name: 'สะพานวงจรสองช่วง',
      tiles: ['floor', 'pit', 'floor', 'ledge', 'gate', 'pit', 'floor', 'goal']
    },
    {
      id: 'high_catwalk',
      name: 'ทางเดินลอยฟ้า',
      tiles: ['floor', 'spring', 'pit', 'ledge', 'ledge', 'floor', 'gate', 'goal']
    },
    {
      id: 'dual_gates',
      name: 'ประตูรหัสคู่',
      tiles: ['floor', 'gate', 'pit', 'floor', 'ledge', 'gate', 'floor', 'goal']
    },
    {
      id: 'turbo_factory',
      name: 'สายพานเทอร์โบ',
      tiles: ['floor', 'ledge', 'gate', 'floor', 'spring', 'pit', 'floor', 'goal']
    }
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

  function charsMatch(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (isAsciiLetter(a) && isAsciiLetter(b)) {
      return a.toLowerCase() === b.toLowerCase();
    }
    return false;
  }

  function colCenterX(col) {
    return TRACK_X + col * COL_W + COL_W / 2;
  }

  function surfaceY(height) {
    return height >= 1 ? LEVEL_1_Y : LEVEL_0_Y;
  }

  function buildPaletteButtons(lessonChars) {
    const uniqueChars = [];
    for (const c of lessonChars) {
      if (!uniqueChars.some(u => charsMatch(u, c))) {
        uniqueChars.push(c);
      }
    }
    const defs = [
      { id: 'walk', icon: '➡️', label: 'เดิน', color: '#0284c7', border: '#38bdf8', shortcut: uniqueChars[0] || null },
      { id: 'jump', icon: '⬆️', label: 'กระโดด', color: '#15803d', border: '#4ade80', shortcut: uniqueChars[1] || null },
      { id: 'repeat', icon: '🔁', label: 'ซ้ำ x2', color: '#7e22ce', border: '#c084fc', shortcut: uniqueChars[2] || null },
      { id: 'run', icon: '▶', label: 'รันโปรแกรม', color: '#c2410c', border: '#fb923c', shortcut: uniqueChars[3] || null }
    ];
    return defs.map((def, idx) => ({
      ...def,
      x: PALETTE_START_X + idx * (PALETTE_W + PALETTE_GAP),
      y: PALETTE_Y,
      w: PALETTE_W,
      h: PALETTE_H
    }));
  }

  function getSlotRect(index) {
    return {
      x: SLOT_START_X + index * (SLOT_W + SLOT_GAP),
      y: SLOT_Y,
      w: SLOT_W,
      h: SLOT_H
    };
  }

  function expandProgram(program) {
    const expanded = [];
    for (let i = 0; i < program.length; i++) {
      const cmd = program[i];
      if (cmd === 'walk' || cmd === 'jump') {
        expanded.push({ cmd, sourceIndex: i, isRepeat: false });
      } else if (cmd === 'repeat') {
        let prevCmd = null;
        for (let j = i - 1; j >= 0; j--) {
          if (program[j] === 'walk' || program[j] === 'jump') {
            prevCmd = program[j];
            break;
          }
        }
        if (prevCmd) {
          expanded.push({ cmd: prevCmd, sourceIndex: i, isRepeat: true });
        } else {
          expanded.push({ cmd: 'invalid_repeat', sourceIndex: i, isRepeat: true });
        }
      }
    }
    return expanded;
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
    const events = [];

    const game = {
      mode: 'puzzle_16bit',
      gameKey: 'codebot_steps',
      width: VIEW_W,
      height: VIEW_H,
      cols: COLS,
      startCol: 0,
      goalCol: COLS - 1,
      stage: startStage,
      layoutId: '',
      layoutName: '',
      status: 'playing', // 'playing' | 'won' | 'lost'
      hearts: 3,
      maxHearts: 3,
      score: 0,
      lessonChars: sanitizedChars,
      pointer: { x: 320, y: 180, inBounds: false },
      hintMessage: { text: '', timer: 0 },
      paletteButtons: buildPaletteButtons(sanitizedChars),
      program: [],
      maxProgram: MAX_PROGRAM,
      tiles: [],
      gates: [],
      execState: 'idle', // 'idle' | 'running' | 'paused_at_gate' | 'bug_pause'
      activeStepIndex: -1,
      failedStepIndex: -1,
      pausedGate: null,
      bugTimer: 0,
      animTime: 0,
      hoveredButton: null,
      hoveredSlot: -1,
      bot: {
        col: 0,
        height: 0,
        x: colCenterX(0),
        y: surfaceY(0),
        face: 'idle', // 'idle' | 'run' | 'jump' | 'gate' | 'confused' | 'happy'
        bob: 0,
        wheelPhase: 0
      },
      _plan: [],
      _planCursor: 0,
      _move: null,
      _pendingBounce: false
    };

    function emit(type, extra = {}) {
      events.push({
        type,
        x: typeof extra.x === 'number' ? extra.x : Math.round(game.bot.x),
        y: typeof extra.y === 'number' ? extra.y : Math.round(game.bot.y - 24),
        color: extra.color,
        text: extra.text
      });
    }

    function setHint(text, frames = 150) {
      game.hintMessage = { text, timer: frames };
    }

    function placeBotAtStart(keepFailedIndex = false) {
      const startTile = game.tiles[game.startCol] || { height: 0 };
      game.bot.col = game.startCol;
      game.bot.height = startTile.height || 0;
      game.bot.x = colCenterX(game.startCol);
      game.bot.y = surfaceY(game.bot.height);
      game.bot.face = 'idle';
      game.execState = 'idle';
      game.activeStepIndex = -1;
      game.pausedGate = null;
      game._plan = [];
      game._planCursor = 0;
      game._move = null;
      game._pendingBounce = false;
      game.bugTimer = 0;
      if (!keepFailedIndex) {
        game.failedStepIndex = -1;
      }
    }

    function loadLayout(layoutIndex) {
      const idx = ((layoutIndex % STAGE_LAYOUTS.length) + STAGE_LAYOUTS.length) % STAGE_LAYOUTS.length;
      const layout = STAGE_LAYOUTS[idx];
      game.layoutId = layout.id;
      game.layoutName = layout.name;
      game.gates = [];

      let gateCounter = 0;
      game.tiles = layout.tiles.map((t, col) => {
        const height = t === 'ledge' ? 1 : 0;
        const tile = { col, type: t, height, gate: null, springAnim: 0 };
        if (t === 'gate') {
          const ch = game.lessonChars[(game.stage - 1 + gateCounter) % game.lessonChars.length];
          const gate = { col, char: ch, locked: true, height, unlockFlash: 0 };
          tile.gate = gate;
          game.gates.push(gate);
          gateCounter++;
        }
        return tile;
      });

      game.status = 'playing';
      game.hearts = game.maxHearts;
      game.program = [];
      placeBotAtStart(false);
      setHint('วางคำสั่ง ➡️ ⬆️ 🔁 แล้วกด ▶ รันพาหุ่นยนต์ไปแท่นชาร์จ!', 180);
    }

    function triggerBug(sourceIndex, message) {
      game.execState = 'bug_pause';
      game.failedStepIndex = sourceIndex;
      game.activeStepIndex = sourceIndex;
      game.bot.face = 'confused';
      game.bugTimer = 45;
      game._move = null;
      game._pendingBounce = false;
      setHint(message, 180);
      emit('bump', { color: '#f87171', text: '(?_?) ' + message });
    }

    function triggerWin() {
      game.status = 'won';
      game.execState = 'idle';
      game.activeStepIndex = -1;
      game.failedStepIndex = -1;
      game.pausedGate = null;
      game._move = null;
      game._pendingBounce = false;
      game.bot.col = game.goalCol;
      game.bot.height = 0;
      game.bot.x = colCenterX(game.goalCol);
      game.bot.y = surfaceY(0);
      game.bot.face = 'happy';
      const efficiencyBonus = Math.max(0, (game.maxProgram - game.program.length) * 10);
      game.score += 100 + efficiencyBonus;
      setHint('⚡ ชาร์จพลังเต็ม 100%! ผ่านด่านสำเร็จ!', 220);
      emit('win', { x: colCenterX(game.goalCol), y: surfaceY(0) - 28, color: '#4ade80', text: '⚡ ชาร์จพลังสำเร็จ!' });
      emit('victory', { x: colCenterX(game.goalCol), y: surfaceY(0) - 28 });
    }

    function startMove(targetCol, targetHeight, arcH, duration, outcome, sourceIndex, failMsg) {
      game._move = {
        fromX: game.bot.x,
        fromY: game.bot.y,
        toX: colCenterX(targetCol),
        toY: surfaceY(targetHeight),
        targetCol,
        targetHeight,
        arcH,
        progress: 0,
        duration,
        outcome, // 'ok' | 'pit_fail' | 'wall_fail'
        sourceIndex,
        failMsg: failMsg || ''
      };
      if (arcH > 6) {
        game.bot.face = 'jump';
      } else {
        game.bot.face = 'run';
      }
    }

    function beginCurrentStep() {
      if (game.status !== 'playing' || game.execState !== 'running') return;

      if (game._pendingBounce) {
        game._pendingBounce = false;
        const bounceTarget = Math.min(game.cols - 1, game.bot.col + 2);
        const destTile = game.tiles[bounceTarget];
        const springTile = game.tiles[game.bot.col];
        if (springTile) springTile.springAnim = 18;
        emit('queue', { color: '#facc15', text: '🌀 เด้งสปริง!' });
        if (!destTile || destTile.type === 'pit') {
          startMove(bounceTarget, 0, 56, 22, 'pit_fail', game.activeStepIndex, 'อุ๊ย! สปริงดีดตกหลุม');
        } else {
          startMove(bounceTarget, destTile.height, 58, 24, 'ok', game.activeStepIndex, '');
        }
        return;
      }

      if (game._planCursor >= game._plan.length) {
        if (game.bot.col === game.goalCol) {
          triggerWin();
        } else {
          const lastIdx = Math.max(0, game.program.length - 1);
          triggerBug(lastIdx, 'ยังไม่ถึงแท่นชาร์จ เพิ่มคำสั่งอีกนิดนะ!');
        }
        return;
      }

      const step = game._plan[game._planCursor];
      game.activeStepIndex = step.sourceIndex;

      if (step.cmd === 'invalid_repeat') {
        triggerBug(step.sourceIndex, 'วาง ➡️ หรือ ⬆️ ก่อนวาง 🔁 ซ้ำ x2 นะ!');
        return;
      }

      const curCol = game.bot.col;
      const curH = game.bot.height;

      if (step.cmd === 'walk') {
        const nextCol = curCol + 1;
        if (nextCol >= game.cols) {
          triggerBug(step.sourceIndex, 'สุดทางแล้ว! ลองลบคำสั่งเดินที่เกินออกนะ');
          return;
        }
        const nextTile = game.tiles[nextCol];
        if (nextTile.type === 'gate' && nextTile.gate && nextTile.gate.locked) {
          game.execState = 'paused_at_gate';
          game.pausedGate = nextTile.gate;
          game.bot.face = 'gate';
          setHint(`🔒 พิมพ์ '${nextTile.gate.char}' เพื่อปลดล็อกประตู!`, 240);
          emit('bump', { x: colCenterX(nextCol), y: surfaceY(nextTile.height) - 34, color: '#fde047', text: `🔒 พิมพ์ '${nextTile.gate.char}'` });
          return;
        }
        if (nextTile.type === 'pit') {
          startMove(nextCol, 0, 0, 16, 'pit_fail', step.sourceIndex, 'อุ๊ย! ตกหลุม ลองใช้ ⬆️ กระโดดข้ามดูนะ');
          return;
        }
        if (nextTile.height > curH) {
          // Small bump animation toward ledge wall
          game._move = {
            fromX: game.bot.x,
            fromY: game.bot.y,
            toX: game.bot.x + 22,
            toY: game.bot.y,
            targetCol: curCol,
            targetHeight: curH,
            arcH: 0,
            progress: 0,
            duration: 12,
            outcome: 'wall_fail',
            sourceIndex: step.sourceIndex,
            failMsg: 'ชนแท่นสูง! ลองใช้ ⬆️ กระโดดขึ้นไปนะ'
          };
          game.bot.face = 'run';
          return;
        }
        startMove(nextCol, nextTile.height, nextTile.height < curH ? 12 : 2, 18, 'ok', step.sourceIndex, '');
        return;
      }

      if (step.cmd === 'jump') {
        const col1 = curCol + 1;
        if (col1 >= game.cols) {
          triggerBug(step.sourceIndex, 'สุดทางแล้ว! ลองลดคำสั่งกระโดดลงนะ');
          return;
        }
        const t1 = game.tiles[col1];
        if (t1.type === 'gate' && t1.gate && t1.gate.locked) {
          game.execState = 'paused_at_gate';
          game.pausedGate = t1.gate;
          game.bot.face = 'gate';
          setHint(`🔒 พิมพ์ '${t1.gate.char}' เพื่อปลดล็อกประตู!`, 240);
          emit('bump', { x: colCenterX(col1), y: surfaceY(t1.height) - 34, color: '#fde047', text: `🔒 พิมพ์ '${t1.gate.char}'` });
          return;
        }
        if (t1.type === 'pit') {
          const col2 = curCol + 2;
          if (col2 >= game.cols || game.tiles[col2].type === 'pit') {
            startMove(col1, 0, 32, 18, 'pit_fail', step.sourceIndex, 'อุ๊ย! หลุมกว้างเกินกระโดด');
            return;
          }
          const t2 = game.tiles[col2];
          if (t2.type === 'gate' && t2.gate && t2.gate.locked) {
            game.execState = 'paused_at_gate';
            game.pausedGate = t2.gate;
            game.bot.face = 'gate';
            setHint(`🔒 พิมพ์ '${t2.gate.char}' เพื่อปลดล็อกประตู!`, 240);
            emit('bump', { x: colCenterX(col2), y: surfaceY(t2.height) - 34, color: '#fde047', text: `🔒 พิมพ์ '${t2.gate.char}'` });
            return;
          }
          startMove(col2, t2.height, 44, 24, 'ok', step.sourceIndex, '');
          return;
        }
        // Normal hop onto col1 (climbs up ledges!)
        startMove(col1, t1.height, 36, 20, 'ok', step.sourceIndex, '');
      }
    }

    function appendCommand(cmd) {
      if (game.status !== 'playing') return false;
      if (game.execState === 'running') return false;
      if (game.execState === 'bug_pause' || game.execState === 'paused_at_gate') {
        placeBotAtStart(false);
      }
      if (game.program.length >= game.maxProgram) {
        setHint(`คิวเต็มแล้ว (${game.maxProgram} บล็อก) คลิกขวาเพื่อลบบล็อกได้นะ`, 140);
        emit('bump');
        return false;
      }
      game.program.push(cmd);
      game.failedStepIndex = -1;
      emit('queue', { color: '#38bdf8' });
      return true;
    }

    function removeCommandAt(index) {
      if (game.status !== 'playing') return false;
      if (game.execState !== 'idle') {
        placeBotAtStart(false);
      }
      if (game.program.length === 0) return false;
      if (typeof index === 'number' && index >= 0 && index < game.program.length) {
        game.program.splice(index, 1);
      } else {
        game.program.pop();
      }
      game.failedStepIndex = -1;
      emit('undo', { color: '#fbbf24' });
      return true;
    }

    function runProgram() {
      if (game.status !== 'playing') return false;
      if (game.execState === 'running') return false;
      if (game.execState === 'paused_at_gate' && game.pausedGate) {
        setHint(`🔒 พิมพ์ '${game.pausedGate.char}' บนคีย์บอร์ดเพื่อปลดล็อกประตู!`, 180);
        emit('bump');
        return false;
      }
      if (game.program.length === 0) {
        setHint('วางบล็อกคำสั่งก่อนกด ▶ รันนะ!', 140);
        emit('bump');
        return false;
      }
      placeBotAtStart(false);
      game._plan = expandProgram(game.program);
      game._planCursor = 0;
      game.execState = 'running';
      emit('step', { color: '#fb923c' });
      beginCurrentStep();
      return true;
    }

    game.getSlotRect = getSlotRect;

    game.setPointer = function (vx, vy, inBounds) {
      game.pointer.x = clamp(Number(vx) || 0, 0, VIEW_W);
      game.pointer.y = clamp(Number(vy) || 0, 0, VIEW_H);
      game.pointer.inBounds = Boolean(inBounds);

      game.hoveredButton = null;
      game.hoveredSlot = -1;
      if (!game.pointer.inBounds) return;

      for (const btn of game.paletteButtons) {
        if (game.pointer.x >= btn.x && game.pointer.x <= btn.x + btn.w &&
            game.pointer.y >= btn.y && game.pointer.y <= btn.y + btn.h) {
          game.hoveredButton = btn.id;
          break;
        }
      }
      for (let i = 0; i < game.program.length; i++) {
        const r = getSlotRect(i);
        if (game.pointer.x >= r.x && game.pointer.x <= r.x + r.w &&
            game.pointer.y >= r.y && game.pointer.y <= r.y + r.h) {
          game.hoveredSlot = i;
          break;
        }
      }
    };

    game.handleMouseAction = function (button, vx, vy, opts = {}) {
      if (game.status !== 'playing') return { handled: false };
      if (button === 1) return { handled: false };
      const px = clamp(Number(vx) || 0, 0, VIEW_W);
      const py = clamp(Number(vy) || 0, 0, VIEW_H);
      game.setPointer(px, py, true);

      const isRight = button === 2 || (button === 0 && Boolean(opts && opts.shiftKey));
      if (isRight) {
        // Check if right-clicked a specific program slot
        for (let i = 0; i < game.program.length; i++) {
          const r = getSlotRect(i);
          if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
            removeCommandAt(i);
            return { handled: true, action: 'remove_slot', index: i };
          }
        }
        const removed = removeCommandAt(-1);
        return { handled: removed, action: 'remove_last' };
      }

      if (button === 0) {
        for (const btn of game.paletteButtons) {
          if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
            if (btn.id === 'run') {
              const started = runProgram();
              return { handled: started, action: 'run' };
            }
            const added = appendCommand(btn.id);
            return { handled: added, action: 'append', command: btn.id };
          }
        }
        // Clicking a locked gate displays a friendly keyboard hint
        for (const gate of game.gates) {
          if (!gate.locked) continue;
          const gx = TRACK_X + gate.col * COL_W;
          const gy = surfaceY(gate.height) - 64;
          if (px >= gx && px <= gx + COL_W && py >= gy && py <= gy + 64) {
            setHint(`🔒 พิมพ์ '${gate.char}' บนคีย์บอร์ดเมื่อหุ่นยนต์ถึงประตู!`, 160);
            emit('bump', { x: colCenterX(gate.col), y: gy + 16 });
            return { handled: true, action: 'gate_hint' };
          }
        }
      }
      return { handled: false };
    };

    game.handleKeyAction = function (key) {
      if (game.status !== 'playing') return { handled: false };
      if (key === 'ArrowRight') {
        const added = appendCommand('walk');
        return { handled: added, action: 'append', command: 'walk' };
      }
      if (key === 'ArrowUp') {
        const added = appendCommand('jump');
        return { handled: added, action: 'append', command: 'jump' };
      }
      if (key === 'ArrowDown') {
        const added = appendCommand('repeat');
        return { handled: added, action: 'append', command: 'repeat' };
      }
      if (key === 'ArrowLeft' || key === 'Backspace') {
        const removed = removeCommandAt(-1);
        return { handled: removed, action: 'remove_last' };
      }
      if (key === 'Enter' || key === ' ' || key === 'Space' || key === 'Spacebar') {
        const started = runProgram();
        return { handled: started, action: 'run' };
      }
      return { handled: false };
    };

    game.castSpell = function (char) {
      if (game.status !== 'playing' || !char) return { matched: false };

      // Priority 1: Unlock locked Code-Gate when robot is at/adjacent to it
      for (const gate of game.gates) {
        if (!gate.locked) continue;
        const atGate = game.pausedGate === gate || Math.abs(game.bot.col - gate.col) <= 1;
        if (atGate && charsMatch(gate.char, char)) {
          gate.locked = false;
          gate.unlockFlash = 24;
          game.score += 50;
          setHint(`🔓 ปลดล็อกประตู '${gate.char}' สำเร็จ!`, 140);
          emit('unlock', {
            x: colCenterX(gate.col),
            y: surfaceY(gate.height) - 34,
            color: '#fde047',
            text: `🔓 '${gate.char}'`
          });
          if (game.execState === 'paused_at_gate' && game.pausedGate === gate) {
            game.pausedGate = null;
            game.execState = 'running';
            beginCurrentStep();
          }
          return { matched: true, action: 'unlock_gate', gate };
        }
      }

      // Priority 2: Command block shortcut when not actively running
      if (game.execState !== 'running') {
        for (const btn of game.paletteButtons) {
          if (btn.shortcut && charsMatch(btn.shortcut, char)) {
            if (btn.id === 'run') {
              runProgram();
              return { matched: true, action: 'shortcut', command: 'run' };
            }
            const added = appendCommand(btn.id);
            return { matched: added, action: 'shortcut', command: btn.id };
          }
        }
      }

      return { matched: false };
    };

    game.update = function (_keysHeld, dt = 1) {
      const step = clamp(Number(dt) || 1, 0.1, 3);
      game.animTime += step;

      if (game.hintMessage && game.hintMessage.timer > 0) {
        game.hintMessage.timer = Math.max(0, game.hintMessage.timer - step);
      }

      for (const t of game.tiles) {
        if (t.springAnim > 0) t.springAnim = Math.max(0, t.springAnim - step);
      }
      for (const g of game.gates) {
        if (g.unlockFlash > 0) g.unlockFlash = Math.max(0, g.unlockFlash - step);
      }

      if (game.status !== 'playing') {
        game.bot.bob = Math.sin(game.animTime * 0.15) * 3;
        return;
      }

      if (game.execState === 'idle') {
        game.bot.bob = Math.sin(game.animTime * 0.1) * 1.5;
        return;
      }

      if (game.execState === 'paused_at_gate') {
        game.bot.bob = Math.sin(game.animTime * 0.22) * 2;
        return;
      }

      if (game.execState === 'bug_pause') {
        game.bot.bob = Math.sin(game.animTime * 0.4) * 2;
        game.bugTimer -= step;
        if (game.bugTimer <= 0) {
          // Reset bot to start WITHOUT deleting the student's program!
          placeBotAtStart(true);
        }
        return;
      }

      if (game.execState === 'running' && game._move) {
        const m = game._move;
        m.progress = Math.min(1, m.progress + step / m.duration);
        const t = m.progress;
        const arc = Math.sin(t * Math.PI) * m.arcH;
        game.bot.x = m.fromX + (m.toX - m.fromX) * t;
        game.bot.y = m.fromY + (m.toY - m.fromY) * t - arc;
        game.bot.wheelPhase += step * 0.5;
        game.bot.bob = 0;

        if (m.progress >= 1) {
          game._move = null;
          if (m.outcome === 'pit_fail' || m.outcome === 'wall_fail') {
            if (m.outcome === 'pit_fail') {
              game.bot.y = LEVEL_0_Y + 26;
            }
            triggerBug(m.sourceIndex, m.failMsg);
            return;
          }

          game.bot.col = m.targetCol;
          game.bot.height = m.targetHeight;
          game.bot.x = colCenterX(m.targetCol);
          game.bot.y = surfaceY(m.targetHeight);
          emit('step');

          const landedTile = game.tiles[m.targetCol];
          if (landedTile && landedTile.type === 'spring') {
            game._pendingBounce = true;
            beginCurrentStep();
            return;
          }

          if (m.targetCol === game.goalCol) {
            triggerWin();
            return;
          }

          game._planCursor++;
          beginCurrentStep();
        }
      }
    };

    game.drainEvents = function () {
      const drained = events.slice();
      events.length = 0;
      return drained;
    };

    game.reset = function () {
      const idx = STAGE_LAYOUTS.findIndex(l => l.id === game.layoutId);
      loadLayout(idx >= 0 ? idx : game.stage - 1);
    };

    game.nextStage = function () {
      game.stage += 1;
      loadLayout(game.stage - 1);
    };

    game.randomizeStage = function () {
      const currentIdx = STAGE_LAYOUTS.findIndex(l => l.id === game.layoutId);
      const candidates = [];
      for (let i = 0; i < STAGE_LAYOUTS.length; i++) {
        if (i !== currentIdx) candidates.push(i);
      }
      const nextIdx = candidates[Math.floor(Math.random() * candidates.length)] || 0;
      loadLayout(nextIdx);
    };

    // Initialize Stage
    loadLayout(startStage - 1);
    return game;
  }

  // =========================================================================
  // 16-Bit SNES Side-View Lab/Factory Renderer (Zero createRadialGradient)
  // =========================================================================
  function drawPixelBot(ctx, bot, animTime) {
    const bx = Math.round(bot.x);
    const by = Math.round(bot.y + (bot.bob || 0));

    // Shadow on platform
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(bx - 14, Math.round(bot.y) - 2, 28, 4);

    // Treads / Wheels
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 13, by - 8, 26, 8);
    ctx.fillStyle = '#64748b';
    const wShift = Math.floor(bot.wheelPhase || 0) % 2;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(bx - 11 + i * 6 + wShift, by - 6, 3, 4);
    }

    // Metallic Body
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bx - 14, by - 28, 28, 20);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx - 12, by - 26, 24, 16);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(bx - 14, by - 11, 28, 3);

    // Chest LED
    ctx.fillStyle = (Math.floor(animTime / 14) % 2 === 0) ? '#4ade80' : '#facc15';
    ctx.fillRect(bx - 3, by - 14, 6, 3);

    // Head
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx - 15, by - 46, 30, 18);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(bx - 15, by - 31, 30, 3);

    // Antenna
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bx - 1, by - 54, 3, 8);
    ctx.fillStyle = bot.face === 'confused' ? '#ef4444' : (bot.face === 'happy' ? '#4ade80' : '#38bdf8');
    ctx.fillRect(bx - 3, by - 58, 7, 5);

    // Visor Screen
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 12, by - 43, 24, 11);

    // Expressive Pixel Face
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px monospace';
    if (bot.face === 'confused') {
      ctx.fillStyle = '#f87171';
      ctx.fillText('?_?', bx, by - 37);
      // Floating confused bubble
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(bx - 18, by - 76, 36, 15);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 18, by - 76, 36, 15);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('(?_?)', bx, by - 68);
    } else if (bot.face === 'happy') {
      ctx.fillStyle = '#4ade80';
      ctx.fillText('★ ★', bx, by - 37);
    } else if (bot.face === 'gate') {
      ctx.fillStyle = '#fde047';
      ctx.fillText('O_O', bx, by - 37);
    } else if (bot.face === 'jump') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('> <', bx, by - 37);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('^ ^', bx, by - 37);
    }
  }

  function render(ctx, _view, game, _dt) {
    if (!ctx || !game) return;
    const W = game.width || VIEW_W;
    const H = game.height || VIEW_H;
    const t = game.animTime || 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. 16-Bit Sci-Fi Workshop Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 248);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Steel wall panels & rivets
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 80) {
      ctx.strokeRect(x + 2, 42, 76, 200);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 6, 46, 3, 3);
      ctx.fillRect(x + 71, 46, 3, 3);
    }

    // Lab background monitors & blinking LEDs
    for (let i = 0; i < 3; i++) {
      const mx = 68 + i * 210;
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(mx, 64, 72, 34);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(mx, 64, 72, 34);
      ctx.fillStyle = '#0ea5e9';
      const wave = Math.floor(Math.sin(t * 0.08 + i) * 6);
      ctx.fillRect(mx + 8, 78 + wave, 18, 3);
      ctx.fillRect(mx + 30, 74 - wave, 22, 3);
      ctx.fillStyle = (Math.floor(t / 20 + i) % 2 === 0) ? '#22c55e' : '#eab308';
      ctx.fillRect(mx + 60, 70, 5, 5);
    }

    // 2. Platform Track (8 Columns)
    for (let col = 0; col < game.cols; col++) {
      const tile = game.tiles[col];
      const tx = TRACK_X + col * COL_W;

      if (tile.type === 'pit') {
        // Dark circuit pit
        ctx.fillStyle = '#020617';
        ctx.fillRect(tx + 2, LEVEL_0_Y, COL_W - 4, 34);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(tx + 6, LEVEL_0_Y + 26, COL_W - 12, 4);
        // Hazard teeth
        ctx.fillStyle = '#ef4444';
        for (let sx = tx + 10; sx < tx + COL_W - 12; sx += 14) {
          ctx.fillRect(sx, LEVEL_0_Y + 22, 8, 4);
        }
        continue;
      }

      const sy = surfaceY(tile.height);

      // Support pillar for elevated ledges
      if (tile.height >= 1) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(tx + 6, sy + 14, COL_W - 12, LEVEL_0_Y - sy + 16);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(tx + 6, sy + 16, 12, 4);
        ctx.fillRect(tx + 30, sy + 16, 12, 4);
        ctx.fillRect(tx + 54, sy + 16, 8, 4);
      }

      // Main platform deck
      ctx.fillStyle = tile.type === 'goal' ? '#14532d' : '#475569';
      ctx.fillRect(tx + 1, sy, COL_W - 2, 28);
      ctx.fillStyle = tile.type === 'goal' ? '#22c55e' : (tile.height >= 1 ? '#38bdf8' : '#94a3b8');
      ctx.fillRect(tx + 1, sy, COL_W - 2, 5);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(tx + 1, sy, COL_W - 2, 28);

      // Column number tick
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(col + 1), tx + COL_W / 2, sy + 17);

      // Spring Pad
      if (tile.type === 'spring') {
        const bounceLift = tile.springAnim > 0 ? Math.sin((tile.springAnim / 18) * Math.PI) * 10 : 0;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(tx + 16, sy - 10 - bounceLift, COL_W - 32, 5);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(tx + 22, sy - 5 - bounceLift, COL_W - 44, 5 + bounceLift);
      }

      // Locked / Unlocked Code-Gate
      if (tile.type === 'gate' && tile.gate) {
        const gate = tile.gate;
        const gx = tx + COL_W / 2;
        if (gate.locked) {
          // Energy barrier pillars + laser beams
          ctx.fillStyle = '#475569';
          ctx.fillRect(gx - 22, sy - 66, 8, 66);
          ctx.fillRect(gx + 14, sy - 66, 8, 66);
          ctx.fillStyle = (Math.floor(t / 8) % 2 === 0) ? '#f43f5e' : '#fb7185';
          ctx.fillRect(gx - 14, sy - 56, 28, 4);
          ctx.fillRect(gx - 14, sy - 38, 28, 4);
          ctx.fillRect(gx - 14, sy - 20, 28, 4);
          // Golden Rune Keycap Badge
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(gx - 16, sy - 86, 32, 24);
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2;
          ctx.strokeRect(gx - 16, sy - 86, 32, 24);
          ctx.fillStyle = '#1e293b';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(gate.char, gx, sy - 74);
        } else {
          // Open green frame
          ctx.fillStyle = '#15803d';
          ctx.fillRect(gx - 22, sy - 64, 6, 64);
          ctx.fillRect(gx + 16, sy - 64, 6, 64);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(gx - 22, sy - 68, 44, 6);
        }
      }

      // Goal Charging Pad
      if (tile.type === 'goal') {
        const pulse = Math.sin(t * 0.14) * 0.2 + 0.8;
        ctx.fillStyle = `rgba(34, 197, 94, ${pulse.toFixed(2)})`;
        ctx.fillRect(tx + 12, sy - 8, COL_W - 24, 8);
        ctx.fillStyle = '#bbf7d0';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', tx + COL_W / 2, sy - 24);
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('ชาร์จ!', tx + COL_W / 2, sy - 42);
      }
    }

    // 3. Draw Animated Pixel Code-Bot
    drawPixelBot(ctx, game.bot, t);

    // 4. Bottom Programming Tray Background
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 246, W, H - 246);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 246, W, 2);

    // Program Queue Row
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('โค้ด:', 14, SLOT_Y + SLOT_H / 2);

    const cmdMeta = {
      walk: { icon: '➡️', bg: '#0369a1', border: '#38bdf8' },
      jump: { icon: '⬆️', bg: '#15803d', border: '#4ade80' },
      repeat: { icon: '🔁', bg: '#7e22ce', border: '#c084fc' }
    };

    for (let i = 0; i < game.maxProgram; i++) {
      const r = getSlotRect(i);
      const cmd = game.program[i];
      const isActive = i === game.activeStepIndex;
      const isFailed = i === game.failedStepIndex;
      const isHovered = i === game.hoveredSlot;

      if (cmd && cmdMeta[cmd]) {
        ctx.fillStyle = isFailed ? '#991b1b' : cmdMeta[cmd].bg;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = isFailed ? '#f87171' : (isActive ? '#fde047' : (isHovered ? '#ffffff' : cmdMeta[cmd].border));
        ctx.lineWidth = (isActive || isFailed) ? 3 : 1.5;
        ctx.strokeRect(r.x, r.y, r.w, r.h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cmdMeta[cmd].icon, r.x + r.w / 2, r.y + r.h / 2 + 1);

        if (isFailed) {
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 10px monospace';
          ctx.fillText('!', r.x + r.w - 7, r.y + 8);
        }
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = '#475569';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), r.x + r.w / 2, r.y + r.h / 2);
      }
    }

    // 4 Clickable Command Palette Buttons
    for (const btn of game.paletteButtons) {
      const isHover = game.hoveredButton === btn.id;
      ctx.fillStyle = btn.color;
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.strokeStyle = isHover ? '#ffffff' : btn.border;
      ctx.lineWidth = isHover ? 2.5 : 1.5;
      ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);

      // Icon & Thai label
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${btn.icon} ${btn.label}`, btn.x + 10, btn.y + btn.h / 2);

      // Shortcut keycap badge
      if (btn.shortcut) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(btn.x + btn.w - 28, btn.y + 10, 22, 24);
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(btn.x + btn.w - 28, btn.y + 10, 22, 24);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(btn.shortcut, btn.x + btn.w - 17, btn.y + 22);
      }
    }

    // 5. Top-Left SNES HUD & Concise Guide
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, W, 36);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 35, W, 1);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const heartsStr = '❤️'.repeat(Math.max(0, game.hearts));
    ctx.fillText(`🤖 ด่าน ${game.stage}  ${heartsStr}  ⭐ ${game.score}`, 12, 18);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('คลิกซ้าย/ลูกศร วางบล็อก | คลิกขวา ลบ | Space รัน | พิมพ์อักษรปลดประตู', W - 12, 18);

    // Floating Hint Message Banner
    if (game.hintMessage && game.hintMessage.text && game.hintMessage.timer > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(90, 44, 460, 24);
      ctx.strokeStyle = game.execState === 'bug_pause' ? '#f87171' : '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(90, 44, 460, 24);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.hintMessage.text, W / 2, 56);
    }

    ctx.restore();
  }

  return { createGame, render };
});
