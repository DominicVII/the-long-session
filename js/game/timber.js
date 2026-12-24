// The timber trade: standing forest -> logging camps -> sawmills -> lumber yards -> everything that is built of wood.
// One set of rules for everybody. Whoever holds the largest share of a firm runs it; anybody with the money may buy
// into one, put capital in, open a new one or take a job in one. The player is one name among the rest.
// No dice anywhere: the same country on the same day gives the same figures.
// Money is only ever moved. Every payment has a payer and a payee; the payees outside the trade (builders, buyers
// abroad, the works appropriation, suppliers, the unnamed hands, the treasury) are booked in T.ext, so the whole sums.
import { el, clamp } from '../util.js';

const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const fmt2 = (n) => '\u0192' + Number(n).toFixed(2);

export const LOG0 = 9, LUM0 = 22, SEV_BASE = 0.04;   // prices per load (a thousand board feet)
export const TRACTS = [
  { id: 'upland', name: 'Kestrel Upland Forest', cap: 6000, grow: 0.012, start: 0.8 },
  { id: 'ridge', name: 'North Ridge Pines', cap: 4500, grow: 0.012, start: 0.8 },
  { id: 'bottoms', name: 'Esopus River Bottoms', cap: 3000, grow: 0.014, start: 0.75 },
  { id: 'woodlot', name: 'Mill Road Woodlot', cap: 1500, grow: 0.012, start: 0.7, private: true },
];
export const KINDS = {
  camp: { t: 'Logging camp', unit: 'logs', open: 500, upkeep: 6, crew: 10, stockCap: 60 },
  mill: { t: 'Sawmill', unit: 'lumber', open: 1200, upkeep: 12, crew: 7, stockCap: 50 },
  yard: { t: 'Lumber yard', unit: 'lumber', open: 700, upkeep: 6, crew: 4, stockCap: 90 },
};
const FOUND = [
  ['camp', 'Upland Logging Camp', 'upland', 10], ['camp', 'North Ridge Camp', 'ridge', 9],
  ['mill', 'Esopus River Sawmill', null, 6], ['mill', 'Ridge Road Sawmill', null, 5],
  ['yard', 'Wharf Lumber Yard', null, 3], ['yard', 'Mill Road Timber Yard', null, 3],
];
const SHARE = { home: 0.45, works: 0.35, fit: 0.5 };   // how much of each kind of building bill is wood
const MAX_FIRMS = 10, MAX_LEVEL = 4, PREMIUM = 1.1;
const CUT_SEASON = { winter: 1.15, spring: 0.7, summer: 1, autumn: 1.05 };
const GROW_SEASON = { winter: 0.4, spring: 1.3, summer: 1.15, autumn: 0.8 };
const BUILD_SEASON = { winter: 0.75, spring: 1.1, summer: 1.2, autumn: 1 };

export const playerName = (G) => G.seed?.you?.name || 'You';
const isP = (G, who) => who === playerName(G);
const goingWage = (G) => r2(5 * clamp(G.career.s.eco?.wage || 1, 0.6, 1.8));
const seasonOf = (G) => G.seed?.wx?.s || 'summer';
const policy = (G) => { const E = G.career.s.eco || {}; return { sev: E.sevTax ?? SEV_BASE, rule: (E.forestRule || 0) >= 0.5, tariff: E.tariff ?? 0.06, works: E.works || 0 }; };

// ------------------------------------------------------------------ state: written to the save only once something happens
const DRAFTS = new WeakMap();
function peopleOf(G) {
  const me = playerName(G), out = [];
  for (const n of [...(G.seed?.npcs || []), ...(G.seed?.people || [])]) if (n?.name && n.name !== me && !out.includes(n.name)) out.push(n.name);
  for (const hh of G.seed?.town?.hh || []) for (const n of hh.people || []) if (n !== me && !out.includes(n)) out.push(n);
  while (out.length < 8) out.push(['A. Cutter', 'B. Sawyer', 'C. Carter', 'D. Forester', 'E. Planer', 'F. Holt', 'G. Ash', 'H. Birch'][out.length]);
  return out;
}
function found(G) {
  const P = peopleOf(G), w = goingWage(G);
  const T = { v: 1, day: null, n: 0, px: { log: LOG0, lum: LUM0 }, tr: {}, co: [], purse: {}, ext: {}, carry: 0, shifted: {}, hist: [] };
  for (const t of TRACTS) T.tr[t.id] = { v: Math.round(t.cap * t.start), holder: t.private ? P[6 % P.length] : null };
  FOUND.forEach(([k, name, tract, hands], i) => {
    const co = { id: 'tb' + (i + 1), k, name, sh: { [P[i % P.length]]: 100 }, cash: 600, stock: k === 'camp' ? 12 : k === 'mill' ? 20 : 30, lvl: 1, wage: w, hands, price: 1, ad: 0, crew: [P[(i + 8) % P.length]], offer: {}, in: 0, out: 0, open: 600, pl: [], fill: 1, shift: 0 };
    if (k === 'camp') { co.tract = tract; co.mode = 's'; }
    T.co.push(co);
  });
  return T;
}
// for reading: the saved trade, or (until anything has happened) the founding one, held off the save
export function peek(G) { const s = G.career.s; if (s.timber) return s.timber; let T = DRAFTS.get(s); if (!T) DRAFTS.set(s, T = found(G)); return T; }
function own(G) { const s = G.career.s; return (s.timber ||= peek(G)); }

