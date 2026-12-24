// The book: bets from your own purse on the League (and the Pong Classic), on the House vote and the election,
// and on where the exchange closes. The odds come from what is known now: the players' ratings and form, the
// count in the House, the polls, the prices. Stakes go to the bookmaker, who keeps them in the tills of the town's
// cafes and hotels; winnings are paid back out of them. Every bet is settled on the world clock: when the match
// reaches full time, when the roll is taken, when the exchange closes, when the election is counted.
import { el, clamp } from '../util.js';
import { pulse } from './pulse.js';

const fmt = (n) => '\u0192' + (Math.round(n * 10) / 10).toLocaleString('en-US');
const MARGIN = 0.07;   // the bookmaker's cut
export const oddsOf = (p) => +Math.max(1.01, 1 / clamp(p, 0.03, 0.97) / (1 + MARGIN)).toFixed(2);
const book = (G) => { const s = G.career.s; return (s.bets ||= { open: [], done: [], book: { held: 0, paid: 0, taken: 0 }, seq: 0 }); };

// ---- League odds: each player's rating (reach, speed, nerve, slips, wins and losses) and the side's form
function ratingOf(p, t) {
  if (p) return ((p.reach + p.speed + p.nerve) / 3 - (p.slip ?? 0.5) * 0.25) * 100 + ((p.w || 0) - (p.l || 0)) * 0.6;
  if (t) return 50 + ((t.w || 0) - (t.l || 0)) * 1.2;
  return 50;
}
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
    out.push({ kind: 'league', key: M.key, d: N.d, title: `${A.name} v ${B.name}`, sub: `${M.pa} v ${M.pb}${m >= M.at ? ' \u00b7 live' : ''}`, sides: [{ pick: 'a', name: A.name, p }, { pick: 'b', name: B.name, p: 1 - p }], live: m >= M.at });
  } else if (L.phase) {
    // before the round is drawn up at five: tonight's fixtures, from the sides' records
    const pairs = L.phase === 'season' ? L.fixtures[L.round] || [] : L.phase === 'semi' ? L.semi || [] : L.final ? [L.final] : [];
    for (const [a, b] of pairs) { const A = T[a], B = T[b]; if (!A || !B) continue; const p = winProb(ratingOf(null, A), ratingOf(null, B));
      out.push({ kind: 'league', key: `pong:${L.season}:${L.phase}:${L.round}:${a}:${b}`, d: s.day, title: `${A.name} v ${B.name}`, sub: 'tonight', sides: [{ pick: 'a', name: A.name, p }, { pick: 'b', name: B.name, p: 1 - p }] }); }
  }
  const C = L.classic;
  if (C && !C.done && C.d === s.day) {
    const AC = await import('./academies.js'), CT = AC.classicTeams(G, C.season), PA = pl(CT.college, C.pa), PB = pl(CT.naval, C.pb), p = winProb(ratingOf(PA), ratingOf(PB));
    out.unshift({ kind: 'classic', key: C.key, d: C.d, title: 'The Pong Classic: Military College v Naval Academy', sub: `${C.pa} v ${C.pb}${m >= C.at ? ' \u00b7 live' : ''}`, sides: [{ pick: 'a', name: CT.college.name, p }, { pick: 'b', name: CT.naval.name, p: 1 - p }], live: m >= C.at });
  }
  return out;
}

// the House vote on the bill before it, from the count as it stands
export function billMarket(G) {
  const s = G.career.s, b = s.bill; if (!b || s.whip?.result) return null;
  let c = null; try { c = G.career.house.count(); } catch (e) { return null; }
  if (!c) return null;
  const p = clamp((c.aye + c.und * 0.5) / Math.max(1, c.aye + c.no + c.und), 0.05, 0.95);
  return { kind: 'bill', key: `bill:${b.id ?? b.title}`, d: s.day, title: `The House vote on the ${b.title}`, sub: `count now ${c.aye} aye, ${c.no} no, ${c.und} undecided`, sides: [{ pick: 'pass', name: 'It passes', p }, { pick: 'fail', name: 'It fails', p: 1 - p }] };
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
  const odds = oddsOf(sd.p);
  s.cash = +((s.cash || 0) - stake).toFixed(1);
  B.book.held = +(B.book.held + stake).toFixed(1); B.book.taken = +(B.book.taken + stake).toFixed(1);
  const bet = { id: ++B.seq, kind: mk.kind, key: mk.key, d: mk.d, stock: mk.stock, px0: mk.px0, party: mk.party, title: mk.title, pick: side, pickName: sd.name, stake, odds, day: s.day };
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
  if (won === null) { s.cash = +((s.cash || 0) + bet.stake).toFixed(1); B.book.held -= bet.stake; bet.result = 'void, stake returned'; }
  else if (won) { const pay = +(bet.stake * bet.odds).toFixed(1); s.cash = +((s.cash || 0) + pay).toFixed(1); B.book.held -= bet.stake; B.book.paid = +(B.book.paid + pay).toFixed(1); circulate(G, -(pay - bet.stake)); bet.result = `won ${fmt(pay)}`; }
  else { B.book.held -= bet.stake; circulate(G, bet.stake); bet.result = 'lost'; }
  B.open = B.open.filter((x) => x !== bet); B.done.unshift(bet); if (B.done.length > 40) B.done.length = 40;
  G.career.log(`Settled: ${bet.pickName} (${bet.title}) \u2014 ${bet.result}.`, 'money');
  G.ui?.toast?.(`The book settles: ${bet.pickName}, ${bet.result}.`, won ? 'gold' : '', 5000);
}

