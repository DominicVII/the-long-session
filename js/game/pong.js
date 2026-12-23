// The League: the Republic's game. Two paddles, a ball, first to eleven. Every state fields a side, and the season is a
// round of matches every evening, then a playoff and a final. Nothing is scripted: each match is played out by two
// paddles, each moved by its side's own reach, speed, nerve and mistakes, and the score is whatever the ball does.
// The same match can be watched on a television, stroke by stroke. The League is a business: gates and broadcast money
// come in, the sides are owned, they have a value, and a share in one can be bought by anyone with the money, you
// included, at the price anyone else would pay.
import { rng, bus, clamp, el } from '../util.js';

const W = 100, H = 60, PADH = 12, WIN = 11;
const NICK = ['Herons', 'Mariners', 'Dykemen', 'Tide', 'Clippers', 'Harbourmen', 'Millers', 'Colliers', 'Granite', 'Plainsmen', 'Furrows', 'Gators', 'Riders', 'Drifters', 'Ironsides', 'Kestrels', 'Pines', 'Gulls', 'Bayous', 'Bends'];
const COLS = ['#e07a2e', '#2f6db3', '#c8302a', '#1f8a70', '#6a4fb3', '#d4a72c', '#8a5a2b', '#3a3f44', '#9aa3ab', '#b5651d', '#5d8a2e', '#2e7d6b', '#b03a6a', '#c27a4a', '#4a5a7a', '#7a2a2a', '#2a5a3a', '#3a8ab0', '#6a7a2a', '#a05a8a'];
// first and last names as each part of the country gives them
const NAMES = {
  dutch: [['Joost', 'Pieter', 'Sem', 'Daan', 'Lotte', 'Fenna', 'Bram', 'Jelle', 'Maartje', 'Ruud', 'Anouk', 'Wouter'], ['de Vries', 'Bakker', 'Visser', 'Smit', 'Mulder', 'de Boer', 'Dekker', 'Brouwer', 'van Dijk', 'Hendriks', 'Jansen', 'Kuiper']],
  yankee: [['Silas', 'Ezra', 'Abigail', 'Josiah', 'Hollis', 'Prudence', 'Caleb', 'Mercy', 'Gideon', 'Lydia', 'Asa', 'Hester'], ['Whitcomb', 'Pratt', 'Endicott', 'Holloway', 'Chase', 'Brewster', 'Cabot', 'Lowell', 'Hale', 'Thayer', 'Coffin', 'Winslow']],
  midlands: [['Walter', 'Dorothy', 'Clarence', 'Ruth', 'Harold', 'Edna', 'Leonard', 'Mabel', 'Floyd', 'Irene', 'Stanley', 'Vera'], ['Kowalski', 'Brennan', 'Schmidt', 'Novak', 'Gallagher', 'Weber', 'Murphy', 'Hoffman', 'Dunn', 'Kessler', 'Duffy', 'Krause']],
  prairie: [['Lars', 'Ingrid', 'Olaf', 'Hilda', 'Nils', 'Astrid', 'Emil', 'Greta', 'Anders', 'Solveig', 'Knut', 'Sigrid'], ['Johansen', 'Lindgren', 'Pedersen', 'Halvorsen', 'Eriksen', 'Nygaard', 'Olsen', 'Berg', 'Sorensen', 'Dahl', 'Haugen', 'Moen']],
  delta: [['Beau', 'Delphine', 'Remy', 'Josephine', 'Lucien', 'Celeste', 'Jules', 'Odile', 'Marcel', 'Evangeline', 'Antoine', 'Margot'], ['Broussard', 'Thibodeaux', 'Fontenot', 'Landry', 'Guidry', 'Boudreaux', 'Hebert', 'LeBlanc', 'Arceneaux', 'Robichaux', 'Theriot', 'Comeaux']],
  highplains: [['Wade', 'Clara', 'Ellis', 'June', 'Cody', 'Hattie', 'Rusty', 'Opal', 'Dale', 'Pearl', 'Boyd', 'Nell'], ['Tate', 'Calloway', 'Boone', 'Harlan', 'McCready', 'Stroud', 'Pickett', 'Gentry', 'Holt', 'Rawlins', 'Cobb', 'Sayer']],
  mountain: [['Jedediah', 'Ada', 'Hollis', 'Wren', 'Cyrus', 'Della', 'Amos', 'Ivy', 'Jasper', 'Laurel', 'Eli', 'Fern'], ['Whitaker', 'Combs', 'Ritter', 'Haskell', 'Larkin', 'Sorrell', 'Pruitt', 'Dalton', 'Kincaid', 'Yancey', 'Gentry', 'Shelby']],
  pacific: [['Kai', 'Maren', 'Theo', 'Iris', 'Rowan', 'Leilani', 'Hiro', 'Sable', 'Dashiell', 'Noelani', 'Mateo', 'Sunniva'], ['Nakamura', 'Alder', 'Ferreira', 'Sato', 'Lindqvist', 'Okafor', 'Reyes', 'Hale', 'Tanaka', 'Bjornstad', 'Kealoha', 'Morrow']],
};
const NICK_OF = { 'Nieuw Oranje': 'Kings' };
function roster(G, t) {
  if (t.players?.length || !G) return t.players || [];
  const st = (G.seed.states || []).find((x) => x.n === t.st), N = NAMES[st?.cult] || NAMES.midlands, r = rng('roster:' + t.st), used = new Set();
  t.players = [];
  for (let i = 0; i < 3; i++) { let f, l, nm; do { f = N[0][Math.floor(r() * N[0].length)]; l = N[1][Math.floor(r() * N[1].length)]; nm = `${f} ${l}`; } while (used.has(f) || used.has(l)); used.add(f); used.add(l);
    t.players.push({ name: nm, age: 19 + Math.floor(r() * 14), reach: clamp(t.reach + (r() - 0.5) * 0.16, 0.75, 1.2), speed: clamp(t.speed + (r() - 0.5) * 0.16, 0.75, 1.2), nerve: clamp(t.nerve + (r() - 0.5) * 0.2, 0.6, 1.1), slip: clamp(t.slip + (r() - 0.5) * 0.3, 0.5, 1.3), w: 0, l: 0 }); }
  return t.players;
}
// who plays tonight for a side: they take it in turns
const playerFor = (G, t, L) => { const R = roster(G, t); return R[(L.round + L.season + t.id) % R.length]; };
// a player's worth to a side: reach, speed and nerve, less the mistakes, and their record
export const rating = (p) => Math.round(((p.reach + p.speed + p.nerve) / 3 - (p.slip ?? 0.5) * 0.25) * 100 + ((p.w || 0) - (p.l || 0)) * 0.6);
const control = (G, t) => (t.shares?.[G.seed.you?.name] || 0) >= 50;
// a trade: one for one. The other owner says yes only if they are not giving more than they get, by their own eye
export function proposeTrade(G, ta, pa, tb, pb) {
  const L = lg(G), A = L.teams[ta], B = L.teams[tb], PA = A.players[pa], PB = B.players[pb]; if (!PA || !PB) return 'Pick two players.';
  if (!control(G, A)) return 'You do not control that side.';
  const s = G.career.s, k = 'trade:' + tb + ':' + PB.name; if ((s.asked[k] ?? -99) > s.day - 3) return `${B.name} told you no about ${PB.name} this week already.`;
  s.asked[k] = s.day;
  const eye = rng('eye:' + tb + ':' + s.day)(), give = rating(PB), get = rating(PA) * (0.92 + eye * 0.16), need = PB.age < 24 ? 4 : 0;
  if (get < give + need) return `${B.owner || 'Their owner'} turns it down: ${PB.name} for ${PA.name} is not a trade they would make${need ? ', not for a player that young' : ''}.`;
  A.players[pa] = PB; B.players[pb] = PA;
  G.career.wire(`Trade in the League: ${PA.name} goes to the ${B.name}, ${PB.name} comes to the ${A.name}.`, 'The Sporting Courier');
  G.career.log(`You traded ${PA.name} to the ${B.name} for ${PB.name}.`, 'town');
  bus.emit('league'); return `Done. ${PB.name} plays for the ${A.name} from tonight.`;
}
const side = (t, p) => ({ ...t, reach: p.reach, speed: p.speed, nerve: p.nerve, slip: p.slip, pl: p.name });
// the evening: the round is announced at five; from six the matches start one after another, each on its own court
// time, and each lasts as long as it really takes (the clock runs at RATE game minutes a second, as the world's does)
const RATE = 840 / 8100, DAY0 = 17 * 60, KICK0 = 18 * 60, GAP = 9;
const LIVE0 = KICK0;
const fmtM = (mm) => { const h = Math.floor(mm / 60), x = Math.round(mm % 60); return `${((h + 11) % 12) + 1}:${String(x).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`; };
const isLive = (M, m) => !!M && !M.done && m >= M.at && m < M.end;
const fmt = (n) => '\u00a4' + Math.round(n).toLocaleString('en-US');

