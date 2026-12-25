// JAP-60: the academy showcase wings. Each academy's command building gains a walk-in wing holding
// a Press Briefing Room (podium, nation-monogram backdrop facing the press, press rows, cameras), an Academy Library with the
// Ribbon Registry desk, and a gallery corridor dressed with portraits, trophies, maps, honors and plaques.
// The Naval Academy wing also holds two tiered lecture halls, matching the Military College's School Halls,
// and the Esopus University hall holds four tiered lecture halls and its own library.
import * as THREE from 'three';
import { signTexture } from './furniture.js';

export const MC_WING = { x0: 666.8, x1: 689.6, z0: -217.2, z1: -199.6, h: 5.6, door: 678.2 };
export const NA_WING = { x0: 773.4, x1: 789.6, z0: -106.4, z1: -72.0, h: 5.8, cx: 781.5 };
export const UNI = { x0: 694.0, x1: 722.0, z0: -60.0, z1: -30.0, h: 6.2, cx: 708.0 };
export const FLOOR_Y = 0.12;   // JAP-60: interior slabs stand above the grass plane (top at y = 0), so grass never fights the floor

export const UNI_LECTURES = [
  { key: 'law', name: 'Lecture Hall of Law', sub: 'The Constitution, the courts and the statutes', board: ['THE LAW OF THE REPUBLIC', 'Sources of law', 'The separation of powers', 'Questions and essays'] },
  { key: 'hist', name: 'Lecture Hall of History', sub: 'The founding and the Congresses', board: ['THE FOUNDING', 'The first Congress', 'The Charter debates', 'Reading for next week'] },
  { key: 'econ', name: 'Lecture Hall of Political Economy', sub: 'Trade, money and the mills', board: ['POLITICAL ECONOMY', 'Prices and the grain trade', 'The treasury and the debt', 'Problem set'] },
  { key: 'nat', name: 'Lecture Hall of Natural Philosophy', sub: 'Mechanics, optics and the sciences', board: ['NATURAL PHILOSOPHY', 'Motion and force', 'Light and lenses', 'Laboratory on Thursday'] },
];
export const NA_LECTURES = [
  { key: 'nav', name: 'Navigation & Seamanship Hall', sub: 'Charts, the sextant and the handling of ships', board: ['NAVIGATION', 'Dead reckoning', 'The sextant sight', 'Chart work'] },
  { key: 'hist', name: 'Naval History & Strategy Hall', sub: 'Fleets, blockades and sea power', board: ['NAVAL STRATEGY', 'The blockade', 'Fleet actions', 'Essay due Friday'] },
];

const inb = (R, x, z, m) => x > R.x0 - m && x < R.x1 + m && z > R.z0 - m && z < R.z1 + m;
export function showcaseClear(x, z) {
  return inb(MC_WING, x, z, 3) || inb(NA_WING, x, z, 4) || inb(UNI, x, z, 4) || (x > UNI.cx - 4 && x < UNI.cx + 4 && z > UNI.z1 && z < -6);
}

