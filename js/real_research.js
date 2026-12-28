// Real research (JAP-91): the Republic's scientists, Academy fellows, academy graduates and hospital doctors
// run genuine, deterministic numerical experiments in the browser and write down only what the numbers show.
//   - Epidemiology & clinical medicine: RK4 SEIR with hospital/ICU capacity, dose-response and intervention-timing sweeps
//   - Macroeconomics & public policy: structural multiplier, Laffer/tax incidence, debt-sustainability dynamics, Monte Carlo + OLS
//   - Energy, materials & defence logistics: max-flow / min-cut supply network, storage dispatch, N-1 failure cascades
//   - Empirical telemetry: Pearson r, OLS, t / p, Welch's t-test on the live in-world economy and hospital records
// No finding is written by hand: every number is computed, re-derivable from the saved spec (engine, seed, params),
// and re-run by independent peer reviewers with perturbed parameters. Citations are only ever real records fetched
// from OpenAlex / CrossRef or fed in by hand; offline, a study is labelled a pure computational simulation.
import { rng, bus } from '../util.js';
import { hospitalList } from './hospitals.js';

export const VERSION = 1;
export const COPYRIGHT = '\u00a9 Dominic Zachary Taylor / One Nation, Under, ME.';
const MAX_STUDIES = 48, MAX_LIT = 60, MAX_INGEST = 24;
const finite = (v, d = 0) => (Number.isFinite(v) ? v : d);
const r6 = (v) => (Number.isFinite(v) ? +v.toPrecision(8) : null);
const hash32 = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ====================================================================== statistics
export const stats = {
  mean: (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length),
  variance(a) { const m = stats.mean(a); return a.length > 1 ? a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1) : 0; },
  sd: (a) => Math.sqrt(stats.variance(a)),
  quantile(a, q) { const s = [...a].sort((x, y) => x - y); if (!s.length) return NaN; const p = (s.length - 1) * q, i = Math.floor(p), f = p - i; return s[i] + (s[i + 1] !== undefined ? f * (s[i + 1] - s[i]) : 0); },
  pearson(x, y) {
    const n = Math.min(x.length, y.length); if (n < 3) return NaN;
    const mx = stats.mean(x.slice(0, n)), my = stats.mean(y.slice(0, n)); let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
  },
  // ordinary least squares y = a + b x, with slope standard error, t and two-sided p
  ols(x, y) {
    const n = Math.min(x.length, y.length); if (n < 3) return { n, slope: NaN, intercept: NaN, r2: NaN, se: NaN, t: NaN, p: NaN, df: 0 };
    const mx = stats.mean(x.slice(0, n)), my = stats.mean(y.slice(0, n)); let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    const slope = sxx > 0 ? sxy / sxx : NaN, intercept = my - slope * mx; let sse = 0;
    for (let i = 0; i < n; i++) sse += (y[i] - intercept - slope * x[i]) ** 2;
    const df = n - 2, se = sxx > 0 ? Math.sqrt(sse / df / sxx) : NaN, t = se > 0 ? slope / se : (slope === 0 ? 0 : Infinity * Math.sign(slope));
    const r2 = syy > 0 ? 1 - sse / syy : NaN;
    return { n, slope, intercept, r2, se, t, p: stats.tP(t, df), df, sse };
  },
  welch(a, b) {
    const na = a.length, nb = b.length, va = stats.variance(a), vb = stats.variance(b), ma = stats.mean(a), mb = stats.mean(b);
    const se = Math.sqrt(va / na + vb / nb), t = se > 0 ? (ma - mb) / se : 0;
    const df = se > 0 ? (va / na + vb / nb) ** 2 / ((va / na) ** 2 / (na - 1) + (vb / nb) ** 2 / (nb - 1)) : na + nb - 2;
    return { meanA: ma, meanB: mb, diff: ma - mb, t, df, p: stats.tP(t, df), nA: na, nB: nb };
  },
  // log-gamma (Lanczos) and regularised incomplete beta -> Student-t two-sided tail
  lgamma(z) {
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - stats.lgamma(1 - z);
    z -= 1; let x = c[0]; for (let i = 1; i < 9; i++) x += c[i] / (z + i);
    const t = z + 7.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  },
  betacf(a, b, x) {
    const MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300; const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < FPMIN) d = FPMIN; d = 1 / d; let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  },
  ibeta(a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(stats.lgamma(a + b) - stats.lgamma(a) - stats.lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * stats.betacf(a, b, x) / a : 1 - bt * stats.betacf(b, a, 1 - x) / b;
  },
  tP(t, df) { if (!Number.isFinite(t)) return Number.isNaN(t) ? NaN : 0; if (!(df > 0)) return NaN; return stats.ibeta(df / 2, 0.5, df / (df + t * t)); },
  // two-sided critical t for 95% (bisection on the tail)
  tCrit(df, alpha = 0.05) { let lo = 0, hi = 100; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (stats.tP(m, df) > alpha) lo = m; else hi = m; } return (lo + hi) / 2; },
};

// ====================================================================== engine 1: epidemiology & clinical medicine
// SEIR: dS=-bSI/N, dE=bSI/N-sE, dI=sE-gI, dR=gI. Integrated with classical Runge-Kutta, dt = 0.25 day.
function seirDeriv(y, p, beta) { const [S, E, I] = y, N = p.N, inf = beta * S * I / N; return [-inf, inf - p.sigma * E, p.sigma * E - p.gamma * I, p.gamma * I]; }
export function seirRun(p, opt = {}) {
  const dt = 0.25, days = opt.days ?? 240, beta0 = p.R0 * p.gamma;
  let y = [p.N - p.I0, 0, p.I0, 0], t = 0; const series = []; let peakI = p.I0, peakDay = 0, peakICU = 0, deaths = 0, overflowDays = 0, cumInc = 0;
  const betaAt = (tt) => { const iv = opt.intervention; if (!iv || tt < iv.start) return beta0; return beta0 * (1 - iv.reduction); };
  for (let k = 0; k <= days / dt; k++) {
    const icu = y[2] * p.icuFrac, over = Math.max(0, icu - p.icuBeds);
    if (k % 4 === 0) series.push({ day: t, S: y[0], E: y[1], I: y[2], R: y[3], icu, deaths });
    if (y[2] > peakI) { peakI = y[2]; peakDay = t; }
    peakICU = Math.max(peakICU, icu); if (over > 0) overflowDays += dt;
    // deaths: baseline IFR on incidence, plus the excess fatality of ICU demand beyond capacity (crisis standard of care)
    const inc = p.sigma * y[1] * dt; cumInc += inc; deaths += inc * p.ifr + over * p.overflowExcess * dt / p.icuStay;
    const b1 = betaAt(t), b2 = betaAt(t + dt / 2), b3 = betaAt(t + dt);
    const k1 = seirDeriv(y, p, b1), k2 = seirDeriv(y.map((v, i) => v + dt / 2 * k1[i]), p, b2), k3 = seirDeriv(y.map((v, i) => v + dt / 2 * k2[i]), p, b2), k4 = seirDeriv(y.map((v, i) => v + dt * k3[i]), p, b3);
    y = y.map((v, i) => Math.max(0, v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]))); t += dt;
  }
  return { series, peakI, peakDay, peakICU, deaths, overflowDays, attackRate: cumInc / p.N, finalSize: (y[3] + y[2] + y[1]) / p.N };
}
function epiParams(G, seed, obs) {
  const r = rng('rr:epi:' + seed);
  const pop = Math.round(finite(G?.seed?.npcs?.length, 0) > 0 ? Math.max(20000, G.seed.npcs.length * 40) : 100000);
  const N = pop;
  const illness = finite(obs?.illness, 0.14);
  // transmission reflects the observed illness pressure of the republic (flood, bread price, unemployment, winter)
  const R0 = +(1.4 + 6 * illness + r() * 0.6).toFixed(3);
  const beds = finite(obs?.beds, 0) || 120;
  return { N, I0: Math.max(5, Math.round(N * 1e-4)), R0, sigma: +(1 / (3 + r() * 3)).toFixed(4), gamma: +(1 / (6 + r() * 5)).toFixed(4),
    icuFrac: +(0.03 + r() * 0.03).toFixed(4), icuBeds: Math.max(4, Math.round(beds * 0.08)), ifr: +(0.004 + r() * 0.008).toFixed(5), overflowExcess: 0.5, icuStay: 10,
    reductionMax: 0.6 };
}
function runEpi(G, seed, params, obs) {
  const p = { ...epiParams(G, seed, obs), ...(params || {}) };
  const base = seirRun(p);
  const R0 = p.R0, hit = 1 - 1 / R0;
  // dose-response: transmission reduction 0..60% from day 20
  const dose = []; for (let red = 0; red <= p.reductionMax + 1e-9; red += 0.05) { const o = seirRun(p, { intervention: { start: 20, reduction: red } }); dose.push({ reduction: +red.toFixed(2), peakICU: o.peakICU, deaths: o.deaths, peakDay: o.peakDay, attackRate: o.attackRate }); }
  // timing: a fixed 40% reduction started on day 0..80
  const timing = []; for (let st = 0; st <= 80; st += 5) { const o = seirRun(p, { intervention: { start: st, reduction: 0.4 } }); timing.push({ start: st, peakICU: o.peakICU, deaths: o.deaths, peakDay: o.peakDay, mortalityReduction: 1 - o.deaths / base.deaths }); }
  const best = timing.reduce((a, b) => (b.deaths < a.deaths ? b : a), timing[0]), worst = timing[timing.length - 1];
  const doseFit = stats.ols(dose.map((d) => d.reduction), dose.map((d) => Math.log(Math.max(1e-9, d.deaths))));
  // ICU capacity needed to keep peak demand within beds at baseline
  const needBeds = Math.ceil(base.peakICU);
  const key = { R0, herdImmunity: hit, peakInfectious: base.peakI, peakDay: base.peakDay, peakICU: base.peakICU, icuBeds: p.icuBeds, icuShortfall: Math.max(0, base.peakICU - p.icuBeds),
    baselineDeaths: base.deaths, attackRate: base.attackRate, overflowDays: base.overflowDays, bestTimingDay: best.start, bestTimingDeaths: best.deaths,
    mortalityCutBestTiming: best.mortalityReduction, mortalityCutLateTiming: worst.mortalityReduction, timingPenalty: best.deaths > 0 ? worst.deaths / best.deaths - 1 : 0,
    doseResponseSlopeLogDeaths: doseFit.slope, doseResponseR2: doseFit.r2, icuBedsForPeak: needBeds };
  return { params: p, key, series: base.series, sweeps: { dose, timing } };
}

