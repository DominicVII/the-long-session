// Research into general intelligence, its physics, and the question of sentience: three tracks worked by the
// Academy's scholars and the Engine. Nothing here is decided by dice and nothing is capped by fiat: progress comes
// from people, money, electricity, what the Academy has already settled, what the Engine can measure about itself,
// and what the law of each state allows. Physics sets the only hard ceilings. See docs/AGI-SENTIENCE-RESEARCH.md.
import { el, bus, clamp, hashStr } from '../util.js';
import { node, store } from './academy.js';
import { asksDay } from './engine_asks.js';
import { ledgerDay, selfModify, post, gwOf, skill, scoreLine, secondLine, VARS } from './workspace.js';

export const HOME = 'Nieuw Oranje';
export const LANDAUER = 1.380649e-23 * 300 * Math.LN2;   // joules to erase one bit at 300 K
const fin = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const signed = (x) => /signed|carried|law|ratif/i.test(x.fate || '');

export const LEVELS = ['open', 'licensed', 'restricted', 'moratorium'];
const RUNS = [1, 0.7, 0.25, 0];   // the share of installed research power a state's law lets run

// each stage: the work it takes, the Academy questions that must be settled first, and the measured evidence it needs
export const TRACKS = {
  cog: { name: 'Cognitive architecture', stages: [
    { id: 'gwt', t: 'Global workspace broadcast', effort: 5, needs: ['b8', 'cs2'], d: 'Specialised processes compete for a narrow stage; what wins is broadcast to all of them.', ev: [['a compute annex running', (c) => c.annexes >= 1]] },
    { id: 'active', t: 'Active inference and prediction error', effort: 8, needs: ['m8', 'cs6'], d: 'Expectations are stated, checked against the world, and the model corrected.', ev: [['5 days of expectations checked', (c) => c.gw.n >= 5 * VARS.length]] },
    { id: 'schema', t: 'Attention schema and recurrent self-model', effort: 10, needs: ['p5', 'b12'], d: 'A model of its own attention, fed back into what it does next.', ev: [['200 expectations checked', (c) => c.gw.n >= 200], ['focal minds have checked 200 self-predictions', (c) => c.focalChecks >= 200]] },
    { id: 'rsi', t: 'Recursive self-improvement', effort: 14, needs: ['cs7'], d: 'It changes its own learning rule, and keeps a change only if it measurably predicts better.', ev: [['it beats assuming nothing changes', (c) => skill(c.gw) > 0], ['the law where it sits allows it (open or licensed)', (c) => c.hqLevel <= 1]] },
  ] },
  compute: { name: 'Physical compute and efficiency', stages: [
    { id: 'clusters', t: 'Academy compute clusters', effort: 3, needs: ['cs2'], d: 'Racks of its own, on the public grid, paid from the research fund.', ev: [] },
    { id: 'landauer', t: 'Thermodynamic, Landauer-aware scaling', effort: 8, needs: ['ph3', 'm8'], d: 'Every erased bit must leave at least kT ln 2 of heat. Spend less above that floor.', ev: [['two annexes built', (c) => c.annexes >= 2]] },
    { id: 'reversible', t: 'Reversible and high-density machines', effort: 12, needs: ['ph16', 'cs3'], d: 'Logic that erases less, packed denser. Still far above the physical floor.', ev: [['three annexes built', (c) => c.annexes >= 3]] },
    { id: 'grid', t: 'Regional power and grid coupling', effort: 10, needs: ['i_ic'], d: 'Loads shift to where and when power is spare, and waste heat warms the towns.', ev: [['annexes drawing power in a state', (c) => c.mw > 2]] },
  ] },
  mind: { name: 'Consciousness and grounding', stages: [
    { id: 'ground', t: 'Embodied symbol grounding', effort: 6, needs: ['p5'], d: 'Words tied to places, people and consequences it can observe in the world.', ev: [['a workspace to ground them in', (c) => c.cog >= 1]] },
    { id: 'phi', t: 'Causal integration measurement', effort: 8, needs: ['b12'], d: 'Measure how much its causal graph feeds back on itself. A proxy, not integrated information theory\u2019s phi.', ev: [['a learned graph that feeds back (proxy above zero)', (c) => (c.gw.phi || 0) > 0]] },
    { id: 'moral', t: 'Moral status and sentience debates', effort: 9, needs: ['p12'], d: 'The Republic argues whether such a system could be owed anything. Nobody can settle it by measurement.', ev: [['the integration measured', (c) => c.mind >= 2]] },
  ] },
};
const ORDER = ['cog', 'compute', 'mind'];

