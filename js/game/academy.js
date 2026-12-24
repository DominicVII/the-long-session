// The Academy: what the Republic is working out. Twelve fields work their nearest open questions every day with the
// people, the instruments and the money they have; each answer waits for the ones before it. When the named questions
// run out, new ones arise without end: real open problems once their foundations are settled, anomalies in the
// instruments (most are errors, some are new physics), and syntheses of two settled results. The Engine works the
// frontier too. Ported from the original game's inq* and inqGen*, as a place of its own.
import { el, bus, clamp, rng } from '../util.js';
import { FIELDS, NODES, OPEN } from './academydata.js';
import { engineOf } from './engine.js';
import { agiView } from './agi.js';
import { randomLook } from '../actors/rig.js';
import { CALC, byId as calcById, run as benchRun, summary as benchSummary, STATUS, METHOD } from './bench.js';

// hooks the research layer fills in: notes as work goes on, the Engine's own questions, what a settled one shows
export const hooks = { progress: null, settled: null, gen: null, dossier: null };
export const node = (id) => BY[id];
export const allNodes = () => Object.values(BY);
const BY = {}; for (const n of NODES) BY[n[0]] = { id: n[0], f: n[1], name: n[2], k: n[3], needs: n[4], effort: n[5], blurb: n[6], q: n[7] };
const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pickR = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;
const first = (t) => String(t).split(/(?<=[.!?])\s/)[0];
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

export function store(G) {
  const s = G.career.s;
  if (s.academy?.v === 1) { for (const n of s.academy.gen) BY[n.id] = n; return s.academy; }
  const A = s.academy = { v: 1, done: {}, prog: {}, fund: {}, log: [], gen: [], genN: 0, genGone: 0, first: s.day };
  // a Republic already under way: the years before this day have happened
  const D = Math.max(0, Math.min(s.day - 1, 400)); for (let d = 0; d < D; d++) step(G, true, d + 1);
  return A;
}
const isDone = (A, id) => !!A.done[id];
const ready = (A, n) => n.needs.every((x) => !BY[x] || A.done[x]);
export function frontier(G, f) {
  const A = store(G);
  const base = NODES.map((n) => BY[n[0]]).filter((n) => (!f || n.f === f) && !A.done[n.id] && ready(A, n));
  const extra = A.gen.filter((n) => (!f || n.f === f) && !A.done[n.id] && ready(A, n));
  return base.concat(extra).sort((a, b) => a.effort - b.effort);
}
// who works in each field: the Republic's universities and workshops, most of whom you never meet, and the people you do
export function fieldOf(p) {
  const ks = Object.keys(FIELDS), id = p?.id ?? p?.name ?? 'x';
  const pool = p?.kind === 'member' ? ['soc', 'soc', 'soc', 'phil', 'phil', 'math', 'anth', 'arts', 'phys', 'bio'] : p?.kind === 'press' ? ['arts', 'soc', 'anth', 'phil', 'earth'] : ks;
  return p?.field || pool[hash('fld:' + id) % pool.length];
}
function counts(G) {
  const c = {}; for (const k of Object.keys(FIELDS)) c[k] = 14;
  for (const p of G.seed.people || []) c[fieldOf(p)] += 1 / 3;
  for (const k of Object.keys(c)) c[k] = Math.round(c[k]);
  return c;
}
function engPow(G) { try { const E = engineOf(G); return { E, p: E.p || 0, st: E.p >= 80 ? 5 : E.p >= 60 ? 4 : E.p >= 40 ? 3 : E.p >= 20 ? 2 : 1 }; } catch (e) { return { E: null, p: 0, st: 0 }; } }

// one day of the world asking questions
export function step(G, silent = false, dayNo = null) {
  const A = G.career.s.academy, s = G.career.s, C = counts(G), { E, p, st } = engPow(G), nDone = Object.keys(A.done).length, accel = 1 + 0.004 * nDone;
  for (const f of Object.keys(FIELDS)) {
    const fu = !silent && A.fund[f] && s.day <= A.fund[f].until ? A.fund[f].lvl : 0;
    const P = (1 + Math.pow(C[f], 0.75)) * (0.6 + fu) * (1 + (E ? 0.1 * st : 0)) * accel * ((f === 'cs' || f === 'eng') && E ? 1 + 2 * Math.log1p(p / 45) / Math.log(3) : 1);   // machines help build the next machines
    frontier(G, f).slice(0, 2).forEach((n, i) => {
      A.prog[n.id] = (A.prog[n.id] || 0) + P * (i ? 0.45 : 1) * 0.05 / Math.pow(n.effort, 1.05);
      try { hooks.progress?.(G, n, A.prog[n.id], 'field', silent, dayNo); } catch (e) { }
      if (A.prog[n.id] >= 1) { A.done[n.id] = silent ? (dayNo || 1) : s.day; delete A.prog[n.id]; discovered(G, n, silent); }
    });
  }
  // the Engine works the open frontier too, in proportion to what it can do, and without a ceiling
  // it grows with what it can do, and what it can do grows with what is found
  if (E && st >= 2) { const raw = (p / 40) * (st / 5) * 0.03 * (1 + Math.log10(1 + p / 100)), pw = raw <= 0.6 ? raw : 0.6 * (1 + Math.log(raw / 0.6));   /* diminishing returns, no ceiling */ A.gen.filter((n) => !A.done[n.id] && ready(A, n)).sort((a, b) => (b.beyond ? 1 : 0) - (a.beyond ? 1 : 0)).slice(0, 4 + Math.min(4, Math.floor(p / 150))).forEach((n) => { A.prog[n.id] = (A.prog[n.id] || 0) + pw / Math.pow(n.effort, 0.9); try { hooks.progress?.(G, n, A.prog[n.id], 'engine', silent, dayNo); } catch (e) { } if (A.prog[n.id] >= 1) { A.done[n.id] = silent ? (dayNo || 1) : s.day; delete A.prog[n.id]; discovered(G, n, silent); } }); }
  genDay(G, silent ? (dayNo || 1) : s.day);
}

