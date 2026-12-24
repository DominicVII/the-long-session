// The Kings Bend Ground, rebuilt as a national landmark. The town kit lays the pitch, the lower terraces and the
// gate; this raises the rest over them: a stone facade drum with a colonnade and arched bays, a monumental portico at
// the street gate, a club and suite deck of glass-fronted boxes, the Sovereign's box, an upper grandstand raked high
// under a cantilevered canopy ring on steel trusses with an open, lit oculus to the sky, four towering floodlight
// masts with light cones, jumbo screens hung under the canopy, LED ribbon boards round the tiers, plaza lamps and
// banners. On the grass: mown turf, a painted apron, a polished court, team benches, the press table, camera gantry
// and crane. Everything repeated is instanced, and the only shaders are the stock Three.js ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawCrest } from '../game/leagueid.js';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { whenHuman } from '../actors/human.js';

const UP = new THREE.Vector3(0, 1, 0);
let TEX = null;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }

function textures() {
  if (TEX) return TEX; TEX = {};
  {
    const c = canvas(512, 512), x = c.getContext('2d'); x.fillStyle = '#d9d1c1'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 8; r++) { const off = r % 2 ? 32 : 0; for (let k = -1; k < 9; k++) { const v = 200 + Math.floor(Math.random() * 26); x.fillStyle = 'rgb(' + (v + 14) + ',' + (v + 6) + ',' + (v - 10) + ')'; x.fillRect(k * 64 + off + 2, r * 64 + 2, 60, 60); } }
    for (let i = 0; i < 5000; i++) { x.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.06) + ')'; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    TEX.stone = tex(c, true);
  }
  {
    const c = canvas(512, 512), x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#3f7a33' : '#356c2c'; x.fillRect(i * 64, 0, 64, 512); }
    for (let i = 0; i < 24000; i++) { const g = 80 + Math.random() * 70; x.fillStyle = 'rgba(' + Math.round(g * 0.6) + ',' + Math.round(g) + ',' + Math.round(g * 0.45) + ',' + (0.25 + Math.random() * 0.3) + ')'; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 2); }
    TEX.turf = tex(c, true);
  }
  {
    const c = canvas(1024, 512), x = c.getContext('2d'); x.fillStyle = '#c8924f'; x.fillRect(0, 0, 1024, 512);
    for (let r = 0; r < 32; r++) { const y = r * 16; for (let k = 0; k < 7; k++) { const v = Math.random(); x.fillStyle = 'rgb(' + Math.round(176 + v * 46) + ',' + Math.round(116 + v * 36) + ',' + Math.round(58 + v * 28) + ')'; x.fillRect(k * 170 + (r % 2) * 85 - 60, y, 168, 15); } x.fillStyle = 'rgba(60,35,15,.5)'; x.fillRect(0, y + 15, 1024, 1); }
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,240,210,.04)'); g.addColorStop(0.5, 'rgba(255,250,235,.18)'); g.addColorStop(1, 'rgba(255,240,210,.04)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    TEX.court = tex(c);
  }
  {
    const c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = '#e9e4d8'; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(120,115,105,.45)'; x.lineWidth = 2; for (let i = 0; i <= 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    TEX.membrane = tex(c, true);
  }
  {
    const c = canvas(128, 320), x = c.getContext('2d'); x.fillStyle = '#e8721c'; x.fillRect(0, 0, 128, 320);
    x.fillStyle = '#14161c'; x.fillRect(0, 0, 128, 26); x.fillRect(0, 262, 128, 58);
    x.strokeStyle = '#d4af37'; x.lineWidth = 6; x.strokeRect(7, 7, 114, 306);
    x.fillStyle = '#f0cc5a'; x.beginPath(); x.moveTo(26, 150); x.lineTo(22, 78); x.lineTo(44, 108); x.lineTo(64, 62); x.lineTo(84, 108); x.lineTo(106, 78); x.lineTo(102, 150); x.closePath(); x.fill();
    x.fillStyle = '#d4af37'; x.fillRect(24, 150, 80, 16);
    x.fillStyle = '#7a1f2b'; for (const px of [40, 64, 88]) { x.beginPath(); x.arc(px, 158, 4.5, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#fff1d6'; x.font = '700 22px Georgia, serif'; x.textAlign = 'center'; x.fillText('NIEUW ORANJE', 64, 212);
    x.fillStyle = '#f0cc5a'; x.font = '700 26px Georgia, serif'; x.fillText('KINGS', 64, 244);
    x.fillStyle = '#f0cc5a'; x.font = '700 16px Georgia, serif'; x.fillText('KINGS BEND', 64, 296);
    TEX.banner = tex(c);
  }
  return TEX;
}

export function ringPoints(hw, hd, rad, n) {
  const pts = [];
  rad = Math.max(0.5, Math.min(rad, hw - 0.2, hd - 0.2));
  const arc = (cx, cz, a0, a1, k) => { for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * i / k; pts.push([cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]); } };
  const line = (x0, z0, x1, z1, nx, nz, k) => { for (let i = 0; i < k; i++) { const t = i / k; pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, nx, nz]); } };
  const q = Math.max(2, Math.round(n / 8)), s = Math.max(2, Math.round(n / 4));
  line(-hw + rad, -hd, hw - rad, -hd, 0, -1, s); arc(hw - rad, -hd + rad, -Math.PI / 2, 0, q);
  line(hw, -hd + rad, hw, hd - rad, 1, 0, s); arc(hw - rad, hd - rad, 0, Math.PI / 2, q);
  line(hw - rad, hd, -hw + rad, hd, 0, 1, s); arc(-hw + rad, hd - rad, Math.PI / 2, Math.PI, q);
  line(-hw, hd - rad, -hw, -hd + rad, -1, 0, s); arc(-hw + rad, -hd + rad, Math.PI, Math.PI * 1.5, q);
  let L = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q2 = pts[(i + 1) % pts.length]; p[4] = L; L += Math.hypot(q2[0] - p[0], q2[1] - p[1]); }
  pts.total = L; return pts;
}
function resample(pts, step) {
  const out = [], L = pts.total, n = Math.max(8, Math.round(L / step));
  for (let k = 0; k < n; k++) {
    const d = k * L / n; let i = 0; while (i < pts.length - 1 && pts[i + 1][4] <= d) i++;
    const a = pts[i], b = pts[(i + 1) % pts.length], la = a[4], lb = i + 1 < pts.length ? b[4] : L, t = (d - la) / Math.max(1e-6, lb - la);
    let nx = a[2] + (b[2] - a[2]) * t, nz = a[3] + (b[3] - a[3]) * t; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nx, nz, d]);
  }
  out.total = L; return out;
}
function strip(ring, o0, y0, o1, y1, flip = false, uvScale = 4) {
  const n = ring.length, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = ring[i % n], u = (i === n ? ring.total : p[4]) / uvScale;
    pos.push(p[0] + p[2] * o0, y0, p[1] + p[3] * o0, p[0] + p[2] * o1, y1, p[1] + p[3] * o1);
    uv.push(u, y0 / uvScale, u, y1 / uvScale);
  }
  for (let i = 0; i < n; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (!flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// flat ring between an inner and an outer ring, at height y
function annulus(rI, rO, y, y2o = y) {
  const n = rO.length, m = rI.length, k = Math.max(n, m), pos = [], uv = [], idx = [];
  for (let i = 0; i <= k; i++) { const a = rI[Math.floor(i * m / k) % m], b = rO[Math.floor(i * n / k) % n]; pos.push(a[0], y, a[1], b[0], y2o, b[1]); uv.push(a[0] / 5, a[1] / 5, b[0] / 5, b[1] / 5); }
  for (let i = 0; i < k; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

class Batch {
  constructor(geo, mat, cap) { this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.n = 0; this.cap = cap; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color(); this.mesh.castShadow = true; this.mesh.receiveShadow = true; }
  add(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0, col = null) {
    if (this.n >= this.cap) return -1;
    this.e.set(rx, ry, rz, 'YXZ'); this.q.setFromEuler(this.e); this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, this.m); if (col != null) this.mesh.setColorAt(this.n, this.c.set(col));
    return this.n++;
  }
  done(parent) { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; this.mesh.computeBoundingSphere(); parent.add(this.mesh); return this.mesh; }
}
const UNIT = () => new THREE.BoxGeometry(1, 1, 1);
function beam(batch, a, b, t) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length(); if (len < 1e-4 || batch.n >= batch.cap) return;
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  batch.m.compose(mid, q, new THREE.Vector3(t, len, t)); batch.mesh.setMatrixAt(batch.n, batch.m); batch.n++;
}
function label(text, w, h, o = {}) {
  const c = canvas(1024, Math.round(1024 * h / w)), x = c.getContext('2d');
  x.fillStyle = o.bg || '#161a22'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#d4af37'; x.lineWidth = 10; x.strokeRect(8, 8, c.width - 16, c.height - 16);
  x.fillStyle = o.fg || '#f0d58a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = Math.round(c.height * 0.52); x.font = '700 ' + fs + 'px Georgia, serif';
  while (x.measureText(text).width > c.width * 0.9 && fs > 10) { fs -= 2; x.font = '700 ' + fs + 'px Georgia, serif'; }
  x.fillText(text, c.width / 2, c.height / 2 + 2);
  return tex(c);
}

export function buildStadium(G) {
  const S = G.city?.stadium; if (!S || G._stadiumBuilt || typeof document === 'undefined') return null;
  G._stadiumBuilt = true;
  const T = textures(), grp = new THREE.Group(); grp.name = 'grand-stadium'; G.scene.add(grp);
  const EXP = 0, x0 = S.x0, x1 = S.x1, z0 = S.z0, z1 = S.z1, cx = S.cx, cz = S.cz, W = x1 - x0, D = z1 - z0, hw = W / 2, hd = D / 2, mx0 = (x0 + x1) / 2, gm = (z0 + z1) / 2;
  const stone = new THREE.MeshStandardMaterial({ map: T.stone, color: 0xf3ecdd, roughness: 0.85 });
  const stoneDark = new THREE.MeshStandardMaterial({ map: T.stone, color: 0xb9ad97, roughness: 0.9 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a49a, roughness: 0.92 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa1a9, roughness: 0.38, metalness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.6, metalness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.85 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.62 });   // obsidian
  const orange = new THREE.MeshStandardMaterial({ color: 0xe8721c, roughness: 0.68 });   // royal orange of the Nieuw Oranje Kings
  const crimson = new THREE.MeshStandardMaterial({ color: 0x7a1f2b, roughness: 0.7 });
  const glowWarm = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 1.6 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 3.2, roughness: 0.3 });
  // rings are in world coordinates: build centred then translate
  const ring = (inset, step = 1.0) => { const r = resample(ringPoints(hw - inset, hd - inset, Math.max(1.5, 7 - inset * 0.45), 96), step); for (const p of r) { p[0] += mx0; p[1] += gm; } return r; };
  const add = (g, m, cast = true) => { const me = new THREE.Mesh(g, m); me.castShadow = cast; me.receiveShadow = true; grp.add(me); return me; };
  const box = (ax0, ay0, az0, ax1, ay1, az1, m, parent = grp) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(ax1 - ax0), Math.abs(ay1 - ay0), Math.abs(az1 - az0)), m); me.position.set((ax0 + ax1) / 2, (ay0 + ay1) / 2, (az0 + az1) / 2); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };

  // ---------------- the facade drum
  // the drum is a single skin wound to face the court: draw both sides, or it is see-through from the street
  for (const m of [stone, stoneDark, orange, gold]) m.side = THREE.DoubleSide;
  const outer = ring(0.35);
  add(strip(outer, 0, 0.0, 0, 3.3, false, 3), stoneDark);
  add(strip(outer, 0.02, 3.3, 0.02, 3.55, false), gold, false);
  add(strip(outer, 0.0, 3.55, 0, 12.2, false, 3), stone);
  add(strip(outer, 0, 11.2, 0.03, 12.0, false), orange, false);
  add(strip(outer, 0, 12.2, 0.4, 12.95, false), stoneDark);
  add(strip(outer, 0, 12.95, 0, 15.6, false, 3), stone);
  add(strip(outer, 0.02, 14.0, 0.02, 15.1, false), orange, false);
  add(strip(outer, 0.03, 13.8, 0.03, 14.0, false), gold, false);
  add(strip(outer, 0.03, 15.1, 0.03, 15.3, false), gold, false);
  add(strip(outer, 0, 15.6, 0.55, 16.35, false), stoneDark);

  const gateGap = (p, w = 3.6) => p[0] > x1 - 1.4 && Math.abs(p[1] - gm) < w;
  const cols = new Batch(new THREE.CylinderGeometry(0.42, 0.5, 1, 14).translate(0, 0.5, 0), stone, 400);
  const caps = new Batch(UNIT(), stoneDark, 900);
  const arches = new Batch(new THREE.TorusGeometry(1, 0.15, 6, 18, Math.PI), stoneDark, 300);
  const voids = new Batch(UNIT(), new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 1 }), 300);
  const pil = new Batch(UNIT(), stone, 400);
  const banners = new Batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: T.banner, side: THREE.DoubleSide, roughness: 0.8 }), 80);
  const warm = new Batch(UNIT(), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb860, emissiveIntensity: 1.5 }), 400);
  const samples = ring(0.35, 3.0);
  samples.forEach((p, k) => {
    const [px, pz, nx, nz] = p, ry = Math.atan2(nx, nz), corner = Math.abs(nx) > 0.3 && Math.abs(nz) > 0.3;
    if (gateGap(p, 5.2)) return;
    cols.add(px + nx * 0.45, 3.55, pz + nz * 0.45, 1, 8.0, 1);
    caps.add(px + nx * 0.45, 3.95, pz + nz * 0.45, 1.3, 0.8, 1.3, ry);
    caps.add(px + nx * 0.45, 11.7, pz + nz * 0.45, 1.25, 0.35, 1.25, ry);
    pil.add(px + nx * 0.18, 14.55, pz + nz * 0.18, Math.abs(nz) > 0.7 ? 0.7 : 0.4, 2.4, Math.abs(nx) > 0.7 ? 0.7 : 0.4, ry);
    if (k % 2 === 0 && !corner) banners.add(px + nx * 0.1, 9.0, pz + nz * 0.1, 1.25, 3.1, 1, ry);
  });
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    const bx = (a[0] + b[0]) / 2, bz = (a[1] + b[1]) / 2; let nx = a[2] + b[2], nz = a[3] + b[3]; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    if (bx > x1 - 1.6 && Math.abs(bz - gm) < 6.2) continue;
    const ry = Math.atan2(nx, nz);
    voids.add(bx + nx * 0.03, 7.1, bz + nz * 0.03, 1.5, 4.4, 0.08, ry);
    arches.add(bx + nx * 0.1, 9.3, bz + nz * 0.1, 0.9, 0.9, 0.9, ry);
    warm.add(bx + nx * 0.08, 5.0, bz + nz * 0.08, 1.2, 0.12, 0.08, ry);
  }
  cols.done(grp); caps.done(grp); arches.done(grp); voids.done(grp); pil.done(grp); banners.done(grp); warm.done(grp);

  // ---------------- the monumental entrance on the street side
  {
    const fx = x1, g0 = gm - 3, g1 = gm + 3;
    box(fx - 0.2, 0, g0 - 4.4, fx + 1.0, 17.6, g0 - 0.1, stone); box(fx - 0.2, 0, g1 + 0.1, fx + 1.0, 17.6, g1 + 4.4, stone);
    box(fx - 0.2, 8.8, g0 - 0.1, fx + 1.0, 17.6, g1 + 0.1, stone);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.34, 8, 28, Math.PI), stoneDark); arch.position.set(fx + 1.02, 5.8, gm); arch.rotation.y = Math.PI / 2; arch.castShadow = true; grp.add(arch);
    for (const zz of [g0 + 0.1, g1 - 0.1]) box(fx + 0.85, 0, zz - 0.3, fx + 1.2, 5.8, zz + 0.3, stoneDark);
    box(fx + 0.6, 17.6, g0 - 4.8, fx + 1.35, 18.4, g1 + 4.8, stoneDark);
    box(fx + 0.9, 18.4, g0 - 3.4, fx + 1.3, 20.7, g1 + 3.4, stone);
    box(fx + 0.85, 20.7, g0 - 3.8, fx + 1.4, 21.2, g1 + 3.8, stoneDark);
    const ped = new THREE.Shape(); ped.moveTo(-(g1 - g0) / 2 - 3.8, 0); ped.lineTo((g1 - g0) / 2 + 3.8, 0); ped.lineTo(0, 2.6); ped.closePath();
    const pedM = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.5, bevelEnabled: false }), stone); pedM.rotation.y = Math.PI / 2; pedM.position.set(fx + 0.85, 21.2, gm); pedM.castShadow = true; grp.add(pedM);
    const star = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), gold); star.position.set(fx + 1.37, 22.05, gm); star.rotation.y = Math.PI / 2; grp.add(star);
    for (const zz of [g0 - 2.6, g0 - 1.0, g1 + 1.0, g1 + 2.6]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 8.4, 18), stone); c.position.set(fx + 2.9, 4.4, zz); c.castShadow = true; grp.add(c);
      box(fx + 2.25, 8.6, zz - 0.65, fx + 3.55, 9.0, zz + 0.65, stoneDark);
      box(fx + 2.2, 0.0, zz - 0.7, fx + 3.6, 0.5, zz + 0.7, stoneDark);
    }
    box(fx + 1.0, 9.0, g0 - 3.6, fx + 3.7, 10.0, g1 + 3.6, stoneDark);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 1.8), new THREE.MeshStandardMaterial({ map: label('KINGS BEND GROUND', 12.4, 1.8), roughness: 0.6 })); fr.position.set(fx + 1.03, 13.9, gm); fr.rotation.y = Math.PI / 2; grp.add(fr);
    const fr2 = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.2), new THREE.MeshStandardMaterial({ map: label('THE NATIONAL GROUND  \u00b7  EST. 1846', 6.2, 1.2, { fg: '#e9dfc6' }), roughness: 0.6 })); fr2.position.set(fx + 1.32, 19.55, gm); fr2.rotation.y = Math.PI / 2; grp.add(fr2);
    box(fx - 0.2, 0, gm - 3.3, fx + 3.9, 0.2, gm + 3.3, stoneDark);   // flat threshold, flush with the concourse floor (0.198)
    // Stadium Admissions Ticket Booths & Brass Turnstiles flanking the Grand Entrance
    for (const sz of [-1, 1]) {
      const bz = gm + sz * 7.9;   // clear of the portico columns (gm ± 5.6)
      box(fx + 1.0, 0, bz - 1.5, fx + 3.2, 3.1, bz + 1.5, stoneDark);
      box(fx + 0.8, 3.1, bz - 1.7, fx + 3.4, 3.45, bz + 1.7, gold);
      box(fx + 3.15, 1.15, bz - 0.95, fx + 3.28, 2.35, bz + 0.95, new THREE.MeshStandardMaterial({ color: 0x182334, emissive: 0xffd28a, emissiveIntensity: 0.45, roughness: 0.15 }));
      const admSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55), new THREE.MeshStandardMaterial({ map: label('ADMISSIONS · TICKETS', 2.6, 0.55, { bg: '#161a22', fg: '#f3d37a' }), roughness: 0.5 }));
      admSign.position.set(fx + 3.3, 2.75, bz); admSign.rotation.y = Math.PI / 2; grp.add(admSign);
    }
    for (let ti = -2; ti <= 2; ti++) {
      box(fx + 0.4, 0, gm + ti * 1.15 - 0.08, fx + 1.1, 1.02, gm + ti * 1.15 + 0.08, gold);
    }
    const globe = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc978, emissiveIntensity: 2.2, roughness: 0.4 });
    for (const zz of [gm - 8.4, gm + 8.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.6, 10), dark); post.position.set(fx + 3.8, 2.3, zz); post.castShadow = true; grp.add(post);
      for (const [dx, dz] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), globe); gl.position.set(fx + 3.8 + dx, 4.75, zz + dz); grp.add(gl); }
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 15, 10), new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.5 })); fp.position.set(fx + 3.6, 7.5, zz + (zz < gm ? -3 : 3)); fp.castShadow = true; grp.add(fp);
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2.2), navy); void bn;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), new THREE.MeshStandardMaterial({ map: T.banner, side: THREE.DoubleSide })); flag.rotation.y = Math.PI / 2; flag.position.set(fx + 3.6, 13.6, zz + (zz < gm ? -3 : 3) + 1.75); grp.add(flag);
    }
  }

  // ---------------- club deck and suites
  const CLUB = 4.8;
  const aisleAt = (p) => (p[0] > mx0 && Math.abs(p[1] - gm) < 1.9) || Math.abs(p[0] - mx0) < 1.2;
  add(strip(ring(0.9), 0, CLUB, 0, 8.4, true), stoneDark, false);
  add(annulus(ring(6.2), ring(0.9), CLUB), new THREE.MeshStandardMaterial({ color: 0x6e675c, roughness: 0.9, side: THREE.DoubleSide }), false);
  add(strip(ring(6.22), 0, 3.95, 0, CLUB, false), orange, false);
  add(strip(ring(6.22), -0.03, CLUB - 0.18, -0.03, CLUB, false), gold, false);
  {
    const sm = ring(1.7, 3.4);
    const glass = new THREE.MeshStandardMaterial({ color: 0x2a2218, emissive: 0xffb464, emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.6 });
    const boxes = new Batch(UNIT(), glass, 200), trim = new Batch(UNIT(), gold, 800), walls = new Batch(UNIT(), new THREE.MeshStandardMaterial({ map: T.stone, color: 0xcdbfa6, roughness: 0.8 }), 200);
    for (const p of sm) {
      const ry = Math.atan2(-p[2], -p[3]);
      if (p[0] > x1 - 3.2 && Math.abs(p[1] - gm) < 3.4) continue;
      if (p[0] < x0 + 3.2 && Math.abs(p[1] - cz) < 4.6) continue;   // the Sovereign's box
      walls.add(p[0], CLUB + 1.75, p[1], 0.22, 3.5, 3.3, ry);
      boxes.add(p[0] - p[2] * 0.55, CLUB + 1.95, p[1] - p[3] * 0.55, 2.9, 2.3, 0.1, ry);
      trim.add(p[0] - p[2] * 0.6, CLUB + 3.2, p[1] - p[3] * 0.6, 3.1, 0.12, 0.12, ry);
      trim.add(p[0] - p[2] * 0.6, CLUB + 0.75, p[1] - p[3] * 0.6, 3.1, 0.1, 0.12, ry);
    }
    walls.done(grp); boxes.done(grp); trim.done(grp);
  }
  const crowdSpots = [];
  const seatGeo = mergeGeometries([
    new THREE.BoxGeometry(0.14, 0.38, 0.16).translate(0, 0.19, -0.02),
    new THREE.BoxGeometry(0.50, 0.08, 0.44).translate(0, 0.41, 0.02),
    new THREE.BoxGeometry(0.50, 0.48, 0.08).translate(0, 0.67, -0.19),
    new THREE.BoxGeometry(0.05, 0.22, 0.38).translate(-0.24, 0.53, -0.01),
    new THREE.BoxGeometry(0.05, 0.22, 0.38).translate(0.24, 0.53, -0.01),
  ]);
  const seats = new Batch(seatGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), 24000);
  const rails = new Batch(UNIT(), steel, 4000);
  for (const ins of [5.5, 4.8]) {
    for (const p of ring(ins, 0.68)) {
      if (aisleAt(p)) continue;
      const yaw = Math.atan2(cx - p[0], cz - p[1]);
      seats.add(p[0], CLUB, p[1], 1, 1, 1, yaw, 0, 0, Math.floor(p[4] / 7) % 2 ? 0xd8681a : 0x1b1e26);
      crowdSpots.push({ x: p[0], y: CLUB, z: p[1], yaw, tier: 1 });
    }
  }
  // the Sovereign's box, centre of the west club deck
  {
    const bx = x0 + 3.6;
    box(bx - 1.8, CLUB, cz - 4.2, bx + 2.6, CLUB + 0.25, cz + 4.2, new THREE.MeshStandardMaterial({ color: 0x5a1a22, roughness: 0.9 }));
    for (const zz of [cz - 3.9, cz + 3.9]) for (const xx of [bx - 1.4, bx + 2.2]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 12), gold); c.position.set(xx, CLUB + 1.9, zz); grp.add(c); }
    box(bx - 1.9, CLUB + 3.5, cz - 4.4, bx + 2.8, CLUB + 3.85, cz + 4.4, orange);
    box(bx - 1.9, CLUB + 3.42, cz - 4.4, bx + 2.8, CLUB + 3.5, cz + 4.4, gold);
    box(bx + 2.5, CLUB + 0.25, cz - 4.0, bx + 2.62, CLUB + 1.2, cz + 4.0, gold);
    const crest = new THREE.Mesh(new THREE.CircleGeometry(0.5, 5), gold); crest.position.set(bx + 2.82, CLUB + 3.66, cz); crest.rotation.y = Math.PI / 2; grp.add(crest);
    for (let i = -2; i <= 2; i++) { box(bx - 0.2, CLUB + 0.25, cz + i * 1.3 - 0.35, bx + 0.5, CLUB + 0.75, cz + i * 1.3 + 0.35, crimson); box(bx - 0.35, CLUB + 0.25, cz + i * 1.3 - 0.35, bx - 0.2, CLUB + 1.8, cz + i * 1.3 + 0.35, crimson); }
  }

  // ---------------- upper grandstand
  const UP0 = 8.9, ROWS = 8, RISE = 0.64, RUN = 0.58, IN0 = 5.4;
  for (let r = 0; r < ROWS; r++) {
    const ins = IN0 - r * RUN, y = UP0 + r * RISE, rr = ring(ins);
    add(strip(ring(ins + RUN), 0, y - RISE, 0, y, false, 3), r % 4 === 3 ? stoneDark : concrete, true);
    add(annulus(ring(ins + RUN), rr, y), concrete, false);
    for (const p of ring(ins, 0.66)) {
      if (aisleAt(p)) continue;
      const yaw = Math.atan2(cx - p[0], cz - p[1]);
      seats.add(p[0] - p[2] * (RUN * 0.48), y, p[1] - p[3] * (RUN * 0.48), 1, 1, 1, yaw, 0, 0, r >= ROWS - 3 ? 0x1b1e26 : Math.floor(p[4] / 9) % 2 ? 0xd8681a : 0x1b1e26);
      crowdSpots.push({ x: p[0] - p[2] * (RUN * 0.48), y, z: p[1] - p[3] * (RUN * 0.48), yaw, tier: 2, row: r });
    }
    if (r % 2 === 0) for (const p of ring(ins, 0.7)) if (aisleAt(p)) rails.add(p[0], y + 0.5, p[1], 0.05, 1.0, 0.05);
  }
  {
    const rf = ring(IN0 + RUN);
    add(strip(rf, 0, UP0 - RISE - 1.5, 0, UP0 - RISE, false), orange, false);
    add(strip(rf, -0.03, UP0 - RISE - 0.22, -0.03, UP0 - RISE, false), gold, false);
    const rs = resample(rf, 1.2); for (const p of rs) rails.add(p[0], UP0 - RISE + 0.55, p[1], 0.06, 1.1, 0.06);
    const railTop = new Batch(UNIT(), steel, 2000);
    for (let i = 0; i < rs.length; i++) { const a = rs[i], b = rs[(i + 1) % rs.length]; beam(railTop, new THREE.Vector3(a[0], UP0 - RISE + 1.1, a[1]), new THREE.Vector3(b[0], UP0 - RISE + 1.1, b[1]), 0.06); }
    railTop.done(grp);
  }
  seats.done(grp); rails.done(grp);
  const RIM = UP0 + ROWS * RISE;

  // ---------------- Courtside Owner's Armchairs (solid plush seats right under takeOwnerBench at cx ± 5.2, cz - 7.15)
  for (const sx of [-1, 1]) {
    const ox = cx + sx * 5.2, oz = cz - 7.15;
    box(ox - 0.56, 0.0, oz - 0.52, ox + 0.56, 0.08, oz + 0.52, dark);            // solid wood platform plinth
    box(ox - 0.44, 0.08, oz - 0.38, ox + 0.44, 0.48, oz + 0.38, crimson);        // plush seat cushion
    box(ox - 0.44, 0.48, oz - 0.42, ox + 0.44, 1.18, oz - 0.24, crimson);        // high upholstered backrest
    box(ox - 0.48, 0.44, oz - 0.38, ox - 0.36, 0.72, oz + 0.34, gold);           // left gold armrest
    box(ox + 0.36, 0.44, oz - 0.38, ox + 0.48, 0.72, oz + 0.34, gold);           // right gold armrest
    box(ox - 0.34, 1.16, oz - 0.44, ox + 0.34, 1.24, oz - 0.22, gold);           // brass top crest trim
  }

  // ---------------- Upper Viewing Booth (fixed parapet wall with collision + enclosed booth + plush seats with full court & scoreboard sightline)
  {
    const P = G.phys;
    const bzFront = z0 + IN0 + RUN + 0.02;
    const bzBack = z0 + 2.35;
    const bx0 = cx - 4.4, bx1 = cx + 4.4;
    const by = UP0;
    // Booth floor platform
    box(bx0, by - 0.18, bzBack, bx1, by + 0.02, bzFront + 0.12, dark);
    if (P?.addBox) P.addBox(bx0, by - 0.2, bzBack, bx1, by + 0.02, bzFront + 0.12, 'upper-booth-floor');
    // Solid FIXED front parapet wall + mahogany/gold counter ledge (cannot walk over!)
    box(bx0, by, bzFront - 0.18, bx1, by + 1.02, bzFront + 0.16, stoneDark);
    box(bx0 - 0.04, by + 1.00, bzFront - 0.34, bx1 + 0.04, by + 1.10, bzFront + 0.22, dark);
    box(bx0 - 0.04, by + 1.08, bzFront + 0.18, bx1 + 0.04, by + 1.13, bzFront + 0.24, gold);
    if (P?.addBox) P.addBox(bx0 - 0.1, by, bzFront - 0.22, bx1 + 0.1, by + 1.55, bzFront + 0.24, 'upper-booth-front-wall');
    // Enclosed booth side wing walls & brass-capped pillars (panoramic front stays wide open so court + scoreboard are 100% unobstructed)
    for (const sx of [bx0, bx1]) {
      const w0 = sx === bx0 ? bx0 : bx1 - 0.26;
      const w1 = sx === bx0 ? bx0 + 0.26 : bx1;
      box(w0, by, bzBack, w1, by + 3.25, bzFront + 0.14, stoneDark);
      box(w0 - 0.02, by + 3.15, bzBack, w1 + 0.02, by + 3.32, bzFront + 0.18, gold);
      if (P?.addBox) P.addBox(w0, by, bzBack, w1, by + 3.3, bzFront + 0.16, 'upper-booth-side-wall');
    }
    // Back booth wall + high lintel (high enough at by+3.35 that it never blocks the jumbo scoreboard!)
    box(bx0, by, bzBack - 0.24, bx1, by + 3.35, bzBack + 0.04, dark);
    box(bx0, by + 3.22, bzBack - 0.05, bx1, by + 3.44, bzFront + 0.22, dark);
    box(bx0 - 0.04, by + 3.20, bzFront + 0.18, bx1 + 0.04, by + 3.30, bzFront + 0.26, gold);
    if (P?.addBox) P.addBox(bx0, by, bzBack - 0.3, bx1, by + 3.4, bzBack + 0.08, 'upper-booth-back-wall');
    // Warm overhead booth sconce light strip
    box(cx - 3.6, by + 3.16, bzBack + 0.4, cx + 3.6, by + 3.22, bzBack + 0.56, glowWarm);
    // 3 plush crimson-and-gold booth armchairs right behind the fixed counter wall facing the court & scoreboard
    const seatZ = bzFront - 0.86;
    for (const ox of [-2.0, 0, 2.0]) {
      box(cx + ox - 0.42, by, seatZ - 0.38, cx + ox + 0.42, by + 0.48, seatZ + 0.36, crimson);
      box(cx + ox - 0.42, by + 0.48, seatZ - 0.42, cx + ox + 0.42, by + 1.15, seatZ - 0.24, crimson);
      box(cx + ox - 0.46, by + 0.45, seatZ - 0.36, cx + ox - 0.36, by + 0.72, seatZ + 0.32, gold);
      box(cx + ox + 0.36, by + 0.45, seatZ - 0.36, cx + ox + 0.46, by + 0.72, seatZ + 0.32, gold);
    }
    // Perimeter safety collision along the rest of the North/South/East/West upper front parapet so you can't walk off anywhere
    if (P?.addBox) {
      const fIns = IN0 + RUN;
      P.addBox(x0 + fIns, UP0 - RISE, z0 + fIns - 0.2, bx0, UP0 + 0.85, z0 + fIns + 0.25, 'upper-lip-nw');
      P.addBox(bx1, UP0 - RISE, z0 + fIns - 0.2, x1 - fIns, UP0 + 0.85, z0 + fIns + 0.25, 'upper-lip-ne');
      P.addBox(x0 + fIns, UP0 - RISE, z1 - fIns - 0.25, x1 - fIns, UP0 + 0.85, z1 - fIns + 0.2, 'upper-lip-s');
      P.addBox(x0 + fIns - 0.2, UP0 - RISE, z0 + fIns, x0 + fIns + 0.25, UP0 + 0.85, z1 - fIns, 'upper-lip-w');
      P.addBox(x1 - fIns - 0.25, UP0 - RISE, z0 + fIns, x1 - fIns + 0.2, UP0 + 0.85, z1 - fIns, 'upper-lip-e');
    }
  }

  // ---------------- the canopy
  const CAN0 = RIM + 3.8, CAN1 = CAN0 + 2.6, OCIN = Math.min(hw, hd) - 5.2;
  {
    const rO = ring(0.8), rJ = ring(OCIN);
    add(annulus(rJ, rO, CAN0, CAN1), new THREE.MeshStandardMaterial({ map: T.membrane, roughness: 0.7, side: THREE.DoubleSide }), true);
    add(strip(rO, 0.0, CAN1, 0.0, CAN1 + 1.1, false), steel, false);
    add(strip(rO, 0.03, CAN1 + 0.35, 0.03, CAN1 + 0.6, false), glowWarm, false);
    add(strip(rJ, 0, CAN0 - 0.9, 0, CAN0 + 0.1, false), steel, false);
    add(strip(rJ, -0.04, CAN0 - 0.75, -0.04, CAN0 - 0.5, false), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, emissive: 0xdfe9ff, emissiveIntensity: 1.0, roughness: 0.5 }), false);
    const tr = new Batch(UNIT(), steel, 8000);
    for (const p of ring(0.8, 4.2)) {
      const ix = p[0] - p[2] * (OCIN - 0.8), iz = p[1] - p[3] * (OCIN - 0.8);
      const top0 = new THREE.Vector3(p[0], CAN1 + 1.1, p[1]), top1 = new THREE.Vector3(ix, CAN0 + 0.1, iz);
      const bot0 = new THREE.Vector3(p[0], CAN1 - 1.7, p[1]), bot1 = new THREE.Vector3(ix, CAN0 - 0.9, iz);
      beam(tr, top0, top1, 0.22); beam(tr, bot0, bot1, 0.2);
      const K = 6;
      for (let j = 0; j < K; j++) {
        const a = new THREE.Vector3().lerpVectors(top0, top1, j / K), b = new THREE.Vector3().lerpVectors(bot0, bot1, j / K);
        const c = new THREE.Vector3().lerpVectors(top0, top1, (j + 1) / K), d = new THREE.Vector3().lerpVectors(bot0, bot1, (j + 1) / K);
        beam(tr, a, b, 0.1); beam(tr, j % 2 ? a : b, j % 2 ? d : c, 0.09);
      }
      beam(tr, new THREE.Vector3(p[0], 15.6, p[1]), top0, 0.34);
    }
    const pr = ring(OCIN, 1.0); for (let i = 0; i < pr.length; i++) { const a = pr[i], b = pr[(i + 1) % pr.length]; beam(tr, new THREE.Vector3(a[0], CAN0 - 0.9, a[1]), new THREE.Vector3(b[0], CAN0 - 0.9, b[1]), 0.16); }
    const pr2 = ring(0.8, 1.0); for (let i = 0; i < pr2.length; i++) { const a = pr2[i], b = pr2[(i + 1) % pr2.length]; beam(tr, new THREE.Vector3(a[0], CAN1 - 1.7, a[1]), new THREE.Vector3(b[0], CAN1 - 1.7, b[1]), 0.16); }
    tr.done(grp);
    // Weatherproof translucent architectural skylight glass roof sealing the oculus so rain never enters the stadium
    const skyGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(12, (hw - OCIN) * 2 + 2.5), Math.max(12, (hd - OCIN) * 2 + 2.5)),
      new THREE.MeshStandardMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0.25, side: THREE.DoubleSide })
    );
    skyGlass.rotation.x = -Math.PI / 2; skyGlass.position.set(mx0, CAN0 + 0.08, gm); grp.add(skyGlass);
    const rl = ring(OCIN - 0.4, 2.4), ringL = new Batch(UNIT(), lampMat, 400);
    for (const p of rl) ringL.add(p[0], CAN0 - 1.05, p[1], 0.5, 0.18, 0.3, Math.atan2(p[2], p[3]));
    ringL.done(grp);
  }

  // ---------------- floodlight masts and light cones
  const cones = [];
  {
    const heads = new Batch(UNIT(), lampMat, 400), frames = new Batch(UNIT(), dark, 100);
    for (const [fx, fz] of [[x0 + 1.5, z0 + 1.5], [x1 - 1.5, z0 + 1.5], [x0 + 1.5, z1 - 1.5], [x1 - 1.5, z1 - 1.5]]) {
      const top = CAN1 + 11;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.75, top - 12, 8), steel); mast.position.set(fx, 12 + (top - 12) / 2, fz); mast.castShadow = true; grp.add(mast);
      const ry = Math.atan2(cx - fx, cz - fz);
      frames.add(fx, top, fz, 6.4, 3.0, 0.5, ry);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
        const lx = (c - 4) * 0.68, ly = (r - 1.5) * 0.68;
        heads.add(fx + Math.cos(ry) * lx - Math.sin(ry) * 0.32, top + ly, fz - Math.sin(ry) * lx - Math.cos(ry) * 0.32, 0.56, 0.56, 0.16, ry);
      }
      const from = new THREE.Vector3(fx, top, fz), to = new THREE.Vector3(cx + (fx < cx ? -3 : 3), 0.3, cz + (fz < cz ? -2 : 2));
      const len = from.distanceTo(to), dir = new THREE.Vector3().subVectors(to, from).normalize();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.018, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      // light shafts are not added to the scene: inside the bowl the camera sits within the cones, and even faint double-sided
      // additive shells drew translucent sheets across the stands and court. The floodlight heads stay lit.
      cone.position.copy(from).addScaledVector(dir, len / 2); cone.visible = false; cones.push(cone);
    }
    heads.done(grp); frames.done(grp);
  }

  // ---------------- jumbo screens and LED ribbons
  const screens = [], ribbons = [];
  const mkScreen = (w, h) => { const c = canvas(w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, x: c.getContext('2d'), t }; };
  for (const sx of [-1, 1]) {
    const sc = mkScreen(1024, 600); screens.push({ ...sc, kind: 'jumbo' });
    const px = mx0 + sx * (hw - OCIN + 0.6), py = CAN0 - 5.8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(13, 7.6), new THREE.MeshBasicMaterial({ map: sc.t, toneMapped: false }));
    face.position.set(px - sx * 0.32, py, cz); face.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; grp.add(face);
    box(px - 0.3, py - 4.1, cz - 6.8, px + 0.3, py + 4.1, cz + 6.8, dark);
    box(px - 0.36, py + 4.1, cz - 6.9, px + 0.36, py + 4.35, cz + 6.9, gold);
    for (const dz of [-5.8, 5.8]) box(px - 0.12, py + 4.35, cz + dz - 0.12, px + 0.12, CAN0 - 0.9, cz + dz + 0.12, steel);
    const sc2 = mkScreen(1024, 576); screens.push({ ...sc2, kind: 'side' });
    const pz = cz + sx * (hd - OCIN + 0.6), py2 = CAN0 - 5.0;
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), new THREE.MeshBasicMaterial({ map: sc2.t, toneMapped: false }));
    f2.position.set(mx0, py2, pz - sx * 0.32); f2.rotation.y = sx > 0 ? Math.PI : 0; grp.add(f2);
    box(mx0 - 5.1, py2 - 3.0, pz - 0.3, mx0 + 5.1, py2 + 3.0, pz + 0.3, dark);
    box(mx0 - 5.2, py2 + 3.0, pz - 0.36, mx0 + 5.2, py2 + 3.22, pz + 0.36, gold);
  }
  for (const [ins, y] of [[6.28, 4.35], [IN0 + RUN + 0.14, UP0 - RISE - 0.85]]) {
    const rr = ring(ins), rb = mkScreen(4096, 160); ribbons.push(rb);
    rb.t.wrapS = THREE.RepeatWrapping; rb.t.repeat.x = Math.max(2, Math.round(rr.total / 26));
    add(strip(rr, -0.06, y - 0.42, -0.06, y + 0.42, true, 1), new THREE.MeshBasicMaterial({ map: rb.t, toneMapped: false }), false);
  }
  // 4-sided center-hung Jumbotron + Clubhouse / Sovereign's Box & Club Deck monitors so EVERY seat sees the live scoreboard
  if (screens[0]) {
    const sharedMat = new THREE.MeshBasicMaterial({ map: screens[0].t, toneMapped: false });
    const jy = CAN0 - 7.6;
    box(cx - 4.1, jy - 2.35, cz - 4.1, cx + 4.1, jy + 2.35, cz + 4.1, dark);
    box(cx - 4.2, jy + 2.35, cz - 4.2, cx + 4.2, jy + 2.55, cz + 4.2, gold);
    box(cx - 4.2, jy - 2.55, cz - 4.2, cx + 4.2, jy - 2.35, cz + 4.2, gold);
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) box(cx + dx - 0.08, jy + 2.55, cz + dz - 0.08, cx + dx + 0.08, CAN0 - 0.8, cz + dz + 0.08, steel);
    for (const [ox, oz, ry] of [[0, 4.16, 0], [0, -4.16, Math.PI], [4.16, 0, Math.PI / 2], [-4.16, 0, -Math.PI / 2]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 4.4), sharedMat);
      m.position.set(cx + ox, jy, cz + oz); m.rotation.y = ry; grp.add(m);
    }
    // Sovereign's Box / Clubhouse live wall-mounted scoreboard monitors (both sides of the box)
    const bx = x0 + 3.6;
    for (const sz of [-1, 1]) {
      const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.45), sharedMat);
      tv.position.set(bx + 0.8, CLUB + 2.55, cz + sz * 3.72);
      tv.rotation.y = sz > 0 ? Math.PI - 0.25 : 0.25;
      grp.add(tv);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(2.64, 1.58, 0.1), dark);
      fr.position.set(bx + 0.8, CLUB + 2.55, cz + sz * 3.79);
      fr.rotation.y = tv.rotation.y;
      grp.add(fr);
    }
    // Under-balcony Club Deck scoreboard monitors spaced round the entire Club ring
    for (const p of ring(2.8, 18)) {
      const ry = Math.atan2(cx - p[0], cz - p[1]);
      const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.38), sharedMat);
      tv.position.set(p[0], CLUB + 2.75, p[1]); tv.rotation.y = ry; grp.add(tv);
    }
  }

  // ---------------- grass, apron, court, benches, press, cameras
  {
    const ix0 = x0 + 9, ix1 = x1 - 9, iz0 = z0 + 8, iz1 = z1 - 8;
    const plane = (w, d, m, y, x = cx, z = cz) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); me.receiveShadow = true; grp.add(me); return me; };
    // Full expanded stadium interior concourse floor slab (prevents any street or outside grass bleed inside the expanded bowl)
    plane(W - 1.2, D - 1.2, new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.88 }), 0.198, mx0, gm);
    plane(W - 14.0, D - 14.0, new THREE.MeshStandardMaterial({ map: T.turf, roughness: 0.95 }), 0.205, mx0, gm);
    // Tight, coherent pro-arena Lower Bowl hugging the court apron and climbing seamlessly to the Club Deck
    {
      // Guaranteed clearance outside the 32.6m x 20.6m gold court apron (+1.4m walkway buffer on all sides — zero encroachment!)
      const maxIn = Math.max(3.6, Math.min(hw - 17.7, hd - 11.9));
      const LB_IN0 = Math.max(2.2, Math.min(6.25, maxIn - 3.0));
      const LB_ROWS = Math.max(3, Math.min(5, Math.round((maxIn - LB_IN0) / 0.78)));
      const LB_RUN = (maxIn - LB_IN0) / LB_ROWS;
      const LB_RISE = Math.min(0.58, (CLUB - 0.55) / LB_ROWS);
      const lbSeats = new Batch(seatGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), 20000);
      // Sleek courtside front dasher wall with gold coping framing row 0 right beside the court apron
      const rFront = ring(maxIn);
      add(strip(rFront, 0, 0.20, 0, 0.95, false), new THREE.MeshStandardMaterial({ color: 0x182236, roughness: 0.55 }), false);
      add(strip(rFront, -0.02, 0.90, -0.02, 1.00, false), gold, false);
      for (let r = 0; r < LB_ROWS; r++) {
        const ins = maxIn - (r + 1) * LB_RUN;
        const y = 0.42 + r * LB_RISE;
        add(annulus(ring(ins + LB_RUN), ring(ins), y), concrete, false);
        add(strip(ring(ins + LB_RUN), 0, Math.max(0.20, y - LB_RISE), 0, y, false), stoneDark, false);
        for (const p of ring(ins + LB_RUN * 0.48, 0.72)) {
          if (aisleAt(p) || (p[0] > x1 - 5.5 && Math.abs(p[1] - gm) < 4.5)) continue;
          const yaw = Math.atan2(cx - p[0], cz - p[1]);
          lbSeats.add(p[0], y, p[1], 1, 1, 1, yaw, 0, 0, r % 2 ? 0xd8681a : 0x1a2234);
          crowdSpots.push({ x: p[0], y, z: p[1], yaw, tier: 0, row: r });
        }
      }
      add(strip(ring(LB_IN0), 0, 0.20, 0, 0.42 + (LB_ROWS - 1) * LB_RISE, true), stoneDark, false);   // closes the back of the bowl to the concourse
      lbSeats.done(grp);
    }
    plane(32.6, 20.6, new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.5 }), 0.209);
    plane(32.0, 20.0, new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.6 }), 0.212);
    plane(22.0, 12.6, new THREE.MeshStandardMaterial({ map: T.court, roughness: 0.28, metalness: 0.05 }), 0.236);
    const line = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.4 });
    const ln = (ax0, az0, ax1, az1) => box(ax0, 0.238, az0, ax1, 0.244, az1, line).castShadow = false;
    ln(cx - 9, cz - 5, cx + 9, cz - 4.88); ln(cx - 9, cz + 4.88, cx + 9, cz + 5); ln(cx - 9, cz - 5, cx - 8.88, cz + 5); ln(cx + 8.88, cz - 5, cx + 9, cz + 5);
    ln(cx - 0.04, cz - 5, cx + 0.04, cz + 5);
    for (const sx of [-1, 1]) ln(cx + sx * 4.5 - 0.04, cz - 5, cx + sx * 4.5 + 0.04, cz + 5);
    const cc = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.83, 48), line); cc.rotation.x = -Math.PI / 2; cc.position.set(cx, 0.241, cz); grp.add(cc);
    const netSc = mkScreen(1024, 128);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.88), new THREE.MeshBasicMaterial({ map: netSc.t, transparent: true, side: THREE.DoubleSide })); net.position.set(cx, 0.68, cz); net.rotation.y = Math.PI / 2; grp.add(net);
    const courtNorthSc = mkScreen(1024, 192), courtSouthSc = mkScreen(1024, 192);
    plane(11.8, 1.9, new THREE.MeshBasicMaterial({ map: courtNorthSc.t, transparent: true }), 0.242, cx, cz - 6.05);
    const cs = plane(11.8, 1.9, new THREE.MeshBasicMaterial({ map: courtSouthSc.t, transparent: true }), 0.242, cx, cz + 6.05);
    cs.rotation.z = Math.PI;
    var adSpots = { net: netSc, courtNorth: courtNorthSc, courtSouth: courtSouthSc };
    // Fenced court rebound perimeter (steel posts, top/bottom rails, and diamond chain-link wire mesh around the court)
    {
      const fc = canvas(128, 128), fx = fc.getContext('2d');
      fx.clearRect(0, 0, 128, 128);
      fx.strokeStyle = 'rgba(235,242,250,0.92)'; fx.lineWidth = 3.2;
      for (let k = -128; k < 256; k += 16) {
        fx.beginPath(); fx.moveTo(k, 0); fx.lineTo(k + 128, 128); fx.stroke();
        fx.beginPath(); fx.moveTo(k + 128, 0); fx.lineTo(k, 128); fx.stroke();
      }
      const meshTex = tex(fc, true);
      meshTex.repeat.set(18, 1.0);
      const meshMat = new THREE.MeshStandardMaterial({ map: meshTex, transparent: true, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.55 });
      const fxW = 11.2, fzD = 6.45, fh = 0.88, fy0 = 0.24;
      const addFenceRun = (xA, zA, xB, zB) => {
        const len = Math.hypot(xB - xA, zB - zA), mx = (xA + xB) / 2, mz = (zA + zB) / 2, ang = Math.atan2(xB - xA, zB - zA);
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, fh), meshMat);
        panel.position.set(mx, fy0 + fh / 2, mz); panel.rotation.y = ang + Math.PI / 2; grp.add(panel);
        // top & bottom steel rails
        for (const ry of [fy0 + 0.08, fy0 + fh]) {
          const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 8), steel);
          rail.position.set(mx, ry, mz); rail.rotation.z = Math.PI / 2; rail.rotation.y = ang + Math.PI / 2; grp.add(rail);
        }
        // vertical fence posts every ~3.2m
        const steps = Math.max(2, Math.round(len / 3.2));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, fh + 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.45, metalness: 0.7 }));
          post.position.set(xA + (xB - xA) * t, fy0 + fh / 2, zA + (zB - zA) * t); grp.add(post);
        }
      };
      // North & South rebound walls (with clean 2.2m center gate openings for officials/players)
      addFenceRun(cx - fxW, cz - fzD, cx - 1.1, cz - fzD);
      addFenceRun(cx + 1.1, cz - fzD, cx + fxW, cz - fzD);
      addFenceRun(cx - fxW, cz + fzD, cx - 1.1, cz + fzD);
      addFenceRun(cx + 1.1, cz + fzD, cx + fxW, cz + fzD);
      // West & East end-wall rebound fences
      addFenceRun(cx - fxW, cz - fzD, cx - fxW, cz + fzD);
      addFenceRun(cx + fxW, cz - fzD, cx + fxW, cz + fzD);
    }
    // Dedicated LED Live Player Stats Sheet Scoreboard mounted on the East Arena Wall facing the court & Sovereign's Box
    var statsBoard = mkScreen(1024, 512);
    {
      const sbx = cx + Math.min(24.0, hw - 7.8), sby = 11.8;
      const sbFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 13.4), new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.5, metalness: 0.4 }));
      sbFrame.position.set(sbx, sby, cz); grp.add(sbFrame);
      const sbFace = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 5.7), new THREE.MeshBasicMaterial({ map: statsBoard.t, toneMapped: false }));
      sbFace.position.set(sbx - 0.26, sby, cz); sbFace.rotation.y = -Math.PI / 2; grp.add(sbFace);
      for (const dz of [-4.8, 4.8]) box(sbx - 0.12, sby + 3.1, cz + dz - 0.12, sbx + 0.12, CAN0 - 0.6, cz + dz + 0.12, steel);
    }
    box(cx - 0.012, 1.1, cz - 5.2, cx + 0.012, 1.15, cz + 5.2, new THREE.MeshStandardMaterial({ color: 0xeeeae0 }));
    for (const sz of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8), steel); post.position.set(cx, 0.74, cz + sz * 5.2); grp.add(post); }
    // 3D Head Referee at center-net + 2 Baseline Line Judges in black-and-white striped officiating shirts
    {
      const rc = canvas(128, 128), rx = rc.getContext('2d');
      for (let i = 0; i < 8; i++) { rx.fillStyle = i % 2 ? '#111318' : '#f7f5f0'; rx.fillRect(i * 16, 0, 16, 128); }
      const refShirt = new THREE.MeshStandardMaterial({ map: tex(rc), roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -4 });
      const addOfficial = (ox, oz, ry, raised = false, seed = 'ref1') => {
        const rg = new THREE.Group(); rg.position.set(ox, 0.24, oz); rg.rotation.y = ry;
        if (raised) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 0.7), steel); st.position.y = 0.375; rg.add(st);
          const pl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.76), gold); pl.position.y = 0.78; rg.add(pl);
        }
        const by = raised ? 0.82 : 0;
        const look = randomLook(seed, { fem: seed === 'ref3' });
        look[1] = 0xf4f4f0; look[2] = 0xf4f4f0; look[11] = 6; look[20] = 0x121419; look[22] = 0; look[29] = 0;
        // the realistic figure in the official's striped shirt (human.js); the sculpted one wears panels over its own
        const refKit = { detail: 0, real: true, kit: { kit: { key: 'official', base: '#f4f4f0', second: '#121419', trim: '#121419', shorts: '#121419', socks: '#121419' }, name: '', num: '', ref: true } };
        const rig = buildCharacter(look, refKit);
        rig.mesh.position.y = by;
        // striped referee jersey front & back panels + silver whistle on chest
        if (rig.bones?.chest) {
          const rf = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.29), refShirt); rf.position.set(0, 0.02, 0.148); rf.visible = !rig.real;
          const rb = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.30), refShirt); rb.position.set(0, 0.02, -0.144); rb.rotation.y = Math.PI; rb.visible = !rig.real;
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.06, 8), steel); wh.position.set(0, 0.11, 0.165); wh.rotation.z = Math.PI / 2;
          rig.bones.chest.add(rf, rb, wh);
          // built before the people arrived: take them on when they do, and drop the panels
          if (!rig.real) whenHuman(() => { if (realify(rig, look, refKit)) { rf.visible = false; rb.visible = false; } });
        }
        if (rig.bones?.upperArmL) rig.bones.upperArmL.rotation.x = -0.25;
        if (rig.bones?.upperArmR) rig.bones.upperArmR.rotation.x = -0.35;
        rg.add(rig.mesh);
        grp.add(rg);
      };
      addOfficial(cx, cz - 5.75, 0, true, 'ref1');           // Head Referee at center net
      addOfficial(cx - 9.6, cz + 5.5, Math.PI, false, 'ref2'); // West Baseline Line Judge
      addOfficial(cx + 9.6, cz + 5.5, Math.PI, false, 'ref3'); // East Baseline Line Judge
      // Immediate Royal Orange fascia rim where the bottom bowl meets the first floor
      add(strip(ring(6.32), 0, 0.24, 0, 1.15, false), orange, false);
      add(strip(ring(6.34), -0.02, 1.08, -0.02, 1.16, false), gold, false);

      // Dynamic Real-Team Sideline Benches (Home South-West & Away South-East) — automatically match the ACTUAL live matchup's clubs, colors, and 6-man rosters!
      var benchGrp = new THREE.Group(); grp.add(benchGrp);
      var _lastBenchKey = '';
      var refreshBenches = (homeClub, awayClub, homeStarter = '', awayStarter = '') => {
        const hColHex = typeof homeClub?.col === 'string' ? parseInt(homeClub.col.replace('#', ''), 16) : (homeClub?.col || 0xd8681a);
        const aColHex = typeof awayClub?.col === 'string' ? parseInt(awayClub.col.replace('#', ''), 16) : (awayClub?.col || 0x1c4f8a);
        const hList = (homeClub?.players || []).filter((p) => p.name !== homeStarter).slice(0, 5);
        const aList = (awayClub?.players || []).filter((p) => p.name !== awayStarter).slice(0, 5);
        const key = `${homeClub?.name||''}|${hColHex}|${hList.map(p=>p.name).join(',')}|${awayClub?.name||''}|${aColHex}|${aList.map(p=>p.name).join(',')}`;
        if (key === _lastBenchKey) return;
        _lastBenchKey = key;
        while (benchGrp.children.length) benchGrp.remove(benchGrp.children[0]);
        const buildSide = (bx0, bz, ry, teamCol, sideTag, rosterList, coachObj) => {
          const mkBox = (ax0, ay0, az0, ax1, ay1, az1, mat) => {
            const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(ax1 - ax0), Math.abs(ay1 - ay0), Math.abs(az1 - az0)), mat);
            me.position.set((ax0 + ax1) / 2, (ay0 + ay1) / 2, (az0 + az1) / 2); benchGrp.add(me);
          };
          mkBox(bx0 - 3.6, 0.24, bz - 0.32, bx0 + 3.6, 0.64, bz + 0.32, new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.6 }));
          mkBox(bx0 - 3.65, 0.62, bz - 0.34, bx0 + 3.65, 0.68, bz + 0.34, gold);
          const backZ = bz + (ry === 0 ? -0.30 : 0.30);
          mkBox(bx0 - 3.6, 0.64, backZ - 0.05, bx0 + 3.6, 1.22, backZ + 0.05, new THREE.MeshStandardMaterial({ color: teamCol, roughness: 0.55 }));
          const slots = [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0];
          slots.forEach((dx, idx) => {
            const isCoach = idx === 0;
            const pl = !isCoach ? rosterList[idx - 1] : null;
            const seedStr = isCoach ? (coachObj?.name || (sideTag + '-head-coach')) : (pl?.name || (sideTag + '-roster-' + idx));
            const lk = randomLook(seedStr, { suit: isCoach ? 0x151922 : teamCol, shirt: 0xf4f2ec });
            lk[11] = isCoach ? 1 : 6; lk[22] = 0; lk[29] = 0;
            const bc = buildCharacter(lk, { detail: 0 });
            bc.mesh.position.set(bx0 + dx, 0.24, isCoach ? bz + (ry === 0 ? 0.55 : -0.55) : bz - 0.04);
            bc.mesh.rotation.y = ry;
            const b = bc.bones || {};
            if (!isCoach) {
              if (b.hips) b.hips.position.y = (bc.dims?.hipY ?? 0.92) - 0.28;
              if (b.thighL) b.thighL.rotation.x = -1.42;
              if (b.thighR) b.thighR.rotation.x = -1.42;
              if (b.shinL) b.shinL.rotation.x = 1.38;
              if (b.shinR) b.shinR.rotation.x = 1.38;
            } else {
              const cb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.02), new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.6 }));
              cb.position.set(0.22, 1.12, 0.24); cb.rotation.x = -0.6; bc.mesh.add(cb);
            }
            benchGrp.add(bc.mesh);
          });
        };
        buildSide(cx - 5.2, cz + 7.65, Math.PI, hColHex, homeClub?.name || 'home-kings', hList, homeClub?.coach);
        buildSide(cx + 5.2, cz + 7.65, Math.PI, aColHex, awayClub?.name || 'away-club', aList, awayClub?.coach);
      };
      refreshBenches({ name: 'Nieuw Oranje Kings', col: '#e07a2e', players: [] }, { name: 'Visiting Club', col: '#232832', players: [] });

      // Live Stadium Production Crew (all full detail:0 real sculpted-face citizens!)
      // 1. Live Sound Producer / DJ at illuminated mixer console beside the Press Desk
      {
        const spx = cx + 4.2, spz = cz - 7.45;
        box(spx - 0.9, 0.24, spz - 0.45, spx + 0.9, 1.05, spz + 0.45, new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.5 }));
        box(spx - 0.85, 1.05, spz - 0.40, spx + 0.85, 1.12, spz + 0.38, new THREE.MeshStandardMaterial({ color: 0x0d121c, emissive: 0xe8721c, emissiveIntensity: 0.7 }));
        const lk = randomLook('sound-producer', { suit: 0x1c2230, shirt: 0xe8721c }); lk[11] = 1; lk[22] = 0; lk[29] = 0;
        const spRig = buildCharacter(lk, { detail: 0 });
        spRig.mesh.position.set(spx, 0.24, spz - 0.62); spRig.mesh.rotation.y = 0;
        if (spRig.bones?.upperArmL) spRig.bones.upperArmL.rotation.x = -0.65;
        if (spRig.bones?.upperArmR) spRig.bones.upperArmR.rotation.x = -0.58;
        grp.add(spRig.mesh);
      }
      // 2. Two Court-side Broadcast Camera Operators (West & East baselines)
      for (const [camX, camZ, camRy, tag] of [[cx - 12.2, cz - 2.2, Math.PI / 2, 'cam-op-west'], [cx + 12.2, cz + 2.2, -Math.PI / 2, 'cam-op-east']]) {
        const lk = randomLook(tag, { suit: 0x20252e, shirt: 0xf0ede6 }); lk[11] = 6; lk[22] = 0; lk[29] = 0;
        const op = buildCharacter(lk, { detail: 0 });
        op.mesh.position.set(camX, 0.24, camZ); op.mesh.rotation.y = camRy;
        if (op.bones?.upperArmL) op.bones.upperArmL.rotation.x = -0.7;
        if (op.bones?.upperArmR) op.bones.upperArmR.rotation.x = -0.7;
        grp.add(op.mesh);
        // Broadcast camera on tripod right in front of operator
        const tx = camX + Math.sin(camRy) * 0.65, tz = camZ + Math.cos(camRy) * 0.65;
        const trip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 1.35, 8), dark); trip.position.set(tx, 0.92, tz); grp.add(trip);
        const camB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.44), dark); camB.position.set(tx, 1.62, tz); camB.rotation.y = camRy; grp.add(camB);
      }
      // 3. Two Baseline Ball Crew Attendants in team-trimmed polos
      for (const [bx, bz, bry, tag] of [[cx - 10.6, cz - 5.4, Math.PI / 4, 'ball-crew-1'], [cx + 10.6, cz + 5.4, -Math.PI * 0.75, 'ball-crew-2']]) {
        const lk = randomLook(tag, { suit: 0xd8681a, shirt: 0xfaf7f0 }); lk[11] = 6; lk[22] = 0; lk[29] = 0;
        const bc = buildCharacter(lk, { detail: 0 });
        bc.mesh.position.set(bx, 0.24, bz); bc.mesh.rotation.y = bry;
        grp.add(bc.mesh);
      }
      // 4. Two Admissions Gate Ushers in navy-and-gold blazers flanking the Grand Entrance
      for (const [uz, tag] of [[gm - 3.6, 'usher-north'], [gm + 3.6, 'usher-south']]) {
        const lk = randomLook(tag, { suit: 0x16223c, shirt: 0xf5f2ea }); lk[11] = 1; lk[22] = 0; lk[29] = 0;
        const ush = buildCharacter(lk, { detail: 0 });
        ush.mesh.position.set(x1 + 1.5, 0.15, uz); ush.mesh.rotation.y = Math.PI / 2;
        grp.add(ush.mesh);
      }
    }
    box(cx - 3, 0.93, cz - 7.45, cx + 3, 1.03, cz - 6.55, new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.5 }));
    box(cx - 3, 0.22, cz - 7.45, cx + 3, 0.94, cz - 7.39, navy);
    for (let i = -2; i <= 2; i++) {
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.35, 6), dark); mic.position.set(cx + i * 1.1, 1.2, cz - 7.1); grp.add(mic);
      box(cx + i * 1.1 - 0.25, 1.03, cz - 6.78, cx + i * 1.1 + 0.25, 1.35, cz - 6.74, new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0x2a4a7a, emissiveIntensity: 0.8 }));
    }
    // Three real buildCharacter broadcast announcers seated behind the press desk microphones calling the game
    {
      const chairM = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.65 });
      const hsM = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.4, metalness: 0.5 });
      const names = [
        { i: -1.1, seed: 'announcer-pxp', fem: false, suit: 0x1a2740 },
        { i: 0.0,  seed: 'announcer-color', fem: true, suit: 0x5c1d28 },
        { i: 1.1,  seed: 'announcer-analyst', fem: false, suit: 0x22262e },
      ];
      for (const a of names) {
        const ax = cx + a.i, az = cz - 7.72;
        // broadcast chair
        box(ax - 0.26, 0.22, az - 0.24, ax + 0.26, 0.64, az + 0.22, chairM);
        box(ax - 0.26, 0.64, az - 0.26, ax + 0.26, 1.24, az - 0.18, chairM);
        const look = randomLook(a.seed, { fem: a.fem, suit: a.suit });
        look[22] = 0; look[29] = 0;
        const rig = buildCharacter(look, { detail: 0 });
        rig.mesh.position.set(ax, 0.24, az + 0.04);
        rig.mesh.rotation.y = 0; // face +z toward the court
        const b = rig.bones || {};
        if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - 0.28;
        if (b.thighL) b.thighL.rotation.x = -1.42;
        if (b.thighR) b.thighR.rotation.x = -1.42;
        if (b.shinL) b.shinL.rotation.x = 1.38;
        if (b.shinR) b.shinR.rotation.x = 1.38;
        if (b.upperArmL) { b.upperArmL.rotation.x = -0.68; b.upperArmL.rotation.z = 0.12; }
        if (b.upperArmR) { b.upperArmR.rotation.x = -0.72; b.upperArmR.rotation.z = -0.12; }
        if (b.foreArmL) b.foreArmL.rotation.x = -0.45;
        if (b.foreArmR) b.foreArmR.rotation.x = -0.52;
        // broadcast headset + boom microphone on head
        if (b.head) {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 18, Math.PI), hsM);
          band.position.set(0, 0.10, 0);
          const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 10), hsM); earL.rotation.z = Math.PI / 2; earL.position.set(-0.11, 0.07, 0);
          const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 10), hsM); earR.rotation.z = Math.PI / 2; earR.position.set(0.11, 0.07, 0);
          const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6), hsM); boom.rotation.x = Math.PI / 2; boom.position.set(0.07, 0.03, 0.08);
          b.head.add(band, earL, earR, boom);
        }
        grp.add(rig.mesh);
      }
    }
    {
      const gx = cx + 10.0, gz = cz + 6.2;
      box(gx - 1.2, 3.1, gz - 1.0, gx + 1.2, 3.25, gz + 1.0, steel);
      for (const [dx, dz] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) box(gx + dx - 0.06, 0.21, gz + dz - 0.06, gx + dx + 0.06, 3.1, gz + dz + 0.06, steel);
      const buildBroadcastCam = (px, py, pz, yaw, pitch = -0.22) => {
        const cg = new THREE.Group(); cg.position.set(px, py, pz); cg.rotation.y = yaw;
        const matte = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.42, metalness: 0.55 });
        const chrome = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
        const lensGlass = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.08, metalness: 0.9, emissive: 0x0b1f3a, emissiveIntensity: 0.35 });
        const tallyRed = new THREE.MeshBasicMaterial({ color: 0xff2222 });
        // tripod / hydraulic pedestal
        const ph = py - (py > 3 ? 3.25 : 0.205);   // down to the gantry deck or the arena floor
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, ph, 10), matte); ped.position.y = -ph / 2; cg.add(ped);
        const head = new THREE.Group(); head.rotation.x = pitch; cg.add(head);
        // studio camera body + top handle
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.54), matte); head.add(body);
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.38), chrome); topBar.position.set(0, 0.19, 0); head.add(topBar);
        // telephoto zoom lens barrel + hood + glass element
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.38, 16), matte); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.01, 0.44); head.add(barrel);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.04, 16), chrome); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.01, 0.42); head.add(ring);
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.02, 16), lensGlass); glass.rotation.x = Math.PI / 2; glass.position.set(0, 0.01, 0.63); head.add(glass);
        // glowing red LIVE tally light on top front
        const tally = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.04), tallyRed); tally.position.set(0, 0.17, 0.24); head.add(tally);
        // rear broadcast monitor / viewfinder + pan handle
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.04), new THREE.MeshBasicMaterial({ color: 0x1d4ed8 })); mon.position.set(0, 0.16, -0.30); head.add(mon);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.46, 8), chrome); arm.rotation.x = Math.PI / 2.4; arm.position.set(0.16, -0.06, -0.44); head.add(arm);
        grp.add(cg);
      };
      // Main TV gantry broadcast cameras + corner bowl cameras showcasing the entire stadium
      buildBroadcastCam(gx - 0.65, 3.65, gz - 0.3, -0.55, -0.24);
      buildBroadcastCam(gx + 0.65, 3.65, gz - 0.3, -0.65, -0.20);
      buildBroadcastCam(cx - 12.4, 2.25, cz - 7.8, 0.85, -0.14);
      buildBroadcastCam(cx + 12.4, 2.25, cz + 7.8, -2.30, -0.14);
      box(gx - 1.2, 4.2, gz - 1.02, gx + 1.2, 4.25, gz - 0.98, steel);
    }
    {
      const bx = cx - 8.8, bz = cz - 6.6;
      box(bx - 0.6, 0.21, bz - 0.5, bx + 0.6, 0.8, bz + 0.5, dark);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), steel); col.position.set(bx, 1.6, bz); grp.add(col);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.16, 0.16), steel); arm.position.set(bx + 2.6, 3.4, bz + 0.7); arm.rotation.z = 0.4; arm.rotation.y = 0.25; grp.add(arm);
      box(bx + 5.3, 4.4, bz + 1.3, bx + 5.8, 4.7, bz + 1.6, dark);
    }
  }

  // ---------------- walkable multi-floor stadium decks (Club, Upper, Overhead Catwalk)
  const OH = CAN0 - 3.6;
  {
    // sleek steel overhead catwalk ring just inside the canopy oculus
    const rOHo = ring(OCIN - 2.2), rOHi = ring(OCIN);
    add(annulus(rOHi, rOHo, OH), steel, false);
    const hang = new Batch(UNIT(), steel, 200), hh = CAN0 - 0.9 - OH;
    for (const p of ring(OCIN - 0.08, 3.2)) hang.add(p[0], OH + hh / 2, p[1], 0.07, hh, 0.07);
    hang.done(grp);
    add(strip(rOHi, 0, OH, 0, OH + 1.05, false), new THREE.MeshStandardMaterial({ color: 0xd4af37, transparent: true, opacity: 0.38, roughness: 0.3, side: THREE.DoubleSide }), false);
    // register proportional walkable floor slabs on Physics for every level
    const ph = G.phys;
    if (ph?.addBox) {
      const addRingWalk = (ins0, ins1, yTop) => {
        const yBot = yTop - 0.3;
        ph.addBox(x0 + ins0, yBot, z0 + ins0, x1 - ins0, yTop, z0 + ins1, 'floor');
        ph.addBox(x0 + ins0, yBot, z1 - ins1, x1 - ins0, yTop, z1 - ins0, 'floor');
        ph.addBox(x0 + ins0, yBot, z0 + ins0, x0 + ins1, yTop, z1 - ins0, 'floor');
        ph.addBox(x1 - ins1, yBot, z0 + ins0, x1 - ins0, yTop, z1 - ins0, 'floor');
      };
      const addRingGuard = (ins, yTop) => {
        const t = 0.28, h = 1.05;
        ph.addBox(x0 + ins, yTop, z0 + ins, x1 - ins, yTop + h, z0 + ins + t, 'rail');
        ph.addBox(x0 + ins, yTop, z1 - ins - t, x1 - ins, yTop + h, z1 - ins, 'rail');
        ph.addBox(x0 + ins, yTop, z0 + ins, x0 + ins + t, yTop + h, z1 - ins, 'rail');
        ph.addBox(x1 - ins - t, yTop, z0 + ins, x1 - ins, yTop + h, z1 - ins, 'rail');
      };
      addRingWalk(0.4, 6.4, CLUB);          // Floor 2: full Club Deck & seat rows
      ph.addBox(x0 + 1.6, CLUB - 0.1, cz - 4.4, x0 + 6.5, CLUB + 0.25, cz + 4.4, 'floor'); // Sovereign's Box raised platform
      addRingGuard(6.35, CLUB);
      addRingWalk(0.8, 9.2, UP0);           // Floor 3: Upper Grandstand front concourse
      for (let r = 0; r < ROWS; r++) addRingWalk(Math.max(0.4, IN0 - r * RUN - 0.15), IN0 - r * RUN + RUN + 0.15, UP0 + r * RISE); // stepped walkable rows
      addRingGuard(9.15, UP0);
      addRingWalk(OCIN - 2.6, OCIN + 0.4, OH);  // Floor 4: Overhead Broadcast Catwalk
      addRingGuard(OCIN + 0.25, OH);
    }
  }
  // keep crowd NPCs clear of the Sovereign's Box so nobody clips into the platform
  const cleanSpots = crowdSpots.filter((s) => !(s.tier === 1 && s.x < x0 + 6.8 && Math.abs(s.z - cz) < 4.8));
  crowdSpots.length = 0; crowdSpots.push(...cleanSpots);
  const _citPool = (G.seed?.npcs || []).filter(n => n?.name && !n.child);
  const announcers = [0, 1, 2].map(i => {
    const c = _citPool[(i * 7 + 3) % Math.max(1, _citPool.length)];
    return { name: c?.name || ['H. Van Tassel', 'M. Kip', 'E. De Peyster'][i], role: ['Play-by-Play', 'Color Analyst', 'Courtside Reporter'][i], citizenId: c?.id ?? null, offDutyInTown: true };
  });
  const floors = [
    { key: 'court', label: '1 · Court & Benches', x: cx, y: 0.24, z: cz + 9.2, yaw: Math.PI },
    { key: 'press', label: '2 · Press & Broadcast Desk', x: cx, y: 0.24, z: cz - 9.4, yaw: 0 },
    { key: 'sovereign', label: "3 · Sovereign's Box", x: x0 + 4.2, y: CLUB + 0.3, z: cz, yaw: Math.PI / 2 },
    { key: 'club', label: '4 · Club Deck', x: cx, y: CLUB + 0.3, z: z0 + 4.2, yaw: 0 },
    { key: 'upper', label: '5 · Upper Grandstand', x: cx, y: UP0 + 0.05, z: z0 + 6.4, yaw: 0 },
    { key: 'overhead', label: '6 · Overhead Catwalk', x: cx, y: OH + 0.05, z: z0 + OCIN - 1.1, yaw: 0 },
  ];

  // Register real interactive crowd seats in G.city.seats so the player can sit directly in the crowd (Courtside, Lower Bowl, Club Deck, Sovereign's Box, Upper Grandstand)
  const interactiveCrowdSeats = [];
  if (G.city) {
    G.city.seats ||= [];
    const addSit = (label, x, y, z, yaw, tier) => {
      const seatObj = { x, y: y + 0.42, z, yaw, room: 'stadium', kind: 'stand', label, ground: true, tier };
      G.city.seats.push(seatObj);
      interactiveCrowdSeats.push(seatObj);
    };
    const lb0 = crowdSpots.filter((s) => s.tier === 0);
    const lbMid = lb0[Math.floor(lb0.length * 0.25)] || { x: cx, y: 0.9, z: cz + 11.2, yaw: Math.PI };
    const lbNorth = lb0.find((s) => s.z < cz - 8 && Math.abs(s.x - cx) < 4) || { x: cx, y: 1.4, z: cz - 11.5, yaw: 0 };
    const clubSpot = crowdSpots.find((s) => s.tier === 1 && s.z < cz - 8 && Math.abs(s.x - cx) < 4) || { x: cx, y: CLUB, z: z0 + 5.2, yaw: 0 };
    const upSpot = crowdSpots.find((s) => s.tier === 2 && s.z < cz - 8 && Math.abs(s.x - cx) < 4) || { x: cx, y: UP0 + 0.8, z: z0 + 5.2, yaw: 0 };
    addSit('Courtside Lower Bowl', lbMid.x, lbMid.y, lbMid.z, lbMid.yaw, 0);
    addSit('North Lower Stand', lbNorth.x, lbNorth.y, lbNorth.z, lbNorth.yaw, 0);
    addSit("Sovereign's Box", x0 + 4.2, CLUB + 0.25, cz, Math.PI / 2, 1);
    addSit('Club Deck Seat', clubSpot.x, clubSpot.y, clubSpot.z, clubSpot.yaw, 1);
    addSit('Upper Viewing Booth', cx, UP0 + 0.08, z0 + IN0 + RUN - 0.84, 0, 2);
  }
  const floorsWithSeats = [
    { key: 'court', label: '1 · Courtside Seat', x: interactiveCrowdSeats[0]?.x ?? cx, y: (interactiveCrowdSeats[0]?.y ?? 0.9) - 0.42, z: interactiveCrowdSeats[0]?.z ?? (cz + 11.2), yaw: interactiveCrowdSeats[0]?.yaw ?? Math.PI, seat: interactiveCrowdSeats[0] },
    { key: 'north', label: '2 · North Lower Bowl', x: interactiveCrowdSeats[1]?.x ?? cx, y: (interactiveCrowdSeats[1]?.y ?? 1.4) - 0.42, z: interactiveCrowdSeats[1]?.z ?? (cz - 11.5), yaw: interactiveCrowdSeats[1]?.yaw ?? 0, seat: interactiveCrowdSeats[1] },
    { key: 'sovereign', label: "3 · Sovereign's Box", x: x0 + 4.2, y: CLUB + 0.25, z: cz, yaw: Math.PI / 2, seat: interactiveCrowdSeats[2] },
    { key: 'club', label: '4 · Club Deck', x: interactiveCrowdSeats[3]?.x ?? cx, y: (interactiveCrowdSeats[3]?.y ?? CLUB) - 0.42, z: interactiveCrowdSeats[3]?.z ?? (z0 + 5.2), yaw: interactiveCrowdSeats[3]?.yaw ?? 0, seat: interactiveCrowdSeats[3] },
    { key: 'upper', label: '5 · Upper Booth', x: cx, y: UP0 + 0.08, z: z0 + IN0 + RUN - 0.84, yaw: 0, seat: interactiveCrowdSeats[4] },
    { key: 'overhead', label: '6 · Overhead Catwalk', x: cx, y: OH + 0.05, z: z0 + OCIN - 1.1, yaw: 0, seat: null },
  ];
  G.stadium = { group: grp, seats: crowdSpots, crowdSeats: interactiveCrowdSeats, screens, ribbons, cones, adSpots, statsBoard, refreshBenches, announcers, S, RIM, CAN0, CLUB, UP0, OH, floors: floorsWithSeats };
  return G.stadium;
}