// ------------------------------------------------------------------ money: a person's purse is the one every other trade uses
export function capitalOf(G, who) {
  const s = G.career.s; if (isP(G, who)) return s.cash || 0;
  const T = peek(G); return r2((s.sfm?.cap?.[who] || 0) + (T.purse[who] || 0));
}
function purse(G, who, amt) {
  const s = G.career.s; if (isP(G, who)) { s.cash = r2((s.cash || 0) + amt); return; }
  const T = own(G);
  // until the storefront market has counted everybody's savings, earnings wait here so they are not counted over them
  if (s.sfm?.init) { s.sfm.cap[who] = r2((s.sfm.cap[who] || 0) + (T.purse[who] || 0) + amt); delete T.purse[who]; }
  else T.purse[who] = r2((T.purse[who] || 0) + amt);
}
// an account is a firm, {p: name} for a person, or the name of an outside payee
function move(G, from, to, amt) {
  amt = r2(amt); if (!(amt > 0)) return 0;
  const T = own(G);
  const post = (a, v) => {
    if (typeof a === 'string') T.ext[a] = r2((T.ext[a] || 0) + v);
    else if (a.p != null) purse(G, a.p, v);
    else { a.cash = r2(a.cash + v); if (v > 0) a.in = r2(a.in + v); else a.out = r2(a.out - v); }
  };
  post(from, -amt); post(to, amt); return amt;
}

// ------------------------------------------------------------------ standing of a firm
export const holders = (co) => { const t = Object.values(co.sh).reduce((a, b) => a + b, 0) || 1; return Object.entries(co.sh).map(([name, u]) => ({ name, pct: u / t * 100 })).sort((a, b) => b.pct - a.pct); };
export const managerOf = (co) => holders(co)[0]?.name || null;
export const stakeOf = (co, who) => holders(co).find((h) => h.name === who)?.pct || 0;
export const unitPrice = (G, co) => { const T = peek(G); return co.k === 'camp' ? T.px.log : co.k === 'mill' ? T.px.lum * 0.8 : T.px.lum; };
export const valueOf = (G, co) => Math.round(co.cash + co.stock * unitPrice(G, co) * 0.8 + KINDS[co.k].open * co.lvl * buildIndex(G, 'works') * 0.6);
export const weekNet = (co) => (co.pl.length ? r2(co.pl.reduce((a, b) => a + b, 0) / co.pl.length) : 0);
// the firm grades itself: its pay against the going wage, how often it could fill an order, its plant, how it cuts
export function gradeOf(G, co) {
  const q = 50 + co.lvl * 6 + clamp((co.wage / goingWage(G) - 1) * 60, -20, 15) + (co.fill - 0.5) * 24 - (co.mode === 'a' ? 12 : 0);
  const g = Math.round(clamp(q, 0, 100));
  return { score: g, mark: g >= 75 ? 'Select' : g >= 60 ? 'No. 1' : g >= 45 ? 'No. 2' : 'No. 3' };
}
const pull = (G, co) => (gradeOf(G, co).score / 60) * (1 + Math.sqrt(co.ad) / 8) / Math.pow(co.price, 3);

// ------------------------------------------------------------------ what it costs to build (1 = an ordinary year)
export function buildIndex(G, kind = 'home') {
  const T = G?.career?.s?.timber; if (!T) return 1;   // nothing has traded yet
  return 1 + (SHARE[kind] ?? SHARE.home) * (T.px.lum / LUM0 - 1);
}
export const buildCost = (G, base, kind = 'home') => Math.round(base * buildIndex(G, kind));
export const stumpageOf = (G, tractId) => { const T = peek(G), t = TRACTS.find((x) => x.id === tractId); return r2(3 * Math.pow(0.8 / Math.max(0.1, T.tr[tractId].v / t.cap), 1.5)); };
export const tractValue = (G, id) => Math.round(peek(G).tr[id].v * stumpageOf(G, id) * 0.2);
export function regrowthOf(G, id) {
  const T = peek(G), t = TRACTS.find((x) => x.id === id), x = T.tr[id], f = x.v / t.cap;
  const rain = G.sky?.w?.rain || 0, wx = /storm/i.test(String(G.sky?.w?.name || '')) ? 0.7 : rain > 0.3 ? 1.15 : 1;
  const scarred = T.co.some((c) => c.k === 'camp' && c.tract === id && c.mode === 'a' && !policy(G).rule);
  return (t.grow * x.v * (1 - f) + 0.0004 * t.cap * (1 - f)) * (GROW_SEASON[seasonOf(G)] || 1) * wx * (policy(G).rule ? 1.2 : 1) * (scarred ? 0.45 : 1);
}

// ------------------------------------------------------------------ the things anybody may do (the same for everyone)
const res = (ok, msg) => ({ ok, msg });
const firm = (T, id) => T.co.find((c) => c.id === id);
const done = (G, msg) => { own(G).n++; return res(true, msg); };
function run(G, who, id) { const co = firm(peek(G), id); if (!co) return [null, res(false, 'No such firm.')]; if (managerOf(co) !== who) return [null, res(false, 'Only the largest holder runs it.')]; own(G); return [co]; }
export const offersShares = (G, co, who) => co.offer[who] ?? !isP(G, who);   // a person decides for themselves; until they do, others' shares are open to offers

