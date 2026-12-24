// Two tiers of mind, after the mixture-of-models idea in Light Society (Guan et al.): everyone keeps the small fast
// net they already had; the few at the focus of things (the Academy's fellows, the Engine's keepers, people you have
// been dealing with, and more as research compute allows) also run a recurrent loop. Each predicts what its own net
// will do, checks itself, keeps a model of what it is attending to, and turns its days into beliefs overnight.
import { clamp, hashStr } from '../util.js';
import { fellows } from './academy.js';

const SENSES = ['how my friends lean', 'my own body', 'the country\u2019s mood', 'my temper', 'the bill before the House', 'what was said to me', 'my creed', 'what I was thinking', 'how the day is going', 'how turned inward I am', 'how set I am', 'the party line', 'my vote', 'the hour'];
const OUT = 6;
const list = (G) => { const s = G.career.s; return (s.focal ||= { v: 1, checks: 0, ids: [], day: null }); };

// who is at the focus today: the standing set, then the recently engaged, as many more as the research racks can carry
export function focalSet(G) {
  const out = new Map(), add = (p) => { if (p && p.id != null && !out.has(p.id)) out.set(p.id, p); };
  for (const n of fellows(G)) add(n.p);
  for (const n of G.cast?.list || []) if (/Vermeulen|Brakke/.test(n.name || n.p?.name || '')) add(n.p);
  const day = G.career.s.day, extra = 12 + Math.floor((G.career.s.agi?.mw || 0) * 8);   // more compute, more full minds: the only limit is what is built
  const recent = Object.entries(G.career.s.minds || {}).filter(([, m]) => (m.experiences?.[0]?.day ?? -1) >= day - 1 && /answered|said|told|asked|spoke/i.test(m.experiences[0].t || ''))
    .sort(([a], [b]) => String(a).localeCompare(String(b))).slice(0, extra);
  for (const [id] of recent) { const p = G.career.person(+id) || G.career.person(id); add(p); }
  return [...out.values()];
}

const fresh = () => ({ a: new Array(OUT).fill(1), c: new Array(OUT).fill(0), last: null, err: 0.5, n: 0, attend: null, schema: '', beliefs: [], read: 0 });

// one turn of the loop for one mind
export function focalStep(minds, p) {
  const m = minds.of(p), F = (m.focal ||= fresh()), brain = m.brain, x = minds.features(p, null), { h, y } = minds.forward(brain, x);
  if (F.last) {
    let e = 0;
    for (let i = 0; i < OUT; i++) { const pred = clamp(F.a[i] * F.last[i] + F.c[i], -1, 1), d = y[i] - pred; e += Math.abs(d); F.a[i] = clamp(F.a[i] + 0.1 * d * F.last[i], -2, 2); F.c[i] = clamp(F.c[i] + 0.1 * d, -1, 1); }
    e /= OUT; F.err = +(F.err * 0.85 + e * 0.15).toFixed(4); F.n++;
    // recurrence: surprise at itself turns it inward, and that is an input to the next turn
    brain.self[2] = clamp(brain.self[2] + clamp(e - F.err, -0.5, 0.5) * 0.12, 0, 1);
  }
  F.last = y.map((v) => +v.toFixed(5));
  // attention schema: which input its outputs are most sensitive to right now, and a plain model of that
  let best = 0, bv = -1;
  for (let j = 0; j < x.length; j++) { let g = 0; for (let i = 0; i < OUT; i++) { let v = 0; for (let k = 0; k < h.length; k++) v += brain.w2[i][k] * (1 - h[k] * h[k]) * brain.w1[k][j]; g += Math.abs(v * (1 - y[i] * y[i])); } g *= Math.abs(x[j]); if (g > bv) { bv = g; best = j; } }
  if (F.attend !== best) { F.attend = best; F.schema = 'I notice my attention has gone to ' + (SENSES[best] || 'something') + '.'; }
  return F;
}

// overnight: episodes become beliefs, and a fellow reads the latest result from the next table
export function consolidate(minds, p) {
  const G = minds.G, m = minds.of(p), F = (m.focal ||= fresh()), day = minds.s.day;
  const count = new Map();
  for (const e of (m.experiences || []).slice(0, 20)) for (const w of new Set(String(e.t).toLowerCase().match(/[a-z]{6,}/g) || [])) count.set(w, (count.get(w) || 0) + 1);
  const theme = [...count].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (theme && !F.beliefs.some((b) => b.k === theme[0])) { F.beliefs.unshift({ k: theme[0], d: day, t: `\u201c${theme[0][0].toUpperCase() + theme[0].slice(1)}\u201d keeps coming back to me; it matters more than I said.` }); if (F.beliefs.length > 8) F.beliefs.length = 8; }
  const paper = G.career.s.academy?.log?.[0];
  if (paper && F.lastPaper !== paper.id && hashStr(p.id + ':' + paper.id) % 3 === 0) { F.lastPaper = paper.id; F.read++; minds.remember(p, 'thought', `I read the Academy\u2019s result on ${String(paper.name).toLowerCase()}.`); }
  if (F.beliefs[0]?.d === day) minds.remember(p, 'thought', F.beliefs[0].t);
  else if (F.n && F.schema) m.brain.inner = F.schema + (F.err < 0.08 ? ' I knew I would.' : ' I did not see that coming from myself.');
}

export function focalHour(minds, hour) {
  const G = minds.G, S = list(G), day = minds.s.day;
  if (S.day !== day || !minds._focal) { S.day = day; minds._focal = focalSet(G); S.ids = minds._focal.map((p) => p.id); }
  for (const p of minds._focal) { try { const before = minds.of(p).focal?.n || 0; const F = focalStep(minds, p); if (F.n > before) S.checks++; if (hour % 24 === 22) consolidate(minds, p); } catch (e) { console.warn('focal mind', p.id, e); } }
  if (G.career.s.agi) G.career.s.agi.focalChecks = S.checks;
}
