// src/arcade/bridge.js - 2.5D MMORPG Puzzle Arcade Bridge, Audio & Lifecycle Manager
// Strictly isolated from typing engine via AbortController & capture-phase key handling

const ArcadeSFX = {
  ctx: null,

  isEnabled() {
    if (typeof state !== 'undefined' && state && state.soundEnabled === false) return false;
    return typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  },

  getContext() {
    if (!this.isEnabled()) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch (_) {
      return null;
    }
  },

  tone(freq, duration = 0.09, type = 'triangle', vol = 0.12, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (_) {}
  },

  // 16-bit SNES/GBA Warm Chiptune Synth SFX (Triangle + Soft Square Harmonies)
  step() { this.tone(330, 0.055, 'triangle', 0.11); },
  queue() { this.tone(440, 0.055, 'triangle', 0.09); this.tone(659.25, 0.045, 'sine', 0.05, 0.01); },
  rotate() {
    this.tone(587.33, 0.07, 'triangle', 0.11, 0);
    this.tone(880, 0.09, 'sine', 0.09, 0.045);
  },
  unlock() {
    this.tone(523.25, 0.09, 'triangle', 0.12, 0);
    this.tone(659.25, 0.1, 'triangle', 0.12, 0.055);
    this.tone(783.99, 0.16, 'sine', 0.12, 0.11);
    this.tone(1046.5, 0.18, 'triangle', 0.09, 0.14);
  },
  push() { this.tone(165, 0.09, 'triangle', 0.12); this.tone(110, 0.08, 'square', 0.04); },
  undo() {
    this.tone(440, 0.07, 'triangle', 0.1, 0);
    this.tone(293.66, 0.1, 'triangle', 0.1, 0.045);
  },
  bump() { this.tone(115, 0.12, 'sawtooth', 0.08); },
  fire() {
    this.tone(520, 0.06, 'sawtooth', 0.07, 0);
    this.tone(260, 0.09, 'triangle', 0.1, 0.025);
  },
  frost() {
    this.tone(880, 0.07, 'sine', 0.09, 0);
    this.tone(1318.5, 0.1, 'triangle', 0.08, 0.035);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.2, 'triangle', 0.12, i * 0.085);
      this.tone(n * 1.5, 0.14, 'sine', 0.05, i * 0.085 + 0.02);
    });
  }
};

const GAME_META = {
  rune_coder: {
    icon: '🌲',
    name: 'นักผจญภัยป่าเอลฟ์',
    biome: '16-Bit Platformer (สไตล์ Mario) • วิ่ง-กระโดด-โหม่งบล็อก-ร่ายเวทย์',
    controls: '⬅️➡️ วิ่ง | Space/⬆️ กระโดด | ⌨️ พิมพ์อักษรร่ายเวทย์'
  },
  crystal_reflector: {
    icon: '🚀',
    name: 'ยานพิฆาตคริสตัล',
    subtitle: '16-Bit Space Shooter • เมาส์บังคับยาน + คลิกซ้ายยิง + คลิกขวาเปิดเกราะ',
    biome: '16-Bit Space Shooter • เมาส์บังคับยาน + คลิกซ้ายยิง + คลิกขวาเปิดเกราะ',
    controls: '🖱️ ขยับเมาส์บิน | คลิกซ้าย ยิงเลเซอร์ | คลิกขวา เปิดเกราะ 🛡️ | ⌨️ พิมพ์ยิงมิสไซล์'
  },
  dungeon_relic: {
    icon: '⛏️',
    name: 'รถรางเหมืองทองคำ',
    biome: '16-Bit Minecart Rush (สไตล์ Donkey Kong) • รถรางซิ่ง-กระโดด-ก้มหลบ-พังประตูรูน',
    controls: 'Space/⬆️ กระโดดข้ามเหว | ⬇️ ก้มหลบหินงอก | ⌨️ พิมพ์อักษรพังประตู'
  },
  wizard_bastion: {
    title: 'ปราสาทจอมเวทพิกเซล',
    name: 'ปราสาทจอมเวทพิกเซล',
    subtitle: '16-Bit Side-View Castle Defense • ลูกศร-เล็งเมาส์-คลิกซ้าย/ขวา-พิมพ์รูน',
    biome: '16-Bit Side-View Castle Defense • ลูกศร-เล็งเมาส์-คลิกซ้าย/ขวา-พิมพ์รูน',
    icon: '🧙‍♂️',
    theme: 'bastion',
    controls: '⬅️➡️ เดิน | ⬆️ กระโดด | 🖱️ซ้าย 🔥 | 🖱️ขวา ❄️ | ⌨️ พิมพ์รูน'
  },
  steam_pipe: {
    title: 'โรงงานท่อไอน้ำ',
    name: 'โรงงานท่อไอน้ำ',
    subtitle: '16-Bit Side-View Puzzle • ต่อท่อแรงดัน & ซ่อมวาล์ว',
    biome: '16-Bit Side-View Puzzle • ต่อท่อแรงดัน & ซ่อมวาล์ว',
    icon: '🔧',
    theme: 'steam',
    controls: '🖱️ คลิกหมุนท่อ | ⌨️ พิมพ์ซ่อมวาล์ว | Space ปล่อยไอน้ำ'
  },
  counterweight_bridge: {
    title: 'สะพานตาชั่งอัศวินจิ๋ว',
    name: 'สะพานตาชั่งอัศวินจิ๋ว',
    subtitle: '16-Bit Side-View Puzzle • ฟิสิกส์สมดุลคานงัด',
    biome: '16-Bit Side-View Puzzle • ฟิสิกส์สมดุลคานงัด',
    icon: '⚖️',
    theme: 'balance',
    controls: '🖱️ คลิกวาง/ย้ายตุ้มน้ำหนัก | ⌨️ พิมพ์ปลดล็อกตุ้ม | Space ทดสอบสะพาน'
  },
  prism_cavern: {
    title: 'ถ้ำผลึกสะท้อนแสง',
    name: 'ถ้ำผลึกสะท้อนแสง',
    subtitle: '16-Bit Side-View Puzzle • หมุนกระจก & ผสมแสง',
    biome: '16-Bit Side-View Puzzle • หมุนกระจก & ผสมแสง',
    icon: '💎',
    theme: 'prism',
    controls: '🖱️ คลิกหมุนกระจก/ปริซึม | ⌨️ พิมพ์เปิดผลึก | Space ยิงลำแสง'
  },
  codebot_steps: {
    title: 'หุ่นยนต์น้อยผจญภัย',
    name: 'หุ่นยนต์น้อยผจญภัย',
    subtitle: '16-Bit Side-View Puzzle • วางบล็อกคำสั่งโค้ดดิ้ง',
    biome: '16-Bit Side-View Puzzle • วางบล็อกคำสั่งโค้ดดิ้ง',
    icon: '🤖',
    theme: 'codebot',
    controls: '🖱️ คลิกวางบล็อกคำสั่ง | ⬅➡⬆ ลูกศร | ⌨️ พิมพ์ปลดประตู | Space รันโค้ด'
  },
  pixel_switchyard: {
    title: 'สถานีรถไฟลอยฟ้า',
    name: 'สถานีรถไฟลอยฟ้า',
    subtitle: '16-Bit Side-View Puzzle • สับราง & คุมสัญญาณไฟ',
    biome: '16-Bit Side-View Puzzle • สับราง & คุมสัญญาณไฟ',
    icon: '🚂',
    theme: 'switchyard',
    controls: '🖱️ คลิกสับรางรถไฟ | ⌨️ พิมพ์เปลี่ยนไฟสัญญาณ | Space ปล่อยรถไฟ'
  },
  splash_bros: {
    title: 'ปืนฉีดน้ำตีลังกา',
    subtitle: '16-Bit Physics Puzzle • กดค้างหมุนเล็ง-ปล่อยยิงดีดตัว',
    biome: 'หาดทราย & แพลอยน้ำ (Splash Flip Bros)',
    icon: '💦',
    theme: 'splash',
    controls: '🖱️/Space กดค้างหมุนเล็ง → ปล่อยยิงดีดตัว | 🖱️ขวา เริ่มด่านใหม่ | ⌨️ พิมพ์อักษรทำลายโล่/เติมน้ำ'
  }
};

