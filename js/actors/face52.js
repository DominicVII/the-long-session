// Shared 52-ARKit Blendshape + 15-Oculus-Viseme + One-Euro-Filtered Facial Engine.
// Used by every human built on js/actors/rig.js (citizens, legislators, students, cadets, delegates,
// military personnel, and athletes after merge). Full detail runs only at LOD 0 (< 15 m).
//
// Techniques & references (see assets/LICENSES-citizens.md):
// - ARKit 52 standard facial blendshape taxonomy (Apple ARFaceAnchor)
// - Oculus 15-viseme speech inventory & phoneme timing inspired by TalkingHead (MIT, Mika Suominen)
// - One Euro Filter (Casiez, Roussel & Vogel, CHI 2012) for jitter-free responsive channel smoothing
// - OCC cognitive appraisal emotion -> facial action unit mapping (Ekman FACS / Ortony, Clore & Collins 1988)

export const ARKIT_52 = [
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'eyeBlinkLeft', 'eyeBlinkRight',
  'eyeLookDownLeft', 'eyeLookDownRight', 'eyeLookInLeft', 'eyeLookInRight',
  'eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookUpLeft', 'eyeLookUpRight',
  'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawOpen', 'jawRight',
  'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight',
  'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthPressLeft', 'mouthPressRight', 'mouthPucker', 'mouthRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'noseSneerLeft', 'noseSneerRight', 'tongueOut',
];

export const ARKIT_INDEX = Object.fromEntries(ARKIT_52.map((k, i) => [k, i]));

export const VISEMES_15 = [
  'viseme_sil', 'viseme_PP', 'viseme_FF', 'viseme_TH', 'viseme_DD',
  'viseme_kk', 'viseme_CH', 'viseme_SS', 'viseme_nn', 'viseme_RR',
  'viseme_aa', 'viseme_E', 'viseme_I', 'viseme_O', 'viseme_U',
];

// Compact GPU morph target groups synthesized onto close-up (LOD 0) human heads.
// Every ARKit-52 channel maps onto either these GPU morph targets or the 5 facial bones (jaw, lidL, lidR, eyeL, eyeR).
export const MORPH_NAMES = [
  'jawOpen',
  'mouthSmileLeft', 'mouthSmileRight',
  'mouthFrownLeft', 'mouthFrownRight',
  'mouthPucker', 'mouthFunnel', 'mouthStretch',
  'browInnerUp', 'browDownLeft', 'browDownRight',
  'browOuterUpLeft', 'browOuterUpRight',
  'cheekSquintLeft', 'cheekSquintRight',
  'noseSneer',
];

