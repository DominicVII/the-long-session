#!/usr/bin/env node
// QA: boot, console/page errors, Day 626 save roundtrip (read-only copy -> localStorage copy -> applySave -> save -> reload), tier switching.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '/workspace/node_modules/playwright/index.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SAVE = process.argv[2];
const SHOT = process.argv[3] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]).slice(1);
  fs.readFile(path.join(ROOT, rel), (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'Content-Type': MIME[path.extname(rel)] || 'application/octet-stream' }); res.end(d); } });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1'] });
const pageErrors = [], consoleErrors = [], shaderErrors = [];
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const hook = (p) => {
  p.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  p.on('console', (m) => { const t = m.text(); if (m.type() === 'error') consoleErrors.push(t); if (/shader|program|WebGL|THREE/i.test(t) && m.type() !== 'log') shaderErrors.push(t); });
};
hook(page);
const saveText = fs.readFileSync(SAVE, 'utf8');
const saveObj = JSON.parse(saveText);
await page.addInitScript((txt) => {
  try {
    if (!localStorage.getItem('onu-next:save')) localStorage.setItem('onu-next:save', txt);
    if (!localStorage.getItem('onu-next:quality')) { localStorage.setItem('onu-next:quality', JSON.stringify('low')); }
  } catch {}
}, saveText);
const out = {};
try {
  await page.goto('http://127.0.0.1:' + port + '/?autostart=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__onu?.ready === true, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  out.boot = await page.evaluate(() => { const G = window.__onu; return { day: G.clock?.day, careerDay: G.career?.s?.day, quality: G.R.qualityName, mode: G.R.mode, tone: G.R.r.toneMapping, outCS: G.R.r.outputColorSpace, perfEntries: G.perf?.entries?.length, errors: G.errors.slice(0, 5), env: !!G.scene.environment }; });
  // apply the Day 626 save explicitly, then save it back
  out.apply = await page.evaluate(async (sv) => { const G = window.__onu; await G.applySave(sv, 'load'); await new Promise((r) => setTimeout(r, 1500)); return { day: G.clock.day, careerDay: G.career.s.day }; }, saveObj);
  out.saved = await page.evaluate(async () => {
    const G = window.__onu; G.running = true;
    await G.saver.save('manual');
    const raw = localStorage.getItem('onu-next:save');
    let idb = null;
    const ls = raw ? JSON.parse(raw) : null;
    return { lsDay: ls?.day ?? ls?.career?.day ?? null, careerDay: G.career.s.day };
  });
  // reload: the saved career must come back
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__onu?.ready === true, null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  out.reload = await page.evaluate(() => { const G = window.__onu; return { day: G.clock.day, careerDay: G.career.s.day, pos: G.player.body.pos.toArray().map((v) => +v.toFixed(1)) }; });
  // tier switching: Auto -> Low -> Ultra -> Medium -> Auto, each renders a few frames
  out.tiers = await page.evaluate(async () => {
    const G = window.__onu; const res = [];
    for (const t of ['low', 'ultra', 'medium', 'high', 'auto']) {
      G.R.setQuality(t); G.R.resize();
      for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
      res.push({ set: t, mode: G.R.mode, tier: G.R.qualityName, ao: !!G.R.ao, bloom: !!G.R.bloom, pr: +G.R.pixelRatio().toFixed(2), shadow: G.sky.sun.shadow.mapSize.x, span: G.sky.sun.shadow.camera.right });
    }
    return res;
  });
  if (SHOT) { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(SHOT, Buffer.from(data, 'base64')); }
  out.glErrors = await page.evaluate(() => { const gl = window.__onu.R.r.getContext(); return gl.getError(); });
} catch (e) { out.fail = String(e.stack || e); }
out.pageErrors = pageErrors; out.consoleErrors = consoleErrors; out.shaderErrors = shaderErrors;
out.srcDay = saveObj.day;
console.log(JSON.stringify(out, null, 2));
await browser.close(); srv.close();