export function buyStake(G, who, id, pct = 10) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such firm.');
  const seller = holders(co).find((h) => h.name !== who && offersShares(G, co, h.name)); if (!seller) return res(false, 'Nobody is offering a share of it.');
  const take = Math.min(pct, seller.pct), price = r2(valueOf(G, co) * take / 100 * PREMIUM);
  if (capitalOf(G, who) < price) return res(false, `That share costs ${fmt(price)}.`);
  own(G); move(G, { p: who }, { p: seller.name }, price);
  const total = Object.values(co.sh).reduce((a, b) => a + b, 0), units = total * take / 100;
  co.sh[seller.name] -= units; if (co.sh[seller.name] < 1e-6) delete co.sh[seller.name];
  co.sh[who] = (co.sh[who] || 0) + units;
  return done(G, `${who} bought ${Math.round(take)}% of ${co.name} from ${seller.name} for ${fmt(price)}.`);
}
export function offerStake(G, who, id, yes) { const co = firm(peek(G), id); if (!co || !co.sh[who]) return res(false, 'No share to offer.'); own(G); co.offer[who] = !!yes; return done(G, yes ? 'Your share is open to offers.' : 'Your share is not for sale.'); }
export function invest(G, who, id, amt) {
  const co = firm(peek(G), id); if (!co || !(amt > 0)) return res(false, 'Nothing to invest in.');
  if (capitalOf(G, who) < amt) return res(false, `You need ${fmt(amt)}.`);
  const value = Math.max(100, valueOf(G, co)), total = Object.values(co.sh).reduce((a, b) => a + b, 0);
  own(G); move(G, { p: who }, co, amt); co.sh[who] = (co.sh[who] || 0) + total * amt / value;
  return done(G, `${who} put ${fmt(amt)} into ${co.name} and holds ${Math.round(stakeOf(co, who))}%.`);
}
export function setWage(G, who, id, wage) { const [co, no] = run(G, who, id); if (!co) return no; co.wage = r2(clamp(wage, 1, 30)); return done(G, `${co.name} pays ${fmt2(co.wage)} a day.`); }
export const maxHands = (co) => KINDS[co.k].crew * co.lvl + 2;
export function setHands(G, who, id, n) { const [co, no] = run(G, who, id); if (!co) return no; co.hands = Math.round(clamp(n, 0, maxHands(co))); return done(G, `${co.name} will take on up to ${co.hands} hands.`); }
export function setPrice(G, who, id, p) { const [co, no] = run(G, who, id); if (!co) return no; co.price = [0.9, 1, 1.1].includes(p) ? p : 1; return done(G, `${co.name}: ${co.price < 1 ? 'cheap' : co.price > 1 ? 'dear' : 'fair'} prices.`); }
export function setAd(G, who, id, amt) { const [co, no] = run(G, who, id); if (!co) return no; co.ad = [0, 3, 8].includes(amt) ? amt : 0; return done(G, co.ad ? `${co.name} spends ${fmt(co.ad)} a day on advertising.` : `${co.name} stops advertising.`); }
export function setMode(G, who, id, mode) {
  const [co, no] = run(G, who, id); if (!co) return no; if (co.k !== 'camp') return res(false, 'Only a logging camp cuts.');
  if (mode === 'a' && policy(G).rule) return res(false, 'The forest rule forbids cutting beyond regrowth.');
  co.mode = mode === 'a' ? 'a' : 's'; return done(G, co.mode === 'a' ? 'The camp will cut hard.' : 'The camp will cut no faster than the forest grows.');
}
export function setTract(G, who, id, tract) { const [co, no] = run(G, who, id); if (!co) return no; if (co.k !== 'camp' || !own(G).tr[tract]) return res(false, 'No such tract.'); co.tract = tract; return done(G, `The camp moves to ${TRACTS.find((t) => t.id === tract).name}.`); }
export const expandCost = (G, co) => buildCost(G, KINDS[co.k].open * co.lvl * 0.6, 'works');
export function expand(G, who, id) {
  const [co, no] = run(G, who, id); if (!co) return no; if (co.lvl >= MAX_LEVEL) return res(false, 'It is as large as the site allows.');
  const c = expandCost(G, co); if (co.cash < c) return res(false, `Expanding costs ${fmt(c)} from the firm\u2019s reserve.`);
  move(G, co, 'suppliers', c); co.lvl++; co.hands = Math.min(maxHands(co), co.hands + KINDS[co.k].crew - 1);
  return done(G, `${co.name} is enlarged to size ${co.lvl} for ${fmt(c)}.`);
}
export const openCost = (G, kind) => buildCost(G, KINDS[kind].open, 'works') + 300;
export function openFirm(G, who, kind) {
  if (!KINDS[kind]) return res(false, 'No such trade.'); const T0 = peek(G);
  if (T0.co.length >= MAX_FIRMS) return res(false, 'There is no site left to build on.');
  const cost = openCost(G, kind); if (capitalOf(G, who) < cost) return res(false, `Opening one costs ${fmt(cost)}.`);
  const T = own(G), co = { id: 'tb' + (T.co.length + 1), k: kind, name: `${String(who).split(' ').pop()} ${KINDS[kind].t.replace(/ (\w)/g, (m, c) => ' ' + c.toUpperCase())}`, sh: { [who]: 100 }, cash: 0, stock: 0, lvl: 1, wage: goingWage(G), hands: KINDS[kind].crew - 1, price: 1, ad: 0, crew: [], offer: {}, in: 0, out: 0, open: 0, pl: [], fill: 1, shift: 0 };
  if (kind === 'camp') { co.tract = [...TRACTS].sort((a, b) => T.tr[b.id].v / b.cap - T.tr[a.id].v / a.cap)[0].id; co.mode = 's'; }
  T.co.push(co); move(G, { p: who }, 'suppliers', cost - 300); move(G, { p: who }, co, 300);
  return done(G, `${who} opened ${co.name} for ${fmt(cost)}, ${fmt(300)} of it working capital.`);
}
export function buyTract(G, who, id) {
  const x = peek(G).tr[id]; if (!x || !x.holder) return res(false, 'That is public forest; it is not for sale.'); if (x.holder === who) return res(false, 'You hold it.');
  if (!(peek(G).tr[id].offer ?? !isP(G, x.holder))) return res(false, 'The holder will not sell.');
  const price = r2(tractValue(G, id) * PREMIUM); if (capitalOf(G, who) < price) return res(false, `It costs ${fmt(price)}.`);
  const T = own(G); move(G, { p: who }, { p: x.holder }, price); T.tr[id].holder = who; delete T.tr[id].offer;
  return done(G, `${who} bought the tract for ${fmt(price)}.`);
}
export function takeJob(G, who, id, yes = true) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such firm.');
  if (yes && co.crew.includes(who)) return res(false, 'Already on the books.');
  if (yes && co.crew.length >= maxHands(co)) return res(false, 'No place on the crew.');
  const T = own(G); for (const c of T.co) c.crew = c.crew.filter((n) => n !== who); if (yes) co.crew.push(who);
  return done(G, yes ? `${who} is on the books at ${co.name}: ${fmt2(co.wage)} each working day.` : `${who} left ${co.name}.`);
}
export function workShift(G, who, id) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such firm.');
  const day = G.career.s.day; if (peek(G).shifted[who] === day) return res(false, 'One shift a day.');
  if (co.cash < co.wage) return res(false, 'The firm cannot pay a shift today.');
  const T = own(G); T.shifted[who] = day; co.shift++; move(G, co, { p: who }, co.wage);
  return done(G, `A shift at ${co.name}: ${fmt2(co.wage)} paid. The extra hand counts in tonight\u2019s output.`);
}

