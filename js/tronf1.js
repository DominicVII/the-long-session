// tronf1.js — JAP-82: the Republic Grand Prix Series (F1-style racing league), the Republic Light-Grid League
// (competitive Neon Tron extreme sports, watchable at Kings Bend Stadium and at the Republic Motor Speedway),
// full athlete incentives for both, and Republic scientists' progressive Tron technology R&D.
// Every driver, rider, engineer, chief and scientist is a real named citizen from G.seed.npcs. Results come from
// attributes (engine, aero, tyres, skill, consistency, pit crew; rider speed, agility, disc skill), never from dice.
// League state is kept compact on G.career.s.tronF1 so it persists with the normal save.
import * as THREE from 'three';
import { ensureWorldCitizens } from './stadiumlife.js';
import { initRacetrack, trackPoint, CIRCUIT_M, RACETRACK } from './racetrack.js';

const PTS_F1 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const PTS_TRON = [10, 8, 6, 5, 4, 3, 2, 1];
const F1_ROUNDS = 10, TRON_ROUNDS = 8;
const LAPS_F1 = 12, TRON_TIME = 75;           // race length: 12 laps; Tron bout: 75 s of grid time

const CONSTRUCTORS = [
  ['Kings Bend Racing', 'Kings Bend', 0xd8681a, 0x1b1e26, 'Esopus Power & Light'],
  ['Oranje Works GP', 'Nieuw Oranje', 0xf07f1e, 0xf4f1ea, 'The River Road Motor Works'],
  ['Esopus Motorsport', 'Esopus', 0x1f4f8f, 0xd9c27a, 'Esopus Union Station'],
  ['Capitol Arrow', 'The Capital', 0x7a1f2b, 0xe8e2d0, 'The Federal Building'],
  ['Hudson Vale GP', 'Hudson Vale', 0x1e6b4a, 0xf0f0f0, 'The County of Nieuw Oranje'],
  ['Republic Silver Arrows', 'Republic', 0xb8c0c8, 0x1aa3a8, 'Cinema Rex'],
  ['Canal Street Racing', 'Canal Street', 0x2b2f8f, 0xffd23f, 'The Labour Exchange'],
  ['Sovereign GP', 'Sovereign', 0x3b1f5c, 0xd4af37, 'Kings Bend Pictures'],
];
const TRON_TEAMS = [
  ['Midshipmen Grid', 'Naval Academy', 0x39f3ff, 'academy'],
  ['Cadet Vanguard', 'Military College', 0xffb02e, 'academy'],
  ['Kings Bend Lightworks', 'Kings Bend', 0xff7a1a, 'civic'],
  ['Esopus Photonic', 'Esopus', 0x3f7dff, 'civic'],
  ['Capitol Lumen', 'Capitol', 0xff3fd1, 'pro'],
  ['Republic Grid Elite', 'Republic', 0x7dff5a, 'pro'],
];
export const RND_MILESTONES = [
  ['Solid-Light Containment', 'Solid light held inside a stable field: the Light-Grid floor can be laid.'],
  ['Photonic Trail Stabilization', 'Light-cycle trails stand as solid walls: trail duels are sanctioned.'],
  ['Kinetic Disc Harmonics', 'Identity discs ricochet true: the arena disc duel joins the league.'],
  ['Zero-Drag Light-Cycle Propulsion', 'Light-cycles run faster and cleaner on track and arena.'],
  ['Full Holo-Grid Synthesis', 'A full holographic grid: the spectacle peaks at both venues.'],
];

// ---------------------------------------------------------------- helpers
const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const attr = (name, key, lo, hi) => lo + (hash(name + '|' + key) % 1000) / 999 * (hi - lo);
const r2 = (n) => Math.round(n * 100) / 100;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const dayOf = (G) => G.career?.s?.day ?? G.clock?.day ?? 541;
const minOf = (G) => G.clock?.minute ?? G.career?.s?.minute ?? 720;

function citizens(G) {
  let pool = [];
  try { pool = ensureWorldCitizens(G, 320) || []; } catch (e) { pool = G.seed?.npcs || []; }
  const you = G.seed?.you?.name;
  return pool.filter((c) => c && c.name && c.name !== you);
}
// deterministic spread pick, never repeating a citizen
function pickSpread(pool, used, n, salt) {
  const out = []; if (!pool.length) return out;
  const start = hash(salt) % pool.length, step = Math.max(1, Math.floor(pool.length / (n * 3)) | 1);
  for (let k = 0; out.length < n && k < pool.length * 2; k++) { const c = pool[(start + k * step) % pool.length]; if (!used.has(c.name)) { used.add(c.name); out.push(c); } }
  return out;
}

// ---------------------------------------------------------------- league state (compact, saved on G.career.s)
function blank() {
  return { v: 1, season: 1, f1: { round: 0, teams: [], drivers: {}, dc: {}, cc: {}, results: [], champs: [] },
    tron: { season: 1, round: 0, teams: [], riders: {}, rc: {}, tc: {}, ac: {}, results: [], champs: [] },
    rnd: { progress: 0, level: 0, scientists: [], log: [] }, fame: {}, trophies: [], contracts: {}, done: {}, press: [] };
}
function stateOf(G) {
  const s = G.career?.s; if (!s) return null;
  const S = (s.tronF1 ||= blank());
  S.f1 ||= blank().f1; S.tron ||= blank().tron; S.rnd ||= blank().rnd; S.fame ||= {}; S.done ||= {}; S.contracts ||= {}; S.trophies ||= []; S.press ||= [];
  return S;
}

function ensureRosters(G, S) {
  const pool = citizens(G); if (pool.length < 40) return false;
  const used = new Set();
  for (const t of [...S.f1.teams, ...S.tron.teams]) for (const n of [...(t.drivers || t.riders || []), t.chief].filter(Boolean)) used.add(n);
  for (const n of S.rnd.scientists.map((q) => q.name)) used.add(n);
  if (!S.f1.teams.length) {
    S.f1.teams = CONSTRUCTORS.map(([name, base, c1, c2, sponsor], i) => {
      const [d1, d2, chief] = pickSpread(pool, used, 3, 'f1:' + name);
      const t = { id: 'f1' + i, name, base, cols: [c1, c2], sponsor, chief: chief?.name || null, drivers: [d1?.name, d2?.name].filter(Boolean),
        engine: r2(attr(name, 'engine', 0.82, 1.0)), aero: r2(attr(name, 'aero', 0.8, 1.0)), pit: r2(attr(name, 'pitcrew', 0.8, 1.0)),
        budget: Math.round(attr(name, 'budget', 18, 46)) };
      for (const d of t.drivers) S.f1.drivers[d] = mkDriver(d, t.id);
      return t;
    });
  }
  if (!S.tron.teams.length) {
    S.tron.teams = TRON_TEAMS.map(([name, base, col, kind], i) => {
      const [r1, r2_, r3, chief] = pickSpread(pool, used, 4, 'tron:' + name);
      const t = { id: 'tr' + i, name, base, col, kind, chief: chief?.name || null, riders: [r1, r2_, r3].map((q) => q?.name).filter(Boolean) };
      for (const d of t.riders) S.tron.riders[d] = { name: d, team: t.id, speed: r2(attr(d, 'tspeed', 0.8, 1)), agility: r2(attr(d, 'agility', 0.78, 1)), disc: r2(attr(d, 'disc', 0.75, 1)), nerve: r2(attr(d, 'nerve', 0.75, 1)), pts: 0, wins: 0, derezzed: 0 };
      return t;
    });
  }
  if (!S.rnd.scientists.length) {
    const sci = pool.filter((c) => /scien|physic|engineer|professor|research|academ|chemist|math/i.test(String(c.role || c.job || c.title || '')));
    const src = sci.length >= 4 ? sci : pool;
    S.rnd.scientists = pickSpread(src, used, 5, 'rnd:scientists').map((c, i) => ({ name: c.name, field: ['Photonics', 'Field Theory', 'Materials', 'Applied Optics', 'Plasma Dynamics'][i], skill: r2(attr(c.name, 'rnd', 0.8, 1)), credit: 0 }));
  }
  return true;
}
function mkDriver(d, team) {
  return { name: d, team, skill: r2(attr(d, 'skill', 0.8, 1)), consistency: r2(attr(d, 'consistency', 0.8, 1)), wet: r2(attr(d, 'racecraft', 0.8, 1)), pts: 0, wins: 0, podiums: 0, poles: 0 };
}
const teamOf = (S, id) => S.f1.teams.find((t) => t.id === id);
const tteamOf = (S, id) => S.tron.teams.find((t) => t.id === id);

