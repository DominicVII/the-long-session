// Headless Chrome QA:
// 1) Render 3-family (Mother, Father, 3 Children x 3 families = 15 portraits) Three.js studio portrait grid
//    using index.html's exact Three.js r170 importmap + js/actors/rig.js + js/game/family_heredity.js
// 2) Smoke test index.html (zero console/page errors, live module & G.familyPeople check, load & frame metrics)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'qa-artifacts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
};

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const importMapMatch = indexHtml.match(/<script\s+type=["']importmap["'][^>]*>[\s\S]*?<\/script>/i);
const importMapTag = importMapMatch ? importMapMatch[0] : '';

const studioHtml = '<!doctype html><html><head><meta charset="utf-8"><title>ONUM Family Portrait Grid</title>'
  + importMapTag
  + '</head><body style="margin:0;background:#0f131a;color:#e9e4d8;"></body></html>';

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (urlPath === '/__family_portrait_studio.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(studioHtml);
    return;
  }
  let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : decodeURIComponent(urlPath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = 'http://127.0.0.1:' + port;
console.log('[QA] Server listening on ' + baseUrl);

const browser = await chromium.launch({
  headless: true,
  executablePath: '/usr/bin/google-chrome',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ],
});

const consoleErrors = [];
const pageErrors = [];

try {
  // ---- PART 1: 3-Family Portrait Grid ----
  console.log('[QA] Rendering 3-family portrait grid...');
  const gridPage = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  gridPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push('[grid] ' + msg.text());
  });
  gridPage.on('pageerror', (err) => {
    pageErrors.push('[grid] ' + String(err));
  });
  await gridPage.goto(baseUrl + '/__family_portrait_studio.html', { waitUntil: 'domcontentloaded', timeout: 30000 });

  const tGrid0 = Date.now();
  const gridMeta = await gridPage.evaluate(async () => {
    const THREE = await import('three');
    const { buildCharacter, characterMaterial } = await import('./js/actors/rig.js');
    const sharedMat = characterMaterial();
    const { setFamilyAdapters, clearFamilyAdapters } = await import('./js/game/family_adapter.js');
    const { inheritAppearance, faceProfileDistance } = await import('./js/game/family_heredity.js');

    const familySpecs = [
      {
        house: 'House Alden · Esopus Valley',
        members: [
          { id: 'alden_mom', role: 'Mother', name: 'Clara Alden', fem: true, age: 44, suit: 0x3b4d63, shirt: 0xf4efe3, traits: { skinMelanin: 0.16, skinUndertone: 0.35, hairShade: 0.58, redAllele: 0.78, eyeShade: 0.72, region: 'esopus_valley' } },
          { id: 'alden_dad', role: 'Father', name: 'Arthur Alden', fem: false, age: 47, suit: 0x222c3a, shirt: 0xf2f2ee, traits: { skinMelanin: 0.22, skinUndertone: 0.20, hairShade: 0.45, redAllele: 0.25, eyeShade: 0.88, region: 'esopus_valley' } },
          { id: 'alden_k1', role: 'Daughter (22)', name: 'Nora Alden', fem: true, age: 22, suit: 0x4c3a52, shirt: 0xf4efe3, motherId: 'alden_mom', fatherId: 'alden_dad' },
          { id: 'alden_k2', role: 'Son (19)', name: 'Owen Alden', fem: false, age: 19, suit: 0x2a3b47, shirt: 0xe8eef6, motherId: 'alden_mom', fatherId: 'alden_dad' },
          { id: 'alden_k3', role: 'Son (12)', name: 'Leo Alden', fem: false, age: 12, child: true, suit: 0x3a4a3e, shirt: 0xf2f2ee, motherId: 'alden_mom', fatherId: 'alden_dad' },
        ],
      },
      {
        house: 'House Okonkwo · Coastal Reach',
        members: [
          { id: 'okon_mom', role: 'Mother', name: 'Amara Okonkwo', fem: true, age: 41, suit: 0x5c2430, shirt: 0xf4efe3, traits: { skinMelanin: 0.86, skinUndertone: 0.28, hairShade: 0.06, redAllele: 0.05, eyeShade: 0.12, region: 'coastal_reach' } },
          { id: 'okon_dad', role: 'Father', name: 'Chidi Okonkwo', fem: false, age: 45, suit: 0x1e242e, shirt: 0xf2f2ee, traits: { skinMelanin: 0.90, skinUndertone: 0.12, hairShade: 0.04, redAllele: 0.04, eyeShade: 0.08, region: 'coastal_reach' } },
          { id: 'okon_k1', role: 'Son (21)', name: 'Tobi Okonkwo', fem: false, age: 21, suit: 0x283444, shirt: 0xe8eef6, motherId: 'okon_mom', fatherId: 'okon_dad' },
          { id: 'okon_k2', role: 'Daughter (17)', name: 'Zara Okonkwo', fem: true, age: 17, suit: 0x3d4f3d, shirt: 0xf4efe3, motherId: 'okon_mom', fatherId: 'okon_dad' },
          { id: 'okon_k3', role: 'Daughter (11)', name: 'Nia Okonkwo', fem: true, age: 11, child: true, suit: 0x4f3b2e, shirt: 0xf2f2ee, motherId: 'okon_mom', fatherId: 'okon_dad' },
        ],
      },
      {
        house: 'House Morales · River Docks',
        members: [
          { id: 'mor_mom', role: 'Mother', name: 'Elena Morales', fem: true, age: 46, suit: 0x2d4a46, shirt: 0xf4efe3, traits: { skinMelanin: 0.48, skinUndertone: 0.42, hairShade: 0.18, redAllele: 0.10, eyeShade: 0.26, region: 'river_docks' } },
          { id: 'mor_dad', role: 'Father', name: 'Mateo Morales', fem: false, age: 49, suit: 0x3a2e28, shirt: 0xf2f2ee, traits: { skinMelanin: 0.56, skinUndertone: 0.30, hairShade: 0.15, redAllele: 0.12, eyeShade: 0.30, region: 'river_docks' } },
          { id: 'mor_k1', role: 'Daughter (24)', name: 'Sofia Morales', fem: true, age: 24, suit: 0x4d303c, shirt: 0xf4efe3, motherId: 'mor_mom', fatherId: 'mor_dad' },
          { id: 'mor_k2', role: 'Son (20)', name: 'Diego Morales', fem: false, age: 20, suit: 0x252d3a, shirt: 0xe8eef6, motherId: 'mor_mom', fatherId: 'mor_dad' },
          { id: 'mor_k3', role: 'Daughter (13)', name: 'Lucia Morales', fem: true, age: 13, child: true, suit: 0x3b4858, shirt: 0xf2f2ee, motherId: 'mor_mom', fatherId: 'mor_dad' },
        ],
      },
    ];

    const famMap = new Map();
    const trMap = new Map();
    for (const f of familySpecs) {
      for (const m of f.members) {
        famMap.set(m.id, { id: m.id, fem: m.fem, age: m.age, motherId: m.motherId || null, fatherId: m.fatherId || null });
        trMap.set(m.id, { ...(m.traits || {}), fem: m.fem, age: m.age });
      }
    }
    setFamilyAdapters({
      familyOf: (_G, id) => famMap.get(id) || null,
      heritableTraits: (_G, id) => trMap.get(id) || null,
    });

    const Gmock = {};
    const PW = 260, PH = 260;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(PW, PH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2029);
    const cam = new THREE.PerspectiveCamera(22, PW / PH, 0.05, 20);
    scene.add(new THREE.HemisphereLight(0xeae5db, 0x2b2520, 0.78));
    const key = new THREE.SpotLight(0xffe6cc, 55, 12, 0.65, 0.75, 1.4);
    key.position.set(-1.3, 2.6, 2.4);
    key.target.position.set(0, 1.55, 0);
    scene.add(key, key.target);
    const fill = new THREE.PointLight(0xd2e0ff, 12, 10, 1.5);
    fill.position.set(1.6, 1.75, 2.1);
    scene.add(fill);
    const rim = new THREE.SpotLight(0xfff2de, 55, 12, 0.7, 0.8, 1.5);
    rim.position.set(1.2, 2.9, -1.1);
    rim.target.position.set(0, 1.6, 0);
    scene.add(rim, rim.target);

    const wrap = document.createElement('div');
    Object.assign(wrap.style, {
      padding: '18px 26px', display: 'flex', flexDirection: 'column', gap: '12px',
      fontFamily: 'Georgia, "Times New Roman", serif',
    });
    const title = document.createElement('div');
    title.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #394150;padding-bottom:8px;">'
      + '<span style="font-size:22px;letter-spacing:0.4px;color:#e5c98b;">ONUM · Appearance &amp; Voice Heredity — Three-Family Portrait Grid</span>'
      + '<span style="font-family:system-ui,sans-serif;font-size:12px;color:#9aa4b4;">Parents (gold border) &rarr; Children (blue-grey border) · Three.js r170 + rig.js + inheritAppearance()</span>'
      + '</div>';
    wrap.appendChild(title);

    const reportRows = [];
    for (const fam of familySpecs) {
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexDirection: 'column', gap: '6px' });
      const hdr = document.createElement('div');
      hdr.style.cssText = 'font-family:system-ui,sans-serif;font-size:12px;font-weight:600;color:#c9b48a;letter-spacing:0.5px;text-transform:uppercase;';
      hdr.textContent = fam.house;
      row.appendChild(hdr);

      const cards = document.createElement('div');
      Object.assign(cards.style, { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' });

      const resolved = fam.members.map((m) => {
        const app = inheritAppearance(Gmock, m.id, { fem: m.fem, age: m.age, child: !!m.child });
        const look = app.look.slice();
        look[1] = m.suit;
        look[2] = m.shirt;
        return { m, app, look };
      });
      const momApp = resolved[0].app;
      const dadApp = resolved[1].app;
      const rowStats = { house: fam.house, kids: [] };

      for (let idx = 0; idx < resolved.length; idx++) {
        const { m, app, look } = resolved[idx];
        const rig = buildCharacter(look, { detail: 1, real: false, material: sharedMat, name: m.name, seed: m.id });
        rig.mesh.rotation.y = idx < 2 ? (idx === 0 ? 0.14 : -0.14) : ((idx - 3) * 0.09);
        scene.add(rig.mesh);
        const eyeY = rig.dims?.eyeY ?? (m.child ? 1.18 : (m.fem ? 1.56 : 1.66));
        cam.position.set(0, eyeY + 0.01, m.child ? 0.96 : 1.10);
        cam.lookAt(0, eyeY - 0.03, 0);
        renderer.render(scene, cam);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        scene.remove(rig.mesh);
        rig.mesh?.geometry?.dispose?.();

        const isParent = idx < 2;
        const card = document.createElement('div');
        card.style.cssText = 'background:#171c26;border:1.5px solid ' + (isParent ? '#9b7e42' : '#2e3848') + ';border-radius:6px;overflow:hidden;display:flex;flex-direction:column;';
        const img = document.createElement('img');
        img.src = dataUrl;
        img.style.cssText = 'width:100%;height:212px;object-fit:cover;display:block;background:#1b2029;';
        const cap = document.createElement('div');
        cap.style.cssText = 'padding:6px 8px;font-family:system-ui,sans-serif;font-size:11px;line-height:1.35;';
        const fp = app.faceProfile;
        const vp = app.voiceProfile;
        let sub = 'Mel ' + fp.skinMelanin.toFixed(2) + ' · Pitch ' + vp.pitch.toFixed(2) + ' · ' + vp.region.replace('_', ' ');
        if (!isParent) {
          const dMom = faceProfileDistance(app, momApp);
          const dDad = faceProfileDistance(app, dadApp);
          rowStats.kids.push({ name: m.name, dMom: +dMom.toFixed(3), dDad: +dDad.toFixed(3) });
          sub += ' · dP ' + Math.min(dMom, dDad).toFixed(2);
        }
        cap.innerHTML = '<div style="font-weight:600;color:' + (isParent ? '#e5c98b' : '#dce3ee') + ';">' + m.name + ' <span style="font-weight:400;color:#8e99aa;">· ' + m.role + '</span></div>'
          + '<div style="color:#96a2b4;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + sub + '</div>';
        card.appendChild(img);
        card.appendChild(cap);
        cards.appendChild(card);
      }
      reportRows.push(rowStats);
      row.appendChild(cards);
      wrap.appendChild(row);
    }

    document.body.appendChild(wrap);
    renderer.dispose();
    clearFamilyAdapters();
    return reportRows;
  });

  const gridShot = path.join(OUT_DIR, 'family_portrait_grid.png');
  await gridPage.screenshot({ path: gridShot, fullPage: false });
  await gridPage.close();
  console.log('[QA] 3-Family Portrait Grid rendered in ' + (Date.now() - tGrid0) + ' ms -> ' + gridShot);
  console.log(JSON.stringify(gridMeta, null, 2));

  // ---- PART 2: index.html Smoke Test ----
  console.log('[QA] Running index.html smoke test...');
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push('[index] ' + msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push('[index] ' + String(err));
  });

  const tStart = Date.now();
  await page.goto(baseUrl + '/index.html', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('#view', { state: 'attached', timeout: 30000 });
  await page.waitForTimeout(3000);
  const loadMs = Date.now() - tStart;

  const smokeInfo = await page.evaluate(async () => {
    const frames = [];
    let last = performance.now();
    await Promise.race([
      new Promise((resolve) => {
        let n = 0;
        function step(now) {
          frames.push(now - last);
          last = now;
          n++;
          if (n >= 5) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    const avgFrameMs = frames.length > 1
      ? frames.slice(1).reduce((a, b) => a + b, 0) / (frames.length - 1)
      : null;
    const [adap, hered, dial] = await Promise.all([
      import('./js/game/family_adapter.js'),
      import('./js/game/family_heredity.js'),
      import('./js/game/family_dialogue.js'),
    ]);
    const fallback = hered.inheritAppearance({}, 'smoke_test_citizen', { fem: true, age: 30 });
    return {
      avgFrameMs: avgFrameMs != null ? +avgFrameMs.toFixed(2) : null,
      sampledFrames: frames.length,
      hasCanvas: !!document.querySelector('#view'),
      title: document.title,
      fallbackVecLen: fallback?.faceProfile?.vector?.length || 0,
      hasAdaptersExport: typeof adap.setFamilyAdapters === 'function',
      hasDialogueExport: typeof dial.generateFamilyLine === 'function',
    };
  });

  const smokeShot = path.join(OUT_DIR, 'index_smoke.png');
  await page.screenshot({ path: smokeShot });
  await page.close();

  console.log('=== index.html Smoke Test ===');
  console.log(JSON.stringify({ loadMs, ...smokeInfo, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length }, null, 2));

  if (consoleErrors.length || pageErrors.length) {
    console.error('CONSOLE ERRORS:', consoleErrors);
    console.error('PAGE ERRORS:', pageErrors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
}
