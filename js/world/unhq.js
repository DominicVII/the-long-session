// United Nations Headquarters — River Road Diplomatic Enclave (east of the Canal, x 356..436, z -124..-18).
// Architecture:
//   - UN Flag Plaza: travertine terrace, semicircular row of 9 flagpoles (UN blue flag + Republic + 6 founding realms +
//     Assembly banner), bronze armillary globe monument, limestone benches, boxwood planters, warm uplights.
//   - Secretariat Tower: slender modernist limestone-and-blue-green-glass slab tower with curtain-wall mullions & spire.
//   - General Assembly Pavilion (walk-in):
//       * Delegates' Lobby & Concourse: travertine floor, Charter & Treaty reception desk, lounge seating, 16 mingling
//         waypoints, and a prominent walk-up 3D Illuminated World Map Table showing sovereign territories & UN rulings.
//       * General Assembly Hall: fluted acoustic wood walls, tiered curved delegate arcs (18 desks & chairs facing the
//         rostrum), green-marble Speaker's Rostrum & Presidential Dais, and a luminous Golden UN Olive-Wreath Emblem wall.
//       * Security Council Chamber: dark-walnut paneled room, deep-blue carpet, curved walnut-and-brass horseshoe table
//         with 11 delegate chairs, modernist Peace & Sovereignty mural backdrop, and public/press gallery seating.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G as FURN, signTexture } from './furniture.js';
import { el } from '../util.js';
import { NAME as REALM_NAME, CAPITAL as REALM_CAPITAL } from '../game/peoples.js';

export const UN_HQ_NAME = 'United Nations Headquarters';

export const UN_HQ = {
  x0: 356, x1: 436, z0: -124, z1: -18,
  gx: 396,
  gate: { x: 396, y: 0.15, z: -18, yaw: Math.PI, face: Math.PI },
  entrance: { x: 396, y: 0.25, z: -53.2, yaw: Math.PI, face: Math.PI },
  plaza: { x: 396, y: 0.18, z: -30.0 },
  tower: { x0: 360, x1: 374, z0: -108, z1: -62, h: 48 },
  pavilion: { x0: 378, x1: 434, z0: -120, z1: -54, fy: 0.25 },
  lobby: { x0: 378, x1: 434, z0: -74, z1: -54, h: 7.2 },
  assembly: { x0: 378, x1: 412, z0: -120, z1: -74, h: 11.5 },
  council: { x0: 412, x1: 434, z0: -120, z1: -74, h: 8.8 },
  worldMap: { x: 409, y: 0.25, z: -64 },
};

export const unHqClear = (x, z) =>
  (x > UN_HQ.x0 - 6 && x < UN_HQ.x1 + 6 && z > UN_HQ.z0 - 6 && z < UN_HQ.z1 + 6) ||
  (x > UN_HQ.gx - 10 && x < UN_HQ.gx + 10 && z > -20 && z < -6);

// Founding realms + Republic palette for flags, plaques, and the World Map table
const FOUNDING_MEMBERS = [
  { id: 'republic', name: 'The Republic', capital: 'Aurelis', color: '#21406e', accent: '#d8b454', pos: [0.47, 0.48] },
  { id: 'reach',    name: 'The Reach', capital: 'Vara', color: '#7a2626', accent: '#e4c98a', pos: [0.22, 0.34] },
  { id: 'marches',  name: 'The Free Marches', capital: 'Holt', color: '#2b5d3b', accent: '#d6c37a', pos: [0.32, 0.64] },
  { id: 'horn',     name: 'The Horn League', capital: 'Sefet', color: '#b47422', accent: '#f4e3b2', pos: [0.76, 0.66] },
  { id: 'pale',     name: 'The Pale', capital: 'Winterkirk', color: '#45607c', accent: '#dce8f5', pos: [0.52, 0.19] },
  { id: 'rift',     name: 'The Rift', capital: 'Lowbridge', color: '#5b3a6e', accent: '#d5b9e8', pos: [0.78, 0.35] },
  { id: 'isles',    name: 'The Salt Isles', capital: 'Culm', color: '#1f6c78', accent: '#e8d9a8', pos: [0.18, 0.72] },
];

