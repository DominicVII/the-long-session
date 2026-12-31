// VENUS-INTERIORS: Reusable, 100% disposable architectural & furniture kit for military/naval/aviation interiors.
// Uses merged BufferGeometries + THREE.InstancedMesh for repeated props, procedural CanvasTextures, and seeded RNG (zero Math.random()).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = (typeof seed === 'string' ? hashStr(seed) : (seed >>> 0)) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bx(w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (x || y || z) g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

export function cyl(rt, rb, h, seg = 10, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

export function cleanMerge(list) {
  const clean = [];
  for (const g of list) {
    if (!g) continue;
    const o = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(o.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') o.deleteAttribute(k);
    }
    clean.push(o);
  }
  if (!clean.length) return null;
  if (clean.length === 1) return clean[0];
  const merged = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  return merged;
}

export function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return t;
}

export function woodPlankTex(base = '#6b4c30', grain = '#4a311c', seam = '#2d1c0f', seed = 'wood', rx = 4, ry = 4) {
  const rng = makeRng(seed);
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const shade = (rng() - 0.5) * 18;
      ctx.fillStyle = shade > 0 ? 'rgba(255,235,200,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, w, rh);
      ctx.strokeStyle = grain;
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = 0.14 + rng() * 0.16;
        ctx.beginPath();
        const gy = y + 3 + rng() * (rh - 6);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(w * 0.33, gy + (rng() - 0.5) * 4, w * 0.66, gy + (rng() - 0.5) * 4, w, gy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = seam;
      ctx.fillRect(0, y, w, 1.5);
      const vx = Math.floor(rng() * w);
      ctx.fillRect(vx, y, 1.5, rh);
    }
  }, rx, ry);
}

export function tileFloorTex(c1 = '#cfd5d8', c2 = '#aeb8be', grout = '#7a848a', cells = 8, rx = 4, ry = 4) {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    const s = w / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
        ctx.fillRect(x * s, y * s, s, s);
        ctx.strokeStyle = grout;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x * s + 0.5, y * s + 0.5, s - 1, s - 1);
      }
    }
  }, rx, ry);
}

export function concreteFloorTex(base = '#6f7375', seed = 'conc', rx = 4, ry = 4) {
  const rng = makeRng(seed);
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 5, 2 + rng() * 5);
    }
    ctx.strokeStyle = 'rgba(30,34,36,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.stroke();
  }, rx, ry);
}

export function tacticalMapTex(title, sub, theme = 'army', seed = 'map') {
  const rng = makeRng(seed);
  return makeCanvasTex(512, 320, (ctx, w, h) => {
    const bg = theme === 'navy' ? '#132a42' : theme === 'air' ? '#142336' : '#dcd2b4';
    const ink = theme === 'army' ? '#2c261c' : '#cde4f5';
    const accent = theme === 'navy' ? '#e8c468' : theme === 'air' ? '#62d0ff' : '#a82b20';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = theme === 'army' ? 'rgba(60,50,35,0.22)' : 'rgba(160,210,245,0.18)';
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 48); ctx.lineTo(x, h - 16); ctx.stroke(); }
    for (let y = 56; y < h - 16; y += 32) { ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(w - 16, y); ctx.stroke(); }
    // Coast / river contour
    ctx.strokeStyle = theme === 'army' ? '#4a728c' : '#4fa3d1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20, h * 0.65);
    ctx.bezierCurveTo(w * 0.3, h * 0.45, w * 0.55, h * 0.78, w - 20, h * 0.42);
    ctx.stroke();
    // Contours / flight corridors
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(70, h * 0.35);
    ctx.lineTo(w * 0.48, h * 0.52);
    ctx.lineTo(w * 0.82, h * 0.32);
    ctx.stroke();
    ctx.setLineDash([]);
    // Markers
    for (let i = 0; i < 6; i++) {
      const mx = 60 + rng() * (w - 120);
      const my = 72 + rng() * (h - 110);
      ctx.fillStyle = i % 2 === 0 ? accent : ink;
      ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - 10, my - 7, 20, 14);
    }
    // Header bar
    ctx.fillStyle = theme === 'army' ? '#243022' : '#0b1829';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#f2e8cc';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, 24);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#c8d6e0';
    ctx.fillText(sub, w / 2, 40);
    // Border
    ctx.strokeStyle = '#6c5234';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
}

