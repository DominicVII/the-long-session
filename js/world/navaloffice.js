// JAP-57: the Sovereign Supreme Admiral's Office at the Naval Academy, in the Admiralty Building on the west lawn beside the
// academic hall. buildNavalSuite is the earlier suite built off the map; it is kept only so that a career saved inside it
// comes back out.
import * as THREE from 'three';
import { signTexture, G as FURN } from './furniture.js';
import { hangDoors, sash, fitSign } from './collegeoffice.js';
import { chainBoard } from './chainboard.js';

export const SUITE = { x: -5300, z: -3400 };
export const OFFICE = { x0: -5318, x1: -5282, z0: -3426, z1: -3404, h: 8.5 };
export const VEST = { x0: -5304.5, x1: -5295.5, z0: -3404, z1: -3397.5, h: 5 };
// the doorway on the grounds: the west end wall of the academic hall (hall x0 = 790, z -184..-160)
export const DOOR = { x: 790, z: -172, porch: 784.2 };
// JAP-58: the old porch clearance plus the standalone Admiralty Building and its steps on the west lawn
export const navalOfficeClear = (x, z) => (x > DOOR.porch - 4 && x < DOOR.x + 1 && z > DOOR.z - 4.5 && z < DOOR.z + 4.5) || (x > 771.6 && x < 788.2 && z > -186.2 && z < -150.4);
// furniture anchors (read by game/navaloffice.js)
export const DESK = { x: SUITE.x, z: OFFICE.z0 + 4.8 };
export const CHAIR = { x: SUITE.x, y: 0.82, z: OFFICE.z0 + 3.2, yaw: Math.PI, foot: 0.32, kind: 'desk', taken: null };
export const CHART = { x: SUITE.x - 10.2, z: OFFICE.z0 + 12.5 };
export const REGALIA = { x: SUITE.x + 10.4, z: OFFICE.z0 + 16.6 };

const nc = { collide: false }, ncn = { collide: false, cast: false };
function mat(M, k, o) { if (!M[k]) { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = 1; m.name = k; M[k] = m; } return k; }
function plane(B, tex, w, h, x, y, z, ry = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.8, side: THREE.DoubleSide, emissive: o.glow ? 0xffffff : 0x000000, emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ? (o.glowI ?? 0.55) : 0 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = o.zone || 'out'; B.extra.push(m); return m;
}
export function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, cx: c.getContext('2d'), tex: t, w, h }; }

function star(x, cx, cy, r, fill) {
  x.fillStyle = fill; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
  x.closePath(); x.fill();
}
// the Seven-Star Admiral banner: navy field, gold border, seven gold stars (never five), the Roman VII crest
function nationMonogram(name) {
  const raw = String(name || 'The Republic').trim();
  const cleaned = raw.replace(/^(the\s+)?(republic|kingdom|empire|commonwealth|dominion|federation|principality|duchy|grand duchy|free state|state)\s+of\s+/i, '').trim() || raw;
  const words = cleaned.split(/[\s\-']+/).filter((w) => w && !/^(of|the|and|de|la|du|des)$/i.test(w));
  if (words.length >= 2) return words.slice(0, 4).map((w) => w[0].toUpperCase()).join(' · ');
  const w = (words[0] || raw).replace(/[^A-Za-z]/g, '').toUpperCase();
  return (w.length >= 3 ? w.slice(0, 3) : w || 'R').split('').join(' · ');
}
function bannerTex(nation = '') { return bannerCanvas(nation).tex; }
function bannerCanvas(nation = '') {
  const T = canvasTex(256, 640), x = T.cx;
  x.fillStyle = '#101a33'; x.fillRect(0, 0, 256, 640);
  x.fillStyle = '#d4af37'; x.fillRect(0, 0, 256, 22); x.fillRect(0, 560, 256, 18); x.fillRect(10, 0, 8, 560); x.fillRect(238, 0, 8, 560);
  x.fillStyle = '#101a33'; x.beginPath(); x.moveTo(0, 578); x.lineTo(128, 640); x.lineTo(256, 578); x.lineTo(256, 640); x.lineTo(0, 640); x.fill();
  x.fillStyle = '#d4af37'; x.beginPath(); x.moveTo(14, 578); x.lineTo(128, 626); x.lineTo(242, 578); x.fill();
  // seven stars: an arc of four over a row of three
  [[64, 120], [106, 96], [150, 96], [192, 120]].forEach(([a, b]) => star(x, a, b, 17, '#e8c75a'));
  [[86, 170], [128, 178], [170, 170]].forEach(([a, b]) => star(x, a, b, 17, '#e8c75a'));
  // anchor
  x.strokeStyle = '#d4af37'; x.lineWidth = 9; x.beginPath(); x.moveTo(128, 215); x.lineTo(128, 320); x.stroke();
  x.beginPath(); x.moveTo(96, 236); x.lineTo(160, 236); x.stroke();
  x.beginPath(); x.arc(128, 300, 40, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  x.beginPath(); x.arc(128, 208, 11, 0, 7); x.stroke();
  // the lines are stacked one under another, clear of the anchor (its lowest point is at y 340) and of each other
  x.fillStyle = '#f3e3b0'; x.font = '700 60px Georgia, serif'; x.textAlign = 'center';
  x.fillText('VII', 128, 396);
  x.fillStyle = '#f3e3b0'; x.font = '700 24px Georgia, serif'; x.fillText(nationMonogram(nation), 128, 430);
  x.fillStyle = '#e8cf96'; x.font = '700 15px Georgia, serif'; x.fillText(String(nation || 'THE NATION').toUpperCase().slice(0, 22), 128, 456);
  x.fillStyle = '#f3e3b0'; x.font = '600 24px Georgia, serif'; x.fillText('SUPREME', 128, 492); x.fillText('ADMIRAL', 128, 522);
  return T;
}
// the gold Roman VII crest for the wall behind the desk
function crestTex() {
  const T = canvasTex(512, 512), x = T.cx;
  x.clearRect(0, 0, 512, 512);
  x.fillStyle = '#101a33'; x.beginPath(); x.arc(256, 256, 240, 0, 7); x.fill();
  x.strokeStyle = '#d4af37'; x.lineWidth = 18; x.beginPath(); x.arc(256, 256, 226, 0, 7); x.stroke();
  x.lineWidth = 5; x.beginPath(); x.arc(256, 256, 200, 0, 7); x.stroke();
  for (let k = 0; k < 7; k++) { const a = Math.PI * (1.12 + 0.76 * k / 6); star(x, 256 + Math.cos(a) * 168, 262 + Math.sin(a) * 168, 20, '#e8c75a'); }
  x.fillStyle = '#e8c75a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 170px Georgia, serif'; x.fillText('VII', 256, 250);
  x.font = '600 28px Georgia, serif'; x.fillText('SUPREME ADMIRAL', 256, 356);   // inside the inner ring (r 200)
  return T.tex;
}
function compassTex() {
  const T = canvasTex(1024, 1024), x = T.cx, c = 512;
  x.clearRect(0, 0, 1024, 1024);
  x.strokeStyle = '#c9a24a';
  for (const [r, w] of [[490, 10], [462, 4], [330, 4], [120, 6]]) { x.lineWidth = w; x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); }
  for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; x.lineWidth = k % 4 ? 3 : 7; x.beginPath(); x.moveTo(c + Math.sin(a) * 462, c - Math.cos(a) * 462); x.lineTo(c + Math.sin(a) * (k % 4 ? 436 : 414), c - Math.cos(a) * (k % 4 ? 436 : 414)); x.stroke(); }
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, L = k % 4 === 0 ? 450 : k % 2 ? 250 : 330, W = k % 4 === 0 ? 80 : k % 2 ? 34 : 50;
    const tx = c + Math.sin(a) * L, ty = c - Math.cos(a) * L, bxp = Math.cos(a) * W, byp = Math.sin(a) * W;
    x.fillStyle = '#e0bd62'; x.beginPath(); x.moveTo(c, c); x.lineTo(tx, ty); x.lineTo(c + bxp, c + byp); x.closePath(); x.fill();
    x.fillStyle = '#8f6c2a'; x.beginPath(); x.moveTo(c, c); x.lineTo(tx, ty); x.lineTo(c - bxp, c - byp); x.closePath(); x.fill(); }
  x.fillStyle = '#c9a24a'; x.beginPath(); x.arc(c, c, 40, 0, 7); x.fill();
  x.fillStyle = '#101a33'; x.beginPath(); x.arc(c, c, 26, 0, 7); x.fill();
  x.fillStyle = '#e0bd62'; x.font = '700 70px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('N', c, c - 372); x.fillText('S', c, c + 372); x.fillText('E', c + 372, c); x.fillText('W', c - 372, c);
  return T.tex;
}
function chartTex() {
  const T = canvasTex(1024, 640), x = T.cx, w = T.w, h = T.h;
  x.fillStyle = '#efe3bf'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#b9d3dc';
  x.beginPath(); x.moveTo(0, h * 0.55); x.bezierCurveTo(w * 0.18, h * 0.3, w * 0.3, h * 0.7, w * 0.46, h * 0.52); x.bezierCurveTo(w * 0.6, h * 0.36, w * 0.7, h * 0.2, w * 0.82, h * 0.34); x.bezierCurveTo(w * 0.92, h * 0.46, w * 0.96, h * 0.4, w, h * 0.3); x.lineTo(w, 0); x.lineTo(0, 0); x.fill();
  x.beginPath(); x.ellipse(w * 0.7, h * 0.78, w * 0.12, h * 0.1, 0.3, 0, 7); x.fill();
  x.strokeStyle = 'rgba(40,60,90,.25)'; x.lineWidth = 1;
  for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * w / 16, 0); x.lineTo(i * w / 16, h); x.stroke(); }
  for (let i = 0; i <= 10; i++) { x.beginPath(); x.moveTo(0, i * h / 10); x.lineTo(w, i * h / 10); x.stroke(); }
  // rhumb lines from a compass rose
  const rx = w * 0.2, ry = h * 0.28; x.strokeStyle = 'rgba(120,80,30,.35)';
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + Math.cos(a) * 900, ry + Math.sin(a) * 900); x.stroke(); }
  x.strokeStyle = '#8a2a2a'; x.lineWidth = 3; x.setLineDash([12, 8]);
  x.beginPath(); x.moveTo(w * 0.08, h * 0.7); x.bezierCurveTo(w * 0.3, h * 0.62, w * 0.42, h * 0.86, w * 0.62, h * 0.66); x.bezierCurveTo(w * 0.76, h * 0.52, w * 0.84, h * 0.62, w * 0.94, h * 0.44); x.stroke();
  x.strokeStyle = '#1f3a6e'; x.beginPath(); x.moveTo(w * 0.1, h * 0.86); x.bezierCurveTo(w * 0.34, h * 0.9, w * 0.5, h * 0.7, w * 0.72, h * 0.86); x.stroke();
  x.setLineDash([]);
  x.fillStyle = '#2a2116'; x.font = '700 30px Georgia, serif'; x.textAlign = 'left'; x.fillText('NAUTICAL CHART \u00b7 THE SEA LANES OF THE REPUBLIC', 20, 612);
  x.font = 'italic 22px Georgia, serif'; x.fillText('Soundings in fathoms', 800, 612);
  return T.tex;
}
function oceanTex() {
  const T = canvasTex(512, 512), x = T.cx;
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#8fb6d8'); g.addColorStop(0.46, '#d8d2b8'); g.addColorStop(0.5, '#3d6f8e'); g.addColorStop(1, '#1d4258');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 2;
  for (let y = 270; y < 512; y += 18) for (let k = 0; k < 8; k++) { const xx = (k * 70 + y * 3) % 512; x.beginPath(); x.moveTo(xx, y); x.lineTo(xx + 34, y); x.stroke(); }
  x.fillStyle = '#f4efe0'; x.beginPath(); x.moveTo(350, 256); x.lineTo(420, 256); x.lineTo(408, 268); x.lineTo(360, 268); x.fill();
  x.beginPath(); x.moveTo(384, 180); x.lineTo(404, 252); x.lineTo(384, 252); x.fill();
  return T.tex;
}

