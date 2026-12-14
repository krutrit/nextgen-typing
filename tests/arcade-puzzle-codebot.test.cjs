const test = require('node:test');
const assert = require('node:assert/strict');

const CodeBot = require('../src/arcade/puzzle_codebot.js');

function createMockCtx() {
  const calls = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    clearRect(x, y, w, h) { calls.push(['clearRect', x, y, w, h]); },
    fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    strokeRect(x, y, w, h) { calls.push(['strokeRect', x, y, w, h]); },
    beginPath() { calls.push('beginPath'); },
    closePath() { calls.push('closePath'); },
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); },
    arc(x, y, r, s, e) { calls.push(['arc', x, y, r, s, e]); },
    fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    fillText(text, x, y) { calls.push(['fillText', text, x, y]); },
    strokeText(text, x, y) { calls.push(['strokeText', text, x, y]); },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    // Intentionally omit createRadialGradient, roundRect, ellipse to guarantee renderer safety
    _calls: calls
  };
  return ctx;
}

test('Code-Bot Steps: UMD exports and createGame unified puzzle contract', () => {
  assert.equal(typeof CodeBot.createGame, 'function');
  assert.equal(typeof CodeBot.render, 'function');

  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'codebot_steps');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.deepEqual(game.pointer, { x: 320, y: 180, inBounds: false });
  assert.equal(typeof game.hintMessage, 'object');
  assert.equal(typeof game.update, 'function');
  assert.equal(typeof game.setPointer, 'function');
  assert.equal(typeof game.handleMouseAction, 'function');
  assert.equal(typeof game.handleKeyAction, 'function');
  assert.equal(typeof game.castSpell, 'function');
  assert.equal(typeof game.drainEvents, 'function');
  assert.equal(typeof game.reset, 'function');
  assert.equal(typeof game.nextStage, 'function');
  assert.equal(typeof game.randomizeStage, 'function');

  // Fallback lessonChars when empty/missing
  const fallback = CodeBot.createGame([], 1);
  assert.deepEqual(fallback.lessonChars, ['ก', 'ด', 'า', 'ส']);
});

test('Code-Bot Steps: queue add and remove via left-click, right-click, Shift+Left-Click, and arrow keys', () => {
  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  const walkBtn = game.paletteButtons.find(b => b.id === 'walk');
  const jumpBtn = game.paletteButtons.find(b => b.id === 'jump');
  const repeatBtn = game.paletteButtons.find(b => b.id === 'repeat');
  assert.ok(walkBtn && jumpBtn && repeatBtn, 'Command palette buttons must exist');

  // Left-click appends walk, jump, repeat
  game.handleMouseAction(0, walkBtn.x + 10, walkBtn.y + 10);
  game.handleMouseAction(0, jumpBtn.x + 10, jumpBtn.y + 10);
  game.handleMouseAction(0, repeatBtn.x + 10, repeatBtn.y + 10);
  assert.deepEqual(game.program, ['walk', 'jump', 'repeat']);

  // Right-click removes last block
  game.handleMouseAction(2, 320, 120);
  assert.deepEqual(game.program, ['walk', 'jump']);

  // Shift + Left-Click removes clicked slot (slot 0 = walk)
  const slot0 = game.getSlotRect(0);
  game.handleMouseAction(0, slot0.x + 5, slot0.y + 5, { shiftKey: true });
  assert.deepEqual(game.program, ['jump']);

  // Arrow keys append walk / jump and remove last block
  game.handleKeyAction('ArrowRight');
  game.handleKeyAction('ArrowUp');
  assert.deepEqual(game.program, ['jump', 'walk', 'jump']);

  game.handleKeyAction('ArrowLeft');
  assert.deepEqual(game.program, ['jump', 'walk']);

  // Typing shortcut appends command block when not at a locked gate
  const shortcutRes = game.castSpell('ก'); // walk shortcut
  assert.equal(shortcutRes.matched, true);
  assert.equal(shortcutRes.action, 'shortcut');
  assert.deepEqual(game.program, ['jump', 'walk', 'walk']);
});

test('Code-Bot Steps: step-by-step execution, locked gate unlocked by castSpell, and winning sequence', () => {
  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  // Stage 1 layout:
  // 0:floor, 1:floor, 2:pit, 3:floor, 4:gate('ก'), 5:floor, 6:floor, 7:goal
  const gate = game.gates[0];
  assert.ok(gate && gate.locked === true, 'Stage 1 should have a locked Code-Gate');

  // Queue winning plan: walk (0->1), jump (1->3 over pit), walk (3->4), walk (4->5), walk (5->6), walk (6->7)
  game.handleKeyAction('ArrowRight');
  game.handleKeyAction('ArrowUp');
  game.handleKeyAction('ArrowRight');
  game.handleKeyAction('ArrowRight');
  game.handleKeyAction('ArrowRight');
  game.handleKeyAction('ArrowRight');

  // Run via Enter
  game.handleKeyAction('Enter');
  assert.equal(game.execState, 'running');
  assert.equal(game.activeStepIndex, 0);

  // Step until bot pauses right before the locked gate
  let pausedAtGate = false;
  for (let i = 0; i < 120; i++) {
    game.update({}, 1);
    if (game.execState === 'paused_at_gate') {
      pausedAtGate = true;
      break;
    }
  }
  assert.equal(pausedAtGate, true, 'Bot should pause at locked Code-Gate awaiting unlock');
  assert.equal(game.bot.col, gate.col - 1);

  // Typing matching lesson char unlocks the gate immediately (takes precedence over command shortcut!)
  const queueLenBefore = game.program.length;
  const unlockRes = game.castSpell(gate.char);
  assert.equal(unlockRes.matched, true);
  assert.equal(unlockRes.action, 'unlock_gate');
  assert.equal(gate.locked, false, 'Gate must be unlocked immediately');
  assert.equal(game.program.length, queueLenBefore, 'Unlocking gate must not append a command block');
  assert.equal(game.execState, 'running', 'Bot should resume running after gate unlocks');

  // Continue updating until bot reaches Goal Charging Pad
  for (let i = 0; i < 200; i++) {
    game.update({}, 1);
    if (game.status === 'won') break;
  }
  assert.equal(game.status, 'won', 'Winning sequence should reach Goal Charging Pad');
  assert.equal(game.bot.col, game.goalCol);
  assert.ok(game.score > 0, 'Winning should award score');

  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'unlock'), 'Should emit unlock event');
  assert.ok(events.some(e => e.type === 'win'), 'Should emit win event');
});

