#!/usr/bin/env node
// World-fit audit: builds the real 3D world headlessly in Node (Capitol + city + campus overhaul + academy exec wings),
// then checks building footprints, roads, water, doorways/spots, foundations, field scatter and prompt zones.
//
//   node tools/world_fit_audit.mjs [--three <dir with three.module.js and jsm/>] [--json out.json]
//
// The game's .js files are ES modules without a package.json "type", so the script mirrors js/ into a temp dir with
// {"type":"module"} and resolves the browser import-map names 'three' / 'three/addons/' to a local three install.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const THREE_DIR = path.resolve(arg('--three', process.env.THREE_DIR || '/workspace/worldfit-audit/three'));
const UNHQ = arg('--unhq', '/workspace/sandboxes/neptune-un-hq/js/world/unhq.js');

// ---- DOM stubs (canvas textures, localStorage)
const ctx = new Proxy({}, { get(t, k) {
  if (k === 'getImageData' || k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)), width: w, height: h });
  if (k === 'measureText') return () => ({ width: 10 });
  if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
  return typeof k === 'string' ? (t[k] ?? (() => {})) : undefined; }, set(t, k, v) { t[k] = v; return true; } });
const mkCanvas = () => ({ width: 300, height: 150, style: {}, getContext: () => ctx, toDataURL: () => 'data:,', addEventListener() {}, removeEventListener() {} });
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
globalThis.document = { createElement: (t) => (t === 'canvas' ? mkCanvas() : { style: {}, appendChild() {}, setAttribute() {}, getContext: () => ctx, addEventListener() {} }), createElementNS: () => mkCanvas(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: { appendChild() {}, style: {} }, documentElement: { style: {} }, addEventListener() {}, fonts: { load: async () => [], ready: Promise.resolve() }, head: { appendChild() {} } };
globalThis.window = globalThis;

// ---- mirror + resolver
const MIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worldfit-'));
fs.cpSync(path.join(ROOT, 'js'), path.join(MIR, 'js'), { recursive: true });
fs.writeFileSync(path.join(MIR, 'package.json'), '{"type":"module"}');
for (const d of ['assets', 'data', 'vendor']) if (fs.existsSync(path.join(ROOT, d))) fs.symlinkSync(path.join(ROOT, d), path.join(MIR, d));
const loader = `export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(THREE_DIR, 'three.module.js')).href)}, shortCircuit: true };
  if (spec.startsWith('three/addons/')) return { url: ${JSON.stringify(pathToFileURL(path.join(THREE_DIR, 'jsm')).href + '/')} + spec.slice(13), shortCircuit: true };
  return next(spec, ctx); }`;
register('data:text/javascript,' + encodeURIComponent(loader));
const THREE = await import(pathToFileURL(path.join(THREE_DIR, 'three.module.js')).href);
const { Physics } = await import(pathToFileURL(path.join(MIR, 'js/physics.js')).href);
const { Builder } = await import(pathToFileURL(path.join(MIR, 'js/world/kit.js')).href);
const { buildMaterials } = await import(pathToFileURL(path.join(MIR, 'js/world/materials.js')).href);
const { buildCapitol } = await import(pathToFileURL(path.join(MIR, 'js/world/capitol.js')).href);
const { buildCity } = await import(pathToFileURL(path.join(MIR, 'js/world/city.js')).href);

const M = buildMaterials();
const phys = new Physics();
const B = new Builder(phys, M);
const cap = buildCapitol(B, M, 541, {});
const city = buildCity(B, M, null);
try { const { buildCampusOverhaul } = await import(pathToFileURL(path.join(MIR, 'js/world/campuscape.js')).href); buildCampusOverhaul(B, city); } catch (e) { console.warn('campus overhaul', e.message); }
try { const AE = await import(pathToFileURL(path.join(MIR, 'js/world/academyexec.js')).href); AE.buildAcademyExec(B, city); } catch (e) { console.warn('academy exec', e.message); }

const cols = phys.cols;
const geos = [];
for (const [mat, secs] of B.buckets) for (const [, arr] of secs) for (const g of arr) { g.computeBoundingBox(); const b = g.boundingBox; geos.push({ mat, x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z }); }
const inst = [];
for (const [k, v] of B.inst) for (const m of v.list) { const p = new THREE.Vector3(); p.setFromMatrixPosition(m); inst.push({ k, x: p.x, y: p.y, z: p.z }); }
const f = (n) => (+n).toFixed(1);
const rect = (c) => `x[${f(c.x0)},${f(c.x1)}] z[${f(c.z0)},${f(c.z1)}]`;
const ov = (a, b) => [Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)];
const report = {};