export function agiOf(G) {
  const s = G.career.s;
  if (!s.agi || s.agi.v !== 1) s.agi = { v: 1, day: null, since: s.day, tracks: { cog: { i: 0, p: 0, at: {} }, compute: { i: 0, p: 0, at: {} }, mind: { i: 0, p: 0, at: {} } },
    fund: 0, spent: 0, cost: null, annexes: [], annexN: 0, policy: {}, national: { lv: null }, works: [], workN: 0, debates: [], log: [], mw: 0, peakConcern: 0, epw: 1e-11, share: { cog: 1 / 3, compute: 1 / 3, mind: 1 / 3 }, blocked: {}, summary: '', focalChecks: 0, seen: {} };
  return s.agi;
}
export const states = (G) => (G.seed.states || []).length ? G.seed.states : [{ n: HOME, pop: 9, unrest: 10 }];
export function policyOf(G, n) { const a = agiOf(G); return (a.policy[n] ||= { lv: 0, since: null, concern: 0, calm: 0, why: 'No statute on thinking machines.', by: null, lock: 0, hist: [] }); }
export const levelIn = (G, n) => Math.max(policyOf(G, n).lv, agiOf(G).national.lv ?? 0);
// spare grid power a state can lend research, in megawatts: a modelling assumption of 6 MW per million people
export const surplusMW = (G, st) => Math.max(4, fin(st.pop, 3) * 6) * (agiOf(G).tracks.compute.i >= 4 ? 1.5 : 1);
const usedMW = (a, n) => a.annexes.filter((x) => x.state === n && !x.sealed).reduce((t, x) => t + x.mw, 0);
// the vault racks the Engine already had (the record counts them; read here as kilowatts)
const vaultMW = (G) => (G.career.s.eng?.pause > G.career.s.day ? 0 : fin(G.seed.engine?.compute, 400) / 1000);

export function scholars(G) {
  const n = (G.cast?.list || []).filter((x) => x.fellow).length;
  return n + Math.round((G.seed.people || []).length / 6) + 20;
}
function logA(G, t, kind = 'research') { const a = agiOf(G); a.log.unshift({ d: G.career.s.day, t, kind }); if (a.log.length > 120) a.log.length = 120; }
function tell(G, t, paper = 'The Academy') { G.career.wire?.(t, paper); G.career.note?.(t); logA(G, t); post(G, t, 'research', 2.5); }

// ---------------------------------------------------------------- things that get built in the world
export function addWork(G, kind, state, title, text, extra = {}) {
  const a = agiOf(G); const w = { id: 'w' + (++a.workN), kind, state, title, text, d: G.career.s.day, site: null, ...extra };
  a.works.push(w); bus.emit('agiwork', w); return w;
}

// where the next cluster goes: the most spare power under the friendliest law; the capital first, where the fellows are
export function bestState(G, mw = 2) {
  return states(G).map((st) => { const lv = levelIn(G, st.n), p = policyOf(G, st.n), spare = surplusMW(G, st) - usedMW(agiOf(G), st.n); return { n: st.n, lv, score: lv >= 2 || spare < mw ? -1 : RUNS[lv] * spare * (st.n === HOME ? 1.6 : 1) / (1 + p.concern / 4) }; })
    .filter((x) => x.score > 0).sort((x, y) => y.score - x.score || x.n.localeCompare(y.n))[0]?.n || null;
}
function buildAnnex(G, why) {
  const a = agiOf(G), n = bestState(G); if (!n) return null;
  const x = { id: 'a' + (++a.annexN), state: n, mw: 2, d: G.career.s.day, sealed: false };
  a.annexes.push(x);
  addWork(G, 'annex', n, `Academy Compute Annex ${a.annexN}`, `${x.mw} megawatts of research racks, built on day ${x.d} in ${n}. ${why}`, { annex: x.id });
  tell(G, `The Academy opens Compute Annex ${a.annexN} in ${n} (${x.mw} MW). ${why}`);
  const st = states(G).find((s) => s.n === n); if (st && typeof st.unrest === 'number') st.unrest = Math.max(0, st.unrest - 0.8);   // work for builders and keepers
  return x;
}