// ====================================================================== engine 2: macroeconomics & public policy
// Structural Keynesian multiplier with tax leakage and imports; Laffer curve with constant-elasticity base;
// debt dynamics d_t = d_{t-1}(1+r)/(1+g) - pb_t ; Monte Carlo over parameter uncertainty; OLS on simulated paths and live telemetry.
function macroParams(G, seed, obs) {
  const r = rng('rr:macro:' + seed);
  const taxRate = finite(obs?.taxRate, 0.22), debtRatio = finite(obs?.debtRatio, 0.6);
  return { mpc: +(0.6 + r() * 0.25).toFixed(4), taxRate: +taxRate.toFixed(4), importShare: +(0.1 + r() * 0.15).toFixed(4),
    elasticity: +(0.2 + r() * 0.5).toFixed(4), r: +(0.02 + r() * 0.03).toFixed(4), g: +(0.01 + finite(obs?.growth, 0.01) + r() * 0.01).toFixed(4),
    debtRatio: +debtRatio.toFixed(4), primaryBalance: +finite(obs?.primaryBalance, -0.01).toFixed(4), horizon: 30, draws: 2000 };
}
function debtPath(d0, r, g, pb, T, fiscalResponse = 0) { const out = [d0]; let d = d0; for (let t = 1; t <= T; t++) { const pbt = pb + fiscalResponse * (d - d0); d = d * (1 + r) / (1 + g) - pbt; out.push(d); } return out; }
function runMacro(G, seed, params, obs) {
  const p = { ...macroParams(G, seed, obs), ...(params || {}) }, rr = rng('rr:macroMC:' + seed);
  const mult = 1 / (1 - p.mpc * (1 - p.taxRate) + p.importShare), taxMult = -p.mpc / (1 - p.mpc * (1 - p.taxRate) + p.importShare), balanced = 1;
  // Laffer: base B(t) = B0 (1 - t)^e  (constant elasticity e of the base); revenue R = t B; peak at t* = 1/(1+e)
  const laffer = []; for (let t = 0; t <= 1.0001; t += 0.02) laffer.push({ tax: +t.toFixed(2), revenue: t * Math.pow(Math.max(0, 1 - t), p.elasticity), base: Math.pow(Math.max(0, 1 - t), p.elasticity) });
  const peakTax = 1 / (1 + p.elasticity), revNow = p.taxRate * Math.pow(1 - p.taxRate, p.elasticity);
  // incidence: statutory rate split by supply/demand elasticity (consumers bear es/(es+ed)); es fixed 0.4, ed = 0.4 + e
  const es = 0.4, ed = 0.4 + p.elasticity, consumerShare = es / (es + ed);
  const path = debtPath(p.debtRatio, p.r, p.g, p.primaryBalance, p.horizon);
  // stabilising primary balance: pb* = d (r - g)/(1+g)
  const stabilisingPB = p.debtRatio * (p.r - p.g) / (1 + p.g);
  // Monte Carlo: draws of r, g, mpc, elasticity
  const mults = [], peaks = [], dT = [], breach = [];
  for (let i = 0; i < p.draws; i++) {
    const mpc = Math.min(0.97, Math.max(0.2, p.mpc + 0.06 * gauss(rr))), tx = p.taxRate, im = Math.max(0, p.importShare + 0.03 * gauss(rr));
    mults.push(1 / (1 - mpc * (1 - tx) + im));
    const e = Math.max(0.05, p.elasticity + 0.1 * gauss(rr)); peaks.push(1 / (1 + e));
    const r_ = p.r + 0.01 * gauss(rr), g_ = p.g + 0.012 * gauss(rr); const dp = debtPath(p.debtRatio, r_, g_, p.primaryBalance, p.horizon); dT.push(dp[p.horizon]);
    const b = dp.findIndex((v) => v > 1.0); breach.push(b < 0 ? p.horizon + 1 : b);
  }
  const ci = (a) => [stats.quantile(a, 0.025), stats.quantile(a, 0.975)];
  // OLS of simulated debt ratio on time, with noise, to estimate the drift and its significance
  const tn = [], dn = []; for (let t = 0; t < path.length; t++) { tn.push(t); dn.push(path[t] * (1 + 0.01 * gauss(rr))); }
  const fit = stats.ols(tn, dn), driftCI = [fit.slope - stats.tCrit(fit.df) * fit.se, fit.slope + stats.tCrit(fit.df) * fit.se];
  const breachMed = stats.quantile(breach, 0.5), breachProb = breach.filter((b) => b <= p.horizon).length / breach.length;
  const key = { spendingMultiplier: mult, taxMultiplier: taxMult, balancedBudgetMultiplier: balanced, multiplierCI: ci(mults),
    lafferPeakTax: peakTax, lafferPeakCI: ci(peaks), currentTaxRate: p.taxRate, onLafferWrongSide: p.taxRate > peakTax, revenueAtCurrent: revNow,
    consumerIncidenceShare: consumerShare, producerIncidenceShare: 1 - consumerShare,
    rMinusG: p.r - p.g, stabilisingPrimaryBalance: stabilisingPB, primaryBalanceGap: stabilisingPB - p.primaryBalance, debtRatio0: p.debtRatio, debtRatioHorizon: path[p.horizon],
    debtHorizonCI: ci(dT), debtDriftPerYear: fit.slope, debtDriftCI: driftCI, debtDriftT: fit.t, debtDriftP: fit.p, debtDriftR2: fit.r2,
    medianYearsToDebt100pct: breachMed > p.horizon ? null : breachMed, probDebtOver100pctInHorizon: breachProb };
  return { params: p, key, series: path.map((d, t) => ({ year: t, debtRatio: d })), sweeps: { laffer } };
}

// ====================================================================== engine 3: energy, materials & defence logistics
// A capacitated supply network (sources -> depots/hubs -> demand sinks). Max flow by Edmonds-Karp; min-cut = bottlenecks;
// storage dispatch by greedy peak shaving; N-1 / random failure cascades to find the failure threshold.
class Flow {
  constructor(n) { this.n = n; this.g = Array.from({ length: n }, () => []); }
  add(u, v, c) { this.g[u].push({ to: v, cap: c, f: 0, rev: this.g[v].length }); this.g[v].push({ to: u, cap: 0, f: 0, rev: this.g[u].length - 1 }); return this.g[u].length - 1; }
  maxflow(s, t) {
    let flow = 0;
    for (;;) {
      const prev = new Array(this.n).fill(null), q = [s]; prev[s] = [-1, -1];
      while (q.length) { const u = q.shift(); if (u === t) break; this.g[u].forEach((e, i) => { if (prev[e.to] === null && e.cap - e.f > 1e-9) { prev[e.to] = [u, i]; q.push(e.to); } }); }
      if (prev[t] === null) break;
      let add = Infinity; for (let v = t; v !== s;) { const [u, i] = prev[v]; add = Math.min(add, this.g[u][i].cap - this.g[u][i].f); v = u; }
      for (let v = t; v !== s;) { const [u, i] = prev[v]; const e = this.g[u][i]; e.f += add; this.g[v][e.rev].f -= add; v = u; }
      flow += add;
    }
    const seen = new Array(this.n).fill(false), st = [s]; seen[s] = true;
    while (st.length) { const u = st.pop(); for (const e of this.g[u]) if (!seen[e.to] && e.cap - e.f > 1e-9) { seen[e.to] = true; st.push(e.to); } }
    const cut = []; for (let u = 0; u < this.n; u++) if (seen[u]) this.g[u].forEach((e) => { if (!seen[e.to] && e.cap > 0) cut.push({ u, v: e.to, cap: e.cap }); });
    return { flow, cut, seen };
  }
}
function logisticsParams(G, seed, obs) {
  const r = rng('rr:log:' + seed);
  const trade = finite(obs?.trade, 0.9), flood = finite(obs?.flood, 0);
  return { sources: 3, hubs: 4, sinks: 4, supplyScale: +(0.8 + 0.4 * trade).toFixed(4), routeWear: +(1 - 0.25 * flood).toFixed(4), demand: Math.round(90 + r() * 30),
    storageCap: Math.round(15 + r() * 20), jitter: 0.35, trials: 400 };
}
function buildNet(p, r, knock = []) {
  const S = p.sources, H = p.hubs, K = p.sinks, n = 2 + S + H + K, src = 0, snk = n - 1;
  const F = new Flow(n), edges = [];
  const sid = (i) => 1 + i, hid = (i) => 1 + S + i, kid = (i) => 1 + S + H + i;
  const caps = [];
  for (let i = 0; i < S; i++) { const c = (25 + r() * 25) * p.supplyScale; F.add(src, sid(i), c); caps.push({ kind: 'supply', i, cap: c }); }
  for (let i = 0; i < S; i++) for (let j = 0; j < H; j++) { const c = (8 + r() * 16) * p.routeWear; const idx = edges.length; edges.push({ kind: 'source-hub', i, j, cap: c, u: sid(i), v: hid(j) }); if (!knock.includes(idx)) F.add(sid(i), hid(j), c); }
  for (let j = 0; j < H; j++) for (let k = 0; k < K; k++) { if ((j + k) % 3 === 2 && r() < 0.5) continue; const c = (8 + r() * 16) * p.routeWear; const idx = edges.length; edges.push({ kind: 'hub-sink', j, k, cap: c, u: hid(j), v: kid(k) }); if (!knock.includes(idx)) F.add(hid(j), kid(k), c); }
  const dem = []; for (let k = 0; k < K; k++) { const d = p.demand / K * (0.7 + r() * 0.6); dem.push(d); F.add(kid(k), snk, d); }
  return { F, src, snk, edges, caps, dem, names: (v) => v === src ? 'source' : v === snk ? 'demand' : v <= S ? 'supply ' + v : v <= S + H ? 'hub ' + (v - S) : 'region ' + (v - S - H) };
}
function runLogistics(G, seed, params, obs) {
  const p = { ...logisticsParams(G, seed, obs), ...(params || {}) };
  const net = buildNet(p, rng('rr:lognet:' + seed));
  const totalDemand = net.dem.reduce((a, b) => a + b, 0);
  const mf = net.F.maxflow(net.src, net.snk);
  const bottlenecks = mf.cut.map((c) => ({ from: net.names(c.u), to: net.names(c.v), capacity: c.cap })).sort((a, b) => b.capacity - a.capacity);
  // N-1: remove each route in turn
  const n1 = net.edges.map((e, idx) => { const m = buildNet(p, rng('rr:lognet:' + seed), [idx]); const f = m.F.maxflow(m.src, m.snk).flow; return { route: idx, kind: e.kind, capacity: e.cap, flowWithout: f, loss: mf.flow - f }; }).sort((a, b) => b.loss - a.loss);
  // random failures: fraction of routes lost 0..0.6, mean delivered share over trials
  const cascade = []; const rr = rng('rr:cascade:' + seed);
  for (let fr = 0; fr <= 0.6001; fr += 0.05) {
    let sum = 0, fail = 0; const T = Math.round(p.trials / 4);
    for (let t = 0; t < T; t++) { const knock = net.edges.map((_, i) => i).filter(() => rr() < fr); const m = buildNet(p, rng('rr:lognet:' + seed), knock); const f = m.F.maxflow(m.src, m.snk).flow; sum += f / totalDemand; if (f < 0.9 * totalDemand) fail++; }
    cascade.push({ routesLost: +fr.toFixed(2), meanDeliveredShare: sum / T, probShortfallOver10pct: fail / T });
  }
  const baseShare = cascade[0]?.meanDeliveredShare ?? 1; const thr = cascade.find((c) => c.meanDeliveredShare < 0.9 * baseShare);
  // storage: daily demand profile (24 h), storage capacity; greedy peak shaving via bisection on the peak level
  const prof = Array.from({ length: 24 }, (_, h) => totalDemand / 24 * (0.7 + 0.35 * Math.sin((h - 7) / 24 * 2 * Math.PI) + 0.25 * Math.exp(-((h - 19) ** 2) / 6)));
  const peak0 = Math.max(...prof), avg = stats.mean(prof);
  const shave = (L) => { // energy needed in storage to keep net supply <= L: charge when below L, discharge above; feasible if storage returns to start
    let e = 0, emin = 0, emax = 0; for (const d of prof) { e += L - d; emin = Math.min(emin, e); emax = Math.max(emax, e); } return { need: emax - emin, drift: e }; };
  let lo = avg, hi = peak0; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (shave(m).need <= p.storageCap) hi = m; else lo = m; }
  const peakShaved = hi;
  const key = { totalDemand, maxFlow: mf.flow, unmetDemand: Math.max(0, totalDemand - mf.flow), deliveredShare: mf.flow / totalDemand, reserveMargin: mf.flow / totalDemand - 1,
    bottleneckCount: bottlenecks.length, topBottleneck: bottlenecks[0] ? bottlenecks[0].from + ' -> ' + bottlenecks[0].to : null, topBottleneckCapacity: bottlenecks[0]?.capacity ?? 0,
    criticalRoute: n1[0]?.route ?? null, criticalRouteLoss: n1[0]?.loss ?? 0, routesWhoseLossHurts: n1.filter((x) => x.loss > 1e-6).length,
    cascadeThresholdRoutesLost: thr ? thr.routesLost : null, peakDemandPerHour: peak0, peakAfterStorage: peakShaved, peakReductionByStorage: 1 - peakShaved / peak0, storageCap: p.storageCap };
  return { params: p, key, series: cascade.map((c) => ({ ...c })), sweeps: { n1, cascade, profile: prof.map((d, h) => ({ hour: h, demand: d })) }, bottlenecks };
}

