// On court: Pong League and Academy (Pong Classic) matches that you, or any player put on court, play yourself, and the
// Owner's Override. A match played on court is the real match: its score is written into the League's table, the players'
// records and stats, the League records, the purses and the bets in The Book, exactly as a simulated match would be.
// Anyone in the world can enter a side: they pay the entry fee, and the purse goes to the winner.
import { el, clamp, bus, hashStr } from '../util.js';
import * as PG from './pong.js';
import { classicTeams } from './academies.js';

const W = 100, H = 60, PADH = 12, WIN = 11, SETS_WIN = 2;
export const FEE = { league: 150, acad: 100 };
export const PURSE = { league: 900, acad: 600 };
const fmt = (n) => '\u0192' + (Math.round(n * 10) / 10).toLocaleString('en-US');
const nick = (t) => (t?.name || '').replace((t?.st || '') + ' ', '');

export const youName = (G) => G.seed?.you?.name || 'You';

// ---- the court book, kept in the save
export function court(G) {
  const L = PG.lg(G);
  const C = (L.court ||= {});
  C.fees ||= { ...FEE }; C.purses ||= { ...PURSE };
  C.bypass ??= false; C.entries ||= []; C.log ||= []; C.acad ||= {}; C.lineup ||= {};
  // a new League season draws new cadets and midshipmen; entries on the old Academy sides are closed
  if (C.acadSeason != null && C.acadSeason !== L.season) {
    for (const e of C.entries) if (e.comp === 'acad' && !e.out) { e.out = true; e.why = 'the season ended'; }
    C.acad = {}; C.lineup = {};
  }
  C.acadSeason = L.season;
  return C;
}

// the two Academy sides, with anyone entered or placed on them
export function acadTeams(G, season) {
  const L = PG.lg(G), T = classicTeams(G, season ?? L.season), C = L.court;
  const enrolled = new Set((G.career?.s?.acadService?.students || []).filter((x) => x?.status === 'student').map((x) => x.name));
  if (C?.acad && (season == null || season === L.season)) for (const k of ['college', 'naval']) for (const p of C.acad[k] || []) if (enrolled.has(p.name) && !T[k].players.some((q) => q.name === p.name)) T[k].players.push(p);
  return T;
}
const compTeams = (G, comp) => { if (comp === 'acad') { const T = acadTeams(G); return [T.college, T.naval]; } return PG.lg(G).teams; };
export function teamOf(G, comp, id) { return compTeams(G, comp).find((t) => String(t.id) === String(id)) || null; }
export const compName = (comp) => (comp === 'acad' ? 'the Academies' : 'the Pong League');

// everyone in the world who could be put on a roster
export function worldPeople(G) {
  const out = [], seen = new Set(), add = (n) => { if (!n || typeof n !== 'string' || seen.has(n)) return; seen.add(n); out.push(n); };
  add(youName(G));
  for (const n of G.cast?.list || []) add(n.name || n.p?.name);
  for (const p of G.seed?.people || []) add(p.name);
  for (const t of PG.lg(G).teams) for (const p of t.players || []) add(p.name);
  return out;
}

// a new player's game, from who they are: steady, and a little different for each of them
function newPlayer(G, name) {
  const h = (k) => (hashStr(k + ':' + name) % 1000) / 1000, you = name === youName(G);
  return { name, age: you ? 30 : 20 + Math.floor(h('age') * 16), reach: +(0.86 + h('r') * 0.26).toFixed(3), speed: +(0.84 + h('s') * 0.3).toFixed(3), nerve: +(0.74 + h('n') * 0.32).toFixed(3), slip: +(0.62 + h('l') * 0.5).toFixed(3), w: 0, l: 0, entered: true };
}
const entryOf = (C, name) => C.entries.find((e) => e.name === name && !e.out) || null;
export function sidesOf(G, name) {
  const out = [];
  for (const comp of ['league', 'acad']) for (const t of compTeams(G, comp)) if ((t.players || []).some((p) => p.name === name)) out.push({ comp, t });
  return out;
}
function addToRoster(G, comp, t, p) {
  if (comp === 'acad') { const A = (court(G).acad[t.id] ||= []); if (!A.some((q) => q.name === p.name)) A.push(p); }
  if (!t.players.some((q) => q.name === p.name)) t.players.push(p);
}
// take an entered or placed person off every side but the one they are joining
function dropElsewhere(G, name, keepComp, keep) {
  const L = PG.lg(G), C = court(G);
  for (const t of L.teams) { if (keepComp === 'league' && t === keep) continue; const i = (t.players || []).findIndex((p) => p.name === name && p.entered); if (i >= 0) { t.players.splice(i, 1); if (t.lineup === name) delete t.lineup; } }
  for (const k of ['college', 'naval']) { if (keepComp === 'acad' && keep?.id === k) continue; const A = C.acad[k] || []; const i = A.findIndex((p) => p.name === name); if (i >= 0) { A.splice(i, 1); if (C.lineup[k] === name) delete C.lineup[k]; } }
}

// ---- entering a side. The fee is paid by you from your purse, or for anyone else advanced by the side's purse, and
// goes to the League. The Owner's Override waives it.
export function feeFor(G, comp) { const C = court(G); return C.bypass ? 0 : (C.fees[comp] ?? FEE[comp] ?? 0); }
export function enter(G, { comp = 'league', team, name, byOwner = false } = {}) {
  const L = PG.lg(G), C = court(G), s = G.career.s, t = teamOf(G, comp, team);
  name = name || youName(G);
  if (!t) return { ok: false, msg: 'No such side.' };
  if ((t.players || []).some((p) => p.name === name)) return { ok: false, msg: `${name} is already on the ${t.name}.` };
  const fee = feeFor(G, comp), you = name === youName(G);
  let paid = 0, from = '';
  if (fee > 0) {
    if (you) { if ((s.cash || 0) < fee) return { ok: false, msg: `The entry fee is ${fmt(fee)}; your purse holds ${fmt(s.cash || 0)}.` }; s.cash -= fee; paid = fee; from = 'your purse'; }
    else { const purse = comp === 'acad' ? (C.acadPurse ??= 5000) : (t.purse || 0); if (purse < fee) return { ok: false, msg: `The ${t.name} cannot advance the ${fmt(fee)} entry fee (their purse holds ${fmt(purse)}).` };
      if (comp === 'acad') C.acadPurse -= fee; else t.purse -= fee; paid = fee; from = comp === 'acad' ? `the ${t.st} purse` : `the ${t.name}’s purse`; }
    L.money = (L.money || 0) + paid;
  }
  const prev = entryOf(C, name); if (prev) { prev.out = true; prev.why = 'moved'; }
  dropElsewhere(G, name, comp, t);
  const p = newPlayer(G, name); addToRoster(G, comp, t, p);
  C.entries.unshift({ name, comp, team: t.id, teamName: t.name, fee: paid, byOwner, d: s.day, w: 0, l: 0, earned: 0 });
  if (C.entries.length > 80) C.entries.length = 80;
  const msg = `${you ? 'You enter' : name + ' enters'} the ${t.name} (${compName(comp)})${paid ? `; the ${fmt(paid)} entry fee is paid from ${from} to the League` : C.bypass ? '; no entry fee, by the Owner\u2019s Override' : ''}.`;
  G.career.log?.(msg, 'town'); if (you) G.career.wire?.(msg, 'The Sporting Courier');
  bus.emit('league');
  return { ok: true, msg, fee: paid, player: p };
}

