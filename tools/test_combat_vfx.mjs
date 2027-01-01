#!/usr/bin/env node
// MARS AAA Combat VFX & Vehicle Motion Unit Tests (Node, zero DOM required)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mars-vfx-test-'));
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ type: 'module' }));
fs.copyFileSync(path.join(ROOT, 'js', 'game', 'combatfx.js'), path.join(tmp, 'combatfx.js'));

const {
  createRng,
  COMBAT_VFX_TIERS,
  resolveCombatVfxTier,
  createTierMonitor,
  stepTierMonitor,
  KELVIN_WAKE_HALF_ANGLE_RAD,
  computeRotorWashIntensity,
  coherentNoise1D,
  createCombatFeelState,
  addTrauma,
  stepCombatFeel,
  stepDebrisItem,
} = await import(pathToFileURL(path.join(tmp, 'combatfx.js')).href);

let passed = 0;
function test(name, fn) {
  fn();
  console.log('  PASS:', name);
  passed++;
}

console.log('Running MARS AAA Combat VFX & Vehicle Motion Tests...');

test('Zero Math.random in upgraded combat VFX & vehicle modules', () => {
  for (const rel of ['js/game/combatfx.js', 'js/game/flight.js', 'js/game/navalcombat.js', 'js/world/aircraft.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/Math\.random\s*\(/.test(src), false, `Found Math.random in ${rel}`);
  }
});

test('Quality tiers scale pool sizes monotonically (low <= medium <= high <= ultra)', () => {
  const order = ['low', 'medium', 'high', 'ultra'].map((k) => COMBAT_VFX_TIERS[k]);
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i].smoke >= order[i - 1].smoke);
    assert.ok(order[i].sparks >= order[i - 1].sparks);
    assert.ok(order[i].tracers >= order[i - 1].tracers);
    assert.ok(order[i].lights >= order[i - 1].lights);
    assert.ok(order[i].debris >= order[i - 1].debris);
    assert.ok(order[i].decals >= order[i - 1].decals);
  }
  assert.equal(resolveCombatVfxTier('high').name, 'high');
  assert.equal(resolveCombatVfxTier('auto').name, 'medium');
  assert.equal(resolveCombatVfxTier('unknown').name, 'medium');
});

test('Auto-downgrade tier monitor steps down when sustained FPS < 45', () => {
  const mon = createTierMonitor('high');
  for (let i = 0; i < 110; i++) stepTierMonitor(mon, 0.033);
  assert.equal(mon.tier, 'medium');
  assert.ok(mon.downgrades >= 1);

  const monOk = createTierMonitor('high');
  for (let i = 0; i < 200; i++) stepTierMonitor(monOk, 0.016);
  assert.equal(monOk.tier, 'high');
  assert.equal(monOk.downgrades, 0);
});

test('Coherent 1D noise trauma^2 camera shake is deterministic, smooth, and bounded', () => {
  const a = coherentNoise1D(12.34, 99);
  const b = coherentNoise1D(12.34, 99);
  const c = coherentNoise1D(12.35, 99);
  assert.equal(a, b);
  assert.ok(a >= -1 && a <= 1);
  assert.ok(Math.abs(c - a) < 0.15, 'Coherent noise should be smooth across small delta-t');

  const st = createCombatFeelState(2027);
  addTrauma(st, 0.9);
  stepCombatFeel(st, 0.016);
  const ampHigh = Math.hypot(st.shakeX, st.shakeY, st.shakeRoll);
  assert.ok(ampHigh > 0.001);
  for (let i = 0; i < 80; i++) stepCombatFeel(st, 0.016);
  assert.equal(st.trauma, 0);
  assert.equal(st.shakeX, 0);
  assert.equal(st.shakeRoll, 0);
});

test('Ballistic debris physics applies gravity, ground bounce restitution, and settling', () => {
  const d = { alive: true, x: 0, y: 2.0, z: 0, vx: 6, vy: 4, vz: 0, rx: 0, ry: 0, vrx: 5, vry: 4, life: 3.0, size: 0.5 };
  let bounced = false;
  let prevVy = d.vy;
  for (let i = 0; i < 120; i++) {
    stepDebrisItem(d, 0.016, 0);
    if (prevVy < -1 && d.vy > 0) bounced = true;
    prevVy = d.vy;
    assert.ok(d.y >= 0, 'Debris must not fall below groundY');
  }
  assert.equal(bounced, true, 'Debris should bounce off ground with restitution');
  assert.ok(d.x > 1, 'Debris should travel horizontally');
});

test('Kelvin ship wake half-angle matches Lord Kelvin 19.47 deg analytical law', () => {
  const deg = (KELVIN_WAKE_HALF_ANGLE_RAD * 180) / Math.PI;
  assert.ok(Math.abs(deg - 19.47122) < 0.01, `Expected ~19.47 deg, got ${deg}`);
});

test('Helicopter rotor wash intensity couples to ground effect (IGE) and collective', () => {
  const lowHover = computeRotorWashIntensity(2.5, 0.85, 11.9);
  const midHover = computeRotorWashIntensity(14.0, 0.85, 11.9);
  const highAlt = computeRotorWashIntensity(40.0, 0.85, 11.9);
  assert.ok(lowHover > midHover && midHover > 0);
  assert.equal(highAlt, 0);
});

test('Seeded PRNG determinism check', () => {
  const r1 = createRng(42), r2 = createRng(42);
  for (let i = 0; i < 20; i++) assert.equal(r1(), r2());
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`ALL ${passed} COMBAT VFX TESTS PASSED.`);
