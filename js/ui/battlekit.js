// The battlefield's machines and buildings, modelled part by part: a medium tank (sloped hull, tracks over five road
// wheels, sprocket and idler, a cast turret with mantlet, gun and muzzle brake, the commander's cupola, stowage), a
// field howitzer (split trail, shield, wheels, a barrel that recoils on its cradle), a single-engine fighter-bomber
// (shaped fuselage, tapered wings, radial cowling, a propeller that turns), lorries, rail wagons, houses, a church,
// depot sheds, tents, sandbags and trees. Each comes back as one geometry with its own colours (and texture
// coordinates projected from its surfaces, so a scanned texture can be laid over it), to be drawn many times at once.
import * as THREE from 'three';
import { getMilitaryModel, loadMilitaryModel } from '../world/military_models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function noise3(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const n = (a, b, c) => noise3(xi + a, yi + b, zi + c);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(n(0, 0, 0), n(1, 0, 0), u), l(n(0, 1, 0), n(1, 1, 0), u), v), l(l(n(0, 0, 1), n(1, 0, 1), u), l(n(0, 1, 1), n(1, 1, 1), u), v), w);
}

// a growing mesh: positions, normals, colours and texture coordinates projected onto the face each triangle turns to
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.e = []; }
  add(geo, M = new THREE.Matrix4(), col = 0x808080, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(M);
    const c = col.isColor ? col : new THREE.Color(col), uvs = o.uvScale ?? 1, emit = o.emit ?? 0;
    const a = V(), nn = V();
    for (let i = 0; i < P.count; i++) {
      a.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(M); nn.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize();
      this.p.push(a.x, a.y, a.z); this.n.push(nn.x, nn.y, nn.z);
      let cc = c;
      if (o.camo) cc = o.camo(a, c);
      if (o.grime) { const k = 1 - o.grime * (0.5 + 0.5 * (1 - clamp(a.y / (o.grimeH || 1.5), 0, 1))) * (0.6 + 0.4 * vnoise(a.x * 3, a.y * 3, a.z * 3)); cc = cc.clone().multiplyScalar(k); }
      this.c.push(cc.r, cc.g, cc.b); this.e.push(emit);
      const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
      if (ay >= ax && ay >= az) this.uv.push(a.x / uvs, a.z / uvs); else if (ax >= az) this.uv.push(a.z / uvs, a.y / uvs); else this.uv.push(a.x / uvs, a.y / uvs);
    }
    if (g !== geo) g.dispose();
    geo.dispose?.();
    return this;
  }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aEmit', new THREE.Float32BufferAttribute(this.e, 1));
    g.computeBoundingSphere();
    return g;
  }
}
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s, 1);
// a side profile (z forward, y up) extruded across the x axis, centred
function profileX(pts, width, bevel = 0) {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 2 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
  return g;
}
// a top-view outline (x, z) raised from y0 to y1, narrowing by `taper` at the top
function prism(pts, y0, y1, taper = 0) {
  const n = pts.length, pos = [], idx = [];
  let cx = 0, cz = 0; for (const [x, z] of pts) { cx += x / n; cz += z / n; }
  for (const [x, z] of pts) pos.push(x, y0, z);
  for (const [x, z] of pts) { const k = 1 - taper; pos.push(cx + (x - cx) * k, y1, cz + (z - cz) * k); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i); }
  pos.push(cx, y1, cz); const top = 2 * n; for (let i = 0; i < n; i++) idx.push(n + i, n + (i + 1) % n, top);
  pos.push(cx, y0, cz); const bot = 2 * n + 1; for (let i = 0; i < n; i++) idx.push((i + 1) % n, i, bot);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose(); return ng;
}

