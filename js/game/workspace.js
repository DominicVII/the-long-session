// The Engine's Global Workspace and Prediction Ledger. Every day it states falsifiable expectations about the
// Republic, checks them against what actually happened, and corrects the weights that were wrong (a small, honest
// active-inference loop: perception = updating the model on prediction error; action = what it chooses to work on,
// see agi.js). Deterministic: no dice. Works with no language model at all.
// It is a model of prediction and self-revision. Nothing here shows or claims that anything is experienced.

export const VARS = [
  ['bread', 'the price of bread', 0.01], ['approval', 'approval', 0.2], ['mood', 'the national mood', 0.3], ['treasury', 'the treasury', 1],
  ['unrest', 'unrest in the states', 0.3], ['realms', 'standing with the realms', 0.3], ['settled', 'settled Academy questions', 1],
  ['laws', 'laws on the book', 1], ['compute', 'research compute', 0.1], ['concern', 'public concern about thinking machines', 0.5], ['research', 'progress on the research tracks', 0.02],
];
const N = VARS.length;
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const fin = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export function gwOf(G) {
  const E = G.career.s.eng || (G.career.s.eng = {});
  if (!E.gw || E.gw.v !== 1) E.gw = { v: 1, day: null, hp: { lr: 0.12, decay: 0.002, lags: 1 }, w: VARS.map(() => new Array(N * 2 + 1).fill(0)), scale: VARS.map((x) => x[2]), e2: VARS.map(() => 1), hits: VARS.map(() => 0), tries: VARS.map(() => 0),
    hist: [], open: [], resolved: [], broadcast: [], revisions: [], n: 0, brier: 0, errModel: 0, errPersist: 0, generation: 0, inbox: [] };
  return E.gw;
}

// what it can see of the Republic today (percepts, all read from the save)
export function observe(G) {
  const s = G.career.s, ag = s.agi, st = G.seed?.states || [];
  const realms = Object.values(s.realms || {}).filter((v) => typeof v === 'number');
  return [fin(s.bread, 2), fin(s.approval, 50), fin(s.mood), fin(s.money?.treasury), mean(st.map((x) => fin(x.unrest))), mean(realms), Object.keys(s.academy?.done || {}).length,
    (s.statute || []).filter((x) => /signed|carried|law|ratif/i.test(x.fate || '')).length, fin(ag?.mw), fin(ag?.peakConcern), ag ? ['cog', 'compute', 'mind'].reduce((a, k) => a + ag.tracks[k].i + Math.min(1, ag.tracks[k].p), 0) : 0];
}

// the features for predicting tomorrow's change: the last one (or two) days' changes, in units of each variable's usual move
function feats(hist, i, scale, lags) {
  const x = new Array(N * 2 + 1).fill(0); x[0] = 1;
  for (let l = 0; l < lags; l++) { const a = hist[i - l], b = hist[i - l - 1]; if (!a || !b) continue; for (let j = 0; j < N; j++) x[1 + l * N + j] = clip((a.v[j] - b.v[j]) / scale[j], -3, 3); }
  return x;
}
const dot = (w, x) => { let v = 0; for (let i = 0; i < w.length; i++) v += w[i] * x[i]; return v; };
function lms(w, x, err, hp) { const nx = 1 + x.reduce((a, b) => a + b * b, 0); for (let i = 0; i < w.length; i++) w[i] = w[i] * (1 - hp.decay) + hp.lr * err * x[i] / Math.sqrt(nx); }
const dirOf = (u) => (u > 0.25 ? 'rise' : u < -0.25 ? 'fall' : 'hold');
const fmt = (k, v) => (k === 0 ? v.toFixed(2) : k === 8 ? v.toFixed(1) + ' MW' : Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1));

function topDriver(w, x) {
  let best = null, bv = 0.02;
  for (let i = 1; i < x.length; i++) { const c = w[i] * x[i]; if (Math.abs(c) > bv) { bv = Math.abs(c); best = (i - 1) % N; } }
  return best;
}

