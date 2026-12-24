// The book: bets from your own purse on the League (and the Pong Classic), on the House vote and the election,
// and on where the exchange closes. The odds come from what is known now: the players' ratings and form, the
// count in the House, the polls, the prices. Stakes go to the bookmaker, who keeps them in the tills of the town's
// cafes and hotels; winnings are paid back out of them. Every bet is settled on the world clock: when the match
// reaches full time, when the roll is taken, when the exchange closes, when the election is counted.
import { el, clamp, rng } from '../util.js';
import { pulse } from './pulse.js';

const fmt = (n) => '\u0192' + (Math.round(n * 10) / 10).toLocaleString('en-US');
const MARGIN = 0.07;   // the bookmaker's cut
export const oddsOf = (p) => +Math.max(1.01, 1 / clamp(p, 0.03, 0.97) / (1 + MARGIN)).toFixed(2);
const book = (G) => { const s = G.career.s; return (s.bets ||= { open: [], done: [], book: { held: 0, paid: 0, taken: 0 }, seq: 0 }); };

// ---- League odds: each player's rating (reach, speed, nerve, slips, wins and losses) and the side's form
// an athlete's trend in the market: rising and peak athletes are backed, slumping and fading ones are faded; the last
// match's gain or loss, and their recent form, shade it further
export const TREND_ADJ = { Rising: 2.5, Peak: 1, Steady: 0, Slumping: -2.5, Fading: -3.5 };
export function trendAdj(p) {
  if (!p) return 0;
  const f = (p.form || []).reduce((a, r) => a + (r === 'W' ? 1 : -1), 0);
  return (TREND_ADJ[p.trend] ?? 0) + Math.max(-1.5, Math.min(1.5, (p.lastGain || 0) * 3)) + f * 0.4;
}
function ratingOf(p, t) {
  if (p) return ((p.reach + p.speed + p.nerve) / 3 - (p.slip ?? 0.5) * 0.25) * 100 + ((p.w || 0) - (p.l || 0)) * 0.6 + Math.min(4, Math.log1p(p.xp || 0) * 0.55) + trendAdj(p);
  if (t) return 50 + ((t.w || 0) - (t.l || 0)) * 1.2;
  return 50;
}
// who is likely to start before the round is drawn: the owner's named starter, else the one whose turn it is
function likelyStarter(t, L) { const R = t.players || []; if (!R.length) return null; return R.find((p) => p.name === t.lineup) || R[((L.round || 0) + (L.season || 0) + t.id) % R.length]; }
export function winProb(ra, rb) { return 1 / (1 + Math.exp(-(ra - rb) / 7)); }

// the matches that can be bet on now: tonight's round before or while it is played, and the Classic
export async function leagueMarkets(G) {
  const PG = await import('./pong.js'), s = G.career.s, L = PG.lg(G), T = L.teams, out = [];
  const m = (((G.clock?.minute ?? s.minute ?? 720) % 1440) + 1440) % 1440;
  const N = L.tonight?.d === s.day ? L.tonight : null;
  const pl = (t, nm) => (t.players || []).find((p) => p.name === nm) || (t.players || [])[0] || null;
  if (N) for (const M of N.m) {
    if (M.done) continue;
    const A = T[M.a], B = T[M.b], PA = pl(A, M.pa), PB = pl(B, M.pb), p = winProb(ratingOf(PA, A), ratingOf(PB, B));
    out.push({ kind: 'league', sts: [A.st, B.st], owners: [A.owner, B.owner], trends: [PA?.trend || null, PB?.trend || null], key: M.key, d: N.d, title: `${A.name} v ${B.name}`, sub: `${M.pa} v ${M.pb}${m >= M.at ? ' \u00b7 live' : ''}`, sides: [{ pick: 'a', name: A.name, p }, { pick: 'b', name: B.name, p: 1 - p }], live: m >= M.at });
  } else if (L.phase) {
    // before the round is drawn up at five: tonight's fixtures, from the sides' records
    const pairs = L.phase === 'season' ? L.fixtures[L.round] || [] : L.phase === 'semi' ? L.semi || [] : L.final ? [L.final] : [];
    for (const [a, b] of pairs) { const A = T[a], B = T[b]; if (!A || !B) continue; const PA = likelyStarter(A, L), PB = likelyStarter(B, L), p = PA && PB ? winProb(ratingOf(PA, A), ratingOf(PB, B)) : winProb(ratingOf(null, A), ratingOf(null, B));
      out.push({ kind: 'league', sts: [A.st, B.st], owners: [A.owner, B.owner], trends: [PA?.trend || null, PB?.trend || null], key: `pong:${L.season}:${L.phase}:${L.round}:${a}:${b}`, d: s.day, title: `${A.name} v ${B.name}`, sub: 'tonight', sides: [{ pick: 'a', name: A.name, p }, { pick: 'b', name: B.name, p: 1 - p }] }); }
  }
  const C = L.classic;
  if (C && !C.done && C.d === s.day) {
    const AC = await import('./academies.js'), CT = AC.classicTeams(G, C.season), PA = pl(CT.college, C.pa), PB = pl(CT.naval, C.pb), p = winProb(ratingOf(PA), ratingOf(PB));
    out.unshift({ kind: 'classic', trends: [PA?.trend || null, PB?.trend || null], key: C.key, d: C.d, title: 'The Pong Classic: Military College v Naval Academy', sub: `${C.pa} v ${C.pb}${m >= C.at ? ' \u00b7 live' : ''}`, sides: [{ pick: 'a', name: CT.college.name, p }, { pick: 'b', name: CT.naval.name, p: 1 - p }], live: m >= C.at });
  }
  return out;
}

