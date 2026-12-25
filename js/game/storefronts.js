// The open storefront market, the wealth-to-action economy, city billboards and financial advisors.
//
// One set of rules for every citizen, the player and the townspeople alike: nothing here asks whether a person is the
// player. A citizen is known by name. The player's purse is s.cash; every other citizen's capital is kept in
// s.sfm.cap, opened once from what the town's own books already say about them (their shop's takings, their firm's
// health, their trade purse) and then moved only by real trade, wages, rents, sales and advertising.
//
// Wages are not set by any board or statute: each owner offers a wage, and a citizen takes the place only when the
// offer beats what they could earn elsewhere (the going wage of the town's hands, which follows supply and demand).
// Every sale, loss, boost and decision traces to real world state: households' spending, the weather, prices, fittings,
// stock, staff, competition between shops of the same trade, advertising reach, and the income tax rate.
import * as THREE from 'three';
import { bus, clamp, rng } from '../util.js';
import { buildCharacter } from '../actors/rig.js';
import { TRADES, bizOf } from './business.js';
import { buildCost } from './timber.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const r2 = (n) => Math.round(n * 100) / 100;
const UP = (s) => String(s || '').toUpperCase().trim();
const CIVIC = /^(parish|union|townhall|campaign|counter)$/;

// the trades of the street shops beyond Main Street, read from their signs
const STREET_KIND = [
  [/bak|pastry|patisserie/i, 'bakery'], [/grocer|butcher|fish|market/i, 'grocer'], [/caf|diner|tea|wine|tavern/i, 'cafe'],
  [/barber/i, 'barber'], [/tailor|cutter|hoeden|haberdash|shoe/i, 'tailor'], [/apoth|chemist/i, 'apothecary'],
  [/iron|hardware|radio|electric/i, 'iron'], [/chandler|laundry/i, 'chandlery'], [/ledger|news|stationer|book|print/i, 'courier'],
  [/hotel|inn/i, 'hotel'], [/kiosk/i, 'kiosk'],
];
const streetKind = (name) => (STREET_KIND.find(([re]) => re.test(name)) || [0, 'market'])[1];
const tradeOf = (k) => TRADES[k] || TRADES.market;

export const CHANNELS = {
  billboard: { t: 'City billboard', cost: 90, days: 7, reach: 0.85, word: 'the big boards on Main Street and the stadium road' },
  plaza:     { t: 'Illuminated plaza sign', cost: 45, days: 7, reach: 0.55, word: 'the lit signs on the pavements and plazas' },
  stadium:   { t: 'Stadium ad board', cost: 130, days: 7, reach: 1.0, word: 'the court apron boards in the stadium' },
  window:    { t: 'Storefront window card', cost: 12, days: 7, reach: 0.3, word: 'a card in the shop window' },
};
export const PRICE_STEPS = [0.85, 1, 1.15];
export const PRICE_WORD = { 0.85: 'Cheap', 1: 'Fair', 1.15: 'Dear' };

// ------------------------------------------------------------------ citizens and their money
export const playerName = (G) => G.seed?.you?.name || 'You';
export const isPlayer = (G, who) => !!who && who === playerName(G);

export function citizens(G) {
  const out = new Map();
  const add = (name, look, bg, kind) => { if (!name || out.has(name)) return; out.set(name, { name, look: look || null, bg: bg || '', kind: kind || '' }); };
  for (const n of G.seed?.npcs || []) add(n.name, n.look, n.bg, n.kind);
  for (const n of G.cast?.list || []) add(n.name, n.look || n.p?.look, n.p?.bg, n.kind);
  for (const p of G.seed?.people || []) add(p.name, p.look, p.bg, p.kind);
  for (const hh of G.seed?.town?.hh || []) for (const nm of hh.people || []) add(nm, null, '', 'town');
  add(playerName(G), G.seed?.you?.look, '', 'player');
  return [...out.values()];
}
export const citizenOf = (G, name) => citizens(G).find((c) => c.name === name) || null;

export function sfmOf(G) {
  const s = G.career.s;
  if (!s.sfm) s.sfm = { v: 1, units: {}, cap: {}, log: [], ads: [], advisors: {}, asks: {}, init: 0, day: null, seq: 1 };
  const M = s.sfm; M.units ||= {}; M.cap ||= {}; M.log ||= []; M.ads ||= []; M.advisors ||= {}; M.asks ||= {};
  return M;
}
function note(G, who, act, why, extra = {}) {
  const M = sfmOf(G); M.log.unshift({ d: G.career.s.day, who, act, why, ...extra }); if (M.log.length > 240) M.log.length = 240;
}
export const marketLog = (G, n = 40) => sfmOf(G).log.slice(0, n);

// going wage for a hand: the town's own wage level (it follows hiring and unemployment), in guilders a day
export const goingWage = (G) => r2(5 * clamp(G.career.s.eco?.wage || 1, 0.6, 1.8));
export const taxRate = (G) => clamp(G.career.s.eco?.tax ?? 0.12, 0, 0.6);
const spend = (G) => clamp(G.career.s.eco?.sec?.town?.out || 1, 0.4, 1.8);
function weatherF(G) { const w = String(G.sky?.wKey || G.wx?.k || ''); return w === 'storm' ? 0.75 : w === 'rain' ? 0.86 : w === 'snow' ? 0.92 : 1; }

function openCapital(G) {
  const M = sfmOf(G), s = G.career.s; if (M.init) return;
  const purses = s.town?.trade?.purses || {}, owners = s.town?.trade?.owners || {};
  for (const c of citizens(G)) {
    if (isPlayer(G, c.name) || M.cap[c.name] != null) continue;
    let v = 60 + (purses[c.name] || 0) * 4;          // what they carry and have saved from their trade
    v += (owners[c.name] || 0);                       // takings the shop trade already credited to them
    M.cap[c.name] = r2(v);
  }
  // a keeper's savings: the shop's worth on the books, weighted by how well it has been kept
  for (const f of Object.values(s.town?.firms || {})) if (f.owner && !isPlayer(G, f.owner)) M.cap[f.owner] = r2((M.cap[f.owner] || 0) + tradeOf(f.kind).base * 22 * (0.5 + clamp(f.health ?? 0.5, 0, 1)));
  M.init = 1;
}
export function capitalOf(G, who) { openCapital(G); if (isPlayer(G, who)) return G.career.s.cash || 0; return sfmOf(G).cap[who] || 0; }
function pay(G, who, amt) { const s = G.career.s; if (isPlayer(G, who)) s.cash = r2((s.cash || 0) - amt); else { const M = sfmOf(G); M.cap[who] = r2((M.cap[who] || 0) - amt); } }
function credit(G, who, amt) { if (!who) return; const s = G.career.s; if (isPlayer(G, who)) s.cash = r2((s.cash || 0) + amt); else { const M = sfmOf(G); M.cap[who] = r2((M.cap[who] || 0) + amt); } }

// ------------------------------------------------------------------ the storefronts
const unitId = (town, name) => (town || 'Esopus') + '|' + UP(name);
function playerBiz(G, u) { if (u.town !== 'Esopus' || u.street) return null; const B = G.career.s.biz?.shops || {}; return Object.values(B).find((b) => UP(b.name) === UP(u.name)) || null; }

