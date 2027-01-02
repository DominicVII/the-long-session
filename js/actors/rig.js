// Procedural characters: a skinned body built from a saved "look" (skin, suit, shirt, hair, height, build,
// frame, hair style, glasses, eyes, beard, wear, face shape, age), one draw call per character.
import * as THREE from 'three';
import { attachFacialMorphs, faceProfileOf } from './face52.js';
import { sexOfName, firstFor } from '../game/names.js';
import { rng, clamp, smooth, lerp } from '../util.js';
import { humanGeometry, HUMAN } from './human.js';
import { hatSpec, civilianHatSpec, fitSculptedHeadwear } from './headwear.js';
import { resolveServiceLook, serviceShirt, clearRigServiceMarks } from './uniform_service.js';
import { applyClothTier } from '../game/attire.js';   // JAP-105

// eyeL/eyeR come last so every earlier bone keeps its index (baked crowd poses and saves of poses are unaffected)
export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'eyeL', 'eyeR'];
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', lidL: 'head', lidR: 'head', clavL: 'chest', upperArmL: 'clavL', foreArmL: 'upperArmL', handL: 'foreArmL', clavR: 'chest', upperArmR: 'clavR', foreArmR: 'upperArmR', handR: 'foreArmR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', eyeL: 'head', eyeR: 'head' };
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

// military dress uniforms, by look[29] (see js/game/regalia.js): coat, trousers, cap crown and band colours
const UNIFORM_RIG = {
  1: { coat: 0xf5f4ee, trou: 0xf5f4ee, cap: 0xf5f4ee, band: 0x14161c },   // Navy Officer Whites
  2: { coat: 0x111a33, trou: 0x111a33, cap: 0xf5f4ee, band: 0x14161c },   // Navy Officer Dress Blues
  3: { coat: 0x141d38, trou: 0x141d38, cap: 0xf1f0ea, band: 0x14161c },   // Enlisted / Veteran Navy Dress Blues
  4: { coat: 0x7f131b, trou: 0x1d1a1c, cap: 0x16151a, band: 0x0e0d10 },   // JAP-83: Republic Army Dress Uniform, the crimson ceremonial tunic (dark dress trousers, black peaked cover)
  11: { coat: 0x565a38, trou: 0x565a38, cap: 0x565a38, band: 0x565a38 },   // JAP-83: Army Fatigues, olive drab field dress with the patrol cap
  // the academies' orders of dress (js/game/dressorder.js): 7 the Military College's full dress, a crimson tunic with a
  // blue stand collar and cuffs, brass buttons and a white belt; 8 drill order, a drab blouse and trousers, a field cap
  // and a web belt. (9, PT kit, is a white vest and shorts: no coat at all, so it has no row here.)
  7: { coat: 0x7a1a24, trou: 0x182132, cap: 0x16151a, band: 0x0e0d10, collar: 0x182132, belt: 0xeeebe2 },
  8: { coat: 0x5d5c3e, trou: 0x5d5c3e, cap: 0x5d5c3e, band: 0x5d5c3e, web: 0x9c9373 },
};
// 10, the greatcoat (dressorder.js 'coat'): the service's own greatcoat cloth (look[1]) over the service dress trousers
// (look[20]), with the service dress cap, so it has no fixed colours of its own
const greatcoatRig = (L) => ({ coat: L.suit, trou: L.trou ?? L.suit, cap: L.hatC ?? L.trou ?? L.suit, band: L.hatBand ?? 0x3b2257, collar: L.suit });
// institution lapel pins, by look[30]: the Military College, the Naval Academy, the University
const INST_PIN = { 1: [0x7a1f2b, 0xc9a14a], 2: [0x14213d, 0xc9a14a], 3: [0x1f4a3a, 0xe8e2d0] };
// JAP-68: ceremonial judicial robes ride in look[29]: 5 the Chief Justice, 6 an Associate Justice (look[34] = seniority
// on the bench, 1..3). Whoever holds the seat wears them, the player included.
export function judicialRobeLook(look, chief, sen = 1) {
  if (!Array.isArray(look)) return look;
  const k = chief ? 5 : 6, sn = chief ? 0 : Math.max(1, Math.min(3, sen | 0));
  if (look[29] === k && (look[34] | 0) === sn) return look;
  const l = look.slice(); l[29] = k; l[34] = sn; if (l[22] === 1) l[22] = 0; return l;
}
export function unpackLook(a) {
  if (!a) a = [];
// women wear women's dress (blouse and skirt), men wear men's (a suit); never mixed
  return { skin: a[0] ?? 0xc8a07a, suit: a[1] ?? 0x23262b, shirt: a[2] ?? 0xe8e8e2, hair: a[3] ?? 0x3a2a20, height: a[4] ?? 1.76, build: a[5] ?? 1, fem: !!a[6], style: a[7] ?? 1, glasses: !!a[8], eye: a[9] ?? 0x4a3a2a, beard: (!a[6] && !a[29] && !!a[10]), wear: ((a[29] >= 1 && a[29] <= 4) || a[29] === 7 || a[29] === 8 || a[29] === 10 || a[29] === 11) ? 'suit_tie' : a[29] === 9 ? 'shirt_sleeves' : a[6] ? (['blouse_skirt', 'skirt_suit', 'trouser_suit'][a[19] ?? 0] || 'blouse_skirt') : (['suit_open', 'suit_tie', 'three_piece', 'suit_tie', 'shirt_vest', 'shirt_sleeves', 'jumper'][a[11] ?? 1] || 'suit_tie'), faceW: a[12] ?? 1, jawW: a[13] ?? 1, browH: a[14] ?? 1, noseL: a[15] ?? 1, lipF: a[16] ?? 1, cheek: a[17] ?? 1, age: a[18] ?? 0.4, trou: a[20] ?? null, child: a[21] ?? 0, hat: a[22] ?? 0, hatBand: a[23] ?? null, hatC: a[24] ?? null, sash: a[25] ?? null, armband: a[26] ?? null, chain: a[27] ?? 0, pendant: a[28] ?? null, uniform: a[29] || 0, instPin: a[30] || 0, eggs: !!a[31], ribbons: Array.isArray(a[32]) ? a[32] : null, svc: a[33] | 0, robeSen: a[34] | 0, bare: !!a[35], record: !!a[36], armyRank: a[37] | 0, tape: typeof a[38] === 'string' ? a[38] : '', unit: Array.isArray(a[39]) ? a[39] : null };   // look[38] the name tape, look[39] the command's tab and patch (game/commands.js)   // JAP-83: look[37] the Army rank code (armyRankCode)
}

// A name and a body that agree. The world's first names, by whom they usually belong to; a name in neither list
// (or one that is both) leaves the body as it is. A body whose sex disagrees with its name is turned to match it:
// the same skin, hair colour, eyes and build, with the height, beard and cut of hair that go with the name.
export { sexOfName };
export function fitLook(look, name) {
  if (!Array.isArray(look)) return look;
  const want = sexOfName(name); if (want == null || (look[6] ? 1 : 0) === want) return look;
  const h = Number(look[4]) || 1.72;
  if (want) { look[6] = 1; look[4] = +(1.58 + clamp((h - 1.68) / 0.2, 0, 1) * 0.16).toFixed(3); look[10] = 0; look[11] = 3; }
  else { look[6] = 0; look[4] = +(1.68 + clamp((h - 1.58) / 0.16, 0, 1) * 0.2).toFixed(3); if (look[11] === 3) look[11] = Math.round(h * 100) % 3; }
  return look;
}

// Random look for generated extras
export function randomLook(seed, opts = {}) {
  const r = rng(seed);
  const skins = [0xecc9b0, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624, 0xe8c0a2];
  const suits = [0x1d2330, 0x2a2d33, 0x3a3f47, 0x21262e, 0x4a3b2e, 0x2e3a4a, 0x17191d, 0x5a5e66, 0x6b5a48, 0x2f2a3a];
  const hairs = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45, 0xb9925e, 0x2b1d14, 0x6e6e6e, 0xa8a8a8, 0x7a3b1e];
  const fem = opts.fem ?? r() < 0.45;
  return [r.pick(skins), opts.suit ?? r.pick(suits), r.pick([0xf2f2ee, 0xe8eef6, 0xf4efe3, 0xdfe7ef]), r.pick(hairs), fem ? 1.58 + r() * 0.16 : 1.68 + r() * 0.2, 0.9 + r() * 0.22, fem ? 1 : 0, r.int(0, 6), r() < 0.25 ? 1 : 0, r.pick([0x4a3a2a, 0x3d5a7a, 0x5a6a3a, 0x2a1a10]), 0 /* JAP-74 */, fem ? 3 : r.int(0, 2), 0.94 + r() * 0.12, 0.92 + r() * 0.14, 0.95 + r() * 0.1, 0.92 + r() * 0.16, 0.92 + r() * 0.16, 0.95 + r() * 0.1, r()];
}

class Mesher {
  // cls tags what a vertex is made of, for the shader: 0 other, 1 skin, 2 wool, 3 cotton, 4 silk.
  // Hair (roughness above 1.5) keeps its strand coordinate in the same attribute instead.
  constructor() { this.P = []; this.C = []; this.SI = []; this.SW = []; this.R = []; this.S = []; this.I = []; this.N = []; this.cls = 0; this.tags = []; }
  get count() { return this.P.length / 3; }
  vert(x, y, z, col, w, rough, str = 0) {
    const P = this.P, SI = this.SI, SW = this.SW, n = w.length < 4 ? w.length : 4;
    P.push(x, y, z); this.C.push(col.r, col.g, col.b); this.S.push(rough > 1.5 ? str : this.cls);
    let tot = 0; for (let i = 0; i < n; i++) tot += w[i][1]; tot = tot || 1;
    for (let i = 0; i < 4; i++) { if (i < n) { SI.push(w[i][0]); SW.push(w[i][1] / tot); } else { SI.push(0); SW.push(0); } }
    this.R.push(rough); return P.length / 3 - 1;
  }
  // append a three geometry with a transform; colour/weights constant or functions of the transformed point
  geo(g, mat, col, w, rough = 0.6, str = null) {
    g = g.index ? g : g; const pos = g.attributes.position, v = new THREE.Vector3();
    const base = this.count;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); if (mat) v.applyMatrix4(mat);
      const c = typeof col === 'function' ? col(v) : col, ww = typeof w === 'function' ? w(v) : w;
      this.vert(v.x, v.y, v.z, c, ww, typeof rough === 'function' ? rough(v) : rough, str ? str(v) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(base + g.index.getX(i));
    else for (let i = 0; i < pos.count; i++) this.I.push(base + i);
    g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4));
    g.setAttribute('aRough', new THREE.Float32BufferAttribute(this.R, 1));
    g.setAttribute('aStr', new THREE.Float32BufferAttribute(this.S, 1));
    g.setIndex(this.I);
    g.computeVertexNormals();
    return g;
  }
}

// Generic tube along a polyline of joint centres; cross-section is a superellipse.
function tube(m, { pts, rings = 10, segs = 16, rad, col, w, rough = 0.7, capTop = false, capBot = false, zoff = null, ex = 2.4, warp = false, yoff = null, str = null }) {
  const rows = [];
  const P0 = pts[0], P1 = pts[pts.length - 1];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    // position along the polyline
    const f = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k;
    const cx = lerp(pts[k][0], pts[k + 1][0], u), cy = lerp(pts[k][1], pts[k + 1][1], u), cz = lerp(pts[k][2], pts[k + 1][2], u) + (zoff ? zoff(t) : 0);
    const row = [];
    for (let j = 0; j < segs; j++) {
      let a = j / segs * Math.PI * 2;
      if (warp) { const s = 2 * j / segs - 1; a = Math.PI / 2 + Math.PI * s * (0.38 + 0.62 * s * s); }
      const [rx, rz] = rad(t, a);
      const ca = Math.cos(a), sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / ex), sz = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / ex);
      const x = cx + rx * sx, y = cy + (yoff ? yoff(t, a) : 0), z = cz + rz * sz;
      row.push(m.vert(x, y, z, col(t, a, x, y, z), w(t, a, x, y, z), typeof rough === 'function' ? rough(t, a) : rough, str ? str(t, a, x, y, z) : 0));
    }
    rows.push(row);
  }
  const down = P1[1] < P0[1];
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = rows[i][j], b = rows[i][(j + 1) % segs], c = rows[i + 1][j], d = rows[i + 1][(j + 1) % segs];
    if (down) m.I.push(a, b, c, b, d, c); else m.I.push(a, c, b, b, c, d);
  }
  const cap = (row, top) => {
    let x = 0, y = 0, z = 0; for (const id of row) { x += m.P[id * 3]; y += m.P[id * 3 + 1]; z += m.P[id * 3 + 2]; }
    const n = row.length; const ci = m.vert(x / n, y / n, z / n, { r: m.C[row[0] * 3], g: m.C[row[0] * 3 + 1], b: m.C[row[0] * 3 + 2] }, [[m.SI[row[0] * 4], 1]], m.R[row[0]], m.S[row[0]]);
    const wantUp = top !== down;
    for (let j = 0; j < n; j++) { const a = row[j], b = row[(j + 1) % n]; if (wantUp) m.I.push(b, a, ci); else m.I.push(a, b, ci); }
  };
  if (capTop) cap(rows[rings], true); if (capBot) cap(rows[0], false);
  return rows;
}

// A tube whose rings stay square to a smooth path through pts, closed with a rounded tip: fingers and thumbs.
// side is the axis the cross-section's width lies along; rad(u) gives [thickness, width] radii.
const _T = new THREE.Vector3(), _B = new THREE.Vector3(), _N = new THREE.Vector3(), _P = new THREE.Vector3();
function limb(m, pts, { rings = 8, segs = 8, rad, col, w, rough = 0.5, tip = 3, side = [0, 0, 1] }) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const S = new THREE.Vector3(side[0], side[1], side[2]).normalize();
  const rows = [];
  const ring = (c, T, ra, rb, u) => {
    _B.copy(S).addScaledVector(T, -S.dot(T)).normalize(); _N.crossVectors(T, _B);
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = j / segs * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      _P.copy(c).addScaledVector(_N, ra * ca).addScaledVector(_B, rb * sa);
      row.push(m.vert(_P.x, _P.y, _P.z, col(u, ca, sa, _N, _P), w(u), rough));
    }
    rows.push(row);
  };
  for (let i = 0; i <= rings; i++) { const u = i / rings; ring(curve.getPointAt(u), curve.getTangentAt(u).clone(), ...rad(u), u); }
  // round the end: shrinking rings past the last point, then a single vertex
  const end = curve.getPointAt(1), T = curve.getTangentAt(1).clone(), [ra, rb] = rad(1);
  for (let k = 1; k <= tip; k++) { const q = k / (tip + 1) * Math.PI / 2; ring(end.clone().addScaledVector(T, Math.sin(q) * Math.min(ra, rb)), T, ra * Math.cos(q), rb * Math.cos(q), 1); }
  const last = end.clone().addScaledVector(T, Math.min(ra, rb));
  const ci = m.vert(last.x, last.y, last.z, col(1, 0, 0, _N, last), w(1), rough);
  const n = rows.length;
  // wind so that faces point away from the path
  const p = (id) => _P.set(m.P[id * 3], m.P[id * 3 + 1], m.P[id * 3 + 2]).clone();
  const a0 = p(rows[0][0]), b0 = p(rows[0][1]), c0 = p(rows[1][0]), mid = curve.getPointAt(0);
  const nrm = new THREE.Vector3().crossVectors(b0.clone().sub(a0), c0.clone().sub(a0));
  const flip = nrm.dot(a0.clone().sub(mid)) < 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = rows[i][j], b = rows[i][(j + 1) % segs], c = rows[i + 1][j], d = rows[i + 1][(j + 1) % segs];
    if (flip) m.I.push(a, c, b, b, c, d); else m.I.push(a, b, c, b, d, c);
  }
  for (let j = 0; j < segs; j++) { const a = rows[n - 1][j], b = rows[n - 1][(j + 1) % segs]; if (flip) m.I.push(a, ci, b); else m.I.push(a, b, ci); }
}

const C = (hex) => new THREE.Color().setHex(hex);
const mixC = (a, b, t) => a.clone().lerp(b, t);

// Geometry for a look at a level of detail (0 close-up, 1 mid, 2 crowd); every level shares one skeleton layout.
// a uniformed figure is stamped with its wearer's name tape and command as it is built (game/commands.js installs this)
export const IDENT = { of: null };
export function characterGeometry(lookArr, opts = {}) {
  const res = buildLookGeometry(lookArr, opts);
  res.geo.userData.serviceLook = res.L;
  return res;
}