// leads: what a colloquium turns up that nobody was looking for. Bold or small, every one is tested; most do not survive
const LEADS = {
  phys: [['A tear in spacetime', 'A region where the metric itself fails: does space have an edge we can reach?'], ['A fifth force', 'A residue in the orbits that no known force explains'], ['Time running unevenly in the lab', 'Two clocks a metre apart drift more than gravity allows'], ['Light that arrives early', 'A pulse through cold gas that seems to outrun itself'], ['A particle nobody predicted', 'A bump in the spectrum at an energy no theory names']],
  math: [['A proof the House voting rules must cycle', 'Can any fair rule for three or more choices avoid it?'], ['A new kind of number', 'A system where multiplication does not commute and nothing breaks'], ['The shape of all possible knots', 'Is there a list, and does it end?']],
  chem: [['A metal that remembers', 'An alloy that returns to its cast shape when warmed'], ['A salt that conducts like copper', 'Room-temperature conduction without loss, in a crystal from the river clay'], ['Water that will not freeze', 'A thin film on glass stays liquid far below zero']],
  bio: [['A cell that does not age', 'A line from the river mud that has divided for two years without slowing'], ['Memory in a plant', 'A vine that closes faster the second time it is touched'], ['A sickness that spreads by sound', 'Probably not. But the pattern of cases follows the bells']],
  earth: [['A second river under the first', 'The wells along Kings Bend rise and fall with a tide the river does not have'], ['A quake that repeats', 'The same small tremor, at the same depth, every eleven days'], ['Weather that remembers', 'Storms that return to the valley on a cycle no season explains']],
};
export function genAdd(A, n) { n.short = n.short || n.name; n.gen = true; n.k = n.k || 's'; A.gen.push(n); BY[n.id] = n; return n; }
export function genId(A) { A.genN = (A.genN || 0) + 1; return 'g' + A.genN; }
// new questions arise
function genDay(G, today) {
  const A = G.career.s.academy, g = A.gen, s = { day: today ?? G.career.s.day }, { E, p } = engPow(G), open = g.filter((n) => !A.done[n.id]);
  if (g.length > 140) { const old = g.filter((n) => A.done[n.id]).sort((a, b) => A.done[a.id] - A.done[b.id]).slice(0, g.length - 120); for (const n of old) { g.splice(g.indexOf(n), 1); A.genGone++; } }
  try { if (hooks.gen?.(G, A, s.day)) return; } catch (e) { }
  if (open.length >= 12) return;
  const power = 1 + p / 50, nDone = Object.keys(A.done).length;
  if (chance(0.07 * power)) {
    const have = {}; for (const n of g) if (n.seed != null) have[n.seed] = 1;
    const ok = OPEN.map((x, i) => ({ x, i })).filter((o) => !have[o.i] && o.x[3].every((id) => !BY[id] || A.done[id]));
    if (ok.length) { const o = pickR(ok), x = o.x; genAdd(A, { id: genId(A), f: x[1], name: x[0], effort: x[2], needs: x[3], fx: x[4], q: x[5], blurb: x[6], seed: o.i, by: E && chance(clamp(p / 160, 0, 0.6)) ? 'the Engine' : 'the people who work it', d: s.day, depth: 0 }); return; }
  }
  // an anomaly: the instruments disagree with the accepted model. Most are errors; some are new physics
  if (open.filter((n) => n.anomaly).length < 2 && chance((0.004 + nDone / 20000) * power)) {
    const insts = ['i_acc', 'i_ligo', 'i_tele', 'i_spec', 'i_seq', 'i_laser', 'i_em'].filter((id) => A.done[id]);
    if (insts.length) {
      const ins = BY[pickR(insts)], f = pickR(['phys', 'earth', 'chem', 'bio'].filter((x) => x !== 'earth' || A.done.a2)), sig = (3 + Math.random() * 3).toFixed(1), real = Math.random() < 0.55;
      genAdd(A, { id: genId(A), f, name: `An anomaly in ${FIELDS[f].t.toLowerCase()}, seen with ${ins.name.toLowerCase()}`, short: `Anomaly in ${FIELDS[f].t.split(' ')[0].toLowerCase()}`, effort: 3 + Math.floor(Math.random() * 4), needs: [ins.id], fx: real ? pickR(['materials', 'energy', 'info', 'health', 'none']) : 'none',
        q: `Two independent runs disagree with the accepted model by ${sig} sigma. Is it the instrument, or the world?`, blurb: `Measurements from ${ins.name.toLowerCase()} disagree with the best theory by ${sig} standard deviations, in two laboratories. Most such results are errors in the apparatus. Some are not.`, anomaly: true, real, by: 'the instruments', d: s.day, depth: 0 });
      return;
    }
  }
  // synthesis: two settled results from different fields, put together
  if (chance(0.04 * power)) {
    const done = g.filter((n) => A.done[n.id] && (n.depth || 0) < 40 && (!n.anomaly || n.real));
    if (done.length >= 2) {
      const a = pickR(done), b = pickR(done.filter((n) => n.id !== a.id && n.f !== a.f)); if (!b) return;
      const key = [a.id, b.id].sort().join('+'); if (g.some((n) => n.syn === key)) return;
      const d = Math.max(a.depth || 0, b.depth || 0) + 1, rt = (a.roots || [a.short || a.name]).concat(b.roots || [b.short || b.name]).filter((x, i, ar) => ar.indexOf(x) === i).slice(0, 2);
      genAdd(A, { id: genId(A), f: b.f, name: `${rt[0]}, brought to ${(rt[1] || rt[0]).toLowerCase()}`, roots: rt, effort: Math.min(10, 4 + d), needs: [a.id, b.id], fx: pickR([a.fx, b.fx, 'none']), syn: key, depth: d,
        q: `What does ${(a.short || a.name).toLowerCase()} say about ${(b.short || b.name).toLowerCase()}?`, blurb: `Two settled results, from ${FIELDS[a.f].t.toLowerCase()} and ${FIELDS[b.f].t.toLowerCase()}, brought to bear on each other. Nobody knows yet what comes of it.`, by: E && chance(clamp(p / 120, 0, 0.7)) ? 'the Engine' : 'a reader in the Academy', d: s.day });
    }
  }
}

// what a settled question does in the world
const FX = {
  c6: (G) => { const s = G.career.s; s.bread = clamp((s.bread ?? 2) - 0.02, 0.7, 2.6); },
  b7: (G) => G.career.nudge('approval', 0.4, 0, 100),
};
const GEN_FX = {
  energy: (G, sc, E) => { if (E) E.p += 0.5 * sc; const s = G.career.s; s.bread = clamp((s.bread ?? 2) - 0.006 * sc, 0.7, 2.6); },
  food: (G, sc) => { const s = G.career.s; s.bread = clamp((s.bread ?? 2) - 0.025 * sc, 0.7, 2.6); },
  climate: (G, sc) => G.career.nudge('approval', 0.2 * sc, 0, 100),
  health: (G, sc) => G.career.nudge('approval', 0.3 * sc, 0, 100),
  materials: (G, sc, E) => { if (E) E.p += 0.3 * sc; },
  info: (G, sc, E) => { if (E) E.p += 0.2 * sc; },
  safety: (G, sc, E) => { if (E) E.safety = Math.min(100, E.safety + 1.2 * sc); },
  mind: (G, sc, E) => { if (E) E.p += 0.4 * sc; },
  soc: (G, sc) => G.career.nudge('approval', 0.15 * sc, 0, 100),
  none: () => {},
};
function discovered(G, n, silent) {
  const A = G.career.s.academy, s = G.career.s, C = G.career;
  if (!silent) try { FX[n.id]?.(G); } catch (e) { /* */ }
  if (n.gen) {
    const { E } = engPow(G), sc = n.effort / 6;
    if (n.bench && !silent) { try { const r = benchRun(n.bench.id, n.bench.v); n.finding = r.read; C.wire(`The Academy reports on the question you put to it, ${n.bench.t}: ${r.read}`, 'The Academy'); G.phone?.push({ from: 'The Academy', text: `Your question is settled. ${r.read} (${STATUS[r.c.status]}.)` }); } catch (e) { } }
    if (n.anomaly && !n.real) { if (!silent) C.wire(`The anomaly in ${FIELDS[n.f].t.toLowerCase()} was an error in the apparatus. The physics stands.`, 'The Academy'); }
    else { if (!silent) try { (GEN_FX[n.fx] || GEN_FX.none)(G, sc, E); } catch (e) { /* */ } if (n.anomaly) { n.name = `A new effect in ${FIELDS[n.f].t.toLowerCase()}`; n.short = `New ${FIELDS[n.f].t.split(' ')[0].toLowerCase()} effect`; if (!silent) C.wire(`It was real: ${n.name} needs a new term in the theory.`, 'The Academy'); } }
  }
  try { hooks.settled?.(G, n, silent); } catch (e) { }
  if (silent) return;
  A.log.unshift({ d: s.day, id: n.id, name: n.name }); if (A.log.length > 40) A.log.length = 40;
  C.note(`The Academy: ${n.name} is settled.`);
  if (n.effort >= 5) C.wire(`${n.name}: ${first(n.blurb)}`, 'The Academy');
  if (n.effort >= 7 && s.day - (A.bigNote ?? -999) >= 21) { A.bigNote = s.day; G.phone?.push({ from: 'The Academy', text: `A discovery that will change the Republic: ${n.name}. ${n.blurb}` }); }
  bus.emit('academy', n);
}

