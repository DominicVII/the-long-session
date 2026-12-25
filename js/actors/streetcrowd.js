// The street crowd: the people of a town going about their day on its pavements. Each figure is a real character
// from the rig, walked through a full stride and baked at twelve points of it; each walker blends between the two
// frames either side of where they are in their stride (on the graphics card, per person), so the step flows instead of
// flicking, and hundreds of people cost one draw call for each kind of person. How many are out follows the hour: the morning
// rush, the lunch crowd, the evening, a few late walkers. They step round you, stop to look in windows, and stand
// in twos and threes to talk. Most of them are going somewhere: they come out of a house or a shop door, walk the
// pavement, and go in at another door (to work, to the shops, home), and someone else comes out.
import * as THREE from 'three';
import { buildCharacter, characterMaterial, randomLook } from './rig.js';
import { Animator } from './anim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FR = 12, LOOKS = 10, BAKE_V = 1.35, clamp01 = (t) => Math.max(0, Math.min(1, t));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function bakeFrames(look, seed) {
  // the stride as the Animator walks it (its own curves, the feet on flat ground), each frame landing exactly
  const rig = buildCharacter(look, { detail: 1, seed }), anim = new Animator(rig, { seed });
  anim.ik = false; anim.idleT = 1e9;
  const ctx = { vel: new THREE.Vector3(0, 0, BAKE_V), grounded: true, ground: () => 0 };
  for (let i = 0; i < 60; i++) anim.update(1 / 30, ctx);
  anim.snap = true;
  const src = rig.mesh.geometry, pos = src.attributes.position, P = [], Nn = [];
  const tmp = new THREE.BufferGeometry(); tmp.setIndex(src.index);
  const bake = () => { rig.mesh.updateMatrixWorld(true); const arr = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); rig.mesh.applyBoneTransform(i, v); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
    tmp.setAttribute('position', new THREE.BufferAttribute(arr, 3)); tmp.deleteAttribute('normal'); tmp.computeVertexNormals();
    P.push(arr); Nn.push(tmp.getAttribute('normal').array.slice()); };
  for (let f = 0; f < FR; f++) { anim.phase = f / FR; anim.update(1e-4, ctx); bake(); }
  anim.snap = false; ctx.vel.set(0, 0, 0); for (let i = 0; i < 40; i++) anim.update(1 / 30, ctx); anim.snap = true; anim.update(1e-4, ctx); bake();   // standing
  // one geometry: the first frame as its shape, every frame (and the standing one) as a morph target
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P[0], 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn[0], 3));
  for (const k of ['color', 'aRough', 'aStr']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index); g.morphAttributes.position = P.map((a) => new THREE.BufferAttribute(a, 3)); g.morphAttributes.normal = Nn.map((a) => new THREE.BufferAttribute(a, 3));
  g.computeBoundingSphere(); tmp.dispose();   // (the rig's own geometry lends this one its colours and index: left alone)
  return { geo: g, stride: 2 * anim.stepLen(BAKE_V) };
}