export function nationMonogram(name) {
  const raw = String(name || 'The Republic').trim();
  const cleaned = raw.replace(/^(the\s+)?(republic|kingdom|empire|commonwealth|dominion|federation|principality|duchy|grand duchy|free state|state)\s+of\s+/i, '').trim() || raw;
  const words = cleaned.split(/[\s\-']+/).filter((w) => w && !/^(of|the|and|de|la|du|des)$/i.test(w));
  if (words.length >= 2) return words.slice(0, 4).map((w) => w[0].toUpperCase()).join(' \u00b7 ');
  const w = (words[0] || raw).replace(/[^A-Za-z]/g, '').toUpperCase();
  return (w.length >= 3 ? w.slice(0, 3) : w || 'R').split('').join(' \u00b7 ');
}

function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, cx: c.getContext('2d'), tex: t, w, h }; }
const ncn = { collide: false, cast: false }, nc = { collide: false };
function plane(B, tex, w, h, x, y, z, ry = 0, o = {}) {
  if (tex && !tex.isTexture && tex.tex) tex = tex.tex;   // JAP-60: a canvasTex/plaqueTex wrapper handed over whole is not a Texture; its missing channel compiles as uvundefined and breaks the frame
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.8, side: THREE.DoubleSide, emissive: o.glow ? 0xffffff : 0x000000, emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ? 0.5 : 0 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m); return m;
}
const FACE_RY = { n: 0, s: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
const FY = FLOOR_Y;
// framed piece hung on a wall; face = the direction it looks
function framed(B, tex, w, h, x, y, z, face, frame = 'gold') {
  const t = 0.05, f = 0.1;
  if (face === 'n' || face === 's') { const o = face === 'n' ? 1 : -1;
    B.box(x - w / 2 - f, y - h / 2 - f, z, x + w / 2 + f, y + h / 2 + f, z + o * t, frame, ncn);
    if (tex) plane(B, tex, w, h, x, y, z + o * (t + 0.01), FACE_RY[face]);
  } else { const o = face === 'e' ? 1 : -1;
    B.box(x, y - h / 2 - f, z - w / 2 - f, x + o * t, y + h / 2 + f, z + w / 2 + f, frame, ncn);
    if (tex) plane(B, tex, w, h, x + o * (t + 0.01), y, z, FACE_RY[face]);
  }
}
function plaqueTex(lines, o = {}) {
  const w = o.w || 1024, h = o.h || 320, T = canvasTex(w, h), x = T.cx;
  T.paint = (nation) => {
    x.fillStyle = o.bg || '#2a1a12'; x.fillRect(0, 0, w, h); x.strokeStyle = o.trim || '#d4af37'; x.lineWidth = 12; x.strokeRect(10, 10, w - 20, h - 20);
    x.textAlign = 'center';
    let y0 = h * 0.5;
    if (o.mono !== false) { x.fillStyle = '#d4af37'; x.font = '700 ' + Math.round(h * 0.24) + 'px Georgia, serif'; x.fillText(nationMonogram(nation), w / 2, h * 0.3); y0 = h * 0.62; }
    x.fillStyle = o.fg || '#f3e3b0';
    lines.forEach((l, i) => { x.font = '700 ' + Math.round(h * (lines.length > 1 ? 0.2 : 0.26)) + 'px Georgia, serif'; x.fillText(String(l).toUpperCase().slice(0, 34), w / 2, y0 + i * h * 0.24); });
    T.tex.needsUpdate = true;
  };
  T.paint('');
  return T;
}
function portraitTex(seed, label) {
  const T = canvasTex(384, 512), x = T.cx, r = (k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  x.fillStyle = '#1d2230'; x.fillRect(0, 0, 384, 512);
  const g = x.createRadialGradient(192, 200, 20, 192, 240, 260); g.addColorStop(0, '#3b4258'); g.addColorStop(1, '#141824'); x.fillStyle = g; x.fillRect(0, 0, 384, 512);
  const coat = ['#1f2a44', '#2b2b2b', '#1c3040', '#3a1f24'][Math.floor(r(1) * 4)];
  x.fillStyle = coat; x.beginPath(); x.moveTo(70, 512); x.quadraticCurveTo(90, 350, 192, 340); x.quadraticCurveTo(294, 350, 314, 512); x.fill();
  x.fillStyle = '#e8e2d0'; x.beginPath(); x.moveTo(170, 345); x.lineTo(192, 410); x.lineTo(214, 345); x.fill();
  x.fillStyle = '#d4af37'; for (let i = 0; i < 3; i++) x.fillRect(120, 380 + i * 16, 40, 8);
  const skin = ['#e8c2a0', '#d9a982', '#b9825c', '#8d5a3b'][Math.floor(r(2) * 4)];
  x.fillStyle = skin; x.fillRect(178, 300, 28, 50); x.beginPath(); x.ellipse(192, 230, 62, 80, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = ['#2a1d14', '#4a3322', '#777', '#111'][Math.floor(r(3) * 4)]; x.beginPath(); x.ellipse(192, 180, 66, 44, 0, Math.PI, Math.PI * 2); x.fill();
  x.fillStyle = '#222'; x.beginPath(); x.ellipse(170, 228, 6, 4, 0, 0, Math.PI * 2); x.ellipse(214, 228, 6, 4, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#6b3a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(176, 275); x.quadraticCurveTo(192, 284, 208, 275); x.stroke();
  x.fillStyle = 'rgba(10,8,6,.75)'; x.fillRect(0, 462, 384, 50); x.fillStyle = '#e6c66a'; x.textAlign = 'center'; x.font = '600 26px Georgia, serif'; x.fillText(label, 192, 495);
  return T.tex;
}
function mapTex(kind) {
  const T = canvasTex(768, 512), x = T.cx;
  x.fillStyle = '#e9dcbc'; x.fillRect(0, 0, 768, 512); x.strokeStyle = '#5a4630'; x.lineWidth = 10; x.strokeRect(8, 8, 752, 496);
  x.strokeStyle = 'rgba(90,70,48,.35)'; x.lineWidth = 1; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 512); x.stroke(); x.beginPath(); x.moveTo(0, i * 46); x.lineTo(768, i * 46); x.stroke(); }
  if (kind === 'sea') { x.fillStyle = '#9fc0cf'; x.fillRect(20, 20, 728, 472); x.fillStyle = '#d9c89a'; x.beginPath(); x.moveTo(20, 300); x.bezierCurveTo(200, 200, 300, 380, 460, 260); x.bezierCurveTo(600, 160, 680, 300, 748, 240); x.lineTo(748, 492); x.lineTo(20, 492); x.fill();
    x.strokeStyle = '#2b4a6b'; x.setLineDash([10, 8]); x.lineWidth = 3; x.beginPath(); x.moveTo(80, 120); x.lineTo(300, 180); x.lineTo(520, 110); x.lineTo(700, 170); x.stroke(); x.setLineDash([]); }
  else { x.fillStyle = '#b9c79a'; x.beginPath(); x.ellipse(380, 260, 280, 170, 0.2, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#3d6f9c'; x.lineWidth = 8; x.beginPath(); x.moveTo(60, 420); x.bezierCurveTo(250, 300, 420, 460, 720, 200); x.stroke();
    x.fillStyle = '#7a1220'; for (const [a, b] of [[200, 200], [420, 300], [560, 180]]) { x.fillRect(a - 8, b - 8, 16, 16); } }
  x.fillStyle = '#3a2a1a'; x.textAlign = 'center'; x.font = '700 34px Georgia, serif'; x.fillText(kind === 'sea' ? 'CHART OF THE COAST' : 'MAP OF THE FRONTIER', 384, 60);
  return T.tex;
}
function honorsTex(title, rows) {
  const T = canvasTex(640, 860), x = T.cx;
  x.fillStyle = '#2a1a12'; x.fillRect(0, 0, 640, 860); x.strokeStyle = '#d4af37'; x.lineWidth = 14; x.strokeRect(14, 14, 612, 832);
  x.fillStyle = '#e6c66a'; x.textAlign = 'center'; x.font = '700 52px Georgia, serif'; x.fillText(title, 320, 100);
  x.fillRect(160, 124, 320, 4); x.font = '600 36px Georgia, serif'; rows.forEach((r, i) => x.fillText(r, 320, 200 + i * 66));
  return T.tex;
}
function trophy(B, x, y, z, s = 1) {
  const cup = new THREE.CylinderGeometry(0.16 * s, 0.09 * s, 0.26 * s, 16); cup.translate(x, y + 0.25 * s, z); B.addGeo(cup, 'gold', false);
  const stem = new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.12 * s, 8); stem.translate(x, y + 0.06 * s, z); B.addGeo(stem, 'gold', false);
  B.box(x - 0.12 * s, y, z - 0.12 * s, x + 0.12 * s, y + 0.04 * s, z + 0.12 * s, 'woodDark', ncn);
}
function trophyCase(B, x, z, face, w = 2.0) {
  const along = face === 'e' || face === 'w', o = (face === 'e' || face === 'n') ? 1 : -1, d = 0.5;
  if (along) { B.box(x, FY, z - w / 2, x + o * d, FY + 2.3, z + w / 2, 'woodDark', nc); for (let k = 0; k < 3; k++) trophy(B, x + o * d / 2, FY + 0.45 + k * 0.62, z - w / 3 + (k % 2) * 0.3, 0.9); }
  else { B.box(x - w / 2, FY, z, x + w / 2, FY + 2.3, z + o * d, 'woodDark', nc); for (let k = 0; k < 3; k++) trophy(B, x - w / 3 + k * w / 3, FY + 0.6 + (k % 2) * 0.7, z + o * d / 2, 0.9); }
}
function bookshelf(B, x0, z0, x1, z1, along) {
  B.box(x0, FY, z0, x1, FY + 2.8, z1, 'walnut', { collide: true });
  const cols = ['#7a2a2a', '#2a4a7a', '#2f5a3a', '#6a5a2a', '#4a2a5a'];
  for (let k = 0; k < 4; k++) { const y = FY + 0.35 + k * 0.62;
    if (along === 'x') { for (let x = x0 + 0.1, i = 0; x < x1 - 0.15; x += 0.12, i++) B.box(x, y, z0 - 0.02, x + 0.08, y + 0.42 + ((i * 7) % 5) * 0.02, z1 + 0.02, cols[i % cols.length], ncn); }
    else { for (let z = z0 + 0.1, i = 0; z < z1 - 0.15; z += 0.12, i++) B.box(x0 - 0.02, y, z, x1 + 0.02, y + 0.42 + ((i * 7) % 5) * 0.02, z + 0.08, cols[i % cols.length], ncn); } }
}
function chair(B, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  B.box(x - 0.22, y + 0.44, z - 0.22, x + 0.22, y + 0.48, z + 0.22, 'woodDark', nc);
  const bx = x - s * 0.22, bz = z - c * 0.22;   // backrest behind the sitter (sitter faces +z at yaw 0)
  if (Math.abs(c) > 0.5) B.box(bx - 0.22, y + 0.48, bz - 0.02, bx + 0.22, y + 0.95, bz + 0.02, 'woodDark', nc); else B.box(bx - 0.02, y + 0.48, bz - 0.22, bx + 0.02, y + 0.95, bz + 0.22, 'woodDark', nc);
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) B.box(x + dx - 0.02, y, z + dz - 0.02, x + dx + 0.02, y + 0.44, z + dz + 0.02, 'woodDark', ncn);
  (B.autoSeats ||= []).push({ x, y: y + 0.46, z, yaw, room: null, kind: 'chair', id: null, taken: null, auto: true });   // every chair can be sat in
}
// threshold steps: from the grass (y = 0) up onto the raised interior slab
function threshold(B, x, z, axis, out) {
  for (let i = 0; i < 2; i++) { const y = FY * (i + 1) / 2, d0 = 0.0 + i * 0.45, d1 = d0 + 0.45;
    if (axis === 'z') B.box(x - 1.6, -0.3, out > 0 ? z + d0 : z - d1, x + 1.6, y, out > 0 ? z + d1 : z - d0, 'ashlar', { tag: 'floor', cast: false });
    else B.box(out > 0 ? x + d0 : x - d1, -0.3, z - 1.6, out > 0 ? x + d1 : x - d0, y, z + 1.6, 'ashlar', { tag: 'floor', cast: false });
  }
}

// ------------------------------------------------------------------ tiered lecture hall
// front = the wall holding the chalkboard ('n','s','e','w'); tiers rise away from the front, every seat facing it
export function lectureHall(B, R, front, o = {}) {
  const along = front === 'n' || front === 's', f = (front === 'n' || front === 'w') ? -1 : 1, dir = -f;
  const a0 = along ? R.z0 : R.x0, a1 = along ? R.z1 : R.x1, b0 = along ? R.x0 : R.z0, b1 = along ? R.x1 : R.z1, bm = (b0 + b1) / 2;
  const frontA = f < 0 ? a0 : a1;
  const box = (p0, q0, p1, q1, y0, y1, m, op) => along ? B.box(q0, y0, p0, q1, y1, p1, m, op) : B.box(p0, y0, q0, p1, y1, q1, m, op);
  const put = (p, q, fn) => along ? fn(q, p) : fn(p, q);
  const face = { n: 's', s: 'n', w: 'e', e: 'w' }[front];
  box(Math.min(a0, a1), b0, Math.max(a0, a1), b1, -0.4, FY, 'woodFloor', { tag: 'floor', cast: false });
  // dais
  const dA0 = Math.min(frontA, frontA + dir * 3.2), dA1 = Math.max(frontA, frontA + dir * 3.2);
  box(dA0, b0 + 0.2, dA1, b1 - 0.2, FY, FY + 0.3, 'wood', { tag: 'floor' });
  const bw = Math.min(6.0, (b1 - b0) * 0.5), wallOff = f < 0 ? 0.06 : -0.06;
  const BD = canvasTex(1024, 480);
  const boardT = o.board || ['LECTURE', 'Read the chapter before class', 'Questions at the end'];
  const px = BD.cx; px.fillStyle = '#1f2d26'; px.fillRect(0, 0, 1024, 480); px.strokeStyle = '#6b4a2a'; px.lineWidth = 18; px.strokeRect(9, 9, 1006, 462);
  px.fillStyle = '#f1efe4'; px.textAlign = 'left'; boardT.forEach((t, i) => { px.font = i ? '34px Georgia, serif' : '700 44px Georgia, serif'; px.fillText(t, 50, 80 + i * 76); });
  put(frontA + wallOff, bm - bw * 0.18, (x, z) => { const t = 0.04; if (along) B.box(x - bw / 2 - 0.1, FY + 0.9, z - t, x + bw / 2 + 0.1, FY + 3.8, z + t, 'woodDark', ncn); else B.box(x - t, FY + 0.9, z - bw / 2 - 0.1, x + t, FY + 3.8, z + bw / 2 + 0.1, 'woodDark', ncn); });
  put(frontA + wallOff * 1.8, bm - bw * 0.18, (x, z) => plane(B, BD.tex, bw, bw * 480 / 1024, x, FY + 2.35, z, FACE_RY[face]));
  const SC = canvasTex(512, 320), sx2 = SC.cx; sx2.fillStyle = '#e9eef5'; sx2.fillRect(0, 0, 512, 320); sx2.fillStyle = '#1f3a6e'; sx2.fillRect(0, 0, 512, 54); sx2.fillStyle = '#fff'; sx2.font = '700 30px Georgia, serif'; sx2.textAlign = 'center'; sx2.fillText(o.screenTitle || 'LECTURE SLIDES', 256, 38);
  sx2.fillStyle = '#223'; sx2.font = '26px Georgia, serif'; sx2.textAlign = 'left'; (o.slides || ['I.  The question', 'II. The evidence', 'III. The argument', 'IV.  Conclusions']).forEach((t, i) => sx2.fillText(t, 40, 110 + i * 50));
  put(frontA + wallOff * 1.8, bm + bw * 0.55, (x, z) => { if (along) B.box(x - 1.3, FY + 1.3, z - 0.03, x + 1.3, FY + 3.2, z + 0.03, 'black', ncn); else B.box(x - 0.03, FY + 1.3, z - 1.3, x + 0.03, FY + 3.2, z + 1.3, 'black', ncn); plane(B, SC.tex, 2.4, 1.5, x + (along ? 0 : wallOff), FY + 2.25, z + (along ? wallOff : 0), FACE_RY[face], { glow: true }); });
  // lectern and instructor's desk on the dais
  const lectern = {};
  put(frontA + dir * 1.6, bm - bw * 0.18, (x, z) => { B.box(x - 0.3, FY + 0.3, z - 0.22, x + 0.3, FY + 1.15, z + 0.22, 'walnut', nc); B.box(x - 0.4, FY + 1.15, z - 0.3, x + 0.4, FY + 1.22, z + 0.3, 'woodDark', ncn); lectern.x = x; lectern.z = z; });
  put(frontA + dir * 2.2, bm + bw * 0.5, (x, z) => { B.box(x - 0.8, FY + 0.3, z - 0.4, x + 0.8, FY + 1.05, z + 0.4, 'woodDark', nc); });
  // overhead projector on a table, aimed at the screen
  put(frontA + dir * 4.2, bm + bw * 0.55, (x, z) => { B.box(x - 0.35, FY, z - 0.3, x + 0.35, FY + 0.8, z + 0.3, 'iron', ncn); B.box(x - 0.2, FY + 0.8, z - 0.18, x + 0.2, FY + 1.0, z + 0.18, 'black', ncn); });
  // tiered rows
  const seats = [], rows = o.rows || 3;
  // JAP-60: the tiered rows must stay inside the hall's back wall; in the shallow Naval Academy halls the fixed 1.9 m rows
  // ran out through the corridor wall and their 0.46-0.8 m tiers blocked the wing corridor and the entrance.
  const backWallA = f < 0 ? a1 : a0;
  const avail = Math.abs(backWallA - frontA) - 3.6 - 0.35;
  const tierD = Math.max(0.3, Math.min(1.9, avail / rows));
  const seatYaw = { n: Math.PI, s: 0, w: Math.PI / 2, e: -Math.PI / 2 }[front];
  for (let r = 0; r < rows; r++) {
    const t0 = frontA + dir * (3.6 + r * tierD), t1 = t0 + dir * tierD, y = FY + r * 0.34;
    box(Math.min(t0, t1), b0 + 0.15, Math.max(t0, t1), b1 - 0.15, 0, y + 0.001, 'wood', { tag: 'floor', cast: false });
    if (r > 0) box(t0 - 0.02, b0 + 0.15, t0 + 0.02, b1 - 0.15, 0, y, 'woodDark', ncn);
    const a = t0 + dir * tierD * 0.62;
    const n = Math.max(2, Math.floor((b1 - b0 - 1.6) / 1.5));
    for (let k = 0; k < n; k++) { const q = b0 + 0.9 + (k + 0.5) * ((b1 - b0 - 1.8) / n);
      if (Math.abs(q - bm) < 0.55 && k > 0) continue;   // centre aisle
      const dA = a - dir * 0.55;
      put(dA, q, (x, z) => { if (along) B.box(x - 0.6, y + 0.72, z - 0.2, x + 0.6, y + 0.76, z + 0.2, 'wood', nc); else B.box(x - 0.2, y + 0.72, z - 0.6, x + 0.2, y + 0.76, z + 0.6, 'wood', nc); });
      put(a, q, (x, z) => { chair(B, x, y, z, seatYaw); seats.push({ x, y: y + 0.46, foot: y, z, yaw: seatYaw, kind: 'lecture', taken: null }); });
    }
  }
  // wall dressing: portraits, maps, honors
  const seed = o.seed || 1;
  put((a0 + a1) / 2, b0 + 0.04, (x, z) => { framed(B, portraitTex(seed, o.portrait || 'PROFESSOR'), 0.8, 1.1, x, FY + 2.8, z, along ? 's' : 'e', 'walnut'); });
  put((a0 + a1) / 2 + 2.2, b1 - 0.04, (x, z) => { framed(B, mapTex(o.sea ? 'sea' : 'land'), 1.5, 1.0, x, FY + 2.8, z, along ? 'n' : 'w', 'walnut'); });
  put(frontA + dir * 1.2, b0 + 0.04, (x, z) => framed(B, honorsTex('THE ACADEMY', ['Study', 'Discipline', 'Service']), 1.0, 1.35, x, FY + 2.7, z, along ? 's' : 'e', 'walnut'));
  put((a0 + a1) / 2, bm, (x, z) => B.light(x, R.h - 0.7, z, 0xfff1dc, 26, 18, o.roomKey || null));
  if (o.roomKey) B.room(o.roomKey, o.name || 'Lecture Hall', o.sub || '', R.x0, R.z0, R.x1, R.z1, -1, R.h, { indoor: true, reverb: 0.5, surface: 'wood', pri: 6 });
  const backA = f < 0 ? a1 : a0;
  return { seats, lectern, front, board: BD, doorA: backA, bm, R };
}

// ------------------------------------------------------------------ press briefing room
// back = the wall behind the podium
export function pressRoom(B, R, back, o = {}) {
  const along = back === 'n' || back === 's', f = (back === 'n' || back === 'w') ? -1 : 1, dir = -f;
  const a0 = along ? R.z0 : R.x0, a1 = along ? R.z1 : R.x1, bm = along ? (R.x0 + R.x1) / 2 : (R.z0 + R.z1) / 2;
  const backA = f < 0 ? a0 : a1;
  const put = (p, q, fn) => along ? fn(q, p) : fn(p, q);
  B.box(R.x0, -0.4, R.z0, R.x1, FY, R.z1, 'woodFloor', { tag: 'floor', cast: false });
  // backdrop: its face looks toward the press (the direction 'back' points away from), so the text reads correctly
  const BGT = plaqueTex([o.line1 || 'PRESS BRIEFING ROOM', o.line2 || 'OFFICE OF THE HEAD OF STATE'], { w: 1536, h: 900, bg: o.bg || '#1b2440' });
  (o.paint ||= []).push(BGT);
  const bgw = Math.min(6.4, (along ? R.x1 - R.x0 : R.z1 - R.z0) - 1.2);
  put(backA + (f < 0 ? 0.08 : -0.08), bm, (x, z) => plane(B, BGT.tex, bgw, bgw * 900 / 1536 * 0.8, x, FY + 3.0, z, FACE_RY[back]));
  for (const s of [-1, 1]) put(backA + (f < 0 ? 0.3 : -0.3), bm + s * (bgw / 2 + 0.8), (x, z) => { const p = new THREE.CylinderGeometry(0.035, 0.035, 4.2, 8); p.translate(x, FY + 2.1, z); B.addGeo(p, 'gold', false); (o.flags ||= []).push({ x, z, h: 4.0, w: 1.2, kind: 'nation' }); });
  // dais and podium
  if (along) B.box(R.x0 + 0.3, 0, Math.min(backA, backA + dir * 3.6), R.x1 - 0.3, FY + 0.25, Math.max(backA, backA + dir * 3.6), 'wood', { tag: 'floor' });
  else B.box(Math.min(backA, backA + dir * 3.6), 0, R.z0 + 0.3, Math.max(backA, backA + dir * 3.6), FY + 0.25, R.z1 - 0.3, 'wood', { tag: 'floor' });
  const pod = {};
  put(backA + dir * 2.0, bm, (x, z) => { B.box(x - 0.42, FY + 0.25, z - 0.32, x + 0.42, FY + 1.3, z + 0.32, 'walnut', nc); B.box(x - 0.5, FY + 1.3, z - 0.38, x + 0.5, FY + 1.38, z + 0.38, 'woodDark', ncn);
    for (const s of [-1, 1]) { const m = new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6); m.rotateX(dir * (along ? 0.5 : 0)); m.rotateZ(dir * (along ? 0 : -0.5)); m.translate(x + s * 0.16, FY + 1.55, z); B.addGeo(m, 'black', false); }
    const seal = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24); if (along) { seal.rotateX(Math.PI / 2); seal.translate(x, FY + 0.85, z + dir * 0.33); } else { seal.rotateZ(Math.PI / 2); seal.translate(x + dir * 0.33, FY + 0.85, z); } B.addGeo(seal, 'gold', false);
    B.phys.addBox(x - 0.5, 0, z - 0.4, x + 0.5, FY + 1.38, z + 0.4, 'podium'); pod.x = x; pod.z = z; });
  // press seating rows facing the podium
  const seats = [], pressYaw = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[back];
  const rows = o.rows || 4;
  for (let r = 0; r < rows; r++) { const a = backA + dir * (4.6 + r * 1.25);
    for (let k = -3; k <= 3; k++) { if (k === 0) continue; const q = bm + k * 0.95; if (along ? (q < R.x0 + 0.7 || q > R.x1 - 0.7) : (q < R.z0 + 0.7 || q > R.z1 - 0.7)) continue;
      put(a, q, (x, z) => { chair(B, x, FY, z, pressYaw); seats.push({ x, y: FY + 0.46, z, yaw: pressYaw, kind: 'chair', taken: null }); }); } }
  const cams = [];
  const camA = backA + dir * (4.6 + rows * 1.25 + 0.4);
  for (const s of [-1, 1]) put(Math.min(Math.max(camA, Math.min(a0, a1) + 0.8), Math.max(a0, a1) - 0.8), bm + s * 2.6, (x, z) => {
    for (let k = 0; k < 3; k++) { const lg = new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6); lg.rotateZ(0.25); lg.rotateY(k * 2.1); lg.translate(x, FY + 0.7, z); B.addGeo(lg, 'iron', false); }
    B.box(x - 0.16, FY + 1.35, z - 0.24, x + 0.16, FY + 1.62, z + 0.24, 'black', ncn); cams.push({ x, z }); });
  put((a0 + a1) / 2, bm + (along ? (R.x1 - R.x0) / 2 - 0.06 : (R.z1 - R.z0) / 2 - 0.06), (x, z) => framed(B, portraitTex(5, 'THE PRESS CORPS'), 0.8, 1.1, x, FY + 2.8, z, along ? 'n' : 'w', 'walnut'));
  put((a0 + a1) / 2, bm, (x, z) => B.light(x, R.h - 0.7, z, 0xfff4e0, 30, 18, o.roomKey || null));
  if (o.roomKey) B.room(o.roomKey, o.name || 'The Press Briefing Room', o.sub || '', R.x0, R.z0, R.x1, R.z1, -1, R.h, { indoor: true, reverb: 0.45, surface: 'wood', pri: 6 });
  B.spot({ kind: o.spotKind, x: pod.x, y: FY + 1.2, z: pod.z + dir * (along ? 0.9 : 0), ...(along ? {} : { x: pod.x + dir * 0.9, z: pod.z }), r: 2.0, label: 'Hold a Press Briefing' });
  const lec = { x: pod.x - (along ? 0 : dir * 0.7), z: pod.z - (along ? dir * 0.7 : 0), yaw: pressYaw };
  return { pod, seats, cams, lec, back, R };
}

