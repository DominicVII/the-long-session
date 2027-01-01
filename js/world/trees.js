// Trees grown, not placed: every species is a branching skeleton of tapered, bending limbs with bark, and a crown of
// leaf-cluster cards hung on the outer twigs. The cards carry normals that bow out from the crown's heart, so the
// canopy shades as one soft mass (lit on top, dark and hollow underneath) instead of as flat paper.
// Near the camera each tree is drawn in full; out past the near ring it keeps a soft low crown of the same colour.
import * as THREE from 'three';
import { rng, clamp } from '../util.js';
import { weather } from './materials.js';
import { realism } from './realism.js';
import { aaaUniforms } from '../render/aaa.js';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();

// ---------------- textures ----------------
function leafAtlas() {
  // a 2x2 atlas of leaf sprays: each a twig with leaves in three greens, a lighter midrib, on clear ground
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const r = rng(1234);
  for (let cell = 0; cell < 4; cell++) {
    const ox = (cell % 2) * S / 2, oy = Math.floor(cell / 2) * S / 2, H = S / 2;
    x.save(); x.beginPath(); x.rect(ox, oy, H, H); x.clip();
    const n = 120 + cell * 14;
    // the twig
    x.strokeStyle = '#4a3b2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(ox + H * 0.5, oy + H * 0.98); x.quadraticCurveTo(ox + H * (0.42 + cell * 0.04), oy + H * 0.55, ox + H * 0.5, oy + H * 0.12); x.stroke();
    for (let i = 0; i < n; i++) {
      const t = r(), ang = r() * Math.PI * 2, rad = H * (0.04 + 0.4 * Math.sqrt(r()));
      const px = ox + H * 0.5 + Math.cos(ang) * rad * 0.9, py = oy + H * (0.52 - 0.04) + Math.sin(ang) * rad;
      const L = H * (0.038 + r() * 0.022), W = L * (0.44 + r() * 0.12), rot = ang + Math.PI / 2 + (r() - 0.5) * 0.9;
      const g = 0.62 + r() * 0.38, yel = r();
      const base = [Math.round((52 + yel * 40) * g), Math.round((92 + yel * 30) * g + 10), Math.round((34 + yel * 6) * g)];
      x.save(); x.translate(px, py); x.rotate(rot);
      x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
      x.beginPath(); x.moveTo(0, -L); x.bezierCurveTo(W, -L * 0.5, W * 0.9, L * 0.5, 0, L); x.bezierCurveTo(-W * 0.9, L * 0.5, -W, -L * 0.5, 0, -L); x.fill();
      // shade one half, light the midrib
      x.fillStyle = 'rgba(0,0,0,0.13)'; x.beginPath(); x.moveTo(0, -L); x.bezierCurveTo(W, -L * 0.5, W * 0.9, L * 0.5, 0, L); x.fill();
      x.strokeStyle = 'rgba(210,230,170,0.3)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(0, -L * 0.9); x.lineTo(0, L * 0.9); x.stroke();
      x.restore();
      void t;
    }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

function barkTexture() {
  // vertical furrows that wander, plates between them, lichen in the cracks; tiles across 1 m of girth and 1 m of height
  const S = 256, c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = c.height = n.width = n.height = S;
  const x = c.getContext('2d'), nx = n.getContext('2d'), img = x.createImageData(S, S), nimg = nx.createImageData(S, S);
  const r = rng(99), H = new Float32Array(S * S);
  const P = []; for (let i = 0; i < 64; i++) P.push(r() * Math.PI * 2);
  const wav = (u, v) => { let s = 0; for (let k = 1; k <= 4; k++) s += Math.sin(v * Math.PI * 2 * k + P[k] + Math.sin(u * Math.PI * 2 * (k + 1) + P[k + 8]) * 0.6) / k; return s; };
  for (let y = 0; y < S; y++) for (let X = 0; X < S; X++) {
    const u = X / S, v = y / S;
    const f = Math.sin((u * 9 + 0.18 * wav(v, u)) * Math.PI * 2);
    const plate = Math.pow(Math.abs(f), 0.55), crack = 1 - plate;
    const cross = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 7 + wav(u, v) * 2);
    const h = plate * (0.75 + 0.25 * cross);
    H[y * S + X] = h;
    const l = 0.18 + h * 0.3 + (r() - 0.5) * 0.04, lich = crack * Math.max(0, wav(u * 2, v) * 0.5) * 0.4;
    const i = (y * S + X) * 4;
    img.data[i] = clamp(l * 1.05 + lich * 0.3, 0, 1) * 255; img.data[i + 1] = clamp(l * 0.92 + lich * 0.5, 0, 1) * 255; img.data[i + 2] = clamp(l * 0.78 + lich * 0.2, 0, 1) * 255; img.data[i + 3] = 255;
  }
  for (let y = 0; y < S; y++) for (let X = 0; X < S; X++) {
    const l = H[y * S + ((X - 1 + S) % S)], rr = H[y * S + ((X + 1) % S)], u = H[((y - 1 + S) % S) * S + X], d = H[((y + 1) % S) * S + X];
    let ax = (l - rr) * 3, ay = (u - d) * 3, az = 1; const len = Math.hypot(ax, ay, az); ax /= len; ay /= len; az /= len;
    const i = (y * S + X) * 4; nimg.data[i] = (ax * 0.5 + 0.5) * 255; nimg.data[i + 1] = (ay * 0.5 + 0.5) * 255; nimg.data[i + 2] = (az * 0.5 + 0.5) * 255; nimg.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0); nx.putImageData(nimg, 0, 0);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { map: mk(c, true), normalMap: mk(n, false) };
}

// ---------------- growing a species ----------------
// species: trunk height to the first fork, limb count, spread angle, crown shape, leaf density, card size
const SPECIES = [
  { name: 'elm', trunk: 3.6, rad: 0.24, limbs: 4, spread: 0.55, up: 0.75, len: 4.6, depth: 3, cards: 9, card: 1.35, droop: 0.12, tint: [0.92, 1, 0.86] },
  { name: 'oak', trunk: 2.4, rad: 0.3, limbs: 5, spread: 0.95, up: 0.45, len: 4.2, depth: 3, cards: 10, card: 1.45, droop: 0.02, tint: [0.86, 0.95, 0.78] },
  { name: 'linden', trunk: 2.8, rad: 0.22, limbs: 6, spread: 0.7, up: 0.85, len: 3.6, depth: 3, cards: 9, card: 1.2, droop: 0.04, tint: [0.98, 1.04, 0.84], leader: true },
  { name: 'plane', trunk: 3.0, rad: 0.26, limbs: 4, spread: 0.8, up: 0.6, len: 4.0, depth: 3, cards: 9, card: 1.5, droop: 0.06, tint: [0.9, 0.98, 0.8] },
];

function grow(sp, seed, density) {
  const r = rng(seed);
  const wood = { pos: [], nor: [], uv: [], idx: [] };
  const tips = [];                       // where leaf clusters hang: [point, direction, size]
  // a tapered, bending limb: rings along a gentle curve
  const limb = (p0, dir, len, r0, r1, segs, radial) => {
    const pts = [], d = dir.clone();
    let p = p0.clone();
    for (let i = 0; i <= segs; i++) {
      pts.push({ p: p.clone(), d: d.clone() });
      if (i < segs) {
        d.x += (r() - 0.5) * 0.28; d.z += (r() - 0.5) * 0.28; d.y -= sp.droop * (i / segs); d.normalize();
        p = p.clone().addScaledVector(d, len / segs);
      }
    }
    const base = wood.pos.length / 3;
    let along = 0;
    for (let i = 0; i <= segs; i++) {
      const { p, d } = pts[i], t = i / segs, rad = r0 + (r1 - r0) * t;
      if (i > 0) along += pts[i].p.distanceTo(pts[i - 1].p);
      // a frame around d
      _a.set(0, 1, 0); if (Math.abs(d.y) > 0.95) _a.set(1, 0, 0);
      const s1 = _a.clone().cross(d).normalize(), s2 = d.clone().cross(s1).normalize();
      for (let k = 0; k <= radial; k++) {
        const ang = (k / radial) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
        // root flare at the very foot of the trunk
        const flare = (p0.y < 0.05 && i === 0) ? 1.35 + 0.25 * Math.sin(ang * 5) : 1;
        const n = _b.set(0, 0, 0).addScaledVector(s1, c).addScaledVector(s2, s);
        wood.pos.push(p.x + n.x * rad * flare, p.y + n.y * rad * flare, p.z + n.z * rad * flare);
        wood.nor.push(n.x, n.y, n.z);
        wood.uv.push((k / radial) * Math.max(1, Math.round(rad * 2 * Math.PI / 0.5)), along / 1.0);
      }
    }
    for (let i = 0; i < segs; i++) for (let k = 0; k < radial; k++) {
      const a = base + i * (radial + 1) + k, b = a + radial + 1;
      wood.idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return pts;
  };
  const branch = (p0, dir, len, rad, depth) => {
    const radial = depth === 0 ? 9 : depth === 1 ? 6 : depth === 2 ? 4 : 3;
    const pts = limb(p0, dir, len, rad, rad * (depth === 0 ? 0.62 : 0.45), depth === 0 ? 5 : depth === 1 ? 3 : 2, radial);
    const end = pts[pts.length - 1];
    if (depth >= sp.depth) { tips.push([end.p, end.d, 1]); return; }
    const kids = depth === 0 ? sp.limbs : 2 + Math.floor(r() * 2);
    const golden = 2.39996;
    let rot = r() * Math.PI * 2;
    for (let i = 0; i < kids; i++) {
      rot += golden;
      // limbs leave from the upper part of the parent, the last ones from the very end
      const at = depth === 0 ? 0.62 + 0.38 * (i / Math.max(1, kids - 1)) : 0.55 + 0.45 * r();
      const k = Math.min(pts.length - 1, Math.round(at * (pts.length - 1))), from = pts[k];
      const tilt = (depth === 0 ? sp.spread : 0.6 + r() * 0.35);
      _a.set(0, 1, 0); if (Math.abs(from.d.y) > 0.95) _a.set(1, 0, 0);
      const s1 = _a.clone().cross(from.d).normalize(), s2 = from.d.clone().cross(s1).normalize();
      const side = s1.clone().multiplyScalar(Math.cos(rot)).addScaledVector(s2, Math.sin(rot));
      const nd = from.d.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt));
      nd.y += sp.up * (depth === 0 ? 0.6 : 0.3); nd.normalize();
      const nl = (depth === 0 ? sp.len : len * (0.55 + r() * 0.2)) * (0.85 + r() * 0.3);
      branch(from.p, nd, nl, rad * (depth === 0 ? 0.55 : 0.6), depth + 1);
      // a few leaves along the way too, not only at the tips
      if (depth >= 1 && r() < 0.6) tips.push([from.p.clone().addScaledVector(nd, nl * 0.4), nd, 0.8]);
    }
    if (sp.leader && depth === 0) branch(end.p, new THREE.Vector3(0, 1, 0), len * 0.9, rad * 0.5, 1);
  };
  const trunkDir = new THREE.Vector3((r() - 0.5) * 0.12, 1, (r() - 0.5) * 0.12).normalize();
  branch(new THREE.Vector3(0, -0.15, 0), trunkDir, sp.trunk + r() * 0.8, sp.rad, 0);

  // the crown's heart: average of the tips
  const ctr = new THREE.Vector3(); for (const t of tips) ctr.add(t[0]); ctr.multiplyScalar(1 / tips.length);
  let crownR = 0; for (const t of tips) crownR = Math.max(crownR, Math.hypot(t[0].x - ctr.x, (t[0].y - ctr.y) * 1.3, t[0].z - ctr.z));
  const leaf = { pos: [], nor: [], uv: [], col: [], idx: [] };
  const cards = Math.max(4, Math.round(sp.cards * 1.8 * density));
  for (const [p, d, w] of tips) {
    for (let i = 0; i < cards * w; i++) {
      const c = p.clone().add(_v.set((r() - 0.5) * 1.3, (r() - 0.35) * 1.0, (r() - 0.5) * 1.3)).addScaledVector(d, r() * 0.5);
      const size = sp.card * (0.75 + r() * 0.5);
      // a card turned at random but mostly facing out and a little up
      const out = c.clone().sub(ctr); out.y *= 0.5; out.normalize();
      const nrm = out.clone().add(_v.set(r() - 0.5, r() * 0.8, r() - 0.5)).normalize();
      _a.set(0, 1, 0); if (Math.abs(nrm.y) > 0.9) _a.set(1, 0, 0);
      const t1 = _a.clone().cross(nrm).normalize(), t2 = nrm.clone().cross(t1).normalize();
      _q.setFromAxisAngle(nrm, r() * Math.PI * 2); t1.applyQuaternion(_q); t2.applyQuaternion(_q);
      const cell = Math.floor(r() * 4), u0 = (cell % 2) * 0.5, v0 = Math.floor(cell / 2) * 0.5;
      const base = leaf.pos.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = c.clone().addScaledVector(t1, su * size * 0.5).addScaledVector(t2, sv * size * 0.5);
        leaf.pos.push(q.x, q.y, q.z);
        // shading normal: from the crown's heart through this corner, blended with the card's own
        const sn = q.clone().sub(ctr); sn.y = sn.y * 0.8 + crownR * 0.25; sn.normalize().multiplyScalar(0.8).addScaledVector(nrm, 0.2).normalize();
        leaf.nor.push(sn.x, sn.y, sn.z);
        leaf.uv.push(u0 + (su > 0 ? 0.5 : 0) * 0.999, 1 - (v0 + (sv > 0 ? 0 : 0.5)) * 0.999);
        // hollow and dark inside the crown, light at its top and rim
        const k = clamp(q.distanceTo(ctr) / (crownR || 1), 0, 1), top = clamp((q.y - ctr.y) / (crownR || 1) * 0.5 + 0.5, 0, 1);
        const v = clamp(0.38 + 0.42 * k + 0.3 * top, 0.3, 1.15);
        leaf.col.push(v * sp.tint[0], v * sp.tint[1], v * sp.tint[2]);
      }
      leaf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const mk = (o, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
    g.setIndex(o.idx); g.computeBoundingSphere(); return g;
  };
  return { wood: mk(wood), leaves: mk(leaf, true), ctr, crownR };
}

// the far crown: a few soft blobs, coloured like the near one
function farCrown(ctr, R) {
  const parts = [], r = rng(5);
  const blobs = [[0, 0, 0, 1], [0.45, 0.25, 0.2, 0.72], [-0.45, 0.18, -0.25, 0.7], [0.1, 0.5, -0.1, 0.6], [-0.15, -0.25, 0.45, 0.66]];
  for (const [x, y, z, k] of blobs) {
    const g = new THREE.IcosahedronGeometry(R * k * 0.78, 1); const P = g.attributes.position;
    const seed = r() * 10;
    for (let i = 0; i < P.count; i++) {
      _v.set(P.getX(i), P.getY(i), P.getZ(i)); const n = _v.clone().normalize();
      _v.multiplyScalar(1 + 0.14 * Math.sin(n.x * 5.1 + seed) * Math.sin(n.y * 4.3 + seed * 2) * Math.sin(n.z * 6.7 + seed));
      P.setXYZ(i, _v.x + ctr.x + x * R, _v.y * 0.82 + ctr.y + y * R, _v.z + ctr.z + z * R);
    }
    g.computeVertexNormals(); parts.push(g.index ? g.toNonIndexed() : g);
  }
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; }
  for (let i = 0; i < n; i++) { const k = clamp((pos[i * 3 + 1] - ctr.y + R) / (2 * R), 0, 1), v = 0.42 + k * 0.5; col[i * 3] = v * 0.9; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 0.78; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function swayShader(mat, sway, key, leaves) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sway);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec2 uDir;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float ph = ip.x*0.31 + ip.z*0.17;
          float h = max(0.0, position.y - 2.0);
          float gust = 0.72 + 0.45 * sin(uTime * 0.85 - dot(ip.xz, uDir) * 0.045);
          float s = (sin(uTime*1.3 + ph) * 0.6 + sin(uTime*2.9 + ph*1.7) * 0.25) * uWind * gust;
          ${leaves ? 'float fl = sin(uTime*7.0 + position.x*3.1 + position.z*2.3 + ph) * 0.035 * (0.3 + uWind * gust);' : 'float fl = 0.0;'}
          transformed.x += uDir.x * (s * 0.05 * h + uWind * 0.03 * h) + fl; transformed.z += uDir.y * (s * 0.05 * h + uWind * 0.03 * h) - fl;
          transformed.y -= abs(s) * 0.012 * h + fl * 0.5; }`);
    if (leaves) {
      sh.uniforms.uFoliageSSS = aaaUniforms.uFoliageSSS;
      sh.uniforms.uSunDir = realism.uSunDir;
      sh.uniforms.uSunCol = realism.uSunCol;
      sh.uniforms.uSunUp = realism.uSunUp;
      sh.uniforms.uIndoor = realism.uIndoor;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLeafWPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLeafWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFoliageSSS, uSunUp, uIndoor; uniform vec3 uSunDir, uSunCol; varying vec3 vLeafWPos;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          if (uFoliageSSS > 0.5 && uIndoor < 0.5) {
            vec3 lV = normalize(cameraPosition - vLeafWPos);
            float bv = max(dot(lV, -uSunDir), 0.0);
            float back = bv * bv * bv;
            float wrap = clamp(0.35 + 0.65 * uSunDir.y, 0.0, 1.0);
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.58, 0.78, 0.24) * uSunCol * (back * 0.68 + wrap * 0.14) * uSunUp * (1.0 - uIndoor);
          }`);
    }
  };
  mat.customProgramCacheKey = () => key;
}