// ---- 1. major footprints: declared rooms + compounds
const rooms = B.rooms;
console.log('== Major rooms / compounds (footprints)');
for (const r of rooms) console.log(`  ${r.key.padEnd(24)} ${r.indoor ? 'in ' : 'out'} ${rect(r)} y0 ${f(r.y0)}  ${r.name}`);

// ---- 2. building vs building: indoor ground-floor rooms that partially overlap (containment = nested rooms, allowed)
const contains = (a, b) => a.x0 <= b.x0 + 0.01 && a.x1 >= b.x1 - 0.01 && a.z0 <= b.z0 + 0.01 && a.z1 >= b.z1 - 0.01;
const bldRooms = rooms.filter((r) => r.indoor && r.y0 < 4);
const bb = [];
for (let i = 0; i < bldRooms.length; i++) for (let j = i + 1; j < bldRooms.length; j++) {
  const a = bldRooms[i], b = bldRooms[j];
  const [ox, oz] = ov(a, b);
  if (ox <= 0.5 || oz <= 0.5) continue;   // shared wall band between adjoining rooms of one building
  if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) <= 0.05) continue;
  if (contains(a, b) || contains(b, a)) continue;
  bb.push(`${a.key} <> ${b.key} overlap ${f(ox)} x ${f(oz)}`);
}
// solid wall volumes of different buildings crossing (ignore corner joints <= 1 m in either axis and nested solids)
const W = cols.filter((c) => ['wall', 'building'].includes(c.tag) && c.y1 > 1.0 && c.y0 < 3);
// connected components: walls that touch belong to one structure
const par = W.map((_, i) => i);
const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
const touch = (a, b) => a.x0 <= b.x1 + 0.35 && b.x0 <= a.x1 + 0.35 && a.z0 <= b.z1 + 0.35 && b.z0 <= a.z1 + 0.35 && a.y0 <= b.y1 + 0.5 && b.y0 <= a.y1 + 0.5;
for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) if (touch(W[i], W[j])) par[find(i)] = find(j);
const comp = new Map(W.map((w, i) => [w, find(i)]));
for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
  const a = W[i], b = W[j];
  const [ox, oz] = ov(a, b);
  if (comp.get(a) === comp.get(b)) continue;   // same connected structure
  if (contains(a, b) || contains(b, a)) continue;   // a part of the same building (tower in its hall, wing)
    if (ox <= 1.5 || oz <= 1.5) continue;   // corner joint of one building (about the wall thickness)
  if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) <= 0.5) continue;
  bb.push(`solid ${a.tag} ${rect(a)} <> ${b.tag} ${rect(b)} overlap ${f(ox)} x ${f(oz)}`);
}
report.buildingOverlaps = bb;

// ---- 3. building vs road / water
const roads = cols.filter((c) => c.tag === 'road');
const solidB = cols.filter((c) => ['wall', 'building'].includes(c.tag) && c.y1 > 1.0 && c.y0 < 1.5);
const br = [];
for (const s of solidB) for (const r of roads) { const [ox, oz] = ov(s, r); if (ox > 0.5 && oz > 0.5) br.push(`${s.tag} ${rect(s)} on road ${rect(r)}`); }
for (const r of bldRooms) for (const rd of roads) { const [ox, oz] = ov(r, rd); if (ox > 0.5 && oz > 0.5) br.push(`room ${r.key} ${rect(r)} on road ${rect(rd)}`); }
report.roadIntrusions = br;
const waters = cols.filter((c) => c.tag === 'water');
const bw = [];
for (const t of city.trees) for (const w of waters) if (t.x > w.x0 && t.x < w.x1 && t.z > w.z0 && t.z < w.z1) bw.push(`tree (${f(t.x)},${f(t.z)}) in water ${rect(w)}`);
for (const i of inst) if (/lampPost/.test(i.k)) for (const w of waters) if (i.x > w.x0 && i.x < w.x1 && i.z > w.z0 && i.z < w.z1) bw.push(`lamp (${f(i.x)},${f(i.z)}) in water ${rect(w)}`);
report.waterIntrusions = bw;

