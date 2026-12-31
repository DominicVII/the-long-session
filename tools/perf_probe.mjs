#!/usr/bin/env node
// Performance & rendering probe for "One Nation, Under, ME."
// Usage:
//   node tools/perf_probe.mjs [--quality auto|low|medium|high|ultra] [--frames 12] [--settle 4] [--json out.json] [--shot out.png] [--shot-spot city_street]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '/workspace/node_modules/playwright/index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QUALITY_ARG = arg('--quality', 'medium');
const FRAMES = Math.max(1, parseInt(arg('--frames', '12'), 10) || 12);
const SETTLE = Math.max(0, parseInt(arg('--settle', '3'), 10) || 3);
const JSON_OUT = arg('--json', '');
const SHOT_OUT = arg('--shot', '');
const SHOT_SPOT = arg('--shot-spot', 'city_street');
const WIDTH = parseInt(arg('--width', '960'), 10) || 960;
const HEIGHT = parseInt(arg('--height', '540'), 10) || 540;
const BREAKDOWN = process.argv.includes('--breakdown');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

const { srv, port } = await startServer();
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu-shader-disk-cache',
    '--renderer-process-limit=1',
    '--js-flags=--max-old-space-size=768',
  ],
});

const pageErrors = [];
const consoleErrors = [];