test('Code-Bot Steps: repeat x2 block duplicates previous command cleanly', () => {
  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  // Pre-unlock gate to test repeat execution directly
  game.gates.forEach(g => { g.locked = false; });

  // walk (0->1), jump (1->3), walk (3->4), repeat (4->5), walk (5->6), repeat (6->7)
  game.program = ['walk', 'jump', 'walk', 'repeat', 'walk', 'repeat'];
  const runBtn = game.paletteButtons.find(b => b.id === 'run');
  game.handleMouseAction(0, runBtn.x + 10, runBtn.y + 10);

  for (let i = 0; i < 240; i++) {
    game.update({}, 1);
    if (game.status === 'won') break;
  }
  assert.equal(game.status, 'won', 'Program using repeat x2 should reach goal');
});

test('Code-Bot Steps: friendly debugging highlights failing step and resets bot WITHOUT wiping program', () => {
  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  // Stage 1 has a pit at col 2; walking twice (0->1->2) hits the pit on step index 1!
  game.program = ['walk', 'walk', 'walk'];
  game.handleKeyAction(' '); // Space runs program

  let hitBug = false;
  for (let i = 0; i < 120; i++) {
    game.update({}, 1);
    if (game.execState === 'bug_pause') {
      hitBug = true;
      break;
    }
  }
  assert.equal(hitBug, true, 'Walking into pit must trigger friendly bug_pause');
  assert.equal(game.bot.face, 'confused', 'Bot must show cute confused (?_?) face');
  assert.equal(game.failedStepIndex, 1, 'Failing step index must highlight step 1');
  assert.deepEqual(game.program, ['walk', 'walk', 'walk'], 'Program queue must NOT be wiped on bug');

  // After bug pause finishes, bot resets to start while preserving program
  for (let i = 0; i < 80; i++) {
    game.update({}, 1);
    if (game.execState === 'idle') break;
  }
  assert.equal(game.execState, 'idle');
  assert.equal(game.bot.col, 0, 'Bot must reset to start column');
  assert.deepEqual(game.program, ['walk', 'walk', 'walk'], 'Program must remain intact for debugging');
  assert.equal(game.status, 'playing', 'Friendly debugging must keep game playing');
});

test('Code-Bot Steps: Stage 2 ledge jump and spring pad bounce work cleanly, plus nextStage/randomizeStage/reset', () => {
  const game = CodeBot.createGame(['ฟ', 'ห', 'ก', 'ด'], 1);
  game.nextStage();
  assert.equal(game.stage, 2);

  // Stage 2: 0:floor, 1:ledge, 2:ledge, 3:spring, 4:pit, 5:floor, 6:gate, 7:goal
  // Walking into ledge at col 1 without jumping triggers wall bump
  game.program = ['walk'];
  game.handleKeyAction('Enter');
  for (let i = 0; i < 60; i++) {
    game.update({}, 1);
    if (game.execState === 'bug_pause') break;
  }
  assert.equal(game.execState, 'bug_pause', 'Walking into elevated ledge must bump');
  assert.equal(game.failedStepIndex, 0);

  // Now fix the program: jump(0->1), walk(1->2), walk(2->3->spring->5), walk(5->6), walk(6->7)
  game.gates.forEach(g => { g.locked = false; });
  game.program = ['jump', 'walk', 'walk', 'walk', 'walk'];
  game.handleKeyAction('Enter');
  for (let i = 0; i < 240; i++) {
    game.update({}, 1);
    if (game.status === 'won') break;
  }
  assert.equal(game.status, 'won', 'Spring pad bounce + ledge jump should win Stage 2');

  // randomizeStage & reset
  const prevLayout = game.layoutId;
  game.randomizeStage();
  assert.equal(game.status, 'playing');
  assert.notEqual(game.layoutId, prevLayout, 'randomizeStage should pick a different layout');

  game.program = ['walk', 'jump'];
  game.reset();
  assert.equal(game.program.length, 0);
  assert.equal(game.bot.col, 0);
  assert.equal(game.status, 'playing');
});

test('Code-Bot Steps: render(ctx, view, game, dt) draws safely on minimal headless mock canvas', () => {
  const game = CodeBot.createGame(['ก', 'ด', 'า', 'ส'], 1);
  game.program = ['walk', 'jump', 'repeat'];
  game.setPointer(120, 320, true);
  game.hintMessage = { text: 'ทดสอบคำแนะนำ', timer: 30 };

  const ctx = createMockCtx();
  assert.doesNotThrow(() => {
    CodeBot.render(ctx, { width: 640, height: 360 }, game, 1);
  });
  assert.ok(ctx._calls.length > 40, 'Renderer should emit rich 16-bit drawing calls');

  // Also test rendering during confused bug_pause state
  game.execState = 'bug_pause';
  game.bot.face = 'confused';
  game.failedStepIndex = 1;
  assert.doesNotThrow(() => {
    CodeBot.render(ctx, { width: 640, height: 360 }, game, 1);
  });
});
