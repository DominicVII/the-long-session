// JAP-44: the Military College's Command Building (the Commander-in-Chief's Office and the School Halls) on the east lawn,
// the Academy Scoreboards by the assault course and the parade ground, and the Collegiate Stadium behind the College.
// buildSuite is the earlier suite built off the map; it is kept only so that a career saved inside it comes back out.
import * as THREE from 'three';
import { signTexture, G as FURN } from './furniture.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chainBoard } from './chainboard.js';
import { sgPortraitMeshes } from './sgportrait.js';

export const SUITE = { x: -5300, z: -3000 };
export const OFFICE = { x0: -5318, x1: -5282, z0: -3026, z1: -3004, h: 9 };
export const VEST = { x0: -5304, x1: -5296, z0: -3004, z1: -2998, h: 5 };
export const CORR = { x0: -5302.5, x1: -5297.5, z0: -2998, z1: -2966, h: 5 };
export const HALLS = [
  { key: 'strategy', name: 'Strategy Hall', sub: 'Tactics, maps and the war game', x0: -5320, x1: -5302.5, z0: -2997, z1: -2983, door: -2990, board: 'strategy' },
  { key: 'const', name: 'Constitutional & History Hall', sub: 'The Constitution, the Congresses and the record', x0: -5297.5, x1: -5280, z0: -2997, z1: -2983, door: -2990, board: 'const' },
  { key: 'eng', name: 'Engineering & Artillery Hall', sub: 'Bridges, fortification and the guns', x0: -5320, x1: -5302.5, z0: -2981, z1: -2967, door: -2974, board: 'eng' },
  { key: 'strategy2', name: 'Military Intelligence Hall', sub: 'Sources, ciphers and the estimate', x0: -5297.5, x1: -5280, z0: -2981, z1: -2967, door: -2974, board: 'strategy' },
];
export const STAD = { x0: 578, x1: 652, z0: -320, z1: -248, cx: 615, cz: -284, cw: 11, cl: 5.5 };
// the Naval Academy's own field, north of its wall, built to the same plan as the Collegiate Stadium
export const NSTAD = { x0: 785, x1: 859, z0: -314, z1: -242, cx: 822, cz: -278, cw: 11, cl: 5.5 };
export function buildAcademyStadium(B, out, T, tag) {
  const o = { flags: out.flags };
  buildAthleticComplex(B, o, T, T.cx, null);
  return { board: o.collegeStadBoard, net: o.collegeNet };
}
export function buildNavalStadium(B, out) {
  const o = { flags: out.flags };
  buildAthleticComplex(B, o, NSTAD, NSTAD.cx, null);
  out.navalStadBoard = o.collegeStadBoard; out.navalNet = o.collegeNet;
  B.room('na:stadium', 'The Naval Academy Stadium', 'North of the Naval Academy \u00b7 the Admirals at home', NSTAD.x0, NSTAD.z0, NSTAD.x1, NSTAD.z1, -1, 30, { indoor: false, reverb: 0.1, surface: 'concrete', pri: 1 });
  B.box(NSTAD.cx - 3.5, -0.3, NSTAD.z1, NSTAD.cx + 3.5, 0.03, -236, 'gravel', { tag: 'walk', cast: false });   // the walk from the academy's north wall
}
export const collegeAnnexClear = (x, z) => commandBuildingClear(x, z) || x > STAD.x0 - 8 && x < STAD.x1 + 8 && z > STAD.z0 - 8 && z < -236;
// JAP-58: keep trees and props off the standalone Command Building and its steps
export const commandBuildingClear = (x, z) => (x > 653.5 && x < 691.2 && z > -173.6 && z < -139.6) || (x > 665.2 && x < 691.2 && z > -201.2 && z < -170.5);

const nc = { collide: false }, ncn = { collide: false, cast: false };
function mat(M, k, o) { if (!M[k]) { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = 1; m.name = k; M[k] = m; } return k; }
function plane(B, tex, w, h, x, y, z, ry = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.8, side: THREE.DoubleSide, emissive: o.glow ? 0xffffff : 0x000000, emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ? 0.55 : 0 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = o.zone || 'out'; B.extra.push(m); return m;
}
export function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, cx: c.getContext('2d'), tex: t, w, h }; }

