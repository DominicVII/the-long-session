// What you own on Main Street, and the money it makes. Every shop you own opens each morning, sells what the day lets
// it sell (the country's mood, your name in the town, the weather, its prices, the hands behind the counter), pays its
// wages and its goods, and leaves the rest in the till. The till is yours to empty, at the shop or all at once from
// your counter. Leave too much in it overnight and some of it walks.
import { rng, bus, clamp, dateOf } from '../util.js';
import { spendIndex } from './economy.js';
import { milestone } from './pulse.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
export const TRADES = {
  counter:    { base: 112, margin: 0.54, word: 'the counter trade: stationery, stamps, forms and whatever Esopus asks for' },
  grocer:     { base: 152, margin: 0.4, word: 'groceries' }, market: { base: 128, margin: 0.42, word: 'the market stalls' },
  bakery:     { base: 96, margin: 0.57, word: 'bread and cakes' }, cafe: { base: 88, margin: 0.67, word: 'coffee and soup' },
  hotel:      { base: 192, margin: 0.52, word: 'rooms and suppers' }, barber: { base: 64, margin: 0.8, word: 'cuts and shaves' },
  tailor:     { base: 120, margin: 0.62, word: 'suits and shirts' }, apothecary: { base: 80, margin: 0.62, word: 'tonics and powders' },
  iron:       { base: 112, margin: 0.45, word: 'tools and nails' }, chandlery: { base: 96, margin: 0.47, word: 'rope, oil and candles' },
  courier:    { base: 72, margin: 0.72, word: 'letters and parcels' }, kiosk: { base: 40, margin: 0.52, word: 'papers' },
  wharf:      { base: 224, margin: 0.34, word: 'grain and coal over the scale' },
};
export const tradeable = (kind) => !!TRADES[kind];
const PRICE = { 0.85: 'Cheap', 1: 'Fair', 1.15: 'Dear' };
// What each trade sets its prices on, and how its customers answer. No two trades price the same way: the exchange lives
// on the spread between what it pays the farmer and what the mill pays it, and a farmer can drive his wagon to the next
// elevator; a barber's regulars come back whatever a shave costs; the baker's loaf is weighed against the price of bread
// across the country. Each line: its share of the takings (w), how hard its customers push back on a dearer price (el),
// its options (a price multiplier and a name), and what follows from each.
const O3 = (a, b, c) => [[0.85, a], [1, b], [1.15, c]];
export const LEVERS = {
  counter: [{ k: 'forms', t: 'Stationery, stamps and forms', w: 0.7, el: 1.4, opts: O3('A cent under the post office', 'As the post office', 'A cent over: the convenience') },
    { k: 'errand', t: 'Errands and copying', w: 0.3, el: 0.9, opts: O3('Two cents a page', 'Three cents a page', 'Five cents a page') }],
  grocer: [{ k: 'staple', t: 'Staples: flour, sugar, potatoes', w: 0.6, el: 2.3, opts: O3('Under the market', 'At the market', 'Over the market'), why: 'Every housewife in town knows what a pound of sugar costs.' },
    { k: 'fancy', t: 'Fancy goods: tea, tins and sweets', w: 0.4, el: 1.0, opts: O3('Plain', 'Usual', 'Dear') },
    { k: 'credit', t: 'Credit at the counter', w: 0, el: 0, kind: 'credit', opts: [[0, 'Cash only'], [1, 'On the book for regulars'], [2, 'On the book for anyone']] }],
  market: [{ k: 'produce', t: 'Produce off the farms', w: 0.8, el: 2.6, opts: O3('Pile it high', 'The going rate', 'The best of it, dear'), why: 'There are other stalls ten yards away.' },
    { k: 'pitch', t: 'Pitches let to other sellers', w: 0.2, el: 1.2, opts: O3('Cheap pitches', 'The usual rent', 'Dear pitches') }],
  bakery: [{ k: 'loaf', t: 'The loaf', w: 0.65, el: 2.4, opts: O3('Under the national price', 'At the national price', 'Over the national price'), bread: true, why: 'A loaf is a loaf, and the price of bread is in every paper.' },
    { k: 'cake', t: 'Cakes and pastries', w: 0.35, el: 1.0, opts: O3('Everyday', 'As usual', 'For the carriage trade') }],
  cafe: [{ k: 'coffee', t: 'A cup of coffee', w: 0.55, el: 1.6, opts: O3('Four cents', 'Five cents', 'Seven cents') },
    { k: 'soup', t: 'The soup and a roll', w: 0.45, el: 1.2, opts: O3('Ten cents', 'Twelve cents', 'Fifteen cents') }],
  hotel: [{ k: 'room', t: 'The room rate', w: 0.65, el: 1.3, opts: O3('Commercial rate', 'Rack rate', 'Season rate'), visitors: true },
    { k: 'supper', t: 'Supper in the dining room', w: 0.35, el: 1.0, opts: O3('Plain', 'Table d\u2019h\u00f4te', '\u00c0 la carte') },
    { k: 'week', t: 'Long stays', w: 0, el: 0, kind: 'week', opts: [[0, 'By the night only'], [1, 'A weekly rate']] }],
  barber: [{ k: 'cut', t: 'A haircut', w: 0.6, el: 0.7, opts: O3('Twenty cents', 'Twenty-five cents', 'Thirty-five cents'), why: 'A man keeps his barber. He will grumble and stay.' },
    { k: 'shave', t: 'A shave', w: 0.4, el: 0.9, opts: O3('Ten cents', 'Fifteen cents', 'Twenty cents') }],
  tailor: [{ k: 'bespoke', t: 'Made to measure', w: 0.65, el: 0.8, opts: O3('Plain cloth', 'Good worsted', 'The finest cloth') },
    { k: 'mend', t: 'Alterations and mending', w: 0.35, el: 1.5, opts: O3('Cheap', 'Fair', 'Dear') }],
  apothecary: [{ k: 'rx', t: 'Prescriptions made up', w: 0.5, el: 0.5, opts: O3('At cost and a little', 'The usual', 'What the sick will pay'), sick: true, why: 'The sick pay what they must. The town remembers what they were charged.' },
    { k: 'otc', t: 'Tonics and powders over the counter', w: 0.5, el: 1.4, opts: O3('Cheap', 'Fair', 'Dear') }],
  iron: [{ k: 'tools', t: 'Tools', w: 0.45, el: 1.2, opts: O3('Cheap', 'Fair', 'Dear') },
    { k: 'nails', t: 'Nails and fittings by the pound', w: 0.55, el: 2.0, opts: O3('Under the foundry list', 'The foundry list', 'Over the list'), build: true },
    { k: 'trade', t: 'Discount to builders', w: 0, el: 0, kind: 'trade', opts: [[0, 'None'], [1, 'Five off the hundred'], [2, 'Ten off the hundred']] }],
  chandlery: [{ k: 'rope', t: 'Rope and canvas', w: 0.55, el: 1.3, opts: O3('Cheap', 'Fair', 'Dear') },
    { k: 'oil', t: 'Lamp oil and candles', w: 0.45, el: 2.0, opts: O3('Under the wharf price', 'The wharf price', 'Over the wharf price') }],
  courier: [{ k: 'letter', t: 'Letters across town', w: 0.5, el: 1.8, opts: O3('Two cents', 'Three cents', 'Five cents') },
    { k: 'parcel', t: 'Parcels by the pound', w: 0.5, el: 1.2, opts: O3('Cheap', 'Fair', 'Dear') }],
  kiosk: [{ k: 'paper', t: 'The papers', w: 0.6, el: 3.0, opts: O3('A cent off the cover', 'The cover price', 'A cent over'), why: 'The price is printed on the front. Charge over it and they walk to the next corner.' },
    { k: 'smoke', t: 'Tobacco and sweets', w: 0.4, el: 1.2, opts: O3('Cheap', 'Fair', 'Dear') }],
  wharf: [{ k: 'grain', t: 'The spread on grain', w: 0.6, el: 2.6, opts: O3('Thin: two cents a bushel', 'The usual four cents', 'Wide: seven cents'), farm: true, why: 'The spread is what you keep between what the farmer is paid and what the mill pays you. A farmer can drive his wagon to the next elevator.' },
    { k: 'coal', t: 'The spread on coal', w: 0.3, el: 1.6, opts: O3('Thin', 'The usual', 'Wide'), seam: true },
    { k: 'store', t: 'Storage in the elevator', w: 0.1, el: 1.0, opts: O3('Cheap: fill the bins', 'The usual rate', 'Dear: only what must stay') },
    { k: 'hold', t: 'Grain bought in at harvest', w: 0, el: 0, kind: 'hold', opts: [[0, 'Sell it on as it comes'], [1, 'Hold some for the spring price']] }],
};
const leversOf = (kind) => LEVERS[kind] || [{ k: 'all', t: 'Prices', w: 1, el: 1.7, opts: O3('Cheap', 'Fair', 'Dear') }];
// a shop's settings, with any shop from before the lines were split brought over at its one old price
export function pxOf(sh) {
  if (!sh.px) { sh.px = {}; for (const L of leversOf(sh.kind)) sh.px[L.k] = L.kind ? L.opts[0][0] : (sh.price ?? 1); }
  for (const L of leversOf(sh.kind)) if (sh.px[L.k] == null) sh.px[L.k] = L.kind ? L.opts[0][0] : 1;
  return sh.px;
}
const optName = (L, v) => (L.opts.find((o) => o[0] === v) || L.opts[1] || L.opts[0])[1];
// one line in the books: what each price is set at, in the trade's own words
export function pxLine(sh) { const P = pxOf(sh); return leversOf(sh.kind).map((L) => `${L.t.replace(/:.*$/, '')}: ${optName(L, P[L.k]).toLowerCase()}`).join(' \u00b7 '); }