// ------------------------------------------------------------------ procedural textures
function secretariatGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#4c7e8c');
  bg.addColorStop(0.5, '#3b6a79');
  bg.addColorStop(1, '#2a5361');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  const cols = 8, rows = 8;
  const cw = 512 / cols, ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = '#1f3e49';
    g.fillRect(0, r * ch + ch * 0.68, 512, ch * 0.32);
    for (let col = 0; col < cols; col++) {
      const hash = ((r * 37 + col * 19 + 11) * 2654435761 >>> 0) % 100;
      const x = col * cw + 3, y = r * ch + 3, w = cw - 6, h = ch * 0.62;
      if (hash < 28) {
        g.fillStyle = 'rgba(232, 214, 172, 0.22)';
        g.fillRect(x, y, w, h);
      } else if (hash < 55) {
        g.fillStyle = 'rgba(155, 206, 222, 0.16)';
        g.fillRect(x, y, w, h);
      }
      g.fillStyle = 'rgba(210, 238, 246, 0.08)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.65, y); g.lineTo(x, y + h * 0.7); g.closePath(); g.fill();
    }
    g.fillStyle = '#a9b6bc';
    g.fillRect(0, r * ch, 512, 3);
    g.fillStyle = '#7b8a92';
    g.fillRect(0, r * ch + ch * 0.66, 512, 2);
  }
  for (let col = 0; col <= cols; col++) {
    const x = Math.round(col * cw);
    g.fillStyle = '#b7c3c8';
    g.fillRect(x - 2, 0, 4, 512);
    g.fillStyle = '#607078';
    g.fillRect(x + 2, 0, 1, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.needsUpdate = true;
  return tex;
}

function unEmblemTexture(bgHex = '#23323e', fgHex = '#d8b454', isFlag = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = isFlag ? 340 : 512;
  const g = c.getContext('2d');
  const W = c.width, H = c.height, cx = W / 2, cy = H / 2;
  g.fillStyle = bgHex;
  g.fillRect(0, 0, W, H);
  if (!isFlag) {
    const rad = g.createRadialGradient(cx, cy, 20, cx, cy, 240);
    rad.addColorStop(0, 'rgba(216,180,84,0.14)');
    rad.addColorStop(1, 'rgba(10,16,22,0.35)');
    g.fillStyle = rad; g.fillRect(0, 0, W, H);
  }
  const R = isFlag ? 86 : 132;
  g.strokeStyle = fgHex;
  g.fillStyle = fgHex;
  g.lineWidth = isFlag ? 3 : 4;
  for (const f of [0.28, 0.54, 0.78, 1.0]) {
    g.beginPath(); g.arc(cx, cy, R * f, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * R * 0.14, cy + Math.sin(a) * R * 0.14);
    g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    g.stroke();
  }
  g.globalAlpha = 0.85;
  const blobs = [
    [-0.36, -0.26, 0.24, 0.14, -0.4],
    [0.32, -0.22, 0.28, 0.16, 0.3],
    [0.04, 0.32, 0.26, 0.15, 0.1],
    [-0.42, 0.24, 0.18, 0.12, -0.2],
    [0.44, 0.25, 0.16, 0.11, 0.5],
  ];
  for (const [bx, by, rx, ry, rot] of blobs) {
    g.beginPath();
    g.ellipse(cx + bx * R, cy + by * R, rx * R, ry * R, rot, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const wR = R * 1.24;
  for (const side of [-1, 1]) {
    g.lineWidth = isFlag ? 3.2 : 4.6;
    g.beginPath();
    g.arc(cx, cy + R * 0.04, wR, side > 0 ? -0.42 : Math.PI - 0.92, side > 0 ? 1.28 : Math.PI + 0.42);
    g.stroke();
    for (let k = 0; k < 11; k++) {
      const t = k / 10;
      const ang = side > 0 ? (-0.35 + t * 1.52) : (Math.PI + 0.35 - t * 1.52);
      const lx = cx + Math.cos(ang) * wR, ly = cy + R * 0.04 + Math.sin(ang) * wR;
      g.save();
      g.translate(lx, ly);
      g.rotate(ang + (side > 0 ? 0.55 : -0.55));
      g.beginPath();
      g.ellipse(0, -R * 0.06, R * 0.045, R * 0.11, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function realmFlagTexture(primary, accent, style = 0) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 170;
  const g = c.getContext('2d');
  g.fillStyle = primary;
  g.fillRect(0, 0, 256, 170);
  g.fillStyle = accent;
  if (style % 3 === 0) {
    g.fillRect(0, 62, 256, 46);
    g.fillStyle = primary;
    g.beginPath(); g.arc(128, 85, 16, 0, Math.PI * 2); g.fill();
  } else if (style % 3 === 1) {
    g.fillRect(82, 0, 28, 170);
    g.fillRect(0, 71, 256, 28);
  } else {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(110, 85); g.lineTo(0, 170); g.closePath(); g.fill();
    g.fillStyle = primary;
    g.beginPath(); g.arc(42, 85, 16, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function councilMuralTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 1024, 512);
  bg.addColorStop(0, '#2a3e54');
  bg.addColorStop(0.45, '#3b5769');
  bg.addColorStop(1, '#4c4638');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 512);
  const sun = g.createRadialGradient(512, 280, 16, 512, 280, 260);
  sun.addColorStop(0, 'rgba(244,214,132,0.85)');
  sun.addColorStop(0.4, 'rgba(218,166,76,0.38)');
  sun.addColorStop(1, 'rgba(218,166,76,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(240,224,184,0.55)';
  g.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(512, 420, 120 + i * 74, Math.PI, 0);
    g.stroke();
  }
  g.fillStyle = '#efe5cf';
  for (const [dx, dy, sc] of [[310, 190, 1.0], [512, 145, 1.25], [714, 190, 1.0]]) {
    g.save(); g.translate(dx, dy); g.scale(sc, sc);
    g.beginPath(); g.ellipse(0, 0, 26, 11, -0.15, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(-24, -36, 18, -24); g.lineTo(4, -2); g.fill();
    g.beginPath(); g.moveTo(4, -4); g.quadraticCurveTo(32, -32, 42, -10); g.lineTo(14, 2); g.fill();
    g.restore();
  }
  g.strokeStyle = '#c9a650';
  g.lineWidth = 14;
  g.strokeRect(12, 12, 1000, 488);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintWorldMapCanvas(canvas, G = null) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const sea = g.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
  sea.addColorStop(0, '#183850');
  sea.addColorStop(0.65, '#11293d');
  sea.addColorStop(1, '#0b1b29');
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = 'rgba(182, 210, 228, 0.14)';
  g.lineWidth = 1;
  for (let x = 64; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 64; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

  const landmasses = [
    { id: 'republic', pts: [[0.38, 0.36], [0.56, 0.35], [0.60, 0.52], [0.52, 0.62], [0.39, 0.58], [0.35, 0.45]] },
    { id: 'reach',    pts: [[0.10, 0.22], [0.32, 0.20], [0.34, 0.38], [0.24, 0.48], [0.12, 0.44], [0.08, 0.32]] },
    { id: 'marches',  pts: [[0.20, 0.54], [0.38, 0.56], [0.42, 0.74], [0.30, 0.80], [0.18, 0.70]] },
    { id: 'pale',     pts: [[0.38, 0.08], [0.68, 0.10], [0.70, 0.24], [0.54, 0.29], [0.36, 0.24]] },
    { id: 'rift',     pts: [[0.66, 0.24], [0.89, 0.22], [0.92, 0.44], [0.78, 0.50], [0.64, 0.40]] },
    { id: 'horn',     pts: [[0.62, 0.54], [0.86, 0.52], [0.90, 0.76], [0.72, 0.82], [0.60, 0.70]] },
    { id: 'isles',    pts: [[0.09, 0.64], [0.18, 0.62], [0.21, 0.76], [0.12, 0.82], [0.06, 0.74]] },
  ];
  const colorMap = Object.fromEntries(FOUNDING_MEMBERS.map((m) => [m.id, m.color]));
  const accentMap = Object.fromEntries(FOUNDING_MEMBERS.map((m) => [m.id, m.accent]));

  for (const lm of landmasses) {
    g.beginPath();
    lm.pts.forEach(([px, py], i) => {
      if (i === 0) g.moveTo(px * W, py * H);
      else g.lineTo(px * W, py * H);
    });
    g.closePath();
    g.fillStyle = colorMap[lm.id] || '#3a5568';
    g.globalAlpha = 0.78;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = accentMap[lm.id] || '#d8b454';
    g.lineWidth = 2.2;
    g.stroke();
  }

  g.textAlign = 'center';
  for (const m of FOUNDING_MEMBERS) {
    const x = m.pos[0] * W, y = m.pos[1] * H;
    g.fillStyle = '#f8e6b4';
    g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#121820'; g.lineWidth = 1.6; g.stroke();
    g.font = '700 16px Georgia, serif';
    g.fillStyle = '#f5ebd2';
    g.fillText(m.name.toUpperCase(), x, y - 12);
    g.font = 'italic 12px Georgia, serif';
    g.fillStyle = '#c8d6e2';
    g.fillText(m.capital, x, y + 18);
  }

  const provinces = G?.career?.s?.geo?.provinces;
  if (Array.isArray(provinces) && provinces.length) {
    for (let i = 0; i < provinces.length; i++) {
      const pr = provinces[i];
      if (!pr) continue;
      const px = Number.isFinite(pr.x) ? pr.x : (0.14 + ((i * 37) % 72) / 100);
      const py = Number.isFinite(pr.y) ? pr.y : (0.18 + ((i * 53) % 64) / 100);
      const ownerColor = colorMap[pr.owner] || pr.color || '#e0b85c';
      g.fillStyle = ownerColor;
      g.beginPath(); g.arc(px * W, py * H, 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff5d6'; g.lineWidth = 1.5; g.stroke();
    }
  }
  const rulings = G?.career?.s?.un?.territorialRulings;
  if (Array.isArray(rulings) && rulings.length) {
    g.fillStyle = 'rgba(18, 28, 38, 0.84)';
    g.fillRect(18, H - 46, 360, 28);
    g.strokeStyle = '#d8b454'; g.lineWidth = 1.2; g.strokeRect(18, H - 46, 360, 28);
    g.textAlign = 'left';
    g.font = '600 13px system-ui, sans-serif';
    g.fillStyle = '#f3d88b';
    g.fillText('ACTIVE UN TERRITORIAL RULINGS: ' + rulings.length, 28, H - 28);
  }

  g.fillStyle = 'rgba(10, 20, 30, 0.78)';
  g.fillRect(W / 2 - 210, 12, 420, 30);
  g.strokeStyle = '#d8b454'; g.lineWidth = 1.4; g.strokeRect(W / 2 - 210, 12, 420, 30);
  g.textAlign = 'center';
  g.font = '700 14px Georgia, serif';
  g.fillStyle = '#f4df9b';
  g.fillText('UNITED NATIONS · SOVEREIGN WORLD MAP', W / 2, 32);
}


// Deterministic PRNG for procedural textures (no Math.random in world gen)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function detectLowTier() {
  try {
    const q = JSON.parse(localStorage.getItem('onu-next:quality') || 'null');
    if (q === 'low') return true;
    const p = localStorage.getItem('onum.power');
    if (p === 'modest') return true;
    if (typeof location !== 'undefined' && /[?&]power=modest\b/.test(location.search)) return true;
  } catch (e) { /* ignore */ }
  return false;
}

// Procedural PBR material helper: registers directly onto B.m with userData.uv so B.box merges per material+sector
function registerPBR(B, key, tileM, size, lowTier, paintFn, matOpts = {}) {
  if (B.m[key]) return B.m[key];
  const cDif = document.createElement('canvas'); cDif.width = size; cDif.height = size;
  const gDif = cDif.getContext('2d');
  let cRgh = null, gRgh = null, cBmp = null, gBmp = null;
  if (!lowTier && matOpts.roughMap !== false) {
    cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size; gRgh = cRgh.getContext('2d');
    gRgh.fillStyle = '#999999'; gRgh.fillRect(0, 0, size, size);
  }
  if (!lowTier && matOpts.bumpMap !== false) {
    cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size; gBmp = cBmp.getContext('2d');
    gBmp.fillStyle = '#808080'; gBmp.fillRect(0, 0, size, size);
  }
  paintFn(gDif, gRgh, gBmp, size, mulberry32(key.split('').reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) | 0, 1337)));
  const aniso = lowTier ? 1 : 4;
  const mkTex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return t;
  };
  const cfg = {
    map: mkTex(cDif, true),
    roughness: matOpts.roughness ?? 0.65,
    metalness: matOpts.metalness ?? 0.04,
  };
  if (cRgh) { cfg.roughnessMap = mkTex(cRgh, false); cfg.roughness = 1.0; }
  if (cBmp) { cfg.bumpMap = mkTex(cBmp, false); cfg.bumpScale = matOpts.bumpScale ?? 0.018; }
  if (matOpts.envMapIntensity != null) cfg.envMapIntensity = matOpts.envMapIntensity;
  const mat = new THREE.MeshStandardMaterial(cfg);
  mat.userData.uv = tileM;
  B.m[key] = mat;
  return mat;
}

function registerUnMaterials(B, lowTier) {
  const S = lowTier ? 256 : 512;

  // 1. Honed Roman Travertine Ashlar (exterior & lobby walls)
  registerPBR(B, 'unTravertine', 3.2, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#ddd4c1'; d.fillRect(0, 0, s, s);
    const rows = 4, cols = 2, rh = s / rows, cw = s / cols;
    for (let ry = 0; ry < rows; ry++) {
      const off = (ry % 2) * (cw * 0.5);
      for (let cx = -1; cx <= cols; cx++) {
        const x = cx * cw + off, y = ry * rh;
        const v = Math.round((R() - 0.5) * 14);
        d.fillStyle = `rgb(${222 + v},${212 + v},${192 + v})`;
        d.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        for (let k = 0; k < 18; k++) {
          const sy = y + 3 + R() * (rh - 6);
          d.fillStyle = R() < 0.5 ? 'rgba(175,160,136,0.16)' : 'rgba(248,242,230,0.14)';
          d.fillRect(x + 2, sy, cw - 4, 1 + R() * 2.5);
        }
        if (r) { const rv = 152 + Math.round((R() - 0.5) * 28); r.fillStyle = `rgb(${rv},${rv},${rv})`; r.fillRect(x + 2, y + 2, cw - 4, rh - 4); }
        if (b) { b.fillStyle = '#b4b4b4'; b.fillRect(x + 2, y + 2, cw - 4, rh - 4); }
      }
      d.fillStyle = '#9a907d'; d.fillRect(0, ry * rh, s, 2.5);
      if (b) { b.fillStyle = '#383838'; b.fillRect(0, ry * rh, s, 2.5); }
      if (r) { r.fillStyle = '#e0e0e0'; r.fillRect(0, ry * rh, s, 2.5); }
    }
    for (let ry = 0; ry < rows; ry++) {
      const off = (ry % 2) * (cw * 0.5);
      for (let cx = 0; cx <= cols; cx++) {
        const vx = (cx * cw + off) % s;
        d.fillStyle = '#9a907d'; d.fillRect(vx, ry * rh, 2.5, rh);
        if (b) { b.fillStyle = '#383838'; b.fillRect(vx, ry * rh, 2.5, rh); }
      }
    }
  }, { bumpScale: 0.022 });

  // 2. Polished Lobby Marble Floor with Dark Verde-Antique & Brass Inlay
  registerPBR(B, 'unMarbleInlay', 4.0, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#e6dfd0'; d.fillRect(0, 0, s, s);
    if (r) { r.fillStyle = '#3c3c3c'; r.fillRect(0, 0, s, s); }
    if (b) { b.fillStyle = '#a8a8a8'; b.fillRect(0, 0, s, s); }
    // Subtle warm marble veining
    for (let i = 0; i < 42; i++) {
      d.strokeStyle = R() < 0.6 ? 'rgba(182,168,144,0.22)' : 'rgba(255,252,244,0.28)';
      d.lineWidth = 1 + R() * 2.5;
      d.beginPath();
      let x = R() * s, y = R() * s;
      d.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (R() - 0.3) * s * 0.25; y += (R() - 0.5) * s * 0.2; d.lineTo(x, y); }
      d.stroke();
    }
    // Geometric border frame (verde marble + thin brass inlay)
    const pad = Math.round(s * 0.055), bw = Math.round(s * 0.032);
    d.strokeStyle = '#1e3c31'; d.lineWidth = bw; d.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
    d.strokeStyle = '#c9a64c'; d.lineWidth = Math.max(2, Math.round(s * 0.008)); d.strokeRect(pad + bw * 0.75, pad + bw * 0.75, s - (pad + bw * 0.75) * 2, s - (pad + bw * 0.75) * 2);
    // Subtle slab cross joints
    d.strokeStyle = 'rgba(130,120,104,0.42)'; d.lineWidth = 2;
    d.beginPath(); d.moveTo(s / 2, 0); d.lineTo(s / 2, s); d.moveTo(0, s / 2); d.lineTo(s, s / 2); d.stroke();
    if (b) { b.strokeStyle = '#505050'; b.lineWidth = 2; b.strokeRect(1, 1, s - 2, s - 2); }
    if (r) { r.strokeStyle = '#262626'; r.lineWidth = bw; r.strokeRect(pad, pad, s - pad * 2, s - pad * 2); }
  }, { bumpScale: 0.01, metalness: 0.08 });

  // 3. Verde-Antique / Emerald Green Marble (GA Rostrum, Dais, Charter Desk Top, Monument)
  registerPBR(B, 'unGreenMarble', 2.0, S, lowTier, (d, r, b, s, R) => {
    const grd = d.createLinearGradient(0, 0, s, s);
    grd.addColorStop(0, '#17382c'); grd.addColorStop(0.5, '#1f4939'); grd.addColorStop(1, '#142f25');
    d.fillStyle = grd; d.fillRect(0, 0, s, s);
    if (r) { r.fillStyle = '#363636'; r.fillRect(0, 0, s, s); }
    for (let i = 0; i < 65; i++) {
      d.strokeStyle = R() < 0.35 ? 'rgba(218,236,222,0.34)' : 'rgba(72,126,102,0.28)';
      d.lineWidth = 0.8 + R() * 2.4;
      d.beginPath();
      let x = R() * s, y = R() * s;
      d.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (R() - 0.35) * s * 0.22; y += (R() - 0.45) * s * 0.22; d.lineTo(x, y); }
      d.stroke();
    }
    if (r) {
      for (let i = 0; i < 20; i++) { r.fillStyle = 'rgba(85,85,85,0.22)'; r.beginPath(); r.arc(R() * s, R() * s, 12 + R() * 30, 0, Math.PI * 2); r.fill(); }
    }
  }, { bumpScale: 0.008, metalness: 0.1 });

  // 4. Fluted Gilded-Oak / Honey-Teak Acoustic Wall Paneling (GA Hall walls)
  registerPBR(B, 'unGoldWood', 2.4, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#9c7138'; d.fillRect(0, 0, s, s);
    const flutes = 16, fw = s / flutes;
    for (let i = 0; i < flutes; i++) {
      const x = i * fw;
      const g = d.createLinearGradient(x, 0, x + fw, 0);
      g.addColorStop(0, '#5a3d1a');
      g.addColorStop(0.18, '#b48746');
      g.addColorStop(0.45, '#d1a45c');
      g.addColorStop(0.75, '#9d7236');
      g.addColorStop(1, '#4c3214');
      d.fillStyle = g; d.fillRect(x, 0, fw, s);
      // Subtle vertical wood grain
      for (let k = 0; k < 6; k++) {
        d.fillStyle = R() < 0.5 ? 'rgba(65,40,14,0.16)' : 'rgba(245,214,148,0.14)';
        d.fillRect(x + R() * fw, 0, 1.2, s);
      }
      if (r) {
        const rg = r.createLinearGradient(x, 0, x + fw, 0);
        rg.addColorStop(0, '#b8b8b8'); rg.addColorStop(0.45, '#686868'); rg.addColorStop(1, '#b8b8b8');
        r.fillStyle = rg; r.fillRect(x, 0, fw, s);
      }
      if (b) {
        const bg = b.createLinearGradient(x, 0, x + fw, 0);
        bg.addColorStop(0, '#282828'); bg.addColorStop(0.5, '#dcdcdc'); bg.addColorStop(1, '#282828');
        b.fillStyle = bg; b.fillRect(x, 0, fw, s);
      }
    }
    // Horizontal brass acoustic reveal seam
    d.fillStyle = '#c8a34c'; d.fillRect(0, s * 0.5 - 2, s, 4);
  }, { bumpScale: 0.032, metalness: 0.14 });

  // 5. Architectural American Walnut Paneling (SC walls, desks, reception)
  registerPBR(B, 'unWalnut', 2.4, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#472d1c'; d.fillRect(0, 0, s, s);
    const cols = 4, cw = s / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * cw;
      const v = Math.round((R() - 0.5) * 12);
      d.fillStyle = `rgb(${74 + v},${47 + Math.round(v * 0.6)},${30 + Math.round(v * 0.4)})`;
      d.fillRect(x + 3, 3, cw - 6, s - 6);
      for (let k = 0; k < 28; k++) {
        d.fillStyle = R() < 0.55 ? 'rgba(32,18,9,0.22)' : 'rgba(132,88,54,0.16)';
        d.fillRect(x + 3 + R() * (cw - 6), 0, 1 + R() * 2.5, s);
      }
      // Subtle recessed panel stile
      d.strokeStyle = '#2a180d'; d.lineWidth = 3; d.strokeRect(x + 3, 4, cw - 6, s - 8);
      d.strokeStyle = 'rgba(166,118,76,0.25)'; d.lineWidth = 1.5; d.strokeRect(x + 6, 7, cw - 12, s - 14);
      if (r) { const rv = 102 + Math.round((R() - 0.5) * 20); r.fillStyle = `rgb(${rv},${rv},${rv})`; r.fillRect(x + 2, 2, cw - 4, s - 4); }
      if (b) { b.fillStyle = '#a0a0a0'; b.fillRect(x + 4, 4, cw - 8, s - 8); b.strokeStyle = '#303030'; b.lineWidth = 3; b.strokeRect(x + 2, 2, cw - 4, s - 4); }
    }
  }, { bumpScale: 0.02, metalness: 0.06 });

  // 6. General Assembly Diplomatic Navy Carpet
  registerPBR(B, 'unCarpetGA', 3.0, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#182b44'; d.fillRect(0, 0, s, s);
    if (r) { r.fillStyle = '#dedede'; r.fillRect(0, 0, s, s); }
    for (let y = 0; y < s; y += 4) {
      d.fillStyle = (y % 8 === 0) ? 'rgba(38,62,94,0.28)' : 'rgba(10,18,32,0.24)';
      d.fillRect(0, y, s, 2);
    }
    for (let i = 0; i < 600; i++) {
      d.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      d.fillRect(R() * s, R() * s, 3, 3);
    }
    // Subtle woven gold-thread diamond accent
    d.strokeStyle = 'rgba(201,164,84,0.16)'; d.lineWidth = 2;
    const step = s / 4;
    for (let y = 0; y < s; y += step) for (let x = 0; x < s; x += step) {
      d.beginPath(); d.moveTo(x + step / 2, y + 6); d.lineTo(x + step - 6, y + step / 2); d.lineTo(x + step / 2, y + step - 6); d.lineTo(x + 6, y + step / 2); d.closePath(); d.stroke();
    }
    if (b) {
      for (let y = 0; y < s; y += 4) { b.fillStyle = (y % 8 === 0) ? '#929292' : '#6c6c6c'; b.fillRect(0, y, s, 2); }
    }
  }, { bumpScale: 0.015, metalness: 0.01 });

  // 7. Security Council Patterned Nordic Diplomatic Carpet (Prussian blue + gold/teal woven motif)
  registerPBR(B, 'unCarpetSC', 2.8, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#1b3552'; d.fillRect(0, 0, s, s);
    if (r) { r.fillStyle = '#e0e0e0'; r.fillRect(0, 0, s, s); }
    for (let y = 0; y < s; y += 4) {
      d.fillStyle = (y % 8 === 0) ? 'rgba(42,76,112,0.32)' : 'rgba(12,24,40,0.28)';
      d.fillRect(0, y, s, 2);
    }
    const step = s / 4;
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const cx = (gx + 0.5) * step, cy = (gy + 0.5) * step;
      d.strokeStyle = 'rgba(212,174,88,0.28)'; d.lineWidth = 2;
      d.strokeRect(cx - step * 0.34, cy - step * 0.34, step * 0.68, step * 0.68);
      d.fillStyle = 'rgba(54,108,118,0.26)';
      d.beginPath(); d.arc(cx, cy, step * 0.14, 0, Math.PI * 2); d.fill();
      d.fillStyle = 'rgba(222,188,104,0.34)';
      d.beginPath(); d.arc(cx, cy, step * 0.055, 0, Math.PI * 2); d.fill();
    }
    for (let i = 0; i < 450; i++) {
      d.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      d.fillRect(R() * s, R() * s, 2.5, 2.5);
    }
  }, { bumpScale: 0.016, metalness: 0.01 });

  // 8. Coffered Architectural Ceiling
  registerPBR(B, 'unCoffer', 3.2, S, lowTier, (d, r, b, s) => {
    d.fillStyle = '#ddd6c6'; d.fillRect(0, 0, s, s);
    const cells = 2, cs = s / cells;
    for (let gy = 0; gy < cells; gy++) for (let gx = 0; gx < cells; gx++) {
      const x = gx * cs, y = gy * cs;
      d.fillStyle = '#cfc6b3'; d.fillRect(x + cs * 0.08, y + cs * 0.08, cs * 0.84, cs * 0.84);
      d.fillStyle = '#bab09b'; d.fillRect(x + cs * 0.15, y + cs * 0.15, cs * 0.70, cs * 0.70);
      d.fillStyle = '#e7e0d2'; d.fillRect(x + cs * 0.20, y + cs * 0.20, cs * 0.60, cs * 0.60);
      d.strokeStyle = 'rgba(186,154,86,0.45)'; d.lineWidth = 2;
      d.strokeRect(x + cs * 0.18, y + cs * 0.18, cs * 0.64, cs * 0.64);
      if (b) {
        b.fillStyle = '#dcdcdc'; b.fillRect(x, y, cs, cs);
        b.fillStyle = '#909090'; b.fillRect(x + cs * 0.08, y + cs * 0.08, cs * 0.84, cs * 0.84);
        b.fillStyle = '#484848'; b.fillRect(x + cs * 0.18, y + cs * 0.18, cs * 0.64, cs * 0.64);
      }
    }
    if (r) { r.fillStyle = '#c8c8c8'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.035 });

  // 9. Pleated Nordic Gold-Silk Window Drapery (Security Council)
  registerPBR(B, 'unDrape', 2.0, S, lowTier, (d, r, b, s) => {
    const folds = 12, fw = s / folds;
    for (let i = 0; i < folds; i++) {
      const x = i * fw;
      const g = d.createLinearGradient(x, 0, x + fw, 0);
      g.addColorStop(0, '#6e5830');
      g.addColorStop(0.28, '#c8aa66');
      g.addColorStop(0.55, '#dfd09c');
      g.addColorStop(0.85, '#9d8248');
      g.addColorStop(1, '#5b4724');
      d.fillStyle = g; d.fillRect(x, 0, fw, s);
      if (b) {
        const bg = b.createLinearGradient(x, 0, x + fw, 0);
        bg.addColorStop(0, '#303030'); bg.addColorStop(0.5, '#e8e8e8'); bg.addColorStop(1, '#303030');
        b.fillStyle = bg; b.fillRect(x, 0, fw, s);
      }
    }
    // Woven Nordic geometric horizontal bands
    for (let y = 16; y < s; y += 36) {
      d.fillStyle = 'rgba(42,68,94,0.22)'; d.fillRect(0, y, s, 4);
      d.fillStyle = 'rgba(248,236,196,0.22)'; d.fillRect(0, y + 6, s, 2);
    }
    if (r) { r.fillStyle = '#bebebe'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.038 });

  // 10. Honed Architectural Dark Slate (GA emblem wall, penthouse)
  registerPBR(B, 'unSlate', 2.8, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#1e2731'; d.fillRect(0, 0, s, s);
    const rows = 4, rh = s / rows;
    for (let ry = 0; ry < rows; ry++) {
      const v = Math.round((R() - 0.5) * 10);
      d.fillStyle = `rgb(${30 + v},${40 + v},${50 + v})`;
      d.fillRect(0, ry * rh + 2, s, rh - 3);
      d.fillStyle = '#121820'; d.fillRect(0, ry * rh, s, 2);
    }
    for (let i = 0; i < 40; i++) {
      d.fillStyle = R() < 0.5 ? 'rgba(92,114,132,0.08)' : 'rgba(8,12,18,0.12)';
      d.fillRect(R() * s, R() * s, 24 + R() * 80, 2 + R() * 5);
    }
    if (r) { r.fillStyle = '#7e7e7e'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.015, metalness: 0.16 });

  // 11. Plaza Patterned Granite & Travertine Pavers
  registerPBR(B, 'unPaver', 3.6, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#cfc7b6'; d.fillRect(0, 0, s, s);
    const n = 4, cs = s / n;
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      const x = gx * cs, y = gy * cs;
      const v = Math.round((R() - 0.5) * 14);
      d.fillStyle = `rgb(${214 + v},${206 + v},${190 + v})`;
      d.fillRect(x + 2, y + 2, cs - 4, cs - 4);
      if (r) { const rv = 165 + Math.round((R() - 0.5) * 30); r.fillStyle = `rgb(${rv},${rv},${rv})`; r.fillRect(x + 2, y + 2, cs - 4, cs - 4); }
      if (b) { b.fillStyle = '#b0b0b0'; b.fillRect(x + 2, y + 2, cs - 4, cs - 4); }
    }
    d.strokeStyle = '#8b8374'; d.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      d.beginPath(); d.moveTo(i * cs, 0); d.lineTo(i * cs, s); d.moveTo(0, i * cs); d.lineTo(s, i * cs); d.stroke();
    }
  }, { bumpScale: 0.02 });

  // 12. Charcoal Granite Plaza Runner & Curbs (replaces raw asphalt cross)
  registerPBR(B, 'unGraniteDark', 2.4, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#31373d'; d.fillRect(0, 0, s, s);
    for (let i = 0; i < 650; i++) {
      const v = 38 + Math.round(R() * 44);
      d.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
      d.fillRect(R() * s, R() * s, 2.5, 2.5);
    }
    d.strokeStyle = '#1f2429'; d.lineWidth = 2.5;
    d.strokeRect(1, 1, s - 2, s - 2);
    d.beginPath(); d.moveTo(0, s / 2); d.lineTo(s, s / 2); d.moveTo(s / 2, 0); d.lineTo(s / 2, s); d.stroke();
    if (r) { r.fillStyle = '#8a8a8a'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.014, metalness: 0.08 });

  // 13. Honed Indiana Limestone with Architectural Reveals (Secretariat end walls & plinth)
  registerPBR(B, 'unLimestone', 4.0, S, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#dcd6c8'; d.fillRect(0, 0, s, s);
    const rows = 4, rh = s / rows;
    for (let ry = 0; ry < rows; ry++) {
      const v = Math.round((R() - 0.5) * 10);
      d.fillStyle = `rgb(${222 + v},${216 + v},${202 + v})`;
      d.fillRect(0, ry * rh + 3, s, rh - 5);
      d.fillStyle = '#a69e8e'; d.fillRect(0, ry * rh, s, 3);
      if (b) { b.fillStyle = '#404040'; b.fillRect(0, ry * rh, s, 3); b.fillStyle = '#b8b8b8'; b.fillRect(0, ry * rh + 3, s, rh - 3); }
    }
    if (r) { r.fillStyle = '#b4b4b4'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.02 });

  // 14. Brushed Architectural Brass & Bronze
  registerPBR(B, 'unBrass', 1.0, lowTier ? 128 : 256, lowTier, (d, r, b, s, R) => {
    d.fillStyle = '#c9a34c'; d.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      d.fillStyle = R() < 0.5 ? 'rgba(255,236,178,0.16)' : 'rgba(112,82,24,0.14)';
      d.fillRect(0, y, s, 1.5);
    }
    if (r) { r.fillStyle = '#484848'; r.fillRect(0, 0, s, s); }
  }, { bumpScale: 0.005, metalness: 0.82 });

  // 15. Architectural Bronze Mullions / Dark Metalwork
  if (!B.m.unBronzeDark) {
    B.m.unBronzeDark = new THREE.MeshStandardMaterial({ color: 0x9c7b3c, roughness: 0.32, metalness: 0.78 });
    B.m.unBronzeDark.userData.uv = 1;
  }

  // 16. Secretariat Blue-Green Curtain Wall Glass
  if (!B.m.unSecretariatGlass) {
    const tex = secretariatGlassTexture(S);
    B.m.unSecretariatGlass = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.14, metalness: 0.44, envMapIntensity: 1.15,
    });
    B.m.unSecretariatGlass.userData.uv = 12;
  }

  // 17. Tinted Glazing for Pavilion Curtain Wall & Press Booths
  if (!B.m.unCurtainGlass) {
    B.m.unCurtainGlass = new THREE.MeshStandardMaterial({
      color: 0x8bb6c8, roughness: 0.10, metalness: 0.38, transparent: true, opacity: 0.32,
    });
    B.m.unCurtainGlass.userData.uv = 4;
  }

  // 18. Warm Architectural Luminaire Glow (zero extra real-time lights!)
  if (!B.m.unWarmGlow) {
    B.m.unWarmGlow = new THREE.MeshStandardMaterial({
      color: 0xfff4de, emissive: new THREE.Color(0xffdfa6), emissiveIntensity: 1.55, roughness: 0.25, metalness: 0.05,
    });
    B.m.unWarmGlow.userData.uv = 1;
  }

  // 19. Soft Daylight Window Glow (Security Council tall draped windows)
  if (!B.m.unDaylightGlow) {
    B.m.unDaylightGlow = new THREE.MeshStandardMaterial({
      color: 0xdcebf4, emissive: new THREE.Color(0xbcd8ea), emissiveIntensity: 0.65, roughness: 0.18, metalness: 0.1,
    });
    B.m.unDaylightGlow.userData.uv = 2;
  }

  // 20. Diplomatic Leather & Botanical Foliage
  if (!B.m.unLeather) {
    B.m.unLeather = new THREE.MeshStandardMaterial({ color: 0x5d2820, roughness: 0.44, metalness: 0.05 });
    B.m.unLeather.userData.uv = 1;
  }
  if (!B.m.unFoliage) {
    B.m.unFoliage = new THREE.MeshStandardMaterial({ color: 0x2f5332, roughness: 0.68, metalness: 0.02 });
    B.m.unFoliage.userData.uv = 1;
  }
}

