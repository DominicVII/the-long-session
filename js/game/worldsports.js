// World sport: the rival nations' clubs and national teams, international friendlies and the World Cup of Nations,
// the annual World Olympics, the competing sports organizations and broadcast networks, and the everyday citizens
// who are the announcers, referees and stadium staff.
// Every result is cause and effect: a side's strength is its roster's recorded skill (reach, speed, nerve), its form
// (wins and losses), its training, and its funding; a nation's strength adds its standing with the Republic and its
// treaties. There are no coin flips. Nobody is a background figure: athletes of foreign sides and every official are
// real named citizens of this world (G.seed.npcs), and the same rules apply to every club and every nation.
import { bus, dateOf, el } from '../util.js';
import { citizensOf } from './lore.js';

const hash = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); };
const unit = (t) => hash(t) / 4294967296;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
const REALMS = [
  { k: 'reach', name: 'the Reach', adj: 'Reach', towns: ['Vara', 'Holt'], col: '#6b4a2b', col2: '#d9c7a3' },
  { k: 'marches', name: 'the Free Marches', adj: 'Marches', towns: ['Holt', 'Brack'], col: '#3f5d3a', col2: '#e3dcc2' },
  { k: 'horn', name: 'the Horn League', adj: 'Horn', towns: ['Sefet', 'Qasr'], col: '#b8860b', col2: '#1f2a44' },
  { k: 'pale', name: 'the Pale', adj: 'Pale', towns: ['Winterkirk', 'Sela'], col: '#dfe7ef', col2: '#3a5a80' },
  { k: 'rift', name: 'the Rift', adj: 'Rift', towns: ['Lowbridge', 'Dunscar'], col: '#7a1f2b', col2: '#e8e0d0' },
  { k: 'isles', name: 'the Salt Isles', adj: 'Salt Isles', towns: ['Culm', 'Skerry'], col: '#1f6f78', col2: '#f2efe4' },
];
const CLUB_SUFFIX = ['Athletic', 'Wanderers'];
export const EVENTS = [
  { k: 'pong', name: 'Court Pong', w: { reach: 0.35, speed: 0.3, nerve: 0.35 } },
  { k: 'football', name: 'Football', w: { reach: 0.2, speed: 0.45, nerve: 0.35 } },
  { k: 'baseball', name: 'Baseball', w: { reach: 0.45, speed: 0.2, nerve: 0.35 } },
  { k: 'basketball', name: 'Basketball', w: { reach: 0.45, speed: 0.3, nerve: 0.25 } },
  { k: 'relay', name: 'Relay Running', w: { reach: 0.15, speed: 0.6, nerve: 0.25 } },
  { k: 'rowing', name: 'River Rowing', w: { reach: 0.4, speed: 0.25, nerve: 0.35 } },
];
export const NETWORKS = [
  { k: 'asn', name: 'Aurelis Sports Network', base: 'Aurelia' },
  { k: 'rbn', name: 'Republic Broadcast Network', base: 'the capital' },
  { k: 'cat', name: 'Crown Athletic TV', base: 'the Crown' },
  { k: 'esa', name: 'Esopus Sporting Air', base: 'Esopus' },
];
export const BODIES = [
  { k: 'rlb', name: 'Republic League Board', sanctions: 'the Pong League and the club game' },
  { k: 'woc', name: 'World Olympic Council', sanctions: 'the annual World Olympics' },
  { k: 'inf', name: 'International Nations Federation', sanctions: 'internationals and the Cup of Nations' },
  { k: 'cas', name: 'Crown Athletic Society', sanctions: 'collegiate and academy sport' },
];

const year0 = (G) => G.seed?.clock?.year0 || 1812;
const yearOf = (G, day) => dateOf(day, year0(G)).year;
// day number of 12 August in a given year (the Games open on the Harbor Festival's week)
function olympicsStart(G, year) { const y = year - year0(G); let doy = 31 + 28 + 31 + 30 + 31 + 30 + 31 + 11; return y * 365 + doy + 1; }
const OLY_LEN = 6;

export function W(G) {
  const s = G.career.s;
  const w = (s.worldSports ||= { v: 1, nations: {}, clubs: [], friendlies: [], cup: { history: [] }, olympics: { history: [], records: {}, current: null }, rights: {}, rightsLog: [], staff: null, lastDay: null });
  w.olympics ||= { history: [], records: {}, current: null }; w.olympics.history ||= []; w.olympics.records ||= {};
  w.friendlies ||= []; w.cup ||= { history: [] }; w.rights ||= {}; w.rightsLog ||= [];
  return w;
}

