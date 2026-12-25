// Live war and military games: every nation on the continent, ours included, fights and exercises by the same rules.
// Each nation fields a force composed out of what it spends on defence and what its industry can back: standing infantry
// divisions, armoured brigades, artillery batteries, naval squadrons and air wings, with a reserve behind them. Its
// quality comes from training, the doctrine of its academies and its readiness. Wars in geopolitics are not settled in a
// day: each has a theater, and each day the two forces fight a tactical day on it, sector by sector, with supply lines,
// bombardments, naval blockades, salients and counterattacks. The front that results is the war score, and it feeds the
// diplomacy: occupation, exhaustion, truce offers and peace terms, until one side overruns the other or terms are signed.
// Once a year the nations meet in the International Military Games, judged on the same training, doctrine and readiness.
// The Situation Room board (js/ui/warboard.js) draws all of it live.
import { clamp, rng } from '../util.js';
import { geoOf, nameOf, power } from './geopolitics.js';

const r2 = (x) => Math.round(x * 100) / 100;
const r1 = (x) => Math.round(x * 10) / 10;
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export const TYPES = ['inf', 'arm', 'art', 'nav', 'air'];
export const TYPE_NAME = { inf: 'Infantry', arm: 'Armor and vehicles', art: 'Artillery', nav: 'Naval squadron', air: 'Air wing' };
export const SECTORS = ['Northern coast', 'North ridge', 'River valley', 'Central plain', 'Rail junction', 'Southern hills', 'Southern coast'];
export const EXERCISES = [
  { k: 'amphib', t: 'Joint Amphibious Landing', w: { nav: 0.34, inf: 0.3, air: 0.18, art: 0.12, arm: 0.06 } },
  { k: 'frontier', t: 'Frontier Maneuver', w: { inf: 0.38, arm: 0.22, art: 0.2, air: 0.12, nav: 0.08 } },
  { k: 'fleet', t: 'Fleet Engagement', w: { nav: 0.5, air: 0.28, art: 0.1, inf: 0.06, arm: 0.06 } },
  { k: 'combined', t: 'Combined-Arms Assault', w: { inf: 0.26, arm: 0.26, art: 0.2, air: 0.18, nav: 0.1 } },
];
const COST = { inf: 1, arm: 3.2, art: 1.8, nav: 6, air: 4.5 };          // daily upkeep units per formation
const MEN = { inf: 12000, arm: 3500, art: 1800, nav: 2200, air: 1400 };   // men (and crews) per formation
const DOCTRINE = { arms: 'offensive', trade: 'maneuver', science: 'technical', balance: 'combined-arms' };
export const PRICE = { inf: 900, arm: 2900, art: 1600, nav: 5400, air: 4000 };   // guilders to raise one formation outright
export const upkeepOf = (B) => TYPES.reduce((a, t) => a + (B?.[t] || 0) * COST[t] * 12, 0);   // guilders a day
export function buyFormation(G, t) { const s = G.career.s, p = PRICE[t]; if (!p) return { ok: false, why: 'No such arm.' }; s.money = s.money || {}; if ((s.money.treasury || 0) < p) return { ok: false, why: 'The treasury is short.' }; const before = s.money.treasury; s.money.treasury = Math.round(s.money.treasury - p); (s.forceBought ||= {})[t] = (s.forceBought[t] || 0) + 1; try { G.career.wire?.('The Republic raises a new ' + TYPE_NAME[t].toLowerCase() + ' formation.', 'The Capitol Ledger'); } catch (e) { }
  // the sovereign may buy what the Republic needs; a heavy week of spending, or one purchase that drains the treasury, is taken up by Congress
  const W = (s.forceWeek ||= { from: s.day, spent: 0 }); if (s.day - W.from >= 7) { W.from = s.day; W.spent = 0; } W.spent += p;
  let congress = null;
  if (p > before * 0.25 || W.spent > 12000) {
    const fav = (s.approval || 50) * 0.5 + (s.standing || 50) * 0.3 + (s.whip?.aye && s.whip?.need ? (s.whip.aye >= s.whip.need ? 15 : -10) : 0);
    congress = fav >= 45 ? 'approves' : 'censures';
    if (congress === 'censures') { s.approval = Math.max(0, (s.approval || 50) - 2); s.standing = Math.max(0, (s.standing || 50) - 1.5); }
    try { G.career.wire?.(congress === 'approves' ? 'Congress takes up the Sovereign’s arms purchases and lets them stand.' : 'Congress takes up the Sovereign’s arms purchases and votes a censure of the spending.', 'The Capitol Ledger'); } catch (e) { }
    W.spent = 0;
  }
  return { ok: true, congress }; }
export const yearOf = (day) => Math.floor((day - 1) / 365) + 1;

export function wgOf(G) {
  const s = G.career.s;
  if (!s.wg) s.wg = { v: 1, d: s.day, th: {}, done: [], games: { results: [], sched: [], next: null, medals: {} }, log: [] };
  const w = s.wg; for (const T of Object.values(w.th || {})) for (const u of T.units || []) if (typeof u.id !== 'string' || !u.id.includes('-')) u.id = u.side + '-' + u.id;
  w.th ||= {}; w.done ||= []; w.games ||= { results: [], sched: [], medals: {} }; w.games.results ||= []; w.games.sched ||= []; w.games.medals ||= {}; w.log ||= [];
  return w;
}
const note = (G, t, day) => { const w = wgOf(G); w.log.unshift({ d: day ?? G.career.s.day, t }); if (w.log.length > 40) w.log.length = 40; };
const wire = (G, t, paper = 'The Republic Record') => { try { G.career.wire(t, paper); } catch (e) { } };

