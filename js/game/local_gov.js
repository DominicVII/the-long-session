// JAP-106: multi-tier legislative & local government: village, town, county, state and federal, on equal scale.
// Each tier is a real council of real named citizens (G.seed.npcs and the world's grown citizens), with its own
// treasury, its own budget lines (police, streets & upkeep, poor relief, schools), and its own ordinances, which the
// council debates and votes on by itself from what it sees in its streets: hardship, crime left unchecked, decay,
// encampments. Money flows down: the federal treasury shares revenue with the states, states with counties, counties
// with towns, towns with villages. What each tier spends on police and upkeep feeds street_police.js and
// town_condition.js. Everything is kept in G.career.s.localGov (compact, capped) so it saves and loads with the career.
import { rng, clamp, bus } from '../util.js';

export const TIERS = ['village', 'town', 'county', 'state', 'federal'];
const LINES = ['police', 'upkeep', 'relief', 'schools'];
const BASE_SHARE = { police: 0.22, upkeep: 0.18, relief: 0.12, schools: 0.2 };
const PASS_DOWN = { federal: 0.18, state: 0.22, county: 0.25, town: 0.2, village: 0 };
const SCALE = { village: 40, town: 160, county: 420, state: 1600, federal: 9000 };

const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const r2 = (x) => Math.round(x * 100) / 100;
const S = (G) => G?.career?.s;

export function citizenPool(G) {
  const you = G?.seed?.you?.name, out = [], seen = new Set();
  const add = (c) => { const n = typeof c === 'string' ? c : c?.name; if (!n || n === you || seen.has(n)) return; seen.add(n); out.push(typeof c === 'string' ? { name: c } : c); };
  for (const c of G?.seed?.npcs || []) add(c);
  for (const p of G?.seed?.people || []) add(p);
  for (const c of S(G)?.folk?.grown || []) if ((c.age ?? 18) >= 18) add(c);
  for (const n of G?.cast?.list || []) if (n?.name && !/^(a|an|the)\b/i.test(n.name)) add({ name: n.name, role: n.title || n.role });
  return out;
}

function placesOf(G) {
  const states = (G?.seed?.states || []).map((s) => s.n).filter(Boolean);
  const home = states.includes('Nieuw Oranje') ? 'Nieuw Oranje' : states[0] || 'Nieuw Oranje';
  const out = [];
  out.push({ tier: 'village', name: 'Kings Bend', within: 'Esopus', state: home });
  out.push({ tier: 'village', name: 'Esopus Heights', within: 'Esopus', state: home });
  out.push({ tier: 'town', name: 'Esopus', within: home, state: home });
  for (const st of states.length ? states : [home]) {
    out.push({ tier: 'county', name: 'County of ' + st, within: st, state: st });
    out.push({ tier: 'state', name: st, within: 'the Republic', state: st });
    if (st !== home) out.push({ tier: 'town', name: st + ' City', within: 'County of ' + st, state: st });
  }
  out.push({ tier: 'federal', name: 'The Republic', within: null, state: null });
  return out;
}

const SEATS = { village: 5, town: 7, county: 7, state: 9, federal: 11 };
const HEAD = { village: 'Village President', town: 'Mayor', county: 'County Executive', state: 'Governor', federal: 'Head of Government' };
export const BODY = { village: 'Village Board', town: 'Town Council', county: 'County Legislature', state: 'State Legislature', federal: 'Congress' };

function pickOfficials(G, place) {
  const pool = citizenPool(G);
  const local = pool.filter((c) => !c.state || !place.state || c.state === place.state);
  const src = local.length >= SEATS[place.tier] + 1 ? local : pool;
  const n = SEATS[place.tier] + 1, out = [];
  if (!src.length) return out;
  const start = hash(place.tier + ':' + place.name) % src.length, stride = 1 + (hash(place.name) % Math.max(1, src.length - 1));
  for (let i = 0; out.length < Math.min(n, src.length) && i < src.length * 3; i++) { const c = src[(start + i * stride) % src.length]; if (!out.some((o) => o.name === c.name)) out.push(c); }
  return out.map((c, i) => ({ name: c.name, seat: i === 0 ? HEAD[place.tier] : BODY[place.tier] + ' member', lean: r2((hash(c.name + place.name) % 1000) / 1000) }));
}