// ====================================================================== engine 4: empirical world telemetry
function telemetry(G) {
  const s = G?.career?.s || {}, E = s.eco || {}, out = {};
  const H = Array.isArray(E.hist) ? E.hist : [];
  if (H.length) out.economy = H.map((h) => ({ d: +h.d, gdp: +h.gdp, unemp: +h.unemp, bread: +h.bread, cpi: +h.cpi, wage: +h.wage, debt: +h.debt, treasury: +h.tre }));
  const HH = Array.isArray(s.hospitals?.hist) ? s.hospitals.hist : [];
  if (HH.length) out.hospitals = HH.map((h) => ({ d: +h[0], health: +h[1], occupancy: +h[2], recovery: +h[3], supplies: +h[4], access: +h[5] }));
  return out;
}
function runTelemetry(G, seed, params, obs) {
  const tel = telemetry(G), p = { ...(params || {}) };
  const pairs = [];
  const add = (name, rows, xk, yk, source) => { const x = rows.map((r) => r[xk]), y = rows.map((r) => r[yk]); if (x.length >= 4 && x.every(Number.isFinite) && y.every(Number.isFinite)) pairs.push({ name, source, x, y }); };
  if (tel.economy) { add('Unemployment vs bread price', tel.economy, 'bread', 'unemp', 'economy history'); add('Consumer prices vs wages', tel.economy, 'wage', 'cpi', 'economy history'); add('Public debt vs output', tel.economy, 'gdp', 'debt', 'economy history'); add('Treasury vs unemployment', tel.economy, 'unemp', 'treasury', 'economy history'); }
  if (tel.hospitals) { add('Hospital occupancy vs recovery rate', tel.hospitals, 'occupancy', 'recovery', 'hospital history'); add('Supplies vs public health', tel.hospitals, 'supplies', 'health', 'hospital history'); add('Access vs public health', tel.hospitals, 'access', 'health', 'hospital history'); }
  const results = pairs.map((q) => { const f = stats.ols(q.x, q.y), rr = stats.pearson(q.x, q.y); return { name: q.name, source: q.source, n: f.n, r: rr, slope: f.slope, intercept: f.intercept, r2: f.r2, se: f.se, t: f.t, p: f.p }; });
  // ablation / regime comparison: first half vs second half of each series (Welch)
  const welch = [];
  if (tel.economy && tel.economy.length >= 8) { const h = Math.floor(tel.economy.length / 2); for (const k of ['cpi', 'unemp', 'gdp']) { const w = stats.welch(tel.economy.slice(h).map((r) => r[k]), tel.economy.slice(0, h).map((r) => r[k])); welch.push({ series: 'economy.' + k, split: 'later half vs earlier half', ...w }); } }
  if (tel.hospitals && tel.hospitals.length >= 8) { const h = Math.floor(tel.hospitals.length / 2); const w = stats.welch(tel.hospitals.slice(h).map((r) => r.health), tel.hospitals.slice(0, h).map((r) => r.health)); welch.push({ series: 'hospitals.health', split: 'later half vs earlier half', ...w }); }
  const strongest = results.filter((x) => Number.isFinite(x.r)).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0] || null;
  const key = { seriesAvailable: Object.keys(tel), economyDays: tel.economy?.length || 0, hospitalDays: tel.hospitals?.length || 0, relationshipsTested: results.length,
    strongestRelationship: strongest?.name ?? null, strongestR: strongest?.r ?? null, strongestP: strongest?.p ?? null, strongestSlope: strongest?.slope ?? null, strongestR2: strongest?.r2 ?? null,
    significantAt05: results.filter((x) => x.p < 0.05).length };
  return { params: p, key, series: cleanDeep(results), sweeps: { welch: cleanDeep(welch) }, tel };
}

export const ENGINES = {
  epidemiology: { title: 'SEIR epidemic dynamics, ICU capacity and intervention timing', run: runEpi, field: 'medicine' },
  macro: { title: 'Fiscal multipliers, tax incidence, Laffer curve and debt sustainability', run: runMacro, field: 'economics' },
  logistics: { title: 'Supply-network max-flow, bottlenecks, storage and failure cascades', run: runLogistics, field: 'logistics' },
  telemetry: { title: 'Empirical analysis of the republic\u2019s own recorded economy and hospitals', run: runTelemetry, field: 'statistics' },
};

// re-derive everything for a saved spec (deterministic)
export function compute(G, spec) {
  const eng = ENGINES[spec.engine]; if (!eng) throw new Error('unknown engine ' + spec.engine);
  return eng.run(G, spec.seed, spec.params, spec.obs || {});
}

// ====================================================================== the researchers: real citizens, by their own work
const MOS_ENGINE = { '60A': 'epidemiology', '90A': 'logistics', '12A': 'logistics', '25A': 'logistics', '35A': 'telemetry', '11A': 'logistics', '13A': 'logistics', '19A': 'logistics', '15A': 'logistics' };
const FIELD_ENGINE = { math: 'telemetry', phys: 'logistics', chem: 'logistics', bio: 'epidemiology', earth: 'logistics', cs: 'telemetry', eng: 'logistics', mind: 'telemetry', phil: 'macro', soc: 'macro', anth: 'telemetry', arts: 'macro', econ: 'macro' };
const banned = (n) => /taylor/i.test(String(n || ''));
export function researchers(G) {
  const out = [], seen = new Set();
  const add = (name, role, institution, engine, extra = {}) => { if (!name || banned(name) || seen.has(name)) return; seen.add(name); out.push({ name, role, institution, engine, ...extra, curiosity: hash32('curiosity:' + name) / 4294967296 }); };
  for (const f of (G?.cast?.list || [])) if (f.fellow) add(f.p?.name || f.name, 'Fellow of the Academy', 'The Academy', FIELD_ENGINE[f.fellow.f] || 'telemetry', { field: f.fellow.f });
  const H = G?.career?.s?.hospitals;
  for (const p of (H?.staff || [])) if (p.r === 'doctor' || p.r === 'surgeon' || p.r === 'resident') add(p.n, p.r === 'surgeon' ? 'Surgeon' : p.r === 'resident' ? 'Resident physician' : 'Physician', 'Hospital staff, ' + (p.h || 'the hospitals'), 'epidemiology');
  const L = G?.career?.s?.academyLife;
  for (const [id, st] of Object.entries(L?.students || {})) {
    if (!st || !st.graduated) continue;
    const name = st.name || (G?.seed?.npcs || []).find((c) => String(c.id) === String(id))?.name; if (!name) continue;
    const mos = st.mos || st.posting?.mos || '';
    add(name, 'Academy graduate' + (mos ? ' \u00b7 ' + mos : ''), st.acad === 'naval_academy' ? 'Naval Academy' : 'Military College', MOS_ENGINE[mos] || (st.acad === 'naval_academy' ? 'logistics' : 'telemetry'), { mos });
  }
  for (const c of (G?.seed?.npcs || [])) {
    const t = String(c.role || c.trade || c.job || '');
    if (/doctor|physician|surgeon|apothec/i.test(t)) add(c.name, t, 'The Republic\u2019s physicians', 'epidemiology');
    else if (/scholar|professor|teacher|scribe|clerk of the treasury|engineer/i.test(t)) add(c.name, t, 'The Republic\u2019s scholars', /engineer/i.test(t) ? 'logistics' : /treasury/i.test(t) ? 'macro' : 'telemetry');
  }
  return out;
}

// ====================================================================== what the republic is living through (drives the questions)
export function observe(G) {
  const s = G?.career?.s || {}, E = s.eco || {};
  let hc = null; try { hc = G?.hospitals?.summary?.() || null; } catch (e) { hc = null; }
  const Hs = s.hospitals || {};
  const hist = Array.isArray(Hs.hist) ? Hs.hist : [];
  const lastH = hist[hist.length - 1];
  const eh = Array.isArray(E.hist) ? E.hist : [];
  const cpi = finite(E.cpi, 100), unemp = finite(E.unemp, 0.07);
  const cpiPrev = eh.length > 8 ? finite(eh[eh.length - 8].cpi, cpi) : cpi;
  const flood = finite(+s.flood, 0), bread = finite(+s.bread, 2.3);
  const illness = 0.14 * (1 + 1.2 * flood + 0.5 * Math.max(0, bread / 2.3 - 1) + 1.5 * Math.max(0, unemp - 0.07));
  const yearOut = Math.max(1, finite(E.gdp, 1) * 365), debtRatio = finite(E.debt, 0) / yearOut;
  const trade = Math.min(1.1, Math.max(0.3, (finite(E.sec?.dock?.out, 1) + finite(E.sec?.ship?.out, 1)) / 2));
  const occ = lastH ? finite(+lastH[2], 0) : 0;
  const rawTax = finite(E.tax ?? E.taxRate, 0.22);
  return { day: finite(s.day, 1), illness, flood, bread, cpi, cpiChange: cpiPrev ? cpi / cpiPrev - 1 : 0, unemp, debtRatio, trade, occupancy: occ, beds: (() => { try { return hospitalList(G).reduce((a, h) => a + finite(h.beds, 0), 0) || undefined; } catch (e) { return undefined; } })(),
    taxRate: rawTax > 1 ? rawTax / 100 : rawTax, growth: eh.length > 8 && eh[eh.length - 8].gdp ? finite(eh[eh.length - 1].gdp, 1) / finite(eh[eh.length - 8].gdp, 1) - 1 : 0.01,
    primaryBalance: -0.01, econDays: eh.length, hospDays: hist.length };
}
function salience(obs) {
  return {
    epidemiology: 0.35 + 2.5 * Math.max(0, obs.illness - 0.12) + 0.8 * Math.max(0, obs.occupancy - 0.75) + 0.6 * obs.flood,
    macro: 0.35 + 6 * Math.abs(obs.cpiChange) + 3 * Math.max(0, obs.unemp - 0.07) + 0.5 * Math.max(0, obs.debtRatio - 0.6),
    logistics: 0.35 + 1.2 * Math.max(0, 0.9 - obs.trade) + 0.7 * obs.flood,
    telemetry: 0.3 + 0.02 * Math.min(30, obs.econDays + obs.hospDays),
  };
}

