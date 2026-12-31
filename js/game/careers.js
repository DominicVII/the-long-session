import { weightOfName } from './benefactors.js';
// public stature earned by giving to the treasury: up to 6 points of the vote, by the same curve for every candidate
const benefactorSway = (G, name) => { let v = 0; try { v = Math.min(6, weightOfName(G, name) * 2); } catch (e) { v = 0; } const c = G.career?.s?.giving?.chest?.[name] || 0; return v + Math.min(7, Math.log10(1 + c / 400) * 3.2); };   // plus the war chest anyone has given to (giving.js)
// Careers and elections, as the original game ran them. Every Congress ends in an election, but an office is only
// on the ballot when its own term is out: the House every Congress, a governor and the head of state every two,
// the Senate every three. In between, the holder sits through a midterm and the country votes for everyone else.
// Standing for an office needs what the original asked of it (approval, standing, funds, terms served), and the
// law decides term limits; yours are as you left them (the limit on the chair abolished). Every seat in the
// Republic has a named holder from your record, and when a race changes hands, the register changes with it.
import { pickFor, poolOf } from './folk.js';
import { billFold } from './billtext.js';
import { callingGoals } from './whoever.js';
import { el, clamp, rng, lastName, bus, freeLast } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { fit, enact } from './state.js';

export const OFF = {
  house: { term: 1, t: 'the House', seek: 'a seat in the House', need: {} },
  gov: { term: 2, t: 'the Governor\u2019s chair', seek: 'the governorship', need: { approval: 56, funds: 60 } },
  senate: { term: 3, t: 'the Senate', seek: 'a seat in the Senate', need: { standing: 48, approval: 52, terms: 2 } },
  sov: { term: 4, t: 'the chair', seek: 'the chair itself', need: { standing: 62, approval: 60, funds: 150, terms: 3 } },
};
export const OFFICES = { sov: 'the head of state', house: 'the House', senate: 'the Senate', gov: 'a governor\u2019s chair', none: 'no office' };
const LIM = { sov: 'pres', house: 'house', senate: 'senate', gov: 'gov' };
const FROM_SAVE = { none: 'none', pres: 'sov', sov: 'sov', president: 'sov', house: 'house', member: 'house', senate: 'senate', senator: 'senate', gov: 'gov', governor: 'gov' };
const kindOf = (key) => (key === 'pres' ? 'sov' : key.startsWith('house:') ? 'house' : key.startsWith('gov:') ? 'gov' : /^sen2?:/.test(key) && !/^sen:(maj|min|ppt)$/.test(key) ? 'senate' : null);
const crownOf = (G) => /monarch|crown|king/i.test(G.seed.nation.form || '');
export const headTitle = (G) => (crownOf(G) ? 'Sovereign' : 'President');
const TL = (G) => G.seed.termLength || 52;
const congOf = (G, day) => Math.floor((Math.max(1, day ?? 1) - 1) / TL(G)) + 1;

// the register: every office and who has held it
export function reg(G) { const s = G.career.s; if (!s.reg) { s.reg = {}; for (const [key, title, hs] of G.seed.register || []) s.reg[key] = { title, holders: hs.map((h) => ({ ...h })) }; } return s.reg; }
export const holderOf = (G, key) => { const R = reg(G)[key]; if (!R) return null; for (let i = R.holders.length - 1; i >= 0; i--) if (R.holders[i].t == null) return R.holders[i]; return null; };
function seatTitle(G, key) { return reg(G)[key]?.title || key; }
function give(G, key, name, how, id = null) { const R = reg(G)[key] || (reg(G)[key] = { title: key, holders: [] }), h = holderOf(G, key), day = G.career.s.day; if (h) { h.t = day; h.h = how; } R.holders.push({ n: name, i: id, f: day + 1 }); if (R.holders.length > 8) R.holders.splice(0, R.holders.length - 8); }

// when the current term of a seat began, and whether it is out at the coming election
function termStart(G, key) { const s = G.career.s, h = holderOf(G, key), len = OFF[kindOf(key)]?.term || 1, cur = s.election.congress - 1, cf = Math.min(cur, congOf(G, h?.f)); return cf + Math.floor((cur - cf) / len) * len; }
export const isUp = (G, key) => { const k = kindOf(key); if (!k) return false; if (k === 'house') return true; return G.career.s.election.congress >= termStart(G, key) + OFF[k].term; };
const youKey = (G) => { for (const [k, R] of Object.entries(reg(G))) { if (!kindOf(k)) continue; const h = holderOf(G, k); if (h && (h.i === 'you' || h.n === G.seed.you.name)) return k; } return null; };
export function seatFor(G, office, state) {
  if (office === 'sov') return 'pres'; if (office === 'gov') return `gov:${state}`;
  if (office === 'senate') { const a = `sen:${state}`, b = `sen2:${state}`; return reg(G)[a] && isUp(G, a) ? a : reg(G)[b] && isUp(G, b) ? b : a; }
  const dist = state === G.seed.you.state ? (G.seed.youDist || 1) : 1; const k = `house:${state} ${dist}`; return reg(G)[k] ? k : Object.keys(reg(G)).find((x) => x.startsWith(`house:${state} `)) || k;
}