function shipModel(B, x, y, z, ry, s = 1) {
  const put = (g, m) => { g.rotateY(ry); g.translate(x, y, z); B.addGeo(g, m, false); };
  const hull = new THREE.CylinderGeometry(0.07 * s, 0.04 * s, 0.62 * s, 8, 1); hull.rotateX(Math.PI / 2); hull.scale(1, 1, 0.5); put(hull, 'walnut');
  const deck = new THREE.BoxGeometry(0.1 * s, 0.02 * s, 0.56 * s); deck.translate(0, 0.035 * s, 0); put(deck, 'wood');
  const mast = new THREE.CylinderGeometry(0.006 * s, 0.008 * s, 0.42 * s, 6); mast.translate(0, 0.25 * s, 0); put(mast, 'woodDark');
  const sail = new THREE.BoxGeometry(0.004 * s, 0.26 * s, 0.2 * s); sail.translate(0.01 * s, 0.26 * s, 0.01 * s); put(sail, 'white');
}
function sconce(B, x, y, z, ry) {
  const put = (g, m) => { g.rotateY(ry); g.translate(x, y, z); B.addGeo(g, m, false); };
  const back = new THREE.CylinderGeometry(0.09, 0.11, 0.34, 10); back.translate(0, 0, 0.03); put(back, 'brass');
  const arm = new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8); arm.rotateX(Math.PI / 2); arm.translate(0, 0.08, 0.18); put(arm, 'brass');
  const cup = new THREE.CylinderGeometry(0.07, 0.04, 0.08, 10); cup.translate(0, 0.16, 0.32); put(cup, 'brass');
  const fl = new THREE.SphereGeometry(0.06, 8, 6); fl.scale(1, 1.8, 1); fl.translate(0, 0.28, 0.32); put(fl, 'lampGlow');
}
function bookshelf(B, x, z0, z1) {   // against the west wall (x = wall face), running along Z
  const d = 0.42, xa = x, xb = x + d;
  B.box(xa, 0, z0, xb, 3.4, z1, 'walnut', nc);
  let i = 0;
  for (let y = 0.35; y < 3.2; y += 0.7) {
    B.box(xb - 0.02, y + 0.52, z0 + 0.04, xb + 0.01, y + 0.56, z1 - 0.04, 'woodDark', ncn);
    for (let z = z0 + 0.1; z < z1 - 0.2; z += 0.13) { const hgt = 0.36 + ((i * 7) % 5) * 0.025; i++;
      const g = new THREE.BoxGeometry(0.26, hgt, 0.1); g.translate((xa + xb) / 2 + 0.05, y + hgt / 2, z);
      B.addGeo(g, i % 3 === 0 ? 'leather' : i % 3 === 1 ? 'velvetRed' : 'carpetBlue', false); }
  }
  B.box(xa - 0.03, 3.4, z0 - 0.04, xb + 0.03, 3.52, z1 + 0.04, 'brass', ncn);
  B.phys.addBox(xa, 0, z0, xb, 3.4, z1, 'shelf');
}

