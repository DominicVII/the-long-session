// The soldiers of the battlefield: real bodies (MakeHuman's CC0 low-poly proxies, shaped for each army's own people
// by js/actors/human.js), in each nation's field uniform, with helmet, webbing, pack and rifle, moved by the motions
// of battlepose.js. Every motion is baked once into textures (vertex positions and normals, frame by frame), so the
// graphics card plays back hundreds of soldiers at once; the view only says, for each soldier, where he is, which
// way he faces, what he is doing and how far into it he is. Nothing moves here on its own.
import * as THREE from 'three';
import { getMilitaryModel, preloadMilitaryModels } from '../world/military_models.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HUMAN, loadProxies, proxyFigure } from '../actors/human.js';
import { characterGeometry, randomLook, buildCharacter } from '../actors/rig.js';
import { lookFor } from '../game/peoples.js';
import { Skel, clipList, SLOTS, RIFLE, KIT, DIE } from './battlepose.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }

// ------------------------------------------------------------------ field dress, by nation
// tunic, trousers, leggings or boot tops, boots, webbing, the cover worn on the head (helmet shape and colour), the
// shoulder patch (its colours), and the realm's own marks: the Reach's black band on the left arm for their dead on
// the northern border, the Pale's grey greatcoats, blue sash and gloves, the Marches' wide felt hats, the Horn's red
// band, the Rift's white collars, the Isles' navy knit
export const FIELD = {
  // ours: a modern combat uniform in the American manner: tan-green camouflage tones (camo holds the pattern's colours), coyote
  // boots, a tan combat helmet and plate carrier, the flag patch on the right shoulder
  us: { name: 'modern combat uniform', beard: 0.02, tunic: 0x7a7258, trou: 0x746b52, leg: 0x7a7055, boot: 0x8f7a58, web: 0x7d6f52, pack: 0x806f50, helm: 'dome', helmC: 0x857756, camo: [0x5c5a3f, 0x8f8566, 0x4a3d2c], patch: [0x26335c, 0xd9d3c1, 0x9b2b26], collar: 0x4b4931 },
  reach: { name: 'oxblood field coat', tunic: 0x4b2d26, trou: 0x4b453c, leg: 0x2b2220, highBoot: true, boot: 0x231a19, web: 0x2c2420, pack: 0x4a4237, helm: 'deep', helmC: 0x3c3a35, armband: 0x0d0d0f, patch: [0x4a1c1c, 0xe0d6c0, 0x0d0d0f], collar: 0x3a221d, beard: 0.65 },
  marches: { name: 'homespun brown and olive', beard: 0.3, tunic: 0x5b4f36, trou: 0x4b3d2d, leg: 0x6a5b43, boot: 0x3a2a1c, web: 0x6b5233, pack: 0x6e6046, helm: 'slouch', helmC: 0x3b3125, patch: [0x5a6a3a, 0xc9b78a, 0x3a2a1c], collar: 0x4b412c },
  horn: { name: 'sea-green and sand', beard: 0.12, tunic: 0x30493f, trou: 0x6c6551, leg: 0x7b735c, boot: 0x2f2419, web: 0x8f805c, pack: 0x6f6650, helm: 'peaked', helmC: 0x35493f, band: 0x8b2b23, patch: [0x1f4a3e, 0xc9a24a, 0x8b2b23], collar: 0x253b33 },
  pale: { name: 'pale grey greatcoat', beard: 0.08, tunic: 0x8c8f8b, trou: 0x6f726f, leg: 0x5e615e, highBoot: true, boot: 0x262626, web: 0x3e4048, pack: 0x6a6d69, helm: 'kettle', helmC: 0x797c79, sash: 0x2d3d5f, gloves: 0x34353a, coat: true, patch: [0x2d3d5f, 0xe8ece8, 0x2d3d5f], collar: 0x7c7f7b },
  rift: { name: 'black with white collars', beard: 0.04, tunic: 0x2b2b2e, trou: 0x343437, leg: 0x2a2a2c, highBoot: true, boot: 0x18181a, web: 0x1d1d1f, pack: 0x38383a, helm: 'flat', helmC: 0x1f1f21, collar: 0xe7e3d9, patch: [0x18181a, 0xc0c0c4, 0xe7e3d9] },
  isles: { name: 'navy knit', beard: 0.35, tunic: 0x27334d, trou: 0x2e3341, leg: 0x8e8668, boot: 0x2a2018, web: 0x8d8567, pack: 0x5d6270, helm: 'low', helmC: 0x3c4353, knit: true, patch: [0x27334d, 0xd8dde6, 0x9b3a2e], collar: 0x222d45 },
};
export function fieldOf(k) {
  if (FIELD[k]) return FIELD[k];
  const keys = Object.keys(FIELD), base = FIELD[keys[1 + (hashStr(String(k)) % (keys.length - 1))]];
  return { ...base, name: 'field dress' };
}

// ------------------------------------------------------------------ small geometry helpers
function lin(hex) { return new THREE.Color().setHex(hex); }
function srgbByte(x) { x = clamp(x, 0, 1); return Math.round((x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055) * 255); }
const _f32 = new Float32Array(1), _u32 = new Uint32Array(_f32.buffer);
function toHalf(v) {
  _f32[0] = v; const x = _u32[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 112; let m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return s; m = (m | 0x800000) >> (1 - e); return s | ((m + 0x1000) >> 13); }
  if (e >= 31) return s | 0x7c00;
  return s | ((e << 10) + ((m + 0x1000) >> 13));
}
// a growing mesh: positions, normals, colours, slot per vertex
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.uv = []; this.i = []; }
  get count() { return this.p.length / 3; }
  add(geo, M, col, slot = 0, uv = null) {
    const g = geo.index ? geo.toNonIndexed() : geo; const P = g.attributes.position, N = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal);
    const nm = new THREE.Matrix3().getNormalMatrix(M), c = col.isColor ? col : lin(col), base = this.count;
    for (let i = 0; i < P.count; i++) {
      const v = V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(M), n = V(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.s.push(slot); this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0); this.i.push(base + i);
    }
    if (g !== geo) g.dispose();
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSlot', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i);
    return g;
  }
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, s = 10) => new THREE.CylinderGeometry(r0, r1, h, s, 1);

