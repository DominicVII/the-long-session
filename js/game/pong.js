import { teamIdentity } from './leagueid.js';
// The League: the Republic's game. Two paddles, a ball, first to eleven. Every state fields a side, and the season is a
// round of matches every evening, then a playoff and a final. Nothing is scripted: each match is played out by two
// paddles, each moved by its side's own reach, speed, nerve and mistakes, and the score is whatever the ball does.
// The same match can be watched on a television, stroke by stroke. The League is a business: gates and broadcast money
// come in, the sides are owned, they have a value, and a share in one can be bought by anyone with the money, you
// included, at the price anyone else would pay.
import { rng, bus, clamp, el } from '../util.js';
import { UNIFORMS, classicTeams as classicTeams0, navalOf, seriesLine, rivalryBeat, endowMidshipman, BURSARY } from './academies.js';
// the Academy sides with anyone entered or placed on them from the court desk or the Owner's Override
const classicTeams = (G, season) => { const T = classicTeams0(G, season), C = G.career?.s?.league?.court, enrolled = new Set((G.career?.s?.acadService?.students || []).filter((x) => x?.status === 'student').map((x) => x.name)); if (C?.acad && season === G.career.s.league.season) for (const k of ['college', 'naval']) for (const p of C.acad[k] || []) if (enrolled.has(p.name) && !T[k].players.some((q) => q.name === p.name)) T[k].players.push(p); return T; };
import { milestone } from './pulse.js';

const W = 100, H = 60, PADH = 12, WIN = 11, SETS_WIN = 2, MATCH_MINS = 12;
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
  if (!G) return t.players || [];
  t.players ||= [];
  if (!t.coach || !t.coach.name) {
    const stC = (G.seed.states || []).find((x) => x.n === t.st), NC = NAMES[stC?.cult] || NAMES.midlands, rc = rng('coach:' + t.st + ':' + (t.name || ''));
    const cf = NC[0][Math.floor(rc() * NC[0].length)], cl = NC[1][Math.floor(rc() * NC[1].length)];
    t.coach = { name: `${cf} ${cl}`, age: 36 + Math.floor(rc() * 24), role: 'Head Coach', st: t.st, club: t.name || t.st, w: 0, l: 0 };
  }
  if (t.players.length >= Math.min(6, t.slots ?? 6)) return t.players;   // t.slots: an owner cut the squad (franchise_econ)
  const st = (G.seed.states || []).find((x) => x.n === t.st), N = NAMES[st?.cult] || NAMES.midlands, r = rng('roster6:' + t.st), used = new Set();
  for (const p of t.players) { const pts = String(p?.name || '').split(' '); if (pts[0]) used.add(pts[0]); if (pts[1]) used.add(pts[1]); }
  while (t.players.length < 6) { let f, l, nm, guard = 0; do { f = N[0][Math.floor(r() * N[0].length)]; l = N[1][Math.floor(r() * N[1].length)]; nm = `${f} ${l}`; guard++; } while ((used.has(f) || used.has(l)) && guard < 40); used.add(f); used.add(l);
    t.players.push({ name: nm, age: 19 + Math.floor(r() * 14), reach: clamp(t.reach + (r() - 0.5) * 0.16, 0.75, 1.2), speed: clamp(t.speed + (r() - 0.5) * 0.16, 0.75, 1.2), nerve: clamp(t.nerve + (r() - 0.5) * 0.2, 0.6, 1.1), slip: clamp(t.slip + (r() - 0.5) * 0.3, 0.5, 1.3), w: 0, l: 0 }); }
  return t.players;
}
// who plays tonight for a side: they take it in turns
// an owner may name the starter (t.lineup); otherwise the side takes it in turns
const playerFor = (G, t, L) => { const R = roster(G, t); return R.find((p) => p.name === t.lineup) || R[(L.round + L.season + t.id) % R.length]; };
// form: the last five matches lift or drag a player a little. Fixed at the draw (M.fa, M.fb) so a replay is the same match
export const formOf = (p) => +clamp((p?.form || []).reduce((a, r) => a + (r === 'W' ? 1 : -1), 0) * 0.006, -0.03, 0.03).toFixed(3);
const formMark = (x, won) => { (x.form ||= []).push(won ? 'W' : 'L'); if (x.form.length > 5) x.form.shift(); };

// ---- Athlete experience: progression and regression
// Every athlete carries match experience (mp, xp), an experience tier, and four named attributes on a 0-99 scale that
// sit on top of the physics the court already uses: Accuracy (acc, fewer mistakes: slip), Speed (speed), Reaction
// (react: reach and read time) and Strategy (strat: nerve, shot placement and composure). Playing teaches; winning
// teaches more; beating a stronger opponent teaches most, and losing to one still teaches. Losing, above all an upset
// loss to a weaker opponent, a losing run, and age past the prime take skill away again. Deterministic, and backfilled
// onto any older save the first time the League is read.
export const TIERS = [[0, 'Rookie'], [90, 'Regular'], [200, 'Seasoned'], [360, 'Veteran'], [600, 'Master']];
export const tierOf = (xp) => { let t = 'Rookie'; for (const [n, nm] of TIERS) if ((xp || 0) >= n) t = nm; return t; };
const r3 = (n) => +(+n || 0).toFixed(3), r2 = (n) => +(+n || 0).toFixed(2);
// the skill underneath, on the physics scale, before the record
export const skillOf = (p) => ((p.reach + p.speed + p.nerve) / 3 - (p.slip ?? 0.5) * 0.25) * 100;
const attrsOf = (p) => {
  p.acc = Math.round(clamp(((1.45 - (p.slip ?? 0.8)) / 1.1) * 99, 1, 99));
  p.spd = Math.round(clamp(((p.speed - 0.6) / 0.8) * 99, 1, 99));
  p.react = Math.round(clamp(((p.reach - 0.6) / 0.8) * 99, 1, 99));
  p.strat = Math.round(clamp(((p.nerve - 0.5) / 0.8) * 99, 1, 99));
};
// ceilings: rookies have the room to grow; speed goes first with age
const capsOf = (p) => { const a = p.age || 24, old = Math.max(0, a - 30); return {
  reach: (a <= 23 ? 1.32 : 1.28) - old * 0.004, speed: (a <= 23 ? 1.34 : 1.28) - old * 0.012,
  nerve: a <= 23 ? 1.26 : 1.24, slip: a <= 23 ? 0.3 : 0.34 }; };
const formSum = (p) => (p.form || []).reduce((a, r) => a + (r === 'W' ? 1 : -1), 0);
export function trendOf(p) {
  const age = p.age || 24, d = formSum(p), lg = p.lastGain || 0;
  if (age >= 31 && (lg < 0 || d <= -2 || (p.dl || []).reduce((a, x) => a + x, 0) < -0.05)) return 'Fading';
  if (lg <= -0.08 || d <= -3) return age >= 31 ? 'Fading' : 'Slumping';
  if (lg >= 0.1 && d >= 0) return 'Rising';
  if (age >= 24 && age <= 30 && d >= -1) return 'Peak';
  return 'Steady';
}
// backfill: an older save gets experience from the athlete's age and the matches already recorded
export function ensureDev(p) {
  if (!p || typeof p !== 'object') return p;
  if (p.reach == null) p.reach = 1; if (p.speed == null) p.speed = 1; if (p.nerve == null) p.nerve = 0.9; if (p.slip == null) p.slip = 0.8;
  if (p.xp == null) {
    const age = p.age || 22, played = p.st?.mp ?? ((p.w || 0) + (p.l || 0));
    p.mp = Math.max(0, Math.round(Math.max(0, age - 18) * 3)) + played;
    p.xp = Math.round(Math.max(0, age - 18) * 28 + played * 12 + (p.w || 0) * 4);
    // the years already played: older athletes bring poise and placement, a little reach; the young keep their upside
    const v = clamp((age - 22) / 10, 0, 1);
    p.nerve = r3(Math.min(1.24, p.nerve + v * 0.05)); p.slip = r3(Math.max(0.34, p.slip - v * 0.06)); p.reach = r3(Math.min(1.28, p.reach + v * 0.02));
    if (age >= 31) p.speed = r3(Math.max(0.7, p.speed - (age - 30) * 0.012));
    p.lastGain = 0; p.dl = []; p.base = r2(skillOf(p));
  }
  p.mp ??= 0; p.tier = tierOf(p.xp); attrsOf(p); p.trend = trendOf(p);
  return p;
}
// one match's effect on one athlete. oppR: the opponent's rating going in
export function developPlayer(p, opp, won, o = {}) {
  ensureDev(p);
  const before = skillOf(p), oppR = opp ? rating(opp) : rating(p), meR = rating(p);
  const gap = oppR - meR;                                   // positive: the opponent was the stronger
  const q = clamp(1 + gap / 20, 0.5, 2.0);                  // quality of opposition
  let xp = 8 + (won ? 10 : 3);
  xp *= won ? q : clamp(1 + gap / 40, 0.7, 1.5);            // an upset win pays most; a loss to a better side still teaches
  if (o.classic) xp *= 1.25;
  p.mp++; p.xp = Math.round(p.xp + xp);
  const age = p.age || 24, youth = age <= 21 ? 1.5 : age <= 23 ? 1.3 : age <= 26 ? 1.05 : age <= 29 ? 0.8 : age <= 31 ? 0.5 : 0.3;
  const C = capsOf(p), ups = [], downs = [];
  // growth from the match
  let g = (won ? 0.0062 : 0.0028) * q * youth * (o.classic ? 1.2 : 1);
  // regression: an upset loss, a losing run, age
  const lost = p.form || []; let streak = 0; for (let i = lost.length - 1; i >= 0 && lost[i] === 'L'; i--) streak++;
  if (!won && gap <= -5) downs.push(['upset', 0.004 + Math.min(0.006, -gap / 2500)]);
  if (streak >= 3) downs.push(['slump', 0.0022 * Math.min(3, streak - 2)]);
  if (age >= 31) downs.push(['age', 0.0016 * (age - 30)]);
  const add = (k, v) => { if (k === 'slip') p.slip = r3(clamp(p.slip - v, v > 0 ? C.slip : 0.3, 1.45)); else p[k] = r3(clamp(p[k] + v, 0.62, C[k])); };
  // growth goes most to what the match asked of them: accuracy and strategy from close, long games; speed and reaction from wins
  for (const k of ['reach', 'speed', 'nerve', 'slip']) add(k, g * (k === 'nerve' ? 1.1 : 1));
  for (const [, d] of downs) {
    add('slip', -d * 1.2);                                   // accuracy erodes
    p.speed = r3(Math.max(0.62, p.speed - d * 1.3));          // speed goes
    p.reach = r3(Math.max(0.62, p.reach - d * 0.9));          // reaction slows
    p.nerve = r3(Math.max(0.55, p.nerve - d * (streak >= 4 || !won && gap <= -5 ? 1.1 : 0.5)));   // composure holds longer, except in a slump
  }
  const after = skillOf(p);
  p.lastGain = r2(after - before);
  (p.dl ||= []).push(p.lastGain); if (p.dl.length > 5) p.dl.shift();
  p.tier = tierOf(p.xp); attrsOf(p); p.trend = trendOf(p);
  return { xp: Math.round(xp), gain: p.lastGain, q: r2(q) };
}
// a season turns: everyone is a year older, and past thirty the legs go first
export function ageSeason(L) {
  for (const t of L.teams || []) for (const p of t.players || []) {
    ensureDev(p); p.age = (p.age || 24) + 1;
    if (p.age >= 31) { const before = skillOf(p), d = 0.006 * (p.age - 30); p.speed = r3(Math.max(0.62, p.speed - d * 1.4)); p.reach = r3(Math.max(0.62, p.reach - d)); p.slip = r3(Math.min(1.45, p.slip + d * 0.6)); p.nerve = r3(Math.max(0.55, p.nerve - d * 0.25));
      p.lastGain = r2(skillOf(p) - before); (p.dl ||= []).push(p.lastGain); if (p.dl.length > 5) p.dl.shift(); }
    attrsOf(p); p.trend = trendOf(p);
  }
}
// what a side is worth in a trade: the developed rating, a young player's upside, a veteran's proven worth, and the trend
export function tradeValue(p) {
  ensureDev(p); const age = p.age || 24;
  const upside = age <= 23 ? (24 - age) * 1.3 : 0, proven = p.tier === 'Master' ? 2.5 : p.tier === 'Veteran' ? 1.5 : 0;
  const tr = { Rising: 2, Peak: 1, Steady: 0, Slumping: -2.5, Fading: -3.5 }[p.trend] || 0;
  return r2(rating(p) + upside + proven + tr);
}
// the line a roster, trade or table shows for one athlete
export function devLine(p) {
  ensureDev(p); const lg = p.lastGain || 0;
  return `OVR ${rating(p)} \u00b7 ${p.tier} \u00b7 ${p.mp} played \u00b7 ${p.trend}${lg ? ` (${lg > 0 ? '+' : '\u2212'}${Math.abs(lg).toFixed(2)})` : ''} \u00b7 ACC ${p.acc} SPD ${p.spd} RCT ${p.react} STR ${p.strat}`;
}
export const devShort = (p) => { ensureDev(p); return `${rating(p)} \u00b7 ${p.tier} \u00b7 ${p.trend}`; };