// the House vote on the bill before it, from the count as it stands
export function billMarket(G) {
  const s = G.career.s, b = s.bill; if (!b || s.whip?.result) return null;
  let c = null; try { c = G.career.house.count(); } catch (e) { return null; }
  if (!c) return null;
  const p = clamp((c.aye + c.und * 0.5) / Math.max(1, c.aye + c.no + c.und), 0.05, 0.95);
  return { kind: 'bill', party: b.party, sponsor: b.sponsor, key: `bill:${b.id ?? b.title}`, d: s.day, title: `The House vote on the ${b.title}`, sub: `count now ${c.aye} aye, ${c.no} no, ${c.und} undecided`, sides: [{ pick: 'pass', name: 'It passes', p }, { pick: 'fail', name: 'It fails', p: 1 - p }] };
}

// the election, from the polls
export async function electionMarket(G) {
  const s = G.career.s, E = s.election; if (!E || s.day > E.day) return null;
  let proj = null; try { proj = (await import('./careers.js')).projection(G); } catch (e) { proj = null; }
  const share = Number.isFinite(proj) ? proj : s.approval ?? 50;
  if (s.running) { const p = clamp(share / 100, 0.05, 0.95); return { kind: 'election', key: `election:${E.day}:you`, d: E.day, title: `The election, day ${E.day}: your race`, sub: `the polls give you ${Math.round(share)}%`, sides: [{ pick: 'win', name: 'You win', p }, { pick: 'lose', name: 'You lose', p: 1 - p }] }; }
  const p = clamp(0.5 + ((s.approval ?? 50) - 50) / 100, 0.1, 0.9), party = G.seed?.parties?.[G.seed?.you?.party]?.name || 'Your party';
  return { kind: 'election', key: `election:${E.day}:party`, d: E.day, party: G.seed?.you?.party, title: `The election, day ${E.day}: who wins the House`, sub: `approval ${Math.round(s.approval ?? 50)}`, sides: [{ pick: 'win', name: `${party} wins the most seats`, p }, { pick: 'lose', name: `${party} does not`, p: 1 - p }] };
}

// the exchange: will a stock close today above where it stands now
export async function marketMarkets(G) {
  const MK = await import('./market.js'), s = G.career.s, m = MK.tickMarket(G), P = pulse(G), out = [];
  const hr = P.minute / 60;
  for (const meta of (G.seed?.market?.stocks || []).slice(0, 6)) {
    const st = m.stocks[meta.k]; if (!st || st.gone) continue;
    const series = st.day?.length > 2 ? st.day : st.series?.length > 2 ? st.series : [st.px];
    const rets = series.slice(1).map((x, i) => (x - series[i]) / series[i]);
    const vol = rets.length ? Math.sqrt(rets.reduce((a, x) => a + x * x, 0) / rets.length) : 0.01;
    const drift = rets.length ? rets.reduce((a, x) => a + x, 0) / rets.length : 0;
    const left = clamp(17 - hr, 0.5, 8);
    const z = (drift * left) / Math.max(0.002, vol * Math.sqrt(left));
    const p = clamp(1 / (1 + Math.exp(-1.6 * z)), 0.12, 0.88);
    out.push({ kind: 'market', key: `mkt:${meta.k}:${s.day}`, d: s.day, stock: meta.k, px0: st.px, title: `${meta.t || meta.k} at the close today`, sub: `now ${st.px}${hr >= 17 ? ' \u00b7 closed' : ''}`, closed: hr >= 17, sides: [{ pick: 'up', name: 'Closes higher', p }, { pick: 'down', name: 'Closes lower or level', p: 1 - p }] });
  }
  return out;
}

// place a bet: the stake leaves your purse and is held by the book
export function placeBet(G, mk, side, stake) {
  const s = G.career.s, B = book(G);
  stake = +(+stake || 0).toFixed(1);
  if (!(stake > 0)) return { ok: false, why: 'Name a stake.' };
  if (stake > (s.cash || 0)) return { ok: false, why: 'Your purse does not cover that stake.' };
  if (mk.closed) return { ok: false, why: 'That market is closed for today.' };
  const sd = mk.sides.find((x) => x.pick === side); if (!sd) return { ok: false, why: 'Pick a side.' };
  if (B.open.some((b) => b.key === mk.key)) return { ok: false, why: 'You already have a bet on that.' };
  const P = poolFor(G, mk);
  const odds = poolOdds(P, side, sd.p);
  s.cash = +((s.cash || 0) - stake).toFixed(1);
  const before = impliedOf(P, side, sd.p);
  P.pv[side] = +((P.pv[side] || 0) + stake).toFixed(1); P.pn = (P.pn || 0) + 1;
  P.pb = P.pb || []; if (!P.pb.some((x) => x.pick === side)) P.pb.push({ pick: side, stake, odds });
  const after = impliedOf(P, side, sd.p);
  note(G, P, mk, `A large stake from the floor: ${fmt(stake)} on ${sd.name}. The line moves ${fmtMove(after - before)}.`, stake >= 250 || Math.abs(after - before) >= 0.04);
  B.book.held = +(B.book.held + stake).toFixed(1); B.book.taken = +(B.book.taken + stake).toFixed(1);
  const bet = { id: ++B.seq, kind: mk.kind, key: mk.key, d: mk.d, stock: mk.stock, px0: mk.px0, party: mk.party, title: mk.title, pick: side, pickName: sd.name, stake, odds, pool: 1, day: s.day };
  B.open.push(bet);
  G.career.log(`Bet ${fmt(stake)} on ${sd.name} (${mk.title}) at ${odds.toFixed(2)}.`, 'money');
  return { ok: true, bet };
}

