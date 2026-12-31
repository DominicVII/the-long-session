// The two rival service academies, up and down the River Road, brought to showcase standing.
// - dressCollege(B, out, { tree, lamp }): the Military College renovation, called at the end of buildCollege. Grand
//   stone-and-brick colonnades before the barracks, manicured lawns and clipped hedges, a memorial obelisk and a
//   bronze cadet on the parade ground's flanks, the honor gate with its regimental banners, gilt trim on the clock
//   tower, brass plaques, and a marksmanship range beside the assault course.
// - buildNavalCampus(B, out, { tree, lamp }): the rival Naval Academy, a separate campus further down the River Road
//   toward the river at Esopus. A grand white-stone maritime academic hall with a domed cupola and clock, the anchor
//   gate between stone piers, a gleaming parade square, the waterfront boathouse and wharf on a basin off the river,
//   brass cannons and a maritime memorial, the Commodore's Hall, the marksmanship and seamanship grounds, and the
//   Boot Camp graduation reviewing stand.
// (What the students do there, their records and ceremonies, is game/academyservice.js.)
import * as THREE from 'three';
import { G as FURN, signTexture } from './furniture.js';
import { COLLEGE } from './college.js';
import { buildNavalOfficeDoor, navalOfficeClear } from './navaloffice.js';
import { collegeAnnexClear, buildNavalStadium } from './collegeoffice.js';
import { buildIntelHQ } from './intelhq.js';
import { lectureHall } from './academyshowcase.js';
import { buildAirForceAcademy } from './afacademy.js';
import { chapelClear } from './collegechapel.js';
import { hallsClear, buildNavalHalls, NAVY_MESS, NAVY_LIBRARY } from './collegehalls.js';

export const NAVAL = {
  x0: 772, x1: 872, z0: -236, z1: -62,
  gx: 822,
  sq: { x0: 792, x1: 852, z0: -150, z1: -104 },
  hall: { x0: 790, x1: 854, z0: -184, z1: -160 },
  commodore: { x0: 775, x1: 789, z0: -150, z1: -108 },
  basin: { x0: 856, x1: 871, z0: -214, z1: -104 },
  boat: { x0: 854.5, x1: 864, z0: -196, z1: -170 },
  stand: { x0: 838, x1: 851, z0: -101, z1: -95 },
  range: { x0: 776, x1: 812, z0: -228, z1: -190 },
  seamanship: { x0: 816, x1: 852, z0: -228, z1: -190 },
};
export const navalClear = (x, z) => navalOfficeClear(x, z) || (x > NAVAL.x0 - 5 && x < NAVAL.x1 + 5 && z > NAVAL.z0 - 5 && z < NAVAL.z1 + 5) || (x > NAVAL.gx - 10 && x < NAVAL.gx + 10 && z > -66 && z < -6);

const nc = { collide: false }, ncn = { collide: false, cast: false };