// a player's worth to a side: reach, speed and nerve, less the mistakes, and their record, with the experience they carry
export const rating = (p) => { ensureDev(p); return Math.round(skillOf(p) + ((p.w || 0) - (p.l || 0)) * 0.6 + Math.min(4, Math.log1p(p.xp || 0) * 0.55)); };
const control = (G, t) => (t.shares?.[G.seed.you?.name] || 0) >= 50;
// a trade: one for one. The other owner says yes only if they are not giving more than they get, by their own eye
export function proposeTrade(G, ta, pa, tb, pb) {
  const L = lg(G), A = L.teams[ta], B = L.teams[tb], PA = A.players[pa], PB = B.players[pb]; if (!PA || !PB) return 'Pick two players.';
  if (!control(G, A)) return 'You do not control that side.';
  const s = G.career.s, k = 'trade:' + tb + ':' + PB.name; if ((s.asked[k] ?? -99) > s.day - 3) return `${B.name} told you no about ${PB.name} this week already.`;
  s.asked[k] = s.day;
  const eye = rng('eye:' + tb + ':' + s.day)(), give = tradeValue(PB), get = tradeValue(PA) * (0.92 + eye * 0.16), need = PB.age < 24 ? 4 : 0;
  if (get < give + need) return `${B.owner || 'Their owner'} turns it down: ${PB.name} for ${PA.name} is not a trade they would make${need ? ', not for a player that young' : ''}.`;
  A.players[pa] = PB; B.players[pb] = PA;
  G.career.wire(`Trade in the League: ${PA.name} goes to the ${B.name}, ${PB.name} comes to the ${A.name}.`, 'The Sporting Courier');
  G.career.log(`You traded ${PA.name} to the ${B.name} for ${PB.name}.`, 'town');
  bus.emit('league'); return `Done. ${PB.name} plays for the ${A.name} from tonight.`;
}
const side = (t, p, f = 0) => ({ ...t, reach: p.reach * (1 + f), speed: p.speed * (1 + f), nerve: p.nerve * (1 + f), slip: p.slip, pl: p.name });
// the evening: the round is announced at five; from six the matches start one after another, each on its own court
// time, and each lasts as long as it really takes (the clock runs at RATE game minutes a second, as the world's does)
const RATE = 840 / 8100, DAY0 = 17 * 60, KICK0 = 18 * 60, GAP = 9;
const LIVE0 = KICK0;
const fmtM = (mm) => { const h = Math.floor(mm / 60), x = Math.round(mm % 60); return `${((h + 11) % 12) + 1}:${String(x).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`; };
const isLive = (M, m) => !!M && !M.done && m >= M.at && m < M.end;
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');

// ---- the sides
export function lg(G) {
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
  for (const t of s.league.teams) { const nk = NICK_OF[t.st]; if (nk && !t.name.endsWith(nk)) t.name = `${t.st} ${nk}`; for (const p of roster(G, t)) ensureDev(p); }
  return s.league;
}
// a round robin: everyone plays everyone once; the circle method
function fixtures(L) {
  const n = L.teams.length, ids = L.teams.map((t) => t.id); if (n % 2) ids.push(-1);
  const m = ids.length, rounds = [];
  for (let r = 0; r < m - 1; r++) { const R = []; for (let i = 0; i < m / 2; i++) { const a = ids[i], b = ids[m - 1 - i]; if (a >= 0 && b >= 0) R.push(r % 2 ? [b, a] : [a, b]); } rounds.push(R); ids.splice(1, 0, ids.pop()); }
  L.fixtures = rounds; L.round = 0; L.phase = 'season';
}

// ---- one match, stroke by stroke, in real time. A generator, so the same match is played to a result or watched as
// it happens. No dice decide a point: every miss is a paddle that physically could not get to the ball in time, and
// every winner is a ball placed where the other paddle could not reach. Each athlete plays by their own attributes:
//   Reaction (reach): how long after the opponent's strike or a wall bounce they read the new path, and whether they
//     read the bounce at all;
//   Speed: how hard the paddle accelerates, how fast it can sprint, and the momentum it carries when it reverses;
//   Accuracy (slip): how exactly the paddle meets the ball where it meant to, worse when stretched or tired;
//   Strategy (nerve): where it places the return, away from where the opponent stands, and how it varies the pace.
// Long, fast rallies tire both athletes; the quicker and cannier one pulls the other out of position until they miss.
// The seed only picks who serves first; from there the physics decides. The court is symmetric: the two sides are
// mirror images, so neither end of the court has an advantage.
// the two sides of a listed match exactly as they play it (players' own attributes and form), for the broadcast
export function matchSides(G, M, classicSeason = null) {
  if (M.classic || classicSeason != null) { const CT = classicTeams(G, classicSeason ?? M.season); const A0 = CT.college, B0 = CT.naval; return { A0, B0, PA: pl(A0, M.pa), PB: pl(B0, M.pb), A: side(A0, pl(A0, M.pa)), B: side(B0, pl(B0, M.pb)) }; }
  const L = lg(G), T = L.teams, A0 = T[M.a], B0 = T[M.b], PA = pl(A0, M.pa), PB = pl(B0, M.pb);
  return { A0, B0, PA, PB, A: PA ? side(A0, PA, M.fa || 0) : A0, B: PB ? side(B0, PB, M.fb || 0) : B0 };
}
export const leagueRate = () => RATE;
export const leagueBooth = (G) => booth(G);
export { teamIdentity as identityOfTeam };

export function* play(seedKey, A, B) {
  const r = rng(seedKey);
  const lvl = (T) => ({
    react: clamp(((T.reach ?? 1) - 0.6) / 0.8, 0.05, 1.1),
    speed: clamp(((T.speed ?? 1) - 0.6) / 0.8, 0.05, 1.1),
    acc: clamp((1.45 - (T.slip ?? 0.8)) / 1.1, 0.05, 1.1),
    strat: clamp(((T.nerve ?? 0.9) - 0.5) / 0.8, 0.05, 1.1),
  });
  const mk = (T, k) => ({ t: T, a: lvl(T), y: H / 2, v: 0, aim: H / 2, stamina: 1, lag: [], struck: -9, bounceAt: -9, lock: -1, lockAim: H / 2, k });
  const P = [mk(A, 0), mk(B, 1)];
  let bx = W / 2, by = H / 2, vx = 0, vy = 0, t = 0, sc = [0, 0], sets = [0, 0], setScores = [], pts = [0, 0], hits = 0, serve = r() < 0.5 ? 0 : 1, wait = 1.2, pt = 0, rallyT = 0;
  const dt = 1 / 60, PLANE = [3, W - 3];
  const half = (p) => PADH / 2 * (p.t.reach ?? 1);
  // the serve: struck from the server's paddle toward the receiver, placed by the server's strategy away from where the
  // receiver stands, at a pace the server controls. Deterministic: it follows from the point number and the paddles.
  const launch = () => {
    const S = P[serve], Rc = P[1 - serve], dir = serve === 0 ? 1 : -1;
    bx = serve === 0 ? 4.5 : W - 4.5; by = S.y;
    const corner = Rc.y < H / 2 ? H - 6 : 6, mix = 0.3 + 0.5 * S.a.strat;
    const ty = by + (corner - by) * mix;
    const sp = 42 + S.a.strat * 8;
    const ang = clamp(Math.atan2(ty - by, W - 9), -0.75, 0.75);
    vx = dir * sp * Math.cos(ang); vy = sp * Math.sin(ang); hits = 0; rallyT = 0;
    for (const p of P) { p.struck = t; p.bounceAt = -9; p.lock = -1; }
  };
  // where a ball at (x, y) moving (vx, vy) will cross the line px, folding the wall bounces back in
  const cross = (x, y, vx0, vy0, px, bounce) => {
    const tt = Math.abs((px - x) / (vx0 || 1e-6)); let yy = y + vy0 * tt;
    if (!bounce) return { y: clamp(yy, 1, H - 1), tt };
    const span = 2 * (H - 2); yy = ((yy - 1) % span + span) % span; yy = yy > H - 2 ? span - yy + 1 : yy + 1;
    return { y: yy, tt };
  };
  while (sets[0] < SETS_WIN && sets[1] < SETS_WIN && t < 3600) {
    t += dt;
    if (wait > 0) { wait -= dt; if (wait <= 0) launch(); }
    else {
      rallyT += dt;
      // sub-steps so a fast ball cannot skip past a paddle between frames
      const steps = Math.max(1, Math.ceil(Math.abs(vx) * dt / 0.75)), h = dt / steps;
      let scored = -1, pendingHit = null;
      for (let s = 0; s < steps && scored < 0; s++) {
        const obx = bx;
        bx += vx * h; by += vy * h;
        let bounced = false;
        if (by < 1) { by = 1 + (1 - by); vy = Math.abs(vy); bounced = true; } else if (by > H - 1) { by = H - 1 - (by - (H - 1)); vy = -Math.abs(vy); bounced = true; }
        if (bounced) { for (const p of P) { p.bounceAt = t; p.lock = -1; } }
        for (let k = 0; k < 2 && scored < 0; k++) {
          const px = PLANE[k], me = P[k], op = P[1 - k];
          const crossed = k === 0 ? (vx < 0 && obx > px && bx <= px) : (vx > 0 && obx < px && bx >= px);
          if (!crossed) continue;
          const hp = half(me), off = (by - me.y) / hp;
          if (Math.abs(off) <= 1) {
            hits++;
            const stretch = Math.abs(off), tired = 1 - me.stamina;
            // pace: each stroke adds pace; a strategist drives harder when the opponent is out of place; a stretched,
            // inaccurate player cannot put pace on the ball
            const oppOut = Math.abs(op.y - by) / H;
            const sp = Math.min(165, Math.hypot(vx, vy) * 1.035 + 1.2 + me.a.strat * 7 * oppOut - stretch * 7 * (1 - me.a.acc));
            // placement: where on the paddle the ball is met sets the angle. Strategy chooses that spot beforehand (the
            // paddle's position); accuracy is how faithfully the stroke goes where the contact says it should
            const maxAng = 0.92 * (0.82 + me.a.strat * 0.22);
            let ang = off * maxAng;
            const err = (1 - me.a.acc) * (0.12 + stretch * 0.5 + tired * 0.35) * 0.3;   // control lost off the sweet spot
            ang += (off >= 0 ? 1 : -1) * err * (off === 0 ? 0 : 1) * (1 - me.a.strat * 0.35);
            ang = clamp(ang, -1.15, 1.15);
            vx = (k === 0 ? 1 : -1) * sp * Math.cos(ang); vy = sp * Math.sin(ang); bx = px + (k === 0 ? 0.01 : -0.01);
            op.struck = t; op.lock = -1;
            me.stamina = clamp(me.stamina - 0.0025 * (sp / 60) - stretch * 0.004, 0.3, 1);
            pendingHit = { e: 'hit', k, hits };
          } else scored = 1 - k;
        }
        if (bx < -2) scored = 1; else if (bx > W + 2) scored = 0;
      }
      if (pendingHit) { yield pendingHit; pendingHit = null; }
      if (scored >= 0) {
        sc[scored]++; pts[scored]++; serve = 1 - scored; wait = 1.2; pt++;
        yield { e: 'point', k: scored, sc: [...sc], sets: [...sets], hits };
        bx = W / 2; by = H / 2; vx = vy = 0;
        for (const p of P) { p.stamina = clamp(p.stamina + 0.25, 0, 1); p.v = 0; p.lag.length = 0; }
        if (sc[scored] >= WIN) {
          sets[scored]++; setScores.push([...sc]);
          yield { e: 'set', k: scored, sets: [...sets], setScore: [...sc], setScores: setScores.map((s) => [...s]) };
          if (sets[scored] < SETS_WIN) { sc = [0, 0]; wait = 2.0; for (const p of P) p.stamina = 1; }
        }
      }
    }
    // each paddle reads the ball in its own time and moves with its own legs
    for (let k = 0; k < 2; k++) {
      const me = P[k], a = me.a, coming = wait <= 0 && (k === 0 ? vx < 0 : vx > 0);
      // perception: reaction decides how long after a strike or bounce the new path is read. Until then the paddle
      // keeps to the read it had.
      const latency = 0.04 + (1 - Math.min(1, a.react)) * 0.24;
      me.lag.push({ bx, by, vx, vy, t }); if (me.lag.length > 40) me.lag.shift();
      if (coming) {
        const since = t - Math.max(me.struck, me.bounceAt);
        if (since >= latency) {
          let seen = me.lag[0]; for (let i = me.lag.length - 1; i >= 0; i--) if (me.lag[i].t <= t - latency) { seen = me.lag[i]; break; }
          const seesBounce = a.react >= 0.3 || t - me.bounceAt > latency;
          const c = cross(seen.bx, seen.by, seen.vx, seen.vy, PLANE[k], seesBounce);
          c.y += (1 - Math.min(1, a.acc)) * (Math.hypot(seen.vx, seen.vy) / 60) * 2.6 * (seen.vy >= 0 ? -1 : 1);   // accuracy: reading a fast ball's line, a loose player misjudges it
          const hp = half(me), op = P[1 - k];
          // strategy: meet the ball off the paddle's centre so the return goes to the corner away from the opponent
          const corner = op.y < H / 2 ? 1 : -1;
          let want = corner * (0.2 + 0.45 * a.strat) * (0.6 + 0.4 * a.acc) * (-0.05);
          // close to the paddle, commit: a stroke is not re-planned in the last moment
          const distToPlane = Math.abs(PLANE[k] - bx), tt = distToPlane / (Math.abs(vx) || 1e-6);
          if (me.lock >= 0 && tt < 0.16) me.aim = me.lockAim;
          else {
            const reachNow = (30 + (me.t.speed ?? 1) * 26) * Math.max(0.01, tt);
            const d0 = Math.abs(c.y - me.y);
            if (d0 > reachNow * 0.75) want *= clamp(1 - (d0 - reachNow * 0.75) / Math.max(1, hp * 1.5), 0, 1);   // tight: just get there
            me.aim = clamp(c.y - want * hp * 0.8, hp, H - hp);
            if (tt < 0.16) { me.lock = pt; me.lockAim = me.aim; }
          }
        }
      } else if (wait <= 0) {
        me.aim = me.aim * 0.97 + (H / 2) * 0.03;   // ball going away: recover toward the middle
        me.lock = -1;
      }
      // legs: acceleration, top sprint, momentum and braking; fatigue from a long rally slows them
      const fat = 0.62 + 0.38 * me.stamina;
      const vmax = (30 + (me.t.speed ?? 1) * 26) * fat, acc = (300 + a.speed * 600) * fat, brake = acc * (0.8 + a.speed * 0.5);
      const d = me.aim - me.y, dir = Math.sign(d);
      const stop = (me.v * me.v) / (2 * brake);
      let wantV;
      if (Math.abs(d) < 0.05 && Math.abs(me.v) < 2) wantV = 0;
      else if (Math.sign(me.v) === dir && stop >= Math.abs(d)) wantV = 0;
      else wantV = dir * vmax;
      const rate = (Math.sign(wantV) !== Math.sign(me.v) || Math.abs(wantV) < Math.abs(me.v) ? brake : acc) * dt;
      me.v += clamp(wantV - me.v, -rate, rate);
      me.y += me.v * dt;
      const lo = PADH / 2, hi = H - PADH / 2; if (me.y < lo) { me.y = lo; me.v = 0; } if (me.y > hi) { me.y = hi; me.v = 0; }
      if (rallyT > 2.5 && wait <= 0) me.stamina = clamp(me.stamina - dt * 0.05 * (1.15 - a.speed * 0.35 - a.strat * 0.25), 0.3, 1);
    }
    yield { e: 'f', t, bx, by, p0: P[0].y, p1: P[1].y, sc: [...sc], sets: [...sets], hits, wait };
  }
  // time called on a rally that never ends: whoever leads takes it; level, the fresher legs
  if (sets[0] === sets[1]) { const k = sc[0] !== sc[1] ? (sc[0] > sc[1] ? 0 : 1) : (P[0].stamina >= P[1].stamina ? 0 : 1); sets[k]++; }
  return { sc: [...sets], setScores, pts, t };
}
export function result(seedKey, A, B) {
  const g = play(seedKey, A, B); let v, longest = 0, last; const S = matchStats();
  while (!(v = g.next()).done) { if (v.value.e === 'point') { longest = Math.max(longest, v.value.hits); S.add(v.value); } last = v.value; }
  return { sc: v.value.sc, setScores: v.value.setScores, pts: v.value.pts, secs: Math.round(v.value.t), longest, last, st: S.out(v.value.sc) };
}
// what a match leaves behind besides the score: quick points (won within three strokes of the serve), the
// longest run of points in a row, the deepest hole each side climbed out of, every rally's length
export function matchStats() {
  const aces = [0, 0], run = [0, 0], best = [0, 0], def = [0, 0], rallies = []; let last = -1;
  return {
    add(e) { const k = e.k; if (e.hits <= 3) aces[k]++; run[k] = last === k ? run[k] + 1 : 1; run[1 - k] = 0; best[k] = Math.max(best[k], run[k]); last = k; rallies.push(e.hits);
      for (const j of [0, 1]) def[j] = Math.max(def[j], e.sc[1 - j] - e.sc[j]); },
    now: () => ({ aces: [...aces], run: [...run], best: [...best], def: [...def], last }),
    out(sc) { const w = sc[0] > sc[1] ? 0 : 1; return { aces, best, def, comeback: def[w], avg: rallies.length ? +(rallies.reduce((a, x) => a + x, 0) / rallies.length).toFixed(1) : 0 }; },
  };
}

