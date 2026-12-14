const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexPath = path.join(__dirname, '../index.html');

test('EN curriculum Lessons 1-10 all mix lowercase and uppercase letters for Shift training', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  const curMatch = src.match(/const curriculum = \{[\s\S]*?^    \};/m);
  assert.ok(curMatch, 'index.html must define curriculum');

  const curriculum = new Function(curMatch[0] + '\nreturn curriculum;')();
  assert.equal(curriculum.EN.length, 20, 'EN curriculum must retain all 20 lessons');

  for (let i = 0; i < 10; i++) {
    const lesson = curriculum.EN[i];
    const pool = lesson.source ? lesson.source.join(' ') : (lesson.chars || '');
    assert.ok(/[a-z]/.test(pool), `EN Lesson ${i + 1} (${lesson.name || lesson.chars}) must contain lowercase letters`);
    assert.ok(/[A-Z]/.test(pool), `EN Lesson ${i + 1} (${lesson.name || lesson.chars}) must contain uppercase letters for Shift practice`);
  }
});

test('Stop-and-Delete Backspace mode: wrong key blocks until Backspace erases it', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  assert.ok(src.includes('pendingWrongChar'), 'state must track pendingWrongChar for Stop-and-Delete Backspace mode');
  assert.ok(src.includes('backspaceCount'), 'state must track backspaceCount');
  assert.ok(src.includes('ลบ (⌫)'), 'Stats bar must display ลบ (⌫) label instead of ผิด');

  const handleMatch = src.match(/function handleTyping[\s\S]*?^    \}/m);
  assert.ok(handleMatch, 'handleTyping must exist');

  const played = [];
  let highlighted = null;
  let rendered = 0;
  let statsUpdated = 0;
  const state = {
    lang: 'EN',
    text: 'Ab',
    userInput: '',
    startTime: new Date(),
    errors: 0,
    backspaceCount: 0,
    pendingWrongChar: null,
    isSoundOn: true
  };
  const mockDoc = {
    activeElement: null,
    body: {},
    getElementById: () => ({ classList: { contains: () => true, remove: () => {}, add: () => {} }, style: {}, focus: () => {} }),
    querySelector: () => null
  };

  const runHandleTyping = new Function(
    'e', 'state', 'document', 'isCurrentCourseFinished', 'startTimer', 'getVirtualChar', 'playSound', 'renderTypingArea', 'highlightKey', 'updateStats', 'finishLesson',
    handleMatch[0] + '\nreturn handleTyping(e);'
  );

  const invoke = (key, code = '') => runHandleTyping(
    { key, code, target: {}, preventDefault: () => {} },
    state, mockDoc,
    () => false,
    () => {},
    (k) => k,
    (t) => played.push(t),
    () => { rendered++; },
    (ch) => { highlighted = ch; },
    () => { statsUpdated++; },
    () => {}
  );

  // 1. Type wrong lowercase 'a' when 'A' is expected
  invoke('a', 'KeyA');
  assert.equal(state.userInput, '', 'userInput must not advance on wrong key');
  assert.equal(state.pendingWrongChar, 'a', 'pendingWrongChar must store the mistyped char');
  assert.equal(highlighted, 'backspace', 'keyboard must highlight backspace key');

  // 2. Typing correct 'A' while pendingWrongChar is set must stay blocked until Backspace is pressed
  invoke('A', 'KeyA');
  assert.equal(state.userInput, '', 'must remain blocked until Backspace clears pendingWrongChar');
  assert.equal(state.pendingWrongChar, 'a');

  // 3. Pressing Backspace clears pendingWrongChar, increments backspaceCount, and re-highlights target 'A'
  invoke('Backspace', 'Backspace');
  assert.equal(state.pendingWrongChar, null, 'Backspace must clear pendingWrongChar');
  assert.equal(state.backspaceCount, 1, 'backspaceCount must increment on Backspace');
  assert.equal(highlighted, 'A', 'keyboard must re-highlight target character A');

  // 4. Now typing correct 'A' advances cleanly
  invoke('A', 'KeyA');
  assert.equal(state.userInput, 'A', 'typing correct key after Backspace must advance');
  assert.equal(highlighted, 'b', 'keyboard must advance highlight to b');
});