// ------------------------------------------------------------------ library with the Ribbon Registry desk
export function library(B, R, o = {}) {
  B.box(R.x0, -0.4, R.z0, R.x1, FY, R.z1, 'woodFloor', { tag: 'floor', cast: false });
  const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  bookshelf(B, R.x0 + 0.05, R.z0 + 0.6, R.x0 + 0.45, R.z1 - 0.6, 'z');
  bookshelf(B, R.x1 - 0.45, R.z0 + 0.6, R.x1 - 0.05, R.z1 - 0.6, 'z');
  // reading tables
  for (const dz of [-2.6, 2.6]) { const z = cz + dz; if (z < R.z0 + 1.2 || z > R.z1 - 1.2) continue;
    B.box(cx - 1.3, FY, z - 0.55, cx + 1.3, FY + 0.76, z + 0.55, 'wood', nc);
    for (const s of [-1, 1]) chair(B, cx + s * 0.6, FY, z + (dz < 0 ? -1.0 : 1.0), dz < 0 ? 0 : Math.PI); }
  // the Ribbon Registry desk and its open ledger
  const rz = o.deskZ ?? cz, rx = o.deskX ?? cx;
  B.box(rx - 1.1, FY, rz - 0.5, rx + 1.1, FY + 1.0, rz + 0.5, 'walnut', nc);
  B.box(rx - 0.45, FY + 1.0, rz - 0.3, rx + 0.45, FY + 1.04, rz + 0.3, 'white', ncn);
  const LG = canvasTex(512, 320), lx = LG.cx; lx.fillStyle = '#f4ecd8'; lx.fillRect(0, 0, 512, 320); lx.strokeStyle = '#b8a57a'; for (let i = 1; i < 9; i++) { lx.beginPath(); lx.moveTo(20, i * 34); lx.lineTo(492, i * 34); lx.stroke(); } lx.strokeStyle = '#a33'; lx.beginPath(); lx.moveTo(256, 0); lx.lineTo(256, 320); lx.stroke();
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshStandardMaterial({ map: LG.tex, roughness: 0.9 })); lm.rotation.x = -Math.PI / 2; lm.position.set(rx, FY + 1.045, rz); B.extra.push(lm);
  framed(B, plaqueTex([o.libName || 'ACADEMY LIBRARY', 'THE RIBBON REGISTRY'], { w: 1536, h: 330, bg: '#2a2116' }), 3.2, 0.7, cx, FY + 3.6, o.signZ ?? (R.z0 + 0.06), o.signFace || 's', 'gold');
  (o.paint ||= []).push();
  framed(B, honorsTex('THE RIBBON REGISTRY', ['Recorded competitions', 'Recorded service', 'See the ledger']), 1.4, 1.9, R.x0 + 0.5, FY + 3.3, cz, 'e', 'walnut');
  trophyCase(B, R.x1 - 0.5, R.z1 - 1.4, 'w', 1.6);
  B.light(cx, R.h - 0.7, cz, 0xffe9c8, 24, 18, o.roomKey || null);
  if (o.roomKey) B.room(o.roomKey, o.name || 'The Academy Library', o.sub || 'The Ribbon Registry', R.x0, R.z0, R.x1, R.z1, -1, R.h, { indoor: true, reverb: 0.5, surface: 'wood', pri: 6 });
  B.spot({ kind: o.spotKind, x: rx, y: FY + 1.1, z: rz + 1.1, r: 1.9, label: 'The Ribbon Registry: browse the ribbons and awards' });
  return { desk: { x: rx, z: rz }, R };
}

