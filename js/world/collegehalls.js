// The Cadets' Mess and the College Library: the two halls that close the north lawns either side of the gate, the
// Mess to the west and the Library to the east, facing each other across the avenue. Red brick dressed in stone like
// the Hall and the chapel: five bays of two-light windows between stepped buttresses, a steep slate roof between coped
// gables on arch-braced timber trusses, and the door in the gable that looks onto the avenue, under a two-light window.
// The Mess: oak panelling, four long tables (one for each house of the College: Orange, Lion, Eagle and Laurel) laid
// for the next meal, the high table on its dais under the great window, the screens and the servery at the door end,
// and a louvre on the ridge. The Library: bookcases standing out from the walls between the windows, a reading desk
// under each window, long tables with green-shaded lamps down the middle, the issue desk and the catalogue by the
// door, the great window over the cases at the far end, and a glazed lantern on the ridge.
// Breakfast, dinner and supper seat the cadets at their house tables, the orderly officer at the high table and the
// mess steward at the servery; evening prep seats them in the Library, with its librarian at the desk
// (game/academyservice.js). The four houses are named over the doors of the barracks.
// (Built with the College, world/college.js.)
import * as THREE from 'three';
import { G as FURN } from './furniture.js';
import { rng } from '../util.js';
import { lancet, apexOf, band, bandApex, shape, extrude, wall, rbox, lathe, canvasTex, mergeGeos, still, reveal, glassMats, glassGeo, placeGlass, tabletTex, emblem, lancetOutline, SQ3, LEAD, RUBY, COBALT, GOLD, PALE } from './collegechapel.js';

// the houses of the College, as the cadets are entered in them by turns: each its colour and its field
export const HOUSES = [
  { n: 'Orange', c: '#d8661c', field: '#1d2a4a' },
  { n: 'Lion', c: '#8f1526', field: '#8f1526' },
  { n: 'Eagle', c: '#1d3a8f', field: '#1d3a8f' },
  { n: 'Laurel', c: '#2f6b3a', field: '#2f6b3a' },
];
// the Naval Academy's four houses (its own Mess and Library are this same build, in the Academy's colours: buildNavalHalls)
export const NAVY_HOUSES = [
  { n: 'Anchor', c: '#c9a14a', field: '#14233f' },
  { n: 'Trident', c: '#1f6f78', field: '#1f6f78' },
  { n: 'Compass', c: '#8f1526', field: '#7a1420' },
  { n: 'Star', c: '#e8e2d0', field: '#2c5c9a' },
];
const COLLEGE_TH = { acad: 'college', inst: 'the Military College', Inst: 'The Military College', INST: 'THE MILITARY COLLEGE', room: 'college', houses: HOUSES, coat: '#741823', field: '#7a1a24', mess: 'THE CADETS\u2019 MESS', messName: 'The Cadets\u2019 Mess', navy: false, out: ['collegeMess', 'collegeLibrary'] };
const NAVY_TH = { acad: 'naval', inst: 'the Naval Academy', Inst: 'The Naval Academy', INST: 'THE NAVAL ACADEMY', room: 'naval', houses: NAVY_HOUSES, coat: '#141d38', field: '#14233f', mess: 'THE MIDSHIPMEN\u2019S MESS', messName: 'The Midshipmen\u2019s Mess', navy: true, out: ['navalMess', 'navalLibrary'] };
let TH = COLLEGE_TH;
export const MESS = { x0: 541, x1: 571, z0: -77, z1: -63, door: 1 };
export const LIBRARY = { x0: 659, x1: 689, z0: -77, z1: -63, door: -1 };
const T = 0.7, FY = 0.45, EAV = 8.4, BAYS = 5, IN = 0.06;
const nc = { collide: false }, ncn = { collide: false, cast: false };
// where nothing else is to stand (trees, lamp posts): the halls, their buttresses and steps, and a margin
export const hallsClear = (x, z) => z > -79.4 && z < -60.6 && ((x > 538.6 && x < 574.4) || (x > 655.6 && x < 691.4));

// ------------------------------------------------------------------ the badges of the houses
// drawn with y up (as the glass is painted), centred at (cx, cy), R the half-width of the shield
// the Academy's charges, gold on the house field: a fouled anchor, a trident, a compass rose, a five-pointed star
function navyCharge(x, k, R, ell) {
  const gold = '#d9a536';
  x.fillStyle = gold; x.strokeStyle = LEAD; x.lineWidth = R * 0.035;
  if (k === 0 || k === 4) anchorGlyph(x, 0, 0, R * 0.62);
  else if (k === 1) {
    x.fillRect(-R * 0.045, -R * 0.62, R * 0.09, R * 1.2);
    for (const s of [-1, 0, 1]) { x.beginPath(); x.moveTo(s * R * 0.3 - R * 0.06, R * 0.24); x.lineTo(s * R * 0.3 + R * 0.06, R * 0.24); x.lineTo(s * R * 0.3, R * 0.6); x.closePath(); x.fill(); x.stroke(); }
    x.beginPath(); x.moveTo(-R * 0.34, R * 0.24); x.quadraticCurveTo(0, R * 0.02, R * 0.34, R * 0.24); x.lineWidth = R * 0.07; x.strokeStyle = gold; x.stroke();
  } else if (k === 2) {
    x.beginPath(); x.arc(0, 0, R * 0.46, 0, Math.PI * 2); x.lineWidth = R * 0.05; x.strokeStyle = gold; x.stroke();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? R * 0.36 : R * 0.6; x.beginPath(); x.moveTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + 0.4) * R * 0.12, Math.sin(a + 0.4) * R * 0.12); x.lineTo(Math.cos(a - 0.4) * R * 0.12, Math.sin(a - 0.4) * R * 0.12); x.closePath(); x.fillStyle = i % 2 ? '#f2e6c4' : gold; x.fill(); x.lineWidth = R * 0.03; x.strokeStyle = LEAD; x.stroke(); }
  } else {
    x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.24 : R * 0.58; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke();
  }
}
export function anchorGlyph(x, cx, cy, R) {
  x.save(); x.translate(cx, cy); x.fillStyle = '#d9a536'; x.strokeStyle = '#d9a536';
  x.lineWidth = R * 0.14; x.beginPath(); x.arc(0, R * 0.78, R * 0.16, 0, Math.PI * 2); x.stroke();              // the ring (y up)
  x.fillRect(-R * 0.07, -R * 0.62, R * 0.14, R * 1.26);                                                          // the shank
  x.fillRect(-R * 0.42, R * 0.42, R * 0.84, R * 0.12);                                                           // the stock
  x.lineWidth = R * 0.13; x.beginPath(); x.arc(0, -R * 0.2, R * 0.6, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); // the arms
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * R * 0.62, -R * 0.42); x.lineTo(s * R * 0.42, -R * 0.38); x.lineTo(s * R * 0.62, -R * 0.12); x.closePath(); x.fill(); }
  x.restore();
}
// the institution's crest in a window or on its arms: the College's star in its laurel, or the Academy's anchor on blue
function crest(x, k, cx, cy, R) {
  if (!TH.navy || k !== 1) return emblem(x, k, cx, cy, R);
  x.save(); x.translate(cx, cy); x.fillStyle = COBALT; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.fill(); x.lineWidth = R * 0.12; x.strokeStyle = GOLD; x.stroke(); x.restore();
  anchorGlyph(x, cx, cy, R * 0.7);
}
export function badge(x, h, cx, cy, R) {
  const H = TH.houses[((h % 4) + 4) % 4];
  x.save(); x.translate(cx, cy);
  const shield = () => { x.beginPath(); x.moveTo(-R, R * 0.95); x.lineTo(R, R * 0.95); x.lineTo(R, R * 0.05); x.quadraticCurveTo(R * 0.95, -R * 0.85, 0, -R * 1.2); x.quadraticCurveTo(-R * 0.95, -R * 0.85, -R, R * 0.05); x.closePath(); };
  shield(); x.fillStyle = H.field; x.fill();
  x.save(); shield(); x.clip();
  x.strokeStyle = LEAD; x.lineWidth = R * 0.035;
  const ell = (ex, ey, rx, ry, rot, fill) => { x.beginPath(); x.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); x.stroke(); };
  if (TH.navy) navyCharge(x, h % 4, R, ell);
  else if (h % 4 === 0) {            // Orange: the fruit on its sprig
    ell(0, -R * 0.08, R * 0.5, R * 0.48, 0, '#e8721c');
    ell(-R * 0.16, R * 0.06, R * 0.13, R * 0.11, 0, '#f6a650');
    x.lineWidth = R * 0.06; x.beginPath(); x.moveTo(0, R * 0.38); x.lineTo(R * 0.05, R * 0.6); x.strokeStyle = '#3a2a14'; x.stroke(); x.lineWidth = R * 0.035; x.strokeStyle = LEAD;
    ell(R * 0.24, R * 0.58, R * 0.2, R * 0.08, -0.5, '#3f7a3a'); ell(-R * 0.16, R * 0.56, R * 0.17, R * 0.07, 0.6, '#3f7a3a');
  } else if (h % 4 === 1) {     // Lion: a gold lion's face in its mane
    x.beginPath(); for (let i = 0; i < 32; i++) { const a = Math.PI / 2 + i * Math.PI / 16, rr = i % 2 ? R * 0.5 : R * 0.66; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - R * 0.02); } x.closePath(); x.fillStyle = '#c98f22'; x.fill(); x.stroke();
    for (const s of [-1, 1]) ell(s * R * 0.3, R * 0.3, R * 0.11, R * 0.11, 0, '#d9a536');
    ell(0, 0, R * 0.4, R * 0.42, 0, '#e3b54a');
    ell(0, -R * 0.17, R * 0.2, R * 0.14, 0, '#f2d68e');
    x.fillStyle = '#2a1a0c'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * R * 0.14, R * 0.08, R * 0.055, R * 0.035, s * 0.3, 0, Math.PI * 2); x.fill(); }
    x.beginPath(); x.moveTo(-R * 0.07, -R * 0.08); x.lineTo(R * 0.07, -R * 0.08); x.lineTo(0, -R * 0.16); x.closePath(); x.fill();
    x.lineWidth = R * 0.03; x.strokeStyle = '#2a1a0c'; x.beginPath(); x.moveTo(-R * 0.1, -R * 0.26); x.quadraticCurveTo(0, -R * 0.2, R * 0.1, -R * 0.26); x.stroke();
  } else if (h % 4 === 2) {     // Eagle: a white eagle displayed
    const wing = (s) => { const pts = [[0.1, 0.18], [0.7, 0.62], [0.8, 0.36], [0.66, 0.31], [0.74, 0.1], [0.57, 0.09], [0.62, -0.13], [0.42, -0.08], [0.12, -0.06]]; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(s * px * R, py * R) : x.moveTo(s * px * R, py * R))); x.closePath(); x.fillStyle = '#eeeae0'; x.fill(); x.stroke(); };
    wing(-1); wing(1);
    x.beginPath(); x.moveTo(-R * 0.14, -R * 0.36); x.lineTo(R * 0.14, -R * 0.36); x.lineTo(R * 0.24, -R * 0.72); x.lineTo(-R * 0.24, -R * 0.72); x.closePath(); x.fillStyle = '#eeeae0'; x.fill(); x.stroke();
    ell(0, -R * 0.06, R * 0.15, R * 0.36, 0, '#f4f1e8');
    ell(R * 0.04, R * 0.42, R * 0.12, R * 0.12, 0, '#f4f1e8');
    x.beginPath(); x.moveTo(R * 0.14, R * 0.46); x.lineTo(R * 0.3, R * 0.38); x.lineTo(R * 0.13, R * 0.36); x.closePath(); x.fillStyle = '#d9a536'; x.fill(); x.stroke();
    x.lineWidth = R * 0.05; x.strokeStyle = '#d9a536'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * R * 0.07, -R * 0.38); x.lineTo(s * R * 0.2, -R * 0.52); x.stroke(); }
  } else {                      // Laurel: a gold wreath
    x.fillStyle = '#d9a536';
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + s * (0.42 + i * 0.27); x.save(); x.translate(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5 - R * 0.04); x.rotate(a + s * 0.6); x.beginPath(); x.ellipse(0, 0, R * 0.16, R * 0.065, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.restore(); }
    x.lineWidth = R * 0.05; x.strokeStyle = '#d9a536'; x.beginPath(); x.arc(0, -R * 0.04, R * 0.5, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35, false); x.stroke();
  }
  x.restore();
  shield(); x.lineWidth = R * 0.1; x.strokeStyle = GOLD; x.stroke(); x.lineWidth = R * 0.03; x.strokeStyle = LEAD; x.stroke();
  x.restore();
}
// the same, on a canvas whose y runs down
function badgeDown(x, h, cx, cy, R) { x.save(); x.translate(cx, cy); x.scale(1, -1); badge(x, h, 0, 0, R); x.restore(); }

