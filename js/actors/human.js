// The realistic people: a whole human body, face, clothes and hair from MakeHuman's CC0 data (assets/people, built by
// tools/people/build.py), shaped for each person's look and fitted onto the game's own 25-bone skeleton, so every
// walk, seat, nod, blink and word works as before. Used for the people nearest the camera (detail 0): the player,
// whoever you talk to, the athletes on court and the officials. Everyone further off keeps the lighter sculpted figure.
// Hats, glasses, ribbons, boards, pins and sashes are the sculpted figure's own pieces, moved onto the new body's surface.
import * as THREE from 'three';

export const HUMAN = { ready: false, failed: false, loading: null };
// figures built before the people arrived (the officials at the Ground, a player on court) ask to be told when they do
const WAIT = [];
export function whenHuman(fn) { if (HUMAN.ready) { try { fn(); } catch (e) { console.warn('people', e); } } else if (!HUMAN.failed) WAIT.push(fn); }
let BASE = 'assets/people/', VER = '';
let MAN = null, CORE = null;
const WEAR = new Map();
const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'eyeL', 'eyeR'];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const TA = { f4: Float32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array, i1: Int8Array, u4: Uint32Array };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

async function bin(name) {
  const r = await fetch(BASE + name + (VER ? '?v=' + VER : ''));
  if (!r.ok) throw new Error(name + ' ' + r.status);
  const raw = await r.arrayBuffer(), b = new Uint8Array(raw, 0, 2);
  // a host that serves the file already unpacked hands over the plain bytes
  if (b[0] !== 0x1f || b[1] !== 0x8b) return raw;
  return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function arrs(buf, spec) {
  const o = {};
  for (const [k, [off, dt, shape]] of Object.entries(spec)) o[k] = new TA[dt](buf, off, shape.reduce((a, b) => a * b, 1));
  return o;
}

// fetch the body, its morphs and every wearable's binding (about 3.5 MB compressed); textures come as they are needed
export function loadHuman(base, ver) {
  if (HUMAN.loading) return HUMAN.loading;
  if (base) BASE = base;
  VER = ver || '';
  if (typeof DecompressionStream === 'undefined' || typeof fetch === 'undefined') { HUMAN.failed = true; return (HUMAN.loading = Promise.resolve(false)); }
  HUMAN.loading = (async () => {
    const r = await fetch(BASE + 'human.json' + (VER ? '?v=' + VER : ''));
    MAN = await r.json();
    const A = arrs(await bin('human.bin.gz'), MAN.arrays);
    CORE = { ...A, N: MAN.N, K: MAN.K, face: {} };
    for (const f of MAN.face) CORE.face[f] = { i: A['f:' + f + ':i'], d: A['f:' + f + ':d'], s: MAN.faceScale[f] };
    await Promise.all(Object.keys(MAN.wear).map(async (k) => {
      const w = MAN.wear[k], a = arrs(await bin(w.bin), w.arrays);
      WEAR.set(k, { ...w, ...a, bw: wearWeights(a.refs, a.w, w.n) });
    }));
    HUMAN.ready = true;
    for (const f of WAIT.splice(0)) { try { f(); } catch (e) { console.warn('people', e); } }
    return true;
  })().catch((e) => { HUMAN.failed = true; console.warn('people', e); return false; });
  return HUMAN.loading;
}

// a wearable's skin weights: those of the three body vertices it is bound to, blended by its binding
function wearWeights(refs, w, n) {
  const WI = CORE.WI, WW = CORE.WW, wi = new Uint8Array(n * 4), ww = new Float32Array(n * 4);
  const acc = new Float32Array(25);
  for (let j = 0; j < n; j++) {
    acc.fill(0);
    for (let k = 0; k < 3; k++) {
      const r = refs[j * 3 + k], b = w[j * 3 + k] / 4096; if (b <= 0) continue;
      for (let q = 0; q < 4; q++) acc[WI[r * 4 + q]] += (WW[r * 4 + q] / 255) * b;
    }
    let tot = 0;
    for (let q = 0; q < 4; q++) {
      let bi = 0, bv = -1; for (let i = 0; i < 25; i++) if (acc[i] > bv) { bv = acc[i]; bi = i; }
      wi[j * 4 + q] = bi; ww[j * 4 + q] = Math.max(0, bv); tot += Math.max(0, bv); acc[bi] = -1;
    }
    for (let q = 0; q < 4; q++) ww[j * 4 + q] /= tot || 1;
  }
  return { wi, ww };
}

// ------------------------------------------------------------------ the body for a look
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
const GLOVE = new THREE.Color().setHex(0xf4f4ef);
const lumOf = (hex) => (0.299 * ((hex >> 16) & 255) + 0.587 * ((hex >> 8) & 255) + 0.114 * (hex & 255)) / 255;

// MakeHuman's macro model: weights of its targets for sex, age, muscle, weight and people (all 0..1)
function macroList(gender, age, muscle, weight, race) {
  const G = [1 - gender, gender], old = clamp(age * 2 - 1, 0, 1), A = [1 - old, old];
  const three = (v) => (v < 0.5 ? [1 - v * 2, v * 2, 0] : [0, 2 - v * 2, v * 2 - 1]);
  const Mu = three(muscle), W = three(weight), out = [];
  for (let gi = 0; gi < 2; gi++) for (let ai = 0; ai < 2; ai++) {
    const ga = G[gi] * A[ai]; if (ga <= 0) continue;
    const base = (gi * 2 + ai) * 12;
    for (let m = 0; m < 3; m++) for (let w = 0; w < 3; w++) { const x = ga * Mu[m] * W[w]; if (x > 0) out.push([base + m * 3 + w, x]); }
    for (let r = 0; r < 3; r++) if (race[r] > 0) out.push([base + 9 + r, ga * race[r]]);
  }
  return out;
}

// what a look makes of the body: sex, age, build, people and a face of its own (the same look, the same face)
function bodyParams(L, opts) {
  const key = [L.skin, L.hair, L.eye, L.height, L.build, L.fem, L.faceW, L.jawW, L.browH, L.noseL, L.lipF, L.cheek, L.age].join(',');
  const r = rng(hash(key) ^ (opts.seed | 0) * 7919);
  const fem = !!L.fem, age = clamp(L.age ?? 0.4, 0, 1), bw = clamp(L.build ?? 1, 0.8, 1.3);
  const gender = fem ? 0.04 + r() * 0.14 : 0.84 + r() * 0.16;
  const mAge = 0.52 + age * 0.4;
  const athlete = !!opts.kit && !opts.kit.ref;
  const muscle = clamp((athlete ? 0.72 : 0.5) + (r() - 0.5) * 0.2 + (bw - 1) * 0.4, 0.15, 0.95);
  const weight = clamp((athlete ? 0.42 : 0.5) + (bw - 1) * 1.7 + (r() - 0.5) * 0.12 + (athlete ? 0 : age * 0.08), 0.1, 0.95);
  // people: the skin's depth leans the features one way, and everyone carries some of each
  const t = lumOf(L.skin ?? 0xc8a07a);
  let af = smooth(0.62, 0.36, t) * (0.75 + 0.25 * r()), as = (0.1 + 0.35 * r()) * (1 - Math.abs(t - 0.62) * 1.6), ca = smooth(0.42, 0.7, t) * (0.7 + 0.3 * r());
  af = Math.max(af, 0.04); as = Math.max(as, 0.04); ca = Math.max(ca, 0.04);
  const rs = af + as + ca, race = [af / rs, as / rs, ca / rs];
  const face = [];
  const push = (name, w) => { if (Math.abs(w) > 0.01) face.push([w > 0 ? name + '+' : name + '-', Math.abs(w)]); };
  push('faceW', (L.faceW - 1) / 0.06 * 0.55); push('jawW', (L.jawW - 1) / 0.07 * 0.5); push('browH', (L.browH - 1) / 0.05 * 0.45);
  push('noseL', (L.noseL - 1) / 0.08 * 0.5); push('lipF', (L.lipF - 1) / 0.08 * 0.5); push('cheek', (L.cheek - 1) / 0.05 * 0.45);
  const sym = () => (r() - 0.5) * 2;
  push('noseHump', sym() * (fem ? 0.25 : 0.45)); push('noseW', sym() * 0.35); push('noseTip', sym() * 0.35); push('noseUp', sym() * 0.3);
  push('nostril', sym() * 0.3); push('mouthW', sym() * 0.3); push('chinP', sym() * 0.4); push('chinH', sym() * 0.3);
  push('eyeS', sym() * 0.25); push('lidFold', sym() * 0.3); push('earS', sym() * 0.3);
  const shape = ['oval', 'round', 'square', 'triangular'][(r() * 4) | 0]; face.push([shape, r() * 0.45]);
  if (!fem) face.push(['brow+', r() * 0.35]);
  if (r() < 0.3) face.push(['earW+', r() * 0.4]);
  face.push(['cupid+', r() * 0.35]);
  if (age > 0.35) { face.push(['age+', smooth(0.35, 1, age) * 0.7]); face.push(['laugh+', smooth(0.3, 0.9, age) * 0.5]); face.push(['eyeBag+', smooth(0.4, 1, age) * 0.45]); }
  else face.push(['age-', (0.35 - age) * 0.6]);
  if (weight > 0.6) { face.push(['fat+', (weight - 0.6) * 1.4]); face.push(['neckD+', (weight - 0.6) * 1.2 + smooth(0.6, 1, age) * 0.2]); }
  if (r() < 0.12) face.push(['dimple+', 0.6]);
  const people = race[0] > 0.5 ? 'african' : race[1] > 0.42 ? 'asian' : 'caucasian';
  return { macro: macroList(gender, mAge, muscle, weight, race), face, people, sex: fem ? 'female' : 'male', mAge, r };
}

function morph(par) {
  const { N, K, P0, B, Bs, C } = CORE, n3 = N * 3;
  const P = new Float32Array(P0), c = new Float64Array(K);
  for (const [ti, w] of par.macro) for (let k = 0; k < K; k++) c[k] += w * C[ti * K + k];
  for (let k = 0; k < K; k++) {
    const f = c[k] * Bs[k]; if (Math.abs(f) < 1e-9) continue;
    const o = k * n3;
    for (let i = 0; i < n3; i++) P[i] += f * B[o + i];
  }
  for (const [name, w] of par.face) {
    const F = CORE.face[name]; if (!F || !w) continue;
    const s = w * F.s, I = F.i, D = F.d;
    for (let j = 0; j < I.length; j++) { const v = I[j] * 3; P[v] += s * D[j * 3]; P[v + 1] += s * D[j * 3 + 1]; P[v + 2] += s * D[j * 3 + 2]; }
  }
  return P;
}

// ------------------------------------------------------------------ fitting the body onto the game's skeleton
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const mul3 = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
const app = (A, t, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2] + t[0], A[3] * v[0] + A[4] * v[1] + A[5] * v[2] + t[1], A[6] * v[0] + A[7] * v[1] + A[8] * v[2] + t[2]];
function rotBetween(a, b) {
  const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], s = len(v);
  if (s < 1e-9) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const k = [v[0] / s, v[1] / s, v[2] / s], ang = Math.atan2(s, c), sn = Math.sin(ang), cs = 1 - Math.cos(ang);
  const K = [0, -k[2], k[1], k[2], 0, -k[0], -k[1], k[0], 0], KK = mul3(K, K);
  return [1, 0, 0, 0, 1, 0, 0, 0, 1].map((x, i) => x + sn * K[i] + cs * KK[i]);
}
function lm(P, name) {
  const ix = MAN.landmarks[name]; let x = 0, y = 0, z = 0;
  for (const i of ix) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; }
  return [x / ix.length, y / ix.length, z / ix.length];
}
// one affine transform per bone (3x4, row major) taking the MakeHuman body, as it stands with its arms out, onto the
// game's bind pose: limbs turned and stretched to the game's joints, the torso scaled to its height, the head placed by
// its eyes. Blended by the skin weights, as the game's own skinning blends them.
function fitBones(P, J) {
  const T = new Float64Array(25 * 12);
  const set = (b, A, t) => { const o = BI[b] * 12; for (let r = 0; r < 3; r++) { T[o + r * 4] = A[r * 3]; T[o + r * 4 + 1] = A[r * 3 + 1]; T[o + r * 4 + 2] = A[r * 3 + 2]; T[o + r * 4 + 3] = t[r]; } };
  const tr = (A, m, j) => { const a = app(A, [0, 0, 0], m); return [j[0] - a[0], j[1] - a[1], j[2] - a[2]]; };
  const seg = (m0, m1, j0, j1, g) => {
    const d = nrm(sub(m1, m0)), e = nrm(sub(j1, j0)), s = len(sub(j1, j0)) / Math.max(1e-6, len(sub(m1, m0))), k = s - g;
    const S = [g + k * d[0] * d[0], k * d[0] * d[1], k * d[0] * d[2], k * d[1] * d[0], g + k * d[1] * d[1], k * d[1] * d[2], k * d[2] * d[0], k * d[2] * d[1], g + k * d[2] * d[2]];
    const R = rotBetween(d, e), A = mul3(R, S);
    return { R, A, t: tr(A, m0, j0) };
  };
  const mG = lm(P, 'ground'), mPel = lm(P, 'pelvis'), mNeck = lm(P, 'neck'), mHead = lm(P, 'head'), mEL = lm(P, 'l-eye'), mER = lm(P, 'r-eye');
  const g = J.neck[1] / (mNeck[1] - mG[1]);
  const sy = (J.neck[1] - J.hips[1]) / (mNeck[1] - mPel[1]);
  const At = [g, 0, 0, 0, sy, 0, 0, 0, g], tt = tr(At, mPel, J.hips);
  for (const b of ['root', 'hips', 'spine', 'chest']) set(b, At, tt);
  const gh = len(sub(J.eyeL, J.eyeR)) / len(sub(mEL, mER));
  const Ah = [gh, 0, 0, 0, gh, 0, 0, 0, gh], th = tr(Ah, mid(mEL, mER), mid(J.eyeL, J.eyeR));
  set('head', Ah, th); set('jaw', Ah, th);
  for (const [s, m] of [['L', mEL], ['R', mER]]) {
    const p = app(Ah, th, m), j = J['eye' + s], t2 = [th[0] + j[0] - p[0], th[1] + j[1] - p[1], th[2] + j[2] - p[2]];
    set('eye' + s, Ah, t2); set('lid' + s, Ah, t2);
  }
  const nk = seg(mNeck, mHead, J.neck, app(Ah, th, mHead), g); set('neck', nk.A, nk.t);
  for (const [s, l] of [['L', 'l'], ['R', 'r']]) {
    const mClav = lm(P, l + '-clavicle'), mSho = lm(P, l + '-shoulder'), mElb = lm(P, l + '-elbow'), mHand = lm(P, l + '-hand');
    const sx = clamp((J['upperArm' + s][0] - J['clav' + s][0]) / (mSho[0] - mClav[0]), 0.6, 1.6);
    const Ac = [sx, 0, 0, 0, g, 0, 0, 0, g]; set('clav' + s, Ac, tr(Ac, mSho, J['upperArm' + s]));
    const ua = seg(mSho, mElb, J['upperArm' + s], J['foreArm' + s], g); set('upperArm' + s, ua.A, ua.t);
    const fa = seg(mElb, mHand, J['foreArm' + s], J['hand' + s], g); set('foreArm' + s, fa.A, fa.t);
    const Ahd = fa.R.map((x) => x * g); set('hand' + s, Ahd, tr(Ahd, mHand, J['hand' + s]));
    const mUp = lm(P, l + '-upper-leg'), mKnee = lm(P, l + '-knee'), mAnk = lm(P, l + '-ankle');
    const th_ = seg(mUp, mKnee, J['thigh' + s], J['shin' + s], g); set('thigh' + s, th_.A, th_.t);
    const sh = seg(mKnee, mAnk, J['shin' + s], J['foot' + s], g); set('shin' + s, sh.A, sh.t);
    const sF = clamp(J['foot' + s][1] / Math.max(0.03, mAnk[1] - mG[1]), 0.85, 1.3), Af = [g, 0, 0, 0, sF, 0, 0, 0, g];
    set('foot' + s, Af, tr(Af, mAnk, J['foot' + s]));
  }
  return T;
}
function skinInto(T, src, wi, ww, n, out, sc) {
  for (let j = 0; j < n; j++) {
    const x = src[j * 3], y = src[j * 3 + 1], z = src[j * 3 + 2];
    let X = 0, Y = 0, Z = 0;
    for (let k = 0; k < 4; k++) {
      const w = ww[j * 4 + k]; if (!w) continue;
      const b = wi[j * 4 + k] * 12;
      X += w * (T[b] * x + T[b + 1] * y + T[b + 2] * z + T[b + 3]);
      Y += w * (T[b + 4] * x + T[b + 5] * y + T[b + 6] * z + T[b + 7]);
      Z += w * (T[b + 8] * x + T[b + 9] * y + T[b + 10] * z + T[b + 11]);
    }
    out[j * 3] = X * sc; out[j * 3 + 1] = Y * sc; out[j * 3 + 2] = Z * sc;
  }
}
// a wearable on the shaped body, before fitting: each vertex from its three body vertices and its offset
function wearOn(W, P) {
  const n = W.n, G = new Float32Array(n * 3), s = [0, 0, 0];
  ['x', 'y', 'z'].forEach((ax, i) => { const [v1, v2, den, signed] = W.scale[ax]; const d = P[v1 * 3 + i] - P[v2 * 3 + i]; s[i] = (signed ? d : Math.abs(d)) / den; });
  const R = W.refs, Wt = W.w, O = W.off;
  for (let j = 0; j < n; j++) {
    const r0 = R[j * 3] * 3, r1 = R[j * 3 + 1] * 3, r2 = R[j * 3 + 2] * 3, w0 = Wt[j * 3] / 4096, w1 = Wt[j * 3 + 1] / 4096, w2 = Wt[j * 3 + 2] / 4096;
    for (let i = 0; i < 3; i++) G[j * 3 + i] = w0 * P[r0 + i] + w1 * P[r1 + i] + w2 * P[r2 + i] + O[j * 3 + i] * 1e-5 * s[i];
  }
  return G;
}
function weldNormals(pos, nsrc, rv, tris, keep) {
  const acc = new Float32Array(nsrc * 3);
  for (let t = 0; t < tris.length; t += 3) {
    if (keep && !keep[t / 3]) continue;
    const a = rv[tris[t]] * 3, b = rv[tris[t + 1]] * 3, c = rv[tris[t + 2]] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { acc[o] += nx; acc[o + 1] += ny; acc[o + 2] += nz; }
  }
  for (let i = 0; i < nsrc; i++) { const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]) || 1; acc[i * 3] /= l; acc[i * 3 + 1] /= l; acc[i * 3 + 2] /= l; }
  return acc;
}