export function syncUnits(G) {
  const M = sfmOf(G), s = G.career.s;
  const fronts = G.B?.shopfronts || [];
  const addUnit = (town, name, kind, key, x, z, street) => {
    if (CIVIC.test(kind) || CIVIC.test(key || '')) return;
    const id = unitId(town, name); if (M.units[id]) { const u = M.units[id]; if (x != null) { u.x = x; u.z = z; } return; }
    M.units[id] = { id, town: town || 'Esopus', name, kind, key: key || null, x, z, street: !!street, owner: null, operator: null, lease: null,
      level: 1, stock: 1, price: 1, hands: [], wage: goingWage(G), till: 0, life: 0, days: [], listed: null, sign: null, opened: s.day };
  };
  for (const sh of G.B?.places?.shops || []) {
    const n = G.B.nodes?.get(sh.p); addUnit('Esopus', sh.name, sh.kind, sh.key, n?.x, n?.z, false);
  }
  for (const f of fronts) {
    if (f.town === 'Esopus' && !f.street) continue;
    if (/consular|bank|savings|insurance|parish|town hall|union/i.test(f.name)) continue;
    addUnit(f.town || 'Esopus', f.name, streetKind(f.name), null, f.x, f.z, true);
  }
  // ownership as the town already records it
  for (const u of Object.values(M.units)) {
    if (u.owner || u._seeded) continue;
    u._seeded = 1;
    const pb = playerBiz(G, u);
    if (pb) { u.owner = playerName(G); u.level = pb.level || 1; u.price = pb.price || 1; continue; }
    const f = u.key ? s.town?.firms?.[u.key] : Object.values(s.town?.firms || {}).find((x) => UP(x.name) === UP(u.name));
    if (f) {
      if (!f.open) { u.owner = null; u.listed = { by: 'town', ask: askingOf(G, u), d: f.closed || s.day, why: 'closed and to let' }; continue; }
      u.owner = f.owner || null; if (u.owner && !isPlayer(G, u.owner) && sfmOf(G).cap[u.owner] == null) openCapital(G);
      continue;
    }
    if (u.street) {
      const b = s.brands?.[UP(u.name)];
      if (b?.by && !b.player) u.owner = b.by;
      else if (b?.player) u.owner = playerName(G);
      else { u.owner = null; u.listed = { by: 'town', ask: askingOf(G, u), d: s.day, why: 'no keeper on the books' }; }
    }
  }
  return M;
}
export const units = (G) => Object.values(syncUnits(G).units);
export const unitById = (G, id) => syncUnits(G).units[id] || null;
export function findUnit(G, name, town) { const L = units(G); return L.find((u) => UP(u.name) === UP(name) && (!town || u.town === town)) || L.find((u) => UP(u.name) === UP(name)) || null; }
export const operatorOf = (u) => u.lease?.tenant || u.owner;
export const ownedBy = (G, who) => units(G).filter((u) => u.owner === who);
export const runBy = (G, who) => units(G).filter((u) => operatorOf(u) === who);

export function valueOf(G, u) {
  const t = tradeOf(u.kind);
  const profit = avgNet(u);
  return Math.round(t.base * 22 * clamp(spend(G), 0.75, 1.3) * (0.8 + 0.2 * u.level) * (0.85 + 0.15 * u.stock) + Math.max(0, profit) * 6);
}
export function askingOf(G, u) { return Math.round(valueOf(G, u) * (u.owner ? 1 : 0.8)); }   // an empty door sells under its worth
export const rentOf = (G, u) => Math.round(valueOf(G, u) * 0.004 + 2);
const avgNet = (u) => { const D = (u.days || []).slice(0, 7); return D.length ? D.reduce((a, d) => a + d.net, 0) / D.length : 0; };
const avgRev = (u) => { const D = (u.days || []).slice(0, 7); return D.length ? D.reduce((a, d) => a + d.rev, 0) / D.length : 0; };

export function listings(G) {
  return units(G).filter((u) => !u.owner || u.listed).map((u) => ({ id: u.id, name: u.name, town: u.town, kind: u.kind, owner: u.owner, ask: u.listed?.ask ?? askingOf(G, u), rent: rentOf(G, u), why: u.listed?.why || (u.owner ? 'listed by its owner' : 'unowned') }));
}

// ------------------------------------------------------------------ actions (the same for every citizen)
const res = (ok, msg, extra = {}) => ({ ok, msg, ...extra });
export function buy(G, who, id) {
  const u = unitById(G, id); if (!u) return res(false, 'No such storefront.');
  if (u.owner && !u.listed) return res(false, `${u.name} is not for sale.`);
  if (u.owner === who) return res(false, 'You already own it.');
  const ask = u.listed?.ask ?? askingOf(G, u);
  if (capitalOf(G, who) < ask) return res(false, `${who} has ${fmt(capitalOf(G, who))}, and ${u.name} asks ${fmt(ask)}.`);
  const seller = u.owner;
  pay(G, who, ask); if (seller) credit(G, seller, ask + Math.max(0, u.till)); else { /* the town's receivers keep the price of an empty door */ }
  // a player-run shop leaves the player's own books when it changes hands, and joins them when the player buys
  const B = bizOf(G);
  if (seller && isPlayer(G, seller)) { const pb = playerBiz(G, u); if (pb) delete B.shops[pb.id]; }
  u.owner = who; u.listed = null; if (u.lease && u.lease.tenant === who) u.lease = null;
  if (isPlayer(G, who) && u.town === 'Esopus' && !u.street) { const id2 = u.kind + ':' + u.name; if (!B.shops[id2]) B.shops[id2] = { id: id2, kind: u.kind, name: u.name, since: G.career.s.day, till: 0, price: u.price, hands: Math.max(1, u.hands.length), wage: u.wage, level: u.level, days: [], life: 0 }; }
  const f = u.key && G.career.s.town?.firms?.[u.key]; if (f) { f.owner = who; f.open = true; }
  note(G, who, `bought ${u.name} (${u.town}) for ${fmt(ask)}`, seller ? `bought from ${seller}, who had listed it` : 'an unowned storefront on the open market');
  if (isPlayer(G, who) || isPlayer(G, seller)) G.career.log(`${who} bought ${u.name} for ${fmt(ask)}.`, 'town');
  refreshBoards(G);
  return res(true, `${who} bought ${u.name} for ${fmt(ask)}.`, { price: ask });
}
export function listForSale(G, who, id, ask) {
  const u = unitById(G, id); if (!u || u.owner !== who) return res(false, 'Only the owner can list it.');
  ask = Math.max(1, Math.round(ask || valueOf(G, u)));
  u.listed = { by: who, ask, d: G.career.s.day, why: 'listed by its owner' };
  note(G, who, `listed ${u.name} at ${fmt(ask)}`, `worth about ${fmt(valueOf(G, u))} on its takings`);
  return res(true, `${u.name} is on the market at ${fmt(ask)}.`);
}
export function unlist(G, who, id) { const u = unitById(G, id); if (!u || u.owner !== who) return res(false, 'Only the owner can withdraw it.'); u.listed = null; return res(true, `${u.name} is off the market.`); }
export function sell(G, who, id) {
  const u = unitById(G, id); if (!u || u.owner !== who) return res(false, 'Only the owner can sell it.');
  // a sale on the open market: the best buyer with capital takes it at the asking price; otherwise it is listed
  const ask = u.listed?.ask ?? valueOf(G, u);
  const buyers = citizens(G).map((c) => c.name).filter((n) => n !== who && capitalOf(G, n) >= ask * 1.25).sort((a, b) => capitalOf(G, b) - capitalOf(G, a));
  u.listed = { by: who, ask, d: G.career.s.day, why: 'listed by its owner' };
  if (buyers.length && u.days.length) { const b = buyers[0]; const r = buy(G, b, id); if (r.ok) return res(true, `${b} bought ${u.name} for ${fmt(ask)}.`, { buyer: b }); }
  note(G, who, `put ${u.name} up for sale at ${fmt(ask)}`, 'no buyer with the capital has taken it yet');
  return res(true, `${u.name} is listed at ${fmt(ask)} until a buyer comes.`);
}
export function lease(G, who, id) {
  const u = unitById(G, id); if (!u) return res(false, 'No such storefront.');
  if (u.lease) return res(false, `${u.name} is already leased to ${u.lease.tenant}.`);
  if (u.owner === who) return res(false, 'You own it already.');
  if (u.owner && !u.listed) return res(false, `${u.name} is not offered for lease.`);
  const rent = rentOf(G, u), dep = rent * 7;
  if (capitalOf(G, who) < dep) return res(false, `The deposit is ${fmt(dep)}.`);
  pay(G, who, dep); if (u.owner) credit(G, u.owner, dep);
  u.lease = { tenant: who, rent, since: G.career.s.day, deposit: dep };
  if (!u.owner) u.listed = null;
  note(G, who, `leased ${u.name} at ${fmt(rent)} a day`, `a week's deposit of ${fmt(dep)} paid${u.owner ? ' to ' + u.owner : ''}`);
  return res(true, `${who} leased ${u.name} at ${fmt(rent)} a day.`);
}
export function endLease(G, who, id) { const u = unitById(G, id); if (!u?.lease || (u.lease.tenant !== who && u.owner !== who)) return res(false, 'Not your lease.'); const t = u.lease.tenant; u.lease = null; if (!u.owner) u.listed = { by: 'town', ask: askingOf(G, u), d: G.career.s.day, why: 'lease ended' }; note(G, who, `ended the lease on ${u.name}`, `${t} gives the keys back`); return res(true, 'The lease is ended.'); }
export function renovateCost(u, G) { return G ? buildCost(G, 250 * u.level, 'fit') : 250 * u.level; }   // fittings are joinery: they follow lumber
export function renovate(G, who, id) {
  const u = unitById(G, id); if (!u || operatorOf(u) !== who) return res(false, 'Only whoever runs it can renovate.');
  if (u.level >= 4) return res(false, 'It is fitted out to the highest grade.');
  const c = renovateCost(u, G); if (capitalOf(G, who) < c) return res(false, `It costs ${fmt(c)}.`);
  pay(G, who, c); u.level++;
  const pb = isPlayer(G, u.owner) && playerBiz(G, u); if (pb) pb.level = Math.max(pb.level, u.level);
  note(G, who, `renovated ${u.name} to grade ${u.level} for ${fmt(c)}`, 'better fittings raise quality and how many hands the shop can use');
  return res(true, `${u.name} is fitted out to grade ${u.level}.`);
}
export function stockCost(G, u) { return Math.round(tradeOf(u.kind).base * 1.2 * (1 - Math.min(1, u.stock)) + tradeOf(u.kind).base * 0.6); }
export function stock(G, who, id) {
  const u = unitById(G, id); if (!u || operatorOf(u) !== who) return res(false, 'Only whoever runs it can stock it.');
  const c = stockCost(G, u); if (capitalOf(G, who) < c) return res(false, `Stock costs ${fmt(c)}.`);
  pay(G, who, c); u.stock = 1;
  note(G, who, `stocked ${u.name} for ${fmt(c)}`, 'full shelves: no customer turned away for want of goods');
  return res(true, `${u.name} is stocked to the shelves.`);
}
export function setPrice(G, who, id, p) {
  const u = unitById(G, id); if (!u || operatorOf(u) !== who) return res(false, 'Only whoever runs it sets its prices.');
  if (!PRICE_STEPS.includes(p)) return res(false, 'Prices are Cheap, Fair or Dear.');
  u.price = p; const pb = isPlayer(G, u.owner) && playerBiz(G, u); if (pb) pb.price = p;
  note(G, who, `set ${u.name} to ${PRICE_WORD[p]} prices`, p < 1 ? 'more customers through the door, less on each sale' : p > 1 ? 'fewer customers, more on each sale' : 'the town knows where it stands');
  return res(true, `${u.name}: ${PRICE_WORD[p]} prices.`);
}
// staff: a named citizen takes the job only if the offered wage beats what they can earn elsewhere
function employed(G) { const S = new Set(); for (const u of units(G)) for (const h of u.hands) S.add(h); for (const n of G.cast?.list || []) if (n.job?.place && !n.job.out) S.add(n.name); return S; }
export function seekers(G) { const E = employed(G); const PUBLIC = /^(worker|public|wander|tourist|town|)$/;
  const kindOfName = new Map(citizens(G).map((c) => [c.name, c.kind || '']));
  const out = (G.cast?.list || []).filter((n) => n.job?.out).map((n) => n.name);
  return citizens(G).filter((c) => !E.has(c.name) && !isPlayer(G, c.name) && !ownedBy(G, c.name).length && (PUBLIC.test(kindOfName.get(c.name) || '') || out.includes(c.name)))
    .sort((a, b) => (out.includes(b.name) ? 1 : 0) - (out.includes(a.name) ? 1 : 0)); }
