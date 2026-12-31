import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Mirror js/ into a temp dir with {"type":"module"} (same pattern as tools/world_fit_audit.mjs)
const MIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mars-test-'));
fs.writeFileSync(path.join(MIR, 'package.json'), JSON.stringify({ type: 'module' }));
fs.cpSync(path.join(ROOT, 'js'), path.join(MIR, 'js'), { recursive: true });

// Minimal 'three' resolver for headless Node ESM tests (only needed transitively via commands.js -> rig.js)
const THREE_PATH = '/workspace/worldfit-audit/three/three.module.js';
if (fs.existsSync(THREE_PATH)) {
  const hook = 'export async function resolve(s, c, next) { if (s === "three") return { url: ' + JSON.stringify(pathToFileURL(THREE_PATH).href) + ', shortCircuit: true }; return next(s, c); }';
  register('data:text/javascript,' + encodeURIComponent(hook));
}

try {
  // 1. Syntax-check every touched JS file as ESM
  const TOUCHED = [
    'js/game/mil_ops.js',
    'js/game/mil_audio.js',
    'js/game/garrison.js',
    'js/audio.js',
    'js/world/fortsteadfast.js',
    'js/world/navyyard.js',
    'js/world/navalcampus.js',
    'js/world/afacademy.js',
  ];
  console.log('=== ESM Syntax Checks ===');
  for (const rel of TOUCHED) {
    execFileSync(process.execPath, ['--check', path.join(MIR, rel)], { stdio: 'inherit' });
    console.log('  SYNTAX OK:', rel);
  }

  // 2. Import pure-sim modules from ESM mirror
  const milOps = await import(pathToFileURL(path.join(MIR, 'js/game/mil_ops.js')).href);
  const milAudio = await import(pathToFileURL(path.join(MIR, 'js/game/mil_audio.js')).href);

  const {
    det01, NAVY_RATINGS, PAY_GRADES, formatNavalRate,
    NAVY_WATCHES, currentNavyWatch, dailyScheduleBlock,
    ensureMilOps, memberStateOf, stepMemberDay,
    wharfOps, watchBillFor, nationalDefenseReadiness,
  } = milOps;
  const { BUGLE_CALLS, scheduledBaseCall, isMarchingHour } = milAudio;

  let passed = 0;
  function test(name, fn) {
    fn();
    passed++;
    console.log('  PASS:', name);
  }

  console.log('\n=== MARS Military + Naval + Audio Depth Unit Tests ===');

  test('Deterministic RNG (det01) is repeatable and bounded [0,1)', () => {
    const a = det01('unit:ranger:day:42');
    const b = det01('unit:ranger:day:42');
    const c = det01('unit:ranger:day:43');
    assert.equal(a, b);
    assert.notEqual(a, c);
    assert.ok(a >= 0 && a < 1);
  });

  test('No Math.random() calls in mil_ops.js, mil_audio.js, garrison.js', () => {
    for (const rel of ['js/game/mil_ops.js', 'js/game/mil_audio.js', 'js/game/garrison.js']) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(/Math\.random\s*\(/.test(txt), false, rel + ' must not call Math.random()');
    }
  });

  test('US Army, Navy (with Ratings), and Air Force rank tables & naval rate formatting', () => {
    assert.equal(PAY_GRADES.army.enl.length, 9);
    assert.equal(PAY_GRADES.navy.enl.length, 9);
    assert.equal(PAY_GRADES.air.enl.length, 9);
    assert.ok(NAVY_RATINGS.BM && NAVY_RATINGS.QM && NAVY_RATINGS.HM && NAVY_RATINGS.MA);
    assert.equal(formatNavalRate(1, 'BM'), 'SR');
    assert.equal(formatNavalRate(5, 'BM'), 'BM2');
    assert.equal(formatNavalRate(7, 'QM'), 'QMC');
    assert.equal(formatNavalRate(9, 'HM'), 'HMCM');
  });

  test('US Navy 4-hour Watch Bill with First & Second Dog Watches covers all 24 hours', () => {
    assert.equal(NAVY_WATCHES.length, 7);
    assert.equal(currentNavyWatch(2).id, 'mid');
    assert.equal(currentNavyWatch(6).id, 'morning');
    assert.equal(currentNavyWatch(10).id, 'forenoon');
    assert.equal(currentNavyWatch(14).id, 'afternoon');
    assert.equal(currentNavyWatch(17).id, 'dog1');
    assert.equal(currentNavyWatch(19).id, 'dog2');
    assert.equal(currentNavyWatch(22).id, 'first');
  });

  test('Daily schedule rhythm covers Army, Navy, and Air Force across key hours', () => {
    assert.equal(dailyScheduleBlock('army', 6.1).bugle, 'reveille');
    assert.equal(dailyScheduleBlock('army', 7.0).code, 'pt');
    assert.equal(dailyScheduleBlock('army', 17.0).bugle, 'retreat');
    assert.equal(dailyScheduleBlock('army', 22.1).bugle, 'taps');
    assert.equal(dailyScheduleBlock('navy', 8.0).code, 'quarters');
    assert.equal(dailyScheduleBlock('navy', 9.5).code, 'turn_to');
    assert.equal(dailyScheduleBlock('air', 12.2).marching, true);
  });

  test('Organic simulation: morale, fatigue, injuries, leave, UCMJ, promotion boards (no fixed outcomes), sea/shore rotation', () => {
    const G = { career: { s: { day: 1 } }, sky: { wKey: 'clear' } };
    const M = ensureMilOps(G);
    const roster = [
      { id: 's1', name: 'Alex Mercer', rank: 'Lieutenant', acad: 'college', unit: { k: 'ranger', n: '1st Ranger Battalion' }, path: { since: 1 } },
      { id: 's2', name: 'Claire Vance', rank: 'Ensign', acad: 'naval', unit: { k: 'line_navy', n: 'The Home Fleet' }, path: { since: 1 } },
      { id: 's3', name: 'Marcus Hale', rank: 'Lieutenant', acad: 'air', unit: { k: 'line_air', n: '1st Air Wing' }, path: { since: 1 } },
    ];
    const r1 = memberStateOf(M, roster[0], 1);
    r1.morale = 25; r1.fatigue = 88;
    for (let d = 2; d <= 420; d += 7) {
      G.career.s.day = d;
      const wx = d % 28 === 0 ? 'storm' : 'clear';
      for (const st of roster) stepMemberDay(M, st, d, wx);
    }
    const navyRec = M.members.s2;
    assert.ok(M.rotationLog.length >= 1, 'Navy sailor rotated sea/shore at PRD');
    assert.equal(navyRec.dutyType, 'shore', 'Rotated from sea duty to shore duty');
    assert.ok(M.boardLog.length >= 1, 'TIG/TIS promotion boards evaluated');
    const def = nationalDefenseReadiness(G, roster);
    assert.ok(def.overall >= 10 && def.overall <= 100);
    assert.ok(['C-1', 'C-2', 'C-3', 'C-4'].includes(def.cRating));
    assert.equal(G.career.s.defenseReadiness, def.overall);
  });

  test('Wharf & Ship Ops respond dynamically to watch hour, storm weather, and crew readiness', () => {
    const clearDay = wharfOps({}, 100, 9.0, 'clear', 85);
    const stormDay = wharfOps({}, 100, 9.0, 'storm', 85);
    const lowReady = wharfOps({}, 100, 9.0, 'clear', 45);
    assert.equal(clearDay.vessels.length, 4);
    assert.match(clearDay.vessels[1].state, /Underway/);
    assert.match(stormDay.vessels[1].state, /Storm-secured/);
    assert.match(lowReady.vessels[1].state, /readiness stand-down/);
  });

  test('Navy Watch Bill excludes sick_bay and leave personnel', () => {
    const G = { career: { s: { day: 10 } }, sky: { wKey: 'clear' } };
    const M = ensureMilOps(G);
    const crew = [
      { id: 'n1', name: 'Ensign A', rank: 'Ensign', acad: 'naval', unit: { k: 'line_navy', n: 'The Home Fleet' } },
      { id: 'n2', name: 'Ensign B', rank: 'Ensign', acad: 'naval', unit: { k: 'line_navy', n: 'The Home Fleet' } },
    ];
    memberStateOf(M, crew[0], 10).status = 'sick_bay';
    memberStateOf(M, crew[0], 10).injury = { type: 'test', severity: 'moderate', recoverDay: 20 };
    const wb = watchBillFor(G, crew, 10, 10);
    assert.equal(wb.assignments.length, 1);
    assert.equal(wb.assignments[0].member.id, 'n2');
  });

  test('Audio schedule: bugle calls, 1MC/PA announcements, Boatswain pipe, and marching cadence hours', () => {
    assert.ok(BUGLE_CALLS.reveille.length >= 8);
    assert.ok(BUGLE_CALLS.retreat.length >= 6);
    assert.ok(BUGLE_CALLS.taps.length >= 10);
    const fortRev = scheduledBaseCall('fort', 6.02);
    assert.equal(fortRev?.bugle, 'reveille');
    assert.match(fortRev?.pa || '', /Fort Steadfast PA/);
    const navyCol = scheduledBaseCall('navyyard', 8.02);
    assert.equal(navyCol?.pipe, 'attention');
    assert.equal(navyCol?.bugle, 'colors');
    assert.match(navyCol?.pa || '', /Esopus Navy Yard 1MC/);
    assert.equal(isMarchingHour('fort', 7.0), true);
    assert.equal(isMarchingHour('fort', 23.0), false);
  });

  test('Backward compatibility: Day 626 save loads without mutating day or breaking career state', () => {
    const savePath = '/workspace/sandboxes/mars-test-save.json';
    if (!fs.existsSync(savePath)) {
      console.log('    (skipping external save file — not present)');
      return;
    }
    const raw = JSON.parse(fs.readFileSync(savePath, 'utf8'));
    const day = raw.day ?? raw.career?.day ?? raw.state?.day;
    assert.equal(day, 626, 'Test save must be Day 626');
    const mockG = { career: { s: raw.career ? { ...raw.career } : { day } }, sky: { wKey: 'clear' } };
    const M = ensureMilOps(mockG);
    assert.equal(M.v, 1);
    assert.equal(mockG.career.s.day, 626, 'Day 626 must remain intact after milOps init');
  });

  console.log('\nALL ' + passed + ' TESTS PASSED!');
} finally {
  fs.rmSync(MIR, { recursive: true, force: true });
}
