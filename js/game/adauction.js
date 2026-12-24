// The advertising auction for every League ground: the Kings Bend Ground and each state's home ground.
// Each venue sells five signage slots per game, or the whole ground to one sponsor for that game. Town businesses,
// your own shops, citizens' ventures, parties, candidates and you all bid. The Center Net is never for sale: it wears
// the home club's colours. What is kept in the save (s.adAuction) is only what changed; the rest is read from the world.
import { rng, clamp } from '../util.js';
import { lg } from './pong.js';
import { teamIdentity } from './leagueid.js';

export const HOME_VENUE = 'kingsbend';
export const HOME_STATE = 'Nieuw Oranje';
export const SLOTS = [
  { id: 'apronN', label: 'North courtside apron', floor: 320 },
  { id: 'apronS', label: 'South courtside apron', floor: 320 },
  { id: 'dasherSides', label: 'Side dasher boards', floor: 520 },
  { id: 'dasherEnds', label: 'End-line dasher boards', floor: 420 },
  { id: 'outfield', label: 'Outfield wall boards', floor: 380 },
];
const SLOT = new Map(SLOTS.map((x) => [x.id, x]));
export const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
export const increment = (bid) => Math.max(25, Math.round((bid || 0) * 0.1));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

// ---- what is kept: read without writing; written only when something is bought, sold or played
function kept(G) { return obj(G.career?.s?.adAuction); }
function state(G) {
  const s = G.career.s;
  if (!obj(s.adAuction)) s.adAuction = { v: 1, venues: {}, settled: [] };
  const A = s.adAuction; if (!obj(A.venues)) A.venues = {}; if (!Array.isArray(A.settled)) A.settled = []; A.rev = num(A.rev);
  return A;
}
function venueRead(G, id) {
  const V = obj(kept(G)?.venues?.[id]) || {};
  return { game: num(V.game), slots: obj(V.slots) || {}, buyout: obj(V.buyout), hist: Array.isArray(V.hist) ? V.hist : [], log: Array.isArray(V.log) ? V.log : [] };
}
function venueWrite(G, id) {
  const A = state(G), V = (A.venues[id] = obj(A.venues[id]) || {});
  V.game = num(V.game); if (!obj(V.slots)) V.slots = {}; if (!Array.isArray(V.hist)) V.hist = []; if (!Array.isArray(V.log)) V.log = [];
  return V;
}
function touch(G) { const A = state(G); A.rev = num(A.rev) + 1; }
function log(V, line) { V.log.unshift(line); if (V.log.length > 8) V.log.length = 8; }

// ---- the venues
export const teamsOf = (G) => (G.career?.s ? lg(G).teams : []);
export const venueIdOfState = (st) => (st === HOME_STATE ? HOME_VENUE : 'ground:' + st);
export const venueIdFor = (A, B) => (A?.st === HOME_STATE || B?.st === HOME_STATE ? HOME_VENUE : 'ground:' + A?.st);
export function venues(G) {
  return teamsOf(G).map((t) => ({ id: venueIdOfState(t.st), st: t.st, team: t, label: t.st === HOME_STATE ? 'Kings Bend Ground' : teamIdentity(t.st).ground }))
    .sort((a, b) => (a.id === HOME_VENUE ? -1 : b.id === HOME_VENUE ? 1 : 0));
}
export const venueOf = (G, id) => venues(G).find((v) => v.id === id) || null;
export const homeTeamOf = (G, id) => venueOf(G, id)?.team || null;

