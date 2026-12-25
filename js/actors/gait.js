// How people walk and run. Three measured-style gaits (a walk, a run and a sprint), each given as the thigh, the knee and
// the foot through one stride of one leg, with the stance (the foot on the ground) in the first half of every curve and
// the swing in the second, so that any two can be blended at any speed and the foot is down in both. With them: the
// step length people choose at each speed (and so their cadence), and the height of the pelvis that keeps the planted
// foot on the ground: in a walk the body vaults over a straight leg and is highest mid-stance; in a run it sinks into
// the bent leg mid-stance and flies between steps. Angles are in radians: the thigh forward of vertical +, the knee bent
// +, and the foot's own pitch against the ground with the toe down +.
const N = 256, D = Math.PI / 180, TAU = Math.PI * 2;

// a periodic monotone cubic (PCHIP) through [u, degrees] keys, sampled at N + 1 points: smooth, and never overshooting
// a held value (a flat foot stays flat)
function curve(keys) {
  const n = keys.length, u = keys.map((k) => k[0]), y = keys.map((k) => k[1] * D);
  const U = (i) => (i < n ? u[i] : u[i - n] + 1), Y = (i) => y[((i % n) + n) % n];
  const h = (i) => U(i + 1) - U(i), dl = (i) => (Y(i + 1) - Y(i)) / h(i);
  const m = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ip = (i - 1 + n) % n, h0 = ip === n - 1 ? U(n) - U(n - 1) : h(ip), d0 = ip === n - 1 ? (Y(n) - Y(n - 1)) / h0 : dl(ip), h1 = h(i), d1 = dl(i);
    m[i] = d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  }
  const out = new Float32Array(N + 1);
  for (let j = 0; j <= N; j++) {
    let x = j / N; if (x < u[0]) x += 1;
    let i = n - 1; for (let s = 0; s < n; s++) { if (x >= U(s) && x < U(s + 1)) { i = s; break; } }
    const hh = U(i + 1) - U(i), t = (x - U(i)) / hh, t2 = t * t, t3 = t2 * t;
    out[j] = (2 * t3 - 3 * t2 + 1) * Y(i) + (t3 - 2 * t2 + t) * hh * m[i] + (-2 * t3 + 3 * t2) * Y(i + 1) + (t3 - t2) * hh * m[(i + 1) % n];
  }
  return out;
}

// The curves, keyed on the normalised stride u: contact at 0, toe-off at 0.5, the next contact at 1. (In time, a walk's
// stance is 60% of its stride, a run's 38%, a sprint's 26%.)
const WALK = {
  h: curve([[0, 22], [0.083, 20], [0.167, 12], [0.25, 4], [0.333, -4], [0.417, -11], [0.458, -9], [0.5, -3], [0.625, 13], [0.75, 23], [0.82, 25.5], [0.9, 24]]),
  k: curve([[0, 3], [0.042, 9], [0.125, 16], [0.208, 10], [0.292, 5], [0.35, 6], [0.417, 19], [0.458, 27], [0.5, 38], [0.5625, 52], [0.65, 61], [0.75, 48], [0.84, 26], [0.915, 9], [0.965, 3]]),
  f: curve([[0, -15], [0.033, -6], [0.067, 0], [0.2, 0], [0.333, 0], [0.375, 4], [0.417, 13], [0.458, 28], [0.5, 44], [0.5625, 41], [0.65, 25], [0.75, 7], [0.85, -6], [0.94, -13]]),
};
// (a runner's thigh sweeps from about 25 degrees in front of vertical at contact to as far behind at toe-off, the knee
// nearly straight and the foot pointed as it pushes away)
const RUN = {
  h: curve([[0, 26], [0.132, 13], [0.263, 0], [0.36, -12], [0.5, -22], [0.556, -19], [0.637, -2], [0.718, 18], [0.798, 35], [0.879, 42], [0.94, 36]]),
  k: curve([[0, 18], [0.105, 32], [0.197, 40], [0.36, 22], [0.5, 10], [0.556, 34], [0.637, 75], [0.718, 96], [0.798, 86], [0.879, 55], [0.944, 28]]),
  f: curve([[0, -6], [0.053, 0], [0.2, 0], [0.28, 2], [0.36, 12], [0.5, 55], [0.556, 58], [0.637, 48], [0.718, 28], [0.798, 12], [0.879, 0], [0.944, -6]]),
};
const SPRINT = {
  h: curve([[0, 30], [0.115, 18], [0.23, 6], [0.385, -14], [0.5, -25], [0.547, -20], [0.608, 6], [0.676, 36], [0.743, 62], [0.811, 74], [0.878, 68], [0.946, 46]]),
  k: curve([[0, 24], [0.1, 38], [0.2, 46], [0.385, 24], [0.5, 8], [0.547, 50], [0.595, 100], [0.642, 126], [0.696, 124], [0.764, 100], [0.831, 70], [0.899, 40], [0.953, 28]]),
  f: curve([[0, 10], [0.115, 4], [0.23, 4], [0.385, 20], [0.5, 56], [0.561, 58], [0.628, 42], [0.696, 20], [0.797, 5], [0.899, 0], [0.966, 6]]),
};
const MODES = [WALK, RUN, SPRINT];
export const STANCE = [0.6, 0.38, 0.24];