function nationMonogram(name) {
  const raw = String(name || 'The Republic').trim();
  const cleaned = raw.replace(/^(the\s+)?(republic|kingdom|empire|commonwealth|dominion|federation|principality|duchy|grand duchy|free state|state)\s+of\s+/i, '').trim() || raw;
  const words = cleaned.split(/[\s\-']+/).filter((w) => w && !/^(of|the|and|de|la|du|des)$/i.test(w));
  if (words.length >= 2) return words.slice(0, 4).map((w) => w[0].toUpperCase()).join(' · ');
  const w = (words[0] || raw).replace(/[^A-Za-z]/g, '').toUpperCase();
  return (w.length >= 3 ? w.slice(0, 3) : w || 'R').split('').join(' · ');
}
function bannerTex(kind, nation = '') { return bannerCanvas(kind, nation).tex; }
function bannerCanvas(kind, nation = '') {
  const T = canvasTex(256, 640), x = T.cx;
  const bg = kind === 'crimson' ? '#7a1220' : '#e8721c';
  x.fillStyle = bg; x.fillRect(0, 0, 256, 640);
  x.fillStyle = '#d4af37'; x.fillRect(0, 0, 256, 22); x.fillRect(0, 560, 256, 18); x.fillRect(10, 0, 8, 560); x.fillRect(238, 0, 8, 560);
  x.fillStyle = bg; x.beginPath(); x.moveTo(0, 578); x.lineTo(128, 640); x.lineTo(256, 578); x.lineTo(256, 640); x.lineTo(0, 640); x.fill();
  x.fillStyle = '#d4af37'; x.beginPath(); x.moveTo(14, 578); x.lineTo(128, 626); x.lineTo(242, 578); x.fill();
  x.beginPath(); x.ellipse(128, 250, 34, 60, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(96, 230); x.quadraticCurveTo(30, 170, 22, 250); x.quadraticCurveTo(60, 240, 100, 290); x.fill();
  x.beginPath(); x.moveTo(160, 230); x.quadraticCurveTo(226, 170, 234, 250); x.quadraticCurveTo(196, 240, 156, 290); x.fill();
  x.beginPath(); x.arc(140, 180, 18, 0, 7); x.fill();
  x.fillStyle = '#f3e3b0'; x.font = '700 44px Georgia, serif'; x.textAlign = 'center';
  x.fillText(nationMonogram(nation), 128, 384);
  const nn = String(nation || 'THE NATION').toUpperCase().slice(0, 22);
  x.fillStyle = '#e8cf96'; x.font = '700 18px Georgia, serif';
  x.fillText(nn, 128, 422);
  x.fillStyle = '#d4af37'; x.fillRect(58, 434, 140, 2);
  x.fillStyle = '#f3e3b0'; x.font = '600 22px Georgia, serif';
  x.fillText('COMMANDER', 128, 468); x.fillText('IN CHIEF', 128, 498);
  return T;
}

function eagle(B, x, y, z, ry, s = 1) {
  const put = (g) => { g.rotateY(ry); g.translate(x, y, z); B.addGeo(g, 'bronze', true); };
  const body = new THREE.SphereGeometry(0.22 * s, 12, 10); body.scale(0.8, 1.5, 0.7); put(body);
  const head = new THREE.SphereGeometry(0.11 * s, 10, 8); head.translate(0, 0.42 * s, 0.04 * s); put(head);
  const beak = new THREE.ConeGeometry(0.04 * s, 0.14 * s, 6); beak.rotateX(Math.PI / 2); beak.translate(0, 0.41 * s, 0.18 * s); beak.rotateY(ry); beak.translate(x, y, z); B.addGeo(beak, 'gold', false);
  for (const sx of [-1, 1]) { const w = new THREE.BoxGeometry(0.62 * s, 0.34 * s, 0.04 * s); w.rotateZ(sx * 0.45); w.translate(sx * 0.42 * s, 0.2 * s, 0); put(w);
    for (let k = 0; k < 4; k++) { const f = new THREE.BoxGeometry(0.1 * s, 0.26 * s, 0.03 * s); f.rotateZ(sx * 0.2); f.translate(sx * (0.22 + k * 0.15) * s, (0.02 - k * 0.03) * s, 0); put(f); } }
  const tail = new THREE.BoxGeometry(0.22 * s, 0.28 * s, 0.04 * s); tail.translate(0, -0.42 * s, 0); put(tail);
}

export function buildSuite(G, Builder) {
  const M = G.M, B = new Builder(G.phys, M), S = SUITE, O = OFFICE, V = VEST, C = CORR;
  const crimson = mat(M, 'co:crimson', { color: 0x7a1220, roughness: 0.85 });
  const orange = mat(M, 'co:orange', { color: 0xe8721c, roughness: 0.8 });
  const porph = mat(M, 'co:porphyry', { color: 0x5a2230, roughness: 0.3 });
  const gilt = 'gold';
  // ---------------- the imperial office shell
  B.box(O.x0 - 0.4, -0.4, O.z0 - 0.4, O.x1 + 0.4, 0, O.z1 + 0.4, 'marble', { tag: 'floor', cast: false });
  B.box(O.x0 - 0.4, 0, O.z0 - 0.4, O.x1 + 0.4, 0.12, O.z1 + 0.4, 'marble', { tag: 'floor', cast: false });   // JAP-60: solid floor slab above the ground plane
  B.box(O.x0 - 0.4, O.h, O.z0 - 0.4, O.x1 + 0.4, O.h + 0.4, O.z1 + 0.4, 'ceiling', { cast: false });
  B.box(O.x0 - 0.4, 0, O.z0 - 0.4, O.x1 + 0.4, O.h, O.z0, 'marbleWall', { tag: 'wall' });
  B.box(O.x0 - 0.4, 0, O.z0, O.x0, O.h, O.z1, 'marbleWall', { tag: 'wall' });
  B.box(O.x1, 0, O.z0, O.x1 + 0.4, O.h, O.z1, 'marbleWall', { tag: 'wall' });
  B.wallX(O.x0, O.x1, O.z1 + 0.2, 0, O.h, 0.4, 'marbleWall', [{ at: S.x, w: 3.2, h: 4.4 }]);
  for (const [a, b, c, d] of [[O.x0, O.z0, O.x1, O.z0 + 0.06], [O.x0, O.z0, O.x0 + 0.06, O.z1], [O.x1 - 0.06, O.z0, O.x1, O.z1]]) B.box(a, 0, b, c, 1.3, d, porph, ncn);
  B.box(O.x0, O.h - 0.6, O.z0, O.x1, O.h - 0.35, O.z0 + 0.12, gilt, ncn);
  B.box(O.x0, O.h - 0.6, O.z0, O.x0 + 0.12, O.h - 0.35, O.z1, gilt, ncn); B.box(O.x1 - 0.12, O.h - 0.6, O.z0, O.x1, O.h - 0.35, O.z1, gilt, ncn);
  // coffered ceiling
  for (let x = O.x0 + 3; x < O.x1; x += 3) B.box(x - 0.14, O.h - 0.32, O.z0, x + 0.14, O.h, O.z1, gilt, ncn);
  for (let z = O.z0 + 2.75; z < O.z1; z += 2.75) B.box(O.x0, O.h - 0.32, z - 0.14, O.x1, O.h, z + 0.14, gilt, ncn);
  for (let x = O.x0 + 1.5; x < O.x1; x += 3) for (let z = O.z0 + 1.4; z < O.z1; z += 2.75) { const g = new THREE.SphereGeometry(0.22, 10, 6); g.scale(1, 0.35, 1); g.translate(x, O.h - 0.08, z); B.addGeo(g, gilt, false); }
  // marble columns
  // JAP-60: columns that would stand inside the war-map table are left out
  for (const x of [O.x0 + 6, O.x1 - 6]) for (const z of [O.z0 + 4.5, O.z0 + 9, O.z0 + 13.5, O.z0 + 18]) { if (Math.abs(x - (S.x - 10.5)) < 2.55 + 0.55 && Math.abs(z - (O.z0 + 12)) < 1.65 + 0.55) continue; B.column(x, z, 0, O.h - 0.3, 0.55, 'marbleWall'); }
  // carpet runner
  B.box(S.x - 2.6, 0.125, O.z0 + 5.5, S.x + 2.6, 0.14, O.z1, crimson, ncn);   // JAP-60: on the raised floor
  for (const sx of [-1, 1]) { B.box(S.x + sx * 2.6 - 0.08, 0.125, O.z0 + 5.5, S.x + sx * 2.6 + 0.08, 0.144, O.z1, orange, ncn); B.box(S.x + sx * 2.85 - 0.05, 0.125, O.z0 + 5.5, S.x + sx * 2.85 + 0.05, 0.144, O.z1, gilt, ncn); }   // JAP-60: on the raised floor
  // banners
  const nn = G.seed?.nation?.name || '';
  const bc = bannerTex('crimson', nn), bo = bannerTex('orange', nn);
  for (let i = 0; i < 4; i++) { const z = O.z0 + 3 + i * 5;
    plane(B, i % 2 ? bo : bc, 1.8, 4.6, O.x0 + 0.1, 5.2, z, Math.PI / 2, { zone: 'in' });
    plane(B, i % 2 ? bc : bo, 1.8, 4.6, O.x1 - 0.1, 5.2, z, -Math.PI / 2, { zone: 'in' });
    for (const xx of [O.x0 + 0.12, O.x1 - 0.12]) B.box(xx - 0.04, 7.5, z - 1.1, xx + 0.04, 7.56, z + 1.1, gilt, ncn); }
  for (const sx of [-1, 1]) plane(B, sx < 0 ? bc : bo, 2.2, 5.4, S.x + sx * 9.5, 5.0, O.z0 + 0.1, 0, { zone: 'in' });
  plane(B, signTexture([nationMonogram(nn), (nn || 'THE REPUBLIC').toUpperCase()], { w: 1024, h: 220, bg: '#2a1618', fg: '#f3e3b0', size: 64 }), 5.4, 1.15, S.x, 7.0, O.z0 + 0.12, 0, { zone: 'in' });
  // bronze eagle standards
  for (const sx of [-1, 1]) { const x = S.x + sx * 6.2, z = O.z0 + 4.2;
    B.box(x - 0.45, 0, z - 0.45, x + 0.45, 0.3, z + 0.45, 'marbleWall', nc);
    const p = new THREE.CylinderGeometry(0.05, 0.06, 3.6, 10); p.translate(x, 2.1, z); B.addGeo(p, 'bronze', true);
    B.box(x - 0.7, 3.25, z - 0.04, x + 0.7, 3.4, z + 0.04, 'bronze', ncn);
    eagle(B, x, 3.75, z, 0, 1.1);
    plane(B, sx < 0 ? bc : bo, 1.0, 1.6, x, 2.45, z + 0.03, 0, { zone: 'in' });
    B.phys.addCyl(x, z, 0.45, 0, 3.6, 'prop');
  }
  // the carved Imperial Desk
  const DZ = O.z0 + 4.6;
  B.box(S.x - 4.2, 0, DZ - 2.6, S.x + 4.2, 0.3, DZ + 2.2, porph, { tag: 'floor' });
  B.box(S.x - 4.2, 0.3, DZ - 2.6, S.x + 4.2, 0.34, DZ - 2.45, gilt, ncn);
  B.box(S.x - 1.9, 0.3, DZ - 0.7, S.x + 1.9, 1.05, DZ + 0.6, 'walnut', nc);
  B.box(S.x - 2.05, 1.05, DZ - 0.82, S.x + 2.05, 1.16, DZ + 0.72, 'ebony', nc);
  B.box(S.x - 1.9, 0.36, DZ + 0.6, S.x + 1.9, 0.98, DZ + 0.64, gilt, ncn);
  eagle(B, S.x, 0.68, DZ + 0.66, 0, 0.55);
  B.box(S.x - 0.5, 1.16, DZ - 0.3, S.x + 0.4, 1.175, DZ + 0.25, 'paper', ncn);
  B.box(S.x + 0.9, 1.16, DZ - 0.2, S.x + 1.3, 1.24, DZ + 0.1, gilt, ncn);
  { const sh = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 8); sh.translate(S.x - 1.3, 1.41, DZ); B.addGeo(sh, 'brass', false); const lb = new THREE.SphereGeometry(0.16, 10, 8); lb.scale(1.4, 0.6, 1); lb.translate(S.x - 1.3, 1.7, DZ + 0.05); B.addGeo(lb, 'lampGlow', false); }
  B.phys.addBox(S.x - 2.05, 0.3, DZ - 0.82, S.x + 2.05, 1.16, DZ + 0.72, 'desk');
  B.box(S.x - 0.36, 0.3, DZ - 1.85, S.x + 0.36, 0.8, DZ - 1.15, crimson, nc);
  B.box(S.x - 0.38, 0.3, DZ - 1.9, S.x + 0.38, 1.9, DZ - 1.78, gilt, nc);
  B.box(S.x - 0.32, 0.84, DZ - 1.86, S.x + 0.32, 1.84, DZ - 1.8, crimson, ncn);
  eagle(B, S.x, 2.05, DZ - 1.84, 0, 0.45);
  // the tactical war-map table
  const WX = S.x - 10.5, WZ = O.z0 + 12;
  B.box(WX - 2.4, 0, WZ - 1.5, WX + 2.4, 0.85, WZ + 1.5, 'walnut', nc);
  B.box(WX - 2.55, 0.85, WZ - 1.65, WX + 2.55, 0.95, WZ + 1.65, 'woodDark', nc);
  const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 3.1), new THREE.MeshStandardMaterial({ map: WM.tex, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set(WX, 0.955, WZ); B.extra.push(m); }
  for (const [dx, dz, col] of [[-1.2, 0.4, crimson], [0.6, -0.5, 'fabricBlue'], [1.4, 0.7, orange], [-0.3, -0.9, 'fabricBlue']]) { const u = new THREE.BoxGeometry(0.16, 0.12, 0.16); u.translate(WX + dx, 1.01, WZ + dz); B.addGeo(u, col, false); }
  B.phys.addBox(WX - 2.55, 0, WZ - 1.65, WX + 2.55, 0.95, WZ + 1.65, 'table');
  // portrait and bust alcove
  { const ax = O.x1, az = O.z0 + 12;
    B.box(ax - 0.08, 1.6, az - 3.2, ax, 6.6, az + 3.2, porph, ncn);
    const PT = canvasTex(512, 700); paintPortrait(PT.cx, PT.w, PT.h);
    B.box(ax - 0.16, 2.6, az - 1.2, ax - 0.08, 6.2, az + 1.2, gilt, ncn);
    plane(B, PT.tex, 2.1, 3.3, ax - 0.17, 4.4, az, -Math.PI / 2, { zone: 'in' });
    for (const dz of [-2.4, 2.4]) {
      B.box(ax - 0.9, 0, az + dz - 0.4, ax - 0.1, 1.25, az + dz + 0.4, 'marbleWall', nc);
      const bust = new THREE.SphereGeometry(0.24, 14, 10); bust.scale(0.9, 1.15, 0.95); bust.translate(ax - 0.5, 1.75, az + dz); B.addGeo(bust, 'marbleWall', true);
      const sh = new THREE.CylinderGeometry(0.3, 0.36, 0.3, 14); sh.scale(1, 1, 0.7); sh.translate(ax - 0.5, 1.38, az + dz); B.addGeo(sh, 'marbleWall', true);
      const laurel = new THREE.TorusGeometry(0.2, 0.03, 6, 18); laurel.rotateX(Math.PI / 2.4); laurel.translate(ax - 0.5, 1.95, az + dz); B.addGeo(laurel, gilt, false);
    }
  }
  for (const sx of [-1, 1]) { B.box(S.x + sx * 3.2 - 0.3, 0, O.z0 + 9.6, S.x + sx * 3.2 + 0.3, 0.46, O.z0 + 10.2, crimson, nc); B.box(S.x + sx * 3.2 - 0.3, 0.46, O.z0 + 10.1, S.x + sx * 3.2 + 0.3, 1.1, O.z0 + 10.2, crimson, nc); }
  for (const z of [O.z0 + 5, O.z0 + 11, O.z0 + 17]) { const r = new THREE.TorusGeometry(0.9, 0.06, 8, 24); r.rotateX(Math.PI / 2); r.translate(S.x, O.h - 1.6, z); B.addGeo(r, gilt, false); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const b = new THREE.SphereGeometry(0.09, 8, 6); b.translate(S.x + Math.cos(a) * 0.9, O.h - 1.45, z + Math.sin(a) * 0.9); B.addGeo(b, 'lampGlow', false); }
    const c = new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4); c.translate(S.x, O.h - 0.8, z); B.addGeo(c, 'brass', false);
    B.light(S.x, O.h - 1.8, z, 0xffd9a0, 40, 22, 'co:office'); }
  B.room('co:office', "The Commander-in-Chief's Office", 'The Military College \u00b7 the imperial suite', O.x0, O.z0, O.x1, O.z1, -1, O.h + 0.5, { indoor: true, reverb: 0.6, surface: 'marble', pri: 4 });

  // ---------------- the vestibule and the corridor
  B.box(V.x0 - 0.3, -0.4, V.z0, V.x1 + 0.3, 0, V.z1, 'marble', { tag: 'floor', cast: false });
  B.box(V.x0 - 0.3, 0.12, V.z0, V.x1 + 0.3, 0, V.z1, 'marble', { tag: 'floor', cast: false });   // JAP-60 raised slab
  B.box(V.x0 - 0.3, V.h, V.z0, V.x1 + 0.3, V.h + 0.3, V.z1, 'ceiling', { cast: false });
  B.wallZ(V.z0, V.z1, V.x0 - 0.15, 0, V.h, 0.3, 'panel');
  B.wallZ(V.z0, V.z1, V.x1 + 0.15, 0, V.h, 0.3, 'panel');
  B.box(V.x0 - 0.3, 0, V.z0, S.x - 1.6, V.h, V.z0 + 0.01, 'panel', { tag: 'wall' }); B.box(S.x + 1.6, 0, V.z0, V.x1 + 0.3, V.h, V.z0 + 0.01, 'panel', { tag: 'wall' });
  B.box(O.x0, 0, O.z1, V.x0 - 0.3, O.h, O.z1 + 0.4, 'marbleWall', { tag: 'wall' }); B.box(V.x1 + 0.3, 0, O.z1, O.x1, O.h, O.z1 + 0.4, 'marbleWall', { tag: 'wall' });
  B.wallX(V.x0 - 0.3, V.x1 + 0.3, V.z1 + 0.15, 0, V.h, 0.3, 'panel', [{ at: S.x, w: 3.0, h: 3.6 }]);
  // the doors out, in the vestibule's west wall... placed on the east wall instead: a pair of doors
  B.box(V.x1 + 0.01, 0, V.z0 + 1.9, V.x1 + 0.04, 3.4, V.z0 + 4.1, 'woodDark', ncn);
  B.room('co:vest', "The Commander-in-Chief's Office", 'The vestibule', V.x0 - 0.3, V.z0, V.x1 + 0.3, V.z1, -1, V.h + 0.5, { indoor: true, reverb: 0.4, surface: 'marble', pri: 4 });
  B.light(S.x, V.h - 0.6, (V.z0 + V.z1) / 2, 0xffd9a0, 14, 10, 'co:vest');
  plane(B, signTexture(['SCHOOL HALLS', '\u2191'], { w: 512, h: 200, bg: '#2a2116', fg: '#e8cf96', size: 60 }), 1.8, 0.7, S.x, 4.1, V.z1 + 0.32, 0, { zone: 'in' });

  B.box(C.x0 - 0.3, -0.4, C.z0, C.x1 + 0.3, 0, C.z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
  B.box(C.x0 - 0.3, 0.12, C.z0, C.x1 + 0.3, 0, C.z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });   // JAP-60 raised slab
  B.box(C.x0 - 0.3, C.h, C.z0, C.x1 + 0.3, C.h + 0.3, C.z1 + 0.3, 'ceiling', { cast: false });
  B.wallZ(C.z0, C.z1, C.x0 - 0.15, 0, C.h, 0.3, 'plaster', [{ at: -2990, w: 2.2, h: 3.2 }, { at: -2974, w: 2.2, h: 3.2 }]);
  B.wallZ(C.z0, C.z1, C.x1 + 0.15, 0, C.h, 0.3, 'plaster', [{ at: -2990, w: 2.2, h: 3.2 }, { at: -2974, w: 2.2, h: 3.2 }]);
  B.wallX(C.x0 - 0.3, C.x1 + 0.3, C.z1 + 0.15, 0, C.h, 0.3, 'plaster');
  B.room('co:corr', 'The School Halls', 'The Military College \u00b7 the corridor', C.x0 - 0.3, C.z0, C.x1 + 0.3, C.z1, -1, C.h + 0.5, { indoor: true, reverb: 0.5, surface: 'wood', pri: 4 });
  for (const z of [-2994, -2982, -2970]) B.light(S.x, C.h - 0.4, z, 0xffe2b8, 12, 10, 'co:corr');
  for (const Hh of HALLS) { const west = Hh.x1 < S.x; const t = signTexture([Hh.name.toUpperCase()], { w: 1024, h: 128, bg: '#2a2116', fg: '#e8cf96', size: 60 });
    plane(B, t, 3.0, 0.4, west ? C.x0 - 0.31 : C.x1 + 0.31, 3.55, Hh.door, west ? Math.PI / 2 : -Math.PI / 2, { zone: 'in' }); }

  // ---------------- the School Halls
  const boards = {};
  for (const Hh of HALLS) {
    const west = Hh.x1 < S.x, fx = west ? Hh.x0 : Hh.x1, o = west ? 1 : -1;
    B.box(Hh.x0 - 0.3, -0.4, Hh.z0 - 0.3, Hh.x1 + 0.3, 0, Hh.z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
    B.box(Hh.x0 - 0.3, 0, Hh.z0 - 0.3, Hh.x1 + 0.3, 0.12, Hh.z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });   // JAP-60 raised slab
    B.box(Hh.x0 - 0.3, 5, Hh.z0 - 0.3, Hh.x1 + 0.3, 5.3, Hh.z1 + 0.3, 'ceiling', { cast: false });
    B.box(Hh.x0 - 0.3, 0, Hh.z0 - 0.3, Hh.x1 + 0.3, 5, Hh.z0, 'plaster', { tag: 'wall' });
    B.box(Hh.x0 - 0.3, 0, Hh.z1, Hh.x1 + 0.3, 5, Hh.z1 + 0.3, 'plaster', { tag: 'wall' });
    B.box(west ? Hh.x0 - 0.3 : Hh.x1, 0, Hh.z0, west ? Hh.x0 : Hh.x1 + 0.3, 5, Hh.z1, 'plaster', { tag: 'wall' });
    for (const z of [Hh.z0 + 3.5, Hh.z0 + 7, Hh.z0 + 10.5]) B.box(west ? Hh.x0 - 0.02 : Hh.x1 - 0.02, 1.4, z - 0.8, west ? Hh.x0 + 0.02 : Hh.x1 + 0.02, 4.0, z + 0.8, 'window', ncn);
    const bz0 = Hh.door - 3.2, bz1 = Hh.door + 3.2;
    B.box(fx + Math.min(0, o * 0.1), 1.0, bz0 - 0.1, fx + Math.max(0, o * 0.1), 3.9, bz1 + 0.1, 'woodDark', ncn);
    const BD = canvasTex(1024, 480); boards[Hh.key] = BD;
    plane(B, BD.tex, 6.2, 2.7, fx + o * 0.11, 2.45, Hh.door, west ? Math.PI / 2 : -Math.PI / 2, { zone: 'in' });
    const MP = canvasTex(512, 384); if (Hh.board === 'const') paintConst(MP.cx, MP.w, MP.h); else paintWarMap(MP.cx, MP.w, MP.h, Hh.board === 'eng');
    plane(B, MP.tex, 3.0, 2.25, fx + o * 0.08, 2.6, Hh.door + 5.0, west ? Math.PI / 2 : -Math.PI / 2, { zone: 'in' });
    const dx = fx + o * 2.2;
    B.box(Math.min(fx, fx + o * 4.4), 0, Hh.z0 + 0.3, Math.max(fx, fx + o * 4.4), 0.25, Hh.z1 - 0.3, 'wood', { tag: 'floor' });
    B.box(dx - 0.45, 0.25, Hh.door + 2.4, dx + 0.45, 1.0, Hh.door + 4.0, 'woodDark', nc);
    B.box(dx - 0.4, 0.25, Hh.door - 3.9, dx + 0.4, 1.25, Hh.door - 3.1, 'walnut', nc);
    B.box(dx - 0.5, 1.25, Hh.door - 4.0, dx + 0.5, 1.32, Hh.door - 3.0, 'woodDark', ncn);
    const seats = [];
    for (let r = 0; r < 4; r++) { const x = fx + o * (6.2 + r * 2.5);
      for (let k = 0; k < 4; k++) { const z = Hh.z0 + 2.4 + k * 3.0;
        B.box(x - 0.4, 0.72, z - 0.62, x + 0.4, 0.76, z + 0.62, 'wood', nc); for (const dz of [-0.55, 0.55]) B.box(x - 0.36, 0, z + dz - 0.03, x + 0.36, 0.72, z + dz + 0.03, 'iron', ncn);
        B.phys.addBox(x - 0.4, 0, z - 0.62, x + 0.4, 0.76, z + 0.62, 'desk');
        // JAP-58: the chair stands BEHIND its desk, on the side away from the front chalkboard, with its backrest on the far side,
        // so every cadet faces the lectern and the board (before, the chair sat between the desk and the board, facing the back wall)
        const cx = x + o * 0.75; B.box(cx - 0.22, 0.44, z - 0.22, cx + 0.22, 0.48, z + 0.22, 'woodDark', nc); B.box(cx + o * 0.22 - 0.02, 0.48, z - 0.22, cx + o * 0.22 + 0.02, 0.95, z + 0.22, 'woodDark', nc);
        seats.push({ x: cx, y: 0.46, z, yaw: west ? -Math.PI / 2 : Math.PI / 2, kind: 'chair', taken: null });
      } }
    for (const z of [Hh.z0 + 4, Hh.z1 - 4]) { const g = new THREE.SphereGeometry(0.18, 10, 8); g.translate((Hh.x0 + Hh.x1) / 2, 4.6, z); B.addGeo(g, 'lampGlow', false); }
    B.light((Hh.x0 + Hh.x1) / 2, 4.4, Hh.door, 0xfff0d8, 22, 16, 'co:' + Hh.key);
    B.room('co:' + Hh.key, 'The ' + Hh.name, 'The Military College \u00b7 ' + Hh.sub, Hh.x0, Hh.z0, Hh.x1, Hh.z1, -1, 5.5, { indoor: true, reverb: 0.45, surface: 'wood', pri: 4 });
    Hh.seats = seats; Hh.front = { x: dx, z: Hh.door - 3.5, yaw: west ? -Math.PI / 2 : Math.PI / 2 };
  }
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  G.director?.spots.push(
    { kind: 'co:exit', x: V.x1 + 0.1, y: 1.1, z: V.z0 + 3, r: 1.6, label: 'Out to the Military College' },
    { kind: 'co:desk', x: S.x, y: 1.3, z: DZ - 1.5, r: 2.3, label: "Sit at the Commander-in-Chief's Desk" },
    { kind: 'co:war', x: WX + 2.6, y: 1.1, z: WZ, r: 2.2, label: 'The tactical war-map table: war-room orders' },
  );
  return { boards, entry: { x: S.x, y: 0.05, z: V.z0 + 3.0, yaw: Math.PI }, hallsEntry: { x: S.x, y: 0.05, z: -2994, yaw: Math.PI }, desk: { x: S.x, z: DZ } };
}

