// Going to the game: live football, baseball, basketball and hockey at the Grand Stadium, at every state's League
// ground and at the Collegiate Stadium. Every ground keeps its own daily slate on the city's clock: walk up during a game
// and it is already under way; games you never see are played out and go into the record (game/worldsports.js).
// The mouse is freed for the broadcast bar (the grave key toggles it). Take a
// seat (U), change the camera (V or the pad's view button), change sport (O). Standing up, or walking out, puts the
// court and your own camera back exactly as they were. Nothing here is written to the save.
import * as THREE from 'three';
import { bus, el, rng, hashStr } from '../util.js';
import { STAD, NSTAD } from '../world/collegeoffice.js';
import { AFSTAD } from '../world/afacademy.js';
import { STATE_DEF } from './atlasdata.js';
import { teamIdentity } from './leagueid.js';
import { builtCities } from './cities.js';
import { CrowdAudio } from './crowdaudio.js';
import { createMatch, clockText, boxScore, statTicker, SPORTS, ORDER, SIDE, TIMEOUTS } from './leaguesim.js';
import { bindBodies, playedMatch, conditionOf } from './leaguemind.js';
import { W as worldRecord, payMatch } from './worldsports.js';
import { getMatchRoster, recordLiveMatch } from './real_leagues.js';
import { sexOfName } from './names.js';
import { buildMatch, buildSpectators, buildBoard } from '../world/stadiumlive.js';

export const CAMERAS = [['seat', 'Seated'], ['broadcast', 'Broadcast'], ['side', 'Court-side'], ['cine', 'Cinematic']];
const HOME = 'Nieuw Oranje';
let G = null, SIM = 0, A = null, hud = null, crowd = null, lastSport = null, padWas = {}, SKIP = 0, dismissed = null, panelOpen = null, recordT = 2;
const MATCHES = new Map();

// ---------------------------------------------------------------- the venues
function grand() {
  const S = G.city?.stadium, st = G.stadium; if (!S || !st) return null;
  return { id: 'grand', home: HOME, name: teamIdentity(HOME).ground, cx: S.cx, cz: S.cz, y: 0.262, rot: 0, hx: (S.x1 - S.x0) / 2 + 20, hz: (S.z1 - S.z0) / 2 + 6,
    bx: 17.2, by: 4.6, bw: 8.5, cam: { z: 12.4, y: 8 }, root: () => G.stadium?.group,
    seat() {
      const row = (G.stadium.seats || []).filter((s) => s.tier === 0 && s.z < S.cz - 8 && Math.abs(s.x - S.cx) < 2.5);
      const s = row.sort((a, b) => b.y - a.y || Math.abs(a.x - S.cx) - Math.abs(b.x - S.cx))[0];
      return s ? { x: s.x, y: s.y + 0.42, z: s.z, foot: s.y, yaw: 0 } : null;
    },
    crowd: () => [] };
}
function host(state) {
  const C = builtCities().get(state); if (!C?.stadiumBuilt || !C.stadium) return null;
  const I = teamIdentity(state), { cx, cz } = C.stadium, base = I.style === 'river' ? 1.2 : 0;
  const rowZ = (t) => cz - 28 + 2 + (4 - t) * 1.5 + 0.75, rowY = (t) => base + 0.15 + (t + 1) * 0.7;
  return { id: 'host:' + state, home: state, name: I.ground, cx, cz, y: base + 0.185, rot: 0, hx: 42, hz: 34,
    bx: 18.2, by: 4.8, bw: 9, cam: { z: 15.5, y: 8.6 }, root: () => G.scene.getObjectByName('host-stadium:' + state),
    seat: () => ({ x: cx, y: rowY(1) + 0.5, z: rowZ(1), foot: rowY(1), yaw: 0 }),
    crowd(seat) {
      const out = [];
      for (let t = 0; t < 4; t++) for (let k = -5; k <= 5; k++) {
        if ((k * 7 + t * 3 + 40) % 5 === 0) continue;
        const x = cx + k * 1.5 + (t % 2) * 0.4;
        out.push({ x, y: rowY(t) + 0.5, z: rowZ(t), yaw: 0, near: Math.abs(x - seat.x) < 2.5 && Math.abs(t - 1) < 2 });
        if (k % 2 === 0) out.push({ x: x + 6 * Math.sign(k || 1), y: rowY(t) + 0.5, z: 2 * cz - rowZ(t), yaw: Math.PI });
      }
      return out.filter((s) => Math.hypot(s.x - seat.x, s.z - seat.z) > 1);
    } };
}
function collegiate(id = 'collegiate') {
  const naval = id === 'naval-field', air = id === 'air-field', T = naval ? NSTAD : air ? AFSTAD : STAD;
  if (!(naval ? G.city?.navalStadBoard : air ? G.city?.airStadBoard : G.city?.collegeStadBoard)) return null;
  const { cx, cz } = T, rowX = (side, r) => cx + side * (15 + r * 1.1 + 0.55), rowY = (r) => 0.5 + r * 0.55;
  return { id, home: null, name: naval ? 'The Naval Academy Stadium' : air ? 'The Air Force Academy Stadium' : 'The Military College Stadium', cx, cz, y: 0.075, rot: Math.PI / 2, hx: (T.x1 - T.x0) / 2 + 2, hz: (T.z1 - T.z0) / 2 + 3,
    bx: 18.2, by: 4.6, bw: 8.5, cam: { z: 14, y: 7.4 }, root: () => null,
    seat: () => ({ x: rowX(-1, 2), y: rowY(2) + 0.45, z: cz + 2.4, foot: rowY(2), yaw: Math.PI / 2 }),
    opts: () => ({ college: true, signs: [{ side: 0, text: 'THE ACADEMY FIELD \u00b7 HOME', x: cx - 14.9, y: 0.34, z: cz, yaw: Math.PI / 2 }, { side: 1, text: 'THE SERVICE ACADEMIES \u00b7 AWAY', x: cx + 14.9, y: 0.34, z: cz, yaw: -Math.PI / 2 }] }),
    crowd(seat) {
      const out = [];
      for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = -4; k <= 4; k++) {
        if ((k * 5 + r * 3 + side + 40) % 3 === 0) continue;
        const z = cz + k * 1.7 + (r % 2) * 0.5;
        out.push({ x: rowX(side, r), y: rowY(r) + 0.43, z, yaw: -side * Math.PI / 2, side: side < 0 ? 0 : 1, near: side < 0 && Math.abs(z - seat.z) < 2.5 });
      }
      return out.filter((s) => Math.hypot(s.x - seat.x, s.z - seat.z) > 1);
    } };
}
export function venueById(id) { return id === 'grand' ? grand() : id === 'collegiate' || id === 'naval-field' || id === 'air-field' ? collegiate(id) : host(id.slice(5)); }
function venueAt(p) {
  const list = [grand(), collegiate(), collegiate('naval-field'), collegiate('air-field'), ...[...builtCities().keys()].map(host)];
  return list.find((v) => v && Math.abs(p.x - v.cx) < v.hx && Math.abs(p.z - v.cz) < v.hz && p.y < 30) || null;
}