const at = (tab, u) => { const x = u * N, i = x | 0, f = x - i; return tab[i] + (tab[i + 1] - tab[i]) * f; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// step length (metres, for a body of scale 1) people choose at a speed, from walking studies and track measurements:
// a stroll takes short steps, a sprint long ones, and the cadence rises the whole way (about 1.9 steps a second at a
// walk, 2.8 at a jog, 3.9 at 8 m/s)
const SL = [[0, 0.3], [0.5, 0.48], [1.0, 0.62], [1.4, 0.72], [2.0, 0.85], [2.5, 0.95], [3.0, 1.08], [4.0, 1.32], [5.0, 1.55], [6.0, 1.75], [7.0, 1.92], [8.0, 2.05], [9.0, 2.15], [10.0, 2.25], [12.0, 2.4]];
export function stepLength(sp) {
  if (sp <= 0) return SL[0][1];
  for (let i = 1; i < SL.length; i++) if (sp <= SL[i][0]) { const a = SL[i - 1], b = SL[i]; return lerp(a[1], b[1], (sp - a[0]) / (b[0] - a[0])); }
  return SL[SL.length - 1][1];
}

// how much of each gait at a speed: a walk up to a brisk 2.3 m/s, a run by 3.2, the sprinter's form from 4.8 to 7
export function gaitWeights(sp, W) {
  const run = smooth(2.3, 3.2, sp), spr = smooth(4.8, 7.0, sp);
  W.walk = 1 - run; W.run = run * (1 - spr); W.sprint = run * spr; W.runB = run; W.sprB = spr;
  W.stanceF = lerp(STANCE[0], lerp(STANCE[1], STANCE[2], spr), run);
  return W;
}

// the normalised stride of a leg at phase p (0 = contact) for a stance fraction
export const normPhase = (p, stanceF) => (p < stanceF ? 0.5 * p / stanceF : 0.5 + 0.5 * (p - stanceF) / (1 - stanceF));

// one leg: its thigh, knee and foot at phase p (allocation free: writes into out). hs scales the thigh's sweep under the
// body to the stride (contact and toe-off in full), easing to none at mid-swing, so a long stride never overdrives the knee
export function sampleLeg(p, W, out, hs = 1) {
  const u = normPhase(p, W.stanceF);
  let h = 0, k = 0, f = 0;
  if (W.walk > 0) { h += at(WALK.h, u) * W.walk; k += at(WALK.k, u) * W.walk; f += at(WALK.f, u) * W.walk; }
  if (W.run > 0) { h += at(RUN.h, u) * W.run; k += at(RUN.k, u) * W.run; f += at(RUN.f, u) * W.run; }
  if (W.sprint > 0) { h += at(SPRINT.h, u) * W.sprint; k += at(SPRINT.k, u) * W.sprint; f += at(SPRINT.f, u) * W.sprint; }
  if (hs !== 1) { const sw = u < 0.5 ? 0 : Math.sin(Math.PI * (u - 0.5) * 2); h *= 1 + (hs - 1) * (1 - sw * sw); }
  out.u = u; out.h = h; out.k = k; out.f = f; out.stance = u < 0.5;
  return out;
}

// the foot as a rigid sole: the height of the ankle above the ground when the foot, pitched by f, rests on its lowest
// point (the heel when the toe is up, the ball of the foot when the heel is up); and how far the ankle has moved along
// the ground from where it stood with the foot flat, as the foot rolls over the heel or the ball
export const FOOT = { heel: 0.05, ball: 0.14 };
export function footHeight(f, ankleH, sc) {
  const c = Math.cos(f), s = Math.sin(f);
  return f >= 0 ? ankleH * c + FOOT.ball * sc * s : ankleH * c - FOOT.heel * sc * s;
}
export function footRoll(f, ankleH, sc) {
  const c = Math.cos(f), s = Math.sin(f);
  return f >= 0 ? FOOT.ball * sc * (1 - c) + ankleH * s : FOOT.heel * sc * (c - 1) + ankleH * s;
}

// the height of the hip joints above the ground for two legs' poses: in a walk the higher of the two legs (the other
// foot is lifting or swinging); in a run the leg on the ground, or between steps the flight from one foot to the next
// (a ballistic arc whose rise follows the time in the air)
export function pelvisHeight(L, R, W, dims, cycleHz) {
  const { thigh, shin, ankle, sc } = dims;
  const ext = (s) => thigh * Math.cos(s.h) + shin * Math.cos(s.h - s.k) + footHeight(s.f, ankle, sc);
  const eL = ext(L), eR = ext(R);
  const walkH = Math.max(eL, eR);
  if (W.runB <= 0) return walkH;
  let runH;
  if (L.stance) runH = eL; else if (R.stance) runH = eR;
  else {
    // in the air: from the toe-off of the leg that left to the contact of the next
    const left = L.u < R.u ? L : R;   // the foot that left the ground (just past toe-off; the other is about to land)
    const fl = 0.5 - W.stanceF, s = fl > 1e-3 ? Math.min(1, Math.max(0, (normToCycle(left.u, W.stanceF) - W.stanceF) / fl)) : 0.5;
    const tf = fl / Math.max(0.3, cycleHz), rise = 9.81 * tf * tf / 8;
    // the heights at take-off and at landing, from the curves themselves
    const hTO = thigh * Math.cos(W.hTO) + shin * Math.cos(W.hTO - W.kTO) + footHeight(W.fTO, ankle, sc);
    const hTD = thigh * Math.cos(W.hTD) + shin * Math.cos(W.hTD - W.kTD) + footHeight(W.fTD, ankle, sc);
    runH = lerp(hTO, hTD, s) + 4 * rise * s * (1 - s);
  }
  return lerp(walkH, Math.max(runH, Math.min(eL, eR)), W.runB);
}
const normToCycle = (u, stanceF) => (u < 0.5 ? u * 2 * stanceF : stanceF + (u - 0.5) * 2 * (1 - stanceF));

// the pose at take-off (u = 0.5) and at touch-down (u = 0) for the current blend, for the flight between steps
export function contactPoses(W) {
  let hTO = 0, kTO = 0, fTO = 0, hTD = 0, kTD = 0, fTD = 0;
  const w = [W.walk, W.run, W.sprint];
  for (let i = 0; i < 3; i++) { if (!w[i]) continue; const M = MODES[i];
    hTO += at(M.h, 0.5) * w[i]; kTO += at(M.k, 0.5) * w[i]; fTO += at(M.f, 0.5) * w[i];
    hTD += M.h[0] * w[i]; kTD += M.k[0] * w[i]; fTD += M.f[0] * w[i]; }
  W.hTO = hTO; W.kTO = kTO; W.fTO = fTO; W.hTD = hTD; W.kTD = kTD; W.fTD = fTD;
  return W;
}

// how far the ankle travels back under the body while the foot is planted, per metre of leg (thigh + shin), for each
// gait's curves: with the step length and stance fraction it says how much the stride's thigh swing must be scaled so
// the planted foot neither slides nor drags
const TRAVEL = MODES.map((M) => {
  const x = (u) => { const h = at(M.h, u), k = at(M.k, u); return 0.5 * Math.sin(h) + 0.5 * Math.sin(h - k); };
  return x(0.06) - x(0.4);
});
export function swingScale(W, stepLen, legLen) {
  const need = 4 * (0.4 - 0.06) * W.stanceF * stepLen;   // the body's travel over that part of the stance
  const have = (TRAVEL[0] * W.walk + TRAVEL[1] * W.run + TRAVEL[2] * W.sprint) * legLen;
  return have > 1e-3 ? Math.max(0.8, Math.min(1.3, need / have)) : 1;
}
export { TAU };
