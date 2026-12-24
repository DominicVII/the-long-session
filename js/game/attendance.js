// Going to the game: live football, baseball, basketball and hockey at the Grand Stadium, at every state's League
// ground and at the Collegiate Stadium. Walk in and pick a sport; the floor is laid for it and the match plays. Take a
// seat (U), change the camera (V or the pad's view button), change sport (O). Standing up, or walking out, puts the
// court and your own camera back exactly as they were. Nothing here is written to the save.
import * as THREE from 'three';
import { bus, el, rng, hashStr } from '../util.js';
import { STAD } from '../world/collegeoffice.js';
import { STATE_DEF } from './atlasdata.js';
import { teamIdentity } from './leagueid.js';
import { builtCities } from './cities.js';
import { CrowdAudio } from './crowdaudio.js';
import { createMatch, clockText, SPORTS, ORDER, SIDE } from './leaguesim.js';
import { buildMatch, buildSpectators, buildBoard } from '../world/stadiumlive.js';

export const CAMERAS = [['seat', 'Seated'], ['broadcast', 'Broadcast'], ['side', 'Court-side'], ['cine', 'Cinematic']];
const HOME = 'Nieuw Oranje';
let G = null, SIM = 0, A = null, hud = null, crowd = null, lastSport = null, padWas = {}, wantSit = false;
const MATCHES = new Map();