// ---------------- the home grounds of the other League cities ----------------
// Every other Pong League host city has its own physical ground on the edge of its capital, built in that city's own
// architecture (js/game/leagueid.js STYLES): Dutch stepped gables, harbour sheds and cranes, mill brick and a clock
// tower, iron trusses and furnace stacks, timber grandstands, prairie barn roofs, riverfront pilings, alpine chalets
// or a cedar coastal lodge. Each carries its club's colours, crest, name and banners. The bowl is the same size in
// every city: four stands round a grass pitch with the court laid in the middle, open at the south gate.
function hostTextures(id) {
  const key = id.st; hostTextures.cache ||= new Map(); if (hostTextures.cache.has(key)) return hostTextures.cache.get(key);
  const [p, s, tr] = id.cols, out = {};
  const mk = (w, h, draw, rep) => { const c = canvas(w, h), x = c.getContext('2d'); draw(x, w, h); return tex(c, rep); };
  out.brick = mk(256, 256, (x, w, h) => { x.fillStyle = '#6e6a64'; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { const v = Math.random(); x.fillStyle = 'rgb(' + Math.round(120 + v * 40) + ',' + Math.round(55 + v * 25) + ',' + Math.round(42 + v * 18) + ')'; x.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); } }, true);
  out.darkbrick = mk(256, 256, (x, w, h) => { x.fillStyle = '#3a302c'; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { const v = Math.random(); x.fillStyle = 'rgb(' + Math.round(80 + v * 30) + ',' + Math.round(42 + v * 18) + ',' + Math.round(34 + v * 14) + ')'; x.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); } }, true);
  out.timber = mk(256, 256, (x, w, h) => { for (let k = 0; k < 16; k++) { const v = Math.random(); x.fillStyle = 'rgb(' + Math.round(110 + v * 40) + ',' + Math.round(78 + v * 28) + ',' + Math.round(46 + v * 20) + ')'; x.fillRect(k * 16, 0, 15, h); for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(40,25,10,.18)'; x.fillRect(k * 16 + Math.random() * 14, Math.random() * h, 1, 20 + Math.random() * 60); } } }, true);
  out.corr = mk(128, 128, (x, w, h) => { for (let k = 0; k < 16; k++) { const g = x.createLinearGradient(k * 8, 0, k * 8 + 8, 0); g.addColorStop(0, '#6d757c'); g.addColorStop(0.5, '#a7aeb4'); g.addColorStop(1, '#5c646a'); x.fillStyle = g; x.fillRect(k * 8, 0, 8, h); } }, true);
  out.shingle = mk(128, 128, (x, w, h) => { x.fillStyle = '#5a4636'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let k = -1; k < 6; k++) { const v = Math.random(); x.fillStyle = 'rgb(' + Math.round(120 + v * 30) + ',' + Math.round(98 + v * 24) + ',' + Math.round(72 + v * 20) + ')'; x.fillRect(k * 24 + (r % 2) * 12 + 1, r * 16 + 1, 22, 14); } }, true);
  out.stone = mk(256, 256, (x, w, h) => { x.fillStyle = '#8d8880'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const v = 130 + Math.random() * 30; x.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 12) + ')'; x.fillRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } }, true);
  // the gate board: crest, ground name, club
  out.sign = mk(1024, 320, (x, w, h) => {
    x.fillStyle = p; x.fillRect(0, 0, w, h); x.strokeStyle = tr; x.lineWidth = 14; x.strokeRect(10, 10, w - 20, h - 20);
    drawCrest(x, 150, 160, 120, id, { field: p });
    x.textAlign = 'center'; x.fillStyle = tr; x.font = '700 78px Georgia, serif';
    let fs = 78; while (x.measureText(id.ground.toUpperCase()).width > 700 && fs > 30) { fs -= 3; x.font = '700 ' + fs + 'px Georgia, serif'; }
    x.fillText(id.ground.toUpperCase(), 610, 135);
    x.fillStyle = s; x.font = '600 46px Georgia, serif'; x.fillText('Home of the ' + id.st + ' ' + id.nick, 610, 215);
    x.fillStyle = tr; x.font = 'italic 32px Georgia, serif'; x.fillText('\u201c' + id.motto + '\u201d', 610, 272);
  });
  out.banner = mk(128, 320, (x, w, h) => {
    x.fillStyle = p; x.fillRect(0, 0, w, h); x.fillStyle = s; x.fillRect(0, 0, w, 22); x.fillRect(0, h - 40, w, 40);
    x.strokeStyle = tr; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
    drawCrest(x, 64, 120, 50, id, { field: p });
    x.textAlign = 'center'; x.fillStyle = tr; x.font = '700 24px Georgia, serif'; x.fillText(id.nick.toUpperCase(), 64, 225);
    x.fillStyle = p; x.font = '700 16px Georgia, serif'; x.fillText(id.st.toUpperCase(), 64, h - 15);
  });
  // the scoreboard over the north stand
  out.board = mk(1024, 512, (x, w, h) => {
    x.fillStyle = '#0d1014'; x.fillRect(0, 0, w, h); x.fillStyle = p; x.fillRect(0, 0, w, 70); x.fillStyle = tr; x.fillRect(0, h - 18, w, 18);
    drawCrest(x, 90, 35, 30, id, { field: p }); x.fillStyle = tr; x.font = '700 44px Georgia, serif'; x.textAlign = 'left'; x.fillText(id.ground.toUpperCase(), 140, 52);
    x.textAlign = 'center'; x.fillStyle = '#f0e6d2'; x.font = '700 52px Georgia, serif'; x.fillText(id.st + ' ' + id.nick, w / 2, 190);
    x.fillStyle = tr; x.font = 'italic 36px Georgia, serif'; x.fillText('\u201c' + id.motto + '\u201d', w / 2, 260);
    x.fillStyle = '#cfd6dd'; x.font = '400 30px Georgia, serif'; x.fillText('Pong League \u00b7 first to eleven \u00b7 matches from six', w / 2, 340);
    x.fillStyle = s; x.font = '600 30px Georgia, serif'; x.fillText('Live on the League channel', w / 2, 420);
  });
  hostTextures.cache.set(key, out); return out;
}

