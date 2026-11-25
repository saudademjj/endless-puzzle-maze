(function (global) {
  'use strict';

  // Tile constants (0..28)
  const T = {
    WALL: 0,
    FLOOR: 1,
    START: 2,
    EXIT: 3,
    KEY_0: 4,      // Gold Key (Diamond)
    KEY_1: 5,      // Cyan Key (Circle)
    KEY_2: 6,      // Rose Key (Triangle)
    DOOR_0: 7,     // Gold Door
    DOOR_1: 8,     // Cyan Door
    DOOR_2: 9,     // Rose Door
    SWITCH: 10,    // Phase Toggle Switch (Blue <-> Orange)
    PHASE_A: 11,   // Blue Phase Gate (closed at phase 0, open at phase 1)
    PHASE_B: 12,   // Orange Phase Gate (open at phase 0, closed at phase 1)
    ONEWAY_U: 13,  // One-way North
    ONEWAY_R: 14,  // One-way East
    ONEWAY_D: 15,  // One-way South
    ONEWAY_L: 16,  // One-way West
    PORTAL_A: 17,  // Violet Portal Pair A
    PORTAL_B: 18,  // Emerald Portal Pair B
    ICE: 19,       // Frictionless Ice
    PLATE: 20,     // Pressure Plate
    PLATE_GATE: 21,// Barrier unlocked when all PLATE tiles hold Rune Blocks
    CRUMBLE: 22,   // Fragile floor: collapses permanently after you leave it
    SPRING: 23,    // Jump Pad: leaps 2 tiles forward over 1 obstacle
    SOLAR_GATE: 24,// Sun Parity Gate: open on EVEN steps (parity 0)
    LUNAR_GATE: 25,// Moon Parity Gate: open on ODD steps (parity 1)
    TORCH: 26,     // Sacred Brazier: clears fog + unlocks TORCH_GATE + ignites flame on ice levels
    TORCH_GATE: 27,// Sacred Fire Seal: open when all TORCH tiles are lit
    LANTERN: 28,   // Exploration Lantern Shrine: permanently clears wide fog (0 state cost)
    ECHO_START: 29,// Mirror Twin Spawn: spawns horizontal-mirror Echo Statue
    RELIC: 30      // Optional Sanctum Star Core: bonus challenge collectible
  };

  // Directions: 0=UP, 1=RIGHT, 2=DOWN, 3=LEFT
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const DIR_NAMES = ['上', '右', '下', '左'];

  // 6-Stage Difficulty Tiers (Synced with 6 Pure-Solid Sanctum Biomes)
  const DIFFICULTY_TIERS = [
    { id: 'novice',   rank: '一阶 · 苔石', minFloor: 1,  maxFloor: 5,  fogRadius: 3.6, color: '#34d399', desc: '苔石廊道 · 轻雾缓步，逐一熟悉基础机关' },
    { id: 'adept',    rank: '二阶 · 寒霜', minFloor: 6,  maxFloor: 12, fogRadius: 3.3, color: '#38bdf8', desc: '寒霜冰窟 · 掌握全部十种圣殿机关的精妙用法' },
    { id: 'mastery',  rank: '三阶 · 熔铜', minFloor: 13, maxFloor: 22, fogRadius: 3.1, color: '#f59e0b', desc: '熔铜地窖 · 模组拼构与微发现秘室初启' },
    { id: 'expert',   rank: '四阶 · 星辉', minFloor: 23, maxFloor: 35, fogRadius: 2.9, color: '#a78bfa', desc: '星辉秘库 · 四室联动与跨机关化学反应' },
    { id: 'grand',    rank: '五阶 · 绯红', minFloor: 36, maxFloor: 50, fogRadius: 2.7, color: '#f46b7a', desc: '绯红古坛 · 高阶多重封印与复合推演' },
    { id: 'endless',  rank: '六阶 · 虚空', minFloor: 51, maxFloor: 999999, fogRadius: 2.6, color: '#fbbf24', desc: '虚空圣域 · 终章秘室与全流派无尽轮换' }
  ];

  function getDifficultyTier(floor) {
    for (let i = 0; i < DIFFICULTY_TIERS.length; i++) {
      const t = DIFFICULTY_TIERS[i];
      if (floor >= t.minFloor && floor <= t.maxFloor) return t;
    }
    return DIFFICULTY_TIERS[DIFFICULTY_TIERS.length - 1];
  }

  // Deterministic PRNG (Mulberry32 + FNV-1a)
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seedValue) {
    let a = (typeof seedValue === 'number' ? seedValue : hashSeed(seedValue)) >>> 0;
    if (a === 0) a = 0x9e3779b9;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  // Build auxiliary index structures for any level grid
  function buildLevelMeta(raw) {
    const { w, h, grid } = raw;
    let start = -1;
    let exit = -1;
    let initEcho = -1;
    let relicTile = -1;
    const portalA = [];
    const portalB = [];
    const plates = [];
    const crumbles = [];
    const crumbleIndexMap = {};
    const torches = [];
    const torchIndexMap = {};
    const lanterns = [];
    let hasParity = false;
    let hasSwitch = false;
    let hasIce = false;
    const mechSet = new Set();

    for (let i = 0; i < grid.length; i++) {
      const t = grid[i];
      if (t === T.START) start = i;
      else if (t === T.EXIT) exit = i;
      else if (t === T.ECHO_START) { initEcho = i; mechSet.add('echo'); }
      else if (t === T.RELIC) { relicTile = i; mechSet.add('relic'); }
      else if (t >= T.KEY_0 && t <= T.DOOR_2) mechSet.add('keys');
      else if (t === T.SWITCH) { hasSwitch = true; mechSet.add('phase'); }
      else if (t === T.PHASE_A || t === T.PHASE_B) mechSet.add('phase');
      else if (t >= T.ONEWAY_U && t <= T.ONEWAY_L) mechSet.add('oneway');
      else if (t === T.PORTAL_A) { portalA.push(i); mechSet.add('portals'); }
      else if (t === T.PORTAL_B) { portalB.push(i); mechSet.add('portals'); }
      else if (t === T.ICE) { hasIce = true; mechSet.add('ice'); }
      else if (t === T.PLATE) { plates.push(i); mechSet.add('blocks'); }
      else if (t === T.PLATE_GATE) mechSet.add('blocks');
      else if (t === T.CRUMBLE) {
        if (crumbles.length < 6) {
          crumbleIndexMap[i] = crumbles.length;
          crumbles.push(i);
          mechSet.add('crumble');
        }
      } else if (t === T.SPRING) mechSet.add('spring');
      else if (t === T.SOLAR_GATE || t === T.LUNAR_GATE) {
        hasParity = true;
        mechSet.add('parity');
      } else if (t === T.TORCH) {
        if (torches.length < 3) {
          torchIndexMap[i] = torches.length;
          torches.push(i);
          mechSet.add('torch');
        }
      } else if (t === T.TORCH_GATE) mechSet.add('torch');
      else if (t === T.LANTERN) {
        lanterns.push(i);
        mechSet.add('lantern');
      }
    }

    const portals = {};
    if (portalA.length === 2) { portals[portalA[0]] = portalA[1]; portals[portalA[1]] = portalA[0]; }
    if (portalB.length === 2) { portals[portalB[0]] = portalB[1]; portals[portalB[1]] = portalB[0]; }

    const initBlocks = (raw.initBlocks || []).slice().sort((a, b) => a - b);
    if (initBlocks.length > 0) mechSet.add('blocks');
    const hasPhase = hasSwitch;
    const hasFlameIce = torches.length > 0 && hasIce;

    // Exact lossless Reverse-Pull live-block squares (only when pure classic sokoban without systemic crate cross-interactions!)
    let liveBlockTiles = null;
    if (
      initBlocks.length > 0 && plates.length === initBlocks.length &&
      !hasIce && crumbles.length === 0 && Object.keys(portals).length === 0 &&
      !mechSet.has('spring') && !hasSwitch && initEcho < 0 && start >= 0 && exit >= 0
    ) {
      // Confirm PLATE_GATE is strictly mandatory to reach exit (ignoring other doors/switches, only blocking PLATE_GATE)
      const dWithoutGate = bfsDistances(grid, w, h, start, (idx) => grid[idx] === T.PLATE_GATE, portals, true);
      if (dWithoutGate[exit] === -1) {
        liveBlockTiles = new Uint8Array(w * h);
        const q = [];
        for (const pl of plates) {
          liveBlockTiles[pl] = 1;
          q.push(pl);
        }
        let head = 0;
        while (head < q.length) {
          const cur = q[head++];
          const cx = cur % w, cy = (cur - cx) / w;
          for (let d = 0; d < 4; d++) {
            // If block was pushed in direction d into cur, it came from prev = cur - d, with player at cur - 2*d
            const px = cx - DX[d], py = cy - DY[d];
            const bx = cx - DX[d] * 2, by = cy - DY[d] * 2;
            if (px < 0 || px >= w || py < 0 || py >= h) continue;
            if (bx < 0 || bx >= w || by < 0 || by >= h) continue;
            const prev = py * w + px;
            if (liveBlockTiles[prev]) continue;
            const pt = grid[prev];
            const blockAllowedAtPrev =
              pt === T.FLOOR || pt === T.START || pt === T.PLATE || pt === T.LANTERN ||
              (pt >= T.ONEWAY_U && pt <= T.ONEWAY_L);
            if (!blockAllowedAtPrev) continue;
            // Player needed to stand at (bx, by) to push prev -> cur
            if (grid[by * w + bx] === T.WALL) continue;
            // Also check entering cur in direction d was legal for a block
            const ct = grid[cur];
            if (ct >= T.ONEWAY_U && ct <= T.ONEWAY_L && (ct - T.ONEWAY_U) !== d) continue;
            liveBlockTiles[prev] = 1;
            q.push(prev);
          }
        }
      }
    }

    return Object.assign({}, raw, {
      start,
      exit,
      initEcho,
      relicTile,
      portals,
      plates,
      crumbles,
      crumbleIndexMap,
      torches,
      torchIndexMap,
      lanterns,
      hasParity,
      hasPhase,
      hasIce,
      hasFlameIce,
      initBlocks,
      liveBlockTiles,
      mechanics: Array.from(mechSet)
    });
  }

  function initialState(level) {
    return {
      p: level.start,
      keys: 0,
      phase: 0,
      parity: 0,
      crumbleMask: 0,
      filledMask: 0,
      torchMask: 0,
      flame: 0,
      melted: [],
      echo: level.initEcho !== undefined ? level.initEcho : -1,
      relic: 0,
      blocks: level.initBlocks.slice()
    };
  }

  function effectiveOneWayDir(level, tile, phase) {
    const base = tile - T.ONEWAY_U;
    return (level.hasPhase && phase === 1) ? ((base + 2) & 3) : base;
  }

  function allPlatesCovered(level, blocks, echo) {
    const plates = level.plates;
    if (plates.length === 0) return true;
    const ec = echo !== undefined ? echo : -1;
    for (let i = 0; i < plates.length; i++) {
      const pl = plates[i];
      if (blocks.indexOf(pl) === -1 && ec !== pl) return false;
    }
    return true;
  }

  function allTorchesLit(level, torchMask) {
    const n = level.torches.length;
    if (n === 0) return true;
    return torchMask === ((1 << n) - 1);
  }

  function isCrumbleCollapsed(level, crumbleMask, tileIdx) {
    const ci = level.crumbleIndexMap[tileIdx];
    if (ci === undefined) return false;
    return (crumbleMask & (1 << ci)) !== 0;
  }

  function isCrumbleFilled(level, filledMask, tileIdx) {
    if (!filledMask) return false;
    const ci = level.crumbleIndexMap[tileIdx];
    if (ci === undefined) return false;
    return (filledMask & (1 << ci)) !== 0;
  }

  function isIceMelted(melted, tileIdx) {
    return !!(melted && melted.length > 0 && melted.indexOf(tileIdx) !== -1);
  }

  function isActiveIce(level, melted, tileIdx) {
    return level.grid[tileIdx] === T.ICE && !isIceMelted(melted, tileIdx);
  }

  function canPlayerEnter(level, keys, phase, parity, crumbleMask, filledMask, torchMask, blocks, tileIdx, dir, echo) {
    const t = level.grid[tileIdx];
    if (t === T.WALL) return false;
    if (echo !== undefined && echo === tileIdx) return false;
    if (t === T.DOOR_0) return (keys & 1) !== 0;
    if (t === T.DOOR_1) return (keys & 2) !== 0;
    if (t === T.DOOR_2) return (keys & 4) !== 0;
    if (t === T.PHASE_A) return phase === 1;
    if (t === T.PHASE_B) return phase === 0;
    if (t === T.PLATE_GATE) return allPlatesCovered(level, blocks, echo);
    if (t === T.TORCH_GATE) return allTorchesLit(level, torchMask);
    if (t === T.SOLAR_GATE) return parity === 0;
    if (t === T.LUNAR_GATE) return parity === 1;
    if (t === T.CRUMBLE) return !isCrumbleCollapsed(level, crumbleMask, tileIdx) || isCrumbleFilled(level, filledMask, tileIdx);
    if (t >= T.ONEWAY_U && t <= T.ONEWAY_L) return effectiveOneWayDir(level, t, phase) === dir;
    return true;
  }

  // Return specific human-readable reason why a player cannot enter tileIdx (zero emoji, warm player copy)
  function getBlockReason(level, state, tileIdx, dir) {
    if (state.blocks && state.blocks.includes(tileIdx)) {
      const w = level.w, h = level.h;
      const nx = tileIdx % w, ny = (tileIdx - nx) / w;
      const bx = nx + DX[dir], by = ny + DY[dir];
      if (bx < 0 || bx >= w || by < 0 || by >= h) {
        return { code: 'block', msg: '石块已抵边界，无法继续推动' };
      }
      const bNext = by * w + bx;
      if (state.blocks.includes(bNext)) {
        return { code: 'block', msg: '前方顶着另一尊石块，一次只能推一块' };
      }
      return { code: 'block', msg: '石块前方有阻碍，换个方向绕行试试' };
    }
    const t = level.grid[tileIdx];
    if (t === T.DOOR_0 && !(state.keys & 1)) return { code: 'door', msg: '金色封印门：需先寻得「◆ 金钥」方能开启' };
    if (t === T.DOOR_1 && !(state.keys & 2)) return { code: 'door', msg: '青色封印门：需先寻得「● 青钥」方能开启' };
    if (t === T.DOOR_2 && !(state.keys & 4)) return { code: 'door', msg: '绯色封印门：需先寻得「▲ 绯钥」方能开启' };
    if (t === T.PHASE_A && state.phase !== 1) return { code: 'phase', msg: '蓝相位门闭合：踩下「⇄ 相位开关」即可开启' };
    if (t === T.PHASE_B && state.phase !== 0) return { code: 'phase', msg: '橙相位门闭合：踩下「⇄ 相位开关」即可开启' };
    if (t === T.PLATE_GATE && !allPlatesCovered(level, state.blocks)) {
      const cov = level.plates.filter((pl) => state.blocks.includes(pl)).length;
      return { code: 'plate', msg: `石印封印未解：需将石块推上全部压板（已压住 ${cov}/${level.plates.length}）` };
    }
    if (t === T.TORCH_GATE && !allTorchesLit(level, state.torchMask)) {
      let lit = 0;
      for (let i = 0; i < level.torches.length; i++) if (state.torchMask & (1 << i)) lit++;
      return { code: 'torch', msg: `圣火封印未解：需点亮全部圣火盆（已点燃 ${lit}/${level.torches.length}）` };
    }
    if (t === T.SOLAR_GATE && state.parity !== 0) return { code: 'parity', msg: '日相门仅在偶步开启：可借冰面滑行或传送阵改变节拍' };
    if (t === T.LUNAR_GATE && state.parity !== 1) return { code: 'parity', msg: '月相门仅在奇步开启：可借冰面滑行或传送阵改变节拍' };
    if (t === T.CRUMBLE && isCrumbleCollapsed(level, state.crumbleMask, tileIdx)) {
      return { code: 'crumble', msg: '地砖已碎裂成深渊，可借弹跳符文跃过或按 Z 退回' };
    }
    if (t >= T.ONEWAY_U && t <= T.ONEWAY_L && (t - T.ONEWAY_U) !== dir) {
      return { code: 'oneway', msg: `单向石道受阻：只能顺「${DIR_NAMES[t - T.ONEWAY_U]}」箭头方向进入` };
    }
    return null;
  }

  function canBlockLandOn(level, blocks, tileIdx, dir, ignoreSlot, phase, crumbleMask, filledMask, echo) {
    for (let i = 0; i < blocks.length; i++) {
      if (i !== ignoreSlot && blocks[i] === tileIdx) return false;
    }
    if (echo !== undefined && echo === tileIdx) return false;
    const t = level.grid[tileIdx];
    if (t === T.FLOOR || t === T.START || t === T.ECHO_START || t === T.RELIC || t === T.PLATE || t === T.ICE || t === T.LANTERN) return true;
    if (t >= T.ONEWAY_U && t <= T.ONEWAY_L) return effectiveOneWayDir(level, t, phase) === dir;
    if (t === T.PHASE_A) return phase === 1;
    if (t === T.PHASE_B) return phase === 0;
    if (t === T.CRUMBLE) return isCrumbleCollapsed(level, crumbleMask, tileIdx); // collapsed pit -> fill OR already filled bridge!
    return false;
  }

  function canBlockEnter(level, blocks, tileIdx, dir, ignoreSlot, phase, crumbleMask, filledMask, echo) {
    if (canBlockLandOn(level, blocks, tileIdx, dir, ignoreSlot, phase, crumbleMask, filledMask, echo)) return true;
    for (let i = 0; i < blocks.length; i++) {
      if (i !== ignoreSlot && blocks[i] === tileIdx) return false;
    }
    if (echo !== undefined && echo === tileIdx) return false;
    const t = level.grid[tileIdx];
    if (t === T.PORTAL_A || t === T.PORTAL_B) {
      const dest = level.portals[tileIdx];
      if (dest === undefined || dest === echo) return false;
      for (let i = 0; i < blocks.length; i++) if (i !== ignoreSlot && blocks[i] === dest) return false;
      return true;
    }
    if (t === T.SPRING) {
      const w = level.w, h = level.h, x = tileIdx % w, y = (tileIdx - x) / w;
      const lx = x + DX[dir] * 2, ly = y + DY[dir] * 2;
      if (lx < 0 || lx >= w || ly < 0 || ly >= h) return false;
      return canBlockLandOn(level, blocks, ly * w + lx, dir, ignoreSlot, phase, crumbleMask, filledMask, echo);
    }
    return false;
  }

  // Exact physics step shared identically by gameplay AND BFS solver
  function stepState(level, state, dir, recordTrace, moveOpts) {
    const w = level.w;
    const h = level.h;
    const grid = level.grid;
    const blocks = state.blocks;
    let keys = state.keys;
    let phase = state.phase;
    const curParity = state.parity;
    const nextParity = level.hasParity ? (curParity ^ 1) : 0;
    let crumbleMask = state.crumbleMask;
    let filledMask = state.filledMask || 0;
    let torchMask = state.torchMask;
    let flame = state.flame || 0;
    let melted = state.melted || [];
    let echo = state.echo !== undefined ? state.echo : -1;
    let relic = state.relic || 0;

    // Special Blessing Wait-in-Place move (dir === -1): flips Solar/Lunar parity without moving!
    if (dir === -1) {
      if (!level.hasParity) return null;
      const nextState = { p: state.p, keys, phase, parity: nextParity, crumbleMask, filledMask, torchMask, flame, melted, echo, relic, blocks };
      if (!recordTrace) return nextState;
      return { state: nextState, playerPath: [state.p], events: [{ type: 'wait', tile: state.p }] };
    }

    const dx = DX[dir];
    const dy = DY[dir];
    const px = state.p % w;
    const py = (state.p - px) / w;
    const nx = px + dx;
    const ny = py + dy;
    if (nx < 0 || nx >= w || ny < 0 || ny >= h) return null;

    const ni = ny * w + nx;
    const keepCrumble = !!(moveOpts && moveOpts.keepCrumble);

    // Check if leaving an intact un-filled CRUMBLE tile
    const leavingCrumbleIdx =
      (level.crumbleIndexMap[state.p] !== undefined &&
       !isCrumbleCollapsed(level, crumbleMask, state.p) &&
       !isCrumbleFilled(level, filledMask, state.p))
        ? level.crumbleIndexMap[state.p]
        : undefined;

    // Helper: advance Echo Twin in horizontal-mirror direction after player settles at pCur
    const stepEchoTwin = (pCur, curBlocks, events) => {
      if (echo < 0) return;
      const eDir = dir === 1 ? 3 : dir === 3 ? 1 : dir;
      const edx = DX[eDir], edy = DY[eDir];
      let ex = echo % w, ey = (echo - ex) / w;
      const enx = ex + edx, eny = ey + edy;
      if (enx < 0 || enx >= w || eny < 0 || eny >= h) {
        if (recordTrace) events.push({ type: 'echo_bump', dir: eDir, tile: echo });
        return;
      }
      const eni = eny * w + enx;
      if (
        eni === pCur ||
        (curBlocks.length > 0 && curBlocks.indexOf(eni) !== -1) ||
        !canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, curBlocks, eni, eDir, -1)
      ) {
        if (recordTrace) events.push({ type: 'echo_bump', dir: eDir, tile: echo });
        return;
      }
      const prevEcho = echo;
      const prevPlates = allPlatesCovered(level, curBlocks, prevEcho);
      echo = eni;
      ex = enx; ey = eny;
      const echoPath = recordTrace ? [prevEcho, echo] : null;

      // Echo slides on unmelted ice!
      if (isActiveIce(level, melted, echo)) {
        const limit = w + h;
        for (let s = 0; s < limit; s++) {
          const sx = ex + edx, sy = ey + edy;
          if (sx < 0 || sx >= w || sy < 0 || sy >= h) break;
          const si = sy * w + sx;
          if (si === pCur || (curBlocks.length > 0 && curBlocks.indexOf(si) !== -1)) break;
          if (!canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, curBlocks, si, eDir, -1)) break;
          ex = sx; ey = sy; echo = si;
          if (recordTrace) echoPath.push(echo);
          if (!isActiveIce(level, melted, echo)) break;
        }
      }
      // Echo portals
      const et = grid[echo];
      if (et === T.PORTAL_A || et === T.PORTAL_B) {
        const dest = level.portals[echo];
        if (dest !== undefined && dest !== pCur && curBlocks.indexOf(dest) === -1) {
          if (recordTrace) events.push({ type: 'portal', from: echo, to: dest, portalType: et });
          echo = dest;
        }
      }
      if (recordTrace) events.push({ type: 'echo_move', from: prevEcho, to: echo, path: echoPath });

      // Echo triggers switches, keys, torches, relics, and plates!
      const elt = grid[echo];
      if (elt === T.KEY_0 && !(keys & 1)) { keys |= 1; if (recordTrace) events.push({ type: 'key', keyId: 0, tile: echo }); }
      else if (elt === T.KEY_1 && !(keys & 2)) { keys |= 2; if (recordTrace) events.push({ type: 'key', keyId: 1, tile: echo }); }
      else if (elt === T.KEY_2 && !(keys & 4)) { keys |= 4; if (recordTrace) events.push({ type: 'key', keyId: 2, tile: echo }); }
      else if (elt === T.SWITCH) { phase ^= 1; if (recordTrace) events.push({ type: 'switch', phase, tile: echo }); }
      else if (elt === T.TORCH) {
        const ti = level.torchIndexMap[echo];
        if (ti !== undefined && !(torchMask & (1 << ti))) {
          torchMask |= (1 << ti);
          if (recordTrace) events.push({ type: 'torch', tile: echo, allLit: allTorchesLit(level, torchMask) });
        }
      } else if (elt === T.RELIC && !relic) {
        relic = 1;
        if (recordTrace) events.push({ type: 'relic', tile: echo });
      }
      const nowPlates = allPlatesCovered(level, curBlocks, echo);
      if (recordTrace) {
        if (!prevPlates && nowPlates && level.plates.length > 0) events.push({ type: 'plates_open', tile: echo });
        else if (elt === T.PLATE) events.push({ type: 'plate_seat', tile: echo });
      }
    };

    // Check if pushing a Wooden Crate
    let blockSlot = -1;
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i] === ni) { blockSlot = i; break; }
    }

    if (blockSlot !== -1) {
      const bx = nx + dx;
      const by = ny + dy;
      if (bx < 0 || bx >= w || by < 0 || by >= h) return null;
      const bNext = by * w + bx;
      if (!canBlockEnter(level, blocks, bNext, dir, blockSlot, phase, crumbleMask, filledMask, echo)) return null;
      if (!canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, blocks, ni, dir, echo)) return null;

      let bCur = bNext;
      let bcx = bx;
      let bcy = by;
      let consumedIntoPit = false;
      const blockPath = recordTrace ? [ni, bCur] : null;
      const events = recordTrace ? [] : null;

      // 1. Crate pushed into collapsed Crumble pit -> fills pit into permanent bridge!
      if (grid[bCur] === T.CRUMBLE && isCrumbleCollapsed(level, crumbleMask, bCur) && !isCrumbleFilled(level, filledMask, bCur)) {
        const ci = level.crumbleIndexMap[bCur];
        filledMask |= (1 << ci);
        consumedIntoPit = true;
        if (recordTrace) events.push({ type: 'bridge_fill', from: ni, tile: bCur });
      } else {
        // 2. Crate pushed onto Spring -> leaps 2 tiles forward over obstacle!
        if (grid[bCur] === T.SPRING) {
          const fromSp = bCur;
          bcx += dx * 2; bcy += dy * 2; bCur = bcy * w + bcx;
          if (recordTrace) {
            blockPath.push(bCur);
            events.push({ type: 'spring', from: fromSp, to: bCur, isBlock: true });
          }
          if (grid[bCur] === T.CRUMBLE && isCrumbleCollapsed(level, crumbleMask, bCur) && !isCrumbleFilled(level, filledMask, bCur)) {
            filledMask |= (1 << level.crumbleIndexMap[bCur]);
            consumedIntoPit = true;
            if (recordTrace) events.push({ type: 'bridge_fill', from: fromSp, tile: bCur });
          }
        }
        // 3. Crate pushed into Portal -> teleports!
        if (!consumedIntoPit && (grid[bCur] === T.PORTAL_A || grid[bCur] === T.PORTAL_B)) {
          const dest = level.portals[bCur];
          if (dest !== undefined) {
            if (recordTrace) events.push({ type: 'portal', from: bCur, to: dest, portalType: grid[bCur], isBlock: true });
            bCur = dest;
            bcx = bCur % w; bcy = (bCur - bcx) / w;
            if (recordTrace) blockPath.push(bCur);
          }
        }
        // 4. Crate slides on active Ice!
        if (!consumedIntoPit && isActiveIce(level, melted, bCur)) {
          const limit = w + h;
          for (let s = 0; s < limit; s++) {
            const sx = bcx + dx, sy = bcy + dy;
            if (sx < 0 || sx >= w || sy < 0 || sy >= h) break;
            const si = sy * w + sx;
            if (!canBlockLandOn(level, blocks, si, dir, blockSlot, phase, crumbleMask, filledMask, echo)) break;
            bcx = sx; bcy = sy; bCur = si;
            if (recordTrace) blockPath.push(bCur);
            if (grid[bCur] === T.CRUMBLE && isCrumbleCollapsed(level, crumbleMask, bCur) && !isCrumbleFilled(level, filledMask, bCur)) {
              filledMask |= (1 << level.crumbleIndexMap[bCur]);
              consumedIntoPit = true;
              if (recordTrace) events.push({ type: 'bridge_fill', from: ni, tile: bCur });
              break;
            }
            if (!isActiveIce(level, melted, bCur)) break;
          }
        }
      }

      if (leavingCrumbleIdx !== undefined && !keepCrumble) {
        crumbleMask |= (1 << leavingCrumbleIdx);
      }

      const prevPlates = allPlatesCovered(level, blocks, echo);
      const newBlocks = blocks.slice();
      if (consumedIntoPit) newBlocks.splice(blockSlot, 1);
      else {
        newBlocks[blockSlot] = bCur;
        if (newBlocks.length === 2 && newBlocks[0] > newBlocks[1]) {
          const tmp = newBlocks[0]; newBlocks[0] = newBlocks[1]; newBlocks[1] = tmp;
        }
      }
      const nowPlates = allPlatesCovered(level, newBlocks, echo);

      if (recordTrace) {
        if (!consumedIntoPit) events.unshift({ type: 'push', from: ni, to: bCur, path: blockPath });
        if (leavingCrumbleIdx !== undefined) events.push({ type: keepCrumble ? 'feather_save' : 'crumble', tile: state.p });
        if (!prevPlates && nowPlates && level.plates.length > 0) events.push({ type: 'plates_open', tile: bCur });
        else if (prevPlates && !nowPlates && level.plates.length > 0) events.push({ type: 'plates_close' });
        if (!consumedIntoPit && grid[bCur] === T.PLATE) events.push({ type: 'plate_seat', tile: bCur });
        if (grid[ni] === T.LANTERN) events.push({ type: 'lantern', tile: ni });
      }
      if (grid[ni] === T.RELIC && !relic) {
        relic = 1;
        if (recordTrace) events.push({ type: 'relic', tile: ni });
      }

      stepEchoTwin(ni, newBlocks, events);

      const nextState = { p: ni, keys, phase, parity: nextParity, crumbleMask, filledMask, torchMask, flame, melted, echo, relic, blocks: newBlocks };
      if (!recordTrace) return nextState;
      return { state: nextState, playerPath: [state.p, ni], events };
    }

    // Normal player move
    if (!canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, blocks, ni, dir, echo)) return null;

    if (leavingCrumbleIdx !== undefined && !keepCrumble) {
      crumbleMask |= (1 << leavingCrumbleIdx);
    }

    let cur = ni;
    let cx = nx;
    let cy = ny;
    const playerPath = recordTrace ? [state.p, cur] : null;
    const events = recordTrace ? [] : null;
    if (recordTrace && leavingCrumbleIdx !== undefined) events.push({ type: keepCrumble ? 'feather_save' : 'crumble', tile: state.p });
    let slid = false;
    let jumped = false;

    // Helper: execute ice slide OR Sacred Flame ice melt on active ice
    const doIceSlide = () => {
      if (!isActiveIce(level, melted, cur)) return;
      if (flame === 1) {
        // Sacred Flame melts this ice tile into permanent warm dry stone and stops immediately!
        flame = 0;
        melted = melted.concat([cur]).sort((a, b) => a - b);
        if (recordTrace) events.push({ type: 'melt_ice', tile: cur });
        return;
      }
      slid = true;
      const limit = w + h;
      for (let s = 0; s < limit; s++) {
        const sx = cx + dx;
        const sy = cy + dy;
        if (sx < 0 || sx >= w || sy < 0 || sy >= h) break;
        const si = sy * w + sx;
        if ((blocks.length > 0 && blocks.indexOf(si) !== -1) || echo === si) break;
        if (!canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, blocks, si, dir, echo)) break;
        cx = sx; cy = sy; cur = si;
        if (recordTrace) playerPath.push(cur);
        if (!isActiveIce(level, melted, cur)) break;
      }
      if (recordTrace) events.push({ type: 'ice', steps: playerPath.length - 1 });
    };

    doIceSlide();

    // Spring Jump Pad: leaps 2 tiles forward in dir, skipping 1 obstacle tile!
    if (grid[cur] === T.SPRING) {
      const lx = cx + dx * 2;
      const ly = cy + dy * 2;
      if (lx >= 0 && lx < w && ly >= 0 && ly < h) {
        const li = ly * w + lx;
        const blockedByEntity = (blocks.length > 0 && blocks.indexOf(li) !== -1) || echo === li;
        if (!blockedByEntity && canPlayerEnter(level, keys, phase, curParity, crumbleMask, filledMask, torchMask, blocks, li, dir, echo)) {
          const fromSpring = cur;
          cx = lx; cy = ly; cur = li;
          jumped = true;
          if (recordTrace) {
            playerPath.push(cur);
            events.push({ type: 'spring', from: fromSpring, to: cur });
          }
          doIceSlide();
        }
      }
    }

    // Landing tile trigger
    const landT = grid[cur];
    if (landT === T.KEY_0 && !(keys & 1)) {
      keys |= 1;
      if (recordTrace) events.push({ type: 'key', keyId: 0, tile: cur });
    } else if (landT === T.KEY_1 && !(keys & 2)) {
      keys |= 2;
      if (recordTrace) events.push({ type: 'key', keyId: 1, tile: cur });
    } else if (landT === T.KEY_2 && !(keys & 4)) {
      keys |= 4;
      if (recordTrace) events.push({ type: 'key', keyId: 2, tile: cur });
    } else if (landT === T.SWITCH) {
      phase ^= 1;
      if (recordTrace) events.push({ type: 'switch', phase, tile: cur });
    } else if (landT === T.TORCH) {
      const ti = level.torchIndexMap[cur];
      const wasUnlit = ti !== undefined && !(torchMask & (1 << ti));
      if (wasUnlit) {
        torchMask |= (1 << ti);
        if (level.hasFlameIce && melted.length < 2) flame = 1;
        if (recordTrace) {
          events.push({ type: 'torch', tile: cur, allLit: allTorchesLit(level, torchMask), ignitedFlame: flame === 1 });
        }
      } else if (level.hasFlameIce && flame === 0 && melted.length < 2) {
        flame = 1;
        if (recordTrace) events.push({ type: 'flame_charge', tile: cur });
      }
    } else if (landT === T.LANTERN) {
      if (recordTrace) events.push({ type: 'lantern', tile: cur });
    } else if (landT === T.RELIC && !relic) {
      relic = 1;
      if (recordTrace) events.push({ type: 'relic', tile: cur });
    } else if (landT === T.PORTAL_A || landT === T.PORTAL_B) {
      const dest = level.portals[cur];
      if (dest !== undefined && dest !== echo && blocks.indexOf(dest) === -1) {
        if (recordTrace) events.push({ type: 'portal', from: cur, to: dest, portalType: landT });
        cur = dest;
      }
    }

    // Advance Echo Twin synchronously (skip if player already reached EXIT)
    if (grid[cur] !== T.EXIT) {
      stepEchoTwin(cur, blocks, events);
    }

    if (recordTrace && grid[cur] === T.EXIT) {
      events.push({ type: 'win', tile: cur });
    }

    const nextState = { p: cur, keys, phase, parity: nextParity, crumbleMask, filledMask, torchMask, flame, melted, echo, relic, blocks };
    if (!recordTrace) return nextState;
    return { state: nextState, playerPath, events, slid, jumped };
  }

  // Unique state encoding: fast integer path for classic states, exact compact string for V9.0 extended states!
  function encodeState(state, N, includeRelic) {
    const flags =
      state.keys |
      (state.phase << 3) |
      (state.parity << 4) |
      (state.torchMask << 5) |
      (state.crumbleMask << 8);
    const b = state.blocks;
    const fm = state.filledMask || 0;
    const fl = state.flame || 0;
    const ml = state.melted && state.melted.length ? state.melted : null;
    const ec = state.echo !== undefined ? state.echo : -1;
    if (!includeRelic && fm === 0 && fl === 0 && !ml && ec < 0 && b.length <= 2) {
      if (b.length === 0) return state.p * 16384 + flags;
      if (b.length === 1) return (b[0] * N + state.p) * 16384 + flags;
      return ((b[1] * N + b[0]) * N + state.p) * 16384 + flags;
    }
    return `${state.p}|${flags}|${fm}|${fl}|${ec}|${includeRelic ? (state.relic || 0) : 0}|${b.join(',')}|${ml ? ml.join(',') : ''}`;
  }

  // Exact BFS Solver from any state (supports opts.requireRelic for optional Star Core verification!)
  function solveFrom(level, startState, maxStates, opts) {
    const cap = maxStates || 65000;
    const reqRelic = !!(opts && opts.requireRelic && level.relicTile >= 0);
    const N = level.w * level.h;
    const exitIdx = level.exit;
    if (exitIdx < 0 || startState.p < 0) {
      return { solvable: false, optimalSteps: -1, dirs: [], visitedCount: 0, exhausted: false };
    }
    if (startState.p === exitIdx && (!reqRelic || startState.relic === 1)) {
      return { solvable: true, optimalSteps: 0, dirs: [], visitedCount: 1, exhausted: false };
    }

    const visited = new Set([encodeState(startState, N, reqRelic)]);
    const queueStates = [startState];
    const parentIdx = [-1];
    const moveDir = [-1];
    const liveBlk = level.liveBlockTiles;
    let head = 0;

    while (head < queueStates.length) {
      const cur = queueStates[head];
      for (let d = 0; d < 4; d++) {
        const nxt = stepState(level, cur, d, false);
        if (!nxt) continue;
        if (liveBlk && nxt.blocks !== cur.blocks) {
          let dead = false;
          for (let bi = 0; bi < nxt.blocks.length; bi++) {
            if (!liveBlk[nxt.blocks[bi]]) { dead = true; break; }
          }
          if (dead) continue;
        }
        const key = encodeState(nxt, N, reqRelic);
        if (visited.has(key)) continue;
        visited.add(key);

        const idx = queueStates.length;
        queueStates.push(nxt);
        parentIdx.push(head);
        moveDir.push(d);

        if (nxt.p === exitIdx && (!reqRelic || nxt.relic === 1)) {
          const dirs = [];
          let trace = idx;
          while (trace > 0) {
            dirs.push(moveDir[trace]);
            trace = parentIdx[trace];
          }
          dirs.reverse();
          return { solvable: true, optimalSteps: dirs.length, dirs, visitedCount: visited.size, exhausted: false };
        }
        if (visited.size >= cap) {
          return { solvable: false, optimalSteps: -1, dirs: [], visitedCount: visited.size, exhausted: true };
        }
      }
      head++;
    }

    return { solvable: false, optimalSteps: -1, dirs: [], visitedCount: visited.size, exhausted: false };
  }

  function analyzeSolution(level, dirs) {
    let st = initialState(level);
    let keysCollected = 0;
    const doorsCrossed = new Set();
    let phaseFlips = 0, phaseACrossed = 0, phaseBCrossed = 0;
    let oneWaysUsed = 0;
    const portalsUsed = new Set();
    let iceSlides = 0, blockPushes = 0, plateGateCrossed = 0;
    let crumblesBroken = 0, springJumps = 0, parityCrossed = 0, torchesLit = 0, torchGateCrossed = 0;
    // True synergy detectors (V9.0 systemic interactions!)
    let icePhaseSynergy = 0, crumbleSpringSynergy = 0, blockIceSlides = 0;
    let bridgeFills = 0, iceMelts = 0, echoMoves = 0, conveyorFlippedUses = 0;
    const visitedTiles = new Set([st.p]);
    let revisitCount = 0;
    const w = level.w, h = level.h;

    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      const res = stepState(level, st, d, true);
      if (!res) break;
      for (let k = 1; k < res.playerPath.length; k++) {
        const t = level.grid[res.playerPath[k]];
        if (t === T.DOOR_0) doorsCrossed.add(0);
        else if (t === T.DOOR_1) doorsCrossed.add(1);
        else if (t === T.DOOR_2) doorsCrossed.add(2);
        else if (t === T.PHASE_A) phaseACrossed++;
        else if (t === T.PHASE_B) phaseBCrossed++;
        else if (t >= T.ONEWAY_U && t <= T.ONEWAY_L) {
          oneWaysUsed++;
          if (level.hasPhase && st.phase === 1) conveyorFlippedUses++;
        } else if (t === T.PLATE_GATE) plateGateCrossed++;
        else if (t === T.SOLAR_GATE || t === T.LUNAR_GATE) parityCrossed++;
        else if (t === T.TORCH_GATE) torchGateCrossed++;
      }
      if (res.slid) {
        const ex = res.state.p % w, ey = (res.state.p - ex) / w;
        const bx = ex + DX[d], by = ey + DY[d];
        if (bx >= 0 && bx < w && by >= 0 && by < h) {
          const bt = level.grid[by * w + bx];
          if ((bt === T.PHASE_A && st.phase === 0) || (bt === T.PHASE_B && st.phase === 1)) icePhaseSynergy++;
        }
        if (res.playerPath.some((idx) => level.grid[idx] === T.PHASE_A || level.grid[idx] === T.PHASE_B)) icePhaseSynergy++;
      }
      for (const ev of res.events) {
        if (ev.type === 'key') keysCollected++;
        else if (ev.type === 'switch') phaseFlips++;
        else if (ev.type === 'portal') portalsUsed.add(ev.portalType);
        else if (ev.type === 'ice') iceSlides++;
        else if (ev.type === 'push') {
          blockPushes++;
          if (ev.path && ev.path.length > 2) blockIceSlides++;
        } else if (ev.type === 'bridge_fill') { bridgeFills++; blockPushes++; }
        else if (ev.type === 'melt_ice') iceMelts++;
        else if (ev.type === 'echo_move') echoMoves++;
        else if (ev.type === 'crumble') crumblesBroken++;
        else if (ev.type === 'spring') {
          springJumps++;
          const midIdx = (ev.from + ev.to) >> 1;
          if (level.grid[midIdx] === T.CRUMBLE) crumbleSpringSynergy++;
        } else if (ev.type === 'torch') torchesLit++;
      }
      if (visitedTiles.has(res.state.p)) revisitCount++;
      visitedTiles.add(res.state.p);
      st = res.state;
    }

    return {
      keysCollected, doorsCrossedCount: doorsCrossed.size,
      phaseFlips, phaseACrossed, phaseBCrossed,
      oneWaysUsed, portalsUsedCount: portalsUsed.size,
      iceSlides, blockPushes, plateGateCrossed,
      crumblesBroken, springJumps, parityCrossed,
      torchesLit, torchGateCrossed, revisitCount,
      icePhaseSynergy, crumbleSpringSynergy, blockIceSlides,
      bridgeFills, iceMelts, echoMoves, conveyorFlippedUses
    };
  }

  function compassDirection(w, fromIdx, toIdx) {
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return '附近';
    const fx = fromIdx % w, fy = (fromIdx - fx) / w;
    const tx = toIdx % w, ty = (toIdx - tx) / w;
    const dx = tx - fx, dy = ty - fy;
    const ns = dy < -1 ? '上方' : dy > 1 ? '下方' : '';
    const ew = dx < -1 ? '左侧' : dx > 1 ? '右侧' : '';
    if (ns && ew) return `${ew[0]}${ns[0]}方`;
    if (ns) return ns;
    if (ew) return ew;
    return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? '右侧' : '左侧') : (dy > 0 ? '下方' : '上方');
  }

  // Stage-1 Tiered Hint: explains the next strategic intent without spoiling exact moves!
  function getHintIntent(level, startState, dirs) {
    if (!level || !startState || !dirs || !dirs.length) return null;
    let sim = startState;
    const w = level.w;
    const previewTiles = [];
    const previewDirs = dirs.slice(0, 3);
    let nextTile = -1;
    let intent = null;

    for (let i = 0; i < dirs.length; i++) {
      const res = stepState(level, sim, dirs[i], true);
      if (!res) break;
      if (i === 0) {
        nextTile = res.playerPath.length > 1 ? res.playerPath[1] : res.state.p;
      }
      if (i < 3) {
        for (let k = 1; k < res.playerPath.length; k++) {
          const ti = res.playerPath[k];
          if (previewTiles[previewTiles.length - 1] !== ti) previewTiles.push(ti);
        }
      }

      if (!intent) {
        for (const ev of res.events) {
          if (ev.type === 'bridge_fill') {
            const dirStr = compassDirection(w, startState.p, ev.tile);
            intent = { text: `推木箱填平${dirStr}坍塌的裂木桥，铺出新通路`, targetIdx: ev.tile };
            break;
          }
          if (ev.type === 'melt_ice') {
            const dirStr = compassDirection(w, startState.p, ev.tile);
            intent = { text: `借圣火附魔融化${dirStr}冰面并立定转折`, targetIdx: ev.tile };
            break;
          }
          if (ev.type === 'flame_charge') {
            const dirStr = compassDirection(w, startState.p, ev.tile);
            intent = { text: `先赴${dirStr}青铜火盆引火附魔，再踏冰融化`, targetIdx: ev.tile };
            break;
          }
          if (ev.type === 'key') {
            const kn = ['金钥匙', '青钥匙', '绯钥匙'][ev.keyId];
            const dirStr = compassDirection(w, startState.p, ev.tile);
            const byEcho = res.state.echo >= 0 && ev.tile === res.state.echo;
            intent = { text: byEcho ? `借影偶镜像同步，让影偶拾取${dirStr}${kn}` : `先向${dirStr}探索，寻得${kn}`, targetIdx: ev.tile };
            break;
          }
          if (ev.type === 'switch') {
            const dirStr = compassDirection(w, startState.p, ev.tile);
            const hasConv = level.mechanics && level.mechanics.includes('oneway');
            const byEcho = res.state.echo >= 0 && ev.tile === res.state.echo;
            intent = {
              text: byEcho
                ? `借影偶镜像同步，由影偶扳动${dirStr}拉杆开关`
                : (hasConv ? `扳动${dirStr}拉杆开关，切换铁栅并反转传送带` : `扳动${dirStr}拉杆开关，切换蓝橙铁栅`),
              targetIdx: ev.tile
            };
            break;
          }
          if (ev.type === 'torch') {
            const dirStr = compassDirection(w, startState.p, ev.tile);
            const byEcho = res.state.echo >= 0 && ev.tile === res.state.echo;
            intent = { text: byEcho ? `借影偶镜像同步，由影偶点燃${dirStr}青铜火盆` : `前往${dirStr}点燃未燃的青铜火盆`, targetIdx: ev.tile };
            break;
          }
          if (ev.type === 'plate_seat' || ev.type === 'plates_open') {
            const tIdx = ev.tile !== undefined ? ev.tile : res.state.p;
            const dirStr = compassDirection(w, startState.p, tIdx);
            const byEcho = res.state.echo >= 0 && tIdx === res.state.echo;
            intent = { text: byEcho ? `借影偶镜像同步，引导影偶踏上${dirStr}地秤` : `将木箱推向${dirStr}地秤以解开齿轮门`, targetIdx: tIdx };
            break;
          }
          if (ev.type === 'push') {
            const dirStr = compassDirection(w, startState.p, ev.from);
            intent = { text: `绕至${dirStr}木箱后方，推动并调整其位置`, targetIdx: ev.from };
            break;
          }
          if (ev.type === 'spring') {
            const dirStr = compassDirection(w, startState.p, ev.from);
            intent = { text: `踏上${dirStr}弹簧板凌空跃过障碍`, targetIdx: ev.from };
            break;
          }
          if (ev.type === 'portal') {
            const dirStr = compassDirection(w, startState.p, ev.from);
            intent = { text: `踏入${dirStr}拱形魔镜，穿梭至另一侧区域`, targetIdx: ev.from };
            break;
          }
          if (ev.type === 'ice' && level.hasParity) {
            const tIdx = res.playerPath[1] || res.state.p;
            const dirStr = compassDirection(w, startState.p, tIdx);
            intent = { text: `借${dirStr}冰面滑行调整日月奇偶节拍`, targetIdx: tIdx };
            break;
          }
        }
      }
      if (intent && i >= 2) break;
      sim = res.state;
    }

    if (!intent) {
      const dirStr = compassDirection(w, startState.p, level.exit);
      intent = { text: `通路已开，沿${dirStr}推进直抵拱形大门`, targetIdx: level.exit };
    }
    return {
      text: intent.text,
      targetIdx: intent.targetIdx,
      nextDir: dirs[0],
      nextTile,
      previewDirs,
      previewTiles,
      stepsLeft: dirs.length
    };
  }

  function computeHint(level, currentState, historyStates, budget) {
    if (!level || !currentState) return null;
    const maxNodes = budget || 95000;
    const curSol = solveFrom(level, currentState, maxNodes);
    if (curSol.solvable && curSol.dirs.length > 0) {
      return {
        status: 'solvable',
        dirs: curSol.dirs,
        stepsLeft: curSol.dirs.length,
        intent: getHintIntent(level, currentState, curSol.dirs)
      };
    }
    // Current state is dead-ended: locate nearest solvable rollback point in history!
    let rollbackSteps = -1;
    if (historyStates && historyStates.length > 0) {
      const n = historyStates.length;
      const probeLimit = Math.min(n, 24);
      for (let back = 1; back <= probeLimit; back++) {
        const snap = historyStates[n - back];
        const st = snap && snap.state ? snap.state : snap;
        if (!st) continue;
        const probe = solveFrom(level, st, 45000);
        if (probe.solvable) {
          rollbackSteps = back;
          break;
        }
      }
      if (rollbackSteps === -1 && n > probeLimit) {
        const initProbe = solveFrom(level, initialState(level), 55000);
        if (initProbe.solvable) rollbackSteps = n;
      }
    }
    return { status: 'deadend', rollbackSteps };
  }

  function computeStars(steps, parSteps) {
    if (!parSteps || parSteps <= 0) return 1;
    if (steps <= parSteps) return 3;
    if (steps <= Math.max(parSteps + 3, Math.ceil(parSteps * 1.35))) return 2;
    return 1;
  }

  function bfsDistances(grid, w, h, startIdx, blockedPredicate, portals, followSprings) {
    const dist = new Int32Array(w * h);
    dist.fill(-1);
    if (startIdx < 0 || (blockedPredicate && blockedPredicate(startIdx))) return dist;
    const q = [startIdx];
    dist[startIdx] = 0;
    let head = 0;
    while (head < q.length) {
      const cur = q[head++], cx = cur % w, cy = (cur - cx) / w, d0 = dist[cur];
      for (let dir = 0; dir < 4; dir++) {
        const nx = cx + DX[dir], ny = cy + DY[dir];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        let ni = ny * w + nx;
        if (grid[ni] === T.WALL || (blockedPredicate && blockedPredicate(ni))) continue;
        if (followSprings && grid[ni] === T.SPRING) {
          const lx = nx + DX[dir] * 2, ly = ny + DY[dir] * 2;
          if (lx >= 0 && lx < w && ly >= 0 && ly < h) {
            const li = ly * w + lx;
            if (grid[li] !== T.WALL && !(blockedPredicate && blockedPredicate(li))) {
              ni = li;
            }
          }
        }
        if (portals && portals[ni] !== undefined) ni = portals[ni];
        if (dist[ni] === -1) { dist[ni] = d0 + 1; q.push(ni); }
      }
    }
    return dist;
  }

  function carveBraidedMaze(w, h, rng, braidRate) {
    const grid = new Uint8Array(w * h);
    const cw = (w - 1) >> 1, ch = (h - 1) >> 1;
    const vis = new Uint8Array(cw * ch);
    const scx = randInt(rng, 0, cw - 1), scy = randInt(rng, 0, ch - 1);
    vis[scy * cw + scx] = 1;
    grid[(scy * 2 + 1) * w + (scx * 2 + 1)] = T.FLOOR;
    const active = [[scx, scy]];
    while (active.length > 0) {
      const pi = rng() < 0.72 ? active.length - 1 : Math.floor(rng() * active.length);
      const [cx, cy] = active[pi];
      const dirs = shuffle(rng, [0, 1, 2, 3]);
      let carved = false;
      for (let i = 0; i < 4; i++) {
        const d = dirs[i], ncx = cx + DX[d], ncy = cy + DY[d];
        if (ncx < 0 || ncx >= cw || ncy < 0 || ncy >= ch || vis[ncy * cw + ncx]) continue;
        vis[ncy * cw + ncx] = 1;
        const gx = cx * 2 + 1, gy = cy * 2 + 1;
        grid[(gy + DY[d]) * w + (gx + DX[d])] = T.FLOOR;
        grid[(ncy * 2 + 1) * w + (ncx * 2 + 1)] = T.FLOOR;
        active.push([ncx, ncy]); carved = true; break;
      }
      if (!carved) active.splice(pi, 1);
    }
    if (braidRate > 0) {
      const deadEnds = [], candidateWalls = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (grid[idx] === T.FLOOR && (x & 1) === 1 && (y & 1) === 1) {
            let deg = 0;
            for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] !== T.WALL) deg++;
            if (deg === 1) deadEnds.push(idx);
          } else if (grid[idx] === T.WALL && ((x & 1) !== (y & 1))) {
            const horiz = grid[y * w + (x - 1)] !== T.WALL && grid[y * w + (x + 1)] !== T.WALL;
            const vert = grid[(y - 1) * w + x] !== T.WALL && grid[(y + 1) * w + x] !== T.WALL;
            if (horiz || vert) candidateWalls.push(idx);
          }
        }
      }
      shuffle(rng, deadEnds);
      for (const idx of deadEnds) {
        if (rng() > braidRate) continue;
        const x = idx % w, y = (idx - x) / w, closed = [];
        for (let d = 0; d < 4; d++) {
          const wx = x + DX[d], wy = y + DY[d], tx = x + DX[d] * 2, ty = y + DY[d] * 2;
          if (tx > 0 && tx < w - 1 && ty > 0 && ty < h - 1 && grid[wy * w + wx] === T.WALL && grid[ty * w + tx] !== T.WALL) closed.push(wy * w + wx);
        }
        if (closed.length) grid[pick(rng, closed)] = T.FLOOR;
      }
      shuffle(rng, candidateWalls);
      const extra = Math.floor(candidateWalls.length * braidRate * 0.16);
      for (let i = 0; i < extra; i++) grid[candidateWalls[i]] = T.FLOOR;
    }
    return grid;
  }

  function carveIslands(w, h, rng, numIslands) {
    const grid = new Uint8Array(w * h);
    const regions = [];
    const evenSplitX = Math.max(2, Math.min(w - 3, ((w >> 1) & ~1)));
    const evenSplitY = Math.max(2, Math.min(h - 3, ((h >> 1) & ~1)));
    const boxes = numIslands === 2
      ? (rng() < 0.5 ? [[1, 1, evenSplitX - 1, h - 2], [evenSplitX + 1, 1, w - 2, h - 2]] : [[1, 1, w - 2, evenSplitY - 1], [1, evenSplitY + 1, w - 2, h - 2]])
      : [[1, 1, evenSplitX - 1, h - 2], [evenSplitX + 1, 1, w - 2, evenSplitY - 1], [evenSplitX + 1, evenSplitY + 1, w - 2, h - 2]];

    for (const [x0, y0, x1, y1] of boxes) {
      const oddCells = [];
      for (let y = y0; y <= y1; y++) if (y & 1) for (let x = x0; x <= x1; x++) if (x & 1) oddCells.push([x, y]);
      if (!oddCells.length) continue;
      const vis = new Set(), first = pick(rng, oddCells);
      vis.add(first[1] * w + first[0]);
      grid[first[1] * w + first[0]] = T.FLOOR;
      const active = [first];
      while (active.length) {
        const pi = rng() < 0.7 ? active.length - 1 : Math.floor(rng() * active.length);
        const [cx, cy] = active[pi];
        const dirs = shuffle(rng, [0, 1, 2, 3]);
        let carved = false;
        for (const d of dirs) {
          const nx = cx + DX[d] * 2, ny = cy + DY[d] * 2;
          if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
          const nk = ny * w + nx;
          if (vis.has(nk)) continue;
          vis.add(nk);
          grid[(cy + DY[d]) * w + (cx + DX[d])] = T.FLOOR;
          grid[nk] = T.FLOOR;
          active.push([nx, ny]); carved = true; break;
        }
        if (!carved) active.splice(pi, 1);
      }
      const cells = [];
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = y * w + x;
          if (grid[idx] === T.WALL && ((x & 1) !== (y & 1)) && rng() < 0.16) {
            const horiz = x - 1 >= x0 && x + 1 <= x1 && grid[y * w + x - 1] === T.FLOOR && grid[y * w + x + 1] === T.FLOOR;
            const vert = y - 1 >= y0 && y + 1 <= y1 && grid[(y - 1) * w + x] === T.FLOOR && grid[(y + 1) * w + x] === T.FLOOR;
            if (horiz || vert) grid[idx] = T.FLOOR;
          }
          if (grid[idx] === T.FLOOR) cells.push(idx);
        }
      }
      regions.push(cells);
    }
    return { grid, regions };
  }

  function findPassages(grid, w, h) {
    const passages = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (grid[idx] !== T.FLOOR) continue;
        const u = grid[(y - 1) * w + x] !== T.WALL, d = grid[(y + 1) * w + x] !== T.WALL;
        const l = grid[y * w + (x - 1)] !== T.WALL, r = grid[y * w + (x + 1)] !== T.WALL;
        if (u && d && !l && !r) passages.push({ idx, axis: 'v' });
        else if (l && r && !u && !d) passages.push({ idx, axis: 'h' });
      }
    }
    return passages;
  }

  function findCutCells(grid, w, h, startIdx, exitIdx, candidates, portals) {
    const cuts = [];
    for (const c of candidates) {
      if (c === startIdx || c === exitIdx) continue;
      if (bfsDistances(grid, w, h, startIdx, (idx) => idx === c, portals)[exitIdx] === -1) cuts.push(c);
    }
    return cuts;
  }

  function findFarthest(grid, w, h, startIdx, portals) {
    const dist = bfsDistances(grid, w, h, startIdx, null, portals);
    let best = startIdx, bestD = -1;
    for (let i = 0; i < dist.length; i++) if (dist[i] > bestD) { bestD = dist[i]; best = i; }
    return { idx: best, dist: bestD, distMap: dist };
  }

  function countFloorNeighbors(grid, w, idx) {
    const x = idx % w, y = (idx - x) / w;
    let c = 0;
    for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] !== T.WALL) c++;
    return c;
  }

  // Handcrafted 12-Floor Prologue ("十二重序章" — compact, pure Aha! moments for default SANCTUM tower!)
  const PROLOGUE_CHAR_MAP = {
    '#': T.WALL, '.': T.FLOOR, 'S': T.START, 'E': T.EXIT,
    '1': T.KEY_0, '2': T.KEY_1, '3': T.KEY_2,
    'a': T.DOOR_0, 'b': T.DOOR_1, 'c': T.DOOR_2,
    'W': T.SWITCH, 'A': T.PHASE_A, 'B': T.PHASE_B,
    '^': T.ONEWAY_U, '>': T.ONEWAY_R, 'v': T.ONEWAY_D, '<': T.ONEWAY_L,
    'P': T.PORTAL_A, 'Q': T.PORTAL_B, 'I': T.ICE,
    'O': T.PLATE, 'G': T.PLATE_GATE, 'C': T.CRUMBLE, 'J': T.SPRING,
    'U': T.SOLAR_GATE, 'M': T.LUNAR_GATE, 'T': T.TORCH, 'F': T.TORCH_GATE, 'L': T.LANTERN,
    '@': T.ECHO_START, '*': T.RELIC
  };

  const HANDCRAFTED_PROLOGUE = {
    1: [
      '#######',
      '#S..aE#',
      '#.#.###',
      '#...#.#',
      '###.#.#',
      '#1....#',
      '#######'
    ],
    2: [
      '#######',
      '#S.B.W#',
      '#####.#',
      '#...#.#',
      '#.E.A.#',
      '#...###',
      '#######'
    ],
    3: [
      '#######',
      '#S..>.#',
      '###.#.#',
      '#E#.#1#',
      '#a#.#.#',
      '#...<.#',
      '#######'
    ],
    4: [
      '#######',
      '#S.C..#',
      '#C###C#',
      '#..#1.#',
      '##C#.##',
      '#Ea..*#',
      '#######'
    ],
    5: [
      '#########',
      '#S..B..1#',
      '###.###.#',
      '#W..a...#',
      '#####A###',
      '#E.b....#',
      '#####.###',
      '#...2...#',
      '#########'
    ],
    6: [
      '#########',
      '#S..#..P#',
      '#.#.#.#.#',
      '#P..#1.Q#',
      '#########',
      '#Q..a..E#',
      '#.###.###',
      '#...#...#',
      '#########'
    ],
    7: [
      '#########',
      '#S..#..1#',
      '#.#.#.#.#',
      '#..J#...#',
      '#####J###',
      '#E.a#####',
      '###.....#',
      '#*.L....#',
      '#########'
    ],
    8: [
      '#########',
      '#S.IIIII#',
      '####IIII#',
      '#1.II#II#',
      '##IIIIII#',
      '###IIII##',
      '###IIIII#',
      '#Ea.IIII#',
      '#########'
    ],
    9: [
      '#########',
      '#T..#..T#',
      '#.#.#.#.#',
      '#..L....#',
      '###.#.###',
      '#S..#F.E#',
      '#.#.#####',
      '#..T...*#',
      '#########'
    ],
    10: [
      '#########',
      '#...#####',
      '#.S.UM.E#',
      '#.#.#####',
      '#.#II#..#',
      '#.#..#L.#',
      '#.#..#..#',
      '#.......#',
      '#########'
    ],
    11: [
      '#########',
      '#...#O#E#',
      '#.#...#G#',
      '#.S.X.#.#',
      '#.#...#.#',
      '#...L...#',
      '#.#####.#',
      '#......*#',
      '#########'
    ],
    12: [
      '#########',
      '#S.B.J#1#',
      '#####.#W#',
      '#P..#...#',
      '###.###P#',
      '#2.AIIII#',
      '#######I#',
      '#EbaB.WI#',
      '#########'
    ]
  };

  // V10.0 Expanded 16-Vault Signature Sanctum Pack ("十六座手工圣殿秘室" — scheduled every 3 floors: F15, F18, F21, ..., F60, rotated/mirrored F63+!)
  const HANDCRAFTED_VAULTS = [
    {
      archetype: 'vault_echo',
      title: '圣殿秘室 · 影偶同心',
      subtitle: '微发现 · 借墙错步引影偶压板点火',
      rows: [
        '#########',
        '#...#T.*#',
        '#.#.###.#',
        '#S..#..@#',
        '###.#.#.#',
        '#...#...#',
        '#F##.#.##',
        '#.GE#..O#',
        '#########'
      ]
    },
    {
      archetype: 'vault_bridge',
      title: '圣殿秘室 · 以箱架桥',
      subtitle: '微发现 · 踏断裂桥取钥，推箱填渊搭桥',
      rows: [
        '#########',
        '#...##1*#',
        '#S...C.O#',
        '#.XX.#..#',
        '#...<<<.#',
        '#.#######',
        '#...G.aE#',
        '#...#####',
        '#########'
      ]
    },
    {
      archetype: 'vault_conveyor_flip',
      title: '圣殿秘室 · 逆流翻相',
      subtitle: '微发现 · 拉杆翻转铁栅并反转全场传送带',
      rows: [
        '#########',
        '#S.B.>>1#',
        '#####.#.#',
        '#..A..#W#',
        '#.#.#####',
        '#.#.....#',
        '#.#.###.#',
        '#Ea....*#',
        '#########'
      ]
    },
    {
      archetype: 'vault_flame_ice',
      title: '圣殿秘室 · 圣火融冰',
      subtitle: '微发现 · 借青铜圣火附魔融冰造出停驻点',
      rows: [
        '#########',
        '#T.S....#',
        '#.#######',
        '#IIIII.1#',
        '#III#I#*#',
        '#IIIII..#',
        '###I#####',
        '#EaI#####',
        '#########'
      ]
    },
    {
      archetype: 'vault_portal_crate',
      title: '圣殿秘室 · 镜箱奇渡',
      subtitle: '推木箱入魔镜跨岛，借弹簧凌空落秤',
      rows: [
        '#########',
        '#S.*#..Q#',
        '#.X.#.P.#',
        '#..P#.J.#',
        '#...#.###',
        '#Q..#GO##',
        '#####E###',
        '#.......#',
        '#########'
      ]
    },
    {
      archetype: 'vault_spring_crate',
      title: '圣殿秘室 · 弹簧飞箱',
      subtitle: '推木箱踏弹簧飞越石墙，精准落入封印地秤',
      rows: [
        '#########',
        '#S...####',
        '#.#X.####',
        '#...J#O##',
        '#.#.#####',
        '#..1#..*#',
        '###.#.#.#',
        '#...G.aE#',
        '#########'
      ]
    },
    {
      archetype: 'vault_ice_stopper',
      title: '圣殿秘室 · 冰箱借停',
      subtitle: '推木箱滑冰借位作挡板取钥，再推箱落秤破门',
      rows: [
        '#########',
        '#S..#1#*#',
        '#.#.#.#.#',
        '#OIIIII.#',
        '###I##I.#',
        '#.IIIII.#',
        '###..X..#',
        '#EaG....#',
        '#########'
      ]
    },
    {
      archetype: 'vault_echo_ice',
      title: '圣殿秘室 · 影镜冰阵',
      subtitle: '影偶与冰池共舞，借影停冰并压住地秤',
      rows: [
        '#########',
        '#S.III.@#',
        '##.III.##',
        '#1.III.W#',
        '##.#I#.##',
        '#A..I..O#',
        '###.#.###',
        '#EaG#..*#',
        '#########'
      ]
    },
    {
      archetype: 'vault_parity_ice',
      title: '圣殿秘室 · 日冰调拍',
      subtitle: '借单步滑冰翻转日月奇偶步频，穿越双轮石门',
      rows: [
        '#########',
        '#S..U..1#',
        '###.###.#',
        '#...#...#',
        '#.IIII#M#',
        '#.#...#.#',
        '#*#.C.a.#',
        '###...#E#',
        '#########'
      ]
    },
    {
      archetype: 'vault_phase_ice_crate',
      title: '圣殿秘室 · 双相冰匣',
      subtitle: '开蓝栅送木箱入冰窖，复归橙栅开启归途',
      rows: [
        '#########',
        '#S..W..*#',
        '#....#..#',
        '#.X.AII.#',
        '###.#II.#',
        '#E#.#II.#',
        '#G#B#..O#',
        '#...#####',
        '#########'
      ]
    },
    {
      archetype: 'vault_flame_bridge',
      title: '圣殿秘室 · 火桥双渡',
      subtitle: '渡裂桥引圣火融冰腾位，推箱填渊架桥返程',
      rows: [
        '#########',
        '#S..#..T#',
        '#.#.#X..#',
        '#...C.II#',
        '#.#.#.#.#',
        '#...#..1#',
        '###.#.#*#',
        '#Ea.#...#',
        '#########'
      ]
    },
    {
      archetype: 'vault_conveyor_crate',
      title: '圣殿秘室 · 逆带运箱',
      subtitle: '顺流取杆反转传送带，逆流推箱跨廊压秤',
      rows: [
        '#########',
        '#S..#...#',
        '#.#.#.X.#',
        '#O..>>..#',
        '###.###.#',
        '###.#..W#',
        '#EG.#.#*#',
        '###.#...#',
        '#########'
      ]
    },
    {
      archetype: 'vault_double_portal',
      title: '圣殿秘室 · 双镜回环',
      subtitle: '紫绿双镜串联三座孤岛，拉杆越壁回环破锁',
      rows: [
        '#########',
        '#S.B.W#P#',
        '#####.#A#',
        '#Ea.#P#Q#',
        '#####.#.#',
        '#..J..#*#',
        '#.#.###.#',
        '#Q..1...#',
        '#########'
      ]
    },
    {
      archetype: 'vault_echo_flame',
      title: '圣殿秘室 · 影偶借火',
      subtitle: '借异形隔墙微调影偶步位，遥点火盆并取回金钥',
      rows: [
        '#########',
        '#S..#..T#',
        '#.#.#.#.#',
        '#...#..@#',
        '#.#.#.###',
        '#...#1..#',
        '#F#####.#',
        '#aE.#*..#',
        '#########'
      ]
    },
    {
      archetype: 'vault_double_crate_bridge',
      title: '圣殿秘室 · 双箱叠桥',
      subtitle: '主动踏断裂桥，以一箱填渊架桥、二箱过桥落秤',
      rows: [
        '#########',
        '#S...#.*#',
        '#..X.#.##',
        '#...C..O#',
        '#..X.#..#',
        '#...##.G#',
        '#######E#',
        '#########',
        '#########'
      ]
    },
    {
      archetype: 'vault_grand_finale',
      title: '圣殿终章 · 万象归一',
      subtitle: '影偶、圣火融冰与逆流翻相合鸣的十一格终极圣殿',
      rows: [
        '###########',
        '#S..#.#T.*#',
        '#.#.#.#.#.#',
        '#..>>W#..@#',
        '#.#.###.#.#',
        '#T.II1#O..#',
        '#.#II.###.#',
        '#A#########',
        '#..G.F.a.E#',
        '###########',
        '###########'
      ]
    }
  ];

  function isVaultFloor(floor) {
    return floor >= 15 && floor % 3 === 0;
  }

  function getVaultDef(floor) {
    if (!isVaultFloor(floor)) return null;
    return HANDCRAFTED_VAULTS[Math.floor((floor - 15) / 3) % HANDCRAFTED_VAULTS.length];
  }

  // V10.0 Curated 16 Handcrafted 4x4 Micro-Puzzle Room Modules for Modular Dungeon Stitching!
  const PUZZLE_MODULES = [
    { id: 'm_pillar_ring',  tags: ['base'],            rows: ['....', '.#K.', '..#.', '....'] },
    { id: 'm_gallery_z',    tags: ['base'],            rows: ['...K', '.##.', '....', 'L..#'] },
    { id: 'm_courtyard',    tags: ['base'],            rows: ['....', '#..#', '.K..', '....'] },
    { id: 'm_crumble_loop', tags: ['crumble'],         rows: ['.C..', '.#K.', 'C.#.', '....'] },
    { id: 'm_crumble_hook', tags: ['crumble'],         rows: ['..C.', '.##.', '.K.C', '....'] },
    { id: 'm_spring_vault', tags: ['spring'],          rows: ['...K', '.##.', '.J..', '....'] },
    { id: 'm_spring_cross', tags: ['spring'],          rows: ['.K..', '###.', '.J..', '....'] },
    { id: 'm_ice_rink',     tags: ['ice'],             rows: ['.II.', '.IK#', 'III.', '....'] },
    { id: 'm_ice_pinball',  tags: ['ice'],             rows: ['...#', 'III.', '.IIK', '.#..'] },
    { id: 'm_flame_ice',    tags: ['torch', 'ice'],    rows: ['T..#', '.II.', '.IK.', '....'] },
    { id: 'm_conv_loop',    tags: ['oneway'],          rows: ['.>>.', '^#K.', '.#v.', '..<.'] },
    { id: 'm_phase_split',  tags: ['phase'],           rows: ['.AW.', '.##.', '.BK.', '....'] },
    { id: 'm_phase_conv',   tags: ['phase', 'oneway'], rows: ['..>W', '.##.', '.A.K', '....'] },
    { id: 'm_crate_plate',  tags: ['blocks'],          rows: ['....', '.X..', '..#O', '....'] },
    { id: 'm_crate_bridge', tags: ['blocks', 'crumble'], rows: ['....', '.XC.', '..#.', '..K.'] },
    { id: 'm_parity_ice',   tags: ['parity', 'ice'],   rows: ['.U..', 'III.', '.#M.', '..K.'] }
  ];

  function transformVaultRows(rows, rot, mirrorX) {
    const h = rows.length, w = rows[0].length;
    const convRot = { '^': '>', '>': 'v', 'v': '<', '<': '^' };
    const convMir = { '>': '<', '<': '>', '^': '^', 'v': 'v' };
    let cur = rows.map((r) => r.split(''));
    for (let s = 0; s < (rot & 3); s++) {
      const next = [];
      for (let y = 0; y < w; y++) {
        const line = [];
        for (let x = 0; x < h; x++) {
          const ch = cur[h - 1 - x][y];
          line.push(convRot[ch] || ch);
        }
        next.push(line);
      }
      cur = next;
    }
    if (mirrorX) {
      cur = cur.map((r) => r.slice().reverse().map((ch) => convMir[ch] || ch));
    }
    return cur.map((r) => r.join(''));
  }

  function buildHandcraftedMeta(rows) {
    const h = rows.length, w = rows[0].length;
    const grid = new Uint8Array(w * h);
    const initBlocks = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        const idx = y * w + x;
        if (ch === 'X') { grid[idx] = T.FLOOR; initBlocks.push(idx); }
        else if (ch === 'Y') { grid[idx] = T.ICE; initBlocks.push(idx); }
        else grid[idx] = PROLOGUE_CHAR_MAP[ch] !== undefined ? PROLOGUE_CHAR_MAP[ch] : T.WALL;
      }
    }
    return buildLevelMeta({ w, h, grid, initBlocks, baseDist: 6 });
  }

  // Carefully paced 6-Tier Floor Curriculum with crisp player-facing copy
  function getFloorPlan(floor) {
    const tier = getDifficultyTier(floor);
    const intro = {
      1: {
        w: 7, h: 7, archetype: 'keys', title: '初见金钥', subtitle: '寻得金色秘钥，开启圣殿封印',
        tip: '提灯已点亮。向微光处探路，拾取金色秘钥即可解锁前方金门；点击或悬停任意格子可查看说明。',
        cfg: { keys: 1 }
      },
      2: {
        w: 7, h: 7, archetype: 'phase', title: '双相之门', subtitle: '踩下相位开关，切换蓝橙门开合',
        tip: '橙门初始敞开，蓝门初始闭合。先穿过橙门，再踩下角落的相位开关，即可打开蓝门通往出口。',
        cfg: { phase: true }
      },
      3: {
        w: 7, h: 7, archetype: 'oneway', title: '顺流石廊', subtitle: '只能顺蓝色箭纹前行，不可逆行',
        tip: '单向石道只允许顺箭头进入。顺上路寻得秘钥后，借下路折返解锁出口。',
        cfg: { keys: 1, oneway: true }
      },
      4: {
        w: 7, h: 7, archetype: 'crumble', title: '薄脆古桥', subtitle: '裂纹地砖离开即碎，慎选去路',
        tip: '每块裂纹地砖仅能经过一次。先规划好取钥与归途，别把自己的退路提前踩断。',
        cfg: { keys: 1, crumble: 4 }
      },
      5: {
        w: 9, h: 9, archetype: 'novice_exam', title: '序章考核 · 双锁相鸣', subtitle: '两把秘钥与双相之门交错联动',
        tip: '通过本层即可进入二阶破境。卡壳时按 H 可先听取方向思路，再按一次才显示具体路线。',
        cfg: { keys: 2, phase: true }
      },
      6: {
        w: 9, h: 9, archetype: 'portals', title: '镜界孤岛', subtitle: '踏入同字母阵纹，瞬间跨越断崖',
        tip: '三座孤岛彼此隔绝，成对的紫晶阵 A 与翠玉阵 B 会将你瞬间送往对岸。',
        cfg: { keys: 1, portals: true }
      },
      7: {
        w: 9, h: 9, archetype: 'spring', title: '凌空越壁', subtitle: '借弹跳符文凌空飞跃两格',
        tip: '踏上青色弹跳符文，你会顺着行进方向直接跃过前方一格石墙或深渊。',
        cfg: { keys: 1, spring: true, lantern: 1 }
      },
      8: {
        w: 9, h: 9, archetype: 'ice', title: '寒冰折影', subtitle: '冰面一滑到底，巧借岩柱停驻',
        tip: '踏上寒冰后会笔直滑行直至碰壁或离冰。善用冰池中的石柱转向，依次前往秘钥与出口。',
        cfg: { keys: 1, ice: true, lantern: 1 }
      },
      9: {
        w: 9, h: 9, archetype: 'torch', title: '圣火驱雾', subtitle: '点燃全部圣火盆，驱散旧雾破封印',
        tip: '走过圣火盆即可永久照亮大片区域；当三座圣火悉数燃起，圣火封印门便会敞开。',
        cfg: { torches: 3 }
      },
      10: {
        w: 9, h: 9, archetype: 'parity', title: '日月同频', subtitle: '偶步开日门，奇步开月门',
        tip: '每走一步，日门与月门交替开合。直走若总差一拍，不妨借旁侧两格寒冰滑道错开一步节拍。',
        cfg: { parity: true, lantern: 1 }
      },
      11: {
        w: 9, h: 9, archetype: 'blocks', title: '符文石印', subtitle: '推石压住圆形压板，解除石印门',
        tip: '绕至符文石块后方，将其推上圆形压板即可开启石印门。若不慎推入死角，可一键退回安全步。',
        cfg: { blocks: 1, lantern: 1 }
      },
      12: {
        w: 9, h: 9, archetype: 'adept_exam', title: '破境考核 · 冰相跃迁', subtitle: '弹跳、相位、传送与滑冰四重协奏',
        tip: '序章终试。完成本层后，第 13 层起将正式步入由当前世界种子构筑的无尽深塔。',
        cfg: { keys: 1, phase: true, spring: true, portals: true }
      }
    };

    if (intro[floor]) {
      return Object.assign({}, intro[floor], { tier });
    }

    // V10.0 Handcrafted Signature Vault metadata every 3 floors from F15+ (16 distinct Vaults!)
    if (isVaultFloor(floor)) {
      const vDef = getVaultDef(floor);
      const vw = vDef.rows[0].length, vh = vDef.rows.length;
      return { w: vw, h: vh, archetype: vDef.archetype, title: vDef.title, subtitle: vDef.subtitle, tip: '', tier, isVault: true, cfg: {} };
    }

    // Tier III · 三阶联动 (Floors 13-22): Compact 11x11 high-synergy pairs!
    if (floor <= 22) {
      const sz = 11;
      const combos = [
        { archetype: 'ice_phase', title: '冰相共振', subtitle: '以闭合相位门借力停冰，再翻转一滑到底', cfg: { keys: 1, phase: true, ice: true, lantern: 1 } },
        { archetype: 'crumble_spring', title: '断桥飞跃', subtitle: '裂纹碎裂之后，借弹跳符文凌空越壑', cfg: { keys: 1, crumble: 5, spring: true, lantern: 1 } },
        { archetype: 'torch_oneway', title: '巡火古廊', subtitle: '顺单向石道环游迷宫，依次点亮圣火', cfg: { torches: 2, oneway: true, keys: 1 } },
        { archetype: 'portal_parity', title: '星月断层', subtitle: '跨岛跃迁改变节拍，踏准日月之门', cfg: { portals: true, parity: true, keys: 1 } },
        { archetype: 'block_ice', title: '冰上推石', subtitle: '借寒冰滑道将符文石块精准送入压板', cfg: { blocks: 1, ice: true, lantern: 1 } },
        { archetype: 'lock_crumble', title: '薄冰锁链', subtitle: '在易碎古道与双色秘钥之间谋定退路', cfg: { keys: 2, crumble: 4, phase: true, lantern: 1 } }
      ];
      const item = combos[(floor - 13) % combos.length];
      return Object.assign({ w: sz, h: sz, tip: '', tier }, item);
    }

    // Tier IV · 四阶织阵 (Floors 23-35): 11x11 -> 13x13 crisp 3-mechanic synthesis
    if (floor <= 35) {
      const sz = floor < 29 ? 11 : 13;
      const combos = [
        { archetype: 'exp_rift', title: '深渊裂隙', subtitle: '孤岛传送、双色秘钥与相位门交织', cfg: { keys: 2, phase: true, portals: true, oneway: true } },
        { archetype: 'exp_flame', title: '圣火冰殿', subtitle: '在极寒滑道与相位变换间点燃三座圣火', cfg: { torches: 3, ice: true, phase: true } },
        { archetype: 'exp_leap', title: '虚空跃阵', subtitle: '裂纹深渊、弹跳越墙与日月节拍共振', cfg: { crumble: 4, spring: true, parity: true, lantern: 1 } },
        { archetype: 'exp_vault', title: '石印迷廊', subtitle: '符文石块、相位门与秘钥锁链齐鸣', cfg: { blocks: 1, keys: 1, phase: true, lantern: 1 } },
        { archetype: 'exp_chain', title: '三重封印', subtitle: '三色秘钥锁链、单向石道与裂纹古桥', cfg: { keys: 3, oneway: true, crumble: 4, lantern: 1 } }
      ];
      const item = combos[(floor - 23) % combos.length];
      return Object.assign({ w: sz, h: sz, tip: '', tier }, item);
    }

    // Tier V & VI · 五阶秘殿 / 六阶无尽 (Floors 36+): 13x13 -> 15x15 (never 17x17 so tiles stay crisp on mobile!)
    const sz = floor >= 48 ? 15 : 13;
    if (floor % 5 === 0) {
      const trials = [
        { archetype: 'grand_astral', title: '秘殿试炼 · 星月裂隙', subtitle: '孤岛跃迁、日月节拍、双色秘钥与相位门', cfg: { keys: 2, phase: true, portals: true, parity: true } },
        { archetype: 'grand_glacier', title: '秘殿试炼 · 极寒圣火', subtitle: '三座圣火、冰面滑道、弹跳越墙与相位门', cfg: { torches: 3, ice: true, phase: true, spring: true } },
        { archetype: 'grand_monolith', wOverride: 13, title: '秘殿试炼 · 双石密室', subtitle: '双符文石块、压板封印与相位机关', cfg: { blocks: 2, phase: true, lantern: 2 } }
      ];
      const ch = trials[Math.floor((floor / 5) % trials.length)];
      const tw = ch.wOverride || sz;
      return Object.assign({ w: tw, h: tw, tip: '', tier }, ch);
    }

    const masterCycle = [
      { archetype: 'm_leap_torch', title: '烬火飞渡', subtitle: '弹跳越墙、裂纹古桥与圣火封印', cfg: { torches: 3, crumble: 4, spring: true, oneway: true } },
      { archetype: 'm_ice_parity', title: '冰月律动', subtitle: '借冰面调准日月节拍，破开双色锁链', cfg: { keys: 2, ice: true, parity: true, phase: true, lantern: 1 } },
      { archetype: 'm_portal_crumble', title: '碎境折跃', subtitle: '孤岛传送、易碎地砖与相位矩阵', cfg: { keys: 2, portals: true, crumble: 4, phase: true } },
      { archetype: 'm_stone_ice', wOverride: 13, title: '冰原巨石', subtitle: '借寒冰与相位机关挪移石块压板', cfg: { blocks: 1, ice: true, phase: true, lantern: 1 } },
      { archetype: 'm_labyrinth', title: '三重奇点', subtitle: '三色秘钥、弹跳符文与相位交错', cfg: { keys: 3, spring: true, oneway: true, phase: true, lantern: 1 } }
    ];
    const item = masterCycle[(floor - 36) % masterCycle.length];
    const mw = item.wOverride || sz;
    return Object.assign({ w: mw, h: mw, tip: '', tier }, item);
  }

  // Daily Sanctum: 3 deterministic global puzzles per calendar date (YYYY-MM-DD)
  function getDailyPlans(dateStr) {
    const rng = createRng(`DAILY::SANCTUM::${dateStr}`);
    const stage1Pool = [
      { title: '朝露 · 钥影', subtitle: '今日初阶试炼 · 轻雾寻钥与双相之门', cfg: { keys: 1, phase: true, lantern: 1 } },
      { title: '朝露 · 越壁', subtitle: '今日初阶试炼 · 凌空弹跳与单向石道', cfg: { keys: 1, spring: true, oneway: true } },
      { title: '朝露 · 镜洲', subtitle: '今日初阶试炼 · 孤岛传送与裂纹古桥', cfg: { keys: 1, portals: true, crumble: 4 } }
    ];
    const stage2Pool = [
      { title: '星辉 · 冰相', subtitle: '今日精研试炼 · 寒冰滑道与双相联动', cfg: { keys: 1, phase: true, ice: true, lantern: 1 } },
      { title: '星辉 · 断桥', subtitle: '今日精研试炼 · 裂纹古桥与弹跳飞跃', cfg: { keys: 1, crumble: 4, spring: true, lantern: 1 } },
      { title: '星辉 · 巡火', subtitle: '今日精研试炼 · 圣火驱雾与单向通道', cfg: { torches: 2, oneway: true, keys: 1 } },
      { title: '星辉 · 日月', subtitle: '今日精研试炼 · 镜面传送与日月节拍', cfg: { portals: true, parity: true, keys: 1 } }
    ];
    const stage3Pool = [
      { title: '深渊 · 极寒圣火', subtitle: '今日宗师试炼 · 三座圣火与冰面相阵', cfg: { torches: 3, ice: true, phase: true } },
      { title: '深渊 · 石印迷廊', subtitle: '今日宗师试炼 · 符文石块与冰相机关', cfg: { blocks: 1, ice: true, phase: true, lantern: 1 } },
      { title: '深渊 · 星月裂隙', subtitle: '今日宗师试炼 · 双钥孤岛与日月节拍', cfg: { keys: 2, portals: true, parity: true, phase: true } }
    ];
    const s1 = pick(rng, stage1Pool);
    const s2 = pick(rng, stage2Pool);
    const s3 = pick(rng, stage3Pool);
    return [
      { slot: 0, label: '初阶', w: 9,  h: 9,  seed: `DAILY-${dateStr}-1`, tier: DIFFICULTY_TIERS[1], ...s1 },
      { slot: 1, label: '精研', w: 11, h: 11, seed: `DAILY-${dateStr}-2`, tier: DIFFICULTY_TIERS[2], ...s2 },
      { slot: 2, label: '宗师', w: 13, h: 13, seed: `DAILY-${dateStr}-3`, tier: DIFFICULTY_TIERS[4], ...s3 }
    ];
  }

  // V10.0 Modular 4-Chamber Puzzle-Room Stitching Generator (Spelunky/Zelda-style handcrafted quadrant synthesis!)
  function buildModularCandidate(w, h, cfg, rng) {
    if (w < 11 || h < 11 || w !== h) return null;
    const mid = w >> 1;
    const grid = new Uint8Array(w * h); // All WALL initially
    const initBlocks = [];
    const portals = {};

    const numKeys = cfg.keys || 0;
    const hasPhase = !!cfg.phase;
    const hasOneWay = !!cfg.oneway;
    const numCrumble = cfg.crumble || 0;
    const hasSpring = !!cfg.spring;
    const hasIce = !!cfg.ice;
    const hasParity = !!cfg.parity;
    const hasPortals = !!cfg.portals;
    const numBlocks = cfg.blocks || 0;
    const numTorches = cfg.torches || 0;
    const numLanterns = cfg.lantern || 0;
    const hasEcho = !!cfg.echo;

    // Define 4 quadrants (NW=0, NE=1, SE=2, SW=3) with 4x4 module anchor flush against central cross-wall
    const wings = [
      { id: 0, x0: 1, y0: 1, x1: mid - 1, y1: mid - 1, mx: mid - 4, my: mid - 4 },
      { id: 1, x0: mid + 1, y0: 1, x1: w - 2, y1: mid - 1, mx: mid + 1, my: mid - 4 },
      { id: 2, x0: mid + 1, y0: mid + 1, x1: w - 2, y1: h - 2, mx: mid + 1, my: mid + 1 },
      { id: 3, x0: 1, y0: mid + 1, x1: mid - 1, y1: h - 2, mx: mid - 4, my: mid + 1 }
    ];

    // Pick traversal order around the 4 wings (8 topological patterns)
    const startQ = randInt(rng, 0, 3);
    const stepDir = rng() < 0.5 ? 1 : 3;
    const order = [0, 1, 2, 3].map((k) => (startQ + k * stepDir) & 3);
    const wStart = order[0], wMid1 = order[1], wMid2 = order[2], wExit = order[3];

    // Filter compatible micro-modules by enabled mechanics
    const enabledTags = new Set(['base']);
    if (numCrumble > 0) enabledTags.add('crumble');
    if (hasSpring) enabledTags.add('spring');
    if (hasIce) enabledTags.add('ice');
    if (hasOneWay) enabledTags.add('oneway');
    if (hasPhase) enabledTags.add('phase');
    if (numBlocks > 0) enabledTags.add('blocks');
    if (numTorches > 0) enabledTags.add('torch');
    if (hasParity) enabledTags.add('parity');

    const eligibleMods = PUZZLE_MODULES.filter((m) => m.tags.every((tg) => enabledTags.has(tg)));
    const specMods = eligibleMods.filter((m) => !m.tags.includes('base'));
    const baseMods = eligibleMods.filter((m) => m.tags.includes('base'));

    // Track caps for limited resources across stitched modules
    let crumbleUsed = 0, torchUsed = 0, switchUsed = 0, plateUsed = 0;
    const kSlots = [[], [], [], []];
    const lSlots = [[], [], [], []];
    const wingFloors = [[], [], [], []];

    // Stamp 1 handcrafted 4x4 module per wing + outer gallery braiding on 13x13 / 15x15
    for (let wi = 0; wi < 4; wi++) {
      const wing = wings[wi];
      // On 13x13/15x15, carve clean outer ring around the 4x4 module with staggered pillars
      if (wing.x1 - wing.x0 >= 4) {
        for (let y = wing.y0; y <= wing.y1; y++) {
          for (let x = wing.x0; x <= wing.x1; x++) {
            const inMod = x >= wing.mx && x < wing.mx + 4 && y >= wing.my && y < wing.my + 4;
            if (!inMod) {
              const isPillar = ((x + y) & 1) === 0 && rng() < 0.28;
              grid[y * w + x] = isPillar ? T.WALL : T.FLOOR;
            }
          }
        }
      }

      // Pick module: prioritize block room once when numBlocks > 0, else varied specialized rooms!
      let mod = null;
      if (numBlocks > 0 && plateUsed === 0 && wi === wMid1) {
        const blkMods = specMods.filter((m) => m.tags.includes('blocks'));
        if (blkMods.length) mod = pick(rng, blkMods);
      }
      if (!mod && specMods.length && (wi !== wStart || rng() < 0.65)) {
        const nonBlk = specMods.filter((m) => !m.tags.includes('blocks') || initBlocks.length < numBlocks);
        if (nonBlk.length) mod = pick(rng, nonBlk);
      }
      if (!mod) mod = pick(rng, baseMods);

      const rot = randInt(rng, 0, 3);
      const mir = rng() < 0.5;
      const rows = transformVaultRows(mod.rows, rot, mir);

      for (let ly = 0; ly < 4; ly++) {
        for (let lx = 0; lx < 4; lx++) {
          const gx = wing.mx + lx, gy = wing.my + ly, idx = gy * w + gx;
          const ch = rows[ly][lx];
          if (ch === 'K') { grid[idx] = T.FLOOR; kSlots[wi].push(idx); }
          else if (ch === 'L') { grid[idx] = T.FLOOR; lSlots[wi].push(idx); }
          else if (ch === 'X') {
            grid[idx] = T.FLOOR;
            if (initBlocks.length < numBlocks) initBlocks.push(idx);
          } else if (ch === 'O') {
            if (numBlocks > 0 && plateUsed < Math.max(1, numBlocks)) { grid[idx] = T.PLATE; plateUsed++; }
            else grid[idx] = T.FLOOR;
          } else if (ch === 'C') {
            if (numCrumble > 0 && crumbleUsed < Math.min(6, numCrumble)) { grid[idx] = T.CRUMBLE; crumbleUsed++; }
            else grid[idx] = T.FLOOR;
          } else if (ch === 'T') {
            if (numTorches > 0 && torchUsed < Math.min(3, numTorches)) { grid[idx] = T.TORCH; torchUsed++; }
            else grid[idx] = T.FLOOR;
          } else if (ch === 'W') {
            if (hasPhase) { grid[idx] = T.SWITCH; switchUsed++; }
            else grid[idx] = T.FLOOR;
          } else {
            grid[idx] = PROLOGUE_CHAR_MAP[ch] !== undefined ? PROLOGUE_CHAR_MAP[ch] : T.WALL;
          }
        }
      }

      for (let y = wing.y0; y <= wing.y1; y++) {
        for (let x = wing.x0; x <= wing.x1; x++) {
          const idx = y * w + x;
          if (grid[idx] === T.FLOOR && !initBlocks.includes(idx)) wingFloors[wi].push(idx);
        }
      }
      if (wingFloors[wi].length < 3) return null;
    }

    // Helper: pick an unused objective slot or open floor inside a wing
    const usedSpecial = new Set(initBlocks);
    const takeSlot = (wi) => {
      for (const s of kSlots[wi]) if (!usedSpecial.has(s) && grid[s] === T.FLOOR) { usedSpecial.add(s); return s; }
      for (const s of lSlots[wi]) if (!usedSpecial.has(s) && grid[s] === T.FLOOR) { usedSpecial.add(s); return s; }
      const cands = wingFloors[wi].filter((c) => !usedSpecial.has(c) && grid[c] === T.FLOOR);
      if (!cands.length) return -1;
      const c = pick(rng, cands);
      usedSpecial.add(c);
      return c;
    };

    // Helper: carve a cross-wall gateway between two adjacent quadrants (returns gateway tile idx)
    const carveCrossGate = (qa, qb, gateTile) => {
      const a = wings[qa], b = wings[qb];
      const horiz = (a.y0 === b.y0); // separated vertically by midX
      const candidates = [];
      if (horiz) {
        const yMin = a.y0, yMax = a.y1;
        const leftX = mid - 1, rightX = mid + 1;
        for (let y = yMin; y <= yMax; y++) {
          const gIdx = y * w + mid, lIdx = y * w + leftX, rIdx = y * w + rightX;
          const bothOpen = grid[lIdx] !== T.WALL && grid[rIdx] !== T.WALL && !initBlocks.includes(lIdx) && !initBlocks.includes(rIdx);
          candidates.push({ gIdx, lIdx, rIdx, bothOpen });
        }
      } else {
        const xMin = a.x0, xMax = a.x1;
        const upY = mid - 1, downY = mid + 1;
        for (let x = xMin; x <= xMax; x++) {
          const gIdx = mid * w + x, lIdx = upY * w + x, rIdx = downY * w + x;
          const bothOpen = grid[lIdx] !== T.WALL && grid[rIdx] !== T.WALL && !initBlocks.includes(lIdx) && !initBlocks.includes(rIdx);
          candidates.push({ gIdx, lIdx, rIdx, bothOpen });
        }
      }
      const openOnes = candidates.filter((c) => c.bothOpen);
      const chosen = openOnes.length ? pick(rng, openOnes) : pick(rng, candidates);
      if (grid[chosen.lIdx] === T.WALL) grid[chosen.lIdx] = T.FLOOR;
      if (grid[chosen.rIdx] === T.WALL) grid[chosen.rIdx] = T.FLOOR;
      grid[chosen.gIdx] = gateTile;
      return chosen.gIdx;
    };

    // Determine direction tile from qa -> qb for one-way gateways
    const dirTileBetween = (qa, qb) => {
      const a = wings[qa], b = wings[qb];
      if (a.y0 === b.y0) return a.x0 < b.x0 ? T.ONEWAY_R : T.ONEWAY_L;
      return a.y0 < b.y0 ? T.ONEWAY_D : T.ONEWAY_U;
    };

    // Place START in wStart & EXIT in wExit
    const startIdx = takeSlot(wStart);
    const exitIdx = takeSlot(wExit);
    if (startIdx < 0 || exitIdx < 0) return null;
    grid[startIdx] = T.START;
    grid[exitIdx] = T.EXIT;

    // Choose Hub-and-Branch Zelda Backtracking topology (70%) vs 4-Wing Spine Loop (30%)!
    // In Hub-Branch: wStart connects to wSide (adjacent) AND wMain (other adjacent, LOCKED!), forcing true backtracking!
    const useZeldaHub = rng() < 0.72;
    const wAdjA = (wStart + 1) & 3;
    const wAdjB = (wStart + 3) & 3;
    const wDiag = (wStart + 2) & 3;

    if (useZeldaHub) {
      // Reassign roles: wStart (Hub), wSide = wAdjA (Branch 1 puzzle room!), wMain = wAdjB (Locked Branch 2!), wFin = wDiag (Exit Sanctum!)
      const wSide = rng() < 0.5 ? wAdjA : wAdjB;
      const wMain = wSide === wAdjA ? wAdjB : wAdjA;
      const wFin = wDiag;
      // Relocate EXIT to wFin (diagonal from START for maximum spatial drama!)
      grid[exitIdx] = T.FLOOR;
      const finExit = takeSlot(wFin);
      if (finExit < 0) return null;
      grid[finExit] = T.EXIT;

      // Ensure Switch in wSide (branch 1) when hasPhase
      if (hasPhase && switchUsed === 0) {
        const sw = takeSlot(wSide);
        if (sw >= 0) { grid[sw] = T.SWITCH; switchUsed++; }
      }
      // Put Key 0 deep in wSide (forces full visit + backtrack through wStart!)
      const keyDoors = [];
      if (numKeys >= 1) {
        const k0 = takeSlot(wSide);
        if (k0 >= 0) { grid[k0] = T.KEY_0; keyDoors.push(T.DOOR_0); }
      }
      if (numKeys >= 2) {
        const k1 = takeSlot(wMain);
        if (k1 >= 0) { grid[k1] = T.KEY_1; keyDoors.push(T.DOOR_1); }
      }
      if (numKeys >= 3) {
        const k2 = takeSlot(wFin);
        if (k2 >= 0) { grid[k2] = T.KEY_2; keyDoors.push(T.DOOR_2); }
      }
      // Spread Torches across wSide & wMain (and wStart if 3 torches)
      if (numTorches > 0) {
        const tWings = [wSide, wMain, wStart];
        let ti = 0;
        while (torchUsed < Math.min(3, numTorches) && ti < 6) {
          const ts = takeSlot(tWings[ti % tWings.length]);
          ti++;
          if (ts >= 0) { grid[ts] = T.TORCH; torchUsed++; }
        }
      }
      // Ensure Crate + Plate in wSide or wMain when numBlocks > 0
      if (numBlocks > 0 && initBlocks.length === 0) {
        const bWing = wings[wSide];
        const inner = [];
        for (let y = bWing.y0 + 1; y <= bWing.y1 - 1; y++) {
          for (let x = bWing.x0 + 1; x <= bWing.x1 - 1; x++) {
            const i = y * w + x;
            if (grid[i] === T.FLOOR && !usedSpecial.has(i)) inner.push(i);
          }
        }
        if (inner.length) { const bi = pick(rng, inner); initBlocks.push(bi); usedSpecial.add(bi); }
      }
      if (numBlocks > 0 && plateUsed === 0 && initBlocks.length > 0) {
        const ps = takeSlot(wSide);
        if (ps >= 0) { grid[ps] = T.PLATE; plateUsed++; }
      }

      // Gateway 1 (wStart <-> wSide): Open / Solar / Phase B (enter branch 1 to earn first tool!)
      let gSide = T.FLOOR;
      if (hasParity) gSide = T.SOLAR_GATE;
      else if (hasPhase && rng() < 0.65) gSide = T.PHASE_B;
      carveCrossGate(wStart, wSide, gSide);

      // Gateway 2 (wStart -> wMain): LOCKED by Key 0 or Phase A or Portal (visible from Start!)
      if (hasPortals) {
        const p1 = takeSlot(wSide), p2 = takeSlot(wMain);
        if (p1 >= 0 && p2 >= 0) {
          grid[p1] = T.PORTAL_A; grid[p2] = T.PORTAL_A;
          portals[p1] = p2; portals[p2] = p1;
        } else {
          carveCrossGate(wStart, wMain, keyDoors[0] || (hasPhase ? T.PHASE_A : T.FLOOR));
        }
      } else {
        let gMain = T.FLOOR;
        if (keyDoors.length >= 1) gMain = keyDoors[0];
        else if (hasPhase) gMain = T.PHASE_A;
        else if (plateUsed > 0 && initBlocks.length > 0) gMain = T.PLATE_GATE;
        else if (hasParity) gMain = T.LUNAR_GATE;
        carveCrossGate(wStart, wMain, gMain);
      }

      // Gateway 3 (wMain -> wFin): Capstone Lock guarding Exit Wing!
      let gFin = T.FLOOR;
      if (torchUsed > 0) gFin = T.TORCH_GATE;
      else if (plateUsed > 0 && initBlocks.length > 0) gFin = T.PLATE_GATE;
      else if (keyDoors.length >= 2) gFin = keyDoors[1];
      else if (hasPhase) gFin = T.PHASE_A;
      else if (hasParity) gFin = T.LUNAR_GATE;
      else if (keyDoors.length === 1 && hasPortals) gFin = keyDoors[0];
      carveCrossGate(wMain, wFin, gFin);

      // Optional locked secondary gate for 3-key layouts
      if (keyDoors.length >= 3) {
        carveCrossGate(wSide, wFin, keyDoors[2]);
      }

      if (hasEcho) {
        const mirrorWing = wStart === 0 ? 1 : wStart === 1 ? 0 : wStart === 2 ? 3 : 2;
        const es = takeSlot(mirrorWing);
        if (es >= 0) grid[es] = T.ECHO_START;
      }
      for (let l = 0; l < Math.min(2, numLanterns); l++) {
        const ls = takeSlot(l === 0 ? wSide : wMain);
        if (ls >= 0) grid[ls] = T.LANTERN;
      }

      const baseDist = bfsDistances(grid, w, h, startIdx, null, portals, hasSpring)[finExit];
      const meta = buildLevelMeta({ w, h, grid, initBlocks, baseDist: Math.max(1, baseDist) });
      meta.isModular = true;
      return meta;
    }

    // Ensure Phase Switch exists if hasPhase (4-Wing Spine Mode)
    if (hasPhase && switchUsed === 0) {
      const sw = takeSlot(rng() < 0.5 ? wStart : wMid1);
      if (sw >= 0) { grid[sw] = T.SWITCH; switchUsed++; }
    }

    // Ensure Keys exist across earlier wings
    const keyDoors = [];
    if (numKeys >= 1) {
      const k0 = takeSlot(rng() < 0.65 ? wStart : wMid1);
      if (k0 >= 0) { grid[k0] = T.KEY_0; keyDoors.push(T.DOOR_0); }
    }
    if (numKeys >= 2) {
      const k1 = takeSlot(wMid1);
      if (k1 >= 0) { grid[k1] = T.KEY_1; keyDoors.push(T.DOOR_1); }
    }
    if (numKeys >= 3) {
      const k2 = takeSlot(wMid2);
      if (k2 >= 0) { grid[k2] = T.KEY_2; keyDoors.push(T.DOOR_2); }
    }

    // Ensure Torches up to numTorches across wStart/wMid1/wMid2
    if (numTorches > 0) {
      const tWings = [wStart, wMid1, wMid2];
      let ti = 0;
      while (torchUsed < Math.min(3, numTorches) && ti < 6) {
        const ts = takeSlot(tWings[ti % tWings.length]);
        ti++;
        if (ts >= 0) { grid[ts] = T.TORCH; torchUsed++; }
      }
    }

    // Ensure Crate + Plate if numBlocks > 0 and module didn't place one
    if (numBlocks > 0 && initBlocks.length === 0) {
      const bWing = wings[wMid1];
      const inner = [];
      for (let y = bWing.y0 + 1; y <= bWing.y1 - 1; y++) {
        for (let x = bWing.x0 + 1; x <= bWing.x1 - 1; x++) {
          const i = y * w + x;
          if (grid[i] === T.FLOOR && !usedSpecial.has(i)) inner.push(i);
        }
      }
      if (inner.length) { const bi = pick(rng, inner); initBlocks.push(bi); usedSpecial.add(bi); }
    }
    if (numBlocks > 0 && plateUsed === 0 && initBlocks.length > 0) {
      const ps = takeSlot(wMid1);
      if (ps >= 0) { grid[ps] = T.PLATE; plateUsed++; }
    }

    // Carve the 3 Spine Gateways with escalating locks + optional Portal isolation + optional return shortcut!
    // Gate 1: wStart -> wMid1
    let g1Type = T.FLOOR;
    if (hasParity) g1Type = T.SOLAR_GATE;
    else if (hasPhase && rng() < 0.6) g1Type = T.PHASE_B;
    else if (hasOneWay && rng() < 0.5) g1Type = dirTileBetween(wStart, wMid1);
    else if (numCrumble > 0 && crumbleUsed < 6 && rng() < 0.5) { g1Type = T.CRUMBLE; crumbleUsed++; }
    carveCrossGate(wStart, wMid1, g1Type);

    // Gate 2: wMid1 -> wMid2 (or Portals isolate wMid2!)
    if (hasPortals) {
      const p1 = takeSlot(wMid1), p2 = takeSlot(wMid2);
      if (p1 >= 0 && p2 >= 0) {
        grid[p1] = T.PORTAL_A; grid[p2] = T.PORTAL_A;
        portals[p1] = p2; portals[p2] = p1;
      } else {
        carveCrossGate(wMid1, wMid2, keyDoors[0] || T.FLOOR);
      }
    } else {
      let g2Type = T.FLOOR;
      if (keyDoors.length >= 1) g2Type = keyDoors[0];
      else if (hasPhase) g2Type = T.PHASE_A;
      else if (hasParity) g2Type = T.LUNAR_GATE;
      else if (numCrumble > 0 && crumbleUsed < 6) { g2Type = T.CRUMBLE; crumbleUsed++; }
      carveCrossGate(wMid1, wMid2, g2Type);
    }

    // Gate 3: wMid2 -> wExit (Capstone Gate!)
    let g3Type = T.FLOOR;
    if (plateUsed > 0 && initBlocks.length > 0) g3Type = T.PLATE_GATE;
    else if (torchUsed > 0) g3Type = T.TORCH_GATE;
    else if (keyDoors.length >= 2) g3Type = keyDoors[1];
    else if (keyDoors.length === 1 && hasPortals) g3Type = keyDoors[0];
    else if (hasPhase) g3Type = T.PHASE_A;
    else if (hasParity) g3Type = T.LUNAR_GATE;
    carveCrossGate(wMid2, wExit, g3Type);

    // Optional Loop-Back Shortcut (wExit <-> wStart or wMid2 <-> wStart via Portal B / Phase / OneWay) for figure-8 flow!
    if (hasPortals && rng() < 0.65) {
      const q1 = takeSlot(wStart), q2 = takeSlot(wMid2);
      if (q1 >= 0 && q2 >= 0) { grid[q1] = T.PORTAL_B; grid[q2] = T.PORTAL_B; portals[q1] = q2; portals[q2] = q1; }
    } else if ((keyDoors.length >= 3 || hasPhase || hasOneWay) && rng() < 0.65) {
      const loopGate = keyDoors.length >= 3 ? keyDoors[2] : (hasPhase ? T.PHASE_A : dirTileBetween(wExit, wStart));
      carveCrossGate(wExit, wStart, loopGate);
    }

    // Optional Echo Twin in horizontally mirrored wing opposite Start
    if (hasEcho) {
      const mirrorWing = wStart === 0 ? 1 : wStart === 1 ? 0 : wStart === 2 ? 3 : 2;
      const es = takeSlot(mirrorWing);
      if (es >= 0) grid[es] = T.ECHO_START;
    }

    // Place Lanterns for crisp fog rhythm
    for (let l = 0; l < Math.min(2, numLanterns); l++) {
      const ls = takeSlot(l === 0 ? wMid1 : wMid2);
      if (ls >= 0) grid[ls] = T.LANTERN;
    }

    const baseDist = bfsDistances(grid, w, h, startIdx, null, portals, hasSpring)[exitIdx];
    const meta = buildLevelMeta({ w, h, grid, initBlocks, baseDist: Math.max(1, baseDist) });
    meta.isModular = true;
    return meta;
  }

  // Constructive candidate puzzle builder supporting all 10 mechanics + Lanterns
  function buildCandidate(w, h, cfg, rng) {
    let grid;
    let islands = null;
    let startIdx = -1;
    let exitIdx = -1;
    let initBlocks = [];
    const portals = {};

    const hasPortals = !!cfg.portals;
    const hasIce = !!cfg.ice;
    const numBlocks = cfg.blocks || 0;
    const numKeys = cfg.keys || 0;
    const hasPhase = !!cfg.phase;
    const hasOneWay = !!cfg.oneway;
    const numCrumble = cfg.crumble || 0;
    const hasSpring = !!cfg.spring;
    const hasParity = !!cfg.parity;
    const numTorches = cfg.torches || 0;
    const numLanterns = cfg.lantern || 0;
    const hasEcho = !!cfg.echo;

    // 1. Base layout
    if (hasPortals && !hasIce && numBlocks === 0 && w >= 9) {
      const numIsl = (w >= 11 && rng() < 0.6) ? 3 : 2;
      const res = carveIslands(w, h, rng, numIsl);
      grid = res.grid;
      islands = res.regions.filter((r) => r.length >= 4);
      if (islands.length < 2) { grid = carveBraidedMaze(w, h, rng, 0.28); islands = null; }
    } else {
      const braid = (hasPhase || hasOneWay || numCrumble > 0 || hasParity) ? 0.34 : 0.24;
      grid = carveBraidedMaze(w, h, rng, braid);
    }

    // 2. Carve special chambers for Ice or Rune Blocks
    let iceChamber = null;
    let blockChamber = null;

    if (hasIce && w >= 9) {
      const rw = w >= 13 ? (rng() < 0.5 ? 5 : 7) : 5;
      const rh = h >= 13 ? (rng() < 0.5 ? 5 : 3) : 5;
      const rx = 1 + (randInt(rng, 0, Math.max(0, ((w - rw - 2) >> 1))) * 2);
      const ry = 1 + (randInt(rng, 0, Math.max(0, ((h - rh - 2) >> 1))) * 2);
      const x1 = Math.min(w - 2, rx + rw - 1), y1 = Math.min(h - 2, ry + rh - 1);
      for (let y = ry; y <= y1; y++) for (let x = rx; x <= x1; x++) grid[y * w + x] = T.ICE;
      const inner = [];
      for (let y = ry + 1; y <= y1 - 1; y++) for (let x = rx + 1; x <= x1 - 1; x++) inner.push(y * w + x);
      shuffle(rng, inner);
      const sc = Math.min(inner.length, randInt(rng, 2, Math.max(2, Math.floor((rw * rh) / 7))));
      for (let i = 0; i < sc; i++) {
        grid[inner[i]] = (hasPhase && i === 0) ? (rng() < 0.5 ? T.PHASE_A : T.PHASE_B) : T.WALL;
      }
      iceChamber = { x0: rx, y0: ry, x1, y1 };
    }

    if (numBlocks > 0 && w >= 9) {
      const rw = 5, rh = w >= 13 ? 5 : 3;
      let rx = 1 + (randInt(rng, 0, Math.max(0, ((w - rw - 2) >> 1))) * 2);
      let ry = 1 + (randInt(rng, 0, Math.max(0, ((h - rh - 2) >> 1))) * 2);
      if (iceChamber) {
        rx = iceChamber.x0 > (w >> 1) ? 1 : Math.max(1, w - rw - 1);
        ry = iceChamber.y0 > (h >> 1) ? 1 : Math.max(1, h - rh - 1);
        if (!(rx & 1)) rx = Math.max(1, rx - 1);
        if (!(ry & 1)) ry = Math.max(1, ry - 1);
      }
      const x1 = Math.min(w - 2, rx + rw - 1), y1 = Math.min(h - 2, ry + rh - 1);
      for (let y = ry; y <= y1; y++) {
        for (let x = rx; x <= x1; x++) {
          grid[y * w + x] = (hasIce && rng() < 0.25 && x > rx && x < x1 && y > ry && y < y1) ? T.ICE : T.FLOOR;
        }
      }
      if ((x1 - rx) >= 4 && (y1 - ry) >= 4 && rng() < 0.7) grid[(ry + 2) * w + (rx + 2)] = T.WALL;
      blockChamber = { x0: rx, y0: ry, x1, y1 };
    }

    // 3. Connect islands with Portals OR pick Start/Exit
    if (islands) {
      const r0 = islands[0], r1 = islands[1];
      startIdx = pick(rng, r0);
      const r0c = r0.filter((c) => c !== startIdx);
      const pA1 = pick(rng, r0c);
      // If parity enabled, ensure Portal A pair connects opposite checkerboard colors to break parity!
      const pA1Col = ((pA1 % w) + ((pA1 - (pA1 % w)) / w)) & 1;
      const r1Parity = hasParity ? r1.filter((c) => ((((c % w) + ((c - (c % w)) / w)) & 1) !== pA1Col)) : r1;
      const pA2 = pick(rng, r1Parity.length ? r1Parity : r1);
      grid[pA1] = T.PORTAL_A; grid[pA2] = T.PORTAL_A; portals[pA1] = pA2; portals[pA2] = pA1;

      if (islands.length >= 3) {
        const r2 = islands[2];
        const r1Avail = r1.filter((c) => c !== pA2);
        const pB1 = pick(rng, r1Avail.length ? r1Avail : r0.filter((c) => c !== startIdx && c !== pA1));
        const pB2 = pick(rng, r2);
        grid[pB1] = T.PORTAL_B; grid[pB2] = T.PORTAL_B; portals[pB1] = pB2; portals[pB2] = pB1;
        exitIdx = pick(rng, r2.filter((c) => c !== pB2));
      } else {
        if (rng() < 0.45 && r0.length >= 7) {
          const far0 = findFarthest(grid, w, h, startIdx, null);
          exitIdx = far0.idx !== pA1 ? far0.idx : pick(rng, r1.filter((c) => c !== pA2));
        } else {
          const far1 = findFarthest(grid, w, h, pA2, null);
          exitIdx = far1.idx !== pA2 ? far1.idx : pick(rng, r1.filter((c) => c !== pA2));
        }
        if (r0.length >= 6 && r1.length >= 6 && rng() < 0.45) {
          const c0 = r0.filter((c) => c !== startIdx && c !== exitIdx && c !== pA1);
          const c1 = r1.filter((c) => c !== exitIdx && c !== pA2);
          if (c0.length && c1.length) {
            const pB1 = pick(rng, c0), pB2 = pick(rng, c1);
            grid[pB1] = T.PORTAL_B; grid[pB2] = T.PORTAL_B; portals[pB1] = pB2; portals[pB2] = pB1;
          }
        }
      }
    } else {
      const floorCells = [];
      for (let i = 0; i < grid.length; i++) if (grid[i] === T.FLOOR) floorCells.push(i);
      if (floorCells.length < 6) return null;
      const seedStart = pick(rng, floorCells);
      const far1 = findFarthest(grid, w, h, seedStart, portals);
      startIdx = grid[far1.idx] === T.FLOOR ? far1.idx : seedStart;
      const far2 = findFarthest(grid, w, h, startIdx, portals);
      let bestExit = -1, bestD = -1;
      for (const c of floorCells) {
        if (c === startIdx) continue;
        let bonus = 0;
        if (blockChamber) {
          const x = c % w, y = (c - x) / w;
          if (!(x >= blockChamber.x0 && x <= blockChamber.x1 && y >= blockChamber.y0 && y <= blockChamber.y1)) bonus += 6;
        }
        if (far2.distMap[c] >= 0 && far2.distMap[c] + bonus > bestD) { bestD = far2.distMap[c] + bonus; bestExit = c; }
      }
      if (bestExit < 0) return null;
      exitIdx = bestExit;

      if (hasPortals) {
        const distS = bfsDistances(grid, w, h, startIdx, null, null);
        const midFloor = floorCells.filter((c) => c !== startIdx && c !== exitIdx && distS[c] >= 3);
        shuffle(rng, midFloor);
        if (midFloor.length >= 2) {
          const p1 = midFloor[0];
          const p1Col = ((p1 % w) + ((p1 - (p1 % w)) / w)) & 1;
          let p2 = midFloor[1];
          for (let i = 1; i < midFloor.length; i++) {
            const c = midFloor[i];
            const x1 = p1 % w, y1 = (p1 - x1) / w, x2 = c % w, y2 = (c - x2) / w;
            const parityOk = !hasParity || (((x2 + y2) & 1) !== p1Col);
            if (Math.abs(x1 - x2) + Math.abs(y1 - y2) >= 5 && parityOk) { p2 = c; break; }
          }
          grid[p1] = T.PORTAL_A; grid[p2] = T.PORTAL_A; portals[p1] = p2; portals[p2] = p1;
        }
      }
    }

    if (startIdx < 0 || exitIdx < 0 || startIdx === exitIdx) return null;
    grid[startIdx] = T.START;
    grid[exitIdx] = T.EXIT;

    const inBlockChamber = (idx) => {
      if (!blockChamber) return false;
      const x = idx % w, y = (idx - x) / w;
      return x >= blockChamber.x0 && x <= blockChamber.x1 && y >= blockChamber.y0 && y <= blockChamber.y1;
    };

    // 4. Rune Blocks + Pressure Plates + Plate Gate
    if (numBlocks > 0 && blockChamber) {
      const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c));
      const cuts = findCutCells(grid, w, h, startIdx, exitIdx, passages, portals);
      const gateTiles = [];
      if (cuts.length) {
        const dExit = bfsDistances(grid, w, h, exitIdx, null, portals);
        cuts.sort((a, b) => (dExit[a] >= 0 ? dExit[a] : 999) - (dExit[b] >= 0 ? dExit[b] : 999));
        for (const c of cuts) {
          const dPre = bfsDistances(grid, w, h, startIdx, (idx) => idx === c, portals);
          if (dPre[(blockChamber.y0 + 1) * w + (blockChamber.x0 + 1)] >= 0) { gateTiles.push(c); break; }
        }
      }
      // Guarantee non-bypassable exit seal: if braided loops left no single cut, seal ALL walkable neighbors of Exit!
      if (gateTiles.length === 0) {
        const ex = exitIdx % w, ey = (exitIdx - ex) / w;
        const exitNbs = [];
        for (let d = 0; d < 4; d++) {
          const ni = (ey + DY[d]) * w + (ex + DX[d]);
          if (grid[ni] === T.FLOOR && !inBlockChamber(ni)) exitNbs.push(ni);
        }
        if (exitNbs.length > 0 && exitNbs.length <= 3) {
          for (const nb of exitNbs) gateTiles.push(nb);
        } else if (passages.length) {
          gateTiles.push(pick(rng, passages));
        }
      }
      if (gateTiles.length > 0) {
        for (const gt of gateTiles) grid[gt] = T.PLATE_GATE;
        const pushableStarts = [], plateCands = [];
        for (let y = blockChamber.y0; y <= blockChamber.y1; y++) {
          for (let x = blockChamber.x0; x <= blockChamber.x1; x++) {
            const idx = y * w + x;
            if (grid[idx] !== T.FLOOR) continue;
            let adjGate = false;
            for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] === T.PLATE_GATE) adjGate = true;
            if (!adjGate) plateCands.push(idx);
            const u = grid[(y - 1) * w + x] === T.FLOOR || grid[(y - 1) * w + x] === T.ICE;
            const d = grid[(y + 1) * w + x] === T.FLOOR || grid[(y + 1) * w + x] === T.ICE;
            const l = grid[y * w + (x - 1)] === T.FLOOR || grid[y * w + (x - 1)] === T.ICE;
            const r = grid[y * w + (x + 1)] === T.FLOOR || grid[y * w + (x + 1)] === T.ICE;
            if ((u && d && l && r) || (((u && d) || (l && r)) && x > blockChamber.x0 && x < blockChamber.x1)) pushableStarts.push(idx);
          }
        }
        shuffle(rng, pushableStarts); shuffle(rng, plateCands);
        const actual = Math.min(numBlocks, pushableStarts.length, Math.floor(plateCands.length / 2));
        if (actual >= 1) {
          for (let b = 0; b < actual; b++) initBlocks.push(pushableStarts[b]);
          let placed = 0;
          for (const pPos of plateCands) {
            if (placed >= actual) break;
            if (initBlocks.includes(pPos)) continue;
            const px = pPos % w, py = (pPos - px) / w;
            if (initBlocks.every((bp) => Math.abs(px - (bp % w)) + Math.abs(py - ((bp - (bp % w)) / w)) >= 2)) {
              grid[pPos] = T.PLATE; placed++;
            }
          }
          for (const pPos of plateCands) {
            if (placed >= actual) break;
            if (!initBlocks.includes(pPos) && grid[pPos] === T.FLOOR) { grid[pPos] = T.PLATE; placed++; }
          }
          if (placed !== actual) { initBlocks = []; for (const gt of gateTiles) grid[gt] = T.FLOOR; for (let i = 0; i < grid.length; i++) if (grid[i] === T.PLATE) grid[i] = T.FLOOR; }
        } else {
          for (const gt of gateTiles) grid[gt] = T.FLOOR;
        }
      }
    }

    // 5. Sacred Braziers (TORCH + TORCH_GATE)
    if (numTorches > 0) {
      const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c));
      const cuts = findCutCells(grid, w, h, startIdx, exitIdx, passages, portals);
      const tgTiles = [];
      if (cuts.length) {
        const dExit = bfsDistances(grid, w, h, exitIdx, null, portals);
        cuts.sort((a, b) => (dExit[a] >= 0 ? dExit[a] : 999) - (dExit[b] >= 0 ? dExit[b] : 999));
        tgTiles.push(cuts[0]);
      } else {
        const ex = exitIdx % w, ey = (exitIdx - ex) / w;
        for (let d = 0; d < 4; d++) {
          const ni = (ey + DY[d]) * w + (ex + DX[d]);
          if (grid[ni] === T.FLOOR && !inBlockChamber(ni)) tgTiles.push(ni);
        }
      }
      if (tgTiles.length) {
        const tgSet = new Set(tgTiles);
        const dPre = bfsDistances(grid, w, h, startIdx, (idx) => tgSet.has(idx) || grid[idx] === T.PLATE_GATE, portals);
        const cands = [];
        for (let i = 0; i < grid.length; i++) {
          if (dPre[i] >= 2 && grid[i] === T.FLOOR && !inBlockChamber(i) && !initBlocks.includes(i)) {
            cands.push({ idx: i, d: dPre[i] });
          }
        }
        if (cands.length >= numTorches) {
          for (const gt of tgTiles) grid[gt] = T.TORCH_GATE;
          cands.sort((a, b) => (b.d + (countFloorNeighbors(grid, w, b.idx) === 1 ? 5 : 0)) - (a.d + (countFloorNeighbors(grid, w, a.idx) === 1 ? 5 : 0)));
          const chosenTorches = [];
          for (const c of cands) {
            if (chosenTorches.length >= Math.min(3, numTorches)) break;
            const cx = c.idx % w, cy = (c.idx - cx) / w;
            const farEnough = chosenTorches.every((ti) => Math.abs(cx - (ti % w)) + Math.abs(cy - ((ti - (ti % w)) / w)) >= 4);
            if (farEnough || chosenTorches.length === 0) chosenTorches.push(c.idx);
          }
          for (const c of cands) {
            if (chosenTorches.length >= Math.min(3, numTorches)) break;
            if (!chosenTorches.includes(c.idx)) chosenTorches.push(c.idx);
          }
          for (const ti of chosenTorches) grid[ti] = T.TORCH;
        }
      }
    }

    // 6. Keys & Doors (Constructive reverse lock-chain)
    if (numKeys > 0) {
      const blockedSet = new Set();
      const sealSet = new Set();
      for (let i = 0; i < grid.length; i++) if (grid[i] === T.PLATE_GATE || grid[i] === T.TORCH_GATE) sealSet.add(i);
      let targetIdx = exitIdx;
      const doorTypes = [T.DOOR_0, T.DOOR_1, T.DOOR_2], keyTypes = [T.KEY_0, T.KEY_1, T.KEY_2];

      for (let k = 0; k < Math.min(3, numKeys); k++) {
        const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c) && !blockedSet.has(c) && !sealSet.has(c));
        const cuts = passages.filter((c) => bfsDistances(grid, w, h, startIdx, (idx) => idx === c || blockedSet.has(idx), portals)[targetIdx] === -1);
        let doorIdx = -1;
        if (cuts.length) {
          shuffle(rng, cuts);
          let bestDoor = cuts[0], bestReach = -1;
          for (let i = 0; i < Math.min(8, cuts.length); i++) {
            const dPre = bfsDistances(grid, w, h, startIdx, (idx) => idx === cuts[i] || blockedSet.has(idx) || sealSet.has(idx), portals);
            let count = 0;
            for (let j = 0; j < dPre.length; j++) if (dPre[j] > 0 && grid[j] === T.FLOOR && !initBlocks.includes(j)) count++;
            if (count > bestReach) { bestReach = count; bestDoor = cuts[i]; }
          }
          if (bestReach >= 2) doorIdx = bestDoor;
        }
        if (doorIdx === -1 && passages.length) {
          const dTar = bfsDistances(grid, w, h, targetIdx, (idx) => blockedSet.has(idx), portals);
          const nearPass = passages.filter((c) => dTar[c] >= 1 && dTar[c] <= 4);
          if (nearPass.length) doorIdx = pick(rng, nearPass);
        }
        if (doorIdx === -1) break;
        blockedSet.add(doorIdx);
        const dPre = bfsDistances(grid, w, h, startIdx, (idx) => blockedSet.has(idx) || sealSet.has(idx), portals);
        const keyCands = [];
        for (let j = 0; j < dPre.length; j++) if (dPre[j] >= 2 && grid[j] === T.FLOOR && !initBlocks.includes(j) && !inBlockChamber(j)) keyCands.push({ idx: j, d: dPre[j] });
        if (!keyCands.length) { blockedSet.delete(doorIdx); break; }
        keyCands.sort((a, b) => (b.d + (countFloorNeighbors(grid, w, b.idx) === 1 ? 6 : 0)) - (a.d + (countFloorNeighbors(grid, w, a.idx) === 1 ? 6 : 0)));
        const keyIdx = pick(rng, keyCands.slice(0, Math.max(1, Math.min(5, Math.ceil(keyCands.length * 0.35))))).idx;
        grid[doorIdx] = doorTypes[k];
        grid[keyIdx] = keyTypes[k];
        targetIdx = keyIdx;
      }
    }

    // 7. Phase Switches & Blue/Orange Phase Gates (Ice-endpoint synergy aware!)
    if (hasPhase) {
      const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c));
      const adjIce = (idx) => {
        const x = idx % w, y = (idx - x) / w;
        for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] === T.ICE) return 1;
        return 0;
      };
      shuffle(rng, passages);
      if (hasIce) passages.sort((a, b) => adjIce(b) - adjIce(a));
      const cuts = findCutCells(grid, w, h, startIdx, exitIdx, passages, portals);
      const numA = Math.min(passages.length, randInt(rng, 1, w >= 13 ? 3 : 2));
      const placedA = [];
      if (cuts.length) {
        const iceCut = hasIce ? cuts.find((c) => adjIce(c)) : null;
        const c0 = iceCut !== undefined && iceCut !== null ? iceCut : pick(rng, cuts);
        grid[c0] = T.PHASE_A;
        placedA.push(c0);
      }
      for (const c of passages) { if (placedA.length >= numA) break; if (grid[c] === T.FLOOR) { grid[c] = T.PHASE_A; placedA.push(c); } }
      const numB = randInt(rng, 1, w >= 13 ? 3 : 2);
      let placedB = 0;
      for (const c of passages) { if (placedB >= numB) break; if (grid[c] === T.FLOOR) { grid[c] = T.PHASE_B; placedB++; } }

      const dInit = bfsDistances(grid, w, h, startIdx, (idx) => grid[idx] === T.PHASE_A || grid[idx] === T.PLATE_GATE || grid[idx] === T.TORCH_GATE || (grid[idx] >= T.DOOR_0 && grid[idx] <= T.DOOR_2), portals);
      const isSafeSwitchSpot = (idx) => {
        const x = idx % w, y = (idx - x) / w;
        let openFloorNbs = 0, totalWalkNbs = 0, phaseNbs = 0;
        for (let d = 0; d < 4; d++) {
          const nt = grid[(y + DY[d]) * w + (x + DX[d])];
          if (nt === T.WALL) continue;
          totalWalkNbs++;
          if (nt === T.PHASE_A || nt === T.PHASE_B) phaseNbs++;
          else if (nt === T.FLOOR || nt === T.START || nt === T.LANTERN || nt === T.ICE) openFloorNbs++;
        }
        // Never allow a 1-tile switch trap directly behind a phase gate (openFloorNbs === 0)!
        if (openFloorNbs < 1) return null;
        // Strongly prefer dead-end alcoves (deg 1: step in, flip, step out without double-flipping!), then junctions (deg >= 3), avoiding narrow 2-wall corridors!
        let pref = 0;
        if (totalWalkNbs === 1 && phaseNbs === 0) pref = 120;
        else if (totalWalkNbs >= 3 && phaseNbs === 0) pref = 55;
        else if (phaseNbs === 0) pref = 10;
        else pref = -20;
        return pref;
      };
      const sw0Cands = [], swAny = [];
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== T.FLOOR || initBlocks.includes(i) || inBlockChamber(i)) continue;
        const pref = isSafeSwitchSpot(i);
        if (pref === null) continue;
        swAny.push({ idx: i, pref });
        if (dInit[i] >= 2) sw0Cands.push({ idx: i, d: dInit[i], pref });
      }
      if (sw0Cands.length) {
        sw0Cands.sort((a, b) => (b.pref + b.d * 1.5) - (a.pref + a.d * 1.5));
        const topPref = sw0Cands[0].pref;
        const bestTier = sw0Cands.filter((c) => c.pref >= topPref - 10);
        const pickPool = bestTier.slice(0, Math.max(1, Math.min(5, Math.ceil(bestTier.length * 0.5))));
        const sw0 = pick(rng, pickPool).idx;
        grid[sw0] = T.SWITCH;
        const extra = randInt(rng, 0, w >= 13 ? 2 : 1);
        swAny.sort((a, b) => (b.pref + rng() * 12) - (a.pref + rng() * 12));
        let added = 0;
        for (const item of swAny) {
          const c = item.idx;
          if (added >= extra) break;
          if (grid[c] !== T.FLOOR) continue;
          if (Math.abs((c % w) - (sw0 % w)) + Math.abs(((c - (c % w)) / w) - ((sw0 - (sw0 % w)) / w)) >= 3) { grid[c] = T.SWITCH; added++; }
        }
      }
    }

    // 8. Spring Jump Pads (Constructive wall-leaping placement!)
    if (hasSpring) {
      // Find FLOOR tiles adjacent to a WALL with walkable FLOOR 2 steps across the wall, AND a walkable approach tile behind
      const springSpots = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (grid[idx] !== T.FLOOR || inBlockChamber(idx) || initBlocks.includes(idx)) continue;
          for (let d = 0; d < 4; d++) {
            const bx = x - DX[d], by = y - DY[d];
            const ox = x + DX[d], oy = y + DY[d];
            const lx = x + DX[d] * 2, ly = y + DY[d] * 2;
            if (lx <= 0 || lx >= w - 1 || ly <= 0 || ly >= h - 1) continue;
            if (grid[by * w + bx] === T.WALL) continue;
            if (grid[oy * w + ox] !== T.WALL) continue;
            if (grid[ly * w + lx] === T.WALL) continue;
            // Measure how big a shortcut/bridge this jump creates!
            const dMap = bfsDistances(grid, w, h, idx, null, portals);
            const walkDist = dMap[ly * w + lx];
            if (walkDist === -1 || walkDist >= 4) {
              springSpots.push({ idx, land: ly * w + lx, shortcut: walkDist === -1 ? 99 : walkDist });
            }
          }
        }
      }
      if (springSpots.length) {
        springSpots.sort((a, b) => b.shortcut - a.shortcut);
        const top = springSpots.slice(0, Math.min(8, springSpots.length));
        shuffle(rng, top);
        const count = Math.min(top.length, randInt(rng, 2, w >= 13 ? 4 : 3));
        const used = new Set();
        for (let i = 0; i < top.length && used.size < count; i++) {
          const sp = top[i];
          if (grid[sp.idx] === T.FLOOR && !used.has(sp.idx) && !used.has(sp.land)) {
            grid[sp.idx] = T.SPRING;
            used.add(sp.idx);
          }
        }
        // Optionally block one critical chokepoint near Exit with a Wall IF a Spring jumps into the Exit wing!
        if (used.size >= 1) {
          const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c));
          const cuts = findCutCells(grid, w, h, startIdx, exitIdx, passages, portals);
          if (cuts.length && rng() < 0.72) {
            // Try sealing one cut corridor so jumping with Spring becomes MANDATORY!
            const seal = pick(rng, cuts);
            grid[seal] = T.WALL;
          }
        }
      }
    }

    // 9. Solar/Lunar Step-Parity Gates (with mathematical parity-breaker guaranteed!)
    if (hasParity) {
      // Ensure the map has a parity breaker (either existing ICE, mismatched-color PORTAL, or a crisp 2-tile ICE strip!)
      let hasBreaker = hasIce;
      if (!hasBreaker && hasPortals) {
        for (const [k, v] of Object.entries(portals)) {
          const a = parseInt(k, 10), b = v;
          const ca = ((a % w) + ((a - (a % w)) / w)) & 1;
          const cb = ((b % w) + ((b - (b % w)) / w)) & 1;
          if (ca !== cb) { hasBreaker = true; break; }
        }
      }
      if (!hasBreaker) {
        // Place 1-2 short 2-tile ICE strips on straight corridors (sliding 2 tiles in 1 step flips parity cleanly!)
        const strips = [];
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 2; x++) {
            const a = y * w + x, b = y * w + (x + 1);
            if (grid[a] === T.FLOOR && grid[b] === T.FLOOR && !inBlockChamber(a) && !inBlockChamber(b)) {
              const leftOpen = x - 1 >= 1 && grid[y * w + (x - 1)] !== T.WALL;
              const rightOpen = x + 2 <= w - 2 && grid[y * w + (x + 2)] !== T.WALL;
              if (leftOpen && rightOpen) strips.push([a, b]);
            }
          }
        }
        for (let y = 1; y < h - 2; y++) {
          for (let x = 1; x < w - 1; x++) {
            const a = y * w + x, b = (y + 1) * w + x;
            if (grid[a] === T.FLOOR && grid[b] === T.FLOOR && !inBlockChamber(a) && !inBlockChamber(b)) {
              const upOpen = y - 1 >= 1 && grid[(y - 1) * w + x] !== T.WALL;
              const dnOpen = y + 2 <= h - 2 && grid[(y + 2) * w + x] !== T.WALL;
              if (upOpen && dnOpen) strips.push([a, b]);
            }
          }
        }
        shuffle(rng, strips);
        const placed = Math.min(2, strips.length);
        for (let i = 0; i < placed; i++) {
          if (grid[strips[i][0]] === T.FLOOR && grid[strips[i][1]] === T.FLOOR) {
            grid[strips[i][0]] = T.ICE;
            grid[strips[i][1]] = T.ICE;
          }
        }
      }

      // Place Solar/Lunar gates on passages, intentionally misaligning at least 1 cut gate against direct parity!
      const startCol = ((startIdx % w) + ((startIdx - (startIdx % w)) / w)) & 1;
      const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c));
      const cuts = findCutCells(grid, w, h, startIdx, exitIdx, passages, portals);
      shuffle(rng, passages);

      let placedGates = 0;
      if (cuts.length) {
        const c0 = pick(rng, cuts);
        const c0Col = ((c0 % w) + ((c0 - (c0 % w)) / w)) & 1;
        const naturalArrivalParity = c0Col !== startCol ? 0 : 1;
        grid[c0] = naturalArrivalParity === 0 ? T.LUNAR_GATE : T.SOLAR_GATE;
        placedGates++;
      } else {
        // Guard Exit's walkable neighbor(s) so parity gates cannot be skipped by springs/braiding!
        const ex = exitIdx % w, ey = (exitIdx - ex) / w;
        for (let d = 0; d < 4; d++) {
          const ni = (ey + DY[d]) * w + (ex + DX[d]);
          if (grid[ni] === T.FLOOR && !inBlockChamber(ni)) {
            const cCol = ((ni % w) + ((ni - (ni % w)) / w)) & 1;
            const nat = cCol !== startCol ? 0 : 1;
            grid[ni] = nat === 0 ? T.LUNAR_GATE : T.SOLAR_GATE;
            placedGates++;
          }
        }
      }
      const targetGates = randInt(rng, 2, w >= 13 ? 4 : 3);
      for (const c of passages) {
        if (placedGates >= targetGates) break;
        if (grid[c] !== T.FLOOR) continue;
        grid[c] = rng() < 0.5 ? T.SOLAR_GATE : T.LUNAR_GATE;
        placedGates++;
      }
    }

    // 10. Crumble Fragile Floors (max 6, Spring-synergy & main-route aware!)
    const adjSwitch = (idx) => {
      const x = idx % w, y = (idx - x) / w;
      for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] === T.SWITCH) return true;
      return false;
    };
    const adjSpring = (idx) => {
      const x = idx % w, y = (idx - x) / w;
      for (let d = 0; d < 4; d++) if (grid[(y + DY[d]) * w + (x + DX[d])] === T.SPRING) return true;
      return false;
    };
    if (numCrumble > 0) {
      const passages = findPassages(grid, w, h).map((p) => p.idx).filter((c) => !inBlockChamber(c) && !initBlocks.includes(c) && !adjSwitch(c));
      const dS = bfsDistances(grid, w, h, startIdx, null, portals, true);
      const dE = bfsDistances(grid, w, h, exitIdx, null, portals, true);
      const totalD = dS[exitIdx];
      passages.sort((a, b) => {
        const spA = hasSpring && adjSpring(a) ? -1 : 0;
        const spB = hasSpring && adjSpring(b) ? -1 : 0;
        if (spA !== spB) return spA - spB;
        const onA = (totalD > 0 && dS[a] >= 0 && dE[a] >= 0 && dS[a] + dE[a] <= totalD + 4) ? 0 : (dS[a] >= 0 ? 1 : 2);
        const onB = (totalD > 0 && dS[b] >= 0 && dE[b] >= 0 && dS[b] + dE[b] <= totalD + 4) ? 0 : (dS[b] >= 0 ? 1 : 2);
        if (onA !== onB) return onA - onB;
        return rng() - 0.5;
      });
      const count = Math.min(6, numCrumble, passages.length);
      for (let i = 0; i < count; i++) {
        if (grid[passages[i]] === T.FLOOR) grid[passages[i]] = T.CRUMBLE;
      }
    }

    // 11. One-Way Runes (Spring-aware main route sorting so they actively shape routing!)
    if (hasOneWay) {
      const passages = findPassages(grid, w, h).filter((p) => !inBlockChamber(p.idx) && !initBlocks.includes(p.idx) && !adjSwitch(p.idx));
      const dS = bfsDistances(grid, w, h, startIdx, null, portals, true);
      const dE = bfsDistances(grid, w, h, exitIdx, null, portals, true);
      const totalD = dS[exitIdx];
      passages.sort((a, b) => {
        const onA = (totalD > 0 && dS[a.idx] >= 0 && dE[a.idx] >= 0 && dS[a.idx] + dE[a.idx] <= totalD + 6) ? 0 : (dS[a.idx] >= 0 ? 1 : 2);
        const onB = (totalD > 0 && dS[b.idx] >= 0 && dE[b.idx] >= 0 && dS[b.idx] + dE[b.idx] <= totalD + 6) ? 0 : (dS[b.idx] >= 0 ? 1 : 2);
        if (onA !== onB) return onA - onB;
        return rng() - 0.5;
      });
      const count = Math.min(passages.length, randInt(rng, 2, w >= 13 ? 5 : 3));
      for (let i = 0; i < count; i++) {
        const p = passages[i];
        if (grid[p.idx] !== T.FLOOR) continue;
        grid[p.idx] = p.axis === 'h' ? (rng() < 0.5 ? T.ONEWAY_L : T.ONEWAY_R) : (rng() < 0.5 ? T.ONEWAY_U : T.ONEWAY_D);
      }
    }

    // 12. Exploration Lantern Shrines (for Fog-of-War discovery on larger maps!)
    if (numLanterns > 0) {
      const dS = bfsDistances(grid, w, h, startIdx, null, portals);
      const cands = [];
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] === T.FLOOR && dS[i] >= 3 && !inBlockChamber(i) && !initBlocks.includes(i)) {
          if (countFloorNeighbors(grid, w, i) >= 3) cands.push(i);
        }
      }
      shuffle(rng, cands);
      let placed = 0;
      for (const c of cands) {
        if (placed >= numLanterns) break;
        grid[c] = T.LANTERN;
        placed++;
      }
    }

    // 13. Echo Twin Spawn (when cfg.echo enabled in Custom Lab or Deep Tower!)
    if (hasEcho && initBlocks.length === 0) {
      const dS = bfsDistances(grid, w, h, startIdx, null, portals);
      const eCands = [];
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] === T.FLOOR && dS[i] >= 3 && i !== startIdx && i !== exitIdx) eCands.push(i);
      }
      if (eCands.length >= 2) {
        shuffle(rng, eCands);
        grid[eCands[0]] = T.ECHO_START;
        // Also place a plate + plate gate if none exist so Echo Twin has a clear tactical job!
        if (!grid.includes(T.PLATE_GATE)) {
          const pass = findPassages(grid, w, h).map((p) => p.idx).filter((c) => c !== eCands[0] && grid[c] === T.FLOOR);
          const cuts = findCutCells(grid, w, h, startIdx, exitIdx, pass, portals);
          if (cuts.length) {
            grid[pick(rng, cuts)] = T.PLATE_GATE;
            const pTile = eCands.find((c) => c !== eCands[0] && grid[c] === T.FLOOR);
            if (pTile !== undefined) grid[pTile] = T.PLATE;
          }
        }
      }
    }

    const baseDistMap = bfsDistances(grid, w, h, startIdx, null, portals);
    const baseDist = baseDistMap[exitIdx];
    // Note: if Spring jumps over a sealed wall, baseDist without Spring may be -1! Allow baseDist === -1 when hasSpring!
    if (baseDist < 3 && !(hasSpring && baseDist === -1)) return null;

    return buildLevelMeta({
      w, h, grid, initBlocks,
      baseDist: baseDist > 0 ? baseDist : Math.max(4, Math.floor((w + h) * 0.6))
    });
  }

  function scoreCandidate(level, solveRes, analysis, cfg, tier) {
    const steps = solveRes.optimalSteps;
    if (steps < (level.w <= 7 ? 5 : 7)) return -1e9;

    let placedKeys = 0, hasPA = false, hasPB = false;
    for (let i = 0; i < level.grid.length; i++) {
      const t = level.grid[i];
      if (t >= T.KEY_0 && t <= T.KEY_2) placedKeys++;
      else if (t === T.PORTAL_A) hasPA = true;
      else if (t === T.PORTAL_B) hasPB = true;
    }
    const placedPortals = (hasPA ? 1 : 0) + (hasPB ? 1 : 0);
    const ratio = steps / Math.max(1, level.baseDist);

    // Cap ratio & revisit rewards so tedious backtracking slogs never outscore crisp puzzles!
    let score = Math.min(72, steps) * 1.15 + Math.min(3.0, ratio) * 24 + Math.min(12, analysis.revisitCount) * 2.0;

    // Smooth V7.0 sweet-spot step windows (eliminates F12->F13 cliff & 70-step backtracking slogs!)
    if (tier) {
      const windows = {
        novice:  [12, 24],
        adept:   [16, 30],
        mastery: [22, 38],
        expert:  [26, 46],
        grand:   [30, 52],
        endless: [32, 54]
      };
      const win = windows[tier.id];
      if (win) {
        if (steps < win[0]) score -= (win[0] - steps) * 3.0;
        else if (steps > win[1]) score -= (steps - win[1]) * 5.2;
        else score += 32;
      }
    }
    if (analysis.revisitCount > 12) score -= (analysis.revisitCount - 12) * 3.5;

    if ((cfg.keys || 0) > 0) {
      if (!analysis.keysCollected || !analysis.doorsCrossedCount) return -1200 + score;
      score += analysis.keysCollected * 18 + analysis.doorsCrossedCount * 16;
      if (placedKeys > 0 && analysis.keysCollected === placedKeys && analysis.doorsCrossedCount === placedKeys) score += 36;
      else if (placedKeys > analysis.doorsCrossedCount) score -= (placedKeys - analysis.doorsCrossedCount) * 45;
    }
    if (cfg.phase) {
      if (!analysis.phaseFlips || (!analysis.phaseACrossed && !analysis.phaseBCrossed)) return -1200 + score;
      score += analysis.phaseFlips * 22 + analysis.phaseACrossed * 12 + analysis.phaseBCrossed * 14 + (analysis.phaseFlips >= 2 ? 26 : 0);
    }
    if (cfg.oneway) {
      if (!analysis.oneWaysUsed) return -750 + score;
      score += Math.min(5, analysis.oneWaysUsed) * 14;
    }
    if (cfg.portals) {
      if (!analysis.portalsUsedCount) return -1200 + score;
      score += analysis.portalsUsedCount * 26 + (placedPortals > 0 && analysis.portalsUsedCount === placedPortals ? 24 : 0);
    }
    if (cfg.ice) {
      if (analysis.iceSlides < 2) return -950 + score;
      score += Math.min(8, analysis.iceSlides) * 16;
    }
    if ((cfg.blocks || 0) > 0) {
      if (level.initBlocks.length === 0 || analysis.blockPushes < 2 || !analysis.plateGateCrossed) return -1300 + score;
      score += Math.min(14, analysis.blockPushes) * 14 + 35;
    }
    if ((cfg.crumble || 0) > 0) {
      if (level.crumbles.length < 2 || analysis.crumblesBroken < 2) return -950 + score;
      score += Math.min(6, analysis.crumblesBroken) * 18;
    }
    if (cfg.spring) {
      if (analysis.springJumps < 1) return -1200 + score;
      score += Math.min(4, analysis.springJumps) * 30;
    }
    if (cfg.parity) {
      if (analysis.parityCrossed < 1) return -1200 + score;
      score += Math.min(6, analysis.parityCrossed) * 20;
      if (analysis.iceSlides > 0 || analysis.portalsUsedCount > 0) score += 26;
    }
    if ((cfg.torches || 0) > 0) {
      if (level.torches.length < Math.min(3, cfg.torches) || analysis.torchesLit < level.torches.length || analysis.torchGateCrossed === 0) return -1300 + score;
      score += analysis.torchesLit * 22 + 30;
    }

    // Heavy bonuses for genuine cross-mechanic synergy & red-herring detour tension (Aha! interactions!)
    if (ratio >= 1.65 && ratio <= 3.2) score += 28;
    if (cfg.ice && cfg.phase && analysis.icePhaseSynergy > 0) score += Math.min(3, analysis.icePhaseSynergy) * 65;
    if ((cfg.crumble || 0) > 0 && cfg.spring && analysis.crumbleSpringSynergy > 0) score += Math.min(2, analysis.crumbleSpringSynergy) * 75;
    if ((cfg.blocks || 0) > 0 && cfg.ice && analysis.blockIceSlides > 0) score += Math.min(3, analysis.blockIceSlides) * 65;
    if (analysis.bridgeFills > 0) score += analysis.bridgeFills * 85;
    if (analysis.iceMelts > 0) score += analysis.iceMelts * 75;
    if (analysis.conveyorFlippedUses > 0) score += Math.min(3, analysis.conveyorFlippedUses) * 55;
    if (cfg.echo) {
      if (analysis.echoMoves < 2) return -1100 + score;
      score += Math.min(10, analysis.echoMoves) * 14 + 35;
    }

    if (steps > 54) score -= (steps - 54) * 6.0;
    if (level.isModular && steps >= 18) score += 24;
    return score;
  }

  // Place a solver-verified optional Sanctum Star Core (Relic) at an intriguing off-path detour!
  function placeVerifiedRelic(level, rng) {
    if (level.relicTile >= 0 || level.w < 7) return level;
    const solSet = new Set([level.start, level.exit]);
    let sim = initialState(level);
    for (const d of (level.solutionDirs || [])) {
      const r = stepState(level, sim, d, true);
      if (!r) break;
      for (const idx of r.playerPath) solSet.add(idx);
      sim = r.state;
    }
    const dS = bfsDistances(level.grid, level.w, level.h, level.start, null, level.portals);
    const cands = [];
    for (let i = 0; i < level.grid.length; i++) {
      if (level.grid[i] !== T.FLOOR) continue;
      if (level.initBlocks.includes(i) || level.initEcho === i) continue;
      if (dS[i] < 3) continue;
      const offPath = !solSet.has(i) ? 12 : 0;
      const deadEnd = countFloorNeighbors(level.grid, level.w, i) === 1 ? 8 : 0;
      cands.push({ idx: i, sc: offPath + deadEnd + dS[i] * 0.5 + (rng ? rng() * 3 : 0) });
    }
    cands.sort((a, b) => b.sc - a.sc);
    for (let k = 0; k < Math.min(6, cands.length); k++) {
      const ci = cands[k].idx;
      const prevT = level.grid[ci];
      level.grid[ci] = T.RELIC;
      level.relicTile = ci;
      const rs = solveFrom(level, initialState(level), 26000, { requireRelic: true });
      if (rs.solvable && rs.optimalSteps >= (level.parSteps || 0) + 2) {
        if (!level.mechanics.includes('relic')) level.mechanics.push('relic');
        level.relicParSteps = rs.optimalSteps;
        return level;
      }
      level.grid[ci] = prevT;
      level.relicTile = -1;
    }
    return level;
  }

  function createLevelGenerator(options) {
    const floor = options.floor || 1;
    const seedStr = options.seed !== undefined ? String(options.seed) : 'SANCTUM';
    const customCfg = options.customCfg || null;

    const plan = customCfg
      ? {
          w: customCfg.size || 11,
          h: customCfg.size || 11,
          archetype: 'custom',
          title: customCfg.presetTitle || '自由迷境',
          subtitle: customCfg.presetSubtitle || `${customCfg.size || 11}×${customCfg.size || 11} 定制迷宫`,
          tip: '',
          tier: DIFFICULTY_TIERS[Math.min(5, customCfg.tierIndex !== undefined ? customCfg.tierIndex : 2)],
          cfg: customCfg
        }
      : getFloorPlan(floor);

    // Use Handcrafted Prologue levels for the main campaign tower (SANCTUM F1..F12)!
    if (!customCfg && seedStr === 'SANCTUM' && HANDCRAFTED_PROLOGUE[floor]) {
      return {
        stepOne: () => true,
        finalize: () => {
          const meta = buildHandcraftedMeta(HANDCRAFTED_PROLOGUE[floor]);
          const solveRes = solveFrom(meta, initialState(meta), 60000);
          const analysis = analyzeSolution(meta, solveRes.dirs);
          return Object.assign(meta, {
            floor,
            seed: seedStr,
            archetype: plan.archetype,
            title: plan.title,
            subtitle: plan.subtitle,
            tip: plan.tip,
            tier: plan.tier,
            isHandcrafted: true,
            fogRadius: plan.tier ? plan.tier.fogRadius : 3.4,
            parSteps: solveRes.optimalSteps,
            solutionDirs: solveRes.dirs,
            analysis
          });
        }
      };
    }

    // V10.0 Handcrafted Signature Sanctum Vaults every 3 floors from F15+ (16 distinct Vaults; rotated/mirrored F63+!)
    if (!customCfg && isVaultFloor(floor)) {
      const vaultIdx = Math.floor((floor - 15) / 3) % HANDCRAFTED_VAULTS.length;
      const cycleNum = Math.floor((floor - 15) / (3 * HANDCRAFTED_VAULTS.length));
      const vDef = HANDCRAFTED_VAULTS[vaultIdx];
      return {
        stepOne: () => true,
        finalize: () => {
          const vRng = createRng(`${seedStr}::VAULT::F${floor}`);
          // Keep first 16-vault cycle in canonical orientation for SANCTUM; rotate/mirror subsequent cycles or custom seeds!
          const doXform = cycleNum > 0 || seedStr !== 'SANCTUM';
          // Preserve horizontal axis for Echo vaults (mirrorX only, no 90deg rot so horizontal mirror intuition stays aligned!)
          const isEchoVault = vDef.archetype.indexOf('echo') !== -1 || vDef.archetype === 'vault_grand_finale';
          const rot = doXform && !isEchoVault ? randInt(vRng, 0, 3) : 0;
          const mir = doXform ? (vRng() < 0.5) : false;
          const rows = transformVaultRows(vDef.rows, rot, mir);
          const meta = buildHandcraftedMeta(rows);
          const solveRes = solveFrom(meta, initialState(meta), 140000);
          const analysis = analyzeSolution(meta, solveRes.dirs);
          return Object.assign(meta, {
            floor,
            seed: seedStr,
            archetype: vDef.archetype,
            title: vDef.title,
            subtitle: vDef.subtitle,
            tip: '',
            tier: plan.tier,
            isHandcrafted: true,
            isVault: true,
            fogRadius: plan.tier ? plan.tier.fogRadius : 3.1,
            parSteps: solveRes.optimalSteps,
            solutionDirs: solveRes.dirs,
            analysis
          });
        }
      };
    }

    const rng = createRng(`${seedStr}::V2::F${floor}::${plan.archetype}::${JSON.stringify(plan.cfg)}`);
    const twoBlk = (plan.cfg.blocks || 0) >= 2;
    const maxAttempts = twoBlk ? 22 : ((plan.cfg.blocks || 0) > 0 || plan.cfg.spring || plan.cfg.parity) ? 46 : 36;
    const budget = twoBlk ? 24000 : ((plan.cfg.blocks || 0) === 1 ? 45000 : 38000);
    const stopGood = twoBlk ? 4 : 10;
    const minStopAttempt = twoBlk ? 6 : 16;

    let attempt = 0;
    let best = null, bestScore = -Infinity;
    let fallback = null, fallbackScore = -Infinity;
    let goodFound = 0;

    function stepOne() {
      if (attempt >= maxAttempts) return true;
      const curAttempt = attempt++;
      // V10.0 Hybrid Tournament: ~70% Modular 4-Chamber Room Stitching + ~30% Organic Maze on 11x11+ boards!
      const useModular = plan.w >= 11 && plan.h >= 11 && plan.w === plan.h && (curAttempt % 3 !== 2);
      const cand = (useModular ? buildModularCandidate(plan.w, plan.h, plan.cfg, rng) : null) || buildCandidate(plan.w, plan.h, plan.cfg, rng);
      if (cand) {
        const solveRes = solveFrom(cand, initialState(cand), budget);
        if (solveRes.solvable) {
          const analysis = analyzeSolution(cand, solveRes.dirs);
          const sc = scoreCandidate(cand, solveRes, analysis, plan.cfg, plan.tier);
          if (sc > fallbackScore) { fallbackScore = sc; fallback = { cand, solveRes, analysis }; }
          if (sc > 0) {
            goodFound++;
            if (sc > bestScore) { bestScore = sc; best = { cand, solveRes, analysis }; }
            if (goodFound >= stopGood && curAttempt >= minStopAttempt) return true;
          }
        }
      }
      return attempt >= maxAttempts;
    }

    function finalize() {
      let chosen = best || fallback;
      if (!chosen) {
        const safeCfg = { keys: 1, phase: !!plan.cfg.phase };
        for (let retry = 0; retry < 30; retry++) {
          const cand = buildCandidate(plan.w, plan.h, safeCfg, rng);
          if (!cand) continue;
          const solveRes = solveFrom(cand, initialState(cand), 30000);
          if (solveRes.solvable) {
            chosen = { cand, solveRes, analysis: analyzeSolution(cand, solveRes.dirs) };
            break;
          }
        }
      }

      if (!chosen) {
        const w = 7, h = 7, g = new Uint8Array(49);
        const rows = ['#######','#S.#.K#','#..#..#','##.#.##','#..D..#','#....E#','#######'];
        for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
          const ch = rows[y][x];
          g[y * 7 + x] = ch === '#' ? T.WALL : ch === 'S' ? T.START : ch === 'E' ? T.EXIT : ch === 'K' ? T.KEY_0 : ch === 'D' ? T.DOOR_0 : T.FLOOR;
        }
        const cand = buildLevelMeta({ w, h, grid: g, initBlocks: [], baseDist: 8 });
        const solveRes = solveFrom(cand, initialState(cand), 10000);
        chosen = { cand, solveRes, analysis: analyzeSolution(cand, solveRes.dirs) };
      }

      const out = Object.assign(chosen.cand, {
        floor,
        seed: seedStr,
        archetype: plan.archetype,
        title: plan.title,
        subtitle: plan.subtitle,
        tip: plan.tip,
        tier: plan.tier,
        fogRadius: plan.tier ? plan.tier.fogRadius : 3.2,
        parSteps: chosen.solveRes.optimalSteps,
        solutionDirs: chosen.solveRes.dirs,
        analysis: chosen.analysis
      });
      if (!customCfg && floor >= 13) placeVerifiedRelic(out, rng);
      return out;
    }

    return { stepOne, finalize };
  }

  function generateLevel(options) {
    const gen = createLevelGenerator(options);
    while (!gen.stepOne()) {}
    return gen.finalize();
  }

  // Time-sliced non-blocking generator: keeps main thread & touch/cancel input responsive on low-end mobile!
  function generateLevelAsync(options, callbacks) {
    const cb = callbacks || {};
    const sliceMs = cb.sliceMs || 12;
    const gen = createLevelGenerator(options);
    let yielded = false;

    function pump() {
      if (cb.isCancelled && cb.isCancelled()) return;
      const t0 = performance.now();
      let done = false;
      while (!done) {
        done = gen.stepOne();
        if (!done && (performance.now() - t0) >= sliceMs) {
          if (!yielded) {
            yielded = true;
            if (cb.onYield) cb.onYield();
          }
          setTimeout(pump, 0);
          return;
        }
      }
      if (cb.isCancelled && cb.isCancelled()) return;
      if (cb.onDone) cb.onDone(gen.finalize());
    }
    pump();
  }

  // Tile Inspector descriptions (zero emoji, clear player-facing copy)
  function describeTile(level, state, tileIdx) {
    if (!level || tileIdx < 0 || tileIdx >= level.grid.length) return null;
    const t = level.grid[tileIdx];
    const hasBlock = state && state.blocks.includes(tileIdx);
    if (hasBlock) {
      const onP = t === T.PLATE;
      return {
        name: '符文石块',
        status: onP ? '已落位' : '可推动',
        desc: '朝石块移动即可向前推 1 格（推上寒冰会滑行到底），用它压住圆形压板以解除石印封印。'
      };
    }
    if (state && state.p === tileIdx) {
      return { name: '提灯行者', status: '当前位置', desc: 'WASD 或方向键移动（长按连走遇岔路自动停驻），手提灯火驱散四周旧雾。' };
    }
    switch (t) {
      case T.WALL: return { name: '古殿石墙', status: '阻挡', desc: '无法直接穿过；部分单格石墙可借弹跳符文直接飞跃。' };
      case T.FLOOR: return { name: '青石通道', status: '可通行', desc: '稳固的圣殿石板路。' };
      case T.START: return { name: '起点罗盘', status: '起点', desc: '本层迷宫的出发点。' };
      case T.EXIT: return { name: '圣殿出口', status: '目标', desc: '抵达此处即可破局并迈向下一层。' };
      case T.KEY_0: return { name: '◆ 金色秘钥', status: (state.keys & 1) ? '已拾取' : '未拾取', desc: '经过即拾取，永久解锁本层所有金色封印门。' };
      case T.KEY_1: return { name: '● 青色秘钥', status: (state.keys & 2) ? '已拾取' : '未拾取', desc: '经过即拾取，永久解锁本层所有青色封印门。' };
      case T.KEY_2: return { name: '▲ 绯色秘钥', status: (state.keys & 4) ? '已拾取' : '未拾取', desc: '经过即拾取，永久解锁本层所有绯色封印门。' };
      case T.DOOR_0: return { name: '金色封印门', status: (state.keys & 1) ? '已开启' : '封印中', desc: '持有「◆ 金色秘钥」后敞开通行。' };
      case T.DOOR_1: return { name: '青色封印门', status: (state.keys & 2) ? '已开启' : '封印中', desc: '持有「● 青色秘钥」后敞开通行。' };
      case T.DOOR_2: return { name: '绯色封印门', status: (state.keys & 4) ? '已开启' : '封印中', desc: '持有「▲ 绯色秘钥」后敞开通行。' };
      case T.SWITCH: return { name: '⇄ 相位开关', status: state.phase === 1 ? '蓝门开 · 橙门闭' : '橙门开 · 蓝门闭', desc: '踩上会立即翻转全场蓝相位门与橙相位门的开合状态。' };
      case T.PHASE_A: return { name: '蓝相位门', status: state.phase === 1 ? '开启' : '闭合', desc: '踩下任意相位开关即可切换其开合状态。' };
      case T.PHASE_B: return { name: '橙相位门', status: state.phase === 0 ? '开启' : '闭合', desc: '与蓝相位门状态相反，踩下相位开关即可切换。' };
      case T.ONEWAY_U:
      case T.ONEWAY_R:
      case T.ONEWAY_D:
      case T.ONEWAY_L: {
        const dn = DIR_NAMES[t - T.ONEWAY_U];
        return { name: `单向石道（向${dn}）`, status: `仅可向${dn}进入`, desc: `只能顺着蓝色流动箭纹（向${dn}）进入，不可逆行。` };
      }
      case T.PORTAL_A: return { name: '紫晶传送阵 A', status: '双向跃迁', desc: '踏入后瞬间跃迁至另一座紫晶阵 A，可跨越孤岛断崖。' };
      case T.PORTAL_B: return { name: '翠玉传送阵 B', status: '双向跃迁', desc: '踏入后瞬间跃迁至另一座翠玉阵 B，可跨越孤岛断崖。' };
      case T.ICE: return { name: '寒冰滑道', status: '滑行到底', desc: '踏上后沿移动方向一直滑行，直至撞墙、遇门或离开冰面停驻。' };
      case T.PLATE: {
        const cov = state.blocks.includes(tileIdx);
        return { name: '圆形压板', status: cov ? '已压住' : '空置中', desc: '将符文石块推上本层全部压板，即可解开石印封印门。' };
      }
      case T.PLATE_GATE: {
        const open = allPlatesCovered(level, state.blocks);
        return { name: '石印封印门', status: open ? '已开启' : '封印中', desc: '本层所有圆形压板都被石块压住后自动开启。' };
      }
      case T.CRUMBLE: {
        const broken = isCrumbleCollapsed(level, state.crumbleMask, tileIdx);
        return {
          name: broken ? '坍塌深渊' : '裂纹地砖',
          status: broken ? '已碎裂' : '仅限一次',
          desc: broken ? '地砖已碎裂无法踏入，可借弹跳符文跃过或按 Z 撤回。' : '踩上无碍，但你离开此格的瞬间便会碎裂成深渊。'
        };
      }
      case T.SPRING: return { name: '弹跳符文', status: '凌空跃 2 格', desc: '踏上后沿移动方向凌空跃过前方 1 格障碍（石墙或深渊），落于 2 格之外。' };
      case T.SOLAR_GATE: return { name: '日相节拍门', status: state.parity === 0 ? '偶步开启' : '奇步闭合', desc: '每迈一步交替开合，仅在偶步时敞开；可借冰面滑行或传送阵改变节拍。' };
      case T.LUNAR_GATE: return { name: '月相节拍门', status: state.parity === 1 ? '奇步开启' : '偶步闭合', desc: '每迈一步交替开合，仅在奇步时敞开；可借冰面滑行或传送阵改变节拍。' };
      case T.TORCH: {
        const ti = level.torchIndexMap[tileIdx];
        const lit = ti !== undefined && (state.torchMask & (1 << ti)) !== 0;
        return { name: '圣火盆', status: lit ? '已点燃' : '未燃', desc: '走过即可点燃并永久驱散大片旧雾；点亮全部圣火盆可解开圣火封印门。' };
      }
      case T.TORCH_GATE: {
        const open = allTorchesLit(level, state.torchMask);
        return { name: '圣火封印门', status: open ? '已开启' : '封印中', desc: '点亮本层全部圣火盆后自动解除封印。' };
      }
      case T.LANTERN: return { name: '瞭望灯柱', status: '驱雾地标', desc: '走过点亮灯柱，永久驱散周围大范围迷雾，助你看清格局。' };
      default: return null;
    }
  }

  // Encode/decode workshop custom level (supports MZ3 with custom title + backward compatible with MZ1/MZ2)
  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function encodeCustomLevel(level, customTitle) {
    let cells = '';
    for (let i = 0; i < level.grid.length; i++) cells += B64_CHARS[level.grid[i]];
    const cleanTitle = customTitle ? String(customTitle).trim().slice(0, 18) : '';
    if (cleanTitle) {
      return `MZ3:${level.w},${level.h},${level.initBlocks.join('.')},${encodeURIComponent(cleanTitle)}:${cells}`;
    }
    return `MZ2:${level.w},${level.h},${level.initBlocks.join('.')}:${cells}`;
  }

  function decodeCustomLevel(code) {
    try {
      const trimmed = String(code).trim();
      if (!trimmed.startsWith('MZ1:') && !trimmed.startsWith('MZ2:') && !trimmed.startsWith('MZ3:')) return null;
      const parts = trimmed.split(':');
      if (parts.length < 3) return null;
      const header = parts[1], cells = parts[2];
      const hParts = header.split(',');
      const w = parseInt(hParts[0], 10), h = parseInt(hParts[1], 10);
      const bStr = hParts[2] || '';
      const rawTitle = hParts[3] ? decodeURIComponent(hParts[3]).slice(0, 18) : '自建迷宫';
      if (!(w >= 5 && w <= 19 && h >= 5 && h <= 19 && cells.length === w * h)) return null;
      const grid = new Uint8Array(w * h);
      for (let i = 0; i < cells.length; i++) {
        const val = B64_CHARS.indexOf(cells[i]);
        if (val < 0 || val > T.RELIC) return null;
        grid[i] = val;
      }
      const initBlocks = bStr ? bStr.split('.').map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n) && n >= 0 && n < w * h) : [];
      const meta = buildLevelMeta({ w, h, grid, initBlocks, baseDist: 1 });
      if (meta.start < 0 || meta.exit < 0) return null;
      const solveRes = solveFrom(meta, initialState(meta), 65000);
      return Object.assign(meta, {
        floor: 0, seed: 'WORKSHOP', archetype: 'workshop', title: rawTitle || '自建迷宫',
        subtitle: solveRes.solvable ? `已确认可解 · 最短 ${solveRes.optimalSteps} 步` : '尚未通达出口',
        tip: '', tier: DIFFICULTY_TIERS[2], fogRadius: 3.4,
        parSteps: solveRes.solvable ? solveRes.optimalSteps : -1,
        solutionDirs: solveRes.dirs, solvable: solveRes.solvable
      });
    } catch (_) {
      return null;
    }
  }

  const MazeEngine = {
    T, DX, DY, DIR_NAMES, DIFFICULTY_TIERS,
    getDifficultyTier, createRng, buildLevelMeta, initialState,
    effectiveOneWayDir, allPlatesCovered, allTorchesLit, isCrumbleCollapsed, isCrumbleFilled, isIceMelted,
    getBlockReason, describeTile, stepState, solveFrom, analyzeSolution,
    getHintIntent, computeHint, computeStars, getDailyPlans,
    getFloorPlan, isVaultFloor, getVaultDef, generateLevel, generateLevelAsync, encodeCustomLevel, decodeCustomLevel
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MazeEngine;
  if (global) global.MazeEngine = MazeEngine;
})(typeof window !== 'undefined' ? window : globalThis);
