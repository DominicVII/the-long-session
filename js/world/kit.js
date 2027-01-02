// World construction kit: static geometry merged per material and sector, colliders, instancing,
// rooms, light anchors, interactables and the navigation graph.
import * as THREE from 'three';
import { finishMilitaryStatic, deferMilitaryStatic } from './military_models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noteInstance } from '../render/portraitstudio.js';

const SECTOR = 40;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

// Box geometry with UVs in world meters (divided by the material's tile size).
function worldBox(x0, y0, z0, x1, y1, z1, uvs, skip = 0) {
  const P = [], Nn = [], U = [], I = [];
  // far from the origin, keep the texture coordinates small (whole tiles off), or the textures smear
  const per = uvs * 256, ox = Math.round(x0 / per) * per, oz = Math.round(z0 / per) * per;
  const face = (bit, verts, n, uvf) => {
    if (skip & bit) return;
    const b = P.length / 3;
    for (const v of verts) { P.push(v[0], v[1], v[2]); Nn.push(n[0], n[1], n[2]); const uv = uvf([v[0] - ox, v[1], v[2] - oz]); U.push(uv[0] / uvs, uv[1] / uvs); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  face(1, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], v => [-v[2], v[1]]);
  face(2, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], v => [v[2], v[1]]);
  face(4, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], v => [v[0], -v[2]]);
  face(8, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], v => [v[0], v[2]]);
  face(16, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], v => [v[0], v[1]]);
  face(32, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], v => [-v[0], v[1]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
// every bookcase in the world, so each can be taken down and read (game/books.js)
export const SHELVES = [];
export const SKIP = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };

// Fluted column shaft geometry (unit height, radius r), reused for instancing.
export function flutedShaft(r, h, flutes = 20) {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, flutes * 3, 1, true);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), k = 1 - 0.045 * Math.max(0, Math.cos(a * flutes));
    pos.setX(i, x * k); pos.setZ(i, z * k);
  }
  g.computeVertexNormals();
  g.translate(0, h / 2, 0);
  return g;
}