export function bizOf(G) {
  const s = G.career.s;
  if (!s.biz) {
    s.biz = { shops: {}, paid: 0, made: 0 };
    for (const b of G.seed.town?.blocks || []) if (b.owned && TRADES[b.k]) s.biz.shops[b.k + ':' + b.name] = fresh(b.k, b.k === 'counter' ? 'Your counter' : b.name, s.day, 48);
  }
  return s.biz;
}
function fresh(kind, name, day, till = 0) { return { id: kind + ':' + name, kind, name, since: day, till, price: 1, hands: 1, wage: 5, level: 1, days: [], life: 0 }; }
export const shopId = (kind, name) => kind + ':' + name;
export function ownsHere(G, kind, name) { const B = bizOf(G); return B.shops[shopId(kind, name)] || (kind === 'counter' ? Object.values(B.shops).find((x) => x.kind === 'counter') : null) || null; }
// trade belongs to the town, not to politics: nothing here reads your office or your approval
const townTrade = (G) => clamp(spendIndex(G) || 1, 0.75, 1.3);
export const valueOf = (G, sh) => Math.round((TRADES[sh.kind]?.base || 50) * sh.level * 22 * townTrade(G) + Math.max(0, sh.till) * 0);
export function askingPrice(G, kind) { const t = TRADES[kind]; if (!t) return null; return Math.round(t.base * 22 * townTrade(G)); }

