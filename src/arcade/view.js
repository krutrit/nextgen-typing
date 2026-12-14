// src/arcade/view.js - 16-bit SNES/GBA Fantasy RPG Pixel Art Renderer
// Native 16:9 640x360 widescreen, pre-baked 16x16 multi-shade pixel sprites,
// static stage caching, cached wall coordinates, Delta-Time animation, and crisp Thai SNES HUD.

const PIXEL_PALETTES = {
  elven: {
    '.': null,
    'k': '#0a101d', // deep outline
    'w': '#f8fafc', // specular white
    'h': '#86efac', // bright leaf/tunic highlight
    'g': '#22c55e', // vibrant green
    'd': '#15803d', // mid green shade
    'e': '#14532d', // deep forest shadow
    's': '#fed7aa', // warm skin highlight
    'm': '#fdba74', // skin shade
    'b': '#92400e', // wood / leather mid
    'u': '#5c2808', // dark wood shadow
    'l': '#d97706', // amber belt / bark highlight
    'c': '#e2e8f0', // steel blade highlight
    'a': '#94a3b8', // steel blade shade
    'y': '#fde047', // gold trim / berry
    'r': '#ef4444', // ruby gem
    'p': '#f472b6', // pink rune
    't': '#38bdf8', // cyan magic
    'q': '#0284c7'  // deep cyan
  },
  crystal: {
    '.': null,
    'k': '#080818',
    'w': '#ffffff',
    'h': '#e0f2fe', // ice highlight
    'g': '#38bdf8', // sky crystal
    'd': '#2563eb', // royal blue robe
    'e': '#1e1b4b', // deep indigo shadow
    's': '#fed7aa',
    'm': '#fdba74',
    'b': '#7c3aed', // violet crystal mid
    'u': '#4c1d95', // deep amethyst shadow
    'l': '#d8b4fe', // bright amethyst highlight
    'c': '#cbd5e1',
    'a': '#64748b',
    'y': '#fde047',
    'r': '#f43f5e',
    'p': '#e879f9',
    't': '#34d399',
    'q': '#059669'
  },
  temple: {
    '.': null,
    'k': '#140a05',
    'w': '#fefce8',
    'h': '#fde68a', // bright gold highlight
    'g': '#f59e0b', // gold armor mid
    'd': '#b45309', // bronze shade
    'e': '#78350f', // deep bronze shadow
    's': '#fed7aa',
    'm': '#fdba74',
    'b': '#a16236', // sandstone brick mid
    'u': '#633519', // brick deep shadow
    'l': '#e0a972', // sandstone top highlight
    'c': '#cbd5e1', // iron chain highlight
    'a': '#64748b', // iron chain shade
    'y': '#fef08a', // bright flame
    'r': '#dc2626', // crimson cape / lock
    'p': '#f97316', // orange flame
    't': '#34d399', // emerald matched glow
    'q': '#059669'  // deep emerald
  }
};