// ====================================================================== the archive (compact: specs and summaries only)
export function store(G) {
  const s = G.career.s; const R = (s.realResearch ||= { v: VERSION, studies: [], lit: [], ingested: [], seq: 0, lastDay: 0 });
  R.studies ||= []; R.lit ||= []; R.ingested ||= []; R.ip ||= []; R.seq ||= 0; R.names ||= {}; return R;
}
const engineObs = (engine, obs) => engine === 'epidemiology' ? { illness: r6(obs.illness), beds: obs.beds } : engine === 'macro' ? { taxRate: r6(obs.taxRate), debtRatio: r6(obs.debtRatio), growth: r6(obs.growth), primaryBalance: r6(obs.primaryBalance) } : engine === 'logistics' ? { trade: r6(obs.trade), flood: r6(obs.flood) } : {};

function questionFor(engine, who, obs) {
  switch (engine) {
    case 'epidemiology': return 'How far would earlier intervention and more intensive-care beds cut deaths if the illness pressure of ' + (obs.illness * 100).toFixed(1) + '% became an epidemic?';
    case 'macro': return 'With prices ' + (obs.cpiChange >= 0 ? 'up' : 'down') + ' ' + (Math.abs(obs.cpiChange) * 100).toFixed(2) + '% over the last week and debt at ' + (obs.debtRatio * 100).toFixed(0) + '% of yearly output, what spending multiplier and tax peak does the republic\u2019s structure imply, and is its debt on a stable path?';
    case 'logistics': return 'Where does the supply network bind when trade runs at ' + (obs.trade * 100).toFixed(0) + '%' + (obs.flood > 0.05 ? ' and the flood has worn the routes' : '') + ', and how many route failures can it absorb?';
    default: return 'What relationships do the republic\u2019s own recorded economy and hospital figures actually show?';
  }
}

// ====================================================================== peer review: independent replication with perturbed parameters
function perturb(params, r, scale) { const out = {}; for (const [k, v] of Object.entries(params)) out[k] = typeof v === 'number' && !['N', 'I0', 'draws', 'trials', 'horizon', 'sources', 'hubs', 'sinks'].includes(k) ? v * (1 + scale * (r() * 2 - 1)) : v; return out; }
const KEYNUMS = (key) => Object.entries(key).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).map(([k]) => k);
export function peerReview(G, study, reviewers) {
  const base = compute(G, study.spec), keys = KEYNUMS(base.key);
  const reps = [];
  reviewers.forEach((rv) => {
    const r = rng('rr:review:' + study.id + ':' + rv.name);
    const exact = compute(G, study.spec); const exactMatch = keys.every((k) => exact.key[k] === base.key[k]);
    const pert = compute(G, { ...study.spec, params: perturb(base.params, r, 0.05) });
    const devs = keys.map((k) => { const a = base.key[k], b = pert.key[k]; return Math.abs(b - a) / Math.max(1e-9, Math.abs(a)); }).filter(Number.isFinite);
    reps.push({ reviewer: rv.name, role: rv.role, exactMatch, medianRelativeDeviation: devs.length ? stats.quantile(devs, 0.5) : 0, maxRelativeDeviation: devs.length ? Math.max(...devs) : 0 });
  });
  const exactAll = reps.length > 0 && reps.every((x) => x.exactMatch);
  const robust = reps.length ? stats.mean(reps.map((x) => x.medianRelativeDeviation)) : 1;
  const score = Math.round(100 * (exactAll ? 0.5 : 0) + 50 * Math.max(0, 1 - Math.min(1, robust / 0.25)));
  const verdict = !reps.length ? 'unreviewed' : !exactAll ? 'failed exact replication' : robust < 0.1 ? 'replicated and robust' : robust < 0.25 ? 'replicated, moderately sensitive to parameters' : 'replicated, sensitive to parameters';
  return { reviewers: reps.map((x) => ({ ...x, medianRelativeDeviation: r6(x.medianRelativeDeviation), maxRelativeDeviation: r6(x.maxRelativeDeviation) })), exactReplication: exactAll, meanMedianDeviation: r6(robust), rigorScore: score, verdict };
}

