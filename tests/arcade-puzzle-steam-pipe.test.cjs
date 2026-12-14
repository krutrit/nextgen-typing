const test = require('node:test');
const assert = require('node:assert/strict');

const SteamPipe = require('../src/arcade/puzzle_steam_pipe.js');

function createMockCtx() {
  const calls = [];
  return {
    calls,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    translate() { calls.push('translate'); },
    rotate() { calls.push('rotate'); },
    fillRect() { calls.push('fillRect'); },
    strokeRect() { calls.push('strokeRect'); },
    clearRect() { calls.push('clearRect'); },
    beginPath() { calls.push('beginPath'); },
    closePath() { calls.push('closePath'); },
    moveTo() { calls.push('moveTo'); },
    lineTo() { calls.push('lineTo'); },
    arc() { calls.push('arc'); },
    fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    fillText() { calls.push('fillText'); },
    strokeText() { calls.push('strokeText'); },
    createLinearGradient() {
      calls.push('createLinearGradient');
      return { addColorStop() {} };
    },
    createRadialGradient() {
      throw new Error('createRadialGradient is forbidden in 16-bit puzzle renderers');
    }
  };
}

test('SteamPipe exports createGame and render with unified puzzle contract', () => {
  assert.equal(typeof SteamPipe.createGame, 'function');
  assert.equal(typeof SteamPipe.render, 'function');

  const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 1);
  assert.equal(game.mode, 'puzzle_16bit');
  assert.equal(game.gameKey, 'steam_pipe');
  assert.equal(game.width, 640);
  assert.equal(game.height, 360);
  assert.equal(game.stage, 1);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
  assert.equal(game.maxHearts, 3);
  assert.equal(game.score, 0);
  assert.deepEqual(game.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.deepEqual(game.pointer, { x: 320, y: 180, inBounds: false });
  assert.ok(game.hintMessage && typeof game.hintMessage.text === 'string');

  for (const fn of [
    'update', 'setPointer', 'handleMouseAction', 'handleKeyAction',
    'castSpell', 'drainEvents', 'reset', 'nextStage', 'randomizeStage', 'computeFlow'
  ]) {
    assert.equal(typeof game[fn], 'function', `game.${fn} must be a function`);
  }
});

test('SteamPipe falls back to default lessonChars when empty or omitted', () => {
  const g1 = SteamPipe.createGame();
  assert.deepEqual(g1.lessonChars, ['ก', 'ด', 'า', 'ส']);
  const g2 = SteamPipe.createGame([], 2);
  assert.deepEqual(g2.lessonChars, ['ก', 'ด', 'า', 'ส']);
  assert.equal(g2.stage, 2);
});

test('SteamPipe scales grid dimensions across stages and starts unsolved with locked valves', () => {
  const g1 = SteamPipe.createGame(['ก', 'ด'], 1);
  assert.equal(g1.cols, 5);
  assert.equal(g1.rows, 3);
  assert.equal(g1.reachedGoal, false);
  assert.equal(g1.status, 'playing');

  const locked1 = g1.grid.flat().filter(t => t.locked);
  assert.ok(locked1.length >= 1 && locked1.length <= 3);
  for (const tile of locked1) {
    assert.ok(g1.lessonChars.includes(tile.lockedChar));
  }

  const g4 = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 4);
  assert.equal(g4.cols, 7);
  assert.equal(g4.rows, 4);
  const locked4 = g4.grid.flat().filter(t => t.locked);
  assert.ok(locked4.length >= 2 && locked4.length <= 3);
});

test('SteamPipe supports left-click CW rotation and right-click / Shift+left-click CCW rotation', () => {
  const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 1);
  // Find an unlocked non-fixed tile
  const tile = game.grid.flat().find(t => !t.fixed && !t.locked);
  assert.ok(tile, 'Must have at least one unlocked rotatable tile');

  const centerX = game.gridX + tile.col * game.tileSize + game.tileSize / 2;
  const centerY = game.gridY + tile.row * game.tileSize + game.tileSize / 2;
  const startRot = tile.rotation;

  // Left-click rotates CW (+1 mod 4)
  const r1 = game.handleMouseAction(0, centerX, centerY);
  assert.equal(r1.handled, true);
  assert.equal(r1.rotated, true);
  assert.equal(tile.rotation, (startRot + 1) % 4);

  // Right-click rotates CCW (-1 mod 4 -> back to startRot)
  const r2 = game.handleMouseAction(2, centerX, centerY);
  assert.equal(r2.handled, true);
  assert.equal(r2.rotated, true);
  assert.equal(tile.rotation, startRot);

  // Shift + Left-click also rotates CCW
  const r3 = game.handleMouseAction(0, centerX, centerY, { shiftKey: true });
  assert.equal(r3.handled, true);
  assert.equal(r3.rotated, true);
  assert.equal(tile.rotation, (startRot + 3) % 4);

  // Middle-click is ignored
  const rMid = game.handleMouseAction(1, centerX, centerY);
  assert.equal(rMid.handled, false);
});