export function localGovOf(G) {
  const s = S(G); if (!s) return null;
  if (!s.localGov || s.localGov.v !== 1) {
    const L = { v: 1, day: s.day || 1, places: {}, log: [] };
    for (const p of placesOf(G)) {
      const key = p.tier + ':' + p.name, scale = SCALE[p.tier];
      L.places[key] = { ...p, key, officials: pickOfficials(G, p), treasury: scale * 3, income: scale, budget: { ...BASE_SHARE }, ordinances: [], votes: [] };
    }
    s.localGov = L;
  }
  const L = s.localGov;
  for (const p of Object.values(L.places)) if (!p.officials?.length) p.officials = pickOfficials(G, p);
  return L;
}

export function chainFor(G, village = 'Kings Bend') {
  const L = localGovOf(G); if (!L) return [];
  const home = L.places['town:Esopus']?.state || 'Nieuw Oranje';
  return [L.places['village:' + village], L.places['town:Esopus'], L.places['county:County of ' + home], L.places['state:' + home], L.places['federal:The Republic']].filter(Boolean);
}

export function spendOf(p, line) { return p ? (p.income / 365) * (p.budget?.[line] ?? 0) : 0; }
function funding(G, village, lines) {
  const ch = chainFor(G, village).filter((p) => p.tier !== 'federal' && p.tier !== 'state');
  const got = ch.reduce((a, p) => a + lines.reduce((b, [l, w]) => b + spendOf(p, l) * w, 0), 0);
  const need = ch.reduce((a, p) => a + lines.reduce((b, [l, w]) => b + (p.income / 365) * BASE_SHARE[l] * w, 0), 0) || 1;
  return clamp(got / need, 0, 2);
}
// 1 = a fully funded watch; below ~0.6 the streets go thinly patrolled
export const policeFunding = (G, village = 'Kings Bend') => funding(G, village, [['police', 1]]);
export const upkeepFunding = (G, village = 'Kings Bend') => funding(G, village, [['upkeep', 1], ['relief', 0.5]]);

const PROPOSALS = {
  patrol: { t: 'Street Patrol Ordinance', line: 'police', d: 0.06, when: (c) => c.crime > 0.3 && c.police < 1.1, why: 'offences left standing in the streets' },
  lamps: { t: 'Lamps and Pavements Ordinance', line: 'upkeep', d: 0.05, when: (c) => c.decay > 0.4, why: 'broken lamps and worn pavements' },
  shelter: { t: 'Shelter and Relief Ordinance', line: 'relief', d: 0.05, when: (c) => c.hardship > 0.4 || c.camps > 0, why: 'families without work or a roof' },
  market: { t: 'Market Days Ordinance', line: 'upkeep', d: 0.02, when: (c) => c.prosperity > 0.62, why: 'trade enough to keep a weekly market' },
  carts: { t: 'Cart and Motorcar Speed Ordinance', line: 'police', d: 0.01, when: (c) => c.traffic > 0.3, why: 'carts and motorcars driven too fast past the school' },
  quiet: { t: 'Night Quiet Ordinance', line: 'police', d: 0.01, when: (c) => c.disturb > 0.3, why: 'disturbances after dark' },
  retrench: { t: 'Retrenchment Ordinance', line: 'police', d: -0.04, when: (c) => c.treasuryLow && c.crime < 0.25, why: 'an empty treasury and quiet streets' },
};

function conditions(G, p) {
  const s = S(G), tc = s.townCondition?.towns?.Esopus || {}, sp = s.streetPolice || {};
  const hardship = tc.hardship ?? 0.3;
  const open = (sp.incidents || []).filter((i) => !i.resolved);
  return {
    hardship, decay: 1 - (tc.health ?? 0.6), prosperity: tc.health ?? 0.6, camps: tc.camps || 0,
    crime: clamp(open.length / 6 + (sp.unchecked ?? 0) * 0.5, 0, 1),
    disturb: clamp(open.filter((i) => i.kind === 'disturbance').length / 3, 0, 1),
    traffic: clamp((s.fines || []).filter((f) => (s.day - f.d) < 30).length / 4, 0, 1),
    police: policeFunding(G), treasuryLow: p.treasury < p.income * 0.5,
  };
}