// ---- the Owner's Override
export function setBypass(G, on) { const C = court(G); C.bypass = !!on; bus.emit('league'); return C.bypass; }
export function setMoney(G, { fee, purse, comp = 'league' } = {}) {
  const C = court(G);
  if (fee != null && isFinite(fee)) C.fees[comp] = Math.max(0, Math.round(+fee));
  if (purse != null && isFinite(purse)) C.purses[comp] = Math.max(0, Math.round(+purse));
  return { fee: C.fees[comp], purse: C.purses[comp] };
}
export function setStarter(G, comp, t, name) {
  const C = court(G);
  if (comp === 'acad') { if (name) C.lineup[t.id] = name; else delete C.lineup[t.id]; } else if (name) t.lineup = name; else delete t.lineup;
}
// place anyone on any side at once, with no fee; a League regular moved from another side keeps their record
export function ownerPlace(G, { comp = 'league', team, name, start = true } = {}) {
  const C = court(G), t = teamOf(G, comp, team), s = G.career.s;
  name = (name || '').trim(); if (!t) return { ok: false, msg: 'No such side.' }; if (!name) return { ok: false, msg: 'Name someone to place.' };
  const here = (t.players || []).some((p) => p.name === name);
  if (!here) {
    const prev = entryOf(C, name); if (prev) { prev.out = true; prev.why = 'moved by the owner'; }
    dropElsewhere(G, name, comp, t);
    let p = null;
    for (const o of compTeams(G, comp)) { if (o === t) continue; const i = (o.players || []).findIndex((q) => q.name === name); if (i >= 0) { p = o.players[i]; o.players.splice(i, 1); if (o.lineup === name) delete o.lineup; if (comp === 'acad') { const A = C.acad[o.id] || []; const j = A.indexOf(p); if (j >= 0) A.splice(j, 1); if (C.lineup[o.id] === name) delete C.lineup[o.id]; } break; } }
    if (!p && comp === 'league') { const bi = (C.bench || []).findIndex((b) => b.p.name === name); if (bi >= 0) p = C.bench.splice(bi, 1)[0].p; }
    p ||= newPlayer(G, name); p.entered = true; addToRoster(G, comp, t, p);
    C.entries.unshift({ name, comp, team: t.id, teamName: t.name, fee: 0, byOwner: true, d: s.day, w: 0, l: 0, earned: 0 });
  }
  if (start) setStarter(G, comp, t, name);
  syncTonight(G, comp, t);
  const msg = `Owner\u2019s Override: ${name} ${name === youName(G) ? '(you) ' : ''}plays for the ${t.name} (${compName(comp)})${start ? ', and starts' : ''}.`;
  G.career.log?.(msg, 'town'); bus.emit('league');
  return { ok: true, msg };
}
// tonight's drawn match takes the side's starter, if the match has not been played yet
function syncTonight(G, comp, t) {
  const L = PG.lg(G); if (comp === 'acad') { const Cm = classicNow(G), ln = L.court?.lineup?.[t.id]; if (Cm && ln && mins0(G) < Cm.at) { if (t.id === 'college') Cm.pa = ln; else Cm.pb = ln; } return; }
  const M = tonightFor(G, t.id); if (!M || !t.lineup || mins0(G) >= M.at) return;
  if (String(M.a) === String(t.id)) M.pa = t.lineup; else M.pb = t.lineup;
}
const mins0 = (G) => { const s = G.career?.s || {}; return (((G.clock?.minute ?? s.minute ?? 720) % 1440) + 1440) % 1440; };
export function ownerRemove(G, { comp = 'league', team, name } = {}) {
  const t = teamOf(G, comp, team), C = court(G); if (!t) return { ok: false, msg: 'No such side.' };
  const i = (t.players || []).findIndex((p) => p.name === name); if (i < 0) return { ok: false, msg: `${name} is not on the ${t.name}.` };
  if (t.players.length <= 1) return { ok: false, msg: `The ${t.name} must keep at least one player.` };
  const [p] = t.players.splice(i, 1);
  if (comp === 'acad') { const A = C.acad[t.id] || []; const j = A.findIndex((q) => q.name === name); if (j >= 0) A.splice(j, 1); if (C.lineup[t.id] === name) delete C.lineup[t.id]; }
  if (t.lineup === name) delete t.lineup;
  const e = entryOf(C, name); if (e && String(e.team) === String(t.id) && e.comp === comp) { e.out = true; e.why = 'removed by the owner'; }
  if (!p.entered && comp === 'league') (C.bench ||= []).push({ comp, team: t.id, p });   // a regular can be put back
  const msg = `Owner\u2019s Override: ${name} leaves the ${t.name}.`; G.career.log?.(msg, 'town'); bus.emit('league');
  return { ok: true, msg };
}
export function ownerRestore(G, idx) {
  const C = court(G), b = (C.bench || [])[idx]; if (!b) return { ok: false, msg: 'Nobody there.' };
  const t = teamOf(G, b.comp, b.team); if (!t) return { ok: false, msg: 'No such side.' };
  C.bench.splice(idx, 1); if (!t.players.some((p) => p.name === b.p.name)) t.players.push(b.p);
  bus.emit('league'); return { ok: true, msg: `${b.p.name} is back on the ${t.name}.` };
}

// ---- what can be played now
export function tonightFor(G, teamId) {
  const L = PG.lg(G), s = G.career.s, N = L.tonight?.d === s.day ? L.tonight : null; if (!N) return null;
  return N.m.find((M) => !M.done && (String(M.a) === String(teamId) || String(M.b) === String(teamId))) || null;
}
export function classicNow(G) { const L = PG.lg(G), s = G.career.s, C = L.classic; return C && C.d === s.day && !C.done ? C : null; }

