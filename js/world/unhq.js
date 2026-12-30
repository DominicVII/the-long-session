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

// ------------------------------------------------------------------ main builder
export function buildUnHq(B, out, { tree, lamp } = {}) {
  const U = UN_HQ;
  const P = B.phys;
  const nc = { collide: false };
  const ncn = { collide: false, cast: false };
  const fy = U.pavilion.fy;

  const matGlass = new THREE.MeshStandardMaterial({
    map: secretariatGlassTexture(),
    roughness: 0.16,
    metalness: 0.42,
    envMapIntensity: 1.1,
  });
  const matCurtainClear = new THREE.MeshStandardMaterial({
    color: 0x8fb8c8,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.34,
  });
  const matGreenMarble = new THREE.MeshStandardMaterial({
    color: 0x24483a,
    roughness: 0.24,
    metalness: 0.12,
  });
  const matNavyCarpet = new THREE.MeshStandardMaterial({
    color: 0x1d2d44,
    roughness: 0.88,
    metalness: 0.02,
  });
  const matGoldWood = new THREE.MeshStandardMaterial({
    color: 0x9b723f,
    roughness: 0.52,
    metalness: 0.06,
  });
  const matLimestone = new THREE.MeshStandardMaterial({
    color: 0xd9d2c2,
    roughness: 0.72,
    metalness: 0.04,
  });
  const matSlate = new THREE.MeshStandardMaterial({
    color: 0x242c34,
    roughness: 0.58,
    metalness: 0.18,
  });
  const matWalnut = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.44,
    metalness: 0.08,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xc29d48,
    roughness: 0.28,
    metalness: 0.78,
  });

  const addMesh = (geo, mat, x, y, z, ry = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    m.castShadow = cast;
    m.receiveShadow = true;
    B.extra.push(m);
    return m;
  };

  // ---------------- 1. CEREMONIAL APPROACH DRIVE & FLAG PLAZA ----------------
  B.box(U.gx - 5.2, -0.3, -18, U.gx + 5.2, 0.06, -6, 'pavers', { tag: 'road', cast: false });
  for (const sx of [-6.0, 6.0]) {
    B.box(U.gx + sx - 0.65, 0, -18.8, U.gx + sx + 0.65, 2.2, -17.5, 'ashlar');
    B.box(U.gx + sx - 0.72, 2.2, -18.88, U.gx + sx + 0.72, 2.38, -17.42, 'brass', nc);
  }
  B.box(360, -0.3, -54, 434, 0.18, -18, 'ashlar', { tag: 'walk', cast: false });
  B.box(U.gx - 3.6, 0.18, -54, U.gx + 3.6, 0.195, -18, 'asphalt', ncn);
  B.box(366, 0.18, -36.5, 428, 0.195, -31.5, 'asphalt', ncn);

  // Bronze Armillary / Globe Monument at center of Flag Plaza (396, -34)
  {
    const mx = 396, mz = -34;
    B.box(mx - 2.4, 0.18, mz - 2.4, mx + 2.4, 0.42, mz + 2.4, 'ashlar');
    addMesh(new THREE.BoxGeometry(2.8, 0.95, 2.8), matGreenMarble, mx, 0.42 + 0.475, mz);
    P.addBox(mx - 1.5, 0.42, mz - 1.5, mx + 1.5, 3.8, mz + 1.5, 'monument');
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9c7b3c, roughness: 0.32, metalness: 0.78 });
    for (const [rx, ry, rz] of [[0, 0, 0], [Math.PI / 2, 0, 0], [Math.PI / 4, Math.PI / 4, 0]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 12, 32), bronzeMat);
      ring.position.set(mx, 2.65, mz);
      ring.rotation.set(rx, ry, rz);
      ring.castShadow = true;
      B.extra.push(ring);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), bronzeMat);
    core.position.set(mx, 2.65, mz);
    B.extra.push(core);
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
    B.box(bx - 1.2, 0.18, -46.4, bx + 1.2, 0.64, -45.6, 'ashlar');
    B.seat(bx, 0.64, -46.0, 0, 'unhq', 'bench', 'un:plaza:bench:' + bx);
  }
  for (const [px, pz] of [[370, -24], [422, -24], [370, -48], [424, -48]]) {
    B.box(px - 1.6, 0.18, pz - 1.6, px + 1.6, 0.75, pz + 1.6, 'ashlar');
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
    B.box(374, fy + 6.4, -68.2, 378, fy + 7.0, -59.8, 'ashlar');
  }

  // ---------------- 3. GENERAL ASSEMBLY PAVILION & WALK-IN INTERIORS ----------------
  const PV = U.pavilion;
  const LB = U.lobby;
  const GA = U.assembly;
  const SC = U.council;

  B.box(PV.x0, -0.2, PV.z0, PV.x1, fy, PV.z1, 'ashlar', { tag: 'walk', cast: false });
  B.box(391.5, 0.16, -54.5, 400.5, fy, -53.2, 'ashlar', { tag: 'walk', cast: false });

  const W = 0.6;
  B.box(PV.x0, fy, -54 - W, 393, fy + LB.h, -54, 'ashlar');
  B.box(399, fy, -54 - W, PV.x1, fy + LB.h, -54, 'ashlar');
  addMesh(new THREE.BoxGeometry(11, 5.2, 0.18), matCurtainClear, 385.5, fy + 3.4, -54.3, 0, false);
  addMesh(new THREE.BoxGeometry(26, 5.2, 0.18), matCurtainClear, 415, fy + 3.4, -54.3, 0, false);
  B.box(392.8, fy + 4.8, -54 - W, 399.2, fy + LB.h, -54, 'ashlar');
  B.box(389, fy + 4.8, -54.2, 403, fy + 5.5, -49.5, 'ashlar');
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

  B.box(PV.x0, fy, PV.z0, PV.x0 + W, fy + GA.h, PV.z1, 'ashlar');
  B.box(PV.x1 - W, fy, PV.z0, PV.x1, fy + SC.h, PV.z1, 'ashlar');
  B.box(PV.x0, fy, PV.z0, PV.x1, fy + GA.h, PV.z0 + W, 'ashlar');

  B.box(LB.x0, fy + LB.h, LB.z0, LB.x1, fy + LB.h + 0.55, LB.z1, 'ashlar');
  B.box(GA.x0, fy + GA.h, GA.z0, GA.x1, fy + GA.h + 0.65, GA.z1, 'ashlar');
  B.box(SC.x0, fy + SC.h, SC.z0, SC.x1, fy + SC.h + 0.60, SC.z1, 'ashlar');
  B.box(386, fy + GA.h + 0.65, -108, 404, fy + GA.h + 3.2, -88, 'ashlar', nc);
  addMesh(new THREE.BoxGeometry(17.6, 1.8, 19.6), matGlass, 395, fy + GA.h + 1.9, -98, 0, false);

  const zDiv = -74;
  B.box(PV.x0 + W, fy, zDiv - 0.3, 391, fy + LB.h, zDiv + 0.3, 'ashlar');
  B.box(399, fy, zDiv - 0.3, 418, fy + LB.h, zDiv + 0.3, 'ashlar');
  B.box(425, fy, zDiv - 0.3, PV.x1 - W, fy + LB.h, zDiv + 0.3, 'ashlar');
  B.box(391, fy + 4.8, zDiv - 0.3, 399, fy + GA.h, zDiv + 0.3, 'ashlar');
  B.box(418, fy + 4.6, zDiv - 0.3, 425, fy + SC.h, zDiv + 0.3, 'ashlar');
  for (const [px, title, sub] of [
    [395, 'GENERAL ASSEMBLY HALL', 'ALL MEMBER REALMS'],
    [421.5, 'SECURITY COUNCIL CHAMBER', 'PERMANENT & ROTATING SEATS'],
  ]) {
    const t = signTexture(title, sub, { bg: '#1c2833', fg: '#e8cb7c', border: '#c5a049' });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.85), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }));
    pm.position.set(px, fy + 5.35, zDiv + 0.36);
    B.extra.push(pm);
  }
  B.box(411.7, fy, PV.z0 + W, 412.3, fy + GA.h, zDiv - 0.3, 'ashlar');

  // ---------------- 4. ROOM 1: DELEGATES' LOBBY & CONCOURSE ----------------
  for (const cx of [383, 405, 427]) {
    B.column(cx, -59, fy, LB.h - 0.1, 0.34, 'ashlar', true);
  }
  {
    const dx = 385, dz = -65;
    B.box(dx - 2.6, fy, dz - 0.75, dx + 2.6, fy + 1.05, dz + 0.75, 'woodDark');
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
    B.box(wx - 2.35, fy, wz - 1.35, wx + 2.35, fy + 0.82, wz + 1.35, 'woodDark');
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
  B.box(gaCx - 6.8, fy, -117.6, gaCx + 6.8, daisY, -111.8, 'ashlar', { tag: 'walk' });
  B.box(gaCx - 3.6, fy, -111.8, gaCx + 3.6, fy + 0.28, -110.8, 'ashlar', { tag: 'walk' });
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