const PUZZLE_MODULES = {
  steam_pipe: () => (typeof ArcadePuzzleSteamPipe !== 'undefined' ? ArcadePuzzleSteamPipe : (typeof window !== 'undefined' ? window.ArcadePuzzleSteamPipe : null)),
  counterweight_bridge: () => (typeof ArcadePuzzleCounterweight !== 'undefined' ? ArcadePuzzleCounterweight : (typeof window !== 'undefined' ? window.ArcadePuzzleCounterweight : null)),
  prism_cavern: () => (typeof ArcadePuzzlePrism !== 'undefined' ? ArcadePuzzlePrism : (typeof window !== 'undefined' ? window.ArcadePuzzlePrism : null)),
  codebot_steps: () => (typeof ArcadePuzzleCodeBot !== 'undefined' ? ArcadePuzzleCodeBot : (typeof window !== 'undefined' ? window.ArcadePuzzleCodeBot : null)),
  pixel_switchyard: () => (typeof ArcadePuzzleSwitchyard !== 'undefined' ? ArcadePuzzleSwitchyard : (typeof window !== 'undefined' ? window.ArcadePuzzleSwitchyard : null)),
  splash_bros: () => (typeof ArcadePuzzleSplashBros !== 'undefined' ? ArcadePuzzleSplashBros : (typeof window !== 'undefined' ? window.ArcadePuzzleSplashBros : null))
};

function clientToVirtual(rect, clientX, clientY, vw = 640, vh = 360) {
  if (!rect || !rect.width || !rect.height) {
    return { x: vw / 2, y: vh / 2, inBounds: false };
  }
  const scale = Math.min(rect.width / vw, rect.height / vh);
  const drawW = vw * scale;
  const drawH = vh * scale;
  const offsetX = (rect.left || 0) + (rect.width - drawW) / 2;
  const offsetY = (rect.top || 0) + (rect.height - drawH) / 2;
  const rawX = (clientX - offsetX) / scale;
  const rawY = (clientY - offsetY) / scale;
  const inBounds = rawX >= 0 && rawX <= vw && rawY >= 0 && rawY <= vh;
  const x = Math.max(0, Math.min(vw, rawX));
  const y = Math.max(0, Math.min(vh, rawY));
  return { x, y, inBounds };
}

function resolveTypedChar(e, expectedChars = []) {
  const raw = e.key;
  if (!raw || raw.length !== 1) return null;
  if (expectedChars.includes(raw)) return raw;
  if (typeof getVirtualChar === 'function') {
    const mapped = getVirtualChar(raw);
    if (mapped && expectedChars.includes(mapped)) return mapped;
    if (typeof state !== 'undefined' && state && state.lang === 'TH' && mapped) {
      return mapped;
    }
  }
  return raw;
}