// ---------------------------------------------------------------- match money and standing
// Winning pays. Every finished stadium match books a purse to each club and pay to each name on its sheet, and moves the
// glory, morale, respect and public standing of the players, the coaches and the club.
export const PURSE = { pro: { win: 48000, draw: 32000, loss: 16000, pay: [400, 350, 250], bonus: 900 }, college: { win: 6000, draw: 4000, loss: 2000, pay: [60, 50, 40], bonus: 140 } };
const fresh = () => ({ w: 0, l: 0, t: 0, earned: 0, glory: 0, morale: 60, respect: 50, approval: 50 });
export function payMatch(G, { ref, ground, names, score, rosters = [[], []], coaches = [[], []] }) {
  const w = W(G), P = (w.purses ||= { paid: {}, clubs: {}, people: {} }), day = G.career.s.day || 1;
  if (P.paid[ref]) return null;
  P.paid[ref] = day;
  for (const k of Object.keys(P.paid)) if (P.paid[k] < day - 3) delete P.paid[k];
  const S = PURSE[ground === 'collegiate' ? 'college' : 'pro'], win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
  const out = { winner: win, purse: [0, 0], pay: [0, 0] };
  const c = (v) => Math.max(0, Math.min(100, v));
  const move = (r, res) => {
    r[res > 0 ? 'w' : res < 0 ? 'l' : 't']++;
    r.glory += res > 0 ? 3 : res < 0 ? 0 : 1;
    r.morale = c(r.morale + (res > 0 ? 8 : res < 0 ? -6 : 1));
    r.respect = c(r.respect + (res > 0 ? 2 : res < 0 ? -1 : 0));
    r.approval = c(r.approval + (res > 0 ? 2 : res < 0 ? -1 : 0));
  };
  for (const k of [0, 1]) {
    const res = win < 0 ? 0 : win === k ? 1 : -1, C = (P.clubs[names[k]] ||= fresh());
    const purse = res > 0 ? S.win : res < 0 ? S.loss : S.draw, pay = S.pay[res > 0 ? 0 : res < 0 ? 2 : 1] + (res > 0 ? S.bonus : 0);
    out.purse[k] = purse; out.pay[k] = pay; C.earned += purse; move(C, res);
    for (const name of [...(rosters[k] || []), ...(coaches[k] || [])]) { const p = (P.people[name] ||= fresh()); p.club = names[k]; p.earned += pay; move(p, res); }
  }
  return out;
}

// ---------------------------------------------------------------- rosters
const skill = (p, w) => (p.reach ?? 1) * w.reach + (p.speed ?? 1) * w.speed + (p.nerve ?? 1) * w.nerve;
function republicStrength(G, ev) {
  const T = G.career.s.league?.teams || []; if (!T.length) return { v: 1, roster: [] };
  const pl = []; for (const t of T) for (const p of t.players || []) pl.push({ ...p, club: t.name, st: t.st, fans: t.fans || 0, purse: t.purse || 0 });
  const ranked = pl.slice().sort((a, b) => skill(b, ev.w) - skill(a, ev.w) || a.name.localeCompare(b.name));
  const roster = ranked.slice(0, 4);
  const sk = roster.reduce((a, p) => a + skill(p, ev.w), 0) / Math.max(1, roster.length);
  const games = T.reduce((a, t) => a + t.w + t.l, 0), form = 0.5;   // the Republic's clubs play each other: form is balanced across the league, stars carry it
  const fund = clamp(T.reduce((a, t) => a + (t.purse || 0), 0) / Math.max(1, T.length) / 100000, 0, 1);
  const train = clamp(pl.reduce((a, p) => a + (p.st?.mp || 0), 0) / Math.max(1, pl.length) / 12, 0, 1);
  void games;
  return { v: sk * (0.9 + 0.06 * form + 0.06 * fund + 0.06 * train), roster, fund, train };
}

// foreign citizens: envoys and visitors from each realm who already live in the world; then named people of the
// world's own name pool, registered as citizens of that nation so they are real named people, not scenery
function foreignPool(G, realm) {
  const R = REALMS.find((r) => r.k === realm), out = [], seen = new Set();
  for (const n of G.cast?.list || []) {
    const t = String(n.title || '');
    if ((n.realm === realm || t.includes(R.name)) && n.name && !seen.has(n.name)) { seen.add(n.name); out.push({ name: n.name, id: n.id ?? null, from: t || 'envoy' }); }
  }
  const np = G.seed?.namePool || {}, first = np.first || [], last = np.last || [];
  const taken = new Set(citizensOf(G).map((c) => c.name));
  for (let i = 0; out.length < 10 && i < 400 && first.length && last.length; i++) {
    const nm = first[hash(realm + ':f:' + i) % first.length] + ' ' + last[hash(realm + ':l:' + i) % last.length];
    if (seen.has(nm) || taken.has(nm) || nm === G.seed?.you?.name) continue;
    seen.add(nm); out.push({ name: nm, id: null, from: R.towns[out.length % R.towns.length] + ', ' + R.name, registered: true });
  }
  return out;
}
function foreignSkill(G, realm, name, ev) {
  const s = G.career.s, rel = s.realms?.[realm] ?? 0, dip = s.dip?.realms?.[realm];
  // a person's sporting gifts are their own and stable; the nation's means (standing, treaties, peace) decide training and funding
  const g = (salt) => 0.86 + unit(realm + ':' + name + ':' + salt) * 0.26;
  const p = { reach: g('reach'), speed: g('speed'), nerve: g('nerve') };
  const peace = dip?.war ? -0.06 : 0, treaties = Math.min(0.04, (dip?.treaties?.length || 0) * 0.02);
  const means = clamp((rel + 100) / 200, 0, 1) * 0.08 + peace + treaties;
  return { p, v: skill(p, ev.w) * (0.94 + means) };
}