// ------------------------------------------------------------------ owners who are not at the keyboard decide for themselves
function decide(G, co, i) {
  const T = own(G), who = managerOf(co); if (!who || isP(G, who) || (G.career.s.day + i) % 5) return;
  // a firm short of pay money gets capital from its holder, through the same door anybody uses
  if (co.cash < co.wage * co.hands * 3 && capitalOf(G, who) > 400) invest(G, who, co.id, 200);
  const gw = goingWage(G); if (Math.abs(co.wage - gw) > 0.2) setWage(G, who, co.id, gw);
  const full = co.stock / (KINDS[co.k].stockCap * co.lvl);
  if (co.k !== 'camp') { const p = full > 0.8 ? 0.9 : full < 0.15 ? 1.1 : 1; if (p !== co.price) setPrice(G, who, co.id, p); const a = full > 0.6 && co.cash > 300 ? 3 : 0; if (a !== co.ad) setAd(G, who, co.id, a); }
  else {
    const f = T.tr[co.tract].v / TRACTS.find((t) => t.id === co.tract).cap;
    if (f < 0.4) { const best = [...TRACTS].sort((a, b) => T.tr[b.id].v / b.cap - T.tr[a.id].v / a.cap)[0]; if (best.id !== co.tract) setTract(G, who, co.id, best.id); }
    const mode = T.px.lum > LUM0 * 1.25 && f > 0.6 && !policy(G).rule ? 'a' : 's'; if (mode !== co.mode) setMode(G, who, co.id, mode);
  }
  const short = T.last?.short || 0;
  if (full < 0.15 && short > 2 && co.hands < maxHands(co) && co.cash > co.wage * 20) setHands(G, who, co.id, co.hands + 1);
  else if (full > 0.85 && co.hands > 2) setHands(G, who, co.id, co.hands - 1);
  if (co.pl.length >= 7 && weekNet(co) > 5 && short > 2 && co.hands >= maxHands(co) && full < 0.3 && co.cash > expandCost(G, co) * 1.2) expand(G, who, co.id);
}
// once a week the best-off person outside the best firm buys into it, on the same terms as anybody
function investors(G) {
  const T = own(G); if (G.career.s.day % 7) return;
  const best = [...T.co].sort((a, b) => weekNet(b) - weekNet(a))[0]; if (!best || weekNet(best) <= 0) return;
  const me = playerName(G), price = valueOf(G, best) * 0.05 * PREMIUM;
  const who = peopleOf(G).filter((n) => n !== me && n !== managerOf(best) && capitalOf(G, n) > price * 3).sort((a, b) => capitalOf(G, b) - capitalOf(G, a))[0];
  if (who) buyStake(G, who, best.id, 5);
}