// ------------------------------------------------------------------ main builder
export function buildUnHq(B, out, { tree, lamp } = {}) {
  const U = UN_HQ;
  const P = B.phys;
  const nc = { collide: false };
  const ncn = { collide: false, cast: false };
  const fy = U.pavilion.fy;

  // Procedural PBR set, registered once on the shared builder material table so static pieces merge per material.
  const lowTier = detectLowTier();
  registerUnMaterials(B, lowTier);
  const matGlass = B.m.unSecretariatGlass;
  const matCurtainClear = B.m.unCurtainGlass;
  const matGreenMarble = B.m.unGreenMarble;
  const matNavyCarpet = B.m.unCarpetGA;
  const matGoldWood = B.m.unGoldWood;
  const matLimestone = B.m.unLimestone;
  const matSlate = B.m.unSlate;
  const matWalnut = B.m.unWalnut;
  const matBrass = B.m.unBrass;
  const KEYS = new Map([
    [matGlass, 'unSecretariatGlass'], [matCurtainClear, 'unCurtainGlass'], [matGreenMarble, 'unGreenMarble'],
    [matNavyCarpet, 'unCarpetGA'], [matGoldWood, 'unGoldWood'], [matLimestone, 'unLimestone'], [matSlate, 'unSlate'],
    [matWalnut, 'unWalnut'], [matBrass, 'unBrass'], [B.m.unBronzeDark, 'unBronzeDark'], [B.m.unCarpetSC, 'unCarpetSC'],
  ]);

  // Interior static pieces are collected per material and merged into one mesh each, parented to a group that is
  // hidden while the player is well outside the pavilion (see the visibility probe at the end of the builder).
  const interiorBatch = new Map();   // matKey -> geos[]
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'unhq-interior';
  interiorGroup.userData.zone = 'out';
  const PVB = U.pavilion;
  const isInterior = (x, y, z) => x > PVB.x0 + 0.3 && x < PVB.x1 - 0.3 && z > PVB.z0 + 0.3 && z < PVB.z1 - 0.35 && y < fy + 11.2;

  // BoxGeometry UVs run 0..1 per face; rescale them to the material's world tile size so merged pieces match B.box.
  const retileBox = (geo, tile) => {
    if (geo.type !== 'BoxGeometry' || !geo.attributes.uv) return;
    const p = geo.parameters;
    const dims = [[p.depth, p.height], [p.depth, p.height], [p.width, p.depth], [p.width, p.depth], [p.width, p.height], [p.width, p.height]];
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile);
    }
  };

  const bake = (geo, key, x, y, z, ry, cast, forceInterior = null) => {
    if (key !== 'unSecretariatGlass') retileBox(geo, B.m[key]?.userData.uv || 1);
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const inside = forceInterior == null ? isInterior(x, y, z) : forceInterior;
    if (inside) {
      let a = interiorBatch.get(key); if (!a) interiorBatch.set(key, a = []);
      a.push(g);
    } else {
      B.addGeo(g, key, cast);
    }
  };

  // Batch the static UN HQ pieces by (material, castShadow) into one merged mesh each, so the HQ costs a handful of draw calls
  const _unBatches = new Map();
  const _unMatIds = new WeakMap();
  let _unMatSeq = 0;
  const _unMatId = (m) => { let id = _unMatIds.get(m); if (id == null) { id = ++_unMatSeq; _unMatIds.set(m, id); } return id; };
  const addMesh = (geo, mat, x, y, z, ry = 0, cast = true) => {
    let key = KEYS.get(mat);
    if (key === 'unCarpetGA' && x > 412) key = 'unCarpetSC';
    if (key) { bake(geo, key, x, y, z, ry, cast); return null; }
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const bkey = _unMatId(mat) + (cast ? ':c' : ':n');
    let b = _unBatches.get(bkey);
    if (!b) _unBatches.set(bkey, b = { mat, cast, geos: [] });
    b.geos.push(g);
    return null;
  };
  const flushUnBatches = () => {
    for (const b of _unBatches.values()) {
      const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      if (b.geos.length > 1) for (const g of b.geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.cast;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      B.extra.push(m);
    }
    _unBatches.clear();
  };

  // ---------------- 1. CEREMONIAL APPROACH DRIVE & FLAG PLAZA ----------------
  B.box(U.gx - 5.2, -0.3, -18, U.gx + 5.2, 0.06, -6, 'pavers', { tag: 'road', cast: false });
  for (const sx of [-6.0, 6.0]) {
    B.box(U.gx + sx - 0.65, 0, -18.8, U.gx + sx + 0.65, 2.2, -17.5, 'ashlar');
    B.box(U.gx + sx - 0.72, 2.2, -18.88, U.gx + sx + 0.72, 2.38, -17.42, 'brass', nc);
  }
  B.box(360, -0.3, -54, 434, 0.18, -18, 'unTravertine', { tag: 'walk', cast: false });
  B.box(U.gx - 3.6, 0.18, -54, U.gx + 3.6, 0.195, -18, 'unGraniteDark', ncn);
  B.box(366, 0.18, -36.5, 428, 0.195, -31.5, 'unGraniteDark', ncn);

  // Bronze Armillary / Globe Monument at center of Flag Plaza (396, -34)
  {
    const mx = 396, mz = -34;
    B.box(mx - 2.4, 0.18, mz - 2.4, mx + 2.4, 0.42, mz + 2.4, 'unTravertine');
    addMesh(new THREE.BoxGeometry(2.8, 0.95, 2.8), matGreenMarble, mx, 0.42 + 0.475, mz);
    P.addBox(mx - 1.5, 0.42, mz - 1.5, mx + 1.5, 3.8, mz + 1.5, 'monument');
    for (const [rx, ry, rz] of [[0, 0, 0], [Math.PI / 2, 0, 0], [Math.PI / 4, Math.PI / 4, 0]]) {
      const ring = new THREE.TorusGeometry(1.15, 0.06, 8, 32);
      ring.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
      ring.translate(mx, 2.65, mz);
      B.addGeo(ring, 'unBronzeDark', true);
    }
    const core = new THREE.SphereGeometry(0.42, 18, 14);
    core.translate(mx, 2.65, mz);
    B.addGeo(core, 'unBronzeDark', true);
    B.light(mx, 3.2, mz + 1.6, 0xffd99e, 14, 12, 'unhq');
  }

  // Semicircular arc of 9 Flagpoles (UN Flag at center + Republic + 6 founding realms + Assembly)
  {
    const fcx = 396, fcz = -35.5, fR = 13.8;
    const poleCount = 9;
    const unTex = unEmblemTexture('#4b92db', '#ffffff', true);
    for (let i = 0; i < poleCount; i++) {
      const t = (i / (poleCount - 1)) * 2 - 1;
      const ang = Math.PI * 0.5 + t * 0.92;
      const fx = fcx + Math.cos(ang) * fR;
      const fz = fcz + Math.sin(ang) * fR;
      const isCenter = i === 4;
      const h = isCenter ? 12.2 : 9.8;
      const pole = new THREE.CylinderGeometry(0.055, 0.095, h, 10);
      pole.translate(fx, 0.18 + h / 2, fz);
      B.addGeo(pole, 'white', true);
      P.addCyl(fx, fz, 0.18, 0.18, 0.18 + h, 'pole');
      const fin = new THREE.SphereGeometry(0.14, 10, 8);
      fin.translate(fx, 0.18 + h + 0.08, fz);
      B.addGeo(fin, 'brass', false);
      let tex;
      if (isCenter) tex = unTex;
      else {
        const mIdx = i < 4 ? i : i - 1;
        const m = FOUNDING_MEMBERS[mIdx % FOUNDING_MEMBERS.length];
        tex = realmFlagTexture(m.color, m.accent, i);
      }
      const fw = isCenter ? 2.8 : 2.1, fh = isCenter ? 1.85 : 1.4;
      const flagMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), flagMat);
      fm.position.set(fx + fw / 2 + 0.08, 0.18 + h - fh / 2 - 0.15, fz);
      fm.rotation.y = 0.22;
      fm.castShadow = true;
      B.extra.push(fm);
    }
  }

  // Plaza limestone benches, boxwood planters, and architectural lamps
  for (const bx of [376, 384, 408, 416]) {
    B.box(bx - 1.2, 0.18, -46.4, bx + 1.2, 0.64, -45.6, 'unTravertine');
    B.seat(bx, 0.64, -46.0, 0, 'unhq', 'bench', 'un:plaza:bench:' + bx);
  }
  for (const [px, pz] of [[370, -24], [422, -24], [370, -48], [424, -48]]) {
    B.box(px - 1.6, 0.18, pz - 1.6, px + 1.6, 0.75, pz + 1.6, 'unTravertine');
    B.box(px - 1.35, 0.75, pz - 1.35, px + 1.35, 1.35, pz + 1.35, 'hedge', nc);
  }
  for (const [lx, lz] of [[389, -18], [403, -18], [380, -34], [412, -34], [386, -50], [406, -50]]) {
    lamp?.(lx, lz, 0.18);
  }
  for (const [tx, tz] of [[364, -22], [364, -40], [430, -22], [430, -40]]) {
    tree?.(tx, tz, 0.95);
  }

  // ---------------- 2. SECRETARIAT SLAB TOWER ----------------
  {
    const T = U.tower;
    const tw = T.x1 - T.x0, td = T.z1 - T.z0, tcx = (T.x0 + T.x1) / 2, tcz = (T.z0 + T.z1) / 2;
    P.addBox(T.x0, 0, T.z0, T.x1, T.h, T.z1, 'building');
    addMesh(new THREE.BoxGeometry(tw, T.h, 1.2), matLimestone, tcx, T.h / 2, T.z0 + 0.6);
    addMesh(new THREE.BoxGeometry(tw, T.h, 1.2), matLimestone, tcx, T.h / 2, T.z1 - 0.6);
    addMesh(new THREE.BoxGeometry(tw - 0.2, T.h - 0.4, td - 2.2), matGlass, tcx, T.h / 2, tcz);
    addMesh(new THREE.BoxGeometry(tw - 1.8, 4.2, td - 6), matSlate, tcx, T.h + 2.1, tcz);
    const spire = new THREE.CylinderGeometry(0.08, 0.26, 9.5, 10);
    spire.translate(tcx, T.h + 4.2 + 4.75, tcz);
    B.addGeo(spire, 'white', true);
    addMesh(new THREE.BoxGeometry(4.2, 6.4, 8.2), matCurtainClear, 376, fy + 3.2, -64, 0, false);
    B.box(374, fy + 6.4, -68.2, 378, fy + 7.0, -59.8, 'unTravertine');
  }

  // ---------------- 3. GENERAL ASSEMBLY PAVILION & WALK-IN INTERIORS ----------------
  const PV = U.pavilion;
  const LB = U.lobby;
  const GA = U.assembly;
  const SC = U.council;

  B.box(PV.x0, -0.2, PV.z0, PV.x1, fy, PV.z1, 'unMarbleInlay', { tag: 'walk', cast: false });
  B.box(391.5, 0.16, -54.5, 400.5, fy, -53.2, 'unTravertine', { tag: 'walk', cast: false });

  const W = 0.6;
  B.box(PV.x0, fy, -54 - W, 393, fy + LB.h, -54, 'unTravertine');
  B.box(399, fy, -54 - W, PV.x1, fy + LB.h, -54, 'unTravertine');
  addMesh(new THREE.BoxGeometry(11, 5.2, 0.18), matCurtainClear, 385.5, fy + 3.4, -54.3, 0, false);
  addMesh(new THREE.BoxGeometry(26, 5.2, 0.18), matCurtainClear, 415, fy + 3.4, -54.3, 0, false);
  B.box(392.8, fy + 4.8, -54 - W, 399.2, fy + LB.h, -54, 'unTravertine');
  B.box(389, fy + 4.8, -54.2, 403, fy + 5.5, -49.5, 'unTravertine');
  for (const cx of [390.5, 401.5]) {
    B.column(cx, -50.4, 0.18, fy + 4.65, 0.28, 'ashlar', true);
  }
  {
    const signTex = signTexture('UNITED NATIONS HEADQUARTERS', 'GENERAL ASSEMBLY · SECURITY COUNCIL', { bg: '#182430', fg: '#e6c978', border: '#c5a049' });
    const sm = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 1.35),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.15 })
    );
    sm.position.set(396, fy + 6.1, -53.92);
    B.extra.push(sm);
  }

  B.box(PV.x0, fy, PV.z0, PV.x0 + W, fy + GA.h, PV.z1, 'unTravertine');
  B.box(PV.x1 - W, fy, PV.z0, PV.x1, fy + SC.h, PV.z1, 'unTravertine');
  B.box(PV.x0, fy, PV.z0, PV.x1, fy + GA.h, PV.z0 + W, 'unTravertine');

  B.box(LB.x0, fy + LB.h, LB.z0, LB.x1, fy + LB.h + 0.55, LB.z1, 'unTravertine');
  B.box(GA.x0, fy + GA.h, GA.z0, GA.x1, fy + GA.h + 0.65, GA.z1, 'unTravertine');
  B.box(SC.x0, fy + SC.h, SC.z0, SC.x1, fy + SC.h + 0.60, SC.z1, 'unTravertine');
  B.box(386, fy + GA.h + 0.65, -108, 404, fy + GA.h + 3.2, -88, 'unTravertine', nc);
  addMesh(new THREE.BoxGeometry(17.6, 1.8, 19.6), matGlass, 395, fy + GA.h + 1.9, -98, 0, false);

  const zDiv = -74;
  B.box(PV.x0 + W, fy, zDiv - 0.3, 391, fy + LB.h, zDiv + 0.3, 'unTravertine');
  B.box(399, fy, zDiv - 0.3, 418, fy + LB.h, zDiv + 0.3, 'unTravertine');
  B.box(425, fy, zDiv - 0.3, PV.x1 - W, fy + LB.h, zDiv + 0.3, 'unTravertine');
  B.box(391, fy + 4.8, zDiv - 0.3, 399, fy + GA.h, zDiv + 0.3, 'unTravertine');
  B.box(418, fy + 4.6, zDiv - 0.3, 425, fy + SC.h, zDiv + 0.3, 'unTravertine');
  for (const [px, title, sub] of [
    [395, 'GENERAL ASSEMBLY HALL', 'ALL MEMBER REALMS'],
    [421.5, 'SECURITY COUNCIL CHAMBER', 'PERMANENT & ROTATING SEATS'],
  ]) {
    const t = signTexture(title, sub, { bg: '#1c2833', fg: '#e8cb7c', border: '#c5a049' });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.85), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }));
    pm.position.set(px, fy + 5.35, zDiv + 0.36);
    B.extra.push(pm);
  }
  B.box(411.7, fy, PV.z0 + W, 412.3, fy + GA.h, zDiv - 0.3, 'unTravertine');

  // ---------------- 4. ROOM 1: DELEGATES' LOBBY & CONCOURSE ----------------
  for (const cx of [383, 405, 427]) {
    B.column(cx, -59, fy, LB.h - 0.1, 0.34, 'ashlar', true);
  }
  {
    const dx = 385, dz = -65;
    B.box(dx - 2.6, fy, dz - 0.75, dx + 2.6, fy + 1.05, dz + 0.75, 'unWalnut');
    addMesh(new THREE.BoxGeometry(5.35, 0.08, 1.62), matGreenMarble, dx, fy + 1.09, dz);
    B.box(dx - 0.45, fy + 1.13, dz - 0.28, dx + 0.45, fy + 1.21, dz + 0.28, 'brass', nc);
    B.box(dx - 0.40, fy + 1.21, dz - 0.24, dx + 0.40, fy + 1.24, dz + 0.24, 'paper', ncn);
    const deskSign = signTexture('UN CHARTER & TREATY DESK', 'REGISTER DELEGATIONS & FILINGS', { bg: '#20302a', fg: '#ead086', border: '#c5a049' });
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), new THREE.MeshStandardMaterial({ map: deskSign, roughness: 0.4 }));
    dm.position.set(dx, fy + 0.65, dz + 0.77);
    B.extra.push(dm);
  }

  // Prominent Walk-Up 3D Illuminated World Map Table (x 409, z -64, 5.2 m x 3.2 m)
  const worldMapCanvas = document.createElement('canvas');
  worldMapCanvas.width = 1024; worldMapCanvas.height = 512;
  paintWorldMapCanvas(worldMapCanvas, null);
  const worldMapTex = new THREE.CanvasTexture(worldMapCanvas);
  worldMapTex.colorSpace = THREE.SRGBColorSpace;
  worldMapTex.needsUpdate = true;
  {
    const wx = U.worldMap.x, wz = U.worldMap.z;
    B.box(wx - 2.35, fy, wz - 1.35, wx + 2.35, fy + 0.82, wz + 1.35, 'unWalnut');
    B.box(wx - 2.65, fy + 0.82, wz - 1.65, wx + 2.65, fy + 0.94, wz + 1.65, 'brass');
    const mapMat = new THREE.MeshStandardMaterial({
      map: worldMapTex,
      emissiveMap: worldMapTex,
      emissive: new THREE.Color(0x9bc4dc),
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.08,
    });
    const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.95, 2.95), mapMat);
    mapPlane.rotation.x = -Math.PI / 2;
    mapPlane.position.set(wx, fy + 0.955, wz);
    B.extra.push(mapPlane);
    B.light(wx, fy + 3.2, wz, 0xffe4b8, 22, 12, 'un:lobby');
  }

  for (const [lx, lz, ry] of [[382, -57, 0], [428, -64, -Math.PI / 2]]) {
    B.instance('sofa', FURN.sofa, 'leather', lx, fy, lz, ry);
  }
  for (const [lx, lz] of [[386, -64], [396, -60], [396, -70], [418, -64], [426, -68]]) {
    B.light(lx, fy + LB.h - 0.8, lz, 0xffe2b8, 26, 16, 'un:lobby');
  }

  const lobbySpots = [
    { x: 389.0, y: fy, z: -58.5, yaw: 0.6,  face: 0.6 },
    { x: 393.0, y: fy, z: -58.0, yaw: 0.2,  face: 0.2 },
    { x: 398.5, y: fy, z: -58.0, yaw: -0.3, face: -0.3 },
    { x: 402.5, y: fy, z: -59.0, yaw: -0.8, face: -0.8 },
    { x: 391.0, y: fy, z: -63.0, yaw: 1.2,  face: 1.2 },
    { x: 395.5, y: fy, z: -63.5, yaw: 0.0,  face: 0.0 },
    { x: 400.0, y: fy, z: -63.0, yaw: -1.1, face: -1.1 },
    { x: 392.5, y: fy, z: -68.5, yaw: 0.4,  face: 0.4 },
    { x: 397.5, y: fy, z: -68.5, yaw: -0.5, face: -0.5 },
    { x: 403.5, y: fy, z: -69.5, yaw: -0.9, face: -0.9 },
    { x: 409.0, y: fy, z: -60.2, yaw: Math.PI, face: Math.PI },
    { x: 409.0, y: fy, z: -68.2, yaw: 0.0,  face: 0.0 },
    { x: 414.5, y: fy, z: -64.0, yaw: -Math.PI / 2, face: -Math.PI / 2 },
    { x: 419.5, y: fy, z: -60.5, yaw: 0.8,  face: 0.8 },
    { x: 421.5, y: fy, z: -67.5, yaw: -0.6, face: -0.6 },
    { x: 424.5, y: fy, z: -62.5, yaw: -1.4, face: -1.4 },
  ];

  // ---------------- 5. ROOM 2: GENERAL ASSEMBLY HALL ----------------
  const gaCx = 395;
  addMesh(new THREE.BoxGeometry(0.28, GA.h - 1.2, 43), matGoldWood, GA.x0 + 0.78, fy + (GA.h - 1.2) / 2, -97, 0, false);
  addMesh(new THREE.BoxGeometry(0.28, GA.h - 1.2, 43), matGoldWood, GA.x1 - 0.50, fy + (GA.h - 1.2) / 2, -97, 0, false);
  addMesh(new THREE.BoxGeometry(4.2, 0.02, 34), matNavyCarpet, gaCx, fy + 0.015, -91, 0, false);

  addMesh(new THREE.BoxGeometry(22, 9.6, 0.35), matSlate, gaCx, fy + 5.2, -119.15, 0, false);
  {
    const embTex = unEmblemTexture('#1c2a36', '#e0bc5c', false);
    const emb = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshStandardMaterial({ map: embTex, emissiveMap: embTex, emissive: new THREE.Color(0x6e5822), emissiveIntensity: 0.35, roughness: 0.38, metalness: 0.25 })
    );
    emb.position.set(gaCx, fy + 6.4, -118.92);
    B.extra.push(emb);
    B.box(gaCx - 2.95, fy + 3.45, -118.96, gaCx + 2.95, fy + 3.60, -118.86, 'brass', nc);
    B.box(gaCx - 2.95, fy + 9.20, -118.96, gaCx + 2.95, fy + 9.35, -118.86, 'brass', nc);
  }

  const daisY = fy + 0.55;
  B.box(gaCx - 6.8, fy, -117.6, gaCx + 6.8, daisY, -111.8, 'unTravertine', { tag: 'walk' });
  B.box(gaCx - 3.6, fy, -111.8, gaCx + 3.6, fy + 0.28, -110.8, 'unTravertine', { tag: 'walk' });
  addMesh(new THREE.BoxGeometry(7.2, 1.02, 1.15), matGreenMarble, gaCx, daisY + 0.51, -115.6);
  P.addBox(gaCx - 3.6, daisY, -116.2, gaCx + 3.6, daisY + 1.05, -115.0, 'desk');
  for (const dx of [-2.2, 0, 2.2]) {
    B.instance('chair', FURN.chair, 'leather', gaCx + dx, daisY, -116.7, 0);
  }
  addMesh(new THREE.BoxGeometry(1.55, 1.18, 0.92), matGreenMarble, gaCx, daisY + 0.59, -112.6);
  P.addBox(gaCx - 0.8, daisY, -113.1, gaCx + 0.8, daisY + 1.2, -112.1, 'rostrum');
  B.box(gaCx - 0.65, daisY + 1.18, -112.85, gaCx + 0.65, daisY + 1.26, -112.25, 'brass', nc);
  B.light(gaCx, fy + 7.2, -114.5, 0xffe4b2, 34, 18, 'un:assembly');

  const rostrumAnchor = { x: gaCx, y: daisY, z: -113.6, yaw: 0, face: 0 };
  const daisAnchor = { x: gaCx, y: daisY, z: -116.7, yaw: 0, face: 0 };

  const assemblyDesks = [];
  const assemblySeats = [];
  const rowSpecs = [
    { r: 10.5, count: 6, stepY: 0.00 },
    { r: 15.8, count: 6, stepY: 0.14 },
    { r: 21.2, count: 6, stepY: 0.28 },
  ];
  const realmIds = ['republic', 'reach', 'marches', 'horn', 'pale', 'rift', 'isles'];
  let seatIdx = 0;
  for (let ri = 0; ri < rowSpecs.length; ri++) {
    const row = rowSpecs[ri];
    const yFloor = fy + row.stepY;
    for (let ci = 0; ci < row.count; ci++) {
      const side = ci < row.count / 2 ? -1 : 1;
      const k = ci < row.count / 2 ? (row.count / 2 - 1 - ci) : (ci - row.count / 2);
      const ang = side * (0.24 + k * 0.23);
      const dx = gaCx + Math.sin(ang) * row.r;
      const dz = -112.6 + Math.cos(ang) * row.r;
      const faceYaw = Math.atan2(gaCx - dx, -112.6 - dz);
      const realm = seatIdx < realmIds.length ? realmIds[seatIdx] : 'delegate_' + (seatIdx + 1);
      const deskId = 'un:ga:desk:' + seatIdx;

      addMesh(new THREE.BoxGeometry(2.15, 0.78, 0.76), matWalnut, dx, yFloor + 0.39, dz, faceYaw);
      addMesh(new THREE.BoxGeometry(0.65, 0.06, 0.14), matBrass, dx, yFloor + 0.81, dz, faceYaw, false);
      P.addBox(dx - 0.9, yFloor, dz - 0.5, dx + 0.9, yFloor + 0.8, dz + 0.5, 'desk');

      const sx = dx - Math.sin(faceYaw) * 0.92;
      const sz = dz - Math.cos(faceYaw) * 0.92;
      B.instance('chair', FURN.chair, 'leather', sx, yFloor, sz, faceYaw);
      const seatObj = B.seat(sx, yFloor + 0.46, sz, faceYaw, 'un:assembly', 'chair', deskId);
      seatObj.foot = yFloor;

      const entry = {
        id: deskId,
        realm,
        seatIndex: seatIdx,
        x: Number(sx.toFixed(2)),
        y: Number(yFloor.toFixed(2)),
        z: Number(sz.toFixed(2)),
        yaw: Number(faceYaw.toFixed(3)),
        face: Number(faceYaw.toFixed(3)),
        seat: seatObj,
      };
      assemblyDesks.push(entry);
      assemblySeats.push(entry);
      seatIdx++;
    }
  }

  for (const lz of [-106, -96, -86]) {
    for (const lx of [386, 395, 404]) {
      B.light(lx, fy + GA.h - 1.1, lz, 0xffe0b0, 28, 20, 'un:assembly');
    }
  }

  // ---------------- 6. ROOM 3: SECURITY COUNCIL CHAMBER ----------------
  const scCx = 423, scCz = -98.5;
  addMesh(new THREE.BoxGeometry(0.24, SC.h - 0.8, 43), matWalnut, SC.x0 + 0.45, fy + (SC.h - 0.8) / 2, -97, 0, false);
  addMesh(new THREE.BoxGeometry(0.24, SC.h - 0.8, 43), matWalnut, SC.x1 - 0.75, fy + (SC.h - 0.8) / 2, -97, 0, false);
  addMesh(new THREE.BoxGeometry(19.6, 0.02, 41), matNavyCarpet, scCx, fy + 0.015, -97.5, 0, false);

  {
    const mural = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 5.6),
      new THREE.MeshStandardMaterial({ map: councilMuralTexture(), roughness: 0.55, metalness: 0.08 })
    );
    mural.position.set(scCx, fy + 4.9, -119.18);
    B.extra.push(mural);
    B.light(scCx, fy + 7.4, -115.5, 0xffe2ad, 28, 16, 'un:council');
  }

  const councilSeats = [];
  const hsR = 5.1;
  const councilCount = 11;
  const councilRealms = ['republic', 'reach', 'marches', 'horn', 'pale', 'rift', 'isles', 'rotating_1', 'rotating_2', 'rotating_3', 'rotating_4'];
  for (let i = 0; i < councilCount; i++) {
    const t = (i / (councilCount - 1)) * 2 - 1;
    const ang = t * 2.15;
    const tx = scCx + Math.sin(ang) * hsR;
    const tz = scCz - Math.cos(ang) * hsR;
    const inwardYaw = Math.atan2(scCx - tx, scCz - tz);

    addMesh(new THREE.BoxGeometry(2.15, 0.78, 1.15), matWalnut, tx, fy + 0.39, tz, inwardYaw);
    addMesh(new THREE.BoxGeometry(2.18, 0.05, 1.18), matBrass, tx, fy + 0.79, tz, inwardYaw, false);
    P.addBox(tx - 0.8, fy, tz - 0.8, tx + 0.8, fy + 0.8, tz + 0.8, 'table');

    const sx = scCx + Math.sin(ang) * (hsR + 1.25);
    const sz = scCz - Math.cos(ang) * (hsR + 1.25);
    B.instance('chair', FURN.chair, 'leather', sx, fy, sz, inwardYaw);
    const seatId = 'un:sc:seat:' + i;
    const seatObj = B.seat(sx, fy + 0.46, sz, inwardYaw, 'un:council', 'chair', seatId);
    seatObj.foot = fy;

    councilSeats.push({
      id: seatId,
      realm: councilRealms[i],
      seatIndex: i,
      x: Number(sx.toFixed(2)),
      y: Number(fy.toFixed(2)),
      z: Number(sz.toFixed(2)),
      yaw: Number(inwardYaw.toFixed(3)),
      face: Number(inwardYaw.toFixed(3)),
      seat: seatObj,
    });
  }
  addMesh(new THREE.BoxGeometry(2.8, 0.74, 1.5), matWalnut, scCx, fy + 0.37, scCz + 0.4);
  P.addBox(scCx - 1.4, fy, scCz - 0.35, scCx + 1.4, fy + 0.76, scCz + 1.15, 'table');

  for (const gz of [-82.5, -79.2]) {
    for (const gx of [416.5, 419.5, 426.5, 429.5]) {
      B.instance('chair', FURN.chair, 'leather', gx, fy, gz, Math.PI);
    }
  }
  for (const lz of [-106, -96, -84]) {
    B.light(scCx, fy + SC.h - 1.0, lz, 0xffdfb0, 28, 18, 'un:council');
  }

  // ---------------- 6b. ARCHITECTURAL DETAIL (merged or instanced; fine detail skipped on low tier) ----------------
  {
    // Stepped plinth around the pavilion and the Secretariat base
    // Perimeter strips only, leaving the interior floors and the entrance ramp uncovered.
    for (const [d, y0, y1] of [[0.9, 0.0, 0.14], [0.45, 0.14, fy - 0.01]]) {
      const o = { collide: false, cast: false };
      B.box(PV.x0 - d, y0, PV.z0 - d, PV.x1 + d, y1, PV.z0, 'unLimestone', o);
      B.box(PV.x0 - d, y0, PV.z0, PV.x0, y1, PV.z1, 'unLimestone', o);
      B.box(PV.x1, y0, PV.z0, PV.x1 + d, y1, PV.z1, 'unLimestone', o);
      B.box(PV.x0, y0, PV.z1, 391.5, y1, PV.z1 + d, 'unLimestone', o);
      B.box(400.5, y0, PV.z1, PV.x1, y1, PV.z1 + d, 'unLimestone', o);
    }
    const T = U.tower;
    B.box(T.x0 - 0.8, 0.0, T.z0 - 0.8, T.x1 + 0.8, 0.45, T.z1 + 0.8, 'unLimestone', { collide: false });
    B.box(T.x0 - 0.35, 0.45, T.z0 - 0.35, T.x1 + 0.35, 0.9, T.z1 + 0.35, 'unLimestone', { collide: false });

    // Secretariat curtain-wall mullions (brushed aluminium-toned brass) and projecting limestone fins on the long faces
    const mull = () => new THREE.BoxGeometry(0.12, 1, 0.16).translate(0, 0.5, 0);
    const fin = () => new THREE.BoxGeometry(0.34, 1, 0.42).translate(0, 0.5, 0);
    const step = lowTier ? 3.2 : 1.6;
    for (const side of [-1, 1]) {
      const mx = side < 0 ? T.x0 - 0.02 : T.x1 + 0.02;
      for (let z = T.z0 + 1.6; z < T.z1 - 1.2; z += step) {
        B.instance('tk:frame:unmull', mull, 'unBrass', mx, 0.9, z, 0, 1, T.h - 1.2, 1, false);
      }
      if (!lowTier) for (let z = T.z0 + 1.6; z < T.z1 - 1.2; z += 6.4) {
        B.instance('tk:frame:unfin', fin, 'unLimestone', mx + side * 0.12, 0.9, z, 0, 1, T.h - 0.6, 1, true);
      }
      // floor spandrel bands
      for (let y = 4.2; y < T.h - 0.5; y += lowTier ? 8 : 4) {
        B.box(mx - 0.05, y, T.z0 + 1.2, mx + 0.05, y + 0.22, T.z1 - 1.2, 'unSlate', nc);
      }
    }

    // Pavilion entrance curtain-wall mullions
    for (let x = 379.2; x < 392.5; x += 1.8) B.instance('tk:frame:unmull', mull, 'unBrass', x, fy, -54.42, Math.PI / 2, 1, 5.2, 1, false);
    for (let x = 399.6; x < 433.5; x += 1.8) B.instance('tk:frame:unmull', mull, 'unBrass', x, fy, -54.42, Math.PI / 2, 1, 5.2, 1, false);

    // Coffered lobby ceiling: a thin slab just under the lobby roof, coffer texture, interior-culled
    bake(new THREE.BoxGeometry(LB.x1 - LB.x0 - 1.3, 0.06, LB.z1 - LB.z0 - 1.3), 'unCoffer', (LB.x0 + LB.x1) / 2, fy + LB.h - 0.04, (LB.z0 + LB.z1) / 2, 0, false, true);
    if (!lowTier) {
      // recessed coffer beams
      for (let x = LB.x0 + 4; x < LB.x1 - 2; x += 4.8) bake(new THREE.BoxGeometry(0.28, 0.16, LB.z1 - LB.z0 - 1.4), 'unLimestone', x, fy + LB.h - 0.12, (LB.z0 + LB.z1) / 2, 0, false, true);
      for (let z = LB.z0 + 3.2; z < LB.z1 - 1; z += 4.8) bake(new THREE.BoxGeometry(LB.x1 - LB.x0 - 1.4, 0.16, 0.28), 'unLimestone', (LB.x0 + LB.x1) / 2, fy + LB.h - 0.12, z, 0, false, true);
      // warm emissive cove strips along the lobby ceiling edge (no real lights)
      bake(new THREE.BoxGeometry(LB.x1 - LB.x0 - 2, 0.05, 0.18), 'unWarmGlow', (LB.x0 + LB.x1) / 2, fy + LB.h - 0.25, LB.z1 - 1.0, 0, false, true);
      bake(new THREE.BoxGeometry(LB.x1 - LB.x0 - 2, 0.05, 0.18), 'unWarmGlow', (LB.x0 + LB.x1) / 2, fy + LB.h - 0.25, LB.z0 + 1.0, 0, false, true);
    }

    // General Assembly: gold backdrop field behind the emblem, and a shallow dome ring under the roof
    bake(new THREE.BoxGeometry(24, 10.2, 0.12), 'unGoldWood', gaCx, fy + 5.3, -119.0, 0, false, true);
    if (!lowTier) {
      const dome = new THREE.SphereGeometry(8.6, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1, 0.28, 1.1);
      // Turn the shell inward so it is visible from the Assembly floor below.
      const idx = dome.index.array;
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      const dn = dome.attributes.normal;
      for (let i = 0; i < dn.count; i++) dn.setXYZ(i, -dn.getX(i), -dn.getY(i), -dn.getZ(i));
      bake(dome, 'unGoldWood', gaCx, fy + GA.h - 2.45, -98, 0, false, true);
      const ring = new THREE.TorusGeometry(8.6, 0.12, 6, 64);
      ring.rotateX(Math.PI / 2);
      ring.scale(1, 1, 1.1);
      bake(ring, 'unBrass', gaCx, fy + GA.h - 2.45, -98, 0, false, true);
    }

    // Security Council: horseshoe table top in brass-edged walnut already; add draped window panels on the east wall
    const drapeX = SC.x1 - 0.95;
    for (const dz of [-108, -100, -92]) {
      bake(new THREE.BoxGeometry(0.08, 5.6, 3.2), 'unDaylightGlow', drapeX - 0.12, fy + 4.2, dz, 0, false, true);
      bake(new THREE.BoxGeometry(0.12, 6.0, 0.9), 'unDrape', drapeX, fy + 4.2, dz - 1.9, 0, false, true);
      bake(new THREE.BoxGeometry(0.12, 6.0, 0.9), 'unDrape', drapeX, fy + 4.2, dz + 1.9, 0, false, true);
    }
    // mural frame in brass
    bake(new THREE.BoxGeometry(11.9, 0.16, 0.1), 'unBrass', scCx, fy + 7.78, -119.12, 0, false, true);
    bake(new THREE.BoxGeometry(11.9, 0.16, 0.1), 'unBrass', scCx, fy + 2.02, -119.12, 0, false, true);
  }

  // ---------------- 7. ROOM REGISTRATIONS ----------------
  B.room('unhq', UN_HQ_NAME, 'River Road Diplomatic Enclave & Flag Plaza', U.x0, U.z0, U.x1, U.z1, -1, 62, {
    indoor: false, reverb: 0.08, surface: 'stone', pri: 1,
  });
  B.room('un:lobby', 'UN Delegates’ Lobby & Concourse', UN_HQ_NAME, LB.x0, LB.z0, LB.x1, LB.z1, 0, fy + LB.h, {
    indoor: true, reverb: 0.46, surface: 'marble', pri: 2,
  });
  B.room('un:assembly', 'UN General Assembly Hall', UN_HQ_NAME, GA.x0, GA.z0, GA.x1, GA.z1, 0, fy + GA.h, {
    indoor: true, reverb: 0.62, surface: 'marble', pri: 2,
  });
  B.room('un:council', 'UN Security Council Chamber', UN_HQ_NAME, SC.x0, SC.z0, SC.x1, SC.z1, 0, fy + SC.h, {
    indoor: true, reverb: 0.42, surface: 'carpet', pri: 2,
  });

  // ---------------- 8. OPERABLE INTERACTIVE SPOTS (kind: 'unhq') ----------------
  B.spot({
    kind: 'unhq', sub: 'plaza', key: 'un:plaza', room: 'unhq',
    x: 396, y: 1.1, z: -30.5, r: 2.8,
    label: 'United Nations Flag Plaza — Read the Headquarters Plaque',
  });
  B.spot({
    kind: 'unhq', sub: 'charter', key: 'un:charter', room: 'un:lobby',
    x: 385, y: 1.1, z: -63.0, r: 2.5,
    label: 'UN Charter & Treaty Desk — Charter, Member States & Filings',
  });
  B.spot({
    kind: 'unhq', sub: 'worldmap', key: 'un:worldmap', room: 'un:lobby',
    x: 409, y: 1.1, z: -61.5, r: 2.8,
    label: 'Inspect World Map — Sovereign Territories & UN Rulings',
  });
  B.spot({
    kind: 'unhq', sub: 'rostrum', key: 'un:rostrum', room: 'un:assembly',
    x: gaCx, y: daisY + 0.9, z: -111.2, r: 2.2,
    label: 'General Assembly Rostrum — Address the Assembly',
  });
  B.spot({
    kind: 'unhq', sub: 'assembly', key: 'un:assembly', room: 'un:assembly',
    x: gaCx + 8.5, y: fy + 0.9, z: -112.0, r: 2.2,
    label: 'General Assembly Chamber — Resolutions & Roll-Call Agenda',
  });
  B.spot({
    kind: 'unhq', sub: 'council', key: 'un:council', room: 'un:council',
    x: scCx, y: 1.1, z: scCz + 5.6, r: 2.8,
    label: 'Security Council Horseshoe Table — Resolutions & Vetoes',
  });

  flushUnBatches();

  // ---------------- 9. EXPORTED ANCHOR CONTRACT (MARS + JUPITER + GRANDE) ----------------
  const anchor = {
    name: UN_HQ_NAME,
    x0: U.x0, x1: U.x1, z0: U.z0, z1: U.z1,
    gx: U.gx,
    gate: U.gate,
    entrance: U.entrance,
    plaza: U.plaza,
    rostrum: rostrumAnchor,
    worldMap: U.worldMap,
    assemblySeats,
    councilSeats,
    lobbySpots,
    lobby: {
      x0: LB.x0, x1: LB.x1, z0: LB.z0, z1: LB.z1,
      mingle: lobbySpots,
    },
    assembly: {
      x0: GA.x0, x1: GA.x1, z0: GA.z0, z1: GA.z1,
      rostrum: rostrumAnchor,
      dais: daisAnchor,
      desks: assemblyDesks,
    },
    council: {
      x0: SC.x0, x1: SC.x1, z0: SC.z0, z1: SC.z1,
      center: { x: scCx, y: fy, z: scCz },
      seats: councilSeats,
    },
    refreshWorldMap(G) {
      paintWorldMapCanvas(worldMapCanvas, G);
      worldMapTex.needsUpdate = true;
    },
  };

  // Merge the collected interior pieces: one mesh per material, culled together when the player is outside.
  for (const [key, geos] of interiorBatch) {
    const clean = geos.map((g) => {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      return g;
    });
    const merged = clean.length === 1 ? clean[0] : mergeGeometries(clean, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, B.m[key] || B.m.white);
    mesh.name = 'unhq-interior:' + key;
    mesh.castShadow = !B.m[key]?.transparent;
    mesh.receiveShadow = true;
    mesh.userData.zone = 'out';
    mesh.matrixAutoUpdate = false;
    interiorGroup.add(mesh);
  }
  interiorBatch.clear();
  {
    // Visibility probe: a degenerate, never-rasterised triangle whose onBeforeRender runs every frame the world is
    // drawn. It hides the merged interior while the camera is outside and more than 34 m from the entrance, and
    // ignores the sun's orthographic shadow camera so interior shadows stay put.
    const probeGeo = new THREE.BufferGeometry();
    probeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    const probe = new THREE.Mesh(probeGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    probe.name = 'unhq-visibility-probe';
    probe.frustumCulled = false;
    probe.userData.zone = 'out';
    probe.position.set(396, 0, -64);
    const apply = (pos) => {
      const inside = pos.x > PVB.x0 - 1.5 && pos.x < PVB.x1 + 1.5 && pos.z > PVB.z0 - 1.5 && pos.z < PVB.z1 + 1.0;
      const near = Math.hypot(pos.x - U.entrance.x, pos.z - U.entrance.z) < 34;
      interiorGroup.visible = inside || near;
      return interiorGroup.visible;
    };
    probe.onBeforeRender = (renderer, scene, camera) => { if (camera && camera.isPerspectiveCamera) apply(camera.position); };
    // Keep the probe independent so it can restore the interior after hiding it.
    B.extra.push(probe);
    anchor.updateVisibility = (pos) => (pos ? apply(pos) : interiorGroup.visible);
    anchor.interiorGroup = interiorGroup;
  }
  B.extra.push(interiorGroup);

  out.unHQ = anchor;
  out.unHq = anchor;
  out.un = anchor;
  return anchor;
}

