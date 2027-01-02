// JAP-60: outdoor daytime drills outside the Naval Academy.
// JAP-112: started from academy_stay.js (initAcademyStay); it was never started before, so no drill showed.
// Through the daytime working hours, real named citizens of the world (G.seed.npcs) drill as midshipmen outside the
// Naval Academy, in navy midshipman dress with realistic faces:
//  - the parade square (out.naval.sq): a division of eighteen in a column of threes, with its drill officer, marching
//    in lockstep round the square, halting for the manual of arms, and giving the ceremonial Cutlass Salute with
//    cutlasses drawn as it marches past the saluting base on the Academic Hall steps;
//  - a second division running PT laps round the square;
//  - the seamanship yard: a squad at sail drill in ranks, manual of arms;
//  - the marksmanship range: a squad formed up for arms drill;
//  - the reviewing stand (out.naval.stand): tiered benches you can sit on, facing the drill square.
// Deterministic: every position comes from the drill clock, no Math.random.
import { uniformService } from '../actors/uniform_service.js';
import * as THREE from 'three';
import { replaceGroupWithMilitaryModel } from '../world/military_models.js';
import { uniformLook } from './academies.js';
import { cadetLook } from './dressorder.js';
import * as RB from './ribbons.js';
import { NAVAL } from '../world/navalcampus.js';

const D = { on: false, people: [], squad: null, pt: [], yards: [], seats: false, phase: '', t: 0, last: 0 };
const SQ = NAVAL.sq;
const GY = 0.03;

// JAP-112: the courtyard drill follows the Naval Academy day: from quarters at 06:30 through colours and the evening
// parade (until 19:30), so the 06:30 courtyard drill and the 18:00 parade are both drilled in the courtyard.
export function drillHours(G) {
  const m = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, h = m / 60;
  return h >= 6.5 && h < 19.5;
}
// JAP-112: while a graduation ceremony is under way on these grounds the drill is suspended (held off the square)
export const graduationHold = (G) => !!(G && G.graduationHold && G.graduationHold.on);
export const COURTYARD = { x0: SQ.x0, x1: SQ.x1, z0: SQ.z0, z1: SQ.z1, cx: (SQ.x0 + SQ.x1) / 2, cz: (SQ.z0 + SQ.z1) / 2 };
const minuteOf = (G) => ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440;

// ------------------------------------------------------------------ people: real named citizens, dressed as midshipmen
function citizens(G, n, salt) {
  const pool = (G.seed?.npcs || []).filter((c) => c && c.name && c.name !== G.seed?.you?.name);
  const out = [];
  if (!pool.length) return out;
  const start = (salt * 37) % pool.length, stride = 7;
  for (let i = 0; out.length < n && i < pool.length * 2; i++) { const c = pool[(start + i * stride) % pool.length]; if (!out.includes(c)) out.push(c); }
  return out;
}
const surname = (nm) => String(nm || '').trim().split(/\s+/).slice(-1)[0] || 'Midshipman';
// o.order (dressorder.js): the midshipmen drill in their working blues and run PT in PT kit; the drill officer is in
// service dress
function dressAs(c, seed, o = {}) {
  const fem = Array.isArray(c?.look) ? (c.look[19] === 2 || c.look[7] === 2) : false;
  const L = o.order ? cadetLook('naval', seed, fem, o.order, { day: o.day }) : uniformLook('naval', seed, fem, { cap: true, ...o });
  const keys = [1, 2, 4, 5, 8, 10, 18, 22, 23, ...(o.order ? [20, 24, 29, 30, 32, 33, 35] : [])];
  if (o.officer && !(Array.isArray(L[32]) && L[32].length)) { const D = RB.dress(L, 'navy', RB.serviceRack('navy', seed, { rank: 1, kind: 'officer', instructor: true }), { rank: 1 }); L[32] = D[32]; L[33] = D[33]; }   // JAP-100: the drill officer's earned ribbons
  if (Array.isArray(c?.look)) { const S = c.look.slice(); for (const k of (o.officer && !keys.includes(32) ? keys.concat([32, 33]) : keys)) if (L[k] !== undefined) S[k] = L[k]; S[18] = Math.min(S[18] ?? 0.2, 0.22);
    if (uniformService(S[29], S[33]) !== 'navy') {
      S[29] = L[29] || 0; S[33] = L[33] || (S[29] ? 0 : o.officer ? 21 : 20); S[37] = 0; S[39] = null;
      if (L[20] != null) S[20] = L[20];
      if (L[24] != null) S[24] = L[24];
    }
    return S; }
  return L;
}
function spawn(G, c, id, title, x, z, o = {}) {
  const seed = 950000 + (Math.abs(hash(id)) % 40000);
  const n = G.cast.spawn({ id, name: c.name, title, role: 'public', seed, look: dressAs(c, seed, o), party: 'IND', x, y: GY, z, tie: 0x0b1020 });
  n.college = 'midshipman'; n.navalDrill = true; n.noTalk = false;
  n.call = (o.officer ? 'Lieutenant ' : 'Midshipman ') + surname(c.name);
  n.script = { type: 'spot', key: id, x, y: GY, z, yaw: 0 }; n.placeAt(n.script);
  n.state = 'drill'; n.onAir = { look: null, talk: 0 };
  D.people.push(n);
  return n;
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; }