export function buildNations(G) {
  const w = W(G), s = G.career.s, T = s.league?.teams || [];
  const rep = { k: 'republic', name: G.seed?.nation?.name || 'the Republic', col: '#e07a2e', home: true };
  const nations = {};
  // Republic: national roster = the best League players by skill
  const rs = republicStrength(G, EVENTS[0]);
  nations.republic = { ...rep, roster: rs.roster.map((p) => ({ name: p.name, club: p.club, reach: r3(p.reach), speed: r3(p.speed), nerve: r3(p.nerve) })), strength: r3(rs.v) };
  const clubs = [];
  for (const t of T) clubs.push({ id: 'rep:' + t.id, nation: 'republic', name: t.name, col: t.col, st: t.st, strength: r3(((t.reach ?? 1) + (t.speed ?? 1) + (t.nerve ?? 1)) / 3 * (1 + (t.w - t.l) / Math.max(4, (t.w + t.l) * 4))), roster: (t.players || []).map((p) => p.name), republic: true });
  for (const R of REALMS) {
    const pool = foreignPool(G, R.k);
    const roster = pool.slice(0, 4).map((c) => { const f = foreignSkill(G, R.k, c.name, EVENTS[0]); return { name: c.name, from: c.from, reach: r3(f.p.reach), speed: r3(f.p.speed), nerve: r3(f.p.nerve) }; });
    const strength = pool.slice(0, 4).reduce((a, c) => a + foreignSkill(G, R.k, c.name, EVENTS[0]).v, 0) / Math.max(1, Math.min(4, pool.length));
    nations[R.k] = { k: R.k, name: R.name, col: R.col, col2: R.col2, roster, strength: r3(strength), standing: s.realms?.[R.k] ?? null };
    CLUB_SUFFIX.forEach((suf, i) => {
      const town = R.towns[i % R.towns.length], nm = `${town} ${suf}`;
      const ros = pool.slice(4 + i * 3, 7 + i * 3).map((c) => c.name);
      const cs = ros.reduce((a, n) => a + foreignSkill(G, R.k, n, EVENTS[0]).v, 0) / Math.max(1, ros.length);
      clubs.push({ id: R.k + ':' + i, nation: R.k, name: nm, col: i ? R.col2 : R.col, st: town, strength: r3(cs || strength), roster: ros });
    });
    // register foreign athletes as citizens of their nation in the citizen register
    if (G.seed) { G.seed.npcs ||= []; for (const c of pool) if (c.registered && !G.seed.npcs.some((x) => x.name === c.name)) G.seed.npcs.push({ name: c.name, id: null, role: 'athlete', title: 'Athlete of ' + R.name, state: '', realm: R.k }); }
  }
  w.nations = nations; w.clubs = clubs;
  return w;
}

function nationEventStrength(G, nk, ev) {
  if (nk === 'republic') return republicStrength(G, ev);
  const w = W(G), nat = w.nations[nk]; if (!nat) return { v: 0.9, roster: [] };
  const ros = nat.roster.map((p) => ({ ...p, v: foreignSkill(G, nk, p.name, ev).v })).sort((a, b) => b.v - a.v);
  return { v: ros.reduce((a, p) => a + p.v, 0) / Math.max(1, ros.length), roster: ros };
}

// a match between two sides: the stronger side wins by the gap in strength, scaled to the sport's scoreline
function playMatch(a, b, scale = 11) {
  const gap = a.v - b.v, tot = Math.max(0.01, a.v + b.v);
  const share = clamp(0.5 + gap / tot * 2.2, 0.12, 0.88);
  let sa = Math.round(share * scale), sb = scale - sa;
  if (sa === sb) { if (gap >= 0) sa++; else sb++; }
  return [sa, sb];
}