// the coming election, kept sound: a missing, malformed or impossible record is rebuilt from the last race, as the first one was
export function repairElection(G) {
  const s = G.career.s, seed = G.seed || {}, T = TL(G) || 52, e = s.election;
  const num = (v) => (typeof v === 'string' && v.trim() !== '' ? +v : v);
  let day = num(e?.day), cong = num(e?.congress);
  if (!Number.isFinite(day) || day < 1) { day = num(seed.lastRace?.d ?? seed.clock?.day); if (!Number.isFinite(day)) day = num(s.day) || 1; day += T; let guard = 0; while (day <= s.day && guard++ < 10000) day += T; }
  if (!Number.isFinite(cong) || cong < 1) cong = (num(seed.clock?.congress) || 1) + 1;
  day = Math.round(day); cong = Math.round(cong);
  if (!e || typeof e !== 'object' || e.day !== day || e.congress !== cong) s.election = { day, congress: cong };
  return s.election;
}
// the election after the one just held: always strictly after tomorrow, so a record left behind (a stale day, a night that failed) never keeps the calendar on election day
export function nextElection(G, day = G.career.s.day) {
  const s = G.career.s, T = TL(G) || 52, e = repairElection(G);
  let nextDay = e.day + T, nextCong = e.congress + 1, guard = 0;
  while (nextDay <= day + 1 && guard++ < 10000) { nextDay += T; nextCong++; }
  return { day: nextDay, congress: nextCong };
}
// begin the career from the record, the first time
export function careerOf(G) {
  const s = G.career.s, seed = G.seed;
  repairElection(G);
  if (!s.law) s.law = JSON.parse(JSON.stringify(seed.law || { limits: { house: 0, senate: 2, gov: 2, pres: 2, bench: 0 }, amended: [] }));
  if ((s.law.amended || []).includes('limits') && s.law.limits) s.law.limits.pres = 0;
  if (!s.office) {
    const k = youKey(G); s.office = k ? kindOf(k) : FROM_SAVE[String(seed.you.office || 'house').toLowerCase()] || 'house'; s.seatKey = k || seatFor(G, s.office, seed.you.state);
    s.officeState = s.office === 'sov' ? seed.you.state : (s.seatKey.split(':')[1] || seed.you.state).replace(/ \d+$/, '');
    if (s.office === 'none') { s.seatKey = null; s.officeState = seed.you.state; }
    else if (!holderOf(G, s.seatKey) || holderOf(G, s.seatKey).n !== seed.you.name) give(G, s.seatKey, seed.you.name, 'gave way', 'you');
    s.offTerms = {}; for (const [k2, v] of Object.entries(seed.you.officeTerms || {})) s.offTerms[FROM_SAVE[k2] || k2] = v; if (!s.offTerms[s.office]) s.offTerms[s.office] = 1;
    s.termsServed = seed.youTerms || 1; s.funds = seed.youFunds ?? 100;
  }
  if (s.office && s.office !== 'none' && !s.seatKey) s.seatKey = seatFor(G, s.office, s.officeState || seed.you.state);
  if (s.termsServed == null && seed.youTerms != null) s.termsServed = seed.youTerms;
  if (s.running && !s.running.key && s.running.office) s.running.key = seatFor(G, s.running.office, s.running.state || s.officeState || seed.you.state);
  // any sitting holder of any seat whose term is out stands again by default, the same for every seat and every holder
  if (s.running === undefined || (s.running === null && incumbentUp(G))) s.running = defaultRun(G);
  if (!s.camp) s.camp = { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 };
  return s;
}
const termLimited = (G, office) => { const s = G.career.s; if (office === 'sov' && (s.law?.amended || []).includes('limits')) return false; const lim = s.law?.limits?.[LIM[office]] || 0; return lim > 0 && (s.offTerms?.[office] || 0) >= lim && s.office === office; };
export function incumbentUp(G) { const s = G.career.s; return s.office !== 'none' && !!s.seatKey && !s._steppedDown && isUp(G, s.seatKey) && !termLimited(G, s.office); }
function defaultRun(G) { const s = G.career.s; if (s.office === 'none' || !s.seatKey) return null; if (!isUp(G, s.seatKey) || termLimited(G, s.office)) return null; return { office: s.office, state: s.officeState, key: s.seatKey }; }
export const midterm = (G) => { const s = careerOf(G); return s.office !== 'none' && s.seatKey && !isUp(G, s.seatKey); };
// can you stand for it? (what the original asked)
export function eligible(G, office, state) {
  const s = careerOf(G), n = OFF[office].need, funds = (s.funds || 0) + (s.camp?.spent || 0) / 10, why = [];
  if (termLimited(G, office)) why.push(`term-limited (${s.law.limits[LIM[office]]} terms)`);
  const key = seatFor(G, office, state), incSelf = s.office === office && key === s.seatKey;
  if (!incSelf) {
    if (n.approval && s.approval < n.approval) why.push(`approval ${n.approval}`); if (n.standing && s.standing < n.standing) why.push(`standing ${n.standing}`);
    if (n.funds && funds < n.funds) why.push(`funds ${n.funds}`); if (n.terms && (s.termsServed || 0) < n.terms) why.push(`${n.terms} terms served`);
  } if (office !== 'house' && !isUp(G, key) && key !== s.seatKey) why.push('not up this time');
  if (office !== 'house' && key === s.seatKey && !isUp(G, key)) why.push('your own term is not out');
  return { ok: !why.length, why, key };
}
export function nameOfHead(G) { return holderOf(G, 'pres')?.n || 'the incumbent'; }

// what you are called: your seat's own title, and the head of state's style
export function applyTitle(G) {
  const s = careerOf(G), you = G.seed.you, last = String(you.name).trim().split(/\s+/).pop(), head = headTitle(G);
  G.headTitle = head; G.isHead = s.office === 'sov'; s.headName = G.isHead ? null : nameOfHead(G);
  if (s.office === 'sov') { G.title = head; G.address = head === 'Sovereign' ? 'Your Majesty' : 'Mr. President'; }
  else if (s.office === 'house') { G.title = seatTitle(G, s.seatKey); G.address = `Representative ${last}`; }
  else if (s.office === 'senate') { G.title = seatTitle(G, s.seatKey); G.address = `Senator ${last}`; }
  else if (s.office === 'gov') { G.title = seatTitle(G, s.seatKey); G.address = `Governor ${last}`; }
  else { G.title = you.calling && you.role ? you.role : 'a private citizen'; G.address = /justice/i.test(you.role || '') ? `Justice ${last}` : /marshal|sheriff/i.test(you.role || '') ? `Marshal ${last}` : you.name; }
  bus.emit('title', G.title);
}