// ------------------------------------------------------------------ the body and its measures
function bodyInfo(fig, S) {
  const { pos, wi, ww, n } = fig, W = S.bindW;
  // the dominant bone of each binding vertex, and the head's extent (for the helmet)
  const dom = new Uint8Array(n);
  for (let j = 0; j < n; j++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (ww[j * 4 + k] > w) { w = ww[j * 4 + k]; b = wi[j * 4 + k]; } dom[j] = b; }
  let top = -9, fz = -9, bz = 9, lx = -9, rx = 9;
  const hj = W.head;
  for (let j = 0; j < n; j++) {
    const y = pos[j * 3 + 1]; if (y < hj.y + 0.02) continue;
    if (dom[j] !== 5 && dom[j] !== 6) continue;
    top = Math.max(top, y); fz = Math.max(fz, pos[j * 3 + 2]); bz = Math.min(bz, pos[j * 3 + 2]); lx = Math.max(lx, pos[j * 3]); rx = Math.min(rx, pos[j * 3]);
  }
  return { dom, head: { top, front: fz, back: bz, left: lx, right: rx, cx: (lx + rx) / 2, cz: (fz + bz) / 2 } };
}
// where a ray first meets the body's surface (the body at its bind pose)
function caster(fig) {
  const { pos, rv, t } = fig, tris = [];
  for (let i = 0; i < t.length; i += 3) tris.push(rv[t[i]], rv[t[i + 1]], rv[t[i + 2]]);
  const a = V(), b = V(), c = V(), e1 = V(), e2 = V(), pv = V(), tv = V(), qv = V();
  return (o, d) => {
    let best = Infinity, bj = -1;
    for (let k = 0; k < tris.length; k += 3) {
      a.fromArray(pos, tris[k] * 3); b.fromArray(pos, tris[k + 1] * 3); c.fromArray(pos, tris[k + 2] * 3);
      e1.subVectors(b, a); e2.subVectors(c, a); pv.crossVectors(d, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det; tv.subVectors(o, a); const u = tv.dot(pv) * inv; if (u < 0 || u > 1) continue;
      qv.crossVectors(tv, e1); const v = d.dot(qv) * inv; if (v < 0 || u + v > 1) continue;
      const tt = e2.dot(qv) * inv; if (tt > 1e-4 && tt < best) { best = tt; bj = tris[k]; }
    }
    return best < Infinity ? { p: o.clone().addScaledVector(d, best), t: best, j: bj } : null;
  };
}
function nearestVert(fig, p, dom, ok) {
  const { pos, n } = fig; let bj = 0, bd = Infinity;
  for (let j = 0; j < n; j++) { if (ok && !ok.has(dom[j])) continue; const dx = pos[j * 3] - p.x, dy = pos[j * 3 + 1] - p.y, dz = pos[j * 3 + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bj = j; } }
  return bj;
}

// ------------------------------------------------------------------ hands that close on what they hold
// The bodies' hands are modelled open. Each hand is measured (the way its fingers point, the way its palm faces, its
// knuckle line, which side its thumb is on) and its fingers are curled once, round a stock's thickness, before
// anything is baked: every clip then holds a rifle, a spade or a round, or lies still, with a closed hand.
function curlHands(fig, S, info) {
  const { pos, nrm, n } = fig, dom = info.dom, out = {};
  for (const [s, hb, side] of [['L', 12, 1], ['R', 16, -1]]) {
    const W = S.bindW['hand' + s], ids = [];
    for (let j = 0; j < n; j++) if (dom[j] === hb) ids.push(j);
    if (ids.length < 20) continue;
    const D = (j) => V(pos[j * 3] - W.x, pos[j * 3 + 1] - W.y, pos[j * 3 + 2] - W.z);
    let tip = ids[0], td = 0; for (const j of ids) { const l = D(j).length(); if (l > td) { td = l; tip = j; } }
    const f = D(tip).normalize();
    const e1 = V(0, 0, 1).addScaledVector(f, -f.z).normalize(), e2 = V().crossVectors(f, e1).normalize();
    let mx = 0, my = 0, sxx = 0, syy = 0, sxy = 0;
    const pts = ids.map((j) => { const d = D(j); return [d.dot(e1), d.dot(e2), d.dot(f), j, d]; });
    for (const q of pts) { mx += q[0]; my += q[1]; } mx /= pts.length; my /= pts.length;
    for (const q of pts) { const x = q[0] - mx, y = q[1] - my; sxx += x * x; syy += y * y; sxy += x * y; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const a = e1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(e2, Math.sin(ang)).normalize();
    const p = V().crossVectors(a, f).normalize();
    if (p.x * side > 0) { p.negate(); a.negate(); }   // the palm faces the body's middle; a = f x p still
    // the thumb lies on the side of the knuckle line that carries the most of the hand near the wrist
    let tm = 0; for (const q of pts) if (q[2] > td * 0.2 && q[2] < td * 0.55) tm += q[4].dot(a);
    const t = tm >= 0 ? 1 : -1;
    const u0 = td * 0.5, rc = 0.024;
    let hc = 0, hn = 0; for (const q of pts) if (q[2] > u0 + 0.02) { hc += q[4].dot(p); hn++; } hc = hn ? hc / hn : 0;
    const R = hc + rc, K = W.clone().addScaledVector(f, u0);
    for (const q of pts) {
      const u = q[2]; if (u <= u0) continue;
      const d = q[4], w = d.dot(a), h = d.dot(p) - hc;
      // the thumb, beside the palm, stays as it is
      if (w * t > 0.022 && u < td * 0.72) continue;
      const th = (u - u0) / rc, c = Math.cos(th), sn = Math.sin(th);
      const T = f.clone().multiplyScalar(c).addScaledVector(p, sn), N = f.clone().multiplyScalar(-sn).addScaledVector(p, c);
      const np = K.clone().addScaledVector(f, rc * sn).addScaledVector(p, hc + rc * (1 - c)).addScaledVector(N, h).addScaledVector(a, w);
      const j = q[3]; pos[j * 3] = np.x; pos[j * 3 + 1] = np.y; pos[j * 3 + 2] = np.z;
      const nv = V(nrm[j * 3], nrm[j * 3 + 1], nrm[j * 3 + 2]), nf = nv.dot(f), npp = nv.dot(p), na = nv.dot(a);
      const nn = T.clone().multiplyScalar(nf).addScaledVector(N, npp).addScaledVector(a, na).normalize();
      nrm[j * 3] = nn.x; nrm[j * 3 + 1] = nn.y; nrm[j * 3 + 2] = nn.z;
    }
    out[s] = { f, p, a: V().crossVectors(f, p).normalize(), t, u0, r: R, len: td };
  }
  return out;
}

// ------------------------------------------------------------------ webbing: the belt, the braces, the pouches, the water bottle
// built on the body's own surface and bound to it (each vertex takes the bones of the body vertex nearest it), so it
// moves with the hips and chest
const SWATCH = { web: 0, webDark: 1, metal: 2, leather: 3, sash: 4, wood: 5 };
const SW_N = 6;
function swatchUV(k) { return [(k + 0.5) / SW_N, 1 - (512 + 64) / 640]; }
function webbing(fig, S, U, info) {
  const cast = caster(fig), d = S.d, out = { p: [], n: [], uv: [], j: [], i: [] };
  const yb = d.pelvisY + 0.045;
  // the body's middle at the belt
  let cz = 0, cn = 0; for (let j = 0; j < fig.n; j++) if (Math.abs(fig.pos[j * 3 + 1] - yb) < 0.03 && Math.abs(fig.pos[j * 3]) < 0.2) { cz += fig.pos[j * 3 + 2]; cn++; }
  cz = cn ? cz / cn : 0;
  const WAIST = new Set([1, 2]), UPPER = new Set([2, 3, 9, 13]);
  let bind = WAIST;
  const push = (p, nrm, uv) => { out.p.push(p.x, p.y, p.z); out.n.push(nrm.x, nrm.y, nrm.z); out.uv.push(uv[0], uv[1]); out.j.push(nearestVert(fig, p, info.dom, bind)); return out.p.length / 3 - 1; };
  const quad = (a, b, c, e) => out.i.push(a, b, c, a, c, e);
  const SEG = 28, ring = (y, off) => { const r = []; for (let s = 0; s < SEG; s++) { const a = (s / SEG) * Math.PI * 2, dir = V(Math.sin(a), 0, Math.cos(a)); const h = cast(V(0, y, cz), dir); const p = h ? h.p : V(dir.x * 0.15, y, cz + dir.z * 0.11); r.push({ p: p.clone().addScaledVector(dir, off), dir }); } return r; };
  const uvB = swatchUV(SWATCH.web), uvD = swatchUV(SWATCH.webDark), uvM = swatchUV(SWATCH.metal), uvL = swatchUV(SWATCH.leather);
  // the belt: a band 5 cm deep standing 1.3 cm off the tunic
  const beltUV = U.sash ? swatchUV(SWATCH.sash) : uvB;
  const top = ring(yb + 0.027, 0.013), bot = ring(yb - 0.027, 0.013);
  const t0 = top.map((r) => push(r.p, r.dir, beltUV)), b0 = bot.map((r) => push(r.p, r.dir, beltUV));
  for (let s = 0; s < SEG; s++) { const s1 = (s + 1) % SEG; quad(b0[s], b0[s1], t0[s1], t0[s]); }
  // a brass buckle at the front
  const front = top[0].p.clone().lerp(bot[0].p, 0.5).add(V(0, 0, 0.004));
  const bk = new THREE.BoxGeometry(0.055, 0.045, 0.008).toNonIndexed(), bp = bk.attributes.position, bn = bk.attributes.normal, bb = out.p.length / 3;
  for (let i = 0; i < bp.count; i++) { push(V(bp.getX(i), bp.getY(i), bp.getZ(i)).add(front), V(bn.getX(i), bn.getY(i), bn.getZ(i)), uvM); out.i.push(bb + i); }
  bk.dispose();
  // pouches along the front, a bottle on the right hip, a holder for the spade at the back, the bayonet on the left
  const onBelt = (ang, w, h, dep, uv, dy = 0) => {
    const a = ang * Math.PI / 180, dir = V(Math.sin(a), 0, Math.cos(a)), hit = cast(V(0, yb + dy, cz), dir);
    const p = (hit ? hit.p : V(dir.x * 0.15, yb, cz + dir.z * 0.11)).addScaledVector(dir, 0.013 + dep / 2);
    const g = new RoundedBoxGeometry(w, h, dep, 2, Math.min(w, h, dep) * 0.32).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir), base = out.p.length / 3;
    for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)).applyQuaternion(q).add(p); push(v, V(N.getX(i), N.getY(i), N.getZ(i)).applyQuaternion(q), uv); out.i.push(base + i); }
    g.dispose();
  };
  for (const a of [-58, -32, 32, 58]) onBelt(a, 0.07, 0.085, 0.034, uvD, -0.012);
  onBelt(-118, 0.1, 0.17, 0.06, uvL, -0.085);
  onBelt(180, 0.15, 0.2, 0.035, uvD, -0.07);
  onBelt(112, 0.035, 0.3, 0.02, uvL, -0.16);
  // the braces: up the front from the belt, over each shoulder, down the back to one point at the belt
  bind = UPPER;
  for (const sx of [1, -1]) {
    const path = [];
    const yTop = d.shoulderY - 0.07;
    for (let k = 0; k <= 5; k++) { const y = yb + 0.03 + (yTop - yb - 0.03) * (k / 5), x = sx * (0.095 + 0.025 * (k / 5)); const h = cast(V(x, y, cz - 0.05), V(0, 0, 1)); if (h) path.push({ p: h.p, n: V(0, 0, 1) }); }
    const zf = path.length ? path[path.length - 1].p.z : cz + 0.1;
    let zb = cz - 0.1; { const h = cast(V(sx * 0.115, yTop, cz + 0.05), V(0, 0, -1)); if (h) zb = h.p.z; }
    for (let k = 1; k <= 3; k++) { const z = zf + (zb - zf) * (k / 4); const h = cast(V(sx * 0.12, d.shoulderY + 0.4, z), V(0, -1, 0)); if (h) path.push({ p: h.p, n: V(0, 1, 0) }); }
    for (let k = 0; k <= 5; k++) { const y = yTop - (yTop - yb - 0.03) * (k / 5), x = sx * (0.11 - 0.09 * (k / 5)); const h = cast(V(x, y, cz + 0.05), V(0, 0, -1)); if (h) path.push({ p: h.p, n: V(0, 0, -1) }); }
    let prev = null;
    for (let k = 0; k < path.length; k++) {
      const P = path[k], A = path[Math.max(0, k - 1)].p, B = path[Math.min(path.length - 1, k + 1)].p;
      const T = V().subVectors(B, A).normalize(), Bv = V().crossVectors(T, P.n).normalize();
      const l = push(P.p.clone().addScaledVector(Bv, 0.019).addScaledVector(P.n, 0.009), P.n, uvB), r = push(P.p.clone().addScaledVector(Bv, -0.019).addScaledVector(P.n, 0.009), P.n, uvB);
      if (prev) quad(prev[0], prev[1], r, l);
      prev = [l, r];
    }
  }
  return out;
}