function councilDay(G, L, p, day) {
  const r = rng('lg:' + p.key + ':' + day);
  const E = S(G).eco || {}, spend = E.sec?.town?.out ?? 1;
  let income = SCALE[p.tier] * clamp(0.6 + spend * 0.4, 0.4, 1.6);
  if (p.tier === 'federal') income = SCALE.federal * clamp(0.7 + (E.wage ?? 1) * 0.3, 0.5, 1.5);
  p.income = r2(income);
  const out = LINES.reduce((a, k) => a + income * (p.budget[k] ?? 0), 0) / 365 + income * PASS_DOWN[p.tier] / 365;
  p.treasury = r2(clamp(p.treasury + income / 365 - out, 0, income * 12));

  // each tier sits on its own day of the week
  if ((day + TIERS.indexOf(p.tier)) % 7 !== 0 || !p.officials.length) return;
  const c = conditions(G, p);
  const options = Object.entries(PROPOSALS).filter(([k, P]) => P.when(c) && !p.ordinances.some((o) => o.k === k && day - o.day < 60));
  if (!options.length) return;
  const [k, P] = options[Math.floor(r() * options.length)];
  // every member votes from their own lean (thrift against care) and what the streets show
  let yes = 0;
  for (const m of p.officials) {
    const thrift = m.lean, care = 1 - m.lean;
    const pressure = k === 'retrench' ? thrift : k === 'shelter' ? care * 0.6 + c.hardship * 0.6 : c.crime * 0.5 + c.decay * 0.4 + c.hardship * 0.3;
    if (pressure + (r() - 0.5) * 0.5 > (k === 'retrench' ? 0.45 : 0.42 + thrift * 0.2)) yes++;
  }
  const carried = yes * 2 > p.officials.length;
  p.votes.unshift({ d: day, k, t: P.t, yes, no: p.officials.length - yes, carried, why: P.why }); if (p.votes.length > 8) p.votes.length = 8;
  if (carried) {
    p.budget[P.line] = r2(clamp((p.budget[P.line] ?? 0) + P.d, 0.04, 0.45));
    p.ordinances.unshift({ k, t: P.t, day, line: P.line }); if (p.ordinances.length > 8) p.ordinances.length = 8;
  }
  L.log.unshift({ d: day, t: p.name + ' (' + BODY[p.tier] + '): the ' + P.t + (carried ? ' carried ' : ' failed ') + yes + ' to ' + (p.officials.length - yes) + (carried ? ', on ' + P.why : '') + '.' });
  if (L.log.length > 30) L.log.length = 30;
}

function passDown(L) {
  const all = Object.values(L.places);
  for (const tier of ['federal', 'state', 'county', 'town']) for (const up of all.filter((p) => p.tier === tier)) {
    const below = tier === 'federal' ? all.filter((p) => p.tier === 'state') : tier === 'state' ? all.filter((p) => p.tier === 'county' && p.state === up.state) : tier === 'county' ? all.filter((p) => p.tier === 'town' && p.state === up.state) : all.filter((p) => p.tier === 'village' && p.within === up.name);
    if (!below.length) continue;
    const share = up.income * PASS_DOWN[tier] / 365 / below.length;
    for (const b of below) b.treasury = r2(b.treasury + share);
  }
}

export function localGovDay(G) {
  const L = localGovOf(G); if (!L) return;
  const day = S(G).day || 1; if (L.ran === day) return; L.ran = day; L.day = day;
  passDown(L);
  for (const p of Object.values(L.places)) councilDay(G, L, p, day);
}

let started = false;
export function startLocalGov(G) {
  if (!S(G)) return;
  localGovOf(G);
  if (started) return; started = true;
  bus.on('newday', () => setTimeout(() => { try { localGovDay(G); } catch (e) { console.warn('local gov', e); } }, 0));
}

export function localGovSummary(G) {
  const L = localGovOf(G); if (!L) return [];
  return Object.values(L.places).map((p) => ({ tier: p.tier, name: p.name, body: BODY[p.tier], head: p.officials[0] ? p.officials[0].seat + ' ' + p.officials[0].name : '', seats: p.officials.length, treasury: p.treasury, budget: { ...p.budget }, ordinances: p.ordinances.map((o) => o.t) }));
}