// ------------------------------------------------------------------ one day of the trade. Returns what the treasury is owed.
export function timberDay(G) {
  const s = G.career.s, T = own(G); if (T.day === s.day) return { tax: 0, cause: null };
  const E = s.eco || {}, P = policy(G), season = seasonOf(G), storm = /storm/i.test(String(G.sky?.w?.name || '')), gw = goingWage(G);
  const lum = T.px.lum, log = T.px.log;
  const before = Object.fromEntries(T.co.map((c) => [c.id, { cash: c.cash, stock: c.stock * unitPrice(G, c) }]));
  const grown = {}; for (const t of TRACTS) { grown[t.id] = regrowthOf(G, t.id); T.tr[t.id].v = r2(Math.min(t.cap, T.tr[t.id].v + grown[t.id])); }
  T.co.forEach((c, i) => decide(G, c, i)); investors(G);
  let taxed = 0; const tax = (from, amt) => { taxed += move(G, from, 'treasury', amt); };
  // wages: named people on the crew are paid into their own purses, the rest of the hands as a body
  const payCrew = (co, active) => {
    const named = co.crew.slice(0, active); for (const n of named) move(G, co, { p: n }, co.wage);
    move(G, co, 'crews', co.wage * Math.max(0, active - named.length));
  };
  // hands needed for the day's work, never more than the reserve can pay; a better wage gets more out of each
  const muster = (co, want, perHand) => {
    const eff = perHand * clamp(0.6 + 0.4 * co.wage / gw, 0.7, 1.15);
    const upkeep = Math.min(co.cash, KINDS[co.k].upkeep * co.lvl); move(G, co, 'suppliers', upkeep);
    move(G, co, 'papers', Math.min(co.cash, co.ad));
    const active = Math.max(0, Math.min(co.hands, Math.ceil(want / eff), Math.floor(co.cash / Math.max(1, co.wage))));
    return { active, can: (active + co.shift) * eff };
  };
  const room = (co) => Math.max(0, KINDS[co.k].stockCap * co.lvl - co.stock);

  // 1. the camps cut
  let cut = 0;
  const camps = T.co.filter((c) => c.k === 'camp');
  for (const c of camps) {
    const t = TRACTS.find((x) => x.id === c.tract), x = T.tr[c.tract], f = x.v / t.cap, hard = c.mode === 'a' && !P.rule;
    const perHand = 1.1 * (CUT_SEASON[season] || 1) * clamp(1.6 * f - 0.28, 0.2, 1.2) * (storm ? 0.5 : 1) * (hard ? 1.7 : 1);
    const allow = hard || f > 0.85 ? x.v : grown[t.id] / camps.filter((o) => o.tract === t.id).length;
    const want = Math.min(room(c), allow, x.v), M = muster(c, want, perHand);
    let q = Math.min(want, M.can); payCrew(c, M.active);
    const stump = stumpageOf(G, c.tract), sev = P.sev * log, due = stump + sev;
    q = r2(Math.max(0, Math.min(q, c.cash / due)));
    if (x.holder) move(G, c, { p: x.holder }, q * stump); else tax(c, q * stump);
    tax(c, q * sev);
    x.v = r2(x.v - q); c.stock = r2(c.stock + q); cut += q; c.fill = r2(c.fill * 0.8 + 0.2 * clamp(c.stock / 6, 0, 1));
  }
  // 2. the sawmills buy logs and saw them
  let sawn = 0, used = 0, wanted = 0;
  const offered = camps.reduce((a, c) => a + c.stock, 0);
  const mills = T.co.filter((c) => c.k === 'mill');
  const buyFrom = (buyer, sellers, want, price) => {
    let got = 0;
    for (const c of [...sellers].sort((a, b) => pull(G, b) - pull(G, a) || (a.id < b.id ? -1 : 1))) {
      const each = price * c.price, q = r2(Math.max(0, Math.min(want - got, c.stock, buyer.cash / each)));
      if (!q) continue; move(G, buyer, c, q * each); c.stock = r2(c.stock - q); got = r2(got + q);
    }
    return got;
  };
  for (const c of mills) {
    const need = Math.min(room(c), 10 * c.lvl), want = Math.min(need, camps.reduce((a, o) => a + o.stock, 0)); wanted += need;
    const M = muster(c, want, 1.7);
    const reserve = c.cash - c.wage * M.active;   // the pay is set aside before logs are bought
    payCrew(c, M.active);
    const yld = 0.88 + 0.02 * c.lvl, q = buyFrom(c, camps, Math.min(want, M.can, Math.max(0, reserve) / log), log);
    c.stock = r2(c.stock + q * yld); used += q; sawn += q * yld;
  }
  // 3. who wants lumber today
  const realms = Object.values(s.realms || {}), rAvg = realms.length ? realms.reduce((a, b) => a + b, 0) / realms.length / 100 : 0;
  const spend = clamp(E.sec?.town?.out || 1, 0.4, 1.8);
  const D = {
    builders: r2(11 * spend * (0.6 + 0.8 * (E.conf ?? 0.5)) * (BUILD_SEASON[season] || 1) * Math.pow(LUM0 / lum, 0.5)),
    works: r2(P.works / 60 * Math.pow(LUM0 / lum, 0.2)),
    exports: lum < LUM0 * 1.3 ? r2(5 * clamp(1 + rAvg * 0.5, 0.4, 1.6) * clamp(1 - (P.tariff - 0.06) * 3, 0.5, 1.2)) : 0,
  };
  const demand = D.builders + D.works + D.exports;
  // 4. the yards restock from the mills and sell
  const yards = T.co.filter((c) => c.k === 'yard'), weight = yards.reduce((a, c) => a + pull(G, c), 0) || 1;
  let sold = 0;
  const restock = (y, budget, target) => {
    let got = 0;
    for (const m of [...mills].sort((a, b) => pull(G, b) - pull(G, a) || (a.id < b.id ? -1 : 1))) {
      const each = lum * 0.8 * m.price, n = r2(Math.max(0, Math.min(target - y.stock - got, m.stock, budget / each)));
      if (!n) continue; budget -= move(G, y, m, n * each); m.stock = r2(m.stock - n); got = r2(got + n); m.fill = r2(m.fill * 0.8 + 0.2);
    }
    return got;
  };
  for (const c of yards) {
    const share = demand * pull(G, c) / weight;
    const M = muster(c, Math.min(share, c.stock + mills.reduce((a, m) => a + m.stock, 0)), 4.5); const reserve = c.cash - c.wage * M.active; payCrew(c, M.active);
    const target = Math.min(KINDS.yard.stockCap * c.lvl, share * 6);
    c.stock = r2(c.stock + restock(c, Math.max(0, reserve), target));
    const q = r2(Math.max(0, Math.min(share, c.stock, M.can))), rev = q * lum * c.price;
    if (q && demand) for (const k of ['builders', 'works', 'exports']) move(G, k, c, rev * D[k] / demand);
    c.stock = r2(c.stock - q); sold += q; c.fill = r2(c.fill * 0.8 + 0.2 * (share ? q / share : 1));
  }
  // 5. profits above a working reserve go to the holders, in proportion
  for (const c of T.co) {
    const day = c.cash - before[c.id].cash + c.stock * unitPrice(G, c) - before[c.id].stock;
    c.pl.push(r2(day)); if (c.pl.length > 7) c.pl.shift(); c.shift = 0;
    const excess = c.cash - 800 * c.lvl;
    if (excess > 4) { const out = excess * 0.25; for (const h of holders(c)) move(G, c, { p: h.name }, out * h.pct / 100); }
  }
  // 6. the morning's prices: what it costs to make, leaned up or down by how much is lying in stock
  const sum = (L) => L.reduce((a, c) => a + c.stock, 0);
  const stumpAvg = camps.length ? camps.reduce((a, c) => a + stumpageOf(G, c.tract), 0) / camps.length : 3;
  const logT = (stumpAvg + 1.1 * gw) * (1 + 2 * P.sev) * clamp(Math.sqrt((wanted + 2) / (offered + 2)), 0.75, 1.5)   // logs wanted against logs on the landing;
  T.px.log = r2(clamp(log + (logT - log) * 0.25, 3, 40));
  const cover = (sum(mills) + sum(yards)) / Math.max(1, demand);
  const lumT = (T.px.log / 0.92 + 2.4 * gw) * clamp(Math.pow(7 / (cover + 3), 0.6), 0.65, 1.9);
  const imported = LUM0 * 1.5 * (1 + (P.tariff - 0.06));   // dearer than this and it comes in by ship
  T.px.lum = r2(clamp(lum + (Math.min(lumT, imported) - lum) * 0.25, 6, imported));
  const due = taxed + T.carry, whole = Math.floor(due); T.carry = r2(due - whole);
  T.last = { cut: r2(cut), sawn: r2(sawn), used: r2(used), sold: r2(sold), short: r2(Math.max(0, demand - sold)), demand: D, tax: whole };
  T.day = s.day; T.n++;
  T.hist.push([s.day, T.px.log, T.px.lum]); if (T.hist.length > 14) T.hist.shift();
  for (const [n, d] of Object.entries(T.shifted)) if (d < s.day) delete T.shifted[n];
  const move7 = T.hist.length > 7 ? T.px.lum / T.hist[T.hist.length - 8][2] - 1 : 0;
  return { tax: whole, cause: Math.abs(move7) > 0.08 ? `lumber ${move7 > 0 ? 'rose' : 'fell'} to ${fmt2(T.px.lum)} a load, and building is ${move7 > 0 ? 'dearer' : 'cheaper'}` : null };
}

