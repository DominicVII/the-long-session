// Furniture and fixture geometries (unit pieces for instancing) and painted canvas textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../util.js';

function bx(w, h, d, x = 0, y = 0, z = 0) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function cy(rt, rb, h, x = 0, y = 0, z = 0, seg = 12) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); return g; }
const merge = (a) => { const out = a.map(g => (g.index ? g.toNonIndexed() : g)); out.forEach(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); }); return mergeGeometries(out, false); };

// Furniture is joinery, not boxes: panels stand proud of their frames, legs are turned, seats are upholstered.
// A shape may carry a second part in another material (shape.wood, shape.woodMat): the builder places it with the first.
const rb = (w, h, d, x = 0, y = 0, z = 0, r = 0.03, seg = 2) => { const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); g.translate(x, y, z); return g; };
// a turned leg: square top block, a vase, a ring and a foot
const turned = (h, x, z, r = 0.035) => { const P = [[0, 0], [r * 0.75, 0], [r * 0.9, h * 0.06], [r * 0.55, h * 0.12], [r * 0.7, h * 0.3], [r * 1.05, h * 0.52], [r * 0.6, h * 0.7], [r * 0.95, h * 0.76], [r * 0.6, h * 0.8], [r, h * 0.82], [r, h]].map(([a, b]) => new THREE.Vector2(a, b)); const g = new THREE.LatheGeometry(P, 8); g.translate(x, 0, z); return g; };
const taper = (h, x, z, r0 = 0.02, r1 = 0.028, y = 0) => cy(r1, r0, h, x, y + h / 2, z, 6);
// a raised panel on a face: a frame line and a field standing a centimetre proud
const panelZ = (w, h, x, y, z, out = 0.012) => [bx(w, h, out, x, y, z + out / 2), bx(w - 0.07, h - 0.07, out, x, y, z + out * 1.5)];
const along = (g, ry) => { g.rotateY(ry); return g; };
const two = (main, wood, woodMat = 'woodDark') => { main.wood = wood; main.woodMat = woodMat; return main; };

