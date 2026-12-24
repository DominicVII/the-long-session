// The Chapel of the Military College, on the west ground between the barracks and the rifle range. Red brick dressed
// in stone, like the Hall: six bays of lancet windows between stepped buttresses, a steep slate roof between coped
// gables on arch-braced timber trusses, the great window over the altar at the south end, and at the north end a tower
// with the door in its foot, a louvred belfry and a stone spire with a gilt cross. Inside, a stone-lined nave: walnut
// pews either side of a chequered aisle, the lectern and the pulpit at the chancel step, a raised chancel behind the
// communion rail with its choir stalls, the altar under the great window, the organ and the font at the back, the
// colours laid up on the walls and the College's memorials between the windows.
// Sunday chapel seats the cadets in the pews and the chaplain at the lectern (game/academyservice.js).
// (Built with the College, world/college.js.)
import * as THREE from 'three';
import { G as FURN } from './furniture.js';
import { weather } from './materials.js';
import { rng } from '../util.js';

export const CHAPEL = {
  x0: 551, x1: 563, z0: -171, z1: -149, t: 0.7, fy: 0.45, eav: 8.2, ax: 557, bays: 6,
  tower: { x0: 554, x1: 560, z0: -149, z1: -143, t: 0.8, top: 19, apex: 31 },
};
CHAPEL.ridge = CHAPEL.eav + (CHAPEL.x1 - CHAPEL.x0) / 2;   // a pitch of forty-five degrees
// where nothing else is to stand (trees, hay): the chapel, its buttresses and the ground before its door
export const chapelClear = (x, z) => x > 548.4 && x < 565.6 && z > -173.6 && z < -137.6;

// ------------------------------------------------------------------ shapes
export const SQ3 = Math.sqrt(3) / 2;
// an equilateral pointed arch: up the jambs from the sill to the springing, then two arcs, each struck from the
// opposite springing point, meeting at the apex (u across the opening, v up)
export function lancet(p, cu, w, sill, spring) {
  const h = w / 2;
  p.moveTo(cu - h, sill); p.lineTo(cu + h, sill); p.lineTo(cu + h, spring);
  p.absarc(cu - h, spring, w, 0, Math.PI / 3, false);
  p.absarc(cu + h, spring, w, Math.PI * 2 / 3, Math.PI, false);
  p.lineTo(cu - h, sill);
  return p;
}
export const apexOf = (w, spring) => spring + w * SQ3;
// a band of stone round a pointed opening of span w, from i0 to i1 outside its edge (its arcs struck from the
// opening's own centres), open at the sill
export function band(p, cu, w, i0, i1, sill, spring) {
  const a = w / 2, R0 = w + i0, R1 = w + i1, t0 = Math.acos(a / R0), t1 = Math.acos(a / R1);
  p.moveTo(cu - a - i1, sill); p.lineTo(cu - a - i1, spring);
  p.absarc(cu + a, spring, R1, Math.PI, Math.PI - t1, true);
  p.absarc(cu - a, spring, R1, t1, 0, true);
  p.lineTo(cu + a + i1, sill); p.lineTo(cu + a + i0, sill); p.lineTo(cu + a + i0, spring);
  p.absarc(cu - a, spring, R0, 0, t0, false);
  p.absarc(cu + a, spring, R0, Math.PI - t0, Math.PI, false);
  p.lineTo(cu - a - i0, sill); p.lineTo(cu - a - i1, sill);
  return p;
}
export const bandApex = (w, i, spring) => spring + (w + i) * Math.sin(Math.acos(w / 2 / (w + i)));
export const shape = (pts) => new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));

// texture coordinates in metres from where each face lies in the world, as the kit's boxes have them (so brick and
// stone run on from a box to a wall without a seam, and courses stay level in a window's reveals); with `slope`, a
// sloping face is measured along its slope, so the slates lie in courses along the ridge
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
export function uvWorld(g, s, slope = false) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position, n = P.count, U = new Float32Array(n * 2);
  const per = s * 256, ox = Math.round(P.getX(0) / per) * per, oz = Math.round(P.getZ(0) / per) * per;
  for (let i = 0; i + 2 < n; i += 3) {
    _a.fromBufferAttribute(P, i); _b.fromBufferAttribute(P, i + 1); _c.fromBufferAttribute(P, i + 2);
    _n.subVectors(_b, _a).cross(_c.sub(_a));
    const l = _n.length() || 1, nx = _n.x / l, ny = _n.y / l, nz = _n.z / l, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let k = 0; k < 3; k++) {
      const x = P.getX(i + k) - ox, y = P.getY(i + k), z = P.getZ(i + k) - oz;
      let u, v;
      if (slope && ay > 0.2 && ay < 0.97) { u = ax > az ? (nx > 0 ? -z : z) : (nz > 0 ? x : -x); v = y / Math.sqrt(1 - ay * ay) * Math.sign(ny); }
      else if (ay >= ax && ay >= az) { u = x; v = ny > 0 ? -z : z; }
      else if (ax >= az) { u = nx > 0 ? -z : z; v = y; }
      else { u = nz > 0 ? x : -x; v = y; }
      U[(i + k) * 2] = u / s; U[(i + k) * 2 + 1] = v / s;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return g;
}
export const tile = (B, mk) => B.m[mk]?.userData?.uv || 1;
// a shape in a vertical plane, extruded through depth d. axis 'x': the shape's u is x, and it runs from z = at to
// at + d. axis 'z': its u is -z, and it runs from x = at to at + d.
export function extrude(B, mk, axis, at, d, sh, { cast = true, slope = false } = {}) {
  let g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 10 });
  if (axis === 'z') g.rotateY(Math.PI / 2);
  g.translate(axis === 'z' ? at : 0, 0, axis === 'x' ? at : 0);
  g = uvWorld(g, tile(B, mk), slope);
  B.addGeo(g, mk, cast);
  return g;
}
// a wall drawn as its elevation (an outline, and the openings cut through it)
export function wall(B, mk, axis, at, d, outline, holes = [], opts) {
  const sh = shape(outline);
  for (const h of holes) { const p = new THREE.Path(); h(p); sh.holes.push(p); }
  return extrude(B, mk, axis, at, d, sh, opts);
}
// a box turned about z (then y), centred at (x, y, z)
export function rbox(B, mk, sx, sy, sz, rz, ry, x, y, z, cast = true) {
  let g = new THREE.BoxGeometry(sx, sy, sz);
  if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
  g.translate(x, y, z); g = uvWorld(g, tile(B, mk));
  B.addGeo(g, mk, cast); return g;
}
// a round or many-sided piece, faceted where it has few sides
export function lathe(B, mk, g, cast = false, flat = false) {
  if (flat) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); }
  B.addGeo(g, mk, cast); return g;
}
export function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// a flat panel facing `face` ('+x', '-x', '+z' or '-z'), its centre at (x, y, z)
export function panel(tex, w, h, x, y, z, face, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0 }));
  m.position.set(x, y, z); m.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
  m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.zone = 'out';
  return m;
}
// several geometries in one (positions, normals and texture coordinates), for one draw
export function mergeGeos(list) {
  if (!list.length) return null;
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.computeBoundingSphere();
  return out;
}
// (outdoors: these meshes sit at the origin, their geometry in world coordinates, and the kit would otherwise take
// them for part of the Capitol and hide them everywhere else)
export const still = (m, cast = false) => { m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.zone = 'out'; return m; };
// stone lining the reveals of a pointed opening through a wall, `d` deep from `at`: a sleeve a few centimetres thick
// just inside the opening's edge, open at the sill (see band)
export const reveal = (B, mk, axis, at, d, cu, w, sill, spring) => extrude(B, mk, axis, at, d, band(new THREE.Shape(), cu, w, -0.03, 0.002, sill, spring), { cast: false });