export function blueprintTex(title = 'FRIGATE HULL LINES — DRYDOCK NO. 1') {
  return makeCanvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#184478';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(220,240,255,0.16)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 20; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = '#e8f4ff';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    // Hull profile
    ctx.beginPath();
    ctx.moveTo(56, 170); ctx.lineTo(430, 170); ctx.lineTo(462, 130);
    ctx.lineTo(340, 128); ctx.lineTo(320, 96); ctx.lineTo(220, 96);
    ctx.lineTo(205, 130); ctx.lineTo(68, 132); ctx.closePath();
    ctx.stroke();
    // Bulkhead ribs
    for (let x = 90; x <= 410; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 132); ctx.lineTo(x, 170); ctx.stroke();
    }
    // Plan view below
    ctx.beginPath();
    ctx.ellipse(256, 232, 185, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(title, 26, 40);
    ctx.font = '12px monospace';
    ctx.fillText('SCALE 1:48 · ESOPUS NAVY YARD SHIPWRIGHT OFFICE', 26, 60);
  });
}

export function gaugePanelTex(title = 'GRAVING DRYDOCK NO. 1 · CAISSON & PUMP CONTROL') {
  return makeCanvasTex(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#262d33';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5c6670';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#e8d7a0';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, 26);
    const labels = ['MAIN PUMP', 'CAISSON PSI', 'SUMP LVL', 'FLOOD VLV', 'BILGE AUX'];
    for (let i = 0; i < 5; i++) {
      const cx = 58 + i * 98, cy = 98;
      ctx.fillStyle = '#f2efe4';
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b89448'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      const ang = -2.2 + i * 0.72;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26); ctx.stroke();
      ctx.fillStyle = i === 1 ? '#d94032' : '#35b864';
      ctx.beginPath(); ctx.arc(cx, cy + 52, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cfd8e0';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(labels[i], cx, cy + 74);
    }
  });
}

export function boardTex(title, lines, opts = {}) {
  const bg = opts.bg || '#1e2c22';
  const border = opts.border || '#7a5a36';
  const fg = opts.fg || '#f0ebd6';
  const accent = opts.accent || '#e2c275';
  return makeCanvasTex(512, 288, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, 42);
    ctx.fillStyle = accent;
    ctx.fillRect(36, 54, w - 72, 2);
    ctx.fillStyle = fg;
    ctx.font = '16px monospace';
    ctx.textAlign = 'left';
    (lines || []).slice(0, 8).forEach((ln, idx) => {
      ctx.fillText(String(ln).slice(0, 48), 32, 86 + idx * 25);
    });
  });
}

export function exitSignTex(label = 'EXIT · STEP OUTSIDE') {
  return makeCanvasTex(384, 96, (ctx, w, h) => {
    ctx.fillStyle = '#18241d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4b46a';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#fff3cf';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 2);
  });
}