// settle everything that has an outcome now
export function settleBets(G) {
  const s = G.career?.s; if (!s?.bets?.open?.length) return 0;
  const B = s.bets, L = s.league, P = pulse(G); let n = 0;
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
  B.book.held = +Math.max(0, B.book.held).toFixed(1);
  return n;
}

export function startBetting(G) {
  if (G._betting) return; G._betting = true;
  let t = 0;
  (G.tickers ||= []).push((dt) => { t += dt || 0; if (t < 2) return; t = 0; try { settleBets(G); } catch (e) { if (!G._betWarn) { G._betWarn = 1; console.warn('betting', e); } } });
}

// ---- the book on screen
export async function bettingSheet(G, tab = 'league') {
  const s = G.career.s, B = book(G);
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
        if (had) row.append(el('div', { style: { fontSize: '12.5px', marginTop: '4px' } }, `Your bet: ${fmt(had.stake)} on ${had.pickName} at ${had.odds.toFixed(2)}, to return ${fmt(had.stake * had.odds)}.`));
        else {
          const stake = el('input', { type: 'number', min: '1', step: '1', value: '10', style: { width: '70px', padding: '4px' } });
          const acts = el('div', { class: 'acts', style: { marginTop: '4px', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } }, stake);
          for (const sd of mk.sides) { const o = oddsOf(sd.p); acts.append(el('button', { class: 'btn small', disabled: mk.closed ? 'disabled' : null, onclick: () => { const r = placeBet(G, mk, sd.pick, stake.value); if (!r.ok) G.ui.toast(r.why); draw(); } }, `${sd.name} \u00b7 ${o.toFixed(2)}`)); }
          row.append(acts);
        }
        body.append(row);
      }
      if (B.open.length) { body.append(el('div', { class: 'kick', style: { marginTop: '12px' } }, 'Open bets')); for (const b of B.open) body.append(el('div', { style: { fontSize: '12.5px' } }, `${fmt(b.stake)} on ${b.pickName} \u00b7 ${b.title} \u00b7 ${b.odds.toFixed(2)}`)); }
      if (B.done.length) { body.append(el('div', { class: 'kick', style: { marginTop: '12px' } }, 'Settled')); for (const b of B.done.slice(0, 8)) body.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, `${b.pickName} \u00b7 ${b.title}: ${b.result}`)); }
    };
    doc.append(el('div', { class: 'kick' }, "The bookmaker's board"), el('h2', null, 'Bets'), el('p', { class: 'note' }, `From your own purse (${fmt(s.cash || 0)}). Odds follow the ratings, the count, the polls and the prices. Settled on the town clock when the result is in.`), body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
    await draw();
  });
}

// the book on the phone
export async function bettingView(G, b, redraw) {
  const s = G.career.s, B = book(G); settleBets(G);
  b.append(el('h3', null, 'The Book'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px' } }, 'Bets from your purse (' + fmt(s.cash || 0) + ') on the League and the Pong Classic, the House vote and the election, and the exchange. The odds follow the ratings, the count, the polls and the prices; bets settle on the town clock.'));
  b.append(el('div', { class: 'acts' }, ...[['league', 'League & Classic'], ['politics', 'Votes & election'], ['market', 'The exchange']].map(([k, t]) => el('button', { class: 'btn small', onclick: () => bettingSheet(G, k).then(() => redraw?.()) }, t))));
  if (B.open.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'Open bets')); for (const x of B.open) b.append(el('div', { style: { fontSize: '12.5px' } }, fmt(x.stake) + ' on ' + x.pickName + ' \u00b7 ' + x.title + ' \u00b7 ' + x.odds.toFixed(2))); }
  if (B.done.length) { b.append(el('div', { style: { margin: '12px 0 4px', fontWeight: 600 } }, 'Settled')); for (const x of B.done.slice(0, 10)) b.append(el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, x.pickName + ' \u00b7 ' + x.title + ': ' + x.result)); }
}