// ---- 4. spots / prompts
const spots = B.spots.map((s) => ({ ...s, src: 'world' }));
// spots the game adds after the world is built (director, ceremonies, showcase, research archive)
const src = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const num = (s) => Number(s);
const cer = src('js/game/ceremonies.js');
for (const m of cer.matchAll(/kind: 'ceremony', cer: '(\w+)', x: ([^,]+), y: ([^,]+), z: ([^,]+), r: ([\d.]+)/g)) {
  const ev = (e) => e.replace(/\bY\b/g, '3').replace(/\bYP\b/g, '-1').replace(/ROUTE\.y/g, '0').replace(/PP\.STAND\.cx/g, '223');
  try { spots.push({ kind: 'ceremony:' + m[1], x: Function('return ' + ev(m[2]))(), y: Function('return ' + ev(m[3]))(), z: Function('return ' + ev(m[4]))(), r: num(m[5]), room: m[1] === 'ball' ? 'rotunda' : m[1] === 'sotu' ? 'floor' : undefined, label: 'ceremony ' + m[1], src: 'ceremonies' }); } catch (e) { console.warn('ceremony spot parse', m[0]); }
}
const dir = src('js/game/director.js');
spots.push({ kind: 'hearing', x: 23, y: 3.9, z: -14.5, r: 2.6, room: 'committee', label: 'committee seat', src: 'director' });
spots.push({ kind: 'watch', x: -22, y: 3.9, z: -38.6, r: 2.4, room: 'court', label: 'court benches', src: 'director' });
spots.push({ kind: 'watch', x: 9, y: 3.9, z: -34.6, r: 2.4, room: 'senate', label: 'senate gallery', src: 'director' });
spots.push({ kind: 'watch', x: 16.6, y: 3.9, z: -7.6, r: 1.6, room: 'committee', label: 'hearing rows', src: 'director' });
if (city.cannon?.floor4) spots.push({ kind: 'mydesk', x: -1, y: city.cannon.floor4.y + 0.9, z: 159, r: 2.8, room: 'office', label: 'own desk', src: 'director' });
if (cap.bronzeKneel) spots.push({ kind: 'rite', x: cap.bronzeKneel.x, y: cap.bronzeKneel.y + 1, z: cap.bronzeKneel.z, r: 1.7, room: 'corridor', label: 'kneel', src: 'director' });
const show = src('js/game/academyshowcase.js');
const RANGE = { college: { x: 552, z: -175 }, naval: { x: 794, z: -189 } };
for (const m of show.matchAll(/kind: '(as:range:(college|naval))', x: RANGE\.\w+\.x, y: 1\.1, z: RANGE\.\w+\.z( - [\d.]+)?, r: ([\d.]+)/g)) {
  const k = m[2]; spots.push({ kind: m[1], x: RANGE[k].x, y: 1.1, z: RANGE[k].z - (m[3] ? num(m[3].replace(/[^\d.]/g, '')) : 0), r: num(m[4]), label: 'showcase range ' + k, src: 'showcase' });
}
for (const m of show.matchAll(/kind: '(as:uniform:\w+)', x: ([\d.-]+), y: 1\.1, z: ([\d.-]+), r: ([\d.]+)/g)) spots.push({ kind: m[1], x: num(m[2]), y: 1.1, z: num(m[3]), r: num(m[4]), label: m[1], src: 'showcase' });
spots.push({ kind: 'rrplaque', x: -187.6, y: 2.45, z: 6.1, r: 2.6, room: 'academy', label: 'research plaques', src: 'real_research' });

const so = [];
for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
  const a = spots[i], b = spots[j];
  if (Math.abs((a.y || 0) - (b.y || 0)) > 2.2) continue;
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  if (d < (a.r ?? 1.5) + (b.r ?? 1.5)) so.push(`${a.kind} "${a.label}" (${f(a.x)},${f(a.z)},${a.room}) <> ${b.kind} "${b.label}" (${f(b.x)},${f(b.z)},${b.room}) d=${f(d)} r=${a.r}+${b.r}`);
}
report.spotOverlaps = so;

// blocked spots: no standable point inside the trigger circle (solid at body height everywhere)
const solid = cols.filter((c) => !['road', 'walk', 'ground', 'floor', 'water', 'stair', 'bridge', 'quay', 'wharf', 'riverbed', 'canalbed', 'ceil'].includes(c.tag));
const blockedAt = (x, z, y) => solid.some((c) => c.y1 > y - 0.6 && c.y0 < y + 0.6 && (c.t === 1 ? (x - c.cx) ** 2 + (z - c.cz) ** 2 < (c.r + 0.3) ** 2 : x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3));
const bs = [];
for (const s of spots) {
  let ok = 0;
  for (let k = 0; k < 24; k++) for (const rr of [0, 0.4, 0.7, 0.95]) { const a = (k / 24) * Math.PI * 2; if (!blockedAt(s.x + Math.cos(a) * rr * s.r, s.z + Math.sin(a) * rr * s.r, s.y)) ok++; }
  if (ok === 0) bs.push(`${s.kind} "${s.label}" (${f(s.x)},${f(s.z)})`);
}
report.blockedSpots = bs;