// Collector manages batched merged meshes, instanced meshes, materials, textures, and lights for 100% disposal.
export function createBuilder(root) {
  const buckets = new Map();
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const matMap = new Map();
  const instGroups = new Map();

  const trackTex = (t) => { ownedTex.push(t); return t; };
  const mat = (key, opts) => {
    const m = new THREE.MeshStandardMaterial(opts);
    ownedMats.push(m);
    if (key) matMap.set(key, m);
    return m;
  };
  const getMat = (key) => matMap.get(key);

  const pushGeo = (matKey, g) => {
    if (!g) return;
    if (!buckets.has(matKey)) buckets.set(matKey, []);
    buckets.get(matKey).push(g);
  };

  // Register a prototype geometry (already centered) for InstancedMesh placement
  const addInstance = (key, protoFn, matKey, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
    if (!instGroups.has(key)) {
      const geo = protoFn();
      ownedGeos.push(geo);
      instGroups.set(key, { geo, matKey, items: [] });
    }
    instGroups.get(key).items.push({ x, y, z, ry, sx, sy, sz });
  };

  const addPlane = (w, h, tex, x, y, z, ry = 0, rx = 0, emissive = false) => {
    trackTex(tex);
    const m = mat(null, emissive
      ? { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.5 }
      : { map: tex, roughness: 0.72 });
    const g = new THREE.PlaneGeometry(w, h);
    ownedGeos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = ry;
    mesh.rotation.x = rx;
    root.add(mesh);
    return mesh;
  };

  const addLight = (x, y, z, color = 0xffe4b8, intensity = 16, distance = 15) => {
    const l = new THREE.PointLight(color, intensity, distance, 1.5);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  };

  // Standard shared palette
  mat('woodDark',   { color: 0x4b311d, roughness: 0.62 });
  mat('woodMid',    { color: 0x7a5434, roughness: 0.64 });
  mat('woodLight',  { color: 0xa88156, roughness: 0.68 });
  mat('steel',      { color: 0x5c666e, roughness: 0.44, metalness: 0.68 });
  mat('steelDark',  { color: 0x30363b, roughness: 0.48, metalness: 0.72 });
  mat('steelLight', { color: 0x9aa6b0, roughness: 0.34, metalness: 0.78 });
  mat('olive',      { color: 0x49563c, roughness: 0.72 });
  mat('navyBlue',   { color: 0x1b3352, roughness: 0.66 });
  mat('airBlue',    { color: 0x2b4b75, roughness: 0.64 });
  mat('crimson',    { color: 0x862422, roughness: 0.68 });
  mat('brass',      { color: 0xc8a148, roughness: 0.30, metalness: 0.86 });
  mat('blanket',    { color: 0x5a6349, roughness: 0.88 });
  mat('blanketNav', { color: 0x283e5c, roughness: 0.86 });
  mat('linen',      { color: 0xe6e0cf, roughness: 0.88 });
  mat('porcelain',  { color: 0xeef2f4, roughness: 0.26, metalness: 0.08 });
  mat('leather',    { color: 0x3d2417, roughness: 0.56 });
  mat('paper',      { color: 0xebe4cf, roughness: 0.85 });
  mat('glass',      { color: 0xa8cde0, roughness: 0.14, metalness: 0.18, transparent: true, opacity: 0.38 });
  mat('winGlow',    { color: 0xd8eaf5, emissive: 0xb7d4e8, emissiveIntensity: 0.45, roughness: 0.25 });
  mat('lampGlow',   { color: 0xfff2cc, emissive: 0xffdf99, emissiveIntensity: 1.0, roughness: 0.2 });
  mat('cageMesh',   { color: 0x3c4348, roughness: 0.5, metalness: 0.75 });
  mat('screenGlow', { color: 0x1f364d, emissive: 0x1a3b5c, emissiveIntensity: 0.5, roughness: 0.4 });
  mat('wainscot',   { color: 0x5b4634, roughness: 0.68 });
  mat('trim',       { color: 0xd8d0be, roughness: 0.72 });
  mat('plaster',    { color: 0xdcd5c4, roughness: 0.82 });
  mat('plasterNav', { color: 0xd2d8de, roughness: 0.80 });
  mat('plasterAir', { color: 0xdce2e8, roughness: 0.78 });
  mat('ceiling',    { color: 0xc8c4b8, roughness: 0.88 });
  mat('beam',       { color: 0x3d2d20, roughness: 0.72 });

  const finalize = () => {
    for (const [matKey, geos] of buckets.entries()) {
      const m = matMap.get(matKey);
      if (!m || !geos.length) continue;
      const merged = cleanMerge(geos);
      if (!merged) continue;
      ownedGeos.push(merged);
      const mesh = new THREE.Mesh(merged, m);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    const dummy = new THREE.Object3D();
    for (const { geo, matKey, items } of instGroups.values()) {
      const m = matMap.get(matKey);
      if (!m || !items.length) continue;
      const inst = new THREE.InstancedMesh(geo, m, items.length);
      items.forEach((it, idx) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, it.ry, 0);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      root.add(inst);
    }
    return { ownedGeos, ownedMats, ownedTex };
  };

  return { mat, getMat, trackTex, pushGeo, addInstance, addPlane, addLight, finalize };
}

// ------------------------------------------------------------------ Architectural helpers

export function addPendantLamp(B, x, H, z, withLight = true, lightColor = 0xffe5b8, intensity = 15, dist = 14) {
  const drop = 0.52;
  B.pushGeo('steelDark', cyl(0.015, 0.015, drop, 6, x, H - drop / 2, z));
  B.pushGeo('steelDark', cyl(0.06, 0.28, 0.16, 12, x, H - drop - 0.06, z));
  B.pushGeo('lampGlow', cyl(0.07, 0.09, 0.12, 10, x, H - drop - 0.15, z));
  if (withLight) B.addLight(x, H - drop - 0.35, z, lightColor, intensity, dist);
}

// Interior door frame (2.15 m tall x 1.6 m wide double door) with illuminated Exit transom sign
export function addExitDoor(B, x, z, ry = 0, signLabel = 'EXIT · STEP OUTSIDE') {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (matKey, w, h, d, lx, ly, lz) => {
    const wx = x + lx * c + lz * s;
    const wz = z - lx * s + lz * c;
    B.pushGeo(matKey, bx(w, h, d, wx, ly, wz, ry));
  };
  put('woodDark', 1.56, 2.15, 0.12, 0, 1.075, 0.02);
  put('trim', 0.14, 2.28, 0.20, -0.84, 1.14, 0.03);
  put('trim', 0.14, 2.28, 0.20, 0.84, 1.14, 0.03);
  put('trim', 1.84, 0.14, 0.22, 0, 2.24, 0.03);
  put('steelDark', 0.03, 2.08, 0.14, 0, 1.06, 0.03);
  put('brass', 0.05, 0.30, 0.08, -0.14, 1.05, 0.11);
  put('brass', 0.05, 0.30, 0.08, 0.14, 1.05, 0.11);
  const sx = x + 0.16 * s, sz = z + 0.16 * c;
  B.addPlane(1.45, 0.36, exitSignTex(signLabel), sx, 2.58, sz, ry, 0, true);
}

// Frosted interior daylight window with sill and mullions
export function addWindow(B, x, y, z, w, h, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (matKey, bw, bh, bd, lx, ly, lz) => {
    const wx = x + lx * c + lz * s;
    const wz = z - lx * s + lz * c;
    B.pushGeo(matKey, bx(bw, bh, bd, wx, ly, wz, ry));
  };
  put('winGlow', w, h, 0.06, 0, y + h / 2, 0.04);
  put('trim', w + 0.18, 0.10, 0.18, 0, y - 0.03, 0.08);
  put('trim', w + 0.14, 0.09, 0.14, 0, y + h + 0.04, 0.06);
  put('trim', 0.08, h + 0.12, 0.14, -w / 2 - 0.03, y + h / 2, 0.06);
  put('trim', 0.08, h + 0.12, 0.14, w / 2 + 0.03, y + h / 2, 0.06);
  put('trim', 0.05, h, 0.10, 0, y + h / 2, 0.07);
  put('trim', w, 0.05, 0.10, 0, y + h * 0.55, 0.07);
}

// ------------------------------------------------------------------ Furniture prototypes & builders

const PROTO = {
  footlockerBody: () => cleanMerge([
    bx(0.86, 0.38, 0.46, 0, 0.19, 0),
    bx(0.88, 0.06, 0.48, 0, 0.40, 0),
  ]),
  footlockerTrim: () => cleanMerge([
    bx(0.89, 0.04, 0.04, 0, 0.38, 0.24),
    bx(0.08, 0.10, 0.04, 0, 0.36, 0.25),
    bx(0.05, 0.40, 0.49, -0.42, 0.20, 0),
    bx(0.05, 0.40, 0.49, 0.42, 0.20, 0),
  ]),
  lockerBody: () => cleanMerge([
    bx(0.62, 1.92, 0.52, 0, 0.96, 0),
    bx(0.64, 0.08, 0.54, 0, 0.04, 0),
  ]),
  lockerDetail: () => cleanMerge([
    bx(0.46, 0.04, 0.03, 0, 1.66, 0.27),
    bx(0.46, 0.04, 0.03, 0, 1.58, 0.27),
    bx(0.46, 0.04, 0.03, 0, 1.50, 0.27),
    bx(0.04, 0.18, 0.04, 0.22, 1.05, 0.28),
  ]),
  chairWood: () => cleanMerge([
    bx(0.46, 0.05, 0.44, 0, 0.45, 0),
    bx(0.05, 0.45, 0.05, -0.19, 0.225, -0.18),
    bx(0.05, 0.45, 0.05, 0.19, 0.225, -0.18),
    bx(0.05, 0.45, 0.05, -0.19, 0.225, 0.18),
    bx(0.05, 0.45, 0.05, 0.19, 0.225, 0.18),
    bx(0.05, 0.48, 0.05, -0.19, 0.69, -0.19),
    bx(0.05, 0.48, 0.05, 0.19, 0.69, -0.19),
    bx(0.44, 0.14, 0.04, 0, 0.84, -0.19),
    bx(0.42, 0.09, 0.04, 0, 0.66, -0.19),
  ]),
  readyChairFrame: () => cleanMerge([
    bx(0.54, 0.06, 0.48, 0, 0.45, 0),
    bx(0.05, 0.45, 0.42, -0.25, 0.225, 0),
    bx(0.05, 0.45, 0.42, 0.25, 0.225, 0),
    bx(0.52, 0.48, 0.06, 0, 0.72, -0.22),
    bx(0.05, 0.22, 0.36, 0.28, 0.56, 0.06),
  ]),
  readyChairTablet: () => bx(0.32, 0.03, 0.42, 0.34, 0.68, 0.16),
  filingCab: () => cleanMerge([
    bx(0.48, 1.32, 0.62, 0, 0.66, 0),
    bx(0.44, 0.28, 0.03, 0, 0.22, 0.32),
    bx(0.44, 0.28, 0.03, 0, 0.53, 0.32),
    bx(0.44, 0.28, 0.03, 0, 0.84, 0.32),
    bx(0.44, 0.28, 0.03, 0, 1.15, 0.32),
  ]),
  filingPulls: () => cleanMerge([
    bx(0.12, 0.03, 0.04, 0, 0.24, 0.34),
    bx(0.12, 0.03, 0.04, 0, 0.55, 0.34),
    bx(0.12, 0.03, 0.04, 0, 0.86, 0.34),
    bx(0.12, 0.03, 0.04, 0, 1.17, 0.34),
  ]),
};

export function addFootlocker(B, x, z, ry = 0, matKey = 'olive') {
  B.addInstance('fl:' + matKey, PROTO.footlockerBody, matKey, x, 0, z, ry);
  B.addInstance('fl:trim', PROTO.footlockerTrim, 'steelDark', x, 0, z, ry);
}

export function addWallLocker(B, x, z, ry = 0, matKey = 'steel') {
  B.addInstance('lk:' + matKey, PROTO.lockerBody, matKey, x, 0, z, ry);
  B.addInstance('lk:det', PROTO.lockerDetail, 'steelDark', x, 0, z, ry);
}

export function addChair(B, x, z, ry = 0, matKey = 'woodDark') {
  B.addInstance('ch:' + matKey, PROTO.chairWood, matKey, x, 0, z, ry);
}

export function addReadyChair(B, x, z, ry = 0, matKey = 'airBlue') {
  B.addInstance('rc:' + matKey, PROTO.readyChairFrame, matKey, x, 0, z, ry);
  B.addInstance('rc:tab', PROTO.readyChairTablet, 'woodLight', x, 0, z, ry);
}

export function addFilingCabinet(B, x, z, ry = 0, matKey = 'steel') {
  B.addInstance('fc:' + matKey, PROTO.filingCab, matKey, x, 0, z, ry);
  B.addInstance('fc:pull', PROTO.filingPulls, 'brass', x, 0, z, ry);
}

// Double-tier military/naval bunk bed (length 2.05m along X, width 0.96m along Z before rotation)
export function addBunk(B, x, z, ry = 0, blanketKey = 'blanket', frameKey = 'steelDark') {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, w, h, d, lx, ly, lz) => {
    B.pushGeo(mk, bx(w, h, d, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  // 4 corner posts
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-0.44, 0.44]) {
      put(frameKey, 0.055, 1.88, 0.055, sx, 0.94, sz);
    }
  }
  // Lower & upper frames, mattresses, pillows, folded blankets
  for (const by of [0.42, 1.34]) {
    put(frameKey, 2.0, 0.06, 0.92, 0, by, 0);
    put('linen', 1.90, 0.14, 0.84, 0, by + 0.10, 0);
    put('linen', 0.34, 0.12, 0.62, -0.74, by + 0.21, 0);
    put(blanketKey, 1.36, 0.16, 0.86, 0.24, by + 0.12, 0);
  }
  // Headboard / footboard crossbars + side ladder
  for (const sx of [-0.98, 0.98]) {
    put(frameKey, 0.04, 0.05, 0.88, sx, 0.78, 0);
    put(frameKey, 0.04, 0.05, 0.88, sx, 1.70, 0);
  }
  put(frameKey, 0.04, 1.48, 0.04, 0.45, 0.74, 0.47);
  put(frameKey, 0.04, 1.48, 0.04, 0.85, 0.74, 0.47);
  for (const ly of [0.35, 0.68, 1.01, 1.34]) {
    put(frameKey, 0.40, 0.035, 0.035, 0.65, ly, 0.47);
  }
}

