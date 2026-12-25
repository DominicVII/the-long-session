// Live NPC shopping and the store economy.
// Townspeople shop for real: each purchase takes an item off that shop's shelf, moves its price from the shopper's purse to
// the shop's till (the owner's, whether the owner is a townsperson or the player), and counts toward the shop's demand.
// Shelves that run low put in restock orders with the wholesaler; the order costs the till the wholesale price (which moves
// with the trade that makes the goods and the flood), arrives after a while, and feeds the shelf price. Prices move with
// demand, scarcity on the shelf, restock cost and the country's prices. The day's takings, shortages and restock costs are
// written into the town's books, the market record and the economy's Main Street trade.
// Everything lives in one small record, s.town.trade, keyed by town and shop name.
import { rng, bus, clamp } from '../util.js';
import { interiorOf } from '../world/towndetail.js';
import { keeperName } from './cities.js';

export const CATALOG = {
  grocer: [['apples', 'a bag of apples', 2], ['pears', 'pears', 2], ['plums', 'plums', 2], ['potatoes', 'potatoes', 2], ['onions', 'onions', 1], ['kale', 'kale', 1], ['bread', 'a loaf of bread', 1], ['cheese', 'Gouda', 3], ['eggs', 'eggs', 2], ['milk', 'milk', 1], ['herring', 'smoked herring', 3], ['pickles', 'pickles', 1], ['flour', 'flour', 4], ['coffee', 'coffee', 4]],
  general: [['apples', 'a bag of apples', 2], ['candles', 'candles', 2], ['soap', 'soap', 1], ['flour', 'flour', 4], ['coffee', 'coffee', 4], ['lamp', 'lamp oil', 2], ['rope', 'rope', 3]],
  cafe: [['coffee', 'a cup of coffee', 1], ['pie', 'apple pie', 2], ['cake', 'chocolate cake', 3], ['soup', 'a bowl of soup', 2], ['tea', 'tea', 1]],
  bakery: [['loaf', 'a white loaf', 1], ['rye', 'rye bread', 1], ['rolls', 'rolls', 2], ['cake2', 'honey cake', 3], ['tart', 'apple tart', 2], ['olie', 'oliebollen', 2]],
  butcher: [['chops', 'pork chops', 4], ['sausage', 'smoked sausage', 3], ['stew', 'stewing beef', 3], ['beef', 'a joint of beef', 9]],
  cloth: [['scarf', 'a wool scarf', 6], ['gloves', 'kid gloves', 8], ['hat', 'a felt hat', 12], ['shirt', 'a white shirt', 9], ['tie', 'a silk tie', 5], ['socks', 'socks', 2]],
  books: [['novel', 'a novel', 4], ['history', 'a history', 7], ['verse', 'verse', 3], ['newbook', 'a new book', 5], ['almanac', 'the almanac', 2], ['map', 'a map', 3], ['paper', 'the day’s paper', 1]],
  hardware: [['hammer', 'a claw hammer', 5], ['saw', 'a hand saw', 8], ['nails', 'nails', 1], ['paint', 'paint', 6], ['brush', 'a brush', 2], ['rope', 'rope', 3]],
  chemist: [['tonic', 'a tonic', 3], ['lozenges', 'lozenges', 1], ['powders', 'headache powders', 2], ['soap2', 'lavender soap', 2], ['cologne', 'cologne', 6], ['razor', 'a razor', 5]],
  barber: [['cut', 'a haircut', 3], ['shave', 'a shave', 2], ['tonic2', 'hair tonic', 2]],
  // the town's other trades, with the goods their counters sell (the services, a watch cleaned or a portrait taken, have no shelf)
  watch: [['pocketw', 'a silver pocket watch', 24], ['wristw', 'a wristwatch on a strap', 30], ['chain', 'a watch chain', 6], ['ring', 'a plain gold ring', 40], ['studs', 'cufflinks and studs', 9]],
  exchange: [['seedw', 'seed wheat, a bushel', 6], ['oats', 'oats for a horse, a sack', 3], ['coalc', 'coal, a hundredweight', 2]],
  tavern: [['ale', 'a pint of ale', 1], ['wine', 'a glass of wine', 2], ['bottle', 'a bottle to take home', 5]],
  fancy: [['toy', 'a tin toy', 3], ['pipe', 'a briar pipe and tobacco', 4], ['flowers', 'a bunch of flowers', 1], ['records', 'a gramophone record', 2], ['frame2', 'a silver photograph frame', 6]],
  bank: [],
};
const TRADE_OF = { apples: 'farm', pears: 'farm', plums: 'farm', potatoes: 'farm', onions: 'farm', kale: 'farm', eggs: 'farm', milk: 'farm', cheese: 'farm', beef: 'farm', chops: 'farm', sausage: 'farm', stew: 'farm',
  bread: 'mill', flour: 'mill', pie: 'mill', cake: 'mill', cake2: 'mill', loaf: 'mill', rye: 'mill', rolls: 'mill', tart: 'mill', olie: 'mill', herring: 'fish', pickles: 'farm', coffee: 'ship', tea: 'ship', soup: 'farm',
  candles: 'town', soap: 'town', soap2: 'town', lamp: 'ship', scarf: 'mill', gloves: 'mill', hat: 'mill', shirt: 'mill', tie: 'ship', socks: 'mill', novel: 'print', history: 'print', verse: 'print', newbook: 'print',
  almanac: 'print', map: 'print', paper: 'print', hammer: 'arms', saw: 'arms', nails: 'arms', paint: 'ship', brush: 'town', rope: 'dock', tonic: 'ship', lozenges: 'ship', powders: 'ship', cologne: 'ship', razor: 'arms',
  cut: 'town', shave: 'town', tonic2: 'ship',
  pocketw: 'works', wristw: 'works', chain: 'works', ring: 'mine', studs: 'works', seedw: 'farm', oats: 'farm', coalc: 'coal', ale: 'mill', wine: 'ship', bottle: 'ship',
  toy: 'works', pipe: 'ship', flowers: 'farm', records: 'print', frame2: 'works' };