// ------------------------------------------------------------------ glass
const roundelOf = (W) => {
  const n = W.lights, lw = (W.w - (n - 1) * 0.11) / n, H = apexOf(W.w, W.spring) - W.sill, top = W.spring - W.sill + lw * SQ3;
  return { v: top + (H - top) * 0.46, r: Math.min(W.w * 0.16, (H - top) * 0.4) };
};
// a window of n lights under a roundel: leaded quarries, a border round each light, and in each light what `deco`
// draws (light i, its width, its springing, the height above its top transom); painted in metres from the sill
function paintWin(x, cw, ch, W, seed, deco, ro) {
  const H = apexOf(W.w, W.spring) - W.sill, Hs = W.spring - W.sill, n = W.lights, lw = (W.w - (n - 1) * 0.11) / n, r = rng('hall:glass:' + seed);
  x.save(); x.fillStyle = LEAD; x.fillRect(0, 0, cw, ch); x.translate(0, ch); x.scale(cw / W.w, -ch / H);
  lancetOutline(x, W.w, Hs, 0.03); x.save(); x.clip();
  const qa = 0.12, qb = 0.19;
  for (let j = 0, v = -qb; v < H + qb; v += qb, j++) for (let u = (j % 2) * qa - qa; u < W.w + qa; u += qa * 2) {
    x.fillStyle = PALE[Math.floor(r() * PALE.length)]; x.beginPath(); x.moveTo(u, v - qb); x.lineTo(u + qa, v); x.lineTo(u, v + qb); x.lineTo(u - qa, v); x.closePath(); x.fill();
    x.lineWidth = 0.011; x.strokeStyle = LEAD; x.stroke();
  }
  const low = W.transoms?.length ? W.transoms[W.transoms.length - 1] - W.sill + 0.1 : Hs * 0.45;
  for (let i = 0; i < n; i++) {
    x.save(); x.translate(i * (lw + 0.11), 0);
    lancetOutline(x, lw, Hs, 0.075); x.lineWidth = 0.07; x.strokeStyle = (i + seed.length) % 2 ? RUBY : COBALT; x.stroke();
    x.lineWidth = 0.012; x.strokeStyle = LEAD; lancetOutline(x, lw, Hs, 0.04); x.stroke(); lancetOutline(x, lw, Hs, 0.11); x.stroke();
    deco(x, i, lw, Hs, low);
    x.restore();
  }
  emblem(x, 5, W.w / 2, ro.v, ro.r * 0.86);
  x.restore(); x.restore();
}
// the stone in a window's opening: the mullions, the transoms, an arch over each light, and the ring of the roundel.
// axis 'x': a wall along x, its middle at z = mid, u along x; axis 'z': a wall along z, its middle at x = mid, u = -z
function tracery(B, axis, mid, cu, W) {
  const n = W.lights, MW = 0.11, lw = (W.w - (n - 1) * MW) / n, d = 0.22, ro = roundelOf(W);
  const box = (u0, y0, u1, y1) => (axis === 'x' ? B.box(u0, y0, mid - d / 2, u1, y1, mid + d / 2, 'ashlar', nc) : B.box(mid - d / 2, y0, -u1, mid + d / 2, y1, -u0, 'ashlar', nc));
  for (let i = 1; i < n; i++) { const u = cu - W.w / 2 + i * (lw + MW) - MW; box(u, W.sill, u + MW, W.spring + lw * SQ3 * 0.5); }
  for (const y of W.transoms || []) box(cu - W.w / 2, y, cu + W.w / 2, y + 0.1);
  for (let i = 0; i < n; i++) extrude(B, 'ashlar', axis, mid - d / 2, d, band(new THREE.Shape(), cu - W.w / 2 + i * (lw + MW) + lw / 2, lw, 0, 0.06, W.spring - 0.001, W.spring), { cast: false });
  const g = new THREE.TorusGeometry(ro.r, 0.05, 6, 32); if (axis === 'z') g.rotateY(Math.PI / 2);
  g.translate(axis === 'x' ? cu : mid, W.sill + ro.v, axis === 'x' ? mid : -cu); lathe(B, 'ashlar', g);
  return ro;
}

// ------------------------------------------------------------------ painted things: tablets in an atlas, portraits
// a flat quad facing `face`, its texture coordinates in one cell of an atlas
function quadGeo(w, h, x, y, z, face, cell) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, cell.u0 + uv.getX(i) * cell.du, cell.v0 + uv.getY(i) * cell.dv);
  g.rotateY({ '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face]); g.translate(x, y, z);
  return g;
}
const atlasMesh = (geos, tex, o = {}) => still(new THREE.Mesh(mergeGeos(geos), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0 })));
const cellOf = (i, n) => ({ u0: i / n + 0.001, du: 1 / n - 0.002, v0: 0, dv: 1 }), FULL = { u0: 0, du: 1, v0: 0, dv: 1 };
// a chair, and the seat it brings with it (kit.js: anything made to be sat on gets a seat), named for its room
function chair(B, mat, x, y, z, yaw, room, id) {
  B.instance('chair', FURN.chair, mat, x, y, z, yaw);
  const s = B.autoSeats?.[B.autoSeats.length - 1];
  if (s && s.x === x && s.z === z) { s.room = room; s.id = id; return s; }
  return B.seat(x, y + 0.46, z, yaw, room, 'chair', id);
}
// the sitter for a mess portrait: the player or a College officer, in full dress
let _messMods = null;
import('../game/dressorder.js').then((DO) => import('../game/college.js').then((C) => import('../render/portraitstudio.js').then((PS) => { _messMods = { DO, C, PS }; }))).catch(() => { });
function messSitter(G, key) {
  const M = _messMods; if (!M) return null;
  try {
    if (key === 'you') {
      const me = M.PS.headOfState(G); if (!me) return null;   // the Commander-in-Chief: the player only while they hold that office
      let look = me.look;
      try { const dl = M.DO.staffLook('college', 1, !!me.look?.[6], 'full', { rank: 3, cap: false }); look = me.look.slice(); for (const i of [1, 2, 11, 19, 20, 22, 23, 24, 29, 32, 33, 35, 36, 37]) if (dl[i] !== undefined) look[i] = dl[i]; } catch (e) { /* keep their own dress */ }
      return { ...me, look };
    }
    const T = M.C.collegeStaff(key), name = T.full || [T.first, T.sur].filter(Boolean).join(' ');
    const look = M.DO.staffLook('college', T.seed, T.fem, 'full', { rank: T.rank === 'Brigadier' ? 3 : T.rank === 'Major' ? 2 : 1, cap: false });
    return { id: 'mess:' + key, name: T.rank + ' ' + name, look, tie: 0x2a2d33 };
  } catch (e) { return null; }
}
// an officer of the College in oils: a dark ground, the scarlet coat, gold at the collar and the shoulders
function paintPortrait(x, w, h, i) {
  const r = rng('college:portrait:' + i);
  const g = x.createRadialGradient(w * 0.5, h * 0.36, 8, w * 0.5, h * 0.45, h * 0.72); g.addColorStop(0, '#5e4c36'); g.addColorStop(1, '#17110b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const skin = ['#e2bc9a', '#c99a74', '#a8764e', '#7a5236', '#5c3c28'][Math.floor(r() * 5)], grey = r() < 0.55, hair = grey ? ['#9a9893', '#c9c5bd', '#7e7b76'][Math.floor(r() * 3)] : ['#2a1d14', '#4a3424', '#1a1410'][Math.floor(r() * 3)];
  x.fillStyle = TH.coat; x.beginPath(); x.moveTo(w * 0.06, h); x.quadraticCurveTo(w * 0.1, h * 0.63, w * 0.5, h * 0.59); x.quadraticCurveTo(w * 0.9, h * 0.63, w * 0.94, h); x.closePath(); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.moveTo(w * 0.62, h * 0.62); x.quadraticCurveTo(w * 0.9, h * 0.64, w * 0.94, h); x.lineTo(w * 0.6, h); x.closePath(); x.fill();
  x.fillStyle = '#1d2a4a'; x.fillRect(w * 0.41, h * 0.555, w * 0.18, h * 0.07);
  x.fillStyle = '#d4a53c'; x.fillRect(w * 0.41, h * 0.605, w * 0.18, h * 0.012);
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(w * (0.5 + s * 0.3), h * 0.665, w * 0.11, h * 0.032, s * 0.22, 0, Math.PI * 2); x.fill(); for (let k = 0; k < 5; k++) x.fillRect(w * (0.5 + s * 0.3) - w * 0.08 + k * w * 0.035, h * 0.69, 2, h * 0.04); }
  for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(w * 0.5, h * (0.69 + k * 0.08), 3.2, 0, Math.PI * 2); x.fill(); }
  if (r() < 0.6) { x.fillStyle = ['#c9a14a', '#8f1526', '#1d3a8f'][Math.floor(r() * 3)]; x.fillRect(w * 0.3, h * 0.75, w * 0.12, h * 0.018); x.fillRect(w * 0.3, h * 0.775, w * 0.12, h * 0.018); }
  x.fillStyle = skin; x.fillRect(w * 0.445, h * 0.48, w * 0.11, h * 0.09);
  x.beginPath(); x.ellipse(w * 0.5, h * 0.385, w * 0.125, h * 0.13, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(w * 0.555, h * 0.4, w * 0.065, h * 0.11, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = hair; x.beginPath(); x.ellipse(w * 0.5, h * 0.31, w * 0.132, h * 0.068, 0, Math.PI, 0); x.fill(); x.fillRect(w * 0.37, h * 0.3, w * 0.03, h * 0.07); x.fillRect(w * 0.6, h * 0.3, w * 0.03, h * 0.07);
  x.fillStyle = '#1a120c'; for (const s of [-1, 1]) { x.fillRect(w * (0.5 + s * 0.05) - 3, h * 0.375, 6, 2); x.fillRect(w * (0.5 + s * 0.05) - 5, h * 0.355, 10, 2); }
  x.fillStyle = 'rgba(90,40,30,0.6)'; x.fillRect(w * 0.47, h * 0.445, w * 0.06, 2);
  x.fillStyle = 'rgba(120,92,40,0.13)'; x.fillRect(0, 0, w, h);
}
// the arms of the College: a scarlet shield with the star of the Republic in a laurel, crossed swords behind, a scroll
// the College's arms in a gilt roundel, clear outside the ring (for the heads of the hall doors)
const ARMS_RND = {};
const armsRoundel = () => ARMS_RND[TH.acad] ||= new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w) => {
  x.save(); x.beginPath(); x.arc(w / 2, w / 2, 121, 0, Math.PI * 2); x.clip(); x.translate(0, -13); paintArms(x, 256, 320); x.restore();
  x.lineWidth = 10; x.strokeStyle = '#c9a14a'; x.beginPath(); x.arc(w / 2, w / 2, 116, 0, Math.PI * 2); x.stroke();
}), alphaTest: 0.5, roughness: 0.55, metalness: 0.15 });
function paintArms(x, w, h) {
  x.fillStyle = '#2a1b10'; x.fillRect(0, 0, w, h);
  x.save(); x.translate(w / 2, h * 0.44);
  for (const s of [-1, 1]) { x.save(); x.rotate(s * 0.62); x.fillStyle = '#d8dde2'; x.fillRect(-4, -h * 0.4, 8, h * 0.66); x.fillStyle = '#c9a14a'; x.fillRect(-18, h * 0.2, 36, 6); x.fillRect(-5, h * 0.22, 10, h * 0.1); x.restore(); }
  x.scale(1, -1); x.fillStyle = TH.field;
  const R = w * 0.32; x.beginPath(); x.moveTo(-R, R * 0.95); x.lineTo(R, R * 0.95); x.lineTo(R, 0.05 * R); x.quadraticCurveTo(R * 0.95, -R * 0.85, 0, -R * 1.2); x.quadraticCurveTo(-R * 0.95, -R * 0.85, -R, 0.05 * R); x.closePath(); x.fill();
  x.lineWidth = 7; x.strokeStyle = '#c9a14a'; x.stroke();
  crest(x, 1, 0, -R * 0.08, R * 0.72);
  x.restore();
  x.fillStyle = '#e8dcbc'; x.fillRect(w * 0.1, h * 0.84, w * 0.8, h * 0.1); x.fillStyle = '#2a1d0c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${Math.round(h * 0.05)}px Georgia, serif`; x.fillText(TH.INST, w / 2, h * 0.89, w * 0.76);
}
// a stone tablet with a house's name, its badge at either end
function houseTablet(x, w, h, hi) {
  x.fillStyle = '#cbbfa4'; x.fillRect(0, 0, w, h);
  const r = rng('housetab:' + hi); x.strokeStyle = 'rgba(140,130,115,0.35)'; x.lineWidth = 1.2; for (let i = 0; i < 8; i++) { x.beginPath(); let px = r() * w, py = r() * h; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 60; py += (r() - 0.3) * 20; x.lineTo(px, py); } x.stroke(); }
  x.strokeStyle = '#9c917c'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16);
  badgeDown(x, hi, h * 0.62, h / 2, h * 0.3); badgeDown(x, hi, w - h * 0.62, h / 2, h * 0.3);
  const t = (TH.houses[hi].n + ' House').toUpperCase(), room = w - h * 2.2;
  let fs = h * 0.4; x.font = `${Math.round(fs)}px Georgia, serif`; const tw = x.measureText(t).width; if (tw > room) fs *= room / tw;
  x.fillStyle = '#2a241c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${Math.round(fs)}px Georgia, serif`;
  x.fillText(t, w / 2, h * 0.53);
}