// attendance (the club's following), prestige (titles and record) and the stage of the season set what a board is worth
export function drawOf(G, id) {
  const t = homeTeamOf(G, id); if (!t) return { attendance: 1, prestige: 1, stage: 1, scale: 1, fans: 0 };
  const L = lg(G), games = (t.w || 0) + (t.l || 0);
  const attendance = clamp(Math.sqrt((t.fans || 2500) / 2500), 0.6, 2);
  const titles = Math.min(5, (L.champ || []).filter((c) => c.id === t.id).length);
  const prestige = 1 + titles * 0.08 + (games ? ((t.w || 0) / games - 0.5) * 0.3 : 0) + (id === HOME_VENUE ? 0.25 : 0);
  const stage = L.phase === 'final' ? 2.2 : L.phase === 'semi' ? 1.5 : 1;
  return { attendance, prestige, stage, scale: attendance * prestige * stage, fans: t.fans || 0 };
}
export const floorOf = (G, id, slot) => Math.round(((SLOT.get(slot)?.floor || 0) * drawOf(G, id).scale) / 5) * 5;

// ---- who advertises
const PALETTES = [
  ['#142640', '#f4c65d'], ['#c85a14', '#fff8ec'], ['#19352a', '#f1d999'], ['#7a1c22', '#f8e9d2'], ['#1e1c1a', '#f0e6d2'],
  ['#22314a', '#ffb066'], ['#f0e6d2', '#3a1d12'], ['#f4c65d', '#1b1d24'], ['#1f5f74', '#f2fbff'], ['#47202b', '#f0cc7c'],
];
const COPY = {
  bakery: ['BREAD STILL WARM', 'Baked before the first tram'], grocer: ['FEED THE WHOLE TABLE', 'Good food, fair scales'],
  market: ['COME TO MARKET', 'Fresh off the river boats'], cafe: ['COFFEE WORTH THE WALK', 'Hot soup till the last rally'],
  hotel: ['SLEEP LIKE A SOVEREIGN', 'Clean rooms and late suppers'], barber: ['SHARP FOR THE BIG NIGHT', 'Cuts and shaves, no waiting'],
  tailor: ['DRESS LIKE YOU WON', 'Suits cut to your measure'], apothecary: ['BACK ON YOUR FEET', 'Tonics, powders, sound advice'],
  iron: ['BUILT TO HOLD', 'Tools and nails that last'], chandlery: ['ROPE, OIL AND LIGHT', 'Rigged for any weather'],
  counter: ['WE ANSWER THE DOOR', 'Stamps, forms and a straight answer'], shop: ['SHOP ON YOUR OWN STREET', 'Your money stays in town'],
  party: ['A VOTE THAT STAYS HOME', 'Join us before polling day'], candidate: ['ON YOUR SIDE', 'Ask me anything, to my face'],
  citizen: ['ASK FOR ME BY NAME', 'Honest work, done properly'], you: ['KEEP FAITH WITH THE TOWN', 'You know where to find me'],
  house: ['PROUD PARTNER', 'Official sponsor of the League'],
};
const HOUSE = [
  ['ESOPUS POWER & LIGHT', 'BRIGHTENING THE VALLEY', 'Lamps lit from Kings Bend to the hills'], ['NIEUW ORANJE MOTORS', 'BUILT FOR THE RIVER ROAD', 'Drive it home tonight'],
  ['HUDSON VALLEY TRUST', 'YOUR FLORIN, KEPT SAFE', 'Capital of the Republic'], ['KINGS BEND UNION LOCAL 7', 'SOLIDARITY ON EVERY COURT', 'A day\u2019s pay for a day\u2019s work'],
  ['THE ESOPUS COURIER', 'READ IT BEFORE BREAKFAST', 'Printed daily since Year One'], ['AURELIS RAIL LINES', 'COAST TO CAPITOL EXPRESS', 'The fast train to the final'],
  ['RIVERVUE GRAND HOTEL', 'WAKE UP ON THE WATERFRONT', 'Suites above the Esopus'], ['VAN DER BILT SHIPPING', 'IF IT FLOATS, WE CARRY IT', 'Hudson cargo and packet line'],
];
function brand(id, kind, holder, headline, tag, i) {
  const [bg, fg] = PALETTES[i % PALETTES.length];
  return { id, kind, holder: String(holder).toUpperCase().slice(0, 34), headline, tag, bg, fg };
}
function made(id, kind, holder, copyKey, tagExtra) {
  const [headline, tag] = COPY[copyKey] || COPY.shop, r = rng('ad:' + id);
  return brand(id, kind, holder, headline, tagExtra || tag, Math.floor(r() * PALETTES.length));
}
// everyone who might buy a board at this ground, read live from the town and the League
export function advertisers(G, venueId) {
  const s = G.career?.s; if (!s) return [];
  const out = [], seen = new Set(), v = venueOf(G, venueId), home = venueId === HOME_VENUE;
  const add = (b) => { const k = b.holder; if (!b.holder || seen.has(k)) return; seen.add(k); out.push(b); };
  const you = G.seed?.you?.name || 'You';
  add(made('you', 'player', you, 'you'));
  for (const sh of Object.values(s.biz?.shops || {})) add(made('own:' + sh.id, 'player', sh.name, sh.kind, (COPY[sh.kind] || COPY.shop)[1] + ' \u00b7 yours truly'));
  const yours = new Set(Object.values(s.biz?.shops || {}).map((sh) => String(sh.name).toUpperCase()));
  // shops trading in this ground's own town, a citizen's name under each one that has a keeper
  for (const u of Object.values(s.sfm?.units || {}).filter((u) => u.town === (home ? 'Esopus' : v?.st) && !yours.has(String(u.name).toUpperCase())).slice(0, 14)) {
    const who = u.owner || u.operator; if (who === you) continue;
    add(made('venture:' + u.id, 'business', u.name, u.kind, who ? 'Run by ' + who : null));
  }
  if (home) {
    for (const sh of (G.B?.places?.shops || []).slice(0, 14)) if (sh.name && !yours.has(String(sh.name).toUpperCase())) add(made('street:' + sh.name, 'business', sh.name, sh.kind));
    for (const b of G.seed?.town?.blocks || []) if (b.name && COPY[b.k] && !b.owned) add(made('biz:' + b.name, 'business', b.name, b.k));
  }
  const locals = (G.seed?.people || []).filter((p) => p.name && p.name !== you && (home ? p.kind === 'civ' : (p.state === v?.st || p.st === v?.st)));
  for (const p of locals.slice(0, 12)) {
    if (p.kind === 'member' && p.party) add(made('cand:' + p.name, 'candidate', p.name, 'candidate', (G.seed.parties?.[p.party]?.name || p.party) + ' \u00b7 ' + (v?.st || '')));
    else add(made('cit:' + p.name, 'citizen', p.name, 'citizen'));
  }
  for (const [k, p] of Object.entries(G.seed?.parties || {})) if (p?.name && !/^(IND|OWN)$/.test(k)) add(made('party:' + k, 'faction', 'The ' + p.name.replace(/\s+party$/i, '') + ' Party', 'party'));
  if (!home && v) {
    const nick = teamIdentity(v.st).nick;
    for (const [nm, kind] of [['Savings Bank', 'house'], ['Grain & Feed', 'grocer'], ['Iron Works', 'iron'], ['Station Hotel', 'hotel'], [nick + ' Supporters\u2019 Cafe', 'cafe']]) add(made('town:' + v.st + ':' + nm, 'business', v.st + ' ' + nm, kind));
  }
  HOUSE.forEach(([h, headline, tag], i) => add(brand('house:' + i, 'sponsor', h, headline, tag, i)));
  return out;
}
export const playerBrands = (G, venueId) => advertisers(G, venueId).filter((b) => b.kind === 'player');
const creative = (b) => ({ brand: b.id, holder: b.holder, headline: b.headline, tag: b.tag, bg: b.bg, fg: b.fg, kind: b.kind });