// ---- 5. foundations: ground beside each ground-level building vs its base
function ground(x, z, yMax) { let best = -1e9; for (const c of cols) { if (c.y1 > yMax + 1e-4 || c.y1 <= best) continue; const inside = c.t === 1 ? (x - c.cx) ** 2 + (z - c.cz) ** 2 <= c.r * c.r : x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1; if (inside) best = c.y1; } return best; }
const ff = [];
for (const r of bldRooms) {
  const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
  const gs = [[r.x0 - 0.8, mz], [r.x1 + 0.8, mz], [mx, r.z0 - 0.8], [mx, r.z1 + 0.8]].map(([x, z]) => ground(x, z, 3)).filter((g) => g > -1e8);
  if (!gs.length) continue;
  const lo = Math.min(...gs), hi = Math.max(...gs);
  // a foundation floats if the ground around it is well below its floor base; sinks if ground is well above the room floor
  if (hi < r.y0 - 1.0) ff.push(`${r.key} floats: ground ${f(hi)} vs floor ${f(r.y0)}`);
  if (lo > r.y0 + 1.6 && r.y0 >= 0) ff.push(`${r.key} sinks: ground ${f(lo)} vs floor ${f(r.y0)}`);
}
report.foundationIssues = ff;

// ---- 6. field scatter vs BSI Intel HQ and the reserved UN HQ parcel
const INTEL = { x0: 430, x1: 470, z0: -168, z1: -142 };
let UN = { x0: 356, x1: 436, z0: -124, z1: -18, gx: 396 };
try { const t = fs.readFileSync(UNHQ, 'utf8'); const m = t.match(/export const UN_HQ = \{([\s\S]*?)\n\};/); if (m) { for (const k of ['x0', 'x1', 'z0', 'z1', 'gx']) { const q = m[1].match(new RegExp('\\b' + k + ':\\s*(-?[\\d.]+)')); if (q) UN[k] = Number(q[1]); } } } catch (e) {}
const bales = geos.filter((g) => g.mat === 'burlap' && g.x1 - g.x0 < 4 && g.z1 - g.z0 < 4 && g.y1 < 2 && g.x0 > 330 && g.x1 < 880);
const inPad = (c, p, m) => c.x1 > p.x0 - m && c.x0 < p.x1 + m && c.z1 > p.z0 - m && c.z0 < p.z1 + m;
const scatter = [];
for (const [nm, p, m] of [['BSI Intel HQ', INTEL, 4], ['UN HQ parcel', UN, 6]]) {
  for (const t of city.trees) if (t.x > p.x0 - m && t.x < p.x1 + m && t.z > p.z0 - m && t.z < p.z1 + m) scatter.push(`tree (${f(t.x)},${f(t.z)}) in ${nm} clearance`);
  for (const b of bales) if (inPad(b, p, m)) scatter.push(`hay bale ${rect(b)} in ${nm} clearance`);
}
// UN parcel vs existing solids / roads
const unHits = [];
for (const c of cols) if (!['ground', 'road', 'walk'].includes(c.tag) && inPad(c, UN, 0) && c.y1 > 0.3) unHits.push(`${c.tag} ${rect(c)} y[${f(c.y0)},${f(c.y1)}]`);
for (const b of bales) if (inPad(b, UN, 0)) unHits.push(`hay bale ${rect(b)}`);
report.scatterInReserved = scatter;
report.unParcelContents = unHits;

// ---- 7. Naval Academy east basin vs the town boundary
const basin = cols.find((c) => c.tag === 'water' && c.x0 > 850 && c.x0 < 860 && c.z0 < -200);
const eastWall = cols.filter((c) => c.tag === 'wall' && c.x0 > 871 && c.x1 < 873 && c.z0 < -200 && c.z1 > -100)[0];
const townPave = cols.filter((c) => ['road', 'walk'].includes(c.tag) && c.x0 >= 872.3 && c.x0 < 880 && c.z0 < -60 && c.z1 > -240);
const townMinX = townPave.length ? Math.min(...townPave.map((c) => c.x0)) : null;
report.basin = basin ? { basin: rect(basin), eastWall: eastWall ? rect(eastWall) : null, townPavingStartsX: townMinX } : null;

// ---- print summary
const sect = (title, arr) => { console.log(`\n== ${title}: ${arr.length}`); for (const l of arr) console.log('  ' + l); };
sect('Building-vs-building overlaps', bb);
sect('Building-vs-road intrusions', br);
sect('Trees/lamps in water (basin/canal)', bw);
sect(`Spot/prompt trigger overlaps (${spots.length} spots incl. runtime additions)`, so);
sect('Blocked spots (no standable point in trigger)', bs);
sect('Floating/sinking foundations', ff);
sect('Field trees / hay bales in BSI Intel HQ or UN HQ clearance', scatter);
sect(`Colliders inside Neptune's UN HQ parcel ${rect(UN)}`, unHits);
console.log('\n== Naval Academy east basin vs town:', JSON.stringify(report.basin));
const out = arg('--json', null); if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
fs.rmSync(MIR, { recursive: true, force: true });
const bad = bb.length + br.length + bw.length + so.length + bs.length + ff.length + scatter.length;
console.log(`\nTOTAL issues: ${bad}`);