// ------------------------------------------------------------------ gallery corridor dressing
function galleryDress(B, x0, x1, z0, z1, o = {}) {
  const seed = o.seed || 1, cz = (z0 + z1) / 2;
  let k = 0;
  for (let x = x0 + 1.6; x < x1 - 1.2; x += 3.0, k++) {
    if (o.skip && o.skip(x)) continue;
    framed(B, k % 2 ? mapTex(o.sea ? 'sea' : 'land') : portraitTex(seed + k, ['COMMANDANT', 'PROFESSOR', 'GENERAL', 'ADMIRAL'][k % 4]), k % 2 ? 1.5 : 0.8, 1.1, x, FY + 2.8, z0 + 0.04, 's', 'walnut');
  }
  for (const x of [x0 + 3.0, x1 - 3.0]) if (!(o.skipBack && o.skipBack(x))) framed(B, honorsTex('THE ACADEMY', ['Duty', 'Honor', 'Service']), 1.3, 1.8, x, FY + 2.7, z1 - 0.04, 'n', 'walnut');
  trophyCase(B, (x0 + x1) / 2 + 5.5, z1 - 0.55, 'n', 1.8);
  B.light((x0 + x1) / 2, 4.8, cz, 0xffe2b8, 16, 16, null);
}
function shellBox(B, W, wall, roof, sides = {}) {
  const T = 0.4;
  B.box(W.x0, -0.4, W.z0, W.x1, FY, W.z1, 'woodFloor', { tag: 'floor', cast: false });
  B.box(W.x0 - 0.3, -0.5, W.z0 - 0.3, W.x1 + 0.3, 0.0, W.z1 + 0.3, 'ashlar', { tag: 'floor', cast: false });
  B.box(W.x0, W.h, W.z0, W.x1, W.h + 0.3, W.z1, 'ceiling', ncn);
  B.box(W.x0 - 0.4, W.h + 0.3, W.z0 - 0.4, W.x1 + 0.4, W.h + 0.9, W.z1 + 0.4, roof, ncn);
  const H = W.h + 0.6;
  B.wallX(W.x0, W.x1, W.z0 + T / 2, 0, H, T, wall, sides.n || []);
  B.wallX(W.x0, W.x1, W.z1 - T / 2, 0, H, T, wall, sides.s || []);
  B.wallZ(W.z0, W.z1, W.x0 + T / 2, 0, H, T, wall, sides.w || []);
  B.wallZ(W.z0, W.z1, W.x1 - T / 2, 0, H, T, wall, sides.e || []);
}

