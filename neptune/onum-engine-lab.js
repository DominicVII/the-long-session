/* onum-engine-lab.js — THE ENGINE'S LABORATORY, for "One Nation, Under, ME." (20261204a)
 *
 * The Academy no longer settles the Engine's conjectures with a hidden coin. Every one of them is put to an experiment that
 * really runs, here, in this browser, while you play: quantum amplitudes and the Born rule, numerical orbits, a gas of
 * particles hopping between two boxes, Wright–Fisher populations, a Hopfield memory, a sieve of primes, every two- and
 * three-state Turing machine. Before the first trial the Engine commits, in numbers, to what it expects, to the rival result
 * that would prove it wrong, and to how sure it is. That commitment is sealed with a hash. The verdict is wherever the
 * computation lands, and nothing else.
 *
 * Laid bare: every run keeps its seed and its random-number state, so any reader can replay it trial for trial and check that
 * the same numbers come out to the last digit. The record shows the exact code that ran (this file, read back by
 * Function.prototype.toString), the raw trials, the running estimate with its error, the CPU time spent and the count of
 * elementary operations. A computation is not a measurement of nature: each record says plainly what its model assumes and
 * what it cannot show.
 *
 * Plain script (no module syntax) so it also loads from file://. It does nothing without the host bridge in session.html
 * (window.ONUM_LAB_HOST); without this file the Academy settles the Engine's conjectures the old way.
 */