// ---- the sides
function lg(G) {
  const s = G.career.s;
  if (!s.league) {
    const r = rng('league:' + (G.seed.from?.seedNo ?? 0)), civ = (G.seed.people || []).filter((p) => p.kind === 'civ');
    const teams = (G.seed.states || []).map((st, i) => {
      const owner = r() < 0.7 && civ.length ? civ[Math.floor(r() * civ.length)].name : `the ${st.n} supporters\u2019 trust`;
      return { id: i, st: st.n, name: `${st.n} ${NICK_OF[st.n] || NICK[i % NICK.length]}`, col: COLS[i % COLS.length], owner, shares: { [owner]: 100 },
        reach: 0.82 + r() * 0.3, speed: 0.8 + r() * 0.35, nerve: 0.7 + r() * 0.35, slip: 0.6 + r() * 0.6, w: 0, l: 0, pf: 0, pa: 0,
        value: Math.round((40000 + (st.pop || 2) * 9000) * (0.8 + r() * 0.4)), purse: 5000, fans: Math.round((st.pop || 2) * 1000) };
    });
    s.league = { season: 1, round: 0, teams, results: [], fixtures: [], phase: 'season', till: 0, money: 0, champ: [] };
    fixtures(s.league);
  }
  for (const t of s.league.teams) { const nk = NICK_OF[t.st]; if (nk && !t.name.endsWith(nk)) t.name = `${t.st} ${nk}`; roster(G, t); }
  return s.league;
}
// a round robin: everyone plays everyone once; the circle method
function fixtures(L) {
  const n = L.teams.length, ids = L.teams.map((t) => t.id); if (n % 2) ids.push(-1);
  const m = ids.length, rounds = [];
  for (let r = 0; r < m - 1; r++) { const R = []; for (let i = 0; i < m / 2; i++) { const a = ids[i], b = ids[m - 1 - i]; if (a >= 0 && b >= 0) R.push(r % 2 ? [b, a] : [a, b]); } rounds.push(R); ids.splice(1, 0, ids.pop()); }
  L.fixtures = rounds; L.round = 0; L.phase = 'season';
}