// ---------------------------------------------------------------- the fixtures
const shortOf = (s) => s.split(' ').pop().slice(0, 3).toUpperCase();
function stateTeam(st) {
  const I = teamIdentity(st), T = G.career?.s?.league?.teams?.find((t) => t.st === st);
  return { name: st + ' ' + I.nick, nick: I.nick, short: shortOf(st), cols: I.cols, col: I.cols[0], state: st, kit: T ? { ...T, id: T.id } : { st, id: hashStr(st) % 97 } };
}
const COLLEGE = [
  { name: 'Military College Generals', nick: 'Generals', short: 'GEN', cols: ['#9b2335', '#f3e3b0', '#d4af37'], col: '#9b2335', title: 'Cdt.', coach: 'Maj. ', kit: { id: 'mc-gen', col: '#9b2335' } },
  { name: 'Naval Academy Admirals', nick: 'Admirals', short: 'ADM', cols: ['#1f3a6e', '#f4f1e6', '#d4af37'], col: '#1f3a6e', title: 'Mid.', coach: 'Cmdr. ', kit: { id: 'mc-adm', col: '#1f3a6e' } },
  { name: 'Air Force Academy Aviators', nick: 'Aviators', short: 'AVI', cols: ['#3d6fa8', '#f2f4f7', '#c0c6cf'], col: '#3d6fa8', title: 'C/', coach: 'Lt. Col. ', kit: { id: 'mc-avi', col: '#3d6fa8' } },
];
// the academies dress as service teams do: white at home; away, the Army in red, the Navy in dress blue, the Air Force in its blue
const KITS = { 'mc-gen': { home: ['#f4f1e6', '#9b2335', '#d4af37'], away: ['#9b2335', '#f3e3b0', '#d4af37'] },
  'mc-adm': { home: ['#f4f1e6', '#1a2a52', '#d4af37'], away: ['#1a2a52', '#f4f1e6', '#d4af37'] },
  'mc-avi': { home: ['#f2f4f7', '#2f5d94', '#c0c6cf'], away: ['#2f5d94', '#f2f4f7', '#c0c6cf'] } };
function kitAs(t, which) { const k = KITS[t.kit?.id]; return k ? { ...t, cols: k[which], kit: { ...t.kit, col: k[which][0] } } : t; }
function teamsFor(homeState, key) {
  // the three service academies take the academy field in turn: each game pairs two of them, home and away rotating
  // each academy is at home on its own field: the Army at the Collegiate Stadium, the Navy at the Naval Academy Stadium,
  // the Air Force at the Air Force Academy Stadium
  if (!homeState) { const naval = key.startsWith('naval-field'), air = key.startsWith('air-field'), P = naval ? [[1, 0], [1, 2]][hashStr(key) % 2] : air ? [[2, 0], [2, 1]][hashStr(key) % 2] : [[0, 1], [0, 2]][hashStr(key) % 2]; return [kitAs(COLLEGE[P[0]], 'home'), kitAs(COLLEGE[P[1]], 'away')]; }
  const others = (G.seed?.states || STATE_DEF).map((s) => s.n).filter((n) => n !== homeState);
  return [stateTeam(homeState), stateTeam(others[hashStr(key) % others.length])];
}
// the players, coaches, bench and officials of one fixture: real named citizens of this world, nobody twice. The field
// sports here are men's sides, so every name on the sheet is a man's (or one that goes with anyone)
function roster(teams, key, n) {
  const named = [...new Set((G.seed?.npcs || []).map((p) => p.name).filter((s) => s && /^\S+ \S+/.test(s) && !/^(Dominic|Cadet|Midshipman|The|Mrs\.?|Ms\.?|Miss|Sister|Mother) /.test(s) && sexOfName(s.replace(/^(Dr\.|Rev\.|Sen\.|Rep\.|Capt\.|Col\.|Maj\.|Lt\.|Sgt\.|Prof\.|Judge) /, '')) !== 1))];
  const men = named.filter((s) => sexOfName(s) === 0), all = men.length >= n * 2 + 13 ? men : named;
  const r = rng('squad:' + key);
  let spare = 0;
  const one = () => (all.length ? all.splice(Math.floor(r() * all.length), 1)[0] : ['Evert', 'Arend', 'Piet', 'Anton'][spare % 4] + ' ' + ['Brouwer', 'Kuiper', 'Roosa', 'Thayer', 'Coffin'][spare++ % 5]);
  const titled = (t, nm) => (t.title ? t.title + (t.title.endsWith('/') ? '' : ' ') + nm.split(' ').pop() : nm);
  const players = teams.map((t) => Array.from({ length: n }, () => titled(t, one())));
  const coaches = teams.map((t, k) => Array.from({ length: 3 }, () => { const nm = one(); return t.title ? (t.coach || (k ? 'Cmdr. ' : 'Maj. ')) + nm : nm; }));
  const bench = teams.map((t) => Array.from({ length: 4 }, () => titled(t, one())));
  const officials = Array.from({ length: 3 }, one);
  return { players, staff: { coaches, bench, officials } };
}

// ---------------------------------------------------------------- the daily slate
// Each ground plays through the day in ninety-minute windows from 8:00 to 21:30, the sport turning from one window to the
// next. The Grand Stadium leaves the evening to the League's Court Pong.
export const SLATE = { first: 8 * 60, window: 90, count: 9, grandLast: 17 * 60 };
const SEC = 8100 / 840;   // real seconds to a game minute (main.js RATE)
const dayNow = () => G.career?.s?.day || 1;
const minuteNow = () => (((G.clock?.minute ?? 8 * 60) % 1440) + 1440) % 1440;
const hostStates = () => (G.seed?.states || STATE_DEF).map((s) => s.n).filter((n) => n !== HOME);
const groundIds = () => ['grand', 'collegiate', 'naval-field', 'air-field', ...hostStates().map((n) => 'host:' + n)];
const homeOf = (id) => (id === 'grand' ? HOME : id === 'collegiate' || id === 'naval-field' || id === 'air-field' ? null : id.slice(5));
// each career plays its own seasons: the same fixture runs differently in another life
const salt = () => (G.career?.s ? (worldRecord(G).matchSalt ||= hashStr('salt:' + (G.seed?.id || 1) + ':' + (G.career.s.startDay || 1)).toString(36).slice(0, 6)) : 'x');
export function fixtureAt(id, day, slot) {
  const start = SLATE.first + slot * SLATE.window;
  if (slot < 0 || slot >= SLATE.count || (id === 'grand' && start >= SLATE.grandLast)) return null;
  const sport = ORDER[(day + slot + (id === 'collegiate' ? 0 : id === 'naval-field' ? 2 : id === 'air-field' ? 1 : hashStr(id) % 4)) % 4];
  return { id, day, slot, start, sport, key: 'slate:' + id + ':' + day + ':' + slot };
}
// the window the ground is in now (its last game's final stays up until the next one starts)
export function currentFixture(id) {
  const m = minuteNow(); if (m < SLATE.first) return null;
  let slot = Math.min(SLATE.count - 1, Math.floor((m - SLATE.first) / SLATE.window));
  while (slot >= 0 && !fixtureAt(id, dayNow(), slot)) slot--;
  return slot >= 0 ? fixtureAt(id, dayNow(), slot) : null;
}
function build(sport, key, teams) {
  const R = getMatchRoster(G, sport, teams, key);
  return { M: createMatch(sport, key + ':' + salt(), teams, R.players), names: R.players, staff: R.staff, teams };
}
const fixtureBuild = (f) => ({ ...build(f.sport, f.key, teamsFor(homeOf(f.id), f.id + f.day + ':' + f.slot)), fixture: f });
function scheduled(f) {
  const world = Math.max(0, (minuteNow() - f.start) * SEC + SKIP + 8), key = f.key + ':' + salt();
  let m = MATCHES.get(key);
  if (!m || world < m.world - 30) { m = fixtureBuild(f); m.sim = 0; MATCHES.set(key, m); }   // (the clock went back: a save was loaded)
  m.world = world;
  // while you watch, the city's day slows but the game keeps real time, so it may run ahead of the clock
  m.sim = Math.max(m.sim, world);
  m.step = m.M.at(m.sim);
  return m;
}
// the match on at a venue for one sport: the scheduled one when it is that sport's window, else a game laid on for you
export function matchFor(venueId, homeState, sport) {
  const f = currentFixture(venueId);
  if (f && f.sport === sport) {
    // the scheduled game holds the floor until a short while after its final whistle; then the ground plays on with another game
    const sm = scheduled(f);
    if (!(sm?.M?.over && (sm.overAt ??= SIM) && SIM - sm.overAt > 25)) return sm;
  }
  const day = dayNow(), slot = venueId + ':' + sport + ':' + day + ':' + salt();
  let m = MATCHES.get(slot);
  if (m && m.M.over && SIM - m.born + m.off - m.M.t0 > 25) m = { game: m.game + 1, stale: true };
  if (!m || m.stale) {
    const game = m?.game || 0, key = venueId + ':' + sport + ':' + day + ':' + game, teams = teamsFor(homeState, venueId + sport + day + game);
    m = { ...build(sport, key, teams), ref: 'extra:' + key, game, born: SIM, off: game ? 0 : 12 + hashStr(key) % 50 };
    MATCHES.set(slot, m);
  }
  m.step = m.M.at(SIM - m.born + m.off);
  return m;
}

