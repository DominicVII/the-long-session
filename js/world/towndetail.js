// The fine grain of a town: what makes a street look lived in rather than built.
// Shop windows you can see into (shelves, counters, tables, racks, lamps), upper windows with curtains and lamps
// lit behind them after dark, granite kerbs and gutters, zebra crossings, manholes, hydrants, pillar boxes, street
// names on the corners, cars parked along the kerb, telephone poles and their wires on the back streets, fire escapes
// on the tall brick fronts, drainpipes, quoins, window boxes, hanging signs, café tables under parasols, bicycles,
// bus shelters, telephone boxes, tree grates, pigeons on the square.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carMesh, carFar } from '../vehicle.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
const LIT = [];   // materials whose glow follows the dark

// ------------------------------------------------------------------ what you see through a shop window
const INTERIORS = ['grocer', 'cafe', 'cloth', 'books', 'hardware', 'chemist', 'bank', 'general', 'watch', 'exchange', 'tavern', 'office', 'fancy'];
export function interiorOf(name) { const n = String(name).toUpperCase();
  // the trades with rooms of their own come first: a watchmaker is not a grocer, a notary is not a bank
  if (/WATCH|CLOCK|JEWEL|OPTIC|PAWN|HOROLOG/.test(n)) return 'watch';
  if (/EXCHANGE|SEED|FEED\b|COAL MERCH|GRAIN|CORN MERCH/.test(n)) return 'exchange';
  if (/TAVERN|WINE|SPIRIT|BILLIARD|MUSIC HALL|SALOON|ALEHOUSE|\bPUB\b|\bBAR\b/.test(n)) return 'tavern';
  if (/NOTARY|INSUR|TELEGRAPH|CONSULAR POST|LAND OFFICE|AGENCY|ASSURANCE/.test(n)) return 'office';
  if (/TOY|PHOTO|RADIO|ELECTRIC|TOBACCO|FLORIST|FURNITURE|GIFT|MUSIC SHOP|NOVELT/.test(n)) return 'fancy';
  return /BAKER|BAKKERIJ|BAKERY|PASTRY|BREAD/.test(n) ? 'bakery' : /BARBER|KAPPER|SHAVE/.test(n) ? 'barber' : /BUTCHER|SLAGER|MEAT|SAUSAGE/.test(n) ? 'butcher' : /DINER|CAFE|TEA|LUNCH|KROON|HOTEL/.test(n) ? 'cafe' : /GROCER|FISH|DAIRY|CHEESE|MARKET|FRUIT/.test(n) ? 'grocer' : /TAILOR|DRY GOODS|HAT|HABERDASH|CLOTH|SHOE|COBBL|MILLIN|LAUND/.test(n) ? 'cloth'
    : /LEDGER|BOOK|NEWS|STATION|PRINT|COURIER/.test(n) ? 'books' : /HARDWARE|IRON|SADDL|GUN|CHANDL|TOOL|ZONEN/.test(n) ? 'hardware' : /APOTHE|CHEMIST|DRUG|PHARM/.test(n) ? 'chemist' : /BANK|SAVINGS|LOAN/.test(n) ? 'bank' : 'general'; }
