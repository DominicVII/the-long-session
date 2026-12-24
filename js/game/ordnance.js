// Ordnance tied strictly to national defence. Every figure here is a consequence of the state's real defence
// position, never a roll of the dice: no Math.random, no seeded noise.
//   the army appropriation (E.army)      -> the army's standing orders for guns and powder
//   the army's readiness (wargames)      -> how much of its strength it can put in the field, and what it fires off in training
//   the stockpile in the magazines       -> when it is below what defence needs, the army orders more to refill it
//   border tension (the realms, the conflict, the world's heat) -> readiness kept up and magazines kept full
//   defence treaties and alliances       -> allied orders, and the standing that lets us sell arms abroad
//   wartime mobilisation                 -> the works go to war output
//   foreign sales                        -> only to realms in good standing or bound to us by treaty, never to a realm at war
//                                           with us or under our sanctions; they pay the works and a duty to the treasury,
//                                           and arming a neighbour unsettles the realms that fear it
// Settled once each morning with the economy; nothing runs per frame. The ledger lives in s.eco.ord and saves with the career.
import { clamp } from '../util.js';
import { geoOf, nameOf } from './geopolitics.js';
import { forcesOf } from './wargames.js';

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export const PRICE = 40;          // guilders a crate, at the works' gate
const BASE_CAP = 35;              // crates a day the works turn out at ordinary output
const PER_APPRO = 0.25;           // crates the army orders a day for each guilder of its daily appropriation
const ALLY_ORDER = { alliance: 4, treaty: 2 };

export function ordOf(G) {
  const s = G.career.s, E = s.eco; if (!E) return null;
  if (!E.ord) E.ord = { v: 1, day: s.day, stock: 60, target: 60, demand: 1, orders: 0, made: 0, revenue: 0, exports: 0, exportRev: 0, duty: 0, firm: 0, buyers: {}, refused: {}, parts: {}, readiness: 55, tension: 0, war: false, treaties: [], hist: [], log: [] };
  const O = E.ord; O.hist ||= []; O.log ||= []; O.buyers ||= {}; O.refused ||= {}; O.parts ||= {}; O.treaties ||= [];
  return O;
}

// the defence position, read from the state as it stands
export function defenceState(G) {
  const s = G.career.s, E = s.eco || {}, g = geoOf(G);
  const realms = s.realms || {};
  const rk = Object.keys(realms);
  const rMin = rk.length ? Math.min(...rk.map((k) => realms[k])) / 100 : 0;
  const ours = g.pact.filter((p) => (p.a === 'us' || p.b === 'us') && p.until >= s.day);
  const other = (p) => (p.a === 'us' ? p.b : p.a);
  const wars = g.war.filter((w) => w.a === 'us' || w.b === 'us');
  const war = wars.length > 0 || !!s.conflict?.war || Object.values(s.dip?.realms || {}).some((R) => R?.war);
  const conflict = s.conflict ? clamp((s.conflict.pressure || 0) / 20, 0, 1) : 0;
  const heat = clamp((s.world?.heat ?? G.seed?.world?.heat ?? 0) / 100, 0, 1);
  const foes = wars.map((w) => (w.a === 'us' ? w.b : w.a));
  const hostile = foes.length ? Math.max(0, -Math.min(...foes.map((k) => (realms[k] ?? -50) / 100))) : 0;
  const tension = clamp(Math.max(Math.max(0, -rMin), conflict, war ? 0.6 + 0.4 * hostile : 0) * 0.8 + heat * 0.2, 0, 1);
  const tmap = {}; for (const p of ours) if (p.t === 'alliance' || p.t === 'treaty') { const k = other(p); if (p.t === 'alliance' || !tmap[k]) tmap[k] = p.t; }   // one tie per realm: an alliance outranks a treaty
  const treaties = Object.entries(tmap).map(([k, tt]) => ({ k, t: tt }));
  let readiness = 55; try { readiness = forcesOf(G, 'us').readiness; } catch (e) { /* forces not ready */ }
  const army = Number.isFinite(E.army) ? E.army : 60;
  return { army, readiness, tension, heat, rMin, war, wars: wars.length, treaties, pacts: ours, realms: rk };
}