// ---- an evening's round: every match played, the table, the money, the wire
// five o'clock: the round is drawn up; from six the matches start one after another, each on its own time
export function kickoff(G) {
  const L = lg(G), s = G.career.s, T = L.teams;
  let pairs = [];
  if (L.phase === 'season') { pairs = L.fixtures[L.round] || []; }
  else if (L.phase === 'semi') pairs = L.semi; else if (L.phase === 'final') pairs = [L.final];
  if (!pairs.length) return;
  L.tonight = { d: s.day, season: L.season, phase: L.phase, round: L.round, m: pairs.map(([a, b]) => { const pa = playerFor(G, T[a], L), pb = playerFor(G, T[b], L), key = `pong:${L.season}:${L.phase}:${L.round}:${a}:${b}`; const fa = formOf(pa), fb = formOf(pb); const secs = result(key, side(T[a], pa, fa), side(T[b], pb, fb)).secs; return { a, b, key, pa: pa.name, pb: pb.name, fa, fb, secs }; }) };
  L.tonight.m.forEach((M, i) => { M.at = KICK0 + i * GAP; M.end = M.at + MATCH_MINS; });
  G.career.wire(`Tonight in the League: ${L.tonight.m.slice(0, 3).map((x) => `${T[x.a].name} v ${T[x.b].name}`).join('; ')}${L.tonight.m.length > 3 ? ' and more' : ''}. The first at six, the rest one after another, live on the League channel.`, 'The Sporting Courier');
}
const pl = (t, nm) => roster(null, t).find((p) => p.name === nm) || roster(null, t)[0];
// one match reaches full time: the result, the table, the gate
export function finishMatch(G, N, M) {
  const L = lg(G), s = G.career.s, C = G.career, T = L.teams;
    const { a, b, key } = M, PA = pl(T[a], M.pa), PB = pl(T[b], M.pb), A = T[a], B = T[b], res = M.played || result(key, side(A, PA, M.fa || 0), side(B, PB, M.fb || 0));   // a match played on court keeps its own score
    try { G.adAuction?.settle(M, A, B); } catch (e) { console.warn('ad settle', e); }   // the home club banks its boards at the price shown, before the result moves it
    (res.sc[0] > res.sc[1] ? PA : PB).w++; (res.sc[0] > res.sc[1] ? PB : PA).l++;
    const win = res.sc[0] > res.sc[1] ? A : B, lose = win === A ? B : A;
    formMark(PA, win === A); formMark(PB, win === B); formMark(win, true); formMark(lose, false);
    try { M.dev = [developPlayer(PA, PB, win === A), developPlayer(PB, PA, win === B)]; } catch (e) { console.warn('develop', e); }
    if (L.phase === 'season') { win.w++; lose.l++; A.pf += res.sc[0]; A.pa += res.sc[1]; B.pf += res.sc[1]; B.pa += res.sc[0]; }
    // the gate and the broadcast: the home side keeps the gate, the League takes a share of everything
    const gate = G.franchiseEcon?.bookGate(A, L, key) ?? Math.round(A.fans * 0.85 * 1.5 * (L.phase === 'season' ? 1 : 2.5)), tv = L.phase === 'final' ? 30000 : L.phase === 'semi' ? 12000 : 4000;
    L.money += Math.round((gate + tv) * 0.2); A.purse += Math.round(gate * 0.8 + tv * 0.4); B.purse += Math.round(tv * 0.4);
    win.value = Math.round(win.value * 1.006); lose.value = Math.round(lose.value * 0.997);
    // a share you hold pays its part of what the side took tonight
    const mine = (x) => (x.shares?.[G.seed.you?.name] || 0) / 100; for (const x of [A, B]) { const cut = Math.round((x === A ? gate * 0.8 + tv * 0.4 : tv * 0.4) * 0.25 * mine(x)); if (cut > 0) { s.cash = (s.cash || 0) + cut; C.log(`Your share in the ${x.name} paid ${fmt(cut)} from tonight\u2019s game.`, 'money'); } }
    M.done = true; M.out = { d: N.d, season: N.season, phase: N.phase, round: N.round, a, b, pa: M.pa, pb: M.pb, fa: M.fa || 0, fb: M.fb || 0, sc: res.sc, key, longest: res.longest, secs: res.secs, st: res.st, ...(M.played?.onCourt ? { onCourt: true } : {}), ...(M.dev ? { dev: M.dev.map((x) => x.gain) } : {}) };
    try { keepStats(G, L, M.out, PA, PB, A, B); } catch (e) { console.warn('league stats', e); }
    L.results.unshift(M.out); if (L.results.length > 120) L.results.length = 120;
    // full time is news only where someone cares: your state's side, or a side you hold a share in
    const care = [A, B].some((x) => x.st === (G.seed.you?.state) || (x.shares?.[G.seed.you?.name] || 0) > 0);
    if (care) C.wire(`Full time: ${win.name} beat ${lose.name}, ${Math.max(...res.sc)}\u2013${Math.min(...res.sc)}.`, 'The Sporting Courier');
    bus.emit('league');
}
// the last match done: the round is over

// every player's and every side's numbers, and the League's records, kept from each match as it ends
export function keepStats(G, L, o, PA, PB, A, B) {
  const st = o.st || { aces: [0, 0], best: [0, 0], def: [0, 0], comeback: 0 }, w = o.sc[0] > o.sc[1] ? 0 : 1, C = G.career;
  if (o.exhibition) try { formMark(PA, w === 0); formMark(PB, w === 1); developPlayer(PA, PB, w === 0); developPlayer(PB, PA, w === 1); } catch (e) { console.warn('develop', e); }
  [[PA, A, 0], [PB, B, 1]].forEach(([p, t, k]) => {
    const q = p.st ||= { mp: 0, pf: 0, pa: 0, aces: 0, long: 0, cb: 0, run: 0, bestRun: 0 };
    q.mp++; q.pf += o.sc[k]; q.pa += o.sc[1 - k]; q.aces += st.aces[k]; q.long = Math.max(q.long, o.longest || 0); if (k === w && st.comeback >= 4) q.cb++;
    q.run = k === w ? Math.max(1, q.run + 1) : Math.min(-1, q.run - 1); q.bestRun = Math.max(q.bestRun, q.run);
    const ts = t.ls ||= { form: [], run: 0, long: 0, aces: 0, bestRun: 0, mp: 0 };
    ts.mp++; ts.form.unshift(k === w ? 'W' : 'L'); ts.form.length = Math.min(ts.form.length, 5); ts.run = k === w ? Math.max(1, ts.run + 1) : Math.min(-1, ts.run - 1); ts.bestRun = Math.max(ts.bestRun, ts.run); ts.long = Math.max(ts.long, o.longest || 0); ts.aces += st.aces[k];
  });
  const R = L.rec ||= {}, T = L.teams, W = w === 0 ? A : B, Lo = w === 0 ? B : A, WP = w === 0 ? PA : PB, when = { d: o.d, season: o.season };
  const beat = (key, n, what, row) => { if (n > (R[key]?.n ?? 0)) { const had = R[key]; R[key] = { n, ...row, ...when }; if (had && key !== 'season' && (L.results?.length || 0) >= 40 && (key !== 'streak' || n >= 5)) C.wire(`A League record: ${what}. The old mark was ${had.n}.`, 'The Sporting Courier'); return true; } return false; };
  beat('rally', o.longest || 0, `a rally of ${o.longest} strokes, ${o.pa} and ${o.pb}, ${A.name} v ${B.name}`, { who: `${o.pa} and ${o.pb}`, m: `${A.name} v ${B.name}` });
  beat('margin', Math.abs(o.sc[0] - o.sc[1]), `${W.name} beat ${Lo.name} by ${Math.abs(o.sc[0] - o.sc[1])}`, { who: W.name, m: `${Math.max(...o.sc)}\u2013${Math.min(...o.sc)} over ${Lo.name}` });
  beat('aces', Math.max(...st.aces), `${st.aces[0] >= st.aces[1] ? o.pa : o.pb} won ${Math.max(...st.aces)} quick points in one match`, { who: st.aces[0] >= st.aces[1] ? o.pa : o.pb, m: `${A.name} v ${B.name}` });
  beat('comeback', st.comeback || 0, `${WP.name} came back from ${st.comeback} down to win`, { who: WP.name, m: `for the ${W.name} against ${Lo.name}` });
  beat('streak', W.ls?.run || 0, `the ${W.name} have won ${W.ls?.run} in a row`, { who: W.name });
  if (L.phase === 'season') beat('season', W.pf, `the ${W.name} have scored ${W.pf} points this season`, { who: W.name });
}