// the bookmaker's money moves through the town: winnings come out of the tills of the cafes and hotels, losing
// stakes end up in them. If you own one of those, it shows in your till.
function circulate(G, amount) {
  const shops = Object.values(G.career.s.biz?.shops || {}).filter((sh) => /cafe|hotel|kiosk/.test(sh.kind || ''));
  if (!shops.length || !amount) return;
  const each = amount / shops.length; for (const sh of shops) sh.till = +((sh.till || 0) + each).toFixed(1);
}

function settle(G, bet, won) {
  const s = G.career.s, B = book(G);
  bet.won = won;
  const pooled = !!(bet.pool && B.pools?.[bet.key]);
  if (pooled && !B.pools[bet.key].settled) settlePool(G, bet.key, won === null ? null : won ? bet.pick : (B.pools[bet.key].sides.find((x) => x !== bet.pick) ?? null), [bet]);
  else if (pooled) { bet.result = bet.result || (won === null ? 'void, stake returned' : won ? 'won' : 'lost'); }
  else if (won === null) { s.cash = +((s.cash || 0) + bet.stake).toFixed(1); B.book.held -= bet.stake; bet.result = 'void, stake returned'; }
  else if (won) { const pay = +(bet.stake * bet.odds).toFixed(1); s.cash = +((s.cash || 0) + pay).toFixed(1); B.book.held -= bet.stake; B.book.paid = +(B.book.paid + pay).toFixed(1); circulate(G, -(pay - bet.stake)); bet.result = `won ${fmt(pay)}`; }
  else { B.book.held -= bet.stake; circulate(G, bet.stake); bet.result = 'lost'; }
  B.open = B.open.filter((x) => x !== bet); B.done.unshift(bet); if (B.done.length > 40) B.done.length = 40;
  G.career.log(`Settled: ${bet.pickName} (${bet.title}) \u2014 ${bet.result}.`, 'money');
  G.ui?.toast?.(`The book settles: ${bet.pickName}, ${bet.result}.`, won ? 'gold' : '', 5000);
}

// settle everything that has an outcome now
export function settleBets(G) {
  const s = G.career?.s; if (!s) return 0;
  try { npcTick(G); } catch (e) { if (!G._betWarn2) { G._betWarn2 = 1; console.warn('npc betting', e); } }
  const B = book(G); if (!B.open.length && !Object.keys(B.pools || {}).length) return 0;
  const L = s.league, P = pulse(G); let n = 0;
  // remember the House result while it is on the record: the night clears it
  if (s.whip?.result && s.bill) B.lastVote = { key: `bill:${s.bill.id ?? s.bill.title}`, passed: !!s.whip.result.passed, day: s.day };
  for (const bet of B.open.slice()) {
    if (bet.kind === 'league' || bet.kind === 'classic') {
      let sc = null, dd = false;
      if (bet.kind === 'classic') { const C = L?.classic; if (C && C.key === bet.key && C.done && C.out) sc = C.out.sc; else if (s.day > bet.d) dd = true; }
      else { const r = (L?.results || []).find((x) => x.key === bet.key); if (r) sc = r.sc; else if (s.day > bet.d + 1) dd = true; }
      if (sc) { settle(G, bet, (sc[0] > sc[1] ? 'a' : 'b') === bet.pick); n++; }
      else if (dd) { settle(G, bet, null); n++; }
    } else if (bet.kind === 'bill') {
      const lv = B.lastVote;
      if (lv && lv.key === bet.key) { settle(G, bet, lv.passed === (bet.pick === 'pass')); n++; }
      else if (s.day > bet.d + 1 || (s.bill && `bill:${s.bill.id ?? s.bill.title}` !== bet.key && s.day > bet.d)) { settle(G, bet, null); n++; }
    } else if (bet.kind === 'market') {
      if (s.day > bet.d || (s.day === bet.d && P.minute >= 17 * 60)) {
        const st = s.mkt?.stocks?.[bet.stock];
        if (!st) { settle(G, bet, null); n++; continue; }
        settle(G, bet, (st.px > bet.px0) === (bet.pick === 'up')); n++;
      }
    } else if (bet.kind === 'election') {
      const r = (s.races || []).find((x) => x.d >= bet.d);
      if (r && s.day >= bet.d) {
        let won;
        if (/:you$/.test(bet.key)) won = !!r.won;
        else { const rows = (s.raceBook || []).filter((x) => x.d === r.d && x.k === 'house'), cnt = {}; for (const x of rows) cnt[x.p] = (cnt[x.p] || 0) + 1; const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]); won = rows.length ? !!(top[0] && top[0][0] === bet.party && (!top[1] || top[1][1] < top[0][1])) : (s.approval ?? 50) >= 50; }
        settle(G, bet, won === (bet.pick === 'win')); n++;
      }
    }
  }
  n += settleNpcPools(G);
  B.book.held = +Math.max(0, B.book.held).toFixed(1);
  return n;
}