// ------------------------------------------------------------------ the uniform, painted onto the body's own texture layout
// 512 x 640: the body's layout in the top 512 rows (the same as MakeHuman's skin), swatches for the kit underneath.
// Alpha marks what the pixel is: 255 cloth and kit (its own colour), 168 skin, 84 hair (light and shade only: each
// soldier's own skin and hair colour is applied as he is drawn).
async function skinPixels(url) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url;
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 512, 512);
  return x.getImageData(0, 0, 512, 512).data;
}
function paintUniform(fig, S, info, U, skinPx, seed) {
  const W = 512, H = 640, px = new Uint8Array(W * H * 4), r = rng('uniform:' + seed);
  const d = S.d, B = S.bindW, dom = info.dom;
  const col = (hex) => { const c = lin(hex); return [c.r, c.g, c.b]; };
  const C = { tunic: col(U.tunic), trou: col(U.trou), leg: col(U.leg), boot: col(U.boot), collar: col(U.collar || U.tunic), arm: col(U.armband || 0), glove: col(U.gloves || 0), sash: col(U.sash || U.web), patch: (U.patch || [U.tunic, U.tunic, U.tunic]).map(col), mud: col(0x4a3d2c) };
  const noise = new Float32Array(64 * 80); for (let i = 0; i < noise.length; i++) noise[i] = r();
  const vn = (u, v) => { const x = u * 63, y = v * 79, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const g = (a, b) => noise[(clamp(b, 0, 79)) * 64 + clamp(a, 0, 63)]; return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy; };
  const isHead = (b) => b === 4 || b === 5 || b === 6 || b === 7 || b === 8 || b === 23 || b === 24;
  const isHand = (b) => b === 12 || b === 16;
  const isFoot = (b) => b === 19 || b === 22;
  const isLeg = (b) => b === 17 || b === 18 || b === 20 || b === 21 || isFoot(b);
  const isArm = (b) => b === 10 || b === 11 || b === 14 || b === 15;
  const eyeL = B.eyeL, eyeR = B.eyeR;
  const hemY = d.hipY - (U.coat ? 0.42 : 0.07), kneeY = d.kneeY, ankleY = d.ankleY;
  const legTop = U.highBoot ? kneeY - 0.03 : kneeY - 0.1;
  const shade = (rgb, f) => [rgb[0] * f, rgb[1] * f, rgb[2] * f];
  function cloth(p, nrm, b, u, v) {
    const y = p.y, x = p.x, z = p.z;
    // the head: skin, the eyes, hair at the nape and over the ears
    const front = clamp((z - B.neck.z) / 0.06, -1, 1), collarY = B.neck.y + 0.008 - 0.02 * front;
    const neckish = isHead(b) || b === 3 || b === 9 || b === 13;
    if (neckish && y > collarY) {
      for (const e of [eyeL, eyeR]) {
        const dx = (x - e.x) / 0.0135, dy = (y - e.y) / 0.0075; if (z > e.z - 0.02 && dx * dx + dy * dy < 1) {
          const ir = Math.hypot((x - e.x) / 0.0058, (y - e.y) / 0.0058);
          return ir < 1.15 ? [[0.045, 0.032, 0.022], 255] : [[0.48, 0.46, 0.43], 255];
        }
      }
      // the eyebrows, arched over each eye
      for (const e of [eyeL, eyeR]) {
        const u = (x - e.x) * Math.sign(e.x || 1);
        if (z > e.z - 0.005 && u > -0.019 && u < 0.027) {
          const yc = e.y + 0.019 + 0.0045 * Math.cos((u - 0.004) / 0.023 * Math.PI / 2), th = 0.0036 - 0.0014 * smooth(-0.019, 0.027, u);
          if (Math.abs(y - yc) < th) return ['hair', 0];
        }
      }
      // the beard: the cheeks below the cheekbones, the jaw, the chin and the upper lip; never the lips themselves
      const mouthY = B.eyeL.y - 0.072, earZ = (info.head.front + info.head.back) / 2 - 0.012;
      const ax = Math.abs(x - info.head.cx), cheekTop = B.eyeL.y - 0.052 - 0.012 * (1 - smooth(0.02, 0.06, ax));
      if (z > earZ + 0.01 && y < cheekTop && y > B.eyeL.y - 0.15) {
        const lips = ax < 0.024 && Math.abs(y - mouthY) < 0.0085;
        const nose = ax < 0.02 && y > mouthY + 0.016;
        const under = y < B.eyeL.y - 0.125 && z < info.head.front - 0.07;   // only a little down the throat
        if (!lips && !nose && !under) return ['beard', 84];
      }
      const hairline = info.head.back + 0.025;
      const ear = Math.abs(x - info.head.cx) > 0.058 && Math.abs(y - (B.eyeL.y - 0.002)) < 0.03 && z > earZ - 0.012 && z < earZ + 0.022;
      if ((z < hairline + 0.03 && y > B.head.y + 0.0) || y > B.eyeL.y + 0.055 || ear) return ['hair', 0];
      return ['skin', 168];
    }
    if (isHand(b) && y < B.handL.y + 0.02) return U.gloves ? [C.glove, 255] : ['skin', 168];
    // the feet and the leggings or boot tops
    if (y < ankleY + 0.05) return [shade(C.boot, 0.9 + 0.2 * vn(u * 3, v * 3)), 255];
    if (y < legTop && isLeg(b)) {
      if (U.highBoot) return [shade(C.boot, 0.85 + 0.25 * vn(u * 2, v * 2) + 0.12 * Math.max(0, nrm.y)), 255];
      // wound puttees: a spiral of cloth bands
      const band = 0.5 + 0.5 * Math.sin((y * 52 + Math.atan2(x - (x > 0 ? B.shinL.x : B.shinR.x), z - B.shinL.z) * 1.2) * Math.PI);
      return [shade(C.leg, 0.82 + 0.16 * band), 255];
    }
    const below = y < hemY && (isLeg(b) || (b === 1 && y < d.hipY - 0.05));
    if (below) {
      let c = C.trou;
      const mud = (1 - smooth(ankleY + 0.04, kneeY + 0.12, y)) * 0.55 + Math.exp(-((y - kneeY) ** 2) / 0.003) * (z > B.shinL.z ? 0.35 : 0);
      c = c.map((v0, i) => v0 + (C.mud[i] - v0) * clamp(mud, 0, 0.7));
      return [c, 255];
    }
    // the tunic or coat
    let c = C.tunic;
    if (neckish && y > collarY - 0.035 && !isArm(b)) c = C.collar;
    if (U.armband && isArm(b) && x > 0 && y < B.upperArmL.y - 0.1 && y > B.upperArmL.y - 0.17) c = C.arm;
    // the shoulder patch, on the outside of each upper arm
    if (isArm(b) && Math.abs(x) > d.shoulderX + 0.015 && y < B.upperArmL.y - 0.035 && y > B.upperArmL.y - 0.1) {
      const cy = B.upperArmL.y - 0.067, cz2 = B.upperArmL.z + 0.01, rr = Math.hypot(y - cy, z - cz2);
      if (rr < 0.032) c = rr < 0.012 ? C.patch[2] : rr < 0.022 ? C.patch[1] : C.patch[0];
    }
    // the cuffs
    if (isArm(b) && y < B.handL.y + 0.07 && y > B.handL.y + 0.02) c = shade(c, 0.82);
    // pockets, flaps and buttons down the front
    if (!isArm(b) && z > 0.02) {
      const bt = Math.abs(x) < 0.006 && y < B.neck.y - 0.05 && y > hemY + 0.05 && ((y * 11.5) % 1) < 0.2;
      if (bt) return [[0.08, 0.075, 0.06], 255];
      for (const sx of [1, -1]) {
        const px0 = sx * 0.085, py0 = d.shoulderY - 0.16;
        if (Math.abs(x - px0) < 0.052 && y < py0 + 0.03 && y > py0 - 0.09) { const edge = Math.abs(x - px0) > 0.045 || y > py0 + 0.022 || y < py0 - 0.083 || Math.abs(y - (py0 + 0.0)) < 0.004; c = shade(c, edge ? 0.72 : 0.97); }
        const hy0 = d.pelvisY - 0.04;
        if (Math.abs(x - sx * 0.11) < 0.06 && y < hy0 + 0.02 && y > hy0 - 0.12 && y > hemY) { const edge = Math.abs(x - sx * 0.11) > 0.053 || y > hy0 + 0.013 || Math.abs(y - hy0) < 0.004; c = shade(c, edge ? 0.74 : 0.97); }
      }
    }
    if (U.coat && y < d.pelvisY && Math.abs(x) < 0.012 && z > 0) c = shade(c, 0.6);   // the greatcoat's opening
    return [c, 255];
  }
  // rasterise every triangle of the body in its texture space
  const { pos, nrm, rv, uv, t, wi, ww } = fig;
  const P = [V(), V(), V()], N = [V(), V(), V()], U2 = [[0, 0], [0, 0], [0, 0]];
  for (let k = 0; k < t.length; k += 3) {
    const js = [rv[t[k]], rv[t[k + 1]], rv[t[k + 2]]];
    for (let q = 0; q < 3; q++) { const ri = t[k + q], j = js[q]; P[q].fromArray(pos, j * 3); N[q].fromArray(nrm, j * 3); U2[q] = [uv[ri * 2] / 65535 * W, (1 - uv[ri * 2 + 1] / 65535) * 512]; }
    const doms = js.map((j) => dom[j]);
    const x0 = Math.max(0, Math.floor(Math.min(U2[0][0], U2[1][0], U2[2][0])) - 1), x1 = Math.min(W - 1, Math.ceil(Math.max(U2[0][0], U2[1][0], U2[2][0])) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(U2[0][1], U2[1][1], U2[2][1])) - 1), y1 = Math.min(511, Math.ceil(Math.max(U2[0][1], U2[1][1], U2[2][1])) + 1);
    const [ax, ay] = U2[0], [bx, by] = U2[1], [cx, cy] = U2[2];
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-9) continue;
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const sx = xx + 0.5, sy = yy + 0.5;
      let l0 = ((by - cy) * (sx - cx) + (cx - bx) * (sy - cy)) / den, l1 = ((cy - ay) * (sx - cx) + (ax - cx) * (sy - cy)) / den, l2 = 1 - l0 - l1;
      // a little past the edges too, so that filtering never reaches an unpainted texel
      if (l0 < -0.12 || l1 < -0.12 || l2 < -0.12) continue;
      const o = (yy * W + xx) * 4;
      const inside = l0 >= 0 && l1 >= 0 && l2 >= 0;
      if (!inside && px[o + 3]) continue;
      const p = V(P[0].x * l0 + P[1].x * l1 + P[2].x * l2, P[0].y * l0 + P[1].y * l1 + P[2].y * l2, P[0].z * l0 + P[1].z * l1 + P[2].z * l2);
      const nn = V(N[0].x * l0 + N[1].x * l1 + N[2].x * l2, N[0].y * l0 + N[1].y * l1 + N[2].y * l2, N[0].z * l0 + N[1].z * l1 + N[2].z * l2).normalize();
      const b = l0 >= l1 && l0 >= l2 ? doms[0] : l1 >= l2 ? doms[1] : doms[2];
      const [c, a] = cloth(p, nn, b, xx / W, yy / 512);
      let rr, gg, bb2;
      if (c === 'skin' || c === 'hair' || c === 'beard') {
        // light and shade only (the shader doubles it and applies the man's own colour): red from the skin's own
        // texture, green the hair's grain (for a beard; a clean-shaven man shows the red)
        const sp = ((Math.min(511, yy)) * 512 + xx) * 4;
        const sk = skinPx ? (skinPx[sp] * 0.3 + skinPx[sp + 1] * 0.55 + skinPx[sp + 2] * 0.15) / 255 : 0.7;
        const hr = 0.55 + 0.25 * vn(xx / 9, yy / 3) + 0.1 * r();
        const g0 = c === 'hair' ? hr : sk;
        rr = bb2 = srgbByte(clamp(g0 * g0, 0, 1)); gg = c === 'beard' ? srgbByte(clamp(hr * hr * 0.92, 0, 1)) : rr;
      } else {
        // wool: a fine grain and a coarser mottle, a little darker where the cloth faces down
        const f = (0.9 + 0.12 * vn(xx / 512 * 8, yy / 512 * 8) + 0.06 * (r() - 0.5)) * (0.93 + 0.07 * Math.max(-0.4, nn.y));
        const knit = U.knit && a === 255 ? 0.94 + 0.08 * Math.abs(Math.sin(xx * 1.2) * Math.sin(yy * 0.9)) : 1;
        rr = srgbByte(c[0] * f * knit); gg = srgbByte(c[1] * f * knit); bb2 = srgbByte(c[2] * f * knit);
      }
      px[o] = rr; px[o + 1] = gg; px[o + 2] = bb2; px[o + 3] = a;
    }
  }
  {
    const done = new Uint8Array(W * 512); for (let i = 0; i < W * 512; i++) done[i] = px[i * 4 + 3] || px[i * 4] || px[i * 4 + 1] ? 1 : 0;
    for (let pass = 0; pass < 6; pass++) {
      const add = [];
      for (let yy = 0; yy < 512; yy++) for (let xx = 0; xx < W; xx++) {
        const i = yy * W + xx; if (done[i]) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const x2 = xx + dx, y2 = yy + dy; if (x2 < 0 || y2 < 0 || x2 >= W || y2 >= 512) continue;
          const j = y2 * W + x2; if (done[j] === 1) { add.push(i, j); break; }
        }
      }
      for (let k = 0; k < add.length; k += 2) { const i = add[k], j = add[k + 1]; px.copyWithin(i * 4, j * 4, j * 4 + 4); done[i] = 2; }
      for (let i = 0; i < done.length; i++) if (done[i] === 2) done[i] = 1;
    }
    const tc = col(U.tunic);
    for (let i = 0; i < W * 512; i++) if (!done[i]) { px[i * 4] = srgbByte(tc[0]); px[i * 4 + 1] = srgbByte(tc[1]); px[i * 4 + 2] = srgbByte(tc[2]); px[i * 4 + 3] = 255; }
  }
  // the swatches for the kit: webbing, darker webbing, metal, leather, the sash, wood
  const sw = [U.web, U.web, 0x3a3c3e, 0x4a3524, U.sash || U.web, 0x5a3b22];
  sw.forEach((hex, k) => {
    let c = col(hex); if (k === 1) c = c.map((v) => v * 0.78);
    for (let yy = 512; yy < H; yy++) for (let xx = Math.floor(k * W / SW_N); xx < Math.floor((k + 1) * W / SW_N); xx++) {
      const f = 0.92 + 0.12 * r(), o = (yy * W + xx) * 4;
      px[o] = srgbByte(c[0] * f); px[o + 1] = srgbByte(c[1] * f); px[o + 2] = srgbByte(c[2] * f); px[o + 3] = 255;
    }
  });
  // painted top row first; the texture wants its bottom row first
  const rowB = W * 4, tmp = new Uint8Array(rowB);
  for (let y = 0; y < H / 2; y++) { const a = y * rowB, b = (H - 1 - y) * rowB; tmp.set(px.subarray(a, a + rowB)); px.copyWithin(a, b, b + rowB); px.set(tmp, b); }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// ------------------------------------------------------------------ the kit each soldier carries (one prop per slot)