// the contract already on a slot when nobody has bid for this game: a different sponsor each game
function standing(G, id, slot, game, pool) {
  const rivals = pool.filter((b) => b.kind !== 'player'), r = rng(`open:${id}:${game}`), start = Math.floor(r() * rivals.length);
  const b = rivals[(start + SLOTS.findIndex((x) => x.id === slot)) % rivals.length];
  return { ...creative(b), bid: floorOf(G, id, slot), player: false, house: true };
}
// the most a rival will pay for this slot (or for the whole ground) this game
function limitOf(G, id, key, game, b, base) { return Math.round(base * (1.05 + rng(`lim:${id}:${key}:${game}:${b.id}`)() * 1.15)); }
function bestRival(G, id, key, game, base, atLeast, pool, not) {
  let best = null, top = 0;
  for (const b of pool) { if (b.kind === 'player' || b.id === not) continue; const l = limitOf(G, id, key, game, b, base); if (l >= atLeast && l > top) { best = b; top = l; } }
  return best;
}

// the boards as they stand for the next game
export function book(G, id) {
  const V = venueRead(G, id), pool = advertisers(G, id), slots = {};
  if (!pool.length) return { game: V.game, slots, buyout: null, total: 0, slotTotal: 0, buyoutMin: 0 };
  for (const x of SLOTS) { const c = obj(V.slots[x.id]); slots[x.id] = c && c.g === V.game && Number.isFinite(c.bid) ? c : standing(G, id, x.id, V.game, pool); }
  const slotTotal = SLOTS.reduce((a, x) => a + slots[x.id].bid, 0);
  const buyout = V.buyout && V.buyout.g === V.game && Number.isFinite(V.buyout.bid) ? V.buyout : null;
  return { game: V.game, slots, buyout, slotTotal, total: buyout ? buyout.bid : slotTotal, buyoutMin: buyout ? buyout.bid + increment(buyout.bid) : Math.round(slotTotal * 1.35) };
}
// what each board shows: the full-game sponsor everywhere, or each slot's winner
export function boardsFor(G, id) { const b = book(G, id); return Object.fromEntries(SLOTS.map((x) => [x.id, b.buyout || b.slots[x.id]])); }