// ------------------------------------------------------------------ interactive spot handlers & standalone fallbacks
async function loadMemberList(G) {
  try {
    const fn = await import('../game/foreign_nations.js');
    if (typeof fn.listForeignNations === 'function') {
      const list = fn.listForeignNations(G) || [];
      if (list.length) return list;
    }
  } catch (e) { /* fallback below */ }
  return FOUNDING_MEMBERS.slice(1).map((m) => ({
    id: m.id,
    name: REALM_NAME?.[m.id] || m.name,
    capital: REALM_CAPITAL?.[m.id] || m.capital,
  }));
}

function plazaSheet(G) {
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, 'River Road Diplomatic Enclave'),
      el('h2', null, UN_HQ_NAME),
      el('p', null, 'The permanent seat of the United Nations stands beside the River Road: the limestone-and-glass Secretariat Tower, the Flag Plaza flying the banners of the Republic and all founding realms, the Delegates’ Concourse with the Illuminated World Map, the General Assembly Hall, and the Security Council Chamber.'),
      el('ul', null,
        el('li', null, 'Delegates’ Lobby & Concourse: UN Charter & Treaty Desk and Illuminated Sovereign World Map.'),
        el('li', null, 'General Assembly Hall: 18 curved delegate desks facing the green-marble Speaker’s Rostrum.'),
        el('li', null, 'Security Council Chamber: 11-seat walnut horseshoe table beneath the Peace & Sovereignty mural.')
      ),
      el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close'))
    );
  });
}