// ------------------------------------------------------------------ cutlasses
const matC = {};
const cm = (c, metal = 0.2) => (matC[c + ':' + metal] ||= new THREE.MeshStandardMaterial({ color: c, roughness: metal > 0.5 ? 0.3 : 0.7, metalness: metal }));
function cutlass() {
  const g = new THREE.Group(); g.name = 'navaldrill-cutlass';
  for (let k = 0; k < 7; k++) { const a = k * 0.07; const seg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.03), cm(0xd8dde2, 0.9)); seg.position.set(0, -0.1 - k * 0.095, Math.sin(a) * k * 0.03); seg.rotation.x = -a; g.add(seg); }
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), cm(0xc9a45c, 0.9)); guard.rotation.y = Math.PI / 2; guard.position.y = -0.02; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.1, 8), cm(0x2a1d12)); grip.position.y = 0.05; g.add(grip);
  return g;
}
function rifle() {
  const g = new THREE.Group(); g.name = 'navaldrill-rifle';
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.15, 0.05), cm(0x3a2616)); b.position.y = -0.35; g.add(b);
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), cm(0x222428, 0.8)); br.position.y = 0.42; g.add(br);
  // The drill rifle is carried upright with its muzzle toward local +Y.
  replaceGroupWithMilitaryModel(g, 'rifle_lod', { position: [0, -0.12, 0], rotation: [-Math.PI / 2, 0, 0] });
  return g;
}
function hold(n, kind) {
  const rig = n.rig; if (!rig?.bones?.handR) return;
  if (n._ndHeld && n._ndHeld.kind === kind && n._ndHeld.rig === rig) return;
  if (n._ndHeld) { n._ndHeld.obj.parent?.remove(n._ndHeld.obj); n._ndHeld = null; }
  if (!kind) return;
  const o = kind === 'cutlass' ? cutlass() : rifle();
  o.position.set(0.0, -0.06, 0.03); o.rotation.x = kind === 'cutlass' ? 0.1 : 0.0;
  rig.bones.handR.add(o); n._ndHeld = { kind, obj: o, rig };
}