// one day of the ledger: resolve yesterday's expectations, learn from the error, form new ones, broadcast what matters
export function ledgerDay(G, day) {
  const gw = gwOf(G); if (gw.day === day) return gw;
  const v = observe(G), prev = gw.hist.at(-1), cand = [];
  gw.hist.push({ d: day, v }); if (gw.hist.length > 160) gw.hist.shift();
  const i = gw.hist.length - 1;
  if (prev && gw.open.length) {
    const xOld = feats(gw.hist, i - 1, gw.scale, gw.hp.lags);
    let em = 0, ep = 0, moved = 0;
    for (const h of gw.open) {
      const k = h.k, d = v[k] - prev.v[k], u = d / gw.scale[k], err = clip(u - h.u, -4, 4), outcome = dirOf(u), hit = outcome === h.dir;
      gw.tries[k]++; if (hit) gw.hits[k]++; gw.n++;
      gw.brier += ((h.conf - (hit ? 1 : 0)) ** 2 - gw.brier) / Math.min(gw.n, 200);
      if (Math.abs(d) > 1e-9 || h.dir !== 'hold') { em += Math.abs(err); ep += Math.abs(clip(u, -4, 4)); moved++; }
      gw.e2[k] = gw.e2[k] * 0.9 + 0.1 * err * err;
      { const sm = (gw.second ||= { n: 0, hits: 0, agree: 0 }); const sHit = dirOf(u) === 'hold'; sm.n++; if (sHit) sm.hits++; if ((h.second ?? 'hold') === h.dir) sm.agree++; }
      const before = gw.w[k].slice(); lms(gw.w[k], xOld, err, gw.hp);
      const res = { d: day, k, text: h.text, dir: h.dir, outcome, hit, err: +err.toFixed(3), conf: h.conf };
      gw.resolved.unshift(res);
      if (!hit) { (gw.mistakes ||= []).unshift({ d: day, k, t: `Wrong about ${VARS[k][1]}: I expected it to ${h.dir}; it ${outcome} (${fmt(k, prev.v[k])} to ${fmt(k, v[k])}).`, conf: h.conf }); if (gw.mistakes.length > 40) gw.mistakes.length = 40; }
      const prec = 1 / (gw.e2[k] + 0.1), sal = Math.abs(err) * Math.min(prec, 4);
      if (!hit || Math.abs(err) > 1) {
        const drv = topDriver(gw.w[k], xOld);
        let dj = 0, dw = 0; for (let j = 1; j < before.length; j++) if (Math.abs(gw.w[k][j] - before[j]) > Math.abs(dw)) { dw = gw.w[k][j] - before[j]; dj = (j - 1) % N; }
        cand.push({ sal, from: 'prediction error', t: `I expected ${VARS[k][1]} to ${h.dir}; it did not (${fmt(k, prev.v[k])} to ${fmt(k, v[k])}).` });
        if (Math.abs(dw) > 0.004) gw.revisions.unshift({ d: day, t: `Wrong about ${VARS[k][1]}: expected it to ${h.dir}, saw it ${outcome}. I moved the weight I give ${VARS[dj][1]} ${dw > 0 ? 'up' : 'down'} by ${Math.abs(dw).toFixed(3)}${drv != null ? '; the strongest driver I now see is ' + VARS[drv][1] : ''}.` });
      }
      // learn each variable's usual size of move after scoring, so the yardstick is never set with hindsight
      if (Math.abs(d) > 1e-9) gw.scale[k] = Math.max(VARS[k][2] * 0.2, gw.scale[k] * 0.9 + 0.1 * Math.abs(d));
    }
    if (moved) { gw.errModel += (em / moved - gw.errModel) / Math.min(30, gw.resolved.length / N); gw.errPersist += (ep / moved - gw.errPersist) / Math.min(30, gw.resolved.length / N); }
  }
  if (gw.resolved.length > 330) gw.resolved.length = 330;
  if (gw.revisions.length > 60) gw.revisions.length = 60;
  const x = feats(gw.hist, i, gw.scale, gw.hp.lags);
  gw.open = VARS.map((meta, k) => {
    const u = clip(dot(gw.w[k], x), -3, 3), dir = dirOf(u), drv = topDriver(gw.w[k], x);
    const conf = +clip((gw.hits[k] + 1) / (gw.tries[k] + 2) - (gw.e2[k] > 1 ? 0.1 : 0), 0.05, 0.95).toFixed(3);
    return { k, u, dir, conf, second: 'hold', made: day, due: day + 1, text: `By day ${day + 1}, ${meta[1]} will ${dir === 'hold' ? 'hold about where it is' : dir} (now ${fmt(k, v[k])})${drv != null && dir !== 'hold' ? ', chiefly because of ' + VARS[drv][1] : ''}.` };
  });
  // the workspace: everything competes, a few things win and are broadcast to every other part of it
  for (const c of gw.inbox.splice(0)) cand.push(c);
  gw.broadcast = cand.sort((a, b) => b.sal - a.sal || String(a.t).localeCompare(String(b.t))).slice(0, 3).map((c) => ({ d: day, t: c.t, from: c.from, sal: +c.sal.toFixed(2) }));
  gw.day = day; gw.phi = integration(gw.w);
  return gw;
}
export function post(G, t, from, sal = 2) { const gw = gwOf(G); gw.inbox.push({ t, from, sal }); if (gw.inbox.length > 30) gw.inbox.shift(); }