async function fallbackCharterSheet(G) {
  const members = await loadMemberList(G);
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, UN_HQ_NAME + ' · Delegates’ Concourse'),
      el('h2', null, 'UN Charter & Member Realms'),
      el('p', null, 'All sovereign realms sit in the General Assembly as is, under their own names, capitals, and diplomatic standings with the Republic.'),
      el('h3', null, 'Seated Delegations (' + (members.length + 1) + ')')
    );
    const ul = el('ul', null, el('li', null, 'The Republic — Capital: Aurelis (Host State)'));
    for (const m of members) {
      ul.append(el('li', null, (m.name || m.id) + (m.capital ? ' — Capital: ' + m.capital : '')));
    }
    doc.append(ul, el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close')));
  });
}

async function fallbackWorldMapSheet(G) {
  try { G.city?.unHQ?.refreshWorldMap?.(G); } catch (e) { /* */ }
  const members = await loadMemberList(G);
  const rulings = G.career?.s?.un?.territorialRulings || [];
  const provinces = G.career?.s?.geo?.provinces || [];
  const provNote = provinces.length ? ' (' + provinces.length + ' tracked provinces)' : '';
  const rulNote = rulings.length ? ' · ' + rulings.length + ' UN territorial rulings on record.' : '.';
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, UN_HQ_NAME + ' · Illuminated World Map'),
      el('h2', null, 'Sovereign Territories & Diplomatic Map'),
      el('p', null, 'Live cartographic table of the Republic and all recognized sovereign realms' + provNote + rulNote)
    );
    const ul = el('ul', null, el('li', null, 'The Republic (Aurelis) — Host & Founding Member'));
    for (const m of members) {
      const posture = m.posture || m.relation || m.status || 'Sovereign Member';
      const cap = m.capital ? ' (' + m.capital + ')' : '';
      ul.append(el('li', null, (m.name || m.id) + cap + ' — ' + posture));
    }
    doc.append(ul, el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close')));
  });
}