const TARGET = (kind) => (kind === 'cafe' || kind === 'tavern' ? 30 : kind === 'bakery' ? 24 : kind === 'barber' ? 40 : kind === 'watch' ? 8 : 14);
const MAXS = (kind) => Math.round(TARGET(kind) * 1.6);
const LOW = (kind) => Math.ceil(TARGET(kind) * 0.35);
const r2 = (n) => +(+n).toFixed(2);
export const kindOf = (name) => interiorOf(name);
export const sells = (kind) => (CATALOG[kind] || []).length > 0;
const fresh = () => ({ sales: 0, rev: 0, restockOrders: 0, restockCost: 0, lost: 0 });

export function tradeOf(G) {
  const s = G.career.s, T = (s.town ||= { firms: {}, listed: [], struck: [], day: s.day });
  if (!T.trade) T.trade = { v: 1, shops: {}, purses: {}, owners: {}, day: s.day, log: [], today: fresh(), last: null, tot: { sales: 0, rev: 0, restock: 0 } };
  const t = T.trade; t.shops ||= {}; t.purses ||= {}; t.owners ||= {}; t.log ||= []; t.today ||= fresh(); t.tot ||= { sales: 0, rev: 0, restock: 0 };
  return t;
}
export const shopKey = (town, name) => (town || 'Esopus') + '|' + String(name || '').toUpperCase();

export function shopRec(G, town, name, kind) {
  const t = tradeOf(G), k = shopKey(town, name);
  let sh = t.shops[k];
  if (!sh) {
    kind = kind || kindOf(name);
    const r = rng('shopstock:' + k), stock = {};
    for (const [ik] of CATALOG[kind] || []) stock[ik] = Math.max(2, Math.round(TARGET(kind) * (0.55 + r() * 0.6)));
    sh = t.shops[k] = { n: String(name), t: town || 'Esopus', k: kind, stock, dem: {}, on: [], sold: 0, soldDay: 0, rev: 0, till: 0, restock: 0, lost: 0, dm: 1 };
  }
  return sh;
}
function townOfX(x) { return x > 600 && x < 1150 ? 'Kings Bend' : 'Esopus'; }
export function allShops(G) {
  const seen = new Map();
  for (const sp of G.director?.spots || []) if (sp.kind === 'tshop') { const name = String(sp.name || sp.label || ''); if (!name) continue; const town = sp.state || townOfX(sp.x); const k = shopKey(town, name); if (!seen.has(k)) seen.set(k, { name, town, kind: kindOf(name) }); }
  return [...seen.values()];
}

