# Design Document: Backspace Stop-and-Delete Mode, EN Shift Training & Mechanical Keyboard Audio

**Date:** 2026-12-03  
**Status:** Approved by User  

## 1. Goals
1. **Stop-and-Delete Backspace Mode**: Replace passive error counting with active Backspace correction so students finish with zero typos and practice using the right pinky on `Backspace`.
2. **EN Mixed Uppercase/Lowercase Shift Training**: Update `curriculum.EN` Lessons 1–10 to mix lowercase and uppercase letters so students continuously practice pressing and releasing `Shift` instead of relying on `Caps Lock`.
3. **Zero-Lag Mechanical Keyboard Audio**: Upgrade Web Audio API `playSound()` with a pre-cached noise buffer (< 2 KB) + body thump synthesizer for authentic tactile mechanical switch sounds (`key`, `space`, `backspace`, `error`).

## 2. Isolation & Zero Side-Effects
- Changes are strictly scoped to `index.html` and `tests/backspace-and-shift.test.cjs`.
- `state.userInput` indexing, Thai vowel composition, WPM calculation, $\ge 80\%$ mini-game gate, `code.gs`, `gradeTargets`, and MMORPG Arcade remain completely untouched.