// ------------------------------------------------------------------ the armies' colours and marks
// each army's vehicles: base paint, the camouflage over it, and its own mark (no country's real insignia)
export const PAINT = {
  us: { base: 0x4c5134, camo: 0x3b3a28, camo2: 0x6a6448, mark: [0xd9d3c1, 0x26335c], shape: 'disc' },
  reach: { base: 0x4a4a44, camo: 0x5a3b2c, camo2: 0x2f302c, mark: [0x0d0d0f, 0xe0d6c0], shape: 'bar' },
  marches: { base: 0x5a5237, camo: 0x3e3a2a, camo2: 0x7a6a48, mark: [0x5a6a3a, 0xc9b78a], shape: 'diamond' },
  horn: { base: 0xa08a5c, camo: 0x6b5a3a, camo2: 0x30493f, mark: [0x8b2b23, 0xc9a24a], shape: 'triangle' },
  pale: { base: 0x8a8d88, camo: 0xb9bcb6, camo2: 0x5e615e, mark: [0x2d3d5f, 0xe8ece8], shape: 'disc' },
  rift: { base: 0x2f3133, camo: 0x47494b, camo2: 0x1c1d1e, mark: [0xe7e3d9, 0x18181a], shape: 'bar' },
  isles: { base: 0x46505c, camo: 0x5d6776, camo2: 0x2e3340, mark: [0x9b3a2e, 0xd8dde6], shape: 'diamond' },
};
export function paintOf(k) { if (PAINT[k]) return PAINT[k]; const ks = Object.keys(PAINT); return PAINT[ks[1 + (hash(k) % (ks.length - 1))]]; }
function camoFn(P, seed) {
  const b = new THREE.Color(P.base), c1 = new THREE.Color(P.camo), c2 = new THREE.Color(P.camo2), s = (seed % 97) * 0.37;
  return (a, col) => {
    if (col.getHex() !== b.getHex()) return col;
    const n1 = vnoise(a.x * 0.7 + s, a.y * 0.7, a.z * 0.7), n2 = vnoise(a.x * 0.9 + 9 + s, a.y * 0.9 + 3, a.z * 0.9);
    return n1 > 0.62 ? c1 : n2 > 0.68 ? c2 : b;
  };
}
function emblem(B, P, M, size) {
  const [c0, c1] = P.mark.map((h) => new THREE.Color(h));
  if (P.shape === 'disc') { B.add(cyl(size, size, 0.012, 16), M.clone().multiply(M4(0, 0, 0, 0, 0, Math.PI / 2)), c1); B.add(cyl(size * 0.62, size * 0.62, 0.016, 16), M.clone().multiply(M4(0, 0, 0, 0, 0, Math.PI / 2)), c0); }
  else if (P.shape === 'bar') { B.add(box(0.012, size * 0.7, size * 2), M, c1); B.add(box(0.016, size * 0.36, size * 1.6), M, c0); }
  else if (P.shape === 'diamond') { B.add(box(0.012, size * 1.2, size * 1.2), M.clone().multiply(M4(0, 0, 0, Math.PI / 4)), c1); B.add(box(0.016, size * 0.7, size * 0.7), M.clone().multiply(M4(0, 0, 0, Math.PI / 4)), c0); }
  else { const t = new THREE.CylinderGeometry(size, size, 0.012, 3); B.add(t, M.clone().multiply(M4(0, 0, 0, 0, 0, Math.PI / 2)).multiply(M4(0, 0, 0, 0, Math.PI / 2)), c1); B.add(new THREE.CylinderGeometry(size * 0.55, size * 0.55, 0.016, 3), M.clone().multiply(M4(0, 0, 0, 0, 0, Math.PI / 2)).multiply(M4(0, 0, 0, 0, Math.PI / 2)), c0); }
}

