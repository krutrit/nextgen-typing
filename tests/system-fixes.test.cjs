const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexPath = path.join(__dirname, '../index.html');

test('Admin login only allows "admin" password and removes all "1234" references', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  assert.strictEqual(src.includes('1234'), false, 'index.html must not contain 1234 password or hints');

  const fnMatch = src.match(/function performAdminLogin[\s\S]*?^    \}/m);
  assert.ok(fnMatch, 'performAdminLogin must exist');
  assert.ok(fnMatch[0].includes("pwd === 'admin'") || fnMatch[0].includes('pwd === "admin"'), 'performAdminLogin must check admin password');
  assert.strictEqual(fnMatch[0].includes('1234'), false, 'performAdminLogin must not allow 1234');
});

test('Keyboard re-renders when language changes during loginUser, updateAuthUI, or loadLesson', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');

  const loginMatch = src.match(/function loginUser[\s\S]*?^    \}/m);
  assert.ok(loginMatch, 'loginUser must exist');
  assert.ok(loginMatch[0].includes('renderKeyboard()'), 'loginUser must call renderKeyboard() so auto-routed EN users see EN keyboard');

  const authMatch = src.match(/function updateAuthUI[\s\S]*?^    \}/m);
  assert.ok(authMatch, 'updateAuthUI must exist');
  assert.ok(authMatch[0].includes('renderKeyboard()'), 'updateAuthUI must call renderKeyboard() when resetting lang to TH');

  const renderKbMatch = src.match(/function renderKeyboard[\s\S]*?^    \}/m);
  assert.ok(renderKbMatch, 'renderKeyboard must exist');
  assert.ok(renderKbMatch[0].includes('dataset.lang'), 'renderKeyboard should tag container.dataset.lang = state.lang');

  const loadLessonMatch = src.match(/function loadLesson[\s\S]*?^    \}/m);
  assert.ok(loadLessonMatch, 'loadLesson must exist');
  assert.ok(loadLessonMatch[0].includes('renderKeyboard()'), 'loadLesson must ensure keyboard matches state.lang');
});

test('EN mode getVirtualChar preserves ASCII punctuation and does not mangle "/" or "-" via Thai map', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  const kbMatch = src.match(/const keyboardLayout = \[[\s\S]*?^    \];/m);
  const mapBlockMatch = src.match(/const charToKeyIdMap[\s\S]*?^    \}\);/m);
  const shiftMapMatch = src.match(/const enShiftToThShiftMap[\s\S]*?^    \}\);/m);
  const virtualFnMatch = src.match(/function getVirtualChar[\s\S]*?^    \}/m);

  assert.ok(kbMatch && mapBlockMatch && shiftMapMatch && virtualFnMatch, 'keyboard maps and getVirtualChar must exist');

  const runVirtual = new Function(
    'lang', 'key',
    `const state = { lang };\n${kbMatch[0]}\n${mapBlockMatch[0]}\n${shiftMapMatch[0]}\n${virtualFnMatch[0]}\nreturn getVirtualChar(key);`
  );

  // In EN mode, typing ASCII punctuation on EN keyboard must stay as-is
  assert.equal(runVirtual('EN', '/'), '/');
  assert.equal(runVirtual('EN', '-'), '-');
  assert.equal(runVirtual('EN', '.'), '.');
  assert.equal(runVirtual('EN', ','), ',');
  assert.equal(runVirtual('EN', '+'), '+');
  // In EN mode, typing Thai characters on TH keyboard must still auto-convert to EN
  assert.equal(runVirtual('EN', 'ฟ'), 'a');
  assert.equal(runVirtual('EN', 'ห'), 's');
  // In TH mode, typing EN keys must still auto-convert to TH
  assert.equal(runVirtual('TH', 'a'), 'ฟ');
  assert.equal(runVirtual('TH', 's'), 'ห');
});

test('getStudentGrade normalizes grade variants and getTargetLengthForUser handles numeric strings', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  const parseRoomMatch = src.match(/function parseRoom[\s\S]*?^    \}/m);
  const normalizeMatch = src.match(/function normalizeGrade[\s\S]*?^    \}/m);
  const gradeMatch = src.match(/function getStudentGrade[\s\S]*?^    \}/m);
  const targetMatch = src.match(/function getTargetLengthForUser[\s\S]*?^    \}/m);

  assert.ok(normalizeMatch, 'index.html must define normalizeGrade helper');
  assert.ok(parseRoomMatch && gradeMatch && targetMatch, 'grade helpers must exist');

  const evalFn = new Function(
    'username', 'lessonIndex', 'settings',
    `${parseRoomMatch[0]}\n${normalizeMatch[0]}\n${gradeMatch[0]}\n${targetMatch[0]}\nreturn { grade: getStudentGrade(username), len: getTargetLengthForUser(username, lessonIndex, settings) };`
  );

  const settings = {
    targetLength: 1000,
    gradeTargets: {
      'ป.3': { base: '150', lessons: { '0': '60' } },
      'ม.1': { base: 400, lessons: {} }
    }
  };

  assert.equal(evalFn('[ป. 3/1] สมชาย', 1, settings).grade, 'ป.3');
  assert.equal(evalFn('[ป3/2] สมหญิง', 1, settings).grade, 'ป.3');
  assert.equal(evalFn('[ป.3-1] วิชัย', 1, settings).grade, 'ป.3');
  assert.equal(evalFn('[ป.3/1] สมชาย', 1, settings).len, 150);
  assert.equal(evalFn('[ป.3/1] สมชาย', 0, settings).len, 60);
  assert.equal(evalFn('[ม. 1/2] สุดา', 0, settings).len, 400);
});

test('onDataLoaded refreshes resolved grade target for logged-in user and deleteCurrentGradeTarget actually deletes', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');

  const onDataMatch = src.match(/function onDataLoaded[\s\S]*?^    \}/m);
  assert.ok(onDataMatch, 'onDataLoaded must exist');
  assert.ok(
    onDataMatch[0].includes('getTargetLengthForUser('),
    'onDataLoaded must update target-display using getTargetLengthForUser rather than raw global targetLength'
  );

  const delMatch = src.match(/function deleteCurrentGradeTarget[\s\S]*?^    \}/m);
  assert.ok(delMatch, 'deleteCurrentGradeTarget must exist');
  assert.strictEqual(
    delMatch[0].includes('saveGradeTargetsAdmin('),
    false,
    'deleteCurrentGradeTarget must NOT call saveGradeTargetsAdmin() which immediately re-adds the deleted grade'
  );
});

test('Admin settings consolidates global and grade target settings without duplicate cards', () => {
  const src = fs.readFileSync(indexPath, 'utf-8');
  assert.ok(src.includes('id="admin-grade-targets-container"'), 'admin-grade-targets-container must still exist');
  assert.ok(src.includes('id="admin-target-length"'), 'admin-target-length must still exist');
  // Must NOT have a duplicate separate top-level card for Grade Targets
  assert.strictEqual(
    src.includes('<div id="admin-grade-targets-container" class="bg-slate-900/50 rounded-xl p-6 border border-slate-700">'),
    false,
    'Grade targets must be integrated inside the unified Settings card instead of a duplicate separate card'
  );
});