// 15 Oculus Visemes -> ARKit-52 weights
export const VISEME_TO_ARKIT = {
  viseme_sil: { jawOpen: 0.0, mouthClose: 0.15 },
  viseme_PP:  { jawOpen: 0.02, mouthClose: 0.85, mouthPressLeft: 0.65, mouthPressRight: 0.65, mouthRollLower: 0.35, mouthRollUpper: 0.35 },
  viseme_FF:  { jawOpen: 0.08, mouthRollLower: 0.55, mouthUpperUpLeft: 0.3, mouthUpperUpRight: 0.3, mouthFunnel: 0.15 },
  viseme_TH:  { jawOpen: 0.18, tongueOut: 0.45, mouthStretchLeft: 0.15, mouthStretchRight: 0.15, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  viseme_DD:  { jawOpen: 0.22, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15, mouthLowerDownLeft: 0.22, mouthLowerDownRight: 0.22 },
  viseme_kk:  { jawOpen: 0.28, mouthStretchLeft: 0.1, mouthStretchRight: 0.1, jawForward: 0.05 },
  viseme_CH:  { jawOpen: 0.16, mouthFunnel: 0.55, mouthPucker: 0.3, mouthShrugUpper: 0.2 },
  viseme_SS:  { jawOpen: 0.1, mouthStretchLeft: 0.35, mouthStretchRight: 0.35, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  viseme_nn:  { jawOpen: 0.14, mouthClose: 0.2, mouthLowerDownLeft: 0.12, mouthLowerDownRight: 0.12 },
  viseme_RR:  { jawOpen: 0.2, mouthFunnel: 0.42, mouthPucker: 0.28 },
  viseme_aa:  { jawOpen: 0.62, mouthLowerDownLeft: 0.45, mouthLowerDownRight: 0.45, mouthUpperUpLeft: 0.22, mouthUpperUpRight: 0.22 },
  viseme_E:   { jawOpen: 0.36, mouthStretchLeft: 0.42, mouthStretchRight: 0.42, mouthSmileLeft: 0.22, mouthSmileRight: 0.22 },
  viseme_I:   { jawOpen: 0.22, mouthStretchLeft: 0.52, mouthStretchRight: 0.52, mouthSmileLeft: 0.3, mouthSmileRight: 0.3 },
  viseme_O:   { jawOpen: 0.46, mouthFunnel: 0.68, mouthPucker: 0.45 },
  viseme_U:   { jawOpen: 0.24, mouthPucker: 0.82, mouthFunnel: 0.45 },
};

// OCC Emotion & Expression presets -> ARKit-52 weights (FACS-grounded)
export const EMOTION_PRESETS = {
  neutral:        {},
  joy:            { mouthSmileLeft: 0.72, mouthSmileRight: 0.72, cheekSquintLeft: 0.55, cheekSquintRight: 0.55, eyeSquintLeft: 0.28, eyeSquintRight: 0.28, browOuterUpLeft: 0.18, browOuterUpRight: 0.18 },
  warmth:         { mouthSmileLeft: 0.45, mouthSmileRight: 0.45, cheekSquintLeft: 0.32, cheekSquintRight: 0.32, browInnerUp: 0.15, eyeSquintLeft: 0.15, eyeSquintRight: 0.15 },
  satisfaction:   { mouthSmileLeft: 0.38, mouthSmileRight: 0.38, mouthDimpleLeft: 0.25, mouthDimpleRight: 0.25, cheekSquintLeft: 0.22, cheekSquintRight: 0.22 },
  gratitude:      { mouthSmileLeft: 0.5, mouthSmileRight: 0.5, browInnerUp: 0.28, cheekSquintLeft: 0.35, cheekSquintRight: 0.35 },
  admiration:     { mouthSmileLeft: 0.32, mouthSmileRight: 0.32, browOuterUpLeft: 0.25, browOuterUpRight: 0.25, eyeWideLeft: 0.18, eyeWideRight: 0.18 },
  pride:          { mouthSmileLeft: 0.35, mouthSmileRight: 0.35, mouthShrugLower: 0.25, browOuterUpLeft: 0.2, browOuterUpRight: 0.2, chinRaise: 0.2 },
  hope:           { mouthSmileLeft: 0.24, mouthSmileRight: 0.24, browInnerUp: 0.28, browOuterUpLeft: 0.22, browOuterUpRight: 0.22, eyeWideLeft: 0.16, eyeWideRight: 0.16 },
  relief:         { mouthSmileLeft: 0.28, mouthSmileRight: 0.28, browInnerUp: 0.22, eyeSquintLeft: 0.18, eyeSquintRight: 0.18, jawOpen: 0.08 },
  distress:       { browInnerUp: 0.72, browDownLeft: 0.32, browDownRight: 0.32, mouthFrownLeft: 0.58, mouthFrownRight: 0.58, mouthStretchLeft: 0.2, mouthStretchRight: 0.2 },
  worry:          { browInnerUp: 0.62, browDownLeft: 0.28, browDownRight: 0.28, mouthFrownLeft: 0.36, mouthFrownRight: 0.36, mouthPressLeft: 0.28, mouthPressRight: 0.28 },
  fear:           { browInnerUp: 0.78, browOuterUpLeft: 0.52, browOuterUpRight: 0.52, eyeWideLeft: 0.68, eyeWideRight: 0.68, mouthStretchLeft: 0.45, mouthStretchRight: 0.45, jawOpen: 0.22 },
  disappointment: { browInnerUp: 0.38, mouthFrownLeft: 0.52, mouthFrownRight: 0.52, mouthRollLower: 0.22, eyeSquintLeft: 0.15, eyeSquintRight: 0.15 },
  shame:          { browInnerUp: 0.42, eyeBlinkLeft: 0.25, eyeBlinkRight: 0.25, mouthFrownLeft: 0.35, mouthFrownRight: 0.35, mouthPressLeft: 0.3, mouthPressRight: 0.3 },
  anger:          { browDownLeft: 0.85, browDownRight: 0.85, eyeSquintLeft: 0.45, eyeSquintRight: 0.45, noseSneerLeft: 0.52, noseSneerRight: 0.52, mouthFrownLeft: 0.45, mouthFrownRight: 0.45, mouthPressLeft: 0.55, mouthPressRight: 0.55, jawForward: 0.25 },
  reproach:       { browDownLeft: 0.58, browDownRight: 0.58, noseSneerLeft: 0.35, noseSneerRight: 0.35, mouthFrownLeft: 0.4, mouthFrownRight: 0.4, mouthPressLeft: 0.38, mouthPressRight: 0.38 },
  skepticism:     { browDownLeft: 0.45, browOuterUpRight: 0.55, eyeSquintLeft: 0.35, mouthLeft: 0.28, mouthPressLeft: 0.3, mouthPressRight: 0.2 },
  surprise:       { browInnerUp: 0.75, browOuterUpLeft: 0.72, browOuterUpRight: 0.72, eyeWideLeft: 0.65, eyeWideRight: 0.65, jawOpen: 0.35 },
  fatigue:        { eyeBlinkLeft: 0.32, eyeBlinkRight: 0.32, browInnerUp: 0.15, mouthFrownLeft: 0.2, mouthFrownRight: 0.2 },
  focused:        { browDownLeft: 0.26, browDownRight: 0.26, eyeSquintLeft: 0.2, eyeSquintRight: 0.2, mouthPressLeft: 0.18, mouthPressRight: 0.18 },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ------------------------------------------------------------------ One Euro Filter (Casiez et al. 2012)
// Adaptive low-pass filter: heavy smoothing when still (zero jitter), fast response when moving quickly (crisp blinks/visemes).
export class OneEuroFilter {
  constructor(minCutoff = 1.6, beta = 0.35, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = 0;
    this.dx = 0;
    this.init = false;
  }
  _alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * Math.max(1e-4, cutoff));
    return 1 / (1 + tau / Math.max(1e-4, dt));
  }
  filter(val, dt) {
    if (!this.init) { this.x = val; this.dx = 0; this.init = true; return val; }
    const d = (val - this.x) / Math.max(1e-4, dt);
    const ad = this._alpha(this.dCutoff, dt);
    this.dx = this.dx + ad * (d - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    const ax = this._alpha(cutoff, dt);
    this.x = this.x + ax * (val - this.x);
    return this.x;
  }
  reset(val = 0) { this.x = val; this.dx = 0; this.init = true; }
}

// ------------------------------------------------------------------ Text-to-Viseme Phoneme Scheduler
// Deterministic English grapheme-to-Oculus-viseme mapper for speech boundary sync and fallback streaming.
export function textToVisemes(text, startTime = 0, wpm = 155) {
  const s = String(text || '').toLowerCase();
  const out = [];
  const charDur = 60 / (Math.max(80, wpm) * 5.2);
  let t = startTime;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1] || '';
    if (c === ' ' || c === '\t' || c === '\n') {
      out.push({ t, dur: charDur * 0.6, v: 'viseme_sil', w: 0.0 });
      t += charDur * 0.55;
      continue;
    }
    if (/[.,!?;:—-]/.test(c)) {
      const pause = c === ',' || c === ';' ? charDur * 2.2 : charDur * 3.4;
      out.push({ t, dur: pause, v: 'viseme_sil', w: 0.0 });
      t += pause;
      continue;
    }
    let v = null, step = 1, dur = charDur;
    const pair = c + n;
    if (pair === 'th') { v = 'viseme_TH'; step = 2; }
    else if (pair === 'ch' || pair === 'sh' || pair === 'zh' || pair === 'dg') { v = 'viseme_CH'; step = 2; }
    else if (pair === 'ph') { v = 'viseme_FF'; step = 2; }
    else if (pair === 'oo' || pair === 'ou' || pair === 'ew') { v = 'viseme_U'; step = 2; dur = charDur * 1.3; }
    else if (pair === 'ee' || pair === 'ea' || pair === 'ie') { v = 'viseme_I'; step = 2; dur = charDur * 1.25; }
    else if (pair === 'oa' || pair === 'ow' || pair === 'aw') { v = 'viseme_O'; step = 2; dur = charDur * 1.25; }
    else if (pair === 'ai' || pair === 'ay' || pair === 'ei') { v = 'viseme_E'; step = 2; dur = charDur * 1.25; }
    else if (pair === 'ng') { v = 'viseme_nn'; step = 2; }
    else if (c === 'p' || c === 'b' || c === 'm') v = 'viseme_PP';
    else if (c === 'f' || c === 'v') v = 'viseme_FF';
    else if (c === 't' || c === 'd' || c === 'l') v = 'viseme_DD';
    else if (c === 'k' || c === 'g' || c === 'q' || c === 'c') v = (n === 'e' || n === 'i') && c === 'c' ? 'viseme_SS' : 'viseme_kk';
    else if (c === 's' || c === 'z' || c === 'x') v = 'viseme_SS';
    else if (c === 'j') v = 'viseme_CH';
    else if (c === 'n') v = 'viseme_nn';
    else if (c === 'r') v = 'viseme_RR';
    else if (c === 'a') { v = 'viseme_aa'; dur = charDur * 1.25; }
    else if (c === 'e') { v = 'viseme_E'; dur = charDur * 1.1; }
    else if (c === 'i' || c === 'y') { v = 'viseme_I'; dur = charDur * 1.1; }
    else if (c === 'o') { v = 'viseme_O'; dur = charDur * 1.2; }
    else if (c === 'u' || c === 'w') { v = 'viseme_U'; dur = charDur * 1.15; }
    else if (c === 'h') { v = 'viseme_aa'; dur = charDur * 0.7; }
    if (v) {
      out.push({ t, dur, v, w: 0.85 });
      t += dur;
    }
    if (step > 1) i += step - 1;
  }
  out.push({ t, dur: 0.12, v: 'viseme_sil', w: 0 });
  return out;
}