function exhibitionFoe(G, comp, t) {
  const T = compTeams(G, comp).filter((x) => x !== t); if (!T.length) return null; if (comp === 'acad') return T[0];
  const tb = PG.standings(G).map((x) => x.id), me = tb.indexOf(t.id);
  const order = tb.filter((id) => id !== t.id).sort((a, b) => Math.abs(tb.indexOf(a) - me) - Math.abs(tb.indexOf(b) - me));
  return T.find((x) => x.id === order[0]) || T[0];
}
const starter = (G, comp, t, L) => {
  const R = t.players || []; if (!R.length) return null;
  if (comp === 'acad') { const ln = L.court?.lineup?.[t.id]; return R.find((p) => p.name === ln) || R[0]; }
  return R.find((p) => p.name === t.lineup) || R[(L.round + L.season + (t.id | 0)) % R.length] || R[0];
};

// Set up a match to play. o: { comp, team, player (who is on your paddle), kind: 'auto' | 'league' | 'exhibition', foe }
export function planMatch(G, o = {}) {
  const L = PG.lg(G), comp = o.comp || 'league', t = teamOf(G, comp, o.team); if (!t) return null;
  const me = o.player || ((t.players || []).some((p) => p.name === youName(G)) ? youName(G) : starter(G, comp, t, L)?.name);
  if (o.kind !== 'exhibition' && comp === 'league') {
    const M = tonightFor(G, t.id);
    if (M) {
      const mineIsA = String(M.a) === String(t.id), A = L.teams[M.a], B = L.teams[M.b];
      return { comp, kind: 'league', M, A0: A, B0: B, pa: mineIsA && me ? me : M.pa, pb: !mineIsA && me ? me : M.pb, k: mineIsA ? 0 : 1, title: `${A.name} v ${B.name}`, label: L.phase === 'season' ? `League round ${L.round + 1}` : L.phase === 'semi' ? 'League semi-final' : 'League final' };
    }
    if (o.kind === 'league') return null;
  }
  if (o.kind !== 'exhibition' && comp === 'acad') {
    const Cm = classicNow(G);
    if (Cm) {
      const T = acadTeams(G, Cm.season), mineIsA = t.id === 'college';
      return { comp, kind: 'classic', M: Cm, A0: T.college, B0: T.naval, pa: mineIsA && me ? me : Cm.pa, pb: !mineIsA && me ? me : Cm.pb, k: mineIsA ? 0 : 1, title: 'The Pong Classic: Cadets v Midshipmen', label: 'The Pong Classic' };
    }
    if (o.kind === 'league') return null;
  }
  const f = o.foe != null ? teamOf(G, comp, o.foe) : exhibitionFoe(G, comp, t);
  if (!f) return null;
  const PA = (me && (t.players || []).find((p) => p.name === me)) || starter(G, comp, t, L), PB = starter(G, comp, f, L);
  const C = court(G), s = G.career.s, n = (C.exN = (C.exN || 0) + 1);
  return { comp, kind: 'exhibition', A0: t, B0: f, pa: PA?.name, pb: PB?.name, k: 0, key: `exh:${comp}:${s.day}:${n}:${t.id}:${f.id}`, title: `${t.name} v ${f.name}`, label: comp === 'acad' ? 'Academy exhibition' : 'League exhibition' };
}

// ---- writing a played match into the world
const findP = (t, nm) => (t?.players || []).find((p) => p.name === nm) || (t?.players || [])[0] || { name: nm, w: 0, l: 0 };
function payPurse(G, comp, winnerName, winnerTeam) {
  const C = court(G), L = PG.lg(G), s = G.career.s, purse = C.purses[comp] ?? PURSE[comp] ?? 0;
  if (!(purse > 0)) return 0;
  L.money = (L.money || 0) - purse;
  if (winnerName === youName(G)) { s.cash = (s.cash || 0) + purse; G.career.log?.(`You won ${fmt(purse)} on court for the ${winnerTeam.name}.`, 'money'); }
  else if (!winnerTeam.acad) winnerTeam.purse = (winnerTeam.purse || 0) + purse;
  const e = entryOf(C, winnerName); if (e) e.earned = (e.earned || 0) + purse;
  return purse;
}
function markEntry(G, name, won) { const e = entryOf(court(G), name); if (e) { if (won) e.w = (e.w || 0) + 1; else e.l = (e.l || 0) + 1; } }

// res: { sc: [a, b], longest, secs, st, forfeit }
export function recordPlayed(G, plan, res) {
  const L = PG.lg(G), s = G.career.s, C = court(G);
  const A = plan.A0, B = plan.B0, PA = findP(A, plan.pa), PB = findP(B, plan.pb);
  const aWon = res.sc[0] > res.sc[1], wn = aWon ? PA.name : PB.name, ln = aWon ? PB.name : PA.name;
  let counted = '';
  if (plan.kind === 'league' && plan.M && !plan.M.done && L.tonight) {
    const M = plan.M, N = L.tonight; M.pa = PA.name; M.pb = PB.name; M.played = { ...res, onCourt: true };
    PG.finishMatch(G, N, M); counted = 'the League table';
    if (N.m.every((x) => x.done)) PG.fulltime(G);
  } else if (plan.kind === 'classic' && plan.M && !plan.M.done) {
    const Cm = plan.M; Cm.pa = PA.name; Cm.pb = PB.name; Cm.played = { ...res, onCourt: true };
    PG.finishClassic(G, L); counted = 'the Pong Classic series';
  } else {
    // an exhibition: the players' records and stats and the court's book; the table is not touched
    (aWon ? PA : PB).w = ((aWon ? PA : PB).w || 0) + 1; (aWon ? PB : PA).l = ((aWon ? PB : PA).l || 0) + 1;
    const o = { d: s.day, season: L.season, phase: 'exhibition', a: A.id, b: B.id, pa: PA.name, pb: PB.name, sc: [...res.sc], key: plan.key, longest: res.longest, secs: res.secs, st: res.st, exhibition: true, comp: plan.comp, onCourt: true };
    try { PG.keepStats(G, L, o, PA, PB, A, B); } catch (e) { console.warn('court stats', e); }
    counted = 'the players\u2019 records';
  }
  const purse = payPurse(G, plan.comp, wn, aWon ? A : B);
  markEntry(G, PA.name, aWon); markEntry(G, PB.name, !aWon);
  C.log.unshift({ d: s.day, comp: plan.comp, kind: plan.kind, a: A.name, b: B.name, pa: PA.name, pb: PB.name, sc: [...res.sc], forfeit: !!res.forfeit, purse, winner: wn });
  if (C.log.length > 40) C.log.length = 40;
  const line = `${plan.label}: ${aWon ? A.name : B.name} beat ${aWon ? B.name : A.name}, ${Math.max(...res.sc)}\u2013${Math.min(...res.sc)}. ${wn} over ${ln}${res.forfeit ? ' (forfeit)' : ''}, played on court.`;
  G.career.wire?.(line, 'The Sporting Courier');
  import('./betting.js').then((m) => m.settleBets(G)).catch(() => { });
  bus.emit('league');
  return { line, purse, counted, winner: wn, won: (plan.k === 0) === aWon, sc: [...res.sc] };
}