function paintWarMap(cx, w, h, eng) {
  cx.fillStyle = '#d9cba4'; cx.fillRect(0, 0, w, h);
  cx.strokeStyle = 'rgba(90,70,40,.35)'; cx.lineWidth = 1; for (let x = 0; x < w; x += w / 16) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, h); cx.stroke(); } for (let y = 0; y < h; y += h / 10) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke(); }
  cx.strokeStyle = '#4f7fb0'; cx.lineWidth = h / 40; cx.beginPath(); cx.moveTo(0, h * 0.62); cx.bezierCurveTo(w * 0.3, h * 0.5, w * 0.55, h * 0.78, w, h * 0.58); cx.stroke();
  cx.strokeStyle = '#8a6a3a'; cx.lineWidth = 3; for (const [a, b, r] of [[0.25, 0.3, 0.12], [0.7, 0.25, 0.1], [0.5, 0.4, 0.08]]) for (let k = 1; k <= 3; k++) { cx.beginPath(); cx.ellipse(a * w, b * h, r * w * k / 3, r * h * k / 2.2, 0.2, 0, 7); cx.stroke(); }
  const unit = (x, y, col, t) => { cx.fillStyle = col; cx.fillRect(x * w - 22, y * h - 14, 44, 28); cx.strokeStyle = '#1a1a1a'; cx.lineWidth = 2; cx.strokeRect(x * w - 22, y * h - 14, 44, 28); cx.beginPath(); cx.moveTo(x * w - 22, y * h - 14); cx.lineTo(x * w + 22, y * h + 14); cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 14px Georgia'; cx.textAlign = 'center'; cx.fillText(t, x * w, y * h + 5); };
  unit(0.2, 0.45, '#2c4f8a', 'II'); unit(0.34, 0.36, '#2c4f8a', 'IV'); unit(0.72, 0.42, '#9b2335', 'I'); unit(0.82, 0.3, '#9b2335', 'III');
  cx.strokeStyle = '#1d1d1d'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(w * 0.36, h * 0.4); cx.quadraticCurveTo(w * 0.5, h * 0.25, w * 0.66, h * 0.4); cx.stroke();
  if (eng) { cx.strokeStyle = '#3a2a1a'; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(w * 0.5, h * 0.5); cx.lineTo(w * 0.5, h * 0.7); cx.stroke(); }
  cx.fillStyle = '#2a2116'; cx.font = '700 26px Georgia, serif'; cx.textAlign = 'left'; cx.fillText(eng ? 'ENGINEERING: THE RIVER CROSSING' : 'TACTICAL WAR MAP', 18, 34);
}
function paintConst(cx, w, h) {
  cx.fillStyle = '#efe6cf'; cx.fillRect(0, 0, w, h); cx.strokeStyle = '#6a4a22'; cx.lineWidth = 8; cx.strokeRect(8, 8, w - 16, h - 16);
  cx.fillStyle = '#2a2116'; cx.textAlign = 'center'; cx.font = '700 34px Georgia, serif'; cx.fillText('THE CONSTITUTION', w / 2, 64);
  cx.font = 'italic 20px Georgia, serif'; ['Article I \u00b7 The Congress', 'Article II \u00b7 The Executive', 'Article III \u00b7 The Courts', 'Article IV \u00b7 The States', 'The record of the Congresses'].forEach((t, i) => cx.fillText(t, w / 2, 120 + i * 46));
}
function paintPortrait(cx, w, h) {
  const g = cx.createRadialGradient(w / 2, h * 0.4, 40, w / 2, h * 0.5, h * 0.7); g.addColorStop(0, '#5a4632'); g.addColorStop(1, '#1c140d'); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  cx.fillStyle = '#2b2330'; cx.beginPath(); cx.moveTo(w * 0.2, h); cx.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.5, h * 0.58); cx.quadraticCurveTo(w * 0.75, h * 0.62, w * 0.8, h); cx.fill();
  cx.fillStyle = '#7a1220'; cx.beginPath(); cx.moveTo(w * 0.3, h * 0.64); cx.quadraticCurveTo(w * 0.5, h * 0.74, w * 0.78, h * 0.6); cx.lineTo(w * 0.8, h * 0.72); cx.quadraticCurveTo(w * 0.5, h * 0.86, w * 0.26, h * 0.76); cx.fill();
  cx.fillStyle = '#d8b08a'; cx.beginPath(); cx.ellipse(w / 2, h * 0.4, w * 0.13, h * 0.13, 0, 0, 7); cx.fill();
  cx.fillStyle = '#3a2a1a'; cx.beginPath(); cx.ellipse(w / 2, h * 0.31, w * 0.14, h * 0.06, 0, Math.PI, 0); cx.fill();
  cx.strokeStyle = '#d4af37'; cx.lineWidth = 7; cx.beginPath(); cx.ellipse(w / 2, h * 0.29, w * 0.16, h * 0.035, 0, 0, 7); cx.stroke();
  cx.fillStyle = '#e8cf96'; cx.font = '600 26px Georgia, serif'; cx.textAlign = 'center'; cx.fillText('COMMANDERS-IN-CHIEF', w / 2, h * 0.95);
}

// ------------------------------------------------------------------ outdoors

// JAP-75: the Collegiate Stadium becomes the Collegiate Athletic Complex: artificial turf apron, rubberized track,
// paved concourse, dasher-topped bowl wall, two-tier covered grandstands (Generals west, Admirals east), press box,
// floodlight towers, sideline shelters and tunnels, a grand scoreboard tower, and a brick-and-limestone facade.
function turfTexture() {
  const T = canvasTex(512, 1024), x = T.cx, w = 512, h = 1024;
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#2c6b33' : '#31763a'; x.fillRect(0, i * h / 16, w, h / 16 + 1); }
  let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(20,60,24,0.35)' : 'rgba(120,190,110,0.22)'; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  T.tex.wrapS = T.tex.wrapT = THREE.RepeatWrapping; return T.tex;
}
function trackTexture() {
  const T = canvasTex(256, 256), x = T.cx;
  x.fillStyle = '#a4442f'; x.fillRect(0, 0, 256, 256);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5000; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(60,20,12,0.3)' : 'rgba(230,150,120,0.25)'; x.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  x.fillStyle = 'rgba(245,240,230,0.85)'; for (const u of [8, 68, 128, 188, 248]) x.fillRect(u - 2, 0, 4, 256);
  T.tex.wrapS = T.tex.wrapT = THREE.RepeatWrapping; T.tex.repeat.set(6, 1); return T.tex;
}
function buildAthleticComplex(B, out, T, gx, K) {
  const M = B.m, cx = T.cx, cz = T.cz, cw = 11, cl = 5.5;
  const add = (geo, m, cast = true) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.userData.zone = 'out'; B.extra.push(mesh); return mesh; };
  const flat = (tex, color, rough, x0, z0, x1, z1, y, repeat) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    if (tex && repeat) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat[0], uv.getY(i) * repeat[1]); }
    const m = add(g, new THREE.MeshStandardMaterial({ map: tex || null, color: tex ? 0xffffff : color, roughness: rough }), false);
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); return m;
  };
  const beam = (a, b, r, key) => {   // a round strut from a to b
    const A = new THREE.Vector3(...a), C = new THREE.Vector3(...b), d = C.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2);
    B.addGeo(g, key, true);
  };
  mat(M, 'cac:crimson', { color: 0x9b2335, roughness: 0.85 });
  mat(M, 'cac:gold', { color: 0xd4af37, roughness: 0.45, metalness: 0.35 });
  mat(M, 'cac:navy', { color: 0x1f3a6e, roughness: 0.85 });
  mat(M, 'cac:white', { color: 0xf4f1e6, roughness: 0.8 });
  mat(M, 'cac:steel', { color: 0x9aa1a8, roughness: 0.4, metalness: 0.7 });
  mat(M, 'cac:lime', { color: 0xd8cfba, roughness: 0.8 });
  mat(M, 'cac:dark', { color: 0x14171c, roughness: 0.6 });
  mat(M, 'cac:roof', { color: 0x5c6470, roughness: 0.55, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fb4cc, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.55 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xfff3c4, emissiveIntensity: 1.6, roughness: 0.3 });

  // ---------------- surfaces: paved concourse, rubberized athletic track, artificial turf apron
  B.box(T.x0, -0.3, T.z0, T.x1, 0.02, T.z1, 'concrete', { tag: 'walk', cast: false });
  const TR = { x0: cx - 14.7, x1: cx + 14.7, z0: cz - 22.6, z1: cz + 22.6 }, TF = { x0: cx - 13.5, x1: cx + 13.5, z0: cz - 20.4, z1: cz + 20.4 };
  const trackTex = trackTexture();
  flat(trackTex, 0, 0.85, TR.x0, TR.z0, TR.x1, TF.z0, 0.03, [8, 1]);
  flat(trackTex, 0, 0.85, TR.x0, TF.z1, TR.x1, TR.z1, 0.03, [8, 1]);
  for (const [a, b] of [[TR.x0, TF.x0], [TF.x1, TR.x1]]) { const m = flat(trackTex, 0, 0.85, a, TF.z0, b, TF.z1, 0.03, [6, 1]); }
  flat(turfTexture(), 0, 0.95, TF.x0, TF.z0, TF.x1, TF.z1, 0.03, [3, 5]);
  // concourse paving bands in limestone around the bowl
  for (const [x0, z0, x1, z1] of [[T.x0 + 0.5, T.z1 - 4.2, T.x1 - 0.5, T.z1 - 3.8], [T.x0 + 0.5, T.z0 + 0.8, T.x1 - 0.5, T.z0 + 1.1]]) B.box(x0, 0.02, z0, x1, 0.028, z1, 'cac:lime', ncn);

  // the pong court apron and lines, unchanged in place (game/attendance.js takes the net down for the other sports)
  B.box(cx - cw - 2.5, 0.03, cz - cl - 2.5, cx + cw + 2.5, 0.05, cz + cl + 2.5, 'field', { tag: 'walk', cast: false });
  const ln = (x0, z0, x1, z1) => B.box(x0, 0.05, z0, x1, 0.058, z1, 'white', ncn);
  ln(cx - cw, cz - cl, cx + cw, cz - cl + 0.08); ln(cx - cw, cz + cl - 0.08, cx + cw, cz + cl); ln(cx - cw, cz - cl, cx - cw + 0.08, cz + cl); ln(cx + cw - 0.08, cz - cl, cx + cw, cz + cl);
  ln(cx - cw, cz - 0.04, cx + cw, cz + 0.04); ln(cx - 0.04, cz - cl, cx + 0.04, cz + cl);
  const netPart = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.6 })); m.position.set(x, y, z); m.castShadow = true; m.userData.zone = 'out'; B.extra.push(m); return m; };
  out.collegeNet = [netPart(0.12, 0.95, 0.12, 0x2a2d31, cx, 0.525, cz - cl - 0.6), netPart(0.12, 0.95, 0.12, 0x2a2d31, cx, 0.525, cz + cl + 0.6), netPart(0.04, 0.1, 2 * cl + 1.2, 0xf2f0e8, cx, 0.95, cz)];

  // ---------------- low concrete bowl wall with team dasher tops (openings at the south entry and the two tunnels)
  const WX = 14.85, WZ0 = cz - 22.8, WZ1 = cz + 22.8;
  const wallRun = (x0, z0, x1, z1, dash) => { B.box(x0, 0, z0, x1, 0.95, z1, 'concrete', { tag: 'wall' }); B.box(x0 - 0.02, 0.95, z0 - 0.02, x1 + 0.02, 1.08, z1 + 0.02, dash, ncn); };
  for (const side of [-1, 1]) {
    const xa = cx + side * WX - 0.15, xb = cx + side * WX + 0.15, dash = side < 0 ? 'cac:crimson' : 'cac:navy';
    wallRun(xa, WZ0, xb, cz - 12.5, dash); wallRun(xa, cz - 10.5, xb, cz + 10.5, dash); wallRun(xa, cz + 12.5, xb, WZ1, dash);   // gaps: player tunnels
    for (const z of [cz - 12.5, cz - 10.5, cz + 10.5, cz + 12.5]) B.box(xa - 0.06, 0, z - 0.12, xb + 0.06, 1.2, z + 0.12, 'cac:gold', ncn);
  }
  wallRun(cx - WX, WZ0 - 0.15, cx + WX, WZ0 + 0.15, 'cac:crimson');
  wallRun(cx - WX, WZ1 - 0.15, cx - 3.2, WZ1 + 0.15, 'cac:navy'); wallRun(cx + 3.2, WZ1 - 0.15, cx + WX, WZ1 + 0.15, 'cac:navy');   // south entry gap
  for (const sx of [-1, 1]) B.box(cx + sx * 3.2 - 0.15, 0, WZ1 - 0.25, cx + sx * 3.2 + 0.15, 1.3, WZ1 + 0.25, 'cac:lime', ncn);

  // ---------------- team sideline shelters (dugouts) and player tunnels
  for (const side of [-1, 1]) {
    const col = side < 0 ? 'cac:crimson' : 'cac:navy', seat = side < 0 ? 'cac:gold' : 'cac:white';
    for (const zc of [cz - 5.6, cz + 5.6]) {
      const xi = cx + side * 13.55, xo = cx + side * 14.65, x0 = Math.min(xi, xo), x1 = Math.max(xi, xo);
      B.box(x0, 0, zc - 2.6, x1, 2.3, zc - 2.45, col, ncn); B.box(x0, 0, zc + 2.45, x1, 2.3, zc + 2.6, col, ncn);   // end walls
      B.box(side < 0 ? x0 : x1 - 0.12, 0, zc - 2.6, side < 0 ? x0 + 0.12 : x1, 2.3, zc + 2.6, col, ncn);          // back wall
      const bench = side < 0 ? x0 + 0.15 : x1 - 0.6; B.box(bench, 0.42, zc - 2.3, bench + 0.45, 0.5, zc + 2.3, seat, ncn);
      B.box(x0 - 0.25, 2.3, zc - 2.85, x1 + 0.25, 2.45, zc + 2.85, 'cac:roof', ncn);
      B.box(x0 - 0.25, 2.05, zc - 2.85, x1 + 0.25, 2.3, zc - 2.78, 'cac:gold', ncn); B.box(x0 - 0.25, 2.05, zc + 2.78, x1 + 0.25, 2.3, zc + 2.85, 'cac:gold', ncn);
    }
    // tunnels through the stand front, with a dark mouth and a team-colour portal
    for (const zc of [cz - 11.5, cz + 11.5]) {
      const a = cx + side * 14.8, b = cx + side * 16.2, x0 = Math.min(a, b), x1 = Math.max(a, b);
      for (const zz of [zc - 1.25, zc + 1.05]) B.box(x0, 0, zz, x1, 2.9, zz + 0.2, 'cac:lime', ncn);
      B.box(x0, 2.7, zc - 1.25, x1, 2.95, zc + 1.25, col, ncn);
      B.box(side < 0 ? x1 - 0.06 : x0, 0, zc - 1.05, side < 0 ? x1 : x0 + 0.06, 2.7, zc + 1.05, 'cac:dark', ncn);
    }
  }

  // ---------------- grandstands: lower tier (kept exactly where the seat camera and crowd sit), upper tier, canopy
  const stand = (side) => {
    const home = side < 0, base = side < 0 ? cx - cw - 4 : cx + cw + 4;
    const seatA = home ? 'cac:crimson' : 'cac:navy', seatB = home ? 'cac:gold' : 'cac:white';
    const X = (d) => cx + side * d;                              // d = metres out from the centre line
    const span = (d0, d1) => [Math.min(X(d0), X(d1)), Math.max(X(d0), X(d1))];
    const bx = (d0, d1, y0, y1, z0, z1, key, o = ncn) => { const [a, b] = span(d0, d1); B.box(a, y0, z0, b, y1, z1, key, o); };
    const aisles = [-14.6, -7.3, 0, 7.3, 14.6].map((d) => cz + d);
    // lower tier: six rows, as before
    for (let r = 0; r < 6; r++) { const d = 15 + r * 1.1, y = 0.5 + r * 0.55;
      bx(d, d + 1.1, 0, y, cz - 18, cz + 18, 'concrete', { tag: 'stair' });
      bx(d + 0.1, d + 0.95, y, y + 0.42, cz - 17.5, cz + 17.5, r % 2 ? seatB : seatA); }
    // stair aisles cutting the seating, with pale step nosings
    for (const za of aisles) { bx(15, 21.6, 0, 0.02, za - 0.6, za + 0.6, 'concrete');
      for (let r = 0; r < 6; r++) { const d = 15 + r * 1.1, y = 0.5 + r * 0.55; bx(d, d + 1.1, y - 0.02, y + 0.015, za - 0.6, za + 0.6, 'cac:lime'); bx(d, d + 0.06, y, y + 0.02 + 0.27, za - 0.6, za + 0.6, 'cac:lime'); } }
    // front safety railing
    bx(14.95, 15.0, 0.5, 1.55, cz - 18, cz + 18, 'cac:steel');
    for (let z = cz - 18; z <= cz + 18.01; z += 2) bx(14.92, 15.03, 0.5, 1.6, z - 0.04, z + 0.04, 'cac:steel');
    // upper tier on a concrete deck: eight rows rising to the back
    bx(22.0, 31.4, 0, 4.3, cz - 18.6, cz + 18.6, 'concrete', { tag: 'wall' });
    for (let r = 0; r < 8; r++) { const d = 22.4 + r * 1.1, y = 4.75 + r * 0.55;
      bx(d, d + 1.1, 4.3, y, cz - 18.3, cz + 18.3, 'concrete');
      bx(d + 0.1, d + 0.95, y, y + 0.42, cz - 17.9, cz + 17.9, r % 2 ? seatB : seatA); }
    for (const za of aisles) for (let r = 0; r < 8; r++) { const d = 22.4 + r * 1.1, y = 4.75 + r * 0.55; bx(d, d + 1.1, y - 0.02, y + 0.015, za - 0.6, za + 0.6, 'cac:lime'); }
    // every place in both tiers is a seat you can take: one a metre along each row, clear of the stair aisles, facing the field
    { const seats = (B.autoSeats ||= []), yaw = -side * Math.PI / 2;
      const rowSeats = (d, y, half) => { for (let z = cz - half + 0.5; z <= cz + half - 0.5; z += 1.0) { if (aisles.some((za) => Math.abs(z - za) < 0.9)) continue; seats.push({ x: X(d + 0.5), y: y + 0.42, z, yaw, room: null, kind: 'bench', id: null, taken: null, auto: true }); } };
      for (let r = 0; r < 6; r++) rowSeats(15 + r * 1.1, 0.5 + r * 0.55, 17.5);
      for (let r = 0; r < 8; r++) rowSeats(22.4 + r * 1.1, 4.75 + r * 0.55, 17.9); }
    // upper front rail and the tier fascia facing the field
    bx(22.0, 22.08, 4.3, 5.4, cz - 18.6, cz + 18.6, 'cac:steel');
    bx(21.92, 22.02, 2.9, 4.3, cz - 18.6, cz + 18.6, home ? 'cac:crimson' : 'cac:navy');
    bx(21.9, 22.02, 2.75, 2.9, cz - 18.6, cz + 18.6, 'cac:gold');
    const fascia = home ? ['GENERALS SIDE \u00b7 MILITARY COLLEGE'] : ['ADMIRALS SIDE \u00b7 NAVAL ACADEMY'];
    plane(B, signTexture(fascia, { w: 2048, h: 160, bg: home ? '#9b2335' : '#1f3a6e', fg: home ? '#f3e3b0' : '#f4f1e6', size: 92 }), 26, 1.0, X(14.5), 10.9, cz, side < 0 ? Math.PI / 2 : -Math.PI / 2);   // on the canopy fascia, clear of the lower tier
    // back wall carrying the canopy, with the team banner on its field face
    bx(31.4, 31.9, 0, 12.6, cz - 18.9, cz + 18.9, 'brick', { tag: 'wall' });
    bx(31.36, 31.42, 8.6, 9.0, cz - 18.9, cz + 18.9, 'cac:lime');
    plane(B, signTexture(home ? ['MILITARY COLLEGE', 'GENERALS'] : ['NAVAL ACADEMY', 'ADMIRALS'], { w: 1024, h: 300, bg: home ? '#9b2335' : '#1f3a6e', fg: home ? '#f3e3b0' : '#f4f1e6', size: 96 }), 10, 2.6, X(31.34), 7.0, cz, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    // hanging banners along the upper tier front
    for (const dz of [-15, -9, 9, 15]) plane(B, signTexture([home ? 'GENERALS' : 'ADMIRALS'], { w: 256, h: 512, bg: home ? '#9b2335' : '#1f3a6e', fg: home ? '#f3e3b0' : '#f4f1e6', size: 44 }), 1.4, 2.6, X(21.86), 6.0, cz + dz, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    // canopy roof on steel columns at the back, cantilevered over both tiers
    bx(14.6, 32.2, 12.2, 12.6, cz - 19.2, cz + 19.2, 'cac:roof');
    bx(14.6, 14.9, 10.3, 12.2, cz - 19.2, cz + 19.2, home ? 'cac:crimson' : 'cac:navy');
    bx(14.55, 14.62, 10.3, 10.45, cz - 19.2, cz + 19.2, 'cac:gold'); bx(14.55, 14.62, 12.05, 12.2, cz - 19.2, cz + 19.2, 'cac:gold');
    for (let z = cz - 18; z <= cz + 18.01; z += 6) { bx(31.0, 31.4, 9.0, 12.2, z - 0.15, z + 0.15, 'cac:steel'); beam([X(31.0), 9.4, z], [X(16.0), 12.2, z], 0.09, 'cac:steel'); }
    // side walls closing the ends of the stand
    for (const z of [cz - 18.9, cz + 18.6]) bx(21.9, 31.9, 0, 9.0, z, z + 0.3, 'brick', { tag: 'wall' });
  };
  stand(-1); stand(1);

  // ---------------- raised press box and broadcast booth on the West (Generals) grandstand
  {
    const x0 = cx - 30.6, x1 = cx - 23.2;
    B.box(x0, 12.6, cz - 6.5, x1, 13.0, cz + 6.5, 'concrete', ncn);
    B.box(x0, 13.0, cz - 6.5, x0 + 0.3, 16.4, cz + 6.5, 'cac:lime', ncn);
    for (const z of [cz - 6.5, cz + 6.2]) B.box(x0, 13.0, z, x1, 16.4, z + 0.3, 'cac:lime', ncn);
    const gl = add(new THREE.BoxGeometry(0.08, 2.4, 12.4), glass, false); gl.position.set(x1 - 0.05, 14.5, cz);
    for (let z = cz - 6.5; z <= cz + 6.51; z += 1.55) B.box(x1 - 0.12, 13.0, z - 0.05, x1, 16.4, z + 0.05, 'cac:dark', ncn);
    B.box(x1 - 0.12, 13.0, cz - 6.5, x1, 13.35, cz + 6.5, 'cac:crimson', ncn); B.box(x1 - 0.12, 15.4, cz - 6.5, x1, 15.55, cz + 6.5, 'cac:gold', ncn);
    B.box(x0 - 0.4, 16.4, cz - 7.0, x1 + 0.6, 16.8, cz + 7.0, 'cac:roof', ncn);
    plane(B, signTexture(['COLLEGIATE ATHLETIC COMPLEX \u00b7 PRESS BOX'], { w: 2048, h: 128, bg: '#7a1220', fg: '#f3e3b0', size: 70 }), 7.2, 0.5, x1 + 0.62, 16.6, cz, Math.PI / 2);
    beam([cx - 27, 16.8, cz], [cx - 27, 20.6, cz], 0.06, 'cac:steel');
    for (const [dz, L] of [[0, 1.6], [0, 1.0]]) { const g = new THREE.CylinderGeometry(0.025, 0.025, L, 5); g.rotateX(Math.PI / 2); g.translate(cx - 27, 20.2 - (L > 1.2 ? 0 : 0.5), cz + dz); B.addGeo(g, 'cac:steel', true); }
    B.light(cx - 26, 15, cz, 0xfff1cf, 12, 14);
  }

  // ---------------- four floodlight towers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * 33.6, z = cz + sz * 24.4, top = 24;
    B.box(x - 1.1, 0, z - 1.1, x + 1.1, 0.6, z + 1.1, 'concrete', { tag: 'wall' });
    const legs = [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]];
    for (const [lx, lz] of legs) beam([x + lx, 0.6, z + lz], [x + lx * 0.35, top, z + lz * 0.35], 0.09, 'cac:steel');
    for (let y = 2.5; y < top - 0.5; y += 3) { const k = 0.8 - (0.8 - 0.28) * (y - 0.6) / (top - 0.6), k2 = 0.8 - (0.8 - 0.28) * (y + 3 - 0.6) / (top - 0.6);
      for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const [ax, az] = legs[i], [bxx, bz] = legs[j];
        beam([x + ax * k / 0.8, y, z + az * k / 0.8], [x + bxx * k / 0.8, y, z + bz * k / 0.8], 0.045, 'cac:steel');
        beam([x + ax * k / 0.8, y, z + az * k / 0.8], [x + bxx * k2 / 0.8, Math.min(y + 3, top), z + bz * k2 / 0.8], 0.035, 'cac:steel'); } }
    // lamp bank facing the field
    const bank = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 0.35), new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.5, metalness: 0.6 })); bank.add(frame);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.2), lampMat); l.position.set(-1.9 + i * 1.27, -0.62 + j * 1.25, 0.25); bank.add(l); }
    bank.position.set(x - sx * 0.6, top + 1.2, z - sz * 0.6); bank.lookAt(cx, 0, cz); bank.userData.zone = 'out'; B.extra.push(bank);
    B.light(x, top, z, 0xfff6dc, 60, 60);
  }

  // ---------------- grand scoreboard tower at the north end (out.collegeStadBoard is painted live)
  const SB = canvasTex(1024, 560); out.collegeStadBoard = SB;
  B.box(cx - 7.4, 0, T.z0 + 0.9, cx + 7.4, 1.2, T.z0 + 2.4, 'cac:lime', { tag: 'wall' });
  for (const sx of [-1, 1]) { const x = cx + sx * 6.4; B.box(x - 0.7, 0, T.z0 + 1.1, x + 0.7, 11.4, T.z0 + 2.2, 'brick', { tag: 'wall' }); B.box(x - 0.85, 11.4, T.z0 + 1.0, x + 0.85, 11.8, T.z0 + 2.3, 'cac:lime', ncn); }
  B.box(cx - 5.9, 1.2, T.z0 + 1.2, cx + 5.9, 8.0, T.z0 + 1.6, 'iron', { tag: 'wall' });
  plane(B, SB.tex, 10, 5.5, cx, 4.5, T.z0 + 1.62, 0, { glow: true });
  B.box(cx - 6.6, 8.0, T.z0 + 1.0, cx + 6.6, 8.35, T.z0 + 2.3, 'cac:lime', ncn);
  B.box(cx - 6.6, 8.35, T.z0 + 1.1, cx + 6.6, 11.2, T.z0 + 1.7, 'cac:crimson', ncn);
  plane(B, signTexture(['COLLEGIATE ATHLETIC COMPLEX', 'GENERALS v ADMIRALS'], { w: 1536, h: 300, bg: '#7a1220', fg: '#f3e3b0', size: 84 }), 12.4, 2.4, cx, 9.78, T.z0 + 1.72, 0);
  B.box(cx - 7.2, 11.8, T.z0 + 0.9, cx + 7.2, 12.3, T.z0 + 2.4, 'cac:roof', ncn);
  for (const sx of [-1, 1]) { const p = new THREE.CylinderGeometry(0.12, 0.12, 12, 8); p.translate(cx + sx * 24, 6, T.z0 + 2.5); B.addGeo(p, 'iron', true); out.flags?.push({ x: cx + sx * 24, z: T.z0 + 2.5, h: 12, w: 3.2, kind: 'nation' }); }

  // ---------------- brick and limestone outer facade with the grand entry arches
  const facade = (x0, z0, x1, z1) => { B.box(x0, 0, z0, x1, 6.2, z1, 'brick', { tag: 'wall' }); B.box(x0 - 0.08, 4.6, z0 - 0.08, x1 + 0.08, 5.0, z1 + 0.08, 'cac:lime', ncn); B.box(x0 - 0.12, 6.2, z0 - 0.12, x1 + 0.12, 6.6, z1 + 0.12, 'cac:lime', ncn); };
  facade(T.x0, T.z0, T.x1, T.z0 + 0.6); facade(T.x0, T.z0 + 0.6, T.x0 + 0.6, T.z1 - 0.6); facade(T.x1 - 0.6, T.z0 + 0.6, T.x1, T.z1 - 0.6);   // side walls butt the north and south walls instead of overlapping them at the corners
  facade(T.x0, T.z1 - 0.6, gx - 9.6, T.z1); facade(gx + 9.6, T.z1 - 0.6, T.x1, T.z1);
  for (let x = T.x0 + 3; x < T.x1 - 2; x += 6) for (const zf of [T.z0 - 0.12, T.z1 + 0.12]) if (Math.abs(x - gx) > 9.6) B.box(x - 0.35, 0, zf - 0.14, x + 0.35, 6.2, zf + 0.14, 'brick', ncn);
  for (let z = T.z0 + 3; z < T.z1 - 2; z += 6) for (const xf of [T.x0 - 0.12, T.x1 + 0.12]) B.box(xf - 0.14, 0, z - 0.35, xf + 0.14, 6.2, z + 0.35, 'brick', ncn);
  // entry gatehouse: three arches (centre grand arch on the campus walkway axis), limestone piers, attic and pediment sign
  const zs = T.z1, arch = (ax, half, spring, top) => {
    const sh = new THREE.Shape(); sh.moveTo(ax - half - 0.9, 0); sh.lineTo(ax - half, 0); sh.lineTo(ax - half, spring); sh.absarc(ax, spring, half, Math.PI, 0, true); sh.lineTo(ax + half, 0); sh.lineTo(ax + half + 0.9, 0); sh.lineTo(ax + half + 0.9, top); sh.lineTo(ax - half - 0.9, top); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(ax - half, 0); hole.lineTo(ax - half, spring); hole.absarc(ax, spring, half, Math.PI, 0, true); hole.lineTo(ax + half, 0); hole.closePath(); sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false }); g.translate(0, 0, zs - 1.0); B.addGeo(g, 'brick', true);
    B.phys.addBox(ax - half - 0.9, 0, zs - 1.0, ax - half, top, zs + 0.2, 'wall'); B.phys.addBox(ax + half, 0, zs - 1.0, ax + half + 0.9, top, zs + 0.2, 'wall');
    B.phys.addBox(ax - half, spring + half, zs - 1.0, ax + half, top, zs + 0.2, 'wall');
    const ring = new THREE.Shape(); ring.moveTo(ax - half - 0.3, spring); ring.absarc(ax, spring, half + 0.3, Math.PI, 0, true); ring.lineTo(ax + half, spring); ring.absarc(ax, spring, half, 0, Math.PI, false); ring.closePath();
    for (const zf of [zs + 0.2, zs - 1.08]) { const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.08, bevelEnabled: false }); rg.translate(0, 0, zf); B.addGeo(rg, 'cac:lime', false);
      for (const s of [-1, 1]) B.box(ax + s * (half + 0.15) - 0.15, 0, zf, ax + s * (half + 0.15) + 0.15, spring, zf + 0.08, 'cac:lime', ncn); }
    B.box(ax - 0.3, spring + half - 0.05, zs + 0.2, ax + 0.3, spring + half + 0.55, zs + 0.32, 'cac:lime', ncn);
  };
  arch(gx, 3.6, 3.6, 9.2); arch(gx - 7.0, 1.5, 2.6, 9.2); arch(gx + 7.0, 1.5, 2.6, 9.2);
  B.box(gx - 9.6, 9.2, zs - 1.1, gx + 9.6, 10.6, zs + 0.3, 'brick', ncn);
  B.box(gx - 9.8, 9.1, zs - 1.2, gx + 9.8, 9.35, zs + 0.4, 'cac:lime', ncn); B.box(gx - 9.9, 10.6, zs - 1.25, gx + 9.9, 11.0, zs + 0.45, 'cac:lime', ncn);
  for (const s of [-1, 1]) plane(B, signTexture(['COLLEGIATE ATHLETIC COMPLEX'], { w: 2048, h: 160, bg: '#7a1220', fg: '#f3e3b0', size: 100 }), 15, 1.1, gx, 9.9, zs + (s > 0 ? 0.32 : -1.12), s > 0 ? 0 : Math.PI);
  // paved entry plaza from the campus walkway through the arches
  B.box(gx - 9.5, 0.02, zs - 0.9, gx + 9.5, 0.03, zs + 3.5, 'pavers', { tag: 'walk', cast: false });
  for (const s of [-1, 1]) B.box(gx + s * 9.5 - 0.2, 0.02, zs + 0.3, gx + s * 9.5 + 0.2, 0.9, zs + 3.5, 'cac:lime', ncn);
}