// who owns the shop: the player, if the player's books name it, otherwise the townsperson who keeps it
export function ownerOf(G, town, name) {
  const s = G.career.s, nm = String(name).toUpperCase();
  const biz = Object.values(s.biz?.shops || {}).find((b) => String(b.name).toUpperCase() === nm);
  if (biz) return { player: true, name: G.seed?.you?.name || 'the owner', biz };
  const f = Object.values(s.town?.firms || {}).find((x) => String(x.name).toUpperCase() === nm);
  if (f?.owner) return { player: false, name: f.owner, firm: f };
  const L = G.cast?.list || [];
  const o = L.find((n) => n.job?.place && String(n.job.place).toUpperCase() === nm && n.job.owner) || L.find((n) => n.job?.place && String(n.job.place).toUpperCase() === nm);
  return { player: false, name: o ? (o.p?.name || o.name) : keeperName(name, 0), firm: f || null };
}

function supplyF(G, item) {
  const E = G.career.s.eco, k = TRADE_OF[item], x = k && E?.sec?.[k]; if (!x) return 1;
  return clamp(Math.pow(1 / Math.max(0.4, x.out || 1), 0.45), 0.8, 1.35);
}
function cpiF(G) { const E = G.career.s.eco; return E?.cpi ? clamp(E.cpi / 100, 0.7, 1.6) : 1; }
export function wholesale(G, item, base) {
  const flood = 1 + Math.min(0.3, (G.career.s.flood || 0) * 0.3);
  return r2(base * 0.55 * supplyF(G, item) * cpiF(G) * flood);
}
export function priceOf(G, sh, item) {
  const c = (CATALOG[sh.k] || []).find((x) => x[0] === item); if (!c) return null;
  const base = c[2], tgt = TARGET(sh.k);
  const scar = clamp(1 + (tgt - (sh.stock[item] ?? tgt)) / tgt * 0.35, 0.9, 1.4);
  const dem = clamp(sh.dm || 1, 0.85, 1.3);
  const sup = G._supplyPressure ? G._supplyPressure(sh.n, sh.t) : 1;   // JAP-110: thin stock after late or missed deliveries presses the price up
  const wc = wholesale(G, item, base) / (base * 0.55);
  const p = Math.max(0.3, base * cpiF(G) * scar * dem * sup * Math.pow(wc, 0.5));
  const usual = base * cpiF(G);
  return { p: r2(p), usual: r2(usual), word: p < usual * 0.92 ? 'cheap' : p > usual * 1.1 ? 'dear' : 'fair' };
}
// multiplier for the player's own counter, so what the player pays follows NPC demand and the shelf
export function priceMul(G, name, item, town) {
  try {
    const t = G.career.s.town?.trade; if (!t) return 1;
    const sh = t.shops[shopKey(town || 'Esopus', name)] || Object.values(t.shops).find((x) => x.n.toUpperCase() === String(name).toUpperCase());
    if (!sh || sh.stock[item] == null) return 1;
    const q = priceOf(G, sh, item), c = (CATALOG[sh.k] || []).find((x) => x[0] === item); if (!q || !c) return 1;
    return clamp(q.p / (c[2] * cpiF(G)), 0.8, 1.5);
  } catch (e) { return 1; }
}

function hashN(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0); }
export function purseOf(G, name) {
  const t = tradeOf(G); if (t.purses[name] == null) t.purses[name] = r2(9 + (hashN(String(name)) % 2600) / 100);
  return t.purses[name];
}

function order(G, sh, item) {
  if (sh.k === 'barber') return;
  if (sh.on.some((o) => o.i === item)) return;
  const c = (CATALOG[sh.k] || []).find((x) => x[0] === item); if (!c) return;
  const qty = Math.max(1, MAXS(sh.k) - (sh.stock[item] || 0));
  sh.on.push({ i: item, q: qty, c: r2(wholesale(G, item, c[2]) * qty), eta: 30 + Math.round((G.career.s.flood || 0) * 60) });
  tradeOf(G).today.restockOrders++;
}
function deliver(G, sh, dtMin) {
  const t = tradeOf(G);
  for (const o of sh.on) o.eta -= dtMin;
  const done = sh.on.filter((o) => o.eta <= 0); if (!done.length) return;
  sh.on = sh.on.filter((o) => o.eta > 0);
  for (const o of done) {
    let q = o.q, cost = o.c;
    if (sh.till < cost) { q = Math.max(1, Math.floor(o.q * Math.max(0.25, sh.till / Math.max(0.01, cost)))); cost = r2(o.c * q / o.q); }
    sh.stock[o.i] = Math.min(MAXS(sh.k), (sh.stock[o.i] || 0) + q);
    sh.till = r2(sh.till - cost); sh.restock = r2((sh.restock || 0) + cost);
    t.today.restockCost = r2(t.today.restockCost + cost); t.tot.restock = r2(t.tot.restock + cost);
    const ow = ownerOf(G, sh.t, sh.n); if (ow.player && ow.biz) ow.biz.till = r2((ow.biz.till || 0) - cost);
  }
}