// ---- the match itself, on a court drawn in front of you
let OPEN = null;
export const courtOpen = () => !!OPEN;

export function playOnCourt(G, plan, opt = {}) {
  if (!plan) { G.ui?.toast?.('There is no match to play.', '', 3600); return Promise.resolve(null); }
  if (OPEN) return Promise.resolve(null);
  return new Promise((resolve) => {
    const A = plan.A0, B = plan.B0, k = plan.k, foeK = 1 - k;
    const PA = findP(A, plan.pa), PB = findP(B, plan.pb), P = [PA, PB], S = [A, B];
    const hold = plan.M ? (G._courtHold = plan.M.key) : null;
    G._tvHold = true; G.input?.releaseLock?.();
    document.getElementById('courton')?.remove();
    const box = el('div', { id: 'courton', tabindex: '0', style: { position: 'fixed', inset: '0', zIndex: 70, background: 'radial-gradient(ellipse at 50% 40%, #1d2430 0%, #07090d 80%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', color: '#f0e6d2', font: '14px var(--sans,system-ui)', outline: 'none' } });
    const head = el('div', { style: { font: '600 20px var(--serif,Georgia,serif)', textAlign: 'center' } }, plan.title, el('div', { style: { font: '400 13px var(--sans,system-ui)', opacity: 0.85, marginTop: '2px' } }, `${plan.label} \u00b7 ${PA.name} v ${PB.name} \u00b7 on the ${k === 0 ? 'left' : 'right'} paddle for the ${S[k].name}: ${P[k].name}`));
    const score = el('div', { id: 'courtscore', style: { display: 'flex', gap: '22px', alignItems: 'center', font: '700 34px var(--serif,Georgia,serif)' } });
    const cv = el('canvas', { width: 1000, height: 600, style: { width: 'min(1000px, 96vw, calc((100vh - 230px) * 1.667))', borderRadius: '12px', border: '8px solid #2a241e', boxShadow: '0 0 60px rgba(120,180,255,.18)', cursor: 'none', touchAction: 'none' } });
    const call = el('div', { id: 'courtcall', style: { minHeight: '22px', font: 'italic 15px var(--serif,Georgia,serif)', opacity: 0.92, textAlign: 'center' } });
    const hint = el('div', { style: { fontSize: '12.5px', opacity: 0.75, textAlign: 'center' } }, 'W / S or \u2191 / \u2193 move the paddle \u00b7 the mouse moves it too \u00b7 Space serves \u00b7 Esc leaves the court (a forfeit once play has begun)');
    const acts = el('div', { class: 'acts', style: { display: 'flex', gap: '8px' } });
    const bServe = el('button', { class: 'btn small primary', onclick: () => serveNow() }, 'Serve');
    const bLeave = el('button', { class: 'btn small', onclick: () => leave() }, 'Leave the court');
    acts.append(bServe, bLeave);
    box.append(head, score, cv, call, hint, acts); document.body.append(box); box.focus();
    const c = cv.getContext('2d');

    const st = { py: [H / 2, H / 2], bx: W / 2, by: H / 2, vx: 0, vy: 0, sc: [0, 0], hits: 0, longest: 0, serve: Math.random() < 0.5 ? 0 : 1, wait: true, t: 0, over: false, started: false, mouse: null, keys: new Set(), crowd: 0, crowdT: 0, foeAim: H / 2, foeNext: 0, trail: [], closed: false };
    const MS = PG.matchStats();
    OPEN = { st, plan };
    const say = (t) => { call.textContent = t; };
    const drawScore = () => { score.innerHTML = ''; score.append(el('span', { style: { color: A.col || '#e07a2e' } }, nick(A)), el('span', null, `${st.sc[0]} \u2013 ${st.sc[1]}`), el('span', { style: { color: B.col || '#2f6db3' } }, nick(B))); };
    drawScore();
    say(`${S[st.serve].name} to serve. First to eleven.`);

    let serveT = 0;
    const serveNow = () => { if (!st.wait || st.over) return; st.wait = false; st.started = true; serveT = 0; const sp = 44, a = (Math.random() - 0.5) * 0.8; st.vx = (st.serve === 0 ? 1 : -1) * sp * Math.cos(a); st.vy = sp * Math.sin(a); st.bx = W / 2; st.by = H / 2 + (Math.random() - 0.5) * 16; st.hits = 0; bus.emit('sfx', 'pock'); };

    const keys = (e, down) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'Space', 'Escape', 'Tab'].includes(code)) { e.preventDefault(); e.stopPropagation(); }
      if (code === 'Escape' && down) { leave(); return; }
      if (code === 'Space' && down) serveNow();
      if (down) st.keys.add(code); else st.keys.delete(code);
    };
    const kd = (e) => keys(e, true), ku = (e) => keys(e, false);
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    const mm = (e) => { const r = cv.getBoundingClientRect(); st.mouse = clamp((e.clientY - r.top) / r.height * H, PADH / 2, H - PADH / 2); };
    cv.addEventListener('pointermove', mm); cv.addEventListener('pointerdown', (e) => { mm(e); serveNow(); });

    const reach = (j) => PADH * (P[j]?.reach || 1);
    function step(dt) {
      st.t += dt;
      // your paddle
      const sp = 64; let dy = 0; if (st.keys.has('KeyW') || st.keys.has('ArrowUp')) dy -= 1; if (st.keys.has('KeyS') || st.keys.has('ArrowDown')) dy += 1;
      if (dy) { st.py[k] += dy * sp * dt; st.mouse = null; }
      else if (st.mouse != null) { const d = st.mouse - st.py[k]; st.py[k] += Math.max(-sp * 1.5 * dt, Math.min(sp * 1.5 * dt, d)); }
      st.py[k] = clamp(st.py[k], reach(k) / 2, H - reach(k) / 2);
      // the other paddle, by its own lights
      const F = P[foeK] || {}, f = foeK;
      st.foeNext -= dt;
      const coming = f === 0 ? st.vx < 0 : st.vx > 0;
      if (st.foeNext <= 0) {
        st.foeNext = 0.09 + (1.15 - (F.speed || 1)) * 0.12 + Math.random() * 0.05;
        if (coming && !st.wait) {
          const px = f === 0 ? 3 : W - 3, tt = Math.abs((px - st.bx) / (st.vx || 1)); let y = st.by + st.vy * tt; const span = 2 * (H - 2); y = ((y - 1) % span + span) % span; y = y > H - 2 ? span - y + 1 : y + 1;
          const pace = Math.hypot(st.vx, st.vy) / 60; st.foeAim = y + (Math.random() - 0.5) * (F.slip ?? 0.8) * 7 * pace * pace * (1.4 - (F.nerve || 1) * 0.5);
        } else st.foeAim = st.foeAim * 0.98 + (H / 2) * 0.02;
      }
      const mv = (30 + (F.speed || 1) * 26) * dt, d = st.foeAim - st.py[f]; st.py[f] += Math.max(-mv, Math.min(mv, d)); st.py[f] = clamp(st.py[f], reach(f) / 2, H - reach(f) / 2);

      if (st.wait) { if (st.started) { serveT += dt; if (serveT > 1.1) serveNow(); } return; }
      // the ball, in small steps so a fast ball cannot pass through a paddle
      const n = Math.max(1, Math.ceil(Math.hypot(st.vx, st.vy) * dt / 0.6)), h = dt / n;
      for (let q = 0; q < n; q++) {
        st.bx += st.vx * h; st.by += st.vy * h;
        if (st.by < 1) { st.by = 1; st.vy = Math.abs(st.vy); } if (st.by > H - 1) { st.by = H - 1; st.vy = -Math.abs(st.vy); }
        for (let j = 0; j < 2; j++) {
          const px = j === 0 ? 3 : W - 3, toMe = j === 0 ? st.vx < 0 : st.vx > 0;
          if (toMe && (j === 0 ? st.bx <= px + 1 && st.bx > px - 2.5 : st.bx >= px - 1 && st.bx < px + 2.5)) {
            const off = (st.by - st.py[j]) / (reach(j) / 2);
            if (Math.abs(off) <= 1.05) {
              st.hits++; const v = Math.min(150, Math.hypot(st.vx, st.vy) * 1.06 + 1.2), ang = clamp(off, -1, 1) * 0.95;
              st.vx = (j === 0 ? 1 : -1) * v * Math.cos(ang); st.vy = v * Math.sin(ang); st.bx = j === 0 ? px + 1.01 : px - 1.01;
              bus.emit('sfx', 'pock'); if (st.hits === 10 || st.hits === 16) say(`${st.hits} strokes! The stands are on their feet.`);
            }
          }
        }
        if (st.bx < -2 || st.bx > W + 2) { point(st.bx < 0 ? 1 : 0); break; }
      }
      st.trail.unshift([st.bx, st.by]); if (st.trail.length > 8) st.trail.length = 8;
    }
    function point(j) {
      st.sc[j]++; st.longest = Math.max(st.longest, st.hits);
      st.sets ||= [0, 0]; st.setScores ||= [];
      MS.add({ e: 'point', k: j, sc: [...st.sc], hits: st.hits });
      const [a, b] = st.sc;
      if (a >= WIN || b >= WIN) {
        const sw = a >= WIN ? 0 : 1; st.sets[sw]++; st.setScores.push([a, b]);
        st.crowd = sw === k ? 1 : -0.6; st.crowdT = 1.6; bus.emit('sfx', sw === k ? 'cheer' : 'groan');
        st.serve = 1 - sw; st.wait = true; serveT = 0; st.bx = W / 2; st.by = H / 2; st.vx = st.vy = 0; st.hits = 0; st.trail.length = 0;
        if (st.sets[sw] >= SETS_WIN) { drawScore(); end(false); return; }
        say(`Set to ${nick(S[sw])}, ${a}\u2013${b}! Sets: ${st.sets[0]}\u2013${st.sets[1]} (best of 3).`);
        st.sc = [0, 0]; drawScore(); return;
      }
      const lk = a > b ? 0 : 1; const isMP = Math.max(a, b) === 10 && a !== b && st.sets[lk] >= 1; const isSP = Math.max(a, b) === 10 && a !== b && !isMP;
      say(`Point, ${nick(S[j])}${st.hits >= 12 ? ` after a rally of ${st.hits}` : ''}. ${a}\u2013${b} (Sets ${st.sets[0]}\u2013${st.sets[1]})${isMP ? `. Match point, ${nick(S[lk])}` : isSP ? `. Set point, ${nick(S[lk])}` : ''}.`);
      st.crowd = j === k ? 1 : -0.6; st.crowdT = 1.2; bus.emit('sfx', j === k ? 'cheer' : 'groan');
      st.serve = 1 - j; st.wait = true; serveT = 0; st.bx = W / 2; st.by = H / 2; st.vx = st.vy = 0; st.hits = 0; st.trail.length = 0;
      drawScore();
    }
    let result = null;
    function end(forfeit) {
      if (st.over) return; st.over = true;
      st.sets ||= [0, 0];
      if (forfeit) { st.sets[foeK] = SETS_WIN; if (st.sets[k] >= SETS_WIN) st.sets[k] = SETS_WIN - 1; drawScore(); }
      const res = { sc: [...st.sets], setScores: st.setScores || [], longest: st.longest, secs: Math.round(st.t), st: MS.out(st.sets), forfeit: !!forfeit, onCourt: true };
      try { result = recordPlayed(G, plan, res); } catch (e) { console.warn('court record', e); result = { line: 'The result could not be written.', purse: 0, counted: 'nothing' }; }
      const won = st.sets[k] > st.sets[foeK];
      say(`${forfeit ? 'Left the court. ' : 'Full time. '}${result.line}${result.purse ? ` The purse: ${fmt(result.purse)} to ${result.winner}.` : ''} Counted in ${result.counted}.`);
      bus.emit('sfx', won ? 'cheer' : 'whistle');
      acts.innerHTML = '';
      acts.append(el('button', { class: 'btn small', onclick: () => { close(); const nx = planMatch(G, { comp: plan.comp, team: S[k].id, player: P[k]?.name, kind: 'exhibition' }); if (nx) playOnCourt(G, nx); } }, 'Play an exhibition'),
        el('button', { class: 'btn small primary', onclick: () => close() }, 'Back'));
      opt.onEnd?.(result);
    }
    function leave() {
      if (!st.over && st.started) { let yes = true; try { yes = window.confirm('Leave the court? The match counts as a forfeit.'); } catch (e) { } if (!yes) return; end(true); return; }
      if (!st.over) { st.over = true; result = null; say('Left before the first serve. Nothing is counted.'); acts.innerHTML = ''; acts.append(el('button', { class: 'btn small primary', onclick: () => close() }, 'Back')); return; }
      close();
    }
    function close() {
      if (st.closed) return; st.closed = true; OPEN = null;
      cancelAnimationFrame(raf); box.remove(); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
      G._tvHold = false; if (hold && G._courtHold === hold) G._courtHold = null;
      setTimeout(() => { G._noMenuOnUnlock = false; }, 300);
      resolve(result);
    }

    // a court seen from above, the stands around it, the crowd rising when a point falls
    const X = (x) => 40 + x * 9.2, Y = (y) => 30 + y * 9;
    function draw() {
      c.fillStyle = '#0c1016'; c.fillRect(0, 0, 1000, 600);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 70; i++) {
        const x = 30 + i * 13.5, lift = st.crowdT > 0 ? Math.max(0, st.crowd) * 4 * Math.abs(Math.sin(i * 1.7 + st.t * 9)) : 0;
        c.fillStyle = ['#6b5a4a', '#8a3b32', '#3a4f6b', '#b9a27a'][(i * 7 + r) % 4];
        c.fillRect(x, 6 + r * 7 - lift, 8, 5); c.fillRect(x, 589 - r * 7 + lift, 8, 5);
      }
      const g = c.createLinearGradient(0, 30, 0, 570); g.addColorStop(0, '#1f6b4a'); g.addColorStop(1, '#174f38'); c.fillStyle = g; c.fillRect(X(0), Y(0), X(100) - X(0), Y(60) - Y(0));
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.strokeRect(X(0), Y(0), X(100) - X(0), Y(60) - Y(0));
      c.setLineDash([10, 10]); c.beginPath(); c.moveTo(X(50), Y(0)); c.lineTo(X(50), Y(60)); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(X(50), Y(30), 50, 0, Math.PI * 2); c.stroke();
      for (let j = 0; j < 2; j++) { const h = reach(j) * 9; c.fillStyle = S[j].col || (j ? '#2f6db3' : '#e07a2e'); c.shadowColor = c.fillStyle; c.shadowBlur = 14; c.fillRect(X(j === 0 ? 3 : 97) - 5, Y(st.py[j]) - h / 2, 10, h); c.shadowBlur = 0; }
      if (!st.over) {
        st.trail.forEach(([x, y], i) => { c.fillStyle = `rgba(255,240,200,${Math.max(0, 0.28 - i * 0.03)})`; c.beginPath(); c.arc(X(x), Y(y), Math.max(1, 6 - i * 0.5), 0, Math.PI * 2); c.fill(); });
        c.fillStyle = '#fff6dc'; c.shadowColor = '#ffe2a0'; c.shadowBlur = 16; c.beginPath(); c.arc(X(st.bx), Y(st.by), 7, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
      }
      c.fillStyle = 'rgba(255,255,255,.9)'; c.font = '600 26px Georgia, serif'; c.textAlign = 'center';
      c.fillText(String(st.sc[0]), X(44), Y(6)); c.fillText(String(st.sc[1]), X(56), Y(6));
      if (st.wait && !st.over) { c.font = 'italic 20px Georgia, serif'; c.fillStyle = '#ffe9b8'; c.fillText(st.started ? 'Next serve\u2026' : 'Press Space to serve', X(50), Y(52)); }
    }
    let last = performance.now(), raf = 0;
    const loop = (now) => {
      const dt = Math.min(0.25, (now - last) / 1000); last = now;
      if (!st.over) step(dt);
      st.crowdT = Math.max(0, st.crowdT - dt);
      draw(); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
}

