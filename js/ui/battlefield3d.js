// The Army War Table as a real battlefield, at true scale (one unit of the simulation is one metre): the ground the
// simulation fights over (js/game/realtimewar.js), its ridges, river, fords, rail junction and depots, laid with
// photo-scanned soil, turf and gravel (CC0, assets/surfaces), with farm fields, hedgerows, copses, villages and a
// railway; and on it the armies themselves. Every infantry division is a body of real soldiers in its nation's field
// dress (js/ui/battlecrowd.js), formed in line, in column at the fords, kneeling and lying to fire, digging in and
// breaking; every man the simulation loses falls where he stood, when the shell that killed him lands. Armour is
// tanks with their commanders up in the hatch, the artillery real howitzers worked by their crews, the air wings
// aircraft in formation. Shots, bursts, smoke and craters come from the simulation's own record of fire
// (js/ui/battlefx.js). Nothing here decides anything: the simulation does; this only shows it.
//
// The camera can be flown by hand (drag, orbit, zoom, tap a unit to follow it) or handed to the broadcast director
// (js/ui/battlecast.js), which cuts between shots as a match is covered.
import * as THREE from 'three';
import { createCrowd, fieldOf } from './battlecrowd.js';
import { tankParts, gunParts, planeParts, truckParts, wagonParts, houseGeo, churchGeo, shedGeo, tentGeo, crateGeo, sandbagGeo, treeParts, kitMaterial, tintAttr, paintOf, M4, Builder, replaceMilitaryKitWhenLoaded } from './battlekit.js';
import { createFX } from './battlefx.js';
import { HUMAN, loadHuman } from '../actors/human.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// spread by key: where a man stands in the ranks, where a tree grows. Placement, never an outcome
const hr = (...k) => (hashStr(k.join(':')) % 1000003) / 1000003;
const TAU = Math.PI * 2;
const wrapA = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnTo = (a, b, max) => a + clamp(wrapA(b - a), -max, max);
const alive = (u) => u && u.state !== 'destroyed';
// the battlefield's own seconds in one second of the simulation: at the broadcast's quarter pace the field moves in
// real time (infantry at a quick march, guns at a walk, a shell's flight its true length)
export const WORLD_PER_SIM = 4;
const W = WORLD_PER_SIM;

const TIER = {
  low: { people: false, cap: 0, inf: 10, tanks: 2, guns: 2, planes: 2, crew: 3, trees: 280, hedge: 700, shadow: 0, fx: 500, step: 8, aa: false, pr: 1, bodies: 90, decals: 120, lod: 0, res: ['512', '256'] },
  medium: { people: true, cap: 620, inf: 16, tanks: 3, guns: 2, planes: 3, crew: 4, trees: 650, hedge: 1500, shadow: 1024, fx: 900, step: 5, aa: false, pr: 1.5, bodies: 180, decals: 200, lod: 140, res: ['512', '256'] },
  high: { people: true, cap: 1150, inf: 24, tanks: 3, guns: 2, planes: 3, crew: 4, trees: 1300, hedge: 2600, shadow: 2048, fx: 1500, step: 4, aa: true, pr: 2, bodies: 320, decals: 280, lod: 210, res: ['1k', '512'] },
  ultra: { people: true, cap: 1500, inf: 24, tanks: 3, guns: 2, planes: 3, crew: 4, trees: 2000, hedge: 3600, shadow: 4096, fx: 2200, step: 3, aa: true, pr: 2, bodies: 450, decals: 360, lod: 300, res: ['1k', '1k'] },
};
const SIDE_COL = [0x2f5fa8, 0xb23a2e];
const SUN = V(0.52, 0.62, 0.58).normalize();

// ------------------------------------------------------------------ the sky: a clear afternoon with fair-weather cloud
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN.clone() }, uTop: { value: new THREE.Color(0x2f5c9a) }, uHor: { value: new THREE.Color(0xc4cfd6) }, uGround: { value: new THREE.Color(0x77735f) }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun, uTop, uHor, uGround; uniform float uTime; varying vec3 vD;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5));
        c = mix(c, uGround, smoothstep(0.0, -0.06, h));
        float s = max(dot(d, uSun), 0.0);
        if (h > 0.0) {
          vec2 p = d.xz / (h + 0.12) * 1.4 + vec2(uTime * 0.004, 0.0);
          float n = fbm(p), cl = smoothstep(0.52, 0.78, n) * smoothstep(0.0, 0.18, h);
          vec3 cc = mix(vec3(0.62, 0.64, 0.68), vec3(1.0, 0.98, 0.94), smoothstep(0.5, 0.9, n + s * 0.2));
          c = mix(c, cc, cl * 0.85);
        }
        c += vec3(1.0, 0.93, 0.8) * (pow(s, 1200.0) * 30.0 + pow(s, 14.0) * 0.22);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------ the ground's textures (the scans; flat colours until they arrive)
const SCANS = { grass: 'leafy_grass', macro: 'aerial_grass_rock', mud: 'brown_mud_02', gravel: 'gravel_floor' };
const MEAN = { grass: [0.32, 0.236, 0.106], macro: [0.171, 0.123, 0.028], mud: [0.079, 0.062, 0.041], gravel: [0.382, 0.256, 0.148] };
function flatTex(rgbLin, srgb = true) {
  const to = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  const d = srgb ? new Uint8Array([to(rgbLin[0]), to(rgbLin[1]), to(rgbLin[2]), 255]) : new Uint8Array([128, 128, 255, 255]);
  const t = new THREE.DataTexture(d, 1, 1); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function loadTex(url, srgb, aniso) {
  return new Promise((res) => {
    new THREE.TextureLoader().load(url, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.needsUpdate = true; res(t); }, undefined, () => res(null));
  });
}
function terrainMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  m.normalMap = U.grassN.value; m.normalScale.set(0.85, 0.85);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 aSplat; attribute vec3 aTint; attribute float aFur; varying vec4 vSplat; varying vec3 vTint; varying float vFur; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvSplat = aSplat; vTint = aTint; vFur = aFur; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D tGrass, tMacro, tMud, tGravel, tMudN; uniform vec3 uMacroMean, uGrassTint; varying vec4 vSplat; varying vec3 vTint; varying float vFur; varying vec3 vWP;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 wp = vWP.xz;
        float camD = length(vWP - cameraPosition);
        float nearK = 1.0 - smoothstep(50.0, 240.0, camD);
        vec3 g1 = texture2D(tGrass, wp / 2.0).rgb, g2 = texture2D(tGrass, wp / 7.3 + 0.37).rgb;
        vec3 mac = texture2D(tMacro, wp / 15.0).rgb, mac2 = texture2D(tMacro, wp / 67.0 + 0.5).rgb;
        vec3 grass = mix(mix(g1, g2, 0.4), g2, 1.0 - nearK) * uGrassTint;
        grass *= mix(vec3(1.0), clamp(mac2 / uMacroMean, 0.4, 1.8), 0.5);
        vec3 mud = texture2D(tMud, wp / 2.6).rgb * 2.4;
        if (vFur > -0.5) { vec2 fd = vec2(cos(vFur), sin(vFur)); float fu = sin(dot(wp, fd) * 6.2832 / 0.95); mud *= 0.74 + 0.26 * smoothstep(-0.6, 0.8, fu); }
        vec3 grav = texture2D(tGravel, wp / 2.25).rgb * 0.8;
        vec3 rock = mac * 2.3;
        vec4 sp = vSplat / max(1e-3, vSplat.x + vSplat.y + vSplat.z + vSplat.w);
        diffuseColor.rgb *= (grass * sp.x + mud * sp.y + grav * sp.z + rock * sp.w) * vTint;`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
          vec3 mudN = texture2D(tMudN, vNormalMapUv * (2.0 / 2.6)).xyz * 2.0 - 1.0;
          mapN = normalize(mix(mapN, mudN, clamp(sp.y + sp.z, 0.0, 1.0)));
          mapN.xy *= normalScale * nearK;
          normal = normalize(tbn * mapN);
        #endif`);
  };
  m.customProgramCacheKey = () => 'battlefield-ground';
  return m;
}
function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x32402f, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.9, depthWrite: true });
  const U = { uT: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aDepth; varying float vDepth; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvDepth = aDepth; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uT; varying float vDepth; varying vec3 vWP;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(0.24, 0.22, 0.15), diffuseColor.rgb, smoothstep(0.1, 1.4, vDepth));\n diffuseColor.a *= mix(0.45, 1.0, smoothstep(0.05, 1.0, vDepth));')
      .replace('#include <normal_fragment_maps>', `
        vec2 q = vWP.xz;
        vec3 wn = normalize(vec3(cos(q.x * 0.9 + uT * 1.3) * 0.06 + cos((q.x + q.y) * 2.3 + uT * 2.1) * 0.05, 1.0, cos(q.y * 1.4 - uT * 1.1) * 0.06 + cos((q.x - q.y) * 3.1 - uT * 1.7) * 0.05));
        normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);`);
  };
  m.userData.U = U;
  m.customProgramCacheKey = () => 'battlefield-water';
  return m;
}

// ------------------------------------------------------------------ the ground itself
// grid coordinates: uniform over the field, growing toward the horizon
function axis(a0, a1, step, outer, n) {
  const mid = []; for (let v = a0; v <= a1 + 1e-6; v += step) mid.push(v);
  const L = [], R = []; let s = step, v = a0; for (let i = 0; i < n; i++) { s *= 1.42; v -= s; L.push(Math.max(v, a0 - outer)); if (v <= a0 - outer) break; }
  s = step; v = mid[mid.length - 1]; for (let i = 0; i < n; i++) { s *= 1.42; v += s; R.push(Math.min(v, a1 + outer)); if (v >= a1 + outer) break; }
  return Float64Array.from([...L.reverse(), ...mid, ...R]);
}
function cellOf(A, v) { let lo = 0, hi = A.length - 1; if (v <= A[0]) return 0; if (v >= A[hi]) return hi - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; } return lo; }
// the distance from a point to a polyline, and the index of the nearest segment
function polyDist(P, x, z) {
  let best = 1e9;
  for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; const t = L2 ? clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1) : 0; const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) best = d; }
  return best;
}
// a polyline resampled every `step` metres, smoothly (Catmull-Rom through its points)
function resample(P, step) {
  const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => V(x, 0, z)), false, 'centripetal', 0.5);
  const n = Math.max(2, Math.ceil(curve.getLength() / step));
  return curve.getSpacedPoints(n).map((p) => [p.x, p.z]);
}

// the layout every battle on this table shares: roads from the depots to the fords and the junction, and the railway
function layout(T) {
  const ry = T.riverY, f0 = T.fords[0], f1 = T.fords[1];
  const roads = [
    [[-1400, 430], [-600, 436], [92, 440], [210, 446], [318, 452], [430, 452], [500, 452], [600, 446], [706, 440], [820, 430], [1000, 414], [1800, 390]],
    [[318, 452], [316, 380], [318, ry(318) + 40], [f0.x, ry(318)], [318, ry(318) - 40], [326, 150], [338, 60], [350, -300], [380, -1400]],
    [[706, 440], [704, 360], [706, ry(706) + 40], [f1.x, ry(706)], [706, ry(706) - 40], [760, 212], [860, 204], [908, 200], [1000, 186], [1600, 120]],
    [[-1200, 160], [-300, 150], [120, 150], [326, 150]],
    [[500, 452], [506, 540], [520, 700], [560, 1400]],
  ].map((p) => resample(p, 4));
  const rails = [
    [[-2600, 440], [-900, 444], [92, 452], [300, 458], [500, 462], [700, 470], [1000, 476], [2600, 500]],
    [[500, 462], [600, 468], [660, 452], [718, 400], [770, 320], [800, ry(800) + 30], [812, ry(812)], [826, ry(826) - 30], [860, 214], [908, 214], [1000, 200], [1800, 120], [3000, -200]],
  ].map((p) => resample(p, 3));
  // the villages: the junction town, a hamlet at the western ford, farmsteads
  const towns = [{ x: 500, z: 330, r: 150, n: 72, church: true, name: 'junction' }, { x: 300, z: 168, r: 40, n: 8, name: 'ford' }, { x: 742, z: 520, r: 30, n: 5 }, { x: 176, z: 560, r: 26, n: 4 }, { x: 660, z: 120, r: 26, n: 4 }, { x: 940, z: 560, r: 24, n: 3 }, { x: 120, z: 80, r: 24, n: 3 }];
  return { roads, rails, towns };
}