// ------------------------------------------------------------------ the tank (6.2 m long, 2.9 m wide, 2.6 m high; forward is +z)
export function tankParts(k) {
  const P = paintOf(k), camo = camoFn(P, hash(k)), steel = 0x2a2b2a, rubber = 0x1c1c1b, base = P.base;
  const H = new Builder(), T = new Builder(), o = { camo, grime: 0.35, grimeH: 1.6 };
  // the hull: lower hull between the tracks, upper hull with a sloped glacis and an engine deck
  H.add(box(1.85, 0.95, 5.5), M4(0, 0.92, -0.05), base, o);
  H.add(profileX([[3.05, 0.78], [2.25, 1.62], [-2.45, 1.66], [-3.02, 1.12], [-3.02, 0.82]], 2.78, 0.03), new THREE.Matrix4(), base, o);
  // the tracks: upper and lower runs, the curved ends, guards over them
  for (const sx of [1, -1]) {
    const x = sx * 1.16;
    H.add(box(0.56, 0.07, 5.3), M4(x, 1.08, 0), steel);
    H.add(box(0.56, 0.07, 4.9), M4(x, 0.04, 0), steel);
    H.add(new THREE.CylinderGeometry(0.52, 0.52, 0.56, 14, 1, false, 0, Math.PI), M4(x, 0.56, 2.65, 0, Math.PI / 2, Math.PI / 2), steel);
    H.add(new THREE.CylinderGeometry(0.5, 0.5, 0.56, 14, 1, false, Math.PI, Math.PI), M4(x, 0.56, -2.62, 0, Math.PI / 2, Math.PI / 2), steel);
    for (let i = 0; i < 5; i++) { const z = -1.85 + i * 0.92; H.add(cyl(0.37, 0.37, 0.46, 16), M4(x, 0.42, z, 0, 0, Math.PI / 2), rubber); H.add(cyl(0.29, 0.29, 0.5, 12), M4(x, 0.42, z, 0, 0, Math.PI / 2), 0x3a3b36); H.add(cyl(0.08, 0.08, 0.54, 8), M4(x, 0.42, z, 0, 0, Math.PI / 2), steel); }
    H.add(cyl(0.42, 0.42, 0.5, 14), M4(x, 0.72, 2.62, 0, 0, Math.PI / 2), 0x3a3b36);    // the drive sprocket
    for (let t = 0; t < 10; t++) { const a = t / 10 * Math.PI * 2; H.add(box(0.5, 0.07, 0.07), M4(x, 0.72 + Math.sin(a) * 0.44, 2.62 + Math.cos(a) * 0.44, a), steel); }
    H.add(cyl(0.36, 0.36, 0.48, 14), M4(x, 0.66, -2.6, 0, 0, Math.PI / 2), 0x3a3b36);    // the idler
    for (const z of [-1.3, 0.1, 1.5]) H.add(cyl(0.1, 0.1, 0.24, 8), M4(x - sx * 0.12, 1.0, z, 0, 0, Math.PI / 2), steel);   // return rollers
    H.add(box(0.62, 0.035, 5.7), M4(x, 1.2, 0.05), base, o);   // the guard over the track
    // track links: shoes across the upper run
    for (let i = 0; i < 26; i++) H.add(box(0.58, 0.05, 0.08), M4(x, 1.12, -2.55 + i * 0.2), 0x232422);
  }
  // fittings: lamps, tow hooks, the driver's hatch and vision slot, spare track links on the glacis, tools, exhausts
  for (const sx of [1, -1]) { H.add(cyl(0.09, 0.11, 0.14, 10), M4(sx * 0.95, 1.5, 2.55, Math.PI / 2 - 0.5, 0, 0), 0x2d2e2c); H.add(box(0.12, 0.12, 0.2), M4(sx * 0.7, 0.75, 3.05), steel); }
  H.add(box(0.5, 0.05, 0.4), M4(0.55, 1.68, 2.0, -0.6, 0, 0), base, o); H.add(box(0.3, 0.06, 0.03), M4(0.55, 1.6, 2.32, -0.6, 0, 0), 0x0b0b0b);
  for (let i = 0; i < 3; i++) H.add(box(0.5, 0.05, 0.16), M4(-0.55, 1.2 + i * 0.12, 2.68 - i * 0.14, -0.84, 0, 0), 0x2b2b29);
  H.add(cyl(0.035, 0.035, 1.6, 6), M4(-1.0, 1.72, -0.4, Math.PI / 2, 0, 0), 0x5a3b22); H.add(box(0.06, 0.03, 0.7), M4(-1.0, 1.72, 0.6), steel);
  for (const sx of [1, -1]) H.add(cyl(0.08, 0.09, 0.5, 10), M4(sx * 0.6, 1.3, -3.1, Math.PI / 2, 0, 0), 0x3a2f28);
  H.add(box(2.2, 0.05, 1.2), M4(0, 1.7, -1.8), 0x2a2b2a);   // the engine grille
  for (let i = 0; i < 6; i++) H.add(box(2.1, 0.03, 0.04), M4(0, 1.73, -2.3 + i * 0.2), 0x161616);
  for (const sx of [1, -1]) emblem(H, P, M4(sx * 1.4, 1.38, -0.6, 0, 0, 0), 0.26);
  // the turret: a cast shell (top view outline, sloped sides), mantlet, gun, muzzle brake, cupola, hatch, stowage, aerial
  const ring = V(0, 1.66, 0.25);
  T.add(prism([[0.95, 1.0], [1.08, 0.2], [0.98, -0.85], [0.6, -1.2], [-0.6, -1.2], [-0.98, -0.85], [-1.08, 0.2], [-0.95, 1.0]], 0, 0.78, 0.18), new THREE.Matrix4(), base, o);
  T.add(cyl(1.02, 1.02, 0.08, 20), M4(0, 0.02, -0.05), 0x30312d);
  T.add(box(0.95, 0.6, 0.34), M4(0, 0.4, 1.12), base, o);
  T.add(cyl(0.13, 0.15, 0.5, 12), M4(0, 0.42, 1.45, Math.PI / 2, 0, 0), base, o);
  T.add(cyl(0.062, 0.068, 3.05, 12), M4(0, 0.42, 3.05, Math.PI / 2, 0, 0), 0x34362f);
  T.add(cyl(0.1, 0.1, 0.32, 12), M4(0, 0.42, 4.62, Math.PI / 2, 0, 0), 0x2a2b28);
  for (const sx of [1, -1]) T.add(box(0.06, 0.16, 0.2), M4(sx * 0.1, 0.42, 4.62), 0x1d1e1c);
  T.add(cyl(0.025, 0.025, 0.4, 6), M4(0.3, 0.38, 1.35, Math.PI / 2, 0, 0), 0x1b1b1b);   // the coaxial gun
  const cup = V(-0.42, 0.78, -0.35);
  T.add(cyl(0.34, 0.36, 0.3, 16), M4(cup.x, cup.y + 0.15, cup.z), base, o);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; T.add(box(0.1, 0.06, 0.03), M4(cup.x + Math.sin(a) * 0.35, cup.y + 0.2, cup.z + Math.cos(a) * 0.35, 0, a, 0), 0x0b0b0b); }
  T.add(cyl(0.33, 0.33, 0.04, 16), M4(cup.x, cup.y + 0.5, cup.z - 0.33, Math.PI / 2 - 0.25, 0, 0), base, o);   // the hatch, open
  T.add(box(1.5, 0.42, 0.42), M4(0, 0.42, -1.36), base, o);   // the stowage bin
  T.add(cyl(0.012, 0.008, 2.3, 4), M4(0.62, 1.9, -0.9), 0x1b1b1b);
  T.add(box(0.12, 0.12, 0.3), M4(0.62, 0.84, -0.9), steel);
  for (const sx of [1, -1]) { T.add(box(0.03, 0.22, 0.5), M4(sx * 1.02, 0.42, 0.2, 0, sx * 0.05, 0), 0x2f302c); emblem(T, P, M4(sx * 1.0, 0.42, -0.5), 0.2); }
  return { hull: H.geometry(), turret: T.geometry(), ring, muzzle: V(0, 0.42, 4.8), cupola: cup, length: 6.2 };
}