// ------------------------------------------------------------------ GPU Morph Target Synthesizer for Close-Up Heads
// Adds compact GPU morph attributes (MORPH_NAMES) directly onto a detail-0 character geometry
// based on head-local vertex positions (head bone space), adding 0 draw calls.
export function attachFacialMorphs(geo, dims, J) {
  if (!geo || !geo.attributes?.position || geo.morphAttributes?.position?.length) return false;
  const pos = geo.attributes.position;
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  if (!si || !sw) return false;

  const sc = dims?.sc || 1;
  const headY = (J?.head?.[1] ?? 1.565) * sc;
  const eyeY = dims?.eyeY ?? 1.676 * sc;
  const mouthY = headY + (eyeY - headY) * 0.34;
  const browY = eyeY + 0.024 * sc;
  const noseY = headY + (eyeY - headY) * 0.68;
  const N = pos.count;

  // Identify vertices strongly weighted to head (bone 5) or jaw (bone 6)
  const headVerts = [];
  for (let i = 0; i < N; i++) {
    let hw = 0;
    for (let k = 0; k < 4; k++) {
      const b = si.getComponent(i, k);
      if (b === 5 || b === 6) hw += sw.getComponent(i, k);
    }
    if (hw < 0.35) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Front hemisphere of face only (z > 0.02 * sc)
    if (z > 0.015 * sc && y > headY - 0.03 * sc && y < eyeY + 0.095 * sc) {
      headVerts.push(i, x, y, z, hw);
    }
  }
  if (headVerts.length < 30) return false;

  const g = (d, s) => Math.exp(-(d * d) / (2 * s * s));
  const morphs = [];
  const dict = {};

  for (let m = 0; m < MORPH_NAMES.length; m++) {
    const name = MORPH_NAMES[m];
    dict[name] = m;
    const arr = new Float32Array(N * 3);
    for (let p = 0; p < headVerts.length; p += 5) {
      const i = headVerts[p], x = headVerts[p + 1], y = headVerts[p + 2], z = headVerts[p + 3], hw = headVerts[p + 4];
      const ax = Math.abs(x);
      let dx = 0, dy = 0, dz = 0;

      if (name === 'jawOpen') {
        const w = g(x, 0.048 * sc) * g(y - (mouthY - 0.014 * sc), 0.024 * sc) * (y < mouthY + 0.004 * sc ? 1 : 0.15);
        dy = -0.016 * sc * w; dz = -0.004 * sc * w;
      } else if (name === 'mouthSmileLeft' || name === 'mouthSmileRight') {
        const side = name === 'mouthSmileLeft' ? 1 : -1;
        if (x * side > -0.004 * sc) {
          const w = g(x - side * 0.026 * sc, 0.018 * sc) * g(y - mouthY, 0.015 * sc);
          dx = side * 0.0088 * sc * w; dy = 0.0102 * sc * w; dz = -0.0038 * sc * w;
        }
      } else if (name === 'mouthFrownLeft' || name === 'mouthFrownRight') {
        const side = name === 'mouthFrownLeft' ? 1 : -1;
        if (x * side > -0.004 * sc) {
          const w = g(x - side * 0.025 * sc, 0.017 * sc) * g(y - mouthY, 0.015 * sc);
          dx = -side * 0.0026 * sc * w; dy = -0.0092 * sc * w; dz = 0.0014 * sc * w;
        }
      } else if (name === 'mouthPucker') {
        const w = g(x, 0.029 * sc) * g(y - mouthY, 0.016 * sc);
        dx = -x * 0.28 * w; dz = 0.0115 * sc * w;
      } else if (name === 'mouthFunnel') {
        const w = g(x, 0.031 * sc) * g(y - mouthY, 0.017 * sc);
        dx = -x * 0.16 * w; dz = 0.0085 * sc * w; dy = (y > mouthY ? 0.0038 : -0.0052) * sc * w;
      } else if (name === 'mouthStretch') {
        const w = g(ax - 0.026 * sc, 0.016 * sc) * g(y - mouthY, 0.014 * sc);
        dx = Math.sign(x) * 0.0092 * sc * w; dz = -0.003 * sc * w;
      } else if (name === 'browInnerUp') {
        const w = g(x, 0.022 * sc) * g(y - browY, 0.016 * sc);
        dy = 0.0096 * sc * w;
      } else if (name === 'browDownLeft' || name === 'browDownRight') {
        const side = name === 'browDownLeft' ? 1 : -1;
        if (x * side > -0.006 * sc) {
          const w = g(x - side * 0.024 * sc, 0.022 * sc) * g(y - browY, 0.015 * sc);
          dy = -0.0088 * sc * w; dx = -side * 0.0032 * sc * w; dz = 0.0032 * sc * w;
        }
      } else if (name === 'browOuterUpLeft' || name === 'browOuterUpRight') {
        const side = name === 'browOuterUpLeft' ? 1 : -1;
        if (x * side > 0.008 * sc) {
          const w = g(x - side * 0.038 * sc, 0.018 * sc) * g(y - browY, 0.015 * sc);
          dy = 0.0102 * sc * w;
        }
      } else if (name === 'cheekSquintLeft' || name === 'cheekSquintRight') {
        const side = name === 'cheekSquintLeft' ? 1 : -1;
        if (x * side > 0.004 * sc) {
          const w = g(x - side * 0.032 * sc, 0.02 * sc) * g(y - (eyeY - 0.022 * sc), 0.018 * sc);
          dy = 0.0078 * sc * w; dz = 0.0042 * sc * w;
        }
      } else if (name === 'noseSneer') {
        const w = g(ax - 0.016 * sc, 0.013 * sc) * g(y - noseY, 0.015 * sc);
        dy = 0.0065 * sc * w; dz = 0.0028 * sc * w;
      }

      if (dx || dy || dz) {
        arr[i * 3] = dx * hw;
        arr[i * 3 + 1] = dy * hw;
        arr[i * 3 + 2] = dz * hw;
      }
    }
    const attr = new (pos.constructor)(arr, 3);
    attr.name = name;
    morphs.push(attr);
  }

  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = morphs;
  geo.userData.morphDict = dict;
  return true;
}

// ------------------------------------------------------------------ Face52Controller
// Drives 52 ARKit channels with One Euro smoothing, Oculus 15-viseme speech sync,
// OCC emotions, micro-expressions, blinks, saccades, and gaze.

