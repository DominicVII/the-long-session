// Living set dressing: swaying trees, cloth flags, animated doors, the bronze, niche statues,
// a pooled set of real lights that follow the camera, and knockable props.
import * as THREE from 'three';
import { Cloth } from '../physics.js';
import { G, flagTexture, partyFlagTexture, no7StandardTexture, oranje7Texture, isConsular } from './furniture.js';
import { buildCharacter, bronzeMaterial, randomLook } from '../actors/rig.js';
import { clamp, damp, lerp, rng } from '../util.js';
import { weather } from './materials.js';

const _v = new THREE.Vector3();

// ---------- trees: instanced trunks + crowns with a wind sway in the vertex shader ----------
export function buildTrees(scene, list, M) {
  if (!list.length) return null;
  const trunkGeo = G.tree(), crownGeo = lumpyCrown();
  const sway = { uTime: weather.uTime, uWind: { value: 0.5 }, uDir: { value: new THREE.Vector2(0.8, 0.35) } };
  const leaf = new THREE.MeshStandardMaterial({ color: 0x46663a, roughness: 0.82, metalness: 0, vertexColors: true });
  leaf.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sway);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec2 uDir;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float ph = ip.x*0.31 + ip.z*0.17;
          float h = max(0.0, position.y - 2.4);
          float s = (sin(uTime*1.3 + ph) * 0.6 + sin(uTime*2.9 + ph*1.7) * 0.25 + sin(uTime*6.1 + position.x*2.0 + ph) * 0.06) * uWind;
          transformed.x += uDir.x * (s * 0.09 * h + uWind * 0.05 * h); transformed.z += uDir.y * (s * 0.09 * h + uWind * 0.05 * h);
          transformed.y -= abs(s) * 0.02 * h; }`);
  };
  leaf.customProgramCacheKey = () => 'leafSway';
  // chunk the forest so the camera only draws the trees in front of it
  const cells = new Map();
  for (const t of list) { const k = Math.floor(t.x / 90) + ',' + Math.floor(t.z / 90); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const r = rng(77), meshes = [];
  for (const group of cells.values()) {
    const trunks = new THREE.InstancedMesh(trunkGeo, M.bark, group.length);
    const crowns = new THREE.InstancedMesh(crownGeo, leaf, group.length);
    group.forEach((t, i) => {
      q.setFromAxisAngle(_v.set(0, 1, 0), r() * Math.PI * 2);
      const k = t.s * (0.85 + r() * 0.3);
      s.set(k, k * (0.9 + r() * 0.25), k); p.set(t.x, t.y || 0, t.z);
      m.compose(p, q, s); trunks.setMatrixAt(i, m); crowns.setMatrixAt(i, m);
      c.setHSL(0.24 + r() * 0.06, 0.35 + r() * 0.2, 0.75 + r() * 0.3); crowns.setColorAt(i, c);
    });
    for (const im of [trunks, crowns]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); meshes.push(im); }
  }
  return { meshes, sway, count: list.length };
}

function lumpyCrown() {
  // several displaced blobs with vertex colour (darker underneath, lighter at the top)
  const parts = [], r = rng(5);
  const blobs = [[0, 4.2, 0, 2.2], [0.9, 5.3, 0.4, 1.6], [-0.9, 5.0, -0.5, 1.5], [0.2, 6.1, -0.2, 1.2], [-0.3, 3.6, 0.9, 1.4]];
  for (const [x, y, z, rad] of blobs) {
    const g = new THREE.IcosahedronGeometry(rad, 2); const P = g.attributes.position;
    const seed = r() * 10;
    for (let i = 0; i < P.count; i++) {
      _v.set(P.getX(i), P.getY(i), P.getZ(i)); const n = _v.clone().normalize();
      const d = 1 + 0.16 * Math.sin(n.x * 5.1 + seed) * Math.sin(n.y * 4.3 + seed * 2) * Math.sin(n.z * 6.7 + seed) + 0.08 * Math.sin(n.x * 13 + n.z * 11 + seed);
      _v.multiplyScalar(d); P.setXYZ(i, _v.x + x, _v.y * 0.85 + y, _v.z + z);
    }
    g.computeVertexNormals(); parts.push(g.index ? g.toNonIndexed() : g);
  }
  const merged = mergeList(parts);
  const P = merged.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = clamp((y - 2.4) / 4.6, 0, 1); const v = 0.45 + k * 0.55; col[i * 3] = v * 0.92; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 0.8; }
  merged.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return merged;
}
function mergeList(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}

// ---------- flags ----------
export function buildFlags(scene, M, nationFlag, cityFlags, capitol, partyColors, form) {
  const flags = [];
  const natTex = flagTexture(nationFlag, form), seatTex = oranje7Texture();
  const pole = (x, y, z, h) => { const g = new THREE.CylinderGeometry(0.05, 0.08, h, 10); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, M.iron); m.position.set(x, y, z); m.castShadow = true; scene.add(m); const k = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), M.gold); k.position.set(x, y + h + 0.08, z); scene.add(k); };
  for (const f of cityFlags) {
    const y = f.y || 0; pole(f.x, y, f.z, f.h);
    const c = new Cloth(f.w, f.w * 0.62, 18, 11, natTex);
    c.mesh.position.set(f.x + 0.06, y + f.h - 0.1, f.z); scene.add(c.mesh);
    flags.push({ cloth: c, outdoor: true, x: f.x, z: f.z, y: y + f.h });
  }
  // indoor standing flags: nation + party colours, hanging mostly limp
  // a ceremonial standard: a taller pole with an eagle-less gilt finial, a crossbar, and the flag hanging flat from it
  // so its design shows, with a gold fringe along the fly
  const stand = (p, tex, yaw = 0) => {
    const h = 2.9, W = 1.5, Hh = 1.0; pole(p.x, p.y, p.z, h);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W + 0.12, 8).rotateZ(Math.PI / 2).translate(W / 2, 0, 0), M.gold); bar.position.set(p.x, p.y + h - 0.16, p.z); bar.rotation.y = yaw; scene.add(bar);
    const c = new Cloth(W, Hh, 12, 9, tex, true); c.mesh.position.set(p.x + 0.04, p.y + h - 0.18, p.z); c.mesh.rotation.y = yaw; scene.add(c.mesh);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.012).translate(W / 2, -Hh - 0.02, 0), M.gold); fr.position.copy(c.mesh.position); fr.rotation.y = yaw; scene.add(fr);
    const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.42, 6).translate(0, -0.21, 0), M.gold); tas.position.set(p.x, p.y + h - 0.12, p.z + 0.04); scene.add(tas);
    flags.push({ cloth: c, outdoor: false, x: p.x, z: p.z, y: p.y + h, yaw });
  };
  const own = partyFlagTexture(partyColors.OWN || '#6B3FA0');
  // in pairs: the national flag, and beside it the First Consul's crimson Nieuw Oranje VII banner
  // each flag shows its face to the room: yaw = atan2(v.x, v.z) for v pointing from the pole into the room, so the
  // printed side faces the people in it and the fly runs to their right, as a flag hangs; a pair leans in a little
  (capitol.flagsExec || []).forEach((p, i) => stand(p, i ? seatTex : natTex, Math.PI / 2 + (p.z > 0 ? 0.15 : -0.15)));
  (capitol.flagsSenate || []).forEach((p, i) => stand(p, i ? seatTex : natTex, p.x < 9 ? 0.15 : -0.15));
  (capitol.flagsHouse || []).forEach((p, i) => stand(p, i ? seatTex : natTex, Math.PI + (p.x < 2 ? -0.15 : 0.15)));
  if (capitol.flagCommittee) stand(capitol.flagCommittee, natTex, Math.atan2(23 - capitol.flagCommittee.x, -14.5 - capitol.flagCommittee.z));
  if (capitol.flagCaucus) stand(capitol.flagCaucus, own, Math.atan2(-31 - capitol.flagCaucus.x, 53 - capitol.flagCaucus.z));
  return flags;
}
// ---------- the Republic's holidays: banners on every lamp post, and on Taylor Day wreaths at the First Consul's bronze ----------
export function buildFestive(scene, M, lamps, bronze, form) {
  const consular = isConsular(form), std = no7StandardTexture(), seat = oranje7Texture();
  const all = new THREE.Group(), taylor = new THREE.Group(), plain = new THREE.Group(); all.add(taylor, plain); all.visible = false; scene.add(all);
  const bw = 0.62, bh = 1.15;
  const banner = new THREE.PlaneGeometry(bw, bh).translate(0.5, -bh / 2, 0);
  const arm = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6).rotateZ(Math.PI / 2).translate(0.42, 0, 0);
  const matOf = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  const mStd = matOf(std), mSeat = matOf(seat);
  const n = lamps.length, odd = lamps.filter((_, i) => i % 2), even = lamps.filter((_, i) => !(i % 2));
  const inst = (geo, mat, list, grp, yOff, rot) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((l, i) => { o.position.set(l.x, l.y + yOff, l.z); o.rotation.set(0, rot(l, i), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = false; grp.add(im); };
  // each banner faces along the street: hung from a short arm off the post, turned by the post's place so they read from the road
  const yaw = (l) => (Math.abs(l.x) > Math.abs(l.z) ? 0 : Math.PI / 2) + ((Math.round(l.x * 3 + l.z * 7) & 1) ? Math.PI : 0);
  inst(arm, M.iron, lamps, all, -0.55, yaw);
  inst(banner, mStd, even, all, -0.55, yaw);
  // on Taylor Day the odd posts fly the First Consul's crimson seat banner; on the Republic's other days the standard again
  inst(banner, mSeat, consular ? odd : [], taylor, -0.55, yaw);
  inst(banner, mStd, consular ? [] : odd, all, -0.55, yaw);
  if (consular) inst(banner, mStd, odd, plain, -0.55, yaw);
  // wreaths laid against the bronze's pedestal, ribbons crimson and gold
  if (bronze) {
    const Y = bronze.y - 1.6, wreathM = new THREE.MeshStandardMaterial({ color: 0x2f4a24, roughness: 0.95 }), ribbon = new THREE.MeshStandardMaterial({ color: 0x9B1B2E, roughness: 0.6 }), gold = M.gold;
    for (let i = 0; i < 5; i++) {
      const z = -0.72 + i * 0.36, x = 21.82 - (i % 2) * 0.06, s = 0.22 + (i === 2 ? 0.06 : 0);
      const w = new THREE.Mesh(new THREE.TorusGeometry(s, s * 0.32, 8, 22), wreathM); w.position.set(x, Y + 0.26 + s, z); w.rotation.set(-0.18, Math.PI / 2, 0, 'YXZ'); taylor.add(w);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.06), i % 2 ? gold : ribbon); r.position.set(x - 0.05, Y + 0.26 + s * 0.35, z); taylor.add(r);
    }
  }
  return { group: all, set(h) { all.visible = !!h; taylor.visible = !!h && h.k === 'taylor'; plain.visible = !!h && h.k !== 'taylor'; } };
}
export function updateFlags(flags, dt, sky, cam, t) {
  const wd = sky.windDir, w = sky.wind;
  for (const f of flags) {
    const d2 = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2;
    if (d2 > 160 * 160) continue; // off in the distance: skip the sim
    if (f.outdoor) {
      f.cloth.mesh.rotation.y = Math.atan2(-wd.y, wd.x) + Math.sin(t * 0.3 + f.x) * 0.15;
      f.cloth.step(dt, 6 + w * 14, Math.sin(t * 0.9 + f.z) * 2, 0.6 + w * 0.8);
    } else {
      f.cloth.step(dt, 0.05, Math.sin(t * 0.4 + f.x) * 0.08, 0.12);   // still air: the flag hangs from its crossbar and barely stirs
    }
  }
}

// ---------- doors: open for anyone near, collider off while open ----------
export function updateDoors(doors, dt, actors) {
  for (const d of doors) {
    let near = null, best = 7.5;
    for (const a of actors) { const dx = a.x - d.x, dz = a.z - d.z, dd = dx * dx + dz * dz; if (dd < best && Math.abs(a.y - (d.y ?? 3)) < 3.5) { best = dd; near = a; } }
    if (near) { d.target = 1; d.hold = 1.6; if (d.open < 0.05) d.side = d.axis === 'x' ? (near.z > d.z ? 1 : -1) : (near.x > d.x ? 1 : -1); }
    else { d.hold = (d.hold || 0) - dt; if (d.hold <= 0) d.target = 0; }
    const prev = d.open; d.open = damp(d.open, d.target, d.target ? 5 : 3, dt);
    if (Math.abs(d.open - prev) > 1e-4) {
      const s = d.side || 1, e = d.open * d.open * (3 - 2 * d.open);
      d.leaves[0].rotation.y = d.base[0] + s * d.swing * e;
      d.leaves[1].rotation.y = d.base[1] - s * d.swing * e;
    }
    d.col.on = d.open < 0.35;
    if (d.target && prev < 0.02 && d.open >= 0.02 && d.onOpen) d.onOpen(d);
  }
}

// ---------- statues ----------
export function buildBronze(scene, look, spot) {
  const rig = buildCharacter(look, { seed: 1, material: bronzeMaterial(), tie: 0x7d5a31 });
  const m = rig.mesh; m.position.set(spot.x, spot.y, spot.z); m.rotation.y = spot.yaw; m.scale.setScalar(1.18);
  const b = rig.bones;
  // a stance: weight on one leg, the right hand forward holding the charter, the left on the heart
  b.hips.rotation.set(0, 0.08, 0.03); b.spine.rotation.set(0.02, -0.05, 0); b.chest.rotation.set(-0.04, -0.06, 0);
  b.head.rotation.set(-0.12, 0.12, 0); b.neck.rotation.set(-0.04, 0, 0);
  b.upperArmR.rotation.set(-0.95, 0.15, -0.25); b.foreArmR.rotation.set(-0.55, 0.2, 0); b.handR.rotation.set(0.2, 0, -0.1);
  b.upperArmL.rotation.set(-0.35, 0, 0.32); b.foreArmL.rotation.set(-1.85, -0.6, 0); b.handL.rotation.set(0, 0, 0.3);
  b.thighL.rotation.set(-0.12, 0, 0.04); b.shinL.rotation.set(0.2, 0, 0); b.footL.rotation.set(-0.08, 0, 0);
  b.thighR.rotation.set(0.06, 0, -0.03);
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  scene.add(m);
  // the charter in its hand
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), bronzeMaterial()); ch.rotation.z = Math.PI / 2; ch.position.set(0, -0.06, 0.06); b.handR.add(ch);
  return rig;
}
export function buildNicheStatues(scene, spots, M) {
  const stone = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.42, metalness: 0 });
  const out = [];
  for (const s of spots) {
    const look = randomLook(900 + s.idx, { age: 0.7 });
    const rig = buildCharacter(look, { seed: 900 + s.idx, material: stone });
    const m = rig.mesh; m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; m.scale.setScalar(1.08);
    const b = rig.bones;
    b.upperArmL.rotation.set(-0.2, 0, 0.12); b.foreArmL.rotation.set(-1.4, -0.4, 0);
    b.upperArmR.rotation.set(0.05, 0, -0.1); b.head.rotation.set(0.08, s.idx % 2 ? 0.3 : -0.3, 0);
    m.castShadow = true; scene.add(m); out.push(rig);
  }
  return out;
}

// ---------- pooled real-time lights ----------
// Every frame each anchor gets a score (brightness at the camera, scaled by whether it is lit at this hour).
// The best N anchors own the N lights; new owners fade in, so lights never pop.
export class LightPool {
  constructor(scene, anchors, n) {
    this.anchors = anchors; this.scene = scene; this.lights = []; this.t = 0;
    for (let i = 0; i < 8; i++) {
      const L = new THREE.PointLight(0xffffff, 0, 16, 2); L.position.set(0, -500, 0); L.userData = { a: null, k: 0 }; scene.add(L); this.lights.push(L);
    }
    this.setCount(n);
  }
  // the number of lights never changes once set, so no material ever has to be compiled again: a light with nothing to do is dark, not gone
  setCount(n) { this.n = n; this.lights.forEach((L, i) => { L.visible = i < n; if (i >= n || !L.userData.a) { L.intensity = 0; L.userData.a = null; } }); }
  update(dt, cam, night, storm) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.2;
      const cands = [];
      for (const a of this.anchors) {
        const street = a.room === 'street';
        const on = street ? clamp(night * 1.4 + storm * 0.5 - 0.2, 0, 1) : 1;
        if (on <= 0.01) continue;
        const d2 = (a.x - cam.x) ** 2 + (a.y - cam.y) ** 2 + (a.z - cam.z) ** 2;
        if (d2 > (a.range * 2.2) ** 2) continue;
        cands.push({ a, s: a.intensity * on / (d2 + 4), on });
      }
      cands.sort((p, q) => q.s - p.s);
      const want = new Set(cands.slice(0, this.n).map(c => c.a));
      const onMap = new Map(cands.map(c => [c.a, c.on]));
      // keep lights already owning a wanted anchor; free the rest
      for (const L of this.lights.slice(0, this.n)) { const a = L.userData.a; if (a && want.has(a)) want.delete(a); else if (a) L.userData.leaving = true; }
      for (const a of want) {
        const L = this.lights.slice(0, this.n).find(l => !l.userData.a || l.userData.leaving && l.userData.k < 0.05);
        if (!L) break;
        L.userData.a = a; L.userData.leaving = false; L.userData.k = 0;
        L.position.set(a.x, a.y, a.z); L.color.setHex(a.color); L.distance = a.range;
      }
      for (const L of this.lights) if (L.userData.a) L.userData.on = onMap.get(L.userData.a) ?? 0;
    }
    for (let i = 0; i < this.n; i++) {
      const L = this.lights[i], u = L.userData;
      if (!u.a) { L.intensity = 0; continue; }
      u.k = damp(u.k, u.leaving ? 0 : 1, 6, dt);
      if (u.leaving && u.k < 0.02) { u.a = null; u.leaving = false; L.intensity = 0; continue; }
      L.intensity = u.a.intensity * u.k * (u.on ?? 1);
    }
  }
}