// one day's trade for one shop
function trade(G, sh, r) {
  const s = G.career.s, t = TRADES[sh.kind] || { base: 64, margin: 0.52 };
  const cap = sh.level + 1, staffed = 0.55 + 0.45 * Math.min(1, sh.hands / cap), P = pxOf(sh), E = s.eco || {}, season = dateOf(s.day || 1).season;
  // what the trade's own world does to it: the harvest for the exchange, the seams for coal, building for nails,
  // visitors for the hotel, the price of bread across the country for the baker
  const farm = clamp(E.grain ?? E.sec?.farm?.out ?? 1, 0.4, 1.8), seam = clamp(E.sec?.coal?.out ?? 1, 0.4, 1.8), build = clamp(E.sec?.town?.cap ?? 1, 0.5, 2);
  const wx = String(G.sky?.wKey || ''), wet = wx === 'storm' ? 0.75 : wx === 'rain' ? 0.86 : 1;   // the sky over the town today
  // trade belongs to the town, not to politics: nothing here reads your office or your approval.
  // Quality of the fittings, stock that can get through (the flood holds up the carts), and the regulars: people who
  // come back to a fair, well-staffed shop, and remember who lent a hand behind the counter
  const lines = leversOf(sh.kind).filter((L) => !L.kind), wsum = lines.reduce((a, L) => a + L.w, 0) || 1;
  const dear = lines.reduce((a, L) => a + (P[L.k] ?? 1) * L.w, 0) / wsum;   // how the prices sit, taken together
  const quality = 0.95 + 0.05 * sh.level, stock = 1 - Math.min(0.2, (s.flood || 0) * 0.2);
  sh.regulars = clamp((sh.regulars ?? 8) + (dear <= 1 && sh.hands >= sh.level ? 1 : dear > 1 || !sh.hands ? -1 : 0), 0, 40);
  const known = 0.96 + sh.regulars * 0.002 + Math.min(10, s.shopHelp?.[sh.name] || 0) * 0.006;
  const demand = spendIndex(G) * quality * stock * known * wet * (0.82 + r() * 0.36);
  let rev = 0, goods = 0, extra = 0; const by = {}; const say = [];
  for (const L of leversOf(sh.kind)) {
    if (L.kind) continue;
    let p = P[L.k] ?? 1, dem = demand;
    if (L.farm) dem *= farm * (season === 'autumn' ? 1.35 : season === 'winter' ? 0.75 : 1);
    if (L.seam) dem *= seam * (season === 'winter' ? 1.4 : season === 'summer' ? 0.7 : 1);
    if (L.build) dem *= build;
    if (L.visitors) dem *= (season === 'summer' ? 1.15 : season === 'winter' ? 0.85 : 1) + ((G.seed?.world?.visitors || 0) / 400);   // the season brings them
    if (L.bread) { const nat = +s.bread || 2.4, home = G.seed?.market?.px?.bread || nat; p *= nat / home; }   // the national price moves the loaf with it
    // the lines that change how the rest sells
    if (sh.kind === 'grocer' && P.credit) dem *= P.credit === 2 ? 1.18 : 1.1;
    if (sh.kind === 'iron' && P.trade && L.k === 'nails') { dem *= 1 + P.trade * 0.12 * build; p *= 1 - P.trade * 0.05; }
    if (sh.kind === 'hotel' && P.week && L.k === 'room') { dem *= 1.15; p *= 0.9; }
    const v = dem * Math.pow(P[L.k] ?? 1, -L.el) * staffed * L.w;
    const rv = t.base * sh.level * v * p, gd = rv * (1 - t.margin) / (P[L.k] ?? 1);
    rev += rv; goods += gd; by[L.k] = Math.round(rv);
  }
  // credit: more come in, and some never settle
  if (sh.kind === 'grocer' && P.credit) { const bad = rev * (P.credit === 2 ? 0.07 : 0.025) * (0.5 + r()); extra += bad; say.push(`${fmt(bad)} on the book will not be paid`); }
  // grain held over: bought cheap at harvest, sold dear in the spring. The bins cost money while they wait
  if (sh.kind === 'wharf' && P.hold) { const k = t.base * sh.level * 0.12; if (season === 'autumn') { extra += k * 0.7; say.push('grain bought in for the spring'); } else if (season === 'spring') { rev += k * 1.25 * farm; by.hold = Math.round(k * 1.25 * farm); } else extra += k * 0.12; }
  // the sick remember: a dear prescription costs a little of your name in the town
  if (sh.kind === 'apothecary' && (P.rx ?? 1) > 1 && r() < 0.15) { G.career.nudge?.('approval', -0.15, 0, 100); say.push('a customer told the town what a prescription cost'); }
  const wages = sh.hands * sh.wage, upkeep = 3 * sh.level;
  const net = rev - goods - wages - upkeep - extra;
  return { d: s.day, rev: Math.round(rev), cost: Math.round(goods + wages + upkeep + extra), net: Math.round(net), by, note: say.join('; ') || undefined };
}
export function bizDay(G) {
  const C = G.career, s = C.s, B = bizOf(G), r = rng('biz:' + s.day);
  let tot = 0;
  for (const sh of Object.values(B.shops)) {
    const d = trade(G, sh, r);
    // a full till overnight is a temptation
    if (sh.till > 400 && r() < 0.05) { const lost = Math.round(sh.till * 0.2); sh.till -= lost; d.lost = lost; C.log(`${fmt(lost)} went missing from the till at ${sh.name} overnight.`, 'town'); }
    sh.till += d.net; sh.life += d.net; tot += d.net; sh.days.unshift(d); if (sh.days.length > 30) sh.days.length = 30;
    if (sh.hands > 0) C.nudge('mood', 0.01 * sh.hands, -50, 50);   // wages spent in town
  }
  B.made += tot;
  // your shops are part of Main Street: their hands are counted in the town's work
  try { if (s.eco) s.eco.sec.town.cap = clamp(s.eco.sec.town.cap * (1 + Object.values(B.shops).reduce((a, x) => a + x.hands, 0) * 0.0003), 0.5, 2); } catch (e) { }
  if (Object.keys(B.shops).length) C.log(`Your shops took in ${fmt(tot)} yesterday, after wages and goods.`, 'town');
  try { const M = G.career.s.mkt; for (const L of M?.listed || []) { const sh = bizOf(G).shops[L.shop], st = M.stocks[L.k]; if (!st) continue; if (!sh) { st.gone = true; continue; } const fair = valueOf(G, sh) / 1000 * (1 + Math.max(-0.3, Math.min(0.3, (sh.lastNet ?? 0) / 400))); st.px = +(st.px * 0.75 + fair * 0.25).toFixed(1); (st.series ||= []).push(st.px); if (st.series.length > 30) st.series.shift(); } } catch (e) { }
}
export function startBusiness(G) { bizOf(G); bus.on('newday', () => { try { bizDay(G); } catch (e) { console.warn('business day', e); } }); }