async function fallbackAssemblySheet(G, fromRostrum = false) {
  const members = await loadMemberList(G);
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, UN_HQ_NAME + ' · General Assembly Hall'),
      el('h2', null, fromRostrum ? 'General Assembly Rostrum' : 'General Assembly Agenda'),
      el('p', null, fromRostrum
        ? 'You stand at the green-marble Speaker’s Rostrum beneath the Golden UN Emblem. All ' + (members.length + 1) + ' sovereign delegations are seated along the tiered curved arcs before you.'
        : 'The General Assembly convenes the Republic and all ' + members.length + ' foreign realms on equal footing for resolutions, roll-call votes, and treaty filings.'),
      el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close'))
    );
  });
}

async function fallbackCouncilSheet(G) {
  const members = await loadMemberList(G);
  return G.ui.sheet((doc, done) => {
    doc.append(
      el('div', { class: 'kick' }, UN_HQ_NAME + ' · Security Council Chamber'),
      el('h2', null, 'Security Council Horseshoe Table'),
      el('p', null, 'Eleven seats ring the walnut horseshoe table for emergency security resolutions, peacekeeping mandates, territorial rulings, and great-power vetoes.'),
      el('p', null, 'Recognized delegations on the floor: The Republic + ' + members.map((m) => m.name || m.id).join(', ') + '.'),
      el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close'))
    );
  });
}