// ------------------------------------------------------------------ Military College wing (north of the Command Building)
export function buildCollegeWing(B, out) {
  const W = MC_WING, paint = [], T = 0.3;
  out.showcase = out.showcase || {};
  shellBox(B, W, 'marbleWall', 'roofSlate', { s: [{ at: W.door, w: 2.4, h: 3.4 }] });
  threshold(B, W.door, W.z1, 'z', 1);
  // south gallery corridor z -203.4..-200.0, rooms north of it
  B.wallX(W.x0 + 0.4, W.x1 - 0.4, -203.4, 0, W.h, T, 'plaster', [{ at: 672.2, w: 2.0, h: 3.0 }, { at: 684.0, w: 2.0, h: 3.0 }]);
  B.wallZ(-217.0, -203.4, 678.2, 0, W.h, T, 'plaster');
  galleryDress(B, W.x0 + 0.4, W.x1 - 0.4, -203.4, -199.8, { seed: 2, skip: (x) => Math.abs(x - W.door) < 2.0 });
  B.room('co:gallery', 'The Command Gallery', 'The Military College \u00b7 portraits, trophies and the rolls of honor', W.x0, -203.4, W.x1, W.z1, -1, W.h, { indoor: true, reverb: 0.5, surface: 'marble', pri: 5 });
  const press = pressRoom(B, { x0: 678.35, x1: W.x1 - 0.4, z0: W.z0 + 0.4, z1: -203.55, h: W.h }, 'n', { paint, flags: out.flags, spotKind: 'as:press:college', roomKey: 'co:press', name: 'The Press Briefing Room', sub: "The Military College \u00b7 the Commander-in-Chief's press room", bg: '#3a1220' });
  const lib = library(B, { x0: W.x0 + 0.4, x1: 678.05, z0: W.z0 + 0.4, z1: -203.55, h: W.h }, { paint, spotKind: 'as:registry:college', roomKey: 'co:library', name: 'The Military College Library', sub: 'The Ribbon Registry', libName: 'MILITARY COLLEGE LIBRARY' });
  for (const [x, z, t] of [[672.2, -203.2, 'LIBRARY \u00b7 RIBBON REGISTRY'], [684.0, -203.2, 'PRESS BRIEFING ROOM']]) plane(B, signTexture([t], { w: 1024, h: 160, bg: '#2a2116', fg: '#e8cf96', size: 64 }), 2.4, 0.38, x, FY + 3.35, z, 0);
  out.showcase.college = { press, lib, paint };
  out.showcasePaint = (out.showcasePaint || []).concat(paint);
  return out.showcase.college;
}