// ------------------------------------------------------------------ cached figures for the screens and other modules
const SNAP = new WeakMap(); let builds = 0;
export function snapshot(G) {
  const s = G.career.s, T = peek(G), E = s.eco, c = SNAP.get(s);
  if (c && c.T === T && c.n === T.n && c.day === s.day && c.sev === E?.sevTax && c.tar === E?.tariff && c.rule === E?.forestRule && c.works === E?.works && c.wage === E?.wage && c.season === G.seed?.wx?.s) return c.data;
  builds++;
  const data = {
    px: { log: T.px.log, lumber: T.px.lum }, build: { home: buildIndex(G, 'home'), works: buildIndex(G, 'works'), fit: buildIndex(G, 'fit') },
    policy: policy(G), last: T.last || null,
    tracts: TRACTS.map((t) => ({ id: t.id, name: t.name, volume: T.tr[t.id].v, cap: t.cap, pct: T.tr[t.id].v / t.cap * 100, holder: T.tr[t.id].holder, regrowth: regrowthOf(G, t.id), stumpage: stumpageOf(G, t.id), value: tractValue(G, t.id) })),
    firms: T.co.map((co) => ({ id: co.id, kind: co.k, name: co.name, manager: managerOf(co), holders: holders(co), grade: gradeOf(G, co), value: valueOf(G, co), net: weekNet(co), cash: co.cash, stock: co.stock, level: co.lvl, wage: co.wage, hands: co.hands, price: co.price, ad: co.ad, mode: co.mode, tract: co.tract, crew: co.crew })),
  };
  SNAP.set(s, { T, n: T.n, day: s.day, sev: E?.sevTax, tar: E?.tariff, rule: E?.forestRule, works: E?.works, wage: E?.wage, season: G.seed?.wx?.s, data });
  return data;
}