// ---- screens
const hd = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
const note = (t) => el('div', { style: { fontSize: '12.5px', opacity: 0.85, padding: '2px 0' } }, t);
const sel = (items, val) => { const s = el('select', { style: { maxWidth: '100%' } }, ...items.map(([v, t]) => el('option', { value: v }, t))); if (val != null) s.value = String(val); return s; };
const ROWG = { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)', fontSize: '12.5px' };
const GOLD = { borderColor: '#d4af37' };

// the League page on the phone (Phone -> Life & town -> The League): play, enter, and the Owner's Override
export function courtBlock(G, b, redraw) {
  const C = court(G), you = youName(G);
  const refresh = () => { try { redraw?.(); } catch (e) { } };
  b.append(hd('On court \u00b7 play a match yourself'));
  const mine = sidesOf(G, you);
  if (!mine.length) b.append(note(`You are not on a side yet. Enter one at the court desk (${C.bypass ? 'entry fees are waived by the Owner\u2019s Override' : `entry fee ${fmt(C.fees.league)} in the League, ${fmt(C.fees.acad)} at the Academies`}), or put yourself on one with the Owner\u2019s Override.`));
  for (const { comp, t } of mine) {
    const tm = comp === 'league' ? tonightFor(G, t.id) : classicNow(G);
    const row = el('div', { style: { ...ROWG } }, el('span', { style: { flex: '1 1 200px' } }, `${t.name} \u00b7 ${compName(comp)}`));
    if (tm) row.append(el('button', { class: 'btn small primary', onclick: () => playOnCourt(G, planMatch(G, { comp, team: t.id, player: you, kind: 'league' })).then(refresh) }, comp === 'acad' ? 'Play the Pong Classic' : 'Play tonight\u2019s League match'));
    row.append(el('button', { class: 'btn small', onclick: () => playOnCourt(G, planMatch(G, { comp, team: t.id, player: you, kind: 'exhibition' })).then(refresh) }, 'Play an exhibition'));
    b.append(row);
  }
  b.append(el('div', { class: 'acts', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } },
    el('button', { class: 'btn small', onclick: () => courtDesk(G).then(refresh) }, 'The court desk'),
    el('button', { class: 'btn small', style: GOLD, onclick: () => ownerPanel(G).then(refresh) }, '\u265b Owner\u2019s Override'),
    el('button', { class: 'btn small', style: GOLD, 'data-ownerdesk': true, onclick: () => G.franchiseEcon?.openOwnerDesk().then(refresh) }, 'Owner\u2019s Desk \u00b7 franchise books')));
  if (C.log.length) { b.append(hd('Played on court')); for (const r of C.log.slice(0, 6)) b.append(note(`Day ${r.d}: ${r.a} ${r.sc[0]}\u2013${r.sc[1]} ${r.b} \u00b7 ${r.pa} v ${r.pb}${r.kind === 'exhibition' ? ' \u00b7 exhibition' : ''}${r.forfeit ? ' \u00b7 forfeit' : ''}`)); }
}