// ---- one match, stroke by stroke. A generator, so the same match is played to a result or watched as it happens
export function* play(seedKey, A, B) {
  const r = rng(seedKey);
  const P = [{ t: A, y: H / 2, aim: H / 2, next: 0 }, { t: B, y: H / 2, aim: H / 2, next: 0 }];
  let bx = W / 2, by = H / 2, vx = 0, vy = 0, t = 0, sc = [0, 0], hits = 0, serve = r() < 0.5 ? 0 : 1, wait = 1.2;
  const launch = () => { const sp = 42; const a = (r() - 0.5) * 0.9; vx = (serve === 0 ? 1 : -1) * sp * Math.cos(a); vy = sp * Math.sin(a); bx = W / 2; by = H / 2 + (r() - 0.5) * 20; hits = 0; };
  const dt = 1 / 60;
  while (sc[0] < WIN && sc[1] < WIN && t < 3600) {
    t += dt;
    if (wait > 0) { wait -= dt; if (wait <= 0) launch(); }
    else {
      bx += vx * dt; by += vy * dt;
      if (by < 1) { by = 1; vy = Math.abs(vy); } if (by > H - 1) { by = H - 1; vy = -Math.abs(vy); }
      for (let k = 0; k < 2; k++) {
        const px = k === 0 ? 3 : W - 3, me = P[k], comingToMe = k === 0 ? vx < 0 : vx > 0;
        if (comingToMe && (k === 0 ? bx <= px + 1 && bx > px - 2 : bx >= px - 1 && bx < px + 2)) {
          const off = (by - me.y) / (PADH / 2 * me.t.reach);
          if (Math.abs(off) <= 1.05) {
            hits++; const sp = Math.min(150, Math.hypot(vx, vy) * 1.07 + 1); const ang = off * 0.95 * (0.8 + me.t.nerve * 0.25);
            vx = (k === 0 ? 1 : -1) * sp * Math.cos(ang); vy = sp * Math.sin(ang); bx = k === 0 ? px + 1 : px - 1;
            yield { e: 'hit', k, hits };
          }
        }
      }
      if (bx < -2 || bx > W + 2) { const k = bx < 0 ? 1 : 0; sc[k]++; serve = k === 0 ? 1 : 0; wait = 1.4; yield { e: 'point', k, sc: [...sc], hits }; bx = W / 2; by = H / 2; vx = vy = 0; }
    }
    // each paddle reads the ball, late and imperfectly, by its own lights
    for (let k = 0; k < 2; k++) {
      const me = P[k], T = me.t, coming = k === 0 ? vx < 0 : vx > 0;
      me.next -= dt;
      if (me.next <= 0) {
        me.next = 0.09 + (1.15 - T.speed) * 0.12 + r() * 0.05;
        if (coming && wait <= 0) {
          // where the ball will cross my line, reckoned with the bounces, and a mistake that grows with the pace
          const px = k === 0 ? 3 : W - 3, tt = Math.abs((px - bx) / (vx || 1)); let y = by + vy * tt; const span = 2 * (H - 2); y = ((y - 1) % span + span) % span; y = y > H - 2 ? span - y + 1 : y + 1;
          const pace = Math.hypot(vx, vy) / 60;
          me.aim = y + (r() - 0.5) * T.slip * 7 * pace * pace * (1.4 - T.nerve * 0.5) * (sc[k] >= WIN - 2 || sc[1 - k] >= WIN - 2 ? 1.25 : 1);
        } else me.aim = me.aim * 0.98 + (H / 2) * 0.02;
      }
      const mv = (30 + T.speed * 26) * dt, d = me.aim - me.y; me.y += Math.max(-mv, Math.min(mv, d)); me.y = clamp(me.y, PADH / 2, H - PADH / 2);
    }
    yield { e: 'f', t, bx, by, p0: P[0].y, p1: P[1].y, sc, hits, wait };
  }
  return { sc, t };
}
export function result(seedKey, A, B) {
  const g = play(seedKey, A, B); let v, longest = 0, last; while (!(v = g.next()).done) { if (v.value.e === 'point') longest = Math.max(longest, v.value.hits); last = v.value; }
  return { sc: v.value.sc, secs: Math.round(v.value.t), longest, last };
}