// ---------------------------------------------------------------- the money and the record
// the full time whistle pays: purse and bonuses to the winners, less to the beaten side, and both clubs' standing moves
function settle(m, ground, ref, sport) {
  const M = m.M, sheet = (k) => m.names[k].concat(m.staff.bench[k]);
  const out = payMatch(G, { ref, ground, names: M.name, score: M.score, rosters: [sheet(0), sheet(1)], coaches: m.staff.coaches });
  if (!out) return null;
  const FE = G.franchiseEcon;
  if (FE?.bookResult && FE.listFranchises) {
    const clubs = FE.listFranchises().filter((c) => c.sport === sport);
    for (const k of [0, 1]) { const t = m.teams[k], c = clubs.find((q) => t.state && q.state === t.state) || clubs.find((q) => q.name === t.name); if (c) FE.bookResult(c.key, { ref, purse: out.purse[k], bonus: out.winner === k ? 900 * SIDE[sport] : 0 }); }
  }
  return out;
}
const bestOf = (M) => {
  const n = SIDE[M.sport], P = M.stats.p, v = (i, k) => P[i][k] || 0;
  const score = { football: (i) => v(i, 'pyds') * 0.5 + v(i, 'ryds') + v(i, 'recyds'), baseball: (i) => v(i, 'h') * 2 + v(i, 'hr') * 3 + v(i, 'rbi') * 2, basketball: (i) => v(i, 'pts'), hockey: (i) => v(i, 'g') * 2 + v(i, 'a') + v(i, 'sv') / 20 }[M.sport];
  let b = 0; for (let i = 1; i < n * 2; i++) if (score(i) > score(b)) b = i;
  const line = { football: () => (v(b, 'pyds') ? v(b, 'pyds') + ' passing yards' : v(b, 'ryds') + v(b, 'recyds') + ' yards'), baseball: () => v(b, 'h') + ' for ' + v(b, 'ab') + ', ' + v(b, 'rbi') + ' RBI', basketball: () => v(b, 'pts') + ' points', hockey: () => (v(b, 'sv') ? v(b, 'sv') + ' saves' : v(b, 'g') + ' G, ' + v(b, 'a') + ' A') }[M.sport]();
  return M.player(b) + ', ' + line;
};
function record(f) {
  const w = worldRecord(G), S = w.slate; w.fieldTable ||= {};
  const m = fixtureBuild(f), M = m.M;
  for (let i = 0; i < 40 && !M.over; i++) M.at(M.t0 + 900);
  if (!M.over) return;
  try { const names = []; for (let i = 0; i < 2 * (SIDE[f.sport] || 0); i++) { const nm = M.player?.(i); if (nm) names.push(nm); } playedMatch(names, f.day); } catch (e) { /* the record stands */ }
  S.results.unshift({ d: f.day, slot: f.slot, ground: f.id, sport: f.sport, a: M.name[0], b: M.name[1], sa: M.score[0], sb: M.score[1], star: bestOf(M) });
  if (S.results.length > 240) S.results.length = 240;
  for (const k of [0, 1]) { const T = ((w.fieldTable[M.name[k]] ||= {})[f.sport] ||= [0, 0, 0]), d = M.score[k] - M.score[1 - k]; T[d > 0 ? 0 : d < 0 ? 1 : 2]++; }
  settle(m, f.id, f.key, f.sport);
  try { recordLiveMatch(G, f.sport, m.teams[0], m.teams[1], M.score[0], M.score[1], f.day, f.id, bestOf(M)); } catch (e) { /* */ }
  if (f.id === 'collegiate') { try { G.career.wire?.('Collegiate ' + SPORTS[f.sport].name.toLowerCase() + ': ' + M.name[0] + ' ' + M.score[0] + ', ' + M.name[1] + ' ' + M.score[1] + '.', 'The Sporting Courier'); } catch (e) { /* */ } }
}
// a couple of finished games at a time, so the city never stops for it
function playOut(limit = 2) {
  const day = dayNow(), m = minuteNow(), w = worldRecord(G), fresh = !w.slate, S = (w.slate ||= { done: {}, results: [] }), ids = groundIds();
  let done = 0;
  for (const d of [day - 1, day]) {
    if (d < 1 || (d < day && fresh)) continue;
    for (let slot = 0; slot < SLATE.count; slot++) {
      if (d === day && SLATE.first + (slot + 1) * SLATE.window > m) break;
      const key = d + ':' + slot; let i = S.done[key] || 0;
      while (i < ids.length && done < limit) { const f = fixtureAt(ids[i], d, slot); S.done[key] = ++i; if (f) { record(f); done++; } }
      if (done >= limit) return done;
    }
  }
  for (const key of Object.keys(S.done)) if (+key.split(':')[0] < day - 1) delete S.done[key];
  return done;
}
// the television channels read the same fixtures you can walk in on
export function tvGames(sport) {
  if (!SPORTS[sport] || !G) return null;
  const day = dayNow(), st = hostStates();
  return [['grand', HOME], ['host:' + st[day % st.length], st[day % st.length]], ['host:' + st[(day + 7) % st.length], st[(day + 7) % st.length]]].map(([id, home]) => {
    const m = matchFor(id, home, sport), M = m.M;
    return [m.teams[0].name, m.teams[1].name, clockText(M) + ' \u00b7 ' + M.score[0] + '\u2013' + M.score[1]];
  });
}