// ------------------------------------------------------------------ Naval Academy wing
export function buildNavalWing(B, out) {
  const W = NA_WING, paint = [], T = 0.3, cx = W.cx;
  out.showcase = out.showcase || {};
  shellBox(B, W, 'ashlar', 'roofSlate', { s: [{ at: cx, w: 3.0, h: 3.8 }], n: [{ at: cx, w: 2.2, h: 3.2 }] });
  threshold(B, cx, W.z1, 'z', 1);
  for (const sx of [-1, 1]) B.column(cx + sx * 2.6, W.z1 + 1.4, 0, 5.2, 0.36, 'ashlar');
  B.box(cx - 3.6, 5.2, W.z1 - 0.1, cx + 3.6, 5.8, W.z1 + 2.2, 'ashlar', ncn);
  const PT = plaqueTex(['NAVAL ACADEMY', 'SCHOOL, LIBRARY & PRESS WING'], { w: 1536, h: 330, bg: '#14213d' }); paint.push(PT);
  framed(B, PT.tex, 5.2, 1.1, cx, 4.6, W.z1 + 0.02, 's', 'brass');
  const c0 = cx - 2.2, c1 = cx + 2.2;
  B.wallZ(W.z0 + 0.4, W.z1 - 0.4, c0 - 0.15, 0, W.h, T, 'plaster', [{ at: -97.5, w: 2.0, h: 3.0 }, { at: -81.5, w: 2.0, h: 3.0 }]);
  B.wallZ(W.z0 + 0.4, W.z1 - 0.4, c1 + 0.15, 0, W.h, T, 'plaster', [{ at: -97.5, w: 2.0, h: 3.0 }, { at: -81.5, w: 2.0, h: 3.0 }]);
  B.wallX(W.x0 + 0.4, c0, -89.2, 0, W.h, T, 'plaster');
  B.wallX(c1, W.x1 - 0.4, -89.2, 0, W.h, T, 'plaster');
  for (const z of [-103, -93, -84, -76]) framed(B, portraitTex(Math.round(-z), 'COMMODORE'), 0.8, 1.1, c0 + 0.02, FY + 2.9, z, 'e', 'brass');
  for (const z of [-100, -86]) framed(B, mapTex('sea'), 1.5, 1.1, c1 - 0.02, FY + 2.9, z, 'w', 'brass');
  trophyCase(B, c1 - 0.55, -78.5, 'w', 1.8);
  B.light(cx, W.h - 0.7, -89, 0xffe2b8, 18, 16, null);
  B.room('na:corr', 'The Naval Academy School Wing', 'Lecture halls, the Library and the Press Briefing Room', c0, W.z0, c1, W.z1, -1, W.h, { indoor: true, reverb: 0.5, surface: 'wood', pri: 5 });
  const halls = {};
  halls.nav = lectureHall(B, { x0: W.x0 + 0.4, x1: c0 - 0.3, z0: -89.05, z1: W.z1 - 0.4, h: W.h }, 'w', { seed: 11, sea: true, roomKey: 'na:nav', name: 'The ' + NA_LECTURES[0].name, sub: 'The Naval Academy \u00b7 ' + NA_LECTURES[0].sub, board: NA_LECTURES[0].board });
  halls.hist = lectureHall(B, { x0: W.x0 + 0.4, x1: c0 - 0.3, z0: W.z0 + 0.4, z1: -89.35, h: W.h }, 'w', { seed: 17, sea: true, roomKey: 'na:hist', name: 'The ' + NA_LECTURES[1].name, sub: 'The Naval Academy \u00b7 ' + NA_LECTURES[1].sub, board: NA_LECTURES[1].board });
  const lib = library(B, { x0: c1 + 0.3, x1: W.x1 - 0.4, z0: W.z0 + 0.4, z1: -89.35, h: W.h }, { paint, spotKind: 'as:registry:naval', roomKey: 'na:library', name: 'The Naval Academy Library', sub: 'The Ribbon Registry', libName: 'NAVAL ACADEMY LIBRARY' });
  const press = pressRoom(B, { x0: c1 + 0.3, x1: W.x1 - 0.4, z0: -89.05, z1: W.z1 - 0.4, h: W.h }, 's', { paint, flags: out.flags, spotKind: 'as:press:naval', roomKey: 'na:press', name: 'The Press Briefing Room', sub: "The Naval Academy \u00b7 the Supreme Admiral's press room", rows: 3 });
  out.showcase.naval = { press, lib, halls, paint };
  out.showcasePaint = (out.showcasePaint || []).concat(paint);
  out.navalWingHalls = halls;
  B.spot({ kind: 'as:navalWing', x: cx, y: 1.1, z: W.z1 + 3.4, r: 2.6, label: 'The Naval Academy School Wing: lecture halls, library and press room' });
  return out.showcase.naval;
}