// ---- an evening's round: every match played, the table, the money, the wire
// five o'clock: the round is drawn up; from six the matches start one after another, each on its own time
function kickoff(G) {
  const L = lg(G), s = G.career.s, T = L.teams;
  let pairs = [];
  if (L.phase === 'season') { pairs = L.fixtures[L.round] || []; }
  else if (L.phase === 'semi') pairs = L.semi; else if (L.phase === 'final') pairs = [L.final];
  if (!pairs.length) return;
  L.tonight = { d: s.day, season: L.season, phase: L.phase, round: L.round, m: pairs.map(([a, b]) => { const pa = playerFor(G, T[a], L), pb = playerFor(G, T[b], L), key = `pong:${L.season}:${L.phase}:${L.round}:${a}:${b}`; const secs = result(key, side(T[a], pa), side(T[b], pb)).secs; return { a, b, key, pa: pa.name, pb: pb.name, secs }; }) };
  L.tonight.m.forEach((M, i) => { M.at = KICK0 + i * GAP; M.end = M.at + Math.ceil(M.secs * RATE) + 1; });
  G.career.wire(`Tonight in the League: ${L.tonight.m.slice(0, 3).map((x) => `${T[x.a].name} v ${T[x.b].name}`).join('; ')}${L.tonight.m.length > 3 ? ' and more' : ''}. The first at six, the rest one after another, live on the League channel.`, 'The Sporting Courier');
}
const pl = (t, nm) => roster(null, t).find((p) => p.name === nm) || roster(null, t)[0];
// one match reaches full time: the result, the table, the gate
function finishMatch(G, N, M) {
  const L = lg(G), s = G.career.s, C = G.career, T = L.teams;
    const { a, b, key } = M, PA = pl(T[a], M.pa), PB = pl(T[b], M.pb), A = T[a], B = T[b], res = result(key, side(A, PA), side(B, PB));
    (res.sc[0] > res.sc[1] ? PA : PB).w++; (res.sc[0] > res.sc[1] ? PB : PA).l++;
    const win = res.sc[0] > res.sc[1] ? A : B, lose = win === A ? B : A;
    if (L.phase === 'season') { win.w++; lose.l++; A.pf += res.sc[0]; A.pa += res.sc[1]; B.pf += res.sc[1]; B.pa += res.sc[0]; }
    // the gate and the broadcast: the home side keeps the gate, the League takes a share of everything
    const gate = Math.round(A.fans * (0.6 + Math.random() * 0.5) * 1.5 * (L.phase === 'season' ? 1 : 2.5)), tv = L.phase === 'final' ? 30000 : L.phase === 'semi' ? 12000 : 4000;
    L.money += Math.round((gate + tv) * 0.2); A.purse += Math.round(gate * 0.8 + tv * 0.4); B.purse += Math.round(tv * 0.4);
    win.value = Math.round(win.value * 1.006); lose.value = Math.round(lose.value * 0.997);
    // a share you hold pays its part of what the side took tonight
    const mine = (x) => (x.shares?.[G.seed.you?.name] || 0) / 100; for (const x of [A, B]) { const cut = Math.round((x === A ? gate * 0.8 + tv * 0.4 : tv * 0.4) * 0.25 * mine(x)); if (cut > 0) { s.cash = (s.cash || 0) + cut; C.log(`Your share in the ${x.name} paid ${fmt(cut)} from tonight\u2019s game.`, 'money'); } }
    M.done = true; M.out = { d: N.d, season: N.season, phase: N.phase, round: N.round, a, b, pa: M.pa, pb: M.pb, sc: res.sc, key, longest: res.longest, secs: res.secs };
    L.results.unshift(M.out); if (L.results.length > 120) L.results.length = 120;
    // full time is news only where someone cares: your state's side, or a side you hold a share in
    const care = [A, B].some((x) => x.st === (G.seed.you?.state) || (x.shares?.[G.seed.you?.name] || 0) > 0);
    if (care) C.wire(`Full time: ${win.name} beat ${lose.name}, ${Math.max(...res.sc)}\u2013${Math.min(...res.sc)}.`, 'The Sporting Courier');
    bus.emit('league');
}
// the last match done: the round is over