// ------------------------------------------------------------------ force composition from funding and industry
// defence spending: ours is the daily appropriation for the army voted by Congress (and moved by the Sovereign within the
// law); every other nation's is read from its army, its economy and whether it leans to arms. The same rule for all.
export function defenceSpend(G, k) {
  const g = geoOf(G), N = g.n[k]; if (!N) return 40;
  if (k === 'us') { const E = G.career.s.eco; return E && Number.isFinite(E.army) ? E.army : 60; }
  return r1(22 + N.m * 0.75 + (N.lean === 'arms' ? 16 : 0) + N.e * 0.12);
}
export function industryOf(G, k) {
  const g = geoOf(G), N = g.n[k] || { e: 50 };
  if (k === 'us') { const E = G.career.s.eco, a = E?.sec?.arms; return clamp(a ? a.out : 1, 0.3, 2); }
  return clamp(0.55 + N.e / 110, 0.4, 1.6);
}
export function treasuryOf(G, k) {
  const g = geoOf(G), N = g.n[k] || { e: 50 };
  if (k === 'us') { const E = G.career.s.eco; if (!E) return 1; const strain = (E.debt || 0) / Math.max(200, (E.rev || 300) * 12); return clamp(1.05 - strain * 0.5 - (E.shut ? 0.2 : 0), 0.4, 1.15); }
  return clamp(0.55 + N.e / 130, 0.45, 1.15);
}
// academies and doctrine: institutions train officers; science sharpens staff work; our academies add their own weight
export function doctrineOf(G, k) {
  const g = geoOf(G), N = g.n[k] || { i: 50, s: 45 }, s = G.career.s;
  let acad = 0;
  if (k === 'us') { acad = 6 + (s.naval?.scholar ? 1.5 : 0) + Math.min(3, ((s.naval?.series?.college || 0) + (s.naval?.series?.naval || 0)) * 0.3); }
  else acad = N.i > 55 ? 4 : N.i > 40 ? 2 : 0;
  const doctrine = clamp(N.i * 0.55 + N.s * 0.25 + acad * 2.2 + (N.ln || 0) * 0.05 + (N.qt || 0) * 0.05, 5, 100);
  return { doctrine: r1(doctrine), school: DOCTRINE[N.lean] || 'combined-arms', acad: r1(acad) };
}
export function forcesOf(G, k) {
  const g = geoOf(G), N = g.n[k] || { m: 50, e: 50, i: 50, s: 45, lean: 'balance' };
  const spend = defenceSpend(G, k), ind = industryOf(G, k), tre = treasuryOf(G, k), D = doctrineOf(G, k);
  // what the treasury can actually pay for, and what industry can equip
  const paid = spend * clamp(0.55 + tre * 0.45, 0.5, 1.05);
  const budget = paid * clamp(0.6 + ind * 0.4, 0.5, 1.25);
  const pts = budget * 0.62 + N.m * 0.25;   // formation points
  // shares by leaning and means: poor armies are mostly foot; rich, industrial ones buy armour, ships and aircraft
  const rich = clamp(budget / 110, 0.2, 1.4);
  let sh = { inf: 0.46, arm: 0.14, art: 0.16, nav: 0.12, air: 0.12 };
  if (N.lean === 'arms') { sh.arm += 0.06; sh.art += 0.03; sh.inf -= 0.06; sh.nav -= 0.03; }
  if (N.lean === 'trade') { sh.nav += 0.07; sh.inf -= 0.05; sh.arm -= 0.02; }
  if (N.lean === 'science') { sh.air += 0.06; sh.art += 0.02; sh.inf -= 0.08; }
  for (const t of ['arm', 'nav', 'air']) { const d = sh[t] * (rich - 1) * 0.6; sh[t] += d; sh.inf -= d; }
  if (k === 'isles') { sh.nav += 0.08; sh.inf -= 0.08; }
  // our own forces are built to the head of state's plan: the share of the defence budget each arm receives
  if (k === 'us') { const FP = G.career.s.forcePlan; if (FP) { const tot = TYPES.reduce((x, t) => x + Math.max(0, FP[t] || 0), 0); if (tot > 0) for (const t of TYPES) sh[t] = Math.max(0, FP[t] || 0) / tot; } }
  const n = {}; let men = 0;
  const bought = k === 'us' ? (G.career.s.forceBought || {}) : {};   // formations bought outright from the treasury (ui/executive.js)
  for (const t of TYPES) { n[t] = Math.max(t === 'inf' ? 2 : 0, Math.round(pts * Math.max(0.02, sh[t]) / COST[t])) + (bought[t] || 0); men += n[t] * MEN[t]; }
  const wars = g.war.filter((w) => w.a === k || w.b === k).length;
  const training = clamp(35 + D.doctrine * 0.45 + Math.min(15, spend / 10) - wars * 4, 5, 100);
  const reserve = Math.max(1, Math.round(n.inf * (0.25 + tre * 0.2)));
  let readiness = clamp(training * 0.45 + D.doctrine * 0.3 + clamp(ind * 50, 10, 90) * 0.15 + tre * 10 - wars * 5, 5, 100);
  // our readiness also rests on the magazines: short of ordnance, the army cannot keep its readiness up
  // depots our intelligence service has burned: readiness is lost while they are rebuilt
  { const sab = G.career.s.geo?.n?.[k]?.sab || 0; if (sab > 0) readiness = clamp(readiness * (1 - sab), 5, 100); }
  if (k === 'us') { const O = G.career.s.eco?.ord; if (O && O.target > 0) readiness = clamp(readiness * clamp(0.75 + 0.25 * O.stock / O.target, 0.7, 1.05), 5, 100); }
  const strength = TYPES.reduce((a, t) => a + n[t] * COST[t], 0);
  return { k, spend: r1(spend), paid: r1(paid), industry: r2(ind), treasury: r2(tre), n, reserve, men, training: r1(training), doctrine: D.doctrine, school: D.school, readiness: r1(readiness), strength: r1(strength) };
}
export function deterrenceOf(G, k) { const F = forcesOf(G, k), g = geoOf(G); return r1(F.strength * (0.5 + F.readiness / 200) + ((g.n[k]?.prestige || 0)) * 0.6); }