// ---------------------------------------------------------------- calendar: deterministic from the day
// F1: every 3rd day from day 542, 14:00. Tron at the Stadium: days ≡ 1 (mod 3) from 543, 19:00. Tron at the Racetrack: days ≡ 2 (mod 3) from 544, 19:30.
const F1_AT = 14 * 60, TRON_S_AT = 19 * 60, TRON_R_AT = 19 * 60 + 30;
export function eventsOn(day) {
  const out = [];
  if (day >= 542 && (day - 542) % 3 === 0) out.push({ kind: 'f1', venue: 'racetrack', at: F1_AT });
  if (day >= 543 && (day - 543) % 3 === 0) out.push({ kind: 'tron', venue: 'stadium', at: TRON_S_AT });
  if (day >= 544 && (day - 544) % 3 === 0) out.push({ kind: 'tron', venue: 'racetrack', at: TRON_R_AT });
  return out;
}
function nextEvent(day, minute, kind, venue) {
  for (let d = day; d < day + 8; d++) for (const e of eventsOn(d)) if (e.kind === kind && (!venue || e.venue === venue) && (d > day || e.at > minute)) return { ...e, day: d };
  return null;
}

// ---------------------------------------------------------------- F1 simulation (attribute-driven, no RNG)
function simulateF1(S, day) {
  const round = S.f1.round + 1;
  const entries = [];
  for (const t of S.f1.teams) for (const dn of t.drivers) {
    const d = S.f1.drivers[dn]; if (!d) continue;
    // car pace: engine and aero of the constructor, driver skill and racecraft; form varies by round deterministically
    const form = (attr(dn, 'form' + S.season + ':' + round, -1, 1)) * (1 - d.consistency) * 0.06;
    const pace = 0.42 * t.engine + 0.30 * t.aero + 0.22 * d.skill + 0.06 * d.wet + form;
    entries.push({ name: dn, team: t.id, pace, wear: 0.55 + (1 - d.consistency) * 0.3, pit: t.pit, d, t });
  }
  // grid by qualifying pace
  entries.sort((a, b) => b.pace - a.pace || a.name.localeCompare(b.name));
  entries.forEach((e, i) => { e.grid = i + 1; e.prog = -i * 0.012; e.pits = 0; e.laps = []; e.pitLap = 4 + Math.round((1 - e.wear) * 5) + (i % 2); });
  const pole = entries[0]?.name;
  const hist = [];   // per-lap order for overtakes
  let overtakes = 0;
  for (let lap = 1; lap <= LAPS_F1; lap++) {
    for (const e of entries) {
      e.tyre = Math.max(0.86, 1 - e.wear * 0.035 * (lap - (e.pits ? e.pitLap : 0)));
      let lapPace = e.pace * e.tyre;
      // dirty air / traffic: a slower car stuck behind loses a little, a faster car behind finds a way past on the straights
      if (lap === e.pitLap && !e.pits) { e.pits = 1; lapPace -= (2.2 + (1 - e.pit) * 2.4) / 24; }   // pit stop costs seconds of a ~24 s lap
      e.prog += lapPace; e.laps.push(r2(lapPace));
    }
    const order = [...entries].sort((a, b) => b.prog - a.prog);
    if (hist.length) for (let i = 0; i < order.length; i++) { const was = hist[hist.length - 1].indexOf(order[i]); if (was > i) overtakes += was - i; }
    hist.push(order);
  }
  const order = [...entries].sort((a, b) => b.prog - a.prog || a.grid - b.grid);
  const lead = order[0]?.prog || 1;
  const rows = order.map((e, i) => ({ pos: i + 1, name: e.name, team: e.team, grid: e.grid, pts: PTS_F1[i] || 0, gap: i ? '+' + ((lead - e.prog) * 24).toFixed(2) + 's' : 'WINNER', pits: e.pits }));
  // championship points, incentives
  const res = { season: S.season, round, day, rows: rows.slice(0, 16).map((r) => ({ p: r.pos, n: r.name, t: r.team, g: r.grid, gap: r.gap })), overtakes };
  return { rows, entries, overtakes, round, pole, res };
}

// ---------------------------------------------------------------- Tron simulation
function simulateTron(S, day, venue) {
  const round = S.tron.round + 1, lvl = S.rnd.level, tSeason = S.tron.season || 1;
  const riders = [];
  for (const t of S.tron.teams) for (const rn of t.riders) {
    const r = S.tron.riders[rn]; if (!r) continue;
    const form = attr(rn, 'tform' + tSeason + ':' + round, -1, 1) * (1 - r.nerve) * 0.08;
    // venue favours: arena disc duels reward disc skill (needs milestone 3); the full circuit rewards speed
    const discOn = venue === 'stadium' && lvl >= 3;
    const score = venue === 'racetrack' ? 0.5 * r.speed + 0.3 * r.agility + 0.2 * r.nerve : discOn ? 0.3 * r.speed + 0.3 * r.agility + 0.4 * r.disc : 0.4 * r.speed + 0.4 * r.agility + 0.2 * r.nerve;
    riders.push({ name: rn, team: t.id, score: score + form + lvl * 0.01, r });
  }
  riders.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  // trail elimination: riders whose score trails the leader by more than a margin are derezzed, weakest first, deterministically
  const top = riders[0]?.score || 1, cut = 0.035 + (venue === 'stadium' ? 0.01 : 0);
  const rows = riders.map((e, i) => ({ pos: i + 1, name: e.name, team: e.team, pts: PTS_TRON[i] || 0, out: e.score < top - cut }));
  const res = { season: tSeason, round, day, venue, rows: rows.map((r) => ({ p: r.pos, n: r.name, t: r.team, o: r.out ? 1 : 0 })) };
  return { rows, riders, round, res };
}