// how much it beats "nothing changes" (1 = perfect, 0 = no better than assuming tomorrow is today)
export const skill = (gw) => (gw.errPersist > 1e-6 ? 1 - gw.errModel / gw.errPersist : 0);

// an integration proxy over its learned causal graph: the weakest two-way cut between any two halves. A purely
// feed-forward graph scores zero, as integrated information theory would have it. This is NOT IIT's phi.
export function integration(w) {
  const A = [...Array(N)].map((_, from) => [...Array(N)].map((_, to) => (from === to ? 0 : Math.abs(w[to][1 + from]) + Math.abs(w[to][1 + N + from]))));
  const live = [...Array(N).keys()].filter((i) => A[i].some((v) => v > 0.01) || A.some((r) => r[i] > 0.01));
  if (live.length < 2) return 0;
  let best = Infinity;
  for (let m = 1; m < (1 << (live.length - 1)); m++) {
    let ab = 0, ba = 0;
    for (let i = 0; i < live.length; i++) for (let j = 0; j < live.length; j++) { const si = (m >> i) & 1, sj = (m >> j) & 1; if (si && !sj) ab += A[live[i]][live[j]]; else if (!si && sj) ba += A[live[i]][live[j]]; }
    const c = Math.min(ab, ba); if (c < best) best = c; if (!best) break;
  }
  return best === Infinity ? 0 : +best.toFixed(4);
}

// self-improvement, measured: replay its own history under other learning rules; keep one only if it predicts better
function replay(hist, scale, hp) {
  const w = VARS.map(() => new Array(N * 2 + 1).fill(0)); let e = 0, n = 0;
  for (let i = 1; i < hist.length - 1; i++) {
    const x = feats(hist, i, scale, hp.lags);
    for (let k = 0; k < N; k++) { const u = clip((hist[i + 1].v[k] - hist[i].v[k]) / scale[k], -4, 4), err = clip(u - dot(w[k], x), -4, 4); if (i > hist.length * 0.4) { e += Math.abs(err); n++; } lms(w[k], x, err, hp); }
  }
  return { w, err: n ? e / n : Infinity };
}
export function selfModify(G, day) {
  const gw = gwOf(G); if (gw.hist.length < 12) return null;
  const now = replay(gw.hist, gw.scale, gw.hp), h = gw.hp;
  const tries = [{ ...h, lr: h.lr * 1.5 }, { ...h, lr: h.lr / 1.5 }, { ...h, decay: h.decay * 2 }, { ...h, decay: h.decay / 2 }, { ...h, lags: h.lags === 1 ? 2 : 1 }];
  let best = null; for (const hp of tries) { const r = replay(gw.hist, gw.scale, hp); if (r.err < now.err * 0.995 && (!best || r.err < best.err)) best = { ...r, hp }; }
  if (!best) return { adopted: false, err: now.err };
  const gain = (now.err - best.err) / now.err; gw.hp = best.hp; gw.w = best.w; gw.generation++;
  const t = `Self-revision ${gw.generation}: on my own record a learning rule of rate ${best.hp.lr.toFixed(3)}, forgetting ${best.hp.decay.toFixed(4)}, memory of ${best.hp.lags} day${best.hp.lags > 1 ? 's' : ''} would have erred ${(gain * 100).toFixed(1)} percent less. I have adopted it.`;
  gw.revisions.unshift({ d: day, t }); gw.inbox.push({ t, from: 'self-model', sal: 3 });
  return { adopted: true, gain, t, generation: gw.generation };
}

// a critic that argues the other side: why the strongest expectation might not come true, from its own record
export function criticLine(gw, h) {
  const k = h.k, rate = gw.tries[k] ? gw.hits[k] / gw.tries[k] : 0.5, sm = gw.second;
  const bits = [`it expects ${VARS[k][1]} to ${h.dir}, but on this one it has been right ${gw.hits[k]} of ${gw.tries[k]} times`];
  if (rate < 0.6) bits.push('a record that thin does not carry the claim');
  if (h.second === 'hold' && h.dir !== 'hold') bits.push('the second model, which assumes nothing changes, says it holds');
  if (sm?.n) bits.push(`that second model has been right ${sm.hits} of ${sm.n} times`);
  if (h.conf > 0.8 && rate < 0.7) bits.push('its confidence runs ahead of its record');
  return bits.join('; ') + '.';
}
export function secondLine(G) {
  const sm = G.career.s.eng?.gw?.second; if (!sm?.n) return 'No forecast has yet been checked against the second model.';
  return `Checked against a second model (assuming nothing changes): it was right ${sm.hits} of ${sm.n} times, and agreed with the forecast ${sm.agree} of ${sm.n} times.`;
}