export function fulltime(G) {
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
    try { seasonAwards(G, L, champ); } catch (err) { console.warn('awards', err); }
    for (const x of T) { x.w = x.l = x.pf = x.pa = 0; x.form = []; } try { ageSeason(L); } catch (e) { console.warn('age', e); } L.season++; fixtures(L); }
  // general managers deal among themselves: a fair-looking swap now and then
  { const r2 = rng('gm:' + s.day); if (r2() < 0.18) { const i = Math.floor(r2() * T.length), j = (i + 1 + Math.floor(r2() * (T.length - 1))) % T.length, A = T[i], B = T[j];
    if (A.players?.length && B.players?.length && !control(G, A) && !control(G, B)) { const a2 = Math.floor(r2() * A.players.length), b2 = Math.floor(r2() * B.players.length), PA = A.players[a2], PB = B.players[b2];
      if (Math.abs(tradeValue(PA) - tradeValue(PB)) < 6) { A.players[a2] = PB; B.players[b2] = PA; C.wire(`Trade in the League: ${PA.name} to the ${B.name}, ${PB.name} to the ${A.name}.`, 'The Sporting Courier'); } } } }
  // owners trade: now and then a side changes hands among those with the money
  const r = rng('trade:' + s.day), civ = (G.seed.people || []).filter((p) => p.kind === 'civ');
  if (r() < 0.12 && civ.length) { const x = T[Math.floor(r() * T.length)], top0 = Object.entries(x.shares).sort((p, q) => q[1] - p[1])[0]; if (top0 && top0[0] !== G.seed.you?.name && top0[1] >= 50) { const buyer = civ[Math.floor(r() * civ.length)].name; if (buyer !== top0[0]) { delete x.shares[top0[0]]; x.shares[buyer] = (x.shares[buyer] || 0) + top0[1]; x.owner = buyer; C.wire(`${buyer} buys control of the ${x.name} from ${top0[0]}, at about ${fmt(x.value * top0[1] / 100)}.`, 'The Sporting Courier'); } } }
  bus.emit('league');
}
// the season's honours: the champion, the player of the season, the top scorer and the longest rally. L.base holds each
// player's numbers as the season began, so only this season counts
function seasonAwards(G, L, champ) {
  const all = L.teams.flatMap((t) => (t.players || []).map((p) => { const b = L.base?.[p.name] || {}, q = p.st || {}; return { p, t, mp: (q.mp || 0) - (b.mp || 0), diff: (q.pf || 0) - (q.pa || 0) - ((b.pf || 0) - (b.pa || 0)), pts: (q.pf || 0) - (b.pf || 0) }; })).filter((x) => x.mp > 0);
  const by = (k) => all.slice().sort((a, b) => b[k] - a[k])[0];
  const mvp = by('diff'), top = by('pts');
  (L.awards ||= []).unshift({ season: L.season, champion: champ.name, mvp: mvp ? `${mvp.p.name} (${mvp.t.name})` : '', scorer: top ? `${top.p.name}, ${top.pts} points` : '' });
  if (L.awards.length > 12) L.awards.length = 12;
  const a = L.awards[0];
  milestone(G, `Season ${L.season} honours: ${champ.name} champions${a.mvp ? `; player of the season ${a.mvp}` : ''}${a.scorer ? `; top scorer ${a.scorer}` : ''}`, 'The Sporting Courier');
  L.base = Object.fromEntries(L.teams.flatMap((t) => (t.players || []).map((p) => [p.name, { mp: p.st?.mp || 0, pf: p.st?.pf || 0, pa: p.st?.pa || 0 }])));
}

// ---- the Pong Classic: the Military College against the Naval Academy, once at mid-season and again the afternoon
// before the final, played on the Kings Bend Ground before the League takes it
const CLASSIC_AT = 16 * 60;
const CLASSIC_MORNING = 7 * 60;
const classicKey = (C) => 'pongclassic:' + C.key;
// the Classic on today's list (the phone's Schedule, the diary and the ticker read career.s.events)
function classicDiary(G, C, m) {
  const s = G.career.s; if (!Array.isArray(s.events)) s.events = [];
  const key = classicKey(C); let ev = s.events.find((e) => e.key === key);
  if (C.d !== s.day) { if (ev) s.events = s.events.filter((e) => e.key !== key); return; }
  const state = C.done || m >= C.end ? 'done' : m >= C.at ? 'active' : 'pending';
  const d = (state === 'done' ? 'Played' : state === 'active' ? 'Under way now' : 'First serve ' + fmtM(C.at)) + ' at the Kings Bend Ground. The Military College in crimson against the Naval Academy in navy and gold.';
  if (!ev) s.events.push({ key, t: 'The Pong Classic: Military College v Naval Academy', d, hour: C.at / 60, room: 'stadium', by: 'The Sporting Courier', state });
  else { ev.state = state; ev.d = d; ev.hour = C.at / 60; }
}
function classicTick(G, L, m) {
  const s = G.career.s, C = L.classic;
  if (C && C.d === s.day) {
    try { classicDiary(G, C, m); } catch (e) { console.warn('classic diary', e); }
    if (!C.done) {
      // a morning notice, a reminder half an hour before first serve, and the call at first serve
      if (!C.noticed && m >= CLASSIC_MORNING && m < C.at - 30) { C.noticed = true; G.ui?.toast?.(`Today at the Kings Bend Ground: the Pong Classic, Military College v Naval Academy, first serve ${fmtM(C.at)}.`, 'gold', 7000); }
      if (!C.reminded && m >= C.at - 30 && m < C.at) { C.reminded = true; G.ui?.toast?.(`In ${Math.max(1, Math.ceil(C.at - m))} minutes at the Kings Bend Ground: the Pong Classic, Military College v Naval Academy, first serve ${fmtM(C.at)}.`, 'gold', 7000); }
      if (!C.called && m >= C.at && m < C.end) { C.called = true; G.ui?.toast?.('The Pong Classic is under way at the Kings Bend Ground: Military College v Naval Academy. First serve!', 'gold', 7000); }
    }
  } else if (C && Array.isArray(s.events) && s.events.some((e) => e.key === classicKey(C))) s.events = s.events.filter((e) => e.key !== classicKey(C));
  if (C && !C.done) {
    if ((s.day !== C.d || m >= C.end) && G._courtHold !== C.key) finishClassic(G, L);
    return;
  }
  // scheduled from the morning, so the day ahead is known before noon
  if (m < CLASSIC_MORNING || m >= 21 * 60 || C?.d === s.day) return;
  const today = L.tonight?.d === s.day ? L.tonight : s.leagueDay === s.day ? null : L; if (!today) return;
  const tag = today.phase === 'season' && today.round === Math.floor(L.fixtures.length / 2) ? 'mid' : today.phase === 'final' ? 'final' : null;
  if (!tag) return;
  const k = L.season + ':' + tag; if ((L.classicHeld ||= []).includes(k)) return;
  L.classicHeld.push(k);
  const T = classicTeams(G, L.season), i = tag === 'mid' ? 0 : 1, LN = L.court?.lineup || {}, pa = T.college.players.find((p) => p.name === LN.college) || T.college.players[i], pb = T.naval.players.find((p) => p.name === LN.naval) || T.naval.players[i], key = `classic:${k}`;
  const secs = result(key, side(T.college, pa), side(T.naval, pb)).secs, at = Math.max(CLASSIC_AT, Math.ceil(m) + 2);
  L.classic = { d: s.day, season: L.season, round: today.round, tag, phase: 'classic', classic: true, key, a: 'college', b: 'naval', pa: pa.name, pb: pb.name, secs, at, end: at + MATCH_MINS, done: false };
  G.career.wire(`Today at the Kings Bend Ground, the Pong Classic: the Military College in crimson against the Naval Academy in navy and gold, first serve ${fmtM(at)}. ${rivalryBeat(G, T)}.`, 'The Sporting Courier');
  try { classicDiary(G, L.classic, m); } catch (e) { console.warn('classic diary', e); }
  if (m >= at - 30 && m < at) { L.classic.reminded = true; G.ui?.toast?.(`In ${Math.max(1, Math.ceil(at - m))} minutes at the Kings Bend Ground: the Pong Classic, Military College v Naval Academy, first serve ${fmtM(at)}.`, 'gold', 7000); }
  else if (m < at - 30) { L.classic.noticed = true; G.ui?.toast?.(`Today at the Kings Bend Ground: the Pong Classic, Military College v Naval Academy, first serve ${fmtM(at)}.`, 'gold', 7000); }
  bus.emit('league');
}
export function finishClassic(G, L) {
  const C = L.classic, T = classicTeams(G, C.season), PA = pl(T.college, C.pa), PB = pl(T.naval, C.pb), res = C.played || result(C.key, side(T.college, PA), side(T.naval, PB));
  const w = res.sc[0] > res.sc[1] ? 'college' : 'naval', l = w === 'college' ? 'naval' : 'college', sc = `${Math.max(...res.sc)}\u2013${Math.min(...res.sc)}`;
  const S = navalOf(G).series; S[w]++; S.log.unshift({ d: C.d, season: C.season, winner: T[w].name, sc }); if (S.log.length > 12) S.log.length = 12;
  try { const cw = res.sc[0] > res.sc[1]; formMark(PA, cw); formMark(PB, !cw); developPlayer(PA, PB, cw, { classic: true }); developPlayer(PB, PA, !cw, { classic: true }); } catch (e) { console.warn('develop', e); }
  C.done = true; C.out = { ...C, sc: res.sc, longest: res.longest, secs: res.secs, st: res.st, out: undefined };
  milestone(G, `The ${T[w].name} beat the ${T[l].name} ${sc} in the Pong Classic. ${seriesLine(G)}`, 'The Sporting Courier');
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
  return `The League (the paddle game everyone follows; first to eleven): last night ${last.join('; ')}.${mine >= 0 ? ` Your state's side, the ${tb[mine].name}, are ${mine + 1}${['st', 'nd', 'rd'][mine] || 'th'} of ${tb.length} (${tb[mine].w} won, ${tb[mine].l} lost).` : ''} Only talk about these real results, never invented ones.${G.career.s.naval?.series?.log?.length ? ` The Pong Classic between the Military College and the Naval Academy: ${seriesLine(G)}.` : ''}`;
}