test('SteamPipe locked rusted pipe cannot rotate until repaired with castSpell(char)', () => {
  const game = SteamPipe.createGame(['ฟ', 'ห', 'ก', 'ด'], 2);
  const lockedTile = game.grid.flat().find(t => t.locked);
  assert.ok(lockedTile, 'Must have a locked rusted pipe');

  const cx = game.gridX + lockedTile.col * game.tileSize + game.tileSize / 2;
  const cy = game.gridY + lockedTile.row * game.tileSize + game.tileSize / 2;
  const beforeRot = lockedTile.rotation;

  // Clicking locked pipe does not rotate and shows hint
  const clickRes = game.handleMouseAction(0, cx, cy);
  assert.equal(clickRes.rotated, false);
  assert.equal(clickRes.reason, 'locked');
  assert.equal(lockedTile.rotation, beforeRot);
  assert.ok(game.hintMessage.text.includes(lockedTile.lockedChar));

  // Wrong char does not unlock
  const wrongRes = game.castSpell('ฮ');
  assert.equal(wrongRes.matched, false);
  assert.equal(lockedTile.locked, true);

  // Correct char unlocks and awards +50 score
  const scoreBefore = game.score;
  const unlockRes = game.castSpell(lockedTile.lockedChar);
  assert.equal(unlockRes.matched, true);
  assert.equal(unlockRes.unlocked, true);
  assert.equal(lockedTile.locked, false);
  assert.equal(game.score, scoreBefore + 50);

  // Now clicking rotates normally
  const afterUnlock = game.handleMouseAction(0, cx, cy);
  assert.equal(afterUnlock.rotated, true);
  assert.equal(lockedTile.rotation, (beforeRot + 1) % 4);
});

test('SteamPipe generated puzzles are always solvable across multiple stages and trigger victory +150', () => {
  for (let stage = 1; stage <= 5; stage++) {
    const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], stage);
    assert.equal(game.status, 'playing');
    assert.equal(game.reachedGoal, false);

    // Unlock all rusted valves via castSpell
    const lockedTiles = game.grid.flat().filter(t => t.locked);
    for (const lt of lockedTiles) {
      const res = game.castSpell(lt.lockedChar);
      assert.equal(res.matched, true);
    }

    // Rotate every solution-path tile until aligned with solutionRotation
    const pathTiles = game.grid.flat().filter(t => t.onSolutionPath && !t.fixed);
    for (const pt of pathTiles) {
      if (game.status === 'won') break;
      let guard = 0;
      while (pt.rotation !== pt.solutionRotation && guard < 4 && game.status === 'playing') {
        const cx = game.gridX + pt.col * game.tileSize + game.tileSize / 2;
        const cy = game.gridY + pt.row * game.tileSize + game.tileSize / 2;
        game.handleMouseAction(0, cx, cy);
        guard++;
      }
    }

    assert.equal(game.reachedGoal, true, `Stage ${stage} must reach goal when solution path is aligned`);
    assert.equal(game.status, 'won', `Stage ${stage} must transition to won`);
    assert.ok(game.score >= 150, `Stage ${stage} must award at least 150 victory score`);

    const events = game.drainEvents();
    assert.ok(events.some(e => e.type === 'victory'), 'Must emit victory event');
    assert.equal(game.drainEvents().length, 0, 'drainEvents must clear queue');
  }
});

test('SteamPipe arrow keys move cursor and Space/Enter rotates cursor tile', () => {
  const game = SteamPipe.createGame(['a', 's', 'd', 'f'], 1);
  game.cursorCol = 0;
  game.cursorRow = 0;

  game.handleKeyAction('ArrowRight');
  assert.equal(game.cursorCol, 1);
  game.handleKeyAction('ArrowDown');
  assert.equal(game.cursorRow, 1);
  game.handleKeyAction('ArrowLeft');
  assert.equal(game.cursorCol, 0);
  game.handleKeyAction('ArrowUp');
  assert.equal(game.cursorRow, 0);

  // Move cursor to an unlocked rotatable tile and press Space
  const tile = game.grid.flat().find(t => !t.fixed && !t.locked);
  game.cursorCol = tile.col;
  game.cursorRow = tile.row;
  const oldRot = tile.rotation;

  game.handleKeyAction(' ');
  assert.equal(tile.rotation, (oldRot + 1) % 4);
});

test('SteamPipe nextStage, reset, and randomizeStage manage lifecycle cleanly', () => {
  const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 1);
  game.score = 200;
  game.nextStage();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');
  assert.equal(game.score, 200);

  game.randomizeStage();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');

  game.reset();
  assert.equal(game.stage, 2);
  assert.equal(game.status, 'playing');
  assert.equal(game.hearts, 3);
});

test('SteamPipe release steam button provides leak feedback and works cleanly', () => {
  const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 1);
  const bx = game.valveBtn.x + game.valveBtn.w / 2;
  const by = game.valveBtn.y + game.valveBtn.h / 2;
  const res = game.handleMouseAction(0, bx, by);
  assert.equal(res.handled, true);
  assert.equal(res.action, 'steam_check');
  assert.equal(res.won, false);
  assert.ok(game.hintMessage.text.length > 0);
});

test('SteamPipe render runs safely on minimal headless mock canvas without createRadialGradient', () => {
  const game = SteamPipe.createGame(['ก', 'ด', 'า', 'ส'], 2);
  game.setPointer(320, 180, true);
  game.update({}, 1);

  const ctx = createMockCtx();
  assert.doesNotThrow(() => {
    SteamPipe.render(ctx, null, game, 1);
  });
  assert.ok(ctx.calls.includes('fillRect'));
  assert.ok(ctx.calls.includes('fillText'));

  // Also test rendering in won state
  game.status = 'won';
  game.steamRushTimer = 30;
  assert.doesNotThrow(() => {
    SteamPipe.render(ctx, null, game, 1);
  });
});