export function startBetting(G) {
  if (G._betting) return; G._betting = true;
  let t = 0;
  (G.tickers ||= []).push((dt) => { t += dt || 0; if (t < 2) return; t = 0; try { settleBets(G); } catch (e) { if (!G._betWarn) { G._betWarn = 1; console.warn('betting', e); } } });
}


// ======================= The collective book =======================
// Everyone in the republic bets: members of the House, senators, townsfolk and merchants, the press, envoys, the
// owners and players of the League. Each has a purse of their own, seeded from their station, and backs what their
// own judgement favours: their state, their side, their party, the form, the count, the polls, the prices, and the
// value in the line. Every stake, theirs and the player's alike, goes into one pool per market. The pool sets the
// price: a side's implied chance is its share of the pool, the bookmaker's seed money weighted by the opening line
// included. When the result is in, the winners share the whole pool, less the bookmaker's cut, in proportion to
// their stakes. Nobody is the market on their own.
const LIQ = 1500;          // the bookmaker's seed money in each pool, split by the opening line
const MAX_BETTORS = 140;   // purses kept in the save
const fmtMove = (x) => (x >= 0 ? '+' : '\u2212') + Math.abs(x).toFixed(2);
const r1 = (n) => +(+n || 0).toFixed(1);

export function bettors(G) {
  const s = G.career.s, me = G.seed?.you?.name, out = new Map();
  const add = (name, role, o = {}) => { if (!name || name === me || /^the .* trust$/i.test(name) || out.has(name)) return; out.set(name, { name, role, state: o.state, party: o.party, wealth: o.wealth }); };
  for (const p of G.seed?.people || []) {
    if (p.kind === 'you') continue;
    const role = p.kind === 'member' ? (/senator/i.test(p.role || '') ? 'senator' : 'member') : p.kind === 'envoy' ? 'envoy' : p.kind === 'press' ? 'press' : /senator/i.test(p.role || '') ? 'senator' : /merchant|bank|owner|trader|broker/i.test(p.role || '') ? 'merchant' : 'citizen';
    add(p.name, role, { state: p.state, party: p.party, wealth: p.influence });
  }
  for (const t of s.league?.teams || []) {
    add(t.owner, 'owner', { state: t.st, wealth: t.purse });
    for (const sh of Object.keys(t.shares || {})) add(sh, 'owner', { state: t.st });
    for (const p of t.players || []) add(p.name, 'athlete', { state: t.st, wealth: 2000 + ((p.w || 0) * 300) });
  }
  for (const [nm, party] of Object.entries(s.folk?.lean || {})) add(nm, 'citizen', { party });
  for (const f of Object.values(s.town?.firms || {})) add(f.owner, 'merchant');
  for (const e of Object.values(s.envoys || {})) { add(e?.name, 'envoy'); add(e?.attache, 'envoy'); }
  return [...out.values()].slice(0, MAX_BETTORS);
}
const BASE = { member: 900, senator: 1400, merchant: 1100, owner: 1600, athlete: 700, envoy: 1000, press: 500, citizen: 260 };
function seedPurse(b, r) { const base = BASE[b.role] || 300, w = Number.isFinite(b.wealth) ? clamp(b.wealth / (b.role === 'owner' ? 20000 : 60), 0, 1.5) : r() * 0.8; return Math.round(base * (0.55 + r() * 0.5 + w * 0.4)); }

// purses: [money now, seed money]; topped up toward the seed once a day, never past twice it
export function pursesOf(G) {
  const s = G.career.s, B = book(G), P = (B.purses ||= {});
  const list = bettors(G);
  for (const b of list) if (!P[b.name]) { const v = seedPurse(b, rng('purse:' + b.name)); P[b.name] = [v, v]; }
  const names = Object.keys(P);
  if (names.length > MAX_BETTORS) { names.sort((a, b) => P[a][0] - P[b][0]); for (const n of names.slice(0, names.length - MAX_BETTORS)) delete P[n]; }
  if (B.purseDay !== s.day) { B.purseDay = s.day; for (const v of Object.values(P)) if (v[0] < v[1] * 2) v[0] = r1(Math.min(v[1] * 2, v[0] + v[1] * 0.08)); }
  return { P, list };
}