// Executive or clerk desk with twin pedestals, blotter, desk lamp, stacked folders, and tucked chair
export function addDesk(B, x, z, ry = 0, opts = {}) {
  const matKey = opts.mat || 'woodDark';
  const w = opts.w || 1.65, d = opts.d || 0.82;
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put(matKey, w, 0.06, d, 0, 0.75, 0);
  put(matKey, 0.40, 0.72, d - 0.08, -w / 2 + 0.24, 0.36, 0);
  put(matKey, 0.40, 0.72, d - 0.08, w / 2 - 0.24, 0.36, 0);
  put(matKey, w - 0.88, 0.56, 0.05, 0, 0.44, -d / 2 + 0.12);
  // Brass drawer pulls
  for (const sx of [-w / 2 + 0.24, w / 2 - 0.24]) {
    for (const py of [0.22, 0.42, 0.60]) {
      put('brass', 0.10, 0.025, 0.03, sx, py, d / 2 - 0.03);
    }
  }
  // Blotter, papers, brass desk lamp
  put('leather', 0.62, 0.015, 0.40, 0, 0.79, 0.05);
  put('paper', 0.24, 0.02, 0.30, -0.46, 0.79, 0.04);
  put('paper', 0.22, 0.02, 0.28, -0.42, 0.81, 0.02);
  put('brass', 0.12, 0.04, 0.12, w / 2 - 0.22, 0.80, -0.18);
  put('brass', 0.03, 0.34, 0.03, w / 2 - 0.22, 0.98, -0.18);
  put('lampGlow', 0.22, 0.10, 0.14, w / 2 - 0.22, 1.14, -0.14);
  if (opts.chair !== false) {
    const cx = x + 0.66 * s, cz = z + 0.66 * c;
    addChair(B, cx, cz, ry + Math.PI, opts.chairMat || 'woodDark');
  }
}