// ---------------------------------------------------------------- incentives: pay, fame, approval, press, trophies
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
function citOf(G, name) { return (G.seed?.npcs || []).find((c) => c?.name === name); }
function reward(G, S, name, { pay = 0, fame = 0, contract = null }) {
  const c = citOf(G, name); if (c && pay) c.cash = Math.round((Number(c.cash) || 0) + pay);
  S.fame[name] = r2((S.fame[name] || 0) + fame); if (c) c.fame = r2((Number(c.fame) || 0) + fame);
  if (contract) S.contracts[name] = contract;
}
function press(G, S, text) { S.press.unshift({ d: dayOf(G), t: text }); S.press.length = Math.min(S.press.length, 12); try { G.career?.wire?.(text, 'The Sporting Courier'); } catch (e) { /* wire optional */ } }
function nudgeApproval(G, v) { try { if (G.career?.nudge) G.career.nudge('approval', v, 0, 100); else if (G.career?.s) G.career.s.approval = Math.max(0, Math.min(100, (G.career.s.approval ?? 60) + v)); } catch (e) { /* */ } }

function settleF1(G, S, sim, day) {
  sim.rows.forEach((r) => { const d = S.f1.drivers[r.name]; if (!d) return; d.pts += r.pts; if (r.pos === 1) d.wins++; if (r.pos <= 3) d.podiums++; S.f1.cc[r.team] = (S.f1.cc[r.team] || 0) + r.pts; });
  if (sim.pole && S.f1.drivers[sim.pole]) S.f1.drivers[sim.pole].poles++;
  S.f1.round = sim.round; S.f1.results.unshift(sim.res); S.f1.results.length = Math.min(S.f1.results.length, 10);
  const purse = [120000, 80000, 60000, 40000, 30000, 22000, 16000, 12000, 9000, 6000];
  sim.rows.forEach((r) => { const t = teamOf(S, r.team); reward(G, S, r.name, { pay: (purse[r.pos - 1] || 3000) + (t ? t.budget * 250 : 0), fame: r.pos === 1 ? 6 : r.pos <= 3 ? 3.5 : r.pos <= 10 ? 1.2 : 0.4,
    contract: { league: 'F1', team: t?.name, salary: Math.round((t?.budget || 20) * 18000 * (0.6 + (S.f1.drivers[r.name]?.skill || 0.8) * 0.5)), season: S.season, sponsor: t?.sponsor } }); });
  const w = sim.rows[0], p2 = sim.rows[1], t = teamOf(S, w?.team);
  press(G, S, 'Grand Prix, Round ' + sim.round + ': ' + w?.name + ' (' + (t?.name || '') + ') wins at the Republic Motor Speedway' + (p2 ? ' from ' + p2.name + ' by ' + p2.gap.slice(1) : '') + '. ' + sim.overtakes + ' overtakes. “' + quote(w?.name, sim.round) + ',” said ' + w?.name + '.');
  nudgeApproval(G, 0.3);
  if (S.f1.round >= F1_ROUNDS) endF1Season(G, S);
}
function settleTron(G, S, sim, day, venue) {
  sim.rows.forEach((row) => { const r = S.tron.riders[row.name]; if (!r) return; r.pts += row.pts; if (row.pos === 1) r.wins++; if (row.out) r.derezzed++; S.tron.tc[row.team] = (S.tron.tc[row.team] || 0) + row.pts; if (tteamOf(S, row.team)?.kind === 'academy') S.tron.ac[row.team] = (S.tron.ac[row.team] || 0) + row.pts; });
  S.tron.round = sim.round; S.tron.results.unshift(sim.res); S.tron.results.length = Math.min(S.tron.results.length, 8);
  const purse = [40000, 26000, 18000, 12000, 9000, 7000, 5000, 4000];
  sim.rows.forEach((r) => { const t = tteamOf(S, r.team); reward(G, S, r.name, { pay: purse[r.pos - 1] || 2000, fame: r.pos === 1 ? 5 : r.pos <= 3 ? 2.5 : 0.6,
    contract: { league: 'Tron', team: t?.name, salary: Math.round(60000 + (S.tron.riders[r.name]?.speed || 0.8) * 90000), season: S.season, sponsor: t?.base } }); });
  const w = sim.rows[0], t = tteamOf(S, w?.team);
  press(G, S, 'Light-Grid League, Round ' + sim.round + ' at ' + (venue === 'stadium' ? 'Kings Bend Stadium' : 'the Republic Motor Speedway') + ': ' + w?.name + ' (' + (t?.name || '') + ') takes the grid. “' + tquote(w?.name, sim.round + 7) + ',” said ' + w?.name + '.');
  nudgeApproval(G, 0.2);
  if (S.tron.round >= TRON_ROUNDS) endTronSeason(G, S);
}
const QUOTES = ['The car was on rails through the banking today.', 'We kept our tyres alive and it paid us back.', 'That last stint was the race.', 'The team gave me everything; this one is theirs.', 'I held my line and the gap came to me.', 'Every lap out there was a fight worth having.'];
const quote = (name, k) => QUOTES[hash(String(name) + k) % QUOTES.length];
const TQUOTES = ['I read the trails and turned where they could not.', 'My line held and theirs came down.', 'The grid rewards nerve.', 'Every wall of light out there was a choice.', 'I trusted the cycle and it carried me.', 'We trained for exactly that duel.'];
const tquote = (name, k) => TQUOTES[hash(String(name) + k) % TQUOTES.length];

function endF1Season(G, S) {
  const dc = Object.values(S.f1.drivers).sort((a, b) => b.pts - a.pts || b.wins - a.wins)[0];
  const cc = Object.entries(S.f1.cc).sort((a, b) => b[1] - a[1])[0];
  if (dc) { S.trophies.push({ season: S.season, title: "Drivers' Champion", name: dc.name }); reward(G, S, dc.name, { pay: 250000, fame: 12 }); }
  if (cc) { const t = teamOf(S, cc[0]); S.trophies.push({ season: S.season, title: "Constructors' Champion", name: t?.name }); if (t?.chief) reward(G, S, t.chief, { pay: 100000, fame: 6 }); }
  S.f1.champs.unshift({ season: S.season, driver: dc?.name, team: teamOf(S, cc?.[0])?.name });
  press(G, S, 'Season ' + S.season + " Grand Prix: " + (dc?.name || '') + " is Drivers' Champion; " + (teamOf(S, cc?.[0])?.name || '') + " take the Constructors' trophy.");
  S.f1.round = 0; for (const d of Object.values(S.f1.drivers)) d.pts = 0; S.f1.cc = {};
  S.season++;
}
function endTronSeason(G, S) {
  const rc = Object.values(S.tron.riders).sort((a, b) => b.pts - a.pts || b.wins - a.wins)[0];
  const tc = Object.entries(S.tron.tc).sort((a, b) => b[1] - a[1])[0];
  const ac = Object.entries(S.tron.ac).sort((a, b) => b[1] - a[1])[0];
  if (rc) { S.trophies.push({ season: (S.tron.season || 1), title: 'Tron Grid Champion', name: rc.name }); reward(G, S, rc.name, { pay: 90000, fame: 10 }); }
  if (tc) S.trophies.push({ season: (S.tron.season || 1), title: 'Light-Grid Team Champion', name: tteamOf(S, tc[0])?.name });
  if (ac) S.trophies.push({ season: (S.tron.season || 1), title: 'Academy Cup', name: tteamOf(S, ac[0])?.name });
  S.tron.champs.unshift({ season: S.tron.season || 1, rider: rc?.name, team: tteamOf(S, tc?.[0])?.name, academy: tteamOf(S, ac?.[0])?.name });
  press(G, S, 'Light-Grid season ' + (S.tron.season || 1) + ': ' + (rc?.name || '') + ' is Tron Grid Champion; Academy Cup to ' + (tteamOf(S, ac?.[0])?.name || '') + '.');
  S.tron.round = 0; S.tron.season = (S.tron.season || 1) + 1; for (const r of Object.values(S.tron.riders)) r.pts = 0; S.tron.tc = {}; S.tron.ac = {};
}