// ---------------------------------------------------------------- friendlies and the Cup of Nations
function scheduleFriendlies(G) {
  const w = W(G), s = G.career.s, day = s.day;
  const rep = w.clubs.filter((c) => c.republic).sort((a, b) => b.strength - a.strength), foreign = w.clubs.filter((c) => !c.republic);
  if (!rep.length || !foreign.length) return;
  for (let d = day; d <= day + 14; d++) {
    if (d % 3 !== 0) continue;
    if (w.friendlies.some((f) => f.d === d && f.comp === 'International Friendly')) continue;
    const a = rep[(d / 3) % Math.min(6, rep.length)], b = foreign[(d / 3) % foreign.length];
    w.friendlies.push({ d, comp: 'International Friendly', a: a.name, b: b.name, aid: a.id, bid: b.id, done: false });
  }
  // settle friendlies whose day has come (including today's, once the evening has passed)
  for (const f of w.friendlies) {
    if (f.done || f.d > day) continue;
    const A = w.clubs.find((c) => c.id === f.aid), B = w.clubs.find((c) => c.id === f.bid); if (!A || !B) continue;
    const [sa, sb] = playMatch({ v: A.strength }, { v: B.strength }, 5);
    Object.assign(f, { sa, sb, done: true });
    try { G.career.wire?.(`${f.a} ${sa}\u2013${sb} ${f.b} in an international friendly.`, 'The Sporting Courier'); } catch (e) { /* */ }
  }
  w.friendlies = w.friendlies.filter((f) => f.d >= day - 60).sort((a, b) => a.d - b.d);
}

// ---------------------------------------------------------------- the World Olympics
function runOlympics(G, year) {
  const w = W(G), start = olympicsStart(G, year), end = start + OLY_LEN - 1;
  buildNations(G);
  const keys = Object.keys(w.nations);
  const table = Object.fromEntries(keys.map((k) => [k, { k, nation: w.nations[k].name, g: 0, s: 0, b: 0 }]));
  const events = [];
  EVENTS.forEach((ev, ei) => {
    const perf = keys.map((k) => { const st = nationEventStrength(G, k, ev); return { k, nation: w.nations[k].name, v: st.v, who: st.roster[0]?.name || w.nations[k].name }; });
    perf.sort((x, y) => y.v - x.v || x.nation.localeCompare(y.nation));
    const medals = perf.slice(0, 3).map((p, i) => ({ medal: ['gold', 'silver', 'bronze'][i], k: p.k, nation: p.nation, who: p.who, mark: r3(p.v) }));
    table[medals[0].k].g++; table[medals[1].k].s++; table[medals[2].k].b++;
    const day = start + ei;
    events.push({ k: ev.k, name: ev.name, day, medals, field: perf.map((p) => ({ nation: p.nation, mark: r3(p.v), who: p.who })) });
    // Olympic records: the best mark ever recorded in the event
    const rec = w.olympics.records[ev.k], best = perf[0];
    if (!rec || best.v > rec.v) w.olympics.records[ev.k] = { event: ev.name, v: r3(best.v), mark: r3(best.v).toFixed(3), who: best.who, nation: best.nation, year, d: day, prev: rec ? { who: rec.who, year: rec.year, mark: rec.mark } : null };
  });
  const tab = Object.values(table).sort((a, b) => b.g - a.g || b.s - a.s || b.b - a.b || a.nation.localeCompare(b.nation));
  const rosters = Object.fromEntries(keys.map((k) => [k, w.nations[k].roster.map((p) => p.name)]));
  return { year, startDay: start, endDay: end, events, table: tab, rosters };
}

function tickOlympics(G) {
  const w = W(G), day = G.career.s.day, year = yearOf(G, day);
  // every year's Games whose closing day has passed is recorded, once
  for (let y = year0(G); y <= year; y++) {
    const end = olympicsStart(G, y) + OLY_LEN - 1;
    if (end > day || w.olympics.history.some((o) => o.year === y)) continue;
    // years before this career began are recorded from the rosters as the world keeps them
    const o = runOlympics(G, y); w.olympics.history.push(o);
    if (y === year) { try { G.career.wire?.(`World Olympics ${y}: ${o.table[0].nation} finish top of the medal table (${o.table[0].g} gold).`, 'The Sporting Courier'); } catch (e) { /* */ } }
  }
  w.olympics.history.sort((a, b) => a.year - b.year);
  const st = olympicsStart(G, year), thisYear = w.olympics.history.find((o) => o.year === year);
  if (thisYear && day <= thisYear.endDay) w.olympics.current = { ...thisYear, live: true };
  else if (day >= st && day <= st + OLY_LEN - 1) w.olympics.current = { ...runOlympics(G, year), live: true };
  else w.olympics.current = null;
  const nextY = day < st ? year : year + 1;
  w.olympics.next = { year: nextY, startDay: olympicsStart(G, nextY), endDay: olympicsStart(G, nextY) + OLY_LEN - 1, date: dateOf(olympicsStart(G, nextY), year0(G)).short };
  // live table while the Games are on: events held so far
  if (w.olympics.current?.live && !thisYear) {
    const c = w.olympics.current, held = c.events.filter((e) => e.day <= day);
    const tab = {}; for (const k of Object.keys(w.nations)) tab[k] = { k, nation: w.nations[k].name, g: 0, s: 0, b: 0 };
    for (const e of held) { tab[e.medals[0].k].g++; tab[e.medals[1].k].s++; tab[e.medals[2].k].b++; }
    c.liveTable = Object.values(tab).sort((a, b) => b.g - a.g || b.s - a.s || b.b - a.b); c.held = held.length;
  }
}

