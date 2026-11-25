import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('./engine.js');

function verifyPlaythrough(level) {
  assert.ok(level.start >= 0 && level.exit >= 0, `Floor ${level.floor}: missing start/exit`);
  assert.ok(level.parSteps > 0, `Floor ${level.floor}: parSteps must be > 0`);
  assert.equal(level.solutionDirs.length, level.parSteps, `Floor ${level.floor}: solutionDirs mismatch`);

  let st = Engine.initialState(level);
  for (let i = 0; i < level.solutionDirs.length; i++) {
    const dir = level.solutionDirs[i];
    const fastNext = Engine.stepState(level, st, dir, false);
    const traceNext = Engine.stepState(level, st, dir, true);
    assert.ok(fastNext && traceNext, `Floor ${level.floor}: step ${i} invalid`);
    assert.deepEqual(fastNext, traceNext.state, `Floor ${level.floor}: fast vs trace state mismatch`);
    st = traceNext.state;
  }
  assert.equal(st.p, level.exit, `Floor ${level.floor}: solution did not reach exit`);
}

console.log('=== Testing V2 Endless Floors 1..55 (All 6 Tiers, 10 Mechanics) ===');
let totalMs = 0, maxMs = 0, maxFloor = 0;
const weakFloors = [];

for (let floor = 1; floor <= 55; floor++) {
  const t0 = performance.now();
  const lvl = Engine.generateLevel({ floor, seed: 'SANCTUM' });
  const dt = performance.now() - t0;
  totalMs += dt;
  if (dt > maxMs) { maxMs = dt; maxFloor = floor; }
  verifyPlaythrough(lvl);

  const a = lvl.analysis;
  const plan = Engine.getFloorPlan(floor);
  const flags = [];
  if ((plan.cfg.keys || 0) > 0 && a.keysCollected === 0) flags.push('NO_KEY');
  if (plan.cfg.phase && a.phaseFlips === 0) flags.push('NO_PHASE');
  if (plan.cfg.portals && a.portalsUsedCount === 0) flags.push('NO_PORTAL');
  if (plan.cfg.ice && a.iceSlides < 2) flags.push('LOW_ICE');
  if ((plan.cfg.blocks || 0) > 0 && a.blockPushes < 2) flags.push('LOW_BLK');
  if ((plan.cfg.crumble || 0) > 0 && a.crumblesBroken < 2) flags.push('LOW_CRUMBLE');
  if (plan.cfg.spring && a.springJumps < 1) flags.push('NO_SPRING');
  if (plan.cfg.parity && a.parityCrossed < 1) flags.push('NO_PARITY');
  if ((plan.cfg.torches || 0) > 0 && a.torchesLit < lvl.torches.length) flags.push('LOW_TORCH');
  if (flags.length) weakFloors.push({ floor, title: lvl.title, flags });

  if (floor <= 20 || floor % 5 === 0) {
    console.log(
      `F${String(floor).padStart(2, '0')} [${lvl.tier.rank}] ${lvl.w}x${lvl.h} ${lvl.title.padEnd(11)} ` +
      `par=${String(lvl.parSteps).padStart(3)} ` +
      `k=${a.keysCollected} sw=${a.phaseFlips} 1w=${a.oneWaysUsed} pt=${a.portalsUsedCount} ice=${a.iceSlides} ` +
      `blk=${a.blockPushes} cr=${a.crumblesBroken} sp=${a.springJumps} pr=${a.parityCrossed} tr=${a.torchesLit} ` +
      `(${dt.toFixed(1)}ms) ${flags.join(',')}`
    );
  }
}

console.log(`Floors 1..55 passed! Avg=${(totalMs / 55).toFixed(1)}ms, Max=${maxMs.toFixed(1)}ms (F${maxFloor})`);
console.log('Weak floors:', weakFloors);

console.log('\n=== Testing Custom Presets & New Mechanics ===');
const customs = [
  { name: 'Crumble+Spring 11', size: 11, crumble: 5, spring: true, keys: 1 },
  { name: 'Parity+Ice 11', size: 11, parity: true, ice: true },
  { name: 'Torches+Phase 13', size: 13, torches: 3, phase: true, oneway: true },
  { name: 'Parity+Portals 13', size: 13, parity: true, portals: true, keys: 1 },
  { name: 'Master Kitchen Sink 15', size: 15, keys: 2, phase: true, oneway: true, crumble: 4, spring: true, torches: 2 }
];
for (const cfg of customs) {
  const t0 = performance.now();
  const lvl = Engine.generateLevel({ floor: 1, seed: cfg.name, customCfg: cfg });
  const dt = performance.now() - t0;
  verifyPlaythrough(lvl);
  console.log(`Custom [${cfg.name}]: par=${lvl.parSteps} (${dt.toFixed(1)}ms) mechs=${lvl.mechanics.join(',')}`);
}

console.log('\n=== Testing Multi-Seed Stress (3 seeds x 30 floors = 90 levels) ===');
let ok = 0;
for (const seed of ['AETHER-202', 'LUNAR-88', 'RUNIC-404']) {
  for (let f = 1; f <= 30; f++) {
    const lvl = Engine.generateLevel({ floor: f, seed });
    verifyPlaythrough(lvl);
    ok++;
  }
}
console.log(`Multi-seed stress OK: ${ok}/${ok} verified 100% solvable!`);

console.log('\n=== Testing MZ2 Encode/Decode + DescribeTile ===');
const sample = Engine.generateLevel({ floor: 14, seed: 'WORKSHOP_V2' });
const code = Engine.encodeCustomLevel(sample);
const dec = Engine.decodeCustomLevel(code);
assert.ok(dec && dec.solvable);
assert.deepEqual(Array.from(dec.grid), Array.from(sample.grid));
assert.equal(dec.parSteps, sample.parSteps);
const desc = Engine.describeTile(sample, Engine.initialState(sample), sample.exit);
assert.ok(desc && desc.name.includes('出口'));
console.log(`Encode/Decode + Inspector OK! code=${code.slice(0, 26)}... par=${dec.parSteps}`);