// ---- pools
function poolFor(G, mk) {
  const B = book(G), pools = (B.pools ||= {});
  let P = pools[mk.key];
  if (!P) {
    P = pools[mk.key] = { kind: mk.kind, d: mk.d, title: mk.title, sides: mk.sides.map((x) => x.pick), names: Object.fromEntries(mk.sides.map((x) => [x.pick, x.name])), p0: Object.fromEntries(mk.sides.map((x) => [x.pick, +x.p.toFixed(4)])), nv: {}, nn: 0, pv: {}, pn: 0, nb: {}, slot: -1, sts: mk.sts, owners: mk.owners, party: mk.party, stock: mk.stock, px0: mk.px0 };
  } else if (!P.settled) { P.pf = Object.fromEntries(mk.sides.map((x) => [x.pick, +x.p.toFixed(4)])); if (mk.sts) P.sts = mk.sts; }
  return P;
}
const volOf = (P, side) => (P.nv?.[side] || 0) + (P.pv?.[side] || 0);
export const poolTotal = (P) => P.sides.reduce((a, x) => a + volOf(P, x), 0);
export function impliedOf(P, side, pFund) {
  const pf = Number.isFinite(pFund) ? pFund : P.pf?.[side] ?? P.p0?.[side] ?? 0.5;
  let tot = LIQ; for (const x of P.sides) tot += volOf(P, x);
  return clamp((LIQ * pf + volOf(P, side)) / tot, 0.03, 0.97);
}
// the decimal price on offer: what a stake on this side would be paid per florin if the pool closed now
export function poolOdds(P, side, pFund) {
  let tot = LIQ; for (const x of P.sides) tot += volOf(P, x);
  return +Math.max(1.01, (1 - MARGIN) / impliedOf(P, side, pFund)).toFixed(2);
}
export const americanOf = (o) => o >= 2 ? '+' + Math.round((o - 1) * 100) : String(-Math.round(100 / Math.max(0.01, o - 1)));
function bettorsOf(P) { return (P.nn || 0) + (P.pn || 0); }
export function poolLine(P) {
  const parts = P.sides.map((x) => `${P.names?.[x] || x} ${Math.round(impliedOf(P, x) * 100)}% (${poolOdds(P, x).toFixed(2)})`);
  const a = P.sides[0], mv = impliedOf(P, a) - (P.p0?.[a] ?? 0.5);
  return `Pool ${fmt(LIQ + poolTotal(P))} \u00b7 ${bettorsOf(P)} bettors \u00b7 ${parts.join(' / ')}${Math.abs(mv) >= 0.005 ? ` \u00b7 line moved ${fmtMove(mv)} on ${P.names?.[a] || a}` : ''}`;
}
// the wire is the news: it speaks of the Member in the third person, and in whole guilders
function onWire(G, t) {
  const nm = G.seed?.you?.name || 'the Member';
  return String(t).replace(/\byour race\b/g, `${nm}\u2019s race`).replace(/\bYou win\b/g, `${nm} wins`).replace(/\bYou lose\b/g, `${nm} loses`).replace(/\bthe polls give you\b/g, `the polls give ${nm}`)
    .replace(/\u0192([\d,]+(?:\.\d+)?)/g, (m, n) => '\u0192' + Math.round(+n.replace(/,/g, '')).toLocaleString('en-US'));
}
function note(G, P, mk, text, big) {
  const s = G.career.s, B = book(G);
  (B.tape ||= []).unshift({ d: s.day, t: `${mk?.title || P.title}: ${text}` }); if (B.tape.length > 30) B.tape.length = 30;
  if (big) { try { G.career.wire?.(onWire(G, `The book: ${mk?.title || P.title}. ${text}`), 'The Exchange Circular'); } catch (e) { } }
}
function tapeEl(G) {
  const B = book(G), box = el('div');
  if (B.tape?.length) { box.append(el('div', { class: 'kick', style: { marginTop: '12px' } }, "The book's tape")); for (const t of B.tape.slice(0, 8)) box.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, `Day ${t.d} \u00b7 ${t.t}`)); }
  return box;
}

// ---- every market open now
export async function openMarkets(G) {
  const out = [];
  try { out.push(...await leagueMarkets(G)); } catch (e) { }
  try { const b = billMarket(G); if (b) out.push(b); } catch (e) { }
  try { const e = await electionMarket(G); if (e) out.push(e); } catch (e) { }
  try { out.push(...(await marketMarkets(G)).filter((m) => !m.closed)); } catch (e) { }
  return out;
}

// ---- an NPC's own judgement of a side
function judge(G, b, mk, side, r) {
  const s = G.career.s, i = mk.sides.findIndex((x) => x.pick === side), sd = mk.sides[i];
  let q = sd.p;
  const mine = G.seed?.you?.party;
  if (mk.kind === 'league' || mk.kind === 'classic') {
    const st = mk.sts?.[i], other = mk.sts?.[1 - i];
    if (b.state && st && b.state === st) q += 0.12;
    if (b.state && other && b.state === other) q -= 0.12;
    if (mk.owners?.[i] === b.name) q += 0.15;
    if (mk.kind === 'classic') q += (b.role === 'member' || b.role === 'senator' ? 0.03 : 0) * (i === 0 ? 1 : -1);
    // sharp eyes read the athletes' trajectories: they back rising and peak players and fade slumping and fading ones;
    // merchants, owners and athletes read it closely, others follow a little
    if (mk.trends) {
      const sharp = b.role === 'merchant' || b.role === 'owner' || b.role === 'athlete' ? 1 : 0.45;
      const tv = (tr) => tr === 'Rising' ? 1 : tr === 'Peak' ? 0.5 : tr === 'Slumping' ? -1 : tr === 'Fading' ? -1.2 : 0;
      q += (tv(mk.trends[i]) - tv(mk.trends[1 - i])) * 0.035 * sharp;
    }
  } else if (mk.kind === 'bill') {
    const sponsorParty = mk.party;
    if (b.party && sponsorParty) q += (side === 'pass' ? 1 : -1) * (b.party === sponsorParty ? 0.08 : b.party === 'IND' ? 0 : -0.05);
    if (b.role === 'member' || b.role === 'senator') q += (side === 'pass' ? 1 : -1) * (sd.p - 0.5) * 0.3;   // members read the count closely
  } else if (mk.kind === 'election') {
    const lean = b.party;
    if (lean) { const forSide = /:you$/.test(mk.key) ? lean === mine : lean === mk.party; q += (side === 'win' ? 1 : -1) * (forSide ? 0.1 : lean === 'IND' ? 0 : -0.08); }
  } else if (mk.kind === 'market') {
    const momo = rng('style:' + b.name)() < 0.6;
    q += (side === 'up' ? 1 : -1) * (momo ? 0.04 : -0.04) * (sd.p >= 0.5 ? 1 : -1);
  }
  q += (r() - 0.5) * 0.16;   // their own read, and their hunches
  return clamp(q, 0.03, 0.97);
}