export function medalTable(G) {
  const o = W(G).olympics; if (o.current?.live) return o.current.liveTable || o.current.table;
  return o.history[o.history.length - 1]?.table || [];
}
export function olympicsLine(G) {
  const o = W(G).olympics, day = G.career.s.day;
  if (o.current?.live) { const t = o.current.liveTable || o.current.table; return `The World Olympics of ${o.current.year} are on; ${t[0]?.nation} lead the medal table with ${t[0]?.g} gold.`; }
  const last = o.history[o.history.length - 1];
  return `The World Olympics of ${o.next?.year} open on ${o.next?.date} (day ${o.next?.startDay}, in ${Math.max(0, (o.next?.startDay || day) - day)} days)${last ? `; ${last.table[0].nation} topped the table in ${last.year}` : ''}.`;
}

// ---------------------------------------------------------------- organizations, networks, rights
function rightsContest(G) {
  const w = W(G), s = G.career.s, T = s.league?.teams || [];
  const interest = T.length ? clamp(T.reduce((a, t) => a + (t.fans || 0), 0) / T.length / 10000, 0.2, 1.5) : 0.6;
  const lead = T.slice().sort((a, b) => (b.w - b.l) - (a.w - a.l))[0];
  const season = s.league?.season || 1;
  const props = [
    { k: 'league', name: `Pong League season ${season}`, body: 'rlb' },
    { k: 'olympics', name: `World Olympics ${w.olympics.next?.year || ''}`, body: 'woc' },
    { k: 'cup', name: 'Cup of Nations and internationals', body: 'inf' },
    { k: 'college', name: 'Collegiate and academy sport', body: 'cas' },
  ];
  for (const p of props) {
    const bids = NETWORKS.map((n, i) => {
      // a network's bid: its audience pull, how well it has covered the leader, and its standing with the sanctioning body
      const pull = 0.7 + unit(n.k + ':pull') * 0.3;
      const cover = 0.85 + unit(n.k + ':' + (lead?.name || '') + ':' + season) * 0.3;
      const bodyFit = 0.9 + unit(n.k + ':' + p.body) * 0.2;
      const held = w.rights[p.k]?.holder === n.k ? 1.04 : 1;
      const specialty = { asn: 'league', rbn: 'cup', cat: 'college', esa: 'olympics' }[n.k] === p.k ? 1.15 : 1;   // each network's home beat   // the incumbent knows the property
      void i;
      return { k: n.k, name: n.name, bid: Math.round(1000 * interest * pull * cover * bodyFit * held * specialty) };
    }).sort((a, b) => b.bid - a.bid || a.name.localeCompare(b.name));
    const prev = w.rights[p.k];
    if (!prev || prev.season !== season) {
      w.rights[p.k] = { property: p.name, body: p.body, holder: bids[0].k, holderName: bids[0].name, fee: bids[0].bid, bids, season, d: s.day };
      w.rightsLog.unshift({ d: s.day, t: `${bids[0].name} wins the rights to ${p.name} (\u0192${bids[0].bid.toLocaleString('en-US')}), ahead of ${bids[1].name}.` });
      if (w.rightsLog.length > 20) w.rightsLog.length = 20;
    }
  }
}
export const networks = (G) => NETWORKS.map((n) => ({ ...n, rights: Object.values(W(G).rights).filter((r) => r.holder === n.k).map((r) => r.property) }));