function fulltime(G) {
  const L = lg(G), s = G.career.s, C = G.career, T = L.teams, N = L.tonight; if (!N) return; L.tonight = null;
  const out = [];
  for (const M of N.m) { if (!M.done) finishMatch(G, N, M); out.push(M.out); }

  // the night's headline: the closest game, or the biggest upset
  const top = out.slice().sort((x, y) => Math.abs(x.sc[0] - x.sc[1]) - Math.abs(y.sc[0] - y.sc[1]))[0];
  if (top) { const A = T[top.a], B = T[top.b], aw = top.sc[0] > top.sc[1]; C.wire(`${(aw ? A : B).name} beat ${(aw ? B : A).name}, ${Math.max(...top.sc)}\u2013${Math.min(...top.sc)}: ${aw ? top.pa : top.pb} over ${aw ? top.pb : top.pa}${top.longest > 14 ? `, after a rally of ${top.longest}` : ''}`, 'The Sporting Courier'); }
  // on to the next round, the playoff, the final, a new season
  const table = standings(G);
  if (L.phase === 'season') { L.round++; if (L.round >= L.fixtures.length) { L.phase = 'semi'; const t4 = table.slice(0, 4).map((x) => x.id); L.semi = [[t4[0], t4[3]], [t4[1], t4[2]]]; C.wire(`The League season is done: ${T[t4[0]].name} top the table. The semi-finals are tomorrow night.`, 'The Sporting Courier'); } }
  else if (L.phase === 'semi') { const w = out.map((x) => (x.sc[0] > x.sc[1] ? x.a : x.b)); L.final = w; L.phase = 'final'; C.wire(`The final: ${T[w[0]].name} against ${T[w[1]].name}, tomorrow night.`, 'The Sporting Courier'); }
  else if (L.phase === 'final') { const f = out[0], champ = T[f.sc[0] > f.sc[1] ? f.a : f.b]; L.champ.unshift({ season: L.season, id: champ.id }); champ.value = Math.round(champ.value * 1.08); C.wire(`${champ.name} are champions of the League, season ${L.season}.`, 'The Sporting Courier');
    for (const x of T) { x.w = x.l = x.pf = x.pa = 0; } L.season++; fixtures(L); }
  // general managers deal among themselves: a fair-looking swap now and then
  { const r2 = rng('gm:' + s.day); if (r2() < 0.18) { const i = Math.floor(r2() * T.length), j = (i + 1 + Math.floor(r2() * (T.length - 1))) % T.length, A = T[i], B = T[j];
    if (A.players?.length && B.players?.length && !control(G, A) && !control(G, B)) { const a2 = Math.floor(r2() * A.players.length), b2 = Math.floor(r2() * B.players.length), PA = A.players[a2], PB = B.players[b2];
      if (Math.abs(rating(PA) - rating(PB)) < 6) { A.players[a2] = PB; B.players[b2] = PA; C.wire(`Trade in the League: ${PA.name} to the ${B.name}, ${PB.name} to the ${A.name}.`, 'The Sporting Courier'); } } } }
  // owners trade: now and then a side changes hands among those with the money
  const r = rng('trade:' + s.day), civ = (G.seed.people || []).filter((p) => p.kind === 'civ');
  if (r() < 0.12 && civ.length) { const x = T[Math.floor(r() * T.length)], top0 = Object.entries(x.shares).sort((p, q) => q[1] - p[1])[0]; if (top0 && top0[0] !== G.seed.you?.name && top0[1] >= 50) { const buyer = civ[Math.floor(r() * civ.length)].name; if (buyer !== top0[0]) { delete x.shares[top0[0]]; x.shares[buyer] = (x.shares[buyer] || 0) + top0[1]; x.owner = buyer; C.wire(`${buyer} buys control of the ${x.name} from ${top0[0]}, at about ${fmt(x.value * top0[1] / 100)}.`, 'The Sporting Courier'); } } }
  bus.emit('league');
}
export function standings(G) {
  const L = lg(G); return L.teams.map((t) => ({ ...t, pts: t.w * 2, gd: t.pf - t.pa })).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.pf - a.pf);
}
// what people know of the game: last night's results, and how their own side stands
export function brief(G, home) {
  const L = G.career.s.league; if (!L?.results?.length) return '';
  const T = L.teams, last = L.results.filter((x) => x.d === L.results[0].d).slice(0, 4).map((x) => `${T[x.a].name} ${x.sc[0]}\u2013${x.sc[1]} ${T[x.b].name}`);
  const tb = standings(G), mine = home && tb.findIndex((t) => t.st === home);
  return `The League (the paddle game everyone follows; first to eleven): last night ${last.join('; ')}.${mine >= 0 ? ` Your state's side, the ${tb[mine].name}, are ${mine + 1}${['st', 'nd', 'rd'][mine] || 'th'} of ${tb.length} (${tb[mine].w} won, ${tb[mine].l} lost).` : ''} Only talk about these real results, never invented ones.`;
}