export function setWage(G, who, id, wage) { const u = unitById(G, id); if (!u || operatorOf(u) !== who) return res(false, 'Only whoever runs it sets its wages.'); u.wage = r2(clamp(wage, 0.5, 100)); note(G, who, `offers ${fmt(u.wage)} a day at ${u.name}`, `the going wage for a hand is ${fmt(goingWage(G))}`); return res(true, `${u.name} offers ${fmt(u.wage)} a day.`); }
export function hire(G, who, id, staff) {
  const u = unitById(G, id); if (!u || operatorOf(u) !== who) return res(false, 'Only whoever runs it can hire.');
  if (u.hands.length >= u.level + 1) return res(false, `A shop of grade ${u.level} has room for ${u.level + 1} hands.`);
  const S = seekers(G); if (!S.length) return res(false, 'Nobody is looking for work today.');
  const pick = staff ? S.find((c) => c.name === staff) : S[0]; if (!pick) return res(false, 'That citizen is not looking for work.');
  const outside = goingWage(G) * 0.9;  // what a seeker can expect elsewhere
  if (u.wage < outside) return res(false, `${pick.name} can earn about ${fmt(outside)} elsewhere; ${u.name} offers ${fmt(u.wage)}.`);
  u.hands.push(pick.name);
  note(G, who, `hired ${pick.name} at ${u.name} for ${fmt(u.wage)} a day`, `${pick.name} was looking for work and the offer beat the ${fmt(outside)} they could expect elsewhere`);
  return res(true, `${pick.name} starts at ${u.name}.`, { staff: pick.name });
}
export function fire(G, who, id) { const u = unitById(G, id); if (!u || operatorOf(u) !== who || !u.hands.length) return res(false, 'No hand to let go.'); const h = u.hands.pop(); note(G, who, `let ${h} go from ${u.name}`, 'one wage fewer to pay'); return res(true, `${h} is let go.`); }

// ------------------------------------------------------------------ advertising
export function activeAds(G, id) { const d = G.career.s.day; return sfmOf(G).ads.filter((a) => a.until > d && (!id || a.shop === id)); }
export function buyAd(G, who, id, channel) {
  const u = unitById(G, id), C = CHANNELS[channel]; if (!u || !C) return res(false, 'No such storefront or channel.');
  if (operatorOf(u) !== who) return res(false, 'Only whoever runs a shop advertises it.');
  if (capitalOf(G, who) < C.cost) return res(false, `${C.t} costs ${fmt(C.cost)}.`);
  if (activeAds(G, id).some((a) => a.ch === channel)) return res(false, `${u.name} already runs a ${C.t.toLowerCase()} campaign.`);
  pay(G, who, C.cost);
  const M = sfmOf(G), d = G.career.s.day;
  const ad = { id: 'ad' + (M.seq++), shop: id, who, ch: channel, from: d, until: d + C.days, cost: C.cost, base: avgRev(u), gained: 0 };
  M.ads.push(ad); if (M.ads.length > 200) M.ads = M.ads.filter((a) => a.until > d - 30);
  if (channel === 'stadium') stadiumSponsor(G, u, who);
  note(G, who, `bought ${C.t.toLowerCase()} advertising for ${u.name}: ${fmt(C.cost)} for ${C.days} days`, `reach ${C.reach}: ${C.word} bring more of the town's shoppers to ${u.name}`);
  refreshBoards(G);
  return res(true, `${u.name} is advertised on ${C.t.toLowerCase()} for ${C.days} days.`, { ad });
}
function stadiumSponsor(G, u, who) {
  try {
    const W = (G.world ||= {}); const A = W.stadiumAds; if (!A) return;
    A.fullGameSponsors ||= [];
    const label = displayOf(G, u).toUpperCase();
    if (!A.fullGameSponsors.some((x) => x.holder === label)) A.fullGameSponsors.push({ holder: label, tag: `${tradeOf(u.kind).word.toUpperCase()} \u00b7 ${u.town.toUpperCase()}`, bg: '#14243a', fg: '#f1d27a', bid: CHANNELS.stadium.cost, fullGame: true, storefront: u.id, by: who });
  } catch (e) { }
}
function displayOf(G, u) { const b = G.career.s.brands?.[UP(u.name)]; return b?.name || u.name; }
// advertising lift for a shop: sum of reach of its live campaigns, scaled by how many people are out spending
export function adLift(G, u) {
  const A = activeAds(G, u.id); if (!A.length) return 0;
  const reach = A.reduce((a, x) => a + CHANNELS[x.ch].reach, 0);
  return clamp(0.22 * reach * clamp(spend(G) / 0.8, 0.6, 1.4), 0, 0.6);
}