// what the day asks of whoever you are
export function officeGoals(G, s) {
  const bill = s.bill?.title || 'the bill', ev = s.events || [];
  const keep = (k) => ev.filter((e) => k.includes(e.key) || String(e.key || '').startsWith('pongclassic:'));
  if (s.office === 'sov') return;   // the head of state's day is the one the game was built on
  if (s.office !== 'sov') s.events = keep(['visit', 'esopus']);          // delegations call on the head of state, not on you
  const G0 = [];
  const vt = !s.bill?.stage || s.bill.stage === 'vote', inC = s.bill?.stage === 'committee', hearT = inC ? `Sit the committee hearing on the ${bill} (day ${s.bill.stageDay} of ${s.bill.plan.committee}${s.bill.stageDay >= s.bill.plan.committee ? ', the committee votes' : ''})` : 'Sit your committee\u2019s hearing';
  if (s.office === 'house') G0.push(...(vt ? [{ key: 'vote', t: `Vote on the ${bill} at 5 pm (H \u2192 Floor, or from your seat)`, room: 'floor' }] : [{ key: 'pos', t: `Take a position on the ${bill}: the House votes on day ${s.bill.voteDay} (H \u2192 Floor)`, room: 'floor' }]), { key: 'hearing', t: hearT, room: 'committee' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer the mail from home' });
  else if (s.office === 'senate') G0.push(...(s.senateBill && s.senateBill.voteDay === s.day ? [{ key: 'svote', t: `The Senate votes on the ${s.senateBill.title} this evening`, room: 'senate' }] : [{ key: 'svote', t: `Take your position on the ${bill} before it reaches the Senate (H \u2192 Floor)`, room: 'senate' }]), { key: 'hearing', t: hearT, room: 'committee' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer your mail' });
  else if (s.office === 'gov') { s.stateDesk = stateActs(G, s); G0.push({ key: 'statedesk', t: `Sign or veto ${s.officeState}\u2019s acts at your office in Esopus (the counter on Main Street)`, room: 'district' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer your mail' }); }
  else if (G.seed.you.calling) return callingGoals(G, s);   // a justice, a reporter, a teacher: their own day (whoever.js)
  else G0.push({ key: 'mail', t: 'Answer your mail' });
  if (s.running && s.election.day - s.day <= 10) G0.push({ key: 'camp', t: `Campaign for ${OFF[s.running.office]?.seek || 'office'}: election in ${s.election.day - s.day} days` });
  s.goals = G0.map((g) => ({ ...g, done: false }));
}

// a governor's acts: what the state legislature sent up this week
function stateActs(G, s) {
  const r = rng('state' + s.day), st = s.officeState;
  // the General Assembly's bills: what a state can do for itself, written out as bills, carried by people of the state
  const what = [
    ['the levees on the river', 'Levee', 'the rivers', (c) => [`${c(8, 40)} miles of state levee raised and kept by the counties, at the State\u2019s cost`, `a County River Warden in each county on the river, paid ${c(1, 3)} guilders a day`, 'no new building below the high-water mark of the last flood']],
    ['the county roads', 'Roads', 'the roads', (c) => [`${c(20, 90)} miles of county road graded and metalled before the winter`, 'a road tax of one day\u2019s labour a year, or its value in money', 'the work let by sealed bid in each county']],
    ['the schools in the valley', 'Schools', 'the schools', (c) => [`a schoolhouse within ${c(2, 5)} miles of every child in the State`, `teachers paid not less than ${c(18, 30)} guilders a month`, 'the school year fixed at six months, beginning after the harvest']],
    ['the state militia', 'Militia', 'the militia', (c) => [`the State militia mustered ${c(2, 4)} times a year`, 'the officers elected by the companies and commissioned by the Governor', 'the arsenal at the capital put under a keeper answerable to the Assembly']],
    ['market licences', 'Markets', 'commerce', (c) => [`a licence of ${c(2, 9)} guilders a year for every stall on a public market`, 'weights and measures inspected twice a year', 'the licence money paid to the town where the market stands']],
    ['the hospitals', 'Hospitals', 'the public health', (c) => [`a county hospital of not less than ${c(12, 40)} beds in each county seat`, 'the poor treated without charge on a magistrate\u2019s order', 'a State Board of Health to inspect wells and dairies']],
  ];
  let pool = []; try { pool = poolOf(G, st) || []; } catch (e) { }
  const nm = (i) => (pool.length ? pool[Math.floor(r() * pool.length)] : null) || `${r.pick(G.seed.namePool?.first || ['Anna'])} ${r.pick(G.seed.namePool?.last || ['Visser'])}`;
  return [0, 1].map((i) => { const [d, w, dom, cl] = r.pick(what), c = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), cost = Math.round(100 + r() * 500), sp = nm(i);
    return { id: 100 + (s.day * 2 + i) % 900, stateLeg: true, state: st, title: `${st} ${w} ${r.pick(['Act', 'Relief Act', 'Authorization'])}`, about: d, domain: dom, cost, lean: Math.round((r() - 0.5) * 60),
      sponsor: typeof sp === 'string' ? sp : sp.name || String(sp), clauses: cl(c), why: r.pick([`The members from the river counties have pressed for it since the spring.`, `It came to the Assembly by petition, with ${c(400, 3000)} names.`, `The county commissioners asked for it at their convention.`]), introDay: Math.max(1, s.day - c(3, 12)), house: [c(40, 70), c(10, 40)] }; });
}

// the head of state, when it is not you, signs what reaches their desk
export function headSignDecision(G, s, a) {
  const headParty = (G.seed?.people || []).find((p) => p.name === s.headName)?.party || s.headParty || 'FED';
  const sameParty = a.party && a.party === headParty ? 0.24 : (a.party && a.party !== 'IND' ? -0.14 : 0);
  const hMargin = Array.isArray(a.house) && (a.house[0] + a.house[1]) > 0 ? (a.house[0] - a.house[1]) / (a.house[0] + a.house[1]) : 0;
  const sMargin = Array.isArray(a.senate) && (a.senate[0] + a.senate[1]) > 0 ? (a.senate[0] - a.senate[1]) / (a.senate[0] + a.senate[1]) : 0;
  const fiscalDrag = (a.cost || 0) > 400 && (s.money?.treasury ?? 1000) < 500 ? -0.16 : 0;
  const reliefBoost = /relief|grain|bread|harbour/i.test(a.title || '') && (s.bread || 2) > 2.2 ? 0.14 : 0;
  const pubBoost = ((s.approval ?? 60) - 50) / 250 + ((s.mood ?? 0) / 200);
  const prob = clamp(0.56 + sameParty + hMargin * 0.35 + sMargin * 0.25 + fiscalDrag + reliefBoost + pubBoost, 0.08, 0.96);
  const seedSalt = G.seed?.from?.seedNo ?? s.saveSeed ?? 0;
  const sign = rng('hs:' + a.id + ':' + s.day + ':' + seedSalt)() < prob;
  return { sign, prob: Math.round(prob * 100) / 100, headParty };
}

export function headSigns(G, s) {
  if (s.office === 'sov' || !s.desk?.length) return;
  for (const a of s.desk) {
    const { sign } = headSignDecision(G, s, a);
    enact(s, { title: a.title, day: s.day, text: { id: a.id, domain: a.domain, sponsor: a.sponsor, state: a.state, why: a.why, cost: a.cost, clauses: (a.clauses || []).slice(0, 8), house: a.house, senate: a.senate }, fate: sign ? `signed by ${G.headTitle} ${lastName(s.headName || '')}` : `vetoed by ${G.headTitle} ${lastName(s.headName || '')}` });
    G.career.note(`${G.headTitle} ${s.headName} ${sign ? 'signed' : 'vetoed'} the ${a.title}.`);
  }
  s.desk = [];
}

// ---------------------------------------------------------------- campaigning
export function projection(G) {
  const s = careerOf(G), c = s.camp, run = s.running; if (!run) return null;
  const camp = Math.min(8, c.spent / 250) + Math.min(6, c.rallies * 1.5) + Math.min(6, c.doors * 0.8) + Math.min(3, c.posts * 0.3) + Math.min(4, c.ads * 1);
  const inc = run.key === s.seatKey ? 3 : 0, reach = run.office === 'sov' ? -4 : run.office === 'senate' ? -1.5 : 0;
  return clamp(50 + (s.approval - 50) * 0.34 + (s.standing - 50) * 0.12 + s.mood * 0.12 + camp + inc + reach, 5, 95);
}

// ---------------------------------------------------------------- election night: every seat whose term is out
export async function electionNight(G) {
  const C = G.career, s = careerOf(G), seed = G.seed, r = rng('election' + s.election.day), run = s.running, E = s.election.congress, day = s.day;
  const mine = seed.you.party, parties = Object.keys(seed.parties || {}).filter((k) => k !== 'IND'), other = (k) => parties.find((x) => x !== k) || 'COM', NP = seed.namePool || {};
  const used = new Set([seed.you.name]);
  const fresh = (party) => { for (let i = 0; i < 40; i++) { const n = r.pick(NP.first || ['Anna']) + ' ' + r.pick(freeLast(NP.last || ['Visser'], seed)); if (!used.has(n)) { used.add(n); return { name: n, party }; } } return { name: 'A newcomer', party }; };
  const partyOf = (name) => (seed.people || []).find((x) => x.name === name)?.party || '';
  // every candidate is somebody: a person who lives in that state, chosen once and known before the night (folk.js)
  const challenger = (state, party, key = 'x:' + state, idx = 0) => pickFor(G, E, key, state, party, used, idx);
  const stateOf = (key) => (key.split(':')[1] || '').replace(/ \d+$/, '');
  const pop = (st) => (seed.states || []).find((x) => x.n === st)?.pop || 3;
  const results = [];
  const decide = (key, a, b, shareA) => { const k = kindOf(key), st = stateOf(key), turnout = Math.round((k === 'sov' ? 60000 : k === 'house' ? pop(st) * 600 : pop(st) * 1800) * (0.85 + r() * 0.3)), va = Math.round(turnout * shareA / 100), vb = turnout - va; const row = { key, title: key === 'pres' ? 'the chair' : seatTitle(G, key), a, b, va, vb, won: va > vb ? a : b, lost: va > vb ? b : a }; results.push(row); return row; };
  // yours first
  let yours = null; const before = { office: s.office, key: s.seatKey };
  if (run && !run.key && run.office) run.key = seatFor(G, run.office, run.state || s.officeState || seed.you?.state);
  if (run && run.key) { const inc = holderOf(G, run.key), opp = inc && inc.n !== seed.you.name ? { name: inc.n, party: partyOf(inc.n) || other(mine), inc: true } : challenger(run.office === 'sov' ? '' : run.state, other(mine)); used.add(opp.name); yours = decide(run.key, { name: seed.you.name, party: mine, you: true }, opp, clamp(projection(G) + (r() - 0.5) * 12 - (opp.inc ? 3 : 0) - benefactorSway(G, opp.name), 3, 97)); }
  // every other seat whose term is out
  for (const key of Object.keys(reg(G))) {
    if (!kindOf(key) || (yours && key === yours.key) || !isUp(G, key)) continue;
    const inc = holderOf(G, key), k = kindOf(key), st = stateOf(key);
    if (inc && (inc.i === 'you' || inc.n === seed.you.name)) { const a = challenger(st, mine, key, 1), b = challenger(st, other(mine), key, 0); decide(key, a, b, clamp(50 + (r() - 0.5) * 24, 15, 85)); continue; }   // your old seat, open
    const incP = (inc && partyOf(inc.n)) || r.pick(parties), served = inc ? Math.floor((E - 1 - congOf(G, inc.f)) / OFF[k].term) + 1 : 0, lim = s.law?.limits?.[LIM[k]] || 0;
    const ch = challenger(st, other(incP), key, 0);
    const noLim = k === 'sov' && (s.law?.amended || []).includes('limits');   // the amendment abolishing limits on the chair binds for every holder, whoever they are
    const stObj = (seed.states || []).find((x) => x.n === st) || {};
    const econScore = clamp(((2.2 - (s.bread || 2)) * 8) + ((s.mood || 0) * 0.18) - ((stObj.unrest || 0) * 0.12), -14, 14);
    const recOf = (nm) => Object.values(s.leg?.memberRecords || {}).find((m) => m && m.name === nm) || null;
    const dynOf = (nm) => { const sn = String(nm || '').split(/\s+/).pop(); const d = s.dynasty?.legislative?.[sn]; return d ? clamp((d.nameRecognition - 40) * 0.12, -4, 8) : 0; };
    const recordBoost = (nm, isInc) => {
      const mr = recOf(nm);
      const scandalDrag = (s.scandals || []).some((sc) => sc && sc.who === nm) ? -12 : 0;
      const voteRep = mr ? ((mr.partyLoyalty - 0.5) * 8 + (mr.votes?.length ? 2 : 0)) : 0;
      return (isInc ? econScore * 0.65 + 2.5 : -econScore * 0.35) + voteRep + dynOf(nm) + scandalDrag;
    };
    if (inc && (noLim || !lim || served < lim) && r() > 0.08) {
      const share = clamp(50 + recordBoost(inc.n, true) - recordBoost(ch.name, false) + benefactorSway(G, inc.n) - benefactorSway(G, ch.name) + (r() - 0.5) * 18, 10, 90);
      decide(key, { name: inc.n, party: incP, inc: true }, ch, share);
    } else {
      const a2 = challenger(st, incP, key, 1);
      const share = clamp(50 + recordBoost(a2.name, false) - recordBoost(ch.name, false) + benefactorSway(G, a2.name) - benefactorSway(G, ch.name) + (r() - 0.5) * 18, 10, 90);
      decide(key, a2, ch, share);
    }
  }
  // the register changes hands
  for (const x of results) { const inc = holderOf(G, x.key); if (!inc || inc.n !== x.won.name) give(G, x.key, x.won.name, inc ? (inc.n === seed.you.name ? (x.won.you ? 'stood again' : yours && yours.key !== x.key && yours.won.you ? `left for ${seatTitle(G, yours.key)}` : yours && yours.key === x.key ? `was beaten by ${x.won.name}` : 'did not stand again') : `was beaten by ${x.won.name}`) : 'elected', x.won.you ? 'you' : null); }
  // what it means for you
  if (yours?.won.you) { s.offTerms = s.offTerms || {}; s.office = run.office; s.seatKey = run.key; s.officeState = run.office === 'sov' ? s.officeState : run.state; s.offTerms[run.office] = (s.offTerms[run.office] || 0) + 1; s.termsServed = (s.termsServed || 0) + 1; }
  else if (before.key && holderOf(G, before.key)?.n !== seed.you.name) s.office = 'none', s.seatKey = null;
  const margin = yours ? Math.abs(yours.va - yours.vb) : 0, changed = results.filter((x) => x.a.inc && !x.won.inc).length;
  (s.races = s.races || []).push({ d: day, congress: E, seeking: run ? run.office : 'midterm', won: yours ? !!yours.won.you : null, margin, poll: Math.round(projection(G) || 0), approval: Math.round(s.approval) });
  (s.raceBook = s.raceBook || []).push(...results.map((x) => ({ c: E, d: day, k: kindOf(x.key) === 'sov' ? 'pres' : kindOf(x.key), st: stateOf(x.key), w: x.won.name, p: x.won.party, m: Math.abs(x.va - x.vb) })));
  if (s.raceBook.length > 120) s.raceBook.splice(0, s.raceBook.length - 120);
  applyTitle(G);
  await G.ui.sheet((doc, done) => {
    const P = (k) => seed.parties?.[k]?.name || k || '';
    doc.append(kick(`Election night · for the ${E}th Congress`));
    if (yours) doc.append(h2(yours.won.you ? `You hold ${yours.title}.` : `${yours.won.name} takes ${yours.title}.`), p(`${yours.va.toLocaleString()} to ${yours.vb.toLocaleString()}, a margin of ${margin.toLocaleString()}${yours.b.inc ? ', against the sitting holder' : ''}. ${yours.won.you ? (before.key === yours.key ? 'Returned.' : `From tomorrow you are ${G.title}.`) : s.office === 'none' ? 'From tomorrow you hold no office.' : `You keep ${seatTitle(G, s.seatKey)}: that term is not out.`}`));
    else if (before.office !== 'none' && s.office !== 'none') doc.append(h2('You were not on the ballot.'), p(`Your term as ${G.title} runs on. The country voted for everyone else.`));
    else doc.append(h2('You were not on the ballot.'), p(before.office !== 'none' ? 'Your term is out, and you did not stand. From tomorrow you hold no office.' : 'The country voted without you.'));
    const chair = results.find((x) => x.key === 'pres'); if (chair && chair !== yours) doc.append(p(`The chair: ${chair.won.name}${chair.won.party ? ' (' + P(chair.won.party) + ')' : ''}, ${Math.max(chair.va, chair.vb).toLocaleString()} to ${Math.min(chair.va, chair.vb).toLocaleString()}.`));
    const home = results.filter((x) => x !== yours && x !== chair && stateOf(x.key) === (s.officeState || seed.you.state));
    if (home.length) { doc.append(el('div', { class: 'kick', style: { marginTop: '10px' } }, `At home in ${s.officeState || seed.you.state}`)); const ul = el('ul'); for (const x of home) ul.append(el('li', null, `${x.title}: ${x.won.name}${x.won.party ? ' (' + P(x.won.party) + ')' : ''}${x.a.inc && !x.won.inc ? ', unseating ' + x.a.name : x.won.inc ? ', returned' : ''}`)); doc.append(ul); }
    doc.append(p(`${results.length} seats were decided tonight; ${changed} changed hands. The whole register is in H \u2192 Career.`, { fontSize: '14px', opacity: '.8' }));
    if (!G.isHead) doc.append(p(`${G.headTitle}: ${s.headName}.`));
    doc.append(acts(btn('To the morning', () => done(), 'primary')));
  }, { closable: false });
  try { C.note(yours ? (yours.won.you ? `Won ${yours.title} by ${margin}.` : `Lost ${yours.title} to ${yours.won.name} by ${margin}.`) : 'Not on the ballot this time.');
  const ch = results.find((x) => x.key === 'pres'); C.wire(yours ? `${yours.won.name} wins ${yours.title}` : ch ? `${ch.won.name} takes the chair` : `${changed} seats change hands`); } catch (e) { console.warn('election night note', e); }
  s.election = nextElection(G, day); try { C.wire(`The ${G.congressName()} convenes. Members take the oath on the floor of the House.`, 'The Capitol Ledger'); C.log(`The ${G.congressName()} convened.`, 'career'); } catch (e) { } s.camp = { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 };
  try { s.running = defaultRun(G); } catch (e) { console.warn('election night defaultRun', e); s.running = null; }
}

// ---------------------------------------------------------------- the Career screen: your term, the race, the law, the register
export function campaignBlock(G, b, redraw) {
  const C = G.career, s = careerOf(G), seed = G.seed, run = s.running, left = s.election.day - s.day, head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (m, h, ...x) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, ...x.filter(Boolean).map((t) => (typeof t === 'string' ? el('div', null, t) : t)));
  const k = s.office, ts = s.seatKey ? termStart(G, s.seatKey) : null, len = OFF[k]?.term || 1;
  b.append(head(`You hold ${k === 'none' ? 'no office' : G.title}`));
  if (k !== 'none') b.append(item(null, `Your term: the ${ts}th Congress to the end of the ${ts + len - 1}th`, `${k === 'sov' ? 'The chair' : OFF[k].t} sits ${len === 1 ? 'one Congress' : len + ' Congresses'} to a term. You have held it ${s.offTerms?.[k] || 1} term${(s.offTerms?.[k] || 1) === 1 ? '' : 's'}${s.law.limits[LIM[k]] ? `, of a limit of ${s.law.limits[LIM[k]]}` : ', and the law sets no limit'}. ${midterm(G) ? `You are not on the ballot on day ${s.election.day}: it is your midterm.` : `Your term is out on day ${s.election.day}.`}`));
  b.append(item(null, `The election: day ${s.election.day}, ${left <= 0 ? 'tonight' : left === 1 ? 'tomorrow' : 'in ' + left + ' days'}`, 'Every seat whose term is out is decided: the House every Congress, governors every second, the Senate every third, and the chair every fourth. New filings close two days before.'));
  const pr = projection(G);
  b.append(item(null, run ? `You stand for ${seatTitle(G, run.key)}` : 'You are not on the ballot', run ? `Where you stand: about ${Math.round(pr)} percent.${holderOf(G, run.key) && holderOf(G, run.key).n !== seed.you.name ? ' Against the sitting holder, ' + holderOf(G, run.key).n + '.' : ''}` : midterm(G) ? 'Your term runs on. You may still stand for another office; if you lose it, you keep the one you hold.' : 'File below to stand.'));
  if (left > 2) {
    const states = (seed.states || []).map((x) => x.n), stSel = el('select', { 'aria-label': 'State' }, ...states.map((n) => el('option', { value: n, selected: n === (run?.state || s.officeState || seed.you.state) ? true : null }, n)));
    const box = el('div');
    const draw = () => { box.replaceChildren(); for (const o of ['house', 'senate', 'gov', 'sov']) { const e = eligible(G, o, stSel.value), title = seatTitle(G, e.key), h = holderOf(G, e.key); box.append(el('div', { class: 'item' }, el('div', { class: 'acts' }, el('button', { class: 'btn small' + (run?.key === e.key ? ' primary' : ''), disabled: e.ok ? null : true, onclick: () => { delete s._steppedDown; s.running = { office: o, state: o === 'sov' ? s.officeState : stSel.value, key: e.key }; C.note(`Filed to stand for ${title}.`); C.wire(`${seed.you.name} files for ${title}`); redraw(); } }, `Stand for ${title}`)), el('div', { class: 'm' }, `${h ? 'Held by ' + h.n + '. ' : ''}${e.ok ? (isUp(G, e.key) ? 'Up this time.' : '') : 'Not open to you: ' + e.why.join(', ') + '.'}`))); } };
    stSel.addEventListener('change', draw); draw();
    b.append(item('File for an office (for a seat or a governorship, choose the state)', null, stSel, box, run ? el('div', { class: 'acts' }, el('button', { class: 'btn small', onclick: () => { if (run?.key === s.seatKey) s._steppedDown = true; s.running = null; C.note('Withdrew from the race.'); redraw(); } }, 'Withdraw')) : null));
  } else if (incumbentUp(G) && run?.key === s.seatKey) b.append(item(null, null, 'New filings have closed (within two days of election). You are locked in on the ballot as the sitting holder of ' + seatTitle(G, s.seatKey) + '.'));
  else if (incumbentUp(G)) b.append(item(null, null, 'New filings have closed (within two days of election).', el('div', { class: 'acts' }, el('button', { class: 'btn small primary', onclick: () => { s.running = { office: s.office, state: s.officeState || seed.you.state, key: s.seatKey }; C.note('Locked in incumbent candidacy for ' + seatTitle(G, s.seatKey) + '.'); redraw(); } }, 'Lock in incumbent candidacy for ' + seatTitle(G, s.seatKey)))));
  else b.append(item(null, null, 'Filing has closed (within two days of election).'));
  if (run) {
    const c = s.camp, h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
    b.append(head(`The campaign · spent \u0192${Math.round(c.spent)} · ${c.rallies} rallies · ${c.doors} doors · ${c.ads} papers`));
    const a = (t, sub, off, run2) => b.append(el('div', { class: 'item' }, el('div', { class: 'acts' }, el('button', { class: 'btn', disabled: off ? true : null, onclick: () => { const m = run2(); if (m) G.ui.toast(m, '', 4500); redraw(); } }, t)), el('div', { class: 'm' }, sub)));
    a('Put \u0192500 from your purse into the campaign', `Your purse holds \u0192${Math.round(s.cash)}. Money buys halls, posters and the people who carry them.`, s.cash < 500, () => { s.cash -= 500; c.spent += 500; return 'Five hundred into the campaign.'; });
    a('Book the Kings Bend Ground for a rally', 'Half past six in Esopus, tonight or tomorrow. You give the speech at the stand; the turnout follows how they feel about you.', !!(s.rallies || []).find((r) => r.you && !r.done), () => { let msg = ''; import('./rallies.js').then((m) => G.ui.toast(m.bookYours(G), '', 5000)); return msg; });
    a('Hold a rally in a hall elsewhere (two hours)', 'A hall, a crowd and a speech. It moves the undecided and costs the afternoon.', h >= 21 || !!s.asked['rally:' + s.day], () => { s.asked['rally:' + s.day] = 1; c.rallies++; G.clock.minute += 120; C.nudge('approval', 0.6, 0, 100); C.note('Held a rally.'); return 'The hall was full. The papers will say so, or will not.'; });
    a('Buy space in the papers', '\u0192300. Every paper in the state carries your face tomorrow.', s.cash < 300 || !!s.asked['ad:' + s.day], () => { s.asked['ad:' + s.day] = 1; s.cash -= 300; c.ads++; return 'Bought.'; });
    b.append(el('p', { class: 'note' }, 'Knocking on doors in Esopus and posting on Vox count too.'));
  }
  // the law as you left it
  const L = s.law.limits, nm = { pres: 'The chair', senate: 'The Senate', gov: 'Governors', house: 'The House', bench: 'The bench' };
  b.append(head('The law on terms'), item(null, null, ...Object.entries(L).map(([k2, v]) => `${nm[k2] || k2}: ${v ? 'at most ' + v + ' terms' : k2 === 'pres' && (s.law.amended || []).includes('limits') ? 'no limit (abolished by amendment)' : 'no limit'}`)));
  if ((s.law.amended || []).length) b.append(item('Amendments in force', null, (s.law.amended || []).map((x) => ({ lore: 'The civic myth (lore)', courts: 'The courts', limits: 'Term limits', emergency: 'Emergency powers' }[x] || x)).join(' \u00b7 ')));
  // the register: who holds what
  b.append(head('The offices of the Republic'));
  const R = reg(G), line = (key) => { const h = holderOf(G, key); return h ? `${R[key].title}: ${h.n}${h.f ? ' (since day ' + h.f + ')' : ''}` : `${R[key]?.title || key}: vacant`; };
  const top = ['pres', 'vp', 'speaker', 'sen:maj', 'sen:min', 'sen:ppt', 'cab:sos', 'cab:treas', 'cab:war', 'cab:ag', 'bench:0', 'bench:1', 'bench:2', 'bench:3', 'bench:4'].filter((x) => R[x]);
  b.append(item(null, null, ...top.map((x) => x === 'vp' ? `Vice ${G.headTitle}: ${holderOf(G, x)?.n || 'vacant'}` : x.startsWith('cab:') ? `${{ sos: 'Secretary of State', treas: 'Secretary of the Treasury', war: 'Secretary of War', ag: 'Attorney General' }[x.slice(4)]}: ${holderOf(G, x)?.n || 'vacant'}` : line(x).replace(/^President:/, `The ${G.headTitle}:`))));
  const pastChair = (R.pres?.holders || []).filter((h) => h.t != null); if (pastChair.length) b.append(item('Who held the chair before', null, ...pastChair.map((h) => `${h.n}, to day ${h.t}${h.h ? ': ' + h.h : ''}`)));
  for (const st of (seed.states || [])) { const keys = Object.keys(R).filter((x) => stateOf2(x) === st.n); if (!keys.length) continue; b.append(el('details', { class: 'item' }, el('summary', { style: { cursor: 'pointer' } }, `${st.n}`), ...keys.sort().map((x) => el('div', { class: 'm' }, line(x))))); }
}
const stateOf2 = (key) => (key.split(':')[1] || '').replace(/ \d+$/, '');

// ---------------------------------------------------------------- desks for the other offices
export async function officeDesk(G) {
  const s = careerOf(G), C = G.career;
  if (s.office === 'sov') { G.ui.toast('Your desk is in the Sovereign\u2019s Office.'); return; }
  const SC = await import('./scenes.js');
  const pick = await G.ui.sheet((doc, done) => {
    doc.append(kick(`Your desk · ${s.office === 'none' ? 'Office 416' : G.title}`), h2('Your own desk.'), p(s.office === 'none' ? 'You hold no office. The suite is yours until someone tells you otherwise.' : 'The House\u2019s business, your committee and your mail, from your own chair.'));
    const col = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' } });
    for (const [t, sub, k] of [['Read the bills', 'Today\u2019s bill and what is coming to the floor.', 'bills'], ['Wake the desk computer', 'Inbox, bills, schedule, the wire, polls, money, the parties, minds, staff, lore, statutes, journal.', 'pc'], ['Your career and the election', 'File, campaign, and see where you stand.', 'career'], ['Stand up', 'Back to the room.', null]]) col.append(el('button', { class: 'btn', style: { textAlign: 'left' }, onclick: () => done(k) }, t, el('div', { style: { fontSize: '12px', opacity: '.75', marginTop: '2px' } }, sub)));
    doc.append(col);
  });
  if (pick === 'bills') await SC.deskComputer(G, 'bills'); else if (pick === 'pc') await SC.deskComputer(G, 'inbox'); else if (pick === 'career') await SC.housePanels(G, 'career');
  void C;
}
export async function governorDesk(G) {
  const s = careerOf(G), C = G.career, H = C;
  if (s.office !== 'gov') return false;
  if (!s.stateDesk?.length) { G.ui.toast('Nothing from the state legislature waits on you today.'); return true; }
  while (s.stateDesk.length) {
    const a = s.stateDesk[0];
    const k = await G.ui.sheet((doc, done) => { doc.append(kick(`Governor of ${s.officeState}`), h2(`The ${a.title}`), p(`It concerns ${a.about}. It would cost the state \u0192${a.cost}.${a.sponsor ? ` Carried in the Assembly by ${a.sponsor}${a.house ? `, passed ${a.house[0]} to ${a.house[1]}` : ''}.` : ''}`), ...(a.clauses ? [billFold(G, a, { small: true, label: 'Read the bill' })] : []), p(a.lean > 0 ? 'The towns want it. The treasury men do not.' : 'The treasury men want it. The towns are not sure.'), acts(btn('Sign it', () => done('s'), 'primary'), btn('Veto it', () => done('v')), btn('Later', () => done(null)))); });
    if (!k) return true;
    s.stateDesk.shift(); const st = (G.seed.states || []).find((x) => x.n === s.officeState);
    if (k === 's') { C.nudge('approval', a.lean > 0 ? 1.2 : -0.4, 0, 100); if (st) st.unrest = Math.max(0, (st.unrest || 0) - 1.5); C.note(`Signed the ${a.title}.`); }
    else { C.nudge('approval', a.lean > 0 ? -0.8 : 0.6, 0, 100); C.note(`Vetoed the ${a.title}.`); }
  }
  C.done('statedesk'); void H; return true;
}

// ---------------------------------------------------------------- a committee hearing, live
export async function hearing(G) {
  const C = G.career, s = careerOf(G), seed = G.seed, H = C.house, b = s.bill;
  if (s.office !== 'house' && s.office !== 'senate') { G.ui.toast('Hearings are for members of the House and the Senate.'); return; }
  if (C.goal('hearing')?.done) { G.ui.toast('The committee has heard its witness today.'); return; }
  const r = rng('hear' + s.day), wit = seed.people.filter((x) => x.kind === 'civ' && x.role && !/Speaker/.test(x.role))[Math.floor(r() * 40) % Math.max(1, seed.people.filter((x) => x.kind === 'civ').length)] || { name: 'A witness', role: 'for the department' };
  const chair = seed.people.find((x) => x.kind === 'member' && x.cmte) || { name: 'The chair' };
  const who = (x) => ({ name: x.name, role: x.role || 'Witness' });
  const say = (x, line, ch) => G.ui.say({ ...who(x), line, choices: ch || [{ t: 'Go on' }] });
  await say(chair, `The committee will come to order. We take testimony on the ${b.title}. ${wit.name}, you are recognised.`);
  await say(wit, `${b.why || 'Thank you, members.'} ${(b.clauses || [])[0] ? 'The first clause, ' + b.clauses[0] + ', is the heart of it.' : ''}`);
  const Q = [
    ['What does it cost, and who pays?', () => `About ${typeof b.cost === 'number' ? '\u0192' + Math.abs(Math.round(b.cost)).toLocaleString('en-US') + (b.cost < 0 ? ' a year raised' : '') : (b.cost ?? 'what the department says')}. ${b.stakes === 'landmark' ? 'It is not small. The counties pay first.' : 'The treasury can bear it.'}`, 0.02, 0.5],
    ['What does it do for my district?', () => `For ${s.officeState}? ${fit(seed.you.party, b.pos || {}) > 0 ? 'More than most.' : 'Less than you would like, honestly.'}`, 0.0, 1],
    ['Isn\u2019t the third clause a giveaway?', () => `${(b.clauses || [])[2] ? 'The third clause, ' + b.clauses[2] + ', ' : 'That clause '}was written by people who wanted it, yes. Not by me.`, -0.03, 1.2],
    ['Who asked for this bill?', () => `${b.sponsor || 'Its sponsor'} did, member. ${b.town ? 'For ' + b.town + '.' : ''}`, 0.01, 0.3],
    ['Would you stake your name on it?', () => 'I am here, member. That is my name on the record.', 0.02, 0.8],
  ];
  const used = new Set(); let moved = 0;
  for (let k = 0; k < 3; k++) {
    const opts = Q.map((q, i) => ({ q, i })).filter((x) => !used.has(x.i));
    const i = await say(chair, k === 0 ? 'The member is recognised. Five minutes.' : 'The member has time remaining.', opts.map((x) => ({ t: x.q[0] })));
    const q = opts[i].q; used.add(opts[i].i);
    await say(wit, q[1]());
    H.seats.forEach((st, j) => { if (st.id != null && seed.people.find((x) => x.id === st.id)?.cmte) { H.push(j, q[2]); moved++; } });
    C.nudge('standing', q[3], 0, 100);
  }
  await say(chair, 'The committee thanks the witness. We stand in recess.');
  G.ui.endTalk(); C.done('hearing'); C.note(`Sat the hearing on the ${b.title} and questioned ${wit.name}.`); C.log(`You questioned ${wit.name} at the hearing on the ${b.title}.`, 'vote'); bus.emit('whip'); void moved;
}

// ---------------------------------------------------------------- the desk at home: an evening's work in your own hand
// The journal (yours, kept with the day's record), a letter to anyone you choose (they answer by post), the papers,
// your money, and the bills to read before tomorrow.
export async function homeDesk(G) {
  const C = G.career, s = C.s, SC = await import('./scenes.js');
  for (;;) {
    const pick = await G.ui.sheet((doc, done) => {
      const mine = (s.journal || []).filter((j) => j.mine).slice(0, 3);
      doc.append(kick(`Your desk at home \u00b7 day ${s.day}`), h2('The lamp, the blotter, a fresh sheet of paper.'),
        p(mine.length ? `The last thing you wrote, on day ${mine[0].day}: \u201c${mine[0].t.slice(0, 140)}${mine[0].t.length > 140 ? '\u2026' : ''}\u201d` : 'Nothing in your hand on it yet.'));
      const col = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' } });
      for (const [t, sub, k] of [['Write in your journal', 'What happened today and what you make of it. It stays in your record.', 'journal'], ['Write a letter', 'To anyone you choose. They will write back.', 'letter'], ['Read the papers', 'Today\u2019s editions.', 'papers'], ['Where you live', 'Your home, its upkeep, and moving up or down.', 'home'], ['Go over your money', 'Your purse, your holdings, what comes in and goes out.', 'money'], ['Read the bills', 'What is before the House, and what is coming.', 'bills'], ['Stand up', 'Leave the desk.', null]])
        col.append(el('button', { class: 'btn', style: { textAlign: 'left' }, onclick: () => done(k) }, t, el('div', { style: { fontSize: '12px', opacity: '.75', marginTop: '2px' } }, sub)));
      doc.append(col);
    });
    if (!pick) return;
    if (pick === 'papers') { const P = await import('../ui/papers.js'); P.openPapers(G); return; }
    if (pick === 'money') { await SC.deskComputer(G, 'money'); continue; }
    if (pick === 'home') { const HM = await import('./household.js'); await G.ui.sheet((doc) => { const body = el('div'); const redraw = () => { body.replaceChildren(); HM.homeView(G, body, redraw); }; doc.append(body); redraw(); }); continue; }
    if (pick === 'bills') { await SC.deskComputer(G, 'bills'); continue; }
    if (pick === 'journal') {
      const t = await G.ui.sheet((doc, done) => {
        doc.append(kick(`Your journal \u00b7 day ${s.day}`), h2('Write what you will.'));
        const ta = el('textarea', { rows: 9, style: { width: '100%', boxSizing: 'border-box', font: '16px/1.5 Georgia, serif', background: '#f4ecd8', color: '#2a2218', padding: '12px', borderRadius: '4px', border: 'none' }, placeholder: 'Today\u2026' });
        ta.addEventListener('keydown', (e) => e.stopPropagation());
        doc.append(ta, acts(btn('Put it in the book', () => done(ta.value), 'primary'), btn('Not tonight', () => done(null))));
        const back = (s.journal || []).filter((j) => j.mine).slice(0, 8);
        if (back.length) { doc.append(el('div', { class: 'm', style: { margin: '16px 0 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Earlier pages'));
          for (const j of back) doc.append(el('div', { style: { padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.08)', fontSize: '13.5px' } }, el('b', null, `Day ${j.day}  `), j.t)); }
        setTimeout(() => ta.focus(), 60);
      });
      const v = String(t || '').trim();
      if (v) { s.journal.unshift({ day: s.day, at: C.time ? C.time() : 'evening', t: v, mine: true }); if (s.journal.length > 220) s.journal.length = 220; G.ui.toast('Written in your journal.'); }
      continue;
    }
    if (pick === 'letter') {
      const people = (G.seed.people || []).filter((x) => x.name && x.kind !== 'envoy' && x.name !== G.seed.you?.name);
      const rel = s.rel || {}, known = people.filter((x) => rel[x.id] != null).sort((a, b) => Math.abs(rel[b.id] || 0) - Math.abs(rel[a.id] || 0));
      const order = [...known, ...people.filter((x) => rel[x.id] == null).sort((a, b) => a.name.localeCompare(b.name))];
      const got = await G.ui.sheet((doc, done) => {
        doc.append(kick('A letter'), h2('To whom, and what do you want to say?'));
        const sel = el('select', { style: { width: '100%', padding: '8px', font: '15px var(--sans,system-ui)', margin: '4px 0 10px' } });
        for (const x of order.slice(0, 400)) sel.append(el('option', { value: String(x.id) }, `${x.name}${x.role ? ' \u2014 ' + x.role : ''}${x.state ? ', ' + x.state : ''}`));
        const subj = el('input', { type: 'text', placeholder: 'What it is about', style: { width: '100%', boxSizing: 'border-box', padding: '8px', font: '15px var(--sans,system-ui)', marginBottom: '8px' } });
        const ta = el('textarea', { rows: 9, style: { width: '100%', boxSizing: 'border-box', font: '16px/1.5 Georgia, serif', background: '#f4ecd8', color: '#2a2218', padding: '12px', borderRadius: '4px', border: 'none' }, placeholder: 'Dear \u2026' });
        for (const f of [subj, ta]) f.addEventListener('keydown', (e) => e.stopPropagation());
        doc.append(sel, subj, ta, acts(btn('Seal it and send it', () => done({ id: sel.value, subj: subj.value, t: ta.value }), 'primary'), btn('Tear it up', () => done(null))));
      });
      const t = String(got?.t || '').trim(); if (!t) continue;
      const to = people.find((x) => String(x.id) === got.id); if (!to) continue;
      const L = await import('./letters.js');
      const m = { id: (s.day * 1000 + Math.floor(Math.random() * 900)) | 0, from: to.name, fromId: to.id, subject: String(got.subj || '').trim() || 'Your letter', kind: 'note', day: s.day, body: '', full: '(There was no letter before yours: you wrote first.)' };
      await L.writeBack(G, m, t);
      { const j = s.journal?.[0]; if (j && /^You wrote back to /.test(j.t)) j.t = `You wrote to ${to.name}: \u201c${(m.subject)}\u201d.`; }
      G.ui.toast(`Sealed and sent to ${to.name}. An answer should come by the morning post.`);
      continue;
    }
  }
}