// Member's desk: faces +Z (the member sits at -Z side, looking toward +Z). Width 1.1.
export const G = {
  desk: () => merge([rb(1.14, 0.045, 0.64, 0, 0.765, 0, 0.012, 1), bx(1.1, 0.03, 0.6, 0, 0.73, 0),                      // top with a moulded edge
    bx(1.06, 0.62, 0.03, 0, 0.4, 0.27), ...panelZ(0.46, 0.46, -0.27, 0.42, 0.285), ...panelZ(0.46, 0.46, 0.27, 0.42, 0.285),   // panelled front
    bx(0.04, 0.7, 0.56, -0.53, 0.38, 0), bx(0.04, 0.7, 0.56, 0.53, 0.38, 0), bx(0.012, 0.44, 0.4, -0.556, 0.42, 0), bx(0.012, 0.44, 0.4, 0.556, 0.42, 0),
    bx(1.12, 0.07, 0.6, 0, 0.035, 0),                                                                                       // plinth
    bx(0.9, 0.1, 0.46, 0, 0.66, -0.02), bx(0.3, 0.012, 0.012, 0, 0.66, -0.256)]),                                           // drawer and its pull
  chair: two(() => merge([rb(0.47, 0.1, 0.45, 0, 0.475, 0.01, 0.035), rb(0.4, 0.42, 0.07, 0, 0.83, -0.205, 0.03)]),
    () => merge([bx(0.5, 0.05, 0.47, 0, 0.415, 0), taper(0.4, -0.215, 0.2), taper(0.4, 0.215, 0.2), taper(0.4, -0.215, -0.2), taper(0.4, 0.215, -0.2),
      bx(0.045, 0.68, 0.045, -0.235, 0.76, -0.225), bx(0.045, 0.68, 0.045, 0.235, 0.76, -0.225), rb(0.54, 0.09, 0.05, 0, 1.09, -0.225, 0.02, 1), bx(0.43, 0.035, 0.03, 0, 0.6, -0.225),
      rb(0.05, 0.035, 0.4, -0.255, 0.68, -0.03, 0.012, 1), rb(0.05, 0.035, 0.4, 0.255, 0.68, -0.03, 0.012, 1), cy(0.016, 0.016, 0.24, -0.255, 0.55, 0.15, 6), cy(0.016, 0.016, 0.24, 0.255, 0.55, 0.15, 6)])),
  bench: () => { const a = [rb(2.0, 0.06, 0.5, 0, 0.45, 0, 0.02, 1), rb(2.0, 0.1, 0.05, 0, 0.97, -0.235, 0.02, 1), bx(2.0, 0.05, 0.04, 0, 0.56, -0.235), bx(1.9, 0.06, 0.4, 0, 0.36, 0)];
    for (let i = 0; i < 11; i++) a.push(cy(0.014, 0.014, 0.36, -0.85 + i * 0.17, 0.76, -0.235, 6));
    for (const x of [-0.95, 0.95]) a.push(rb(0.07, 0.62, 0.5, x, 0.33, 0, 0.02, 1), rb(0.07, 0.4, 0.07, x, 0.8, -0.225, 0.02, 1), rb(0.09, 0.05, 0.42, x, 0.66, 0.0, 0.02, 1));
    return merge(a); },
  table: () => merge([rb(1.02, 0.05, 1.02, 0, 0.745, 0, 0.012, 1), bx(0.9, 0.09, 0.9, 0, 0.675, 0), turned(0.72, -0.4, -0.4, 0.05), turned(0.72, 0.4, -0.4, 0.05), turned(0.72, -0.4, 0.4, 0.05), turned(0.72, 0.4, 0.4, 0.05), bx(0.78, 0.03, 0.03, 0, 0.14, 0), bx(0.03, 0.03, 0.78, 0, 0.14, 0)]),
  lectern: () => merge([bx(0.74, 0.1, 0.54, 0, 0.05, 0), bx(0.62, 0.88, 0.42, 0, 0.54, 0), ...panelZ(0.48, 0.66, 0, 0.54, 0.21), bx(0.7, 0.05, 0.5, 0, 1.0, 0), bx(0.66, 0.03, 0.46, 0, 0.115, 0),
    (() => { const g = bx(0.82, 0.05, 0.62, 0, 0, 0); g.rotateX(-0.22); g.translate(0, 1.11, -0.03); return g; })(), bx(0.82, 0.04, 0.03, 0, 1.075, 0.27)]),
  sofa: two(() => { const a = [rb(2.0, 0.5, 0.22, 0, 0.66, -0.33, 0.09), rb(0.22, 0.3, 0.86, -0.9, 0.4, 0, 0.08), rb(0.22, 0.3, 0.86, 0.9, 0.4, 0, 0.08), rb(1.6, 0.14, 0.7, 0, 0.2, 0.05, 0.04)];
      for (const x of [-0.9, 0.9]) { const c = cy(0.125, 0.125, 0.86, 0, 0, 0, 12); c.rotateX(Math.PI / 2); c.translate(x, 0.58, 0); a.push(c); }
      for (let i = 0; i < 3; i++) a.push(rb(0.52, 0.16, 0.66, -0.53 + i * 0.53, 0.37, 0.07, 0.06));
      for (let i = 0; i < 7; i++) for (let k = 0; k < 2; k++) { const b = new THREE.SphereGeometry(0.018, 6, 4); b.translate(-0.72 + i * 0.24, 0.6 + k * 0.2, -0.218); a.push(b); }   // buttons
      return merge(a); },
    () => merge([bx(1.96, 0.06, 0.8, 0, 0.1, 0), ...[-0.9, 0.9].flatMap((x) => [-0.34, 0.34].map((z) => cy(0.05, 0.035, 0.08, x, 0.04, z, 8)))])),
  armchair: two(() => { const a = [rb(0.85, 0.5, 0.2, 0, 0.66, -0.3, 0.09), rb(0.16, 0.3, 0.8, -0.35, 0.4, 0, 0.07), rb(0.16, 0.3, 0.8, 0.35, 0.4, 0, 0.07), rb(0.6, 0.14, 0.66, 0, 0.2, 0.05, 0.04), rb(0.54, 0.16, 0.62, 0, 0.37, 0.06, 0.06)];
      for (const x of [-0.35, 0.35]) { const c = cy(0.1, 0.1, 0.8, 0, 0, 0, 12); c.rotateX(Math.PI / 2); c.translate(x, 0.57, 0); a.push(c); }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const b = new THREE.SphereGeometry(0.018, 6, 4); b.translate(-0.2 + i * 0.2, 0.6 + k * 0.2, -0.19); a.push(b); }
      return merge(a); },
    () => merge([bx(0.82, 0.06, 0.74, 0, 0.1, 0), ...[-0.34, 0.34].flatMap((x) => [-0.3, 0.3].map((z) => cy(0.05, 0.035, 0.08, x, 0.04, z, 8)))])),
  // a bookcase: carcass, cornice, plinth and five shelves (the books sit on them)
  shelf: () => { const a = [bx(1.8, 2.3, 0.03, 0, 1.2, -0.185), bx(0.05, 2.3, 0.4, -0.875, 1.2, 0), bx(0.05, 2.3, 0.4, 0.875, 1.2, 0), bx(1.86, 0.1, 0.44, 0, 0.05, 0), rb(1.92, 0.09, 0.48, 0, 2.39, 0, 0.02, 1), bx(1.84, 0.05, 0.44, 0, 2.32, 0), bx(1.7, 0.05, 0.03, 0, 2.27, 0.19)];
    for (let i = 0; i < 5; i++) a.push(bx(1.7, 0.03, 0.36, 0, 0.065 + i * 0.46, 0));
    return merge(a); },
  books: () => { const r = rng(9), a = []; for (let s = 0; s < 5; s++) { let x = -0.85; while (x < 0.8) { const w = 0.03 + r() * 0.05, h = 0.25 + r() * 0.12; a.push(bx(w, h, 0.28, x + w / 2, 0.08 + s * 0.46 + h / 2, 0.05)); x += w + 0.004; } } return merge(a); },
  crate: () => bx(0.6, 0.6, 0.6, 0, 0.3, 0),
  bin: () => cy(0.22, 0.19, 0.7, 0, 0.35, 0, 14),
  cone: () => merge([cy(0.02, 0.17, 0.6, 0, 0.32, 0, 12), bx(0.38, 0.04, 0.38, 0, 0.02, 0)]),
  lampPost: () => merge([cy(0.06, 0.1, 4.2, 0, 2.1, 0, 10), cy(0.14, 0.18, 0.4, 0, 0.2, 0, 10), bx(0.6, 0.06, 0.06, 0, 4.0, 0)]),
  lampHead: () => merge([cy(0.16, 0.1, 0.42, -0.28, 3.75, 0, 8), cy(0.16, 0.1, 0.42, 0.28, 3.75, 0, 8)]),
  chandelierFrame: () => { const a = [cy(0.03, 0.03, 1.4, 0, 0.7, 0, 6), cy(0.09, 0.05, 0.22, 0, 0.16, 0, 10), new THREE.SphereGeometry(0.1, 10, 8).translate(0, 0.0, 0), cy(0.02, 0.12, 0.14, 0, 1.36, 0, 10)];
    const t = new THREE.TorusGeometry(0.75, 0.035, 6, 24); t.rotateX(Math.PI / 2); a.push(t); const t2 = new THREE.TorusGeometry(0.45, 0.03, 6, 20); t2.rotateX(Math.PI / 2); t2.translate(0, 0.35, 0); a.push(t2);
    for (let i = 0; i < 10; i++) { const ang = i / 10 * Math.PI * 2, arm = cy(0.014, 0.014, 0.76, 0, 0, 0, 5); arm.rotateZ(Math.PI / 2 - 0.2); arm.translate(0.37, 0.09, 0); arm.rotateY(ang); a.push(arm); const cup = cy(0.05, 0.02, 0.05, 0.75, 0.03, 0, 8); cup.rotateY(ang); a.push(cup); }
    for (let i = 0; i < 6; i++) { const ang = i / 6 * Math.PI * 2 + 0.3, arm = cy(0.012, 0.012, 0.46, 0, 0, 0, 5); arm.rotateZ(Math.PI / 2 - 0.5); arm.translate(0.22, 0.26, 0); arm.rotateY(ang); a.push(arm); }
    return merge(a); },
  chandelierBulbs: () => { const a = []; for (let i = 0; i < 10; i++) { const ang = i / 10 * Math.PI * 2; const s = new THREE.SphereGeometry(0.06, 8, 6); s.translate(Math.cos(ang) * 0.75, 0.08, Math.sin(ang) * 0.75); a.push(s); } for (let i = 0; i < 6; i++) { const ang = i / 6 * Math.PI * 2; const s = new THREE.SphereGeometry(0.05, 8, 6); s.translate(Math.cos(ang) * 0.45, 0.42, Math.sin(ang) * 0.45); a.push(s); } return merge(a); },
  sconce: () => merge([bx(0.08, 0.3, 0.08, 0, 0, 0.04), cy(0.07, 0.04, 0.16, 0, 0.2, 0.12, 8)]),
  frame: () => merge([rb(1.42, 0.14, 0.07, 0, 0.87, 0, 0.03, 1), rb(1.42, 0.14, 0.07, 0, -0.87, 0, 0.03, 1), rb(0.14, 1.88, 0.07, -0.64, 0, 0, 0.03, 1), rb(0.14, 1.88, 0.07, 0.64, 0, 0, 0.03, 1),
    bx(1.2, 0.03, 0.09, 0, 0.8, 0), bx(1.2, 0.03, 0.09, 0, -0.8, 0), bx(0.03, 1.6, 0.09, -0.57, 0, 0), bx(0.03, 1.6, 0.09, 0.57, 0, 0),
    ...[[-0.64, 0.87], [0.64, 0.87], [-0.64, -0.87], [0.64, -0.87]].map(([x, y]) => rb(0.2, 0.2, 0.09, x, y, 0, 0.04, 1)), rb(0.34, 0.1, 0.09, 0, 0.95, 0, 0.04, 1)]),
  canvas: () => { const g = new THREE.PlaneGeometry(1.14, 1.6); g.translate(0, 0, 0.01); return g; },
  pole: () => merge([cy(0.05, 0.08, 12, 0, 6, 0, 10), new THREE.SphereGeometry(0.13, 10, 8).translate(0, 12.1, 0)]),
  tree: () => { const t = cy(0.12, 0.2, 3.2, 0, 1.6, 0, 7); return t; },
  crown: () => { const a = []; const s = new THREE.IcosahedronGeometry(2.1, 1); s.translate(0, 4.1, 0); a.push(s); const s2 = new THREE.IcosahedronGeometry(1.6, 1); s2.translate(0.9, 5.2, 0.5); a.push(s2); const s3 = new THREE.IcosahedronGeometry(1.4, 1); s3.translate(-0.8, 5.0, -0.6); a.push(s3); return merge(a); },
  server: () => merge([bx(0.62, 2.1, 1.0, 0, 1.05, 0)]),
  serverLights: () => { const a = []; for (let i = 0; i < 18; i++) a.push(bx(0.04, 0.02, 0.01, -0.2 + (i % 3) * 0.2, 0.3 + Math.floor(i / 3) * 0.3, 0.505)); return merge(a); },
  carBody: null,
};