// ------------------------------------------------------------------ the day's trade for every storefront
function competition(G, u, all) {
  const rivals = all.filter((x) => x !== u && x.kind === u.kind && x.town === u.town && operatorOf(x));
  if (!rivals.length) return 1;
  const mine = u.price / (0.9 + 0.1 * u.level) / (1 + adLift(G, u));
  const theirs = rivals.reduce((a, x) => a + x.price / (0.9 + 0.1 * x.level) / (1 + adLift(G, x)), 0) / rivals.length;
  return clamp(Math.pow(theirs / mine, 0.6), 0.7, 1.3);
}
function tradeDay(G, u, all) {
  const t = tradeOf(u.kind), op = operatorOf(u);
  // the player's own Main Street shops already keep their books in business.js: read those takings instead of trading twice
  const pb = playerBiz(G, u) && !u.lease ? playerBiz(G, u) : null;
  const lift = adLift(G, u);
  if (pb) {
    const last = pb.days?.[0]; const base = last ? last.rev : 0;
    const extra = Math.round(base * lift / (1 + lift));
    if (extra > 0) { pb.till += Math.round(extra * t.margin); }
    return { d: G.career.s.day, rev: base, cost: last ? last.cost : 0, net: (last ? last.net : 0) + Math.round(extra * t.margin), ad: extra, books: 'business' };
  }
  const hands = u.hands.length + 1;   // the keeper works the counter too
  const staffed = 0.6 + 0.4 * Math.min(1, hands / (u.level + 1));
  const quality = (0.9 + 0.05 * u.level) * (G._supplyFactor ? G._supplyFactor(u.name) : 1);   // JAP-110: supply health from the delivery routes
  const stockF = 0.55 + 0.45 * clamp(u.stock, 0, 1);
  const wages = u.hands.reduce((a, h) => a + u.wage * (u.wagePaid?.[h] ?? 1), 0);
  const volume = spend(G) * quality * stockF * weatherF(G) * Math.pow(u.price, -1.6) * staffed * competition(G, u, all) * (1 + lift);
  const rev = t.base * u.level * volume * u.price;
  const goods = rev * (1 - t.margin) / u.price, upkeep = 3 * u.level;
  const gross = rev - goods - wages - upkeep;
  const tax = Math.max(0, gross) * taxRate(G);
  const rent = u.lease ? u.lease.rent : 0;
  const net = gross - tax - rent;
  return { d: G.career.s.day, rev: Math.round(rev), cost: Math.round(goods + wages + upkeep + tax + rent), net: Math.round(net), wages: Math.round(wages), tax: Math.round(tax), rent, ad: Math.round(rev * lift / (1 + lift)), lift: +lift.toFixed(3) };
}

export function marketDay(G) {
  const M = syncUnits(G), s = G.career.s, d = s.day;
  if (M.day === d) return;
  openCapital(G);
  const all = Object.values(M.units);
  for (const u of all) {
    const op = operatorOf(u); if (!op) continue;
    // hands leave when the offer falls below what they can get elsewhere
    const outside = goingWage(G) * 0.9;
    if (u.hands.length && u.wage < outside) { const left = u.hands.splice(0); for (const h of left) note(G, h, `left ${u.name}`, `${u.name} pays ${fmt(u.wage)}, below the ${fmt(outside)} a hand can get elsewhere`); }
    if (!(playerBiz(G, u) && !u.lease)) u.stock = clamp(u.stock - 0.08, 0.2, 1);   // goods sell off the shelves; restocking is the operator's choice
    const r = tradeDay(G, u, all);
    for (const h of u.hands) credit(G, h, u.wage);
    if (u.lease && u.owner) credit(G, u.owner, u.lease.rent);
    if (r.books !== 'business') { u.till = r2(u.till + r.net); }
    u.life = r2(u.life + r.net); u.days.unshift(r); if (u.days.length > 30) u.days.length = 30;
    { const live = M.ads.filter((a) => a.shop === u.id && a.until > d - 1 && a.from < d); const rs = live.reduce((a, x) => a + CHANNELS[x.ch].reach, 0);
      for (const a of live) a.gained = Math.round((a.gained || 0) + (r.ad || 0) * CHANNELS[a.ch].reach / Math.max(0.01, rs)); }
    // a tenant who cannot pay the rent loses the lease
    if (u.lease && u.till < -u.lease.rent * 7) { const t = u.lease.tenant; u.lease = null; note(G, t, `lost the lease on ${u.name}`, 'the till could not cover a week of rent'); }
  }
  // campaigns that end report their return
  for (const a of M.ads) if (a.until <= d && !a.closed) { a.closed = 1; const u = M.units[a.shop]; note(G, a.who, `${CHANNELS[a.ch].t} campaign for ${u?.name || a.shop} ended`, `cost ${fmt(a.cost)}, brought about ${fmt(a.gained)} of extra takings over the counter`); }
  ambitionDay(G);
  M.day = d;
  refreshBoards(G);
}

// ------------------------------------------------------------------ universal self-grading ambition
export function netWorth(G, who) {
  let v = capitalOf(G, who);
  for (const u of ownedBy(G, who)) v += valueOf(G, u) + Math.max(0, u.till);
  if (isPlayer(G, who)) for (const b of Object.values(G.career.s.biz?.shops || {})) if (!ownedBy(G, who).some((u) => UP(u.name) === UP(b.name))) v += (TRADES[b.kind]?.base || 50) * b.level * 22 + Math.max(0, b.till);
  if (isPlayer(G, who)) for (const st of Object.values(G.career.s.mkt?.stocks || {})) v += (st.px || 0) * (st.own || 0);
  return Math.round(v);
}
export function gradeOf(G, who) {
  const M = sfmOf(G), w = netWorth(G, who);
  const owners = new Set(units(G).map((u) => u.owner).filter(Boolean)); owners.add(who);
  const peers = [...owners].map((n) => netWorth(G, n)).sort((a, b) => a - b);
  const rank = peers.filter((x) => x < w).length / Math.max(1, peers.length - 1 || 1);
  const A = (M.amb ||= {}); const h = (A[who] ||= { hist: [] });
  const past = h.hist.length ? h.hist[Math.max(0, h.hist.length - 7)] : w;
  const trend = past > 0 ? (w - past) / past : 0;
  const shops = runBy(G, who);
  const profit = shops.reduce((a, u) => a + avgNet(u), 0);
  const idle = shops.length ? 0 : capitalOf(G, who) > 1500 ? 1 : 0;
  const grade = Math.round(clamp(30 + rank * 40 + clamp(trend * 200, -20, 20) + clamp(profit / 10, -10, 15) - idle * 10, 0, 100));
  return { who, grade, worth: w, rank: +rank.toFixed(2), trend: +trend.toFixed(3), profit: Math.round(profit), shops: shops.length, peers: peers.length };
}
function recordWorth(G, who) { const M = sfmOf(G); const A = (M.amb ||= {}); const h = (A[who] ||= { hist: [] }); h.hist.push(netWorth(G, who)); if (h.hist.length > 30) h.hist.shift(); }

// expected daily profit of a storefront for a would-be operator, from real demand
function expectedNet(G, u) {
  if (u.days.length) return avgNet(u);
  const t = tradeOf(u.kind);
  const rev = t.base * u.level * spend(G) * weatherF(G) * 0.9;
  return rev * t.margin - 3 * u.level - rev * t.margin * taxRate(G);
}

