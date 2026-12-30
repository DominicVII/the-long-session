// Franchise economics: what every club draws, earns, spends and is therefore worth, and the owner's edits to it.
// There are no dice anywhere in this file. The same world, save and choices give the same numbers every time:
// price, record, market, venue, payroll and the town's economy are the only inputs.
//
// Saved state lives in career.s.franchise and holds only what an owner changed or what was booked, so an older
// save needs nothing added to it: every missing field is a default worked out from the club itself.
//
// Hooks for other systems, on G.franchiseEcon and window.ONUM_FRANCHISE_ECON (the same object):
//   getTeamValuation(key)                          -> { total, lines: [{ k, label, amount }], projection }
//   recalcAllFranchises()                          -> every franchise, and the League share price follows it
//   recordAdBuyout(key, { amount, sponsor, slot, id })  amount in florins for one board for the current season;
//                                                  the same id (or slot) replaces the earlier entry; slot 'all' is the whole
//                                                  season's inventory in one figure, with nothing projected on top
//   setLiveAttendance(key, count, { matchKey, day, phase })  heads through the gate; used for that match's takings
//                                                  and, as a ratio to the model, to calibrate the projection
//   registerLeague({ id, name, tier, homeGames, list(G) })   add or replace a league (see BROADCAST below)
// A key is 'pong:3', or a club id, name or state name. A 'franchise' event goes out on the bus after any change.
import { bus, clamp } from '../util.js';
import * as PG from './pong.js';
import * as CP from './courtplay.js';
import { spendIndex } from './economy.js';
import { teamIdentity } from './leagueid.js';
import { FIELD_SPORTS, getLeague, standingsOf } from './real_leagues.js';

export const fmt = (n) => (n < 0 ? '\u2212' : '') + '\u0192' + Math.round(Math.abs(n || 0)).toLocaleString('en-US');
export const price = (n) => '\u0192' + (+n || 0).toFixed(2);

// the dials of each sport: season money in florins, prices per head
export const SPORTS = {
  pong:       { name: 'Pong League', tv: 1.0, fans: 1.0, ticket: 1.5, premium: 8, concession: 0.8, squadBase: 0 },
  football:   { name: 'Republic Football', tv: 1.6, fans: 3.0, ticket: 2.5, premium: 14, concession: 0.9, squadBase: 0, homeGames: 8 },
  baseball:   { name: 'Republic Baseball', tv: 1.2, fans: 2.0, ticket: 1.0, premium: 6, concession: 0.7, squadBase: 0, homeGames: 18 },
  basketball: { name: 'Republic Basketball', tv: 1.1, fans: 1.4, ticket: 1.75, premium: 10, concession: 0.85, squadBase: 0, homeGames: 16 },
  hockey:     { name: 'Republic Hockey', tv: 1.15, fans: 1.6, ticket: 1.9, premium: 11, concession: 0.85, squadBase: 0, homeGames: 16 },
  soccer:     { name: 'Republic Soccer', tv: 1.35, fans: 2.4, ticket: 1.6, premium: 10, concession: 0.8, squadBase: 0, homeGames: 14 },
};
// the clubs the television's sports channels already name. No standings are kept for them yet, so their form is
// even until a league adapter says otherwise (registerLeague).
const BROADCAST = {
  football: ['Esopus Monarchs', 'Vara Ironclads', 'Holt Guardians', 'Sefet Corsairs', 'Winterkirk Frost', 'Lowbridge Miners'],
  baseball: ['Esopus Royals', 'Culm Mariners', 'Vara Harvesters', 'Holt Timbermen', 'Sefet Pilots', 'Winterkirk Pines'],
  basketball: ['Esopus Crowns', 'Lowbridge Sparks', 'Holt Stags', 'Sefet Sailors', 'Vara Sentinels', 'Culm Tide'],
};
export const AD_SLOTS = 9;   // eight apron boards and the centre net
export const LIMITS = { ticket: [0.25, 50], premium: [1, 200], concession: [0.1, 20], adFloor: [50, 250000], capacity: [500, 80000], suites: [0, 600], amenities: [1, 5], quality: [1, 5] };
const BUILD_COST = { seat: 3, suite: 200, amenities: 4000, quality: 2000 };   // the same as the asset is carried at