// ---- the television: watch a match stroke by stroke
// a cadet or a midshipman at the foot of the picture, in their own academy's dress
export function drawUniform(c, x, y, acad) {
  const U = UNIFORMS[acad], hx = (n) => '#' + n.toString(16).padStart(6, '0');
  c.save(); c.translate(x, y);
  c.fillStyle = hx(U.coat); c.beginPath(); c.moveTo(-26, 26); c.quadraticCurveTo(-27, -12, 0, -16); c.quadraticCurveTo(27, -12, 26, 26); c.closePath(); c.fill();
  c.strokeStyle = U.alt; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = hx(U.facing); c.fillRect(-7, -16, 14, 6);
  c.fillStyle = U.alt; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, -5 + i * 8, 2, 0, 7); c.fill(); }
  c.fillStyle = '#d9a982'; c.beginPath(); c.arc(0, -27, 11, 0, 7); c.fill();
  c.fillStyle = acad === 'naval' ? '#f4f1e6' : hx(U.coat); c.fillRect(-13, -44, 26, 10);
  c.fillStyle = hx(U.facing); c.fillRect(-13, -36, 26, 4); c.fillStyle = '#111'; c.fillRect(-10, -32, 20, 3);
  if (acad === 'naval') { c.fillStyle = U.alt; c.font = '12px serif'; c.textAlign = 'center'; c.fillStyle = '#1f4a8a'; c.fillText('\u2693', 0, -36); }
  c.restore();
}
// the booth: the voice of the League channel and the old player beside them, the same two all season
function booth(G) { const r = rng('booth:' + (G.seed.from?.seedNo ?? 0)), N1 = NAMES.yankee, N2 = NAMES.midlands, nm = (N) => N[0][Math.floor(r() * N[0].length)] + ' ' + N[1][Math.floor(r() * N[1].length)];
  return [{ name: nm(N1), role: 'calling the game' }, { name: nm(N2), role: 'four seasons a player, now beside the microphone' }]; }