function helmetGeo(shape, info, S, U) {
  // fitted over the skull: its crown a finger's breadth clear of the head, its rim at the brow
  const h = info.head, hj = S.bindW.head;
  const cx = h.cx - hj.x, cz = h.cz - hj.z + 0.005, topY = h.top - hj.y + 0.014;
  const rx = (h.left - h.right) / 2 + 0.018, rz = (h.front - h.back) / 2 + 0.02;
  const browY = S.bindW.eyeL.y - hj.y + 0.035;
  const P = {
    dome: { crown: 1.0, brim: 0.012, drop: 0.004, back: 0, front: 0 },
    deep: { crown: 1.06, brim: 0.016, drop: 0.012, back: 0.055, side: 0.035, front: 0.012, flare: 0.03 },
    brim: { crown: 0.86, brim: 0.045, drop: 0.012, back: 0, front: 0 },
    slouch: { crown: 1.18, brim: 0.07, drop: 0.012, pin: true, felt: true },
    peaked: { crown: 1.0, brim: 0.006, drop: 0.0, peak: 0.045, comb: true, side: 0.02 },
    kettle: { crown: 1.12, brim: 0.032, drop: 0.018, back: 0.012 },
    flat: { crown: 0.92, brim: 0.01, drop: 0.0, flat: true },
    low: { crown: 0.88, brim: 0.018, drop: 0.006 },
  }[shape] || { crown: 1, brim: 0.012, drop: 0.004 };
  const SEG = 28, RINGS = 9, pos = [], idx = [];
  const H = (topY - browY) * P.crown;
  const ringPts = [];
  for (let i = 0; i <= RINGS + 2; i++) {
    const row = [];
    for (let s = 0; s <= SEG; s++) {
      const a = (s / SEG) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);   // a = 0 forward (+Z)
      const back = Math.max(0, -ca), side = Math.abs(sa) * (1 - back * 0.3);
      let x, y, z;
      if (i <= RINGS) {
        const ph = (i / RINGS) * Math.PI / 2;   // 0 at the top, pi/2 at the rim
        let rr = Math.sin(ph), yy = Math.cos(ph);
        if (P.flat) { rr = Math.min(1, Math.sin(ph) * 1.25); yy = Math.min(1, Math.cos(ph) * 1.6); }
        if (P.felt) { yy = Math.cos(ph) * (1 - 0.08 * Math.exp(-((sa) ** 2) * 10) * (1 - Math.abs(ca))); }   // the felt crease along the crown
        x = cx + sa * rx * rr; z = cz + ca * rz * rr; y = browY + H * yy;
        // skirts: deeper over the ears and the back of the neck
        const sk = (P.back || 0) * back * back + (P.side || 0) * side * side;
        if (i === RINGS) y -= sk;
        if (P.comb && i < 3) y += 0.012 * Math.exp(-(sa * sa) * 60) * (1 - i / 3);
      } else {
        // the rim: out and down, wider for a brim or a felt hat; a peak at the front for the peaked helmet; flared at the back
        const k = i - RINGS;   // 1, 2
        let w = P.brim * (k / 2) + (P.flare || 0) * back * back * (k / 2) + (P.peak || 0) * Math.max(0, ca) ** 3 * (k / 2);
        let dy = -(P.drop * (k / 2)) - ((P.back || 0) * back * back + (P.side || 0) * side * side);
        if (P.pin && sa > 0.45) { w *= 0.25; dy += 0.05 * (k / 2); }   // the left side of the brim pinned up
        x = cx + sa * (rx + w); z = cz + ca * (rz + w); y = browY + dy;
      }
      row.push(x, y, z);
    }
    ringPts.push(row);
  }
  for (const row of ringPts) pos.push(...row);
  const W = SEG + 1;
  for (let i = 0; i < ringPts.length - 1; i++) for (let s = 0; s < SEG; s++) { const a = i * W + s, b = a + 1, c = a + W, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function addMilitaryCrowdWeapon(m, model, M, slot) {
  const part = model.parts.body.meshes[0], g = part.geometry;
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index;
  const nm = new THREE.Matrix3().getNormalMatrix(M), base = m.count;
  for (let i = 0; i < P.count; i++) {
    const v = V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(M);
    const n = V(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize();
    m.p.push(v.x, v.y, v.z); m.n.push(n.x, n.y, n.z);
    m.c.push(Math.min(1, C.getX(i) * 2 + 0.025), Math.min(1, C.getY(i) * 2 + 0.025), Math.min(1, C.getZ(i) * 2 + 0.025));
    m.s.push(slot); m.uv.push(0, 0);
  }
  if (I) for (let i = 0; i < I.count; i++) m.i.push(base + I.getX(i));
  else for (let i = 0; i < P.count; i++) m.i.push(base + i);
}

function propsGeo(info, S, U, fig) {
  const m = new Mesh(), hc = lin(U.helmC);
  const slot = (n) => SLOTS.indexOf(n);
  // the helmet (or the felt hat), and a band round it where the nation wears one
  m.add(helmetGeo(U.helm, info, S, U), new THREE.Matrix4(), hc, slot('helmet'));
  if (U.band) { const hb = helmetGeo('dome', info, S, U); const sc = new THREE.Matrix4().makeScale(1.03, 0.25, 1.03).premultiply(new THREE.Matrix4().makeTranslation(0, (S.bindW.eyeL.y - S.bindW.head.y + 0.03) * 0.75, 0)); m.add(hb, sc, U.band, slot('helmet')); }
  // the tank crew's padded leather helmet
  { const g = helmetGeo('low', info, S, U); m.add(g, new THREE.Matrix4().makeScale(0.96, 0.92, 0.96), 0x2b2119, slot('crewcap')); }
  // the rifle: walnut stock and fore-end, blued steel, the bolt on the right
  const wood = 0x5b3a22, steel = 0x2b2d30, rs = slot('rifle');
  const rifleModel = getMilitaryModel('rifle_lod');
  if (rifleModel) {
    // Keep the grip at the existing hand position.
    addMilitaryCrowdWeapon(m, rifleModel, M4(0, 0, 0.36).multiply(new THREE.Matrix4().makeScale(1, 0.85, 1)), rs);
  } else {
  {
    // the stock's side profile (z along the rifle, y up), extruded to its thickness and rounded at the edges
    const P = [[0, 0.045], [0.06, 0.03], [0.2, 0.012], [0.27, 0.006], [0.31, 0.004], [0.34, 0.006], [0.86, 0.004], [0.9, 0.0], [0.9, -0.026], [0.42, -0.034], [0.36, -0.04], [0.3, -0.064], [0.24, -0.07], [0.0, -0.085]];
    const sh = new THREE.Shape(); P.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -0.013); g.rotateY(-Math.PI / 2);   // the profile's x becomes the rifle's length (+z)
    m.add(g, new THREE.Matrix4(), wood, rs);
  }
  m.add(cyl(0.015, 0.015, 0.2, 10), M4(0, 0.015, 0.42, Math.PI / 2, 0, 0), steel, rs);          // the receiver
  m.add(cyl(0.0095, 0.0085, 0.52, 10), M4(0, 0.016, 0.88, Math.PI / 2, 0, 0), steel, rs);       // the barrel
  m.add(cyl(0.0045, 0.0045, 0.06, 6), M4(-0.03, 0.022, 0.38, 0, 0, Math.PI / 2), steel, rs);     // the bolt handle
  m.add(new THREE.SphereGeometry(0.008, 6, 4), M4(-0.06, 0.022, 0.38), steel, rs);
  m.add(box(0.012, 0.03, 0.045), M4(0, -0.04, 0.37), steel, rs);                              // the trigger guard
  m.add(box(0.006, 0.016, 0.01), M4(0, 0.032, 1.12), steel, rs);                              // the foresight
  m.add(box(0.02, 0.012, 0.04), M4(0, 0.034, 0.5), steel, rs);                                // the rear sight
  m.add(cyl(0.012, 0.012, 0.025, 8), M4(0, 0.004, 0.78, Math.PI / 2, 0, 0), steel, rs);        // the barrel band
  }
  // the pack high on the back, a rolled blanket on top
  const back = (() => { let bz = 9; for (let j = 0; j < fig.n; j++) { const y = fig.pos[j * 3 + 1]; if (y > S.d.shoulderY - 0.36 && y < S.d.shoulderY - 0.05 && Math.abs(fig.pos[j * 3]) < 0.1) bz = Math.min(bz, fig.pos[j * 3 + 2]); } return bz; })();
  const py = S.d.shoulderY - 0.22, ps = slot('pack');
  m.add(new RoundedBoxGeometry(0.3, 0.32, 0.12, 3, 0.04), M4(0, py, back - 0.07), U.pack, ps);   // a filled canvas pack, rounded by what is in it
  m.add(new RoundedBoxGeometry(0.27, 0.12, 0.016, 2, 0.007), M4(0, py + 0.1, back - 0.134), lin(U.pack).multiplyScalar(0.8), ps);
  m.add(cyl(0.06, 0.06, 0.42, 10), M4(0, py + 0.215, back - 0.075, 0, 0, Math.PI / 2), lin(U.pack).lerp(lin(0x6b6a5a), 0.5), ps);
  // the spade
  const ss = slot('shovel');
  m.add(box(0.15, 0.004, 0.2), M4(0, 0, 0.1), steel, ss);
  m.add(cyl(0.015, 0.016, 0.56, 6), M4(0, 0, 0.48, Math.PI / 2, 0, 0), wood, ss);
  m.add(box(0.11, 0.025, 0.025), M4(0, 0, 0.77), wood, ss);
  // a field gun's round: brass case and grey shell
  const hs = slot('shell');
  m.add(cyl(0.04, 0.04, 0.24, 10), M4(0, 0, 0.12, Math.PI / 2, 0, 0), 0xb08a3c, hs);
  m.add(cyl(0.036, 0.038, 0.12, 10), M4(0, 0, 0.3, Math.PI / 2, 0, 0), 0x5a5f58, hs);
  m.add(new THREE.ConeGeometry(0.036, 0.1, 10), M4(0, 0, 0.41, Math.PI / 2, 0, 0), 0x5a5f58, hs);
  // field glasses and a pistol for the officer
  const bs = slot('bino');
  for (const sx of [1, -1]) m.add(cyl(0.022, 0.026, 0.13, 10), M4(sx * 0.033, 0, 0.065, Math.PI / 2, 0, 0), 0x1b1b1c, bs);
  m.add(box(0.03, 0.02, 0.05), M4(0, 0, 0.05), 0x1b1b1c, bs);
  const gs = slot('pistol');
  const pistolModel = getMilitaryModel('pistol_lod');
  if (pistolModel) addMilitaryCrowdWeapon(m, pistolModel, M4(0, -0.025, 0.055), gs);
  else {
  m.add(box(0.026, 0.11, 0.032), M4(0, -0.05, 0, -0.25, 0, 0), 0x2b2016, gs);
  m.add(box(0.024, 0.03, 0.17), M4(0, 0.01, 0.07), steel, gs);
  }
  return m.geometry();
}

// ------------------------------------------------------------------ baking
async function bake(fig, J, sc, U, seed, onProgress) {
  const S = new Skel(J, sc), info = bodyInfo(fig, S), d = S.d;
  S.hand = curlHands(fig, S, info);
  // the uniform stands off the skin: a coat over the torso and arms, trousers, puttees, boots; nothing on the face
  {
    const { pos, nrm, n } = fig, dom = info.dom;
    for (let j = 0; j < n; j++) {
      const b = dom[j], y = pos[j * 3 + 1];
      const head = b === 4 || b === 5 || b === 6 || b === 7 || b === 8 || b === 23 || b === 24, hand = b === 12 || b === 16;
      let t = 0.011;
      if (head) t = 0; else if (hand) t = U.gloves ? 0.004 : 0;
      else if (y < d.ankleY + 0.05) t = 0.008; else if (y < d.kneeY - 0.05) t = U.highBoot ? 0.009 : 0.007;
      if (U.coat && !head && !hand && y > d.kneeY && y < d.pelvisY) t += 0.008;
      if (head && y < S.bindW.neck.y + 0.01) t = 0.004 * smooth(S.bindW.neck.y + 0.01, S.bindW.neck.y - 0.03, y);
      pos[j * 3] += nrm[j * 3] * t; pos[j * 3 + 1] += nrm[j * 3 + 1] * t; pos[j * 3 + 2] += nrm[j * 3 + 2] * t;
    }
  }
  const web = webbing(fig, S, U, info);
  const rn = fig.rv.length, wn = web.p.length / 3, NV = rn + wn;
  const clips = clipList();
  const FR = clips.reduce((a, c) => a + c.frames, 0);
  const vp = new Uint16Array(NV * FR * 4), vn = new Uint8Array(NV * FR * 4), sl = new Float32Array(SLOTS.length * 3 * 4 * FR);
  const mats = Array.from({ length: 25 }, () => new THREE.Matrix4());
  const bp = new Float32Array(fig.n * 3), bn = new Float32Array(fig.n * 3);
  const info2 = {}; let row = 0;
  const { pos, nrm, wi, ww } = fig, n = fig.n;
  for (const c of clips) {
    info2[c.name] = { start: row, frames: c.frames, loop: c.loop, stride: c.stride, ground: !!c.ground };
    for (let f = 0; f < c.frames; f++, row++) {
      S.reset();
      const props = c.fn(S, f) || {};
      S.skinMats(mats);
      let minY = Infinity;
      for (let j = 0; j < n; j++) {
        const x = pos[j * 3], y = pos[j * 3 + 1], z = pos[j * 3 + 2], nx = nrm[j * 3], ny = nrm[j * 3 + 1], nz = nrm[j * 3 + 2];
        let X = 0, Y = 0, Z = 0, A = 0, Bq = 0, Cq = 0;
        for (let k = 0; k < 4; k++) {
          const w = ww[j * 4 + k]; if (!w) continue; const e = mats[wi[j * 4 + k]].elements;
          X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
          A += w * (e[0] * nx + e[4] * ny + e[8] * nz); Bq += w * (e[1] * nx + e[5] * ny + e[9] * nz); Cq += w * (e[2] * nx + e[6] * ny + e[10] * nz);
        }
        const l = Math.hypot(A, Bq, Cq) || 1;
        bp[j * 3] = X; bp[j * 3 + 1] = Y; bp[j * 3 + 2] = Z; bn[j * 3] = A / l; bn[j * 3 + 1] = Bq / l; bn[j * 3 + 2] = Cq / l;
        if (Y < minY) minY = Y;
      }
      // a body on the ground lies on it: neither floating over it nor sunk into it
      const dy = c.ground ? 0.005 - minY : 0;
      if (dy) { for (let j = 0; j < n; j++) bp[j * 3 + 1] += dy; for (const k in props) if (props[k]) props[k] = props[k].clone().premultiply(new THREE.Matrix4().makeTranslation(0, dy, 0)); }
      if (f === c.frames - 1) {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let j = 0; j < n; j++) { const x = bp[j * 3], z = bp[j * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        info2[c.name].rest = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, l: z1 - z0 };
      }
      const o0 = row * NV * 4;
      for (let i = 0; i < rn; i++) {
        const j = fig.rv[i], o = o0 + i * 4;
        vp[o] = toHalf(bp[j * 3]); vp[o + 1] = toHalf(bp[j * 3 + 1]); vp[o + 2] = toHalf(bp[j * 3 + 2]); vp[o + 3] = 15360;
        vn[o] = Math.round(bn[j * 3] * 127.5 + 127.5); vn[o + 1] = Math.round(bn[j * 3 + 1] * 127.5 + 127.5); vn[o + 2] = Math.round(bn[j * 3 + 2] * 127.5 + 127.5); vn[o + 3] = 255;
      }
      // the webbing follows the body vertex it was bound to
      for (let i = 0; i < wn; i++) {
        const j = web.j[i], o = o0 + (rn + i) * 4;
        const x = web.p[i * 3], y = web.p[i * 3 + 1], z = web.p[i * 3 + 2], nx = web.n[i * 3], ny = web.n[i * 3 + 1], nz = web.n[i * 3 + 2];
        let X = 0, Y = 0, Z = 0, A = 0, Bq = 0, Cq = 0;
        for (let k = 0; k < 4; k++) {
          const w = ww[j * 4 + k]; if (!w) continue; const e = mats[wi[j * 4 + k]].elements;
          X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
          A += w * (e[0] * nx + e[4] * ny + e[8] * nz); Bq += w * (e[1] * nx + e[5] * ny + e[9] * nz); Cq += w * (e[2] * nx + e[6] * ny + e[10] * nz);
        }
        const l = Math.hypot(A, Bq, Cq) || 1;
        vp[o] = toHalf(X); vp[o + 1] = toHalf(Y + dy); vp[o + 2] = toHalf(Z); vp[o + 3] = 15360;
        vn[o] = Math.round(A / l * 127.5 + 127.5); vn[o + 1] = Math.round(Bq / l * 127.5 + 127.5); vn[o + 2] = Math.round(Cq / l * 127.5 + 127.5); vn[o + 3] = 255;
      }
      // where each prop is this frame (a zero matrix where it is not carried)
      SLOTS.forEach((s, si) => {
        const M = props[s], o = (row * SLOTS.length * 3 + si * 3) * 4; if (!M) return;
        const e = M.elements;
        sl[o] = e[0]; sl[o + 1] = e[4]; sl[o + 2] = e[8]; sl[o + 3] = e[12];
        sl[o + 4] = e[1]; sl[o + 5] = e[5]; sl[o + 6] = e[9]; sl[o + 7] = e[13];
        sl[o + 8] = e[2]; sl[o + 9] = e[6]; sl[o + 10] = e[10]; sl[o + 11] = e[14];
      });
    }
    onProgress?.(row / FR);
    await new Promise((r) => setTimeout(r, 0));
  }
  const tP = new THREE.DataTexture(vp, NV, FR, THREE.RGBAFormat, THREE.HalfFloatType);
  const tN = new THREE.DataTexture(vn, NV, FR, THREE.RGBAFormat, THREE.UnsignedByteType);
  const tS = new THREE.DataTexture(sl, SLOTS.length * 3, FR, THREE.RGBAFormat, THREE.FloatType);
  for (const t of [tP, tN, tS]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; }
  // the body's render mesh (its own texture layout) and the webbing on it
  const geo = new THREE.BufferGeometry();
  const gpos = new Float32Array(NV * 3), guv = new Float32Array(NV * 2);
  for (let i = 0; i < rn; i++) { const j = fig.rv[i]; gpos[i * 3] = pos[j * 3]; gpos[i * 3 + 1] = pos[j * 3 + 1]; gpos[i * 3 + 2] = pos[j * 3 + 2]; guv[i * 2] = fig.uv[i * 2] / 65535; guv[i * 2 + 1] = 1 - (1 - fig.uv[i * 2 + 1] / 65535) * 512 / 640; }
  for (let i = 0; i < wn; i++) { gpos.set(web.p.slice(i * 3, i * 3 + 3), (rn + i) * 3); guv[(rn + i) * 2] = web.uv[i * 2]; guv[(rn + i) * 2 + 1] = web.uv[i * 2 + 1]; }
  const index = new Uint16Array(fig.t.length + web.i.length); index.set(fig.t); for (let k = 0; k < web.i.length; k++) index[fig.t.length + k] = web.i[k] + rn;
  geo.setAttribute('position', new THREE.BufferAttribute(gpos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(guv, 2)); geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NV * 3).fill(0.5), 3));
  geo.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2.5);
  return { geo, tP, tN, tS, clips: info2, frames: FR, NV, S, info, height: d.eyeY + 0.11 };
}