export function liveAt(G, id) {
  const live = G.broadcast?.onAir?.()?.live || [];
  return live.some((x) => (x.classic ? id === HOME_VENUE : venueIdFor(x.a, x.b) === id));
}
const refund = (G, c) => { if (c?.player && c.bid) G.career.s.cash = (G.career.s.cash || 0) + c.bid; };

function check(G, id, brandId) {
  if (!G.career?.s) return { why: 'No career loaded.' };
  if (!venueOf(G, id)) return { why: 'No such ground.' };
  if (liveAt(G, id)) return { why: 'Bidding is closed while the match is on.' };
  const b = playerBrands(G, id).find((x) => x.id === brandId);
  return b ? { b } : { why: 'You can only bid under your own name or one of your shops.' };
}

// You bid on one slot. The money is paid now and comes straight back if you are outbid before the game.
export function bid(G, id, slot, amount, brandId = 'you') {
  if (!SLOT.has(slot)) return { ok: false, why: /net/i.test(String(slot)) ? 'The Center Net is not for sale: it stays in the home club\u2019s colours.' : 'No such slot.' };
  const C = check(G, id, brandId); if (!C.b) return { ok: false, why: C.why };
  const bk = book(G, id); if (bk.buyout) return { ok: false, why: bk.buyout.holder + ' holds the whole ground for this game.' };
  const cur = bk.slots[slot], min = cur.bid + increment(cur.bid); amount = Math.round(num(amount, min));
  if (amount < min) return { ok: false, why: 'The least bid is ' + fmt(min) + '.', min };
  const s = G.career.s, back = cur.player ? cur.bid : 0;
  if ((s.cash || 0) + back < amount) return { ok: false, why: 'Your purse is short.' };
  const V = venueWrite(G, id), label = SLOT.get(slot).label;
  const rival = bestRival(G, id, slot, V.game, floorOf(G, id, slot), amount + increment(amount), advertisers(G, id), brandId);
  if (rival) {
    refund(G, cur);
    const price = amount + increment(amount);
    V.slots[slot] = { ...creative(rival), bid: price, player: false, g: V.game };
    log(V, `${rival.holder} outbid ${C.b.holder} for the ${label}: ${fmt(price)}`); touch(G);
    return { ok: true, won: false, by: rival.holder, price, why: rival.holder + ' went to ' + fmt(price) + '.' };
  }
  s.cash = (s.cash || 0) + back - amount;
  V.slots[slot] = { ...creative(C.b), bid: amount, player: true, g: V.game };
  log(V, `${C.b.holder} took the ${label} at ${fmt(amount)}`); touch(G);
  return { ok: true, won: true, price: amount };
}