// ---- the rounds: once an hour of the town clock, each open market draws its bettors
let ticking = false;
export function npcTick(G, force = false) {
  const s = G.career?.s; if (!s || ticking) return Promise.resolve(0);
  const B = book(G), slot = s.day * 24 + Math.floor(pulse(G).minute / 60);
  if (!force && B.slot === slot) return Promise.resolve(0);
  B.slot = slot; ticking = true;
  return openMarkets(G).then((list) => { let n = 0; for (const mk of list) n += npcRound(G, mk, slot); prunePools(G); return n; }).finally(() => { ticking = false; });
}
export function npcRound(G, mk, slot) {
  const s = G.career.s, B = book(G), P = poolFor(G, mk);
  if (P.settled || mk.closed || P.slot === slot) return 0;
  P.slot = slot;
  const { P: purses, list } = pursesOf(G);
  const a = mk.sides[0].pick, before = impliedOf(P, a);
  let placed = 0, heavy = {}, big = null;
  for (const b of list) {
    const purse = purses[b.name]; if (!purse || purse[0] < 5) continue;
    if (P.nb[b.name]) continue;   // one stake each on a market
    const r = rng(`bet:${b.name}:${mk.key}:${slot}`);
    const keen = { member: 0.34, senator: 0.34, owner: 0.4, athlete: 0.3, merchant: 0.3, envoy: 0.22, press: 0.22, citizen: 0.2 }[b.role] || 0.2;
    if (r() > keen) continue;
    let best = null;
    for (const sd of mk.sides) {
      const q = judge(G, b, mk, sd.pick, r), price = poolOdds(P, sd.pick, sd.p), ev = q * price - 1;
      if (!best || ev > best.ev) best = { pick: sd.pick, name: sd.name, q, ev };
    }
    if (best.ev < 0.02) continue;   // no value, no bet
    const frac = clamp(0.02 + best.ev * 0.12, 0.02, 0.12) * (0.6 + r() * 0.8);
    const stake = r1(Math.min(purse[0] * frac, purse[0] - 1));
    if (stake < 1) continue;
    purse[0] = r1(purse[0] - stake);
    P.nv[best.pick] = r1((P.nv[best.pick] || 0) + stake); P.nn = (P.nn || 0) + 1;
    P.nb[b.name] = [best.pick, stake];
    B.book.held = r1(B.book.held + stake); B.book.taken = r1(B.book.taken + stake);
    placed++; heavy[best.pick] = (heavy[best.pick] || 0) + stake;
    if (!big || stake > big.stake) big = { who: b.name, stake, name: best.name };
  }
  if (placed) {
    const after = impliedOf(P, a), mv = after - before;
    const top = Object.entries(heavy).sort((x, y) => y[1] - x[1])[0];
    const where = mk.sts && top ? mk.sts[mk.sides.findIndex((x) => x.pick === top[0])] : null;
    const text = `${placed} ${placed === 1 ? 'bettor' : 'bettors'} put ${fmt(Object.values(heavy).reduce((x, y) => x + y, 0))} on. Pool ${fmt(LIQ + poolTotal(P))} \u00b7 ${bettorsOf(P)} bettors${Math.abs(mv) >= 0.005 ? ` \u00b7 line moved ${fmtMove(mv)} on ${P.names[a]}${where && ((mv > 0) === (top[0] === a)) ? ' on heavy ' + where + ' action' : ''}` : ''}.`;
    note(G, P, mk, text, Math.abs(mv) >= 0.06);
  }
  return placed;
}