// Outdoors, what a builder put up is drawn by distance. Repeated detail (cars, lamps, chairs, window frames) is
// refilled from a grid as the camera moves: near in full, then in a lighter form where it has one, and nothing once
// it is too small to see. Merged walls and roofs stay whole until the fog has taken them. Layer 1 is "not drawn":
// the camera and the sun's shadow camera see layer 0 only, so this never touches .visible, which the zones own.
const CELL = 64;
export const STREAM = {
  sets: [], statics: [], x: 1e9, z: 1e9, fog: 0,
  addSet(key, im, far, list, r) {
    const n = list.length, src = new Float32Array(n * 16), xs = new Float32Array(n), zs = new Float32Array(n), ys = new Float32Array(n), cells = new Map();
    let sc = 1;
    list.forEach((m, i) => {
      m.toArray(src, i * 16); xs[i] = m.elements[12]; ys[i] = m.elements[13]; zs[i] = m.elements[14];
      sc = Math.max(sc, Math.hypot(m.elements[0], m.elements[1], m.elements[2]), Math.hypot(m.elements[4], m.elements[5], m.elements[6]));
      const c = (Math.floor(xs[i] / CELL) + 4096) * 8192 + Math.floor(zs[i] / CELL) + 4096;
      let a = cells.get(c); if (!a) cells.set(c, a = []); a.push(i);
    });
    const tri = (im.geometry.index ? im.geometry.index.count : im.geometry.attributes.position.count) / 3, rad = r * sc;
    // how far each kind is worth drawing: facades as far as the eye goes, small things only near
    let R = /^tk:(glass|door)\|/.test(key) ? 560   // the panes and doors make a facade: they stay as far as the fog allows
      : /^tk:(frame|surr|shut|dcase|reveal|knob)/.test(key) ? 240   // their mouldings are a pixel wide past this
      : /^(chair|armchair|books|shelf|table|sofa|stool|fauteuil|desk|pal:)/.test(key) ? 70   // furniture behind shop windows and on cafe terraces
      : clamp(60 + rad * 110, 70, 420);
    if (tri > 1200) R = Math.min(R, 170);
    if (far) R = Math.min(R, 95);
    const s = { im, far, src, xs, ys, zs, cells, n, R, R2: far ? 560 : R, rad };
    for (const m of [im, far]) if (m) { m.count = 0; m.layers.set(1); m.userData.streamed = true; m.boundingSphere = new THREE.Sphere(); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.sets.push(s); this.x = 1e9;
    return s;
  },
  addStatic(m) {
    if (!m.geometry) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.updateMatrixWorld(true);
    const sp = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld);
    m.userData.streamed = true;
    this.statics.push({ m, x: sp.center.x, z: sp.center.z, r: sp.radius, origShadow: m.castShadow });
    this.x = 1e9;
  },
  // fog: the scene's FogExp2 density; maxFar & lodScale come from the active quality tier
  update(cam, fog = 0.002, force = false, maxFar = 1200, lodScale = 1, shadowSpan = 88) {
    const moved = Math.hypot(cam.x - this.x, cam.z - this.z), fogd = Math.abs(fog - this.fog) / Math.max(1e-4, this.fog);
    if (!force && moved < 7 && fogd < 0.15 && this._far === maxFar && this._lod === lodScale) return false;
    this.x = cam.x; this.z = cam.z; this.fog = fog; this._far = maxFar; this._lod = lodScale;
    const cut = Math.min(maxFar, 2.0 / Math.max(1e-4, fog));
    const shCut = shadowSpan * 1.18;
    for (const st of this.statics) {
      const d = Math.hypot(st.x - cam.x, st.z - cam.z) - st.r;
      const far = d > cut;
      st.m.layers.set(far ? 1 : 0);
      if (st.origShadow) {
        const wantSh = !far && d < shCut;
        if (st.m.castShadow !== wantSh) st.m.castShadow = wantSh;
      }
    }
    for (const s of this.sets) this.fill(s, cam.x, cam.z, Math.min(s.R * lodScale, cut), Math.min(s.R2 * lodScale, cut));
    return true;
  },
  fill(s, cx, cz, R, R2) {
    const a = s.im.instanceMatrix.array, b = s.far ? s.far.instanceMatrix.array : null, R1q = R * R, R2q = R2 * R2;
    let k = 0, j = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, w0 = 1e9, w1 = -1e9;
    const i0 = Math.floor((cx - R2) / CELL), i1 = Math.floor((cx + R2) / CELL), k0 = Math.floor((cz - R2) / CELL), k1 = Math.floor((cz + R2) / CELL);
    if (s.cells.size < (i1 - i0 + 1) * (k1 - k0 + 1)) {
      // fewer occupied cells than cells in reach: walk the occupied ones
      for (const [c, list] of s.cells) { const ix = Math.floor(c / 8192) - 4096, iz = (c % 8192) - 4096; if (ix < i0 || ix > i1 || iz < k0 || iz > k1) continue; for (const i of list) take(i); }
    } else for (let ix = i0; ix <= i1; ix++) for (let iz = k0; iz <= k1; iz++) { const list = s.cells.get((ix + 4096) * 8192 + iz + 4096); if (list) for (const i of list) take(i); }
    function take(i) {
      const dx = s.xs[i] - cx, dz = s.zs[i] - cz, d = dx * dx + dz * dz;
      if (d < R1q) { a.set(s.src.subarray(i * 16, i * 16 + 16), k * 16); k++; const x = s.xs[i], y = s.ys[i], z = s.zs[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      else if (b && d < R2q) { b.set(s.src.subarray(i * 16, i * 16 + 16), j * 16); j++; const x = s.xs[i], y = s.ys[i], z = s.zs[i]; if (x < u0) u0 = x; if (x > u1) u1 = x; if (y < v0) v0 = y; if (y > v1) v1 = y; if (z < w0) w0 = z; if (z > w1) w1 = z; }
    }
    const put = (m, n, ax, bx, ay, by, az, bz) => {
      m.count = n; m.layers.set(n ? 0 : 1);
      if (!n) return;
      m.boundingSphere.center.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      m.boundingSphere.radius = Math.hypot(bx - ax, by - ay, bz - az) / 2 + s.rad;
      const at = m.instanceMatrix; at.clearUpdateRanges?.(); at.addUpdateRange?.(0, n * 16); at.needsUpdate = true;
    };
    put(s.im, k, x0, x1, y0, y1, z0, z1);
    if (s.far) put(s.far, j, u0, u1, v0, v1, w0, w1);
  },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const MAT_ALIAS = { marbleFloor: 'marble', marbleChecker: 'checker' };

export class Builder {
  constructor(phys, mats) {
    this.phys = phys; this.m = mats;
    this.buckets = new Map(); // matKey -> Map(sectorKey -> geos[])
    this.inst = new Map();    // key -> {geo, mat, list:[Matrix4], cast}
    this.rooms = [];          // {key, name, sub, x0,z0,x1,z1,y0,y1, indoor, floorMat}
    this.lights = [];         // anchors {x,y,z,color,intensity,range,room}
    this.spots = [];          // interactables
    this.nodes = new Map();   // nav nodes id -> {id,x,y,z,adj:Set}
    this.extra = [];          // already-built meshes to add (dynamic/animated)
    this.doors = [];
    this.seats = [];          // {x,y,z,yaw,room,kind,id}
    this.relicSpots = [];
    this.zone = 'out';        // 'in' (inside the Capitol) or 'out': lets the renderer cull the other side
  }

  // A name the library does not have: a known alias, else a neutral stone, never an undefined (black) material.
  matKeyOf(matKey) {
    if (this.m[matKey]) return matKey;
    const alias = MAT_ALIAS[matKey];
    if (alias && this.m[alias]) return alias;
    if (!this._missingWarned) this._missingWarned = new Set();
    if (!this._missingWarned.has(matKey)) { this._missingWarned.add(matKey); console.warn('missing material', matKey); }
    if (!this._neutral) { this._neutral = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.85 }); this._neutral.name = 'neutral'; this._neutral.userData.uv = 1; }
    this.m.__neutral = this._neutral;
    return '__neutral';
  }

  addGeo(geo, matKey, cast = true) {
    matKey = this.matKeyOf(matKey);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const sk = Math.floor(cx / SECTOR) + ',' + Math.floor(cz / SECTOR) + '|' + this.zone + (cast ? '' : ':n');
    let b = this.buckets.get(matKey); if (!b) this.buckets.set(matKey, b = new Map());
    let a = b.get(sk); if (!a) b.set(sk, a = []);
    // normalize attributes for merging
    if (!geo.index) geo = geo.toNonIndexed ? geo : geo;
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    const stored = geo.index ? geo.toNonIndexed() : geo;
    if (this._militaryCapture) stored.userData.militaryStatic = this._militaryCapture;
    a.push(stored);
    return geo;
  }

  // Axis-aligned box. opts: collide (default true), skip faces, tag, cast
  box(x0, y0, z0, x1, y1, z1, matKey, opts = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const uv = (this.m[this.matKeyOf(matKey)]?.userData.uv) || 1;
    if (opts.visible !== false) this.addGeo(worldBox(x0, y0, z0, x1, y1, z1, uv, opts.skip || 0), matKey, opts.cast !== false);
    if (opts.collide !== false) return this.phys.addBox(x0, y0, z0, x1, y1, z1, opts.tag || 'wall');
    return null;
  }

  // Wall along X (from x0 to x1) centered on z, thickness t; doors: [{at:x, w, h}] (openings)
  wallX(x0, x1, z, y0, y1, t, matKey, doors = [], opts = {}) {
    const ds = doors.slice().sort((a, b) => a.at - b.at);
    let cur = x0;
    for (const d of ds) {
      const a = d.at - d.w / 2, b = d.at + d.w / 2;
      if (a > cur) this.box(cur, y0, z - t / 2, a, y1, z + t / 2, matKey, opts);
      if (y0 + d.h < y1) this.box(a, y0 + d.h, z - t / 2, b, y1, z + t / 2, matKey, opts);
      cur = b;
    }
    if (cur < x1) this.box(cur, y0, z - t / 2, x1, y1, z + t / 2, matKey, opts);
  }
  wallZ(z0, z1, x, y0, y1, t, matKey, doors = [], opts = {}) {
    const ds = doors.slice().sort((a, b) => a.at - b.at);
    let cur = z0;
    for (const d of ds) {
      const a = d.at - d.w / 2, b = d.at + d.w / 2;
      if (a > cur) this.box(x - t / 2, y0, cur, x + t / 2, y1, a, matKey, opts);
      if (y0 + d.h < y1) this.box(x - t / 2, y0 + d.h, a, x + t / 2, y1, b, matKey, opts);
      cur = b;
    }
    if (cur < z1) this.box(x - t / 2, y0, cur, x + t / 2, y1, z1, matKey, opts);
  }

  // A room: walls inset inside the rectangle (so neighbours stand back to back), optional floor,
  // ceiling, wainscot, cornice and door trims. sides: {n:[{at,w,h}], s, w, e}; n is the z0 side, w the x0 side.
  roomShell(x0, z0, x1, z1, y0, h, wallMat, sides = {}, opts = {}) {
    const t = opts.t || 0.4, y1 = y0 + h;
    const o = { tag: 'wall' };
    this.wallX(x0, x1, z0 + t / 2, y0, y1, t, wallMat, sides.n || [], o);
    this.wallX(x0, x1, z1 - t / 2, y0, y1, t, wallMat, sides.s || [], o);
    this.wallZ(z0 + t, z1 - t, x0 + t / 2, y0, y1, t, wallMat, sides.w || [], o);
    this.wallZ(z0 + t, z1 - t, x1 - t / 2, y0, y1, t, wallMat, sides.e || [], o);
    if (opts.floor) this.box(x0, y0 - 0.3, z0, x1, y0, z1, opts.floor, { tag: 'floor' });
    if (opts.ceiling) this.box(x0, y1, z0, x1, y1 + 0.35, z1, opts.ceiling, { tag: 'ceil', cast: false });
    const ix0 = x0 + t, ix1 = x1 - t, iz0 = z0 + t, iz1 = z1 - t;
    const strip = (axis, a0, a1, c0, c1, ya, yb, mat, doors) => {
      const ds = (doors || []).slice().sort((a, b) => a.at - b.at); let c = a0;
      const put = (a, b) => { if (b - a < 0.02) return; if (axis === 'x') this.box(a, ya, c0, b, yb, c1, mat, { collide: false }); else this.box(c0, ya, a, c1, yb, b, mat, { collide: false }); };
      for (const d of ds) { const a = d.at - d.w / 2; if (ya < y0 + d.h) { put(c, Math.min(a, a1)); c = Math.max(c, d.at + d.w / 2); } }
      put(c, a1);
    };
    if (opts.wainscot) {
      const wt = 0.05, wh = opts.wainscotH || 1.15, wm = opts.wainscot;
      strip('x', ix0, ix1, iz0, iz0 + wt, y0, y0 + wh, wm, sides.n);
      strip('x', ix0, ix1, iz1 - wt, iz1, y0, y0 + wh, wm, sides.s);
      strip('z', iz0, iz1, ix0, ix0 + wt, y0, y0 + wh, wm, sides.w);
      strip('z', iz0, iz1, ix1 - wt, ix1, y0, y0 + wh, wm, sides.e);
      // skirting
      const sk = opts.skirting || wm;
      strip('x', ix0, ix1, iz0, iz0 + 0.08, y0, y0 + 0.16, sk, sides.n);
      strip('x', ix0, ix1, iz1 - 0.08, iz1, y0, y0 + 0.16, sk, sides.s);
      strip('z', iz0, iz1, ix0, ix0 + 0.08, y0, y0 + 0.16, sk, sides.w);
      strip('z', iz0, iz1, ix1 - 0.08, ix1, y0, y0 + 0.16, sk, sides.e);
    }
    if (opts.cornice) {
      const cm = opts.cornice, ct = 0.22;
      this.box(ix0, y1 - 0.35, iz0, ix1, y1, iz0 + ct, cm, { collide: false, cast: false });
      this.box(ix0, y1 - 0.35, iz1 - ct, ix1, y1, iz1, cm, { collide: false, cast: false });
      this.box(ix0, y1 - 0.35, iz0, ix0 + ct, y1, iz1, cm, { collide: false, cast: false });
      this.box(ix1 - ct, y1 - 0.35, iz0, ix1, y1, iz1, cm, { collide: false, cast: false });
    }
    if (opts.trim) {
      const tm = opts.trim, fw = 0.16, fd = 0.07;
      const trimX = (zf, dz, doors) => { for (const d of doors || []) { const a = d.at - d.w / 2, b = d.at + d.w / 2, top = y0 + d.h; this.box(a - fw, y0, zf, a, top + fw, zf + dz * fd, tm, { collide: false }); this.box(b, y0, zf, b + fw, top + fw, zf + dz * fd, tm, { collide: false }); this.box(a - fw, top, zf, b + fw, top + fw, zf + dz * fd, tm, { collide: false }); } };
      const trimZ = (xf, dx, doors) => { for (const d of doors || []) { const a = d.at - d.w / 2, b = d.at + d.w / 2, top = y0 + d.h; this.box(xf, y0, a - fw, xf + dx * fd, top + fw, a, tm, { collide: false }); this.box(xf, y0, b, xf + dx * fd, top + fw, b + fw, tm, { collide: false }); this.box(xf, top, a - fw, xf + dx * fd, top + fw, b + fw, tm, { collide: false }); } };
      trimX(iz0, 1, sides.n); trimX(iz1, -1, sides.s); trimZ(ix0, 1, sides.w); trimZ(ix1, -1, sides.e);
    }
    return { ix0, ix1, iz0, iz1, y0, y1 };
  }

  slab(x0, z0, x1, z1, y, matKey, t = 0.3, opts = {}) { return this.box(x0, y - t, z0, x1, y, z1, matKey, { tag: 'floor', ...opts }); }

  // Straight stairs. axis 'x' or 'z'; climbs from (a0 at y0) to (a1 at y1) across b0..b1
  stairs(axis, a0, a1, b0, b1, y0, y1, matKey, n = 0, opts = {}) {
    const rise = y1 - y0; n = n || Math.max(2, Math.round(Math.abs(rise) / 0.16));
    const run = (a1 - a0) / n, h = rise / n;
    for (let i = 0; i < n; i++) {
      const sa = a0 + run * i, sb = sa + run, top = y0 + h * (i + 1);
      const bottom = Math.min(y0, y1) - 0.05;
      if (axis === 'x') this.box(sa, bottom, b0, sb, top, b1, matKey, { tag: 'stair', ...opts });
      else this.box(b0, bottom, sa, b1, top, sb, matKey, { tag: 'stair', ...opts });
    }
  }

  // Instanced geometry: register a transform.
  instance(key, geoFn, matKey, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, cast = true) {
    if (geoFn && geoFn.wood) this.instance(key + ':w', geoFn.wood, geoFn.woodMat || 'woodDark', x, y, z, ry, sx, sy, sz, cast);   // the joinery under the upholstery
    // anything made to be sat on can be sat on: a seat at its height, facing the way it faces
    if (/^(chair|armchair|armchairJ|sofa|bench|benchSt|pal:can|pal:fauteuil|pal:throne|fauteuil|stool)$/.test(key)) { const h = /bench/.test(key) ? 0.45 : /sofa|can/.test(key) ? 0.44 : 0.46; (this.autoSeats || (this.autoSeats = [])).push({ x, y: y + h * sy, z, yaw: ry, room: null, kind: /bench/.test(key) ? 'bench' : 'chair', id: null, taken: null, auto: true }); }
    if (key === 'books' && SHELVES.length < 2000) SHELVES.push({ x, y, z, ry, i: SHELVES.length });
    if (key === 'canvas') noteInstance(key, matKey, x, y, z, ry, sx, sy, sz);   // JAP-114: the depth scale too, so the portrait overlay sits on the canvas   // JAP-84: framed canvases become realistic portraits
    const k = key + '|' + matKey + '|' + this.zone;
    let e = this.inst.get(k);
    if (!e) this.inst.set(k, e = { geo: geoFn(), far: geoFn.far ? geoFn.far() : null, mat: matKey, list: [], cast, zone: this.zone });
    _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    e.list.push(_m.clone());
  }

  column(x, z, y0, h, r = 0.45, matKey = 'marbleWall', collide = true) {
    this.instance('shaft' + r.toFixed(2) + matKey, () => flutedShaft(r, 1), matKey, x, y0 + r * 0.6, z, 0, 1, h - r * 1.8, 1);
    this.instance('base' + r.toFixed(2) + matKey, () => { const g = new THREE.CylinderGeometry(r * 1.25, r * 1.35, r * 0.6, 24); g.translate(0, r * 0.3, 0); return g; }, matKey, x, y0, z);
    this.instance('cap' + r.toFixed(2) + matKey, () => { const g = new THREE.CylinderGeometry(r * 1.4, r * 0.95, r * 1.2, 24); g.translate(0, r * 0.6, 0); return g; }, matKey, x, y0 + h - r * 1.2, z);
    if (collide) this.phys.addCyl(x, z, r * 1.2, y0, y0 + h, 'column');
  }

  // Balustrade along a line (axis x or z), at y, from a0 to a1 on coordinate b
  balustrade(axis, a0, a1, b, y, matKey = 'marbleWall', h = 1.0, collide = true) {
    const len = Math.abs(a1 - a0), n = Math.max(2, Math.floor(len / 0.32));
    const geoFn = () => {
      const pts = [[0.07, 0], [0.07, 0.06], [0.05, 0.1], [0.085, 0.3], [0.06, 0.48], [0.04, 0.55], [0.06, 0.62], [0.06, 0.66], [0.0, 0.66]].map(([r, yy]) => new THREE.Vector2(r, yy));
      return new THREE.LatheGeometry(pts, 10);
    };
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      if (axis === 'x') this.instance('baluster' + matKey, geoFn, matKey, a, y + 0.1, b, 0, 1, (h - 0.22) / 0.66, 1);
      else this.instance('baluster' + matKey, geoFn, matKey, b, y + 0.1, a, 0, 1, (h - 0.22) / 0.66, 1);
    }
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    if (axis === 'x') { this.box(lo, y + h - 0.12, b - 0.14, hi, y + h, b + 0.14, matKey, { collide: false }); this.box(lo, y, b - 0.12, hi, y + 0.1, b + 0.12, matKey, { collide: false }); if (collide) this.phys.addBox(lo, y, b - 0.15, hi, y + h, b + 0.15, 'rail'); }
    else { this.box(b - 0.14, y + h - 0.12, lo, b + 0.14, y + h, hi, matKey, { collide: false }); this.box(b - 0.12, y, lo, b + 0.12, y + 0.1, hi, matKey, { collide: false }); if (collide) this.phys.addBox(b - 0.15, y, lo, b + 0.15, y + h, hi, 'rail'); }
  }

  light(x, y, z, color = 0xffd8a8, intensity = 30, range = 18, room = null) { this.lights.push({ x, y, z, color, intensity, range, room }); }

  room(key, name, sub, x0, z0, x1, z1, y0, y1, opts = {}) {
    const r = { key, name, sub, x0, z0, x1, z1, y0, y1, indoor: opts.indoor !== false, reverb: opts.reverb ?? 0.4, surface: opts.surface || 'marble', pri: opts.pri || 0 };
    this.rooms.push(r); return r;
  }
  roomAt(x, y, z) {
    let best = null;
    for (const r of this.rooms) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && y >= r.y0 - 0.5 && y <= r.y1) { if (!best || r.pri > best.pri || (r.pri === best.pri && (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0))) best = r; }
    return best;
  }

  node(id, x, y, z, room = null) { if (!this.nodes.has(id)) this.nodes.set(id, { id, x, y, z, room, adj: new Set() }); return id; }
  link(...ids) { for (let i = 0; i < ids.length - 1; i++) { const a = this.nodes.get(ids[i]), b = this.nodes.get(ids[i + 1]); if (!a || !b) { console.warn('nav link', ids[i], ids[i + 1]); continue; } a.adj.add(b.id); b.adj.add(a.id); } }

  spot(s) { this.spots.push(s); return s; }
  seat(x, y, z, yaw, room, kind = 'chair', id = null) { const s = { x, y, z, yaw, room, kind, id, taken: null }; this.seats.push(s); return s; }

  // rooms whose box (a little enlarged) meets a bounding box: what a chunk of interior can be seen from
  roomsOfBox(bb) {
    const out = [];
    for (const r of this.rooms) {
      if (bb.max.x < r.x0 - 0.7 || bb.min.x > r.x1 + 0.7 || bb.max.z < r.z0 - 0.7 || bb.min.z > r.z1 + 0.7 || bb.max.y < r.y0 - 1 || bb.min.y > r.y1 + 1.2) continue;
      if (!out.includes(r.key)) out.push(r.key);
    }
    return out;
  }
  roomsOfObject(o) { const bb = new THREE.Box3().setFromObject(o); return bb.isEmpty() ? null : this.roomsOfBox(bb); }
  // the room a piece of geometry belongs to (ceilings and cornices count with the room under them)
  _roomFor(x, y, z) {
    let best = null;
    for (const r of this.rooms) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && y >= r.y0 - 0.6 && y <= r.y1 + 0.7) { if (!best || r.pri > best.pri || (r.pri === best.pri && (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0))) best = r; }
    return best;
  }

  finish(scene) {
    const meshes = [];
    const military = this.militaryStatic?.length ? finishMilitaryStatic(this, scene, meshes, STREAM) : null;
    for (const [mk, sectors] of this.buckets) {
      // interior geometry is regrouped by room, so rooms out of sight can be skipped
      const groups = new Map();
      for (const [sk, geos] of sectors) {
        if (!sk.includes('|in')) { groups.set(sk, geos); continue; }
        for (const g of geos) {
          g.computeBoundingBox(); const bb = g.boundingBox;
          const r = this._roomFor((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2);
          const k = 'room:' + (r ? r.key : '*') + '|in' + (sk.endsWith(':n') ? ':n' : '');
          let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(g);
        }
      }
      for (const [sk, original] of groups) {
        const geos = military && military.readyGroups.size
          ? original.filter((g) => !(g.userData.militaryStatic && military.readyGroups.has(g.userData.militaryStatic.id)))
          : original;
        if (geos !== original) for (const g of original) if (!geos.includes(g)) g.dispose();
        if (!geos.length) continue;
        const g = mergeGeometries(geos, false);
        if (!g) continue;
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, sk.includes('|in') ? (this.m[mk].userData.dry || this.m[mk]) : this.m[mk]);
        mesh.castShadow = !sk.endsWith(':n'); mesh.receiveShadow = true;
        mesh.userData.zone = sk.includes('|in') ? 'in' : 'out';
        if (military) {
          let offset = 0;
          for (const src of geos) {
            const n = src.attributes.position.count;
            if (src.userData.militaryStatic) src.userData.militaryStatic.ranges.push({ mesh, start: offset, end: offset + n });
            offset += n;
          }
        }
        if (sk.startsWith('room:')) { g.computeBoundingBox(); mesh.userData.rooms = sk.startsWith('room:*') ? null : this.roomsOfBox(g.boundingBox); }
        mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        scene.add(mesh); meshes.push(mesh);
        if (mesh.userData.zone === 'out') STREAM.addStatic(mesh);
        for (const x of geos) x.dispose();
      }
    }
    for (const [k, e] of this.inst) {
      const mat0 = this.m[this.matKeyOf(e.mat)] || this.m.white, mat = e.zone === 'in' ? (mat0.userData.dry || mat0) : mat0;
      const groups = new Map();
      if (e.zone === 'in') for (const m of e.list) { _p.setFromMatrixPosition(m); const r = this._roomFor(_p.x, _p.y + 0.3, _p.z); const rk = r ? r.key : '*'; let a = groups.get(rk); if (!a) groups.set(rk, a = []); a.push(m); }
      else groups.set('', e.list);
      for (const [rk, list] of groups) {
        const im = new THREE.InstancedMesh(e.geo, mat, list.length); im.name = k;
        im.castShadow = e.cast; im.receiveShadow = true; im.userData.zone = e.zone;
        scene.add(im); meshes.push(im);
        // outdoors, a kind repeated often is streamed by distance (STREAM, above); indoors the rooms decide
        if (e.zone === 'out' && (list.length > 6 || e.far)) {
          let far = null;
          if (e.far) { far = new THREE.InstancedMesh(e.far, mat, list.length); far.name = k + ':far'; far.castShadow = false; far.receiveShadow = true; far.userData.zone = e.zone; scene.add(far); meshes.push(far); }
          if (!e.geo.boundingSphere) e.geo.computeBoundingSphere();
          STREAM.addSet(k, im, far, list, e.geo.boundingSphere.radius);
          continue;
        }
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere();
        if (e.zone === 'in' && rk !== '*') { im.computeBoundingBox(); im.userData.rooms = this.roomsOfBox(im.boundingBox); }
      }
    }
    if (military) {
      for (const [id, model] of military.readyGroups) military.install(military.groups.get(id), model, id);
      for (const id of military.groups.keys()) if (!military.readyGroups.has(id)) deferMilitaryStatic(military, id);
    }
    for (const x of this.extra) {
      if (!x.userData.zone) x.userData.zone = this.zoneOf ? this.zoneOf(x.position.x, x.position.y, x.position.z) : 'out';
      if (x.userData.zone === 'in' && !x.userData.rooms) { x.updateMatrixWorld(true); x.userData.rooms = this.roomsOfObject(x); }
      scene.add(x); meshes.push(x);
    }
    this.buckets.clear();
    return meshes;
  }
}