function sheet(G, id, title) {
  document.getElementById(id)?.remove();
  G._tvHold = true; G.input?.releaseLock?.();
  const back = el('div', { id, style: { position: 'fixed', inset: '0', zIndex: 65, background: 'rgba(5,6,8,.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', color: '#f0e6d2', font: '14px var(--sans,system-ui)' } });
  const card = el('div', { style: { width: 'min(780px, 96vw)', maxHeight: '90vh', overflow: 'auto', background: '#14171d', border: '1px solid rgba(212,175,55,.35)', borderRadius: '14px', padding: '16px 18px', boxShadow: '0 20px 80px rgba(0,0,0,.6)' } });
  back.append(card); document.body.append(back);
  card.append(el('h2', { style: { margin: '0 0 6px', font: '600 22px var(--serif,Georgia,serif)' } }, title));
  return { back, card };
}

// the court desk: enter yourself or anyone on a side, and step onto the court
export function courtDesk(G) {
  return new Promise((done) => {
    const { back, card } = sheet(G, 'courtdesk', 'The court desk \u00b7 Kings Bend Ground');
    const body = el('div'); card.append(body);
    let deskMsg = '';
    const close = () => { back.remove(); G._tvHold = false; done(); };
    const go = (plan) => { back.remove(); G._tvHold = false; playOnCourt(G, plan).then(() => done()); };
    const draw = () => {
      body.innerHTML = ''; const C = court(G), you = youName(G), s = G.career.s;
      body.append(el('p', { class: 'note' }, `Your purse: ${fmt(s.cash || 0)}. Entry fees: ${fmt(C.fees.league)} in the League, ${fmt(C.fees.acad)} at the Academies${C.bypass ? ' (waived: the Owner\u2019s Override is on)' : ''}. The winner\u2019s purse: ${fmt(C.purses.league)} in the League, ${fmt(C.purses.acad)} at the Academies. A League or Classic match played on court counts in the table; an exhibition counts in the players\u2019 records.`));
      body.append(hd('Enter a side'));
      const people = worldPeople(G);
      const who = sel(people.map((p) => [p, p === you ? `${p} (you)` : p]), you);
      const comp = sel([['league', 'The Pong League'], ['acad', 'The Academies (Pong Classic)']], 'league');
      const team = sel([]);
      const fillTeams = () => { team.innerHTML = ''; for (const t of compTeams(G, comp.value)) team.append(el('option', { value: t.id }, t.name)); };
      fillTeams(); comp.onchange = fillTeams;
      const msg = el('div', { style: { fontSize: '12.5px', marginTop: '4px', minHeight: '18px' } });
      body.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, who, comp, team,
        el('button', { class: 'btn small primary', onclick: () => { const r = enter(G, { comp: comp.value, team: team.value, name: who.value }); deskMsg = r.msg; draw(); } }, 'Enter')));
      msg.textContent = deskMsg; body.append(msg);
      // the sides with someone entered or placed on them, and yours
      const rows = [];
      for (const e of C.entries.filter((x) => !x.out)) { const t = teamOf(G, e.comp, e.team); if (t && (t.players || []).some((p) => p.name === e.name)) rows.push({ comp: e.comp, t, name: e.name, e }); }
      for (const { comp: cp, t } of sidesOf(G, you)) if (!rows.some((r) => r.comp === cp && r.t === t && r.name === you)) rows.push({ comp: cp, t, name: you, e: null });
      if (rows.length) {
        body.append(hd('On the rosters'));
        for (const r of rows.slice(0, 14)) {
          const tm = r.comp === 'league' ? tonightFor(G, r.t.id) : classicNow(G), e = r.e;
          const row = el('div', { style: ROWG }, el('span', { style: { flex: '1 1 240px' } }, `${r.name}${r.name === you ? ' (you)' : ''} \u00b7 ${r.t.name}${e ? ` \u00b7 won ${e.w || 0}, lost ${e.l || 0}${e.fee ? ` \u00b7 fee ${fmt(e.fee)}` : e.byOwner ? ' \u00b7 placed by the owner' : ''}${e.earned ? ` \u00b7 purses ${fmt(e.earned)}` : ''}` : ''}`));
          if (tm) row.append(el('button', { class: 'btn small primary', onclick: () => go(planMatch(G, { comp: r.comp, team: r.t.id, player: r.name, kind: 'league' })) }, r.comp === 'acad' ? 'Play the Classic' : 'Play tonight\u2019s match'));
          row.append(el('button', { class: 'btn small', onclick: () => go(planMatch(G, { comp: r.comp, team: r.t.id, player: r.name, kind: 'exhibition' })) }, 'Exhibition'));
          body.append(row);
        }
      }
      if (C.log.length) { body.append(hd('Played on court')); for (const r of C.log.slice(0, 6)) body.append(note(`Day ${r.d}: ${r.a} ${r.sc[0]}\u2013${r.sc[1]} ${r.b} \u00b7 ${r.pa} v ${r.pb}${r.kind === 'exhibition' ? ' \u00b7 exhibition' : ''}${r.forfeit ? ' \u00b7 forfeit' : ''}`)); }
      body.append(el('div', { class: 'acts', style: { display: 'flex', gap: '8px', marginTop: '12px' } },
        el('button', { class: 'btn small', style: GOLD, onclick: () => { back.remove(); ownerPanel(G).then(done); } }, '\u265b Owner\u2019s Override'),
        el('button', { class: 'btn', onclick: close }, 'Close')));
    };
    draw();
  });
}