// ---- settlement from the pool
// winner: the winning pick, or null to void (stakes returned)
function settlePool(G, key, winner, playerBets) {
  const s = G.career.s, B = book(G), P = B.pools?.[key]; if (!P || P.settled) return null;
  P.settled = 1;
  const total = poolTotal(P);
  const res = { key, winner, total, paidNpc: 0, lostNpc: 0, winners: 0 };
  const share = winner ? (LIQ * (P.p0?.[winner] ?? 0.5) + volOf(P, winner)) : 0;
  const per = winner && share > 0 ? (LIQ + total) * (1 - MARGIN) / share : 0;   // paid per florin staked on the winner
  const { P: purses } = pursesOf(G);
  let bestWin = null;
  for (const [nm, [pick, stake]] of Object.entries(P.nb || {})) {
    const pu = (purses[nm] ||= [0, BASE.citizen]);
    if (winner === null) { pu[0] = r1(pu[0] + stake); B.book.held = r1(B.book.held - stake); }
    else if (pick === winner) { const pay = r1(stake * per); pu[0] = r1(pu[0] + pay); B.book.held = r1(B.book.held - stake); B.book.paid = r1(B.book.paid + pay); res.paidNpc += pay; res.winners++; if (!bestWin || pay > bestWin.pay) bestWin = { nm, pay, stake }; }
    else res.lostNpc += stake;
  }
  for (const bet of playerBets || []) {
    if (winner === null) { s.cash = r1((s.cash || 0) + bet.stake); B.book.held -= bet.stake; bet.result = 'void, stake returned'; }
    else if (bet.pick === winner) { const pay = r1(bet.stake * per); s.cash = r1((s.cash || 0) + pay); B.book.held -= bet.stake; B.book.paid = r1(B.book.paid + pay); circulate(G, -(pay - bet.stake)); bet.result = `won ${fmt(pay)} from the pool (paid ${per.toFixed(2)} per florin)`; bet.payout = pay; }
    else { B.book.held -= bet.stake; circulate(G, bet.stake); bet.result = 'lost'; }
  }
  if (winner !== null) {
    // what the pool took in, less what it paid the real winners, passes through the town's tills
    let paidAll = 0; for (const bet of playerBets || []) if (bet.pick === winner) paidAll += bet.payout || 0;
    circulate(G, total - res.paidNpc - paidAll);
    const wn = P.names?.[winner] || winner;
    const text = `settled: ${wn}. Pool ${fmt(total)} from ${bettorsOf(P)} bettors, paid ${per.toFixed(2)} per florin${bestWin ? `. ${bestWin.nm} takes ${fmt(bestWin.pay)}` : ''}.`;
    note(G, P, null, text, bestWin && bestWin.pay >= 1500);
  } else note(G, P, null, 'void, stakes returned.', false);
  P.nb = {}; P.pb = []; P.settledDay = s.day;
  res.per = per; res.bestWin = bestWin;
  return res;
}

// the outcome of a pool's market, read the same way the player's bets are read
function outcomeOf(G, P, key) {
  const s = G.career.s, L = s.league, Pu = pulse(G);
  if (P.kind === 'league' || P.kind === 'classic') {
    let sc = null, dd = false;
    if (P.kind === 'classic') { const C = L?.classic; if (C && C.key === key && C.done && C.out) sc = C.out.sc; else if (s.day > P.d) dd = true; }
    else { const r = (L?.results || []).find((x) => x.key === key); if (r) sc = r.sc; else if (s.day > P.d + 1) dd = true; }
    if (sc) return sc[0] > sc[1] ? 'a' : 'b';
    return dd ? null : undefined;
  }
  if (P.kind === 'bill') {
    const lv = s.bets?.lastVote;
    if (lv && lv.key === key) return lv.passed ? 'pass' : 'fail';
    if (s.day > P.d + 1 || (s.bill && `bill:${s.bill.id ?? s.bill.title}` !== key && s.day > P.d)) return null;
    return undefined;
  }
  if (P.kind === 'market') {
    if (s.day > P.d || (s.day === P.d && Pu.minute >= 17 * 60)) { const st = s.mkt?.stocks?.[P.stock]; if (!st) return null; return st.px > P.px0 ? 'up' : 'down'; }
    return undefined;
  }
  if (P.kind === 'election') {
    const r = (s.races || []).find((x) => x.d >= P.d);
    if (r && s.day >= P.d) {
      let won;
      if (/:you$/.test(key)) won = !!r.won;
      else { const rows = (s.raceBook || []).filter((x) => x.d === r.d && x.k === 'house'), cnt = {}; for (const x of rows) cnt[x.p] = (cnt[x.p] || 0) + 1; const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]); won = rows.length ? !!(top[0] && top[0][0] === P.party && (!top[1] || top[1][1] < top[0][1])) : (s.approval ?? 50) >= 50; }
      return won ? 'win' : 'lose';
    }
    if (s.day > P.d + 2) return null;
    return undefined;
  }
  return s.day > P.d + 2 ? null : undefined;
}
function settleNpcPools(G) {
  const s = G.career.s, B = s.bets; if (!B?.pools) return 0;
  if (s.whip?.result && s.bill) B.lastVote = { key: `bill:${s.bill.id ?? s.bill.title}`, passed: !!s.whip.result.passed, day: s.day };
  let n = 0;
  for (const [key, P] of Object.entries(B.pools)) {
    if (P.settled) continue;
    if (B.open.some((b) => b.key === key && b.pool)) continue;   // settled together with the player's bet
    const o = outcomeOf(G, P, key); if (o === undefined) continue;
    const mine = B.open.filter((b) => b.key === key);
    const r = settlePool(G, key, o, mine);
    for (const bet of mine) { if (!bet.pool) continue; bet.won = o === null ? null : bet.pick === o; B.open = B.open.filter((x) => x !== bet); B.done.unshift(bet); if (B.done.length > 40) B.done.length = 40; }
    if (r) n++;
  }
  return n;
}
function prunePools(G) {
  const s = G.career.s, B = s.bets; if (!B?.pools) return;
  for (const [k, P] of Object.entries(B.pools)) if (P.settled && s.day > (P.settledDay ?? P.d) + 1 && !B.open.some((b) => b.key === k)) delete B.pools[k];
  const open = Object.keys(B.pools); if (open.length > 40) for (const k of open.slice(0, open.length - 40)) if (B.pools[k].settled) delete B.pools[k];
}