(function(){
"use strict";
if (typeof window === "undefined" || window.ONUM_LAB) return;
const LAB = window.ONUM_LAB = { v: 1, build: "20261204a" };
const HOST = () => window.ONUM_LAB_HOST || null;

/* ------------------------------------------------------------------ numbers ---------------------------------------------- */
let OPS = 0;            /* elementary operations done by every run since the page loaded (random draws, integration steps, numbers sieved) */
let MS = 0;             /* CPU milliseconds the laboratory has spent since the page loaded */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/* mulberry32, with its state kept in a plain object so a run can stop on any trial and resume bit for bit after a save */
function rnd(R) {
  R.s = (R.s + 0x6D2B79F5) | 0; let t = R.s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  OPS++; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function gauss(R) { const u = 1 - rnd(R), v = rnd(R); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function fnv(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const hex8 = n => ("0000000" + (n >>> 0).toString(16)).slice(-8);
function pickOf(R, arr) { return arr[Math.floor(rnd(R) * arr.length) % arr.length]; }
function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }
/* the logarithmic integral Li(x) = li(x) - li(2), by Ramanujan's series for li */
function Li(x) {
  const L = Math.log(x), g = 0.5772156649015329; let s = 0, f = 1, inner = 0;
  for (let n = 1; n < 200; n++) { f *= L / n; if ((n - 1) % 2 === 0) inner += 1 / n; /* sum of 1/(2k+1) for k <= (n-1)/2 */
    const term = (n % 2 ? 1 : -1) * f / Math.pow(2, n - 1) * inner; s += term; if (Math.abs(term) < 1e-17 * Math.abs(s) && n > 20) break; }
  return g + Math.log(L) + Math.sqrt(x) * s - 1.045163780117493;
}
/* a proportion and its standard error; with nothing seen yet the error is one trial's worth, never zero */
function prop(k, n) { if (!n) return { v: 0, se: 1 }; const p = k / n; return { v: p, se: Math.sqrt(Math.max(p * (1 - p), 1 / n) / n) }; }
function meanSe(n, s, ss) { if (n < 2) return { v: n ? s / n : 0, se: Infinity }; const m = s / n, va = Math.max(0, (ss - n * m * m) / (n - 1)); return { v: m, se: Math.sqrt(va / n) }; }

/* ------------------------------------------------------------------ the experiments ---------------------------------------
   Each one: a field, the stage of the machines that can run it, its seeded parameters, two rival theories each with the number
   it predicts (index 0 is the one established science holds; the Engine may hold either), the unit of work (step), the
   sufficient statistics (init), and how the measured value and its standard error are read off them (measure).
   Exact experiments (mathematics) have no error and finish when the range is exhausted.                                       */
const X = {};

X.bell = {
  dom: "quantum", stage: 4, field: "quantum physics", title: "Bell's inequality (CHSH)",
  kw: /entangle|bell|nonlocal|non-local|hidden variable|local real|spooky|correlat/i,
  qty: "|S|, the CHSH sum of four correlations", unit: "pairs",
  params(R) { const f = rnd(R) * Math.PI * 2; return { phi: +f.toFixed(6), a: f, a2: f + Math.PI / 2, b: f + Math.PI / 4, b2: f + 3 * Math.PI / 4 }; },
  label: p => "Two spin-½ particles in the singlet state; Alice measures at " + (p.phi % (2 * Math.PI)).toFixed(3) + " or +90°, Bob at +45° or +135°",
  theories: () => [
    { k: "qm", name: "Quantum mechanics", v: 2 * Math.SQRT2, say: "entangled pairs are correlated more strongly than any local account allows: |S| = 2√2 ≈ 2.828" },
    { k: "lhv", name: "Local hidden variables", v: 2, say: "each particle carries its answers with it, so no arrangement of detectors can push |S| past 2" }],
  init: () => ({ n: [0, 0, 0, 0], s: [0, 0, 0, 0] }),
  /* one pair: pick a pair of settings, then draw the two outcomes from the Born rule applied to the singlet's amplitudes */
  step(p, st, R) {
    const k = Math.floor(rnd(R) * 4) & 3, ta = k < 2 ? p.a : p.a2, tb = (k & 1) ? p.b2 : p.b;
    const ea = [[Math.cos(ta / 2), Math.sin(ta / 2)], [-Math.sin(ta / 2), Math.cos(ta / 2)]];   /* spin along ta: +1 then -1 eigenvectors, z basis */
    const eb = [[Math.cos(tb / 2), Math.sin(tb / 2)], [-Math.sin(tb / 2), Math.cos(tb / 2)]];
    const psi = [0, Math.SQRT1_2, -Math.SQRT1_2, 0];                                              /* (|01> - |10>)/√2 */
    const u = rnd(R); let acc = 0, A = -1, B = -1;
    for (let i = 0, done = false; i < 2 && !done; i++) for (let j = 0; j < 2; j++) {
      const amp = ea[i][0] * eb[j][0] * psi[0] + ea[i][0] * eb[j][1] * psi[1] + ea[i][1] * eb[j][0] * psi[2] + ea[i][1] * eb[j][1] * psi[3];
      acc += amp * amp; if (u < acc) { A = i ? -1 : 1; B = j ? -1 : 1; done = true; break; } }
    st.n[k]++; st.s[k] += A * B; return [["a,b", "a,b′", "a′,b", "a′,b′"][k], A, B];
  },
  measure(p, st) {
    const E = st.n.map((n, i) => n ? st.s[i] / n : 0), S = E[0] - E[1] + E[2] + E[3];
    const se = Math.sqrt(st.n.reduce((a, n, i) => a + (n ? (1 - E[i] * E[i]) / n : 1), 0));
    return { v: Math.abs(S), se, n: st.n.reduce((a, b) => a + b, 0), extra: "E(a,b) " + E[0].toFixed(3) + ", E(a,b′) " + E[1].toFixed(3) + ", E(a′,b) " + E[2].toFixed(3) + ", E(a′,b′) " + E[3].toFixed(3) };
  },
  minN: 2000, maxN: 600000, tol: () => 0.01,
  what: "A simulation of the quantum formalism: a two-particle state vector and the Born rule, sampled one pair at a time.",
  cannot: "It shows what quantum mechanics implies, not that nature obeys it. A local hidden-variable world would need its own simulation."
};

X.zeno = {
  dom: "quantum", stage: 4, field: "quantum physics", title: "The quantum Zeno effect",
  kw: /zeno|watch|observ|measur|frozen|freez|look(ed|ing)? at/i,
  qty: "fraction of atoms still in the starting state", unit: "atoms",
  params(R) { return { N: pickOf(R, [3, 4, 5, 6, 8, 10, 12, 16, 20, 25]) }; },
  label: p => "A two-level atom driven through a half turn (π), checked " + p.N + " times on the way",
  theories: p => [
    { k: "zeno", name: "Measurement holds the state (Zeno)", v: Math.pow(Math.cos(Math.PI / (2 * p.N)), 2 * p.N), say: "each look resets the state, so the atom survives with probability cos²ᴺ(π/2N) = " + Math.pow(Math.cos(Math.PI / (2 * p.N)), 2 * p.N).toFixed(4) },
    { k: "free", name: "Looking changes nothing", v: 0, say: "the atom turns over as it would unwatched, and none is found where it started" }],
  init: () => ({ n: 0, k: 0 }),
  step(p, st, R) {
    let a0 = 1, a1 = 0, i = 0; const th = Math.PI / p.N, c = Math.cos(th / 2), s = Math.sin(th / 2);
    for (; i < p.N; i++) { const b0 = c * a0 - s * a1, b1 = s * a0 + c * a1;     /* one Nth of the drive: a real rotation of the amplitudes */
      if (rnd(R) < b0 * b0) { a0 = 1; a1 = 0; } else break; }                     /* look: Born rule, and the state collapses */
    const ok = i === p.N ? 1 : 0; st.n++; st.k += ok; return [ok ? "still there" : "flipped at look " + (i + 1), ok];
  },
  measure: (p, st) => Object.assign(prop(st.k, st.n), { n: st.n }),
  minN: 400, maxN: 200000, tol: () => 0.01,
  what: "A simulation of a driven qubit: exact rotation of its amplitudes between looks, and a Born-rule draw with collapse at each look.",
  cannot: "It assumes that a look is an ideal, instant projective measurement. Real detectors take time and miss."
};

X.deco = {
  dom: "quantum", stage: 3, field: "quantum physics", title: "Interference under phase noise (decoherence)",
  kw: /decoher|noise|interfer|collapse|environment|classical|wave/i,
  qty: "fringe visibility V", unit: "photons",
  params(R) { return { sig: +(0.3 + rnd(R) * 1.7).toFixed(3) }; },
  label: p => "A Mach–Zehnder interferometer whose path difference is jostled by random phase noise of spread σ = " + p.sig + " rad",
  theories: p => [
    { k: "deco", name: "Noise washes out the fringes", v: Math.exp(-p.sig * p.sig / 2), say: "averaging over the noise leaves V = e^(−σ²/2) = " + Math.exp(-p.sig * p.sig / 2).toFixed(4) },
    { k: "robust", name: "Interference survives noise", v: 1, say: "each photon still interferes with itself, so the fringes stay at full visibility, V = 1" }],
  init: () => ({ n0: 0, c0: 0, n1: 0, c1: 0 }),
  step(p, st, R) {
    const dark = rnd(R) < 0.5, phi = (dark ? Math.PI : 0) + p.sig * gauss(R), P = Math.cos(phi / 2) ** 2, click = rnd(R) < P ? 1 : 0;
    if (dark) { st.n1++; st.c1 += click; } else { st.n0++; st.c0 += click; }
    return [dark ? "set to π" : "set to 0", +phi.toFixed(4), click];
  },
  measure(p, st) { const a = prop(st.c0, st.n0), b = prop(st.c1, st.n1); return { v: a.v - b.v, se: Math.sqrt(a.se * a.se + b.se * b.se), n: st.n0 + st.n1 }; },
  minN: 1000, maxN: 400000, tol: () => 0.01,
  what: "A simulation of single photons in an interferometer: a Gaussian random phase per photon, and a Born-rule detection.",
  cannot: "Real decoherence is entanglement with an environment; here it is modelled as classical phase noise, which gives the same fringes."
};

X.urn = {
  dom: "time", stage: 1, field: "thermodynamics", title: "How long until a gas un-mixes (Kac recurrence)",
  kw: /entropy|arrow|time|revers|recur|return|disorder|past|future|irreversib/i,
  qty: "mean number of hops until every particle is back in the left box", unit: "returns",
  params(R) { return { N: pickOf(R, [6, 7, 8, 9, 10, 11]) }; },
  label: p => "Ehrenfest's urn: " + p.N + " particles start in the left box; each tick one, chosen at random, hops to the other box",
  theories: p => [
    { k: "kac", name: "Returns are exponentially rare (Kac)", v: Math.pow(2, p.N), say: "the ordered state is one arrangement in 2ᴺ, so the mean wait to see it again is 2ᴺ = " + Math.pow(2, p.N) + " hops" },
    { k: "nodir", name: "Time has no favoured direction here", v: 2 * p.N, say: "the gas returns as readily as it spread, within about 2N = " + (2 * p.N) + " hops" }],
  init: () => ({ n: 0, s: 0, ss: 0 }),
  step(p, st, R) {
    let k = p.N, t = 0;
    do { if (rnd(R) < k / p.N) k--; else k++; t++; } while (k !== p.N && t < 5e7);
    st.n++; st.s += t; st.ss += t * t; return [t];
  },
  measure: (p, st) => Object.assign(meanSe(st.n, st.s, st.ss), { n: st.n }),
  minN: 400, maxN: 200000, tol: p => 0.02 * Math.pow(2, p.N),
  what: "A Monte Carlo of the Ehrenfest urn: a random particle hops each tick, counted until the starting arrangement comes back.",
  cannot: "It is a toy gas with no positions or speeds. It shows why disorder almost never undoes itself; it says nothing about why the universe began ordered."
};

X.orbit = {
  dom: "cosmos", stage: 2, field: "celestial mechanics", title: "Do orbits close? (perihelion precession)",
  kw: /gravit|orbit|planet|star|inverse.square|kepler|newton|law of force|galax|spacetime/i,
  qty: "turn of the perihelion per orbit, radians", unit: "orbits",
  params(R) { return { eps: pickOf(R, [-0.03, -0.02, -0.01, 0.01, 0.02, 0.03, 0.05]), dt: 0.002, kick: 0.03 }; },
  label: p => "A planet under a central force falling as 1/r^(2" + (p.eps < 0 ? "−" : "+") + Math.abs(p.eps) + "), started 3% faster than a circular orbit, integrated by velocity Verlet at dt = " + p.dt,
  theories: p => [
    { k: "apse", name: "Any departure from 1/r² turns the orbit", v: 2 * Math.PI * (1 / Math.sqrt(1 - p.eps) - 1), say: "the perihelion turns by 2π(1/√(1−ε) − 1) = " + (2 * Math.PI * (1 / Math.sqrt(1 - p.eps) - 1)).toFixed(5) + " rad each orbit" },
    { k: "closed", name: "Orbits close for any near-inverse-square law", v: 0, say: "a planet comes back to the same perihelion every time: a turn of 0" }],
  init: p => { const v = Math.sqrt(Math.pow(1, -(1 + p.eps))) * (1 + p.kick); return { x: 1, y: 0, vx: 0, vy: v, th: 0, r1: 1, r2: 1, t1: 0, t2: 0, steps: 0, first: null, last: null, n: 0, s: 0, ss: 0 }; },
  /* 250 integration steps; a perihelion is a local minimum of r, located between samples by a parabola */
  step(p, st, R) {
    let out = null; const k = -(3 + p.eps);
    let ax = st.x * Math.pow(st.x * st.x + st.y * st.y, k / 2) * -1, ay = st.y * Math.pow(st.x * st.x + st.y * st.y, k / 2) * -1;
    for (let i = 0; i < 250; i++) {
      st.vx += ax * p.dt / 2; st.vy += ay * p.dt / 2; const px = st.x, py = st.y; st.x += st.vx * p.dt; st.y += st.vy * p.dt;
      const r2 = st.x * st.x + st.y * st.y, f = -Math.pow(r2, k / 2); ax = st.x * f; ay = st.y * f; st.vx += ax * p.dt / 2; st.vy += ay * p.dt / 2;
      let d = Math.atan2(st.y, st.x) - Math.atan2(py, px); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      const th = st.th + d, r = Math.sqrt(r2); st.steps++; OPS += 30;
      if (st.steps > 2 && st.r1 < st.r2 && st.r1 <= r) {
        const den = st.r2 - 2 * st.r1 + r, off = den > 0 ? 0.5 * (st.r2 - r) / den : 0, ang = st.th + off * (th - st.t1) / 2;   /* samples: (st.r2, st.t1), (st.r1, st.th), (r, th) */
        if (st.last != null) { const adv = ang - st.last - 2 * Math.PI; st.n++; st.s += adv; st.ss += adv * adv; out = [st.n, +adv.toFixed(7)]; } else st.first = ang;
        st.last = ang;
      }
      st.t2 = st.t1; st.t1 = st.th; st.th = th; st.r2 = st.r1; st.r1 = r;
    }
    return out;
  },
  measure(p, st) { const m = meanSe(st.n, st.s, st.ss); return { v: m.v, se: st.n >= 2 ? Math.max(m.se, 2e-5) : Infinity, n: st.n }; },
  minN: 6, maxN: 80, tol: p => 0.05 * Math.abs(2 * Math.PI * (1 / Math.sqrt(1 - p.eps) - 1)) + 3e-4,
  what: "A numerical integration of Newton's second law for one planet under a power-law central force, with a symplectic integrator.",
  cannot: "It tests the mathematics of a force law, not which force law the sky obeys. The formula it is checked against holds for nearly circular orbits."
};

X.fixation = {
  dom: "life", stage: 2, field: "evolution", title: "Does selection beat chance? (fixation of a new gene)",
  kw: /evolut|selection|gene|mutation|life|organism|species|fitness|darwin|cell|biolog/i,
  qty: "fraction of new mutants that take over the whole population", unit: "mutants",
  params(R) { return { N: pickOf(R, [20, 30, 40, 50, 80]), s: pickOf(R, [0.02, 0.03, 0.05, 0.08]) }; },
  label: p => "Wright–Fisher population of " + p.N + "; one new mutant with a " + (p.s * 100).toFixed(0) + "% advantage, followed until it is lost or fixed",
  theories: p => { const u = (1 - Math.exp(-2 * p.s)) / (1 - Math.exp(-2 * p.N * p.s)); return [
    { k: "kimura", name: "Selection tilts the odds (Kimura)", v: u, say: "a mutant with advantage s fixes with probability (1 − e^(−2s))/(1 − e^(−2Ns)) = " + u.toFixed(4) },
    { k: "drift", name: "Chance alone decides", v: 1 / p.N, say: "in a small population the advantage is drowned out: it fixes as often as a neutral gene, 1/N = " + (1 / p.N).toFixed(4) }]; },
  init: () => ({ n: 0, k: 0, g: 0 }),
  step(p, st, R) {
    let i = 1, g = 0;
    while (i > 0 && i < p.N) { const x = i / p.N, ps = x * (1 + p.s) / (1 + x * p.s); let c = 0; for (let j = 0; j < p.N; j++) if (rnd(R) < ps) c++; i = c; g++; }
    st.n++; st.k += i === p.N ? 1 : 0; st.g += g; return [i === p.N ? "fixed" : "lost", g];
  },
  measure: (p, st) => Object.assign(prop(st.k, st.n), { n: st.n, extra: "mean generations to settle " + (st.n ? (st.g / st.n).toFixed(1) : "–") }),
  minN: 1500, maxN: 300000, tol: p => 0.08 * (1 - Math.exp(-2 * p.s)) / (1 - Math.exp(-2 * p.N * p.s)),
  what: "A Monte Carlo of the Wright–Fisher model: every generation is drawn by binomial sampling from the last, weighted by fitness.",
  cannot: "Real populations have sex, structure and changing environments; this one has none of them. The formula is Kimura's diffusion approximation, close but not exact."
};

X.hopfield = {
  dom: "mind", stage: 3, field: "mind and memory", title: "How much can a network of neurons remember? (Hopfield capacity)",
  kw: /conscious|mind|memory|remember|brain|neuron|think|aware|experience|percept|feeling/i,
  qty: "fraction of memories recalled from a damaged cue", unit: "recalls",
  params(R) { return { N: 100, a: pickOf(R, [0.04, 0.06, 0.08, 0.25, 0.3, 0.4]), noise: 0.1 }; },
  label: p => "A Hopfield network of " + p.N + " neurons storing " + Math.round(p.a * p.N) + " random memories (load α = " + p.a + "), each cued with 10% of its bits flipped",
  theories: p => { const holds = p.a < 0.138; const H = { k: "holds", name: "Recall holds below the capacity", v: 1, say: "with α = " + p.a + " the network finds its way back: nearly every cue is recalled" },
    F = { k: "fails", name: "Recall breaks down", v: 0, say: "with α = " + p.a + " the memories interfere and almost no cue is recalled" };
    return holds ? [H, F] : [F, H]; },
  init: () => ({ n: 0, k: 0, m: 0 }),
  step(p, st, R) {
    const N = p.N, P = Math.max(1, Math.round(p.a * N)), xi = new Int8Array(P * N), W = new Float32Array(N * N), s = new Int8Array(N);
    for (let i = 0; i < P * N; i++) xi[i] = rnd(R) < 0.5 ? -1 : 1;
    for (let u = 0; u < P; u++) { const o = u * N; for (let i = 0; i < N; i++) { const a = xi[o + i]; for (let j = i + 1; j < N; j++) { const w = a * xi[o + j] / N; W[i * N + j] += w; W[j * N + i] += w; } } }
    OPS += P * N * N / 2;
    for (let i = 0; i < N; i++) s[i] = xi[i] * (rnd(R) < p.noise ? -1 : 1);
    for (let sweep = 0, ch = 1; sweep < 40 && ch; sweep++) { ch = 0;
      for (let i = 0; i < N; i++) { let h = 0; for (let j = 0; j < N; j++) h += W[i * N + j] * s[j]; const v = h >= 0 ? 1 : -1; if (v !== s[i]) { s[i] = v; ch = 1; } } OPS += N * N; }
    let m = 0; for (let i = 0; i < N; i++) m += s[i] * xi[i]; m /= N;
    const ok = m >= 0.96 ? 1 : 0; st.n++; st.k += ok; st.m += m; return [+m.toFixed(3), ok];
  },
  measure: (p, st) => Object.assign(prop(st.k, st.n), { n: st.n, extra: "mean overlap with the stored memory " + (st.n ? (st.m / st.n).toFixed(3) : "–") }),
  minN: 150, maxN: 20000, tol: () => 0.15,
  what: "A real Hopfield network: Hebbian weights, a corrupted cue, and asynchronous updates until the state stops changing. Recall means at least 96% of bits right.",
  cannot: "Remembering is not experiencing. This measures a memory's capacity, and nothing about whether anything is felt."
};

X.shannon = {
  dom: "info", stage: 1, field: "information", title: "Can redundancy beat noise? (repetition over a noisy line)",
  kw: /information|signal|message|noise|copy|channel|transmi|compress|redundan/i,
  qty: "fraction of bits decoded wrongly", unit: "bits",
  params(R) { return { p: pickOf(R, [0.05, 0.1, 0.15, 0.2, 0.25]), r: pickOf(R, [3, 5, 7, 9]) }; },
  label: p => "Each bit sent " + p.r + " times down a line that flips each copy with probability " + p.p + "; majority vote at the far end",
  theories: p => { let pe = 0; for (let k = Math.floor(p.r / 2) + 1; k <= p.r; k++) pe += binom(p.r, k) * Math.pow(p.p, k) * Math.pow(1 - p.p, p.r - k);
    return [{ k: "vote", name: "Redundancy suppresses errors", v: pe, say: "a bit is lost only if most copies flip: " + pe.toExponential(3) },
      { k: "noise", name: "Copies do not help", v: p.p, say: "every copy is as unreliable as the first, so the error stays " + p.p }]; },
  init: () => ({ n: 0, k: 0 }),
  step(p, st, R) { let f = 0; for (let i = 0; i < p.r; i++) if (rnd(R) < p.p) f++; const bad = f > p.r / 2 ? 1 : 0; st.n++; st.k += bad; return [f, bad]; },
  measure: (p, st) => Object.assign(prop(st.k, st.n), { n: st.n }),
  minN: 2000, maxN: 2000000, tol: () => 0.002,
  what: "A Monte Carlo of a binary symmetric channel with a repetition code and majority decoding.",
  cannot: "Repetition is the crudest code. Shannon's theorem promises far better ones; this run tests only the crude one."
};

X.beaver = {
  dom: "info", stage: 2, field: "computation", title: "The busy beaver: how long can a tiny machine run and still stop?",
  kw: /halt|turing|comput|machine|program|algorithm|limit|undecid|calculat/i,
  qty: "longest run, in steps, of any machine that halts", unit: "machines",
  params(R, st0) { const n = st0 >= 5 ? 3 : 2; return { n, cap: n === 3 ? 120 : 60, fixA0: n === 3 }; },
  label: p => "Every " + p.n + "-state, 2-symbol Turing machine" + (p.fixA0 ? " whose first move is 1RB (any machine reduces to one of these by renaming states and mirroring the tape)" : "") + ", each run on a blank tape for up to " + p.cap + " steps",
  theories: p => p.n === 3 ? [
    { k: "rado", name: "Lin and Radó: S(3) = 21", v: 21, say: "no three-state machine that halts takes more than 21 steps" },
    { k: "more", name: "Some machine runs longer", v: 22, say: "a three-state machine exists that halts after more than 21 steps" }] : [
    { k: "rado", name: "Radó: S(2) = 6", v: 6, say: "no two-state machine that halts takes more than 6 steps" },
    { k: "more", name: "Some machine runs longer", v: 7, say: "a two-state machine exists that halts after more than 6 steps" }],
  init: p => ({ i: 0, total: p.fixA0 ? Math.pow(16, 5) : Math.pow(12, 4), halted: 0, capped: 0, best: 0, bestOnes: 0, champ: "" }),
  /* 256 machines per unit. A transition is (write, move, next state); next state n means halt */
  step(p, st) {
    const n = p.n, opts = 2 * 2 * (n + 1), tape = new Uint8Array(2 * p.cap + 3); let out = null;
    for (let b = 0; b < 256 && st.i < st.total; b++, st.i++) {
      const T = new Array(2 * n); let idx = st.i;
      if (p.fixA0) { T[0] = [1, 1, 1]; for (let t = 1; t < 2 * n; t++) { const o = idx % opts; idx = Math.floor(idx / opts); T[t] = [o & 1, (o >> 1) & 1, o >> 2]; } }
      else for (let t = 0; t < 2 * n; t++) { const o = idx % opts; idx = Math.floor(idx / opts); T[t] = [o & 1, (o >> 1) & 1, o >> 2]; }
      if (!T.some(t => t[2] === n)) { st.capped++; continue; }                    /* no halting transition: it can never stop */
      tape.fill(0); let h = p.cap + 1, s = 0, steps = 0;
      while (steps < p.cap) { const tr = T[s * 2 + tape[h]]; tape[h] = tr[0]; h += tr[1] ? 1 : -1; s = tr[2]; steps++; if (s === n) break; }
      OPS += steps;
      if (s === n) { st.halted++; if (steps > st.best) { let ones = 0; for (let q = 0; q < tape.length; q++) ones += tape[q];
          st.best = steps; st.bestOnes = ones; st.champ = T.map((t, j) => (t[0]) + (t[1] ? "R" : "L") + (t[2] === n ? "H" : "ABC"[t[2]])).join(" "); out = [st.i, steps, ones, st.champ]; } }
      else st.capped++;
    }
    return out;
  },
  measure: (p, st) => ({ v: st.best, se: 0, n: st.i, extra: st.halted + " halted, " + st.capped + " never halted within " + p.cap + " steps (or have no halting transition); champion " + (st.champ || "–") + " with " + st.bestOnes + " ones" }),
  done: (p, st) => st.i >= st.total, prog: (p, st) => st.i / st.total, exact: true, tol: () => 0,
  what: "Exhaustive enumeration: every machine of this size is built from its number and run, step by step, on a blank tape.",
  cannot: "A machine still running at the cap is not proven to run forever; that proof is the hard part, and it was done by hand in 1965. This run confirms that no machine halts later within the cap."
};

/* a sieve of Eratosthenes for the small primes, kept out of the save and rebuilt on demand */
function smallPrimes(lim) { const c = new Uint8Array(lim + 1), out = []; for (let i = 2; i <= lim; i++) { if (c[i]) continue; out.push(i); for (let j = i * i; j <= lim; j += i) c[j] = 1; } OPS += lim; return out; }

X.primes = {
  dom: "found", stage: 0, field: "number theory", title: "How the primes thin out (the prime number theorem)",
  kw: /prime|number|arithmetic|integer|mathemat|infinite|count/i,
  qty: "π(X), the number of primes up to X", unit: "numbers sieved",
  params(R, st0) { return { X: st0 >= 3 ? pickOf(R, [5e6, 1e7, 2e7]) : st0 >= 1 ? pickOf(R, [1e6, 2e6, 5e6]) : pickOf(R, [2e5, 5e5, 1e6]) }; },
  label: p => "Every whole number up to " + p.X.toLocaleString("en-US") + ", sieved in blocks of 65,536",
  theories: p => [
    { k: "li", name: "Gauss: π(x) ≈ Li(x)", v: Li(p.X), say: "the count follows the logarithmic integral: Li(X) ≈ " + Math.round(Li(p.X)).toLocaleString("en-US") },
    { k: "xlog", name: "Legendre's first guess: π(x) ≈ x / ln x", v: p.X / Math.log(p.X), say: "the count follows x/ln x ≈ " + Math.round(p.X / Math.log(p.X)).toLocaleString("en-US") }],
  init: () => ({ lo: 2, count: 0 }),
  prep: p => ({ base: smallPrimes(Math.ceil(Math.sqrt(p.X)) + 1), seg: new Uint8Array(65536) }),
  step(p, st, R, C) {
    const lo = st.lo, hi = Math.min(p.X, lo + 65535), seg = C.seg; seg.fill(0, 0, hi - lo + 1);
    for (const q of C.base) { if (q * q > hi) break; let m = Math.max(q * q, Math.ceil(lo / q) * q); for (; m <= hi; m += q) seg[m - lo] = 1; }
    let c = 0; for (let i = 0; i <= hi - lo; i++) if (!seg[i]) c++;
    OPS += (hi - lo + 1) * 2; st.count += c; st.lo = hi + 1; return [hi, st.count];
  },
  measure: (p, st) => ({ v: st.count, se: 0, n: st.lo - 1, extra: st.lo > p.X ? "Li(X) − π(X) = " + Math.round(Li(p.X) - st.count) + "; π(X) − X/ln X = " + Math.round(st.count - p.X / Math.log(p.X)) : "sieved to " + (st.lo - 1).toLocaleString("en-US") }),
  done: (p, st) => st.lo > p.X, prog: (p, st) => (st.lo - 1) / p.X, exact: true, tol: p => 0.01 * Li(p.X),
  what: "An exact count: a segmented sieve of Eratosthenes over every number in the range.",
  cannot: "A finite count cannot prove an asymptotic law. It shows which formula the primes up to X actually follow."
};

X.goldbach = {
  dom: "found", stage: 0, field: "number theory", title: "Is every even number the sum of two primes? (Goldbach)",
  kw: /sum|even|goldbach|pair|two primes|additive/i,
  qty: "even numbers that are not the sum of two primes", unit: "even numbers",
  params(R, st0) { return { X: st0 >= 2 ? pickOf(R, [1e6, 2e6]) : pickOf(R, [1e5, 2e5, 5e5]) }; },
  label: p => "Every even number from 4 to " + p.X.toLocaleString("en-US") + ", each split as p + q with the smallest prime p that works",
  theories: () => [
    { k: "gold", name: "Goldbach holds in the range", v: 0, say: "every one of them splits into two primes: no exception" },
    { k: "fail", name: "An exception exists in the range", v: 1, say: "at least one even number in the range is not the sum of two primes" }],
  init: () => ({ next: 4, bad: 0, hardest: 0, hardP: 2 }),
  prep: p => { const c = new Uint8Array(p.X + 1); c[0] = c[1] = 1; for (let i = 2; i * i <= p.X; i++) if (!c[i]) for (let j = i * i; j <= p.X; j += i) c[j] = 1; OPS += p.X; return { comp: c }; },
  step(p, st, R, C) {
    let out = null; const c = C.comp;
    for (let b = 0; b < 4000 && st.next <= p.X; b++, st.next += 2) { const n = st.next; let q = 2, ok = false;
      for (; q <= n / 2; q++) { OPS++; if (!c[q] && !c[n - q]) { ok = true; break; } }
      if (!ok) { st.bad++; out = [n, "no split"]; } else if (q > st.hardP) { st.hardP = q; st.hardest = n; out = [n, q + " + " + (n - q)]; } }
    return out;
  },
  measure: (p, st) => ({ v: st.bad, se: 0, n: (st.next - 4) / 2, extra: "checked to " + (st.next - 2).toLocaleString("en-US") + "; the hardest was " + st.hardest.toLocaleString("en-US") + " = " + st.hardP + " + " + (st.hardest - st.hardP) }),
  done: (p, st) => st.next > p.X || st.bad > 0, prog: (p, st) => Math.min(1, st.next / p.X), exact: true, tol: () => 0,
  what: "An exhaustive check: a sieve marks the primes, then every even number is split by trying the primes in order.",
  cannot: "No finite check proves Goldbach's conjecture. It has been checked by others to 4×10¹⁸; this run checks its own range."
};

X.collatz = {
  dom: "found", stage: 0, field: "number theory", title: "Does every number fall to 1? (Collatz)",
  kw: /sequence|iterat|always|collatz|fall|descend|chaos|simple rule/i,
  qty: "starting numbers that never fall below themselves", unit: "numbers",
  params(R, st0) { return { X: st0 >= 2 ? pickOf(R, [1e6, 3e6]) : pickOf(R, [1e5, 3e5, 1e6]) }; },
  label: p => "Every starting number from 2 to " + p.X.toLocaleString("en-US") + ": halve it if even, else triple it and add one, until it drops below where it started",
  theories: () => [
    { k: "falls", name: "Every number falls", v: 0, say: "every start drops below itself, and so, by induction, reaches 1" },
    { k: "escape", name: "Some number escapes or cycles", v: 1, say: "some start in the range never comes back down" }],
  init: () => ({ next: 2, bad: 0, maxT: 0, maxN: 1, peak: 1 }),
  step(p, st) {
    let out = null;
    for (let b = 0; b < 4000 && st.next <= p.X; b++, st.next++) { const n = st.next; let v = n, t = 0;
      while (v >= n && t < 100000) { v = (v % 2) ? 3 * v + 1 : v / 2; t++; if (v > st.peak) st.peak = v; } OPS += t;
      if (v >= n) { st.bad++; out = [n, "did not fall in 100,000 steps"]; } else if (t > st.maxT) { st.maxT = t; st.maxN = n; out = [n, t + " steps to fall below itself"]; } }
    return out;
  },
  measure: (p, st) => ({ v: st.bad, se: 0, n: st.next - 2, extra: "checked to " + (st.next - 1).toLocaleString("en-US") + "; slowest to fall: " + st.maxN.toLocaleString("en-US") + " (" + st.maxT + " steps); highest value reached " + st.peak.toLocaleString("en-US") }),
  done: (p, st) => st.next > p.X || st.bad > 0, prog: (p, st) => Math.min(1, st.next / p.X), exact: true, tol: () => 0,
  what: "An exhaustive check in ascending order: once every smaller number is known to reach 1, a number that drops below itself does too.",
  cannot: "No finite check proves the Collatz conjecture; it has been checked to about 2.95×10²⁰. This run checks its own range."
};

LAB.kinds = X;

/* ------------------------------------------------------------------ the record kept in the save -------------------------------
   G.inq.fnd.lab = {v, n, runs:[run], ops, ms, last}. A run is plain JSON: its seed, the generator state after the parameters
   were drawn (r0) and now (R), its sufficient statistics (st), the units of work done, the sealed prediction, a thinned
   series of the running estimate, the first and the latest raw trials, and the verdict once there is one.                    */
const MAX_ACTIVE = 2, KEEP_RUNS = 20, KEEP_RAW = 6, SERIES_MAX = 40, RAW_N = 18, MIN_GAP_DAYS = 4;
const now = () => (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
const CACHE = {};                                   /* prepared tables (sieves), rebuilt from the parameters when needed, never saved */
const RATE = { ops: 0, t: 0, v: 0 };
const RAWH = {
  bell: ["settings", "Alice", "Bob"], zeno: ["outcome", "survived"], deco: ["interferometer", "phase (rad)", "click"], urn: ["hops until all were back"],
  orbit: ["orbit", "turn of perihelion (rad)"], fixation: ["fate", "generations"], hopfield: ["overlap", "recalled"], shannon: ["copies flipped", "decoded wrong"],
  beaver: ["machine no.", "steps", "ones", "transition table"], primes: ["sieved to", "primes so far"], goldbach: ["even number", "split"], collatz: ["start", "result"] };
const AUX = { beaver: st => st.halted, goldbach: st => st.hardP, collatz: st => st.maxT };
const cap = s => { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const r7 = v => (typeof v === "number" && isFinite(v)) ? +v.toPrecision(7) : null;
const r5 = v => (typeof v === "number" && isFinite(v)) ? +v.toPrecision(5) : null;
function thin(S, max) { if (S.length > max) S.splice(1, S.length - 2).forEach((x, i) => { if (i % 2 === 0) S.splice(S.length - 1, 0, x); }); }

/* The game's save rounds every fraction to four places (saveRound in the game). A run's numbers must come back exactly, or a
   run carried across a reload would go on from a rounded state and no longer replay to the last digit, and its seal would no
   longer match. So a run is written with the fields that hold fractions packed into one exact JSON string (x), which the save
   does not touch, and unpacked the first time the record is read again. Nothing else about the save changes.              */
const PACK = ["p", "st", "next", "series", "raw", "tail", "verdict"];
function packed() {
  const o = {}, x = {};
  Object.keys(this).forEach(f => { if (PACK.indexOf(f) >= 0) x[f] = this[f]; else o[f] = this[f]; });
  o.x = JSON.stringify(x); return o;
}
function unpack(r) {
  if (!r || typeof r !== "object" || Object.prototype.hasOwnProperty.call(r, "toJSON")) return r;
  if (typeof r.x === "string") { try { Object.assign(r, JSON.parse(r.x)); } catch (e) {} }
  delete r.x;
  Object.defineProperty(r, "toJSON", { value: packed, enumerable: false, configurable: true, writable: true });
  return r;
}
const plain = r => JSON.parse(JSON.stringify(Object.assign({}, r)));

function lab() {
  const H = HOST(); if (!H) return null; let F = null; try { F = H.fnd(); } catch (e) { return null; } if (!F) return null;
  if (!F.lab || F.lab.v !== 1) F.lab = { v: 1, n: 0, runs: [], ops: 0, ms: 0, last: -99 };
  F.lab.runs.forEach(unpack);
  return F.lab;
}
function runOf(id) { const L = lab(); return L ? L.runs.find(r => r.id === id) || null : null; }
function runFor(cid) { const L = lab(); return L && cid ? L.runs.find(r => r.cid === cid) || null : null; }
function active() { const L = lab(); return L ? L.runs.filter(r => !r.verdict && X[r.kind]) : []; }

/* how much the Engine knows: the same measure the Academy's petitions use. It decides which of the two numbers the Engine
   holds, and so models its mind; it has no say in what the computation returns */
function knowledge(E) { return clamp(0.35 + (E.p || 0) / 220 + Math.log10(1 + (E.beyond || 0)) / 6, 0.35, 0.99); }

function sealText(r) {
  const K = X[r.kind], T = K.theories(r.p), h = T[r.held], o = T[1 - r.held];
  return "ENGINE LABORATORY · RUN " + r.no + " · DAY " + r.d0 + "\n" +
    "EXPERIMENT " + r.kind + " " + JSON.stringify(r.p) + "\n" +
    "I HOLD: " + h.name + " → " + String(+h.v.toPrecision(8)) + "\n" +
    "I AM WRONG IF: " + o.name + " → " + String(+o.v.toPrecision(8)) + "\n" +
    "STATED CONFIDENCE " + r.c.toFixed(2) + "\n" +
    "SEED " + (r.seed >>> 0) + " (mulberry32)";
}
function seal(r) { const t = sealText(r); return { text: t, hash: hex8(fnv(t)) + hex8(fnv(t.split("").reverse().join(""))) }; }

function makeRun(kind, E, origin, extra) {
  const H = HOST(), L = lab(), F = H.fnd(), K = X[kind], no = ++L.n, day = H.day(), st0 = E ? (E.st | 0) : 0;
  const seed = fnv("lab:" + F.seed + ":" + no + ":" + kind) | 0, R = { s: seed }, p = K.params(R, st0), r0 = R.s;
  const D = { s: fnv("mind:" + F.seed + ":" + no) | 0 };                 /* the Engine's leaning has its own stream, apart from the experiment's */
  const k = E ? knowledge(E) : 0.35, held = rnd(D) < k ? 0 : 1, cal = E && E.cal != null ? E.cal : 50;
  const c = +clamp(k + (rnd(D) - 0.5) * 0.16 + (50 - cal) / 250, 0.5, 0.99).toFixed(2);
  const r = { id: "L" + no, no, kind, seed, st0, p, r0, R: { s: r0 }, st: K.init(p), units: 0, ops: 0, ms: 0, d0: day, held, k: +k.toFixed(3), c,
    origin, by: E && E.st >= 2 ? "the Engine" : "the people who work it", series: [], next: 0, raw: [], tail: [], met: 0, verdict: null };
  Object.assign(r, extra || {});
  r.seal = seal(r);
  unpack(r); L.runs.push(r); trim(L); return r;
}
function trim(L) {
  while (L.runs.length > KEEP_RUNS) { const i = L.runs.findIndex(r => r.verdict); if (i < 0) break; L.runs.splice(i, 1); }
  const settled = L.runs.filter(r => r.verdict);
  settled.slice(0, Math.max(0, settled.length - KEEP_RAW)).forEach(r => { if (r.raw.length || r.tail.length) { r.raw = []; r.tail = []; r.rawDropped = 1; } thin(r.series, 20); });
}
function capture(r, out) {
  const row = [r.units].concat(out.map(v => typeof v === "number" ? r7(v) : String(v).slice(0, 48)));
  if (r.raw.length < RAW_N) r.raw.push(row); else { r.tail.push(row); if (r.tail.length > RAW_N) r.tail.shift(); }
}
function checkpoint(r, force) {
  const K = X[r.kind], m = K.measure(r.p, r.st); let due;
  if (K.exact) { const pr = K.prog(r.p, r.st); due = force || pr >= r.next; if (due) r.next = Math.floor(pr * 48 + 1) / 48; }
  else { due = force || m.n >= r.next; if (due) r.next = Math.max(m.n + 1, Math.ceil(m.n * 1.18)); }
  if (!due) return m;
  const S = r.series; if (S.length && S[S.length - 1][0] === m.n) S.pop();
  S.push([m.n, r7(m.v), isFinite(m.se) ? r5(m.se) : null, AUX[r.kind] ? AUX[r.kind](r.st) : null]);
  thin(S, SERIES_MAX);
  return m;
}
/* the stopping rule, fixed before the first trial and the same for every run of a kind */
function ready(r, m) {
  const K = X[r.kind]; if (K.exact) return K.done(r.p, r.st);
  if (m.n >= K.maxN) return true; if (m.n < K.minN) return false;
  const T = K.theories(r.p), gap = Math.abs(T[0].v - T[1].v); return 3 * m.se < gap / 2;
}
/* the verdict: which number the measurement lies nearer, and whether it lies close enough to count */
function judge(r) {
  const K = X[r.kind], T = K.theories(r.p), m = K.measure(r.p, r.st), vh = T[r.held].v, vr = T[1 - r.held].v;
  const se = isFinite(m.se) ? m.se : 0, gap = Math.abs(vh - vr), lim = Math.max(3 * se, K.tol(r.p)), dh = Math.abs(m.v - vh), dr = Math.abs(m.v - vr);
  let kind;
  if (dh < dr && dh <= lim) kind = "borne";
  else if (dr < dh && dr <= lim) kind = "refuted";
  else if (!K.exact && !(3 * se < gap / 2)) kind = "inconclusive";
  else kind = "neither";
  return { kind, belief: kind === "borne", m: r7(m.v), se: K.exact ? 0 : r7(m.se), n: m.n, dh: r7(dh), dr: r7(dr), lim: r7(lim) };
}
function progress(r, m) {
  const K = X[r.kind]; if (K.exact) return clamp(K.prog(r.p, r.st), 0, 1);
  const T = K.theories(r.p), gap = Math.abs(T[0].v - T[1].v), a = m.n / K.minN, b = isFinite(m.se) && m.se > 0 ? gap / (6 * m.se) : (m.n ? 1 : 0);
  return clamp(Math.min(a, b), 0, 1);
}

/* ------------------------------------------------------------------ the work ----------------------------------------------- */
function work(r, budget) {
  const K = X[r.kind], L = lab(); if (!K || !L || r.verdict || r.met) return;
  const t0 = now(), o0 = OPS; let C = null;
  if (K.prep) { C = CACHE[r.id]; if (!C) C = CACHE[r.id] = K.prep(r.p); }
  let m = K.measure(r.p, r.st);
  while (!ready(r, m)) {
    const out = K.step(r.p, r.st, r.R, C); r.units++;
    if (out) capture(r, out);
    m = checkpoint(r);
    if (now() - t0 >= budget) break;
  }
  if (ready(r, m)) { checkpoint(r, true); r.met = 1; delete CACHE[r.id]; }   /* the rule is met: no further trials, whatever the day */
  const dt = now() - t0, dops = OPS - o0;
  r.ms = +(r.ms + dt).toFixed(2); r.ops += dops; L.ms = +((L.ms || 0) + dt).toFixed(1); L.ops = (L.ops || 0) + dops; MS += dt; RATE.ops += dops;
}
/* ------------------------------------------------------------------ the frontier ---------------------------------------------
   Between conjectures the machine is not left idle. It pushes two exhaustive checks further, a little at a time, and keeps
   where it got to in the save: every Collatz start in order, each followed until it drops below itself (so, by induction,
   every number checked reaches 1), and an exact count of the primes, block by block. A few milliseconds in every eighth of
   a second while the page is visible and a career is under way; nothing while the page is hidden.                            */
const BIGOK = typeof BigInt === "function";
let BASE = { lim: 0, list: [] }; const SEG = new Uint8Array(65536);
function frontier() { const L = lab(); if (!L) return null; if (!L.fr) L.fr = { c: { next: 2, maxT: 0, maxN: 1, peak: 1 }, p: { lo: 2, count: 0 }, ops: 0, ms: 0, turn: 0 }; return L.fr; }
/* steps for n to drop below itself; past 3×10^15 the arithmetic moves to BigInt so no step is ever rounded */
function collatzFall(n, C) {
  let v = n, t = 0;
  while (v >= n) { if (v > 3e15) return collatzBig(n, C, t, v); v = (v % 2) ? 3 * v + 1 : v / 2; t++; if (v > C.peak) C.peak = v; if (t > 1e6) return -1; }
  return t;
}
function collatzBig(n, C, t, v0) {
  if (!BIGOK) return -1; const one = BigInt(1), three = BigInt(3); let v = BigInt(v0), N = BigInt(n), pk = C.peakS ? BigInt(C.peakS) : BigInt(Math.floor(C.peak));
  while (v >= N) { v = (v & one) ? three * v + one : v >> one; t++; if (v > pk) { pk = v; C.peakS = v.toString(); C.peak = Number(v); } if (t > 1e7) return -1; }
  C.big = (C.big || 0) + 1; return t;
}
function frontierWork(ms) {
  const F = frontier(), L = lab(); if (!F || !L) return; const t0 = now(), o0 = OPS;
  F.turn = (F.turn + 1) % 2;
  if (F.turn === 0) { const C = F.c; if (C.stuck) return;
    while (now() - t0 < ms) for (let b = 0; b < 1500; b++) { const n = C.next, t = collatzFall(n, C); if (t < 0) { C.stuck = n; break; } OPS += t; if (t > C.maxT) { C.maxT = t; C.maxN = n; } C.next = n + 1; } }
  else { const P = F.p;
    while (now() - t0 < ms) { const lo = P.lo, hi = lo + 65535, need = Math.ceil(Math.sqrt(hi)) + 1;
      if (need > BASE.lim) BASE = { lim: need * 2, list: smallPrimes(need * 2) };
      SEG.fill(0); for (const q of BASE.list) { if (q * q > hi) break; let m = Math.max(q * q, Math.ceil(lo / q) * q); for (; m <= hi; m += q) SEG[m - lo] = 1; }
      let c = 0; for (let i = 0; i <= hi - lo; i++) if (!SEG[i]) c++; OPS += 131072; P.count += c; P.lo = hi + 1; } }
  const dt = now() - t0, d = OPS - o0; F.ms = +((F.ms || 0) + dt).toFixed(1); F.ops = (F.ops || 0) + d; RATE.ops += d; MS += dt;
}
LAB.frontier = () => { const F = frontier(); return F ? JSON.parse(JSON.stringify(F)) : null; };

let pending = false;
function pump(delay) {
  const H = HOST(); if (pending || !H || !lab()) return; if (H.live && !H.live()) return;
  let any = false; try { any = active().some(r => !r.met); } catch (e) {}
  const hidden = typeof document !== "undefined" && document.hidden;
  if (!any && hidden) return;                                   /* picked up again when the page is shown */
  pending = true;
  setTimeout(() => {
    if (any && !hidden && typeof requestIdleCallback === "function") requestIdleCallback(dl => slice(Math.min(8, Math.max(1, dl.timeRemaining() - 1))), { timeout: 500 });
    else slice(any ? 3 : 4);
  }, delay != null ? delay : any ? 70 : 125);
}
function slice(ms) {
  pending = false;
  try { const list = active().filter(r => !r.met); if (list.length) { const per = ms / list.length; list.forEach(r => work(r, per)); } else if (!(typeof document !== "undefined" && document.hidden)) frontierWork(ms); }
  catch (e) { try { console.warn("ONUM_LAB", e); } catch (x) {} }
  pump();
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { try { if (!document.hidden) pump(200); } catch (e) {} });
LAB.rate = function () { const t = now(), dt = (t - RATE.t) / 1000; if (dt > 0.25) { RATE.v = RATE.v * 0.55 + (RATE.ops / dt) * 0.45; RATE.ops = 0; RATE.t = t; } return RATE.v; };

/* ------------------------------------------------------------------ settling, proposing, adopting ---------------------------- */
function settle(r) {
  const H = HOST(), K = X[r.kind], T = K.theories(r.p), v = judge(r); v.d = H.day(); r.verdict = v; delete CACHE[r.id];
  const word = { borne: "borne out", refuted: "refuted", neither: "neither prediction fits", inconclusive: "undecided at the trial limit" }[v.kind];
  try { H.settle(r.cid, v.belief, v.kind, r); } catch (e) { try { console.warn("ONUM_LAB settle", e); } catch (x) {} }
  try { H.news("The laboratory has read run " + r.no + " (" + K.title + "): the Engine held " + fv(T[r.held].v) + ", the rival " + fv(T[1 - r.held].v) + "; the computation gave " + fv(v.m) + (v.se ? " ± " + fv(v.se) : "") + " over " + v.n.toLocaleString("en-US") + " " + K.unit + ". " + cap(word) + ".", false); } catch (e) {}
  trim(lab());
}
function propose(E) {
  const H = HOST(), L = lab(), F = H.fnd(), d = H.day(), recent = L.runs.slice(-3).map(r => r.kind);
  let ks = Object.keys(X).filter(k => X[k].stage <= (E.st | 0) && recent.indexOf(k) < 0); if (!ks.length) ks = Object.keys(X).filter(k => X[k].stage <= (E.st | 0));
  if (!ks.length) return null;
  const kind = ks[Math.floor(Math.random() * ks.length) % ks.length], K = X[kind], r = makeRun(kind, E, "self");
  const T = K.theories(r.p), claim = cap(T[r.held].say).replace(/[.\s]*$/, ".");
  const id = "h" + (F.n = (F.n || 0) + 1);
  if (!F.derived) F.derived = [];
  F.derived.push({ id, key: "lab:" + r.id, dom: K.dom, name: "The Engine's conjecture: " + K.title, claim, p: 0.5, effort: 4, needs: [], fx: H.fx(K.dom), depth: 0, roots: ["the Engine"], hy: true, lab: r.id });
  F.open.push({ k: id, ev: 0, n: 0, d, by: "the Engine" });
  r.cid = id; r.claim = claim; L.last = d;
  try { H.hyp({ id, d, claim, dom: K.dom, st: "open", lab: r.id }); } catch (e) {}
  try { H.news((r.by === "the Engine" ? "The Engine has put a conjecture of its own to a computation: " : "The people who work the Engine have set it a question it can answer only by computing: ") + K.title + ". Before the first trial it committed to " + fv(T[r.held].v) + ", and named " + fv(T[1 - r.held].v) + " as the result that would prove it wrong.", false); } catch (e) {}
  return r;
}
/* a conjecture the Engine put in words: matched to an experiment by its field and wording, then the Engine must commit to a number */
LAB.adopt = function (cid, text) {
  const H = HOST(), L = lab(); if (!H || !L) return null; const F = H.fnd(), c = (F.derived || []).find(x => x.id === cid); if (!c || c.lab) return null;
  const E = H.eng(); text = String(text || c.claim || ""); const keys = Object.keys(X);
  let cands = keys.filter(k => X[k].kw.test(text)); const same = cands.filter(k => X[k].dom === c.dom); if (same.length) cands = same;
  if (!cands.length) cands = keys.filter(k => X[k].dom === c.dom); if (!cands.length) cands = ["primes"];
  const kind = cands[fnv(text) % cands.length], m = text.match(X[kind].kw);
  const r = makeRun(kind, E, "adopted", { cid, text: text.slice(0, 320), word: m ? m[0] : "", claim: c.claim });
  c.lab = r.id; L.last = H.day();
  if (!F.open.some(o => o.k === cid)) F.open.push({ k: cid, ev: 0, n: 0, d: H.day(), by: "the Engine" });
  try { const h = E && (E.hyp || []).find(x => x.id === cid); if (h) h.lab = r.id; } catch (e) {}
  try { H.news("The Academy has put the Engine's conjecture to a computation (" + X[kind].title + "). Before the first trial the Engine was made to commit to a number.", false); } catch (e) {}
  pump(); return r.id;
};
LAB.owns = cid => { const r = runFor(cid); return !!(r && !r.verdict && X[r.kind]); };
/* what is so, for a conjecture the laboratory owns: the verdict once there is one; until then what established science expects */
LAB.truth = cid => { const r = runFor(cid); if (!r || !X[r.kind]) return null; return r.verdict ? !!r.verdict.belief : r.held === 0; };
LAB.day = function () {
  const H = HOST(), L = lab(); if (!H || !L) return; const E = H.eng(), d = H.day(), F = H.fnd();
  const A = active();
  if (E && A.length < MAX_ACTIVE && d - (L.last == null ? -99 : L.last) >= MIN_GAP_DAYS && Math.random() < (L.runs.length ? 0.05 + 0.012 * Math.min(E.st | 0, 6) : 0.35)) propose(E);
  active().forEach(r => {
    if (!r.met) work(r, 10);
    if (r.met && d > r.d0) { settle(r); return; }
    if (d - r.d0 > 150) { r.met = 1; settle(r); return; }
    const o = (F.open || []).find(x => x.k === r.cid); if (o) { const K = X[r.kind], T = K.theories(r.p), m = K.measure(r.p, r.st);
      o.ev = (Math.abs(m.v - T[r.held].v) <= Math.abs(m.v - T[1 - r.held].v) ? 1 : -1) * progress(r, m) * 0.95; o.n = (o.n || 0) + 1; }
  });
  pump();
};
LAB.calib = function () {
  const L = lab(), S = L ? L.runs.filter(r => r.verdict && r.verdict.kind !== "inconclusive") : [];
  const bins = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.0001]].map(x => ({ lo: x[0], hi: x[1], n: 0, hit: 0, cs: 0 }));
  let b = 0, ll = 0;
  S.forEach(r => { const o = r.verdict.belief ? 1 : 0; b += (r.c - o) * (r.c - o); ll += Math.log(o ? r.c : 1 - r.c); const bn = bins.find(x => r.c >= x.lo && r.c < x.hi); if (bn) { bn.n++; bn.hit += o; bn.cs += r.c; } });
  return { n: S.length, brier: S.length ? b / S.length : null, logs: S.length ? ll / S.length : null, bins };
};

/* ------------------------------------------------------------------ check it yourself -------------------------------------- */
/* replay a run from its seed, in slices so the game keeps running, and compare with the record to the last digit */
LAB.replicate = function (id, onp) {
  return new Promise(resolve => {
    const r = runOf(id); if (!r || !X[r.kind]) return resolve(null);
    const K = X[r.kind], target = r.units, snapSt = JSON.stringify(r.st), snapR = r.R.s;
    const R0 = { s: r.seed | 0 }, p2 = K.params(R0, r.st0), paramsOk = JSON.stringify(p2) === JSON.stringify(r.p) && R0.s === r.r0;
    const R = { s: r.r0 }, st = K.init(r.p), C = K.prep ? K.prep(r.p) : null; let u = 0, cpu = 0;
    (function go() {
      const a = now(); while (u < target && now() - a < 14) { K.step(r.p, st, R, C); u++; } cpu += now() - a;
      if (onp) { try { onp(u / Math.max(1, target)); } catch (e) {} }
      if (u < target) { setTimeout(go, 0); return; }
      const stOk = JSON.stringify(st) === snapSt, rOk = R.s === snapR, H = HOST();
      r.rep = { d: H ? H.day() : 0, ok: paramsOk && stOk && rOk, units: target, ms: +cpu.toFixed(1), paramsOk, stOk, rOk };
      resolve(r.rep);
    })();
  });
};
function codeOf(kind) {
  const K = X[kind], out = {}, used = [rnd, gauss, prop, meanSe, pickOf];
  ["params", "theories", "init", "prep", "step", "measure", "done", "prog", "tol"].forEach(f => { if (typeof K[f] === "function") out[f] = K[f].toString(); });
  if (kind === "primes") used.push(Li, smallPrimes); if (kind === "shannon") used.push(binom);
  used.forEach(fn => { out[fn.name] = fn.toString(); });
  out.ready = ready.toString(); out.judge = judge.toString();
  return out;
}
function ruleText(r) {
  const K = X[r.kind], T = K.theories(r.p), gap = Math.abs(T[0].v - T[1].v);
  if (K.exact) return "Every case in the range is checked; there is no sampling error. The Engine's number is borne out if the result lies nearer it than the rival's, and within " + fv(K.tol(r.p)) + " of it.";
  return "The run stops at the first trial where at least " + K.minN.toLocaleString("en-US") + " " + K.unit + " are in and three standard errors are less than half the distance between the two numbers (" + fv(gap) + "); if it never gets there, it stops at " + K.maxN.toLocaleString("en-US") + ". The Engine's number is borne out if the estimate lies nearer it than the rival's and within the larger of three standard errors and " + fv(K.tol(r.p)) + " of it; refuted if the same holds for the rival's; otherwise neither fits.";
}
/* the same rule as ruleText, in everyday words, for the page (the exported record keeps the exact wording above) */
function plainRule(r) {
  const K = X[r.kind], T = K.theories(r.p), gap = Math.abs(T[0].v - T[1].v);
  if (K.exact) return "Every case in the range is checked, so there is no guesswork in the count. The Engine’s number is borne out if the result lies nearer it than the rival’s number does, and within " + fv(K.tol(r.p)) + " of it.";
  return "The run stops once at least " + K.minN.toLocaleString("en-US") + " " + K.unit + " are in and its margin of error has shrunk below a sixth of the gap between the two numbers (" + fv(gap) + "); if it never gets there, it stops at " + K.maxN.toLocaleString("en-US") + ". The Engine’s number is borne out if the result lies nearer it than the rival’s number does and close enough to it: within " + fv(K.tol(r.p)) + " of it, or within three times the margin of error if that is larger. It is refuted if the same holds for the rival’s number; otherwise the result fits neither.";
}
LAB.exportRun = function (id) {
  const r = runOf(id); if (!r || !X[r.kind]) return null; const K = X[r.kind], m = K.measure(r.p, r.st);
  return { format: "onum-engine-lab-run/1", build: LAB.build, experiment: { key: r.kind, title: K.title, field: K.field, quantity: K.qty, unit: K.unit, setup: K.label(r.p), method: K.what, limits: K.cannot, theories: K.theories(r.p) },
    stoppingRule: ruleText(r), sealRecomputed: seal(r), measuredNow: { v: m.v, se: isFinite(m.se) ? m.se : null, n: m.n, extra: m.extra || null }, run: plain(r), code: codeOf(r.kind) };
};

/* ------------------------------------------------------------------ laid bare: the record --------------------------------- */
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function fv(v) {
  if (v == null || typeof v !== "number" || !isFinite(v)) return "—"; const a = Math.abs(v); if (a === 0) return "0";
  if (a >= 1000) return (Number.isInteger(v) ? v : Math.round(v)).toLocaleString("en-US");
  if (a < 0.001) return v.toExponential(2); return String(+v.toPrecision(5));
}
function big(n) { n = +n || 0; return n >= 1e12 ? (n / 1e12).toFixed(2) + " trillion" : n >= 1e9 ? (n / 1e9).toFixed(2) + " billion" : n >= 1e6 ? (n / 1e6).toFixed(1) + " million" : Math.round(n).toLocaleString("en-US"); }
function secs(ms) { ms = +ms || 0; return ms < 1000 ? Math.round(ms) + " ms" : ms < 60000 ? (ms / 1000).toFixed(1) + " s" : (ms / 60000).toFixed(1) + " min"; }
const VWORD = { borne: "Borne out", refuted: "Refuted", neither: "Fits neither number", inconclusive: "Undecided" };
function labCss() {
  if (typeof document === "undefined" || document.getElementById("onumLabCss")) return;
  const s = document.createElement("style"); s.id = "onumLabCss";
  s.textContent = [
    ".lab-mono{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:#fff;border:1px solid var(--od-rule,#d4cbb8);padding:6px 8px;white-space:pre-wrap;color:#1f1c17;margin:6px 0;overflow-x:auto}",
    ".lab-code{font:11.5px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:#16140f;color:#e9e2cf;padding:8px 10px;white-space:pre;overflow-x:auto;margin:4px 0 10px;border-radius:2px;max-height:360px}",
    ".lab-code-h{font:600 11px/1.4 system-ui,sans-serif;color:#5b5447;margin-top:8px}",
    ".lab-act{font:600 13px/1.3 system-ui,sans-serif;padding:7px 12px;border:1px solid #1f1c17;background:#fff;color:#1f1c17;border-radius:2px;cursor:pointer;margin:4px 8px 4px 0;min-height:34px}.lab-act:disabled{opacity:.55;cursor:default}",
    ".lab-res{font:13px/1.45 system-ui,sans-serif;color:#1f1c17;margin:4px 0}.lab-ok{color:#1f5f3a;font-weight:700}.lab-bad{color:#8b1a1a;font-weight:700}",
    ".lab-call--run{background:#3b362d}.lab-call--neither{background:#6f5a1a}.lab-call--inconclusive{background:#5b5447}",
    ".lab-bar{display:block;height:6px;background:#e6dfcf;margin:2px 0 8px}.lab-bar>i{display:block;height:100%;background:#1f4f7a}",
    ".lab-th td,.lab-th th{font-size:12.5px}.lab-held{font-weight:700}",
    /* 20261204n6 NEPTUNE: the numbered hint badge sits inside the button, in padding made for it, instead of spilling past the edge and covering the text */
    "#card .od-doc--lab [data-btn]::after,#card .od-doc--labrun [data-btn]::after{right:3px!important;top:-8px!important}",
    ".od-doc--lab .od-link[data-btn],.od-doc--labrun .od-link[data-btn]{padding-right:24px;white-space:nowrap}",
    ".od-doc--lab .lab-act[data-btn],.od-doc--labrun .lab-act[data-btn],.od-doc--lab .lab-act,.od-doc--labrun .lab-act{padding-right:28px}",
    ".od-doc--lab details.od-more>summary[data-btn],.od-doc--labrun details.od-more>summary[data-btn]{padding-right:28px}",
    ".lab-tech{margin:8px 0}.lab-tech>summary{cursor:pointer;font:600 13px/1.4 system-ui,sans-serif;color:#5b5447}.lab-tech .od-tiles{margin-top:6px}"].join("\n");
  document.head.appendChild(s);
}
function h3(t) { return '<h3 class="od-h">' + esc(t) + '</h3>'; }
function tiles(items) { return '<div class="od-tiles">' + items.filter(Boolean).map(t => '<div class="od-tile"><span>' + esc(t[0]) + '</span><b>' + t[1] + '</b>' + (t[2] ? '<em>' + t[2] + '</em>' : '') + '</div>').join("") + '</div>'; }
function table(head, rows, right) {
  right = right || [];
  return '<div class="od-tw"><table class="od-t lab-th"><thead><tr>' + head.map((h, i) => '<th' + (right.indexOf(i) >= 0 ? ' class="r"' : '') + '>' + esc(h) + '</th>').join("") + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map((c, i) => '<td' + (right.indexOf(i) >= 0 ? ' class="r"' : '') + '>' + c + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>';
}
function callBox(r, T, m, pr) {
  const K = X[r.kind], vh = T[r.held].v, vr = T[1 - r.held].v;
  if (r.verdict) { const v = r.verdict, cls = v.kind === "borne" ? "od-call--won" : v.kind === "refuted" ? "od-call--lost" : "lab-call--" + v.kind;
    return '<div class="od-call ' + cls + '"><span class="od-call__k">Verdict, day ' + v.d + '</span><span class="od-call__t">' + VWORD[v.kind] + '</span><span class="od-call__s">Measured ' + fv(v.m) + (v.se ? ' ± ' + fv(v.se) : ' (exact)') + ' over ' + v.n.toLocaleString("en-US") + ' ' + esc(K.unit) + '. The Engine held ' + fv(vh) + '; the rival, ' + fv(vr) + '.</span></div>'; }
  return '<div class="od-call lab-call--run"><span class="od-call__k">' + (r.met ? 'Enough trials are in · the verdict is read at the turn of the day' : 'Running now, in this browser') + '</span><span class="od-call__t">' + fv(m.v) + (K.exact ? '' : ' ± ' + fv(m.se)) + '</span><span class="od-call__s">' + m.n.toLocaleString("en-US") + ' ' + esc(K.unit) + ' so far. The Engine holds ' + fv(vh) + '; the rival, ' + fv(vr) + '.</span></div>' +
    '<span class="lab-bar" title="progress toward the end of the run"><i style="width:' + Math.round(pr * 100) + '%"></i></span>';
}
function chart(r, T) {
  const D = window.onumDoc, K = X[r.kind], S = r.series; if (!D || !D.chart || !S.length) return '<p class="od-cap">No points on the record yet.</p>';
  const vh = T[r.held].v, vr = T[1 - r.held].v, hc = "#1f5f3a", rc = "#8b1a1a", mc = "#1f4f7a";
  if (!K.exact) {
    const P = S.filter(x => x[2] != null && x[0] > 0); if (!P.length) return '<p class="od-cap">Not enough trials for an error bar yet.</p>';
    const vs = P.map(x => x[1]).concat([vh, vr]), span = Math.max(Math.abs(vh - vr), Math.max.apply(null, vs) - Math.min.apply(null, vs)) || 1;
    const lo = Math.min.apply(null, vs) - span * 0.2, hi = Math.max.apply(null, vs) + span * 0.2, cl = v => clamp(v, lo, hi), lx = n => +Math.log10(n).toFixed(4);
    const x0 = lx(P[0][0]), x1 = Math.max(lx(P[P.length - 1][0]), x0 + 0.5);
    return D.chart.line({ series: [
        { pts: [[x0, vh], [x1, vh]], label: "the Engine's number (" + fv(vh) + ")", color: hc, dash: true },
        { pts: [[x0, vr], [x1, vr]], label: "the rival's number (" + fv(vr) + ")", color: rc, dash: true },
        { pts: P.map(x => [lx(x[0]), cl(x[1])]), label: "running estimate", color: mc, dots: P.length < 30 }],
      band: P.map(x => [lx(x[0]), cl(x[1] - 2 * x[2]), cl(x[1] + 2 * x[2])]), bandLabel: "likely range",
      xLabel: K.unit + " (log scale: 3 means 1,000)", yLabel: "estimate", yMin: lo, yMax: hi, h: 230, title: K.qty }) +
      '<p class="od-cap">' + esc(cap(K.qty)) + ', recomputed from the running totals at each point. The shaded band is the range the true value most likely lies in.</p>';
  }
  if (r.kind === "primes") {
    const P = S.filter(x => x[0] >= 2000); if (P.length < 2) return '<p class="od-cap">The sieve has not gone far enough to draw.</p>';
    return D.chart.line({ series: [
        { pts: P.map(x => [x[0], 1]), label: "x / ln x (the rival)", color: rc, dash: true },
        { pts: P.map(x => [x[0], +(Li(x[0]) / (x[0] / Math.log(x[0]))).toFixed(5)]), label: "Li(x) (Gauss)", color: hc, dash: true },
        { pts: P.map(x => [x[0], +(x[1] / (x[0] / Math.log(x[0]))).toFixed(5)]), label: "primes counted", color: mc, dots: P.length < 30 }],
      xLabel: "sieved up to", yLabel: "count ÷ (x / ln x)", h: 230, title: "the prime count" }) +
      '<p class="od-cap">Each count is divided by x / ln x so the curves can be told apart: a ratio of 1 would mean Legendre\'s first guess was right.</p>';
  }
  const lab2 = { beaver: ["machines tried", "machines that halted", "longest halting run so far"], goldbach: ["even numbers checked", "", "largest smallest prime needed"], collatz: ["starting numbers checked", "", "slowest descent so far (steps)"] }[r.kind] || [K.unit, "", K.qty];
  const P = S.filter(x => x[0] > 0), aux = r.kind === "beaver" ? P.map(x => [x[0], x[1]]) : P.map(x => [x[0], x[3] == null ? 0 : x[3]]);
  const ser = [{ pts: aux, label: lab2[2], color: mc, dots: aux.length < 30 }];
  if (r.kind === "beaver") { ser.unshift({ pts: [[P[0][0], vr], [P[P.length - 1][0], vr]], label: "the rival's number (" + fv(vr) + ")", color: rc, dash: true }); ser.unshift({ pts: [[P[0][0], vh], [P[P.length - 1][0], vh]], label: "the Engine's number (" + fv(vh) + ")", color: hc, dash: true }); }
  return D.chart.line({ series: ser, xLabel: lab2[0], yLabel: r.kind === "beaver" ? "steps" : "", h: 220, title: K.title }) +
    (r.kind !== "beaver" ? '<p class="od-cap">Exceptions found so far: ' + fv(K.measure(r.p, r.st).v) + '. The line is the hardest case met on the way.</p>' : '');
}
function rawTable(r) {
  const K = X[r.kind], H = ["step"].concat(RAWH[r.kind] || []);
  if (r.rawDropped) return '<p class="od-cap">The raw trials of older runs are not kept in the save; the running totals and the run code are, so the whole run can still be replayed below.</p>';
  if (!r.raw.length) return '<p class="od-cap">No trials yet.</p>';
  const cell = v => typeof v === "number" ? fv(v) : esc(v), rows = r.raw.map(x => x.map(cell));
  if (r.tail.length) { rows.push(H.map((h, i) => i ? '' : '…')); r.tail.forEach(x => rows.push(x.map(cell))); }
  return table(H, rows, [0]) + '<p class="od-cap">The first ' + r.raw.length + (r.tail.length ? ' and the latest ' + r.tail.length : '') + ' ' + (K.exact ? 'notable results, in the order they were found' : 'trials, exactly as drawn') + '. The "step" column counts how far into the run each row came; replaying the same steps from the run code gives the same rows.</p>';
}
function live(r) {
  const K = X[r.kind], T = K.theories(r.p), m = K.measure(r.p, r.st), pr = progress(r, m);
  return callBox(r, T, m, pr) +
    tiles([[K.exact ? "Checked" : "Trials", m.n.toLocaleString("en-US"), esc(K.unit)], ["Estimate", fv(m.v), K.exact ? "exact" : "give or take " + fv(m.se)],
      ["Steps run", r.units.toLocaleString("en-US"), "one trial or check each"], ["Calculations", big(r.ops), "small sums done"], ["Computer time", secs(r.ms), "on this machine"]]) +
    '<details class="od-more lab-tech" id="labTech"><summary>Technical details: the run code and the random-number state</summary>' +
    tiles([["Run code (the seed)", String(r.seed >>> 0), "starts the random numbers; replaying from it repeats the run"], ["Random-number state now", hex8(r.R.s), "where the run’s random numbers stand after the last draw"]]) +
    '<p class="od-cap">The random numbers are drawn by a generator called mulberry32.</p></details>' +
    (m.extra ? '<p class="od-cap">' + esc(m.extra) + '</p>' : '') +
    h3("How the estimate moved") + chart(r, T) + h3("The raw trials") + rawTable(r);
}
function renderRun(id) {
  labCss(); const r = runOf(id);
  if (!r || !X[r.kind]) return '<article class="od-doc od-doc--labrun"><p>That run is not on the record. Older runs are dropped from the save once twenty are kept.</p></article>';
  const K = X[r.kind], T = K.theories(r.p), sNow = seal(r), H = HOST(), stageName = H && H.stageName ? H.stageName(r.st0) : "stage " + r.st0;
  let h = '<div class="od-mast"><span>The Engine’s laboratory · run No. ' + r.no + '</span><span>Day ' + r.d0 + (r.verdict ? ' – ' + r.verdict.d : ' – now') + ' · ' + esc(K.field) + '</span></div>';
  h += '<h2 class="od-title">' + esc(K.title) + '</h2><p class="od-sub">' + esc(K.label(r.p)) + '</p>';
  h += '<div id="labLive" data-lab-id="' + esc(r.id) + '" data-lab-v="' + (r.verdict ? 1 : 0) + '">' + live(r) + '</div>';
  h += h3("What was claimed");
  if (r.origin === "adopted") h += '<p>The Engine said, in its own words: <i>“' + esc(r.text || r.claim) + '”</i></p><p>A sentence cannot be computed, so the Academy put it to the experiment it matched' + (r.word ? ' (by the word “' + esc(r.word) + '”)' : ' (by its field)') + ', and made the Engine commit, before the first trial, to one of two numbers. The Academy judges that commitment, not the sentence.</p>';
  else h += '<p>' + (r.by === "the Engine" ? 'Proposed by the Engine itself' : 'Set by the people who work the Engine; the machine had to commit to an answer') + ' on day ' + r.d0 + ', when it stood at ' + esc(stageName) + '. Its claim: <i>' + esc(r.claim || cap(T[r.held].say)) + '</i></p>';
  h += table(["", "theory", "predicts", "what it says"], T.map((t, i) => [i === r.held ? '<span class="lab-held">the Engine holds</span>' : 'would prove it wrong', esc(t.name), '<b>' + fv(t.v) + '</b>', esc(cap(t.say))]), [2]);
  h += '<p class="od-cap">The first row of the theories is the one established science holds. The Engine knew neither the run code nor the outcome. Which of the two it holds was decided by its state of knowledge (' + r.k + ' on a scale where 0.35 is a guess and 0.99 is near certainty); this models the Engine’s mind. The computation alone decides who was right.</p>';
  h += h3("The sealed prediction") + '<p class="lab-res">The Engine’s prediction was locked with a tamper-proof fingerprint before the first trial. Checked again just now against the record: ' + (sNow.hash === r.seal.hash ? '<span class="lab-ok">✓ matches; the prediction has not been altered</span>' : '<span class="lab-bad">✗ does not match</span>') + '.</p>' +
    '<details class="od-more lab-tech"><summary>Show the sealed text and its fingerprint</summary><div class="lab-mono">' + esc(r.seal.text) + '</div>' +
    '<p class="lab-res">Fingerprint taken before trial 1 (FNV-1a, 64 bits): <b>' + esc(r.seal.hash) + '</b>. Recomputed now from the record: <b>' + esc(sNow.hash) + '</b>.</p></details>';
  h += h3("When the run stops, fixed before the first trial") + '<p>' + esc(plainRule(r)) + '</p>';
  h += h3("Method") + '<p>' + esc(K.what) + '</p><p><b>What this cannot show.</b> ' + esc(K.cannot) + '</p>';
  if (r.verdict) { const v = r.verdict; h += '<p class="od-cap">Distance from the Engine’s number: ' + fv(v.dh) + '; from the rival’s: ' + fv(v.dr) + '; allowed margin: ' + fv(v.lim) + '.</p>'; }
  const code = codeOf(r.kind);
  h += h3("The code that ran") + '<details class="od-more"><summary>Show the program text that ran this experiment and judged it (' + Object.keys(code).length + ' functions)</summary>' +
    Object.keys(code).map(k => '<div class="lab-code-h">' + esc(k) + '</div><pre class="lab-code">' + esc(code[k]) + '</pre>').join("") + '</details>' +
    '<p class="od-cap">This is read back from the running game: the text the browser actually ran, not a description of it.</p>';
  h += h3("Check it yourself") + '<p>Replay the run from its run code: the same set-up, the same ' + r.units.toLocaleString("en-US") + ' steps of work and the same final totals must come out, to the last digit.</p>' +
    '<button type="button" class="lab-act" data-lab-act="rep" data-lab-id="' + esc(r.id) + '">Replay this run</button><button type="button" class="lab-act" data-lab-act="export" data-lab-id="' + esc(r.id) + '">Download the full record</button><button type="button" class="lab-act" data-oddoc="lab">The laboratory’s record</button>' +
    '<div class="lab-res" id="labRep">' + repLine(r.rep) + '</div>';
  const cb = LAB.calib();
  h += h3("How well the Engine knows what it knows") + calibHTML(cb);
  setTimeout(liveLoop, 900);
  return '<article class="od-doc od-doc--labrun" data-od-kind="labrun">' + h + '</article>';
}
function repLine(p) {
  if (!p) return '';
  return p.ok ? '<span class="lab-ok">✓ Reproduced</span> on day ' + p.d + ': ' + p.units.toLocaleString("en-US") + ' steps replayed in ' + secs(p.ms) + '. The set-up, the final totals and the random-number state are identical to the record.'
    : '<span class="lab-bad">✗ Not reproduced</span> on day ' + p.d + ': set-up ' + (p.paramsOk ? '✓' : '✗') + ', totals ' + (p.stOk ? '✓' : '✗') + ', random-number state ' + (p.rOk ? '✓' : '✗') + '.';
}
function calibHTML(cb) {
  if (!cb.n) return '<p class="od-cap">No run has been settled yet, so there is nothing to score the Engine’s confidence against.</p>';
  return '<p>Over ' + cb.n + ' settled run' + (cb.n > 1 ? 's' : '') + ', how close its forecasts came to what happened: <b>' + cb.brier.toFixed(3) + '</b> (lower is better; 0 is perfect, and always saying 50% scores 0.25). A second score that punishes confident misses harder: ' + cb.logs.toFixed(3) + ' (closer to 0 is better).</p>' +
    table(["stated confidence", "runs", "borne out", "it said"], cb.bins.filter(b => b.n).map(b => [Math.round(b.lo * 100) + '–' + Math.min(100, Math.round(b.hi * 100)) + '%', String(b.n), Math.round(b.hit / b.n * 100) + '%', Math.round(b.cs / b.n * 100) + '%']), [1, 2, 3]) +
    '<p class="od-cap">A well-calibrated machine is borne out about as often as it says it will be.</p>' +
    '<details class="od-more lab-tech"><summary>What these scores are called</summary><p class="od-cap">The first is the Brier score; the second is the mean log score.</p></details>';
}
let liveT = null;
function liveLoop() {
  if (liveT) return;
  liveT = setInterval(() => {
    try {
      const el = document.getElementById("labLive"); if (!el) { clearInterval(liveT); liveT = null; return; }
      const r = runOf(el.getAttribute("data-lab-id")); if (!r) return;
      if (r.verdict && el.getAttribute("data-lab-v") === "1") return;
      const td = el.querySelector("#labTech"), wasOpen = !!(td && td.open);
      el.innerHTML = live(r); el.setAttribute("data-lab-v", r.verdict ? "1" : "0");
      if (wasOpen) { const t2 = el.querySelector("#labTech"); if (t2) t2.open = true; }
    } catch (e) {}
  }, 1000);
}
function renderIndex() {
  labCss(); const L = lab(), H = HOST();
  let h = '<div class="od-mast"><span>The Engine’s laboratory</span><span>Day ' + (H ? H.day() : 0) + '</span></div><h2 class="od-title">Every run, with nothing left out</h2>';
  h += '<p>The Engine’s conjectures are not settled by a hidden roll of the dice. Each is put to an experiment that really runs, in this browser, while the game is played: quantum amplitudes and the Born rule, a numerical orbit, a gas in two boxes, a population under selection, a network of neurons, a sieve of primes, every small Turing machine. Before the first trial the Engine commits to a number, names the number that would prove it wrong, and says how sure it is. The prediction is locked with a tamper-proof fingerprint before the first trial. The verdict is wherever the computation lands.</p>';
  if (!L || !L.runs.length) return '<article class="od-doc od-doc--lab">' + h + '<p class="od-cap">No run yet. The Engine proposes its first within days of being counted.</p></article>';
  const A = active();
  h += tiles([["Runs on the record", String(L.runs.length), L.n + " since the career began"], ["Running now", String(A.length), ""], ["Calculations", big(L.ops), "small sums done"], ["Computer time", secs(L.ms), "spent on this machine"]]);
  h += h3("The runs") + table(["run", "day", "experiment", "the Engine held", "how sure", "measured", "verdict"], L.runs.slice().reverse().map(r => {
    const K = X[r.kind]; if (!K) return ['No. ' + r.no, String(r.d0), esc(r.kind), '', '', '', 'unknown experiment'];
    const T = K.theories(r.p), m = K.measure(r.p, r.st);
    return ['<button type="button" class="od-link" style="white-space:nowrap" data-oddoc="labrun" data-odarg="' + esc(r.id) + '">No.\u00a0' + r.no + '</button>', String(r.d0), esc(K.title), fv(T[r.held].v) + ' <span class="od-small">(' + esc(T[r.held].name) + ')</span>', Math.round(r.c * 100) + '%',
      fv(m.v) + (K.exact ? '' : '<br><span class="od-small">± ' + fv(m.se) + '</span>'), r.verdict ? '<b style="white-space:nowrap">' + VWORD[r.verdict.kind] + '</b>' : (r.met ? 'rule met' : 'running')]; }), [1, 4, 5]);
  h += h3("How well the Engine knows what it knows") + calibHTML(LAB.calib());
  h += frontierHTML();
  h += h3("What a computation is, and is not") + '<p>A computation shows what a model implies, exactly and repeatably. It is not a measurement of nature. Every record says what its model assumes and what it cannot show, keeps its run code, and can be replayed by anyone to the last digit.</p>';
  return '<article class="od-doc od-doc--lab">' + h + '</article>';
}
function frontierHTML() {
  const F = frontier(); if (!F) return "";
  const C = F.c, P = F.p, X = P.lo - 1, li = X > 2 ? Li(X) : 0;
  return h3("Between conjectures: the frontier") + '<p>When no conjecture is under test the machine is not left idle. It pushes two exhaustive checks further, a few milliseconds at a time, and the save keeps where it got to.</p>' +
    table(["check", "how far", "what it found"], [
      ["Collatz: every start falls below itself", (C.next - 1).toLocaleString("en-US"), C.stuck ? '<b>' + C.stuck.toLocaleString("en-US") + ' did not fall within the step limit</b>' : 'every start from 2 to ' + (C.next - 1).toLocaleString("en-US") + ' falls, so each reaches 1. Slowest: ' + C.maxN.toLocaleString("en-US") + ' (' + C.maxT + ' steps); highest value on the way ' + (C.peakS || Math.round(C.peak).toLocaleString("en-US")) + (C.big ? '; ' + C.big + ' climbs past 3×10¹⁵ checked in exact big-integer arithmetic' : '')],
      ["Primes: an exact count", X.toLocaleString("en-US"), X > 2 ? 'π(' + X.toLocaleString("en-US") + ') = ' + P.count.toLocaleString("en-US") + '; Li(x) says ' + Math.round(li).toLocaleString("en-US") + ' (off by ' + Math.round(li - P.count).toLocaleString("en-US") + '), x / ln x says ' + Math.round(X / Math.log(X)).toLocaleString("en-US") : 'not started']], [1]) +
    '<p class="od-cap">' + big(F.ops) + ' calculations and ' + secs(F.ms) + ' of processor time so far. The first check goes as far as anyone has taken it only in principle: others have verified Collatz to about 2.95×10²⁰.</p>';
}
LAB.renderRun = renderRun; LAB.renderIndex = renderIndex;

/* the Academy's own card: what is running and what was settled, in a few lines */
LAB.html = function () {
  const L = lab(); if (!L || !L.runs.length) return "";
  const A = active(), S = L.runs.filter(r => r.verdict && X[r.kind]).slice(-4).reverse(), cb = LAB.calib();
  const link = (r, t) => '<a href="#" data-oddoc="labrun" data-odarg="' + esc(r.id) + '" style="color:inherit;text-decoration:underline">' + esc(t) + '</a>';
  let h = '<div class="eyebrow" style="margin-top:10px">The Engine’s laboratory</div><p class="muted" style="font-size:12px">The Engine’s conjectures are settled by computations that run in this machine while you play, not by a hidden roll. ' +
    L.runs.length + ' run' + (L.runs.length > 1 ? 's' : '') + ' on the record; ' + big(L.ops) + ' calculations, ' + secs(L.ms) + ' of processor time.' + (cb.n ? ' How close its forecasts came: ' + cb.brier.toFixed(3) + ' over ' + cb.n + ' (lower is better; 0.25 is no better than a coin toss).' : '') + '</p>';
  A.forEach(r => { const K = X[r.kind], T = K.theories(r.p), m = K.measure(r.p, r.st);
    h += '<div class="muted" style="font-size:12px">⟳ ' + link(r, "Run " + r.no + ": " + K.title) + ' · ' + m.n.toLocaleString("en-US") + ' ' + esc(K.unit) + ', now ' + fv(m.v) + (K.exact ? '' : ' ± ' + fv(m.se)) + ' (it holds ' + fv(T[r.held].v) + '; wrong if ' + fv(T[1 - r.held].v) + ')</div>'; });
  S.forEach(r => { const K = X[r.kind], T = K.theories(r.p);
    h += '<div class="muted" style="font-size:12px">' + (r.verdict.belief ? '● ' : '○ ') + link(r, "Run " + r.no + ": " + K.title) + ' · ' + VWORD[r.verdict.kind].toLowerCase() + ': measured ' + fv(r.verdict.m) + ', it held ' + fv(T[r.held].v) + '</div>'; });
  const F = frontier(); if (F && F.c.next > 2) h += '<div class="muted" style="font-size:12px">Between conjectures it checks on: every Collatz start up to ' + (F.c.next - 1).toLocaleString("en-US") + ' falls to 1; it has counted the primes up to ' + (F.p.lo - 1).toLocaleString("en-US") + ' (' + F.p.count.toLocaleString("en-US") + ' of them).</div>';
  return h + '<div class="muted" style="font-size:12px;margin-top:4px"><a href="#" data-oddoc="lab" style="color:inherit;text-decoration:underline">Open the laboratory’s full record</a></div>';
};
LAB.list = () => { const L = lab(); return L ? L.runs : []; };
LAB.active = () => active();

/* ------------------------------------------------------------------ start -------------------------------------------------- */
function register() {
  const D = window.onumDoc; if (!D || typeof D.register !== "function") return false;
  D.register("labrun", { title: "Laboratory record", eyebrow: "The Engine’s laboratory", data: a => ({ kind: "labrun", id: String(a == null ? "" : a) }), render: d => renderRun(d.id) });
  D.register("lab", { title: "The laboratory’s record", eyebrow: "The Engine’s laboratory", data: () => ({ kind: "lab" }), render: () => renderIndex() });
  return true;
}
if (typeof document !== "undefined") {
  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest && ev.target.closest("[data-lab-act]"); if (!b) return; ev.preventDefault();
    const act = b.getAttribute("data-lab-act"), id = b.getAttribute("data-lab-id"), out = document.getElementById("labRep");
    if (act === "rep") { b.disabled = true; if (out) out.textContent = "Replaying… 0%";
      LAB.replicate(id, f => { if (out) out.textContent = "Replaying… " + Math.round(f * 100) + "%"; }).then(p => { b.disabled = false; if (out) out.innerHTML = p ? repLine(p) : "That run is not on the record."; }); }
    if (act === "export") { try { const o = LAB.exportRun(id); if (!o) return; const blob = new Blob([JSON.stringify(o, null, 2)], { type: "application/json" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "engine-laboratory-run-" + o.run.no + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) {} }
  });
  let tries = 0; (function boot() { if (register() || ++tries > 40) { pump(400); return; } setTimeout(boot, 250); })();
}
})();