function ambitionDay(G) {
  const M = sfmOf(G), s = G.career.s;
  const people = new Set(units(G).map((u) => operatorOf(u)).filter(Boolean));
  // ambitious citizens with capital look for a door of their own
  const rich = citizens(G).map((c) => c.name).filter((n) => !isPlayer(G, n) && capitalOf(G, n) > 1200);
  for (const n of rich) people.add(n);
  let acts = 0;
  for (const who of people) {
    if (isPlayer(G, who)) { recordWorth(G, who); const g = gradeOf(G, who); M.amb[who].grade = g.grade; runAdvisor(G, who); continue; }
    recordWorth(G, who);
    const g = gradeOf(G, who); M.amb[who].grade = g.grade;
    let acted = false;
    for (const u of runBy(G, who)) {
      const net = avgNet(u), cap = capitalOf(G, who);
      // keep working capital in the till, move profit to the owner
      if (u.till > 150) { const take = r2(u.till - 100); u.till = 100; credit(G, who, take); }
      // stock when shelves are thin and the shop sells
      if (u.stock < 0.7 && cap > stockCost(G, u) + 200) { stock(G, who, u.id); acted = true; continue; }
      // hire when customers outrun the hands and the wage offered can win a seeker
      const want = u.level + 1;
      if (u.hands.length + 1 < want && net > u.wage * 1.5) { if (u.wage < goingWage(G)) setWage(G, who, u.id, goingWage(G)); const r = hire(G, who, u.id); if (r.ok) { acted = true; continue; } }
      // price to the demand: dear when spending is strong and competition is light, cheap when spending is weak
      const rivals = units(G).filter((x) => x !== u && x.kind === u.kind && x.town === u.town && operatorOf(x)).length;
      const want_p = spend(G) > 1.05 && rivals <= 1 ? 1.15 : spend(G) < 0.75 || rivals >= 3 ? 0.85 : 1;
      if (u.price !== want_p) { setPrice(G, who, u.id, want_p); acted = true; }
      // advertise when the shop's takings can carry it and it is not already promoted
      if (!activeAds(G, u.id).length && net > 15) {
        const rivalsAd = units(G).some((x) => x !== u && activeAds(G, x.id).some((a) => a.ch === 'billboard' || a.ch === 'plaza'));
        // a promotion ladder: a shop that pays its way moves up from a window card to the plaza signs and the city billboards
        const had = (ch) => M.ads.some((x) => x.shop === u.id && x.ch === ch);
        const ch = (net > 12 || rivalsAd) && had('plaza') && cap > CHANNELS.billboard.cost + 150 ? 'billboard' : net > 18 && had('window') ? 'plaza' : net > 25 && cap > 600 ? 'plaza' : 'window';
        if (cap > CHANNELS[ch].cost + 250) { const r = buyAd(G, who, u.id, ch); if (r.ok) { acted = true; continue; } }
      }
      // stadium boards when a shop is doing well and the League draws crowds
      if (net > 120 && cap > 900 && !activeAds(G, u.id).some((a) => a.ch === 'stadium')) { const r = buyAd(G, who, u.id, 'stadium'); if (r.ok) { acted = true; continue; } }
      // reinvest: renovate when the shop earns back the cost within a season
      if (u.level < 4 && net * 30 > renovateCost(u, G) && cap > renovateCost(u, G) + 300) { renovate(G, who, u.id); acted = true; continue; }
      // a shop losing money week after week is listed
      if (u.owner === who && !u.listed && u.days.length >= 7 && u.days.slice(0, 7).every((x) => x.net < 0)) { listForSale(G, who, u.id, valueOf(G, u)); acted = true; }
    }
    // expansion: buy or lease an open door when it pays better than holding cash
    const mine = runBy(G, who).length;
    if (mine < 3) {
      const L = listings(G).filter((l) => l.owner !== who).map((l) => ({ ...l, u: unitById(G, l.id) })).filter((l) => l.u);
      const scored = L.map((l) => { const en = expectedNet(G, l.u); return { ...l, en, roi: en * 30 / Math.max(1, l.ask) }; }).filter((l) => l.en > 8).sort((a, b) => b.roi - a.roi);
      const best = scored[0];
      if (best) {
        const cap = capitalOf(G, who);
        if (cap > best.ask + 250) { const r = buy(G, who, best.id); if (r.ok) { note(G, who, `expanded into ${best.u.name}`, `grade ${g.grade}: ${fmt(cap)} idle capital, and ${best.u.name} should keep about ${fmt(best.en)} a day on today's spending (${spend(G).toFixed(2)}), a month's return of ${Math.round(best.roi * 100)}%`); acted = true; } }
        else if (cap > rentOf(G, best.u) * 7 + 300 && !best.u.lease) { const r = lease(G, who, best.id); if (r.ok) { note(G, who, `took a lease to expand`, `grade ${g.grade}: not enough capital to buy ${best.u.name} (${fmt(best.ask)}), but the rent of ${fmt(best.rent)} a day is covered by about ${fmt(best.en)} a day of expected trade`); acted = true; } }
      }
    }
    if (acted) acts++;
    runAdvisor(G, who);
  }
  return acts;
}

// ------------------------------------------------------------------ financial advisors
const ADV_BG = /econom|bank|account|financ|actuar|clerk|business|audit|bookkeep|insur/i;
export function advisorPool(G) {
  const C = citizens(G).filter((c) => !isPlayer(G, c.name));
  const fit = C.filter((c) => ADV_BG.test(c.bg || ''));
  const rest = C.filter((c) => !fit.includes(c) && /staff|public|worker/.test(c.kind || ''));
  return [...fit, ...rest].slice(0, 8);
}
export const advisorFee = (G) => Math.round(20 * clamp(G.career.s.eco?.wage || 1, 0.6, 1.8));
export function hireAdvisor(G, who, adv, delegated = false) {
  const M = sfmOf(G); if (!advisorPool(G).some((c) => c.name === adv)) return res(false, 'That citizen does not advise.');
  if (M.advisors[who]?.adv === adv) { M.advisors[who].delegated = delegated; return res(true, `${adv} stays on.`); }
  const fee = advisorFee(G); if (capitalOf(G, who) < fee) return res(false, `The retainer is ${fmt(fee)}.`);
  pay(G, who, fee); credit(G, adv, fee);
  M.advisors[who] = { adv, since: G.career.s.day, delegated: !!delegated, fee };
  note(G, who, `retained ${adv} as financial advisor for ${fmt(fee)}`, delegated ? 'with authority to carry out the recommended ad buys and reinvestment' : 'for audits and recommendations');
  return res(true, `${adv} is retained.`);
}
export function dismissAdvisor(G, who) { const M = sfmOf(G); const a = M.advisors[who]; if (!a) return res(false, 'No advisor retained.'); delete M.advisors[who]; note(G, who, `released ${a.adv}`, 'the retainer ends'); return res(true, `${a.adv} is released.`); }