const ArcadeBridge = {
  activeSession: null,
  isLobbyOpen: false,
  abortController: null,
  lobbyAbortController: null,
  animationFrameId: null,
  playbackTimers: [],
  clientToVirtual,

  requestAutoFullscreen(targetEl) {
    if (typeof document === 'undefined') return false;
    if (document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement) {
      return false;
    }
    const candidates = [targetEl, document.documentElement].filter(Boolean);
    for (const el of candidates) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (typeof req === 'function') {
        try {
          const res = req.call(el);
          if (res && typeof res.catch === 'function') {
            res.catch(() => {});
          }
          return true;
        } catch (_) {
          return false;
        }
      }
    }
    return false;
  },

  exitFullscreenSafe() {
    if (typeof document === 'undefined') return false;
    const isFs = Boolean(
      document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement
    );
    if (!isFs) return false;
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (typeof exit !== 'function') return false;
    try {
      const res = exit.call(document);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
      return true;
    } catch (_) {
      return false;
    }
  },

  // Open 2.5D Fantasy Realm Lobby Selector
  openLobby(lessonChars = ['ก', 'ด', 'า', 'ส'], onExit = null) {
    this.closeLobby();
    this.isLobbyOpen = true;

    const chars = (Array.isArray(lessonChars) && lessonChars.length > 0) ? lessonChars : ['ก', 'ด', 'า', 'ส'];
    const previewChips = chars.slice(0, 8).map(c => `<span class="arcade-char-chip">${c}</span>`).join('');

    const overlay = document.createElement('div');
    overlay.id = 'arcade-lobby-overlay';
    overlay.className = 'arcade-overlay';

    overlay.innerHTML = `
      <div class="arcade-modal arcade-lobby-card">
        <div class="arcade-header">
          <div class="arcade-title">
            <span>🕹️</span>
            <div>
              <div>หอคอยประลองปัญญา 16-BIT RPG (SNES PIXEL ARCADE)</div>
              <div class="arcade-subtitle">เลือกดินแดนพิกเซล 16-bit เต็มจอ เพื่อฝึกตรรกะ การคิดวิเคราะห์ เมาส์ และอักขระบทเรียน</div>
            </div>
          </div>
          <button type="button" id="arcade-lobby-close" class="arcade-close-btn" aria-label="ปิด">✕</button>
        </div>

        <div class="arcade-lobby-banner">
          <div class="arcade-lesson-chars">
            <span>✨ อักขระเวทมนตร์ประจำบทนี้:</span>
            ${previewChips}
          </div>
          <span class="arcade-pill arcade-pill--stage">🎲 สุ่มด่านใหม่ไม่ซ้ำทุกครั้ง</span>
        </div>

        <div class="arcade-lobby-body">
          <div class="arcade-section-title">
            <span>🎮 โหมดแอ็กชัน-ผจญภัย 16-Bit (4 เกม)</span>
          </div>
          <div class="arcade-grid">
            <!-- Game 1: Elven Mario Platformer -->
            <div class="arcade-card arcade-card--elven" data-game="rune_coder">
              <span class="arcade-badge">16-BIT PLATFORMER</span>
              <div class="arcade-icon-pedestal">🌲</div>
              <div class="arcade-name">นักผจญภัยป่าเอลฟ์</div>
              <div class="arcade-biome">16-Bit Platformer (สไตล์ Mario)</div>
              <div class="arcade-desc">วิ่ง-กระโดด-โหม่งบล็อก ? เก็บเหรียญ และพิมพ์อักษรร่ายเวทย์ปราบสไลม์เข้าธงเส้นชัย!</div>
              <div class="arcade-tag">⬅➡ + Space + พิมพ์อักษร</div>
            </div>

            <!-- Game 2: Crystal Space Shooter (Gradius) -->
            <div class="arcade-card arcade-card--crystal" data-game="crystal_reflector">
              <span class="arcade-badge">16-BIT SPACE SHOOTER</span>
              <div class="arcade-icon-pedestal">🚀</div>
              <div class="arcade-name">ยานพิฆาตคริสตัล</div>
              <div class="arcade-biome">16-Bit Space Shooter • เมาส์บังคับยาน + คลิกซ้ายยิง + คลิกขวาเปิดเกราะ</div>
              <div class="arcade-desc">ขยับเมาส์บังคับยานหลบอุกกาบาต คลิกซ้ายยิงเลเซอร์ คลิกขวาเปิดเกราะพลังงาน และพิมพ์อักษรปล่อยมิสไซล์!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ ขยับเมาส์</span>
                <span class="arcade-tag">🖱️ คลิกซ้าย/ขวา</span>
                <span class="arcade-tag">⌨️ คีย์บอร์ด</span>
              </div>
            </div>

            <!-- Game 3: Minecart Rush (Donkey Kong) -->
            <div class="arcade-card arcade-card--temple" data-game="dungeon_relic">
              <span class="arcade-badge">16-BIT MINECART RUSH</span>
              <div class="arcade-icon-pedestal">⛏️</div>
              <div class="arcade-name">รถรางเหมืองทองคำ</div>
              <div class="arcade-biome">16-Bit Minecart Rush (สไตล์ Donkey Kong)</div>
              <div class="arcade-desc">ซิ่งรถรางกระโดดข้ามเหว ก้มหลบหินงอก และพิมพ์อักษรพังประตูรูนทองคำสู่ทางออกเหมือง!</div>
              <div class="arcade-tag">Space/⬆ กระโดด + ⬇ ก้ม + พิมพ์อักษร</div>
            </div>

            <!-- Game 4: Pixel Wizard's Bastion (Side-View Castle Defense) -->
            <div class="arcade-card arcade-card--bastion" data-game="wizard_bastion">
              <span class="arcade-badge">16-BIT CASTLE DEFENSE</span>
              <div class="arcade-icon-pedestal">🧙‍♂️</div>
              <div class="arcade-name">ปราสาทจอมเวทพิกเซล</div>
              <div class="arcade-biome">16-Bit Side-View Castle Defense</div>
              <div class="arcade-desc">วิ่งกระโดดบนสะพานปราสาท เล็งเมาส์คลิกซ้ายยิงไฟ คลิกขวาแช่แข็ง และพิมพ์อักษรรูน!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">⬅➡⬆ ลูกศร</span>
                <span class="arcade-tag">🖱️ เมาส์ ซ้าย/ขวา</span>
                <span class="arcade-tag">⌨️ พิมพ์รูน</span>
              </div>
            </div>
          </div>

          <div class="arcade-section-title arcade-section-title--puzzle">
            <span>🧩 โหมดฝึกคิดวิเคราะห์ Puzzle 16-Bit (6 เกม)</span>
          </div>
          <div class="arcade-grid arcade-grid--puzzle">
            <!-- Puzzle 1: Steam Pipe Factory -->
            <div class="arcade-card arcade-card--steam" data-game="steam_pipe">
              <span class="arcade-badge">16-BIT PUZZLE</span>
              <div class="arcade-icon-pedestal">🔧</div>
              <div class="arcade-name">โรงงานท่อไอน้ำ</div>
              <div class="arcade-biome">ต่อท่อแรงดัน & ซ่อมวาล์ว</div>
              <div class="arcade-desc">คลิกหมุนท่อไอน้ำเชื่อมหม้อต้มสู่เครื่องจักร และพิมพ์อักษรซ่อมวาล์วรั่วให้สำเร็จ!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ คลิกหมุนท่อ</span>
                <span class="arcade-tag">⌨️ พิมพ์ซ่อมวาล์ว</span>
              </div>
            </div>

            <!-- Puzzle 2: Counterweight Bridge -->
            <div class="arcade-card arcade-card--balance" data-game="counterweight_bridge">
              <span class="arcade-badge">16-BIT PUZZLE</span>
              <div class="arcade-icon-pedestal">⚖️</div>
              <div class="arcade-name">สะพานตาชั่งอัศวินจิ๋ว</div>
              <div class="arcade-biome">ฟิสิกส์สมดุลคานงัด</div>
              <div class="arcade-desc">คำนวณโมเมนต์วางตุ้มน้ำหนักถ่วงสมดุลสะพาน พิมพ์ปลดล็อกตุ้ม แล้วส่งอัศวินข้ามฝั่ง!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ วางตุ้มน้ำหนัก</span>
                <span class="arcade-tag">⌨️ พิมพ์ปลดล็อก</span>
              </div>
            </div>

            <!-- Puzzle 3: Prism Cavern -->
            <div class="arcade-card arcade-card--prism" data-game="prism_cavern">
              <span class="arcade-badge">16-BIT PUZZLE</span>
              <div class="arcade-icon-pedestal">💎</div>
              <div class="arcade-name">ถ้ำผลึกสะท้อนแสง</div>
              <div class="arcade-biome">หมุนกระจก & ผสมแสง</div>
              <div class="arcade-desc">คลิกหมุนกระจกและปริซึมสะท้อนลำแสงสีสู่คริสตัลเป้าหมาย พร้อมพิมพ์อักษรเปิดประตูผลึก!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ หมุนกระจก</span>
                <span class="arcade-tag">⌨️ พิมพ์เปิดผลึก</span>
              </div>
            </div>

            <!-- Puzzle 4: CodeBot Steps -->
            <div class="arcade-card arcade-card--codebot" data-game="codebot_steps">
              <span class="arcade-badge">16-BIT PUZZLE</span>
              <div class="arcade-icon-pedestal">🤖</div>
              <div class="arcade-name">หุ่นยนต์น้อยผจญภัย</div>
              <div class="arcade-biome">วางบล็อกคำสั่งโค้ดดิ้ง</div>
              <div class="arcade-desc">วางลำดับบล็อกคำสั่งเดิน-กระโดด-กดสวิตช์ พิมพ์อักษรปลดประตู แล้วกดรันโค้ดพาหุ่นยนต์ถึงธง!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ บล็อกโค้ด</span>
                <span class="arcade-tag">⌨️ พิมพ์ปลดประตู</span>
              </div>
            </div>

            <!-- Puzzle 5: Pixel Switchyard -->
            <div class="arcade-card arcade-card--switchyard" data-game="pixel_switchyard">
              <span class="arcade-badge">16-BIT PUZZLE</span>
              <div class="arcade-icon-pedestal">🚂</div>
              <div class="arcade-name">สถานีรถไฟลอยฟ้า</div>
              <div class="arcade-biome">สับราง & คุมสัญญาณไฟ</div>
              <div class="arcade-desc">คลิกสับรางรถไฟและพิมพ์อักษรเปลี่ยนสัญญาณไฟ นำรถไฟทุกขบวนเข้าสถานีสีที่ถูกต้อง!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️ สับรางรถไฟ</span>
                <span class="arcade-tag">⌨️ พิมพ์สัญญาณไฟ</span>
              </div>
            </div>

            <!-- Puzzle 6: Splash Flip Bros -->
            <div class="arcade-card arcade-card--splash" data-game="splash_bros">
              <span class="arcade-badge">16-BIT PHYSICS</span>
              <div class="arcade-icon-pedestal">💦</div>
              <div class="arcade-name">ปืนฉีดน้ำตีลังกา</div>
              <div class="arcade-biome">ฟิสิกส์แรงถีบ & ถังน้ำระเบิด</div>
              <div class="arcade-desc">กดค้างคลิกซ้าย/Space เพื่อหมุนเล็ง ปล่อยยิงดีดตัวข้ามแพ ยิงถังน้ำและพิมพ์อักษรทำลายโล่!</div>
              <div class="arcade-skill-badges">
                <span class="arcade-tag">🖱️/Space กดค้าง-ปล่อย</span>
                <span class="arcade-tag">⌨️ พิมพ์เติมน้ำ/โล่</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const closeBtn = document.getElementById('arcade-lobby-close');
    if (closeBtn) {
      closeBtn.onclick = () => {
        this.exitFullscreenSafe();
        this.closeLobby();
        if (typeof onExit === 'function') onExit();
      };
    }

    if (typeof AbortController !== 'undefined' && typeof window !== 'undefined' && window.addEventListener) {
      this.lobbyAbortController = new AbortController();
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') {
          e.stopImmediatePropagation();
          this.exitFullscreenSafe();
          this.closeLobby();
          if (typeof onExit === 'function') onExit();
        }
      }, { signal: this.lobbyAbortController.signal, capture: true });
    }

    const cards = overlay.querySelectorAll('.arcade-card');
    cards.forEach(card => {
      card.onclick = () => {
        const gameKey = card.getAttribute('data-game');
        this.closeLobby();
        this.launchGame(gameKey, chars, onExit);
      };
    });
  },

  closeLobby() {
    this.isLobbyOpen = false;
    if (this.lobbyAbortController) {
      this.lobbyAbortController.abort();
      this.lobbyAbortController = null;
    }
    const existing = document.getElementById('arcade-lobby-overlay');
    if (existing) existing.remove();
  },

  clearPlaybackTimers() {
    this.playbackTimers.forEach(id => clearTimeout(id));
    this.playbackTimers = [];
  },

  // Launch 2.5D MMORPG Puzzle Game Session
  launchGame(gameKey, lessonChars, onExit) {
    this.dispose({ keepFullscreen: true });

    const Core = typeof ArcadeCore !== 'undefined' ? ArcadeCore : (typeof window !== 'undefined' ? window.ArcadeCore : null);
    const Platformer = typeof ArcadePlatformer !== 'undefined' ? ArcadePlatformer : (typeof window !== 'undefined' ? window.ArcadePlatformer : null);
    const MouseQuest = typeof ArcadeMouseQuest !== 'undefined' ? ArcadeMouseQuest : (typeof window !== 'undefined' ? window.ArcadeMouseQuest : null);
    const View = typeof ArcadeView !== 'undefined' ? ArcadeView : (typeof window !== 'undefined' ? window.ArcadeView : null);
    const puzzleModEntry = PUZZLE_MODULES[gameKey];
    const puzzleMod = typeof puzzleModEntry === 'function' ? puzzleModEntry() : puzzleModEntry;

    if ((!Core && !Platformer && !MouseQuest && !puzzleMod) || !View) {
      if (typeof alert === 'function') alert('⚠️ ไม่พบเอนจินเกม กำลังโหลดข้อมูล กรุณาลองใหม่อีกครั้ง');
      return;
    }

    const chars = (Array.isArray(lessonChars) && lessonChars.length > 0) ? lessonChars : ['ก', 'ด', 'า', 'ส'];
    let game;
    let activePuzzleMod = null;
    if (puzzleMod && typeof puzzleMod.createGame === 'function') {
      game = puzzleMod.createGame(chars, 1);
      activePuzzleMod = puzzleMod;
    } else if (gameKey === 'wizard_bastion' && MouseQuest && typeof MouseQuest.createGame === 'function') {
      game = MouseQuest.createGame(chars, 1);
    } else if (['rune_coder', 'crystal_reflector', 'dungeon_relic'].includes(gameKey) && Platformer && typeof Platformer.createGame === 'function') {
      game = Platformer.createGame(gameKey, { lessonChars: chars, stage: 1 });
    } else if (gameKey === 'rune_coder') {
      game = Core.createRuneCoder({ lessonChars: chars, stage: 1, random: true });
    } else if (gameKey === 'crystal_reflector') {
      game = Core.createCrystalReflector({ lessonChars: chars, stage: 1, random: true });
    } else if (gameKey === 'dungeon_relic') {
      game = Core.createDungeonRelic({ lessonChars: chars, stage: 1, random: true });
    }

    if (!game) return;

    const meta = GAME_META[gameKey] || GAME_META.rune_coder;
    const container = document.createElement('div');
    container.id = 'arcade-game-container';
    container.className = 'arcade-overlay arcade-overlay--stage';

    container.innerHTML = `
      <div class="arcade-modal arcade-modal--stage">
        <div class="arcade-header">
          <div class="arcade-title">
            <span>${meta.icon}</span>
            <div>
              <div>${meta.name} (16-BIT)</div>
              <div class="arcade-subtitle">${meta.biome}</div>
            </div>
          </div>
          <div class="arcade-header-actions">
            <span id="arcade-stage-pill" class="arcade-pill arcade-pill--stage">ด่านที่ ${game.stage}</span>
            <span id="arcade-stars-pill" class="arcade-pill arcade-pill--stars">⭐ 0</span>
            <button type="button" id="arcade-btn-reset" class="arcade-action-btn" title="เริ่มด่านนี้ใหม่">🔄 รีเซ็ต</button>
            <button type="button" id="arcade-btn-shuffle" class="arcade-action-btn" title="สุ่มด่านใหม่">🎲 ด่านใหม่</button>
            <button type="button" id="arcade-btn-fullscreen" class="arcade-action-btn" title="สลับเต็มจอมอนิเตอร์">⛶ เต็มจอ</button>
            <button type="button" id="arcade-btn-lobby" class="arcade-action-btn" title="กลับหน้ารวมเกม">🏠 เปลี่ยนเกม</button>
            <button type="button" id="arcade-game-exit" class="arcade-close-btn" aria-label="ออกจากเกม">✕</button>
          </div>
        </div>
        <div id="arcade-viewport" class="arcade-viewport-container">
          <canvas id="arcade-canvas" width="640" height="360" class="arcade-canvas"></canvas>
        </div>
      </div>
    `;

    document.body.appendChild(container);
    this.requestAutoFullscreen(container);

    const canvas = document.getElementById('arcade-canvas');
    const view = new View(canvas);
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 1.25) : 1;
    if (typeof view.resize === 'function') {
      view.resize(640, 360, dpr);
    }

    const session = {
      game,
      view,
      gameKey,
      activePuzzleMod,
      clearedCount: 0,
      isPlayingBack: false,
      victoryShown: false
    };
    this.activeSession = session;

    const syncAimCursor = () => {
      if (!canvas || !canvas.classList) return;
      if ((game.mode === 'mouse_arcade' || game.submode === 'shmup_shooter') && game.status === 'playing') {
        canvas.classList.add('arcade-canvas--aim');
      } else {
        canvas.classList.remove('arcade-canvas--aim');
      }
    };
    syncAimCursor();

    const updateHeaderPills = () => {
      const stagePill = document.getElementById('arcade-stage-pill');
      const starsPill = document.getElementById('arcade-stars-pill');
      if (stagePill) stagePill.textContent = `ด่านที่ ${game.stage}`;
      if (starsPill) starsPill.textContent = `⭐ ${session.clearedCount}`;
    };

    const removeVictoryOverlay = () => {
      const vo = document.getElementById('arcade-victory-overlay');
      if (vo) vo.remove();
      session.victoryShown = false;
    };

    const advanceToNextStage = () => {
      this.clearPlaybackTimers();
      session.isPlayingBack = false;
      removeVictoryOverlay();
      game.nextStage();
      view.resetVisuals();
      updateHeaderPills();
      syncAimCursor();
      ArcadeSFX.unlock();
    };

    const showVictoryOverlay = () => {
      if (session.victoryShown) return;
      session.victoryShown = true;
      session.clearedCount++;
      updateHeaderPills();
      syncAimCursor();
      view.spawnVictoryConfetti();
      ArcadeSFX.victory();

      const viewport = document.getElementById('arcade-viewport');
      if (!viewport || typeof document.createElement !== 'function') return;

      const vo = document.createElement('div');
      vo.id = 'arcade-victory-overlay';
      vo.className = 'arcade-victory-overlay';
      vo.innerHTML = `
        <div class="arcade-victory-card">
          <div style="font-size: 2.6rem; margin-bottom: 0.25rem;">🏆</div>
          <div class="arcade-victory-title">ผ่านด่านที่ ${game.stage} สำเร็จ!</div>
          <div class="arcade-victory-sub">ยอดเยี่ยมมาก! พร้อมลุยด่านสุ่มใหม่ที่ท้าทายกว่าเดิมหรือยัง?</div>
          <div class="arcade-victory-actions">
            <button type="button" id="arcade-next-stage-btn" class="arcade-btn-primary">ด่านถัดไป ➡️ (Spacebar)</button>
            <button type="button" id="arcade-win-lobby-btn" class="arcade-btn-secondary">🏰 เปลี่ยนเกม</button>
          </div>
        </div>
      `;
      viewport.appendChild(vo);

      const nextBtn = document.getElementById('arcade-next-stage-btn');
      if (nextBtn) nextBtn.onclick = advanceToNextStage;
      const lobbyBtn = document.getElementById('arcade-win-lobby-btn');
      if (lobbyBtn) {
        lobbyBtn.onclick = () => {
          this.dispose({ keepFullscreen: true });
          this.openLobby(chars, onExit);
        };
      }
    };

    const resetCurrentStage = () => {
      this.clearPlaybackTimers();
      session.isPlayingBack = false;
      removeVictoryOverlay();
      game.reset();
      view.resetVisuals();
      syncAimCursor();
      ArcadeSFX.undo();
    };

    const shuffleStage = () => {
      this.clearPlaybackTimers();
      session.isPlayingBack = false;
      removeVictoryOverlay();
      if (typeof game.randomizeStage === 'function') game.randomizeStage();
      else if (typeof game.nextStage === 'function') game.nextStage();
      else if (typeof game.reset === 'function') game.reset();
      view.resetVisuals();
      updateHeaderPills();
      syncAimCursor();
      ArcadeSFX.rotate();
    };

    // Animated step-by-step playback for Rune Coder
    const runRuneCoderPlayback = () => {
      if (session.isPlayingBack || game.queue.length === 0) return;
      const result = game.execute();
      const trace = result.trace || [];

      // Rewind game state visually to start and replay step-by-step
      game.resetPositionOnly();
      game.status = 'executing';
      session.isPlayingBack = true;
      view.activeStepIndex = -1;

      const stepMs = 135;
      trace.forEach((step, idx) => {
        const timerId = setTimeout(() => {
          if (this.activeSession !== session) return;
          view.activeStepIndex = step.stepIndex;

          if (step.hero) {
            game.hero = { ...step.hero };
          }
          if (step.gatesState && game.gates) {
            game.gates.forEach((g, gi) => { g.unlocked = Boolean(step.gatesState[gi]); });
          }

          const heroPt = view.gridToScreen(game.hero.x, game.hero.y);
          if (step.event === 'move') {
            ArcadeSFX.step();
            view.spawnBurst(heroPt.x, heroPt.y + 10, '#86efac', 4, 1.4);
          } else if (step.event === 'unlock' && step.unlockedGate) {
            const gp = view.gridToScreen(step.unlockedGate.x, step.unlockedGate.y);
            ArcadeSFX.unlock();
            view.spawnRing(gp.x, gp.y, '#f472b6', 54);
            view.spawnBurst(gp.x, gp.y, '#fde047', 18, 3.6);
            view.spawnPopup(gp.x, gp.y - 24, `✨ ปลดรูน '${step.unlockedGate.char}'!`, '#f9a8d4');
          } else if (step.event === 'wall_hit' || step.event === 'locked_gate') {
            ArcadeSFX.bump();
            view.triggerShake(8, 16);
            view.spawnBurst(heroPt.x, heroPt.y, '#ef4444', 14, 3.0);
            const msg = step.event === 'locked_gate' ? '🔒 ประตูยังล็อกอยู่!' : '💥 ชนสิ่งกีดขวาง!';
            view.spawnPopup(heroPt.x, heroPt.y - 24, msg, '#fca5a5');
          }
        }, idx * stepMs);
        this.playbackTimers.push(timerId);
      });

      const finishTimer = setTimeout(() => {
        if (this.activeSession !== session) return;
        session.isPlayingBack = false;
        view.activeStepIndex = -1;
        if (result.success) {
          game.status = 'won';
          showVictoryOverlay();
        } else {
          game.status = 'failed';
          if (result.reason === 'not_reached') {
            ArcadeSFX.bump();
            const hp = view.gridToScreen(game.hero.x, game.hero.y);
            view.spawnPopup(hp.x, hp.y - 24, 'ยังเดินไม่ถึงประตูวาร์ป!', '#fde047');
          }
        }
      }, trace.length * stepMs + 100);
      this.playbackTimers.push(finishTimer);
    };

    // Header button hooks
    const resetBtn = document.getElementById('arcade-btn-reset');
    if (resetBtn) resetBtn.onclick = resetCurrentStage;
    const shuffleBtn = document.getElementById('arcade-btn-shuffle');
    if (shuffleBtn) shuffleBtn.onclick = shuffleStage;
    const isFullscreenActive = () => (
      typeof document !== 'undefined' &&
      Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement)
    );
    const syncFullscreenBtn = () => {
      const btn = document.getElementById('arcade-btn-fullscreen');
      if (!btn) return;
      btn.textContent = isFullscreenActive() ? '⤢ ย่อจอ' : '⛶ เต็มจอ';
    };

    const fsBtn = document.getElementById('arcade-btn-fullscreen');
    if (fsBtn) {
      fsBtn.onclick = () => {
        if (isFullscreenActive()) {
          this.exitFullscreenSafe();
        } else {
          this.requestAutoFullscreen(container);
        }
        syncFullscreenBtn();
      };
    }
    const lobbyBtn = document.getElementById('arcade-btn-lobby');
    if (lobbyBtn) {
      lobbyBtn.onclick = () => {
        this.dispose({ keepFullscreen: true });
        this.openLobby(chars, onExit);
      };
    }
    const exitBtn = document.getElementById('arcade-game-exit');
    if (exitBtn) {
      exitBtn.onclick = () => {
        this.exitFullscreenSafe();
        this.dispose();
        if (typeof onExit === 'function') onExit();
      };
    }

    // Bind isolated capture-phase keyboard listener
    this.abortController = new AbortController();
    const { signal } = this.abortController;
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('fullscreenchange', syncFullscreenBtn, { signal });
      document.addEventListener('webkitfullscreenchange', syncFullscreenBtn, { signal });
    }
    syncFullscreenBtn();
    const keysHeld = { left: false, right: false, up: false, down: false, jump: false, fire: false };

    if (game.mode === 'mouse_arcade' && canvas && typeof canvas.addEventListener === 'function') {
      const getVirtualPos = (e) => {
        const rect = typeof canvas.getBoundingClientRect === 'function'
          ? canvas.getBoundingClientRect()
          : { left: 0, top: 0, width: game.width || 640, height: game.height || 360 };
        return this.clientToVirtual(rect, e.clientX, e.clientY, game.width || 640, game.height || 360);
      };

      canvas.addEventListener('mousemove', (e) => {
        const pos = getVirtualPos(e);
        if (typeof game.setAim === 'function') game.setAim(pos.x, pos.y, pos.inBounds);
      }, { signal });

      canvas.addEventListener('mouseleave', () => {
        if (typeof game.setAim === 'function') {
          const cx = game.crosshair ? game.crosshair.x : 320;
          const cy = game.crosshair ? game.crosshair.y : 180;
          game.setAim(cx, cy, false);
        }
      }, { signal });

      canvas.addEventListener('mousedown', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.button === 1) return;
        if (e.button !== 0 && e.button !== 2) return;
        if (game.status !== 'playing') return;
        const pos = getVirtualPos(e);
        if (typeof game.setAim === 'function') game.setAim(pos.x, pos.y, pos.inBounds);
        if (typeof game.handleMouseAction === 'function') {
          game.handleMouseAction(e.button, pos.x, pos.y, { shiftKey: Boolean(e.shiftKey) });
        }
      }, { signal });

      canvas.addEventListener('contextmenu', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
      }, { signal });
    }

    if ((game.submode === 'shmup_shooter' || gameKey === 'crystal_reflector') && canvas && typeof canvas.addEventListener === 'function') {
      const getShmupVirtualPos = (e) => {
        const rect = typeof canvas.getBoundingClientRect === 'function'
          ? canvas.getBoundingClientRect()
          : { left: 0, top: 0, width: 640, height: 360 };
        return ArcadeBridge.clientToVirtual(rect, e.clientX, e.clientY, 640, 360);
      };

      canvas.addEventListener('mousemove', (e) => {
        const pos = getShmupVirtualPos(e);
        if (typeof game.setPointer === 'function') game.setPointer(pos.x, pos.y, pos.inBounds);
      }, { signal });

      canvas.addEventListener('mouseleave', () => {
        if (typeof game.setPointer === 'function') {
          const px = game.pointer ? game.pointer.x : 140;
          const py = game.pointer ? game.pointer.y : 180;
          game.setPointer(px, py, false);
        }
      }, { signal });

      canvas.addEventListener('mousedown', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.button === 1) return;
        if (e.button !== 0 && e.button !== 2) return;
        if (game.status !== 'playing') return;
        const pos = getShmupVirtualPos(e);
        if (typeof game.setPointer === 'function') game.setPointer(pos.x, pos.y, pos.inBounds);
        if (typeof game.handleMouseAction === 'function') {
          const res = game.handleMouseAction(e.button, pos.x, pos.y, { shiftKey: Boolean(e.shiftKey) });
          if (res && res.action === 'fire' && res.fired) {
            ArcadeSFX.fire();
          } else if (res && res.action === 'shield' && res.activated) {
            ArcadeSFX.frost();
            if (typeof view.spawnRing === 'function') {
              const camX = game.camX !== undefined ? game.camX : (game.cameraX || 0);
              const hx = game.hero ? Math.round(game.hero.x - camX + (game.hero.w || 28) / 2) : pos.x;
              const hy = game.hero ? Math.round(game.hero.y + (game.hero.h || 24) / 2) : pos.y;
              view.spawnRing(hx, hy, '#38bdf8', 38);
            }
          }
        }
      }, { signal });

      canvas.addEventListener('contextmenu', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
      }, { signal });
    }

    if (game.mode === 'puzzle_16bit' && canvas && typeof canvas.addEventListener === 'function') {
      const getPuzzleVirtualPos = (e) => {
        const rect = typeof canvas.getBoundingClientRect === 'function'
          ? canvas.getBoundingClientRect()
          : { left: 0, top: 0, width: game.width || 640, height: game.height || 360 };
        return ArcadeBridge.clientToVirtual(rect, e.clientX, e.clientY, game.width || 640, game.height || 360);
      };

      canvas.addEventListener('mousemove', (e) => {
        const pos = getPuzzleVirtualPos(e);
        if (typeof game.setPointer === 'function') game.setPointer(pos.x, pos.y, pos.inBounds);
      }, { signal });

      canvas.addEventListener('mouseleave', () => {
        if (typeof game.setPointer === 'function') {
          const px = game.pointer ? game.pointer.x : 320;
          const py = game.pointer ? game.pointer.y : 180;
          game.setPointer(px, py, false);
        }
      }, { signal });

      canvas.addEventListener('mousedown', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.button === 1) return;
        if (e.button !== 0 && e.button !== 2) return;
        if (game.status !== 'playing') return;
        const pos = getPuzzleVirtualPos(e);
        if (typeof game.setPointer === 'function') game.setPointer(pos.x, pos.y, pos.inBounds);
        if (typeof game.handleMouseAction === 'function') {
          game.handleMouseAction(e.button, pos.x, pos.y, { shiftKey: Boolean(e.shiftKey) });
        }
      }, { signal });

      canvas.addEventListener('contextmenu', (e) => {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
      }, { signal });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0 && typeof game.handlePressRelease === 'function') {
          game.handlePressRelease();
        }
      }, { signal });
    }

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft') keysHeld.left = false;
      else if (e.code === 'ArrowRight') keysHeld.right = false;
      else if (e.code === 'ArrowUp') { keysHeld.up = false; keysHeld.jump = false; }
      else if (e.code === 'ArrowDown') keysHeld.down = false;
      else if (e.code === 'Space') {
        keysHeld.jump = false;
        keysHeld.fire = false;
        if (game.mode === 'puzzle_16bit' && typeof game.handlePressRelease === 'function') {
          game.handlePressRelease();
        }
      } else if (e.code === 'Enter') {
        if (game.mode === 'puzzle_16bit' && typeof game.handlePressRelease === 'function') {
          game.handlePressRelease();
        }
      }
    }, { signal, capture: true });

    window.addEventListener('keydown', (e) => {
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
      }

      if (e.code === 'Escape') {
        this.exitFullscreenSafe();
        this.dispose();
        if (typeof onExit === 'function') onExit();
        return;
      }

      if (game.status === 'won') {
        if (e.code === 'Space' || e.code === 'Enter') {
          advanceToNextStage();
        }
        return;
      }

      // ---------------------------------------------
      // 16-bit Side-View Puzzle Mode Controls (5 Puzzle Games)
      // ---------------------------------------------
      if (game.mode === 'puzzle_16bit') {
        if (game.status === 'lost') {
          if (e.code === 'Space' || e.code === 'Enter') {
            resetCurrentStage();
          }
          return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space', 'Backspace'].includes(e.code) ||
            ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Backspace'].includes(e.key)) {
          if (typeof game.handleKeyAction === 'function') {
            game.handleKeyAction(e.key || e.code);
          }
          return;
        }
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const expected = Array.isArray(game.lessonChars) ? game.lessonChars : [];
          const ch = resolveTypedChar(e, expected);
          if (ch && typeof game.castSpell === 'function') {
            game.castSpell(ch);
          }
        }
        return;
      }

      // ---------------------------------------------
      // 16-bit Mouse + Keyboard Arcade Controls (Pixel Wizard's Bastion)
      // ---------------------------------------------
      if (game.mode === 'mouse_arcade') {
        if (game.status === 'lost') {
          if (e.code === 'Space' || e.code === 'Enter') {
            resetCurrentStage();
          }
          return;
        }
        if (e.code === 'ArrowLeft') { keysHeld.left = true; return; }
        if (e.code === 'ArrowRight') { keysHeld.right = true; return; }
        if (e.code === 'ArrowUp') { keysHeld.up = true; return; }
        if (e.code === 'ArrowDown') { keysHeld.down = true; return; }

        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const runeChars = (game.enemies || [])
            .filter(en => en.alive)
            .map(en => (Array.isArray(en.chars) && en.chars[en.charIndex] ? en.chars[en.charIndex] : en.char))
            .filter(Boolean);
          const expected = runeChars.length > 0 ? runeChars : (game.lessonChars || []);
          const ch = resolveTypedChar(e, expected);
          if (ch && typeof game.castSpell === 'function') {
            game.castSpell(ch);
          }
        }
        return;
      }

      // ---------------------------------------------
      // 16-bit Side-Scrolling Platformer / Shmup / Minecart Controls
      // ---------------------------------------------
      if (game.mode === 'platformer') {
        if (game.status === 'lost') {
          if (e.code === 'Space' || e.code === 'Enter') {
            resetCurrentStage();
          }
          return;
        }
        if (e.code === 'ArrowLeft') { keysHeld.left = true; return; }
        if (e.code === 'ArrowRight') { keysHeld.right = true; return; }
        if (e.code === 'ArrowUp') { keysHeld.up = true; keysHeld.jump = true; return; }
        if (e.code === 'ArrowDown') { keysHeld.down = true; return; }
        if (e.code === 'Space') { keysHeld.jump = true; keysHeld.fire = true; return; }

        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const targetList = game.enemies || game.targets || [];
          const activeChars = targetList
            .filter(t => !t.defeated && t.alive !== false && t.char)
            .map(t => t.char);
          const ch = resolveTypedChar(e, activeChars);
          if (ch) {
            const cast = game.castSpell(ch);
            if (cast && cast.hit && cast.target) {
              const camX = game.camX !== undefined ? game.camX : (game.cameraX || 0);
              const sx = Math.round(cast.target.x - camX + (cast.target.w || 26) / 2);
              const sy = Math.round(cast.target.y + (cast.target.h || 26) / 2);
              ArcadeSFX.unlock();
              view.spawnRing(sx, sy, '#fde047', 34);
              view.spawnBurst(sx, sy, '#f472b6', 14, 3.2);
              view.spawnPopup(sx, sy - 16, `✨ '${ch}' +100`, '#fde047');
            }
          }
        }
        return;
      }

      if (session.isPlayingBack) return;

      // ---------------------------------------------
      // Game 1: Rune Coder (Elven Glade)
      // ---------------------------------------------
      if (game.type === 'rune_coder') {
        if (game.status === 'failed') {
          if (e.code === 'Space' || e.code === 'Backspace') {
            game.resetPositionOnly();
            if (e.code === 'Backspace') game.removeLastCommand();
            ArcadeSFX.undo();
          }
          return;
        }
        if (e.code === 'ArrowUp') { game.addCommand('move_up'); ArcadeSFX.queue(); }
        else if (e.code === 'ArrowDown') { game.addCommand('move_down'); ArcadeSFX.queue(); }
        else if (e.code === 'ArrowLeft') { game.addCommand('move_left'); ArcadeSFX.queue(); }
        else if (e.code === 'ArrowRight') { game.addCommand('move_right'); ArcadeSFX.queue(); }
        else if (e.code === 'Backspace') { game.removeLastCommand(); ArcadeSFX.undo(); }
        else if (e.code === 'Space') {
          if (game.queue.length > 0) runRuneCoderPlayback();
        } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const gateChars = (game.gates || []).map(g => g.char);
          const ch = resolveTypedChar(e, gateChars);
          if (ch) {
            game.addCharCommand(ch);
            ArcadeSFX.queue();
          }
        }
      }

      // ---------------------------------------------
      // Game 2: Crystal Reflector (Astral Spire)
      // ---------------------------------------------
      else if (game.type === 'crystal_reflector') {
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          const dir = e.code.replace('Arrow', '').toLowerCase();
          if (game.moveHero(dir)) {
            ArcadeSFX.step();
          } else {
            ArcadeSFX.bump();
            view.triggerShake(3, 6);
          }
        } else if (e.code === 'Space') {
          const rotated = game.interactSpacebar();
          if (rotated) {
            const mp = view.gridToScreen(rotated.x, rotated.y);
            ArcadeSFX.rotate();
            view.spawnRing(mp.x, mp.y, '#38bdf8', 38);
            view.spawnBurst(mp.x, mp.y, '#e0f2fe', 10, 2.5);
          } else {
            ArcadeSFX.bump();
          }
        } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const ch = resolveTypedChar(e, [game.obelisk.char]);
          if (ch && game.typeChar(ch)) {
            const op = view.gridToScreen(game.obelisk.x, game.obelisk.y);
            view.spawnRing(op.x, op.y, '#34d399', 64);
            view.spawnBurst(op.x, op.y, '#fde047', 22, 4.0);
            view.spawnPopup(op.x, op.y - 30, '⚡ พลังเต็มพิกัด!', '#a7f3d0');
            showVictoryOverlay();
          }
        }
      }

      // ---------------------------------------------
      // Game 3: Dungeon Relic (Ancient Sun Temple)
      // ---------------------------------------------
      else if (game.type === 'dungeon_relic') {
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          const dir = e.code.replace('Arrow', '').toLowerCase();
          const prevChests = game.chests.map(c => `${c.x},${c.y}`);
          if (game.moveHero(dir)) {
            const pushedIdx = game.chests.findIndex((c, i) => `${c.x},${c.y}` !== prevChests[i]);
            if (pushedIdx >= 0) {
              const cp = view.gridToScreen(game.chests[pushedIdx].x, game.chests[pushedIdx].y);
              ArcadeSFX.push();
              view.spawnBurst(cp.x, cp.y + 10, '#fcd34d', 8, 2.2);
            } else {
              ArcadeSFX.step();
            }
            if (game.status === 'won') {
              showVictoryOverlay();
            }
          } else {
            ArcadeSFX.bump();
            view.triggerShake(4, 7);
          }
        } else if (e.code === 'Space') {
          if (game.interactSpacebar()) {
            const hp = view.gridToScreen(game.hero.x, game.hero.y);
            ArcadeSFX.undo();
            view.spawnRing(hp.x, hp.y, '#fbbf24', 42);
            view.spawnPopup(hp.x, hp.y - 24, '⏪ ย้อนเวลา', '#fde68a');
          }
        } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const lockedChars = game.chests.filter(c => c.locked).map(c => c.char);
          const ch = resolveTypedChar(e, lockedChars);
          if (ch && game.typeChar(ch)) {
            const hp = view.gridToScreen(game.hero.x, game.hero.y);
            ArcadeSFX.unlock();
            view.spawnRing(hp.x, hp.y, '#fbbf24', 52);
            view.spawnBurst(hp.x, hp.y, '#f87171', 16, 3.5);
            view.spawnPopup(hp.x, hp.y - 26, `🔓 ปลดโซ่ '${ch}'!`, '#fde047');
          }
        }
      }
    }, { signal, capture: true });

    // Frame-Rate Independent Diorama Render Loop (Delta-Time scaled)
    let lastFrameTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const loop = (nowTs) => {
      const now = typeof nowTs === 'number' ? nowTs : ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
      const dt = Math.min(2.5, Math.max(0.25, (now - lastFrameTime) / 16.667));
      lastFrameTime = now;

      if (game.mode === 'puzzle_16bit') {
        if (typeof game.update === 'function') game.update(keysHeld, dt);
        const events = typeof game.drainEvents === 'function' ? game.drainEvents() : [];
        for (const ev of events) {
          if (!ev || !ev.type) continue;
          const ex = typeof ev.x === 'number' ? ev.x : 320;
          const ey = typeof ev.y === 'number' ? ev.y : 180;
          if (ev.type === 'unlock' || ev.type === 'repair' || ev.type === 'solve' || ev.type === 'spell' || ev.type === 'signal' || ev.type === 'spark') {
            ArcadeSFX.unlock();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fde047', 12, 2.8);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 14, ev.text, ev.color || '#fde047');
          } else if (ev.type === 'queue' || ev.type === 'rotate' || ev.type === 'place' || ev.type === 'switch' || ev.type === 'step' || ev.type === 'click') {
            ArcadeSFX.queue();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#38bdf8', 8, 2.2);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 12, ev.text, ev.color || '#e0f2fe');
          } else if (ev.type === 'bump' || ev.type === 'error' || ev.type === 'crash' || ev.type === 'fail' || ev.type === 'lose' || ev.type === 'hurt') {
            ArcadeSFX.bump();
            if (typeof view.triggerShake === 'function') view.triggerShake(6, 12);
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#ef4444', 10, 2.6);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 14, ev.text, ev.color || '#fca5a5');
          } else if (ev.type === 'victory' || ev.type === 'win') {
            ArcadeSFX.victory();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fde047', 16, 3.2);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 16, ev.text, ev.color || '#fde047');
            if (!session.victoryShown) showVictoryOverlay();
          } else {
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 12, ev.text, ev.color || '#fde047');
          }
        }
        if (game.status === 'won' && !session.victoryShown) {
          showVictoryOverlay();
        }
        if (activePuzzleMod && typeof activePuzzleMod.render === 'function') {
          activePuzzleMod.render(view.ctx, view, game, dt);
        }
      } else if (game.mode === 'mouse_arcade') {
        if (typeof game.update === 'function') game.update(keysHeld, dt);
        syncAimCursor();
        const events = typeof game.drainEvents === 'function' ? game.drainEvents() : [];
        for (const ev of events) {
          if (!ev || !ev.type) continue;
          const ex = typeof ev.x === 'number' ? ev.x : (game.hero ? game.hero.x : 320);
          const ey = typeof ev.y === 'number' ? ev.y : (game.hero ? game.hero.y : 180);
          if (ev.type === 'fire') {
            ArcadeSFX.fire();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#f97316', 8, 2.4);
          } else if (ev.type === 'frost') {
            ArcadeSFX.frost();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#38bdf8', 10, 2.4);
          } else if (ev.type === 'lightning') {
            ArcadeSFX.unlock();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fde047', 14, 3.0);
          } else if (ev.type === 'hit_enemy') {
            ArcadeSFX.rotate();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fb923c', 10, 2.6);
          } else if (ev.type === 'defeat') {
            ArcadeSFX.unlock();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fde047', 14, 3.2);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 14, ev.text, ev.color || '#fde047');
          } else if (ev.type === 'pickup') {
            ArcadeSFX.queue();
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, ev.color || '#fde047', 10, 2.2);
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 12, ev.text, ev.color || '#86efac');
          } else if (ev.type === 'wrong_click') {
            ArcadeSFX.undo();
            if (ev.text && typeof view.spawnPopup === 'function') view.spawnPopup(ex, ey - 14, ev.text, ev.color || '#fcd34d');
          } else if (ev.type === 'hurt') {
            ArcadeSFX.bump();
            if (typeof view.triggerShake === 'function') view.triggerShake(6, 12);
            if (typeof view.spawnBurst === 'function') view.spawnBurst(ex, ey, '#ef4444', 12, 2.8);
          } else if (ev.type === 'win') {
            if (!session.victoryShown) showVictoryOverlay();
          } else if (ev.type === 'lose') {
            ArcadeSFX.bump();
            if (typeof view.triggerShake === 'function') view.triggerShake(8, 14);
          }
        }
        if (game.status === 'won' && !session.victoryShown) {
          showVictoryOverlay();
        }
        if (typeof view.renderMouseArcade === 'function') {
          view.renderMouseArcade(game, dt);
        }
      } else if (game.mode === 'platformer') {
        const ev = game.update(keysHeld, dt) || {};
        syncAimCursor();
        if (ev.jumped) ArcadeSFX.step();
        if (ev.fired || ev.laser) ArcadeSFX.fire();
        if (ev.shieldBlock) ArcadeSFX.frost();
        if (ev.blockHit || ev.bonk) ArcadeSFX.unlock();
        if (ev.bounced || ev.destroyed || ev.gateSmashed) ArcadeSFX.rotate();
        if (ev.coin) ArcadeSFX.queue();
        if (ev.damaged) {
          ArcadeSFX.bump();
          view.triggerShake(6, 12);
        }
        if ((ev.won || game.status === 'won') && !session.victoryShown) {
          showVictoryOverlay();
        }
        view.renderPlatformer(game, dt);
      } else if (game.type === 'rune_coder') view.renderRuneCoder(game, dt);
      else if (game.type === 'crystal_reflector') view.renderCrystalReflector(game, dt);
      else if (game.type === 'dungeon_relic') view.renderDungeonRelic(game, dt);

      this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  },

  dispose(options = {}) {
    this.clearPlaybackTimers();
    this.activeSession = null;
    this.isLobbyOpen = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    try {
      if (typeof document !== 'undefined') {
        const canvas = document.getElementById('arcade-canvas');
        if (canvas && canvas.classList) canvas.classList.remove('arcade-canvas--aim');
        if (!options || !options.keepFullscreen) {
          this.exitFullscreenSafe();
        }
      }
    } catch (_) {}
    const container = document.getElementById('arcade-game-container');
    if (container) container.remove();
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadeBridge;
}
if (typeof window !== 'undefined') {
  window.ArcadeBridge = ArcadeBridge;
}