// ------------------------------------------------------------------ routes
function loopRoute(x0, x1, z0, z1, r) {
  const segs = [];
  const line = (ax, az, bx, bz) => segs.push({ k: 'l', x0: ax, z0: az, x1: bx, z1: bz, len: Math.hypot(bx - ax, bz - az) });
  const arc = (cx, cz, a0, a1) => segs.push({ k: 'a', cx, cz, a0, a1, r, len: Math.abs(a1 - a0) * r });
  // start on the north side heading west (past the Academic Hall and its saluting base), then south down the west side...
  line(x1 - r, z0, x0 + r, z0); arc(x0 + r, z0 + r, -Math.PI / 2, -Math.PI);
  line(x0, z0 + r, x0, z1 - r); arc(x0 + r, z1 - r, Math.PI, Math.PI / 2);
  line(x0 + r, z1, x1 - r, z1); arc(x1 - r, z1 - r, Math.PI / 2, 0);
  line(x1, z1 - r, x1, z0 + r); arc(x1 - r, z0 + r, 0, -Math.PI / 2);
  let L = 0; for (const g of segs) { g.s0 = L; L += g.len; }
  return { segs, L };
}
function at(R, s, out = {}) {
  s = ((s % R.L) + R.L) % R.L;
  for (const g of R.segs) {
    if (s > g.s0 + g.len) continue;
    const u = (s - g.s0) / g.len;
    if (g.k === 'l') { out.x = g.x0 + (g.x1 - g.x0) * u; out.z = g.z0 + (g.z1 - g.z0) * u; out.tx = (g.x1 - g.x0) / g.len; out.tz = (g.z1 - g.z0) / g.len; }
    else { const a = g.a0 + (g.a1 - g.a0) * u, sg = Math.sign(g.a1 - g.a0); out.x = g.cx + g.r * Math.cos(a); out.z = g.cz + g.r * Math.sin(a); out.tx = -Math.sin(a) * sg; out.tz = Math.cos(a) * sg; }
    return out;
  }
  return out;
}
const ROUTE = loopRoute(SQ.x0 + 5, SQ.x1 - 5, SQ.z0 + 4, SQ.z1 - 4, 4);       // the marching division
const PTROUTE = loopRoute(SQ.x0 + 1.8, SQ.x1 - 1.8, SQ.z0 + 1.6, SQ.z1 - 1.6, 2.5); // PT laps on the outer track
const _p = {};

// ------------------------------------------------------------------ the drill programme on the square (a cycle of phases)
// march (lockstep round the square, cutlass salute past the saluting base) -> halt -> manual of arms -> cutlass salute -> march
const PROG = [['march', 46], ['halt', 5], ['arms', 22], ['salute', 12]];
const PROG_L = PROG.reduce((a, b) => a + b[1], 0);
function programme(t) { let u = t % PROG_L; for (const [k, d] of PROG) { if (u < d) return { k, u }; u -= d; } return { k: 'march', u: 0 }; }