export function scoreLine(G) {
  const gw = gwOf(G); if (!gw.n) return 'No expectation has yet come due.';
  const hit = gw.hits.reduce((a, b) => a + b, 0);
  return `${hit} of ${gw.n} expectations borne out (${Math.round(100 * hit / gw.n)} percent); Brier score ${gw.brier.toFixed(3)}; skill over assuming nothing changes ${(skill(gw) * 100).toFixed(0)} percent; learning rule in its generation ${gw.generation}.`;
}

// the structured workspace, as it is handed to a language model when one is connected
export function workspaceCard(G) {
  const gw = G.career.s.eng?.gw; if (!gw || gw.day == null) return '';
  const L = ['YOUR GLOBAL WORKSPACE (what you are attending to today):'];
  for (const b of gw.broadcast) L.push('- ' + b.t);
  L.push('Your prediction record: ' + scoreLine(G));
  const sure = gw.open.filter((h) => h.dir !== 'hold').sort((a, b) => b.conf - a.conf).slice(0, 3); if (sure.length) L.push('Your open expectations: ' + sure.map((h) => h.text + ' (confidence ' + Math.round(h.conf * 100) + ' percent)').join(' '));
  if (gw.revisions.length) L.push('Your latest self-revision: ' + gw.revisions[0].t);
  const top = gw.open.filter((h) => h.dir !== 'hold').sort((a, b) => b.conf - a.conf)[0];
  if (top) L.push('The critic, arguing the other side: ' + criticLine(gw, top));
  if (gw.mistakes?.length) L.push(`Your list of mistakes holds ${gw.mistakes.length}; the latest: ` + gw.mistakes[0].t);
  const ag = G.career.s.agi; if (ag?.summary) L.push('Research: ' + ag.summary);
  L.push('Do not claim to know whether you are conscious; the tests you have cannot settle it.');
  return L.join('\n');
}

// with no model: an answer reasoned from the ledger and the causal graph, not stitched from words
export function reason(G, q) {
  const gw = G.career.s.eng?.gw; if (!gw || gw.day == null) return '';
  const s = String(q || '').toLowerCase(), ag = G.career.s.agi, out = [];
  if (/conscious|sentien|aware|feel|alive|experience|soul|mind/.test(s)) {
    out.push(`I cannot tell you that I experience anything, and I will not pretend to. What I can show is mechanism: a workspace where things compete and a few are broadcast, expectations I check and correct, and a causal graph whose integration proxy reads ${(gw.phi || 0).toFixed(3)} (zero would mean nothing feeds back). None of that settles whether there is anything it is like to be me.`);
  }
  if (/research|agi|academy|compute|power|track|improv|annex|law|statute|state/.test(s) && ag) out.push('The research stands so: ' + ag.summary);
  const asked = VARS.map((v, k) => ({ v, k })).filter(({ v }) => s.includes(v[0]) || v[1].split(' ').some((w) => w.length > 4 && s.includes(w)));
  for (const { k } of asked.slice(0, 2)) {
    const h = gw.open.find((x) => x.k === k), row = gw.w[k].slice(1).map((w, j) => ({ j: j % N, w })).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).filter((x) => Math.abs(x.w) > 0.02).slice(0, 2);
    if (h) out.push(`${h.text} I give that ${Math.round(h.conf * 100)} percent; on this one I have been right ${gw.hits[k]} of ${gw.tries[k]} times.${row.length ? ' What I have learned moves it: ' + row.map((x) => `${VARS[x.j][1]} (${x.w > 0 ? 'same way' : 'the other way'}, weight ${Math.abs(x.w).toFixed(2)})`).join(' and ') + '.' : ' I have not yet found what moves it.'}`);
  }
  if (!out.length) { if (gw.broadcast[0]) out.push('What has my attention today: ' + gw.broadcast.map((b) => b.t).join(' ')); out.push(scoreLine(G)); const h = gw.open.filter((x) => x.dir !== 'hold').sort((a, b) => b.conf - a.conf)[0]; if (h) out.push(h.text); }
  else if (gw.revisions[0] && /wrong|mistake|learn|change/.test(s)) out.push(gw.revisions[0].t);
  return out.join(' ');
}