function interiorCanvas(kind, seed) {
  const W = 512, c = document.createElement('canvas'); c.width = W; c.height = W; const x = c.getContext('2d');
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // the window spans y 0.75..3.0 m of a 4 m tile: canvas rows 128 (3 m) .. 416 (0.75 m)
  const top = 128, bot = 416, H = bot - top;
  const wall = { grocer: '#6d5a3c', cafe: '#5e3b2a', cloth: '#5a4f60', books: '#4a3626', hardware: '#4d4a40', chemist: '#d6d2c4', bank: '#3e4a44', general: '#6a5843', bakery: '#d8c8a8', barber: '#7a8a78', butcher: '#e0dccf' }[kind] || '#6a5843';
  x.fillStyle = '#20201c'; x.fillRect(0, 0, W, W);
  const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, wall); g.addColorStop(1, '#1a1612'); x.fillStyle = g; x.fillRect(0, top, W, H);
  // the light: pendant lamps and their pools
  for (let i = 0; i < 3; i++) { const lx = 80 + i * 170 + r() * 20, rg = x.createRadialGradient(lx, top + 30, 4, lx, top + 60, 150); rg.addColorStop(0, 'rgba(255,226,170,0.85)'); rg.addColorStop(1, 'rgba(255,210,150,0)'); x.fillStyle = rg; x.fillRect(0, top, W, H); x.fillStyle = '#fff1cf'; x.beginPath(); x.arc(lx, top + 26, 9, 0, 7); x.fill(); x.fillStyle = '#2a2018'; x.fillRect(lx - 1, top, 2, 18); }
  const shelves = (n, item) => { for (let k = 0; k < n; k++) { const y = top + 70 + k * 46; x.fillStyle = '#3a2a1c'; x.fillRect(10, y + 30, W - 20, 6); for (let a = 16; a < W - 20;) { const w = item(a, y); a += w; } } };
  const col = (p) => p[Math.floor(r() * p.length)];
  if (kind === 'grocer') { shelves(3, (a, y) => { const w = 10 + r() * 14; x.fillStyle = col(['#b8352a', '#d9a531', '#5e8c32', '#e0d6b8', '#3c6aa0', '#c4622d']); x.fillRect(a, y + 30 - (14 + r() * 14), w - 2, 14 + r() * 14); return w; });
    for (let a = 20; a < W - 40; a += 70) { x.fillStyle = '#6b4a2a'; x.fillRect(a, bot - 60, 60, 50); for (let k = 0; k < 9; k++) { x.fillStyle = col(['#c43a2a', '#e7b131', '#7aa83a', '#e98a2b']); x.beginPath(); x.arc(a + 8 + (k % 3) * 20 + r() * 4, bot - 62 + Math.floor(k / 3) * -6, 9, 0, 7); x.fill(); } } }
  if (kind === 'cafe') { x.fillStyle = '#2b1d14'; x.fillRect(300, bot - 110, 200, 100); x.fillStyle = '#c9b38a'; x.fillRect(296, bot - 116, 208, 8); for (let k = 0; k < 6; k++) { x.fillStyle = col(['#d8cdb4', '#8a4a2a', '#e3d9c4']); x.fillRect(320 + k * 28, bot - 132, 12, 16); }
    for (const a of [40, 150]) { x.fillStyle = '#e8e2d2'; x.fillRect(a, bot - 70, 90, 8); x.fillStyle = '#2b1d14'; x.fillRect(a + 42, bot - 62, 6, 52); for (const d of [-26, 104]) { x.fillRect(a + d, bot - 90, 6, 80); x.fillRect(a + d - 4, bot - 46, 22, 5); } }
    x.fillStyle = '#c8bfa8'; x.fillRect(20, top + 70, 260, 60); x.fillStyle = '#3a2a1c'; x.font = 'italic 22px Georgia'; x.fillText('Today: soup, pie, coffee', 30, top + 108); }
  if (kind === 'cloth') { x.fillStyle = '#2a2420'; x.fillRect(10, top + 70, W - 20, 5); for (let a = 20; a < W - 30; a += 22) { x.fillStyle = col(['#2d3a55', '#5a2b2b', '#3b4a34', '#7a6a50', '#222', '#8a8070']); x.fillRect(a, top + 76, 18, 90 + r() * 30); }
    for (const a of [90, 260, 420]) { x.fillStyle = col(['#3a3f55', '#6a2f2f', '#d8cfbc']); x.beginPath(); x.ellipse(a, bot - 130, 26, 60, 0, 0, 7); x.fill(); x.fillStyle = '#d9c4a8'; x.beginPath(); x.arc(a, bot - 200, 14, 0, 7); x.fill(); x.fillStyle = '#2a2420'; x.fillRect(a - 2, bot - 70, 4, 60); } }
  if (kind === 'books') shelves(5, (a, y) => { const w = 5 + r() * 8; x.fillStyle = col(['#6a2a22', '#24395a', '#2f4a2c', '#7a5a2a', '#3a2a3a', '#a08a60']); x.fillRect(a, y + 30 - (22 + r() * 10), w - 1, 22 + r() * 10); return w; });
  if (kind === 'hardware') { x.fillStyle = '#8a7a5a'; x.fillRect(20, top + 60, W - 40, 150); for (let k = 0; k < 40; k++) { x.strokeStyle = col(['#444', '#777', '#9a6a3a', '#333']); x.lineWidth = 3 + r() * 4; const a = 30 + r() * (W - 70), y = top + 70 + r() * 120; x.beginPath(); x.moveTo(a, y); x.lineTo(a + (r() - 0.5) * 30, y + 20 + r() * 30); x.stroke(); }
    for (let a = 20; a < W - 40; a += 60) { x.fillStyle = col(['#5a5a5a', '#7a3a2a', '#3a5a7a']); x.fillRect(a, bot - 70, 50, 60); } }
  if (kind === 'chemist') { shelves(4, (a, y) => { const w = 12 + r() * 8; x.fillStyle = col(['#2a6a5a', '#7a2a2a', '#3a4a8a', '#c8b060', '#e8e8e8']); x.fillRect(a + 2, y + 30 - 20, w - 6, 20); x.fillRect(a + 4, y + 30 - 26, w - 10, 6); return w; });
    for (const [a, c2] of [[120, '#2a8a5a'], [380, '#a02a3a']]) { x.fillStyle = c2; x.beginPath(); x.moveTo(a, bot - 30); x.lineTo(a - 30, bot - 120); x.lineTo(a + 30, bot - 120); x.fill(); x.beginPath(); x.arc(a, bot - 130, 22, 0, 7); x.fill(); } }
  if (kind === 'bank') { x.fillStyle = '#6a5a3a'; x.fillRect(10, bot - 120, W - 20, 110); for (let a = 30; a < W - 30; a += 60) { x.fillStyle = '#c9a45c'; x.fillRect(a, bot - 200, 4, 80); } x.fillStyle = '#c9a45c'; x.fillRect(10, bot - 204, W - 20, 6); x.fillStyle = '#d8cfb8'; x.fillRect(200, top + 60, 110, 70); x.fillStyle = '#2a2a2a'; x.font = '20px Georgia'; x.fillText('TELLERS', 212, top + 102); }
  if (kind === 'watch') { x.fillStyle = '#2a1e16'; x.fillRect(10, top + 40, W - 20, 190);
    for (let k = 0; k < 14; k++) { const cx = 40 + (k % 7) * 70, cy = top + 80 + Math.floor(k / 7) * 90, rr = 18 + r() * 14; x.fillStyle = col(['#c9a45c', '#5a3a22', '#8a6a3a']); x.beginPath(); x.arc(cx, cy, rr + 4, 0, 7); x.fill(); x.fillStyle = '#f2ead8'; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(k) * rr * 0.8, cy + Math.sin(k) * rr * 0.8); x.stroke(); }
    x.fillStyle = '#5e0d14'; x.fillRect(30, bot - 70, W - 60, 40); for (let k = 0; k < 16; k++) { x.fillStyle = col(['#e0b45a', '#d8dade']); x.beginPath(); x.arc(50 + k * 27, bot - 50, 7, 0, 7); x.fill(); } }
  if (kind === 'exchange') { x.fillStyle = '#232a28'; x.fillRect(30, top + 40, W - 60, 140); x.fillStyle = 'rgba(240,236,224,.9)'; x.font = '700 20px Georgia'; ['WHEAT', 'OATS', 'BARLEY', 'COAL'].forEach((t, i) => { x.fillText(t, 50, top + 72 + i * 28); x.fillText((4 + r() * 3).toFixed(2), 300, top + 72 + i * 28); });
    for (let a = 20; a < W - 60; a += 46) { x.fillStyle = col(['#b8976a', '#a8875a', '#c8a77a']); x.beginPath(); x.ellipse(a + 20, bot - 40, 22, 34, 0, 0, 7); x.fill(); } }
  if (kind === 'tavern') { x.fillStyle = '#3a2418'; x.fillRect(0, top + 40, W, H - 40); shelves(3, (a, y) => { const w = 9 + r() * 6; x.fillStyle = col(['#2a5a2a', '#6a2a1a', '#c8a040', '#3a2a1a', '#8a8a5a']); x.fillRect(a + 2, y + 30 - 26, w - 5, 26); return w; });
    x.fillStyle = '#5a3420'; x.fillRect(0, bot - 70, W, 70); x.fillStyle = '#c9a45c'; for (let a = 60; a < W; a += 90) x.fillRect(a, bot - 110, 6, 40); }
  if (kind === 'office') { x.fillStyle = '#4a4436'; x.fillRect(0, top + 40, W, H - 40); for (let a = 20; a < 200; a += 60) { x.fillStyle = '#5a4a32'; x.fillRect(a, top + 60, 50, 160); for (let k = 0; k < 4; k++) { x.fillStyle = '#c9a45c'; x.fillRect(a + 20, top + 80 + k * 38, 10, 4); } }
    x.fillStyle = '#3a2a1c'; x.fillRect(240, bot - 90, 240, 20); x.fillStyle = '#e8e0c8'; x.fillRect(270, bot - 100, 60, 10); x.fillStyle = '#c8b070'; x.beginPath(); x.arc(420, bot - 140, 26, 0, 7); x.fill(); }
  if (kind === 'fancy') { shelves(3, (a, y) => { const w = 16 + r() * 18; x.fillStyle = col(['#b8352a', '#d9a531', '#2f5a8a', '#e0d6b8', '#5e8c32', '#8a4a8a']); x.fillRect(a, y + 30 - (14 + r() * 20), w - 4, 14 + r() * 20); return w; });
    for (let a = 30; a < W - 40; a += 80) { x.fillStyle = col(['#c43a5a', '#e8c040', '#f0f0f0', '#d86a2a']); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(a + 10 + k * 9, bot - 60 - (k % 2) * 10, 8, 0, 7); x.fill(); } x.fillStyle = '#3a5a2a'; x.fillRect(a + 14, bot - 50, 30, 40); } }
  if (kind === 'general') { shelves(4, (a, y) => { const w = 14 + r() * 16; x.fillStyle = col(['#8a6a3a', '#5a7a8a', '#a04a3a', '#d8c8a0', '#4a5a3a']); x.fillRect(a, y + 30 - (12 + r() * 18), w - 3, 12 + r() * 18); return w; }); x.fillStyle = '#3a2a1c'; x.fillRect(60, bot - 90, 380, 80); }
  // a figure or two inside
  for (let k = 0; k < (r() < 0.6 ? 1 : 2); k++) { const a = 60 + r() * (W - 120), y = bot - 20; x.fillStyle = 'rgba(20,16,14,0.85)'; x.beginPath(); x.ellipse(a, y - 70, 22, 60, 0, 0, 7); x.fill(); x.beginPath(); x.arc(a, y - 142, 15, 0, 7); x.fill(); }
  // the glass: a faint sky reflection across the top, and the gilt lettering band below the transom
  const rf = x.createLinearGradient(0, top, W, bot); rf.addColorStop(0, 'rgba(190,210,230,0.22)'); rf.addColorStop(0.45, 'rgba(190,210,230,0.04)'); rf.addColorStop(1, 'rgba(190,210,230,0.16)'); x.fillStyle = rf; x.fillRect(0, top, W, H);
  return c;
}
let IM = null;
export function shopGlass(M, kind) {
  IM ||= {};
  if (!IM[kind]) { const k = 'tk:int:' + kind, cv = interiorCanvas(kind, 1000 + INTERIORS.indexOf(kind) * 77), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1 }); m.userData.uv = 4; m.userData.day = 0.32; m.userData.night = 1.6; m.name = k; M[k] = m; LIT.push(m); IM[kind] = k; }
  return IM[kind];
}
// upper windows: plain, curtained, and lamp-lit after dark
let WM = null;
export function windowKinds(M) {
  if (WM) return WM;
  const base = M.window, mk = (name, curt, glow) => { const m = base.clone(); m.name = name;
    if (curt) { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.drawImage(base.map.image, 0, 0, S, S);
      x.fillStyle = curt; for (const [a, b] of [[12, 70], [S - 70, S - 12]]) { x.beginPath(); x.moveTo(a, 10); x.quadraticCurveTo((a + b) / 2, S * 0.6, a + (b - a) * 0.35, S - 10); x.lineTo(b, S - 10); x.lineTo(b, 10); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; m.map = t; }
    if (glow) { m.emissive = new THREE.Color(0xffc27a); m.userData.day = 0.0; m.userData.night = glow; m.emissiveIntensity = 0; LIT.push(m); }
    m.userData.uv = base.userData.uv; M[name] = m; return name; };
  WM = [mk('tk:win:c1', '#e9dcc0', 0), mk('tk:win:c2', '#8a2f2a', 0), mk('tk:win:l1', '#f3e6c8', 2.6), mk('tk:win:l2', null, 2.2), mk('tk:win:l3', '#3c5a46', 1.8), mk('tk:win:l4', '#e9dcc0', 2.4)];
  return WM;
}
let lastN = -1;
export function townNight(night) { const n = Math.round(Math.min(1, night * 2.2) * 50) / 50; /* the lamps go on at dusk, not at full dark */ if (n === lastN) return; lastN = n; for (const m of LIT) m.emissiveIntensity = m.userData.day + (m.userData.night - m.userData.day) * n; }

// ------------------------------------------------------------------ the parts, made once
const D = {
  kerb: null,
  hydrant: () => mergeGeometries([cyl(0.16, 0.18, 0.7, 10, 0, 0.35, 0), cyl(0.2, 0.2, 0.1, 10, 0, 0.72, 0), new THREE.SphereGeometry(0.15, 10, 6, 0, 6.3, 0, 1.6).translate(0, 0.76, 0), cyl(0.06, 0.06, 0.42, 8, 0, 0.5, 0).rotateZ(Math.PI / 2)]),
  pillar: () => mergeGeometries([cyl(0.28, 0.3, 1.25, 14, 0, 0.62, 0), cyl(0.34, 0.3, 0.14, 14, 0, 1.3, 0), box(0.3, 0.04, 0.05, 0, 1.05, 0.29)]),
  post: () => cyl(0.045, 0.05, 3.1, 8, 0, 1.55, 0),
  blade: () => box(1.2, 0.24, 0.03, 0, 0, 0),
  manhole: () => cyl(0.36, 0.36, 0.02, 16, 0, 0.03, 0),
  stripe: () => box(0.5, 0.008, 3.2, 0, 0.028, 0),
  gutter: null,
  carBody: () => mergeGeometries([box(1.78, 0.5, 4.5, 0, 0.62, 0), box(1.86, 0.28, 1.1, 0, 0.72, 1.45), box(1.86, 0.28, 1.1, 0, 0.72, -1.5), box(1.6, 0.12, 2.3, 0, 1.16, -0.25), box(1.66, 0.06, 4.0, 0, 0.88, 0)]),
  carCab: () => mergeGeometries([box(1.5, 0.48, 2.0, 0, 1.12, -0.25)]),
  carGlass: () => mergeGeometries([box(1.52, 0.4, 0.04, 0, 1.13, 0.77).rotateX(-0.45), box(1.52, 0.38, 0.04, 0, 1.12, -1.26).rotateX(0.4), box(0.04, 0.36, 1.8, 0.76, 1.12, -0.25), box(0.04, 0.36, 1.8, -0.76, 1.12, -0.25)]),
  carWheel: () => mergeGeometries([[0.8, 1.45], [-0.8, 1.45], [0.8, -1.45], [-0.8, -1.45]].map(([x, z]) => cyl(0.36, 0.36, 0.24, 14, 0, 0, 0).rotateZ(Math.PI / 2).translate(x, 0.36, z))),
  carChrome: () => mergeGeometries([box(1.9, 0.14, 0.12, 0, 0.5, 2.27), box(1.9, 0.14, 0.12, 0, 0.5, -2.27), box(0.9, 0.24, 0.04, 0, 0.72, 2.26), ...[[0.66, 2.24], [-0.66, 2.24]].map(([x, z]) => cyl(0.13, 0.13, 0.06, 12).rotateX(Math.PI / 2).translate(x, 0.78, z))]),
  pole: () => mergeGeometries([cyl(0.13, 0.16, 9, 8, 0, 4.5, 0), box(2.2, 0.12, 0.12, 0, 8.4, 0), ...[-0.9, -0.3, 0.3, 0.9].map((a) => cyl(0.04, 0.05, 0.16, 6, a, 8.52, 0))]),
  wire: () => box(0.025, 0.025, 1, 0, 0, 0.5),
  fireEsc: () => mergeGeometries([box(2.6, 0.06, 1.0, 0, 0, 0.5), box(2.6, 0.04, 0.04, 0, 0.95, 1.0), box(0.04, 0.95, 0.04, -1.28, 0.48, 1.0), box(0.04, 0.95, 0.04, 1.28, 0.48, 1.0), box(0.04, 0.95, 0.04, 0, 0.48, 1.0), box(0.04, 0.04, 1.0, -1.28, 0.95, 0.5), box(0.04, 0.04, 1.0, 1.28, 0.95, 0.5), ...Array.from({ length: 13 }, (_, i) => box(0.02, 0.9, 0.02, -1.2 + i * 0.2, 0.47, 1.0)), box(0.5, 0.04, 0.06, 0.9, -0.6, 0.75).rotateX(0), box(0.05, 3.2, 0.05, 0.68, -1.6, 0.75).rotateZ(-0.5).translate(0, 0, 0), box(0.05, 3.2, 0.05, 1.12, -1.6, 0.75).rotateZ(-0.5)]),
  drain: () => mergeGeometries([cyl(0.06, 0.06, 1, 8, 0, 0.5, 0.08), box(0.2, 0.1, 0.24, 0, 1.0, 0.06)]),
  quoinR: () => mergeGeometries([0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0.5 : 0.8, 0.56, 0.08, i % 2 ? 0.25 : 0.4, 0.32 + i * 0.64, 0.04))),
  quoinL: () => mergeGeometries([0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0.5 : 0.8, 0.56, 0.08, -(i % 2 ? 0.25 : 0.4), 0.32 + i * 0.64, 0.04))),
  planter: () => box(1.0, 0.22, 0.24, 0, 0, 0.14),
  blooms: () => mergeGeometries(Array.from({ length: 7 }, (_, i) => new THREE.IcosahedronGeometry(0.09 + (i % 3) * 0.02, 0).translate(-0.42 + i * 0.14, 0.17 + (i % 2) * 0.05, 0.16))),
  leaves: () => mergeGeometries(Array.from({ length: 6 }, (_, i) => new THREE.IcosahedronGeometry(0.11, 0).scale(1, 0.6, 1).translate(-0.36 + i * 0.145, 0.12, 0.2))),
  bracket: () => mergeGeometries([box(0.05, 0.05, 1.3, 0, 0.66, 0.65), box(0.04, 0.6, 0.04, 0, 0.36, 0.05), box(0.04, 0.04, 0.9, 0, 0.36, 0.45).rotateX(0.55).translate(0, 0.18, 0.05)]),
  table: () => mergeGeometries([cyl(0.38, 0.38, 0.04, 16, 0, 0.74, 0), cyl(0.03, 0.03, 0.72, 6, 0, 0.37, 0), cyl(0.22, 0.24, 0.03, 12, 0, 0.02, 0)]),
  chair: () => mergeGeometries([box(0.42, 0.04, 0.42, 0, 0.45, 0), box(0.42, 0.42, 0.04, 0, 0.68, -0.2), ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z]) => box(0.03, 0.45, 0.03, x, 0.22, z))]),
  parasol: () => mergeGeometries([cyl(0.03, 0.03, 2.3, 6, 0, 1.15, 0), new THREE.ConeGeometry(1.25, 0.45, 8, 1, true).translate(0, 2.35, 0)]),
  bike: () => mergeGeometries([new THREE.TorusGeometry(0.33, 0.025, 6, 18).rotateY(Math.PI / 2).translate(0, 0.35, 0.52), new THREE.TorusGeometry(0.33, 0.025, 6, 18).rotateY(Math.PI / 2).translate(0, 0.35, -0.52), box(0.03, 0.03, 0.75, 0, 0.62, 0), box(0.03, 0.5, 0.03, 0, 0.5, -0.2).rotateX(-0.25), box(0.03, 0.55, 0.03, 0, 0.55, 0.45).rotateX(0.3), box(0.5, 0.03, 0.03, 0, 0.92, 0.5), box(0.12, 0.04, 0.22, 0, 0.82, -0.25)]),
  shelter: () => mergeGeometries([box(3.6, 0.08, 1.6, 0, 2.5, 0), box(3.6, 2.4, 0.04, 0, 1.25, -0.78), box(0.04, 2.4, 1.5, -1.78, 1.25, 0), box(0.04, 2.4, 1.5, 1.78, 1.25, 0), box(2.6, 0.06, 0.36, 0, 0.46, -0.55)]),
  phonebox: () => mergeGeometries([box(0.95, 2.3, 0.95, 0, 1.15, 0), box(1.05, 0.12, 1.05, 0, 2.36, 0), box(1.0, 0.2, 1.0, 0, 2.5, 0)]),
  grate: () => box(1.4, 0.02, 1.4, 0, 0.16, 0),
  bollard: () => mergeGeometries([cyl(0.12, 0.14, 0.9, 10, 0, 0.45, 0), new THREE.SphereGeometry(0.13, 10, 6).translate(0, 0.92, 0)]),
  pigeon: () => mergeGeometries([new THREE.SphereGeometry(0.09, 8, 6).scale(1, 0.85, 1.6).translate(0, 0.12, 0), new THREE.SphereGeometry(0.05, 8, 6).translate(0, 0.2, 0.12), new THREE.ConeGeometry(0.06, 0.14, 4).rotateX(-Math.PI / 2 - 0.4).translate(0, 0.12, -0.18)]),
  bin: () => mergeGeometries([cyl(0.26, 0.22, 0.85, 12, 0, 0.43, 0), cyl(0.28, 0.28, 0.06, 12, 0, 0.88, 0)]),
  news: () => mergeGeometries([box(0.5, 0.9, 0.42, 0, 0.6, 0), box(0.44, 0.3, 0.02, 0, 0.82, 0.22), box(0.04, 0.2, 0.04, -0.2, 0.1, 0), box(0.04, 0.2, 0.04, 0.2, 0.1, 0)]),
  cornice: () => mergeGeometries(Array.from({ length: 6 }, (_, i) => box(0.12, 0.22, 0.28, -0.75 + i * 0.3, 0, 0.14))),
  awning: () => mergeGeometries([box(3.4, 0.08, 1.35, 0, 0, 0.65).rotateX(0.32), box(3.4, 0.24, 0.05, 0, -0.34, 1.24)]),
  crate: () => mergeGeometries([box(0.56, 0.36, 0.42, -0.3, 0.18, 0.24), box(0.52, 0.34, 0.4, 0.28, 0.17, 0.24), box(0.48, 0.3, 0.36, 0, 0.5, 0.22)]),
  bench: () => mergeGeometries([box(1.75, 0.07, 0.48, 0, 0.46, 0), box(1.75, 0.38, 0.06, 0, 0.72, -0.22), box(0.08, 0.46, 0.46, -0.76, 0.23, 0), box(0.08, 0.46, 0.46, 0.76, 0.23, 0)]),
  lantern: () => mergeGeometries([cyl(0.12, 0.16, 0.4, 8, 0, 0.2, 0), cyl(0.055, 0.075, 3.3, 8, 0, 2.05, 0), box(0.42, 0.06, 0.42, 0, 3.72, 0), new THREE.ConeGeometry(0.28, 0.26, 4).rotateY(Math.PI / 4).translate(0, 4.24, 0)]),
  lglass: () => box(0.28, 0.34, 0.28, 0, 3.92, 0),
};
const CAR_COLS = [0x1d2a3a, 0x5a1f1f, 0x2d4a3a, 0xd8d0bc, 0x16181a, 0x7a6a4a, 0x3a4f6a, 0x8a3a24];