// ---- the television: watch a match stroke by stroke
export function watchMatch(G, res) {
  const L = lg(G), T = L.teams; res = res || L.results[0]; if (!res) { G.ui.toast('No game has been played yet this season. They play every evening from six.'); return; }
  const A0 = T[res.a], B0 = T[res.b], PA = pl(A0, res.pa), PB = pl(B0, res.pb), A = PA ? side(A0, PA) : A0, B = PB ? side(B0, PB) : B0;
  // live: tonight's match is already this far along when you tune in
  const m = ((G.clock.minute % 1440) + 1440) % 1440, live = !!res.live && m >= res.at && m < res.end, skip = live ? Math.max(0, Math.floor((m - res.at) / RATE * 60)) : 0;
  document.getElementById('pongtv')?.remove();
  const box = el('div', { id: 'pongtv', style: { position: 'fixed', inset: '0', background: 'rgba(5,6,8,.82)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '10px', color: '#f0e6d2', font: '14px var(--sans,system-ui)' } });
  const head = el('div', { style: { font: '600 18px var(--serif,Georgia,serif)', letterSpacing: '.02em', textAlign: 'center' } }, `${A0.name}  v  ${B0.name}`, el('div', { style: { font: '400 13.5px var(--sans,system-ui)', opacity: 0.85, marginTop: '3px' } }, `${PA?.name || ''} \u00b7 ${PB?.name || ''}`));
  const sub = el('div', { style: { opacity: 0.75, fontSize: '12.5px' } }, `${live ? '\u25cf LIVE \u00b7 ' : res.live ? '' : 'Replay \u00b7 '}The League \u00b7 ${res.phase === 'season' ? 'round ' + (res.round + 1) : res.phase === 'semi' ? 'semi-final' : 'the final'} \u00b7 season ${res.season} \u00b7 day ${res.d}`);
  const cv = el('canvas', { width: 800, height: 480, style: { width: 'min(800px,92vw)', borderRadius: '14px', border: '10px solid #2a241e', boxShadow: '0 0 60px rgba(120,180,255,.15)' } });
  const call = el('div', { style: { minHeight: '20px', fontStyle: 'italic', opacity: 0.9 } }, live && skip ? 'You join the match in progress.' : `${PA?.name?.split(' ')[0] || 'They'} and ${PB?.name?.split(' ')[0] || 'their opponent'} shake hands. The ball is up.`);
  let speed = 1;
  const bar = el('div', { style: { display: 'flex', gap: '8px' } },
    live ? null : el('button', { class: 'btn small', onclick: (e) => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; e.target.textContent = `Speed \u00d7${speed}`; } }, 'Speed \u00d71'),
    el('button', { class: 'btn small', onclick: () => stop() }, 'Turn it off'));
  box.append(head, sub, cv, call, bar); document.body.append(box);
  const g = play(res.key, A, B), x = cv.getContext('2d'); let raf = 0, last = performance.now(), acc = 0, st = null, done = false;
  for (let i = 0; i < skip; i++) { const v = g.next(); if (v.done) { done = true; break; } if (v.value.e === 'f') st = v.value; }
  const SX = 800 / W, SY = 480 / H;
  const lines = { hit: (n) => (n === 10 ? 'Ten in the rally\u2026' : n === 20 ? 'Twenty! The crowd is on its feet.' : null) };
  const draw = () => {
    x.fillStyle = '#0d1512'; x.fillRect(0, 0, 800, 480);
    x.strokeStyle = 'rgba(240,230,210,.25)'; x.setLineDash([8, 10]); x.beginPath(); x.moveTo(400, 0); x.lineTo(400, 480); x.stroke(); x.setLineDash([]);
    if (st) {
      x.fillStyle = A.col; x.fillRect(3 * SX - 6, (st.p0 - PADH / 2 * A.reach) * SY, 10, PADH * A.reach * SY);
      x.fillStyle = B.col; x.fillRect((W - 3) * SX - 4, (st.p1 - PADH / 2 * B.reach) * SY, 10, PADH * B.reach * SY);
      if (st.wait <= 0) { x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(st.bx * SX, st.by * SY, 7, 0, 7); x.fill(); }
      x.font = '700 54px Georgia,serif'; x.textAlign = 'center'; x.fillStyle = A.col; x.fillText(st.sc[0], 330, 70); x.fillStyle = B.col; x.fillText(st.sc[1], 470, 70);
    }
  };
  const step = (now) => {
    acc += Math.min(0.1, (now - last) / 1000) * (live ? Math.max(1, G.clock.speed || 1) : speed); last = now;
    while (acc > 1 / 60 && !done) { acc -= 1 / 60; const v = g.next(); if (v.done) { done = true; const aw = v.value.sc[0] > v.value.sc[1]; call.textContent = `Full time: ${(aw ? PA : PB)?.name || ''} wins it for the ${(aw ? A0 : B0).name}, ${Math.max(...v.value.sc)}\u2013${Math.min(...v.value.sc)}.`; break; }
      const e = v.value; if (e.e === 'f') st = e; else if (e.e === 'point') call.textContent = `${(e.k === 0 ? PA : PB)?.name || (e.k === 0 ? A0 : B0).name} takes the point${e.hits > 8 ? ` after ${e.hits} strokes` : ''}. ${e.sc[0]}\u2013${e.sc[1]}.`; else if (e.e === 'hit') { const l = lines.hit(e.hits); if (l) call.textContent = l; } }
    draw(); if (!done) raf = requestAnimationFrame(step);
  };
  const stop = () => { cancelAnimationFrame(raf); box.remove(); window.removeEventListener('keydown', esc, true); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
  window.addEventListener('keydown', esc, true);
  raf = requestAnimationFrame(step);
}

// ---- the League on the phone: the table, tonight, the results, the owners, and a share for sale
export function leagueView(G, b, redraw) {
  const L = lg(G), s = G.career.s, T = L.teams, you = G.seed.you?.name;
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'The League'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px' } }, `Season ${L.season}, ${L.phase === 'season' ? `round ${L.round + 1} of ${L.fixtures.length}` : L.phase === 'semi' ? 'the semi-finals' : 'the final'}. Every evening from six, one match after another. The League holds ${fmt(L.money)}.`));
  const prevD = L.results.find((x) => x.d < s.day)?.d;
  if (prevD != null) { b.append(head(prevD === s.day - 1 ? 'Last night' : `Day ${prevD}`)); for (const r of L.results.filter((x) => x.d === prevD)) { const A = T[r.a], B = T[r.b]; b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } }, el('span', null, `${A.name} ${r.sc[0]}\u2013${r.sc[1]} ${B.name}`, r.pa ? el('div', { style: { fontSize: '11.5px', opacity: 0.7 } }, `${r.pa} v ${r.pb}`) : null), el('button', { class: 'btn small', onclick: () => watchMatch(G, r) }, 'Replay'))); } }
  const tonight = L.phase === 'season' ? L.fixtures[L.round] || [] : L.phase === 'semi' ? L.semi : [L.final];
  { const N = L.tonight?.d === s.day ? L.tonight : null, m = ((G.clock.minute % 1440) + 1440) % 1440;
    const row = (x) => { const lv = isLive(x, m), fin = x.done;
      return el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } },
        el('span', null, `${T[x.a].name} v ${T[x.b].name}`, el('div', { style: { fontSize: '11.5px', opacity: 0.7 } }, `${x.pa} v ${x.pb} \u00b7 ${fin ? `full time, ${x.out?.sc?.join('\u2013')}` : lv ? '\u25cf live now' : 'kick-off ' + fmtM(x.at)}`)),
        lv ? el('button', { class: 'btn small primary', onclick: () => watchMatch(G, { ...x, d: N.d, season: N.season, phase: N.phase, round: N.round, live: true }) }, 'Watch live') : fin ? el('button', { class: 'btn small', onclick: () => watchMatch(G, x.out) }, 'Replay') : null); };
    if (N) { b.append(head(N.m.some((x) => isLive(x, m)) ? '\u25cf Tonight: live now' : 'Tonight')); for (const x of N.m) b.append(row(x)); }
    else b.append(head('Tonight, from six'), el('div', { style: { fontSize: '13px', opacity: 0.85 } }, tonight.map(([a2, b2]) => `${T[a2].name} v ${T[b2].name}`).join(' \u00b7 '))); }
  b.append(head('The table'));
  const tb = el('div', { style: { fontSize: '12.5px' } });
  standings(G).forEach((t, i) => tb.append(el('div', { style: { display: 'grid', gridTemplateColumns: '22px 1fr 34px 34px 44px', gap: '4px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontWeight: t.shares?.[you] ? '700' : '' } }, el('span', null, String(i + 1)), el('span', null, el('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '2px', background: t.col, marginRight: '6px' } }), t.name), el('span', null, `${t.w}`), el('span', null, `${t.l}`), el('span', null, `${t.pf - t.pa >= 0 ? '+' : ''}${t.pf - t.pa}`))));
  b.append(tb);
  // the sides you control: their players, and a trade
  const mineT = T.map((t, i) => ({ t, i })).filter((x) => control(G, x.t));
  if (mineT.length) {
    b.append(head('Your sides: the general manager\u2019s desk'));
    for (const { t, i } of mineT) {
      const ps = roster(G, t);
      b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, t.name), ...ps.map((p) => el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `${p.name}, ${p.age} \u00b7 rated ${rating(p)} \u00b7 won ${p.w || 0}, lost ${p.l || 0}`))));
      const other = T.map((x, j) => ({ x, j })).filter((o) => o.j !== i);
      const s1 = el('select', null, ...ps.map((p, k) => el('option', { value: k }, `${p.name} (${rating(p)})`)));
      const s2 = el('select', null, ...other.flatMap((o) => roster(G, o.x).map((p, k) => el('option', { value: o.j + ':' + k }, `${p.name} (${rating(p)}) \u00b7 ${o.x.name}`))));
      b.append(el('div', { style: { display: 'grid', gap: '6px', margin: '4px 0 10px' } }, el('label', { style: { fontSize: '12.5px' } }, 'Send ', s1), el('label', { style: { fontSize: '12.5px' } }, 'For ', s2),
        el('button', { class: 'btn small primary', onclick: () => { const [tj, pk] = s2.value.split(':').map(Number); G.ui.toast(proposeTrade(G, i, +s1.value, tj, pk), '', 4200); redraw(); } }, 'Offer the trade')));
    }
  }
  b.append(head('Owners and shares'), el('p', { class: 'note' }, 'A tenth of a side is sold at a tenth of its value, to whoever has the money. A share pays its part of what the side takes at the gate and from the broadcast.'));
  for (const t of T) {
    const mine = t.shares[you] || 0, price = Math.round(t.value / 10), owners = Object.entries(t.shares).sort((p, q) => q[1] - p[1]).slice(0, 2).map(([n, v]) => `${n} ${v}%`).join(', ');
    const seller = Object.entries(t.shares).filter(([n, v]) => n !== you && v >= 10).sort((p, q) => q[1] - p[1])[0];
    b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontSize: '12.5px' } },
      el('span', null, `${t.name} \u00b7 worth ${fmt(t.value)} \u00b7 ${owners}${mine ? ` \u00b7 yours: ${mine}%` : ''}`),
      el('span', { style: { display: 'flex', gap: '4px' } },
        seller ? el('button', { class: 'btn small', disabled: (s.cash || 0) < price, title: (s.cash || 0) < price ? 'Your purse is short' : '', onclick: () => { if ((s.cash || 0) < price) return; s.cash -= price; t.shares[seller[0]] -= 10; if (t.shares[seller[0]] <= 0) delete t.shares[seller[0]]; t.shares[you] = mine + 10; G.career.log(`You bought a tenth of the ${t.name} from ${seller[0]} for ${fmt(price)}.`, 'money'); G.career.wire(`${you} buys a share in the ${t.name}.`, 'The Sporting Courier'); redraw?.(); } }, `Buy 10% \u00b7 ${fmt(price)}`) : null,
        mine ? el('button', { class: 'btn small', onclick: () => { s.cash = (s.cash || 0) + Math.round(price * 0.97); t.shares[you] = mine - 10; if (!t.shares[you]) delete t.shares[you]; const buyer = t.owner || 'the supporters\u2019 trust'; t.shares[buyer] = (t.shares[buyer] || 0) + 10; G.career.log(`You sold a tenth of the ${t.name} for ${fmt(price * 0.97)}.`, 'money'); redraw?.(); } }, 'Sell 10%') : null)));
  }
  if (L.champ.length) b.append(head('Champions'), el('div', { style: { fontSize: '13px' } }, L.champ.map((c) => `Season ${c.season}: ${T[c.id].name}`).join(' \u00b7 ')));
}

