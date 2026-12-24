// The Kings Bend Ground, rebuilt as a national landmark. The town kit lays the pitch, the lower terraces and the
// gate; this raises the rest over them: a stone facade drum with a colonnade and arched bays, a monumental portico at
// the street gate, a club and suite deck of glass-fronted boxes, the Sovereign's box, an upper grandstand raked high
// under a cantilevered canopy ring on steel trusses with an open, lit oculus to the sky, four towering floodlight
// masts with light cones, jumbo screens hung under the canopy, LED ribbon boards round the tiers, plaza lamps and
// banners. On the grass: mown turf, a painted apron, a polished court, team benches, the press table, camera gantry
// and crane. Everything repeated is instanced, and the only shaders are the stock Three.js ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  const { x0, x1, z0, z1, cx, cz } = S, W = x1 - x0, D = z1 - z0, hw = W / 2, hd = D / 2, mx0 = (x0 + x1) / 2, gm = (z0 + z1) / 2;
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
    for (let i = 0; i < 3; i++) box(fx + 3.0 + i * 0.0, 0, gm - 5.2, fx + 3.0 + (3 - i) * 0.8, 0.15 * (i + 1), gm + 5.2, stoneDark);
    const globe = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc978, emissiveIntensity: 2.2, roughness: 0.4 });
    for (const zz of [gm - 8.4, gm + 8.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.6, 10), dark); post.position.set(fx + 4.6, 2.3, zz); post.castShadow = true; grp.add(post);
      for (const [dx, dz] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), globe); gl.position.set(fx + 4.6 + dx, 4.75, zz + dz); grp.add(gl); }
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 15, 10), new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.5 })); fp.position.set(fx + 6.4, 7.5, zz + (zz < gm ? -3 : 3)); fp.castShadow = true; grp.add(fp);
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2.2), navy); void bn;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), new THREE.MeshStandardMaterial({ map: T.banner, side: THREE.DoubleSide })); flag.rotation.y = Math.PI / 2; flag.position.set(fx + 6.4, 13.6, zz + (zz < gm ? -3 : 3) + 1.75); grp.add(flag);
    }
  }

  // ---------------- club deck and suites
  const CLUB = 4.8;
  const aisleAt = (p) => (p[0] > mx0 && Math.abs(p[1] - gm) < 1.9) || Math.abs(p[0] - mx0) < 1.2;
  add(strip(ring(0.9), 0, CLUB, 0, 8.4, true), stoneDark, false);
  add(annulus(ring(5.0), ring(0.9), CLUB), new THREE.MeshStandardMaterial({ color: 0x6e675c, roughness: 0.9, side: THREE.DoubleSide }), false);
  add(strip(ring(5.0), 0, 3.95, 0, CLUB, false), orange, false);
  add(strip(ring(5.0), -0.03, CLUB - 0.18, -0.03, CLUB, false), gold, false);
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
  const seatGeo = mergeGeometries([new THREE.BoxGeometry(0.46, 0.08, 0.42).translate(0, 0.4, 0.02), new THREE.BoxGeometry(0.46, 0.46, 0.07).translate(0, 0.64, -0.2)]);
  const seats = new Batch(seatGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), 12000);
  const rails = new Batch(UNIT(), steel, 4000);
  for (const ins of [5.5, 4.8]) {
    for (const p of ring(ins, 0.62)) {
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
  const UP0 = 8.9, ROWS = 11, RISE = 0.8, RUN = 0.78, IN0 = 5.2;
  for (let r = 0; r < ROWS; r++) {
    const ins = IN0 - r * RUN, y = UP0 + r * RISE, rr = ring(ins);
    add(strip(rr, 0, y - RISE, 0, y, false, 3), r % 4 === 3 ? stoneDark : concrete, true);
    add(annulus(ring(ins + RUN), rr, y), concrete, false);
    for (const p of ring(ins, 0.6)) {
      if (aisleAt(p)) continue;
      const yaw = Math.atan2(cx - p[0], cz - p[1]);
      seats.add(p[0] - p[2] * 0.34, y, p[1] - p[3] * 0.34, 1, 1, 1, yaw, 0, 0, r >= ROWS - 3 ? 0x1b1e26 : Math.floor(p[4] / 9) % 2 ? 0xd8681a : 0x1b1e26);
      crowdSpots.push({ x: p[0] - p[2] * 0.34, y, z: p[1] - p[3] * 0.34, yaw, tier: 2, row: r });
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

  // ---------------- the canopy
  const CAN0 = RIM + 3.4, CAN1 = CAN0 + 2.4, OCIN = Math.min(hw, hd) - 3.2;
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
    box(px - 0.15, py + 4.35, cz - 0.15, px + 0.15, CAN0 - 0.9, cz + 0.15, steel);
    const sc2 = mkScreen(1024, 576); screens.push({ ...sc2, kind: 'side' });
    const pz = cz + sx * (hd - OCIN + 0.6), py2 = CAN0 - 5.0;
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), new THREE.MeshBasicMaterial({ map: sc2.t, toneMapped: false }));
    f2.position.set(mx0, py2, pz - sx * 0.32); f2.rotation.y = sx > 0 ? Math.PI : 0; grp.add(f2);
    box(mx0 - 5.1, py2 - 3.0, pz - 0.3, mx0 + 5.1, py2 + 3.0, pz + 0.3, dark);
    box(mx0 - 5.2, py2 + 3.0, pz - 0.36, mx0 + 5.2, py2 + 3.22, pz + 0.36, gold);
  }
  for (const [ins, y] of [[5.0, 4.35], [IN0 + RUN, UP0 - RISE - 0.85]]) {
    const rr = ring(ins), rb = mkScreen(4096, 160); ribbons.push(rb);
    rb.t.wrapS = THREE.RepeatWrapping; rb.t.repeat.x = Math.max(2, Math.round(rr.total / 26));
    add(strip(rr, -0.06, y - 0.42, -0.06, y + 0.42, true, 1), new THREE.MeshBasicMaterial({ map: rb.t, toneMapped: false }), false);
  }

  // ---------------- grass, apron, court, benches, press, cameras
  {
    const ix0 = x0 + 9, ix1 = x1 - 9, iz0 = z0 + 8, iz1 = z1 - 8;
    const plane = (w, d, m, y, x = cx, z = cz) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); me.receiveShadow = true; grp.add(me); return me; };
    plane(ix1 - ix0, iz1 - iz0, new THREE.MeshStandardMaterial({ map: T.turf, roughness: 0.95 }), 0.205);
    plane(24.6, 15.6, new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.5 }), 0.209);
    plane(24, 15, new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.6 }), 0.212);
    plane(18, 10, new THREE.MeshStandardMaterial({ map: T.court, roughness: 0.28, metalness: 0.05 }), 0.236);
    const line = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.4 });
    const ln = (ax0, az0, ax1, az1) => box(ax0, 0.238, az0, ax1, 0.244, az1, line).castShadow = false;
    ln(cx - 9, cz - 5, cx + 9, cz - 4.88); ln(cx - 9, cz + 4.88, cx + 9, cz + 5); ln(cx - 9, cz - 5, cx - 8.88, cz + 5); ln(cx + 8.88, cz - 5, cx + 9, cz + 5);
    ln(cx - 0.04, cz - 5, cx + 0.04, cz + 5);
    for (const sx of [-1, 1]) ln(cx + sx * 4.5 - 0.04, cz - 5, cx + sx * 4.5 + 0.04, cz + 5);
    const cc = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.83, 48), line); cc.rotation.x = -Math.PI / 2; cc.position.set(cx, 0.241, cz); grp.add(cc);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.88), new THREE.MeshStandardMaterial({ color: 0x202428, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); net.position.set(cx, 0.68, cz); net.rotation.y = Math.PI / 2; grp.add(net);
    box(cx - 0.012, 1.1, cz - 5.2, cx + 0.012, 1.15, cz + 5.2, new THREE.MeshStandardMaterial({ color: 0xeeeae0 }));
    for (const sz of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8), steel); post.position.set(cx, 0.74, cz + sz * 5.2); grp.add(post); }
    const benchM = new THREE.MeshStandardMaterial({ color: 0x24304a, roughness: 0.6 });
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      const bx = cx + sx * 5.2, bz = cz + sz * 6.6;
      box(bx - 2.1, 0.6, bz - 0.27, bx + 2.1, 0.72, bz + 0.27, benchM);
      box(bx - 2.1, 0.72, bz + sz * 0.24, bx + 2.1, 1.3, bz + sz * 0.32, benchM);
      for (const dx of [-1.9, 1.9]) box(bx + dx - 0.05, 0.21, bz - 0.25, bx + dx + 0.05, 0.6, bz + 0.25, steel);
      box(bx - 2.3, 2.85, bz - 0.75, bx + 2.3, 2.93, bz + 0.75, orange);
      for (const dx of [-2.2, 2.2]) box(bx + dx - 0.04, 0.21, bz + sz * 0.7 - 0.04, bx + dx + 0.04, 2.85, bz + sz * 0.7 + 0.04, steel);
    }
    box(cx - 3, 0.93, cz - 7.45, cx + 3, 1.03, cz - 6.55, new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.5 }));
    box(cx - 3, 0.22, cz - 7.45, cx + 3, 0.94, cz - 7.39, navy);
    for (let i = -2; i <= 2; i++) {
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.35, 6), dark); mic.position.set(cx + i * 1.1, 1.2, cz - 7.1); grp.add(mic);
      box(cx + i * 1.1 - 0.25, 1.03, cz - 6.78, cx + i * 1.1 + 0.25, 1.35, cz - 6.74, new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0x2a4a7a, emissiveIntensity: 0.8 }));
    }
    {
      const gx = cx + 10.0, gz = cz + 6.2;
      box(gx - 1.2, 3.1, gz - 1.0, gx + 1.2, 3.25, gz + 1.0, steel);
      for (const [dx, dz] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) box(gx + dx - 0.06, 0.21, gz + dz - 0.06, gx + dx + 0.06, 3.1, gz + dz + 0.06, steel);
      for (const dx of [-0.6, 0.6]) { const cam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.32), dark); cam.position.set(gx + dx, 3.6, gz - 0.3); cam.rotation.y = -0.6; grp.add(cam); }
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
      addRingWalk(0.9, 5.2, CLUB);          // Floor 2: Club Deck & Sovereign's Box
      addRingWalk(2.0, 7.6, UP0);           // Floor 3: Upper Grandstand front concourse
      addRingWalk(OCIN - 2.4, OCIN + 0.2, OH);  // Floor 4: Overhead Broadcast Catwalk
    }
  }
  const floors = [
    { key: 'court', label: '1 · Court', x: cx, y: 0.24, z: z0 + 7.2, yaw: 0 },
    { key: 'club', label: '2 · Club Deck', x: x0 + 3.8, y: CLUB, z: cz, yaw: Math.PI / 2 },
    { key: 'upper', label: '3 · Upper Deck', x: cx, y: UP0, z: z0 + 6.4, yaw: 0 },
    { key: 'overhead', label: '4 · Overhead', x: cx, y: OH, z: z0 + OCIN - 1.1, yaw: 0 },
  ];

  G.stadium = { group: grp, seats: crowdSpots, screens, ribbons, cones, S, RIM, CAN0, CLUB, UP0, OH, floors };
  return G.stadium;
}