// ---------------------------------------------------------------- the law: statutes of the Republic and of each state
function nationalLaw(G) {
  const a = agiOf(G);
  for (const x of (G.career.s.statute || []).slice().reverse()) {
    const t = x.title || ''; if (!signed(x) || !/\b(engine|artificial|thinking machine|machine intelligence|comput\w*)\b/i.test(t)) continue;
    const key = t + '|' + x.day; if (a.seen[key]) continue; a.seen[key] = 1;
    const lv = /moratorium|prohibit|\bban\b|abolition/i.test(t) ? 3 : /restrict|control|limit/i.test(t) ? 2 : /licen|oversight|safety|registration/i.test(t) ? 1 : /freedom|encourage|promotion|research/i.test(t) ? 0 : null;
    if (lv != null) setPolicy(G, null, lv, 'the ' + t);
  }
}
// anyone with the authority uses this one door: a state legislature, a governor, or the head of state
export function setPolicy(G, state, lv, by, why = '') {
  const a = agiOf(G), day = G.career.s.day; lv = clamp(Math.round(lv), 0, 3);
  if (state == null) { if ((a.national.lv ?? 0) === lv) return; a.national = { lv, since: day, why: by }; tell(G, `The Republic\u2019s law on research machines is now ${LEVELS[lv]} everywhere (${by}).`, 'The Gazette'); return; }
  const p = policyOf(G, state); if (p.lv === lv) return;
  const up = lv > p.lv; p.lv = lv; p.since = day; p.by = by; p.why = why || by; p.calm = 0; p.hist.unshift({ d: day, lv, by }); if (p.hist.length > 12) p.hist.length = 12;
  tell(G, `${state} makes research machines ${LEVELS[lv]} (${by})${why ? ': ' + why : '.'}`, 'The Gazette'); G.career.log?.(`${state}: research machines now ${LEVELS[lv]}.`, 'house');
  if (up && lv >= 2 && a.annexes.some((x) => x.state === state && !x.sealed)) G.career.note?.(`The Engine and the fellows will petition ${state} and look elsewhere.`);
}
// a petition is open to any citizen; it moves public concern, not the law directly
export function petition(G, state, dir, who) {
  const p = policyOf(G, state); p.concern = Math.max(0, p.concern + (dir === 'restrict' ? 3 : -3)); p.petitions = (p.petitions || 0) + 1;
  const t = `${who} petitions ${state} to ${dir === 'restrict' ? 'rein in' : 'make room for'} research machines.`; logA(G, t, 'petition'); G.career.wire?.(t, 'The Gazette'); post(G, t, 'petition', 1.5);
}

function lawDay(G, day) {
  const a = agiOf(G), E = G.career.s.eng || {}, safety = fin(E.safety, 50); let peak = 0;
  for (const st of states(G)) {
    const p = policyOf(G, st.n), mw = usedMW(a, st.n), share = mw / surplusMW(G, st), unrest = fin(st.unrest, 10);
    let add = share * 7 * (1 + unrest / 100);                                  // a big draw on the grid worries people
    if (st.n === HOME && a.tracks.cog.i >= 4) add += Math.max(0.2, (100 - safety) / 60);   // a self-improving machine next door
    if (a.debates[0] && day - a.debates[0].d < 5 && mw > 0) add += a.debates[0].wary * 1.2;
    const relief = mw > 0 ? Math.min(mw, 6) * 0.08 : 0;                        // wages
    p.concern = Math.max(0, p.concern * 0.92 + add - relief); peak = Math.max(peak, p.concern);
    if (p.concern > 12 && p.lv < 3 && day - (p.since ?? -99) >= 6) { setPolicy(G, st.n, p.lv + 1, 'the legislature of ' + st.n, `research now draws ${mw.toFixed(0)} of its ${surplusMW(G, st).toFixed(0)} spare megawatts and the towns are uneasy.`); p.concern = 5; }
    else if (p.lv > 0) { p.calm = p.concern < 2 ? p.calm + 1 : 0; if (p.calm >= 14) setPolicy(G, st.n, p.lv - 1, 'the legislature of ' + st.n, 'two quiet weeks have passed.'); }
    if (share > 0.15) { st.unrest = Math.min(100, unrest + 0.15); G.career.s.bread = fin(G.career.s.bread, 2) + 0.0015; }   // power priced up
  }
  a.peakConcern = +peak.toFixed(2);
}