export function startLeague(G) {
  lg(G);
  let lastDay = -1;
  (G.tickers ||= []).push(() => {
    const s = G.career.s, m = ((G.clock.minute % 1440) + 1440) % 1440;
    const L = s.league;
    if (m >= DAY0 && lastDay !== s.day && s.leagueDay !== s.day) { lastDay = s.day; s.leagueDay = s.day; try { kickoff(G); } catch (e) { console.warn('league', e); } }
    const N = L?.tonight; if (!N) return;
    try {
      if (!N.m[0]?.at) N.m.forEach((M, i) => { M.at = KICK0 + i * GAP; M.end = M.at + Math.ceil((M.secs || 300) * RATE) + 1; });   // a round from an older save
      const late = s.day !== N.d;
      for (const M of N.m) {
        if (!late && !M.called && m >= M.at && !M.done) { M.called = true; const A = L.teams[M.a], B = L.teams[M.b];
          if ([A, B].some((x) => x.st === G.seed.you?.state || (x.shares?.[G.seed.you?.name] || 0) > 0)) G.ui?.toast?.(`Kick-off: ${A.name} v ${B.name}, live now on the League channel.`, '', 4200); }
        if (!M.done && (late || m >= M.end)) finishMatch(G, N, M);
      }
      if (N.m.every((M) => M.done)) fulltime(G);
    } catch (e) { console.warn('league', e); }
  });
}