function build(G) {
  const cit = citizens(G, 18 + 1 + 8 + 6 + 6 + 1, 3);
  if (cit.length < 20) return false;
  let ci = 0; const next = () => cit[(ci++) % cit.length];
  // the marching division: 6 ranks of 3
  const cadets = [];
  for (let k = 0; k < 18; k++) {
    const n = spawn(G, next(), 'navaldrill:sq' + k, 'A midshipman of the Naval Academy, at drill on the parade square', SQ.x0 + 10, SQ.z0 + 6, { order: 'drill', day: G.career?.s?.day });
    n.slot = { rank: Math.floor(k / 3), file: (k % 3) - 1 }; n.doing = 'drilling on the Naval Academy parade square';
    cadets.push(n);
  }
  const off = spawn(G, next(), 'navaldrill:officer', 'Drill officer, the Naval Academy', SQ.x0 + 8, SQ.z0 + 4, { officer: true });
  off.slot = { officer: true }; off.doing = 'drilling the midshipmen on the parade square';
  D.squad = { cadets, officer: off, s: ROUTE.segs[0].len * 0.55, v: 1.4 };
  for (const n of [...cadets, off]) n.drill = (m, dt) => placeDivision(m, dt);
  // PT laps
  for (let k = 0; k < 8; k++) {
    const n = spawn(G, next(), 'navaldrill:pt' + k, 'A midshipman of the Naval Academy, at PT on the parade square', SQ.x0 + 3, SQ.z1 - 3, { order: 'pt', day: G.career?.s?.day });
    n.slot = { pt: k }; n.doing = 'running PT laps round the Naval Academy parade square'; n.drill = (m, dt) => placePT(m, dt); D.pt.push(n);
  }
  // seamanship yard and range squads, formed in ranks facing south toward the square
  const yards = [
    { key: 'seamanship', x: (NAVAL.seamanship.x0 + NAVAL.seamanship.x1) / 2, z: NAVAL.seamanship.z1 - 6, n: 6, doing: 'at sail and arms drill in the seamanship yard' },
    { key: 'range', x: (NAVAL.range.x0 + NAVAL.range.x1) / 2, z: NAVAL.range.z1 - 6, n: 6, doing: 'at arms drill on the Naval Academy marksmanship range', rifle: true },
  ];
  for (const y of yards) {
    y.men = [];
    for (let k = 0; k < y.n; k++) {
      const n = spawn(G, next(), 'navaldrill:' + y.key + k, 'A midshipman of the Naval Academy, ' + y.doing, y.x, y.z, { order: 'drill', day: G.career?.s?.day });
      n.slot = { yard: y, rank: Math.floor(k / 3), file: (k % 3) - 1 }; n.doing = y.doing; n.drill = (m, dt) => placeYard(m, dt); y.men.push(n);
    }
    D.yards.push(y);
  }
  D.on = true; D.t = 0;
  return true;
}
function clear(G) {
  for (const n of D.people) { try { if (n._ndHeld) n._ndHeld.obj.parent?.remove(n._ndHeld.obj); G.cast.remove(n); } catch (e) { /* */ } }
  D.people = []; D.squad = null; D.pt = []; D.yards = []; D.on = false;
}

const ang = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
function placeDivision(n, dt) {
  const Q = D.squad; if (!Q) return;
  const P = programme(D.t), sl = n.slot, gapF = 1.0, gapR = 1.2;
  let s, off;
  if (sl.officer) { s = Q.s - 0.6; off = -(gapF * 2 + 1.2); } else { s = Q.s - sl.rank * gapR; off = sl.file * gapF; }
  at(ROUTE, s, _p);
  const rx = -_p.tz, rz = _p.tx;
  n.pos.x = _p.x + rx * off; n.pos.z = _p.z + rz * off; n.pos.y = GY;
  const yaw = Math.atan2(_p.tx, _p.tz);
  n.yaw = Q.v > 0.05 ? yaw : n.yaw + ang(yaw - n.yaw) * Math.min(1, dt * 4);
  n.vel.set(_p.tx * Q.v, 0, _p.tz * Q.v);
  const marching = P.k === 'march';
  // the cutlass salute: marching past the saluting base (north side, in front of the Academic Hall) or at the halt
  const onNorth = _p.tz === 0 && _p.tx < 0;
  const salute = !sl.officer && ((marching && onNorth) || P.k === 'salute');
  n.ctx.salute = salute ? 1 : 0;
  hold(n, marching || P.k === 'salute' || P.k === 'halt' ? 'cutlass' : 'cutlass');
  if (P.k === 'arms' && !sl.officer) {
    // manual of arms: shoulder, present, order, port, in unison on a four-second beat
    const beat = Math.floor(P.u / 4) % 4;
    n.ctx.salute = 0; n.ctx.point = beat === 1 ? 1 : 0; n.ctx.hand = beat === 3 ? 1 : 0;
    hold(n, 'rifle');
  } else if (!sl.officer) { n.ctx.point = 0; n.ctx.hand = 0; }
  if (sl.officer) { hold(n, 'cutlass'); n.ctx.salute = P.k === 'salute' ? 1 : 0; }
  n.doing = P.k === 'march' ? (onNorth ? 'marching past the saluting base, cutlasses at the salute' : 'marching in lockstep on the parade square') : P.k === 'arms' ? 'at the manual of arms on the parade square' : P.k === 'salute' ? 'giving the Cutlass Salute on the parade square' : 'halted on the parade square';
}
function placePT(n, dt) {
  const k = n.slot.pt, sp = 3.1;
  const s = D.t * sp - k * 2.2 - (k >= 4 ? PTROUTE.L / 2 : 0);
  at(PTROUTE, s, _p);
  const rx = -_p.tz, rz = _p.tx, lane = (k % 2) * 0.9;
  n.pos.x = _p.x + rx * lane; n.pos.z = _p.z + rz * lane; n.pos.y = GY;
  n.yaw = Math.atan2(_p.tx, _p.tz); n.vel.set(_p.tx * sp, 0, _p.tz * sp);
  n.ctx.salute = 0; hold(n, null);
}
function placeYard(n, dt) {
  const sl = n.slot, y = sl.yard;
  n.pos.x = y.x + sl.file * 1.3; n.pos.z = y.z - sl.rank * 1.5; n.pos.y = GY; n.vel.set(0, 0, 0);
  n.yaw = n.yaw + ang(0 - n.yaw) * Math.min(1, dt * 4);   // facing south, toward the square
  const u = (D.t + (y.key === 'range' ? 2 : 0)) % 16, beat = Math.floor(u / 4);
  n.ctx.salute = beat === 2 ? 1 : 0; n.ctx.point = beat === 1 ? 1 : 0; n.ctx.hand = beat === 3 ? 1 : 0;
  hold(n, y.rifle ? 'rifle' : 'cutlass');
}