// ------------------------------------------------------------------ the materials that play the baked motions back
function bodyMaterial(B, tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVatP = { value: B.tP }; sh.uniforms.uVatN = { value: B.tN };
    sh.vertexShader = 'uniform highp sampler2D uVatP;\nuniform highp sampler2D uVatN;\nattribute vec3 aFrame; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aVar; attribute float aHide;\nvarying vec3 vSkin; varying vec3 vHair; varying vec3 vVar;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `ivec2 _c0 = ivec2(gl_VertexID, int(aFrame.x)), _c1 = ivec2(gl_VertexID, int(aFrame.y));
vec3 vatP = mix(texelFetch(uVatP, _c0, 0).xyz, texelFetch(uVatP, _c1, 0).xyz, aFrame.z);
vec3 objectNormal = normalize(mix(texelFetch(uVatN, _c0, 0).xyz, texelFetch(uVatN, _c1, 0).xyz, aFrame.z) * 2.0 - 1.0);
vSkin = aSkin; vHair = aHair; vVar = aVar;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = aHide > 0.5 ? vec3(0.0) : vatP;');
    sh.fragmentShader = 'varying vec3 vSkin; varying vec3 vHair; varying vec3 vVar;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec4 _tx = texture2D(map, vMapUv);
float _m = textureLod(map, vMapUv, 0.0).a;
float _s1 = smoothstep(0.12, 0.2, _m), _s2 = smoothstep(0.45, 0.53, _m), _s3 = smoothstep(0.79, 0.87, _m);
float _hr = 1.0 - _s1, _bd = _s1 - _s2, _sk = _s2 - _s3, _cl = _s3;
vec3 _skin = vec3(_tx.r * 2.0) * vSkin;
vec3 _cloth = _tx.rgb * (1.0 + vVar.x * 0.07);
_cloth = mix(_cloth, _cloth * vec3(0.78, 0.72, 0.62), vVar.y * 0.6);
vec3 _col = _cloth * _cl + _skin * _sk + vec3(_tx.r * 2.0) * vHair * _hr + mix(_skin, vec3(_tx.g * 2.0) * vHair, vVar.z) * _bd;
float _bare = _sk + _bd * (1.0 - vVar.z);
diffuseColor.rgb *= _col;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.55, _bare);');
  };
  m.customProgramCacheKey = () => 'vat-body';
  return m;
}
function propMaterial(B) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSlots = { value: B.tS };
    sh.vertexShader = `uniform highp sampler2D uSlots;\nattribute vec3 aFrame; attribute float aSlot;\nmat4 _slotM(int s, int f) { vec4 a = texelFetch(uSlots, ivec2(s * 3, f), 0), b = texelFetch(uSlots, ivec2(s * 3 + 1, f), 0), c = texelFetch(uSlots, ivec2(s * 3 + 2, f), 0); return mat4(vec4(a.x, b.x, c.x, 0.0), vec4(a.y, b.y, c.y, 0.0), vec4(a.z, b.z, c.z, 0.0), vec4(a.w, b.w, c.w, 1.0)); }\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `int _s = int(aSlot + 0.5); mat4 _m0 = _slotM(_s, int(aFrame.x)), _m1 = _slotM(_s, int(aFrame.y));