// ------------------------------------------------------------------ Esopus University
export function buildUniversity(B, out) {
  const W = UNI, paint = [], T = 0.3, cx = W.cx;
  out.showcase = out.showcase || {};
  shellBox(B, W, 'ashlar', 'roofSlate', { s: [{ at: cx, w: 3.2, h: 4.0 }] });
  threshold(B, cx, W.z1, 'z', 1);
  B.box(cx - 4, -0.3, W.z1, cx + 4, 0.03, -7.6, 'gravel', { tag: 'walk', cast: false });
  for (const sx of [-1, 1]) B.column(cx + sx * 3.0, W.z1 + 1.6, 0, 5.6, 0.4, 'ashlar');
  B.box(cx - 4.2, 5.6, W.z1 - 0.1, cx + 4.2, 6.3, W.z1 + 2.4, 'ashlar', ncn);
  const PT = plaqueTex(['ESOPUS UNIVERSITY', 'LECTURE HALLS & LIBRARY'], { w: 1536, h: 330, bg: '#1f3a2a' }); paint.push(PT);
  framed(B, PT.tex, 5.6, 1.2, cx, 5.0, W.z1 + 0.02, 's', 'brass');
  const c0 = cx - 2.4, c1 = cx + 2.4;
  B.wallZ(W.z0 + 0.4, W.z1 - 0.4, c0 - 0.15, 0, W.h, T, 'plaster', [{ at: -52.5, w: 2.0, h: 3.0 }, { at: -38.0, w: 2.0, h: 3.0 }]);
  B.wallZ(W.z0 + 0.4, W.z1 - 0.4, c1 + 0.15, 0, W.h, T, 'plaster', [{ at: -52.5, w: 2.0, h: 3.0 }, { at: -45.0, w: 2.0, h: 3.0 }, { at: -38.0, w: 2.0, h: 3.0 }]);
  B.wallX(W.x0 + 0.4, c0, -45.0, 0, W.h, T, 'plaster');
  B.wallX(c1, W.x1 - 0.4, -45.0, 0, W.h, T, 'plaster');
  for (const z of [-57, -48, -41, -33]) framed(B, portraitTex(Math.round(-z) + 40, 'PROFESSOR'), 0.8, 1.1, c0 + 0.02, FY + 2.9, z, 'e', 'walnut');
  for (const z of [-55, -35]) framed(B, mapTex('land'), 1.5, 1.1, c1 - 0.02, FY + 2.9, z, 'w', 'walnut');
  B.light(cx, W.h - 0.7, -45, 0xffe2b8, 18, 20, null);
  B.room('uni:corr', 'Esopus University', 'The lecture hall corridor', c0, W.z0, c1, W.z1, -1, W.h, { indoor: true, reverb: 0.5, surface: 'wood', pri: 5 });
  const halls = {};
  const L = UNI_LECTURES;
  halls.law = lectureHall(B, { x0: W.x0 + 0.4, x1: c0 - 0.3, z0: -44.85, z1: W.z1 - 0.4, h: W.h }, 'w', { seed: 31, roomKey: 'uni:law', name: 'The ' + L[0].name, sub: 'Esopus University \u00b7 ' + L[0].sub, board: L[0].board });
  halls.hist = lectureHall(B, { x0: W.x0 + 0.4, x1: c0 - 0.3, z0: W.z0 + 0.4, z1: -45.15, h: W.h }, 'w', { seed: 32, roomKey: 'uni:hist', name: 'The ' + L[1].name, sub: 'Esopus University \u00b7 ' + L[1].sub, board: L[1].board });
  halls.econ = lectureHall(B, { x0: c1 + 0.3, x1: W.x1 - 0.4, z0: -44.85, z1: W.z1 - 0.4, h: W.h }, 'e', { seed: 33, roomKey: 'uni:econ', name: 'The ' + L[2].name, sub: 'Esopus University \u00b7 ' + L[2].sub, board: L[2].board });
  halls.nat = lectureHall(B, { x0: c1 + 0.3, x1: W.x1 - 0.4, z0: W.z0 + 0.4, z1: -45.15, h: W.h }, 'e', { seed: 34, roomKey: 'uni:nat', name: 'The ' + L[3].name, sub: 'Esopus University \u00b7 ' + L[3].sub, board: L[3].board });
  out.showcase.uni = { halls, paint };
  out.showcasePaint = (out.showcasePaint || []).concat(paint);
  B.spot({ kind: 'as:uni', x: cx, y: 1.1, z: W.z1 + 3.6, r: 2.8, label: 'Esopus University: the lecture halls' });
  return out.showcase.uni;
}