export function buildNavalSuite(G, Builder) {
  const M = G.M, B = new Builder(G.phys, M), S = SUITE, O = OFFICE, V = VEST;
  const mahog = 'walnut';
  const navy = mat(M, 'no:navy', { color: 0x101a33, roughness: 0.85 });
  const navyLite = mat(M, 'no:navyLite', { color: 0x1f3a6e, roughness: 0.85 });
  const brass = 'brass', gilt = 'gold';

  // ---------------- the main office shell: mahogany paneling, brass trim
  B.box(O.x0 - 0.4, -0.4, O.z0 - 0.4, O.x1 + 0.4, 0, O.z1 + 0.4, 'woodFloor', { tag: 'floor', cast: false });
  B.box(O.x0 - 0.4, 0, O.z0 - 0.4, O.x1 + 0.4, 0.12, O.z1 + 0.4, 'woodFloor', { tag: 'floor', cast: false });   // JAP-60: solid floor slab above the ground plane
  B.box(O.x0 - 0.4, O.h, O.z0 - 0.4, O.x1 + 0.4, O.h + 0.4, O.z1 + 0.4, 'ceiling', { cast: false });
  B.box(O.x0 - 0.4, 0, O.z0 - 0.4, O.x1 + 0.4, O.h, O.z0, mahog, { tag: 'wall' });
  B.box(O.x0 - 0.4, 0, O.z0, O.x0, O.h, O.z1, mahog, { tag: 'wall' });
  B.box(O.x1, 0, O.z0, O.x1 + 0.4, O.h, O.z1, mahog, { tag: 'wall' });
  B.wallX(O.x0, O.x1, O.z1 + 0.2, 0, O.h, 0.4, mahog, [{ at: S.x, w: 3.2, h: 4.2 }]);
  // wainscot rails and brass skirting / cornice
  for (const [a, b, c, d] of [[O.x0, O.z0, O.x1, O.z0 + 0.05], [O.x0, O.z0, O.x0 + 0.05, O.z1], [O.x1 - 0.05, O.z0, O.x1, O.z1]]) { B.box(a, 0, b, c, 0.22, d, brass, ncn); B.box(a, 1.25, b, c, 1.33, d, brass, ncn); }
  for (const [a, b, c, d] of [[O.x0, O.z0, O.x1, O.z0 + 0.1], [O.x0, O.z0, O.x0 + 0.1, O.z1], [O.x1 - 0.1, O.z0, O.x1, O.z1]]) B.box(a, O.h - 0.55, b, c, O.h - 0.3, d, brass, ncn);
  // panel stiles
  for (let x = O.x0 + 2.4; x < O.x1; x += 2.4) B.box(x - 0.05, 1.33, O.z0, x + 0.05, O.h - 0.55, O.z0 + 0.04, 'woodDark', ncn);
  for (let z = O.z0 + 2.4; z < O.z1; z += 2.4) { B.box(O.x0, 1.33, z - 0.05, O.x0 + 0.04, O.h - 0.55, z + 0.05, 'woodDark', ncn); B.box(O.x1 - 0.04, 1.33, z - 0.05, O.x1, O.h - 0.55, z + 0.05, 'woodDark', ncn); }
  // coffered ceiling with brass beams
  for (let x = O.x0 + 3; x < O.x1; x += 3) B.box(x - 0.12, O.h - 0.28, O.z0, x + 0.12, O.h, O.z1, brass, ncn);
  for (let z = O.z0 + 2.75; z < O.z1; z += 2.75) B.box(O.x0, O.h - 0.28, z - 0.12, O.x1, O.h, z + 0.12, brass, ncn);

  // tall ocean-facing mullioned windows in the north wall, behind the desk
  const OT = oceanTex();
  for (const wx of [S.x - 12.5, S.x - 7.6, S.x + 7.6, S.x + 12.5]) {
    plane(B, OT, 3.0, 5.2, wx, 4.1, O.z0 + 0.06, 0, { zone: 'in', glow: true, glowI: 0.35 });
    for (const sx of [-1, 1]) B.box(wx + sx * 1.5 - 0.08, 1.4, O.z0 + 0.02, wx + sx * 1.5 + 0.08, 6.8, O.z0 + 0.12, brass, ncn);
    B.box(wx - 1.6, 1.36, O.z0 + 0.02, wx + 1.6, 1.5, O.z0 + 0.16, brass, ncn);
    B.box(wx - 1.6, 6.7, O.z0 + 0.02, wx + 1.6, 6.84, O.z0 + 0.12, brass, ncn);
    for (const mx of [-0.5, 0.5]) B.box(wx + mx - 0.035, 1.5, O.z0 + 0.04, wx + mx + 0.035, 6.7, O.z0 + 0.09, brass, ncn);
    for (const my of [3.2, 4.9]) B.box(wx - 1.5, my - 0.035, O.z0 + 0.04, wx + 1.5, my + 0.035, O.z0 + 0.09, brass, ncn);
    // navy curtains drawn back
    for (const sx of [-1, 1]) B.box(wx + sx * 1.62 - 0.22, 1.3, O.z0 + 0.1, wx + sx * 1.62 + 0.22, 6.9, O.z0 + 0.26, navy, ncn);
    B.box(wx - 1.95, 6.9, O.z0 + 0.1, wx + 1.95, 7.05, O.z0 + 0.24, brass, ncn);
  }

  // the inlaid brass compass rose in the floor
  { const m = new THREE.Mesh(new THREE.CircleGeometry(3.1, 64), new THREE.MeshStandardMaterial({ map: compassTex(), transparent: true, roughness: 0.35, metalness: 0.7 }));
    m.rotation.x = -Math.PI / 2; m.position.set(S.x, 0.132, O.z0 + 12.2);   m.userData.zone = 'in'; B.extra.push(m); }
  // navy carpet runner from the vestibule to the compass rose
  B.box(S.x - 2.2, 0.124, O.z0 + 15.3, S.x + 2.2, 0.138, O.z1, navy, ncn);   // JAP-60: on the raised floor
  for (const sx of [-1, 1]) B.box(S.x + sx * 2.2 - 0.06, 0.124, O.z0 + 15.3, S.x + sx * 2.2 + 0.06, 0.142, O.z1, brass, ncn);

  // Seven-Star Admiral banners and the gold Roman VII crest
  const BT = bannerTex(G.seed?.nation?.name || '');
  for (let i = 0; i < 4; i++) { const z = O.z0 + 3.2 + i * 5;
    plane(B, BT, 1.7, 4.4, O.x0 + 0.1, 4.9, z, Math.PI / 2, { zone: 'in' });
    plane(B, BT, 1.7, 4.4, O.x1 - 0.1, 4.9, z, -Math.PI / 2, { zone: 'in' });
    for (const xx of [O.x0 + 0.12, O.x1 - 0.12]) B.box(xx - 0.04, 7.15, z - 1.0, xx + 0.04, 7.21, z + 1.0, brass, ncn); }
  { const CT = crestTex(); const m = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), new THREE.MeshStandardMaterial({ map: CT, transparent: true, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }));
    m.position.set(S.x, 5.2, O.z0 + 0.08); m.userData.zone = 'in'; B.extra.push(m); }

  // ---------------- the carved Admiral's desk on a raised dais, with the Admiral's armchair
  const DZ = DESK.z;
  B.box(S.x - 4.4, 0, DZ - 3.2, S.x + 4.4, 0.32, DZ + 2.2, mahog, { tag: 'floor' });
  B.box(S.x - 4.4, 0.32, DZ + 2.1, S.x + 4.4, 0.34, DZ + 2.2, brass, ncn);
  B.box(S.x - 2.0, 0.32, DZ - 0.7, S.x + 2.0, 1.04, DZ + 0.6, mahog, nc);
  B.box(S.x - 2.15, 1.04, DZ - 0.82, S.x + 2.15, 1.14, DZ + 0.72, 'ebony', nc);
  B.box(S.x - 2.0, 0.4, DZ + 0.6, S.x + 2.0, 0.98, DZ + 0.63, brass, ncn);
  // brass anchor on the desk front
  { const sh = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8); sh.translate(S.x, 0.7, DZ + 0.65); B.addGeo(sh, brass, false); const ar = new THREE.TorusGeometry(0.14, 0.025, 6, 16, Math.PI); ar.rotateZ(Math.PI); ar.translate(S.x, 0.62, DZ + 0.65); B.addGeo(ar, brass, false); }
  B.box(S.x - 0.55, 1.14, DZ - 0.3, S.x + 0.35, 1.155, DZ + 0.25, 'paper', ncn);
  B.box(S.x + 0.85, 1.14, DZ - 0.2, S.x + 1.35, 1.22, DZ + 0.12, brass, ncn);
  // brass spyglass on a stand, and a sextant
  { const st = new THREE.CylinderGeometry(0.06, 0.09, 0.12, 10); st.translate(S.x - 1.45, 1.2, DZ); B.addGeo(st, brass, false);
    const sg = new THREE.CylinderGeometry(0.035, 0.05, 0.62, 12); sg.rotateZ(Math.PI / 2); sg.rotateY(0.4); sg.translate(S.x - 1.45, 1.32, DZ); B.addGeo(sg, brass, false);
    const sx = new THREE.TorusGeometry(0.13, 0.018, 6, 18, Math.PI / 3); sx.rotateX(-Math.PI / 2); sx.translate(S.x + 1.55, 1.15, DZ - 0.1); B.addGeo(sx, brass, false);
    const sa = new THREE.BoxGeometry(0.02, 0.012, 0.26); sa.translate(S.x + 1.55, 1.15, DZ - 0.1); B.addGeo(sa, brass, false); }
  { const sh = new THREE.CylinderGeometry(0.05, 0.08, 0.46, 8); sh.translate(S.x - 0.95, 1.37, DZ - 0.35); B.addGeo(sh, brass, false); const lb = new THREE.SphereGeometry(0.15, 10, 8); lb.scale(1.4, 0.6, 1); lb.translate(S.x - 0.95, 1.64, DZ - 0.3); B.addGeo(lb, 'lampGlow', false); }
  B.phys.addBox(S.x - 2.15, 0.32, DZ - 0.82, S.x + 2.15, 1.14, DZ + 0.72, 'desk');
  // the Admiral's armchair (high-backed, navy leather, brass studs)
  { const C = CHAIR;
    B.box(C.x - 0.4, 0.32, C.z - 0.38, C.x + 0.4, 0.8, C.z + 0.38, navy, nc);
    B.box(C.x - 0.42, 0.32, C.z - 0.44, C.x + 0.42, 2.05, C.z - 0.32, mahog, nc);
    B.box(C.x - 0.36, 0.84, C.z - 0.32, C.x + 0.36, 1.98, C.z - 0.3, navy, ncn);
    for (const sx of [-1, 1]) B.box(C.x + sx * 0.4 - 0.05, 0.8, C.z - 0.36, C.x + sx * 0.4 + 0.05, 1.12, C.z + 0.36, mahog, nc);
    const cr = new THREE.SphereGeometry(0.12, 10, 8); cr.translate(C.x, 2.12, C.z - 0.38); B.addGeo(cr, brass, false);
    for (const lx of [-0.34, 0.34]) for (const lz of [-0.32, 0.32]) B.box(C.x + lx - 0.035, 0.32, C.z + lz - 0.035, C.x + lx + 0.035, 0.32, C.z + lz + 0.035, mahog, ncn);
  }
  // visitors' chairs facing the desk
  for (const sx of [-1, 1]) { const x = S.x + sx * 3.0, z = DZ + 3.3; B.box(x - 0.3, 0, z - 0.3, x + 0.3, 0.46, z + 0.3, navyLite, nc); B.box(x - 0.3, 0.46, z + 0.24, x + 0.3, 1.1, z + 0.3, mahog, nc); }

  // ---------------- the illuminated nautical chart table with sea routes and miniature ship models
  { const WX = CHART.x, WZ = CHART.z;
    for (const [lx, lz] of [[-2.3, -1.4], [2.3, -1.4], [-2.3, 1.4], [2.3, 1.4]]) B.box(WX + lx - 0.09, 0, WZ + lz - 0.09, WX + lx + 0.09, 0.86, WZ + lz + 0.09, mahog, ncn);
    B.box(WX - 2.5, 0.6, WZ - 1.6, WX + 2.5, 0.86, WZ + 1.6, mahog, nc);
    B.box(WX - 2.62, 0.86, WZ - 1.72, WX + 2.62, 0.96, WZ + 1.72, 'woodDark', nc);
    B.box(WX - 2.62, 0.9, WZ - 1.73, WX + 2.62, 0.93, WZ - 1.7, brass, ncn); B.box(WX - 2.62, 0.9, WZ + 1.7, WX + 2.62, 0.93, WZ + 1.73, brass, ncn);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 3.1), new THREE.MeshStandardMaterial({ map: chartTex(), roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.45 }));
      m.material.emissiveMap = m.material.map; m.rotation.x = -Math.PI / 2; m.position.set(WX, 0.965, WZ); m.userData.zone = 'in'; B.extra.push(m); }
    shipModel(B, WX - 1.3, 0.98, WZ + 0.5, 0.5, 1.0); shipModel(B, WX - 0.4, 0.98, WZ + 0.9, 0.9, 0.9); shipModel(B, WX + 0.9, 0.98, WZ - 0.2, 1.3, 1.1); shipModel(B, WX + 1.7, 0.98, WZ + 0.6, 0.2, 0.8);
    // dividers and a brass parallel rule
    { const d1 = new THREE.BoxGeometry(0.015, 0.012, 0.34); d1.rotateY(0.3); d1.translate(WX - 1.9, 0.972, WZ - 0.9); B.addGeo(d1, brass, false); const d2 = new THREE.BoxGeometry(0.015, 0.012, 0.34); d2.rotateY(-0.3); d2.translate(WX - 1.8, 0.972, WZ - 0.9); B.addGeo(d2, brass, false);
      const pr = new THREE.BoxGeometry(0.9, 0.012, 0.08); pr.rotateY(0.2); pr.translate(WX + 0.4, 0.972, WZ + 1.3); B.addGeo(pr, brass, false); }
    // the lamp over the chart table
    { const r = new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6); r.translate(WX, O.h - 0.8, WZ); B.addGeo(r, brass, false); const sh = new THREE.CylinderGeometry(0.28, 0.55, 0.3, 16, 1, true); sh.translate(WX, O.h - 1.7, WZ); B.addGeo(sh, brass, false);
      const gl = new THREE.SphereGeometry(0.1, 8, 6); gl.translate(WX, O.h - 1.85, WZ); B.addGeo(gl, 'lampGlow', false); }
    B.light(WX, O.h - 2.0, WZ, 0xffe6b8, 26, 12, 'no:office');
    B.phys.addBox(WX - 2.62, 0, WZ - 1.72, WX + 2.62, 0.96, WZ + 1.72, 'table');
  }

  // ---------------- bookshelves (west wall), the uniform and regalia stand, a ship's wheel on the east wall
  bookshelf(B, O.x0 + 0.02, O.z0 + 12.2, O.z0 + 18.2);
  bookshelf(B, O.x0 + 0.02, O.z0 + 18.6, O.z1 - 0.6);
  { const RX = REGALIA.x, RZ = REGALIA.z;
    B.box(RX - 0.55, 0, RZ - 0.4, RX + 0.55, 0.18, RZ + 0.4, mahog, nc);
    const post = new THREE.CylinderGeometry(0.05, 0.06, 1.55, 10); post.translate(RX, 0.95, RZ); B.addGeo(post, 'woodDark', true);
    // the dress coat on a stand: navy coat, gold epaulettes with seven stars, white shirt, gold buttons
    B.box(RX - 0.34, 0.75, RZ - 0.16, RX + 0.34, 1.75, RZ + 0.16, navy, ncn);
    B.box(RX - 0.46, 1.45, RZ - 0.13, RX - 0.34, 1.75, RZ + 0.13, navy, ncn); B.box(RX + 0.34, 1.45, RZ - 0.13, RX + 0.46, 1.75, RZ + 0.13, navy, ncn);
    B.box(RX - 0.08, 1.3, RZ + 0.16, RX + 0.08, 1.75, RZ + 0.17, 'white', ncn);
    for (const sx of [-1, 1]) B.box(RX + sx * 0.4 - 0.12, 1.75, RZ - 0.14, RX + sx * 0.4 + 0.12, 1.8, RZ + 0.14, gilt, ncn);
    for (const y of [1.0, 1.18, 1.36]) { const b = new THREE.SphereGeometry(0.022, 8, 6); b.translate(RX - 0.12, y, RZ + 0.17); B.addGeo(b, gilt, false); const b2 = b.clone(); b2.translate(0.24, 0, 0); B.addGeo(b2, gilt, false); }
    for (let k = 0; k < 7; k++) B.box(RX - 0.02, 0.84 + k * 0.035, RZ + 0.16, RX + 0.02, 0.85 + k * 0.035, RZ + 0.172, gilt, ncn);
    // the cocked hat / admiral's cap on top
    const cap = new THREE.CylinderGeometry(0.15, 0.16, 0.12, 16); cap.translate(RX, 1.88, RZ); B.addGeo(cap, navy, false);
    const brim = new THREE.CylinderGeometry(0.19, 0.19, 0.025, 16); brim.translate(RX, 1.82, RZ + 0.04); B.addGeo(brim, 'black', false);
    const band = new THREE.CylinderGeometry(0.155, 0.155, 0.04, 16); band.translate(RX, 1.86, RZ); B.addGeo(band, gilt, false);
    B.phys.addBox(RX - 0.55, 0, RZ - 0.4, RX + 0.55, 2.0, RZ + 0.4, 'prop');
    plane(B, signTexture(['SEVEN-STAR ADMIRAL', 'DRESS UNIFORM \u00b7 VII'], { w: 1024, h: 220, bg: '#101a33', fg: '#e6c66a', size: 64 }), 1.5, 0.32, RX - 0.0, 0.1, RZ + 0.41, 0, { zone: 'in' });
  }
  { const ax = O.x1, az = O.z0 + 9.5;   // ship's wheel mounted on the east wall
    const w = new THREE.TorusGeometry(0.85, 0.06, 8, 32); w.rotateY(Math.PI / 2); w.translate(ax - 0.12, 4.6, az); B.addGeo(w, mahog, false);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const sp = new THREE.CylinderGeometry(0.03, 0.04, 2.3, 8); sp.rotateX(a); sp.translate(ax - 0.12, 4.6, az); B.addGeo(sp, mahog, false); }
    const hub = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 14); hub.rotateZ(Math.PI / 2); hub.translate(ax - 0.12, 4.6, az); B.addGeo(hub, brass, false);
  }
  // a globe on a stand near the chart table
  { const gx = O.x0 + 2.2, gz = O.z0 + 8.5; const st = new THREE.CylinderGeometry(0.05, 0.3, 0.9, 10); st.translate(gx, 0.45, gz); B.addGeo(st, mahog, true);
    const gl = new THREE.SphereGeometry(0.42, 20, 14); gl.translate(gx, 1.35, gz); B.addGeo(gl, navyLite, true);
    const rg = new THREE.TorusGeometry(0.48, 0.02, 6, 28); rg.rotateX(0.4); rg.translate(gx, 1.35, gz); B.addGeo(rg, brass, false); B.phys.addCyl(gx, gz, 0.45, 0, 1.8, 'prop'); }

  // warm brass sconces and hanging lamps
  for (const z of [O.z0 + 5.6, O.z0 + 10.6, O.z0 + 15.6]) { sconce(B, O.x0 + 0.02, 3.3, z, Math.PI / 2); sconce(B, O.x1 - 0.02, 3.3, z, -Math.PI / 2); }
  for (const z of [O.z0 + 6, O.z0 + 12, O.z0 + 18]) { const r = new THREE.TorusGeometry(0.85, 0.05, 8, 24); r.rotateX(Math.PI / 2); r.translate(S.x, O.h - 1.5, z); B.addGeo(r, brass, false);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const b = new THREE.SphereGeometry(0.08, 8, 6); b.translate(S.x + Math.cos(a) * 0.85, O.h - 1.36, z + Math.sin(a) * 0.85); B.addGeo(b, 'lampGlow', false); }
    const c = new THREE.CylinderGeometry(0.02, 0.02, 1.3, 4); c.translate(S.x, O.h - 0.75, z); B.addGeo(c, brass, false);
    B.light(S.x, O.h - 1.7, z, 0xffd9a0, 38, 22, 'no:office'); }
  B.room('no:office', "The Supreme Admiral's Office", 'The Naval Academy \u00b7 the Sovereign Supreme Admiral', O.x0, O.z0, O.x1, O.z1, -1, O.h + 0.5, { indoor: true, reverb: 0.55, surface: 'wood', pri: 4 });

  // ---------------- the vestibule
  B.box(V.x0 - 0.3, -0.4, V.z0, V.x1 + 0.3, 0, V.z1, 'woodFloor', { tag: 'floor', cast: false });
  B.box(V.x0 - 0.3, 0, V.z0, V.x1 + 0.3, 0.12, V.z1, 'woodFloor', { tag: 'floor', cast: false });   // JAP-60
  B.box(V.x0 - 0.3, V.h, V.z0, V.x1 + 0.3, V.h + 0.3, V.z1, 'ceiling', { cast: false });
  B.wallZ(V.z0, V.z1, V.x0 - 0.15, 0, V.h, 0.3, mahog);
  B.wallZ(V.z0, V.z1, V.x1 + 0.15, 0, V.h, 0.3, mahog, [{ at: V.z0 + 3.2, w: 2.2, h: 3.3 }]);
  B.box(V.x0 - 0.3, 0, V.z0, S.x - 1.6, V.h, V.z0 + 0.01, mahog, { tag: 'wall' }); B.box(S.x + 1.6, 0, V.z0, V.x1 + 0.3, V.h, V.z0 + 0.01, mahog, { tag: 'wall' });
  B.box(O.x0, 0, O.z1, V.x0 - 0.3, O.h, O.z1 + 0.4, mahog, { tag: 'wall' }); B.box(V.x1 + 0.3, 0, O.z1, O.x1, O.h, O.z1 + 0.4, mahog, { tag: 'wall' });
  B.wallX(V.x0 - 0.3, V.x1 + 0.3, V.z1 + 0.15, 0, V.h, 0.3, mahog);
  // brass door frame round the way into the office, and the doors out on the east wall
  for (const sx of [-1, 1]) B.box(S.x + sx * 1.6 - 0.08, 0, O.z1 - 0.02, S.x + sx * 1.6 + 0.08, 4.3, O.z1 + 0.02, brass, ncn);
  B.box(S.x - 1.68, 4.2, O.z1 - 0.02, S.x + 1.68, 4.34, O.z1 + 0.02, brass, ncn);
  B.box(V.x1 + 0.01, 0, V.z0 + 2.1, V.x1 + 0.04, 3.3, V.z0 + 4.3, mahog, ncn);
  for (const zz of [V.z0 + 2.1, V.z0 + 4.3]) B.box(V.x1, 0, zz - 0.06, V.x1 + 0.06, 3.4, zz + 0.06, brass, ncn);
  B.box(V.x1, 3.3, V.z0 + 2.04, V.x1 + 0.06, 3.4, V.z0 + 4.36, brass, ncn);
  plane(B, BT, 1.1, 2.8, V.x0 + 0.02, 2.9, (V.z0 + V.z1) / 2, Math.PI / 2, { zone: 'in' });
  // a brass ship's bell by the door
  { const bx = V.x0 + 0.6, bz = V.z0 + 1.0; const br = new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6); br.translate(bx, 0.8, bz); B.addGeo(br, brass, false); const bell = new THREE.CylinderGeometry(0.1, 0.2, 0.3, 14); bell.translate(bx + 0.25, 1.45, bz); B.addGeo(bell, brass, false); }
  B.room('no:vest', "The Supreme Admiral's Office", 'The vestibule', V.x0 - 0.3, V.z0, V.x1 + 0.3, V.z1, -1, V.h + 0.5, { indoor: true, reverb: 0.4, surface: 'wood', pri: 4 });
  B.light(S.x, V.h - 0.6, (V.z0 + V.z1) / 2, 0xffd9a0, 14, 10, 'no:vest');
  plane(B, signTexture(["SUPREME ADMIRAL'S OFFICE", 'VII'], { w: 1024, h: 220, bg: '#101a33', fg: '#e6c66a', size: 64 }), 2.4, 0.52, S.x, 4.55, O.z1 + 0.41, 0, { zone: 'in' });

  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  G.director?.spots.push(
    { kind: 'no:exit', x: V.x1 - 0.2, y: 1.1, z: V.z0 + 3.2, r: 1.6, label: 'Out to the Naval Academy' },
    { kind: 'no:desk', x: S.x, y: 1.3, z: DZ + 1.6, r: 2.4, label: "Sit at the Supreme Admiral's Desk" },
    { kind: 'no:desk2', x: CHAIR.x, y: 1.1, z: CHAIR.z - 0.9, r: 1.2, label: "Sit at the Supreme Admiral's Desk" },
    { kind: 'no:chart', x: CHART.x + 2.9, y: 1.1, z: CHART.z, r: 2.2, label: 'The nautical chart table: fleet review and inspection orders' },
    { kind: 'no:regalia', x: REGALIA.x - 1.0, y: 1.1, z: REGALIA.z, r: 1.8, label: 'The uniform and regalia stand' },
  );
  return { entry: { x: S.x, y: 0.05, z: V.z0 + 3.0, yaw: Math.PI }, desk: { x: S.x, z: DZ } };
}