export class StreetCrowd {
  constructor(scene, quality = 100) {
    this.scene = scene; this.max = Math.round(Math.min(320, quality * 2.4)); this.areas = []; this.peds = []; this.pins = []; this.meshes = []; this.ready = false; this.t = 0;
    this.mat = characterMaterial();
    // bake in idle time so the first frame does not stall
    const looks = Array.from({ length: LOOKS }, (_, i) => randomLook(9100 + i * 37, { fem: i % 2 === 1 }));
    let i = 0; this.frames = [];
    const next = () => { if (i >= LOOKS) return this.build(); try { this.frames.push(bakeFrames(looks[i], 9100 + i)); } catch (e) { console.warn('crowd bake', e); } i++; (window.requestIdleCallback ? window.requestIdleCallback(next, { timeout: 200 }) : setTimeout(next, 30)); };
    setTimeout(next, 2500);
  }
  build() {
    const per = Math.ceil(this.max / Math.max(1, this.frames.length)) + 4;
    // one mesh for each kind of person; each instance carries its own weights for the frames (a row of the morph texture)
    const prime = { morphTargetInfluences: new Array(FR + 1).fill(0) }; prime.morphTargetInfluences[FR] = 1;
    this.im = this.frames.map((fr) => { const m = new THREE.InstancedMesh(fr.geo, this.mat, per); for (let i = 0; i < per; i++) m.setMorphAt(i, prime);
      m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.zone = 'out'; this.scene.add(m); this.meshes.push(m); return m; });
    this.stride = this.frames[0]?.stride || 1.4;
    // umbrellas, for the rain: a ribbed canopy over a shaft, black mostly, some navy, bottle green, oxblood, a striped one
    { const can = new THREE.ConeGeometry(0.56, 0.26, 8, 1, true); can.translate(0, 2.12, 0); const tip = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4); tip.translate(0, 2.3, 0);
      const sh = new THREE.CylinderGeometry(0.011, 0.011, 0.95, 5); sh.translate(0, 1.6, 0); const parts = [can, tip, sh].map((g) => g.index ? g.toNonIndexed() : g);
      for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
      const g = mergeGeometries(parts); this.umb = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, side: THREE.DoubleSide }), this.max + 8);
      this.umb.count = 0; this.umb.frustumCulled = false; this.umb.userData.zone = 'out'; const C = [0x16171a, 0x16171a, 0x16171a, 0x1c2840, 0x1f3a2c, 0x4a1b1c, 0x2a2a2e, 0x6a5a3a];
      for (let i = 0; i < this.max + 8; i++) this.umb.setColorAt(i, new THREE.Color(C[(i * 7 + 3) % C.length])); this.scene.add(this.umb); this.meshes.push(this.umb); }
    this.ready = true;
  }
  // an area: a town's pavements, and where it is (only the area you are in is walked)
  addArea(name, lanes, bounds, weight = 1, doors = []) {
    const L = lanes.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, len: Math.hypot(x1 - x0, z1 - z0), doors: [] })).filter((l) => l.len > 4); const tot = L.reduce((a, l) => a + l.len, 0);
    // every door hangs off the pavement lane nearest it
    for (const d of doors) { let best = null, bd = 9 * 9; for (const l of L) { const dx = (l.x1 - l.x0) / l.len, dz = (l.z1 - l.z0) / l.len, t = clamp01(((d.x - l.x0) * dx + (d.z - l.z0) * dz) / l.len), px = l.x0 + (l.x1 - l.x0) * t, pz = l.z0 + (l.z1 - l.z0) * t, q = (px - d.x) ** 2 + (pz - d.z) ** 2; if (q < bd) { bd = q; best = { l, u: t }; } } if (best) best.l.doors.push({ x: d.x, z: d.z, u: best.u, k: d.k }); }
    this.areas.push({ name, lanes: L, tot, bounds, weight, doored: L.filter((l) => l.doors.length >= 2) });
  }
  pickLane(A) { let r = Math.random() * A.tot; for (const l of A.lanes) { r -= l.len; if (r <= 0) return l; } return A.lanes[0]; }
  spawn(A, p, fresh = true) {
    if (p.brolly == null) p.brolly = Math.random();
    const l = A.doored.length && Math.random() < 0.75 ? A.doored[Math.floor(Math.random() * A.doored.length)] : this.pickLane(A);
    p.l = l; p.u = Math.random(); p.dir = Math.random() < 0.5 ? 1 : -1; p.v = 1.05 + Math.random() * 0.55; p.side = (Math.random() - 0.5) * 2.2; p.look = Math.floor(Math.random() * this.frames.length); p.ph = Math.random(); p.stop = 0; p.area = A; p.off = 0;
    p.leg = 'lane'; p.d0 = p.d1 = null;
    if (l.doors.length >= 2) {
      // a trip: out of one door, along the pavement, in at another
      const D = l.doors, a = D[Math.floor(Math.random() * D.length)]; let b = D[Math.floor(Math.random() * D.length)]; for (let k = 0; k < 4 && b === a; k++) b = D[Math.floor(Math.random() * D.length)];
      if (b !== a) { p.d1 = b; p.dir = Math.sign(b.u - a.u) || 1;
        // on a fresh start the town is already about its day: some are mid-trip; the rest step out of their door now
        if (fresh && Math.random() < 0.6) { p.u = a.u + (b.u - a.u) * Math.random(); } else { p.u = a.u; p.d0 = a; p.leg = 'out'; p.t = 0; } }
    }
  }
  // where someone on the pavement stands, at a point along their lane
  lanePt(p, u) { const l = p.l, dx = (l.x1 - l.x0) / l.len, dz = (l.z1 - l.z0) / l.len; return [l.x0 + (l.x1 - l.x0) * u - dz * p.side, l.z0 + (l.z1 - l.z0) * u + dx * p.side]; }
  // the walker nearest you, if any is close enough to stop
  nearest(pos, r = 1.9) { let best = null, bd = r * r; for (const p of this.peds) { if (p.x == null) continue; const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2; if (d < bd) { bd = d; best = p; } } return best; }
  hold(p, on) { p.held = on; if (!on) p.stop = 0.5; }
  gather(x, z, n, r = 2.2) { const g = { x, z, r, seed: Math.random() * 6, people: Array.from({ length: n }, () => Math.floor(Math.random() * 99)) }; this.pins.push(g); return g; }
  disperse(g) { this.pins = this.pins.filter((q) => q !== g); }
  density(h) { return h < 5.5 ? 0.06 : h < 7 ? 0.35 : h < 9.5 ? 1 : h < 11.5 ? 0.7 : h < 14 ? 0.95 : h < 16.5 ? 0.7 : h < 19 ? 1 : h < 21.5 ? 0.55 : h < 23.5 ? 0.25 : 0.08; }
  update(dt, player, minute, rain = 0) {
    if (!this.ready) return;
    const px = player.x, pz = player.z, A = this.areas.find((a) => px > a.bounds.x0 - 120 && px < a.bounds.x1 + 120 && pz > a.bounds.z0 - 120 && pz < a.bounds.z1 + 120);
    const want = A ? Math.round(this.max * this.density(((minute % 1440) + 1440) % 1440 / 60) * (1 - rain * 0.55) * A.weight) : 0;
    while (this.peds.length < want) { const p = {}; this.spawn(A, p, this.peds.length < 4 || !this._warm); this.peds.push(p); }
    this._warm = this.peds.length > 0;
    if (this.peds.length > want) this.peds.length = want;
    // JAP-72: reuse the per-frame instance counters instead of allocating them every frame
    const counts = this._counts && this._counts.length === this.im.length ? this._counts : (this._counts = this.im.map(() => 0));
    counts.fill(0);
    const S = this.stride, NI = FR + 2;   // a morph row: the base weight, then one per frame
    // put someone of kind L at the transform in _m, at stride phase ph (or standing, ph < 0): the two frames either side, blended
    const put = (L, ph) => { const im = this.im[L], k = counts[L]; if (k >= im.instanceMatrix.count) return false; counts[L]++;
      im.setMatrixAt(k, _m); const row = im.morphTexture.source.data.data, o = k * NI; row.fill(0, o, o + NI);
      if (ph < 0) row[o + 1 + FR] = 1; else { const x = ph * FR, f0 = Math.floor(x) % FR, w = x - Math.floor(x); row[o + 1 + f0] = 1 - w; row[o + 1 + (f0 + 1) % FR] += w; }
      return true; };
    const wet = rain > 0.12 ? Math.min(0.85, 0.35 + rain) : 0; let nu = 0;   // in the rain most people have an umbrella up
    for (const p of this.peds) {
      if (p.area !== A) this.spawn(A, p);
      const l = p.l, dx = (l.x1 - l.x0) / l.len, dz = (l.z1 - l.z0) / l.len;
      // stepping out of a door or in at one: a short walk between the doorway and the pavement
      if (p.leg === 'out' || p.leg === 'in') {
        const [lx, lz] = this.lanePt(p, p.leg === 'out' ? p.d0.u : p.d1.u), dd = p.leg === 'out' ? p.d0 : p.d1;
        const ax = p.leg === 'out' ? dd.x : lx, az = p.leg === 'out' ? dd.z : lz, bx = p.leg === 'out' ? lx : dd.x, bz = p.leg === 'out' ? lz : dd.z, L2 = Math.max(0.5, Math.hypot(bx - ax, bz - az));
        p.t += p.v * dt / L2; p.ph = (p.ph + p.v * dt / S) % 1;
        if (p.t >= 1) { if (p.leg === 'out') { p.leg = 'lane'; p.u = p.d0.u; } else { this.spawn(A, p, false); continue; } }
        const x = ax + (bx - ax) * Math.min(1, p.t), z = az + (bz - az) * Math.min(1, p.t); p.x = x; p.z = z;
        const fx = x - px, fz = z - pz; if (fx * fx + fz * fz > 180 * 180) continue;
        _q.setFromAxisAngle(UP, Math.atan2(bx - ax, bz - az)); _m.compose(_v.set(x, 0.15, z), _q, _s); if (!put(p.look, p.ph)) continue; if (wet && p.brolly < wet) this.umb.setMatrixAt(nu++, _m); continue;
      }
      // arrived at the door they were walking to: go in
      if (p.d1 && (p.dir > 0 ? p.u >= p.d1.u : p.u <= p.d1.u)) { p.u = p.d1.u; p.leg = 'in'; p.t = 0; continue; }
      let x = l.x0 + (l.x1 - l.x0) * p.u, z = l.z0 + (l.z1 - l.z0) * p.u;
      // step round the player
      const ox = -dz, oz = dx, rx = px - (x + ox * (p.side + p.off)), rz = pz - (z + oz * (p.side + p.off)), d2 = rx * rx + rz * rz;
      if (d2 < 2.2) p.off += (rx * ox + rz * oz > 0 ? -1 : 1) * dt * 2.2; else p.off *= Math.exp(-dt * 0.6);
      if (p.held) { p.stop = 1; } else if (p.stop > 0) p.stop -= dt;
      else { p.u += (p.dir * p.v * dt) / l.len; p.ph = (p.ph + p.v * dt / S) % 1; if (Math.random() < dt * 0.012) p.stop = 3 + Math.random() * 9; }
      if (p.u > 1 || p.u < 0) { if (Math.random() < 0.6) this.spawn(A, p); else { p.dir *= -1; p.u = Math.min(1, Math.max(0, p.u)); } }
      x += ox * (p.side + p.off); z += oz * (p.side + p.off); p.x = x; p.z = z;
      // far away people are not drawn
      const fx = x - px, fz = z - pz; if (fx * fx + fz * fz > 180 * 180) continue;
      _q.setFromAxisAngle(UP, p.held ? Math.atan2(px - x, pz - z) : Math.atan2(dx * p.dir, dz * p.dir)); _m.compose(_v.set(x, 0.15, z), _q, _s);
      if (!put(p.look, p.stop > 0 ? -1 : p.ph)) continue;
      if (wet && p.brolly < wet) this.umb.setMatrixAt(nu++, _m);
    }
    // the gathered: people standing round something happening in the street
    for (const g of this.pins) { if ((g.x - px) ** 2 + (g.z - pz) ** 2 > 200 * 200) continue;
      g.people.forEach((q, n) => { const a = (n / g.people.length) * Math.PI * 2 + g.seed, r = g.r + (n % 2) * 0.5, x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r, L = q % this.frames.length;
        _q.setFromAxisAngle(UP, Math.atan2(g.x - x, g.z - z)); _m.compose(_v.set(x, 0.15, z), _q, _s); put(L, -1); }); }
    this.im.forEach((im, a) => { im.count = counts[a]; im.instanceMatrix.needsUpdate = true; if (im.morphTexture) im.morphTexture.needsUpdate = true; });
    if (this.umb) { this.umb.count = nu; this.umb.instanceMatrix.needsUpdate = true; }
  }
}
