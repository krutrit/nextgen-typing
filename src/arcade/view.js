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
  ],
  // 16-bit Gradius-style Crystal Starfighter Ship (facing right, crystal palette)
  ship_hero: [
    '................',
    '....kkkk........',
    '...krrcck.......',
    '...kccddkk......',
    '..kccddddkk.....',
    '.kkccddddggkk...',
    'kykccddgwhhggkk.',
    'kwwccddgwhhhgggk',
    'kwwccddgwhhhgggk',
    'kykccddgwhhggkk.',
    '.kkccddddggkk...',
    '..kccddddkk.....',
    '...kccddkk......',
    '...krrcck.......',
    '....kkkk........',
    '................'
  ],
  // 16-bit Donkey Kong-style Minecart + Hero (standing, temple palette)
  minecart_hero: [
    '.....kkkkkk.....',
    '....khhggddk....',
    '...khggyyggdk...',
    '...kssssssssk...',
    '...kskwskwksk...',
    '....kmmmmmmk....',
    '..kkrrggggddkk..',
    '.kcckkkkkkkkcck.',
    '.kccbbbbbbbbcck.',
    '.kcabllllllback.',
    '.kcabbbbbbbback.',
    '.kccuuuuuuuucck.',
    '..kkkkkkkkkkkk..',
    '..kcck....kcck..',
    '..kack....kack..',
    '...kk......kk...'
  ],
  // 16-bit Minecart + Hero Crouched/Ducking pose (lower profile, temple palette)
  minecart_hero_duck: [
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....khhggddk....',
    '...kskwskwksk...',
    '.kcckkkkkkkkcck.',
    '.kccbbbbbbbbcck.',
    '.kcabllllllback.',
    '.kcabbbbbbbback.',
    '.kccuuuuuuuucck.',
    '..kkkkkkkkkkkk..',
    '..kcck....kcck..',
    '..kack....kack..',
    '...kk......kk...'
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
  // 16-bit Side-Scrolling Platformer with 3-Layer Parallax (3 Distinct Genres)
  // -----------------------------------------------------------
  drawParallaxBackground(biome, camX) {
    if (biome === 'crystal_spire' || biome === 'shmup_shooter') {
      this.drawShmupParallax(camX);
      return;
    }
    if (biome === 'sun_temple' || biome === 'minecart_runner') {
      this.drawMinecartParallax(camX);
      return;
    }
    this.drawElvenForestParallax(camX);
  }

  // Style 1 Parallax: Sunlit 16-bit Elven Forest (Mario Platformer)
  drawElvenForestParallax(camX) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;

    // Layer 0: Bright sunlit sky gradient
    if (typeof ctx.createLinearGradient === 'function') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1d4ed8');
      g.addColorStop(0.55, '#38bdf8');
      g.addColorStop(1, '#bae6fd');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#38bdf8';
    }
    ctx.fillRect(0, 0, w, h);

    // Pixel Sun (0.05x parallax)
    const sunX = Math.round(520 - (camX * 0.05) % 90);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.fillRect(sunX - 6, 26, 40, 40);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sunX, 32, 28, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sunX + 4, 36, 10, 8);

    // Layer 1 (0.14x Parallax): Puffy Pixel Clouds + Distant Rolling Hills
    const farOff = Math.floor(camX * 0.14);
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 145 - farOff) % (w + 140) + (w + 140)) % (w + 140) - 70;
      const cy = 28 + (i % 3) * 26;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx + 2, cy + 12, 48, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy + 6, 48, 10);
      ctx.fillRect(cx + 8, cy, 28, 10);
      ctx.fillRect(cx + 16, cy - 4, 14, 6);
    }

    ctx.fillStyle = '#2563eb';
    for (let i = -1; i < 6; i++) {
      const mx = Math.floor(i * 160 - (farOff % 160));
      const peakY = 152 + (i % 2) * 18;
      ctx.beginPath();
      ctx.moveTo(mx, h);
      ctx.lineTo(mx + 80, peakY);
      ctx.lineTo(mx + 160, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(mx + 68, peakY + 14, 24, 6);
      ctx.fillStyle = '#2563eb';
    }

    // Layer 2 (0.42x Parallax): Sunlit Elven Forest Trees
    const midOff = Math.floor(camX * 0.42);
    for (let i = -1; i < 9; i++) {
      const tx = Math.floor(i * 96 - (midOff % 96));
      const th = 78 + ((i * 31) & 31);
      const canopyY = h - th - 58;
      // Wood trunk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx + 30, canopyY + 34, 14, th + 30);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(tx + 32, canopyY + 34, 6, th + 30);
      // Layered pixel forest canopy
      ctx.fillStyle = '#14532d';
      ctx.fillRect(tx + 4, canopyY + 14, 68, 36);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(tx + 8, canopyY + 6, 60, 32);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(tx + 16, canopyY, 44, 18);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(tx + 22, canopyY + 2, 18, 6);
    }
  }

  // Style 2 Parallax: Deep Indigo-Navy Space Starfield & Crystal Nebulae (Gradius Shmup)
  drawShmupParallax(camX) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;

    // Layer 0: Deep indigo-navy space sky
    if (typeof ctx.createLinearGradient === 'function') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#040514');
      g.addColorStop(0.55, '#0c1033');
      g.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#040514';
    }
    ctx.fillRect(0, 0, w, h);

    // Layer 1 (0.15x Parallax): Twinkling multi-depth starfield
    const starOff = Math.floor(camX * 0.15 + this.time * 0.3);
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 73 - starOff) % (w + 20) + (w + 20)) % (w + 20) - 10;
      const sy = 14 + ((i * 47) % (h - 60));
      const twinkle = (Math.floor(this.time / 10) + i) % 5 === 0;
      ctx.fillStyle = i % 4 === 0 ? '#38bdf8' : (i % 7 === 0 ? '#fde047' : '#ffffff');
      const sz = twinkle ? 3 : (i % 3 === 0 ? 2 : 1);
      ctx.fillRect(sx, sy, sz, sz);
    }

    // Layer 2 (0.4x Parallax): Fast-scrolling pixelated crystal nebulae clouds (zero radial gradient)
    const nebOff = Math.floor(camX * 0.4 + this.time * 0.9);
    for (let i = 0; i < 5; i++) {
      const nx = ((i * 190 - nebOff) % (w + 220) + (w + 220)) % (w + 220) - 110;
      const ny = 42 + (i % 3) * 76;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(124, 58, 237, 0.22)' : 'rgba(14, 165, 233, 0.2)';
      ctx.fillRect(nx, ny + 8, 96, 24);
      ctx.fillRect(nx + 16, ny, 64, 40);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(216, 180, 254, 0.22)' : 'rgba(125, 211, 252, 0.22)';
      ctx.fillRect(nx + 24, ny + 10, 44, 14);
    }

    // Layer 3 (0.75x Parallax): Cyber-space horizon crystal spires & speed streaks
    const fastOff = Math.floor(camX * 0.75 + this.time * 2.2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    for (let i = 0; i < 8; i++) {
      const lx = ((i * 110 - fastOff) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const ly = 44 + ((i * 53) % 240);
      ctx.fillRect(lx, ly, 26 + (i % 3) * 14, 2);
    }
    ctx.fillStyle = '#151238';
    for (let i = -1; i < 9; i++) {
      const sx = Math.floor(i * 96 - (fastOff % 96));
      const sh = 28 + ((i * 23) & 31);
      ctx.fillRect(sx, h - sh - 30, 32, sh + 30);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(sx + 4, h - sh - 30, 8, sh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx + 6, h - sh - 26, 4, 4);
      ctx.fillStyle = '#151238';
    }
  }

  // Style 3 Parallax: Torchlit Underground Cavern & Mine Beams (Donkey Kong Minecart Rush)
  drawMinecartParallax(camX) {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;

    // Layer 0: Deep obsidian underground cavern backdrop
    if (typeof ctx.createLinearGradient === 'function') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#120a07');
      g.addColorStop(0.5, '#26140c');
      g.addColorStop(1, '#1a0e08');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#1a0e08';
    }
    ctx.fillRect(0, 0, w, h);

    // Layer 1 (0.18x Parallax): Deep rock cavern pillars & glowing crystal veins
    const farOff = Math.floor(camX * 0.18);
    for (let i = -1; i < 8; i++) {
      const px = Math.floor(i * 112 - (farOff % 112));
      ctx.fillStyle = '#2d1910';
      ctx.fillRect(px, 28, 48, h - 28);
      ctx.fillStyle = '#3f2316';
      ctx.fillRect(px + 6, 36, 14, h - 36);
      // Glowing crystal veins embedded in rock wall
      const veinColor = i % 3 === 0 ? '#38bdf8' : (i % 3 === 1 ? '#facc15' : '#c084fc');
      const vy = 86 + ((i * 41) % 130);
      ctx.fillStyle = veinColor;
      ctx.fillRect(px + 14, vy, 8, 4);
      ctx.fillRect(px + 18, vy - 4, 4, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 18, vy, 2, 2);
    }

    // Layer 2 (0.48x Parallax): Wooden mine support beams + flickering wall torches
    const midOff = Math.floor(camX * 0.48);
    const flick = Math.floor(this.time / 7) % 2;
    // Upper wooden ceiling beam
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 26, w, 14);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 28, w, 6);
    for (let i = -1; i < 7; i++) {
      const bx = Math.floor(i * 144 - (midOff % 144));
      // Vertical mine timber pillar
      ctx.fillStyle = '#3b1704';
      ctx.fillRect(bx, 34, 16, h - 34);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx + 2, 34, 8, h - 34);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(bx + 3, 34, 3, h - 34);
      // Diagonal top wooden braces
      ctx.fillStyle = '#5c2808';
      ctx.fillRect(bx + 16, 40, 14, 6);
      ctx.fillRect(bx + 16, 46, 8, 6);

      // Flickering mine torch on every support post
      const tx = bx + 20;
      const ty = 128;
      const f = (flick + Math.abs(i)) % 2;
      ctx.fillStyle = f === 0 ? 'rgba(251, 146, 60, 0.16)' : 'rgba(253, 224, 71, 0.12)';
      ctx.fillRect(tx - 16, ty - 16, 36, 32);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(tx - 2, ty + 2, 6, 8);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(tx - 3, ty - 6 - f, 8, 8 + f);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 1, ty - 5, 4, 5);
    }

    // Cavern rocky ceiling ridge
    ctx.fillStyle = '#140b07';
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#29170f';
    for (let cx = 0; cx < w; cx += 32) {
      ctx.fillRect(cx, 20, 22, 10);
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

    const gKey = game.gameKey || game.type || 'rune_coder';
    const submode = game.submode || (
      gKey === 'crystal_reflector' ? 'shmup_shooter'
        : (gKey === 'dungeon_relic' ? 'minecart_runner' : 'mario_platformer')
    );
    const camX = Math.round(game.camX !== undefined ? game.camX : (game.cameraX || 0));
    const goalX = game.goalX !== undefined ? game.goalX : (game.goal ? game.goal.x : 1400);
    const goalObj = game.goal || { x: goalX, y: 234, w: 32, h: 56 };
    const targets = game.enemies || game.targets || [];
    const platforms = game.platforms || [];
    const coins = game.coins || [];
    const springs = game.springs || [];
    const projectiles = game.projectiles || [];
    const h = game.hero || { x: 64, y: 260, w: 24, h: 28, vx: 0, vy: 0, facing: 1, onGround: true, invulnTimer: 0 };

    if (submode === 'shmup_shooter') {
      // =========================================================
      // STYLE 2: 16-BIT SPACE / CYBER-SKY SHOOTER (GRADIUS STYLE)
      // =========================================================
      this.drawShmupParallax(camX);

      // Collectible space energy orbs / coins (if present)
      const orbBob = Math.round(Math.sin(this.time * 0.14) * 2);
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        if (c.collected) continue;
        const sx = Math.round(c.x - camX);
        if (sx < -16 || sx > this.logicalW + 16) continue;
        ctx.fillStyle = '#080818';
        ctx.fillRect(sx - 6, c.y + orbBob - 6, 12, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sx - 4, c.y + orbBob - 4, 8, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, c.y + orbBob - 2, 3, 3);
      }

      // Glowing Cyan Player Lasers (game.lasers)
      const lasers = game.lasers || [];
      for (let i = 0; i < lasers.length; i++) {
        const l = lasers[i];
        if (l.alive === false) continue;
        const lx = Math.round(l.x - camX);
        const ly = Math.round(l.y);
        if (lx < -30 || lx > this.logicalW + 30) continue;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(lx - 2, ly - 4, 24, 8);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(lx, ly - 2, 20, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx + 4, ly - 1, 14, 2);
      }

      // Unshielded Rotating Pixel Crystal Asteroids / Drones (game.asteroids)
      const asteroids = game.asteroids || [];
      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        if (ast.alive === false || ast.defeated) continue;
        const ax = Math.round(ast.x - camX);
        const ay = Math.round(ast.y);
        if (ax < -40 || ax > this.logicalW + 40) continue;
        const aw = ast.w || 24;
        const ah = ast.h || 24;
        const cx = ax + aw / 2;
        const cy = ay + ah / 2;
        const spinFrame = Math.floor(this.time / 8 + i) % 2;

        ctx.save();
        ctx.translate(Math.round(cx), Math.round(cy));
        if (typeof ctx.rotate === 'function') {
          ctx.rotate(((this.time * 0.05) + i) % (Math.PI * 2));
        }
        ctx.fillStyle = '#080818';
        ctx.fillRect(-12, -10, 24, 20);
        ctx.fillRect(-10, -12, 20, 24);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(-10, -8, 20, 16);
        ctx.fillRect(-8, -10, 16, 20);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-8, -8, 12, 10);
        ctx.fillStyle = spinFrame === 0 ? '#fde047' : '#ffffff';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }

      // Shielded Crystal Cruisers & Space Enemies (targets)
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t.defeated || t.alive === false) continue;
        const sx = Math.round(t.x - camX);
        if (sx < -60 || sx > this.logicalW + 60) continue;
        const tw = t.w || 36;
        const th = t.h || 28;
        const cx = Math.round(sx + tw / 2);
        const cy = Math.round(t.y + th / 2);
        const hover = Math.round(Math.sin(this.time * 0.12 + i) * 3);

        if (t.char) {
          // Large Shielded Crystal Cruiser with golden lessonChars badge
          ctx.fillStyle = 'rgba(192, 132, 252, 0.22)';
          ctx.fillRect(sx - 6, t.y + hover - 6, tw + 12, th + 12);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 4, t.y + hover - 4, tw + 8, th + 8);

          // Cruiser pixel hull
          ctx.fillStyle = '#080818';
          ctx.fillRect(sx - 2, t.y + hover + 2, tw + 4, th - 4);
          ctx.fillStyle = '#4c1d95';
          ctx.fillRect(sx, t.y + hover + 4, tw, th - 8);
          ctx.fillStyle = '#7c3aed';
          ctx.fillRect(sx + 4, t.y + hover + 6, tw - 8, th - 14);
          ctx.fillStyle = '#d8b4fe';
          ctx.fillRect(sx + 8, t.y + hover + 6, tw - 16, 4);
          // Front crystal nose & rear thruster
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sx - 4, t.y + hover + Math.round(th / 2) - 4, 8, 8);
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(sx + tw - 2, t.y + hover + Math.round(th / 2) - 3, 6, 6);

          this.drawFloatingKeyBadge(cx, t.y + hover - 16, t.char, '#d97706', true);
        } else {
          // Unshielded crystal drone
          ctx.fillStyle = '#080818';
          ctx.fillRect(sx - 2, t.y + hover - 2, tw + 4, th + 4);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(sx, t.y + hover, tw, th);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx + 4, t.y + hover + 4, tw - 8, 6);
        }
      }

      // Homing Rune Mega-Missiles (game.projectiles)
      for (let i = 0; i < projectiles.length; i++) {
        const pr = projectiles[i];
        const px = Math.round(pr.x - camX);
        const py = Math.round(pr.y);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.fillRect(px - 14, py - 5, 22, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 5, py - 5, 12, 10);
        ctx.fillStyle = pr.color || '#fde047';
        ctx.fillRect(px - 3, py - 3, 8, 6);
      }

      // 16x16 Pixel Starfighter Ship (ship_hero) with flickering thruster flame
      const hx = Math.round(h.x - camX + (h.w || 28) / 2);
      const hy = Math.round(h.y + (h.h || 24) / 2);
      const blinkHide = h.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
      if (!blinkHide) {
        const flameLen = Math.floor(this.time / 3) % 2 === 0 ? 12 : 18;
        // Flickering thruster flame behind ship
        ctx.fillStyle = '#f97316';
        ctx.fillRect(hx - 14 - flameLen, hy - 4, flameLen, 8);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(hx - 14 - Math.round(flameLen * 0.65), hy - 3, Math.round(flameLen * 0.65), 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx - 18, hy - 2, 5, 4);

        this.drawPixelSprite('ship_hero', 'crystal', hx, hy, 32, 32);
      }

      // 16-bit Cyan/Blue Energy Shield Barrier when h.shieldTimer > 0 (zero createRadialGradient)
      if (h.shieldTimer > 0) {
        const shieldPulse = Math.floor(this.time / 4) % 2 === 0;
        const shieldFlicker = h.shieldTimer < 25 && Math.floor(this.time / 3) % 2 === 0;
        if (!shieldFlicker) {
          const rad = shieldPulse ? 23 : 21;
          ctx.save();
          ctx.fillStyle = shieldPulse ? 'rgba(56, 189, 248, 0.24)' : 'rgba(14, 165, 233, 0.16)';
          ctx.beginPath();
          ctx.arc(hx, hy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hx, hy, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1;
          ctx.strokeRect(hx - rad + 4, hy - rad + 4, (rad - 4) * 2, (rad - 4) * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(hx - rad - 1, hy - 2, 3, 4);
          ctx.fillRect(hx + rad - 2, hy - 2, 3, 4);
          ctx.fillRect(hx - 2, hy - rad - 1, 4, 3);
          ctx.fillRect(hx - 2, hy + rad - 2, 4, 3);
          ctx.restore();
        }
      }

      // Crisp small 16-bit pixel aim reticle when pointer is in bounds
      if (game.pointer && game.pointer.inBounds) {
        const rx = Math.round(game.pointer.x);
        const ry = Math.round(game.pointer.y);
        ctx.fillStyle = '#080818';
        ctx.fillRect(rx - 8, ry - 2, 6, 4);
        ctx.fillRect(rx + 2, ry - 2, 6, 4);
        ctx.fillRect(rx - 2, ry - 8, 4, 6);
        ctx.fillRect(rx - 2, ry + 2, 4, 6);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(rx - 7, ry - 1, 4, 2);
        ctx.fillRect(rx + 3, ry - 1, 4, 2);
        ctx.fillRect(rx - 1, ry - 7, 2, 4);
        ctx.fillRect(rx - 1, ry + 3, 2, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }

    } else if (submode === 'minecart_runner') {
      // =========================================================
      // STYLE 3: 16-BIT UNDERGROUND MINECART RUNNER (DKC STYLE)
      // =========================================================
      this.drawMinecartParallax(camX);

      // Platforms with Wooden Railroad Tracks & Ties
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const sx = Math.round(p.x - camX);
        if (sx + p.w < -24 || sx > this.logicalW + 24) continue;
        // Cavern rock foundation
        ctx.fillStyle = '#090604';
        ctx.fillRect(sx - 2, p.y - 2, p.w + 4, p.h + 4);
        ctx.fillStyle = '#452312';
        ctx.fillRect(sx, p.y + 8, p.w, Math.max(0, p.h - 8));
        ctx.fillStyle = '#2d160b';
        for (let bx = 0; bx < p.w; bx += 28) {
          ctx.fillRect(sx + bx, p.y + 16, 4, Math.max(0, p.h - 16));
        }
        // Wooden railroad cross-ties
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx, p.y + 2, p.w, 8);
        ctx.fillStyle = '#92400e';
        for (let tx = 2; tx < p.w - 4; tx += 12) {
          ctx.fillRect(sx + tx, p.y + 3, 6, 6);
        }
        // Dual metallic steel mine rails
        ctx.fillStyle = '#64748b';
        ctx.fillRect(sx, p.y, p.w, 4);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sx, p.y, p.w, 2);
      }

      // Hanging Cave Stalactites (game.stalactites)
      const stalactites = game.stalactites || [];
      for (let i = 0; i < stalactites.length; i++) {
        const st = stalactites[i];
        const sx = Math.round(st.x - camX);
        if (sx + (st.w || 28) < -20 || sx > this.logicalW + 20) continue;
        const sw = st.w || 28;
        const sh = st.h || 70;
        const sy = st.y || 0;
        // Jagged 16-bit hanging rock spike
        ctx.fillStyle = '#0a0908';
        ctx.fillRect(sx - 2, sy, sw + 4, Math.round(sh * 0.5));
        ctx.fillStyle = '#57534e';
        ctx.fillRect(sx, sy, sw, Math.round(sh * 0.5));
        ctx.fillStyle = '#78716c';
        ctx.fillRect(sx + 3, sy, Math.max(4, Math.round(sw * 0.4)), Math.round(sh * 0.45));
        // Lower tapering rock spike
        ctx.fillStyle = '#44403c';
        ctx.fillRect(sx + 4, sy + Math.round(sh * 0.5), Math.max(6, sw - 8), Math.round(sh * 0.3));
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(sx + 6, sy + Math.round(sh * 0.5), 4, Math.round(sh * 0.25));
        // Pointed tip with subtle amber danger glint
        ctx.fillStyle = '#292524';
        ctx.fillRect(sx + Math.round(sw / 2) - 4, sy + Math.round(sh * 0.8), 8, Math.max(6, Math.round(sh * 0.2)));
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx + Math.round(sw / 2) - 2, sy + sh - 4, 4, 4);
      }

      // Gold Nuggets / Coins along rail arcs
      const coinBob = Math.round(Math.sin(this.time * 0.14) * 2);
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        if (c.collected) continue;
        const sx = Math.round(c.x - camX);
        if (sx < -16 || sx > this.logicalW + 16) continue;
        ctx.fillStyle = '#090604';
        ctx.fillRect(sx - 6, c.y + coinBob - 6, 12, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sx - 4, c.y + coinBob - 4, 8, 8);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(sx - 3, c.y + coinBob - 3, 3, 3);
      }

      // Mine Exit Golden Archway Goal
      const gx = Math.round(goalObj.x - camX);
      if (gx > -60 && gx < this.logicalW + 60) {
        ctx.fillStyle = '#090604';
        ctx.fillRect(gx - 4, goalObj.y - 6, 48, goalObj.h + 8);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(gx, goalObj.y, 40, goalObj.h);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(gx + 6, goalObj.y + 8, 28, goalObj.h - 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx + 12, goalObj.y + 14, 16, goalObj.h - 14);
      }

      // Locked Golden Relic Gates (isGate / targets) with glowing lessonChars seals
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t.defeated || t.alive === false) continue;
        const sx = Math.round(t.x - camX);
        if (sx < -50 || sx > this.logicalW + 50) continue;
        const tw = t.w || 28;
        const th = t.h || 54;
        const cx = Math.round(sx + tw / 2);

        // Tall Golden Relic Gate blocking the track
        ctx.fillStyle = '#090604';
        ctx.fillRect(sx - 2, t.y - 2, tw + 4, th + 4);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx, t.y, tw, th);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx + 2, t.y + 2, tw - 4, 8);
        // Glowing ruby/gold rune bars
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 4, t.y + 10, tw - 8, th - 14);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx + 7, t.y + 12, 3, th - 18);
        ctx.fillRect(sx + tw - 10, t.y + 12, 3, th - 18);
        // Center crimson seal lock
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - 6, t.y + Math.round(th / 2) - 6, 12, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 2, t.y + Math.round(th / 2) - 2, 4, 4);

        if (t.char) {
          this.drawFloatingKeyBadge(cx, t.y - 15, t.char, '#dc2626', true);
        }
      }

      // Spell Projectiles smashing gates
      for (let i = 0; i < projectiles.length; i++) {
        const pr = projectiles[i];
        const px = Math.round(pr.x - camX);
        const py = Math.round(pr.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.fillStyle = pr.color || '#facc15';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      }

      // Rolling 16x16 Minecart + Hero with animated wheel sparks & ducking pose
      const blinkHide = h.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
      if (!blinkHide) {
        const hx = Math.round(h.x - camX + (h.w || 28) / 2);
        const hy = Math.round(h.y + (h.h || 28) / 2);
        const isDucking = Boolean(h.ducking);
        const spriteName = isDucking ? 'minecart_hero_duck' : 'minecart_hero';
        const drawY = isDucking ? hy - 4 : hy - 2;

        // Animated wheel sparks when rolling on tracks
        if (h.onGround !== false) {
          const spk = Math.floor(this.time / 3) % 3;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(hx - 14 - spk * 4, hy + 10 - spk * 2, 3, 3);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(hx - 18 - spk * 3, hy + 8 - (spk % 2) * 3, 2, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(hx - 10, hy + 12, 2, 2);
        }

        this.drawPixelSprite(spriteName, 'temple', hx, drawY, 32, 32);
      }

    } else {
      // =========================================================
      // STYLE 1: 16-BIT ELVEN FOREST PLATFORMER (MARIO STYLE)
      // =========================================================
      this.drawElvenForestParallax(camX);

      // Grass / Brick Platforms
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const sx = Math.round(p.x - camX);
        if (sx + p.w < -20 || sx > this.logicalW + 20) continue;
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, p.y - 2, p.w + 4, p.h + 4);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(sx, p.y + 6, p.w, Math.max(0, p.h - 6));
        // Brick mortar shading
        ctx.fillStyle = '#5c2808';
        for (let bx = 0; bx < p.w; bx += 24) {
          ctx.fillRect(sx + bx, p.y + 14, 2, Math.max(0, p.h - 14));
        }
        if (p.h > 24) {
          ctx.fillRect(sx, p.y + 24, p.w, 2);
        }
        // Lush grass top
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(sx, p.y, p.w, 8);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(sx, p.y, p.w, 3);
      }

      // Glowing Golden '?' Question Blocks (game.questionBlocks)
      const qBlocks = game.questionBlocks || [];
      const qPulse = Math.floor(this.time / 14) % 2 === 0;
      for (let i = 0; i < qBlocks.length; i++) {
        const qb = qBlocks[i];
        const sx = Math.round(qb.x - camX);
        if (sx + (qb.w || 28) < -20 || sx > this.logicalW + 20) continue;
        const qw = qb.w || 28;
        const qh = qb.h || 28;
        const bumpY = qb.bumpTimer > 0 ? -4 : 0;
        const qy = Math.round(qb.y + bumpY);

        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, qy - 2, qw + 4, qh + 4);
        if (qb.hit) {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(sx, qy, qw, qh);
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx + 2, qy + qh - 4, qw - 2, 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(sx + 2, qy + 2, 3, 3);
          ctx.fillRect(sx + qw - 5, qy + 2, 3, 3);
        } else {
          ctx.fillStyle = qPulse ? '#f59e0b' : '#eab308';
          ctx.fillRect(sx, qy, qw, qh);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(sx, qy, qw, 3);
          ctx.fillRect(sx, qy, 3, qh);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(sx, qy + qh - 3, qw, 3);
          ctx.fillRect(sx + qw - 3, qy, 3, qh);
          // Corner rivets
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx + 3, qy + 3, 2, 2);
          ctx.fillRect(sx + qw - 5, qy + 3, 2, 2);
          ctx.fillRect(sx + 3, qy + qh - 5, 2, 2);
          ctx.fillRect(sx + qw - 5, qy + qh - 5, 2, 2);
          // Crisp '?' glyph
          ctx.font = 'bold 16px "Sarabun", "Noto Sans Thai", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#78350f';
          ctx.fillText('?', sx + qw / 2 + 1, qy + qh / 2 + 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillText('?', sx + qw / 2, qy + qh / 2 + 1);
        }
      }

      // Bounce Springs
      for (let i = 0; i < springs.length; i++) {
        const sp = springs[i];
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

      // Spinning 16-bit Gold Coins
      const coinBob = Math.round(Math.sin(this.time * 0.12) * 2);
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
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

      // Goal Flagpole
      const gx = Math.round(goalObj.x - camX);
      if (gx > -60 && gx < this.logicalW + 60) {
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(gx + 10, goalObj.y - 2, 8, goalObj.h + 4);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(gx + 12, goalObj.y, 4, goalObj.h);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(gx + 9, goalObj.y - 6, 10, 8);
        const wave = Math.floor(this.time / 10) % 2 === 0 ? 0 : 2;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(gx + 16, goalObj.y + 4 + wave, 26, 14);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(gx + 22, goalObj.y + 8 + wave, 8, 6);
      }

      // Walking Forest Slimes with Floating Thai Character Badges
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t.defeated || t.alive === false) continue;
        const sx = Math.round(t.x - camX);
        if (sx < -40 || sx > this.logicalW + 40) continue;
        const tw = t.w || 26;
        const th = t.h || 26;
        const cx = sx + tw / 2;
        const squish = Math.floor(this.time / 12 + i) % 2 === 0 ? 0 : 2;

        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, t.y + squish, tw + 4, th - squish + 2);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(sx, t.y + 2 + squish, tw, th - 2 - squish);
        ctx.fillStyle = '#f9a8d4';
        ctx.fillRect(sx + 3, t.y + 4 + squish, tw - 8, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 5, t.y + 10 + squish, 4, 4);
        ctx.fillRect(sx + 15, t.y + 10 + squish, 4, 4);
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx + 7, t.y + 11 + squish, 2, 3);
        ctx.fillRect(sx + 17, t.y + 11 + squish, 2, 3);

        if (t.char) {
          this.drawFloatingKeyBadge(cx, t.y - 14, t.char, '#db2777', true);
        }
      }

      // Flying 16-bit Magic Spell Projectiles
      for (let i = 0; i < projectiles.length; i++) {
        const pr = projectiles[i];
        const px = Math.round(pr.x - camX);
        const py = Math.round(pr.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.fillStyle = pr.color || '#4ade80';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      }

      // 16-bit Side-View Elven Hero
      const blinkHide = h.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
      if (!blinkHide) {
        const hx = Math.round(h.x - camX + (h.w || 24) / 2);
        const hy = Math.round(h.y + (h.h || 28) / 2);
        const isMoving = Math.abs(h.vx || 0) > 0.35;
        const frameIdx = !h.onGround ? 1 : (isMoving ? Math.floor(this.time / 8) % 2 : 0);
        const spriteName = `hero_elven_${frameIdx}`;

        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(h.facing || 1, 1);
        this.drawPixelSprite(spriteName, 'elven', 0, 0, 32, 32);
        ctx.restore();
      }
    }

    // FX Particles & Popups
    this.updateAndDrawFX();

    // Top-Left 16-bit HUD: Hearts + Score (+ Defeats for Shmup)
    const hudBoxW = submode === 'shmup_shooter' && game.targetDefeats ? 260 : 210;
    this.drawRpgBox(8, 8, hudBoxW, 30, 'rgba(15, 27, 76, 0.9)', '#fde047');
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const hearts = Math.max(0, game.hearts ?? 3);
    const maxHearts = Math.max(hearts, game.maxHearts ?? 3);
    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, maxHearts - hearts));
    ctx.fillStyle = '#ffffff';
    if (submode === 'shmup_shooter' && game.targetDefeats) {
      ctx.fillText(`${heartsStr}  👾 ${game.defeatedCount || 0}/${game.targetDefeats}  ⭐ ${game.score || 0}`, 18, 24);
    } else {
      ctx.fillText(`${heartsStr}  ⭐ ${game.score || 0}`, 18, 24);
    }

    // Compact SHIELD bar/badge in top-left HUD for shmup_shooter
    if (submode === 'shmup_shooter') {
      const shieldTimer = h.shieldTimer || 0;
      const shieldCooldown = h.shieldCooldown || 0;
      const shieldMaxDur = Math.max(1, h.shieldMaxDuration || 120);
      const shieldMaxCd = Math.max(1, h.shieldMaxCooldown || 180);
      const badgeX = 8;
      const badgeY = 42;
      const badgeW = 166;
      const badgeH = 24;

      if (shieldTimer > 0) {
        this.drawRpgBox(badgeX, badgeY, badgeW, badgeH, 'rgba(14, 116, 144, 0.92)', '#38bdf8');
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 11px "Sarabun", "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️ เกราะทำงาน!', badgeX + 10, badgeY + 12);
        const remRatio = Math.max(0, Math.min(1, shieldTimer / shieldMaxDur));
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(badgeX + 104, badgeY + 9, 50, 6);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(badgeX + 104, badgeY + 9, Math.round(50 * remRatio), 6);
      } else if (shieldCooldown <= 0) {
        this.drawRpgBox(badgeX, badgeY, badgeW, badgeH, 'rgba(15, 27, 76, 0.9)', '#34d399');
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 11px "Sarabun", "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️ พร้อม (คลิกขวา)', badgeX + 10, badgeY + 12);
      } else {
        this.drawRpgBox(badgeX, badgeY, badgeW, badgeH, 'rgba(15, 27, 76, 0.9)', '#64748b');
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 11px "Sarabun", "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️ ชาร์จเกราะ', badgeX + 10, badgeY + 12);
        const cdRatio = Math.max(0, Math.min(1, 1 - shieldCooldown / shieldMaxCd));
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(badgeX + 92, badgeY + 9, 62, 6);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(badgeX + 92, badgeY + 9, Math.round(62 * cdRatio), 6);
      }
    }

    // Mini progress bar top-right
    let prog = Math.max(0, Math.min(1, (h.x || 0) / Math.max(1, goalX)));
    if (submode === 'shmup_shooter' && game.targetDefeats) {
      prog = Math.max(prog, Math.min(1, (game.defeatedCount || 0) / Math.max(1, game.targetDefeats)));
    }
    this.drawRpgBox(this.logicalW - 158, 8, 150, 26, 'rgba(15, 27, 76, 0.9)', '#94a3b8');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(this.logicalW - 148, 17, 130, 8);
    ctx.fillStyle = submode === 'shmup_shooter' ? '#38bdf8' : (submode === 'minecart_runner' ? '#f59e0b' : '#4ade80');
    ctx.fillRect(this.logicalW - 148, 17, Math.round(130 * prog), 8);

    // Bottom SNES Guide Bar (tailored per submode)
    const hudH = 34;
    const hudY = this.logicalH - hudH - 4;
    this.drawRpgBox(8, hudY, this.logicalW - 16, hudH, '#10205c', '#fde047');
    ctx.font = 'bold 12px "Sarabun", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (game.status === 'lost') {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('💔 หัวใจหมดแล้ว! กด [Spacebar] เพื่อเริ่มด่านนี้ใหม่อีกครั้ง', this.logicalW / 2, hudY + hudH / 2 + 1);
    } else if (submode === 'shmup_shooter') {
      ctx.fillStyle = '#fef08a';
      ctx.fillText('🖱️ ขยับเมาส์บิน | คลิกซ้าย ยิงเลเซอร์ | คลิกขวา เปิดเกราะ 🛡️ | ⌨️ พิมพ์ยิงมิสไซล์', this.logicalW / 2, hudY + hudH / 2 + 1);
    } else if (submode === 'minecart_runner') {
      ctx.fillStyle = '#fef08a';
      ctx.fillText('Space/⬆️ กระโดดข้ามเหว | ⬇️ ก้มหลบหินงอก | ⌨️ พิมพ์อักษรพังประตู', this.logicalW / 2, hudY + hudH / 2 + 1);
    } else {
      ctx.fillStyle = '#fef08a';
      ctx.fillText('🕹️ [⬅ ➡] วิ่งซ้าย-ขวา • [Space / ⬆] กระโดดโหม่งบล็อก ? • [พิมพ์อักษร] ร่ายเวทย์ปราบสไลม์ 🚩', this.logicalW / 2, hudY + hudH / 2 + 1);
    }

    ctx.restore();
  }

  // Alias for particle FX system
  updateAndDrawParticles() {
    this.updateAndDrawFX();
  }

  // -----------------------------------------------------------
  // Scene 4: Pixel Wizard's Bastion (16-Bit Side-View Castle Defense)
  // -----------------------------------------------------------
  drawCastleDefenseParallax(parallaxX, groundY) {
    const ctx = this.ctx;
    const w = this.logicalW || 640;
    const h = this.logicalH || 360;
    const gy = groundY || 288;

    // Layer 0: Deep purple-blue twilight night sky
    if (typeof ctx.createLinearGradient === 'function') {
      const g = ctx.createLinearGradient(0, 0, 0, gy);
      g.addColorStop(0, '#090921');
      g.addColorStop(0.55, '#1e1b4b');
      g.addColorStop(1, '#3b2678');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#1e1b4b';
    }
    ctx.fillRect(0, 0, w, h);

    // Layer 1 (0.1x Parallax): Pixel Moon + Twinkling Stars
    const farOff = Math.round(parallaxX * 0.1);
    const moonX = Math.round(520 - farOff);
    const moonY = 52;
    ctx.fillStyle = 'rgba(224, 231, 255, 0.16)';
    ctx.fillRect(moonX - 8, moonY - 8, 44, 44);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(moonX, moonY, 28, 28);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(moonX + 4, moonY + 18, 20, 8);
    ctx.fillStyle = '#e0e7ff';
    ctx.fillRect(moonX + 4, moonY + 4, 10, 8);

    for (let i = 0; i < 26; i++) {
      const sx = ((i * 67 - farOff) % (w + 20) + (w + 20)) % (w + 20) - 10;
      const sy = 16 + ((i * 37) % 150);
      const tw = (Math.floor(this.time / 12) + i) % 4 === 0;
      ctx.fillStyle = tw ? '#fde047' : '#e0e7ff';
      const sz = tw ? 3 : 2;
      ctx.fillRect(sx, sy, sz, sz);
    }

    // Layer 2 (0.35x Parallax): Distant Dark Mountain Peaks & Castle Silhouettes
    const midOff = Math.round(parallaxX * 0.35);
    ctx.fillStyle = '#17153b';
    for (let i = -1; i < 6; i++) {
      const mx = Math.floor(i * 150 - (midOff % 150));
      const peakY = 132 + (i % 2) * 22;
      ctx.beginPath();
      ctx.moveTo(mx, gy);
      ctx.lineTo(mx + 75, peakY);
      ctx.lineTo(mx + 150, gy);
      ctx.closePath();
      ctx.fill();
    }

    // Distant Gothic Castle Spires & Warm Lit Windows
    const castleTowers = [
      { x: 74, w: 38, h: 112 },
      { x: 118, w: 56, h: 78 },
      { x: 266, w: 46, h: 124 },
      { x: 318, w: 62, h: 86 },
      { x: 472, w: 42, h: 108 },
      { x: 520, w: 54, h: 74 }
    ];
    for (let i = 0; i < castleTowers.length; i++) {
      const tw = castleTowers[i];
      const tx = Math.round(tw.x - midOff * 0.6);
      const ty = gy - tw.h;
      ctx.fillStyle = '#231f4d';
      ctx.fillRect(tx, ty, tw.w, tw.h);
      // Pointed spire roof
      ctx.fillStyle = '#312e81';
      ctx.fillRect(tx + 6, ty - 14, tw.w - 12, 14);
      ctx.fillRect(tx + Math.round(tw.w / 2) - 4, ty - 24, 8, 10);
      // Warm glowing castle windows
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(tx + Math.round(tw.w / 2) - 3, ty + 16, 6, 10);
      if (tw.h > 95) {
        ctx.fillRect(tx + Math.round(tw.w / 2) - 3, ty + 40, 6, 10);
      }
    }

    // Layer 3 (1.0x Foreground): Castle Parapet Battlements + Flickering Torches + Bridge Floor
    // Background rampart parapet wall behind bridge
    ctx.fillStyle = '#2b2f54';
    ctx.fillRect(0, gy - 26, w, 26);
    ctx.fillStyle = '#3f4573';
    for (let cx = 8; cx < w; cx += 40) {
      ctx.fillRect(cx, gy - 36, 22, 12);
      ctx.fillStyle = '#586094';
      ctx.fillRect(cx, gy - 36, 22, 3);
      ctx.fillStyle = '#3f4573';
    }
    ctx.fillStyle = '#15172e';
    ctx.fillRect(0, gy - 26, w, 2);

    // Flickering Parapet Braziers along the Castle Bridge
    const torchXs = [64, 214, 426, 576];
    const flick = Math.floor(this.time / 7) % 2;
    for (let i = 0; i < torchXs.length; i++) {
      const tx = torchXs[i];
      const ty = gy - 38;
      const f = (flick + i) % 2;
      // Cheap warm glow rect (zero createRadialGradient)
      ctx.fillStyle = f === 0 ? 'rgba(251, 146, 60, 0.16)' : 'rgba(253, 224, 71, 0.12)';
      ctx.fillRect(tx - 16, ty - 16, 32, 28);
      // Iron brazier stand
      ctx.fillStyle = '#0a0918';
      ctx.fillRect(tx - 6, ty + 2, 12, 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(tx - 4, ty + 4, 8, 6);
      // Pixel flame
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(tx - 4, ty - 6 - f, 8, 8 + f);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(tx - 3, ty - 8 - f, 6, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 2, ty - 5, 4, 5);
    }

    // Solid Stone Castle Bridge Floor (groundY .. h)
    ctx.fillStyle = '#0a0918';
    ctx.fillRect(0, gy - 2, w, h - gy + 2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, gy, w, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, gy, w, 3);
    ctx.fillStyle = '#2d3452';
    ctx.fillRect(0, gy + 10, w, h - gy - 10);

    // Bridge flagstone joints & stone bridge arches underneath
    ctx.fillStyle = '#1b2038';
    for (let bx = 0; bx < w; bx += 32) {
      ctx.fillRect(bx, gy, 2, 10);
      ctx.fillRect(bx + 16, gy + 10, 2, 16);
    }
    ctx.fillRect(0, gy + 10, w, 2);
    for (let ax = 28; ax < w; ax += 120) {
      ctx.fillStyle = '#121528';
      ctx.fillRect(ax, gy + 22, 64, h - gy - 22);
      ctx.fillStyle = '#3b4266';
      ctx.fillRect(ax - 4, gy + 18, 72, 4);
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
    if (active) {
      const expand = Math.round((1 - Math.min(1, feedbackTimer / 14)) * 6);
      const rad = 10 + expand;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    ctx.fillStyle = '#0a0918';
    ctx.fillRect(cx - 10, cy - 2, 7, 4);
    ctx.fillRect(cx + 3, cy - 2, 7, 4);
    ctx.fillRect(cx - 2, cy - 10, 4, 7);
    ctx.fillRect(cx - 2, cy + 3, 4, 7);
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    ctx.fillStyle = mainColor;
    ctx.fillRect(cx - 9, cy - 1, 5, 2);
    ctx.fillRect(cx + 4, cy - 1, 5, 2);
    ctx.fillRect(cx - 1, cy - 9, 2, 5);
    ctx.fillRect(cx - 1, cy + 4, 2, 5);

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

    const groundY = game.groundY || 288;
    const hero = game.hero || { x: 320, y: groundY - 14, facing: 1, invulnTimer: 0, r: 14 };
    const parallaxX = (hero.x || 320) - 320;

    // 1. 3-Layer Side-View Twilight Castle Parallax + Stone Bridge Floor
    this.drawCastleDefenseParallax(parallaxX, groundY);

    // 1b. Elevated Stone Castle Balconies (game.platforms)
    const platforms = game.platforms || [];
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const pw = Math.round(p.w || 120);
      const ph = Math.round(p.h || 16);

      // Decorative underside stone corbels
      ctx.fillStyle = '#1e243d';
      ctx.fillRect(px + 8, py + ph, 12, 8);
      ctx.fillRect(px + pw - 20, py + ph, 12, 8);
      // Balcony stone slab
      ctx.fillStyle = '#0a0918';
      ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(px, py, pw, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px + 2, py + 1, pw - 4, 2);
      ctx.fillStyle = '#1e293b';
      for (let bx = 24; bx < pw; bx += 24) {
        ctx.fillRect(px + bx, py + 4, 2, Math.max(0, ph - 4));
      }
    }

    // 2. Vertical Sky-Beam Telegraph for Danger Zones hitting the castle bridge
    const dangerZones = game.dangerZones || [];
    for (let i = 0; i < dangerZones.length; i++) {
      const dz = dangerZones[i];
      const dx = Math.round(dz.x);
      const dr = Math.max(12, Math.round(dz.r || 28));
      const beamW = Math.round(dr * 1.4);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.3 + i);
      const beamTop = 42;
      const beamBot = groundY;

      ctx.save();
      if (dz.active) {
        // Active meteor sky-beam strike!
        ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.fillRect(dx - Math.round(beamW / 2), beamTop, beamW, beamBot - beamTop);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dx - Math.round(beamW / 4), beamTop, Math.round(beamW / 2), beamBot - beamTop);
      } else {
        // Telegraph vertical sky-beam column
        ctx.fillStyle = `rgba(239, 68, 68, ${(0.14 + pulse * 0.16).toFixed(2)})`;
        ctx.fillRect(dx - Math.round(beamW / 2), beamTop, beamW, beamBot - beamTop);
        // Edge warning beams
        ctx.fillStyle = pulse > 0.5 ? '#fde047' : '#ef4444';
        ctx.fillRect(dx - Math.round(beamW / 2), beamTop, 2, beamBot - beamTop);
        ctx.fillRect(dx + Math.round(beamW / 2) - 2, beamTop, 2, beamBot - beamTop);
        // Bridge floor target marker
        ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.fillRect(dx - dr, groundY - 6, dr * 2, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(dx - dr + 4, groundY - 4, dr * 2 - 8, 2);
        // Pulsing exclamation mark above bridge
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 14px "Sarabun", "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚠️', dx, groundY - 22 - Math.round(pulse * 4));
      }
      ctx.restore();
    }

    // 3. Pickups (Bobbing 16-bit Stars & Hearts on bridge/balconies)
    const pickups = game.pickups || [];
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      if (pk.collected) continue;
      const px = Math.round(pk.x);
      const py = Math.round(pk.y);
      const bob = Math.round(Math.sin(this.time * 0.14 + i) * 2);
      ctx.fillStyle = 'rgba(10, 9, 24, 0.4)';
      ctx.fillRect(px - 7, py + 8, 14, 4);
      const spriteName = pk.type === 'heart' ? 'pickup_heart' : 'pickup_star';
      this.drawPixelSprite(spriteName, 'bastion', px, py + bob, 20, 20);
    }

    // 4. Side-View Enemies (Ground Fire Slimes, Flying Winged Cyan Gargoyles, Sky Rune Bats/Boss)
    const enemies = game.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.alive === false) continue;
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);
      const er = Math.round(e.r || 16);
      const isBoss = e.type === 'boss_rune';
      const isRune = e.type === 'bat_rune' || isBoss;
      const isGargoyle = e.type === 'golem_ice';
      const isIce = isGargoyle && (e.shield > 0 || e.color === 'blue');
      const sz = isBoss ? 38 : 30;
      const hover = (isRune || isGargoyle)
        ? Math.round(Math.sin(this.time * 0.16 + i) * 3)
        : (Math.floor(this.time / 10 + i) % 2 === 0 ? 0 : 2);

      // Ground shadow (on bridge directly below ground enemies, faint small shadow below flyers)
      ctx.fillStyle = (isRune || isGargoyle) ? 'rgba(10, 9, 24, 0.22)' : 'rgba(10, 9, 24, 0.48)';
      const shadowY = (isRune || isGargoyle) ? groundY - 2 : ey + Math.round(er * 0.72);
      ctx.fillRect(ex - Math.round(er * 0.75), shadowY, Math.round(er * 1.5), 4);

      // Flying Winged Cyan Ice Gargoyle animated pixel wings
      if (isGargoyle) {
        const flap = Math.floor(this.time / 7 + i) % 2 === 0 ? -5 : 3;
        const wingCol = isIce ? '#38bdf8' : '#fb923c';
        const wingHi = isIce ? '#e0f2fe' : '#fef08a';
        ctx.fillStyle = '#0a0918';
        ctx.fillRect(ex - 25, ey - 8 + flap, 13, 12);
        ctx.fillRect(ex + 12, ey - 8 + flap, 13, 12);
        ctx.fillStyle = wingCol;
        ctx.fillRect(ex - 23, ey - 6 + flap, 11, 8);
        ctx.fillRect(ex + 12, ey - 6 + flap, 11, 8);
        ctx.fillStyle = wingHi;
        ctx.fillRect(ex - 21, ey - 6 + flap, 7, 3);
        ctx.fillRect(ex + 14, ey - 6 + flap, 7, 3);
      }

      // Color-coded aura ring
      ctx.save();
      if (isRune) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
        ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      } else if (isIce) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      } else {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
        ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      }
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey + hover, er + 3, 0, Math.PI * 2);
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
      const badgeY = ey + hover - Math.round(sz / 2) - 13;
      if (isRune) {
        const activeChar = (e.chars && e.chars[e.charIndex]) ? e.chars[e.charIndex] : (e.char || '?');
        this.drawFloatingKeyBadge(ex, badgeY, activeChar, '#d97706', true);
      } else if (isIce) {
        this.drawMiniMouseBadge(ex, badgeY, 'right');
      } else {
        this.drawMiniMouseBadge(ex, badgeY, 'left');
      }
    }

    // 5. Side-View Pixel Wizard standing/jumping on bridge + Staff angled toward crosshair
    const hx = Math.round(hero.x);
    const hy = Math.round(hero.y);
    const facing = hero.facing || 1;
    const ch = game.crosshair;
    const aimAngle = (ch && ch.inBounds)
      ? Math.atan2(ch.y - hy, ch.x - hx)
      : (typeof hero.aimAngle === 'number' ? hero.aimAngle : (facing >= 0 ? 0 : Math.PI));

    // Faint dotted pixel aim line from wizard staff tip to crosshair
    if (ch && ch.inBounds) {
      const sx = hx + Math.round(Math.cos(aimAngle) * 18);
      const sy = hy - 2 + Math.round(Math.sin(aimAngle) * 18);
      const dx = ch.x - sx;
      const dy = ch.y - sy;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const steps = Math.min(28, Math.floor(dist / 10));
        ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          ctx.fillRect(Math.round(sx + dx * t) - 1, Math.round(sy + dy * t) - 1, 2, 2);
        }
      }
    }

    const blinkHide = hero.invulnTimer > 0 && Math.floor(this.time / 4) % 2 === 0;
    if (!blinkHide) {
      // Wizard shadow on bridge below
      ctx.fillStyle = 'rgba(10, 9, 24, 0.45)';
      ctx.fillRect(hx - 11, Math.min(groundY - 2, hy + 13), 22, 4);

      const isMoving = Math.abs(hero.vx || 0) > 0.25;
      const isAirborne = hero.onGround === false;
      const heroSprite = (isAirborne || (isMoving && Math.floor(this.time / 8) % 2 === 1)) ? 'wizard_hero_1' : 'wizard_hero';
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(facing, 1);
      this.drawPixelSprite(heroSprite, 'bastion', 0, 0, 32, 32);
      ctx.restore();

      // Pixel Magic Staff angled smoothly toward crosshair
      ctx.save();
      ctx.translate(hx, hy - 2);
      if (typeof ctx.rotate === 'function') {
        ctx.rotate(aimAngle);
      }
      ctx.fillStyle = '#0a0918';
      ctx.fillRect(4, -3, 18, 6);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(5, -2, 14, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(17, -4, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(19, -2, 3, 4);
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
        const rad = 10 + Math.round((1 - Math.max(0, Math.min(1, (pr.life || 10) / 18))) * 8);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(px - rad, py - rad, rad * 2, rad * 2);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.strokeRect(px - rad + 2, py - rad + 2, (rad - 2) * 2, (rad - 2) * 2);
      } else {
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
    const phaseText = phaseLabels[game.phase] || '⚔️ ปกป้องปราสาท';
    const stageNum = game.stage || 1;
    this.drawRpgBox(this.logicalW - 196, 6, 188, 32, 'rgba(16, 26, 74, 0.92)', '#c084fc');
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(`ด่าน ${stageNum} • ${phaseText}`, this.logicalW - 102, 22);

    // Hint Message Banner
    if (game.hintMessage && game.hintMessage.timer > 0 && game.hintMessage.text) {
      const boxW = 240;
      const boxX = Math.round((this.logicalW - boxW) / 2);
      this.drawRpgBox(boxX, 46, boxW, 28, 'rgba(76, 29, 149, 0.94)', '#fde047');
      ctx.fillStyle = '#fef9c3';
      ctx.font = 'bold 13px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.hintMessage.text, this.logicalW / 2, 61);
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
      ctx.fillText('⬅️➡️ เดิน | ⬆️ กระโดด | 🖱️ซ้าย 🔥 | 🖱️ขวา ❄️ | ⌨️ พิมพ์รูน', this.logicalW / 2, hudY + hudH / 2 + 1);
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