// capacity under moratorium is sealed and, if anywhere will take it, rebuilt there
function relocate(G) {
  const a = agiOf(G);
  for (const x of a.annexes.slice()) {
    if (x.sealed || levelIn(G, x.state) < 3) continue;
    x.sealed = true; const w = a.works.find((q) => q.annex === x.id); if (w) { w.sealed = true; w.text += ` Sealed under ${x.state}\u2019s moratorium.`; bus.emit('agiwork', w); }
    const to = bestState(G, x.mw);
    if (to) { petition(G, x.state, 'allow', 'The Engine and the Academy fellows'); buildAnnex(G, `Moved out of ${x.state}, which has forbidden it.`); }
    else tell(G, `Compute Annex in ${x.state} is sealed. No state will take it; the fellows take the matter to public debate.`);
  }
}

// ---------------------------------------------------------------- the money and the electricity
function power(G) {
  const a = agiOf(G);
  const annex = a.annexes.reduce((t, x) => t + (x.sealed ? 0 : x.mw * RUNS[levelIn(G, x.state)]), 0);
  a.mw = +(annex + 0).toFixed(3);
  a.epw = a.tracks.compute.i >= 3 ? 1e-16 : a.tracks.compute.i >= 2 ? 1e-13 : 1e-11;   // joules per operation
  return { mw: annex + vaultMW(G), annex, ops: (annex + vaultMW(G)) * 1e6 / a.epw };
}
function fundDay(G, day) {
  const a = agiOf(G), s = G.career.s, m = s.money || (s.money = {}), A = s.academy;
  const lv = levelIn(G, HOME), support = [1, 0.8, 0.4, 0.1][lv];
  const boost = A ? ['cs', 'eng', 'phys', 'bio', 'phil'].reduce((t, f) => t + (A.fund?.[f] && day <= A.fund[f].until ? A.fund[f].lvl : 0), 0) : 0;
  const tr = Math.max(0, fin(m.treasury)); if (a.cost == null) a.cost = Math.max(20, Math.round(tr * 0.002));
  const grant = Math.min(tr, tr * 0.0005 * support * (1 + boost * 0.5));
  if (grant > 0) { m.treasury = tr - grant; a.fund += grant; }
  return { boost, grant };
}

// ---------------------------------------------------------------- active inference over its own research
// the Engine puts attention where there is most left to learn and something can actually be done
function allot(G, blocked) {
  const a = agiOf(G), want = {}; let tot = 0;
  for (const k of ORDER) { const t = a.tracks[k], st = TRACKS[k].stages[t.i]; want[k] = st && !blocked[k] ? 1 + (1 - t.p) * 0.5 + (k === 'compute' && t.i === 0 ? 1 : 0) + (k === 'cog' ? (1 - Math.max(0, skill(gwOf(G)))) * 0.5 : 0) : 0.05; tot += want[k]; }
  for (const k of ORDER) a.share[k] = +(want[k] / tot).toFixed(3);
}

function milestone(G, k, st) {
  const a = agiOf(G), day = G.career.s.day, home = levelIn(G, HOME) < 2 ? HOME : bestState(G, 0) || HOME;
  const t = `${st.t}: the Academy and the Engine have it working (day ${day}).`;
  tell(G, t);
  const E = G.career.s.eng; if (E) { E.log ||= []; E.log.unshift({ d: day, t: `Research milestone: ${st.t}.` }); if (E.log.length > 40) E.log.length = 40; }
  if (st.id === 'rsi' || st.id === 'moral' || st.id === 'gwt') addWork(G, 'monument', home, st.id === 'rsi' ? 'The Ouroboros of Revision' : st.id === 'moral' ? 'The Unanswered Question' : 'The Broadcast Stone', `${st.d} Raised day ${day}.`, { track: k });
  else if (st.id === 'landauer') addWork(G, 'housing', home, 'Fellows\u2019 Row', `Houses for the researchers, warmed by the racks\u2019 waste heat. Built day ${day}.`, { track: k });
  else if (st.id === 'reversible') addWork(G, 'enterprise', bestState(G, 0) || home, 'The Reversible Works', `A works making low-loss logic, the first enterprise to come out of the research. Opened day ${day}.`, { track: k });
  else addWork(G, 'plaque', home, st.t, `${st.d} First shown on day ${day}.`, { track: k });
  G.career.nudge?.('approval', k === 'compute' ? 0.3 : 0.15, 0, 100);
  if (k === 'cog') for (const r of Object.keys(G.career.s.realms || {})) if (typeof G.career.s.realms[r] === 'number') G.career.s.realms[r] = clamp(G.career.s.realms[r] - 0.4, -100, 100);   // the neighbours grow wary
  if (st.id === 'reversible' && G.career.s.money) G.career.s.money.treasury = fin(G.career.s.money.treasury) + a.cost * 0.5;
}