function plaque(B, lines, x, y, z, ry, w = 1.2, h = 0.7, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(lines, { w: 512, h: Math.round(512 * h / w), bg: o.bg || '#8a6a2a', fg: o.fg || '#1d1608', size: o.size || 60, font: 'Georgia, serif' }), roughness: 0.35, metalness: 0.6 }));
  m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m); return m;
}
function banner(B, x, yTop, z, col, h = 3.2, w = 1.1) {
  B.box(x - 0.05, yTop - h - 0.3, z - 0.05, x + 0.05, yTop + 0.2, z + 0.05, 'brass', ncn);
  B.box(x - w / 2, yTop - h, z - 0.02, x + w / 2, yTop - 0.25, z + 0.02, col, ncn);
  B.box(x - w / 2, yTop - h - 0.35, z - 0.02, x, yTop - h, z + 0.02, col, ncn); B.box(x, yTop - h - 0.35, z - 0.02, x + w / 2, yTop - h, z + 0.02, col, ncn);
  B.box(x - w / 2, yTop - 0.25 - 0.18, z - 0.025, x + w / 2, yTop - 0.25, z + 0.025, 'gold', ncn);
}
function flagstaff(B, x, z, h, col) {
  B.box(x - 0.7, 0, z - 0.7, x + 0.7, 0.5, z + 0.7, 'ashlar');
  const p = new THREE.CylinderGeometry(0.07, 0.11, h, 10); p.translate(x, 0.5 + h / 2, z); B.addGeo(p, 'white', true);
  const fin = new THREE.SphereGeometry(0.14, 10, 8); fin.translate(x, 0.5 + h + 0.1, z); B.addGeo(fin, 'gold', false);
  B.box(x + 0.08, 0.5 + h - 2.2, z - 0.01, x + 3.0, 0.5 + h - 0.3, z + 0.01, col, ncn);
}
function cannon(B, x, z, ry = 0, mat = 'bronze') {
  const g = new THREE.Group();
  const brl = new THREE.CylinderGeometry(0.11, 0.18, 2.1, 14); brl.rotateX(Math.PI / 2 - 0.1); brl.translate(0, 0.95, 0.35); g.add(new THREE.Mesh(brl));
  const geos = g.children.map((m) => m.geometry);
  for (const gg of geos) { gg.rotateY(ry); gg.translate(x, 0, z); B.addGeo(gg, mat, true); }
  for (const s of [-1, 1]) { const w = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16); w.rotateZ(Math.PI / 2); const dx = Math.cos(ry) * s * 0.42, dz = -Math.sin(ry) * s * 0.42; w.translate(x + dx, 0.42, z + dz); B.addGeo(w, 'woodDark', true); }
  B.box(x - 0.25, 0, z - 0.9, x + 0.25, 0.7, z + 0.6, 'woodDark', nc);
  B.box(x - 1.1, 0, z - 1.1, x + 1.1, 0.12, z + 1.1, 'ashlar', ncn);
}
function obelisk(B, x, z, h = 9, mat = 'granite') {
  B.box(x - 1.6, 0, z - 1.6, x + 1.6, 0.5, z + 1.6, 'ashlar'); B.box(x - 1.2, 0.5, z - 1.2, x + 1.2, 1.3, z + 1.2, 'ashlar');
  const shaft = new THREE.CylinderGeometry(0.42, 0.62, h, 4); shaft.rotateY(Math.PI / 4); shaft.translate(x, 1.3 + h / 2, z); B.addGeo(shaft, mat, true);
  const tip = new THREE.ConeGeometry(0.6, 1.0, 4); tip.rotateY(Math.PI / 4); tip.translate(x, 1.3 + h + 0.5, z); B.addGeo(tip, mat, true);
  B.phys.addBox(x - 0.6, 0, z - 0.6, x + 0.6, h, z + 0.6, 'monument');
}
function statue(B, x, z, ry = 0) {
  B.box(x - 1.0, 0, z - 1.0, x + 1.0, 0.4, z + 1.0, 'ashlar'); B.box(x - 0.75, 0.4, z - 0.75, x + 0.75, 2.2, z + 0.75, 'granite');
  const fig = new THREE.Group();
  const body = new THREE.CylinderGeometry(0.22, 0.3, 1.0, 10); body.translate(0, 2.2 + 1.25, 0); fig.add(new THREE.Mesh(body));
  const legs = new THREE.CylinderGeometry(0.2, 0.24, 0.8, 10); legs.translate(0, 2.6, 0); fig.add(new THREE.Mesh(legs));
  const head = new THREE.SphereGeometry(0.17, 12, 10); head.translate(0, 3.62, 0); fig.add(new THREE.Mesh(head));
  const cap = new THREE.CylinderGeometry(0.2, 0.19, 0.1, 12); cap.translate(0, 3.76, 0.02); fig.add(new THREE.Mesh(cap));
  for (const s of [-1, 1]) { const arm = new THREE.CylinderGeometry(0.07, 0.08, 0.85, 8); arm.translate(s * 0.31, 2.95, 0.02); fig.add(new THREE.Mesh(arm)); }
  const sword = new THREE.BoxGeometry(0.04, 1.1, 0.02); sword.translate(0.36, 2.1, 0.05); fig.add(new THREE.Mesh(sword));
  for (const m of fig.children) { const gg = m.geometry; gg.rotateY(ry); gg.translate(x, 0, z); B.addGeo(gg, 'bronze', true); }
  B.phys.addBox(x - 0.75, 0, z - 0.75, x + 0.75, 3.8, z + 0.75, 'monument');
}
function anchor(B, x, y, z, ry = 0, s = 1) {
  const g = [];
  const shank = new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 1.8 * s, 8); g.push(shank);
  const stock = new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 1.0 * s, 8); stock.rotateZ(Math.PI / 2); stock.translate(0, 0.65 * s, 0); g.push(stock);
  const ring = new THREE.TorusGeometry(0.16 * s, 0.04 * s, 6, 16); ring.translate(0, 1.02 * s, 0); g.push(ring);
  const arms = new THREE.TorusGeometry(0.55 * s, 0.06 * s, 6, 20, Math.PI); arms.rotateZ(Math.PI); arms.translate(0, -0.55 * s, 0); g.push(arms);
  for (const gg of g) { gg.rotateY(ry); gg.translate(x, y, z); B.addGeo(gg, 'iron', false); }
}
function lawn(B, x0, z0, x1, z1) {
  B.box(x0, 0, z0, x1, 0.03, z1, 'grass', { tag: 'walk', cast: false });
}
function hedgeRect(B, x0, z0, x1, z1, gap = null) {
  const h = 0.7, t = 0.35;
  B.box(x0, 0, z0, x1, h, z0 + t, 'hedge', nc);
  if (gap) { B.box(x0, 0, z1 - t, gap[0], h, z1, 'hedge', nc); B.box(gap[1], 0, z1 - t, x1, h, z1, 'hedge', nc); } else B.box(x0, 0, z1 - t, x1, h, z1, 'hedge', nc);
  B.box(x0, 0, z0, x0 + t, h, z1, 'hedge', nc); B.box(x1 - t, 0, z0, x1, h, z1, 'hedge', nc);
}
function clockOn(B, out, list, x, y, z, R2 = 1.4) {
  const tex = clockFace(); const mt = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), hm = new THREE.MeshStandardMaterial({ color: 0x15120e, roughness: 0.5, metalness: 0.3 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(R2, 48), mt); face.position.set(x, y, z); B.extra.push(face);
  const rim = new THREE.TorusGeometry(R2 + 0.06, 0.09, 8, 48); rim.translate(x, y, z); B.addGeo(rim, 'gold', false);
  const hand = (len, wd) => { const g = new THREE.BoxGeometry(wd, len, 0.04); g.translate(0, len / 2 - 0.12, 0); const m = new THREE.Mesh(g, hm); m.position.set(x, y, z + 0.05); B.extra.push(m); return m; };
  (out[list] ||= []).push({ h: hand(R2 * 0.55, 0.11), m: hand(R2 * 0.82, 0.07) });
}
function clockFace() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = 256;
  x.fillStyle = '#f3efe4'; x.beginPath(); x.arc(R, R, R - 4, 0, 7); x.fill();
  x.strokeStyle = '#b08a3a'; x.lineWidth = 12; x.beginPath(); x.arc(R, R, R - 10, 0, 7); x.stroke();
  x.strokeStyle = '#1b1712'; x.lineWidth = 3; x.beginPath(); x.arc(R, R, R - 26, 0, 7); x.stroke();
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; x.lineWidth = i % 5 ? 3 : 7; x.beginPath(); x.moveTo(R + Math.sin(a) * (R - 26), R - Math.cos(a) * (R - 26)); x.lineTo(R + Math.sin(a) * (R - (i % 5 ? 36 : 50)), R - Math.cos(a) * (R - (i % 5 ? 36 : 50))); x.stroke(); }
  const NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  x.fillStyle = '#1b1712'; x.font = '600 46px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = R - 98; x.save(); x.translate(R + Math.sin(a) * r, R - Math.cos(a) * r); x.rotate(a); x.fillText(NUM[i], 0, 0); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function targetStand(B, x, z, face = 1) {
  B.box(x - 0.06, 0, z - 0.06, x + 0.06, 1.9, z + 0.06, 'woodDark', nc);
  B.box(x - 0.45, 1.0, z - 0.03, x + 0.45, 1.9, z + 0.03, 'white', ncn);
  for (const [r, col] of [[0.32, 'black'], [0.2, 'white'], [0.08, 'black']]) { const c = new THREE.CircleGeometry(r, 20); if (face < 0) c.rotateY(Math.PI); c.translate(x, 1.45, z + face * 0.035); B.addGeo(c, col, false); }
}
function lampPosts(B, lamp, pts) { for (const [x, z] of pts) lamp(x, z); }