// the Owner's Override
export function ownerPanel(G) {
  return new Promise((done) => {
    const { back, card } = sheet(G, 'owneroverride', '\u265b Owner\u2019s Override \u00b7 the League and the Academies');
    card.style.borderColor = 'rgba(212,175,55,.8)';
    const body = el('div'); card.append(body);
    let comp = 'league', team = null, last = '';
    const close = () => { back.remove(); G._tvHold = false; done(); };
    const go = (plan) => { back.remove(); G._tvHold = false; playOnCourt(G, plan).then(() => done()); };
    const draw = () => {
      body.innerHTML = ''; const C = court(G), you = youName(G);
      body.append(el('p', { class: 'note' }, 'As owner you may waive every entry fee, put yourself or anyone in the world on any side of the Pong League or the Academies, take players off or move them, and start a match on court at once.'));
      body.append(el('button', { class: 'btn small', style: GOLD, 'data-ownerdesk': true, onclick: () => { close(); G.franchiseEcon?.openOwnerDesk('ledger', comp === 'league' && team != null ? 'pong:' + team : null); } }, 'Owner\u2019s Desk \u00b7 valuations, payroll, prices, arena'));
      const cs = sel([['league', 'The Pong League'], ['acad', 'The Academies (Pong Classic)']], comp); cs.onchange = () => { comp = cs.value; team = null; draw(); };
      body.append(hd(`Entry fees \u00b7 ${compName(comp)}`));
      const tog = el('button', { class: 'btn small' + (C.bypass ? ' primary' : ''), onclick: () => { setBypass(G, !C.bypass); last = C.bypass ? 'Every entry fee is waived.' : 'Entry fees are charged again.'; draw(); } }, C.bypass ? 'Entry fees: BYPASSED (click to charge fees again)' : 'Bypass all entry fees');
      const feeIn = el('input', { type: 'number', min: '0', value: C.fees[comp], style: { width: '80px' }, 'aria-label': 'Entry fee' });
      const purseIn = el('input', { type: 'number', min: '0', value: C.purses[comp], style: { width: '80px' }, 'aria-label': "Winner's purse" });
      body.append(el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } }, tog, el('span', { style: { fontSize: '12.5px' } }, 'Fee'), feeIn, el('span', { style: { fontSize: '12.5px' } }, 'Purse'), purseIn,
        el('button', { class: 'btn small', onclick: () => { setMoney(G, { fee: +feeIn.value, purse: +purseIn.value, comp }); last = 'Fees and purses set.'; draw(); } }, 'Set')));
      body.append(hd('Rosters'));
      const T = compTeams(G, comp); if (team == null || !T.some((t) => String(t.id) === String(team))) team = T[0]?.id;
      const ts = sel(T.map((t) => [t.id, `${t.name} (${(t.players || []).length})`]), team); ts.onchange = () => { team = ts.value; draw(); };
      body.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, cs, ts));
      const t = teamOf(G, comp, team), msg = el('div', { style: { fontSize: '12.5px', minHeight: '18px', margin: '4px 0', color: '#e9d59a' } }, last);
      if (t) {
        const ln = comp === 'acad' ? C.lineup[t.id] : t.lineup;
        const tm = comp === 'league' ? tonightFor(G, t.id) : classicNow(G);
        for (const p of t.players || []) {
          const row = el('div', { style: ROWG }, el('span', { style: { flex: '1 1 220px', fontWeight: p.name === you ? '700' : '' } }, `${p.name}${p.name === you ? ' (you)' : ''} \u00b7 rated ${PG.rating(p)} \u00b7 won ${p.w || 0}, lost ${p.l || 0}${ln === p.name ? ' \u00b7 starts' : ''}${p.entered ? ' \u00b7 entered' : ''}`));
          if (ln !== p.name) row.append(el('button', { class: 'btn small', onclick: () => { setStarter(G, comp, t, p.name); syncTonight(G, comp, t); last = `${p.name} starts for the ${t.name}.`; draw(); } }, 'Start'));
          if (tm) row.append(el('button', { class: 'btn small primary', onclick: () => go(planMatch(G, { comp, team: t.id, player: p.name, kind: 'league' })) }, 'Play their match'));
          row.append(el('button', { class: 'btn small', onclick: () => go(planMatch(G, { comp, team: t.id, player: p.name, kind: 'exhibition' })) }, 'Exhibition'));
          row.append(el('button', { class: 'btn small', onclick: () => { last = ownerRemove(G, { comp, team: t.id, name: p.name }).msg; draw(); } }, 'Remove'));
          body.append(row);
        }
        body.append(hd('Place anyone on this side'));
        const people = worldPeople(G);
        const who = sel(people.map((p) => [p, p === you ? `${p} (you)` : p]), you);
        const typed = el('input', { type: 'text', placeholder: 'or type a name', style: { width: '150px' }, 'aria-label': 'Name to place' });
        body.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } },
          el('button', { class: 'btn small primary', style: GOLD, onclick: () => { last = ownerPlace(G, { comp, team: t.id, name: you }).msg; draw(); } }, 'Put me on this side'),
          who, typed, el('button', { class: 'btn small primary', onclick: () => { last = ownerPlace(G, { comp, team: t.id, name: typed.value.trim() || who.value }).msg; draw(); } }, 'Place on this side')));
        body.append(msg);
        const play = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } });
        if (tm) play.append(el('button', { class: 'btn small primary', onclick: () => go(planMatch(G, { comp, team: t.id, kind: 'league' })) }, comp === 'acad' ? 'Jump into the Pong Classic' : 'Jump into tonight\u2019s League match'));
        play.append(el('button', { class: 'btn small', onclick: () => go(planMatch(G, { comp, team: t.id, kind: 'exhibition' })) }, 'Start an exhibition on court'));
        body.append(hd('Matches'), play);
      }
      if (C.bench?.length) { body.append(hd('Taken off (put back)')); C.bench.forEach((bch, i) => { const bt = teamOf(G, bch.comp, bch.team); body.append(el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12.5px' } }, el('span', null, `${bch.p.name} \u00b7 ${bt?.name || ''}`), el('button', { class: 'btn small', onclick: () => { last = ownerRestore(G, i).msg; draw(); } }, 'Put back'))); }); }
      body.append(el('div', { class: 'acts', style: { display: 'flex', gap: '8px', marginTop: '12px' } }, el('button', { class: 'btn small', onclick: () => { back.remove(); courtDesk(G).then(done); } }, 'The court desk'), el('button', { class: 'btn', onclick: close }, 'Close')));
    };
    draw();
  });
}