export function audit(G, who) {
  const M = syncUnits(G), s = G.career.s;
  const owns = ownedBy(G, who), runs = runBy(G, who);
  const cash = capitalOf(G, who);
  const rows = runs.map((u) => {
    const D = u.days.slice(0, 7), net = avgNet(u), rev = avgRev(u);
    const val = valueOf(G, u);
    return { id: u.id, name: u.name, town: u.town, kind: u.kind, owned: u.owner === who, leased: u.lease?.tenant === who, level: u.level, stock: +u.stock.toFixed(2), price: u.price, hands: u.hands.slice(), wage: u.wage, till: Math.round(u.till),
      rev: Math.round(rev), net: Math.round(net), value: val, roi: val ? +(net * 30 / val * 100).toFixed(1) : 0, days: D.length, ads: activeAds(G, u.id).map((a) => a.ch), listed: !!u.listed };
  });
  // the player's Main Street books
  if (isPlayer(G, who)) for (const b of Object.values(s.biz?.shops || {})) if (!rows.some((r) => UP(r.name) === UP(b.name))) {
    const D = (b.days || []).slice(0, 7), net = D.length ? D.reduce((a, d) => a + d.net, 0) / D.length : 0, rev = D.length ? D.reduce((a, d) => a + d.rev, 0) / D.length : 0;
    const val = Math.round((TRADES[b.kind]?.base || 50) * b.level * 22);
    rows.push({ id: 'biz:' + b.id, name: b.name, town: 'Esopus', kind: b.kind, owned: true, level: b.level, stock: 1, price: b.price, hands: b.hands, wage: b.wage, till: Math.round(b.till), rev: Math.round(rev), net: Math.round(net), value: val, roi: val ? +(net * 30 / val * 100).toFixed(1) : 0, days: D.length, ads: [], biz: true });
  }
  const tills = rows.reduce((a, r) => a + Math.max(0, r.till), 0), prop = owns.reduce((a, u) => a + valueOf(G, u), 0);
  const daily = rows.reduce((a, r) => a + r.net, 0);
  const holdings = isPlayer(G, who) ? Object.values(s.mkt?.stocks || {}).reduce((a, st) => a + (st.px || 0) * (st.own || 0), 0) : 0;
  const tax = taxRate(G);
  const balance = { cash: Math.round(cash), tills: Math.round(tills), property: Math.round(prop), securities: Math.round(holdings), netWorth: netWorth(G, who) };
  const cashflow = { dailyNet: Math.round(daily), monthlyNet: Math.round(daily * 30), revenue: Math.round(rows.reduce((a, r) => a + r.rev, 0)) };
  const taxExposure = { rate: tax, monthlyTax: Math.round(Math.max(0, daily) * 30 * tax / Math.max(0.01, 1 - tax)), note: `income tax stands at ${Math.round(tax * 100)}%` };
  const expansion = listings(G).filter((l) => l.owner !== who).map((l) => { const u = unitById(G, l.id); const en = expectedNet(G, u); return { ...l, expectedDaily: Math.round(en), paybackDays: en > 0 ? Math.round(l.ask / en) : null, affordable: cash >= l.ask }; }).sort((a, b) => (a.paybackDays ?? 1e9) - (b.paybackDays ?? 1e9)).slice(0, 5);
  const recs = [];
  for (const r of rows) {
    if (r.biz) continue;
    if (r.stock < 0.7) recs.push({ act: 'stock', id: r.id, t: `Restock ${r.name}`, why: `shelves are ${Math.round(r.stock * 100)}% full, so customers are turned away` });
    if (r.hands.length + 1 < r.level + 1 && r.net > r.wage * 1.5) recs.push({ act: 'hire', id: r.id, t: `Take on a hand at ${r.name}`, why: `it keeps ${fmt(r.net)} a day with ${r.hands.length + 1} at the counter; a shop of grade ${r.level} can use ${r.level + 1}` });
    if (!r.ads.length && r.net > 15) recs.push({ act: 'ad', id: r.id, ch: r.net > 90 ? 'billboard' : 'plaza', t: `Advertise ${r.name} on ${r.net > 90 ? 'a city billboard' : 'a plaza sign'}`, why: `it earns ${fmt(r.net)} a day and runs no campaign; advertising reach brings more of the town's shoppers` });
    if (r.level < 4 && r.net * 30 > renovateCost({ level: r.level }, G)) recs.push({ act: 'renovate', id: r.id, t: `Renovate ${r.name} to grade ${r.level + 1}`, why: `${fmt(renovateCost({ level: r.level }))} is earned back in about ${Math.max(1, Math.round(renovateCost({ level: r.level }) / Math.max(1, r.net)))} days of its profit` });
    if (r.days >= 7 && r.net < 0) recs.push({ act: 'price', id: r.id, t: `Rethink prices or sell ${r.name}`, why: `it has lost money, averaging ${fmt(r.net)} a day` });
  }
  const idle = cash - rows.length * 300;
  const ex = expansion.find((e) => e.affordable && e.expectedDaily > 8);
  if (ex && idle > ex.ask) recs.push({ act: 'buy', id: ex.id, t: `Buy ${ex.name} (${ex.town}) for ${fmt(ex.ask)}`, why: `${fmt(cash)} sits in capital while ${ex.name} should keep about ${fmt(ex.expectedDaily)} a day, paying back in about ${ex.paybackDays} days` });
  else if (ex && idle > 0) recs.push({ act: 'lease', id: ex.id, t: `Lease ${ex.name} at ${fmt(ex.rent)} a day`, why: `capital of ${fmt(cash)} cannot buy it outright, but the rent is covered by about ${fmt(ex.expectedDaily)} a day` });
  if (cashflow.monthlyNet > 0 && tax > 0.15) recs.push({ act: 'note', t: 'Mind the tax', why: `at ${Math.round(tax * 100)}% about ${fmt(taxExposure.monthlyTax)} a month goes in income tax; reinvesting in fittings and stock is paid from takings before profit` });
  if (!recs.length) recs.push({ act: 'note', t: 'Hold steady', why: rows.length ? 'the shops are stocked, staffed and promoted in line with their takings' : 'no storefront is run yet; watch the listings for a door that pays back' });
  const adv = M.advisors[who] || null;
  return { who, day: s.day, advisor: adv, grade: gradeOf(G, who), balance, cashflow, storefronts: rows, taxExposure, expansion, recommendations: recs, spending: +spend(G).toFixed(3), weather: String(G.sky?.wKey || ''), goingWage: goingWage(G) };
}
function runAdvisor(G, who) {
  const M = sfmOf(G), a = M.advisors[who]; if (!a) return;
  if (G.career.s.day % 7 === 0) { const fee = a.fee || advisorFee(G); if (capitalOf(G, who) >= fee) { pay(G, who, fee); credit(G, a.adv, fee); } }
  if (!a.delegated) return;
  const A = audit(G, who);
  for (const r of A.recommendations.slice(0, 2)) {
    let out = null;
    if (r.act === 'stock') out = stock(G, who, r.id); else if (r.act === 'hire') out = hire(G, who, r.id); else if (r.act === 'ad') out = buyAd(G, who, r.id, r.ch);
    else if (r.act === 'renovate') out = renovate(G, who, r.id); else if (r.act === 'buy') out = buy(G, who, r.id); else if (r.act === 'lease') out = lease(G, who, r.id);
    if (out?.ok) note(G, a.adv, `acting for ${who}: ${r.t}`, r.why, { delegated: 1 });
  }
}