export function watchMatch(G, res) {
  const L = lg(G), T = L.teams; res = res || L.results[0]; if (!res) { G.ui.toast('No game has been played yet this season. They play every evening from six.'); return; }
  if (res.classic) { const CT = classicTeams(G, res.season); return watch(G, res, L, CT.college, CT.naval); }
  return watch(G, res, L, T[res.a], T[res.b]);
}
function watch(G, res, L, A0, B0) {
  const T = L.teams, PA = pl(A0, res.pa), PB = pl(B0, res.pb), A = PA ? side(A0, PA, res.fa || 0) : A0, B = PB ? side(B0, PB, res.fb || 0) : B0;
  const m = ((G.clock.minute % 1440) + 1440) % 1440, live = !!res.live && m >= res.at && m < res.end, skip = live ? Math.max(0, Math.floor((m - res.at) / RATE * 60)) : 0;
  const you = G.seed.you?.name, yourSide = [A0, B0].find((x) => (x.shares?.[you] || 0) >= 50) || null;
  const [CALL, COL] = booth(G), r = rng('tv:' + res.key + ':' + (live ? 'live' : 'rp')), pick = (a) => a[Math.floor(r() * a.length)];
  const fn = (p) => (p?.name || '').split(' ')[0], ln = (p) => (p?.name || '').split(' ').slice(1).join(' ') || fn(p);
  const nick = (t) => t.name.replace(t.st + ' ', ''), P = [PA, PB], S = [A0, B0];
  const pos = (t) => { const i = standings(G).findIndex((x) => x.id === t.id); return i + 1; };
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
  document.getElementById('pongtv')?.remove();
  G._tvHold = true; G.input?.releaseLock?.();
  const box = el('div', { id: 'pongtv', style: { position: 'fixed', inset: '0', background: 'rgba(5,6,8,.97)', zIndex: 60, display: 'flex', alignItems: 'stretch', justifyContent: 'center', gap: '14px', padding: '14px', color: '#f0e6d2', font: '14px var(--sans,system-ui)', flexWrap: 'wrap', overflow: 'auto' } });
  const col = el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', flex: '1 1 560px', maxWidth: 'min(820px, calc((100vh - 270px) * 1.667))' } });
  const head = el('div', { style: { font: '600 18px var(--serif,Georgia,serif)', textAlign: 'center' } }, `${A0.name}  v  ${B0.name}`, el('div', { style: { font: '400 13px var(--sans,system-ui)', opacity: 0.85, marginTop: '3px' } }, `${PA?.name || ''} \u00b7 ${PB?.name || ''}`));
  const sub = el('div', { style: { opacity: 0.75, fontSize: '12.5px' } }, `${live ? '\u25cf LIVE \u00b7 ' : res.live ? '' : 'Replay \u00b7 '}${res.classic ? 'The Pong Classic' : 'The League'} \u00b7 ${res.classic ? 'Military College v Naval Academy' : res.phase === 'season' ? 'round ' + (res.round + 1) : res.phase === 'semi' ? 'semi-final' : 'the final'} \u00b7 season ${res.season} \u00b7 day ${res.d}`);
  const cv = el('canvas', { width: 800, height: 480, style: { width: '100%', borderRadius: '14px', border: '10px solid #2a241e', boxShadow: '0 0 60px rgba(120,180,255,.15)' } });
  // the numbers beside the picture: each player's season, tonight's aces and run, the rally
  const statBox = el('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '4px 14px', width: '100%', fontSize: '12px', background: 'rgba(255,255,255,.04)', borderRadius: '10px', padding: '8px 12px' } });
  // the commentary: a nameplate and the line, as the meetings have it
  const plate = el('div', { style: { font: '600 13px var(--sans,system-ui)', color: 'var(--gold,#e8c46a)' } }), roleEl = el('span', { style: { font: '400 11.5px var(--sans,system-ui)', opacity: 0.7, marginLeft: '6px', color: '#d9d2c2' } }), lineEl = el('div', { style: { fontSize: '15px', lineHeight: 1.45, marginTop: '3px', minHeight: '2.9em' } });
  const comm = el('div', { style: { width: '100%', background: 'rgba(20,18,15,.9)', border: '1px solid rgba(232,196,106,.25)', borderRadius: '12px', padding: '10px 14px' } }, el('div', null, plate, roleEl), lineEl);
  let speed = 1;
  const bar = el('div', { style: { display: 'flex', gap: '8px' } }, live ? null : el('button', { class: 'btn small', onclick: (e) => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; e.target.textContent = `Speed \u00d7${speed}`; } }, 'Speed \u00d71'), el('button', { class: 'btn small', onclick: () => stop() }, 'Turn it off'));
  col.append(head, sub, cv, statBox, comm, bar);
  // the Vox, live: whoever is watching says so, and you can say something back
  const feed = el('div', { style: { flex: '0 1 320px', minWidth: '260px', maxHeight: 'calc(100vh - 28px)', display: 'flex', flexDirection: 'column', background: 'rgba(255,255,255,.04)', borderRadius: '12px', overflow: 'hidden' } });
  const fhead = el('div', { style: { padding: '8px 12px', font: '600 12px var(--sans,system-ui)', letterSpacing: '.08em', textTransform: 'uppercase', borderBottom: '1px solid rgba(255,255,255,.08)' } }, 'Vox \u00b7 live');
  const wcount = el('span', { style: { float: 'right', opacity: 0.7, textTransform: 'none', letterSpacing: 0, fontWeight: 400 } });
  fhead.append(wcount);
  const list = el('div', { style: { flex: '1', overflowY: 'auto', padding: '6px 10px', fontSize: '12.5px', lineHeight: 1.4 } });
  const inp = el('input', { type: 'text', maxLength: 200, placeholder: 'Say something to everyone watching\u2026', style: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', background: 'rgba(0,0,0,.35)', color: '#f0e6d2', border: 'none', borderTop: '1px solid rgba(255,255,255,.08)', font: 'inherit' } });
  feed.append(fhead, list, inp);
  box.append(col, feed); document.body.append(box); G._noMenuOnUnlock = true; G._watchingMatch = true; try { document.exitPointerLock?.(); } catch (e) { }

  // who is watching: the people in the world who chose to, and those at home in the two states
  const watchers = () => { const key = res.key;
    if (!live) return (G.cast?.list || []).filter((n) => n.p && n.state !== 'gone' && (/home|lunch|friends|talking|river|wander|air/.test(n.doing || '') || ['town', 'wander', 'tourist'].includes(n.role))).slice(0, 8);
    let w = (G.cast?.list || []).filter((n) => n.p && n.watching === key);
    if (w.length < 6) { const homeOf = (n) => n.p?.state; const more = (G.cast?.list || []).filter((n) => n.p && !w.includes(n) && n.state === 'gone' && [A0.st, B0.st].includes(homeOf(n))).slice(0, 10 - w.length);
      for (const n of more) { n.watching = key; n.doing = `at home, watching the League: ${A0.name} v ${B0.name}`; } w = w.concat(more); }
    return w; };
  let VW = watchers();
  const sideOf = (n) => (n.p?.state === A0.st ? 0 : n.p?.state === B0.st ? 1 : (n.seed % 2));
  const handle = (n) => (n.p?.name || n.name || 'Someone');
  const posts = [];
  const post = (who, t, mine) => { const row = el('div', { style: { padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.04)' } }, who && !mine ? el('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: S[sideOf(who)].col, border: '1px solid rgba(255,255,255,.5)', marginRight: '5px', verticalAlign: '1px' } }) : null, el('b', { style: { color: mine ? 'var(--gold,#e8c46a)' : '#e9e2d2', marginRight: '6px' } }, mine ? (you || 'You') : handle(who)), who && !mine ? el('span', { style: { opacity: 0.55, fontSize: '11px', marginRight: '6px' } }, who.p?.state || '') : null, t);
    list.append(row); posts.push({ who, t, mine }); while (list.children.length > 80) list.firstChild.remove(); list.scrollTop = list.scrollHeight; };
  // the live scene, for commentary: your remarks go on the commentary plate and into the feed as scene commentary
  const scene = G._pongLive = {
    a: A0.name, b: B0.name, pa: PA?.name, pb: PB?.name, classic: !!res.classic, live,
    score: () => [...(st?.sc || [0, 0])], rally: () => (st && st.wait <= 0 ? st.hits || 0 : 0), done: () => done, watchers: () => VW.slice(),
    comment: (who, t, snap) => { const sc = st?.sc || [0, 0]; say({ name: who, role: 'commentary, watching with us' }, `“${t}”`, true); post(null, `${t}  · commentary at ${sc[0]}–${sc[1]}`, true); },
    reply: (n, t) => post(n, t, false),
    booth: (t) => say(COL, t),
  };
  wcount.textContent = `${VW.length.toLocaleString('en-US')} here \u00b7 ${(Math.round((A0.fans + B0.fans) * (live ? 1 : 0.2)) || 0).toLocaleString('en-US')} watching`;

  const g = play(res.key, A, B), x = cv.getContext('2d'); let raf = 0, last = performance.now(), acc = 0, st = null, done = false;
  const MS = matchStats();
  for (let i = 0; i < skip; i++) { const v = g.next(); if (v.done) { done = true; break; } if (v.value.e === 'f') st = v.value; else if (v.value.e === 'point') MS.add(v.value); }
  const SX = 800 / W, SY = 480 / H;
  // the booth's lines: one voice at a time, the important ones at once, the rest when the last has had time to land
  let sayUntil = 0, queue = [];
  const say = (who, t, urgent = false) => { const now = performance.now(); if (urgent || now >= sayUntil) { plate.textContent = who.name; roleEl.textContent = who.role; lineEl.textContent = t; sayUntil = now + Math.min(5200, 1400 + t.length * 38) / Math.max(1, speed); queue = []; } else if (queue.length < 2) queue.push([who, t]); };
  const recA = (p) => `${p?.w || 0} won, ${p?.l || 0} lost`;
  const rec = L.rec || {};
  // before the first ball
  if (live && skip) say(CALL, `And we join it in progress here: ${A0.name} ${st?.sc?.[0] ?? 0}, ${B0.name} ${st?.sc?.[1] ?? 0}. ${pick(['Plenty of time left.', 'Settle in.', 'You have not missed the best of it.'])}`, true);
  else if (res.classic) { say(CALL, `Welcome to the Kings Bend Ground for the Pong Classic. The cadets of the Military College in olive and crimson, the midshipmen of the Naval Academy in navy and gold. ${PA.name} against ${PB.name}. Best of three sets.`, true);
    queue.push([COL, `${seriesLine(G)}. ${rivalryBeat(G, { college: A0, naval: B0 }, r)}.`]); }
  else { say(CALL, `Good evening, and welcome to ${A0.st}. The ${A0.name} against the ${B0.name}, ${A0.name} ${ord(pos(A0))} in the table, ${B0.name} ${ord(pos(B0))}. ${PA?.name} for the home side, ${PB?.name} for the visitors. Best of three sets.`, true);
    queue.push([COL, (() => { const ra = rating(PA), rb = rating(PB), fav = ra >= rb ? PA : PB, dog = fav === PA ? PB : PA; return `${fn(fav)} comes in at ${recA(fav)}. ${Math.abs(ra - rb) < 4 ? 'There is nothing between these two on paper.' : `${fn(dog)} will want the rallies short; the longer it goes, the more it favours ${fn(fav)}.`}${yourSide ? ` The ${nick(yourSide)}\u2019s owners will be watching this one closely.` : ''}`; })()]); }
  // the Vox: a line from someone watching, in their own words for their own side
  const cheer = (k, e, n) => {
    const mineSide = sideOf(n) === k, p = P[k], o = P[1 - k], sc = e?.sc || st?.sc || [0, 0];
    const diff = sc[k] - sc[1 - k], fromSt = n?.p?.state || S[sideOf(n)]?.st || "the stands";
    if (mineSide) {
      return diff >= 3
        ? `${fn(p)} stretching it to ${sc[k]}–${sc[1 - k]} — ${fromSt} loves this!`
        : diff < 0
        ? `Huge point back for ${nick(S[k])} (${sc[k]}–${sc[1 - k]}), keep pushing ${fn(p)}!`
        : `${fn(p)} puts ${nick(S[k])} at ${sc[k]}–${sc[1 - k]} — ${ln(o)} felt that one!`;
    }
    return diff >= 3
      ? `${fn(o)} down ${sc[1 - k]}–${sc[k]} now — ${nick(S[1 - k])} need a timeout!`
      : `Tough exchange against ${fn(p)} (${sc[k]}–${sc[1 - k]}), answer right back ${fn(o)}.`;
  };
  const chatter = () => { if (!VW.length) return; const n = VW[Math.floor(r() * VW.length)], k = sideOf(n), sc = st?.sc || [0, 0];
    post(n, pick([`watching from ${n.p?.state || 'home'}`, `${nick(S[k])} all the way`, `${sc[0]}\u2013${sc[1]}, still anybody\u2019s`, `${fn(P[k])} looks sharp tonight`, `my whole street has this on`, `can\u2019t believe it\u2019s a school night`, `who has the ${nick(S[1 - k])}? anyone?`, `${COL.name.split(' ')[1]} talks too much`, `the ${A0.st} crowd is loud tonight`])); };
  // you speak: your remark is commentary on this moment of the match, and the people watching answer it as that
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key !== 'Enter') return; const t = inp.value.trim(); if (!t) return; inp.value = '';
    import('./commentary.js').then((m) => m.sceneComment(G, t, G.player, m.sceneNow(G) || null)).catch((er) => { console.warn('commentary', er); post(null, t, true); });
  });
  inp.addEventListener('keyup', (e) => e.stopPropagation());

  const drawStats = () => { const now = MS.now(), sc = st?.sc || [0, 0]; statBox.innerHTML = '';
    const cell = (k) => el('div', { style: { textAlign: k ? 'right' : 'left' } }, el('div', { style: { fontWeight: 600 } }, el('span', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '2px', background: S[k].col, border: '1px solid rgba(255,255,255,.5)', margin: k ? '0 0 0 6px' : '0 6px 0 0', verticalAlign: '0', float: k ? 'right' : 'none' } }), P[k]?.name || S[k].name), el('div', { style: { opacity: 0.8 } }, `${recA(P[k])} this season \u00b7 ${nick(S[k])}${res.classic ? '' : ' ' + ord(pos(S[k]))}`), el('div', { style: { opacity: 0.8 } }, `quick points ${now.aces[k]} \u00b7 best run ${now.best[k]}${now.run[k] >= 3 ? ` \u00b7 on a run of ${now.run[k]}` : ''}`));
    const sets = st?.sets || [0, 0]; statBox.append(cell(0), el('div', { style: { textAlign: 'center', alignSelf: 'center', opacity: 0.85 } }, el('div', { style: { font: '700 20px Georgia,serif' } }, `${sc[0]}\u2013${sc[1]}`), el('div', { style: { fontSize: '11px', color: '#e8c46a', fontWeight: 600 } }, `SETS ${sets[0]}\u2013${sets[1]} \u00b7 BEST OF 3`), el('div', { style: { fontSize: '11px' } }, st && st.wait <= 0 ? `rally ${st.hits}` : 'between points')), cell(1)); };
  const draw = () => {
    x.fillStyle = '#0d1512'; x.fillRect(0, 0, 800, 480);
    x.strokeStyle = 'rgba(240,230,210,.25)'; x.setLineDash([8, 10]); x.beginPath(); x.moveTo(400, 0); x.lineTo(400, 480); x.stroke(); x.setLineDash([]);
    if (st) {
      x.fillStyle = A.col; x.fillRect(3 * SX - 6, (st.p0 - PADH / 2 * A.reach) * SY, 10, PADH * A.reach * SY);
      x.fillStyle = B.col; x.fillRect((W - 3) * SX - 4, (st.p1 - PADH / 2 * B.reach) * SY, 10, PADH * B.reach * SY);
      if (st.wait <= 0) { x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(st.bx * SX, st.by * SY, 7, 0, 7); x.fill(); }
      x.font = '700 54px Georgia,serif'; x.textAlign = 'center'; x.fillStyle = '#efe6d3'; x.fillText(st.sc[0], 330, 70); x.fillText(st.sc[1], 470, 70); x.fillStyle = A.col; x.fillRect(306, 82, 48, 5); x.fillStyle = B.col; x.fillRect(446, 82, 48, 5);
      const s2 = st.sets || [0, 0]; x.font = '700 15px system-ui, sans-serif'; x.fillStyle = '#e8c46a'; x.fillText(`SETS  ${s2[0]} – ${s2[1]}`, 400, 108);
      if (res.classic) [A0, B0].forEach((t, k) => drawUniform(x, k ? 752 : 48, 452, t.acad));
      if (st.wait <= 0 && st.hits >= 6) { x.font = '600 16px system-ui, sans-serif'; x.fillStyle = 'rgba(240,230,210,.7)'; x.fillText(`rally ${st.hits}`, 400, 462); }
    }
  };
  // what the booth makes of each moment
  let lead = -1, nPts = 0, colourAt = 3, recordCalled = false;
  const onPoint = (e) => { MS.add(e); const now = MS.now(), k = e.k, p = P[k], o = P[1 - k], sc = e.sc; nPts++;
    const lead2 = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1, mp = Math.max(...sc) === WIN - 1 && sc[0] !== sc[1];
    let t;
    if (e.hits === 0) t = pick([`${fn(p)} serves and ${fn(o)} never sees it. An ace.`, `Straight past ${ln(o)}! Never laid a paddle on it.`, `Untouched. ${fn(p)} with the ace.`]);
    else if (e.hits >= 16) t = `${fn(p)} wins a rally of ${e.hits}! ${pick(['Breathe, everybody.', 'The crowd is on its feet.', 'What a point.'])}`;
    else if (now.run[k] >= 4) t = `That is ${now.run[k]} in a row for ${fn(p)}. ${pick([`${ln(o)} needs something, anything.`, `The ${nick(S[1 - k])} bench is very quiet.`, 'This is a proper run.'])}`;
    else if (lead2 !== lead && lead !== -1 && lead2 !== -1) t = `${fn(p)} takes the lead, ${sc[k]}\u2013${sc[1 - k]}!`;
    else if (lead2 === -1 && Math.max(...sc) >= 5) t = `Level again at ${sc[0]} all.${now.def[k] >= 3 ? ` ${fn(p)} was ${now.def[k]} down.` : ''}`;
    else t = pick([`${fn(p)} takes it. ${sc[0]}\u2013${sc[1]}.`, `Point ${nick(S[k])}. ${sc[0]}\u2013${sc[1]}.`, `${ln(o)} gets a paddle to it but no more. ${sc[0]}\u2013${sc[1]}.`, `${fn(p)}${e.hits > 8 ? ` after ${e.hits} strokes` : ''}. ${sc[0]}\u2013${sc[1]}.`]);
    if (mp) t += ` Match point, ${fn(P[sc[0] > sc[1] ? 0 : 1])}.`;
    say(CALL, t, e.hits === 0 || e.hits >= 16 || mp || now.run[k] >= 4);
    lead = lead2 === -1 ? lead : lead2;
    if (nPts >= colourAt) { colourAt = nPts + 3 + Math.floor(r() * 3); const tr = S.map((t2) => t2.ls?.form?.join('') || '');
      queue.push([COL, pick([`${fn(p)} is doing what ${p?.st?.mp ? `won them ${p.w} matches this season` : 'they do best'}: keeping ${fn(o)} moving.`, `${fn(o)} has to stop going for the corners. The percentages are not there.`, tr[k] ? `The ${nick(S[k])} have gone ${tr[k].split('').join('-')} in their last ${tr[k].length}. Form like that does not lie.` : `You can see why the ${nick(S[k])} picked ${fn(p)} tonight.`, `${fn(o)}\u2019s reach is the thing to watch: ${o?.reach > 1 ? 'long arms, and they know it' : 'they cover less court than most, so they have to read it early'}.`, now.aces[k] >= 3 ? `${now.aces[k]} quick points already. ${fn(p)} is finishing them early tonight.` : `I played in this building. It is louder than it looks on the set.`])]); }
    // the Vox reacts to the point
    if (VW.length && r() < 0.85) { const fans = VW.filter((n) => sideOf(n) === k), foes = VW.filter((n) => sideOf(n) !== k); const n = (r() < 0.65 && fans.length ? fans : foes.length ? foes : VW)[Math.floor(r() * (fans.length || VW.length))] || VW[0]; if (n) post(n, cheer(k, e, n)); }
    if (VW.length > 2 && (e.hits >= 12 || now.run[k] >= 4 || mp)) { const n = VW[Math.floor(r() * VW.length)]; post(n, e.hits >= 12 ? pick(['WHAT A RALLY', 'i stood up for that', 'my heart', 'how long was that']) : mp ? pick(['here we go', 'can\u2019t watch', 'one more']) : pick(['this run though', 'unreal', 'someone stop them'])); }
    drawStats(); };
  const onHit = (e) => { const n = e.hits, recN = rec.rally?.n || 0;
    if (recN && n >= recN - 2 && n <= recN && !recordCalled) say(CALL, `${n} strokes\u2026 the League record is ${recN}, ${rec.rally.who}. Can they get there?`, true);
    if (recN && n === recN + 1) { recordCalled = true; say(CALL, `${n}! That is a new League record rally! ${fn(PA)} and ${fn(PB)} have done something nobody has ever done!`, true); if (VW.length) post(VW[0], 'RECORD!!! were you watching??'); }
    else if (n === 10 || n === 15 || n === 20 || n === 25) say(CALL, n === 10 ? `Ten in the rally\u2026` : n === 15 ? `Fifteen. Neither will give it up.` : n === 20 ? `Twenty! Extraordinary.` : `Twenty-five strokes. I have never seen the like.`, n >= 20); };
  let nextChat = performance.now() + 2500;
  const step = (now) => { box._n = (box._n | 0) + 1; try { step0(); } catch (er) { box._err = String(er && er.stack || er); console.warn('pongtv', er); } raf = requestAnimationFrame(step); };
  const step0 = () => { const now = performance.now();
    acc += Math.max(0, Math.min(0.1, (now - last) / 1000)) * (live ? Math.max(1, G.clock.speed || 1) : speed); last = now;
    while (acc > 1 / 60 && !done) { acc -= 1 / 60; const v = g.next();
      if (v.done) { done = true; const aw = v.value.sc[0] > v.value.sc[1], wp = aw ? PA : PB, wt = aw ? A0 : B0, fs = MS.now();
        say(CALL, `And that is full time! ${wp?.name || ''} wins it for the ${wt.name}, ${Math.max(...v.value.sc)}\u2013${Math.min(...v.value.sc)}.${fs.def[aw ? 0 : 1] >= 4 ? ` From ${fs.def[aw ? 0 : 1]} down, too.` : ''}`, true);
        queue.push([COL, `${fn(wp)} won ${fs.aces[aw ? 0 : 1]} quick points and had a best run of ${fs.best[aw ? 0 : 1]}. ${pick(['A deserved win.', 'They will feel that one in the morning.', 'That is how you play this game.'])}`]);
        for (const n of VW.slice(0, 4)) post(n, sideOf(n) === (aw ? 0 : 1) ? pick(['WE WIN', `${fn(wp)} MVP`, 'never in doubt', 'see you all next week']) : pick(['robbed', 'next week', 'unbelievable', 'i need a drink']));
        drawStats(); break; }
      const e = v.value; if (e.e === 'f') st = e; else if (e.e === 'point') onPoint(e); else if (e.e === 'hit') onHit(e); }
    if (queue.length && now >= sayUntil) { const [who, t] = queue.shift(); say(who, t); }
    if (!done && now >= nextChat) { nextChat = now + (2600 + Math.random() * 4200) / Math.max(1, speed); if (Math.random() < 0.6) chatter(); if (Math.random() < 0.15) { VW = watchers(); wcount.textContent = `${VW.length} here \u00b7 ${(Math.round((A0.fans + B0.fans) * (live ? 1 : 0.2)) || 0).toLocaleString('en-US')} watching`; } }
    draw(); if (st && (performance.now() | 0) % 3 === 0) drawStats();
  };
  const stop = () => { cancelAnimationFrame(raf); box.remove(); G._tvHold = false; if (G._pongLive === scene) G._pongLive = null; G._watchingMatch = false; window.removeEventListener('keydown', esc, true); setTimeout(() => { G._noMenuOnUnlock = false; }, 300);
    // the best of the night's posts go out to the Vox for everyone else
    try { const best = posts.filter((q) => q.who && q.t.length > 12).slice(-2); for (const q of best) G.minds?.post?.(G.career.person?.(q.who.p?.id) || null, q.t, 'human', { league: res.key }); } catch (er) { } };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
  window.addEventListener('keydown', esc, true);
  box._dbg = () => ({ sc: st?.sc, hits: st?.hits, done, acc, n: box._n, err: box._err }); drawStats(); raf = requestAnimationFrame(step);
}