// Long mess hall table with benches on both sides and steel trays
export function addMessTable(B, x, z, ry = 0, len = 3.2) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put('woodMid', len, 0.06, 0.86, 0, 0.76, 0);
  put('steelDark', len - 0.3, 0.06, 0.06, 0, 0.26, 0);
  for (const sx of [-len / 2 + 0.28, len / 2 - 0.28]) {
    put('steelDark', 0.07, 0.74, 0.72, sx, 0.37, 0);
  }
  // Twin benches
  for (const sz of [-0.66, 0.66]) {
    put('woodMid', len - 0.12, 0.05, 0.28, 0, 0.45, sz);
    for (const sx of [-len / 2 + 0.35, 0, len / 2 - 0.35]) {
      put('steelDark', 0.06, 0.43, 0.24, sx, 0.215, sz);
    }
  }
  // Steel mess trays
  for (let tx = -len / 2 + 0.55; tx <= len / 2 - 0.55; tx += 0.78) {
    put('steelLight', 0.36, 0.02, 0.26, tx, 0.80, -0.22);
    put('steelLight', 0.36, 0.02, 0.26, tx, 0.80, 0.22);
  }
}

// Mess hall stainless steel serving line with steam pans, sneeze guard, and tray rail
export function addServingLine(B, x, z, ry = 0, len = 6.0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put('steel', len, 0.90, 0.85, 0, 0.45, 0);
  put('steelLight', len + 0.06, 0.06, 0.92, 0, 0.93, 0);
  // Front tray slide rail
  put('steelLight', len, 0.04, 0.22, 0, 0.82, 0.54);
  // Steam pans
  for (let px = -len / 2 + 0.55; px <= len / 2 - 0.55; px += 0.82) {
    put('steelDark', 0.62, 0.05, 0.46, px, 0.96, -0.06);
  }
  // Sneeze guard stanchions & glass canopy
  for (let px = -len / 2 + 0.25; px <= len / 2 - 0.2; px += 1.8) {
    put('brass', 0.04, 0.54, 0.04, px, 1.22, 0.28);
  }
  put('glass', len - 0.1, 0.03, 0.56, 0, 1.48, 0.06);
  put('glass', len - 0.1, 0.44, 0.03, 0, 1.26, 0.32);
}