// ---- the book on screen
export async function bettingSheet(G, tab = 'league') {
  const s = G.career.s, B = book(G);
  try { await npcTick(G); } catch (e) { }
  settleBets(G);
  return G.ui.sheet(async (doc, done) => {
    const body = el('div');
    const draw = async () => {
      body.replaceChildren();
      const tabs = el('div', { class: 'acts' }, ...[['league', 'The League'], ['politics', 'Votes & election'], ['market', 'The exchange']].map(([k, t]) => el('button', { class: 'btn small' + (tab === k ? ' primary' : ''), onclick: () => { tab = k; draw(); } }, t)));
      body.append(tabs);
      let list = [];
      if (tab === 'league') list = await leagueMarkets(G);
      else if (tab === 'politics') list = [billMarket(G), await electionMarket(G)].filter(Boolean);
      else list = await marketMarkets(G);
      if (!list.length) body.append(el('p', { class: 'note' }, tab === 'league' ? 'Nothing to bet on in the League just now. The round is drawn up each evening.' : 'No open market here today.'));
      for (const mk of list) {
        const row = el('div', { style: { padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } }, el('div', { style: { fontWeight: 600 } }, mk.title), el('div', { style: { fontSize: '12px', opacity: 0.75 } }, mk.sub || ''));
        const had = B.open.find((b) => b.key === mk.key);
        const PP = poolFor(G, mk);
        row.append(el('div', { style: { fontSize: '12px', opacity: 0.8, marginTop: '2px' } }, poolLine(PP)));
        if (had) row.append(el('div', { style: { fontSize: '12.5px', marginTop: '4px' } }, had.pool ? `Your bet: ${fmt(had.stake)} on ${had.pickName} at ${had.odds.toFixed(2)}. The pool pays out at the close: about ${fmt(had.stake * poolOdds(PP, had.pick, mk.sides.find((x) => x.pick === had.pick)?.p ?? 0.5))} at the price now.` : `Your bet: ${fmt(had.stake)} on ${had.pickName} at ${had.odds.toFixed(2)}, to return ${fmt(had.stake * had.odds)}.`));
        else {
          const stake = el('input', { type: 'number', min: '1', step: '1', value: '10', style: { width: '70px', padding: '4px' } });
          const acts = el('div', { class: 'acts', style: { marginTop: '4px', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } }, stake);
          for (const sd of mk.sides) { const o = poolOdds(PP, sd.pick, sd.p); acts.append(el('button', { class: 'btn small', disabled: mk.closed ? 'disabled' : null, onclick: () => { const r = placeBet(G, mk, sd.pick, stake.value); if (!r.ok) G.ui.toast(r.why); draw(); } }, `${sd.name} \u00b7 ${o.toFixed(2)}`)); }
          row.append(acts);
        }
        body.append(row);
      }
      if (B.open.length) { body.append(el('div', { class: 'kick', style: { marginTop: '12px' } }, 'Open bets')); for (const b of B.open) body.append(el('div', { style: { fontSize: '12.5px' } }, `${fmt(b.stake)} on ${b.pickName} \u00b7 ${b.title} \u00b7 ${b.odds.toFixed(2)}`)); }
      if (B.done.length) { body.append(el('div', { class: 'kick', style: { marginTop: '12px' } }, 'Settled')); for (const b of B.done.slice(0, 8)) body.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, `${b.pickName} \u00b7 ${b.title}: ${b.result}`)); }
    };
    doc.append(el('div', { class: 'kick' }, "The bookmaker's board"), el('h2', null, 'Bets'), el('p', { class: 'note' }, `From your own purse (${fmt(s.cash || 0)}). The odds open from the ratings, the count, the polls and the prices, and then move with every stake in the pool: the townsfolk, the members, the owners and the players of the League bet from their own purses, and so do you. Winners share the pool. Settled on the town clock when the result is in.`), body, tapeEl(G), el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
    await draw();
  });
}

// the book on the phone
export async function bettingView(G, b, redraw) {
  const s = G.career.s, B = book(G); try { await npcTick(G); } catch (e) { } settleBets(G);
  b.append(el('h3', null, 'The Book'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px' } }, 'Bets from your purse (' + fmt(s.cash || 0) + ') on the League and the Pong Classic, the House vote and the election, and the exchange. The odds open from the ratings, the count, the polls and the prices, and move with every stake in the pool: everyone in the republic bets from their own purse, and winners share the pool. Bets settle on the town clock.'));
  b.append(el('div', { class: 'acts' }, ...[['league', 'League & Classic'], ['politics', 'Votes & election'], ['market', 'The exchange']].map(([k, t]) => el('button', { class: 'btn small', onclick: () => bettingSheet(G, k).then(() => redraw?.()) }, t))));
  if (B.open.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'Open bets')); for (const x of B.open) b.append(el('div', { style: { fontSize: '12.5px' } }, fmt(x.stake) + ' on ' + x.pickName + ' \u00b7 ' + x.title + ' \u00b7 ' + x.odds.toFixed(2))); }
  const pools = Object.entries(B.pools || {}).filter(([, P]) => !P.settled);
  if (pools.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'The pools')); for (const [, P] of pools.slice(0, 8)) b.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, P.title + ' \u00b7 ' + poolLine(P))); }
  if (B.tape?.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'On the book\u2019s tape')); for (const t of B.tape.slice(0, 6)) b.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, 'Day ' + t.d + ' \u00b7 ' + t.t)); }
  if (B.done.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'Settled')); for (const x of B.done.slice(0, 10)) b.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, x.pickName + ' \u00b7 ' + x.title + ': ' + x.result)); }
}