// the day's demand for ordnance, in crates, with each cause named
export function demandOf(G, D = defenceState(G), O = ordOf(G)) {
  const E = G.career.s.eco;
  const armyOrders = D.army * PER_APPRO * (0.6 + 0.4 * D.readiness / 100) * (1 + 0.5 * D.tension);
  const target = 30 + D.army * 0.6 + D.readiness * 0.4 + D.tension * 60 + (D.war ? 80 : 0);
  const refill = clamp((target - (O?.stock ?? target)) * 0.08, 0, 40);
  const allied = D.treaties.reduce((a, t) => a + (ALLY_ORDER[t.t] || 0), 0);
  const mobil = D.war ? 0.35 * (armyOrders + 10) : 0;
  const total = armyOrders + refill + allied + mobil;
  const tariff = clamp(1 + ((E?.tariff ?? 0.06) - 0.06) * 0.6, 0.85, 1.2);
  return { armyOrders, refill, allied, mobil, total, target, tariff, demand: total / BASE_CAP };
}

// who may buy arms from us, and why or why not
export function exportStanding(G, k, D = defenceState(G)) {
  const s = G.career.s, rel = s.realms?.[k] ?? 0;
  const withUs = D.pacts.filter((p) => p.a === k || p.b === k);
  const atWar = G.career.s.geo?.war?.some((w) => (w.a === 'us' && w.b === k) || (w.b === 'us' && w.a === k)) || (s.conflict?.war && s.conflict.k === k) || !!s.dip?.realms?.[k]?.war;
  if (atWar) return { ok: false, why: 'at war with us', rel };
  if (withUs.some((p) => p.t === 'sanction')) return { ok: false, why: 'under our sanctions', rel };
  const treaty = withUs.find((p) => p.t === 'alliance' || p.t === 'treaty');
  if (treaty) return { ok: true, why: treaty.t === 'alliance' ? 'our ally' : 'treaty of friendship', rel, treaty: treaty.t };
  if (rel >= 20) return { ok: true, why: 'in good standing', rel };
  return { ok: false, why: 'no standing and no treaty', rel };
}

// one morning of the ordnance works
export function settleOrdnance(G, E, first, cause) {
  const s = G.career.s, O = ordOf(G); if (!O) return null;
  const D = defenceState(G), Q = demandOf(G, D, O), S = E.sec.arms;
  const out = clamp(S.cap * Q.demand * Q.tariff, 0.2, 2.5);
  S.out = out;                                   // the works run to the orders defence places; hiring follows output
  const made = BASE_CAP * out;
  const home = Q.armyOrders + Q.refill + Q.mobil;  // what our own army takes
  // foreign sales: only from the surplus above the magazines' need, and only to realms with standing
  const buyers = {}, refused = {}; let exports = 0;
  const surplus = Math.max(0, O.stock + made - home - Q.target);
  let pool = surplus * 0.5;
  for (const k of D.realms) {
    const st = exportStanding(G, k, D);
    if (!st.ok) { refused[k] = st.why; continue; }
    const N = s.geo?.n?.[k]; const want = 1.5 + (N?.m ?? 50) / 25 + (s.geo?.war?.some((w) => w.a === k || w.b === k) ? 3 : 0) + (st.treaty === 'alliance' ? 2 : 0);
    const got = Math.min(want, pool); if (got <= 0.001) { buyers[k] = { crates: 0, why: st.why + '; no surplus to sell' }; continue; }
    pool -= got; exports += got; buyers[k] = { crates: r2(got), why: st.why };
  }
  const before = O.stock;
  // the army's use: training and patrols wear the magazines down with readiness and tension; war burns them fast
  const used = 4 + D.readiness * 0.06 + D.tension * 6 + (D.war ? 18 : 0);
  O.stock = r2(clamp(before + made - exports - used, 0, 400));
  O.made = r2(made); O.orders = r2(Q.total); O.demand = r3(Q.demand * Q.tariff); O.target = r2(Q.target);
  O.exports = r2(exports); O.exportRev = Math.round(exports * PRICE * 1.25); O.duty = Math.round(O.exportRev * 0.1);
  O.revenue = Math.round(Math.min(made, home + Q.allied) * PRICE + O.exportRev);
  O.firm = r2((O.firm || 0) + O.revenue * 0.12 - S.jobs * 1.3 * 8 * 0.1);   // the works' own balance: margin less wages
  O.buyers = buyers; O.refused = refused; O.readiness = r2(D.readiness); O.tension = r3(D.tension); O.war = D.war; O.treaties = D.treaties;
  O.parts = { armyOrders: r2(Q.armyOrders), refill: r2(Q.refill), allied: r2(Q.allied), mobil: r2(Q.mobil), used: r2(used), appropriation: D.army, tariff: r3(Q.tariff) };
  O.hands = r2(S.jobs);
  if (!first) {
    // sales abroad: the duty reaches the treasury; the buyer grows a little stronger; realms hostile to the buyer grow warier of us
    if (O.duty && s.money) s.money.treasury = Math.round((s.money.treasury || 0) + O.duty);
    const g = s.geo;
    if (g && exports > 0) for (const [k, b] of Object.entries(buyers)) {
      if (!b.crates) continue;
      if (g.n[k]) g.n[k].m = r2(clamp(g.n[k].m + b.crates * 0.02, 0, 100));
      for (const j of D.realms) { if (j === k || !g.rel) continue; const kj = g.rel[pk(k, j)]; if (kj != null && kj < -20) { const key = pk('us', j); if (g.rel[key] != null) g.rel[key] = r2(clamp(g.rel[key] - b.crates * 0.03, -100, 100)); if (s.realms && s.realms[j] != null) s.realms[j] = r2(clamp(s.realms[j] - b.crates * 0.03, -100, 100)); } }
    }
    O.log.unshift({ d: s.day, t: ledgerLine(G) }); if (O.log.length > 20) O.log.length = 20;
    if (cause && Math.abs(O.stock - before) > 3) cause.push(O.stock > before ? 'the ordnance works filled the magazines' : 'the magazines ran down faster than the ordnance works filled them');
  }
  O.hist.push({ d: s.day, demand: O.demand, stock: O.stock, orders: O.orders, exports: O.exports }); if (O.hist.length > 60) O.hist.shift();
  O.day = s.day;
  return O;
}