const leagues = new Map();
export function registerLeague(def) { if (def?.id && typeof def.list === 'function') leagues.set(def.id, def); return leagues.has(def?.id); }

const book = (G) => G.career.s.franchise || null;                    // read: may be missing
function bookW(G) {                                                  // write: made when first needed
  const F = (G.career.s.franchise ||= { v: 1 });
  F.teams ||= {}; F.salaries ||= {}; F.ads ||= {}; F.live ||= {}; F.gates ||= {}; F.prior ||= {}; F.results ||= {};
  return F;
}
const own = (G, key) => book(G)?.teams?.[key] || {};
const ownW = (G, key) => (bookW(G).teams[key] ||= {});

const num = (v, lim, dflt) => (v === '' || v == null || !Number.isFinite(+v) ? dflt : clamp(+v, lim[0], lim[1]));
const unrestOf = (G, st) => { const x = (G.career.s.states || G.seed.states || []).find((q) => q.n === st); const u = +x?.unrest || 0; return clamp(u > 1 ? u / 100 : u, 0, 1); };
const econ = (G) => { try { return clamp(spendIndex(G) || 1, 0.75, 1.3); } catch (e) { return 1; } };
// the network holding the League's rights: a richer contract lifts every club's television money
export function broadcastDeal(G) {
  const r = G.career.s.worldSports?.rights?.league;
  return { holder: r?.holderName || 'the League\u2019s own broadcast', fee: r?.fee ?? null, index: r ? +clamp(0.85 + r.fee / 5000, 0.85, 1.35).toFixed(3) : 1 };
}
const avgPop = (G) => { const S = G.seed.states || []; return S.reduce((a, s) => a + (s.pop || 2), 0) / (S.length || 1) || 2; };
const streakOf = (f) => { if (!f?.length) return 0; let n = 0; while (n < f.length && f[f.length - 1 - n] === f[f.length - 1]) n++; return f[f.length - 1] === 'W' ? n : -n; };

export const defaultSalary = (p) => Math.round(Math.max(2000, (PG.skillOf(p) - 50) * 200 || 0) / 50) * 50;
export const salaryOf = (G, p) => book(G)?.salaries?.[p.name] ?? defaultSalary(p);