// ------------------------------------------------------------------ pieces
// stepped buttresses (as the chapel's): axis 'x' out of a wall at x = a toward sgn, centred at z = b; axis 'z' out of a
// wall at z = a, centred at x = b
function buttress(B, axis, a, b, sgn, w = 0.86) {
  const P = B.phys, d0 = 0.78, d1 = 0.72, d2 = 0.48, y1 = 4.9, y2 = EAV - 0.55, W = w + 0.08;
  const put = (dA, ya, yb, mk) => (axis === 'x' ? B.box(a, ya, b - w / 2, a + sgn * dA, yb, b + w / 2, mk, nc) : B.box(b - w / 2, ya, a, b + w / 2, yb, a + sgn * dA, mk, nc));
  put(d0, -0.3, 0.8, 'ashlar'); put(d1, 0.8, y1, 'brick'); put(d2, y1, y2, 'brick');
  const wedge = (dOut, dIn, y) => {
    const rise = (dOut - dIn) * 0.9, pts = [[dOut, y - 0.07], [dIn, y - 0.07], [dIn, y + rise], [dOut, y]];
    if (axis === 'x') wall(B, 'ashlar', 'x', b - W / 2, W, pts.map(([d, yy]) => [a + sgn * d, yy]));
    else wall(B, 'ashlar', 'z', b - W / 2, W, pts.map(([d, yy]) => [-(a + sgn * d), yy]));
  };
  wedge(d1 + 0.04, d2, y1); wedge(d2 + 0.04, 0, y2);
  if (axis === 'x') P.addBox(Math.min(a, a + sgn * d0), 0, b - w / 2, Math.max(a, a + sgn * d0), y2, b + w / 2, 'wall');
  else P.addBox(b - w / 2, 0, Math.min(a, a + sgn * d0), b + w / 2, y2, Math.max(a, a + sgn * d0), 'wall');
}
// a lantern on the ridge: a boarded base cut to the pitch of the roof (yB: the underside of the slates), six posts
// with louvres (or glass) between them, a copper cap, a ball and a vane
function lantern(B, x, z, y0, glazed, yB) {
  extrude(B, 'woodDark', 'z', x - 0.85, 1.7, shape([[-(z + 0.85), yB(z + 0.85)], [-z, yB(z)], [-(z - 0.85), yB(z - 0.85)], [-(z - 0.85), y0 + 0.45], [-(z + 0.85), y0 + 0.45]]));
  B.box(x - 0.93, y0 + 0.45, z - 0.93, x + 0.93, y0 + 0.56, z + 0.93, 'woodDark', nc);
  const R = 0.74, y1 = y0 + 0.56, y2 = y0 + 2.1;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, am = a + Math.PI / 6, mx = x + Math.cos(am) * R * 0.866, mz = z + Math.sin(am) * R * 0.866, L = R - 0.08;
    B.box(x + Math.cos(a) * R - 0.06, y1, z + Math.sin(a) * R - 0.06, x + Math.cos(a) * R + 0.06, y2, z + Math.sin(a) * R + 0.06, 'woodDark', nc);
    if (glazed) rbox(B, 'glass', 0.02, y2 - y1 - 0.12, L, 0, -am, mx, (y1 + y2) / 2, mz, false);
    else for (let y = y1 + 0.16; y < y2 - 0.08; y += 0.2) rbox(B, 'woodDark', 0.03, 0.19, L, 0.6, -am, mx, y, mz, false);
  }
  { const g = new THREE.CylinderGeometry(R + 0.16, R + 0.16, 0.14, 6, 1, false, Math.PI / 6); g.translate(x, y2 + 0.07, z); lathe(B, 'woodDark', g, false, true); }
  { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(Math.max(0.03, (R + 0.12) * Math.pow(Math.cos(t * Math.PI / 2), 1.25) + 0.06 * Math.sin(t * Math.PI * 2) * (1 - t)), t * 1.35)); }
    const g = new THREE.LatheGeometry(pts, 12); g.translate(x, y2 + 0.14, z); lathe(B, 'copper', g, true); }
  { const s = new THREE.SphereGeometry(0.13, 12, 8); s.translate(x, y2 + 1.55, z); lathe(B, 'gold', s);
    B.box(x - 0.025, y2 + 1.6, z - 0.025, x + 0.025, y2 + 2.5, z + 0.025, 'gold', ncn);
    B.box(x - 0.55, y2 + 2.2, z - 0.012, x + 0.45, y2 + 2.25, z + 0.012, 'gold', ncn); B.box(x + 0.3, y2 + 2.1, z - 0.01, x + 0.52, y2 + 2.36, z + 0.01, 'gold', ncn);
    for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) B.box(x + Math.min(0, dx) - 0.01, y2 + 1.98, z + Math.min(0, dz) - 0.01, x + Math.max(0, dx) + 0.01, y2 + 2.0, z + Math.max(0, dz) + 0.01, 'gold', ncn); }
}
// a lantern on its bracket either side of a door in a gable at x = xg, the gable looking `s` along x
function doorLanterns(B, xg, s, zc, y) {
  for (const sz of [-1, 1]) {
    const z = zc + sz * 1.66, x = xg + s * 0.36;
    B.box(Math.min(xg, x + s * 0.03), y + 0.62, z - 0.025, Math.max(xg, x + s * 0.03), y + 0.67, z + 0.025, 'iron', ncn);
    const cap = new THREE.ConeGeometry(0.15, 0.16, 6); cap.translate(x, y + 0.5, z); lathe(B, 'iron', cap);
    const gl = new THREE.CylinderGeometry(0.11, 0.08, 0.36, 6); gl.translate(x, y + 0.24, z); lathe(B, 'lampGlow', gl);
    const ft = new THREE.CylinderGeometry(0.06, 0.03, 0.08, 6); ft.translate(x, y + 0.02, z); lathe(B, 'iron', ft);
    B.light(x + s * 0.4, y + 0.2, z, 0xffd8a0, 4, 6, TH.room);
  }
}
// a corona of candles hung from a collar: two brass rings, the candles round the outer one
function corona(B, x, y, z, yTop, R, n, room) {
  for (const [r, dy, t] of [[R, 0, 0.035], [R * 0.78, -0.13, 0.022]]) { const g = new THREE.TorusGeometry(r, t, 6, 32); g.rotateX(Math.PI / 2); g.translate(x, y + dy, z); lathe(B, 'brass', g); }
  B.box(x - 0.015, y, z - 0.015, x + 0.015, yTop, z + 0.015, 'iron', ncn);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; rbox(B, 'iron', 0.012, 1.15, 0.012, 0, 0, x + Math.cos(a) * R * 0.48, y + 0.55, z + Math.sin(a) * R * 0.48, false); }
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n, cx = x + Math.cos(a) * R, cz = z + Math.sin(a) * R;
    const c = new THREE.CylinderGeometry(0.019, 0.019, 0.21, 6); c.translate(cx, y + 0.13, cz); lathe(B, 'white', c);
    const f = new THREE.SphereGeometry(0.017, 6, 5); f.scale(1, 1.8, 1); f.translate(cx, y + 0.27, cz); lathe(B, 'lampGlow', f);
  }
  B.light(x, y + 0.1, z, 0xffd6a0, 16, 13, room);
}