// ---------------------------------------------------------------- the venues
function grand() {
  const S = G.city?.stadium, st = G.stadium; if (!S || !st) return null;
  return { id: 'grand', home: HOME, name: teamIdentity(HOME).ground, cx: S.cx, cz: S.cz, y: 0.262, rot: 0, hx: (S.x1 - S.x0) / 2 + 20, hz: (S.z1 - S.z0) / 2 + 6,
    bx: 15.9, by: 4.6, bw: 8.5, cam: { z: 10.9, y: 7.4 }, root: () => G.stadium?.group,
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
    bx: 17.5, by: 4.8, bw: 9, cam: { z: 15.5, y: 8.6 }, root: () => G.scene.getObjectByName('host-stadium:' + state),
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
function collegiate() {
  if (!G.city?.collegeStadBoard) return null;
  const { cx, cz } = STAD, rowX = (side, r) => cx + side * (15 + r * 1.1 + 0.55), rowY = (r) => 0.5 + r * 0.55;
  return { id: 'collegiate', home: null, name: 'The Collegiate Stadium', cx, cz, y: 0.075, rot: Math.PI / 2, hx: (STAD.x1 - STAD.x0) / 2 + 2, hz: (STAD.z1 - STAD.z0) / 2 + 3,
    bx: 17.5, by: 4.6, bw: 8.5, cam: { z: 13.2, y: 6.1 }, root: () => null,
    seat: () => ({ x: rowX(-1, 2), y: rowY(2) + 0.45, z: cz + 2.4, foot: rowY(2), yaw: Math.PI / 2 }),
    crowd(seat) {
      const out = [];
      for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = -4; k <= 4; k++) {
        if ((k * 5 + r * 3 + side + 40) % 3 === 0) continue;
        const z = cz + k * 1.7 + (r % 2) * 0.5;
        out.push({ x: rowX(side, r), y: rowY(r) + 0.43, z, yaw: -side * Math.PI / 2, near: side < 0 && Math.abs(z - seat.z) < 2.5 });
      }
      return out.filter((s) => Math.hypot(s.x - seat.x, s.z - seat.z) > 1);
    } };
}
export function venueById(id) { return id === 'grand' ? grand() : id === 'collegiate' ? collegiate() : host(id.slice(5)); }
function venueAt(p) {
  const list = [grand(), collegiate(), ...[...builtCities().keys()].map(host)];
  return list.find((v) => v && Math.abs(p.x - v.cx) < v.hx && Math.abs(p.z - v.cz) < v.hz && p.y < 30) || null;
}

// ---------------------------------------------------------------- the fixtures
const shortOf = (s) => s.split(' ').pop().slice(0, 3).toUpperCase();
function stateTeam(st) {
  const I = teamIdentity(st), T = G.career?.s?.league?.teams?.find((t) => t.st === st);
  return { name: st + ' ' + I.nick, nick: I.nick, short: shortOf(st), cols: I.cols, col: I.cols[0], state: st, kit: T ? { ...T, id: T.id } : { st, id: hashStr(st) % 97 } };
}
const COLLEGE = [
  { name: 'Military College Generals', nick: 'Generals', short: 'GEN', cols: ['#9b2335', '#f3e3b0', '#d4af37'], col: '#9b2335', title: 'Cdt.', kit: { id: 'mc-gen', col: '#9b2335' } },
  { name: 'Naval Academy Admirals', nick: 'Admirals', short: 'ADM', cols: ['#1f3a6e', '#f4f1e6', '#d4af37'], col: '#1f3a6e', title: 'Mid.', kit: { id: 'mc-adm', col: '#1f3a6e' } },
];
function teamsFor(homeState, key) {
  if (!homeState) return COLLEGE;
  const others = (G.seed?.states || STATE_DEF).map((s) => s.n).filter((n) => n !== homeState);
  return [stateTeam(homeState), stateTeam(others[hashStr(key) % others.length])];
}
function squads(teams, key, n) {
  const all = [...new Set((G.seed?.npcs || []).map((p) => p.name).filter((s) => s && /^\S+ \S+/.test(s) && !/^(Cadet|Midshipman|The) /.test(s)))];
  const r = rng('squad:' + key);
  const take = (t) => Array.from({ length: n }, () => { const nm = all.length ? all.splice(Math.floor(r() * all.length), 1)[0] : t.nick + ' player'; return t.title ? t.title + ' ' + nm.split(' ').pop() : nm; });
  return teams.map(take);
}
// the match on at a venue for one sport today; when one finishes the next goes on after a short interval
export function matchFor(venueId, homeState, sport) {
  const day = G.career?.s?.day || 1, slot = venueId + ':' + sport + ':' + day;
  let m = MATCHES.get(slot);
  if (m && m.M.over && SIM - m.born + m.off - m.M.t0 > 25) m = { game: m.game + 1, stale: true };
  if (!m || m.stale) {
    const game = m?.game || 0, key = slot + ':' + game, teams = teamsFor(homeState, venueId + sport + day + game), names = squads(teams, key, SIDE[sport]);
    const M = createMatch(sport, key, teams, names);
    m = { M, names, teams, game, born: SIM, off: game ? 0 : 12 + hashStr(key) % 50, events: [] };
    MATCHES.set(slot, m);
  }
  m.step = m.M.at(SIM - m.born + m.off);
  return m;
}
// the television channels read the same fixtures you can walk in on
export function tvGames(sport) {
  if (!SPORTS[sport] || !G) return null;
  const day = G.career?.s?.day || 1, st = (G.seed?.states || STATE_DEF).map((s) => s.n).filter((n) => n !== HOME);
  return [['grand', HOME], ['host:' + st[day % st.length], st[day % st.length]], ['host:' + st[(day + 7) % st.length], st[(day + 7) % st.length]]].map(([id, home]) => {
    const m = matchFor(id, home, sport), M = m.M;
    return [m.teams[0].name, m.teams[1].name, clockText(M) + ' \u00b7 ' + M.score[0] + '\u2013' + M.score[1]];
  });
}

// ---------------------------------------------------------------- the public address
const audible = () => !!G.sound?.ctx && (G.sound.volume ?? 0.7) > 0.001;
function say(text) {
  try {
    const sp = window.speechSynthesis; if (!sp || !text || !audible() || G.voices?.on === false || sp.speaking) return;
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; u.pitch = 0.92; u.volume = Math.min(1, G.sound.volume ?? 0.7); sp.speak(u); A && (A.spoke = u);
  } catch (e) { /* no voices here: the board still says it */ }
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
    case 'bat': s.burst(0.09, 'bandpass', 2300, 1.2, 0.35, { verb: 0.3 }); break;
    case 'mitt': s.burst(0.07, 'lowpass', 700, 0.8, 0.14); break;
    case 'kick': tone(110, 0.16, 0.12, { to: 55 }); break;
    case 'hit': tone(90, 0.22, 0.12, { to: 50 }); crowd?.gasp(0.6); break;
    case 'rim': tone(520, 0.2, 0.04, { type: 'triangle' }); crowd?.gasp(0.6); break;
    case 'save': case 'miss': case 'turnover': case 'out': crowd?.gasp(0.9); break;
  }
}