// a small button at the Ground while you are there or in your seat
export function startCourt(G) {
  if (G._court || typeof document === 'undefined') return; G._court = true;
  G.courtDesk = { desk: () => courtDesk(G), owner: () => ownerPanel(G), play: (o) => playOnCourt(G, planMatch(G, o)), api: { enter, ownerPlace, ownerRemove, setBypass, recordPlayed, planMatch } };
  const btn = el('button', { id: 'groundcourt', type: 'button', style: { position: 'fixed', right: '14px', bottom: '64px', zIndex: 38, display: 'none', padding: '8px 12px', borderRadius: '10px', border: '1px solid rgba(212,175,55,.7)', background: 'rgba(12,14,18,.82)', color: '#f0e6d2', font: '600 13px var(--sans,system-ui)', cursor: 'pointer' } }, '\u265b Court desk \u00b7 Owner\u2019s Override');
  btn.onclick = () => courtDesk(G);
  document.body.append(btn);
  let last = 0;
  (G.tickers ||= []).push(() => {
    const t = performance.now(); if (t - last < 500) return; last = t;
    const S = G.city?.stadium, p = G.player?.body?.pos; if (!S || !p || !G.career?.s) { btn.style.display = 'none'; return; }
    const near = Math.hypot(p.x - S.cx, p.z - S.cz) < 150 || !!G.player?.seat?.ground;
    const busy = OPEN || document.getElementById('courtdesk') || document.getElementById('owneroverride') || document.getElementById('pongtv');
    btn.style.display = near && !busy ? '' : 'none';
  });
}