// ---------------------------------------------------------------- the public address
const audible = () => !!G.sound?.ctx && (G.sound.volume ?? 0.7) > 0.001;
const voiceOn = () => (G.store?.get('sportsVoice', true) ?? true) && G.voices?.on !== false;
// the stadium announcer: every call read out; a big play cuts in over the last one
function say(text, urgent = false) {
  try {
    const sp = window.speechSynthesis; if (!sp || !text || !audible() || !voiceOn()) return;
    if (sp.speaking) { if (!urgent || !A?.spoke) return; sp.cancel(); }
    const u = new SpeechSynthesisUtterance(text); u.rate = urgent ? 1.14 : 1.05; u.pitch = urgent ? 1.08 : 0.94; u.volume = Math.min(1, G.sound.volume ?? 0.7); sp.speak(u); if (A) A.spoke = u;
  } catch (e) { /* no voices here: the bar still says it */ }
}
export function pa(cue) {
  if (A) A.cues.push(cue);
  if (A && A.cues.length > 40) A.cues.shift();
  const s = G.sound; if (!audible()) return;
  const tone = (f, d, g, o) => s.tone(f, d, g, o), brass = (f, d, g, at) => s.brass(f, d, g, at);
  const chime = () => [659, 523, 784].forEach((f, i) => tone(f, 0.5, 0.05, { delay: i * 0.22, verb: 0.5 }));
  const horn = (at) => [175, 220, 262].forEach((f) => tone(f, 1.3, 0.07, { type: 'sawtooth', delay: at, verb: 0.4 }));
  switch (cue) {
    case 'intro': chime(); break;
    case 'whistle': bus.emit('sfx', 'whistle'); break;
    case 'goal': horn(0); horn(1.45); crowd?.roar(1.3); break;
    case 'score': [523, 659, 784, 1047].forEach((f, i) => brass(f, 0.28, 0.05, i * 0.14)); crowd?.roar(1); break;
    case 'bucket': tone(150, 0.12, 0.09, { to: 80 }); crowd?.applause(1.6, 0.7); break;
    case 'period': [180, 183, 360].forEach((f) => tone(f, 1.2, 0.05, { type: 'square' })); break;
    case 'final': horn(0); horn(1.5); horn(3); crowd?.applause(5, 1); crowd?.roar(1.2); break;
    case 'organ': [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.16, 0.045, { type: 'triangle', delay: i * 0.17, verb: 0.4 })); break;
    case 'first': brass(523, 0.14, 0.045, 0); brass(784, 0.24, 0.05, 0.13); crowd?.applause(1.4, 0.8); break;
    case 'bat': s.burst(0.09, 'bandpass', 2300, 1.2, 0.35, { verb: 0.3 }); break;
    case 'mitt': s.burst(0.07, 'lowpass', 700, 0.8, 0.14); break;
    case 'kick': tone(110, 0.16, 0.12, { to: 55 }); break;
    case 'hit': tone(90, 0.22, 0.12, { to: 50 }); crowd?.gasp(0.6); break;
    case 'rim': tone(520, 0.2, 0.04, { type: 'triangle' }); crowd?.gasp(0.6); break;
    case 'save': case 'miss': case 'turnover': case 'out': crowd?.gasp(0.9); break;
  }
}

// ---------------------------------------------------------------- the mouse: free for the broadcast bar, the grave key toggles
function freeMouse() {
  if (!G.input?.locked && !document.pointerLockElement) return;
  G._noMenuOnUnlock = true; G.input?.releaseLock?.();
  setTimeout(() => { G._noMenuOnUnlock = false; }, 450);
}
const holdMouse = (on) => { if (G.input) G.input.holdCursor = on; if (on) freeMouse(); };

// ---------------------------------------------------------------- laying the floor, and putting it back
function clearFloor(v) {
  const hidden = new Set(), root = v.root(), box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
  const hide = (o) => { if (o.visible) { o.visible = false; hidden.add(o); } };
  const onField = (x, z) => { const lx = v.rot ? v.cz - z : x - v.cx, lz = v.rot ? x - v.cx : z - v.cz; return Math.abs(lx) < 17.6 && Math.abs(lz) < 11.6; };
  const ours = (o) => { for (let p = o; p; p = p.parent) if (/^attend:/.test(p.name)) return true; return false; };
  root?.updateMatrixWorld(true);
  for (const o of root?.children || []) {
    box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size); box.getCenter(c);
    if (Math.abs(c.x - v.cx) < 18 && Math.abs(c.z - v.cz) < 12 && size.x <= 36 && size.z <= 36 && box.max.y < v.y + 3.6) hide(o);
  }
  { const nets = { collegiate: G.city?.collegeNet, 'naval-field': G.city?.navalNet, 'air-field': G.city?.airNet }[v.id]; for (const o of nets || []) hide(o); }   // each academy's own court net comes down for the other sports
  // the court itself is laid straight on the ground: its floor, lines and net come up too
  G.scene.updateMatrixWorld();
  G.scene.traverseVisible((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.getSize(size); box.getCenter(c);
    if (Math.abs(c.x - v.cx) < 2 && Math.abs(c.z - v.cz) < 2 && size.x <= 40 && size.z <= 40 && size.x > 3 && box.max.y < v.y + 1.3 && box.min.y > v.y - 0.3 && !ours(o)) hide(o);
  });
  // nobody else stands on the field while the game is on: exhibition players, paddles and balls, passers-by
  const sweep = () => {
    for (const o of G.scene.children) {
      if (!o.visible || /^attend:/.test(o.name) || o === G.player?.mesh || o.isLight) continue;
      o.getWorldPosition(c); if (!onField(c.x, c.z) || c.y > v.y + 3 || c.y < v.y - 1.5) continue;
      let body = false; o.traverse((q) => { if (q.isSkinnedMesh) body = true; }); if (body || o.name === 'groundmatch') hide(o);
    }
    for (const n of G.cast?.list || []) { const m = n.rig?.mesh; if (m && n.pos && onField(n.pos.x, n.pos.z) && Math.abs(n.pos.y - v.y) < 2.5) hide(m); }
    for (const o of hidden) o.visible = false;
  };
  const restore = () => { for (const o of hidden) o.visible = true; };
  restore.sweep = sweep;
  return restore;
}
function open(v, sport) {
  close();
  const m = matchFor(v.id, v.home, sport);
  lastSport = sport;
  G._sportsFloor = v.id;
  if (v.id === 'collegiate') { G._sportsHoldCollege = true; import('./collegeoffice.js').then((c) => { if (G._sportsHoldCollege) c.holdStadiumCourt(G); }).catch((e) => console.warn('college court', e)); }
  const restore = clearFloor(v), frame = { cx: v.cx, cz: v.cz, y: v.y, rot: v.rot, bx: v.bx, by: v.by - v.y, bw: v.bw };
  const seat = v.seat();
  A = { v, sport, m, restore, cues: [], seat, seated: false, cam: 'seat', hidFans: [], frameT: 0, boardT: 0, sweepT: 0, banner: null, purse: null, follow: !!m.fixture,
    field: buildMatch(G, m.M, frame, m.teams, m.names, m.staff), board: buildBoard(G, frame), fans: seat ? buildSpectators(G, v.crowd(seat), m.teams, v.id, v.opts?.() || {}) : null };
  A.field.update(0.016, 0, m.step.seg, m.step.u);
  restore.sweep();
  if (!crowd) crowd = new CrowdAudio(G);
  crowd.setOn(true); crowd.setEnergy(v.id === 'grand' ? 0.35 : 0.6);
  pa('intro');
  try { reportCrowd(v, sport, m, seat); } catch (e) { console.warn('attendance econ', e); }
  const M = m.M;
  say('Welcome to ' + v.name.replace(/^The /, 'the ') + '. ' + SPORTS[sport].name + ': ' + M.name[0] + ' against the ' + M.nick[1] + '.');
}
// the heads in the stands at this match, handed to the franchise books (game/franchise_econ.js) when a club of this sport is kept there
function reportCrowd(v, sport, m, seat) {
  const FE = G.franchiseEcon; if (!FE?.setLiveAttendance || !FE.listFranchises) return;
  let count = 0;
  if (v.id === 'grand') count = (G.scene.getObjectByName('stadium-crowd')?.children || []).filter((o) => o.visible).length;
  else count = seat ? v.crowd(seat).length : 0;
  if (!(count > 0)) return;
  const home = m.teams?.[0], clubs = FE.listFranchises().filter((f) => f.sport === sport);
  const f = clubs.find((c) => home?.state && c.state === home.state) || clubs.find((c) => c.name === home?.name)
    || (v.id === 'grand' ? clubs.find((c) => /^Esopus/.test(c.name)) : null);
  if (!f) { (G._attendanceLog ||= []).push({ venue: v.id, sport, count, day: G.career?.s?.day, club: null }); return; }
  FE.setLiveAttendance(f.key, count, { matchKey: m.M.key, day: G.career?.s?.day, phase: 'season' });
  (G._attendanceLog ||= []).push({ venue: v.id, sport, count, day: G.career?.s?.day, club: f.key });
}
function close() {
  if (!A) return;
  stand(false);
  A.field.dispose(); A.board.dispose(); A.fans?.dispose(); A.restore();
  if (A.v.id === 'collegiate') G._sportsHoldCollege = false;
  holdMouse(false);
  if (!G._groundMatchOn) G._watchingMatch = false;
  document.body.classList.remove('watching-game');
  G._sportsFloor = null; crowd?.setOn(false);
  try { if (A.spoke && window.speechSynthesis?.speaking) window.speechSynthesis.cancel(); } catch (e) { /* */ }
  A = null;
}