export function buildCollegeAnnex(B, out, K) {
  const M = B.m, gx = K.gx, H = K.hall;
  const boards = out.collegeBoards = [];
  // the Hall is closed at its ends: a bronze tablet on each end wall tells the way to the Command Building on the east lawn,
  // on the plain brick between two of its ground-floor windows (the end windows
  // stand at z -151.8 and -148.2; the tablet and its frame span z -150.92 to -149.08, below their lintels at y 3.8)
  const tablet = (x, face, lines) => framed(B, fitSign(lines, { w: 1024, h: 1024, size: 120, bg: '#3a2a18', fg: '#f0dca8' }), 1.6, 1.6, x, 2.7, -150.0, face, 'bronze');
  tablet(H.x1, 'e', ['THE COMMAND BUILDING', "The Commander-in-Chief's Office", 'and the School Halls', 'Entrance by the south portico']);
  tablet(H.x0, 'w', ['THE COMMAND BUILDING', "The Commander-in-Chief's Office", 'and the School Halls', 'On the east lawn, beyond the Hall']);
  try { buildCommandBuilding(B, out, K); } catch (e) { console.warn('command building', e); }

  const board = (key, x, y, z, ry, w, h, title) => {
    const T = canvasTex(1024, 640); boards.push({ key, T, title });
    // two iron posts at the left and right edges, and a thin backing plate between the two faces: nothing crosses the display
    for (const sz of [-1, 1]) B.box(x - 0.14, 0, z + sz * (w / 2 + 0.06) - 0.09, x + 0.14, y + h / 2 + 0.85, z + sz * (w / 2 + 0.06) + 0.09, 'iron', { collide: false });
    B.box(x - 0.12, 0, z - w / 2 - 0.15, x + 0.12, y - h / 2 - 0.02, z + w / 2 + 0.15, 'iron', { tag: 'wall' });
    B.box(x - 0.1, y - h / 2 - 0.02, z - w / 2 - 0.06, x + 0.1, y + h / 2 + 0.06, z + w / 2 + 0.06, 'iron', { collide: false });
    plane(B, T.tex, w, h, x + 0.17, y, z, Math.PI / 2, { glow: true });
    plane(B, T.tex, w, h, x - 0.17, y, z, -Math.PI / 2, { glow: true });
    plane(B, signTexture([title], { w: 1024, h: 120, bg: '#7a1220', fg: '#f3e3b0', size: 58 }), w, 0.5, x + 0.18, y + h / 2 + 0.55, z, Math.PI / 2);
    plane(B, signTexture([title], { w: 1024, h: 120, bg: '#7a1220', fg: '#f3e3b0', size: 58 }), w, 0.5, x - 0.18, y + h / 2 + 0.55, z, -Math.PI / 2);
  };
  const Cc = K.course, zN = Cc.z1 - 2;
  board('course', Cc.x0 - 1.6, 2.6, zN - 1, 0, 4.6, 2.9, 'ACADEMY SCOREBOARD \u00b7 ASSAULT COURSE');
  B.spot({ kind: 'co:board', key: 'course', x: Cc.x0 - 0.2, y: 1.1, z: zN - 2.2, r: 1.5, room: 'college', label: 'Read the Academy Scoreboard' });
  const S = K.sq;
  board('parade', S.x1 + 4.6, 2.8, (S.z0 + S.z1) / 2, 0, 5.0, 3.1, 'ACADEMY SCOREBOARD \u00b7 HOUSE STANDINGS');   // JAP-58: clear of the east colonnade (656.6) and the lamp at (655.5, -104.5)
  B.spot({ kind: 'co:board', key: 'parade', x: S.x1 + 1.2, y: 1.1, z: (S.z0 + S.z1) / 2, r: 2.4, room: 'college', label: 'Read the Academy Scoreboard: house standings' });

  // ---------------- north gate and the Collegiate Stadium
  const T = STAD;
  B.box(gx - 3.5, -0.3, T.z1 + 1, gx + 3.5, 0.03, K.z0 + 1, 'gravel', { tag: 'walk', cast: false });
  for (const sx of [-1, 1]) { const x = gx + sx * 4.2; B.box(x - 0.6, 0, K.z0 - 0.7, x + 0.6, 8.4, K.z0 + 0.7, 'ashlar', { tag: 'wall' }); B.box(x - 0.8, 8.4, K.z0 - 0.9, x + 0.8, 8.8, K.z0 + 0.9, 'ashlar', ncn); }
  B.box(gx - 4.8, 7.8, K.z0 - 0.5, gx + 4.8, 8.5, K.z0 + 0.5, 'ashlar', ncn);
  plane(B, signTexture(['COLLEGIATE ATHLETIC COMPLEX'], { w: 1024, h: 120, bg: '#cfc4ab', fg: '#2a2116', size: 70 }), 8.4, 0.62, gx, 8.15, K.z0 - 0.52, Math.PI);
  plane(B, signTexture(['COLLEGIATE ATHLETIC COMPLEX'], { w: 1024, h: 120, bg: '#cfc4ab', fg: '#2a2116', size: 70 }), 8.4, 0.62, gx, 8.15, K.z0 + 0.52, 0);
  buildAthleticComplex(B, out, T, gx, K);
  B.room('co:stadium', 'The Collegiate Athletic Complex', 'Behind the Military College · Generals v Admirals', T.x0, T.z0, T.x1, T.z1, -1, 30, { indoor: false, reverb: 0.1, surface: 'concrete', pri: 1 });
  B.spot({ kind: 'co:stad', x: T.cx, y: 1.1, z: T.cz + 5.5 + 1.6, r: 2.6, label: 'The collegiate court: Generals v Admirals' });
  out.collegeStadium = { cx: T.cx, cz: T.cz, cw: 11, cl: 5.5 };
}