// ------------------------------------------------------------------ outdoors: the doorway on the west end of the academic hall
export function buildNavalOfficeDoor(B, out) {
  // JAP-58: the old brass-and-mahogany porch on the hall's west wall is replaced by the standalone walk-in Admiralty Building
  // on the west lawn (the porch would otherwise stand inside the building's east side).
  try { buildAdmiraltyBuilding(B, out); } catch (e) { console.warn('admiralty building', e); if (!out.navalOfficeDoor) out.navalOfficeDoor = { x: ADM.entry.x, z: ADM.entry.z }; }
}

// ================================================================== The Admiralty Building on the Naval Academy campus
// A walk-in building on the west lawn of the Naval Academy, beside the academic hall. Its floor stands on a granite plinth
// 0.45 m above the lawn and is reached by the steps of the portico. The front doors open on the Hall of the Fleet, which runs
// the building's whole width; the door in the Hall's north wall opens on the Supreme Admiral's Office, laid out on the
// building's centre line: the door, the runner, the dais, the desk and the chair. Every doorway hangs a pair of leaves.
export const ADM = {
  x0: 773.2, x1: 786.6, z0: -184.6, z1: -156.0, h: 8.2, t: 0.4, fy: 0.45,
  office: { x0: 773.6, x1: 786.2, z0: -184.2, z1: -164.0 },
  vest: { x0: 773.6, x1: 786.2, z0: -163.7, z1: -156.4 },   // the Hall of the Fleet
  cx: 780.0,
  entry: { x: 780.0, y: 0.55, z: -158.6, yaw: Math.PI },
  front: { x: 780.0, y: 0.1, z: -150.6, yaw: 0 },
};


