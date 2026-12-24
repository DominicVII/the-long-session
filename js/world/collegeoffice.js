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
export const collegeAnnexClear = (x, z) => x > STAD.x0 - 8 && x < STAD.x1 + 8 && z > STAD.z0 - 8 && z < -236;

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
function bannerTex(kind, nation = '') {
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
  return T.tex;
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
  for (const x of [O.x0 + 6, O.x1 - 6]) for (const z of [O.z0 + 4.5, O.z0 + 9, O.z0 + 13.5, O.z0 + 18]) B.column(x, z, 0, O.h - 0.3, 0.55, 'marbleWall');
  // carpet runner
  B.box(S.x - 2.6, 0.005, O.z0 + 5.5, S.x + 2.6, 0.02, O.z1, crimson, ncn);
  for (const sx of [-1, 1]) { B.box(S.x + sx * 2.6 - 0.08, 0.005, O.z0 + 5.5, S.x + sx * 2.6 + 0.08, 0.024, O.z1, orange, ncn); B.box(S.x + sx * 2.85 - 0.05, 0.005, O.z0 + 5.5, S.x + sx * 2.85 + 0.05, 0.024, O.z1, gilt, ncn); }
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
        const cx = x - o * 0.75; B.box(cx - 0.22, 0.44, z - 0.22, cx + 0.22, 0.48, z + 0.22, 'woodDark', nc); B.box(cx - o * 0.22 - 0.02, 0.48, z - 0.22, cx - o * 0.22 + 0.02, 0.95, z + 0.22, 'woodDark', nc);
        seats.push({ x: cx, y: 0.46, z, yaw: west ? Math.PI / 2 : -Math.PI / 2, kind: 'chair', taken: null });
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
  B.spot({ kind: 'co:officeDoor', x: H.x1 + 1.6, y: 1.1, z: -151, r: 2.2, room: 'college', label: "Go into the Commander-in-Chief's Office" });
  B.spot({ kind: 'co:hallsDoor', x: H.x0 - 1.6, y: 1.1, z: -151, r: 2.2, room: 'college', label: 'Go into the School Halls' });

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
  board('parade', S.x1 + 3.2, 2.8, (S.z0 + S.z1) / 2, 0, 5.0, 3.1, 'ACADEMY SCOREBOARD \u00b7 HOUSE STANDINGS');
  B.spot({ kind: 'co:board', key: 'parade', x: S.x1 + 1.2, y: 1.1, z: (S.z0 + S.z1) / 2, r: 2.4, room: 'college', label: 'Read the Academy Scoreboard: house standings' });

  // ---------------- north gate and the Collegiate Stadium
  const T = STAD;
  B.box(gx - 3.5, -0.3, T.z1 + 1, gx + 3.5, 0.03, K.z0 + 1, 'gravel', { tag: 'walk', cast: false });
  for (const sx of [-1, 1]) { const x = gx + sx * 4.2; B.box(x - 0.6, 0, K.z0 - 0.7, x + 0.6, 4.6, K.z0 + 0.7, 'ashlar', { tag: 'wall' }); B.box(x - 0.8, 4.6, K.z0 - 0.9, x + 0.8, 5.0, K.z0 + 0.9, 'ashlar', ncn); }
  B.box(gx - 4.8, 4.9, K.z0 - 0.5, gx + 4.8, 5.6, K.z0 + 0.5, 'ashlar', ncn);
  plane(B, signTexture(['COLLEGIATE STADIUM'], { w: 1024, h: 120, bg: '#cfc4ab', fg: '#2a2116', size: 70 }), 8.4, 0.62, gx, 5.25, K.z0 - 0.52, Math.PI);
  plane(B, signTexture(['COLLEGIATE STADIUM'], { w: 1024, h: 120, bg: '#cfc4ab', fg: '#2a2116', size: 70 }), 8.4, 0.62, gx, 5.25, K.z0 + 0.52, 0);
  const ow = (x0, z0, x1, z1) => { B.box(x0, 0, z0, x1, 4.2, z1, 'brick', { tag: 'wall' }); };
  ow(T.x0, T.z0, T.x1, T.z0 + 0.5); ow(T.x0, T.z0, T.x0 + 0.5, T.z1); ow(T.x1 - 0.5, T.z0, T.x1, T.z1);
  ow(T.x0, T.z1 - 0.5, gx - 4.2, T.z1); ow(gx + 4.2, T.z1 - 0.5, T.x1, T.z1);
  B.box(T.x0, -0.3, T.z0, T.x1, 0.02, T.z1, 'grass', { tag: 'walk', cast: false });
  const cw = 11, cl = 5.5, cx = T.cx, cz = T.cz;
  B.box(cx - cw - 2.5, 0.02, cz - cl - 2.5, cx + cw + 2.5, 0.05, cz + cl + 2.5, 'field', { tag: 'walk', cast: false });
  const ln = (x0, z0, x1, z1) => B.box(x0, 0.05, z0, x1, 0.058, z1, 'white', ncn);
  ln(cx - cw, cz - cl, cx + cw, cz - cl + 0.08); ln(cx - cw, cz + cl - 0.08, cx + cw, cz + cl); ln(cx - cw, cz - cl, cx - cw + 0.08, cz + cl); ln(cx + cw - 0.08, cz - cl, cx + cw, cz + cl);
  ln(cx - cw, cz - 0.04, cx + cw, cz + 0.04); ln(cx - 0.04, cz - cl, cx + 0.04, cz + cl);
  for (const sz of [-1, 1]) B.box(cx - 0.06, 0.05, cz + sz * (cl + 0.6) - 0.06, cx + 0.06, 1.0, cz + sz * (cl + 0.6) + 0.06, 'iron', nc);
  B.box(cx - 0.02, 0.9, cz - cl - 0.6, cx + 0.02, 1.0, cz + cl + 0.6, 'white', ncn);
  mat(M, 'co:orange', { color: 0xe8721c, roughness: 0.8 });
  const stand = (side) => { const base = side < 0 ? cx - cw - 4 : cx + cw + 4;
    for (let r = 0; r < 6; r++) { const a = base + side * r * 1.1, y = 0.5 + r * 0.55;
      B.box(side < 0 ? a - 1.1 : a, 0, cz - 18, side < 0 ? a : a + 1.1, y, cz + 18, 'concrete', { tag: 'stair' });
      B.box(side < 0 ? a - 1.0 : a + 0.15, y, cz - 17.5, side < 0 ? a - 0.15 : a + 1.0, y + 0.42, cz + 17.5, r % 2 ? 'co:orange' : 'fabricBlue', ncn); }
    const back = base + side * 6.6; B.box(side < 0 ? back - 0.3 : back, 0, cz - 18.3, side < 0 ? back : back + 0.3, 5.2, cz + 18.3, 'brick', { tag: 'wall' });
    B.box(side < 0 ? back - 0.3 : base - 1.5, 6.6, cz - 18.3, side < 0 ? base + 1.5 : back + 0.3, 6.85, cz + 18.3, 'roofSlate', ncn);
    for (const z of [cz - 17, cz, cz + 17]) B.box(side < 0 ? base + 1.2 : base - 1.4, 0, z - 0.1, side < 0 ? base + 1.4 : base - 1.2, 6.6, z + 0.1, 'iron', nc);
  };
  stand(-1); stand(1);
  plane(B, signTexture(['MILITARY COLLEGE', 'GENERALS'], { w: 1024, h: 300, bg: '#9b2335', fg: '#f3e3b0', size: 96 }), 10, 2.9, cx - cw - 4 - 6.25, 4.2, cz, Math.PI / 2);
  plane(B, signTexture(['NAVAL ACADEMY', 'ADMIRALS'], { w: 1024, h: 300, bg: '#1f3a6e', fg: '#f4f1e6', size: 96 }), 10, 2.9, cx + cw + 4 + 6.25, 4.2, cz, -Math.PI / 2);
  const SB = canvasTex(1024, 560); out.collegeStadBoard = SB;
  B.box(cx - 5.2, 0, T.z0 + 1.2, cx + 5.2, 7.4, T.z0 + 1.6, 'iron', { tag: 'wall' });
  plane(B, SB.tex, 10, 5.5, cx, 4.3, T.z0 + 1.62, 0, { glow: true });
  plane(B, signTexture(['COLLEGIATE STADIUM \u00b7 GENERALS v ADMIRALS'], { w: 1536, h: 120, bg: '#7a1220', fg: '#f3e3b0', size: 60 }), 10, 0.8, cx, 7.6, T.z0 + 1.62, 0);
  for (const sx of [-1, 1]) { const p = new THREE.CylinderGeometry(0.12, 0.12, 12, 8); p.translate(cx + sx * 24, 6, T.z0 + 2.5); B.addGeo(p, 'iron', true); out.flags?.push({ x: cx + sx * 24, z: T.z0 + 2.5, h: 12, w: 3.2, kind: 'nation' }); }
  B.room('co:stadium', 'The Collegiate Stadium', 'Behind the Military College \u00b7 Generals v Admirals', T.x0, T.z0, T.x1, T.z1, -1, 30, { indoor: false, reverb: 0.1, surface: 'grass', pri: 1 });
  B.spot({ kind: 'co:stad', x: cx, y: 1.1, z: cz + cl + 1.6, r: 2.6, label: 'The collegiate court: Generals v Admirals' });
  out.collegeStadium = { cx, cz, cw, cl };
}