// Shipwright / flight-planning angled drafting table with blueprint and brass lamp
export function addDraftingTable(B, x, z, ry = 0, tex = null) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz, rx = 0) => {
    const g = bx(bw, bh, bd, 0, 0, 0, 0, rx);
    if (ry) g.rotateY(ry);
    g.translate(x + lx * c + lz * s, ly, z - lx * s + lz * c);
    B.pushGeo(mk, g);
  };
  for (const sx of [-0.72, 0.72]) {
    put('woodDark', 0.08, 0.92, 0.72, sx, 0.46, 0);
  }
  put('woodDark', 1.44, 0.08, 0.08, 0, 0.26, 0);
  put('woodLight', 1.72, 0.05, 1.06, 0, 0.96, 0, 0.22);
  put('brass', 1.56, 0.03, 0.04, 0, 0.87, 0.48);
  if (tex) {
    const px = x + 0.02 * s, pz = z + 0.02 * c;
    B.addPlane(1.38, 0.84, tex, px, 1.01, pz, ry, -Math.PI / 2 + 0.22);
  }
  // Drafting stool
  const sx = x + 0.78 * s, sz = z + 0.78 * c;
  B.pushGeo('steelDark', cyl(0.035, 0.035, 0.68, 8, sx, 0.34, sz));
  B.pushGeo('woodMid', cyl(0.18, 0.18, 0.05, 12, sx, 0.69, sz));
}