// ============================================================================ the Military College, renovated
export function dressCollege(B, out, { tree, lamp }) {
  const K = COLLEGE, gx = K.gx, S = K.sq;
  // manicured lawns and clipped hedges: between the outer wall and each barracks block, with clipped topiary
  for (const sx of [-1, 1]) {
    const a = sx < 0 ? K.x0 + 1.5 : 683.5, b = sx < 0 ? 547.5 : K.x1 - 1.5;
    lawn(B, a, -134, b, -80); hedgeRect(B, a, -134, b, -80);
    for (let z = -128; z <= -86; z += 10.5) { const x = (a + b) / 2; B.box(x - 1.0, 0, z - 1.0, x + 1.0, 0.35, z + 1.0, 'ashlar', nc); const bush = new THREE.SphereGeometry(0.95, 12, 9); bush.scale(1, 1.3, 1); bush.translate(x, 1.5, z); B.addGeo(bush, 'hedge', true); }
    // a colonnade before each barracks block: stone columns under a flat entablature, facing the square
    const cx = sx < 0 ? S.x0 - 2.6 : S.x1 + 2.6;
    for (let z = S.z0 + 2; z <= S.z1 - 1; z += 4.2) { if (sx > 0 && Math.abs(z - (S.z0 + S.z1) / 2) < 4.2) continue; B.column(cx, z, 0, 5.2, 0.34, 'ashlar', true); }   // JAP-58: an opening in the east colonnade round the Parade Ground Academy Scoreboard
    B.box(cx - 1.3, 5.2, S.z0 + 0.5, cx + 1.3, 5.9, S.z1 + 0.5, 'ashlar', nc);
    B.box(cx - 1.45, 5.9, S.z0 + 0.4, cx + 1.45, 6.15, S.z1 + 0.6, 'ashlar', nc);
    B.box(cx - 1.4, 0, S.z0 + 0.5, cx + 1.4, 0.25, S.z1 + 0.5, 'ashlar', { tag: 'floor', cast: false });
  }
  // lawns between the gate and the square, with flower beds
  for (const sx of [-1, 1]) { lawn(B, gx + sx * 6, -77, gx + sx * 30, -63); hedgeRect(B, gx + sx * 6, -77, gx + sx * 30, -63, null);
    for (let k = 0; k < 4; k++) { const x = gx + sx * (9 + k * 6); B.box(x - 1.6, 0.03, -71.2, x + 1.6, 0.12, -68.8, 'soil', ncn); for (let j = 0; j < 5; j++) { const f = new THREE.SphereGeometry(0.22, 7, 6); f.translate(x - 1.2 + j * 0.6, 0.25, -70); B.addGeo(f, ['bloomRed', 'bloomGold', 'bloomWhite'][(k + j) % 3], false); } } }

  // the honor gate: gilt spikes on the iron gates, regimental banners on poles either side of the arch, brass plaques on the piers
  for (const sx of [-1, 1]) {
    const x = gx + sx * 10.5;
    const pole = new THREE.CylinderGeometry(0.07, 0.09, 9, 8); pole.translate(x, 4.5, -57.0); B.addGeo(pole, 'white', true);
    banner(B, x, 8.8, -56.85, sx < 0 ? 'fabricRed' : 'carpetBlue', 3.4, 1.3);
    plaque(B, sx < 0 ? ['HONOR', 'DUTY'] : ['THE REPUBLIC', 'SERVES'], gx + sx * 6.0, 3.2, -58.44, Math.PI, 1.3, 0.8);
  }
  for (const sx of [-1, 1]) { const x = gx + sx * 3.88; for (let z = -61.3; z < -59.1; z += 0.16) { const sp = new THREE.ConeGeometry(0.04, 0.22, 6); sp.translate(x, 3.3, z); B.addGeo(sp, 'gold', false); } }

  // clock tower trim: gilt bands and corner pinnacles' caps
  { const T = K.tower; for (const y of [15.3, 23.4]) B.box(T.x0 - 0.16, y, T.z0 - 0.16, T.x1 + 0.16, y + 0.14, T.z1 + 0.16, 'gold', ncn); }

  // the memorial: an obelisk on the west lawn and the bronze cadet on the east lawn, with brass rolls of honor
  obelisk(B, 570.8, -90, 9.5);
  plaque(B, ['IN MEMORY OF', 'THE FALLEN'], 570.8, 0.9, -88.39, 0, 1.6, 0.5);
  statue(B, 659.2, -90, Math.PI);
  plaque(B, ['ROLL OF HONOR'], 659.2, 1.3, -88.24, 0, 1.2, 0.45);
  for (const x of [571, 659]) B.instance('bench', FURN.bench, 'woodDark', x, 0, -84.5, 0);

  // brass plaques on the Hall's corner pavilions
  for (const [a, b] of [[K.hall.x0, K.hall.x0 + 10], [K.hall.x1 - 10, K.hall.x1]]) plaque(B, (a < gx ? ['FOUNDED', 'MDCCCXII'] : ['CADET CORPS', 'DUTY \u00b7 HONOR']), (a + b) / 2 + 3.4, 3.0, K.hall.z1 + 1.6, 0, 1.2, 0.7);   // the College dates from the Republic's first year, 1812

  // the marksmanship range, west of the assault course behind the Hall: firing points, targets at 25 and 50 paces, a butts bank
  { const x0 = K.x0 + 3, x1 = K.x0 + 25, zF = -176;
    B.box(x0, 0, K.z0 + 2, x1, 0.025, zF, 'soil', { tag: 'walk', cast: false });
    B.box(x0 - 0.5, 0, K.z0 + 1.5, x1 + 0.5, 2.6, K.z0 + 4, 'soil');
    for (let x = x0 + 2; x < x1 - 1; x += 3.2) { targetStand(B, x, K.z0 + 5.5, 1); targetStand(B, x + 1.2, K.z0 + 16, 1); B.box(x - 0.6, 0, zF - 1.2, x + 0.6, 0.08, zF, 'wood', ncn); }
    B.box(x0, 0, zF + 0.4, x1, 1.0, zF + 0.6, 'woodDark', nc);
    plaque(B, ['MARKSMANSHIP RANGE'], (x0 + x1) / 2, 1.35, zF + 0.62, 0, 2.4, 0.4);
    lamp(x0 - 1, zF + 2);
    B.spot({ kind: 'acadrange', acad: 'college', x: (x0 + x1) / 2, y: 1.1, z: zF - 0.6, r: 2.2, room: 'college', label: 'The marksmanship range: take a firing point' }); }
  // lamps and trees along the renovated grounds
  lampPosts(B, lamp, [[K.x0 + 2, -64], [K.x1 - 2, -64]].filter(([x, z]) => !hallsClear(x, z)));   // (none where the Mess and the Library stand)
  for (const x of [K.x0 + 8, K.x0 + 20, K.x1 - 20, K.x1 - 8]) { if (!hallsClear(x, -70)) tree(x, -70, 1.0); if (!collegeAnnexClear(x, -140) && !chapelClear(x, -140)) tree(x, -140, 1.0); }   // JAP-58: no tree in front of the Command Building doors (nor the chapel's)
  B.spot({ kind: 'acadroll', acad: 'college', key: 'college:roll', x: gx + 6.2, y: 1.1, z: -64, r: 2.2, room: 'college', label: 'The Military College: roll, service records and ceremonies' });
  B.spot({ kind: 'acadboot', acad: 'college', key: 'college:boot', x: gx - 6.2, y: 1.1, z: -64, r: 2.2, room: 'college', label: 'Boot Camp graduation, the Military College' });
  B.spot({ kind: 'acadpin', acad: 'college', key: 'college:pin', x: gx, y: K.landing.y + 1.1, z: -133.2, r: 1.5, room: 'college', label: 'The saluting base: medal and ribbon pinning ceremony' });
  out.collegeShowcase = { obelisk: { x: 571, z: -90 }, statue: { x: 659, z: -90 }, range: { x: K.x0 + 14, z: -190 } };
}