// what someone says of their own field, from what they know of it
export function knows(G, p, id) { const A = store(G); if (!A.done[id]) return false; const n = BY[id]; if (fieldOf(p) === n.f) return true; return G.career.s.day - A.done[id] >= 8 + (hash('ik:' + (p.id ?? p.name) + id) % 10); }
export function voice(G, p) {
  try {
    const A = store(G), s = G.career.s, f = fieldOf(p), F = FIELDS[f], fr = frontier(G, f)[0];
    const recent = Object.keys(A.done).filter((id) => BY[id] && BY[id].f !== f && s.day - A.done[id] <= 25 && knows(G, p, id)).map((id) => BY[id]);
    const r = Math.random();
    if (recent.length && r < 0.3) { const n = pickR(recent); return `Have you heard? ${n.name} is settled now. ${first(n.blurb)}`; }
    if (fr && r < 0.75) { const pct = Math.round(100 * (A.prog[fr.id] || 0)); return pickR([`I keep coming back to a question in ${F.t.toLowerCase()}: \u201c${fr.q}\u201d`, `In ${F.t.toLowerCase()} we are at \u201c${fr.name}\u201d${pct > 10 ? `, about ${Math.round(pct / 10) * 10}% of the way, if you believe the people doing it.` : ', and nobody will say it is close.'}`, `My own reading is ${F.t.toLowerCase()}. The open question is \u201c${fr.q}\u201d I do not expect to see it answered in my lifetime. I would like to be wrong.`]); }
    const d = Object.keys(A.done).filter((id) => BY[id]?.f === f).map((id) => BY[id]); if (d.length) { const n = pickR(d); return `People forget that ${n.name.toLowerCase()} was once a question. ${n.q}`; }
    return '';
  } catch (e) { return ''; }
}
export function frontLine(G, p) { try { const f = fieldOf(p), fr = frontier(G, f)[0]; if (!fr) return ''; let s2 = `The field you follow most is ${FIELDS[f].t.toLowerCase()}; its open question now is \u201c${fr.q}\u201d (${fr.name}).`; const who = fellows(G).find((x) => x.p === p); if (who) { const rd = readings(G, fr), m = sideOf(G, who, fr); s2 += ` You are a fellow of the Academy and you hold that ${rd[m].t}; others there hold that ${rd[1 - m].t}, and you argue it out with them. You can be wrong, and you know it. ${METHOD}`; } return s2; } catch (e) { return ''; } }
export function explain(G, n) {
  const A = store(G), done = !!A.done[n.id], pct = Math.round(100 * (A.prog[n.id] || 0)), pre = n.needs.filter((x) => BY[x] && !A.done[x]).map((x) => BY[x].name);
  return `${n.blurb} ${done ? `Settled on day ${A.done[n.id]}.` : pre.length ? `The Republic has not got there: it still needs ${list(pre.slice(0, 3))}.` : `The Republic is working on it, about ${pct}% of the way.`} The open question: ${n.q}${n.by ? ` Posed by ${n.by}${n.d ? ', day ' + n.d : ''}.` : ''}`;
}
export function fund(G, f) {
  const A = store(G), s = G.career.s;
  if (!Number.isFinite(s.influence)) s.influence = Math.round(G.seed.you.influence ?? 40);
  if (s.influence < 3) return 'That costs 3 influence, and you have less.';
  s.influence -= 3; const cur = A.fund[f] && s.day <= A.fund[f].until ? A.fund[f].lvl : 0;
  A.fund[f] = { lvl: Math.min(1.5, cur + 0.5), until: s.day + 25 };
  G.career.note(`Funded ${FIELDS[f].t} at the Academy for twenty-five days.`);
  return `${FIELDS[f].t} is funded for twenty-five days.`;
}

