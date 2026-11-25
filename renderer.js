(function (global) {
  'use strict';

  // ==================== V5.0 PIXEL-ART ENGINE ====================
  // Offscreen ImageData/Uint32Array 16x16 Sprite Atlas Compiler
  // Strictly ZERO transparent design, ZERO rgba/gradients/alpha/anti-aliasing blur!
  // Every single pixel drawn to screen is 100% opaque (alpha === 255) & nearest-neighbor integer-scaled!

  const BASE_PALETTES = {
    dark: {
      bg: '#0d1117',
      frame: '#161b22',
      border: '#30363d',
      k: '#0b0e14', // Deep ink outline
      f: '#06080d', // Abyss / unexplored dark
      d: '#151c28', // Floor stone dark
      D: '#1a2332', // Floor stone light
      q: '#222d40', // Floor mortar seam
      s: '#212b3d', // Deep slate shadow
      S: '#35445e', // Mid masonry stone
      m: '#576b8a', // Lit stone / steel
      M: '#8ca2c2', // Steel highlight
      w: '#f0f6fc', // Pure specular white
      b: '#422615', // Dark wood / leather shadow
      B: '#7d4b26', // Mid timber / leather
      n: '#b8763e', // Warm wood plank
      N: '#e3b47d', // Pale wood highlight
      p: '#f5cba0', // Explorer face tone
      o: '#8f3d0e', // Deep bronze / rust
      O: '#e87d1a', // Vivid amber / orange
      g: '#f5bc38', // Rich gold
      G: '#fef08a', // Bright flame / sun core
      r: '#8c1932', // Deep crimson
      R: '#e83b52', // Bright scarlet
      P: '#fca5b5', // Rose glint
      u: '#252973', // Deep royal indigo
      U: '#4a5be0', // Vivid cobalt / cloak
      c: '#7ea6ff', // Sky periwinkle highlight
      t: '#0d595c', // Deep teal
      T: '#1fc4b6', // Vivid turquoise
      i: '#2274a5', // Glacier blue
      I: '#7cd2fa', // Pale frost ice
      C: '#e0f7ff', // Ice crystal glint
      e: '#0b543a', // Deep forest jade
      E: '#22bd7e', // Vivid emerald
      L: '#82f5c2', // Mint highlight
      v: '#3c1878', // Deep amethyst
      V: '#8c5cf7', // Vivid violet
      a: '#d6c4ff'  // Lilac mirror sheen
    },
    light: {
      bg: '#ebe4d5',
      frame: '#ded5c3',
      border: '#b8ac95',
      k: '#1f1a15',
      f: '#241e18',
      d: '#f5f0e4',
      D: '#ede6d6',
      q: '#dbd2be',
      s: '#6e6456',
      S: '#998e7c',
      m: '#b5aa96',
      M: '#d6ccb8',
      w: '#ffffff',
      b: '#4d2c17',
      B: '#875229',
      n: '#bd7c42',
      N: '#e3b886',
      p: '#f7cfa5',
      o: '#8c3c0c',
      O: '#d96b12',
      g: '#e3a219',
      G: '#fff3a1',
      r: '#8c182e',
      R: '#d92b45',
      P: '#f799a8',
      u: '#2b2d7a',
      U: '#424fd4',
      c: '#7a96f5',
      t: '#0b5957',
      T: '#12a89d',
      i: '#1d75a8',
      I: '#8ad4f5',
      C: '#f0faff',
      e: '#0b573b',
      E: '#159c67',
      L: '#78e3b5',
      v: '#421a80',
      V: '#7b46e8',
      a: '#dfd4ff'
    }
  };

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + ((1 << 24) | (cl(r) << 16) | (cl(g) << 8) | cl(b)).toString(16).slice(1);
  }

  // Synthesizes a pure-solid desaturated blueprint palette for explored-out-of-sight fog tiles (0% transparency!)
  function bakeDimPalette(lit, isLight) {
    const out = {};
    const anchor = hexToRgb(isLight ? '#d4cab6' : '#0d131f');
    for (const [k, hex] of Object.entries(lit)) {
      if (k === 'bg' || k === 'frame' || k === 'border') { out[k] = hex; continue; }
      const [r, g, b] = hexToRgb(hex);
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const desatR = r * 0.55 + lum * 0.45;
      const desatG = g * 0.55 + lum * 0.45;
      const desatB = b * 0.55 + lum * 0.45;
      const mix = isLight ? 0.46 : 0.54;
      out[k] = rgbToHex(
        desatR * (1 - mix) + anchor[0] * mix,
        desatG * (1 - mix) + anchor[1] * mix,
        desatB * (1 - mix) + anchor[2] * mix
      );
    }
    return out;
  }

  function hexToAbgr32(hex) {
    const [r, g, b] = hexToRgb(hex);
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  // Rotate a 16x16 pixel sprite matrix clockwise by `dir` (0=Up, 1=Right, 2=Down, 3=Left)
  function rotateMatrix(rows, dir) {
    let cur = rows;
    for (let step = 0; step < (dir & 3); step++) {
      const next = [];
      for (let y = 0; y < 16; y++) {
        let line = '';
        for (let x = 0; x < 16; x++) line += cur[15 - x][y];
        next.push(line);
      }
      cur = next;
    }
    return cur;
  }

  // Exact horizontal pixel-matrix mirror (for left-facing explorer with zero canvas transforms!)
  function mirrorMatrix(rows) {
    return rows.map((row) => row.split('').reverse().join(''));
  }

  // ==================== HANDCRAFTED 16x16 PIXEL-ART SPRITE MATRICES ====================
  // Every single entry is strictly 16 rows x 16 cols of indexed pure-solid pixels!
  const SPRITE_DEFS = {
    // 1. Unexplored Solid Pixel Fog Slab (Opaque stone-veil pattern)
    fog_dark: [
      'ffffffffffffffff',
      'fddddddddddddddk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fdfffffddfffffdk',
      'fdffffddddffffdk',
      'fdffffddddffffdk',
      'fdfffffddfffffdk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fdffffffffffffdk',
      'fddddddddddddddk',
      'kkkkkkkkkkkkkkkk'
    ],
    fog_light: [
      'ssssssssssssssss',
      'smmmmmmmmmmmmmms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSmmSSSSSms',
      'smSSSSmmmmSSSSms',
      'smSSSSmmmmSSSSms',
      'smSSSSSmmSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smSSSSSSSSSSSSms',
      'smmmmmmmmmmmmmms',
      'ssssssssssssssss'
    ],

    // 2. Flat 2D Cut-Stone Brick Masonry Walls (4 handcrafted pixel variants!)
    wall_0: [
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmmmmmssMmmmmmS',
      'sMmSSSSssMmSSSSS',
      'sMmSSSSssMmSSSSS',
      'sSSSSSSssSSSSSSs',
      'ssssssssssssssss',
      'sMMssMMMMMMssMMs',
      'sMmssMmmmmmssMmS',
      'sSSssMmSSSSssSSS',
      'sSSssMmSSSSssSSS',
      'sSSssSSSSSSssSSs',
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmSSSSssMmSSSSs',
      'ssssssssssssssss'
    ],
    wall_1: [
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmmmmmssMmmmSmS',
      'sMmSSsSssMmSSSSS',
      'sMmSSSSssMmSSSSS',
      'sSSSSSSssSSSSSSs',
      'ssssssssssssssss',
      'sMMssMMMMMMssMMs',
      'sMmssMmmmMmssMmS',
      'sSSssMmSSSSssSSS',
      'sSSssMmSSsSssSSS',
      'sSSssSSSSSSssSSs',
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmSSSSssMmSSSSs',
      'ssssssssssssssss'
    ],
    wall_2: [
      'ssssssssssssssss',
      'sMMssMMMMMMssMMs',
      'sMmssMmmmmmssMmS',
      'sSSssMmSSSSssSSS',
      'sSSssMmSSSSssSSS',
      'sSSssSSSSSSssSSs',
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmmmmmssMmmmmmS',
      'sMmSSSSssMmSSSSS',
      'sMmSSSSssMmSSsSS',
      'sSSSSSSssSSSSSSs',
      'ssssssssssssssss',
      'sMMssMMMMMMssMMs',
      'sSSssMmSSSSssSSs',
      'ssssssssssssssss'
    ],
    wall_3: [
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmmmmmssMmmmmmS',
      'sMmSSSSssMmSSSSS',
      'sMmSSsSssMmSSSSS',
      'sSSSSSSssSSSSSSs',
      'ssssssssssssssss',
      'sMMssMMMMMMssMMs',
      'sMmssMmmmmmssMmS',
      'sSSssMmSSSSssSSS',
      'sSSssMmSSSSssSSS',
      'sSSssSSSSSSssSSs',
      'ssssssssssssssss',
      'sMMMMMMssMMMMMMs',
      'sMmSSSSssMmSSsSs',
      'ssssssssssssssss'
    ],

    // 3. Hand-Chiseled Flagstone Floor Tiles (2 checkerboard bases + subtle detail variants)
    floor_a0: [
      'qqqqqqqqqqqqqqqq',
      'qddddddddddddddq',
      'qddDdddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qdddddddddddqddq',
      'qddddddddddqdddq',
      'qddddddddddddddq',
      'qqqqqqqqqqqqqqqq'
    ],
    floor_a1: [
      'qqqqqqqqqqqqqqqq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qdddqddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qddddddddddDdddq',
      'qddddddddddddddq',
      'qddddddddddddddq',
      'qqqqqqqqqqqqqqqq'
    ],
    floor_b0: [
      'qqqqqqqqqqqqqqqq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDdDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDdDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qqqqqqqqqqqqqqqq'
    ],
    floor_b1: [
      'qqqqqqqqqqqqqqqq',
      'qDDDDDDDDDDDDDDq',
      'qDDqDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDqDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qDDDDDDDDDDDDDDq',
      'qqqqqqqqqqqqqqqq'
    ],

    // 4. Adventurer Explorer Holding Brass Lantern (2 animated pixel frames!)
    explorer_0: [
      '....kkkkkk......',
      '...kBBBBBBk.....',
      '..kBnBBBBnBk....',
      '..kggggggggk....',
      '.kBBBBBBBBBBk...',
      '..kkppppppkk....',
      '...kpkppkpk.....',
      '...kppppppk..kk.',
      '..kUukppkuUkkoGk',
      '.kUUUcUUcUUkkGGk',
      '.kUUUcUUcUUkkwGk',
      '.kbbbbggbbbbkoGk',
      '..kUUUUUUUUk.kk.',
      '..kUuuUUuuUk....',
      '...kBBkkBBk.....',
      '...kkkkkkkk.....'
    ],
    explorer_1: [
      '....kkkkkk......',
      '...kBBBBBBk.....',
      '..kBnBBBBnBk....',
      '..kggggggggk....',
      '.kBBBBBBBBBBk...',
      '..kkppppppkk....',
      '...kpkppkpk.....',
      '...kppppppk..kk.',
      '..kUukppkuUkkoGk',
      '.kUUUcUUcUUkkwGk',
      '.kUUUcUUcUUkkGGk',
      '.kbbbbggbbbbkoGk',
      '..kUUUUUUUUk.kk.',
      '..kUuuUUuuUk....',
      '...kBBkkBBk.....',
      '...kkkkkkkk.....'
    ],

    // 5. Start — Recessed Stone Cellar Entrance Stairs with Iron Handrail
    start: [
      '.kkkkkkkkkkkkkk.',
      '.kMMMMMMMMMMMMk.',
      '.kMkkkkkkkkkkMk.',
      '.kMkMMMMMMMMkMk.',
      '.kMkmmmmmmmmkMk.',
      '.kMkwkkkkkkfkMk.',
      '.kMkwkMMMMkfkMk.',
      '.kMkwkmmmmkfkMk.',
      '.kMkwkSSSSkfkMk.',
      '.kMkwksssskfkMk.',
      '.kMkwkffffkfkMk.',
      '.kMkwkSSSSkfkMk.',
      '.kMkwkffffkfkMk.',
      '.kMkffffffffkMk.',
      '.kMkkkkkkkkkkMk.',
      '.kkkkkkkkkkkkkk.'
    ],

    // 6. Grand Arched Golden Double-Door Exit (2 animated sunlit frames!)
    exit_0: [
      '....kkkkkkkk....',
      '..kkOOOwwOOOkk..',
      '.kOOgggGGgggOOk.',
      '.kOgkkkkkkkkkOk.',
      'kOgkOOOGGOOOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgGwwGgOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOOOGGOOOkOgk',
      'kOgkOgkGGkOgkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOOOGGOOOkOgk',
      'kMMMMMMMMMMMMMMk',
      'kkkkkkkkkkkkkkkk'
    ],
    exit_1: [
      '....kkkkkkkk....',
      '..kkOOOwwOOOkk..',
      '.kOOgggGGgggOOk.',
      '.kOgkkkkkkkkkOk.',
      'kOgkOOOGGOOOkOgk',
      'kOgkOgGwwGgOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgGwwGgOkOgk',
      'kOgkOOOGGOOOkOgk',
      'kOgkOgkGGkOgkOgk',
      'kOgkOgOGGOgOkOgk',
      'kOgkOgGwwGgOkOgk',
      'kOgkOOOGGOOOkOgk',
      'kMMMMMMMMMMMMMMk',
      'kkkkkkkkkkkkkkkk'
    ],

    // 7. Antique Sculpted Metal Skeleton Keys (3 distinct physical key shapes!)
    key_0: [
      '................',
      '.........kkkk...',
      '........kGggok..',
      '.......kgkkkgok.',
      '......kgk..kgok.',
      '.......kgkkkgok.',
      '.......kGggook..',
      '......kkwook....',
      '.....kgokkk.....',
      '....kgok........',
      '...kgok.........',
      '..kgokkk........',
      '..kgokgok.......',
      '..kggkkok.......',
      '...kggok........',
      '....kkk.........'
    ],
    key_1: [
      '................',
      '........kkkk....',
      '.......kITttk...',
      '......kIkTTtkk..',
      '......kTtkkTtk..',
      '.......kkTTtk...',
      '.......kTTtkk...',
      '......kkwtk.....',
      '.....kTtkk......',
      '....kTtk........',
      '...kTtk.........',
      '..kTtkkk........',
      '..kTtkTtk.......',
      '..kTTkktk.......',
      '...kTTtk........',
      '....kkk.........'
    ],
    key_2: [
      '................',
      '........kkkkk...',
      '.......kPRRRrk..',
      '.......kRkkrRk..',
      '.......kRkkRRk..',
      '........kRRRrk..',
      '.......kRRrrk...',
      '......kkwrk.....',
      '.....kRrkk......',
      '....kRrk........',
      '...kRrk.........',
      '..kRrkkk........',
      '..kRrkRrk.......',
      '..kRRkkrk.......',
      '...kRRrk........',
      '....kkk.........'
    ],

    // 8. Heavy Plank Wooden Doors with Matching Colored Hanging Padlock (Closed & Open)
    door_0_closed: [
      'kkkkkkkkkkkkkkkk',
      'kBnbBnbBnbBnbBnk',
      'kMMMMMMMMMMMMMMk',
      'kMsmmMsmmMsmmMsk',
      'kBnbBkkkkkkbBnbk',
      'kBnbkGggggokBnbk',
      'kBnbkgkkkkokBnbk',
      'kBnbkgk..kokBnbk',
      'kBnkkkkkkkkkkBnk',
      'kBnkGGgggggooknk',
      'kBnkGggkkggooknk',
      'kBnkgggkkgkooknk',
      'kMsmkggkkggkmMsk',
      'kMMMkggggookMMMk',
      'kBnbkkkkkkkkBnbk',
      'kkkkkkkkkkkkkkkk'
    ],
    door_1_closed: [
      'kkkkkkkkkkkkkkkk',
      'kBnbBnbBnbBnbBnk',
      'kMMMMMMMMMMMMMMk',
      'kMsmmMsmmMsmmMsk',
      'kBnbBkkkkkkbBnbk',
      'kBnbkITTTttkBnbk',
      'kBnbkTkkkktkBnbk',
      'kBnbkTk..ktkBnbk',
      'kBnkkkkkkkkkkBnk',
      'kBnkIITTTTTttknk',
      'kBnkITTkkTTttknk',
      'kBnkTTTkktkttknk',
      'kMsmkTTkkTTkmMsk',
      'kMMMkTTTTttkMMMk',
      'kBnbkkkkkkkkBnbk',
      'kkkkkkkkkkkkkkkk'
    ],
    door_2_closed: [
      'kkkkkkkkkkkkkkkk',
      'kBnbBnbBnbBnbBnk',
      'kMMMMMMMMMMMMMMk',
      'kMsmmMsmmMsmmMsk',
      'kBnbBkkkkkkbBnbk',
      'kBnbkPRRRrrkBnbk',
      'kBnbkRkkkkrkBnbk',
      'kBnbkRk..krkBnbk',
      'kBnkkkkkkkkkkBnk',
      'kBnkPPRRRRRrrknk',
      'kBnkPRRkkRRrrknk',
      'kBnkRRRkkrkrrknk',
      'kMsmkRRkkRRkmMsk',
      'kMMMkRRRRrrkMMMk',
      'kBnbkkkkkkkkBnbk',
      'kkkkkkkkkkkkkkkk'
    ],
    door_0_open: [
      'kkk..........kkk',
      'kMk..........kMk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kgk..........kgk',
      'kGk..........kGk',
      'kgk..........kgk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kMk..........kMk',
      'kkk..........kkk'
    ],
    door_1_open: [
      'kkk..........kkk',
      'kMk..........kMk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kTk..........kTk',
      'kIk..........kIk',
      'kTk..........kTk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kMk..........kMk',
      'kkk..........kkk'
    ],
    door_2_open: [
      'kkk..........kkk',
      'kMk..........kMk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kRk..........kRk',
      'kPk..........kPk',
      'kRk..........kRk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kBk..........kBk',
      'kMk..........kMk',
      'kkk..........kkk'
    ],

    // 9. Mechanical Dual-State Lever Switch (Left=Blue A active, Right=Amber B active)
    switch_a: [
      '................',
      '..kkkk..........',
      '.kcUUuk.........',
      '.kUUUuk...kkkk..',
      '.kUuuk...kssssk.',
      '..kkMk...kssssk.',
      '.kkkMMk..kkkkkk.',
      '.kSMkMMkMMMMMMk.',
      '.kSMmkMMkmmmmSk.',
      '.kSMmmkMkmSmmSk.',
      '.kSkkkkkkkkkkSk.',
      '.kSkffkMMkffkSk.',
      '.kSkffffffffkSk.',
      '.kSkkkkkkkkkkSk.',
      '.kSSSSSSSSSSSSk.',
      '.kkkkkkkkkkkkkk.'
    ],
    switch_b: [
      '................',
      '..........kkkk..',
      '.........kGggok.',
      '..kkkk...kgggok.',
      '.kssssk...kggok.',
      '.kssssk...kMkk..',
      '.kkkkkk..kMMkkk.',
      '.kMMMMMMkMMkMSk.',
      '.kSmmmmkMMkmMSk.',
      '.kSmmSmkMkmmMSk.',
      '.kSkkkkkkkkkkSk.',
      '.kSkffkMMkffkSk.',
      '.kSkffffffffkSk.',
      '.kSkkkkkkkkkkSk.',
      '.kSSSSSSSSSSSSk.',
      '.kkkkkkkkkkkkkk.'
    ],

    // 10. Iron-Bar Portcullis Phase Gates (Blue A & Amber B — Closed Spears & Open Recessed Track)
    phase_a_closed: [
      'kkkkkkkkkkkkkkkk',
      'kcccccccccccccck',
      'kUUUUUUUUUUUUUUk',
      'kuuuuuuuuuuuuuuk',
      'kkcUkfkcUkfkcUkk',
      'kkcUkfkcUkfkcUkk',
      'kkcUkfkcUkfkcUkk',
      'kcccccccccccccck',
      'kUUUUUUUUUUUUUUk',
      'kuuuuuuuuuuuuuuk',
      'kkcUkfkcUkfkcUkk',
      'kkcUkfkcUkfkcUkk',
      'kkcUkfkcUkfkcUkk',
      'kkcUkfkcUkfkcUkk',
      'kkkUkkfkUkkfkUkk',
      'kkkkkkkkkkkkkkkk'
    ],
    phase_a_open: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '.kkkkkkkkkkkkkk.',
      '.kuuuuuuuuuuuuk.',
      '.kuUckuUckuUcuk.',
      '.kucckucckuccuk.',
      '.kuuuuuuuuuuuuk.',
      '.kkkkkkkkkkkkkk.',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    phase_b_closed: [
      'kkkkkkkkkkkkkkkk',
      'kGGGGGGGGGGGGGGk',
      'kggggggggggggggk',
      'kOOOOOOOOOOOOOOk',
      'kkGgkfkGgkfkGgkk',
      'kkGgkfkGgkfkGgkk',
      'kkGgkfkGgkfkGgkk',
      'kGGGGGGGGGGGGGGk',
      'kggggggggggggggk',
      'kOOOOOOOOOOOOOOk',
      'kkGgkfkGgkfkGgkk',
      'kkGgkfkGgkfkGgkk',
      'kkGgkfkGgkfkGgkk',
      'kkGgkfkGgkfkGgkk',
      'kkkgkkfkgkkfkgkk',
      'kkkkkkkkkkkkkkkk'
    ],
    phase_b_open: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '.kkkkkkkkkkkkkk.',
      '.kooooooooooook.',
      '.koGgkoGgkoGgok.',
      '.koggkoggkoggok.',
      '.kooooooooooook.',
      '.kkkkkkkkkkkkkk.',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],

    // 11. Industrial Roller Conveyor Belt (4 smooth-scrolling frames pointing UP; auto-rotated to R/D/L!)
    conveyor_0: [
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMkkkkkkkkkkMk.',
      '.kMkPRRRRRRPkMk.',
      '.kMkrrrrrrrrkMk.',
      '.kkkkkkkkkkkkkk.'
    ],
    conveyor_1: [
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMkkkkkkkkkkMk.',
      '.kMkPRRRRRRPkMk.',
      '.kMkrrrrrrrrkMk.',
      '.kkkkkkkkkkkkkk.'
    ],
    conveyor_2: [
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkkkkkkkkkkMk.',
      '.kMkPRRRRRRPkMk.',
      '.kMkrrrrrrrrkMk.',
      '.kkkkkkkkkkkkkk.'
    ],
    conveyor_3: [
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMksIIssIIskMk.',
      '.kMksssssssskMk.',
      '.kMksssiissskMk.',
      '.kMkssICCIsskMk.',
      '.kMkkkkkkkkkkMk.',
      '.kMkPRRRRRRPkMk.',
      '.kMkrrrrrrrrkMk.',
      '.kkkkkkkkkkkkkk.'
    ],

    // 12. Fractured Wooden Plank Bridge & Broken Abyssal Chasm Pit
    crumble_intact: [
      'kkkkkkkkkkkkkkkk',
      'kNNNNfNNNNfNNNNk',
      'knnnnfnnnnfnnnnk',
      'kBnnnfBnnnfBnnnk',
      'kBBkffBnnnfBnnnk',
      'kBBnkfBnnffBnnnk',
      'kBBnfkBnfBnBnnnk',
      'kBBnffkffBknnnnk',
      'kBBnfBnkfknBnnnk',
      'kBBnfBnffBknnnnk',
      'kBBnfBfkfBBknnnk',
      'kBBnffBnfBBkBnnk',
      'kBBnkBnnfBBnkBnk',
      'kBBBfkBnfBBnBkBk',
      'kbbbbfbbbfbbbbbk',
      'kkkkkkkkkkkkkkkk'
    ],
    crumble_broken: [
      'kkkkkkkkkkkkkkkk',
      'kNNnBffffffBnnNk',
      'knBBffffffffBBnk',
      'kBffffffffffffBk',
      'kbffffffffffffbk',
      'kffffffffffffffk',
      'kffffffffffffffk',
      'kffffffffffffffk',
      'kffffffffffffffk',
      'kffffffffffffffk',
      'kBfffffffffffffk',
      'knBfffffffffffBk',
      'kBfffffffffffBnk',
      'kffffffffffBBnnk',
      'kBbbffffffbbBNNk',
      'kkkkkkkkkkkkkkkk'
    ],

    // 13. Coiled Metal Spring Trampoline Pad (2 animated bounce frames!)
    spring_0: [
      '................',
      '..kkkkkkkkkkkk..',
      '.kIIIIIIIIIIIIk.',
      '.kTTTTTTTTTTTTk.',
      '.kttttttttttttk.',
      '..kkkkkkkkkkkk..',
      '.....kMwk.......',
      '......kMMwk.....',
      '.......kkMMwk...',
      '.....kkMMwkk....',
      '...kkMMwkk......',
      '....kkMMwk......',
      '..kkkkkkkkkkkk..',
      '.kMMMMMMMMMMMMk.',
      '.kSssssssssssSk.',
      '..kkkkkkkkkkkk..'
    ],
    spring_1: [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kIIIIIIIIIIIIk.',
      '.kTTTTTTTTTTTTk.',
      '.kttttttttttttk.',
      '..kkkkkkkkkkkk..',
      '.....kMMwk......',
      '......kkMMwk....',
      '....kkMMwkk.....',
      '.....kkMMwk.....',
      '..kkkkkkkkkkkk..',
      '.kMMMMMMMMMMMMk.',
      '.kSssssssssssSk.',
      '..kkkkkkkkkkkk..',
      '................'
    ],

    // 14. Ornate Standing Arched Mirrors (Portal A: Purple 1-Jewel; Portal B: Emerald 2-Jewel; 2 shimmering frames each!)
    portal_a_0: [
      '......kkkk......',
      '.....kawwak.....',
      '...kkVVVVVVkk...',
      '..kVVkkkkkkVVk..',
      '..kVkvaaaavkVk..',
      '.kVkvawwavvvkVk.',
      '.kVkvaavvvvvkVk.',
      '.kVkvvvvvvvvkVk.',
      '.kVkvvvvvaavkVk.',
      '.kVkvvvvawwakVk.',
      '.kVkvvvaavvvkVk.',
      '.kVkvvvvvvvvkVk.',
      '.kVVkkkkkkkkVVk.',
      'kVVVVVVVVVVVVVVk',
      'kvvvvvvvvvvvvvvk',
      'kkkkkkkkkkkkkkkk'
    ],
    portal_a_1: [
      '......kkkk......',
      '.....kawwak.....',
      '...kkVVVVVVkk...',
      '..kVVkkkkkkVVk..',
      '..kVkvvvvaakVk..',
      '.kVkvvvvawwakVk.',
      '.kVkvvvaavvvkVk.',
      '.kVkvvvvvvvvkVk.',
      '.kVkvaavvvvvkVk.',
      '.kVkvawwavvvkVk.',
      '.kVkvvvvvaavkVk.',
      '.kVkvvvvvvvvkVk.',
      '.kVVkkkkkkkkVVk.',
      'kVVVVVVVVVVVVVVk',
      'kvvvvvvvvvvvvvvk',
      'kkkkkkkkkkkkkkkk'
    ],
    portal_b_0: [
      '....kkk..kkk....',
      '...kLwk..kwLk...',
      '..kkEEEEEEEEkk..',
      '..kEEkkkkkkEEk..',
      '..kEkeLLLLekEk..',
      '.kEkeLwwLeeekEk.',
      '.kEkeLLeeeeekEk.',
      '.kEkeeeeeeeekEk.',
      '.kEkeeeeeLLekEk.',
      '.kEkeeeeLwwLkEk.',
      '.kEkeeeLLeeekEk.',
      '.kEkeeeeeeeekEk.',
      '.kEEkkkkkkkkEEk.',
      'kEEEEEEEEEEEEEEk',
      'keeeeeeeeeeeeeek',
      'kkkkkkkkkkkkkkkk'
    ],
    portal_b_1: [
      '....kkk..kkk....',
      '...kLwk..kwLk...',
      '..kkEEEEEEEEkk..',
      '..kEEkkkkkkEEk..',
      '..kEkeeeeLLekEk.',
      '.kEkeeeeLwwLkEk.',
      '.kEkeeeLLeeekEk.',
      '.kEkeeeeeeeekEk.',
      '.kEkeLLeeeeekEk.',
      '.kEkeLwwLeeekEk.',
      '.kEkeeeeeLLekEk.',
      '.kEkeeeeeeeekEk.',
      '.kEEkkkkkkkkEEk.',
      'kEEEEEEEEEEEEEEk',
      'keeeeeeeeeeeeeek',
      'kkkkkkkkkkkkkkkk'
    ],

    // 15. Cracked Glacier Ice Sheet
    ice: [
      'IIIIIIIIIIIIIIII',
      'ICCCIIIIIIIIIiII',
      'ICCIIIIIIIIIiiII',
      'ICIIIIIIIIIiiiII',
      'IIIIIIIIIiiiIIII',
      'IIIIIIIIIiIiIIII',
      'IIIIIICCCIIIIiii',
      'IIIIICCCIIIIIIii',
      'IIIICCCIIIIIIIII',
      'IIICCCIIIIIwIIII',
      'IIIIIIIIIIwwwIII',
      'IIIIIIIIIIIwIIII',
      'IIiiIIIIIIIIIIII',
      'IIIiIIIIIIIIICCI',
      'IIiiiIIIIIIICCCI',
      'iiiiiiiiiiiiiiii'
    ],

    // 16. Sculpted Sun & Crescent Moon Double Doors (Closed & Folded-Open)
    solar_closed: [
      'kkkkkkkkkkkkkkkk',
      'kggggggggggggggk',
      'kgoooooGoooooogk',
      'kgoooGoGoGoooogk',
      'kgooooGGGooooogk',
      'kgooGoGwGooGoogk',
      'kgoooGGwGGoooogk',
      'kgoGGGGwGGGGoogk',
      'kgoooGGwGGoooogk',
      'kgooGoGwGooGoogk',
      'kgooooGGGooooogk',
      'kgoooGoGoGoooogk',
      'kgoooooGoooooogk',
      'kgooooookooooogk',
      'kggggggggggggggk',
      'kkkkkkkkkkkkkkkk'
    ],
    solar_open: [
      'kkk..........kkk',
      'kgk..........kgk',
      'kok..........kok',
      'kok..........kok',
      'kok....g.....kok',
      'kok...gGg....kok',
      'kok..gGGg....kok',
      'kok..gGwg....kok',
      'kok..gGGg....kok',
      'kok...gGg....kok',
      'kok....g.....kok',
      'kok..........kok',
      'kok..........kok',
      'kok..........kok',
      'kgk..........kgk',
      'kkk..........kkk'
    ],
    lunar_closed: [
      'kkkkkkkkkkkkkkkk',
      'kIIIIIIIIIIIIIIk',
      'kIiiiiikiiiiiiIk',
      'kIiiiCCCCiiiiiIk',
      'kIiiCCCiiiiwiiIk',
      'kIiiCCiiiiwwwiIk',
      'kIiiCCiiiiiwiiIk',
      'kIiiCCiiiiiiiiIk',
      'kIiiCCiiiiiiiiIk',
      'kIiiCCCiiiiiiiIk',
      'kIiiiCCCCiiiiiIk',
      'kIiiiiCCCCiiiiIk',
      'kIiiiiikiiiiiiIk',
      'kIiiiiikiiiiiiIk',
      'kIIIIIIIIIIIIIIk',
      'kkkkkkkkkkkkkkkk'
    ],
    lunar_open: [
      'kkk..........kkk',
      'kIk..........kIk',
      'kik..........kik',
      'kik..........kik',
      'kik....II....kik',
      'kik...II..C..kik',
      'kik...II.....kik',
      'kik...II.....kik',
      'kik...III....kik',
      'kik....II....kik',
      'kik..........kik',
      'kik..........kik',
      'kik..........kik',
      'kik..........kik',
      'kIk..........kIk',
      'kkk..........kkk'
    ],

    // 17. Tripod Bronze Fire Brazier with Firewood Logs (Unlit + 2 blazing flame frames!)
    torch_unlit: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '....kk....kk....',
      '...kBBk..kBBk...',
      '..kkbBBkkBBbkk..',
      '.kMMMMMMMMMMMMk.',
      '.kSssssssssssSk.',
      '..kSSssssssSSk..',
      '...kSSssssSSk...',
      '....kkkkkkkk....',
      '...kMk.kMk.kMk..',
      '..kMk..kMk..kMk.',
      '..kk...kk...kk..'
    ],
    torch_lit_0: [
      '.......kk.......',
      '......kRRk......',
      '.....kROORk.....',
      '....kROggORk....',
      '....kOgGGgOk....',
      '...kROgwwgORk...',
      '...kOggwwggOk...',
      '..kkbBBggBBbkk..',
      '.kggggggggggggk.',
      '.kSssssssssssSk.',
      '..kSSssssssSSk..',
      '...kSSssssSSk...',
      '....kkkkkkkk....',
      '...kMk.kMk.kMk..',
      '..kMk..kMk..kMk.',
      '..kk...kk...kk..'
    ],
    torch_lit_1: [
      '........kk......',
      '.......kRRk.....',
      '.....kkROORk....',
      '....kROggORk....',
      '...kROgGGgOk....',
      '...kOgGwwGgOk...',
      '...kROgwwgORk...',
      '..kkbBBggBBbkk..',
      '.kggggggggggggk.',
      '.kSssssssssssSk.',
      '..kSSssssssSSk..',
      '...kSSssssSSk...',
      '....kkkkkkkk....',
      '...kMk.kMk.kMk..',
      '..kMk..kMk..kMk.',
      '..kk...kk...kk..'
    ],

    // 18. Forged Iron Fire-Seal Door (Closed base — top sockets drawn pixel-exact dynamically! + Open)
    torch_gate_closed: [
      'kkkkkkkkkkkkkkkk',
      'kOOOOOOOOOOOOOOk',
      'kObbbbbbbbbbbbOk',
      'kObbbbbbbbbbbbOk',
      'kOkkkkkkkkkkkkOk',
      'kObbbbbRRbbbbbOk',
      'kObbbbROORbbbbOk',
      'kObbbROggORbbbOk',
      'kObbbOgGGgObbbOk',
      'kObbbOgwwgObbbOk',
      'kObbbROggORbbbOk',
      'kObbbbROORbbbbOk',
      'kObbbbbOObbbbbOk',
      'kObbbbbbbbbbbbOk',
      'kOOOOOOOOOOOOOOk',
      'kkkkkkkkkkkkkkkk'
    ],
    torch_gate_open: [
      'kkk..........kkk',
      'kOk..........kOk',
      'kbk..........kbk',
      'kbk..........kbk',
      'kbk..........kbk',
      'kOk..........kOk',
      'kgk..........kgk',
      'kOk..........kOk',
      'kOk..........kOk',
      'kgk..........kgk',
      'kOk..........kOk',
      'kbk..........kbk',
      'kbk..........kbk',
      'kbk..........kbk',
      'kOk..........kOk',
      'kkk..........kkk'
    ],

    // 19. Reinforced Wooden Cargo Crate (Normal & Locked-Emerald when seated on button!)
    crate_normal: [
      '.kkkkkkkkkkkkkk.',
      '.kMMkBBBBBBkMMk.',
      '.kMMkBnnnnBkMMk.',
      '.kkkkBnnnNBkkkk.',
      '.kBnnBnnNBnnBBk.',
      '.kBnnBnNBnBnBBk.',
      '.kBnnBNBnnBnBBk.',
      '.kBnnNBnnnBnBBk.',
      '.kBnNBnnnnBnBBk.',
      '.kBNBnnnnnBnBBk.',
      '.kBBnnnnnnBnBBk.',
      '.kBBBBBBBBBBBBk.',
      '.kkkkBbbbbBkkkk.',
      '.kMMkBbbbbBkMMk.',
      '.kMMkBBBBBBkMMk.',
      '.kkkkkkkkkkkkkk.'
    ],
    crate_locked: [
      '.kkkkkkkkkkkkkk.',
      '.kLLkBBBBBBkLLk.',
      '.kEEkBnnnnBkEEk.',
      '.kkkkBnnnNBkkkk.',
      '.kBnnBnnNBnnBBk.',
      '.kBnnBnNBnBnBBk.',
      '.kBnnBNBnnBnBBk.',
      '.kBnnNBnnnBnBBk.',
      '.kBnNBnnnnBnBBk.',
      '.kBNBnnnnnBnBBk.',
      '.kBBnnnnnnBnBBk.',
      '.kBBBBBBBBBBBBk.',
      '.kkkkBbbbbBkkkk.',
      '.kEEkBbbbbBkEEk.',
      '.kLLkBBBBBBkLLk.',
      '.kkkkkkkkkkkkkk.'
    ],

    // 20. Recessed Steel Floor Push-Button (Up & Pressed)
    plate_up: [
      '................',
      '.kkkkkkkkkkkkkk.',
      '.kMMSSSSSSSSMMk.',
      '.kMkkkkkkkkkkMk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeELLLLeekSk.',
      '.kSkELwLLEEEkSk.',
      '.kSkELLEEEEEkSk.',
      '.kSkEEEEEEeekSk.',
      '.kSkEEEEEeeekSk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeeeeeeeekSk.',
      '.kMkkkkkkkkkkMk.',
      '.kMMSSSSSSSSMMk.',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],
    plate_down: [
      '................',
      '.kkkkkkkkkkkkkk.',
      '.kMMSSSSSSSSMMk.',
      '.kMkkkkkkkkkkMk.',
      '.kSkeeeeeeeekSk.',
      '.kSkeeeeeeeekSk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeeEEEEeekSk.',
      '.kSkeeeeeeeekSk.',
      '.kSkeeeeeeeekSk.',
      '.kMkkkkkkkkkkMk.',
      '.kMMSSSSSSSSMMk.',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],

    // 21. Mechanical Gearwheel Steel Vault Door (Closed base + dynamic top indicator lights + Open)
    plate_gate_closed: [
      'kkkkkkkkkkkkkkkk',
      'kEEEEEEEEEEEEEEk',
      'kEssssssssssssEk',
      'kEssssssssssssEk',
      'kEkkkkkkkkkkkkEk',
      'kEssssELLsssssEk',
      'kEssEsELLEsEssEk',
      'kEssEEEEEEEEssEk',
      'kEsEEELkkLEEEsEk',
      'kEsEEEksskEEEsEk',
      'kEssEEksskEEssEk',
      'kEssEEELLEEEssEk',
      'kEssEsEEEEsEssEk',
      'kEssssEEEEssssEk',
      'kEEEEEEEEEEEEEEk',
      'kkkkkkkkkkkkkkkk'
    ],
    plate_gate_open: [
      'kkk..........kkk',
      'kEk..........kEk',
      'ksk..........ksk',
      'ksk..........ksk',
      'ksk..........ksk',
      'kEk..........kEk',
      'kLk..........kLk',
      'kEk..........kEk',
      'kEk..........kEk',
      'kLk..........kLk',
      'kEk..........kEk',
      'ksk..........ksk',
      'ksk..........ksk',
      'ksk..........ksk',
      'kEk..........kEk',
      'kkk..........kkk'
    ],

    // 22. Wrought-Iron Hanging Streetlamp Post (Unlit + 2 glowing lit frames!)
    lantern_unlit: [
      '.....kkkkkk.....',
      '....kMMMMMMk....',
      '...kMMkkkkMMk...',
      '...kMk....kMk...',
      '...kMk...kMMMk..',
      '...kMk..ksssssk.',
      '...kMk..ksSSssk.',
      '...kMk..ksSSssk.',
      '...kMk..ksssssk.',
      '...kMk...kkkkk..',
      '...kMk..........',
      '...kMk..........',
      '...kMk..........',
      '..kMMMk.........',
      '.kMMMMMk........',
      '.kkkkkkk........'
    ],
    lantern_lit_0: [
      '.....kkkkkk.....',
      '....kMMMMMMk....',
      '...kMMkkkkMMk...',
      '...kMk..G.kMk.G.',
      '...kMk...kMMMk..',
      '...kMk..kGGGGGk.',
      '...kMk.GkGwwwGk.',
      '...kMk..kGwwwGkG',
      '...kMk..kGGGGGk.',
      '...kMk.G.kkkkk..',
      '...kMk.....G....',
      '...kMk..........',
      '...kMk..........',
      '..kMMMk.........',
      '.kMMMMMk........',
      '.kkkkkkk........'
    ],
    lantern_lit_1: [
      '.....kkkkkk.....',
      '....kMMMMMMk....',
      '...kMMkkkkMMk.G.',
      '...kMk....kMk...',
      '...kMk.G.kMMMk..',
      '...kMk..kGGGGGk.',
      '...kMk..kGwwwGkG',
      '...kMk.GkGwwwGk.',
      '...kMk..kGGGGGk.',
      '...kMk...kkkkkG.',
      '...kMk..G.......',
      '...kMk..........',
      '...kMk..........',
      '..kMMMk.........',
      '.kMMMMMk........',
      '.kkkkkkk........'
    ]
  };

  // Fix 16-char length safety on every row cleanly inside compiler
  function compileSprite(rows, palette32) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(16, 16);
    const u32 = new Uint32Array(img.data.buffer);
    for (let y = 0; y < 16; y++) {
      const row = rows[y];
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (ch !== '.' && ch !== undefined) {
          const col = palette32[ch];
          if (col !== undefined) u32[y * 16 + x] = col;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function buildAtlas(paletteHex) {
    const p32 = {};
    for (const [k, hex] of Object.entries(paletteHex)) p32[k] = hexToAbgr32(hex);
    const atlas = { palette: paletteHex, sprites: {} };
    for (const [name, rows] of Object.entries(SPRITE_DEFS)) {
      atlas.sprites[name] = compileSprite(rows, p32);
    }
    // Pre-bake 4-direction matrix-rotated conveyor belts (4 frames x 4 directions = 16 crisp pixel sprites!)
    for (let dir = 0; dir < 4; dir++) {
      for (let f = 0; f < 4; f++) {
        const rotated = rotateMatrix(SPRITE_DEFS[`conveyor_${f}`], dir);
        atlas.sprites[`conv_${dir}_${f}`] = compileSprite(rotated, p32);
      }
    }
    // Pre-bake left-facing mirrored explorer sprites (crisp integer pixels!)
    atlas.sprites.explorer_0_l = compileSprite(mirrorMatrix(SPRITE_DEFS.explorer_0), p32);
    atlas.sprites.explorer_1_l = compileSprite(mirrorMatrix(SPRITE_DEFS.explorer_1), p32);
    return atlas;
  }

  function easeOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
  }

  class MazeRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.T = engine.T;
      this.engine = engine;
      this.themeName = 'dark';
      this.atlases = {};
      this._iconCache = {};

      this.level = null;
      this.state = null;
      this.visited = new Set();
      this.exploredFog = new Set();
      this.litLanterns = new Set();
      this.fogEnabled = true;       // Default Fog of War ON!
      this.showTrail = true;
      this.workshopMode = false;

      this.tileSize = 48;
      this.pixelScale = 3;
      this.offsetX = 0;
      this.offsetY = 0;
      this.dpr = 1;
      this.physW = 500;
      this.physH = 500;
      this.cssW = 500;
      this.cssH = 500;

      this.playerAnim = null;
      this.bumpAnim = null;
      this.shakeAnim = null;
      this.facing = 1; // 1 = right, -1 = left
      this.blockAnims = [];
      this.ripples = [];
      this.particles = [];
      this.winFlash = 0;
      this.lastFrame = performance.now();
      this.rafId = null;

      this._ensureThemeAtlas('dark');
      this._loop = this._loop.bind(this);
    }

    _ensureThemeAtlas(name) {
      const key = name === 'light' ? 'light' : 'dark';
      if (!this.atlases[key]) {
        const litHex = BASE_PALETTES[key];
        const dimHex = bakeDimPalette(litHex, key === 'light');
        this.atlases[key] = {
          lit: buildAtlas(litHex),
          dim: buildAtlas(dimHex)
        };
      }
      return this.atlases[key];
    }

    setTheme(name) {
      this.themeName = name === 'light' ? 'light' : 'dark';
      this._ensureThemeAtlas(this.themeName);
      if (this.level && this.state) {
        try { this.draw(performance.now(), 0); } catch (_) {}
      }
    }

    // Renders a 100% opaque 16x16 pixel-art PNG thumbnail (supports lit or pure-solid dim atlas for locked badges!)
    getSpriteIconDataUrl(spriteKey, bgHex, isDim) {
      const pair = this._ensureThemeAtlas(this.themeName);
      const atlas = isDim ? pair.dim : pair.lit;
      const bg = bgHex || atlas.palette.d;
      const cacheKey = `${this.themeName}:${isDim ? 'd' : 'l'}:${spriteKey}:${bg}`;
      if (this._iconCache[cacheKey]) return this._iconCache[cacheKey];
      const sp = atlas.sprites[spriteKey];
      if (!sp) return '';
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext('2d', { alpha: false });
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 16, 16);
      ctx.drawImage(sp, 0, 0);
      const url = c.toDataURL('image/png');
      this._iconCache[cacheKey] = url;
      return url;
    }

    start() {
      if (!this.rafId) {
        this.lastFrame = performance.now();
        this.rafId = requestAnimationFrame(this._loop);
      }
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setLevel(level, state, opts) {
      const preserveFog = !!(opts && opts.preserveFog && this.level === level);
      this.level = level;
      this.state = state;
      this.visited = new Set(state ? [state.p] : []);
      if (!preserveFog) this.exploredFog = new Set();
      this.litLanterns = new Set();
      this.playerAnim = null;
      this.shakeAnim = null;
      this.facing = 1;
      this.blockAnims = [];
      this.ripples = [];
      this.particles = [];
      this.winFlash = 0;
      if (state) this.revealFogAround(state.p, level.fogRadius || 3.2);
      this.resize();
    }

    getFogRadius() {
      return (this.level && this.level.fogRadius) ? this.level.fogRadius : 3.2;
    }

    isTileLitNow(idx) {
      if (!this.fogEnabled || this.workshopMode || !this.level || !this.state) return true;
      const w = this.level.w;
      const x = idx % w, y = (idx - x) / w;
      const px = this.state.p % w, py = (this.state.p - px) / w;
      const r = this.getFogRadius();
      if ((x - px) * (x - px) + (y - py) * (y - py) <= r * r) return true;
      for (let i = 0; i < this.level.torches.length; i++) {
        if (this.state.torchMask & (1 << i)) {
          const ti = this.level.torches[i], tx = ti % w, ty = (ti - tx) / w;
          if ((x - tx) * (x - tx) + (y - ty) * (y - ty) <= 4.2 * 4.2) return true;
        }
      }
      for (const li of this.litLanterns) {
        const lx = li % w, ly = (li - lx) / w;
        if ((x - lx) * (x - lx) + (y - ly) * (y - ly) <= 4.6 * 4.6) return true;
      }
      return false;
    }

    revealFogAround(idx, radius) {
      if (!this.level || idx < 0) return;
      const w = this.level.w, h = this.level.h;
      const cx = idx % w, cy = (idx - cx) / w;
      const r = radius || this.getFogRadius();
      const rCeil = Math.ceil(r);
      const r2 = r * r;
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          const x = cx + dx, y = cy + dy;
          if (x >= 0 && x < w && y >= 0 && y < h) this.exploredFog.add(y * w + x);
        }
      }
    }

    updateState(state, moveResult) {
      this.state = state;
      const now = performance.now();
      const T = this.T;
      const pal = this._ensureThemeAtlas(this.themeName).lit.palette;

      if (moveResult && moveResult.playerPath && moveResult.playerPath.length > 1) {
        const p0 = moveResult.playerPath[0], p1 = moveResult.playerPath[moveResult.playerPath.length - 1];
        const dxMove = (p1 % this.level.w) - (p0 % this.level.w);
        if (dxMove < 0) this.facing = -1;
        else if (dxMove > 0) this.facing = 1;
        for (const idx of moveResult.playerPath) {
          this.visited.add(idx);
          this.revealFogAround(idx);
        }
        const dur = moveResult.jumped ? 210 : moveResult.slid ? Math.min(220, 75 + moveResult.playerPath.length * 22) : 95;
        this.playerAnim = { path: moveResult.playerPath, startTime: now, duration: dur, jumped: !!moveResult.jumped };
      } else {
        this.playerAnim = null;
      }
      this.visited.add(state.p);
      this.revealFogAround(state.p);

      if (moveResult && moveResult.events) {
        for (const ev of moveResult.events) {
          if (ev.type === 'push') {
            this.blockAnims.push({ toIdx: ev.to, path: ev.path, startTime: now, duration: ev.path.length > 2 ? 150 : 95 });
            this.spawnParticles(ev.to, pal.n, 6);
          } else if (ev.type === 'key') {
            const kc = [pal.g, pal.T, pal.R][ev.keyId];
            this.spawnParticles(ev.tile, kc, 12);
            this.spawnRipple(ev.tile, kc, this.tileSize * 1.15);
          } else if (ev.type === 'switch') {
            const col = ev.phase === 1 ? pal.U : pal.g;
            this.spawnRipple(ev.tile, col, this.tileSize * 1.25);
            this.spawnParticles(ev.tile, col, 10);
            this.triggerShake(1, 95);
          } else if (ev.type === 'portal') {
            const col = ev.portalType === T.PORTAL_A ? pal.V : pal.E;
            this.spawnRipple(ev.from, col, this.tileSize * 1.1);
            this.spawnRipple(ev.to, col, this.tileSize * 1.2);
            this.spawnParticles(ev.to, col, 10);
          } else if (ev.type === 'ice') {
            this.spawnParticles(state.p, pal.C, 6);
          } else if (ev.type === 'crumble') {
            this.spawnParticles(ev.tile, pal.n, 10);
            this.triggerShake(2, 115);
          } else if (ev.type === 'spring') {
            this.spawnRipple(ev.from, pal.T, this.tileSize * 1.15);
            this.spawnParticles(ev.to, pal.I, 10);
          } else if (ev.type === 'torch') {
            this.revealFogAround(ev.tile, 4.2);
            this.spawnParticles(ev.tile, pal.g, 14);
            this.spawnRipple(ev.tile, pal.O, this.tileSize * 1.4);
            this.triggerShake(1, 90);
          } else if (ev.type === 'lantern') {
            if (!this.litLanterns.has(ev.tile)) {
              this.litLanterns.add(ev.tile);
              this.revealFogAround(ev.tile, 4.6);
              this.spawnParticles(ev.tile, pal.G, 12);
              this.spawnRipple(ev.tile, pal.g, this.tileSize * 1.5);
            }
          } else if (ev.type === 'plate_seat' || ev.type === 'plates_open') {
            const tIdx = ev.tile !== undefined ? ev.tile : state.p;
            this.spawnParticles(tIdx, pal.L, 10);
            this.spawnRipple(tIdx, pal.E, this.tileSize * 1.15);
            if (ev.type === 'plates_open') this.triggerShake(2, 115);
          } else if (ev.type === 'win') {
            this.winFlash = 1;
            this.spawnRipple(ev.tile, pal.g, this.tileSize * 1.8);
            this.spawnParticles(ev.tile, pal.G, 18);
          }
        }
      }
    }

    triggerBump(dir) {
      if (dir === 3) this.facing = -1;
      else if (dir === 1) this.facing = 1;
      this.bumpAnim = { dx: this.engine.DX[dir], dy: this.engine.DY[dir], startTime: performance.now(), duration: 110 };
      this.triggerShake(1, 75);
    }

    triggerShake(ampArtPx, duration) {
      this.shakeAnim = { amp: Math.max(1, ampArtPx || 1), startTime: performance.now(), duration: duration || 90 };
    }

    tileCenter(idx) {
      const w = this.level.w;
      const x = idx % w, y = (idx - x) / w;
      return { x: this.offsetX + (x + 0.5) * this.tileSize, y: this.offsetY + (y + 0.5) * this.tileSize };
    }

    pixelToTile(clientX, clientY) {
      if (!this.level) return -1;
      const rect = this.canvas.getBoundingClientRect();
      const physX = (clientX - rect.left) * this.dpr;
      const physY = (clientY - rect.top) * this.dpr;
      const gx = Math.floor((physX - this.offsetX) / this.tileSize);
      const gy = Math.floor((physY - this.offsetY) / this.tileSize);
      if (gx < 0 || gx >= this.level.w || gy < 0 || gy >= this.level.h) return -1;
      return gy * this.level.w + gx;
    }

    spawnRipple(tileIdx, color, maxR) {
      if (!this.level) return;
      const c = this.tileCenter(tileIdx);
      this.ripples.push({ x: c.x, y: c.y, color, startTime: performance.now(), duration: 360, maxR: Math.max(8, maxR || this.tileSize * 1.2) });
    }

    spawnParticles(tileIdx, color, count) {
      if (!this.level) return;
      const c = this.tileCenter(tileIdx);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = (32 + Math.random() * 88) * this.dpr;
        this.particles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0, maxLife: 0.28 + Math.random() * 0.24 });
      }
    }

    // Exact integer device-pixel scaling: every 16x16 art pixel maps to exact NxN physical display pixels!
    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const prevW = this.canvas.style.width, prevH = this.canvas.style.height;
      this.canvas.style.width = '0px';
      this.canvas.style.height = '0px';
      const rect = parent.getBoundingClientRect();
      if (rect.width < 10) {
        this.canvas.style.width = prevW;
        this.canvas.style.height = prevH;
        return;
      }
      const maxW = Math.floor(rect.width);
      const maxH = Math.floor(rect.height || maxW);
      const side = Math.max(220, Math.floor(Math.min(maxW, maxH)));
      this.cssW = side;
      this.cssH = side;
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      const pixW = Math.round(side * this.dpr);
      const pixH = Math.round(side * this.dpr);
      this.physW = pixW;
      this.physH = pixH;
      if (this.canvas.width !== pixW || this.canvas.height !== pixH) {
        this.canvas.width = pixW;
        this.canvas.height = pixH;
      }
      this.canvas.style.width = `${side}px`;
      this.canvas.style.height = `${side}px`;
      if (this.level) {
        const maxDim = Math.max(this.level.w, this.level.h);
        const exactScale = Math.max(1, Math.floor(pixW / (maxDim * 16 + 2)));
        this.pixelScale = exactScale;
        this.tileSize = exactScale * 16;
        this.offsetX = Math.floor((pixW - this.tileSize * this.level.w) / 2);
        this.offsetY = Math.floor((pixH - this.tileSize * this.level.h) / 2);
        if (this.state) {
          try { this.draw(performance.now(), 0); } catch (_) {}
        }
      }
    }

    _loop(now) {
      this.rafId = requestAnimationFrame(this._loop);
      const ts = typeof now === 'number' ? now : performance.now();
      const dt = Math.max(0, Math.min(0.05, (ts - this.lastFrame) / 1000));
      this.lastFrame = ts;
      try {
        this.draw(ts, dt);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) console.error('MazeRenderer draw error:', err);
      }
    }

    _interp(path, rawT) {
      const t = easeOutCubic(rawT);
      const segs = path.length - 1;
      if (segs <= 0) return this.tileCenter(path[0]);
      const sc = t * segs, idx = Math.min(segs - 1, Math.floor(sc)), lt = sc - idx;
      const a = this.tileCenter(path[idx]), b = this.tileCenter(path[idx + 1]);
      return { x: a.x + (b.x - a.x) * lt, y: a.y + (b.y - a.y) * lt };
    }

    // Pixel-exact dynamic status sockets along the top lintel of Fire-Seal & Gear-Vault Doors
    _drawPixelSockets(ctx, px, py, ps, litCount, totalCount, onCol, offCol) {
      const n = Math.min(3, Math.max(1, totalCount));
      const startCol = n === 1 ? 7 : n === 2 ? 5 : 4;
      const step = n === 2 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < litCount ? onCol : offCol;
        ctx.fillRect(px + (startCol + i * step) * ps, py + 2 * ps, 2 * ps, 2 * ps);
      }
    }

    draw(now, dt) {
      const ctx = this.ctx;
      const pair = this._ensureThemeAtlas(this.themeName);
      const litAtlas = pair.lit;
      const dimAtlas = pair.dim;
      const litPal = litAtlas.palette;

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = litPal.bg;
      ctx.fillRect(0, 0, this.physW, this.physH);

      if (!this.level || !this.state) return;

      const { w, h, grid } = this.level;
      const ts = this.tileSize;
      const ps = this.pixelScale;
      let shakeX = 0, shakeY = 0;
      if (this.shakeAnim) {
        const spg = Math.max(0, (now - this.shakeAnim.startTime) / this.shakeAnim.duration);
        if (spg >= 1) this.shakeAnim = null;
        else {
          const mag = Math.max(1, Math.round((1 - spg) * this.shakeAnim.amp * Math.max(1, Math.round(ps * 0.5))));
          const stepIdx = Math.floor(now / 26);
          shakeX = ((stepIdx & 1) === 0 ? 1 : -1) * mag;
          shakeY = ((stepIdx & 2) === 0 ? 1 : -1) * Math.max(0, mag - 1);
        }
      }
      const ox = this.offsetX + shakeX;
      const oy = this.offsetY + shakeY;
      const st = this.state;
      const T = this.T;

      const platesOpen = this.engine.allPlatesCovered(this.level, st.blocks);
      const torchesOpen = this.engine.allTorchesLit(this.level, st.torchMask);
      const plateCov = this.level.plates.filter((pl) => st.blocks.includes(pl)).length;
      const plateTotal = Math.max(1, this.level.plates.length);
      let torchLitCount = 0;
      for (let i = 0; i < this.level.torches.length; i++) if (st.torchMask & (1 << i)) torchLitCount++;
      const torchTotal = Math.max(1, this.level.torches.length);
      const useFog = this.fogEnabled && !this.workshopMode;

      const anim2 = Math.floor(now / 360) & 1;
      const animFast = Math.floor(now / 190) & 1;
      const animConv = Math.floor(now / 140) & 3;
      const fogSprite = this.themeName === 'light' ? litAtlas.sprites.fog_light : litAtlas.sprites.fog_dark;

      // Pure-solid crisp 1-art-pixel frame around board (exact integer pixels, zero anti-aliasing!)
      ctx.fillStyle = litPal.border;
      ctx.fillRect(ox - ps, oy - ps, w * ts + ps * 2, h * ts + ps * 2);

      // Visibility map: 0 = unexplored pure solid fog, 1 = explored muted solid pixel atlas, 2 = brightly lit solid pixel atlas
      const visState = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        if (!useFog || this.isTileLitNow(i)) visState[i] = 2;
        else if (this.exploredFog.has(i)) visState[i] = 1;
        else visState[i] = 0;
      }

      // Pass 1: Pure-Solid Pixel Tiles (Floors, Walls, Fog, and All 20 Static/Animated Pixel Mechanics!)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          const vs = visState[idx];
          const px = ox + x * ts;
          const py = oy + y * ts;

          if (vs === 0) {
            ctx.drawImage(fogSprite, px, py, ts, ts);
            continue;
          }

          const atlas = vs === 2 ? litAtlas : dimAtlas;
          const sp = atlas.sprites;
          const pal = atlas.palette;
          const t = grid[idx];

          if (t === T.WALL) {
            const v = ((x * 7 + y * 13) & 3);
            ctx.drawImage(sp[`wall_${v}`], px, py, ts, ts);
            continue;
          }

          // Base flagstone tile (checkerboard + deterministic variant)
          const fv = ((x * 3 + y * 5) & 1);
          const floorKey = ((x + y) & 1) === 0 ? `floor_a${fv}` : `floor_b${fv}`;
          ctx.drawImage(sp[floorKey], px, py, ts, ts);

          if (t === T.ICE) ctx.drawImage(sp.ice, px, py, ts, ts);

          if (this.showTrail && !this.workshopMode && this.visited.has(idx) && t !== T.EXIT && t !== T.START) {
            ctx.fillStyle = pal.g;
            ctx.fillRect(px + 7 * ps, py + 7 * ps, 2 * ps, 2 * ps);
          }

          if (t === T.START) ctx.drawImage(sp.start, px, py, ts, ts);
          else if (t === T.EXIT) ctx.drawImage(sp[`exit_${anim2}`], px, py, ts, ts);
          else if (t === T.CRUMBLE) {
            const broken = !this.workshopMode && this.engine.isCrumbleCollapsed(this.level, st.crumbleMask, idx);
            ctx.drawImage(broken ? sp.crumble_broken : sp.crumble_intact, px, py, ts, ts);
          } else if (t === T.SPRING) ctx.drawImage(sp[`spring_${anim2}`], px, py, ts, ts);
          else if (t === T.PLATE) ctx.drawImage(st.blocks.includes(idx) ? sp.plate_down : sp.plate_up, px, py, ts, ts);
          else if (t >= T.ONEWAY_U && t <= T.ONEWAY_L) {
            ctx.drawImage(sp[`conv_${t - T.ONEWAY_U}_${animConv}`], px, py, ts, ts);
          } else if (t === T.PORTAL_A || t === T.PORTAL_B) {
            ctx.drawImage(sp[`portal_${t === T.PORTAL_A ? 'a' : 'b'}_${anim2}`], px, py, ts, ts);
          } else if (t === T.SWITCH) {
            ctx.drawImage(st.phase === 1 ? sp.switch_a : sp.switch_b, px, py, ts, ts);
          } else if (t >= T.DOOR_0 && t <= T.DOOR_2) {
            const kId = t - T.DOOR_0;
            const open = !this.workshopMode && (st.keys & (1 << kId)) !== 0;
            ctx.drawImage(sp[`door_${kId}_${open ? 'open' : 'closed'}`], px, py, ts, ts);
          } else if (t === T.PHASE_A || t === T.PHASE_B) {
            const isA = t === T.PHASE_A;
            const open = !this.workshopMode && (isA ? st.phase === 1 : st.phase === 0);
            ctx.drawImage(sp[`phase_${isA ? 'a' : 'b'}_${open ? 'open' : 'closed'}`], px, py, ts, ts);
          } else if (t === T.SOLAR_GATE || t === T.LUNAR_GATE) {
            const isSun = t === T.SOLAR_GATE;
            const open = !this.workshopMode && (isSun ? st.parity === 0 : st.parity === 1);
            ctx.drawImage(sp[`${isSun ? 'solar' : 'lunar'}_${open ? 'open' : 'closed'}`], px, py, ts, ts);
          } else if (t === T.PLATE_GATE) {
            const open = !this.workshopMode && platesOpen;
            ctx.drawImage(open ? sp.plate_gate_open : sp.plate_gate_closed, px, py, ts, ts);
            if (!open) this._drawPixelSockets(ctx, px, py, ps, plateCov, plateTotal, pal.L, pal.f);
          } else if (t === T.TORCH_GATE) {
            const open = !this.workshopMode && torchesOpen;
            ctx.drawImage(open ? sp.torch_gate_open : sp.torch_gate_closed, px, py, ts, ts);
            if (!open) this._drawPixelSockets(ctx, px, py, ps, torchLitCount, torchTotal, pal.G, pal.f);
          } else if (t === T.TORCH) {
            const ti = this.level.torchIndexMap[idx];
            const lit = this.workshopMode || (ti !== undefined && (st.torchMask & (1 << ti)) !== 0);
            ctx.drawImage(lit ? sp[`torch_lit_${animFast}`] : sp.torch_unlit, px, py, ts, ts);
          } else if (t === T.LANTERN) {
            const lit = this.workshopMode || this.litLanterns.has(idx);
            ctx.drawImage(lit ? sp[`lantern_lit_${anim2}`] : sp.lantern_unlit, px, py, ts, ts);
          } else if (t >= T.KEY_0 && t <= T.KEY_2) {
            const kId = t - T.KEY_0;
            if (this.workshopMode || !(st.keys & (1 << kId))) {
              const bobPx = anim2 === 1 ? -ps : 0;
              ctx.drawImage(sp[`key_${kId}`], px, py + bobPx, ts, ts);
            }
          }
        }
      }

      // Pass 2: Reinforced Wooden Cargo Crates (Integer-pixel snapped!)
      this.blockAnims = this.blockAnims.filter((a) => now - a.startTime < a.duration);
      for (const bIdx of st.blocks) {
        if (visState[bIdx] === 0) continue;
        const atlas = visState[bIdx] === 2 ? litAtlas : dimAtlas;
        const anim = this.blockAnims.find((a) => a.toIdx === bIdx);
        const bt = anim ? Math.max(0, Math.min(1, (now - anim.startTime) / anim.duration)) : 1;
        const pos = anim ? this._interp(anim.path, bt) : this.tileCenter(bIdx);
        const drawX = Math.round(pos.x + shakeX - ts * 0.5);
        const drawY = Math.round(pos.y + shakeY - ts * 0.5);
        ctx.drawImage(grid[bIdx] === T.PLATE ? atlas.sprites.crate_locked : atlas.sprites.crate_normal, drawX, drawY, ts, ts);
      }

      // Pass 3: Hand-Pixeled Explorer Holding Brass Lantern (Left/Right crisp matrix mirror!)
      if (!this.workshopMode || st.p >= 0) {
        let pPos, hopPx = 0;
        if (this.playerAnim) {
          const prog = Math.max(0, (now - this.playerAnim.startTime) / this.playerAnim.duration);
          if (prog >= 1) {
            this.playerAnim = null;
            pPos = this.tileCenter(st.p);
          } else {
            pPos = this._interp(this.playerAnim.path, prog);
            if (this.playerAnim.jumped) hopPx = Math.round(Math.sin(prog * Math.PI) * ts * 0.45);
          }
        } else {
          pPos = this.tileCenter(st.p);
        }
        if (this.bumpAnim) {
          const bp = Math.max(0, (now - this.bumpAnim.startTime) / this.bumpAnim.duration);
          if (bp >= 1) this.bumpAnim = null;
          else {
            const k = Math.sin(bp * Math.PI) * ts * 0.14;
            pPos.x += this.bumpAnim.dx * k;
            pPos.y += this.bumpAnim.dy * k;
          }
        }
        const exX = Math.round(pPos.x + shakeX - ts * 0.5);
        const exY = Math.round(pPos.y + shakeY - ts * 0.5 - hopPx);
        const exKey = this.facing < 0 ? `explorer_${animFast}_l` : `explorer_${animFast}`;
        ctx.drawImage(litAtlas.sprites[exKey], exX, exY, ts, ts);
      }

      // Pass 4: Pure-Solid Pixel-Perfect Square Burst Ripples & Pixel Sparks (Zero ctx.arc anti-aliasing!)
      this.ripples = this.ripples.filter((r) => now - r.startTime < r.duration);
      for (const r of this.ripples) {
        const rawT = Math.max(0, Math.min(1, (now - r.startTime) / r.duration));
        const p = easeOutCubic(rawT);
        const rad = Math.max(ps * 2, Math.round(p * r.maxR));
        const thick = Math.max(ps, Math.round((1 - p) * ps * 2));
        const rx = Math.round(r.x - rad);
        const ry = Math.round(r.y - rad);
        const rw = rad * 2;
        ctx.fillStyle = r.color;
        ctx.fillRect(rx, ry, rw, thick);
        ctx.fillRect(rx, ry + rw - thick, rw, thick);
        ctx.fillRect(rx, ry, thick, rw);
        ctx.fillRect(rx + rw - thick, ry, thick, rw);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) { this.particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.9; pt.vy *= 0.9;
        const sz = pt.life < pt.maxLife * 0.55 ? ps * 2 : ps;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x - sz * 0.5), Math.round(pt.y - sz * 0.5), sz, sz);
      }

      if (this.winFlash > 0) {
        this.winFlash = Math.max(0, this.winFlash - dt * 2.4);
        const fw = Math.max(ps, Math.round(this.winFlash * ps * 3));
        ctx.fillStyle = litPal.g;
        ctx.fillRect(ox - fw, oy - fw, w * ts + fw * 2, fw);
        ctx.fillRect(ox - fw, oy + h * ts, w * ts + fw * 2, fw);
        ctx.fillRect(ox - fw, oy, fw, h * ts);
        ctx.fillRect(ox + w * ts, oy, fw, h * ts);
      }
    }
  }

  // ==================== ANIMATED PIXEL-ART TITLE DIORAMA (15x5 Living Sanctum Banner) ====================
  class PixelDiorama {
    constructor(canvas, sharedRenderer) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.shared = sharedRenderer || null;
      this.atlases = {};
      this.themeName = 'dark';
      this.cols = 15;
      this.rows = 5;
      this.dpr = 1;
      this.physW = 480;
      this.physH = 160;
      this.pixelScale = 2;
      this.tileSize = 32;
      this.offsetX = 0;
      this.offsetY = 0;
      this.rafId = null;
      this._loop = this._loop.bind(this);
    }

    _getAtlas() {
      if (this.shared && this.shared._ensureThemeAtlas) {
        return this.shared._ensureThemeAtlas(this.themeName).lit;
      }
      const key = this.themeName === 'light' ? 'light' : 'dark';
      if (!this.atlases[key]) this.atlases[key] = buildAtlas(BASE_PALETTES[key]);
      return this.atlases[key];
    }

    setTheme(name) {
      this.themeName = name === 'light' ? 'light' : 'dark';
      try { this.draw(performance.now()); } catch (_) {}
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width < 40) return;
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      const cssW = Math.floor(rect.width);
      const idealScale = Math.max(1, Math.floor((cssW * this.dpr) / (this.cols * 16 + 2)));
      this.pixelScale = idealScale;
      this.tileSize = idealScale * 16;
      const boardPhysW = this.cols * this.tileSize + idealScale * 2;
      const boardPhysH = this.rows * this.tileSize + idealScale * 2;
      const cssH = Math.max(96, Math.round(boardPhysH / this.dpr));
      this.physW = Math.round(cssW * this.dpr);
      this.physH = Math.round(cssH * this.dpr);
      if (this.canvas.width !== this.physW || this.canvas.height !== this.physH) {
        this.canvas.width = this.physW;
        this.canvas.height = this.physH;
      }
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      this.offsetX = Math.floor((this.physW - this.cols * this.tileSize) / 2);
      this.offsetY = Math.floor((this.physH - this.rows * this.tileSize) / 2);
      try { this.draw(performance.now()); } catch (_) {}
    }

    start() {
      this.resize();
      if (!this.rafId) this.rafId = requestAnimationFrame(this._loop);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _loop(now) {
      this.rafId = requestAnimationFrame(this._loop);
      try { this.draw(typeof now === 'number' ? now : performance.now()); } catch (_) {}
    }

    draw(now) {
      const ctx = this.ctx;
      const atlas = this._getAtlas();
      const sp = atlas.sprites;
      const pal = atlas.palette;
      const ts = this.tileSize;
      const ps = this.pixelScale;
      const ox = this.offsetX;
      const oy = this.offsetY;
      const W = this.cols, H = this.rows;

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, this.physW, this.physH);

      // Crisp 1-art-pixel solid outer border
      ctx.fillStyle = pal.border;
      ctx.fillRect(ox - ps, oy - ps, W * ts + ps * 2, H * ts + ps * 2);

      const anim2 = Math.floor(now / 360) & 1;
      const animFast = Math.floor(now / 190) & 1;
      const animConv = Math.floor(now / 140) & 3;
      const phase = Math.floor(now / 2200) & 1;
      const bobPx = anim2 === 1 ? -ps : 0;

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const px = ox + x * ts;
          const py = oy + y * ts;
          if (y === 0 || y === H - 1 || x === 0 || x === W - 1) {
            ctx.drawImage(sp[`wall_${(x * 7 + y * 13) & 3}`], px, py, ts, ts);
            continue;
          }
          const fv = (x * 3 + y * 5) & 1;
          ctx.drawImage(sp[((x + y) & 1) === 0 ? `floor_a${fv}` : `floor_b${fv}`], px, py, ts, ts);

          if (y === 1) {
            if (x === 1 || x === 6 || x === 8 || x === 13) ctx.drawImage(sp[`torch_lit_${animFast}`], px, py, ts, ts);
            else if (x === 2 || x === 12) ctx.drawImage(sp[`lantern_lit_${anim2}`], px, py, ts, ts);
            else if (x === 3) ctx.drawImage(sp.door_0_closed, px, py, ts, ts);
            else if (x === 4) ctx.drawImage(phase === 1 ? sp.phase_a_open : sp.phase_a_closed, px, py, ts, ts);
            else if (x === 5) ctx.drawImage(sp[`portal_a_${anim2}`], px, py, ts, ts);
            else if (x === 7) ctx.drawImage(sp[`exit_${anim2}`], px, py, ts, ts);
            else if (x === 9) ctx.drawImage(sp[`portal_b_${anim2}`], px, py, ts, ts);
            else if (x === 10) ctx.drawImage(phase === 0 ? sp.phase_b_open : sp.phase_b_closed, px, py, ts, ts);
            else if (x === 11) ctx.drawImage(sp.door_1_closed, px, py, ts, ts);
          } else if (y === 2) {
            if (x === 1) ctx.drawImage(sp.start, px, py, ts, ts);
            else if (x === 2) ctx.drawImage(sp.key_0, px, py + bobPx, ts, ts);
            else if (x === 4) ctx.drawImage(phase === 1 ? sp.switch_a : sp.switch_b, px, py, ts, ts);
            else if (x === 10) ctx.drawImage(sp[`spring_${anim2}`], px, py, ts, ts);
            else if (x === 11) ctx.drawImage(sp.key_1, px, py + bobPx, ts, ts);
            else if (x === 12) {
              ctx.drawImage(sp.plate_down, px, py, ts, ts);
              ctx.drawImage(sp.crate_locked, px, py, ts, ts);
            } else if (x === 13) ctx.drawImage(sp.key_2, px, py + bobPx, ts, ts);
          } else if (y === 3) {
            if (x === 1 || x === 2) ctx.drawImage(sp.ice, px, py, ts, ts);
            else if (x >= 3 && x <= 5) ctx.drawImage(sp[`conv_1_${animConv}`], px, py, ts, ts);
            else if (x === 6) ctx.drawImage(phase === 0 ? sp.solar_open : sp.solar_closed, px, py, ts, ts);
            else if (x === 8) ctx.drawImage(phase === 1 ? sp.lunar_open : sp.lunar_closed, px, py, ts, ts);
            else if (x >= 9 && x <= 11) ctx.drawImage(sp[`conv_3_${animConv}`], px, py, ts, ts);
            else if (x === 12) ctx.drawImage(sp.crumble_intact, px, py, ts, ts);
            else if (x === 13) {
              ctx.drawImage(sp.torch_gate_closed, px, py, ts, ts);
              ctx.fillStyle = pal.G;
              ctx.fillRect(px + 4 * ps, py + 2 * ps, 2 * ps, 2 * ps);
              ctx.fillRect(px + 7 * ps, py + 2 * ps, 2 * ps, 2 * ps);
              ctx.fillStyle = phase === 1 ? pal.G : pal.f;
              ctx.fillRect(px + 10 * ps, py + 2 * ps, 2 * ps, 2 * ps);
            }
          }
        }
      }

      // Animated lantern-bearing Explorer patrolling the central hall (cols 5..9 on row 2)
      const cycle = (now / 4200) % 1;
      const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
      const exCol = 5 + easeOutCubic(tri) * 4;
      const exX = Math.round(ox + exCol * ts);
      const exY = oy + 2 * ts;
      ctx.drawImage(sp[`explorer_${animFast}`], exX, exY, ts, ts);
    }
  }

  MazeRenderer.PixelDiorama = PixelDiorama;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MazeRenderer;
    module.exports._SPRITE_DEFS = SPRITE_DEFS;
    module.exports._BASE_PALETTES = BASE_PALETTES;
  }
  if (global) global.MazeRenderer = MazeRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
