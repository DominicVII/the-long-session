#!/usr/bin/env node
// True mesh overlap sweep for One Nation, Under, ME.
// The older world_fit_audit compares registered rooms and collider components.
// Touching buildings merge into one collider component, so real mesh overlaps can be missed.
// This audit records every Builder.addGeo piece before the world is merged by material,
// plus scene extras, instanced props and the Kings Bend Ground, then compares structures.
//
// Usage: node tools/mesh_overlap_audit.mjs [--port 8863] [--url http://127.0.0.1:8863]
import { chromium } from '/workspace/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const PORT = Number(arg('--port', process.env.PORT || 8863));
const BASE = arg('--url', `http://127.0.0.1:${PORT}`);

const EXCLUDED = [
  'js/world/fortsteadfast.js',
  'js/world/navyyard.js',
  'js/world/afacademy.js',
  'js/world/aircraft.js',
  'js/ui/ui.js',
  'js/main.js',
  'js/input.js',
];
const isExcluded = (src) => EXCLUDED.some((f) => (src || '').includes(f)) || /airfield|flight/i.test(src || '');

function ping(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => { res.resume(); resolve(res.statusCode && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

let server = null;
if (!(await ping(BASE + '/'))) {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 40 && !(await ping(BASE + '/')); i++) await new Promise((r) => setTimeout(r, 250));
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 480 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.route('**/js/world/kit.js*', async (route) => {
  const res = await route.fetch();
  let body = await res.text();
  const needle = '  addGeo(geo, matKey, cast = true) {';
  if (!body.includes(needle)) throw new Error('kit.js addGeo hook point missing');
  body = body.replace(needle, needle + [
    '    try { const bb = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox);',
    '      (globalThis.__pieces ||= []).push({ m: matKey, z: this.zone, x0: bb.min.x, y0: bb.min.y, z0: bb.min.z, x1: bb.max.x, y1: bb.max.y, z1: bb.max.z, s: (new Error()).stack });',
    '    } catch (e) {}'].join('\n'));
  await route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-type': 'application/javascript' } });
});

let report;
try {
  await page.goto(BASE + '/?autostart=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__onu?.ready === true, null, { timeout: 240000 });
  await page.waitForTimeout(1500);
  report = await page.evaluate(async () => {
    const G = window.__onu;
    const srcOf = (stack) => {
      const frames = String(stack || '').split('\n').map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, ''));
      const hit = frames.find((f) => /js\//.test(f) && !/kit\.js/.test(f));
      return hit || '';
    };
    const pieces = (globalThis.__pieces || []).map((p) => ({ ...p, src: srcOf(p.s) }));
    // Kings Bend Ground is built lazily by stadium life; include it so the sweep sees the bowl.
    try {
      if (!G.scene.getObjectByName('grand-stadium')) {
        const mod = await import('/js/world/stadium.js');
        mod.buildStadium(G);
      }
    } catch (e) { /* stadium optional */ }
    G.scene.updateMatrixWorld(true);

    const worldBox = (m, k) => {
      const g = m.geometry;
      if (!g) return null;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      let e = m.matrixWorld.elements;
      if (k != null && m.isInstancedMesh) {
        const im = m.instanceMatrix.array.slice(k * 16, k * 16 + 16);
        const o = new Array(16);
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
          let s = 0;
          for (let q = 0; q < 4; q++) s += e[q * 4 + r] * im[c * 4 + q];
          o[c * 4 + r] = s;
        }
        e = o;
      }
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (const X of [b.min.x, b.max.x]) for (const Y of [b.min.y, b.max.y]) for (const Z of [b.min.z, b.max.z]) {
        const wx = e[0] * X + e[4] * Y + e[8] * Z + e[12];
        const wy = e[1] * X + e[5] * Y + e[9] * Z + e[13];
        const wz = e[2] * X + e[6] * Y + e[10] * Z + e[14];
        x0 = Math.min(x0, wx); x1 = Math.max(x1, wx);
        y0 = Math.min(y0, wy); y1 = Math.max(y1, wy);
        z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
      }
      return { x0, y0, z0, x1, y1, z1 };
    };

    const extras = [];
    const stadium = G.scene.getObjectByName('grand-stadium');
    if (stadium) {
      stadium.traverse((m) => {
        if (!m.isMesh && !m.isInstancedMesh) return;
        const n = m.isInstancedMesh ? m.count : 1;
        for (let k = 0; k < n; k++) {
          const b = worldBox(m, m.isInstancedMesh ? k : null);
          if (b) extras.push({ ...b, m: m.name || 'stadium', src: 'buildStadium (js/world/stadium.js)', zone: 'out', group: 'grand-stadium' });
        }
      });
    }
    for (const o of G.B.extra || []) {
      if (o.userData?.zone === 'in') continue;
      o.traverse((m) => {
        if (!m.isMesh && !m.isInstancedMesh) return;
        const n = m.isInstancedMesh ? Math.min(m.count, 2000) : 1;
        for (let k = 0; k < n; k++) {
          const b = worldBox(m, m.isInstancedMesh ? k : null);
          if (!b) continue;
          extras.push({ ...b, m: m.name || o.name || 'extra', src: o.name || m.name || 'extra', zone: m.userData?.zone || o.userData?.zone || 'out', group: o.name || '' });
        }
      });
    }

    const cols = (G.phys?.cols || []).map((c) => ({ tag: c.tag, x0: c.x0, y0: c.y0, z0: c.z0, x1: c.x1, y1: c.y1, z1: c.z1 }));
    return { pieces, extras, cols, stadium: !!stadium };
  });
} finally {
  await browser.close();
  if (server) server.kill();
}

const pieces = report.pieces.filter((p) => p.z !== 'in');
const footprints = report.cols.filter((c) => c.tag === 'building');

const span = (p, a) => p[a + '1'] - p[a + '0'];
const area = (p) => span(p, 'x') * span(p, 'z');
const fmt = (p) => [p.x0, p.y0, p.z0, p.x1, p.y1, p.z1].map((v) => +v.toFixed(1)).join(', ');
const overlap = (a, b) => ({
  ox: Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
  oz: Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
  oy: Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
});

function isMass(p) {
  if (p.y1 < 2.2 || span(p, 'y') < 1.6) return false;
  if (span(p, 'x') < 2.2 || span(p, 'z') < 2.2) return false;
  if (span(p, 'x') > 220 || span(p, 'z') > 220) return false;
  if (p.y0 < -0.6) return false;
  if (['asphalt', 'grass', 'field', 'water', 'pavers'].includes(p.m)) return false;
  return true;
}

const masses = pieces.filter(isMass);
for (const e of report.extras) {
  if (e.group === 'grand-stadium' && isMass(e)) masses.push(e);
}

// Assign each mass to a registered building footprint when its centre sits inside one.
// Footprints that overlap or nest are the same structure (tower inside its hall, wing on its block).
const parent = footprints.map((_, i) => i);
const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
for (let i = 0; i < footprints.length; i++) {
  for (let j = i + 1; j < footprints.length; j++) {
    const o = overlap(footprints[i], footprints[j]);
    if (o.ox > 0.05 && o.oz > 0.05) parent[find(i)] = find(j);
  }
}
const groups = new Map();
footprints.forEach((f, i) => {
  const k = find(i);
  if (!groups.has(k)) groups.set(k, { id: 'fp' + k, parts: [], fp: { ...f }, srcs: new Set() });
  const g = groups.get(k);
  g.fp.x0 = Math.min(g.fp.x0, f.x0); g.fp.z0 = Math.min(g.fp.z0, f.z0);
  g.fp.x1 = Math.max(g.fp.x1, f.x1); g.fp.z1 = Math.max(g.fp.z1, f.z1);
});

const unreg = [];
for (const p of masses) {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
  let best = null;
  for (const g of groups.values()) {
    const f = g.fp;
    if (cx >= f.x0 - 0.8 && cx <= f.x1 + 0.8 && cz >= f.z0 - 0.8 && cz <= f.z1 + 0.8) { best = g; break; }
  }
  if (!best) { unreg.push(p); continue; }
  // ignore a piece far larger than the footprint: it is ground or a campus slab, not this building
  if (span(p, 'x') > span(best.fp, 'x') + 14 || span(p, 'z') > span(best.fp, 'z') + 14) { unreg.push(p); continue; }
  best.parts.push(p);
  if (p.src) best.srcs.add(p.src);
}

// Unregistered masses: cluster pieces that touch, but do not join two clusters through a thin connector
// longer than a building wall joint. Touch within 0.25 m.
const up = unreg.map((_, i) => i);
const ufind = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
for (let i = 0; i < unreg.length; i++) {
  for (let j = i + 1; j < unreg.length; j++) {
    const o = overlap(
      { x0: unreg[i].x0 - 0.25, x1: unreg[i].x1 + 0.25, z0: unreg[i].z0 - 0.25, z1: unreg[i].z1 + 0.25, y0: unreg[i].y0 - 0.4, y1: unreg[i].y1 + 0.4 },
      unreg[j],
    );
    if (o.ox > 0 && o.oz > 0 && o.oy > 0) up[ufind(i)] = ufind(j);
  }
}
const ug = new Map();
unreg.forEach((p, i) => {
  const k = ufind(i);
  if (!ug.has(k)) ug.set(k, { id: 'u' + k, parts: [], srcs: new Set() });
  ug.get(k).parts.push(p);
  if (p.src) ug.get(k).srcs.add(p.src);
});

function finish(g) {
  const ps = g.parts;
  if (!ps.length) return null;
  g.x0 = Math.min(...ps.map((p) => p.x0));
  g.y0 = Math.min(...ps.map((p) => p.y0));
  g.z0 = Math.min(...ps.map((p) => p.z0));
  g.x1 = Math.max(...ps.map((p) => p.x1));
  g.y1 = Math.max(...ps.map((p) => p.y1));
  g.z1 = Math.max(...ps.map((p) => p.z1));
  g.src = [...g.srcs][0] || '';
  g.name = (ps[0].m || 'structure') + ' @ ' + ((g.x0 + g.x1) / 2).toFixed(1) + ',' + ((g.z0 + g.z1) / 2).toFixed(1);
  return g;
}
const structures = [...groups.values(), ...ug.values()].map(finish).filter((g) => g && span(g, 'x') >= 3 && span(g, 'z') >= 3 && g.y1 >= 2.4);

function partyWall(a, b, ox, oz) {
  // Adjoining terrace houses share a party wall: the overlap is thin on one axis and runs along the shared frontage.
  const thin = Math.min(ox, oz), along = Math.max(ox, oz);
  return thin <= 0.95 && along >= 6;
}
function sameSourceFamily(a, b) {
  const fa = (a.src || '').match(/js\/world\/[\w]+\.js/);
  const fb = (b.src || '').match(/js\/world\/[\w]+\.js/);
  return fa && fb && fa[0] === fb[0];
}
function attached(a, b, ox, oz) {
  // A wing, tower or roof that sits inside or against its own building.
  const contained = (a.x0 >= b.x0 - 0.2 && a.x1 <= b.x1 + 0.2 && a.z0 >= b.z0 - 0.2 && a.z1 <= b.z1 + 0.2)
    || (b.x0 >= a.x0 - 0.2 && b.x1 <= a.x1 + 0.2 && b.z0 >= a.z0 - 0.2 && b.z1 <= a.z1 + 0.2);
  if (contained && sameSourceFamily(a, b)) return true;
  if (sameSourceFamily(a, b) && Math.min(ox, oz) <= 1.0) return true;
  return false;
}

const overlaps = [];
const intentional = [];
for (let i = 0; i < structures.length; i++) {
  for (let j = i + 1; j < structures.length; j++) {
    const a = structures[i], b = structures[j];
    const { ox, oz, oy } = overlap(a, b);
    if (ox <= 0.3 || oz <= 0.3 || oy <= 0.3) continue;
    if (ox <= 0.15 || oz <= 0.15) continue;
    const vol = ox * oz * oy;
    const row = {
      ox: +ox.toFixed(2), oz: +oz.toFixed(2), oy: +oy.toFixed(2), vol: +vol.toFixed(1),
      a: { name: a.name, box: fmt(a), src: a.src },
      b: { name: b.name, box: fmt(b), src: b.src },
      excluded: isExcluded(a.src) || isExcluded(b.src),
    };
    if (partyWall(a, b, ox, oz) || attached(a, b, ox, oz)) intentional.push({ ...row, why: partyWall(a, b, ox, oz) ? 'party wall of adjoining buildings' : 'wing/tower attached to its own building' });
    else overlaps.push(row);
  }
}
overlaps.sort((a, b) => b.vol - a.vol);
intentional.sort((a, b) => b.vol - a.vol);

// Buildings in roads or water.
const roads = pieces.filter((p) => p.m === 'asphalt' && span(p, 'x') > 2 && span(p, 'z') > 2);
const waters = [
  { name: 'canal', x0: 196, x1: 212, z0: -300, z1: 300 },
  { name: 'river', x0: 1080, x1: 1112, z0: -4000, z1: 4000 },
  ...report.cols.filter((c) => c.tag === 'water').map((c) => ({ name: 'water', x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 })),
];
const inRoad = [], inWater = [];
for (const s of structures) {
  for (const r of roads) {
    const { ox, oz } = overlap(s, r);
    if (ox > 0.6 && oz > 0.6 && s.y0 < 1.6) inRoad.push({ name: s.name, box: fmt(s), src: s.src, ox: +ox.toFixed(2), oz: +oz.toFixed(2), road: fmt(r), excluded: isExcluded(s.src) });
  }
  for (const w of waters) {
    const { ox, oz } = overlap(s, w);
    if (ox > 0.8 && oz > 0.8) inWater.push({ name: s.name, box: fmt(s), src: s.src, water: w.name, ox: +ox.toFixed(2), oz: +oz.toFixed(2), excluded: isExcluded(s.src) });
  }
}

// Runway / ground slabs outside the playable rectangle with no ground slab under them.
const PB = { x0: -300, x1: 1400, z0: -300, z1: 300 };
const slabs = pieces.filter((p) => {
  const flat = span(p, 'y') < 0.6 && p.y1 < 0.5 && p.y0 > -0.4;
  const big = span(p, 'x') > 8 && span(p, 'z') > 6;
  const outside = p.z1 < PB.z0 || p.z0 > PB.z1 || p.x1 < PB.x0 || p.x0 > PB.x1;
  return flat && big && outside && ['concrete', 'pavers', 'asphalt'].includes(p.m);
});
const grounds = pieces.filter((p) => ['grass', 'field', 'ground'].includes(p.m) && span(p, 'y') < 2 && span(p, 'x') > 20);
const floating = [];
for (const s of slabs) {
  const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
  const under = grounds.some((g) => cx >= g.x0 && cx <= g.x1 && cz >= g.z0 && cz <= g.z1 && g.y1 >= s.y0 - 0.4);
  const supported = pieces.some((p) => p !== s && ['grass', 'field', 'concrete', 'soil'].includes(p.m) && p.y1 <= s.y0 + 0.15 && p.y1 >= s.y0 - 1.2 && cx >= p.x0 && cx <= p.x1 && cz >= p.z0 && cz <= p.z1 && span(p, 'x') > 15 && span(p, 'z') > 15);
  if (!under && !supported) floating.push({ name: s.m, box: fmt(s), src: s.src, excluded: isExcluded(s.src), note: 'slab outside the playable ground with no ground mesh under it' });
}

const outside = overlaps.filter((o) => !o.excluded);
const mars = overlaps.filter((o) => o.excluded);
const out = {
  pageErrors,
  pieces: pieces.length,
  structures: structures.length,
  overlapsOutsideExcluded: outside,
  overlapsExcludedForMars: mars,
  intentional,
  buildingsInRoad: inRoad,
  buildingsInWater: inWater,
  floatingSlabs: floating,
};
console.log(JSON.stringify(out, null, 2));
console.log(`\nSUMMARY pieces=${pieces.length} structures=${structures.length} overlaps_outside=${outside.length} overlaps_mars=${mars.length} intentional=${intentional.length} road=${inRoad.length} water=${inWater.length} floating=${floating.length} pageErrors=${pageErrors.length}`);
if (pageErrors.length) process.exitCode = 2;