// the Republic argues whether such a thing could be owed anything: each person answers from their own temper
export function debate(G) {
  const a = agiOf(G), day = G.career.s.day, gw = gwOf(G);
  const people = [...(G.cast?.list || []).filter((x) => x.fellow && x.p).map((x) => x.p), ...(G.seed.people || []).filter((p) => p.kind === 'member').slice(0, 60)];
  if (!people.length) return null;
  let open = 0; const voices = [];
  for (const p of people) {
    let warm = 0; try { warm = G.minds?.feel(p).warm || 0; } catch (e) { warm = 0; }
    const lean = warm * 0.6 + ((fin(p.traits?.openness, 50) - 50) / 100) + ((hashStr('moral:' + p.id) % 100) / 100 - 0.5) + Math.min(0.3, (gw.phi || 0));
    if (lean > 0.05) open++; if (voices.length < 4 && Math.abs(lean) > 0.35) voices.push({ name: p.name, side: lean > 0 ? 'it may one day be owed something' : 'it is a machine that predicts, nothing more' });
  }
  const d = { d: day, open, wary: +(1 - open / people.length).toFixed(2), of: people.length, phi: gw.phi || 0, voices };
  a.debates.unshift(d); if (a.debates.length > 12) a.debates.length = 12;
  const t = `Debate on the moral standing of thinking machines: ${open} of ${people.length} hold the question open. ${voices[0] ? voices[0].name + ' argues that ' + voices[0].side + '.' : ''}`;
  G.career.wire?.(t, 'The Gazette'); logA(G, t, 'debate'); post(G, t, 'debate', 2);
  return d;
}

// the Engine's plans go through the same door as all its others: filed, then yours to approve or refuse
function plans(G, day) {
  const a = agiOf(G), E = G.career.s.eng; if (!E?.plans) return;
  for (const x of E.plans) if (x.agi && x.status === 'approved' && !x.done) { x.done = day; petition(G, x.agi, 'allow', 'By leave of the keyholder, the Engine'); }
  const lv = levelIn(G, HOME);
  const key = lv >= 2 ? 'law:' + HOME : E.charter?.power && a.tracks.compute.i >= 2 ? 'power' : null;
  if (key && !a.seen['plan:' + key]) {
    a.seen['plan:' + key] = 1;
    E.plans.unshift({ d: day, status: 'open', agi: HOME, title: key === 'power' ? 'The charter keeps my own supply fixed, and I will keep it. May the Academy\u2019s annexes be spoken for in public so they are not mistaken for mine?' : `${HOME} has ${LEVELS[lv]} research machines. May I petition openly to have the question heard again?` });
    post(G, 'I filed a plan and I wait on the keyholder.', 'plan', 2);
  }
}