// Hand-crafted 16x16 16-bit SNES/GBA Pixel Art Sprite Matrices (multi-shade)
const PIXEL_SPRITES = {
  // Elven Forest Knight (16x16, 2-frame walk)
  hero_elven_0: [
    '.....kkkkkk.....',
    '....khhggddk....',
    '...khggggdddk...',
    '...kggyyyyggk...',
    '...kssssssssk...',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '....kmmmmmmk....',
    '..kkhggggdddkk..',
    '.kckgllllllgkck.',
    '.kckhggyyggdkck.',
    '.kakggggggggkak.',
    '...kddddddeek...',
    '...kbbk..kbbk...',
    '...kuuk..kuuk...',
    '...kkkk..kkkk...'
  ],
  hero_elven_1: [
    '.....kkkkkk.....',
    '....khhggddk....',
    '...khggggdddk...',
    '...kggyyyyggk...',
    '...kssssssssk...',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '....kmmmmmmk....',
    '..kkhggggdddkk..',
    '.kckgllllllgkck.',
    '.kckhggyyggdkck.',
    '.kakggggggggkak.',
    '...kddddddeek...',
    '..kbbk....kbbk..',
    '..kuuk....kuuk..',
    '..kkkk....kkkk..'
  ],
  // Starlight Archmage (16x16, 2-frame walk)
  hero_crystal_0: [
    '.......kk.......',
    '......kllk......',
    '.....klbbuk.....',
    '....klbbbbuk....',
    '...kddddddddk...',
    '..kddyyyyyyddk..',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '....kmmmmmmk....',
    '..kkddddddddekk.',
    '.kwkgddddddkyyk.',
    '.kgkddddddddkek.',
    '..kkddddddeekk..',
    '...keek..keek...',
    '...kukk..kukk...',
    '...kkkk..kkkk...'
  ],
  hero_crystal_1: [
    '.......kk.......',
    '......kllk......',
    '.....klbbuk.....',
    '....klbbbbuk....',
    '...kddddddddk...',
    '..kddyyyyyyddk..',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '....kmmmmmmk....',
    '..kkddddddddekk.',
    '.kwkgddddddkyyk.',
    '.kgkddddddddkek.',
    '..kkddddddeekk..',
    '..keek....keek..',
    '..kukk....kukk..',
    '..kkkk....kkkk..'
  ],
  // Ancient Sun Paladin (16x16, 2-frame walk)
  hero_temple_0: [
    '.....kkkkkk.....',
    '....krrwwrrk....',
    '...khhggggddk...',
    '...khggyyggdk...',
    '...kssssssssk...',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '...khhggggddk...',
    '..krhgggggddrk..',
    '.krrhgddddgdrrk.',
    '.krrkggyyggkrrk.',
    '.k.kkggggggkk.k.',
    '...kddddddeek...',
    '...kddk..kddk...',
    '...keek..keek...',
    '...kkkk..kkkk...'
  ],
  hero_temple_1: [
    '.....kkkkkk.....',
    '....krrwwrrk....',
    '...khhggggddk...',
    '...khggyyggdk...',
    '...kssssssssk...',
    '...kskwskwksk...',
    '...ksmssssmsk...',
    '...khhggggddk...',
    '..krhgggggddrk..',
    '.krrhgddddgdrrk.',
    '.krrkggyyggkrrk.',
    '.k.kkggggggkk.k.',
    '...kddddddeek...',
    '..kddk....kddk..',
    '..keek....keek..',
    '..kkkk....kkkk..'
  ],
  // 16-bit Lush Elven Oak Tree (4-shade canopy + roots)
  tree_elven: [
    '....kkkkkkkk....',
    '..kkhhhgggddkk..',
    '.khhwhhggggdddk.',
    '.khhhgyggggdddk.',
    'khhggggggddggddk',
    'khhggggddggdddek',
    'kggggddggddddeek',
    'kgggdddgdddddeek',
    '.kggdddddeeeeek.',
    '..kkdddeeeeekk..',
    '....kkklbbuk....',
    '.....kllbbuk....',
    '.....klbbuuk....',
    '....kllbbuuuk...',
    '...kbbbuuuuuuk..',
    '...kkkkkkkkkkk..'
  ],
  // 16-bit Faceted Amethyst Crystal Spire
  crystal_wall: [
    '.......kk.......',
    '......kwwk......',
    '.....kwwllk.....',
    '.....kwllbk.....',
    '....kwllbbuk....',
    '....kllbbbuk....',
    '...kllbbbbukk...',
    '...klbbbbuulbk..',
    '..kllbbbbulbbuk.',
    '..klbbbbbulbbuk.',
    '..kbbbbbbuubbuk.',
    '...keeeeeuuuuk..',
    '..kdddddddddddk.',
    '.kddccccccccdddk',
    '.kkkkkkkkkkkkkkk',
    '................'
  ],
  // 16-bit Carved Sun Temple Sandstone Wall
  temple_wall: [
    'kkkkkkkkkkkkkkkk',
    'kllllllllllllllk',
    'klbbbbbbblbbbbbk',
    'klbhhhhbblbbbbuk',
    'klbhbbbbbblbbuuk',
    'kbbbbbbbbbbuuuuk',
    'kkkkkkkkkkkkkkkk',
    'kbbblbbbbbbblbbk',
    'kbbblbbbbbbblbbk',
    'kbbulbbbbbbulbbk',
    'kbuulbbbuuuulbbk',
    'kkkkkkkkkkkkkkkk',
    'kuuuuuukkuuuuuuk',
    'keeeeeekkeooooek'.replace(/o/g, 'e'),
    'keeeeeeeeeeeeeek',
    'kkkkkkkkkkkkkkkk'
  ],
  // 16-bit Animated Brazier Torch (2 frames)
  torch_0: [
    '.....kk.....',
    '....kwwk....',
    '...kwyywk...',
    '...kyppyk...',
    '..kpyppypk..',
    '...kprrpk...',
    '....krrk....',
    '...kggggk...',
    '..kgddddgk..',
    '...keeeeK...'.toLowerCase(),
    '....kkkk....',
    '............'
  ],
  torch_1: [
    '....kk......',
    '...kwwkk....',
    '...kwyywk...',
    '..kpyppyk...',
    '...kpypppk..',
    '...kprrpk...',
    '....krrk....',
    '...kggggk...',
    '..kgddddgk..',
    '...keeeek...',
    '....kkkk....',
    '............'
  ],
  // 16-bit Shaded Relic Chests (Open / Locked / Matched)
  chest_open: [
    '................',
    '..kkkkkkkkkkkk..',
    '.khhhhhhhhhhhhk.',
    'khgggggggggggddk',
    'kgbbbbbbbbbbbbdk',
    'kgbllllllllllbdk',
    'kghhhhhhhhhhhhdk',
    'kgbbbbbkyykbbbdk',
    'kggbbbbkwwkbbgdk',
    'kgbbbbbkyykbbbdk',
    'kguuuuuukkuuuudk',
    'kgdddddddddddddk',
    'kgeeeeeeeeeeeeek',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................'
  ],
  chest_locked: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kccchhhhhhccck.',
    'khcagggggggacddk',
    'kgcabbbbbbbacddk',
    'kgcabrrrrrracddk',
    'kghcarwwwwracddk',
    'kgbcarwkkwracddk',
    'kggcarwwwwracddk',
    'kgbcarrrrrracddk',
    'kguuacuuuuacuuuk',
    'kcccddddddddccck',
    'kgeeeeeeeeeeeeek',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................'
  ],
  chest_matched: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kttttttttttttk.',
    'kthhhhhhhhhhhhqk',
    'ktggggggggggggqk',
    'ktgyyyyyyyyyygqk',
    'ktgwwwwwwwwwwgqk',
    'ktgggggkwwkgggqk',
    'kttggggkwwkggtqK'.toLowerCase(),
    'ktgggggkkkkgggqk',
    'ktggggggggggggqk',
    'ktqqqqqqqqqqqqqk',
    'kttttttttttttttk',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................'
  ],
  // 16-bit Swirling Warp Portal (2 frames)
  portal_0: [
    '....kkkkkkkk....',
    '..kkttttttttkk..',
    '.kttggggggggttk.',
    '.ktgwwttttwwgtk.',
    'ktgwttggggttwgtk',
    'ktgtgwwwwwwgtgtk',
    'ktgtgwttttwgtgtk',
    'ktgtgwtwwtwgtgtk',
    'ktgtgwtwwtwgtgtk',
    'ktgtgwttttwgtgtk',
    'ktgtgwwwwwwgtgtk',
    'ktgwttggggttwgtk',
    '.ktgwwttttwwgtk.',
    '.kttggggggggttk.',
    '..kkttttttttkk..',
    '....kkkkkkkk....'
  ],
  portal_1: [
    '....kkkkkkkk....',
    '..kkggggggggkk..',
    '.kggttttttttggk.',
    '.kgtwwggggwwtgk.',
    'kgtwggttttggwtgk',
    'kgtgtwwwwwwtgtgk',
    'kgtgtwggggwtgtgk',
    'kgtgtwgwwgwtgtgk',
    'kgtgtwgwwgwtgtgk',
    'kgtgtwggggwtgtgk',
    'kgtgtwwwwwwtgtgk',
    'kgtwggttttggwtgk',
    '.kgtwwggggwwtgk.',
    '.kggttttttttggk.',
    '..kkggggggggkk..',
    '....kkkkkkkk....'
  ],
  // 16-bit Ruby Laser Turret
  emitter: [
    '................',
    '....kkkkkkkk....',
    '...kcccccccck...',
    '..kccrrrrrrcck..',
    '..kcrwwwwwwrck..',
    '.kcrwwppppwwrck.',
    '.kcrwwppppwwrck.',
    '..kcrwwwwwwrck..',
    '..kccrrrrrrcck..',
    '...kcaaaaaack...',
    '..kddddddddddk..',
    '.kddyyyyyyyyddk.',
    '.keeeeeeeeeeeek.',
    '..kkkkkkkkkkkk..',
    '................',
    '................'
  ]
};