// JAP-60: lift the Military College Command Building and Naval Academy Admiralty Building floors above the grass plane.
export const RAISED_FLOORS = [
  { key: 'cmd:s', x0: 655.2, x1: 689.6, z0: -172.2, z1: -144.2, mat: 'woodFloor' },
  { key: 'cmd:n', x0: 666.8, x1: 689.6, z0: -199.6, z1: -171.8, mat: 'marble' },
  { key: 'adm', x0: 773.2, x1: 786.6, z0: -184.6, z1: -156.0, mat: 'woodFloor' },
];
export const THRESHOLDS = [
  { x: 672.4, z: -144.2, axis: 'z', out: 1 },
  { x: 678.2, z: -199.6, axis: 'z', out: -1 },
  { x: 666.8, z: -186.0, axis: 'x', out: -1 },
  { x: 780.0, z: -156.0, axis: 'z', out: 1 },
  { x: 780.0, z: -184.6, axis: 'z', out: -1 },
  { x: 786.6, z: -160.2, axis: 'x', out: 1 },
];
export function raiseAcademyFloors(B, out) {
  for (const F of RAISED_FLOORS) B.box(F.x0 + 0.02, 0.0, F.z0 + 0.02, F.x1 - 0.02, FLOOR_Y, F.z1 - 0.02, F.mat, { tag: 'floor', cast: false });
  for (const t of THRESHOLDS) threshold(B, t.x, t.z, t.axis, t.out);
  out.raisedAcademyFloors = RAISED_FLOORS.map((f) => f.key);
}
export function paintShowcaseNation(out, nation) {
  for (const p of out?.showcasePaint || []) { try { p.paint(nation); } catch (e) { /* */ } }
}
export function buildShowcase(B, out) {
  out.showcase = out.showcase || {};
  try { buildCollegeWing(B, out); } catch (e) { console.warn('college wing', e); }
  try { buildNavalWing(B, out); } catch (e) { console.warn('naval wing', e); }
  try { buildUniversity(B, out); } catch (e) { console.warn('university', e); }
  try { raiseAcademyFloors(B, out); } catch (e) { console.warn('raised floors', e); }
  return out.showcase;
}