// a purchase: stock down, shopper's purse down, the owner's till up
export function buy(G, town, name, kind, item, shopper, opts = {}) {
  const t = tradeOf(G), sh = shopRec(G, town, name, kind), s = G.career.s;
  const c = (CATALOG[sh.k] || []).find((x) => x[0] === item); if (!c) return null;
  const service = sh.k === 'barber';
  if (!service && (sh.stock[item] || 0) <= 0) { sh.lost = (sh.lost || 0) + 1; t.today.lost++; return { ok: false, why: 'sold out', item }; }
  const q = priceOf(G, sh, item), price = q.p;
  const isPlayer = !!opts.player;
  const purse = isPlayer ? (s.cash || 0) : purseOf(G, shopper);
  if (purse < price) return { ok: false, why: 'short', item, p: price };
  if (isPlayer) s.cash = r2(s.cash - price); else t.purses[shopper] = r2(purse - price);
  if (!service) sh.stock[item] = (sh.stock[item] || 0) - 1;
  sh.sold = (sh.sold || 0) + 1; sh.soldDay = (sh.soldDay || 0) + 1; sh.rev = r2((sh.rev || 0) + price); sh.till = r2((sh.till || 0) + price);
  sh.dem[item] = (sh.dem[item] || 0) + 1;
  const ow = ownerOf(G, town, name);
  if (ow.player && ow.biz) ow.biz.till = r2((ow.biz.till || 0) + price);
  else if (ow.name) t.owners[ow.name] = r2((t.owners[ow.name] || 0) + price);
  t.today.sales++; t.today.rev = r2(t.today.rev + price); t.tot.sales++; t.tot.rev = r2(t.tot.rev + price);
  const rec = { d: s.day, m: Math.round((G.clock?.minute ?? 0) % 1440), t: town || 'Esopus', s: sh.n, who: shopper, i: c[1], k: item, p: price, o: ow.player ? 'you' : (ow.name || 'the keeper'), live: opts.live ? 1 : 0 };
  t.log.unshift(rec); if (t.log.length > 24) t.log.length = 24;
  bus.emit('npcshop', rec);
  if (!service && sh.stock[item] <= LOW(sh.k)) order(G, sh, item);
  return { ok: true, item, name: c[1], p: price, word: q.word, owner: rec.o, left: sh.stock[item] };
}

// one shopper's errand at one shop (background simulation and live shoppers alike)
export function npcBuy(G, town, name, kind, shopper, live = false, want = null) {
  const sh = shopRec(G, town, name, kind), cat = CATALOG[sh.k] || []; if (!cat.length) return null;
  const inStock = cat.filter(([k]) => sh.k === 'barber' || (sh.stock[k] || 0) > 0);
  if (!inStock.length) { sh.lost = (sh.lost || 0) + 1; tradeOf(G).today.lost++; for (const [k] of cat) order(G, sh, k); return { ok: false, why: 'sold out' }; }
  let pick = want && inStock.find(([k]) => k === want);
  if (!pick) {
    const w = inStock.map((c) => { const q = priceOf(G, sh, c[0]); return 1 / Math.pow(Math.max(0.5, q.p / q.usual), 1.6); });
    let x = Math.random() * w.reduce((a, b) => a + b, 0); pick = inStock[inStock.length - 1];
    for (let i = 0; i < inStock.length; i++) { x -= w[i]; if (x <= 0) { pick = inStock[i]; break; } }
  }
  return buy(G, town, name, kind, pick[0], shopper, { live });
}