// Imperial framing for a doorway (the leaves are hung in it by hangDoors): stepped mahog and ashlar architraves, slender side pilasters with plinth bases and capitals,
// a cornice entablature with gilt molding, and a flush brass threshold.
function imperialFrame(B, cx, cz, w, h, axis, y0 = 0) {
  const hw = w / 2, nc2 = { collide: false, cast: false }, wood = 'walnut', stone = 'ashlar';
  const piece = (a0, a1, yb, yt, d0, d1, m) => {   // a = along the wall, d = across the wall thickness
    if (axis === 'x') B.box(cx + a0, y0 + yb, cz + d0, cx + a1, y0 + yt, cz + d1, m, nc2);
    else B.box(cx + d0, y0 + yb, cz + a0, cx + d1, y0 + yt, cz + a1, m, nc2);
  };
  for (const s of [-1, 1]) {
    const e = s * hw;                                  // edge of the opening
    const q = (u0, u1) => s > 0 ? [e + u0, e + u1] : [-(e * s) - u1, -(e * s) - u0];
    // stepped architrave: inner wood band, outer stone band
    let [a0, a1] = q(0.0, 0.12); piece(a0, a1, 0, h + 0.12, -0.27, 0.27, wood);
    [a0, a1] = q(0.12, 0.22); piece(a0, a1, 0, h + 0.22, -0.29, 0.29, stone);
    // pilaster with plinth and capital
    [a0, a1] = q(0.22, 0.56); piece(a0, a1, 0.0, 0.28, -0.34, 0.34, stone);
    piece(a0, a1, 0.28, h - 0.1, -0.31, 0.31, wood);
    piece(a0, a1, h - 0.1, h + 0.12, -0.36, 0.36, stone);
    [a0, a1] = q(0.26, 0.52); piece(a0, a1, h - 0.02, h + 0.04, -0.37, 0.37, 'gold');
  }
  // header: stepped lintel, then cornice entablature with gilt molding
  piece(-hw - 0.22, hw + 0.22, h, h + 0.14, -0.27, 0.27, wood);
  piece(-hw - 0.3, hw + 0.3, h + 0.14, h + 0.26, -0.29, 0.29, stone);
  piece(-hw - 0.72, hw + 0.72, h + 0.26, h + 0.34, -0.4, 0.4, stone);
  piece(-hw - 0.72, hw + 0.72, h + 0.34, h + 0.38, -0.41, 0.41, 'gold');
  piece(-hw - 0.6, hw + 0.6, h + 0.38, h + 0.62, -0.36, 0.36, stone);
  piece(-hw - 0.78, hw + 0.78, h + 0.62, h + 0.72, -0.44, 0.44, stone);
  // flush brass threshold
  piece(-hw, hw, 0.0, 0.012, -0.3, 0.3, 'brass');
}
function nframed(B, tex, w, h, x, y, z, face, frame = 'brass') {
  const t = 0.05, f = 0.1;
  if (face === 'n' || face === 's') { const o = face === 'n' ? 1 : -1;
    B.box(x - w / 2 - f, y - h / 2 - f, z, x + w / 2 + f, y + h / 2 + f, z + o * t, frame, ncn);
    if (tex) plane(B, tex, w, h, x, y, z + o * (t + 0.01), face === 'n' ? 0 : Math.PI, { zone: 'out' });
  } else { const o = face === 'e' ? 1 : -1;
    B.box(x, y - h / 2 - f, z - w / 2 - f, x + o * t, y + h / 2 + f, z + w / 2 + f, frame, ncn);
    if (tex) plane(B, tex, w, h, x + o * (t + 0.01), y, z, face === 'e' ? Math.PI / 2 : -Math.PI / 2, { zone: 'out' });
  }
}
function nexitTex(line2 = 'TO NAVAL ACADEMY CAMPUS') { return signTexture(['EXIT', line2], { w: 1024, h: 300, bg: '#0f6b2e', fg: '#ffffff', size: 96 }); }
function nplaque(T, nation) {
  const x = T.cx, w = T.w, h = T.h;
  x.fillStyle = '#101a33'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d4af37'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
  x.textAlign = 'center'; x.fillStyle = '#f3e3b0'; x.font = '700 ' + Math.round(h * 0.26) + 'px Georgia, serif'; x.fillText(nationMonogram(nation), w / 2, h * 0.34);
  x.fillStyle = '#e6c66a'; x.font = '700 ' + Math.round(h * 0.18) + 'px Georgia, serif'; x.fillText("SUPREME ADMIRAL'S OFFICE", w / 2, h * 0.62);
  x.font = '600 ' + Math.round(h * 0.13) + 'px Georgia, serif'; x.fillText(String(nation || 'THE NAVAL ACADEMY').toUpperCase().slice(0, 26) + ' \u00b7 VII', w / 2, h * 0.84);
  T.tex.needsUpdate = true;
}
function nhonors(title, rows) {
  const T = canvasTex(768, 960), x = T.cx;
  x.fillStyle = '#101a33'; x.fillRect(0, 0, 768, 960); x.strokeStyle = '#d4af37'; x.lineWidth = 14; x.strokeRect(14, 14, 740, 932);
  x.fillStyle = '#e6c66a'; x.textAlign = 'center'; x.font = '700 58px Georgia, serif'; x.fillText(title, 384, 110);
  x.fillRect(180, 136, 408, 4); x.font = '600 40px Georgia, serif'; rows.forEach((r, i) => x.fillText(r, 384, 220 + i * 70));
  return T.tex;
}