// ------------------------------------------------------------------ materials (shared by everyone who wears the same thing)
const TEXC = new Map(), MATS = new Map();
let ENV = null;
const blank = (a) => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = `rgba(181,181,181,${a})`; x.fillRect(0, 0, 1, 1); return c; };
let BLANK = null, CLEAR = null;
function tex(name, alpha = false) {
  if (TEXC.has(name)) return TEXC.get(name);
  BLANK ||= blank(1); CLEAR ||= blank(0);
  const t = new THREE.Texture(alpha ? CLEAR : BLANK);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  if (name === 'blouse.webp') { TEXC.set(name, t); return t; } // JAP-105: plain neutral cloth texture instead of striped blouse sheet
  const img = new Image(); img.decoding = 'async';
  img.onload = () => { t.dispose(); t.image = img; t.needsUpdate = true; };
  img.onerror = () => console.warn('people texture', name);
  img.src = BASE + name + (VER ? '?v=' + VER : '');
  TEXC.set(name, t); return t;
}
// The shader pieces every kind shares: a texture of light and shade (the square root of half the ratio) times the vertex
// colour, and the portrait key light the sculpted people have, so both stand in the same light.
const KEY_FRAG = (skinExpr, clothExpr) => `#include <lights_fragment_end>
{ float isSk = ${skinExpr}, isCl = ${clothExpr};
  float nl = dot(normal, uKeyDir); float wrapK = mix(saturate(nl), saturate((nl + 0.4) / 1.4), isSk);
  vec3 keyC = vec3(1.0, 0.93, 0.84) * uKeyI;
  reflectedLight.indirectDiffuse *= 1.0 - 0.42 * uKeyI;
  reflectedLight.directDiffuse += diffuseColor.rgb * diffuseColor.rgb * keyC * wrapK * 1.6 + diffuseColor.rgb * keyC * wrapK * 0.35;
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.6, 0.18, 0.1) * isSk * uKeyI * 0.22 * smoothstep(0.0, 0.25, wrapK) * (1.0 - smoothstep(0.25, 0.6, wrapK));
  float fr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.06, 0.985, 0.95), isSk) * (1.0 + isSk * 0.3 * fr + isCl * 0.6 * fr);
  reflectedLight.directDiffuse *= 1.0 + isCl * 0.35 * fr;
  float spk = pow(saturate(dot(normal, ((uKeyDir + geometryViewDir) / max(length(uKeyDir + geometryViewDir), 1e-5)))), mix(10.0, 26.0, isSk)) * (isSk * 0.08);
  reflectedLight.directSpecular += keyC * spk; }`;