// list: [{x, y, z, s}] — every tree in the world. opts.near: the radius drawn in full
export function buildForest(scene, list, M, opts = {}) {
  if (!list.length) return null;
  const near = opts.near || 180, density = opts.density || 1;
  const sway = { uTime: weather.uTime, uWind: { value: 0.5 }, uDir: { value: new THREE.Vector2(0.8, 0.35) } };
  const bk = barkTexture();
  const bark = new THREE.MeshStandardMaterial({ map: bk.map, normalMap: bk.normalMap, color: 0xb8aa98, roughness: 0.95, metalness: 0 });
  bark.normalScale.set(1.2, 1.2);
  bark.userData.uvm = [0.5, 1];   // its texture runs 0.5 m to a unit round the trunk and 1 m along it (see grow)
  swayShader(bark, sway, 'treeBark', false);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafAtlas(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, color: 0xffffff });
  swayShader(leafMat, sway, 'treeLeaf', true);
  const farMat = new THREE.MeshStandardMaterial({ color: 0x3f5c30, roughness: 0.9, metalness: 0, vertexColors: true });
  swayShader(farMat, sway, 'treeFar', false);

  const kinds = SPECIES.map((sp, i) => grow(sp, 101 + i * 37, density));
  const r = rng(77);
  // every tree: its species, its matrix, its tint
  const trees = list.map((t) => {
    const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1;
    const sp = t.kind != null ? t.kind : Math.floor(h * SPECIES.length);
    const k = (t.s || 1) * (0.85 + r() * 0.3) * 0.82;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y || 0, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2), new THREE.Vector3(k, k * (0.92 + r() * 0.2), k));
    const c = new THREE.Color(0.86 + r() * 0.22, 0.9 + r() * 0.16, 0.8 + r() * 0.2);
    return { x: t.x, z: t.z, sp, m, c };
  });
  const meshes = [];
  const sets = kinds.map((k, i) => {
    const n = trees.filter((t) => t.sp === i).length || 1;
    const wood = new THREE.InstancedMesh(k.wood, bark, n), leaves = new THREE.InstancedMesh(k.leaves, leafMat, n), far = new THREE.InstancedMesh(farCrown(k.ctr, k.crownR), farMat, n);
    const trunkFar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.22, k.ctr.y, 5).translate(0, k.ctr.y / 2, 0), bark, n);
    for (const im of [wood, leaves, far, trunkFar]) { im.castShadow = (im === wood || im === leaves); im.receiveShadow = true; im.userData.streamed = true; im.count = 0; im.frustumCulled = false; scene.add(im); meshes.push(im); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    leaves.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    return { wood, leaves, far, trunkFar };
  });
  let lx = 1e9, lz = 1e9, lFar = -1, lLod = -1;
  const update = (cam, farDist = 440, lodScale = 1) => {
    if (Math.hypot(cam.x - lx, cam.z - lz) < 6 && lFar === farDist && lLod === lodScale) return;
    lx = cam.x; lz = cam.z; lFar = farDist; lLod = lodScale;
    const nearCut = near * lodScale;
    const nn = sets.map(() => 0), nf = sets.map(() => 0);
    for (const t of trees) {
      const s = sets[t.sp], d = Math.hypot(t.x - cam.x, t.z - cam.z);
      if (d > farDist) continue;
      if (d < nearCut) { const i = nn[t.sp]++; s.wood.setMatrixAt(i, t.m); s.leaves.setMatrixAt(i, t.m); s.leaves.setColorAt(i, t.c); }
      else { const i = nf[t.sp]++; s.far.setMatrixAt(i, t.m); s.trunkFar.setMatrixAt(i, t.m); s.far.setColorAt(i, t.c); }
    }
    sets.forEach((s, i) => {
      s.wood.count = s.leaves.count = nn[i]; s.far.count = s.trunkFar.count = nf[i];
      for (const im of [s.wood, s.leaves, s.far, s.trunkFar]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    });
  };
  update({ x: list[0].x, z: list[0].z });
  const tris = kinds.map((k) => ({ wood: k.wood.index.count / 3, leaves: k.leaves.index.count / 3 }));
  return { meshes, sway, count: list.length, update, tris, bark };
}