// ------------------------------------------------------------------ the shell of a hall
// walls, windows and their glass, buttresses, roof and trusses. H: the footprint and which gable has the door;
// o.win the windows of the long walls, o.great the far gable's window, o.upper the window over the door, o.deco the
// glass's devices
function hallShell(B, H, o) {
  const X0 = H.x0, X1 = H.x1, Z0 = H.z0, Z1 = H.z1, AZ = (Z0 + Z1) / 2, RID = EAV + (Z1 - Z0) / 2, P = B.phys;
  const BAY = (X1 - X0) / BAYS, W = o.win, GR = o.great, UP = o.upper, DOOR = { w: 1.9, spring: FY + 2.7 };
  const sD = H.door, DX = sD > 0 ? X1 : X0, FX = sD > 0 ? X0 : X1;   // the door's gable, and the far one
  const winX = (k) => X0 + (k + 0.5) * BAY, bayX = (k) => X0 + k * BAY;
  const yB = (z) => EAV + Math.min(z - Z0, Z1 - z), yT = (z) => yB(z) + 0.17, yL = (z) => yB(z) - 0.05;

  // ---------------- the long walls: brick outside, stone within, the wall heads cut to the roof's slope
  const holes = []; for (let k = 0; k < BAYS; k++) holes.push((p) => lancet(p, winX(k), W.w, W.sill, W.spring));
  const outO = [[X0 + T - IN, 0], [X1 - T + IN, 0], [X1 - T + IN, EAV], [X0 + T - IN, EAV]], outI = [[X0 + T, 0], [X1 - T, 0], [X1 - T, EAV], [X0 + T, EAV]];
  wall(B, 'brick', 'x', Z0, T - IN, outO, holes); wall(B, 'ashlarIn', 'x', Z0 + T - IN, IN, outI, holes, { cast: false });
  wall(B, 'brick', 'x', Z1 - T + IN, T - IN, outO, holes); wall(B, 'ashlarIn', 'x', Z1 - T, IN, outI, holes, { cast: false });
  wall(B, 'ashlarIn', 'z', X0 + T - IN, X1 - X0 - 2 * (T - IN), [[-Z0, EAV], [-(Z0 + T), EAV], [-(Z0 + T), EAV + T]], [], { cast: false });
  wall(B, 'ashlarIn', 'z', X0 + T - IN, X1 - X0 - 2 * (T - IN), [[-(Z1 - T), EAV], [-Z1, EAV], [-(Z1 - T), EAV + T]], [], { cast: false });
  P.addBox(X0, 0, Z0, X1, EAV, Z0 + T, 'wall'); P.addBox(X0, 0, Z1 - T, X1, EAV, Z1, 'wall');

  // ---------------- the gables: the far one with its great window, the door's with the door under a window
  const gable = [[-Z1, -0.3], [-Z0, -0.3], [-Z0, EAV], [-AZ, RID], [-Z1, EAV]];
  const za = Z0 + T - IN, zb = Z1 - T + IN, lining = [[-zb, -0.3], [-za, -0.3], [-za, yB(za)], [-AZ, RID], [-zb, yB(zb)]];
  const farHole = (p) => lancet(p, -AZ, GR.w, GR.sill, GR.spring);
  const doorHoles = [(p) => lancet(p, -AZ, DOOR.w, 0, DOOR.spring), (p) => lancet(p, -AZ, UP.w, UP.sill, UP.spring)];
  wall(B, 'brick', 'z', FX === X0 ? X0 : X1 - T + IN, T - IN, gable, [farHole]);
  wall(B, 'ashlarIn', 'z', FX === X0 ? X0 + T - IN : X1 - T, IN, lining, [farHole], { cast: false });
  P.addBox(Math.min(FX, FX + sD * T), 0, Z0, Math.max(FX, FX + sD * T), EAV, Z1, 'wall');
  wall(B, 'brick', 'z', DX === X0 ? X0 : X1 - T + IN, T - IN, gable, doorHoles);
  wall(B, 'ashlarIn', 'z', DX === X0 ? X0 + T - IN : X1 - T, IN, lining, doorHoles, { cast: false });
  const dx0 = Math.min(DX, DX - sD * T), dx1 = Math.max(DX, DX - sD * T);
  P.addBox(dx0, 0, Z0, dx1, EAV, AZ - DOOR.w / 2, 'wall'); P.addBox(dx0, 0, AZ + DOOR.w / 2, dx1, EAV, Z1, 'wall');
  B.box(dx0, -0.3, AZ - DOOR.w / 2, dx1, FY, AZ + DOOR.w / 2, 'ashlar', { tag: 'floor' });   // the threshold

  // ---------------- outside: the plinth, the sill string, the eaves course, the buttresses
  B.box(X0 - 0.09, -0.3, Z0 - 0.09, X1 + 0.09, 0.75, Z0 + 0.02, 'ashlar', nc); B.box(X0 - 0.09, -0.3, Z1 - 0.02, X1 + 0.09, 0.75, Z1 + 0.09, 'ashlar', nc);
  { const xa = FX === X0 ? X0 - 0.09 : X1 - 0.02, xb = FX === X0 ? X0 + 0.02 : X1 + 0.09; B.box(xa, -0.3, Z0 + 0.02, xb, 0.75, Z1 - 0.02, 'ashlar', nc); }
  { const xa = DX === X0 ? X0 - 0.09 : X1 - 0.02, xb = DX === X0 ? X0 + 0.02 : X1 + 0.09; B.box(xa, -0.3, Z0 + 0.02, xb, 0.75, AZ - DOOR.w / 2 - 0.22, 'ashlar', nc); B.box(xa, -0.3, AZ + DOOR.w / 2 + 0.22, xb, 0.75, Z1 - 0.02, 'ashlar', nc); }
  B.box(X0, W.sill - 0.14, Z0 - 0.07, X1, W.sill, Z0 + 0.01, 'ashlar', nc); B.box(X0, W.sill - 0.14, Z1 - 0.01, X1, W.sill, Z1 + 0.07, 'ashlar', nc);
  B.box(X0 - 0.1, EAV - 0.3, Z0 - 0.12, X1 + 0.1, EAV, Z0 + 0.01, 'ashlar', nc); B.box(X0 - 0.1, EAV - 0.3, Z1 - 0.01, X1 + 0.1, EAV, Z1 + 0.12, 'ashlar', nc);
  for (let k = 1; k < BAYS; k++) { buttress(B, 'z', Z0, bayX(k), -1); buttress(B, 'z', Z1, bayX(k), 1); }
  for (const [x, sx] of [[X0, -1], [X1, 1]]) for (const [z, sz] of [[Z0, -1], [Z1, 1]]) { buttress(B, 'z', z, x - sx * 0.43, sz); buttress(B, 'x', x, z - sz * 0.43, sx); }

  // ---------------- the windows of the long walls: stone round them, the reveals and sills, the tracery
  for (let k = 0; k < BAYS; k++) {
    const xc = winX(k);
    extrude(B, 'ashlar', 'x', Z0 - 0.05, 0.05, band(new THREE.Shape(), xc, W.w, 0, 0.13, W.sill, W.spring));
    extrude(B, 'ashlar', 'x', Z1, 0.05, band(new THREE.Shape(), xc, W.w, 0, 0.13, W.sill, W.spring));
    B.box(xc - W.w / 2 - 0.16, W.sill - 0.12, Z0 - 0.12, xc + W.w / 2 + 0.16, W.sill + 0.02, Z0 + T / 2, 'ashlar', nc);
    B.box(xc - W.w / 2 - 0.16, W.sill - 0.12, Z1 - T / 2, xc + W.w / 2 + 0.16, W.sill + 0.02, Z1 + 0.12, 'ashlar', nc);
    B.box(xc - W.w / 2 - 0.1, W.sill - 0.06, Z0 + T / 2, xc + W.w / 2 + 0.1, W.sill + 0.015, Z0 + T + 0.05, 'ashlarIn', ncn);
    B.box(xc - W.w / 2 - 0.1, W.sill - 0.06, Z1 - T - 0.05, xc + W.w / 2 + 0.1, W.sill + 0.015, Z1 - T / 2, 'ashlarIn', ncn);
    reveal(B, 'ashlar', 'x', Z0, T / 2, xc, W.w, W.sill, W.spring); reveal(B, 'ashlarIn', 'x', Z0 + T / 2, T / 2, xc, W.w, W.sill, W.spring);
    reveal(B, 'ashlarIn', 'x', Z1 - T, T / 2, xc, W.w, W.sill, W.spring); reveal(B, 'ashlar', 'x', Z1 - T / 2, T / 2, xc, W.w, W.sill, W.spring);
    tracery(B, 'x', Z0 + T / 2, xc, W); tracery(B, 'x', Z1 - T / 2, xc, W);
  }
  // the gables' windows (axis 'z', u = -z): the gable at xg looks s along x
  const gableWin = (xg, s, Wg) => {
    const xm = xg - s * T / 2;
    extrude(B, 'ashlar', 'z', s > 0 ? xg : xg - 0.05, 0.05, band(new THREE.Shape(), -AZ, Wg.w, 0, 0.16, Wg.sill, Wg.spring));
    B.box(Math.min(xg + s * 0.14, xm), Wg.sill - 0.14, AZ - Wg.w / 2 - 0.22, Math.max(xg + s * 0.14, xm), Wg.sill + 0.02, AZ + Wg.w / 2 + 0.22, 'ashlar', nc);
    B.box(Math.min(xm, xg - s * (T + 0.05)), Wg.sill - 0.06, AZ - Wg.w / 2 - 0.12, Math.max(xm, xg - s * (T + 0.05)), Wg.sill + 0.015, AZ + Wg.w / 2 + 0.12, 'ashlarIn', ncn);
    reveal(B, 'ashlar', 'z', Math.min(xg, xm), T / 2, -AZ, Wg.w, Wg.sill, Wg.spring); reveal(B, 'ashlarIn', 'z', Math.min(xm, xg - s * T), T / 2, -AZ, Wg.w, Wg.sill, Wg.spring);
    return tracery(B, 'z', xm, -AZ, Wg);
  };
  const roGreat = gableWin(FX, -sD, GR), roUp = gableWin(DX, sD, UP);
  // the door: a moulded surround, a hood over the arch, its reveals; the leaves stand open within
  extrude(B, 'ashlar', 'z', sD > 0 ? DX : DX - 0.1, 0.1, band(new THREE.Shape(), -AZ, DOOR.w, 0, 0.22, 0, DOOR.spring));
  extrude(B, 'ashlar', 'z', sD > 0 ? DX + 0.1 : DX - 0.17, 0.07, band(new THREE.Shape(), -AZ, DOOR.w, 0.22, 0.34, DOOR.spring - 0.001, DOOR.spring));
  reveal(B, 'ashlar', 'z', dx0, T, -AZ, DOOR.w, FY, DOOR.spring);
  // the head of the doorway, over a stone transom: a timber tympanum carrying the College's arms on either face
  { const a = DOOR.w / 2, sp = DOOR.spring, cu = -AZ, xm = (dx0 + dx1) / 2, head = new THREE.Shape();
    head.moveTo(cu - a, sp); head.lineTo(cu + a, sp); head.absarc(cu - a, sp, DOOR.w, 0, Math.PI / 3, false); head.absarc(cu + a, sp, DOOR.w, Math.PI * 2 / 3, Math.PI, false);
    extrude(B, 'woodDark', 'z', xm - 0.05, 0.1, head, { cast: false });
    B.box(dx0, sp - 0.08, AZ - a, dx1, sp + 0.08, AZ + a, 'ashlar', nc);
    for (const f of [-1, 1]) B.extra.push(still(new THREE.Mesh(quadGeo(0.72, 0.72, xm + f * 0.056, sp + 0.66, AZ, f > 0 ? '+x' : '-x', FULL), armsRoundel()))); }
  { const xi = DX - sD * T;
    for (const sz of [-1, 1]) { const z = AZ + sz * DOOR.w / 2; B.box(xi - sD * 0.92, FY, Math.min(z, z + sz * 0.08), xi, DOOR.spring, Math.max(z, z + sz * 0.08), 'woodDark');
      for (const y of [FY + 0.5, DOOR.spring - 0.5]) B.box(xi - sD * 0.85, y, Math.min(z, z + sz * 0.1), xi - sD * 0.1, y + 0.07, Math.max(z, z + sz * 0.1), 'iron', ncn); } }
  B.stairs('x', DX + sD * 1.6, DX, AZ - 1.35, AZ + 1.35, 0, FY, 'ashlar', 3);
  doorLanterns(B, DX, sD, AZ, 3.3);

  // ---------------- the glass
  const WH = apexOf(W.w, W.spring) - W.sill, CW = 192, CH = Math.round(CW * WH / W.w), roW = roundelOf(W);
  const atlas = canvasTex(CW * BAYS, CH, (x) => { for (let k = 0; k < BAYS; k++) { x.save(); x.translate(k * CW, 0); paintWin(x, CW, CH, W, o.theme + k, (xx, i, lw, Hs, low) => o.deco(xx, 'side', k, i, lw, Hs, low), roW); x.restore(); } });
  const LM = glassMats(atlas), gIn = [], gOut = [];
  for (let k = 0; k < BAYS; k++) {
    const cell = cellOf(k, BAYS), xc = winX(k);
    gIn.push(placeGlass(glassGeo(xc, W.w, W.sill, W.spring, cell), 'x', Z0 + T / 2 + 0.012, 1)); gOut.push(placeGlass(glassGeo(-xc, W.w, W.sill, W.spring, cell), 'x', Z0 + T / 2 - 0.012, -1));
    gIn.push(placeGlass(glassGeo(-xc, W.w, W.sill, W.spring, cell), 'x', Z1 - T / 2 - 0.012, -1)); gOut.push(placeGlass(glassGeo(xc, W.w, W.sill, W.spring, cell), 'x', Z1 - T / 2 + 0.012, 1));
  }
  const glass = (geos, mat) => { const g = mergeGeos(geos); if (g) B.extra.push(still(new THREE.Mesh(g, mat))); };
  glass(gIn, LM.inner); glass(gOut, LM.outer);
    for (const [Wg, xg, s, ro, which] of [[GR, FX, -sD, roGreat, 'great'], [UP, DX, sD, roUp, 'upper']]) {
    const GH = apexOf(Wg.w, Wg.spring) - Wg.sill, tex = canvasTex(Math.round(128 * Wg.w), Math.round(128 * GH), (x, w, h) => paintWin(x, w, h, Wg, o.theme + which, (xx, i, lw, Hs, low) => o.deco(xx, which, 0, i, lw, Hs, low), ro));
    const M = glassMats(tex), xm = xg - s * T / 2;
    glass([placeGlass(glassGeo(-s > 0 ? -AZ : AZ, Wg.w, Wg.sill, Wg.spring, FULL), 'z', xm - s * 0.012, -s)], M.inner);
    glass([placeGlass(glassGeo(s > 0 ? -AZ : AZ, Wg.w, Wg.sill, Wg.spring, FULL), 'z', xm + s * 0.012, s)], M.outer);
  }

  // ---------------- the roof: slates between the gables' copings, boarded within, a ball on each apex
  const RX0 = X0 - 0.05, RX1 = X1 + 0.05;
  for (const s of [-1, 1]) {
    const ze = s < 0 ? Z0 - 0.42 : Z1 + 0.42, zi = s < 0 ? Z0 + T : Z1 - T;
    extrude(B, 'roofSlate', 'z', RX0, RX1 - RX0, shape([[-ze, yT(ze)], [-AZ, yT(AZ)], [-AZ, yB(AZ)], [-ze, yB(ze)]]), { slope: true });
    extrude(B, 'wood', 'z', X0 + T, X1 - X0 - 2 * T, shape([[-zi, yL(zi)], [-AZ, yL(AZ)], [-AZ, yL(AZ) + 0.04], [-zi, yL(zi) + 0.04]]), { cast: false, slope: true });
  }
  B.box(RX0, RID + 0.1, AZ - 0.12, RX1, RID + 0.32, AZ + 0.12, 'roofSlate', nc);
  for (const x of [X0 - 0.12, X1 - T - 0.08]) {
    const ca = Z0 - 0.16, cb = Z1 + 0.16, d = T + 0.2;
    extrude(B, 'ashlar', 'z', x, d, shape([[-cb, yT(cb) + 0.3], [-AZ, yT(AZ) + 0.3], [-ca, yT(ca) + 0.3], [-ca, yT(ca) - 0.25], [-AZ, yT(AZ) - 0.25], [-cb, yT(cb) - 0.25]]));
    for (const z of [ca, cb - 0.8]) B.box(x, EAV - 0.45, z, x + d, yT(ca) + 0.3, z + 0.8, 'ashlar', nc);
    B.box(x + d / 2 - 0.17, yT(AZ) + 0.25, AZ - 0.17, x + d / 2 + 0.17, yT(AZ) + 0.72, AZ + 0.17, 'ashlar', nc);
    const ball = new THREE.SphereGeometry(0.22, 12, 8); ball.translate(x + d / 2, yT(AZ) + 0.94, AZ); lathe(B, 'ashlar', ball);
  }

  // ---------------- the timber roof within: an arch-braced collar truss at each bay, purlins, a ridge piece
  const uN = -(Z1 - T), uS = -(Z0 + T), uA = -AZ, yFoot = EAV - 2.3, yCol = RID - 2.5, uC = uA - (yL(AZ) - yCol);
  const truss = () => {
    const off = 0.44, R = uS - 0.22 - uA + off, th = Math.acos(off / R), s = new THREE.Shape();
    s.moveTo(uN, yFoot); s.lineTo(uN, yL(-uN)); s.lineTo(uC, yCol); s.lineTo(2 * uA - uC, yCol); s.lineTo(uS, yL(-uS)); s.lineTo(uS, yFoot); s.lineTo(uS - 0.22, yFoot);
    s.absarc(uA - off, yFoot, R, 0, th, false); s.absarc(uA + off, yFoot, R, Math.PI - th, Math.PI, false);
    s.lineTo(uN, yFoot);
    return s;
  };
  for (let k = 1; k < BAYS; k++) {
    const x = bayX(k);
    extrude(B, 'woodDark', 'z', x - 0.1, 0.2, truss(), { cast: false });
    B.box(x - 0.12, yCol - 0.26, -(2 * uA - uC + 0.1), x + 0.12, yCol, -(uC - 0.1), 'woodDark', ncn);
    for (const z of [Z0 + T, Z1 - T - 0.32]) B.box(x - 0.17, yFoot - 0.42, z, x + 0.17, yFoot, z + 0.32, 'ashlarIn', ncn);
  }
  for (const s of [-1, 1]) for (const f of [0.36, 0.7]) {
    const zi = s < 0 ? Z0 + T : Z1 - T, z = zi + (AZ - zi) * f;
    rbox(B, 'woodDark', 0.2, 0.22, X1 - X0 - 2 * T, s < 0 ? -Math.PI / 4 : Math.PI / 4, Math.PI / 2, (X0 + X1) / 2, yL(z) - 0.071, z - s * 0.071, false);
  }
  B.box(X0 + T, yL(AZ) - 0.3, AZ - 0.11, X1 - T, yL(AZ) + 0.01, AZ + 0.11, 'woodDark', ncn);

  return { X0, X1, Z0, Z1, AZ, RID, DX, FX, sD, DOOR, BAY, winX, bayX, yCol, yL, yB, xi0: X0 + T, xi1: X1 - T, zi0: Z0 + T, zi1: Z1 - T, doorTop: bandApex(DOOR.w, 0.34, DOOR.spring) };
}