export function buildAdmiraltyBuilding(B, out) {
  const M = B.m, A = ADM, O = A.office, V = A.vest, cx = A.cx, T = A.t, FY = A.fy, DY = FY + 0.3;
  const HC = FY + 7.8, WH = HC + 1.35, PZ = -153.4, PW = 6.2, MID = -163.85;   // the ceiling, the parapet's top, the portico's front edge and half-width, the wall between the Hall and the office
  const navy = mat(M, 'no:navy', { color: 0x101a33, roughness: 0.85 });
  const mahog = 'walnut', brass = 'brass', gilt = 'gold', dress = 'marbleWall';
  const BTC = bannerCanvas(''); const BT = BTC.tex; out.admiraltyBanner = BTC;
  out.admiraltyPlaques = [];
  const PT = canvasTex(1536, 360); nplaque(PT, ''); out.admiraltyPlaques.push(PT);

  // ---------------- one floor level, 0.45 m above the lawn: a granite base course round the walls, the floors inside them
  const plinth = (x0, z0, x1, z1) => B.box(x0, -0.4, z0, x1, FY + 0.25, z1, 'granite', { tag: 'wall' });
  plinth(A.x0 - 0.15, A.z1, cx - PW, A.z1 + 0.15); plinth(cx + PW, A.z1, A.x1 + 0.15, A.z1 + 0.15);
  plinth(A.x0 - 0.15, A.z0 - 0.15, A.x0, A.z1 + 0.15); plinth(A.x1, A.z0 - 0.15, A.x1 + 0.15, A.z1 + 0.15);
  plinth(A.x0, A.z0 - 0.15, A.x1, A.z0);
  B.box(A.x0, -0.4, A.z0, A.x1, FY, MID, 'woodFloor', { tag: 'floor', cast: false });
  B.box(A.x0, -0.4, MID, A.x1, FY, A.z1, 'marble', { tag: 'floor', cast: false });
  // the portico: a platform at the floor's level, three steps down to the lawn between two cheek blocks
  B.box(cx - PW, -0.4, A.z1, cx + PW, FY, PZ, 'granite', { tag: 'floor' });
  B.stairs('z', PZ + 1.2, PZ, cx - 5.3, cx + 5.3, 0, FY, 'granite', 3);
  for (const sx of [-1, 1]) B.box(cx + sx * 5.3, -0.4, PZ, cx + sx * PW, FY + 0.25, PZ + 1.2, 'granite', { tag: 'wall' });
  // the ceiling, and the flat roof behind the parapet
  B.box(A.x0 + T, HC, A.z0 + T, A.x1 - T, HC + 0.25, A.z1 - T, 'ceiling', { cast: false });
  B.box(A.x0 + T, HC + 0.25, A.z0 + T, A.x1 - T, HC + 0.45, A.z1 - T, 'roofSlate', nc);

  // ---------------- the walls: an opening only where a door hangs
  B.wallX(A.x0, A.x1, A.z1 - T / 2, 0, WH, T, 'ashlar', [{ at: cx, w: 3.2, h: FY + 3.6 }]);   // the front
  B.wallX(A.x0, A.x1, A.z0 + T / 2, 0, WH, T, 'ashlar');                                     // the north end, behind the desk
  B.wallZ(A.z0, A.z1, A.x0 + T / 2, 0, WH, T, 'ashlar');
  B.wallZ(A.z0, A.z1, A.x1 - T / 2, 0, WH, T, 'ashlar');
  B.wallX(A.x0 + T, A.x1 - T, MID, 0, HC, 0.3, 'ashlar', [{ at: cx, w: 3.0, h: FY + 3.6 }]);   // the Hall's north wall: the office door
  for (const [z, w] of [[A.z1 - T / 2, 3.1], [MID, 2.9]]) { imperialFrame(B, cx, z, w, 3.5, 'x', FY); hangDoors(B, cx, z, w, 3.5, 'x', FY, mahog); }

  // ---------------- the windows, glazed inside and out, in white stone surrounds
  const ws = { stone: dress };
  for (const z of [-181, -176, -171, -166, -160.2]) { sash(B, 'z', z, A.x0 + T / 2, -1, T, FY + 1.6, FY + 6.2, 1.4, ws); sash(B, 'z', z, A.x1 - T / 2, 1, T, FY + 1.6, FY + 6.2, 1.4, ws); }
  for (const x of [775.9, 784.1]) sash(B, 'x', x, A.z1 - T / 2, 1, T, FY + 1.4, FY + 4.6, 1.4, ws);

  // ---------------- the outer faces: white pilasters at the corners and between the bays, a navy frieze, a cornice, a coping
  const PY = HC + 0.3;
  const pil = (axis, a, face, o) => {
    const P = (h, yb, yt, d) => axis === 'x' ? B.box(a - h, yb, face, a + h, yt, face + o * d, dress, ncn) : B.box(face, yb, a - h, face + o * d, yt, a + h, dress, ncn);
    P(0.35, FY + 0.25, PY, 0.14); P(0.41, FY + 0.25, FY + 0.55, 0.19); P(0.45, PY - 0.32, PY, 0.22);
  };
  for (const x of [773.55, 786.25]) { pil('x', x, A.z1, 1); pil('x', x, A.z0, -1); }
  for (const x of [776.4, 780.0, 783.6]) pil('x', x, A.z0, -1);
  for (const z of [-184.25, -178.5, -173.5, -168.5, MID, -156.35]) { pil('z', z, A.x0, -1); pil('z', z, A.x1, 1); }
  const ring = (y0, y1, d, m) => { B.box(A.x0 - d, y0, A.z1, A.x1 + d, y1, A.z1 + d, m, ncn); B.box(A.x0 - d, y0, A.z0 - d, A.x1 + d, y1, A.z0, m, ncn); B.box(A.x0 - d, y0, A.z0, A.x0, y1, A.z1, m, ncn); B.box(A.x1, y0, A.z0, A.x1 + d, y1, A.z1, m, ncn); };
  ring(HC + 0.02, HC + 0.3, 0.12, navy); ring(HC + 0.3, HC + 0.6, 0.22, dress);
  { const cp = (x0, z0, x1, z1) => B.box(x0 - 0.06, WH, z0 - 0.06, x1 + 0.06, WH + 0.12, z1 + 0.06, dress, ncn);
    cp(A.x0, A.z1 - T, A.x1, A.z1); cp(A.x0, A.z0, A.x1, A.z0 + T); cp(A.x0, A.z0, A.x0 + T, A.z1); cp(A.x1 - T, A.z0, A.x1, A.z1); }

  // ---------------- the portico: four white columns, the entablature with its inscription, the pediment with the anchor, flags
  for (const sx of [-1, 1]) for (const dx of [2.6, 5.6]) B.column(cx + sx * dx, -154.6, FY, 5.95, 0.4, dress);
  B.box(cx - PW, 6.4, A.z1, cx + PW, 6.7, -154.0, dress, ncn);
  B.box(cx - PW, 6.7, A.z1, cx + PW, 7.05, -154.0, dress, ncn);
  B.box(cx - PW - 0.15, 7.05, A.z1, cx + PW + 0.15, 7.3, -153.85, dress, ncn);
  plane(B, fitSign(['THE ADMIRALTY  \u00b7  THE NAVAL ACADEMY'], { w: 2048, h: 64, bg: '#d9d3c4', fg: '#1b2a4a', edge: '#a39a86', size: 40 }), 10.56, 0.33, cx, 6.875, -153.985, 0);
  { const sh = new THREE.Shape([new THREE.Vector2(-PW - 0.15, 0), new THREE.Vector2(PW + 0.15, 0), new THREE.Vector2(0, 2.3)]); const g = new THREE.ExtrudeGeometry(sh, { depth: 2.15, bevelEnabled: false }); g.translate(cx, 7.3, A.z1); B.addGeo(g, dress, true); }
  { const z = -153.83, an = new THREE.TorusGeometry(0.42, 0.07, 8, 20, Math.PI); an.rotateZ(Math.PI); an.translate(cx, 7.95, z); B.addGeo(an, gilt, false);
    const st = new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8); st.translate(cx, 8.2, z); B.addGeo(st, gilt, false);
    const cr = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8); cr.rotateZ(Math.PI / 2); cr.translate(cx, 8.5, z); B.addGeo(cr, gilt, false); }
  nframed(B, PT.tex, 4.0, 0.94, cx, FY + 5.05, A.z1, 'n', brass);
  for (const sx of [-1, 1]) { const x = cx + sx * 7.0, z = -153.2; const p = new THREE.CylinderGeometry(0.08, 0.11, 10.5, 10); p.translate(x, 5.25, z); B.addGeo(p, 'white', true); B.phys.addCyl(x, z, 0.14, 0, 10.5, 'prop'); out.flags?.push({ x, z, h: 10.5, w: 2.8, kind: 'nation' }); }

  // ---------------- inside: a mahogany dado with a brass rail, a brass cornice, round both rooms
  const dado = (x0, z0, x1, z1) => { B.box(x0, FY, z0, x1, FY + 1.3, z1, mahog, ncn); B.box(x0, FY + 1.3, z0, x1, FY + 1.36, z1, brass, ncn); };
  const cornice = (R) => { for (const [a, b, c, d] of [[R.x0, R.z0, R.x1, R.z0 + 0.1], [R.x0, R.z0, R.x0 + 0.1, R.z1], [R.x1 - 0.1, R.z0, R.x1, R.z1], [R.x0, R.z1 - 0.1, R.x1, R.z1]]) B.box(a, HC - 0.55, b, c, HC - 0.3, d, brass, ncn); };
  dado(O.x0, O.z0, O.x1, O.z0 + 0.05); dado(O.x0, O.z0, O.x0 + 0.05, O.z1); dado(O.x1 - 0.05, O.z0, O.x1, O.z1);
  dado(O.x0, O.z1 - 0.05, cx - 2.05, O.z1); dado(cx + 2.05, O.z1 - 0.05, O.x1, O.z1);
  dado(V.x0, V.z0, V.x0 + 0.05, V.z1); dado(V.x1 - 0.05, V.z0, V.x1, V.z1);
  dado(V.x0, V.z0, cx - 2.05, V.z0 + 0.05); dado(cx + 2.05, V.z0, V.x1, V.z0 + 0.05);
  dado(V.x0, V.z1 - 0.05, cx - 2.15, V.z1); dado(cx + 2.15, V.z1 - 0.05, V.x1, V.z1);
  cornice(O); cornice(V);

  // ---------------- the Supreme Admiral's Office
  const DZ = -179.6, CZ = DZ - 1.6;
  // the dais against the north wall, carpeted in navy, with a brass nosing
  B.box(cx - 3.2, FY - 0.05, O.z0, cx + 3.2, DY, -177.6, mahog, { tag: 'floor' });
  B.box(cx - 3.0, DY, O.z0, cx + 3.0, DY + 0.012, -177.78, navy, ncn);
  B.box(cx - 3.22, DY - 0.03, -177.62, cx + 3.22, DY + 0.004, -177.56, brass, ncn);
  // the VII crest over the desk between two framed charts
  { const CT = crestTex(); const m = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshStandardMaterial({ map: CT, transparent: true, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }));
    m.position.set(cx, FY + 5.1, O.z0 + 0.06); m.userData.zone = 'out'; B.extra.push(m); }
  for (const sx of [-1, 1]) nframed(B, chartTex(), 3.0, 1.9, cx + sx * 3.7, FY + 3.6, O.z0, 'n', brass);
  // the desk, facing down the room to the door, and the chair behind it, facing the desk
  B.box(cx - 1.8, DY, DZ - 0.7, cx + 1.8, DY + 0.72, DZ + 0.6, mahog, nc);
  B.box(cx - 1.95, DY + 0.72, DZ - 0.82, cx + 1.95, DY + 0.82, DZ + 0.72, 'ebony', nc);
  B.box(cx - 0.55, DY + 0.82, DZ - 0.45, cx + 0.55, DY + 0.83, DZ + 0.2, navy, ncn);
  B.box(cx - 0.42, DY + 0.83, DZ - 0.32, cx + 0.3, DY + 0.84, DZ + 0.1, 'paper', ncn);
  B.phys.addBox(cx - 1.95, DY, DZ - 0.82, cx + 1.95, DY + 0.82, DZ + 0.72, 'desk');
  const CH = { x: cx, y: DY + 0.5, z: CZ, yaw: 0, foot: DY, kind: 'desk', taken: null };
  B.box(CH.x - 0.4, DY, CH.z - 0.38, CH.x + 0.4, DY + 0.48, CH.z + 0.38, navy, nc);
  B.box(CH.x - 0.42, DY, CH.z - 0.44, CH.x + 0.42, DY + 1.73, CH.z - 0.32, mahog, nc);
  B.box(CH.x - 0.46, DY + 1.73, CH.z - 0.47, CH.x + 0.46, DY + 1.85, CH.z - 0.29, gilt, nc);
  for (const sx of [-1, 1]) B.box(CH.x + sx * 0.44 - 0.05, DY + 0.48, CH.z - 0.38, CH.x + sx * 0.44 + 0.05, DY + 0.74, CH.z + 0.32, mahog, nc);
  for (const sx of [-1, 1]) B.instance('armchair', FURN.armchair, 'velvetBlue', cx + sx * 1.4, FY, -176.0, Math.PI);   // for those called before the desk
  // the runner from the door to the dais
  B.box(cx - 1.4, FY, -177.5, cx + 1.4, FY + 0.018, O.z1 - 0.35, navy, ncn);
  for (const sx of [-1, 1]) B.box(cx + sx * 1.4 - 0.06, FY, -177.5, cx + sx * 1.4 + 0.06, FY + 0.018, O.z1 - 0.35, brass, ncn);
  // the side walls: banners between the windows, sconces, the fleet's honours board
  for (const [fx, ry, o] of [[O.x0, Math.PI / 2, 1], [O.x1, -Math.PI / 2, -1]]) for (const z of [-178.5, -168.5]) plane(B, BT, 1.4, 3.6, fx + o * 0.03, FY + 4.3, z, ry);
  for (const z of [-183.0, -173.5]) sconce(B, O.x0 + 0.02, FY + 2.9, z, Math.PI / 2);
  nframed(B, nhonors('FLEET HONORS', ['The Fleet', 'The Academy', 'The Republic']), 1.6, 2.0, O.x1, FY + 3.2, -173.5, 'w', brass);
  // the nautical chart table, on its legs, by the west windows
  const WX = 775.7, WZ = -172.0;
  for (const [lx, lz] of [[-0.95, -1.85], [0.95, -1.85], [-0.95, 1.85], [0.95, 1.85]]) B.box(WX + lx - 0.07, FY, WZ + lz - 0.07, WX + lx + 0.07, FY + 0.8, WZ + lz + 0.07, mahog, nc);
  B.box(WX - 1.0, FY + 0.66, WZ - 1.9, WX + 1.0, FY + 0.8, WZ + 1.9, mahog, nc);
  B.box(WX - 1.1, FY + 0.8, WZ - 2.0, WX + 1.1, FY + 0.9, WZ + 2.0, 'woodDark', nc);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.8), new THREE.MeshStandardMaterial({ map: chartTex(), roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.45 }));
    m.material.emissiveMap = m.material.map; m.rotation.x = -Math.PI / 2; m.position.set(WX, FY + 0.905, WZ); m.userData.zone = 'out'; B.extra.push(m); }
  B.phys.addBox(WX - 1.1, FY, WZ - 2.0, WX + 1.1, FY + 0.9, WZ + 2.0, 'table');
  shipModel(B, WX, FY + 0.92, WZ - 0.6, 0.5, 1.0); shipModel(B, WX + 0.2, FY + 0.92, WZ + 0.9, 1.1, 0.9);
  // the uniform and regalia stand in the north-east corner, facing the room
  const RX = 785.2, RZ = -183.0;
  B.box(RX - 0.4, FY, RZ - 0.55, RX + 0.4, FY + 0.18, RZ + 0.55, mahog, nc);
  { const post = new THREE.CylinderGeometry(0.05, 0.06, 1.55, 10); post.translate(RX, FY + 0.95, RZ); B.addGeo(post, 'woodDark', true); }
  B.box(RX - 0.16, FY + 0.75, RZ - 0.34, RX + 0.16, FY + 1.75, RZ + 0.34, navy, ncn);
  for (const sz of [-1, 1]) B.box(RX - 0.14, FY + 1.75, RZ + sz * 0.4 - 0.12, RX + 0.14, FY + 1.8, RZ + sz * 0.4 + 0.12, gilt, ncn);
  B.phys.addBox(RX - 0.4, FY, RZ - 0.55, RX + 0.4, FY + 2.0, RZ + 0.55, 'prop');
  // the south wall, either side of the door: the roll of honour and the ocean; the way out over the door
  nframed(B, nhonors('ROLL OF HONOR', ['Supreme Admirals', 'of the Naval Academy', '', 'Seven-Star Admirals', 'VII', '', 'Lost at Sea', 'Remembered always']), 2.0, 2.5, cx - 3.8, FY + 3.2, O.z1, 's', brass);
  nframed(B, oceanTex(), 2.6, 2.2, cx + 3.8, FY + 3.2, O.z1, 's', brass);
  plane(B, nexitTex('TO THE HALL OF THE FLEET'), 1.6, 0.47, cx, FY + 4.75, O.z1 - 0.03, Math.PI, { glow: true });
  for (const d of [-5.6, 5.6]) sconce(B, cx + d, FY + 2.9, O.z1 - 0.02, Math.PI);
  // the ceiling: dark beams across the room, two chandeliers
  for (const z of [-181.6, -179.0, -176.4, -173.8, -171.2, -168.6, -166.0]) B.box(O.x0, HC - 0.28, z - 0.12, O.x1, HC, z + 0.12, 'woodDark', ncn);
  for (const z of [-177.7, -169.9]) {
    B.instance('chFrame', FURN.chandelierFrame, 'brass', cx, HC - 1.4 * 1.1, z, 0, 1.1, 1.1, 1.1, false);
    B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', cx, HC - 1.4 * 1.1, z, 0, 1.1, 1.1, 1.1, false);
    B.light(cx, HC - 2.1, z, 0xffd9a0, 36, 20, 'no:office'); }
  B.room('no:office', "The Supreme Admiral's Office", 'The Naval Academy \u00b7 the Admiralty Building', O.x0, O.z0, O.x1, O.z1, -1, HC + 0.5, { indoor: true, reverb: 0.55, surface: 'wood', pri: 4 });

  // ---------------- the Hall of the Fleet: a navy runner from the front doors to the office door, benches under the windows
  B.box(cx - 1.4, FY, V.z0 + 0.3, cx + 1.4, FY + 0.018, V.z1 - 0.3, navy, ncn);
  for (const sx of [-1, 1]) B.box(cx + sx * 1.4 - 0.06, FY, V.z0 + 0.3, cx + sx * 1.4 + 0.06, FY + 0.018, V.z1 - 0.3, brass, ncn);
  B.instance('bench', FURN.bench, mahog, V.x0 + 0.5, FY, -160.2, Math.PI / 2);
  B.instance('bench', FURN.bench, mahog, V.x1 - 0.5, FY, -160.2, -Math.PI / 2);
  for (const [fx, ry, o] of [[V.x0, Math.PI / 2, 1], [V.x1, -Math.PI / 2, -1]]) for (const z of [-162.6, -157.8]) plane(B, BT, 1.0, 2.6, fx + o * 0.03, FY + 3.6, z, ry);
  nframed(B, PT.tex, 3.0, 0.7, cx, FY + 4.82, V.z0, 'n', brass);   // over the office door
  for (const sx of [-1, 1]) { if (sx > 0) nframed(B, chartTex(), 2.0, 1.3, cx + sx * 4.6, FY + 2.9, V.z0, 'n', brass); sconce(B, cx + sx * 2.7, FY + 2.6, V.z0 + 0.02, 0); sconce(B, cx + sx * 2.7, FY + 2.6, V.z1 - 0.02, Math.PI); }
  // west of the office door: the chain of command, from the Commander-in-Chief down (game/chaincommand.js)
  chainBoard(B, cx - 4.6, FY + 2.8, V.z0, 'n', { key: 'naval', title: 'THE CHAIN OF COMMAND', sub: 'THE NAVAL ACADEMY \u00b7 THE ADMIRALTY', back: 'academy' });
  plane(B, nexitTex('TO THE NAVAL ACADEMY GROUNDS'), 1.6, 0.47, cx, FY + 4.75, V.z1 - 0.03, Math.PI, { glow: true });
  B.instance('chFrame', FURN.chandelierFrame, 'brass', cx, HC - 1.4 * 0.9, (V.z0 + V.z1) / 2, 0, 0.9, 0.9, 0.9, false);
  B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', cx, HC - 1.4 * 0.9, (V.z0 + V.z1) / 2, 0, 0.9, 0.9, 0.9, false);
  B.light(cx, HC - 1.7, (V.z0 + V.z1) / 2, 0xffd9a0, 22, 14, 'no:vest');
  B.room('no:vest', 'The Hall of the Fleet', "The Admiralty Building \u00b7 the Supreme Admiral's Office", V.x0, V.z0, V.x1, V.z1, -1, HC + 0.5, { indoor: true, reverb: 0.45, surface: 'marble', pri: 4 });

  B.spot({ kind: 'no:desk', x: cx, y: DY + 1.0, z: DZ + 1.6, r: 2.4, label: "Sit at the Supreme Admiral's Desk" });
  B.spot({ kind: 'no:desk2', x: CH.x, y: DY + 0.8, z: CH.z - 0.9, r: 1.2, label: "Sit at the Supreme Admiral's Desk" });
  B.spot({ kind: 'no:chart', x: WX + 1.8, y: FY + 1.1, z: WZ, r: 2.2, label: 'The nautical chart table: fleet review and inspection orders' });
  B.spot({ kind: 'no:regalia', x: RX - 1.0, y: FY + 1.1, z: RZ, r: 1.8, label: 'The uniform and regalia stand' });
  B.spot({ kind: 'no:door', x: cx, y: FY + 1.1, z: A.z1 + 1.8, r: 2.4, room: 'naval', label: "The Admiralty Building: the Supreme Admiral's Office" });
  // the way out: inside the front doors of the Hall of the Fleet, and by the office door, as at the Military College
  B.spot({ kind: 'no:exit', x: cx, y: FY + 1.1, z: A.z1 - 1.6, r: 2.2, label: 'Out to the Naval Academy' });
  B.spot({ kind: 'no:exit', x: cx + 2.4, y: FY + 1.1, z: MID + 1.6, r: 1.4, label: 'Out to the Naval Academy' });
  out.navalOfficeDoor = { x: A.entry.x, y: A.entry.y, z: A.entry.z };
  out.admiralty = { entry: { ...A.entry }, front: { ...A.front }, chair: CH, desk: { x: cx, z: DZ }, fy: FY };
  return { chair: CH };
}
export function paintAdmiraltyNation(out, nation) {
  for (const p of out?.admiraltyPlaques || []) { try { nplaque(p, nation); } catch (e) { /* */ } }
  // JAP-58: repaint the Admiralty Building banners with the nation's real name and monogram (never blank, never SPQR)
  const B0 = out?.admiraltyBanner; if (B0) { try { const img = bannerCanvas(nation || ''); B0.cx.clearRect(0, 0, B0.w, B0.h); B0.cx.drawImage(img.c, 0, 0); B0.tex.needsUpdate = true; } catch (e) { console.warn('admiralty banner', e); } }
}