// ------------------------------------------------------------------ the reviewing stand: benches you can sit on, facing the square
function standSeats(G) {
  if (D.seats) return;
  const R = NAVAL.stand, seats = [];
  for (let i = 0; i < 4; i++) {
    const top = 0.45 * (i + 1) + 0.08, z = R.z0 + i * 1.5 + 0.75;
    for (let x = R.x0 + 1.0; x <= R.x1 - 1.0; x += 1.2) seats.push({ x, y: top + 0.46, foot: top, z, yaw: Math.PI, kind: 'bench', id: 'navalstand:' + i + ':' + x.toFixed(1), taken: null, navalStand: true });
  }
  (G.extraSeats ||= []).push(...seats);
  D.seats = seats.length;
}

function tick(G, dt) {
  if (!G.career?.s || !G.cast) return;
  standSeats(G);
  const p = G.player?.body?.pos; if (!p) return;
  const near = Math.hypot(p.x - NAVAL.gx, p.z + 120) < 380;
  const held = graduationHold(G);
  const want = drillHours(G) && near && !held;
  if (want && !D.on) { try { build(G); } catch (e) { console.warn('naval drill build', e); } }
  else if (!want && D.on) clear(G);
  D.held = held;
  if (!D.on) return;
  // keep the drillers on their drill if anything sent them elsewhere
  for (const n of D.people) { if (n.state !== 'drill' && n.state !== 'gone') { n.state = 'drill'; n.path = null; } if (n.state === 'gone') { n.shown = true; n.state = 'drill'; } }
  const Q = D.squad, P = programme(D.t);
  D.t += dt;
  if (Q) {
    const want = P.k === 'march' ? 1.4 : 0;
    Q.v += Math.max(-dt * 1.6, Math.min(dt * 1.6, want - Q.v));
    Q.s += Q.v * dt;
  }
  D.phase = P.k;
}

let started = false;
export function initNavalDrill(G) {
  if (started) return; started = true;
  G.navalDrill = { state: D, drillHours: () => drillHours(G), programme: () => programme(D.t) };
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { console.warn('naval drill', e); } });
}