// ------------------------------------------------------------------ the Cadets' Mess
function buildMess(B, out, { lamp }, MESS0 = MESS) {
  const P = B.phys;
  const S = hallShell(B, MESS0, {
    win: { w: 1.9, sill: FY + 2.7, spring: FY + 5.5, lights: 2, transoms: [FY + 4.1] },
    great: { w: 3.6, sill: FY + 4.4, spring: FY + 7.1, lights: 3, transoms: [FY + 5.9] },
    upper: { w: 2.4, sill: FY + 6.2, spring: FY + 8.0, lights: 2, transoms: [] },
    theme: 'mess',
    // the houses' badges down the sides; in the great window Orange and Lion, the College's star in its laurel, Eagle and Laurel
    deco: (x, which, k, i, lw, Hs, low) => {
      const top = Hs + lw * SQ3, cy = low + (top - low) * 0.42;
      if (which === 'side') badge(x, k * 2 + i, lw / 2, cy, lw * 0.3);
      else if (which === 'great') { if (i === 1) { crest(x, 1, lw / 2, cy, lw * 0.36); emblem(x, 5, lw / 2, low * 0.55, lw * 0.26); } else { const h0 = i === 0 ? 0 : 2; badge(x, h0, lw / 2, cy, lw * 0.3); badge(x, h0 + 1, lw / 2, low * 0.55, lw * 0.3); } }
      else crest(x, i ? 2 : 1, lw / 2, Hs * 0.55, lw * 0.34);
    },
  });
  const { X1, AZ, RID, xi0, xi1, zi0, zi1 } = S;
  const SCR = xi1 - 2.9, DAIS = xi0 + 3.7, PH = FY + 2.5;

  // ---------------- the floors: oak boards in the hall, flags in the screens passage, the dais at the far end
  B.box(xi0, FY - 0.3, zi0, SCR, FY, zi1, 'woodFloor', { tag: 'floor' });
  B.box(SCR, FY - 0.3, zi0, xi1, FY, zi1, 'checker', { tag: 'floor' });
  B.box(xi0, FY, zi0, DAIS, FY + 0.3, zi1, 'woodFloor', { tag: 'floor' });
  B.box(DAIS, FY, zi0 + 0.7, DAIS + 0.36, FY + 0.15, zi1 - 0.7, 'woodFloor', { tag: 'floor' });
  B.box(xi0 + 0.3, FY + 0.3, AZ - 4.4, DAIS - 0.25, FY + 0.305, AZ + 4.4, 'carpetRed', ncn);

  // ---------------- oak panelling: round the hall to the sills, higher behind the high table
  for (const [za, zb] of [[zi0, zi0 + 0.06], [zi1 - 0.06, zi1]]) {
    B.box(xi0, FY, za, SCR, PH, zb, 'woodPanel', ncn);
    B.box(xi0, PH - 0.12, Math.min(za, zb) - 0.03, SCR, PH, Math.max(za, zb) + 0.03, 'woodDark', ncn);
    B.box(xi0, FY, Math.min(za, zb) - 0.02, SCR, FY + 0.16, Math.max(za, zb) + 0.02, 'woodDark', ncn);
  }
  B.box(xi0, FY + 0.3, zi0, xi0 + 0.06, FY + 3.6, zi1, 'woodPanel', ncn);
  B.box(xi0, FY + 3.48, zi0, xi0 + 0.12, FY + 3.62, zi1, 'woodDark', ncn);

  // ---------------- the screen: oak across the hall, a cornice and cresting along its head, two openings into the
  // passage in line with the outer aisles
  const OP = [AZ - 2.88, AZ + 2.88], OW = 1.5, SH = FY + 2.6;
  const zs = [zi0, OP[0] - OW / 2, OP[0] + OW / 2, OP[1] - OW / 2, OP[1] + OW / 2, zi1];
  for (let i = 0; i < zs.length; i += 2) B.box(SCR, FY, zs[i], SCR + 0.2, SH, zs[i + 1], 'woodPanel');
  for (const zc of OP) { B.box(SCR, FY + 2.2, zc - OW / 2, SCR + 0.2, SH, zc + OW / 2, 'woodPanel', nc); for (const sz of [-1, 1]) B.box(SCR - 0.03, FY, zc + sz * OW / 2 - 0.06, SCR + 0.23, FY + 2.2, zc + sz * OW / 2 + 0.06, 'woodDark', nc); }
  B.box(SCR - 0.08, SH, zi0, SCR + 0.28, SH + 0.12, zi1, 'woodDark', nc);
  for (let z = zi0 + 0.35; z < zi1 - 0.2; z += 0.7) B.box(SCR + 0.03, SH + 0.12, z - 0.07, SCR + 0.17, SH + 0.36, z + 0.07, 'woodDark', ncn);

  // ---------------- the screens passage: the servery and the kitchen door at its north end, the buttery to the south
  const PX0 = SCR + 0.2;
  B.box(PX0 + 0.12, FY, zi1 - 1.6, xi1 - 0.12, FY + 0.95, zi1 - 1.15, 'woodDark');
  B.spot({ kind: 'acadroll', acad: TH.acad, sheet: 'meal', key: TH.room + ':meal', x: (PX0 + xi1) / 2, y: FY + 1.0, z: zi1 - 1.9, r: 1.7, room: TH.room + ':mess', label: 'Take the meal at the servery' });
  B.box(PX0 + 0.06, FY + 0.95, zi1 - 1.66, xi1 - 0.06, FY + 1.0, zi1 - 1.09, 'walnut', nc);
  B.box(PX0 + 0.1, FY + 1.0, zi1 - 1.66, xi1 - 0.1, FY + 1.03, zi1 - 1.6, 'brass', ncn);
  for (const [dx, r, h, mk] of [[0.55, 0.2, 0.22, 'silver'], [1.45, 0.2, 0.22, 'silver'], [2.15, 0.13, 0.2, 'white']]) {
    const x = PX0 + dx, z = zi1 - 1.37;
    if (mk === 'silver') { const g = new THREE.LatheGeometry([[0, 0], [r * 0.7, 0], [r, 0.05], [r, h * 0.7], [r * 0.9, h], [0.03, h + 0.04], [0.03, h + 0.08], [0, h + 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 14); g.translate(x, FY + 1.0, z); lathe(B, 'silver', g); }
    else for (let k = 0; k < 12; k++) { const g = new THREE.CylinderGeometry(r, r * 0.85, 0.016, 14); g.translate(x, FY + 1.01 + k * 0.017, z); lathe(B, 'white', g); }
  }
  for (const [zw, label] of [[zi1, 'THE KITCHENS'], [zi0, 'THE BUTTERY']]) {
    const sz = zw > AZ ? -1 : 1, x0 = PX0 + 0.75, x1 = PX0 + 1.85;
    B.box(x0, FY, Math.min(zw, zw + sz * 0.05), x1, FY + 2.3, Math.max(zw, zw + sz * 0.05), 'woodDark', ncn);
    B.box(x0 - 0.1, FY + 2.3, Math.min(zw, zw + sz * 0.07), x1 + 0.1, FY + 2.42, Math.max(zw, zw + sz * 0.07), 'ashlarIn', ncn);
    B.box(x1 - 0.18, FY + 1.0, Math.min(zw, zw + sz * 0.09), x1 - 0.12, FY + 1.1, Math.max(zw, zw + sz * 0.09), 'brass', ncn);
    B.extra.push(still(new THREE.Mesh(quadGeo(0.8, 0.18, (x0 + x1) / 2, FY + 1.75, zw + sz * 0.062, sz > 0 ? '+z' : '-z', FULL), new THREE.MeshStandardMaterial({ map: tabletTex([label], 'wood', 512, 112), roughness: 0.6 }))));
  }
  const steward = { x: PX0 + 1.3, y: FY, z: zi1 - 0.55, yaw: Math.PI };

  // ---------------- the high table on the dais, its chairs looking down the hall
  const hy = FY + 0.3, HX = xi0 + 1.95, HZ0 = AZ - 3.8, HZ1 = AZ + 3.8;
  B.box(HX - 0.46, hy + 0.71, HZ0, HX + 0.46, hy + 0.76, HZ1, 'walnut', nc);
  B.box(HX - 0.4, hy + 0.6, HZ0 + 0.05, HX + 0.4, hy + 0.71, HZ1 - 0.05, 'woodDark', nc);
  for (const z of [HZ0 + 0.15, AZ - 1.3, AZ + 1.3, HZ1 - 0.15]) for (const dx of [-0.32, 0.32]) B.box(HX + dx - 0.05, hy, z - 0.05, HX + dx + 0.05, hy + 0.6, z + 0.05, 'woodDark', nc);
  B.box(HX - 0.48, hy + 0.76, HZ0 - 0.02, HX + 0.48, hy + 0.765, HZ1 + 0.02, 'white', ncn);
  B.box(HX + 0.46, hy + 0.42, HZ0 - 0.02, HX + 0.485, hy + 0.765, HZ1 + 0.02, 'white', ncn);
  P.addBox(HX - 0.46, hy, HZ0, HX + 0.46, hy + 0.9, HZ1, 'desk');
  const high = [];
  for (let i = 0; i < 8; i++) {
    const z = HZ0 + 0.5 + i * (HZ1 - HZ0 - 1.0) / 7, x = HX - 0.78;
    high.push(chair(B, 'leather', x, hy, z, Math.PI / 2, TH.room + ':mess', 'mess:high:' + i));
    setPlace(B, HX - 0.46, hy + 0.765, z, 1, true);
  }
  for (const dz of [-2.6, 0, 2.6]) candelabrum(B, HX + 0.05, hy + 0.765, AZ + dz);

  // ---------------- the house tables: Orange, Lion, Eagle and Laurel, south to north, a bench either side
  const TZ = [AZ - 4.31, AZ - 1.43, AZ + 1.43, AZ + 4.31], TX0 = DAIS + 2.6, TX1 = SCR - 1.6, N = 20, PITCH = (TX1 - TX0 - 1.4) / (N - 1), top = FY + 0.76;
  const tables = [];
  for (let h = 0; h < 4; h++) {
    const tz = TZ[h];
    B.box(TX0, top - 0.05, tz - 0.43, TX1, top, tz + 0.43, 'walnut', nc);
    B.box(TX0 + 0.05, top - 0.14, tz - 0.38, TX1 - 0.05, top - 0.05, tz + 0.38, 'woodDark', nc);
    for (let k = 0; k <= 6; k++) { const x = TX0 + 0.35 + k * (TX1 - TX0 - 0.7) / 6; B.box(x - 0.06, FY, tz - 0.3, x + 0.06, top - 0.14, tz + 0.3, 'woodDark', nc); B.box(x - 0.09, FY, tz - 0.38, x + 0.09, FY + 0.06, tz + 0.38, 'woodDark', nc); }
    B.box(TX0 + 0.35, FY + 0.2, tz - 0.04, TX1 - 0.35, FY + 0.28, tz + 0.04, 'woodDark', nc);
    P.addBox(TX0, FY, tz - 0.43, TX1, top, tz + 0.43, 'desk');
    const list = [], side = { '-1': [], '1': [] };
    for (const sz of [-1, 1]) {
      const bz = tz + sz * 0.72;
      B.box(TX0 + 0.1, FY + 0.41, bz - 0.18, TX1 - 0.1, FY + 0.46, bz + 0.18, 'walnut', nc);
      for (let k = 0; k <= 6; k++) { const x = TX0 + 0.4 + k * (TX1 - TX0 - 0.8) / 6; B.box(x - 0.05, FY, bz - 0.14, x + 0.05, FY + 0.41, bz + 0.14, 'woodDark', nc); }
      B.box(TX0 + 0.4, FY + 0.12, bz - 0.03, TX1 - 0.4, FY + 0.18, bz + 0.03, 'woodDark', nc);
      P.addBox(TX0 + 0.1, FY, bz - 0.18, TX1 - 0.1, FY + 0.9, bz + 0.18, 'bench');
      for (let j = 0; j < N; j++) {
        const x = TX0 + 0.7 + j * PITCH;
        side[sz].push(B.seat(x, FY + 0.46, bz, sz < 0 ? 0 : Math.PI, TH.room + ':mess', 'bench', `mess:${TH.houses[h].n}:${sz}:${j}`));
        setPlace(B, x, top, tz + sz * 0.22, sz, false);
      }
    }
    // filled from the high table's end, a place either side by turns
    for (let j = 0; j < N; j++) list.push(side['-1'][j], side['1'][j]);
    tables.push(list);
    // down the middle: a jug of water, the bread, salt
    for (let x = TX0 + 1.2; x < TX1 - 1.0; x += 2.55) {
      { const g = new THREE.LatheGeometry([[0, 0], [0.06, 0], [0.07, 0.03], [0.065, 0.14], [0.045, 0.2], [0.05, 0.23], [0, 0.23]].map(([a, b]) => new THREE.Vector2(a, b)), 12); g.translate(x, top, tz); lathe(B, 'silver', g); }
      B.box(x + 0.7, top, tz - 0.12, x + 1.0, top + 0.06, tz + 0.12, 'wood', ncn);
      for (const dz of [-0.06, 0.05]) { const l = new THREE.SphereGeometry(0.07, 8, 6); l.scale(1.6, 0.7, 0.9); l.translate(x + 0.85, top + 0.09, tz + dz); lathe(B, 'burlap', l); }
      for (const dz of [-0.05, 0.05]) { const c = new THREE.CylinderGeometry(0.016, 0.02, 0.06, 8); c.translate(x - 0.6, top + 0.03, tz + dz); lathe(B, 'silver', c); }
    }
  }
  // the houses' shields on the screen at the end of each table
  { const tex = canvasTex(4 * 192, 224, (x) => { for (let h = 0; h < 4; h++) { x.fillStyle = '#2a1b10'; x.fillRect(h * 192, 0, 192, 224); badgeDown(x, h, h * 192 + 96, 104, 70); x.fillStyle = '#d9b154'; x.textAlign = 'center'; x.font = '22px Georgia, serif'; x.fillText(HOUSES[h].n.toUpperCase(), h * 192 + 96, 206); } });
    const geos = TZ.map((tz, h) => quadGeo(0.62, 0.72, SCR - 0.052, FY + 1.85, tz, '-x', cellOf(h, 4)));
    B.extra.push(atlasMesh(geos, tex, { rough: 0.5 }));
    for (const tz of TZ) B.box(SCR - 0.04, FY + 1.45, tz - 0.36, SCR, FY + 2.25, tz + 0.36, 'giltSoft', nc); }

  // ---------------- behind the high table: the College's arms, past commandants either side, in gilt frames
  { const n = 4, tex = canvasTex(256 * (n + 1), 320, (x) => { for (let i = 0; i < n; i++) { x.save(); x.translate(i * 256, 0); paintPortrait(x, 256, 320, i); x.restore(); } x.save(); x.translate(n * 256, 0); paintArms(x, 256, 320); x.restore(); });
    const at = [AZ - 4.3, AZ - 2.1, AZ + 2.1, AZ + 4.3];
    B.extra.push(atlasMesh([quadGeo(1.15, 1.44, xi0 + 0.1, FY + 2.32, AZ, '+x', cellOf(n, n + 1))], tex, { rough: 0.5 }));
    // the portraits are photographs from the studio (render/portraitstudio.js): the Commander-in-Chief beside the arms, the Commandant on
    // the other side, the senior officers outside them, every one in the College's full dress (the scarlet tunic)
    const SIT = ['orders', 'you', 'cmdt', 'supply'];
    at.forEach((z, i) => {
      const m = new THREE.Mesh(quadGeo(0.84, 1.05, xi0 + 0.1, FY + 2.42, z, '+x', cellOf(i, n + 1)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
      m.userData.back = 'academy';
      if (!TH.navy) m.userData.sitter = (G) => messSitter(G, SIT[i]);
      B.extra.push(m);
    });
    for (const z of at) B.box(xi0 + 0.06, FY + 1.83, z - 0.5, xi0 + 0.09, FY + 3.01, z + 0.5, 'giltSoft', nc);
    B.box(xi0 + 0.06, FY + 1.52, AZ - 0.66, xi0 + 0.09, FY + 3.12, AZ + 0.66, 'woodDark', nc); }

  // ---------------- light: four coronas from the collars over the middle of the hall
  for (let k = 1; k < BAYS; k++) corona(B, S.bayX(k), FY + 4.4, AZ, S.yCol - 0.26, 0.95, 16, TH.room + ':mess');
  B.light(xi0 + 1.6, FY + 3.2, AZ, 0xffe0b8, 8, 9, TH.room + ':mess');
  B.light(xi1 - 1.4, FY + 2.6, AZ, 0xffe0b8, 6, 7, TH.room + ':mess');
  lantern(B, (S.X0 + S.X1) / 2, AZ, RID + 0.12, false, S.yB);

  // ---------------- outside: the name over the door, the daily orders beside the steps, the walk to the square
  B.extra.push(still(new THREE.Mesh(quadGeo(2.7, 0.62, X1 + 0.012, S.doorTop + 0.72, AZ, '+x', FULL), new THREE.MeshStandardMaterial({ map: tabletTex([TH.mess, 'of ' + TH.inst], 'stone', 768, 176), roughness: 0.9 }))));
  B.box(X1 + 1.6, -0.3, AZ - 1.0, 584.0, 0.03, AZ + 1.0, 'gravel', { tag: 'walk', cast: false });
  B.box(580.0, -0.3, AZ - 1.0, 582.0, 0.03, -77.9, 'gravel', { tag: 'walk', cast: false });
  if (lamp) lamp(578.0, AZ + 2.6);
  const board = ordersBoard(B, X1 + 2.25, AZ - 2.6);
  B.spot({ kind: 'acadroll', acad: TH.acad, sheet: 'orders', key: TH.room + ':orders', x: X1 + 2.25, y: 1.1, z: AZ - 2.0, r: 1.6, room: TH.room, label: 'Read the daily orders and the bill of fare' });

  B.room(TH.room + ':mess', TH.messName, TH.Inst, xi0, zi0, xi1, zi1, 0, RID, { indoor: true, reverb: 0.72, surface: 'wood', pri: 2 });
  const order = [3, 4, 2, 5, 1, 6, 0, 7];
  out[TH.out[0]] = { tables, high: order.map((i) => high[i]), steward, door: { x: X1 + 2.2, z: AZ }, board, room: TH.room + ':mess', fy: FY };
  return out[TH.out[0]];
}
// a place laid at a table: a plate, a knife and fork either side of it, a cup to the right. `sz`: the side of the
// table the place is on (-1 the south, looking north); `along`: the place looks along x (at the high table)
function setPlace(B, x, top, z, sz, along) {
  const plate = new THREE.CylinderGeometry(0.12, 0.1, 0.018, 18), cup = new THREE.CylinderGeometry(0.042, 0.036, 0.09, 10);
  if (along) {   // x: the table's near edge; the place looks along +x, its right hand to +z
    plate.translate(x + 0.22, top + 0.009, z); lathe(B, 'white', plate);
    cup.translate(x + 0.36, top + 0.045, z + 0.17); lathe(B, 'white', cup);
    for (const dz of [-0.17, 0.17]) B.box(x + 0.12, top, z + dz - 0.01, x + 0.32, top + 0.006, z + dz + 0.01, 'silver', ncn);
    return;
  }
  const right = sz < 0 ? -1 : 1;
  plate.translate(x, top + 0.009, z); lathe(B, 'white', plate);
  cup.translate(x + right * 0.17, top + 0.045, z - sz * 0.13); lathe(B, 'white', cup);
  // the meal served: a fried egg, two rashers' worth of sausage, a slice of toast, and the tea in the cup
  { const e = new THREE.CylinderGeometry(0.05, 0.052, 0.006, 14); e.scale(1.15, 1, 0.9); e.translate(x - 0.03, top + 0.021, z); lathe(B, 'white', e);
    const y = new THREE.SphereGeometry(0.02, 10, 6); y.scale(1, 0.5, 1); y.translate(x - 0.03, top + 0.026, z); lathe(B, 'giltSoft', y);
    for (const dz of [-0.035, 0.0]) { const sg = new THREE.CapsuleGeometry(0.013, 0.07, 3, 8); sg.rotateZ(Math.PI / 2); sg.translate(x + 0.05, top + 0.031, z + dz + sz * 0.03); lathe(B, 'walnut', sg); }
    B.box(x - 0.01, top + 0.018, z - sz * 0.07 - 0.035, x + 0.08, top + 0.03, z - sz * 0.07 + 0.035, 'burlap', ncn); }
  for (const dx of [-0.165, 0.165]) B.box(x + dx - 0.01, top, z - 0.1, x + dx + 0.01, top + 0.006, z + 0.1, 'silver', ncn);
}
// a silver candelabrum of three lights
function candelabrum(B, x, top, z) {
  const g = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.09, 0.02], [0.03, 0.06], [0.022, 0.32], [0.04, 0.34], [0, 0.35]].map(([a, b]) => new THREE.Vector2(a, b)), 12); g.translate(x, top, z); lathe(B, 'silver', g);
  B.box(x - 0.012, top + 0.33, z - 0.17, x + 0.012, top + 0.35, z + 0.17, 'silver', ncn);
  for (const dz of [-0.17, 0, 0.17]) {
    const c = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6); c.translate(x, top + 0.45 + (dz ? 0 : 0.05), z + dz); lathe(B, 'white', c);
    const f = new THREE.SphereGeometry(0.016, 6, 5); f.scale(1, 1.8, 1); f.translate(x, top + 0.58 + (dz ? 0 : 0.05), z + dz); lathe(B, 'lampGlow', f);
  }
}
// the daily orders on a board on two posts, painted afresh each day by the academy service (paint(o): o.title,
// o.date, o.duty (the orderly officer), o.rows [time, what, dress], o.fare [meal, dishes])
function ordersBoard(B, x, z) {
  for (const dz of [-0.82, 0.82]) B.box(x - 0.05, 0, z + dz - 0.05, x + 0.05, 2.12, z + dz + 0.05, 'woodDark', { tag: 'post' });
  B.box(x - 0.03, 0.86, z - 0.77, x + 0.01, 2.02, z + 0.77, 'woodDark', nc);   // the backboard, between the posts
  B.box(x - 0.07, 2.02, z - 0.93, x + 0.07, 2.1, z + 0.93, 'woodDark', nc);    // its cap
  for (const [y0, y1] of [[0.85, 0.9], [1.98, 2.02]]) B.box(x + 0.01, y0, z - 0.77, x + 0.045, y1, z + 0.77, 'woodDark', nc);
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 544;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const paint = (o = {}) => {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height;
    c.fillStyle = '#1f2a22'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a14a'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#e8dfc6'; c.textAlign = 'center'; c.font = '34px Georgia, serif'; c.fillText(o.title || 'DAILY ORDERS', w / 2, 56);
    c.font = 'italic 22px Georgia, serif'; c.fillStyle = '#c9b98a'; c.fillText(o.date || TH.Inst, w / 2, 86);
    if (o.duty) { c.font = '19px Georgia, serif'; c.fillStyle = '#e8dfc6'; c.fillText(o.duty, w / 2, 113, w - 80); }
    c.strokeStyle = 'rgba(201,161,74,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, 126); c.lineTo(w - 34, 126); c.stroke();
    c.textAlign = 'left'; let y = 150;
    for (const [t, what, dress] of (o.rows || []).slice(0, 12)) { c.fillStyle = '#e8dfc6'; c.font = '19px Georgia, serif'; c.fillText(t, 34, y); c.fillText(what, 110, y, 432); c.fillStyle = '#c9b98a'; c.font = 'italic 18px Georgia, serif'; c.fillText(dress || '', 556, y, 190); y += 25; }
    if (o.fare?.length) { y += 4; c.fillStyle = '#d9b154'; c.font = '20px Georgia, serif'; c.fillText('BILL OF FARE', 34, y); y += 25; for (const [meal, dish] of o.fare) { c.fillStyle = '#e8dfc6'; c.font = '18px Georgia, serif'; c.fillText(meal, 34, y); c.font = 'italic 18px Georgia, serif'; c.fillText(dish, 130, y, 610); y += 23; } }
    tex.needsUpdate = true;
  };
  paint();
  B.extra.push(still(new THREE.Mesh(quadGeo(1.5, 1.06, x + 0.022, 1.44, z, '+x', FULL), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }))));
  return { paint, day: null };
}