try {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => pageErrors.push(String(e.stack || e)));
  page.on('crash', () => process.stderr.write('[probe] PAGE CRASHED!\n'));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  if (QUALITY_ARG) {
    await page.addInitScript((q) => {
      try {
        localStorage.setItem('onu-next:quality', JSON.stringify(q));
        localStorage.setItem('onu-next:qualityPinned', JSON.stringify(q !== 'auto'));
      } catch {}
    }, QUALITY_ARG);
  }

  process.stderr.write('[probe] navigating...\n');
  await page.goto(`http://127.0.0.1:${port}/?autostart=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  process.stderr.write('[probe] waiting ready...\n');
  await page.waitForFunction(() => window.__onu && window.__onu.ready === true, null, { timeout: 90000 });
  await page.waitForTimeout(500);

  const meta = await page.evaluate(() => {
    const G = window.__onu;
    const r = G.R?.r;
    const gl = r?.getContext?.();
    const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
    const glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'unknown');
    // Disable dynamic resolution scaling during fixed-tier benchmark so before/after comparisons are apples-to-apples
    if (G.R && G.store?.get('qualityPinned', false)) G.R.autoRes = false;

    const st = G.city?.stadium;
    const stCenter = st ? { x: (st.x0 + st.x1) / 2, y: 1.5, z: (st.z0 + st.z1) / 2 } : { x: 180, y: 1.5, z: 160 };
    const rooms = G.B?.rooms || G.b?.rooms || [];
    const house = rooms.find((rm) => /house|chamber|floor/i.test(rm.key || rm.name || ''));
    const capSpot = house ? { x: (house.x0 + house.x1) / 2, y: (house.y0 ?? 3.35) + 0.1, z: (house.z0 + house.z1) / 2 } : { x: 0, y: 3.35, z: -12 };
    const unGA = rooms.find((rm) => /un.*ga|assembly/i.test(rm.key || rm.name || ''));
    const unSpot = unGA ? { x: (unGA.x0 + unGA.x1) / 2, y: (unGA.y0 ?? 0.35) + 0.1, z: (unGA.z0 + unGA.z1) / 2 } : { x: 404, y: 0.45, z: -72 };
    const lec = rooms.find((rm) => /lecture|hall|class/i.test(rm.key || rm.name || ''));
    const lecSpot = lec ? { x: (lec.x0 + lec.x1) / 2, y: (lec.y0 ?? 0.35) + 0.1, z: (lec.z0 + lec.z1) / 2 } : { x: 482, y: 0.45, z: -96 };

    return {
      glRenderer,
      quality: G.R?.qualityName,
      spots: [
        { id: 'city_street', label: 'City Street (Capitol Ave)', x: 112, y: 0.1, z: 0, yaw: -Math.PI * 0.5 },
        { id: 'capitol_floor', label: 'Capitol Floor', x: capSpot.x, y: capSpot.y, z: capSpot.z, yaw: Math.PI },
        { id: 'un_ga', label: 'UN General Assembly', x: unSpot.x, y: unSpot.y, z: unSpot.z, yaw: -Math.PI * 0.5 },
        { id: 'stadium_full', label: 'Stadium (Kings Bend)', x: stCenter.x, y: stCenter.y, z: stCenter.z, yaw: 0.6 },
        { id: 'fort_steadfast', label: 'Fort Steadfast', x: 470, y: 0.1, z: 85, yaw: 0.2 },
        { id: 'navy_yard', label: 'Esopus Navy Yard', x: 775, y: 0.1, z: 146, yaw: 0.4 },
        { id: 'lecture_hall', label: 'Academy Lecture Hall', x: lecSpot.x, y: lecSpot.y, z: lecSpot.z, yaw: 0 },
        { id: 'wide_world', label: 'Wide World Overview', x: 220, y: 58, z: 120, yaw: -0.9, freeCam: true, lookAt: [120, 4, -10] },
      ],
    };
  });

  console.log(`GL: ${meta.glRenderer} | quality: ${meta.quality} | frames/spot: ${FRAMES} (settle ${SETTLE})`);
  console.log('Spot'.padEnd(20) + 'Avg ms'.padStart(8) + 'P95 ms'.padStart(8) + 'P99 ms'.padStart(8) + 'Calls'.padStart(8) + 'Tris'.padStart(10) + 'Geos'.padStart(7) + 'Tex'.padStart(6) + 'HeapMB'.padStart(8) + '  Tier/PR');

  const results = [];
  for (const spot of meta.spots) {
    process.stderr.write(`[probe] -> ${spot.id}\n`);
    await page.evaluate((s) => {
      const G = window.__onu;
      if (G.clock) G.clock.minute = 12 * 60 + 30;
      const cr = G.cam || G.camRig;
      if (s.freeCam) {
        G.player.place(s.x, 0.2, s.z, s.yaw);
        if (cr) cr.pivotInit = false;
      } else {
        if (G.teleport) G.teleport(s.x, s.y, s.z, s.yaw);
        else G.player.place(s.x, s.y, s.z, s.yaw);
        if (cr) { cr.yaw = s.yaw; cr.pitch = 0.08; cr.pivotInit = false; }
      }
    }, spot);

    const sample = await page.evaluate(async ({ s, frames, settle }) => {
      const G = window.__onu;
      const r = G.R.r;
      const cam = G.camera;
      const applyFree = () => {
        if (s.freeCam && cam) {
          cam.position.set(s.x, s.y, s.z);
          cam.lookAt(s.lookAt[0], s.lookAt[1], s.lookAt[2]);
          cam.updateMatrixWorld();
        }
      };
      for (let i = 0; i < settle; i++) {
        applyFree();
        await new Promise((res) => requestAnimationFrame(res));
      }
      const dts = [];
      let callsSum = 0, trisSum = 0;
      let last = performance.now();
      for (let i = 0; i < frames; i++) {
        applyFree();
        await new Promise((res) => requestAnimationFrame(res));
        const now = performance.now();
        dts.push(now - last);
        last = now;
        callsSum += r.info.render.calls;
        trisSum += r.info.render.triangles;
      }
      const sorted = dts.slice().sort((a, b) => a - b);
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      const heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null;
      return {
        avgMs: +avg.toFixed(2),
        p95Ms: +sorted[Math.min(sorted.length - 1, Math.floor(0.95 * (sorted.length - 1)))].toFixed(2),
        p99Ms: +sorted[Math.min(sorted.length - 1, Math.floor(0.99 * (sorted.length - 1)))].toFixed(2),
        calls: Math.round(callsSum / frames),
        triangles: Math.round(trisSum / frames),
        geometries: r.info.memory.geometries,
        textures: r.info.memory.textures,
        heapMB,
        quality: G.R.qualityName,
        mode: G.R.mode || G.R.qualityName,
        scale: +G.R.scale.toFixed(2),
        pr: +G.R.pixelRatio().toFixed(2),
      };
    }, { s: spot, frames: FRAMES, settle: SETTLE });

    const row = { id: spot.id, label: spot.label, ...sample };
    results.push(row);
    console.log(
      row.id.padEnd(20) +
      String(row.avgMs).padStart(8) +
      String(row.p95Ms).padStart(8) +
      String(row.p99Ms).padStart(8) +
      String(row.calls).padStart(8) +
      String(row.triangles).padStart(10) +
      String(row.geometries).padStart(7) +
      String(row.textures).padStart(6) +
      String(row.heapMB ?? '-').padStart(8) +
      `  ${row.quality} (${row.pr}x)`
    );

    if (SHOT_OUT && spot.id === SHOT_SPOT) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(path.dirname(path.resolve(SHOT_OUT)), { recursive: true });
      fs.writeFileSync(SHOT_OUT, Buffer.from(data, 'base64'));
    }
  }

  const report = { glRenderer: meta.glRenderer, framesPerSpot: FRAMES, pageErrors, consoleErrors, results };
  if (JSON_OUT) {
    fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true });
    fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
  }
  if (BREAKDOWN) {
    const bd = await page.evaluate(() => {
      const G = window.__onu;
      let totalMeshes = 0, visibleMeshes = 0, instanced = 0, shadowCasters = 0, skinned = 0;
      const byGeoTris = [];
      G.scene.traverse((o) => {
        if (!o.isMesh) return;
        totalMeshes++;
        if (o.castShadow) shadowCasters++;
        if (o.isInstancedMesh) instanced++;
        if (o.isSkinnedMesh) skinned++;
        let vis = o.visible;
        let p = o.parent;
        while (vis && p) { vis = vis && p.visible; p = p.parent; }
        if (!vis) return;
        visibleMeshes++;
        const g = o.geometry;
        const count = o.isInstancedMesh ? o.count : 1;
        const tris = g ? (g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3) * count : 0;
        if (tris > 10000) byGeoTris.push({ name: o.name || o.parent?.name || o.type, type: o.type, count, tris: Math.round(tris), castShadow: o.castShadow });
      });
      byGeoTris.sort((a, b) => b.tris - a.tris);
      return { totalMeshes, visibleMeshes, instanced, shadowCasters, skinned, top: byGeoTris.slice(0, 20) };
    });
    console.log('\nSCENE BREAKDOWN:', JSON.stringify(bd, null, 2));
  }
  console.log(`Done. pageErrors: ${pageErrors.length}, consoleErrors: ${consoleErrors.length}`);
  if (pageErrors.length) console.error('PAGE ERRORS:', pageErrors);
  if (consoleErrors.length) console.error('CONSOLE ERRORS:', consoleErrors);
} finally {
  await browser.close();
  srv.close();
}