// You bid for every board in the ground for one game.
export function buyout(G, id, amount, brandId = 'you') {
  const C = check(G, id, brandId); if (!C.b) return { ok: false, why: C.why };
  const bk = book(G, id), cur = bk.buyout, min = bk.buyoutMin; amount = Math.round(num(amount, min));
  if (amount < min) return { ok: false, why: 'The least bid for the whole ground is ' + fmt(min) + '.', min };
  const s = G.career.s, mine = [...Object.values(bk.slots), cur].filter((c) => c?.player), back = mine.reduce((a, c) => a + c.bid, 0);
  if ((s.cash || 0) + back < amount) return { ok: false, why: 'Your purse is short.' };
  const V = venueWrite(G, id), base = Math.round(SLOTS.reduce((a, x) => a + floorOf(G, id, x.id), 0) * 1.35);
  const rival = bestRival(G, id, 'full', V.game, base, amount + increment(amount), advertisers(G, id), brandId);
  if (rival) {
    refund(G, cur);
    const price = amount + increment(amount);
    V.buyout = { ...creative(rival), bid: price, player: false, g: V.game };
    for (const x of SLOTS) { refund(G, bk.slots[x.id]); delete V.slots[x.id]; }
    log(V, `${rival.holder} bought the whole ground over ${C.b.holder}: ${fmt(price)}`); touch(G);
    return { ok: true, won: false, by: rival.holder, price, why: rival.holder + ' went to ' + fmt(price) + '.' };
  }
  s.cash = (s.cash || 0) + back - amount;
  for (const x of SLOTS) delete V.slots[x.id];
  V.buyout = { ...creative(C.b), bid: amount, player: true, g: V.game };
  log(V, `${C.b.holder} bought the whole ground for this game: ${fmt(amount)}`); touch(G);
  return { ok: true, won: true, price: amount };
}

// between games a rival may raise one board (never one you hold)
export function rivalRaise(G, id, pick = Math.random) {
  if (liveAt(G, id)) return null;
  const bk = book(G, id); if (bk.buyout) return null;
  const open = SLOTS.filter((x) => !bk.slots[x.id].player); if (!open.length) return null;
  const x = open[Math.floor(pick() * open.length)], cur = bk.slots[x.id], next = cur.bid + increment(cur.bid);
  const rival = bestRival(G, id, x.id, bk.game, floorOf(G, id, x.id), next, advertisers(G, id), cur.brand); if (!rival) return null;
  const V = venueWrite(G, id);
  V.slots[x.id] = { ...creative(rival), bid: next, player: false, g: V.game };
  log(V, `${rival.holder} raised the ${x.label} to ${fmt(next)}`); touch(G);
  return { slot: x.id, by: rival.holder, price: next };
}

// ---- the game is played: the home club banks the ad money, and the boards open again
export function settle(G, M, A, B) {
  if (!M?.key || !A || !B) return 0;
  if (kept(G)?.settled?.includes(M.key)) return 0;
  const id = venueIdFor(A, B), t = homeTeamOf(G, id); if (!t) return 0;
  const bk = book(G, id), rev = bk.total; if (!rev) return 0;
  const S = state(G), V = venueWrite(G, id), s = G.career.s;
  S.settled.push(M.key); if (S.settled.length > 400) S.settled.splice(0, S.settled.length - 400);
  t.purse = (t.purse || 0) + rev; t.adRevenue = (t.adRevenue || 0) + rev;
  V.hist.unshift(rev); if (V.hist.length > 6) V.hist.length = 6;
  // a share you hold pays its part, at the same quarter rate as the gate
  const cut = Math.round(rev * 0.25 * ((t.shares?.[G.seed?.you?.name] || 0) / 100));
  if (cut > 0) { s.cash = (s.cash || 0) + cut; G.career.log?.(`Your share of the ${t.name}\u2019s advertising: ${fmt(cut)}.`, 'money'); }
  log(V, `Full time: the ${t.name} banked ${fmt(rev)} from the boards`);
  V.game += 1; V.slots = {}; V.buyout = null; touch(G);
  return rev;
}