// ====================================================================== literature: real records only
const LIT_QUERY = { epidemiology: 'epidemic model intervention timing intensive care capacity', macro: 'fiscal multiplier tax elasticity debt sustainability', logistics: 'network flow supply chain resilience energy storage', telemetry: 'time series correlation economic indicators public health' };
async function fetchJSON(url, ms = 8000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { const res = await fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } }); if (!res.ok) throw new Error('HTTP ' + res.status); return await res.json(); } finally { clearTimeout(t); } }
const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;
function abstractFromInverted(inv) { if (!inv) return ''; const words = []; for (const [w, ps] of Object.entries(inv)) for (const p of ps) words[p] = w; return words.filter(Boolean).join(' ').slice(0, 1500); }
export async function fetchOpenAlex(query, n = 3) {
  const j = await fetchJSON('https://api.openalex.org/works?search=' + encodeURIComponent(query) + '&per-page=' + n + '&filter=has_doi:true');
  return (j.results || []).map((w) => ({ source: 'OpenAlex', doi: (w.doi || '').replace(/^https?:\/\/doi.org\//, ''), title: w.title || w.display_name || '', year: w.publication_year || null, authors: (w.authorships || []).slice(0, 6).map((a) => a.author?.display_name).filter(Boolean), venue: w.primary_location?.source?.display_name || '', citedBy: w.cited_by_count ?? null, abstract: abstractFromInverted(w.abstract_inverted_index) }));
}
export async function fetchCrossRef(query, n = 3) {
  const j = await fetchJSON('https://api.crossref.org/works?query=' + encodeURIComponent(query) + '&rows=' + n + '&filter=type:journal-article');
  return (j.message?.items || []).map((w) => ({ source: 'CrossRef', doi: w.DOI || '', title: (w.title || [])[0] || '', year: w.issued?.['date-parts']?.[0]?.[0] || null, authors: (w.author || []).slice(0, 6).map((a) => [a.given, a.family].filter(Boolean).join(' ')), venue: (w['container-title'] || [])[0] || '', citedBy: w['is-referenced-by-count'] ?? null, abstract: String(w.abstract || '').replace(/<[^>]+>/g, '').slice(0, 1500) }));
}
export async function fetchDoi(doi) {
  const d = String(doi).replace(/^https?:\/\/(dx\.)?doi.org\//, '').trim();
  const w = await fetchJSON('https://api.crossref.org/works/' + encodeURIComponent(d)); const m = w.message || {};
  return { source: 'CrossRef', doi: m.DOI || d, title: (m.title || [])[0] || '', year: m.issued?.['date-parts']?.[0]?.[0] || null, authors: (m.author || []).slice(0, 8).map((a) => [a.given, a.family].filter(Boolean).join(' ')), venue: (m['container-title'] || [])[0] || '', abstract: String(m.abstract || '').replace(/<[^>]+>/g, '').slice(0, 1500) };
}
async function groundLiterature(G, study) {
  const R = store(G);
  if (!online()) { study.lit = { status: 'offline', note: 'Pure computational simulation: offline, no literature attached, no citations invented.', refs: [] }; return study.lit; }
  try {
    const q = LIT_QUERY[study.spec.engine]; let refs = await fetchOpenAlex(q, 8).catch(() => []);
    if (!refs.filter((x) => x.doi && x.title && SUBJECT[study.spec.engine].test(x.title + ' ' + (x.abstract || ''))).length) refs = await fetchCrossRef(q, 8).catch(() => []);
    refs = refs.filter((x) => x.doi && x.title && SUBJECT[study.spec.engine].test(x.title + ' ' + (x.abstract || ''))).map((x) => ({ ...x, abstract: (x.abstract || '').slice(0, 600) })).slice(0, 3);
    study.lit = refs.length ? { status: 'grounded', note: 'Real records retrieved live from ' + refs[0].source + '.', refs } : { status: 'unavailable', note: 'Pure computational simulation: literature service unreachable, no citations invented.', refs: [] };
    for (const x of refs) if (!R.lit.some((y) => y.doi === x.doi)) R.lit.push({ doi: x.doi, title: x.title, year: x.year, source: x.source });
    R.lit = R.lit.slice(-MAX_LIT);
  } catch (e) { study.lit = { status: 'unavailable', note: 'Pure computational simulation: literature lookup failed, no citations invented.', refs: [] }; }
  return study.lit;
}
function datasetStats(data) {
  let cols = {};
  if (data.every((v) => typeof v === 'number')) cols = { value: data };
  else if (data.length && data.every((v) => Array.isArray(v))) { data[0].forEach((_, j) => { cols['col' + (j + 1)] = data.map((r) => +r[j]); }); }
  else if (data.length && data.every((v) => v && typeof v === 'object')) { for (const k of Object.keys(data[0])) if (data.every((r) => Number.isFinite(+r[k]))) cols[k] = data.map((r) => +r[k]); }
  const names = Object.keys(cols), out = { columns: {}, correlations: [] };
  for (const k of names) { const a = cols[k].filter(Number.isFinite); out.columns[k] = { n: a.length, mean: r6(stats.mean(a)), sd: r6(stats.sd(a)), min: r6(Math.min(...a)), max: r6(Math.max(...a)) }; }
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const f = stats.ols(cols[names[i]], cols[names[j]]); out.correlations.push({ x: names[i], y: names[j], r: r6(stats.pearson(cols[names[i]], cols[names[j]])), slope: r6(f.slope), r2: r6(f.r2), p: r6(f.p), n: f.n }); }
  return out;
}
// Real-life science input: feed a paper, abstract, DOI or dataset into the pipeline by hand (plain text or JSON)
export function ingestRealPaper(G, input) {
  const R = store(G); let rec = input;
  if (typeof input === 'string') { const t = input.trim(); if (t.startsWith('{') || t.startsWith('[')) { try { rec = JSON.parse(t); } catch (e) { rec = { text: t }; } } else if (/^(https?:\/\/(dx\.)?doi\.org\/)?10\.\d{4,9}\/\S+$/i.test(t)) rec = { doi: t.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') }; else rec = { text: t }; }
  if (Array.isArray(rec)) return rec.map((x) => ingestRealPaper(G, x));
  if (!rec || typeof rec !== 'object') rec = { text: String(rec ?? '') };
  const text = String(rec.text || rec.abstract || '');
  const data = Array.isArray(rec.data) ? rec.data : null;
  const doi = rec.doi ? String(rec.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : (text.match(/10\.\d{4,9}\/[^\s"']+/) || [null])[0];
  const title = String(rec.title || (text.split('\n').map((l) => l.trim()).find(Boolean) || (doi ? 'DOI ' + doi : 'Untitled input'))).slice(0, 200);
  const entry = { id: 'IN-' + hex(hash32(JSON.stringify([title, doi, text.slice(0, 500), data ? data.length : 0]))), title, doi: doi || null, authors: Array.isArray(rec.authors) ? rec.authors : rec.authors ? [String(rec.authors)] : [], year: rec.year || null, abstract: text.slice(0, 3000), source: rec.source || 'manual input', addedDay: finite(G.career.s.day, 1), addedAt: new Date().toISOString() };
  if (data) { entry.dataset = data.slice(0, 2000); try { entry.dataStats = datasetStats(data); } catch (e) { entry.dataStats = null; } }
  if (!R.ingested.some((x) => x.id === entry.id)) R.ingested.push(entry);
  R.ingested = R.ingested.slice(-MAX_INGEST);
  return entry;
}
// fetch a DOI live and ingest the real CrossRef record
export async function ingestDoiLive(G, doi) { const rec = await fetchDoi(doi); return ingestRealPaper(G, { ...rec, text: rec.abstract, source: 'CrossRef (live)' }); }
const SUBJECT = { epidemiology: /epidem|infect|seir|\bsir\b|icu|vaccin|outbreak|transmiss|mortal|hospital|clinic|disease/i, macro: /fiscal|multiplier|\btax|laffer|debt|inflation|monetary|macro/i, logistics: /network|flow|supply|logistic|grid|storage|resilien|energy|transport/i, telemetry: /statistic|regress|correlat|time series|econom|health|data/i };
function ingestedFor(G, engine) { return store(G).ingested.filter((x) => SUBJECT[engine].test(x.title + ' ' + x.abstract + ' ' + (x.dataset ? 'data' : ''))).map((x) => x.id); }

// ====================================================================== IP asset registry
function canonical(o) { if (Array.isArray(o)) return '[' + o.map(canonical).join(',') + ']'; if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}'; return JSON.stringify(o === undefined ? null : o); }
export function contentHash(o) { const s = canonical(o); let h1 = 2166136261, h2 = 0x811c9dc5 ^ 0x5bd1e995; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 ^= c; h1 = Math.imul(h1, 16777619); h2 = Math.imul(h2 ^ c, 0x01000193) ^ (h2 >>> 13); } return hex(h1) + hex(h2); }
const COINED = {
  epidemiology: (k) => ['The Intervention-Hour Ledger', 'Timing penalty of delay: starting the same intervention on day 80 rather than at its best day multiplies deaths by ' + (1 + (k.timingPenalty || 0)).toFixed(3) + ' in this model'],
  macro: (k) => ['The Solvency Drift Gauge', 'Debt drift of ' + ((k.debtDriftPerYear || 0) * 100).toFixed(3) + ' percentage points of output per year under the recorded conditions'],
  logistics: (k) => ['The Cascade Margin Index', 'The network delivers ' + ((k.deliveredShare || 0) * 100).toFixed(1) + '% of demand; mean delivery falls below 90% once ' + (k.cascadeThresholdRoutesLost == null ? 'more than 60%' : (k.cascadeThresholdRoutesLost * 100).toFixed(0) + '%') + ' of routes are lost'],
  telemetry: (k) => ['The Republic Ledger Correlations', (k.relationshipsTested || 0) + ' relationships tested on recorded data; ' + (k.significantAt05 || 0) + ' significant at 5%'],
};
function registerIP(G, study) {
  const R = store(G); const synth = (study.lit?.refs?.length || 0) + (study.ingested?.length || 0) > 0;
  const [title, claim] = COINED[study.spec.engine](study.summary);
  const h = contentHash({ study: study.id, engine: study.spec.engine, seed: study.spec.seed, params: study.spec.params, summary: study.summary });
  const asset = { assetId: 'ONU-IP-' + h.slice(0, 10).toUpperCase(), kind: 'discovery', study: study.id, coinedTitle: title + ' (' + study.id + ')', trademarkCandidate: title.toUpperCase().replace(/-/g, ' ').replace(/[^A-Z ]/g, ''), copyright: COPYRIGHT,
    createdAt: study.createdAt, contentHash: h, author: study.author.name, institution: study.author.institution, classification: synth ? 'real_science_synthesis' : 'coined_original', claim, published: !!study.published,
    note: 'Registry record of an in-world computational study: a record of authorship and content, not a legal determination of rights.' };
  R.ip = R.ip.filter((a) => a.study !== study.id); R.ip.push(asset); study.ip = asset.assetId; return asset;
}

// ---- original in-world counterparts for trademarkable categories (never copying real-world marks)
export const COUNTERPARTS = [
  ['identity network', 'Vox', 'the in-world standing-account identity network'],
  ['science seal / stamp', 'The Laurel Assay', 'the seal stamped on a study that passes exact replication and peer review'],
  ['academy crest (Military College)', 'The Rampart Lamp', 'crest of the Military College'],
  ['academy crest (Naval Academy)', 'The Keel Star', 'crest of the Naval Academy'],
  ['academy crest (The Academy)', 'The Armillary Quill', 'crest of the Academy under the dome'],
  ['league (stadium sport)', 'The Kings Bend League', 'stadium sport league'],
  ['league (motorsport)', 'The Republic Motor Circuit', 'racetrack league'],
  ['league (light-grid)', 'The Neon Grid Circuit', 'light-grid racing league'],
  ['lab', 'The Long Table Works', 'the Academy\u2019s working bench and research hall'],
  ['institution (research archive)', 'The Republic Research Archive', 'archive of computed studies and briefs'],
  ['institution (hospitals)', 'The River Ward College', 'the hospitals and medical school pipeline'],
  ['institution (think tank)', 'The Capitol Brief', 'exportable policy and research briefs'],
  ['product (game)', 'One Nation, Under, ME.', 'the game itself'],
  ['product (companion app)', 'The Passport', 'companion app'],
];
function seedCounterparts(G) {
  const R = store(G); R.counterparts ||= [];
  for (const [cat, name, desc] of COUNTERPARTS) if (!R.counterparts.some((c) => c.category === cat)) {
    const h = contentHash({ cat, name });
    R.counterparts.push({ assetId: 'ONU-TM-' + h.slice(0, 10).toUpperCase(), kind: 'counterpart', category: cat, inWorldName: name, description: desc, classification: 'coined_original', copyright: COPYRIGHT, contentHash: h, createdAt: new Date().toISOString(), aliases: [] });
  }
  return R.counterparts;
}

// ---- uncoordinated emergent naming: any citizen may coin, nickname or rename an asset from their own will
export function assetTargets(G) {
  const R = store(G); seedCounterparts(G);
  return [
    ...R.counterparts.map((c) => ({ id: c.assetId, name: currentName(G, c.assetId) || c.inWorldName, kind: c.category })),
    ...R.ip.filter((a) => a.kind === 'discovery').map((a) => ({ id: a.assetId, name: currentName(G, a.assetId) || a.coinedTitle, kind: 'discovery' })),
    ...R.studies.filter((s) => s.published).map((s) => ({ id: s.id, name: currentName(G, s.id) || s.title, kind: 'study' })),
  ];
}
function currentName(G, id) { const L = store(G).names[id]; return L && L.length ? L[L.length - 1].name : null; }
export function coinOrRenameAsset(citizen, targetId, proposedName, reason = '', G = LIVE.G) {
  if (!G) return null; const R = store(G);
  const name = String(proposedName || '').trim().slice(0, 80); if (!name) return null;
  const who = typeof citizen === 'string' ? citizen : (citizen?.p?.name || citizen?.name || 'a citizen');
  const targets = assetTargets(G); const t = targets.find((x) => x.id === targetId) || targets.find((x) => x.name === targetId);
  if (!t) return null;
  const L = (R.names[t.id] ||= []);
  if (L.length && L[L.length - 1].name === name) return L[L.length - 1];
  const prev = L.length ? L[L.length - 1].name : t.name;
  const entry = { seq: L.length + 1, name, previous: prev, by: who, reason: String(reason || '').slice(0, 200), day: finite(G.career.s.day, 1), at: new Date().toISOString(), kind: L.length ? 'rename' : 'coinage', owner: COPYRIGHT };
  entry.hash = contentHash({ id: t.id, name, by: who, seq: entry.seq });
  L.push(entry); if (L.length > 40) L.splice(0, L.length - 40);
  const cp = R.counterparts.find((c) => c.assetId === t.id); if (cp) cp.aliases = L.map((e) => e.name);
  refreshPlaques(G);
  return entry;
}
export const namingLineage = (G, id) => (store(G).names[id] || []).slice();
export function ipRegistry(G) {
  const R = store(G); seedCounterparts(G);
  const lin = (id) => (R.names[id] || []).slice();
  return {
    owner: COPYRIGHT, generatedAt: new Date().toISOString(),
    counterparts: R.counterparts.map((c) => ({ ...c, currentName: currentName(G, c.assetId) || c.inWorldName, lineage: lin(c.assetId) })),
    discoveries: R.ip.map((a) => ({ ...a, currentName: currentName(G, a.assetId) || a.coinedTitle, lineage: lin(a.assetId) })),
    namingEvents: Object.values(R.names).reduce((n, l) => n + l.length, 0),
  };
}

// ====================================================================== running a study
export function runStudy(G, who, engine, opt = {}) {
  const R = store(G), obs = observe(G), day = finite(G.career.s.day, 1);
  R.seq++; const id = 'RS-' + String(R.seq).padStart(4, '0');
  const seed = opt.seed || hex(hash32(id + ':' + who.name + ':' + day + ':' + engine));
  const spec = { engine, seed, params: opt.params || null, obs: engineObs(engine, obs), day };
  const res = compute(G, spec); spec.params = res.params;
  const study = { id, title: ENGINES[engine].title, question: opt.question || questionFor(engine, who, obs), author: { name: who.name, role: who.role, institution: who.institution, mos: who.mos || null, field: who.field || null },
    spec, summary: cleanKey(res.key), day, createdAt: new Date().toISOString(), salience: r6(opt.salience ?? 0) };
  const pool = researchers(G).filter((x) => x.name !== who.name);
  const qualified = pool.filter((x) => x.engine === engine || /Fellow|Physician|Surgeon|graduate/.test(x.role));
  const reviewers = (qualified.length ? qualified : pool).sort((a, b) => hash32(id + a.name) - hash32(id + b.name)).slice(0, 3);
  study.review = peerReview(G, study, reviewers);
  study.ingested = ingestedFor(G, engine);
  study.lit = { status: 'pending', note: '', refs: [] };
  study.published = study.review.exactReplication && study.review.rigorScore >= 50;
  R.studies.push(study);
  if (R.studies.length > MAX_STUDIES) { const gone = R.studies.shift(); R.ip = R.ip.filter((a) => a.study !== gone.id); delete R.names[gone.id]; if (gone.ip) delete R.names[gone.ip]; }
  return study;
}
function cleanKey(k) { const o = {}; for (const [a, v] of Object.entries(k)) o[a] = typeof v === 'number' ? r6(v) : Array.isArray(v) ? v.map((x) => (typeof x === 'number' ? r6(x) : x)) : v; return o; }
function cleanDeep(o) { if (typeof o === 'number') return Number.isFinite(o) ? o : null; if (Array.isArray(o)) return o.map(cleanDeep); if (o && typeof o === 'object') { const z = {}; for (const k in o) z[k] = cleanDeep(o[k]); return z; } return o === undefined ? null : o; }

// organic daily inquiry: each researcher weighs the republic's conditions against their own specialty and curiosity
export function dailyInquiry(G, force = false) {
  const R = store(G), day = finite(G.career.s.day, 1);
  if (!force && R.lastDay === day) return null;
  R.lastDay = day;
  const people = researchers(G); if (!people.length) return null;
  const obs = observe(G), sal = salience(obs);
  let best = null;
  for (const p of people) for (const engine of Object.keys(ENGINES)) {
    const fit = p.engine === engine ? 1 : 0.35;
    const drive = sal[engine] * fit * (0.5 + p.curiosity) * (0.85 + 0.3 * (hash32(p.name + ':' + day + ':' + engine) / 4294967296));
    if (!best || drive > best.drive) best = { p, engine, drive };
  }
  if (!force && best.drive < 0.45 + 0.25 * (1 - best.p.curiosity)) return null;
  const last = R.studies[R.studies.length - 1]; if (!force && last && last.author.name === best.p.name && last.spec.engine === best.engine && day - last.day < 3) return null;
  const st = runStudy(G, best.p, best.engine, { salience: best.drive });
  registerIP(G, st);
  groundLiterature(G, st).then(() => { registerIP(G, st); refreshPlaques(G); }).catch(() => {});
  try { bus.emit('realResearch', { id: st.id, author: st.author.name }); } catch (e) { /* */ }
  refreshPlaques(G);
  return st;
}

// emergent free naming: citizens who pass the Academy hall may, from their own lights, coin a nickname for an asset.
// Each citizen decides alone from their own hash-derived disposition; there is no coordinator.
const NICK_A = ['Old', 'Great', 'Little', 'Golden', 'Iron', 'Quiet', 'Long', 'Bright', 'Crooked', 'Honest'];
const NICK_B = ['Ledger', 'Lamp', 'Measure', 'Gauge', 'Book', 'Scale', 'Compass', 'Seal', 'Table', ' Reckoning'];
export function emergentNaming(G) {
  const R = store(G), day = finite(G.career.s.day, 1);
  if (R.lastNameDay === day) return [];
  R.lastNameDay = day;
  const targets = assetTargets(G); if (!targets.length) return [];
  const citizens = (G.seed?.npcs || []).filter((c) => c?.name && !banned(c.name));
  const done = [];
  for (const c of citizens) {
    const h = hash32('naming:' + c.name + ':' + day);
    if (h % 1000 >= 6) continue;   // a rare, self-driven impulse: about 0.6% of citizens on a given day
    const t = targets[h % targets.length];
    const a = NICK_A[(h >>> 4) % NICK_A.length], b = NICK_B[(h >>> 9) % NICK_B.length].trim();
    const proposed = (h >>> 14) % 3 === 0 ? a + ' ' + t.name.replace(/^The /, '') : 'The ' + a + ' ' + b;
    const e = coinOrRenameAsset(c.name, t.id, proposed, 'coined unprompted by ' + c.name + ', a citizen, on day ' + day, G);
    if (e) done.push({ target: t.id, ...e });
  }
  return done;
}

// ====================================================================== exports: Markdown brief, JSON, CSV, IP ledger
const fmtN = (v) => v == null ? '\u2014' : typeof v === 'number' ? (Number.isFinite(v) ? (Math.abs(v) >= 1000 ? v.toFixed(1) : +v.toPrecision(6)).toString() : String(v)) : Array.isArray(v) ? v.map(fmtN).join(' to ') : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v);
const csvCell = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvRows = (rows) => { if (!rows.length) return ''; const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))]; return [keys.join(','), ...rows.map((r) => keys.map((k) => csvCell(r[k])).join(','))].join('\n') + '\n'; };
const EQUATIONS = {
  epidemiology: ['dS/dt = -beta S I / N', 'dE/dt = beta S I / N - sigma E', 'dI/dt = sigma E - gamma I', 'dR/dt = gamma I', 'Integrated by classical Runge-Kutta 4, dt = 0.25 day; beta = R0 * gamma; herd immunity threshold = 1 - 1/R0', 'Deaths = IFR * incidence + overflow excess * max(0, ICU demand - ICU beds) * dt / ICU stay', 'Intervention: beta -> beta (1 - reduction) from the start day'],
  macro: ['Spending multiplier = 1 / (1 - mpc (1 - t) + m); tax multiplier = -mpc / (1 - mpc (1 - t) + m)', 'Laffer: base B(t) = B0 (1 - t)^e, revenue R(t) = t B(t), peak at t* = 1 / (1 + e)', 'Incidence: consumer share = es / (es + ed)', 'Debt: d_t = d_(t-1) (1 + r) / (1 + g) - pb_t; stabilising pb* = d (r - g) / (1 + g)', 'Monte Carlo: 2000 draws, mpc ~ N(mpc, 0.06), m ~ N(m, 0.03), e ~ N(e, 0.1), r ~ N(r, 0.01), g ~ N(g, 0.012); 95% intervals = 2.5th and 97.5th percentiles', 'OLS debt ratio on year with 1% multiplicative noise; slope CI = slope +/- t_(0.975, df) SE'],
  logistics: ['Maximum flow by Edmonds-Karp (BFS augmenting paths); minimum cut = bottleneck edges', 'Reserve margin = max flow / total demand - 1', 'N-1: each route removed in turn, loss = baseline max flow - max flow without it', 'Cascade: each route fails independently with probability f; mean delivered share over trials', 'Storage peak shaving: smallest level L such that the storage energy swing of the 24 h profile around L <= storage capacity (bisection)'],
  telemetry: ['Pearson r = Sxy / sqrt(Sxx Syy)', 'OLS y = a + b x; SE(b) = sqrt(SSE / (n - 2) / Sxx); t = b / SE(b); two-sided p from the Student-t distribution (regularised incomplete beta)', 'Welch t-test: t = (m1 - m2) / sqrt(s1^2/n1 + s2^2/n2), Welch-Satterthwaite degrees of freedom'],
};
const LIMITS = {
  epidemiology: 'A homogeneous-mixing compartmental model. Parameters other than illness pressure and bed counts are drawn deterministically from the study seed within plausible ranges; they are modelling assumptions, not measurements of a real outbreak.',
  macro: 'A stylised structural model. Multipliers, the Laffer peak and debt paths follow from the stated equations and assumed parameter ranges anchored on the republic\u2019s recorded debt ratio and tax rate; they are not estimates from real-world national accounts.',
  logistics: 'The network topology and capacities are generated deterministically from the study seed, scaled by the republic\u2019s recorded trade and flood conditions; it is a model network, not a survey of physical infrastructure.',
  telemetry: 'Correlations on the republic\u2019s simulated records are associations, not causation. Short series give wide uncertainty.',
};
function studyOf(G, id) { const R = store(G); return id ? R.studies.find((s) => s.id === id) : R.studies[R.studies.length - 1]; }
export function briefMarkdown(G, id) {
  const st = studyOf(G, id); if (!st) return '# Republic Research Archive\n\nNo study yet.\n';
  const R = store(G), res = compute(G, st.spec), ip = R.ip.find((a) => a.study === st.id);
  const L = [];
  L.push('# ' + (currentName(G, st.id) || st.title), '');
  L.push('**Study:** ' + st.id + '  ', '**Author:** ' + st.author.name + ', ' + st.author.role + ' (' + st.author.institution + ')  ', '**Republic day:** ' + st.day + '  ', '**Created:** ' + st.createdAt + '  ', '**Engine:** ' + st.spec.engine + '  ', '**Seed:** ' + st.spec.seed + '  ', '**Classification:** computational modelling' + (st.lit?.refs?.length ? ' with real literature references' : '') + '  ', '');
  L.push('## Research question', '', st.question, '');
  L.push('## Abstract', '', 'This study was begun by ' + st.author.name + ' and computed deterministically in the browser. ' + abstractSentence(st) + ' Peer review: ' + st.review.verdict + ' (rigor score ' + st.review.rigorScore + '/100).', '');
  L.push('## Model equations', '', ...EQUATIONS[st.spec.engine].map((e) => '- ' + e), '');
  L.push('## Parameters', '', '| Parameter | Value |', '|---|---|', ...Object.entries(st.spec.params || {}).map(([k, v]) => '| ' + k + ' | ' + fmtN(v) + ' |'), '');
  L.push('## Results', '', '| Quantity | Value |', '|---|---|', ...Object.entries(st.summary).map(([k, v]) => '| ' + k + ' | ' + fmtN(v) + ' |'), '');
  for (const [name, rows] of Object.entries(res.sweeps || {})) {
    if (!rows.length) continue;
    const keys = Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object');
    L.push('## Sensitivity / sweep: ' + name, '', '| ' + keys.join(' | ') + ' |', '|' + keys.map(() => '---').join('|') + '|', ...rows.slice(0, 30).map((r) => '| ' + keys.map((k) => fmtN(r[k])).join(' | ') + ' |'), '');
  }
  if (st.spec.engine === 'telemetry') L.push('## Relationships', '', '| Relationship | n | r | slope | R^2 | t | p |', '|---|---|---|---|---|---|---|', ...res.series.map((x) => '| ' + x.name + ' | ' + x.n + ' | ' + fmtN(x.r) + ' | ' + fmtN(x.slope) + ' | ' + fmtN(x.r2) + ' | ' + fmtN(x.t) + ' | ' + fmtN(x.p) + ' |'), '');
  if (res.bottlenecks?.length) L.push('## Minimum-cut bottlenecks', '', ...res.bottlenecks.map((b) => '- ' + b.from + ' -> ' + b.to + ': capacity ' + fmtN(b.capacity)), '');
  L.push('## Peer review and replication', '', '| Reviewer | Role | Exact replication | Median relative deviation (5% perturbation) | Max relative deviation |', '|---|---|---|---|---|');
  for (const r of st.review.reviewers) L.push('| ' + r.reviewer + ' | ' + r.role + ' | ' + (r.exactMatch ? 'yes' : 'no') + ' | ' + fmtN(r.medianRelativeDeviation) + ' | ' + fmtN(r.maxRelativeDeviation) + ' |');
  L.push('', '**Verdict:** ' + st.review.verdict + '. **Rigor score:** ' + st.review.rigorScore + '/100. **Published:** ' + (st.published ? 'yes (The Laurel Assay seal)' : 'no'), '');
  L.push('## Literature and real-science inputs', '');
  if (st.lit?.refs?.length) for (const x of st.lit.refs) L.push('- ' + (x.authors || []).join(', ') + ' (' + (x.year || 'n.d.') + '). ' + x.title + '. ' + (x.venue || '') + '. doi:' + x.doi + ' [' + x.source + ']');
  else L.push('- ' + (st.lit?.note || 'Pure computational simulation: no literature attached, no citations invented.'));
  const ing = (st.ingested || []).map((iid) => R.ingested.find((x) => x.id === iid)).filter(Boolean);
  for (const x of ing) { L.push('- Input ' + x.id + ': ' + x.title + (x.doi ? ' (doi:' + x.doi + ')' : '') + ' [' + x.source + ']'); if (x.dataStats?.correlations?.length) for (const c of x.dataStats.correlations) L.push('  - dataset: ' + c.y + ' on ' + c.x + ': r = ' + fmtN(c.r) + ', slope = ' + fmtN(c.slope) + ', R^2 = ' + fmtN(c.r2) + ', p = ' + fmtN(c.p) + ', n = ' + c.n); }
  L.push('', '## Limitations', '', LIMITS[st.spec.engine], '');
  if (ip) L.push('## IP registry', '', '- Asset ID: ' + ip.assetId, '- Coined title: ' + (currentName(G, ip.assetId) || ip.coinedTitle), '- Trademark candidate: ' + ip.trademarkCandidate, '- Classification: ' + ip.classification, '- Content hash: ' + ip.contentHash, '- ' + ip.copyright, '');
  const lineage = [...namingLineage(G, st.id), ...(ip ? namingLineage(G, ip.assetId) : [])];
  if (lineage.length) L.push('## Naming lineage (citizens\u2019 own coinages)', '', ...lineage.map((e) => '- ' + e.previous + ' -> ' + e.name + ' (' + e.by + ', day ' + e.day + ')'), '');
  L.push('## Reproducibility', '', 'Re-run with `window.__onu.realResearch.compute(spec)` using this spec:', '', '~~~json', JSON.stringify(st.spec), '~~~', '', '---', COPYRIGHT, '');
  return L.join('\n');
}
function abstractSentence(st) {
  const k = st.summary;
  if (st.spec.engine === 'epidemiology') return 'R0 = ' + fmtN(k.R0) + ', herd-immunity threshold ' + fmtN(k.herdImmunity) + ', peak ICU demand ' + fmtN(k.peakICU) + ' against ' + fmtN(k.icuBeds) + ' ICU beds; the best intervention timing (day ' + fmtN(k.bestTimingDay) + ') cuts deaths by ' + fmtN((k.mortalityCutBestTiming || 0) * 100) + '%.';
  if (st.spec.engine === 'macro') return 'Spending multiplier ' + fmtN(k.spendingMultiplier) + ' (95% MC interval ' + fmtN(k.multiplierCI) + '), Laffer peak at tax rate ' + fmtN(k.lafferPeakTax) + ', debt ratio moves from ' + fmtN(k.debtRatio0) + ' to ' + fmtN(k.debtRatioHorizon) + ' over the horizon.';
  if (st.spec.engine === 'logistics') return 'Max flow ' + fmtN(k.maxFlow) + ' against demand ' + fmtN(k.totalDemand) + ' (reserve margin ' + fmtN(k.reserveMargin) + '); storage cuts the hourly peak by ' + fmtN((k.peakReductionByStorage || 0) * 100) + '%.';
  return (k.relationshipsTested || 0) + ' relationships tested on ' + (k.economyDays || 0) + ' economy and ' + (k.hospitalDays || 0) + ' hospital records; strongest: ' + (k.strongestRelationship || 'none') + ' (r = ' + fmtN(k.strongestR) + ', p = ' + fmtN(k.strongestP) + ').';
}
export function briefJSON(G, id) {
  const st = studyOf(G, id); if (!st) return JSON.stringify({ error: 'no study' });
  const res = compute(G, st.spec), R = store(G);
  return JSON.stringify({ study: st, equations: EQUATIONS[st.spec.engine], limitations: LIMITS[st.spec.engine], results: res.key, series: res.series, sweeps: res.sweeps, bottlenecks: res.bottlenecks || undefined, ip: R.ip.find((a) => a.study === st.id) || null, naming: namingLineage(G, st.id), copyright: COPYRIGHT }, null, 2);
}
export function briefCSV(G, id) {
  const st = studyOf(G, id); if (!st) return '';
  const res = compute(G, st.spec), out = [];
  out.push('# ' + st.id + ' ' + st.spec.engine + ' seed ' + st.spec.seed + ' ' + COPYRIGHT);
  out.push('# time series'); out.push(csvRows((res.series || []).map((r) => (typeof r === 'object' ? r : { value: r }))));
  for (const [name, rows] of Object.entries(res.sweeps || {})) { out.push('# sweep ' + name); out.push(csvRows(rows)); }
  out.push('# summary'); out.push(csvRows(Object.entries(st.summary).map(([k, v]) => ({ quantity: k, value: Array.isArray(v) ? v.join('..') : v }))));
  return out.join('\n');
}
export function ipLedgerMarkdown(G) {
  const reg = ipRegistry(G), L = ['# IP Asset Registry \u2014 One Nation, Under, ME.', '', reg.owner, '', 'Generated ' + reg.generatedAt, '', '## Original in-world counterparts', '', '| Asset ID | Category | Original in-world name | Current name | Content hash |', '|---|---|---|---|---|'];
  for (const c of reg.counterparts) L.push('| ' + c.assetId + ' | ' + c.category + ' | ' + c.inWorldName + ' | ' + c.currentName + ' | ' + c.contentHash + ' |');
  L.push('', '## Discoveries and coined concepts', '', '| Asset ID | Study | Coined title | Current name | Classification | Author | Institution | Created | Content hash |', '|---|---|---|---|---|---|---|---|---|');
  for (const a of reg.discoveries) L.push('| ' + a.assetId + ' | ' + a.study + ' | ' + a.coinedTitle + ' | ' + a.currentName + ' | ' + a.classification + ' | ' + a.author + ' | ' + a.institution + ' | ' + a.createdAt + ' | ' + a.contentHash + ' |');
  L.push('', '## Naming lineage (uncoordinated citizen coinages and renames)', '');
  const all = [...reg.counterparts, ...reg.discoveries].filter((a) => a.lineage.length);
  if (!all.length) L.push('No citizen has coined or renamed an asset yet.');
  for (const a of all) { L.push('### ' + a.assetId + ' \u2014 ' + (a.inWorldName || a.coinedTitle)); for (const e of a.lineage) L.push('- #' + e.seq + ' ' + e.kind + ': "' + e.previous + '" -> "' + e.name + '" by ' + e.by + ', day ' + e.day + (e.reason ? ' \u2014 ' + e.reason : '')); L.push(''); }
  L.push('', 'Registry records are records of authorship and content, not legal determinations.', '', reg.owner, '');
  return L.join('\n');
}
export function ipLedgerCSV(G) {
  const reg = ipRegistry(G);
  return csvRows([
    ...reg.counterparts.map((c) => ({ assetId: c.assetId, kind: 'counterpart', category: c.category, name: c.inWorldName, currentName: c.currentName, classification: c.classification, contentHash: c.contentHash, createdAt: c.createdAt, copyright: c.copyright, aliases: c.lineage.map((e) => e.name).join(' | ') })),
    ...reg.discoveries.map((a) => ({ assetId: a.assetId, kind: 'discovery', category: a.study, name: a.coinedTitle, currentName: a.currentName, classification: a.classification, contentHash: a.contentHash, createdAt: a.createdAt, copyright: a.copyright, author: a.author, institution: a.institution, aliases: a.lineage.map((e) => e.name).join(' | ') })),
  ]);
}
function download(name, text, type) {
  if (typeof document === 'undefined') return { name, text };
  const b = new Blob([text], { type }), u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 1000);
  return { name, bytes: text.length };
}
export function exportStudy(G, id, format = 'md', dl = true) {
  const st = studyOf(G, id); if (!st) return null;
  const text = format === 'json' ? briefJSON(G, st.id) : format === 'csv' ? briefCSV(G, st.id) : briefMarkdown(G, st.id);
  const name = st.id + '-' + st.spec.engine + '.' + (format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'md');
  return dl ? { ...download(name, text, format === 'json' ? 'application/json' : 'text/plain'), text } : { name, text };
}
export function exportIP(G, format = 'md', dl = true) {
  const text = format === 'json' ? JSON.stringify(ipRegistry(G), null, 2) : format === 'csv' ? ipLedgerCSV(G) : ipLedgerMarkdown(G);
  const name = 'ONU-IP-Registry.' + (format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'md');
  return dl ? { ...download(name, text, 'text/plain'), text } : { name, text };
}

// ====================================================================== physical manifestation in the Academy hall
const LIVE = { G: null };
let plaqueGroup = null, plaqueSig = '';
async function refreshPlaques(G) {
  if (typeof document === 'undefined' || !G?.scene) return;
  try {
    const R = store(G), pub = R.studies.filter((s) => s.published).slice(-6);
    const sig = pub.map((s) => s.id + ':' + (currentName(G, s.id) || '')).join('|'); if (sig === plaqueSig && plaqueGroup) return;
    const THREE = await import('three');
    if (!plaqueGroup) { plaqueGroup = new THREE.Group(); plaqueGroup.name = 'realResearchPlaques'; G.scene.add(plaqueGroup); }
    for (const c of [...plaqueGroup.children]) { plaqueGroup.remove(c); c.geometry?.dispose?.(); c.material?.map?.dispose?.(); c.material?.dispose?.(); }
    plaqueSig = sig;
    // east wall of the Academy hall (x = -186), north and south of the doorway, clear of the shelves and tables
    const spots = [[4.3], [6.1], [7.9], [-4.3], [-6.1], [-7.9]];
    pub.forEach((s, i) => {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const c = cv.getContext('2d');
      c.fillStyle = '#efe4c6'; c.fillRect(0, 0, 512, 320); c.strokeStyle = '#8a6a2a'; c.lineWidth = 14; c.strokeRect(10, 10, 492, 300);
      c.fillStyle = '#3a2a12'; c.textAlign = 'center'; c.font = 'bold 30px Georgia, serif';
      const ip = R.ip.find((a) => a.study === s.id); const title = currentName(G, s.id) || (ip ? ip.coinedTitle.replace(/ \(RS-\d+\)/, '') : s.title);
      wrap(c, title, 256, 70, 450, 36);
      c.font = '22px Georgia, serif'; wrap(c, s.author.name + ' \u00b7 ' + s.author.institution, 256, 170, 450, 26);
      c.font = '20px Georgia, serif'; wrap(c, abstractSentence(s).slice(0, 120), 256, 215, 450, 24);
      c.fillStyle = '#7a1a22'; c.font = 'bold 20px Georgia, serif'; c.fillText('THE LAUREL ASSAY \u00b7 ' + s.id + ' \u00b7 rigor ' + s.review.rigorScore, 256, 295);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 1.36), new THREE.MeshStandardMaterial({ color: 0x6b4a22, roughness: 0.6 }));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      const z = spots[i][0], x = -186.32;
      back.position.set(x + 0.02, 2.95, z); face.position.set(x - 0.01, 2.95, z); face.rotation.y = -Math.PI / 2;
      back.userData.study = face.userData.study = s.id; plaqueGroup.add(back, face);
    });
    // one inspectable spot for the plaque wall
    if (G.director?.spots && pub.length && !G.director.spots.some((sp) => sp.kind === 'rrplaque')) G.director.spots.push({ kind: 'rrplaque', x: -187.6, y: 2.45, z: 6.1, r: 2.6, room: 'academy', label: 'Read the discovery plaques of the Republic Research Archive' });
  } catch (e) { console.warn('real research plaques', e); }
}
function wrap(c, text, x, y, maxW, lh) { const words = String(text).split(' '); let line = '', yy = y; for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t; } if (line) c.fillText(line, x, yy); }
export function plaqueSheet(G) {
  const R = store(G), pub = R.studies.filter((s) => s.published).slice(-6).reverse();
  G.ui.sheet((doc, done) => {
    doc.append(h('h2', null, 'The Republic Research Archive \u2014 discovery plaques'));
    if (!pub.length) doc.append(h('p', null, 'No study has yet passed replication and peer review.'));
    for (const s of pub) doc.append(h('div', { style: { borderLeft: '3px solid #c9a24a', padding: '6px 10px', margin: '8px 0' } }, h('b', null, (currentName(G, s.id) || s.title) + ' \u00b7 ' + s.id), h('div', null, s.author.name + ', ' + s.author.role + ' \u00b7 ' + s.author.institution), h('div', { style: { fontSize: '13px' } }, abstractSentence(s)), h('div', { style: { fontSize: '12px', opacity: 0.8 } }, 'Peer review: ' + s.review.verdict + ' \u00b7 rigor ' + s.review.rigorScore + '/100'), h('button', { class: 'btn small', onclick: () => exportStudy(G, s.id, 'md') }, 'Export brief (Markdown)')));
    doc.append(h('p', { class: 'note' }, 'Every figure on these plaques was computed, replicated and reviewed in the game. ' + COPYRIGHT));
  });
}

// ====================================================================== Phone: Research Archive app
import { el as h } from '../util.js';
export function researchView(G, b, again = () => {}) {
  const R = store(G); seedCounterparts(G);
  const btn = (t, fn) => h('button', { class: 'btn small', style: { margin: '2px' }, onclick: fn }, t);
  b.append(h('h3', null, 'Republic Research Archive'));
  b.append(h('p', { class: 'note', style: { fontSize: '12px' } }, 'Scientists, Academy fellows, academy graduates and hospital doctors begin their own studies from their specialty and what the republic is living through. Every result is computed, re-run by peer reviewers and reproducible from its seed.'));
  const people = researchers(G);
  b.append(h('div', { style: { fontSize: '12px', opacity: 0.85 } }, people.length + ' researchers on the rolls \u00b7 ' + R.studies.length + ' studies \u00b7 ' + R.studies.filter((s) => s.published).length + ' published'));
  const row = h('div', null);
  for (const [k, e] of Object.entries(ENGINES)) row.append(btn('Run: ' + k, () => { const who = people.find((p) => p.engine === k) || people[0] || { name: 'The Academy', role: 'Research desk', institution: 'The Academy' }; const st = runStudy(G, who, k); registerIP(G, st); groundLiterature(G, st).then(() => { registerIP(G, st); refreshPlaques(G); again(); }).catch(() => {}); refreshPlaques(G); again(); }));
  b.append(row);
  // real-life science input
  const ta = h('textarea', { rows: 3, placeholder: 'Paste a DOI, abstract, paper text, or JSON {"title":..., "doi":..., "abstract":..., "data":[[x,y],...]}', style: { width: '100%', boxSizing: 'border-box', fontSize: '12px' } });
  const msg = h('div', { class: 'note', style: { fontSize: '12px' } });
  b.append(h('h4', null, 'Feed in real-life science'), ta, h('div', null,
    btn('Add to pipeline', () => { const v = ta.value.trim(); if (!v) return; const e = ingestRealPaper(G, v); msg.textContent = 'Added: ' + (Array.isArray(e) ? e.length + ' records' : e.title); ta.value = ''; again(); }),
    btn('Fetch DOI live (CrossRef)', async () => { const v = ta.value.trim(); if (!v) return; msg.textContent = 'Fetching\u2026'; try { const e = await ingestDoiLive(G, v); msg.textContent = 'Added real record: ' + e.title; ta.value = ''; again(); } catch (err) { msg.textContent = 'Could not fetch (offline or unknown DOI): nothing was invented.'; } }),
    btn('Find literature for latest study', async () => { const st = R.studies[R.studies.length - 1]; if (!st) return; msg.textContent = 'Searching\u2026'; await groundLiterature(G, st); registerIP(G, st); msg.textContent = st.lit.note; again(); })), msg);
  if (R.ingested.length) { b.append(h('div', { style: { fontSize: '12px' } }, h('b', null, 'Real-science inputs: '))); for (const x of R.ingested.slice(-8).reverse()) b.append(h('div', { style: { fontSize: '12px' } }, '\u2022 ' + x.title + (x.doi ? ' (doi:' + x.doi + ')' : '') + (x.dataStats ? ' \u00b7 dataset, ' + Object.keys(x.dataStats.columns).length + ' numeric columns' : '') + ' \u2014 ' + x.source)); }
  // studies
  b.append(h('h4', null, 'Studies'));
  if (!R.studies.length) b.append(h('p', { class: 'note' }, 'No study yet. The researchers begin on their own as the days pass.'));
  for (const s of [...R.studies].reverse()) {
    const ip = R.ip.find((a) => a.study === s.id);
    const card = h('div', { style: { border: '1px solid rgba(201,162,74,.35)', borderRadius: '8px', padding: '6px 8px', margin: '6px 0', fontSize: '12px' } },
      h('div', null, h('b', null, s.id + ' \u00b7 ' + (currentName(G, s.id) || s.title))),
      h('div', null, s.author.name + ', ' + s.author.role + ' \u00b7 ' + s.author.institution + ' \u00b7 day ' + s.day),
      h('div', { style: { fontStyle: 'italic' } }, s.question),
      h('div', null, abstractSentence(s)),
      h('div', null, 'Peer review: ' + s.review.verdict + ' \u00b7 rigor ' + s.review.rigorScore + '/100 \u00b7 ' + (s.published ? 'published, Laurel Assay seal' : 'not published') + ' \u00b7 literature: ' + (s.lit?.status || 'n/a')),
      ip ? h('div', { style: { opacity: 0.8 } }, ip.assetId + ' \u00b7 ' + (currentName(G, ip.assetId) || ip.coinedTitle) + ' \u00b7 ' + ip.classification) : '',
      h('div', null, btn('Brief .md', () => exportStudy(G, s.id, 'md')), btn('JSON', () => exportStudy(G, s.id, 'json')), btn('CSV', () => exportStudy(G, s.id, 'csv')),
        btn('Read', () => G.ui.sheet((doc) => { doc.append(h('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '12px' } }, briefMarkdown(G, s.id))); }))));
    b.append(card);
  }
  // IP registry
  const reg = ipRegistry(G);
  b.append(h('h4', null, 'IP Asset Registry'), h('div', { style: { fontSize: '12px' } }, reg.owner + ' \u00b7 ' + reg.counterparts.length + ' in-world counterparts \u00b7 ' + reg.discoveries.length + ' discoveries \u00b7 ' + reg.namingEvents + ' citizen naming events'));
  b.append(h('div', null, btn('IP ledger .md', () => exportIP(G, 'md')), btn('IP ledger JSON', () => exportIP(G, 'json')), btn('IP ledger CSV', () => exportIP(G, 'csv'))));
  for (const c of reg.counterparts) b.append(h('div', { style: { fontSize: '12px' } }, '\u2022 ' + c.category + ' \u2192 ' + c.inWorldName + (c.currentName !== c.inWorldName ? ' (now called "' + c.currentName + '")' : '') + ' \u00b7 ' + c.assetId));
  const named = [...reg.counterparts, ...reg.discoveries].filter((a) => a.lineage.length);
  if (named.length) { b.append(h('div', { style: { fontSize: '12px', marginTop: '4px' } }, h('b', null, 'Naming lineage'))); for (const a of named) for (const e of a.lineage) b.append(h('div', { style: { fontSize: '12px' } }, '\u2022 ' + e.previous + ' \u2192 ' + e.name + ' \u2014 ' + e.by + ', day ' + e.day)); }
  b.append(h('p', { class: 'note', style: { fontSize: '11px' } }, COPYRIGHT));
}

// ====================================================================== start
export function startRealResearch(G) {
  LIVE.G = G; store(G); seedCounterparts(G);
  const dayTurn = () => { try { dailyInquiry(G); emergentNaming(G); refreshPlaques(G); } catch (e) { console.warn('real research', e); } };
  bus.on('newday', dayTurn);
  if (G.director?.use && !G.director.__rrWrapped) { const orig = G.director.use.bind(G.director); G.director.use = (sp, ...a) => (sp?.kind === 'rrplaque' ? plaqueSheet(G) : orig(sp, ...a)); G.director.__rrWrapped = true; }
  setTimeout(() => { dayTurn(); refreshPlaques(G); }, 1500);
  const api = G.realResearch = {
    version: VERSION, engines: Object.keys(ENGINES), researchers: () => researchers(G), observe: () => observe(G),
    run: (engine, who) => { const ppl = researchers(G); const w = who ? (ppl.find((p) => p.name === who) || { name: String(who), role: 'Researcher', institution: 'The Academy' }) : (ppl.find((p) => p.engine === engine) || ppl[0]); const st = runStudy(G, w, engine); registerIP(G, st); refreshPlaques(G); return st; },
    inquire: () => dailyInquiry(G, true), studies: () => store(G).studies.slice(), compute: (spec) => compute(G, spec), stats,
    review: (id) => studyOf(G, id)?.review || null, brief: (id) => briefMarkdown(G, id), json: (id) => briefJSON(G, id), csv: (id) => briefCSV(G, id), export: (id, fmt, dl = true) => exportStudy(G, id, fmt, dl),
    ingestRealPaper: (input) => ingestRealPaper(G, input), ingestDoiLive: (doi) => ingestDoiLive(G, doi), literature: (id) => groundLiterature(G, studyOf(G, id)), fetchOpenAlex, fetchCrossRef,
    ipRegistry: () => ipRegistry(G), exportIP: (fmt, dl = true) => exportIP(G, fmt, dl), coinOrRenameAsset: (citizen, targetId, name, reason) => coinOrRenameAsset(citizen, targetId, name, reason, G),
    namingLineage: (id) => namingLineage(G, id), emergentNaming: () => emergentNaming(G), targets: () => assetTargets(G), saveFootprint: () => JSON.stringify(G.career.s.realResearch || {}).length, refreshPlaques: () => refreshPlaques(G),
    plaques: () => plaqueGroup ? plaqueGroup.children.length / 2 : 0,
  };
  if (typeof window !== 'undefined') { window.__onu = window.__onu || G; window.__onu.realResearch = api; }
  return api;
}