// ------------------------------------------------------------------ stained glass
// Leaded quarries of pale glass inside a border of ruby and cobalt, a medallion in the middle of each light and a
// roundel in its head. Painted in metres on the light's own outline (u across from its left jamb, v up from its sill).
export const LEAD = '#1a1815', RUBY = '#8f1526', COBALT = '#1d3a8f', GOLD = '#d9a536', GREEN = '#2f6b3a', PALE = ['#cdd7bf', '#e1d8ad', '#c9d6d2', '#ddd2b6', '#d3dcc2', '#e6dfc4'];
export function lancetOutline(x, w, Hs, inset) {
  const r = w - inset, th = Math.acos(Math.min(1, (w / 2) / r));
  x.beginPath(); x.moveTo(inset, inset); x.lineTo(w - inset, inset); x.lineTo(w - inset, Hs);
  x.arc(0, Hs, r, 0, th, false); x.arc(w, Hs, r, Math.PI - th, Math.PI, false); x.lineTo(inset, inset); x.closePath();
}
export function emblem(x, k, cx, cy, R) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = k % 2 ? RUBY : COBALT; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.fill();
  x.lineWidth = R * 0.12; x.strokeStyle = GOLD; x.stroke(); x.lineWidth = R * 0.05; x.strokeStyle = LEAD; x.beginPath(); x.arc(0, 0, R * 1.04, 0, Math.PI * 2); x.stroke();
  x.fillStyle = GOLD; x.strokeStyle = LEAD; x.lineWidth = R * 0.04;
  const star = (n, ro, ri) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? ri : ro; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke(); };
  const wreath = () => { x.fillStyle = GREEN; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + s * (0.35 + i * 0.27); x.save(); x.translate(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); x.rotate(a + s * 0.6); x.beginPath(); x.ellipse(0, 0, R * 0.16, R * 0.06, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.restore(); } x.fillStyle = GOLD; };
  if (k === 0) { x.fillRect(-R * 0.1, -R * 0.75, R * 0.2, R * 1.5); x.fillRect(-R * 0.5, R * 0.12, R, R * 0.2); x.strokeRect(-R * 0.1, -R * 0.75, R * 0.2, R * 1.5); }   // the cross
  else if (k === 1) { wreath(); star(5, R * 0.36, R * 0.15); }                                                                 // the wreath and the star
  else if (k === 2) { for (const s of [-1, 1]) { x.save(); x.rotate(s * 0.7); x.fillStyle = '#dfe4ea'; x.fillRect(-R * 0.05, -R * 0.8, R * 0.1, R * 1.3); x.fillStyle = GOLD; x.fillRect(-R * 0.25, -R * 0.55, R * 0.5, R * 0.08); x.fillRect(-R * 0.05, -R * 0.82, R * 0.1, R * 0.3); x.restore(); } }   // crossed swords
  else if (k === 3) { x.beginPath(); x.ellipse(0, -R * 0.2, R * 0.45, R * 0.22, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = '#f4b23c'; x.beginPath(); x.moveTo(R * 0.4, -R * 0.25); x.quadraticCurveTo(R * 0.75, R * 0.25, R * 0.5, R * 0.62); x.quadraticCurveTo(R * 0.38, R * 0.25, R * 0.4, -R * 0.25); x.fill(); }   // the lamp of learning
  else if (k === 4) { x.fillStyle = '#f2efe2'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, -R * 0.4); x.lineTo(s * R * 0.6, -R * 0.3); x.lineTo(s * R * 0.6, R * 0.35); x.lineTo(0, R * 0.25); x.closePath(); x.fill(); x.stroke(); } }   // the open book
  else star(8, R * 0.62, R * 0.28);                                                                                             // the star of the Republic
  x.restore();
}
function paintLancet(x, cw, ch, w, H, Hs, k) {
  const r = rng('chapel:glass:' + k), sx = cw / w, sy = ch / H;
  x.save(); x.fillStyle = LEAD; x.fillRect(0, 0, cw, ch);
  x.translate(0, ch); x.scale(sx, -sy);
  lancetOutline(x, w, Hs, 0.03); x.save(); x.clip();
  // the quarries: diamonds of pale glass, each a little different, leaded together
  const qa = w * 0.16, qb = w * 0.24;
  for (let j = 0, v = -qb; v < H + qb; v += qb, j++) for (let u = (j % 2) * qa - qa; u < w + qa; u += qa * 2) {
    x.fillStyle = PALE[Math.floor(r() * PALE.length)]; x.beginPath(); x.moveTo(u, v - qb); x.lineTo(u + qa, v); x.lineTo(u, v + qb); x.lineTo(u - qa, v); x.closePath(); x.fill();
    x.lineWidth = 0.014; x.strokeStyle = LEAD; x.stroke();
  }
  // the medallion and the roundel in the head
  emblem(x, k, w / 2, H * 0.44, w * 0.3);
  emblem(x, (k + 3) % 6, w / 2, Hs + (H - Hs) * 0.38, w * 0.15);
  x.restore();
  // the border: ruby and cobalt by turns, leaded either side
  lancetOutline(x, w, Hs, 0.1); x.lineWidth = 0.1; x.strokeStyle = RUBY; x.setLineDash([]); x.stroke(); x.strokeStyle = COBALT; x.setLineDash([0.14, 0.14]); x.stroke(); x.setLineDash([]);
  x.lineWidth = 0.016; x.strokeStyle = LEAD; lancetOutline(x, w, Hs, 0.05); x.stroke(); lancetOutline(x, w, Hs, 0.15); x.stroke();
  x.restore();
}
function paintLight(x, w, top, spring, k) {
  const r = rng('chapel:light:' + k), th = Math.PI / 3;
  x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, spring); x.arc(0, spring, w, 0, th, false); x.arc(w, spring, w, Math.PI - th, Math.PI, false); x.closePath();
  x.save(); x.clip();
  x.fillStyle = k === 1 ? '#7d1222' : '#1d3a8f'; x.fillRect(0, 0, w, top);
  for (let i = 0; i < 26; i++) { x.fillStyle = PALE[Math.floor(r() * PALE.length)]; x.globalAlpha = 0.25; x.fillRect(r() * w, r() * top, 0.12, 0.18); }
  x.globalAlpha = 1;
  emblem(x, [1, 0, 2][k], w / 2, spring * 0.55, w * 0.36);
  emblem(x, [5, 3, 4][k], w / 2, spring * 0.18, w * 0.2);
  x.restore();
  x.lineWidth = 0.05; x.strokeStyle = GOLD; x.stroke(); x.restore();
}
// the great window: three lights under a rose, deep blue in the head with gold stars
function paintGreat(x, cw, ch, W, H, Hs, lights, rose) {
  const sx = cw / W, sy = ch / H, r = rng('chapel:great');
  x.save(); x.fillStyle = LEAD; x.fillRect(0, 0, cw, ch); x.translate(0, ch); x.scale(sx, -sy);
  lancetOutline(x, W, Hs, 0.03); x.save(); x.clip();
  x.fillStyle = '#16296b'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { x.fillStyle = GOLD; x.beginPath(); x.arc(r() * W, Hs + r() * (H - Hs), 0.025, 0, Math.PI * 2); x.fill(); }
  lights.forEach((L, i) => { x.save(); x.translate(L.u0, 0); paintLight(x, L.w, L.top, L.spring, i); x.restore(); });
  // the rose: eight petals round a gold heart
  const R = rose.r; x.save(); x.translate(rose.u, rose.v);
  for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * Math.PI / 4); x.fillStyle = i % 2 ? RUBY : COBALT; x.beginPath(); x.ellipse(0, R * 0.55, R * 0.22, R * 0.42, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 0.02; x.strokeStyle = LEAD; x.stroke(); x.restore(); }
  x.fillStyle = GOLD; x.beginPath(); x.arc(0, 0, R * 0.24, 0, Math.PI * 2); x.fill(); x.stroke();
  x.lineWidth = 0.03; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
  x.restore(); x.restore();
  lancetOutline(x, W, Hs, 0.12); x.lineWidth = 0.13; x.strokeStyle = RUBY; x.stroke(); x.strokeStyle = GOLD; x.setLineDash([0.08, 0.22]); x.stroke(); x.setLineDash([]);
  x.restore();
}
// from inside, daylight through the glass (dim after dark); from outside, dark glass with a sheen, lit from within at night
export function glassMats(tex) {
  const inner = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.55, 1.48, 1.36) });
  inner.onBeforeCompile = (sh) => { sh.uniforms.uNight = weather.uNight; sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= mix(1.0, 0.14, uNight);'); };
  const outer = new THREE.MeshStandardMaterial({ map: tex, color: 0x5c5c5c, roughness: 0.14, metalness: 0.35, emissive: 0xffe2b0, emissiveMap: tex, emissiveIntensity: 0.75 });
  outer.onBeforeCompile = (sh) => { sh.uniforms.uNight = weather.uNight; sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= uNight;'); };
  return { inner, outer };
}
// a light's glass as a flat lancet, its texture coordinates set to the cell of the atlas it is painted in
export function glassGeo(cu, w, sill, spring, cell) {
  const g = new THREE.ShapeGeometry(lancet(new THREE.Shape(), cu, w, sill, spring), 10), P = g.attributes.position, uv = g.attributes.uv, H = apexOf(w, spring) - sill;
  for (let i = 0; i < P.count; i++) uv.setXY(i, cell.u0 + ((P.getX(i) - (cu - w / 2)) / w) * cell.du, cell.v0 + ((P.getY(i) - sill) / H) * cell.dv);
  return g;
}
// set in a wall, looking `face` (+1 or -1 along the wall's normal axis). axis 'z' (a wall along z): facing +x its
// u runs to -z, so pass cu = -z; facing -x, cu = z. axis 'x': facing +z, cu = x; facing -z, cu = -x.
export function placeGlass(g, axis, at, face) {
  if (axis === 'z') g.rotateY(face > 0 ? Math.PI / 2 : -Math.PI / 2);
  else if (face < 0) g.rotateY(Math.PI);
  g.translate(axis === 'z' ? at : 0, 0, axis === 'x' ? at : 0);
  return g;
}

// ------------------------------------------------------------------ the colours, the tablets
export function colourTex(kind) {
  return canvasTex(512, 448, (x, w, h) => {
    const r = rng('chapel:colour:' + kind);
    x.fillStyle = kind === 'college' ? '#7a1a24' : '#1d2a4a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = kind === 'college' ? '#1d2a4a' : '#c9a14a'; x.lineWidth = 34; x.strokeRect(17, 17, w - 34, h - 34);
    x.fillStyle = '#c9a14a'; for (let i = 0; i < 24; i++) x.fillRect(8 + i * 21, h - 14, 10, 14);
    // the device: a laurel wreath round a gold star
    x.save(); x.translate(w / 2, h * 0.47); const R = 120;
    x.fillStyle = '#3f6b37'; for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + s * (0.3 + i * 0.25); x.save(); x.translate(Math.cos(a) * R, Math.sin(a) * R); x.rotate(a + s * 0.7); x.beginPath(); x.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
    x.fillStyle = '#d9b154'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, rr = i % 2 ? 30 : 74; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill();
    x.restore();
    // a scroll for the honours
    x.fillStyle = '#e8dcbc'; x.fillRect(w * 0.22, h * 0.8, w * 0.56, 34); x.fillStyle = '#5a4630'; x.fillRect(w * 0.22, h * 0.8 + 15, w * 0.56, 3);
    // faded with age, and worn ragged along the fly and the foot
    x.fillStyle = 'rgba(120,104,84,0.28)'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(0, h); for (let u = 0; u <= w; u += 16) x.lineTo(u, h - 6 - r() * 34 * (0.3 + u / w)); x.lineTo(w, h); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(w, 0); for (let v = 0; v <= h; v += 16) x.lineTo(w - 4 - r() * 26 * (v / h), v); x.lineTo(w, h); x.closePath(); x.fill();
    for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(w * (0.25 + r() * 0.65), h * (0.2 + r() * 0.7), 4 + r() * 9, 3 + r() * 6, r() * 3, 0, Math.PI * 2); x.fill(); }
    x.globalCompositeOperation = 'source-over';
  });
}
export function tabletTex(lines, kind = 'marble', w = 512, h = 384) {
  return canvasTex(w, h, (x) => {
    const brass = kind === 'brass', wood = kind === 'wood', stone = kind === 'stone';
    x.fillStyle = brass ? '#a9873f' : wood ? '#2e1d12' : stone ? '#cbbfa4' : '#e6e0d2'; x.fillRect(0, 0, w, h);
    if (!brass && !wood) { const r = rng('tablet:' + lines[0]); x.strokeStyle = 'rgba(140,130,115,0.35)'; x.lineWidth = 1.2; for (let i = 0; i < 14; i++) { x.beginPath(); let px = r() * w, py = r() * h; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 80; py += (r() - 0.3) * 40; x.lineTo(px, py); } x.stroke(); } }
    x.strokeStyle = brass ? '#6e5420' : wood ? '#c9a14a' : '#9c917c'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24); x.lineWidth = 2; x.strokeRect(28, 28, w - 56, h - 56);
    x.fillStyle = brass ? '#2a1d0c' : wood ? '#e2c574' : '#2a241c'; x.textAlign = 'center'; x.textBaseline = 'middle';
    // each line as large as the tablet allows, capitals larger than the italic, and a long line set smaller to fit
    // within the frame (not squeezed)
    const n = lines.length, big = (l) => l === l.toUpperCase(), room = w - 96;
    const font = (l, s) => `${big(l) ? '' : 'italic '}${Math.round(s)}px Georgia, serif`;
    const sizes = lines.map((l) => { let s = (big(l) ? 1 : 0.8) * Math.min(56, (h - 80) / n * 0.8); x.font = font(l, s); const tw = x.measureText(l).width; if (tw > room) s *= room / tw; return s; });
    const tot = sizes.reduce((a, b) => a + b * 1.25, 0); let y = h / 2 - tot / 2;
    lines.forEach((l, i) => { const s = sizes[i]; x.font = font(l, s); y += s * 0.625; x.fillText(l, w / 2, y, room); y += s * 0.625; });
  });
}