// ------------------------------------------------------------------ the Library
function buildLibrary(B, out, { lamp }, LIB0 = LIBRARY) {
  const P = B.phys;
  const S = hallShell(B, LIB0, {
    win: { w: 1.9, sill: FY + 1.3, spring: FY + 5.5, lights: 2, transoms: [FY + 3.0, FY + 4.3] },
    great: { w: 3.6, sill: FY + 3.3, spring: FY + 7.1, lights: 3, transoms: [FY + 5.3] },
    upper: { w: 2.4, sill: FY + 6.2, spring: FY + 8.0, lights: 2, transoms: [] },
    theme: 'library',
    // the lamp of learning and the open book by turns, the College's laurel in the middle of the great window
    deco: (x, which, k, i, lw, Hs, low) => {
      const top = Hs + lw * SQ3, cy = low + (top - low) * 0.42;
      if (which === 'great' && i === 1) { crest(x, 1, lw / 2, cy, lw * 0.36); emblem(x, 4, lw / 2, low * 0.55, lw * 0.28); }
      else { emblem(x, (k + i) % 2 ? 4 : 3, lw / 2, cy, lw * 0.3); if (which !== 'upper') emblem(x, (k + i) % 2 ? 3 : 4, lw / 2, low * 0.5, lw * 0.22); }
    },
  });
  const { X0, AZ, RID, xi0, xi1, zi0, zi1 } = S;
  B.box(xi0, FY - 0.3, zi0, xi1, FY, zi1, 'parquetV', { tag: 'floor' });

  // ---------------- bookcases standing out from the walls between the windows, back to back, their ends to the aisle
  const SD = 3.65, shelfMats = ['fabricRed', 'leatherBrown', 'fabricBlue', 'leatherGreen'];
  let nb = 0;
  const unit = (x, z, ry) => { B.instance('shelf', FURN.shelf, 'woodDark', x, FY, z, ry); B.instance('books', FURN.books, shelfMats[nb++ % shelfMats.length], x, FY, z, ry); };
  for (let k = 1; k < BAYS; k++) {
    const bx = S.bayX(k);
    for (const [zw, sz] of [[zi0, 1], [zi1, -1]]) {
      const zEnd = zw + sz * SD;
      for (const f of [0.95, 2.75]) { const z = zw + sz * f; unit(bx + 0.2, z, Math.PI / 2); unit(bx - 0.2, z, -Math.PI / 2); }
      B.box(bx - 0.43, FY, Math.min(zEnd, zEnd + sz * 0.06), bx + 0.43, FY + 2.52, Math.max(zEnd, zEnd + sz * 0.06), 'woodDark');
      B.box(bx - 0.46, FY + 2.43, Math.min(zw, zEnd + sz * 0.08), bx + 0.46, FY + 2.56, Math.max(zw, zEnd + sz * 0.08), 'walnut', nc);
      B.box(bx - 0.2, FY + 1.6, zEnd + sz * 0.061, bx + 0.2, FY + 1.72, zEnd + sz * 0.065, 'brass', ncn);
      P.addBox(bx - 0.43, FY, Math.min(zw, zEnd + sz * 0.06), bx + 0.43, FY + 2.56, Math.max(zw, zEnd + sz * 0.06), 'shelf');
    }
  }
  // along the far wall under the great window, and either side of the door
  for (const dz of [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5]) unit(xi1 - 0.2, AZ + dz, -Math.PI / 2);
  P.addBox(xi1 - 0.42, FY, AZ - 5.4, xi1, FY + 2.45, AZ + 5.4, 'shelf');
  B.box(xi1 - 0.44, FY + 2.43, AZ - 5.45, xi1, FY + 2.55, AZ + 5.45, 'walnut', nc);
  for (const dz of [-3.85, -2.05, 2.05, 3.85]) unit(xi0 + 0.2, AZ + dz, Math.PI / 2);
  for (const sz of [-1, 1]) P.addBox(xi0, FY, Math.min(AZ + sz * 1.15, AZ + sz * 4.75), xi0 + 0.42, FY + 2.45, Math.max(AZ + sz * 1.15, AZ + sz * 4.75), 'shelf');
  // a board across the far wall between the cases and the window
  B.extra.push(still(new THREE.Mesh(quadGeo(4.2, 0.42, xi1 - 0.012, FY + 2.86, AZ, '-x', FULL), new THREE.MeshStandardMaterial({ map: tabletTex(['KNOWLEDGE IN THE SERVICE OF THE REPUBLIC'], 'wood', 1024, 104), roughness: 0.6 }))));

  // ---------------- a reading desk under each window between the cases, two places facing the light
  const seats = [], desks = [];
  for (let k = 1; k < BAYS; k++) {
    const xc = S.winX(k);
    for (const [zw, sz] of [[zi0, 1], [zi1, -1]]) {
      const zc = zw + sz * 1.05;
      readingTable(B, xc, zc, 2.2, 0.8, 'x');
      for (const dx of [-0.55, 0.55]) { const z = zc + sz * 0.72, yaw = sz > 0 ? Math.PI : 0; desks.push(chair(B, 'leatherBrown', xc + dx, FY, z, yaw, TH.room + ':library', `library:desk:${k}:${sz}:${dx}`)); }
      readingLamp(B, xc, FY + 0.76, zc - sz * 0.18);
    }
  }
  // ---------------- long tables down the middle, four places a side, a green-shaded lamp between each pair
  for (const xc of [S.winX(1), S.winX(2), S.winX(3)]) {
    readingTable(B, xc, AZ, 4.4, 1.15, 'x');
    for (const [dz, yaw] of [[-0.92, 0], [0.92, Math.PI]]) for (const dx of [-1.65, -0.55, 0.55, 1.65]) {
      seats.push(chair(B, 'leatherBrown', xc + dx, FY, AZ + dz, yaw, TH.room + ':library', `library:table:${xc}:${dz}:${dx}`));
    }
    for (const dx of [-1.1, 0, 1.1]) readingLamp(B, xc + dx, FY + 0.76, AZ);
  }
  B.box(S.winX(1) - 2.9, FY, AZ - 1.9, S.winX(3) + 2.9, FY + 0.006, AZ + 1.9, 'carpetGreen', ncn);
  // ---------------- by the door: the issue desk with the librarian behind it, the catalogue across the way
  const D = { x0: xi0 + 1.3, x1: xi0 + 4.0, z: zi1 - 2.2 };
  B.box(D.x0, FY, D.z - 0.3, D.x1, FY + 0.98, D.z + 0.3, 'woodDark');
  B.box(D.x0 - 0.05, FY + 0.98, D.z - 0.36, D.x1 + 0.05, FY + 1.03, D.z + 0.36, 'walnut', nc);
  B.box(D.x0 + 0.2, FY + 1.03, D.z - 0.2, D.x0 + 0.55, FY + 1.06, D.z + 0.05, 'leatherGreen', ncn);
  for (let i = 0; i < 4; i++) B.box(D.x0 + 1.0 + i * 0.07, FY + 1.03, D.z - 0.12, D.x0 + 1.06 + i * 0.07, FY + 1.27, D.z + 0.08, shelfMats[i], ncn);
  readingLamp(B, D.x1 - 0.45, FY + 1.03, D.z);
  chair(B, 'leatherBrown', (D.x0 + D.x1) / 2 + 0.45, FY, D.z + 0.95, Math.PI, TH.room + ':library', 'library:issue');
  const desk = { x: (D.x0 + D.x1) / 2 - 0.45, y: FY, z: D.z + 0.85, yaw: Math.PI };
  B.extra.push(still(new THREE.Mesh(quadGeo(0.5, 0.14, (D.x0 + D.x1) / 2, FY + 0.74, D.z - 0.312, '-z', FULL), new THREE.MeshStandardMaterial({ map: tabletTex(['SILENCE'], 'brass', 384, 104), roughness: 0.35, metalness: 0.6 }))));
  { const x0 = xi0 + 1.3, x1 = xi0 + 3.9, z0 = zi0 + 0.1, z1 = zi0 + 0.62;
    B.box(x0, FY, z0, x1, FY + 1.25, z1, 'walnut');
    for (let c = 0; c < 8; c++) for (let r = 0; r < 6; r++) B.box(x0 + 0.08 + c * 0.315 + 0.12, FY + 0.15 + r * 0.18, z1, x0 + 0.08 + c * 0.315 + 0.18, FY + 0.18 + r * 0.18, z1 + 0.02, 'brass', ncn);
    B.box(x0 - 0.03, FY + 1.25, z0 - 0.03, x1 + 0.03, FY + 1.3, z1 + 0.03, 'woodDark', nc);
    B.extra.push(still(new THREE.Mesh(quadGeo(1.1, 0.16, (x0 + x1) / 2, FY + 1.4, z1 - 0.2, '+z', FULL), new THREE.MeshStandardMaterial({ map: tabletTex(['CATALOGUE'], 'brass', 512, 80), roughness: 0.35, metalness: 0.6 })))); }
  // ---------------- inside the door: the Register of Service on its lectern, the great ledger open: every graduate of the
  // academy, their record and where they are now (game/academyservice.js registerSheet)
  { const x = xi0 + 1.25, z = AZ + 3.0;
    B.box(x - 0.22, FY, z - 0.22, x + 0.22, FY + 0.08, z + 0.22, 'walnut');
    B.box(x - 0.06, FY + 0.08, z - 0.06, x + 0.06, FY + 1.02, z + 0.06, 'woodDark');
    rbox(B, 'walnut', 0.46, 0.04, 0.62, -0.32, 0, x, FY + 1.1, z);
    rbox(B, 'paper', 0.4, 0.025, 0.56, -0.32, 0, x + 0.006, FY + 1.13, z);
    rbox(B, 'fabricRed', 0.42, 0.012, 0.03, -0.32, 0, x + 0.008, FY + 1.15, z);
    B.extra.push(still(new THREE.Mesh(quadGeo(0.5, 0.12, x + 0.07, FY + 0.86, z, '+x', FULL), new THREE.MeshStandardMaterial({ map: tabletTex(['REGISTER OF SERVICE'], 'brass', 512, 96), roughness: 0.35, metalness: 0.6 }))));
    P.addBox(x - 0.25, FY, z - 0.32, x + 0.25, FY + 1.2, z + 0.32, 'desk');
    B.spot({ kind: 'acadroll', acad: TH.acad, sheet: 'register', key: TH.room + ':register', x: x + 0.75, y: FY + 1.0, z, r: 1.5, room: TH.room + ':library', label: 'Read the Register of Service' });
  }
  // ---------------- at the far end, a terrestrial globe on its stand
  { const x = S.winX(4), z = AZ;
    const tex = canvasTex(512, 256, (c, w, h) => { const r = rng('globe'); c.fillStyle = '#5d7f8e'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9b98a'; for (let i = 0; i < 9; i++) { const cx = r() * w, cy = h * (0.2 + r() * 0.6); c.beginPath(); for (let a = 0; a < Math.PI * 2; a += 0.3) { const rr = (24 + r() * 40) * (0.6 + 0.4 * Math.sin(a * 3 + i)); c.lineTo(cx + Math.cos(a) * rr * 1.4, cy + Math.sin(a) * rr); } c.closePath(); c.fill(); } c.strokeStyle = 'rgba(40,30,20,0.35)'; c.lineWidth = 1; for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(i * w / 12, 0); c.lineTo(i * w / 12, h); c.stroke(); } for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, i * h / 6); c.lineTo(w, i * h / 6); c.stroke(); } c.fillStyle = 'rgba(150,110,50,0.18)'; c.fillRect(0, 0, w, h); });
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
    g.position.set(x, FY + 1.22, z); g.rotation.z = 0.41; B.extra.push(still(g, true));
    { const m = new THREE.TorusGeometry(0.46, 0.016, 6, 40); m.rotateZ(0.41); m.translate(x, FY + 1.22, z); lathe(B, 'brass', m); }
    { const h = new THREE.TorusGeometry(0.48, 0.025, 6, 40); h.rotateX(Math.PI / 2); h.translate(x, FY + 1.22, z); lathe(B, 'walnut', h); }
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 6; rbox(B, 'walnut', 0.06, 1.22, 0.06, 0, 0, x + Math.cos(a) * 0.48, FY + 0.61, z + Math.sin(a) * 0.48); }
    P.addCyl(x, z, 0.55, FY, FY + 1.7, 'desk'); }
  // ---------------- light: brass lanterns hung over the long tables, and one by the desk
  for (const xc of [S.winX(1), S.winX(2), S.winX(3)]) pendant(B, xc, FY + 4.3, AZ, S.yL(AZ) - 0.3, TH.room + ':library');
  B.light(xi0 + 2.6, FY + 3.0, zi1 - 2.6, 0xffe2b8, 6, 8, TH.room + ':library');
  B.light(S.winX(4), FY + 3.2, AZ, 0xffe2b8, 6, 9, TH.room + ':library');
  lantern(B, (S.X0 + S.X1) / 2, AZ, RID + 0.12, true, S.yB);

  // ---------------- outside: the name over the door, a plate for silence within, the walk to the square
  B.extra.push(still(new THREE.Mesh(quadGeo(2.7, 0.62, X0 - 0.012, S.doorTop + 0.72, AZ, '-x', FULL), new THREE.MeshStandardMaterial({ map: tabletTex(['THE LIBRARY', 'of ' + TH.inst], 'stone', 768, 176), roughness: 0.9 }))));
  B.box(646.0, -0.3, AZ - 1.0, X0 - 1.6, 0.03, AZ + 1.0, 'gravel', { tag: 'walk', cast: false });
  B.box(648.0, -0.3, AZ - 1.0, 650.0, 0.03, -77.9, 'gravel', { tag: 'walk', cast: false });
  if (lamp) lamp(652.0, AZ + 2.6);

  B.room(TH.room + ':library', 'The Library', TH.Inst, xi0, zi0, xi1, zi1, 0, RID, { indoor: true, reverb: 0.32, surface: 'wood', pri: 2 });
  out[TH.out[1]] = { seats: [...seats, ...desks], desk, duty: { x: xi0 + 3.4, y: FY, z: AZ + 1.5, yaw: Math.PI / 2 }, door: { x: X0 - 2.2, z: AZ }, room: TH.room + ':library', fy: FY };
  return out[TH.out[1]];
}
// a reading table: a walnut top with a leather inlay, on turned legs. along 'x': its length along x
function readingTable(B, xc, zc, len, dep, along) {
  const P = B.phys, top = FY + 0.76, hx = along === 'x' ? len / 2 : dep / 2, hz = along === 'x' ? dep / 2 : len / 2;
  B.box(xc - hx, top - 0.05, zc - hz, xc + hx, top, zc + hz, 'walnut', nc);
  B.box(xc - hx + 0.08, top, zc - hz + 0.08, xc + hx - 0.08, top + 0.003, zc + hz - 0.08, 'leatherGreen', ncn);
  B.box(xc - hx + 0.05, top - 0.13, zc - hz + 0.05, xc + hx - 0.05, top - 0.05, zc + hz - 0.05, 'woodDark', nc);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new THREE.CylinderGeometry(0.04, 0.032, top - 0.13 - FY, 8); g.translate(xc + sx * (hx - 0.12), FY + (top - 0.13 - FY) / 2, zc + sz * (hz - 0.12)); lathe(B, 'woodDark', g); }
  P.addBox(xc - hx, FY, zc - hz, xc + hx, top, zc + hz, 'desk');
}
// a reading lamp: a brass stem and a green glass shade over the bulb
function readingLamp(B, x, top, z) {
  { const g = new THREE.CylinderGeometry(0.07, 0.08, 0.025, 12); g.translate(x, top + 0.012, z); lathe(B, 'brass', g); }
  B.box(x - 0.008, top, z - 0.008, x + 0.008, top + 0.34, z + 0.008, 'brass', ncn);
  { const g = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8); g.rotateZ(Math.PI / 2); g.translate(x, top + 0.3, z); lathe(B, 'lampGlow', g); }
  { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.24, 14, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate(x, top + 0.31, z); lathe(B, 'leatherGreen', g); }
}
// a brass lantern hung from a collar
function pendant(B, x, y, z, yTop, room) {
  B.box(x - 0.012, y + 0.5, z - 0.012, x + 0.012, yTop, z + 0.012, 'iron', ncn);
  { const g = new THREE.CylinderGeometry(0.2, 0.15, 0.5, 8); g.translate(x, y + 0.2, z); lathe(B, 'lampGlow', g, false, true); }
  for (const [yy, r] of [[y - 0.06, 0.17], [y + 0.46, 0.22]]) { const g = new THREE.CylinderGeometry(r, r, 0.06, 8); g.translate(x, yy, z); lathe(B, 'brass', g, false, true); }
  { const g = new THREE.ConeGeometry(0.24, 0.18, 8); g.translate(x, y + 0.58, z); lathe(B, 'brass', g, false, true); }
  B.light(x, y, z, 0xffe0b0, 12, 11, room);
}