function buildLookGeometry(lookArr, opts = {}) {
  if (opts.name && IDENT.of) { try { lookArr = IDENT.of(lookArr, opts.name); } catch (e) { /* the figure is built without the tapes */ } }
  const L = resolveServiceLook(unpackLook(lookArr));
  const _fp = faceProfileOf(opts.name ?? opts.seed ?? 0, { fem: L.fem, age: L.age, uniformed: !!L.uniform });
  // Blend unique per-citizen facial proportions so no two citizens share identical faces
  L.faceW = clamp((L.faceW ?? 1) * 0.65 + _fp.skullW * 0.35, 0.84, 1.18);
  L.jawW = clamp((L.jawW ?? 1) * 0.6 + _fp.jawW * 0.4, 0.82, 1.22);
  L.browH = clamp((L.browH ?? 1) * 0.6 + _fp.browH * 0.4, 0.82, 1.20);
  L.noseL = clamp((L.noseL ?? 1) * 0.6 + _fp.noseL * 0.4, 0.82, 1.22);
  L.lipF = clamp((L.lipF ?? 1) * 0.6 + _fp.lipF * 0.4, 0.78, 1.26);
  L.cheek = clamp((L.cheek ?? 1) * 0.6 + _fp.cheek * 0.4, 0.82, 1.22);
  if (!L.fem && !L.uniform && !L.child && _fp.beardStyle > 0 && !L.beard) L.beard = _fp.beardStyle > 1;
  L.faceProfile = _fp;
  const D = clamp(opts.detail ?? 0, 0, 2) | 0, R = (...v) => v[D], od = (n) => Math.max(1, Math.round(n / [1, 2, 4][D]));
  // the people nearest the camera: a realistic body, face, clothes and hair on the same skeleton (see human.js). It takes
  // its joints, and the pieces worn over the body (hats, glasses, uniform dress, pins), from a mid-detail sculpted figure.
  const wantReal = opts.real ?? !opts.material;
  if (wantReal && D === 0 && HUMAN.ready && !L.child) {
    const base = characterGeometry(lookArr, { ...opts, detail: 1, real: false, tagAcc: true });
    try {
      const hg = humanGeometry(base.L, base.J, base.sc, opts, { geo: base.geo, tags: base.tags }, { CHAR_LIGHT, characterMaterial });
      if (hg) { base.geo.dispose(); applyClothTier(hg, lookArr, base.L, opts); attachFacialMorphs(hg, base.dims, base.J); return { geo: hg, J: base.J, dims: base.dims, L: base.L, sc: base.sc, real: true }; }   // JAP-105
    } catch (e) { console.warn('people', e); }
    base.geo.dispose();
  }
  const sc = clamp(L.height, L.child ? 1.12 : 1.45, 2.08) / 1.78;   // a child may be shorter than any grown person
  const bw = clamp(L.build, 0.8, 1.3);
  const fem = L.fem;
  const r = rng(opts.seed ?? 7);
  const m = new Mesher();
  // where the pieces worn over the body begin and end, so the realistic figure (human.js) can wear them too
  const tag = (k) => { m._tag = k; if (opts.tagAcc) m.tags.push([k, m.count, m.I.length]); };
  // draw f() as worn over the body (carried onto the realistic figure), then go back to whatever was being drawn
  const asAcc = (f) => { const prev = m._tag; if (prev !== 'acc') tag('acc'); try { f(); } finally { if (prev && prev !== 'acc') tag(prev); } };

  // colours
  const casual = L.wear === 'shirt_sleeves' || L.wear === 'jumper';
  const UNI = L.uniform === 10 ? greatcoatRig(L) : UNIFORM_RIG[L.uniform] || null;   // a military dress uniform (see js/game/regalia.js)
  // JAP-105: the crimson Army dress (look[29] 4) is the Sovereign's Royal Dress alone (rank code 20 / 30, or a head of
  // state in regalia). Every other Army rank in Army dress wears the standard Army dress, a dark blue service coat.
  const ARMY_STD = L.uniform === 4 && !((L.armyRank | 0) === 30 || (L.armyRank | 0) === 20 || (!(L.armyRank | 0) && L.eggs));
  const ROBE = L.uniform === 5 || L.uniform === 6;
  if (ROBE) { L.suit = 0x121214; L.trou = 0x121214; L.shirt = 0x121214; }
  if (UNI) { L.suit = UNI.coat; L.trou = UNI.trou; L.shirt = L.uniform === 3 ? 0x141d38 : 0xf4f3ee; }
  if (ARMY_STD) { L.suit = 0x1f2a44; }
  if (L.uniform === 7 || L.uniform === 8 || L.uniform === 10 || L.uniform === 11) L.shirt = UNI.coat;   // (Army fatigues close over the throat too)   // full dress, drill order and the greatcoat close over the throat (as the realistic body's do)
  if (L.uniform === 4) L.shirt = L.suit;
  if (!UNI && L.service && L.service !== 'navy') L.shirt = serviceShirt(L.service, L.suit);
  if (!UNI && L.service === 'navy' && L.shirt === 0xdde4ec) L.shirt = 0xffffff;   // a shirt left from the Air Service
  if (L.uniform === 9) { L.suit = 0xf2f1ea; L.shirt = 0xf2f1ea; L.trou = L.trou ?? 0x7a1a24; }   // PT kit: a white vest, shorts in the academy's colour
  const skin = C(L.skin), suit = C(L.wear === 'shirt_vest' || L.wear === 'shirt_sleeves' ? L.shirt : L.suit), shirt = C(L.shirt), trou = C(casual || L.wear === 'blouse_skirt' || UNI ? (L.trou ?? L.suit) : L.suit);
  let hair = C(L.hair); hair = mixC(hair, C(0xb9b6b0), smooth(0.5, 0.95, L.age) * 0.85);
  const svcTie = { 1: 0x2b2a1e, 2: 0x101014, 3: 0x1d2a3e, 4: 0x3e2a20 }[Math.floor((L.svc | 0) / 10)];   // in service dress, the service's own plain tie, never a party colour
  const tie = C(svcTie ?? opts.tie ?? 0x6b3fa0), vest = L.wear === 'shirt_vest' ? trou : mixC(suit, C(0x000000), 0.25), lapel = mixC(suit, C(0x000000), 0.18);
  // a service uniform (ribbons.js): 1 the Army, 2 the Navy, 3 the Air Service; rank 0 cadet or rating, 1 junior officer, 2 field, 3 general or flag
  const svcK = Math.floor((L.svc | 0) / 10), svcR = (L.svc | 0) % 10, metalC = C(svcK === 3 ? 0xc4c9d0 : 0xc9a14a);
  const shoe = C(r() < 0.5 ? 0x15110e : 0x2b1b12), lip = mixC(skin, C(fem && !L.child ? 0x9a3c3e : 0x8e4a44), fem && !L.child ? 0.7 : L.child ? 0.4 : 0.55), skinDark = mixC(skin, C(0x000000), 0.35);
  const stock = fem ? mixC(skin, C(0x1e1a1a), 0.45) : trou;
  const eye = C(L.eye), white = C(0xf2efe8), dark = C(0x0d0b0a), mouth = C(0x3a1716);
  const browC = mixC(hair, C(0x000000), 0.2);
  const glassC = C(r() < 0.5 ? 0x1a1a1a : 0xb08d57);
  // ambient occlusion baked into the vertex colours; on skin the shadowed tone warms, as light scatters under it
  const shade = (c, k, warm = 0) => { const o = c.clone().multiplyScalar(1 - k); if (warm) { o.r *= 1 + 0.45 * warm * k; o.b *= 1 - 0.3 * warm * k; } return o; };

  // joints (model space, reference height 1.78, then scaled)
  const shX = (fem ? 0.162 : 0.186) * (0.88 + 0.12 * bw), hipX = fem ? 0.098 : 0.09;
  const J = {
    root: [0, 0, 0], hips: [0, 0.97, 0], spine: [0, 1.07, 0], chest: [0, 1.25, 0], neck: [0, 1.46, -0.005], head: [0, 1.565, 0], jaw: [0, 1.6, 0.012],
    clavL: [0.03, 1.436, -0.012], upperArmL: [shX, 1.432, -0.015], foreArmL: [shX + 0.008, 1.118, -0.022], handL: [shX + 0.014, 0.862, -0.004],
    clavR: [-0.03, 1.436, -0.012], upperArmR: [-shX, 1.432, -0.015], foreArmR: [-shX - 0.008, 1.118, -0.022], handR: [-shX - 0.014, 0.862, -0.004],
    thighL: [hipX, 0.925, 0], shinL: [hipX, 0.505, 0.008], footL: [hipX, 0.085, -0.012],
    thighR: [-hipX, 0.925, 0], shinR: [-hipX, 0.505, 0.008], footR: [-hipX, 0.085, -0.012],
  };
  // ----- head: one sculpted surface (cranium, brow, orbits, nose, cheeks, lips, chin, jaw).
  // Head-local frame: origin HC, +Z the face, +Y up, +X the character's left.
  const HC = [0, 1.66, 0.008], HX = 0.0785 * L.faceW, HY = 0.1175, HZf = 0.1, HZb = 0.106;
  const yE = 0.004, yM = -0.071, male = fem ? 0 : 1;
  const gs = (v, s) => Math.exp(-(v * v) / (s * s));
  const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  const smin0 = (t, w) => t > w ? 0 : t < -w ? t : -((t - w) * (t - w)) / (4 * w);   // min(t, 0) with a rounded corner
  const ER = 0.0118, EX = 0.0305;            // eyeball radius, eye centre offset from the midline
  const faceD = (x, y) => {                  // forward relief of the face at face coordinates (x, y)
    const ax = Math.abs(x); let d = 0;
    d += (0.0032 + 0.0028 * male) * gs(y - (yE + 0.021), 0.0085) * smooth(0.066, 0.02, ax);   // brow ridge
    d -= 0.0014 * gs(ax, 0.009) * gs(y - (yE + 0.011), 0.006);                                   // nasion
    d -= 0.0028 * gs(ax - EX, 0.017) * gs(y - yE, 0.013);                                       // the orbit
    const yb = yE + 0.006, yt = yE - 0.041, ys = yE - 0.051;                                     // nose: bridge, tip, base
    if (y < yb + 0.014 && y > ys - 0.009) {
      let N, Wn;
      if (y >= yb) { N = 0.0042 * smooth(yb + 0.014, yb, y); Wn = 0.0062; }
      else if (y >= yt) { const k = (yb - y) / (yb - yt); N = lerp(0.0048, 0.024 * L.noseL, Math.pow(k, 1.1)); Wn = lerp(0.0062, 0.0092, k); }
      else if (y >= ys) { const k = (yt - y) / (yt - ys); N = lerp(0.024 * L.noseL, 0.0085, smooth(0, 1, k)); Wn = lerp(0.0092, 0.0095, k); }
      else { N = 0.0075 * smooth(ys - 0.009, ys, y); Wn = 0.0095; }
      N += 0.0032 * L.noseL * gs(y - (yt + 0.002), 0.0062);
      d += N * gs(ax, Wn);
    }
    d += 0.0058 * gs(ax - 0.0116, 0.0047) * gs(y - (yE - 0.0455), 0.0058);                       // nostril wings
    d += (0.0042 + (L.cheek - 1) * 0.02) * gs(ax - 0.045, 0.014) * gs(y - (yE - 0.02), 0.011);  // cheekbones
    d -= 0.0012 * gs(ax - 0.022, 0.006) * gs(y - (yM + 0.012), 0.012) * (0.4 + L.age);          // smile lines
    d -= (0.0012 + 0.0014 * male + 0.001 * L.age) * gs(ax - 0.049, 0.013) * gs(y - (yM + 0.012), 0.015);   // under the cheekbones
    d += 0.0038 * gs(ax, 0.023) * gs(y - (yM + 0.003), 0.018);                                  // muzzle
    d += 0.0041 * L.lipF * gs(ax, 0.0165) * gs(y - (yM + 0.0042), 0.0036) * (1 + 0.3 * gs(ax - 0.0055, 0.0035)); // upper lip, bow
    d += 0.0048 * L.lipF * gs(ax, 0.0145) * gs(y - (yM - 0.0058), 0.0042);                       // lower lip
    d -= 0.0013 * gs(ax, 0.0042) * gs(y - (yM + 0.0125), 0.005);                                 // philtrum groove
    d -= 0.0016 * gs(ax - 0.0225, 0.0042) * gs(y - yM, 0.0045);                                  // corners of the mouth
    d -= 0.0022 * gs(ax, 0.011) * gs(y - (yM - 0.0165), 0.0038);                                 // under the lower lip
    d += (0.0085 + 0.003 * male) * gs(ax, 0.017 * L.jawW) * gs(y - (yE - 0.099), 0.012);        // chin
    return d;
  };
  // hair coverage as a signed margin in direction space (>0 under hair): forehead, temples, sides, nape
  const HST = L.style, LONG = HST === 4 || (fem && HST === 6), BOB = fem && (HST === 0 || HST === 1), FALL = LONG || BOB;
  const hairM = (dx, dy, dz) => {
    const ax = Math.abs(dx);
    const fh = (HST === 6 ? 0.69 : 0.63) - (fem ? 0.05 : 0);
    const rec = (fem ? 0.025 : 0.03 + 0.07 * smooth(0.4, 0.95, L.age)) * gs(ax - 0.32, 0.2);   // the hairline rounds back at the temples, more with age in men
    const tFront = lerp(fh + rec, fem ? -0.05 : 0.2, smooth(0.34, 0.9, ax));
    const tSide = fem || LONG ? -0.45 : HST === 0 ? 0.14 : 0.04, tBack = fem || LONG ? -0.62 : HST === 0 ? -0.3 : -0.44;
    let T = dz > 0 ? lerp(tSide, tFront, smooth(0.08, 0.42, dz)) : lerp(tSide, tBack, smooth(-0.05, -0.5, dz));
    const shortSides = !LONG && (!fem || HST === 0 || HST === 5 || HST === 2 || HST === 3);
    if (shortSides) T = Math.max(T, lerp(T, -0.22, smooth(-0.36, -0.22, dz) * smooth(0.6, 0.8, ax)));                     // in front of the ear short hair stops at the sideburn: none wraps forward under the lobe
    // sideburn in front of the ear; with a beard it is broader and square, and runs down into the beard
    if (shortSides) T = lerp(T, L.beard ? -0.34 : -0.22, (L.beard ? smooth(0.2, 0.08, Math.abs(dz - 0.16)) : gs(dz - 0.17, 0.075)) * smooth(0.72, 0.9, ax));
    let h = Math.min(dy - T, dy + 0.62);
    if (shortSides) { const ed = Math.hypot((dy + 0.09) / 0.31, (dz + 0.13) / 0.2); h = Math.min(h, lerp(1, (ed - 1.12) * 0.35, smooth(0.6, 0.8, ax))); }   // around the ear
    if (HST === 3 && !fem) h = Math.min(h, 0.58 - 0.1 * dz - dy, Math.max(0.2 - dz, ax - 0.74));   // thinning: a fringe round the back and sides, higher at the back
    return h;
  };
  const eyeC = [];                           // eyeball centres (head-local), filled below
  const headPoint = (dx, dy, dz, out = {}) => {
    // the crown is broad and flat-topped rather than an egg; the jaw keeps its width down to a defined angle
    const up = smooth(0.3, 0.95, dy), jawK = smooth(-0.25, -0.8, dy) * smooth(-0.3, 0.3, dz);
    const px = 0.9 - 0.2 * up - (fem ? 0.08 : 0.15) * jawK, pz = 0.9 - 0.14 * up;
    let x = HX * spow(dx, px), y = HY * dy, z = (dz > 0 ? HZf : HZb) * spow(dz, pz);
    const low = smooth(0.08, -0.8, dy), front = smooth(-0.35, 0.45, dz);
    x *= lerp(1, (fem ? 0.75 : 0.83) * L.jawW, low * front);          // jaw and chin narrow the lower face
    x *= lerp(1, fem ? 0.85 : 0.88, smooth(-0.1, -0.7, dy) * smooth(-0.8, -0.2, dz) * (1 - smooth(0.25, 0.65, dz)));   // and at the sides, under the cheekbones
    y -= low * front * 0.004;
    y -= 0.24 * front * smin0(y - yM, 0.012);                          // a shorter chin
    y -= 0.6 * front * smin0(y + 0.1, 0.009);                          // a firmer line under the jaw, rounded rather than creased
    const tuck = smooth(-0.3, -0.85, dy) * smooth(0.35, -0.25, dz);    // behind the jaw the skull lifts into the neck
    y = lerp(y, -0.052 + (y + 0.052) * 0.3, tuck); z *= 1 - 0.18 * tuck; x *= 1 - 0.25 * tuck;
    x *= 1 - 0.05 * gs(dy - 0.25, 0.25) * smooth(0.0, 0.6, dz);       // temples
    out.lid = 0; out.open = 0;
    if (dz > 0.12) {
      const k = smooth(0.12, 0.5, dz);
      z += k * (faceD(x, y) - 0.0035 * Math.abs(dx));
      out.z0 = z;                                                      // the face before the lids, for shading
      // lids wrap the eyeball; inside the fissure the skin tucks behind it
      for (const e of eyeC) {
        const ex = x - e[0], ey = y - e[1], r2 = ex * ex + ey * ey;
        const R2 = (ER + 0.0068) ** 2; if (r2 > R2) continue;
        const sphere = e[2] + Math.sqrt(Math.max(0, ER * ER - Math.min(r2, ER * ER)));
        const wrap = smooth(ER + 0.0068, ER - 0.001, Math.sqrt(r2));
        // the lids hug the front of the eyeball; round its rim the skin only clears it, so no trench opens round the eye
        const hug = smooth(ER * 0.95, ER * 0.6, Math.sqrt(r2));
        z = lerp(z, Math.max(sphere + 0.0017, lerp(z, Math.min(z, sphere + 0.0045), hug)), wrap * k);
        // the opening: an almond whose lids close to points at the corners, tighter at the outer corner (o = 1 on its edge)
        const u = ex / (ex * e[0] > 0 ? 0.0113 : 0.0122), v = (ey + 0.0005 + 0.0013 * u * u) / 0.0051, o = u * u + v * v / Math.pow(Math.max(0.02, 1 - u * u), 0.6);
        if (o < 1) { z = Math.min(z, sphere - 0.0026 + 0.0014 * u * u); out.open = 1; }
        else if (o < 1.9 && ey > -0.001) out.lid = 1 - (o - 1) / 0.9;
      }
    } else out.z0 = z;
    out.x = x; out.y = y; out.z = z;
    return out;
  };
  const surf = (x, y) => { const dx = spow(clamp(x / HX, -0.99, 0.99), 1 / 0.9), dy = clamp(y / HY, -0.99, 0.99), dz = Math.sqrt(Math.max(0.01, 1 - dx * dx - dy * dy)); return headPoint(dx, dy, dz); };
  // place the eyes from the face without lids, then let the lids wrap them
  for (const s of [1, -1]) { const p0 = surf(s * EX, yE); eyeC.push([s * EX, yE, p0.z - 0.0042 - ER]); }
  const faceZ = (x, y) => surf(x - HC[0], y - HC[1]).z + HC[2];
  J.lidL = [HC[0] + eyeC[0][0], HC[1] + eyeC[0][1], HC[2] + eyeC[0][2]]; J.lidR = [HC[0] + eyeC[1][0], HC[1] + eyeC[1][1], HC[2] + eyeC[1][2]];
  J.eyeL = J.lidL; J.eyeR = J.lidR;
  J.jaw = [0, HC[1] - 0.05, HC[2] - 0.012];

  // ----- weights helpers
  const W = (...pairs) => pairs.map(([b, w]) => [BI[b], w]);
  const torsoW = (y, x) => {
    const out = [];
    const hS = smooth(0.95, 1.1, y), sC = smooth(1.12, 1.3, y);
    out.push([BI.hips, 1 - hS]); out.push([BI.spine, hS * (1 - sC)]); out.push([BI.chest, sC]);
    if (y > 1.3 && Math.abs(x) > 0.12) { const k = smooth(0.12, 0.19, Math.abs(x)) * smooth(1.3, 1.4, y) * 0.75; for (const o of out) o[1] *= 1 - k; out.push([x > 0 ? BI.clavL : BI.clavR, k * 0.55]); out.push([x > 0 ? BI.upperArmL : BI.upperArmR, k * 0.45]); }
    return out;
  };

  // ----- torso (jacket / blouse)
  const hemY = fem && L.wear === 'blouse_skirt' ? 0.9 : L.wear === 'shirt_vest' || L.wear === 'shirt_sleeves' ? 0.9 : L.wear === 'jumper' ? 0.87 : 0.84;
  const prof = fem
    // [height, half width, half depth]: a suppressed waist, a full chest and shoulders that slope from the collar
    ? [[hemY, 0.168, 0.118], [0.97, 0.172, 0.12], [1.06, 0.134, 0.098], [1.15, 0.146, 0.11], [1.24, 0.158, 0.128], [1.31, 0.163, 0.115], [1.365, 0.17, 0.1], [1.4, 0.176, 0.09], [1.428, 0.172, 0.082], [1.448, 0.158, 0.075], [1.465, 0.128, 0.067], [1.48, 0.092, 0.06], [1.489, 0.068, 0.055], [1.494, 0.057, 0.052]]
    : [[hemY, 0.168, 0.112], [0.95, 0.165, 0.113], [1.06, 0.152, 0.108], [1.17, 0.164, 0.118], [1.27, 0.181, 0.124], [1.35, 0.192, 0.118], [1.4, 0.2, 0.106], [1.43, 0.198, 0.096], [1.45, 0.185, 0.088], [1.468, 0.158, 0.081], [1.485, 0.122, 0.074], [1.5, 0.088, 0.067], [1.509, 0.068, 0.062], [1.514, 0.061, 0.058]];
  const profAt = (() => {
    const n = prof.length, tan = (c) => prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); });
    const TX = tan(1), TZ = tan(2);
    return (y) => {
      if (y <= prof[0][0]) return [prof[0][1], prof[0][2]];
      if (y >= prof[n - 1][0]) return [prof[n - 1][1], prof[n - 1][2]];
      let i = 0; while (y > prof[i + 1][0]) i++;
      const h = prof[i + 1][0] - prof[i][0], u = (y - prof[i][0]) / h, u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      return [h00 * prof[i][1] + h10 * h * TX[i] + h01 * prof[i + 1][1] + h11 * h * TX[i + 1], h00 * prof[i][2] + h10 * h * TZ[i] + h01 * prof[i + 1][2] + h11 * h * TZ[i + 1]];
    };
  })();
  const y0 = prof[0][0], y1 = prof.at(-1)[0];
  const wear = L.wear;
  const hasTie = !UNI && (wear === 'suit_tie' || wear === 'three_piece' || wear === 'shirt_vest'), jacketless = wear === 'shirt_vest' || casual, vested = wear === 'shirt_vest';
  const torsoZoff = (t) => (fem ? 0.012 * Math.exp(-((lerp(y0, y1, t) - 1.24) ** 2) / 0.0035) : 0) + (bw > 1.1 ? 0.03 * (bw - 1.1) * Math.exp(-((lerp(y0, y1, t) - 1.03) ** 2) / 0.01) : 0);
  // a rounder section than a box; the sides darken where the arms shade them, and the hem casts a little shadow
  const TEX = 2.3;
  m.cls = 2;
  tube(m, {
    pts: [[0, y0, 0], [0, y1, 0.004]], rings: R(26, 13, 8), segs: R(48, 24, 14), ex: TEX, warp: true,
    rad: (t) => { const y = lerp(y0, y1, t); const [rx, rz] = profAt(y); return [rx * bw, rz * Math.sqrt(bw)]; },
    zoff: torsoZoff, w: (t, a, x, y) => torsoW(y, x), rough: 0.82, capBot: true,
    col: (t, a, x, y) => { const ca = Math.abs(Math.cos(a)); const ao = 0.24 * smooth(0.6, 0.97, ca) * smooth(0.98, 1.12, y) * smooth(1.45, 1.33, y) + 0.3 * smooth(0.05, 0, t) + 0.08 * smooth(0.2, -0.9, Math.sin(a)) * smooth(1.2, 1.0, y); return mixC(suit, dark, Math.min(0.5, ao)); },
  });
  // ----- the jacket front as crisp overlays that follow the torso: shirt, vest, tie, lapels, buttons, edges
  // the torso's facets and an overlay's are not the same, so a coarse overlay sags into the cloth under it and the two
  // fight for the same pixels: overlays keep their full grid at middle distance, and at every lower level everything laid
  // on the torso stands a little further off it (all together, so the layers keep their order)
  const LIFT = [0, 0.0012, 0.0032][D], odo = (n) => Math.max(1, Math.round(n / [1, 1, 2][D]));
  const torsoZ = (x, y) => {
    const t = clamp((y - y0) / (y1 - y0), 0, 1), [rx0, rz0] = profAt(y), rx = rx0 * bw, rz = rz0 * Math.sqrt(bw);
    const k = Math.min(0.999, Math.abs(x) / rx);
    return lerp(0, 0.004, t) + torsoZoff(t) + rz * Math.pow(1 - Math.pow(k, TEX), 1 / TEX) + LIFT;
  };
  const overlay = (ya, yb, xa, xb, col, off, nu = 4, nv = 8, rough = 0.8, cls = 2) => {
    nu = odo(nu); nv = odo(nv); m.cls = cls;
    const base = m.count;
    for (let j = 0; j <= nv; j++) { const y = lerp(ya, yb, j / nv); for (let i = 0; i <= nu; i++) { const x = lerp(xa(y), xb(y), i / nu); m.vert(x, y, torsoZ(x, y) + off, typeof col === 'function' ? col(x, y) : col, torsoW(y, x), rough); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; m.I.push(a, b, c, b, d, c); }
  };
  // ----- the details of a soldier's tunic, shared by the service dress, the drill blouse and the full dress: they are
  // worn pieces (drawn inside a tag('acc') range), so the realistic figure wears them too
  const tunicY = (y) => clamp((y - y0) / (y1 - y0), 0, 1);
  // (fine enough round the front to follow a realistic coat's flatter front: the realistic figure is dressed from detail 1)
  const tunicRing = (ya, yb, off, col, rough = 0.8) => tube(m, { pts: [[0, ya, 0], [0, yb, 0]], rings: 1, segs: R(56, 48, 14), ex: TEX,
    rad: (t, a) => { const [rx, rz] = profAt(lerp(ya, yb, t)), f = off + 0.004 * Math.max(0, Math.sin(a)) ** 4; return [rx * bw + f, rz * Math.sqrt(bw) + f]; },
    zoff: (t) => { const tt = tunicY(lerp(ya, yb, t)); return lerp(0, 0.004, tt) + torsoZoff(tt); },
    col: () => col, w: (t, a, x, y) => torsoW(y, x), rough });
  const tunicButton = (x, y, col, r = 0.0058, dz = 0.0052) => { const g = new THREE.SphereGeometry(r, 8, 5); g.scale(1, 1, 0.42); m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(x, y, torsoZ(x, y) + dz), col, torsoW(y, x), 0.28); m.cls = 2; };
  // breast pockets (box-pleated, under a buttoned flap) and the skirt pockets' flaps, either side
  const tunicPockets = (cloth, btnC, o = {}) => {
    const seam = mixC(cloth, C(0x000000), 0.34), flap = mixC(cloth, C(0x000000), 0.06);
    for (const sx of [1, -1]) {
      const xa = sx > 0 ? 0.074 : -0.128, xb = sx > 0 ? 0.128 : -0.074, xm = (xa + xb) / 2;
      overlay(1.228, 1.232, () => xa, () => xb, seam, 0.0036, 3, 1, 0.8, 2);
      for (const xe of [xa, xb]) overlay(1.232, 1.296, () => xe - 0.0012, () => xe + 0.0012, seam, 0.0036, 1, 3, 0.8, 2);
      overlay(1.232, 1.296, () => xm - 0.0016, () => xm + 0.0016, seam, 0.0036, 1, 3, 0.8, 2);
      overlay(1.296, 1.324, () => xa - 0.002, () => xb + 0.002, flap, 0.0046, 4, 2, 0.8, 2);
      overlay(1.293, 1.297, () => xa - 0.002, () => xb + 0.002, seam, 0.0049, 4, 1, 0.8, 2);
      tunicButton(xm, 1.305, btnC);
      if (o.skirt === false) continue;
      const ya = sx > 0 ? 0.062 : -0.142, yb2 = sx > 0 ? 0.142 : -0.062, ym = (ya + yb2) / 2;
      overlay(0.955, 0.99, () => ya, () => yb2, flap, 0.0046, 4, 2, 0.8, 2);
      overlay(0.952, 0.956, () => ya, () => yb2, seam, 0.0049, 4, 1, 0.8, 2);
      tunicButton(ym, 0.968, btnC);
    }
  };
  // cloth shoulder straps from the sleeve head to a button by the collar
  const tunicStraps = (cloth, btnC) => {
    const strap = mixC(cloth, C(0x000000), 0.05);
    for (const sd of ['L', 'R']) {
      const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1, x0 = sg * 0.074, x1 = A[0] - sg * 0.008, len = Math.abs(x1 - x0), mx = (x0 + x1) / 2;
      const tilt = new THREE.Matrix4().makeTranslation(mx, 1.468, -0.012).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14)), w = W(['clav' + sd, 0.5], ['chest', 0.5]);
      m.cls = 2; m.geo(new THREE.BoxGeometry(len, 0.006, 0.04), tilt, strap, w, 0.8);
      const b = new THREE.SphereGeometry(0.0052, 8, 5); b.scale(1, 0.5, 1);
      m.cls = 0; m.geo(b, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-sg * len * 0.36, 0.005, 0)), btnC, w, 0.28); m.cls = 2;
    }
  };
  // a belt round the waist, following the tunic's own section, and its buckle or plate at the front
  // (drawn as its own 'belt' range inside the worn pieces: human.js holds it clear of a realistic coat's cloth)
  const tunicBelt = (col, buckleC, o = {}) => {
    const ya = o.ya ?? 1.04, yb = o.yb ?? 1.075;
    tag('belt');
    const lift = o.lift ?? 0;   // a dress coat's skirt is shaped round the hips after fitting: its belt stands a little further off
    m.cls = 2; tunicRing(ya, yb, 0.0042 + lift, col, o.rough ?? 0.8);
    if (o.stripe) tunicRing((ya + yb) / 2 - 0.0035, (ya + yb) / 2 + 0.0035, 0.0049 + lift, o.stripe, 0.6);
    const ym = (ya + yb) / 2, g = new THREE.BoxGeometry(o.plateW ?? 0.032, (yb - ya) + 0.004, 0.005);
    m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(0, ym, torsoZ(0, ym) + 0.0085 + lift), buckleC, torsoW(ym, 0), 0.25); m.cls = 2;
    tag('acc');
  };
  // the cross strap of an officer's belt, over the right shoulder: up the front from the left hip, down the back
  const crossStrap = (col) => {
    const ya = 1.075, yb = 1.445, cF = (y) => lerp(0.105, -0.118, (y - ya) / (yb - ya));
    tag('belt');
    overlay(ya, yb, (y) => cF(y) - 0.0135, (y) => cF(y) + 0.0135, col, 0.0058, 2, 10, 0.45, 2);
    // the back: the torso's far side, faced outwards
    const base = m.count, nv = odo(10), nu = 2;
    for (let j = 0; j <= nv; j++) { const y = lerp(ya, yb, j / nv), c = -cF(y); for (let i = 0; i <= nu; i++) { const x = c - 0.0135 + 0.027 * i / nu;
      const t = tunicY(y), [rx0, rz0] = profAt(y), rx = rx0 * bw, rz = rz0 * Math.sqrt(bw), k = Math.min(0.999, Math.abs(x) / rx);
      m.vert(x, y, lerp(0, 0.004, t) + torsoZoff(t) - rz * Math.pow(1 - Math.pow(k, TEX), 1 / TEX) - LIFT - 0.0058, col, torsoW(y, x), 0.45); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; m.I.push(a, c, b, b, c, d); }
    tag('acc');
  };
  // ----- lettering sewn or engraved on a uniform: a 3x5 block letter, each lit run of a row one small raised bar
  const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011',
    R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
    '-': '000000111000000', "'": '010010000000000', ' ': '000000000000000' };
  // runs of lit pixels for a word, in letter units: [col0, col1, row] with the word centred on 0, row 0 at the top
  const textRuns = (str) => {
    const out = [], n = str.length, w = n * 4 - 1;
    for (let i = 0; i < n; i++) { const g = FONT[str[i]] || FONT[' ']; for (let r = 0; r < 5; r++) { let c = 0; while (c < 3) { if (g[r * 3 + c] !== '1') { c++; continue; } let e = c; while (e < 3 && g[r * 3 + e] === '1') e++; out.push([i * 4 + c - w / 2, i * 4 + e - w / 2, r]); c = e; } } }
    return { out, w };
  };
  // a word across the chest, centred at (cx, cy), fitted into width maxW: px is the size of one letter pixel
  const chestText = (str, cx, cy, maxW, col, lift = 0.006, pxMax = 0.0013) => {
    if (!str) return; const { out, w } = textRuns(str), px = Math.min(pxMax, maxW / w);
    m.cls = 0;
    for (const [c0, c1, r] of out) { const x = cx + (c0 + c1) / 2 * px, y = cy + (2 - r) * px; m.geo(new THREE.BoxGeometry((c1 - c0) * px, px, 0.0009), new THREE.Matrix4().makeTranslation(x, y, torsoZ(x, y) + lift), col, torsoW(y, x), 0.5); }
    m.cls = 2;
  };
  // a tape or plate on the chest, with lettering: (cx, cy) its centre, tw x th its size
  const chestTape = (str, cx, cy, tw, th, bg, ink, lift = 0.0046, rough = 0.85) => asAcc(() => {
    m.cls = 2;   // laid in strips across the chest so the whole tape follows its curve, and no letter sinks into the cloth at the ends
    const NS = 8; for (let k = 0; k < NS; k++) { const x = cx + (k + 0.5 - NS / 2) * tw / NS; m.geo(new THREE.BoxGeometry(tw / NS + 0.0004, th, 0.0018), new THREE.Matrix4().makeTranslation(x, cy, torsoZ(x, cy) + lift), bg, torsoW(cy, x), rough); }
    chestText(str, cx, cy, tw - 0.006, ink, lift + 0.0016, th * 0.11);
  });
  // the Sovereign VII Supreme Command Ribbon ("The Founders"), centred at (rx, ry), k its scale
  const viiRibbon = (rx, ry, k = 1, lift = 0.0068) => {
    const rz = torsoZ(rx, ry) + lift, rW = torsoW(ry, rx), B = (w, hh, d, x, y, z, c, r, rot = 0) => m.geo(new THREE.BoxGeometry(w * k, hh * k, d), new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(rot)), c, rW, r);
    m.cls = 0;
    B(0.036, 0.0115, 0.0026, rx, ry, rz, C(0xd4af45), 0.22); B(0.033, 0.0092, 0.0028, rx, ry, rz + 0.0006, C(0xe8721c), 0.42); B(0.019, 0.0094, 0.0030, rx, ry, rz + 0.0009, C(0x131a2c), 0.42);
    const vg = C(0xfff4c2), vz = rz + 0.0028;
    B(0.0018, 0.0076, 0.0016, rx - 0.0048 * k, ry, vz, vg, 0.16, 0.28); B(0.0018, 0.0076, 0.0016, rx - 0.0022 * k, ry, vz, vg, 0.16, -0.28);
    for (const ix of [0.0018, 0.0054]) B(0.0017, 0.0074, 0.0016, rx + ix * k, ry, vz, vg, 0.16);
    m.cls = 2;
  };
  // the wearer's ribbons in rows of three, centred on xc, the bottom row's foot at yBot; the VII ribbon above them all
  const ribbonRack = (list, xc, yBot, vii = false, max = 12, lift = 0.0044) => {
    const rw = 0.0175, rh = 0.0062, gx = 0.0006, gy = 0.001, L2 = (list || []).slice(0, max), n = L2.length, rows = Math.ceil(n / 3);
    for (let row = 0, i = 0; row < rows; row++) {
      const inRow = row === 0 ? n - 3 * (rows - 1) : 3, yt = yBot + (rows - row) * (rh + gy), yb = yt - rh, xs = xc - (inRow * (rw + gx) - gx) / 2;
      for (let k = 0; k < inRow; k++, i++) {
        const S = L2[i] || []; if (!S.length) continue;
        const xa = xs + k * (rw + gx), sw = rw / S.length;
        for (let a = 0; a < S.length;) { let b = a + 1; while (b < S.length && S[b] === S[a]) b++; const xl = xa + a * sw, xr = xa + b * sw; overlay(yb, yt, () => xl, () => xr, C(S[a]), lift, 1, 1, 0.55, 4); a = b; }
      }
    }
    if (vii) viiRibbon(xc, yBot + rows * (rh + gy) + 0.0085, 1, lift + 0.0024);
    return yBot + rows * (rh + gy);
  };
  // the command's tab arched over the left shoulder seam and its patch below, laid on the sleeve's outer face
  const sleeveMarks = () => { const u = L.unit; if (D >= 2 || !u) return; asAcc(() => sleeveMarks0(u)); };
  const sleeveMarks0 = (u) => {
    const A = J.upperArmL, E2 = J.foreArmL, w = W(['upperArmL', 1]), rr = 0.054 * Math.sqrt(bw) + 0.005, ang = Math.PI / 2 - 0.38;
    const ax = new THREE.Vector3(A[0] - E2[0], A[1] - E2[1], A[2] - E2[2]).normalize();
    const n0 = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), nn = n0.clone().addScaledVector(ax, -n0.dot(ax)).normalize(), xx = new THREE.Vector3().crossVectors(ax, nn).normalize();
    const basis = new THREE.Matrix4().makeBasis(xx, ax, nn);
    const at = (t, lx, ly, lz) => {   // wrapped round the sleeve: a sideways offset is an angle round the arm, so the tab and patch hug it
      const cx = lerp(A[0], E2[0], t), cy = lerp(A[1], E2[1], t), cz = lerp(A[2], E2[2], t), a = lx / rr, ca = Math.cos(a), sa = Math.sin(a);
      const nr = nn.clone().multiplyScalar(ca).addScaledVector(xx, sa), tg = xx.clone().multiplyScalar(ca).addScaledVector(nn, -sa), R0 = rr + lz;
      return new THREE.Matrix4().makeTranslation(cx + nr.x * R0 + ax.x * ly, cy + nr.y * R0 + ax.y * ly, cz + nr.z * R0 + ax.z * ly).multiply(new THREE.Matrix4().makeBasis(tg, ax, nr));
    };
    m.cls = 0;
    const armLen = Math.max(0.18, Math.hypot(A[0] - E2[0], A[1] - E2[1], A[2] - E2[2]));
    const rockers = [];
    if (u[0]) rockers.push([u[0], u[1], u[2]]);
    if (Array.isArray(u[5])) for (const r of u[5]) if (Array.isArray(r) && r[0]) rockers.push(r);
    let t = 0.095;
    for (let ri = 0; ri < Math.min(rockers.length, 5); ri++) {
      const rk = rockers[ri];
      const { out, w: tw } = textRuns(rk[0]), px = Math.min(0.0011, 0.044 / tw), W0 = tw * px + 0.006, H0 = 5 * px + 0.0042;
      { const NS = 8; for (let k = 0; k < NS; k++) m.geo(new THREE.BoxGeometry(W0 / NS + 0.0003, H0, 0.0016), at(t, (k + 0.5 - NS / 2) * W0 / NS, 0, 0), C(rk[1]), w, 0.8); }
      for (const [c0, c1, r] of out) m.geo(new THREE.BoxGeometry((c1 - c0) * px, px, 0.0008), at(t, (c0 + c1) / 2 * px, (2 - r) * px, 0.0016), C(rk[2]), w, 0.5);
      t += (H0 + (ri === Math.min(rockers.length, 5) - 1 ? 0.017 : 0.0038)) / armLen;
    }
    // the patch: a shield of the command's field with its device, a bar and a star
    // a heater shield: straight sides, then curving in to a point; a narrow border of the device's colour round the field
    const shield = (hw, top, mid, bot) => { const sh = new THREE.Shape(); sh.moveTo(-hw, top); sh.lineTo(hw, top); sh.lineTo(hw, mid);
      sh.quadraticCurveTo(hw, bot * 0.55 + mid * 0.45, 0, bot); sh.quadraticCurveTo(-hw, bot * 0.55 + mid * 0.45, -hw, mid); sh.closePath(); return sh; };
    const sg = (sh, d) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g; };
    m.geo(sg(shield(0.0135, 0.0145, -0.002, -0.0185), 0.0014), at(t, 0, 0, 0), C(u[4]), w, 0.8);
    m.geo(sg(shield(0.0118, 0.0128, -0.0024, -0.0162), 0.0012), at(t, 0, 0, 0.0009), C(u[3]), w, 0.8);
    m.geo(new THREE.BoxGeometry(0.017, 0.0034, 0.0008), at(t, 0, 0.0075, 0.0017), C(u[4]), w, 0.5);
    const st = new THREE.CylinderGeometry(0.0052, 0.0052, 0.0008, 5); st.rotateX(Math.PI / 2); m.geo(st, at(t, 0, -0.0035, 0.0017), C(u[4]), w, 0.5);
    m.cls = 2;
  };
  {
    const yTop = fem ? 1.445 : 1.462, wTop = fem ? 0.072 : 0.066;
    const yV = { suit_tie: 1.17, three_piece: 1.13, suit_open: 1.16, blouse_skirt: 1.24, skirt_suit: 1.2, trouser_suit: 1.18, shirt_vest: 1.13, shirt_sleeves: 1.36, jumper: 1.34 }[wear] ?? 1.17;
    const vw = (yb, wt) => (y) => wt * clamp((y - yb) / (yTop - yb), 0, 1);
    const Vj = vw(yV, wTop);
    const edge = mixC(suit, C(0x000000), 0.45), btn = svcK ? metalC : mixC(suit, C(0x000000), 0.55);
    let shirtV = Vj;
    if (vested) {
      // a waistcoat over the shirt: the front panels either side of the opening, and below it to the points
      const half = (y) => profAt(y)[0] * bw * 0.84;
      overlay(0.9, yV, (y) => -half(y), half, vest, 0.0035, 10, 6);
      overlay(yV, 1.42, Vj, half, vest, 0.0035, 8, 8); overlay(yV, 1.42, (y) => -half(y), (y) => -Vj(y), vest, 0.0035, 8, 8);
    }
    if (wear === 'three_piece' || vested) {
      overlay(yV, yTop, (y) => -Vj(y), Vj, vest, vested ? 0.0035 : 0.0012, 4, 8);
      shirtV = vw(1.3, 0.046);
      m.cls = 0;
      if (D < 2) for (const by of [1.165, 1.205, 1.245, 1.285]) { const g = new THREE.SphereGeometry(0.0042, 6, 4); g.scale(1, 1, 0.5); m.geo(g, new THREE.Matrix4().makeTranslation(0, by, torsoZ(0, by) + 0.0026), btn, torsoW(by, 0), 0.4); }
    }
    // the shirt darkens where the lapels and the collar shade it
    const shirtCol = (x, y) => mixC(shirt, dark, 0.16 * smooth(0.5, 1, Math.abs(x) / Math.max(0.004, shirtV(y))) + 0.1 * smooth(yTop - 0.05, yTop, y));
    if (wear === 'shirt_sleeves') {   // an open collar and a placket of buttons down the front
      overlay(yV, yTop, (y) => -Vj(y) * 0.8, (y) => Vj(y) * 0.8, (x, y) => mixC(skin, dark, 0.12 + 0.2 * smooth(yV + 0.04, yV, y)), 0.0022, 4, 6, 0.6, 1);
      overlay(0.86, yV, () => -0.0016, () => 0.0016, mixC(shirt, dark, 0.14), 0.002, 1, 6, 0.7, 3);
      m.cls = 0; if (D < 2) for (let by = yV - 0.06; by > 0.9; by -= 0.085) { const g = new THREE.SphereGeometry(0.0038, 6, 4); g.scale(1, 1, 0.45); m.geo(g, new THREE.Matrix4().makeTranslation(0, by, torsoZ(0, by) + 0.0026), white, torsoW(by, 0), 0.4); }
      m.cls = 2;
    } else if (wear === 'jumper') {   // a knit jumper: the shirt collar shows at a round neck, and a ribbed hem
      overlay(yV, yTop, (y) => -shirtV(y) * 0.9, (y) => shirtV(y) * 0.9, shirtCol, 0.002, 4, 6, 0.7, 3);
      overlay(hemY - 0.002, hemY + 0.05, (y) => -profAt(y)[0] * bw * 0.97, (y) => profAt(y)[0] * bw * 0.97, mixC(suit, dark, 0.18), 0.0026, 10, 2, 0.9, 2);
    } else overlay(wear === 'three_piece' || jacketless ? 1.3 : yV, yTop, (y) => -shirtV(y), shirtV, shirtCol, 0.002, 4, 8, 0.7, 3);
    if (hasTie) { const yb = wear === 'three_piece' || jacketless ? 1.3 : yV; const tw = (y) => Math.max(0, Math.min(lerp(0.03, 0.013, (y - yb) / (yTop - yb)), shirtV(y) - 0.0015)); overlay(yb + 0.004, yTop - 0.004, (y) => -tw(y), tw, (x, y) => mixC(tie, dark, 0.2 * smooth(0.4, 1, Math.abs(x) / Math.max(0.004, tw(y)))), 0.0032, 2, 8, 0.5, 4); }
    // lapels: a strip along each side of the opening, narrowing at the notch near the collar
    const lapW = (y) => (fem ? 0.03 : 0.036) * smooth(yV, yV + 0.11, y) * (1 - 0.5 * smooth(yTop - 0.045, yTop - 0.035, y));
    if (!jacketless) {
    overlay(yV, yTop, Vj, (y) => Vj(y) + lapW(y), lapel, 0.0034, 2, 10);
    overlay(yV, yTop, (y) => -Vj(y) - lapW(y), (y) => -Vj(y), lapel, 0.0034, 2, 10);
    }
    // the district pin on the wearer's left lapel
    tag('acc');
    if (opts.pin && D < 2 && !jacketless) {
      const py = yTop - 0.085, px = Vj(py) + lapW(py) * 0.55, pz = torsoZ(px, py) + 0.0046, w = torsoW(py, px);
      const disc = (r, h, col, dz, rough) => { const g = new THREE.CylinderGeometry(r, r, h, 14, 1); g.rotateX(Math.PI / 2); m.geo(g, new THREE.Matrix4().makeTranslation(px, py, pz + dz), C(col), w, rough); };
      m.cls = 0;
      disc(0.0098, 0.0016, 0xc9a24a, 0, 0.25);
      disc(0.0079, 0.0018, opts.pin[0], 0.0004, 0.35);
      disc(0.0034, 0.002, opts.pin[1], 0.0007, 0.35);
    }
    tag('end');
    // buttons and the front edges below them
    // (a military tunic has its own buttons, drawn with it: dress uniforms and the service tunic)
    const btns = jacketless || UNI || (svcK && svcK !== 2) ? [] : wear === 'suit_tie' ? [yV - 0.012, yV - 0.1] : [yV - 0.014];
    m.cls = 0;
    if (D < 2) for (const by of btns) { const g = new THREE.SphereGeometry(0.0072, 8, 5); g.scale(1, 1, 0.45); m.geo(g, new THREE.Matrix4().makeTranslation(fem ? -0.004 : 0.004, by, torsoZ(0, by) + 0.0024), btn, torsoW(by, 0), 0.35); }
    const yb = btns.at(-1) ?? yV;
    if (!jacketless) overlay(yb, yV, (y) => -0.0011, (y) => 0.0011, edge, 0.0012, 1, 3);
    if (!jacketless) for (const sx of [1, -1]) { const xc = (y) => sx * (0.0015 + 0.058 * Math.pow(smooth(yb, hemY, y), 1.6)); overlay(hemY + 0.004, yb, (y) => xc(y) - 0.0012, (y) => xc(y) + 0.0012, edge, 0.0012, 1, 10); }
    // breast pocket, with a square in the three-piece
    if (D < 2 && !jacketless) overlay(1.318, 1.322, () => 0.072, () => 0.112, edge, 0.0012, 2, 1);
    if (wear === 'three_piece' && D < 2) overlay(1.322, 1.337, () => 0.078, (y) => 0.1 - (y - 1.322) * 0.8, white, 0.0016, 2, 1, 0.6, 3);
    tag('acc');
    // ----- service dress. The ribbons over the left breast pocket in rows of three, the most senior at the top and
    // nearest the middle, the top row centred when it is short, all clear of the lapel; the Army's crimson collar tabs
    // (gold cords across them by an officer's rank) and a midshipman's white patches; the Air Service's silver wings above
    if (D < 2 && !jacketless && L.ribbons?.length && L.uniform !== 8 && L.uniform !== 10 && L.uniform !== 11 && !((L.uniform >= 1 && L.uniform <= 3) && !L.record && !(svcK > 0 && svcR === 0 && !L.eggs))) {   // (officers' whites and blues wear theirs in the dress rack below; the Army's fatigues wear the rank tape on that pocket and no ribbons)
      const rw = 0.0175, rh = 0.0062, gx = 0.0006, gy = 0.001, list = L.ribbons.slice(0, 18), n = list.length, rows = Math.ceil(n / 3);
      const yBot = 1.327, yTopR = yBot + rows * (rh + gy), lapEdge = (y) => Vj(y) + lapW(y);
      const x0 = Math.max(0.074, lapEdge(Math.min(yTopR, yTop - 0.05)) + 0.004);
      let i = 0;
      for (let row = 0; row < rows; row++) {
        const inRow = row === 0 ? n - 3 * (rows - 1) : 3, yt = yTopR - row * (rh + gy) - gy, yb = yt - rh, xs = x0 + (3 - inRow) * (rw + gx) / 2;
        for (let k = 0; k < inRow; k++, i++) {
          const S = list[i] || []; if (!S.length) continue;
          const xa = xs + k * (rw + gx), sw = rw / S.length;
          for (let a = 0; a < S.length;) { let b = a + 1; while (b < S.length && S[b] === S[a]) b++; const xl = xa + a * sw, xr = xa + b * sw; overlay(yb, yt, () => xl, () => xr, C(S[a]), 0.0044, 1, 1, 0.55, 4); a = b; }
        }
      }
      if (svcK === 3 && svcR >= 1) {   // wings: a disc and three feathers a side, over the ribbons
        const cx = x0 + 1.5 * (rw + gx), cy = yTopR + 0.0085;
        for (let k = 0; k < 3; k++) { const len = 0.027 - k * 0.0065, yy = cy + 0.0026 - k * 0.0024;
          overlay(yy - 0.0011, yy + 0.0011, () => cx + 0.004, () => cx + 0.004 + len, metalC, 0.0046, 2, 1, 0.3, 0);
          overlay(yy - 0.0011, yy + 0.0011, () => cx - 0.004 - len, () => cx - 0.004, metalC, 0.0046, 2, 1, 0.3, 0); }
        const g = new THREE.CircleGeometry(0.0046, 12); m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(cx, cy, torsoZ(cx, cy) + 0.0049), metalC, torsoW(cy, cx), 0.3);
      }
    }
    if (D < 2 && !jacketless && (svcK === 1 || (svcK === 2 && svcR === 0)) && L.uniform !== 3 && L.uniform !== 7 && L.uniform !== 8 && L.uniform !== 10) {
      const tabC = C(svcK === 1 ? 0x7a1f2b : 0xf1eee4), ya = yTop - 0.046, yb = yTop - 0.024;   // on the collar's points, by the throat (lower, they read as patches on the chest)
      for (const sx of [1, -1]) {
        const xa = (y) => (sx > 0 ? Vj(y) + lapW(y) * 0.18 : -Vj(y) - lapW(y) * 0.82), xb = (y) => (sx > 0 ? Vj(y) + lapW(y) * 0.82 : -Vj(y) - lapW(y) * 0.18);
        overlay(ya, yb, xa, xb, tabC, 0.0041, 2, 2, 0.7, 2);
        // gold cords across the tab by rank: one for a captain, two for a major, three for a general officer
        if (svcK === 1 && svcR >= 1) for (let q = 0; q < svcR; q++) { const ym = ya + (yb - ya) * (q + 1) / (svcR + 1); overlay(ym - 0.0011, ym + 0.0011, xa, xb, metalC, 0.0047, 2, 1, 0.3, 0); }
      }
    }
    // the service tunic itself: box-pleated breast pockets under buttoned flaps, the skirt pockets, brass buttons down the
    // front, cloth shoulder straps, and the belt: a cadet's cloth belt in the College's crimson with a gold stripe, an
    // officer's brown leather belt and its cross strap over the right shoulder, the Air Service's cloth belt in its own
    // blue-grey. The Navy's reefer is worn without a belt or pockets of this kind.
    if (svcK && svcK !== 2 && !UNI && !jacketless && D < 2) {
      const cadet = svcR === 0, leather = C(0x5a3418);
      tunicPockets(suit, metalC);
      for (const by of [1.152, 1.104, 0.996, 0.936]) tunicButton(0.0, by, metalC, 0.0062, 0.0046);
      tunicStraps(suit, metalC);
      if (svcK === 3) tunicBelt(mixC(suit, dark, 0.1), metalC, { plateW: 0.028 });
      else if (cadet) tunicBelt(C(0x7a1f2b), metalC, { stripe: C(0xc9a14a), plateW: 0.03 });
      else { tunicBelt(leather, metalC, { rough: 0.42, plateW: 0.036 }); crossStrap(leather); }
      if (!cadet && L.tape) chestTape(L.tape, -0.1, 1.336, 0.05, 0.0115, C(0x111111), C(0xf2f0e6), 0.0072, 0.3);   // the name plate over the right pocket, opposite the ribbons
      if (!cadet) sleeveMarks();
    }
    tag('end');
  }
  // collar
  m.cls = 3;
  const cy0 = fem ? 1.46 : 1.47, cy1 = fem ? 1.52 : 1.535;   // the collar stands up round the neck
  tube(m, { pts: [[0, cy0, -0.008], [0, cy1, -0.013]], rings: R(3, 2, 1), segs: R(28, 14, 10), warp: true, rad: (t) => [0.064 - t * 0.004, 0.061 - t * 0.003], yoff: (t, a) => t * (0.016 * (0.5 - 0.5 * Math.sin(a)) - 0.006 * Math.max(0, Math.sin(a))) - (1 - t) * 0.01 * Math.max(0, Math.sin(a)),
    col: () => shirt, w: (t) => W(['chest', 1 - t * 0.6], ['neck', t * 0.6]), rough: 0.7 });
  {
    // collar points: two flaps folding down from the band toward the chest, both faces
    const spread = wear === 'suit_open' ? 1.35 : fem ? 1.2 : 1;
    for (const s of [1, -1]) {
      const bandZ = (x) => -0.013 + 0.058 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / 0.06, 2.4)), 1 / 2.4) + 0.003;
      const pA = [s * 0.012, cy1 - 0.012, bandZ(0.012)], pB = [s * 0.05, cy1 - 0.004, bandZ(0.05)];
      const tipY = cy0 - 0.036 * spread, tipX = s * 0.038 * spread, pT = [tipX, tipY, torsoZ(tipX, tipY) + 0.0045], pC = [s * 0.005, cy0 - 0.02, torsoZ(0.005, cy0 - 0.02) + 0.0055];
      const [iA, iB, iT, iC] = [pA, pB, pT, pC].map((q) => m.vert(q[0], q[1], q[2], shirt, W(['chest', 0.75], ['neck', 0.25]), 0.7));
      if (s > 0) m.I.push(iA, iT, iB, iA, iC, iT); else m.I.push(iA, iB, iT, iA, iT, iC);
    }
    if (hasTie) {   // the knot: a rounded wedge, broad at the top, tucked under the collar
      m.cls = 4;
      const k = new THREE.SphereGeometry(1, R(14, 8, 6), R(10, 6, 4)), P = k.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, spow(x, 0.8) * lerp(0.0074, 0.0128, (y + 1) / 2), y * 0.0118, spow(z, 0.85) * 0.0068); }
      const ky = cy0 - 0.017;
      m.geo(k, new THREE.Matrix4().makeTranslation(0, ky, torsoZ(0, ky) + 0.0075), (v) => mixC(tie, dark, 0.22 * smooth(0.004, 0.011, Math.abs(v.x)) + 0.18 * smooth(ky - 0.004, ky - 0.012, v.y)), W(['chest', 1]), 0.5);
    }
  }
  // the jacket's own collar: a band standing round the back and sides of the neck, under the shirt collar,
  // running down into the notch of the lapels (its ends bury themselves in the chest)
  if (wear !== 'blouse_skirt' && !jacketless && D < 2) {
    m.cls = 2;
    const NC = R(28, 14, 8), yb0 = fem ? 1.47 : 1.49, yt0 = fem ? 1.512 : 1.534, yF = fem ? 1.446 : 1.458;
    const band = [[], [], [], []];      // outer foot, outer roll, top edge, inner foot
    for (let i = 0; i <= NC; i++) {
      const a = lerp(Math.PI / 2 + 0.78, Math.PI * 2.5 - 0.78, i / NC), sa = Math.sin(a), ca = Math.cos(a), f = Math.max(0, sa);
      const yb = lerp(yb0, yF - 0.006, Math.pow(f, 0.8)), yt = lerp(yt0, yF + 0.012, f);
      const at = (r, y, c) => m.vert(r * ca * Math.sqrt(bw), y, -0.012 + r * 0.95 * sa, c, W(['chest', 0.8], ['neck', 0.2]), 0.82);
      band[0].push(at(0.07, yb, shade(lapel, 0.15)));
      band[1].push(at(0.0705, lerp(yb, yt, 0.6), lapel));
      band[2].push(at(0.067, yt, mixC(lapel, suit, 0.3)));
      band[3].push(at(0.0645, yb, shade(lapel, 0.45)));
    }
    const quadRow = (A, B, flip) => { for (let i = 0; i < NC; i++) { const a = A[i], b = A[i + 1], c = B[i], d = B[i + 1]; if (flip) m.I.push(a, c, b, b, c, d); else m.I.push(a, b, c, b, d, c); } };
    quadRow(band[0], band[1], true); quadRow(band[1], band[2], true); quadRow(band[2], band[3], true);
  }
  // neck: slimmer at the throat, deeper at the back where it runs up into the skull, an Adam's apple on men;
  // it darkens under the jaw and where the collar meets it
  m.cls = 1;
  const nf = fem ? 0.94 : 1;
  tube(m, { pts: [[0, 1.452, -0.014], [0, 1.624, -0.016]], rings: R(9, 4, 2), segs: R(20, 12, 8),
    rad: (t, a) => {
      const sa = Math.sin(a), rx = lerp(0.063, 0.054, smooth(0, 0.8, t)) * nf;   // a neck with some muscle in it
      if (sa < 0) return [rx, (lerp(0.0525, 0.049, smooth(0, 0.5, t)) + 0.024 * smooth(0.55, 1, t)) * nf];
      return [rx, (lerp(0.054, 0.045, smooth(0, 0.85, t)) + male * 0.0055 * gs(t - 0.5, 0.11) * gs(Math.cos(a), 0.22)) * nf];
    },
    col: (t, a) => { const sa = Math.sin(a); return shade(skin, 0.3 * smooth(0.42, 0.85, t) * smooth(-0.1, 0.7, sa) + 0.22 * smooth(0.2, 0.02, t) + 0.12 * smooth(0.55, 1, t) * smooth(0.1, -0.7, sa), 1); },
    w: (t) => W(['neck', 1 - smooth(0.55, 0.95, t)], ['head', smooth(0.55, 0.95, t)], ['chest', smooth(0.2, 0, t) * 0.5]), rough: 0.5 });

  // beard: how much of a short full beard covers a point of the head, 0 to 1. d is the angle round from the
  // front of the face (0) to the side (pi/2), dz the forward part of the point's direction from the head centre.
  // It runs from a moustache over the upper lip, along a cheek line that rises to meet the sideburns, round the
  // jaw and under the chin, and leaves the lips bare
  const beardM = !L.beard ? null : (x, y, dz, d) => {
    const top = lerp(yM + 0.018, -0.016, smooth(0.3, 1.35, d)), back = lerp(0.1, -0.17, smooth(-0.03, -0.075, y));
    let b = smooth(top + 0.005, top - 0.009, y) * smooth(back - 0.12, back + 0.03, dz);
    b *= 1 - smooth(0.027, 0.02, Math.abs(x)) * smooth(yM + 0.0102, yM + 0.0082, y) * smooth(yM - 0.0142, yM - 0.0112, y);
    return b;
  };

  // ----- the head surface: rows are denser across the face; two rows pin the line of the mouth
  m.fitSkull = [m.count, 0]; m.fitSkullI = [m.I.length, 0];
  {
    const LON = R(60, 30, 18), rowsD = [];
    // columns crowd the front of the face, and most of all the eyes, whose corners need them; the back is under hair.
    // One column runs down the middle of the face and the two halves mirror each other exactly.
    const PH = new Array(LON);
    if (D === 2) for (let j = 0; j < LON; j++) { const s = 2 * j / LON - 1; PH[j] = Math.PI / 2 + Math.PI * s * (0.34 + 0.66 * s * s); }
    else {
      const NT = 720, cdf = [0], dens = (d) => 0.35 + gs(d, 0.75) + (D === 0 ? 1.6 : 0.8) * (gs(d - 0.36, 0.16) + gs(d + 0.36, 0.16));
      for (let k = 1; k <= NT; k++) cdf.push(cdf[k - 1] + dens(Math.PI * (k - 0.5) / NT));          // from the front (d = 0) round to the back (d = pi)
      for (let j = 0; j <= LON / 2; j++) {
        const tg = cdf[NT] * j / (LON / 2); let k = 1; while (k < NT && cdf[k] < tg) k++;
        const d = j === 0 ? 0 : j === LON / 2 ? Math.PI : Math.PI * (k - 1 + clamp((tg - cdf[k - 1]) / ((cdf[k] - cdf[k - 1]) || 1), 0, 1)) / NT;
        PH[LON / 2 - j] = Math.PI / 2 - d; if (j > 0 && j < LON / 2) PH[LON / 2 + j] = Math.PI / 2 + d;
      }
      PH[0] = -Math.PI / 2;
    }
    const LAT = R(78, 26, 12);
    // rows crowd the face, from the brow to under the chin; the crown is under hair and needs few
    { const NT = 400, cdf = [0];
      for (let k = 1; k <= NT; k++) { const dy = Math.cos(Math.PI * (k - 0.5) / NT); cdf.push(cdf[k - 1] + 1 + (D === 2 ? 0.6 : 2.2) * smooth(0.5, 0.3, dy) * smooth(-0.995, -0.88, dy) + (D === 0 ? 3.2 : 0) * gs(dy - 0.04, 0.09)); }
      for (let i = 0; i <= LAT; i++) { const tg = cdf[NT] * i / LAT; let k = 1; while (k < NT && cdf[k] < tg) k++; const f = clamp((tg - cdf[k - 1]) / ((cdf[k] - cdf[k - 1]) || 1), 0, 1); rowsD.push(Math.cos(Math.PI * (k - 1 + f) / NT)); } }
    // solve for the rows whose front sits on the mouth line, just above and just below it
    const frontY = (dy) => headPoint(0, dy, Math.sqrt(Math.max(0, 1 - dy * dy))).y;
    const solve = (yy) => { let a = -0.95, b = 0.2; for (let k = 0; k < 40; k++) { const c = (a + b) / 2; if (frontY(c) > yy) b = c; else a = c; } return (a + b) / 2; };
    const mU = solve(yM + 0.0007), mD = solve(yM - 0.0007), mU2 = solve(yM + 0.0026), mD2 = solve(yM - 0.0028);
    const keep = rowsD.filter(v => Math.abs(v - mU) > 0.022 && Math.abs(v - mD) > 0.022);
    keep.push(mU, mD, mU2, mD2); keep.sort((a, b) => b - a);
    const rows = [], radR = [], rad0 = [], bmR = [], bm0 = [];
    const lum = 0.3 * skin.r + 0.59 * skin.g + 0.11 * skin.b, blush = mixC(skin, C(0xc4504a), 0.27 * lerp(0.4, 1, smooth(0.08, 0.45, lum))), lashC = mixC(hair, dark, 0.6), hairL = 0.3 * hair.r + 0.59 * hair.g + 0.11 * hair.b, paleHair = hairL > lum + 0.08, stub = paleHair ? mixC(skin, new THREE.Color(lum * 0.8, lum * 0.82, lum * 0.88), 0.35) : mixC(skin, hair, 0.18), hairDk = mixC(hair, dark, 0.15), beardSkin = mixC(skin, mixC(hair, dark, 0.1 + 0.45 * smooth(0.05, 0.5, hairL)), paleHair ? 0.6 : 0.85);
    const pt = {};
    for (const dy0 of keep) {
      const row = [], sinT = Math.sqrt(Math.max(0, 1 - dy0 * dy0));
      const mouthRow = dy0 === mU ? 1 : dy0 === mD ? -1 : 0;
      for (let j = 0; j < LON; j++) {
        const ph = PH[j];
        const dx = sinT * Math.cos(ph), dz = sinT * Math.sin(ph);
        headPoint(dx, dy0, dz, pt);
        const x = pt.x, y = pt.y, ax = Math.abs(x);
        // colour: skin, blush, lips, mouth line, lashes, stubble
        let col = skin;
        { const hm = hairM(dx, dy0, dz); if (hm > 0) col = HST === 3 && !fem ? mixC(skin, hair, smooth(0, 0.22, hm) * 0.4) : mixC(skin, hairDk, smooth(0, 0.08, hm) * 0.9); }
        if (dz > 0.2) {
          const bl = gs(ax - 0.045, 0.02) * gs(y - (yE - 0.03), 0.018) * 0.7 + gs(ax, 0.008) * gs(y - (yE - 0.04), 0.008) * 0.5;
          if (bl > 0.02) col = mixC(col, blush, Math.min(1, bl));
          // JAP-74: no stubble shadow on clean-shaven men
          if (false) { const st = smooth(yM + 0.012, yM - 0.012, y) * smooth(0.9, 0.3, Math.abs(dx)) + gs(y - (yM + 0.012), 0.006) * smooth(0.022, 0.01, ax) * 0.25; if (st > 0.05) col = mixC(col, stub, Math.min(1, st) * 0.4); }
          const lipU = gs(y - (yM + 0.0045), 0.0042) * smooth(0.021, 0.014, ax), lipD = gs(y - (yM - 0.0058), 0.005) * smooth(0.019, 0.012, ax);
          if (lipU + lipD > 0.05) col = mixC(col, lip, Math.min(1, (lipU + lipD) * 1.2));
          if (mouthRow && ax < 0.02) col = mixC(col, mouth, smooth(0.02, 0.011, ax) * 0.88);
          const ue = gs(ax - EX, 0.012) * gs(y - (yE - 0.017), 0.0065);                       // under the eyes
          if (ue > 0.02) col = shade(mixC(col, C(0x8a6070), 0.1 * ue), 0.16 * ue, 0.4);
          const nr = gs(ax, 0.012) * gs(y - (yE - 0.038), 0.012) + 0.6 * gs(ax - 0.013, 0.006) * gs(y - (yE - 0.045), 0.006);   // a warmer nose
          if (nr > 0.02) col = mixC(col, blush, Math.min(1, nr * 0.35));
          if (pt.lid > 0) col = mixC(col, lashC, pt.lid * 0.85);
          if (pt.open) col = mixC(skin, dark, 0.6);
        }
        // the underside of the jaw sits in the shadow of the face
        // beyond close-up range a beard is painted on the skin; close up it is a shell (below)
        if (beardM) { const b = beardM(x, y, dz, Math.abs(ph - Math.PI / 2)); bm0.push(b); if (b > 0.01 && D > 0) col = mixC(col, beardSkin, (paleHair ? 0.78 : 0.92) * smooth(0, 0.75, b)); }   // a grey beard on darker skin: salt and pepper, not a mask
        if (dy0 < -0.5 && dz > -0.5) col = shade(col, 0.24 * smooth(-0.55, -0.93, dy0) * smooth(-0.5, 0.1, dz), 1);
        rad0.push(Math.hypot(x, y + 0.012, pt.z0 + 0.008));
        // jaw weights: everything below the mouth line, in front of the ears
        let jw = 0;
        if (dz > -0.25 && mouthRow === 0 && y < yM - 0.0007) jw = smooth(-0.25, 0.3, dz);
        if (mouthRow === -1) jw = Math.max(jw, smooth(0.03, 0.015, ax));
        row.push(m.vert(HC[0] + x, HC[1] + y, HC[2] + pt.z, col, jw > 0.01 ? [[BI.head, 1 - jw], [BI.jaw, jw]] : [[BI.head, 1]], pt.open ? 0.3 : 0.6));
      }
      rows.push(row); radR.push(rad0.splice(0)); if (beardM) bmR.push(bm0.splice(0));
    }
    // cavity shading: where the surface sits below a blurred copy of itself (the orbits, the creases by the nose
    // and mouth, under the lip) it darkens; ridges (brow, nose, lips, cheekbones, chin) catch a little more light
    {
      const nR = radR.length;
      const blur = (src, K) => {
        const wts = []; for (let k = -K; k <= K; k++) wts.push(K + 1 - Math.abs(k));
        const tot = wts.reduce((a, b) => a + b, 0);
        const h = src.map((row) => row.map((_, j) => { let s = 0; for (let k = -K; k <= K; k++) s += wts[k + K] * row[(j + k + LON) % LON]; return s / tot; }));
        return h.map((row, i) => row.map((_, j) => { let s = 0; for (let k = -K; k <= K; k++) s += wts[k + K] * h[clamp(i + k, 0, nR - 1)][j]; return s / tot; }));
      };
      const b1 = blur(radR, R(2, 1, 1)), b2 = blur(radR, R(6, 3, 2));
      for (let i = 0; i < nR; i++) for (let j = 0; j < LON; j++) {
        const o = rows[i][j] * 3, cav = 0.55 * (b1[i][j] - radR[i][j]) + 0.6 * (b2[i][j] - radR[i][j]);
        // only on the face: at the temples and round the ears a dip in the skull is no crease, and on pale skin it read as a tan patch
        if (cav > 0) { const k = 0.44 * smooth(0.0002, 0.0042, cav) * smooth(0.2, 0.55, Math.sqrt(Math.max(0, 1 - keep[i] * keep[i])) * Math.sin(PH[j])); m.C[o] *= (1 - k) * (1 + 0.45 * k); m.C[o + 1] *= 1 - k; m.C[o + 2] *= (1 - k) * (1 - 0.3 * k); }
        else { const k = 1 + 0.08 * smooth(0.0002, 0.0035, -cav); m.C[o] *= k; m.C[o + 1] *= k; m.C[o + 2] *= k; }
      }
    }
    // caps at the poles
    const n = rows.length;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < LON; j++) { const a = rows[i][j], b = rows[i][(j + 1) % LON], c = rows[i + 1][j], d = rows[i + 1][(j + 1) % LON]; m.I.push(a, b, c, b, d, c); }

    m.fitSkull[1] = m.count; m.fitSkullI[1] = m.I.length;
    // beard, close up: a shell along the head's own rows, as built, but on finer columns than the head's, so the
    // cheek line is smooth. It runs on under the skin past its edge, so it comes out of the skin along a smooth
    // line with the skin's colour, and it carries the same weights as the skin, so it moves with the jaw
    if (beardM && D === 0) {
      const K = 44, NK = 2 * K + 1, dPh = 1.75 / K, Cc = m.C, P = m.P, Q = [];
      const hl = 0.3 * hair.r + 0.59 * hair.g + 0.11 * hair.b, bc = mixC(hair, dark, 0.1 + 0.45 * smooth(0.05, 0.5, hl));
      for (let i = 0; i < n; i++) {
        const q = new Array(NK).fill(null), dy0 = keep[i], sinT = Math.sqrt(Math.max(0, 1 - dy0 * dy0));
        // only near where the head's own grid found beard
        let lo = Infinity, hi = -Infinity;
        for (let j = 0; j < LON; j++) if (bmR[i][j] > 0 || (i > 0 && bmR[i - 1][j] > 0) || (i < n - 1 && bmR[i + 1][j] > 0)) { lo = Math.min(lo, PH[Math.max(0, j - 1)]); hi = Math.max(hi, PH[Math.min(LON - 1, j + 1)]); }
        let j = 0;
        for (let k = 0; k < NK && lo <= hi; k++) {
          const ph = Math.PI / 2 + (k - K) * dPh; if (ph < lo || ph > hi) continue;
          while (j < LON - 2 && PH[j + 1] <= ph) j++;
          const f = clamp((ph - PH[j]) / (PH[j + 1] - PH[j]), 0, 1), va = rows[i][j] * 3, vb = rows[i][j + 1] * 3;
          const x = lerp(P[va], P[vb], f) - HC[0], y = lerp(P[va + 1], P[vb + 1], f) - HC[1], z = lerp(P[va + 2], P[vb + 2], f) - HC[2], dz = sinT * Math.sin(ph);
          q[k] = { x, y, z, dz, ph, f, va, vb, b: beardM(x, y, dz, Math.abs(k - K) * dPh) };
        }
        Q.push(q);
      }
      const BV = Q.map(() => new Array(NK).fill(-1));
      for (let i = 0; i < n; i++) {
        const dy0 = keep[i], under = dy0 < -0.5 ? 0.2 * smooth(-0.55, -0.93, dy0) : 0;
        for (let k = 0; k < NK; k++) {
          const q = Q[i][k]; if (!q) continue;
          let near = false;                          // beard here or in the next cell round
          for (let di = -1; di <= 1 && !near; di++) for (let dk = -1; dk <= 1; dk++) { const r = Q[i + di]?.[k + dk]; if (r && r.b > 0.02) { near = true; break; } }
          if (!near) continue;
          const { x, y, z, dz, ph, b, f, va, vb } = q;
          const pep = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453, sp = (pep - Math.floor(pep)) - 0.5;      // salt and pepper
          const bk = hl > 0.25 ? mixC(bc, sp > 0 ? hair : dark, Math.abs(sp) * 0.16) : shade(bc, -0.08 * sp);
          const col = mixC(new THREE.Color(lerp(Cc[va], Cc[vb], f), lerp(Cc[va + 1], Cc[vb + 1], f), lerp(Cc[va + 2], Cc[vb + 2], f)), shade(bk, under), smooth(0.2, 0.92, b));
          // the skin's jaw weights (the rows on the line of the mouth have their own)
          const jw = dy0 === mU ? 0 : dy0 === mD ? smooth(0.03, 0.015, Math.abs(x)) : dz > -0.25 && y < yM - 0.0007 ? smooth(-0.25, 0.3, dz) : 0;
          // under the skin at the edge, out of it from about b = 0.3, 3 mm proud where it is full
          const len = Math.hypot(x, y + 0.02, z) || 1, off = -0.001 + 0.0042 * smooth(0.08, 0.92, b);
          BV[i][k] = m.vert(HC[0] + x + x / len * off, HC[1] + y + (y + 0.02) / len * off, HC[2] + z + z / len * off, col, jw > 0.01 ? [[BI.head, 1 - jw], [BI.jaw, jw]] : [[BI.head, 1]], 2.85, ph * 1.4);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < NK - 1; k++) {
        const a = BV[i][k], b = BV[i][k + 1], c = BV[i + 1][k], d = BV[i + 1][k + 1];
        if (a >= 0 && b >= 0 && c >= 0) m.I.push(a, b, c);
        if (b >= 0 && d >= 0 && c >= 0) m.I.push(b, d, c);
      }
    }
  }
  // the inside of the mouth, seen when the jaw drops
  m.cls = 0;
  if (D === 0) {
    const cav = new THREE.SphereGeometry(0.016, 12, 8), cy = HC[1] + yM - 0.003, cz = faceZ(0, HC[1] + yM) - 0.02, cp = cav.attributes.position;
    cav.scale(1.05, 0.72, 0.6);
    // kept just inside the face everywhere
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.min(cp.getZ(i), faceZ(cp.getX(i), cy + cp.getY(i)) - 0.0025 - cz));
    // its upper half moves with the head and its lower half with the jaw, as the lips do, so it keeps clear of them
    m.geo(cav, new THREE.Matrix4().makeTranslation(0, cy, cz), mouth, (v) => { const jw = smooth(HC[1] + yM + 0.004, HC[1] + yM - 0.004, v.y); return W(['head', 1 - jw], ['jaw', jw]); }, 0.6);
  }
  // eyeballs (pole forward so the iris is round), upper lids for blinking, brows
  const lashC0 = mixC(hair, dark, 0.6);
  const sclera = C(0xebe5dc), scleraSh = C(0xb3a497), irisIn = mixC(eye, C(0xc79a5a), 0.18), irisD = mixC(eye, dark, 0.45);
  for (const [k, s] of [[0, 1], [1, -1]]) {
    const e = eyeC[k], c = [HC[0] + e[0], HC[1] + e[1], HC[2] + e[2]];
    const g = new THREE.SphereGeometry(ER, R(22, 10, 6), R(14, 7, 4)); g.rotateX(Math.PI / 2);
    m.cls = 0;
    // pupil, an iris lighter by the pupil with a dark rim, and a white shadowed under the upper lid and pinker at the corners
    m.geo(g, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]), (v) => {
      const a = Math.acos(clamp((v.z - c[2]) / ER, -1, 1));
      if (a < 0.2) return dark;
      if (a < 0.5) return a < 0.42 ? mixC(irisIn, eye, smooth(0.2, 0.38, a)) : irisD;
      // the white is shadowed by the upper lid, and round the sides of the eye by the orbit, and pinker at the corners
      const top = smooth(-0.1, 0.75, (v.y - c[1]) / ER);
      return shade(mixC(mixC(sclera, C(0xd8b0a0), 0.45 * smooth(0.95, 1.35, a)), scleraSh, 0.42 * top), 0.45 * smooth(0.6, 1.4, a), 0.5);
    }, W([s > 0 ? 'eyeL' : 'eyeR', 1]), 0.08);
    const lid = new THREE.SphereGeometry(ER + 0.0011, R(18, 8, 6), R(7, 3, 2), 0, Math.PI * 2, 0, Math.PI * 0.5);
    m.cls = 1;
    if (D < 2) m.geo(lid, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]), (v) => (v.y - c[1] < 0.0025 && v.z > c[2] ? lashC0 : skin), W([s > 0 ? 'lidL' : 'lidR', 1]), 0.5);
    // brow: an arched band on the ridge, dense along its middle, soft at its edges and thinner toward the tail
    m.cls = 0;
    const bw0 = 0.0066 + 0.0022 * male, segs = R(9, 4, 3), ids = [], soft = mixC(browC, skin, 0.62);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, x = s * lerp(0.0105, 0.055, t), y = yE + 0.0185 + (L.browH - 1) * 0.02 + 0.0058 * Math.sin(Math.PI * Math.min(1, t * 1.22)) - 0.0032 * t;
      const th2 = bw0 * (t < 0.3 ? lerp(0.85, 1.05, t / 0.3) : lerp(1.05, 0.35, (t - 0.3) / 0.7));
      const core = mixC(browC, skin, 0.3 * smooth(0.25, 0, t) + 0.15 * smooth(0.7, 1, t));
      for (const [dy2, cc] of [[th2 * 0.62, soft], [th2 * 0.05, core], [-th2 * 0.5, soft]]) { const q = surf(x, y + dy2); ids.push(m.vert(HC[0] + q.x, HC[1] + q.y, HC[2] + q.z + 0.0011, cc, [[BI.head, 1]], 0.9)); }
    }
    for (let i = 0; i < segs; i++) for (let q = 0; q < 2; q++) {
      const a = ids[i * 3 + q], b = ids[i * 3 + q + 1], c2 = ids[i * 3 + 3 + q], d = ids[i * 3 + 3 + q + 1];
      if (s > 0) m.I.push(a, b, c2, b, d, c2); else m.I.push(a, c2, b, b, c2, d);
    }
  }
  // ears: a rolled rim (helix) around a hollow bowl (concha), a soft lobe and a small tragus in front,
  // standing out from the side of the head toward the back, with a thinner back face toward the skull
  m.cls = 1;
  if (!FALL) {
    const NR = R(7, 4, 2), NS = R(22, 12, 8), earC = mixC(skin, C(0xc06050), 0.1);
    const eh = 0.03, ewb = 0.0175, ey0 = yE - 0.016, ez0 = -0.004;          // head-local: half height, half depth, front edge
    const headX = (y, z) => { const dy = clamp(y / HY, -0.99, 0.99), dz = spow(clamp(z / HZb, -0.99, 0.99), 1 / 0.9); return HX * Math.pow(Math.max(0.0001, 1 - dy * dy - dz * dz), 0.45); };
    const pv = (id) => [m.P[id * 3], m.P[id * 3 + 1], m.P[id * 3 + 2]];
    const sheet = (rings, want) => {
      const a = pv(rings[1][0]), b = pv(rings[1][1]), c = pv(rings[2][0]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const flip = (u[1] * v[2] - u[2] * v[1]) * want < 0;
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < NS; j++) {
        const p0 = rings[i][j], p1 = rings[i][(j + 1) % NS], p2 = rings[i + 1][j], p3 = rings[i + 1][(j + 1) % NS];
        if (flip) m.I.push(p0, p2, p1, p1, p2, p3); else m.I.push(p0, p1, p2, p1, p3, p2);
      }
    };
    for (const s of [1, -1]) {
      const front = [], back = [];
      for (let i = 0; i <= NR; i++) {
        const rho = i / NR, rf = [], rb = [];
        for (let j = 0; j < NS; j++) {
          const ph = j / NS * Math.PI * 2, cp = Math.cos(ph), sp = Math.sin(ph);
          const lobe = smooth(-0.35, -0.95, sp);                               // narrower and thicker at the bottom
          const b = ewb * (1 + rho * cp * (1 - 0.3 * lobe)), u = eh * rho * sp * (sp < 0 ? 0.92 : 1);
          const rimM = smooth(-0.75, -0.35, cp) * (1 - 0.85 * lobe);           // the rim runs from the top front, round the back, to the lobe
          const bowl = smooth(1, 0.25, Math.hypot((b - 0.62 * ewb) / (0.56 * ewb), (u + 0.16 * eh) / (0.46 * eh)));
          const trag = gs((b - 0.1 * ewb) / (0.22 * ewb), 1) * gs((u + 0.14 * eh) / (0.2 * eh), 1);
          let h = 0.34 * b + 0.0038 * gs(rho - 0.9, 0.085) * rimM - 0.0016 * gs(rho - 0.72, 0.07) * rimM
            + 0.0021 * gs(rho - 0.52, 0.08) * smooth(-0.4, 0.2, cp) * smooth(-0.6, -0.1, sp) - 0.0052 * bowl + 0.003 * trag + 0.0016 * lobe;
          h = Math.max(h, 0.0016 * smooth(0, 0.3, rho));
          const yy = ey0 + u, zz = ez0 - b - 0.22 * u, hx = headX(yy, zz) - 0.0012;
          let col = earC;
          col = shade(col, 0.4 * bowl * (1 - trag) + 0.22 * gs(rho - 0.72, 0.07) * rimM, 1);
          rf.push(m.vert(HC[0] + s * (hx + h), HC[1] + yy, HC[2] + zz, col, [[BI.head, 1]], 0.55));
          if (i < NR) { const hb = Math.max(0, h - 0.0028 - 0.0018 * lobe); rb.push(m.vert(HC[0] + s * (hx + hb), HC[1] + yy, HC[2] + zz, shade(earC, 0.16 * smooth(0.6, 0, rho), 1), [[BI.head, 1]], 0.55)); }
        }
        front.push(rf); if (i < NR) back.push(rb);
      }
      back.push(front[NR]);                                                    // the two faces share the rim
      sheet(front, s); sheet(back, -s);
    }
  }

  // hair
  m.fitHairV = [m.count, 0]; m.fitHairI = [m.I.length, 0];
  {
    // styles follow the original list: 0 short back and sides, 1 side parting, 2 pinned up, 3 thinning, 4 long, 5 cropped curls, 6 swept back
    const st = L.style, fem2 = fem;
    // thickness at the sides, on top and at the back (metres); women carry more everywhere
    let [tS, tT, tB] = [[0.0016, 0.0055, 0.002], [0.0024, 0.0085, 0.003], [0.003, 0.007, 0.004], [0.0012, 0.0012, 0.0016], [0.005, 0.008, 0.006], [0.004, 0.009, 0.005], [0.0026, 0.0105, 0.0032]][st] ?? [0.0024, 0.008, 0.003];
    if (fem2 && st === 3) { tS = 0.0028; tT = 0.0055; tB = 0.0034; hair = mixC(hair, skin, 0.2); }   // a fine crop
    else if (fem2) { tS = Math.max(tS, 0.0045); tT = Math.max(tT, 0.008); tB = Math.max(tB, 0.006); }
    // long hair and bobs: the front edge (radians from the face), and where the fall leaves the cap: exactly on its middle row
    const th0 = BOB ? 1.2 : fem2 ? 1.12 : 1.2, dyTop = Math.cos(0.41 * Math.PI);
    const LAT = R(36, 18, 10), LON = R(60, 30, 16);
    const rowsH = [], hp = {}, edgeC = mixC(skin, mixC(hair, dark, 0.15), 0.4);
    // a point on the cap: sunk under the scalp outside the hairline, so the visible edge is the smooth crossing line
    const capAt = (dx, dy, dz, extra = 0, ph = 0, th = 0, full = false) => {
      const hm = hairM(dx, dy, dz);
      let tk = lerp(lerp(tS, tB, smooth(0.05, -0.55, dz)), tT, smooth(0.3, 0.85, dy));
      if (st === 6) tk += 0.0045 * smooth(0.1, 0.65, dz) * smooth(0.45, 0.85, dy);              // swept back: lift at the front
      if (st === 1) tk += 0.0035 * smooth(0.3, -0.5, dx) * smooth(0.4, 0.9, dy);                // parting: volume combed across
      if (st === 5) tk += 0.0028 * (0.5 + 0.5 * Math.sin(ph * 23 + Math.sin(th * 9) * 2) * Math.sin(th * 21 + ph * 5));
      headPoint(dx, dy, dz, hp);
      // thin hair rises out of the scalp at a shallower angle, so its edge shades softly
      const hl = Math.hypot(hp.x, hp.y + 0.01, hp.z) || 1, off = (full ? tk + 0.0004 : lerp(st === 3 && !fem2 ? -0.0014 : -0.0038, tk + 0.0004, smooth(-0.09, 0.13, hm))) + extra;
      return [HC[0] + hp.x + hp.x / hl * off, HC[1] + hp.y + (hp.y + 0.01) / hl * off, HC[2] + hp.z + hp.z / hl * off, hm];
    };
    for (let i = 0; i <= LAT; i++) {
      const th = i / LAT * Math.PI * 0.82, row = [];
      for (let j = 0; j <= LON; j++) {
        const ph = j / LON * Math.PI * 2;
        const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
        const [x, y, z, hm] = capAt(dx, dy, dz, 0, ph, th);
        const streak = 0.94 + 0.06 * Math.sin(ph * 31 + th * 4) * Math.sin(ph * 9 - th * 13);
        const thin = st === 3 && !fem2, tone = mixC(thin ? mixC(skin, hair, 0.25) : edgeC, mixC(hair, dark, 0.12 * (1 - smooth(0.2, 0.9, dy))), smooth(-0.05, thin ? 0.22 : 0.1, hm)).multiplyScalar(streak);   // thins out at the hairline
        const strand = FALL ? (Math.PI - ((Math.atan2(dx, dz) + 2 * Math.PI) % (2 * Math.PI))) * 0.95 : Math.atan2(dx, dy + 0.75);
        // under the fall of hair the cap is not needed
        const under = FALL && i > LAT / 2 && Math.atan2(Math.abs(dx), dz) > th0 + 0.05;
        row.push({ v: m.vert(x, y, z, tone, [[BI.head, 1]], 2.6, strand), keep: hm > -0.17 && !under, under });
      }
      rowsH.push(row);
    }
    for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) {
      const a = rowsH[i][j], b = rowsH[i][j + 1], c = rowsH[i + 1][j], d = rowsH[i + 1][j + 1];
      if (a.keep && b.keep && c.keep) m.I.push(a.v, b.v, c.v); if (b.keep && d.keep && c.keep) m.I.push(b.v, d.v, c.v);
    }
    // long hair: it follows the cap down to the widest part of the head, then falls straight, framing the face,
    // and settles over the shoulders and the upper back; thick in the middle, thin at its front edges and its ends
    if (FALL) {
      const bottom = BOB ? (st === 0 ? 1.566 : 1.535) : st === 4 ? (fem2 ? 1.36 : 1.47) : 1.42, Th = BOB ? 0.008 : fem2 ? 0.012 : 0.009, zc = -0.01;
      const NA = R(34, 16, 8), NT = R(4, 2, 1), NB = R(14, 8, 4), N = NT + NB;
      const th1 = BOB ? th0 + 0.2 : 2.15;                                  // the front edge at the ends
      const bodyR = (th, y) => {                                           // the neck and collar, then the shoulders and back, round the axis
        let r = 0.075;
        if (y < y1 + 0.01) { const [rx0, rz0] = profAt(Math.min(y, y1)), rx = rx0 * bw + 0.012, rz = rz0 * Math.sqrt(bw) + 0.012, sx = Math.abs(Math.sin(th)), cz = Math.abs(Math.cos(th));
          r = Math.max(r, 1 / Math.pow(Math.pow(sx / rx, TEX) + Math.pow(cz / rz, TEX), 1 / TEX)); }
        return r;
      };
      const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(a, b, h) + k * h * (1 - h); };
      const inner = shade(hair, 0.35), loops = [];
      for (let iv = 0; iv <= N; iv++) {
        const top = iv <= NT, u = top ? 0 : (iv - NT) / NB, dyR = top ? lerp(dyTop, -0.06, iv / NT) : -0.06;
        const thE = lerp(th0, th1, smooth(0.05, 0.75, u)), tipK = smooth(0.75, 1, u);
        const outR = [], inR = [];
        for (let ia = 0; ia <= NA; ia++) {
          const f = ia / NA, th = lerp(thE, 2 * Math.PI - thE, f), sT = Math.sqrt(1 - dyR * dyR);
          const edge = smooth(0, 0.16, Math.min(f, 1 - f));
          // on the cap's row where it leaves it; along its front edge it lies close to the cap
          const [cx, cy, cz] = capAt(sT * Math.sin(th), dyR, sT * Math.cos(th), 0.0003 + (top ? 0.0011 * smooth(0, 1, iv / NT) : 0.0011) * edge, 0, 0, true);
          let x = cx, y = cy, z = cz;
          if (!top) {
            y = lerp(cy, bottom, Math.pow(u, 1.15)) - 0.012 * tipK * gs(f - 0.5, 0.3);   // the ends fall a little longer at the back
            const ang = Math.atan2(x, z - zc), R0 = Math.hypot(x, z - zc) * (1 + 0.05 * smooth(0, 0.35, u) - 0.06 * tipK);
            const Rr = smax(R0, bodyR(ang, y) + Th, 0.02);
            x = Math.sin(ang) * Rr; z = zc + Math.cos(ang) * Rr;
          }
          const t = Th * (top ? (iv ? lerp(0.45, 1, iv / NT) : 0) : 1) * (0.1 + 0.9 * edge) * (1 - 0.8 * tipK);   // closed along the top
          const ang = Math.atan2(x, z - zc), wH = smooth(1.49, 1.62, y), wC = smooth(1.5, 1.38, y), wN = Math.max(0, 1 - wH - wC);
          const str = (Math.PI - th) * 0.95;
          const wts = [[BI.head, wH], [BI.neck, wN], [BI.chest, wC]].filter((q) => q[1] > 0.001);
          const streak = 0.95 + 0.05 * Math.sin(th * 37) * Math.sin(th * 11 + u * 3);
          const crown = 0.12 * (1 - smooth(0.2, 0.9, dyTop)) * (1 - smooth(0, 0.45, u));
          outR.push(m.vert(x, y, z, mixC(hair, dark, crown).multiplyScalar(streak), wts, 2.6, str));
          inR.push(m.vert(x - Math.sin(ang) * t, y + 0.0015 * (1 - edge), z - Math.cos(ang) * t, inner, wts, 2.6, str));
        }
        loops.push(outR.concat(inR.reverse()));
      }
      // stitch the loops; wind the outer face away from the axis
      const L2 = loops[0].length, P = (id) => [m.P[id * 3], m.P[id * 3 + 1], m.P[id * 3 + 2]];
      const q0 = P(loops[NT + 1][NA >> 1]), q1 = P(loops[NT + 1][(NA >> 1) + 1]), q2 = P(loops[NT + 2][NA >> 1]);
      const nrm = [(q1[1] - q0[1]) * (q2[2] - q0[2]) - (q1[2] - q0[2]) * (q2[1] - q0[1]), 0, (q1[0] - q0[0]) * (q2[1] - q0[1]) - (q1[1] - q0[1]) * (q2[0] - q0[0])];
      const flip = nrm[0] * q0[0] + nrm[2] * (q0[2] - zc) < 0;
      for (let iv = 0; iv < N; iv++) for (let k = 0; k < L2; k++) {
        const a = loops[iv][k], b = loops[iv][(k + 1) % L2], c = loops[iv + 1][k], d = loops[iv + 1][(k + 1) % L2];
        if (flip) m.I.push(a, c, b, b, c, d); else m.I.push(a, b, c, b, d, c);
      }
    }
    if (fem2 && st === 2) { const g = new THREE.SphereGeometry(0.045, R(12, 7, 5), R(10, 5, 4)); m.geo(g, new THREE.Matrix4().makeTranslation(0, 1.735, -0.1), hair, W(['head', 1]), 2.6, (v) => v.x * 12 + v.y * 4); }
  }
  m.fitHairV[1] = m.count; m.fitHairI[1] = m.I.length;
  // a peaked cap (uniform): a band round the head just above the brows, a crown that flares out over it to a flat top
  // a little higher at the front, a glossy black peak that follows the band and slopes down over the eyes, and a
  // brass badge on the band. Coloured as the tunic, the band in the facing colour.
  tag('hat');
  m.fitHats = [];
  const militaryHatStart = m.count;
  const ARMYU = L.uniform === 4 || L.uniform === 11, ARMY_SOV = ARMYU && ((L.armyRank | 0) === 30 || (L.armyRank | 0) === 20 || (!(L.armyRank | 0) && L.eggs));   // JAP-83: O-12 King / Sovereign keeps the established Sovereign cover
  const ARMY_OFF = (L.armyRank | 0) >= 11;
  if ((L.hat === 1 || UNI) && !L.bare && L.uniform !== 8 && (L.uniform !== 11 || true)) {   // JAP-68: look[35] = No Cover / Barehead; JAP-83: Army fatigues wear the billed service cover too   // JAP-68: look[35] = No Cover / Barehead, so a dress uniform can be worn without its peaked cover
    const NA = R(30, 18, 10), cz = HC[2] - 0.004, rx = 0.09, rz = 0.112, yb0 = HC[1] + 0.052, yb1 = yb0 + 0.044;
    const armySvcCover = L.uniform === 11 && !ARMY_SOV, blackCover = !armySvcCover && (ARMY_SOV || L.uniform === 4 || L.uniform === 7);   // JAP-83: black bill, green cloth crown and band
    const crown = armySvcCover ? C(0x3f5230) : blackCover ? C(0x16151a) : C(UNI ? UNI.cap : (L.hatC ?? L.suit)), band = armySvcCover ? C(0x33452a) : blackCover ? C(0x0e0d10) : C(UNI ? UNI.band : (L.hatBand ?? 0x3b2257)), peak = C(0x0d0d0f), badge = armySvcCover || ARMY_SOV ? (ARMY_OFF || ARMY_SOV ? C(0xdcb54c) : C(0x0c0c0d)) : C(0xc19a45), w = W(['head', 1]);
    const ring = (rxa, rza, ya, rxb, rzb, yb, col, rough, lift = 0) => {   // a strip between two ellipses, normals outward
      const a0 = m.count;
      for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), up = lift * Math.max(0, sn);
        m.vert(rxa * c, ya, cz + rza * sn, col, w, rough); m.vert(rxb * c, yb + up, cz + rzb * sn, col, w, rough); }
      for (let i = 0; i < NA; i++) { const a = a0 + i * 2, b = a + 1, c2 = a + 2, d = a + 3; m.I.push(a, b, c2, b, d, c2); }
    };
    m.cls = 2;
    ring(rx, rz, yb0, rx, rz, yb1, band, 0.85);                                   // the band
    ring(rx, rz, yb1, rx + 0.028, rz + 0.028, yb1 + 0.036, crown, 0.8, 0.012);   // the crown, flaring out
    { const c0 = m.count; m.vert(0, yb1 + 0.04, cz + 0.008, crown, w, 0.8);       // its top
      for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2; m.vert((rx + 0.028) * Math.cos(t), yb1 + 0.036 + 0.012 * Math.max(0, Math.sin(t)), cz + (rz + 0.028) * Math.sin(t), crown, w, 0.8); }
      for (let i = 0; i < NA; i++) m.I.push(c0, c0 + 2 + i, c0 + 1 + i); }
    // the peak: from the front half of the band out and down, top and underside
    m.cls = 0;
    { const NU = R(16, 10, 6), NV = 3, th = 0.004, drop = 0.022;
      for (const side of [0, 1]) {
        const p0 = m.count;
        for (let i = 0; i <= NU; i++) { const t = i / NU * Math.PI, c = Math.cos(t), sn = Math.sin(t);
          for (let j = 0; j <= NV; j++) { const s2 = j / NV, ext = s2 * (0.058 * sn + 0.006);
            m.vert((rx + 0.008 * s2) * c, yb0 + 0.002 - s2 * drop * (0.4 + 0.6 * sn) - side * th, cz + (rz + ext) * sn + ext * 0.1 * (1 - sn), peak, w, 0.25); } }
        for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = p0 + i * (NV + 1) + j, b = a + NV + 1, c2 = a + 1, d = b + 1;
          if (side === 0) m.I.push(a, b, c2, b, d, c2); else m.I.push(a, c2, b, b, c2, d); }
      } }
    {
      const by = (yb0 + yb1) / 2, bz = cz + rz + 0.003;
      if (UNI && L.eggs && D < 2) {
        // Sovereign VII Cover Crest: dark navy & gold oval backing with crisp raised gold Roman numeral V I I (V as in Victor)
        const rim = new THREE.CircleGeometry(0.017, 14); rim.scale(1.18, 1.05, 1);
        m.geo(rim, new THREE.Matrix4().makeTranslation(0, by, bz), C(0xe8c454), w, 0.22);
        const fld = new THREE.CircleGeometry(0.0145, 14); fld.scale(1.15, 1.02, 1);
        m.geo(fld, new THREE.Matrix4().makeTranslation(0, by, bz + 0.0012), C(0x111829), w, 0.45);
        const gCol = C(0xfff0b0), vz = bz + 0.0028;
        // 'V' — two cleanly angled strokes meeting at a sharp bottom apex (unmistakably the letter V)
        const vL = new THREE.BoxGeometry(0.0026, 0.0145, 0.0022);
        m.geo(vL, new THREE.Matrix4().makeTranslation(-0.0076, by, vz).multiply(new THREE.Matrix4().makeRotationZ(0.28)), gCol, w, 0.18);
        const vR = new THREE.BoxGeometry(0.0026, 0.0145, 0.0022);
        m.geo(vR, new THREE.Matrix4().makeTranslation(-0.0036, by, vz).multiply(new THREE.Matrix4().makeRotationZ(-0.28)), gCol, w, 0.18);
        // 'I' and 'I' with crisp top/bottom serifs
        for (const ix of [0.0032, 0.0086]) {
          m.geo(new THREE.BoxGeometry(0.0025, 0.014, 0.0022), new THREE.Matrix4().makeTranslation(ix, by, vz), gCol, w, 0.18);
          for (const sy of [-0.0065, 0.0065]) m.geo(new THREE.BoxGeometry(0.0046, 0.0018, 0.0022), new THREE.Matrix4().makeTranslation(ix, by + sy, vz), gCol, w, 0.18);
        }
      } else {
        const g = new THREE.CircleGeometry(0.012, R(12, 8, 6)); g.scale(1, 1.2, 1); m.geo(g, new THREE.Matrix4().makeTranslation(0, by, bz), badge, w, 0.3);
      }
    }
    // Commander-in-Chief "scrambled eggs": gold oak-leaf embroidery along the visor, either side of the badge strap,
    // for a head of state who served (look[31]); the golden laurel, worn round the brow below, sits clear of it
    if (UNI && L.eggs && D < 2) {
      const egg = C(0xdcb048), eggD = C(0xa07c22);
      for (const sd2 of [1, -1]) for (let k = 0; k < 5; k++) {
        const a = 0.2 + k * 0.2, c = Math.cos(a), sn = Math.sin(a), ext = 0.02 + 0.03 * sn;
        const x = sd2 * (rx + 0.008) * c, z = cz + (rz + ext) * sn + ext * 0.1 * (1 - sn), y = yb0 + 0.004 - 0.38 * 0.022 * (0.4 + 0.6 * sn);
        const g = new THREE.SphereGeometry(0.0062, 6, 4); g.scale(1.5, 0.28, 0.7);
        g.rotateY(sd2 * (Math.PI / 2 - a) + sd2 * 0.5);
        m.geo(g, new THREE.Matrix4().makeTranslation(x, y, z), k % 2 ? egg : eggD, w, 0.3);
      }
      // a gold chin strap across the band's lower edge, held by two gilt buttons
      for (const sd2 of [1, -1]) { const g = new THREE.SphereGeometry(0.0042, 6, 4); m.geo(g, new THREE.Matrix4().makeTranslation(sd2 * rx * 0.93, yb0 + 0.006, cz + rz * 0.42), egg, w, 0.25); }
    }
  } else if (L.uniform === 8 && !L.bare) {   // (JAP-83: Army fatigues now wear the billed service cover above)   // (Army fatigues wear the same field cap / patrol cap)
    // the field cap worn with drill order: a soft cap, long from front to back, its two sides rising from the brim to a
    // crease along the top and peaking a little at front and back, worn tilted to the right with the brass badge on the
    // left front. Its sides are rounded, so the hair stays under them.
    const capC = C(UNI.cap), crease = mixC(capC, dark, 0.3), w = W(['head', 1]), cz = HC[2] + 0.004;
    const yb = HC[1] + 0.06, top = HC[1] + 0.128, rx = 0.084, rz = 0.122, NU = R(18, 10, 6), NV = R(6, 4, 3), tilt = -0.13;
    const put = (x, y, z, col) => { const c = Math.cos(tilt), sn = Math.sin(tilt), yy = y - yb; return m.vert(x * c - yy * sn - 0.006, yb + x * sn + yy * c, z, col, w, 0.86); };
    m.cls = 2;
    for (const side of [1, -1]) {
      const p0 = m.count;
      for (let i = 0; i <= NU; i++) {
        const t = i / NU, z = cz + (t * 2 - 1) * rz, edge = Math.sqrt(Math.max(0, 1 - Math.pow((z - cz) / rz, 2))), ridge = top + 0.012 * Math.pow(Math.abs(t * 2 - 1), 3);
        for (let j = 0; j <= NV; j++) {
          const v = j / NV, a = v * Math.PI / 2;   // from the brim (v 0) round to the crease (v 1)
          const x = side * (rx * edge * Math.cos(a) + 0.0035 * v), y = lerp(yb, ridge, Math.sin(a));
          put(x, y, z, v > 0.92 ? crease : capC);
        }
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = p0 + i * (NV + 1) + j, b = a + NV + 1, c2 = a + 1, d = b + 1;
        if (side > 0) m.I.push(a, c2, b, b, c2, d); else m.I.push(a, b, c2, b, d, c2); }   // faced outward
    }
    // the turned-up curtain round the brim, a shade darker, and the badge
    { const p0 = m.count;
      for (let i = 0; i <= NU * 2; i++) { const t = i / (NU * 2) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        put(rx * 1.02 * c, yb - 0.002, cz + rz * 1.01 * sn, mixC(capC, dark, 0.14)); put(rx * 1.03 * c, yb + 0.02, cz + rz * 1.015 * sn, mixC(capC, dark, 0.14)); }
      for (let i = 0; i < NU * 2; i++) { const a = p0 + i * 2, b = a + 1, c2 = a + 2, d = a + 3; m.I.push(a, b, c2, b, d, c2); } }
    if (D < 2) { const bz = cz + rz * 0.62, bx = rx * 0.78, by = yb + 0.03, g = new THREE.CircleGeometry(0.0085, 10);
      const c = Math.cos(tilt), sn = Math.sin(tilt), yy = by - yb;
      m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(bx * c - yy * sn - 0.006 + 0.004, yb + bx * sn + yy * c, bz).multiply(new THREE.Matrix4().makeRotationY(0.95)), C(0xc19a45), w, 0.3); m.cls = 2; }
  }
  if (m.count > militaryHatStart) {
    const field = L.uniform === 8;
    const spec = field
      ? hatSpec('field', HC[2] + 0.004, 0.084, 0.122, HC[1] + 0.06, 0.060)
      : hatSpec('peaked', HC[2] - 0.004, 0.09, 0.112, HC[1] + 0.052, 0.080);
    m.fitHats.push({ ...spec, v0: militaryHatStart, v1: m.count });
  }
  // other hats, each a people's own: 2 a tall fur cap, 3 a soft felt hat with a wide brim and a dished crown, 4 a
  // knitted cap with a turned-up cuff, 5 a flat round cap on a gilt band, 6 a flat-crowned black hat with a narrow brim;
  // and from the hatter and the regalia: 7 a silk top hat, 8 a bowler, 9 a wreath of gilt laurel, 10 a crown
  const civilianHatStart = m.count;
  if (L.hat >= 2 && L.hat <= 10) {
    const NA = R(32, 18, 10), cz = HC[2] - 0.004, w = W(['head', 1]), rx = 0.094, rz = 0.116, yb0 = HC[1] + 0.048;
    const col = C(L.hatC ?? [0, 0, 0x2b2118, 0x4a3828, 0x2a3346, 0x6a1a22, 0x141414, 0x121214, 0x1c1815, 0xd8b04a, 0xdcb048][L.hat]), band = C(L.hatBand ?? [0, 0, 0x2b2118, 0x1a1410, 0x2a3346, 0xb08d40, 0x141414, 0x09090a, 0x0e0c0a, 0x9a7424, 0x7a1020][L.hat]);
    const cf = (c, t, y) => (typeof c === 'function' ? c(t, y) : c);
    // a strip between two ellipses, normals outward; colours may vary round it
    const ring = (rxa, rza, ya, rxb, rzb, yb, ca, cb, rough) => {
      const a0 = m.count;
      for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        m.vert(rxa * c, ya, cz + rza * sn, cf(ca, t, ya), w, rough); m.vert(rxb * c, yb, cz + rzb * sn, cf(cb ?? ca, t, yb), w, rough); }
      for (let i = 0; i < NA; i++) { const a = a0 + i * 2; m.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    };
    // a top: a fan to a centre a little raised (or dished, if dome is negative)
    const top = (rxa, rza, y, c0, rough, dome = 0) => {
      const k0 = m.count; m.vert(0, y + dome, cz, cf(c0, 0, y), w, rough);
      for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2; m.vert(rxa * Math.cos(t), y, cz + rza * Math.sin(t), cf(c0, t, y), w, rough); }
      for (let i = 0; i < NA; i++) m.I.push(k0, k0 + 2 + i, k0 + 1 + i);
    };
    m.cls = 2;
    if (L.hat === 2) {   // fur: a tall drum, a little fuller at the middle, the pile catching the light in streaks
      const fur = (t, y) => mixC(col, C(0x000000), 0.2 * (0.5 + 0.5 * Math.sin(t * 41 + y * 160)) * (0.6 + 0.4 * Math.sin(t * 7)));
      const r0 = 0.016, h = 0.12;
      ring(rx + r0, rz + r0, yb0 - 0.012, rx + r0 + 0.008, rz + r0 + 0.008, yb0 + h * 0.45, (t, y) => mixC(fur(t, y), C(0x000000), 0.14), fur, 0.98);
      ring(rx + r0 + 0.008, rz + r0 + 0.008, yb0 + h * 0.45, rx + r0 + 0.004, rz + r0 + 0.004, yb0 + h, fur, fur, 0.98);
      top(rx + r0 + 0.004, rz + r0 + 0.004, yb0 + h, (t) => mixC(col, C(0x000000), 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(t * 23))), 0.98, 0.008);
    } else if (L.hat === 3 || L.hat === 6) {   // felt: a ribbon, a crown, and a brim with a top and an underside
      const wide = L.hat === 3, hb = 0.022, hc = wide ? 0.082 : 0.09, br = wide ? 0.072 : 0.046;
      const rb = rx + 0.012, rzb = rz + 0.012, rt = rb - (wide ? 0.012 : 0.004), rzt = rzb - (wide ? 0.014 : 0.004), yt = yb0 + hb + hc;
      ring(rb, rzb, yb0, rb, rzb, yb0 + hb, band, band, 0.6);
      ring(rb, rzb, yb0 + hb, rt, rzt, yt, col, (t) => mixC(col, C(0xffffff), 0.04), 0.9);
      top(rt, rzt, yt, col, 0.9, wide ? -0.014 : 0.002);
      const brim = (under) => {
        const a0 = m.count, dn = under ? 0.003 : 0;
        for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), curl = wide ? 0.012 * c * c - 0.007 * Math.max(0, sn) : 0.004 * c * c;
          m.vert(rb * c, yb0 + 0.002 - dn, cz + rzb * sn, under ? shade(col, 0.35) : col, w, 0.9);
          m.vert((rb + br) * c, yb0 + 0.002 + curl - dn, cz + (rzb + br * 1.1) * sn, under ? shade(col, 0.3) : mixC(col, C(0x000000), 0.08), w, 0.9); }
        for (let i = 0; i < NA; i++) { const a = a0 + i * 2; if (under) m.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else m.I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      };
      brim(false); brim(true);
    } else if (L.hat === 4) {   // knitted: a ribbed dome down to just above the brows, and a turned-up cuff
      const NV = R(8, 5, 4), rb = rx + 0.014, rzb = rz + 0.014, yc = yb0 - 0.004, hD = 0.098;
      const rib = (k) => (t) => mixC(col, C(0x000000), k * (0.5 + 0.5 * Math.cos(t * 56)));
      for (let j = 0; j < NV; j++) { const a = j / NV * Math.PI / 2, b = (j + 1) / NV * Math.PI / 2;
        ring(rb * Math.cos(a), rzb * Math.cos(a), yc + 0.03 + hD * Math.sin(a), rb * Math.cos(b), rzb * Math.cos(b), yc + 0.03 + hD * Math.sin(b), rib(0.1), rib(0.1), 0.96); }
      ring(rb + 0.006, rzb + 0.006, yc, rb + 0.007, rzb + 0.007, yc + 0.03, rib(0.2), rib(0.2), 0.96);
      ring(rb + 0.007, rzb + 0.007, yc + 0.03, rb, rzb, yc + 0.031, rib(0.25), rib(0.1), 0.96);
    } else if (L.hat === 5) {   // a flat round cap standing on a gilt band
      const rb = rx + 0.006, rzb = rz + 0.006, ya = yb0 + 0.016, h = 0.076;
      m.cls = 0; ring(rb, rzb, ya, rb, rzb, ya + 0.013, band, mixC(band, C(0xffffff), 0.15), 0.32); m.cls = 2;
      ring(rb, rzb, ya + 0.013, rb + 0.003, rzb + 0.003, ya + h, col, (t) => mixC(col, C(0xffffff), 0.05), 0.86);
      top(rb + 0.003, rzb + 0.003, ya + h, mixC(col, C(0x000000), 0.06), 0.86, 0.003);
      // and from below, the band closes onto the head
      ring(rb - 0.026, rzb - 0.026, ya - 0.006, rb, rzb, ya, shade(band, 0.4), band, 0.4);
    } else if (L.hat === 7 || L.hat === 8) {   // 7 silk: a tall crown flaring a little to a flat top; 8 a bowler: a hard round dome
      const tall = L.hat === 7, hb = tall ? 0.026 : 0.02, rb = rx + 0.01, rzb = rz + 0.01, br = tall ? 0.04 : 0.032;
      const nap = (t) => mixC(col, C(0xffffff), 0.04 + (tall ? 0.09 : 0.05) * Math.pow(Math.max(0, Math.cos(t * 2 - 0.6)), 6));   // the sheen down the sides
      m.cls = tall ? 4 : 2;
      ring(rb, rzb, yb0, rb, rzb, yb0 + hb, band, band, 0.45);   // the ribbon
      if (tall) { const h = 0.15, rt = rb + 0.008, rzt = rzb + 0.008; ring(rb, rzb, yb0 + hb, rt, rzt, yb0 + hb + h, nap, nap, 0.42); top(rt, rzt, yb0 + hb + h, mixC(col, C(0xffffff), 0.05), 0.45, 0.002); }
      else { const NV = R(7, 5, 3), hD = 0.084, y0 = yb0 + hb;
        for (let j = 0; j < NV; j++) { const a = j / NV * Math.PI / 2, b = (j + 1) / NV * Math.PI / 2; ring(rb * Math.cos(a), rzb * Math.cos(a), y0 + hD * Math.sin(a), rb * Math.cos(b), rzb * Math.cos(b), y0 + hD * Math.sin(b), nap, nap, 0.55); } }
      // the brim: curled up at the sides, a touch down at the front and back; a top and an underside
      m.cls = 2;
      const brim = (under) => { const a0 = m.count, dn = under ? 0.003 : 0;
        for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), curl = (tall ? 0.017 : 0.014) * c * c - 0.004 * sn * sn;
          m.vert(rb * c, yb0 + 0.002 - dn, cz + rzb * sn, under ? shade(col, 0.35) : col, w, 0.6);
          m.vert((rb + br) * c, yb0 + 0.002 + curl - dn, cz + (rzb + br * 1.1) * sn, under ? shade(col, 0.3) : mixC(col, C(0xffffff), 0.05), w, 0.6); }
        for (let i = 0; i < NA; i++) { const a = a0 + i * 2; if (under) m.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else m.I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
      brim(false); brim(true);
    } else if (L.hat === 9) { tag('wreath');   // gilt laurel: two branches from the nape round to the brow, the leaves in pairs, open at the front
      const gold = col, deep = band, rw = rx + 0.006, rzw = rz + 0.004, yw = yb0 - 0.004, NL = R(15, 9, 5), gap = 0.3;
      const V3 = THREE.Vector3, n = new V3(), tg = new V3(), ax = new V3(), wd = new V3(), p = new V3(), UPV = new V3(0, 1, 0);
      m.cls = 0;
      const leaf = (t, side, up, len, wid, k) => {
        const c = Math.cos(t), sn = Math.sin(t);
        p.set(rw * c, yw + up * 0.011, cz + rzw * sn);
        n.set(c / rw, 0, sn / rzw).normalize();                                                  // outward
        tg.set(-rw * sn, 0, rzw * c).normalize().multiplyScalar(side);                           // along the branch, toward the brow
        ax.copy(tg).multiplyScalar(Math.cos(0.6 * up)).addScaledVector(UPV, Math.sin(0.6 * up)).normalize();
        wd.crossVectors(n, ax).normalize();
        const c0 = mixC(gold, deep, 0.12 + 0.4 * k), c1 = mixC(gold, C(0xfff2c0), 0.28 * (1 - k));
        const b0 = p.clone().addScaledVector(ax, -len * 0.42), tp = p.clone().addScaledVector(ax, len * 0.58);
        const l = p.clone().addScaledVector(wd, wid * 0.5).addScaledVector(n, 0.002), r = p.clone().addScaledVector(wd, -wid * 0.5).addScaledVector(n, 0.002), mid = p.clone().addScaledVector(n, 0.0038);
        const i0 = m.count;
        m.vert(b0.x, b0.y, b0.z, c0, w, 0.26); m.vert(l.x, l.y, l.z, c1, w, 0.26); m.vert(mid.x, mid.y, mid.z, c1, w, 0.22); m.vert(r.x, r.y, r.z, c1, w, 0.26); m.vert(tp.x, tp.y, tp.z, c0, w, 0.26);
        m.I.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 4, i0, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4);   // both faces: seen from every side
        m.I.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 4, i0 + 2, i0, i0 + 2, i0 + 3, i0 + 2, i0 + 4, i0 + 3);
      };
      for (const side of [1, -1]) {
        const t0 = -Math.PI / 2, t1 = Math.PI / 2 - gap, at = (u) => { const tt = t0 + (t1 - t0) * u; return side > 0 ? tt : Math.PI - tt; };
        // the stem under the leaves
        if (D < 2) { const s0 = m.count, NS = R(24, 14, 8);
          for (let i = 0; i <= NS; i++) { const t = at(i / NS), c = Math.cos(t), sn = Math.sin(t); m.vert(rw * c, yw - 0.002, cz + rzw * sn, deep, w, 0.3); m.vert(rw * c, yw + 0.002, cz + rzw * sn, deep, w, 0.3); }
          for (let i = 0; i < NS; i++) { const a = s0 + i * 2; m.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
        for (let i = 0; i < NL; i++) {
          const u = (i + 0.5) / NL, len = 0.026 + 0.016 * Math.sin(Math.PI * Math.min(1, u * 1.15)), k = (i % 3) / 3;
          leaf(at(u), side, 1, len, len * 0.38, k);
          leaf(at(Math.min(1, u + 0.5 / NL)), side, -1, len * 0.94, len * 0.36, 1 - k);
        }
      }
    } tag('hat'); if (L.hat === 10) {   // a crown: a gold circlet set with stones, eight points (tall with pearls, short, by turns), a velvet cap, two arches, an orb and a cross
      const gold = col, dk = shade(col, 0.45), rb = rx + 0.012, rzb = rz + 0.012, y0 = yb0 - 0.004, hb = 0.032, y1 = y0 + hb, NC = R(72, 40, 20);
      const gilt = (t, y) => mixC(gold, C(0xfff0b8), 0.2 * Math.pow(Math.max(0, Math.cos(t * 3 + y * 40)), 4));
      m.cls = 0;
      ring(rb, rzb, y0, rb, rzb, y1, gilt, gilt, 0.2);                                         // the circlet
      ring(rb - 0.003, rzb - 0.003, y1, rb - 0.003, rzb - 0.003, y0, dk, dk, 0.3);           // its inside
      const P8 = 8, crest = (t) => { const ph = (t - Math.PI / 2) / (Math.PI * 2) * P8, k = Math.round(ph), d = Math.abs(ph - k) * 2; return ((((k % 2) + 2) % 2) === 0 ? 0.046 : 0.03) * Math.max(0, 1 - d * 1.15); };
      { const a0 = m.count;
        for (let i = 0; i <= NC; i++) { const t = i / NC * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), h = crest(t), k2 = 1 - h * 0.6;
          m.vert(rb * c, y1, cz + rzb * sn, gilt(t, y1), w, 0.2); m.vert(rb * c * k2, y1 + h, cz + rzb * sn * k2, gilt(t, y1 + h), w, 0.2); }
        for (let i = 0; i < NC; i++) { const a = a0 + i * 2; m.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      const STONES = [0x9b111e, 0x0f3a8a, 0x0e6b3a, 0x9b111e, 0x0f3a8a, 0x0e6b3a, 0x9b111e, 0x0f3a8a];
      for (let k = 0; k < P8; k++) {
        const t = Math.PI / 2 + k * Math.PI * 2 / P8, c = Math.cos(t), sn = Math.sin(t);
        { const g = new THREE.SphereGeometry(0.0066, R(10, 7, 5), R(8, 5, 4)); g.scale(1, 1, 0.55); g.lookAt(new THREE.Vector3(c, 0, sn)); m.geo(g, new THREE.Matrix4().makeTranslation((rb + 0.0015) * c, y0 + hb * 0.5, cz + (rzb + 0.0015) * sn), C(STONES[k]), w, 0.12); }
        if (k % 2 === 0) { const g = new THREE.SphereGeometry(0.0052, R(8, 6, 4), R(6, 5, 3)); const kk = 1 - 0.046 * 0.6; m.geo(g, new THREE.Matrix4().makeTranslation(rb * c * kk, y1 + 0.05, cz + rzb * sn * kk), C(0xf2ede2), w, 0.25); }
      }
      // the cap of crimson velvet that fills it, high enough to clear the hair
      m.cls = 2;
      { const NV = R(6, 4, 3), r0 = rb - 0.006, rz0 = rzb - 0.006, hV = 0.072, vel = (t, y) => mixC(band, C(0x000000), 0.18 * (0.5 + 0.5 * Math.sin(t * 9 + y * 90)));
        for (let j = 0; j < NV; j++) { const a = j / NV * Math.PI / 2, b = (j + 1) / NV * Math.PI / 2;
          ring(r0 * Math.cos(a), rz0 * Math.cos(a), y1 - 0.004 + hV * Math.sin(a), r0 * Math.cos(b), rz0 * Math.cos(b), y1 - 0.004 + hV * Math.sin(b), vel, vel, 0.95); } }
      // two arches from the tall points, crossing over the cap; the orb and the cross where they meet
      m.cls = 0;
      const yA = y1 + 0.03, apex = y1 + 0.088;
      for (const along of ['z', 'x']) {
        const pts = []; for (let i = 0; i <= 10; i++) { const sa = i / 10 * Math.PI, hr = Math.cos(sa), yy = yA + (apex - yA) * Math.sin(sa) - 0.006 * Math.sin(sa * 2) * Math.sin(sa * 2);
          pts.push(along === 'z' ? new THREE.Vector3(0, yy, cz + rzb * 0.97 * hr) : new THREE.Vector3(rb * 0.97 * hr, yy, cz)); }
        const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), R(22, 12, 6), 0.0042, R(6, 5, 3), false); m.geo(g, null, gilt(1, apex), w, 0.2);
      }
      { const g = new THREE.SphereGeometry(0.0115, R(12, 8, 6), R(10, 6, 4)); m.geo(g, new THREE.Matrix4().makeTranslation(0, apex + 0.011, cz), gilt(0.3, apex), w, 0.18); }
      { const g = new THREE.BoxGeometry(0.0052, 0.027, 0.0052); m.geo(g, new THREE.Matrix4().makeTranslation(0, apex + 0.022 + 0.0135, cz), gold, w, 0.2); }
      { const g = new THREE.BoxGeometry(0.018, 0.0052, 0.0052); m.geo(g, new THREE.Matrix4().makeTranslation(0, apex + 0.022 + 0.018, cz), gold, w, 0.2); }
    }
  }
  if (m.count > civilianHatStart) {
    const spec = civilianHatSpec(L.hat, HC);
    if (spec) m.fitHats.push({ ...spec, v0: civilianHatStart, v1: m.count });
    else if (L.hat === 9) m.fitLaurel = [civilianHatStart, m.count];
  }
  tag('glasses');
  // glasses: two rims, a bridge that rests on the nose, hinges just clear of the temples, and arms that run
  // along the side of the head, over the root of the ear and down behind it
  m.cls = 0;
  if (L.glasses) {
    // half-width of the head surface at a head-local height and depth
    const sideAt = (yl, zq) => {
      const dy = clamp(yl / HY, -0.95, 0.95), sinT = Math.sqrt(1 - dy * dy), q = {};
      let x0 = 0, z0 = 0;
      for (let k = 0; k <= 64; k++) {
        const ph = -Math.PI / 2 + k / 64 * Math.PI; headPoint(sinT * Math.cos(ph), dy, sinT * Math.sin(ph), q);
        if (k && (z0 - zq) * (q.z - zq) <= 0) return lerp(x0, q.x, (zq - z0) / ((q.z - z0) || 1));
        x0 = q.x; z0 = q.z;
      }
      return x0;
    };
    const heavy = glassC.r < 0.3, tR = heavy ? 0.0024 : 0.0014, aR = heavy ? 0.0019 : 0.0012;   // acetate or wire
    const lzL = eyeC[0][2] + ER + 0.011, lyL = yE + 0.001, lw = 0.0235, lh = 0.0168;            // head-local lens centre, half size
    // the frame clears the face: moved forward until the outer half of each rim is clear, then turned (the wrap of a
    // real frame) until the half by the nose is clear too
    const need = (a, base) => surf(EX + lw * Math.cos(a), lyL + lh * Math.sin(a)).z - lzL - base + tR + 0.0016;
    let base = 0.0025, Pm = 0;
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (Math.cos(a) >= 0) base = Math.max(base, need(a, 0)); }
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, f = 0.5 - 0.5 * Math.cos(a); if (f > 0.3) Pm = Math.max(Pm, need(a, base) / f); }
    Pm = clamp(Pm, 0, 0.012);
    const rimZ = (a) => lzL + base + Pm * (0.5 - 0.5 * Math.cos(a));                            // angle 0 is the outer side
    const hyL = lyL + 0.008, zT = eyeC[0][2] - 0.012, xH = Math.max(EX + lw + 0.004, sideAt(hyL, zT) + 0.0035);
    const at = (x, y, z) => [HC[0] + x, HC[1] + y, HC[2] + z];
    const opt = (r, n = 6) => ({ rings: n, segs: R(6, 4, 3), rad: () => [r, r], col: () => glassC, w: () => W(['head', 1]), rough: 0.3, tip: 1, side: [0, 1, 0] });
    for (const s of [1, -1]) {
      // the rim: a round wire swept round the ellipse of the lens
      { const NA = R(28, 14, 8), NB = R(6, 4, 3), base0 = m.count;
        for (let i = 0; i < NA; i++) {
          const a = i / NA * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nl = Math.hypot(ca / lw, sa / lh), nx = ca / lw / nl, ny = sa / lh / nl, zr = rimZ(a);
          for (let j = 0; j < NB; j++) { const b = j / NB * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b); m.vert(HC[0] + s * (EX + lw * ca + tR * cb * nx), HC[1] + lyL + lh * sa + tR * cb * ny, HC[2] + zr + tR * sb, glassC, W(['head', 1]), 0.3); }
        }
        for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const i1 = (i + 1) % NA, j1 = (j + 1) % NB, a = base0 + i * NB + j, b = base0 + i * NB + j1, c = base0 + i1 * NB + j, d = base0 + i1 * NB + j1; if (s > 0) m.I.push(a, c, b, b, c, d); else m.I.push(a, b, c, b, d, c); } }
      const ae = Math.asin(0.007 / lh), ex = EX + lw * Math.cos(ae);
      limb(m, [at(s * ex, lyL + 0.007, rimZ(ae)), at(s * (xH - 0.003), hyL, rimZ(0) - 0.003), at(s * xH, hyL, rimZ(0) - 0.008)], opt(tR * 0.9, R(4, 2, 1)));
      const zs = [rimZ(0) - 0.008, zT - 0.014, -0.016, -0.031, -0.043], ys = [hyL, hyL + 0.003, yE + 0.0175, yE + 0.016, yE + 0.002];
      limb(m, zs.map((z, i) => at(s * (i ? sideAt(ys[i], z) + (FALL && i > 1 ? aR * 0.3 : aR + 0.0016) : xH), ys[i], z)), opt(aR, R(16, 8, 4)));
    }
    // the bridge arches over the nose between the inner rims
    const ab = Math.PI - Math.asin(0.006 / lh), bi = EX + lw * Math.cos(ab), bz0 = rimZ(ab), bz = Math.max(bz0 + 0.002, surf(0, lyL + 0.009).z + tR + 0.0012);
    limb(m, [at(bi, lyL + 0.006, bz0), at(bi * 0.45, lyL + 0.0085, lerp(bz0, bz, 0.8)), at(0, lyL + 0.009, bz), at(-bi * 0.45, lyL + 0.0085, lerp(bz0, bz, 0.8)), at(-bi, lyL + 0.006, bz0)], opt(tR * 0.85, R(8, 4, 2)));
  }

  tag('end');
  // ----- arms: a sleeve head set into the shoulder line, tapering sleeves, shirt cuffs, and hands with jointed fingers
  for (const s of [1, -1]) {
    const sd = s > 0 ? 'L' : 'R';
    const A = J['upperArm' + sd], E = J['foreArm' + sd], H = J['hand' + sd];
    const ua = 0.05 * Math.sqrt(bw), fa = 0.043 * Math.sqrt(bw);
    const top = [A[0] - s * 0.002, A[1] + 0.008, A[2] - 0.004], mid = [A[0] + s * 0.003, A[1] - 0.085, A[2] - 0.006];
    // the side facing the body is shaded, most of all up by the armpit
    const inner = (a) => smooth(0.15, -0.85, s * Math.cos(a));
    m.cls = 2;
    const TH = 0.5;    // the share of the sleeve's rings that round its head: a tall dome tucked under the shoulder line
    tube(m, { pts: [top, mid, E], rings: R(20, 10, 6), segs: R(16, 10, 7), rough: 0.82,
      col: (t, a) => shade(suit, 0.24 * inner(a) * (t < TH ? 1 : 1 - 0.5 * (t - TH) / (1 - TH))),
      rad: (t) => { if (t < TH) { const q = 1 - t / TH, k = Math.sqrt(Math.max(0, 1 - q * q)); return [ua * 1.12 * k, ua * 1.04 * k]; } const u = (t - TH) / (1 - TH); return [lerp(ua * 1.12, fa * 1.04, u), lerp(ua * 1.04, fa, u)]; },
      w: (t) => { if (t < TH) { const k = t / TH; return W(['clav' + sd, 0.45 * (1 - k)], ['upperArm' + sd, 0.55 + 0.45 * k]); } const u = (t - TH) / (1 - TH); return W(['upperArm' + sd, 1 - smooth(0.8, 1, u) * 0.5], ['foreArm' + sd, smooth(0.8, 1, u) * 0.5]); } });
    tube(m, { pts: [E, [H[0], H[1] + 0.022, H[2]]], rings: R(10, 5, 3), segs: R(16, 10, 7), rad: (t) => [lerp(fa, fa * 0.8, t) * (t > 0.88 ? 0.95 : 1), lerp(fa, fa * 0.83, t) * (t > 0.88 ? 0.95 : 1)],
      col: (t, a) => { m.cls = t > 0.89 ? 3 : 2; return t > 0.89 ? shade(shirt, 0.16 * smooth(0.95, 0.9, t) + 0.1 * inner(a)) : shade(suit, 0.12 * inner(a) + 0.18 * smooth(0.8, 0.88, t)); },
      rough: (t) => (t > 0.89 ? 0.6 : 0.82),
      w: (t) => W(['foreArm' + sd, 1 - smooth(0.2, 0, t) * 0.5 - smooth(0.92, 1, t) * 0.3], ['upperArm' + sd, smooth(0.2, 0, t) * 0.5], ['hand' + sd, smooth(0.92, 1, t) * 0.3]), capBot: false, capTop: true });

    // the hand hangs palm to the thigh, fingers down, thumb in front; palms are a little paler than the back
    const GLOVE = UNI && L.uniform !== 8 && L.uniform !== 11 && !(L.uniform === 3 && L.svc === 20);   // drill order and a midshipman's working blues are worn bare-handed
    const GL = L.uniform === 10 ? [0x2e231c, 0x281e18, 0x251c16] : [0xf6f6f2, 0xebebe4, 0xe2e2da];   // brown leather with a greatcoat
    m.cls = GLOVE ? 0 : 1;
    const hSkin = GLOVE ? C(GL[0]) : skin;
    const hw = W(['hand' + sd, 1]), palmC = GLOVE ? C(GL[1]) : mixC(skin, C(0xe8c0a8), 0.22), knuck = GLOVE ? C(GL[2]) : mixC(skin, C(0xb4685a), 0.12), nailC = GLOVE ? C(GL[0]) : mixC(skin, C(0xf0dcd4), 0.5);
    const handCol = (x, y) => { const pal = smooth(0.002, -0.006, s * (x - H[0])); return mixC(mixC(hSkin, palmC, pal), knuck, (1 - pal) * smooth(H[1] - 0.075, H[1] - 0.095, y)); };
    // the wrist: from up inside the cuff down into the back of the hand, so no daylight shows between sleeve and hand
    tube(m, { pts: [[E[0] + (H[0] - E[0]) * 0.8, H[1] + 0.05, E[2] + (H[2] - E[2]) * 0.8 + 0.002], [H[0] + s * 0.0015, H[1] - 0.005, H[2] + 0.004], [H[0] + s * 0.002, H[1] - 0.04, H[2] + 0.006]], rings: R(8, 4, 3), segs: R(12, 8, 6), rough: 0.55,
      rad: (t) => [lerp(0.019, 0.0175, smooth(0.3, 1, t)) * Math.sqrt(bw), lerp(0.023, 0.032, smooth(0.35, 1, t)) * Math.sqrt(bw)],
      col: (t, a) => mixC(hSkin, palmC, 0.35 * smooth(0, -0.8, s * Math.cos(a))),
      w: (t) => W(['foreArm' + sd, 1 - smooth(0.15, 0.55, t)], ['hand' + sd, smooth(0.15, 0.55, t)]), capBot: false, capTop: false });
    const plen = D === 2 ? 0.068 : 0.046, py = D === 2 ? H[1] - 0.066 : H[1] - 0.05;
    const palm = new THREE.SphereGeometry(1, R(16, 8, 6), R(12, 6, 5));
    { const P = palm.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, spow(x, 0.75) * 0.0165 * (1 + 0.14 * y), spow(y, 0.7) * plen, spow(z, 0.7) * 0.037 * (1 - 0.09 * y)); } }
    m.geo(palm, new THREE.Matrix4().makeTranslation(H[0] + s * 0.002, py, H[2] + 0.006), (v) => handCol(v.x, v.y), hw, 0.5);
    if (D < 2) {   // the pad at the root of the thumb
      const pad = new THREE.SphereGeometry(1, R(12, 7, 5), R(9, 5, 4)); pad.scale(0.0105, 0.024, 0.0135);
      m.geo(pad, new THREE.Matrix4().makeTranslation(H[0] - s * 0.005, H[1] - 0.046, H[2] + 0.025), palmC, hw, 0.5);
    }
    const side = s > 0 ? -1 : 1;    // dorsal is -N on the left hand, +N on the right (see limb)
    if (D === 0) {
      // four fingers of different lengths, each joint bent a little more than the one before, the little finger most
      for (const [dz, len, rr, cu] of [[0.0255, 0.071, 0.0086, 0.8], [0.0088, 0.079, 0.0089, 0.95], [-0.0078, 0.074, 0.0084, 1.05], [-0.0238, 0.059, 0.0073, 1.18]]) {
        const pts = [[H[0] + s * 0.0035, H[1] - 0.081, H[2] + 0.006 + dz]];
        const part = [0.45, 0.3, 0.25], ang = [0.2 * cu, 0.62 * cu, 0.98 * cu];
        for (let k = 0; k < 3; k++) { const p = pts[k], l = (len + 0.006) * part[k]; pts.push([p[0] - s * Math.sin(ang[k]) * l, p[1] - Math.cos(ang[k]) * l, p[2] + dz * 0.1]); }
        limb(m, pts, { rings: 10, segs: 8, tip: 3, side: [0, 0, 1], w: () => hw,
          rad: (u) => [lerp(rr * 0.92, rr * 0.72, u) * (1 - 0.05 * gs(u - 0.45, 0.06)), lerp(rr * 1.05, rr * 0.8, u)],
          col: (u, ca, sa) => {
            const dors = side * ca;
            if (u > 0.84 && dors > 0.5) return mixC(nailC, hSkin, smooth(0.84, 0.88, u) * 0.6);
            let c = dors > 0 ? mixC(hSkin, knuck, 0.6 * (gs(u - 0.45, 0.05) + gs(u - 0.74, 0.04))) : shade(palmC, 0.14 * (gs(u - 0.45, 0.03) + gs(u - 0.74, 0.03)), 1);
            return shade(c, 0.22 * smooth(0.16, 0.02, u) * smooth(0.4, 0.95, Math.abs(sa)), 1);
          } });
      }
    } else if (D === 1) {
      // one curled block for the fingers
      const p0 = [H[0] + s * 0.003, H[1] - 0.085, H[2] + 0.006];
      limb(m, [p0, [p0[0] - s * 0.006, p0[1] - 0.042, p0[2]], [p0[0] - s * 0.024, p0[1] - 0.07, p0[2]]], { rings: 4, segs: 8, tip: 2, side: [0, 0, 1], w: () => hw,
        rad: (u) => [lerp(0.0105, 0.0085, u), lerp(0.034, 0.027, u)], col: (u, ca) => (side * ca > 0 ? hSkin : palmC) });
    }
    if (D < 2) {
      // the thumb, from the pad, down and forward alongside the index finger
      const t0 = [H[0] - s * 0.004, H[1] - 0.03, H[2] + 0.024], t1 = [H[0] - s * 0.009, H[1] - 0.057, H[2] + 0.041], t2 = [H[0] - s * 0.014, H[1] - 0.08, H[2] + 0.046], t3 = [H[0] - s * 0.02, H[1] - 0.098, H[2] + 0.042];
      limb(m, D === 0 ? [t0, t1, t2, t3] : [t0, t1, t3], { rings: R(9, 4, 2), segs: R(8, 6, 4), tip: R(3, 2, 1), side: [1, 0, 0], w: () => hw,
        rad: (u) => [lerp(0.0108, 0.0082, u), lerp(0.0118, 0.009, u)],
        col: (u, ca) => (D === 0 && u > 0.82 && ca > 0.5 ? mixC(nailC, hSkin, smooth(0.82, 0.86, u) * 0.6) : ca > 0 ? hSkin : palmC) });
    }
  }

  // ----- legs
  const skirt = wear === 'blouse_skirt' || wear === 'skirt_suit';
  for (const s of [1, -1]) {
    const sd = s > 0 ? 'L' : 'R';
    const Hh = J['thigh' + sd], K = J['shin' + sd], F = J['foot' + sd];
    const th = 0.088 * Math.sqrt(bw) * (fem ? 1.04 : 1);
    // trousers: a pressed crease down the front, shade between the thighs and behind the knee, a slight break over the shoe
    const crease = (a) => (D === 0 ? 0.045 * gs(a - Math.PI / 2, 0.2) : 0);
    const innerL = (a) => smooth(0.1, -0.8, s * Math.cos(a));
    if (!skirt) {
      m.cls = 2;
      tube(m, { pts: [[Hh[0] * 0.9, 0.97, Hh[2]], K], rings: R(9, 5, 3), segs: R(16, 10, 7), rad: (t, a) => [lerp(th, 0.06, t), lerp(th * 1.02, 0.064, t) * (1 + crease(a))], rough: 0.85,
        col: (t, a) => L.uniform === 9 && t > 0.45 ? shade(skin, 0.08 * innerL(a)) : L.uniform === 4 && Math.abs(Math.abs(a) - Math.PI / 2) > 1.25 && Math.abs(Math.abs(a) - Math.PI / 2) < 1.42 ? C(0x8b1820) : shade(trou, 0.26 * smooth(0.4, 0, t) * innerL(a) + 0.06 * innerL(a) + 0.1 * smooth(0.75, 1, t) * smooth(0, -0.8, Math.sin(a))),
        w: (t) => W(['thigh' + sd, 1 - smooth(0.82, 1, t) * 0.5], ['shin' + sd, smooth(0.82, 1, t) * 0.5], ['hips', smooth(0.14, 0, t) * 0.6]) });
    } else {
      m.cls = 0;
      tube(m, { pts: [[Hh[0] * 0.9, 0.64, Hh[2]], K], rings: R(3, 2, 2), segs: R(14, 10, 7), rad: (t) => [lerp(0.07, 0.056, t), lerp(0.072, 0.058, t)], col: (t, a) => shade(stock, 0.1 * innerL(a)), rough: 0.45, w: (t) => W(['thigh' + sd, 1 - smooth(0.7, 1, t) * 0.5], ['shin' + sd, smooth(0.7, 1, t) * 0.5]) });
    }
    m.cls = skirt ? 0 : 2;
    tube(m, { pts: [K, [F[0], F[1] + 0.02, F[2]]], rings: R(8, 4, 3), segs: R(14, 10, 7), rough: skirt ? 0.45 : 0.85,
      rad: (t, a) => { const brk = skirt ? 1 : 1 + 0.05 * smooth(0.82, 1, t); return [lerp(0.058, 0.045, t) * brk, lerp(0.062, 0.05, t) * brk * (1 + (skirt ? 0 : crease(a) * (1 - smooth(0.7, 0.95, t))))]; },
      col: (t, a) => L.uniform === 9 ? (t > 0.8 ? C(0xd9d6cd) : shade(skin, 0.06 * innerL(a))) : shade(skirt ? stock : trou, 0.1 * smooth(0.2, 0, t) * smooth(0, -0.8, Math.sin(a)) + 0.06 * innerL(a) + 0.16 * smooth(0.86, 1, t)),
      w: (t) => W(['shin' + sd, 1 - smooth(0.16, 0, t) * 0.5 - smooth(0.9, 1, t) * 0.3], ['thigh' + sd, smooth(0.16, 0, t) * 0.5], ['foot' + sd, smooth(0.9, 1, t) * 0.3]) });
    // shoe: superellipsoid from heel to toe, a flat darker sole and a polished toe
    m.cls = 0;
    const g = new THREE.SphereGeometry(1, R(20, 10, 6), R(12, 6, 4)); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.7); x = f(x); z = f(z); y = Math.max(-0.6, f(y));
      const top = lerp(lerp(0.074, 0.084, smooth(-1, -0.35, z)), 0.036, smooth(-0.25, 0.85, z)), wd = lerp(0.036, 0.049, smooth(-1, 0.4, z)) * (1 - 0.3 * smooth(0.55, 1, z));
      const hy = (y + 0.6) / 1.6 * top;
      p.setXYZ(i, x * wd * (hy < 0.012 ? 1.06 : 1), hy, z * 0.135);
    }
    m.geo(g, new THREE.Matrix4().makeTranslation(F[0], 0.0, F[2] + 0.07), (v) => (v.y < 0.009 ? shade(shoe, 0.45) : mixC(shoe, C(0x6a5a4c), 0.1 * smooth(F[2] + 0.1, F[2] + 0.19, v.z) * smooth(0.012, 0.04, v.y))), W(['foot' + sd, 1]), (v) => (v.y < 0.009 ? 0.7 : 0.3));
    if (L.uniform === 11) {   // JAP-83: Army fatigues, the combat boot shaft up over the ankle, the trouser bloused over it
      const bg = new THREE.CylinderGeometry(0.05, 0.047, 0.17, R(14, 10, 6), 1, true);
      m.cls = 2; m.geo(bg, new THREE.Matrix4().makeTranslation(F[0], 0.1, F[2] + 0.005), C(0x6b5a3e), W(['shin' + sd, 0.6], ['foot' + sd, 0.4]), 0.8);
    }
  }
  tag('acc');
  // ----- military dress (look[29]): collar, buttons, shoulder boards, ribbon rack, sleeve lace; and the institution pin (look[30])
  if (UNI) {
    const gold = C(0xd4af45), brass = C(0xc9a14a), U = L.uniform, eggs = L.eggs;
    const coatC = C(UNI.coat), cadetU = svcK > 0 && svcR === 0 && !eggs;   // a cadet or midshipman (ribbons.js svc)

    // ----- JAP-83: the Republic Army, dressed by earned rank. look[37] is the Army rank code stamped from the service
    // record (game/regalia.js armyRankCode): 1..9 enlisted E-1..E-9, 11..17 officers O-1..O-7, 20 the Sovereign /
    // Commander-in-Chief office. No code on the look: a head of state in regalia (eggs) wears the CinC's, anyone else
    // starts as a Private. Tiers: 1 enlisted (E-1..E-4), 2 NCO (E-5..E-9), 3 company & field officer, 4 general, 5 CinC.
    const AR = (() => {
      const c = L.armyRank | 0;
      if (c === 30 || c === 20) return { tier: 5, g: 12, chev: 0, rock: 0, star: false };   // O-12 King / Sovereign
      if (c >= 11 && c <= 21) { const g = c - 10; return { tier: g >= 7 ? 4 : 3, g, chev: 0, rock: 0, star: false }; }
      if (c >= 1 && c <= 9) return { tier: c >= 5 ? 2 : 1, g: c, chev: [0, 1, 1, 2, 3, 3, 3, 3, 3][c - 1], rock: [0, 0, 0, 0, 0, 1, 2, 3, 3][c - 1], star: c === 9 };
      return eggs ? { tier: 5, g: 7, chev: 0, rock: 0, star: false } : { tier: 1, g: 1, chev: 0, rock: 0, star: false };
    })();
    const armyStar = (x, y, z, r, col, w, bone, rough = 0.22) => {   // a five-pointed star facing forward
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0022, bevelEnabled: false });
      m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(x, y, z), col, w ?? bone, rough); m.cls = 2;
    };
    // a star laid flat on a shoulder board or strap: drawn in the board's own frame (tilt), point toward the collar
    const boardStar = (tilt, fx, fz, up, r, col, w, sg, rough = 0.3) => {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.rotateY(sg > 0 ? Math.PI / 2 : -Math.PI / 2);   // face up, point inward to the collar
      m.cls = 0; m.geo(g, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(fx, up, fz)), col, w, rough); m.cls = 2;
    };
    // sleeve chevrons (point up) and rockers (arcs below) on the outside of both upper arms
    const armyChevrons = (chev, rock, star, col, edge) => {
      if (D >= 2 || (!chev && !rock)) return;
      for (const sd of ['L', 'R']) {
        const A = J['upperArm' + sd], E2 = J['foreArm' + sd], s2 = sd === 'L' ? 1 : -1;
        const cx = lerp(A[0], E2[0], 0.42), cy = lerp(A[1], E2[1], 0.42), cz = lerp(A[2], E2[2], 0.42);
        const rr = 0.052 * Math.sqrt(bw) + 0.004, w = W(['upperArm' + sd, 1]);
        const ang = s2 * (Math.PI / 2 - 0.62);
        // laid on the sleeve: 'up' runs along the upper arm toward the shoulder (the arm hangs at a slant, so a level
        // chevron stood off it), the face looks straight out from the arm's surface
        const ax = new THREE.Vector3(A[0] - E2[0], A[1] - E2[1], A[2] - E2[2]).normalize();
        const n0 = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)); const nn = n0.clone().addScaledVector(ax, -n0.dot(ax)).normalize();
        const xx = new THREE.Vector3().crossVectors(ax, nn).normalize();
        const basis = new THREE.Matrix4().makeBasis(xx, ax, nn);
        const place = (dy) => new THREE.Matrix4().makeTranslation(cx + nn.x * rr + ax.x * dy, cy + nn.y * rr + ax.y * dy, cz + nn.z * rr + ax.z * dy).multiply(basis);
        const vee = (dy, c, thick, wide) => {   // two bars meeting in a point above
          for (const h of [1, -1]) { const g = new THREE.BoxGeometry(wide, thick, 0.0018); m.cls = 0; m.geo(g, place(dy).multiply(new THREE.Matrix4().makeTranslation(h * wide * 0.47, 0, 0.0004)).multiply(new THREE.Matrix4().makeRotationZ(h * 0.5)), c, w, 0.4); m.cls = 2; }
        };
        for (let i = 0; i < chev; i++) { const dy = 0.03 - i * 0.011; vee(dy, edge, 0.0072, 0.05); vee(dy, col, 0.0044, 0.046); }
        for (let i = 0; i < rock; i++) { const dy = 0.03 - chev * 0.011 - 0.006 - i * 0.008; for (const [c, t] of [[edge, 0.0062], [col, 0.0036]]) { const g = new THREE.BoxGeometry(0.046, t, 0.0018); m.cls = 0; m.geo(g, place(dy), c, w, 0.4); m.cls = 2; } }
        if (star) armyStar(cx + Math.sin(ang) * (rr + 0.001), cy + 0.03 - chev * 0.011 - 0.006 - rock * 0.008 - 0.004, cz + Math.cos(ang) * (rr + 0.001), 0.006, col, w);
      }
    };
    if (U === 4) {
      // ---- Army Dress Uniform: deep crimson tunic, high black standing collar with white trim at its base, one row of
      // gold buttons down the centre front; the shoulders, cuffs and regalia dressed by rank
      const black = C(0x0f0e11), white = C(0xf1efe8), trimW = AR.tier >= 3 ? white : C(0xd9dbe0);
      m.cls = 2;
      tube(m, { pts: [[0, 1.438, -0.008], [0, 1.508, -0.01]], rings: 3, segs: R(24, 16, 8), rad: (t) => [0.059 + 0.004 * t, 0.057 + 0.003 * t], col: () => black, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.62 });
      tube(m, { pts: [[0, 1.428, -0.008], [0, 1.441, -0.008]], rings: 1, segs: R(24, 16, 8), rad: () => [0.0705, 0.0695], col: () => C(0xf6f5f0), w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.35 });
      if (D < 2) { m.cls = 0; const wy = 1.4315; for (let q = 0; q < 22; q++) { const t = -1.15 + 2.3 * q / 21, wx = Math.sin(t) * 0.07, wz = -0.009 + Math.cos(t) * 0.068; const wg = new THREE.BoxGeometry(0.009, 0.0085, 0.004); m.geo(wg, new THREE.Matrix4().makeTranslation(wx, wy, wz).multiply(new THREE.Matrix4().makeRotationY(t)), C(0xf6f5f0), W(['chest', 1]), 0.35); } m.cls = 2; }   // crisp white trim along the base of the black standing collar
      if (D < 2) { m.cls = 0; for (let q = 0; q < 15; q++) { const tx = -0.056 + 0.112 * q / 14; m.geo(new THREE.BoxGeometry(0.0086, 0.0072, 0.003), new THREE.Matrix4().makeTranslation(tx, 1.4375, torsoZ(tx, 1.4375) + 0.0075), C(0xf6f5f0), torsoW(1.4375, tx), 0.35); } m.cls = 2; }   // white trim across the front base of the collar
      if (AR.tier >= 3 && D < 2) {   // officers: gold collar tabs on the black collar
        for (const sx of [1, -1]) { const g = new THREE.BoxGeometry(0.011, 0.03, 0.003); m.geo(g, new THREE.Matrix4().makeTranslation(sx * 0.03, 1.474, 0.047), gold, W(['chest', 1]), 0.28); }
      }
      if (AR.tier === 4 && D < 2) for (const sx of [1, -1]) armyStar(sx * 0.03, 1.474, 0.051, 0.0055, C(0xf4f1e6), W(['chest', 1]));
      if (AR.tier === 5 && D < 2) {   // the Sovereign's standing collar: Prussian double lace bars (Litzen) on each side, each ending in a small button, and a gold lace edge along the top
        for (const sx of [1, -1]) for (const dy of [-0.0065, 0.0065]) {
          m.geo(new THREE.BoxGeometry(0.026, 0.0034, 0.003), new THREE.Matrix4().makeTranslation(sx * 0.034, 1.474 + dy, 0.0475).multiply(new THREE.Matrix4().makeRotationY(sx * 0.5)), C(0xf0cf66), W(['chest', 1]), 0.24);
          const kb = new THREE.SphereGeometry(0.0026, 6, 4); m.geo(kb, new THREE.Matrix4().makeTranslation(sx * 0.047, 1.474 + dy, 0.040), C(0xf2d274), W(['chest', 1]), 0.2);
        }
        for (let q = 0; q < 24; q++) { const t = -1.2 + 2.4 * q / 23, g = new THREE.BoxGeometry(0.0095, 0.0032, 0.003); m.geo(g, new THREE.Matrix4().makeTranslation(Math.sin(t) * 0.066, 1.489, -0.01 + Math.cos(t) * 0.063).multiply(new THREE.Matrix4().makeRotationY(t)), C(0xe8c454), W(['neck', 0.5], ['chest', 0.5]), 0.26); }
      }
      // one vertical row of gleaming gold buttons down the centre front (five, as in the reference portrait)
      m.cls = 0;
      if (D < 2) for (const by of [1.39, 1.325, 1.26, 1.195, 1.13]) { const g = new THREE.SphereGeometry(0.0076, 10, 6); g.scale(1, 1, 0.5); m.geo(g, new THREE.Matrix4().makeTranslation(0, by, torsoZ(0, by) + 0.0046), C(0xe0b84a), torsoW(by, 0), 0.18); }
      m.cls = 2;
      if (D < 2) overlay(0.95, 1.44, () => -0.0012, () => 0.0012, mixC(coatC, dark, 0.2), 0.0036, 1, 6);
      // shoulders by rank
      for (const sd of ['L', 'R']) {
        const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1;
        const x0 = sg * 0.07, x1 = A[0] - sg * 0.002, len = Math.abs(x1 - x0), mx = (x0 + x1) / 2, mz = -0.012, yy = 1.474;
        const tilt = new THREE.Matrix4().makeTranslation(mx, yy, mz).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14)), w = W(['clav' + sd, 0.5], ['chest', 0.5]);
        m.cls = 0;
        if (AR.tier <= 2) {
          // enlisted & NCO: a clean crimson shoulder strap buttoned by the collar (NCOs piped in gold), no bullion fringe
          m.cls = 2; m.geo(new THREE.BoxGeometry(len, 0.007, AR.tier === 2 ? 0.044 : 0.04), tilt, mixC(coatC, dark, 0.12), w, 0.7);
          if (AR.tier === 2) { m.cls = 2; m.geo(new THREE.BoxGeometry(len + 0.002, 0.0025, 0.048), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.002, 0)), gold, w, 0.3); }
          const b = new THREE.SphereGeometry(0.0054, 8, 5); b.scale(1, 0.5, 1);
          m.cls = 0; m.geo(b, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-sg * len * 0.36, 0.0055, 0)), brass, w, 0.25);
          if (AR.tier === 2 && D < 2) for (let q = 0; q < Math.min(3, AR.g - 4); q++) { const g = new THREE.BoxGeometry(0.0035, 0.0022, 0.03); m.geo(g, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (len * 0.2 - q * 0.009), 0.0045, 0)), gold, w, 0.3); }
        } else if (AR.tier === 3) {
          // company & field officers: structured gold epaulettes carrying the rank (bars, oak-leaf shapes, eagles as stars of grade)
          m.geo(new THREE.BoxGeometry(len + 0.004, 0.012, 0.058), tilt, C(0xd9b24a), w, 0.26);
          m.geo(new THREE.BoxGeometry(len - 0.004, 0.004, 0.05), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0075, 0)), C(0x1a1214), w, 0.5);
          const b = new THREE.SphereGeometry(0.0056, 8, 5); b.scale(1, 0.5, 1);
          m.geo(b, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-sg * len * 0.38, 0.011, 0)), C(0xf0cf66), w, 0.2);
          if (D < 2) {
            const g = AR.g, silver = C(0xe8e6dc);
            // O-1 gold bar, O-2 silver bar, O-3 two silver bars, O-4 gold leaf, O-5 silver leaf, O-6 eagle
            if (g <= 3) { const n = g === 3 ? 2 : 1, col = g === 1 ? gold : silver; for (let q = 0; q < n; q++) { const bar = new THREE.BoxGeometry(0.0075, 0.0035, 0.026); m.geo(bar, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (len * 0.12 - (q - (n - 1) / 2) * 0.012), 0.011, 0)), col, w, 0.2); } }
            else if (g <= 5) { const lf = new THREE.SphereGeometry(0.0072, 8, 5); lf.scale(1.35, 0.3, 0.8); m.geo(lf, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * len * 0.12, 0.011, 0)), g === 4 ? gold : silver, w, 0.25); }
            else { const eg = new THREE.SphereGeometry(0.0085, 8, 5); eg.scale(1.5, 0.3, 0.7); m.geo(eg, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * len * 0.1, 0.011, 0)), silver, w, 0.22); }
          }
        } else {
          // generals / marshals / the Commander-in-Chief: the large gold fringed bullion epaulettes of the reference portrait:
          // a wide oval gold bullion pad over the shoulder, a raised crescent at its outer edge, and hanging gold fringe
          const yc = yy + 0.012;
          if (AR.tier === 5) {   // the Sovereign: a stiff gold shoulder board (Prussian/Austrian style, square at the sleeve, pointed at the collar), buttoned, for the black stars
            m.geo(new THREE.BoxGeometry(len + 0.006, 0.012, 0.058), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0055, 0)), C(0xd9b24a), w, 0.24);
            for (const ez of [-0.026, 0.026]) m.geo(new THREE.BoxGeometry(len + 0.006, 0.0035, 0.004), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0105, ez)), C(0xf2d274), w, 0.2);   // twisted cord edge
            const bt = new THREE.SphereGeometry(0.0058, 8, 5); bt.scale(1, 0.5, 1);
            m.geo(bt, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-sg * len * 0.42, 0.012, 0)), C(0xf2d274), w, 0.2);
            m.cls = 2; continue;
          }
          const pad = new THREE.SphereGeometry(1, R(20, 12, 8), R(10, 6, 4));
          pad.scale(len * 0.6, 0.02, 0.05);
          m.geo(pad, new THREE.Matrix4().makeTranslation(mx + sg * len * 0.04, yc, mz), C(0xdcb54c), w, 0.3);
          const rim = new THREE.TorusGeometry(1, 0.07, 6, R(24, 14, 8));
          rim.rotateX(Math.PI / 2); rim.scale(len * 0.6, 0.05, 0.07);
          m.geo(rim, new THREE.Matrix4().makeTranslation(mx + sg * len * 0.04, yc + 0.004, mz), C(0xf0cc64), w, 0.22);
          const xo = mx + sg * (len * 0.04 + len * 0.6);
          if (D < 2 && AR.tier !== 5) {   // hanging gold fringe from the outer rim, down over the sleeve head (JAP-99: not on the Sovereign, whose star-bearing boards replace the old fringed pads)
            const nF = D === 0 ? 13 : 7;
            for (let f = 0; f < nF; f++) {
              const a2 = -Math.PI * 0.5 + (f / (nF - 1)) * Math.PI;   // round the outer half
              const px = xo + sg * Math.cos(a2) * 0.004, pz = mz + Math.sin(a2) * 0.05;
              const fr = new THREE.CylinderGeometry(0.0022, 0.0016, 0.062, 5);
              m.geo(fr, new THREE.Matrix4().makeTranslation(px + sg * 0.006, yc - 0.03, pz), f % 2 ? C(0xe8c454) : C(0xd4a93e), W(['clav' + sd, 0.4], ['upperArm' + sd, 0.6]), 0.32);
            }
          }
          const b2 = new THREE.SphereGeometry(0.006, 8, 5); b2.scale(1, 0.5, 1);
          m.geo(b2, new THREE.Matrix4().makeTranslation(x0 - sg * 0.004, yc + 0.02, mz), C(0xf2d274), w, 0.2);
        }
        m.cls = 2;
      }
      if (AR.tier === 5 && D < 2) {   // the CinC's stars sit on the pads: place them after, on each shoulder
        for (const sd of ['L', 'R']) {
          const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1, x0 = sg * 0.07, x1 = A[0] - sg * 0.002, len = Math.abs(x1 - x0), mx = (x0 + x1) / 2;
          const w = W(['clav' + sd, 0.5], ['chest', 0.5]);
          // on the board's own face: the board is tilted down the shoulder's slope, so each star goes through the same tilt
          const tilt = new THREE.Matrix4().makeTranslation(mx, 1.474, -0.012).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14));
          for (const [fx, fz] of [[-0.24, -0.013], [-0.24, 0.013], [0.0, -0.017], [0.0, 0], [0.0, 0.017], [0.24, -0.013], [0.24, 0.013]]) {
            boardStar(tilt, sg * len * fx, fz, 0.0116, 0.0056, C(0x0d0d10), w, sg);   // black stars laid on the gold board
          }
        }
      } else if (AR.tier === 4 && D < 2) {
        for (const sd of ['L', 'R']) {
          const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1, len = Math.abs(A[0] - sg * 0.002 - sg * 0.07), mx = (sg * 0.07 + A[0] - sg * 0.002) / 2;
          const ns = Math.max(1, Math.min(5, AR.g - 6)), rr2 = ns > 3 ? 0.0056 : 0.0072;   // O-7 one star ... O-11 five stars, in a row along the shoulder
          const tilt = new THREE.Matrix4().makeTranslation(mx + sg * len * 0.04, 1.474 + 0.012, -0.012).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14));
          for (let q = 0; q < ns; q++) boardStar(tilt, sg * (q - (ns - 1) / 2) * 0.017 * (ns > 3 ? 0.8 : 1), 0, 0.0205, rr2, C(0xf6f4ec), W(['clav' + sd, 0.5], ['chest', 0.5]), sg, 0.2);   // silver stars laid on the bullion pad
        }
      }
      // cuffs: NCO gold piping, officers' gold cuff band, generals' broad gold cuff
      if (D < 2 && AR.tier >= 2) for (const sd of ['L', 'R']) {
        const E = J['foreArm' + sd], H = J['hand' + sd], u = 0.86, px = lerp(E[0], H[0], u), py = lerp(E[1], H[1], u), pz = lerp(E[2], H[2], u);
        const rr = lerp(0.043, 0.036, u) * Math.sqrt(bw) + 0.0035, h = AR.tier === 2 ? 0.004 : AR.tier === 3 ? 0.014 : 0.03;
        const g = new THREE.CylinderGeometry(rr, rr * 0.98, h, R(16, 10, 6), 1, true);
        m.cls = 0; m.geo(g, new THREE.Matrix4().makeTranslation(px, py, pz), gold, W(['foreArm' + sd, 1]), 0.28); m.cls = 2;
      }
      if (D < 2 && AR.tier === 5) for (const sd of ['L', 'R']) {   // Austrian knots: the gold trefoil braid climbing the outer forearm above the cuff
        const E = J['foreArm' + sd], H = J['hand' + sd], s2 = sd === 'L' ? 1 : -1;
        for (const kt of [{ u: 0.56, r: 0.013, dz: 0 }, { u: 0.5, r: 0.011, dz: -0.011 }, { u: 0.5, r: 0.011, dz: 0.011 }, { u: 0.43, r: 0.014, dz: 0 }, { u: 0.36, r: 0.011, dz: -0.01 }, { u: 0.36, r: 0.011, dz: 0.01 }, { u: 0.29, r: 0.012, dz: 0 }]) {
          const kx = lerp(E[0], H[0], kt.u), ky = lerp(E[1], H[1], kt.u), kz = lerp(E[2], H[2], kt.u), armR = lerp(0.045, 0.036, kt.u) * Math.sqrt(bw) + 0.0038;
          const loop = new THREE.TorusGeometry(kt.r, 0.0024, 6, 14); loop.rotateY(Math.PI / 2);
          m.cls = 0; m.geo(loop, new THREE.Matrix4().makeTranslation(kx + s2 * armR, ky, kz + kt.dz), C(0xf0ce66), W(['foreArm' + sd, 1]), 0.2);
        }
        const sx0 = lerp(E[0], H[0], 0.44), sy0 = lerp(E[1], H[1], 0.44), sz0 = lerp(E[2], H[2], 0.44);
        m.geo(new THREE.CylinderGeometry(0.0024, 0.0024, 0.095, 6), new THREE.Matrix4().makeTranslation(sx0 + s2 * (0.042 * Math.sqrt(bw) + 0.0032), sy0, sz0), C(0xf0ce66), W(['foreArm' + sd, 1]), 0.2); m.cls = 2;
      }
      armyChevrons(AR.chev, AR.rock, AR.star, C(0xe0b84a), C(0x3a0a0e));
      if (AR.tier === 3) tunicBelt(C(0x14111a), C(0xe0b84a), { ya: 1.036, yb: 1.07, plateW: 0.04, rough: 0.45, lift: 0.003 });   // officers' dress belt
      if (AR.tier >= 4) {
        // generals and the Commander-in-Chief: ceremonial crimson sash across the body, gold aiguillette, medal ribbon rack
        m.cls = 2;
        // JAP-99: one continuous sash band along the same line (the 15 separate axis-aligned patches broke into a jagged stripe on the realistic coat)
        {
          const sx = (y) => lerp(-0.13, 0.1, clamp((1.42 - y) / (1.42 - 1.07), 0, 1));   // over the right shoulder to the left hip, as a grand sash is worn: the ribbons on the left breast stay in view
          overlay(1.07 - 0.019, 1.42 + 0.019, (y) => sx(y) - 0.02, (y) => sx(y) + 0.02, (x, y) => { const k = Math.round(clamp((1.42 - y) / (1.42 - 1.07), 0, 1) * 14); return k % 5 === 0 ? C(0xc9a03c) : C(0x9a1620); }, 0.0062, 2, 16, 0.55, 2);
        }
        if (D < 2) {
          const rows = AR.tier === 5 ? 4 : 3, rw = 0.0105, rh = 0.0085, RIB = [0xb8343a, 0x1f3a7a, 0xd8b84a, 0x2e7a46, 0xe8e2d0, 0x6a3a8a, 0xd07a2a, 0x2a6a7a, 0x8a1c3c];
          if (false) for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) { const x = 0.052 + i * rw, y = 1.372 - j * (rh + 0.0012); m.cls = 0; m.geo(new THREE.BoxGeometry(rw - 0.0008, rh, 0.0022), new THREE.Matrix4().makeTranslation(x + rw / 2, y, torsoZ(x + rw / 2, y) + 0.0052), C(RIB[(j * 3 + i) % RIB.length]), torsoW(y, x), 0.45); m.cls = 2; }
          for (let lp = 0; lp < 2; lp++) {
            const pts = [];
            for (let t = 0; t <= 8; t++) { const u = t / 8, ax = lerp(-0.148, -0.014, u), ay = lerp(1.448, 1.345 - lp * 0.032, u) - Math.sin(u * Math.PI) * (0.045 + lp * 0.032); pts.push([ax, ay, torsoZ(ax, ay) + 0.0095 + lp * 0.002]); }
            tube(m, { pts, rings: 9, segs: 6, rough: 0.24, rad: () => [0.0044, 0.0044], col: () => C(0xe8c454), w: () => W(['chest', 1]), capBot: true, capTop: true });
          }
          // JAP-102: the Sovereign VII Supreme Command Ribbon ("The Founders") on crimson Sovereign Army dress, as on Navy dress 1 & 2
          if (eggs || (L.armyRank | 0) === 30 || (L.armyRank | 0) === 20) {
            const rw7 = 0.0105, rx = 0.052 + 1.5 * rw7, ry = 1.372 + 0.0125, rz = torsoZ(rx, ry) + 0.0068, rW = torsoW(ry, rx);
            m.cls = 0;
            m.geo(new THREE.BoxGeometry(0.036, 0.0115, 0.0026), new THREE.Matrix4().makeTranslation(rx, ry, rz), C(0xd4af45), rW, 0.22);
            m.geo(new THREE.BoxGeometry(0.033, 0.0092, 0.0028), new THREE.Matrix4().makeTranslation(rx, ry, rz + 0.0006), C(0xe8721c), rW, 0.42);
            m.geo(new THREE.BoxGeometry(0.019, 0.0094, 0.0030), new THREE.Matrix4().makeTranslation(rx, ry, rz + 0.0009), C(0x131a2c), rW, 0.42);
            const vg = C(0xfff4c2), vz = rz + 0.0028;
            m.geo(new THREE.BoxGeometry(0.0018, 0.0076, 0.0016), new THREE.Matrix4().makeTranslation(rx - 0.0048, ry, vz).multiply(new THREE.Matrix4().makeRotationZ(0.28)), vg, rW, 0.16);
            m.geo(new THREE.BoxGeometry(0.0018, 0.0076, 0.0016), new THREE.Matrix4().makeTranslation(rx - 0.0022, ry, vz).multiply(new THREE.Matrix4().makeRotationZ(-0.28)), vg, rW, 0.16);
            for (const ix of [0.0018, 0.0054]) m.geo(new THREE.BoxGeometry(0.0017, 0.0074, 0.0016), new THREE.Matrix4().makeTranslation(rx + ix, ry, vz), vg, rW, 0.16);
            m.cls = 2;
          }
          for (let k = 0; k < 4; k++) { const mx2 = 0.046 + k * 0.0165, my0 = 1.372 - rows * (rh + 0.0012) - 0.012; m.cls = 0; const md = new THREE.CylinderGeometry(0.007, 0.007, 0.0026, k % 2 ? 6 : 12); md.rotateX(Math.PI / 2); m.geo(md, new THREE.Matrix4().makeTranslation(mx2, my0 - 0.014, torsoZ(mx2, my0 - 0.014) + 0.0068), k % 2 ? C(0xf0cc64) : gold, torsoW(my0 - 0.014, mx2), 0.22); m.cls = 2; }
        }
      }
    } else if (U === 11) {
      // ---- Army Fatigues: olive drab field jacket and trousers, fall collar, dull buttons, breast pockets, cloth shoulder
      // straps, dark utility belt, patrol cap; rank subdued, dressed by the same earned rank
      const btnD = mixC(coatC, dark, 0.5), cc = mixC(coatC, dark, 0.07), sub = C(0x1d1e18);
      m.cls = 2;
      tube(m, { pts: [[0, 1.44, -0.008], [0, 1.488, -0.011]], rings: 2, segs: R(22, 14, 8), rad: (t) => [0.06 + 0.003 * t, 0.058 + 0.002 * t], col: () => cc, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.88 });
      for (const sx of [1, -1]) {
        const k = (y) => clamp((y - 1.392) / 0.064, 0, 1), xa = (y) => sx * lerp(0.036, 0.006, k(y)), xb = (y) => sx * lerp(0.05, 0.064, k(y));
        overlay(1.392, 1.456, sx > 0 ? xa : xb, sx > 0 ? xb : xa, cc, 0.0062, 3, 4, 0.88, 2);
        if (D < 2) {   // collar rank insignia: officers' bars/leaves, generals' stars, subdued
          const cxp = sx * 0.04, cyp = 1.424;
          if (AR.tier === 3) { const n = AR.g <= 2 ? AR.g : AR.g === 3 ? 2 : Math.min(2, AR.g - 3); for (let q = 0; q < n; q++) { const g = new THREE.BoxGeometry(AR.g >= 4 ? 0.009 : 0.006, 0.0045, 0.002); m.geo(g, new THREE.Matrix4().makeTranslation(cxp + sx * q * 0.009, cyp, torsoZ(cxp, cyp) + 0.0082), sub, torsoW(cyp, cxp), 0.6); } }
          else if (AR.tier >= 4) { const n = AR.tier === 5 ? 3 : 1; for (let q = 0; q < n; q++) armyStar(cxp + sx * (q - (n - 1) / 2) * 0.011, cyp, torsoZ(cxp, cyp) + 0.0082, 0.005, sub, torsoW(cyp, cxp), undefined, 0.6); }
        }
      }
      m.cls = 0;
      if (D < 2) for (const by of [1.405, 1.33, 1.255, 1.18, 1.105]) tunicButton(0.0, by, btnD, 0.0056, 0.0046);
      m.cls = 2;
      if (D < 2) overlay(1.0, 1.44, () => -0.0011, () => 0.0011, mixC(coatC, dark, 0.25), 0.0034, 1, 6);
      if (D < 2) { tunicPockets(coatC, btnD, { skirt: false }); tunicStraps(coatC, btnD); }
      if (D < 2) {   // sewn tapes over the breast pockets: the branch over the left, the wearer's own name over the right;
        // the ribbons the wearer has earned above the branch tape, the VII ribbon (an award) at their head; rank is on the
        // collar and the shoulder straps, never over the tapes or the ribbons
        const tape = C(0x77744c), ink = C(0x0b0b09), ty = 1.334;   // a lighter field than the cloth, so the black lettering reads
        chestTape(L.service === 'air' ? 'AIR FORCE' : L.service === 'navy' ? 'NAVY' : L.service === 'marine' ? 'MARINES' : 'ARMY', 0.101, ty, 0.05, 0.0135, tape, ink);
        chestTape(L.tape || '', -0.101, ty, 0.05, 0.0135, tape, ink, 0.0115);   // sewn over the cross strap's path, so it stands above the strap
        const vii = !!(L.eggs || (L.armyRank | 0) === 30 || (L.armyRank | 0) === 20);
        if (L.ribbons?.length || vii) ribbonRack(L.ribbons, 0.101, ty + 0.0085, vii, 9);
        sleeveMarks();   // the command's tab and patch on the left sleeve
      }
      if (D < 2) for (const sd of ['L', 'R']) {   // subdued rank on the shoulder straps / chest patch
        const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1, mx = (sg * 0.074 + A[0] - sg * 0.008) / 2, w = W(['clav' + sd, 0.5], ['chest', 0.5]);
        m.cls = 0;
        // every mark sits on the strap's own face: the strap is tilted down the shoulder, so each goes through the same tilt
        const tilt = new THREE.Matrix4().makeTranslation(mx, 1.468, -0.012).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14));
        if (AR.tier === 2) for (let q = 0; q < Math.min(3, AR.g - 4); q++) m.geo(new THREE.BoxGeometry(0.0032, 0.0018, 0.028), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (q - 1) * 0.008, 0.0038, 0)), sub, w, 0.6);
        else if (AR.tier === 3) {   // company and field officers: their bars, leaf or eagle, subdued, on the strap
          const g = AR.g;
          if (g <= 3) { const n = g === 3 ? 2 : 1; for (let q = 0; q < n; q++) m.geo(new THREE.BoxGeometry(0.0062, 0.0018, 0.022), tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (0.004 - (q - (n - 1) / 2) * 0.0095), 0.0038, 0)), sub, w, 0.6); }
          else { const lf = new THREE.SphereGeometry(0.0068, 8, 5); lf.scale(g <= 5 ? 1.3 : 1.5, 0.22, g <= 5 ? 0.8 : 0.7); m.geo(lf, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * 0.004, 0.0036, 0)), sub, w, 0.6); }
        }
        // generals and the Sovereign: black stars on the field shoulder straps (the Sovereign's seven in a 2-3-2 pattern)
        if (AR.tier === 5) for (const [fx, fz] of [[-0.0135, -0.0095], [-0.0135, 0.0095], [0, -0.0125], [0, 0], [0, 0.0125], [0.0135, -0.0095], [0.0135, 0.0095]]) boardStar(tilt, sg * fx, fz, 0.0031, 0.0044, C(0x0b0b0d), w, sg, 0.5);
        else if (AR.tier === 4) { const ns = Math.max(1, Math.min(5, AR.g - 6)); for (let q = 0; q < ns; q++) boardStar(tilt, sg * (q - (ns - 1) / 2) * 0.0115, 0, 0.0031, 0.0048, C(0x0b0b0d), w, sg, 0.5); }
        m.cls = 2;
      }
      { const lth = C(0x5a3418); tunicBelt(lth, C(0xc9a14a), { ya: 1.03, yb: 1.072, plateW: 0.036, rough: 0.42 }); crossStrap(lth); }   // the same brown leather belt and cross strap as the service tunic
      armyChevrons(AR.chev, AR.rock, AR.star, C(0x2a2c22), C(0x6e7050));
    }
    m.cls = 2;
    if (U === 1 || U === 7) {   // (4, the Army Dress Uniform, is drawn by rank below: JAP-83)
      // a high choke collar closed at the throat, in the coat's cloth (the College's full dress: its blue facing), edged with gold
      const cc = U === 1 ? mixC(coatC, dark, 0.04) : U === 7 ? C(UNI.collar) : coatC;
      tube(m, { pts: [[0, 1.44, -0.008], [0, 1.505, -0.01]], rings: 2, segs: R(22, 14, 8), rad: (t) => [0.058 + 0.004 * t, 0.056 + 0.003 * t], col: () => cc, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.8 });
      tube(m, { pts: [[0, 1.5, -0.01], [0, 1.507, -0.01]], rings: 1, segs: R(22, 14, 8), rad: () => [0.0625, 0.06], col: () => gold, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.3 });
      if ((U === 4 || U === 7) && D < 2) {   // army: gold collar tabs (the College's badges, on its full dress)
        for (const sx of [1, -1]) { const g = new THREE.BoxGeometry(0.012, 0.03, 0.003); m.geo(g, new THREE.Matrix4().makeTranslation(sx * 0.03, 1.474, 0.046), gold, W(['chest', 1]), 0.3); }
      }
      // a placket of gold buttons down the front
      m.cls = 0;
      // the Seven-Star Admiral's whites are cut like his blues: double-breasted, two rows of four gold buttons
      if (D < 2 && U === 1 && eggs) for (const by of [1.37, 1.28, 1.19, 1.10]) for (const sx of [1, -1]) { const g = new THREE.SphereGeometry(0.0072, 8, 5); g.scale(1, 1, 0.45); m.geo(g, new THREE.Matrix4().makeTranslation(sx * 0.052, by, torsoZ(sx * 0.052, by) + 0.0044), brass, torsoW(by, sx * 0.052), 0.25); }
      else if (D < 2) for (const by of [1.40, 1.33, 1.26, 1.19, 1.12, 1.05, 0.98]) { const g = new THREE.SphereGeometry(0.0068, 8, 5); g.scale(1, 1, 0.45); m.geo(g, new THREE.Matrix4().makeTranslation(0, by, torsoZ(0, by) + 0.0042), brass, torsoW(by, 0), 0.25); }
      if (D < 2 && !(U === 1 && eggs)) overlay(0.95, 1.44, () => -0.0012, () => 0.0012, mixC(coatC, dark, 0.18), 0.0036, 1, 6);
      if (U === 7) {
        // the College's full dress: a white belt with a brass plate, and the tunic's back skirts are the coat's own
        tunicBelt(C(UNI.belt), brass, { ya: 1.036, yb: 1.076, plateW: 0.046, rough: 0.55, lift: 0.003 });
      }
    } else if (U === 8) {
      // drill order: a drab blouse closed to the throat with five dull buttons, box-pleated breast pockets under buttoned
      // flaps, cloth shoulder straps, and the khaki web belt with its brass buckle centred
      const btnD = mixC(coatC, dark, 0.45), cc = mixC(coatC, dark, 0.07);
      // the fall collar: a low band round the neck and its two points turned down over the chest
      tube(m, { pts: [[0, 1.44, -0.008], [0, 1.488, -0.011]], rings: 2, segs: R(22, 14, 8), rad: (t) => [0.06 + 0.003 * t, 0.058 + 0.002 * t], col: () => cc, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.85 });
      for (const sx of [1, -1]) {
        const k = (y) => clamp((y - 1.392) / 0.064, 0, 1), xa = (y) => sx * lerp(0.036, 0.006, k(y)), xb = (y) => sx * lerp(0.05, 0.064, k(y));
        overlay(1.392, 1.456, sx > 0 ? xa : xb, sx > 0 ? xb : xa, cc, 0.0062, 3, 4, 0.85, 2);
      }
      m.cls = 0;
      if (D < 2) for (const by of [1.405, 1.33, 1.255, 1.18, 1.105]) tunicButton(0.0, by, btnD, 0.0056, 0.0046);
      m.cls = 2;
      if (D < 2) overlay(1.0, 1.44, () => -0.0011, () => 0.0011, mixC(coatC, dark, 0.25), 0.0034, 1, 6);
      if (D < 2) { tunicPockets(coatC, btnD, { skirt: false }); tunicStraps(coatC, btnD); }
      tunicBelt(C(UNI.web), brass, { ya: 1.03, yb: 1.075, plateW: 0.04, rough: 0.85 });
    } else if (U === 10) {
      // the greatcoat: heavy cloth closed double-breasted to the throat, two rows of four brass buttons, a broad collar
      // turned down over the shoulders, cloth shoulder straps (an officer's carry his pips), deep turned-back cuffs and,
      // on the realistic figure, skirts to mid-thigh with a half-belt behind (human.js dressCoatSkirt)
      const cc = mixC(coatC, dark, 0.1), edge = mixC(coatC, dark, 0.3);
      tube(m, { pts: [[0, 1.438, -0.008], [0, 1.5, -0.012]], rings: 2, segs: R(22, 14, 8), rad: (t) => [0.064 + 0.004 * t, 0.062 + 0.003 * t], col: () => cc, w: () => W(['neck', 0.4], ['chest', 0.6]), rough: 0.9 });
      for (const sx of [1, -1]) {
        // the collar's broad points, falling from the neck onto the chest and out towards the shoulder
        const k = (y) => clamp((y - 1.36) / 0.1, 0, 1), xa = (y) => sx * lerp(0.03, 0.008, k(y)), xb = (y) => sx * lerp(0.1, 0.086, k(y));
        overlay(1.36, 1.46, sx > 0 ? xa : xb, sx > 0 ? xb : xa, cc, 0.0068, 3, 4, 0.9, 2);
        overlay(1.36, 1.364, sx > 0 ? xa : xb, sx > 0 ? xb : xa, edge, 0.0074, 3, 1, 0.9, 2);
      }
      m.cls = 0;
      if (D < 2) for (const by of [1.33, 1.25, 1.17, 1.09]) for (const sx of [1, -1]) tunicButton(sx * 0.056, by, brass, 0.0074, 0.0046);
      m.cls = 2;
      // the edge of the outer front, from the collar to the skirts
      if (D < 2) overlay(0.95, 1.36, () => -0.087, () => -0.084, edge, 0.0036, 1, 6);
      if (D < 2) {
        tunicStraps(coatC, brass);
        if (svcR > 0) for (const sd of ['L', 'R']) {   // an officer's rank on the straps: a pip for each step
          const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1, x0 = sg * 0.074, x1 = A[0] - sg * 0.008, len = Math.abs(x1 - x0), mx = (x0 + x1) / 2;
          const tilt = new THREE.Matrix4().makeTranslation(mx, 1.468, -0.012).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14)), w = W(['clav' + sd, 0.5], ['chest', 0.5]);
          m.cls = 0;
          for (let q = 0; q < Math.min(3, svcR); q++) { const g = new THREE.OctahedronGeometry(0.0062, 0); g.scale(1, 0.4, 1); m.geo(g, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (len * 0.12 - q * 0.016), 0.006, 0)), gold, w, 0.3); }
          m.cls = 2;
        }
      }
    } else if (U === 2) {
      // officer blues: double-breasted, two rows of gold buttons
      m.cls = 0;
      if (D < 2) for (const by of [1.37, 1.28, 1.19, 1.10]) for (const sx of [1, -1]) { const g = new THREE.SphereGeometry(0.0072, 8, 5); g.scale(1, 1, 0.45); m.geo(g, new THREE.Matrix4().makeTranslation(sx * 0.052, by, torsoZ(sx * 0.052, by) + 0.0044), brass, torsoW(by, sx * 0.052), 0.25); }
    } else if (U === 3) {
      // enlisted blues: the jumper's flap collar lying over the shoulders, white stripes on it
      m.cls = 2;
      overlay(1.33, 1.47, (y) => -0.15, (y) => 0.15, C(0x0e1530), 0.004, 8, 3);
      if (D < 2) for (const yy of [1.345, 1.355, 1.365]) overlay(yy, yy + 0.003, (y) => -0.14, (y) => 0.14, C(0xf1f0ea), 0.005, 8, 1, 0.6, 3);
    }
    // shoulder boards: gold for officers (and always for the Commander-in-Chief); raised cleanly above the coat shoulder
    if ((U !== 3 && U !== 8 && U !== 10 && U !== 4 && U !== 11) || (eggs && U !== 4 && U !== 11)) {
      m.cls = 0;
      const plain = cadetU;   // a cadet's plain straps in the facing colour (a midshipman's, the coat's own), buttoned
      for (const sd of ['L', 'R']) {
        const A = J['upperArm' + sd], sg = sd === 'L' ? 1 : -1;
        const x0 = sg * 0.072, x1 = A[0] - sg * 0.002, yy = U === 1 ? 1.486 : 1.474;   // the whites' heavier shoulder sits higher: the boards ride on top of it
        const len = Math.abs(x1 - x0);
        const mx = (x0 + x1) / 2, mz = -0.012;
        const tilt = new THREE.Matrix4().makeTranslation(mx, yy, mz).multiply(new THREE.Matrix4().makeRotationZ(-sg * 0.14));
        const baseG = new THREE.BoxGeometry(len, 0.014, 0.054);
        m.geo(baseG, tilt, U === 7 ? C(UNI.collar) : plain ? C(UNI.coat) : U === 4 ? C(0x283524) : C(0x131b2c), W(['clav' + sd, 0.5], ['chest', 0.5]), 0.55);
        const topG = new THREE.BoxGeometry(len - 0.004, 0.007, 0.048);
        const topM = tilt.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.009, 0));
        m.geo(topG, topM, eggs ? C(0xe8c45a) : plain ? mixC(C(UNI.collar ?? UNI.coat), dark, 0.08) : gold, W(['clav' + sd, 0.5], ['chest', 0.5]), plain ? 0.7 : 0.24);
        if (D < 2) {
          if (plain) {
            const bt = new THREE.SphereGeometry(0.0058, 8, 5); bt.scale(1, 0.5, 1);
            m.geo(bt, tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-sg * len * 0.36, 0.014, 0)), brass, W(['clav' + sd, 0.5], ['chest', 0.5]), 0.28);
          } else if (eggs) {
            // Seven-Star Supreme Commander shoulder plate: 7 bold, clearly separated gleaming stars in a wide 2-3-2 diamond constellation
            const starPos = [
              [-0.36, -0.0135], [-0.36, 0.0135],
              [0.0,   -0.0165], [0.0,   0.0],    [0.0,   0.0165],
              [0.36,  -0.0135], [0.36,  0.0135],
            ];
            for (const [fx, fz] of starPos) {
              const st = new THREE.CylinderGeometry(0.0058, 0.0062, 0.0052, 5);
              const stM = tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (len * fx), 0.0168, fz));
              m.geo(st, stM, C(0xffffff), W(['clav' + sd, 0.5], ['chest', 0.5]), 0.12);
            }
          } else {
            const st = new THREE.SphereGeometry(0.0065, 6, 4); st.scale(1, 0.45, 1);
            const stM = tilt.clone().multiply(new THREE.Matrix4().makeTranslation(sg * (len * 0.32), 0.014, 0));
            m.geo(st, stM, C(0xf7f2e0), W(['clav' + sd, 0.5], ['chest', 0.5]), 0.25);
          }
        }
      }
    }
    // the wearer's name opposite the ribbons: a plate on the right breast of the dress coats (none under a general's sash,
    // which crosses the right breast), and the command's tab and patch on the left sleeve
    if (D < 2 && L.tape && !cadetU && ((U >= 1 && U <= 3) || (U === 4 && AR.tier < 4))) chestTape(L.tape, -0.072, 1.356, 0.046, 0.0105, C(0x111111), C(0xf2f0e6), 0.0062, 0.3);
    if (U !== 7 && U !== 8 && U !== 9 && U !== 10) sleeveMarks();
    // the ribbon rack on the wearer's left breast: rows of three, the colours of service earned (the College's full dress
    // wears the cadet's own rack, drawn with the service dress above; the drill blouse wears none)
    // look[36]: dressed from a service record (game/military.js), so only the ribbons it holds (look[32]) and no medals
    if (D < 2 && U !== 7 && U !== 8 && U !== 10 && U !== 4 && U !== 11 && !cadetU && !L.record) {
      const RIB = [0xb8343a, 0x1f3a7a, 0xd8b84a, 0x2e7a46, 0xe8e2d0, 0x6a3a8a, 0xd07a2a, 0x2a6a7a, 0x8a1c3c];
      // look[32]: the wearer's own rack, each ribbon as its woven stripes, the senior first: worn exactly as earned. Only
      // the record's empty rack is an empty breast
      const own = (Array.isArray(L.ribbons) ? L.ribbons : []).slice(0, 18).filter((S) => Array.isArray(S) && S.length);   // nobody wears a ribbon they have not earned: no record, no rack
      const rows = own ? Math.ceil(own.length / 3) : eggs ? 4 : U === 3 ? 2 : 3, rw = 0.0105, rh = 0.0085;
      m.cls = 0;
      if (own) {
        let i = 0;
        for (let j = 0; j < rows; j++) {
          const inRow = j === 0 ? own.length - 3 * (rows - 1) : 3, xs = 0.052 + (3 - inRow) * rw / 2;   // a short top row centred
          for (let q = 0; q < inRow; q++, i++) {
            const S = own[i], x = xs + q * rw, y = 1.372 - j * (rh + 0.0012), sw = (rw - 0.0008) / S.length;
            for (let a = 0; a < S.length;) { let b = a + 1; while (b < S.length && S[b] === S[a]) b++; const cx = x + 0.0004 + (a + b) / 2 * sw;
              m.geo(new THREE.BoxGeometry((b - a) * sw, rh, 0.0022), new THREE.Matrix4().makeTranslation(cx, y, torsoZ(cx, y) + 0.0052), C(S[a]), torsoW(y, cx), 0.45); a = b; }
          }
        }
      } else for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) {
        const x = 0.052 + i * rw, y = 1.372 - j * (rh + 0.0012);
        const g = new THREE.BoxGeometry(rw - 0.0008, rh, 0.0022);
        m.geo(g, new THREE.Matrix4().makeTranslation(x + rw / 2, y, torsoZ(x + rw / 2, y) + 0.0052), C(RIB[(j * 3 + i) % RIB.length]), torsoW(y, x), 0.45);
      }
      if (eggs) {
        // Sovereign VII Supreme Command Ribbon Bar (Royal Orange, Gold & Obsidian with unmistakable raised gold Roman V I I)
        const rx = 0.052 + 1.5 * rw, ry = 1.372 + 0.0125, rz = torsoZ(rx, ry) + 0.0068, rW = torsoW(ry, rx);
        m.geo(new THREE.BoxGeometry(0.036, 0.0115, 0.0026), new THREE.Matrix4().makeTranslation(rx, ry, rz), C(0xd4af45), rW, 0.22);
        m.geo(new THREE.BoxGeometry(0.033, 0.0092, 0.0028), new THREE.Matrix4().makeTranslation(rx, ry, rz + 0.0006), C(0xe8721c), rW, 0.42);
        m.geo(new THREE.BoxGeometry(0.019, 0.0094, 0.0030), new THREE.Matrix4().makeTranslation(rx, ry, rz + 0.0009), C(0x131a2c), rW, 0.42);
        const vg = C(0xfff4c2), vz = rz + 0.0028;
        // Letter 'V' (as in Victor)
        m.geo(new THREE.BoxGeometry(0.0018, 0.0076, 0.0016), new THREE.Matrix4().makeTranslation(rx - 0.0048, ry, vz).multiply(new THREE.Matrix4().makeRotationZ(0.28)), vg, rW, 0.16);
        m.geo(new THREE.BoxGeometry(0.0018, 0.0076, 0.0016), new THREE.Matrix4().makeTranslation(rx - 0.0022, ry, vz).multiply(new THREE.Matrix4().makeRotationZ(-0.28)), vg, rW, 0.16);
        // 'I' and 'I'
        for (const ix of [0.0018, 0.0054]) {
          m.geo(new THREE.BoxGeometry(0.0017, 0.0074, 0.0016), new THREE.Matrix4().makeTranslation(rx + ix, ry, vz), vg, rW, 0.16);
        }
      }
      // Full Dress Regalia: suspended full-size medals below the ribbon rack, eight-pointed breast star, golden braided aiguillette, and ceremonial sword belt
      if ((((U === 1 || U === 2) && !cadetU) || eggs) && !L.record) {
        const medCols = [0x9e1b2a, 0x163878, 0xc99c2e, 0x1d6840, 0x6a1e5c];
        const mCount = own ? Math.min(5, own.length) : eggs ? 5 : 4, my0 = 1.372 - rows * (rh + 0.0012) - 0.012;
        for (let k = 0; k < mCount; k++) {
          const mx = 0.044 + k * 0.0165, mz = torsoZ(mx, my0) + 0.006;
          // silk drape ribbon
          const dr = new THREE.BoxGeometry(0.011, 0.022, 0.0024);
          m.geo(dr, new THREE.Matrix4().makeTranslation(mx, my0, mz), C(own ? own[k][own[k].length >> 1] : medCols[k % medCols.length]), torsoW(my0, mx), 0.45);
          // gold medallion / star suspended beneath
          const md = new THREE.CylinderGeometry(0.0072, 0.0072, 0.0026, k % 2 ? 6 : 12); md.rotateX(Math.PI / 2);
          m.geo(md, new THREE.Matrix4().makeTranslation(mx, my0 - 0.017, torsoZ(mx, my0 - 0.017) + 0.0068), k % 2 ? C(0xf0cc64) : gold, torsoW(my0 - 0.017, mx), 0.22);
        }
        // Eight-pointed Order / Admiralty breast star on lower-left chest
        const sx = 0.088, sy = 1.248, sz = torsoZ(sx, sy) + 0.0072, sw = torsoW(sy, sx);
        for (let a = 0; a < 4; a++) {
          const ray = new THREE.BoxGeometry(0.028, 0.0052, 0.0026);
          const rm = new THREE.Matrix4().makeTranslation(sx, sy, sz).multiply(new THREE.Matrix4().makeRotationZ((a * Math.PI) / 4));
          m.geo(ray, rm, C(0xf3d474), sw, 0.2);
        }
        const core = new THREE.CylinderGeometry(0.0068, 0.0068, 0.0034, 14); core.rotateX(Math.PI / 2);
        m.geo(core, new THREE.Matrix4().makeTranslation(sx, sy, sz + 0.0014), C(0x162b5c), sw, 0.3);
        // Golden braided aiguillette looping from right shoulder board across right chest to tunic buttons
        for (let lp = 0; lp < 2; lp++) {
          const pts = [];
          for (let t = 0; t <= 8; t++) {
            const u = t / 8;
            const ax = lerp(-0.148, -0.014, u);
            const ay = lerp(1.448, 1.345 - lp * 0.032, u) - Math.sin(u * Math.PI) * (0.045 + lp * 0.032);
            const az = torsoZ(ax, ay) + 0.0095 + lp * 0.002;
            pts.push([ax, ay, az]);
          }
          tube(m, { pts, rings: 9, segs: 6, rough: 0.24, rad: () => [0.0046, 0.0046], col: () => C(0xe8c454), w: () => W(['chest', 1]), capBot: true, capTop: true });
        }
        // Two hanging gilt aiguillette tips on right chest
        for (let tp = 0; tp < 2; tp++) {
          const tx = -0.028 - tp * 0.016, ty = 1.318 - tp * 0.014, tz = torsoZ(tx, ty) + 0.011;
          const ag = new THREE.CylinderGeometry(0.0026, 0.0038, 0.036, 8);
          m.geo(ag, new THREE.Matrix4().makeTranslation(tx, ty, tz), C(0xf5d672), torsoW(ty, tx), 0.18);
        }
        // Ceremonial gold-and-navy dress sword belt with gilt buckle around the waist
        const by = 1.078, bwR = 0.132 * bw, bdR = 0.098 * bw;
        const belt = new THREE.CylinderGeometry(bwR, bwR * 1.01, 0.036, R(24, 14, 10), 1, true);
        belt.scale(1, 1, bdR / bwR);
        m.geo(belt, new THREE.Matrix4().makeTranslation(0, by, 0.002), C(0x16223c), W(['spine', 0.65], ['hips', 0.35]), 0.42);
        for (const dy of [-0.014, 0.014]) {
          const trim = new THREE.CylinderGeometry(bwR + 0.0025, bwR + 0.0025, 0.006, R(24, 14, 10), 1, true);
          trim.scale(1, 1, (bdR + 0.0025) / (bwR + 0.0025));
          m.geo(trim, new THREE.Matrix4().makeTranslation(0, by + dy, 0.002), gold, W(['spine', 0.65], ['hips', 0.35]), 0.24);
        }
        const bkl = new THREE.BoxGeometry(0.044, 0.038, 0.009);
        m.geo(bkl, new THREE.Matrix4().makeTranslation(0, by, torsoZ(0, by) + 0.012), C(0xf2cf66), W(['spine', 0.65], ['hips', 0.35]), 0.2);
      }
    }
    // sleeve lace: navy officers' gold stripes (a broad one and narrower above; more for the Commander-in-Chief), army cuff trim
    for (const s2 of [1, -1]) {
      const sd = s2 > 0 ? 'L' : 'R';
      const E = J['foreArm' + sd], H = J['hand' + sd];
      const lace = U === 7 ? [0.012] : L.service !== 'navy' || U === 3 || U === 10 || cadetU ? [] : eggs ? [0.0, 0.025, 0.038, 0.051, 0.064, 0.077, 0.090] : [0.0, 0.03, 0.044];
      m.cls = 0;
      if (U === 7 || U === 10) {   // the cuff, from the wrist a hand's breadth up the sleeve: the College's in its facing colour, a greatcoat's turned back
        const u = U === 10 ? 0.9 : 0.915, px = lerp(E[0], H[0], u), py = lerp(E[1], H[1], u), pz = lerp(E[2], H[2], u), rr = lerp(0.043, 0.036, u) * Math.sqrt(bw) + (U === 10 ? 0.0045 : 0.003);
        const g = new THREE.CylinderGeometry(rr, rr * 0.98, U === 10 ? 0.07 : 0.045, R(16, 10, 6), 1, true);
        m.cls = 2; m.geo(g, new THREE.Matrix4().makeTranslation(px, py, pz), U === 10 ? mixC(C(UNI.coat), dark, 0.12) : C(UNI.collar), W(['foreArm' + sd, 1]), 0.85); m.cls = 0;
      }
      for (const off of lace) {
        const u = 0.86 - off * 2.2;
        const px = lerp(E[0], H[0], u), py = lerp(E[1], H[1], u), pz = lerp(E[2], H[2], u);
        const rr = lerp(0.043, 0.036, u) * Math.sqrt(bw) + 0.0035, h = off === 0.0 ? 0.016 : 0.0065;
        const g = new THREE.CylinderGeometry(rr, rr * 0.98, h, R(16, 10, 6), 1, true);
        m.geo(g, new THREE.Matrix4().makeTranslation(px, py, pz), gold, W(['foreArm' + sd, 1]), 0.3);
      }
      // Ornate gold Austrian knots (braided trefoil & multi-loop soutache) climbing up the outer forearm above the 7 wrist cuff stripes
      if (eggs && L.service === 'navy' && U !== 3 && U !== 10) {
        const knotGold = C(0xf0ce66);
        const knotTiers = [
          { u: 0.56, r: 0.013, dy: 0.0, dz: 0.0 },
          { u: 0.50, r: 0.011, dy: 0.0, dz: -0.011 },
          { u: 0.50, r: 0.011, dy: 0.0, dz: 0.011 },
          { u: 0.43, r: 0.014, dy: 0.0, dz: 0.0 },
          { u: 0.36, r: 0.011, dy: 0.0, dz: -0.010 },
          { u: 0.36, r: 0.011, dy: 0.0, dz: 0.010 },
          { u: 0.29, r: 0.012, dy: 0.0, dz: 0.0 },
        ];
        for (const kt of knotTiers) {
          const kx = lerp(E[0], H[0], kt.u), ky = lerp(E[1], H[1], kt.u), kz = lerp(E[2], H[2], kt.u);
          const armR = lerp(0.045, 0.036, kt.u) * Math.sqrt(bw) + 0.0038;
          const loop = new THREE.TorusGeometry(kt.r, 0.0024, 6, 14);
          loop.rotateY(Math.PI / 2);
          m.geo(loop, new THREE.Matrix4().makeTranslation(kx + s2 * armR, ky + kt.dy, kz + kt.dz), knotGold, W(['foreArm' + sd, 1]), 0.2);
        }
        // Central vertical gold braid stem connecting the Austrian knot loops up the sleeve
        const sx0 = lerp(E[0], H[0], 0.44), sy0 = lerp(E[1], H[1], 0.44), sz0 = lerp(E[2], H[2], 0.44);
        const armMidR = 0.042 * Math.sqrt(bw) + 0.0032;
        const stem = new THREE.CylinderGeometry(0.0024, 0.0024, 0.095, 6);
        m.geo(stem, new THREE.Matrix4().makeTranslation(sx0 + s2 * armMidR, sy0, sz0), knotGold, W(['foreArm' + sd, 1]), 0.2);
      }
    }
  }
  // the institution lapel pin: distinct silhouette & emblem per school, proud of the lapel/breast
  if (INST_PIN[L.instPin] && D < 2 && (L.uniform | 0) !== 11 && !(svcK >= 1 && svcK <= 3 && (L.instPin | 0) !== svcK)) {   // no school pin on field dress; in uniform, only your own service's school (no anchor on an Army tunic)
    const [f, hrt] = INST_PIN[L.instPin], k = L.instPin;
    const py = UNI ? 1.318 : 1.374, px = -0.084;
    const pz = torsoZ(px, py) + (UNI ? 0.0068 : 0.0064), w = torsoW(py, px);
    const put = (g, dx, dy, dz, col, rough = 0.28, rz = 0) => {
      const mat4 = new THREE.Matrix4().makeTranslation(px + dx, py + dy, pz + dz);
      if (rz) mat4.multiply(new THREE.Matrix4().makeRotationZ(rz));
      m.geo(g, mat4, C(col), w, rough);
    };
    m.cls = 0;
    if (k === 2) {
      // Naval Academy: gilt-rimmed deep navy oval shield with a golden fouled anchor
      const rim = new THREE.CylinderGeometry(0.0125, 0.0125, 0.0022, 16, 1); rim.rotateX(Math.PI / 2); rim.scale(0.86, 1.15, 1);
      const fld = new THREE.CylinderGeometry(0.0104, 0.0104, 0.0024, 16, 1); fld.rotateX(Math.PI / 2); fld.scale(0.86, 1.15, 1);
      put(rim, 0, 0, 0, 0xd8b24c, 0.22);
      put(fld, 0, 0, 0.0006, f, 0.35);
      put(new THREE.BoxGeometry(0.0024, 0.015, 0.0024), 0, 0.0, 0.0018, 0xf0ce66, 0.2);          // anchor shank
      put(new THREE.BoxGeometry(0.0085, 0.002, 0.0024), 0, 0.0042, 0.0018, 0xf0ce66, 0.2);       // crossbar
      const ring = new THREE.TorusGeometry(0.0024, 0.0008, 6, 10);
      put(ring, 0, 0.008, 0.0018, 0xf0ce66, 0.2);                                                 // top ring
      const fluke = new THREE.TorusGeometry(0.0056, 0.0011, 6, 12, Math.PI); fluke.rotateZ(Math.PI);
      put(fluke, 0, -0.0022, 0.0018, 0xf0ce66, 0.2);                                              // curved flukes
    } else if (k === 1) {
      // Military College: gilt-rimmed crimson diamond/octagonal shield with crossed gold sabers & star
      const rim = new THREE.CylinderGeometry(0.013, 0.013, 0.0022, 8, 1); rim.rotateX(Math.PI / 2);
      const fld = new THREE.CylinderGeometry(0.0108, 0.0108, 0.0024, 8, 1); fld.rotateX(Math.PI / 2);
      put(rim, 0, 0, 0, 0xd8b24c, 0.22);
      put(fld, 0, 0, 0.0006, f, 0.35);
      put(new THREE.BoxGeometry(0.015, 0.002, 0.0024), 0, 0, 0.0018, 0xf0ce66, 0.2, 0.72);       // saber 1
      put(new THREE.BoxGeometry(0.015, 0.002, 0.0024), 0, 0, 0.0018, 0xf0ce66, 0.2, -0.72);      // saber 2
      const st = new THREE.CylinderGeometry(0.0032, 0.0032, 0.0026, 5, 1); st.rotateX(Math.PI / 2);
      put(st, 0, 0.0046, 0.002, 0xfff0b0, 0.18);                                                  // gold star
    } else {
      // Esopus University: gilt-rimmed emerald square crest with open ivory & gold book
      put(new THREE.BoxGeometry(0.022, 0.022, 0.0022), 0, 0, 0, 0xd8b24c, 0.22);
      put(new THREE.BoxGeometry(0.0185, 0.0185, 0.0024), 0, 0, 0.0006, f, 0.35);
      put(new THREE.BoxGeometry(0.0068, 0.0105, 0.0024), -0.0038, 0, 0.0018, 0xf4efe2, 0.3, 0.12);
      put(new THREE.BoxGeometry(0.0068, 0.0105, 0.0024), 0.0038, 0, 0.0018, 0xf4efe2, 0.3, -0.12);
      put(new THREE.BoxGeometry(0.0014, 0.011, 0.0026), 0, 0, 0.002, 0xd8b24c, 0.22);
    }
  }

  // ----- a people's dress: a sash over the left shoulder to the right hip, a band on the left arm, a chain of office
  // over the shoulders with its medallion, a pendant on a cord. Each is in the look (see unpackLook), none by default.
  if (L.sash != null) {
    const scol = C(L.sash), ya = 0.93, yb = 1.43, hw = 0.029;
    const cx = (y) => lerp(-0.124, 0.104, (y - ya) / (yb - ya)) * (0.92 + 0.08 * bw);
    const zBack = (x, y) => { const t = clamp((y - y0) / (y1 - y0), 0, 1), [rx0, rz0] = profAt(y), rxx = rx0 * bw, rzz = rz0 * Math.sqrt(bw), k = Math.min(0.999, Math.abs(x) / rxx);
      return lerp(0, 0.004, t) + torsoZoff(t) - rzz * Math.pow(1 - Math.pow(k, TEX), 1 / TEX) - LIFT; };
    const sc2 = (x, y) => mixC(scol, dark, 0.1 * smooth(0.55, 1, Math.abs(x) / (profAt(y)[0] * bw)) + 0.08 * smooth(yb - 0.04, yb, y));
    overlay(ya, yb, (y) => cx(y) - hw, (y) => cx(y) + hw, sc2, 0.0075, 3, 14, 0.5, 4);
    // the back: the same line, on the far side of the body, wound the other way
    { const nu = odo(3), nv = odo(14), base = m.count; m.cls = 4;
      for (let j = 0; j <= nv; j++) { const y = lerp(ya, yb, j / nv); for (let i = 0; i <= nu; i++) { const x = lerp(cx(y) - hw, cx(y) + hw, i / nu); m.vert(x, y, zBack(x, y) - 0.0075, shade(sc2(x, y), 0.12), torsoW(y, x), 0.5); } }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; m.I.push(a, c, b, b, c, d); } }
    // and over the top of the shoulder, front to back
    { const nu = od(3), ns = od(8), base = m.count, y = yb, zf = torsoZ(cx(y), y) + 0.0075, zb = zBack(cx(y), y) - 0.0075;
      for (let j = 0; j <= ns; j++) { const u = j / ns, z = lerp(zf, zb, u), yy = y + 0.05 * Math.sin(Math.PI * u) * 0.9; for (let i = 0; i <= nu; i++) { const x = lerp(cx(y) - hw, cx(y) + hw, i / nu); m.vert(x, yy, z, sc2(x, y), torsoW(y, x), 0.5); } }
      for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; m.I.push(a, b, c, b, d, c); } }
  }
  if (L.armband != null) {
    const A = J.upperArmL, E = J.foreArmL, mid = [A[0] + 0.003, A[1] - 0.085, A[2] - 0.006], ua = 0.05 * Math.sqrt(bw), fa = 0.043 * Math.sqrt(bw);
    const NA = R(20, 12, 8), acol = C(L.armband), a0 = m.count; m.cls = 2;
    for (const u of [0.2, 0.42]) {
      const px = lerp(mid[0], E[0], u), py = lerp(mid[1], E[1], u), pz = lerp(mid[2], E[2], u), rr = Math.max(lerp(ua * 1.12, fa * 1.04, u), lerp(ua * 1.04, fa, u)) + 0.0045;
      for (let i = 0; i <= NA; i++) { const t = i / NA * Math.PI * 2; m.vert(px + rr * Math.cos(t), py, pz + rr * Math.sin(t), shade(acol, 0.25 * smooth(0.15, -0.85, Math.cos(t))), W(['upperArmL', 1]), 0.85); }
    }
    for (let i = 0; i < NA; i++) { const up = a0 + i, lo = a0 + NA + 1 + i; m.I.push(lo, up, lo + 1, up, up + 1, lo + 1); }
  }
  if (L.chain) {
    const gold = C(L.chain === 2 ? 0xb8bcc4 : 0xc9a24a), N = R(34, 20, 12);
    m.cls = 0;
    for (let i = 0; i <= N; i++) {
      const s2 = i / N * 2 - 1, x = 0.09 * s2 * (0.92 + 0.08 * bw), y = 1.282 + 0.17 * s2 * s2, z = torsoZ(x, y) + 0.0078;
      const g = new THREE.SphereGeometry(0.0062, R(6, 5, 4), R(4, 3, 3)); g.scale(1, 0.72, 0.55);
      m.geo(g, new THREE.Matrix4().makeTranslation(x, y, z), i % 2 ? gold : shade(gold, 0.22), torsoW(y, x), 0.3);
    }
    { const y = 1.252, z = torsoZ(0, y) + 0.009, g = new THREE.CylinderGeometry(0.021, 0.021, 0.004, R(20, 12, 8)); g.rotateX(Math.PI / 2);
      m.geo(g, new THREE.Matrix4().makeTranslation(0, y, z), gold, torsoW(y, 0), 0.28);
      const e = new THREE.CircleGeometry(0.012, R(16, 10, 6)); m.geo(e, new THREE.Matrix4().makeTranslation(0, y, z + 0.0023), C(L.sash ?? 0x7a1a22), torsoW(y, 0), 0.35); }
  }
  if (L.pendant != null) {
    const pc = C(L.pendant), y = 1.33, cord = C(0x1a1612);
    for (const sgn of [1, -1]) overlay(y + 0.014, 1.448, (yy) => sgn * lerp(0.003, 0.05, (yy - y) / (1.448 - y)) - 0.0017, (yy) => sgn * lerp(0.003, 0.05, (yy - y) / (1.448 - y)) + 0.0017, cord, 0.0062, 1, 6, 0.6, 0);
    const g = new THREE.CylinderGeometry(0.0135, 0.0135, 0.003, R(18, 10, 8)); g.rotateX(Math.PI / 2); m.cls = 0;
    m.geo(g, new THREE.Matrix4().makeTranslation(0, y, torsoZ(0, y) + 0.0072), pc, torsoW(y, 0), 0.22);
  }
  if (D < 2 && L.service === 'navy' && svcK === 2 && svcR >= 1 && !casual) {
    const n = Math.min(4, svcR + 1);
    for (const sd of ['L', 'R']) {
      const E = J['foreArm' + sd], H = J['hand' + sd], H2 = [H[0], H[1] + 0.022, H[2]], fa = 0.043 * Math.sqrt(bw), NA = R(18, 12, 8);
      const at = (t) => [lerp(E[0], H2[0], t), lerp(E[1], H2[1], t), lerp(E[2], H2[2], t)];
      for (let k = 0; k < n; k++) {
        const t0 = 0.83 - k * 0.042, t1 = t0 + (svcR >= 3 && k === n - 1 ? 0.03 : 0.015), a0 = m.count; m.cls = 0;
        for (const t of [t0, t1]) { const [px, py, pz] = at(t), rx = lerp(fa, fa * 0.8, t) + 0.0027, rz = lerp(fa, fa * 0.83, t) + 0.0027;
          for (let q = 0; q <= NA; q++) { const a = q / NA * Math.PI * 2; m.vert(px + rx * Math.cos(a), py, pz + rz * Math.sin(a), shade(metalC, 0.2 * smooth(0.15, -0.85, Math.cos(a))), W(['foreArm' + sd, 1]), 0.35); } }
        for (let q = 0; q < NA; q++) { const up = a0 + q, lo = a0 + NA + 1 + q; m.I.push(lo, up, lo + 1, up, up + 1, lo + 1); }
      }
    }
  }
  tag('end');
  if (L.uniform === 10) {
    // the greatcoat's skirts, from under the coat's hem to mid-thigh, parting with the legs (the realistic figure has its own)
    m.cls = 2;
    tube(m, { pts: [[0, 0.9, 0], [0, 0.63, 0.004]], rings: R(6, 4, 3), segs: R(28, 16, 10), ex: 2.2, rad: (t) => [lerp(0.172, 0.19, t) * bw, lerp(0.118, 0.136, t) * Math.sqrt(bw)], col: (t) => shade(suit, 0.12 * smooth(0.85, 1, t)), rough: 0.9, capBot: false,
      w: (t, a, x) => { const k = smooth(0.25, 1, t) * 0.5; return [[BI.hips, 1 - k], [x > 0 ? BI.thighL : BI.thighR, k]]; } });
  }
  if (skirt) {
    m.cls = 2;
    tube(m, { pts: [[0, 1.0, 0], [0, 0.56, 0.005]], rings: R(8, 4, 3), segs: R(24, 14, 10), ex: 2.2, rad: (t) => [lerp(0.165, 0.205, t) * bw, lerp(0.12, 0.15, t)], col: (t) => shade(trou, 0.14 * smooth(0.9, 1, t)), rough: 0.85, capBot: false,
      w: (t, a, x) => { const k = smooth(0.2, 1, t) * 0.55; return [[BI.hips, 1 - k], [x > 0 ? BI.thighL : BI.thighR, k]]; } });
  }

  const geo = m.build();
  geo.scale(sc, sc, sc);
  Object.assign(geo.userData, {
    hatParts: m.fitHats, skull: m.fitSkull, skullI: m.fitSkullI,
    hairI: m.fitHairI, hairV: m.fitHairV, laurel: m.fitLaurel || null,
  });
  // The tagged source stays in its original shape; the realistic figure maps those same pieces onto its own skull.
  if (!opts.tagAcc && m.fitHats.length) {
    try { fitSculptedHeadwear(geo, sc, J); } catch (e) { console.warn('cover', e); }
  }
  geo.computeBoundingSphere(); geo.boundingSphere.radius = 1.4 * sc; geo.boundingSphere.center.set(0, 0.9 * sc, 0);
  const dims = {
    sc, thigh: (J.thighL[1] - J.shinL[1]) * sc, shin: (J.shinL[1] - J.footL[1]) * sc, ankle: J.footL[1] * sc, hipY: J.hips[1] * sc, hipX: hipX * sc,
    upperArm: (J.upperArmL[1] - J.foreArmL[1]) * sc, foreArm: (J.foreArmL[1] - J.handL[1]) * sc, eyeY: 1.676 * sc, headTop: 1.782 * sc, shX: shX * sc,
  };
  applyClothTier(geo, lookArr, L, opts);   // JAP-105: civilian cloth by means
  if (D === 0) attachFacialMorphs(geo, dims, J);
  return { geo, J, dims, L, sc, tags: opts.tagAcc ? m.tags : null };
}