// ---------------------------------------------------------------- laying the floor, and putting it back
function clearFloor(v) {
  const hidden = [], root = v.root(), box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
  const hide = (o) => { if (o.visible) { o.visible = false; hidden.push(o); } };
  root?.updateMatrixWorld(true);
  for (const o of root?.children || []) {
    box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size); box.getCenter(c);
    if (Math.abs(c.x - v.cx) < 17.5 && Math.abs(c.z - v.cz) < 11.5 && size.x <= 34 && size.z <= 22 && box.max.y < v.y + 3.6) hide(o);
  }
  if (v.id === 'collegiate') for (const o of G.city?.collegeNet || []) hide(o);
  return () => { for (const o of hidden) o.visible = true; };
}
function open(v, sport) {
  close();
  const m = matchFor(v.id, v.home, sport);
  lastSport = sport;
  G._sportsFloor = v.id;
  if (v.id === 'collegiate') { G._sportsHoldCollege = true; import('./collegeoffice.js').then((c) => { if (G._sportsHoldCollege) c.holdStadiumCourt(G); }).catch((e) => console.warn('college court', e)); }
  const restore = clearFloor(v), frame = { cx: v.cx, cz: v.cz, y: v.y, rot: v.rot, bx: v.bx, by: v.by - v.y, bw: v.bw };
  const seat = v.seat();
  A = { v, sport, m, restore, cues: [], seat, seated: false, cam: 'seat', hidFans: [], frameT: 0, boardT: 0,
    field: buildMatch(G, m.M, frame, m.teams, m.names), board: buildBoard(G, frame), fans: seat ? buildSpectators(G, v.crowd(seat), m.teams, v.id) : null };
  A.field.update(0.016, 0, m.step.seg, m.step.u);
  if (!crowd) crowd = new CrowdAudio(G);
  crowd.setOn(true); crowd.setEnergy(v.id === 'grand' ? 0.2 : 0.45);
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
  G.camRig.yaw = seat.yaw; G.camRig.pitch = Math.atan2(seat.foot + 1.2 - v.y - 1, Math.hypot(seat.x - v.cx, seat.z - v.cz)); G.camRig.setMode('first', 0.6);
  G._seatFlip = A.flip = () => setCamera(CAMERAS[(CAMERAS.findIndex((c) => c[0] === A.cam) + 1) % CAMERAS.length][0]);
  if (v.id === 'grand') for (const o of G.scene.getObjectByName('stadium-crowd')?.children || []) if (o.visible && Math.hypot(o.position.x - seat.x, o.position.z - seat.z) < 0.75 && Math.abs(o.position.y - seat.foot) < 0.6) { o.visible = false; A.hidFans.push(o); }
  return true;
}
function stand(move = true) {
  if (!A?.seated) return;
  A.seated = false; G._sportsCamera = false;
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
  const want = aim(0), shot = A.shot = { pos: want.pos.clone(), look: want.look.clone(), fov: want.fov };
  shot.follow = (s, dt) => { if (!A) return; const w = aim(dt), k = 1 - Math.exp(-dt * 3.2); s.pos.lerp(w.pos, k); s.look.lerp(w.look, 1 - Math.exp(-dt * 4.5)); s.fov = w.fov; };
  G.camRig.setShot(shot, 0.9);
}
const _cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 44 };
function aim(dt) {
  A.orbit = (A.orbit ?? 0.9) + dt * 0.12;
  const b = A.field.ball.position, f = A.field, c = A.v.cam;
  if (A.cam === 'broadcast') { f.world(b.x * 0.45, c.y - A.v.y, c.z, _cam.pos); f.world(b.x * 0.7, 0.4, b.z * 0.25, _cam.look); _cam.fov = 52; }
  else if (A.cam === 'side') { const x = Math.max(-11.5, Math.min(11.5, b.x)); f.world(x * 0.85 - 1.2, 1.55, 10.4, _cam.pos); f.world(x, 0.95, b.z * 0.55, _cam.look); _cam.fov = 46; }
  else { const a = A.orbit; f.world(Math.cos(a) * 14.5, 4.6 + 2.2 * Math.sin(a * 0.7), Math.sin(a) * 10.8, _cam.pos); f.world(b.x * 0.55, 0.9, b.z * 0.4, _cam.look); _cam.fov = 48 + 6 * Math.sin(a * 0.9); }
  return _cam;
}