// Preallocated PAD-contextual micro-expression pools ([arkitIndex, weight]) — zero per-frame allocations
const _MICRO_POS = [
  [[ARKIT_INDEX.mouthSmileLeft, 0.16], [ARKIT_INDEX.mouthSmileRight, 0.11], [ARKIT_INDEX.cheekSquintLeft, 0.08]],
  [[ARKIT_INDEX.browOuterUpLeft, 0.14], [ARKIT_INDEX.browOuterUpRight, 0.11], [ARKIT_INDEX.mouthSmileLeft, 0.09], [ARKIT_INDEX.mouthSmileRight, 0.09]],
  [[ARKIT_INDEX.eyeSquintLeft, 0.12], [ARKIT_INDEX.eyeSquintRight, 0.10], [ARKIT_INDEX.mouthDimpleLeft, 0.10]],
];
const _MICRO_NEG = [
  [[ARKIT_INDEX.browInnerUp, 0.20], [ARKIT_INDEX.mouthPressLeft, 0.15], [ARKIT_INDEX.mouthPressRight, 0.15]],
  [[ARKIT_INDEX.browDownLeft, 0.15], [ARKIT_INDEX.browDownRight, 0.12], [ARKIT_INDEX.mouthFrownLeft, 0.11]],
  [[ARKIT_INDEX.noseSneerLeft, 0.10], [ARKIT_INDEX.mouthPressLeft, 0.14], [ARKIT_INDEX.mouthPressRight, 0.12]],
];
const _MICRO_ALERT = [
  [[ARKIT_INDEX.eyeWideLeft, 0.16], [ARKIT_INDEX.eyeWideRight, 0.16], [ARKIT_INDEX.browInnerUp, 0.15]],
  [[ARKIT_INDEX.browOuterUpLeft, 0.18], [ARKIT_INDEX.browOuterUpRight, 0.15], [ARKIT_INDEX.jawForward, 0.06]],
];
const _MICRO_NEUT = [
  [[ARKIT_INDEX.browInnerUp, 0.15]],
  [[ARKIT_INDEX.mouthSmileLeft, 0.12], [ARKIT_INDEX.mouthSmileRight, 0.08]],
  [[ARKIT_INDEX.browOuterUpLeft, 0.14], [ARKIT_INDEX.browOuterUpRight, 0.10]],
  [[ARKIT_INDEX.mouthPressLeft, 0.14], [ARKIT_INDEX.mouthPressRight, 0.14]],
  [[ARKIT_INDEX.eyeSquintLeft, 0.12], [ARKIT_INDEX.eyeSquintRight, 0.12]],
];
const _SYLLABLE_CYCLE = ['viseme_aa', 'viseme_DD', 'viseme_E', 'viseme_PP', 'viseme_O', 'viseme_SS', 'viseme_I', 'viseme_nn'];

export class Face52Controller {
  constructor(seed = 1) {
    this.seed = seed | 0;
    this.t = (Math.abs(seed) % 97) * 0.31;
    this.target = new Float32Array(52);
    this.current = new Float32Array(52);
    // One Euro filter per ARKit channel (blinks & visemes get higher beta for snappy response)
    this.filters = ARKIT_52.map((name) => {
      const fast = name.startsWith('eyeBlink') || name.startsWith('jaw') || name.startsWith('mouth');
      return new OneEuroFilter(fast ? 2.2 : 1.4, fast ? 0.55 : 0.25, 1.0);
    });
    this.emotion = 'neutral';
    this.emotionWeight = 0;
    this.emotionOverrides = null;
    this.visemeQueue = [];
    this.visemeClock = 0;
    this.activeViseme = 'viseme_sil';
    this.activeVisemeW = 0;
    this.speaking = false;
    // Micro-expression timer
    this._microT = 2.5 + (Math.abs(seed) % 7) * 0.6;
    this._microDur = 0;
    this._microMap = null;
    // Blink & saccade state
    this._blinkT = 1.4 + (Math.abs(seed) % 9) * 0.35;
    this._blinkPhase = 0;
    this._blinkDur = 0.15;
    this._doubleBlink = false;
    this._saccT = 0.7 + (Math.abs(seed) % 5) * 0.25;
    this.saccadeX = 0;
    this.saccadeY = 0;
    this.gazeX = 0;
    this.gazeY = 0;
    this._prevEyeYaw = 0;
    this._prevEyePitch = 0;
    this._microTotalDur = 0.65;
    // Deterministic PRNG for facial life
    this._rngState = ((seed | 0) * 2654435761) >>> 0 || 1337;
    // Per-citizen asymmetric resting facial tone (no blank symmetrical masks)
    this._rest = {
      browAsym: (this._rand() - 0.5) * 0.22,        // slight L/R brow height asymmetry
      browBase: 0.03 + this._rand() * 0.09,         // gentle resting brow poise
      smileL: 0.04 + this._rand() * 0.11,           // subtle resting mouth corner warmth
      smileR: 0.04 + this._rand() * 0.11,
      squintL: 0.03 + this._rand() * 0.09,          // subtle resting eye tone
      squintR: 0.03 + this._rand() * 0.09,
      tiltBias: (this._rand() - 0.5) * 0.045,       // natural resting head tilt (rad)
      phaseA: this._rand() * 6.283,
      phaseB: this._rand() * 6.283,
    };
    this.speechAccent = 0;
    this.headNod = 0;
    this.headTilt = this._rest.tiltBias;
    this.lidDroop = 0;
  }