// ---- the League on the phone: the table, tonight, the results, the owners, and a share for sale
// a side's squad on the table: average overall, and how many are rising or fading
function squadLine(G, t) { const ps = roster(G, t).map((p) => ensureDev(p)); if (!ps.length) return ''; const avg = Math.round(ps.reduce((s, p) => s + rating(p), 0) / ps.length); const up = ps.filter((p) => p.trend === 'Rising').length, dn = ps.filter((p) => p.trend === 'Slumping' || p.trend === 'Fading').length; return `squad OVR ${avg}${up ? ` \u00b7 ${up} rising` : ''}${dn ? ` \u00b7 ${dn} fading` : ''}`; }
export function leagueView(G, b, redraw) {
  import('./broadcast.js').then((m) => { const w = document.createElement('div'); b.append(w); m.clubsBlock(G, w); }).catch(() => { });
  const L = lg(G), s = G.career.s, T = L.teams, you = G.seed.you?.name;
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'The League'), el('button', { class: 'btn small', style: { float: 'right' }, onclick: () => import('./betting.js').then((m) => m.bettingSheet(G, 'league')).catch((e) => console.warn('betting', e)) }, 'The book · bets'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px' } }, `Season ${L.season}, ${L.phase === 'season' ? `round ${L.round + 1} of ${L.fixtures.length}` : L.phase === 'semi' ? 'the semi-finals' : 'the final'}. Every evening from six, one match after another. The League holds ${fmt(L.money)}.`));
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
  if (L.phase !== 'season') { b.append(head('The playoff bracket'));
    const pair = ([x, y], tag) => el('div', { style: { padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)', fontSize: '12.5px' } }, `${tag}: ${T[x].name} v ${T[y].name}`);
    (L.semi || []).forEach((p, i) => { const r = L.results.find((q) => q.season === L.season && q.phase === 'semi' && q.a === p[0] && q.b === p[1]); b.append(pair(p, 'Semi-final ' + (i + 1) + (r ? ` (${r.sc.join('\u2013')})` : ''))); });
    b.append(L.phase === 'final' ? pair(L.final, 'Championship final') : el('div', { style: { padding: '3px 0', fontSize: '12.5px', opacity: 0.7 } }, 'Championship final: the two semi-final winners')); }
  // the same place shows every sport's table: pick a sport and its season standings appear here
  const sportNow = G._tableSport || 'pong', tabs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '8px 0 2px' } });
  for (const [k, lb] of [['pong', 'Pong'], ['football', 'Football'], ['baseball', 'Baseball'], ['basketball', 'Basketball'], ['hockey', 'Hockey']]) {
    const t = el('button', { style: { padding: '3px 8px', borderRadius: '6px', border: '1px solid rgba(232,114,28,.7)', background: k === sportNow ? 'rgba(232,114,28,.55)' : 'rgba(232,114,28,.12)', color: '#f6efe0', font: '600 11.5px var(--sans,system-ui)', cursor: 'pointer' } }, lb);
    t.type = 'button'; t.onclick = (e) => { e.stopPropagation(); G._tableSport = k; redraw?.(); }; tabs.append(t);
  }
  b.append(tabs);
  if (sportNow !== 'pong') {
    const ft = G.attendance?.fieldTable?.(sportNow) || [];
    b.append(head('The ' + sportNow + ' table \u00b7 W, L, T, games'));
    const tf = el('div', { style: { fontSize: '12.5px' } });
    if (!ft.length) tf.append(el('div', { style: { opacity: 0.75 } }, 'No ' + sportNow + ' games played yet this season.'));
    ft.forEach((r, i) => tf.append(el('div', { style: { display: 'grid', gridTemplateColumns: '22px 1fr 28px 28px 28px 34px', gap: '4px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)' } }, [String(i + 1), r.name, String(r.w), String(r.l), String(r.t), String(r.w + r.l + r.t)].map((c) => el('span', null, c)))));
    b.append(tf);
  } else {
  b.append(head('The table \u00b7 W, L, points for, against, streak, form'));
  const tb = el('div', { style: { fontSize: '12.5px' } });
  standings(G).forEach((t, i) => tb.append(el('div', { style: { display: 'grid', gridTemplateColumns: '22px 1fr 28px 28px 36px 36px 34px 50px', gap: '4px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontWeight: t.shares?.[you] ? '700' : '' } }, el('span', null, String(i + 1)), el('span', null, el('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '2px', background: t.col, marginRight: '6px' } }), t.name), el('span', null, `${t.w}`), el('span', null, `${t.l}`), el('span', null, `${t.pf}`), el('span', null, `${t.pa}`), el('span', null, streakOf(t)), el('span', { style: { opacity: 0.75, letterSpacing: '1px' } }, (t.form || []).join('')), el('span', { style: { gridColumn: '2 / -1', fontSize: '11px', opacity: 0.7, fontWeight: 400 } }, squadLine(G, t)))));
  b.append(tb);
  }
  // the players: everyone's numbers this far, sortable by what you care about
  { const all = T.flatMap((t) => roster(G, t).map((p) => ({ p, t }))).filter((x) => x.p.st?.mp);
    if (all.length) {
      b.append(head('The players'));
      const keys = [['win', 'Won %', (x) => (x.p.w || 0) / Math.max(1, (x.p.w || 0) + (x.p.l || 0))], ['ovr', 'Overall', (x) => rating(x.p)], ['gain', 'Growth', (x) => x.p.lastGain || 0], ['pts', 'Points', (x) => x.p.st.pf], ['diff', '+/\u2212', (x) => x.p.st.pf - x.p.st.pa], ['aces', 'Quick points', (x) => x.p.st.aces], ['long', 'Longest rally', (x) => x.p.st.long], ['cb', 'Comebacks', (x) => x.p.st.cb]];
      let by = G._lgSort || 'win';
      const tbl = el('div', { style: { fontSize: '12px' } });
      const draw = () => { tbl.innerHTML = ''; const f = keys.find((k) => k[0] === by)[2];
        tbl.append(el('div', { style: { display: 'grid', gridTemplateColumns: '1.6fr 1fr 44px 40px 40px 38px 46px', gap: '4px', padding: '3px 0', opacity: 0.7, borderBottom: '1px solid rgba(255,255,255,.12)' } }, el('span', null, 'Player'), el('span', null, 'Side'), ...['W\u2013L', 'Pts', '+/\u2212', 'Quick', 'Rally'].map((t) => el('span', null, t))));
        all.slice().sort((x, y) => f(y) - f(x)).slice(0, 12).forEach((x, i) => { const q = x.p.st, mine = x.t.shares?.[you];
          tbl.append(el('div', { style: { display: 'grid', gridTemplateColumns: '1.6fr 1fr 44px 40px 40px 38px 46px', gap: '4px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontWeight: mine ? '700' : '' } },
            el('span', null, `${i + 1}. ${x.p.name}`), el('span', { style: { opacity: 0.8 } }, x.t.name.replace(x.t.st + ' ', '')), el('span', null, `${x.p.w || 0}\u2013${x.p.l || 0}`), el('span', null, String(q.pf)), el('span', null, (q.pf - q.pa >= 0 ? '+' : '') + (q.pf - q.pa)), el('span', null, String(q.aces)), el('span', null, String(q.long)))); tbl.append(el('div', { style: { fontSize: '11px', opacity: 0.72, padding: '0 0 2px 14px', borderBottom: '1px solid rgba(255,255,255,.05)' } }, devLine(x.p))); }); };
      const bar = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '2px 0 6px' } }, el('span', { style: { fontSize: '12px', opacity: 0.7, alignSelf: 'center' } }, 'Sort by'), ...keys.map(([k, t]) => { const bt = el('button', { class: 'btn small' + (k === by ? ' primary' : ''), onclick: () => { by = G._lgSort = k; for (const c of bar.querySelectorAll('button')) c.classList.toggle('primary', c === bt); draw(); } }, t); return bt; }));
      b.append(bar, tbl); draw();
      b.append(el('p', { class: 'note', style: { fontSize: '11.5px', opacity: 0.7 } }, 'W\u2013L: matches won and lost. Pts: points scored. +/\u2212: points scored less points given up. Quick: points won within three strokes of the serve. Rally: the longest rally they have played in.'));
      // the sides' form
      const fm = el('div', { style: { fontSize: '12px' } });
      for (const t of standings(G).filter((t) => t.ls?.mp)) fm.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)' } }, el('span', null, t.name), el('span', null, (t.ls.form || []).map((r) => el('b', { style: { color: r === 'W' ? '#8fd19e' : '#f0a08c', marginLeft: '3px' } }, r)), el('span', { style: { opacity: 0.7, marginLeft: '8px' } }, t.ls.run > 1 ? `won ${t.ls.run} in a row` : t.ls.run < -1 ? `lost ${-t.ls.run} in a row` : ''))));
      b.append(head('Form: the last five, newest first'), fm);
    } }
  // development: every athlete's overall, experience and attributes, and who is rising or fading
  { const all = T.flatMap((t) => roster(G, t).map((p) => ({ p, t })));
    if (all.length) {
      b.append(head('Development \u00b7 overall, experience, accuracy, speed, reaction, strategy, trend'));
      const grid = '1.7fr 1fr 34px 62px 34px 34px 34px 34px 64px';
      const box = el('div', { style: { fontSize: '11.5px' } });
      box.append(el('div', { style: { display: 'grid', gridTemplateColumns: grid, gap: '4px', padding: '3px 0', opacity: 0.7, borderBottom: '1px solid rgba(255,255,255,.12)' } }, ...['Player', 'Side', 'OVR', 'Experience', 'ACC', 'SPD', 'RCT', 'STR', 'Trend'].map((x) => el('span', null, x))));
      for (const x of all.sort((x, y) => rating(y.p) - rating(x.p))) { const p = x.p; ensureDev(p); const lg = p.lastGain || 0;
        box.append(el('div', { style: { display: 'grid', gridTemplateColumns: grid, gap: '4px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontWeight: x.t.shares?.[you] ? '700' : '' } },
          el('span', null, `${p.name}, ${p.age}`), el('span', { style: { opacity: 0.8 } }, x.t.name.replace(x.t.st + ' ', '')), el('span', null, String(rating(p))), el('span', null, `${p.tier} \u00b7 ${p.mp}`),
          ...[p.acc, p.spd, p.react, p.strat].map((v) => el('span', null, el('span', { style: { display: 'inline-block', width: `${Math.round(v * 0.26)}px`, height: '6px', background: '#d4a72c', marginRight: '3px', verticalAlign: 'middle' } }), String(v))),
          el('span', { style: { color: p.trend === 'Rising' || p.trend === 'Peak' ? '#8fd19e' : p.trend === 'Slumping' || p.trend === 'Fading' ? '#f0a08c' : '' } }, `${p.trend}${lg ? ` ${lg > 0 ? '+' : '\u2212'}${Math.abs(lg).toFixed(2)}` : ''}`))); }
      b.append(box, el('p', { class: 'note', style: { fontSize: '11.5px', opacity: 0.7 } }, 'Athletes learn from every match: more from a win, most from beating a stronger opponent, and something even from losing to one. They lose ground from upset losses to weaker opponents, losing runs, and age past thirty, when speed and reaction go first. Experience: Rookie, Regular, Seasoned, Veteran, Master; the number is career matches played.'));
    } }
  // the records: the best the League has seen, and who holds them
  if (L.rec && Object.keys(L.rec).length) {
    b.append(head('League records'));
    const nm = { rally: ['Longest rally', (r) => `${r.n} strokes \u00b7 ${r.who}, ${r.m}`], margin: ['Biggest win', (r) => `by ${r.n} \u00b7 ${r.who}, ${r.m}`], aces: ['Most quick points in a match', (r) => `${r.n} \u00b7 ${r.who}, ${r.m}`], comeback: ['Greatest comeback', (r) => `from ${r.n} down \u00b7 ${r.who} ${r.m}`], streak: ['Longest winning run', (r) => `${r.n} in a row \u00b7 the ${r.who}`], season: ['Most points in a season', (r) => `${r.n} \u00b7 the ${r.who}`] };
    for (const [k, [t, f]] of Object.entries(nm)) { const r = L.rec[k]; if (!r) continue; b.append(el('div', { style: { padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontSize: '12.5px' } }, el('b', null, t), el('div', { style: { opacity: 0.8 } }, `${f(r)} \u00b7 season ${r.season}, day ${r.d}`))); }
  }
  // the sides you control: their players, and a trade
  const mineT = T.map((t, i) => ({ t, i })).filter((x) => control(G, x.t));
  if (mineT.length) {
    b.append(head('Your sides: the general manager\u2019s desk'));
    for (const { t, i } of mineT) {
      const ps = roster(G, t);
      b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, t.name), ...ps.map((p) => el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `${p.name}, ${p.age} \u00b7 won ${p.w || 0}, lost ${p.l || 0} \u00b7 trade value ${tradeValue(p)}`, el('div', { style: { fontSize: '11.5px', opacity: 0.75, padding: '0 0 2px 12px' } }, devLine(p))))));
      const other = T.map((x, j) => ({ x, j })).filter((o) => o.j !== i);
      const s1 = el('select', null, ...ps.map((p, k) => el('option', { value: k }, `${p.name} (${devShort(p)})`)));
      const s2 = el('select', null, ...other.flatMap((o) => roster(G, o.x).map((p, k) => el('option', { value: o.j + ':' + k }, `${p.name} (${devShort(p)}, value ${tradeValue(p)}) \u00b7 ${o.x.name}`))));
      b.append(el('div', { style: { display: 'grid', gap: '6px', margin: '4px 0 10px' } }, el('label', { style: { fontSize: '12.5px' } }, 'Send ', s1), el('label', { style: { fontSize: '12.5px' } }, 'For ', s2),
        el('button', { class: 'btn small primary', onclick: () => { const [tj, pk] = s2.value.split(':').map(Number); G.ui.toast(proposeTrade(G, i, +s1.value, tj, pk), '', 4200); redraw(); } }, 'Offer the trade')));
    }
  }
  b.append(head('Owners and shares'), el('p', { class: 'note' }, 'A tenth of a side is sold at a tenth of its value, to whoever has the money. A share pays its part of what the side takes at the gate, from the broadcast and from its advertising boards.'), el('button', { class: 'btn small', onclick: () => G.adAuction?.open() }, 'Advertising auction'));
  for (const t of T) {
    const mine = t.shares[you] || 0, worth = G.adAuction?.value(t) ?? t.value, price = Math.round(worth / 10), owners = Object.entries(t.shares).sort((p, q) => q[1] - p[1]).slice(0, 2).map(([n, v]) => `${n} ${v}%`).join(', ');
    const seller = Object.entries(t.shares).filter(([n, v]) => n !== you && v >= 10).sort((p, q) => q[1] - p[1])[0];
    b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.05)', fontSize: '12.5px' } },
      el('span', null, `${t.name} \u00b7 worth ${fmt(worth)} \u00b7 ${owners}${mine ? ` \u00b7 yours: ${mine}%` : ''}`),
      el('span', { style: { display: 'flex', gap: '4px' } },
        seller ? el('button', { class: 'btn small', disabled: (s.cash || 0) < price, title: (s.cash || 0) < price ? 'Your purse is short' : '', onclick: () => { if ((s.cash || 0) < price) return; s.cash -= price; t.shares[seller[0]] -= 10; if (t.shares[seller[0]] <= 0) delete t.shares[seller[0]]; t.shares[you] = mine + 10; G.career.log(`You bought a tenth of the ${t.name} from ${seller[0]} for ${fmt(price)}.`, 'money'); G.career.wire(`${you} buys a share in the ${t.name}.`, 'The Sporting Courier'); redraw?.(); } }, `Buy 10% \u00b7 ${fmt(price)}`) : null,
        mine ? el('button', { class: 'btn small', onclick: () => { s.cash = (s.cash || 0) + Math.round(price * 0.97); t.shares[you] = mine - 10; if (!t.shares[you]) delete t.shares[you]; const buyer = t.owner || 'the supporters\u2019 trust'; t.shares[buyer] = (t.shares[buyer] || 0) + 10; G.career.log(`You sold a tenth of the ${t.name} for ${fmt(price * 0.97)}.`, 'money'); redraw?.(); } }, 'Sell 10%') : null)));
  }
  if (L.champ.length) b.append(head('Champions'), el('div', { style: { fontSize: '13px' } }, L.champ.map((c) => `Season ${c.season}: ${T[c.id].name}`).join(' \u00b7 ')));
  if (L.awards?.length) { b.append(head('Season honours')); for (const a of L.awards.slice(0, 4)) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `Season ${a.season}: ${a.champion}${a.mvp ? ` \u00b7 player of the season ${a.mvp}` : ''}${a.scorer ? ` \u00b7 top scorer ${a.scorer}` : ''}`)); }
  for (const t of T.filter((t) => control(G, t))) { b.append(head(`Your lineup: ${t.name}`));
    const row = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
    for (const p of [...roster(G, t), null]) row.append(el('button', { class: 'btn small' + ((p?.name || undefined) === t.lineup ? ' primary' : ''), onclick: () => { if (p) t.lineup = p.name; else delete t.lineup; redraw?.(); } }, p ? `Start ${p.name}${p.form?.length ? ' ' + p.form.join('') : ''}` : 'Take turns'));
    b.append(row); }
  try { courtBlockFn?.(G, b, redraw); } catch (e) { console.warn('court', e); }
  classicBlock(G, L, b, head, redraw);
}
let courtBlockFn = null;
export const setCourtBlock = (f) => { courtBlockFn = f; };