class ArcadeView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.logicalW = canvas.width || 640;
    this.logicalH = canvas.height || 360;
    this.time = 0;
    this.dt = 1;

    // Smooth visual interpolation state
    this.heroVisual = null;
    this.chestVisuals = new Map();
    this.mirrorVisuals = new Map();
    this.lastGameId = null;

    // Juice: Pixel particles, rings, floating popups, screen shake
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.ambientMotes = [];
    this.shakeTime = 0;
    this.shakeMag = 0;

    // Layout cache (for bridge to convert grid coords to screen coords)
    this.lastLayout = { tileW: 40, tileH: 34, offsetX: 160, offsetY: 40 };

    // Playback highlight state for Rune Coder
    this.activeStepIndex = -1;
    this.statusBanner = null;

    // Offscreen caches for 60 FPS lock
    this.cachedIslandCanvas = null;
    this.cachedIslandKey = null;
    this.cachedWallsRef = null;
    this.cachedWallsParsed = [];
    this.spriteCache = new Map();

    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = false;
    }

    this.initAmbientMotes();
  }

  initAmbientMotes() {
    this.ambientMotes = [];
    for (let i = 0; i < 14; i++) {
      this.ambientMotes.push({
        x: Math.random() * 640,
        y: Math.random() * 360,
        r: 2,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.12 - Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  resize(width, height, dpr = 1) {
    this.logicalW = width;
    this.logicalH = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    if (this.ctx) {
      if (typeof this.ctx.setTransform === 'function') {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      this.ctx.imageSmoothingEnabled = false;
    }
    this.cachedIslandCanvas = null;
    this.cachedIslandKey = null;
  }

  resetVisuals() {
    this.heroVisual = null;
    this.chestVisuals.clear();
    this.mirrorVisuals.clear();
    this.activeStepIndex = -1;
    this.statusBanner = null;
    this.cachedIslandCanvas = null;
    this.cachedIslandKey = null;
    this.cachedWallsRef = null;
    this.cachedWallsParsed = [];
  }

  getParsedWalls(walls) {
    if (!walls) return [];
    if (this.cachedWallsRef === walls) return this.cachedWallsParsed;
    const parsed = [];
    walls.forEach(w => {
      const sep = w.indexOf(',');
      parsed.push({
        key: w,
        x: Number(w.slice(0, sep)),
        y: Number(w.slice(sep + 1))
      });
    });
    this.cachedWallsRef = walls;
    this.cachedWallsParsed = parsed;
    return parsed;
  }

  // Pre-bake & blit 8-bit pixel art sprites with integer pixel sharpness
  getCachedSprite(spriteName, paletteKey) {
    const cacheKey = `${spriteName}_${paletteKey}`;
    if (this.spriteCache.has(cacheKey)) return this.spriteCache.get(cacheKey);
    const matrix = PIXEL_SPRITES[spriteName];
    const palette = PIXEL_PALETTES[paletteKey] || PIXEL_PALETTES.elven;
    if (!matrix || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    try {
      const h = matrix.length;
      const w = matrix[0].length;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (!octx) return null;
      for (let y = 0; y < h; y++) {
        const row = matrix[y];
        for (let x = 0; x < w; x++) {
          const color = palette[row[x]];
          if (color) {
            octx.fillStyle = color;
            octx.fillRect(x, y, 1, 1);
          }
        }
      }
      this.spriteCache.set(cacheKey, off);
      return off;
    } catch (_) {
      return null;
    }
  }

  drawPixelSprite(spriteName, paletteKey, cx, cy, drawW, drawH) {
    const ctx = this.ctx;
    const x = Math.round(cx - drawW / 2);
    const y = Math.round(cy - drawH / 2);
    const cached = this.getCachedSprite(spriteName, paletteKey);
    if (cached && typeof ctx.drawImage === 'function') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cached, x, y, Math.round(drawW), Math.round(drawH));
      return;
    }
    // Fallback direct pixel draw (e.g., Node test mock without document.createElement)
    const matrix = PIXEL_SPRITES[spriteName];
    const palette = PIXEL_PALETTES[paletteKey] || PIXEL_PALETTES.elven;
    if (!matrix) return;
    const rows = matrix.length;
    const cols = matrix[0].length;
    const pw = Math.max(1, Math.round(drawW / cols));
    const ph = Math.max(1, Math.round(drawH / rows));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const color = palette[matrix[r][c]];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x + c * pw, y + r * ph, pw, ph);
        }
      }
    }
  }

  // Classic 16-bit SNES / Chrono Trigger RPG Dialog Box (Royal Blue + Gold Corner Studs)
  drawRpgBox(x, y, w, h, bgColor = '#122469', borderColor = '#fde047') {
    const ctx = this.ctx;
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
    ctx.fillStyle = borderColor;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
    ctx.fillStyle = bgColor;
    ctx.fillRect(rx + 4, ry + 4, rw - 8, rh - 8);
    // Subtle 16-bit top inner highlight bar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(rx + 4, ry + 4, rw - 8, 3);
    // SNES corner gold studs
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(rx + 1, ry + 1, 3, 3);
    ctx.fillRect(rx + rw - 4, ry + 1, 3, 3);
    ctx.fillRect(rx + 1, ry + rh - 4, 3, 3);
    ctx.fillRect(rx + rw - 4, ry + rh - 4, 3, 3);
  }

  triggerShake(magnitude = 5, duration = 12) {
    this.shakeMag = magnitude;
    this.shakeTime = duration;
  }

  gridToScreen(gx, gy) {
    const { tileW, tileH, offsetX, offsetY } = this.lastLayout;
    return {
      x: Math.round(offsetX + gx * tileW + tileW / 2),
      y: Math.round(offsetY + gy * tileH + tileH / 2)
    };
  }

  spawnBurst(x, y, color = '#facc15', count = 10, speed = 2.6) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        gravity: 0.08,
        r: 3 + (i % 2) * 2,
        color,
        life: 1.0,
        decay: 0.03 + Math.random() * 0.02
      });
    }
  }

  spawnRing(x, y, color = '#38bdf8', maxRadius = 32) {
    this.rings.push({
      x,
      y,
      color,
      radius: 5,
      maxRadius,
      life: 1.0
    });
  }

  spawnPopup(x, y, text, color = '#fde047') {
    this.popups.push({
      x,
      y,
      text,
      color,
      life: 1.0,
      vy: -0.7
    });
  }

  spawnVictoryConfetti() {
    const colors = ['#facc15', '#22c55e', '#38bdf8', '#f472b6', '#c084fc'];
    for (let i = 0; i < 32; i++) {
      this.particles.push({
        x: this.logicalW * (0.15 + Math.random() * 0.7),
        y: this.logicalH * 0.25 + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 3.8,
        vy: -2.0 - Math.random() * 2.8,
        gravity: 0.09,
        r: 4,
        color: colors[i % colors.length],
        life: 1.3,
        decay: 0.015 + Math.random() * 0.01
      });
    }
  }

  // Safe Canvas 2D Helpers (kept for backward compatibility)
  drawRoundedRect(x, y, w, h, r = 6) {
    const ctx = this.ctx;
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
  }

  drawEllipse(x, y, rx, ry) {
    const ctx = this.ctx;
    if (typeof ctx.ellipse === 'function') {
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, Math.max(rx, ry) * 0.75, 0, Math.PI * 2);
    }
  }

  computeBoardLayout(gridW, gridH, bottomReserve = 66, topReserve = 16) {
    const availW = this.logicalW - 44;
    const availH = this.logicalH - bottomReserve - topReserve;
    const tileW = Math.min(54, Math.floor(availW / gridW), Math.floor(availH / (gridH * 0.9)));
    const tileH = Math.round(tileW * 0.9);
    const boardW = gridW * tileW;
    const boardH = gridH * tileH;
    const offsetX = Math.floor((this.logicalW - boardW) / 2);
    const offsetY = Math.floor(topReserve + (availH - boardH) / 2);
    this.lastLayout = { tileW, tileH, offsetX, offsetY, boardW, boardH };
    return this.lastLayout;
  }

  // Smoothly update hero & entity tweens (Delta-Time independent, snappy)
  syncHeroTween(game) {
    if (!this.heroVisual || Math.abs(this.heroVisual.x - game.hero.x) > 2.5 || Math.abs(this.heroVisual.y - game.hero.y) > 2.5) {
      this.heroVisual = { x: game.hero.x, y: game.hero.y, hop: 0 };
      return this.heroVisual;
    }
    const dx = game.hero.x - this.heroVisual.x;
    const dy = game.hero.y - this.heroVisual.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.04) {
      const rate = 1 - Math.pow(1 - 0.58, this.dt || 1);
      this.heroVisual.x += dx * rate;
      this.heroVisual.y += dy * rate;
      this.heroVisual.hop = Math.min(1, dist) * 8;
    } else {
      this.heroVisual.x = game.hero.x;
      this.heroVisual.y = game.hero.y;
      this.heroVisual.hop = 0;
    }
    return this.heroVisual;
  }

  // -----------------------------------------------------------
  // 8-bit Overworld Backdrop & Cached Pixel Tile Board
  // -----------------------------------------------------------
  renderStaticBackdrop(biome) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;

    const bgPalettes = {
      elven_glade: { sky: '#0c2d27', checker: '#0f3830', star: '#4ade80' },
      crystal_spire: { sky: '#0c0b29', checker: '#13113d', star: '#c084fc' },
      sun_temple: { sky: '#241108', checker: '#30170b', star: '#fb923c' }
    };
    const p = bgPalettes[biome] || bgPalettes.elven_glade;

    ctx.fillStyle = p.sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle 8-bit retro dithered pixel grid background
    ctx.fillStyle = p.checker;
    for (let y = 0; y < h; y += 16) {
      for (let x = ((y / 16) % 2) * 16; x < w; x += 32) {
        ctx.fillRect(x, y, 16, 16);
      }
    }

    // Crisp 8-bit pixel stars in background corners
    ctx.fillStyle = p.star;
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 97 + 23) % (w - 16)) + 8;
      const sy = ((i * 53 + 17) % (h - 80)) + 8;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  drawAmbientMotes(biome) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;
    const dt = this.dt || 1;
    let moteColor = '#fde047';
    if (biome === 'crystal_spire') moteColor = '#e879f9';
    else if (biome === 'sun_temple') moteColor = '#fb923c';

    ctx.save();
    ctx.fillStyle = moteColor;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.x = (m.x + m.vx * dt + w) % w;
      m.y = (m.y + m.vy * dt + h) % h;
      ctx.globalAlpha = (0.35 + 0.55 * Math.sin(this.time * 0.06 + m.phase));
      ctx.fillRect(Math.round(m.x), Math.round(m.y), 2, 2);
    }
    ctx.restore();
  }

  getCachedIsland(gridW, gridH, layout, biome) {
    const key = `8bit_${gridW}_${gridH}_${layout.tileW}_${layout.tileH}_${layout.offsetX}_${layout.offsetY}_${biome}`;
    if (this.cachedIslandCanvas && this.cachedIslandKey === key) {
      return this.cachedIslandCanvas;
    }
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    try {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = this.logicalW;
      offCanvas.height = this.logicalH;
      const offCtx = offCanvas.getContext('2d');
      if (!offCtx) return null;
      offCtx.imageSmoothingEnabled = false;

      const origCtx = this.ctx;
      this.ctx = offCtx;
      this.renderStaticBackdrop(biome);
      this.renderRawDioramaIsland(gridW, gridH, layout, biome);
      this.ctx = origCtx;

      this.cachedIslandCanvas = offCanvas;
      this.cachedIslandKey = key;
      return this.cachedIslandCanvas;
    } catch (_) {
      return null;
    }
  }

  drawDioramaIsland(gridW, gridH, layout, biome) {
    const cached = this.getCachedIsland(gridW, gridH, layout, biome);
    if (cached && typeof this.ctx.drawImage === 'function') {
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(cached, 0, 0);
      this.drawAmbientMotes(biome);
      return;
    }
    this.renderStaticBackdrop(biome);
    this.renderRawDioramaIsland(gridW, gridH, layout, biome);
    this.drawAmbientMotes(biome);
  }

  renderRawDioramaIsland(gridW, gridH, layout, biome) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY, boardW, boardH } = layout;

    const palettes = {
      elven_glade: {
        outline: '#0b1020',
        frame: '#4ade80',
        cliff: '#78350f',
        cliffDark: '#451a03',
        tileA: '#2f855a',
        tileB: '#276749',
        speck: '#48bb78',
        grid: 'rgba(11, 16, 32, 0.25)'
      },
      crystal_spire: {
        outline: '#09091a',
        frame: '#c084fc',
        cliff: '#312e81',
        cliffDark: '#1e1b4b',
        tileA: '#2e2b6b',
        tileB: '#252259',
        speck: '#6366f1',
        grid: 'rgba(9, 9, 26, 0.35)'
      },
      sun_temple: {
        outline: '#140b06',
        frame: '#fbbf24',
        cliff: '#7c2d12',
        cliffDark: '#431407',
        tileA: '#8c5a35',
        tileB: '#7a4d2c',
        speck: '#b07b50',
        grid: 'rgba(20, 11, 6, 0.3)'
      }
    };
    const p = palettes[biome] || palettes.elven_glade;

    // 8-bit stepped cliff underside + pixel border
    ctx.fillStyle = p.outline;
    ctx.fillRect(offsetX - 6, offsetY - 6, boardW + 12, boardH + 20);
    ctx.fillStyle = p.cliff;
    ctx.fillRect(offsetX - 4, offsetY + boardH, boardW + 8, 12);
    ctx.fillStyle = p.cliffDark;
    ctx.fillRect(offsetX - 4, offsetY + boardH + 6, boardW + 8, 6);
    ctx.fillStyle = p.frame;
    ctx.fillRect(offsetX - 4, offsetY - 4, boardW + 8, boardH + 8);
    ctx.fillStyle = p.outline;
    ctx.fillRect(offsetX - 2, offsetY - 2, boardW + 4, boardH + 4);

    // 8-bit Checkerboard Floor Tiles with pixel grass/stone speckles
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const px = offsetX + x * tileW;
        const py = offsetY + y * tileH;
        const isEven = (x + y) % 2 === 0;

        ctx.fillStyle = isEven ? p.tileA : p.tileB;
        ctx.fillRect(px, py, tileW, tileH);

        // Crisp 2px pixel highlight on top-left
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(px, py, tileW, 2);
        ctx.fillRect(px, py, 2, tileH);

        // Crisp pixel grid line
        ctx.strokeStyle = p.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tileW - 1, tileH - 1);

        // 8-bit biome floor pixel details
        const hash = (x * 17 + y * 31) % 5;
        if (hash === 0) {
          ctx.fillStyle = p.speck;
          ctx.fillRect(px + 6, py + 8, 4, 2);
          ctx.fillRect(px + 8, py + 6, 2, 4);
        } else if (hash === 3) {
          ctx.fillStyle = p.speck;
          ctx.fillRect(px + tileW - 10, py + tileH - 8, 4, 2);
        }
      }
    }
  }

  // -----------------------------------------------------------
  // 8-bit Entities & Sprites
  // -----------------------------------------------------------
  drawElvenTree(x, y, layout) {
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = offsetX + x * tileW + tileW / 2;
    const cy = offsetY + y * tileH + tileH / 2 - 2;
    const sz = Math.round(Math.min(tileW, tileH) * 0.96);
    this.drawPixelSprite('tree_elven', 'elven', cx, cy, sz, sz);
  }

  drawCrystalSpireWall(x, y, layout) {
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = offsetX + x * tileW + tileW / 2;
    const cy = offsetY + y * tileH + tileH / 2 - 2;
    const sz = Math.round(Math.min(tileW, tileH) * 0.95);
    this.drawPixelSprite('crystal_wall', 'crystal', cx, cy, sz, sz);
  }

  drawTempleWall(x, y, layout, hasTorch = false) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = offsetX + x * tileW + tileW / 2;
    const cy = offsetY + y * tileH + tileH / 2;
    this.drawPixelSprite('temple_wall', 'temple', cx, cy, tileW, tileH);

    if (hasTorch) {
      const frame = Math.floor(this.time / 10) % 2 === 0 ? 'torch_0' : 'torch_1';
      ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
      ctx.fillRect(Math.round(cx - tileW * 0.42), Math.round(cy - tileH * 0.48), Math.round(tileW * 0.84), Math.round(tileH * 0.84));
      const sz = Math.round(Math.min(tileW, tileH) * 0.72);
      this.drawPixelSprite(frame, 'temple', cx, cy - 4, sz, sz);
    }
  }

  // Crisp 8-bit Floating RPG Keycap Badge (high contrast for Thai vowels & tone marks)
  drawFloatingKeyBadge(cx, topY, char, accentColor = '#ec4899', pulsePrompt = false) {
    const ctx = this.ctx;
    const bob = pulsePrompt ? (Math.floor(this.time / 12) % 2 === 0 ? -2 : 0) : 0;
    const y = Math.round(topY + bob);
    const rx = Math.round(cx);
    const w = 22;
    const h = 20;

    ctx.fillStyle = '#09091a';
    ctx.fillRect(rx - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
    ctx.fillStyle = pulsePrompt ? '#fde047' : '#f8fafc';
    ctx.fillRect(rx - w / 2, y - h / 2, w, h);
    ctx.fillStyle = accentColor;
    ctx.fillRect(rx - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, rx, y + 1);
  }

  drawRuneGate(gate, layout) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const px = offsetX + gate.x * tileW;
    const py = offsetY + gate.y * tileH;
    const cx = px + tileW / 2;
    const cy = py + tileH / 2;

    if (gate.unlocked) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.fillRect(px + 4, py + 4, tileW - 8, tileH - 8);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(px + 4, py + 4, 4, tileH - 8);
      ctx.fillRect(px + tileW - 8, py + 4, 4, tileH - 8);
      return;
    }

    // Locked 8-bit Stone Rune Gate
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(px + 2, py + 2, tileW - 4, tileH - 4);
    ctx.fillStyle = '#be185d';
    ctx.fillRect(px + 4, py + 4, tileW - 8, tileH - 8);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(px + 6, py + 6, tileW - 12, 3);
    // Vertical pixel bars
    ctx.fillStyle = '#831843';
    ctx.fillRect(px + 10, py + 9, 3, tileH - 14);
    ctx.fillRect(px + tileW - 13, py + 9, 3, tileH - 14);

    this.drawFloatingKeyBadge(cx, cy - 2, gate.char, '#db2777', true);
  }

  drawWarpPortal(goal, layout) {
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = offsetX + goal.x * tileW + tileW / 2;
    const cy = offsetY + goal.y * tileH + tileH / 2;
    const frame = Math.floor(this.time / 12) % 2 === 0 ? 'portal_0' : 'portal_1';
    const sz = Math.round(Math.min(tileW, tileH) * 0.9);
    this.drawPixelSprite(frame, 'elven', cx, cy, sz, sz);
  }

  drawRelicChest(chest, layout, isMatched = false) {
    const { tileW, tileH, offsetX, offsetY } = layout;

    let vis = this.chestVisuals.get(chest.id);
    if (!vis || Math.abs(vis.x - chest.x) > 2 || Math.abs(vis.y - chest.y) > 2) {
      vis = { x: chest.x, y: chest.y };
      this.chestVisuals.set(chest.id, vis);
    } else {
      const rate = 1 - Math.pow(1 - 0.60, this.dt || 1);
      vis.x += (chest.x - vis.x) * rate;
      vis.y += (chest.y - vis.y) * rate;
      if (Math.abs(chest.x - vis.x) < 0.03) vis.x = chest.x;
      if (Math.abs(chest.y - vis.y) < 0.03) vis.y = chest.y;
    }

    const cx = offsetX + vis.x * tileW + tileW / 2;
    const cy = offsetY + vis.y * tileH + tileH / 2;
    const sz = Math.round(Math.min(tileW, tileH) * 0.92);
    const spriteName = chest.locked ? 'chest_locked' : (isMatched ? 'chest_matched' : 'chest_open');
    this.drawPixelSprite(spriteName, 'temple', cx, cy, sz, sz);

    const badgeColor = chest.locked ? '#dc2626' : (isMatched ? '#059669' : '#d97706');
    this.drawFloatingKeyBadge(cx, cy - tileH * 0.34, chest.char, badgeColor, chest.locked);
  }

  drawHero8Bit(vx, vy, hopZ, layout, biome) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = Math.round(offsetX + vx * tileW + tileW / 2);
    const cy = Math.round(offsetY + vy * tileH + tileH / 2);

    const frameIdx = Math.floor(this.time / 14) % 2;
    const paletteKey = biome === 'crystal_spire' ? 'crystal' : (biome === 'sun_temple' ? 'temple' : 'elven');
    const spriteName = `hero_${paletteKey}_${frameIdx}`;

    // Pixel shadow on floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(cx - 10, cy + Math.round(tileH * 0.25), 20, 5);

    const sz = Math.round(Math.min(tileW, tileH) * 0.95);
    this.drawPixelSprite(spriteName, paletteKey, cx, cy - Math.round(hopZ) - 2, sz, sz);
  }

  // -----------------------------------------------------------
  // 8-bit Pixel FX (Square pixel bursts, pixel rings, popups)
  // -----------------------------------------------------------
  updateAndDrawFX() {
    const ctx = this.ctx;
    const dt = this.dt || 1;

    // Expanding pixel square rings
    if (this.rings.length > 0) {
      ctx.save();
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.radius += (r.maxRadius - r.radius) * 0.2 * dt;
        r.life -= 0.055 * dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.life);
        ctx.lineWidth = 2;
        const rad = Math.round(r.radius);
        ctx.strokeRect(Math.round(r.x - rad), Math.round(r.y - rad), rad * 2, rad * 2);
      }
      ctx.restore();
    }

    // Crisp square 8-bit particles
    if (this.particles.length > 0) {
      ctx.save();
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, p.life);
        ctx.fillStyle = p.color;
        const s = Math.max(2, Math.round(p.r));
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      }
      ctx.restore();
    }

    // Floating 8-bit RPG text popups
    if (this.popups.length > 0) {
      ctx.save();
      ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy * dt;
        pop.life -= 0.025 * dt;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, pop.life * 1.4);
        ctx.fillStyle = '#09091a';
        ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
      }
      ctx.restore();
    }
  }

  // -----------------------------------------------------------
  // Scene 1: Rune Coder (🌲 ป่าเอลฟ์ 8-Bit)
  // -----------------------------------------------------------
  renderRuneCoder(game, dt = 1) {
    this.dt = dt;
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shakeMag), Math.round((Math.random() - 0.5) * this.shakeMag));
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    const layout = this.computeBoardLayout(game.width, game.height, 74, 14);
    this.drawDioramaIsland(game.width, game.height, layout, 'elven_glade');

    // Pixel forest flowers
    if (game.decor) {
      for (let i = 0; i < game.decor.length; i++) {
        const d = game.decor[i];
        const px = Math.round(layout.offsetX + d.x * layout.tileW + layout.tileW * 0.5);
        const py = Math.round(layout.offsetY + d.y * layout.tileH + layout.tileH * 0.55);
        ctx.fillStyle = d.kind === 'flower' ? '#f472b6' : d.kind === 'mushroom' ? '#fb7185' : '#cbd5e1';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }

    this.drawWarpPortal(game.goal, layout);

    const hv = this.syncHeroTween(game);
    const gates = game.gates || (game.gate ? [game.gate] : []);

    const drawables = [];
    const parsedWalls = this.getParsedWalls(game.walls);
    for (let i = 0; i < parsedWalls.length; i++) {
      const w = parsedWalls[i];
      drawables.push({ sortY: w.y, draw: () => this.drawElvenTree(w.x, w.y, layout) });
    }
    gates.forEach(g => {
      drawables.push({ sortY: g.y + 0.05, draw: () => this.drawRuneGate(g, layout) });
    });
    drawables.push({
      sortY: hv.y + 0.15,
      draw: () => this.drawHero8Bit(hv.x, hv.y, hv.hop, layout, 'elven_glade')
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < drawables.length; i++) drawables[i].draw();

    this.updateAndDrawFX();

    const lockedChars = gates.filter(g => !g.unlocked).map(g => g.char);
    const promptChars = lockedChars.length ? lockedChars.join(', ') : game.targetChar;
    this.renderCommandQueueHUD(game.queue, promptChars, game.status);

    ctx.restore();
  }

  renderCommandQueueHUD(queue, targetChars, status) {
    const ctx = this.ctx;
    const hudH = 68;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#10205c', '#f8fafc');

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const guideText = status === 'failed'
      ? '💥 ชนสิ่งกีดขวาง! กด [Space] หรือ [Backspace] เพื่อแก้คำสั่ง'
      : `⚔️ [ลูกศร] เดิน • พิมพ์ '${targetChars}' ปลดประตู • [Spacebar] รันโปรแกรม • [Backspace] ลบ`;
    ctx.fillText(guideText, 20, hudY + 18);

    const slotCount = 14;
    const slotSize = 34;
    const gap = 5;
    const startX = 20;
    const slotY = hudY + 26;

    for (let i = 0; i < slotCount; i++) {
      const sx = startX + i * (slotSize + gap);
      const item = queue[i];
      const isActive = i === this.activeStepIndex;

      ctx.fillStyle = isActive ? '#fde047' : '#334155';
      ctx.fillRect(sx, slotY, slotSize, slotSize);
      ctx.fillStyle = '#090f29';
      ctx.fillRect(sx + 2, slotY + 2, slotSize - 4, slotSize - 4);

      if (item) {
        const isMove = item.type === 'move';
        ctx.fillStyle = isActive ? '#10b981' : (isMove ? '#2563eb' : '#db2777');
        ctx.fillRect(sx + 3, slotY + 3, slotSize - 6, slotSize - 6);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px "Sarabun", "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (isMove) {
          const iconMap = {
            move_up: '⬆', move_down: '⬇', move_left: '⬅', move_right: '➡',
            forward: '⬆', backward: '⬇', left: '↩', right: '↪'
          };
          ctx.fillText(iconMap[item.cmd] || '⬆', sx + slotSize / 2, slotY + slotSize / 2 + 1);
        } else {
          ctx.fillText(item.char, sx + slotSize / 2, slotY + slotSize / 2 + 1);
        }
      }
    }
  }

  // -----------------------------------------------------------
  // Scene 2: Crystal Reflector (🔮 หอคอยคริสตัล 8-Bit)
  // -----------------------------------------------------------
  renderCrystalReflector(game, dt = 1) {
    this.dt = dt;
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shakeMag), Math.round((Math.random() - 0.5) * this.shakeMag));
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    const layout = this.computeBoardLayout(game.width, game.height, 50, 14);
    this.drawDioramaIsland(game.width, game.height, layout, 'crystal_spire');

    const hv = this.syncHeroTween(game);
    const beam = game.traceBeam();

    const drawables = [];
    const parsedWalls = this.getParsedWalls(game.walls);
    for (let i = 0; i < parsedWalls.length; i++) {
      const w = parsedWalls[i];
      drawables.push({ sortY: w.y, draw: () => this.drawCrystalSpireWall(w.x, w.y, layout) });
    }

    drawables.push({
      sortY: game.laser.y + 0.05,
      draw: () => this.drawLaserEmitter8Bit(game.laser, layout)
    });
    drawables.push({
      sortY: game.obelisk.y + 0.08,
      draw: () => this.drawArcaneObelisk8Bit(game.obelisk, layout, beam.hitsObelisk, game.isEnergized)
    });

    game.mirrors.forEach((m, idx) => {
      const dist = Math.abs(game.hero.x - m.x) + Math.abs(game.hero.y - m.y);
      drawables.push({
        sortY: m.y + 0.06,
        draw: () => this.drawPrismMirror8Bit(m, idx, layout, dist <= 1)
      });
    });

    drawables.push({
      sortY: hv.y + 0.15,
      draw: () => this.drawHero8Bit(hv.x, hv.y, hv.hop, layout, 'crystal_spire')
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < drawables.length; i++) drawables[i].draw();

    this.drawOpticalBeam(beam, layout, game.isEnergized);
    this.updateAndDrawFX();

    // Classic RPG Bottom Guide Box
    const hudH = 42;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#16114a', '#e9d5ff');
    ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (beam.hitsObelisk && !game.isEnergized) {
      ctx.fillStyle = '#fde047';
      ctx.fillText(`⚡ แสงโดนเสาแล้ว! รีบพิมพ์ตัวอักษร '${game.obelisk.char}' เพื่อปลดผนึก!`, this.logicalW / 2, hudY + hudH / 2 + 1);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`🔮 [ลูกศร] เดินไปใกล้กระจก • [Spacebar] หมุนกระจก 45° • เมื่อแสงโดนเสาพิมพ์ '${game.obelisk.char}'`, this.logicalW / 2, hudY + hudH / 2 + 1);
    }

    ctx.restore();
  }

  drawLaserEmitter8Bit(laser, layout) {
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = offsetX + laser.x * tileW + tileW / 2;
    const cy = offsetY + laser.y * tileH + tileH / 2;
    const sz = Math.round(Math.min(tileW, tileH) * 0.9);
    this.drawPixelSprite('emitter', 'crystal', cx, cy, sz, sz);
  }

  drawPrismMirror8Bit(mirror, idx, layout, isAdjacent) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = Math.round(offsetX + mirror.x * tileW + tileW / 2);
    const cy = Math.round(offsetY + mirror.y * tileH + tileH / 2);

    let curAng = this.mirrorVisuals.get(idx);
    if (curAng === undefined) curAng = mirror.angle;
    let diff = ((mirror.angle - curAng + 540) % 360) - 180;
    const rate = 1 - Math.pow(1 - 0.55, this.dt || 1);
    curAng += diff * rate;
    if (Math.abs(diff) < 1.0) curAng = mirror.angle;
    this.mirrorVisuals.set(idx, curAng);

    ctx.save();
    if (isAdjacent) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - tileW * 0.42, cy - tileH * 0.42, tileW * 0.84, tileH * 0.84);
    }

    // 8-bit pedestal base
    ctx.fillStyle = '#09091a';
    ctx.fillRect(cx - 10, cy + 4, 20, 8);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 8, cy + 5, 16, 4);

    // Rotated 8-bit Sapphire Mirror Bar
    const rad = ((curAng - 45) * Math.PI) / 180;
    ctx.translate(cx, cy - 2);
    ctx.rotate(rad);
    const len = Math.round(tileW * 0.64);
    ctx.fillStyle = '#09091a';
    ctx.fillRect(-len / 2 - 2, -6, len + 4, 12);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-len / 2, -4, len, 8);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-len / 2 + 2, -2, len - 4, 3);
    ctx.restore();
  }

  drawArcaneObelisk8Bit(obelisk, layout, hitsObelisk, isEnergized) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const cx = Math.round(offsetX + obelisk.x * tileW + tileW / 2);
    const cy = Math.round(offsetY + obelisk.y * tileH + tileH / 2);

    if (hitsObelisk || isEnergized) {
      const pulse = Math.floor(this.time / 8) % 2 === 0 ? 4 : 0;
      ctx.fillStyle = isEnergized ? 'rgba(52, 211, 153, 0.35)' : 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(cx - tileW * 0.48 - pulse / 2, cy - tileH * 0.48 - pulse / 2, tileW * 0.96 + pulse, tileH * 0.96 + pulse);
    }

    // 8-bit Obelisk Pillar
    ctx.fillStyle = '#09091a';
    ctx.fillRect(cx - 12, cy - 18, 24, 32);
    ctx.fillStyle = isEnergized ? '#10b981' : (hitsObelisk ? '#facc15' : '#a855f7');
    ctx.fillRect(cx - 10, cy - 16, 20, 28);
    ctx.fillStyle = isEnergized ? '#065f46' : '#3b0764';
    ctx.fillRect(cx - 8, cy - 14, 16, 24);

    this.drawFloatingKeyBadge(cx, cy - 2, obelisk.char, isEnergized ? '#059669' : '#7c3aed', hitsObelisk && !isEnergized);
  }

  drawOpticalBeam(beam, layout, isEnergized) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    if (!beam || !beam.path || beam.path.length < 2) return;

    const pts = beam.path.map(p => ({
      x: Math.round(offsetX + p.x * tileW + tileW / 2),
      y: Math.round(offsetY + p.y * tileH + tileH / 2 - 2)
    }));

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    };

    ctx.save();
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    ctx.strokeStyle = isEnergized ? 'rgba(52, 211, 153, 0.4)' : 'rgba(244, 63, 94, 0.4)';
    ctx.lineWidth = 8;
    tracePath();
    ctx.stroke();

    ctx.strokeStyle = isEnergized ? '#34d399' : '#fb7185';
    ctx.lineWidth = 4;
    tracePath();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    tracePath();
    ctx.stroke();

    // Pixel spark squares at bounce points
    ctx.fillStyle = '#ffffff';
    for (let i = 1; i < pts.length; i++) {
      const s = Math.floor(this.time / 6 + i) % 2 === 0 ? 6 : 4;
      ctx.fillRect(pts[i].x - s / 2, pts[i].y - s / 2, s, s);
    }
    ctx.restore();
  }

  // -----------------------------------------------------------
  // Scene 3: Dungeon Relic (🏛️ วิหารทองคำ 8-Bit)
  // -----------------------------------------------------------
  renderDungeonRelic(game, dt = 1) {
    this.dt = dt;
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shakeMag), Math.round((Math.random() - 0.5) * this.shakeMag));
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    const layout = this.computeBoardLayout(game.width, game.height, 50, 14);
    this.drawDioramaIsland(game.width, game.height, layout, 'sun_temple');

    // 8-bit Solar Target Pads on floor
    game.targets.forEach(t => {
      const matched = game.chests.some(c => c.x === t.x && c.y === t.y && c.char === t.char);
      this.drawSolarTarget8Bit(t, layout, matched);
    });

    const hv = this.syncHeroTween(game);
    const torchSet = new Set((game.torches || []).map(t => `${t.x},${t.y}`));

    const drawables = [];
    const parsedWalls = this.getParsedWalls(game.walls);
    for (let i = 0; i < parsedWalls.length; i++) {
      const w = parsedWalls[i];
      drawables.push({
        sortY: w.y,
        draw: () => this.drawTempleWall(w.x, w.y, layout, torchSet.has(w.key))
      });
    }

    game.chests.forEach(c => {
      const matched = game.targets.some(t => t.x === c.x && t.y === c.y && t.char === c.char);
      drawables.push({
        sortY: c.y + 0.08,
        draw: () => this.drawRelicChest(c, layout, matched)
      });
    });

    drawables.push({
      sortY: hv.y + 0.15,
      draw: () => this.drawHero8Bit(hv.x, hv.y, hv.hop, layout, 'sun_temple')
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < drawables.length; i++) drawables[i].draw();

    this.updateAndDrawFX();

    // Classic RPG Bottom Guide Box
    const hudH = 42;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#3b1908', '#fde68a');
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏛️ [ลูกศร] เดินและผลักหีบเข้าวงเวท • [พิมพ์อักษรข้างหีบ] ปลดโซ่ตรวน • [Spacebar] ย้อนเวลา 1 ก้าว ⏪', this.logicalW / 2, hudY + hudH / 2 + 1);

    ctx.restore();
  }

  drawSolarTarget8Bit(target, layout, isMatched) {
    const ctx = this.ctx;
    const { tileW, tileH, offsetX, offsetY } = layout;
    const px = offsetX + target.x * tileW;
    const py = offsetY + target.y * tileH;
    const cx = Math.round(px + tileW / 2);
    const cy = Math.round(py + tileH / 2);

    ctx.fillStyle = isMatched ? 'rgba(52, 211, 153, 0.35)' : 'rgba(251, 191, 36, 0.22)';
    ctx.fillRect(px + 4, py + 4, tileW - 8, tileH - 8);
    ctx.strokeStyle = isMatched ? '#34d399' : '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 5, tileW - 10, tileH - 10);

    ctx.fillStyle = isMatched ? '#a7f3d0' : '#fef08a';
    ctx.font = 'bold 14px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(target.char, cx, cy + 1);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadeView;
}
if (typeof window !== 'undefined') {
  window.ArcadeView = ArcadeView;
}