function mat(kind, key, build) {
  const k = kind + ':' + key;
  if (MATS.has(k)) return MATS.get(k);
  const m = build(); m.name = 'people:' + k; MATS.set(k, m);
  // each kit carries its own painted sheet (2 MB on the card): past two dozen, the oldest sheet is let go from the card
  // (a player still wearing it has it sent up again when next drawn)
  if (kind === 'kit') { const kits = [...MATS.keys()].filter((x) => x.startsWith('kit:')); if (kits.length > 96) { const old = MATS.get(kits[0]); MATS.delete(kits[0]); old?.userData?.uni?.uKit?.value?.dispose?.(); } }
  return m;
}
function baseMat(opts, kind, frag, vert = '', head = '') {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uKeyI = ENV.CHAR_LIGHT.uKeyI; sh.uniforms.uKeyDir = ENV.CHAR_LIGHT.uKeyDir;
    for (const [n, u] of Object.entries(m.userData.uni || {})) sh.uniforms[n] = u;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (vert.split('|')[0] || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (vert.split('|')[1] || ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uKeyI; uniform vec3 uKeyDir;\n' + head)
      .replace('#include <map_fragment>', frag).replace('#include <color_fragment>', '')
      .replace('#include <lights_fragment_end>', KEY_FRAG(kind === 'skin' ? '(1.0 - vMix)' : '0.0', kind === 'skin' ? 'vMix' : kind === 'cloth' || kind === 'kit' ? '1.0' : '0.0'));
  };
  // JAP-64: Direct3D/ANGLE guard. A NaN or Inf anywhere in the lit colour (degenerate triangles, zero-length half vectors,
  // uninitialized varyings under stadium lights) is replaced by the surface's own colour instead of spreading as a black box.
  const prevOBC = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prevOBC.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  if (!(gl_FragColor.r == gl_FragColor.r) || !(gl_FragColor.g == gl_FragColor.g) || !(gl_FragColor.b == gl_FragColor.b) || abs(gl_FragColor.r) > 1e6 || abs(gl_FragColor.g) > 1e6 || abs(gl_FragColor.b) > 1e6) gl_FragColor = vec4(diffuseColor.rgb, gl_FragColor.a);'); };
  m.customProgramCacheKey = () => 'people-' + kind + '2';
  return m;
}
function skinMat(name) {
  return mat('skin', name, () => {
    const m = baseMat({ map: tex(name), roughness: 0.52 }, 'skin', `
vec3 rt = texture2D(map, vMapUv).rgb; rt = rt * rt * 2.0;
vec3 col = vColor * rt;
// JAP-74: beards and the faint beard shadow are off for everyone: the harsh blocky noise (floor(vMapUv * 1800 x 640))
// and the grey-blue shadow it drew on the jaw are no longer applied, so every face keeps its clean skin tone.
float bm = texture2D(uBeard, vMapUv).r * 0.0 + vBeard.x * 0.0 + vBeard.y * 0.0;
// socks: knitted cloth in the second colour (the legs carry no beard)
float wv = 0.9 + 0.1 * fract(sin(dot(floor(vMapUv * vec2(700.0, 1800.0)), vec2(31.7, 17.3))) * 917.1);
col = mix(col, vTint2 * wv * mix(1.0, rt.g, 0.5), vMix);
diffuseColor.rgb *= col;`, 'attribute vec3 aTint2; attribute vec2 aBeard; attribute float aMix; varying vec3 vTint2; varying vec2 vBeard; varying float vMix;|vTint2 = aTint2; vBeard = aBeard; vMix = aMix;',
    'uniform sampler2D uBeard; varying vec3 vTint2; varying vec2 vBeard; varying float vMix;');
    m.userData.uni = { uBeard: { value: tex(MAN.beard) } };
    return m;
  });
}
function plainMat(kind, name, opts = {}) {
  return mat(kind, name, () => baseMat({ map: tex(name, !!opts.alpha), roughness: opts.rough ?? 0.8, side: opts.side ?? THREE.FrontSide, alphaTest: opts.alpha ? opts.alphaTest ?? 0.45 : 0 }, kind, `
vec4 tx = texture2D(map, vMapUv); vec3 rt = tx.rgb * tx.rgb * 2.0;
diffuseColor.rgb *= vColor * rt;${opts.alpha ? ' diffuseColor.a *= tx.a;' : ''}`));
}
function eyeMat() {
  return mat('eye', 'eyes', () => baseMat({ map: tex(MAN.wear.eyes.tex), roughness: 0.14 }, 'eye', `
vec4 tx = texture2D(map, vMapUv); float d = tx.r * tx.r * 2.0, ir = tx.g * tx.g;
// Subtle warm-ivory sclera with faint corner vascular tint (never stark pure white)
float corner = smoothstep(0.32, 0.85, abs(vEyeN.x));
vec3 sclera = mix(vec3(0.91, 0.885, 0.845), vec3(0.89, 0.78, 0.75), corner * 0.38) * d;
// Iris depth + darker limbal ring at the iris outer boundary
float limbal = smoothstep(0.05, 0.36, ir) * (1.0 - smoothstep(0.46, 0.92, ir));
vec3 irisCol = vColor * d * mix(1.22, 0.56, limbal * 0.85);
// Soft upper-eyelid ambient shadow + faint lower-lid occlusion so the eye sits inside the socket
float lidShadow = (1.0 - 0.36 * smoothstep(0.14, 0.68, vEyeN.y)) * (1.0 - 0.12 * smoothstep(-0.34, -0.78, vEyeN.y));
diffuseColor.rgb *= mix(sclera, irisCol, ir) * lidShadow;`,
  'varying vec3 vEyeN;|vEyeN = normalize(normal);', 'varying vec3 vEyeN;'));
}
function corneaMat() {
  return mat('cornea', 'c', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.015, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uKeyI = ENV.CHAR_LIGHT.uKeyI; sh.uniforms.uKeyDir = ENV.CHAR_LIGHT.uKeyDir;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCorN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorN = normalize(normal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uKeyI; uniform vec3 uKeyDir; varying vec3 vCorN;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec3 hKey = normalize(uKeyDir + geometryViewDir + vec3(1e-5));
float cSp = pow(saturate(dot(normal, hKey)), 220.0) * uKeyI * 3.2;
// Soft secondary sky/window catchlight from upper-front-left so eyes always carry living wetness
vec3 fillDir = normalize(vec3(-0.35, 0.62, 0.70));
vec3 hFill = normalize(fillDir + geometryViewDir + vec3(1e-5));
float cFill = pow(saturate(dot(normal, hFill)), 95.0) * 0.72;
// Subtle tear-line meniscus sheen along the lower eyelid rim
float tearLine = smoothstep(-0.20, -0.48, vCorN.y) * (1.0 - smoothstep(-0.48, -0.74, vCorN.y)) * pow(saturate(dot(normal, hFill)), 18.0) * 0.32;
float cFr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.5);
reflectedLight.directSpecular += vec3(1.0, 0.97, 0.92) * (cSp + tearLine) + vec3(0.90, 0.95, 1.0) * cFill;`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = clamp(diffuseColor.a + cSp * 0.95 + cFill * 0.65 + tearLine * 0.7 + cFr * 0.14 + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.22)), 0.0, 1.0);');
    };
    m.customProgramCacheKey = () => 'people-cornea3';
    return m;
  });
}
function hairMat(name) {
  return mat('hair', name, () => {
    const m = baseMat({ map: tex(name, true), roughness: 0.46, side: THREE.DoubleSide, alphaTest: 0.38, alphaToCoverage: true }, 'hair', `
vec4 tx = texture2D(map, vMapUv); vec3 rt = tx.rgb * tx.rgb * 2.0;
// Soften hairline edges via screen-space derivative without letting dark alpha-fringe texels speckle
float fw = max(fwidth(tx.a), 0.02);
float softA = smoothstep(0.38 - fw * 0.75, 0.56 + fw * 0.75, tx.a);
float edgeLift = smoothstep(0.68, 0.38, tx.a) * 0.35;
rt = mix(rt, max(rt, vec3(0.55)), edgeLift);
diffuseColor.rgb *= vColor * rt;
diffuseColor.a *= softA;`);
    m.customProgramCacheKey = () => 'people-hair4';
    return m;
  });
}
function clothMat(name, rough = 0.82) {
  return mat('cloth', name + '|' + rough, () => {
    const m = baseMat({ map: tex(name, false), roughness: rough, side: THREE.FrontSide }, 'cloth', `
vec4 tx = texture2D(map, vMapUv); vec3 rt = tx.rgb * tx.rgb * 2.0;
vec3 baseCol = vColor;
float pid = floor(vPat.x + 0.5);
float pStr = vPat.y;
if (pid > 0.5 && pStr > 0.001) {
  float m = 0.0;
  if (pid < 1.5) {
    // 1: diagonal regimental tie stripes
    m = smoothstep(0.55, 0.72, 0.5 + 0.5 * sin((vMapUv.x * 1.15 + vMapUv.y * 1.35) * 145.0));
  } else if (pid < 2.5) {
    // 2: fine micro pin-dots on tie
    vec2 cell = fract(vMapUv * vec2(85.0, 85.0)) - 0.5;
    m = 1.0 - smoothstep(0.14, 0.24, length(cell));
  } else if (pid < 3.5) {
    // 3: woven twill / herringbone tie texture
    float h1 = sin((vMapUv.x + vMapUv.y) * 240.0);
    float h2 = sin((vMapUv.x - vMapUv.y) * 240.0);
    float band = step(0.0, sin(vMapUv.x * 70.0));
    m = 0.5 + 0.5 * mix(h1, h2, band);
  } else if (pid < 4.5) {
    // 4: wide club stripes on tie
    m = smoothstep(0.35, 0.55, 0.5 + 0.5 * sin((vMapUv.x * 0.9 - vMapUv.y * 1.1) * 72.0));
  } else if (pid < 5.5) {
    // 5: fine tailored vertical suit pinstripe
    m = smoothstep(0.88, 0.97, 0.5 + 0.5 * sin(vMapUv.x * 520.0));
  } else {
    // 6: subtle tweed / heather fabric weave
    float tw = fract(sin(dot(floor(vMapUv * vec2(420.0, 420.0)), vec2(12.9898, 78.233))) * 43758.5453);
    m = smoothstep(0.35, 0.75, tw);
  }
  baseCol = mix(baseCol, vTint2, m * pStr);
}
diffuseColor.rgb *= baseCol * rt;`,
    'attribute vec3 aTint2; attribute vec2 aBeard; varying vec3 vTint2; varying vec2 vPat;|vTint2 = aTint2; vPat = aBeard;',
    'varying vec3 vTint2; varying vec2 vPat;');
    m.customProgramCacheKey = () => 'people-cloth3';
    return m;
  });
}
function teethMat(name) {
  return mat('teeth', name, () => { const m = new THREE.MeshStandardMaterial({ map: tex(name), roughness: 0.35, color: 0xc8c2b8 }); m.map.colorSpace = THREE.SRGBColorSpace; return m; });
}
// a club's kit, painted across the front and back of the shirt from where each point sits on the body
function kitMat(kitInfo) {
  const { kit, name, num, ref } = kitInfo;
  const key = (kit.key || kit.base) + '|' + name + '|' + num + '|' + (ref ? 1 : 0) + '|' + (kitInfo.layout || '') + '|' + (kitInfo.top || '');
  return mat('kit', key, () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
    // a sport's own cut of the sheet (game/jerseys.js paintKit: the wordmark, the crest, the numbers where that game wears
    // them), or the plain club shirt below
    if (kitInfo.paint) { kitInfo.paint(x, kitInfo); const kt = new THREE.CanvasTexture(c); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 4; return kitShader(kitInfo, kt); }
    const hexs = (v) => (typeof v === 'string' ? v : '#' + (v ?? 0x888888).toString(16).padStart(6, '0'));
    const base = hexs(kit.base), second = hexs(kit.second || '#f3efe4'), trim = hexs(kit.trim || second);
    const L = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    const ink = L(base) > 0.6 ? '#14181f' : '#fbf8f0';
    x.fillStyle = base; x.fillRect(0, 0, 1024, 512);
    const pat = (ox) => {
      x.save(); x.beginPath(); x.rect(ox, 0, 512, 512); x.clip(); x.fillStyle = second;
      const p = ref ? 'stripes' : kit.pattern;
      if (p === 'stripes') for (let i = 0; i < 12; i++) x.fillRect(ox + i * 44 + 10, 0, ref ? 22 : 18, 512);
      else if (p === 'hoop') x.fillRect(ox, 200, 512, 70);
      else if (p === 'sash') { x.translate(ox + 256, 256); x.rotate(-0.75); x.fillRect(-420, -40, 840, 80); }
      else if (p === 'halves') x.fillRect(ox + 256, 0, 256, 512);
      else if (p === 'sleeves') { x.fillRect(ox, 0, 70, 512); x.fillRect(ox + 442, 0, 70, 512); }
      else if (p === 'admiral5') { x.fillRect(ox, 140, 512, 18); x.fillRect(ox, 170, 512, 8); }
      x.restore();
      x.fillStyle = trim; x.fillRect(ox, 0, 512, 12);
    };
    pat(0); pat(512);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (!ref) {
      // front: the club's mark over the heart and the number in the middle; back: the name over a large number
      x.fillStyle = trim; x.font = '900 30px Georgia, serif'; x.fillText(String(kit.short || '').slice(0, 10), 330, 120);
      x.lineWidth = 7; x.strokeStyle = trim; x.font = '900 150px Arial, sans-serif'; x.strokeText(String(num), 256, 300); x.fillStyle = ink; x.fillText(String(num), 256, 300);
      const last = String(name || '').trim().split(/\s+/).pop().toUpperCase().slice(0, 12);
      x.fillStyle = ink; x.font = '900 40px Arial, sans-serif'; x.fillText(last, 768, 130);
      x.lineWidth = 8; x.strokeStyle = trim; x.font = '900 190px Arial, sans-serif'; x.strokeText(String(num), 768, 310); x.fillStyle = ink; x.fillText(String(num), 768, 310);
    } else { x.fillStyle = '#14181f'; x.font = '900 34px Arial, sans-serif'; x.fillText('REFEREE', 768, 120); }
    const kt = new THREE.CanvasTexture(c); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 4;
    return kitShader(kitInfo, kt);
  });
}
function kitShader(kitInfo, kt) {
    const m = baseMat({ map: tex(MAN.wear[kitInfo.top].tex), roughness: 0.72 }, 'kit', `
vec4 tx = texture2D(map, vMapUv); vec3 rt = tx.rgb * tx.rgb * 2.0;
// front or back by which way the surface faced at rest; sleeves take the edge of the sheet
float fr = step(0.0, vKitN.z);
vec2 kp = vec2(clamp(vKitP.x / 0.46, -0.5, 0.5), clamp(vKitP.y, 0.0, 1.0));
vec2 kuv = vec2(mix(0.75 - kp.x * 0.5, 0.25 + kp.x * 0.5, fr), kp.y);
vec3 kc = texture2D(uKit, kuv).rgb;
diffuseColor.rgb *= kc * rt;`, 'attribute vec3 aRest; attribute vec3 aRestN; varying vec3 vKitP; varying vec3 vKitN;|vKitP = aRest; vKitN = aRestN;', 'uniform sampler2D uKit; varying vec3 vKitP; varying vec3 vKitN;');
    m.userData.uni = { uKit: { value: kt } };
    return m;
}

export function kitMaterialFor(kitInfo, top = 'tee') { return MAN ? kitMat({ ...kitInfo, top }) : null; }

// A kit's shirt hangs over the top of the shorts, but the waistband of the shorts stands out further than a close shirt
// and shows through it in dark scraps along the hem. The shirt's surface, mapped round the body; then whatever of the
// shorts is above the hem and reaches through it is drawn back 4 mm inside the cloth (that part is hidden under it).
function shirtShell(W, pos, lo, hi) {
  const cyl = new Cyl([0, 0, 0], [0, 1, 0], lo - 0.01, hi + 0.01, Math.max(8, Math.ceil((hi - lo) / 0.015)), 72);
  const idx = new Uint32Array(W.t.length); for (let k = 0; k < W.t.length; k++) idx[k] = W.rv[W.t[k]];
  cyl.tris(pos, idx, 0, idx.length);
  cyl.hem = lo;
  return cyl;
}
// band: a strip below the hem where the cloth eases in to the hem's own girth, so the shirt's edge lies over it (the
// kit's trousers, belted at the waist under the jersey)
function tuckUnder(cyl, pos, n, sc, band = 0) {
  const gap = 0.004 * sc, top = cyl.hem + 0.002 * sc;
  for (let v = 0; v < n; v++) {
    const o = v * 3, y = pos[o + 1]; if (y < top - band) continue;
    const below = y < top, w = below ? 1 - (top - y) / band : 1;
    const [t, a, r, q] = cyl.coords(pos[o], below ? top + 0.001 * sc : y, pos[o + 2]), R = cyl.at(t, a);
    if (R <= 0 || r < 1e-4 || r <= R - gap) continue;
    const f = 1 + (Math.max(0, R - gap) / r - 1) * w;
    pos[o] = cyl.o[0] + q[0] * f; pos[o + 2] = cyl.o[2] + q[2] * f;
  }
}

// ------------------------------------------------------------------ what each look wears
// JAP-68: look[29] 5 = Chief Justice ceremonial robe, 6 = Associate Justice robe (look[34] = seniority 1..3 on the bench)
export const isRobe = (u) => u === 5 || u === 6;
const ROBE_BLACK = 0x121214;
const UNI = { 1: { coat: 0xf5f4ee, trou: 0xf5f4ee }, 2: { coat: 0x111a33, trou: 0x111a33 }, 3: { coat: 0x141d38, trou: 0x141d38 }, 4: { coat: 0x7f131b, trou: 0x1d1a1c },   // JAP-83: Republic Army Dress Uniform, crimson tunic and dark dress trousers
  11: { coat: 0x565a38, trou: 0x565a38 },   // JAP-83: Army Fatigues
  // the academies' orders of dress (rig.js UNIFORM_RIG): 7 the College's full dress, 8 drill order
  7: { coat: 0x7a1a24, trou: 0x182132 }, 8: { coat: 0x5d5c3e, trou: 0x5d5c3e } };
// the gloved, closed-coat uniforms: the dress uniforms and the College's full dress (drill order is worn bare-handed,
// and so are the working blues a midshipman drills in: look[29] 3 on a cadet's service record, look[33] 20)
export const gloved = (u, svc = 0) => ((u >= 1 && u <= 4) || u === 7 || u === 10) && !(u === 3 && svc === 20);
const LEATHER = new THREE.Color().setHex(0x2e231c);   // brown leather gloves with a greatcoat (look[29] 10)
// the uniforms worn with a cover on the head: the peaked caps, and drill order's field cap
const covered = (L) => (((L.uniform >= 1 && L.uniform <= 4) || L.uniform === 7 || L.uniform === 8 || L.uniform === 10 || L.uniform === 11) || L.hat === 1) && !L.bare;
function outfit(L, opts, r) {
  const fem = !!L.fem, out = [], col = (h) => new THREE.Color().setHex(h);
  const shoeC = r() < 0.5 ? 0x15110e : 0x2b1b12;
  const att = opts.attire || null;
  const fallbackTies = [0x7a2330, 0x1d3152, 0x244636, 0x363b42, 0x8a4326, 0x1e545c, 0x4c5434, 0x2d4a68];
  const tie = ({ 1: 0x2b2a1e, 2: 0x101014, 3: 0x1d2a3e }[Math.floor((L.svc | 0) / 10)]) ?? att?.tie ?? opts.tie ?? fallbackTies[Math.floor(r() * fallbackTies.length)];
  if (opts.kit) {
    const k = opts.kit.kit, hx = (v) => (typeof v === 'string' ? parseInt(v.slice(1), 16) : v ?? 0x888888);
    const top = opts.kit.top || (fem ? 'ftee' : 'tee');   // (hockey's long-sleeved sweater: kit.top 'sweater')
    out.push({ key: top, kit: true, sleeveless: !!opts.kit.sleeveless, cols: { 0: col(0xffffff) } });
    // the games played in trousers (football, baseball, hockey) take the skinned trousers, which bend at the knee with the leg
    // (knee: the court's long shorts, the same trousers cut off at the knee)
    if (opts.kit.pants !== undefined) out.push({ key: 'pants', knee: !!opts.kit.knee, tuck: true, cols: { 3: col(hx(opts.kit.pants)) } });
    else out.push({ key: 'shorts', cols: { 3: col(hx(k.shorts ?? k.second ?? 0x1a1d24)) } });
    out.push({ key: 'trainers', cols: { 5: col(0xf1f0ec), 6: col(0xd9d6cf) } });
    return { parts: out, top, socks: col(hx(k.socks ?? k.base)) };
  }
  // 10, the greatcoat: the service's greatcoat cloth over its service dress trousers (rig.js greatcoatRig)
  let U = L.uniform === 10 ? { coat: L.suit, trou: L.trou ?? L.suit } : UNI[L.uniform];
  if (U && L.uniform === 4 && !((L.armyRank | 0) === 30 || (L.armyRank | 0) === 20 || (!(L.armyRank | 0) && L.eggs))) U = { ...U, coat: 0x1f2a44 };   // JAP-105: crimson Royal Dress is the Sovereign's alone
  if (L.uniform === 9) {
    // PT kit: a white vest over shorts in the academy's colour, white socks and trainers
    const top = fem ? 'ftee' : 'tee';
    out.push({ key: top, shell: true, cols: { 0: col(0xf2f1ea) } });
    out.push({ key: 'shorts', cols: { 3: col(L.trou ?? 0x7a1a24) } });
    out.push({ key: 'trainers', cols: { 5: col(0xf1f0ec), 6: col(0xd9d6cf) } });
    return { parts: out, top, socks: col(0xd9d6cd), sockTop: 0.2 };
  }
  if (isRobe(L.uniform)) {
    // JAP-68: a judicial robe is worn over a closed dark suit; the robe itself is built over it (judicialRobe)
    out.push({ key: fem ? 'fsuit' : 'suit', cols: { 0: col(ROBE_BLACK), 1: col(ROBE_BLACK), 2: col(ROBE_BLACK), 3: col(ROBE_BLACK) } });
  } else if (U) {
    // JAP-64: the realistic suit's shirt front and tie show in its open lapels; a dress uniform is a closed tunic, so
    // they take the coat's own cloth (the enlisted jumper keeps its dark flap)
    const front = L.uniform === 3 ? 0x141d38 : U.coat;
    out.push({ key: 'suit', cols: { 0: col(U.coat), 1: col(front), 2: col(front), 3: col(U.trou) } });
  } else if (fem) {
    const shirt = col(L.shirt), suit = col(L.suit), skirt = col(L.trou ?? L.suit);
    const sq = L.svc || att?.noPocketSquare ? suit : (att?.pocketSquare ? col(att.pocketSquare) : null);
    const pat = !L.svc && att ? { fabricPattern: att.fabricPattern, fabricAccent: col(att.fabricAccent), tiePattern: att.tiePattern, tieAccent: col(att.tieAccent) } : null;
    if (L.wear === 'trouser_suit') out.push({ key: 'ftrouser', sq, pat, tieFix: !!L.svc, cols: { 0: suit, 1: shirt, 2: col(tie), 3: col(L.trou ?? L.suit) } });
    else if (L.wear === 'skirt_suit') out.push({ key: 'fsuit', sq, pat, tieFix: !!L.svc, cols: { 0: suit, 1: shirt, 2: col(tie), 3: skirt } });
    else out.push({ key: 'blouse', pat, cols: { 0: shirt, 3: skirt } });
  } else {
    const shirt = col(L.shirt), suit = col(L.suit), trou = col(L.trou ?? L.suit);
    const sq = L.svc || att?.noPocketSquare ? suit : (att?.pocketSquare ? col(att.pocketSquare) : null);
    const pat = !L.svc && att ? { fabricPattern: att.fabricPattern, fabricAccent: col(att.fabricAccent), tiePattern: L.wear === 'suit_open' ? 0 : att.tiePattern, tieAccent: col(att.tieAccent) } : null;
    if (L.wear === 'shirt_sleeves' || L.wear === 'shirt_vest') out.push({ key: 'shirt', pat, cols: { 0: shirt, 3: trou } });
    else if (L.wear === 'jumper') { out.push({ key: 'sweater', pat, cols: { 0: suit } }); out.push({ key: 'pants', cols: { 3: trou } }); }
    else out.push({ key: 'suit', sq, pat, tieFix: (!!L.svc || !!(att && L.wear !== 'suit_open')) && L.wear !== 'suit_open', cols: { 0: suit, 1: shirt, 2: L.wear === 'suit_open' ? shirt : col(tie), 3: trou } });
  }
  out.push({ key: 'shoes', cols: L.uniform === 4 ? { 5: col(0x0b0a0a), 6: col(0x050505) } : L.uniform === 11 ? { 5: col(0x6b5a3e), 6: col(0x2a2418) } : { 5: col(shoeC), 6: col(0x0e0c0b) } });   // JAP-83: polished black dress shoes, tan combat boots
  return { parts: out };
}
function hairFor(L, r) {
  const st = L.style ?? 1;
  // only cuts that leave both eyes clear: the bobs, the braid and short03 carry a fringe that hangs over one eye
  const k = r();
  if (L.fem) return [k < 0.5 ? 'h_short04' : 'h_long01', k < 0.5 ? 'h_ponytail01' : 'h_long01', 'h_ponytail01', 'h_short04', 'h_long01', 'h_afro01', 'h_long01'][st] || 'h_long01';
  return ['h_short02', 'h_short04', 'h_short01', k < 0.5 ? 'h_short02' : 'h_short04', 'h_long01', 'h_afro01', 'h_short01'][st] || 'h_short02';
}

// ------------------------------------------------------------------ the procedural figure's own pieces, moved onto the new body
// A cylinder of depth maps round an axis: the outermost surface at each height and angle. The difference between the
// two bodies' maps moves a piece (a ribbon, a button, a board) by just as much as the new surface stands proud or sunk.
class Cyl {
  constructor(o, d, t0, t1, nT, nA) { this.o = o; this.d = nrm(d); this.t0 = t0; this.t1 = t1; this.nT = nT; this.nA = nA; this.R = new Float32Array(nT * nA).fill(-1);
    const up = Math.abs(this.d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], a = nrm([up[1] * this.d[2] - up[2] * this.d[1], up[2] * this.d[0] - up[0] * this.d[2], up[0] * this.d[1] - up[1] * this.d[0]]);
    this.e1 = a; this.e2 = [this.d[1] * a[2] - this.d[2] * a[1], this.d[2] * a[0] - this.d[0] * a[2], this.d[0] * a[1] - this.d[1] * a[0]]; }
  coords(x, y, z) { const p = [x - this.o[0], y - this.o[1], z - this.o[2]], t = p[0] * this.d[0] + p[1] * this.d[1] + p[2] * this.d[2];
    const q = [p[0] - t * this.d[0], p[1] - t * this.d[1], p[2] - t * this.d[2]], u = q[0] * this.e1[0] + q[1] * this.e1[1] + q[2] * this.e1[2], v = q[0] * this.e2[0] + q[1] * this.e2[1] + q[2] * this.e2[2];
    return [t, Math.atan2(v, u), Math.hypot(u, v), q]; }
  add(x, y, z) { const [t, a, r] = this.coords(x, y, z); const it = Math.floor((t - this.t0) / (this.t1 - this.t0) * this.nT); if (it < 0 || it >= this.nT) return;
    const ia = ((Math.floor((a + Math.PI) / (2 * Math.PI) * this.nA) % this.nA) + this.nA) % this.nA, k = it * this.nA + ia; if (r > this.R[k]) this.R[k] = r; }
  tris(pos, idx, i0, i1, ok) {
    for (let t = i0; t < i1; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; if (ok && !ok(idx[t])) continue;
      const e = Math.max(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[c], pos[a + 1] - pos[c + 1], pos[a + 2] - pos[c + 2]));
      const n = Math.min(4, Math.max(1, Math.ceil(e / 0.013)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v;
        this.add(pos[a] * w + pos[b] * u + pos[c] * v, pos[a + 1] * w + pos[b + 1] * u + pos[c + 1] * v, pos[a + 2] * w + pos[b + 2] * u + pos[c + 2] * v); }
    }
  }
  fill() { for (let pass = 0; pass < 6; pass++) { const R = this.R.slice(); let empty = 0;
    for (let it = 0; it < this.nT; it++) for (let ia = 0; ia < this.nA; ia++) { const k = it * this.nA + ia; if (R[k] >= 0) continue; empty++; let s = 0, n = 0;
      for (const [dt, da] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const jt = it + dt; if (jt < 0 || jt >= this.nT) continue; const v = R[jt * this.nA + (ia + da + this.nA) % this.nA]; if (v >= 0) { s += v; n++; } }
      if (n) this.R[k] = s / n; }
    if (!empty) break; } }
  at(t, a) { const ft = (t - this.t0) / (this.t1 - this.t0) * this.nT - 0.5, fa = (a + Math.PI) / (2 * Math.PI) * this.nA - 0.5;
    const it = clamp(Math.floor(ft), 0, this.nT - 2), ia = Math.floor(fa), wt = clamp(ft - it, 0, 1), wa = fa - ia, A = (i) => ((i % this.nA) + this.nA) % this.nA;
    const g = (i, j) => this.R[i * this.nA + A(j)];
    const v = [g(it, ia), g(it, ia + 1), g(it + 1, ia), g(it + 1, ia + 1)]; if (v.some((x) => x < 0)) return -1;
    return (v[0] * (1 - wa) + v[1] * wa) * (1 - wt) + (v[2] * (1 - wa) + v[3] * wa) * wt; }
}
const TORSO_B = new Set([BI.hips, BI.spine, BI.chest, BI.neck, BI.clavL, BI.clavR]);
const ARM_L = new Set([BI.upperArmL, BI.foreArmL, BI.handL]), ARM_R = new Set([BI.upperArmR, BI.foreArmR, BI.handR]);
const HEAD_B = new Set([BI.head, BI.jaw, BI.lidL, BI.lidR, BI.eyeL, BI.eyeR]);
function domBone(si, sw, i) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (sw[i * 4 + k] > w) { w = sw[i * 4 + k]; b = si[i * 4 + k]; } return b; }

// ------------------------------------------------------------------ the figure
// L the unpacked look, J the game's joints (at the reference height), sc the scale to the person's height, proc the
// sculpted figure built for the same look ({ geo, tags }), env { CHAR_LIGHT, characterMaterial }. Null when the people
// are not loaded, or for a child (children keep the sculpted figure for now).
export function humanGeometry(L, J, sc, opts, proc, env) {
  if (!HUMAN.ready || L.child || !J.eyeL) return null;
  ENV = env;
  const par = bodyParams(L, opts), r = par.r;
  const dress = outfit(L, opts, r), hairK = hairFor(L, r);
  const browK = L.fem ? (r() < 0.6 ? 'brow2' : 'brow1') : (r() < 0.55 ? 'brow1' : 'brow3');
  const pieces = [...dress.parts.map((p) => ({ ...p, kind: 'cloth' })), { key: 'eyes', kind: 'eye' }, { key: browK, kind: 'brow' }, { key: 'lash', kind: 'lash' }, { key: 'teeth', kind: 'teeth' }, { key: 'tongue', kind: 'tongue' }];
  if (hairK) pieces.push({ key: hairK, kind: 'hair' });
  for (const p of pieces) if (!WEAR.has(p.key)) return null;
  const t0 = performance.now();
  const P = morph(par);
  const T = fitBones(P, J);
  const N = CORE.N;
  // colours
  const C = (h) => new THREE.Color().setHex(h);
  const skin = C(L.skin ?? 0xc8a07a);
  const hair = C(L.hair ?? 0x3a2a20).lerp(C(0xb9b6b0), smooth(0.5, 0.95, L.age ?? 0.4) * 0.85);
  const brow = hair.clone().lerp(C(0x000000), 0.2), lashC = brow.clone().multiplyScalar(0.5), eyeC = C(L.eye ?? 0x4a3a2a);
  // ---- the body, less what the clothes cover
  const bodyPos = new Float32Array(N * 3);
  skinInto(T, P, CORE.WI, wwBase(), N, bodyPos, sc);
  const del = new Uint8Array(N);
  // (a sleeveless top leaves the arms bare: the skin of the shoulders and arms stays)
  const armV = (si, sw, v) => { const b = domBone(si, sw, v); return b === BI.upperArmL || b === BI.upperArmR || b === BI.foreArmL || b === BI.foreArmR; };
  // (trousers cut at the knee leave the shins bare: the skin keeps everything the shin moves at all, so the cut edge
  // of the cloth overlaps skin and never shows a gap)
  const shinW = (si, sw, v) => { let w = 0; for (let k = 0; k < 4; k++) { const bb = si[v * 4 + k]; if (bb === BI.shinL || bb === BI.shinR || bb === BI.footL || bb === BI.footR) w += sw[v * 4 + k]; } return w; };
  for (const p of dress.parts) { const W = WEAR.get(p.key); if (W.del) for (const i of W.del) if ((!p.sleeveless || !armV(CORE.WI, CORE.WW, i)) && (!p.knee || shinW(CORE.WI, CORE.WW, i) < 0.12)) del[i] = 1; }
  const bV = CORE.bodyV, bT = CORE.bodyT, keepB = new Uint8Array(bT.length / 3);
  let keptB = 0;
  for (let t = 0; t < bT.length; t += 3) { const k = del[bV[bT[t]]] || del[bV[bT[t + 1]]] || del[bV[bT[t + 2]]] ? 0 : 1; keepB[t / 3] = k; keptB += k; }
  const bodyN = weldNormals(bodyPos, N, bV, bT, keepB);
  // ---- buffers, sized once
  const acc = accRanges(proc);
  let NV = bV.length, NI = keptB * 3;
  for (const pc of pieces) { const W = WEAR.get(pc.key); NV += W.rn; NI += W.t.length; }
  if (acc) for (const R of acc.ranges) { NV += R.v1 - R.v0; NI += R.i1 - R.i0; }
  const kit = pieces.some((p) => p.kit);
  const B = { P: new Float32Array(NV * 3), N: new Float32Array(NV * 3), UV: new Float32Array(NV * 2), SI: new Uint16Array(NV * 4), SW: new Float32Array(NV * 4),
    C: new Float32Array(NV * 3), T2: new Float32Array(NV * 3), BD: new Float32Array(NV * 2), MX: new Float32Array(NV), R: new Float32Array(NV).fill(0.6), S: new Float32Array(NV),
    RS: kit ? new Float32Array(NV * 3) : null, RN: kit ? new Float32Array(NV * 3) : null, I: NV > 65535 ? new Uint32Array(NI) : new Uint16Array(NI) };
  let nv = 0, ni = 0;
  // JAP-64: which built vertices are hair (left out of the head's size, for hats) and which are worn sleeves (the cuff
  // surface the uniform's sleeve lace and Austrian knots must sit on)
  const isHairV = new Uint8Array(NV), isSleeveV = new Uint8Array(NV);
  const groups = [], mats = [];
  const addGroup = (m, start) => { const count = ni - start; if (count > 0) { groups.push([start, count, mats.length]); mats.push(m); } };
  const setC = (arr, q, c) => { arr[q] = c.r; arr[q + 1] = c.g; arr[q + 2] = c.b; };
  const people = par.people, age = par.mAge < 0.64 ? 'young' : par.mAge < 0.8 ? 'middleage' : 'old';
  const skinName = MAN.skins[`${people}_${par.sex}_${age}`] || MAN.skins[`caucasian_${par.sex}_${age}`] || MAN.skins[`caucasian_${par.sex}_middleage`];
  {
    const st = ni, base = nv, bUV = CORE.bodyUV, WI = CORE.WI, WW = CORE.WW;
    const bx = 0, by = 0 /* JAP-74: clean-shaven, no beard and no shadow on anyone */, sock = dress.socks, sockTop = dress.sockTop ?? 0.405;
    for (let i = 0; i < bV.length; i++, nv++) {
      const v = bV[i], o = v * 3, q = nv * 3, q4 = nv * 4;
      B.P[q] = bodyPos[o]; B.P[q + 1] = bodyPos[o + 1]; B.P[q + 2] = bodyPos[o + 2];
      B.N[q] = bodyN[o]; B.N[q + 1] = bodyN[o + 1]; B.N[q + 2] = bodyN[o + 2];
      B.UV[nv * 2] = bUV[i * 2] / 65535; B.UV[nv * 2 + 1] = bUV[i * 2 + 1] / 65535;
      for (let k = 0; k < 4; k++) { B.SI[q4 + k] = WI[v * 4 + k]; B.SW[q4 + k] = WW[v * 4 + k] / 255; }
      // the kit's socks: from the shoe to just under the knee, knitted in the second colour
      const mx = sock ? smooth(sockTop, sockTop - 0.02, P[o + 1]) : 0;
      setC(B.C, q, skin); setC(B.T2, q, mx > 0 ? sock : hair);
      B.BD[nv * 2] = bx; B.BD[nv * 2 + 1] = by; B.MX[nv] = mx;
      // JAP-64: white dress gloves on the realistic hands of every uniform (as the sculpted figure has), from the
      // fingertips up into the sleeve cuff, drawn as cloth over the skin
      if (gloved(L.uniform, L.svc) && !opts.kit) {
        let hw = 0;
        for (let k = 0; k < 4; k++) { const b = WI[v * 4 + k]; if (b === BI.handL || b === BI.handR || b === BI.foreArmL || b === BI.foreArmR) hw += WW[v * 4 + k] / 255; }
        const hy = bodyPos[o + 1] / sc;
        const g = hw * (1 - smooth(0.905, 0.95, hy));
        if (g > 0.02) {
          const GC = L.uniform === 10 ? LEATHER : GLOVE, gl = GC.clone().multiplyScalar(0.93 + 0.07 * smooth(-0.2, 0.2, bodyN[o + 2]));
          setC(B.C, q, GC); setC(B.T2, q, gl); B.MX[nv] = Math.max(B.MX[nv], Math.min(1, g * 1.15));
        }
      }
    }
    for (let t = 0; t < bT.length; t += 3) if (keepB[t / 3]) { B.I[ni++] = base + bT[t]; B.I[ni++] = base + bT[t + 1]; B.I[ni++] = base + bT[t + 2]; }
    addGroup(skinMat(skinName), st);
  }
  // ---- everything worn, and the face's own parts
  let shirt = null;
  for (const pc of pieces) {
    const W = WEAR.get(pc.key), G = wearOn(W, P), n = W.n, pos = new Float32Array(n * 3);
    skinInto(T, G, W.bw.wi, W.bw.ww, n, pos, sc);
    if (shirt && (pc.key === 'shorts' || pc.tuck)) tuckUnder(shirt, pos, n, sc, pc.tuck ? 0.04 * sc : 0);   // (the kit's trousers go under the shirt as its shorts do)
    const Nw = weldNormals(pos, n, W.rv, W.t, null);
    const fixed = pc.kind === 'eye' ? eyeC : pc.kind === 'brow' ? brow : pc.kind === 'lash' ? lashC : pc.kind === 'hair' ? hair : pc.kind === 'teeth' || pc.kind === 'tongue' ? skin : null;
    const colFall = pc.cols ? Object.values(pc.cols)[0] : skin, wi = W.bw.wi, ww = W.bw.ww;
    const base = nv;
    let y0 = 0, yS = 1;
    if (pc.kit || pc.shell) { let lo = 9, hi = -9; for (let i = 0; i < W.rn; i++) { const y = pos[W.rv[i] * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; } y0 = lo; yS = 1 / Math.max(0.05, hi - lo);
      shirt = shirtShell(W, pos, lo, hi); }
    for (let i = 0; i < W.rn; i++, nv++) {
      const v = W.rv[i], o = v * 3, q = nv * 3, q4 = nv * 4;
      B.P[q] = pos[o]; B.P[q + 1] = pos[o + 1]; B.P[q + 2] = pos[o + 2];
      B.N[q] = Nw[o]; B.N[q + 1] = Nw[o + 1]; B.N[q + 2] = Nw[o + 2];
      B.UV[nv * 2] = W.uv[i * 2] / 65535; B.UV[nv * 2 + 1] = W.uv[i * 2 + 1] / 65535;
      for (let k = 0; k < 4; k++) { B.SI[q4 + k] = wi[v * 4 + k]; B.SW[q4 + k] = ww[v * 4 + k]; }
      // the shirt's colour outside the opening of the jacket is the pocket square
      const sqV = pc.sq && W.p[i] === 1 && pos[o + 1] < 1.38 * sc && Math.abs(pos[o]) > 0.045 * sc;
      // service dress: the suit's paint map marks patches of the tie as shirt, which showed as white blotches on a
      // plain service tie; the narrow strip down the centre, below the knot and inside the jacket's opening, is all tie
      const tieV = pc.tieFix && (W.p[i] === 1 || (W.p[i] === 0 && pos[o + 1] > 1.32 * sc)) && Math.abs(pos[o]) < (pos[o + 1] > 1.40 * sc ? 0.019 : 0.028) * sc && pos[o + 1] > 1.16 * sc && pos[o + 1] < 1.47 * sc && pos[o + 2] > 0;
      const partId = W.p[i];
      const isTieVert = !fixed && (tieV || partId === 2) && pc.pat && pc.pat.tiePattern > 0;
      const isSuitPiece = pc.key === 'suit' || pc.key === 'fsuit' || pc.key === 'ftrouser';
      const isFabVert = isSuitPiece && !fixed && !isTieVert && !sqV && (partId === 0 || partId === 3) && pc.pat && pc.pat.fabricPattern > 0;
      setC(B.C, q, fixed || (tieV ? pc.cols[2] : null) || (sqV ? pc.sq : null) || pc.cols?.[partId] || colFall);
      if (isTieVert) {
        setC(B.T2, q, pc.pat.tieAccent);
        B.BD[nv * 2] = pc.pat.tiePattern;
        B.BD[nv * 2 + 1] = pc.pat.tiePattern === 3 ? 0.24 : 0.42;
      } else if (isFabVert) {
        setC(B.T2, q, pc.pat.fabricAccent);
        B.BD[nv * 2] = pc.pat.fabricPattern;
        B.BD[nv * 2 + 1] = pc.pat.fabricPattern === 5 ? 0.08 : 0.09;
      } else {
        setC(B.T2, q, hair);
      }
      // where the kit's shirt sat at rest, before any pose (its pattern, number and name are painted from there)
      if (pc.kit) { B.RS[q] = pos[o] / sc; B.RS[q + 1] = (pos[o + 1] - y0) * yS; B.RS[q + 2] = pos[o + 2] / sc; B.RN[q] = Nw[o]; B.RN[q + 1] = Nw[o + 1]; B.RN[q + 2] = Nw[o + 2]; }
    }
    if (pc.kind === 'eye') {
      // the eyeball, then the clear cornea over it
      for (const part of [0, 1]) {
        const s2 = ni;
        for (let t = 0; t < W.t.length; t += 3) if (W.p[W.t[t]] === part) { B.I[ni++] = base + W.t[t]; B.I[ni++] = base + W.t[t + 1]; B.I[ni++] = base + W.t[t + 2]; }
        addGroup(part ? corneaMat() : eyeMat(), s2);
      }
      continue;
    }
    if (pc.kind === 'hair') isHairV.fill(1, base, nv);
    if (pc.kind === 'cloth') isSleeveV.fill(1, base, nv);
    const st = ni;
    if (pc.sleeveless) { const arm = (i) => armV(wi, ww, W.rv[i]);   // the sleeves cut away at the armholes
      for (let t = 0; t < W.t.length; t += 3) if (!arm(W.t[t]) && !arm(W.t[t + 1]) && !arm(W.t[t + 2])) { B.I[ni++] = base + W.t[t]; B.I[ni++] = base + W.t[t + 1]; B.I[ni++] = base + W.t[t + 2]; } }
    else if (pc.knee) { const low = (i) => shinW(wi, ww, W.rv[i]) > 0.5;   // the legs cut off at the knee (only what lies wholly below it)
      for (let t = 0; t < W.t.length; t += 3) if (!(low(W.t[t]) && low(W.t[t + 1]) && low(W.t[t + 2]))) { B.I[ni++] = base + W.t[t]; B.I[ni++] = base + W.t[t + 1]; B.I[ni++] = base + W.t[t + 2]; } }
    else for (let t = 0; t < W.t.length; t++) B.I[ni++] = base + W.t[t];
    const m = pc.kit ? kitMat({ ...opts.kit, top: pc.key })
      : pc.kind === 'brow' || pc.kind === 'lash' ? plainMat(pc.kind, W.tex, { alpha: true, alphaTest: pc.kind === 'lash' ? 0.3 : 0.4, rough: 0.7, side: THREE.DoubleSide })
      : pc.kind === 'hair' ? hairMat(W.tex)
      : pc.kind === 'teeth' || pc.kind === 'tongue' ? teethMat(W.tex)
      : (pc.key === 'shoes' || pc.key === 'trainers')
        ? plainMat('cloth', W.tex, { rough: pc.key === 'shoes' ? 0.42 : 0.6 })
        : clothMat(W.tex, 0.82);
    addGroup(m, st);
  }
  // ---- the sculpted figure's own pieces: hats, glasses, uniform dress, pins, sashes, chains
  if (acc) {
    const st = ni;
    ({ nv, ni } = moveAccessories(proc, acc, B, nv, ni, J, sc, { hair: isHairV, sleeve: isSleeveV, uniform: !!L.uniform, eggs: !!L.eggs, robe: isRobe(L.uniform), hat: L.hat, bare: !!L.bare, cover: covered(L) }));
    addGroup(env.characterMaterial(), st);
  }
  // ---- the geometry
  const g = new THREE.BufferGeometry(), at = (a, k) => new THREE.BufferAttribute(a, k);
  g.setAttribute('position', at(B.P, 3)); g.setAttribute('normal', at(B.N, 3)); g.setAttribute('uv', at(B.UV, 2));
  g.setAttribute('skinIndex', at(B.SI, 4)); g.setAttribute('skinWeight', at(B.SW, 4)); g.setAttribute('color', at(B.C, 3));
  g.setAttribute('aTint2', at(B.T2, 3)); g.setAttribute('aBeard', at(B.BD, 2)); g.setAttribute('aMix', at(B.MX, 1));
  if (kit) { g.setAttribute('aRest', at(B.RS, 3)); g.setAttribute('aRestN', at(B.RN, 3)); }
  g.setAttribute('aRough', at(B.R, 1)); g.setAttribute('aStr', at(B.S, 1));
  g.setIndex(at(B.I, 1));
  for (const [s, c, m] of groups) g.addGroup(s, c, m);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9 * sc, 0), 1.4 * sc);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.8 * sc, -0.05, -0.8 * sc), new THREE.Vector3(0.8 * sc, 2.0 * sc, 0.8 * sc));
  g.userData.mats = mats; g.userData.headScale = 1; g.userData.real = true;
  if ([1, 4, 7, 10, 11].includes(L.uniform)) {
    // JAP-64 throat: the lowest point of the suit's neck opening at the front centre
    let best = null;
    const si1 = mats.findIndex((m) => m.name && m.name.startsWith('people:skin:'));
    const suitG = groups.find((q) => q[2] === si1);
    if (suitG && J.chest) {
      for (let t = suitG[0]; t < suitG[0] + suitG[1]; t++) {
        const v = B.I[t], x = B.P[v*3], y = B.P[v*3+1], z = B.P[v*3+2];
        if (Math.abs(x) < 0.012 && z > 0.02 && y > 1.38 && y < 1.45 && (!best || y < best[1])) best = [x, y, z];
      }
    }
    if (best) g.userData.throat = { x: 0, wy: best[1] + 0.004, y: (best[1] + 0.004 - J.chest[1]) * sc, z: (best[2] + 0.004) * sc, rx: 0.028 * sc, ry: 0.018 * sc, rz: 0.006 * sc, edge: best };
  }
  if (g.userData.throat) {
    // JAP-64: close the throat gap with copies of the exposed neck-skin triangles there, drawn as the coat's cloth.
    // Copies, so the cloth colour never bleeds through shared vertices up the neck past the stand collar.
    const T = g.userData.throat, coat = new THREE.Color().setHex(({ 1: 0xf5f4ee, 2: 0x111a33, 4: ((L.armyRank | 0) === 30 || (L.armyRank | 0) === 20 || (!(L.armyRank | 0) && L.eggs)) ? 0x7f131b : 0x1f2a44, 7: 0x7a1a24, 10: L.suit, 11: 0x565a38 })[L.uniform]);
    const si1 = mats.findIndex((m) => m.name && m.name.startsWith('people:skin:'));
    const sg = groups.find((q) => q[2] === si1);
    const inGap = (v) => { const x = B.P[v*3], y = B.P[v*3+1], z = B.P[v*3+2]; return z > 0.02 && y > T.edge[1] - 0.03 && y < T.edge[1] + 0.03 && Math.abs(x) < 0.04; };
    const tris = [];
    for (let t = sg[0]; t < sg[0] + sg[1]; t += 3) if (inGap(B.I[t]) && inGap(B.I[t+1]) && inGap(B.I[t+2])) tris.push(t);
    if (tris.length) {
      const nv0 = B.P.length / 3, add = tris.length * 3;
      const grow = (a, k) => { const n = new a.constructor(a.length + add * k); n.set(a); return n; };
      for (const [key, k] of [['P', 3], ['N', 3], ['UV', 2], ['SI', 4], ['SW', 4], ['C', 3], ['T2', 3], ['BD', 2], ['MX', 1], ['R', 1], ['S', 1]]) if (B[key]) B[key] = grow(B[key], k);
      const Idx = B.I.length + add > 65535 && !(B.I instanceof Uint32Array) ? new Uint32Array(B.I.length + add) : new B.I.constructor(B.I.length + add);
      Idx.set(B.I); B.I = Idx;
      let nv = nv0, ni = B.I.length - add;
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const v = B.I[t + c], w = nv++;
        for (const [key, k] of [['P', 3], ['N', 3], ['UV', 2], ['SI', 4], ['SW', 4], ['BD', 2], ['R', 1], ['S', 1]]) if (B[key]) for (let q = 0; q < k; q++) B[key][w*k+q] = B[key][v*k+q];
        // lift the copy a hair off the skin so it draws cleanly over it
        B.P[w*3] += B.N[w*3] * 0.0012; B.P[w*3+1] += B.N[w*3+1] * 0.0012; B.P[w*3+2] += B.N[w*3+2] * 0.0012;
        B.C[w*3] = coat.r; B.C[w*3+1] = coat.g; B.C[w*3+2] = coat.b;
        B.T2[w*3] = coat.r * 0.92; B.T2[w*3+1] = coat.g * 0.92; B.T2[w*3+2] = coat.b * 0.92; B.MX[w] = 1;
        B.I[ni++] = w;
      }
      const at = (a, k) => new THREE.BufferAttribute(a, k);
      g.setAttribute('position', at(B.P, 3)); g.setAttribute('normal', at(B.N, 3)); g.setAttribute('uv', at(B.UV, 2));
      g.setAttribute('skinIndex', at(B.SI, 4)); g.setAttribute('skinWeight', at(B.SW, 4)); g.setAttribute('color', at(B.C, 3));
      g.setAttribute('aTint2', at(B.T2, 3)); g.setAttribute('aBeard', at(B.BD, 2)); g.setAttribute('aMix', at(B.MX, 1));
      g.setAttribute('aRough', at(B.R, 1)); g.setAttribute('aStr', at(B.S, 1));
      g.setIndex(new THREE.BufferAttribute(B.I, 1));
      g.addGroup(ni - add, add, si1);
    }
  }
  if (SKIRT_UNI[L.uniform] && !opts.kit) { try { dressCoatSkirt(g, L, sc); } catch (e) { console.warn('skirt', e); } }
  // (a greatcoat keeps the woven cloth, as service dress does, so its collar, cuffs and straps match it)
  if ((SKIRT_UNI[L.uniform] || L.uniform || L.svc) && L.uniform !== 10 && !opts.kit)   /* every uniform is plain wool: no suit pinstripe, printed buttons or patterned tie */ { try { solidDressWool(g); } catch (e) { console.warn('wool', e); } }
  if (isRobe(L.uniform) && !opts.kit) { try { judicialRobe(g, L, sc, J); } catch (e) { console.warn('robe', e); } }
  try { coverHair(g, L, sc, J); } catch (e) { console.warn('cover', e); }
  g.userData.ms = performance.now() - t0;
  return g;
}

// JAP-67: the realistic suit is a short civilian jacket whose back hem rides up over the seat and follows the body's
// glute contour, so from behind the Seven-Star dress coats read as a jumpsuit with a centre crease. Give the two
// Seven-Star dress coats (1 Navy Officer Whites, 4 Army Dress) a tailored military dress-coat skirt: a smooth
// structured shell hung from the waist to the upper thigh that stands clear of the seat, with a crisp hem, a
// tailored back panel seam at the waist, a subtle centre-back vent seam, and two gilt rear waist buttons.
const SKIRT_UNI = { 1: true, 4: true, 7: true, 10: true };
function dressCoatSkirt(g, L, sc) {
  const suitMi = g.userData.mats.findIndex((m, i) => i > 0 && m.name === 'people:cloth:suit.webp');
  if (suitMi < 0 || !g.attributes.uv) return;
  const grp = g.groups.find((q) => q.materialIndex === suitMi); if (!grp) return;
  const P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, UV = g.attributes.uv.array, COL = g.attributes.color.array;
  const idx = g.index.array;
  const ARM = new Set([BI.upperArmL, BI.foreArmL, BI.handL, BI.upperArmR, BI.foreArmR, BI.handR]);
  const armW = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (ARM.has(SI[v * 4 + k])) w += SW[v * 4 + k]; return w; };
  const suitV = new Set(); for (let t = grp.start; t < grp.start + grp.count; t++) suitV.add(idx[t]);
  // the coat's cloth colour and a plain patch of its weave, taken from the back of the suit
  let ref = -1;
  for (const v of suitV) { const x = P[v*3] / sc, y = P[v*3+1] / sc, z = P[v*3+2] / sc; if (z < -0.08 && Math.abs(x) < 0.03 && y > 1.0 && y < 1.1) { ref = v; break; } }
  if (ref < 0) return;
  const coat = [COL[ref*3], COL[ref*3+1], COL[ref*3+2]], uv0 = [UV[ref*2], UV[ref*2+1]];
  // outermost cloth radius round the hips and seat, by angle (0 = centre back), arm-weighted vertices left out
  const NA = 72, R = new Float32Array(NA).fill(-1);
  for (const v of suitV) {
    const x = P[v*3] / sc, y = P[v*3+1] / sc, z = P[v*3+2] / sc;
    if (y < 0.76 || y > 1.07 || Math.abs(x) > 0.185 || armW(v) > 0.25) continue;
    const a = Math.atan2(x, -z), r = Math.hypot(x, z);
    const ia = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA;
    if (r > R[ia]) R[ia] = r;
  }
  for (let pass = 0; pass < 8; pass++) { let empty = 0; const Q = R.slice();
    for (let i = 0; i < NA; i++) if (Q[i] < 0) { const l = Q[(i + NA - 1) % NA], r = Q[(i + 1) % NA]; if (l >= 0 || r >= 0) R[i] = l >= 0 && r >= 0 ? (l + r) / 2 : Math.max(l, r); else empty++; }
    if (!empty) break; }
  if (R.some((r) => r < 0)) return;
  // a structured drape: the envelope over a wide window of angles bridges the seat's centre dip, then smoothed
  // JAP-68: follow the coat's own hip silhouette (a light smoothing only). The old wide max-envelope bridged every
  // hollow and pushed the skirt out into a stiff drum standing off the waist.
  const sm = new Float32Array(NA);
  for (let i = 0; i < NA; i++) { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { s += R[(i + k + NA) % NA]; n++; } sm[i] = s / n; }
  const rad = (a) => { const f = (a + Math.PI) / (2 * Math.PI) * NA, i = Math.floor(f), t = f - i; return sm[((i % NA) + NA) % NA] * (1 - t) + sm[(((i + 1) % NA) + NA) % NA] * t; };

  // a greatcoat's skirts (look[29] 10) fall to mid-thigh and part with the legs as they swing (see the skin weights below)
  const long = L.uniform === 10;
  const yTop = 1.062, yBot = long ? 0.63 : 0.752, gap = long ? 0.0032 : 0.0018, thick = 0.003, NY = long ? 18 : 12, NS = 96;
  // radius of the coat cloth at the skirt's top, per angle, so the skirt starts flush with the coat (no shelf)
  const RT = new Float32Array(NA).fill(-1);
  for (const v of suitV) { const x = P[v*3] / sc, y = P[v*3+1] / sc, z = P[v*3+2] / sc; if (y < yTop - 0.025 || y > yTop + 0.025 || armW(v) > 0.25 || Math.abs(x) > 0.2) continue; const a = Math.atan2(x, -z), r = Math.hypot(x, z); const ia = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA; if (r > RT[ia]) RT[ia] = r; }
  for (let pass = 0; pass < 8; pass++) { const Q = RT.slice(); let e = 0; for (let i = 0; i < NA; i++) if (Q[i] < 0) { const l = Q[(i + NA - 1) % NA], r = Q[(i + 1) % NA]; if (l >= 0 || r >= 0) RT[i] = l >= 0 && r >= 0 ? (l + r) / 2 : Math.max(l, r); else e++; } if (!e) break; }
  const radTop = (a) => { if (RT.some((r) => r < 0)) return rad(a); const f = (a + Math.PI) / (2 * Math.PI) * NA, i = Math.floor(f), t = f - i; return RT[((i % NA) + NA) % NA] * (1 - t) + RT[(((i + 1) % NA) + NA) % NA] * t; };
  const out = [], tris = [];
  const gold = new THREE.Color().setHex(0xd4af45);
  const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const vert = (x, y, z, n, col, rough = 0.8) => { out.push([x * sc, y * sc, z * sc, n[0], n[1], n[2], col, rough]); return out.length - 1; };
  const O = [];
  for (let j = 0; j <= NY; j++) {
    const t = j / NY, y = yTop - (yTop - yBot) * t, row = [];
    for (let i = 0; i <= NS; i++) {
      const a = -Math.PI + (i / NS) * 2 * Math.PI, cb = Math.cos(a);   // cb = 1 at centre back
      // flush at the waist, easing out to the hip silhouette, then falling straight with the coat tail (no flare)
      const hip = rad(a) + gap, top = Math.min(hip, radTop(a) + gap * 0.6);
      let r = top + (hip - top) * smooth(0, 0.45, t) - 0.004 * smooth(0.55, 1, t);
      const vent = Math.exp(-(angDist(a, 0) ** 2) / (2 * 0.018 ** 2));
      r -= 0.0009 * vent;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      const backMask = smooth(0.15, 0.45, cb);
      const waistSeam = Math.exp(-((y - (yTop - 0.028)) ** 2) / (2 * 0.0026 ** 2)) * backMask;
      let shade = (1 - 0.16 * waistSeam) * (1 - 0.32 * vent * smooth(yTop - 0.02, yTop - 0.05, y)) * (1 - 0.12 * smooth(0.9, 1, t));
      const col = coat.map((c) => c * shade);
      const n = [Math.sin(a), 0.06 * t, -Math.cos(a)]; const nl = Math.hypot(...n) || 1;
      row.push(vert(x, y, z, n.map((q) => q / nl), col));
    }
    O.push(row);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NS; i++) { const a = O[j][i], b = O[j][i+1], c = O[j+1][i], d = O[j+1][i+1]; tris.push(a, c, b, b, c, d); }
  // hem rim and inner lining, so the skirt reads as cloth with thickness from below and at the sides
  const rimO = [], rimI = [], IN = [];
  for (let i = 0; i <= NS; i++) {
    const a = -Math.PI + (i / NS) * 2 * Math.PI, r = rad(a) + gap - 0.004, rTop = Math.min(rad(a) + gap, radTop(a) + gap * 0.6);
    const x = Math.sin(a) * r, z = -Math.cos(a) * r, xi = Math.sin(a) * (r - thick), zi = -Math.cos(a) * (r - thick);
    const xt = Math.sin(a) * (rTop - thick), zt = -Math.cos(a) * (rTop - thick);   // JAP-67: lining stays inside the unflared top
    rimO.push(vert(x, yBot, z, [0, -1, 0], coat.map((c) => c * 0.8)));
    rimI.push(vert(xi, yBot, zi, [0, -1, 0], coat.map((c) => c * 0.7)));
    IN.push(vert(xt, yTop - 0.004, zt, [-Math.sin(a), 0, Math.cos(a)], coat.map((c) => c * 0.55)));
  }
  for (let i = 0; i < NS; i++) {
    tris.push(rimO[i], rimI[i], rimO[i+1], rimO[i+1], rimI[i], rimI[i+1]);
    tris.push(rimI[i], IN[i], rimI[i+1], rimI[i+1], IN[i], IN[i+1]);
  }
  // a greatcoat's half-belt across the back at the waist: a band of the coat's cloth standing on the skirts, its edges
  // turned in shadow, held by the two buttons below
  if (long) {
    const skR = (a, y) => { const t = (yTop - y) / (yTop - yBot), hip = rad(a) + gap, top = Math.min(hip, radTop(a) + gap * 0.6); return top + (hip - top) * smooth(0, 0.45, t) - 0.004 * smooth(0.55, 1, t); };
    const NB = 28, aW = 0.62, ys = [yTop - 0.047, yTop - 0.044, yTop - 0.013, yTop - 0.01], lift = [0.0012, 0.0036, 0.0036, 0.0012], rows = [];
    for (let j = 0; j < ys.length; j++) { const row = [];
      for (let i = 0; i <= NB; i++) { const a = -aW + (i / NB) * 2 * aW, r = skR(a, ys[j]) + lift[j], edgeK = j === 0 || j === 3 ? 0.74 : 1;
        row.push(vert(Math.sin(a) * r, ys[j], -Math.cos(a) * r, [Math.sin(a), j === 0 ? -0.5 : j === 3 ? 0.5 : 0, -Math.cos(a)], coat.map((c) => c * 0.9 * edgeK), 0.85)); }
      rows.push(row); }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NB; i++) { const a = rows[j][i], b = rows[j][i+1], c = rows[j+1][i], d = rows[j+1][i+1]; tris.push(a, c, b, b, c, d); }
  }
  // two gilt rear waist buttons, one either side of the centre-back seam, on the waist seam line
  const by = yTop - 0.028;
  for (const s of [1, -1]) {
    const a = s * 0.40, r = rad(a) + gap;
    const cx = Math.sin(a) * r, cz = -Math.cos(a) * r, nx = Math.sin(a), nz = -Math.cos(a);
    const tx = Math.cos(a), tz = Math.sin(a);
    const rb = 0.0082, NB = 14, rings = 3;
    const tone = (k) => [gold.r * k, gold.g * k, gold.b * k];
    const bl = long ? 0.0036 : 0;   // (out on a greatcoat's half-belt)
    const c0 = vert(cx + nx * (0.0034 + bl), by, cz + nz * (0.0034 + bl), [nx, 0, nz], tone(1), 0.24);
    const rows = [];
    for (let k = 1; k <= rings; k++) { const rr = rb * k / rings, h = 0.0034 * Math.sqrt(Math.max(0, 1 - (k / rings) ** 2)) + 0.0004, row = [];
      for (let q = 0; q < NB; q++) { const u = q / NB * Math.PI * 2, ex = Math.cos(u) * rr, ey = Math.sin(u) * rr;
        row.push(vert(cx + tx * ex + nx * (h + bl), by + ey, cz + tz * ex + nz * (h + bl), [nx, 0, nz], tone(0.82 + 0.18 * Math.max(0, Math.sin(u))), 0.26)); }
      rows.push(row); }
    for (let q = 0; q < NB; q++) tris.push(c0, rows[0][q], rows[0][(q + 1) % NB]);
    for (let k = 0; k < rings - 1; k++) for (let q = 0; q < NB; q++) { const q1 = (q + 1) % NB; tris.push(rows[k][q], rows[k+1][q], rows[k][q1], rows[k][q1], rows[k+1][q], rows[k+1][q1]); }
  }
  // wind every face to agree with its stored normal
  for (let t = 0; t < tris.length; t += 3) {
    const a = out[tris[t]], b = out[tris[t+1]], c = out[tris[t+2]];
    const e1 = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], e2 = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    const n = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]];
    if (n[0]*a[3] + n[1]*a[4] + n[2]*a[5] < 0) { const q = tris[t+1]; tris[t+1] = tris[t+2]; tris[t+2] = q; }
  }
  // append to the figure's buffers
  const nv0 = P.length / 3, add = out.length, addI = tris.length;
  const gA = g.attributes;
  const grow = (arr, k, fill) => { const n = new arr.constructor(arr.length + add * k); n.set(arr); if (fill) for (let i = 0; i < add; i++) fill(n, nv0 + i, out[i]); return n; };
  const put = (name, k) => grow(gA[name].array, 3, (n, i, v) => { n[i*3] = v[k]; n[i*3+1] = v[k+1]; n[i*3+2] = v[k+2]; });
  const newAttr = {};
  newAttr.position = put('position', 0);
  newAttr.normal = put('normal', 3);
  newAttr.uv = grow(gA.uv.array, 2, (n, i) => { n[i*2] = uv0[0]; n[i*2+1] = uv0[1]; });
  newAttr.color = grow(gA.color.array, 3, (n, i, v) => { for (let k = 0; k < 3; k++) n[i*3+k] = v[6][k]; });
  // (a greatcoat's lower skirts follow the thigh on their own side, half of it at the hem, so they part as the legs swing)
  newAttr.skinIndex = grow(gA.skinIndex.array, 4, (n, i, v) => { n[i*4] = BI.hips; n[i*4+1] = BI.spine; n[i*4+2] = v[0] > 0 ? BI.thighL : BI.thighR; n[i*4+3] = 0; });
  newAttr.skinWeight = grow(gA.skinWeight.array, 4, (n, i, v) => { const y = v[1] / sc, hS = smooth(0.84, 1.02, y), kT = long ? 0.5 * smooth(0.86, yBot, y) : 0;
    n[i*4] = (1 - hS) * (1 - kT); n[i*4+1] = hS * (1 - kT); n[i*4+2] = kT; n[i*4+3] = 0; });
  if (gA.aTint2) newAttr.aTint2 = grow(gA.aTint2.array, 3, (n, i, v) => { for (let k = 0; k < 3; k++) n[i*3+k] = v[6][k] * 0.92; });
  for (const k of ['aBeard', 'aMix']) if (gA[k]) newAttr[k] = grow(gA[k].array, gA[k].itemSize);
  if (gA.aRough) newAttr.aRough = grow(gA.aRough.array, 1, (n, i, v) => { n[i] = v[7]; });
  if (gA.aStr) newAttr.aStr = grow(gA.aStr.array, 1, (n, i) => { n[i] = 2; });
  for (const [k, arr] of Object.entries(newAttr)) g.setAttribute(k, new THREE.BufferAttribute(arr, gA[k].itemSize));
  const ni0 = idx.length;
  const Idx = ni0 + addI > 65535 && !(idx instanceof Uint32Array) ? new Uint32Array(ni0 + addI) : new idx.constructor(ni0 + addI);
  Idx.set(idx); for (let t = 0; t < addI; t++) Idx[ni0 + t] = nv0 + tris[t];
  g.setIndex(new THREE.BufferAttribute(Idx, 1));
  g.addGroup(ni0, addI, suitMi);
}
// JAP-68: the Seven-Star dress coats (1 Admiral Whites, 4 General Dress) and their trousers are one solid dress wool.
// The realistic suit's cloth sheet carries a fine pinstripe/check, which made the coat and trousers read differently
// from the plain coat-tail skirt. For these two uniforms the suit is drawn with the same cloth shader on a plain sheet,
// so coat, coat tail and trousers share exactly the same fabric, roughness and tone.
let WOOL_TEX = null;
function solidDressWool(g) {
  const mats = g.userData.mats;
  for (let i = 1; i < mats.length; i++) {
    const m = mats[i]; if (!m || m.name !== 'people:cloth:suit.webp') continue;
    if (!WOOL_TEX) { WOOL_TEX = new THREE.DataTexture(new Uint8Array([212, 212, 212, 255]), 1, 1); WOOL_TEX.colorSpace = THREE.NoColorSpace; WOOL_TEX.needsUpdate = true; }
    const w = m.clone(); w.map = WOOL_TEX; w.onBeforeCompile = m.onBeforeCompile; w.customProgramCacheKey = m.customProgramCacheKey;
    w.roughness = m.roughness; w.name = 'people:cloth:suit.webp:dresswool';
    mats[i] = w;
  }
}
let WWB = null;
function wwBase() { if (WWB) return WWB; WWB = new Float32Array(CORE.WW.length); for (let i = 0; i < WWB.length; i++) WWB[i] = CORE.WW[i] / 255; return WWB; }

// ------------------------------------------------------------------ accessories
// the ranges of the sculpted figure that are worn over the body, by kind (see the tag() marks in rig.js)
function accRanges(proc) {
  if (!proc || !proc.tags || !proc.tags.length) return null;
  const pg = proc.geo, nV = pg.attributes.position.count, nI = pg.index.count;
  const tags = proc.tags.slice().sort((a, b) => a[1] - b[1] || a[2] - b[2]), ranges = [];
  for (let i = 0; i < tags.length; i++) {
    const [k, v0, i0] = tags[i], nx = tags[i + 1] || ['end', nV, nI];
    if (k !== 'end' && nx[1] > v0 && nx[2] > i0) ranges.push({ k, v0, v1: nx[1], i0, i1: nx[2] });
  }
  return ranges.length ? { ranges, nV, nI } : null;
}
function moveAccessories(proc, acc, B, nv, ni, J, sc, info = {}) {
  const pg = proc.geo, pos = pg.attributes.position.array, idx = pg.index.array, si = pg.attributes.skinIndex.array, sw = pg.attributes.skinWeight.array;
  const nor = pg.attributes.normal?.array, col = pg.attributes.color.array, ar = pg.attributes.aRough.array, as = pg.attributes.aStr.array;
  const { ranges, nV, nI } = acc;
  const isAcc = new Uint8Array(nV); for (const R of ranges) isAcc.fill(1, R.v0, R.v1);
  const s1 = 1 / sc;
  // the two surfaces, at the reference height: the new body as built so far (positions are scaled; bring them back)
  const nM = nv, MP = new Float32Array(nM * 3); for (let i = 0; i < MP.length; i++) MP[i] = B.P[i] * s1;
  const PP = new Float32Array(pos.length); for (let i = 0; i < PP.length; i++) PP[i] = pos[i] * s1;
  const mSI = B.SI, mSW = B.SW, mI = B.I.subarray(0, ni);
  const okM = (set) => (v) => set.has(domBone(mSI, mSW, v));
  const okP = (set) => (v) => !isAcc[v] && set.has(domBone(si, sw, v));
  const pair = (mk, set) => { const c = [mk(), mk()]; c[0].tris(MP, mI, 0, mI.length, okM(set)); c[1].tris(PP, idx, 0, nI, okP(set)); c[0].fill(); c[1].fill(); return c; };
  const lazy = (f) => { let v = null; return () => (v ||= f()); };
  const torso = lazy(() => pair(() => new Cyl([0, 0, 0.01], [0, 1, 0], 0.8, 1.66, 86, 72), TORSO_B));
  const arm = (s, set) => lazy(() => { const a = J['upperArm' + s], h = J['hand' + s], d = sub(h, a), l = len(d); return pair(() => new Cyl(a, d, -0.06, l + 0.12, 40, 36), set); });
  // JAP-64: for uniforms the realistic arm map is taken from the sleeves worn over the arm, so cuff stripes and Austrian
  // knots sit on the sleeve cloth instead of sinking into it or hovering off it
  const sleeveArm = (s, set) => lazy(() => { const a = J['upperArm' + s], h = J['hand' + s], d = sub(h, a), l = len(d);
    const c = [new Cyl(a, d, -0.06, l + 0.12, 40, 36), new Cyl(a, d, -0.06, l + 0.12, 40, 36)];
    const sl = info.sleeve; c[0].tris(MP, mI, 0, mI.length, (v) => sl && sl[v] && set.has(domBone(mSI, mSW, v)));
    c[1].tris(PP, idx, 0, nI, okP(set)); c[0].fill(); c[1].fill(); return c; });
  const sarms = { L: sleeveArm('L', ARM_L), R: sleeveArm('R', ARM_R) };
  // belts and cross straps (rig.js tag 'belt'): where a realistic coat's two fronts overlap, its cloth stands a few
  // millimetres proud of the fitted map, and a belt laid by the map sank under it. A belt is held clear of the cloth
  // itself, read off a finer map of the body between the hips and the chest, keeping its own layers above it.
  const waist = lazy(() => { const c = new Cyl([0, 0, 0.01], [0, 1, 0], 0.85, 1.5, 130, 240); c.tris(MP, mI, 0, mI.length, okM(TORSO_B)); return c; });
  const waistMax = (t, ang) => { const Wc = waist(), it = Math.floor((t - Wc.t0) / (Wc.t1 - Wc.t0) * Wc.nT), ia = Math.floor((ang + Math.PI) / (2 * Math.PI) * Wc.nA); let mx = -1;
    for (let dt = -1; dt <= 1; dt++) { const jt = it + dt; if (jt < 0 || jt >= Wc.nT) continue;
      for (let da = -3; da <= 3; da++) { const v = Wc.R[jt * Wc.nA + (((ia + da) % Wc.nA) + Wc.nA) % Wc.nA]; if (v > mx) mx = v; } }
    return mx; };
  const arms = { L: arm('L', ARM_L), R: arm('R', ARM_R) };
  // shoulders: the top of each body seen from above, for boards and epaulettes
  const HX = 30, HZ = 20, hmap = () => new Float32Array(HX * HZ).fill(-1);
  const hAdd = (Hm, x, y, z) => { const ix = Math.floor((x + 0.3) / 0.6 * HX), iz = Math.floor((z + 0.2) / 0.4 * HZ); if (ix < 0 || ix >= HX || iz < 0 || iz >= HZ) return; const k = iz * HX + ix; if (y > Hm[k]) Hm[k] = y; };
  const SH = (b) => TORSO_B.has(b) || ARM_L.has(b) || ARM_R.has(b);
  const tops = lazy(() => { const H = [hmap(), hmap()];
    for (let v = 0; v < nM; v++) { if (MP[v * 3 + 1] > 1.25 && MP[v * 3 + 1] < 1.55 && SH(domBone(mSI, mSW, v))) hAdd(H[0], MP[v * 3], MP[v * 3 + 1], MP[v * 3 + 2]); }
    for (let v = 0; v < nV; v++) { if (!isAcc[v] && PP[v * 3 + 1] > 1.25 && PP[v * 3 + 1] < 1.55 && SH(domBone(si, sw, v))) hAdd(H[1], PP[v * 3], PP[v * 3 + 1], PP[v * 3 + 2]); }
    for (const Hm of H) fillH(Hm);
    return H; });
  // JAP-64: the sculpted figure is coarse, so its shoulder map has empty cells that made hAt borrow a far, lower cell
  // (the chest or the arm's side): neighbouring board vertices then moved by opposite clamped amounts and the boards
  // and their stars broke apart. Empty cells take their neighbours' average first.
  const fillH = (Hm) => { for (let pass = 0; pass < 3; pass++) { const R0 = Hm.slice(); let empty = 0;
    for (let iz = 0; iz < HZ; iz++) for (let ix = 0; ix < HX; ix++) { const k = iz * HX + ix; if (R0[k] >= 0) continue; let s = 0, n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const jx = ix + dx, jz = iz + dz; if ((dx || dz) && jx >= 0 && jx < HX && jz >= 0 && jz < HZ && R0[jz * HX + jx] >= 0) { s += R0[jz * HX + jx]; n++; } }
      if (n) Hm[k] = s / n; else empty++; }
    if (!empty) break; } };
  const boardFit = lazy(() => {
    const H = tops(), out = {};
    for (const sd of ['L', 'R']) {
      const sg = sd === 'L' ? 1 : -1, zs = -0.012;
      const samp = [];
      for (let ax = 0.08; ax <= 0.18; ax += 0.0125) {
        const x = sg * ax, a = hAt(H[0], x, zs), c = hAt(H[1], x, zs);
        if (a > 0 && c > 0) samp.push([ax, a - c]);
      }
      let dy = 0, slope = 0, xm = 0.13;
      if (samp.length) {
        xm = samp.reduce((s, q) => s + q[0], 0) / samp.length;
        dy = samp.reduce((s, q) => s + q[1], 0) / samp.length;
        let sxx = 0, sxy = 0;
        for (const [ax, dlt] of samp) { sxx += (ax - xm) ** 2; sxy += (ax - xm) * (dlt - dy); }
        slope = sxx > 1e-6 ? sxy / sxx : 0;
        dy = clamp(dy, -0.04, 0.05); slope = clamp(slope, -0.6, 0.6);
      }
      out[sd] = { dy, slope, xm };
    }
    if (globalThis.__BF) console.log('BOARD', JSON.stringify(out));
    return out;
  });
  const hAt = (Hm, x, z) => { const ix = Math.floor((x + 0.3) / 0.6 * HX), iz = Math.floor((z + 0.2) / 0.4 * HZ); let best = -1;
    for (let d = 0; d <= 2 && best < 0; d++) for (let dz = -d; dz <= d; dz++) for (let dx = -d; dx <= d; dx++) { const jx = ix + dx, jz = iz + dz; if (jx < 0 || jx >= HX || jz < 0 || jz >= HZ) continue; best = Math.max(best, Hm[jz * HX + jx]); }
    return best; };
  // the head: its breadth, depth and crown on each body, for hats; the bridge of the nose and the temples, for glasses
  const headBox = (Q, n, sIx, sWt, skip, hair = null) => { let x0 = 9, x1 = -9, z0 = 9, z1 = -9, top = -9, bridge = -9, temple = 0;
    const ey = J.eyeL[1];
    for (let v = 0; v < n; v++) { if (skip && skip[v]) continue; if (hair && hair[v]) continue; const b = domBone(sIx, sWt, v); if (!HEAD_B.has(b)) continue; const x = Q[v * 3], y = Q[v * 3 + 1], z = Q[v * 3 + 2];
      if (y > ey + 0.01) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      top = Math.max(top, y);
      if (Math.abs(x) < 0.008 && Math.abs(y - ey) < 0.012) bridge = Math.max(bridge, z);
      if (Math.abs(y - ey) < 0.012 && z < J.eyeL[2] - 0.015) temple = Math.max(temple, Math.abs(x)); }
    return { cx: (x0 + x1) / 2, hw: (x1 - x0) / 2, cz: (z0 + z1) / 2, hd: (z1 - z0) / 2, top, bridge, temple }; };
  // JAP-64: hair is left out, so a tall or wide haircut no longer lifts and swells the cap off the realistic head
  const HCZ = J.head ? J.head[2] : 0;
  const heads = lazy(() => [headBox(MP, nM, mSI, mSW, null, info.hair), headBox(PP, nV, si, sw, isAcc)]);
  let hatK = null;
  if (J.head) {
    const [hm, hp] = heads();
    const kx = hm.hw > 0 && hp.hw > 0 ? clamp(hm.hw / hp.hw, 0.85, 1.2) : 1, kz = hm.hd > 0 && hp.hd > 0 ? clamp(hm.hd / hp.hd, 0.85, 1.2) : 1;
    hatK = { jy: J.head[1], kp: info.procHeadK ?? 1.07, kr: info.realHeadK ?? 1, kx, kz };
  }
  info.hatK = hatK;
  for (const R of ranges) {
    const first = nv;
    for (let v = R.v0; v < R.v1; v++, nv++) {
      let x = PP[v * 3], y = PP[v * 3 + 1], z = PP[v * 3 + 2];
      let collarV = false;
      if (R.k === 'hat' || R.k === 'wreath') {
        const ey = J.eyeL[1], [hm, hp] = heads();
        x = hm.cx + (x - hp.cx) * (hm.hw / hp.hw || 1);
        z = hm.cz + (z - hp.cz) * (hm.hd / hp.hd || 1);
        // JAP-64: the cap keeps its height above the eyes (the visor sits on the brow as on the sculpted figure);
        // scaling it by the crowns lifted the whole cover off the realistic head
        y = y;
        // JAP-64: the sculpted head is drawn 7% larger about its head joint (bones.head.scale), and the cover rides
        // with it; the realistic head is drawn at true size, so the cover is carried by the same joint unscaled and
        // then sized to the realistic skull. Without this the cover floated above the brow, swollen by the hair.
        if (R.k === 'hat') y -= 0.012;   // JAP-64: settle the cover down onto the realistic brow
        if (R.k === 'wreath' && info.cover) {
          // JAP-68: the golden laurel worn with a peaked cover sits centred on the cover's band, scaled out around it
          const [hm2] = heads(); const cx = hm2.cx, cz = hm2.cz;
          x = cx + (x - cx) * 1.2; z = cz + (z - cz) * 1.17; y += 0.034;
        } else if (R.k === 'wreath') {
          // bare head: the laurel rests on the hair/scalp round the brow, a touch wider so it never cuts into the hair
          const [hm2] = heads(); const cx = hm2.cx, cz = hm2.cz;
          x = cx + (x - cx) * 1.07; z = cz + (z - cz) * 1.06;
        }
      } else if (R.k === 'glasses') {
        const [hm, hp] = heads();
        z += hm.bridge > -9 && hp.bridge > -9 ? hm.bridge - hp.bridge : 0;
        if (Math.abs(x) > 0.05 && hp.temple > 0) x *= hm.temple / hp.temple;
      } else {
        const b = domBone(si, sw, v);
        if (b === BI.clavL || b === BI.clavR) {
          // JAP-64: a shoulder board and its stars move as one rigid piece along the shoulder's slope (one height and
          // one tilt per side), so the seven stars stay on the plate instead of splitting apart vertex by vertex
          const sd = b === BI.clavL ? 'L' : 'R', F = boardFit()[sd];
          // JAP-99: the flat 3 cm lift floated the Sovereign's star-bearing shoulder boards up by the neck; they now sit
          // down on the shoulder, shifted slightly outward to where the old shoulder pads sat
          if (info.eggs) { y += 0.014; x += (sd === 'L' ? 1 : -1) * 0.012; }
          else y += 0.03; // rigid lift
        }
        else {
          const onSleeve = info.uniform && (ARM_L.has(b) || ARM_R.has(b)) && !(b === BI.handL || b === BI.handR);
          const cy = ARM_L.has(b) ? (onSleeve ? sarms.L() : arms.L()) : ARM_R.has(b) ? (onSleeve ? sarms.R() : arms.R()) : TORSO_B.has(b) ? torso() : null;
          if (cy) { const [t, ang, rr, q] = cy[0].coords(x, y, z), a = cy[0].at(t, ang), c = cy[1].at(t, ang);
            const isCollar = info.uniform && TORSO_B.has(b) && y > 1.43 && Math.hypot(x, z) < 0.085;
            if (a > 0 && c > 0 && rr > 1e-4) { let d = clamp(a - c, -0.05, 0.05);
              // JAP-64: the uniform's stand collar is carried out around the thicker realistic neck
              if (isCollar) { d = Math.max(d, 0.016); collarV = true; }
              if (R.k === 'belt' && TORSO_B.has(b)) { const A = waistMax(t, ang); if (A > 0) d = Math.max(d, A - c - 0.0017); }
              d /= rr; x += q[0] * d; y += q[1] * d; z += q[2] * d; }
            else if (isCollar) { const rr0 = Math.hypot(x, z) || 1; x += x / rr0 * 0.016; z += z / rr0 * 0.016; collarV = true; } }
        }
      }
      if (collarV) y -= 0.03 * (1 - smooth(1.44, 1.50, PP[v * 3 + 1]));
      const q = nv * 3, q4 = nv * 4;
      B.P[q] = x * sc; B.P[q + 1] = y * sc; B.P[q + 2] = z * sc;
      if (nor) { B.N[q] = nor[v * 3]; B.N[q + 1] = nor[v * 3 + 1]; B.N[q + 2] = nor[v * 3 + 2]; } else B.N[q + 1] = 1;
      for (let k = 0; k < 4; k++) { B.SI[q4 + k] = si[v * 4 + k]; B.SW[q4 + k] = sw[v * 4 + k]; }
      B.C[q] = col[v * 3]; B.C[q + 1] = col[v * 3 + 1]; B.C[q + 2] = col[v * 3 + 2];
      B.R[nv] = ar[v]; B.S[nv] = as[v];
    }
    for (let t = R.i0; t < R.i1; t++) { const v = idx[t]; B.I[ni++] = v >= R.v0 && v < R.v1 ? first + (v - R.v0) : first; }
  }
  return { nv, ni };
}

// JAP-68: formal ceremonial judicial robes for the Supreme Court (the High Court). look[29] 5 = the Chief Justice,
// 6 = an Associate Justice (look[34] = seniority on the bench, 1..3). A full-length black gown hung from the
// shoulders to the ankles, standing clear of the body and the seat with soft pleats and no centre-back crease, wide
// bell sleeves, a white pleated jabot at the throat, and the rank marks:
//   Chief Justice: a gold-trimmed crimson velvet shoulder yoke, four gold cuff stripes, the gilt chain of office and medallion
//   Associate Justice: a burgundy velvet collar facing edged in silver, 1-3 silver sleeve bars by seniority, a small silver bench medallion
function robeClothGroups(g) {
  const out = [];
  g.userData.mats.forEach((m, i) => { if (i > 0 && /^people:cloth:(suit|fsuit|shirt|blouse|ftrouser|pants|sweater)\.webp$/.test(m.name || '')) { const q = g.groups.find((x) => x.materialIndex === i); if (q) out.push(q); } });
  return out;
}
function judicialRobe(g, L, sc, J) {
  const chief = L.uniform === 5, sen = Math.max(1, Math.min(3, (L.robeSen | 0) || 1));
  const grps = robeClothGroups(g); if (!grps.length) return;
  const gA = g.attributes, P = gA.position.array, SI = gA.skinIndex.array, SW = gA.skinWeight.array, idx = g.index.array;
  const ARM = new Set([BI.upperArmL, BI.foreArmL, BI.handL, BI.upperArmR, BI.foreArmR, BI.handR]);
  const armW = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (ARM.has(SI[v * 4 + k])) w += SW[v * 4 + k]; return w; };
  const clothV = new Set(); for (const q of grps) for (let t = q.start; t < q.start + q.count; t++) clothV.add(idx[t]);
  // radius envelope of the clothed body (arms left out) in a height band, by angle (0 = centre back)
  const NA = 72;
  const envelope = (y0, y1, arms = false) => {
    const R = new Float32Array(NA).fill(-1);
    for (const v of clothV) {
      const x = P[v*3] / sc, y = P[v*3+1] / sc, z = P[v*3+2] / sc;
      if (y < y0 || y > y1 || (!arms && armW(v) > 0.25) || Math.abs(x) > 0.24) continue;
      const a = Math.atan2(x, -z), r = Math.hypot(x, z);
      const ia = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA;
      if (r > R[ia]) R[ia] = r;
    }
    for (let pass = 0; pass < 10; pass++) { let empty = 0; const Q = R.slice();
      for (let i = 0; i < NA; i++) if (Q[i] < 0) { const l = Q[(i + NA - 1) % NA], r = Q[(i + 1) % NA]; if (l >= 0 || r >= 0) R[i] = l >= 0 && r >= 0 ? (l + r) / 2 : Math.max(l, r); else empty++; }
      if (!empty) break; }
    if (R.some((r) => r < 0)) return null;
    const env = new Float32Array(NA), sm = new Float32Array(NA), W = 8;
    for (let i = 0; i < NA; i++) { let m = 0; for (let k = -W; k <= W; k++) m = Math.max(m, R[(i + k + NA) % NA]); env[i] = m; }
    for (let i = 0; i < NA; i++) { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { s += env[(i + k + NA) % NA]; n++; } sm[i] = s / n; }
    return (a) => { const f = (a + Math.PI) / (2 * Math.PI) * NA, i = Math.floor(f), t = f - i; return sm[((i % NA) + NA) % NA] * (1 - t) + sm[(((i + 1) % NA) + NA) % NA] * t; };
  };
  const hipR = envelope(0.78, 1.04), chestR = envelope(1.2, 1.36), shR = envelope(1.36, 1.45, true);
  if (!hipR || !chestR || !shR) return;
  console.warn('ROBE', sc, JSON.stringify(J.upperArmL), JSON.stringify([0,1.57,3.14].map(a=>[hipR(a),chestR(a),shR(a)])), clothV.size);
  // ---- buffers of new robe geometry
  const out = [], tris = [];
  const C3 = (h) => { const c = new THREE.Color().setHex(h); return [c.r, c.g, c.b]; };
  const BLACK = C3(0x101012), GOLD = C3(0xd9b24c), SILVER = C3(0xc9ccd3), CRIMSON = C3(0x6e1220), BURG = C3(0x4e1422), WHITE = C3(0xf3f1ea), BRONZE = C3(0x9c7a45);
  const HIPB = [BI.hips, 0, 0, 0], vert = (x, y, z, n, col, rough, skin) => { out.push([x * sc, y * sc, z * sc, n[0], n[1], n[2], col, rough, skin]); return out.length - 1; };
  const bodySkin = (y) => { // hips low, spine at the waist, chest at the shoulders
    if (y < 0.9) return [HIPB, [1, 0, 0, 0]];
    if (y < 1.12) { const t = (y - 0.9) / 0.22; return [[BI.hips, BI.spine, 0, 0], [1 - t, t, 0, 0]]; }
    const t = Math.min(1, (y - 1.12) / 0.2); return [[BI.spine, BI.chest, 0, 0], [1 - t, t, 0, 0]];
  };
  const lerp3 = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
  const wind = (from) => { for (let t = from; t < tris.length; t += 3) {
    const a = out[tris[t]], b = out[tris[t+1]], c = out[tris[t+2]];
    const e1 = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], e2 = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    const n = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]];
    if (n[0]*a[3] + n[1]*a[4] + n[2]*a[5] < 0) { const q = tris[t+1]; tris[t+1] = tris[t+2]; tris[t+2] = q; } } };

  // ---- the gown: shoulders to ankles
  const yTop = 1.452, yHem = 0.075, NY = 40, NS = 144, NP = 24;
  const base = (y, a) => {
    if (y >= 1.06) { const t = smooth(1.06, 1.40, y); return lerp1(hipR(a), lerp1(chestR(a), shR(a), smooth(1.3, 1.42, y)), t); }
    return hipR(a);
  };
  const lerp1 = (a, b, t) => a * (1 - t) + b * t;
  const frontDrop = (a) => 0.05 * Math.pow(Math.max(0, -Math.cos(a)), 1.5);   // a = +-pi at centre front
  const gownR = (y, a) => {
    const drop = Math.max(0, 1.0 - y);            // below the hips the gown falls straight and flares
    let r = base(Math.min(y, 1.40), a) + 0.012 + drop * 0.11;
    if (y > 1.34) r = Math.max(r, shR(a) * 0.98 + 0.008);
    const pl = Math.cos(a * NP), depth = 0.004 + 0.014 * smooth(1.1, 0.5, y);
    r += depth * Math.sign(pl) * Math.pow(Math.abs(pl), 0.6) * smooth(1.36, 1.2, y);
    return r;
  };
  const rows = [];
  for (let j = 0; j <= NY; j++) {
    const yb = yTop - (yTop - yHem) * (j / NY), row = [];
    for (let i = 0; i <= NS; i++) {
      const a = -Math.PI + (i / NS) * 2 * Math.PI, r = gownR(yb, a);
      const pl = Math.cos(a * NP), shade = 1 - 0.24 * (0.5 - 0.5 * pl) * smooth(1.36, 1.2, yb) - 0.1 * smooth(0.16, 0.075, yb);
      const n = [Math.sin(a), 0.08, -Math.cos(a)]; const nl = Math.hypot(...n);
      row.push(vert(Math.sin(a) * r, yb - frontDrop(a) * smooth(1.15, yTop, yb), -Math.cos(a) * r, n.map((q) => q / nl), BLACK.map((c) => c * shade), 0.86, bodySkin(yb)));
    }
    rows.push(row);
  }
  let t0 = tris.length;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NS; i++) { const a = rows[j][i], b = rows[j][i+1], c = rows[j+1][i], d = rows[j+1][i+1]; tris.push(a, c, b, b, c, d); }
  wind(t0);
  // hem rim and inner lining
  const rimO = [], rimI = [], IN = [];
  for (let i = 0; i <= NS; i++) {
    const a = -Math.PI + (i / NS) * 2 * Math.PI, r = gownR(yHem, a), rt = gownR(yTop, a);
    rimO.push(vert(Math.sin(a) * r, yHem, -Math.cos(a) * r, [0, -1, 0], BLACK.map((c) => c * 0.8), 0.86, bodySkin(yHem)));
    rimI.push(vert(Math.sin(a) * (r - 0.006), yHem, -Math.cos(a) * (r - 0.006), [0, -1, 0], BLACK.map((c) => c * 0.65), 0.9, bodySkin(yHem)));
    IN.push(vert(Math.sin(a) * (rt - 0.006), yTop - 0.004, -Math.cos(a) * (rt - 0.006), [-Math.sin(a), 0, Math.cos(a)], BLACK.map((c) => c * 0.5), 0.9, bodySkin(yTop)));
  }
  t0 = tris.length;
  for (let i = 0; i < NS; i++) { tris.push(rimO[i], rimI[i], rimO[i+1], rimO[i+1], rimI[i], rimI[i+1]); tris.push(rimI[i], IN[i], rimI[i+1], rimI[i+1], IN[i], IN[i+1]); }
  wind(t0);
  // shoulder cap: close the top of the gown over the shoulders toward the neck
  const neckR = 0.07, capRows = [];
  for (const [k, f] of [[0, 0], [1, 0.34], [2, 0.66], [3, 0.9]]) {
    const row = [];
    for (let i = 0; i <= NS; i++) { const a = -Math.PI + (i / NS) * 2 * Math.PI, r0 = gownR(yTop, a), r = r0 + (neckR + 0.004 - r0) * f;
      const y = yTop - 0.004 + 0.014 * f;
      row.push(vert(Math.sin(a) * r, y, -Math.cos(a) * r, [Math.sin(a) * 0.3, 1, -Math.cos(a) * 0.3], BLACK, 0.86, [[BI.chest, 0, 0, 0], [1, 0, 0, 0]])); }
    capRows.push(row);
  }
  t0 = tris.length;
  for (let j = 0; j < 3; j++) for (let i = 0; i < NS; i++) { const a = capRows[j][i], b = capRows[j][i+1], c = capRows[j+1][i], d = capRows[j+1][i+1]; tris.push(a, c, b, b, c, d); }
  wind(t0);

  // ---- helpers for bands / discs on a surface
  const appendAll = () => {};
  // store pieces and append at end
  judicialRobe.finish = null;
  // ---- sleeves: wide bells from the shoulder down over the forearm, following the arm bones
  for (const sd of ['L', 'R']) {
    const S = J['upperArm' + sd], E = J['foreArm' + sd], Hh = J['hand' + sd]; if (!S || !E || !Hh) continue;
    const bU = BI['upperArm' + sd], bF = BI['foreArm' + sd];
    const pts = [S, E, Hh];
    // centreline samples: t from 0 (shoulder) to 1 (wrist)
    const at = (t) => { // t in [0,1] shoulder->wrist, elbow at ~0.52
      if (t < 0.52) { const u = t / 0.52; return [lerp3(S, E, u), lerp3(norm3(sub3(E, S)), norm3(sub3(Hh, E)), smooth(0.3, 0.52, t) * 0.5)]; }
      const u = (t - 0.52) / 0.48; return [lerp3(E, Hh, u), lerp3(norm3(sub3(E, S)), norm3(sub3(Hh, E)), 0.5 + 0.5 * smooth(0.52, 0.75, t))];
    };
    const NT = 16, NSEG = 28, srows = [], tEnd = 1.0;
    for (let j = 0; j <= NT; j++) {
      const t = -0.04 + (tEnd + 0.04) * (j / NT), [c, d] = at(Math.max(0, Math.min(1, t)));
      const cc = t < 0 ? [c[0] + d[0] * t * len3(sub3(E, S)), c[1] + d[1] * t * len3(sub3(E, S)), c[2] + d[2] * t * len3(sub3(E, S))] : c;
      // frame perpendicular to d
      const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let u1 = norm3(cross3(d, up)), u2 = norm3(cross3(d, u1));
      const rad = 0.07 + 0.052 * Math.pow(Math.max(0, t), 1.5) - 0.006 * smooth(0.9, 1.0, t);
      const row = [];
      const wF = smooth(0.42, 0.62, t);
      for (let i = 0; i <= NSEG; i++) {
        const ph = i / NSEG * Math.PI * 2, fold = 1 + 0.035 * Math.cos(ph * 8) * smooth(0.2, 0.9, t);
        const rr = rad * fold, ox = u1[0] * Math.cos(ph) + u2[0] * Math.sin(ph), oy = u1[1] * Math.cos(ph) + u2[1] * Math.sin(ph), oz = u1[2] * Math.cos(ph) + u2[2] * Math.sin(ph);
        const shade = 1 - 0.1 * (0.5 - 0.5 * Math.cos(ph * 8)) * smooth(0.2, 0.9, t);
        row.push({ p: [cc[0] + ox * rr, cc[1] + oy * rr, cc[2] + oz * rr], n: [ox, oy, oz], shade, skin: [[bU, bF, 0, 0], [1 - wF, wF, 0, 0]], c: cc, d, rr, u1, u2, ph });
      }
      srows.push(row);
    }
    const ids = srows.map((row) => row.map((q) => vert(q.p[0], q.p[1], q.p[2], q.n, BLACK.map((c) => c * q.shade), 0.86, q.skin)));
    t0 = tris.length;
    for (let j = 0; j < NT; j++) for (let i = 0; i < NSEG; i++) { const a = ids[j][i], b = ids[j][i+1], c = ids[j+1][i], d = ids[j+1][i+1]; tris.push(a, c, b, b, c, d); }
    wind(t0);
    // cuff lining
    const last = srows[NT], lin = last.map((q) => vert(q.c[0] + (q.p[0] - q.c[0]) * 0.8, q.c[1] + (q.p[1] - q.c[1]) * 0.8, q.c[2] + (q.p[2] - q.c[2]) * 0.8, [-q.n[0], -q.n[1], -q.n[2]], BLACK.map((c) => c * 0.5), 0.9, q.skin));
    t0 = tris.length;
    for (let i = 0; i < NSEG; i++) { tris.push(ids[NT][i], lin[i], ids[NT][i+1], ids[NT][i+1], lin[i], lin[i+1]); }
    wind(t0);
    // rank stripes round the cuff: Chief = four gold stripes; Associate = 1..3 silver bars by seniority
    const nStr = chief ? 4 : sen, col = chief ? GOLD : SILVER, wdt = chief ? 0.012 : 0.016, gapS = chief ? 0.012 : 0.014;
    for (let k = 0; k < nStr; k++) {
      const tA = 0.86 - k * (wdt + gapS) / 0.27 * 0.27, tt0 = 0.885 - k * 0.075 / 1 - (chief ? 0 : 0), tHi = 0.885 - k * ((wdt + gapS) / 0.27), tLo = tHi - wdt / 0.27;
      const ring = [];
      for (const t of [tHi, tLo]) {
        const j = (t + 0.04) / (tEnd + 0.04) * NT, j0 = Math.floor(j), f = j - j0, row = [];
        for (let i = 0; i <= NSEG; i++) { const A = srows[Math.min(NT, j0)][i], Bq = srows[Math.min(NT, j0 + 1)][i];
          const p = lerp3(A.p, Bq.p, f), n = A.n; row.push(vert(p[0] + n[0] * 0.0025, p[1] + n[1] * 0.0025, p[2] + n[2] * 0.0025, n, col, 0.3, A.skin)); }
        ring.push(row);
      }
      t0 = tris.length;
      for (let i = 0; i < NSEG; i++) { const a = ring[0][i], b = ring[0][i+1], c = ring[1][i], d = ring[1][i+1]; tris.push(a, c, b, b, c, d); }
      wind(t0);
    }
  }

  // ---- collar: the stand band round the neck, and the white pleated jabot falling on the chest
  const chestSkin = [[BI.chest, 0, 0, 0], [1, 0, 0, 0]];
  const facing = chief ? CRIMSON : BURG, trim = chief ? GOLD : SILVER;
  const neckY0 = 1.43, neckY1 = 1.49, nR = 0.066;
  const band = [];
  for (const y of [neckY1, neckY0]) { const row = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; row.push(vert(Math.sin(a) * nR, y, Math.cos(a) * nR * 1.05 - 0.004, [Math.sin(a), 0, Math.cos(a)], facing, 0.9, chestSkin)); } band.push(row); }
  t0 = tris.length; for (let i = 0; i < 48; i++) { const a = band[0][i], b = band[0][i+1], c = band[1][i], d = band[1][i+1]; tris.push(a, c, b, b, c, d); } wind(t0);
  // trim line at the band's lower edge (gold for the Chief, silver for associates)
  const tr = [];
  for (const y of [neckY0 + 0.006, neckY0 - 0.004]) { const row = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; row.push(vert(Math.sin(a) * (nR + 0.002), y, Math.cos(a) * (nR + 0.002) * 1.05 - 0.004, [Math.sin(a), 0, Math.cos(a)], trim, 0.3, chestSkin)); } tr.push(row); }
  t0 = tris.length; for (let i = 0; i < 48; i++) { const a = tr[0][i], b = tr[0][i+1], c = tr[1][i], d = tr[1][i+1]; tris.push(a, c, b, b, c, d); } wind(t0);

  // surface of the gown front at the chest, for things laid on it
  const frontZ = (y, x) => { // march from the front
    for (let a = Math.PI - 1.2; a <= Math.PI + 1.2; a += 0.005) { const r = gownR(y, a); const xx = Math.sin(a) * r; if (Math.abs(xx - x) < 0.004 && Math.cos(a) < 0) return -Math.cos(a) * r; }
    return 0.14;
  };
  // jabot: two white pleated falls from the throat down the chest
  for (const s of [1, -1]) {
    const jrows = [];
    for (let j = 0; j <= 8; j++) { const t = j / 8, y = 1.435 - 0.2 * t, row = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, x = s * (0.004 + u * (0.03 + 0.012 * t)), pleat = Math.cos(u * Math.PI * 6);
        const z = frontZ(y, x) + 0.006 + 0.0025 * pleat;
        row.push(vert(x, y, z, [0, 0.1, 1], WHITE.map((c) => c * (0.9 + 0.1 * pleat)), 0.7, chestSkin)); }
      jrows.push(row); }
    t0 = tris.length; for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { const a = jrows[j][i], b = jrows[j][i+1], c = jrows[j+1][i], d = jrows[j+1][i+1]; tris.push(a, c, b, b, c, d); } wind(t0);
  }

  // ---- shoulder mantles: rounded covers over each shoulder, so the suit's shoulders never rise through the gown top
  for (const sd of ['L', 'R']) {
    const S = J['upperArm' + sd]; if (!S) continue;
    const cx = S[0] * 0.78, cz = S[2], rx = 0.13, rz = 0.135, NU = 10, NV = 28;
    const yBase = yTop - 0.03, hgt = 0.112;
    const rings = [];
    for (let j = 0; j <= NU; j++) {
      const ph = (j / NU) * Math.PI / 2, row = [];
      const rr = Math.cos(ph), yy = yBase + hgt * Math.sin(ph);
      for (let i = 0; i <= NV; i++) {
        const t = i / NV * Math.PI * 2, nx = Math.cos(t), nz = Math.sin(t);
        const n = norm3([nx * Math.cos(ph) / rx, Math.sin(ph) / hgt + 0.001, nz * Math.cos(ph) / rz]);
        row.push(vert(cx + nx * rx * rr, yy, cz + nz * rz * rr, n, (chief ? CRIMSON : BURG), 0.9, [[BI.chest, 0, 0, 0], [1, 0, 0, 0]]));
      }
      rings.push(row);
    }
    const t0 = tris.length;
    for (let j = 0; j < NU; j++) for (let i = 0; i < NV; i++) { const a = rings[j][i], b = rings[j][i+1], c = rings[j+1][i], d = rings[j+1][i+1]; tris.push(a, c, b, b, c, d); }
    wind(t0);
  }

  // ---- yoke / collar facing over the shoulders
  // Chief: gold-trimmed crimson velvet shoulder yoke; Associate: burgundy velvet collar facing from the neck over the shoulders
  {
    const yk = [];
    const K = chief ? 3 : 2;
    for (let k = 0; k <= K; k++) { const f = k / K, row = [];
      for (let i = 0; i <= NS; i++) { const a = -Math.PI + (i / NS) * 2 * Math.PI;
        const rIn = neckR + 0.008, rOut = gownR(yTop, a) + 0.003, fOut = chief ? 1 : 0.62;
        const ff = f * fOut, r = rOut + (rIn - rOut) * ff, y = yTop - 0.004 + 0.014 * (1 - ff) + 0.004;
        const edge = k === K;
        row.push(vert(Math.sin(a) * r, y, -Math.cos(a) * r, [Math.sin(a) * 0.4, 1, -Math.cos(a) * 0.4], edge ? GOLD : facing, edge ? 0.3 : 0.92, chestSkin)); }
      yk.push(row); }
    t0 = tris.length; for (let j = 0; j < K; j++) for (let i = 0; i < NS; i++) { const a = yk[j][i], b = yk[j][i+1], c = yk[j+1][i], d = yk[j+1][i+1]; tris.push(a, c, b, b, c, d); } wind(t0);
  }

  // ---- medallions on the chest, hung from chains
  const disc = (cx, cy, rad, col, rim, skin, thick = 0.006) => {
    const z = frontZ(cy, cx) + 0.012, NB = 28;
    const c0 = vert(cx, cy, z + thick, [0, 0, 1], col, 0.25, skin);
    const ring = [], ringB = [];
    for (let q = 0; q < NB; q++) { const u = q / NB * Math.PI * 2; ring.push(vert(cx + Math.cos(u) * rad, cy + Math.sin(u) * rad, z + thick * 0.6, [0, 0, 1], rim, 0.25, skin)); ringB.push(vert(cx + Math.cos(u) * rad, cy + Math.sin(u) * rad, z - 0.002, [Math.cos(u), Math.sin(u), 0], rim, 0.3, skin)); }
    let t0 = tris.length; for (let q = 0; q < NB; q++) tris.push(c0, ring[q], ring[(q + 1) % NB]);
    for (let q = 0; q < NB; q++) { const q1 = (q + 1) % NB; tris.push(ring[q], ringB[q], ring[q1], ring[q1], ringB[q], ringB[q1]); }
    wind(t0);
    // inner boss
    const b0 = vert(cx, cy, z + thick + 0.002, [0, 0, 1], rim, 0.22, skin), br = [];
    for (let q = 0; q < NB; q++) { const u = q / NB * Math.PI * 2; br.push(vert(cx + Math.cos(u) * rad * 0.55, cy + Math.sin(u) * rad * 0.55, z + thick + 0.0005, [0, 0, 1], col, 0.25, skin)); }
    t0 = tris.length; for (let q = 0; q < NB; q++) tris.push(b0, br[q], br[(q + 1) % NB]); wind(t0);
  };
  const chain = (col, yMed, wide) => {
    // links from the collar sides down to the medallion
    const NL = 22;
    for (let k = 0; k <= NL; k++) { const t = k / NL, x = (t - 0.5) * 2 * wide, y = 1.43 - (1.43 - yMed) * (1 - Math.pow(Math.abs(t - 0.5) * 2, 1.6)) - 0.0;
      const yy = (yMed + 0.012) + (yTop - 0.004 - yMed - 0.012) * Math.pow(Math.abs(t - 0.5) * 2, 1.5);
      const z = frontZ(yy, x) + 0.01, rr = 0.0065;
      const c0 = vert(x, yy, z + 0.004, [0, 0, 1], col, 0.25, chestSkin), ring = [];
      for (let q = 0; q < 8; q++) { const u = q / 8 * Math.PI * 2; ring.push(vert(x + Math.cos(u) * rr, yy + Math.sin(u) * rr * 0.8, z + 0.002, [0, 0, 1], k % 2 ? col : col.map((c) => c * 0.8), 0.25, chestSkin)); }
      const t0 = tris.length; for (let q = 0; q < 8; q++) tris.push(c0, ring[q], ring[(q + 1) % 8]); wind(t0);
    }
  };
  if (chief) { chain(GOLD, 1.19, 0.085); disc(0, 1.17, 0.034, GOLD, C3(0xf1d27a), chestSkin, 0.008); }
  else { chain(SILVER, 1.31, 0.06); disc(0, 1.295, 0.02, SILVER, C3(0xe6e8ee), chestSkin, 0.005); }

  // ---- append to the figure, in the suit's cloth group material
  const mi = g.userData.mats.findIndex((m, i) => i > 0 && /^people:cloth:(suit|fsuit)\.webp$/.test(m.name || ''));
  if (mi < 0) return;
  const nv0 = P.length / 3, add = out.length, addI = tris.length;
  const grow = (arr, k, fill) => { const n = new arr.constructor(arr.length + add * k); n.set(arr); if (fill) for (let i = 0; i < add; i++) fill(n, nv0 + i, out[i]); return n; };
  const put = (name, k) => grow(gA[name].array, 3, (n, i, v) => { n[i*3] = v[k]; n[i*3+1] = v[k+1]; n[i*3+2] = v[k+2]; });
  const newAttr = {};
  newAttr.position = put('position', 0);
  newAttr.normal = put('normal', 3);
  if (gA.uv) newAttr.uv = grow(gA.uv.array, 2);
  newAttr.color = grow(gA.color.array, 3, (n, i, v) => { for (let k = 0; k < 3; k++) n[i*3+k] = v[6][k]; });
  newAttr.skinIndex = grow(gA.skinIndex.array, 4, (n, i, v) => { for (let k = 0; k < 4; k++) n[i*4+k] = v[8][0][k]; });
  newAttr.skinWeight = grow(gA.skinWeight.array, 4, (n, i, v) => { for (let k = 0; k < 4; k++) n[i*4+k] = v[8][1][k]; });
  if (gA.aTint2) newAttr.aTint2 = grow(gA.aTint2.array, 3, (n, i, v) => { for (let k = 0; k < 3; k++) n[i*3+k] = v[6][k] * 0.92; });
  for (const k of ['aBeard', 'aMix']) if (gA[k]) newAttr[k] = grow(gA[k].array, gA[k].itemSize);
  if (gA.aRough) newAttr.aRough = grow(gA.aRough.array, 1, (n, i, v) => { n[i] = v[7]; });
  if (gA.aStr) newAttr.aStr = grow(gA.aStr.array, 1, (n, i) => { n[i] = 2; });
  for (const [k, arr] of Object.entries(newAttr)) g.setAttribute(k, new THREE.BufferAttribute(arr, gA[k].itemSize));
  const ni0 = idx.length;
  const Idx = ni0 + addI > 65535 && !(idx instanceof Uint32Array) ? new Uint32Array(ni0 + addI) : new idx.constructor(ni0 + addI);
  Idx.set(idx); for (let t = 0; t < addI; t++) Idx[ni0 + t] = nv0 + tris[t];
  g.setIndex(new THREE.BufferAttribute(Idx, 1));
  g.addGroup(ni0, addI, mi);
  { const PP = g.attributes.position.array; let mx=-9, mn=9; for (let i=nv0;i<nv0+add;i++){ mx=Math.max(mx,PP[i*3+1]); mn=Math.min(mn,PP[i*3+1]); } let sm=-9; for (const v of clothV) sm=Math.max(sm,P[v*3+1]); console.warn('ROBEY', mn, mx, 'suitTop', sm, 'chest', J.chest, 'groups', JSON.stringify(g.groups.map(q=>[q.start,q.count,q.materialIndex]))); }
  g.userData.robe = { chief, sen };
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross3 = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];

// JAP-68: hair must never poke through the top of a peaked cap / naval or military cover. The cover is fitted to the
// realistic head, but a full haircut can rise through its flat crown (a brown patch in the middle of the white naval
// cover). Any hair above the cover's crown is pressed down just under it, and hair inside the crown is kept inside it.
function coverHair(g, L, sc, J) {
  const cover = covered(L);
  if (!cover || !J.eyeL) return;
  const mats = g.userData.mats, idx = g.index.array, P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const hairV = new Set(), accV = new Set();
  g.groups.forEach((q) => {
    const nm = mats[q.materialIndex]?.name || '';
    // hair, and the scalp skin under it (a close crop shows the scalp itself through the crown)
    if (nm.startsWith('people:hair:') || (nm.startsWith('people:skin:') && q.materialIndex === 0)) { for (let t = q.start; t < q.start + q.count; t++) hairV.add(idx[t]); }
    else if (q.materialIndex > 0 && !nm.startsWith('people:')) { for (let t = q.start; t < q.start + q.count; t++) accV.add(idx[t]); }
  });
  if (!hairV.size || !accV.size) return;
  const eyeY = J.eyeL[1] * sc;
  // the cover: accessory vertices on the head above the brow band
  const capV = [];
  for (const v of accV) {
    let hw = 0; for (let k = 0; k < 4; k++) if (SI[v*4+k] === BI.head) hw += SW[v*4+k];
    if (hw > 0.5 && P[v*3+1] > eyeY + 0.03 * sc) capV.push(v);
  }
  if (capV.length < 20) return;
  let capTop = -9, cx = 0, cz = 0;
  for (const v of capV) { capTop = Math.max(capTop, P[v*3+1]); cx += P[v*3]; cz += P[v*3+2]; }
  cx /= capV.length; cz /= capV.length;
  // crown underside: the cap top centre is the lowest point of the flat crown top; use the top's lower rim
  const topBand = capV.filter((v) => P[v*3+1] > capTop - 0.03 * sc);
  let rimLo = capTop; for (const v of topBand) rimLo = Math.min(rimLo, P[v*3+1]);
  const limit = rimLo - 0.004 * sc;
  // crown radius by angle near the top, to keep hair inside the crown walls
  const NA = 36, CR = new Float32Array(NA).fill(9);
  for (const v of topBand) { const x = P[v*3] - cx, z = P[v*3+2] - cz, a = Math.atan2(x, z), r = Math.hypot(x, z); const i = ((Math.round((a + Math.PI) / (2 * Math.PI) * NA) % NA) + NA) % NA; CR[i] = Math.min(CR[i], r); }
  let moved = 0;
  for (const v of hairV) {
    const y = P[v*3+1];
    if (y <= limit) continue;
    P[v*3+1] = limit - (y - limit) * 0.05;   // squash the poking dome flat just under the crown
    moved++;
  }
  g.attributes.position.needsUpdate = true;
  g.userData.coverHair = { moved, limit }; console.warn('COVER', moved, limit, rimLo, capTop, capV.length);
}

// ------------------------------------------------------------------ the crowds' bodies (the battlefield, the parade ground)
// MakeHuman's CC0 low-poly whole bodies (assets/people/proxies.json, built by tools/people/proxy.py), bound to the body as
// a garment is. Fetched only when a crowd needs them, after the people themselves.
let PROXIES = null;
export function loadProxies() {
  if (PROXIES) return PROXIES;
  PROXIES = (async () => {
    if (!HUMAN.loading || !(await HUMAN.loading)) return null;
    const r = await fetch(BASE + 'proxies.json' + (VER ? '?v=' + VER : ''));
    if (!r.ok) throw new Error('proxies ' + r.status);
    const man = await r.json(), out = {};
    for (const [k, w] of Object.entries(man.wear)) { const a = arrs(await bin(w.bin), w.arrays); out[k] = { ...w, ...a, bw: wearWeights(a.refs, a.w, w.n) }; }
    return out;
  })().catch((e) => { console.warn('proxies', e); PROXIES = null; return null; });
  return PROXIES;
}
// One of those bodies shaped for a look (sex, age, build, people, face) and fitted onto the game's skeleton in its bind
// pose: positions and normals per binding vertex (metres, at the person's own height), the render mesh over them (rv,
// uv, t), each binding vertex's four bones and weights on the game's 25 bones, and the skin's texture (light and shade
// only, as everyone's: the person's own colour is applied by whoever draws them).
export function proxyFigure(W, L, J, sc, opts = {}) {
  if (!HUMAN.ready || !W || !J?.eyeL) return null;
  const par = bodyParams(L, opts), P = morph(par), T = fitBones(P, J);
  const n = W.n, G = wearOn(W, P), pos = new Float32Array(n * 3);
  skinInto(T, G, W.bw.wi, W.bw.ww, n, pos, sc);
  const nrm = weldNormals(pos, n, W.rv, W.t, null);
  const age = par.mAge < 0.64 ? 'young' : par.mAge < 0.8 ? 'middleage' : 'old';
  const skin = MAN.skins[`${par.people}_${par.sex}_${age}`] || MAN.skins[`caucasian_${par.sex}_${age}`] || MAN.skins[`caucasian_${par.sex}_middleage`];
  return { n, pos, nrm, rv: W.rv, uv: W.uv, t: W.t, wi: W.bw.wi, ww: W.bw.ww, skin, skinURL: BASE + skin + (VER ? '?v=' + VER : ''), people: par.people, sex: par.sex };
}