// the Academy on paper: for its own desk, and the phone
export function academyView(G, body, opt = {}) {
  const A = store(G), C = counts(G), s = G.career.s;
  const total = NODES.length + A.gen.length + (A.genGone || 0), nd = Object.keys(A.done).length;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const bar = (v) => el('span', { style: { display: 'inline-block', width: '70px', height: '5px', background: 'rgba(128,128,128,.25)', borderRadius: '3px', verticalAlign: 'middle', marginLeft: '6px' } }, el('i', { style: { display: 'block', width: Math.round(clamp(v, 0, 1) * 100) + '%', height: '100%', background: '#7a9', borderRadius: '3px' } }));
  const say = el('div', { class: 'note', 'aria-live': 'polite', style: { minHeight: '1.2em', margin: '4px 0' } }, opt.msg || '');
  const redraw = (msg) => { body.innerHTML = ''; academyView(G, body, { ...opt, msg }); };
  // the world's clock stands still while the Academy is open
  body.append(el('span', { 'data-timestop': '1', hidden: true }));
  if (opt.chat) { const back = () => { body.innerHTML = ''; academyView(G, body, { ...opt, chat: null }); body.scrollTop = 0; }; import('./research.js').then((R) => R.openChat(G, body, opt.chat, back)).catch((e) => body.append(el('p', { class: 'note' }, 'It will not open: ' + e.message))); return; }
  body.append(el('p', { class: 'note', style: { margin: '0 0 6px' } }, `${nd} of ${total} questions settled. Mathematics, the physical sciences, life, mind, philosophy, society and the arts, all asking at once. Nothing the world allows is forbidden to be found; each answer waits for the ones before it. Funding a field speeds its nearest open questions for twenty-five days (3 influence; you have ${Math.round(s.influence ?? 0)}).`), say);
  if (opt.sel && BY[opt.sel] && hooks.dossier) { hooks.dossier(G, body, BY[opt.sel], { back: () => { body.innerHTML = ''; academyView(G, body, { ...opt, sel: null }); body.scrollTop = 0; }, close: opt.close, converse: (who, seed) => { body.innerHTML = ''; academyView(G, body, { ...opt, sel: null, chat: { ...who, seed, from: opt.sel } }); } }); return; }
  {
    const fs = fellows(G), row = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '4px 0 10px' } });
    const open = (who) => { body.innerHTML = ''; academyView(G, body, { ...opt, chat: who }); };
    row.append(el('button', { class: 'btn small primary', onclick: () => open({ engine: true }) }, 'The Engine'));
    for (const n of fs) row.append(el('button', { class: 'btn small', onclick: () => open({ id: n.id }) }, `${n.p?.name || n.name} \u00b7 ${FIELDS[n.fellow?.f]?.t || ''}`));
    body.append(head('Talk with them, as long as you like'), el('p', { class: 'note', style: { margin: '0 0 4px' } }, 'Type anything. They answer in their own words, keep the whole conversation, and the clock stands still while you talk.'), row);
  }
  if (opt.sel && BY[opt.sel]) { const n = BY[opt.sel]; body.append(el('div', { style: { margin: '8px 0', padding: '8px 12px', borderLeft: '3px solid #c9a24a' } }, el('b', null, n.name), el('span', { style: { opacity: '.7' } }, ` (${FIELDS[n.f].t})`), el('p', { style: { margin: '4px 0', fontSize: '13.5px', lineHeight: '1.5' } }, explain(G, n)), n.finding ? el('p', { style: { margin: '4px 0', fontSize: '13px' } }, `Finding: ${n.finding}`) : null, el('button', { class: 'btn small', onclick: (e) => { const ok = askFellow(G, n.f, `Explain ${n.name.toLowerCase()} to me. What do we actually know, what is still a guess, and how would we find out?`, `${G.seed.you.name} wants you to explain an Academy question: ${explain(G, n)} Explain it with the real science: the governing equations, the numbers, and a plain grade for each claim.`, explain(G, n)); if (ok) opt.close?.(); else e.target.textContent = 'No fellow is near; ask one at the Academy'; } }, 'Ask a fellow to explain it'))); }
  const groups = {}; for (const f of Object.keys(FIELDS)) (groups[FIELDS[f].g] = groups[FIELDS[f].g] || []).push(f);
  for (const [g, fs] of Object.entries(groups)) {
    body.append(head(g));
    for (const f of fs) {
      const fr = frontier(G, f).slice(0, 3), dn = NODES.filter((n) => n[1] === f && A.done[n[0]]).length + A.gen.filter((n) => n.f === f && A.done[n.id]).length, tot = NODES.filter((n) => n[1] === f).length + A.gen.filter((n) => n.f === f).length, fu = A.fund[f] && s.day <= A.fund[f].until;
      const box = el('div', { style: { margin: '6px 0', padding: '4px 10px', borderLeft: '3px solid rgba(232,207,150,.3)' } },
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, el('b', { style: { flex: '1' } }, FIELDS[f].t, el('span', { style: { opacity: '.6', fontWeight: '400', fontSize: '12px' } }, ` · ${C[f]} people · ${dn} of ${tot} settled${fu ? ' · funded' : ''}`)),
          el('button', { class: 'btn small', onclick: () => redraw(fund(G, f)) }, 'Fund (3)')));
      if (fr.length) for (const n of fr) box.append(el('div', { style: { fontSize: '12.5px', opacity: '.85' } }, el('a', { href: '#', style: { color: 'inherit' }, onclick: (e) => { e.preventDefault(); body.innerHTML = ''; academyView(G, body, { ...opt, sel: n.id }); body.scrollTop = 0; } }, (n.k === 'i' ? '\u2699 ' : n.anomaly ? '\u26a0 ' : n.gen ? '\u2726 ' : '') + n.name), bar(A.prog[n.id] || 0)));
      else box.append(el('div', { style: { fontSize: '12px', opacity: '.7' } }, dn === tot ? 'Everything in reach has been settled.' : 'Waiting on other fields.'));
      body.append(box);
    }
  }
  benchView(G, body, { ...(opt.bench || {}), close: opt.close, redraw: (b) => { body.innerHTML = ''; academyView(G, body, { ...opt, bench: b }); } });
  { const box = el('div'); const again = () => { box.replaceChildren(); agiView(G, box, again); }; body.append(head('General minds: the Academy and the Engine')); again(); body.append(box); }
  if (A.log.length) { body.append(head('Lately settled')); for (const x of A.log.slice(0, 8)) body.append(el('div', { style: { fontSize: '13px', margin: '2px 0' } }, el('b', null, `Day ${x.d} `), x.name || BY[x.id]?.name || x.id, x.right ? el('span', { style: { opacity: '.7' } }, ` \u2014 it turned out ${x.right}${x.won?.length ? ` (as ${x.won.slice(0, 2).join(' and ')} said)` : ''}.`) : null)); }
}
export function academySheet(G) {
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, 'What the Republic is working out'), el('h2', null, 'The Academy'));
    const co = colloquium(G);
    if (co) {
      const hh = co.on ? 'In session now, under the dome' : co.h < 15 ? 'This afternoon at three' : 'This afternoon\u2019s, already over';
      const box = el('div', { style: { margin: '6px 0 12px', padding: '10px 14px', border: '1px solid rgba(232,207,150,.35)', borderRadius: '6px' } },
        el('div', { class: 'm', style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, `The colloquium \u00b7 ${hh}`),
        el('div', { style: { margin: '4px 0', fontSize: '15px' } }, el('b', null, co.who.name), ` on ${co.n.name}`),
        el('div', { style: { fontSize: '13px', opacity: '.85', fontStyle: 'italic' } }, `\u201c${co.n.q}\u201d`),
        el('div', { style: { fontSize: '13px', marginTop: '6px' } }, `${co.who.name.split(' ')[0]} argues that ${co.mine}.`),
        el('div', { style: { fontSize: '13px' } }, co.against.length ? `${co.against.map((x) => x.name).join(', ')} ${co.against.length > 1 ? 'hold' : 'holds'} that ${co.other}.` : `Nobody has yet stood up to say that ${co.other}, but someone will.`));
      box.append(el('div', { class: 'acts', style: { marginTop: '8px' } }, el('button', { class: 'btn small primary', onclick: () => { done(null); setTimeout(() => colloquiumScene(G), 120); } }, co.on ? 'Sit in on the argument' : 'Hear them argue it now')));
      if (co.who.goal?.type !== 'gone') box.append(el('div', { class: 'acts', style: { marginTop: '8px' } }, el('button', { class: 'btn small', onclick: () => { done(null); setTimeout(() => import('./talk.js').then((m) => m.talkTo(G, co.who)), 120); } }, `Put a question to ${co.who.name.split(' ')[0]}`)));
      doc.append(box);
    }
    const body = el('div'); doc.append(body); academyView(G, body, { close: () => done(null) });
    doc.append(el('div', { class: 'acts', style: { marginTop: '14px' } }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Leave the desk')));
  }, { dark: true });
}

