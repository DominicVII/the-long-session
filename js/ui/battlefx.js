// What a battle throws into the air: muzzle flashes and the smoke of each shot, tracers, the flash, fireball, dirt
// and black smoke of a shell bursting, the craters it leaves, dust behind moving vehicles, burning wrecks and the
// trail of a falling aircraft. Every particle lives in one of two pools (glowing, and smoky) drawn as camera-facing
// sprites in a single draw each, so a heavy barrage costs no more draws than a quiet minute. Time is world time:
// the battlefield's own seconds, frozen when the battle is paused.
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// the sprite sheet: smoke (soft, uneven), fire (a bright core), a flash (a star of light), and a spark
function sheet() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), H = S / 2;
  // a cheap smooth noise for the smoke's billows
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const blob = (cx, cy, r, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
  // smoke
  for (let i = 0; i < 26; i++) { const a = rnd(i) * Math.PI * 2, d = rnd(i + 40) * 34, r = 14 + rnd(i + 80) * 22; blob(H / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, r, 0.32); }
  // fire
  { const g = x.createRadialGradient(H * 1.5, H / 2, 0, H * 1.5, H / 2, 60); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,214,140,0.95)'); g.addColorStop(0.6, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,60,0,0)'); x.fillStyle = g; x.fillRect(H, 0, H, H); }
  for (let i = 0; i < 10; i++) { const a = rnd(i + 200) * Math.PI * 2, d = rnd(i + 230) * 26; blob(H * 1.5 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, 18 + rnd(i + 260) * 14, 0.35); }
  // flash: a hot core and short rays
  { const cx = H / 2, cy = H * 1.5; const g = x.createRadialGradient(cx, cy, 0, cx, cy, 40); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,236,170,0.9)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, H, H, H);
    x.save(); x.translate(cx, cy); for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3 + rnd(i + 300) * 0.4); const lg = x.createLinearGradient(0, 0, 60, 0); lg.addColorStop(0, 'rgba(255,240,200,0.9)'); lg.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = lg; x.beginPath(); x.moveTo(0, -4); x.lineTo(60, 0); x.lineTo(0, 4); x.fill(); } x.restore(); }
  // spark / dust grain
  { const cx = H * 1.5, cy = H * 1.5; const g = x.createRadialGradient(cx, cy, 0, cx, cy, 22); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(H, H, H, H); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
// a shell crater seen from above: a dark scorched bowl, a lip of thrown earth
function craterTex() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(18,14,10,0.95)'); g.addColorStop(0.35, 'rgba(34,26,18,0.9)'); g.addColorStop(0.55, 'rgba(70,54,36,0.85)'); g.addColorStop(0.72, 'rgba(92,74,50,0.55)'); g.addColorStop(1, 'rgba(60,48,34,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const rnd = (i) => { const v = Math.sin(i * 91.7 + 7.3) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 70; i++) { const a = rnd(i) * Math.PI * 2, d = 26 + rnd(i + 100) * 34, r = 1 + rnd(i + 200) * 3; x.fillStyle = `rgba(${40 + rnd(i + 300) * 40},${30 + rnd(i + 400) * 30},20,${0.3 + rnd(i + 500) * 0.4})`; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const VERT = `
attribute vec3 iPos; attribute vec4 iCol; attribute vec3 iSRC;
varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_vertex>
void main() {
  float s = sin(iSRC.y), c = cos(iSRC.y);
  vec2 q = position.xy;
  vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iSRC.x;
  vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0);
  mvPosition.xy += r;
  gl_Position = projectionMatrix * mvPosition;
  float cell = iSRC.z;
  vUv = (uv + vec2(mod(cell, 2.0), 1.0 - floor(cell / 2.0))) * 0.5;
  vCol = iCol;
  #include <fog_vertex>
}`;
const FRAG = `
uniform sampler2D map; uniform float uLit;
varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(map, vUv);
  // smoke is lit from above: its lower half is in its own shadow
  float shade = mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 1.0, vUv.y * 2.0 - floor(vUv.y * 2.0)), uLit);
  gl_FragColor = vec4(vCol.rgb * t.rgb * shade, t.a * vCol.a);
  #include <fog_fragment>
}`;
// a streak: a quad from A to B that always faces the camera (tracers, a shell's arc)
const SVERT = `
attribute vec3 iA; attribute vec3 iB; attribute vec4 iCol; attribute float iW;
varying vec4 vCol; varying float vU;
#include <fog_pars_vertex>
void main() {
  vec4 a = modelViewMatrix * vec4(iA, 1.0), b = modelViewMatrix * vec4(iB, 1.0);
  vec3 d = b.xyz - a.xyz; float L = length(d); d = L > 1e-5 ? d / L : vec3(1.0, 0.0, 0.0);
  vec4 mvPosition = mix(a, b, position.y + 0.5);
  vec3 side = normalize(cross(d, normalize(-mvPosition.xyz)));
  mvPosition.xyz += side * position.x * iW;
  gl_Position = projectionMatrix * mvPosition;
  vCol = iCol; vU = position.y + 0.5;
  #include <fog_vertex>
}`;
const SFRAG = `
varying vec4 vCol; varying float vU;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vCol.rgb, vCol.a * smoothstep(0.0, 0.35, vU));
  #include <fog_fragment>
}`;

class Pool {
  constructor(scene, n, tex, additive, lit) {
    this.n = n; this.live = 0;
    // per particle: position, velocity, life
    this.P = new Float32Array(n * 3); this.Vv = new Float32Array(n * 3); this.A = new Float32Array(n * 4);   // age, life, gravity, drag
    this.S = new Float32Array(n * 4);   // size0, size1, rot, spin
    this.C = new Float32Array(n * 6);   // r g b, alpha0, alpha peak time, cell
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.iCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.iSRC = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    for (const a of [this.iPos, this.iCol, this.iSRC]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.iPos); g.setAttribute('iCol', this.iCol); g.setAttribute('iSRC', this.iSRC); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uLit: { value: lit ? 1 : 0 } }]), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.uniforms.map.value = tex;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 4 : 3; scene.add(this.mesh);
  }
  emit(x, y, z, o) {
    if (this.live >= this.n) return;
    const i = this.live++;
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
    this.Vv[i * 3] = o.vx || 0; this.Vv[i * 3 + 1] = o.vy || 0; this.Vv[i * 3 + 2] = o.vz || 0;
    this.A[i * 4] = 0; this.A[i * 4 + 1] = o.life || 1; this.A[i * 4 + 2] = o.g || 0; this.A[i * 4 + 3] = o.drag || 0;
    this.S[i * 4] = o.s0 ?? 1; this.S[i * 4 + 1] = o.s1 ?? o.s0 ?? 1; this.S[i * 4 + 2] = o.rot ?? 0; this.S[i * 4 + 3] = o.spin || 0;
    const c = o.c || [1, 1, 1];
    this.C[i * 6] = c[0]; this.C[i * 6 + 1] = c[1]; this.C[i * 6 + 2] = c[2]; this.C[i * 6 + 3] = o.a ?? 1; this.C[i * 6 + 4] = o.peak ?? 0.08; this.C[i * 6 + 5] = o.cell ?? 0;
  }
  step(dt, wind) {
    let j = 0;
    const P = this.P, Vv = this.Vv, A = this.A, S = this.S, C = this.C, ip = this.iPos.array, ic = this.iCol.array, is = this.iSRC.array;
    for (let i = 0; i < this.live; i++) {
      const age = A[i * 4] + dt, life = A[i * 4 + 1];
      if (age >= life) continue;
      const g = A[i * 4 + 2], drag = A[i * 4 + 3], k = Math.max(0, 1 - drag * dt);
      let vx = Vv[i * 3] * k, vy = Vv[i * 3 + 1] * k - g * dt, vz = Vv[i * 3 + 2] * k;
      // the wind takes what floats (light particles: no gravity)
      if (g <= 0) { vx += (wind.x - vx) * Math.min(1, dt * 0.25); vz += (wind.z - vz) * Math.min(1, dt * 0.25); }
      let x = P[i * 3] + vx * dt, y = P[i * 3 + 1] + vy * dt, z = P[i * 3 + 2] + vz * dt;
      if (g > 0 && y < (this.ground ? this.ground(x, z) : -1e9)) { y = this.ground(x, z); vx *= 0.3; vy = 0; vz *= 0.3; }
      // compact into slot j
      if (j !== i) { A[j * 4 + 1] = life; A[j * 4 + 2] = g; A[j * 4 + 3] = drag; for (let q = 0; q < 4; q++) S[j * 4 + q] = S[i * 4 + q]; for (let q = 0; q < 6; q++) C[j * 6 + q] = C[i * 6 + q]; }
      A[j * 4] = age; P[j * 3] = x; P[j * 3 + 1] = y; P[j * 3 + 2] = z; Vv[j * 3] = vx; Vv[j * 3 + 1] = vy; Vv[j * 3 + 2] = vz;
      const u = age / life, peak = C[j * 6 + 4];
      const al = C[j * 6 + 3] * (u < peak ? u / peak : 1 - (u - peak) / (1 - peak));
      const size = S[j * 4] + (S[j * 4 + 1] - S[j * 4]) * (1 - (1 - u) * (1 - u));
      ip[j * 3] = x; ip[j * 3 + 1] = y; ip[j * 3 + 2] = z;
      ic[j * 4] = C[j * 6]; ic[j * 4 + 1] = C[j * 6 + 1]; ic[j * 4 + 2] = C[j * 6 + 2]; ic[j * 4 + 3] = Math.max(0, al);
      is[j * 3] = size; is[j * 3 + 1] = S[j * 4 + 2] + S[j * 4 + 3] * age; is[j * 3 + 2] = C[j * 6 + 5];
      j++;
    }
    this.live = j;
    this.mesh.geometry.instanceCount = j;
    this.iPos.needsUpdate = this.iCol.needsUpdate = this.iSRC.needsUpdate = true;
    if (j) { this.iPos.addUpdateRange(0, j * 3); this.iCol.addUpdateRange(0, j * 4); this.iSRC.addUpdateRange(0, j * 3); }
  }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

class Streaks {
  constructor(scene, n) {
    this.n = n; this.live = 0; this.D = new Float32Array(n * 12);   // A(3) B(3) age life w r g b
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.iCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.iW = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    for (const a of [this.iA, this.iB, this.iCol, this.iW]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.iA); g.setAttribute('iB', this.iB); g.setAttribute('iCol', this.iCol); g.setAttribute('iW', this.iW); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: SVERT, fragmentShader: SFRAG, transparent: true, depthWrite: false, fog: true, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.list = [];
  }
  // a bolt travelling from a to b over `dur` seconds, `len` metres long
  add(a, b, dur, o = {}) { if (this.list.length >= this.n) this.list.shift(); this.list.push({ a: a.clone(), b: b.clone(), age: 0, dur: Math.max(0.02, dur), len: o.len ?? 6, w: o.w ?? 0.08, c: o.c || [1, 0.8, 0.45], arc: o.arc || 0, a0: o.a ?? 1 }); }
  step(dt) {
    let j = 0; const A = this.iA.array, B = this.iB.array, C = this.iCol.array, W = this.iW.array;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    this.list = this.list.filter((s) => (s.age += dt) < s.dur);
    for (const s of this.list) {
      const u = s.age / s.dur, L = s.a.distanceTo(s.b), back = Math.min(1, s.len / Math.max(1, L));
      const at = (t, out) => { out.lerpVectors(s.a, s.b, t); out.y += s.arc * 4 * t * (1 - t); return out; };
      at(u, p); at(Math.max(0, u - back), q);
      A[j * 3] = q.x; A[j * 3 + 1] = q.y; A[j * 3 + 2] = q.z; B[j * 3] = p.x; B[j * 3 + 1] = p.y; B[j * 3 + 2] = p.z;
      C[j * 4] = s.c[0]; C[j * 4 + 1] = s.c[1]; C[j * 4 + 2] = s.c[2]; C[j * 4 + 3] = s.a0; W[j] = s.w; j++;
    }
    this.mesh.geometry.instanceCount = j;
    this.iA.needsUpdate = this.iB.needsUpdate = this.iCol.needsUpdate = this.iW.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// craters and scorch marks: flat on the ground, the oldest given back when the pool is full
class Decals {
  constructor(scene, n) {
    this.n = n; this.i = 0; this.count = 0;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.tex = craterTex();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
  }
  add(x, y, z, r, nrm, rot = 0) {
    const k = this.i; this.i = (this.i + 1) % this.n; this.count = Math.min(this.n, this.count + 1);
    this._q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm || new THREE.Vector3(0, 1, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot));
    this._m.compose(new THREE.Vector3(x, y + 0.04, z), this._q, new THREE.Vector3(r * 2, 1, r * 2));
    this.mesh.setMatrixAt(k, this._m); this.mesh.count = this.count; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}

// ------------------------------------------------------------------ the effects of a battle
export function createFX(scene, o = {}) {
  const tex = sheet();
  const big = o.budget || 1400;
  const glow = new Pool(scene, Math.round(big * 0.35), tex, true, false);
  const smoke = new Pool(scene, big, tex, false, true);
  const streaks = new Streaks(scene, o.streaks || 160);
  const decals = new Decals(scene, o.decals || 260);
  const ground = o.ground || (() => 0), normal = o.normal || (() => null), water = o.water || (() => null);
  glow.ground = smoke.ground = ground;
  const wind = new THREE.Vector3(o.windX ?? 1.2, 0, o.windZ ?? -0.5);
  const burners = [];   // { x, y, z, t, until, rate, acc, big }
  const trails = [];    // a falling aircraft's smoke: { get(), until, acc }
  let seq = 0;
  const h = (i) => { const s = Math.sin((i + seq) * 12.9898) * 43758.5453; return s - Math.floor(s); };   // spread, not chance: positions only

  // a rifle shot: a small flash at the muzzle and a wisp of smoke
  function muzzle(p, dir, power = 0.3) {
    seq++;
    glow.emit(p.x + dir.x * 0.08, p.y + dir.y * 0.08, p.z + dir.z * 0.08, { s0: 0.35 + power * 1.6, s1: 0.5 + power * 2.4, life: 0.05 + power * 0.06, c: [1, 0.86, 0.55], a: 1, peak: 0.01, cell: 2, rot: h(1) * 6 });
    smoke.emit(p.x + dir.x * 0.3, p.y, p.z + dir.z * 0.3, { vx: dir.x * (0.8 + power * 5), vy: 0.3 + power, vz: dir.z * (0.8 + power * 5), drag: 1.4, s0: 0.25 + power, s1: 1.3 + power * 6, life: 1.4 + power * 4, c: [0.78, 0.76, 0.72], a: 0.28 + power * 0.3, peak: 0.1, cell: 0, rot: h(2) * 6, spin: (h(3) - 0.5) * 0.6 });
  }
  // a gun's blast: a long tongue of flame, a ring of smoke and the dust it kicks up
  function blastGun(p, dir, power = 1) {
    seq++;
    for (let i = 0; i < 3; i++) glow.emit(p.x + dir.x * (0.6 + i * 1.1) * power, p.y + dir.y * (0.6 + i), p.z + dir.z * (0.6 + i * 1.1) * power, { s0: 2.2 * power - i * 0.4, s1: 3.2 * power, life: 0.09, c: [1, 0.8, 0.45], a: 1, peak: 0.01, cell: i ? 1 : 2, rot: h(i) * 6 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; smoke.emit(p.x + dir.x * 1.2, p.y, p.z + dir.z * 1.2, { vx: dir.x * 9 * power + Math.cos(a) * 3, vy: 0.6 + Math.sin(a) * 2.2, vz: dir.z * 9 * power + Math.sin(a) * 3, drag: 1.6, s0: 1.2 * power, s1: 7 * power, life: 5 + h(i) * 3, c: [0.72, 0.7, 0.66], a: 0.4, peak: 0.06, cell: 0, rot: h(i + 9) * 6, spin: (h(i + 19) - 0.5) * 0.3 }); }
    const gy = ground(p.x, p.z);
    for (let i = 0; i < 7; i++) { const a = h(i + 30) * Math.PI * 2; smoke.emit(p.x + Math.cos(a) * 1.5, gy + 0.3, p.z + Math.sin(a) * 1.5, { vx: Math.cos(a) * 6 + dir.x * 4, vy: 0.6, vz: Math.sin(a) * 6 + dir.z * 4, drag: 1.8, s0: 1.4, s1: 5.5, life: 3.5, c: [0.55, 0.47, 0.36], a: 0.35, peak: 0.1, cell: 0, rot: h(i + 40) * 6 }); }
  }
  // a shell or bomb bursting: flash, fireball, a column of earth (or water), black smoke, a crater
  function burst(x, z, power = 1, o2 = {}) {
    seq++;
    const gy = ground(x, z), wl = water(x, z), inWater = wl != null && wl > gy + 0.2, y = inWater ? wl : gy;
    glow.emit(x, y + 1.5 * power, z, { s0: 10 * power, s1: 16 * power, life: 0.12, c: [1, 0.9, 0.7], a: 1, peak: 0.01, cell: 2, rot: h(1) * 6 });
    if (inWater) {
      for (let i = 0; i < 26; i++) { const a = h(i) * Math.PI * 2, r = h(i + 50) * 1.6 * power; smoke.emit(x + Math.cos(a) * r, y, z + Math.sin(a) * r, { vx: Math.cos(a) * 2.5, vy: 12 + h(i + 70) * 14 * power, vz: Math.sin(a) * 2.5, g: 9.8, drag: 0.3, s0: 1.2, s1: 3.6 * power, life: 2.6, c: [0.86, 0.9, 0.92], a: 0.75, peak: 0.05, cell: 0, rot: h(i + 90) * 6 }); }
      for (let i = 0; i < 10; i++) smoke.emit(x, y + 0.2, z, { vx: (h(i + 110) - 0.5) * 6, vy: 0.6, vz: (h(i + 130) - 0.5) * 6, drag: 1.2, s0: 2, s1: 9 * power, life: 4, c: [0.88, 0.9, 0.92], a: 0.45, peak: 0.08, cell: 0, rot: h(i + 150) * 6 });
      return;
    }
    for (let i = 0; i < 5; i++) glow.emit(x + (h(i + 5) - 0.5) * 3 * power, y + 1 + h(i + 6) * 3 * power, z + (h(i + 7) - 0.5) * 3 * power, { vy: 3, drag: 2, s0: 3 * power, s1: 7 * power, life: 0.35 + h(i + 8) * 0.25, c: [1, 0.62, 0.28], a: 0.95, peak: 0.05, cell: 1, rot: h(i + 9) * 6 });
    // the earth thrown up: clods that arc and fall
    for (let i = 0; i < 22; i++) { const a = h(i + 20) * Math.PI * 2, sp = 3 + h(i + 21) * 7; smoke.emit(x, y + 0.5, z, { vx: Math.cos(a) * sp * power, vy: 9 + h(i + 22) * 16 * power, vz: Math.sin(a) * sp * power, g: 9.8, drag: 0.15, s0: 0.5, s1: 1.4, life: 1.6 + h(i + 23) * 1.2, c: [0.24, 0.19, 0.13], a: 0.95, peak: 0.02, cell: 3, rot: h(i + 24) * 6 }); }
    // the dirt cloud and the black smoke of the charge, carried off by the wind
    for (let i = 0; i < 9; i++) { const a = h(i + 40) * Math.PI * 2; smoke.emit(x + Math.cos(a) * 1.2, y + 0.8 + h(i + 41) * 4 * power, z + Math.sin(a) * 1.2, { vx: Math.cos(a) * 3, vy: 2.5 + h(i + 42) * 3, vz: Math.sin(a) * 3, drag: 0.9, s0: 3 * power, s1: (10 + h(i + 43) * 8) * power, life: 6 + h(i + 44) * 6, c: i < 4 ? [0.17, 0.16, 0.15] : [0.48, 0.41, 0.32], a: 0.62, peak: 0.05, cell: 0, rot: h(i + 45) * 6, spin: (h(i + 46) - 0.5) * 0.2 }); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; smoke.emit(x, y + 0.4, z, { vx: Math.cos(a) * 9 * power, vy: 0.5, vz: Math.sin(a) * 9 * power, drag: 2.2, s0: 1.5, s1: 6 * power, life: 3.5, c: [0.52, 0.44, 0.33], a: 0.4, peak: 0.08, cell: 0, rot: h(i + 60) * 6 }); }
    if (o2.crater !== false) decals.add(x, gy, z, (1.4 + 1.6 * power) * (0.85 + h(70) * 0.3), normal(x, z), h(71) * 6.28);
  }
  // a bullet striking earth: a little spurt of dust
  function strike(x, z) { seq++; const y = ground(x, z), wl = water(x, z); const wet = wl != null && wl > y + 0.2; smoke.emit(x, (wet ? wl : y) + 0.1, z, { vy: 2.4, drag: 2, s0: 0.25, s1: 1.1, life: 0.9, c: wet ? [0.85, 0.88, 0.9] : [0.5, 0.42, 0.32], a: 0.55, peak: 0.08, cell: 0, rot: h(1) * 6 }); }
  function dust(x, z, k = 1) { seq++; const y = ground(x, z); smoke.emit(x, y + 0.4, z, { vx: (h(1) - 0.5) * 1.5, vy: 0.5, vz: (h(2) - 0.5) * 1.5, drag: 0.8, s0: 1.2 * k, s1: 5 * k, life: 3.5, c: [0.58, 0.5, 0.38], a: 0.22 * k, peak: 0.15, cell: 0, rot: h(3) * 6 }); }
  function burn(x, y, z, secs, big = 1) { burners.push({ x, y, z, until: secs, t: 0, acc: 0, big }); }
  function trail(get, secs) { trails.push({ get, until: secs, t: 0, acc: 0 }); }
  function tracer(a, b, dur, o3) { streaks.add(a, b, dur, o3); }

  function step(dt) {
    if (dt <= 0) { return; }
    for (const b of burners) {
      b.t += dt; if (b.t > b.until) continue;
      const hot = b.t < b.until * 0.55, k = b.big * (hot ? 1 : 0.6);
      b.acc += dt * (hot ? 7 : 3);
      while (b.acc > 1) { b.acc--; seq++;
        if (hot) glow.emit(b.x + (h(1) - 0.5) * 1.2, b.y + 0.4, b.z + (h(2) - 0.5) * 1.2, { vy: 1.8, drag: 0.5, s0: 1.1 * k, s1: 2.2 * k, life: 0.55, c: [1, 0.55, 0.22], a: 0.9, peak: 0.2, cell: 1, rot: h(3) * 6 });
        smoke.emit(b.x + (h(4) - 0.5), b.y + 1.2, b.z + (h(5) - 0.5), { vy: 2.4 + h(6) * 1.5, drag: 0.3, s0: 1.4 * k, s1: 9 * k, life: 9 + h(7) * 5, c: hot ? [0.1, 0.095, 0.09] : [0.3, 0.29, 0.28], a: hot ? 0.55 : 0.35, peak: 0.08, cell: 0, rot: h(8) * 6, spin: (h(9) - 0.5) * 0.15 });
      }
    }
    for (let i = burners.length - 1; i >= 0; i--) if (burners[i].t > burners[i].until) burners.splice(i, 1);
    for (const t of trails) {
      t.t += dt; if (t.t > t.until) continue;
      t.acc += dt * 30;
      const p = t.get(); if (!p) { t.t = t.until + 1; continue; }
      while (t.acc > 1) { t.acc--; seq++; smoke.emit(p.x, p.y, p.z, { vy: 0.4, drag: 0.4, s0: 1.2, s1: 6, life: 7, c: [0.12, 0.11, 0.1], a: 0.5, peak: 0.05, cell: 0, rot: h(1) * 6 }); if (h(2) < 0.4) glow.emit(p.x, p.y, p.z, { s0: 1.4, s1: 2, life: 0.2, c: [1, 0.55, 0.2], a: 0.9, peak: 0.1, cell: 1 }); }
    }
    for (let i = trails.length - 1; i >= 0; i--) if (trails[i].t > trails[i].until) trails.splice(i, 1);
    glow.step(dt, wind); smoke.step(dt, wind); streaks.step(dt);
  }
  function clear() { glow.live = smoke.live = 0; streaks.list.length = 0; burners.length = 0; trails.length = 0; glow.step(0.0001, wind); smoke.step(0.0001, wind); }
  function dispose() { glow.dispose(scene); smoke.dispose(scene); streaks.dispose(scene); decals.dispose(scene); tex.dispose(); }
  return { muzzle, blastGun, burst, strike, dust, burn, trail, tracer, step, clear, dispose, wind, get load() { return glow.live + smoke.live; } };
}
export { clamp };