vec3 objectNormal = normalize(mix(mat3(_m0) * normal, mat3(_m1) * normal, aFrame.z) + vec3(0.0, 1e-5, 0.0));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mix((_m0 * vec4(position, 1.0)).xyz, (_m1 * vec4(position, 1.0)).xyz, aFrame.z);');
  };
  m.customProgramCacheKey = () => 'vat-props';
  return m;
}

// ------------------------------------------------------------------ the crowd
const CACHE = new Map();   // one bake per people, sex and dress, kept for the session
function lookOf(k, fem, seed) {
  try { const L = k === 'us' || !k ? randomLook(seed, { fem }) : lookFor(k, seed, { fem }); if (L) return L; } catch (e) { /* fall back */ }
  return randomLook(seed, { fem });
}
async function setFor(k, fem, onProgress) {
  const key = k + (fem ? ':f' : ':m');
  if (CACHE.has(key)) return CACHE.get(key);
  const p = (async () => {
    const W = await loadProxies(); if (!W || !HUMAN.ready) return null;
    const look = lookOf(k, fem, 4100 + (hashStr(key) % 900));
    const base = characterGeometry(look, { detail: 1, real: false }); base.geo.dispose();
    const fig = proxyFigure(fem ? W.f1605 : W.m1591, base.L, base.J, base.sc, { seed: 3 });
    if (!fig) return null;
    const U = fieldOf(k);
    const B = await bake(fig, base.J, base.sc, U, key, onProgress);
    let skinPx = null; try { skinPx = await skinPixels(fig.skinURL); } catch (e) { /* plain light and shade */ }
    B.tex = paintUniform(fig, B.S, B.info, U, skinPx, key);
    await preloadMilitaryModels(['rifle_lod', 'pistol_lod'], 4000);
    B.props = propsGeo(B.info, B.S, U, fig);
    B.U = U; B.look = base.L; B.lookArr = Array.isArray(look) ? look.slice() : null; B.k = k; B.fem = fem;
    return B;
  })().catch((e) => { console.warn('crowd bake', e); CACHE.delete(key); return null; });
  CACHE.set(key, p);
  return p;
}