// ------------------------------------------------------------------ the houses named over the barracks doors
function nameBarracks(B) {
  const tex = canvasTex(4 * 512, 128, (x) => { for (let h = 0; h < 4; h++) { x.save(); x.translate(h * 512, 0); houseTablet(x, 512, 128, h); x.restore(); } });
  // the west block's doors look east onto the square (x = 566), the east block's west (x = 664)
  const at = [[566, -94, '+x'], [566, -122, '+x'], [664, -94, '-x'], [664, -122, '-x']];
  const geos = at.map(([x, z, f], h) => quadGeo(2.2, 0.55, x + (f === '+x' ? 0.062 : -0.062), 4.44, z, f, cellOf(h, 4)));
  B.extra.push(atlasMesh(geos, tex, { rough: 0.9 }));
  for (const [x, z, f] of at) { const s = f === '+x' ? 1 : -1; B.box(Math.min(x, x + s * 0.05), 4.14, z - 1.16, Math.max(x, x + s * 0.05), 4.74, z + 1.16, 'ashlar', nc); }
}

export function buildCollegeHalls(B, out, { lamp } = {}) {
  const mess = buildMess(B, out, { lamp }), library = buildLibrary(B, out, { lamp });
  nameBarracks(B);
  return { mess, library };
}

// ------------------------------------------------------------------ the Naval Academy's Mess and Library
// The same two halls on the Academy's north lawns either side of its avenue, in the Academy's colours: the Midshipmen's
// Mess to the west (shorter, between the Commodore's wing and the avenue) and the Library to the east, the anchor on
// the arms, the four houses of the Academy (Anchor, Trident, Compass, Star) in the glass and over the tables.
export const NAVY_MESS = { x0: 790.6, x1: 811.8, z0: -77.2, z1: -63.4, door: 1 };
export const NAVY_LIBRARY = { x0: 838.5, x1: 866.5, z0: -79.5, z1: -65.5, door: -1 };
export const navalHallsClear = (x, z) => (x > NAVY_MESS.x0 - 1.6 && x < NAVY_MESS.x1 + 3.2 && z > NAVY_MESS.z0 - 1.6 && z < NAVY_MESS.z1 + 1.2) || (x > NAVY_LIBRARY.x0 - 3.2 && x < NAVY_LIBRARY.x1 + 1.6 && z > NAVY_LIBRARY.z0 - 1.6 && z < NAVY_LIBRARY.z1 + 1.6);
export function buildNavalHalls(B, out, { lamp } = {}) {
  TH = NAVY_TH;
  try { return { mess: buildMess(B, out, { lamp }, NAVY_MESS), library: buildLibrary(B, out, { lamp }, NAVY_LIBRARY) }; } finally { TH = COLLEGE_TH; }
}