// Radio / telegraph operations console
export function addRadioConsole(B, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put('steelDark', 1.45, 0.76, 0.70, 0, 0.38, 0);
  put('woodMid', 1.50, 0.05, 0.76, 0, 0.78, 0);
  put('steelDark', 1.32, 0.56, 0.36, 0, 1.08, -0.15);
  put('lampGlow', 0.38, 0.12, 0.04, -0.34, 1.18, 0.04);
  put('lampGlow', 0.26, 0.10, 0.04, 0.26, 1.18, 0.04);
  for (let i = -3; i <= 3; i++) {
    put('brass', 0.05, 0.05, 0.05, i * 0.15, 0.96, 0.05);
  }
  put('steelLight', 0.03, 0.85, 0.03, 0.56, 1.65, -0.22);
}

// Dry-dock caisson & pump control console with brass valve wheels and gauge panel
export function addDryDockConsole(B, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put('steelDark', 3.4, 0.96, 0.88, 0, 0.48, 0);
  put('steel', 3.46, 0.06, 0.94, 0, 0.99, 0);
  put('steelDark', 3.3, 0.62, 0.34, 0, 1.32, -0.24);
  // Gauge panel texture on upper face
  const gx = x + (-0.06) * s, gz = z + (-0.06) * c;
  B.addPlane(3.15, 0.56, gaugePanelTex(), gx, 1.33, gz, ry, 0, true);
  // Brass control levers & valve wheels along front apron
  for (const lx of [-1.1, -0.35, 0.35, 1.1]) {
    put('brass', 0.05, 0.24, 0.05, lx, 1.10, 0.18);
    put('crimson', 0.09, 0.07, 0.07, lx, 1.23, 0.18);
  }
  for (const lx of [-1.0, 0, 1.0]) {
    const wx = x + lx * c + 0.48 * s, wz = z - lx * s + 0.48 * c;
    B.pushGeo('brass', cyl(0.18, 0.18, 0.05, 12, wx, 0.68, wz, Math.PI / 2));
  }
}

// Armory rifle rack with 6 vertical rifles
export function addRifleRack(B, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put('woodDark', 1.48, 0.12, 0.42, 0, 0.06, 0);
  put('woodDark', 0.08, 1.16, 0.38, -0.70, 0.64, 0);
  put('woodDark', 0.08, 1.16, 0.38, 0.70, 0.64, 0);
  put('woodDark', 1.48, 0.08, 0.16, 0, 0.94, -0.06);
  for (let i = 0; i < 6; i++) {
    const rx = -0.52 + i * 0.208;
    put('woodMid', 0.06, 0.56, 0.10, rx, 0.40, 0.02);
    put('steelDark', 0.035, 0.78, 0.035, rx, 0.94, -0.02);
  }
}