// ------------------------------------------------------------------ the field howitzer (forward is +z; the barrel pivots at its trunnions)
export function gunParts(k) {
  const P = paintOf(k), base = P.base, steel = 0x2b2c2a, rubber = 0x1b1b1a, o = { grime: 0.3, grimeH: 1.2 };
  const C = new Builder(), Bz = new Builder();
  // the split trail, spread on the ground, with spades at the ends
  for (const sx of [1, -1]) {
    const a = sx * 0.42, len = 3.3;
    C.add(box(0.16, 0.2, len), M4(sx * Math.sin(Math.abs(a)) * len / 2 * 0.9, 0.42, -len / 2 * Math.cos(a) + 0.1, -0.13, a, 0), base, o);
    C.add(box(0.5, 0.36, 0.06), M4(sx * Math.sin(Math.abs(a)) * len * 0.92, 0.12, -len * Math.cos(a) * 0.98, -0.5, a, 0), steel);
  }
  C.add(box(1.5, 0.22, 0.34), M4(0, 0.72, 0.05), base, o);   // the axle housing
  for (const sx of [1, -1]) {
    C.add(cyl(0.62, 0.62, 0.22, 20), M4(sx * 0.92, 0.62, 0.05, 0, 0, Math.PI / 2), rubber);
    C.add(cyl(0.5, 0.5, 0.24, 18), M4(sx * 0.92, 0.62, 0.05, 0, 0, Math.PI / 2), 0x3b3c37);
    C.add(cyl(0.12, 0.14, 0.32, 10), M4(sx * 0.92, 0.62, 0.05, 0, 0, Math.PI / 2), steel);
    for (let i = 0; i < 8; i++) C.add(box(0.05, 0.9, 0.05), M4(sx * 0.92, 0.62, 0.05, i / 8 * Math.PI, 0, 0), 0x2e2f2b);
  }
  // the shield: two angled plates with a sighting window, bent forward at the top
  for (const sx of [1, -1]) C.add(box(0.95, 1.05, 0.035), M4(sx * 0.5, 1.15, 0.42, -0.05, -sx * 0.18, 0), base, o);
  C.add(box(1.9, 0.3, 0.035), M4(0, 1.78, 0.48, -0.35, 0, 0), base, o);
  C.add(box(0.22, 0.14, 0.04), M4(-0.4, 1.32, 0.44), 0x0b0b0b);
  C.add(box(0.5, 0.36, 0.5), M4(0, 0.98, 0.05), base, o);   // the cradle mount
  emblem(C, P, M4(0.55, 1.05, 0.46, 0, 0, Math.PI / 2).multiply(M4(0, 0, 0, 0, Math.PI / 2, 0)), 0.14);
  // the barrel group: barrel, recuperator under it, breech ring and block, the sight, the laying handwheels
  Bz.add(cyl(0.075, 0.09, 2.7, 14), M4(0, 0, 1.25, Math.PI / 2, 0, 0), 0x34362f);
  Bz.add(cyl(0.11, 0.11, 0.16, 14), M4(0, 0, 2.58, Math.PI / 2, 0, 0), 0x2a2b28);
  Bz.add(cyl(0.085, 0.085, 1.7, 12), M4(0, -0.2, 0.5, Math.PI / 2, 0, 0), base, o);
  Bz.add(box(0.34, 0.34, 0.5), M4(0, 0, -0.25), steel);
  Bz.add(box(0.22, 0.2, 0.08), M4(0.12, 0.02, -0.52), 0x1f1f1e);
  Bz.add(box(0.06, 0.16, 0.24), M4(-0.24, 0.18, 0.0), 0x1d1d1d);
  Bz.add(cyl(0.12, 0.12, 0.03, 12), M4(-0.3, -0.1, -0.1, 0, 0, Math.PI / 2), steel);
  // the ammunition: a box of rounds behind the right wheel, a few rounds laid out
  C.add(box(0.7, 0.36, 0.5), M4(1.3, 0.18, -1.2, 0, 0.3, 0), 0x4f4632, o);
  for (let i = 0; i < 4; i++) C.add(cyl(0.05, 0.05, 0.55, 8), M4(1.7 + i * 0.12, 0.05, -0.6, Math.PI / 2, 0, 0), i % 2 ? 0x9a7b3a : 0x5a5f58);
  return { carriage: C.geometry(), barrel: Bz.geometry(), trunnion: V(0, 1.05, 0.2), muzzle: V(0, 0, 2.66), elev: 0.18 };
}