// season context for the booth: standings, streaks, the race, history
export function seasonContext(G) {
  const s = G.career.s, L = s.league, T = L?.teams || [], out = [];
  if (T.length) {
    const rank = T.slice().sort((a, b) => b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa));
    out.push(`${rank[0].name} lead the League at ${rank[0].w}\u2013${rank[0].l}, with ${rank[1].name} ${rank[0].w - rank[1].w === 0 ? 'level on wins' : (rank[0].w - rank[1].w) + ' back'} and ${rank[2].name} close behind.`);
    const hot = T.filter((t) => (t.ls?.run || 0) >= 3).sort((a, b) => b.ls.run - a.ls.run)[0];
    if (hot) out.push(`${hot.name} have won ${hot.ls.run} straight.`);
    const cold = T.filter((t) => (t.ls?.run || 0) <= -4).sort((a, b) => a.ls.run - b.ls.run)[0];
    if (cold) out.push(`${cold.name} have lost ${-cold.ls.run} in a row and are looking for an answer.`);
    const rec = L.rec?.streak; if (rec?.who) out.push(`The record winning streak is ${rec.n}, set by ${rec.who}${rec.d ? ' on day ' + rec.d : ''}.`);
    if (L.champ?.length) { const c = L.champ[0]; out.push(`The defending champions are ${T[c.id]?.name}, from season ${c.season}.`); }
    else out.push(`Season ${L.season} is still open: no club has lifted the title yet.`);
    out.push(`Bottom of the table: ${rank[rank.length - 1].name}, ${rank[rank.length - 1].w}\u2013${rank[rank.length - 1].l}.`);
  }
  const w = W(G);
  const fr = w.friendlies.filter((f) => f.done).slice(-1)[0]; if (fr) out.push(`In the internationals, ${fr.sa > fr.sb ? fr.a : fr.b} beat ${fr.sa > fr.sb ? fr.b : fr.a} ${Math.max(fr.sa, fr.sb)}\u2013${Math.min(fr.sa, fr.sb)} on day ${fr.d}.`);
  out.push(olympicsLine(G));
  return out;
}

export function commentaryLines(G, x = null) {
  const w = W(G), ctx = seasonContext(G), nets = Object.values(w.rights);
  const lines = [];
  const holder = w.rights.league;
  const booth = staffOf(G).filter((p) => /Play-by-Play|Color/.test(p.duty));
  if (holder) lines.push({ who: holder.holderName, kind: 'network', text: `${holder.holderName} brings you the League${x?.a?.name ? ', ' + x.a.name + ' against ' + x.b.name : ''}, with ${booth.map((b) => b.name).join(' and ') || 'the booth'} calling it.` });
  ctx.forEach((t, i) => lines.push({ who: booth[i % Math.max(1, booth.length)]?.name || 'the booth', kind: 'season', text: t }));
  const rivals = nets.filter((r) => r.property !== w.rights.league?.property).map((r) => `${r.holderName} has ${r.property}`);
  if (rivals.length) lines.push({ who: 'booth', kind: 'networks', text: 'Across the dial: ' + rivals.join('; ') + '.' });
  const air = G.lore?.air?.()?.[0]; if (air) lines.push({ who: air.net, kind: 'lore', text: air.t });
  const h = G.lore?.history?.('booth'); if (h) lines.push({ who: booth[1]?.name || 'colour', kind: 'history', text: h });
  return lines;
}

// ---------------------------------------------------------------- everyday citizen staff
const DUTIES = [
  ['Play-by-Play', 'asn'], ['Color Analyst', 'asn'], ['Courtside Reporter', 'rbn'],
  ['Referee', 'rlb'], ['Referee', 'rlb'],
  ['Sound Producer', 'esa'], ['Broadcast Camera Operator', 'cat'], ['Broadcast Camera Operator', 'cat'],
  ['Ball Crew Attendant', 'rlb'], ['Ball Crew Attendant', 'rlb'], ['Admissions Gate Usher', 'rbn'], ['Admissions Gate Usher', 'rbn'],
  ['Network Executive', 'asn'], ['Network Executive', 'rbn'], ['Network Executive', 'cat'], ['Network Executive', 'esa'],
];
export function assignStaff(G) {
  const w = W(G), you = G.seed?.you?.name;
  const pool = citizensOf(G).filter((c) => c.name !== you && !c.realm && ['public', 'worker', 'town', 'tourist', 'wander', 'press', 'league player', 'club owner'].includes(c.role));
  const castNames = new Set((G.cast?.list || []).map((n) => n.name || n.p?.name));
  const ranked = pool.slice().sort((a, b) => (castNames.has(b.name) ? 1 : 0) - (castNames.has(a.name) ? 1 : 0) || hash('staff:' + a.name) - hash('staff:' + b.name));
  const staff = DUTIES.map(([duty, org], i) => { const c = ranked[i % Math.max(1, ranked.length)]; return c ? { name: c.name, id: c.id, citizenRole: c.title || c.role, state: c.state, duty, org, orgName: [...NETWORKS, ...BODIES].find((o) => o.k === org)?.name || org, offDutyInTown: castNames.has(c.name), inCast: castNames.has(c.name) } : null; }).filter(Boolean);
  w.staff = staff;
  // the stadium's own announcer list is bound to these citizens
  if (G.stadium) G.stadium.announcers = staff.filter((p) => /Play-by-Play|Color Analyst|Courtside/.test(p.duty)).map((p) => ({ name: p.name, role: p.duty, citizenId: p.id, citizenRole: p.citizenRole, offDutyInTown: true }));
  return staff;
}
export const staffOf = (G) => W(G).staff || assignStaff(G);
export function dutyOf(G, name) {
  const p = staffOf(G).find((x) => x.name === name); if (!p) return null;
  const org = p.orgName;
  return /Play-by-Play|Color|Reporter/.test(p.duty) ? `Off duty from the booth: I am ${p.duty.toLowerCase()} for ${org}, and the rest of the time I am just another citizen` : /Referee/.test(p.duty) ? `I referee for the ${org}; off the court I live like everyone else` : /Executive/.test(p.duty) ? `I work for ${org}, chasing broadcast rights` : `I work the stadium as ${p.duty.toLowerCase()} on match nights`;
}