// ---------------------------------------------------------------- scientist R&D
function rndDay(G, S, day) {
  if (S.rnd.level >= RND_MILESTONES.length || S.rnd.day === day) return;
  S.rnd.day = day;
  const gain = S.rnd.scientists.reduce((a, q) => a + q.skill, 0) * 1.35 + S.tron.round * 0.1;
  S.rnd.progress += gain;
  for (const q of S.rnd.scientists) q.credit = r2(q.credit + q.skill);
  const need = 60 + S.rnd.level * 25;
  if (S.rnd.progress >= need) {
    S.rnd.progress -= need; const [title, blurb] = RND_MILESTONES[S.rnd.level]; S.rnd.level++;
    const lead = [...S.rnd.scientists].sort((a, b) => b.credit - a.credit)[0];
    S.rnd.log.unshift({ day, level: S.rnd.level, title, by: lead?.name });
    if (lead) { reward(G, S, lead.name, { pay: 50000 * S.rnd.level, fame: 4 + S.rnd.level }); const c = citOf(G, lead.name); if (c) c.grants = Math.round((Number(c.grants) || 0) + 50000 * S.rnd.level); }
    press(G, S, 'Republic science: ' + (lead?.name || 'the Republic laboratory') + ' achieves ' + title + ' (Tron milestone ' + S.rnd.level + ' of 5). ' + blurb);
    nudgeApproval(G, 0.4);
  }
}

// ---------------------------------------------------------------- 3D: F1 cars, light-cycles, trails, discs
let G0 = null, LIVE = null;   // LIVE = current visual event
const CAR = {};
function carAssets() {
  if (CAR.body) return CAR;
  CAR.body = new THREE.BoxGeometry(0.7, 0.32, 3.6); CAR.nose = new THREE.BoxGeometry(0.34, 0.18, 1.3); CAR.wingF = new THREE.BoxGeometry(1.8, 0.06, 0.45);
  CAR.wingR = new THREE.BoxGeometry(1.5, 0.08, 0.4); CAR.pod = new THREE.BoxGeometry(0.42, 0.3, 1.6); CAR.wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.34, 12); CAR.wheel.rotateZ(Math.PI / 2);
  CAR.helmet = new THREE.SphereGeometry(0.17, 10, 8); CAR.tyre = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });
  CAR.dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5, metalness: 0.4 });
  CAR.cycle = new THREE.BoxGeometry(0.5, 0.55, 2.6); CAR.cycleWheel = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14); CAR.cycleWheel.rotateZ(Math.PI / 2);
  CAR.disc = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 20);
  return CAR;
}
function makeCar(cols) {
  const A = carAssets(), g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: cols[0], roughness: 0.35, metalness: 0.5 }), trim = new THREE.MeshStandardMaterial({ color: cols[1], roughness: 0.4, metalness: 0.3 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(A.body, paint, 0, 0.42, 0); add(A.nose, paint, 0, 0.36, 2.2); add(A.wingF, trim, 0, 0.24, 2.75); add(A.wingR, trim, 0, 1.0, -1.8);
  add(A.pod, trim, 0.56, 0.38, -0.2); add(A.pod, trim, -0.56, 0.38, -0.2);
  for (const [x, z] of [[0.78, 1.35], [-0.78, 1.35], [0.8, -1.3], [-0.8, -1.3]]) add(A.wheel, A.tyre, x, 0.34, z);
  add(A.helmet, trim, 0, 0.78, 0.1);
  return g;
}
function makeCycle(col) {
  const A = carAssets(), g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.3, metalness: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: col });
  const b = new THREE.Mesh(A.cycle, body); b.position.y = 0.55; g.add(b);
  for (const z of [1.2, -1.2]) { const w = new THREE.Mesh(A.cycleWheel, body); w.position.set(0, 0.42, z); g.add(w); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 18), glow); rim.rotation.y = Math.PI / 2; rim.position.set(0, 0.42, z); g.add(rim); }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 2.62), glow); strip.position.y = 0.84; g.add(strip);
  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 3, 8), body); rider.rotation.x = 0.9; rider.position.set(0, 1.0, -0.2); g.add(rider);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow); helm.position.set(0, 1.3, 0.18); g.add(helm);
  g.userData.glow = glow;
  return g;
}

// light trail: a ring buffer of wall segments behind each cycle (lean: one InstancedMesh per event)
const TRAIL_N = 70;
function makeTrails(n, cols) {
  const geo = new THREE.BoxGeometry(0.12, 1.4, 1);
  const mats = cols.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75 }));
  return { geo, meshes: mats.map((m) => { const im = new THREE.InstancedMesh(geo, m, n * TRAIL_N); im.count = n * TRAIL_N; im.frustumCulled = false; return im; }), pts: [] };
}

function stadiumInfo(G) { const S = G.city?.stadium; return S ? { cx: S.cx, cz: S.cz, y: 0.27 } : null; }