// Armory wire-mesh security cage partition with issue counter hatch
export function addArmoryCage(B, x0, x1, z, H = 3.0, hatchX = 0) {
  const len = x1 - x0;
  // Lower solid knee wall
  B.pushGeo('steelDark', bx(len, 1.05, 0.16, (x0 + x1) / 2, 0.525, z));
  B.pushGeo('woodMid', bx(len + 0.08, 0.06, 0.36, (x0 + x1) / 2, 1.08, z));
  // Vertical security bars & horizontal rails above counter (leaving issue hatch open at hatchX ± 0.6)
  B.pushGeo('cageMesh', bx(len, 0.08, 0.08, (x0 + x1) / 2, H - 0.08, z));
  B.pushGeo('cageMesh', bx(len, 0.07, 0.07, (x0 + x1) / 2, 1.98, z));
  for (let x = x0 + 0.15; x <= x1 - 0.1; x += 0.22) {
    const inHatch = Math.abs(x - hatchX) < 0.62;
    if (inHatch) {
      B.pushGeo('cageMesh', bx(0.035, H - 2.0, 0.035, x, 2.0 + (H - 2.0) / 2, z));
    } else {
      B.pushGeo('cageMesh', bx(0.035, H - 1.12, 0.035, x, 1.12 + (H - 1.12) / 2, z));
    }
  }
  // Hatch frame
  B.pushGeo('brass', bx(0.07, 0.90, 0.09, hatchX - 0.64, 1.54, z));
  B.pushGeo('brass', bx(0.07, 0.90, 0.09, hatchX + 0.64, 1.54, z));
}

// Latrine washbasin row + toilet stall partitions
export function addLatrineBay(B, x, z, ry = 0, sinks = 3, stalls = 2) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  const sw = sinks * 0.85;
  put('porcelain', sw, 0.12, 0.54, -sw / 2 - 0.3, 0.82, 0);
  for (let i = 0; i < sinks; i++) {
    const lx = -sw - 0.3 + 0.42 + i * 0.85;
    put('porcelain', 0.46, 0.18, 0.36, lx, 0.78, 0.04);
    put('steelLight', 0.05, 0.16, 0.08, lx, 0.94, -0.16);
    put('glass', 0.64, 0.84, 0.03, lx, 1.56, -0.24);
    put('steelDark', 0.68, 0.04, 0.05, lx, 1.13, -0.23);
  }
  // Stalls to the right
  for (let i = 0; i <= stalls; i++) {
    put('steel', 0.06, 1.85, 1.35, 0.4 + i * 1.12, 1.05, 0.40);
  }
  for (let i = 0; i < stalls; i++) {
    const sx = 0.4 + i * 1.12 + 0.56;
    put('steel', 0.96, 1.65, 0.05, sx, 1.05, 1.05);
    put('porcelain', 0.38, 0.42, 0.52, sx, 0.21, 0.12);
    put('porcelain', 0.36, 0.48, 0.18, sx, 0.62, -0.10);
  }
}

// Standing flag / unit guidon on weighted brass staff
export function addFlagStand(B, x, z, flagMat = 'crimson', ry = 0) {
  B.pushGeo('brass', cyl(0.22, 0.26, 0.08, 12, x, 0.04, z));
  B.pushGeo('woodDark', cyl(0.025, 0.03, 2.38, 8, x, 1.22, z));
  B.pushGeo('brass', cyl(0.01, 0.07, 0.16, 8, x, 2.48, z));
  const c = Math.cos(ry), s = Math.sin(ry);
  B.pushGeo(flagMat, bx(0.72, 0.96, 0.06, x + 0.38 * c, 1.84, z - 0.38 * s, ry));
  B.pushGeo('brass', bx(0.72, 0.05, 0.07, x + 0.38 * c, 1.36, z - 0.38 * s, ry));
}

// Wooden ordnance crates & rope barrels
export function addCrateStack(B, x, z, ry = 0, matKey = 'woodMid') {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (mk, bw, bh, bd, lx, ly, lz) => {
    B.pushGeo(mk, bx(bw, bh, bd, x + lx * c + lz * s, ly, z - lx * s + lz * c, ry));
  };
  put(matKey, 0.92, 0.58, 0.64, 0, 0.29, 0);
  put('steelDark', 0.94, 0.04, 0.66, 0, 0.56, 0);
  put(matKey, 0.78, 0.48, 0.54, 0.04, 0.82, -0.02);
  put('olive', 0.62, 0.34, 0.42, 0.78, 0.17, 0.08);
}

export function addRopeBarrel(B, x, z) {
  B.pushGeo('woodDark', cyl(0.32, 0.30, 0.84, 12, x, 0.42, z));
  B.pushGeo('steelDark', cyl(0.33, 0.33, 0.05, 12, x, 0.22, z));
  B.pushGeo('steelDark', cyl(0.33, 0.33, 0.05, 12, x, 0.64, z));
  B.pushGeo('woodLight', cyl(0.26, 0.26, 0.14, 12, x, 0.88, z));
}