// Painted textures (canvas)
// The Consular Republic's standards, as the original draws them. The national standard: an ivory field, a crimson
// border and Jerusalem cross, and the First Consul's motto. The Nieuw Oranje VII banner: crimson, an ivory cross,
// the seat's name and the mottoes; it hangs beside the national flag in every room.
export const NO7_MOTTO_LA = 'NON SOLIS RADIOS, SED FULMINA IOVIS AFFERO.', NO7_CHRIST_LA = 'SALUS IN CHRISTO SOLO.';
function jerusalemCross(x, cx, cy, arm, col) {
  x.fillStyle = col; const t = arm * 0.22;
  x.fillRect(cx - t / 2, cy - arm, t, arm * 2); x.fillRect(cx - arm, cy - t / 2, arm * 2, t);
  const s = arm * 0.28, st = s * 0.34, off = arm * 0.52;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const sx = cx + dx * off, sy = cy + dy * off; x.fillRect(sx - st / 2, sy - s, st, s * 2); x.fillRect(sx - s, sy - st / 2, s * 2, st); }
}
const fitText = (x, t, W, size, min, weight, fam) => { let z = size; x.font = `${weight} ${z}px ${fam}`; while (z > min && x.measureText(t).width > W) { z--; x.font = `${weight} ${z}px ${fam}`; } };
const _flagCache = {};
export function no7StandardTexture() {
  if (_flagCache.std) return _flagCache.std;
  const W = 512, H = 320, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#f3e6c4'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#9B1B2E'; x.lineWidth = 14; x.strokeRect(10, 10, W - 20, H - 20);
  jerusalemCross(x, W * 0.5, H * 0.40, H * 0.22, '#9B1B2E');
  x.fillStyle = '#6a1220'; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, NO7_MOTTO_LA, W - 48, 20, 10, 700, 'Georgia, serif'); x.fillText(NO7_MOTTO_LA, W / 2, H * 0.82);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (_flagCache.std = t);
}
export function oranje7Texture(label = 'Nieuw Oranje VII') {
  if (_flagCache.no7) return _flagCache.no7;
  const W = 512, H = 320, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#9B1B2E'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#e8d5a3'; x.lineWidth = 16; x.strokeRect(13, 13, W - 26, H - 26);
  x.strokeStyle = 'rgba(243,230,196,.4)'; x.lineWidth = 3; x.strokeRect(29, 29, W - 58, H - 58);
  jerusalemCross(x, W * 0.5, H * 0.36, H * 0.16, '#f3e6c4');
  x.fillStyle = '#f3e6c4'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const L = String(label).toUpperCase(); fitText(x, L, W - 54, 30, 14, 700, 'Georgia, serif'); x.fillText(L, W / 2, H * 0.58);
  x.fillStyle = '#e8d5a3'; fitText(x, NO7_MOTTO_LA, W - 40, 14, 9, 600, 'Georgia, serif'); x.fillText(NO7_MOTTO_LA, W / 2, H * 0.72);
  x.fillStyle = '#f3e6c4'; fitText(x, NO7_CHRIST_LA, W - 48, 16, 10, 700, 'Georgia, serif'); x.fillText(NO7_CHRIST_LA, W / 2, H * 0.86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (_flagCache.no7 = t);
}
export const isConsular = (form) => /consul/i.test(String(form || ''));
export function flagTexture(flag, form) {
  if (isConsular(form)) return no7StandardTexture();
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const [a, b, d] = (flag?.colours || [0x4a2060, 0xc9a24a, 0xf0ead8]).map(hex);
  x.fillStyle = a; x.fillRect(0, 0, 256, 160);
  if ((flag?.layout || 'saltire') === 'saltire') {
    x.strokeStyle = b; x.lineWidth = 30; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 160); x.moveTo(256, 0); x.lineTo(0, 160); x.stroke();
    x.strokeStyle = d; x.lineWidth = 8; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 160); x.moveTo(256, 0); x.lineTo(0, 160); x.stroke();
  } else { x.fillStyle = b; x.fillRect(0, 60, 256, 40); }
  x.fillStyle = d; x.beginPath(); const cx = 128, cyy = 80, R = 26, r2 = 11;
  for (let i = 0; i < 10; i++) { const ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r2 : R; x.lineTo(cx + Math.cos(ang) * rr, cyy + Math.sin(ang) * rr); }
  x.closePath(); x.fill(); x.strokeStyle = a; x.lineWidth = 2; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function partyFlagTexture(color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 128, 80); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 34, 128, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A dark, varnished portrait: a suggested sitter in a suit against a brown ground.