export async function useUnSpot(G, sp) {
  if (!sp || G.ui?.busy) return;
  const sub = sp.sub || (sp.key ? String(sp.key).replace(/^un:/, '') : '');
  if (sub === 'plaza') return plazaSheet(G);

  if (sub === 'worldmap') {
    try { G.city?.unHQ?.refreshWorldMap?.(G); } catch (e) { /* */ }
    try {
      const mw = await import('../ui/worldmap.js');
      if (typeof mw.openWorldMap === 'function') return mw.openWorldMap(G);
    } catch (e) { /* ui/worldmap.js not merged yet */ }
    try {
      const m = await import('../game/un.js');
      if (typeof m.unWorldMapSheet === 'function') return m.unWorldMapSheet(G);
    } catch (e) { /* game/un.js not merged yet */ }
    return fallbackWorldMapSheet(G);
  }

  if (sub === 'charter') {
    try {
      const mc = await import('../game/un_charter.js');
      if (typeof mc.unCharterSheet === 'function') return mc.unCharterSheet(G);
    } catch (e) { /* un_charter.js not merged yet */ }
    try {
      const m = await import('../game/un.js');
      if (typeof m.unGeneralAssemblySheet === 'function') return m.unGeneralAssemblySheet(G);
    } catch (e) { /* game/un.js not merged yet */ }
    return fallbackCharterSheet(G);
  }

  if (sub === 'rostrum') {
    try {
      const m = await import('../game/un.js');
      if (typeof m.unRostrumSpeech === 'function') return m.unRostrumSpeech(G);
      if (typeof m.unGeneralAssemblySheet === 'function') return m.unGeneralAssemblySheet(G);
    } catch (e) { /* un.js not merged yet */ }
    return fallbackAssemblySheet(G, true);
  }

  if (sub === 'assembly') {
    try {
      const m = await import('../game/un.js');
      if (typeof m.unGeneralAssemblySheet === 'function') return m.unGeneralAssemblySheet(G);
    } catch (e) { /* un.js not merged yet */ }
    return fallbackAssemblySheet(G, false);
  }

  if (sub === 'council') {
    try {
      const m = await import('../game/un.js');
      if (typeof m.unSecurityCouncilSheet === 'function') return m.unSecurityCouncilSheet(G);
    } catch (e) { /* un.js not merged yet */ }
    return fallbackCouncilSheet(G);
  }

  return plazaSheet(G);
}