// ------------------------------------------------------------------ dress a town
// T: { B, M, R, mc, out, xs, zs, rd, wk, main, blds, addName, addSign, streetNames, S }
export function dressTown(T) {
  const { B, R, mc, out, xs, zs, rd, wk, blds } = T, M = T.M;
  const ironK = 'iron', hydK = mc.paint(0x9a2a1e, 0.5), boxK = mc.paint(0x23406a, 0.45), whiteK = mc.paint(0xe8e4da, 0.7), kerbK = mc.paint(0x9c9a94, 0.85), gutK = mc.paint(0x2b2c2e, 0.95), metalK = mc.paint(0x3a3c3e, 0.4);
  const chromeK = mc.paint(0xd8dde2, 0.18), tyreK = mc.paint(0x151515, 0.9), cglassK = mc.paint(0x1b2632, 0.08), poleK = mc.paint(0x4a3a2a, 0.9), wireK = mc.paint(0x111111, 0.8), feK = mc.paint(0x1f1f22, 0.55);
  const potK = mc.paint(0x7a4a2a, 0.8), leafK = 'leaf', bloomK = [mc.paint(0xc2303a, 0.7), mc.paint(0xf0d24a, 0.7), mc.paint(0xe8e2f0, 0.7), mc.paint(0xd06aa0, 0.7)];
  const clothK = [mc.paint(0x7a1f22, 0.9), mc.paint(0x1f4a3a, 0.9), mc.paint(0xe8dcc0, 0.9)], seatK = mc.paint(0x2a2520, 0.6), boothK = mc.paint(0x8a1c1c, 0.45), greyK = mc.paint(0x8a8a86, 0.7);
  const xa = xs[0] - rd - wk, xb = xs[xs.length - 1] + rd + wk, za = zs[0] - rd - wk, zb = zs[zs.length - 1] + rd + wk;
  const inst = (k, g, m, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, cast = false) => B.instance(k, g, m, x, y, z, ry, sx, sy, sz, cast);
  const nearX = (x, d) => xs.some((c) => Math.abs(c - x) < d), nearZ = (z, d) => zs.some((c) => Math.abs(c - z) < d);
  // ---- kerbs and gutters: a granite edge to every pavement, a dark gutter in the road beside it
  const kerbs = [], guts = [];
  for (const z of zs) for (const s of [-1, 1]) { const e = z + s * rd; let a = xa; for (const cx of [...xs, xb + 99]) { const b = Math.min(cx - rd, xb); if (b - a > 0.5) { kerbs.push(box(b - a, 0.2, 0.24, (a + b) / 2, 0.06, e - s * 0.12)); guts.push(box(b - a, 0.004, 0.45, (a + b) / 2, 0.024, e - s * 0.36)); } a = cx + rd; } }
  for (const x of xs) for (const s of [-1, 1]) { const e = x + s * rd; let a = za; for (const cz of [...zs, zb + 99]) { const b = Math.min(cz - rd, zb); if (b - a > 0.5) { kerbs.push(box(0.24, 0.2, b - a, e - s * 0.12, 0.06, (a + b) / 2)); guts.push(box(0.45, 0.004, b - a, e - s * 0.36, 0.024, (a + b) / 2)); } a = cz + rd; } }
  if (kerbs.length) { B.addGeo(mergeGeometries(kerbs), kerbK, false); B.addGeo(mergeGeometries(guts), gutK, false); }
  // ---- zebra crossings on every arm of every crossing, a manhole in the middle
  for (const x of xs) for (const z of zs) {
    for (const s of [-1, 1]) { for (let k = -4; k <= 4; k++) { inst('td:zebra', D.stripe, whiteK, x + k * 1.0, 0, z + s * (rd + 2.3), 0, 1, 1, 0.9); inst('td:zebra', D.stripe, whiteK, x + s * (rd + 2.3), 0, z + k * 1.0, Math.PI / 2, 1, 1, 0.9); } }
    inst('td:manhole', D.manhole, metalK, x + 1.4, 0, z - 1.1);
    // the corner: street names on a post, a pillar box on one, a hydrant on another, bollards
    const cx = x + rd + 1.0, cz = z + rd + 1.0; inst('td:post', D.post, ironK, cx, 0.15, cz);
    const zn = T.streetName('z', z), xn = T.streetName('x', x);
    T.addSign(zn, cx, 2.9, cz, 'x', 1.2); T.addSign(xn, cx, 2.62, cz, 'z', 1.2);
    if (R() < 0.6) inst('td:pillar', D.pillar, boxK, x - rd - 1.1, 0.15, z + rd + 1.1, R() * 6);
    inst('td:hyd', D.hydrant, hydK, x - rd - 0.9, 0.15, z - rd - 0.9, R() * 6);
    for (const [bx, bz] of [[x + rd + 0.5, z - rd - 0.5], [x - rd - 0.5, z - rd - 0.5]]) inst('td:bollard', D.bollard, ironK, bx, 0.15, bz);
    B.phys.addCyl(cx, cz, 0.08, 0, 3, 'post');
  }
  // manholes and drains along the streets
  for (const z of zs) for (let x = xa + 17; x < xb; x += 33) if (!nearX(x, rd + 3)) inst('td:manhole', D.manhole, metalK, x, 0, z + (R() < 0.5 ? -1.6 : 1.6));
  // ---- cars parked along the kerbs (and a gap at every crossing and every shop door)
  const doors = T.doors || [], parked = [];
  // JAP-49: no parked car on the Kings Bend Ground admissions frontage / apron or the street right outside it
  const SF = T.stadFoot || T.out?.stadFoot || [];
  const onStadFront = (x, z) => SF.some(([fx0, fx1, fz0, fz1]) => x > fx0 - 11 && x < fx1 + 11 && z > fz0 - 11 && z < fz1 + 11);
  const park = (x, z, ry) => { if (onStadFront(x, z)) return; if (doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 3.4)) return; const c = Math.floor(R() * CAR_COLS.length), ck = mc.paint(CAR_COLS[c], 0.35);
    if (!M['td:carMat']) { const cm = carMesh(CAR_COLS[0]); M['td:carMat'] = cm.material; }
    const gf = () => carMesh(CAR_COLS[c]).geometry; gf.far = () => carFar(CAR_COLS[c]);
    inst('td:car' + c, gf, 'td:carMat', x, 0.02, z, ry, 1, 1, 1, true);
    const hw = Math.abs(Math.sin(ry)) > 0.5 ? [2.3, 0.95] : [0.95, 2.3]; B.phys.addBox(x - hw[0], 0, z - hw[1], x + hw[0], 1.4, z + hw[1], 'car'); parked.push([x, z]); };
  for (const z of zs) for (const s of [-1, 1]) for (let x = xa + 8; x < xb - 6; x += 5.6 + R() * 1.8) { if (nearX(x, rd + 6) || R() < 0.32) continue; park(x, z + s * (rd - 1.05), s < 0 ? Math.PI / 2 : -Math.PI / 2); }
  for (const x of xs) for (const s of [-1, 1]) for (let z = za + 8; z < zb - 6; z += 5.6 + R() * 1.8) { if (nearZ(z, rd + 6) || R() < 0.45) continue; park(x + s * (rd - 1.05), z, s < 0 ? Math.PI : 0); }
  // ---- telephone poles and their wires down the quieter streets
  for (const z of zs) { if (z === T.main) continue; const pz = z + rd + wk - 0.4; let px = null;
    for (let x = xa + 10; x < xb - 5; x += 32) { if (nearX(x, rd + 4)) continue; inst('td:pole', D.pole, poleK, x, 0.15, pz, Math.PI / 2, 1, 1, 1, true); B.phys.addCyl(x, pz, 0.15, 0, 8, 'post');
      if (px != null) for (const a of [-0.9, -0.3, 0.3, 0.9]) inst('td:wire', D.wire, wireK, px, 8.6 + 0.15, pz + a, Math.PI / 2, 1, 1, x - px); px = x; } }
  // ---- the buildings' own detail
  const wk1 = windowKinds(M);
  for (const b of blds) {
    const { x0, x1, f, n, H, floors, style } = b, w = x1 - x0, fc = b.fc;
    // quoins at the corners of stone and brick fronts
    if ((style === 'brick' || style === 'stone') && floors >= 2 && b.end) for (const [a, s] of [b.end < 0 ? [x0 + 0.02, 1] : [x1 - 0.02, -1]]) for (let y = 0.15; y < H - 3.3; y += 3.2) { const R2 = (s > 0) === (n > 0); fc.inst(R2 ? 'td:qR' : 'td:qL', R2 ? D.quoinR : D.quoinL, 'ashlar', a, y, 0, 0.8, 1, 0.7); }
    // a drainpipe down one end
    fc.inst('td:drain', D.drain, feK, R() < 0.5 ? x0 + 0.25 : x1 - 0.25, 0.15, 0, 1, H - 0.4, 1);
    // fire escape on tall brick fronts
    if (style === 'brick' && floors >= 4 && w > 7 && R() < 0.55) { const a = x0 + w * (R() < 0.5 ? 0.3 : 0.7); for (let k = 1; k < floors; k++) fc.inst('td:fe', D.fireEsc, feK, a, 0.15 + 4.4 + (k - 1) * 3.2 - 0.02, 0, 1, 1, 1, false); }
    // dentils under a cornice
    if (b.top === 'cornice') for (let a = x0 + 1; a < x1 - 0.8; a += 1.8) fc.inst('td:dent', D.cornice, b.trimK, a, H - 0.62, 0);
    // window boxes on some sills
    if (b.windows) for (const [a, y] of b.windows) if (R() < 0.18) { fc.inst('td:pot', D.planter, potK, a, y - 0.12, 0); fc.inst('td:leaves', D.leaves, leafK, a, y - 0.12, 0); fc.inst('td:bloom' + (Math.floor(a * 7) % 4), D.blooms, bloomK[Math.floor(a * 7) % 4], a, y - 0.12, 0); }
    // shops: a hanging sign, café tables, a bike by the door
    if (b.shop) { const mid = (x0 + x1) / 2;
      if (R() < 0.45) { const a = x0 + 0.6, [hx, hz] = fc.at(a, 1.0); fc.inst('td:brk', D.bracket, ironK, a, 4.6, 0); T.addSign(b.name, hx, 4.62, hz, 'z', 0.95); }
      if (b.interior === 'cafe' && w > 6) for (const da of [-2.2, 2.2]) { const [tx, tz] = fc.at(mid + da, 2.3); inst('td:table', D.table, metalK, tx, 0.15, tz, 0, 1, 1, 1, true); for (const c of [0, Math.PI]) inst('td:chair', D.chair, seatK, tx + Math.sin(c + fc.ry) * 0.6, 0.15, tz + Math.cos(c + fc.ry) * 0.6, c + fc.ry + Math.PI, 1, 1, 1, true); inst('td:paras' + (Math.abs(Math.floor(tx)) % 3), D.parasol, clothK[Math.abs(Math.floor(tx)) % 3], tx, 0.15, tz, 0, 1, 1, 1, true); B.phys.addCyl(tx, tz, 0.4, 0, 1, 'prop'); }
      else if (R() < 0.25) { const [bx, bz] = fc.at(x1 - 0.8, 0.35); inst('td:bike', D.bike, feK, bx, 0.15, bz, fc.ry + Math.PI / 2 + 0.08); }
      else if (R() < 0.2) { const [bx, bz] = fc.at(x0 + 0.9, 0.5); inst('td:news', D.news, mc.paint(0x2a5a3a, 0.5), bx, 0.15, bz, fc.ry); }
      // Instanced shopfront awnings & grocer/bakery produce crates (flush to facade, clear of doors & roads)
      if (w >= 4.2 && ['cafe', 'bakery', 'grocer', 'cloth', 'books', 'fancy'].includes(b.interior)) {
        const ci = Math.abs(Math.floor(x0 + f)) % clothK.length;
        fc.inst('td:awn' + ci, D.awning, clothK[ci], mid, 3.45, 0, Math.min(1.4, (w - 0.8) / 3.4), 1, 1);
      }
      if (w >= 4.5 && (b.interior === 'grocer' || b.interior === 'bakery') && R() < 0.55) {
        const [cx, cz] = fc.at(x0 + 0.85, 0.12);
        if (!doors.some((d) => Math.hypot(d[0] - cx, d[1] - cz) < 1.8)) inst('td:crate', D.crate, potK, cx, 0.15, cz, fc.ry);
      }
    }
  }
  // ---- along the high street: shelters, telephone boxes, bins; tree grates wherever a tree stands in the pavement
  if (T.main != null) for (let x = xa + 30; x < xb - 10; x += 96) { if (nearX(x, rd + 6)) continue; inst('td:shelter', D.shelter, greyK, x, 0.15, T.main - rd - 2.6, Math.PI, 1, 1, 1, true); B.phys.addBox(x - 1.8, 0, T.main - rd - 3.5, x + 1.8, 2.5, T.main - rd - 3.3, 'wall'); inst('td:phone', D.phonebox, boothK, x + 26, 0.15, T.main + rd + 2.8, 0, 1, 1, 1, true); B.phys.addBox(x + 25.5, 0, T.main + rd + 2.3, x + 26.5, 2.4, T.main + rd + 3.3, 'wall'); }
  for (const z of zs) for (let x = xa + 12; x < xb - 6; x += 44) if (!nearX(x, rd + 4)) inst('td:bin', D.bin, mc.paint(0x2f3a2c, 0.6), x, 0.15, z + (R() < 0.5 ? -1 : 1) * (rd + 0.7));
  for (const t of out.trees) if (t.street) inst('td:grate', D.grate, ironK, t.x, 0, t.z);
  // Instanced cast-iron street benches & heritage street lanterns along the main high street
  if (T.main != null) {
    if (!M['td:lampGlow']) {
      const lgm = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffd27d, emissiveIntensity: 0.15, roughness: 0.25 });
      lgm.userData.day = 0.15; lgm.userData.night = 1.65; LIT.push(lgm); M['td:lampGlow'] = lgm;
    }
    for (let x = xa + 18; x < xb - 12; x += 28) {
      if (nearX(x, rd + 5)) continue;
      for (const s of [-1, 1]) {
        const lz = T.main + s * (rd + 0.85);
        if (onStadFront(x, lz) || doors.some((d) => Math.hypot(d[0] - x, d[1] - lz) < 2.6)) continue;
        inst('td:lantern', D.lantern, ironK, x, 0.15, lz, 0);
        inst('td:lglass', D.lglass, 'td:lampGlow', x, 0.15, lz, 0);
      }
      const bz = T.main - rd - 1.35;
      if ((Math.floor(x / 28) % 2 === 0) && !onStadFront(x + 8, bz) && !nearX(x + 8, rd + 6) && !doors.some((d) => Math.hypot(d[0] - (x + 8), d[1] - bz) < 2.8)) {
        inst('td:bench', D.bench, seatK, x + 8, 0.15, bz, 0);
        B.phys.addBox(x + 7.1, 0, bz - 0.3, x + 8.9, 0.9, bz + 0.3, 'prop');
      }
    }
  }
  // ---- pigeons on the squares
  for (const sq of T.squares || []) for (let k = 0; k < 28; k++) { const a = R() * 6.3, r = 5.5 + R() * 9; inst('td:pigeon', D.pigeon, mc.paint(k % 5 ? 0x6a6e78 : 0xd8d4cc, 0.8), sq.x + Math.cos(a) * r, 0.18, sq.z + Math.sin(a) * r, R() * 6.3); }
}