// ------------------------------------------------------------------ the aircraft (forward +z; 9 m long, 11 m span)
export function planeParts(k) {
  const P = paintOf(k), base = new THREE.Color(P.base).lerp(new THREE.Color(0x8a9096), 0.25), under = new THREE.Color(0x8d969c), A = new Builder(), R = new Builder();
  // the fuselage: rings along its length, round at the cowling, narrowing to the tail
  const prof = [[-4.6, 0.12], [-4.0, 0.25], [-3.0, 0.42], [-2.0, 0.55], [-0.8, 0.64], [0.4, 0.68], [1.6, 0.7], [2.6, 0.72], [3.3, 0.7], [3.6, 0.6]];
  const ringN = 14, pos = [], idx = [];
  prof.forEach(([z, r], i) => { for (let s = 0; s <= ringN; s++) { const a = s / ringN * Math.PI * 2; pos.push(Math.sin(a) * r, Math.cos(a) * r * 1.08 + (z < -1 ? (-1 - z) * 0.05 : 0), z); } });
  for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < ringN; s++) { const a = i * (ringN + 1) + s, b = a + 1, c = a + ringN + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setIndex(idx); fg.computeVertexNormals();
  A.add(fg, new THREE.Matrix4(), base, { camo: (a, c) => (a.y < -0.2 ? under : c) });
  A.add(cyl(0.74, 0.72, 0.5, 18), M4(0, 0, 3.45, Math.PI / 2, 0, 0), 0x2a2b2c);   // the radial cowling
  A.add(new THREE.ConeGeometry(0.2, 0.45, 12), M4(0, 0, 3.95, Math.PI / 2, 0, 0), 0x3a3a3a);   // the spinner
  // the canopy
  A.add(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M4(0, 0.55, 0.6, 0, 0, 0, 0.75, 0.75, 1.9), 0x2b3a44, { emit: 0 });
  // the wings: tapered, a little dihedral, rounded tips; the tailplane and fin
  for (const sx of [1, -1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, 1.25); sh.lineTo(5.3, 0.75); sh.quadraticCurveTo(5.65, 0.2, 5.3, -0.25); sh.lineTo(0, -1.05); sh.lineTo(0, 1.25);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 }); g.rotateX(Math.PI / 2);
    A.add(g, M4(sx * 0.45, -0.38, 0.9, 0, 0, sx * 0.07).multiply(new THREE.Matrix4().makeScale(sx, 1, 1)), base, { camo: (a, c) => (a.y < -0.42 ? under : c) });
    emblem(A, P, M4(sx * 3.9, -0.27, 0.6, 0, 0, Math.PI / 2).multiply(M4(0, 0, 0, 0, 0, 0)), 0.4);
    const tp = new THREE.Shape(); tp.moveTo(0, 0.6); tp.lineTo(2.0, 0.35); tp.lineTo(2.1, -0.2); tp.lineTo(0, -0.45); tp.lineTo(0, 0.6);
    const tg = new THREE.ExtrudeGeometry(tp, { depth: 0.07, bevelEnabled: false }); tg.rotateX(Math.PI / 2);
    A.add(tg, M4(sx * 0.15, 0.12, -3.9).multiply(new THREE.Matrix4().makeScale(sx, 1, 1)), base);
  }
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(0.3, 1.5); fin.lineTo(-0.5, 1.6); fin.lineTo(-1.5, 0.25); fin.lineTo(0, 0);
  A.add(new THREE.ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: false }), M4(0.035, 0.25, -3.6, 0, Math.PI / 2, 0), base);
  emblem(A, P, M4(0.06, 0.95, -4.1), 0.25);
  // the bomb under the belly, the exhausts
  A.add(cyl(0.17, 0.17, 1.3, 10), M4(0, -0.85, 0.9, Math.PI / 2, 0, 0), 0x3b3d38); A.add(new THREE.ConeGeometry(0.17, 0.35, 10), M4(0, -0.85, 1.72, Math.PI / 2, 0, 0), 0x3b3d38);
  for (const sx of [1, -1]) A.add(cyl(0.05, 0.05, 0.4, 6), M4(sx * 0.62, -0.1, 2.9, Math.PI / 2, 0, 0), 0x1f1a16);
  // the propeller: three blades and a faint disc for when it spins
  for (let i = 0; i < 3; i++) R.add(box(0.18, 1.5, 0.04), M4(0, 0, 0, 0, 0, i / 3 * Math.PI * 2).multiply(M4(0, 0.75, 0)), 0x1c1c1c);
  return { body: A.geometry(), prop: R.geometry(), propAt: V(0, 0, 4.0), length: 9, span: 11 };
}