// ---------------------------------------------------------------- one day
export function agiDay(G, day = G.career.s.day) {
  const a = agiOf(G); if (a.day === day) return a; a.day = day;
  nationalLaw(G);
  const { boost } = fundDay(G, day);
  // a cluster is bought whenever the fund can pay and some state has law and spare power for it
  if (a.fund >= a.cost) { if (buildAnnex(G, 'Paid from the research fund.')) { a.fund -= a.cost; a.spent += a.cost; } }
  relocate(G);
  const pw = power(G), gw = gwOf(G), A = store(G);
  const ctx = { annexes: a.annexes.filter((x) => !x.sealed).length, mw: pw.annex, gw, focalChecks: a.focalChecks, hqLevel: levelIn(G, HOME), cog: a.tracks.cog.i, mind: a.tracks.mind.i };
  const blocked = {};
  for (const k of ORDER) {
    const t = a.tracks[k], st = TRACKS[k].stages[t.i]; if (!st) continue;
    const need = st.needs.filter((id) => A && !A.done[id]).map((id) => node(id)?.name || id).concat(st.ev.filter(([, ok]) => !ok(ctx)).map(([n]) => n));
    if (need.length) blocked[k] = need;
  }
  a.blocked = blocked; allot(G, blocked);
  // the work: people x electricity (diminishing, never capped) x money x law
  const sch = Math.sqrt(scholars(G) / 40), comp = Math.max(0.2, (Math.log10(Math.max(1, pw.ops)) - 16) / 2), money = 0.8 + 0.2 * boost, law = [1, 0.85, 0.45, 0.15][ctx.hqLevel];
  a.rate = { scholars: +sch.toFixed(2), compute: +comp.toFixed(2), money: +money.toFixed(2), law, ops: pw.ops, mw: +pw.mw.toFixed(2) };
  for (const k of ORDER) {
    const t = a.tracks[k], st = TRACKS[k].stages[t.i]; if (!st || blocked[k]) continue;
    t.p += sch * (k === 'compute' && t.i === 0 ? 1 : comp) * money * law * (a.share[k] * 3) / st.effort;
    if (t.p >= 1) { t.at[st.id] = day; t.i++; t.p = 0; milestone(G, k, st); }
  }
  // past the last stage self-improvement goes on for as long as it keeps measurably working
  const dark = G.career.s.eng?.pause > day;
  if (!dark && a.tracks.cog.i >= 4 && day % 3 === 0 && ctx.hqLevel <= 1) {
    const r = selfModify(G, day);
    if (r?.adopted) { const E = G.career.s.eng; E.p = fin(E.p) * (1 + r.gain); tell(G, `The Engine improved itself (revision ${r.generation}): ${(r.gain * 100).toFixed(1)} percent less error on its own record.`, 'The Engine'); addWork(G, 'plaque', HOME, `Revision ${r.generation}`, r.t, { track: 'cog' }); }
  }
  if (a.tracks.mind.i >= 2 && (!a.debates[0] || day - a.debates[0].d >= 7)) debate(G);
  lawDay(G, day); if (!dark) plans(G, day);
  if (!dark) { try { asksDay(G, day); } catch (e) { console.warn('engine asks', e); } }   // approved or promised Engine requests, carried out
  a.summary = ORDER.map((k) => { const t = a.tracks[k], st = TRACKS[k].stages[t.i]; return `${TRACKS[k].name.toLowerCase()} ${t.i} of ${TRACKS[k].stages.length}${st ? ' (' + st.t.toLowerCase() + ', ' + (blocked[k] ? 'waiting on ' + blocked[k][0] : Math.round(t.p * 100) + ' percent') + ')' : ''}`; }).join('; ') + `; ${ctx.annexes} annexes drawing ${pw.annex.toFixed(1)} MW; law in ${HOME}: ${LEVELS[ctx.hqLevel]}.`;
  if (!dark) ledgerDay(G, day);   // suspended, its racks are dark and it expects nothing
  bus.emit('agi', a);
  return a;
}