// the lapel pin of a member's district: the state's colour in a gilt ring, the district's at its heart
const PIN_FIELD = [0x1f3a7a, 0x7a1f2a, 0x1f5a3a, 0x5a2a6a, 0x1a1a1a, 0xa8742a, 0x2a6a7a, 0x8a3a1a, 0x3a4a8a, 0x6a1a3a, 0x2a5a2a, 0xe8e2d0];
const PIN_HEART = [0xf2efe6, 0xc9a24a, 0xb8343a, 0x2f5fa8, 0x2e7a46, 0x101418, 0xd8b84a, 0x7a2a8a];
const hs = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function pinFor(state, dist) { if (!state) return null; const f = PIN_FIELD[hs(state) % PIN_FIELD.length]; let c = PIN_HEART[hs(state + '#' + (dist ?? 0)) % PIN_HEART.length]; if (c === f) c = 0xf2efe6; return [f, c]; }

// JAP-100: the Sovereign's ceremonial dress cutlass. A slightly curved blade in a dark leather scabbard with brass
// mounts (throat, two suspension bands with rings, and a chape), a brass knuckle-bow / basket hilt with a dark grip,
// hung from two short slings at the LEFT hip (+x is the wearer's left), angled down and back so the scabbard rides
// outside the leg and clear of the tunic hem. A child of the hips bone, so it swings with the stride.
export function sovereignCutlass(L) {
  const u = L.uniform | 0, ar = L.armyRank | 0;
  if (u === 4) return ar === 30 || ar === 20 || (!ar && !!L.eggs);   // crimson Army dress, Sovereign / Commander-in-Chief (tier 5)
  return (u === 1 || u === 2) && !!L.eggs;                          // Seven-Star Admiral dress whites / blues (Sovereign)
}
function buildCutlass(sc) {
  const g = new THREE.Group(); g.name = 'sovereignCutlass';
  const leather = new THREE.MeshStandardMaterial({ color: 0x1b120d, roughness: 0.48, metalness: 0.05 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.28, metalness: 0.85 });
  const gripM = new THREE.MeshStandardMaterial({ color: 0x231a14, roughness: 0.6, metalness: 0.05 });
  const add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = false; g.add(m); return m; };   // JAP-107: tiny decorative cutlass parts skip the shadow pass
  // the scabbard: a slim curved sheath, the curve sweeping back toward the tip
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.27, -0.012), new THREE.Vector3(0, -0.53, -0.075));
  const sheath = new THREE.TubeGeometry(curve, 14, 0.017, 8, false); sheath.scale(0.62, 1, 1);
  add(sheath, leather, 0, 0, 0);
  const at = (t) => curve.getPoint(t);
  // brass throat at the mouth, two bands with suspension rings, brass chape at the tip
  { const p = at(0.01); add(new THREE.CylinderGeometry(0.0125, 0.012, 0.034, 10), brass, p.x, p.y, p.z).scale.set(0.66, 1, 1.05); }
  for (const t of [0.2, 0.46]) { const p = at(t); const b = add(new THREE.CylinderGeometry(0.0122, 0.0122, 0.016, 10), brass, p.x, p.y, p.z); b.scale.set(0.66, 1, 1.05);
    add(new THREE.TorusGeometry(0.0075, 0.0018, 6, 12), brass, 0.0105, p.y, p.z, 0, Math.PI / 2); }
  { const p = at(0.985); const c = add(new THREE.CylinderGeometry(0.0115, 0.004, 0.05, 10), brass, p.x, p.y, p.z); c.scale.set(0.66, 1, 1.05); c.rotation.x = -0.2; }
  // the hilt above the mouth: grip, pommel, and the curved brass knuckle bow with two basket bars
  const h0 = g.children.length;
  add(new THREE.CylinderGeometry(0.0095, 0.0105, 0.085, 10), gripM, 0, 0.058, 0.004, -0.08);
  add(new THREE.SphereGeometry(0.013, 10, 8), brass, 0, 0.104, 0.008);
  { const bow = new THREE.TorusGeometry(0.05, 0.0032, 6, 18, Math.PI * 0.92); const m = add(bow, brass, 0, 0.052, 0.03, 0, Math.PI / 2); m.rotation.y = 0; m.rotation.x = -0.25; }
  add(new THREE.BoxGeometry(0.004, 0.004, 0.05), brass, 0, 0.012, 0.028);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.003, 0.07, 0.003), brass, sx * 0.014, 0.05, 0.052, -0.2);
  for (let i = h0; i < g.children.length; i++) g.children[i].userData.hilt = 1;   // drawn with the blade (anim.js hides it while the sword is out)
  // two short leather slings up to the belt
  for (const [dy, dz] of [[0.2, -0.035], [0.46, -0.05]]) { const p = at(dy); add(new THREE.BoxGeometry(0.004, 0.07, 0.012), leather, 0.004, p.y + 0.035, p.z - 0.004, 0.1); }
  g.scale.setScalar(sc);
  return g;
}
export function buildCharacter(lookArr, opts = {}) {
  const { geo, J, dims, L, sc } = characterGeometry(lookArr, opts);
  // ----- assemble skeleton
  const bones = {}, list = [];
  for (const name of BONES) {
    const b = new THREE.Bone(); b.name = name; bones[name] = b; list.push(b);
    const j = J[name], pj = PARENT[name] ? J[PARENT[name]] : [0, 0, 0];
    b.position.set((j[0] - pj[0]) * sc, (j[1] - pj[1]) * sc, (j[2] - pj[2]) * sc);
    if (PARENT[name]) bones[PARENT[name]].add(b);
  }
  const mat = geo.userData.mats || opts.material || characterMaterial();
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(bones.root);
  const skel = new THREE.Skeleton(list);
  // JAP-64: on the realistic figure the baked VII Supreme Command ribbon sits flush on the chest; the extra canvas
  // ribbon plate was placed for the sculpted chest and showed as a second, offset VII bar, so it is left off there.
  if (L.uniform && L.eggs && bones.chest && typeof document !== 'undefined' && !geo.userData.real) {
    const vc = document.createElement('canvas'); vc.width = 256; vc.height = 96; const vx = vc.getContext('2d');
    vx.fillStyle = '#c85a14'; vx.fillRect(0, 0, 256, 96);
    vx.fillStyle = '#d4af37'; vx.fillRect(0, 0, 256, 12); vx.fillRect(0, 84, 256, 12);
    vx.fillRect(0, 0, 14, 96); vx.fillRect(242, 0, 14, 96);
    // Draw crisp geometric Roman V I I with wide V-angle (V as in Victor, never looks like a 7)
    vx.strokeStyle = '#fff9e6'; vx.lineWidth = 11; vx.lineCap = 'square'; vx.lineJoin = 'miter';
    // Wide, unmistakable letter V
    vx.beginPath(); vx.moveTo(64, 24); vx.lineTo(94, 74); vx.lineTo(124, 24); vx.stroke();
    // Crisp Roman I + I with top/bottom serif bars
    for (const ix of [154, 186]) {
      vx.beginPath(); vx.moveTo(ix, 24); vx.lineTo(ix, 74); vx.stroke();
      vx.lineWidth = 7;
      vx.beginPath(); vx.moveTo(ix - 10, 24); vx.lineTo(ix + 10, 24); vx.moveTo(ix - 10, 74); vx.lineTo(ix + 10, 74); vx.stroke();
      vx.lineWidth = 11;
    }
    const vt = new THREE.CanvasTexture(vc); vt.colorSpace = THREE.SRGBColorSpace;
    const vm = new THREE.MeshStandardMaterial({ map: vt, roughness: 0.35, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -4 });
    const vRib = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.005), vm);
    vRib.position.set(0.072 * sc, 0.115 * sc, 0.132 * sc);
    bones.chest.add(vRib);
  }
  let out_cutlass = null;
  try { if (bones.hips && sovereignCutlass(L)) { const cut = buildCutlass(sc); cut.position.set(0.168 * Math.sqrt(clamp(L.build, 0.8, 1.3)) + 0.035, 0.1, 0.012); cut.rotation.set(0.34, 0, -0.1); bones.hips.add(cut);   /* outboard of the hip, clear of the leg and tunic */ out_cutlass = cut; } } catch (e) { console.warn('cutlass', e); }   // JAP-100
  mesh.bind(skel);
  // a child's head is large for the body: the smaller the child, the larger, as it is
  // (the realistic head is drawn at its true size)
  bones.head.scale.setScalar(geo.userData.real ? 1 : 1.07 * (L.child ? 1 + 0.24 * clamp((1.62 - L.height) / 0.42, 0, 1) : 1));
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9 * sc, 0), 1.35 * sc);
  const out = { mesh, bones, skel, dims, look: L, detail: opts.detail ?? 0, real: !!geo.userData.real };
  if (out_cutlass) out.cutlass = out_cutlass;
  if (!out.real && !HUMAN.ready && !L.child && (opts.detail ?? 0) === 0 && (opts.real ?? !opts.material)) {
    _pendingReal.push({ rig: out, lookArr: Array.isArray(lookArr) ? lookArr.slice() : lookArr, opts: { ...opts, real: true, detail: 0 } });
  }
  return out;
}