export function emptyTill(G, sh) { const s = G.career.s, B = bizOf(G); const n = Math.max(0, Math.round(sh.till)); if (!n) return 0; s.cash = (s.cash || 0) + n; sh.till -= n; B.paid += n; G.career.log(`Took ${fmt(n)} from the till at ${sh.name}.`, 'town'); return n; }
export function emptyAll(G) { let n = 0; for (const sh of Object.values(bizOf(G).shops)) n += emptyTill(G, sh); return n; }

// what the shop menus offer, for the shop you stand in
export function ownerActs(G, kind, name, add) {
  const s = G.career.s, B = bizOf(G), sh = ownsHere(G, kind, name), t = TRADES[kind];
  if (sh) {
    add({ t: `Empty the till: ${fmt(Math.max(0, sh.till))}`, sub: 'Into your purse', off: sh.till < 1 ? 'The till is empty.' : '', run: () => `You count it out on the counter and put ${fmt(emptyTill(G, sh))} in your purse.` });
    if (kind === 'counter' && Object.keys(B.shops).length > 1) { const all = Object.values(B.shops).reduce((a, x) => a + Math.max(0, x.till), 0); add({ t: `Collect from all your shops: ${fmt(all)}`, sub: 'Your staff bring the takings in', min: 20, off: all < 1 ? 'Every till is empty.' : '', run: () => `The bags come in from up and down the street. ${fmt(emptyAll(G))} into your purse.` }); }
    add({ t: 'Work a shift behind your own counter', sub: 'Customers, the delivery, the window: three calls, and the takings go in your till', off: s.shopShift === s.day ? 'You have worked a shift here today.' : '', run: async () => { s.shopShift = s.day; const F = await import('./folk.js'); await F.shift(G, 'shop', { shopKind: kind }); const extra = Math.round((TRADES[kind]?.base || 50) * 0.35 * sh.level); sh.till += extra; G.clock.minute += 150; return `You hang up the apron. Your own hours put about ${fmt(extra)} more in the till.`; } });
    { const M = G.career.s.mkt, lk = 'biz:' + sh.id;
      if (M && !M.stocks[lk] && sh.level >= 2) { const px = +(valueOf(G, sh) / 1000).toFixed(1); add({ t: `Float it on the exchange`, sub: `A thousand shares at about ${px} each: you keep 600 and sell 400 for about ${fmt(px * 400)}. The price will follow the takings.`, run: () => { M.stocks[lk] = { px, own: 600, series: [px], day: [px], why: `Listed on day ${s.day} at ${px}.` }; (M.listed ||= []).push({ k: lk, t: sh.name, chief: G.seed.you?.name, about: `${sh.name}, ${TRADES[kind]?.word || 'a business'} in Esopus, floated by its owner on day ${s.day}.`, shop: sh.id }); s.cash = (s.cash || 0) + Math.round(px * 400); G.career.wire(`${sh.name} lists on the exchange at ${px} a share.`, 'The Wire'); return `Listed. You hold 600 of a thousand shares; ${fmt(px * 400)} comes into your purse.`; } }); }
      else if (M?.stocks[lk]) add({ t: `Listed on the exchange at ${M.stocks[lk].px}`, sub: `You hold ${M.stocks[lk].own} of a thousand shares`, run: () => 'Trade the shares from the Markets app or on the wharf floor.' }); }
    add({ t: 'Throw a party here', sub: 'Invite whom you like; they decide whether to come', run: () => { G.phone?.open?.(); setTimeout(() => G.phone?.go?.('gatherings'), 300); return 'You take out your phone and start a guest list.'; } });
    add({ t: 'Read the books', sub: `${pxLine(sh)} · ${sh.hands} ${sh.hands === 1 ? 'hand' : 'hands'} · fitted out to grade ${sh.level}`, run: () => booksSheet(G, sh).then(() => 'You close the ledger.') });
    add({ t: 'Set your prices', sub: pxLine(sh), menu: () => leversOf(sh.kind).map((L) => ({ t: `${L.t}: ${optName(L, pxOf(sh)[L.k]).toLowerCase()}`, run: () => ({ next: L.opts.map(([v, n]) => ({ t: n + (pxOf(sh)[L.k] === v ? ' (now)' : ''), run: () => { pxOf(sh)[L.k] = v; return priceSay(sh, L, v); } })) }) })) });
    add({ t: `Take on a hand (${fmt(sh.wage)} a day)`, sub: `A shop of grade ${sh.level} wants ${sh.level + 1}`, off: sh.hands >= sh.level + 2 ? 'There is no more room behind the counter.' : '', run: () => { sh.hands++; G.career.nudge('approval', 0.3, 0, 100); return 'Somebody from the street starts tomorrow. Their mother writes to thank you.'; } });
    if (sh.hands > 0) add({ t: 'Let a hand go', run: () => { sh.hands--; G.career.nudge('approval', -0.4, 0, 100); return 'You tell them yourself. It does not get easier.'; } });
    if (sh.level < 4) { const cost = 250 * sh.level; add({ t: `Fit the shop out to grade ${sh.level + 1}`, sub: 'More stock, better fittings, more trade', cash: cost, run: () => { sh.level++; G.career.log(`Fitted out ${sh.name} to grade ${sh.level}.`, 'town'); if (sh.level >= 3) milestone(G, `${sh.name} has been fitted out afresh, and the queue shows it`); return 'The carpenters are in by the morning. The shop takes more from tomorrow.'; } }); }
    if (kind !== 'counter') add({ t: `Sell the business: ${fmt(valueOf(G, sh))}`, sub: 'And what is in the till', run: () => { const v = valueOf(G, sh) + Math.max(0, Math.round(sh.till)); s.cash = (s.cash || 0) + v; delete B.shops[sh.id]; G.career.log(`Sold ${sh.name} for ${fmt(v)}.`, 'town'); return `The papers are signed at the counter. ${fmt(v)} into your purse.`; } });
  } else if (t) {
    const ask = askingPrice(G, kind);
    add({ t: `Ask to buy the business: ${fmt(ask)}`, sub: `It does about ${fmt(t.base)} a day in ${t.word}`, cash: ask, run: () => { B.shops[shopId(kind, name)] = fresh(kind, name, s.day); G.career.log(`Bought ${name} for ${fmt(ask)}.`, 'town'); const who = (s.office !== 'none' && G.title) || G.seed.you?.name || 'A neighbour'; milestone(G, `${who.charAt(0).toUpperCase() + who.slice(1)} buys ${name} on Main Street`, 'The Esopus Courant'); return 'A handshake over the counter and a paper to sign. The keeper stays on to run it. It is yours from tomorrow\u2019s opening.'; } });
  }
}