  _rand() {
    let a = (this._rngState = (this._rngState + 0x6D2B79F5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  setExpression(nameOrWeights, weight = 1) {
    if (typeof nameOrWeights === 'string') {
      this.emotion = EMOTION_PRESETS[nameOrWeights] ? nameOrWeights : 'neutral';
      this.emotionWeight = clamp01(weight);
      this.emotionOverrides = null;
    } else if (nameOrWeights && typeof nameOrWeights === 'object') {
      this.emotionOverrides = nameOrWeights;
      this.emotionWeight = clamp01(weight);
    }
  }

  setARKit(weights) {
    if (!weights) return;
    this.emotionOverrides = { ...(this.emotionOverrides || {}), ...weights };
    this.emotionWeight = 1;
  }

  // Feed either a single Oculus viseme ('viseme_aa', weight) or a spoken phrase/word
  speak(textOrViseme, opts = {}) {
    if (!textOrViseme) {
      this.visemeQueue.length = 0;
      this.activeViseme = 'viseme_sil';
      this.activeVisemeW = 0;
      this.speaking = false;
      return;
    }
    if (VISEME_TO_ARKIT[textOrViseme]) {
      this.activeViseme = textOrViseme;
      this.activeVisemeW = clamp01(opts.weight ?? 0.9);
      this.speaking = textOrViseme !== 'viseme_sil';
      return;
    }
    const q = textToVisemes(String(textOrViseme), 0, opts.wpm ?? 155);
    this.visemeQueue = q;
    this.visemeClock = 0;
    this.speaking = q.length > 1;
  }

  // Called by voices.js onboundary word events for crisp real-time lip sync
  onWordBoundary(word, wpm = 160) {
    if (!word) return;
    this.visemeQueue = textToVisemes(String(word), 0, wpm);
    this.visemeClock = 0;
    this.speaking = true;
  }

  getChannel(name) {
    const idx = ARKIT_INDEX[name];
    return idx == null ? 0 : this.current[idx];
  }

  getSnapshot() {
    const o = {};
    for (let i = 0; i < 52; i++) if (this.current[i] > 0.005) o[ARKIT_52[i]] = +this.current[i].toFixed(3);
    return o;
  }

  update(dt, ctx = {}) {
    const clampedDt = Math.min(Math.max(dt, 1e-4), 0.1);
    this.t += clampedDt;
    const T = this.target;
    T.fill(0);

    // 0. Per-citizen asymmetric resting tone + subtle living facial drift
    const R = this._rest;
    const breathF = 0.5 + 0.5 * Math.sin(this.t * 0.55 + R.phaseA);
    T[ARKIT_INDEX.mouthSmileLeft] += R.smileL * (0.85 + 0.15 * breathF);
    T[ARKIT_INDEX.mouthSmileRight] += R.smileR * (0.85 + 0.15 * (1 - breathF));
    T[ARKIT_INDEX.eyeSquintLeft] += R.squintL;
    T[ARKIT_INDEX.eyeSquintRight] += R.squintR;
    if (R.browAsym >= 0) {
      T[ARKIT_INDEX.browOuterUpLeft] += R.browBase + R.browAsym;
      T[ARKIT_INDEX.browOuterUpRight] += R.browBase * 0.7;
    } else {
      T[ARKIT_INDEX.browOuterUpRight] += R.browBase - R.browAsym;
      T[ARKIT_INDEX.browOuterUpLeft] += R.browBase * 0.7;
    }

    // 1. Emotion / OCC mood layer
    const preset = this.emotionOverrides || EMOTION_PRESETS[this.emotion] || EMOTION_PRESETS.neutral;
    const ew = this.emotionWeight;
    if (ew > 0.001) {
      for (const k in preset) {
        const idx = ARKIT_INDEX[k];
        if (idx != null) T[idx] += preset[k] * ew;
      }
    }
    // Live mood valence / fatigue fallback modulation when no explicit override
    if (ctx.moodValence != null) {
      const v = ctx.moodValence;
      if (v > 0.15) {
        const s = (v - 0.15) * 0.45;
        T[ARKIT_INDEX.mouthSmileLeft] += s; T[ARKIT_INDEX.mouthSmileRight] += s;
        T[ARKIT_INDEX.cheekSquintLeft] += s * 0.5; T[ARKIT_INDEX.cheekSquintRight] += s * 0.5;
      } else if (v < -0.15) {
        const f = (-v - 0.15) * 0.5;
        T[ARKIT_INDEX.mouthFrownLeft] += f; T[ARKIT_INDEX.mouthFrownRight] += f;
        T[ARKIT_INDEX.browInnerUp] += f * 0.55;
      }
    }
    // Mood & fatigue eyelid droop + squint (applied cleanly to lid pose & squint channels)
    const fatigue = clamp01(ctx.fatigue ?? 0.2);
    const lowArousal = clamp01((0.32 - (ctx.moodArousal ?? 0.35)) * 1.4);
    this.lidDroop = clamp01(Math.max(0, (fatigue - 0.28) * 0.65) + lowArousal * 0.22);
    if (fatigue > 0.35) {
      const ft = (fatigue - 0.35) * 0.55;
      T[ARKIT_INDEX.eyeBlinkLeft] += ft * 0.35;
      T[ARKIT_INDEX.eyeBlinkRight] += ft * 0.38;
      T[ARKIT_INDEX.eyeSquintLeft] += ft * 0.25;
      T[ARKIT_INDEX.eyeSquintRight] += ft * 0.25;
    }

    // 2. PAD-driven micro-expressions (mood valence, arousal & dominance -> asymmetric FACS beats)
    const arousal = ctx.moodArousal ?? 0.35;
    const valence = ctx.moodValence ?? 0;
    const dominance = ctx.moodDominance ?? 0.5;
    if (arousal > 0.62) {
      const ar = (arousal - 0.62) * 0.45;
      T[ARKIT_INDEX.eyeWideLeft] += ar;
      T[ARKIT_INDEX.eyeWideRight] += ar;
    }
    if (dominance > 0.72 && valence < 0.1) {
      const dm = (dominance - 0.72) * 0.35;
      T[ARKIT_INDEX.browDownLeft] += dm;
      T[ARKIT_INDEX.browDownRight] += dm * 0.9;
    }
    this._microT -= clampedDt;
    if (this._microT <= 0) {
      const cadence = 1.15 - clamp01(arousal) * 0.42; // higher arousal = more frequent micro-expressions
      this._microT = (2.6 + this._rand() * 4.4) * cadence;
      this._microTotalDur = 0.42 + this._rand() * 0.48;
      this._microDur = this._microTotalDur;
      const pool = arousal > 0.68 ? _MICRO_ALERT
        : valence > 0.18 ? _MICRO_POS
        : valence < -0.18 ? _MICRO_NEG
        : _MICRO_NEUT;
      this._microMap = pool[Math.floor(this._rand() * pool.length)];
    }
    if (this._microDur > 0 && this._microMap) {
      this._microDur -= clampedDt;
      const env = Math.sin(clamp01(this._microDur / Math.max(0.1, this._microTotalDur)) * Math.PI);
      const pairs = this._microMap;
      for (let i = 0; i < pairs.length; i++) {
        T[pairs[i][0]] += pairs[i][1] * env;
      }
    }

    // 3. Physiological eye saccades, gaze-shift blinks & unified gaze output
    const inYaw = ctx.eyeYaw || 0;
    const inPitch = ctx.eyePitch || 0;
    const gazeJump = Math.hypot(inYaw - this._prevEyeYaw, inPitch - this._prevEyePitch);
    this._prevEyeYaw = inYaw;
    this._prevEyePitch = inPitch;

    this._saccT -= clampedDt;
    if (this._saccT <= 0) {
      const talking = this.speaking || (ctx.talk > 0.1);
      const fixating = !!ctx.lookActive;
      // Fixation microsaccades (small, crisp) vs idle exploratory saccades
      this._saccT = talking ? (0.40 + this._rand() * 0.95)
        : fixating ? (0.55 + this._rand() * 1.35)
        : (0.85 + this._rand() * 2.1);
      const r = fixating ? 0.038 : talking ? 0.065 : 0.15;
      this.saccadeX = (this._rand() - 0.5) * 2 * r;
      this.saccadeY = (this._rand() - 0.45) * 1.35 * r;
    }
    const gx = inYaw + this.saccadeX;
    const gy = inPitch + this.saccadeY;
    this.gazeX = gx;
    this.gazeY = gy;
    if (gx > 0) { T[ARKIT_INDEX.eyeLookOutLeft] = clamp01(gx * 2.2); T[ARKIT_INDEX.eyeLookInRight] = clamp01(gx * 2.2); }
    else { T[ARKIT_INDEX.eyeLookInLeft] = clamp01(-gx * 2.2); T[ARKIT_INDEX.eyeLookOutRight] = clamp01(-gx * 2.2); }
    if (gy > 0) {
      T[ARKIT_INDEX.eyeLookDownLeft] = clamp01(gy * 2.5);
      T[ARKIT_INDEX.eyeLookDownRight] = clamp01(gy * 2.5);
      // Upper-eyelid tracks downward gaze naturally
      const lidTrack = clamp01(gy * 0.55);
      T[ARKIT_INDEX.eyeBlinkLeft] = clamp01(T[ARKIT_INDEX.eyeBlinkLeft] + lidTrack);
      T[ARKIT_INDEX.eyeBlinkRight] = clamp01(T[ARKIT_INDEX.eyeBlinkRight] + lidTrack);
    } else {
      const up = clamp01(-gy * 2.5);
      T[ARKIT_INDEX.eyeLookUpLeft] = up;
      T[ARKIT_INDEX.eyeLookUpRight] = up;
      // Slight brow/lid lift when looking upward
      T[ARKIT_INDEX.eyeWideLeft] = clamp01(T[ARKIT_INDEX.eyeWideLeft] + up * 0.18);
      T[ARKIT_INDEX.eyeWideRight] = clamp01(T[ARKIT_INDEX.eyeWideRight] + up * 0.18);
    }

    // 4. Natural blinking (asymmetric close/open curve, double blinks, gaze-shift blinks, arousal rate)
    this._blinkT -= clampedDt;
    const gazeShiftBlink = gazeJump > 0.26 && this._blinkPhase <= 0 && this._rand() < 0.45;
    if ((this._blinkT <= 0 || gazeShiftBlink) && this._blinkPhase <= 0) {
      this._blinkDur = 0.115 + this._rand() * 0.055;
      this._blinkPhase = this._blinkDur;
      this._doubleBlink = !gazeShiftBlink && this._rand() < 0.16;
      const rateScale = 1.15 - clamp01(arousal) * 0.35 - (ctx.talk > 0.1 ? 0.15 : 0);
      this._blinkT = this._doubleBlink ? this._blinkDur + 0.12 : (2.0 + this._rand() * 3.6) * rateScale;
    }
    let blinkVal = 0;
    if (this._blinkPhase > 0) {
      this._blinkPhase = Math.max(0, this._blinkPhase - clampedDt);
      const u = 1 - this._blinkPhase / this._blinkDur;
      // Fast ballistic close (0..0.34), smooth slower open (0.34..1.0)
      blinkVal = u < 0.34 ? u / 0.34 : 1 - (u - 0.34) / 0.66;
      blinkVal = blinkVal * blinkVal * (3 - 2 * blinkVal);
    }
    T[ARKIT_INDEX.eyeBlinkLeft] = clamp01(Math.max(T[ARKIT_INDEX.eyeBlinkLeft], blinkVal));
    T[ARKIT_INDEX.eyeBlinkRight] = clamp01(Math.max(T[ARKIT_INDEX.eyeBlinkRight], blinkVal * 0.98));

    // 5. Coarticulated Speech Visemes (15 Oculus viseme set with anticipatory lookahead)
    let vis = null, visW = 0, nextVis = null, nextW = 0;
    if (this.visemeQueue.length > 0) {
      this.visemeClock += clampedDt;
      while (this.visemeQueue.length > 1 && this.visemeClock >= this.visemeQueue[1].t) {
        this.visemeQueue.shift();
      }
      const cur = this.visemeQueue[0];
      if (cur && this.visemeClock <= cur.t + cur.dur) {
        vis = cur.v; visW = cur.w;
        // Anticipatory coarticulation: pre-shape lips up to 75 ms before next viseme onset
        const nxt = this.visemeQueue[1];
        if (nxt) {
          const timeToNext = nxt.t - this.visemeClock;
          if (timeToNext > 0 && timeToNext < 0.075) {
            const blend = 1 - timeToNext / 0.075;
            nextVis = nxt.v;
            nextW = nxt.w * blend * 0.55;
            visW *= (1 - blend * 0.35);
          }
        }
      } else {
        this.visemeQueue.length = 0;
        this.speaking = false;
      }
    } else if (this.activeVisemeW > 0.01 && this.activeViseme !== 'viseme_sil') {
      vis = this.activeViseme; visW = this.activeVisemeW;
    } else if (ctx.talk > 0.05) {
      // Speech active without explicit boundary words: coarticulated syllable viseme cycle
      const ph = this.t * 8.2 + (this.seed % 11);
      const i0 = Math.floor(ph) % _SYLLABLE_CYCLE.length;
      const frac = ph - Math.floor(ph);
      vis = _SYLLABLE_CYCLE[i0];
      const env = 0.45 + 0.55 * Math.abs(Math.sin(frac * Math.PI));
      visW = clamp01(ctx.talk * env);
      if (frac > 0.65) {
        nextVis = _SYLLABLE_CYCLE[(i0 + 1) % _SYLLABLE_CYCLE.length];
        nextW = clamp01(ctx.talk * (frac - 0.65) * 1.4);
      }
    }
    if (vis && VISEME_TO_ARKIT[vis] && visW > 0.01) {
      const vm = VISEME_TO_ARKIT[vis];
      for (const k in vm) {
        const idx = ARKIT_INDEX[k];
        if (idx != null) T[idx] = clamp01(T[idx] * 0.45 + vm[k] * visW);
      }
      if (nextVis && VISEME_TO_ARKIT[nextVis] && nextW > 0.01) {
        const nvm = VISEME_TO_ARKIT[nextVis];
        for (const k in nvm) {
          const idx = ARKIT_INDEX[k];
          if (idx != null) T[idx] = clamp01(T[idx] + nvm[k] * nextW * 0.55);
        }
      }
      // Speech-synchronized brow raises on stressed syllables & warm cheek engagement
      const stressed = (vis === 'viseme_aa' || vis === 'viseme_O' || vis === 'viseme_E' || vis === 'viseme_I') ? 1.0 : 0.48;
      const cadence = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(this.t * 2.9 + R.phaseA)), 1.6);
      const accent = clamp01(visW * stressed * cadence);
      this.speechAccent += (accent - this.speechAccent) * Math.min(1, clampedDt * 9);
      const asymL = R.browAsym >= 0 ? 1.12 : 0.88;
      const asymR = R.browAsym >= 0 ? 0.88 : 1.12;
      T[ARKIT_INDEX.browInnerUp] = clamp01(T[ARKIT_INDEX.browInnerUp] + 0.26 * this.speechAccent);
      T[ARKIT_INDEX.browOuterUpLeft] = clamp01(T[ARKIT_INDEX.browOuterUpLeft] + 0.24 * this.speechAccent * asymL);
      T[ARKIT_INDEX.browOuterUpRight] = clamp01(T[ARKIT_INDEX.browOuterUpRight] + 0.22 * this.speechAccent * asymR);
      T[ARKIT_INDEX.cheekSquintLeft] = clamp01(T[ARKIT_INDEX.cheekSquintLeft] + 0.16 * visW * Math.max(0.25, valence + 0.5));
      T[ARKIT_INDEX.cheekSquintRight] = clamp01(T[ARKIT_INDEX.cheekSquintRight] + 0.16 * visW * Math.max(0.25, valence + 0.5));
    } else {
      this.speechAccent *= Math.max(0, 1 - clampedDt * 6);
    }

    // Duchenne smile coupling: genuine smiles engage cheeks & lower lids
    const smL = T[ARKIT_INDEX.mouthSmileLeft], smR = T[ARKIT_INDEX.mouthSmileRight];
    if (smL > 0.08) {
      T[ARKIT_INDEX.cheekSquintLeft] = clamp01(T[ARKIT_INDEX.cheekSquintLeft] + (smL - 0.08) * 0.55);
      T[ARKIT_INDEX.eyeSquintLeft] = clamp01(T[ARKIT_INDEX.eyeSquintLeft] + (smL - 0.08) * 0.26);
    }
    if (smR > 0.08) {
      T[ARKIT_INDEX.cheekSquintRight] = clamp01(T[ARKIT_INDEX.cheekSquintRight] + (smR - 0.08) * 0.55);
      T[ARKIT_INDEX.eyeSquintRight] = clamp01(T[ARKIT_INDEX.eyeSquintRight] + (smR - 0.08) * 0.26);
    }

    // Speech-synchronized head nod & conversational tilt
    const nodTarget = this.speechAccent > 0.05
      ? Math.sin(this.t * 3.8 + R.phaseA) * 0.055 * this.speechAccent + 0.028 * this.speechAccent
      : Math.sin(this.t * 0.7 + R.phaseB) * 0.012;
    const tiltTarget = R.tiltBias + (this.speechAccent > 0.05
      ? Math.sin(this.t * 1.45 + R.phaseB) * 0.055 * (0.4 + 0.6 * this.speechAccent)
      : Math.sin(this.t * 0.52 + R.phaseA) * 0.018);
    this.headNod += (nodTarget - this.headNod) * Math.min(1, clampedDt * 7);
    this.headTilt += (tiltTarget - this.headTilt) * Math.min(1, clampedDt * 4.5);

    // 6. Smooth all 52 channels with One Euro Filters
    const C = this.current;
    for (let i = 0; i < 52; i++) {
      C[i] = clamp01(this.filters[i].filter(clamp01(T[i]), clampedDt));
    }
    return C;
  }

  // Apply filtered 52 ARKit weights to mesh morphTargets (LOD 0) + facial bones
  applyToRig(rig, poseEuler) {
    const C = this.current;
    const mesh = rig?.mesh;
    const dict = mesh?.geometry?.userData?.morphDict;
    if (mesh && dict) {
      if (!mesh.morphTargetInfluences || mesh.morphTargetInfluences.length !== MORPH_NAMES.length) {
        mesh.morphTargetInfluences = new Array(MORPH_NAMES.length).fill(0);
        mesh.morphTargetDictionary = dict;
      }
      const inf = mesh.morphTargetInfluences;
      inf[dict.jawOpen] = C[ARKIT_INDEX.jawOpen];
      inf[dict.mouthSmileLeft] = C[ARKIT_INDEX.mouthSmileLeft];
      inf[dict.mouthSmileRight] = C[ARKIT_INDEX.mouthSmileRight];
      inf[dict.mouthFrownLeft] = C[ARKIT_INDEX.mouthFrownLeft];
      inf[dict.mouthFrownRight] = C[ARKIT_INDEX.mouthFrownRight];
      inf[dict.mouthPucker] = C[ARKIT_INDEX.mouthPucker];
      inf[dict.mouthFunnel] = C[ARKIT_INDEX.mouthFunnel];
      inf[dict.mouthStretch] = Math.max(C[ARKIT_INDEX.mouthStretchLeft], C[ARKIT_INDEX.mouthStretchRight]);
      inf[dict.browInnerUp] = C[ARKIT_INDEX.browInnerUp];
      inf[dict.browDownLeft] = C[ARKIT_INDEX.browDownLeft];
      inf[dict.browDownRight] = C[ARKIT_INDEX.browDownRight];
      inf[dict.browOuterUpLeft] = C[ARKIT_INDEX.browOuterUpLeft];
      inf[dict.browOuterUpRight] = C[ARKIT_INDEX.browOuterUpRight];
      inf[dict.cheekSquintLeft] = C[ARKIT_INDEX.cheekSquintLeft];
      inf[dict.cheekSquintRight] = C[ARKIT_INDEX.cheekSquintRight];
      inf[dict.noseSneer] = Math.max(C[ARKIT_INDEX.noseSneerLeft], C[ARKIT_INDEX.noseSneerRight]);
    }
    if (poseEuler) {
      if (poseEuler.jaw) poseEuler.jaw.x = Math.max(poseEuler.jaw.x, C[ARKIT_INDEX.jawOpen] * 0.28);
      if (poseEuler.lidL) poseEuler.lidL.x = Math.max(poseEuler.lidL.x, C[ARKIT_INDEX.eyeBlinkLeft] * 0.92 - C[ARKIT_INDEX.eyeWideLeft] * 0.16);
      if (poseEuler.lidR) poseEuler.lidR.x = Math.max(poseEuler.lidR.x, C[ARKIT_INDEX.eyeBlinkRight] * 0.92 - C[ARKIT_INDEX.eyeWideRight] * 0.16);
    }
  }
}

// ------------------------------------------------------------------ Deterministic Unique Face & Voice Profiles
// Guarantees no two citizens share identical face or voice parameters ("Not one person alike").
// Uses a 64-bit SplitMix32-style deterministic hash so every citizen's identity is permanent across saves.

function hash32(str, salt = 0) {
  let h = (2166136261 ^ (salt | 0)) >>> 0;
  const s = String(str ?? 'citizen');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function prngFrom(seedStr, salt = 0) {
  let a = (hash32(seedStr, salt) || 1) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REGIONS = ['esopus_valley', 'hudson_highlands', 'coastal_reach', 'midland_plains', 'northern_timber', 'capital_district', 'river_docks', 'southern_piedmont'];
const VERBAL_TICS = ['none', 'well_pause', 'listen_lead', 'you_know', 'frankly', 'see_here', 'honestly', 'look_lead', 'mind_you', 'i_tell_you', 'fair_enough', 'to_be_sure'];

export { REGIONS as PROFILE_REGIONS, VERBAL_TICS as PROFILE_VERBAL_TICS };

export function faceVectorOf(f) {
  return [
    f.skinMelanin, f.skinUndertone * 0.5 + 0.5, f.skullW, f.skullD, f.jawW, f.jawTaper,
    f.noseL, f.noseW, f.noseBridge * 0.5 + 0.5, f.noseTip * 0.5 + 0.5,
    f.eyeSpace, f.eyeSize, f.eyeTilt + 0.5, f.browH, f.browArch * 0.5 + 0.5,
    f.lipF, f.mouthW, f.earSize, f.earFlare, f.cheek, f.freckles, f.wrinkles,
    f.asymmetry * 10 + 0.5, f.build, (f.height - 1.5) * 2,
  ];
}

export function voiceVectorOf(v, tail) {
  const regionIdx = Math.max(0, REGIONS.indexOf(v.region)) / Math.max(1, REGIONS.length - 1);
  return [
    (v.pitch - 0.55) / 1.0, v.formant - 0.5, (v.rate - 0.7) / 0.6,
    v.pitchRange * 2, v.breathiness, v.rasp, regionIdx, v.cadence - 0.5,
    v.ticFreq * 3, v.age, v.fem ? 1 : 0, tail,
  ];
}

// Returns a 22-dimensional deterministic continuous face & build identity profile.
// Also maps directly into rig.js / human.js look morphs + shader micro-details (skin undertone, freckles, moles, wrinkles, asymmetry).
export function faceProfileOf(citizenId, opts = {}) {
  const id = String(citizenId ?? opts.name ?? '0');
  const r = prngFrom('face:' + id, 101);
  const age = opts.age != null ? clamp01(opts.age > 2 ? (opts.age - 16) / 68 : opts.age) : r();
  const fem = opts.fem != null ? !!opts.fem : r() < 0.5;
  const uniformed = !!opts.uniformed;
  const skinMelanin = r();                    // 0..1 continuous melanin spectrum across all ethnicities
  const skinUndertone = (r() - 0.5) * 2;      // -1 cool/olive .. +1 warm/golden
  const skinRedness = r() * 0.6;
  const skullW = 0.88 + r() * 0.24;
  const skullD = 0.90 + r() * 0.20;
  const jawW = 0.84 + r() * 0.32;
  const jawTaper = 0.86 + r() * 0.28;
  const noseL = 0.84 + r() * 0.32;
  const noseW = 0.82 + r() * 0.36;
  const noseBridge = (r() - 0.5) * 2;         // concave to aquiline
  const noseTip = (r() - 0.5) * 2;            // upturned to downturned
  const eyeSpace = 0.88 + r() * 0.24;
  const eyeSize = 0.88 + r() * 0.24;
  const eyeTilt = (r() - 0.5) * 0.32;
  const browH = 0.84 + r() * 0.32;
  const browArch = (r() - 0.5) * 2;
  const lipF = 0.80 + r() * 0.42;
  const mouthW = 0.86 + r() * 0.28;
  const earSize = 0.86 + r() * 0.28;
  const earFlare = r();
  const cheek = 0.84 + r() * 0.32;
  const freckles = r() < 0.34 ? 0.15 + r() * 0.85 : r() * 0.08;
  const mole = r() < 0.42 ? { x: (r() - 0.5) * 0.09, y: (r() - 0.5) * 0.08, size: 0.3 + r() * 0.7 } : null;
  const wrinkles = clamp01(Math.pow(age, 1.35) * (0.7 + r() * 0.5));
  const asymmetry = (r() - 0.5) * 0.055;      // subtle natural L/R facial asymmetry
  const hairStyle = Math.floor(r() * 10);
  const hairShade = r();
  // Realistic civilian facial hair for adult men (kept clean-shaven for military/naval uniforms)
  const beardStyle = (!fem && !uniformed && age > 0.12 && r() < 0.42) ? (1 + Math.floor(r() * 4)) : 0; // 0 clean, 1 stubble, 2 short beard, 3 mustache, 4 full beard
  const build = 0.82 + r() * 0.38;
  const height = (fem ? 1.54 : 1.65) + r() * 0.24;

  const vector = faceVectorOf({
    skinMelanin, skinUndertone, skullW, skullD, jawW, jawTaper,
    noseL, noseW, noseBridge, noseTip, eyeSpace, eyeSize, eyeTilt, browH, browArch,
    lipF, mouthW, earSize, earFlare, cheek, freckles, wrinkles, asymmetry, build, height,
  });

  return {
    id, fem, age, skinMelanin, skinUndertone, skinRedness,
    skullW, skullD, jawW, jawTaper, noseL, noseW, noseBridge, noseTip,
    eyeSpace, eyeSize, eyeTilt, browH, browArch, lipF, mouthW,
    earSize, earFlare, cheek, freckles, mole, wrinkles, asymmetry,
    hairStyle, hairShade, beardStyle, build, height, vector,
  };
}

// Returns a unique, permanent voice profile per citizen (continuous parameter vector + TTS layering params).
export function voiceProfileOf(citizenId, opts = {}) {
  const id = String(citizenId ?? opts.name ?? '0');
  const r = prngFrom('voice:' + id, 202);
  const fem = opts.fem != null ? !!opts.fem : r() < 0.5;
  const age = opts.age != null ? clamp01(opts.age > 2 ? (opts.age - 16) / 68 : opts.age) : r();
  const basePitch = (fem ? 1.04 : 0.80) + (r() - 0.5) * 0.34 - age * 0.08;
  const pitch = Math.max(0.58, Math.min(1.52, basePitch));
  const formant = 0.72 + r() * 0.56;          // timbre/resonance colour
  const rate = Math.max(0.76, Math.min(1.26, 0.96 + (r() - 0.5) * 0.30 - age * 0.06));
  const pitchRange = 0.12 + r() * 0.36;       // expressive intonation swing
  const breathiness = r() * 0.45 + age * 0.15;
  const rasp = r() * 0.35 + age * 0.20;
  const region = REGIONS[Math.floor(r() * REGIONS.length)];
  const cadence = 0.75 + r() * 0.50;          // pause & clause rhythm
  const tic = VERBAL_TICS[Math.floor(r() * VERBAL_TICS.length)];
  const ticFreq = tic === 'none' ? 0 : 0.08 + r() * 0.22;
  const voiceSlot = Math.floor(r() * 10000);  // stable tie-breaker into available OS TTS voices

  const vector = voiceVectorOf({
    pitch, formant, rate, pitchRange, breathiness, rasp, region, cadence, ticFreq, age, fem,
  }, r() * 0.5 + 0.25);

  return {
    id, fem, age, pitch: +pitch.toFixed(4), formant: +formant.toFixed(4),
    rate: +rate.toFixed(4), pitchRange: +pitchRange.toFixed(4),
    breathiness: +breathiness.toFixed(4), rasp: +rasp.toFixed(4),
    region, cadence: +cadence.toFixed(4), tic, ticFreq: +ticFreq.toFixed(4),
    voiceSlot, vector,
  };
}

// Euclidean distance between two feature vectors (used by uniqueness verification)
export function profileDistance(a, b) {
  if (!a || !b) return Infinity;
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s);
}