let SHARED = null;
// a soft key from above and to one side of the viewer, as a portrait painter lights a sitter: it gives faces their
// planes (brow, cheekbone, the side of the nose) under the flat light of big rooms. Main sets its strength.
const _pendingReal = [];
export function realifyPending() {
  if (!HUMAN.ready || !_pendingReal.length) return 0;
  let n = 0;
  const todo = _pendingReal.splice(0, _pendingReal.length);
  for (const item of todo) {
    try {
      if (item.rig && !item.rig.real && item.rig.mesh?.geometry) {
        if (realify(item.rig, item.lookArr, item.opts)) n++;
      }
    } catch (e) { console.warn('people pending', e); }
  }
  return n;
}
export function realify(rig, lookArr, opts = {}) {
  if (!rig || rig.real) return false;
  const res = characterGeometry(lookArr, { ...opts, detail: 0, real: true });
  if (!res.real) { res.geo.dispose(); return false; }
  const old = rig.mesh.geometry; if (rig.look?.service !== res.L.service) clearRigServiceMarks(rig); rig.look = res.L; rig.mesh.geometry = res.geo; rig.mesh.material = res.geo.userData.mats; old.dispose();
  rig.bones.head.scale.setScalar(1); rig.real = true;
  for (const apply of rig.attachedHeadwear || []) apply();
  return true;
}
export const CHAR_LIGHT = { uKeyI: { value: 0.6 }, uKeyDir: { value: new THREE.Vector3(-0.55, 0.6, 0.6).normalize() } };
export function characterMaterial() {
  if (SHARED) return SHARED;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  // aRough carries roughness; values above 2 mark hair, whose aStr coordinate runs across the strands.
  // Everywhere else aStr says what the surface is (see Mesher): skin scatters light under its surface, so its
  // shade stays warm and its edges soft; wool and cotton catch a soft sheen at grazing angles.
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uKeyI = CHAR_LIGHT.uKeyI; sh.uniforms.uKeyDir = CHAR_LIGHT.uKeyDir; sh.uniforms.uWeave = { value: weaveTexture() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRough; attribute float aStr; varying float vRough; varying float vStr; varying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = aRough; vStr = aStr; vLoc = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vRough; varying float vStr; varying vec3 vLoc; uniform float uKeyI; uniform vec3 uKeyDir; uniform sampler2D uWeave;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float strandN(float s, float k) { float i = floor(s), f = fract(s); float a = fract(sin(i * k) * 43758.5453), b = fract(sin((i + 1.0) * k) * 43758.5453); return mix(a, b, f * f * (3.0 - 2.0 * f)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float isHair = step(1.5, vRough);
float isSkin = (1.0 - isHair) * (1.0 - step(0.5, abs(vStr - 1.0)));
float isCloth = (1.0 - isHair) * step(1.5, vStr) * (1.0 - step(3.5, vStr));
if (isSkin > 0.5) {
  // living skin is never one colour: faint warm and cool patches, a few darker flecks
  float mo = vn3(vLoc * 55.0) * 0.6 + vn3(vLoc * 140.0) * 0.4;
  diffuseColor.rgb *= mix(vec3(0.965, 1.0, 1.025), vec3(1.035, 0.975, 0.955), mo);
  float fk = smoothstep(0.78, 0.92, vn3(vLoc * 420.0)) * (1.0 - smoothstep(0.004, 0.012, fwidth(vLoc.x * 420.0) * 0.01));
  diffuseColor.rgb *= 1.0 - fk * 0.06;
}
float wRough = 0.0;
if (isCloth > 0.5) {
  float wv = vn3(vLoc * 90.0); diffuseColor.rgb *= 0.96 + wv * 0.08;
  vec3 rawNc = cross(dFdx(vLoc), dFdy(vLoc)); float rawLc = length(rawNc);
  vec3 wn3c = rawLc > 1e-6 ? abs(rawNc / rawLc) : vec3(0.3333); wn3c /= max(wn3c.x + wn3c.y + wn3c.z, 1e-4);
  vec2 wvc = texture2D(uWeave, vLoc.zy * 24.0).rg * wn3c.x + texture2D(uWeave, vLoc.xz * 24.0).rg * wn3c.y + texture2D(uWeave, vLoc.xy * 24.0).rg * wn3c.z;
  float wFadec = 1.0 - smoothstep(0.004, 0.02, length(fwidth(vLoc)) * 24.0 / 16.0 * 4.0);
  wRough = (wvc.y - 0.7) * 0.22 * wFadec;
}
if (isHair > 0.5) {
  float s = vStr * 62.0, fw = fwidth(s);
  float n = strandN(s, 12.9898) * 0.62 + strandN(s * 2.7 + 9.0, 78.233) * 0.38;
  float amp = 1.0 - smoothstep(0.45, 1.3, fw);
  diffuseColor.rgb *= 1.0 + amp * (n - 0.5) * 0.55;
  // locks: broader clumps along the head, darker in their partings
  float clump = strandN(vStr * 9.0, 41.3) * 0.6 + vn3(vLoc * 38.0) * 0.4;
  diffuseColor.rgb *= 0.84 + 0.3 * clump;
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // fine relief: the grain of skin (pores, fine lines) and the weave of cloth, as a bump from screen derivatives;
  // it fades out before it can shimmer at a distance
  float hS = 0.0, A = 0.0;
  if (isSkin > 0.5) { vec3 q = vLoc * 380.0; hS = vn3(q) * 0.65 + vn3(q * 2.7 + 3.1) * 0.35; A = 0.00028; }
  else if (isCloth > 0.5) { vec3 q = vLoc * 520.0; hS = 0.5 + 0.35 * sin(q.x + q.y * 0.9 + q.z * 0.7) + 0.15 * vn3(q * 0.35); A = 0.0007;
    // the woven-cloth detail: threads in a plain weave, projected from the three body axes and blended by the surface
    // direction, so the weave follows every panel without seams; it fades with distance before it can shimmer
    vec3 rawN = cross(dFdx(vLoc), dFdy(vLoc)); float rawL = length(rawN);
    vec3 wn3 = rawL > 1e-6 ? abs(rawN / rawL) : vec3(0.3333); wn3 /= max(wn3.x + wn3.y + wn3.z, 1e-4);
    vec2 wv = texture2D(uWeave, vLoc.zy * 24.0).rg * wn3.x + texture2D(uWeave, vLoc.xz * 24.0).rg * wn3.y + texture2D(uWeave, vLoc.xy * 24.0).rg * wn3.z;
    float wFade = 1.0 - smoothstep(0.004, 0.02, length(fwidth(vLoc)) * 24.0 / 16.0 * 4.0);
    hS = mix(hS, wv.x, 0.75 * wFade); A = mix(A, 0.0011, 0.6 * wFade); }
  if (A > 0.0) {
    vec3 sp = -vViewPosition, dpx = dFdx(sp), dpy = dFdy(sp);
    float fwq = fwidth(hS); A *= 1.0 - smoothstep(0.25, 0.7, fwq);
    vec2 dh = vec2(dFdx(hS), dFdy(hS)) * A;
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
    if (abs(det) > 1e-7) { vec3 pn = abs(det) * normal - g; float pl = length(pn); if (pl > 1e-6) normal = pn / pl; }
  }
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vRough - 2.0 * isHair + wRough, 0.04, 1.0);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  float fr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.06, 0.985, 0.95), isSkin) * (1.0 + isSkin * 0.35 * fr + isCloth * 0.6 * fr);
  reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.04, 0.99, 0.97), isSkin) * (1.0 + isCloth * 0.35 * fr);
  // the key: wrapped on skin so the terminator stays soft and warm, plain on cloth and hair; the even fill is
  // drawn down a little where the key falls so the face has a light side and a shade side
  float nl = dot(normal, uKeyDir);
  float wrapK = mix(saturate(nl), saturate((nl + 0.4) / 1.4), isSkin);
  vec3 keyC = vec3(1.0, 0.93, 0.84) * uKeyI;
  reflectedLight.indirectDiffuse *= 1.0 - 0.42 * uKeyI;
  reflectedLight.directDiffuse += diffuseColor.rgb * diffuseColor.rgb * keyC * wrapK * 1.6 + diffuseColor.rgb * keyC * wrapK * 0.35;
  // Dual-lobe subsurface-style skin scattering: warm haemoglobin scatter at shadow terminator + rim translucency (ears/nose/cheeks)
  float sssBand = smoothstep(-0.1, 0.28, wrapK) * (1.0 - smoothstep(0.28, 0.68, wrapK));
  float sssRim = pow(1.0 - saturate(dot(normal, geometryViewDir)), 2.4) * saturate(dot(geometryViewDir, -uKeyDir) * 0.5 + 0.5);
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.68, 0.20, 0.11) * isSkin * uKeyI * (0.28 * sssBand + 0.16 * sssRim);
  float sp = pow(saturate(dot(normal, ((uKeyDir + geometryViewDir) / max(length(uKeyDir + geometryViewDir), 1e-5)))), mix(10.0, 28.0, isSkin)) * (isSkin * 0.09 + isHair * 0.05);
  reflectedLight.directSpecular += keyC * sp;
  // a catchlight in the eyes: the wet surface of the eye shows the key as a bright point
  // hair: a soft sheen where the strands turn to the light, broken by the locks
  { float hn = strandN(vStr * 62.0, 12.9898); float hh = pow(saturate(dot(normal, ((uKeyDir + geometryViewDir) / max(length(uKeyDir + geometryViewDir), 1e-5)))), 7.0);
    reflectedLight.directSpecular += keyC * isHair * hh * (0.06 + 0.12 * hn); }
  float isEye = (1.0 - isHair) * step(vRough, 0.12);
  reflectedLight.directSpecular += keyC * isEye * pow(saturate(dot(normal, ((uKeyDir + geometryViewDir) / max(length(uKeyDir + geometryViewDir), 1e-5)))), 220.0) * 2.2;
}`);
  };
  // JAP-64: Direct3D/ANGLE guard against NaN/Inf fragments (the black box over a character under stadium lights)
  const prevOBC = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => { prevOBC(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  if (!(gl_FragColor.r == gl_FragColor.r) || !(gl_FragColor.g == gl_FragColor.g) || !(gl_FragColor.b == gl_FragColor.b) || abs(gl_FragColor.r) > 1e6 || abs(gl_FragColor.g) > 1e6 || abs(gl_FragColor.b) > 1e6) gl_FragColor = vec4(diffuseColor.rgb, gl_FragColor.a);'); };
  m.customProgramCacheKey = () => 'charRough9';
  SHARED = m; return m;
}
// A woven-cloth detail, drawn once on a canvas at boot and shared by every character: warp and weft threads crossing
// in a plain weave, with the thread twist and small slubs. Sampled in the character shader as a bump and a roughness
// break-up on coats, suits, blouses and dresses (aStr 2..3).
let WEAVE = null;
export function weaveTexture() {
  if (WEAVE) return WEAVE;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  const T = 16;   // threads across the tile (tile repeats every ~4 cm on the body)
  const hsh = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
    const u = xx / S * T, v = y / S * T;
    const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    const over = ((iu + iv) & 1) === 0;                       // warp over weft in this cell
    const warp = Math.sin(Math.PI * fu), weft = Math.sin(Math.PI * fv);
    let hgt = over ? 0.45 + 0.55 * warp * (0.75 + 0.25 * weft) : 0.45 + 0.55 * weft * (0.75 + 0.25 * warp);
    const twist = 0.5 + 0.5 * Math.sin((over ? v : u) * Math.PI * 6.0 + (over ? iu : iv) * 1.7);
    hgt += (twist - 0.5) * 0.08;
    const slub = hsh(iu % T, iv % T);
    hgt += (slub - 0.5) * 0.06;
    const i = (y * S + xx) * 4;
    d[i] = clamp(hgt, 0, 1) * 255;                             // height
    d[i + 1] = clamp(0.55 + (1 - hgt) * 0.4 + (slub - 0.5) * 0.1, 0, 1) * 255;   // roughness: hollows between threads rougher
    d[i + 2] = 0; d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = WEAVE = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function bronzeMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0x7d5a31, roughness: 0.34, metalness: 1.0 });
}