const streakOf = (t) => { const f = t.form || []; if (!f.length) return '\u2014'; let n = 0; while (n < f.length && f[f.length - 1 - n] === f.at(-1)) n++; return f.at(-1) + n; };
// the two academies and their Classic, on the League page
function classicBlock(G, L, b, head, redraw) {
  const N = navalOf(G), s = G.career.s, line = (t) => el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, t);
  b.append(head('The Pong Classic \u00b7 the Military College v the Naval Academy'), line(seriesLine(G) + '.'));
  const C = L.classic;
  if (C && C.d === s.day && !C.done) b.append(line(`Today at the Kings Bend Ground, ${fmtM(C.at)}: ${C.pa} v ${C.pb}`), el('button', { class: 'btn small', onclick: () => watchMatch(G, { ...C, live: true }) }, 'Watch'));
  else if (C?.done) b.append(line(`Day ${C.d}: ${C.pa} v ${C.pb}, ${C.out.sc.join('\u2013')}`), el('button', { class: 'btn small', onclick: () => watchMatch(G, C.out) }, 'Replay'));
  b.append(line('Played at mid-season, and again the afternoon before the League final.'));
  for (const k of ['college', 'naval']) b.append(line(`${UNIFORMS[k].name}: ${UNIFORMS[k].dress}.`));
  b.append(line(`The Naval Academy: ${N.superintendent.rank} ${N.superintendent.name}, superintendent \u00b7 ${N.roll} midshipmen${N.scholar && !N.scholar.done ? ` \u00b7 your midshipman, ${N.scholar.name}` : ''}`));
  if (!N.scholar || N.scholar.done) b.append(el('button', { class: 'btn small', disabled: (s.cash || 0) < BURSARY ? true : null, onclick: () => { G.ui?.toast?.(endowMidshipman(G)); redraw?.(); } }, `Endow a midshipman\u2019s bursary \u00b7 ${fmt(BURSARY)}`));
}
// for the Kings Bend Ground: tonight's match with the Kings in it, its two sides as they play it, and the pace of
// the clock (null on a night the Kings do not play). The last one finished today, for the board after full time.
export function groundMatch(G) {
  const s = G.career.s, L = s.league, N = L?.tonight?.d === s.day ? L.tonight : null, T = L?.teams || [];
  const C = L?.classic;
  if (C && C.d === s.day && !C.done) { const CT = classicTeams(G, C.season), A0 = CT.college, B0 = CT.naval, PA = pl(A0, C.pa), PB = pl(B0, C.pb);
    return { N: { d: C.d, season: C.season, phase: 'classic' }, M: C, A0, B0, PA, PB, A: side(A0, PA), B: side(B0, PB), rate: RATE, kings: 0, rank: 1, teams: 2, classic: true }; }
  const M = N?.m?.find((x) => [T[x.a]?.st, T[x.b]?.st].includes('Nieuw Oranje'));
  if (!M || !M.at) return null;
  const A0 = T[M.a], B0 = T[M.b], PA = pl(A0, M.pa), PB = pl(B0, M.pb);
  return { N, M, A0, B0, PA, PB, A: PA ? side(A0, PA, M.fa || 0) : A0, B: PB ? side(B0, PB, M.fb || 0) : B0, rate: RATE, kings: A0.st === 'Nieuw Oranje' ? 0 : 1, rank: standings(G).findIndex((x) => x.st === 'Nieuw Oranje') + 1, teams: T.length };
}
export function startLeague(G) {
  import('./courtplay.js').then((m) => { setCourtBlock(m.courtBlock); m.startCourt(G); }).catch((e) => console.warn('court', e));
  import('./ground.js').then((m) => m.startGround(G)).catch((e) => console.warn('ground', e));
  import('./adauction.js').then((m) => m.startAds(G)).catch((e) => console.warn('ad auction', e));
  lg(G);
  import('./franchise_econ.js').then((m) => m.startFranchiseEcon(G)).catch((e) => console.warn('franchise', e));
  let lastDay = -1;
  (G.tickers ||= []).push(() => {
    const s = G.career.s, m = ((G.clock.minute % 1440) + 1440) % 1440;
    const L = s.league;
    if (L) try { classicTick(G, L, m); } catch (err) { console.warn('classic', err); }
    if (m >= DAY0 && lastDay !== s.day && s.leagueDay !== s.day) { lastDay = s.day; s.leagueDay = s.day; try { kickoff(G); } catch (e) { console.warn('league', e); } }
    const N = L?.tonight;
    // tell the town what is on: off-duty people may choose to watch it
    if (G.cast) { const lv = N && s.day === N.d ? N.m.filter((M) => isLive(M, m)) : []; const pickM = lv.find((M) => [L.teams[M.a], L.teams[M.b]].some((x) => x.st === G.seed.you?.state)) || lv[0];
      G.cast.homeState = G.seed.you?.state; G.cast.leagueLive = pickM ? { key: pickM.key, a: L.teams[pickM.a].name, b: L.teams[pickM.b].name, sa: L.teams[pickM.a].st, sb: L.teams[pickM.b].st } : null; }
    if (!N) return;
    try {
      if (!N.m[0]?.at) N.m.forEach((M, i) => { M.at = KICK0 + i * GAP; M.end = M.at + MATCH_MINS; });   // a round from an older save
      const late = s.day !== N.d;
      for (const M of N.m) {
        if (!late && !M.called && m >= M.at && !M.done) { M.called = true; const A = L.teams[M.a], B = L.teams[M.b];
          if ([A, B].some((x) => x.st === G.seed.you?.state || (x.shares?.[G.seed.you?.name] || 0) > 0)) G.ui?.toast?.(`Kick-off: ${A.name} v ${B.name}, live now on the League channel.`, '', 4200); }
        if (!M.done && (late || m >= M.end) && G._courtHold !== M.key) finishMatch(G, N, M);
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
  const CL = L.classic?.d === G.career.s.day ? L.classic : null;
  if (CL && !CL.done && isLive(CL, m)) ch.unshift({ t: 'The Pong Classic: Cadets v Midshipmen', sub: `\u25cf LIVE \u00b7 ${CL.pa} v ${CL.pb}`, r: { ...CL, live: true } });
  else if (L.classic?.done && G.career.s.day - L.classic.d <= 2) ch.unshift({ t: 'Replay the Pong Classic', sub: `${L.classic.pa} v ${L.classic.pb}`, r: L.classic.out });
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