export function ledgerLine(G) {
  const O = ordOf(G); if (!O) return '';
  const P = O.parts || {};
  return 'Ordnance: demand ' + Math.round(O.demand * 100) + '% of an ordinary year (' + P.armyOrders + ' crates for the army at ' + fmt(P.appropriation || 0) + ' a day, ' + P.refill + ' to refill the magazines, ' + P.allied + ' for allies, ' + P.mobil + ' for mobilisation); ' + O.made + ' crates made, ' + O.exports + ' sold abroad; magazines ' + O.stock + ' of ' + O.target + ' needed.';
}

// the inspectable ledger, drawn on the Economy page and the Situation Room board
export function ordnanceRows(G) {
  const O = ordOf(G); if (!O) return [];
  const s = G.career.s, P = O.parts || {};
  const nm = (k) => { try { return nameOf(G, k); } catch (e) { return k; } };
  const rows = [
    ['Defence appropriation, the army a day', fmt(P.appropriation ?? s.eco?.army ?? 0)],
    ['Readiness of the army', Math.round(O.readiness) + ' of 100'],
    ['Border tension', Math.round(O.tension * 100) + '%' + (O.war ? ' \u00b7 at war, mobilised' : '')],
    ['Defence treaties and alliances', O.treaties.length ? O.treaties.map((t) => (t.t === 'alliance' ? 'alliance with ' : 'treaty with ') + nm(t.k)).join(', ') : 'none'],
    ['Orders: the army', P.armyOrders + ' crates'],
    ['Orders: refilling the magazines', P.refill + ' crates'],
    ['Orders: allies', P.allied + ' crates'],
    ['Orders: wartime mobilisation', P.mobil + ' crates'],
    ['Demand on the works', Math.round(O.demand * 100) + '% of an ordinary year'],
    ['Made today', O.made + ' crates \u00b7 ' + Math.round(O.hands || 0) + 'k hands'],
    ['Magazines', O.stock + ' crates of ' + O.target + ' needed' + (O.stock < O.target ? ' (short ' + r2(O.target - O.stock) + ')' : ' (full)')],
    ['The works\u2019 revenue today', fmt(O.revenue) + ' \u00b7 balance ' + fmt(O.firm)],
    ['Sold abroad today', O.exports + ' crates \u00b7 ' + fmt(O.exportRev) + ', duty to the treasury ' + fmt(O.duty)],
  ];
  for (const [k, b] of Object.entries(O.buyers)) rows.push(['  Buyer: ' + nm(k), b.crates + ' crates \u00b7 ' + b.why]);
  for (const [k, why] of Object.entries(O.refused)) rows.push(['  Refused: ' + nm(k), why]);
  return rows;
}
export function ordnanceBlock(G, b, el, head, row) {
  try { const O = ordOf(G); if (!O) return; if (!O.hist.length) settleOrdnance(G, G.career.s.eco, true); b.append(head('Ordnance and national defence'));
    b.append(el('p', { style: { fontSize: '12px', opacity: 0.72, margin: '0 0 4px', lineHeight: 1.4 } }, 'What the ordnance works make, sell and store follows the country\u2019s defence exactly: the army\u2019s appropriation, its readiness, the magazines, the border, our defence treaties and any war. Arms go abroad only to realms in good standing or bound to us by treaty.'));
    for (const [k, v] of ordnanceRows(G)) b.append(row(k, v, null));
  } catch (e) { console.warn('ordnance ledger', e); }
}
