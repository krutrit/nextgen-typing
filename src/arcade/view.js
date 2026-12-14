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
  },
  bastion: {
    '.': null,
    'k': '#0a0918', // deep midnight outline
    'w': '#ffffff', // specular white
    'h': '#c084fc', // bright wizard violet highlight
    'g': '#7c3aed', // royal mage purple mid
    'd': '#4c1d95', // deep violet shade
    'e': '#2e1065', // shadow indigo
    's': '#fed7aa', // warm skin highlight
    'm': '#fdba74', // skin shade
    'b': '#92400e', // staff wood mid
    'u': '#5c2808', // staff wood dark
    'l': '#fb923c', // fiery orange mid
    'o': '#ea580c', // deep fire orange
    'r': '#ef4444', // crimson flame / heart
    'f': '#fca5a5', // heart pink highlight
    'y': '#fde047', // bright gold / star / rune
    'a': '#f59e0b', // amber gold shade
    't': '#38bdf8', // bright frost cyan
    'c': '#e0f2fe', // ice specular highlight
    'q': '#0284c7', // deep frost blue
    'i': '#1e3a8a', // dark ice armor shadow
    'p': '#e879f9'  // arcane magenta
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
  ],
  // 16-bit Pixel Wizard's Bastion: Mage Hero (2 frames)
  wizard_hero: [
    '......kk........',
    '.....khhk.......',
    '....khggdk...kyk',
    '...khgggddk.kywk',
    '..kggggddddk.kbk',
    '.kddyyyyyyddkkbk',
    '...kskwskwkskkbk',
    '...ksmssssmskkbk',
    '....kmmmmmmk.kbk',
    '..kkhggggdddkkbk',
    '.khhgdyyyygddkbk',
    '.kgggddddddggkuk',
    '..kkdddddddeekuk',
    '...kddk..kddkkuk',
    '...keek..keek.k.',
    '...kkkk..kkkk...'
  ],
  wizard_hero_1: [
    '......kk........',
    '.....khhk.......',
    '....khggdk...kyk',
    '...khgggddk.kywk',
    '..kggggddddk.kbk',
    '.kddyyyyyyddkkbk',
    '...kskwskwkskkbk',
    '...ksmssssmskkbk',
    '....kmmmmmmk.kbk',
    '..kkhggggdddkkbk',
    '.khhgdyyyygddkbk',
    '.kgggddddddggkuk',
    '..kkdddddddeekuk',
    '..kddk....kddkuk',
    '..keek....keekk.',
    '..kkkk....kkkk..'
  ],
  // 16-bit Fire Slime (Left-Click Orange)
  slime_fire: [
    '.......kk.......',
    '......kyyk......',
    '.....klyylk.....',
    '....kllwwllk....',
    '...kllllllook...',
    '..klllyllllook..',
    '.kllllllloooork.',
    '.kllwkwllwkwrok.',
    '.kllwkwllwkwrok.',
    '.klllooooooorrk.',
    'kllloooookooorrk',
    'klloooooooooorrk',
    'kooooorrrrrrrork',
    '.koorrrrrrrrrrk.',
    '..kkrrrrrrrrkk..',
    '....kkkkkkkk....'
  ],
  // 16-bit Armored Ice Golem (Right-Click Cyan)
  golem_ice: [
    '....kkkkkkkk....',
    '...kcccttttqk...',
    '..kcctttttqqqk..',
    '.kcttwktwktqqqk.',
    '.kcttwktwktqqqk.',
    'kkctttttttqqqikk',
    'kcctccctttqqqiik',
    'kcttcwwttqqqqiik',
    'kcttcwwttqqqqiik',
    'kctttttttqqqqiik',
    'kqqkttttqqqqkqqk',
    'kiikqqqqqqqqkiik',
    '.kk.kqqqqqqk.kk.',
    '....kqqkkqqk....',
    '...kqiikkiiqk...',
    '...kkkk..kkkk...'
  ],
  // 16-bit Golden-Purple Rune Bat Spirit (Typing)
  bat_rune: [
    '................',
    '.kk..........kk.',
    'khhk..kkkk..khhk',
    'khggkkhyyhkkggdk',
    'khggghyyyyhgggdk',
    'kggkgywkywygkddk',
    '.kk.kywkywyk.kk.',
    '....kyyyyyyk....',
    '...khhyaayhhk...',
    '..khggyaayggdk..',
    '..kggkyaaykddk..',
    '...kk.kaak.kk...',
    '......kppk......',
    '.....kpwwpk.....',
    '......kkkk......',
    '................'
  ],
  // 16-bit Crowned Rune Spirit Boss (Typing)
  boss_rune: [
    '..k....kk....k..',
    '..ky..kyyk..yk..',
    '..kyykyyyykyyk..',
    '..kyyaaaaaayyk..',
    '.kkhhggggggddkk.',
    'khhggggppggggddk',
    'khggkwkppkwkggdk',
    'khggkwkppkwkggdk',
    'kgggppppppppggdk',
    'kggpyywwwwyyggdk',
    'kggpyywwwwyyggdk',
    'kgggppaaaappggdk',
    '.kddddddddddddk.',
    '..keeyyyyyyeek..',
    '...kkeeeeeekk...',
    '.....kkkkkk.....'
  ],
  // 16-bit Collectible Gold Star
  pickup_star: [
    '................',
    '.......kk.......',
    '......kwwk......',
    '......kyyk......',
    '.....kwyyyk.....',
    '.kkkkwyyyyakkkk.',
    'kwwyyyyyyyyyyyak',
    '.kkyyyyyyyyyakk.',
    '...kyyywwyyak...',
    '...kyyyyyyyak...',
    '..kyyyyaayyyak..',
    '..kyyak..kaayk..',
    '.kyyak....kaayk.',
    '.kakk......kkak.',
    '..kk........kk..',
    '................'
  ],
  // 16-bit Collectible Ruby Heart
  pickup_heart: [
    '................',
    '................',
    '..kkkk....kkkk..',
    '.kffffk..krrrrk.',
    'kfwwffrkkrfrrrrk',
    'kfwffrrrrfrrrrrk',
    'kffrrrrrrrrrrrok',
    'kfrrrrrrrrrrrrok',
    '.krrrrrrrrrrrok.',
    '..krrrrrrrrrok..',
    '...krrrrrrrok...',
    '....krrrrrok....',
    '.....krrrok.....',
    '......krok......',
    '.......kk.......',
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
    this.cachedBastionBg = null;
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
    this.cachedBastionBg = null;
  }

  resetVisuals() {
    this.heroVisual = null;
    this.chestVisuals.clear();
    this.mirrorVisuals.clear();
    this.activeStepIndex = -1;
    this.statusBanner = null;
    this.cachedIslandCanvas = null;
    this.cachedIslandKey = null;
    this.cachedBastionBg = null;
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

  // -----------------------------------------------------------
  // 16-bit Side-Scrolling Platformer with 3-Layer Parallax
  // -----------------------------------------------------------
  drawParallaxBackground(biome, camX) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;

    const themes = {
      elven_glade: {
        skyTop: '#1e3a8a', skyBot: '#38bdf8',
        farHill: '#1d4ed8', midHill: '#15803d', midDetail: '#166534',
        cloud: '#f0f9ff', sun: '#fef08a'
      },
      crystal_spire: {
        skyTop: '#090721', skyBot: '#312e81',
        farHill: '#1e1b4b', midHill: '#4c1d95', midDetail: '#6d28d9',
        cloud: '#c084fc', sun: '#e0f2fe'
      },
      sun_temple: {
        skyTop: '#7c2d12', skyBot: '#f59e0b',
        farHill: '#9a3412', midHill: '#b45309', midDetail: '#78350f',
        cloud: '#fed7aa', sun: '#fef9c3'
      }
    };
    const t = themes[biome] || themes.elven_glade;

    // Layer 0: 16-bit banded sky
    if (typeof ctx.createLinearGradient === 'function') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, t.skyTop);
      g.addColorStop(1, t.skyBot);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = t.skyTop;
    }
    ctx.fillRect(0, 0, w, h);

    // Pixel Sun / Moon (very slow 0.05x parallax)
    const sunX = Math.round(510 - (camX * 0.05) % 80);
    ctx.fillStyle = t.sun;
    ctx.fillRect(sunX, 34, 28, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(sunX - 4, 30, 36, 36);

    // Layer 1 (0.15x Parallax): Pixel Clouds / Stars & Far Mountain/Pyramid Peaks
    const farOff = Math.floor(camX * 0.15);
    ctx.fillStyle = t.cloud;
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 150 - farOff) % (w + 120) + (w + 120)) % (w + 120) - 60;
      const cy = 28 + (i % 3) * 26;
      if (biome === 'crystal_spire') {
        ctx.fillRect(cx, cy, 3, 3);
        ctx.fillRect(cx + 24, cy + 12, 2, 2);
      } else {
        ctx.fillRect(cx, cy + 6, 44, 10);
        ctx.fillRect(cx + 8, cy, 26, 8);
      }
    }

    ctx.fillStyle = t.farHill;
    for (let i = -1; i < 6; i++) {
      const mx = Math.floor(i * 160 - (farOff % 160));
      ctx.beginPath();
      ctx.moveTo(mx, h);
      ctx.lineTo(mx + 80, 145 + (i % 2) * 18);
      ctx.lineTo(mx + 160, h);
      ctx.closePath();
      ctx.fill();
    }

    // Layer 2 (0.45x Parallax): Mid-ground Trees / Crystal Towers / Temple Ruins
    const midOff = Math.floor(camX * 0.45);
    for (let i = -1; i < 8; i++) {
      const bx = Math.floor(i * 110 - (midOff % 110));
      const bh = 75 + ((i * 37) & 31);
      ctx.fillStyle = t.midHill;
      ctx.fillRect(bx, h - bh - 36, 88, bh + 36);
      ctx.fillStyle = t.midDetail;
      ctx.fillRect(bx + 10, h - bh - 26, 16, 14);
      ctx.fillRect(bx + 46, h - bh - 18, 18, 16);
    }
  }

  renderPlatformer(game, dt = 1) {
    this.dt = dt;
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shakeMag), Math.round((Math.random() - 0.5) * this.shakeMag));
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    const camX = Math.round(game.cameraX || 0);
    const biome = game.biome || 'elven_glade';
    const palKey = biome === 'crystal_spire' ? 'crystal' : (biome === 'sun_temple' ? 'temple' : 'elven');

    // 1. 3-Layer Parallax Background
    this.drawParallaxBackground(biome, camX);

    // 2. Foreground World (1.0x scroll)
    const platColors = {
      elven_glade: { top: '#22c55e', topHi: '#86efac', body: '#92400e', shade: '#5c2808' },
      crystal_spire: { top: '#38bdf8', topHi: '#e0f2fe', body: '#312e81', shade: '#1e1b4b' },
      sun_temple: { top: '#f59e0b', topHi: '#fde68a', body: '#9a5b32', shade: '#633519' }
    }[biome] || { top: '#22c55e', topHi: '#86efac', body: '#92400e', shade: '#5c2808' };

    for (let i = 0; i < game.platforms.length; i++) {
      const p = game.platforms[i];
      const sx = Math.round(p.x - camX);
      if (sx + p.w < -20 || sx > this.logicalW + 20) continue;
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(sx - 2, p.y - 2, p.w + 4, p.h + 4);
      ctx.fillStyle = platColors.body;
      ctx.fillRect(sx, p.y + 6, p.w, p.h - 6);
      ctx.fillStyle = platColors.shade;
      for (let bx = 0; bx < p.w; bx += 24) {
        ctx.fillRect(sx + bx, p.y + 14, 2, Math.max(0, p.h - 14));
      }
      ctx.fillStyle = platColors.top;
      ctx.fillRect(sx, p.y, p.w, 8);
      ctx.fillStyle = platColors.topHi;
      ctx.fillRect(sx, p.y, p.w, 3);
    }

    // Bounce Springs
    for (let i = 0; i < game.springs.length; i++) {
      const sp = game.springs[i];
      const sx = Math.round(sp.x - camX);
      if (sx + sp.w < -10 || sx > this.logicalW + 10) continue;
      const lift = sp.bounceTimer > 0 ? 5 : 0;
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(sx - 1, sp.y - lift - 1, sp.w + 2, sp.h + lift + 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx + 6, sp.y + 4 - lift, sp.w - 12, sp.h - 4 + lift);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx, sp.y - lift, sp.w, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx + 4, sp.y - lift, sp.w - 8, 2);
    }

    // Spinning 16-bit Gold Coins / Rings
    const coinBob = Math.round(Math.sin(this.time * 0.12) * 2);
    for (let i = 0; i < game.coins.length; i++) {
      const c = game.coins[i];
      if (c.collected) continue;
      const sx = Math.round(c.x - camX);
      if (sx < -16 || sx > this.logicalW + 16) continue;
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(sx - 6, c.y + coinBob - 6, 12, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx - 4, c.y + coinBob - 4, 8, 8);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(sx - 3, c.y + coinBob - 3, 3, 3);
    }

    // Goal Flagpole / Warp Portal
    const gx = Math.round(game.goal.x - camX);
    if (gx > -60 && gx < this.logicalW + 60) {
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(gx + 10, game.goal.y - 2, 8, game.goal.h + 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(gx + 12, game.goal.y, 4, game.goal.h);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(gx + 9, game.goal.y - 6, 10, 8);
      // Waving 16-bit flag
      const wave = Math.floor(this.time / 10) % 2 === 0 ? 0 : 2;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(gx + 16, game.goal.y + 4 + wave, 26, 14);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(gx + 22, game.goal.y + 8 + wave, 8, 6);
    }

    // Typing Enemies / Drones / Chests with Floating Thai Character Badges
    for (let i = 0; i < game.targets.length; i++) {
      const t = game.targets[i];
      if (t.defeated) continue;
      const sx = Math.round(t.x - camX);
      if (sx < -40 || sx > this.logicalW + 40) continue;
      const cx = sx + t.w / 2;
      const cy = t.y + t.h / 2;

      if (t.kind === 'slime') {
        const squish = Math.floor(this.time / 12 + i) % 2 === 0 ? 0 : 2;
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, t.y + squish, t.w + 4, t.h - squish + 2);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(sx, t.y + 2 + squish, t.w, t.h - 2 - squish);
        ctx.fillStyle = '#f9a8d4';
        ctx.fillRect(sx + 3, t.y + 4 + squish, t.w - 8, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 5, t.y + 10 + squish, 4, 4);
        ctx.fillRect(sx + 15, t.y + 10 + squish, 4, 4);
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx + 7, t.y + 11 + squish, 2, 3);
        ctx.fillRect(sx + 17, t.y + 11 + squish, 2, 3);
      } else if (t.kind === 'drone') {
        const hover = Math.round(Math.sin(this.time * 0.14 + i) * 3);
        this.drawPixelSprite('crystal_wall', 'crystal', cx, cy + hover, 28, 28);
      } else {
        this.drawPixelSprite('chest_locked', 'temple', cx, cy, 28, 28);
      }

      const badgeColor = t.kind === 'drone' ? '#7c3aed' : (t.kind === 'guardian' ? '#dc2626' : '#db2777');
      this.drawFloatingKeyBadge(cx, t.y - 14, t.char, badgeColor, true);
    }

    // Flying 16-bit Magic Spell Projectiles
    for (let i = 0; i < game.projectiles.length; i++) {
      const pr = game.projectiles[i];
      const px = Math.round(pr.x - camX);
      const py = Math.round(pr.y);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = pr.color;
      ctx.fillRect(px - 4, py - 4, 8, 8);
    }

    // 16-bit Side-View Hero (Flips Left/Right, blinks when invulnerable)
    const h = game.hero;
    const blinkHide = h.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
    if (!blinkHide) {
      const hx = Math.round(h.x - camX + h.w / 2);
      const hy = Math.round(h.y + h.h / 2);
      const isMoving = Math.abs(h.vx) > 0.35;
      const frameIdx = !h.onGround ? 1 : (isMoving ? Math.floor(this.time / 8) % 2 : 0);
      const spriteName = `hero_${palKey}_${frameIdx}`;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(h.facing || 1, 1);
      this.drawPixelSprite(spriteName, palKey, 0, 0, 32, 32);
      ctx.restore();
    }

    // FX Particles & Popups (offset by cameraX for world-space bursts)
    this.updateAndDrawFX();

    // Top-Left 16-bit HUD: Hearts + Score + Distance Bar
    this.drawRpgBox(8, 8, 210, 30, 'rgba(15, 27, 76, 0.9)', '#fde047');
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const heartsStr = '❤️'.repeat(game.hearts) + '🖤'.repeat(Math.max(0, game.maxHearts - game.hearts));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${heartsStr}  ⭐ ${game.score}`, 18, 24);

    // Mini progress bar top-right
    const prog = Math.max(0, Math.min(1, game.hero.x / Math.max(1, game.goal.x)));
    this.drawRpgBox(this.logicalW - 158, 8, 150, 26, 'rgba(15, 27, 76, 0.9)', '#94a3b8');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(this.logicalW - 148, 17, 130, 8);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(this.logicalW - 148, 17, Math.round(130 * prog), 8);

    // Bottom SNES Guide Bar
    const hudH = 34;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#10205c', '#fde047');
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (game.status === 'lost') {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('💔 หัวใจหมดแล้ว! กด [Spacebar] เพื่อเริ่มด่านนี้ใหม่อีกครั้ง', this.logicalW / 2, hudY + hudH / 2 + 1);
    } else {
      ctx.fillText('🕹️ [⬅ ➡] วิ่งซ้าย-ขวา • [Spacebar / ⬆] กระโดด • [พิมพ์อักษรบนหัวศัตรู] ยิงพลังเวทปราบศัตรู! 🚩', this.logicalW / 2, hudY + hudH / 2 + 1);
    }

    ctx.restore();
  }

  // Alias for particle FX system
  updateAndDrawParticles() {
    this.updateAndDrawFX();
  }

  // -----------------------------------------------------------
  // Scene 4: Pixel Wizard's Bastion (16-bit Top-Down Mouse + Keyboard)
  // -----------------------------------------------------------
  drawBastionBgRaw(ctx) {
    const w = this.logicalW || 640;
    const h = this.logicalH || 360;
    const wallTop = 48;
    const wallBot = 320;
    const wallLeft = 24;
    const wallRight = w - 24;

    // Outer castle dark base
    ctx.fillStyle = '#141628';
    ctx.fillRect(0, 0, w, h);

    // 16-bit Zelda SNES Courtyard Stone Tiles (32x32 flagstones)
    const tile = 32;
    for (let y = wallTop; y < wallBot; y += tile) {
      for (let x = wallLeft; x < wallRight; x += tile) {
        const tx = Math.floor((x - wallLeft) / tile);
        const ty = Math.floor((y - wallTop) / tile);
        const isEven = (tx + ty) % 2 === 0;
        const tw = Math.min(tile, wallRight - x);
        const th = Math.min(tile, wallBot - y);

        ctx.fillStyle = isEven ? '#2c3352' : '#262c47';
        ctx.fillRect(x, y, tw, th);

        // Beveled 16-bit stone top/left highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(x, y, tw, 2);
        ctx.fillRect(x, y, 2, th);

        // Stone mortar shadow
        ctx.fillStyle = '#1b2036';
        ctx.fillRect(x, y + th - 2, tw, 2);
        ctx.fillRect(x + tw - 2, y, 2, th);

        // Deterministic 16-bit moss / stone speckles
        const hash = (tx * 19 + ty * 37) % 7;
        if (hash === 0) {
          ctx.fillStyle = '#3b4469';
          ctx.fillRect(x + 8, y + 10, 6, 2);
          ctx.fillRect(x + 10, y + 12, 4, 2);
        } else if (hash === 4) {
          ctx.fillStyle = '#1f2540';
          ctx.fillRect(x + 18, y + 20, 6, 2);
        }
      }
    }

    // Subtle carved arcane courtyard center emblem (crisp pixel rects, zero radial gradients)
    const cx = Math.round(w / 2);
    const cy = Math.round((wallTop + wallBot) / 2);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 56, cy - 40, 112, 80);
    ctx.strokeRect(cx - 38, cy - 26, 76, 52);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.fillRect(cx - 12, cy - 12, 24, 24);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.2)';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);

    // Top Castle Stone Battlement Wall
    ctx.fillStyle = '#3b3f63';
    ctx.fillRect(0, 0, w, wallTop);
    ctx.fillStyle = '#525885';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#252845';
    ctx.fillRect(0, wallTop - 10, w, 10);
    // Top wall brick joints
    ctx.fillStyle = '#16182c';
    for (let bx = 0; bx < w; bx += 32) {
      ctx.fillRect(bx, 6, 2, 18);
      ctx.fillRect(bx + 16, 24, 2, 14);
    }
    ctx.fillRect(0, 22, w, 2);
    ctx.fillRect(0, wallTop - 2, w, 2);

    // Left & Right Castle Stone Walls
    ctx.fillStyle = '#35395b';
    ctx.fillRect(0, wallTop, wallLeft, wallBot - wallTop);
    ctx.fillRect(wallRight, wallTop, w - wallRight, wallBot - wallTop);
    ctx.fillStyle = '#4e5480';
    ctx.fillRect(wallLeft - 4, wallTop, 2, wallBot - wallTop);
    ctx.fillRect(wallRight + 2, wallTop, 2, wallBot - wallTop);
    ctx.fillStyle = '#16182c';
    ctx.fillRect(wallLeft - 2, wallTop, 2, wallBot - wallTop);
    ctx.fillRect(wallRight, wallTop, 2, wallBot - wallTop);
    for (let by = wallTop; by < wallBot; by += 24) {
      ctx.fillRect(0, by, wallLeft, 2);
      ctx.fillRect(wallRight, by, w - wallRight, 2);
    }

    // Bottom Castle Wall Border (behind HUD bar)
    ctx.fillStyle = '#252845';
    ctx.fillRect(0, wallBot, w, h - wallBot);
    ctx.fillStyle = '#4e5480';
    ctx.fillRect(0, wallBot, w, 3);
    ctx.fillStyle = '#121426';
    ctx.fillRect(0, wallBot + 3, w, 2);

    // Inner courtyard top/left wall drop shadows
    ctx.fillStyle = 'rgba(10, 9, 24, 0.35)';
    ctx.fillRect(wallLeft, wallTop, wallRight - wallLeft, 6);
    ctx.fillRect(wallLeft, wallTop, 5, wallBot - wallTop);

    // Static Iron Torch Sconces (flames animated per-frame on top)
    const sconces = [
      { x: 120, y: 36 },
      { x: 320, y: 36 },
      { x: 520, y: 36 },
      { x: 12, y: 184 },
      { x: w - 12, y: 184 }
    ];
    for (let i = 0; i < sconces.length; i++) {
      const s = sconces[i];
      ctx.fillStyle = '#0a0918';
      ctx.fillRect(s.x - 6, s.y - 2, 12, 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(s.x - 4, s.y, 8, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(s.x - 3, s.y, 6, 2);
    }
  }

  ensureBastionBg() {
    if (this.cachedBastionBg) return this.cachedBastionBg;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    try {
      const off = document.createElement('canvas');
      off.width = this.logicalW || 640;
      off.height = this.logicalH || 360;
      const octx = off.getContext('2d');
      if (!octx) return null;
      octx.imageSmoothingEnabled = false;
      this.drawBastionBgRaw(octx);
      this.cachedBastionBg = off;
      return off;
    } catch (_) {
      return null;
    }
  }

  drawBastionTorches() {
    const ctx = this.ctx;
    const w = this.logicalW || 640;
    const sconces = [
      { x: 120, y: 32 },
      { x: 320, y: 32 },
      { x: 520, y: 32 },
      { x: 12, y: 180 },
      { x: w - 12, y: 180 }
    ];
    const flick = Math.floor(this.time / 8) % 2;
    for (let i = 0; i < sconces.length; i++) {
      const s = sconces[i];
      const f = (flick + i) % 2;
      // Cheap translucent warm pixel glow (no createRadialGradient)
      ctx.fillStyle = f === 0 ? 'rgba(251, 146, 60, 0.16)' : 'rgba(253, 224, 71, 0.12)';
      ctx.fillRect(s.x - 14, s.y - 12, 28, 24);
      // Crisp 16-bit pixel flame
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(s.x - 4, s.y - 6 - f, 8, 8 + f);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(s.x - 3, s.y - 8 - f, 6, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(s.x - 2, s.y - 6, 4, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x - 1, s.y - 4, 2, 2);
    }
  }

  // Mini 16-bit Left/Right Mouse Icon Badge above enemies
  drawMiniMouseBadge(cx, topY, side = 'left') {
    const ctx = this.ctx;
    const bob = Math.floor(this.time / 14) % 2 === 0 ? -1 : 0;
    const rx = Math.round(cx);
    const ry = Math.round(topY + bob);
    const isLeft = side === 'left';
    const accent = isLeft ? '#fb923c' : '#38bdf8';

    // Dark pixel outline
    ctx.fillStyle = '#0a0918';
    ctx.fillRect(rx - 8, ry - 9, 16, 18);
    // Mouse body
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(rx - 6, ry - 7, 12, 14);
    // Lower palm shade
    ctx.fillStyle = '#64748b';
    ctx.fillRect(rx - 6, ry + 1, 12, 6);
    // Button divider line
    ctx.fillStyle = '#0a0918';
    ctx.fillRect(rx - 1, ry - 7, 2, 8);
    ctx.fillRect(rx - 6, ry, 12, 1);

    // Highlight active mouse button (Orange Left / Cyan Right)
    ctx.fillStyle = accent;
    if (isLeft) {
      ctx.fillRect(rx - 6, ry - 7, 5, 7);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(rx - 5, ry - 6, 2, 2);
    } else {
      ctx.fillRect(rx + 1, ry - 7, 5, 7);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(rx + 3, ry - 6, 2, 2);
    }
  }

  // Crisp 16-bit Integer-Aligned Pixel Crosshair
  drawCrosshair16Bit(vx, vy, lastAction = null, feedbackTimer = 0) {
    const ctx = this.ctx;
    const cx = Math.round(vx);
    const cy = Math.round(vy);
    const active = feedbackTimer > 0;

    let mainColor = '#ffffff';
    let glowColor = '#fde047';
    if (active && lastAction === 'fire') {
      mainColor = '#fb923c';
      glowColor = '#fde047';
    } else if (active && lastAction === 'frost') {
      mainColor = '#38bdf8';
      glowColor = '#e0f2fe';
    } else if (active && lastAction === 'lightning') {
      mainColor = '#fde047';
      glowColor = '#f59e0b';
    }

    ctx.save();
    // Feedback glow ring on action
    if (active) {
      const expand = Math.round((1 - Math.min(1, feedbackTimer / 14)) * 6);
      const rad = 10 + expand;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Dark pixel outline for high visibility on any tile
    ctx.fillStyle = '#0a0918';
    ctx.fillRect(cx - 10, cy - 2, 7, 4);
    ctx.fillRect(cx + 3, cy - 2, 7, 4);
    ctx.fillRect(cx - 2, cy - 10, 4, 7);
    ctx.fillRect(cx - 2, cy + 3, 4, 7);
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    // Crisp crosshair ticks
    ctx.fillStyle = mainColor;
    ctx.fillRect(cx - 9, cy - 1, 5, 2);
    ctx.fillRect(cx + 4, cy - 1, 5, 2);
    ctx.fillRect(cx - 1, cy - 9, 2, 5);
    ctx.fillRect(cx - 1, cy + 4, 2, 5);

    // Center specular pixel
    ctx.fillStyle = glowColor;
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    ctx.restore();
  }

  renderMouseArcade(game, dt = 1) {
    this.dt = dt;
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.shakeTime > 0) {
      ctx.translate(
        Math.round((Math.random() - 0.5) * this.shakeMag),
        Math.round((Math.random() - 0.5) * this.shakeMag)
      );
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // 1. Cached Courtyard Backdrop + Animated Torches + Stone Pillars
    const cachedBg = this.ensureBastionBg();
    if (cachedBg && typeof ctx.drawImage === 'function') {
      ctx.drawImage(cachedBg, 0, 0);
    } else {
      this.drawBastionBgRaw(ctx);
    }
    this.drawBastionTorches();

    const pillars = game.pillars || [];
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const pw = p.w || (p.r ? p.r * 2 : 28);
      const ph = p.h || (p.r ? p.r * 2 : 28);
      const px = Math.round(p.w ? p.x : p.x - pw / 2);
      const py = Math.round(p.h ? p.y : p.y - ph / 2);

      // Pillar shadow
      ctx.fillStyle = 'rgba(10, 9, 24, 0.45)';
      ctx.fillRect(px + 3, py + ph - 2, pw, 7);
      // Pillar outline & stone body
      ctx.fillStyle = '#0a0918';
      ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(px, py, pw, ph);
      // Top carved cap highlight
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(px, py, pw, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px + 2, py + 2, pw - 4, 2);
      // Fluted pillar vertical shading
      ctx.fillStyle = '#334155';
      ctx.fillRect(px + 4, py + 8, 3, Math.max(0, ph - 12));
      ctx.fillRect(px + pw - 7, py + 8, 3, Math.max(0, ph - 12));
    }

    // 2. Danger Zones (Pulsing Telegraphed Warning Circles)
    const dangerZones = game.dangerZones || [];
    for (let i = 0; i < dangerZones.length; i++) {
      const dz = dangerZones[i];
      const dx = Math.round(dz.x);
      const dy = Math.round(dz.y);
      const dr = Math.max(8, Math.round(dz.r || 28));
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.25 + i);

      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${(0.16 + pulse * 0.16).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pulse > 0.5 ? '#fde047' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.stroke();

      // Inner warning exclamation mark
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 14px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', dx, dy + 1);
      ctx.restore();
    }

    // 3. Pickups (Bobbing 16-bit Stars & Hearts)
    const pickups = game.pickups || [];
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      if (pk.collected) continue;
      const px = Math.round(pk.x);
      const py = Math.round(pk.y);
      const bob = Math.round(Math.sin(this.time * 0.14 + i) * 2);
      ctx.fillStyle = 'rgba(10, 9, 24, 0.35)';
      ctx.fillRect(px - 7, py + 8, 14, 4);
      const spriteName = pk.type === 'heart' ? 'pickup_heart' : 'pickup_star';
      this.drawPixelSprite(spriteName, 'bastion', px, py + bob, 20, 20);
    }

    // 4. Enemies (Sprites + Color-Coded Aura + Mouse/Rune Badges)
    const enemies = game.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.alive === false) continue;
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);
      const er = Math.round(e.r || 16);
      const isBoss = e.type === 'boss_rune';
      const isRune = e.type === 'bat_rune' || isBoss;
      const isIce = e.type === 'golem_ice' && (e.shield > 0 || e.color === 'blue');
      const sz = isBoss ? 38 : 30;
      const hover = isRune
        ? Math.round(Math.sin(this.time * 0.16 + i) * 3)
        : (Math.floor(this.time / 12 + i) % 2 === 0 ? 0 : 1);

      // Floor shadow
      ctx.fillStyle = 'rgba(10, 9, 24, 0.42)';
      ctx.fillRect(ex - Math.round(er * 0.75), ey + Math.round(er * 0.65), Math.round(er * 1.5), 5);

      // Color-coded aura ring under enemy
      ctx.save();
      if (isRune) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
        ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      } else if (isIce) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      } else {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
        ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      }
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, er + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Enemy 16x16 Pixel Sprite
      const spriteName = PIXEL_SPRITES[e.type] ? e.type : 'slime_fire';
      this.drawPixelSprite(spriteName, 'bastion', ex, ey + hover, sz, sz);

      // Hit flash feedback
      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(ex - Math.round(sz / 2), ey - Math.round(sz / 2), sz, sz);
      }

      // Color-coded action badge above enemy
      const badgeY = ey - Math.round(sz / 2) - 12;
      if (isRune) {
        const activeChar = (e.chars && e.chars[e.charIndex]) ? e.chars[e.charIndex] : (e.char || '?');
        this.drawFloatingKeyBadge(ex, badgeY, activeChar, '#d97706', true);
      } else if (isIce) {
        this.drawMiniMouseBadge(ex, badgeY, 'right');
      } else {
        this.drawMiniMouseBadge(ex, badgeY, 'left');
      }
    }

    // 5. Hero + Faint Dotted Aim Line + Stage 1 Arrow Hints
    const hero = game.hero || { x: 320, y: 200, facing: 1, invulnTimer: 0 };
    const hx = Math.round(hero.x);
    const hy = Math.round(hero.y);
    const facing = hero.facing || 1;
    const ch = game.crosshair;

    // Faint dotted pixel aim line from hero staff to crosshair when inBounds
    if (ch && ch.inBounds) {
      const sx = hx + facing * 10;
      const sy = hy - 2;
      const dx = ch.x - sx;
      const dy = ch.y - sy;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const steps = Math.min(28, Math.floor(dist / 10));
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          ctx.fillRect(Math.round(sx + dx * t) - 1, Math.round(sy + dy * t) - 1, 2, 2);
        }
      }
    }

    const blinkHide = hero.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
    if (!blinkHide) {
      // Hero floor shadow
      ctx.fillStyle = 'rgba(10, 9, 24, 0.45)';
      ctx.fillRect(hx - 11, hy + 11, 22, 5);

      const isMoving = Math.abs(hero.vx || 0) > 0.2 || Math.abs(hero.vy || 0) > 0.2;
      const heroSprite = isMoving && Math.floor(this.time / 8) % 2 === 1 ? 'wizard_hero_1' : 'wizard_hero';
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(facing, 1);
      this.drawPixelSprite(heroSprite, 'bastion', 0, 0, 32, 32);
      ctx.restore();
    }

    // Stage 1 gentle arrow movement hints around hero
    if (game.stage === 1 && (game.phase === 'move' || this.time < 240)) {
      const hintPulse = Math.floor(this.time / 18) % 2 === 0 ? 1 : 0;
      ctx.save();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.font = 'bold 11px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', hx, hy - 24 - hintPulse);
      ctx.fillText('▼', hx, hy + 25 + hintPulse);
      ctx.fillText('◀', hx - 25 - hintPulse, hy);
      ctx.fillText('▶', hx + 25 + hintPulse, hy);
      ctx.restore();
    }

    // 6. Projectiles (Fireballs, Frost Rings, Jagged Gold Lightning Bolts) + Particles
    const projectiles = game.projectiles || [];
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const px = Math.round(pr.x);
      const py = Math.round(pr.y);

      if (pr.type === 'lightning') {
        const tx = Math.round(pr.tx !== undefined ? pr.tx : px);
        const ty = Math.round(pr.ty !== undefined ? pr.ty : py);
        const midX1 = Math.round(px + (tx - px) * 0.33 + (i % 2 === 0 ? 7 : -7));
        const midY1 = Math.round(py + (ty - py) * 0.33 - 6);
        const midX2 = Math.round(px + (tx - px) * 0.66 + (i % 2 === 0 ? -7 : 7));
        const midY2 = Math.round(py + (ty - py) * 0.66 + 6);

        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(midX1, midY1);
        ctx.lineTo(midX2, midY2);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(midX1, midY1);
        ctx.lineTo(midX2, midY2);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'frost') {
        // Expanding cyan pixel frost ring
        const rad = 10 + Math.round((1 - Math.max(0, Math.min(1, (pr.life || 10) / 18))) * 8);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(px - rad, py - rad, rad * 2, rad * 2);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.strokeRect(px - rad + 2, py - rad + 2, (rad - 2) * 2, (rad - 2) * 2);
      } else {
        // Fireball (default)
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }

    this.updateAndDrawParticles();

    // 7. 16-bit Pixel Crosshair
    if (ch && (ch.inBounds || ch.feedbackTimer > 0)) {
      this.drawCrosshair16Bit(ch.x, ch.y, ch.lastAction, ch.feedbackTimer);
    }

    // 8. Top-Left SNES HUD + Phase Indicator + Hint Banner + Bottom SNES Guide Bar
    const hearts = Math.max(0, game.hearts ?? 3);
    const maxHearts = Math.max(hearts, game.maxHearts ?? 3);
    const defeated = game.defeatedCount ?? 0;
    const targetDefeats = Math.max(1, game.targetDefeats ?? 8);
    const score = game.score ?? 0;

    this.drawRpgBox(8, 6, 290, 32, 'rgba(16, 26, 74, 0.92)', '#fde047');
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, maxHearts - hearts));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${heartsStr}  ⚔️ ${defeated}/${targetDefeats}  ⭐ ${score}`, 18, 22);

    // Top-Right Phase & Progress Box
    const phaseLabels = {
      move: '🏃 หลบหลีก',
      combat: '🔥 ต่อสู้',
      rune: '⌨️ พิมพ์รูน'
    };
    const phaseText = phaseLabels[game.phase] || '⚔️ ปกป้องป้อม';
    const stageNum = game.stage || 1;
    this.drawRpgBox(this.logicalW - 196, 6, 188, 32, 'rgba(16, 26, 74, 0.92)', '#c084fc');
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(`ด่าน ${stageNum} • ${phaseText}`, this.logicalW - 102, 22);

    // Hint Message Banner (e.g. 'ลองคลิกขวา ❄️' / 'ลองคลิกซ้าย 🔥')
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      const boxW = 240;
      const boxX = Math.round((this.logicalW - boxW) / 2);
      this.drawRpgBox(boxX, 50, boxW, 28, 'rgba(76, 29, 149, 0.94)', '#fde047');
      ctx.fillStyle = '#fef9c3';
      ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.hintMessage.text, this.logicalW / 2, 65);
    }

    // Bottom SNES Guide Bar
    const hudH = 32;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#121c54', '#fde047');
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (game.status === 'lost') {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('💔 หัวใจหมดแล้ว! กด [Spacebar] เพื่อเริ่มด่านนี้ใหม่อีกครั้ง', this.logicalW / 2, hudY + hudH / 2 + 1);
    } else {
      ctx.fillStyle = '#fef08a';
      ctx.fillText('⬅️⬆️⬇️➡️ เดิน | 🖱️ซ้าย 🔥 | 🖱️ขวา ❄️ | ⌨️ พิมพ์รูน', this.logicalW / 2, hudY + hudH / 2 + 1);
    }

    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArcadeView;
}
if (typeof window !== 'undefined') {
  window.ArcadeView = ArcadeView;
}