test('clearKeyHighlights restores special keys (backspace and shift) to bg-slate-700', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  const clearMatch = src.match(/function clearKeyHighlights[\s\S]*?^    \}/m);
  assert.ok(clearMatch, 'clearKeyHighlights must exist');
  assert.ok(clearMatch[0].includes('backspace'), 'clearKeyHighlights must restore backspace special key background');
});

test('Mechanical keyboard audio synthesizer caches noise buffer and supports key/space/backspace/error tones', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  assert.ok(src.includes('getMechNoiseBuffer') || src.includes('mechNoiseBuffer'), 'must pre-cache a Web Audio noise buffer for zero-lag mechanical switch clicks');
  const playMatch = src.match(/function playSound[\s\S]*?^    \}/m);
  assert.ok(playMatch, 'playSound must exist');
  assert.ok(playMatch[0].includes('createBufferSource'), 'playSound must use AudioBufferSourceNode for crisp mechanical click transient');
  assert.ok(playMatch[0].includes('backspace') && playMatch[0].includes('space'), 'playSound must support distinct space and backspace mechanical thock');
  assert.ok(src.includes('createDynamicsCompressor'), 'audio engine must route through DynamicsCompressorNode for loud, distortion-free typing');
  const clickGainMatch = playMatch[0].match(/clickGain\.gain\.setValueAtTime\([^\n]*?0\.(\d+)/);
  assert.ok(clickGainMatch && Number('0.' + clickGainMatch[1]) >= 0.7, 'clickGain must be boosted (>= 0.7) for loud clear mechanical sound');
});

test('EN lessons 1-10 generate balanced uppercase ratio with natural word-start Shift flow', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  const curMatch = src.match(/const curriculum = \{[\s\S]*?^    \};/m);
  const genMatch = src.match(/function generateContent[\s\S]*?^    \}/m);
  assert.ok(curMatch && genMatch, 'curriculum and generateContent must exist');

  const evalGen = new Function(
    'lessonIndex', 'targetLen',
    `
    const state = { lang: 'EN', lessonIndex, currentUser: 'Guest' };
    const localStorage = { getItem: () => null };
    const getTargetLengthForUser = () => targetLen;
    ${curMatch[0]}
    ${genMatch[0]}
    return generateContent(curriculum.EN[lessonIndex]);
    `
  );

  // Lessons 1-7: target ~15% uppercase letters (balanced 5%..28%), never 50%
  for (let i = 0; i < 7; i++) {
    const text = evalGen(i, 600);
    const letters = text.replace(/[^a-zA-Z]/g, '');
    const uppers = letters.replace(/[^A-Z]/g, '');
    const ratio = uppers.length / letters.length;
    assert.ok(ratio >= 0.05 && ratio <= 0.28, `EN Lesson ${i + 1} uppercase ratio should be balanced (5%-28%), got ${(ratio * 100).toFixed(1)}%`);
  }

  // Lessons 8-9: focused Shift training ~25-35% uppercase letters (15%..40%), never 50%
  for (let i = 7; i < 9; i++) {
    const text = evalGen(i, 600);
    const letters = text.replace(/[^a-zA-Z]/g, '');
    const uppers = letters.replace(/[^A-Z]/g, '');
    const ratio = uppers.length / letters.length;
    assert.ok(ratio >= 0.15 && ratio <= 0.40, `EN Lesson ${i + 1} Shift drill ratio should be 15%-40%, got ${(ratio * 100).toFixed(1)}%`);
  }

  // Lesson 10: Common Words mixed (~20-45% capitalized words, not 100%)
  const l10Text = evalGen(9, 600);
  const words = l10Text.trim().split(/\s+/);
  const capWords = words.filter(w => /^[A-Z]/.test(w));
  const wordCapRatio = capWords.length / words.length;
  assert.ok(wordCapRatio >= 0.15 && wordCapRatio <= 0.50, `EN Lesson 10 capitalized word ratio should be 15%-50%, got ${(wordCapRatio * 100).toFixed(1)}%`);
});