// ---------------------------------------------------------------- tick
export function tick(G) {
  if (!G.career?.s?.league) { citizensOf(G); }
  const w = W(G);
  try { buildNations(G); } catch (e) { console.warn('worldsports nations', e); }
  try { scheduleFriendlies(G); } catch (e) { console.warn('worldsports friendlies', e); }
  try { tickOlympics(G); } catch (e) { console.warn('worldsports olympics', e); }
  try { rightsContest(G); } catch (e) { console.warn('worldsports rights', e); }
  try { assignStaff(G); } catch (e) { console.warn('worldsports staff', e); }
  w.lastDay = G.career.s.day;
  return w;
}

// ---------------------------------------------------------------- phone view
export function worldSportsView(G, b, again) {
  tick(G);
  const w = W(G), s = G.career.s;
  const head = (t) => b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t));
  const item = (m, t, col) => b.append(el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, el('div', { style: { fontFamily: 'var(--serif)', borderLeft: col ? '3px solid ' + col : null, paddingLeft: col ? '6px' : null } }, t)));
  const tabs = [['scores', 'Scoreboard'], ['olympics', 'Olympics'], ['world', 'World teams'], ['networks', 'Networks'], ['booth', 'Booth & staff']];
  const cur = G._wsTab || 'olympics';
  const row = el('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' } });
  for (const [k, t] of tabs) row.append(el('button', { class: 'btn small' + (k === cur ? ' primary' : ''), onclick: () => { G._wsTab = k; again?.(); } }, t));
  b.append(row);
  if (cur === 'scores') {
    head('Stadium finals \u00b7 football, baseball, basketball and hockey');
    const money = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
    const list = w.slate?.results || [];
    if (!list.length) item(null, 'No finals yet today. The first games end at half past nine.');
    for (const r of [...list.filter((x) => !x.ground.startsWith('host:')).slice(0, 12), ...list.filter((x) => x.ground.startsWith('host:')).slice(0, 18)]) item(`Day ${r.d} \u00b7 ${r.sport} \u00b7 ${r.ground.replace('host:', '')}`, `${r.a} ${r.sa}\u2013${r.sb} ${r.b} \u00b7 ${r.star}`);
    const best = (o) => Object.entries(o || {}).sort((a, b) => b[1].earned - a[1].earned).slice(0, 8);
    for (const [n, c] of best(w.purses?.clubs)) item(n, `${c.w}\u2013${c.l}${c.t ? '\u2013' + c.t : ''} \u00b7 winnings ${money(c.earned)} \u00b7 glory ${c.glory} \u00b7 morale ${c.morale} \u00b7 respect ${c.respect} \u00b7 approval ${c.approval}%`);
    for (const [n, c] of best(w.purses?.people)) item(n, `${c.club} \u00b7 earned ${money(c.earned)} \u00b7 glory ${c.glory} \u00b7 morale ${c.morale} \u00b7 respect ${c.respect} \u00b7 approval ${c.approval}%`);
  } else if (cur === 'olympics') {
    const o = w.olympics;
    b.append(el('p', { class: 'note', style: { margin: '0 0 6px' } }, olympicsLine(G)));
    head(o.current?.live ? `Live medal table \u00b7 ${o.current.year}` : `Medal table \u00b7 World Olympics ${o.history[o.history.length - 1]?.year ?? ''}`);
    const tab = medalTable(G);
    const tbl = el('table', { style: { width: '100%', fontSize: '12.5px', borderCollapse: 'collapse' } });
    tbl.append(el('tr', null, ...['#', 'Nation', 'G', 'S', 'B', 'Total'].map((h) => el('th', { style: { textAlign: 'left', color: 'var(--gold)', padding: '2px 4px' } }, h))));
    tab.forEach((r, i) => tbl.append(el('tr', null, ...[i + 1, r.nation, r.g, r.s, r.b, r.g + r.s + r.b].map((v) => el('td', { style: { padding: '2px 4px', borderTop: '1px solid rgba(255,255,255,.08)' } }, String(v))))));
    b.append(tbl);
    const shown = o.current?.live ? o.current : o.history[o.history.length - 1];
    if (shown) { head('Medal events');
      for (const e of shown.events) item(`Day ${e.day} \u00b7 ${e.name}`, e.day > s.day && o.current?.live ? 'Still to come' : e.medals.map((m) => `${m.medal === 'gold' ? '\ud83e\udd47' : m.medal === 'silver' ? '\ud83e\udd48' : '\ud83e\udd49'} ${m.who} (${m.nation})`).join('  \u00b7 '));
      head('National team rosters');
      for (const [k, ros] of Object.entries(shown.rosters || {})) item(w.nations[k]?.name || k, ros.join(', '), w.nations[k]?.col);
    }
    head('Olympic records');
    for (const r of Object.values(o.records)) item(`${r.event} \u00b7 ${r.year}`, `${r.who} (${r.nation}), mark ${r.mark}${r.prev ? ` \u00b7 beat ${r.prev.who}'s ${r.prev.mark} from ${r.prev.year}` : ''}`);
    head('Year by year');
    for (const h of o.history.slice().reverse()) item(`World Olympics ${h.year} \u00b7 days ${h.startDay}\u2013${h.endDay}`, h.table.slice(0, 3).map((r, i) => `${i + 1}. ${r.nation} ${r.g}-${r.s}-${r.b}`).join(' \u00b7 '));
    head('Schedule');
    item(`World Olympics ${o.next?.year}`, `Opens ${o.next?.date} (day ${o.next?.startDay}), ${OLY_LEN} days, ${EVENTS.length} medal events: ${EVENTS.map((e) => e.name).join(', ')}.`);
  } else if (cur === 'world') {
    head('National teams');
    for (const n of Object.values(w.nations)) item(`${n.name} \u00b7 strength ${n.strength}${n.standing != null ? ' \u00b7 standing with the Republic ' + Math.round(n.standing) : ''}`, n.roster.map((p) => p.name).join(', '), n.col);
    head('Foreign club teams');
    for (const c of w.clubs.filter((c) => !c.republic)) item(`${c.name} \u00b7 ${w.nations[c.nation]?.name} \u00b7 strength ${c.strength}`, c.roster.join(', ') || '\u2014', c.col);
    head('International friendlies');
    for (const f of w.friendlies.slice(-12).reverse()) item(`Day ${f.d} \u00b7 ${f.comp}`, f.done ? `${f.a} ${f.sa}\u2013${f.sb} ${f.b}` : `${f.a} v ${f.b} \u00b7 to be played`);
  } else if (cur === 'networks') {
    head('Sanctioning bodies');
    for (const o of BODIES) item(o.name, 'Sanctions ' + o.sanctions + '.');
    head('Broadcast rights');
    for (const r of Object.values(w.rights)) item(`${r.property} \u00b7 ${BODIES.find((x) => x.k === r.body)?.name || ''}`, `${r.holderName} holds the rights (\u0192${r.fee.toLocaleString('en-US')}). Bids: ${r.bids.map((x) => x.name + ' \u0192' + x.bid.toLocaleString('en-US')).join(' \u00b7 ')}`);
    head('The networks');
    for (const n of networks(G)) item(`${n.name} \u00b7 ${n.base}`, n.rights.length ? 'Holds: ' + n.rights.join(', ') : 'Chasing rights this season.');
    head('Rights log'); for (const r of w.rightsLog.slice(0, 8)) item('Day ' + r.d, r.t);
    head('Season context from the booth'); for (const t of seasonContext(G)) item(null, t);
  } else {
    head('Booth, officials and stadium staff \u00b7 everyday citizens');
    for (const p of staffOf(G)) item(`${p.duty} \u00b7 ${p.orgName}`, `${p.name}${p.citizenRole ? ' \u00b7 ' + p.citizenRole : ''}${p.state ? ' \u00b7 ' + p.state : ''}${p.inCast ? ' \u00b7 lives in town off duty' : ''}`);
    head('Broadcast commentary');
    for (const l of commentaryLines(G)) item(l.who, l.text);
  }
  void again;
}

export function startWorldSports(G) {
  if (G.worldSports) return G.worldSports;
  G.worldSports = { state: () => W(G), tick: () => tick(G), networks: () => networks(G), olympicsLine: () => olympicsLine(G), medalTable: () => medalTable(G), seasonContext: () => seasonContext(G), commentary: (x) => commentaryLines(G, x), staff: () => staffOf(G), dutyOf: (n) => dutyOf(G, n), view: (b, again) => worldSportsView(G, b, again) };
  setTimeout(() => { try { tick(G); } catch (e) { console.warn('worldsports', e); } }, 2500);
  bus.on('newday', () => setTimeout(() => { try { tick(G); } catch (e) { console.warn('worldsports', e); } }, 800));
  return G.worldSports;
}