function buildGround(T, Q, L) {
  const xs = axis(-150, 1150, Q.step, 3600, 18), zs = axis(-150, 790, Q.step, 3600, 18);
  const nx = xs.length, nz = zs.length, N = nx * nz;
  // the river's surface: the bed smoothed along its course, a little over two metres deep
  const WX0 = -3800, WX1 = 4800, WS = 2, wn = Math.ceil((WX1 - WX0) / WS) + 1, bed = new Float32Array(wn), wlA = new Float32Array(wn);
  for (let i = 0; i < wn; i++) { const x = WX0 + i * WS; bed[i] = T.elev(x, T.riverY(x)); }
  { const R = 30; let acc = 0, cnt = 0; for (let i = 0; i < wn + R; i++) { if (i < wn) { acc += bed[i]; cnt++; } if (i - 2 * R - 1 >= 0) { acc -= bed[i - 2 * R - 1]; cnt--; } const c = i - R; if (c >= 0 && c < wn) wlA[c] = acc / cnt + 2.6; } }
  const wl = (x) => { const f = clamp((x - WX0) / WS, 0, wn - 1.001), i = Math.floor(f); return wlA[i] + (wlA[i + 1] - wlA[i]) * (f - i); };
  const fords = T.fords;
  const hgt = new Float32Array(N), pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), splat = new Float32Array(N * 4), tint = new Float32Array(N * 3), fur = new Float32Array(N);
  // farm fields: a wobbling grid of plots, each with its crop
  const FX = 128, FZ = 98;
  const bxAt = (i, z) => i * FX + (hr('bx', i) - 0.5) * 46 + Math.sin(z * 0.012 + i * 1.7) * 7;
  const bzAt = (j, x) => j * FZ + (hr('bz', j) - 0.5) * 36 + Math.sin(x * 0.010 + j * 2.3) * 6;
  const fieldAt = (x, z) => { let i = Math.floor(x / FX); if (x < bxAt(i, z)) i--; else if (x >= bxAt(i + 1, z)) i++; let j = Math.floor(z / FZ); if (z < bzAt(j, x)) j--; else if (z >= bzAt(j + 1, x)) j++; return [i, j]; };
  const nearTown = (x, z) => L.towns.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 12);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j];
    let h = T.elev(x, z);
    const c = T.riverY(x), dr = Math.abs(z - c), w = wl(x);
    if (dr < 10) h = Math.min(h, w - 2.4 * (1 - (dr / 10) ** 2));
    else if (dr < 18) h = Math.max(h, w + 0.06 * (dr - 10));
    let fordK = 0; for (const f of fords) fordK = Math.max(fordK, smooth(f.r + 8, f.r - 6, Math.abs(x - f.x)));
    if (fordK > 0 && dr < 12) h = lerp(h, Math.max(h, w - 0.42 - 0.06 * dr / 12), fordK);
    hgt[k] = h; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; uv[k * 2] = x / 2; uv[k * 2 + 1] = z / 2;
  }
  const H = (x, z) => {
    const i = cellOf(xs, x), j = cellOf(zs, z);
    const u = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]), 0, 1);
    const a = hgt[j * nx + i], b = hgt[(j + 1) * nx + i], cc = hgt[(j + 1) * nx + i + 1], d = hgt[j * nx + i + 1];
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : cc + (b - cc) * (1 - u) + (d - cc) * (1 - v);
  };
  const nrm = new Float32Array(N * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
    const dx = (hgt[j * nx + i1] - hgt[j * nx + i0]) / (xs[i1] - xs[i0]), dz = (hgt[j1 * nx + i] - hgt[j0 * nx + i]) / (zs[j1] - zs[j0]);
    const l = Math.hypot(dx, 1, dz); nrm[k * 3] = -dx / l; nrm[k * 3 + 1] = 1 / l; nrm[k * 3 + 2] = -dz / l;
  }
  // what each patch of ground is
  const roadMark = new Float32Array(N); const railMark = new Float32Array(N);
  const mark = (P, R, out) => { for (const [x, z] of P) { const i0 = cellOf(xs, x - R - 4), i1 = cellOf(xs, x + R + 4) + 1, j0 = cellOf(zs, z - R - 4), j1 = cellOf(zs, z + R + 4) + 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(xs[i] - x, zs[j] - z); const k = j * nx + i; out[k] = Math.max(out[k], smooth(R + 3.5, R - 0.5, d)); } } };
  for (const P of L.roads) mark(P, 3.2, roadMark);
  for (const P of L.rails) mark(P, 2.6, railMark);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j];
    const slope = Math.sqrt(Math.max(0, 1 / (nrm[k * 3 + 1] ** 2) - 1));
    const [fi, fj] = fieldAt(x, z), ft = hr('crop', fi, fj);
    let g = 1, m = 0, gv = 0, rk = 0, tr = 0.82, tg = 1.0, tb = 0.7, fa = -1;
    const town = nearTown(x, z), dr = Math.abs(z - T.riverY(x)), ridge = T.onRidge(x, z);
    if (!town && dr > 22 && !ridge) {
      if (ft < 0.3) { tr = 0.78; tg = 1.0; tb = 0.66; }                                 // pasture
      else if (ft < 0.48) { tr = 1.02; tg = 1.04; tb = 0.74; }                         // hay meadow
      else if (ft < 0.66) { g = 0.7; m = 0.3; tr = 1.45; tg = 1.12; tb = 0.58; }       // stubble
      else if (ft < 0.86) { g = 0.06; m = 1; tr = 1.08; tg = 1.0; tb = 0.95; fa = hr('fur', fi, fj) < 0.5 ? 0.04 * (hr('fa', fi, fj) - 0.5) : Math.PI / 2 + 0.04 * (hr('fa', fi, fj) - 0.5); }   // ploughed
      else { g = 0.62; m = 0.38; tr = 0.95; tg = 0.96; tb = 0.78; }                    // fallow
    }
    if (ridge) { tr = 0.86; tg = 0.98; tb = 0.7; }
    rk = smooth(0.2, 0.46, slope) * (0.75 + 0.5 * hr('rk', Math.round(x / 9), Math.round(z / 9)));
    if (dr < 18) { const wet = smooth(18, 9, dr); m = Math.max(m, wet); g *= 1 - wet * 0.85; fa = -1; }
    for (const f of T.fords) if (Math.abs(x - f.x) < f.r && dr < 11) { gv = Math.max(gv, 0.9); }
    m = Math.max(m, roadMark[k] * 0.55); g *= 1 - roadMark[k] * 0.5;
    gv = Math.max(gv, railMark[k] * 0.8); g *= 1 - railMark[k] * 0.6;
    splat[k * 4] = g * (1 - rk * 0.8); splat[k * 4 + 1] = m; splat[k * 4 + 2] = gv; splat[k * 4 + 3] = rk;
    tint[k * 3] = tr; tint[k * 3 + 1] = tg; tint[k * 3 + 2] = tb; fur[k] = fa;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = (j + 1) * nx + i, c = b + 1, d = a + 1; idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aSplat', new THREE.BufferAttribute(splat, 4)); geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 3)); geo.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
  const normalAt = (x, z) => { const e = 1.5; const dx = (H(x + e, z) - H(x - e, z)) / (2 * e), dz = (H(x, z + e) - H(x, z - e)) / (2 * e); return V(-dx, 1, -dz).normalize(); };
  return { geo, H, wl, normalAt, fieldAt, bxAt, bzAt, FX, FZ, xs, zs };
}

// the river: a ribbon of water down its whole course, shallow and clear over the fords
function buildRiver(T, G0) {
  const X0 = -3600, X1 = 4600, S = 5, n = Math.ceil((X1 - X0) / S) + 1, across = [-13, -8, -4, 0, 4, 8, 13];
  const pos = [], dep = [], idx = [];
  for (let i = 0; i < n; i++) {
    const x = X0 + i * S, c = T.riverY(x), w = G0.wl(x);
    const dzdx = (T.riverY(x + 1) - T.riverY(x - 1)) / 2, l = Math.hypot(1, dzdx), nx = -dzdx / l, nz = 1 / l;
    for (const a of across) { const px = x + nx * a, pz = c + nz * a; pos.push(px, w, pz); dep.push(Math.max(0, w - G0.H(px, pz))); }
  }
  const m = across.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a strip laid on the ground along a path (a road, the ballast of the railway)
function ribbon(P, half, hf, lift = 0.06) {
  const pos = [], uv = [], idx = []; let s = 0;
  for (let i = 0; i < P.length; i++) {
    const [x, z] = P[i], [ax, az] = P[Math.max(0, i - 1)], [bx, bz] = P[Math.min(P.length - 1, i + 1)];
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    if (i) s += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
    for (const t of [-1, -0.45, 0, 0.45, 1]) { const px = x + nx * half * t, pz = z + nz * half * t; pos.push(px, hf(px, pz) + lift, pz); uv.push((t + 1) / 2, s / (half * 2)); }
  }
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 1, c = a + 5, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function stripMaterial(map, color, edge = 0.22) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec2 vSU;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvSU = uv;');
    sh.fragmentShader = 'varying vec2 vSU;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 sampledDiffuseColor = texture2D(map, vec2(vSU.x * 0.9, vSU.y * 1.1));\n diffuseColor *= sampledDiffuseColor;\n#endif\n diffuseColor.a *= smoothstep(0.0, ' + edge.toFixed(2) + ', min(vSU.x, 1.0 - vSU.x));\n float rut = 1.0 - 0.18 * (smoothstep(0.24, 0.3, vSU.x) - smoothstep(0.32, 0.38, vSU.x) + smoothstep(0.62, 0.68, vSU.x) - smoothstep(0.7, 0.76, vSU.x));\n diffuseColor.rgb *= rut;');
  };
  m.customProgramCacheKey = () => 'battlefield-strip' + edge;
  return m;
}

// ------------------------------------------------------------------ a far-off soldier: a few boxes in his army's colours
function lodSoldier(k) {
  const F = fieldOf(k), B = new Builder(), skin = 0xa47c62;
  for (const sx of [1, -1]) { B.add(new THREE.BoxGeometry(0.16, 0.82, 0.18), M4(sx * 0.1, 0.43, 0), F.trou); B.add(new THREE.BoxGeometry(0.15, 0.12, 0.26), M4(sx * 0.1, 0.06, 0.04), F.boot); B.add(new THREE.BoxGeometry(0.12, 0.6, 0.13), M4(sx * 0.27, 1.12, 0.04, -0.3, 0, 0), F.tunic); }
  B.add(new THREE.BoxGeometry(0.42, 0.62, 0.26), M4(0, 1.15, 0), F.tunic);
  B.add(new THREE.BoxGeometry(0.34, 0.36, 0.18), M4(0, 1.2, -0.2), F.pack);
  B.add(new THREE.BoxGeometry(0.2, 0.24, 0.22), M4(0, 1.6, 0.01), skin);
  B.add(new THREE.SphereGeometry(0.16, 8, 4, 0, TAU, 0, Math.PI / 2), M4(0, 1.68, 0, 0, 0, 0, 1, 0.75, 1.1), F.helmC);
  B.add(new THREE.BoxGeometry(0.04, 0.05, 1.1), M4(-0.05, 1.18, 0.3, -0.35, 0, 0), 0x3a2a1c);
  return B.geometry();
}

