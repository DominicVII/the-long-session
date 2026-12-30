// Custom physics: static colliders (boxes, vertical cylinders) in a spatial hash, raycasts,
// a character mover with step-up/step-down, and knockable props with simple rigid motion.
import * as THREE from 'three';
import { clamp } from './util.js';

const CELL = 4;
let STAMP = 1;

export class Physics {
  constructor() {
    this.cols = [];
    this.grid = new Map();
    this.g = 22; // gravity (snappy, game feel)
  }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  _insert(c) {
    const ix0 = Math.floor(c.x0 / CELL), ix1 = Math.floor(c.x1 / CELL), iz0 = Math.floor(c.z0 / CELL), iz1 = Math.floor(c.z1 / CELL);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const k = this._key(ix, iz); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c);
    }
  }
  addBox(x0, y0, z0, x1, y1, z1, tag = 'wall') {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const c = { t: 0, x0, y0, z0, x1, y1, z1, tag, on: true, s: 0 };
    this.cols.push(c); this._insert(c); return c;
  }
  addCyl(x, z, r, y0, y1, tag = 'post') {
    const c = { t: 1, cx: x, cz: z, r, x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0, y1, tag, on: true, s: 0 };
    this.cols.push(c); this._insert(c); return c;
  }
  query(x0, z0, x1, z1, out) {
    out.length = 0; const st = ++STAMP;
    const ix0 = Math.floor(x0 / CELL), ix1 = Math.floor(x1 / CELL), iz0 = Math.floor(z0 / CELL), iz1 = Math.floor(z1 / CELL);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const a = this.grid.get(this._key(ix, iz)); if (!a) continue;
      for (const c of a) { if (c.s === st || !c.on) continue; c.s = st; if (c.x1 < x0 || c.x0 > x1 || c.z1 < z0 || c.z0 > z1) continue; out.push(c); }
    }
    return out;
  }

  // Highest walkable surface at (x,z) not above yMax. Disc sampling with radius rr.
  groundAt(x, z, yMax, rr = 0, out = null) {
    const tmp = this._tmp || (this._tmp = []);
    this.query(x - rr - 0.01, z - rr - 0.01, x + rr + 0.01, z + rr + 0.01, tmp);
    let best = -1e9, bc = null;
    const pts = rr > 0 ? [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr]] : [[0, 0]];
    for (const c of tmp) {
      if (c.y1 > yMax + 1e-4) continue;
      if (c.y1 <= best) continue;
      for (const [dx, dz] of pts) {
        const px = x + dx, pz = z + dz;
        let inside;
        if (c.t === 0) inside = px >= c.x0 && px <= c.x1 && pz >= c.z0 && pz <= c.z1;
        else inside = (px - c.cx) ** 2 + (pz - c.cz) ** 2 <= c.r * c.r;
        if (inside) { best = c.y1; bc = c; break; }
      }
    }
    if (out) out.col = bc;
    return best;
  }

  // Ray against all colliders. Returns distance or Infinity; fills hit {point, normal, col}.
  raycast(o, d, maxD, hit = null, filter = null) {
    const ex = o.x + d.x * maxD, ez = o.z + d.z * maxD;
    const tmp = this._rtmp || (this._rtmp = []);
    this.query(Math.min(o.x, ex) - 0.1, Math.min(o.z, ez) - 0.1, Math.max(o.x, ex) + 0.1, Math.max(o.z, ez) + 0.1, tmp);
    let best = maxD, bn = null, bc = null;
    for (const c of tmp) {
      if (filter && !filter(c)) continue;
      if (c.t === 0) {
        let tmin = 0, tmax = best, nAxis = -1, nSign = 0;
        const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z], MN = [c.x0, c.y0, c.z0], MX = [c.x1, c.y1, c.z1];
        let ok = true;
        for (let a = 0; a < 3; a++) {
          if (Math.abs(D[a]) < 1e-9) { if (O[a] < MN[a] || O[a] > MX[a]) { ok = false; break; } continue; }
          let t1 = (MN[a] - O[a]) / D[a], t2 = (MX[a] - O[a]) / D[a], s = -1;
          if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
          if (t1 > tmin) { tmin = t1; nAxis = a; nSign = s; }
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) { ok = false; break; }
        }
        if (ok && nAxis >= 0 && tmin < best) { best = tmin; bc = c; bn = [0, 0, 0]; bn[nAxis] = nSign; }
      } else {
        // vertical cylinder side
        const ox = o.x - c.cx, oz = o.z - c.cz;
        const A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - c.r * c.r;
        if (A > 1e-9) {
          const disc = B * B - 4 * A * C;
          if (disc >= 0) {
            const t = (-B - Math.sqrt(disc)) / (2 * A);
            if (t > 0 && t < best) { const y = o.y + d.y * t; if (y >= c.y0 && y <= c.y1) { best = t; bc = c; const px = ox + d.x * t, pz = oz + d.z * t, l = Math.hypot(px, pz) || 1; bn = [px / l, 0, pz / l]; } }
          }
        }
        // top cap
        if (Math.abs(d.y) > 1e-9) {
          const t = (c.y1 - o.y) / d.y;
          if (t > 0 && t < best) { const px = ox + d.x * t, pz = oz + d.z * t; if (px * px + pz * pz <= c.r * c.r) { best = t; bc = c; bn = [0, 1, 0]; } }
        }
      }
    }
    if (!bc) return Infinity;
    if (hit) { hit.col = bc; hit.normal = bn; hit.point = new THREE.Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best); }
    return best;
  }

  // Push a vertical cylinder (feet at p.y, radius r, height h) out of colliders. Steps (tops below p.y+step) are ignored.
  // Returns true if blocked.
  resolve(p, r, h, step, pushes = null) {
    const tmp = this._mtmp || (this._mtmp = []);
    let blocked = false;
    for (let it = 0; it < 3; it++) {
      this.query(p.x - r, p.z - r, p.x + r, p.z + r, tmp);
      let any = false;
      for (const c of tmp) {
        if (c.y1 <= p.y + step || c.y0 >= p.y + h) continue;
        if (c.t === 0) {
          const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1);
          let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; if (pushes) pushes.push([dx / d, dz / d, c]); }
          else {
            // centre inside the box: leave by the nearest side
            const l = p.x - c.x0, rr = c.x1 - p.x, f = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, f, b);
            if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === f) p.z = c.z0 - r; else p.z = c.z1 + r;
          }
          any = blocked = true;
        } else {
          const dx = p.x - c.cx, dz = p.z - c.cz, d2 = dx * dx + dz * dz, R = r + c.r;
          if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || 1e-4, k = (R - d) / d; p.x += dx * k; p.z += dz * k; any = blocked = true;
          if (pushes) pushes.push([dx / d, dz / d, c]);
        }
      }
      if (!any) break;
    }
    return blocked;
  }

  // True when collider c is a tall solid whose top lies more than a step above feet y, and the body's centre is not
  // over it (only a side probe touched it): the body is beside the wall, not on it.
  _wallTop(c, p, r, y, step) {
    if (!c || c.tag === 'floor' || c.tag === 'ground' || c.tag === 'road' || c.tag === 'walk') return false;
    if (c.y1 <= y + step + 1e-3) return false;          // a step or kerb: may be climbed
    if (c.y1 - c.y0 <= step + 1e-3) return false;       // a low slab or platform: may be climbed
    if (c.t === 0) {
      const inside = p.x >= c.x0 && p.x <= c.x1 && p.z >= c.z0 && p.z <= c.z1;
      return !inside;
    }
    const inside = (p.x - c.cx) ** 2 + (p.z - c.cz) ** 2 <= c.r * c.r;
    return !inside;
  }

  // Full character move. body: {pos, vel, r, h, grounded, step}
  moveBody(b, dt) {
    const p = b.pos, v = b.vel, step = b.step ?? 0.42;
    const sx = v.x * dt, sz = v.z * dt;
    const n = Math.max(1, Math.ceil(Math.hypot(sx, sz) / (b.r * 0.45)));
    b.blocked = false;
    const before = this._bp || (this._bp = new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      before.copy(p);
      p.x += sx / n; p.z += sz / n;
      if (this.resolve(p, b.r, b.h, b.grounded ? step : 0.05)) b.blocked = true;
      // don't walk off into a drop deeper than step when told to stay on ledges (NPCs)
      if (b.ledge && b.grounded) {
        const gy = this.groundAt(p.x, p.z, p.y + step, 0);
        if (gy < p.y - step) { p.x = before.x; p.z = before.z; b.blocked = true; }
      }
    }
    // vertical
    const yBefore = p.y;
    const gout = this._gout || (this._gout = {});
    let gy = this.groundAt(p.x, p.z, p.y + (b.grounded ? step : 0.08), b.r * 0.55, gout);
    // A tall solid (the First Congress Obelisk and other tall narrow boxes) is a wall, never a stair: its top is only a
    // floor for someone already standing within a step of it. If a side probe lands on such a top while the feet are far
    // below, stand on whatever is under the feet instead of being lifted up the face.
    if (gy > yBefore + 1e-3 && this._wallTop(gout.col, p, b.r, yBefore, step)) gy = this.groundAt(p.x, p.z, yBefore + 0.05, 0);
    if (b.grounded && v.y <= 0.01) {
      if (gy >= p.y - step - 0.05 && gy > -1e8) { p.y = gy; v.y = 0; }
      else { b.grounded = false; }
    }
    if (!b.grounded) {
      v.y -= this.g * dt;
      p.y += v.y * dt;
      // ceiling
      if (v.y > 0) {
        const tmp = this._ctmp || (this._ctmp = []);
        this.query(p.x - b.r * 0.5, p.z - b.r * 0.5, p.x + b.r * 0.5, p.z + b.r * 0.5, tmp);
        for (const c of tmp) if (c.y0 > p.y + 0.5 && c.y0 < p.y + b.h && (c.t === 1 || (p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1))) { p.y = c.y0 - b.h; v.y = 0; }
      }
      const lout = this._lout || (this._lout = {});
      let g2 = this.groundAt(p.x, p.z, p.y + 0.3, b.r * 0.55, lout);
      // falling beside a tall solid: a side probe must not land the body on its top
      if (g2 > p.y + 1e-3 && this._wallTop(lout.col, p, b.r, p.y, step)) { const c0 = this.groundAt(p.x, p.z, p.y + 0.05, 0); g2 = c0 <= p.y + 0.05 ? c0 : -1e9; }
      if (p.y <= g2 && v.y <= 0) { b.landSpeed = -v.y; p.y = g2; v.y = 0; b.grounded = true; }
      if (p.y < -60) { p.y = 10; v.y = 0; } // safety
    }
  }
}