// ---- the franchise: its book value plus three games' advertising (the last three played and the boards now sold)
export function franchise(G, t) {
  const id = venueIdOfState(t.st), V = venueRead(G, id), bk = book(G, id);
  // franchise_econ.js owns t.value and already prices the club's sponsorship into it (fed by feedFranchise below),
  // so no second advertising premium is added on top here
  const base = t.value || 0, floor = Math.round(SLOTS.reduce((a, x) => a + floorOf(G, id, x.id), 0));
  const past = [0, 1, 2].map((i) => num(V.hist[i], floor));
  const premium = Math.round(((past[0] + past[1] + past[2] + bk.total) / 4) * 3);
  return { venue: id, base, adPremium: premium, value: base, nextGame: bk.total, lastGame: num(V.hist[0]), lifetime: num(t.adRevenue), draw: drawOf(G, id) };
}
export const valueOf = (G, t) => { try { return franchise(G, t).value; } catch (e) { return t.value || 0; } };

// ---- the auction feeds the franchise books: each club's season advertising is its boards' average game takings
// (the last games played and the boards now sold) over its home games, recorded as the whole-season figure (slot 'all')
const fed = new Map();
export function feedFranchise(G) {
  const FE = G.franchiseEcon; if (!FE?.recordAdBuyout || !G.career?.s?.league) return;
  for (const v of venues(G)) {
    const t = v.team, V = venueRead(G, v.id), bk = book(G, v.id), floor = Math.round(SLOTS.reduce((a, x) => a + floorOf(G, v.id, x.id), 0));
    const past = [0, 1, 2].map((i) => num(V.hist[i], floor)), perGame = (past[0] + past[1] + past[2] + bk.total) / 4;
    const home = Math.max(1, (lg(G).teams.length - 1) / 2), amount = Math.round(perGame * home);
    const key = 'pong:' + t.id, sig = amount + ':' + (G.career.s.league?.season || 1);
    if (!amount || fed.get(key) === sig) continue;
    fed.set(key, sig);
    try { FE.recordAdBuyout(key, { amount, sponsor: 'Stadium advertising boards', slot: 'all', id: 'adauction' }); } catch (e) { console.warn('ad feed', e); }
  }
}

export function startAds(G) {
  if (G.adAuction) return;
  G.adAuction = { venues: () => venues(G), book: (id) => book(G, id), bid: (id, slot, n, b) => bid(G, id, slot, n, b), buyout: (id, n, b) => buyout(G, id, n, b),
    franchise: (t) => franchise(G, t), value: (t) => valueOf(G, t), settle: (M, A, B) => settle(G, M, A, B), advertisers: (id) => advertisers(G, id), redraw: () => {}, open: () => {} };
  import('../world/adboards.js').then((m) => m.startAdBoards(G)).catch((e) => console.warn('ad boards', e));
  import('../ui/adauctionui.js').then((m) => { G.adAuction.open = (id) => m.openAdAuction(G, id); }).catch((e) => console.warn('ad auction ui', e));
  let last = 0, feedT = 0;
  (G.tickers ||= []).push(() => {
    const now = performance.now() / 1000;
    if (now - feedT >= 3 && G.career?.s?.league) { feedT = now; try { feedFranchise(G); } catch (e) { console.warn('ad feed', e); } }
    if (now - last < 45 || !G.career?.s?.league || !G.running) return; const first = !last; last = now; if (first) return;
    try { if (rivalRaise(G, HOME_VENUE)) G.adAuction.redraw(); } catch (e) { console.warn('ad auction', e); }
  });
}