// ============================================================================ the Naval Academy
export function buildNavalCampus(B, out, { tree, lamp }) {
  const N = NAVAL, gx = N.gx, P = B.phys;
  // the drive from the River Road
  B.box(gx - 4.5, -0.3, -62, gx + 4.5, 0.035, -7.6, 'gravel', { tag: 'road', cast: false });
  for (const sx of [-1, 1]) B.box(gx + sx * 4.5 - 0.14, -0.3, -62, gx + sx * 4.5 + 0.14, 0.1, -7.6, 'ashlar', { tag: 'walk', cast: false });
  for (const z of [-18, -28, -38, -48]) { tree(gx - 10, z, 1.1); tree(gx + 10, z, 1.1); }
  for (const z of [-24, -44]) { lamp(gx - 5.6, z); lamp(gx + 5.6, z); }

  // the grounds: pale gravel walks over lawn
  B.box(N.x0, 0, N.z0, N.x1, 0.02, N.z1, 'grass', { tag: 'walk', cast: false });
  // a white stone wall round the campus with piers and iron railings on top
  const wall = (x0, z0, x1, z1) => { const t = 0.28, ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    if (ax) { B.box(x0, 0, z0 - t, x1, 1.3, z0 + t, 'ashlar'); B.box(x0, 1.3, z0 - t - 0.06, x1, 1.45, z0 + t + 0.06, 'white', nc); for (let x = x0; x <= x1 + 0.01; x += 5) B.box(x - 0.38, 0, z0 - 0.38, x + 0.38, 1.8, z0 + 0.38, 'ashlar', nc); for (let x = x0 + 0.4; x < x1; x += 0.3) B.box(x - 0.02, 1.45, z0 - 0.02, x + 0.02, 2.2, z0 + 0.02, 'iron', ncn); B.box(x0, 2.18, z0 - 0.03, x1, 2.24, z0 + 0.03, 'iron', ncn); }
    else { B.box(x0 - t, 0, z0, x0 + t, 1.3, z1, 'ashlar'); B.box(x0 - t - 0.06, 1.3, z0, x0 + t + 0.06, 1.45, z1, 'white', nc); for (let z = z0; z <= z1 + 0.01; z += 5) B.box(x0 - 0.38, 0, z - 0.38, x0 + 0.38, 1.8, z + 0.38, 'ashlar', nc); for (let z = z0 + 0.4; z < z1; z += 0.3) B.box(x0 - 0.02, 1.45, z - 0.02, x0 + 0.02, 2.2, z + 0.02, 'iron', ncn); B.box(x0 - 0.03, 2.18, z0, x0 + 0.03, 2.24, z1, 'iron', ncn); } };
  wall(N.x0, N.z1, gx - 9, N.z1); wall(gx + 9, N.z1, N.x1, N.z1);
  wall(N.x0, N.z0, N.x1, N.z0); wall(N.x0, N.z0, N.x0, N.z1); wall(N.x1, N.z0, N.x1, N.z1);

  // the anchor gate: two tall stone piers, each crowned with an anchor and a globe lamp, iron gates folded back, the name across
  { const zf = -60.5;
    for (const sx of [-1, 1]) {
      const x = gx + sx * 6.2;
      B.box(x - 1.3, 0, zf - 2.6, x + 1.3, 7.6, zf, 'ashlar'); B.box(x - 1.5, 7.6, zf - 2.8, x + 1.5, 8.1, zf + 0.2, 'white', nc);
      B.box(x - 1.0, 8.1, zf - 2.3, x + 1.0, 8.6, zf - 0.3, 'ashlar', nc);
      anchor(B, x, 9.9, zf - 1.3, 0, 1.0);
      const gl = new THREE.SphereGeometry(0.32, 12, 10); gl.translate(x, 8.95, zf - 1.3); B.addGeo(gl, 'lampGlow', false);
      plaque(B, sx < 1 ? ['ANCHORS', 'AWEIGH'] : ['NAVAL', 'ACADEMY'], x, 4.2, zf + 0.02, 0, 1.7, 0.9);
      // iron gate leaves folded back inside
      const gx2 = gx + sx * 4.6; B.box(gx2 - 0.05, 0.05, zf - 2.6, gx2 + 0.05, 3.6, zf - 0.2, 'iron', nc);
      for (let z = zf - 2.5; z < zf - 0.25; z += 0.18) B.box(gx2 - 0.02, 0.1, z - 0.015, gx2 + 0.02, 3.5, z + 0.015, 'iron', ncn);
      for (let z = zf - 2.5; z < zf - 0.25; z += 0.36) { const sp = new THREE.ConeGeometry(0.04, 0.2, 6); sp.translate(gx2, 3.6, z); B.addGeo(sp, 'gold', false); }
      banner(B, gx + sx * 9.4, 7.2, zf - 1.0, sx < 0 ? 'carpetBlue' : 'white', 3.0, 1.2);
    }
    // the name plate on an iron arch between the piers
    B.box(gx - 5.0, 6.6, zf - 1.5, gx + 5.0, 6.75, zf - 1.3, 'iron', ncn);
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.1), new THREE.MeshStandardMaterial({ map: signTexture(['THE NAVAL ACADEMY'], { w: 1024, h: 130, bg: '#14213d', fg: '#e6c66a', size: 78, font: 'Georgia, serif' }), roughness: 0.5, metalness: 0.3 }));
    sgn.position.set(gx, 7.35, zf - 1.38); B.extra.push(sgn); const sb = sgn.clone(); sb.rotation.y = Math.PI; sb.position.z = zf - 1.52; B.extra.push(sb);
    B.box(gx - 5.0, 7.95, zf - 1.5, gx + 5.0, 8.1, zf - 1.3, 'iron', ncn);
  }

  // avenue from the gate to the square, lawns and hedges either side
  B.box(gx - 4.5, 0.02, -104, gx + 4.5, 0.045, -62, 'gravel', { tag: 'walk', cast: false });
  for (const sx of [-1, 1]) { const a = sx < 0 ? N.x0 + 3 : gx + 6, b = sx < 0 ? gx - 6 : N.x1 - 3; lawn(B, a, -100, b, -64); hedgeRect(B, a, -100, b, -64, sx < 0 ? [NAVY_MESS.x0 - 1.2, NAVY_MESS.x1 + 1.2] : [NAVY_LIBRARY.x0 - 1.2, b - 0.4]);   // open where the Mess and the Library stand
    for (let x = a + 4; x < b - 2; x += 7) { const bush = new THREE.SphereGeometry(0.9, 12, 9); bush.translate(x, 1.1, -82); B.addGeo(bush, 'hedge', true); B.box(x - 0.5, 0, -82.5, x + 0.5, 0.3, -81.5, 'soil', ncn); }
    for (const z of [-70, -94]) lamp(gx + sx * 5.6, z); }

  // the parade square: pale stone paving in a check, white lines, a compass rose at its centre
  { const S = N.sq;
    B.box(S.x0, 0, S.z0, S.x1, 0.06, S.z1, 'ashlar', { tag: 'walk', cast: false });
    for (let x = S.x0; x < S.x1; x += 4) for (let z = S.z0; z < S.z1; z += 4) if ((Math.round((x - S.x0) / 4) + Math.round((z - S.z0) / 4)) % 2) B.box(x, 0.06, z, Math.min(x + 4, S.x1), 0.066, Math.min(z + 4, S.z1), 'marbleWall', ncn);
    for (const [a, b, c, d] of [[S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z0 + 1.15], [S.x0 + 1, S.z1 - 1.15, S.x1 - 1, S.z1 - 1], [S.x0 + 1, S.z0 + 1, S.x0 + 1.15, S.z1 - 1], [S.x1 - 1.15, S.z0 + 1, S.x1 - 1, S.z1 - 1]]) B.box(a, 0.066, b, c, 0.072, d, 'white', ncn);
    const cx = gx, cz = (S.z0 + S.z1) / 2;
    const rose = new THREE.RingGeometry(3.2, 3.45, 48); rose.rotateX(-Math.PI / 2); rose.translate(cx, 0.07, cz); B.addGeo(rose, 'gold', false);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const pt = new THREE.ConeGeometry(k % 2 ? 0.35 : 0.55, k % 2 ? 1.8 : 3.0, 3); pt.rotateX(Math.PI / 2); pt.translate(0, 0, (k % 2 ? 0.9 : 1.5)); pt.rotateY(a); pt.rotateX(-Math.PI / 2); pt.translate(cx, 0.07, cz); B.addGeo(pt, k % 2 ? 'carpetBlue' : 'gold', false); }
    for (const [x, z] of [[S.x0 - 1.6, S.z0 - 1.6], [S.x1 + 1.6, S.z0 - 1.6], [S.x0 - 1.6, S.z1 + 1.6], [S.x1 + 1.6, S.z1 + 1.6], [S.x0 - 1.6, cz], [S.x1 + 1.6, cz]]) lamp(x, z);
    flagstaff(B, S.x0 - 3.5, S.z0 - 4, 14, 'carpetBlue'); flagstaff(B, S.x1 + 3.5, S.z0 - 4, 14, 'white');
  }

  // the maritime academic hall: white stone, a columned portico, and a domed cupola with the clock
  { const H = N.hall, hH = 15, zf = H.z1;
    // a walk-in hall laid out as the Military College's School Halls: stone shell, a central corridor from the
    // portico doors, and a tiered lecture hall either side (every seat sittable); the dome and clock stay above
    { const T = 0.5, FYn = 0.12, top = hH - 0.6, mid = (H.z0 + zf) / 2;
      B.box(H.x0, -0.4, H.z0, H.x1, FYn, zf, 'woodFloor', { tag: 'floor', cast: false });
      B.box(H.x0, top - 0.3, H.z0, H.x1, top, zf, 'ceiling', ncn);
      B.wallX(H.x0, H.x1, H.z0 + T / 2, 0, top, T, 'ashlar');
      B.wallX(H.x0, H.x1, zf - T / 2, 0, top, T, 'ashlar', [{ at: gx, w: 3.2, h: 5.4 }]);
      B.wallZ(H.z0, zf, H.x0 + T / 2, 0, top, T, 'ashlar');
      B.wallZ(H.z0, zf, H.x1 - T / 2, 0, top, T, 'ashlar');
      // steps down inside the doors, from the portico floor (1.2) to the hall floor
      for (let i = 0; i < 4; i++) B.box(gx - 1.6, 0, zf - T - 0.5 * (i + 1), gx + 1.6, 1.2 - i * 0.27, zf - T - 0.5 * i, 'ashlar', { tag: 'floor' });
      // the corridor: plastered walls with a door to each lecture hall at mid-depth
      const c0 = gx - 2.4, c1 = gx + 2.4;
      B.wallZ(H.z0 + T, zf - T, c0, 0, top, 0.3, 'plaster', [{ at: mid, w: 2.0, h: 3.0 }]);
      B.wallZ(H.z0 + T, zf - T, c1, 0, top, 0.3, 'plaster', [{ at: mid, w: 2.0, h: 3.0 }]);
      B.light(gx, top - 1, mid, 0xffe2b8, 14, 18, null);
      B.room('na:ahall', 'The Academic Hall', 'The Naval Academy \u00b7 the corridor of the School Halls', c0, H.z0, c1, zf, -1, top, { indoor: true, reverb: 0.55, surface: 'stone', pri: 5 });
      try {
        const NH = (out.navalCampusHalls ||= {});
        NH.ahw = lectureHall(B, { x0: H.x0 + T, x1: c0 - 0.15, z0: H.z0 + T, z1: zf - T, h: 6.2 }, 'w', { seed: 23, sea: true, roomKey: 'na:ahw', name: 'The Seamanship Lecture Hall', sub: 'The Naval Academy \u00b7 the Academic Hall, west', board: ['SEAMANSHIP', 'Rules of the road', 'Lights and shapes', 'Questions at the end'] });
        NH.ahe = lectureHall(B, { x0: c1 + 0.15, x1: H.x1 - T, z0: H.z0 + T, z1: zf - T, h: 6.2 }, 'e', { seed: 29, sea: true, roomKey: 'na:ahe', name: 'The Engineering Lecture Hall', sub: 'The Naval Academy \u00b7 the Academic Hall, east', board: ['MARINE ENGINEERING', 'Boilers and the steam cycle', 'Hull strength', 'Questions at the end'] });
      } catch (e) { console.warn('naval academic hall', e); }
    }
    // the granite base course: a band round the outside of the walls only (a solid slab here filled the hall to the waist)
    for (const [a0, b0, a1, b1] of [[H.x0 - 0.15, H.z0 - 0.15, H.x1 + 0.15, H.z0 + 0.5], [H.x0 - 0.15, zf - 0.5, H.x1 + 0.15, zf + 0.15], [H.x0 - 0.15, H.z0 - 0.15, H.x0 + 0.5, zf + 0.15], [H.x1 - 0.5, H.z0 - 0.15, H.x1 + 0.15, zf + 0.15]]) B.box(a0, 0, b0, a1, 1.2, b1, 'granite', nc);
    for (const y of [5.0, 9.8]) B.box(H.x0 - 0.1, y, H.z0 - 0.1, H.x1 + 0.1, y + 0.25, zf + 0.1, 'white', ncn);
    B.box(H.x0 - 0.4, hH - 0.6, H.z0 - 0.4, H.x1 + 0.4, hH, zf + 0.4, 'white', ncn);
    B.box(H.x0 - 0.2, hH, H.z0 - 0.2, H.x1 + 0.2, hH + 1.1, zf + 0.2, 'ashlar', nc);
    for (let x = H.x0; x < H.x1; x += 1.2) B.box(x + 0.2, hH + 0.2, zf + 0.2, x + 0.45, hH + 0.9, zf + 0.3, 'white', ncn);   // balusters of the parapet
    const win = (x, y0) => { B.box(x - 0.8, y0, zf, x + 0.8, y0 + 2.6, zf + 0.03, 'window', ncn); B.box(x - 1.0, y0 + 2.6, zf, x + 1.0, y0 + 2.95, zf + 0.14, 'white', ncn); B.box(x - 0.95, y0 - 0.14, zf, x + 0.95, y0, zf + 0.18, 'white', ncn); };
    for (let x = H.x0 + 3; x < H.x1 - 2; x += 3.8) for (const y0 of [1.8, 6.0, 10.6]) { if (y0 < 5.4 && x + 0.8 > gx - 1.6 && x - 0.8 < gx + 1.6) continue; win(x, y0); }   // no window in the portico doorway
    for (let z = H.z0 + 3; z < zf - 2; z += 3.8) for (const y0 of [1.8, 6.0, 10.6]) { B.box(H.x0 - 0.03, y0, z - 0.8, H.x0, y0 + 2.6, z + 0.8, 'window', ncn); B.box(H.x1, y0, z - 0.8, H.x1 + 0.03, y0 + 2.6, z + 0.8, 'window', ncn); }
    for (let x = H.x0 + 3; x < H.x1 - 2; x += 3.8) for (const y0 of [1.8, 6.0, 10.6]) B.box(x - 0.8, y0, H.z0 - 0.03, x + 0.8, y0 + 2.6, H.z0, 'window', ncn);
    // portico: six columns, entablature and pediment, broad steps (the saluting base)
    const px0 = gx - 9, px1 = gx + 9, pz = zf + 4.2;
    for (let k = 0; k < 6; k++) B.column(px0 + 1 + k * 3.2, pz - 0.8, 1.2, 10.6, 0.48, 'white', true);
    B.box(px0 - 0.4, 11.8, zf, px1 + 0.4, 12.9, pz + 0.6, 'white', nc);
    { const sh = new THREE.Shape([new THREE.Vector2(px0 - 0.6, 12.9), new THREE.Vector2(px1 + 0.6, 12.9), new THREE.Vector2(gx, 15.6)]); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false }); g.translate(0, 0, pz); B.addGeo(g, 'white', true);
      const tm = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 0.8, roughness: 0.3 })); tm.position.set(gx, 13.9, pz + 0.62); B.extra.push(tm); }
    for (let i = 0; i < 4; i++) B.box(px0 - 0.5 - i * 0.4, 0, pz, px1 + 0.5 + i * 0.4, 1.2 - i * 0.3, pz + 0.45 * (i + 1), 'ashlar', { tag: 'floor' });
    B.box(px0, 0, zf, px1, 1.2, pz, 'ashlar', { tag: 'floor' });
    plaque(B, ['ACADEMIC HALL', 'EX SCIENTIA TRIDENS'], gx, 6.6, zf + 0.14, 0, 3.2, 0.8);
    // the drum and the domed cupola, clock on the drum's face
    const cx = gx, cz = (H.z0 + zf) / 2;
    const drum = new THREE.CylinderGeometry(5.2, 5.4, 5.2, 32); drum.translate(cx, hH + 1.1 + 2.6, cz); B.addGeo(drum, 'white', true);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; B.column(cx + Math.cos(a) * 5.9, cz + Math.sin(a) * 5.9, hH + 1.1, 5.2, 0.22, 'white', false); }
    const dome = new THREE.SphereGeometry(5.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(cx, hH + 6.3, cz); B.addGeo(dome, 'copper', true);
    const lan = new THREE.CylinderGeometry(1.1, 1.2, 2.0, 12); lan.translate(cx, hH + 11.8, cz); B.addGeo(lan, 'white', true);
    const cap = new THREE.SphereGeometry(1.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); cap.translate(cx, hH + 12.8, cz); B.addGeo(cap, 'copper', true);
    const spire = new THREE.CylinderGeometry(0.04, 0.06, 2.2, 6); spire.translate(cx, hH + 14.6, cz); B.addGeo(spire, 'gold', false);
    clockOn(B, out, 'navalClock', cx, hH + 3.7, cz + 5.45, 1.6);
  }

  // the Commodore's Hall on the west of the square: white stone, navy door, brass plate
  { const C = N.commodore;
    B.box(C.x0, 0, C.z0, C.x1, 10, C.z1, 'ashlar'); B.box(C.x0 - 0.1, 0, C.z0 - 0.1, C.x1 + 0.1, 1.0, C.z1 + 0.1, 'granite', nc);
    B.box(C.x0 - 0.3, 10, C.z0 - 0.3, C.x1 + 0.3, 10.6, C.z1 + 0.3, 'white', nc);
    { const sh = new THREE.Shape([new THREE.Vector2(-(C.x1 - C.x0) / 2, 0), new THREE.Vector2((C.x1 - C.x0) / 2, 0), new THREE.Vector2(0, 3)]); const g = new THREE.ExtrudeGeometry(sh, { depth: C.z1 - C.z0, bevelEnabled: false }); g.translate((C.x0 + C.x1) / 2, 10.6, C.z0);   /* the gable spans the hall's width and runs its length */ B.addGeo(g, 'roofSlate', true); }
    const mz0 = (C.z0 + C.z1) / 2;
    for (let z = C.z0 + 3; z < C.z1 - 2; z += 4.2) for (const y0 of [1.6, 6.0]) { if (y0 < 4.2 && z + 0.75 > mz0 - 1.1 && z - 0.75 < mz0 + 1.1) continue;   // no window in the navy door
      B.box(C.x1, y0, z - 0.75, C.x1 + 0.03, y0 + 2.6, z + 0.75, 'window', ncn); B.box(C.x1, y0 + 2.6, z - 0.95, C.x1 + 0.14, y0 + 2.9, z + 0.95, 'white', ncn); }
    const mz = (C.z0 + C.z1) / 2;
    B.box(C.x1, 0.2, mz - 1.1, C.x1 + 0.06, 4.2, mz + 1.1, 'carpetBlue', ncn);
    for (const dz of [-2.0, 2.0]) B.column(C.x1 + 1.6, mz + dz, 0.2, 4.4, 0.26, 'white', true);
    B.box(C.x1 + 1.0, 4.6, mz - 2.6, C.x1 + 2.4, 5.1, mz + 2.6, 'white', nc);
    plaque(B, ["COMMODORE'S HALL"], C.x1 + 0.08, 5.0, mz, Math.PI / 2, 2.6, 0.55);
    anchor(B, C.x1 + 0.1, 6.6, mz, Math.PI / 2, 0.8);
  }

  // the waterfront: a basin off the river along the east wall, the wharf and the boathouse, moored cutters
  { const W = N.basin;
    B.box(W.x0, -1.2, W.z0, W.x1, -0.9, W.z1, 'concrete', { cast: false });
    const wg = new THREE.PlaneGeometry(W.x1 - W.x0, W.z1 - W.z0); wg.rotateX(-Math.PI / 2); const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2d5468, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.9 })); water.position.set((W.x0 + W.x1) / 2, -0.35, (W.z0 + W.z1) / 2); B.extra.push(water);
    for (const [a, b, c, d] of [[W.x0 - 0.6, W.z0 - 0.6, W.x0, W.z1 + 0.6], [W.x1, W.z0 - 0.6, W.x1 + 0.6, W.z1 + 0.6], [W.x0, W.z0 - 0.6, W.x1, W.z0], [W.x0, W.z1, W.x1, W.z1 + 0.6]]) B.box(a, -1.2, b, c, 0.25, d, 'ashlar');
    P.addBox(W.x0, -1.2, W.z0, W.x1, 0.0, W.z1, 'water');
    // the wharf: timber decking on piles out over the basin
    B.box(W.x0 - 0.2, 0.05, -200, W.x0 + 5.5, 0.35, -150, 'woodDark', { tag: 'floor' });
    for (let z = -199; z < -150; z += 4) { const p = new THREE.CylinderGeometry(0.18, 0.2, 1.4, 8); p.translate(W.x0 + 5.3, -0.35, z); B.addGeo(p, 'bark', true); }
    for (let z = -198; z < -150; z += 6) { const b = new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10); b.translate(W.x0 + 5.0, 0.65, z); B.addGeo(b, 'iron', true); }
    // cutters moored alongside
    for (const z of [-190, -176, -162]) {
      const hull = new THREE.CylinderGeometry(1.1, 0.6, 7.5, 12, 1); hull.rotateX(Math.PI / 2); hull.scale(1, 1, 0.55); hull.translate(W.x0 + 7.2, -0.1, z); B.addGeo(hull, 'white', true);
      B.box(W.x0 + 6.3, 0.1, z - 3.2, W.x0 + 8.1, 0.2, z + 3.2, 'wood', ncn);
      const mast = new THREE.CylinderGeometry(0.05, 0.07, 7, 8); mast.translate(W.x0 + 7.2, 3.6, z); B.addGeo(mast, 'woodDark', true);
    }
    // the boathouse: white weatherboard over stone, a wide boat door to the water, a small cupola
    const Bh = N.boat;
    B.box(Bh.x0, 0, Bh.z0, Bh.x1, 6.5, Bh.z1, 'white'); B.box(Bh.x0 - 0.1, 0, Bh.z0 - 0.1, Bh.x1 + 0.1, 0.8, Bh.z1 + 0.1, 'ashlar', nc);
    { const sh = new THREE.Shape([new THREE.Vector2(-(Bh.x1 - Bh.x0) / 2 - 0.4, 0), new THREE.Vector2((Bh.x1 - Bh.x0) / 2 + 0.4, 0), new THREE.Vector2(0, 2.8)]); const g = new THREE.ExtrudeGeometry(sh, { depth: Bh.z1 - Bh.z0 + 0.8, bevelEnabled: false }); g.translate((Bh.x0 + Bh.x1) / 2, 6.5, Bh.z0 - 0.4); B.addGeo(g, 'roofSlate', true); }
    B.box(Bh.x1, 0.3, -188, Bh.x1 + 0.05, 4.6, -178, 'carpetBlue', ncn);
    for (const z of [-192, -174]) B.box(Bh.x1, 2.2, z - 1.2, Bh.x1 + 0.03, 4.6, z + 1.2, 'window', ncn);
    const cp = new THREE.CylinderGeometry(1.0, 1.0, 1.4, 8); cp.translate((Bh.x0 + Bh.x1) / 2, 9.6, (Bh.z0 + Bh.z1) / 2); B.addGeo(cp, 'white', true);
    const cd = new THREE.ConeGeometry(1.4, 1.2, 8); cd.translate((Bh.x0 + Bh.x1) / 2, 10.9, (Bh.z0 + Bh.z1) / 2); B.addGeo(cd, 'copper', true);
    plaque(B, ['BOATHOUSE'], Bh.x0 - 0.02, 5.4, (Bh.z0 + Bh.z1) / 2, -Math.PI / 2, 2.4, 0.55, { bg: '#14213d', fg: '#e6c66a' });
  }

  // brass cannons flanking the portico steps, and the maritime memorial (an anchor on a granite plinth) on the east lawn by the wharf
  cannon(B, gx - 13, -155.5, 0, 'brass'); cannon(B, gx + 13, -155.5, 0, 'brass');
  { const x = 843, z = -153; B.box(x - 1.1, 0, z - 1.1, x + 1.1, 0.4, z + 1.1, 'ashlar'); B.box(x - 0.8, 0.4, z - 0.8, x + 0.8, 1.6, z + 0.8, 'granite');
    anchor(B, x, 3.0, z - 0.82, 0, 1.3); plaque(B, ['LOST AT SEA', 'IN THE REPUBLIC\'S SERVICE'], x, 1.0, z - 0.81, Math.PI, 1.4, 0.45); P.addBox(x - 0.8, 0, z - 0.8, x + 0.8, 4, z + 0.8, 'monument'); }

  // the Boot Camp graduation reviewing stand, south-east of the square: tiered benches under a canopy, bunting
  { const R = N.stand;
    for (let i = 0; i < 4; i++) B.box(R.x0, 0, R.z0 + i * 1.5, R.x1, 0.45 * (i + 1), R.z0 + (i + 1) * 1.5, 'ashlar', { tag: 'floor' });
    for (let i = 0; i < 4; i++) B.box(R.x0 + 0.3, 0.45 * (i + 1), R.z0 + i * 1.5 + 0.4, R.x1 - 0.3, 0.45 * (i + 1) + 0.08, R.z0 + i * 1.5 + 1.1, 'wood', ncn);
    for (const x of [R.x0 + 0.3, R.x1 - 0.3]) for (const z of [R.z0 + 0.3, R.z1 - 0.3]) { const p = new THREE.CylinderGeometry(0.1, 0.12, 5.2, 8); p.translate(x, 2.6 + (z > R.z0 + 1 ? 1.3 : 0), z); B.addGeo(p, 'white', true); }
    B.box(R.x0 - 0.4, 5.2, R.z0 - 0.4, R.x1 + 0.4, 5.45, R.z1 + 0.4, 'carpetBlue', nc);
    B.box(R.x0 - 0.4, 6.5, R.z1 - 0.3, R.x1 + 0.4, 6.75, R.z1 + 0.4, 'carpetBlue', nc);
    for (let x = R.x0; x < R.x1; x += 1.0) B.box(x, 4.8, R.z0 - 0.42, x + 0.5, 5.2, R.z0 - 0.38, (Math.round(x) % 2) ? 'white' : 'fabricRed', ncn);
    plaque(B, ['REVIEWING STAND'], (R.x0 + R.x1) / 2, 5.9, R.z0 - 0.45, Math.PI, 3.0, 0.45, { bg: '#14213d', fg: '#e6c66a' });
  }

  // marksmanship range (west) and seamanship ground (east) behind the hall
  { const R = N.range;
    B.box(R.x0, 0.02, R.z0, R.x1, 0.04, R.z1, 'soil', { tag: 'walk', cast: false });
    B.box(R.x0 - 0.5, 0, R.z0 - 0.5, R.x1 + 0.5, 2.8, R.z0 + 2, 'soil');
    for (let x = R.x0 + 3; x < R.x1 - 1; x += 3.4) { targetStand(B, x, R.z0 + 3.5, 1); targetStand(B, x + 1.4, R.z0 + 14, 1); B.box(x - 0.6, 0.04, R.z1 - 1.4, x + 0.6, 0.1, R.z1 - 0.2, 'wood', ncn); }
    B.box(R.x0, 0, R.z1 - 0.2, R.x1, 1.0, R.z1, 'white', nc); plaque(B, ['MARKSMANSHIP RANGE'], (R.x0 + R.x1) / 2, 1.35, R.z1 + 0.02, 0, 2.6, 0.4, { bg: '#14213d', fg: '#e6c66a' });
    B.spot({ kind: 'acadrange', acad: 'naval', x: (R.x0 + R.x1) / 2, y: 1.1, z: R.z1 - 0.8, r: 2.2, room: 'naval', label: 'The marksmanship range: take a firing point' });
  }
  { const S = N.seamanship;
    B.box(S.x0, 0.02, S.z0, S.x1, 0.04, S.z1, 'pavers', { tag: 'walk', cast: false });
    // mast and yards for sail drill, coiled lines, a capstan, rowing benches
    const mx = (S.x0 + S.x1) / 2, mz = S.z0 + 12;
    const mast = new THREE.CylinderGeometry(0.18, 0.28, 16, 10); mast.translate(mx, 8, mz); B.addGeo(mast, 'woodDark', true); P.addCyl(mx, mz, 0.3, 0, 16, 'mast');
    for (const [y, l] of [[13.5, 9], [10, 11], [6.5, 12]]) { const yard = new THREE.CylinderGeometry(0.08, 0.1, l, 8); yard.rotateZ(Math.PI / 2); yard.translate(mx, y, mz); B.addGeo(yard, 'woodDark', true); }
    const cp = new THREE.CylinderGeometry(0.5, 0.7, 1.0, 12); cp.translate(mx + 8, 0.5, mz + 4); B.addGeo(cp, 'woodDark', true);
    for (let k = 0; k < 3; k++) { const coil = new THREE.TorusGeometry(0.45, 0.12, 6, 18); coil.rotateX(Math.PI / 2); coil.translate(mx - 8 + k * 1.4, 0.14, mz + 6); B.addGeo(coil, 'burlap', false); }
    for (let k = 0; k < 3; k++) B.box(S.x0 + 2, 0.45, S.z1 - 8 + k * 2, S.x1 - 2, 0.55, S.z1 - 7.6 + k * 2, 'wood', nc);
    plaque(B, ['SEAMANSHIP GROUND'], mx, 1.4, S.z1 + 0.02, 0, 2.6, 0.4, { bg: '#14213d', fg: '#e6c66a' });
    B.box(S.x0, 0, S.z1 - 0.2, S.x1, 1.0, S.z1, 'white', nc);
    B.spot({ kind: 'seamanship', where: 'naval', key: 'naval:seamanship', x: mx, y: 1.1, z: S.z1 - 0.8, r: 2.4, room: 'naval', label: 'The seamanship ground: rigging, helm & navigation practical' });
  }
  // the east tree and the east lamp used to stand in the east basin (x 856..871, z -214..-104): they now stand on the
  // grass strip north of the basin, between its north coping (z -214.6) and the north wall (z -235.7), inside the east wall
  for (const x of [N.x0 + 6, N.x0 + 14]) tree(x, -190, 1.0);
  tree(N.x1 - 8, -225, 1.0);
  lamp(N.x0 + 2, -186); lamp(N.x1 - 4, -225);

  // the grounds as places, and the spots where ceremonies are attended
  B.room('naval', 'The Naval Academy', 'Down the River Road, by the river', N.x0, N.z0, N.x1, -58, -1, 45, { indoor: false, reverb: 0.05, surface: 'stone', pri: 0 });
  B.spot({ kind: 'navalboard', key: 'naval:board', x: gx + 5.6, y: 1.1, z: -66, r: 2.2, room: 'naval', label: 'The Naval Academy: roll, service records and ceremonies' });
  B.spot({ kind: 'navalgrad', key: 'naval:stand', x: (N.stand.x0 + N.stand.x1) / 2, y: 1.1, z: N.stand.z0 - 1.2, r: 2.4, room: 'naval', label: 'The reviewing stand: Boot Camp graduation' });
  B.spot({ kind: 'navalpin', key: 'naval:pin', x: gx, y: 2.0, z: N.hall.z1 + 5.4, r: 2.6, room: 'naval', label: 'The saluting base: medal and ribbon pinning ceremony' });
  try { buildNavalHalls(B, out, { lamp }); } catch (e) { console.warn('naval halls', e); }   // the Midshipmen's Mess and the Library, the College's own halls in the Academy's colours
  try { buildNavalOfficeDoor(B, out); } catch (e) { console.warn('naval office door', e); }
  try { buildNavalStadium(B, out); } catch (e) { console.warn('naval stadium', e); }
  try { buildIntelHQ(B, out); } catch (e) { console.warn('intel hq', e); }
  try { buildAirForceAcademy(B, out); } catch (e) { console.warn('air force academy', e); }
  out.naval = { gate: { x: gx, z: -60 }, sq: N.sq, base: { x: gx, y: 1.2, z: N.hall.z1 + 4.6 }, stand: N.stand, hall: N.hall, range: N.range, seamanship: N.seamanship, wharf: { x: N.basin.x0 + 2, z: -176 } };
}