// the background: shops all over town trade whether or not anyone is watching
let acc = 0, dAcc = 0;
export function stepBackground(G, dtMin) {
  const s = G.career.s, t = tradeOf(G);
  const h = (((G.clock?.minute ?? 720) % 1440) + 1440) % 1440 / 60;
  if (t.day !== s.day) dayEnd(G);
  const shops = allShops(G).filter((x) => sells(x.kind));
  if (shops.length) {
    const hourF = h < 7 || h > 21 ? 0.05 : h < 9 ? 0.7 : h < 12 ? 1 : h < 14 ? 1.2 : h < 17 ? 0.9 : h < 19 ? 1.1 : 0.5;
    const spend = clamp(s.eco?.sec?.town?.out || 1, 0.5, 1.6);
    acc += dtMin * shops.length * hourF * spend / 40;
    const ppl = (G.cast?.list || []).map((n) => n.p?.name || n.name).filter(Boolean);
    let guard = 0;
    while (acc >= 1 && guard++ < 60) {
      acc -= 1;
      const sp = shops[Math.floor(Math.random() * shops.length)];
      const who = ppl.length ? ppl[Math.floor(Math.random() * ppl.length)] : 'A neighbour';
      npcBuy(G, sp.town, sp.name, sp.kind, who, false);
    }
  }
  for (const sh of Object.values(t.shops)) {
    // JAP-110: while the supply routes run, restock orders wait for the delivery run that brings them in
    if (G._supplyLive) { for (const o of sh.on) o.eta = Math.max(o.eta, 1); } else deliver(G, sh, dtMin);
    if (sh.k !== 'barber') for (const [k] of CATALOG[sh.k] || []) if ((sh.stock[k] || 0) <= LOW(sh.k)) order(G, sh, k);
  }
  dAcc += dtMin;
  if (dAcc >= 60) {
    const hrs = dAcc / 60; dAcc = 0;
    for (const sh of Object.values(t.shops)) {
      const sold = Object.values(sh.dem).reduce((a, b) => a + b, 0);
      const expect = Math.max(0.3, hrs * 1.5);
      sh.dm = r2(clamp((sh.dm || 1) * 0.7 + clamp(0.75 + 0.25 * sold / expect, 0.85, 1.3) * 0.3, 0.85, 1.3));
      sh.dem = {};
    }
  }
}
function dayEnd(G) {
  const s = G.career.s, t = tradeOf(G), T = s.town, td = t.today;
  t.last = { d: t.day, ...td };
  for (const sh of Object.values(t.shops)) {
    const f = Object.values(T.firms || {}).find((x) => String(x.name).toUpperCase() === sh.n.toUpperCase());
    if (f && f.open) f.health = clamp(f.health + clamp((sh.soldDay || 0) / 30 - 0.3, -0.05, 0.06), 0, 1);
    sh.soldDay = 0;
    sh.till = r2(Math.max(0, sh.till * 0.85));
  }
  const wage = 7 * clamp(s.eco?.wage || 1, 0.6, 1.6);
  for (const [nm, p] of Object.entries(t.purses)) t.purses[nm] = r2(Math.min(60, p + wage * 0.6));
  const pk = Object.keys(t.purses); if (pk.length > 400) for (const k of pk.slice(0, pk.length - 400)) delete t.purses[k];
  if (td.lost > 0 && s.eco?.why) { s.eco.why.unshift({ d: s.day, t: 'Shops in town turned away ' + td.lost + ' customers for goods that had sold out.' }); }
  if (s.eco?.sec?.town && td.sales) s.eco.sec.town.out = clamp(s.eco.sec.town.out * (1 + clamp((td.sales / Math.max(1, allShops(G).length) - 6) * 0.002, -0.01, 0.01)), 0.3, 2);
  (s.market ||= {}).retail = { d: t.day, sales: td.sales, takings: td.rev, restockCost: td.restockCost, soldOut: td.lost };
  t.today = fresh(); t.day = s.day;
}

export function summary(G) {
  const t = tradeOf(G), shops = Object.values(t.shops);
  const stock = shops.reduce((a, sh) => a + Object.values(sh.stock).reduce((x, y) => x + y, 0), 0);
  const short = shops.reduce((a, sh) => a + Object.entries(sh.stock).filter(([k, v]) => sh.k !== 'barber' && v <= LOW(sh.k)).length, 0);
  const pending = shops.reduce((a, sh) => a + sh.on.length, 0);
  return { shops: shops.length, stock, short, pending, today: { ...t.today }, tot: { ...t.tot }, purses: Object.keys(t.purses).length, owners: Object.keys(t.owners).length };
}

export function startShopTrade(G) {
  if (G._shopTrade) return; G._shopTrade = true;
  tradeOf(G);
  let last = G.clock?.minute ?? 0;
  (G.tickers ||= []).push(() => {
    if (!G.running) return;
    const m = G.clock?.minute ?? 0; let dt = m - last; last = m;
    if (dt < 0) dt += 1440; if (dt > 240) dt = 240;
    if (dt <= 0) return;
    try { stepBackground(G, dt); } catch (e) { console.warn('shop trade', e); }
  });
  G.shopTrade = { summary: () => summary(G), buy: (town, name, who, item) => npcBuy(G, town, name, kindOf(name), who, false, item), rec: (town, name) => shopRec(G, town, name), price: (town, name, item) => priceOf(G, shopRec(G, town, name), item), state: () => tradeOf(G), shops: () => allShops(G) };
}
