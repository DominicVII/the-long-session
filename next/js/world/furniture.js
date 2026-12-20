// Furniture and fixture geometries (unit pieces for instancing) and painted canvas textures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../util.js';

function bx(w, h, d, x = 0, y = 0, z = 0) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function cy(rt, rb, h, x = 0, y = 0, z = 0, seg = 12) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); return g; }
const merge = (a) => { const out = a.map(g => (g.index ? g.toNonIndexed() : g)); out.forEach(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); }); return mergeGeometries(out, false); };

// Member's desk: faces +Z (the member sits at -Z side, looking toward +Z). Width 1.1.
export const G = {
  desk: () => merge([bx(1.1, 0.05, 0.6, 0, 0.76, 0), bx(1.1, 0.7, 0.04, 0, 0.38, 0.28), bx(0.04, 0.74, 0.56, -0.53, 0.37, 0), bx(0.04, 0.74, 0.56, 0.53, 0.37, 0), bx(0.9, 0.1, 0.5, 0, 0.66, 0.02)]),
  chair: () => merge([bx(0.5, 0.09, 0.48, 0, 0.46, 0), bx(0.5, 0.55, 0.08, 0, 0.78, -0.22), cy(0.03, 0.03, 0.42, 0, 0.21, 0), bx(0.5, 0.04, 0.5, 0, 0.02, 0), bx(0.06, 0.22, 0.4, -0.25, 0.6, 0), bx(0.06, 0.22, 0.4, 0.25, 0.6, 0)]),
  bench: () => merge([bx(2.0, 0.08, 0.5, 0, 0.45, 0), bx(2.0, 0.5, 0.06, 0, 0.75, -0.24), bx(0.08, 0.45, 0.45, -0.9, 0.22, 0), bx(0.08, 0.45, 0.45, 0.9, 0.22, 0)]),
  table: () => merge([bx(1, 0.06, 1, 0, 0.74, 0), bx(0.9, 0.7, 0.9, 0, 0.36, 0)]),
  lectern: () => merge([bx(0.7, 1.05, 0.5, 0, 0.52, 0), bx(0.8, 0.06, 0.6, 0, 1.12, -0.04)]),
  sofa: () => merge([bx(2.0, 0.42, 0.85, 0, 0.21, 0), bx(2.0, 0.5, 0.2, 0, 0.62, -0.33), bx(0.2, 0.3, 0.85, -0.9, 0.55, 0), bx(0.2, 0.3, 0.85, 0.9, 0.55, 0)]),
  armchair: () => merge([bx(0.85, 0.42, 0.8, 0, 0.21, 0), bx(0.85, 0.5, 0.2, 0, 0.62, -0.3), bx(0.16, 0.3, 0.8, -0.35, 0.55, 0), bx(0.16, 0.3, 0.8, 0.35, 0.55, 0)]),
  shelf: () => merge([bx(1.8, 2.4, 0.4, 0, 1.2, 0)]),
  books: () => { const r = rng(9), a = []; for (let s = 0; s < 5; s++) { let x = -0.85; while (x < 0.8) { const w = 0.03 + r() * 0.05, h = 0.25 + r() * 0.12; a.push(bx(w, h, 0.28, x + w / 2, 0.08 + s * 0.46 + h / 2, 0.05)); x += w + 0.004; } } return merge(a); },
  crate: () => bx(0.6, 0.6, 0.6, 0, 0.3, 0),
  bin: () => cy(0.22, 0.19, 0.7, 0, 0.35, 0, 14),
  cone: () => merge([cy(0.02, 0.17, 0.6, 0, 0.32, 0, 12), bx(0.38, 0.04, 0.38, 0, 0.02, 0)]),
  lampPost: () => merge([cy(0.06, 0.1, 4.2, 0, 2.1, 0, 10), cy(0.14, 0.18, 0.4, 0, 0.2, 0, 10), bx(0.6, 0.06, 0.06, 0, 4.0, 0)]),
  lampHead: () => merge([cy(0.16, 0.1, 0.42, -0.28, 3.75, 0, 8), cy(0.16, 0.1, 0.42, 0.28, 3.75, 0, 8)]),
  chandelierFrame: () => { const a = [cy(0.03, 0.03, 1.4, 0, 0.7, 0, 6)]; const t = new THREE.TorusGeometry(0.75, 0.035, 6, 24); t.rotateX(Math.PI / 2); a.push(t); const t2 = new THREE.TorusGeometry(0.45, 0.03, 6, 20); t2.rotateX(Math.PI / 2); t2.translate(0, 0.35, 0); a.push(t2); return merge(a); },
  chandelierBulbs: () => { const a = []; for (let i = 0; i < 10; i++) { const ang = i / 10 * Math.PI * 2; const s = new THREE.SphereGeometry(0.06, 8, 6); s.translate(Math.cos(ang) * 0.75, 0.08, Math.sin(ang) * 0.75); a.push(s); } for (let i = 0; i < 6; i++) { const ang = i / 6 * Math.PI * 2; const s = new THREE.SphereGeometry(0.05, 8, 6); s.translate(Math.cos(ang) * 0.45, 0.42, Math.sin(ang) * 0.45); a.push(s); } return merge(a); },
  sconce: () => merge([bx(0.08, 0.3, 0.08, 0, 0, 0.04), cy(0.07, 0.04, 0.16, 0, 0.2, 0.12, 8)]),
  frame: () => merge([bx(1.3, 0.08, 0.06, 0, 0.84, 0), bx(1.3, 0.08, 0.06, 0, -0.84, 0), bx(0.08, 1.76, 0.06, -0.61, 0, 0), bx(0.08, 1.76, 0.06, 0.61, 0, 0)]),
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