// a triangular prism roof / gable piece: length along x, width along z, ridge along x
function prism(len, wid, hgt) {
  const g = new THREE.BufferGeometry(), l = len / 2, w = wid / 2;
  const v = [-l, 0, -w, l, 0, -w, l, 0, w, -l, 0, w, -l, hgt, 0, l, hgt, 0];
  const idx = [0, 1, 5, 0, 5, 4, 3, 4, 5, 3, 5, 2, 0, 4, 3, 1, 2, 5, 0, 3, 2, 0, 2, 1];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildHostStadium(G, id, at) {
  if (typeof document === 'undefined' || !G.scene) return null;
  const T = hostTextures(id), st = id.style, [pc, sc2, trc] = id.cols.map((c) => parseInt(c.slice(1), 16));
  const grp = new THREE.Group(); grp.name = 'host-stadium:' + id.st; grp.position.set(at.cx, 0, at.cz); G.scene.add(grp);
  const M = {
    brick: new THREE.MeshStandardMaterial({ map: T.brick, roughness: 0.9 }),
    darkbrick: new THREE.MeshStandardMaterial({ map: T.darkbrick, roughness: 0.9 }),
    timber: new THREE.MeshStandardMaterial({ map: T.timber, roughness: 0.85 }),
    corr: new THREE.MeshStandardMaterial({ map: T.corr, roughness: 0.55, metalness: 0.5 }),
    shingle: new THREE.MeshStandardMaterial({ map: T.shingle, roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: T.stone, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.8 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5, metalness: 0.6 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.4, metalness: 0.7 }),
    primary: new THREE.MeshStandardMaterial({ color: pc, roughness: 0.7 }),
    second: new THREE.MeshStandardMaterial({ color: sc2, roughness: 0.7 }),
    trim: new THREE.MeshStandardMaterial({ color: trc, roughness: 0.45, metalness: 0.4 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.8 }),
    redtile: new THREE.MeshStandardMaterial({ color: 0x8e3b2a, roughness: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc3d6, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffd890, emissiveIntensity: 1.4 }),
    pine: new THREE.MeshStandardMaterial({ color: 0x244a2c, roughness: 0.9 }),
  };
  const box = (x0, y0, z0, x1, y1, z1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); me.castShadow = me.receiveShadow = true; grp.add(me); return me; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 12) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); me.position.set(x, y, z); me.castShadow = true; grp.add(me); return me; };
  const col = (x0, y0, z0, x1, y1, z1, tag = 'building') => G.phys?.addBox?.(at.cx + Math.min(x0, x1), Math.min(y0, y1), at.cz + Math.min(z0, z1), at.cx + Math.max(x0, x1), Math.max(y0, y1), at.cz + Math.max(z0, z1), tag);
  const wall = st === 'gabled' ? M.brick : st === 'port' ? M.corr : st === 'brick' ? M.darkbrick : st === 'industrial' ? M.darkbrick : st === 'alpine' ? M.stone : st === 'coastal' ? M.shingle : M.timber;
  const roof = st === 'gabled' ? M.redtile : st === 'port' ? M.corr : st === 'industrial' ? M.iron : st === 'coastal' ? M.shingle : st === 'alpine' ? M.slate : M.slate;
  const HW = 36, HD = 28;           // outer footprint half sizes
  const GW = 3.2;                   // half width of the south gate opening
  // ground, pitch, court
  box(-HW - 6, -0.05, -HD - 6, HW + 6, 0.02, HD + 12, new THREE.MeshStandardMaterial({ color: 0x8f8a7e, roughness: 0.95 }));
  box(-HW, 0, -HD, HW, 0.15, HD, new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95 }));
  // riverfront grounds stand on pilings above the flood line: pitch and court go up with the deck
  const base = st === 'river' ? 1.2 : 0; grp.userData.base = base;
  const plane = (w, d, m, y) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); me.rotation.x = -Math.PI / 2; me.position.set(0, base + y, 0); me.receiveShadow = true; grp.add(me); };
  plane(46, 34, new THREE.MeshStandardMaterial({ map: textures().turf, roughness: 0.95 }), 0.16);
  plane(24.6, 15.6, M.trim, 0.165);
  plane(18, 10, new THREE.MeshStandardMaterial({ map: textures().court, roughness: 0.3 }), 0.17);
  const line = new THREE.MeshStandardMaterial({ color: 0xfbf8f0 });
  for (const [a, b, c, d] of [[-9, -5, 9, -4.88], [-9, 4.88, 9, 5], [-9, -5, -8.88, 5], [8.88, -5, 9, 5], [-0.04, -5, 0.04, 5]]) box(a, base + 0.172, b, c, base + 0.18, d, line);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.88), new THREE.MeshStandardMaterial({ color: 0x202428, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); net.position.set(0, base + 0.62, 0); net.name = 'center-net'; net.rotation.y = Math.PI / 2; grp.add(net);
  if (base) { box(-HW, 0, -HD, HW, base, HD, M.timber); col(-HW, 0, -HD, HW, base, HD, 'floor');
    for (let k = 1; k <= 8; k++) { const z = HD + (8 - k) * 0.35; box(-2.8, 0, z, 2.8, k * base / 8, z + 0.35, M.timber); col(-2.8, 0, z, 2.8, k * base / 8, z + 0.35, 'stair'); }   // the steps up to the gate
    for (let x = -HW + 1; x <= HW - 1; x += 3.5) for (const z of [-HD + 0.6, HD - 0.6]) cyl(x, base / 2, z, 0.28, 0.28, base + 0.2, M.timber, 8); }
  // stands: four tiers on each side, seats in the club colours
  const seatA = pc, seatB = sc2;
  const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.45), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 3000); let sn = 0;
  const mm = new THREE.Matrix4(), cc = new THREE.Color();
  const put = (x, y, z, c) => { if (sn >= 3000) return; mm.makeTranslation(x, y, z); seats.setMatrixAt(sn, mm); seats.setColorAt(sn, cc.set(c)); sn++; };
  for (let t = 0; t < 5; t++) {
    // t = 0 is the front row, beside the pitch; each row behind it stands 0.7 higher, solid down to the deck
    const y1 = base + 0.15 + (t + 1) * 0.7, o = (4 - t) * 1.5;
    const nz0 = -HD + 2 + o, sz1 = HD - 2 - o;
    box(-HW + 2, base, nz0, HW - 2, y1, nz0 + 1.5, M.white);                           // north
    box(-HW + 2, base, sz1 - 1.5, -GW - 1.5, y1, sz1, M.white); box(GW + 1.5, base, sz1 - 1.5, HW - 2, y1, sz1, M.white);   // south, split by the aisle
    box(-HW + 2 + o, base, -HD + 9.5, -HW + 3.5 + o, y1, HD - 9.5, M.white);              // west
    box(HW - 3.5 - o, base, -HD + 9.5, HW - 2 - o, y1, HD - 9.5, M.white);                // east
    for (let x = -HW + 3; x < HW - 2; x += 0.75) { put(x, y1 + 0.25, nz0 + 0.75, (Math.floor(x / 3) % 2) ? seatA : seatB); if (Math.abs(x) > GW + 1.75) put(x, y1 + 0.25, sz1 - 0.75, (Math.floor(x / 3) % 2) ? seatB : seatA); }
    for (let z = -HD + 9.9; z < HD - 9.7; z += 0.75) { put(-HW + 2.75 + o, y1 + 0.25, z, (Math.floor(z / 3) % 2) ? seatA : seatB); put(HW - 2.75 - o, y1 + 0.25, z, (Math.floor(z / 3) % 2) ? seatB : seatA); }
  }
  seats.count = sn; seats.instanceMatrix.needsUpdate = true; if (seats.instanceColor) seats.instanceColor.needsUpdate = true; seats.castShadow = true; grp.add(seats);
  // stand collision: the stand blocks are solid, the aisle from the south gate stays open
  col(-HW + 2, 0, -HD + 2, HW - 2, base + 3.6, -HD + 9.5); col(-HW + 2, 0, HD - 9.5, -GW - 1.5, base + 3.6, HD - 2); col(GW + 1.5, 0, HD - 9.5, HW - 2, base + 3.6, HD - 2);
  col(-HW + 2, 0, -HD + 9.5, -HW + 9.5, base + 3.6, HD - 9.5); col(HW - 9.5, 0, -HD + 9.5, HW - 2, base + 3.6, HD - 9.5);
  // outer walls, with the gate gap on the south
  const WH = base + (st === 'port' ? 11 : 9.5), wt = 0.8;
  box(-HW, 0, -HD, HW, WH, -HD + wt, wall); col(-HW, 0, -HD, HW, WH, -HD + wt);
  box(-HW, 0, -HD, -HW + wt, WH, HD, wall); col(-HW, 0, -HD, -HW + wt, WH, HD);
  box(HW - wt, 0, -HD, HW, WH, HD, wall); col(HW - wt, 0, -HD, HW, WH, HD);
  box(-HW, 0, HD - wt, -GW, WH, HD, wall); col(-HW, 0, HD - wt, -GW, WH, HD);
  box(GW, 0, HD - wt, HW, WH, HD, wall); col(GW, 0, HD - wt, HW, WH, HD);
  box(-GW, base + 5.4, HD - wt, GW, WH, HD, wall);   // the wall over the gate: carries the sign and the gables
  // club-colour band round the outside
  for (const [a, b, c, d] of [[-HW - 0.05, -HD - 0.05, HW + 0.05, -HD], [-HW - 0.05, HD, -GW, HD + 0.05], [GW, HD, HW + 0.05, HD + 0.05]]) box(a, WH - 2.2, b, c, WH - 1.2, d, M.primary);
  box(-HW - 0.05, WH - 2.2, -HD, -HW, WH - 1.2, HD, M.primary); box(HW, WH - 2.2, -HD, HW + 0.05, WH - 1.2, HD, M.primary);
  // the gate: posts, lintel, the board above it
  for (const sx of [-1, 1]) box(sx * GW - 0.4, 0, HD - 1.0, sx * GW + 0.4, base + 5.2, HD + 0.3, st === 'gabled' ? M.white : M.trim);
  box(-GW - 0.4, base + 4.6, HD - 1.0, GW + 0.4, base + 5.4, HD + 0.3, st === 'gabled' ? M.white : M.trim);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.75), new THREE.MeshStandardMaterial({ map: T.sign, roughness: 0.6 }));
  sign.position.set(0, base + 7.4, HD + 0.08); grp.add(sign);
  // banners of the club on the outer walls
  const ban = new THREE.MeshStandardMaterial({ map: T.banner, roughness: 0.8 });
  for (const bx of [-HW * 0.62, -HW * 0.3, HW * 0.3, HW * 0.62]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4), ban); b.position.set(bx, WH - 5, HD + 0.12); grp.add(b); const b2 = b.clone(); b2.position.set(bx, WH - 5, -HD - 0.12); b2.rotation.y = Math.PI; grp.add(b2); }
  for (const sx of [-1, 1]) for (const bz of [-HD * 0.5, 0, HD * 0.5]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4), ban); b.position.set(sx * (HW + 0.12), WH - 5, bz); b.rotation.y = sx * Math.PI / 2; grp.add(b); }
  // roofs over the stands, by style
  const roofY = base + 7.2;
  const pitched = (len, wid, hgt, x, z, ry, m = roof) => { const me = new THREE.Mesh(prism(len, wid, hgt), m); me.position.set(x, roofY + (ry ? 0.02 : 0) /* side roofs 2 cm proud: no z-fighting at the corners */, z); me.rotation.y = ry; me.castShadow = true; grp.add(me); return me; };
  const canopy = (x0, z0, x1, z1, m, y = roofY + 1.2, th = 0.35) => box(x0, y, z0, x1, y + th, z1, m);
  // no roof post in the side stands, across the scoreboard, or in the mouth of the gate aisle
  const clearOfPost = (x, z) => Math.abs(x) > HW - 10 || (z < 0 ? Math.abs(x) < 7.5 : Math.abs(x) < GW + 1.5);
  if (st === 'gabled') {
    pitched(HW * 2, 11, 3.2, 0, -HD + 5.5, 0); pitched(HW * 2, 11, 3.2, 0, HD - 5.5, 0); pitched(HD * 2, 11, 3.2, -HW + 5.5, 0, Math.PI / 2); pitched(HD * 2, 11, 3.2, HW - 5.5, 0, Math.PI / 2);
    // stepped gables rising above the walls
    for (const gx of [-HW + 1, -HW / 2, 0, HW / 2, HW - 1]) for (const sz of [-1, 1]) { const zf = sz < 0 ? -HD : HD; for (let k = 0; k < 4; k++) box(gx - 2.2 + k * 0.55, WH + k * 0.9, zf - 0.4, gx + 2.2 - k * 0.55, WH + (k + 1) * 0.9, zf + 0.4, M.brick); }
    for (let x = -HW + 4; x < HW; x += 8) { if (Math.abs(x) < GW + 0.5) continue; box(x - 0.2, 1, HD + 0.01, x + 0.2, WH - 2.4, HD + 0.1, M.white); }
  } else if (st === 'port') {
    canopy(-HW, -HD, HW, -HD + 11, M.corr, roofY + 1.6, 0.3); canopy(-HW, HD - 11, HW, HD, M.corr, roofY + 1.6, 0.3); canopy(-HW, -HD + 11, -HW + 11, HD - 11, M.corr, roofY + 1.6, 0.3); canopy(HW - 11, -HD + 11, HW, HD - 11, M.corr, roofY + 1.6, 0.3);
    for (let x = -HW + 2; x < HW; x += 4) for (const z of [-HD + 10.6, HD - 10.6]) { if (clearOfPost(x, z)) continue; box(x - 0.12, base, z - 0.12, x + 0.12, roofY + 1.6, z + 0.12, M.iron); }
    // harbour cranes at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = sx * (HW + 3), z = sz * (HD + 3);
      for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) box(x + dx - 0.12, 0, z + dz - 0.12, x + dx + 0.12, 20, z + dz + 0.12, M.primary);
      box(x - 1.2, 20, z - 1.2, x + 1.2, 22, z + 1.2, M.primary);
      const jib = box(x - sx * 2, 21, z - 0.5, x - sx * 20, 22, z + 0.5, M.primary); void jib;
      box(x + sx * 1, 21, z - 0.5, x + sx * 6, 22.6, z + 0.5, M.iron);
      box(x - sx * 15 - 0.05, 12, z - 0.05, x - sx * 15 + 0.05, 21, z + 0.05, M.steel);
      col(x - 1, 0, z - 1, x + 1, 20, z + 1);
    }
  } else if (st === 'brick') {
    canopy(-HW, -HD, HW, -HD + 11, M.slate); canopy(-HW, HD - 11, HW, HD, M.slate); canopy(-HW, -HD + 11, -HW + 11, HD - 11, M.slate); canopy(HW - 11, -HD + 11, HW, HD - 11, M.slate);
    // tall arched windows round the brick walls
    for (let x = -HW + 4; x < HW; x += 5) for (const sz of [-1, 1]) { const zf = sz < 0 ? -HD - 0.05 : HD + 0.05; if (sz > 0 && Math.abs(x) < GW + 2) continue; box(x - 1, 2.2, zf - 0.04, x + 1, 6.6, zf + 0.04, M.glass); const a = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.08, 16, 1, false, 0, Math.PI), M.glass); a.rotation.x = Math.PI / 2; a.rotation.z = sz < 0 ? Math.PI : 0; a.position.set(x, 6.6, zf); grp.add(a); }
    // the clock tower beside the gate
    const tx = GW + 5.5;
    box(tx - 2, 0, HD - 0.5, tx + 2, WH + 9, HD + 3.5, M.darkbrick); col(tx - 2, 0, HD - 0.5, tx + 2, WH + 9, HD + 3.5);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), M.white); face.position.set(tx, WH + 6, HD + 3.55); grp.add(face);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4, 4), M.slate); pyr.position.set(tx, WH + 11, HD + 1.5); pyr.rotation.y = Math.PI / 4; grp.add(pyr);
  } else if (st === 'industrial') {
    // sawtooth roof on iron trusses
    for (const z of [-HD + 5.5, HD - 5.5]) for (let x = -HW; x < HW - 0.1; x += 6) { const me = new THREE.Mesh(prism(11, 6, 2.6), M.iron); me.rotation.y = Math.PI / 2; me.position.set(x + 3, roofY, z); grp.add(me); box(x + 5.6, roofY, z - 5.5, x + 6, roofY + 2.6, z + 5.5, M.glass); }
    const bays = 6, bay = (HD * 2 - 22) / bays;
    for (const x of [-HW + 5.5, HW - 5.5]) for (let k = 0; k < bays; k++) { const me = new THREE.Mesh(prism(11, bay, 2.6), M.iron); me.position.set(x, roofY, -HD + 11 + (k + 0.5) * bay); grp.add(me); }
    for (let x = -HW + 1; x < HW; x += 6) for (const sz of [-1, 1]) if (sz < 0 || Math.abs(x) > GW + 0.9) box(x - 0.45, 0, sz * HD - sz * 0.1 - 0.35, x + 0.45, WH, sz * HD - sz * 0.1 + 0.35, M.brick);
    // furnace stacks at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = sx * (HW + 2.5), z = sz * (HD + 2.5); cyl(x, 13, z, 1.8, 1.3, 26, M.darkbrick, 14); cyl(x, 24.5, z, 1.45, 1.45, 1.2, M.primary, 14); col(x - 1.8, 0, z - 1.8, x + 1.8, 26, z + 1.8); }
  } else if (st === 'timber' || st === 'prairie' || st === 'river') {
    const h = st === 'prairie' ? 1.8 : 3.0;
    pitched(HW * 2 + 1, 12, h, 0, -HD + 6, 0); pitched(HW * 2 + 1, 12, h, 0, HD - 6, 0); pitched(HD * 2 + 1, 12, h, -HW + 6, 0, Math.PI / 2); pitched(HD * 2 + 1, 12, h, HW - 6, 0, Math.PI / 2);
    for (let x = -HW + 2; x <= HW - 2; x += 4) for (const z of [-HD + 10.8, HD - 10.8]) { if (clearOfPost(x, z)) continue; box(x - 0.15, base, z - 0.15, x + 0.15, roofY, z + 0.15, M.timber); }
    if (st === 'prairie') {   // a water tower behind the north stand
      const x = -HW + 6, z = -HD - 6; for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) box(x + dx - 0.15, 0, z + dz - 0.15, x + dx + 0.15, 12, z + dz + 0.15, M.timber);
      cyl(x, 15, z, 3.2, 3.2, 6, M.timber, 16); const cn = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 16), M.primary); cn.position.set(x, 19.2, z); grp.add(cn); col(x - 3.2, 0, z - 3.2, x + 3.2, 12, z + 3.2);
    } else if (st === 'river') {   // a paddle-steamer wheel over the gate
      const wh = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 8, 24), M.primary); wh.position.set(0, base + 10.6, HD + 0.6); grp.add(wh);
      for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.5), M.white); b.position.copy(wh.position); b.rotation.z = i * Math.PI / 8; grp.add(b); }
    } else {   // a grain elevator beside the gate
      const x = HW - 7, z = HD + 6; for (const dx of [-2.2, 2.2]) { cyl(x + dx, 9, z, 2.1, 2.1, 18, M.white, 16); const cn = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2, 16), M.primary); cn.position.set(x + dx, 19, z); grp.add(cn); col(x + dx - 2.1, 0, z - 2.1, x + dx + 2.1, 18, z + 2.1); }
    }
  } else if (st === 'alpine') {
    pitched(HW * 2 + 1, 12, 5.2, 0, -HD + 6, 0); pitched(HW * 2 + 1, 12, 5.2, 0, HD - 6, 0); pitched(HD * 2 + 1, 12, 5.2, -HW + 6, 0, Math.PI / 2); pitched(HD * 2 + 1, 12, 5.2, HW - 6, 0, Math.PI / 2);
    // timber balconies over the stone base, and pines round the ground
    box(-HW - 1.2, WH - 3.2, -HD - 1.4, HW + 1.2, WH - 2.9, -HD, M.timber);
    for (const [a, b] of [[-HW - 1.2, -6.4], [6.4, HW + 1.2]]) box(a, WH - 3.2, HD, b, WH - 2.9, HD + 1.4, M.timber);   // the south balcony stops either side of the gate
    for (let x = -HW + 2; x < HW; x += 3) for (const sz of [-1, 1]) if (sz < 0 || Math.abs(x) > 6.4) box(x - 0.08, 0, sz * (HD + 1.3) - 0.08, x + 0.08, WH - 2.9, sz * (HD + 1.3) + 0.08, M.timber);
    for (const [px, pz] of [[-HW - 7, -HD - 5], [-HW - 9, 4], [HW + 7, -HD - 4], [HW + 9, 6], [-HW - 5, HD + 9], [HW + 5, HD + 10], [-14, -HD - 8], [14, -HD - 8]]) {
      cyl(px, 1.5, pz, 0.35, 0.3, 3, M.timber, 8); for (let k = 0; k < 3; k++) { const cn = new THREE.Mesh(new THREE.ConeGeometry(3 - k * 0.7, 4, 10), M.pine); cn.position.set(px, 4 + k * 2.4, pz); cn.castShadow = true; grp.add(cn); } col(px - 0.4, 0, pz - 0.4, px + 0.4, 3, pz + 0.4);
    }
  } else if (st === 'coastal') {
    canopy(-HW - 3, -HD - 1, HW + 3, -HD + 12, M.shingle, roofY + 1.4, 0.5); canopy(-HW - 3, HD - 12, HW + 3, HD, M.shingle, roofY + 1.4, 0.5); canopy(-HW - 3, -HD + 12, -HW + 12, HD - 12, M.shingle, roofY + 1.4, 0.5); canopy(HW - 12, -HD + 12, HW + 3, HD - 12, M.shingle, roofY + 1.4, 0.5);
    for (let x = -HW + 3; x < HW; x += 6) for (const sz of [-1, 1]) { if (sz > 0 && Math.abs(x) < GW + 3) continue; box(x - 2.2, WH - 5.5, sz * HD + (sz < 0 ? -0.06 : 0.01), x + 2.2, WH - 1.0, sz * HD + (sz < 0 ? -0.01 : 0.06), M.glass); }
    for (let x = -HW + 2; x <= HW - 2; x += 6) for (const z of [-HD + 11, HD - 11]) { if (clearOfPost(x, z)) continue; cyl(x, (base + roofY + 1.4) / 2, z, 0.22, 0.22, roofY + 1.4 - base, M.white, 8); }
  }
  // floodlight masts at the corners
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * (HW - 1.2), z = sz * (HD - 1.2);
    box(x - 0.25, 0, z - 0.25, x + 0.25, 21, z + 0.25, st === 'timber' || st === 'prairie' || st === 'river' ? M.timber : M.steel);
    box(x - 1.8, 20.4, z - 0.4, x + 1.8, 22.6, z + 0.4, M.iron);
    for (let i = -1; i <= 1; i++) box(x + i * 1.1 - 0.4, 20.7, z - 0.45, x + i * 1.1 + 0.4, 22.3, z - 0.3, M.glow);
  }
  // the scoreboard over the north stand, facing the south gate
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: T.board, toneMapped: false }));
  bd.position.set(0, base + 12.5, -HD + 10.2); grp.add(bd);
  box(-6.3, base + 9.3, -HD + 9.6, 6.3, base + 15.7, -HD + 10.1, M.iron);
  for (const bx of [-4.5, 4.5]) box(bx - 0.2, base, -HD + 9.7, bx + 0.2, base + 9.3, -HD + 10.0, M.steel);
  grp.userData = { st: id.st, style: st, ground: id.ground };
  // Full Grand Stadium propagation to EVERY city stadium across the Republic: net-height fence, Admissions booths & ushers, detail:0 production crew, and dynamic live-matchup 6-man team benches
  {
    const fxW = 9.8, fzD = 5.8, fh = 0.88, fy0 = base + 0.18;
    const fMat = new THREE.MeshStandardMaterial({ color: 0xc8d2dc, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    for (const [xa, za, xb, zb] of [[-fxW, -fzD, fxW, -fzD], [-fxW, fzD, fxW, fzD], [-fxW, -fzD, -fxW, fzD], [fxW, -fzD, fxW, fzD]]) {
      const len = Math.hypot(xb - xa, zb - za);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, fh), fMat);
      p.position.set((xa + xb) / 2, fy0 + fh / 2, (za + zb) / 2);
      p.rotation.y = Math.atan2(xb - xa, zb - za) + Math.PI / 2; grp.add(p);
    }
    for (const sx of [-1, 1]) {
      box(sx * (GW + 1.8) - 1.2, 0, HD + 0.5, sx * (GW + 1.8) + 1.2, 2.8, HD + 2.5, M.trim);
      const ush = buildCharacter(randomLook('town-usher-' + id.st + '-' + sx, { suit: 0x16223c, shirt: 0xf4f2ec }), { detail: 0 });
      ush.mesh.position.set(sx * (GW + 0.1), 0.02, HD + 1.2); grp.add(ush.mesh);
    }
    const spRig = buildCharacter(randomLook('town-sound-' + id.st, { suit: 0x1c2230, shirt: 0xe8721c }), { detail: 0 });
    spRig.mesh.position.set(3.5, base + 0.16, -7.2); grp.add(spRig.mesh);
    for (const [ox, oz, ry, tag] of [[-11.0, -1.5, Math.PI / 2, 'cam-w'], [11.0, 1.5, -Math.PI / 2, 'cam-e'], [-9.8, -4.8, Math.PI / 4, 'ball-1'], [9.8, 4.8, -Math.PI * 0.75, 'ball-2']]) {
      const cr = buildCharacter(randomLook('town-' + id.st + '-' + tag, { suit: 0x20252e, shirt: 0xf4f2ec }), { detail: 0 });
      cr.mesh.position.set(ox, base + 0.16, oz); cr.mesh.rotation.y = ry; grp.add(cr.mesh);
    }
  }
  const townBenchGrp = new THREE.Group(); grp.add(townBenchGrp);
  const refreshBenches = (homeClub, awayClub, homeStarter = '', awayStarter = '') => {
    while (townBenchGrp.children.length) townBenchGrp.remove(townBenchGrp.children[0]);
    const hCol = typeof homeClub?.col === 'string' ? parseInt(homeClub.col.replace('#', ''), 16) : (homeClub?.col || pc);
    const aCol = typeof awayClub?.col === 'string' ? parseInt(awayClub.col.replace('#', ''), 16) : (awayClub?.col || sc2);
    const hList = (homeClub?.players || []).filter((p) => p.name !== homeStarter).slice(0, 5);
    const aList = (awayClub?.players || []).filter((p) => p.name !== awayStarter).slice(0, 5);
    for (const [bx0, colHex, tag, rList] of [[-4.8, hCol, homeClub?.name || (id.st + '-home'), hList], [4.8, aCol, awayClub?.name || (id.st + '-away'), aList]]) {
      const mkB = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 0.6), M.trim);
      mkB.position.set(bx0, base + 0.36, 7.0); townBenchGrp.add(mkB);
      [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach((dx, idx) => {
        const seedStr = idx === 0 ? ((bx0 < 0 ? homeClub?.coach?.name : awayClub?.coach?.name) || (tag + '-coach')) : (rList[idx - 1]?.name || (tag + '-' + idx));
        const lk = randomLook(seedStr, { suit: idx === 0 ? 0x151922 : colHex, shirt: 0xf4f2ec });
        lk[11] = idx === 0 ? 1 : 6; lk[22] = 0; lk[29] = 0;
        const bc = buildCharacter(lk, { detail: 0 });
        bc.mesh.position.set(bx0 + dx, base + 0.16, idx === 0 ? 6.4 : 7.0); bc.mesh.rotation.y = Math.PI;
        if (idx > 0 && bc.bones) {
          if (bc.bones.hips) bc.bones.hips.position.y = (bc.dims?.hipY ?? 0.92) - 0.28;
          if (bc.bones.thighL) bc.bones.thighL.rotation.x = -1.42;
          if (bc.bones.thighR) bc.bones.thighR.rotation.x = -1.42;
          if (bc.bones.shinL) bc.bones.shinL.rotation.x = 1.38;
          if (bc.bones.shinR) bc.bones.shinR.rotation.x = 1.38;
        }
        townBenchGrp.add(bc.mesh);
      });
    }
  };
  refreshBenches({ name: id.st, col: pc, players: [] }, { name: 'Visiting Club', col: sc2, players: [] });
  return { group: grp, id, at, style: st, gate: { x: at.cx, z: at.cz + HD + 2.5 }, refreshBenches, meshes: grp.children.length };
}