// ---- every franchise, as plain facts
function pongClubs(G) {
  const L = PG.lg(G), table = PG.standings(G).map((t) => t.id);
  return L.teams.map((t) => {
    const played = t.w + t.l, I = t.st ? teamIdentity(t.st) : null;
    return {
      key: 'pong:' + t.id, sport: 'pong', id: t.id, team: t, name: t.name, state: t.st, owner: t.owner, ground: I?.ground || (t.name + ' ground'),
      colour: t.col, fans: t.fans, market: Math.max(0.2, t.fans / 1000 / avgPop(G)), w: t.w, l: t.l, winPct: played ? t.w / played : 0.5,
      streak: streakOf(t.form), rank: table.indexOf(t.id) + 1, of: L.teams.length, played,
      titles: (L.champ || []).filter((c) => c.id === t.id).length, champion: L.champ?.[0]?.id === t.id,
      homeGames: (L.teams.length - 1) / 2,
      roster: (t.players || []).map((p) => ({ name: p.name, age: p.age, rating: PG.rating(p), salary: salaryOf(G, p), starter: t.lineup === p.name })),
    };
  });
}
function realFieldClubs(G, sport) {
  const d = SPORTS[sport] || SPORTS.football;
  const lg = getLeague(G, sport);
  if (!lg) return [];
  const table = standingsOf(G, sport, false);
  const rankMap = new Map(table.map((c, i) => [c.key, i + 1]));
  const states = G.seed?.states || [];
  const avg = avgPop(G);
  return lg.clubs.filter((c) => !c.isAcademy).map((c, i) => {
    const o = own(G, c.key);
    const stObj = states.find((s) => s.n === c.state);
    const pop = stObj?.pop || avg;
    const played = c.w + c.l + c.t;
    const baseRoster = c.roster.map((p) => ({
      name: p.name, pos: p.pos, num: p.num, age: p.age, rating: p.rating,
      salary: book(G)?.salaries?.[p.name] ?? p.salary ?? 4000,
      starter: o.starters ? o.starters.includes(p.name) : !!p.starter,
    }));
    const extra = (o.roster || []).filter((n) => !baseRoster.some((p) => p.name === n)).map((n) => ({
      name: n, pos: 'SUB', num: 99, age: 24, rating: 74,
      salary: book(G)?.salaries?.[n] ?? 4000,
      starter: (o.starters || []).includes(n),
    }));
    const roster = [...baseRoster, ...extra];
    return {
      key: c.key, sport, id: i, team: c, realClub: c, name: c.name, state: c.state, owner: '', ground: c.ground,
      colour: c.col || c.cols?.[0] || '#2f6db3', cols: c.cols, pattern: c.pattern,
      fans: Math.round(pop * 1000 * d.fans), market: Math.max(0.25, pop / avg),
      w: c.w, l: c.l, t: c.t, winPct: played ? (c.w + c.t * 0.5) / played : 0.5,
      streak: c.streak || 0, rank: rankMap.get(c.key) || (i + 1), of: table.length, played,
      titles: c.titles || 0, champion: false, homeGames: d.homeGames, roster,
    };
  });
}
export function listFranchises(G) {
  const out = leagues.has('pong') ? leagues.get('pong').list(G) : pongClubs(G);
  for (const sport of FIELD_SPORTS) out.push(...(leagues.has(sport) ? leagues.get(sport).list(G) : realFieldClubs(G, sport)));
  for (const [id, d] of leagues) if (!SPORTS[id]) out.push(...d.list(G));
  return out;
}
export function franchise(G, key) {
  const all = listFranchises(G); if (key == null) return null;
  const k = String(key);
  return all.find((f) => f.key === k) || all.find((f) => f.sport === 'pong' && String(f.id) === k) || all.find((f) => f.name === k || (f.state && f.state === k)) || null;
}