// ---------------------------------------------------------------- the board and the screen
function paintBoard(x, W, H) {
  const M = A.m.M;
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(6, 6, W - 12, H - 12);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#e8c46a'; x.font = '600 ' + H * 0.085 + 'px Georgia, serif'; x.fillText(A.v.name.toUpperCase() + ' \u00b7 ' + SPORTS[A.sport].name.toUpperCase(), W / 2, H * 0.13, W - 40);
  for (const k of [0, 1]) {
    const cx = W * (k ? 0.79 : 0.21);
    x.fillStyle = A.m.teams[k].cols[0]; x.fillRect(cx - W * 0.17, H * 0.19, W * 0.34, H * 0.035);
    x.fillStyle = '#f4efe3'; x.font = '700 ' + H * 0.11 + 'px Georgia, serif'; x.fillText(M.nick[k].toUpperCase(), cx, H * 0.35, W * 0.36);
    x.fillStyle = '#ffc95a'; x.font = '700 ' + H * 0.33 + 'px "Courier New", monospace'; x.fillText(String(M.score[k]), cx, H * 0.67);
  }
  x.fillStyle = M.over ? '#c9c1b0' : '#ff6b5a'; x.font = '700 ' + H * 0.09 + 'px "Courier New", monospace'; x.fillText(clockText(M), W / 2, H * 0.55, W * 0.26);
  x.fillStyle = '#f4efe3'; x.font = '400 ' + H * 0.072 + 'px Georgia, serif'; x.fillText(M.line || '', W / 2, H * 0.79, W - 40);
  x.fillStyle = '#e8c46a'; x.fillText(M.say || '', W / 2, H * 0.9, W - 40);
}
const css = (n, o) => (Object.assign(n.style, o), n);
function button(label, on, fn, title) {
  return css(el('button', { type: 'button', title: title || label, onclick: (e) => { e.stopPropagation(); e.currentTarget.blur(); fn(); } }, label),
    { padding: '5px 11px', borderRadius: '999px', border: '1px solid ' + (on ? '#f2b749' : 'rgba(212,175,55,.4)'), background: on ? 'rgba(232,114,28,.55)' : 'rgba(255,255,255,.07)', color: '#f6efe0', font: '600 12px var(--sans,system-ui)', cursor: 'pointer', whiteSpace: 'nowrap' });
}
const row = () => css(el('div'), { display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' });
function makeHud() {
  const box = css(el('div', { id: 'attend-hud' }), { position: 'fixed', left: '50%', top: '10px', transform: 'translateX(-50%)', zIndex: 39, display: 'none', flexDirection: 'column', gap: '6px', alignItems: 'center', width: 'min(560px, calc(100vw - 24px))', pointerEvents: 'none', textShadow: '0 1px 2px #000' });
  const score = css(el('div', { id: 'attend-score' }), { pointerEvents: 'auto', background: 'rgba(12,14,20,.86)', border: '1px solid rgba(212,175,55,.6)', borderRadius: '10px', padding: '6px 14px', color: '#f3ead8', font: '13px/1.35 var(--sans,system-ui)', textAlign: 'center', minWidth: '320px', maxWidth: '100%', boxSizing: 'border-box' });
  const bar = css(el('div', { id: 'attend-bar' }), { pointerEvents: 'auto', background: 'rgba(12,14,20,.8)', borderRadius: '12px', padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: '5px' });
  box.append(score, bar); document.body.append(box);
  hud = { box, score, bar, sig: '', text: '' };
}
function paintHud(v) {
  if (!hud) makeHud();
  const busy = G.ui.busy || G.talking || G.phone?.isOpen || document.body.classList.contains('onair') || document.getElementById('phone')?.classList.contains('open');
  const show = !!v && !busy && !G.car?.driving, wp = document.getElementById('waypoint');
  if (wp) wp.style.visibility = show && A ? 'hidden' : ''; // the score sits where the compass pill does
  hud.box.style.display = show ? 'flex' : 'none';
  if (!show) return;
  const league = v.id === 'grand' && (G._groundMatchOn || G.rallyLive);
  const sig = [v.id, A?.sport, A?.seated, A?.cam, league].join('|');
  if (sig !== hud.sig) {
    hud.sig = sig; hud.bar.replaceChildren();
    if (league) hud.bar.append(css(el('div', null, 'League night: Court Pong has the floor here.'), { color: '#f3ead8', font: '12px var(--sans,system-ui)' }));
    else {
      const sports = row();
      sports.append(css(el('span', null, A ? '' : 'Live at ' + v.name + ':'), { color: '#e8c46a', font: '600 12px var(--sans,system-ui)' }));
      for (const s of ORDER) sports.append(button(SPORTS[s].name, A?.sport === s, () => pick(s), 'Watch ' + SPORTS[s].name.toLowerCase() + ' (O)'));
      hud.bar.append(sports);
      const act = row();
      if (A?.seated) { for (const [k, label] of CAMERAS) act.append(button(label, A.cam === k, () => setCamera(k), label + ' camera (V)')); act.append(button('Stand up', false, () => stand(), 'Stand up (U, or just move)')); }
      else { act.append(button('Take a seat (U)', false, () => take(), 'Sit in the stands')); if (A) act.append(button('Leave the match', false, () => close())); }
      hud.bar.append(act);
      if (A?.seated) hud.bar.append(css(el('div', null, 'V camera \u00b7 O sport \u00b7 U or move to stand'), { color: '#b9b2a2', font: '11px var(--sans,system-ui)', textAlign: 'center' }));
    }
  }
  hud.score.style.display = A ? 'block' : 'none';
  if (A) {
    const M = A.m.M, t = [clockText(M), M.score[0], M.score[1], M.line, M.say, M.key].join('|');
    if (t !== hud.text) {
      hud.text = t; hud.score.replaceChildren();
      const chip = (k) => css(el('span'), { display: 'inline-block', width: '10px', height: '10px', borderRadius: '3px', background: A.m.teams[k].cols[0], margin: '0 6px' });
      const top = row();
      top.append(chip(0), el('b', null, M.nick[0]), css(el('b', null, String(M.score[0])), { fontSize: '22px', color: '#ffc95a', minWidth: '30px' }),
        css(el('span', null, clockText(M)), { color: M.over ? '#c9c1b0' : '#ff8a70', fontWeight: 700, padding: '0 10px' }),
        css(el('b', null, String(M.score[1])), { fontSize: '22px', color: '#ffc95a', minWidth: '30px' }), el('b', null, M.nick[1]), chip(1));
      hud.score.append(top, css(el('div', null, M.line || SPORTS[A.sport].name), { opacity: 0.85, fontSize: '12px' }), css(el('div', null, M.say || ''), { color: '#e8c46a', fontSize: '12px', minHeight: '16px' }));
    }
  }
}

// ---------------------------------------------------------------- what you ask for
const leagueHasIt = (v) => v.id === 'grand' && (G._groundMatchOn || G.rallyLive);
export function pick(sport, venue) {
  const v = venue ? venueById(venue) : A?.v || venueAt(G.player.body.pos);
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
  if (!A && !pick(lastSport || ORDER[(G.career?.s?.day || 0) % ORDER.length], v.id)) return false;
  return sit();
}

function frame(dt) {
  if (!G.running || !G.career?.s || !G.player) return;
  const frozen = G.ui.layers.has('menu') || G._ts || document.hidden;
  const step = frozen ? 0 : Math.min(0.1, dt || 0);
  SIM += step;
  const p = G.player.body.pos, v = A?.seated ? A.v : venueAt(p);
  if (A && (!v || v.id !== A.v.id || leagueHasIt(A.v))) close();
  if (A?.seated && (G.player.state !== 'seat' || G.player.seat !== A.seatObj)) stand();
  // keys and the pad
  const free = !G.ui.busy && !G.talking && !G.phone?.isOpen && !G.car?.driving && !G.ui.typing?.();
  const pads = navigator.getGamepads?.() || [], gp = [...pads].find((q) => q?.connected);
  const padHit = (b) => { const on = !!gp?.buttons?.[b]?.pressed, edge = on && !padWas[b]; padWas[b] = on; return edge; };
  const l3 = padHit(10), r3 = padHit(11);
  if (v && free) {
    if (G.input.edge.has('KeyU') || r3) A?.seated ? stand() : take();
    else if (G.input.edge.has('KeyO') || l3) pick(ORDER[(ORDER.indexOf(A?.sport ?? lastSport) + 1) % ORDER.length], v.id);
  }
  if (A) {
    const m = matchFor(A.v.id, A.v.home, A.sport);
    if (m !== A.m) { const s = A.sport, id = A.v.id, was = A.seated, cam = A.cam; if (was) stand(false); close(); pick(s, id); if (was) { sit(); setCamera(cam); } return; }
    const { seg, u, fresh } = m.step;
    if (step) {
      A.field.update(step, SIM, seg, u);
      for (const e of fresh.slice(-3)) {
        if (e.cue) pa(e.cue);
        if (e.cheer !== undefined) A.fans?.cheer(e.cue === 'final' ? 6 : 3);
        if (['score', 'goal', 'period', 'final'].includes(e.cue)) say(e.say);
      }
    }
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
  if (G === game) return;
  G = game;
  G.attendance = { skip: (s) => { SIM += s; }, pick, take, stand: () => stand(), leave: close, setCamera, tvGames, matchFor, venueById, pa,
    log: () => [...(G._attendanceLog || [])], state: () => A && ({ venue: A.v.id, sport: A.sport, seated: A.seated, camera: A.cam, score: [...A.m.M.score], clock: clockText(A.m.M), say: A.m.M.say, line: A.m.M.line, cues: [...A.cues] }) };
  let warned = false;
  (G.tickers ||= []).push((dt) => { try { frame(dt); } catch (e) { if (!warned) { warned = true; console.warn('attendance', e); } } });
}