// ================================================================== The Command Building on the Military College campus
// A walk-in building on the east lawn of the Military College. Its floor stands on a stone plinth 0.45 m above the lawn and
// is reached by the steps of the portico. The south wing holds the School Halls corridor with two classrooms on either side
// of it and, at the corridor's north end, the Adjutant's office (west) and the Anteroom (east), where the duty officer keeps
// the door of the Commander-in-Chief's Office in the north wing. The office is laid out on its own centre line (x 678.2):
// the door, the carpet, the dais, the desk and the chair of state all stand on it, and no column stands on its floor.
// Every doorway hangs a pair of panelled leaves that swing open for whoever comes near.
export const CMD = {
  s: { x0: 655.2, x1: 689.6, z0: -172.2, z1: -144.2 },      // south wing: the corridor, four classrooms, the Adjutant and the Anteroom
  n: { x0: 666.8, x1: 689.6, z0: -199.6, z1: -171.8 },      // north wing: the Commander-in-Chief's Office
  cx: 672.4, ox: 678.2, fy: 0.45, dais: 0.2,
  corr: { x0: 669.9, x1: 674.9 },
  office: { x0: 667.2, x1: 689.2, z0: -199.2, z1: -172.2, h: 8.6 },
  adj: { x0: 655.6, x1: 669.6, z0: -171.8, z1: -167.75 },
  ante: { x0: 675.2, x1: 689.2, z0: -171.8, z1: -167.75 },
  vest: { x0: 669.9, x1: 674.9, z0: -171.8, z1: -167.75 },
  steps: { z0: -141.4, z1: -140.2 },
  entry: { x: 672.4, y: 0.55, z: -146.8, yaw: Math.PI },
  front: { x: 672.4, y: 0.1, z: -138.6, yaw: 0 },
  duty: { x: 686.45, z: -169.775, yaw: -Math.PI / 2 },
};
// each classroom's bounds are the faces of its real walls
export const CMD_HALLS = [
  { key: 'strategy', name: 'Strategy Hall', sub: 'Tactics, maps and the war game', x0: 655.6, x1: 669.6, z0: -167.45, z1: -156.05, door: -162.0, board: 'strategy' },
  { key: 'eng', name: 'Engineering & Artillery Hall', sub: 'Bridges, fortification and the guns', x0: 655.6, x1: 669.6, z0: -155.75, z1: -144.6, door: -150.0, board: 'eng' },
  { key: 'const', name: 'Constitutional & History Hall', sub: 'The Constitution, the Congresses and the record', x0: 675.2, x1: 689.2, z0: -167.45, z1: -156.05, door: -162.0, board: 'const' },
  { key: 'strategy2', name: 'Military Intelligence Hall', sub: 'Sources, ciphers and the estimate', x0: 675.2, x1: 689.2, z0: -155.75, z1: -144.6, door: -150.0, board: 'strategy' },
];

// Imperial framing for a doorway (the leaves are hung in it by hangDoors): stepped walnut and marbleWall architraves, slender side pilasters with plinth bases and capitals,
// a cornice entablature with gilt molding, and a flush brass threshold.
function imperialFrame(B, cx, cz, w, h, axis, y0 = 0) {
  const hw = w / 2, nc2 = { collide: false, cast: false }, wood = 'walnut', stone = 'marbleWall';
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
// a framed picture / plaque hung on a wall. face: 'n'|'s'|'e'|'w' = the direction the picture looks
function framed(B, tex, w, h, x, y, z, face, frame = 'gold') {
  const t = 0.05, f = 0.12;
  if (face === 'n' || face === 's') { const o = face === 'n' ? 1 : -1;
    B.box(x - w / 2 - f, y - h / 2 - f, z, x + w / 2 + f, y + h / 2 + f, z + o * t, frame, ncn);
    if (tex) plane(B, tex, w, h, x, y, z + o * (t + 0.01), face === 'n' ? 0 : Math.PI, { zone: 'out' });
  } else { const o = face === 'e' ? 1 : -1;
    B.box(x, y - h / 2 - f, z - w / 2 - f, x + o * t, y + h / 2 + f, z + w / 2 + f, frame, ncn);
    if (tex) plane(B, tex, w, h, x + o * (t + 0.01), y, z, face === 'e' ? Math.PI / 2 : -Math.PI / 2, { zone: 'out' });
  }
}
function sconceAt(B, x, y, z, face) {
  const d = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] }[face];
  B.box(x - 0.07 + Math.min(0, d[0]) * 0.08, y - 0.2, z - 0.07 + Math.min(0, d[1]) * 0.08, x + 0.07 + Math.max(0, d[0]) * 0.08, y + 0.2, z + 0.07 + Math.max(0, d[1]) * 0.08, 'brass', ncn);
  const g = new THREE.SphereGeometry(0.11, 8, 6); g.scale(1, 1.5, 1); g.translate(x + d[0] * 0.26, y + 0.22, z + d[1] * 0.26); B.addGeo(g, 'lampGlow', false);
  const a = new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6); if (d[0]) a.rotateZ(Math.PI / 2); else a.rotateX(Math.PI / 2); a.translate(x + d[0] * 0.14, y + 0.05, z + d[1] * 0.14); B.addGeo(a, 'brass', false);
}
function textTex(lines, o = {}) { return signTexture(lines, { w: o.w || 1024, h: o.h || 512, bg: o.bg || '#2a1618', fg: o.fg || '#f3e3b0', size: o.size || 64 }); }
function honorsTex(title, rows) {
  const T = canvasTex(768, 960), x = T.cx;
  x.fillStyle = '#1d2a22'; x.fillRect(0, 0, 768, 960); x.strokeStyle = '#d4af37'; x.lineWidth = 14; x.strokeRect(14, 14, 740, 932);
  x.fillStyle = '#f3e3b0'; x.textAlign = 'center'; x.font = '700 58px Georgia, serif'; x.fillText(title, 384, 110);
  x.fillStyle = '#d4af37'; x.fillRect(180, 136, 408, 4);
  x.font = '600 40px Georgia, serif'; rows.forEach((r, i) => { x.fillStyle = i % 2 ? '#e8cf96' : '#f3e3b0'; x.fillText(r, 384, 220 + i * 70); });
  return T.tex;
}
function muralTex(kind) {
  const T = canvasTex(1024, 640), x = T.cx, w = 1024, h = 640;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, kind === 'sea' ? '#9cc3dc' : '#d9b98a'); g.addColorStop(0.55, kind === 'sea' ? '#e8dcc0' : '#efdcb4'); g.addColorStop(0.56, kind === 'sea' ? '#2f6284' : '#7d8a4e'); g.addColorStop(1, kind === 'sea' ? '#1b3b52' : '#4f5a30');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (kind === 'sea') {
    x.fillStyle = '#f4efe0'; for (const [sx, sy, s] of [[300, 380, 1], [640, 420, 0.8], [820, 360, 0.6]]) { x.beginPath(); x.moveTo(sx - 90 * s, sy); x.lineTo(sx + 90 * s, sy); x.lineTo(sx + 60 * s, sy + 26 * s); x.lineTo(sx - 60 * s, sy + 26 * s); x.fill();
      x.fillRect(sx - 3, sy - 150 * s, sx + 3, sy); x.beginPath(); x.moveTo(sx + 6, sy - 145 * s); x.lineTo(sx + 70 * s, sy - 10); x.lineTo(sx + 6, sy - 10); x.fill(); }
  } else {
    x.fillStyle = '#3a3026'; x.fillRect(180, 300, 90, 70); x.fillRect(300, 280, 60, 90);
    x.strokeStyle = '#2a2116'; x.lineWidth = 6; x.beginPath(); x.moveTo(520, 370); x.lineTo(760, 300); x.stroke();
    x.fillStyle = '#9b2335'; for (let i = 0; i < 6; i++) x.fillRect(560 + i * 30, 330 - i * 6, 18, 40);
    x.fillStyle = '#2c4f8a'; for (let i = 0; i < 5; i++) x.fillRect(200 + i * 34, 400, 20, 44);
  }
  x.fillStyle = 'rgba(20,14,8,.55)'; x.fillRect(0, h - 70, w, 70);
  x.fillStyle = '#f3e3b0'; x.font = '700 38px Georgia, serif'; x.textAlign = 'center'; x.fillText(kind === 'sea' ? 'THE FLEET OF THE REPUBLIC' : 'THE CAMPAIGN: THE RIVER CROSSING', w / 2, h - 24);
  return T.tex;
}
function exitSignTex(line2) { return signTexture(['EXIT', line2], { w: 1024, h: 300, bg: '#0f6b2e', fg: '#ffffff', size: 96 }); }