export function portraitTexture(seed) {
  const r = rng(seed); const c = document.createElement('canvas'); c.width = 128; c.height = 180; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 70, 10, 64, 90, 120); g.addColorStop(0, `hsl(${25 + r() * 20},35%,${22 + r() * 8}%)`); g.addColorStop(1, '#120d09');
  x.fillStyle = g; x.fillRect(0, 0, 128, 180);
  x.fillStyle = `hsl(${210 + r() * 30},15%,${8 + r() * 8}%)`; x.beginPath(); x.ellipse(64, 175, 56, 70, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#d9cdb8'; x.beginPath(); x.moveTo(54, 112); x.lineTo(64, 140); x.lineTo(74, 112); x.fill();
  const skin = `hsl(${20 + r() * 15},${30 + r() * 20}%,${35 + r() * 30}%)`;
  x.fillStyle = skin; x.beginPath(); x.ellipse(64, 78, 21, 27, 0, 0, Math.PI * 2); x.fill(); x.fillRect(57, 95, 14, 18);
  x.fillStyle = `hsl(${20 + r() * 20},25%,${8 + r() * 30}%)`; x.beginPath(); x.ellipse(64, 62, 23, 15, 0, Math.PI, 0); x.fill();
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 128, 180);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function signTexture(lines, { w = 512, h = 128, bg = '#1c140d', fg = '#e8cf96', font = 'Georgia, serif', size = 54 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const L = (Array.isArray(lines) ? lines : [lines]).map((l) => String(l ?? '')).filter((l) => l.length > 0);
  if (L.length) {
    const weights = L.map((_, i) => (i === 0 ? 1 : 0.56));
    const totalWeight = weights.reduce((a, b) => a + b, 0) + (L.length - 1) * 0.24;
    const baseSize = Math.max(10, Math.min(size, Math.floor((h * 0.84) / totalWeight)));
    const maxW = w * 0.92;
    const sizes = L.map((l, i) => {
      let s = Math.max(10, Math.round(baseSize * weights[i]));
      x.font = `${s}px ${font}`;
      const mw = x.measureText(l).width;
      if (mw > maxW && mw > 0) s = Math.max(10, Math.floor(s * (maxW / mw)));
      return s;
    });
    const gap = Math.max(2, Math.round(baseSize * 0.22));
    const totalH = sizes.reduce((a, b) => a + b, 0) + Math.max(0, L.length - 1) * gap;
    let y = (h - totalH) / 2;
    L.forEach((l, i) => {
      const s = sizes[i];
      x.font = `${s}px ${font}`;
      x.fillText(l, w / 2, y + s / 2, maxW);
      y += s + gap;
    });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ------------------------------------------------------------------ the dome mural
// Painted as seen from the floor looking up: Christ enthroned at the crown of the dome in a mandorla of light,
// Saint Michael with the sword over the dragon, a ring of angels, and the creed on a band of gold.
export function muralTexture(size = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), R = size / 2, r = rng(1813);
  x.translate(R, R);
  // the heavens: deep blue at the rim rising to gold light at the crown
  let g = x.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.22, '#f0cf7a'); g.addColorStop(0.42, '#7fa6cf'); g.addColorStop(0.75, '#35588f'); g.addColorStop(1, '#1b2c55');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.fill();
  // rays
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; x.save(); x.rotate(a); const gr = x.createLinearGradient(0, R * 0.25, 0, R * 0.95); gr.addColorStop(0, 'rgba(255,236,170,.5)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(-R * 0.004, R * 0.25); x.lineTo(R * 0.004, R * 0.25); x.lineTo(R * (i % 2 ? 0.02 : 0.035), R * 0.95); x.lineTo(-R * (i % 2 ? 0.02 : 0.035), R * 0.95); x.fill(); x.restore(); }
  // clouds
  const cloud = (cx, cy, s, col) => { x.fillStyle = col; for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(cx + (i - 3) * s * 0.42, cy + Math.sin(i * 1.7) * s * 0.14, s * 0.42, s * 0.26, 0, 0, Math.PI * 2); x.fill(); } };
  for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = R * (0.5 + r() * 0.42); x.save(); x.rotate(a); cloud(0, d, R * (0.03 + r() * 0.035), `rgba(255,${238 + Math.floor(r() * 14)},${215 + Math.floor(r() * 30)},${0.35 + r() * 0.35})`); x.restore(); }
  const halo = (cx, cy, rad, cross) => { const h = x.createRadialGradient(cx, cy, rad * 0.3, cx, cy, rad); h.addColorStop(0, '#fff6cf'); h.addColorStop(0.8, '#f1c552'); h.addColorStop(1, '#b8862a'); x.fillStyle = h; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#8a5f16'; x.lineWidth = rad * 0.06; x.stroke();
    if (cross) { x.strokeStyle = '#a2361f'; x.lineWidth = rad * 0.16; x.beginPath(); x.moveTo(cx - rad * 0.92, cy); x.lineTo(cx + rad * 0.92, cy); x.moveTo(cx, cy - rad * 0.92); x.lineTo(cx, cy + rad * 0.1); x.stroke(); } };
  const face = (cx, cy, s, beard) => { x.fillStyle = '#e2b58c'; x.beginPath(); x.ellipse(cx, cy, s * 0.62, s * 0.8, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4a2f1c'; x.beginPath(); x.ellipse(cx, cy - s * 0.42, s * 0.7, s * 0.52, 0, Math.PI, 0); x.fill(); x.fillRect(cx - s * 0.7, cy - s * 0.45, s * 0.2, s * 1.3); x.fillRect(cx + s * 0.5, cy - s * 0.45, s * 0.2, s * 1.3);
    if (beard) { x.beginPath(); x.ellipse(cx, cy + s * 0.55, s * 0.42, s * 0.42, 0, 0, Math.PI); x.fill(); }
    x.fillStyle = '#2a1a10'; x.fillRect(cx - s * 0.3, cy - s * 0.08, s * 0.16, s * 0.07); x.fillRect(cx + s * 0.14, cy - s * 0.08, s * 0.16, s * 0.07); x.fillRect(cx - s * 0.03, cy, s * 0.06, s * 0.3); x.fillRect(cx - s * 0.14, cy + s * (beard ? 0.42 : 0.46), s * 0.28, s * 0.05); };
  const wing = (cx, cy, s, dir, col = '#f4ecd8') => { x.save(); x.translate(cx, cy); x.scale(dir, 1); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? col : '#d9cba8'; x.beginPath(); x.ellipse(s * (0.25 + i * 0.1), -s * (0.15 + i * 0.1) + i * i * s * 0.02, s * 0.5, s * 0.13, -0.5 - i * 0.07, 0, Math.PI * 2); x.fill(); } x.restore(); };
  // an angel with a trumpet, feet to the rim, head to the crown
  const angel = (s, robe) => { wing(0, -s * 0.2, s, 1); wing(0, -s * 0.2, s, -1);
    x.fillStyle = robe; x.beginPath(); x.moveTo(-s * 0.3, -s * 0.5); x.lineTo(s * 0.3, -s * 0.5); x.lineTo(s * 0.62, s * 1.1); x.lineTo(-s * 0.62, s * 1.1); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = s * 0.03; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * s * 0.1, -s * 0.3); x.lineTo(i * s * 0.22, s * 1.05); x.stroke(); }
    halo(0, -s * 0.85, s * 0.34); face(0, -s * 0.82, s * 0.26, false);
    x.strokeStyle = '#d6a93a'; x.lineWidth = s * 0.07; x.beginPath(); x.moveTo(s * 0.12, -s * 0.72); x.lineTo(s * 0.95, -s * 1.25); x.stroke(); x.fillStyle = '#d6a93a'; x.beginPath(); x.arc(s * 0.98, -s * 1.27, s * 0.11, 0, Math.PI * 2); x.fill(); };
  const robes = ['#a23a2b', '#2f5d8a', '#6d8a3c', '#8a5a9c', '#c98a2b', '#2f7a78'];
  for (let i = 0; i < 10; i++) { if (i === 0) continue; const a = i / 10 * Math.PI * 2; x.save(); x.rotate(a); x.translate(0, R * 0.66); angel(R * 0.085, robes[i % robes.length]); x.restore(); }
  // Saint Michael: armour, great wings, the sword raised, the dragon underfoot
  x.save(); x.translate(0, R * 0.62); { const s = R * 0.15;
    x.fillStyle = '#243018'; x.beginPath(); x.ellipse(0, s * 1.5, s * 1.5, s * 0.34, 0, 0, Math.PI * 2); x.fill();            // the dragon, cast down
    x.beginPath(); x.moveTo(s * 1.2, s * 1.5); x.quadraticCurveTo(s * 2.1, s * 1.1, s * 1.9, s * 0.6); x.lineWidth = s * 0.16; x.strokeStyle = '#243018'; x.stroke();
    x.fillStyle = '#3d4a22'; x.beginPath(); x.ellipse(-s * 1.45, s * 1.42, s * 0.36, s * 0.24, -0.3, 0, Math.PI * 2); x.fill(); x.fillStyle = '#c6402a'; x.beginPath(); x.arc(-s * 1.55, s * 1.36, s * 0.05, 0, Math.PI * 2); x.fill();
    for (let i = 0; i < 6; i++) { x.fillStyle = '#3d4a22'; x.beginPath(); x.moveTo(-s * 0.9 + i * s * 0.36, s * 1.2); x.lineTo(-s * 0.75 + i * s * 0.36, s * 0.98); x.lineTo(-s * 0.6 + i * s * 0.36, s * 1.2); x.fill(); }
    wing(0, -s * 0.25, s * 1.5, 1, '#fbf6e6'); wing(0, -s * 0.25, s * 1.5, -1, '#fbf6e6');
    x.fillStyle = '#9c2a22'; x.beginPath(); x.moveTo(-s * 0.5, -s * 0.5); x.quadraticCurveTo(-s * 1.2, s * 0.6, -s * 0.8, s * 1.25); x.lineTo(s * 0.2, s * 1.2); x.lineTo(s * 0.3, -s * 0.5); x.fill();   // cloak
    let a2 = x.createLinearGradient(-s * 0.4, 0, s * 0.4, 0); a2.addColorStop(0, '#8d97a6'); a2.addColorStop(0.5, '#e9eef5'); a2.addColorStop(1, '#7c8696'); x.fillStyle = a2;
    x.beginPath(); x.moveTo(-s * 0.36, -s * 0.55); x.lineTo(s * 0.36, -s * 0.55); x.lineTo(s * 0.3, s * 0.28); x.lineTo(-s * 0.3, s * 0.28); x.closePath(); x.fill();                                    // breastplate
    x.fillStyle = '#c9a23c'; for (let i = 0; i < 6; i++) x.fillRect(-s * 0.3 + i * s * 0.1, s * 0.28, s * 0.09, s * 0.3);                                                                              // pteruges
    x.fillStyle = a2; x.fillRect(-s * 0.26, s * 0.58, s * 0.2, s * 0.72); x.fillRect(s * 0.06, s * 0.58, s * 0.2, s * 0.72);                                                                           // greaves, feet on the beast
    x.strokeStyle = '#e2b58c'; x.lineWidth = s * 0.14; x.lineCap = 'round'; x.beginPath(); x.moveTo(s * 0.34, -s * 0.42); x.lineTo(s * 0.72, -s * 0.95); x.stroke();                                    // sword arm
    x.strokeStyle = '#f4f7fb'; x.lineWidth = s * 0.07; x.beginPath(); x.moveTo(s * 0.72, -s * 0.95); x.lineTo(s * 0.9, -s * 2.0); x.stroke(); x.strokeStyle = '#c9a23c'; x.lineWidth = s * 0.07; x.beginPath(); x.moveTo(s * 0.55, -s * 1.0); x.lineTo(s * 0.9, -s * 0.93); x.stroke();
    x.strokeStyle = '#e2b58c'; x.lineWidth = s * 0.14; x.beginPath(); x.moveTo(-s * 0.34, -s * 0.42); x.lineTo(-s * 0.62, s * 0.05); x.stroke();
    x.fillStyle = '#b8332a'; x.beginPath(); x.ellipse(-s * 0.7, s * 0.2, s * 0.3, s * 0.4, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#e8cf7a'; x.lineWidth = s * 0.04; x.stroke(); x.fillStyle = '#f4ecd8'; x.fillRect(-s * 0.73, -s * 0.02, s * 0.06, s * 0.44); x.fillRect(-s * 0.86, s * 0.14, s * 0.32, s * 0.06);   // shield with a cross
    halo(0, -s * 0.9, s * 0.4); face(0, -s * 0.87, s * 0.3, false);
    x.fillStyle = '#c9a23c'; x.beginPath(); x.ellipse(0, -s * 1.1, s * 0.3, s * 0.12, 0, Math.PI, 0); x.fill(); }
  x.restore();
  // the gold band with the creed
  x.lineWidth = R * 0.075; x.strokeStyle = '#c99a2e'; x.beginPath(); x.arc(0, 0, R * 0.345, 0, Math.PI * 2); x.stroke();
  x.lineWidth = R * 0.006; x.strokeStyle = '#7a5514'; for (const k of [0.308, 0.382]) { x.beginPath(); x.arc(0, 0, R * k, 0, Math.PI * 2); x.stroke(); }
  { const text = 'CHRISTUS  REX  \u2726  DEUS  ALTISSIMUS  \u2726  SUB  DEO  \u2726  '; x.fillStyle = '#3a2408'; x.font = `700 ${Math.round(R * 0.05)}px Georgia, 'Times New Roman', serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) { x.save(); x.rotate(i / text.length * Math.PI * 2 + Math.PI); x.translate(0, -R * 0.345); x.fillText(text[i], 0, 0); x.restore(); } }
  // Christ enthroned, at the crown
  { const s = R * 0.105;
    g = x.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 2.7); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.7, '#f7d977'); g.addColorStop(1, '#d9a53a'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, s * 1.9, s * 2.7, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#b3832a'; x.lineWidth = s * 0.07; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = s * 0.03; x.beginPath(); x.ellipse(0, 0, s * 1.72, s * 2.5, 0, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#8a6a2e'; x.fillRect(-s * 1.05, s * 0.2, s * 2.1, s * 1.5); x.fillStyle = '#c99a2e'; x.fillRect(-s * 1.15, s * 0.1, s * 2.3, s * 0.16); x.fillRect(-s * 1.05, -s * 0.9, s * 0.2, s * 1.1); x.fillRect(s * 0.85, -s * 0.9, s * 0.2, s * 1.1);   // throne
    x.fillStyle = '#9e2f2a'; x.beginPath(); x.moveTo(-s * 0.55, -s * 0.75); x.lineTo(s * 0.55, -s * 0.75); x.lineTo(s * 0.95, s * 1.95); x.lineTo(-s * 0.95, s * 1.95); x.closePath(); x.fill();                                      // tunic
    x.fillStyle = '#28508f'; x.beginPath(); x.moveTo(s * 0.55, -s * 0.75); x.quadraticCurveTo(s * 1.2, s * 0.3, s * 0.95, s * 1.95); x.lineTo(-s * 0.2, s * 1.95); x.quadraticCurveTo(s * 0.5, s * 0.6, -s * 0.1, -s * 0.75); x.fill();        // mantle
    x.strokeStyle = 'rgba(255,225,150,.6)'; x.lineWidth = s * 0.035; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(s * (0.1 + i * 0.1), -s * 0.5); x.quadraticCurveTo(s * (0.7 + i * 0.05), s * 0.6, s * (0.1 + i * 0.16), s * 1.9); x.stroke(); }
    x.strokeStyle = '#e2b58c'; x.lineWidth = s * 0.17; x.lineCap = 'round'; x.beginPath(); x.moveTo(-s * 0.5, -s * 0.45); x.lineTo(-s * 0.95, -s * 0.95); x.stroke();                                                         // the hand raised in blessing
    x.lineWidth = s * 0.06; x.beginPath(); x.moveTo(-s * 0.95, -s * 0.95); x.lineTo(-s * 0.99, -s * 1.3); x.moveTo(-s * 0.9, -s * 0.97); x.lineTo(-s * 0.88, -s * 1.32); x.stroke();
    x.fillStyle = '#7a2a1c'; x.fillRect(s * 0.2, s * 0.05, s * 0.62, s * 0.8); x.fillStyle = '#f4ecd8'; x.fillRect(s * 0.26, s * 0.1, s * 0.5, s * 0.7); x.fillStyle = '#c99a2e'; x.fillRect(s * 0.48, s * 0.2, s * 0.06, s * 0.5); x.fillRect(s * 0.34, s * 0.36, s * 0.34, s * 0.06);   // the book
    halo(0, -s * 1.2, s * 0.62, true); face(0, -s * 1.15, s * 0.4, true);
    x.fillStyle = '#e2b58c'; x.fillRect(-s * 0.4, s * 1.85, s * 0.3, s * 0.16); x.fillRect(s * 0.1, s * 1.85, s * 0.3, s * 0.16); }
  // stars, and a rim of gold
  for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2, d = R * (0.4 + r() * 0.55); x.fillStyle = `rgba(255,240,190,${0.4 + r() * 0.5})`; x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.0025 * (1 + r() * 2), 0, Math.PI * 2); x.fill(); }
  x.lineWidth = R * 0.05; x.strokeStyle = '#b8862a'; x.beginPath(); x.arc(0, 0, R * 0.972, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#f1d37a'; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * R * 0.972, Math.sin(a) * R * 0.972, R * 0.009, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
