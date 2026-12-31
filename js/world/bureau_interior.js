// Bureau of State Intelligence: the fitted interior.
// Ground floor (3.35 m clear): entrance lobby with security desk and turnstiles, a north-south spine corridor,
// the secure briefing room (west), the analyst / operations floor (east), the Director's office (north-west) and the
// records vault (north-east). A stair on the east wall climbs to an upper analyst floor with the same plan.
// Everything static is merged per material into one group that is only drawn while the player is inside or near the door;
// repeated props (desks, chairs, monitors, shelves, luminaires) are instanced. Collision goes through B.phys.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G as FURN, signTexture, flagTexture } from './furniture.js';

const STAFF_DESKS = [[458.6, -153.85], [453.6, -152.75]];
const F = 0.15;                 // ground floor surface
const CG = 3.50;                // ground ceiling underside (3.35 m clear)
const U = 3.78;                 // upper floor surface
const CU = 7.62;                // upper ceiling underside
const PT = 0.18;                // partition thickness
const DH = 2.15;                // door height
const X0 = 430.4, X1 = 469.6, Z0 = -167.6, Z1 = -142.4;   // inner faces of the shell
// spine corridor between these partition centre-lines
const CW = 448.3, CE = 452.1;
const ZL = -150.0;              // lobby | inner rooms
const ZN = -161.0;              // inner rooms | north rooms

function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function pbr(B, key, tileM, paint, opts = {}) {
  if (B.m[key]) return B.m[key];
  const s = 256;
  const cd = document.createElement('canvas'); cd.width = cd.height = s;
  const cr = document.createElement('canvas'); cr.width = cr.height = s;
  const d = cd.getContext('2d'), r = cr.getContext('2d');
  r.fillStyle = '#b0b0b0'; r.fillRect(0, 0, s, s);
  paint(d, r, s, mulberry32(key.length * 7919 + key.charCodeAt(0) * 131 + key.charCodeAt(key.length - 1)));
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const m = new THREE.MeshStandardMaterial({ map: mk(cd, true), roughnessMap: mk(cr, false), roughness: 1, metalness: opts.metalness ?? 0.02 });
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity ?? 1; }
  m.userData.uv = tileM;
  B.m[key] = m;
  return m;
}
const noise = (d, s, R, n, alpha, dark = '60,55,50', light = '255,255,255') => {
  for (let i = 0; i < n; i++) { d.fillStyle = 'rgba(' + (R() < 0.5 ? dark : light) + ',' + (alpha * (0.4 + R() * 0.6)).toFixed(3) + ')'; d.fillRect(R() * s, R() * s, 1 + R() * 2, 1 + R() * 2); }
};

function registerMaterials(B) {
  // terrazzo: pale cement with chips
  pbr(B, 'bsiTerrazzo', 2.4, (d, r, s, R) => {
    d.fillStyle = '#d9d3c6'; d.fillRect(0, 0, s, s);
    const chips = ['#8d8478', '#b9a58a', '#5d6166', '#e9e4d8', '#a36b55', '#6f7d74'];
    for (let i = 0; i < 1400; i++) { d.fillStyle = chips[Math.floor(R() * chips.length)]; d.globalAlpha = 0.55 + R() * 0.4; d.beginPath(); d.ellipse(R() * s, R() * s, 1 + R() * 3.2, 1 + R() * 2.4, R() * 3, 0, 7); d.fill(); }
    d.globalAlpha = 1;
    d.strokeStyle = 'rgba(120,112,100,0.55)'; d.lineWidth = 2; d.strokeRect(0, 0, s, s);
    r.fillStyle = '#4a4a4a'; r.fillRect(0, 0, s, s);
  });
  const carpet = (key, base, fleck, tile) => pbr(B, key, tile, (d, r, s, R) => {
    d.fillStyle = base; d.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) { const v = R(); d.fillStyle = v < 0.35 ? fleck : 'rgba(0,0,0,0)'; if (v < 0.35) { d.globalAlpha = 0.25 + R() * 0.3; d.fillRect(x, y, 2, 2); } }
    d.globalAlpha = 1;
    // carpet tile seams
    d.strokeStyle = 'rgba(0,0,0,0.22)'; d.lineWidth = 1.5; d.strokeRect(0, 0, s, s); d.beginPath(); d.moveTo(s / 2, 0); d.lineTo(s / 2, s); d.moveTo(0, s / 2); d.lineTo(s, s / 2); d.stroke();
    noise(d, s, R, 900, 0.08);
    r.fillStyle = '#e6e6e6'; r.fillRect(0, 0, s, s);
  });
  carpet('bsiCarpetBlue', '#2c3a4f', '#56677f', 1.0);
  carpet('bsiCarpetGrey', '#4b4d50', '#6d7074', 1.0);
  carpet('bsiCarpetBurg', '#4a2328', '#6e3a40', 1.0);
  carpet('bsiCarpetGreen', '#2f4036', '#516458', 1.0);
  pbr(B, 'bsiWalnut', 1.6, (d, r, s, R) => {
    d.fillStyle = '#5a3a24'; d.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) { const y = R() * s; d.strokeStyle = R() < 0.5 ? 'rgba(40,22,12,0.35)' : 'rgba(130,90,55,0.3)'; d.lineWidth = 0.6 + R() * 1.6; d.beginPath(); d.moveTo(0, y); for (let x = 0; x <= s; x += 16) d.lineTo(x, y + Math.sin(x * 0.03 + i) * 2.5); d.stroke(); }
    r.fillStyle = '#6a6a6a'; r.fillRect(0, 0, s, s);
  });
  pbr(B, 'bsiOak', 1.8, (d, r, s, R) => {
    d.fillStyle = '#9a7448'; d.fillRect(0, 0, s, s);
    const pw = s / 6;
    for (let i = 0; i < 6; i++) { const v = Math.round((R() - 0.5) * 22); d.fillStyle = 'rgb(' + (154 + v) + ',' + (116 + v) + ',' + (72 + v) + ')'; d.fillRect(i * pw + 1, 0, pw - 2, s); }
    for (let i = 0; i < 70; i++) { const y = R() * s; d.strokeStyle = 'rgba(80,55,30,0.25)'; d.lineWidth = 0.8; d.beginPath(); d.moveTo(0, y); d.lineTo(s, y + (R() - 0.5) * 4); d.stroke(); }
    r.fillStyle = '#7a7a7a'; r.fillRect(0, 0, s, s);
  });
  const paintWall = (key, col) => pbr(B, key, 3.0, (d, r, s, R) => { d.fillStyle = col; d.fillRect(0, 0, s, s); noise(d, s, R, 1200, 0.05); r.fillStyle = '#d8d8d8'; r.fillRect(0, 0, s, s); });
  paintWall('bsiWallWarm', '#ddd6c6');
  paintWall('bsiWallSage', '#b9c2b4');
  paintWall('bsiWallBlue', '#a9b6c2');
  paintWall('bsiWallCream', '#e6dfcf');
  pbr(B, 'bsiCeiling', 1.2, (d, r, s, R) => {
    d.fillStyle = '#e9e7e1'; d.fillRect(0, 0, s, s);
    noise(d, s, R, 3000, 0.12);
    d.strokeStyle = 'rgba(120,118,112,0.7)'; d.lineWidth = 2; d.strokeRect(0, 0, s, s);
    r.fillStyle = '#e0e0e0'; r.fillRect(0, 0, s, s);
  });
  pbr(B, 'bsiSteel', 1.0, (d, r, s, R) => { d.fillStyle = '#8d9094'; d.fillRect(0, 0, s, s); noise(d, s, R, 800, 0.1); r.fillStyle = '#707070'; r.fillRect(0, 0, s, s); }, { metalness: 0.6 });
  pbr(B, 'bsiVaultDoor', 2.0, (d, r, s, R) => { d.fillStyle = '#5c636b'; d.fillRect(0, 0, s, s); noise(d, s, R, 600, 0.08); r.fillStyle = '#606060'; r.fillRect(0, 0, s, s); }, { metalness: 0.7 });
  pbr(B, 'bsiPanel', 1.2, (d, r, s, R) => {
    d.fillStyle = '#fff6e2'; d.fillRect(0, 0, s, s);
    d.strokeStyle = 'rgba(190,180,160,0.6)'; d.lineWidth = 1; for (let i = 0; i < s; i += 8) { d.beginPath(); d.moveTo(i, 0); d.lineTo(i, s); d.moveTo(0, i); d.lineTo(s, i); d.stroke(); }
  }, { emissive: 0xfff1d6, emissiveIntensity: 0.9 });
  pbr(B, 'bsiScreen', 1.0, (d, r, s, R) => {
    d.fillStyle = '#0d2233'; d.fillRect(0, 0, s, s);
    d.fillStyle = '#16344a'; d.fillRect(0, 0, s * 0.22, s);
    for (let i = 0; i < 9; i++) { d.fillStyle = i % 3 ? '#7fb3d5' : '#d8c27a'; d.fillRect(s * 0.27, s * (0.1 + i * 0.09), s * (0.2 + R() * 0.45), s * 0.035); }
    d.strokeStyle = '#4f8fb5'; d.lineWidth = 3; d.beginPath(); for (let i = 0; i < 12; i++) { const x = s * (0.3 + i * 0.055), y = s * (0.55 + Math.sin(i * 0.9) * 0.12 + R() * 0.05); if (i) d.lineTo(x, y); else d.moveTo(x, y); } d.stroke();
  }, { emissive: 0xffffff, emissiveIntensity: 0.55 });
  pbr(B, 'bsiScreenB', 1.0, (d, r, s, R) => {
    d.fillStyle = '#e8e6df'; d.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) { d.fillStyle = i % 4 === 0 ? '#2b3a4a' : '#6d7480'; d.fillRect(s * 0.08, s * (0.06 + i * 0.056), s * (0.3 + R() * 0.55), s * 0.022); }
  }, { emissive: 0xffffff, emissiveIntensity: 0.45 });
  const plain = (key, col, rough, metal = 0.02, emissive = null) => { if (B.m[key]) return; const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal }); if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 0.8; } m.userData.uv = 1; B.m[key] = m; };
  plain('bsiBlack', 0x1a1c1f, 0.45, 0.2);
  plain('bsiPaper', 0xf1ecdf, 0.9);
  plain('bsiPaperManila', 0xd8c08a, 0.9);
  plain('bsiCup', 0xe8e2d6, 0.35);
  plain('bsiBrass', 0xb39150, 0.35, 0.8);
  plain('bsiChrome', 0xc8ccd0, 0.25, 0.9);
  plain('bsiFabricDark', 0x2a2e36, 0.95);
  plain('bsiLeather', 0x3b2a22, 0.55);
  plain('bsiRed', 0x8e2a2a, 0.6);
  plain('bsiGreenLed', 0x3fbf5a, 0.4, 0.1, 0x3fbf5a);
  pbr(B, 'bsiWindowGlass', 1.0, (d, r, s, R) => {
    const g = d.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#7f9fb8'); g.addColorStop(0.65, '#bcd0d9'); g.addColorStop(1, '#d8dcd2');
    d.fillStyle = g; d.fillRect(0, 0, s, s);
    d.fillStyle = 'rgba(92,110,92,0.45)'; d.beginPath(); d.moveTo(0, s); 
    for (let x = 0; x <= s; x += 16) d.lineTo(x, s * (0.76 + 0.05 * Math.sin(x * 0.03) + 0.03 * R()));
    d.lineTo(s, s); d.closePath(); d.fill();
    r.fillStyle = '#404040'; r.fillRect(0, 0, s, s);
  }, { emissive: 0x8fa6b0, emissiveIntensity: 0.55 });
  plain('bsiDoorGlass', 0x9fb8c4, 0.15, 0.1);
  B.m.bsiDoorGlass.transparent = true; B.m.bsiDoorGlass.opacity = 0.28; B.m.bsiDoorGlass.depthWrite = false;
  plain('bsiLeaf', 0x3d5b35, 0.85);
  plain('bsiPot', 0x8a5a40, 0.8);
  plain('bsiGlass', 0x9fb8c4, 0.1, 0.1);
  B.m.bsiScreen.emissiveMap = B.m.bsiScreen.map;
  B.m.bsiScreenB.emissiveMap = B.m.bsiScreenB.map;
  B.m.bsiPanel.emissiveMap = B.m.bsiPanel.map;
}