// ---------------- Props: knockable objects with cheap rigid motion ----------------
// Each prop is a sphere-ish body for collisions (radius r) with a mesh that tumbles.
export class Props {
  constructor(phys, scene) { this.phys = phys; this.scene = scene; this.list = []; this.papers = []; }
  add(mesh, r, mass = 4, { bounce = 0.25, flat = true, paper = false } = {}) {
    const b = { mesh, r, mass, bounce, flat, pos: mesh.position, vel: new THREE.Vector3(), ang: new THREE.Vector3(), sleep: true, home: mesh.position.clone(), homeQ: mesh.quaternion.clone(), paper };
    this.list.push(b); return b;
  }
  // put back anything that wandered off or fell in the water
  tidy(far = 1.5) {
    for (const b of this.list) {
      if (b.pos.distanceTo(b.home) < far && b.pos.y > b.home.y - 0.5) continue;
      b.pos.copy(b.home); b.mesh.quaternion.copy(b.homeQ); b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); b.sleep = true;
    }
  }
  // a character at p moving with velocity v, radius rr
  pushFrom(p, v, rr, strength = 1) {
    for (const b of this.list) {
      const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d2 = dx * dx + dz * dz, R = rr + b.r;
      if (d2 > R * R || Math.abs(b.pos.y - (p.y + 0.6)) > 1.4) continue;
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d;
      const approach = v.x * nx + v.z * nz;
      b.pos.x = p.x + nx * R; b.pos.z = p.z + nz * R;
      if (approach > 0.2) {
        // a walk carries the prop along at walking pace; a hard hit (the car) throws it
        const want = approach * (strength > 1 ? strength * 0.9 : 1) * Math.min(1, 6 / b.mass), cur = b.vel.x * nx + b.vel.z * nz, dv = want - cur;
        if (dv <= 0) continue;
        b.vel.x += nx * dv; b.vel.z += nz * dv;
        const hard = Math.max(0, dv - 1.5);
        b.vel.y += Math.min(4, hard * 0.45);
        b.ang.x += (Math.random() - 0.5) * (0.8 + hard * 3); b.ang.z += (Math.random() - 0.5) * (0.8 + hard * 3); b.ang.y += (Math.random() - 0.5) * (0.6 + hard * 2);
        b.sleep = false;
        if (b.onHit && dv > 0.6) b.onHit(dv);
      }
    }
  }
  update(dt) {
    const q = this._q || (this._q = new THREE.Quaternion()), e = this._e || (this._e = new THREE.Euler());
    for (const b of this.list) {
      if (b.sleep) continue;
      const drag = b.paper ? 2.5 : 0.05;
      b.vel.y -= (b.paper ? 3 : this.phys.g) * dt;
      b.vel.multiplyScalar(1 - drag * dt);
      b.pos.addScaledVector(b.vel, dt);
      // settle onto the floor first, so a frame of gravity never makes the floor look like a wall
      const gy0 = this.phys.groundAt(b.pos.x, b.pos.z, b.pos.y - b.r + 0.3, 0);
      if (b.pos.y - b.r < gy0) b.pos.y = gy0 + b.r;
      const p = { x: b.pos.x, y: b.pos.y - b.r, z: b.pos.z };
      this.phys.resolve(p, b.r, b.r * 2, 0.12);
      if (p.x !== b.pos.x || p.z !== b.pos.z) { b.vel.x *= -b.bounce; b.vel.z *= -b.bounce; b.pos.x = p.x; b.pos.z = p.z; }
      const gy = this.phys.groundAt(b.pos.x, b.pos.z, b.pos.y + 0.2, 0);
      if (b.pos.y - b.r <= gy) {
        b.pos.y = gy + b.r;
        if (b.vel.y < -1) b.vel.y = -b.vel.y * b.bounce; else b.vel.y = 0;
        const fr = Math.exp(-6 * dt); b.vel.x *= fr; b.vel.z *= fr; b.ang.multiplyScalar(Math.exp(-5 * dt));
        // settle: bring the object flat
        if (b.flat && b.ang.lengthSq() < 0.5) {
          e.setFromQuaternion(b.mesh.quaternion, 'YXZ');
          const ex = Math.round(e.x / (Math.PI / 2)) * (Math.PI / 2), ez = Math.round(e.z / (Math.PI / 2)) * (Math.PI / 2);
          e.x += (ex - e.x) * Math.min(1, dt * 6); e.z += (ez - e.z) * Math.min(1, dt * 6);
          b.mesh.quaternion.setFromEuler(e);
        }
      }
      if (b.ang.lengthSq() > 1e-6) { q.setFromEuler(e.set(b.ang.x * dt, b.ang.y * dt, b.ang.z * dt)); b.mesh.quaternion.premultiply(q); }
      if (b.vel.lengthSq() < 0.002 && b.ang.lengthSq() < 0.01 && Math.abs(b.pos.y - b.r - gy) < 0.02) b.sleep = true;
    }
  }
}