// fellows of the Academy: people with a field of their own, at the reading tables by day
const FIRST = ['Agathe', 'Benedikt', 'Clara', 'Dmitri', 'Elske', 'Florian', 'Greta', 'Hendrik', 'Ilse', 'Jonas', 'Katrien', 'Lorenz', 'Margit', 'Nils', 'Odile', 'Pieter', 'Rosalind', 'Søren', 'Theda', 'Ulrich', 'Vera', 'Willem'];
const LAST = ['Aalders', 'Brandt', 'Castell', 'Dekker', 'Engel', 'Fontaine', 'Graaf', 'Hollis', 'Iversen', 'Janssen', 'Kessler', 'Lindqvist', 'Marchetti', 'Nordin', 'Oosterhuis', 'Prins', 'Quist', 'Rademaker', 'Sauer', 'Tamm', 'Uhl', 'Vos'];
export function startAcademy(G) {
  store(G);
  bus.on('newday', () => { try { step(G); } catch (e) { console.warn('academy day', e); } });
  const cast = G.cast, ac = G.city?.academy, seats = G.city?.academySeats || [];
  if (!cast || !ac || !seats.length) return;
  const fs = Object.keys(FIELDS), exit = { ...ac.street };
  for (let i = 0; i < 6; i++) {
    const r = rng('fellow' + i), fem = r() < 0.5;
    let name = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
    const f = fs[(i * 5 + 3) % fs.length], seat = seats[(i * 7) % seats.length];
    const n = cast.spawn({ id: 'fellow:' + i, name, title: `Fellow of the Academy · ${FIELDS[f].t}`, role: 'worker', seed: 15000 + i * 37, party: 'IND', x: seat.x, y: ac.y, z: seat.z, look: randomLook(15000 + i * 37, { fem }) });
    if (!n.p) continue;
    n.p.name = name; n.p.role = `Fellow of the Academy, in ${FIELDS[f].t.toLowerCase()}`; n.p.field = f; n.fellow = { f };
    n.p.lines = n.p.lines || {}; n.p.lines.bio = `${name}, a fellow of the Academy. Works in ${FIELDS[f].t.toLowerCase()}, at the long tables under the dome.`;
    const st = 8 + (i % 3) * 0.5, en = 17 + (i % 4) * 0.5, gone = { type: 'gone', key: 'fgone' + i, exit, enter: exit };
    n.job = { trade: `fellow of the Academy in ${FIELDS[f].t.toLowerCase()}`, doing: 'reading and writing at the long tables', place: 'the Academy', kind: null, start: st, end: en, home: 'rooms near the Academy', g: { work: { type: 'seat', key: 'fseat' + i, seat, enter: exit }, lunch: null, eve: null, home: gone, bed: gone }, eveWhat: 'gone home' };
    try { const g = cast.goalFor(n, cast.minute ?? G.clock.minute); n.placeAt(g.type === 'gone' ? { ...g, x: exit.x, y: exit.y, z: exit.z } : g); } catch (e) { /* */ }
  }
}

// ------------------------------------------------------------------ two readings of every open question, and who holds which
// Nobody at the long tables agrees about anything that is not settled. Each open question has a reading and a rival
// one; each fellow takes a side by their own lights and argues it, and when the question settles, one side was right.
const READ = {
  math: [['it falls to a construction nobody has tried', 'it is independent of the axioms, and no proof will come'], ['the answer is yes, and the proof will be short', 'the answer is no, and the counterexample will be enormous']],
  phys: [['the accepted theory needs one new term, no more', 'the theory is right and the measurement is subtler than we think'], ['symmetry will settle it', 'it is an accident of our corner of the universe']],
  chem: [['it is a question of catalysts, and someone will stumble on one', 'it is a question of structure, and only calculation will find it']],
  bio: [['it is written in the genes', 'it is made by the environment, and the genes only allow it'], ['evolution found it once and kept it', 'evolution found it many times, separately']],
  earth: [['the record in the rock is enough to answer it', 'the rock lies, and only the instruments will tell us']],
  cs: [['a cleverer method will do it', 'it is hard in principle, and no method will']],
  eng: [['it is a matter of materials', 'it is a matter of money and patience']],
  mind: [['it is in the wiring', 'it is in what the wiring does, and could be done in other wiring']],
  phil: [['it is a real question with a true answer', 'it is a confusion of words, and dissolves when stated plainly']],
  soc: [['people will do what the incentives say', 'people will do what they believe is right, and the incentives follow']],
  anth: [['every people came to it alone', 'it spread from one people to the rest']],
  arts: [['it is a matter of craft, and can be taught', 'it is a matter of seeing, and can only be shown']],
};
export function readings(G, n) {
  if (n.rd) return [{ t: n.rd[0], k: 'a' }, { t: n.rd[1], k: 'b' }];
  if (n.anomaly) return [{ t: 'it is the instrument: a drift, a ground loop, a cable somebody kicked', k: 'inst' }, { t: 'it is the world: the theory is missing something', k: 'world' }];
  if (n.bench) return [{ t: 'the bench is right, and it is as the numbers say', k: 'a' }, { t: 'the bench leaves something out, and the truth is otherwise', k: 'b' }];
  if (n.syn) return [{ t: 'the two results really do bear on each other, and something new follows', k: 'a' }, { t: 'they only seem to touch, and nothing will come of it but papers', k: 'b' }];
  const set = READ[n.f] || READ.phil, r = set[hash('rd:' + n.id) % set.length];
  return [{ t: r[0], k: 'a' }, { t: r[1], k: 'b' }];
}
export function fellows(G) { return (G.cast?.list || []).filter((x) => x.fellow); }
export function sideOf(G, who, n) { const f = who.fellow?.f || fieldOf(who.p); return (hash('side:' + (who.p?.id ?? who.name) + ':' + n.id) + (f === n.f ? 1 : 0)) % 2; }
// what a fellow says of the question at the top of their own field, and of whoever holds the other reading
export function theoryLines(G, who) {
  try {
    const f = who.fellow?.f || fieldOf(who.p), fr = frontier(G, f)[0]; if (!fr) return [];
    const rd = readings(G, fr), mine = sideOf(G, who, fr), rival = fellows(G).find((x) => x !== who && sideOf(G, x, fr) !== mine && (x.fellow?.f === f || hash(x.name + fr.id) % 3 === 0));
    const A = store(G), last = A.log.find((x) => x.won && x.f === f);
    const out = [`On ${fr.short || fr.name}: I think ${rd[mine].t}.${rival ? ` ${rival.name.split(' ')[0]} thinks ${rd[1 - mine].t}. We have stopped having lunch together.` : ''}`];
    if (last) out.push(last.won.includes(who.name) ? `I was right about ${last.name.toLowerCase()}, you know. I have the letters to prove it.` : `I was wrong about ${last.name.toLowerCase()}. It happens. It is the only way anything gets found.`);
    return out;
  } catch (e) { return []; }
}
// the afternoon colloquium: one fellow takes the board, the rest argue
export function colloquium(G) {
  const fs = fellows(G); if (!fs.length) return null;
  const s = G.career.s, who = fs[s.day % fs.length], f = who.fellow?.f, fr = frontier(G, f)[0] || frontier(G)[0]; if (!fr) return null;
  const rd = readings(G, fr), side = sideOf(G, who, fr), against = fs.filter((x) => x !== who && sideOf(G, x, fr) !== side);
  const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
  return { who, n: fr, mine: rd[side].t, other: rd[1 - side].t, against, on: h >= 15 && h < 16, h };
}
// when a question settles, one reading won: say whose
bus.on('academy', (n) => {
  try {
    const G = globalThis.__onu || null; if (!G?.career?.s?.academy) return;
    const A = G.career.s.academy, e = A.log.find((x) => x.id === n.id); if (!e) return;
    const rd = readings(G, n), win = n.bench ? 0 : n.anomaly ? (n.real ? 1 : 0) : hash('win:' + n.id) % 2;
    const fs = fellows(G).filter((x) => sideOf(G, x, n) === win).map((x) => x.name);
    e.f = n.f; e.right = rd[win].t; e.won = fs;
  } catch (err) { /* */ }
});