// the prices and the building as they stand: the owner's choices over the club's defaults
export function termsOf(G, f) {
  const d = SPORTS[f.sport] || SPORTS.pong, o = own(G, f.key);
  const capacity = Math.round(f.fans * 1.15 / 100) * 100 || 1000;
  const base = { capacity, suites: Math.round(capacity * 0.004), amenities: 3, quality: 3 };
  return {
    ticket: o.ticket ?? d.ticket, premium: o.premium ?? d.premium, concession: o.concession ?? d.concession,
    adFloor: o.adFloor ?? Math.max(50, Math.round(900 * Math.sqrt(f.fans / 2900) / 50) * 50),
    capacity: o.capacity ?? base.capacity, suites: o.suites ?? base.suites, amenities: o.amenities ?? base.amenities, quality: o.quality ?? base.quality,
    venueName: o.venueName || f.ground, accent: o.accent || f.colour, debt: o.debt || 0, base,
  };
}
function sanitize(patch, T) {
  const out = { ...T };
  for (const k of Object.keys(LIMITS)) if (k in patch) out[k] = num(patch[k], LIMITS[k], T[k]);
  for (const k of ['capacity', 'suites', 'amenities', 'quality', 'adFloor']) out[k] = Math.round(out[k]);
  for (const k of ['ticket', 'premium', 'concession']) out[k] = Math.round(out[k] * 100) / 100;
  if ('venueName' in patch) out.venueName = String(patch.venueName || '').trim().slice(0, 60) || T.venueName;
  if (/^#[0-9a-f]{6}$/i.test(patch.accent || '')) out.accent = patch.accent;
  out.debt = Math.max(0, T.debt + (out.capacity - T.capacity) * BUILD_COST.seat + (out.suites - T.suites) * BUILD_COST.suite + (out.amenities - T.amenities) * BUILD_COST.amenities + (out.quality - T.quality) * BUILD_COST.quality);
  return out;
}

// ---- cause and effect for one season
// price against what the town will bear: cheap seats win a few more, dear ones empty the house faster and faster
const priceDraw = (r) => (r <= 1 ? Math.pow(r, -0.7) : Math.pow(r, -(1.2 + 0.4 * (r - 1))));
function model(G, f, T, calibration) {
  const d = SPORTS[f.sport] || SPORTS.pong, E = econ(G), U = unrestOf(G, f.state);
  const form = clamp(0.75 + 0.5 * f.winPct + 0.01 * clamp(f.streak, -5, 5) + 0.04 * Math.min(3, f.titles) + (f.champion ? 0.05 : 0), 0.6, 1.5);
  const comfort = 1 + 0.06 * (T.amenities - 3);
  const town = +(E * (1 - 0.15 * U)).toFixed(4);
  const rT = T.ticket / (d.ticket * comfort * E), rP = T.premium / (d.premium * comfort * E), rC = T.concession / (d.concession * (1 + 0.08 * (T.quality - 3)) * E);
  const loyalty = 1 - 0.08 * clamp(rC - 1, 0, 2);
  const demand = f.fans * 0.85 * priceDraw(rT) * form * comfort * town * loyalty * calibration;
  const premSeats = T.suites * 10, genSeats = Math.max(0, T.capacity - premSeats);
  const general = Math.round(Math.min(genSeats, demand));
  const premium = Math.round(Math.min(premSeats, premSeats * 0.75 * priceDraw(rP) * form * comfort * town));
  const attendance = general + premium, fillRate = T.capacity ? attendance / T.capacity : 0;
  const sentiment = Math.round(clamp(60 + 40 * (f.winPct - 0.5) - 30 * (rT - 1) - 12 * (rC - 1) - 6 * (rP - 1) + 7 * (T.amenities - 3) + 4 * (T.quality - 3), 0, 100));
  const games = f.homeGames;
  const gate = Math.round(general * T.ticket * games), suitesRev = Math.round(premium * T.premium * games);
  const conUp = clamp(0.62 * Math.pow(rC, -0.9) * (1 + 0.08 * (T.quality - 3)), 0, 0.95), merUp = clamp(0.12 * Math.pow(rC, -1.1) * form, 0, 0.4);
  const concessions = Math.round(attendance * conUp * T.concession * games), merch = Math.round(attendance * merUp * T.concession * 2.5 * games);
  const deal = broadcastDeal(G);
  const tv = Math.round((15000 + 15000 * Math.sqrt(f.market) * (0.6 + 0.8 * f.winPct)) * d.tv * deal.index * (f.played && f.rank >= 1 && f.rank <= 4 ? 1.1 : 1));
  return { rT, rC, E, U, form, comfort, town, calibration, general, premium, attendance, fillRate, sentiment, games, gate, suitesRev, concessions, merch, tv, deal, conUp, merUp };
}
function sponsorship(G, f, T, attendance) {
  const season = G.career.s.league?.season || 1, buys = (book(G)?.ads?.[f.key] || []).filter((b) => b.season === season);
  const base = Math.max(50, Math.round(900 * Math.sqrt(f.fans / 2900) / 50) * 50);
  const rate = base * Math.sqrt(attendance / Math.max(1, f.fans * 0.85)) * (1 + 0.3 * (f.winPct - 0.5));
  const fill = clamp(0.8 * Math.pow(rate / T.adFloor, 1.6), 0, 1), sold = buys.some((b) => b.slot === 'all') ? AD_SLOTS : Math.min(AD_SLOTS, buys.length);
  const bought = buys.reduce((a, b) => a + b.amount, 0), open = Math.round((AD_SLOTS - sold) * fill * T.adFloor);
  return { revenue: Math.round(bought + open), bought: Math.round(bought), open, fill, sold, rate: Math.round(rate) };
}
function calibrationOf(G, f) {
  const L = book(G)?.live?.[f.key] || []; if (!L.length) return 1;
  return +clamp(L.reduce((a, x) => a + x.ratio, 0) / L.length, 0.5, 1.5).toFixed(4);
}
export function project(G, f, patch = null) {
  const now = termsOf(G, f), T = patch ? sanitize(patch, now) : now;
  const m = model(G, f, T, calibrationOf(G, f)), ads = sponsorship(G, f, T, m.attendance);
  const d = SPORTS[f.sport] || SPORTS.pong;
  // match winnings and win bonuses over the last thirty results
  const won = book(G)?.results?.[f.key] || [], winnings = won.reduce((a, x) => a + x.purse, 0), bonuses = won.reduce((a, x) => a + x.bonus, 0);
  const revenue = m.gate + m.suitesRev + m.concessions + m.merch + m.tv + ads.revenue + winnings;
  const payroll = f.roster.reduce((a, p) => a + p.salary, 0) + d.squadBase + bonuses;
  const upkeep = Math.round(T.capacity * 1.6 + T.suites * 150 + T.amenities ** 2 * 500 + T.quality ** 2 * 250);
  const staffing = Math.round((T.capacity * 0.06 + 200) * m.games);
  const goods = Math.round((m.conUp * d.concession * 0.35 + m.merUp * d.concession * 0.9) * m.attendance * m.games);
  const operations = Math.round(6000 + revenue * 0.04), interest = Math.round(T.debt * 0.06);
  const expenses = payroll + upkeep + staffing + goods + operations + interest;
  return { terms: T, ...m, ads, sponsorship: ads.revenue, revenue, winnings, bonuses, payroll, upkeep, staffing, goods, operations, interest, expenses, noi: revenue - expenses };
}
// a finished match: the purse to the club's takings and the bonuses to its payroll
export function bookResult(G, key, { ref, purse = 0, bonus = 0 } = {}) {
  const f = franchise(G, key); if (!f) return false;
  const B = bookW(G), list = (B.results[f.key] || []).filter((x) => x.ref !== ref);
  B.results[f.key] = [...list, { ref, purse, bonus }].slice(-30);
  return true;
}
export function valuation(G, f, patch = null) {
  const P = project(G, f, patch), T = P.terms;
  const lines = [
    { k: 'revenue', label: 'Revenue multiple (0.4 \u00d7 operating revenue)', amount: Math.round(0.4 * P.revenue) },
    { k: 'noi', label: 'Earnings (1.2 \u00d7 net operating income)', amount: Math.round(1.2 * P.noi) },
    { k: 'venue', label: 'Venue (' + T.capacity.toLocaleString('en-US') + ' seats, ' + T.suites + ' suites, amenities ' + T.amenities + ', concessions ' + T.quality + ')', amount: T.capacity * BUILD_COST.seat + T.suites * BUILD_COST.suite + (T.amenities - 3) * BUILD_COST.amenities + (T.quality - 3) * BUILD_COST.quality },
    { k: 'debt', label: 'Less construction debt', amount: -Math.round(T.debt) },
    { k: 'prestige', label: 'Prestige (titles ' + f.titles + (f.champion ? ', holders' : '') + ', record ' + f.w + '\u2013' + f.l + ')', amount: Math.round(f.titles * 8000 + (f.champion ? 6000 : 0) + (f.winPct - 0.5) * 20000 + (f.played && f.rank <= 4 ? (5 - f.rank) * 2000 : 0)) },
  ];
  let total = lines.reduce((a, x) => a + x.amount, 0);
  if (total < 5000) { lines.push({ k: 'floor', label: 'Charter floor (a franchise is never worth less)', amount: 5000 - total }); total = 5000; }
  return { key: f.key, name: f.name, total, lines, projection: P };
}

// the League's share price is the valuation. The figure a save carried before is kept, once, in franchise.prior
export function recalcAll(G) {
  const out = listFranchises(G).map((f) => ({ f, v: valuation(G, f) }));
  for (const { f, v } of out) if (f.team && f.team.value !== v.total) { const F = bookW(G); F.prior[f.key] ??= f.team.value; f.team.value = v.total; }
  return out;
}
let saveT = 0;
function changed(G) {
  recalcAll(G); bus.emit('franchise');
  clearTimeout(saveT); saveT = setTimeout(() => { try { if (G.running) G.saver?.save('manual'); } catch (e) { console.warn('franchise save', e); } }, 400);
}

// ---- the owner's edits
const no = (msg) => ({ ok: false, msg }), yes = (msg) => ({ ok: true, msg });
export function setTerms(G, key, patch) {
  const f = franchise(G, key); if (!f) return no('No such franchise.');
  const now = termsOf(G, f), next = sanitize(patch, now), o = ownW(G, f.key);
  for (const k of [...Object.keys(LIMITS), 'venueName', 'accent']) if (next[k] !== now[k]) o[k] = next[k];
  if (next.debt !== now.debt) o.debt = next.debt;
  if (f.team && next.accent !== now.accent) f.team.col = next.accent;   // table, paddles and benches; the centre net keeps the home side's own colours
  changed(G); return yes(f.name + ': saved.');
}
export function setSalary(G, name, amount) {
  if (!name || amount === '' || !Number.isFinite(+amount)) return no('Enter a salary.');
  const v = Math.round(clamp(+amount, 0, 1000000)); bookW(G).salaries[name] = v; changed(G); return yes(name + ' is now paid ' + fmt(v) + ' a season.');
}
// a League side keeps the number of players the owner leaves it with (six unless it was cut down)
const hold = (t, n) => { if (n < 6) t.slots = n; else delete t.slots; };
const offTeam = (G, t, name) => {
  if (t.lineup === name) delete t.lineup;
  const L = PG.lg(G), C = L.court; for (const e of C?.entries || []) if (e.name === name && !e.out && e.comp === 'league' && String(e.team) === String(t.id)) { e.out = true; e.why = 'moved by the owner'; }
  const m = ((G.clock.minute % 1440) + 1440) % 1440;
  for (const M of L.tonight?.m || []) { if (M.done || m >= M.at) continue; for (const [side, k] of [['a', 'pa'], ['b', 'pb']]) if (M[side] === t.id && M[k] === name) M[k] = t.lineup || t.players[0]?.name; }
};
export function signPlayer(G, key, name) {
  const f = franchise(G, key); name = String(name || '').trim().slice(0, 60);
  if (!f) return no('No such franchise.'); if (!name) return no('Name someone to sign.');
  if (f.roster.some((p) => p.name === name)) return no(name + ' is already on the ' + f.name + '.');
  const from = listFranchises(G).find((x) => x.key !== f.key && x.roster.some((p) => p.name === name));
  if (from) return movePlayer(G, from.key, f.key, name);
  if (f.team) { hold(f.team, f.team.players.length + 1); const r = CP.ownerPlace(G, { comp: 'league', team: f.id, name, start: false }); if (!r.ok) return r; }
  else (ownW(G, f.key).roster ||= []).push(name);
  changed(G); return yes(name + ' signs for the ' + f.name + '.');
}
export function releasePlayer(G, key, name) {
  const f = franchise(G, key); if (!f || !f.roster.some((p) => p.name === name)) return no('Not on that side.');
  if (f.team) {
    if (f.team.players.length <= 1) return no('The ' + f.name + ' must keep at least one player.');
    hold(f.team, f.team.players.length - 1); const r = CP.ownerRemove(G, { comp: 'league', team: f.id, name }); if (!r.ok) return r;
    offTeam(G, f.team, name);
  } else { const o = ownW(G, f.key); o.roster = o.roster.filter((n) => n !== name); o.starters = (o.starters || []).filter((n) => n !== name); }
  changed(G); return yes(name + ' is released by the ' + f.name + '.');
}
export function movePlayer(G, fromKey, toKey, name) {
  const a = franchise(G, fromKey), b = franchise(G, toKey);
  if (!a || !b || a.key === b.key) return no('Pick another franchise.');
  if (!a.roster.some((p) => p.name === name)) return no(name + ' is not on the ' + a.name + '.');
  if (a.sport !== b.sport) return no('A player moves within the same sport.');
  if (b.roster.some((p) => p.name === name)) return no(name + ' is already there.');
  if (a.team) {
    if (a.team.players.length <= 1) return no('The ' + a.name + ' must keep at least one player.');
    const i = a.team.players.findIndex((p) => p.name === name), [p] = a.team.players.splice(i, 1);
    b.team.players.push(p); hold(a.team, a.team.players.length); hold(b.team, b.team.players.length); offTeam(G, a.team, name);
  } else {
    const oa = ownW(G, a.key), ob = ownW(G, b.key); oa.roster = oa.roster.filter((n) => n !== name); oa.starters = (oa.starters || []).filter((n) => n !== name); (ob.roster ||= []).push(name);
  }
  bus.emit('league'); changed(G); return yes(name + ' moves from the ' + a.name + ' to the ' + b.name + '.');
}
export function swapPlayers(G, keyA, nameA, keyB, nameB) {
  const a = franchise(G, keyA), b = franchise(G, keyB);
  if (!a || !b || a.key === b.key || a.sport !== b.sport) return no('Swap between two sides of the same sport.');
  if (!a.roster.some((p) => p.name === nameA) || !b.roster.some((p) => p.name === nameB)) return no('Pick a player on each side.');
  if (a.roster.some((p) => p.name === nameB) || b.roster.some((p) => p.name === nameA)) return no('One of them already plays for both sides.');
  if (a.team) {
    const i = a.team.players.findIndex((p) => p.name === nameA), j = b.team.players.findIndex((p) => p.name === nameB), pa = a.team.players[i];
    a.team.players[i] = b.team.players[j]; b.team.players[j] = pa; offTeam(G, a.team, nameA); offTeam(G, b.team, nameB);
  } else {
    const oa = ownW(G, a.key), ob = ownW(G, b.key); oa.roster = oa.roster.map((n) => (n === nameA ? nameB : n)); ob.roster = ob.roster.map((n) => (n === nameB ? nameA : n));
    oa.starters = (oa.starters || []).filter((n) => n !== nameA); ob.starters = (ob.starters || []).filter((n) => n !== nameB);
  }
  bus.emit('league'); changed(G); return yes(nameA + ' and ' + nameB + ' change sides.');
}
export function setStarter(G, key, name) {
  const f = franchise(G, key); if (!f || !f.roster.some((p) => p.name === name)) return no('Not on that side.');
  if (f.team) {
    CP.setStarter(G, 'league', f.team, name);
    const m = ((G.clock.minute % 1440) + 1440) % 1440;
    for (const M of PG.lg(G).tonight?.m || []) { if (M.done || m >= M.at) continue; if (M.a === f.team.id) M.pa = name; if (M.b === f.team.id) M.pb = name; }
  } else { const o = ownW(G, f.key), S = o.starters || []; o.starters = S.includes(name) ? S.filter((n) => n !== name) : [...S, name]; }
  bus.emit('league'); changed(G); return yes(name + ' starts for the ' + f.name + '.');
}

// ---- hooks for the auction and attendance systems
export function recordAdBuyout(G, key, { amount, sponsor = '', slot = '', id = '' } = {}) {
  const f = franchise(G, key); if (!f || !(+amount > 0)) return no('Need a franchise and an amount above zero.');
  const F = bookW(G), season = G.career.s.league?.season || 1, ref = String(id || slot || sponsor || (F.ads[f.key] || []).length);
  F.ads[f.key] = [...(F.ads[f.key] || []).filter((b) => b.season === season && b.ref !== ref), { ref, season, amount: Math.round(+amount), sponsor, slot, d: G.career.s.day }].slice(-AD_SLOTS);
  changed(G); return yes(sponsor + ' ' + fmt(+amount));
}
export function setLiveAttendance(G, key, count, { matchKey = '', day = null, phase = 'season' } = {}) {
  const f = franchise(G, key); if (!f || count === '' || count == null || !Number.isFinite(+count) || +count < 0) return no('Need a franchise and a head count.');
  const F = bookW(G), T = termsOf(G, f), att = Math.round(Math.min(T.capacity, +count)), d = day ?? G.career.s.day, ref = String(matchKey || 'day' + d);
  const expect = model(G, f, T, 1).attendance * (phase === 'season' ? 1 : 1.25);
  F.live[f.key] = [...(F.live[f.key] || []).filter((x) => x.ref !== ref), { ref, d, att, ratio: +(att / Math.max(1, expect)).toFixed(4) }].slice(-6);
  changed(G); return yes(att.toLocaleString('en-US'));
}
// one home match reaching full time: the takings at the door, booked for the season. Called by the League itself
export function bookGate(G, t, L, matchKey = '') {
  const f = franchise(G, 'pong:' + t.id); if (!f) return null;
  const T = termsOf(G, f), P = project(G, f), live = book(G)?.live?.[f.key]?.find((x) => x.ref === String(matchKey));
  const big = L.phase !== 'season';
  let general = big ? Math.round(Math.min(Math.max(0, T.capacity - T.suites * 10), P.general * 1.25)) : P.general, prem = P.premium;
  if (live) { const k = live.att / Math.max(1, general + prem); general = Math.round(general * k); prem = Math.round(prem * k); }
  const take = Math.round((general * T.ticket + prem * T.premium) * (big ? 2 : 1));   // playoff seats sell at double
  const F = bookW(G); let g = F.gates[f.key]; if (!g || g.season !== L.season) g = F.gates[f.key] = { season: L.season, games: 0, attendance: 0, gate: 0 };
  g.games++; g.attendance += general + prem; g.gate += take;
  return take;
}

export function startFranchiseEcon(G) {
  if (G.franchiseEcon || !G.career?.s) return G.franchiseEcon;
  const api = {
    version: 1, listFranchises: () => listFranchises(G), getFranchise: (k) => franchise(G, k),
    getProjection: (k, patch) => { const f = franchise(G, k); return f ? project(G, f, patch) : null; },
    getTeamValuation: (k, patch) => { const f = franchise(G, k); return f ? valuation(G, f, patch) : null; },
    recalcAllFranchises: () => { const out = recalcAll(G); bus.emit('franchise'); return out.map((x) => x.v); },
    setPricing: (k, p) => setTerms(G, k, p), setArena: (k, p) => setTerms(G, k, p),
    setSalary: (n, v) => setSalary(G, n, v), signPlayer: (k, n) => signPlayer(G, k, n), releasePlayer: (k, n) => releasePlayer(G, k, n),
    movePlayer: (a, b, n) => movePlayer(G, a, b, n), swapPlayers: (a, n, b, m) => swapPlayers(G, a, n, b, m), setStarter: (k, n) => setStarter(G, k, n),
    recordAdBuyout: (k, o) => recordAdBuyout(G, k, o), setLiveAttendance: (k, n, o) => setLiveAttendance(G, k, n, o),
    bookGate: (t, L, key) => bookGate(G, t, L, key), registerLeague, bookResult: (k, o) => bookResult(G, k, o),
    openOwnerDesk: (tab, key) => import('../ui/ownerdesk.js').then((m) => m.ownerDesk(G, tab, key)),
  };
  G.franchiseEcon = api; if (typeof window !== 'undefined') window.ONUM_FRANCHISE_ECON = api;
  const again = () => { try { recalcAll(G); } catch (e) { console.warn('franchise', e); } };
  again();
  bus.on('newday', () => setTimeout(again, 900));
  let pend = 0; bus.on('league', () => { clearTimeout(pend); pend = setTimeout(again, 200); });
  return api;
}