// ------------------------------------------------------------------ theaters
function terrainOf(key) {
  const r = rng('wg:terrain:' + key);
  return SECTORS.map((nm, i) => ({ nm, kind: i === 0 || i === 6 ? 'coast' : i === 1 ? 'ridge' : i === 2 ? 'river' : i === 4 ? 'rail' : i === 5 ? 'hills' : 'plain', rough: r2(0.8 + r() * 0.4) }));
}
function deploy(F, side) {
  // units: spread across the sectors; ships off the coasts, air wings behind the line
  const U = []; let id = 0;
  for (const t of TYPES) for (let j = 0; j < F.n[t]; j++) {
    const sec = t === 'nav' ? (j % 2 ? 6 : 0) : (j * 3 + TYPES.indexOf(t)) % 7;
    U.push({ id: side + '-' + (id++), side, t, sec, str: 100, depth: t === 'nav' ? 0 : t === 'air' ? 2 : t === 'art' ? 1 : 0 });
  }
  return U;
}
export function newTheater(G, a, b, day, o = {}) {
  const w = wgOf(G), key = pk(a, b), FA = forcesOf(G, a), FB = forcesOf(G, b);
  const T = { key, a, b, since: day, day, kind: o.kind || 'war', ex: o.ex || null, terr: terrainOf(key), front: [0, 0, 0, 0, 0, 0, 0],
    units: [...deploy(FA, 0), ...deploy(FB, 1)], comp: [FA.n, FB.n],
    side: [mk(FA), mk(FB)], cas: [0, 0], score: 0, days: 0, log: [], fx: [], offer: null, end: null, hist: [[0, 0, 0, 0, 0, 0, 0]] };
  function mk(F) { return { supply: 85, morale: r1(60 + F.readiness * 0.3), exh: 0, reserve: F.reserve, blockade: 0, readiness: F.readiness }; }
  T.log.push({ d: day, t: o.kind === 'games' ? 'The umpires open the ' + (EXERCISES.find((e) => e.k === o.ex)?.t || 'exercise') + ' between ' + nameOf(G, a) + ' and ' + nameOf(G, b) + '.' : 'Hostilities open between ' + nameOf(G, a) + ' and ' + nameOf(G, b) + '. Both armies deploy along the frontier.' });
  if (!o.transient) w.th[key] = T;
  return T;
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const secPower = (T, side, sec, q) => {
  let p = 0; for (const u of T.units) if (u.side === side && u.sec === sec && u.str > 5) {
    const base = { inf: 1, arm: 2.4, art: 1.3, nav: 0.9, air: 1.1 }[u.t];
    let terr = 1; const kd = T.terr[sec].kind;
    if (u.t === 'arm' && (kd === 'ridge' || kd === 'hills' || kd === 'river')) terr = 0.7;
    if (u.t === 'inf' && (kd === 'ridge' || kd === 'hills')) terr = 1.15;
    if (u.t === 'nav') terr = kd === 'coast' ? 1.6 : 0;
    if (u.t === 'art') terr = 0.9;
    p += base * terr * (u.str / 100);
  } return p * q;
};

// one tactical day on a theater. games: blank rounds, judged the same way but nobody dies.
export function tacticalDay(G, T, day, o = {}) {
  const r = rng('wg:day:' + T.key + ':' + day + ':' + (o.salt || '')), games = T.kind === 'games';
  const K = [T.a, T.b], F = [forcesOf(G, K[0]), forcesOf(G, K[1])];
  T.day = day; T.days++; T.fx = []; const cas0 = [...T.cas];
  const q = F.map((f, i) => (0.55 + f.training / 250 + f.doctrine / 300 + T.side[i].morale / 400) * (0.45 + T.side[i].supply / 180));
  const say = (t) => { T.log.push({ d: day, t }); if (T.log.length > 60) T.log.shift(); };
  // reinforcements follow the money: formations funded since yesterday arrive, cut formations are stood down
  for (let s = 0; s < 2; s++) for (const t of TYPES) {
    const have = T.units.filter((u) => u.side === s && u.t === t).length, want = F[s].n[t];
    if (want > have && (T.days % 2 === 0 || games)) { const sec = t === 'nav' ? (have % 2 ? 6 : 0) : Math.floor(r() * 7); T.units.push({ id: s + '-r' + day + t + have, side: s, t, sec, str: 85, depth: t === 'art' ? 1 : t === 'air' ? 2 : 0 }); if (!games) say(nameOf(G, K[s]) + ' brings up a fresh ' + TYPE_NAME[t].toLowerCase() + (t === 'inf' ? ' division' : '') + '.'); }
    if (want < have) { const u = T.units.filter((x) => x.side === s && x.t === t).sort((x, y) => x.str - y.str)[0]; if (u) { T.units = T.units.filter((x) => x !== u); if (!games) say(nameOf(G, K[s]) + ' stands down ' + ({ inf: 'an infantry division', arm: 'an armoured brigade', art: 'an artillery battery', nav: 'a naval squadron', air: 'an air wing' }[t]) + ' for want of funds.'); } }
    T.comp[s] = { ...F[s].n };
  }
  // naval: the stronger fleet blockades the coast and cuts supply
  const nav = [0, 1].map((s) => T.units.filter((u) => u.side === s && u.t === 'nav').reduce((a, u) => a + u.str / 100, 0));
  for (let s = 0; s < 2; s++) { const e = 1 - s; T.side[s].blockade = nav[e] > nav[s] * 1.25 + 0.5 ? 1 : 0; }
  if (T.side[0].blockade || T.side[1].blockade) { const s = T.side[0].blockade ? 0 : 1; T.fx.push({ k: 'blockade', side: 1 - s }); if (r() < 0.35) say('The fleet of ' + nameOf(G, K[1 - s]) + ' blockades the ports of ' + nameOf(G, K[s]) + '; supplies come in slowly.'); }
  // supply: industry, treasury, the rail corridors, and the blockade
  for (let s = 0; s < 2; s++) {
    const railHeld = T.front[4] * (s ? -1 : 1) >= -0.1 ? 1 : 0.85;
    const tgt = clamp(55 + F[s].industry * 22 + F[s].treasury * 14 - T.side[s].blockade * 22 - Math.max(0, T.days - 20) * 0.3, 15, 100) * railHeld;
    T.side[s].supply = r1(clamp(T.side[s].supply + (tgt - T.side[s].supply) * 0.25, 5, 100));
  }
  // movement: each side shifts a formation toward the sector where it is weakest relative to the enemy
  for (let s = 0; s < 2; s++) {
    const mob = T.units.filter((u) => u.side === s && (u.t === 'arm' || u.t === 'inf') && u.str > 30);
    if (!mob.length) continue; const u = mob[Math.floor(r() * mob.length)];
    let best = u.sec, bv = Infinity; for (let k = 0; k < 7; k++) { const v = secPower(T, s, k, 1) / Math.max(0.3, secPower(T, 1 - s, k, 1)) + Math.abs(k - u.sec) * 0.08; if (v < bv) { bv = v; best = k; } }
    if (best !== u.sec && r() < 0.7) { T.fx.push({ k: 'move', id: u.id, from: u.sec }); u.sec = best; }
  }
  // sector fighting
  const before = [...T.front];
  for (let k = 0; k < 7; k++) {
    const pa = secPower(T, 0, k, q[0]) * (0.9 + r() * 0.2), pb = secPower(T, 1, k, q[1]) * (0.9 + r() * 0.2);
    if (pa + pb < 0.2) continue;
    const adv = clamp((pa - pb) / (pa + pb), -1, 1) * 0.075 * (T.terr[k].kind === 'plain' || T.terr[k].kind === 'rail' ? 1.2 : T.terr[k].rough ? 1 / T.terr[k].rough : 1);
    T.front[k] = clamp(T.front[k] + adv, -1, 1);
    // bombardments: artillery and air wings strike the opposing sector
    for (let s = 0; s < 2; s++) { const guns = T.units.filter((u) => u.side === s && u.sec === k && (u.t === 'art' || u.t === 'air')).length; if (guns && r() < 0.45) T.fx.push({ k: 'bomb', sec: k, side: s, air: T.units.some((u) => u.side === s && u.sec === k && u.t === 'air') }); }
    const inten = (games ? 0.25 : 1) * (0.6 + Math.min(pa, pb) / Math.max(pa, pb, 0.1));
    for (let s = 0; s < 2; s++) {
      const foe = s ? pa : pb, own = s ? pb : pa, loss = clamp(foe / Math.max(own, 0.2), 0.3, 3) * inten * (1.2 + r() * 1.2);
      const inSec = T.units.filter((u) => u.side === s && u.sec === k); for (const u of inSec) u.str = clamp(u.str - loss * (u.t === 'art' || u.t === 'air' ? 0.5 : 1), 0, 100);
      if (!games) T.cas[s] += Math.round(loss * 38 * Math.max(1, inSec.length) * (T.side[s].supply < 40 ? 1.3 : 1));
    }
  }
  // salients and counterattacks: a sector far ahead of its neighbours is pinched; a side losing ground counterattacks from reserve
  for (let k = 1; k < 6; k++) { const nb = (T.front[k - 1] + T.front[k + 1]) / 2, d = T.front[k] - nb; if (Math.abs(d) > 0.16) { T.front[k] -= d * 0.3; T.fx.push({ k: 'salient', sec: k }); if (r() < 0.4) say('A salient at the ' + SECTORS[k].toLowerCase() + ' is pinched from both flanks.'); } }
  for (let s = 0; s < 2; s++) {
    const lost = (avg(before) - avg(T.front)) * (s ? -1 : 1);
    if (lost < -0.004 && T.side[s].reserve > 0 && T.side[s].supply > 30 && r() < 0.5) {
      let worst = 0; for (let k = 1; k < 7; k++) if ((T.front[k] - before[k]) * (s ? -1 : 1) < (T.front[worst] - before[worst]) * (s ? -1 : 1)) worst = k;
      T.side[s].reserve--; const gain = 0.03 + r() * 0.04 * (F[s].doctrine / 60);
      T.front[worst] = clamp(T.front[worst] + (s ? -gain : gain), -1, 1); T.fx.push({ k: 'counter', sec: worst, side: s });
      say(nameOf(G, K[s]) + ' counterattacks from reserve at the ' + SECTORS[worst].toLowerCase() + (T.side[s].reserve ? '' : '; its reserve is spent') + '.');
    }
  }
  // decisive battle: a side that brings at least twice the fighting power (its forces as funded, times their quality in the
  // field) does not grind: every third day it concentrates on the enemy's weakest sector, breaks through, rolls up the
  // neighbouring sectors and routs the defenders. Nothing is rolled; the odds on the ground decide it.
  if (!games) {
    const pw = [0, 1].map((s) => T.units.filter((u) => u.side === s).reduce((a, u) => a + u.str, 0) * q[s]);
    const R = pw[0] / Math.max(1, pw[1]), s = R >= 2 ? 0 : R <= 0.5 ? 1 : -1;
    if (s >= 0 && T.days >= 2 && day - (T.decisive?.[s] ?? -99) >= 3) {
      const ratio = s ? 1 / Math.max(R, 1e-6) : R, dir = s ? -1 : 1, e = 1 - s;
      let k = 0, kv = Infinity; for (let j = 0; j < 7; j++) { const v = secPower(T, e, j, q[e]) - (T.front[j] * dir) * 0.5; if (v < kv) { kv = v; k = j; } }
      const blow = clamp(0.14 + (ratio - 2) * 0.06, 0.14, 0.4);
      T.front[k] = clamp(T.front[k] + dir * blow, -1, 1);
      for (const j of [k - 1, k + 1]) if (j >= 0 && j < 7) T.front[j] = clamp(T.front[j] + dir * blow * 0.55, -1, 1);
      for (const u of T.units) if (u.side === e && Math.abs(u.sec - k) <= 1) u.str = clamp(u.str - 18 * Math.min(ratio / 2, 2), 0, 100);
      T.side[e].morale = clamp(T.side[e].morale - 8 * Math.min(ratio / 2, 2.5), 5, 100);
      T.side[s].morale = clamp(T.side[s].morale + 4, 5, 100);
      T.cas[e] += Math.round(900 * ratio); T.cas[s] += Math.round(900 / ratio);
      (T.decisive ||= {})[s] = day; T.fx.push({ k: 'decisive', sec: k, side: s });
      say('Decisive battle at the ' + SECTORS[k].toLowerCase() + ': ' + nameOf(G, K[s]) + ', with ' + Math.round(ratio * 10) / 10 + ' times the fighting power in the field, breaks the line of ' + nameOf(G, K[e]) + ' and routs its defenders.');
    }
  }
  // broken formations are withdrawn and replaced from reserve where there is one; otherwise morale suffers
  for (const u of [...T.units]) if (u.str <= 5) {
    T.units = T.units.filter((x) => x !== u); const s = u.side;
    if (T.side[s].reserve > 0) { T.side[s].reserve--; T.units.push({ ...u, id: u.id + 'n' + day, str: 80 }); }
    else T.side[s].morale -= 3;
  }
  for (const u of T.units) u.str = clamp(u.str + (games ? 12 : 1.5 + T.side[u.side].supply / 25), 0, 100);
  // morale and exhaustion
  for (let s = 0; s < 2; s++) {
    const gain = (avg(T.front) - avg(before)) * (s ? -1 : 1);
    T.side[s].morale = r1(clamp(T.side[s].morale + gain * 60 + (T.side[s].supply - 60) * 0.03 - (games ? 0 : 0.15), 5, 100));
    if (!games) T.side[s].exh = r1(clamp(T.side[s].exh + 0.9 + T.cas[s] / 6000 + (T.side[s].supply < 40 ? 0.8 : 0) + T.side[s].blockade * 0.4, 0, 100));
  }
  T.front = T.front.map(r3); T.hist.push([...T.front]); if (T.hist.length > 30) T.hist.shift();
  T.score = r3(avg(T.front));   // + favours side a, - favours side b
  const mv = avg(T.front) - avg(before);
  if (Math.abs(mv) > 0.012) say(nameOf(G, mv > 0 ? K[0] : K[1]) + ' gains ground along the front.');
  else if (r() < 0.3) say('The front holds; patrols and artillery duels along the ' + SECTORS[Math.floor(r() * 7)].toLowerCase() + '.');
  return T;
}
const r3 = (x) => Math.round(x * 1000) / 1000;
export const occupation = (T) => ({ a: r1(clamp(T.score, 0, 1) * 100), b: r1(clamp(-T.score, 0, 1) * 100) });
export function warScoreOf(T) { return Math.round(T.score * 100); }

// ------------------------------------------------------------------ daily hook, called from geopolitics after its own day
function liveWars(g) { return g.war.filter((w) => g.n[w.a] && g.n[w.b] && !g.n[w.a].dead && !g.n[w.b].dead); }
function endTheater(G, T, why, winner, day, kind) {
  const w = wgOf(G); delete w.th[T.key];
  T.end = { day, why, winner, kind }; w.done.unshift({ key: T.key, a: T.a, b: T.b, since: T.since, end: T.end, score: T.score, cas: T.cas, front: T.front, log: T.log.slice(-12) }); if (w.done.length > 12) w.done.length = 12;
}
export function warGamesDay(G, day, silent) {
  const g = geoOf(G), w = wgOf(G), s = G.career.s;
  // formations bought outright are paid for every day from the treasury; if it cannot pay, the newest is stood down
  if (s.forceBought && w.upkeepDay !== day) { w.upkeepDay = day; const up = upkeepOf(s.forceBought); s.money = s.money || {}; if ((s.money.treasury || 0) >= up) s.money.treasury = Math.round(s.money.treasury - up); else { const t = TYPES.slice().reverse().find((x) => (s.forceBought[x] || 0) > 0); if (t) { s.forceBought[t]--; if (!silent) note(G, 'The treasury cannot pay for it: one ' + TYPE_NAME[t].toLowerCase() + ' formation is stood down.'); } } }
  // a declaration of war from the Situation Room table is a real war in the world, fought the same way
  const C = s.conflict;
  if (C?.war && C.k && g.n[C.k] && !g.n[C.k].dead && !g.war.some((x) => pk(x.a, x.b) === pk('us', C.k))) { g.war.push({ a: 'us', b: C.k, since: day, la: 0, lb: 0, sit: 1 }); if (!silent) { note(G, 'The Situation Room records a state of war with ' + nameOf(G, C.k) + '.', day); } }
  for (const x of g.war.filter((x) => x.sit)) if (!C?.war || pk('us', C.k) !== pk(x.a, x.b)) { x.sitEnd = 1; }
  const wars = liveWars(g), keys = new Set(wars.map((x) => pk(x.a, x.b)));
  // theaters for wars that ended elsewhere (mediation, a fallen power)
  for (const key of Object.keys(w.th)) if (!keys.has(key)) endTheater(G, w.th[key], 'the fighting ends', null, day, 'peace');
  for (const x of wars) {
    const key = pk(x.a, x.b); let T = w.th[key];
    if (!T) { T = newTheater(G, x.a, x.b, x.since); for (let dd = x.since + 1; dd < day && dd > day - 30; dd++) tacticalDay(G, T, dd, { salt: 'catch' }); T.casPrev = [...T.cas]; }
    if (T.a !== x.a) { /* orientation fixed at creation */ }
    tacticalDay(G, T, day);
    const flip = T.a === x.a ? 1 : -1, sc = T.score * flip;
    // casualties feed the old loss tallies
    x.la = T.a === x.a ? r1(T.cas[0] / 1000) : r1(T.cas[1] / 1000); x.lb = T.a === x.a ? r1(T.cas[1] / 1000) : r1(T.cas[0] / 1000);
    x.score = Math.round(sc * 100); x.days = T.days;
    // the day's fighting wears both armies, in proportion to what it cost them
    const A = g.n[x.a], B = g.n[x.b];
    const dc = [T.cas[0] - (T.casPrev?.[0] || 0), T.cas[1] - (T.casPrev?.[1] || 0)]; T.casPrev = [...T.cas];
    A.m = clamp(A.m - (T.a === x.a ? dc[0] : dc[1]) / 30000 - 0.03, 3, 100); B.m = clamp(B.m - (T.a === x.a ? dc[1] : dc[0]) / 30000 - 0.03, 3, 100);
    A.e = clamp(A.e - 0.1, 0, 100); B.e = clamp(B.e - 0.1, 0, 100); A.i = clamp(A.i - 0.02, 0, 100); B.i = clamp(B.i - 0.02, 0, 100);
    const r = rng('wg:end:' + key + ':' + day);
    const lead = sc >= 0 ? 0 : 1, loser = 1 - lead, KL = lead ? T.b : T.a, KW = lead ? T.a : T.b;
    const exW = T.side[lead].exh, exL = T.side[loser].exh;
    let end = null;
    // decisive overrun / capitulation
    if (T.days >= 4 && (Math.abs(T.score) > 0.62 || (Math.abs(T.score) > 0.4 && T.side[loser].morale < 22))) end = { kind: 'capitulation', winner: KW, why: nameOf(G, KL) + ' capitulates after ' + T.days + ' days; ' + nameOf(G, KW) + ' overruns the front' };
    // truce offers: the exhausted or losing side proposes terms; they are taken when the other side is weary too or clearly ahead
    if (!end && T.days >= 6) {
      const seeks = exL > 45 || (exL > 30 && Math.abs(T.score) > 0.2) ? KL : exW > 55 ? KW : null;
      if (seeks) { T.offer = { by: seeks, day, terms: Math.abs(T.score) < 0.08 ? 'the line as it stands' : nameOf(G, KW) + ' keeps ' + Math.round(Math.abs(T.score) * 100) + '% of the contested ground' }; if (T.log[T.log.length - 1]?.k !== 'offer') { T.log.push({ d: day, k: 'offer', t: nameOf(G, seeks) + ' sends a truce offer: ' + T.offer.terms + '.' }); } }
      if (T.offer && (exW > 35 || T.days > 45) && r() < 0.25 + Math.max(exW, exL) / 250) end = { kind: 'truce', winner: Math.abs(T.score) < 0.08 ? null : KW, why: 'a truce is signed on ' + T.offer.terms + ' after ' + T.days + ' days' };
      if (!end && T.days > 90) end = { kind: 'truce', winner: Math.abs(T.score) < 0.08 ? null : KW, why: 'both armies are spent; an armistice after ' + T.days + ' days' };
    }
    if (x.sitEnd && !end) end = { kind: 'truce', winner: null, why: 'the Situation Room closes the conflict on terms' };
    if (end) {
      g.war = g.war.filter((y) => y !== x);
      const rel = (a, b, v) => { const kk = pk(a, b); g.rel[kk] = r2(clamp(v, -100, 100)); };
      rel(x.a, x.b, end.kind === 'capitulation' ? -55 : -38);
      if (!g.pact.some((p) => p.t === 'treaty' && pk(p.a, p.b) === key && p.peace)) g.pact.push({ a: x.a, b: x.b, t: 'treaty', from: day, until: day + (end.kind === 'capitulation' ? 150 : 90), peace: 1 });
      if (end.winner) { const L = end.winner === x.a ? x.b : x.a, LW = g.n[end.winner], LL = g.n[L]; if (end.kind === 'capitulation') { LL.i = clamp(LL.i - 4, 0, 100); LL.e = clamp(LL.e - 3, 0, 100); LW.prestige = (LW.prestige || 0) + 4; } }
      const line = 'Peace between ' + nameOf(G, x.a) + ' and ' + nameOf(G, x.b) + ': ' + end.why + '.';
      g.news.unshift({ d: day, t: line, k: 'peace' }); if (g.news.length > 40) g.news.length = 40;
      if (!silent) { wire(G, line); note(G, line, day); }
      // a Situation Room war ending also settles the conflict on the table
      if (x.sit && s.conflict?.war && pk('us', s.conflict.k) === key) { const won = end.winner === 'us'; s.conflictLog = (s.conflictLog || []).concat([{ k: s.conflict.k, d: day, result: end.winner ? (won ? 'concession' : 'backfire') : 'stalemate', acts: (s.conflict.acts || []).length }]).slice(-8); s.conflict = null; }
      endTheater(G, T, end.why, end.winner, day, end.kind);
    } else if (!silent && T.days % 4 === 0) { const line = 'Day ' + T.days + ' of the war between ' + nameOf(G, T.a) + ' and ' + nameOf(G, T.b) + ': ' + (Math.abs(T.score) < 0.05 ? 'the front is little changed' : nameOf(G, T.score > 0 ? T.a : T.b) + ' holds the advantage, war score ' + Math.abs(warScoreOf(T))) + '.'; g.news.unshift({ d: day, t: line, k: 'war' }); if (g.news.length > 40) g.news.length = 40; }
  }
  gamesDay(G, day, silent);
  w.d = day;
}

// ------------------------------------------------------------------ the yearly International Military Games
export function scheduleFor(G, year) {
  const g = geoOf(G), ks = Object.keys(g.n).filter((k) => !g.n[k].dead);
  const start = (year - 1) * 365 + 1, out = [];
  EXERCISES.forEach((ex, i) => {
    const d = start + 70 + i * 72;
    // a field of four: the republic and three others, rotated by year and exercise so every nation takes its turn
    const others = ks.filter((k) => k !== 'us'), field = ['us'];
    for (let j = 0; j < Math.min(3, others.length); j++) field.push(others[(year * 2 + i + j * 2) % others.length]);
    const f = [...new Set(field)]; if (f.length < 2) return;
    out.push({ year, ex: ex.k, t: ex.t, d, field: f, done: false });
  });
  return out;
}
export function judgeEntry(G, k, ex, day) {
  const F = forcesOf(G, k), E = EXERCISES.find((e) => e.k === ex) || EXERCISES[0];
  const tot = TYPES.reduce((a, t) => a + F.n[t] * COST[t], 0) || 1;
  const fit = TYPES.reduce((a, t) => a + E.w[t] * Math.min(1.5, (F.n[t] * COST[t]) / tot / 0.2), 0);   // composition suited to the exercise
  const r = rng('wg:games:' + k + ':' + ex + ':' + day);
  const score = F.training * 0.3 + F.doctrine * 0.3 + F.readiness * 0.25 + fit * 15 + (r() - 0.5) * 3;
  return { k, training: F.training, doctrine: F.doctrine, readiness: F.readiness, fit: r2(fit), score: r1(score) };
}
function gamesDay(G, day, silent) {
  const w = wgOf(G), Gm = w.games, g = geoOf(G), year = yearOf(day);
  if (Gm.year !== year || !Gm.sched.length) { Gm.year = year; Gm.sched = scheduleFor(G, year).map((x) => ({ ...x, done: (Gm.results || []).some((y) => y.year === year && y.ex === x.ex) })); }
  for (const ev of Gm.sched) {
    if (ev.done || ev.d > day) continue;
    ev.done = true; const late = day - ev.d > 2;
    const field = ev.field.filter((k) => g.n[k] && !g.n[k].dead); if (field.length < 2) continue;
    const table = field.map((k) => judgeEntry(G, k, ev.ex, day)).sort((a, b) => b.score - a.score);
    // the final is fought out on a board between the two best-judged sides, with the same tactical rules
    const T = newTheater(G, table[0].k, table[1].k, day, { kind: 'games', ex: ev.ex, transient: true });
    for (let i = 0; i < 3; i++) tacticalDay(G, T, day, { salt: 'g' + i });
    const res = { year, ex: ev.ex, t: ev.t, d: late ? ev.d : day, table, final: [table[0].k, table[1].k], front: T.front, winner: table[0].k, board: { units: T.units, terr: T.terr, log: T.log.slice(-10) } };
    Gm.results.unshift(res); if (Gm.results.length > 24) Gm.results.length = 24;
    const Wn = g.n[res.winner]; Wn.prestige = (Wn.prestige || 0) + 3;
    Gm.medals[res.winner] = (Gm.medals[res.winner] || 0) + 1;
    if (table[1]) g.n[table[1].k].prestige = (g.n[table[1].k].prestige || 0) + 1;
    const line = 'International Military Games, ' + ev.t + ': ' + nameOf(G, res.winner) + ' takes the honours over ' + nameOf(G, table[1].k) + ' (' + table[0].score + ' to ' + table[1].score + ', judged on training, doctrine and readiness).';
    g.news.unshift({ d: late ? ev.d : day, t: line, k: 'games' }); if (g.news.length > 40) g.news.length = 40;
    if (!silent && !late) { wire(G, line, 'The Wire'); note(G, line, day); }
    if (!silent && !late && res.winner === 'us') { try { G.career.s.standing = clamp((G.career.s.standing || 0) + 2, 0, 100); } catch (e) { } }
  }
  Gm.next = Gm.sched.find((e) => !e.done) || scheduleFor(G, year + 1)[0];
}
// deterrence: prestige from the games and a ready, well-funded force weigh in whether a rival dares a war
export function warAppetite(G, a, b) {
  const da = deterrenceOf(G, a), db = deterrenceOf(G, b);
  return clamp(1 - (db - da) / 160, 0.55, 1.35);
}

// ------------------------------------------------------------------ what the board shows
export function boardList(G) {
  const g = geoOf(G), w = wgOf(G), out = [];
  for (const x of liveWars(g)) { const key = pk(x.a, x.b); let T = w.th[key]; if (!T) { T = newTheater(G, x.a, x.b, x.since); for (let dd = x.since + 1; dd <= G.career.s.day && dd > G.career.s.day - 30; dd++) tacticalDay(G, T, dd, { salt: 'catch' }); T.casPrev = [...T.cas]; } out.push({ kind: 'war', key, T, label: nameOf(G, T.a) + ' v ' + nameOf(G, T.b) }); }
  const last = w.games.results[0];
  if (last) out.push({ kind: 'games', key: 'games', res: last, label: 'Military Games: ' + last.t });
  if (!out.length) { // a staff exercise on the board: the republic against its most watchful neighbour, run by the same rules
    const ks = Object.keys(g.n).filter((k) => k !== 'us' && !g.n[k].dead);
    const b = ks.sort((p, q) => (g.rel[pk('us', p)] ?? 0) - (g.rel[pk('us', q)] ?? 0))[0] || ks[0];
    if (b) { const T = newTheater(G, 'us', b, G.career.s.day, { kind: 'games', ex: 'frontier', transient: true }); for (let i = 0; i < 2; i++) tacticalDay(G, T, G.career.s.day, { salt: 's' + i }); out.push({ kind: 'staff', key: 'staff', T, label: 'Staff exercise: ' + nameOf(G, 'us') + ' v ' + nameOf(G, b) }); }
  }
  return out;
}
export function startWarGames(G) {
  G.warGamesDay = (day, silent) => warGamesDay(G, day, silent);
  G.warAppetite = (a, b) => warAppetite(G, a, b);
  try { geoOf(G); wgOf(G); } catch (e) { console.warn('wargames', e); }
  G.wargames = { wgOf: () => wgOf(G), forcesOf: (k) => forcesOf(G, k), board: () => boardList(G), open: () => import('../ui/warboard.js').then((m) => m.openWarBoard(G)) };
}