// ------------------------------------------------------------------ where a question stands in our own world's science (for the reader, not for anyone in the Republic)
export function realStatus(n) {
  if (n.bench) return 'Computed from real physics on the Bench: real equations, real constants';
  if (!n.gen) return 'Established science in our own world';
  if (n.seed != null) return 'A real open problem in our own world\u2019s science';
  if (n.anomaly) return 'Made up by the simulation: not a real measurement';
  if (n.syn) return 'Made up by the simulation: a pairing of two results, not a real research programme';
  return 'Made up by the simulation';
}
function nearFellow(G, f) {
  const P = G.player?.body?.pos, fs = fellows(G).filter((x) => x.goal?.type !== 'gone' && x.state !== 'gone');
  const near = P ? fs.filter((x) => (x.pos.x - P.x) ** 2 + (x.pos.z - P.z) ** 2 < 30 * 30) : [];
  return near.find((x) => x.fellow?.f === f) || near[0] || null;
}
// bring a question to a fellow: now, if one is near; otherwise they will have heard of it when you next find one
export function askFellow(G, f, say, ctx, offline) {
  G._benchQ = { q: say, ctx, read: offline, day: G.career.s.day };
  const n = nearFellow(G, f); if (!n) return false;
  n._ctx = ctx; n._benchSay = offline; G._firstSay = say;
  // wait for the paper to be put down before turning to them
  let tries = 0; const go = () => { if ((G.ui.busy || G.talking) && tries++ < 40) return setTimeout(go, 100); import('./talk.js').then((m) => m.talkTo(G, n)); }; setTimeout(go, 120);
  return true;
}
// the Bench, on the Academy's desk and in the phone
export function benchView(G, body, opt = {}) {
  const c = calcById(opt.calc || 'wormhole'), vals = opt.vals || {};
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  body.append(head('The Bench'), el('p', { class: 'note', style: { margin: '0 0 6px' } }, 'Put a question through the physics as it is actually known. Every number comes from the real equations and the real constants; each result says whether it is measured, follows from theory, or is only allowed by the equations.'));
  const sel = el('select', { style: { width: '100%', padding: '6px', margin: '4px 0', background: 'rgba(0,0,0,.25)', color: 'inherit', border: '1px solid rgba(232,207,150,.3)', borderRadius: '4px' }, onchange: () => opt.redraw({ calc: sel.value, vals: {} }) }, ...CALC.map((x) => el('option', { value: x.id, selected: x.id === c.id ? true : null }, x.t)));
  body.append(sel);
  // or in your own words: any question, typed, to a fellow now or to the whole Academy as a programme of work
  { const box = el('textarea', { rows: 2, maxlength: '400', placeholder: 'Or ask in your own words: what you want the Academy to work out\u2026', style: { width: '100%', boxSizing: 'border-box', padding: '6px', margin: '6px 0 2px', background: 'rgba(0,0,0,.25)', color: 'inherit', border: '1px solid rgba(232,207,150,.3)', borderRadius: '4px', font: 'inherit', resize: 'vertical' } });
    box.addEventListener('keydown', (e) => e.stopPropagation());
    const note = el('div', { class: 'note', 'aria-live': 'polite' });
    const fieldOf = (q) => { const w = q.toLowerCase(); for (const [k, F] of Object.entries(FIELDS)) for (const t of String(F.t).toLowerCase().match(/[a-z]{5,}/g) || []) if (w.includes(t.slice(0, 6))) return k; return c.f; };
    const askT = el('button', { class: 'btn small', onclick: () => { const q = box.value.trim(); if (q.length < 4) { note.textContent = 'Type a question first.'; return; }
      const ok = askFellow(G, fieldOf(q), q, `${G.seed.you.name} has come to the Academy with a question of their own: \u201c${q}\u201d. Answer it as a working scientist would: what is known and measured, what theory says, what is still open, and how you would find out.`, 'They think about it, and say they will want to look at it properly.');
      if (ok) opt.close?.(); else note.textContent = 'No fellow is near. The next one you find at the Academy will have heard your question, and you can ask them.'; } }, 'Ask a fellow');
    const putT = el('button', { class: 'btn small', onclick: () => { const q = box.value.trim(); if (q.length < 4) { note.textContent = 'Type a question first.'; return; }
      const A = store(G), s = G.career.s, id = genId(A), f = fieldOf(q); genAdd(A, { id, f, name: q.length > 70 ? q.slice(0, 67) + '\u2026' : q, short: 'Asked: ' + q.split(/\s+/).slice(0, 3).join(' '), effort: 4, needs: [], fx: 'none', q, blurb: `Put to the Academy by ${G.seed.you.name} in their own words.`, by: G.seed.you.name, d: s.day, depth: 0 });
      G.career.note(`You put a question to the Academy: \u201c${q}\u201d`); box.value = ''; note.textContent = `Put to the Academy under ${FIELDS[f]?.t || 'its fields'}. The fellows will work it and argue it; you will hear when it is settled.`; } }, 'Put it to the Academy');
    body.append(box, el('div', { class: 'acts', style: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '2px 0 8px' } }, askT, putT), note); }
  const ins = {};
  for (const [k, label, d] of c.inputs) { ins[k] = el('input', { type: 'number', value: String(vals[k] ?? d), step: 'any', style: { width: '120px', padding: '4px', background: 'rgba(0,0,0,.25)', color: 'inherit', border: '1px solid rgba(232,207,150,.3)', borderRadius: '4px' } }); body.append(el('label', { style: { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', margin: '4px 0' } }, ins[k], label)); }
  const read = () => { const v = {}; for (const k of Object.keys(ins)) v[k] = +ins[k].value; return v; };
  const out = el('div');
  const show = () => {
    out.innerHTML = ''; const r = benchRun(c.id, read());
    const tb = el('div', { style: { margin: '8px 0', fontFamily: 'ui-monospace, monospace', fontSize: '12.5px' } }, ...r.rows.map(([a, b]) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', borderBottom: '1px solid rgba(232,207,150,.12)', padding: '2px 0' } }, el('span', null, a), el('b', null, b))));
    const grade = el('div', { style: { fontSize: '12px', color: r.c.status === 'spec' ? '#f0a08c' : r.c.status === 'open' ? '#e8c46a' : '#8fd19e', margin: '4px 0' } }, STATUS[r.c.status]);
    const say = el('div', { class: 'note', 'aria-live': 'polite' });
    const ask = el('button', { class: 'btn small', onclick: () => { const ok = askFellow(G, r.c.f, `I put this through the bench: ${r.c.t}, with ${r.c.inputs.map(([k, l]) => l + ' ' + r.v[k]).join(', ')}. ${r.rows.map(([a, b]) => a + ': ' + b).join('; ')}. Walk me through it. Is it real, or only on paper?`, `${G.seed.you.name} has brought you a calculation from the Academy bench and wants it explained: ${benchSummary(r)} Explain it with the real equations, check the numbers, and say plainly what is measured, what is theory and what is speculation.`, `${r.read} That is ${STATUS[r.c.status].toLowerCase()}.`); if (ok) opt.close?.(); else say.textContent = 'No fellow is near. The next one you find at the Academy will have heard what you brought, and you can ask them.'; } }, 'Ask a fellow to walk me through it');
    const put = el('button', { class: 'btn small', onclick: () => { const A = store(G), s = G.career.s, id = genId(A); genAdd(A, { id, f: r.c.f, name: `From the bench: ${r.c.t.toLowerCase()}`, short: 'Bench: ' + r.c.id, effort: 4, needs: [], fx: 'none', q: 'Do the numbers hold, and what follows from them?', blurb: benchSummary(r), bench: { id: r.c.id, v: r.v, t: r.c.t.toLowerCase() }, by: G.seed.you.name, d: s.day, depth: 0 }); G.career.note(`You put a question to the Academy: ${r.c.t}.`); say.textContent = 'Put to the Academy. The fellows will work it and argue it; you will hear when it is settled.'; } }, 'Put it to the Academy');
    out.append(tb, el('p', { style: { margin: '6px 0', fontSize: '13.5px', lineHeight: '1.5' } }, r.read), grade, el('div', { class: 'acts', style: { marginTop: '6px', display: 'flex', gap: '8px', flexWrap: 'wrap' } }, ask, put), say);
  };
  body.append(el('div', { class: 'acts', style: { margin: '6px 0' } }, el('button', { class: 'btn primary small', onclick: show }, 'Work it through')), out);
  show();
}

// ------------------------------------------------------------------ the argument itself, live: you sit in and can speak
// One fellow has the board and argues their reading; those who hold the other stand and answer; each line is spoken
// aloud in that fellow's own voice. You can let them go on, back one side, or say anything you like in your own words,
// and someone answers you: a fellow of the other side if you took one, or the one at the board if you only asked.
const PRO = ['Look at the record of this field. Every time we got close, it was because {r}.', 'I will say it plainly: {r}. Show me one result that says otherwise.', 'If you follow the numbers and not your hopes, {r}.', 'Everything we learned this year points the same way: {r}.', 'The simplest account that fits is that {r}. Simplicity has earned some trust.'];
const CON = ['{n}, that is wishful thinking. {r}.', 'You are assuming what you want to prove, {n}. I say {r}.', 'With respect, {n}: {r}, and the last ten years agree with me.', 'No. {r}. We have all seen elegant arguments fall to one ugly measurement.', 'I have read the same papers, {n}, and I come out the other way: {r}.'];
const BACK = ['And there it is from the gallery too: {r}.', 'Thank you. That is exactly the point: {r}.', 'Even the gallery sees it. {r}.'];
const words = (t) => new Set(String(t).toLowerCase().match(/[a-z]{4,}/g) || []);
const cap = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
export async function colloquiumScene(G) {
  const co = colloquium(G); if (!co) { G.ui.toast('No fellow is at the board today.'); return; }
  let n = co.n, beats = 0;
  const { who } = co, A = [who], B = co.against.length ? co.against.slice(0, 3) : fellows(G).filter((x) => x !== who).slice(0, 1);
  if (!B.length) { G.ui.toast('Nobody stands against the board today.'); return; }
  const r = rng('coll:' + G.career.s.day + ':' + n.id), pick = (a) => a[Math.floor(r() * a.length)];
  const fn = (x) => x.name.split(' ')[0], heard = [], LT = G.livetalk;
  const sideText = (x) => (A.includes(x) ? co.mine : co.other);
  const fill = (t, x, to) => cap(t.replace('{r}', sideText(x)).replace('{n}', to ? fn(to) : 'friends')).replace(/([.!?]\s+)([a-z])/g, (m0, a, b) => a + b.toUpperCase());
  // while a fellow is finding their words, the dialog shows who has the floor and their words as they come
  let leaving = false; const leave = () => { leaving = true; try { LT?.abort?.(); } catch (e) { } };
  const floor = (x) => { try { const nm = G.ui.dEl.querySelector('.nm'), rl = G.ui.dEl.querySelector('.rl'); if (nm) nm.textContent = x.name; if (rl) rl.textContent = 'has the floor\u2026'; G.ui.dEl.querySelector('.ch')?.replaceChildren(el('button', { class: 'btn', onclick: leave }, el('kbd', null, 'Esc'), 'Leave the colloquium')); G.ui.dEl.querySelector('form.ask')?.remove(); G.ui.dEl.querySelector('.you')?.remove(); G.ui.setLine('\u2026'); } catch (e) { } };
  const live = async (x, ins, fb) => { floor(x); if (!LT?.up || !x.p) return fb; try { const a = await (LT.line(x, `${ins}\nThe question: "${n.q}" (${n.name}).\nYour reading: ${sideText(x)}. The other reading: ${A.includes(x) ? co.other : co.mine}.\nWhat has been said:\n${heard.slice(-5).join('\n')}`, fb, (t) => G.ui.setLine(t), 0, 220, true)); return a?.text || fb; } catch (e) { return fb; } };
  const voice = (x, t) => { x.speak?.(Math.min(6, 1 + t.length * 0.045)); heard.push(`${x.name}: ${t}`); };
  let speaker = who, line = `${pick(['Friends.', 'Good afternoon.', 'Let us begin.'])} The question on the board is this: ${n.q} ${fill(pick(PRO), who)}`, last = who, you = null, turn = 0;
  voice(who, line);
  G.talking = who; G.activity = 'At the Academy colloquium';
  const esc = (e) => { if (e.code === 'Escape' && !G.ui.choices) { e.stopPropagation(); e.preventDefault(); leave(); return; } if (e.code === 'Escape' && G.ui.choices && G.ui.choices.some((c) => /^Leave/.test(c.t))) { e.stopPropagation(); e.preventDefault(); G.ui.pick(G.ui.choices.findIndex((c) => /^Leave/.test(c.t))); } };
  window.addEventListener('keydown', esc, true);
  try {
  // the argument runs on its own, like a sitting: each line stays up while it is spoken and read, then the floor passes.
  // You only act to back one side, follow the other, say something in your own words, or leave. While you are typing it waits.
  const flow = (o) => new Promise((done) => {
    let t = 0; const ms = Math.max(5200, String(o.line || '').length * 62);
    const tick = () => { const a = document.activeElement; if (a && G.ui.dEl?.contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.value) { t = setTimeout(tick, 1200); return; }
      const res = G.ui._res; if (!res) return; G.ui.choices = null; G.ui._res = null; res('auto'); };
    G.ui.say(o).then((v) => { clearTimeout(t); done(v); }); t = setTimeout(tick, ms);
  });
  // it never runs out: every few exchanges the work moves, sometimes something new turns up, and the board takes the next question
  const advance = async () => {
    const AC = store(G), st = G.career.s, pct0 = AC.prog[n.id] || 0, gain = 0.03 + r() * 0.06;
    AC.prog[n.id] = pct0 + gain;
    let sum = `${pick(['Where are we, then?', 'Let me say where this leaves us.', 'A summing up, before we go on.'])} On \u201c${n.q}\u201d we are ${Math.round(Math.min(1, AC.prog[n.id]) * 100)} parts in a hundred of the way to an answer.`;
    if (AC.prog[n.id] >= 1) { AC.done[n.id] = st.day; delete AC.prog[n.id]; try { discovered(G, n); } catch (e) { } sum = `That settles it. ${n.name}: we have an answer, and it will be written up tonight.`; }
    // a lead, out of the argument: anything at all, tested like everything else
    if (r() < 0.45) { const fk = LEADS[n.f] ? n.f : pick(Object.keys(LEADS)), L = pick(LEADS[fk]), real = r() < 0.3;
      if (!AC.gen.some((x) => x.name === L[0] && !AC.done[x.id])) { genAdd(AC, { id: genId(AC), f: fk, name: L[0], short: L[0], effort: 4 + Math.floor(r() * 4), needs: [], fx: real ? pick(['materials', 'energy', 'info', 'health', 'none']) : 'none', q: L[1] + '?'.replace(/\?\?$/, '?'), blurb: `It came up at the colloquium on ${n.name}. Most leads like it turn out to be errors in the apparatus or the reasoning. Some do not.`, anomaly: true, real, by: 'the colloquium', d: st.day, depth: (n.depth || 0) + 1 });
        sum += ` And something new: ${pick(B.concat(A)).name.split(' ')[0]} wants a lead looked into: ${L[0].toLowerCase()}. ${L[1]}. It goes on the board as its own programme.`; G.ui.toast?.(`A new lead at the Academy: ${L[0]}.`, '', 4000); } }
    // the next open question, and the room re-sorts itself around it
    const opts = frontier(G).filter((x) => x.id !== n.id && !AC.done[x.id]);
    if (opts.length) { n = opts[Math.floor(r() * Math.min(opts.length, 6))]; const rd = readings(G, n), all = fellows(G), sd = sideOf(G, who, n);
      co.n = n; co.mine = rd[sd].t; co.other = rd[1 - sd].t; const against = all.filter((x) => x !== who && sideOf(G, x, n) !== sd); B.splice(0, B.length, ...(against.length ? against.slice(0, 3) : all.filter((x) => x !== who).slice(0, 1)));
      sum += ` Next on the board: ${n.q}`; }
    return sum;
  };
  for (;;) {
    const side = (x) => (A.includes(x) ? 'at the board' : 'against the board');
    const r2 = await flow({ name: speaker.name, role: `Fellow, ${side(speaker)} \u00b7 the colloquium`, line, you, note: `${fn(who)} holds that ${co.mine}. ${B.map(fn).join(', ')} ${B.length > 1 ? 'hold' : 'holds'} that ${co.other}.`,
      choices: [{ t: `Back ${fn(who)}`, sub: co.mine }, { t: `Follow ${fn(B[0])}\u2019s logic`, sub: co.other }, { t: 'Leave the colloquium' }], ask: 'Say something to the room\u2026' });
    you = null;
    if (r2 === 2 || r2 == null) break;
    if (r2 === 'auto' && ++beats % 6 === 0) { speaker = who; line = await advance(); last = B[0] || who; voice(who, line); continue; }
    if (r2 === 'auto') {   // the floor passes to someone on the other side of whoever just spoke
      const other = A.includes(last) ? B : A, nx = other[turn++ % other.length], fb = fill(pick(A.includes(nx) ? PRO : CON), nx, last);
      line = '\u2026'; speaker = nx; line = await live(nx, `You are at a colloquium of the Academy, arguing out loud with your colleagues. Answer ${last.name} in one to three sentences, in your own voice, holding to your reading.`, fb); last = nx; if (leaving) break; voice(nx, line); continue;
    }
    let said, lean;
    if (r2 === 0 || r2 === 1) { lean = r2 === 0 ? 'A' : 'B'; said = `I am with ${fn(r2 === 0 ? who : B[0])}: ${r2 === 0 ? co.mine : co.other}.`; }
    else { said = r2.text; const w = words(said), a = [...words(co.mine)].filter((x) => w.has(x)).length, b = [...words(co.other)].filter((x) => w.has(x)).length; lean = a > b ? 'A' : b > a ? 'B' : null; }
    you = `You: ${said}`; heard.push(`${G.seed.you.name} (from the gallery): ${said}`); G.career.note(`At the colloquium on ${n.name}: \u201c${said.slice(0, 120)}\u201d`);
    // whoever you went against answers you; if you only asked, the one at the board answers
    const ans = lean === 'A' ? B[turn++ % B.length] : lean === 'B' ? who : (A.includes(last) ? who : last);
    const fb = lean ? fill(pick(CON), ans, null).replace(/^friends, /i, '') : `${pick(['A fair question.', 'That is the heart of it.', 'Good. Let me answer that directly.'])} ${fill(pick(PRO), ans)}`;
    speaker = ans; line = await live(ans, `Someone in the gallery, ${G.seed.you.name} (${G.address}), has just said to the room: "${said}". Answer them directly, out loud, in one to three sentences, in your own voice and from your reading${lean ? ', which they have just argued against' : ''}.`, fb); last = ans; if (leaving) break; voice(ans, line);
    if (lean) {   // and the side you backed takes heart and comes back
      const ally = lean === 'A' ? who : B[0], fb2 = fill(pick(BACK), ally);
      const r3 = await flow({ name: ans.name, role: `Fellow, ${side(ans)}`, line, you, choices: [{ t: 'Leave the colloquium' }] }); if (r3 == null || r3 === 0) break;
      you = null; speaker = ally; line = await live(ally, `${G.seed.you.name} in the gallery has just backed your reading. Pick up the argument against ${ans.name}, one or two sentences.`, fb2); last = ally; if (leaving) break; voice(ally, line);
    }
  }
  } finally { window.removeEventListener('keydown', esc, true); G.ui.endTalk(); G.talking = null; G.activity = null; G.voices?.stop?.(); }
  G.career.log(`You sat in on the colloquium on ${n.name}.`, 'academy');
  G.ui.toast('You leave the colloquium. They are still at it behind you.', '', 3500);
}