// ------------------------------------------------------------------ the phone
const OPEN = new Set();
let SAID = { text: '', at: 0 };   // the last answer, kept across the redraw that follows it
export function mountTimber(G, host, redraw) {
  const V = snapshot(G), me = playerName(G), P = V.policy, cash = capitalOf(G, me);
  const again = () => { if (redraw) redraw(); else mountTimber(G, host); };
  const note = (t) => el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.85, margin: '4px 0' } }, t);
  const head = (t) => el('h3', { style: { margin: '12px 0 4px', color: 'var(--gold, #c9a45c)' } }, t);
  const line = (k, v) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } }, el('span', null, k), el('b', { style: { textAlign: 'right' } }, v));
  const msg = note(Date.now() - SAID.at < 8000 ? SAID.text : ''); msg.style.color = '#e8c56a'; msg.dataset.tbMsg = '1';
  const btn = (act, label, fn) => el('button', { class: 'btn small', 'data-tb': act, style: { margin: '2px 4px 2px 0' }, onclick: () => { const r = fn(); SAID = { text: r.msg, at: Date.now() }; G.ui?.toast?.(r.msg, '', 3600); again(); } }, label);
  const pc = (x) => (x >= 1 ? '+' : '') + Math.round((x - 1) * 100) + '%';
  const out = [head('Timber and lumber'),
    line('Logs, a load', fmt2(V.px.log)), line('Lumber, a load', fmt2(V.px.lumber)),
    line('Cost of building, against an ordinary year', `houses ${pc(V.build.home)} \u00b7 public works ${pc(V.build.works)} \u00b7 shop fittings ${pc(V.build.fit)}`),
    line('Severance tax on timber', Math.round(P.sev * 100) + '%'), line('Forest rule', P.rule ? 'in force: cut no more than grows' : 'none')];
  if (V.last) out.push(line('Yesterday, loads', `cut ${Math.round(V.last.cut)} \u00b7 sawn ${Math.round(V.last.sawn)} \u00b7 sold ${Math.round(V.last.sold)}${V.last.short >= 1 ? ` \u00b7 ${Math.round(V.last.short)} imported` : ''}`), line('To the treasury', fmt(V.last.tax)));
  else out.push(note('The first day\u2019s cutting is counted tonight.'));
  out.push(msg, head('Standing timber'));
  for (const t of V.tracts) {
    const row = el('div', { class: 'item' }, el('div', { class: 'h' }, `${t.name} \u00b7 ${Math.round(t.pct)}% standing`),
      el('div', { class: 'm' }, `${Math.round(t.volume).toLocaleString('en-US')} loads \u00b7 grows back ${t.regrowth.toFixed(1)} a day \u00b7 stumpage ${fmt2(t.stumpage)} \u00b7 ${t.holder ? 'held by ' + t.holder : 'public forest'}`));
    if (t.holder && t.holder !== me) row.append(btn('tract:' + t.id, `Buy the tract ${fmt(t.value * PREMIUM)}`, () => buyTract(G, me, t.id)));
    out.push(row);
  }
  for (const kind of ['camp', 'mill', 'yard']) {
    out.push(head(KINDS[kind].t + 's'));
    for (const f of V.firms.filter((x) => x.kind === kind)) {
      const mine = f.holders.find((h) => h.name === me), boss = f.manager === me, co = firm(peek(G), f.id);
      const d = el('details', { 'data-firm': f.id, ...(OPEN.has(f.id) ? { open: true } : {}), style: { padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } },
        el('summary', { style: { cursor: 'pointer' } }, `${f.name} \u00b7 grade ${f.grade.mark} \u00b7 ${f.net >= 0 ? '+' : '\u2212'}${fmt(Math.abs(f.net))} a day`));
      d.addEventListener('toggle', () => { d.open ? OPEN.add(f.id) : OPEN.delete(f.id); });
      d.append(note(`Run by ${f.manager}. Held: ${f.holders.map((h) => `${h.name} ${Math.round(h.pct)}%`).join(', ')}.`),
        line('Reserve', fmt(f.cash)), line(`In stock (${KINDS[kind].unit}, loads)`, String(Math.round(f.stock))), line('Value of the firm', fmt(f.value)),
        line('Size \u00b7 hands \u00b7 day wage', `${f.level} \u00b7 ${f.hands} \u00b7 ${fmt2(f.wage)}`), line('Self-grade', `${f.grade.score}/100`));
      if (kind === 'camp') d.append(line('Cutting', `${f.mode === 'a' ? 'hard' : 'sustainably'} at ${TRACTS.find((t) => t.id === f.tract).name}`));
      const a = el('div', { style: { margin: '6px 0' } });
      a.append(btn('stake:' + f.id, `Buy 10% \u2248 ${fmt(f.value * 0.1 * PREMIUM)}`, () => buyStake(G, me, f.id, 10)), btn('invest:' + f.id, `Invest ${fmt(100)}`, () => invest(G, me, f.id, 100)),
        btn('shift:' + f.id, `Work a shift ${fmt2(f.wage)}`, () => workShift(G, me, f.id)),
        f.crew.includes(me) ? btn('quit:' + f.id, 'Leave the job', () => takeJob(G, me, f.id, false)) : btn('job:' + f.id, 'Take a job', () => takeJob(G, me, f.id)));
      if (mine) { const open = offersShares(G, co, me); a.append(btn('offer:' + f.id, open ? 'Withdraw my share from sale' : 'Offer my share for sale', () => offerStake(G, me, f.id, !open))); }
      d.append(a);
      if (boss) {
        const m = el('div', { style: { margin: '6px 0' } }, note('You hold the largest share: you run it.'));
        m.append(btn('wage-:' + f.id, 'Wage \u2212', () => setWage(G, me, f.id, f.wage - 0.5)), btn('wage+:' + f.id, 'Wage +', () => setWage(G, me, f.id, f.wage + 0.5)),
          btn('hands-:' + f.id, 'One hand fewer', () => setHands(G, me, f.id, f.hands - 1)), btn('hands+:' + f.id, 'One hand more', () => setHands(G, me, f.id, f.hands + 1)),
          btn('expand:' + f.id, `Expand ${fmt(expandCost(G, co))}`, () => expand(G, me, f.id)));
        if (kind === 'camp') { m.append(btn('mode:' + f.id, f.mode === 'a' ? 'Cut sustainably' : 'Cut hard', () => setMode(G, me, f.id, f.mode === 'a' ? 's' : 'a'))); for (const t of TRACTS) if (t.id !== f.tract) m.append(btn(`move:${f.id}:${t.id}`, `Move to ${t.name}`, () => setTract(G, me, f.id, t.id))); }
        for (const [p, w] of [[0.9, 'Cheap'], [1, 'Fair'], [1.1, 'Dear']]) if (p !== f.price) m.append(btn(`price:${f.id}:${p}`, `${w} prices`, () => setPrice(G, me, f.id, p)));
        for (const [n, w] of [[0, 'No advertising'], [3, 'Advertise \u01923 a day'], [8, 'Advertise \u01928 a day']]) if (n !== f.ad) m.append(btn(`ad:${f.id}:${n}`, w, () => setAd(G, me, f.id, n)));
        d.append(m);
      }
      out.push(d);
    }
  }
  const o = el('div', { style: { margin: '8px 0' } });
  for (const k of Object.keys(KINDS)) o.append(btn('open:' + k, `Open a ${KINDS[k].t.toLowerCase()} ${fmt(openCost(G, k))}`, () => openFirm(G, me, k)));
  out.push(head('Build your own'), note(`Your purse: ${fmt(cash)}.`), o);
  host.replaceChildren(...out);
}
// the directory on the map page: who saws and sells, and at what grade
export function timberDirectory(G, host) {
  const V = snapshot(G);
  host.replaceChildren(el('h3', null, 'Timber yards, mills and camps'), ...V.firms.map((f) => el('div', { class: 'item' }, el('div', { class: 'h' }, f.name),
    el('div', { class: 'm' }, `${KINDS[f.kind].t} \u00b7 run by ${f.manager} \u00b7 grade ${f.grade.mark}${f.kind === 'yard' ? ` \u00b7 lumber ${fmt2(V.px.lumber * f.price)} a load` : ''}`))));
}

export function startTimber(G) {
  const me = () => playerName(G);
  const api = {
    snapshot: () => snapshot(G), state: () => peek(G), buildIndex: (k) => buildIndex(G, k), buildCost: (b, k) => buildCost(G, b, k), stats: () => ({ builds }), capital: (who = me()) => capitalOf(G, who),
    buyStake: (who, id, pct) => buyStake(G, who, id, pct), offerStake: (who, id, y) => offerStake(G, who, id, y), invest: (who, id, amt) => invest(G, who, id, amt), open: (who, kind) => openFirm(G, who, kind), buyTract: (who, id) => buyTract(G, who, id),
    wage: (who, id, w) => setWage(G, who, id, w), hands: (who, id, n) => setHands(G, who, id, n), price: (who, id, p) => setPrice(G, who, id, p), ad: (who, id, a) => setAd(G, who, id, a), mode: (who, id, m) => setMode(G, who, id, m), tract: (who, id, t) => setTract(G, who, id, t), expand: (who, id) => expand(G, who, id),
    job: (who, id, y) => takeJob(G, who, id, y), shift: (who, id) => workShift(G, who, id),
  };
  G.timber = api; if (typeof window !== 'undefined') window.ONUM_TIMBER = api;
  return api;
}