// ---------------------------------------------------------------- your seat
function sit() {
  if (!A || A.seated || !A.seat || G.player.state !== 'walk' || G.car?.driving) return false;
  const p = G.player.body.pos, v = A.v;
  A.out = { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw };
  A.prevMode = G.camRig.mode === 'first' ? 'first' : 'third';
  const seat = A.seatObj = { ...A.seat, kind: 'stand', room: 'stadium', label: v.name, ground: v.id === 'grand' };
  G.teleport(seat.x, seat.foot, seat.z, seat.yaw); G.player.sitOn(seat);
  G.sportsSeatOut = A.out;   // saved from a seat, you come back to where you walked up from
  A.seated = true; A.cam = 'seat';
  holdMouse(true);
  G.camRig.yaw = seat.yaw; G.camRig.pitch = Math.atan2(seat.foot + 1.2 - v.y - 1, Math.hypot(seat.x - v.cx, seat.z - v.cz)); G.camRig.setMode('first', 0.6);
  G._seatFlip = A.flip = () => setCamera(CAMERAS[(CAMERAS.findIndex((c) => c[0] === A.cam) + 1) % CAMERAS.length][0]);
  if (v.id === 'grand') for (const o of G.scene.getObjectByName('stadium-crowd')?.children || []) if (o.visible && Math.hypot(o.position.x - seat.x, o.position.z - seat.z) < 0.75 && Math.abs(o.position.y - seat.foot) < 0.6) { o.visible = false; A.hidFans.push(o); }
  return true;
}
function stand(move = true) {
  if (!A?.seated) return;
  A.seated = false; G._sportsCamera = false;
  holdMouse(false);
  const p = G.player.body.pos, s = A.seatObj, near = Math.hypot(p.x - s.x, p.z - s.z) < 4;
  if (G.player.state === 'seat' && G.player.seat === s) G.player.stand();
  // the stands are solid: step back down to where you were (unless something else has already taken you elsewhere)
  if (near) G.teleport(A.out.x, A.out.y, A.out.z, A.out.yaw);
  G.sportsSeatOut = null;
  if (G._seatFlip === A.flip) G._seatFlip = null;
  G.camRig.shot = null; A.shot = null;
  G.camRig.setMode(A.prevMode, move ? 0.6 : 0.01); G.camRig.pitch = 0.12;
  for (const o of A.hidFans) o.visible = true; A.hidFans = [];
  if (/^Watching the /.test(G.activity || '')) G.activity = null;
}
export function setCamera(mode) {
  if (!A?.seated || !CAMERAS.some((c) => c[0] === mode)) return;
  A.cam = mode;
  if (mode === 'seat') { G.camRig.shot = null; A.shot = null; G.camRig.yaw = A.seatObj.yaw; G.camRig.pitch = 0.16; G.camRig.setMode('first', 0.7); return; }
  if (A.shot && G.camRig.mode === 'shot' && G.camRig.shot === A.shot) return;   // the same shot glides to its new place
  const want = aim(0), shot = A.shot = { pos: want.pos.clone(), look: want.look.clone(), fov: want.fov, near: want.near || 0 };
  shot.follow = (s, dt) => { if (!A) return; const w = aim(dt), k = 1 - Math.exp(-dt * 3.2); s.pos.lerp(w.pos, k); s.look.lerp(w.look, 1 - Math.exp(-dt * 4.5)); s.fov = w.fov; s.near = w.near || 0; };
  G.camRig.setShot(shot, 0.9);
}
const _cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 44, near: 0 };
function aim(dt) {
  A.orbit = (A.orbit ?? 0.9) + dt * 0.12;
  const b = A.field.ball.position, f = A.field, c = A.v.cam;
  _cam.near = 0;
  if (A.cam === 'broadcast') { f.world(b.x * 0.45, c.y - A.v.y + 2.5, c.z * 0.9, _cam.pos); f.world(b.x * 0.7, 0.4, b.z * 0.25, _cam.look); _cam.fov = 50; _cam.near = 4.5; }
  else if (A.cam === 'side') { const x = Math.max(-13, Math.min(13, b.x)); f.world(x * 0.85 - 1.2, 2.4, A.v.id === 'grand' ? 10.4 : 11.2, _cam.pos); f.world(x, 0.95, b.z * 0.55, _cam.look); _cam.near = 1.2; _cam.fov = 46; }
  else { const a = A.orbit; f.world(Math.cos(a) * 13.2, 7.4 + 2 * Math.sin(a * 0.7), Math.sin(a) * 9.4, _cam.pos); _cam.near = 3.5; f.world(b.x * 0.55, 0.9, b.z * 0.4, _cam.look); _cam.fov = 48 + 6 * Math.sin(a * 0.9); }
  return _cam;
}