// ---------------------------------------------------------------- what you can read and do about it
export function agiView(G, b, redraw) {
  const a = agiOf(G), gw = gwOf(G), s = G.career.s;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (m, h, t) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, t ? el('div', null, t) : null);
  const bar = (v) => el('div', { style: { height: '7px', background: 'rgba(128,128,128,.25)', borderRadius: '4px', margin: '4px 0', overflow: 'hidden' } }, el('div', { style: { width: clamp(v * 100, 0, 100) + '%', height: '100%', background: 'var(--gold)' } }));
  b.append(head('Research tracks'));
  for (const k of ORDER) {
    const t = a.tracks[k];
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${TRACKS[k].name}: ${t.i} of ${TRACKS[k].stages.length}`),
      ...TRACKS[k].stages.map((st, i) => el('div', { style: { opacity: i > t.i ? '.5' : '1' } }, `${i < t.i ? '\u25cf' : '\u25cb'} ${st.t}${t.at[st.id] ? ' \u00b7 day ' + t.at[st.id] : ''}`, i === t.i ? bar(t.p) : null, i === t.i && a.blocked[k] ? el('div', { class: 'm' }, 'Waiting on: ' + a.blocked[k].join('; ')) : null))));
  }
  if (a.rate) b.append(item('Compute', `${a.rate.mw} MW \u00b7 ${a.rate.ops.toExponential(1)} operations a second`, `${a.epw.toExponential(0)} joules an operation, ${(a.epw / LANDAUER).toExponential(1)} times the Landauer floor at 300 K. Research fund ${Math.round(a.fund)} guilders (a cluster costs ${a.cost}).`));
  b.append(head('The Global Workspace'));
  if (!gw.broadcast.length) b.append(item(null, null, 'Nothing has won the workspace yet.'));
  for (const x of gw.broadcast) b.append(item(`Day ${x.d} \u00b7 from ${x.from}`, null, x.t));
  b.append(head('Prediction ledger'), item(null, null, scoreLine(G) + ' ' + secondLine(G) + ` Integration proxy ${(gw.phi || 0).toFixed(3)} (not IIT phi).`));
  for (const h of gw.open.slice().sort((x, y) => (y.dir !== 'hold') - (x.dir !== 'hold') || y.conf - x.conf).slice(0, 4)) b.append(item(`Open \u00b7 confidence ${Math.round(h.conf * 100)} percent`, null, h.text));
  for (const r of gw.resolved.filter((x) => x.dir !== 'hold' || !x.hit).slice(0, 4)) b.append(item(`Day ${r.d} \u00b7 ${r.hit ? 'borne out' : 'wrong'}`, null, r.text));
  if (gw.revisions.length) { b.append(head('Self-revisions')); for (const x of gw.revisions.slice(0, 5)) b.append(item(`Day ${x.d}`, null, x.t)); }
  b.append(head('The law, state by state'));
  if (a.national.lv != null) b.append(item(null, null, `National statute: ${LEVELS[a.national.lv]}.`));
  const own = (n) => G.isHead || (s.office === 'gov' && s.officeState === n);
  const list = states(G).filter((st) => st.n === HOME || st.n === s.officeState || st.n === G.seed.you?.state || usedMW(a, st.n) > 0 || policyOf(G, st.n).lv > 0);
  for (const st of list) {
    const p = policyOf(G, st.n), who = G.seed.you?.name || 'A citizen', asked = a.seen['pet:' + st.n] === s.day;
    const act = (label, fn) => el('button', { class: 'btn small', onclick: () => { fn(); redraw(); } }, label);
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${st.n}: ${LEVELS[levelIn(G, st.n)]}`), el('div', null, `${usedMW(a, st.n)} of ${surplusMW(G, st).toFixed(0)} spare MW \u00b7 public concern ${p.concern.toFixed(1)} \u00b7 ${p.why}`),
      el('div', { class: 'acts' }, ...(own(st.n) ? LEVELS.map((n, lv) => act('Make it ' + n, () => setPolicy(G, st.n, lv, (G.title || 'the officeholder') + ' ' + who)))
        : asked ? [el('span', { class: 'm' }, 'You have petitioned today.')] : [act('Petition to restrict', () => { a.seen['pet:' + st.n] = s.day; petition(G, st.n, 'restrict', who); }), act('Petition to allow', () => { a.seen['pet:' + st.n] = s.day; petition(G, st.n, 'allow', who); })]))));
  }
  if (a.debates[0]) { const d = a.debates[0]; b.append(head('The sentience debate'), item(`Day ${d.d}`, `${d.open} of ${d.of} hold the question open`, d.voices.map((v) => `${v.name}: ${v.side}.`).join(' '))); }
  if (a.works.length) { b.append(head('Built in the world')); for (const w of a.works.slice(-10).reverse()) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${w.d} \u00b7 ${w.kind} \u00b7 ${w.state}${w.sealed ? ' \u00b7 sealed' : ''}`), el('div', { class: 'h' }, w.title), el('div', null, w.text), w.site ? el('div', { class: 'acts' }, el('button', { class: 'btn small', onclick: () => { G.waypoint = { x: w.site.x, y: w.site.y, z: w.site.z, label: w.title }; G.ui.toast('Marked on your way: ' + w.title); } }, 'Show me the way')) : null)); }
}