// ------------------------------------------------------------------ the building
export function buildCollegeChapel(B, out, { lamp } = {}) {
  const C = CHAPEL, X0 = C.x0, X1 = C.x1, Z0 = C.z0, Z1 = C.z1, T = C.t, FY = C.fy, EAV = C.eav, AX = C.ax, RID = C.ridge, P = B.phys;
  const IN = 0.06, BAY = (Z1 - Z0) / C.bays, nc = { collide: false }, ncn = { collide: false, cast: false };
  const WIN = { w: 1.1, sill: FY + 2.6, spring: FY + 5.35 };
  const GREAT = { w: 3.4, sill: FY + 3.45, spring: FY + 6.4 };
  const ARCH = { w: 2.6, spring: FY + 3.0 };                                   // from the nave into the tower
  const TW = C.tower, TT = TW.t, TX = (TW.x0 + TW.x1) / 2, TZ = (TW.z0 + TW.z1) / 2;
  const DOOR = { w: 1.8, spring: FY + 2.6 };
  const BELL = { w: 1.4, sill: 14.8, spring: 16.9 }, RING = { w: 0.9, sill: 9.4, spring: 11.2 }, SLIT = { w: 0.5, sill: 2.0, spring: 3.2 };
  const winZ = (k) => Z0 + (k + 0.5) * BAY, bayZ = (k) => Z0 + k * BAY;
  // the roof: the underside of the slates runs along the gables' line; their top 0.17 above it; within, the
  // boarding 5 cm below it
  const yB = (x) => EAV + Math.min(x - X0, X1 - x), yT = (x) => yB(x) + 0.17, yL = (x) => yB(x) - 0.05;
  const gable = [[X0, 0], [X1, 0], [X1, EAV], [AX, RID], [X0, EAV]];
  const lining = (a, b) => [[a, 0], [b, 0], [b, yB(b)], [AX, RID], [a, yB(a)]];

  // ---------------- the nave walls: brick outside, a skin of stone within, the wall heads cut to the roof's slope
  const winHoles = []; for (let k = 0; k < C.bays; k++) winHoles.push((p) => lancet(p, -winZ(k), WIN.w, WIN.sill, WIN.spring));
  for (const s of [-1, 1]) {
    const xo = s < 0 ? X0 : X1 - T + IN, xl = s < 0 ? X0 + T - IN : X1 - T;
    wall(B, 'brick', 'z', xo, T - IN, [[-(Z1 - T + IN), 0], [-(Z0 + T - IN), 0], [-(Z0 + T - IN), EAV], [-(Z1 - T + IN), EAV]], winHoles);
    wall(B, 'ashlarIn', 'z', xl, IN, [[-(Z1 - T), 0], [-(Z0 + T), 0], [-(Z0 + T), EAV], [-(Z1 - T), EAV]], winHoles, { cast: false });
    wall(B, 'ashlarIn', 'x', Z0 + T - IN, Z1 - Z0 - 2 * (T - IN), s < 0 ? [[X0, EAV], [X0 + T, EAV], [X0 + T, EAV + T]] : [[X1 - T, EAV], [X1, EAV], [X1 - T, EAV + T]], [], { cast: false });
  }
  P.addBox(X0, 0, Z0, X0 + T, EAV, Z1, 'wall'); P.addBox(X1 - T, 0, Z0, X1, EAV, Z1, 'wall');
  // the south gable, with the great window over the altar
  const greatHole = (p) => lancet(p, AX, GREAT.w, GREAT.sill, GREAT.spring);
  wall(B, 'brick', 'x', Z0, T - IN, gable, [greatHole]);
  wall(B, 'ashlarIn', 'x', Z0 + T - IN, IN, lining(X0 + T - IN, X1 - T + IN), [greatHole], { cast: false });
  P.addBox(X0, 0, Z0, X1, EAV, Z0 + T, 'wall');
  // the north gable, open to the tower under a pointed arch
  const archHole = (p) => lancet(p, AX, ARCH.w, FY, ARCH.spring);
  wall(B, 'brick', 'x', Z1 - T + IN, T - IN, gable, [archHole]);
  wall(B, 'ashlarIn', 'x', Z1 - T, IN, lining(X0 + T - IN, X1 - T + IN), [archHole], { cast: false });
  P.addBox(X0, 0, Z1 - T, AX - ARCH.w / 2, EAV, Z1, 'wall'); P.addBox(AX + ARCH.w / 2, 0, Z1 - T, X1, EAV, Z1, 'wall');
  P.addBox(AX - ARCH.w / 2, 0, Z1 - T, AX + ARCH.w / 2, FY, Z1, 'floor');
  B.box(AX - ARCH.w / 2, FY - 0.05, Z1 - T, AX + ARCH.w / 2, FY + 0.004, Z1, 'marble', nc);   // the threshold under the arch
  extrude(B, 'ashlarIn', 'x', Z1 - T - 0.05, 0.05, band(new THREE.Shape(), AX, ARCH.w, 0, 0.18, FY, ARCH.spring), { cast: false });
  reveal(B, 'ashlarIn', 'x', Z1 - T, T, AX, ARCH.w, FY, ARCH.spring);

  // ---------------- outside: the plinth, the strings, the buttresses, the stone round the windows
  B.box(X0 - 0.09, -0.3, Z0 - 0.09, X0 + 0.02, 0.75, Z1 + 0.09, 'ashlar', nc); B.box(X1 - 0.02, -0.3, Z0 - 0.09, X1 + 0.09, 0.75, Z1 + 0.09, 'ashlar', nc);
  B.box(X0 + 0.02, -0.3, Z0 - 0.09, X1 - 0.02, 0.75, Z0 + 0.02, 'ashlar', nc);
  B.box(X0 + 0.02, -0.3, Z1 - 0.02, TW.x0 - 0.09, 0.75, Z1 + 0.09, 'ashlar', nc); B.box(TW.x1 + 0.09, -0.3, Z1 - 0.02, X1 - 0.02, 0.75, Z1 + 0.09, 'ashlar', nc);
  // the sill string along the long walls and the south front, and the eaves course under the slates
  B.box(X0 - 0.07, WIN.sill - 0.14, Z0, X0 + 0.01, WIN.sill, Z1, 'ashlar', nc); B.box(X1 - 0.01, WIN.sill - 0.14, Z0, X1 + 0.07, WIN.sill, Z1, 'ashlar', nc);
  B.box(X0, WIN.sill - 0.14, Z0 - 0.07, X1, WIN.sill, Z0 + 0.01, 'ashlar', nc);
  B.box(X0 - 0.12, EAV - 0.3, Z0 - 0.1, X0 + 0.01, EAV, Z1 + 0.1, 'ashlar', nc); B.box(X1 - 0.01, EAV - 0.3, Z0 - 0.1, X1 + 0.12, EAV, Z1 + 0.1, 'ashlar', nc);
  // stepped buttresses between the bays and two at each corner: brick on a stone plinth, the stages capped with
  // wedges of stone that throw the rain off. axis 'x': out of a long wall (x = a) toward sgn, centred at z = b;
  // axis 'z': out of a gable (z = a), centred at x = b.
  const buttress = (axis, a, b, sgn, w = 0.86) => {
    const d0 = 0.78, d1 = 0.72, d2 = 0.48, y1 = 4.7, y2 = EAV - 0.55, W = w + 0.08;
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
  };
  for (let k = 1; k < C.bays; k++) { buttress('x', X0, bayZ(k), -1); buttress('x', X1, bayZ(k), 1); }
  for (const [x, sx] of [[X0, -1], [X1, 1]]) { buttress('x', x, Z0 + 0.43, sx); buttress('z', Z0, x - sx * 0.43, -1); buttress('x', x, Z1 - 0.43, sx); buttress('z', Z1, x - sx * 0.43, 1); }
  // the windows: a moulded surround, a sill, and the glass
  for (let k = 0; k < C.bays; k++) {
    const zc = winZ(k);
    extrude(B, 'ashlar', 'z', X0 - 0.05, 0.05, band(new THREE.Shape(), -zc, WIN.w, 0, 0.13, WIN.sill, WIN.spring));
    extrude(B, 'ashlar', 'z', X1, 0.05, band(new THREE.Shape(), -zc, WIN.w, 0, 0.13, WIN.sill, WIN.spring));
    for (const [xa, xb] of [[X0 - 0.12, X0 + T / 2], [X1 - T / 2, X1 + 0.12]]) B.box(xa, WIN.sill - 0.12, zc - WIN.w / 2 - 0.16, xb, WIN.sill + 0.02, zc + WIN.w / 2 + 0.16, 'ashlar', nc);
    for (const [xa, xb] of [[X0 + T / 2, X0 + T + 0.05], [X1 - T - 0.05, X1 - T / 2]]) B.box(xa, WIN.sill - 0.06, zc - WIN.w / 2 - 0.1, xb, WIN.sill + 0.015, zc + WIN.w / 2 + 0.1, 'ashlarIn', ncn);
    reveal(B, 'ashlar', 'z', X0, T / 2, -zc, WIN.w, WIN.sill, WIN.spring); reveal(B, 'ashlarIn', 'z', X0 + T / 2, T / 2, -zc, WIN.w, WIN.sill, WIN.spring);
    reveal(B, 'ashlarIn', 'z', X1 - T, T / 2, -zc, WIN.w, WIN.sill, WIN.spring); reveal(B, 'ashlar', 'z', X1 - T / 2, T / 2, -zc, WIN.w, WIN.sill, WIN.spring);
  }
  extrude(B, 'ashlar', 'x', Z0 - 0.06, 0.06, band(new THREE.Shape(), AX, GREAT.w, 0, 0.2, GREAT.sill, GREAT.spring));
  B.box(AX - GREAT.w / 2 - 0.26, GREAT.sill - 0.14, Z0 - 0.16, AX + GREAT.w / 2 + 0.26, GREAT.sill + 0.02, Z0 + 0.3, 'ashlar', nc);
  B.box(AX - GREAT.w / 2 - 0.12, GREAT.sill - 0.06, Z0 + T / 2, AX + GREAT.w / 2 + 0.12, GREAT.sill + 0.015, Z0 + T + 0.05, 'ashlarIn', ncn);
  reveal(B, 'ashlar', 'x', Z0, T / 2, AX, GREAT.w, GREAT.sill, GREAT.spring); reveal(B, 'ashlarIn', 'x', Z0 + T / 2, T / 2, AX, GREAT.w, GREAT.sill, GREAT.spring);
  // the great window's tracery: three lights between two mullions, an arch of stone over each, and a rose above
  const MW = 0.12, lightW = (GREAT.w - 2 * MW) / 3, GH = apexOf(GREAT.w, GREAT.spring) - GREAT.sill;
  const lights = [0, 1, 2].map((i) => ({ u0: i * (lightW + MW), w: lightW, spring: GREAT.spring - GREAT.sill, top: GREAT.spring - GREAT.sill + lightW * SQ3 }));
  const rose = { u: GREAT.w / 2, v: lights[0].top + (GH - lights[0].top) * 0.46 }; rose.r = Math.min(GREAT.w * 0.24, (GH - lights[0].top) * 0.42);
  for (const i of [1, 2]) { const u = AX - GREAT.w / 2 + i * (lightW + MW) - MW; B.box(u, GREAT.sill, Z0 + 0.18, u + MW, GREAT.spring + lightW * SQ3 * 0.5, Z0 + 0.46, 'ashlar', nc); }
  { const g = new THREE.TorusGeometry(rose.r, 0.06, 6, 36); g.translate(AX, GREAT.sill + rose.v, Z0 + 0.32); lathe(B, 'ashlar', g); }
  for (const L of lights) extrude(B, 'ashlar', 'x', Z0 + 0.2, 0.24, band(new THREE.Shape(), AX - GREAT.w / 2 + L.u0 + L.w / 2, L.w, 0, 0.06, GREAT.sill + L.spring - 0.001, GREAT.sill + L.spring), { cast: false });

  // ---------------- the glass
  const LW = 256, LH = 896, WH = apexOf(WIN.w, WIN.spring) - WIN.sill;
  const atlas = canvasTex(LW * 6, LH, (x) => { for (let k = 0; k < 6; k++) { x.save(); x.translate(k * LW, 0); paintLancet(x, LW, LH, WIN.w, WH, WIN.spring - WIN.sill, k); x.restore(); } });
  const great = canvasTex(640, Math.round(640 * GH / GREAT.w), (x, w, h) => paintGreat(x, w, h, GREAT.w, GH, GREAT.spring - GREAT.sill, lights, rose));
  const LM = glassMats(atlas), GM = glassMats(great), gIn = [], gOut = [];
  for (let k = 0; k < C.bays; k++) {
    const cell = { u0: k / 6 + 0.002, du: 1 / 6 - 0.004, v0: 0, dv: 1 }, zc = winZ(k);
    for (const [x, sIn] of [[X0 + T / 2, 1], [X1 - T / 2, -1]]) {
      gIn.push(placeGlass(glassGeo(sIn > 0 ? -zc : zc, WIN.w, WIN.sill, WIN.spring, cell), 'z', x + sIn * 0.012, sIn));
      gOut.push(placeGlass(glassGeo(sIn > 0 ? zc : -zc, WIN.w, WIN.sill, WIN.spring, cell), 'z', x - sIn * 0.012, -sIn));
    }
  }
  const full = { u0: 0, du: 1, v0: 0, dv: 1 };
  const glass = (geos, mat) => { const g = mergeGeos(geos); if (g) B.extra.push(still(new THREE.Mesh(g, mat))); };
  glass(gIn, LM.inner); glass(gOut, LM.outer);
  glass([placeGlass(glassGeo(AX, GREAT.w, GREAT.sill, GREAT.spring, full), 'x', Z0 + T / 2 + 0.012, 1)], GM.inner);
  glass([placeGlass(glassGeo(-AX, GREAT.w, GREAT.sill, GREAT.spring, full), 'x', Z0 + T / 2 - 0.012, -1)], GM.outer);

  // ---------------- the roof: slates in courses along the ridge, boarded within, between the gables' copings
  const RZ0 = Z0 - 0.05, RZ1 = Z1 + 0.05;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? X0 - 0.42 : X1 + 0.42, xi = s < 0 ? X0 + T : X1 - T;
    extrude(B, 'roofSlate', 'x', RZ0, RZ1 - RZ0, shape([[xe, yT(xe)], [AX, yT(AX)], [AX, yB(AX)], [xe, yB(xe)]]), { slope: true });
    extrude(B, 'wood', 'x', Z0 + T, Z1 - Z0 - 2 * T, shape([[xi, yL(xi)], [AX, yL(AX)], [AX, yL(AX) + 0.04], [xi, yL(xi) + 0.04]]), { cast: false, slope: true });
  }
  B.box(AX - 0.12, RID + 0.1, RZ0, AX + 0.12, RID + 0.32, RZ1, 'roofSlate', nc);   // the ridge tiles
  // the copings: a band of stone riding up each gable above the slates, kneelers at its feet, a cross on the south apex
  for (const z of [Z0 - 0.12, Z1 - T - 0.08]) {
    const xa = X0 - 0.16, xb = X1 + 0.16, d = T + 0.2;
    extrude(B, 'ashlar', 'x', z, d, shape([[xa, yT(xa) + 0.3], [AX, yT(AX) + 0.3], [xb, yT(xb) + 0.3], [xb, yT(xb) - 0.25], [AX, yT(AX) - 0.25], [xa, yT(xa) - 0.25]]));
    for (const x of [xa, xb - 0.8]) B.box(x, EAV - 0.45, z, x + 0.8, yT(xa) + 0.3, z + d, 'ashlar', nc);
  }
  { const y = yT(AX) + 0.28, z = Z0 + 0.33; B.box(AX - 0.09, y, z - 0.13, AX + 0.09, y + 1.25, z + 0.13, 'ashlar', nc); B.box(AX - 0.38, y + 0.78, z - 0.13, AX + 0.38, y + 0.96, z + 0.13, 'ashlar', nc); }

  // ---------------- the timber roof seen from the nave: an arch-braced collar truss at each bay, purlins, a ridge piece
  const xL = X0 + T, xR = X1 - T, yFoot = 6.0, yCol = 11.9, xC = AX - (yL(AX) - yCol);
  const truss = () => {
    const off = 0.44, R = xR - 0.22 - AX + off, th = Math.acos(off / R), s = new THREE.Shape();
    s.moveTo(xL, yFoot); s.lineTo(xL, yL(xL)); s.lineTo(xC, yCol); s.lineTo(2 * AX - xC, yCol); s.lineTo(xR, yL(xR)); s.lineTo(xR, yFoot); s.lineTo(xR - 0.22, yFoot);
    s.absarc(AX - off, yFoot, R, 0, th, false); s.absarc(AX + off, yFoot, R, Math.PI - th, Math.PI, false);
    s.lineTo(xL, yFoot);
    return s;
  };
  for (let k = 1; k < C.bays; k++) {
    const z = bayZ(k);
    extrude(B, 'woodDark', 'x', z - 0.1, 0.2, truss(), { cast: false });
    B.box(xC - 0.1, yCol - 0.26, z - 0.12, 2 * AX - xC + 0.1, yCol, z + 0.12, 'woodDark', ncn);   // the collar
    for (const x of [xL, xR - 0.32]) B.box(x, yFoot - 0.42, z - 0.17, x + 0.32, yFoot, z + 0.17, 'ashlarIn', ncn);   // the stone corbels
  }
  for (const s of [-1, 1]) for (const f of [0.36, 0.7]) {
    const x = s < 0 ? xL + (AX - xL) * f : xR - (xR - AX) * f;
    rbox(B, 'woodDark', 0.2, 0.22, Z1 - Z0 - 2 * T, s < 0 ? Math.PI / 4 : -Math.PI / 4, 0, x - s * 0.071, yL(x) - 0.071, (Z0 + Z1) / 2, false);
  }
  B.box(AX - 0.11, yL(AX) - 0.3, Z0 + T, AX + 0.11, yL(AX) + 0.01, Z1 - T, 'woodDark', ncn);

  // ---------------- the tower: brick on a stone plinth, stone strings, the door in its foot, a louvred belfry, a spire
  {
    const t0 = TW.x0, t1 = TW.x1, zn = TW.z1, zs = TW.z0, top = TW.top;
    wall(B, 'brick', 'x', zn - TT, TT, [[t0, -0.3], [t1, -0.3], [t1, top], [t0, top]], [(p) => lancet(p, TX, DOOR.w, 0, DOOR.spring), (p) => lancet(p, TX, RING.w, RING.sill, RING.spring), (p) => lancet(p, TX, BELL.w, BELL.sill, BELL.spring)]);
    for (const x of [t0, t1 - TT]) wall(B, 'brick', 'z', x, TT, [[-(zn - TT), 0], [-zs, 0], [-zs, top], [-(zn - TT), top]], [(p) => lancet(p, -(zn - 1.6), SLIT.w, SLIT.sill, SLIT.spring), (p) => lancet(p, -TZ, RING.w, RING.sill, RING.spring), (p) => lancet(p, -TZ, BELL.w, BELL.sill, BELL.spring)]);
    const ya = (x) => yT(x) - 0.12;   // its south face stands on the nave roof
    wall(B, 'brick', 'x', zs, TT, [[t0 + TT, ya(t0 + TT)], [AX, ya(AX)], [t1 - TT, ya(t1 - TT)], [t1 - TT, top], [t0 + TT, top]], [(p) => lancet(p, TX, BELL.w, BELL.sill, BELL.spring)]);
    P.addBox(t0, 0, zs, t0 + TT, top, zn, 'wall'); P.addBox(t1 - TT, 0, zs, t1, top, zn, 'wall');
    P.addBox(t0, 0, zn - TT, TX - DOOR.w / 2, top, zn, 'wall'); P.addBox(TX + DOOR.w / 2, 0, zn - TT, t1, top, zn, 'wall');
    // the plinth, the strings and the cornice
    B.box(t0 - 0.09, -0.3, zs, t0, 0.75, zn - 0.75, 'ashlar', nc); B.box(t1, -0.3, zs, t1 + 0.09, 0.75, zn - 0.75, 'ashlar', nc);
    for (const [xa, xb] of [[t0 + 0.75, TX - DOOR.w / 2 - 0.22], [TX + DOOR.w / 2 + 0.22, t1 - 0.75]]) B.box(xa, -0.3, zn, xb, 0.75, zn + 0.09, 'ashlar', nc);
    for (const [y, h, o] of [[EAV - 0.15, 0.15, 0.07], [BELL.sill - 0.18, 0.18, 0.08], [top - 0.32, 0.32, 0.16]]) {
      const above = y > 13, zS = above ? zs - o : zs;   // below the roof the strings stop at the nave's gable
      B.box(t0 - o, y, zn, t1 + o, y + h, zn + o, 'ashlar', nc);
      B.box(t0 - o, y, zS, t0, y + h, zn, 'ashlar', nc); B.box(t1, y, zS, t1 + o, y + h, zn, 'ashlar', nc);
      if (above) B.box(t0, y, zs - o, t1, y + h, zs, 'ashlar', nc);
    }
    // clasping buttresses at the two front corners, stepping back as they rise, each stage under a stone cap
    for (const [cx, sx] of [[t0, -1], [t1, 1]]) {
      for (const [y0, y1, o] of [[0.75, 6.6, 0.55], [6.6, 12.4, 0.4], [12.4, 17.6, 0.26]]) {
        B.box(cx + sx * o, y0, zn - 0.7, cx, y1 - 0.12, zn + o, 'brick', nc);
        B.box(cx, y0, zn, cx - sx * 0.7, y1 - 0.12, zn + o, 'brick', nc);
        B.box(cx + sx * (o + 0.03), y1 - 0.12, zn - 0.73, cx - sx * 0.73, y1, zn + o + 0.03, 'ashlar', nc);
      }
      B.box(cx + sx * 0.6, -0.3, zn - 0.75, cx, 0.75, zn + 0.6, 'ashlar', nc); B.box(cx, -0.3, zn, cx - sx * 0.75, 0.75, zn + 0.6, 'ashlar', nc);
      P.addBox(Math.min(cx - sx * 0.75, cx + sx * 0.6), 0, zn - 0.75, Math.max(cx - sx * 0.75, cx + sx * 0.6), 6.6, zn + 0.6, 'wall');
    }
    // the stone round the door, the windows and the belfry openings; the louvres; the glass of the ringing chamber
    extrude(B, 'ashlar', 'x', zn, 0.1, band(new THREE.Shape(), TX, DOOR.w, 0, 0.22, 0, DOOR.spring));
    reveal(B, 'ashlar', 'x', zn - TT, TT, TX, DOOR.w, FY, DOOR.spring);
    extrude(B, 'ashlar', 'x', zn + 0.1, 0.07, band(new THREE.Shape(), TX, DOOR.w, 0.22, 0.34, DOOR.spring - 0.001, DOOR.spring));
    for (const [w, sill, spring] of [[RING.w, RING.sill, RING.spring], [BELL.w, BELL.sill, BELL.spring]]) {
      extrude(B, 'ashlar', 'x', zn, 0.05, band(new THREE.Shape(), TX, w, 0, 0.12, sill, spring));
      extrude(B, 'ashlar', 'z', t0 - 0.05, 0.05, band(new THREE.Shape(), -TZ, w, 0, 0.12, sill, spring)); extrude(B, 'ashlar', 'z', t1, 0.05, band(new THREE.Shape(), -TZ, w, 0, 0.12, sill, spring));
    }
    extrude(B, 'ashlar', 'z', t0 - 0.05, 0.05, band(new THREE.Shape(), -(zn - 1.6), SLIT.w, 0, 0.1, SLIT.sill, SLIT.spring)); extrude(B, 'ashlar', 'z', t1, 0.05, band(new THREE.Shape(), -(zn - 1.6), SLIT.w, 0, 0.1, SLIT.sill, SLIT.spring));
    extrude(B, 'ashlar', 'x', zs - 0.05, 0.05, band(new THREE.Shape(), TX, BELL.w, 0, 0.12, BELL.sill, BELL.spring));
    for (let y = BELL.sill + 0.2; y < apexOf(BELL.w, BELL.spring) - 0.25; y += 0.3) {
      rbox(B, 'woodDark', 0.34, 0.03, BELL.w - 0.04, 0.6, Math.PI / 2, TX, y, zn - TT / 2, false);
      rbox(B, 'woodDark', 0.34, 0.03, BELL.w - 0.04, -0.6, Math.PI / 2, TX, y, zs + TT / 2, false);
      rbox(B, 'woodDark', 0.34, 0.03, BELL.w - 0.04, 0.6, 0, t0 + TT / 2, y, TZ, false); rbox(B, 'woodDark', 0.34, 0.03, BELL.w - 0.04, -0.6, 0, t1 - TT / 2, y, TZ, false);
    }
    const ringTop = apexOf(RING.w, RING.spring), slitTop = apexOf(SLIT.w, SLIT.spring);
    B.box(TX - RING.w / 2, RING.sill, zn - TT / 2 - 0.01, TX + RING.w / 2, ringTop, zn - TT / 2 + 0.01, 'glass', ncn);
    for (const x of [t0 + TT / 2, t1 - TT / 2]) { B.box(x - 0.01, RING.sill, TZ - RING.w / 2, x + 0.01, ringTop, TZ + RING.w / 2, 'glass', ncn); B.box(x - 0.01, SLIT.sill, zn - 1.6 - SLIT.w / 2, x + 0.01, slitTop, zn - 1.6 + SLIT.w / 2, 'glass', ncn); }
    // the corner pinnacles
    for (const x of [t0, t1]) for (const z of [zs, zn]) {
      B.box(x - 0.32, top, z - 0.32, x + 0.32, top + 1.25, z + 0.32, 'ashlar', nc);
      const g = new THREE.ConeGeometry(0.42, 1.5, 4, 1, false, Math.PI / 4); g.translate(x, top + 2.0, z); lathe(B, 'ashlar', uvWorld(g, tile(B, 'ashlar'), true), true, true);
      const f = new THREE.SphereGeometry(0.09, 8, 6); f.translate(x, top + 2.8, z); lathe(B, 'ashlar', f);
    }
    // the spire: an octagon of stone broached from the square of the tower, banded, a gilt ball and cross at its point
    const H = TW.apex - top, Rs = 2.62 / Math.cos(Math.PI / 8), sA = tile(B, 'ashlar');
    { const g = new THREE.ConeGeometry(Rs, H, 8, 6, true, Math.PI / 8); g.translate(TX, top + H / 2, TZ); const f = g.toNonIndexed(); f.computeVertexNormals(); B.addGeo(uvWorld(f, sA, true), 'ashlar', true); }
    { const pos = [], apex = [TX, TW.apex, TZ];
      for (const [cx, cz] of [[t1, zn], [t0, zn], [t0, zs], [t1, zs]]) {
        const a = Math.atan2(cx - TX, cz - TZ), v1 = [TX + Rs * Math.sin(a - Math.PI / 8), top, TZ + Rs * Math.cos(a - Math.PI / 8)], v2 = [TX + Rs * Math.sin(a + Math.PI / 8), top, TZ + Rs * Math.cos(a + Math.PI / 8)];
        const m = [(v1[0] + v2[0]) / 2, top, (v1[2] + v2[2]) / 2], f = 2.6 / H, pk = [m[0] + (apex[0] - m[0]) * f, top + (apex[1] - top) * f, m[2] + (apex[2] - m[2]) * f], c = [cx, top, cz];
        for (const tri of [[c, pk, v1], [c, v2, pk]]) {
          // each face of the broach looks outward, away from the spire's axis
          const e1 = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]], e2 = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], nz = e1[0] * e2[1] - e1[1] * e2[0], gx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3 - TX, gz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3 - TZ;
          for (const q of nx * gx + nz * gz < 0 ? [tri[0], tri[2], tri[1]] : tri) pos.push(...q);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); B.addGeo(uvWorld(g, sA, true), 'ashlar', true); }
    for (let k = 1; k <= 3; k++) { const y = top + k * H / 4, r = Rs * (1 - k / 4) + 0.05; const g = new THREE.CylinderGeometry(r, r + 0.03, 0.14, 8, 1, true, Math.PI / 8); g.translate(TX, y, TZ); lathe(B, 'ashlar', g, false, true); }
    { const ball = new THREE.SphereGeometry(0.2, 12, 8); ball.translate(TX, TW.apex + 0.12, TZ); lathe(B, 'gold', ball);
      B.box(TX - 0.05, TW.apex + 0.3, TZ - 0.05, TX + 0.05, TW.apex + 1.65, TZ + 0.05, 'gold', ncn); B.box(TX - 0.34, TW.apex + 1.12, TZ - 0.05, TX + 0.34, TW.apex + 1.24, TZ + 0.05, 'gold', ncn);
      B.box(TX - 0.65, TW.apex + 0.62, TZ - 0.015, TX + 0.55, TW.apex + 0.67, TZ + 0.015, 'gold', ncn); B.box(TX + 0.4, TW.apex + 0.5, TZ - 0.012, TX + 0.66, TW.apex + 0.8, TZ + 0.012, 'gold', ncn); }
    // within the foot of the tower: the porch, its floor and its timber ceiling; the door's leaves stand open
    B.box(t0 + TT, FY - 0.3, zs, t1 - TT, FY, zn - TT, 'checker', { tag: 'floor' });
    B.box(TX - DOOR.w / 2, -0.3, zn - TT, TX + DOOR.w / 2, FY, zn, 'ashlar', { tag: 'floor' });
    B.box(t0 + TT, 6.0, zs, t1 - TT, 6.22, zn - TT, 'woodDark', ncn); for (let z = zs + 0.6; z < zn - TT; z += 1.2) B.box(t0 + TT, 5.78, z - 0.11, t1 - TT, 6.0, z + 0.11, 'woodDark', ncn);
    for (const [x, sx] of [[TX - DOOR.w / 2, -1], [TX + DOOR.w / 2, 1]]) {
      B.box(x, FY, zn - TT - 0.92, x + sx * 0.08, DOOR.spring, zn - TT, 'woodDark');
      for (const y of [FY + 0.5, DOOR.spring - 0.5]) B.box(x, y, zn - TT - 0.85, x + sx * 0.1, y + 0.07, zn - TT - 0.1, 'iron', ncn);
    }
    B.room('college:chapel:porch', 'The Chapel porch', 'The Military College', t0 + TT, zs, t1 - TT, zn - 0.1, 0, 6.0, { indoor: true, reverb: 0.5, surface: 'marble', pri: 2 });
    B.light(TX, 5.2, TZ, 0xffd6a0, 7, 7, 'college:chapel:porch');
    // the steps up to the door, lanterns either side of it, the name over it, and the gravel walks
    B.stairs('z', zn + 1.6, zn, TX - 1.35, TX + 1.35, 0, FY, 'ashlar', 3);
    for (const sx of [-1, 1]) {
      const x = TX + sx * 1.62, y = 3.25, z = zn + 0.36;
      B.box(x - 0.025, y + 0.62, zn, x + 0.025, y + 0.67, z + 0.03, 'iron', ncn); B.box(x - 0.01, y + 0.56, z - 0.01, x + 0.01, y + 0.63, z + 0.01, 'iron', ncn);
      const cap = new THREE.ConeGeometry(0.15, 0.16, 6); cap.translate(x, y + 0.5, z); lathe(B, 'iron', cap);
      const gl = new THREE.CylinderGeometry(0.11, 0.08, 0.36, 6); gl.translate(x, y + 0.24, z); lathe(B, 'lampGlow', gl);
      const ft = new THREE.CylinderGeometry(0.06, 0.03, 0.08, 6); ft.translate(x, y + 0.02, z); lathe(B, 'iron', ft);
      B.light(x, y + 0.2, z + 0.4, 0xffd8a0, 4, 6, 'college');
    }
    B.extra.push(panel(tabletTex(['THE CHAPEL', 'of the Military College'], 'stone', 768, 192), 2.6, 0.62, TX, bandApex(DOOR.w, 0.34, DOOR.spring) + 0.75, zn + 0.012, '+z', { rough: 0.9 }));
    // the walk from the steps: north, then east past the end of the barracks to the corner of the parade ground
    B.box(TX - 1.0, -0.3, zn + 1.6, TX + 1.0, 0.03, -137.0, 'gravel', { tag: 'walk', cast: false });
    B.box(TX - 1.0, -0.3, -137.0, 577.0, 0.03, -135.0, 'gravel', { tag: 'walk', cast: false });
    B.box(575.0, -0.3, -135.0, 577.0, 0.03, -131.0, 'gravel', { tag: 'walk', cast: false });
    if (lamp) lamp(TX - 2.4, zn + 3.4);   // across the walk from the notice board
    // the notice of services, on two posts beside the walk
    for (const x of [TX + 1.7, TX + 3.1]) B.box(x - 0.05, 0, zn + 2.95, x + 0.05, 1.95, zn + 3.05, 'woodDark', { tag: 'post' });
    B.box(TX + 1.6, 0.95, zn + 2.96, TX + 3.2, 1.92, zn + 3.0, 'woodDark', nc);
    B.extra.push(panel(tabletTex(['DIVINE SERVICE', 'Sundays and holy days', 'Morning Prayer at eight o\u2019clock', 'Parade Service at ten o\u2019clock', 'THE CORPS ATTENDS IN FULL DRESS'], 'wood', 640, 384), 1.5, 0.9, TX + 2.4, 1.43, zn + 3.012, '+z'));
  }

  // ---------------- the floor of the nave and the chancel
  const STEP = -164.5, FOOT = -168.7, SP = { a: X0 + T, b: X1 - T };
  B.box(SP.a, FY - 0.3, Z0 + T, SP.b, FY, Z1 - T, 'checker', { tag: 'floor' });
  B.box(SP.a, FY, Z0 + T, SP.b, FY + 0.15, STEP, 'marble', { tag: 'floor' });
  B.box(AX - 2.3, FY + 0.15, Z0 + T, AX + 2.3, FY + 0.3, FOOT, 'marble', { tag: 'floor' });
  B.box(AX - 0.8, FY + 0.15, STEP - 0.6, AX + 0.8, FY + 0.153, FOOT, 'carpetRed', ncn);
  B.box(AX - 0.75, FY, STEP, AX + 0.75, FY + 0.004, Z1 - T - 0.3, 'carpetRed', ncn);

  // ---------------- the pews: eleven rows either side of the aisle, five places in each
  const banks = [[SP.a + 0.85, AX - 0.8], [AX + 0.8, SP.b - 0.85]], FRONT = -162.4, PITCH = 0.95, ROWS = 11;
  const seats = [], rows = [];
  for (const [xa, xb] of banks) {
    B.box(xa, FY, FRONT - 0.66, xb, FY + 0.04, FRONT + (ROWS - 1) * PITCH + 0.45, 'woodFloor', ncn);   // the pew platform
    const zf = FRONT - 0.62;   // the desk before the front row
    B.box(xa + 0.06, FY, zf - 0.04, xb - 0.06, FY + 0.95, zf + 0.02, 'walnut', nc); B.box(xa + 0.06, FY + 0.84, zf + 0.02, xb - 0.06, FY + 0.865, zf + 0.18, 'walnut', nc); B.box(xa + 0.04, FY + 0.95, zf - 0.06, xb - 0.04, FY + 0.99, zf + 0.04, 'woodDark', nc);
    for (const x of [xa, xb - 0.06]) B.box(x, FY, zf - 0.06, x + 0.06, FY + 1.0, zf + 0.18, 'woodDark', nc);
    P.addBox(xa, FY, zf - 0.06, xb, FY + 1.0, zf + 0.18, 'bench');
    for (let r = 0; r < ROWS; r++) {
      const zc = FRONT + r * PITCH;
      B.box(xa + 0.06, FY + 0.40, zc - 0.21, xb - 0.06, FY + 0.44, zc + 0.21, 'walnut', nc);       // the seat
      B.box(xa + 0.06, FY + 0.30, zc - 0.21, xb - 0.06, FY + 0.40, zc - 0.18, 'walnut', nc);       // its apron
      B.box(xa + 0.06, FY + 0.44, zc + 0.21, xb - 0.06, FY + 0.98, zc + 0.26, 'walnut', nc);       // the back
      B.box(xa + 0.04, FY + 0.98, zc + 0.19, xb - 0.04, FY + 1.02, zc + 0.29, 'woodDark', nc);     // its rail
      B.box(xa + 0.06, FY + 0.84, zc + 0.26, xb - 0.06, FY + 0.865, zc + 0.42, 'walnut', nc);      // the book ledge for the row behind
      B.box(xa + 0.1, FY + 0.04, zc - 0.55, xb - 0.1, FY + 0.12, zc - 0.38, 'velvetRed', ncn);     // the kneeler
      for (const x of [xa, xb - 0.06]) { B.box(x, FY, zc - 0.24, x + 0.06, FY + 0.98, zc + 0.44, 'woodDark', nc); B.box(x - 0.006, FY + 0.98, zc + 0.16, x + 0.066, FY + 1.1, zc + 0.44, 'woodDark', nc); }
      P.addBox(xa, FY, zc - 0.24, xb, FY + 1.0, zc + 0.44, 'bench');
      const row = [];
      for (let i = 0; i < 5; i++) row.push(B.seat(xa + 0.4 + i * (xb - xa - 0.8) / 4, FY + 0.46, zc, Math.PI, 'college:chapel', 'pew', `chapel:${xa < AX ? 'w' : 'e'}${r}:${i}`));
      rows[r] = (rows[r] || []).concat(xa < AX ? row.reverse() : row);
    }
  }
  // filled from the front, and from the aisle outward, a place either side by turns
  for (const row of rows) { const w = row.slice(0, 5), e = row.slice(5); for (let i = 0; i < 5; i++) seats.push(w[i], e[i]); }

  // ---------------- the chancel: the rail, the stalls, the altar under the great window
  const RAIL = -165.1;
  for (const [a, b] of [[SP.a + 0.05, AX - 0.65], [AX + 0.65, SP.b - 0.05]]) { B.balustrade('x', a, b, RAIL, FY + 0.15, 'woodDark', 0.82, true); B.box(a, FY + 0.15, RAIL + 0.16, b, FY + 0.23, RAIL + 0.5, 'velvetRed', ncn); }
  const stalls = [];
  for (const [xw, sx] of [[SP.a, 1], [SP.b, -1]]) {
    const xs = xw + sx * 0.32, xd = xw + sx * 1.15, ya = FY + 0.15;
    B.box(xw, ya, -168.5, xw + sx * 0.08, ya + 2.4, -165.4, 'woodDark', nc);                       // the panelled back
    B.box(xw, ya + 2.4, -168.6, xw + sx * 0.55, ya + 2.55, -165.3, 'woodDark', nc);                // its canopy
    B.box(xs - 0.22, ya + 0.4, -168.4, xs + 0.22, ya + 0.44, -165.5, 'walnut', nc);                // the seats
    B.box(xd - 0.2, ya, -168.4, xd + 0.2, ya + 0.92, -165.5, 'woodDark', nc);                      // the desk
    rbox(B, 'walnut', 0.46, 0.03, 2.9, sx * 0.25, 0, xd, ya + 0.95, -166.95, false);   // its book rest, sloping to the singer
    P.addBox(Math.min(xw, xd + sx * 0.2), ya, -168.5, Math.max(xw, xd + sx * 0.2), ya + 1.0, -165.4, 'bench');
    for (const z of [-167.95, -167.25, -166.55, -165.85]) stalls.push(B.seat(xs, ya + 0.46, z, sx * Math.PI / 2, 'college:chapel', 'stall', `chapel:stall:${sx}:${z}`));
  }
  { const ya = FY + 0.3, z0 = Z0 + T;
    // the reredos: stone panelling under the window, three pointed niches hung with damask in gilt frames
    B.box(AX - 2.3, ya, z0, AX + 2.3, ya + 3.05, z0 + 0.2, 'ashlarIn');
    for (const u of [-1.4, 0, 1.4]) { extrude(B, 'damaskRed', 'x', z0 + 0.2, 0.012, lancet(new THREE.Shape(), AX + u, 0.9, ya + 1.25, ya + 2.25), { cast: false }); extrude(B, 'giltSoft', 'x', z0 + 0.2, 0.03, band(new THREE.Shape(), AX + u, 0.9, 0, 0.07, ya + 1.25, ya + 2.25), { cast: false }); }
    B.box(AX - 2.35, ya + 3.05, z0, AX + 2.35, ya + 3.18, z0 + 0.28, 'ashlarIn', nc);
    // the altar, its fair linen and frontal, the cross and the candles on its gradine
    B.box(AX - 1.3, ya, -170.15, AX + 1.3, ya + 0.98, -169.35, 'marble');
    B.box(AX - 1.36, ya + 0.98, -170.18, AX + 1.36, ya + 1.04, -169.3, 'marbleWall', nc);
    B.box(AX - 1.38, ya + 0.8, -169.32, AX + 1.38, ya + 1.04, -169.29, 'white', ncn);
    B.box(AX - 1.25, ya + 0.02, -169.34, AX + 1.25, ya + 0.8, -169.32, 'velvetRed', ncn); B.box(AX - 0.12, ya + 0.02, -169.345, AX + 0.12, ya + 0.8, -169.315, 'gold', ncn);
    B.box(AX - 0.9, ya + 1.04, -170.18, AX + 0.9, ya + 1.2, -169.95, 'marbleWall', nc);
    B.box(AX - 0.025, ya + 1.2, -170.1, AX + 0.025, ya + 1.88, -170.04, 'brass', ncn); B.box(AX - 0.17, ya + 1.6, -170.1, AX + 0.17, ya + 1.65, -170.04, 'brass', ncn);
    for (const u of [-0.6, 0.6]) {
      const st = new THREE.LatheGeometry([[0.0, 0], [0.09, 0], [0.09, 0.02], [0.03, 0.06], [0.025, 0.3], [0.05, 0.33], [0.03, 0.36], [0.0, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 10); st.translate(AX + u, ya + 1.2, -170.06); lathe(B, 'brass', st);
      const c = new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8); c.translate(AX + u, ya + 1.2 + 0.5, -170.06); lathe(B, 'white', c);
      const f = new THREE.SphereGeometry(0.018, 6, 5); f.scale(1, 1.8, 1); f.translate(AX + u, ya + 1.2 + 0.68, -170.06); lathe(B, 'lampGlow', f);
    }
    B.light(AX, ya + 2.6, -168.9, 0xffe2b8, 7, 7, 'college:chapel'); }
  // the lectern and the pulpit at the chancel step, the hymn board; at the back the font and the organ
  const LEC = { x: AX + 2.3, z: -163.85 };
  B.instance('lectern', FURN.lectern, 'woodDark', LEC.x, FY, LEC.z, 0); P.addBox(LEC.x - 0.38, FY, LEC.z - 0.3, LEC.x + 0.38, FY + 1.1, LEC.z + 0.3, 'desk');
  { const x = AX - 2.4, z = -163.9;
    lathe(B, 'woodDark', (() => { const g = new THREE.CylinderGeometry(0.62, 0.54, 1.05, 6, 1, false, Math.PI / 6); g.translate(x, FY + 1.6, z); return uvWorld(g, tile(B, 'woodDark')); })(), true, true);
    lathe(B, 'walnut', (() => { const g = new THREE.CylinderGeometry(0.68, 0.66, 0.08, 6, 1, false, Math.PI / 6); g.translate(x, FY + 2.15, z); return uvWorld(g, tile(B, 'walnut')); })(), false, true);
    lathe(B, 'woodDark', (() => { const g = new THREE.CylinderGeometry(0.24, 0.32, 1.08, 6, 1, false, Math.PI / 6); g.translate(x, FY + 0.54, z); return uvWorld(g, tile(B, 'woodDark')); })(), true, true);
    P.addCyl(x, z, 0.66, FY, FY + 2.2, 'desk'); }
  B.extra.push(panel(tabletTex(['HYMNS', '117', '24', '298', 'PSALM 46'], 'wood', 256, 448), 0.56, 0.98, SP.b - 0.022, FY + 2.4, bayZ(2), '-x'));
  { const x = SP.a + 1.25, z = Z1 - T - 1.1;
    for (const [rt, rb, h, y, mk] of [[0.44, 0.34, 0.34, FY + 0.92, 'marbleWall'], [0.17, 0.21, 0.72, FY + 0.39, 'marbleWall'], [0.42, 0.46, 0.1, FY + 0.05, 'marbleWall'], [0.36, 0.4, 0.07, FY + 1.125, 'woodDark']]) { const g = new THREE.CylinderGeometry(rt, rb, h, 8); g.translate(x, y, z); lathe(B, mk, g, true, true); }
    const knob = new THREE.SphereGeometry(0.06, 8, 6); knob.translate(x, FY + 1.2, z); lathe(B, 'brass', knob);
    P.addCyl(x, z, 0.47, FY, FY + 1.15, 'font'); }
  { const x0 = SP.b - 1.7, x1 = SP.b, z1 = Z1 - T, z0 = z1 - 0.62;
    B.box(x0, FY, z0, x1, FY + 2.0, z1, 'woodDark');                                    // the case
    B.box(x0 - 0.04, FY + 2.0, z0 - 0.06, x1, FY + 2.12, z1, 'walnut', nc);
    for (const [xa, xb] of [[x0, x0 + 0.16], [x1 - 0.16, x1]]) B.box(xa, FY + 2.12, z0, xb, FY + 5.3, z1, 'woodDark', nc);
    B.box(x0 - 0.04, FY + 5.3, z0 - 0.08, x1, FY + 5.5, z1, 'walnut', nc);
    B.box(x0 + 0.2, FY + 0.72, z0 - 0.2, x1 - 0.2, FY + 0.8, z0, 'black', ncn); B.box(x0 + 0.22, FY + 0.8, z0 - 0.19, x1 - 0.22, FY + 0.815, z0 - 0.04, 'white', ncn);
    B.box(x0 + 0.3, FY, z0 - 0.72, x1 - 0.3, FY + 0.5, z0 - 0.42, 'walnut');              // the organist's bench
    const n = 9; for (let i = 0; i < n; i++) { const t = i / (n - 1), h = 1.6 + 1.3 * (1 - Math.abs(t - 0.5) * 2), x = x0 + 0.26 + t * (x1 - x0 - 0.52), r = 0.05 + 0.02 * (1 - Math.abs(t - 0.5) * 2);
      const g = new THREE.CylinderGeometry(r, r, h, 10); g.translate(x, FY + 2.15 + h / 2, z0 + 0.14); lathe(B, 'silver', g);
      const m = new THREE.ConeGeometry(r, 0.12, 10); m.rotateX(Math.PI); m.translate(x, FY + 2.12, z0 + 0.14); lathe(B, 'silver', m); } }

  // ---------------- the colours laid up on the walls, and the memorials between the windows
  const colours = { college: [], republic: [] };
  for (const [k, kind] of [[2, 'college'], [4, 'republic']]) for (const sx of [1, -1]) {
    const xw = sx > 0 ? SP.a : SP.b, z = bayZ(k), y = 5.0, len = 1.55, a = 0.35, dx = Math.cos(a) * sx, dy = Math.sin(a);
    rbox(B, 'woodDark', len, 0.045, 0.045, sx * a, 0, xw + dx * len / 2, y + dy * len / 2, z, false);
    { const s = new THREE.ConeGeometry(0.05, 0.22, 6); s.rotateZ(-sx * (Math.PI / 2 - a)); s.translate(xw + dx * (len + 0.08), y + dy * (len + 0.08), z); lathe(B, 'gold', s); }
    B.box(xw, y - 0.08, z - 0.06, xw + sx * 0.12, y + 0.08, z + 0.06, 'iron', ncn);
    // the cloth hangs from the staff: its head along the staff, its sides falling, in folds
    const g = new THREE.PlaneGeometry(1, 1, 10, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), s = 0.12 + u * 1.12;
      p.setXYZ(i, xw + dx * s, y + dy * s - v * (0.98 - 0.1 * u), z + 0.05 * Math.sin(u * 15 + v * 2.2) * (0.25 + v));
    }
    if (sx < 0) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
    g.computeVertexNormals(); colours[kind].push(g);
  }
  for (const kind of ['college', 'republic']) { const g = mergeGeos(colours[kind]); if (g) B.extra.push(still(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: colourTex(kind), side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.9 })), true)); }
  const TAB = [
    [SP.a, 1, FY + 3.55, ['TO THE GLORY OF GOD', 'and in memory of the officers and cadets', 'of the Military College', 'who gave their lives', 'in the service of the Republic', 'THEIR NAME LIVETH FOR EVERMORE'], 'marble'],
    [SP.a, 3, FY + 1.72, ['FEAR GOD', 'HONOUR THE REPUBLIC'], 'marble'],
    [SP.a, 5, FY + 1.72, ['THIS CHAPEL', 'was built by the Corps of Cadets', 'and their families,', 'and given to the worship of God', 'after the Consular Rite'], 'marble'],
    [SP.b, 1, FY + 3.55, ['THE COLOURS LAID UP HERE', 'were carried by the Corps of Cadets', 'on parade and in the field,', 'and rest here in honour'], 'brass'],
    [SP.b, 3, FY + 1.72, ['REMEMBER', 'the cadets who passed out from this College', 'and did not come home', 'MAY THEY REST IN PEACE'], 'marble'],
    [SP.b, 5, FY + 1.72, ['BE STRONG AND OF A GOOD COURAGE', 'be not afraid, neither be thou dismayed:', 'for the Lord thy God is with thee', 'whithersoever thou goest'], 'marble'],
  ];
  for (const [xw, k, y, lines, kind] of TAB) {
    const sx = xw < AX ? 1 : -1, z = bayZ(k);
    B.box(xw, y - 0.54, z - 0.66, xw + sx * 0.05, y + 0.54, z + 0.66, kind === 'brass' ? 'bronze' : 'marbleWall', nc);
    B.extra.push(panel(tabletTex(lines, kind), 1.2, 0.9, xw + sx * 0.052, y, z, sx > 0 ? '+x' : '-x', { rough: kind === 'brass' ? 0.35 : 0.6, metal: kind === 'brass' ? 0.6 : 0 }));
  }

  // ---------------- light: three brass coronas hung from the collars, candles round each
  for (const k of [1, 3, 5]) {
    const z = bayZ(k), y = FY + 4.7;
    for (const [r, dy, t] of [[0.62, 0, 0.035], [0.48, -0.12, 0.02]]) { const g = new THREE.TorusGeometry(r, t, 6, 28); g.rotateX(Math.PI / 2); g.translate(AX, y + dy, z); lathe(B, 'brass', g); }
    B.box(AX - 0.015, y, z - 0.015, AX + 0.015, yCol - 0.26, z + 0.015, 'iron', ncn);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; rbox(B, 'iron', 0.012, 1.1, 0.012, 0, 0, AX + Math.cos(a) * 0.3, y + 0.5, z + Math.sin(a) * 0.3, false); }
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, cx = AX + Math.cos(a) * 0.62, cz = z + Math.sin(a) * 0.62;
      const c = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6); c.translate(cx, y + 0.13, cz); lathe(B, 'white', c);
      const f = new THREE.SphereGeometry(0.016, 6, 5); f.scale(1, 1.8, 1); f.translate(cx, y + 0.26, cz); lathe(B, 'lampGlow', f);
    }
    B.light(AX, y + 0.1, z, 0xffd6a0, 15, 12, 'college:chapel');
  }
  B.room('college:chapel', 'The Chapel', 'The Military College', X0 + T, Z0 + T, X1 - T, Z1 - T + 0.01, 0, RID, { indoor: true, reverb: 0.85, surface: 'marble', pri: 2 });

  out.collegeChapel = { seats, stalls, lectern: { x: LEC.x, y: FY, z: LEC.z - 0.5, yaw: 0 }, door: { x: TX, z: TW.z1 + 2.2 }, fy: FY, room: 'college:chapel' };
  return out.collegeChapel;
}
