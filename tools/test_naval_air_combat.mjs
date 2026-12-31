#!/usr/bin/env node
// Node ESM unit & integration tests for Flight (FVII7, V-9 Wraith, ARH-66 Phantom),
// Naval Combat & Organic AI, AAA Combat Feel, Infantry Tactics, and Day 626 Save Compatibility.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

// Mirror js/game/ into a temp dir with {"type":"module"} so pure-JS ESM modules load cleanly in Node
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mars-combat-test-'));
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ type: 'module' }));
for (const f of ['combatfx.js', 'infantrytactics.js', 'flight.js', 'navalcombat.js']) {
  fs.copyFileSync(path.join(ROOT, 'js', 'game', f), path.join(tmp, f));
}

const fx = await import(pathToFileURL(path.join(tmp, 'combatfx.js')).href);
const inf = await import(pathToFileURL(path.join(tmp, 'infantrytactics.js')).href);
const fl = await import(pathToFileURL(path.join(tmp, 'flight.js')).href);
const nv = await import(pathToFileURL(path.join(tmp, 'navalcombat.js')).href);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running MARS Naval, Air & AAA Combat Tests...');

// 0. Zero Math.random in our new sim modules
test('Zero Math.random in simulation modules', () => {
  for (const f of ['combatfx.js', 'infantrytactics.js', 'flight.js', 'navalcombat.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'game', f), 'utf8');
    assert.equal(/Math\.random\s*\(/.test(src), false, `Found Math.random in ${f}`);
  }
});

// 1. Fixed-wing FVII7 takeoff, climb, stall, and ceiling density lapse
test('FVII7 fixed-wing runway acceleration, takeoff rotation, and climb', () => {
  const ac = fl.createAircraftState('fvii7', { airborne: false });
  assert.equal(ac.onGround, true);
  // Full afterburner takeoff roll for 10 seconds, rotating once above rotSpeed
  for (let i = 0; i < 600; i++) {
    const pCmd = ac.speed >= 65 ? (ac.pitch < 0.2 ? 0.55 : 0) : 0;
    fl.stepFixedWing(ac, { throttleSet: 1.0, afterburner: true, pitch: pCmd }, 1 / 60);
  }
  assert.equal(ac.onGround, false, 'FVII7 should lift off runway');
  assert.ok(ac.y > 20, `Expected altitude > 20m, got ${ac.y}`);
  assert.ok(ac.speed > 75, `Expected speed > 75m/s, got ${ac.speed}`);
});

test('Fixed-wing stall detection & service ceiling density lapse', () => {
  const ac = fl.createAircraftState('fvii7', { airborne: true, y: 400 });
  ac.vx = 0; ac.vy = 0; ac.vz = 32; // well below 64 m/s stall speed
  fl.stepFixedWing(ac, { throttleSet: 0.0, pitch: 0.8 }, 1 / 60);
  assert.equal(ac.stalled, true, 'Should detect stall below stallSpeed');
  assert.ok(fl.airDensity(15000) < fl.airDensity(0) * 0.25, 'Air density must lapse with altitude');
});

test('V-9 Wraith stealth RCS drops radar signature & spikes when bomb bay opens', () => {
  const w = fl.createAircraftState('wraith', { airborne: true });
  const rcsClosed = fl.computeStealthRcs(w);
  assert.ok(rcsClosed <= 0.1, `Expected ultra-low RCS <= 0.10, got ${rcsClosed}`);
  w.bayOpen = true;
  w.roll = 0.8;
  const rcsOpen = fl.computeStealthRcs(w);
  assert.ok(rcsOpen > rcsClosed + 0.45, 'Opening bomb bay & banking must spike RCS');
});

test('Air-to-air target lock-on acquisition', () => {
  const ac = fl.createAircraftState('fvii7', { airborne: true, x: 0, y: 200, z: 0 });
  const targets = [{ id: 't1', alive: true, x: 0, y: 200, z: 500 }];
  for (let i = 0; i < 90; i++) fl.stepLockOn(ac, targets, 1 / 60);
  assert.equal(ac.lockTargetId, 't1');
  assert.ok(ac.lockProgress >= 0.95, `Expected full lock, got ${ac.lockProgress}`);
});

// 2. ARH-66 Phantom Helicopter: collective, cyclic, pedals, IGE, ETL, VRS, Auto-Hover
test('ARH-66 Phantom helicopter takeoff, Ground Effect (IGE), and Auto-Hover', () => {
  const hLow = fl.createAircraftState('phantom', { airborne: false, y: 2.0 });
  fl.stepHelicopter(hLow, { collectiveSet: 0.72 }, 1 / 60);
  assert.equal(hLow.inGroundEffect, true, 'IGE must be active near ground');

  const hHigh = fl.createAircraftState('phantom', { airborne: true, y: 120, vz: 0 });
  fl.stepHelicopter(hHigh, { collectiveSet: 0.72 }, 1 / 60);
  assert.equal(hHigh.inGroundEffect, false, 'IGE must not be active at 120m');
  assert.ok(hLow.vy > hHigh.vy, 'IGE cushion must yield greater vertical acceleration near ground');

  // Auto-hover damps horizontal drift
  const hHov = fl.createAircraftState('phantom', { airborne: true, y: 60, vx: 12, vz: 10 });
  hHov.autoHover = true;
  for (let i = 0; i < 180; i++) fl.stepHelicopter(hHov, { pitch: 0, roll: 0, yaw: 0 }, 1 / 60);
  assert.ok(Math.hypot(hHov.vx, hHov.vz) < 2.0, 'Auto-hover must damp horizontal velocity');
});

test('ARH-66 Phantom ETL and Vortex Ring State (VRS) detection', () => {
  const hEtl = fl.createAircraftState('phantom', { airborne: true, y: 80, vz: 18 });
  fl.stepHelicopter(hEtl, { collectiveSet: 0.6 }, 1 / 60);
  assert.equal(hEtl.inETL, true, 'ETL must engage above 8 m/s horizontal speed');

  const hVrs = fl.createAircraftState('phantom', { airborne: true, y: 120, vx: 0, vy: -5.5, vz: 1.0 });
  fl.stepHelicopter(hVrs, { collectiveSet: 0.55 }, 1 / 60);
  assert.equal(hVrs.inVRS, true, 'VRS must trigger on rapid low-speed descent with power applied');
});

// 3. Naval Combat: Ballistics, Damage Control (NSTM Ch. 079), Organic State-Driven AI
test('Naval gunnery ballistics (drag + gravity) and lead solver', () => {
  const sol = nv.solveBallisticLead(0, 0, 0, 500, 15, 0);
  assert.ok(sol.tof > 2.0 && sol.tof < 3.5, `Expected realistic TOF ~2.3s, got ${sol.tof}`);
  assert.ok(sol.leadX > 25, 'Lead point must anticipate moving target');
  const sh = { x: 0, y: 5, z: 0, vx: 0, vy: 25, vz: 230, life: 8 };
  const spd0 = Math.hypot(sh.vx, sh.vy, sh.vz);
  nv.stepBallisticShell(sh, 0.5);
  assert.ok(Math.hypot(sh.vx, sh.vy, sh.vz) < spd0, 'Aerodynamic drag must slow shell');
});

test('Naval NSTM Ch. 079 Damage Control (Fire, Flooding, Repair Party)', () => {
  const sim = nv.createNavalSim(1234);
  const p = sim.player;
  nv.applyNavalDamage(sim, p, 120, 'torp', 'ffg_1');
  nv.applyNavalDamage(sim, p, 100, 'missile', 'cg_1');
  assert.ok(p.flooding > 30, 'Torpedo hit must cause flooding');
  assert.ok(p.fire > 25, 'Missile hit must cause fire');
  const fire0 = p.fire, flood0 = p.flooding, hull0 = p.hull;
  assert.equal(nv.activateDamageControl(p), true);
  for (let i = 0; i < 120; i++) nv.stepNavalSim(sim, 1 / 60);
  assert.ok(p.fire < fire0, 'Repair Party must extinguish fire');
  assert.ok(p.flooding < flood0, 'Repair Party must pump flooding');
  assert.ok(p.hull > hull0, 'Repair Party must restore hull integrity');
});

test('Naval organic AI evades incoming missile and disengages when heavily damaged', () => {
  const sim = nv.createNavalSim(5555);
  const foe = sim.ships[1];
  // Spawn incoming player missile within 200m of foe
  sim.projectiles.push({ kind: 'missile', side: 0, ownerId: 'player_ddg', x: foe.x, y: 10, z: foe.z - 150, vx: 0, vy: 0, vz: 120, life: 10, damage: 200, targetId: foe.id });
  nv.stepNavalAI(sim, foe, 0.05);
  assert.equal(foe.aiState, 'EVADE_INCOMING', 'Enemy AI must organically evade incoming missile');

  // Clear threat & drop enemy hull to 20% -> must disengage & activate DC
  sim.projectiles.length = 0;
  foe.hull = foe.hullMax * 0.2;
  nv.stepNavalAI(sim, foe, 0.05);
  assert.equal(foe.aiState, 'DISENGAGE_REPAIR', 'Critically damaged enemy must disengage to repair');
});

// 4. AAA Combat Feel & Infantry Cover / Squad Tactics (FM 3-21.8)
test('AAA Combat Feel: trauma-squared shake, spring recoil, hit marker & kill streak', () => {
  const st = fx.createCombatFeelState(99);
  fx.addTrauma(st, 0.8);
  fx.addRecoil(st, 0.25);
  fx.recordCombatEvent(st, 'kill', 'Hostile Frigate', 200);
  fx.recordCombatEvent(st, 'kill', 'Hostile Corvette', 200);
  assert.equal(st.kills, 2);
  assert.equal(st.streak, 2);
  fx.stepCombatFeel(st, 0.05);
  assert.ok(Math.abs(st.shakeX) > 0 || Math.abs(st.shakeY) > 0, 'Trauma must drive camera shake');
  assert.ok(st.trauma < 0.8, 'Trauma must decay over time');
});

test('Infantry snap-to-cover, peek exposure, and FM 3-21.8 bounding overwatch squad tactics', () => {
  const cov = inf.createCoverState();
  const nodes = [{ x: 10, z: 10, kind: 'sandbag', nx: 0, nz: 1 }];
  const snap = inf.toggleSnapCover(cov, 11, 11, nodes);
  assert.equal(snap.snapped, true);
  assert.ok(inf.coverExposureFactor(cov) < 0.3, 'Tucked in cover must cut exposure >70%');
  inf.stepCoverPeek(cov, 1, 0.1);
  assert.ok(inf.coverExposureFactor(cov) > 0.5 && inf.coverExposureFactor(cov) < 0.7, 'Peeking must expose more than tucked');

  const sq = inf.createSquadSim(42, nodes);
  const a = inf.addFireteam(sq, { id: 'alpha', side: 0, x: 0, z: 0, buddyId: 'bravo' });
  const b = inf.addFireteam(sq, { id: 'bravo', side: 0, x: 12, z: 0, buddyId: 'alpha' });
  const e = inf.addFireteam(sq, { id: 'foe1', side: 1, x: 0, z: 80 });
  a.state = 'SUPPRESS'; a.stateTimer = 4;
  b.stateTimer = 0;
  inf.stepSquadTactics(sq, 0.05);
  assert.ok(b.state === 'FLANK' || b.state === 'BOUND_OVERWATCH', `Buddy should flank/bound while Alpha suppresses, got ${b.state}`);
  inf.applySuppression(e, 85);
  inf.stepSquadTactics(sq, 0.05);
  assert.equal(e.state, 'PINNED', 'Heavy suppression must pin fireteam');
});

// 5. Rank Gating & Dominic Day 626 Save Compatibility
test('Rank gating & Dominic Day 626 save compatibility', () => {
  const savePath = process.env.TEST_SAVE_PATH;
  if (savePath && fs.existsSync(savePath)) {
    const raw = JSON.parse(fs.readFileSync(savePath, 'utf8'));
    assert.equal(raw.day, 626, 'Save must remain on Day 626');
    const G = { career: { s: raw.career || raw }, isHead: (raw.career?.office || raw.office) === 'sov' };
    assert.equal(fl.canFlyAircraft(G, 'fvii7').ok, true, 'Day 626 Dominic must clear FVII7');
    assert.equal(fl.canFlyAircraft(G, 'wraith').ok, true, 'Day 626 Dominic must clear V-9 Wraith');
    assert.equal(fl.canFlyAircraft(G, 'phantom').ok, true, 'Day 626 Dominic must clear ARH-66 Phantom');
    assert.equal(nv.canCommandWarship(G).ok, true, 'Day 626 Dominic must clear Warship Command');
  }
  // Civilian must be properly gated
  const Gciv = { career: { s: { office: null, military: { you: null } } }, isHead: false };
  assert.equal(fl.canFlyAircraft(Gciv, 'fvii7').ok, false, 'Civilian must be gated from FVII7');
  assert.equal(fl.canFlyAircraft(Gciv, 'phantom').ok, false, 'Civilian must be gated from ARH-66 Phantom');
  assert.equal(nv.canCommandWarship(Gciv).ok, false, 'Civilian must be gated from Warship Command');
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`ALL ${passed} TESTS PASSED.`);