export function booksSheet(G, sh) {
  return G.ui.sheet((doc, done) => {
    const mk = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    doc.append(mk('div', 'kick', 'The books'), mk('h2', null, sh.name), mk('p', 'note', `${(TRADES[sh.kind]?.word || '').replace(/^./, (c) => c.toUpperCase())}. Yours since day ${sh.since}. Prices: ${pxLine(sh)}. Staff: ${sh.hands} ${sh.hands === 1 ? 'hand' : 'hands'} at ${fmt(sh.wage)} a day, grade ${sh.level}. In the till: ${fmt(sh.till)}. Earned since you took it: ${fmt(sh.life)}.`));
    const D = sh.days.slice(0, 14).reverse();
    if (D.length) {
      const W = 600, H = 150, c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.style.width = '100%'; c.style.maxWidth = W + 'px'; const x = c.getContext('2d'); x.scale(2, 2);
      const mx = Math.max(10, ...D.map((d) => Math.max(d.rev, Math.abs(d.net)))), bw = W / D.length;
      x.fillStyle = 'rgba(0,0,0,.04)'; x.fillRect(0, 0, W, H); const y0 = H * 0.8;
      D.forEach((d, i) => { const hr = d.rev / mx * H * 0.7, hn = d.net / mx * H * 0.7; x.fillStyle = '#c9b48a'; x.fillRect(i * bw + 4, y0 - hr, bw * 0.4, hr); x.fillStyle = d.net >= 0 ? '#3f8f5a' : '#b0483a'; x.fillRect(i * bw + 4 + bw * 0.42, y0 - Math.max(0, hn), bw * 0.4, Math.abs(hn)); x.fillStyle = '#555'; x.font = '10px system-ui'; x.fillText('d' + d.d, i * bw + 4, H - 6); });
      x.strokeStyle = '#999'; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0); x.stroke();
      doc.append(c, mk('p', 'note', 'Sand: what came over the counter. Green: what was left after goods and wages (red for a loss).'));
      const LN = Object.fromEntries(leversOf(sh.kind).map((L) => [L.k, L.t.replace(/:.*$/, '').replace(/^The /, '').toLowerCase()])); LN.hold = 'grain held over';
      for (const d of sh.days.slice(0, 7)) doc.append(mk('div', 'item', `Day ${d.d}: took ${fmt(d.rev)}${d.by && Object.keys(d.by).length > 1 ? ` (${Object.entries(d.by).filter(([, v]) => v).map(([k, v]) => `${LN[k] || k} ${fmt(v)}`).join(', ')})` : ''}, paid out ${fmt(d.cost)}, kept ${fmt(d.net)}${d.lost ? ` (${fmt(d.lost)} missing)` : ''}${d.note ? `. ${d.note[0].toUpperCase() + d.note.slice(1)}` : ''}`));
      if (LEVERS[sh.kind]) doc.append(mk('p', 'note', leversOf(sh.kind).filter((L) => L.why).map((L) => L.why).join(' ')));
    } else doc.append(mk('p', 'note', 'No full day of trade yet. The first takings are counted tonight.'));
    const a = mk('div', 'acts'), b = mk('button', 'btn', 'Close'); b.onclick = () => done(null); a.append(b); doc.append(a);
  });
}
// what the keeper says when a price changes: the trade's own reason, and what to expect
function priceSay(sh, L, v) {
  if (L.kind === 'credit') return v === 0 ? 'Cash only. Fewer through the door, and nothing owed at the end of the month.' : v === 1 ? 'Regulars on the book. They spend more, and most of them settle on payday.' : 'Anyone on the book. Plenty will come; not all of them will pay.';
  if (L.kind === 'trade') return v === 0 ? 'No discount: the builders will buy where they always have.' : `The builders get their discount. When the town is building, they will buy their nails here.`;
  if (L.kind === 'week') return v ? 'A weekly rate: fewer empty rooms, a little less a night.' : 'By the night only.';
  if (L.kind === 'hold') return v ? 'You will buy in at harvest and hold. The bins cost money until spring, when the grain sells dearer.' : 'You sell it on as it comes: no storage, no waiting, no spring premium.';
  const el = L.el >= 2 ? 'Customers watch that price closely.' : L.el <= 0.9 ? 'Customers hardly notice that price.' : '';
  return `${L.t.replace(/:.*$/, '')}: ${optName(L, v).toLowerCase()}. ${L.why ? L.why + ' ' : ''}${v < 1 ? 'More will buy, and less stays in the till for each.' : v > 1 ? 'Fewer will buy, and each leaves more.' : 'As it always was.'} ${el}`.trim();
}
// the purse panel's section on what you own
export function bizBlock(G, head, item) {
  const B = bizOf(G), L = Object.values(B.shops), out = [];
  out.push(head(`Your businesses \u00b7 ${L.length}`));
  if (!L.length) out.push(item(null, 'You own nothing on Main Street', 'Any shop in Esopus will sell, at a price. Ask at the counter.'));
  for (const sh of L) { const last = sh.days[0]; out.push(item(sh.name, `In the till ${fmt(sh.till)}`, `${last ? `Yesterday kept ${fmt(last.net)} on ${fmt(last.rev)} taken. ` : ''}Since you took it: ${fmt(sh.life)}. Empty it at the shop, or all at once at your counter.`)); }
  if (L.length) out.push(item(null, `Taken out so far: ${fmt(B.paid)}`, `Made in all: ${fmt(B.made)}`));
  return out;
}