// ---------------------------------------------------------------- live event visuals
function startVisual(G, S, ev, sim) {
  stopVisual();
  const grp = new THREE.Group(); grp.name = 'tronf1-live'; G.scene.add(grp);
  const L = { ev, sim, grp, actors: [], t0: performance.now() / 1000, trails: null, discs: [], grid: null };
  if (ev.kind === 'f1' || ev.venue === 'racetrack') {
    if (ev.kind === 'tron') G.racetrack?.setNeon(true);
    const list = ev.kind === 'f1' ? sim.entries : sim.riders;
    list.forEach((e, i) => {
      const t = ev.kind === 'f1' ? teamOf(S, e.team) : tteamOf(S, e.team);
      const m = ev.kind === 'f1' ? makeCar(t?.cols || [0xffffff, 0x222222]) : makeCycle(t?.col || 0x39f3ff);
      grp.add(m); L.actors.push({ e, m, lane: ((i % 4) - 1.5) * 2.6, i, pace: ev.kind === 'f1' ? e.pace : e.score, trail: [] });
    });
    if (ev.kind === 'tron') { L.trails = makeTrails(L.actors.length, L.actors.map((a) => tteamOf(S, a.e.team)?.col || 0x39f3ff)); L.trails.meshes.forEach((m) => grp.add(m)); }
  } else {
    // Kings Bend Stadium: arena light-grid floor
    const st = stadiumInfo(G); if (!st) { G.scene.remove(grp); return; }
    const lvl = S.rnd.level;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.MeshStandardMaterial({ color: 0x04060c, roughness: 0.35, metalness: 0.4 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(st.cx, st.y, st.cz); grp.add(floor);
    const gridMat = new THREE.MeshBasicMaterial({ color: lvl >= 5 ? 0xff3fd1 : 0x1f7fa8 });
    const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 0.06), gridMat, 40), mm = new THREE.Matrix4();
    let k = 0; for (let i = 0; i <= 26; i += 1) { if (k < 27) { mm.makeScale(0.06, 1, 15); mm.setPosition(st.cx - 13 + i, st.y + 0.01, st.cz); lines.setMatrixAt(k++, mm); } }
    for (let j = 0; j <= 15; j += 1) { if (k < 40) { mm.makeScale(26, 1, 0.06); mm.setPosition(st.cx, st.y + 0.01, st.cz - 7.5 + j); lines.setMatrixAt(k++, mm); } }
    lines.count = k; grp.add(lines);
    L.grid = { cx: st.cx, cz: st.cz, y: st.y };
    sim.riders.forEach((e, i) => {
      const t = tteamOf(S, e.team), m = makeCycle(t?.col || 0x39f3ff); m.scale.setScalar(0.8); grp.add(m);
      L.actors.push({ e, m, i, pace: e.score, trail: [], head: (i / sim.riders.length) * Math.PI * 2, out: false });
    });
    L.trails = makeTrails(L.actors.length, L.actors.map((a) => tteamOf(S, a.e.team)?.col || 0x39f3ff)); L.trails.meshes.forEach((m) => grp.add(m));
    if (lvl >= 3) { const A = carAssets(); for (let i = 0; i < L.actors.length; i++) { const d = new THREE.Mesh(A.disc, new THREE.MeshBasicMaterial({ color: tteamOf(S, L.actors[i].e.team)?.col || 0x39f3ff })); d.rotation.x = Math.PI / 2; grp.add(d); L.discs.push(d); } }
  }
  LIVE = L;
}
function stopVisual() {
  if (!LIVE) return;
  LIVE.grp.parent?.remove(LIVE.grp);
  LIVE.grp.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.geometry?.dispose?.(); } });
  G0?.racetrack?.setNeon(false);
  LIVE = null;
}

const MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), SC = new THREE.Vector3();
function placeOnTrack(a, lapT, lane, y0 = 0) {
  const p = trackPoint(lapT, lane), q = trackPoint(lapT + 0.002, lane);
  a.m.position.set(p.x, y0 + 0.04 + Math.tan(p.bank) * (lane + RACETRACK.width / 2), p.z);
  a.m.rotation.set(0, Math.atan2(q.x - p.x, q.z - p.z), 0);
  a.m.rotateZ(-p.bank * Math.sign(Math.sin(p.th)));
  return a.m.position;
}
function updateTrails(L) {
  if (!L.trails) return;
  L.actors.forEach((a, ai) => {
    const mesh = L.trails.meshes[ai], tr = a.trail;
    for (let k = 0; k < TRAIL_N; k++) {
      const p1 = tr[tr.length - 1 - k], p0 = tr[tr.length - 2 - k];
      if (!p1 || !p0 || a.out) { MX.makeScale(0, 0, 0); mesh.setMatrixAt(k, MX); continue; }
      const dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz);
      if (len > 6 || len < 0.01) { MX.makeScale(0, 0, 0); mesh.setMatrixAt(k, MX); continue; }   // lap wrap / teleport
      Q.setFromAxisAngle(UP, Math.atan2(dx, dz)); SC.set(1, Math.max(0.2, 1 - k / TRAIL_N), len + 0.05);
      MX.compose(V.set((p0.x + p1.x) / 2, p1.y + 0.7, (p0.z + p1.z) / 2), Q, SC); mesh.setMatrixAt(k, MX);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}

function animateLive(G, S, now) {
  const L = LIVE; if (!L) return;
  const el = now - L.t0;
  const p = G.player?.body?.pos;
  if (L.ev.kind === 'stadium-tron' || L.grid) {
    const g = L.grid, lvl = S.rnd.level;
    L.actors.forEach((a, i) => {
      const row = L.sim.rows.find((r) => r.name === a.e.name);
      const outAt = row?.out ? TRON_TIME * (0.35 + 0.5 * (1 - row.pos / L.sim.rows.length)) : Infinity;
      a.out = el > outAt;
      a.m.visible = !a.out;
      const sp = (0.55 + a.pace * 0.35) * (1 + lvl * 0.06);
      const ang = a.head + el * sp * (i % 2 ? 1 : -1) * 0.6;
      // ride a rounded-rectangle loop, each rider on its own lane; turns are sharp 90° grid turns
      const rx = 10.5 - (i % 6) * 1.2, rz = 5.6 - (i % 6) * 0.55;
      const u = ((ang / (Math.PI * 2)) % 1 + 1) % 1, per = 4 * (rx + rz) * 0 + 1;
      let x, z, yaw; const seg = u * 4;
      if (seg < 1) { x = -rx + 2 * rx * seg; z = -rz; yaw = Math.PI / 2; } else if (seg < 2) { x = rx; z = -rz + 2 * rz * (seg - 1); yaw = 0; }
      else if (seg < 3) { x = rx - 2 * rx * (seg - 2); z = rz; yaw = -Math.PI / 2; } else { x = -rx; z = rz - 2 * rz * (seg - 3); yaw = Math.PI; }
      if (i % 2) yaw += Math.PI;
      a.m.position.set(g.cx + x, g.y, g.cz + z); a.m.rotation.set(0, yaw, 0);
      if (!a.out && (!a.last || Math.hypot(a.m.position.x - a.last.x, a.m.position.z - a.last.z) > 0.35)) { a.trail.push({ x: a.m.position.x, y: g.y, z: a.m.position.z }); a.last = a.m.position.clone(); if (a.trail.length > TRAIL_N + 2) a.trail.shift(); }
      const d = L.discs[i];
      if (d) { const tgt = L.actors[(i + 3) % L.actors.length]; d.visible = !a.out && !!tgt && !tgt.out; const f = (Math.sin(el * 1.3 + i) + 1) / 2; if (tgt) d.position.set(a.m.position.x + (tgt.m.position.x - a.m.position.x) * f, g.y + 1.1, a.m.position.z + (tgt.m.position.z - a.m.position.z) * f); d.rotation.z = el * 9; }
    });
    updateTrails(L);
    L.grp.visible = !p || Math.hypot(p.x - g.cx, p.z - g.cz) < 420;
    return;
  }
  // racetrack: laps by pace
  const lvl = S.rnd.level, speedMul = L.ev.kind === 'tron' ? 1 + lvl * 0.05 : 1;
  L.actors.forEach((a) => {
    const lapSec = L.ev.kind === 'f1' ? 24 / Math.max(0.5, a.pace) : 17 / Math.max(0.5, a.pace * speedMul);
    const lapT = (el / lapSec) - a.i * 0.006;
    a.lap = Math.max(0, Math.floor(lapT));
    // lane changes for overtakes: drift between lanes deterministically
    const lane = a.lane + Math.sin(el * 0.35 + a.i) * 0.9;
    const pos = placeOnTrack(a, ((lapT % 1) + 1) % 1, lane);
    a.prog = lapT;
    if (L.trails && (!a.last || Math.hypot(pos.x - a.last.x, pos.z - a.last.z) > 0.6)) { a.trail.push({ x: pos.x, y: pos.y, z: pos.z }); a.last = pos.clone(); if (a.trail.length > TRAIL_N + 2) a.trail.shift(); }
  });
  updateTrails(L);
  L.grp.visible = !p || Math.hypot(p.x - RACETRACK.cx, p.z - RACETRACK.cz) < 650;
  if (G.racetrack?.setBoard) {
    const order = [...L.actors].sort((x, y) => y.prog - x.prog);
    const lead = order[0];
    G.racetrack.setBoard([(L.ev.kind === 'f1' ? 'GRAND PRIX · LAP ' : 'LIGHT-GRID · LAP ') + Math.min(L.ev.kind === 'f1' ? LAPS_F1 : 99, (lead?.lap || 0) + 1), order.slice(0, 3).map((o, i) => 'P' + (i + 1) + ' ' + o.e.name).join('  ')]);
  }
}

// ---------------------------------------------------------------- scheduling / tick
function runDue(G, S, live) {
  const day = dayOf(G), minute = minOf(G);
  // catch-up: events on earlier days that were never settled (player away or game reloaded) are settled quietly
  for (let d = Math.max(541, S.lastDay ?? day - 1); d <= day; d++) {
    for (const e of eventsOn(d)) {
      const key = d + ':' + e.kind + ':' + e.venue;
      if (S.done[key]) continue;
      const isToday = d === day;
      if (isToday && minute < e.at) continue;
      const dur = e.kind === 'f1' ? 150 : 100;   // game minutes the event runs live
      const running = isToday && minute < e.at + dur;
      const fresh = () => (e.kind === 'f1' ? simulateF1(S, d) : simulateTron(S, d, e.venue));
      if (running && live !== false) {
        if (!LIVE || LIVE.key !== key) {
          // a reload mid-event reuses the saved result instead of simulating twice
          const sim = S.pending?.key === key ? S.pending.sim : fresh(); S.pending = { key, sim };
          startVisual(G, S, e, sim); if (LIVE) { LIVE.key = key; LIVE.simDone = sim; }
        }
        continue;
      }
      // finished (or missed): settle
      let sim;
      if (LIVE && LIVE.key === key) { sim = LIVE.simDone; stopVisual(); } else if (S.pending?.key === key) sim = S.pending.sim; else sim = fresh();
      if (e.kind === 'f1') settleF1(G, S, sim, d); else settleTron(G, S, sim, d, e.venue);
      S.done[key] = 1; if (S.pending?.key === key) delete S.pending;
    }
    rndDay(G, S, d);
  }
  S.lastDay = Math.max(541, day - 1);
  const ks = Object.keys(S.done); if (ks.length > 60) for (const k of ks.slice(0, ks.length - 60)) delete S.done[k];
}

// ---------------------------------------------------------------- hub UI (click + D-pad / keyboard friendly)
let hub = null, hubTab = 'f1';
const fmtDay = (d) => 'Day ' + d;
const clock = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
function h(tag, css, ...kids) { const e = document.createElement(tag); if (css) e.style.cssText = css; for (const k of kids) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(String(k))); return e; }
function table(head, rows) {
  const t = h('table', 'width:100%;border-collapse:collapse;font-size:13px');
  const tr = h('tr'); for (const c of head) tr.append(h('th', 'text-align:left;padding:3px 6px;border-bottom:1px solid rgba(255,255,255,.2);opacity:.8', c)); t.append(tr);
  for (const r of rows) { const x = h('tr'); for (const c of r) x.append(h('td', 'padding:3px 6px;border-bottom:1px solid rgba(255,255,255,.07)', c)); t.append(x); }
  return t;
}
function btn(label, fn, primary = false) { const b = h('button', 'cursor:pointer;padding:7px 12px;border-radius:8px;border:1px solid ' + (primary ? '#f0b43c' : 'rgba(255,255,255,.25)') + ';background:' + (primary ? 'rgba(240,180,60,.22)' : 'rgba(255,255,255,.07)') + ';color:#f3ead8;font:inherit'); b.type = 'button'; b.textContent = label; b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; }

function renderHub() {
  if (!hub) return;
  const G = G0, S = stateOf(G); if (!S) return;
  const body = hub.querySelector('[data-body]'); body.replaceChildren();
  hub.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === hubTab; b.style.background = on ? 'rgba(240,180,60,.3)' : 'rgba(255,255,255,.07)'; });
  const day = dayOf(G), minute = minOf(G);
  const liveNow = LIVE ? (LIVE.ev.kind === 'f1' ? 'F1 Grand Prix live at the Republic Motor Speedway' : 'Neon Tron live at ' + (LIVE.grid ? 'Kings Bend Stadium' : 'the Republic Motor Speedway')) : null;
  if (liveNow) body.append(h('div', 'color:#39f3ff;margin-bottom:6px', '● ' + liveNow));
  if (hubTab === 'f1') {
    const nx = nextEvent(day, minute, 'f1');
    body.append(h('div', 'opacity:.85;margin-bottom:6px', 'Republic Grand Prix Series · Season ' + S.season + ' · Round ' + Math.min(F1_ROUNDS, S.f1.round + 1) + ' of ' + F1_ROUNDS + (nx ? ' · Next: ' + fmtDay(nx.day) + ' ' + clock(nx.at) + ' at the Speedway' : '')));
    body.append(h('div', 'margin-bottom:8px', btn('Go to the Speedway', () => { closeHub(); G.goRacetrack?.(); }, true), ' ', btn('Take a seat', () => { closeHub(); G.goRacetrack?.(true); })));
    if (LIVE?.ev.kind === 'f1') {
      const order = [...LIVE.actors].sort((a, b) => b.prog - a.prog), lead = order[0]?.prog || 0;
      body.append(h('h3', 'margin:8px 0 4px', 'Live timing'), table(['P', 'Driver', 'Constructor', 'Gap', 'Lap'], order.map((a, i) => [i + 1, a.e.name, teamOf(S, a.e.team)?.name, i ? '+' + ((lead - a.prog) * 24).toFixed(2) + 's' : '—', Math.floor(Math.max(0, a.prog)) + 1])));
    }
    const last = S.f1.results[0];
    if (last) body.append(h('h3', 'margin:8px 0 4px', 'Last result · Round ' + last.round + ' (' + fmtDay(last.day) + ')'), table(['P', 'Driver', 'Constructor', 'Grid', 'Gap'], last.rows.slice(0, 10).map((r) => [r.p, r.n, teamOf(S, r.t)?.name, r.g, r.gap])));
    const ds = Object.values(S.f1.drivers).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    body.append(h('h3', 'margin:8px 0 4px', "Drivers' Championship"), table(['#', 'Driver', 'Constructor', 'Pts', 'Wins'], ds.slice(0, 16).map((d, i) => [i + 1, d.name, teamOf(S, d.team)?.name, d.pts, d.wins])));
    body.append(h('h3', 'margin:8px 0 4px', "Constructors' Championship"), table(['#', 'Constructor', 'Drivers', 'Sponsor', 'Budget', 'Chief', 'Pts'], [...S.f1.teams].sort((a, b) => (S.f1.cc[b.id] || 0) - (S.f1.cc[a.id] || 0)).map((t, i) => [h('span', null, h('span', 'color:' + hex(t.cols[0]), '■ '), String(i + 1)), t.name, t.drivers.join(', '), t.sponsor, money(t.budget) + 'M', t.chief || '—', S.f1.cc[t.id] || 0])));
  } else if (hubTab === 'tron') {
    const ns = nextEvent(day, minute, 'tron', 'stadium'), nr = nextEvent(day, minute, 'tron', 'racetrack');
    body.append(h('div', 'opacity:.85;margin-bottom:6px', 'Republic Light-Grid League · Round ' + Math.min(TRON_ROUNDS, S.tron.round + 1) + ' of ' + TRON_ROUNDS + ' · Tron tech level ' + S.rnd.level + '/5'));
    body.append(h('div', 'margin-bottom:8px', btn('Watch at Stadium', () => { closeHub(); watch('stadium'); }, true), ' ', btn('Watch at Racetrack', () => { closeHub(); watch('racetrack'); }, true)));
    body.append(h('div', 'font-size:12px;opacity:.8;margin-bottom:6px', 'Kings Bend Stadium arena grid: ' + (ns ? fmtDay(ns.day) + ' ' + clock(ns.at) : '—') + ' · Speedway full-circuit light-cycles: ' + (nr ? fmtDay(nr.day) + ' ' + clock(nr.at) : '—')));
    const last = S.tron.results[0];
    if (last) body.append(h('h3', 'margin:8px 0 4px', 'Last bout · Round ' + last.round + ' at ' + (last.venue === 'stadium' ? 'Kings Bend Stadium' : 'the Speedway')), table(['P', 'Rider', 'Team', 'Status'], last.rows.map((r) => [r.p, r.n, tteamOf(S, r.t)?.name, r.o ? 'Derezzed' : 'Finished'])));
    body.append(h('h3', 'margin:8px 0 4px', 'Teams'), table(['Team', 'Home', 'Chief', 'Riders', 'Pts'], S.tron.teams.map((t) => [t.name, t.base, t.chief || '—', t.riders.join(', '), S.tron.tc[t.id] || 0])));
    const rs = Object.values(S.tron.riders).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    body.append(h('h3', 'margin:8px 0 4px', 'Tron Grid Championship'), table(['#', 'Rider', 'Team', 'Pts', 'Wins'], rs.map((r, i) => [i + 1, r.name, tteamOf(S, r.team)?.name, r.pts, r.wins])));
    body.append(h('h3', 'margin:8px 0 4px', 'Academy Cup'), table(['Academy team', 'Pts'], S.tron.teams.filter((t) => t.kind === 'academy').sort((a, b) => (S.tron.ac[b.id] || 0) - (S.tron.ac[a.id] || 0)).map((t) => [t.name + ' (' + t.base + ')', S.tron.ac[t.id] || 0])));
  } else if (hubTab === 'athletes') {
    const rows = [];
    for (const d of Object.values(S.f1.drivers)) rows.push({ n: d.name, lg: 'F1', team: teamOf(S, d.team)?.name, pts: d.pts });
    for (const r of Object.values(S.tron.riders)) rows.push({ n: r.name, lg: 'Tron', team: tteamOf(S, r.team)?.name, pts: r.pts });
    rows.sort((a, b) => (S.fame[b.n] || 0) - (S.fame[a.n] || 0));
    body.append(h('h3', 'margin:4px 0', 'Republic Athlete Leaderboard (fame & glory)'), table(['#', 'Athlete', 'League', 'Team', 'Fame', 'Season pts', 'Contract'], rows.map((r, i) => { const c = S.contracts[r.n]; return [i + 1, r.n, r.lg, r.team, (S.fame[r.n] || 0).toFixed(1), r.pts, c ? money(c.salary) + '/season · ' + (c.sponsor || '') : 'Rookie terms']; })));
    body.append(h('h3', 'margin:8px 0 4px', 'Trophy room'), S.trophies.length ? table(['Season', 'Trophy', 'Winner'], S.trophies.slice(-12).reverse().map((t) => [t.season, t.title, t.name || '—'])) : h('div', 'opacity:.7', 'No championships decided yet.'));
    if (S.f1.champs.length || S.tron.champs.length) body.append(h('div', 'font-size:12px;opacity:.8;margin-top:6px', 'Past champions: ' + [...S.f1.champs.map((c) => 'S' + c.season + ' GP ' + c.driver), ...S.tron.champs.map((c) => 'S' + c.season + ' Grid ' + c.rider)].join(' · ')));
    body.append(h('h3', 'margin:8px 0 4px', 'Press'), ...S.press.slice(0, 6).map((p) => h('div', 'font-size:12px;margin:2px 0', fmtDay(p.d) + ' · ' + p.t)));
  } else if (hubTab === 'rnd') {
    const lvl = S.rnd.level, need = 60 + lvl * 25;
    body.append(h('h3', 'margin:4px 0', 'Republic Tron Technology Laboratory'), h('div', 'opacity:.85', 'Milestones achieved: ' + lvl + ' of 5'));
    RND_MILESTONES.forEach(([t, b], i) => body.append(h('div', 'margin:3px 0;color:' + (i < lvl ? '#7dff5a' : i === lvl ? '#ffb02e' : '#8a8f99'), (i < lvl ? '✔ ' : i === lvl ? '▶ ' : '🔒 ') + (i + 1) + '. ' + t + ' — ' + b)));
    if (lvl < 5) { const bar = h('div', 'height:10px;background:rgba(255,255,255,.1);border-radius:5px;margin:6px 0'); bar.append(h('div', 'height:10px;border-radius:5px;background:#39f3ff;width:' + Math.min(100, (S.rnd.progress / need) * 100).toFixed(0) + '%')); body.append(bar); }
    body.append(table(['Scientist', 'Field', 'Skill', 'Research credit', 'Fame'], [...S.rnd.scientists].sort((a, b) => b.credit - a.credit).map((q) => [q.name, q.field, q.skill.toFixed(2), q.credit.toFixed(1), (S.fame[q.name] || 0).toFixed(1)])));
    if (S.rnd.log.length) body.append(h('h3', 'margin:8px 0 4px', 'Discoveries'), ...S.rnd.log.map((l) => h('div', 'font-size:12px', fmtDay(l.day) + ' · ' + l.title + ' — ' + l.by)));
  }
  const f = hub.querySelector('[data-focus]'); (hub.querySelector('[data-tab="' + hubTab + '"]') || f)?.focus?.();
}
function watch(venue) {
  const G = G0;
  if (venue === 'stadium') { const st = stadiumInfo(G); if (st) { const seat = (G.stadium?.seats || []).find((s) => s.tier === 0); if (seat && G.player?.sitOn) { try { G.teleport?.(seat.x, seat.y + 0.1, seat.z, seat.yaw ?? 0); G.player.sitOn({ ...seat, y: seat.y + 0.42, foot: seat.y, kind: 'stand', room: 'stadium', label: 'Kings Bend Stadium' }); return; } catch (e) { /* */ } } G.teleport?.(st.cx, 0.3, st.cz + 9.2, Math.PI); } }
  else G.goRacetrack?.(true);
}
function openHub(tab) {
  const G = G0; if (!G) return;
  if (tab) hubTab = tab;
  if (!hub) {
    hub = h('div', 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)');
    hub.id = 'tronf1hub';
    const card = h('div', 'width:min(760px,94vw);max-height:86vh;display:flex;flex-direction:column;background:#0e1320;color:#f3ead8;border:1px solid rgba(240,180,60,.5);border-radius:14px;padding:14px;font:14px var(--sans,system-ui)');
    const head = h('div', 'display:flex;justify-content:space-between;align-items:center;gap:8px', h('b', 'font-size:17px', '🏁 Speedway & Light-Grid'), btn('✕ Close (B)', closeHub));
    const tabs = h('div', 'display:flex;gap:6px;flex-wrap:wrap;margin:10px 0');
    for (const [k, lb] of [['f1', 'F1 Live & Standings'], ['tron', 'Neon Tron League'], ['athletes', 'Contracts & Leaderboards'], ['rnd', 'Scientist Tron R&D']]) { const b = btn(lb, () => { hubTab = k; renderHub(); }); b.dataset.tab = k; tabs.append(b); }
    const body = h('div', 'overflow:auto;flex:1;padding-right:4px'); body.dataset.body = '1';
    card.append(head, tabs, body, h('div', 'font-size:11px;opacity:.6;margin-top:6px', 'D-pad / arrows: move · A / Enter: select · B / Esc: back'));
    hub.append(card); document.body.append(hub);
    hub.addEventListener('keydown', onHubKey, true);
    hub.onclick = (e) => { if (e.target === hub) closeHub(); };
  }
  hub.style.display = 'flex'; renderHub();
}
function closeHub() { if (hub) hub.style.display = 'none'; }
function onHubKey(e) {
  const pad = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 'down', ArrowUp: 'up' }[e.key];
  if (e.key === 'Escape' || e.key === 'Backspace' || e.code === 'KeyB') { e.preventDefault(); e.stopPropagation(); closeHub(); return; }
  const tabs = ['f1', 'tron', 'athletes', 'rnd'];
  if (pad === 1 || pad === -1) { e.preventDefault(); e.stopPropagation(); hubTab = tabs[(tabs.indexOf(hubTab) + pad + 4) % 4]; renderHub(); return; }
  const items = [...hub.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  if (pad === 'down' || pad === 'up') { e.preventDefault(); e.stopPropagation(); const n = (i + (pad === 'down' ? 1 : -1) + items.length) % items.length; items[n]?.focus(); }
}
// controller: D-pad, A, B while the hub is open
const PAD = { l: false, r: false, a: false, b: false, u: false, d: false };
function pollPad() {
  if (!hub || hub.style.display === 'none') return;
  const gp = navigator.getGamepads?.()?.[0]; if (!gp) return;
  const hit = (k, i) => { const on = !!gp.buttons[i]?.pressed; const was = PAD[k]; PAD[k] = on; return on && !was; };
  const tabs = ['f1', 'tron', 'athletes', 'rnd'];
  if (hit('r', 15)) { hubTab = tabs[(tabs.indexOf(hubTab) + 1) % 4]; renderHub(); }
  if (hit('l', 14)) { hubTab = tabs[(tabs.indexOf(hubTab) + 3) % 4]; renderHub(); }
  const items = [...hub.querySelectorAll('button')], i = items.indexOf(document.activeElement);
  if (hit('d', 13)) items[(i + 1) % items.length]?.focus();
  if (hit('u', 12)) items[(i - 1 + items.length) % items.length]?.focus();
  if (hit('a', 0)) (document.activeElement && hub.contains(document.activeElement) ? document.activeElement : items[0])?.click();
  if (hit('b', 1)) closeHub();
}