// ---------------- Cloth (flags) ----------------
export class Cloth {
  // w,h in meters; nx,ny particles. Pinned along the left edge (pole side).
  // top: also hold the top edge, as a ceremonial flag hangs from a crossbar indoors
  constructor(w, h, nx, ny, texture, top = false) {
    this.top = top; this.w = w; this.h = h; this.nx = nx; this.ny = ny;
    const geo = this.geo = new THREE.PlaneGeometry(w, h, nx - 1, ny - 1);
    geo.translate(w / 2, -h / 2, 0);
    const n = nx * ny; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < n; i++) { this.p[i * 3] = this.o[i * 3] = pos.getX(i); this.p[i * 3 + 1] = this.o[i * 3 + 1] = pos.getY(i); this.p[i * 3 + 2] = this.o[i * 3 + 2] = pos.getZ(i); }
    this.rest = w / (nx - 1); this.restY = h / (ny - 1);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: 0.85 }));
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.t = Math.random() * 10;
  }
  // wind in the mesh's local frame (x along flag, z across)
  step(dt, windX, windZ, strength) {
    dt = Math.min(dt, 1 / 30);
    this.t += dt;
    const { nx, ny, p, o } = this; const n = nx * ny;
    const g = -9.8 * dt * dt * 0.9;
    for (let i = 0; i < n; i++) {
      const col = i % nx; if (col === 0 || (this.top && i < nx)) continue;
      const ix = i * 3;
      const flutter = Math.sin(this.t * 7 + col * 0.9 + Math.floor(i / nx) * 0.5) * 0.4 + Math.sin(this.t * 13.1 + col * 1.7) * 0.2;
      const ax = windX * strength * (1.0 + flutter * 0.2), az = (windZ + flutter) * strength * 0.9;
      const vx = (p[ix] - o[ix]) * 0.985, vy = (p[ix + 1] - o[ix + 1]) * 0.985, vz = (p[ix + 2] - o[ix + 2]) * 0.985;
      o[ix] = p[ix]; o[ix + 1] = p[ix + 1]; o[ix + 2] = p[ix + 2];
      p[ix] += vx + ax * dt * dt * 9; p[ix + 1] += vy + g; p[ix + 2] += vz + az * dt * dt * 9;
    }
    for (let it = 0; it < 4; it++) {
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const i = y * nx + x;
        if (x < nx - 1) this._c(i, i + 1, this.rest, x === 0 || (this.top && y === 0));
        if (y < ny - 1) this._c(i, i + nx, this.restY, x === 0 || (this.top && y === 0));
      }
    }
    // no cloth runs on past its own length in a gale: a last pass from the pole outward (and from the bar down, for a
    // banner) pulls any point that has got away back to within a few per cent of its rest distance
    for (let y = 0; y < ny; y++) for (let x = 1; x < nx; x++) this._max((y * nx + x - 1) * 3, (y * nx + x) * 3, this.rest * 1.08);
    if (this.top) for (let x = 0; x < nx; x++) for (let y = 1; y < ny; y++) this._max(((y - 1) * nx + x) * 3, (y * nx + x) * 3, this.restY * 1.08);
    const pos = this.geo.attributes.position;
    pos.array.set(p); pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  _max(a, b, mx) {
    const p = this.p, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > mx) { const k = mx / d; p[b] = p[a] + dx * k; p[b + 1] = p[a + 1] + dy * k; p[b + 2] = p[a + 2] + dz * k; }
  }
  _c(a, b, rest, pinA) {
    const p = this.p, ia = a * 3, ib = b * 3;
    const dx = p[ib] - p[ia], dy = p[ib + 1] - p[ia + 1], dz = p[ib + 2] - p[ia + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = (d - rest) / d;
    const pinB = (b % this.nx) === 0 || (this.top && b < this.nx);
    if (pinA && pinB) return;
    if (pinA) { p[ib] -= dx * diff; p[ib + 1] -= dy * diff; p[ib + 2] -= dz * diff; }
    else if (pinB) { p[ia] += dx * diff; p[ia + 1] += dy * diff; p[ia + 2] += dz * diff; }
    else { const h = diff * 0.5; p[ia] += dx * h; p[ia + 1] += dy * h; p[ia + 2] += dz * h; p[ib] -= dx * h; p[ib + 1] -= dy * h; p[ib + 2] -= dz * h; }
  }
}