// ------------------------------------------------------------------ the view
export function createBattlefield(container, getSim, opts = {}) {
  const qn = TIER[opts.quality] ? opts.quality : (matchMedia?.('(pointer: coarse)')?.matches ? 'medium' : 'high');
  const Q = TIER[qn];
  const renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(Q.pr, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const dom = renderer.domElement;
  dom.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;outline:none';
  container.append(dom);
  const overlay = document.createElement('div'); overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font:12px Georgia,serif';
  container.append(overlay);
  const busy = document.createElement('div'); busy.style.cssText = 'position:absolute;left:50%;bottom:14%;transform:translateX(-50%);padding:6px 14px;background:rgba(10,12,16,.75);color:#e8e2d2;border:1px solid #6a6150;border-radius:6px;font:13px Georgia,serif;display:none';
  overlay.append(busy);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 12000);
  const haze = new THREE.Color(0xb9c3c8);
  scene.fog = new THREE.FogExp2(haze, 0.00026);
  const skyMat = skyMaterial(), sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  // the light of the sky on everything (an environment taken from the sky itself)
  try {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), em = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial());
    em.material.uniforms.uSun.value.copy(SUN); es.add(em);
    scene.environment = pm.fromScene(es, 0.02, 0.1, 400).texture; scene.environmentIntensity = 0.75;
    pm.dispose(); em.geometry.dispose(); em.material.dispose();
  } catch (e) { /* no environment light: the hemisphere carries it */ }
  const sun = new THREE.DirectionalLight(0xfff0da, 2.9); sun.position.copy(SUN).multiplyScalar(500); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xc2d3e6, 0x5e5442, 0.42); scene.add(hemi);
  if (Q.shadow) { sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; const c = sun.shadow.camera; c.near = 1; c.far = 2400; }

  // the scans for the ground, as this device can carry them
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const ver = opts.build ? '?v=' + encodeURIComponent(opts.build) : '';
  const base = opts.surfaces || 'assets/surfaces/';
  const GU = { tGrass: { value: flatTex(MEAN.grass) }, tMacro: { value: flatTex(MEAN.macro) }, tMud: { value: flatTex(MEAN.mud) }, tGravel: { value: flatTex(MEAN.gravel) }, tMudN: { value: flatTex(null, false) }, grassN: { value: flatTex(null, false) }, uMacroMean: { value: new THREE.Vector3(...MEAN.macro) }, uGrassTint: { value: new THREE.Vector3(0.78, 1.04, 0.6) } };
  const groundMat = terrainMaterial(GU);
  const gravelTex = { value: null };
  const roadMat = stripMaterial(null, 0xb5a58a, 0.3), ballastMat = stripMaterial(null, 0x8f8a82, 0.16);
  const texJobs = [];
  if (qn !== 'low') {
    const [rd, rn] = Q.res;
    const job = (k, kind, res, srgb, apply) => texJobs.push(loadTex(`${base}${SCANS[k]}_${kind}_${res}.webp${ver}`, srgb, aniso).then((t) => { if (t) apply(t); }));
    job('grass', 'd', rd, true, (t) => { GU.tGrass.value = t; });
    job('macro', 'd', '512', true, (t) => { GU.tMacro.value = t; });
    job('mud', 'd', rd, true, (t) => { GU.tMud.value = t; });
    job('gravel', 'd', rd, true, (t) => { GU.tGravel.value = t; const a = t.clone(); a.repeat.set(1, 1); roadMat.map = a; roadMat.needsUpdate = true; const b = t.clone(); ballastMat.map = b; ballastMat.needsUpdate = true; gravelTex.value = t; });
    job('grass', 'n', rn, false, (t) => { groundMat.normalMap = t; GU.grassN.value = t; });
    job('mud', 'n', rn, false, (t) => { GU.tMudN.value = t; });
  }

  const fxOpts = (W0) => ({ budget: Q.fx, decals: Q.decals, ground: W0.H, normal: W0.normalAt, water: (x, z) => (Math.abs(z - W0.T.riverY(x)) < 12 ? W0.wl(x) : null), windX: 1.4, windZ: -0.6 });
  let world = null;
  let lastR = performance.now();
  const cam = { tx: 500, ty: 0, tz: 330, dist: 1050, yaw: 0, pitch: 0.82, fov: 42, follow: null, orbit: true, mode: 'free' };
  const cur = { tx: 500, ty: 0, tz: 330, dist: 1050, yaw: 0, pitch: 0.82, fov: 42 };
  let drift = null, followFn = null, selected = null, labelsOn = opts.labels !== false, labelOnly = null, labelName = null, losT = 0;

  // ---------------------------------------------------------------- a new battle: its ground, its towns, its armies
  function disposeWorld() {
    if (!world) return;
    scene.remove(world.group);
    world.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData?.shared) { for (const m of [].concat(o.material)) m.dispose(); } });
    world.fx.dispose(); world.crowd?.dispose();
    for (const el of world.labels.values()) el.remove();
    world = null;
  }
  function inst(geo, mat, n, o = {}) {
    const g = geo.clone(); if (o.tint) g.setAttribute('aTint', tintAttr(n));
    const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.castShadow = !!o.cast && Q.shadow > 0; m.receiveShadow = Q.shadow > 0; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  }
  function build(sim) {
    disposeWorld();
    const T = sim.terrain, L = layout(T), G0 = buildGround(T, Q, L);
    const group = new THREE.Group(); scene.add(group);
    const ground = new THREE.Mesh(G0.geo, groundMat); ground.receiveShadow = Q.shadow > 0; group.add(ground);
    groundMat.userData.shared = true; roadMat.userData.shared = true; ballastMat.userData.shared = true;
    const wmat = waterMaterial(); const river = new THREE.Mesh(buildRiver(T, G0), wmat); river.receiveShadow = Q.shadow > 0; group.add(river);
    const railH = (x, z) => (Math.abs(z - T.riverY(x)) < 16 ? Math.max(G0.H(x, z), G0.wl(x) + 3.4) : G0.H(x, z));
    for (const P of L.roads) group.add(new THREE.Mesh(ribbon(P, 2.8, G0.H, 0.05), roadMat));
    for (const P of L.rails) group.add(new THREE.Mesh(ribbon(P.filter(([x, z]) => Math.abs(z - T.riverY(x)) > 15), 2.2, railH, 0.07), ballastMat));
    const W0 = { sim, T, L, railH, H: G0.H, wl: G0.wl, normalAt: G0.normalAt, group, obst: new Map(), ents: new Map(), wt: 0, simT: sim.t, seen: new WeakSet(), pending: [], bodies: [], works: [], wrecks: [], labels: new Map(), killed: 0, events: [], river: wmat };
    // a man the player's own shot struck: he falls now, where he stands
    W0.killMan = (e, man) => { killOne(W0, e, null, man); e.lastAimedKill = W0.wt; };
    W0.fx = createFX(scene, fxOpts(W0));
    // obstacles men walk around (houses, trees): a coarse grid
    const addObst = (x, z, r) => { const key = Math.floor(x / 16) + ',' + Math.floor(z / 16); if (!W0.obst.has(key)) W0.obst.set(key, []); W0.obst.get(key).push([x, z, r]); };
    W0.addObst = addObst;
    W0.mask = buildMask(W0, L);
    buildRail(W0, L, G0);
    buildTowns(W0, L, G0);
    buildTrees(W0, L, G0);
    buildDepots(W0, T, G0);
    buildArmour(W0, sim);
    W0.sandbag = inst(sandbagGeo(2.6), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 900, { cast: true }); group.add(W0.sandbag); replaceMilitaryKitWhenLoaded(W0.sandbag);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.035, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    ring.visible = false; ring.renderOrder = 2; group.add(ring); W0.ring = ring;
    world = W0;
    // the soldiers: real men once their bodies are made; until then (and on Low) figures that stand for them
    W0.lod = [0, 1].map((s) => { const m = inst(lodSoldier(sim.side[s].k), new THREE.MeshLambertMaterial({ vertexColors: true }), Q.inf * 22 + 200); group.add(m); return m; });
    if (Q.people) {
      const crowd = createCrowd(scene, { cap: Q.cap });
      W0.crowd = crowd;
      const go = async () => {
        if (!HUMAN.loading) loadHuman('assets/people/', opts.build || '');
        busy.style.display = 'block';
        const tick = setInterval(() => { busy.textContent = 'Mustering the armies \u2026 ' + Math.round(crowd.ready.progress * 100) + '%'; }, 200);
        let ok = false; try { ok = await crowd.prepare([sim.side[0].k, sim.side[1].k]); } catch (e) { console.warn('battlefield: soldiers', e); }
        clearInterval(tick); busy.style.display = 'none';
        if (world !== W0) { crowd.dispose(); return; }
        W0.crowdOK = ok;
      };
      go();
    }
    return W0;
  }

  // ---------------------------------------------------------------- the railway: ballast, sleepers, rails, a bridge, wagons
  function buildRail(W0, L, G0) {
    const railH = W0.railH, RX = Q.step >= 5 ? 950 : 1700;
    const sleeper = new THREE.BoxGeometry(2.6, 0.14, 0.24);
    const mats = { wood: new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.9 }), steel: new THREE.MeshStandardMaterial({ color: 0x6b6460, roughness: 0.35, metalness: 0.85 }) };
    const pts = []; for (const P of L.rails) for (let i = 0; i < P.length - 1; i++) { const [x, z] = P[i], [bx, bz] = P[i + 1]; if (Math.abs(x - 500) > RX || Math.abs(z - 320) > RX) continue; const n = Math.round(Math.hypot(bx - x, bz - z) / 0.8); for (let k = 0; k < n; k++) { const t = k / n; pts.push([x + (bx - x) * t, z + (bz - z) * t, Math.atan2(bz - z, bx - x)]); } }
    const sl = inst(sleeper, mats.wood, pts.length, { cast: false }); const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    pts.forEach(([x, z, a], i) => { q.setFromAxisAngle(V(0, 1, 0), Math.PI / 2 - a); m.compose(V(x, railH(x, z) + 0.12, z), q, V(1, 1, 1)); sl.setMatrixAt(i, m); });
    sl.count = pts.length; W0.group.add(sl);
    const B = new Builder();
    for (const P of L.rails) for (let i = 0; i < P.length - 1; i++) {
      const [x, z] = P[i], [bx, bz] = P[i + 1]; if (Math.abs(x - 500) > RX || Math.abs(z - 320) > RX) continue;
      const a = Math.atan2(bz - z, bx - x), len = Math.hypot(bx - x, bz - z), nx = -Math.sin(a), nz = Math.cos(a);
      const h0 = railH(x, z), h1 = railH(bx, bz), mx = (x + bx) / 2, mz = (z + bz) / 2, pitch = Math.atan2(h1 - h0, len);
      for (const s of [-0.72, 0.72]) B.add(new THREE.BoxGeometry(len + 0.04, 0.14, 0.07), M4(mx + nx * s, (h0 + h1) / 2 + 0.26, mz + nz * s, 0, -a, pitch), 0x6b6460);
    }
    // the bridge where the line crosses the river: a steel truss on two stone piers
    const T = W0.T, bx0 = 812, bz0 = T.riverY(812), wl = G0.wl(bx0), top = wl + 3.4;
    const P2 = L.rails[1]; let ai = 0, bd = 1e9; P2.forEach(([x, z], i) => { const d = Math.hypot(x - bx0, z - bz0); if (d < bd) { bd = d; ai = i; } });
    const [ax, az] = P2[Math.max(0, ai - 4)], [cx, cz] = P2[Math.min(P2.length - 1, ai + 4)], ang = Math.atan2(cz - az, cx - ax);
    const Mb = new THREE.Matrix4().compose(V(bx0, 0, bz0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -ang), V(1, 1, 1));
    B.add(new THREE.BoxGeometry(34, 0.5, 4.4), Mb.clone().multiply(M4(0, top - 0.25, 0)), 0x3b3d3a);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 8; i++) { const x = -16 + i * 4; B.add(new THREE.BoxGeometry(0.22, 3.2, 0.22), Mb.clone().multiply(M4(x, top + 1.6, s * 2.1)), 0x4a4d48); if (i < 8) B.add(new THREE.BoxGeometry(0.16, 4.9, 0.16), Mb.clone().multiply(M4(x + 2, top + 1.6, s * 2.1, 0, 0, (i % 2 ? 1 : -1) * 0.89)), 0x4a4d48); }
      B.add(new THREE.BoxGeometry(33, 0.3, 0.3), Mb.clone().multiply(M4(0, top + 3.15, s * 2.1)), 0x4a4d48);
    }
    for (const px of [-9, 9]) B.add(new THREE.BoxGeometry(2.6, top - (wl - 3), 5.4), Mb.clone().multiply(M4(px, (top + wl - 3) / 2 - 0.3, 0)), 0x8d8676);
    const rails = new THREE.Mesh(B.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55 })); rails.castShadow = Q.shadow > 0; rails.receiveShadow = Q.shadow > 0; W0.group.add(rails);
    // wagons in the sidings at the depots and the junction
    const kinds = ['box', 'box', 'tank', 'flat', 'box', 'flat'];
    const WG = kinds.map((k) => wagonParts(k).geo), wmeshes = WG.map((g) => { const im = inst(g, kitMaterial(null, { rough: 0.8, metal: 0.25 }), 12, { cast: true, tint: true }); W0.group.add(im); return im; });
    const P1 = L.rails[0];
    const string = (sx, n, salt) => { let i0 = 0, bd2 = 1e9; P1.forEach(([x], i) => { const d = Math.abs(x - sx); if (d < bd2) { bd2 = d; i0 = i; } }); for (let w = 0; w < n; w++) { const i = Math.min(P1.length - 2, i0 + Math.round(w * 10.6 / 3)); const [x, z] = P1[i], [x2, z2] = P1[i + 1]; const a = Math.atan2(z2 - z, x2 - x); const kk = Math.floor(hr('wag', salt, w) * kinds.length); const im = wmeshes[kk]; m.compose(V(x, G0.H(x, z) + 0.3, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2 - a), V(1, 1, 1)); im.setMatrixAt(im.count++, m); } };
    string(60, 6, 'w'); string(452, 4, 'j');
    let i0 = 0; P2.forEach(([x, z], i) => { if (Math.abs(x - 900) + Math.abs(z - 214) < Math.abs(P2[i0][0] - 900) + Math.abs(P2[i0][1] - 214)) i0 = i; });
    for (let w = 0; w < 5; w++) { const i = Math.max(0, i0 - Math.round(w * 10.6 / 3) - 3); const [x, z] = P2[i], [x2, z2] = P2[i + 1]; const a = Math.atan2(z2 - z, x2 - x); const im = wmeshes[Math.floor(hr('wag', 'e', w) * kinds.length)]; m.compose(V(x, G0.H(x, z) + 0.3, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2 - a), V(1, 1, 1)); im.setMatrixAt(im.count++, m); }
    for (const im of wmeshes) im.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- towns: houses along the roads, a church, farmsteads
  function buildTowns(W0, L, G0) {
    const VAR = 10, geos = []; for (let v = 0; v < VAR; v++) geos.push(houseGeo(v * 7 + 3, { ruined: v >= 8 }));
    const mat = kitMaterial(null, { rough: 0.85, metal: 0.02 });
    const meshes = geos.map((g) => { const im = inst(g.geo, mat, 24, { cast: true, tint: true }); W0.group.add(im); return im; });
    const m = new THREE.Matrix4(), placed = [];
    const MK = W0.mask;
    const clearOf = (x, z, r) => {
      if (Math.abs(z - W0.T.riverY(x)) < 26 + r) return false;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (MK.test(x + dx, z + dz, 1 | 2 | 8)) return false;
      for (const p of placed) if (Math.hypot(p[0] - x, p[1] - z) < p[2] + r + 2.5) return false;
      return true;
    };
    for (const t of L.towns) {
      if (t.church) { const cx = t.x + 34, cz = t.z + 22; if (clearOf(cx, cz, 13)) { const cg = churchGeo(1); const cm = new THREE.Mesh(cg.geo, mat); cm.position.set(cx, G0.H(cx, cz) - 0.2, cz); cm.rotation.y = 0.12; cm.castShadow = Q.shadow > 0; cm.receiveShadow = Q.shadow > 0; W0.group.add(cm); placed.push([cx, cz, 13]); W0.addObst(cx, cz, 11); MK.stamp(cx, cz, 13, 16); } }
      let made = 0;
      for (let a = 0; a < Math.max(140, t.n * 9) && made < t.n; a++) {
        // face the nearest road, set back from it
        const ang = hr('ta', t.x, a) * TAU, rr = Math.sqrt(hr('tr', t.x, a)) * t.r, x = t.x + Math.cos(ang) * rr, z = t.z + Math.sin(ang) * rr;
        const v = Math.floor(hr('tv', t.x, a) * VAR), g = geos[v], r = Math.max(g.w, g.d) / 2 + 0.5;
        if (!clearOf(x, z, r)) continue;
        let face = 0, bd = 1e9; for (const P of L.roads) for (const [px, pz] of P) { const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; face = Math.atan2(px - x, pz - z); } }
        const yaw = bd < 60 ? Math.round(face / (Math.PI / 2)) * (Math.PI / 2) + (hr('tw', a) - 0.5) * 0.1 : hr('ty', a) * TAU;
        const im = meshes[v]; if (im.count >= 24) continue;
        let hmin = 1e9; for (const [dx, dz] of [[-g.w / 2, -g.d / 2], [g.w / 2, -g.d / 2], [-g.w / 2, g.d / 2], [g.w / 2, g.d / 2]]) hmin = Math.min(hmin, G0.H(x + dx, z + dz));
        m.compose(V(x, hmin - 0.25, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(1, 1, 1)); im.setMatrixAt(im.count++, m);
        placed.push([x, z, r]); W0.addObst(x, z, r); MK.stamp(x, z, r + 1, 16); made++;
      }
    }
    for (const im of meshes) im.instanceMatrix.needsUpdate = true;
    W0.towns = placed;
  }

  // ---------------------------------------------------------------- hedgerows along the field bounds, copses, trees by the river and the towns
  function buildTrees(W0, L, G0) {
    const T = W0.T, MK = W0.mask, bad = (x, z) => MK.test(x, z, 1 | 2 | 4 | 8 | 16);
    const bushes = [], trees = [];
    const X0 = -420, X1 = 1420, Z0 = -330, Z1 = 970;
    // the hedgerows: down each field boundary, with gaps for gateways
    const cand = [];
    for (let i = Math.floor(X0 / G0.FX); i <= Math.ceil(X1 / G0.FX); i++) for (let j = Math.floor(Z0 / G0.FZ); j <= Math.ceil(Z1 / G0.FZ); j++) {
      if (hr('hx', i, j) < 0.62) for (let z = j * G0.FZ; z < (j + 1) * G0.FZ; z += 3.2) { const x = G0.bxAt(i, z); if (hr('gate', i, j, Math.floor(z / 14)) > 0.12) cand.push([x, z]); }
      if (hr('hz', i, j) < 0.58) for (let x = i * G0.FX; x < (i + 1) * G0.FX; x += 3.2) { const z = G0.bzAt(j, x); if (hr('gate2', i, j, Math.floor(x / 14)) > 0.12) cand.push([x, z]); }
    }
    const keep = Math.min(1, Q.hedge / Math.max(1, cand.length));
    cand.forEach(([x, z], n) => { if (hr('hk', n) > keep || bad(x, z, 1.5)) return; if (hr('ht', n) < 0.07) trees.push([x, z, hr('hs', n) < 0.7 ? 0 : 1, 0.85 + hr('hz', n) * 0.5]); else bushes.push([x + (hr('jx', n) - 0.5) * 0.8, z + (hr('jz', n) - 0.5) * 0.8, 0.75 + hr('bs', n) * 0.55]); });
    // copses on the hills and beside the river; orchards by the towns
    const copse = (cx, cz, r, n, fir) => { for (let k = 0; k < n; k++) { const a = hr('ca', cx, cz, k) * TAU, d = Math.sqrt(hr('cd', cx, cz, k)) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!bad(x, z, 1)) trees.push([x, z, hr('cf', cx, k) < fir ? 1 : 0, 0.8 + hr('cs', cx, k) * 0.6]); } };
    for (const r of T.ridges) for (let c = 0; c < 4; c++) copse(r.x + (hr('rx', r.name, c) - 0.5) * r.rx * 1.6, r.y + (hr('rz', r.name, c) - 0.5) * r.ry * 1.4, 22 + hr('rr', r.name, c) * 18, 14, 0.55);
    for (let c = 0; c < 26; c++) { const x = X0 + hr('fx', c) * (X1 - X0), z = Z0 + hr('fz', c) * (Z1 - Z0); copse(x, z, 14 + hr('fr', c) * 20, 8 + Math.floor(hr('fn', c) * 14), 0.3); }
    for (let x = -300; x < 1300; x += 9) { if (hr('rv', x) < 0.55) continue; const side = hr('rs', x) < 0.5 ? -1 : 1, z = T.riverY(x) + side * (15 + hr('rd', x) * 8); if (!bad(x, z, 0)) trees.push([x, z, 0, 0.9 + hr('rsz', x) * 0.5]); }
    // the woods beyond the field, toward the horizon
    for (let k = 0; k < 40; k++) { const a = hr('wa', k) * TAU, d = 900 + hr('wd', k) * 1600; copse(500 + Math.cos(a) * d, 320 + Math.sin(a) * d * 0.8, 60 + hr('wr', k) * 80, 30, 0.6); }
    const cap = Q.trees; if (trees.length > cap) trees.length = cap;
    const lowD = qn === 'low' || qn === 'medium' ? 0 : 1, tp = [treeParts('broad', lowD), treeParts('fir', lowD)];
    const crownMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let kind = 0; kind < 2; kind++) {
      const list = trees.filter((t) => t[2] === kind); if (!list.length) continue;
      const tr = inst(tp[kind].trunk, barkMat, list.length, { cast: true }), cr = inst(tp[kind].crown, crownMat, list.length, { cast: qn === 'high' || qn === 'ultra' });
      list.forEach(([x, z, , s], i) => { q.setFromAxisAngle(V(0, 1, 0), hr('tyaw', x, z) * TAU); m.compose(V(x, G0.H(x, z) - 0.2, z), q, V(s, s * (0.9 + hr('th', x) * 0.25), s)); tr.setMatrixAt(i, m); cr.setMatrixAt(i, m); W0.addObst(x, z, 0.9 * s); });
      tr.count = cr.count = list.length; tr.instanceMatrix.needsUpdate = cr.instanceMatrix.needsUpdate = true; W0.group.add(tr, cr);
    }
    const bg = new THREE.IcosahedronGeometry(1, 1); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.35 * hr('bv', Math.round(x * 9), Math.round(y * 9), Math.round(z * 9)); p.setXYZ(i, x * k * 1.5, (y * 0.9 + 0.75) * k, z * k * 1.5); } bg.computeVertexNormals(); }
    const cols = new Float32Array(bg.attributes.position.count * 3); for (let i = 0; i < cols.length / 3; i++) { const c = new THREE.Color(0x3b5226).multiplyScalar(0.75 + 0.4 * hr('bc', i)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } bg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const bm = inst(bg, crownMat, bushes.length, { cast: qn === 'ultra' });
    bushes.forEach(([x, z, s], i) => { q.setFromAxisAngle(V(0, 1, 0), hr('by', i) * TAU); m.compose(V(x, G0.H(x, z) - 0.15, z), q, V(s, s * (0.85 + hr('bh', i) * 0.4), s)); bm.setMatrixAt(i, m); });
    bm.count = bushes.length; bm.instanceMatrix.needsUpdate = true; W0.group.add(bm);
  }
  // where nothing else may stand: roads (1), rails (2), the river (4), the depots (8), houses (16); two-metre cells
  function buildMask(W0, L) {
    const X0 = -700, Z0 = -600, S = 2, NX = 1300, NZ = 1000, M = new Uint8Array(NX * NZ);
    const stamp = (x, z, r, bit) => { const i0 = Math.max(0, Math.floor((x - r - X0) / S)), i1 = Math.min(NX - 1, Math.ceil((x + r - X0) / S)), j0 = Math.max(0, Math.floor((z - r - Z0) / S)), j1 = Math.min(NZ - 1, Math.ceil((z + r - Z0) / S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(X0 + i * S - x, Z0 + j * S - z) <= r) M[j * NX + i] |= bit; };
    const test = (x, z, bits) => { const i = Math.round((x - X0) / S), j = Math.round((z - Z0) / S); if (i < 0 || j < 0 || i >= NX || j >= NZ) return false; return (M[j * NX + i] & bits) !== 0; };
    for (const P of L.roads) for (let k = 0; k < P.length; k += 1) stamp(P[k][0], P[k][1], 5, 1);
    for (const P of L.rails) for (let k = 0; k < P.length; k += 1) stamp(P[k][0], P[k][1], 5, 2);
    for (let i = 0; i < NX; i++) { const x = X0 + i * S, c = W0.T.riverY(x); for (let z = c - 15; z <= c + 15; z += S) { const j = Math.round((z - Z0) / S); if (j >= 0 && j < NZ) M[j * NX + i] |= 4; } }
    for (const d of W0.T.depots) stamp(d.x, d.y, 46, 8);
    return { stamp, test };
  }

  // ---------------------------------------------------------------- the depots: sheds by the line, tents, stacked stores, lorries
  function buildDepots(W0, T, G0) {
    const mat = kitMaterial(null, { rough: 0.85, metal: 0.05 });
    for (const d of T.depots) {
      const k = W0.sim.side[d.side].k, dz = d.y, add = (geo, x, z, yaw, o = {}) => { const me = new THREE.Mesh(geo, mat); me.position.set(x, G0.H(x, z) - (o.sink ?? 0.1), z); me.rotation.y = yaw; me.castShadow = Q.shadow > 0; me.receiveShadow = Q.shadow > 0; W0.group.add(me); if (o.r) W0.addObst(x, z, o.r); return me; };
      const s1 = shedGeo(1), tent = tentGeo(k), crates = crateGeo(d.side), truck = truckParts(k);
      add(s1.geo, d.x - 14, dz - 14, 0.05, { r: 12, sink: 0.3 }); add(shedGeo(2).geo, d.x + 16, dz - 12, 0.05, { r: 12, sink: 0.3 });
      for (let i = 0; i < 6; i++) add(tent.geo, d.x - 24 + (i % 3) * 9, dz + 16 + Math.floor(i / 3) * 10, Math.PI / 2, { r: 2.4 });
      for (let i = 0; i < 3; i++) add(crates.geo, d.x + 8 + i * 9, dz + 14, 0.2 * i, { r: 4 });
      for (let i = 0; i < 4; i++) replaceMilitaryKitWhenLoaded(add(truck.geo, d.x + 24 + (i % 2) * 4, dz + 2 + Math.floor(i / 2) * 7.5, d.side ? -Math.PI / 2 : Math.PI / 2, { r: 3 }));
      // the army's colours over the depot
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 9, 6), new THREE.MeshStandardMaterial({ color: 0xd0ccc0, roughness: 0.5 })); pole.position.set(d.x, G0.H(d.x, dz) + 4.4, dz + 2); W0.group.add(pole);
      const P = paintOf(k), fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 8, 1), new THREE.MeshStandardMaterial({ color: SIDE_COL[d.side], roughness: 0.8, side: THREE.DoubleSide })); fl.position.set(d.x + 1.35, G0.H(d.x, dz) + 8.0, dz + 2); fl.userData.flag = true; W0.group.add(fl); W0.flags = (W0.flags || []).concat(fl);
      void P;
    }
  }

  // ---------------------------------------------------------------- the machines: one set of drawn copies per army
  function buildArmour(W0, sim) {
    W0.kit = [0, 1].map((s) => {
      const k = sim.side[s].k, tp = tankParts(k), gp = gunParts(k), pp = planeParts(k), tk = truckParts(k);
      const mat = kitMaterial(null, { rough: 0.62, metal: 0.45 });
      const o = { cast: true, tint: true };
      const K = { tp, gp, pp, mat,
        hull: inst(tp.hull, mat, 40, o), turret: inst(tp.turret, mat, 40, o),
        carriage: inst(gp.carriage, mat, 30, o), barrel: inst(gp.barrel, mat, 30, o),
        body: inst(pp.body, mat, 20, o), prop: inst(pp.prop, mat, 20, { tint: true }),
        truck: replaceMilitaryKitWhenLoaded(inst(tk.geo, mat, 24, o)), bomb: inst(new THREE.CylinderGeometry(0.17, 0.17, 1.4, 8).rotateX(Math.PI / 2), mat, 24, { tint: true }) };
      for (const m of [K.hull, K.turret, K.carriage, K.barrel, K.body, K.prop, K.truck, K.bomb]) W0.group.add(m);
      return K;
    });
  }

  // ---------------------------------------------------------------- the units
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = V(), _s = V(1, 1, 1), _e = new THREE.Euler();
  const UP = V(0, 1, 0);
  function pushOut(W0, s) {
    const cx = Math.floor(s.x / 16), cz = Math.floor(s.z / 16);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L2 = W0.obst.get((cx + a) + ',' + (cz + b)); if (!L2) continue;
      for (const [ox, oz, r] of L2) { const dx = s.x - ox, dz = s.z - oz, d = Math.hypot(dx, dz), R = r + 0.45; if (d < R && d > 1e-3) { s.x = ox + dx / d * R; s.z = oz + dz / d * R; } }
    }
  }
  const nearFord = (T, x, z) => T.fords.some((f) => Math.abs(x - f.x) < f.r + 22 && Math.abs(z - T.riverY(x)) < 46);
  function mkEnt(W0, u) {
    const e = { id: u.id, u, side: u.side, kind: u.t, face: u.heading, men: [], dead: 0, killQ: 0, killAt: 0, lastBlast: null, incoming: 0, lastFireT: u.lastFire, n0: 0, works: false };
    const add = (j, kit) => ({ j, kit, x: u.x, z: u.y, y: 0, yaw: Math.PI / 2 - u.heading, spd: 0, act: 'stand', t: hr('t0', u.id, j) * 8, dead: false, dieT: 0, die: null, stance: 0, next: 1 + hr('nf', u.id, j) * 4, fireT: 0, shots: 0, c: null, gone: false, seed: hashStr(u.id + ':' + j) % 100000 });
    if (u.t === 'inf') {
      e.n0 = Q.inf; for (let j = 0; j < e.n0; j++) e.men.push(add(j, j === e.n0 - 1 && e.n0 >= 8 ? 'officer' : 'rifle'));
      for (const s of e.men) { const sl = slotInf(e, s, 'line'); const f = u.heading; s.x = u.x + Math.cos(f) * sl.f - Math.sin(f) * sl.l; s.z = u.y + Math.sin(f) * sl.f + Math.cos(f) * sl.l; }
    } else if (u.t === 'arm') {
      e.n0 = Q.tanks; e.tanks = []; for (let j = 0; j < e.n0; j++) e.tanks.push({ j, x: u.x, z: u.y, hd: u.heading, ty: 0, recoil: 0, alive: true, wreck: 0, cmd: add(100 + j, 'tanker'), dustAcc: 0 });
    } else if (u.t === 'art') {
      e.n0 = Q.guns; e.guns = []; for (let j = 0; j < e.n0; j++) { const g = { j, x: u.x, z: u.y, hd: u.heading, elev: 0.15, recoil: 0, alive: true, crew: [], truck: { x: u.x, z: u.y, hd: u.heading }, flinch: 0 }; for (let c = 0; c < Q.crew; c++) g.crew.push(add(200 + j * 10 + c, 'crew')); e.guns.push(g); }
    } else if (u.t === 'air') {
      e.n0 = Q.planes; e.planes = []; for (let j = 0; j < e.n0; j++) e.planes.push({ j, x: u.x, y: 160, z: u.y, hd: u.heading, bank: 0, pitch: 0, alive: true, fall: null, prop: hr('pp', j) * 6, gone: false });
    }
    W0.ents.set(u.id, e);
    return e;
  }
  // where a man stands: line (two ranks, a pace and a half apart), column (four abreast at a ford), or scattered in a rout
  function slotInf(e, s, mode) {
    const n = e.n0, j = s.j;
    if (s.kit === 'officer') return mode === 'rout' ? { l: (hr('ol', s.seed) - 0.5) * 30, f: -14 } : { l: 0, f: mode === 'column' ? 4 : -6.5 };
    const jl = (hr('jl', s.seed) - 0.5) * 0.9, jf = (hr('jf', s.seed) - 0.5) * 1.0;
    if (mode === 'column') { const a = 4, file = j % a, rank = Math.floor(j / a); return { l: (file - (a - 1) / 2) * 1.3 + jl * 0.3, f: -rank * 2.0 + Math.ceil(n / a) + jf * 0.3 }; }
    if (mode === 'rout') return { l: (hr('rl', s.seed) - 0.5) * 46, f: (hr('rf', s.seed) - 0.5) * 34 };
    const per = Math.ceil((n - 1) / 2), file = Math.floor(j / 2), rank = j % 2;
    return { l: (file - (per - 1) / 2) * 2.7 + jl + rank * 1.2, f: -rank * 3.3 + jf };
  }
  function pickAct(e, s, u, fighting, sp, W0) {
    if (u.state === 'routing') return sp > 0.5 ? 'rout' : 'cower';
    if (s.kit === 'officer') return sp > 0.35 ? 'walk' : fighting ? (hr('ob', s.seed, Math.floor(W0.wt / 6)) < 0.5 ? 'bino' : 'point') : 'stand';
    if (fighting && sp < 0.9) {
      const st = s.stance;
      if (s.fireT > 0) return st === 2 ? 'pronefire' : st === 1 ? 'kneelfire' : 'fire';
      return st === 2 ? 'proneaim' : st === 1 ? 'kneelaim' : 'aim';
    }
    if (sp > 3.4) return fighting || u.state === 'flanking' ? 'charge' : 'run';
    if (sp > 0.3) return 'walk';
    if (u.entrenched > 0.04 && u.entrenched < 0.3 && !fighting) return 'dig';
    if (u.entrenched >= 0.3) return s.stance === 2 ? 'prone' : 'kneel';
    return 'stand';
  }
  const muzzleOf = (s, out) => {
    const f = Math.PI / 2 - s.yaw, fx = Math.cos(f), fz = Math.sin(f);
    const hgt = s.stance === 2 ? 0.28 : s.stance === 1 ? 1.0 : 1.45, fw = s.stance === 2 ? 1.25 : 0.95;
    return out.set(s.x + fx * fw + fz * 0.14, s.y + hgt, s.z + fz * fw - fx * 0.14);
  };
  // a man falls: the man nearest the burst that killed him, else the most exposed
  function killOne(W0, e, near, who) {
    const live = e.men.filter((s) => !s.dead && !s.gone); if (!live.length) return;
    let v = who && !who.dead && !who.gone ? who : null, bd = v ? -1 : 1e9;
    const u = e.u, tgt = u.target, tx = tgt ? tgt.x : u.x + Math.cos(e.face) * 100, tz = tgt ? tgt.y : u.y + Math.sin(e.face) * 100;
    if (!v) for (const s of live) { const d = near ? Math.hypot(s.x - near.x, s.z - near.z) : Math.hypot(s.x - tx, s.z - tz) + hr('kv', s.seed, e.dead) * 18 + (s.kit === 'officer' ? 30 : 0); if (d < bd) { bd = d; v = s; } }
    v.dead = true; v.die = ['die1', 'die2', 'die3'][Math.floor(hr('dc', v.seed) * 3)]; v.dieT = 0; e.dead++; W0.killed++;
    W0.bodies.push(v); if (W0.bodies.length > Q.bodies) { const old = W0.bodies.shift(); old.gone = true; if (old.c) old.c.on = false; }
    if (near && near.power > 0.8) { const f = Math.atan2(v.z - near.z, v.x - near.x); v.yaw = Math.PI / 2 - f + Math.PI; }
  }
  function updInf(W0, e, dtw) {
    const u = e.u, T = W0.T;
    const frac = Math.max(0, u.men / u.maxMen), live = e.men.filter((s) => !s.dead && !s.gone);
    const want = u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * frac - 0.2));
    const deficit = live.length - want;
    if (deficit > 0) {
      if (e.incoming > 0 && W0.wt - e.killAt < 4) { /* the shell is still in the air */ }
      // the losses fall to the enemy riflemen's aimed shots, man by man; if no rifle is on this division (shellfire, air),
      // or the losses run far ahead of the shots, the most exposed man falls as before
      else if (W0.wt >= e.killAt && (deficit > 3 || W0.wt - (e.lastAimedKill ?? -99) > 2.5)) { killOne(W0, e, null); e.killAt = W0.wt + 0.35 + hr('ka', e.id, e.dead) * 0.5; }
    }
    const sp = Math.hypot(u.vx, u.vy) / W;
    const fighting = (u.state === 'engaged' || u.state === 'flanking' || u.state === 'shelling') && alive(u.target) && Math.hypot(u.target.x - u.x, u.target.y - u.y) < u.range * 1.3;
    let goal = e.face;
    if (fighting) goal = Math.atan2(u.target.y - u.y, u.target.x - u.x); else if (sp > 0.25) goal = Math.atan2(u.vy, u.vx);
    if (u.state === 'routing' && sp > 0.25) goal = Math.atan2(u.vy, u.vx);
    e.face = turnTo(e.face, goal, dtw * 0.8);
    const mode = u.state === 'routing' || u.state === 'destroyed' ? 'rout' : nearFord(T, u.x, u.y) ? 'column' : 'line';
    const fx = Math.cos(e.face), fz = Math.sin(e.face);
    if (u.entrenched > 0.3 && !e.works && sp < 0.2) { e.works = true; buildWorks(W0, e); }
    for (const s of e.men) {
      if (s.gone) continue;
      if (s.dead) { s.dieT += dtw * 13; s.act = s.die; s.t = Math.min(13, s.dieT); continue; }
      const sl = slotInf(e, s, mode);
      const tx = u.x + fx * sl.f - fz * sl.l, tz = u.y + fz * sl.f + fx * sl.l;
      const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
      const vmax = sp * 1.15 + (d > 7 ? 2.6 : d > 2 ? 1.0 : 0.4) + (mode === 'rout' ? 1.5 : 0);
      const step = Math.min(d, vmax * dtw);
      const ox = s.x, oz = s.z;
      if (d > 0.05) { s.x += dx / d * step; s.z += dz / d * step; }
      pushOut(W0, s);
      const moved = Math.hypot(s.x - ox, s.z - oz), spd = dtw > 0 ? moved / dtw : 0;
      s.spd += (spd - s.spd) * Math.min(1, dtw * 5);
      // which way he looks: the way he goes, or at the enemy
      let yawGoal = Math.PI / 2 - e.face;
      if (s.spd > 0.4 && moved > 1e-4) yawGoal = Math.PI / 2 - Math.atan2(s.z - oz, s.x - ox);
      if (fighting && s.spd < 0.9) { const tg = u.target; yawGoal = Math.PI / 2 - Math.atan2(tg.y - s.z + (hr('ay', s.seed) - 0.5) * 16, tg.x - s.x); }
      s.yaw = turnTo(s.yaw, yawGoal, dtw * 4);
      s.y = W0.H(s.x, s.z); const w = Math.abs(s.z - T.riverY(s.x)) < 11 ? W0.wl(s.x) : null; if (w != null && w - s.y > 1.0) s.y = w - 1.0;
      // how he stands to fire: by the ground and his own place in the line
      s.stance = u.entrenched > 0.3 ? (hr('st', s.seed) < 0.6 ? 2 : 1) : (hr('st', s.seed) < 0.42 ? 0 : hr('st', s.seed) < 0.84 ? 1 : 2);
      const act = pickAct(e, s, u, fighting, s.spd, W0);
      if (fighting && s.kit === 'rifle' && s.spd < 0.9) {
        s.next -= dtw; s.fireT = Math.max(0, s.fireT - dtw);
        if (s.next <= 0) { s.next = 2.6 + hr('nx', s.seed, s.shots) * 4.2; s.fireT = 0.3; s.shots++; shoot(W0, e, s); }
      } else s.fireT = 0;
      if (act !== s.act) { s.act = act; s.t = act.endsWith('fire') ? 0 : s.t; if (act === 'kneel' || act === 'prone') s.t = 0; }
      const clip = W0.crowd?.clip?.({ side: e.side, fem: false, kit: s.kit, act: s.act, die: null });
      if (clip) {
        if (clip.stride) s.t += moved / clip.stride * clip.frames;
        else if (clip.loop) s.t += dtw * (s.act === 'cower' ? 9 : s.act === 'dig' ? 7 : s.act.startsWith('off') || s.act === 'bino' || s.act === 'point' ? 3 : 3.2);
        else s.t = Math.min(clip.frames - 1, s.t + dtw * (s.act.endsWith('fire') ? 18 : 8));
      }
    }
    // the last of a broken division: gone from the field once well away
    if (u.state === 'destroyed') for (const s of e.men) if (!s.dead && !s.gone) { s.fadeT = (s.fadeT || 0) + dtw; if (s.fadeT > 30) { s.gone = true; if (s.c) s.c.on = false; } }
  }
  // a rifleman fires: the flash and smoke at his muzzle, now and then a tracer, the crack
  const _mz = V(), _tg = V();
  function shoot(W0, e, s) {
    muzzleOf(s, _mz);
    const f = Math.PI / 2 - s.yaw, dir = V(Math.cos(f), 0.02, Math.sin(f));
    W0.fx.muzzle(_mz, dir, 0.28);
    const tg = e.u.target; if (!tg) return;
    const te = W0.ents.get(tg.id);
    if (te && te.kind === 'inf') {
      if (!s.aim || s.aim.dead || s.aim.gone || s.aimE !== te) { const L = te.men.filter((m) => !m.dead && !m.gone); s.aim = L.length ? L[Math.floor(hr('am', s.seed, s.shots) * L.length)] : null; s.aimE = te; }
      const tu = te.u, owe = te.men.filter((m) => !m.dead && !m.gone).length - (tu.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(te.n0 * Math.max(0, tu.men / tu.maxMen) - 0.2)));
      if (s.aim) {
        _tg.set(s.aim.x, s.aim.y + (s.aim.stance === 2 ? 0.3 : 1.2), s.aim.z);
        if (owe > 0) {
          // one shot, one man: the tracer goes home and he drops where he stood
          W0.fx.tracer(_mz, _tg, Math.max(0.1, _mz.distanceTo(_tg) / 750), { len: 9, w: 0.05, c: [1, 0.82, 0.5], a: 0.9 });
          const v = s.aim; killOne(W0, te, null, v); te.lastAimedKill = W0.wt; s.kills = (s.kills || 0) + 1; s.aim = null;
          sound('rifle', _mz); return;
        }
        // a miss: the round goes by him, close enough to make him duck
        if (s.shots % 3 === 1) { _tg.x += (hr('mx', s.seed, s.shots) - 0.5) * 5; _tg.z += (hr('mz', s.seed, s.shots) - 0.5) * 5; W0.fx.tracer(_mz, _tg, Math.max(0.1, _mz.distanceTo(_tg) / 750), { len: 9, w: 0.05, c: [1, 0.82, 0.5], a: 0.7 }); }
        sound('rifle', _mz); return;
      }
    }
    if (s.shots % 5 === 2) { _tg.set(tg.x + (hr('tx', s.seed, s.shots) - 0.5) * 24, 0, tg.y + (hr('tz', s.seed, s.shots) - 0.5) * 18); _tg.y = W0.H(_tg.x, _tg.z) + 1.0; W0.fx.tracer(_mz, _tg, Math.max(0.12, _mz.distanceTo(_tg) / 700), { len: 9, w: 0.05, c: [1, 0.82, 0.5], a: 0.85 }); }
    sound('rifle', _mz);
  }
  // sandbags thrown up along the front of a division that digs in
  function buildWorks(W0, e) {
    const sb = W0.sandbag, u = e.u; if (!sb) return;
    const per = Math.ceil((e.n0 - 1) / 2);
    for (let i = 0; i < per && sb.count < 900; i++) {
      const l = (i - (per - 1) / 2) * 2.7, f = 1.2, x = u.x + Math.cos(e.face) * f - Math.sin(e.face) * l, z = u.y + Math.sin(e.face) * f + Math.cos(e.face) * l;
      _q.setFromAxisAngle(UP, Math.PI / 2 - e.face); _m.compose(_p.set(x, W0.H(x, z) - 0.05, z), _q, _s.set(1, 1, 1)); sb.setMatrixAt(sb.count++, _m);
    }
    sb.instanceMatrix.needsUpdate = true;
  }

  // the tanks of an armoured brigade: a wedge on the march, a file at the ford
  const TANK_SLOT = [[0, 7], [-14, -6], [14, -6]], TANK_COL = [[0, 0], [0, -15], [0, -30]];
  function hullMatrix(W0, x, z, hd, out, sink = 0) {
    const fx = Math.cos(hd), fz = Math.sin(hd), lx = fz, lz = -fx;
    const hf = W0.H(x + fx * 2.6, z + fz * 2.6), hb = W0.H(x - fx * 2.6, z - fz * 2.6), hl = W0.H(x + lx * 1.4, z + lz * 1.4), hrr = W0.H(x - lx * 1.4, z - lz * 1.4);
    const F = V(fx, (hf - hb) / 5.2, fz).normalize(), Lv = V(lx, (hl - hrr) / 2.8, lz).normalize(), U = V().crossVectors(F, Lv).normalize(); Lv.crossVectors(U, F).normalize();
    out.makeBasis(Lv, U, F); out.setPosition(x, (hf + hb + hl + hrr) / 4 - sink, z);
    return out;
  }
  function updArm(W0, e, dtw) {
    const u = e.u, K = W0.kit[e.side], T = W0.T;
    const frac = Math.max(0, u.men / u.maxMen), liveT = e.tanks.filter((t) => t.alive);
    const want = u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * frac - 0.15));
    if (liveT.length > want && (e.incoming <= 0 || W0.wt - e.killAt > 5) && W0.wt >= e.killAt) { knockOut(W0, e, null); e.killAt = W0.wt + 1.5; }
    const sp = Math.hypot(u.vx, u.vy) / W, fighting = alive(u.target) && (u.state === 'engaged' || u.state === 'flanking');
    let goal = e.face; if (sp > 0.25) goal = Math.atan2(u.vy, u.vx); else if (fighting) goal = Math.atan2(u.target.y - u.y, u.target.x - u.x);
    e.face = turnTo(e.face, goal, dtw * 0.5);
    const col = nearFord(T, u.x, u.y), fx = Math.cos(e.face), fz = Math.sin(e.face);
    for (const t of e.tanks) {
      if (!t.alive) continue;
      const [l, f] = (col ? TANK_COL : TANK_SLOT)[t.j % 3];
      const tx = u.x + fx * f - fz * l, tz = u.y + fz * f + fx * l, dx = tx - t.x, dz = tz - t.z, d = Math.hypot(dx, dz);
      const want2 = Math.atan2(dz, dx);
      if (d > 1.2) t.hd = turnTo(t.hd, want2, dtw * 0.55);
      const align = Math.max(0, Math.cos(wrapA(want2 - t.hd)));
      const vmax = (sp * 1.2 + (d > 10 ? 2.5 : 0.8)) * (d > 1.2 ? align : 0);
      const step = Math.min(d, vmax * dtw), ox = t.x, oz = t.z;
      t.x += Math.cos(t.hd) * step; t.z += Math.sin(t.hd) * step;
      const s2 = { x: t.x, z: t.z }; pushOut(W0, s2); t.x = s2.x; t.z = s2.z;
      const v = dtw > 0 ? Math.hypot(t.x - ox, t.z - oz) / dtw : 0;
      t.dustAcc += dtw * v * 0.5; while (t.dustAcc > 1) { t.dustAcc--; W0.fx.dust(t.x - Math.cos(t.hd) * 3, t.z - Math.sin(t.hd) * 3, 1.1); }
      const tg = alive(u.target) ? Math.atan2(u.target.y - t.z, u.target.x - t.x) : t.hd;
      t.ty = turnTo(t.ty, wrapA(tg - t.hd), dtw * 0.7);
      t.recoil = Math.max(0, t.recoil - dtw * 2.2);
      t.cmd.t = (t.cmd.t + dtw * 3) % 16;
    }
  }
  function knockOut(W0, e, near) {
    const live = e.tanks.filter((t) => t.alive); if (!live.length) return;
    let v = live[live.length - 1];
    if (near) { let bd = 1e9; for (const t of live) { const d = Math.hypot(t.x - near.x, t.z - near.z); if (d < bd) { bd = d; v = t; } } }
    v.alive = false; v.wreck = W0.wt; v.ty += 0.5 + hr('wty', e.id, v.j) * 1.5;
    W0.fx.burst(v.x, v.z, 0.9, { crater: false }); W0.fx.burn(v.x, W0.H(v.x, v.z) + 2.2, v.z, 120, 1.3);
    if (v.cmd?.c) v.cmd.c.on = false;
    sound('blast', V(v.x, W0.H(v.x, v.z), v.z));
    W0.events.push({ k: 'knockout', id: e.id, x: v.x, z: v.z, t: W0.wt });
  }
  function drawArm(W0, e) {
    const K = W0.kit[e.side];
    for (const t of e.tanks) {
      const i = K.hull.count; if (i >= 40) break;
      hullMatrix(W0, t.x, t.z, t.hd, _m, t.alive ? 0 : 0.15);
      // the model faces +z; the hull's basis already points +z down the heading
      K.hull.setMatrixAt(i, _m);
      const tm = _m.clone().multiply(new THREE.Matrix4().makeTranslation(K.tp.ring.x, K.tp.ring.y, K.tp.ring.z)).multiply(new THREE.Matrix4().makeRotationY(-t.ty));
      if (!t.alive) tm.multiply(new THREE.Matrix4().makeRotationX(-0.12)).multiply(new THREE.Matrix4().makeTranslation(0.3, 0.05, -0.2));
      K.turret.setMatrixAt(i, tm);
      const burnt = t.alive ? 1 : 0.22;
      K.hull.geometry.attributes.aTint.setXYZ(i, burnt, burnt * 0.97, burnt * 0.94); K.turret.geometry.attributes.aTint.setXYZ(i, burnt, burnt * 0.97, burnt * 0.94);
      K.hull.count++; K.turret.count++;
      t.mat = tm;
      // the commander, up in his hatch
      const c = t.cmd; if (t.alive) { const p = V(K.tp.cupola.x, K.tp.cupola.y - 1.0, K.tp.cupola.z).applyMatrix4(tm); c.x = p.x; c.z = p.z; c.y = p.y; c.yaw = Math.PI / 2 - (t.hd + t.ty); c.act = 'hatch'; c.inHatch = true; } else c.gone = true;
    }
  }
  // the guns of a battery and their crews
  function updArt(W0, e, dtw) {
    const u = e.u, frac = Math.max(0, u.men / u.maxMen);
    const liveG = e.guns.filter((g) => g.alive), want = u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * frac - 0.1));
    if (liveG.length > want && W0.wt >= e.killAt && (e.incoming <= 0 || W0.wt - e.killAt > 5)) { const g = liveG[liveG.length - 1]; g.alive = false; W0.fx.burst(g.x, g.z, 0.7, { crater: true }); W0.fx.burn(g.x, W0.H(g.x, g.z) + 1, g.z, 60, 0.7); for (const c of g.crew) { if (!c.dead && hr('gc', c.seed) < 0.7) { c.dead = true; c.die = ['die1', 'die2', 'die3'][Math.floor(hr('dc', c.seed) * 3)]; c.dieT = 0; W0.bodies.push(c); } } e.killAt = W0.wt + 1.5; }
    // crew lost with the men
    const crewLive = e.guns.reduce((a, g) => a + g.crew.filter((c) => !c.dead).length, 0), crewWant = Math.ceil(e.guns.length * Q.crew * frac);
    if (crewLive > crewWant && W0.wt >= e.killAt) { const g = e.guns.find((g2) => g2.crew.some((c) => !c.dead)); const c = g?.crew.filter((x) => !x.dead).pop(); if (c) { c.dead = true; c.die = ['die1', 'die2', 'die3'][Math.floor(hr('dc', c.seed) * 3)]; c.dieT = 0; W0.bodies.push(c); } e.killAt = W0.wt + 0.8; }
    const sp = Math.hypot(u.vx, u.vy) / W, moving = sp > 0.3;
    const aim = alive(u.target) ? Math.atan2(u.target.y - u.y, u.target.x - u.x) : (e.side ? Math.PI : 0);
    e.face = turnTo(e.face, moving ? Math.atan2(u.vy, u.vx) : aim, dtw * 0.3);
    const fx = Math.cos(e.face), fz = Math.sin(e.face);
    for (const g of e.guns) {
      const l = (g.j - (e.n0 - 1) / 2) * 20, tx = u.x - fz * l, tz = u.y + fx * l;
      const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
      const step = Math.min(d, (sp * 1.2 + (d > 6 ? 1.6 : 0.3)) * dtw); if (d > 0.05) { g.x += dx / d * step; g.z += dz / d * step; }
      // limbered behind its lorry on the move, trails spread and laid on the enemy when it halts
      g.hd = turnTo(g.hd, moving ? Math.atan2(u.vy, u.vx) + Math.PI : aim, dtw * 0.35);
      const dist = alive(u.target) ? Math.hypot(u.target.x - g.x, u.target.y - g.z) : 200;
      g.elev += ((moving ? 0 : 0.08 + 0.5 * clamp(dist / 320, 0, 1)) - g.elev) * Math.min(1, dtw * 0.8);
      g.recoil = Math.max(0, g.recoil - dtw * 1.6); g.flinch = Math.max(0, g.flinch - dtw);
      // its lorry: towing it on the move, parked well behind when the gun is in action
      const tr = g.truck;
      const tx2 = moving ? g.x - Math.cos(g.hd) * 8.5 : g.x - Math.cos(g.hd) * 22, tz2 = moving ? g.z - Math.sin(g.hd) * 8.5 : g.z - Math.sin(g.hd) * 22;
      const ddx = tx2 - tr.x, ddz = tz2 - tr.z, dd = Math.hypot(ddx, ddz); if (dd > 0.3) { const st = Math.min(dd, (sp * 1.3 + 2) * dtw); tr.x += ddx / dd * st; tr.z += ddz / dd * st; tr.hd = turnTo(tr.hd, Math.atan2(ddz, ddx), dtw * 0.8); }
      // the crew at their places: the layer at the sight, the loader at the breech, two with rounds behind
      const CREW = [[0.8, -0.3, 'lay'], [-0.55, -1.6, 'load'], [1.4, -2.7, 'ready'], [-1.8, -3.0, 'ready']];
      const gfx = Math.cos(g.hd), gfz = Math.sin(g.hd);
      g.crew.forEach((c, ci) => {
        if (c.dead) { c.dieT += dtw * 13; c.act = c.die; c.t = Math.min(13, c.dieT); return; }
        const [cl, cf, job] = moving ? [ci % 2 ? 2.2 : -2.2, -2 - ci * 1.4, 'walk'] : CREW[ci % 4];
        const cx = g.x + gfx * cf - gfz * cl, cz = g.z + gfz * cf + gfx * cl, ex = cx - c.x, ez = cz - c.z, ed = Math.hypot(ex, ez);
        const st = Math.min(ed, (sp * 1.3 + (ed > 3 ? 2.2 : 0.6)) * dtw), ox = c.x, oz = c.z; if (ed > 0.03) { c.x += ex / ed * st; c.z += ez / ed * st; }
        const mv = Math.hypot(c.x - ox, c.z - oz); c.spd += ((dtw > 0 ? mv / dtw : 0) - c.spd) * Math.min(1, dtw * 5);
        c.y = W0.H(c.x, c.z);
        c.yaw = turnTo(c.yaw, c.spd > 0.4 ? Math.PI / 2 - Math.atan2(c.z - oz, c.x - ox) : Math.PI / 2 - g.hd, dtw * 3);
        const act = c.spd > 0.4 ? 'walk' : g.flinch > 0 ? 'flinch' : u.state === 'routing' ? 'cower' : job;
        if (act !== c.act) { c.act = act; if (act === 'flinch' || act === 'load') c.t = 0; }
        const clip = W0.crowd?.clip?.({ side: e.side, fem: false, kit: 'crew', act: c.act, die: null });
        if (clip) { if (clip.stride) c.t += mv / clip.stride * clip.frames; else if (clip.loop) c.t += dtw * (c.act === 'load' ? 6 : 3); else c.t = Math.min(clip.frames - 1, c.t + dtw * 12); }
      });
    }
  }
  function fireGun(W0, e, shot) {
    const live = e.guns.filter((g) => g.alive); if (!live.length) return null;
    e.gi = ((e.gi || 0) + 1) % live.length; const g = live[e.gi];
    g.recoil = 1; g.flinch = 0.7;
    const K = W0.kit[e.side];
    const mzl = gunMuzzle(W0, K, g, V());
    const dir = V(Math.cos(g.hd), Math.sin(g.elev), Math.sin(g.hd)).normalize();
    W0.fx.blastGun(mzl, dir, 1.0); sound('gun', mzl);
    return mzl;
  }
  function gunMatrices(W0, K, g) {
    const cm = hullMatrix(W0, g.x, g.z, g.hd, new THREE.Matrix4(), 0.05);
    const bm = cm.clone().multiply(new THREE.Matrix4().makeTranslation(K.gp.trunnion.x, K.gp.trunnion.y, K.gp.trunnion.z)).multiply(new THREE.Matrix4().makeRotationX(-g.elev)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -g.recoil * 0.55));
    return [cm, bm];
  }
  function gunMuzzle(W0, K, g, out) { const [, bm] = gunMatrices(W0, K, g); return out.copy(K.gp.muzzle).applyMatrix4(bm); }
  function drawArt(W0, e) {
    const K = W0.kit[e.side];
    for (const g of e.guns) {
      const i = K.carriage.count; if (i >= 30) break;
      const [cm, bm] = gunMatrices(W0, K, g);
      if (!g.alive) bm.multiply(new THREE.Matrix4().makeRotationX(0.3));
      K.carriage.setMatrixAt(i, cm); K.barrel.setMatrixAt(i, bm);
      const b = g.alive ? 1 : 0.25; K.carriage.geometry.attributes.aTint.setXYZ(i, b, b, b); K.barrel.geometry.attributes.aTint.setXYZ(i, b, b, b);
      K.carriage.count++; K.barrel.count++;
      if (K.truck.count < 24) { hullMatrix(W0, g.truck.x, g.truck.z, g.truck.hd, _m, 0); K.truck.setMatrixAt(K.truck.count, _m); K.truck.geometry.attributes.aTint.setXYZ(K.truck.count, 1, 1, 1); K.truck.count++; }
    }
  }
  // the aircraft of an air wing: a vic of three over the field
  const VIC = [[0, 0, 0], [-16, -2, -13], [16, -2, -13]];
  function updAir(W0, e, dtw) {
    const u = e.u, frac = Math.max(0, u.men / u.maxMen);
    const live = e.planes.filter((p) => p.alive), want = u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * frac - 0.1));
    if (live.length > want && W0.wt >= e.killAt) { const p = live[live.length - 1]; p.alive = false; const sp0 = Math.max(18, Math.hypot(u.vx, u.vy) / W); p.fall = { vx: Math.cos(p.hd) * sp0, vy: -3, vz: Math.sin(p.hd) * sp0, t: 0, roll: (hr('roll', e.id, p.j) - 0.5) * 3 }; W0.fx.trail(() => (p.gone ? null : V(p.x, p.y, p.z)), 40); W0.events.push({ k: 'plane', id: e.id, x: p.x, z: p.z, t: W0.wt }); e.killAt = W0.wt + 2; }
    const sp = Math.max(16, Math.hypot(u.vx, u.vy) / W);
    const goal = Math.hypot(u.vx, u.vy) > 0.5 ? Math.atan2(u.vy, u.vx) : e.face + dtw * 0.25;
    const prev = e.face; e.face = turnTo(e.face, goal, dtw * 0.6);
    const turn = dtw > 0 ? wrapA(e.face - prev) / dtw : 0;
    const fx = Math.cos(e.face), fz = Math.sin(e.face);
    e.alt = e.alt ?? (150 + hr('alt', e.id) * 60);
    for (const p of e.planes) {
      if (p.gone) continue;
      p.prop += dtw * 70;
      if (p.fall) {
        const F = p.fall; F.t += dtw; F.vy -= 7 * dtw; p.x += F.vx * dtw; p.y += F.vy * dtw; p.z += F.vz * dtw; p.bank += F.roll * dtw; p.pitch = Math.max(-1.1, p.pitch - dtw * 0.25);
        const gy = W0.H(p.x, p.z);
        if (p.y <= gy + 1) { p.y = gy + 0.6; p.gone = true; p.wreckAt = { x: p.x, z: p.z, y: gy, hd: p.hd }; W0.wrecks.push({ kind: 'plane', side: e.side, x: p.x, z: p.z, y: gy + 0.4, hd: p.hd }); W0.fx.burst(p.x, p.z, 1.3); W0.fx.burn(p.x, gy + 1, p.z, 80, 1.1); sound('blast', V(p.x, gy, p.z)); }
        continue;
      }
      const [l, up, f] = VIC[p.j % 3];
      const tx = u.x + fx * f - fz * l, tz = u.y + fz * f + fx * l, ty = e.alt + up + W0.H(u.x, u.y);
      p.x += (tx - p.x) * Math.min(1, dtw * 1.5); p.z += (tz - p.z) * Math.min(1, dtw * 1.5); p.y += (ty - p.y) * Math.min(1, dtw);
      p.hd = turnTo(p.hd, e.face, dtw * 1.2);
      p.bank += (clamp(-turn * 2.2, -0.9, 0.9) - p.bank) * Math.min(1, dtw * 2); p.pitch *= 0.95;
      void sp;
    }
  }
  function drawAir(W0, e) {
    const K = W0.kit[e.side];
    for (const p of e.planes) {
      if (p.gone) continue;
      const i = K.body.count; if (i >= 20) break;
      _q.setFromEuler(_e.set(-p.pitch, Math.PI / 2 - p.hd, p.bank, 'YXZ'));
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, 1, 1)); K.body.setMatrixAt(i, _m);
      const pm = _m.clone().multiply(new THREE.Matrix4().makeTranslation(K.pp.propAt.x, K.pp.propAt.y, K.pp.propAt.z)).multiply(new THREE.Matrix4().makeRotationZ(p.prop));
      K.prop.setMatrixAt(i, pm);
      const b = p.alive ? 1 : 0.4; K.body.geometry.attributes.aTint.setXYZ(i, b, b, b); K.prop.geometry.attributes.aTint.setXYZ(i, 1, 1, 1);
      K.body.count++; K.prop.count++;
    }
  }

  // ---------------------------------------------------------------- the simulation's fire, shown
  function processShots(W0, sim) {
    const S = sim.shots;
    for (let i = S.length - 1; i >= 0; i--) {
      const sh = S[i]; if (sh.t0 < sim.t - 3) break; if (W0.seen.has(sh)) continue; W0.seen.add(sh);
      const by = W0.ents.get(sh.by), dur = Math.max(0.05, sh.dur) * W;
      // which unit it falls on (the nearest of the other side)
      let tgt = null, bd = 60; for (const e of W0.ents.values()) { if (e.side === sh.side) continue; const d = Math.hypot(e.u.x - sh.x1, e.u.y - sh.y1); if (d < bd) { bd = d; tgt = e; } }
      if (sh.kind === 'rifle') {
        for (let k = 0; k < 4; k++) W0.pending.push({ at: W0.wt + dur + k * 0.15, kind: 'strike', x: sh.x1 + (hr('sx', sh.t0, k, i) - 0.5) * 22, z: sh.y1 + (hr('sz', sh.t0, k, i) - 0.5) * 16 });
      } else if (sh.kind === 'tank' && by?.tanks) {
        const live = by.tanks.filter((t) => t.alive); if (!live.length) continue;
        by.ti = ((by.ti || 0) + 1) % live.length; const t = live[by.ti]; t.recoil = 1;
        const K = W0.kit[by.side], tm = t.mat || hullMatrix(W0, t.x, t.z, t.hd, new THREE.Matrix4());
        const mz = K.tp.muzzle.clone().applyMatrix4(tm), dir = V(Math.cos(t.hd + t.ty), 0, Math.sin(t.hd + t.ty));
        W0.fx.blastGun(mz, dir, 0.75); sound('tank', mz);
        const hit = V(sh.x1, W0.H(sh.x1, sh.y1) + 1.2, sh.y1);
        W0.fx.tracer(mz, hit, dur, { len: 14, w: 0.09, c: [1, 0.7, 0.4], a: 1 });
        if (tgt) tgt.incoming++;
        W0.pending.push({ at: W0.wt + dur, kind: 'burst', x: sh.x1, z: sh.y1, power: 0.55, tgt, hit: sh.hit });
      } else if (sh.kind === 'shell') {
        const mz = by?.guns ? fireGun(W0, by, sh) : V(sh.x0, W0.H(sh.x0, sh.y0) + 1.5, sh.y0);
        if (mz) { const hit = V(sh.x1, W0.H(sh.x1, sh.y1), sh.y1); W0.fx.tracer(mz, hit, dur, { len: 3, w: 0.12, c: [0.35, 0.3, 0.25], a: 0.5, arc: Math.min(120, mz.distanceTo(hit) * 0.28) }); }
        if (tgt) tgt.incoming++;
        W0.pending.push({ at: W0.wt + dur, kind: 'burst', x: sh.x1, z: sh.y1, power: 1.0, tgt, hit: sh.hit, whistle: true });
      } else if (sh.kind === 'bomb') {
        const p = by?.planes?.find((q) => q.alive);
        const from = p ? V(p.x, p.y - 1, p.z) : V(sh.x0, W0.H(sh.x0, sh.y0) + 160, sh.y0);
        if (tgt) tgt.incoming++;
        W0.pending.push({ at: W0.wt + dur, kind: 'burst', x: sh.x1, z: sh.y1, power: 1.5, tgt, hit: sh.hit, bomb: { from, side: sh.side, t0: W0.wt, dur } });
      } else if (sh.kind === 'tracer') {
        const p = by?.planes?.find((q) => q.alive), tg = W0.ents.get(sh.by) && [...W0.ents.values()].find((e) => e.kind === 'air' && e.side !== sh.side && Math.hypot(e.u.x - sh.x1, e.u.y - sh.y1) < 30);
        const tp = tg?.planes?.find((q) => q.alive);
        if (p && tp) { for (let k = 0; k < 3; k++) W0.fx.tracer(V(p.x, p.y, p.z), V(tp.x + (hr('ax', k, sh.t0) - 0.5) * 8, tp.y + (hr('ay', k, sh.t0) - 0.5) * 5, tp.z + (hr('az', k, sh.t0) - 0.5) * 8), 0.5 + k * 0.1, { len: 18, w: 0.12, c: [1, 0.8, 0.45], a: 0.9 }); sound('mg', V(p.x, p.y, p.z)); }
      }
    }
    // the bursts arriving
    for (let i = W0.pending.length - 1; i >= 0; i--) {
      const p = W0.pending[i]; if (p.at > W0.wt) continue; W0.pending.splice(i, 1);
      if (p.kind === 'strike') { W0.fx.strike(p.x, p.z); continue; }
      W0.fx.burst(p.x, p.z, p.power);
      sound(p.power > 1.2 ? 'bomb' : 'blast', V(p.x, W0.H(p.x, p.z), p.z));
      W0.events.push({ k: 'burst', x: p.x, z: p.z, power: p.power, t: W0.wt, side: p.tgt?.side });
      const e = p.tgt;
      if (e) {
        e.incoming = Math.max(0, e.incoming - 1); e.lastBlast = { x: p.x, z: p.z, t: W0.wt, power: p.power };
        const near = { x: p.x, z: p.z, power: p.power };
        if (e.kind === 'inf') { const live = e.men.filter((s) => !s.dead && !s.gone).length, want = e.u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * Math.max(0, e.u.men / e.u.maxMen) - 0.2)); let k = Math.min(live - want, 1 + Math.round(p.power * 2)); while (k-- > 0) killOne(W0, e, near); e.killAt = W0.wt + 0.6; }
        else if (e.kind === 'arm') { const live = e.tanks.filter((t) => t.alive).length, want = e.u.state === 'destroyed' ? 0 : Math.max(1, Math.ceil(e.n0 * Math.max(0, e.u.men / e.u.maxMen) - 0.15)); if (live > want) knockOut(W0, e, near); e.killAt = W0.wt + 1; }
      }
    }
  }
  function drawBombs(W0) {
    for (const K of W0.kit) K.bomb.count = 0;
    for (const p of W0.pending) {
      if (!p.bomb) continue; const K = W0.kit[p.bomb.side]; if (K.bomb.count >= 24) continue;
      const u = clamp((W0.wt - p.bomb.t0) / p.bomb.dur, 0, 1), from = p.bomb.from, gy = W0.H(p.x, p.z);
      const x = lerp(from.x, p.x, u), z = lerp(from.z, p.z, u), y = lerp(from.y, gy, u * u);
      _q.setFromUnitVectors(V(0, 0, 1), V(p.x - from.x, (gy - from.y) * 2 * u - 0.001, p.z - from.z).normalize());
      _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1)); K.bomb.setMatrixAt(K.bomb.count, _m); K.bomb.geometry.attributes.aTint.setXYZ(K.bomb.count, 0.6, 0.6, 0.6); K.bomb.count++;
    }
    for (const K of W0.kit) { K.bomb.instanceMatrix.needsUpdate = true; K.bomb.geometry.attributes.aTint.needsUpdate = true; }
  }
  function drawWrecks(W0) {
    for (const w of W0.wrecks) {
      const K = W0.kit[w.side]; if (w.kind !== 'plane' || K.body.count >= 20) continue;
      _q.setFromEuler(_e.set(0.25, Math.PI / 2 - w.hd, 0.6, 'YXZ')); _m.compose(_p.set(w.x, w.y, w.z), _q, _s.set(1, 0.7, 0.8));
      K.body.setMatrixAt(K.body.count, _m); K.body.geometry.attributes.aTint.setXYZ(K.body.count, 0.2, 0.2, 0.2); K.body.count++;
    }
  }

  // ---------------------------------------------------------------- the sound of it (through the game's own sound, when it is on)
  let sndBudget = 0, sndT = 0;
  function sound(kind, p) {
    const S = opts.sound; if (!S || !S.ctx || !world) return;
    const d = camera.position.distanceTo(p); if (!Number.isFinite(d)) return;
    const near = clamp(40 / Math.max(1, d), 0.015, 1);
    const pace = opts.pace ? opts.pace() : 0.25, delay = pace <= 0.5 ? Math.min(2.5, d / 343) : 0;
    const v = new THREE.Vector3().copy(p).project(camera), pan = Number.isFinite(v.x) ? clamp(v.x, -0.85, 0.85) : 0;
    if (kind === 'rifle') { if (sndBudget > 10) return; sndBudget++; S.burst(0.09, 'bandpass', 1500 + d * 0.5, 0.8, 0.16 * near, { delay, pan, decay: 0.12, verb: 0.15 }); return; }
    if (kind === 'mg') { for (let i = 0; i < 4; i++) S.burst(0.06, 'bandpass', 1100, 0.9, 0.1 * near, { delay: delay + i * 0.07, pan, decay: 0.08 }); return; }
    if (kind === 'gun' || kind === 'tank') { S.burst(1.4, 'lowpass', kind === 'gun' ? 160 : 240, 0.7, 0.55 * Math.sqrt(near), { delay, pan, decay: 1.4, verb: 0.4 }); S.burst(0.12, 'bandpass', 900, 0.7, 0.2 * near, { delay, pan }); return; }
    if (kind === 'blast' || kind === 'bomb') { const big = kind === 'bomb' ? 1.4 : 1; S.burst(2.2 * big, 'lowpass', 120 + 80 / big, 0.8, 0.6 * Math.sqrt(near) * big, { delay, pan, decay: 2.2 * big, verb: 0.5 }); S.burst(0.2, 'bandpass', 600, 0.6, 0.25 * near, { delay, pan }); }
  }

  // ---------------------------------------------------------------- each frame
  function updateUnits(W0, sim, dtw) {
    for (const u of sim.units) { if (!W0.ents.has(u.id)) mkEnt(W0, u); }
    for (const e of W0.ents.values()) {
      if (e.kind === 'inf') updInf(W0, e, dtw); else if (e.kind === 'arm') updArm(W0, e, dtw); else if (e.kind === 'art') updArt(W0, e, dtw); else if (e.kind === 'air') updAir(W0, e, dtw);
    }
    for (const K of W0.kit) for (const m of [K.hull, K.turret, K.carriage, K.barrel, K.body, K.prop, K.truck]) m.count = 0;
    for (const e of W0.ents.values()) { if (e.kind === 'arm') drawArm(W0, e); else if (e.kind === 'art') drawArt(W0, e); else if (e.kind === 'air') drawAir(W0, e); }
    drawWrecks(W0); drawBombs(W0);
    for (const K of W0.kit) for (const m of [K.hull, K.turret, K.carriage, K.barrel, K.body, K.prop, K.truck]) { m.instanceMatrix.needsUpdate = true; if (m.geometry.attributes.aTint) m.geometry.attributes.aTint.needsUpdate = true; }
  }
  // every man to the drawn crowd (near) or a far figure (far)
  function drawMen(W0) {
    const cr = W0.crowdOK ? W0.crowd : null, far2 = (cr ? Q.lod : 0) ** 2, cp = camera.position;
    for (const L2 of W0.lod) L2.count = 0;
    const each = (s, side) => {
      if (s.gone) { if (s.c) s.c.on = false; return; }
      if (cr && !s.c) s.c = cr.add(side, { kit: s.kit, seed: s.seed, act: s.act });
      const dx = s.x - cp.x, dy = s.y - cp.y, dz = s.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (cr && d2 < far2) { const c = s.c; c.on = true; c.x = s.x; c.y = s.y; c.z = s.z; c.yaw = s.yaw; c.act = s.act; c.t = s.t; c.die = s.dead ? s.die : null; c.kit = s.kit; return; }
      if (s.c) s.c.on = false;
      if (s.inHatch) return;
      const L2 = W0.lod[side]; if (L2.count >= L2.instanceMatrix.count) return;
      const lying = s.dead || /^prone/.test(s.act), kneel = /^kneel/.test(s.act) || s.act === 'dig' || s.act === 'cower';
      _q.setFromAxisAngle(UP, s.yaw); if (lying) _q.multiply(_q2.setFromAxisAngle(V(1, 0, 0), s.dead && s.die === 'die1' ? -Math.PI / 2 : Math.PI / 2));
      _m.compose(_p.set(s.x, s.y + (lying ? 0.18 : 0), s.z), _q, _s.set(1, kneel ? 0.68 : 1, 1)); L2.setMatrixAt(L2.count++, _m);
    };
    for (const e of W0.ents.values()) {
      if (e.men) for (const s of e.men) each(s, e.side);
      if (e.tanks) for (const t of e.tanks) if (t.alive) each(t.cmd, e.side); else if (t.cmd.c) t.cmd.c.on = false;
      if (e.guns) for (const g of e.guns) for (const c of g.crew) each(c, e.side);
    }
    for (const L2 of W0.lod) L2.instanceMatrix.needsUpdate = true;
    if (cr) cr.update(camera, { far: Q.lod + 10, ground: W0.H });
  }

  // ---------------------------------------------------------------- the camera
  function camPos(c, out) { const cp = Math.cos(c.pitch); return out.set(c.tx + c.dist * cp * Math.sin(c.yaw), c.ty + c.dist * Math.sin(c.pitch), c.tz + c.dist * cp * Math.cos(c.yaw)); }
  const _cp = V(), _ct = V();
  // the controller flies the camera: the left stick moves over the ground, the right stick turns and tilts, the
  // triggers zoom (right in, left out), all at a steady rate so a held trigger glides rather than jumps
  let padUsed = false;
  function padCam(dtR) {
    const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected); if (!gp || !dom.isConnected || dom.offsetParent === null) return;
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    const zi = gp.buttons[7]?.value || 0, zo = gp.buttons[6]?.value || 0, dt = Math.min(0.1, dtR);
    if (!(lx || ly || rx || ry || zi > 0.05 || zo > 0.05)) return;
    if (!padUsed || cam.mode !== 'free' || followFn) { padUsed = true; userCam(); freeCam(); }
    cam.dist *= Math.exp((zo - zi) * 0.9 * dt);
    cam.yaw -= rx * 1.6 * dt; cam.pitch = clamp(cam.pitch - ry * 0.9 * dt, 0.03, 1.5);
    const sp = cam.dist * 0.9 * dt, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    cam.tx += (lx * cy + ly * sy) * sp; cam.tz += (-lx * sy + ly * cy) * sp; if (world) cam.ty = world.H(cam.tx, cam.tz);
  }
  function updateCamera(dtR) {
    if (followFn) { const f = followFn(); if (f && Number.isFinite(f.x + f.y + f.z)) { cam.tx = f.x; cam.ty = f.y; cam.tz = f.z; if (Number.isFinite(f.yaw)) cam.yaw = f.yaw; } }
    for (const key of ['tx', 'ty', 'tz', 'dist', 'yaw', 'pitch', 'fov']) { if (!Number.isFinite(cam[key])) cam[key] = Number.isFinite(cur[key]) ? cur[key] : key === 'fov' ? 42 : key === 'dist' ? 300 : key === 'pitch' ? 0.6 : 0; if (!Number.isFinite(cur[key])) cur[key] = cam[key]; }
    if (drift) { cam.yaw += (drift.yaw || 0) * dtR; cam.dist *= Math.exp((drift.dist || 0) * dtR); cam.pitch += (drift.pitch || 0) * dtR; }
    if (cam.mode === 'director' && (losT += dtR) > 0.4) { losT = 0; const y = clearYaw(cam); if (y !== cam.yaw) cam.yaw = y; const p = clearPitch(cam); if (p > cam.pitch) cam.pitch = p; }
    cam.dist = clamp(cam.dist, 3, 2600); cam.pitch = clamp(cam.pitch, 0.02, 1.5);
    padCam(dtR);
    const k = cam.cut ? 1 : 1 - Math.exp(-dtR * (cam.mode === 'free' ? 4.5 : 2.6));
    cam.cut = false;
    for (const key of ['tx', 'ty', 'tz', 'dist', 'pitch', 'fov']) cur[key] += (cam[key] - cur[key]) * k;
    cur.yaw += wrapA(cam.yaw - cur.yaw) * k;
    camPos(cur, _cp); _ct.set(cur.tx, cur.ty, cur.tz);
    if (world) { const g = world.H(_cp.x, _cp.z) + 1.2; if (_cp.y < g) _cp.y = g; }
    // first person: the eye is at the target, looking out the way the soldier faces (the opposite of the orbit)
    if (cam.fp) { const dx = _ct.x - _cp.x, dy = _ct.y - _cp.y, dz = _ct.z - _cp.z, L = Math.hypot(dx, dy, dz) || 1; _cp.set(_ct.x, _ct.y, _ct.z); _ct.set(_cp.x + dx / L * 10, _cp.y + dy / L * 10, _cp.z + dz / L * 10); }
    // a soldier's own aim (the field): look where the eyes point, up to the sky or down at the ground, from where the camera stands
    if (cam.aimPitch != null) { const hx = _ct.x - _cp.x, hz = _ct.z - _cp.z, H = Math.hypot(hx, hz) || 1, a = cam.aimPitch, ca = Math.cos(a); if (!cam.fp) _cp.y = Math.max(_cp.y, _ct.y + 0.25); _ct.set(_cp.x + hx / H * ca * 10, _cp.y + Math.sin(a) * 10, _cp.z + hz / H * ca * 10); }
    camera.position.copy(_cp); camera.lookAt(_ct); camera.updateMatrixWorld();
    camera.fov = cur.fov; camera.near = clamp(cur.dist * 0.02, 0.12, 4); camera.far = 12000; camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    // the sun's shadows cover what the camera is looking at
    if (Q.shadow) { const S = clamp(cur.dist * 0.85, 30, 650); const c = sun.shadow.camera; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.updateProjectionMatrix(); sun.target.position.set(cur.tx, cur.ty, cur.tz); sun.position.copy(SUN).multiplyScalar(900).add(sun.target.position); }
  }
  // is this point inside a tree's crown or a house? (trees are the small obstacles: their crowns spread about three times the trunk's clearance)
  function obstHit(x, y, z) {
    if (!world) return false;
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), g = world.H(x, z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L2 = world.obst.get((cx + a) + ',' + (cz + b)); if (!L2) continue;
      for (const [ox, oz, r] of L2) { const tree = r < 2, R = tree ? r * 3.4 : r + 0.8, top = tree ? 11 : 9; if (y < g + top && (ox - x) ** 2 + (oz - z) ** 2 < R * R) return true; }
    }
    return false;
  }
  // does anything stand between a close camera and what it watches? (the last stretch of the line, nearest the camera)
  function blockedNear(c) {
    const cp = Math.cos(c.pitch), ex = c.tx + c.dist * cp * Math.sin(c.yaw), ey = c.ty + c.dist * Math.sin(c.pitch), ez = c.tz + c.dist * cp * Math.cos(c.yaw);
    for (const f of [0.35, 0.6, 0.8, 1]) if (obstHit(c.tx + (ex - c.tx) * f, c.ty + (ey - c.ty) * f, c.tz + (ez - c.tz) * f)) return true;
    return false;
  }
  function clearYaw(c) {
    if (c.dist > 60 || !blockedNear(c)) return c.yaw;
    const y0 = c.yaw;
    for (const d of [0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0, Math.PI]) { c.yaw = y0 + d; if (!blockedNear(c)) { const y = c.yaw; c.yaw = y0; return y; } }
    c.yaw = y0; return y0;
  }
  // the lowest pitch from which the camera sees its target over the ground between them
  function clearPitch(c) {
    if (!world) return c.pitch;
    // the margin grows with the distance: a close shot may look along the grass, a far one must clear the hedges
    let p = c.pitch; const margin = clamp(c.dist * 0.012, 0.25, 2.2);
    for (let it = 0; it < 30 && p < 1.25; it++) {
      const cp = Math.cos(p), ex = c.tx + c.dist * cp * Math.sin(c.yaw), ey = c.ty + c.dist * Math.sin(p), ez = c.tz + c.dist * cp * Math.cos(c.yaw);
      let ok = true;
      for (let i = 1; i < 12 && ok; i++) { const f = i / 12, x = c.tx + (ex - c.tx) * f, y = c.ty + (ey - c.ty) * f, z = c.tz + (ez - c.tz) * f; if (world.H(x, z) + margin * Math.min(1, f * 4) > y) ok = false; }
      if (ok) return p;
      p += 0.035;
    }
    return p;
  }
  function shot(o) {
    cam.mode = 'director';
    for (const k of ['tx', 'ty', 'tz', 'dist', 'yaw', 'pitch', 'fov']) if (o[k] != null) cam[k] = o[k];
    cam.yaw = clearYaw(cam); cam.pitch = clearPitch(cam);
    drift = o.drift || null; followFn = o.follow || null;
    if (o.cut) { cam.cut = true; if (followFn) { const f = followFn(); if (f && Number.isFinite(f.x + f.y + f.z)) { cam.tx = f.x; cam.ty = f.y; cam.tz = f.z; if (Number.isFinite(f.yaw)) cam.yaw = f.yaw; } } }
  }
  function freeCam() { cam.mode = 'free'; drift = null; followFn = null; }

  // ---------------------------------------------------------------- the user's hands on the camera
  const ptrs = new Map(); let drag = null, pinch = null;
  const userCam = () => { if (cam.mode !== 'free') { freeCam(); opts.onUserCamera?.(); } };
  dom.addEventListener('pointerdown', (e) => { dom.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button, shift: e.shiftKey }; else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2 }; drag = null; } dom.style.cursor = 'grabbing'; });
  dom.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) { if (!drag) hover(e); return; }
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), my = (a.y + b.y) / 2; userCam(); cam.dist *= Math.pow(pinch.d / Math.max(10, d), 0.6); cam.yaw -= wrapA(ang - pinch.ang); cam.pitch = clamp(cam.pitch + (my - pinch.my) * 0.004, 0.03, 1.5); followFn = null; pinch = { d, ang, my }; return; }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (drag.moved < 4) return;
    userCam();
    if (drag.btn === 2 || drag.shift || e.shiftKey) { cam.yaw -= dx * 0.005; cam.pitch = clamp(cam.pitch + dy * 0.004, 0.03, 1.5); }
    else { followFn = null; const s = cam.dist * 0.0016 * (42 / cam.fov), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); cam.tx -= (dx * cy + dy * sy / Math.max(0.3, Math.sin(cam.pitch + 0.3))) * s; cam.tz -= (-dx * sy + dy * cy / Math.max(0.3, Math.sin(cam.pitch + 0.3))) * s; if (world) cam.ty = world.H(cam.tx, cam.tz); }
  });
  const up = (e) => { const wasTap = drag && drag.moved < 6 && ptrs.size === 1; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (wasTap) { const id = pick(e.clientX, e.clientY); select(id, false); opts.onSelect?.(id); } if (!ptrs.size) drag = null; dom.style.cursor = 'grab'; };
  dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('wheel', (e) => { e.preventDefault(); userCam(); const dy = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 33 : 1))); cam.dist *= Math.exp(dy * 0.0005); }, { passive: false });
  const onKey = (e) => { if (e.target && /input|textarea/i.test(e.target.tagName)) return; if (e.key === '+' || e.key === '=') { userCam(); cam.dist /= 1.15; } else if (e.key === '-') { userCam(); cam.dist *= 1.15; } };
  window.addEventListener('keydown', onKey);
  function screenOf(x, y, z) { const v = V(x, y, z).project(camera); const r = dom.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, front: v.z < 1 }; }
  function centreOf(e) {
    if (e.kind === 'air') { const p = e.planes.find((q) => q.alive && !q.gone) || e.planes[0]; return V(p.x, p.y, p.z); }
    return V(e.u.x, world.H(e.u.x, e.u.y) + 1.5, e.u.y);
  }
  function pick(cx, cy) {
    if (!world) return null; let best = null, bd = 46;
    for (const e of world.ents.values()) { if (!alive(e.u)) continue; const c = centreOf(e), s = screenOf(c.x, c.y, c.z); if (!s.front) continue; const d = Math.hypot(s.x - cx, s.y - cy); if (d < bd) { bd = d; best = e.id; } }
    return best;
  }
  let hoverId = null;
  function hover(e) { const id = pick(e.clientX, e.clientY); if (id !== hoverId) { hoverId = id; } opts.onHover?.(id, e.clientX, e.clientY); }
  function select(id, lock = true) {
    selected = id || null;
    if (!id || !world) return;
    const e = world.ents.get(id); if (!e) return;
    if (lock) { userCam(); freeCam(); followFn = () => { const c = centreOf(e); return { x: c.x, y: c.y - 1.5, z: c.z }; }; cam.dist = e.kind === 'air' ? 70 : 42; cam.pitch = 0.32; }
  }

  // ---------------------------------------------------------------- labels over the units (on wide views, and the one selected)
  function drawLabels(W0) {
    const show = labelsOn && (labelOnly || cur.dist > 160 || selected);
    const r = dom.getBoundingClientRect(), o = overlay.getBoundingClientRect();
    for (const e of W0.ents.values()) {
      let el = W0.labels.get(e.id);
      const vis = show && alive(e.u) && (labelOnly ? labelOnly.has(e.id) || e.id === selected : cur.dist > 160 || e.id === selected);
      if (!vis) { if (el) el.style.display = 'none'; continue; }
      if (!el) { el = document.createElement('div'); el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);padding:1px 5px;border-radius:3px;white-space:nowrap;font:11px Georgia,serif;color:#f4efe2;text-shadow:0 1px 2px #000;border-left:3px solid ' + (e.side ? '#d0533f' : '#4f86d6') + ';background:rgba(8,10,14,.45)'; overlay.append(el); W0.labels.set(e.id, el); }
      const c = centreOf(e), s = screenOf(c.x, c.y + (e.kind === 'air' ? 6 : 6), c.z);
      if (!s.front) { el.style.display = 'none'; continue; }
      el.style.display = 'block'; el.style.left = (s.x - o.left) + 'px'; el.style.top = (s.y - o.top) + 'px';
      const t = (labelName ? labelName(e.u) : (e.u.label || e.u.t).replace(/\s*\(.*\)/, '')) + ' ' + Math.round(100 * e.u.men / e.u.maxMen) + '%' + (e.u.state === 'routing' ? ' \u00b7 routing' : '');
      if (el.textContent !== t) el.textContent = t;
      el.style.outline = e.id === selected ? '1px solid #ffe9a0' : 'none';
    }
    void r;
  }

  // ---------------------------------------------------------------- render
  let raf0 = 0;
  function render() {
    const sim = getSim();
    if (!sim || sim.kind !== 'army') return;
    if (!world || world.sim !== sim) {
      build(sim);
      // open over the armies themselves, close enough to see men, not the whole map from a kilometre up
      const us = (sim.units || []).filter((u) => u.state !== 'destroyed' && u.t !== 'air' && Number.isFinite(u.x + u.y));
      let fx = 500, fz = 330, span = 300;
      if (us.length) { fx = 0; fz = 0; for (const u of us) { fx += u.x; fz += u.y; } fx /= us.length; fz /= us.length; span = 0; for (const u of us) span = Math.max(span, Math.hypot(u.x - fx, u.y - fz)); }
      cam.tx = fx; cam.tz = fz; cam.ty = world ? world.H(fx, fz) : 0; cam.dist = clamp(span * 0.55 + 90, 140, 420); cam.pitch = 0.42; cam.cut = true;
    }
    const W0 = world, now = performance.now(), dtR = Math.min(0.1, (now - lastR) / 1000); lastR = now;
    const dS = clamp(sim.t - W0.simT, 0, 0.6); W0.simT = sim.t; const dtw = dS * W; W0.wt += dtw;
    sndBudget = Math.max(0, sndBudget - dtR * 14); sndT += dtR;
    updateUnits(W0, sim, dtw);
    processShots(W0, sim);
    W0.fx.step(dtw);
    updateCamera(dtR);
    drawMen(W0);
    if (selected && W0.ents.get(selected)) { const e = W0.ents.get(selected), c = centreOf(e); W0.ring.visible = e.kind !== 'air'; const R2 = e.kind === 'inf' ? 22 : e.kind === 'arm' ? 20 : 16; W0.ring.scale.set(R2, 1, R2); W0.ring.position.set(c.x, world.H(c.x, c.z) + 0.3, c.z); } else W0.ring.visible = false;
    skyMat.uniforms.uTime.value += dtR; W0.river.userData.U.uT.value += dtR;
    if (W0.flags) for (const f of W0.flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.3; p.setZ(i, Math.sin(x * 2.2 - now * 0.004) * 0.12 * x); } p.needsUpdate = true; }
    renderer.render(scene, camera);
    drawLabels(W0);
    if (W0.events.length > 60) W0.events.splice(0, W0.events.length - 60);
    raf0++;
  }
  function resize() { const w = container.clientWidth || 1, h = container.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  function dispose() { ro.disconnect(); window.removeEventListener('keydown', onKey); disposeWorld(); renderer.dispose(); dom.remove(); overlay.remove(); for (const t of Object.values(GU)) t.value?.dispose?.(); }

  // what the broadcast needs to know of a unit: where it is, which way it faces, and one of its men (or machines) to look at
  function info(id) {
    const e = world?.ents.get(id); if (!e) return null;
    const c = centreOf(e);
    // the one man, tank, gun or aircraft a close shot is about (ref is the live object itself, to follow)
    let hero = null, ref = null, rk = 'ground';
    if (e.men?.length) { rk = 'man'; const live = e.men.filter((s) => !s.dead && !s.gone && s.kit === 'rifle'); const firing = live.filter((s) => s.fireT > 0 || s.act.endsWith('aim')); ref = firing[Math.floor(firing.length / 2)] || live[Math.floor(live.length / 2)] || null; if (ref) hero = { x: ref.x, y: ref.y, z: ref.z, yaw: ref.yaw, act: ref.act }; }
    if (e.tanks?.length) { const t = e.tanks.find((q) => q.alive); if (t) { ref = t; rk = 'ground'; hero = { x: t.x, y: world.H(t.x, t.z), z: t.z, yaw: Math.PI / 2 - t.hd, act: 'tank' }; } }
    if (e.guns?.length) { const g = e.guns.find((q) => q.alive); if (g) { ref = g; rk = 'ground'; hero = { x: g.x, y: world.H(g.x, g.z), z: g.z, yaw: Math.PI / 2 - g.hd, act: 'gun' }; } }
    if (e.planes?.length) { const p = e.planes.find((q) => q.alive && !q.gone); if (p) { ref = p; rk = 'air'; hero = { x: p.x, y: p.y, z: p.z, yaw: Math.PI / 2 - p.hd, act: 'plane' }; } }
    const track = ref ? (dy = 0) => { if (ref.dead || ref.gone || ref.alive === false) return null; const y = (rk === 'ground' || !Number.isFinite(ref.y) ? world.H(ref.x, ref.z) : ref.y) + dy; return Number.isFinite(ref.x + y + ref.z) ? { x: ref.x, y, z: ref.z } : null; } : null;
    return { id, kind: e.kind, side: e.side, x: c.x, y: c.y, z: c.z, face: e.face, yaw: Math.PI / 2 - e.face, hero, track, dead: e.dead, u: e.u };
  }
  return {
    render, dispose, select, shot, freeCam, clearPitch,
    toggleOrbit: () => { userCam(); cam.pitch = cam.pitch > 1.0 ? 0.55 : 1.35; return cam.pitch < 1.0; },
    overview: () => { userCam(); cam.tx = 500; cam.tz = 330; cam.ty = 0; cam.dist = 1050; cam.pitch = 0.82; cam.yaw = 0; },
    zoom: (f) => { userCam(); cam.dist *= f; },
    info, ground: (x, z) => (world ? world.H(x, z) : 0), screenOf, labels: (on, o2) => { labelsOn = on; labelOnly = o2?.only || null; labelName = o2?.name || null; }, perSim: WORLD_PER_SIM,
    get cam() { return cam; }, get selected() { return selected; }, get canvas() { return dom; }, scene, camera,
    get world() { return world; }, get quality() { return qn; }, get frames() { return raf0; },
    get events() { return world ? world.events : []; }, get worldT() { return world ? world.wt : 0; },
    get ready() { return !!(world && (!Q.people || world.crowdOK)); },
  };
}
// the old view's name, so the War Table can use either
export { createBattlefield as createBattleView };