// ---------------------------------------------------------------- init
export function initTronF1(G) {
  G0 = G;
  try { if (!G.racetrack) initRacetrack(G); } catch (e) { console.warn('racetrack', e); }
  const S0 = stateOf(G); if (S0) ensureRosters(G, S0);
  G.tronF1 = {
    openHub, closeHub, eventsOn, state: () => stateOf(G), live: () => (LIVE ? { key: LIVE.key, kind: LIVE.ev.kind, venue: LIVE.ev.venue } : null),
    next: (kind, venue) => nextEvent(dayOf(G), minOf(G), kind, venue), watch,
    leaderboards() { const S = stateOf(G); if (!S) return null; return {
      drivers: Object.values(S.f1.drivers).sort((a, b) => b.pts - a.pts).map((d) => ({ name: d.name, team: teamOf(S, d.team)?.name, pts: d.pts })),
      constructors: S.f1.teams.map((t) => ({ name: t.name, pts: S.f1.cc[t.id] || 0 })).sort((a, b) => b.pts - a.pts),
      tron: Object.values(S.tron.riders).sort((a, b) => b.pts - a.pts).map((r) => ({ name: r.name, team: tteamOf(S, r.team)?.name, pts: r.pts })),
      academyCup: S.tron.teams.filter((t) => t.kind === 'academy').map((t) => ({ name: t.name, pts: S.tron.ac[t.id] || 0 })).sort((a, b) => b.pts - a.pts) }; },
  };
  // a small in-world prompt at the Speedway gate and at Kings Bend on event days
  let chip = null;
  const showChip = (on) => {
    if (!chip && on) { chip = btn('🏁 Speedway & Light-Grid', () => openHub(), true); chip.id = 'tronf1chip'; chip.style.cssText += ';position:fixed;right:14px;bottom:96px;z-index:36'; document.body.append(chip); }
    if (chip) chip.style.display = on ? 'block' : 'none';
  };
  let lastDay = -1, acc = 0, warned = false, career = G.career;
  (G.tickers ||= []).push((dt) => { try {
    if (G.career !== career) { career = G.career; lastDay = -1; stopVisual(); }
    const S = stateOf(G); if (!S) return;
    if (!S.f1.teams.length || !S.tron.teams.length || !S.rnd.scientists.length) ensureRosters(G, S);
    acc += typeof dt === 'number' ? dt : 0.016;
    if (acc > 0.5 || dayOf(G) !== lastDay) { acc = 0; lastDay = dayOf(G); runDue(G, S, true); }
    if (LIVE) animateLive(G, S, performance.now() / 1000);
    const p = G.player?.body?.pos, R = G.city?.racetrack, st = G.city?.stadium;
    const nearR = p && R && Math.hypot(p.x - R.cx, p.z - R.cz) < 170, nearS = p && st && Math.hypot(p.x - st.cx, p.z - st.cz) < 90;
    showChip(!!(nearR || nearS) && !(hub && hub.style.display !== 'none'));
    pollPad();
  } catch (e) { if (!warned) { warned = true; console.warn('tronf1', e); } } });
  return G.tronF1;
}
export default initTronF1;