// our own soldiers are our own citizens: their real skin, hair and height, from the nation's roster (set by the war room)
const ROSTER = { us: [] };
export function setCitizens(k, people) { ROSTER[k] = (people || []).filter((p) => Array.isArray(p?.look) && p.look.length > 4); }
// the people of a side: their skin and hair, for the soldiers that are not the one whose body was baked
function peopleOf(k, i, fem) {
  const R = ROSTER[k]; if (R?.length) { const pool = R.filter((c) => !!(c.look[6] | 0) === !!fem); if (pool.length) { const c = pool[(i >>> 0) % pool.length], L0 = c.look;
    return { skin: lin(L0[0] ?? 0xc8a07a), hair: lin(L0[3] ?? 0x3a2a20), h: clamp((L0[4] ?? 1.76), 1.5, 2.02), beard: !fem && rng('beard:' + c.name)() < (fieldOf(k).beard ?? 0.1), who: c.name }; } }
  const L = lookOf(k, fem, 9000 + i * 37), allowed = fieldOf(k).beard ?? 0.1;
  return { skin: lin(L?.[0] ?? 0xc8a07a), hair: lin(L?.[3] ?? 0x3a2a20), h: clamp((L?.[4] ?? 1.76), 1.5, 2.02), beard: !fem && rng('beard:' + k + ':' + i)() < allowed };
}