// a pair of panelled leaves hung in a doorway. They swing open for anyone who comes near and stand shut when nobody is by
// (world/dressing.js updateDoors: the Capitol's doors), closing the doorway while shut. w, h: the clear opening.
const LEAVES = new Map(), KNOB = new THREE.SphereGeometry(0.045, 10, 8);
function leafGeo(w, h, tile = 1) {
  const key = w.toFixed(3) + ':' + h.toFixed(3) + ':' + tile;
  if (LEAVES.has(key)) return LEAVES.get(key);
  const t = 0.07, wood = [], knobs = [];
  const bx = (sx, sy, sz, x, y, z) => {   // the grain at the wood's own scale, as on every other wooden surface
    const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / tile, uv.getY(i) * sy / tile);
    g.translate(x, y, z); return g.toNonIndexed(); };
  wood.push(bx(w, h, t, w / 2, h / 2, 0));
  const m = 0.13, pw = w - 2 * m, lh = h * 0.27, uh = h - lh - 3 * m;
  for (const s of [-1, 1]) {
    for (const [y0, ph] of [[m, lh], [2 * m + lh, uh]]) {   // a lower and a taller upper panel on each face, each raised inside its moulding
      wood.push(bx(pw, ph, 0.016, w / 2, y0 + ph / 2, s * (t / 2 + 0.008)));
      wood.push(bx(pw - 0.16, ph - 0.16, 0.03, w / 2, y0 + ph / 2, s * (t / 2 + 0.015)));
    }
    const k = KNOB.clone().toNonIndexed(); k.translate(w - 0.1, 1.02, s * (t / 2 + 0.05)); knobs.push(k);
  }
  const g = mergeGeometries([mergeGeometries(wood), mergeGeometries(knobs)], true);
  LEAVES.set(key, g); return g;
}
export function hangDoors(B, cx, cz, w, h, axis, y0, matKey = 'walnut', swing = 1.4) {
  const hw = w / 2, M = B.m;
  const leaf = (hx, hz, ry) => {
    const wood = M[matKey] || M.woodDark, m = new THREE.Mesh(leafGeo(hw - 0.01, h - 0.02, wood.userData.uv || 1), [wood, M.brass]);
    m.position.set(hx, y0 + 0.02, hz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; m.userData.zone = 'out';
    B.extra.push(m); return m;
  };
  let a, b;
  if (axis === 'x') { a = leaf(cx - hw, cz, 0); b = leaf(cx + hw, cz, Math.PI); }
  else { a = leaf(cx, cz + hw, Math.PI / 2); b = leaf(cx, cz - hw, -Math.PI / 2); }
  const col = axis === 'x' ? B.phys.addBox(cx - hw, y0, cz - 0.08, cx + hw, y0 + h, cz + 0.08, 'door') : B.phys.addBox(cx - 0.08, y0, cz - hw, cx + 0.08, y0 + h, cz + hw, 'door');
  const d = { x: cx, z: cz, y: y0 + 1.4, leaves: [a, b], base: [a.rotation.y, b.rotation.y], open: 0, target: 0, swing, col, axis };
  B.doors.push(d); return d;
}
// a tall window glazed on both faces of a solid wall: outside, a stone architrave, a sill and a cornice hood; inside, a walnut
// casing and sill. axis 'x': the wall runs along x. f: the wall's centre line; out: +1 or -1, the side the outside lies on.
export function sash(B, axis, a, f, out, t, y0, y1, w, o = {}) {
  const ho = t / 2, hw = w / 2, stone = o.stone || 'ashlar', inside = o.inside !== false;
  const put = (a0, a1, yb, yt, d0, d1, m) => {   // a: along the wall from the window's centre; d: from the wall's centre line toward the outside
    const p0 = f + out * d0, p1 = f + out * d1;
    if (axis === 'x') B.box(a + a0, yb, Math.min(p0, p1), a + a1, yt, Math.max(p0, p1), m, ncn);
    else B.box(Math.min(p0, p1), yb, a + a0, Math.max(p0, p1), yt, a + a1, m, ncn);
  };
  put(-hw, hw, y0, y1, ho, ho + 0.03, 'window');
  put(-hw - 0.16, -hw, y0 - 0.06, y1 + 0.16, ho, ho + 0.09, stone); put(hw, hw + 0.16, y0 - 0.06, y1 + 0.16, ho, ho + 0.09, stone);
  put(-hw, hw, y1, y1 + 0.16, ho, ho + 0.09, stone);
  put(-hw - 0.26, hw + 0.26, y0 - 0.14, y0, ho, ho + 0.16, stone);
  put(-hw - 0.34, hw + 0.34, y1 + 0.2, y1 + 0.34, ho, ho + 0.2, stone);
  if (!inside) return;
  put(-hw, hw, y0, y1, -ho - 0.03, -ho, 'window');
  put(-hw - 0.12, -hw, y0 - 0.04, y1 + 0.12, -ho - 0.06, -ho, 'walnut'); put(hw, hw + 0.12, y0 - 0.04, y1 + 0.12, -ho - 0.06, -ho, 'walnut');
  put(-hw, hw, y1, y1 + 0.12, -ho - 0.06, -ho, 'walnut');
  put(-hw - 0.18, hw + 0.18, y0 - 0.08, y0, -ho - 0.14, -ho, 'walnut');
}
// a chair that can be sat in, and the seat it brings (kit.js registers a seat for anything made to be sat on)
function chairAt(B, x, z, yaw, room, m = 'leather', y = CMD.fy) {
  B.instance('chair', FURN.chair, m, x, y, z, yaw);
  const s = B.autoSeats?.[B.autoSeats.length - 1];
  if (s && s.x === x && s.z === z) { s.room = room; return s; }
  return B.seat(x, y + 0.46, z, yaw, room, 'chair');
}
// a painted sign whose lettering is made smaller, where it must be, to stay inside its own border
export function fitSign(lines, o = {}) {
  const w = o.w || 1024, h = o.h || 128, T = canvasTex(w, h), x = T.cx, L = Array.isArray(lines) ? lines : [lines], size = o.size || 58;
  x.fillStyle = o.bg || '#2a2116'; x.fillRect(0, 0, w, h);
  if (o.edge !== false) { const m = Math.round(h * 0.09); x.strokeStyle = o.edge || '#b8963c'; x.lineWidth = Math.max(2, Math.round(h * 0.04)); x.strokeRect(m, m, w - 2 * m, h - 2 * m); }
  x.fillStyle = o.fg || '#e8cf96'; x.textAlign = 'center'; x.textBaseline = 'middle';
  L.forEach((l, i) => {
    let s = i === 0 ? size : Math.round(size * 0.55); x.font = `700 ${s}px Georgia, serif`;
    const mw = x.measureText(l).width, max = o.edge !== false ? (w - 2 * Math.round(h * 0.09)) * 0.9 : w * 0.88; if (mw > max) { s = Math.floor(s * max / mw); x.font = `700 ${s}px Georgia, serif`; }
    x.fillText(l, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * 0.95);
  });
  T.tex.needsUpdate = true; return T.tex;
}
// a glass globe on a brass rod hung from the ceiling
function pendant(B, x, z, top, len = 1.2) {
  const r = new THREE.CylinderGeometry(0.012, 0.012, len, 5); r.translate(x, top - len / 2, z); B.addGeo(r, 'brass', false);
  const g = new THREE.SphereGeometry(0.2, 12, 9); g.translate(x, top - len - 0.15, z); B.addGeo(g, 'lampGlow', false);
}

export function buildCommandBuilding(B, out, K) {
  const M = B.m, S = CMD.s, N = CMD.n, cx = CMD.cx, ox = CMD.ox, O = CMD.office, C = CMD.corr, FY = CMD.fy, DA = CMD.dais;
  const porph = mat(M, 'co:porphyry', { color: 0x5a2230, roughness: 0.3 });
  const crimson = mat(M, 'co:crimson', { color: 0x7a1220, roughness: 0.85 });
  mat(M, 'co:orange', { color: 0xe8721c, roughness: 0.8 });
  const gilt = 'gold', T = 0.4, HS = FY + 5.4, HN = FY + O.h, WS = 7.0, WN = 10.4, NZ = (CMD.adj.z0 + CMD.adj.z1) / 2;
  out.commandBanners = [];
  const banner = (kind) => { const BC = bannerCanvas(kind, ''); out.commandBanners.push({ kind, T: BC }); return BC.tex; };
  const bc = banner('crimson'), bo = banner('orange');
  const mono = [];   // plaques repainted with the nation's monogram once the career is known
  const plaqueTex = (lines, o) => { const TT = canvasTex(o.w || 1024, o.h || 300); mono.push({ T: TT, lines, o }); paintPlaque(TT, lines, o, ''); return TT.tex; };
  out.commandPlaques = mono;
  const sign = (lines, o = {}) => fitSign(lines, o);

  // ---------------- one floor level, 0.45 m above the lawn: a granite base course round the walls, the floors inside them
  const plinth = (x0, z0, x1, z1) => B.box(x0, -0.4, z0, x1, FY + 0.25, z1, 'granite', { tag: 'wall' });
  plinth(S.x0 - 0.15, S.z1, cx - 6.9, S.z1 + 0.15); plinth(cx + 6.9, S.z1, S.x1 + 0.15, S.z1 + 0.15);   // the front, either side of the portico
  plinth(S.x0 - 0.15, S.z0 - 0.15, S.x0, S.z1 + 0.15);                                                   // the south wing's west face
  plinth(S.x0, S.z0 - 0.15, N.x0, S.z0);                                                                  // its north face, west of the office
  plinth(N.x0 - 0.15, N.z0 - 0.15, N.x0, S.z0);                                                           // the office's west face
  plinth(N.x0, N.z0 - 0.15, N.x1 + 0.15, N.z0);                                                           // the office's north face
  plinth(N.x1, N.z0, N.x1 + 0.15, S.z1 + 0.15);                                                           // the east face of both wings
  B.box(S.x0, -0.4, S.z0, S.x1, FY, S.z1, 'parquetV', { tag: 'floor', cast: false });
  B.box(N.x0, -0.4, N.z0, N.x1, FY, S.z0, 'marble', { tag: 'floor', cast: false });
  // the portico: a platform at the floor's level, three steps down to the lawn between two cheek blocks
  const PX = 6.9, PZ = CMD.steps.z0;
  B.box(cx - PX, -0.4, S.z1, cx + PX, FY, PZ, 'granite', { tag: 'floor' });
  B.stairs('z', CMD.steps.z1, PZ, cx - 6.0, cx + 6.0, 0, FY, 'granite', 3);
  for (const sx of [-1, 1]) B.box(cx + sx * 6.0, -0.4, PZ, cx + sx * PX, FY + 0.25, CMD.steps.z1, 'granite', { tag: 'wall' });
  // ceilings, and the flat roofs behind the parapets
  B.box(S.x0 + T, HS, S.z0 + T, S.x1 - T, HS + 0.25, S.z1 - T, 'ceiling', { cast: false });
  B.box(S.x0 + T, HS + 0.25, S.z0 + T, S.x1 - T, HS + 0.45, S.z1 - T, 'roofSlate', nc);
  B.box(O.x0, HN, O.z0, O.x1, HN + 0.25, O.z1, 'ceiling', { cast: false });
  B.box(O.x0, HN + 0.25, O.z0, O.x1, HN + 0.45, O.z1, 'roofSlate', nc);

  // ---------------- the walls: an opening only where a door hangs
  const ext = 'marbleWall';
  B.wallX(S.x0, S.x1, S.z1 - T / 2, 0, WS, T, ext, [{ at: cx, w: 3.4, h: FY + 3.8 }]);   // the front
  B.wallZ(S.z0, S.z1, S.x0 + T / 2, 0, WS, T, ext);                                     // the south wing's west face
  B.wallZ(N.z1, S.z1, S.x1 - T / 2, 0, WS, T, ext);                                     // its east face
  B.wallX(S.x0, N.x0, S.z0 + T / 2, 0, WS, T, ext);                                     // its north face, west of the office
  B.wallZ(N.z0, N.z1, N.x0 + T / 2, 0, WN, T, ext);                                     // the office's west wall
  B.wallZ(N.z0, N.z1, N.x1 - T / 2, 0, WN, T, ext);                                     // its east wall
  B.wallX(N.x0, N.x1, N.z0 + T / 2, 0, WN, T, ext, [{ at: 686.6, w: 1.8, h: FY + 3.2 }]);   // its north wall: the door through to the Executive Wing (in the east window's bay)
  B.wallX(N.x0 + T, N.x1 - T, S.z0 + T / 2, 0, WN, T, ext, [{ at: ox, w: 3.0, h: FY + 3.4 }]);   // between the wings: the office door
  // inside the south wing: the corridor walls with their doors, the walls across the two blocks either side of it
  const iw = 'plaster', cdoors = [NZ, -162.0, -150.0].map((at) => ({ at, w: 2.2, h: FY + 3.2 }));
  B.wallZ(S.z0 + T, S.z1 - T, C.x0 - 0.15, 0, HS, 0.3, iw, cdoors);
  B.wallZ(S.z0 + T, S.z1 - T, C.x1 + 0.15, 0, HS, 0.3, iw, cdoors);
  for (const [a, b] of [[S.x0 + T, C.x0 - 0.3], [C.x1 + 0.3, S.x1 - T]]) { B.wallX(a, b, -167.6, 0, HS, 0.3, iw); B.wallX(a, b, -155.9, 0, HS, 0.3, iw); }
  // a plaster lining on the inner faces of the south wing's outer walls
  const lin = (x0, z0, x1, z1) => B.box(x0, FY, z0, x1, HS, z1, 'plaster', ncn);
  lin(S.x0 + T, S.z0 + T, S.x0 + T + 0.02, S.z1 - T); lin(S.x1 - T - 0.02, S.z0 + T, S.x1 - T, S.z1 - T);
  lin(S.x0 + T, S.z1 - T - 0.02, cx - 1.7, S.z1 - T); lin(cx + 1.7, S.z1 - T - 0.02, S.x1 - T, S.z1 - T);
  lin(S.x0 + T, S.z0 + T, ox - 1.5, S.z0 + T + 0.02); lin(ox + 1.5, S.z0 + T, S.x1 - T, S.z0 + T + 0.02);
  // the doors: an imperial frame round each opening and a pair of panelled leaves in it
  const door = (x, z, w, h, axis) => { imperialFrame(B, x, z, w, h, axis, FY); hangDoors(B, x, z, w, h, axis, FY, 'walnut'); };
  door(cx, S.z1 - T / 2, 3.3, 3.7, 'x');
  door(ox, S.z0 + T / 2, 2.9, 3.3, 'x');
  for (const dx of [C.x0 - 0.15, C.x1 + 0.15]) for (const d of cdoors) door(dx, d.at, 2.1, 3.1, 'z');

  // ---------------- the windows, glazed inside and out
  const WY0 = FY + 1.2, WY1 = FY + 3.9, OY0 = FY + 1.6, OY1 = FY + 6.6;
  const FRONT_WIN = [657.96, 662.79, 681.99, 686.84];
  for (const x of FRONT_WIN) sash(B, 'x', x, S.z1 - T / 2, 1, T, WY0, WY1, 1.5);
  for (const z of [NZ, -165.95, -157.55, -154.25, -146.1]) { sash(B, 'z', z, S.x0 + T / 2, -1, T, WY0, WY1, 1.5); sash(B, 'z', z, S.x1 - T / 2, 1, T, WY0, WY1, 1.5); }
  for (const x of [659.0, 663.4]) sash(B, 'x', x, S.z0 + T / 2, -1, T, WY0, WY1, 1.5);   // the Adjutant's
  for (const z of [-196.5, -191.1, -180.3, -174.9]) { sash(B, 'z', z, N.x0 + T / 2, -1, T, OY0, OY1, 1.6); sash(B, 'z', z, N.x1 - T / 2, 1, T, OY0, OY1, 1.6); }
  sash(B, 'x', 669.8, N.z0 + T / 2, -1, T, OY0, OY1, 1.6);   // (the east bay is the door to the Executive Wing)

  // ---------------- the outer faces: pilasters at the corners and the cross walls, a cornice, a coping, the chimney
  const pil = (axis, a, face, out, y1) => {
    const P = (h0, h1, yb, yt, d, m) => axis === 'x' ? B.box(a - h0, yb, face, a + h1, yt, face + out * d, m, ncn) : B.box(face, yb, a - h0, face + out * d, yt, a + h1, m, ncn);
    P(0.35, 0.35, FY + 0.25, y1, 0.14, 'ashlar'); P(0.41, 0.41, FY + 0.25, FY + 0.55, 0.19, 'ashlar'); P(0.45, 0.45, y1 - 0.32, y1, 0.22, 'ashlar');
  };
  for (const x of [655.55, 660.375, 665.2, 679.6, 684.425, 689.25]) pil('x', x, S.z1, 1, 6.3);
  for (const z of [-171.85, -167.6, -155.9, -144.55]) pil('z', z, S.x0, -1, 6.3);
  for (const z of [-167.6, -155.9, -144.55]) pil('z', z, S.x1, 1, 6.3);
  for (const z of [-199.25, -193.8, -188.4, -183.0, -177.6, -172.0]) pil('z', z, N.x1, 1, 9.6);
  for (const z of [-199.25, -193.8, -188.4, -183.0, -177.6, -172.55]) pil('z', z, N.x0, -1, 9.6);
  for (const x of [667.15, 672.6, 683.8, 689.25]) pil('x', x, N.z0, -1, 9.6);
  for (const x of [655.55, 661.2, 666.45]) pil('x', x, S.z0, -1, 6.3);
  const band = (x0, z0, x1, z1, y0, y1) => B.box(x0, y0, z0, x1, y1, z1, 'ashlar', ncn);
  band(S.x0 - 0.22, S.z1, S.x1 + 0.22, S.z1 + 0.22, 6.3, 6.6); band(S.x0 - 0.22, S.z0 - 0.22, S.x0, S.z1 + 0.22, 6.3, 6.6);
  band(S.x1, N.z1, S.x1 + 0.22, S.z1 + 0.22, 6.3, 6.6); band(S.x0 - 0.22, S.z0 - 0.22, N.x0, S.z0, 6.3, 6.6);
  band(N.x0 - 0.22, N.z0 - 0.22, N.x1 + 0.22, N.z0, 9.6, 9.9); band(N.x0 - 0.22, N.z0, N.x0, S.z0, 9.6, 9.9);
  band(N.x1, N.z0, N.x1 + 0.22, N.z1, 9.6, 9.9); band(N.x0 - 0.22, N.z1, N.x1 + 0.22, N.z1 + 0.22, 9.6, 9.9);
  const cope = (x0, z0, x1, z1, y) => B.box(x0 - 0.06, y, z0 - 0.06, x1 + 0.06, y + 0.12, z1 + 0.06, 'ashlar', ncn);
  cope(S.x0, S.z1 - T, S.x1, S.z1, WS); cope(S.x0, S.z0, S.x0 + T, S.z1, WS); cope(S.x1 - T, N.z1, S.x1, S.z1, WS); cope(S.x0, S.z0, N.x0, S.z0 + T, WS);
  cope(N.x0, N.z0, N.x0 + T, N.z1, WN); cope(N.x1 - T, N.z0, N.x1, N.z1, WN); cope(N.x0, N.z0, N.x1, N.z0 + T, WN); cope(N.x0, S.z0, N.x1, N.z1, WN);
  // the chimney of the office's fireplace rises up the west face
  B.box(N.x0 - 0.6, 0, -186.7, N.x0, 11.6, -184.7, 'ashlar', { tag: 'wall' });
  B.box(N.x0 - 0.7, 11.6, -186.8, N.x0 + 0.1, 11.8, -184.6, 'ashlar', ncn);
  for (const z of [-186.1, -185.3]) { const g = new THREE.CylinderGeometry(0.16, 0.18, 0.5, 10); g.translate(N.x0 - 0.3, 12.05, z); B.addGeo(g, 'brick', true); }

  // ---------------- the portico: four columns, the entablature with its inscription, a pediment, the eagle, the flags
  for (const sx of [-1, 1]) for (const dx of [2.3, 6.1]) B.column(cx + sx * dx, -142.5, FY, 5.55, 0.42, 'marbleWall');
  B.box(cx - PX, 6.0, S.z1, cx + PX, 6.3, -141.9, 'marbleWall', ncn);
  B.box(cx - PX, 6.3, S.z1, cx + PX, 6.65, -141.9, 'marbleWall', ncn);
  B.box(cx - 7.05, 6.65, S.z1, cx + 7.05, 6.9, -141.75, 'ashlar', ncn);
  plane(B, sign(['THE COMMAND BUILDING  \u00b7  THE MILITARY COLLEGE'], { w: 2048, h: 64, bg: '#ddd4c0', fg: '#4a3a22', edge: '#a89a7c', size: 40 }), 10.56, 0.33, cx, 6.475, -141.885, 0);
  { const sh = new THREE.Shape([new THREE.Vector2(-7.05, 0), new THREE.Vector2(7.05, 0), new THREE.Vector2(0, 2.3)]); const g = new THREE.ExtrudeGeometry(sh, { depth: 2.45, bevelEnabled: false }); g.translate(cx, 6.9, S.z1); B.addGeo(g, 'marbleWall', true); }
  framed(B, plaqueTex(["COMMANDER-IN-CHIEF'S OFFICE", 'THE SCHOOL HALLS'], { w: 1536, h: 330, bg: '#3a2412', fg: '#f3e3b0', mono: true }), 4.4, 0.95, cx, 7.62, -141.75, 'n', 'brass');
  eagle(B, cx, 9.95, -142.4, 0, 1.3);
  plane(B, sign(["THE COMMANDER-IN-CHIEF'S OFFICE  \u00b7  THE SCHOOL HALLS"], { w: 2048, h: 128, size: 56 }), 4.6, 0.29, cx, FY + 4.78, S.z1 + 0.02, 0);
  for (const sx of [-1, 1]) { const x = cx + sx * 8.4, z = -141.6; const p = new THREE.CylinderGeometry(0.08, 0.11, 11, 10); p.translate(x, 5.5, z); B.addGeo(p, 'iron', true); B.phys.addCyl(x, z, 0.14, 0, 11, 'prop'); out.flags?.push({ x, z, h: 11, w: 3.0, kind: 'nation' }); }

  // ---------------- the Commander-in-Chief's Office
  const DY = FY + DA, DZ = -194.6, CZ = DZ - 1.5;
  // the dais against the north wall, across the centre line, carpeted, with a gilt nosing
  B.box(ox - 4.0, FY - 0.05, O.z0, ox + 4.0, DY, -192.4, porph, { tag: 'floor' });
  B.box(ox - 3.85, DY, O.z0, ox + 3.85, DY + 0.012, -192.55, crimson, ncn);
  B.box(ox - 4.02, DY - 0.03, -192.42, ox + 4.02, DY + 0.004, -192.36, gilt, ncn);
  // the backdrop: a porphyry panel between two pilasters, the plaque, the banners; two eagle standards on the dais
  B.box(ox - 3.05, DY, O.z0, ox + 3.05, FY + 7.4, O.z0 + 0.06, porph, ncn);
  B.box(ox - 3.1, FY + 7.4, O.z0, ox + 3.1, FY + 7.55, O.z0 + 0.1, gilt, ncn);
  for (const sx of [-1, 1]) { const x = ox + sx * 3.4;
    B.box(x - 0.3, DY, O.z0, x + 0.3, FY + 7.6, O.z0 + 0.2, 'marbleWall', ncn);
    B.box(x - 0.38, DY, O.z0, x + 0.38, DY + 0.35, O.z0 + 0.26, 'marbleWall', ncn);
    B.box(x - 0.4, FY + 7.6, O.z0, x + 0.4, FY + 7.95, O.z0 + 0.28, gilt, ncn); }
  framed(B, plaqueTex(["COMMANDER-IN-CHIEF'S OFFICE"], { w: 1536, h: 300, bg: '#2a1618', fg: '#f3e3b0', mono: true }), 5.2, 1.02, ox, FY + 6.45, O.z0 + 0.06, 'n');
  for (const sx of [-1, 1]) plane(B, sx < 0 ? bc : bo, 2.0, 5.0, ox + sx * 5.4, FY + 4.6, O.z0 + 0.03, 0);
  for (const sx of [-1, 1]) { const x = ox + sx * 2.3, z = -197.9;
    B.box(x - 0.4, DY, z - 0.4, x + 0.4, DY + 0.3, z + 0.4, 'marbleWall', nc);
    const p = new THREE.CylinderGeometry(0.05, 0.06, 3.6, 10); p.translate(x, DY + 2.1, z); B.addGeo(p, 'bronze', true);
    eagle(B, x, DY + 4.05, z, 0, 1.0); B.phys.addCyl(x, z, 0.42, DY, DY + 3.9, 'prop'); }
  // the desk, facing down the room to the door, and the chair of state behind it
  B.box(ox - 1.9, DY, DZ - 0.7, ox + 1.9, DY + 0.66, DZ + 0.6, 'walnut', nc);
  B.box(ox - 2.05, DY + 0.66, DZ - 0.82, ox + 2.05, DY + 0.76, DZ + 0.72, 'ebony', nc);
  eagle(B, ox, DY + 0.36, DZ + 0.66, 0, 0.55);
  B.box(ox - 0.5, DY + 0.76, DZ - 0.3, ox + 0.4, DY + 0.775, DZ + 0.25, 'paper', ncn);
  { const sh = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 8); sh.translate(ox - 1.3, DY + 1.01, DZ); B.addGeo(sh, 'brass', false); const lb = new THREE.SphereGeometry(0.16, 10, 8); lb.scale(1.4, 0.6, 1); lb.translate(ox - 1.3, DY + 1.3, DZ + 0.05); B.addGeo(lb, 'lampGlow', false); }
  B.phys.addBox(ox - 2.05, DY, DZ - 0.82, ox + 2.05, DY + 0.76, DZ + 0.72, 'desk');
  B.box(ox - 0.36, DY, CZ - 0.35, ox + 0.36, DY + 0.5, CZ + 0.35, crimson, nc);
  B.box(ox - 0.38, DY, CZ - 0.4, ox + 0.38, DY + 1.6, CZ - 0.28, gilt, nc);
  eagle(B, ox, DY + 1.75, CZ - 0.34, 0, 0.45);
  for (const sx of [-1, 1]) B.instance('armchair', FURN.armchair, 'velvetRed', ox + sx * 1.4, FY, -191.2, Math.PI);   // for those called before the desk
  // the carpet from the door to the dais
  B.box(ox - 2.4, FY, -192.36, ox + 2.4, FY + 0.018, O.z1 - 0.45, crimson, ncn);
  for (const sx of [-1, 1]) B.box(ox + sx * 2.4, FY, -192.36, ox + sx * 2.54, FY + 0.018, O.z1 - 0.45, gilt, ncn);
  // the walls: a porphyry wainscot, engaged pilasters between the window bays, a gilt cornice and a coffered ceiling
  const wain = (x0, z0, x1, z1) => B.box(x0, FY, z0, x1, FY + 1.3, z1, porph, ncn);
  wain(O.x0, O.z0, ox - 4.0, O.z0 + 0.06); wain(ox + 4.0, O.z0, 685.6, O.z0 + 0.06); wain(687.6, O.z0, O.x1, O.z0 + 0.06);
  wain(O.x0, O.z0, O.x0 + 0.06, -187.05); wain(O.x0, -184.35, O.x0 + 0.06, O.z1); wain(O.x1 - 0.06, O.z0, O.x1, O.z1);
  wain(O.x0, O.z1 - 0.06, ox - 2.05, O.z1); wain(ox + 2.05, O.z1 - 0.06, O.x1, O.z1);
  for (const z of [-193.8, -188.4, -183.0, -177.6]) for (const [fx, o] of [[O.x0, 1], [O.x1, -1]]) {
    B.box(fx, FY, z - 0.3, fx + o * 0.15, HN - 0.6, z + 0.3, 'marbleWall', ncn);
    B.box(fx, FY, z - 0.38, fx + o * 0.22, FY + 0.4, z + 0.38, 'marbleWall', ncn);
    B.box(fx, HN - 0.95, z - 0.4, fx + o * 0.24, HN - 0.6, z + 0.4, gilt, ncn);
    sconceAt(B, fx + o * 0.15, FY + 3.4, z, o > 0 ? 'e' : 'w'); }
  B.box(O.x0, HN - 0.6, O.z0, O.x1, HN - 0.35, O.z0 + 0.12, gilt, ncn); B.box(O.x0, HN - 0.6, O.z1 - 0.12, O.x1, HN - 0.35, O.z1, gilt, ncn);
  B.box(O.x0, HN - 0.6, O.z0, O.x0 + 0.12, HN - 0.35, O.z1, gilt, ncn); B.box(O.x1 - 0.12, HN - 0.6, O.z0, O.x1, HN - 0.35, O.z1, gilt, ncn);
  for (const d of [-10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5]) B.box(ox + d - 0.15, HN - 0.35, O.z0, ox + d + 0.15, HN, O.z1, 'plaster', ncn);
  for (const z of [-196.5, -193.8, -191.1, -188.4, -185.7, -183.0, -180.3, -177.6, -174.9]) B.box(O.x0, HN - 0.35, z - 0.15, O.x1, HN, z + 0.15, 'plaster', ncn);
  for (const z of [-192.45, -184.35, -176.25]) {
    B.instance('chFrame', FURN.chandelierFrame, 'brass', ox, HN - 1.82, z, 0, 1.3, 1.3, 1.3, false);
    B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', ox, HN - 1.82, z, 0, 1.3, 1.3, 1.3, false);
    B.light(ox, HN - 2.2, z, 0xffd9a0, 40, 22, 'co:office'); }
  // the fireplace in the west wall's middle bay, a campaign painting over it, and a sofa and two armchairs round the hearth
  { const z0 = -187.0, z1 = -184.4, fx = O.x0;
    B.box(fx, FY, z0, fx + 0.55, FY + 1.42, z0 + 0.45, 'marbleWall', nc); B.box(fx, FY, z1 - 0.45, fx + 0.55, FY + 1.42, z1, 'marbleWall', nc);
    B.box(fx, FY + 1.0, z0 + 0.45, fx + 0.55, FY + 1.42, z1 - 0.45, 'marbleWall', nc);
    B.box(fx, FY + 1.42, z0 - 0.08, fx + 0.68, FY + 1.52, z1 + 0.08, 'marbleRouge', nc);
    B.box(fx, FY, z0 + 0.45, fx + 0.06, FY + 1.0, z1 - 0.45, 'black', ncn);
    B.box(fx, FY, z0 - 0.3, fx + 1.1, FY + 0.03, z1 + 0.3, 'marbleRouge', ncn);
    { const e = new THREE.BoxGeometry(0.34, 0.12, 1.1); e.translate(fx + 0.3, FY + 0.09, (z0 + z1) / 2); B.addGeo(e, 'lampGlow', false); }
    B.phys.addBox(fx, FY, z0, fx + 0.68, FY + 1.52, z1, 'prop');
    framed(B, muralTex('land'), 3.0, 1.88, fx, FY + 3.3, (z0 + z1) / 2, 'e', gilt); }
  B.box(667.9, FY, -189.4, 672.9, FY + 0.012, -182.0, 'carpetBlue', ncn);
  B.instance('sofa', FURN.sofa, 'leather', 671.6, FY, -185.7, -Math.PI / 2);
  B.instance('armchair', FURN.armchair, 'leather', 669.5, FY, -188.4, 0);
  B.instance('armchair', FURN.armchair, 'leather', 669.5, FY, -183.0, Math.PI);
  B.instance('table', FURN.table, 'walnut', 669.6, FY, -185.7, 0, 1.0, 0.6, 1.0);
  // the portrait of the Commanders-in-Chief in the east wall's middle bay, between two busts
  { const PT = canvasTex(512, 700); paintPortrait(PT.cx, PT.w, PT.h); framed(B, PT.tex, 2.1, 2.9, O.x1, FY + 3.9, -185.7, 'w');
    // beside the Commander-in-Chief, a step below in size: the Surgeon General, Brandi de Lorraine, head of the Medical Corps
    B.extra.push(...sgPortraitMeshes(O.x1 - 0.04, FY + 3.7, -189.2, -Math.PI / 2, 1.45));
    for (const dz of [-1.75, 1.75]) { const z = -185.7 + dz; B.box(O.x1 - 0.75, FY, z - 0.35, O.x1 - 0.05, FY + 1.2, z + 0.35, 'marbleWall', nc);
      const bust = new THREE.SphereGeometry(0.24, 14, 10); bust.scale(0.9, 1.15, 0.95); bust.translate(O.x1 - 0.4, FY + 1.5, z); B.addGeo(bust, 'marbleWall', true);
      B.phys.addBox(O.x1 - 0.75, FY, z - 0.35, O.x1 - 0.05, FY + 1.8, z + 0.35, 'prop'); } }
  // the tactical war-map table, on its legs, in the east half
  const WX = 684.0, WZ = -184.5;   // long across the room, so the map reads the right way up from its south side, where the spot is
  for (const [lx, lz] of [[-2.2, -1.4], [2.2, -1.4], [-2.2, 1.4], [2.2, 1.4]]) B.box(WX + lx - 0.08, FY, WZ + lz - 0.08, WX + lx + 0.08, FY + 0.82, WZ + lz + 0.08, 'walnut', nc);
  B.box(WX - 2.25, FY + 0.66, WZ - 1.45, WX + 2.25, FY + 0.82, WZ + 1.45, 'walnut', nc);
  B.box(WX - 2.4, FY + 0.82, WZ - 1.6, WX + 2.4, FY + 0.92, WZ + 1.6, 'woodDark', nc);
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), new THREE.MeshStandardMaterial({ map: WM.tex, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set(WX, FY + 0.925, WZ); m.userData.zone = 'out'; B.extra.push(m); }
  B.phys.addBox(WX - 2.4, FY, WZ - 1.6, WX + 2.4, FY + 0.92, WZ + 1.6, 'table');
  // the cabinet sits round the war-map table when the Commander-in-Chief convenes it here: the head chair at the west
  // end, three chairs down each long side (yaw: 0 faces +z, PI/2 faces +x)
  const cabHead = chairAt(B, WX - 3.0, WZ, Math.PI / 2, 'co:office', 'velvetRed'); cabHead.kind = 'cabhead';
  const cabChairs = [];
  for (const dx of [-1.4, 0, 1.4]) for (const [dz, yaw] of [[-2.15, 0], [2.15, Math.PI]]) { const c = chairAt(B, WX + dx, WZ + dz, yaw, 'co:office', 'leather'); c.kind = 'cab'; cabChairs.push(c); }
  // the south wall, either side of the door: the roll of honour and the fleet; the way out over the door
  framed(B, honorsTex('ROLL OF HONOR', ['Commanders-in-Chief', 'of the Military College', '', 'The Cadet Corps', 'Honor \u00b7 Duty \u00b7 Country', '', 'The Fallen', 'Remembered always']), 2.4, 3.0, ox - 5.4, FY + 3.6, O.z1, 's', 'walnut');
  framed(B, muralTex('sea'), 3.6, 2.25, ox + 5.4, FY + 3.6, O.z1, 's', gilt);
  plane(B, exitSignTex('TO THE ANTEROOM'), 1.6, 0.47, ox, FY + 4.4, O.z1 - 0.03, Math.PI, { glow: true });
  for (const d of [-8.3, 8.3]) sconceAt(B, ox + d, FY + 3.2, O.z1, 's');
  B.room('co:office', "The Commander-in-Chief's Office", 'The Military College \u00b7 the Command Building', O.x0, O.z0, O.x1, O.z1, -1, HN + 0.5, { indoor: true, reverb: 0.6, surface: 'marble', pri: 4 });

  // ---------------- the Anteroom: the duty officer's desk, benches for those who wait, the office door
  const A = CMD.ante;
  B.instance('cmdDesk', FURN.desk, 'walnut', 685.8, FY, NZ, -Math.PI / 2);
  B.phys.addBox(685.48, FY, NZ - 0.57, 686.12, FY + 0.79, NZ + 0.57, 'desk');
  const dutySeat = chairAt(B, CMD.duty.x, CMD.duty.z, CMD.duty.yaw, 'co:ante', 'leather');
  for (const x of [680.6, 683.2]) B.instance('bench', FURN.bench, 'walnut', x, FY, A.z1 - 0.5, Math.PI);
  B.box(675.8, FY, -171.4, 685.2, FY + 0.015, -168.6, crimson, ncn);
  framed(B, textTex(['CONSTITUTIONAL OATH', 'of the Commander-in-Chief'], { bg: '#efe6cf', fg: '#2a2116', size: 70 }), 2.4, 1.2, 680.0, FY + 2.7, A.z1, 's', 'walnut');
  framed(B, textTex(['REGIMENTAL COLORS', 'Orange \u00b7 Lion \u00b7 Eagle \u00b7 Laurel'], { bg: '#7a1220', fg: '#f3e3b0', size: 66 }), 2.4, 1.2, 684.0, FY + 2.7, A.z1, 's', 'walnut');
  for (const x of [676.8, 682.0, 687.4]) sconceAt(B, x, FY + 2.7, A.z1, 's');
  framed(B, plaqueTex(['THE COMMANDER-IN-CHIEF'], { w: 1024, h: 200, bg: '#2a1618', fg: '#f3e3b0', mono: true }), 2.6, 0.5, ox, FY + 4.45, A.z0, 'n');
  { const PT = canvasTex(512, 700); paintPortrait(PT.cx, PT.w, PT.h); framed(B, PT.tex, 1.5, 2.05, 685.0, FY + 2.6, A.z0, 'n'); }
  plane(B, exitSignTex('TO THE SCHOOL HALLS'), 1.5, 0.44, A.x0 + 0.03, FY + 4.25, NZ, Math.PI / 2, { glow: true });
  { const w = (x0, z0, x1, z1) => B.box(x0, FY, z0, x1, FY + 1.15, z1, 'walnut', ncn);
    w(A.x0, A.z1 - 0.05, A.x1, A.z1); w(A.x1 - 0.05, A.z0, A.x1, A.z1); w(A.x0, A.z0, ox - 2.05, A.z0 + 0.05); w(ox + 2.05, A.z0, A.x1, A.z0 + 0.05);
    for (const [a, b, c, d] of [[A.x0, A.z0, A.x1, A.z0 + 0.1], [A.x0, A.z1 - 0.1, A.x1, A.z1], [A.x0, A.z0, A.x0 + 0.1, A.z1], [A.x1 - 0.1, A.z0, A.x1, A.z1]]) B.box(a, HS - 0.3, b, c, HS, d, gilt, ncn); }
  B.instance('chFrame', FURN.chandelierFrame, 'brass', 681.4, HS - 0.84, NZ, 0, 0.6, 0.6, 0.6, false);
  B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', 681.4, HS - 0.84, NZ, 0, 0.6, 0.6, 0.6, false);
  B.light(681.4, HS - 1.1, NZ, 0xffe2b8, 16, 12, 'co:ante');
  // the east wall, behind the duty desk: the chain of command, from the Commander-in-Chief down (game/chaincommand.js)
  chainBoard(B, A.x1, FY + 2.8, NZ, 'w', { key: 'college', title: 'THE CHAIN OF COMMAND', sub: 'THE MILITARY COLLEGE \u00b7 THE COMMAND BUILDING', back: 'academy' });
  B.room('co:ante', 'The Anteroom', "The Commander-in-Chief's Office \u00b7 the duty officer's desk", A.x0, A.z0, A.x1, A.z1, -1, HS + 0.5, { indoor: true, reverb: 0.45, surface: 'wood', pri: 4 });

  // ---------------- the Adjutant's office: a desk facing the door, shelves of books, the campaign map
  const J = CMD.adj;
  B.instance('cmdDesk', FURN.desk, 'walnut', 658.6, FY, NZ, Math.PI / 2);
  B.phys.addBox(658.28, FY, NZ - 0.57, 658.92, FY + 0.79, NZ + 0.57, 'desk');
  const adjSeat = chairAt(B, 657.95, NZ, Math.PI / 2, 'co:adjutant', 'leather');
  chairAt(B, 659.75, NZ, -Math.PI / 2, 'co:adjutant', 'leather');
  for (const x of [656.6, 661.2, 665.4, 667.4]) { B.instance('shelf', FURN.shelf, 'woodDark', x, FY, J.z0 + 0.23, 0); B.instance('books', FURN.books, 'fabricRed', x, FY, J.z0 + 0.23, 0); B.phys.addBox(x - 0.9, FY, J.z0, x + 0.9, FY + 2.4, J.z0 + 0.45, 'prop'); }
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h, true); framed(B, WM.tex, 3.0, 1.88, 662.6, FY + 2.6, J.z1, 's', 'walnut'); }
  for (const x of [657.6, 667.6]) sconceAt(B, x, FY + 2.6, J.z1, 's');
  plane(B, exitSignTex('TO THE SCHOOL HALLS'), 1.5, 0.44, J.x1 - 0.03, FY + 4.25, NZ, -Math.PI / 2, { glow: true });
  B.box(656.4, FY, -171.2, 668.6, FY + 0.015, -168.3, 'carpetBlue', ncn);
  { const w = (x0, z0, x1, z1) => B.box(x0, FY, z0, x1, FY + 1.15, z1, 'walnut', ncn);
    w(J.x0, J.z1 - 0.05, J.x1, J.z1); w(J.x0, J.z0, J.x0 + 0.05, J.z1);
    for (const [a, b, c, d] of [[J.x0, J.z0, J.x1, J.z0 + 0.1], [J.x0, J.z1 - 0.1, J.x1, J.z1], [J.x0, J.z0, J.x0 + 0.1, J.z1], [J.x1 - 0.1, J.z0, J.x1, J.z1]]) B.box(a, HS - 0.3, b, c, HS, d, gilt, ncn); }
  pendant(B, 662.6, NZ, HS);
  B.light(662.6, HS - 1.1, NZ, 0xffe2b8, 14, 12, 'co:adjutant');
  B.room('co:adjutant', "The Adjutant's Office", 'The Military College \u00b7 the Command Building', J.x0, J.z0, J.x1, J.z1, -1, HS + 0.5, { indoor: true, reverb: 0.4, surface: 'wood', pri: 4 });

  // ---------------- the School Halls corridor
  B.box(C.x0 + 0.5, FY, S.z0 + T + 0.35, C.x1 - 0.5, FY + 0.018, S.z1 - T - 0.35, crimson, ncn);
  for (const x of [C.x0 + 0.4, C.x1 - 0.5]) B.box(x, FY, S.z0 + T + 0.35, x + 0.1, FY + 0.018, S.z1 - T - 0.35, gilt, ncn);
  { const segs = [[S.z0 + T, NZ - 1.65], [NZ + 1.65, -163.65], [-160.35, -151.65], [-148.35, S.z1 - T]];
    for (const [z0, z1] of segs) { B.box(C.x0, FY, z0, C.x0 + 0.05, FY + 1.2, z1, 'woodDark', ncn); B.box(C.x1 - 0.05, FY, z0, C.x1, FY + 1.2, z1, 'woodDark', ncn); }
    B.box(C.x0, FY, S.z0 + T, C.x1, FY + 1.2, S.z0 + T + 0.05, 'woodDark', ncn);
    for (const [a, b, c, d] of [[C.x0, S.z0 + T, C.x0 + 0.1, S.z1 - T], [C.x1 - 0.1, S.z0 + T, C.x1, S.z1 - T], [C.x0, S.z0 + T, C.x1, S.z0 + T + 0.1], [C.x0, S.z1 - T - 0.1, C.x1, S.z1 - T]]) B.box(a, HS - 0.3, b, c, HS, d, gilt, ncn); }
  // over each door, the name of the room it opens on
  for (const [z, wName, eName] of [[NZ, 'THE ADJUTANT', "THE COMMANDER-IN-CHIEF'S OFFICE"], [-162.0, 'STRATEGY HALL', 'CONSTITUTIONAL & HISTORY HALL'], [-150.0, 'ENGINEERING & ARTILLERY HALL', 'MILITARY INTELLIGENCE HALL']]) {
    plane(B, sign([wName]), 2.8, 0.35, C.x0 + 0.03, FY + 4.3, z, Math.PI / 2);
    plane(B, sign([eName]), 2.8, 0.35, C.x1 - 0.03, FY + 4.3, z, -Math.PI / 2); }
  // the north end wall: the portrait of the Commanders-in-Chief between two banners, the hall's plaque above
  { const PT = canvasTex(512, 700); paintPortrait(PT.cx, PT.w, PT.h); framed(B, PT.tex, 1.6, 2.19, cx, FY + 2.6, S.z0 + T + 0.05, 'n'); }
  plane(B, bc, 0.9, 2.4, cx - 1.75, FY + 2.6, S.z0 + T + 0.03, 0); plane(B, bo, 0.9, 2.4, cx + 1.75, FY + 2.6, S.z0 + T + 0.03, 0);
  framed(B, plaqueTex(['THE SCHOOL HALLS'], { w: 1024, h: 260, bg: '#2a2116', fg: '#e8cf96', mono: true }), 2.6, 0.66, cx, FY + 4.45, S.z0 + T + 0.05, 'n');
  // the walls between the doors
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h); framed(B, WM.tex, 2.4, 1.5, C.x0, FY + 2.6, -156.0, 'e', 'walnut'); }
  framed(B, honorsTex('ROLL OF HONOR', ['The School Halls', '', 'Strategy', 'Engineering & Artillery', 'Constitutional & History', '', 'Distinguished Cadets']), 1.8, 2.2, C.x1, FY + 2.7, -156.0, 'w', 'walnut');
  plane(B, bc, 1.0, 2.6, C.x0 + 0.03, FY + 2.9, -165.9, Math.PI / 2); plane(B, bo, 1.0, 2.6, C.x1 - 0.03, FY + 2.9, -165.9, -Math.PI / 2);
  plane(B, bo, 1.0, 2.6, C.x0 + 0.03, FY + 2.9, -146.4, Math.PI / 2); plane(B, bc, 1.0, 2.6, C.x1 - 0.03, FY + 2.9, -146.4, -Math.PI / 2);
  for (const z of [-158.7, -153.3]) { sconceAt(B, C.x0, FY + 2.9, z, 'e'); sconceAt(B, C.x1, FY + 2.9, z, 'w'); }
  plane(B, exitSignTex('TO THE COLLEGE GROUNDS'), 1.6, 0.47, cx, FY + 4.72, S.z1 - T - 0.03, Math.PI, { glow: true });
  for (const z of [-168.0, -160.0, -152.0, -146.6]) {
    B.instance('chFrame', FURN.chandelierFrame, 'brass', cx, HS - 0.77, z, 0, 0.55, 0.55, 0.55, false);
    B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', cx, HS - 0.77, z, 0, 0.55, 0.55, 0.55, false);
    B.light(cx, HS - 1.0, z, 0xffe2b8, 12, 10, 'co:corr'); }
  B.room('co:corr', 'The School Halls', 'The Military College \u00b7 the Command Building corridor', C.x0, S.z0 + T, C.x1, S.z1 - T, -1, HS + 0.5, { indoor: true, reverb: 0.5, surface: 'wood', pri: 4 });

  // ---------------- the four classrooms: the board on the outer wall between two windows, every seat facing it
  const boards = {};
  for (const Hh of CMD_HALLS) {
    const west = Hh.x1 < cx, o = west ? 1 : -1, fx = west ? Hh.x0 : Hh.x1, bx = west ? Hh.x1 : Hh.x0;
    const cz = (Hh.z0 + Hh.z1) / 2, rx = (Hh.x0 + Hh.x1) / 2, ryIn = west ? Math.PI / 2 : -Math.PI / 2, room = 'co:' + Hh.key;
    const south = Hh.z1 > -150;   // the south pair: the building's front wall, with its windows, is their z1 wall
    // the chalkboard, its ledge and frame
    B.box(fx, FY + 1.0, cz - 3.0, fx + o * 0.1, FY + 3.9, cz + 3.0, 'woodDark', ncn);
    B.box(fx, FY + 0.98, cz - 2.95, fx + o * 0.2, FY + 1.04, cz + 2.95, 'woodDark', ncn);
    const BD = canvasTex(1024, 480); boards[Hh.key] = BD;
    plane(B, BD.tex, 5.8, 2.7, fx + o * 0.11, FY + 2.45, cz, ryIn);
    // the dais, the lectern and the instructor's desk
    B.box(fx, FY - 0.05, Hh.z0, fx + o * 3.4, FY + DA, Hh.z1, 'wood', { tag: 'floor' });
    B.box(fx + o * 3.4 - 0.03, FY + DA - 0.03, Hh.z0, fx + o * 3.4 + 0.03, FY + DA + 0.01, Hh.z1, 'woodDark', ncn);
    const lx = fx + o * 1.75, lz = cz + 2.0;
    B.instance('lectern', FURN.lectern, 'woodDark', lx, FY + DA, lz, ryIn);
    B.phys.addBox(lx - 0.31, FY + DA, lz - 0.41, lx + 0.31, FY + DA + 1.15, lz + 0.41, 'desk');
    const ix = fx + o * 2.2, iz = cz - 2.4;
    B.instance('cmdDesk', FURN.desk, 'walnut', ix, FY + DA, iz, ryIn);
    B.phys.addBox(ix - 0.32, FY + DA, iz - 0.57, ix + 0.32, FY + DA + 0.79, iz + 0.57, 'desk');
    chairAt(B, fx + o * 1.55, iz, ryIn, room, 'leather', FY + DA);
    // three rows of three desks, each chair behind its desk
    const seats = [], ryC = -ryIn;
    for (let r = 0; r < 3; r++) { const x = fx + o * (5.4 + r * 2.3);
      for (let k = -1; k <= 1; k++) { const z = cz + k * 3.4;
        B.instance('cmdDesk', FURN.desk, 'woodDark', x, FY, z, ryC);
        B.phys.addBox(x - 0.32, FY, z - 0.57, x + 0.32, FY + 0.79, z + 0.57, 'desk');
        seats.push(chairAt(B, x + o * 0.62, z, ryC, room, 'leather')); } }
    // the side walls: a mural with two sconces on the z0 wall; the map and the class honours on the z1 wall
    const wy = FY + 2.9;
    framed(B, muralTex(Hh.board === 'const' ? 'sea' : 'land'), 3.6, 2.25, rx, wy, Hh.z0, 'n', 'walnut');
    for (const d of [-3.2, 3.2]) sconceAt(B, rx + d, wy, Hh.z0, 'n');
    const MP = canvasTex(512, 384); if (Hh.board === 'const') paintConst(MP.cx, MP.w, MP.h); else paintWarMap(MP.cx, MP.w, MP.h, Hh.board === 'eng');
    const HON = honorsTex('CLASS HONORS', ['First in the class', 'The war game', 'The examination']);
    if (south) {
      const wins = FRONT_WIN.filter((x) => x > Hh.x0 && x < Hh.x1).sort((a, b) => o * (a - b));
      framed(B, MP.tex, 2.4, 1.8, (wins[0] + wins[1]) / 2, wy, Hh.z1, 's', 'walnut');
      framed(B, HON, 1.6, 2.0, (wins[1] + o * 0.87 + bx) / 2, wy, Hh.z1, 's', 'walnut');
    } else {
      framed(B, MP.tex, 2.6, 1.95, rx - o * 2.4, wy, Hh.z1, 's', 'walnut');
      framed(B, HON, 1.8, 2.2, rx + o * 2.6, wy, Hh.z1, 's', 'walnut');
      for (const d of [-4.6, 4.6]) sconceAt(B, rx + d, wy, Hh.z1, 's');
    }
    // the corridor wall: the way out over the door, the hall's plaque beside it
    plane(B, exitSignTex('TO THE SCHOOL HALLS'), 1.5, 0.44, bx - o * 0.03, FY + 4.25, Hh.door, west ? -Math.PI / 2 : Math.PI / 2, { glow: true });
    const side = (Hh.door - Hh.z0) > (Hh.z1 - Hh.door) ? -1 : 1;
    framed(B, fitSign([Hh.name.toUpperCase(), Hh.sub], { w: 1024, h: 354, size: 70 }), 2.6, 0.9, bx, FY + 2.6, Hh.door + side * 3.8, west ? 'w' : 'e', 'walnut');
    // a wainscot and a gilt cornice round the room, two pendant lamps over the desks
    const wsc = (x0, z0, x1, z1) => B.box(x0, FY, z0, x1, FY + 1.15, z1, 'woodDark', ncn);
    wsc(Hh.x0, Hh.z0, Hh.x1, Hh.z0 + 0.05); wsc(Hh.x0, Hh.z1 - 0.05, Hh.x1, Hh.z1); wsc(fx, Hh.z0, fx + o * 0.05, Hh.z1);
    wsc(bx, Hh.z0, bx - o * 0.05, Hh.door - 1.65); wsc(bx, Hh.door + 1.65, bx - o * 0.05, Hh.z1);
    for (const [a, b, c, d] of [[Hh.x0, Hh.z0, Hh.x1, Hh.z0 + 0.1], [Hh.x0, Hh.z1 - 0.1, Hh.x1, Hh.z1], [fx, Hh.z0, fx + o * 0.1, Hh.z1], [bx, Hh.z0, bx - o * 0.1, Hh.z1]]) B.box(a, HS - 0.3, b, c, HS, d, gilt, ncn);
    for (const d of [-2.4, 2.4]) pendant(B, rx + d, cz, HS);
    B.light(rx, HS - 1.0, cz, 0xfff0d8, 22, 16, room);
    B.room(room, 'The ' + Hh.name, 'The Military College \u00b7 ' + Hh.sub, Hh.x0, Hh.z0, Hh.x1, Hh.z1, -1, HS + 0.5, { indoor: true, reverb: 0.45, surface: 'wood', pri: 4 });
    Hh.seats = seats; Hh.front = { x: fx + o * 1.2, z: lz, yaw: ryIn };   // the instructor, at the lectern, faces the class
  }
  B.spot({ kind: 'co:desk', x: ox, y: DY + 1.1, z: CZ, r: 2.3, label: "Sit at the Commander-in-Chief's Desk" });
  B.spot({ kind: 'co:war', x: WX, y: FY + 1.1, z: WZ + 2.4, r: 2.2, label: 'The tactical war-map table: war-room orders' });
  // the day can end here: the Commander-in-Chief keeps a night room off the office, as a cadet keeps the barracks
  B.spot({ kind: 'bed', x: cx, y: FY + 1.1, z: S.z1 - 2.6, r: 1.8, room: 'college', label: 'Turn in for the night at the College' });
  B.spot({ kind: 'co:officeDoor', x: cx, y: FY + 1.1, z: S.z1 + 1.8, r: 2.4, room: 'college', label: "The Command Building: the Commander-in-Chief's Office and the School Halls" });
  out.collegeOfficeEntry = { ...CMD.entry };
  out.collegeCommandBuilding = { office: { x: ox, z: -186 }, front: { ...CMD.front }, halls: CMD_HALLS.map((h) => h.key), dutySeat, adjSeat, fy: FY, cab: { head: cabHead, chairs: cabChairs, wx: WX, wz: WZ }, press: { x: ox, z: -191.2 } };
  out.collegeHallBoards = boards;
  return { boards };
}
function paintPlaque(T, lines, o, nation) {
  const x = T.cx, w = T.w, h = T.h;
  x.fillStyle = o.bg || '#3a2412'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d4af37'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
  x.textAlign = 'center'; x.fillStyle = '#f3e3b0';
  if (o.mono) { x.font = '700 ' + Math.round(h * 0.26) + 'px Georgia, serif'; x.fillText(nationMonogram(nation), w / 2, h * 0.33); }
  x.fillStyle = o.fg || '#f3e3b0';
  lines.forEach((l, i) => { x.font = '700 ' + Math.round(h * (o.mono ? 0.19 : 0.3)) + 'px Georgia, serif'; x.fillText(l, w / 2, h * (o.mono ? 0.62 : 0.45) + i * h * 0.24); });
  T.tex.needsUpdate = true;
}
export function paintCommandNation(out, nation) {
  // JAP-58: repaint the Command Building banners with the nation's real name and monogram (never blank, never SPQR)
  for (const b of out?.commandBanners || []) { try { const img = bannerCanvas(b.kind, nation || ''); b.T.cx.clearRect(0, 0, b.T.w, b.T.h); b.T.cx.drawImage(img.c, 0, 0); b.T.tex.needsUpdate = true; } catch (e) { console.warn('command banner', e); } }
  for (const p of out?.commandPlaques || []) { try { paintPlaque(p.T, p.lines, p.o, nation); } catch (e) { /* */ } }
}