// the set at home: what is on. Tonight's League game when it is on, last night's otherwise, and the table
export async function tvScene(G) {
  const L = lg(G), T = L.teams, ui = G.ui, m = ((G.clock.minute % 1440) + 1440) % 1440;
  const N = L.tonight?.d === G.career.s.day ? L.tonight : null;
  const now = N ? N.m.filter((x) => isLive(x, m)) : [], soon = N ? N.m.filter((x) => !x.done && m < x.at).slice(0, 3) : [];
  const ch = now.map((x) => ({ t: `${T[x.a].name} v ${T[x.b].name}`, sub: `\u25cf LIVE \u00b7 ${x.pa} v ${x.pb}`, r: { ...x, d: N.d, season: N.season, phase: N.phase, round: N.round, live: true } }));
  const done = L.results.filter((x) => x.d === L.results[0]?.d);
  const choices = [...ch.slice(0, 6), ...(done.length ? [{ t: 'Replays of finished matches', sub: done.length + ' this round' }] : []), { t: 'The League on the phone', sub: 'The table and tonight\u2019s times' }, { t: 'Turn it off' }];
  const line = now.length ? `Live now: ${now.length === 1 ? 'one match' : now.length + ' matches'}. Pick one and you join it as it stands.`
    : soon.length ? `Nothing on court this minute. Next: ${soon.map((x) => `${T[x.a].name} v ${T[x.b].name} at ${fmtM(x.at)}`).join('; ')}.`
    : N ? 'Every match tonight has finished.' : 'The League plays every evening from six; the round is announced at five.';
  const i = await ui.say({ name: 'The television', role: 'The League channel', line, choices }); ui.endTalk();
  if (i < ch.length) return watchMatch(G, ch[i].r);
  const c = choices[i]?.t || '';
  if (/Replays/.test(c)) { const j = await ui.say({ name: 'The television', role: 'Replays', line: 'Finished matches, from the start. The result is already known.', choices: [...done.slice(0, 8).map((r) => ({ t: `${T[r.a].name} ${r.sc[0]}\u2013${r.sc[1]} ${T[r.b].name}`, sub: `day ${r.d}` })), { t: 'Back' }] }); ui.endTalk(); if (j < Math.min(8, done.length)) watchMatch(G, done[j]); }
  else if (/phone/.test(c)) G.phone?.open?.('league');
}