export function createCrowd(scene, opts = {}) {
  const sets = [];   // { side, fem, B, body, props, cap, n, attrs }
  const soldiers = [];
  const cap = opts.cap || 1400;
  const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; { const x = sc.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const shadowTex = new THREE.CanvasTexture(sc);
  const shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cap * 2);
  shadows.frustumCulled = false; shadows.count = 0; shadows.renderOrder = 1; scene.add(shadows);
  let sides = [];
  const ready = { done: false, progress: 0 };

  async function prepare(keys, o = {}) {
    sides = keys;
    const jobs = [];
    keys.forEach((k, si) => { jobs.push([si, false]); if (o.female) jobs.push([si, true]); });
    let done = 0;
    for (const [si, fem] of jobs) {
      const B = await setFor(keys[si], fem, (p) => { ready.progress = (done + p) / jobs.length; });
      done++;
      if (!B) continue;
      const n = fem ? Math.round(cap * 0.2) : cap;
      const attrs = { aFrame: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), aSkin: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), aHair: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), aVar: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3) };
      for (const a of Object.values(attrs)) a.setUsage(THREE.DynamicDrawUsage);
      const aHide = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); aHide.setUsage(THREE.DynamicDrawUsage);
      const bg = B.geo.clone(), pg = B.props.clone(); bg.setAttribute('aHide', aHide);
      for (const [k, a] of Object.entries(attrs)) { bg.setAttribute(k, a); if (k === 'aFrame') pg.setAttribute(k, a); }
      const body = new THREE.InstancedMesh(bg, bodyMaterial(B, B.tex), n), props = new THREE.InstancedMesh(pg, propMaterial(B), n);
      props.instanceMatrix = body.instanceMatrix; body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (const m of [body, props]) { m.frustumCulled = false; m.count = 0; m.castShadow = false; m.receiveShadow = true; scene.add(m); }
      sets.push({ side: si, fem, B, body, props, n, attrs, aHide, count: 0, near: [] });
    }
    ready.done = true; ready.progress = 1;
    return sets.length > 0;
  }
  function setOf(side, fem) { return sets.find((s) => s.side === side && s.fem === fem) || sets.find((s) => s.side === side) || null; }
  function clip(s) {
    const st = setOf(s.side, s.fem); if (!st) return null;
    const name = s.die ? s.die : (KIT[s.kit || 'rifle'][s.act] || s.act);
    return st.B.clips[name] || st.B.clips.stand || null;
  }
  // a soldier: the view sets x, y, z, yaw (facing), act (what he is doing) and t (how far into it, in frames)
  function add(side, o = {}) {
    const i = soldiers.length, k = sides[side];
    const fem = !!o.fem && sets.some((s) => s.side === side && s.fem);
    const L1 = Array.isArray(o.look) ? o.look : null;
    const pp = L1 ? { skin: lin(L1[0] ?? 0xc8a07a), hair: lin(L1[3] ?? 0x3a2a20), h: clamp((L1[4] ?? 1.76), 1.5, 2.02), beard: false } : peopleOf(k, (o.seed ?? i) + side * 7919, fem), st = setOf(side, fem), h0 = st?.B.look?.height || 1.76;
    const s = { side, fem, kit: o.kit || 'rifle', act: o.act || 'stand', t: 0, x: 0, y: 0, z: 0, yaw: 0, tilt: null, on: true, die: null,
      skin: pp.skin, hair: pp.hair, beard: pp.beard, scale: clamp(pp.h / h0, 0.93, 1.07), varT: (rng('v' + i)() - 0.5) * 2, dirt: o.dirt ?? 0.25 };
    soldiers.push(s); return s;
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = V(), _s = V(), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere();
  const _up = V(0, 1, 0), _qt = new THREE.Quaternion();
  // ---- up close, the full figure: the same detailed body the townspeople have, in field dress, posed frame by frame
  // from the same motion the baked crowd plays. Only the nearest few of each side; everyone further off stays baked.
  const NEAR = opts.near ?? 0, NEAR_D = 26;   /* off until it is seen working up close in play */
  const _pose = new Map();
  function nearRig(st, k) {
    if (!st.B.lookArr) return null;
    if (st.near[k] !== undefined) return st.near[k];
    let r = null;
    try {
      const L = st.B.lookArr.slice(); L[29] = 11; L[22] = 0; L[35] = 1;   // Army field dress, bareheaded under the helmet the kit carries
      r = buildCharacter(L, { real: true, seed: 900 + k });
      if (r?.mesh) { r.mesh.visible = false; r.mesh.castShadow = true; scene.add(r.mesh); r.bind = {}; for (const n in r.bones) r.bind[n] = r.bones[n].position.clone(); } else r = null;
    } catch (e) { console.warn('near soldier', e); r = null; }
    st.near[k] = r; return r;
  }
  function poseNear(st, r, s, c, f) {
    const S = st.B.S, cl = (st._clips ||= Object.fromEntries(clipList().map((q) => [q.name, q])))[c.name];
    const key = st.side + ':' + c.name + ':' + f;
    let P = _pose.get(key);
    if (!P) {
      S.reset(); try { cl?.fn(S, f); } catch (e) { /* the rest pose */ }
      P = {}; for (const n in S.b) P[n] = { q: S.b[n].quaternion.clone(), d: S.b[n].position.clone().sub(S.bindL[n]) };
      if (_pose.size > 400) _pose.clear(); _pose.set(key, P);
    }
    for (const n in r.bones) { const b = r.bones[n], p = P[n]; if (!p) continue; b.quaternion.copy(p.q); b.position.copy(r.bind[n]).add(p.d); }
    r.mesh.position.set(s.x, s.y, s.z); r.mesh.quaternion.setFromAxisAngle(_up, s.yaw); if (s.tilt) { _qt.setFromUnitVectors(_up, s.tilt); r.mesh.quaternion.premultiply(_qt); }
    r.mesh.scale.setScalar(s.scale); r.mesh.visible = true;
  }
  function update(camera, o = {}) {
    if (!sets.length) return;
    // which soldiers are near enough to be drawn in full
    { const cp0 = camera.position;
      for (const st of sets) { for (const r of st.near) if (r) r.mesh.visible = false; st._nearOf = new Map(); }
      if (NEAR > 0) for (const st of sets) {
        const c = []; for (const s of soldiers) { if (!s.on || setOf(s.side, s.fem) !== st) continue; const d = (s.x - cp0.x) ** 2 + (s.z - cp0.z) ** 2; if (d < NEAR_D * NEAR_D) c.push([d, s]); }
        c.sort((a, b) => a[0] - b[0]); c.slice(0, NEAR).forEach(([, s], k) => st._nearOf.set(s, k));
      } }
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
    const far2 = (o.far || 320) ** 2, cp = camera.position;
    for (const st of sets) st.count = 0;
    let sh = 0;
    for (const s of soldiers) {
      if (!s.on) continue;
      const dx = s.x - cp.x, dy = s.y - cp.y, dz = s.z - cp.z; if (dx * dx + dy * dy + dz * dz > far2) continue;
      _sph.center.set(s.x, s.y + 0.9, s.z); _sph.radius = 1.4; if (!_fr.intersectsSphere(_sph)) continue;
      const st = setOf(s.side, s.fem); if (!st || st.count >= st.n) continue;
      const c = clip(s); if (!c) continue;
      let f0, f1, a;
      if (c.loop) { const u = ((s.t % c.frames) + c.frames) % c.frames; f0 = Math.floor(u); f1 = (f0 + 1) % c.frames; a = u - f0; }
      else { const u = clamp(s.t, 0, c.frames - 1); f0 = Math.floor(u); f1 = Math.min(c.frames - 1, f0 + 1); a = u - f0; }
      const i = st.count++;
      _q.setFromAxisAngle(_up, s.yaw);
      if (s.tilt) { _qt.setFromUnitVectors(_up, s.tilt); _q.premultiply(_qt); }
      _s.setScalar(s.scale); _p.set(s.x, s.y, s.z);
      _m.compose(_p, _q, _s); _m.toArray(st.body.instanceMatrix.array, i * 16);
      const A = st.attrs;
      { const k = st._nearOf?.get(s); let hid = 0; if (k !== undefined) { const r = nearRig(st, k); if (r) { const fr = c.loop ? f0 : Math.round(c.frames > 1 ? (s.t < 0 ? 0 : Math.min(c.frames - 1, s.t)) : 0); poseNear(st, r, s, { name: Object.keys(st.B.clips).find((nm) => st.B.clips[nm] === c), frames: c.frames }, fr); hid = 1; } } st.aHide.array[i] = hid; }
      A.aFrame.array[i * 3] = c.start + f0; A.aFrame.array[i * 3 + 1] = c.start + f1; A.aFrame.array[i * 3 + 2] = a;
      A.aSkin.array[i * 3] = s.skin.r; A.aSkin.array[i * 3 + 1] = s.skin.g; A.aSkin.array[i * 3 + 2] = s.skin.b;
      A.aHair.array[i * 3] = s.hair.r; A.aHair.array[i * 3 + 1] = s.hair.g; A.aHair.array[i * 3 + 2] = s.hair.b;
      A.aVar.array[i * 3] = s.varT; A.aVar.array[i * 3 + 1] = s.dirt; A.aVar.array[i * 3 + 2] = s.beard ? 1 : 0;
      // a soft shadow under him: round when he stands, the shape of him when he lies
      if (sh < cap * 2) {
        let sw = 0.85, sl = 0.85, ox = 0, oz = 0;
        if (c.ground && c.rest) { const u = c.loop ? 1 : clamp(s.t / Math.max(1, c.frames - 1), 0, 1); sw += (c.rest.w + 0.3 - sw) * u; sl += (c.rest.l + 0.3 - sl) * u; ox = c.rest.cx * u; oz = c.rest.cz * u; }
        _q.setFromAxisAngle(_up, s.yaw); _s.set(sw, 1, sl).multiplyScalar(s.scale);
        _p.set(ox * s.scale, 0, oz * s.scale).applyQuaternion(_q);
        _p.x += s.x; _p.z += s.z; _p.y = (o.ground ? o.ground(_p.x, _p.z) : s.y) + 0.03;
        _m.compose(_p, _q, _s); _m.toArray(shadows.instanceMatrix.array, sh * 16); sh++;
      }
    }
    for (const st of sets) {
      st.body.count = st.props.count = st.count;
      st.body.instanceMatrix.needsUpdate = true;
      for (const a of Object.values(st.attrs)) { a.needsUpdate = true; } st.aHide.needsUpdate = true;
    }
    shadows.count = sh; shadows.instanceMatrix.needsUpdate = true;
  }
  function clear() { soldiers.length = 0; }
  function dispose() {
    for (const st of sets) { scene.remove(st.body); scene.remove(st.props); st.body.geometry.dispose(); st.props.geometry.dispose(); st.body.material.dispose(); st.props.material.dispose(); }
    scene.remove(shadows); shadows.geometry.dispose(); shadows.material.dispose(); shadowTex.dispose();
    sets.length = 0; soldiers.length = 0;
  }
  return { prepare, add, update, clip, clear, dispose, soldiers, sets, ready, get sides() { return sides; } };
}
export { KIT, DIE, RIFLE };
