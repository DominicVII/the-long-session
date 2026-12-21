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
export function flagTexture(flag) {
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
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((l, i) => { x.font = `${i === 0 ? size : Math.round(size * 0.5)}px ${font}`; x.fillText(l, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * 0.9); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