// ------------------------------------------------------------------ 3D city billboards and signage
let GROUP = null, BOARDS = [], ADV_RIGS = [];
const BOARD_SPOTS = [
  // Main Street, Esopus: big boards at the ends of the street, facing along it
  { id: 'main-w', ch: 'billboard', x: 898, y: 0, z: 0, ry: Math.PI / 2, w: 9, h: 4.2, top: 7.6 },
  { id: 'main-e', ch: 'billboard', x: 1072, y: 0, z: 0, ry: -Math.PI / 2, w: 9, h: 4.2, top: 7.6 },
  // the stadium road
  { id: 'stadium', ch: 'billboard', x: 1249.6, y: 0, z: 75, ry: -Math.PI / 2, w: 8, h: 3.8, top: 7.2 },
  // illuminated plaza / pavement signs
  { id: 'plaza-hall', ch: 'plaza', x: 952, y: 0, z: 9.5, ry: Math.PI, w: 2.2, h: 3.2, top: 3.4 },
  { id: 'plaza-market', ch: 'plaza', x: 916, y: 0, z: -9.5, ry: 0, w: 2.2, h: 3.2, top: 3.4 },
  { id: 'plaza-east', ch: 'plaza', x: 1214, y: 0, z: 57, ry: 0, w: 2.2, h: 3.2, top: 3.4 },
];
function adCanvas(w, h, ad, u, G, ch) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const big = ch === 'billboard';
  if (!ad) {
    x.fillStyle = '#17202b'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9a45c'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24);
    x.fillStyle = '#e8c56a'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.round(h * 0.16)}px Georgia, serif`; x.fillText(big ? 'ESOPUS CITY BILLBOARD' : 'ESOPUS PLAZA SIGN', w / 2, h * 0.38);
    x.fillStyle = '#f3ead8'; x.font = `500 ${Math.round(h * 0.1)}px system-ui, sans-serif`; x.fillText(`Advertising space \u00b7 ${fmt(CHANNELS[ch].cost)} a week`, w / 2, h * 0.62);
  } else {
    const pal = [['#5a1a1e', '#f6ead0', '#e2c27a'], ['#1b2c4a', '#f4f1ea', '#e8c56a'], ['#1d2b22', '#f0dfb5', '#c9a45c'], ['#141414', '#e8c56a', '#e8c56a']];
    const p = pal[(ad.id.charCodeAt(ad.id.length - 1) || 0) % pal.length];
    x.fillStyle = p[0]; x.fillRect(0, 0, w, h);
    x.strokeStyle = p[2]; x.lineWidth = 12; x.strokeRect(14, 14, w - 28, h - 28);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const name = displayOf(G, u).toUpperCase();
    let fs = Math.round(h * (big ? 0.26 : 0.13)); x.font = `700 ${fs}px Georgia, serif`; x.fillStyle = p[1];
    while (x.measureText(name).width > w * 0.86 && fs > 12) { fs -= 2; x.font = `700 ${fs}px Georgia, serif`; }
    x.fillText(name, w / 2, h * (big ? 0.4 : 0.36));
    x.fillStyle = p[2]; x.font = `600 ${Math.round(h * (big ? 0.11 : 0.075))}px system-ui, sans-serif`;
    x.fillText(big ? `${tradeOf(u.kind).word.toUpperCase()} \u00b7 ${u.town.toUpperCase()}` : u.town.toUpperCase(), w / 2, h * (big ? 0.66 : 0.58));
    x.fillStyle = p[1]; x.font = `500 ${Math.round(h * (big ? 0.085 : 0.065))}px system-ui, sans-serif`;
    x.fillText(`${PRICE_WORD[u.price] || 'Fair'} prices \u00b7 ${ad.who}`, w / 2, h * (big ? 0.82 : 0.76));
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildBoards(G) {
  if (!G.scene || GROUP) return;
  GROUP = new THREE.Group(); GROUP.name = 'cityBillboards'; G.scene.add(GROUP); BOARDS = [];
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.6 });
  for (const b of BOARD_SPOTS) {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z); g.rotation.y = b.ry;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: 0xffffff, emissiveIntensity: b.ch === 'plaza' ? 0.55 : 0.3 }));
    const yc = b.top - b.h / 2 + (b.ch === 'billboard' ? 0 : 0);
    face.position.set(0, b.ch === 'billboard' ? b.top - b.h / 2 : b.h / 2 + 0.1, 0.08); g.add(face);
    const back = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, b.h + 0.3, 0.14), steel); back.position.set(0, face.position.y, 0); g.add(back);
    if (b.ch === 'billboard') {
      for (const sx of [-b.w * 0.32, b.w * 0.32]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, face.position.y - b.h / 2, 10), steel); post.position.set(sx, (face.position.y - b.h / 2) / 2, -0.05); g.add(post); }
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.8, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffe2a0, emissiveIntensity: 1.2 })); lamp.position.set(0, face.position.y + b.h / 2 + 0.3, 0.3); g.add(lamp);
    } else {
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.12, 0.5), steel); base.position.set(0, 0.06, 0); g.add(base);
    }
    face.material.emissiveMap = null;
    GROUP.add(g);
    BOARDS.push({ ...b, face, key: '' });
  }
  // financial advisors: real citizens, standing at their desks in the Town Hall front office on Main Street
  try {
    const pool = advisorPool(G).slice(0, 2);
    pool.forEach((c, i) => {
      if (!c.look) return;
      const rig = buildCharacter(c.look, { detail: 1 });
      const o = rig.mesh;
      if (!o || !o.position) return;
      o.position.set(949 + i * 2.2, 0.15, 15.2); o.rotation.y = Math.PI;
      o.name = 'advisor:' + c.name; G.scene.add(o); ADV_RIGS.push({ name: c.name, obj: o, rig });
    });
  } catch (e) { console.warn('advisors rig', e); }
}
export function refreshBoards(G) {
  try {
    if (!GROUP) buildBoards(G); if (!GROUP) return;
    const M = sfmOf(G);
    for (const b of BOARDS) {
      const live = activeAds(G).filter((a) => a.ch === b.ch).sort((a, c) => a.from - c.from || a.id.localeCompare(c.id));
      const idx = BOARDS.filter((x) => x.ch === b.ch).indexOf(b);
      const ad = live.length ? live[(idx + Math.floor((G.clock?.minute || 0) / 30)) % live.length] : null;
      const u = ad && M.units[ad.shop];
      const key = ad && u ? ad.id + '|' + u.price + '|' + displayOf(G, u) : 'vacant';
      if (key === b.key) continue;
      b.key = key;
      const old = b.face.material.map;
      const t = adCanvas(b.ch === 'billboard' ? 1024 : 440, b.ch === 'billboard' ? 480 : 640, ad && u ? ad : null, u, G, b.ch);
      b.face.material.map = t; b.face.material.emissiveMap = t; b.face.material.needsUpdate = true; b.userData = { ad: ad?.id || null };
      old?.dispose?.();
    }
    // storefront window cards for shops running window campaigns
    for (const u of Object.values(M.units)) {
      const want = activeAds(G, u.id).some((a) => a.ch === 'window');
      if (want && !u._card && u.x != null) {
        const f = (G.B?.shopfronts || []).find((q) => UP(q.name) === UP(u.name) && (q.town || 'Esopus') === u.town);
        const z = f ? f.z + (f.z > (u.z ?? f.z) ? 0.3 : -0.3) : u.z;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: adCanvas(384, 256, { id: 'w1', who: operatorOf(u) }, u, G, 'billboard'), emissive: 0xffffff, emissiveIntensity: 0.2 }));
        card.material.emissiveMap = card.material.map;
        card.position.set(u.x + 2.4, 1.9, f ? f.z + (Math.sin(f.ry) < -0.5 || Math.cos(f.ry) > 0.5 ? 0 : 0) + (f.ry === 0 ? 0.35 : -0.35) : z);
        card.rotation.y = f ? f.ry : 0; card.name = 'windowAd:' + u.id; GROUP.add(card); u._card = 1; CARDS.set(u.id, card);
      } else if (!want && CARDS.has(u.id)) { GROUP.remove(CARDS.get(u.id)); CARDS.delete(u.id); u._card = 0; }
    }
  } catch (e) { console.warn('boards', e); }
}
const CARDS = new Map();
export const boardState = () => BOARDS.map((b) => ({ id: b.id, ch: b.ch, x: b.x, z: b.z, showing: b.key, hasMap: !!b.face.material.map }));

// ------------------------------------------------------------------ phone: the Finance app
export function financeView(G, b, redraw) {
  const el = (t, a = {}, ...k) => { a = a || {}; const n = document.createElement(t); for (const [x, v] of Object.entries(a)) { if (x === 'class') n.className = v; else if (x.startsWith('on')) n.addEventListener(x.slice(2), v); else if (x === 'style') Object.assign(n.style, v); else n.setAttribute(x, v); } for (const c of k.flat()) if (c != null) n.append(c); return n; };
  const me = playerName(G), M = syncUnits(G);
  const say = (r) => { msg.textContent = r.msg; redraw?.(); };
  const msg = el('p', { class: 'note', style: { color: '#e8c56a', minHeight: '1.2em' } });
  const btn = (t, fn, off) => el('button', { class: 'btn small', style: { margin: '2px 4px 2px 0' }, ...(off ? { disabled: 'disabled', title: off } : {}), onclick: () => { const r = fn(); if (r) msg.textContent = r.msg; redraw?.(); } }, t);
  const head = (t) => el('h3', { style: { margin: '12px 0 4px', color: 'var(--gold, #c9a45c)' } }, t);
  const item = (...k) => el('div', { class: 'item' }, ...k);
  b.append(el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.85 } }, 'The open storefront market: every door in Esopus and the towns can be bought, leased, renovated, stocked, priced, staffed, advertised or sold, by anyone with the capital. Wages are whatever an owner offers and a hand accepts.'));
  b.append(msg);
  const g = gradeOf(G, me);
  b.append(head('Your standing'), item(el('b', null, `Capital ${fmt(capitalOf(G, me))} \u00b7 net worth ${fmt(g.worth)}`), el('div', { class: 'm' }, `Self-grade ${g.grade}/100 \u00b7 ahead of ${Math.round(g.rank * 100)}% of ${g.peers} owners \u00b7 trend ${(g.trend * 100).toFixed(1)}%`)));

  b.append(head('On the market'));
  const L = listings(G);
  if (!L.length) b.append(item('No storefront is listed today.'));
  for (const l of L.slice(0, 30)) {
    const u = unitById(G, l.id);
    b.append(item(el('b', null, `${l.name} \u00b7 ${l.town}`), el('div', { class: 'm' }, `${tradeOf(l.kind).word} \u00b7 asks ${fmt(l.ask)} \u00b7 lease ${fmt(l.rent)} a day \u00b7 ${l.owner ? 'owned by ' + l.owner : 'unowned'} (${l.why}) \u00b7 grade ${u.level}`),
      el('div', null, btn(`Buy ${fmt(l.ask)}`, () => buy(G, me, l.id), capitalOf(G, me) < l.ask ? 'Not enough capital' : ''), btn(`Lease`, () => lease(G, me, l.id)))));
  }

  b.append(head('Your storefronts'));
  const mine = runBy(G, me);
  if (!mine.length) b.append(item('You run no storefront on the open market yet.'));
  for (const u of mine) {
    const last = u.days[0];
    const row = item(el('b', null, `${displayOf(G, u)} \u00b7 ${u.town}`), el('div', { class: 'm' }, `${u.owner === me ? 'owned' : 'leased from ' + (u.owner || 'the town')} \u00b7 grade ${u.level} \u00b7 stock ${Math.round(u.stock * 100)}% \u00b7 ${PRICE_WORD[u.price]} prices \u00b7 hands: ${u.hands.join(', ') || 'none'} at ${fmt(u.wage)} \u00b7 till ${fmt(u.till)}${last ? ` \u00b7 yesterday ${fmt(last.net)} on ${fmt(last.rev)}` : ''}${u.listed ? ` \u00b7 listed at ${fmt(u.listed.ask)}` : ''}`));
    const acts = el('div', null);
    acts.append(btn(`Renovate (${fmt(renovateCost(u, G))})`, () => renovate(G, me, u.id)), btn(`Stock (${fmt(stockCost(G, u))})`, () => stock(G, me, u.id)));
    for (const p of PRICE_STEPS) if (p !== u.price) acts.append(btn(PRICE_WORD[p], () => setPrice(G, me, u.id, p)));
    acts.append(btn('Hire a hand', () => hire(G, me, u.id)), btn('Offer going wage', () => setWage(G, me, u.id, goingWage(G))));
    if (u.hands.length) acts.append(btn('Let a hand go', () => fire(G, me, u.id)));
    for (const [k, C] of Object.entries(CHANNELS)) acts.append(btn(`${C.t} ${fmt(C.cost)}`, () => buyAd(G, me, u.id, k)));
    if (u.owner === me) { acts.append(u.listed ? btn('Withdraw listing', () => unlist(G, me, u.id)) : btn(`List for sale (${fmt(valueOf(G, u))})`, () => listForSale(G, me, u.id)), btn('Sell on the market', () => sell(G, me, u.id))); }
    if (u.till > 0) acts.append(btn(`Empty till ${fmt(u.till)}`, () => { const n = u.till; u.till = 0; credit(G, me, n); return res(true, `${fmt(n)} taken from the till.`); }));
    row.append(acts); b.append(row);
  }

  b.append(head('Live advertising'));
  const ads = activeAds(G);
  if (!ads.length) b.append(item('No campaign is running. The boards show space for let.'));
  for (const a of ads) { const u = unitById(G, a.shop); b.append(item(`${CHANNELS[a.ch].t}: ${u ? displayOf(G, u) : a.shop}`, el('div', { class: 'm' }, `bought by ${a.who} \u00b7 day ${a.from} to ${a.until} \u00b7 ${fmt(a.cost)} \u00b7 extra takings so far ${fmt(a.gained || 0)}`))); }

  b.append(head('Financial advisors'));
  const cur = M.advisors[me];
  if (cur) b.append(item(`Retained: ${cur.adv}`, el('div', { class: 'm' }, `since day ${cur.since} \u00b7 ${fmt(cur.fee)} a week${cur.delegated ? ' \u00b7 delegated to act' : ''}`), btn(cur.delegated ? 'Stop delegating' : 'Delegate ad buys & reinvestment', () => { cur.delegated = !cur.delegated; return res(true, cur.delegated ? `${cur.adv} will carry out recommendations.` : `${cur.adv} advises only.`); }), btn('Release', () => dismissAdvisor(G, me))));
  else for (const c of advisorPool(G).slice(0, 4)) b.append(item(c.name, el('div', { class: 'm' }, `${c.bg || 'of the town'} \u00b7 retainer ${fmt(advisorFee(G))} \u00b7 office: Esopus Town Hall, Main Street`), btn('Retain', () => hireAdvisor(G, me, c.name)), btn('Retain & delegate', () => hireAdvisor(G, me, c.name, true))));
  const A = audit(G, me);
  b.append(head(`Audit${cur ? ' by ' + cur.adv : ''}`));
  b.append(item(el('b', null, 'Balance sheet'), el('div', { class: 'm' }, `cash ${fmt(A.balance.cash)} \u00b7 tills ${fmt(A.balance.tills)} \u00b7 property ${fmt(A.balance.property)} \u00b7 securities ${fmt(A.balance.securities)} \u00b7 net worth ${fmt(A.balance.netWorth)}`)));
  b.append(item(el('b', null, 'Cashflow'), el('div', { class: 'm' }, `daily net ${fmt(A.cashflow.dailyNet)} \u00b7 monthly ${fmt(A.cashflow.monthlyNet)} \u00b7 daily takings ${fmt(A.cashflow.revenue)}`)));
  b.append(item(el('b', null, 'Tax exposure'), el('div', { class: 'm' }, `${A.taxExposure.note} \u00b7 about ${fmt(A.taxExposure.monthlyTax)} a month on current profit`)));
  for (const r of A.storefronts) b.append(item(`${r.name} \u00b7 ${r.town}`, el('div', { class: 'm' }, `takings ${fmt(r.rev)}/day \u00b7 net ${fmt(r.net)}/day \u00b7 worth ${fmt(r.value)} \u00b7 monthly ROI ${r.roi}%`)));
  b.append(el('b', null, 'Recommendations'));
  for (const r of A.recommendations) b.append(item(r.t, el('div', { class: 'm' }, r.why)));

  { const mu = el('div', { 'data-musicfin-host': '1' }); b.append(mu); import('./music.js').then((m) => m.mountMusicFinance(G, mu, redraw)).catch((e) => console.warn('music finance', e)); }
  b.append(head('The market ledger'));
  for (const l of marketLog(G, 25)) b.append(item(`Day ${l.d} \u00b7 ${l.who} ${l.act}`, el('div', { class: 'm' }, l.why)));
}

// in-shop hook: the counter menu offers the open-market actions for this door
export function shopActs(G, kind, name, add) {
  const u = findUnit(G, name, 'Esopus'); if (!u) return;
  const me = playerName(G);
  add({ t: 'The open storefront market', sub: `${u.owner ? 'Owned by ' + u.owner : 'Unowned'}${u.listed ? ` \u00b7 listed at ${fmt(u.listed.ask)}` : ''} \u00b7 leases, advertising, advisors`, run: () => { G.phone?.open?.(); setTimeout(() => G.phone?.go?.('finance'), 300); return 'You open the Finance app.'; } });
  if (operatorOf(u) === me) for (const [k, C] of Object.entries(CHANNELS)) add({ t: `Advertise on ${C.t.toLowerCase()}: ${fmt(C.cost)}`, sub: `${C.days} days on ${C.word}`, run: () => buyAd(G, me, u.id, k).msg });
}

// in-office consultation at the Town Hall
export function officeConsult(G, who = playerName(G)) {
  const pool = advisorPool(G); const a = sfmOf(G).advisors[who]?.adv || pool[0]?.name;
  return { advisor: a, office: 'Esopus Town Hall, Main Street', audit: audit(G, who) };
}

export function startStorefronts(G) {
  if (G._sfmStarted) return; G._sfmStarted = true;
  const boot = () => { try { syncUnits(G); openCapital(G); refreshBoards(G); } catch (e) { console.warn('storefronts', e); } };
  boot(); setTimeout(boot, 4000); G._sfmMod = { shopActs };
  bus.on('newday', () => { try { marketDay(G); } catch (e) { console.warn('storefront day', e); } });
  let t = 0;
  (G.tickers ||= []).push((dt) => { t += dt || 0; if (t < 5) return; t = 0; if (!GROUP) buildBoards(G); refreshBoards(G); });
  G.storefronts = { units: () => units(G), listings: () => listings(G), buy: (who, id) => buy(G, who, id), lease: (who, id) => lease(G, who, id), list: (who, id, ask) => listForSale(G, who, id, ask), sell: (who, id) => sell(G, who, id),
    renovate: (who, id) => renovate(G, who, id), stock: (who, id) => stock(G, who, id), price: (who, id, p) => setPrice(G, who, id, p), hire: (who, id, st) => hire(G, who, id, st), wage: (who, id, w) => setWage(G, who, id, w),
    ad: (who, id, ch) => buyAd(G, who, id, ch), day: () => marketDay(G), grade: (who) => gradeOf(G, who), audit: (who) => audit(G, who || playerName(G)), advisors: () => advisorPool(G), retain: (who, adv, d) => hireAdvisor(G, who, adv, d),
    log: (n) => marketLog(G, n), boards: () => boardState(), capital: (who) => capitalOf(G, who), consult: (who) => officeConsult(G, who), state: () => sfmOf(G), find: (n, t) => findUnit(G, n, t) };
}