export function buildBureauInterior(B, HQ) {
  registerMaterials(B);
  const P = B.phys;
  const group = new THREE.Group(); group.name = 'bsi-interior'; group.userData.zone = 'out';
  const batch = new Map();     // key -> geos
  const inst = new Map();      // key -> {geo, mat, list}
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

  const prep = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; };
  const retile = (geo, tile) => {
    if (geo.type !== 'BoxGeometry') return;
    const p = geo.parameters;
    const dims = [[p.depth, p.height], [p.depth, p.height], [p.width, p.depth], [p.width, p.depth], [p.width, p.height], [p.width, p.height]];
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile); }
  };
  const push = (key, g) => { let a = batch.get(key); if (!a) batch.set(key, a = []); a.push(prep(g)); };
  // axis-aligned box, optionally collided
  const box = (x0, y0, z0, x1, y1, z1, key, collide = false, tag = 'wall') => {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    retile(g, B.m[key]?.userData.uv || 1);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    push(key, g);
    if (collide) P.addBox(x0, y0, z0, x1, y1, z1, tag);
  };
  const collideBox = (x0, y0, z0, x1, y1, z1, tag = 'prop') => P.addBox(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), tag);
  // rotated box (ry about centre)
  const rbox = (w, h, d, x, y, z, ry, key) => { const g = new THREE.BoxGeometry(w, h, d); retile(g, B.m[key]?.userData.uv || 1); if (ry) g.rotateY(ry); g.translate(x, y, z); push(key, g); };
  const cyl = (rt, rb, h, x, y, z, key, seg = 12) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); push(key, g); };
  const instance = (key, geoFn, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
    const k = key + '|' + mat;
    let e = inst.get(k); if (!e) inst.set(k, e = { geo: geoFn(), mat, list: [] });
    _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    e.list.push(_m.clone());
  };
  const extras = [];
  const plane = (tex, w, h, x, y, z, ry, opts = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? 0.7, side: THREE.DoubleSide, emissive: opts.emissive ?? 0x000000, emissiveMap: opts.emissive ? tex : null, emissiveIntensity: opts.ei ?? 0.5 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; extras.push(m); return m;
  };
  const sign = (lines, w, h, x, y, z, ry, o = {}) => plane(signTexture(lines, { w: 512, h: Math.round(512 * h / w), bg: o.bg || '#1b2330', fg: o.fg || '#e8dcc0', size: o.size || 60 }), w, h, x, y, z, ry);

  // ---------- partition helpers (walls with door openings) ----------
  // wall along X at centre zc, from xa to xb, doors [{at, w}]
  const wallX = (xa, xb, zc, y0, y1, key, doors = [], trim = 'bsiWalnut') => {
    const t = PT / 2, ds = doors.slice().sort((a, b) => a.at - b.at); let cur = xa;
    const seg = (a, b, ya, yb) => { if (b - a > 0.01) box(a, ya, zc - t, b, yb, zc + t, key, true); };
    for (const d of ds) {
      const a = d.at - d.w / 2, b = d.at + d.w / 2;
      seg(cur, a, y0, y1); seg(a, b, y0 + DH, y1);
      // frame + open leaf
      box(a - 0.07, y0, zc - t - 0.015, a, y0 + DH + 0.07, zc + t + 0.015, trim);
      box(b, y0, zc - t - 0.015, b + 0.07, y0 + DH + 0.07, zc + t + 0.015, trim);
      box(a - 0.07, y0 + DH, zc - t - 0.015, b + 0.07, y0 + DH + 0.07, zc + t + 0.015, trim);
      cur = b;
    }
    seg(cur, xb, y0, y1);
    // skirting both faces
    let c2 = xa; const skirt = (a, b) => { if (b - a > 0.01) { box(a, y0, zc - t - 0.02, b, y0 + 0.12, zc - t, trim); box(a, y0, zc + t, b, y0 + 0.12, zc + t + 0.02, trim); } };
    for (const d of ds) { skirt(c2, d.at - d.w / 2 - 0.07); c2 = d.at + d.w / 2 + 0.07; } skirt(c2, xb);
  };
  const wallZ = (za, zb, xc, y0, y1, key, doors = [], trim = 'bsiWalnut') => {
    const t = PT / 2, ds = doors.slice().sort((a, b) => a.at - b.at); let cur = za;
    const seg = (a, b, ya, yb) => { if (b - a > 0.01) box(xc - t, ya, a, xc + t, yb, b, key, true); };
    for (const d of ds) {
      const a = d.at - d.w / 2, b = d.at + d.w / 2;
      seg(cur, a, y0, y1); seg(a, b, y0 + DH, y1);
      box(xc - t - 0.015, y0, a - 0.07, xc + t + 0.015, y0 + DH + 0.07, a, trim);
      box(xc - t - 0.015, y0, b, xc + t + 0.015, y0 + DH + 0.07, b + 0.07, trim);
      box(xc - t - 0.015, y0 + DH, a - 0.07, xc + t + 0.015, y0 + DH + 0.07, b + 0.07, trim);
      cur = b;
    }
    seg(cur, zb, y0, y1);
    let c2 = za; const skirt = (a, b) => { if (b - a > 0.01) { box(xc - t - 0.02, y0, a, xc - t, y0 + 0.12, b, trim); box(xc + t, y0, a, xc + t + 0.02, y0 + 0.12, b, trim); } };
    for (const d of ds) { skirt(c2, d.at - d.w / 2 - 0.07); c2 = d.at + d.w / 2 + 0.07; } skirt(c2, zb);
  };

  // ---------- props ----------
  const chair = (x, y, z, ry, mat = 'bsiFabricDark') => {
    // office task chair: five-star base, gas lift, seat, back
    for (let i = 0; i < 5; i++) { const a = ry + i * Math.PI * 2 / 5; rbox(0.05, 0.04, 0.3, x + Math.sin(a) * 0.15, y + 0.05, z + Math.cos(a) * 0.15, a, 'bsiBlack'); }
    cyl(0.03, 0.035, 0.36, x, y + 0.24, z, 'bsiChrome', 8);
    instance('bsiSeat', () => new THREE.BoxGeometry(0.48, 0.09, 0.46), mat, x, y + 0.47, z, ry);
    const bx = x - Math.sin(ry) * 0.22, bz = z - Math.cos(ry) * 0.22;
    instance('bsiBack', () => new THREE.BoxGeometry(0.44, 0.5, 0.07), mat, bx, y + 0.76, bz, ry);
  };
  const deskTop = (x, y, z, ry, w = 1.5, d = 0.75, key = 'bsiOak') => {
    rbox(w, 0.04, d, x, y + 0.73, z, ry, key);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const sx of [-1, 1]) { const lx = x + c * sx * (w / 2 - 0.03), lz = z - s * sx * (w / 2 - 0.03); rbox(0.04, 0.71, d - 0.06, lx, y + 0.355, lz, ry, 'bsiSteel'); }
    rbox(w - 0.1, 0.4, 0.03, x - s * (d / 2 - 0.05), y + 0.48, z - c * (d / 2 - 0.05), ry, key);
    const hx = (Math.abs(c) * w + Math.abs(s) * d) / 2, hz = (Math.abs(s) * w + Math.abs(c) * d) / 2;
    collideBox(x - hx, y, z - hz, x + hx, y + 0.76, z + hz, 'desk');
  };
  const monitor = (x, y, z, ry, variant = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    rbox(0.56, 0.34, 0.03, x, y + 0.2 + 0.73 + 0.06, z, ry, 'bsiBlack');
    rbox(0.52, 0.3, 0.006, x + s * 0.018, y + 0.99, z + c * 0.018, ry, variant ? 'bsiScreenB' : 'bsiScreen');
    rbox(0.06, 0.16, 0.04, x - s * 0.03, y + 0.82, z - c * 0.03, ry, 'bsiBlack');
    rbox(0.24, 0.015, 0.16, x - s * 0.03, y + 0.735, z - c * 0.03, ry, 'bsiBlack');
  };
  const keyboard = (x, y, z, ry) => rbox(0.44, 0.02, 0.15, x, y + 0.76, z, ry, 'bsiBlack');
  const papers = (x, y, z, ry, key = 'bsiPaper') => rbox(0.21 + (Math.abs(Math.sin(x * 7)) * 0.08), 0.012, 0.29, x, y + 0.756, z, ry, key);
  const phone = (x, y, z, ry) => { rbox(0.2, 0.06, 0.17, x, y + 0.78, z, ry, 'bsiBlack'); rbox(0.05, 0.04, 0.19, x + Math.cos(ry) * 0.07, y + 0.83, z - Math.sin(ry) * 0.07, ry, 'bsiBlack'); };
  const cup = (x, y, z) => { cyl(0.04, 0.032, 0.095, x, y + 0.797, z, 'bsiCup', 10); };
  const workstation = (x, y, z, ry, seed, deskMat = 'bsiOak') => {
    const R = mulberry32(seed);
    const j = (R() - 0.5) * 0.08;
    deskTop(x, y, z, ry + j, 1.5, 0.75, deskMat);
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
    let [mx, mz] = at((R() - 0.5) * 0.2, -0.2); monitor(mx, y, mz, ry + j + (R() - 0.5) * 0.2, R() < 0.4 ? 1 : 0);
    if (R() < 0.45) { [mx, mz] = at(0.48, -0.18); monitor(mx, y, mz, ry + j - 0.25, 1); }
    [mx, mz] = at(0.02, 0.16); keyboard(mx, y, mz, ry + j);
    if (R() < 0.8) { [mx, mz] = at(-0.5 + R() * 0.1, 0.1); papers(mx, y, mz, ry + R() * 0.5, R() < 0.3 ? 'bsiPaperManila' : 'bsiPaper'); }
    if (R() < 0.6) { [mx, mz] = at(0.58, 0.12); phone(mx, y, mz, ry); }
    if (R() < 0.55) { [mx, mz] = at(-0.62, -0.15); cup(mx, y, mz); }
    // monitors and keyboards face +z local: the user sits there, looking toward -z
    const cd = 0.66 + R() * 0.12; [mx, mz] = at((R() - 0.5) * 0.3, cd);
    const cr = ry + Math.PI + (R() - 0.5) * 0.6;
    if (!(y === F && STAFF_DESKS.some(([sx, sz]) => Math.abs(sx - x) < 0.05 && Math.abs(sz - z) < 0.05))) chair(mx, y, mz, cr);
  };
  const luminaire = (x, y, z, along = 'x') => { if (along === 'x') box(x - 0.6, y - 0.04, z - 0.15, x + 0.6, y, z + 0.15, 'bsiPanel'); else box(x - 0.15, y - 0.04, z - 0.6, x + 0.15, y, z + 0.6, 'bsiPanel'); };
  const shelf = (x, y, z, ry, boxes = true) => {
    // steel archive shelving 1.0 wide, 0.45 deep, 2.2 high, facing +z local
    instance('bsiShelf', () => {
      const a = [];
      const b = (w, h, d, px, py, pz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(px, py, pz); a.push(g); };
      b(0.04, 2.2, 0.45, -0.48, 1.1, 0); b(0.04, 2.2, 0.45, 0.48, 1.1, 0); b(1.0, 0.03, 0.45, 0, 2.18, 0);
      for (let i = 0; i < 5; i++) b(0.94, 0.025, 0.43, 0, 0.12 + i * 0.5, 0);
      return mergeGeometries(a.map((g) => g.toNonIndexed()), false);
    }, 'bsiSteel', x, y, z, ry);
    if (boxes) instance('bsiArchiveBoxes', () => {
      const a = [], R = mulberry32(Math.round(x * 13 + z * 7));
      for (let s = 0; s < 4; s++) { let lx = -0.44; while (lx < 0.4) { const w = 0.12 + R() * 0.1; if (R() < 0.12) { lx += w; continue; } const g = new THREE.BoxGeometry(w - 0.01, 0.3 + R() * 0.08, 0.34); g.translate(lx + w / 2, 0.135 + s * 0.5 + 0.16, 0); a.push(g.toNonIndexed()); lx += w; } }
      return mergeGeometries(a, false);
    }, 'bsiPaperManila', x, y, z, ry);
    const c = Math.abs(Math.cos(ry)) > 0.5;
    if (c) collideBox(x - 0.52, y, z - 0.25, x + 0.52, y + 2.2, z + 0.25); else collideBox(x - 0.25, y, z - 0.52, x + 0.25, y + 2.2, z + 0.52);
  };

  // ---------- floors and ceilings ----------
  const floorPatch = (xa, za, xb, zb, y, key) => box(xa, y, za, xb, y + 0.012, zb, key);
  // ground
  floorPatch(X0, ZL, X1, Z1, F, 'bsiTerrazzo');
  floorPatch(CW + PT / 2, Z0, CE - PT / 2, ZL, F, 'bsiCarpetGrey');
  floorPatch(X0, ZN, CW - PT / 2, ZL, F, 'bsiCarpetBurg');          // briefing
  floorPatch(CE + PT / 2, ZN, X1, ZL, F, 'bsiCarpetBlue');          // analyst floor
  floorPatch(X0, Z0, CW - PT / 2, ZN, F, 'bsiOak');                 // director
  floorPatch(CE + PT / 2, Z0, X1, ZN, F, 'bsiCarpetGrey');          // vault
  // upper floor slab (with stairwell opening at the east wall) + finishes
  const SX0 = 467.9, SZ0 = -158.9, SZ1 = -153.3;   // stairwell hole
  const slab = (xa, za, xb, zb) => box(xa, CG, za, xb, U - 0.012, zb, 'bsiCeiling', true, 'floor');
  slab(X0, Z0, SX0, Z1);
  slab(SX0, Z0, X1, SZ0);
  slab(SX0, SZ1, X1, Z1);
  // slab edge fascia in stairwell
  box(SX0 - 0.02, CG - 0.02, SZ0, SX0, U, SZ1, 'bsiSteel');
  floorPatch(X0, Z0, SX0, Z1, U - 0.012, 'bsiCarpetBlue');
  floorPatch(CW + PT / 2, Z0, CE - PT / 2, Z1, U - 0.008, 'bsiCarpetGrey');
  floorPatch(X0, ZN, CW - PT / 2, ZL, U - 0.008, 'bsiCarpetGreen');
  // ground ceiling (underside of slab) is the slab; upper ceiling
  box(X0, CU, Z0, X1, CU + 0.06, Z1, 'bsiCeiling');

  // ---------- shell lining: painted inner faces, leaving window openings ----------
  // windows on north/south walls: centres x0+3 + 4k, half width 0.85..0.9, y 1.4..3.4 and 5.6..7.6
  const winX = []; for (let x = 430 + 3; x < 470 - 2; x += 4) winX.push(x);
  const liner = (side) => {
    // side 'n' (z0) or 's' (z1)
    const za = side === 'n' ? Z0 : Z1 - 0.03, zb = side === 'n' ? Z0 + 0.03 : Z1;
    const key = 'bsiWallWarm';
    for (const [ya, yb, wy0, wy1] of [[F, CG, 1.4, 3.4], [U, CU, 5.6, 7.6]]) {
      let cuts = winX.filter((x) => !(side === 's' && Math.abs(x - 450) < 2.8)).map((x) => [x - 0.92, x + 0.92]).sort((a, b) => a[0] - b[0]);
      // bands below and above windows
      const entrance = side === 's' && ya === F;
      if (entrance) {
        box(X0, ya, za, 448.9, wy0, zb, key); box(451.1, ya, za, X1, wy0, zb, key);
        cuts = [...cuts, [448.9, 451.1]].sort((p, q) => p[0] - q[0]);
      } else box(X0, ya, za, X1, wy0, zb, key);
      box(X0, wy1, za, X1, yb, zb, key);
      let cur = X0;
      for (const [a, b] of cuts) {
        if (a > cur) box(cur, wy0, za, a, wy1, zb, key);
        if (entrance && a === 448.9) box(a, 2.73, za, b, wy1, zb, key);
        else {
          // interior window dressing over the solid outer shell: glazing, frame, mullions and a partially lowered blind
          const n = side === 'n';
          const wb = (x0, y0, x1, y1, depth, k2, off = 0) => box(x0, y0, n ? Z0 + off : Z1 - off - depth, x1, y1, n ? Z0 + off + depth : Z1 - off, k2);
          wb(a, wy0, b, wy1, 0.008, 'bsiWindowGlass');
          wb(a, wy0, a + 0.07, wy1, 0.05, 'bsiWalnut'); wb(b - 0.07, wy0, b, wy1, 0.05, 'bsiWalnut');
          wb(a, wy1 - 0.07, b, wy1, 0.05, 'bsiWalnut');
          wb((a + b) / 2 - 0.025, wy0, (a + b) / 2 + 0.025, wy1, 0.035, 'bsiWalnut');
          wb(a, (wy0 + wy1) / 2 - 0.025, b, (wy0 + wy1) / 2 + 0.025, 0.035, 'bsiWalnut');
          if (side === 'n' && ya === F && a > CE) {
            // the records vault is closed off from daylight by full-height security blinds
            wb(a + 0.02, wy0, b - 0.02, wy1, 0.025, 'bsiWallSage', 0.06);
            for (let y = wy0 + 0.1; y < wy1; y += 0.12) wb(a + 0.02, y, b - 0.02, y + 0.012, 0.008, 'bsiCup', 0.085);
          } else if (!(side === 'n' && ya === F)) {
            wb(a + 0.02, wy1 - 0.32, b - 0.02, wy1 + 0.02, 0.025, 'bsiCup', 0.055);
          }
          wb(a - 0.04, wy0 - 0.04, b + 0.04, wy0, 0.07, 'bsiWalnut');
        }
        cur = b;
      }
      if (cur < X1) box(cur, wy0, za, X1, wy1, zb, key);
    }
    // slab edge band
    box(X0, CG, za, X1, U, zb, key);
  };
  liner('n'); liner('s');
  for (const [xa, xb] of [[X0, X0 + 0.03], [X1 - 0.03, X1]]) {
    box(xa, F, Z0, xb, CG, Z1, 'bsiWallWarm');
    box(xa, U, Z0, xb, CU, Z1, 'bsiWallWarm');
    box(xa, CG, Z0, xb, U, Z1, 'bsiWallWarm');
    const sk = xa === X0 ? [xb, xb + 0.02] : [xa - 0.02, xa];
    box(sk[0], F, Z0, sk[1], F + 0.12, Z1, 'bsiWalnut');
    box(sk[0], U, Z0, sk[1], U + 0.12, Z1, 'bsiWalnut');
  }

  // ---------- entrance ----------
  // opening narrowed to a 2.2 m double door, 2.5 m high; fill the old 4 m opening sides and head
  box(448, F, -142.4, 448.9, 3.6, -142.0, 'bsiWallWarm', true);
  box(451.1, F, -142.4, 452, 3.6, -142.0, 'bsiWallWarm', true);
  box(448.9, 2.65, -142.4, 451.1, 3.6, -142.0, 'bsiWallWarm', true);
  for (const [a, b] of [[448.82, 448.9], [451.1, 451.18]]) box(a, F, -142.42, b, 2.72, -141.98, 'bsiBrass');
  box(448.82, 2.65, -142.42, 451.18, 2.73, -141.98, 'bsiBrass');
  // glazed door leaves held open just inside the jambs
  for (const x of [448.96, 451.04]) {
    box(x - 0.03, F, -143.45, x + 0.03, 2.6, -143.37, 'bsiBrass');
    box(x - 0.03, F, -142.48, x + 0.03, 2.6, -142.4, 'bsiBrass');
    box(x - 0.03, F, -143.37, x + 0.03, F + 0.22, -142.48, 'bsiWalnut');
    box(x - 0.03, 2.5, -143.37, x + 0.03, 2.6, -142.48, 'bsiBrass');
    box(x - 0.03, F + 1.0, -143.37, x + 0.03, F + 1.05, -142.48, 'bsiBrass');
    box(x - 0.012, F + 0.22, -143.37, x + 0.012, 2.5, -142.48, 'bsiDoorGlass');
  }
  box(449.0, F + 0.012, -143.9, 451.0, F + 0.02, -142.5, 'bsiFabricDark');   // entrance mat
  box(448.9, F, -142.45, 451.1, F + 0.012, -141.9, 'bsiSteel');   // threshold mat strip

  // ---------- partitions, ground floor ----------
  const G0 = F, G1 = CG;
  wallX(X0, X1, ZL, G0, G1, 'bsiWallWarm', [{ at: 450.2, w: 2.2 }]);
  wallX(X0, CW, ZN, G0, G1, 'bsiWallWarm', [{ at: 447.0, w: 1.0 }]);     // director south door into briefing
  wallX(CE, X1, ZN, G0, G1, 'bsiWallSage', [{ at: 455.0, w: 1.1 }]);     // vault south door from analyst floor
  wallZ(Z0, ZN, CW, G0, G1, 'bsiWallWarm', [{ at: -164.0, w: 1.1 }]);    // director east door to corridor
  wallZ(ZN, ZL, CW, G0, G1, 'bsiWallWarm', [{ at: -155.5, w: 1.1 }]);    // briefing
  wallZ(Z0, ZN, CE, G0, G1, 'bsiWallSage', [{ at: -164.0, w: 1.1 }]);    // vault
  wallZ(ZN, ZL, CE, G0, G1, 'bsiWallBlue', [{ at: -155.5, w: 1.1 }]);    // analyst floor
  // ---------- partitions, upper floor ----------
  const U0 = U, U1 = CU;
  wallX(X0, X1, ZL, U0, U1, 'bsiWallWarm', [{ at: 450.2, w: 1.2 }]);
  wallX(X0, CW, ZN, U0, U1, 'bsiWallWarm', [{ at: 440.0, w: 1.1 }]);
  wallX(CE, X1, ZN, U0, U1, 'bsiWallSage', [{ at: 455.0, w: 1.1 }]);
  wallZ(Z0, ZN, CW, U0, U1, 'bsiWallWarm', [{ at: -164.0, w: 1.1 }]);
  wallZ(ZN, ZL, CW, U0, U1, 'bsiWallWarm', [{ at: -155.5, w: 1.1 }]);
  wallZ(Z0, ZN, CE, U0, U1, 'bsiWallSage', [{ at: -164.0, w: 1.1 }]);
  wallZ(ZN, ZL, CE, U0, U1, 'bsiWallBlue', [{ at: -155.5, w: 1.1 }]);
  // upper south strip (above lobby) is an analyst room too; its door is in wallX ZL

  // ---------- stair along east wall, climbing north ----------
  {
    const n = 21, rise = (U - F) / n, run = 0.27;
    const za = -152.9, xa = 468.25, xb = 469.58;
    for (let i = 0; i < n; i++) {
      const zb = za - run * i, zc = zb - run, top = F + rise * (i + 1);
      box(xa, F - 0.15, zc, xb, top, zb, 'bsiSteel', true, 'stair');
      box(xa, top - 0.025, zc, xb, top + 0.002, zc + 0.05, 'bsiBlack');
    }
    // landing at the top, north of the last step, level with upper floor
    const zTop = za - run * n;
    box(xa, U - 0.3, SZ0, xb, U - 0.012, zTop, 'bsiSteel', true, 'floor');
    // balustrade on the west side of the stair and around the stairwell on the upper floor
    for (let i = 0; i <= n; i += 2) { const z = za - run * i, top = F + rise * Math.min(i + 1, n); cyl(0.02, 0.02, 1.0, xa - 0.04, top + 0.5, z, 'bsiSteel', 6); }
    // handrail as sloped boxes
    for (let i = 0; i < n; i += 3) { const z = za - run * (i + 1.5), top = F + rise * (i + 2); const g = new THREE.BoxGeometry(0.05, 0.05, run * 3 + 0.05); g.rotateX(-Math.atan2(rise, run)); g.translate(xa - 0.04, top + 1.0, z); push('bsiSteel', g); }
    collideBox(xa - 0.1, F, zTop, xa, U + 1.0, za, 'rail');
    // upper floor guard rail around the opening
    box(SX0 - 0.06, U, SZ0, SX0, U + 1.05, SZ1, 'bsiSteel', true, 'rail');
    box(SX0 - 0.06, U, SZ1, X1, U + 1.05, SZ1 + 0.06, 'bsiSteel', true, 'rail');
  }

  // ---------- lobby ----------
  {
    // security / reception desk (registry) on the west: staff stands at (435, -149) behind it, visitors at the spot (435, -146.5)
    // working counter on the staff side, raised transaction ledge facing visitors
    box(432.6, F, -147.35, 437.4, F + 1.0, -147.1, 'bsiWalnut', true, 'desk');
    box(432.45, F + 1.0, -147.48, 437.55, F + 1.05, -147.0, 'bsiOak');
    box(432.6, F + 0.74, -148.05, 437.4, F + 0.78, -147.35, 'bsiOak', true, 'desk');
    for (const x of [432.6, 437.32]) box(x, F, -148.05, x + 0.08, F + 1.0, -147.35, 'bsiWalnut', true, 'desk');
    for (let i = 0; i < 6; i++) { const x = 433.0 + i * 0.8; box(x - 0.32, F + 0.12, -147.1, x + 0.32, F + 0.88, -147.08, 'bsiOak'); }
    papers(434.2, F + 0.03, -147.72, 0.2); papers(436.3, F + 0.30, -147.24, -0.3, 'bsiPaperManila'); phone(433.2, F + 0.03, -147.72, 0); cup(436.9, F + 0.03, -147.72);
    monitor(435.6, F + 0.03, -147.65, Math.PI, 1);
    chair(436.5, F, -149.2, 0.25, 'bsiLeather');
    sign(['RECEPTION  ·  REGISTRY', 'VISITORS SIGN IN'], 2.4, 0.5, 435.0, 2.35, -149.88, 0);
    // turnstiles across the lobby in front of the corridor doors, centre lane left open (>= 1.6 m)
    const tz = -148.6;
    for (const x of [447.6, 448.7, 451.7, 452.8]) {
      box(x - 0.12, F, tz - 0.75, x + 0.12, F + 0.98, tz + 0.75, 'bsiSteel', true, 'prop');
      box(x - 0.13, F + 0.98, tz - 0.76, x + 0.13, F + 1.0, tz + 0.76, 'bsiBlack');
      cyl(0.05, 0.05, 0.08, x, F + 0.86, tz, 'bsiChrome', 8);
    }
    for (const x of [448.15, 452.25]) for (const a of [0, 2.094, 4.189]) { const g = new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6); g.rotateZ(Math.PI / 2); g.rotateY(a); g.translate(x + Math.cos(a) * 0.25, F + 0.86, tz + Math.sin(a) * 0.25); push('bsiChrome', g); }
    // glass screen line tying the turnstiles to the lobby wall sides
    for (const [a, b] of [[CW + 0.1, 447.48], [452.92, CE - 0.1]]) box(a, F, tz - 0.03, b, F + 1.1, tz + 0.03, 'bsiGlass', true);
    // waiting benches on the east side, a little off-grid
    for (const [z, ry] of [[-145.2, -Math.PI / 2], [-147.3, -Math.PI / 2 + 0.04]]) { instance('bench', FURN.bench, 'leather', 468.0, F, z, ry); collideBox(467.65, F, z - 1.0, 468.35, F + 0.5, z + 1.0, 'bench'); }
    box(466.9, F, -146.35, 467.6, F + 0.42, -145.75, 'bsiOak', true, 'prop');   // side table
    papers(467.25, F - 0.33, -146.05, 0.3);
    // memorial wall on the east
    sign(['IN MEMORY OF THOSE WHO SERVED IN SILENCE', '\u2605 \u2605 \u2605 \u2605 \u2605 \u2605 \u2605'], 6.0, 1.6, X1 - 0.05, 2.1, -146.0, -Math.PI / 2, { bg: '#e9e4d8', fg: '#1b2330', size: 40 });
    // bureau seal on the west wall
    sign(['BUREAU OF STATE INTELLIGENCE', 'VERITAS ET VIGILANTIA'], 4.2, 0.9, X0 + 0.05, 2.3, -145.5, Math.PI / 2);
    // directory board by the corridor door
    sign(['GROUND FLOOR', 'OPERATIONS & ANALYSIS  \u2192', '\u2190  SECURE BRIEFING', 'DIRECTOR  ·  RECORDS VAULT  \u2191'], 1.3, 1.0, 453.6, 1.75, -149.88, 0, { bg: '#2a2f36', fg: '#e8dcc0', size: 40 });
    sign(['UPPER FLOOR  \u2191  STAIRS AT EAST END OF OPERATIONS'], 3.2, 0.32, 450.2, 2.75, -149.88, 0, { size: 44 });
    for (const [x, z] of [[436, -145.5], [444, -146.5], [456, -146.5], [464, -145.5], [450.2, -144.5]]) luminaire(x, CG, z, 'x');
    B.light(450.2, CG - 0.4, -146, 0xfff0d8, 16, 14, 'ia:hq');
    B.light(437, CG - 0.4, -146, 0xfff0d8, 10, 10, 'ia:hq');
    B.light(463, CG - 0.4, -146, 0xfff0d8, 10, 10, 'ia:hq');
  }

  // ---------- corridor (ground) ----------
  {
    for (const z of [-153, -158, -163.5]) luminaire(450.2, CG, z, 'z');
    B.light(450.2, CG - 0.4, -158, 0xfff0d8, 12, 11, 'ia:hq');
    sign(['SECURE BRIEFING'], 1.2, 0.22, CW + PT / 2 + 0.01, 2.35, -154.2, Math.PI / 2, { size: 60 });
    sign(['OPERATIONS  ·  ANALYSIS'], 1.6, 0.22, CE - PT / 2 - 0.01, 2.35, -154.2, -Math.PI / 2, { size: 52 });
    sign(['DIRECTOR'], 0.9, 0.2, CW + PT / 2 + 0.01, 2.35, -162.9, Math.PI / 2, { size: 60 });
    sign(['RECORDS VAULT  ·  AUTHORISED STAFF'], 1.8, 0.2, CE - PT / 2 - 0.01, 2.35, -162.9, -Math.PI / 2, { size: 44 });
    // notice board
    box(CE - PT / 2 - 0.04, 1.1, -160.2, CE - PT / 2, 2.0, -158.6, 'bsiOak');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const z = -160.1 + i * 0.5; box(CE - PT / 2 - 0.05, 1.18 + j * 0.4, z, CE - PT / 2 - 0.04, 1.5 + j * 0.4, z + 0.34, (i + j) % 3 ? 'bsiPaper' : 'bsiPaperManila'); }
  }

  // ---------- briefing room ----------
  {
    const cx = 439.2, cz = -155.5;
    // conference table (boat shape approximated by a long top) along x
    box(cx - 2.6, F + 0.7, cz - 0.75, cx + 2.6, F + 0.75, cz + 0.75, 'bsiWalnut', true, 'desk');
    box(cx - 2.0, F, cz - 0.35, cx - 1.6, F + 0.7, cz + 0.35, 'bsiWalnut');
    box(cx + 1.6, F, cz - 0.35, cx + 2.0, F + 0.7, cz + 0.35, 'bsiWalnut');
    const R = mulberry32(77);
    for (let i = 0; i < 5; i++) {
      const x = cx - 2.1 + i * 1.05 + (R() - 0.5) * 0.12;
      chair(x, F, cz - 1.2 - R() * 0.1, (R() - 0.5) * 0.3, 'bsiLeather');
      chair(x + (R() - 0.5) * 0.1, F, cz + 1.2 + R() * 0.1, Math.PI + (R() - 0.5) * 0.3, 'bsiLeather');
      papers(x, F, cz - 0.35, (R() - 0.5) * 0.4, R() < 0.3 ? 'bsiPaperManila' : 'bsiPaper');
      if (R() < 0.6) cup(x + 0.25, F, cz + 0.3);
    }
    chair(cx - 3.1, F, cz + 0.05, Math.PI / 2, 'bsiLeather'); chair(cx + 3.1, F, cz - 0.05, -Math.PI / 2 + 0.1, 'bsiLeather');
    phone(cx + 0.3, F, cz + 0.05, 0.1);
    // wall screen on the west wall
    box(X0 + 0.03, 1.0, cz - 2.0, X0 + 0.1, 2.75, cz + 2.0, 'bsiBlack');
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.6), new THREE.MeshStandardMaterial({ map: B.m.bsiScreen.map, emissive: 0xffffff, emissiveMap: B.m.bsiScreen.map, emissiveIntensity: 0.7 }));
    scr.position.set(X0 + 0.105, 1.88, cz); scr.rotation.y = Math.PI / 2; scr.userData.zone = 'out'; extras.push(scr);
    // credenza with coffee on the south wall
    box(433.0, F, -150.95, 435.4, F + 0.8, -150.35, 'bsiWalnut', true, 'prop');
    cyl(0.09, 0.08, 0.32, 433.6, F + 0.96, -150.65, 'bsiSteel', 10);
    for (const x of [434.3, 434.55, 434.8]) cup(x, F + 0.05, -150.6);
    sign(['SECURE BRIEFING ROOM', 'NO ELECTRONIC DEVICES'], 2.4, 0.5, 437.0, 2.5, -150.12, Math.PI, { bg: '#3a1f22', fg: '#e8dcc0', size: 46 });
    for (const [x, z] of [[436, -153.5], [442, -153.5], [436, -157.5], [442, -157.5]]) luminaire(x, CG, z, 'x');
    B.light(439, CG - 0.4, -155.5, 0xfff0d8, 14, 12, 'ia:hq');
  }

  // ---------- analyst / operations floor (ground) ----------
  {
    // operations chart on the north wall of the analyst floor (kept from the original), clear of the windows
    // rows of workstations, facing north, with varied placement
    const R = mulberry32(4242);
    let seed = 1;
    for (const z of [-153.3, -157.2]) for (const x of [455.2, 458.6, 462.0, 465.3]) {
      if (Math.abs(x - 459.5) < 0.2 && Math.abs(z + 153.3) < 0.2) { workstation(x, F, z - 0.55, 0, seed++); continue; }   // day officer stands at (459.5,-154.62): desk just north
      workstation(x + (R() - 0.5) * 0.2, F, z + (R() - 0.5) * 0.2, 0, seed++);
    }
    // senior analyst at (453.5, -151.62): a desk to the north of them
    workstation(453.6, F, -152.75, 0, 99);
    // operations desk near the ia:ops spot (456, -158.8): desk north of the spot
    box(454.9, F, -160.55, 457.1, F + 0.75, -159.75, 'bsiWalnut', true, 'desk');
    papers(455.6, F, -160.15, 0.1); phone(456.7, F, -160.2, 0); monitor(456.0, F, -160.3, 0, 1);
    // filing cabinets along the south wall, east end
    for (let i = 0; i < 4; i++) { const x = 462.5 + i * 0.95 + (i === 2 ? 0.08 : 0); box(x - 0.45, F, -150.95, x + 0.45, F + 1.32, -150.4, 'bsiSteel', true, 'prop'); for (let k = 0; k < 4; k++) box(x - 0.08, F + 0.2 + k * 0.3, -150.98, x + 0.08, F + 0.23 + k * 0.3, -150.95, 'bsiChrome'); }
    // printer / copier
    box(466.4, F, -150.95, 467.3, F + 1.05, -150.3, 'bsiSteel', true, 'prop');
    papers(466.85, F + 0.3, -150.6, 0);
    for (const [x, z] of [[456, -153], [461, -153], [465.5, -153], [456, -157.5], [461, -157.5], [465.5, -157.5]]) luminaire(x, CG, z, 'x');
    B.light(457, CG - 0.4, -155.5, 0xfff0d8, 14, 12, 'ia:hq');
    B.light(464.5, CG - 0.4, -155.5, 0xfff0d8, 12, 12, 'ia:hq');
  }

  // ---------- Director's office ----------
  {
    // desk at (437, -165.4); the Director stands at (437.85, -166.25) behind it, facing visitors at ia:director (437, -163.4)
    box(435.9, F, -165.85, 438.1, F + 0.76, -164.95, 'bsiWalnut', true, 'desk');
    box(435.85, F + 0.76, -165.9, 438.15, F + 0.79, -164.9, 'bsiWalnut');
    box(435.9, F, -165.85, 436.5, F + 0.7, -164.95, 'bsiWalnut');
    papers(436.6, F + 0.04, -165.4, 0.15); papers(437.5, F + 0.04, -165.35, -0.2, 'bsiPaperManila'); phone(437.85, F + 0.04, -165.55, 0); cup(436.2, F + 0.04, -165.2);
    monitor(437.1, F + 0.04, -165.65, Math.PI, 1);
    chair(437.0, F, -166.45, 0.08, 'bsiLeather');             // the Director's seat
    chair(436.05, F, -164.1, Math.PI + 0.15, 'bsiLeather'); chair(438.0, F, -164.1, Math.PI - 0.2, 'bsiLeather');   // visitors
    // flags behind the desk
    let flagTex = null; try { flagTex = flagTexture(null); } catch (e) { flagTex = null; }
    for (const x of [434.6, 439.4]) {
      cyl(0.025, 0.03, 2.7, x, F + 1.35, -167.2, 'bsiBrass', 8);
      cyl(0.16, 0.2, 0.05, x, F + 0.025, -167.2, 'bsiBrass', 12);
      if (flagTex) { const f = plane(flagTex, 0.9, 0.56, x + 0.47, F + 2.35, -167.2, 0); }
      else box(x + 0.02, F + 2.05, -167.21, x + 0.92, F + 2.62, -167.19, 'bsiRed');
    }
    // bookshelves on the west wall
    for (const z of [-166.3, -164.4]) {
      instance('shelf', FURN.shelf, 'walnut', X0 + 0.28, F, z, Math.PI / 2);
      instance('books', FURN.books, 'fabricRed', X0 + 0.28, F, z, Math.PI / 2);
      collideBox(X0, F, z - 0.95, X0 + 0.55, F + 2.45, z + 0.95);
    }
    // sofa and coffee table on the east side
    instance('sofa', FURN.sofa, 'leather', 444.6, F, -165.6, -Math.PI / 2);
    collideBox(444.1, F, -166.6, 445.1, F + 0.8, -164.6, 'bench');
    box(442.9, F, -166.0, 443.6, F + 0.42, -165.2, 'bsiWalnut', true, 'prop');
    cup(443.25, F - 0.33, -165.6);
    // rug
    box(434.8, F + 0.012, -166.9, 440.2, F + 0.02, -163.0, 'bsiCarpetBurg');
    for (const [x, z] of [[436, -163.5], [440, -163.5], [438, -166]]) luminaire(x, CG, z, 'x');
    B.light(437.5, CG - 0.4, -164.5, 0xffe6c0, 14, 11, 'ia:hq');
  }

  // ---------- records vault ----------
  {
    // steel surround and a heavy vault door standing open against the wall north of the doorway
    for (const [xa, xb] of [[CE + PT / 2, CE + PT / 2 + 0.2], [CE - PT / 2 - 0.12, CE - PT / 2]]) {
      box(xa, F, -164.67, xb, F + DH + 0.12, -164.55, 'bsiVaultDoor');
      box(xa, F, -163.45, xb, F + DH + 0.12, -163.33, 'bsiVaultDoor');
      box(xa, F + DH, -164.67, xb, F + DH + 0.12, -163.33, 'bsiVaultDoor');
    }
    box(CE + PT / 2 + 0.03, F + 0.02, -165.86, CE + PT / 2 + 0.18, F + DH, -164.68, 'bsiVaultDoor', true, 'prop');
    for (const y of [F + 0.35, F + 1.75]) box(CE + PT / 2, y, -164.75, CE + PT / 2 + 0.22, y + 0.16, -164.62, 'bsiSteel');
    {
      const w = new THREE.TorusGeometry(0.21, 0.028, 8, 20); w.rotateY(Math.PI / 2); w.translate(CE + PT / 2 + 0.23, F + 1.12, -165.02); push('bsiChrome', w);
      for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(0.03, 0.42, 0.03); g.rotateX(i * Math.PI / 3); g.translate(CE + PT / 2 + 0.23, F + 1.12, -165.02); push('bsiChrome', g); }
    }
    // archive shelving; aisles stay clear from the west door at z -164 and the south door at x 455
    for (const x of [457.6, 460.2, 462.8, 465.4]) for (const z of [-166.6, -165.4]) shelf(x, F, z, 0);
    for (const z of [-166.6, -165.4, -163.2, -162.1]) shelf(468.9, F, z, -Math.PI / 2);
    for (const x of [464.9, 466.1, 467.3]) shelf(x, F, -161.38, Math.PI);
    shelf(453.0, F, -167.25, 0); shelf(454.2, F, -167.25, 0);
    // reading table on the north side of the south wall, clear of both doors
    box(461.0, F + 0.72, -162.9, 463.0, F + 0.76, -162.0, 'bsiOak', true, 'desk');
    for (const [x, z] of [[461.2, -162.8], [462.8, -162.8], [461.2, -162.1], [462.8, -162.1]]) box(x - 0.03, F, z - 0.03, x + 0.03, F + 0.72, z + 0.03, 'bsiSteel');
    papers(461.8, F + 0.01, -162.45, 0.2, 'bsiPaperManila'); papers(462.4, F + 0.01, -162.4, -0.15);
    chair(462.0, F, -163.35, 0, 'bsiFabricDark');
    for (const [x, z] of [[456, -164], [461, -164], [466, -164]]) luminaire(x, CG, z, 'x');
    B.light(461, CG - 0.4, -164, 0xf4f0e0, 12, 11, 'ia:hq');
  }

  // ---------- upper analyst floor ----------
  {
    const R = mulberry32(9001); let seed = 500;
    // west rooms
    for (const [xa, xb, zs] of [[X0, CW, [-153.2, -157.0]], [X0, CW, [-144.6, -147.6]], [X0, CW, [-163.6, -166.0]]]) {
      for (const z of zs) for (let x = xa + 2.6; x < xb - 1.6; x += 3.3) workstation(x + (R() - 0.5) * 0.2, U, z + (R() - 0.5) * 0.2, R() < 0.5 ? 0 : Math.PI, seed++);
    }
    // east rooms (leave stairwell clear: x > 467.6, z -159..-153)
    for (const zs of [[-153.2, -157.0], [-144.6, -147.6], [-163.6, -166.0]]) {
      for (const z of zs) for (let x = CE + 2.6; x < 466.2; x += 3.3) {
        if (x > 466 && z > -159 && z < -153) continue;
        workstation(x + (R() - 0.5) * 0.2, U, z + (R() - 0.5) * 0.2, R() < 0.5 ? 0 : Math.PI, seed++);
      }
    }
    for (const z of [-146, -155.5, -164]) { luminaire(450.2, CU, z, 'z'); }
    for (const x of [436, 442, 458, 464]) for (const z of [-146, -155.5, -164.5]) luminaire(x, CU, z, 'x');
    B.light(439, CU - 0.4, -155.5, 0xfff0d8, 12, 12, 'ia:hq');
    B.light(459, CU - 0.4, -155.5, 0xfff0d8, 12, 12, 'ia:hq');
    B.light(450.2, CU - 0.4, -146, 0xfff0d8, 10, 10, 'ia:hq');
    sign(['UPPER FLOOR  ·  ANALYSIS'], 2.2, 0.3, 450.2, U + 2.6, Z1 - 0.05, Math.PI, { size: 48 });
  }

  // ---------- open interior door leaves and finishing details ----------
  {
    // leaves swing fully into the room and sit against the edge of the doorway, leaving the opening clear
    const leaf = (xc, at, y0, dir) => {
      const a = at - 0.55;
      const inner = xc + dir * (PT / 2 + 0.02), outer = inner + dir * 1.02;
      box(inner, y0 + 0.015, a - 0.0, outer, y0 + DH - 0.015, a + 0.045, 'bsiWalnut');
      box(outer - dir * 0.16, y0 + 1.0, a + 0.045, outer - dir * 0.08, y0 + 1.035, a + 0.10, 'bsiBrass');
      box(outer - dir * 0.16, y0 + 1.0, a - 0.055, outer - dir * 0.08, y0 + 1.035, a, 'bsiBrass');
      collideBox(inner, y0, a, outer, y0 + DH, a + 0.045);
    };
    for (const y0 of [F, U]) {
      leaf(CW, -164.0, y0, -1); leaf(CW, -155.5, y0, -1);
      leaf(CE, -155.5, y0, 1);
      if (y0 === U) leaf(CE, -164.0, y0, 1);
    }
    const plant = (x, y, z) => {
      cyl(0.24, 0.17, 0.45, x, y + 0.225, z, 'bsiPot', 12);
      cyl(0.025, 0.035, 0.8, x, y + 0.8, z, 'bsiWalnut', 6);
      for (let i = 0; i < 9; i++) {
        const ang = i * 2.399;
        const g = new THREE.SphereGeometry(1, 6, 4);
        g.scale(0.11, 0.36, 0.05);
        g.rotateZ(0.65); g.translate(0, 0, 0);
        g.rotateY(ang);
        g.translate(x - Math.cos(ang) * 0.2, y + 0.95 + (i % 3) * 0.12, z + Math.sin(ang) * 0.2);
        push('bsiLeaf', g);
      }
      collideBox(x - 0.22, y, z - 0.22, x + 0.22, y + 1.2, z + 0.22);
    };
    for (const [x, y, z] of [
      [431.1, F, -143.1], [447.6, F, -143.1], [452.8, F, -143.1], [469.0, F, -149.3], [441.0, F, -149.3],
      [431.1, F, -160.3], [431.1, F, -151.0], [447.5, F, -167.0], [431.1, F, -161.7],
      [452.8, F, -160.3], [467.4, F, -160.3], [450.2, F, -167.0],
      [453.0, U, -160.3], [431.1, U, -151.0]
    ]) plant(x, y, z);

    // briefing room: acoustic panels and a whiteboard on the north wall
    for (let i = 0; i < 8; i++) {
      const x = 434.0 + i * 1.45;
      if (x > 445.8) continue;
      box(x, F + 1.0, ZN + PT / 2, x + 1.2, F + 2.5, ZN + PT / 2 + 0.035, i % 2 ? 'bsiWallSage' : 'bsiFabricDark');
    }
    box(431.0, F + 0.95, ZN + PT / 2, 433.4, F + 2.3, ZN + PT / 2 + 0.05, 'bsiPaper');
    for (let i = 0; i < 4; i++) box(431.2, F + 1.25 + i * 0.22, ZN + PT / 2 + 0.05, 432.4 + (i % 2) * 0.6, F + 1.28 + i * 0.22, ZN + PT / 2 + 0.055, 'bsiBlack');
    // briefing room storage along the south wall
    for (const x of [440.2, 441.4, 442.6]) {
      box(x - 0.58, F, -150.85, x + 0.58, F + 0.9, -150.2, 'bsiOak', true, 'prop');
      box(x - 0.2, F + 0.6, -150.88, x + 0.2, F + 0.63, -150.85, 'bsiBrass');
    }
    // analyst floor: wall board for the day's assignments
    box(459.4, F + 1.0, ZN + PT / 2, 463.6, F + 2.4, ZN + PT / 2 + 0.05, 'bsiWalnut');
    box(459.5, F + 1.1, ZN + PT / 2 + 0.05, 463.5, F + 2.3, ZN + PT / 2 + 0.06, 'bsiPaper');
    for (let i = 0; i < 8; i++) {
      const x = 459.75 + (i % 4) * 0.93, y = F + 1.25 + Math.floor(i / 4) * 0.52;
      box(x, y, ZN + PT / 2 + 0.06, x + 0.36, y + 0.36, ZN + PT / 2 + 0.068, i % 3 === 0 ? 'bsiPaperManila' : i % 3 === 1 ? 'bsiWallBlue' : 'bsiRed');
    }
    // corridor: console table at the north end
    box(448.8, F, -167.5, 449.8, F + 0.85, -167.05, 'bsiWalnut', true, 'prop');
  }

  // ---------- merge ----------
  for (const [key, geos] of batch) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, B.m[key] || B.m.white);
    mesh.name = 'bsi:' + key; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.zone = 'out';
    group.add(mesh);
  }
  // furniture shapes can carry a second, wooden part (sofa base); draw that part too
  for (const [k, e] of [...inst]) {
    const f = FURN[k.split('|')[0]];
    if (f && f.wood) {
      const wm = f.woodMat || 'woodDark';
      inst.set(k + ':wood', { geo: f.wood(), mat: wm, list: e.list });
    }
  }
  for (const [k, e] of inst) {
    const im = new THREE.InstancedMesh(e.geo, B.m[e.mat] || B.m.white, e.list.length);
    e.list.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere(); im.computeBoundingBox(); im.name = 'bsi:' + k;
    // the distance culler measures the base geometry at the world origin, which would hide every instance
    im.userData.noCull = true; im.castShadow = false; im.receiveShadow = true; im.userData.zone = 'out';
    group.add(im);
  }
  for (const m of extras) group.add(m);

  // visibility probe (same pattern as the UN HQ): hidden while the camera is outside and far from the entrance
  const probeGeo = new THREE.BufferGeometry();
  probeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  const probe = new THREE.Mesh(probeGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  probe.name = 'bsi-visibility-probe'; probe.frustumCulled = false; probe.userData.zone = 'out';
  const apply = (pos) => {
    const inside = pos.x > 429 && pos.x < 471 && pos.z > -169 && pos.z < -141.5;
    const near = Math.hypot(pos.x - 450, pos.z + 142) < 30;
    group.visible = inside || near;
    return group.visible;
  };
    // Outdoor culling while the camera is inside the Bureau: the shell hides the city, but three.js still submits it.
    // Outdoor meshes whose bounds lie wholly outside the building are moved to layer 1 (the camera only sees layer 0)
    // and put back when the camera leaves. Meshes touching the building (its own shell, portico, forecourt) stay.
    const BX = [428.6, 471.4, -169.4, -135.2];
    let outdoor = null, characters = [], cullState = false, lastScan = 0;
    const culled = new Set();
    const outsidePoint = (x, z) => x < BX[0] || x > BX[1] || z < BX[2] || z > BX[3];
    const hide = (o) => { if (o.layers.mask === 1) { o.layers.set(1); culled.add(o); } };
    const restore = (o) => { if (culled.delete(o) && o.layers.mask === 2) o.layers.set(0); };
    const scan = (scene) => {
      outdoor = []; characters = [];
      scene.traverse((o) => {
        if (!(o.isMesh || o.isInstancedMesh || o.isPoints || o.isLine) || !o.geometry) return;
        let q = o, own = false; for (; q; q = q.parent) if (q === group) own = true;
        if (own || o === probe) return;
        if (o.userData?.zone === 'in') return;
        const nm = o.name || o.parent?.name || '';
        if (/^(sky|rain|mist|halo)$/i.test(nm) || o.frustumCulled === false) return;
        let p = o.parent, dyn = false; while (p && p !== scene) { if (p.userData?.dynamic) dyn = true; p = p.parent; }
        if (dyn) return;
        // characters move: judge them by their current world position, not by geometry near the origin
        if (o.isSkinnedMesh) { characters.push(o); return; }
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (!o.geometry.boundingBox) return;
        const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
        const outside = bb.max.x < BX[0] || bb.min.x > BX[1] || bb.max.z < BX[2] || bb.min.z > BX[3];
        if (outside) outdoor.push(o);
      });
      const staticSet = new Set(outdoor), charSet = new Set(characters);
      for (const o of culled) if (!staticSet.has(o) && !charSet.has(o)) restore(o);
    };
    const setCull = (scene, on) => {
      if (on) {
        const now = performance.now();
        if (!outdoor || now - lastScan > 4000) { scan(scene); lastScan = now; }
        for (const o of outdoor) hide(o);
        for (const o of characters) {
          const e = o.matrixWorld.elements;
          if (outsidePoint(e[12], e[14])) hide(o); else restore(o);
        }
      } else {
        for (const o of [...culled]) restore(o);
        culled.clear();
      }
      cullState = on;
    };
    probe.onBeforeRender = (renderer, scene, camera) => {
      if (!camera || !camera.isPerspectiveCamera) return;
      apply(camera.position);
      const p = camera.position;
      const inside = p.x > 430.2 && p.x < 469.8 && p.z > -167.8 && p.z < -142.2 && p.y < 8.6;
      if (inside) setCull(scene, true);
      else if (cullState || culled.size) setCull(scene, false);
    };
  B.extra.push(probe);
  B.extra.push(group);
  return { group, updateVisibility: apply };
}
