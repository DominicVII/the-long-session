// JAP-44: the Military College's Commander-in-Chief's Office (a Roman imperial suite), its three School Halls,
// the Academy Scoreboards by the assault course and the parade ground, and the Collegiate Stadium behind the College.
// The office and the halls are one walk-in suite built off the map, entered by doors on the Hall's end walls.
import * as THREE from 'three';
import { signTexture } from './furniture.js';

export const SUITE = { x: -5300, z: -3000 };
export const OFFICE = { x0: -5318, x1: -5282, z0: -3026, z1: -3004, h: 9 };
export const VEST = { x0: -5304, x1: -5296, z0: -3004, z1: -2998, h: 5 };
export const CORR = { x0: -5302.5, x1: -5297.5, z0: -2998, z1: -2966, h: 5 };
export const HALLS = [
  { key: 'strategy', name: 'Strategy Hall', sub: 'Tactics, maps and the war game', x0: -5320, x1: -5302.5, z0: -2997, z1: -2983, door: -2990, board: 'strategy' },
  { key: 'const', name: 'Constitutional & History Hall', sub: 'The Constitution, the Congresses and the record', x0: -5297.5, x1: -5280, z0: -2997, z1: -2983, door: -2990, board: 'const' },
  { key: 'eng', name: 'Engineering & Artillery Hall', sub: 'Bridges, fortification and the guns', x0: -5320, x1: -5302.5, z0: -2981, z1: -2967, door: -2974, board: 'eng' },
  { key: 'strategy2', name: 'Strategy Hall', sub: 'The senior class: campaigns', x0: -5297.5, x1: -5280, z0: -2981, z1: -2967, door: -2974, board: 'strategy' },
];
export const STAD = { x0: 578, x1: 652, z0: -320, z1: -248, cx: 615, cz: -284, cw: 11, cl: 5.5 };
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
  for (const Hh of HALLS) { const west = Hh.x1 < S.x; const t = signTexture([(Hh.key === 'strategy2' ? 'STRATEGY HALL \u00b7 SENIOR' : Hh.name.toUpperCase())], { w: 1024, h: 128, bg: '#2a2116', fg: '#e8cf96', size: 60 });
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
  facade(T.x0, T.z0, T.x1, T.z0 + 0.6); facade(T.x0, T.z0, T.x0 + 0.6, T.z1); facade(T.x1 - 0.6, T.z0, T.x1, T.z1);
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
  const door = (x, o, lines) => { const z = -151;
    B.box(x, 0, z - 1.5, x + o * 0.25, 4.4, z + 1.5, 'ashlar', ncn);
    B.box(x + o * 0.2, 0, z - 1.1, x + o * 0.3, 3.6, z + 1.1, 'woodDark', ncn);
    B.box(x, 4.4, z - 1.9, x + o * 0.5, 4.9, z + 1.9, 'ashlar', ncn);
    plane(B, signTexture(lines, { w: 1024, h: 200, bg: '#2a2116', fg: '#e8cf96', size: 60 }), 3.4, 0.66, x + o * 0.32, 5.3, z, o > 0 ? Math.PI / 2 : -Math.PI / 2);
  };
  door(H.x1, 1, ["COMMANDER-IN-CHIEF'S OFFICE"]);
  door(H.x0, -1, ['THE SCHOOL HALLS']);
  // JAP-58: the Hall's end doors now point the way to the walk-in Command Building on the east lawn (no teleport)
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
  B.spot({ kind: 'co:board', key: 'course', x: Cc.x0 + 0.6, y: 1.1, z: zN - 1, r: 2.2, room: 'college', label: 'Read the Academy Scoreboard' });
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

// ================================================================== JAP-58: the standalone Command Building on the Military College campus
// A TRUE walk-in building standing on the east lawn of the Military College (east of the Hall and east of the assault course):
// the Commander-in-Chief's Office in the north wing, the vestibule and the School Halls corridor with its four classrooms in the
// south wing. Real doorway cut-outs and Capitol-style swinging double doors; the player walks up the front steps and straight in,
// and straight back out: no off-map teleport, no fade, no prompt.
export const CMD = {
  s: { x0: 655.2, x1: 689.6, z0: -172.2, z1: -144.2 },      // south wing: vestibule, corridor, four classrooms
  n: { x0: 666.8, x1: 689.6, z0: -199.6, z1: -171.8 },      // north wing: the Commander-in-Chief's Office
  cx: 672.4, corr: { x0: 669.9, x1: 674.9 },
  office: { x0: 667.2, x1: 689.2, z0: -199.2, z1: -172.2, h: 8.6 },
  vest: { x0: 669.9, x1: 674.9, z0: -172.2, z1: -167.6 },
  steps: { z0: -144.2, z1: -141.2 },
  entry: { x: 672.4, y: 0.1, z: -146.6, yaw: Math.PI },
  front: { x: 672.4, y: 0.1, z: -140.4, yaw: 0 },
};
export const CMD_HALLS = [
  { key: 'strategy', name: 'Strategy Hall', sub: 'Tactics, maps and the war game', x0: 655.6, x1: 669.9, z0: -167.6, z1: -156.3, door: -162.0, board: 'strategy' },
  { key: 'eng', name: 'Engineering & Artillery Hall', sub: 'Bridges, fortification and the guns', x0: 655.6, x1: 669.9, z0: -155.5, z1: -144.6, door: -150.0, board: 'eng' },
  { key: 'const', name: 'Constitutional & History Hall', sub: 'The Constitution, the Congresses and the record', x0: 674.9, x1: 689.2, z0: -167.6, z1: -156.3, door: -162.0, board: 'const' },
  { key: 'strategy2', name: 'Strategy Hall', sub: 'The senior class: campaigns', x0: 674.9, x1: 689.2, z0: -155.5, z1: -144.6, door: -150.0, board: 'strategy' },
];
const cmdClearBox = (x, z) => (x > 653.5 && x < 691.2 && z > -173.6 && z < -139.6) || (x > 665.2 && x < 691.2 && z > -201.2 && z < -170.5);

// Capitol-style swinging double doors (they swing open for anyone near; the collider drops while open)

// JAP-60: every academy doorway is an open, walk-through archway: no door leaves, no square inlay, no collider in the opening.
// Imperial framing: stepped walnut and marbleWall architraves, slender side pilasters with plinth bases and capitals,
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
function swingingDoors(B, cx, cz, w, h, axis, mat, y0 = 0) { imperialFrame(B, cx, cz, w, h, axis, y0); return null; }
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

export function buildCommandBuilding(B, out, K) {
  const M = B.m, S = CMD.s, N = CMD.n, cx = CMD.cx, O = CMD.office;
  const porph = mat(M, 'co:porphyry', { color: 0x5a2230, roughness: 0.3 });
  const crimson = mat(M, 'co:crimson', { color: 0x7a1220, roughness: 0.85 });
  const orange = mat(M, 'co:orange', { color: 0xe8721c, roughness: 0.8 });
  const gilt = 'gold', T = 0.4;
  const nn = '';
  out.commandBanners = [];
  const banner = (kind) => { const T = bannerCanvas(kind, ''); out.commandBanners.push({ kind, T }); return T.tex; };
  const bc = banner('crimson'), bo = banner('orange');
  const mono = [];   // plaque textures repainted with the nation's monogram once the career is known
  const plaqueTex = (lines, o) => { const TT = canvasTex(o.w || 1024, o.h || 300); mono.push({ T: TT, lines, o }); paintPlaque(TT, lines, o, nn); return TT.tex; };
  out.commandPlaques = mono;

  // ---------------- floors, ceilings
  B.box(S.x0, -0.4, S.z0, S.x1, 0.0, S.z1, 'woodFloor', { tag: 'floor', cast: false });
  B.box(N.x0, -0.4, N.z0, N.x1, 0.0, N.z1, 'marble', { tag: 'floor', cast: false });
  B.box(S.x0, 5.2, S.z0, S.x1, 5.5, S.z1, 'ceiling', { cast: false });
  B.box(N.x0, O.h, N.z0, N.x1, O.h + 0.3, N.z1, 'ceiling', { cast: false });
  // roofs
  B.box(S.x0 - 0.4, 5.5, S.z0 - 0.4, S.x1 + 0.4, 6.1, S.z1 + 0.4, 'roofSlate', ncn);
  B.box(N.x0 - 0.4, O.h + 0.3, N.z0 - 0.4, N.x1 + 0.4, O.h + 0.9, N.z1 + 0.4, 'roofSlate', ncn);

  // ---------------- exterior / structural walls with real doorway cut-outs
  const WH = 6.4, OH = 9.6;
  // south wing south (front) wall: grand front double doors
  B.wallX(S.x0, S.x1, S.z1 - T / 2, 0, WH, T, 'marbleWall', [{ at: cx, w: 3.4, h: 4.2 }]);
  B.wallZ(S.z0, S.z1, S.x0 + T / 2, 0, WH, T, 'marbleWall');
  B.wallZ(S.z0, S.z1, S.x1 - T / 2, 0, WH, T, 'marbleWall');   // JAP-60: no exit in the east classroom's front lecture wall; classrooms leave by their corridor doors
  // south wing north wall, only west of the north wing; the join to the office is open through the vestibule
  B.wallX(S.x0, N.x0, S.z0 + T / 2, 0, WH, T, 'marbleWall');
  // north wing walls
  B.wallX(N.x0, N.x1, N.z0 + T / 2, 0, OH, T, 'marbleWall', [{ at: 678.2, w: 2.4, h: 3.4 }]);  // rear exit, north
  B.wallZ(N.z0, N.z1, N.x0 + T / 2, 0, OH, T, 'marbleWall', [{ at: -186.0, w: 2.4, h: 3.4 }]); // side exit, west
  B.wallZ(N.z0, N.z1, N.x1 - T / 2, 0, OH, T, 'marbleWall');
  // north wing south wall: east of the south wing it is exterior; across the vestibule it carries the office doorway
  B.wallX(N.x0, N.x1, N.z1 - T / 2, 0, OH, T, 'marbleWall', [{ at: cx, w: 3.2, h: 4.4 }]);
  // interior partitions: corridor walls with classroom doors, and the wall between the paired classrooms
  const C = CMD.corr;
  B.wallZ(S.z0, S.z1 - T, C.x0 - 0.15, 0, 5.2, 0.3, 'plaster', [{ at: -162.0, w: 2.2, h: 3.2 }, { at: -150.0, w: 2.2, h: 3.2 }]);
  B.wallZ(S.z0, S.z1 - T, C.x1 + 0.15, 0, 5.2, 0.3, 'plaster', [{ at: -162.0, w: 2.2, h: 3.2 }, { at: -150.0, w: 2.2, h: 3.2 }]);
  B.wallX(S.x0 + T, C.x0, -155.9, 0, 5.2, 0.3, 'plaster');
  B.wallX(C.x1, S.x1 - T, -155.9, 0, 5.2, 0.3, 'plaster');
  // vestibule side walls (north part of corridor) up to the office: the corridor walls already run there
  swingingDoors(B, cx, S.z1 - T / 2, 3.3, 4.1, 'x', 'woodDark');
  swingingDoors(B, cx, N.z1 - T / 2, 3.1, 4.3, 'x', 'woodDark');
  // JAP-60: the east side exit through the Strategy Hall (senior) front wall is removed
  swingingDoors(B, 678.2, N.z0 + T / 2, 2.3, 3.3, 'x', 'woodDark');
  swingingDoors(B, N.x0 + T / 2, -186.0, 2.3, 3.3, 'z', 'woodDark');
  for (const Hh of CMD_HALLS) swingingDoors(B, Hh.x1 < cx ? C.x0 - 0.15 : C.x1 + 0.15, Hh.door, 2.1, 3.1, 'z', 'woodDark');
  // JAP-60: each classroom's exit is its doorway onto the School Halls corridor
  for (const Hh of CMD_HALLS) { const west = Hh.x1 < cx; const dxw = west ? C.x0 - 0.32 : C.x1 + 0.32; plane(B, exitSignTex('TO THE SCHOOL HALLS CORRIDOR'), 2.2, 0.62, dxw, 3.75, Hh.door, west ? Math.PI / 2 : -Math.PI / 2, { glow: true }); }

  // ---------------- front steps, plinth, portico, pediment, columns
  B.box(S.x0 - 0.3, 0, S.z0 - 0.3, S.x1 + 0.3, 0.0, S.z1 + 0.0, 'marbleWall', { tag: 'floor', cast: false });
  for (let i = 0; i < 3; i++) B.box(cx - 3.4 - i * 0.4, -0.3, S.z1 + i * 1.0, cx + 3.4 + i * 0.4, 0.02, S.z1 + (i + 1) * 1.0, 'ashlar', { tag: 'floor', cast: false });
  B.box(S.x0 - 0.2, 0, S.z0 - 0.2, S.x1 + 0.2, 1.1, S.z0, 'ashlar', ncn);   // plinth band (visual, outside face only)
  for (const sx of [-1, 1]) B.column(cx + sx * 3.0, S.z1 + 1.6, 0, 6.2, 0.42, 'marbleWall');
  for (const sx of [-1, 1]) B.column(cx + sx * 5.4, S.z1 + 1.6, 0, 6.2, 0.42, 'marbleWall');
  B.box(cx - 6.6, 6.2, S.z1 - 0.1, cx + 6.6, 7.0, S.z1 + 2.6, 'marbleWall', ncn);
  { const sh = new THREE.Shape([new THREE.Vector2(-6.8, 0), new THREE.Vector2(6.8, 0), new THREE.Vector2(0, 2.4)]); const g = new THREE.ExtrudeGeometry(sh, { depth: 2.7, bevelEnabled: false }); g.translate(cx, 7.0, S.z1 - 0.1); B.addGeo(g, 'marbleWall', true); }
  eagle(B, cx, 8.1, S.z1 + 2.65, 0, 1.3);
  // bronze-and-gold plaque with the nation monogram, over the front doors
  framed(B, plaqueTex(["COMMANDER-IN-CHIEF'S OFFICE", 'THE SCHOOL HALLS'], { w: 1536, h: 330, bg: '#3a2412', fg: '#f3e3b0', size: 92, mono: true }), 5.6, 1.2, cx, 5.2, S.z1 + 0.02, 's', 'brass');
  plane(B, exitSignTex('TO MILITARY COLLEGE CAMPUS'), 3.6, 1.05, cx, 4.85, S.z1 + 0.03, 0, { glow: true });
  for (const sx of [-1, 1]) { const p = new THREE.CylinderGeometry(0.1, 0.12, 11, 8); p.translate(cx + sx * 8.2, 5.5, S.z1 + 2.2); B.addGeo(p, 'iron', true); out.flags?.push({ x: cx + sx * 8.2, z: S.z1 + 2.2, h: 11, w: 3.0, kind: 'nation' }); }
  // pilasters and tall arched windows on the outer faces
  const win = (x, z, face, y0 = 1.6, y1 = 4.6) => { const w = 1.5;
    if (face === 'n' || face === 's') { const o = face === 's' ? 1 : -1; B.box(x - w / 2, y0, z, x + w / 2, y1, z + o * 0.04, 'window', ncn); const a = new THREE.CylinderGeometry(w / 2, w / 2, 0.05, 16, 1, false, 0, Math.PI); a.rotateX(Math.PI / 2); a.rotateZ(Math.PI); a.translate(x, y1, z + o * 0.02); B.addGeo(a, 'window', false); }
    else { const o = face === 'e' ? 1 : -1; B.box(x, y0, z - w / 2, x + o * 0.04, y1, z + w / 2, 'window', ncn); } };
  for (const x of [658.5, 662.5, 682.5, 686.5]) win(x, S.z1, 's');
  for (const z of [-168, -162, -156, -150]) { win(S.x0, z, 'w'); win(S.x1, z, 'e'); }
  for (const z of [-196, -191, -181, -176]) { win(N.x0, z, 'w', 2.0, 6.6); win(N.x1, z, 'e', 2.0, 6.6); }
  for (const x of [670.5, 673.5, 683.5, 686.5]) win(x, N.z0, 'n', 2.0, 6.6);
  for (const x of [658, 663, 668, 676.5, 681, 686]) B.box(x - 0.35, 0, S.z1, x + 0.35, WH, S.z1 + 0.18, 'marbleWall', ncn);
  // exterior exit signs over the side and rear doors
  plane(B, exitSignTex('TO MILITARY COLLEGE CAMPUS'), 2.8, 0.82, 678.2, 4.0, N.z0 - 0.03, Math.PI, { glow: true });
  plane(B, exitSignTex('TO MILITARY COLLEGE CAMPUS'), 2.8, 0.82, N.x0 - 0.03, 4.0, -186.0, -Math.PI / 2, { glow: true });
  // cornice bands
  B.box(S.x0 - 0.15, WH - 0.4, S.z0 - 0.15, S.x1 + 0.15, WH - 0.1, S.z1 + 0.15, 'ashlar', ncn);

  // ---------------- interior: the Commander-in-Chief's Office
  const wain = (x0, z0, x1, z1, h, m) => B.box(x0, 0, z0, x1, h, z1, m, ncn);
  wain(O.x0, O.z0, O.x1, O.z0 + 0.06, 1.3, porph); wain(O.x0, O.z0, O.x0 + 0.06, O.z1, 1.3, porph); wain(O.x1 - 0.06, O.z0, O.x1, O.z1, 1.3, porph);
  for (const [a, b, c, d] of [[O.x0, O.z1 - 0.06, cx - 1.6, O.z1], [cx + 1.6, O.z1 - 0.06, O.x1, O.z1]]) wain(a, b, c, d, 1.3, porph);
  B.box(O.x0, O.h - 0.6, O.z0, O.x1, O.h - 0.35, O.z0 + 0.12, gilt, ncn); B.box(O.x0, O.h - 0.6, O.z1 - 0.12, O.x1, O.h - 0.35, O.z1, gilt, ncn);
  B.box(O.x0, O.h - 0.6, O.z0, O.x0 + 0.12, O.h - 0.35, O.z1, gilt, ncn); B.box(O.x1 - 0.12, O.h - 0.6, O.z0, O.x1, O.h - 0.35, O.z1, gilt, ncn);
  for (let x = O.x0 + 3; x < O.x1; x += 3) B.box(x - 0.14, O.h - 0.32, O.z0, x + 0.14, O.h, O.z1, gilt, ncn);
  for (let z = O.z0 + 2.75; z < O.z1; z += 2.75) B.box(O.x0, O.h - 0.32, z - 0.14, O.x1, O.h, z + 0.14, gilt, ncn);
  // JAP-60: no column stands in the War Planning Table's footprint (the west column at z0+11 stood inside the table)
  for (const x of [O.x0 + 4.5, O.x1 - 4.5]) for (const z of [O.z0 + 5, O.z0 + 11, O.z0 + 17]) { if (x < O.x0 + 5 && Math.abs(z - (O.z0 + 12.5)) < 2.35 + 0.5) continue; if (x < O.x0 + 5 && Math.abs(z - (O.z0 + 5)) < 0.01) continue;   /* JAP-60: the west column at z0+5 stood inside the Commander-in-Chief's desk */ B.column(x, z, 0, O.h - 0.3, 0.5, 'marbleWall'); }
  B.box(cx - 2.4, 0.105, O.z0 + 6, cx + 2.4, 0.12, O.z1, crimson, ncn);   // JAP-60 on raised floor
  for (const sx of [-1, 1]) B.box(cx + sx * 2.4 - 0.06, 0.105, O.z0 + 6, cx + sx * 2.4 + 0.06, 0.124, O.z1, gilt, ncn);
  // banners on the side walls
  for (let i = 0; i < 3; i++) { const z = O.z0 + 4 + i * 6.5;
    plane(B, i % 2 ? bo : bc, 1.8, 4.6, O.x0 + 0.1, 5.0, z, Math.PI / 2);
    if (i !== 1) plane(B, i % 2 ? bc : bo, 1.8, 4.6, O.x1 - 0.1, 5.0, z, -Math.PI / 2); }
  for (const sx of [-1, 1]) plane(B, sx < 0 ? bc : bo, 2.0, 5.0, cx + sx * 7.2, 4.8, O.z0 + 0.1, 0);
  framed(B, plaqueTex(["COMMANDER-IN-CHIEF'S OFFICE"], { w: 1536, h: 300, bg: '#2a1618', fg: '#f3e3b0', size: 80, mono: true }), 6.0, 1.2, cx, 7.0, O.z0 + 0.12, 's');
  // eagle standards
  // JAP-60: the east standard stood at x 677.8, straight in the line from the desk to the rear door (x 678.2) into the Command Gallery
  for (const sx of [-1, 1]) { const x = cx + sx * 7.6, z = O.z0 + 4.0;
    B.box(x - 0.45, 0, z - 0.45, x + 0.45, 0.3, z + 0.45, 'marbleWall', nc);
    const p = new THREE.CylinderGeometry(0.05, 0.06, 3.6, 10); p.translate(x, 2.1, z); B.addGeo(p, 'bronze', true);
    eagle(B, x, 3.75, z, 0, 1.1); B.phys.addCyl(x, z, 0.45, 0, 3.6, 'prop'); }
  // the Imperial Desk, facing south toward the door
  const DZ = O.z0 + 4.4;
  B.box(cx - 4.0, 0, DZ - 2.4, cx + 4.0, 0.3, DZ + 2.2, porph, { tag: 'floor' });
  B.box(cx - 1.9, 0.3, DZ - 0.7, cx + 1.9, 1.05, DZ + 0.6, 'walnut', nc);
  B.box(cx - 2.05, 1.05, DZ - 0.82, cx + 2.05, 1.16, DZ + 0.72, 'ebony', nc);
  eagle(B, cx, 0.68, DZ + 0.66, 0, 0.55);
  B.box(cx - 0.5, 1.16, DZ - 0.3, cx + 0.4, 1.175, DZ + 0.25, 'paper', ncn);
  { const sh = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 8); sh.translate(cx - 1.3, 1.41, DZ); B.addGeo(sh, 'brass', false); const lb = new THREE.SphereGeometry(0.16, 10, 8); lb.scale(1.4, 0.6, 1); lb.translate(cx - 1.3, 1.7, DZ + 0.05); B.addGeo(lb, 'lampGlow', false); }
  B.phys.addBox(cx - 2.05, 0.3, DZ - 0.82, cx + 2.05, 1.16, DZ + 0.72, 'desk');
  B.box(cx - 0.36, 0.3, DZ - 1.85, cx + 0.36, 0.8, DZ - 1.15, crimson, nc);
  B.box(cx - 0.38, 0.3, DZ - 1.9, cx + 0.38, 1.9, DZ - 1.78, gilt, nc);
  eagle(B, cx, 2.05, DZ - 1.84, 0, 0.45);
  for (const sx of [-1, 1]) { B.box(cx + sx * 3.0 - 0.3, 0, DZ + 4.4, cx + sx * 3.0 + 0.3, 0.46, DZ + 5.0, crimson, nc); B.box(cx + sx * 3.0 - 0.3, 0.46, DZ + 4.9, cx + sx * 3.0 + 0.3, 1.1, DZ + 5.0, crimson, nc); }
  // war-map table on the west side
  const WX = O.x0 + 3.4, WZ = O.z0 + 12.5;
  B.box(WX - 1.6, 0, WZ - 2.2, WX + 1.6, 0.85, WZ + 2.2, 'walnut', nc);
  B.box(WX - 1.75, 0.85, WZ - 2.35, WX + 1.75, 0.95, WZ + 2.35, 'woodDark', nc);
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.3), new THREE.MeshStandardMaterial({ map: WM.tex, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set(WX, 0.955, WZ); B.extra.push(m); }
  B.phys.addBox(WX - 1.75, 0, WZ - 2.35, WX + 1.75, 0.95, WZ + 2.35, 'table');
  // office walls fully dressed: portrait + busts (east), honors boards, battle maps, murals, plaques, sconces
  { const PT = canvasTex(512, 700); paintPortrait(PT.cx, PT.w, PT.h); framed(B, PT.tex, 2.1, 3.3, O.x1 - 0.08, 4.4, O.z0 + 10.5, 'w');
    for (const dz of [-2.3, 2.3]) { const z = O.z0 + 10.5 + dz; B.box(O.x1 - 0.9, 0, z - 0.4, O.x1 - 0.1, 1.25, z + 0.4, 'marbleWall', nc);
      const bust = new THREE.SphereGeometry(0.24, 14, 10); bust.scale(0.9, 1.15, 0.95); bust.translate(O.x1 - 0.5, 1.75, z); B.addGeo(bust, 'marbleWall', true); } }
  framed(B, honorsTex('ROLL OF HONOR', ['Commanders-in-Chief', 'of the Military College', '', 'The Cadet Corps', 'Honor \u00b7 Duty \u00b7 Country', '', 'The Fallen', 'Remembered always']), 2.4, 3.0, O.x1 - 0.08, 4.0, O.z0 + 20.5, 'w', 'walnut');
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h, true); framed(B, WM.tex, 3.6, 2.25, O.x0 + 0.08, 3.6, O.z0 + 20.5, 'e', 'walnut'); }
  framed(B, muralTex('land'), 4.2, 2.6, cx - 5.6, 4.2, O.z1 - 0.08, 'n', gilt);
  framed(B, muralTex('sea'), 4.2, 2.6, cx + 5.6, 4.2, O.z1 - 0.08, 'n', gilt);
  framed(B, textTex(['CONSTITUTIONAL OATH', 'of the Commander-in-Chief'], { bg: '#efe6cf', fg: '#2a2116', size: 70 }), 3.0, 1.4, cx - 6.0, 3.4, O.z0 + 0.08, 's', 'walnut');
  framed(B, textTex(['REGIMENTAL COLORS', 'Orange \u00b7 Lion \u00b7 Eagle \u00b7 Laurel'], { bg: '#7a1220', fg: '#f3e3b0', size: 66 }), 3.0, 1.4, cx + 6.0, 3.4, O.z0 + 0.08, 's', 'walnut');
  for (const z of [O.z0 + 7.5, O.z0 + 14, O.z0 + 21]) { sconceAt(B, O.x0 + 0.08, 3.2, z, 'e'); sconceAt(B, O.x1 - 0.08, 3.2, z, 'w'); }
  for (const x of [cx - 8.5, cx + 8.5]) sconceAt(B, x, 3.2, O.z1 - 0.08, 'n');
  for (const z of [O.z0 + 6, O.z0 + 13, O.z0 + 20]) { const r = new THREE.TorusGeometry(0.9, 0.06, 8, 24); r.rotateX(Math.PI / 2); r.translate(678.2, O.h - 1.6, z); B.addGeo(r, gilt, false);
    B.light(678.2, O.h - 1.8, z, 0xffd9a0, 40, 22, 'co:office'); }
  // interior exit doors dressed as brass-and-oak exits with illuminated signs
  const exitDress = (x, z, face, axis) => { plane(B, exitSignTex('TO MILITARY COLLEGE CAMPUS'), 3.0, 0.88, x, 4.2, z, { n: 0, s: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face], { glow: true }); };
  exitDress(678.2, N.z0 + T + 0.03, 'n'); exitDress(N.x0 + T + 0.03, -186.0, 'w');
  framed(B, plaqueTex(["COMMANDER-IN-CHIEF'S OFFICE"], { w: 1024, h: 260, bg: '#2a1618', fg: '#f3e3b0', size: 64, mono: true }), 3.4, 0.86, cx, 5.0, N.z1 - T - 0.03, 'n');
  B.room('co:office', "The Commander-in-Chief's Office", 'The Military College \u00b7 the Command Building', O.x0, O.z0, O.x1, O.z1, -1, O.h + 0.5, { indoor: true, reverb: 0.6, surface: 'marble', pri: 4 });

  // ---------------- vestibule and corridor
  const V = CMD.vest;
  B.box(V.x0, 5.2, V.z0, V.x1, 5.5, S.z1, 'ceiling', ncn);
  for (const xx of [C.x0 + 0.02, C.x1 - 0.02]) { const o = xx < cx ? 1 : -1; B.box(Math.min(xx, xx + o * 0.05), 0, S.z0, Math.max(xx, xx + o * 0.05), 1.2, S.z1 - T, 'woodDark', ncn);
    B.box(Math.min(xx, xx + o * 0.05), 4.7, S.z0, Math.max(xx, xx + o * 0.05), 4.85, S.z1 - T, gilt, ncn); }
  B.box(C.x0, 0.103, S.z0, C.x1, 0.115, S.z1, crimson, ncn);   // JAP-60 on raised floor
  for (const Hh of CMD_HALLS) { const west = Hh.x1 < cx; const t = signTexture([(Hh.key === 'strategy2' ? 'STRATEGY HALL \u00b7 SENIOR' : Hh.name.toUpperCase())], { w: 1024, h: 128, bg: '#2a2116', fg: '#e8cf96', size: 60 });
    plane(B, t, 3.0, 0.4, west ? C.x0 + 0.02 : C.x1 - 0.02, 3.6, Hh.door, west ? Math.PI / 2 : -Math.PI / 2); }
  // corridor walls dressed between the doors
  { const WM = canvasTex(1024, 640); paintWarMap(WM.cx, WM.w, WM.h); framed(B, WM.tex, 2.4, 1.5, C.x0 + 0.03, 2.8, -156.0, 'e', 'walnut'); }
  framed(B, honorsTex('ROLL OF HONOR', ['The School Halls', '', 'Strategy', 'Engineering & Artillery', 'Constitutional & History', '', 'Distinguished Cadets']), 1.8, 2.2, C.x1 - 0.03, 2.9, -156.0, 'w', 'walnut');
  plane(B, bc, 1.2, 3.0, C.x0 + 0.04, 3.0, -170.0, Math.PI / 2); plane(B, bo, 1.2, 3.0, C.x1 - 0.04, 3.0, -170.0, -Math.PI / 2);
  framed(B, plaqueTex(['THE SCHOOL HALLS'], { w: 1024, h: 260, bg: '#2a2116', fg: '#e8cf96', size: 70, mono: true }), 2.6, 0.66, cx, 4.4, S.z0 + 0.03, 's');
  // south end wall of the corridor, either side of the front doors
  framed(B, muralTex('land'), 2.4, 1.5, cx - 5.6, 2.8, S.z1 - T - 0.03, 'n', 'walnut');
  framed(B, honorsTex('CADET HONORS', ['Honor', 'Duty', 'Country'], {}), 2.0, 1.6, cx + 5.6, 2.8, S.z1 - T - 0.03, 'n', 'walnut');
  plane(B, exitSignTex('TO MILITARY COLLEGE CAMPUS'), 3.6, 1.05, cx, 4.75, S.z1 - T - 0.04, Math.PI, { glow: true });
  for (const z of [-170.0, -164.0, -158.0, -152.0, -146.5]) { sconceAt(B, C.x0 + 0.03, 3.0, z + 2.6 > -145 ? z : z, 'e'); B.light(cx, 4.8, z, 0xffe2b8, 12, 10, 'co:corr'); }
  for (const z of [-167.0, -153.0]) sconceAt(B, C.x1 - 0.03, 3.0, z, 'w');
  B.room('co:corr', 'The School Halls', 'The Military College \u00b7 the Command Building corridor', C.x0, S.z0, C.x1, S.z1, -1, 5.5, { indoor: true, reverb: 0.5, surface: 'wood', pri: 4 });

  // ---------------- the four classrooms: front chalkboard on the outer wall, every seat facing it
  const boards = {};
  for (const Hh of CMD_HALLS) {
    const west = Hh.x1 < cx, fx = west ? Hh.x0 : Hh.x1, o = west ? 1 : -1;
    const bx0 = Hh.door - 3.0, bx1 = Hh.door + 3.0;
    B.box(fx + Math.min(0, o * 0.1), 1.0, bx0 - 0.1, fx + Math.max(0, o * 0.1), 3.9, bx1 + 0.1, 'woodDark', ncn);
    const BD = canvasTex(1024, 480); boards[Hh.key] = BD;
    plane(B, BD.tex, 5.8, 2.7, fx + o * 0.11, 2.45, Hh.door, west ? Math.PI / 2 : -Math.PI / 2);
    const MP = canvasTex(512, 384); if (Hh.board === 'const') paintConst(MP.cx, MP.w, MP.h); else paintWarMap(MP.cx, MP.w, MP.h, Hh.board === 'eng');
    framed(B, MP.tex, 2.6, 1.95, fx + o * 0.04, 2.6, Hh.door + 4.4, west ? 'e' : 'w', 'walnut');
    // wainscot + gilt cornice on all four walls
    const wi = west ? 'woodDark' : 'woodDark';
    B.box(Hh.x0, 0, Hh.z0, Hh.x1, 1.1, Hh.z0 + 0.05, wi, ncn); B.box(Hh.x0, 0, Hh.z1 - 0.05, Hh.x1, 1.1, Hh.z1, wi, ncn);
    B.box(fx, 0, Hh.z0, fx + o * 0.05, 1.1, Hh.z1, wi, ncn);
    B.box(Hh.x0, 4.75, Hh.z0, Hh.x1, 4.9, Hh.z0 + 0.08, gilt, ncn); B.box(Hh.x0, 4.75, Hh.z1 - 0.08, Hh.x1, 4.9, Hh.z1, gilt, ncn);
    // north and south walls: mural, honors board, monogram banner, sconces
    framed(B, muralTex(Hh.board === 'const' ? 'sea' : 'land'), 3.2, 2.0, (Hh.x0 + Hh.x1) / 2 - o * 1.0, 3.0, Hh.z0 + 0.04, 's', 'walnut');
    framed(B, honorsTex('CLASS HONORS', ['First in the class', 'The war game', 'The examination'], {}), 1.8, 2.0, (Hh.x0 + Hh.x1) / 2 + o * 2.6, 3.0, Hh.z1 - 0.04, 'n', 'walnut');
    plane(B, Hh.board === 'const' ? bo : bc, 1.1, 2.6, fx + o * 1.2, 3.2, Hh.z0 + 0.05, 0);
    sconceAt(B, (Hh.x0 + Hh.x1) / 2 - o * 4.2, 3.2, Hh.z0 + 0.05, 's'); sconceAt(B, (Hh.x0 + Hh.x1) / 2 - o * 4.2, 3.2, Hh.z1 - 0.05, 'n');
    // corridor-side wall: plaque and banner
    const cw = west ? Hh.x1 : Hh.x0, co = west ? -1 : 1;
    framed(B, textTex([Hh.key === 'strategy2' ? 'STRATEGY HALL \u00b7 SENIOR' : Hh.name.toUpperCase(), Hh.sub], { bg: '#2a2116', fg: '#e8cf96', size: 60 }), 2.6, 0.9, cw + co * 0.03, 2.6, Hh.door - 3.6, west ? 'w' : 'e', 'walnut');
    // dais, lectern and instructor's desk at the front
    const dx = fx + o * 2.0;
    B.box(Math.min(fx, fx + o * 3.8), 0, Hh.z0 + 0.3, Math.max(fx, fx + o * 3.8), 0.25, Hh.z1 - 0.3, 'wood', { tag: 'floor' });
    B.box(dx - 0.45, 0.25, Hh.door + 1.8, dx + 0.45, 1.0, Hh.door + 3.2, 'woodDark', nc);
    B.box(dx - 0.4, 0.25, Hh.door - 4.2, dx + 0.4, 1.25, Hh.door - 3.4, 'walnut', nc);
    // rows of desks; each chair stands behind its desk (away from the front) with the backrest on the far side
    const seats = [], rows = 3, cols = 3;
    for (let r = 0; r < rows; r++) { const x = fx + o * (5.0 + r * 2.3);
      for (let k = 0; k < cols; k++) { const z = Hh.z0 + 2.0 + k * 3.4;
        B.box(x - 0.4, 0.72, z - 0.62, x + 0.4, 0.76, z + 0.62, 'wood', nc); for (const dz of [-0.55, 0.55]) B.box(x - 0.36, 0, z + dz - 0.03, x + 0.36, 0.72, z + dz + 0.03, 'iron', ncn);
        B.phys.addBox(x - 0.4, 0, z - 0.62, x + 0.4, 0.76, z + 0.62, 'desk');
        const chx = x + o * 0.75; B.box(chx - 0.22, 0.44, z - 0.22, chx + 0.22, 0.48, z + 0.22, 'woodDark', nc); B.box(chx + o * 0.22 - 0.02, 0.48, z - 0.22, chx + o * 0.22 + 0.02, 0.95, z + 0.22, 'woodDark', nc);
        seats.push({ x: chx, y: 0.46, z, yaw: west ? -Math.PI / 2 : Math.PI / 2, kind: 'chair', taken: null });
      } }
    B.light((Hh.x0 + Hh.x1) / 2, 4.4, Hh.door, 0xfff0d8, 22, 16, 'co:' + Hh.key);
    B.room('co:' + Hh.key, 'The ' + Hh.name, 'The Military College \u00b7 ' + Hh.sub, Hh.x0, Hh.z0, Hh.x1, Hh.z1, -1, 5.5, { indoor: true, reverb: 0.45, surface: 'wood', pri: 4 });
    Hh.seats = seats; Hh.front = { x: dx, z: Hh.door - 3.8, yaw: west ? Math.PI / 2 : -Math.PI / 2 };   // the instructor faces the class
  }
  B.spot({ kind: 'co:desk', x: cx, y: 1.3, z: DZ - 1.5, r: 2.3, label: "Sit at the Commander-in-Chief's Desk" });
  B.spot({ kind: 'co:war', x: WX + 2.2, y: 1.1, z: WZ, r: 2.2, label: 'The tactical war-map table: war-room orders' });
  B.spot({ kind: 'co:officeDoor', x: cx, y: 1.1, z: S.z1 + 1.8, r: 2.4, room: 'college', label: "The Command Building: the Commander-in-Chief's Office and the School Halls" });
  out.collegeOfficeEntry = { ...CMD.entry };
  out.collegeCommandBuilding = { office: { x: 678.2, z: -186 }, front: { ...CMD.front }, halls: CMD_HALLS.map((h) => h.key) };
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