// ---------------------------------------------------------------- the board and the screen
const dots = (M, k) => '\u25cf'.repeat(M.timeouts[k]) + '\u25cb'.repeat(Math.max(0, TIMEOUTS[M.sport] - M.timeouts[k]));
const money = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const situation = (M) => {
  if (M.over) return 'Final' + (A.purse ? (A.purse.winner < 0 ? ' \u00b7 purse shared ' + money(A.purse.purse[0]) + ' each' : ' \u00b7 ' + M.nick[A.purse.winner] + ' take the ' + money(A.purse.purse[A.purse.winner]) + ' purse (' + M.nick[1 - A.purse.winner] + ' ' + money(A.purse.purse[1 - A.purse.winner]) + ')') : '');
  let s = M.line || SPORTS[M.sport].name;
  if (M.sport === 'basketball' && M.fouls) s += ' \u00b7 Team fouls ' + M.short[0] + ' ' + M.fouls[0] + (M.fouls[0] >= 5 ? ' (in penalty)' : '') + ', ' + M.short[1] + ' ' + M.fouls[1] + (M.fouls[1] >= 5 ? ' (in penalty)' : '');
  if (M.sport === 'hockey' && M.pp) { const left = Math.max(0, Math.ceil(M.pp.until - M.live)); if (left > 0) s += ' \u00b7 \u26a1 POWER PLAY ' + M.nick[M.pp.side] + ' 5-on-4, ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); }
  return s;
};
const flashing = () => A.banner && performance.now() < A.banner.until;
function wrap(x, text, cx, y, w, lh, max = 2) {
  const words = String(text).split(' '); let line = '', n = 0;
  for (const word of words) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > w && line && n < max - 1) { x.fillText(line, cx, y + n * lh); line = word; n++; } else line = t; }
  x.fillText(line, cx, y + n * lh, w);
}
function paintBoard(x, W, H) {
  const M = A.m.M;
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(6, 6, W - 12, H - 12);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#e8c46a'; x.font = '600 ' + H * 0.075 + 'px Georgia, serif'; x.fillText(A.v.name.toUpperCase() + ' \u00b7 ' + SPORTS[A.sport].name.toUpperCase(), W / 2, H * 0.11, W - 40);
  for (const k of [0, 1]) {
    const cx = W * (k ? 0.79 : 0.21);
    x.fillStyle = A.m.teams[k].cols[0]; x.fillRect(cx - W * 0.17, H * 0.15, W * 0.34, H * 0.135);
    x.fillStyle = '#fbf8f0'; x.font = '700 ' + H * 0.095 + 'px Georgia, serif'; x.fillText(M.nick[k].toUpperCase(), cx, H * 0.253, W * 0.32);
    x.fillStyle = '#ffc95a'; x.font = '700 ' + H * 0.3 + 'px "Courier New", monospace'; x.fillText(String(M.score[k]), cx, H * 0.55);
    x.font = H * 0.05 + 'px sans-serif'; x.fillText(dots(M, k), cx, H * 0.595);
  }
  x.fillStyle = M.over ? '#c9c1b0' : '#ff6b5a'; x.font = '700 ' + H * 0.085 + 'px "Courier New", monospace'; x.fillText(clockText(M), W / 2, H * 0.43, W * 0.28);
  if (flashing()) { x.fillStyle = Math.floor(performance.now() / 250) % 2 ? '#ffd23f' : A.m.teams[A.banner.side ?? 0].cols[0]; x.fillRect(20, H * 0.61, W - 40, H * 0.17); x.fillStyle = '#0b0d11'; x.fillRect(30, H * 0.627, W - 60, H * 0.136); x.fillStyle = '#ffd23f'; x.font = '900 ' + H * 0.12 + 'px Georgia, serif'; x.fillText(A.banner.text, W / 2, H * 0.735, W - 80); }
  else { x.fillStyle = '#f4efe3'; x.font = '400 ' + H * 0.06 + 'px Georgia, serif'; wrap(x, situation(M), W / 2, H * 0.67, W - 40, H * 0.075); }
  x.fillStyle = '#e8c46a'; x.font = '400 ' + H * 0.056 + 'px Georgia, serif'; wrap(x, M.say || '', W / 2, H * 0.825, W - 50, H * 0.064);
  x.fillStyle = '#9fd0ff'; x.font = '700 ' + H * 0.055 + 'px "Courier New", monospace'; x.fillText(statTicker(M), W / 2, H * 0.955, W - 40);
}
const css = (n, o) => (Object.assign(n.style, o), n);
function button(label, on, fn, title, id) {
  const stop = (e) => e.stopPropagation();
  const b = css(el('button', { type: 'button', title: title || label }, label),
    { padding: '6px 12px', borderRadius: '999px', border: '1px solid ' + (on ? '#f2b749' : 'rgba(212,175,55,.45)'), background: on ? 'rgba(232,114,28,.7)' : 'rgba(255,255,255,.09)', color: '#fff8ea', font: '700 12px var(--sans,system-ui)', cursor: 'pointer', whiteSpace: 'nowrap', pointerEvents: 'auto' });
  if (id) b.dataset.k = id;
  b.addEventListener('pointerdown', stop);
  b.addEventListener('mousedown', (e) => { e.preventDefault(); stop(e); });
  b.addEventListener('click', (e) => { e.preventDefault(); stop(e); fn(); });
  return b;
}
const row = () => css(el('div'), { display: 'flex', gap: '5px', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' });
const div = (style, id) => { const n = css(el('div'), style); if (id) n.id = id; return n; };
function makeHud() {
  const box = div({ position: 'fixed', left: '50%', top: '8px', transform: 'translateX(-50%)', zIndex: 60, display: 'none', flexDirection: 'column', gap: '5px', alignItems: 'center', width: 'min(780px, calc(100vw - 20px))', pointerEvents: 'none', textShadow: '0 1px 2px #000' }, 'sportsattend');
  const score = div({ position: 'relative', overflow: 'hidden', pointerEvents: 'auto', width: '100%', boxSizing: 'border-box', background: 'rgba(8,10,16,.94)', border: '2px solid #d4af37', borderRadius: '10px', padding: '4px 10px 6px', color: '#fff8ea', font: '13px/1.3 var(--sans,system-ui)', textAlign: 'center' }, 'attend-score');
  const head = div({ font: '700 10px var(--sans,system-ui)', letterSpacing: '1.4px', color: '#e8c46a' });
  const main = div({ display: 'grid', gridTemplateColumns: '1fr auto 112px auto 1fr', gap: '8px', alignItems: 'center', margin: '2px 0' });
  const name = () => div({ font: '800 16px var(--sans,system-ui)', padding: '3px 8px', borderRadius: '6px', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });
  const pts = (id) => div({ font: '900 30px/1 var(--sans,system-ui)', color: '#ffd23f', minWidth: '44px' }, id);
  const names = [name(), name()], scores = [pts('attend-score-0'), pts('attend-score-1')], clock = div({ font: '800 13px var(--sans,system-ui)', color: '#ff9c85' }, 'attend-clock');
  main.append(names[0], scores[0], clock, scores[1], names[1]);
  const sit = div({ font: '600 12px var(--sans,system-ui)', color: '#cfe3ff' }, 'attend-situation');
  const call = div({ font: '700 14px/1.3 var(--sans,system-ui)', color: '#ffe7a3', minHeight: '18px', borderTop: '1px solid rgba(212,175,55,.35)', marginTop: '3px', paddingTop: '3px' }, 'attend-call');
  const flash = div({ position: 'absolute', left: '0', right: '0', top: '0', height: '62px', display: 'none', alignItems: 'center', justifyContent: 'center', font: '900 30px Georgia, serif', letterSpacing: '3px', color: '#ffd23f', background: 'rgba(8,10,16,.93)', pointerEvents: 'none' }, 'attend-flash');
  score.append(head, main, sit, call, flash);
  const bar = div({ pointerEvents: 'auto', background: 'rgba(12,14,20,.9)', borderRadius: '12px', padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: '5px' }, 'attend-bar');
  const panel = div({ pointerEvents: 'auto', display: 'none', width: '100%', boxSizing: 'border-box', maxHeight: '52vh', overflowY: 'auto', background: 'rgba(8,10,16,.95)', border: '1px solid rgba(212,175,55,.6)', borderRadius: '10px', padding: '6px 10px', color: '#f3ead8', font: '12px/1.3 var(--sans,system-ui)' }, 'attend-panel');
  for (const ev of ['pointerdown', 'mousedown', 'click', 'wheel']) { panel.addEventListener(ev, (e) => e.stopPropagation()); bar.addEventListener(ev, (e) => e.stopPropagation()); }
  box.append(score, bar, panel); document.body.append(box);
  hud = { box, score, bar, panel, head, names, scores, clock, sit, call, flash, sig: '', text: '', panelSig: '', venue: null };
}
function paintPanel() {
  const M = A.m.M, sig = [panelOpen, M.key, M.version].join('|');
  hud.panel.style.display = panelOpen ? 'block' : 'none';
  if (!panelOpen || sig === hud.panelSig) return;
  hud.panelSig = sig; const keep = hud.panel.scrollTop; hud.panel.replaceChildren();
  const title = (t) => hud.panel.append(css(el('div', null, t), { font: '800 11px var(--sans,system-ui)', letterSpacing: '1.2px', color: '#e8c46a', margin: '6px 0 2px', textTransform: 'uppercase' }));
  if (panelOpen === 'log') { title('Play by play \u00b7 latest first'); for (const t of M.log.slice(0, 3)) hud.panel.append(css(el('div', null, t), { padding: '3px 0', borderTop: '1px solid rgba(255,255,255,.1)' })); }
  else {
    for (const T of boxScore(M)) {
      title(T.title);
      const table = css(el('table'), { width: '100%', borderCollapse: 'collapse' });
      const tr = (cells, head) => { const r = el('tr'); cells.forEach((c, i) => r.append(css(el(head ? 'th' : 'td', null, String(c)), { textAlign: i ? 'center' : 'left', padding: '1px 5px', color: head ? '#b9b2a2' : '#f6efe0', borderTop: head ? 'none' : '1px solid rgba(255,255,255,.08)', fontWeight: head ? 600 : 500 }))); return r; };
      table.append(tr(T.head, true)); for (const r of T.rows) table.append(tr(r)); if (!T.rows.length) table.append(tr(['\u2014'])); hud.panel.append(table);
    }
  }
  hud.panel.scrollTop = keep;
}
const toPanel = (k) => { panelOpen = panelOpen === k ? null : k; if (hud) hud.sig = ''; };
// back to the League: the court comes back as it was and the slate leaves this ground alone until you walk out
function leagueMatch(v) {
  dismissed = v.id; close();
  G.ui?.toast?.(v.id === 'collegiate' ? 'The collegiate court is back: Generals v Admirals at Court Pong.' : 'The League court is back. Court Pong has the floor.', 'gold', 3200);
}
function paintHud(v) {
  if (!hud) makeHud();
  const busy = G.ui.busy || G.talking || G.phone?.isOpen || document.body.classList.contains('onair') || document.getElementById('phone')?.classList.contains('open');
  const show = !!v && !busy && !G.car?.driving, wp = document.getElementById('waypoint');
  if (wp) wp.style.visibility = show && A ? 'hidden' : ''; // the score sits where the compass pill does
  hud.box.style.display = show ? 'flex' : 'none';
  if (!show) return;
  if (hud.venue !== v.id) { hud.venue = v.id; freeMouse(); }   // arriving, the mouse is yours for the bar; click the field to look about
  const league = v.id === 'grand' && (G._groundMatchOn || G.rallyLive), f = currentFixture(v.id), locked = !!(G.input?.locked);
  const sig = [v.id, A?.sport, A?.seated, A?.cam, league, f?.key, panelOpen, voiceOn(), locked].join('|');
  if (sig !== hud.sig) {
    hud.sig = sig; hud.bar.replaceChildren();
    if (league) hud.bar.append(css(el('div', null, 'League night: Court Pong has the floor here.'), { color: '#f3ead8', font: '12px var(--sans,system-ui)' }));
    else {
      const sports = row();
      if (!A) sports.append(css(el('span', null, 'Live at ' + v.name + ':'), { color: '#e8c46a', font: '600 12px var(--sans,system-ui)' }));
      for (const s of ORDER) sports.append(button((f?.sport === s ? '\u25cf ' : '') + SPORTS[s].name, A?.sport === s, () => { dismissed = null; pick(s, v.id); }, 'Watch ' + SPORTS[s].name.toLowerCase() + ' (O)' + (f?.sport === s ? ' \u00b7 on the schedule now' : ''), s));
      sports.append(button('League match', !A, () => leagueMatch(v), 'Put the court back for Court Pong', 'league'));
      hud.bar.append(sports);
      const act = row();
      if (A?.seated) { for (const [k, label] of CAMERAS) act.append(button(label, A.cam === k, () => setCamera(k), label + ' camera (V)', 'cam-' + k)); act.append(button('Stand up', false, () => stand(), 'Stand up (U, or just move)', 'stand')); }
      else act.append(button('Take a seat', false, () => take(), 'Sit in the stands (U)', 'seat'));
      if (A) {
        act.append(button('\ud83d\udcca Stats / Box Score', panelOpen === 'stats', () => toPanel('stats'), 'Team and player statistics', 'stats'));
        act.append(button('Plays', panelOpen === 'log', () => toPanel('log'), 'The last three calls', 'log'));
        act.append(button(voiceOn() ? '\ud83d\udd0a Voice' : '\ud83d\udd07 Voice', voiceOn(), () => { G.store?.set('sportsVoice', !voiceOn()); if (!voiceOn()) window.speechSynthesis?.cancel(); hud.sig = ''; }, 'Stadium announcer voice', 'voice'));
        if (!A.seated) act.append(button('Leave', false, () => { dismissed = v.id; close(); }, 'Leave the match', 'leave'));
      }
      hud.bar.append(act, css(el('div', null, locked ? 'Mouse is looking around \u2014 press the \u0060 key to free it and click' : 'Cursor free \u00b7 drag to look about' + (A?.seated ? ' \u00b7 V camera \u00b7 O sport \u00b7 U to stand' : ' \u00b7 click the field to walk and look') + ' \u00b7 \u0060 toggles'), { color: locked ? '#ffd23f' : '#b9b2a2', font: '600 11px var(--sans,system-ui)', textAlign: 'center' }));
    }
  }
  hud.score.style.display = A ? 'block' : 'none';
  if (!A) { hud.panel.style.display = 'none'; return; }
  const M = A.m.M, t = [clockText(M), M.score[0], M.score[1], situation(M), M.say, M.key, M.timeouts].join('|');
  if (t !== hud.text) {
    hud.text = t;
    hud.head.textContent = SPORTS[A.sport].name.toUpperCase() + ' \u00b7 ' + A.v.name.toUpperCase() + (M.over ? ' \u00b7 FINAL' : ' \u00b7 \u25cf LIVE') + (A.m.fixture ? '' : ' \u00b7 EXTRA GAME');
    for (const k of [0, 1]) { hud.names[k].textContent = M.nick[k] + ' ' + dots(M, k); hud.names[k].title = M.name[k] + ' \u00b7 ' + M.timeouts[k] + (M.sport === 'baseball' ? ' mound visits left' : ' timeouts left'); hud.names[k].style.background = A.m.teams[k].cols[0]; hud.names[k].style.border = '1px solid ' + (A.m.teams[k].cols[1] || '#fff'); hud.scores[k].textContent = String(M.score[k]); }
    hud.clock.textContent = clockText(M); hud.sit.textContent = situation(M); hud.call.textContent = '\ud83c\udf99 ' + (M.say || 'Welcome to ' + A.v.name + '.');
  }
  hud.flash.style.display = flashing() ? 'flex' : 'none';
  if (flashing()) { hud.flash.textContent = A.banner.text; hud.flash.style.borderBottom = '5px solid ' + A.m.teams[A.banner.side ?? 0].cols[0]; }
  paintPanel();
}

// ---------------------------------------------------------------- what you ask for
const leagueHasIt = (v) => v.id === 'grand' && (G._groundMatchOn || G.rallyLive);
export function pick(sport, venue) {
  const v = venue && venue !== A?.v.id ? venueById(venue) : A?.v || venueAt(G.player.body.pos);
  if (!v || !SPORTS[sport] || leagueHasIt(v)) return false;
  if (A && A.v.id === v.id && A.sport === sport) return true;
  const was = A?.seated, cam = A?.cam;
  if (was) stand(false);
  open(v, sport);
  if (was) { sit(); setCamera(cam); }
  return true;
}
export function take() {
  const v = A?.v || venueAt(G.player.body.pos); if (!v || leagueHasIt(v)) return false;
  dismissed = null;
  if (!A && !pick(currentFixture(v.id)?.sport || lastSport || ORDER[(G.career?.s?.day || 0) % ORDER.length], v.id)) return false;
  return sit();
}
// the events of the last few plays: sound, the stands, the sidelines and the big flash
function react(e) {
  if (e.cue) pa(e.cue);
  const big = !!e.big && !/^(FOUL|FLAG|TIMEOUT|MOUND)/.test(e.big);
  if (e.big) A.banner = { text: e.big, side: e.side, until: performance.now() + 2600 };
  if (e.side !== undefined && big) {
    const huge = /TOUCHDOWN|GOAL|HOME RUN|GRAND SLAM|FINAL|DUNK|INTERCEPTION|THREE/.test(e.big);
    A.fans?.cheer(huge ? 5.5 : 2.6, e.side); A.field.react(e.side, true);
    bus.emit('sfx', 'whistle');
    if (huge) { crowd?.roar(1.3); if (A.v.id === 'grand') G.stadiumLife?.react?.('roar', { dur: 4 }); }
    else crowd?.roar(0.7);
  } else if (e.cheer !== undefined) { A.fans?.cheer(e.cue === 'final' ? 6 : 2.6, e.cheer); A.field.react(e.cheer, false); }
  say(e.say, big);
}

function frame(dt) {
  if (!G.running || !G.career?.s || !G.player) return;
  const frozen = G.ui.layers.has('menu') || G._ts || document.hidden;
  const step = frozen ? 0 : Math.min(0.1, dt || 0);
  SIM += step;
  if ((recordT -= step) <= 0) { recordT = 0.7; try { playOut(2); } catch (e) { console.warn('sports record', e); } }
  const p = G.player.body.pos, v = A?.seated ? A.v : venueAt(p);
  if (!v) dismissed = null;
  if (A && (!v || v.id !== A.v.id || leagueHasIt(A.v))) close();
  if (!v && hud) hud.venue = null;
  if (A?.seated && (G.player.state !== 'seat' || G.player.seat !== A.seatObj)) stand();
  // keys and the pad
  const free = !G.ui.busy && !G.talking && !G.phone?.isOpen && !G.car?.driving && !G.ui.typing?.();
  const pads = navigator.getGamepads?.() || [], gp = [...pads].find((q) => q?.connected);
  const padHit = (b) => { const on = !!gp?.buttons?.[b]?.pressed, edge = on && !padWas[b]; padWas[b] = on; return edge; };
  const l3 = padHit(10), r3 = padHit(11);
  if (v && free) {
    if (G.input.edge.has('KeyU') || r3) { if (A?.seated) stand(); else take(); }
    else if (G.input.edge.has('KeyO') || l3) pick(ORDER[(ORDER.indexOf(A?.sport ?? lastSport) + 1) % ORDER.length], v.id);
    if (G.input.edge.has('Backquote')) { if (G.input.locked) freeMouse(); else { G.input.holdCursor = false; G.input.requestLock?.(); } }
  }
  // a game on the schedule is already under way when you walk in
  if (!A && v && free && !frozen && dismissed !== v.id && !leagueHasIt(v)) { const f = currentFixture(v.id); if (f) open(v, f.sport); }
  if (A) {
    G._watchingMatch = true;   // the city's day slows while a match is being watched
    document.body.classList.add('watching-game');   // the clock, the day's list, the numbers and the map step aside so the field is clear
    if (A.m.fixture) A.m.sim += step;
    // the next window's game takes the floor when its time comes
    const f = currentFixture(A.v.id), want = A.follow && f ? f.sport : A.sport;
    const m = matchFor(A.v.id, A.v.home, want);
    if (m !== A.m) { const id = A.v.id, was = A.seated, cam = A.cam; if (was) stand(false); close(); pick(want, id); if (was) { sit(); setCamera(cam); } return; }
    const { seg, u, fresh } = m.step;
    if (step) {
      A.field.update(step, SIM, seg, u);
      for (const e of fresh.slice(-4)) react(e);
      if ((A.sweepT -= step) <= 0) { A.sweepT = 0.5; A.restore.sweep(); }
    }
    if (m.M.over && !m.paid) { m.paid = true; A.purse = m.purse = settle(m, A.v.id, m.fixture ? m.fixture.key : m.ref, A.sport); }
    else if (m.M.over) A.purse = m.purse;
    A.fans?.update(SIM);
    G._sportsCamera = A.seated && A.cam !== 'seat';   // a broadcast view is kept clear of the stand's button bar
    if (A.seated) {
      G.activity = 'Watching the ' + m.M.nick[0] + ' ' + m.M.score[0] + '\u2013' + m.M.score[1] + ' ' + m.M.nick[1];
      // something else took the camera (a conversation, a scene): leave it be, and say we are back in the seat view
      if (A.cam !== 'seat' && (G.camRig.mode !== 'shot' || G.camRig.shot !== A.shot) && !G.talking && !G.ui.busy) { A.cam = 'seat'; A.shot = null; }
    }
    if ((A.boardT -= dt) <= 0) {
      A.boardT = 0.25; A.board.paint(paintBoard);
      if (A.v.id === 'grand') G.stadiumLife?.drawScreens((x, W, H) => paintBoard(x, W, H));
    }
  }
  paintHud(v);
}

export function initAttendance(game) {
  try { bindBodies((worldRecord(game).athleteBodies ||= {})); } catch (e) { /* bodies bind once the career is loaded */ }
  if (!document.getElementById('watching-game-css')) { const st = document.createElement('style'); st.id = 'watching-game-css'; st.textContent = 'body.watching-game #hud-tl,body.watching-game #hud-tr,body.watching-game #goals,body.watching-game #minimap,body.watching-game #speedo,body.watching-game #place,body.watching-game #clockpill,body.watching-game .hud-clock,body.watching-game #wire,body.watching-game .wire,body.watching-game #tick,body.watching-game #pk-dock,body.watching-game #tronf1chip,body.watching-game #groundcourt{display:none !important}'; document.head.append(st); }
  if (G === game) return;
  G = game;
  // the season table for a field sport, best first: wins, then fewer losses
  const fieldTable = (sport) => Object.entries(worldRecord(G).fieldTable || {}).filter(([, v]) => v[sport]).map(([name, v]) => ({ name, w: v[sport][0], l: v[sport][1], t: v[sport][2] })).sort((x, y) => y.w - x.w || x.l - y.l || x.name.localeCompare(y.name));
  G.attendance = { fieldTable, skip: (s) => { SIM += s; SKIP += s; if (A?.m.fixture) A.m.sim += s; }, pick, take, stand: () => stand(), leave: () => { if (A) dismissed = A.v.id; close(); }, setCamera, tvGames, matchFor, venueById, pa, fixtureAt, currentFixture, playOut,
    records: () => worldRecord(G).slate?.results || [], panel: () => panelOpen,
    log: () => [...(G._attendanceLog || [])], state: () => A && ({ venue: A.v.id, sport: A.sport, scheduled: !!A.m.fixture, seated: A.seated, camera: A.cam, score: [...A.m.M.score], clock: clockText(A.m.M), say: A.m.M.say, line: situation(A.m.M), cues: [...A.cues] }), match: () => A?.m.M, scene: () => A?.field };
  let warned = false;
  (G.tickers ||= []).push((dt) => { try { frame(dt); } catch (e) { if (!warned) { warned = true; console.warn('attendance', e); } } });
}