// ------------------------------------------------------------------ lorries, rail wagons
export function militaryKitGeometry(id, len = 0) {
  const model = getMilitaryModel(id);
  if (!model) return null;
  const src = model.parts.body.meshes[0].geometry;
  const g = src.clone();
  g.userData = { militaryModel: id };
  const b = model.meta.bbox.size, C = g.attributes.color;
  if (id === 'sandbags_wall') {
    g.scale(len / b[0], 0.9, 1);
  }
  if (!g.index) return g;
  const out = g.toNonIndexed(); g.dispose();
  out.userData = { militaryModel: id };
  const n = out.attributes.position.count;
  const col = out.attributes.color;
  for (let i = 0; i < n; i++) {
    if (id === 'sandbags_wall') {
      col.setXYZ(i, Math.min(1, col.getX(i) * 1.25), Math.min(1, col.getY(i) * 1.25), Math.min(1, col.getZ(i) * 1.25));
    }
  }
  out.setAttribute('aEmit', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  out.computeBoundingSphere();
  return out;
}

export function replaceMilitaryKitWhenLoaded(mesh, fallbackGeo = mesh?.geometry) {
  const tag = fallbackGeo?.userData?.militaryFallback;
  if (!mesh || !tag) return mesh;
  loadMilitaryModel(tag.id).then((model) => {
    if (!model || !mesh.geometry?.userData?.militaryFallback) return;
    const g = militaryKitGeometry(tag.id, tag.len);
    if (!g) return;
    const old = mesh.geometry;
    if (old.attributes.aTint) g.setAttribute('aTint', old.attributes.aTint);
    mesh.geometry = g;
    old.dispose();
  });
  return mesh;
}

export function truckParts(k) {
  {
    const modeled = militaryKitGeometry('truck_lod');
    if (modeled) return { geo: modeled };
  }
  const P = paintOf(k), base = P.base, B = new Builder(), o = { grime: 0.4, grimeH: 1.4 };
  B.add(box(2.1, 0.25, 5.6), M4(0, 0.75, 0), 0x202020);
  B.add(profileX([[2.8, 0.85], [2.8, 1.55], [2.0, 1.75], [1.3, 1.75], [1.25, 2.5], [0.2, 2.5], [0.2, 0.85]], 2.05, 0.04), new THREE.Matrix4(), base, o);
  B.add(box(1.9, 0.5, 0.06), M4(0, 1.3, 2.83), 0x151515);
  B.add(box(1.7, 0.42, 0.04), M4(0, 2.1, 1.27, -0.12, 0, 0), 0x2b3a44);
  B.add(box(2.2, 0.08, 3.4), M4(0, 1.0, -1.55), 0x3a2f24);
  for (const sx of [1, -1]) B.add(box(0.05, 0.55, 3.4), M4(sx * 1.08, 1.3, -1.55), 0x4a3f30);
  // the canvas tilt over the load: hoops and cloth
  const tilt = new THREE.CylinderGeometry(1.12, 1.12, 3.3, 16, 1, true, -Math.PI / 2, Math.PI); tilt.rotateX(Math.PI / 2); tilt.rotateZ(0);
  B.add(tilt, M4(0, 1.55, -1.55, 0, 0, 0, 1, 0.95, 1), new THREE.Color(base).lerp(new THREE.Color(0x8a7f60), 0.35));
  for (const z of [2.0, -0.4, -2.4]) for (const sx of [1, -1]) { B.add(cyl(0.5, 0.5, 0.32, 16), M4(sx * 0.95, 0.5, z, 0, 0, Math.PI / 2), 0x1b1b1a); B.add(cyl(0.3, 0.3, 0.34, 12), M4(sx * 0.95, 0.5, z, 0, 0, Math.PI / 2), 0x3a3b36); }
  for (const sx of [1, -1]) B.add(cyl(0.1, 0.12, 0.08, 10), M4(sx * 0.78, 1.2, 2.84, Math.PI / 2, 0, 0), 0xd8d0b0, { emit: 0 });
  const geo = B.geometry(); geo.userData.militaryFallback = { id: 'truck_lod' }; return { geo };
}
export function wagonParts(kind = 'box') {
  const B = new Builder(), body = kind === 'tank' ? 0x2b2b2b : kind === 'flat' ? 0x3a2f24 : 0x5a3326;
  B.add(box(2.4, 0.3, 9.6), M4(0, 1.05, 0), 0x1c1c1c);
  for (const z of [-3.4, 3.4]) for (const dz of [-0.8, 0.8]) for (const sx of [1, -1]) B.add(cyl(0.46, 0.46, 0.12, 14), M4(sx * 0.72, 0.46, z + dz, 0, 0, Math.PI / 2), 0x222222);
  for (const z of [-3.4, 3.4]) B.add(box(1.9, 0.35, 2.2), M4(0, 0.6, z), 0x1a1a1a);
  if (kind === 'box') { B.add(box(2.7, 2.6, 9.4), M4(0, 2.5, 0), body, { grime: 0.25, grimeH: 4 }); const roof = new THREE.CylinderGeometry(1.6, 1.6, 9.5, 16, 1, false, -0.9, 1.8); roof.rotateX(Math.PI / 2); B.add(roof, M4(0, 2.55, 0, 0, 0, 0), 0x3a3a38); for (const sx of [1, -1]) B.add(box(0.04, 2.2, 1.8), M4(sx * 1.36, 2.4, 0), new THREE.Color(body).multiplyScalar(0.8)); }
  else if (kind === 'tank') { const t = cyl(1.3, 1.3, 8.8, 18); t.rotateX(Math.PI / 2); B.add(t, M4(0, 2.55, 0), body); B.add(cyl(0.4, 0.4, 0.5, 12), M4(0, 3.9, 0), body); }
  else { for (let i = 0; i < 4; i++) B.add(box(2.2, 0.9, 1.8), M4(0, 1.65, -3.3 + i * 2.2), 0x6a5a3a); }
  return { geo: B.geometry(), length: 10.4 };
}

// ------------------------------------------------------------------ buildings (each a little different, from its seed)
export function houseGeo(seed, o = {}) {
  const r = (() => { let a = hash('house' + seed) || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; })();
  const B = new Builder(), w = 6 + r() * 4, d = 7 + r() * 5, h = 3 + (r() < 0.5 ? 0 : 2.8), roofH = 2.6 + r() * 1.4;
  const wall = new THREE.Color([0xd8cfbd, 0xcbbfa6, 0xb9a98c, 0xe2dccd, 0x9a8a72][Math.floor(r() * 5)]), roof = new THREE.Color([0x7a3b2a, 0x5a3328, 0x3b3a3a, 0x6a4a3a][Math.floor(r() * 4)]);
  const brick = r() < 0.35, ruined = !!o.ruined;
  B.add(box(w, h, d), M4(0, h / 2, 0), brick ? new THREE.Color(0x8a4a36) : wall, { grime: 0.2, grimeH: h, uvScale: 1.4 });
  B.add(box(w + 0.1, 0.4, d + 0.1), M4(0, 0.2, 0), 0x6a6258);
  if (!ruined) {
    const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.4, 0); sh.lineTo(0, roofH); sh.lineTo(w / 2 + 0.4, 0); sh.lineTo(-w / 2 - 0.4, 0);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.6) / 2);
    B.add(rg, M4(0, h, 0), roof, { uvScale: 1.5 });
    B.add(box(0.7, 1.6, 0.7), M4(w * 0.22, h + roofH * 0.7, d * 0.2), new THREE.Color(0x7a4a36));
  } else {
    // a shelled house: the roof gone, the gables broken, rubble at its foot
    for (let i = 0; i < 9; i++) B.add(box(0.6 + r(), 0.4 + r() * 0.5, 0.5 + r()), M4((r() - 0.5) * w * 1.2, 0.2, (r() - 0.5) * d * 1.3, r(), r(), r()), new THREE.Color(0x6e665a));
    B.add(box(w * 0.4, 1.4, 0.3), M4(-w * 0.2, h + 0.5, d / 2 - 0.15, 0, 0, 0.3), wall);
  }
  // windows and a door on each face
  const win = new THREE.Color(0x1d2228), frame = new THREE.Color(0xe8e2d2);
  for (const [nx, nz, len] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
    const n = Math.max(1, Math.floor(len / 2.6));
    for (let fl = 0; fl < (h > 4 ? 2 : 1); fl++) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5, x = nx ? nx * (w / 2 + 0.02) : t * len, z = nz ? nz * (d / 2 + 0.02) : t * len, y = 1.6 + fl * 2.8;
      const isDoor = fl === 0 && i === Math.floor(n / 2) && nz === 1;
      B.add(box(nx ? 0.06 : (isDoor ? 1.0 : 0.9), isDoor ? 2.1 : 1.2, nz ? 0.06 : (isDoor ? 1.0 : 0.9)), M4(x, isDoor ? 1.05 : y, z), isDoor ? new THREE.Color(0x3a2a1c) : frame);
      if (!isDoor) B.add(box(nx ? 0.08 : 0.72, 1.02, nz ? 0.08 : 0.72), M4(x, y, z), win);
    }
  }
  return { geo: B.geometry(), w, d };
}
export function churchGeo(seed) {
  const B = new Builder(), stone = new THREE.Color(0xa8a090), roof = new THREE.Color(0x3b3a3a);
  B.add(box(9, 7, 20), M4(0, 3.5, 0), stone, { grime: 0.25, grimeH: 7 });
  const sh = new THREE.Shape(); sh.moveTo(-5, 0); sh.lineTo(0, 4.5); sh.lineTo(5, 0); sh.lineTo(-5, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 20.6, bevelEnabled: false }); rg.translate(0, 0, -10.3); B.add(rg, M4(0, 7, 0), roof);
  B.add(box(5, 16, 5), M4(0, 8, 12), stone, { grime: 0.25, grimeH: 16 });
  B.add(new THREE.ConeGeometry(3.4, 9, 4), M4(0, 20.5, 12, 0, Math.PI / 4, 0), roof);
  for (let i = 0; i < 5; i++) for (const sx of [1, -1]) B.add(box(0.08, 2.8, 1.0), M4(sx * 4.52, 3.8, -8 + i * 4), new THREE.Color(0x2a2f36));
  B.add(box(1.6, 2.6, 0.1), M4(0, 1.3, 14.55), new THREE.Color(0x3a2a1c));
  B.add(cyl(0.9, 0.9, 0.1, 16), M4(0, 11, 14.55, Math.PI / 2, 0, 0), new THREE.Color(0xe8e2d2));
  void seed;
  return { geo: B.geometry() };
}
export function shedGeo(seed) {
  const B = new Builder(), w = 12, d = 22, h = 5.5;
  B.add(box(w, h, d), M4(0, h / 2, 0), new THREE.Color(0x8a4a36), { grime: 0.3, grimeH: h });
  const roof = new THREE.CylinderGeometry(w * 0.62, w * 0.62, d + 0.6, 18, 1, false, -0.95, 1.9); roof.rotateX(Math.PI / 2);
  B.add(roof, M4(0, h - w * 0.62 * Math.cos(0.95) + 0.2, 0), new THREE.Color(0x5a5c5a));
  for (const sz of [1, -1]) B.add(box(4.5, 4.2, 0.1), M4(0, 2.1, sz * (d / 2 + 0.02)), new THREE.Color(0x3b3a32));
  for (let i = 0; i < 4; i++) for (const sx of [1, -1]) B.add(box(0.08, 1.0, 1.6), M4(sx * (w / 2 + 0.02), 3.8, -7.5 + i * 5), new THREE.Color(0x22272c));
  void seed;
  return { geo: B.geometry() };
}
export function tentGeo(k) {
  const P = paintOf(k), B = new Builder(), cloth = new THREE.Color(P.base).lerp(new THREE.Color(0x9a8f70), 0.5);
  const sh = new THREE.Shape(); sh.moveTo(-2.2, 0); sh.lineTo(0, 2.3); sh.lineTo(2.2, 0); sh.lineTo(-2.2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 4.5, bevelEnabled: false }); g.translate(0, 0, -2.25); B.add(g, new THREE.Matrix4(), cloth);
  B.add(cyl(0.04, 0.04, 2.4, 5), M4(0, 1.2, 2.3), 0x5a3b22);
  return { geo: B.geometry() };
}
export function crateGeo(seed) {
  const B = new Builder();
  let a = hash('crates' + seed) || 1; const r = () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
  for (let i = 0; i < 14; i++) { const x = (i % 5) * 1.25 - 2.5, z = Math.floor(i / 5) * 1.0 - 1, y = i > 9 ? 0.85 : 0; B.add(box(1.2, 0.8, 0.9), M4(x, y + 0.4, z, 0, (r() - 0.5) * 0.1, 0), new THREE.Color(r() < 0.5 ? 0x6a5a3a : 0x4f4632), { grime: 0.2 }); }
  for (let i = 0; i < 6; i++) B.add(cyl(0.3, 0.3, 0.9, 10), M4(4 + (i % 3) * 0.66, 0.45, (Math.floor(i / 3) - 0.5) * 0.66), new THREE.Color(0x3a3d34));
  return { geo: B.geometry() };
}
// a run of sandbags along x, two courses high
export function sandbagGeo(len = 6) {
  {
    const modeled = militaryKitGeometry('sandbags_wall', len);
    if (modeled) return modeled;
  }
  const B = new Builder(), n = Math.max(2, Math.round(len / 0.55));
  for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) { const x = (i + (c ? 0.5 : 0)) * (len / n) - len / 2, g = new THREE.SphereGeometry(0.3, 7, 4); g.scale(0.95, 0.4, 0.62); B.add(g, M4(x, 0.13 + c * 0.24, 0, 0, (noise3(i, c, 1) - 0.5) * 0.3, 0), new THREE.Color(0x8a7a58).multiplyScalar(0.85 + noise3(i, c, 2) * 0.3)); }
  const geo = B.geometry(); geo.userData.militaryFallback = { id: 'sandbags_wall', len }; return geo;
}
// a tree: a trunk, and a crown of overlapping clumps (broadleaf), or tiers (fir)
export function treeParts(kind = 'broad', detail = 1) {
  const T = new Builder(), C = new Builder();
  if (kind === 'fir') {
    T.add(cyl(0.12, 0.22, 3, 6), M4(0, 1.5, 0), 0x4a3526);
    for (let i = 0; i < 4; i++) C.add(new THREE.ConeGeometry(2.2 - i * 0.45, 3.0, 9), M4(0, 3 + i * 1.7, 0), new THREE.Color(0x2c3d22).multiplyScalar(0.9 + i * 0.06));
  } else {
    T.add(cyl(0.16, 0.3, 4.2, 7), M4(0, 2.1, 0), 0x4a3a2a);
    for (const [a, b, c] of [[0.8, 4.6, 0.3], [-0.9, 4.2, 0.5], [0.2, 5.6, -0.8], [0.1, 4.4, 1.0], [-0.4, 6.2, 0.2], [1.0, 5.4, -0.4]]) {
      const g = new THREE.IcosahedronGeometry(1.7 + noise3(a, b, c) * 0.7, detail);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.82 + 0.3 * vnoise(x * 1.3 + a, y * 1.3, z * 1.3 + c); p.setXYZ(i, x * k, y * k * 0.85, z * k); }
      g.computeVertexNormals();
      C.add(g, M4(a, b, c), new THREE.Color(0x3d5a2a).multiplyScalar(0.8 + noise3(c, a, b) * 0.35));
    }
  }
  return { trunk: T.geometry(), crown: C.geometry() };
}

// ------------------------------------------------------------------ materials
// a painted, weathered machine: its own colours, the scanned metal laid over them, lit lamps glowing
export function kitMaterial(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0.3, map: tex || null });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aEmit; varying float vEmit; attribute vec3 aTint; varying vec3 vTint;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvEmit = aEmit;\n#ifdef USE_INSTANCING\nvTint = aTint;\n#else\nvTint = vec3(1.0);\n#endif');
    sh.fragmentShader = 'varying float vEmit; varying vec3 vTint;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 _t = texture2D(map, vMapUv);\ndiffuseColor.rgb *= mix(vec3(1.0), _t.rgb * 2.1, 0.55);\n#endif\ndiffuseColor.rgb *= vTint;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vEmit * 3.0;');
  };
  m.customProgramCacheKey = () => 'battlekit' + (tex ? 1 : 0);
  return m;
}
// the tint each copy is drawn with (a knocked-out tank is drawn burnt)
export function tintAttr(n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); a.setUsage(THREE.DynamicDrawUsage); return a; }
