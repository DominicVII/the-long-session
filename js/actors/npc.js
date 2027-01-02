// NPC life: the people in the save keep their own day. Schedules by the clock, routes over the
// navigation graph, polite avoidance, seats, knots of conversation, greetings and levels of detail;
// and a seated House that fills for the five o'clock vote.
import * as THREE from 'three';
import { clearRigServiceMarks } from './uniform_service.js';
import { buildCharacter, characterGeometry, characterMaterial, randomLook, pinFor, fitLook, judicialRobeLook } from './rig.js';
import { wealthTierOf, rememberTier, crowdTier, personalizeAttire } from '../game/attire.js';   // JAP-105
import { firstFor } from '../game/names.js';
// what townspeople put on in the morning is their own affair: most are not in suits. Shirtsleeves and a pair of
// work trousers, a knit jumper, a waistcoat; a blouse and a coloured skirt; now and then someone in their good suit.
function streetLook(L, seed) {
  const r = rng((seed * 2654435761) >>> 0), pick = (a) => a[Math.floor(r() * a.length)]; r(); r();
  if (L[6]) { L[19] = r() < 0.75 ? 0 : 2; L[2] = pick([0xf4efe3, 0xdbe6f0, 0xf0d9d2, 0xe6e2c8, 0xcfdccb, 0xf2f2ee, 0xe8d3a8]); L[1] = pick([0x6b2f2f, 0x2f4a3a, 0x3a4a6b, 0x8a6a45, 0x5a4a6a, 0x7a5a3a, 0x2e3a4a, 0x8c7a5a]); return L; }
  const w = r(); L[11] = w < 0.38 ? 5 : w < 0.62 ? 6 : w < 0.8 ? 4 : w < 0.9 ? 0 : 1;
  if (L[11] === 5) L[2] = pick([0xdfe7ef, 0xf2f2ee, 0xb9c9db, 0xe8dcc4, 0xc9d1b4, 0xd8c3b0, 0x9fb3c8]);
  if (L[11] === 6) L[1] = pick([0x2e3a4a, 0x6b5a48, 0x3d4a3a, 0x6b2f2f, 0x5a5e66, 0xb8a888, 0x4a3b2e]);
  L[20] = pick([0x6e6450, 0x4a3b2e, 0x3a3f47, 0x2f3e5a, 0x5a5040, 0x2a2d33]);
  return L;
}
import { Animator } from './anim.js';
import { seatTick, seatPlaced } from './seat_exit.js';
import { realmOf, dressFor, lookFor, nameFor, PEOPLES, NAME, CAPITAL, VISITORS } from '../game/peoples.js';
import { insideCapitol } from '../world/capitol.js';
import * as GS from '../game/generative_speech.js';   // JAP-88
import { ensureCitizenMind, getCitizenMind, generateAmbientLine, tickCitizenMinds } from '../game/citizen_mind.js';
import { clamp, damp, dampAngle, lerp, rng, hashStr, bus, freeLast, lastName } from '../util.js';
// keep-out areas while a parade or ceremony is on: { x0, x1, z0, z1, on() } (game/grand_parade.js, game/graduation_live.js)
export const CORDONS = [];

const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _sph = new THREE.Sphere(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const ABSENT = new Set(['away', 'govoffice', 'pale']);
const Y = 3, YB = -2;
const PARTY_TIE = { FED: 0xa45f27, COM: 0x1c5f66, IND: 0x5b6670, OWN: 0x6b3fa0 };

// ------------------------------------------------------------------ navigation graph
export class Nav {
  constructor(B, phys) {
    this.B = B; this.phys = phys; this.N = B.nodes;
    this.list = [...B.nodes.values()];
    for (const n of this.list) if (!n.room) n.room = B.roomAt(n.x, n.y + 0.5, n.z)?.key || null;
    this.cache = new Map();
    this.adj = new Map();
    const link = (a, b) => { if (!a || !b || a === b) return; if (!this.adj.has(a)) this.adj.set(a, new Set()); if (!this.adj.has(b)) this.adj.set(b, new Set()); this.adj.get(a).add(b); this.adj.get(b).add(a); };
    for (const n of this.list) for (const id of n.adj) link(n.room, this.N.get(id)?.room);
    link('steps', 'portico'); link('portico', 'corridor'); link('steps', 'plaza');
    this.visCache = new Map();
  }
  // rooms you can plausibly see from a room: it, its neighbours and theirs
  visible(room) {
    if (!this.adj.has(room)) return null;
    if (this.visCache.has(room)) return this.visCache.get(room);
    const out = new Set([room]);
    for (const a of this.adj.get(room) || []) { out.add(a); for (const b of this.adj.get(a) || []) out.add(b); }
    this.visCache.set(room, out); return out;
  }
  // clear line at chest height (low furniture doesn't block)
  los(ax, ay, az, bx, by, bz) {
    _v.set(ax, ay + 1.05, az); _d.set(bx - ax, by - ay, bz - az);
    const L = _d.length(); if (L < 0.05) return true;
    _d.multiplyScalar(1 / L);
    return this.phys.raycast(_v, _d, L) >= L - 0.2;
  }
  nearest(x, y, z) {
    const c = [];
    for (const n of this.list) { const dy = Math.abs(n.y - y); if (dy > 2.4) continue; c.push([(n.x - x) ** 2 + (n.z - z) ** 2 + dy * dy * 6, n]); }
    c.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(6, c.length); i++) if (this.los(x, y, z, c[i][1].x, c[i][1].y, c[i][1].z)) return c[i][1];
    return c[0]?.[1] || null;
  }
  path(a, b) {
    const key = a.id + '>' + b.id; if (this.cache.has(key)) return this.cache.get(key);
    const N = this.N, g = new Map([[a.id, 0]]), f = new Map(), from = new Map(), open = new Set([a.id]);
    const h = (n) => Math.hypot(n.x - b.x, (n.y - b.y) * 2, n.z - b.z);
    f.set(a.id, h(a));
    let out = null;
    while (open.size) {
      let cur = null, bf = Infinity; for (const id of open) { const v = f.get(id); if (v < bf) { bf = v; cur = id; } }
      if (cur === b.id) { out = [b]; let c = b.id; while (from.has(c)) { c = from.get(c); out.push(N.get(c)); } out.reverse(); break; }
      open.delete(cur); const cn = N.get(cur);
      for (const nid of cn.adj) {
        const nn = N.get(nid), tg = g.get(cur) + Math.hypot(nn.x - cn.x, (nn.y - cn.y) * 1.5, nn.z - cn.z);
        if (tg < (g.get(nid) ?? Infinity)) { from.set(nid, cur); g.set(nid, tg); f.set(nid, tg + h(nn)); open.add(nid); }
      }
    }
    this.cache.set(key, out); return out;
  }
  // points from p to q: string-pulled at both ends
  route(p, q) {
    const dist = Math.hypot(q.x - p.x, q.z - p.z);
    if (Math.abs(p.y - q.y) < 0.6 && dist < 16 && this.los(p.x, p.y, p.z, q.x, q.y, q.z)) return [{ x: q.x, y: q.y, z: q.z }];
    const a = this.nearest(p.x, p.y, p.z), b = this.nearest(q.x, q.y, q.z);
    if (!a || !b) return [{ x: q.x, y: q.y, z: q.z }];
    const ids = this.path(a, b) || [a, b];
    const pts = ids.map(n => ({ x: n.x, y: n.y, z: n.z }));
    if (pts.length > 1 && Math.abs(pts[1].y - p.y) < 0.6 && this.los(p.x, p.y, p.z, pts[1].x, pts[1].y, pts[1].z)) pts.shift();
    if (pts.length > 1) { const s = pts[pts.length - 2]; if (Math.abs(s.y - q.y) < 0.6 && this.los(s.x, s.y, s.z, q.x, q.y, q.z)) pts.pop(); }
    pts.push({ x: q.x, y: q.y, z: q.z });
    return pts;
  }
}

// where to stand before sitting down: behind a chair at a desk, in front of a sofa
export function approach(s) { const k = s.kind === 'sofa' ? 0.75 : -0.62; return { x: s.x + Math.sin(s.yaw) * k, y: s.foot ?? s.y - 0.46, z: s.z + Math.cos(s.yaw) * k }; }

// ------------------------------------------------------------------ one person
// ---- seats: one occupant per chair. A seat counts as taken if its flag names someone still there, or if another
// person is sitting on it (by the seat itself or by position), so nobody is ever seated on top of someone else.
export function seatOccupiedBy(seat, self = null, cast = null) {
  if (!seat) return null;
  const t = seat.taken;
  if (t && t !== self) {
    if (t === 'you') return t;
    if (typeof t === 'object' && t.state !== 'gone' && (t.seat === seat || !t.seat)) return t;
    seat.taken = null;   // a stale flag: its holder has gone or moved on
  }
  const list = cast?.list || self?.cast?.list || [];
  for (const n of list) {
    if (n === self || n.state === 'gone') continue;
    if (n.seat === seat) { seat.taken = n; return n; }
    if (n.state === 'sit' && n.pos && Math.hypot(n.pos.x - seat.x, n.pos.z - seat.z) < 0.32 && Math.abs((n.pos.y ?? 0) - (seat.foot ?? seat.y - 0.46)) < 1.0) { if (!seat.taken) seat.taken = n; return n; }
  }
  return null;
}
// free a seat, and free anyone left sitting in it so nobody is stuck frozen under or after another occupant
export function releaseSeat(seat, cast = null) {
  if (!seat) return;
  const list = cast?.list || [];
  for (const n of list) if (n.seat === seat && n.state !== 'gone') { n.seat = null; if (n.state === 'sit') { n.state = 'idle'; } if (n.script?.seat === seat) n.script = null; }
  seat.taken = null;
}

class NPC {
  constructor(cast, d) {
    this.cast = cast; this.id = d.id ?? null; this.p = d.p || null; this.name = d.name; this.role = d.role; this.kind = d.kind || d.role;
    this.title = d.title || null; this.look = Array.isArray(d.look) ? d.look.slice() : d.look; this.gait = d.gait ?? 0.5; this.seed = d.seed; this.tie = d.tie ?? 0x2a2d33; this.pin = d.pin || null; this.party = d.party || 'IND';
    this.attire = personalizeAttire(this, this.look, { tie: this.tie });
    if (this.attire) this.tie = this.attire.tie;
    this.pos = new THREE.Vector3(d.x, d.y, d.z); this.yaw = d.yaw ?? 0; this.vel = new THREE.Vector3();
    const r = rng(d.seed * 31 + 7); this.r = r;
    this.speed = 1.22 + r() * 0.26 - (this.look[18] ?? 0.4) * 0.12;
    this.state = 'idle'; this.goal = null; this.goalKey = ''; this.path = null; this.pi = 0; this.segFrom = { x: 0, y: 0, z: 0 };
    this.seat = null; this.knot = null; this.wait = 0; this.stuck = 0; this.lastD = 0;
    this.rig = null; this.anim = null; this.lvl = -1; this.geos = [null, null, null]; this.shown = false; this.onScreen = false; this.active = false;
    this.inside = insideCapitol(d.x, d.y + 0.5, d.z); this.insideT = 0; this.roomKey = null;
    this.barkT = 0; this.lookW = 0; this.talking = 0; this.mouthT = 0; this.writing = 0; this.writeT = r() * 10;
    this.homeGoal = null; this.dist = 1e9; this.focus = false; this.script = null; this.talkPlayer = 0;
    this.ctx = { vel: this.vel, grounded: true, ground: null, look: null, mouth: 0, sit: 0, talk: 0, seatTop: null, desk: false, write: 0, clap: 0, wave: 0, point: 0, kneel: 0, drive: 0, accel: 0 };
    this.lookV = new THREE.Vector3();
  }
  // eye level: from the head bone when the body is drawn (so a seated or turning head is right), else estimated
  get head() {
    if (this.rig && this.shown) { const k = this.rig.dims.eyeY / 1.676; return this.rig.bones.head.localToWorld(_s3.set(0, 0.111 * k, 0.035 * k)); }
    return _s3.set(this.pos.x, this.pos.y + (this.rig ? this.rig.dims.eyeY : 1.62) * (this.state === 'sit' ? 0.74 : 1), this.pos.z);
  }

  ensureRig() {
    if (this.rig) return;
    try { rememberTier(this.look, wealthTierOf(this)); } catch (e) { /* JAP-105 */ }
    const r = buildCharacter(this.look, { detail: 2, seed: this.seed, tie: this.tie, attire: this.attire, pin: this.pin, material: characterMaterial(), name: this.name || this.p?.name });
    r.mesh.position.copy(this.pos); this.pos = r.mesh.position; r.mesh.rotation.y = this.yaw;
    r.mesh.visible = false; r.mesh.castShadow = false;
    this.headK = r.bones.head.scale.x;
    this.rig = r; this.geos[2] = r.mesh.geometry; this.lvl = 2;
    this.anim = new Animator(r, { gait: this.gait, seed: this.seed }); this.anim.lod = 2;
    this.ctx.ground = (x, z, y) => this.cast.phys.groundAt(x, z, y, 0);
    if (this.state === 'sit' && this.seat) { this.anim.sit = 1; this.ctx.sit = 1; this.ctx.seatTop = this.seat.y; this.ctx.desk = this.seat.kind === 'desk' || this.seat.kind === 'cab' || this.seat.kind === 'lecture'; }
    for (let i = 0; i < 12; i++) this.anim.update(1 / 15, this.ctx);
    this.cast.scene.add(r.mesh);
  }
  setLevel(l) {
    if (!this.rig || l === this.lvl) return;
    let fresh = false;
    if (!this.geos[l]) { if (!this.cast.mayBuild(l)) return; this.geos[l] = characterGeometry(this.look, { detail: l, seed: this.seed, tie: this.tie, attire: this.attire, pin: this.pin, real: l === 0, name: this.name || this.p?.name }).geo; fresh = true; }
    // switch to the new mesh before the cache trims: built() drops levels nobody is using, and this one is now in use
    const nextLook = this.geos[l].userData?.serviceLook;
    if (nextLook) {
      const changed = this.rig.look?.service !== nextLook.service;
      this.rig.look = nextLook;
      if (changed) clearRigServiceMarks(this.rig);
    }
    this.rig.mesh.geometry = this.geos[l]; this.lvl = l;
    // Sync morphTargetInfluences/Dictionary when swapping between detail 0 (ARKit-52 morphs) and sculpted LODs (no morphs)
    if (this.geos[l].morphAttributes?.position?.length) {
      this.rig.mesh.updateMorphTargets();
    } else {
      this.rig.mesh.morphTargetInfluences = undefined;
      this.rig.mesh.morphTargetDictionary = undefined;
    }
    // the realistic figure (detail 0) brings its own materials, and its head at its true size
    const ud = this.geos[l].userData; this.rig.mesh.material = ud.mats || characterMaterial();
    if (this.rig.bones?.head) this.rig.bones.head.scale.setScalar(ud.real ? 1 : this.headK ?? 1.07);
    if (fresh) this.cast.built(this, l);
    this.rig.mesh.castShadow = l <= 1;
  }
  dropLevel(l) { if (this.geos[l] && this.lvl !== l) { this.geos[l].dispose(); this.geos[l] = null; } }
  show(v) { if (this.shown === v) return; this.shown = v; if (this.rig) this.rig.mesh.visible = v; }


  // ---- plans
  setGoal(g) {
    g = this.safeGoal(g);
    this.goal = g; this.goalKey = g.key;
    if (this.knot) { this.knot.members.delete(this); this.knot = null; }
    if (g.type === 'gone' && this.state === 'gone') return;
    if (this.state === 'gone') { const e = g.enter || this.cast.exitFor(this); this.pos.set(e.x, e.y, e.z); this.state = 'idle'; this.inside = insideCapitol(e.x, e.y + 0.5, e.z); }
    const leaving = this.seat;
    if (leaving) this._seatMemo = leaving;
    const tgt = this.targetOf(g);
    const from = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
    let pts;
    if (this.seat) {   // stand up first: step back out of the seat
      const ap = approach(this.seat); if (this.seat.taken === this) this.seat.taken = null; this.seat = null;
      from.x = ap.x; from.y = ap.y; from.z = ap.z;
      pts = [{ x: ap.x, y: ap.y, z: ap.z }, ...this.cast.nav.route(from, tgt)];
    } else pts = this.cast.nav.route(from, tgt);
    if (g.type === 'seat') { if (seatOccupiedBy(g.seat, this, this.cast)) { this.goal = null; this.goalKey = null; if (leaving || this._seatExit) { this.path = null; this.pi = 0; this.state = 'idle'; } else this.state = this.state === 'walk' ? 'idle' : this.state; return; } g.seat.taken = this; }
    this.path = pts; this.pi = 0; this.segFrom = { x: this.pos.x, y: this.pos.y, z: this.pos.z }; this.state = 'walk'; this.stuck = 0;
  }
  targetOf(g) {
    if (g.type === 'seat') return approach(g.seat);
    if (g.type === 'gone') return g.exit || this.cast.exitFor(this);
    return { x: g.x, y: g.y, z: g.z };
  }
  // put straight at the goal (start of day, or teleports while nobody is looking)
  safeGoal(g) {
    if (!g || typeof g !== 'object') {
      return { type: 'spot', key: 'stay:' + (this.id ?? this.seed ?? 'npc'), x: this.pos?.x ?? 0, y: this.pos?.y ?? 0, z: this.pos?.z ?? 0, yaw: this.yaw };
    }
    if (g.key == null || g.key === '') {
      // Copy rather than mutate a goal that may belong to a shared schedule.
      return { ...g, key: (g.type || 'spot') + ':' + [g.x ?? this.pos?.x ?? 0, g.y ?? this.pos?.y ?? 0, g.z ?? this.pos?.z ?? 0].join(',') };
    }
    return g;
  }
  placeAt(g) {
    const prior = this.seat || this._seatMemo || this._seatExit?.seat || null;
    const rejected = g?.type === 'seat' ? g.seat : null;
    this._placeAt(g);
    seatPlaced(this, prior, rejected, approach);
  }
  _placeAt(g) {
    g = this.safeGoal(g);
    this.goal = g; this.goalKey = g.key; this.path = null; this.vel.set(0, 0, 0);
    if (g.type === 'seat') { const s = g.seat; if (seatOccupiedBy(s, this, this.cast)) { this.state = 'idle'; this.where(); return; } if (this.seat && this.seat !== s && this.seat.taken === this) this.seat.taken = null; s.taken = this; this.seat = s; this.pos.set(s.x, s.foot ?? s.y - 0.46, s.z); this.yaw = s.yaw; this.state = 'sit'; if (this.anim) this.anim.sit = 1; }
    else if (g.type === 'gone') { this.state = 'gone'; this.show(false); }
    else { this.pos.set(g.x, g.y, g.z); this.yaw = g.yaw ?? this.yaw; this.state = 'idle'; if (g.knot) this.joinKnot(g.knot); }
    this.where();
    if (this.rig) this.rig.mesh.rotation.y = this.yaw;
  }
  joinKnot(k) { this.knot = k; k.members.add(this); }
  // a conversation with you: stop, turn, listen; speak(sec) moves the mouth
  hold(on) {
    if (on) { if (this.held) return; this.held = { state: this.state, goal: this.goal }; if (this.state === 'walk') { this.path = null; this.state = 'idle'; this.vel.set(0, 0, 0); } }
    else if (this.held) { const h = this.held; this.held = null; this.talkPlayer = 0; if (h.state === 'walk' && h.goal) this.setGoal(h.goal); }
  }
  speak(sec) { this.talkPlayer = sec; }
  where() { this.inside = insideCapitol(this.pos.x, this.pos.y + 0.5, this.pos.z); this.roomKey = this.cast.B.roomAt(this.pos.x, this.pos.y + 0.6, this.pos.z)?.key || null; }
  arrive() {
    const g = this.goal; this.path = null; this.vel.set(0, 0, 0);
    if (!g) { this.state = 'idle'; return; }
    if (g.type === 'seat') { if (seatOccupiedBy(g.seat, this, this.cast)) { this.state = 'idle'; return; } this.state = 'sit'; this.seat = g.seat; g.seat.taken = this; }
    else if (g.type === 'gone') { this.state = 'gone'; this.show(false); }
    else { this.state = 'idle'; if (g.knot) this.joinKnot(g.knot); if (g.type === 'wander') this.wait = 8 + this.r() * 26; }
  }

  // ---- movement along the route
  follow(dt, C) {
    const P = this.path; if (!P || this.pi >= P.length) { this.arrive(); return; }
    const t = P[this.pi], last = this.pi === P.length - 1;
    let dx = t.x - this.pos.x, dz = t.z - this.pos.z; const dist = Math.hypot(dx, dz);
    if (dist < (last ? 0.16 : 0.55)) { this.segFrom = t; this.pi++; if (this.pi >= P.length) this.arrive(); return; }
    dx /= dist; dz /= dist;
    let sp = this.speed * (last ? clamp(dist / 0.9, 0.4, 1) : 1);
    if (this.ghost > 0) this.ghost -= dt;
    if (this.active && !(this.ghost > 0) && !this.gradWalk) {   // JAP-112: a graduate walking to the dais is not steered off by anyone
      const av = this.cast.avoid(this, dx, dz);
      dx += av.x; dz += av.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; sp *= av.slow;
    }
    const k = this.active ? 6 : 30;
    this.vel.x = damp(this.vel.x, dx * sp, k, dt); this.vel.z = damp(this.vel.z, dz * sp, k, dt);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    // a parade route or a ceremony ground in use: anyone not in it keeps to its edge instead of crossing it
    if (CORDONS.length && !(this.script || this.held || this.gradHeld || this.graduating || this.gradWalk || this.pinned || this.keepDoing || this.inEvent || this._cerMarch || this.state === 'drill')) {
      for (const c of CORDONS) {
        let on = false; try { on = c.on(); } catch (e) { on = false; }
        if (!on || this.pos.x <= c.x0 || this.pos.x >= c.x1 || this.pos.z <= c.z0 || this.pos.z >= c.z1) continue;
        // step off it at a brisk walk, never faster (a shove of metres a frame reads as a sprint)
        const ex = [this.pos.x - c.x0, c.x1 - this.pos.x, this.pos.z - c.z0, c.z1 - this.pos.z], m = Math.min(...ex), st = Math.min(m + 0.05, 1.5 * dt);
        if (m === ex[0]) this.pos.x -= st; else if (m === ex[1]) this.pos.x += st; else if (m === ex[2]) this.pos.z -= st; else this.pos.z += st;
      }
    }
    // height: on the floor when someone can see; along the segment otherwise
    const f = this.segFrom, segL = Math.hypot(t.x - f.x, t.z - f.z) || 1, u = clamp(1 - dist / segL, 0, 1), yLine = lerp(f.y, t.y, u);
    if (this.active) {
      const gy = this.cast.phys.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.36, 0);
      this.pos.y = gy > -1e8 && gy > this.pos.y - 0.9 ? damp(this.pos.y, gy, 16, dt) : damp(this.pos.y, yLine, 6, dt);
    } else this.pos.y = yLine;
    const vs = Math.hypot(this.vel.x, this.vel.z);
    if (vs > 0.08) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 7, dt);
    // stuck: no progress toward the waypoint for a while
    // (crawling counts: someone standing in a doorway can hold a walker to a few centimetres a second)
    if (dist > this.lastD - this.speed * dt * 0.3) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    this.lastD = dist;
    if (this.stuck > 1.6 && !(this.ghost > 0)) this.ghost = 2.5;   // first, squeeze past whoever is in the way
    if (this.stuck > (this.onScreen ? 7 : 1.5)) { this.pos.x = t.x; this.pos.z = t.z; this.pos.y = t.y; this.stuck = 0; }
    this.insideT -= dt; if (this.insideT < 0) { this.insideT = 0.4; this.where(); }
  }

  tick(dt, C) {
    const ctx = this.ctx;
    ctx.sit = 0; ctx.seatTop = null; ctx.desk = false; ctx.write = 0; ctx.talk = 0; ctx.mouth = 0; ctx.look = null; ctx.wave = 0; ctx.point = 0; ctx.clap = 0; ctx.hand = 0;
    if (this.state === 'gone') return;
    if (this.cheer) ctx[this.cheer] = 1;   // a crowd cheering a parade
    if (this.handUp > 0) { this.handUp = Math.max(0, this.handUp - dt); ctx.hand = 1; } // a hand up for a question
    // a salute returned: anyone in uniform (cadets, officers, guards, sailors) snaps one back; a civilian nods and lifts a hand
    if (this.saluteT > 0) {
      this.saluteT = Math.max(0, this.saluteT - dt);
      const svc = this.college || this.acad || this.naval || this.uniformed || /cadet|midship|officer|guard|sentry|sergeant|captain|major|colonel|general|admiral|commodore|lieutenant|commander|brigadier|soldier|sailor|marine|airman/i.test((this.title || '') + ' ' + (this.call || '') + ' ' + (this.role || ''));
      const lag = this.saluteLag ?? (this.saluteLag = 0.15 + ((this.seed || 0) % 7) * 0.06);   // not all at once: each in their own moment
      if (this.saluteT < (this.saluteT0 ?? 2.2) - lag) { if (svc) ctx.salute = this.saluteT > 0.35 ? 1 : 0; else ctx.wave = this.saluteT > 0.8 ? 0.6 : 0; }
      const P = C?.G?.player?.body?.pos || this._G?.player?.body?.pos;
      if (P && this.state !== 'walk' && this.state !== 'drill' && this.state !== 'sit') { const want = Math.atan2(P.x - this.pos.x, P.z - this.pos.z); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 5); }
    } else if (this.saluteLag != null) { this.saluteLag = null; ctx.salute = 0; }
    if (seatTick(this, dt, approach, seatOccupiedBy)) { /* rising and clearing the previous chair come before the scheduled route */ }
    else if (this.state === 'walk') this.follow(dt, C);
    else if (this.state === 'drill') {
      // moved by its squad (in step, in its file), not by a path: the stride is taken from the ground actually covered,
      // so a marching, running or wheeling squad walks, and nobody glides
      const px = this.pos.x, pz = this.pos.z;
      if (this.drill) this.drill(this, dt);
      if (dt > 0) { const vx = (this.pos.x - px) / dt, vz = (this.pos.z - pz) / dt, k = Math.min(1, dt * 10);
        if (Math.hypot(vx, vz) < 12) { this.vel.x += (vx - this.vel.x) * k; this.vel.z += (vz - this.vel.z) * k; } }
    }   // moved by its squad on the square (in step, in its file), not by a path
    else {
      this.vel.x = damp(this.vel.x, 0, 10, dt); this.vel.z = damp(this.vel.z, 0, 10, dt);
      if (this.state === 'sit' && this.seat) {
        const s = this.seat;
        this.pos.x = damp(this.pos.x, s.x, 8, dt); this.pos.z = damp(this.pos.z, s.z, 8, dt); this.pos.y = damp(this.pos.y, s.foot ?? s.y - 0.46, 8, dt);   // (a seat may say where the floor is: a child's chair is low)
        this.yaw = dampAngle(this.yaw, s.yaw, 6, dt);
        ctx.sit = 1; ctx.seatTop = s.y; ctx.desk = s.kind === 'desk' || s.kind === 'cab' || s.kind === 'lecture';
        if (s.kind === 'desk' || s.kind === 'lecture') { this.writeT -= dt; if (this.writeT < 0) { this.writing = this.writing ? 0 : 1; this.writeT = this.writing ? 4 + this.r() * 10 : 6 + this.r() * 16; } ctx.write = this.writing; }
      } else if (this.state === 'idle') {
        const g = this.goal;
        if (this.knot) { const k = this.knot; this.yaw = dampAngle(this.yaw, Math.atan2(k.x - this.pos.x, k.z - this.pos.z), 4, dt); }
        else if (g && g.yaw != null) this.yaw = dampAngle(this.yaw, g.yaw, 3, dt);
        if (g && g.type === 'wander' && !this.held) { this.wait -= dt; if (this.wait <= 0) this.cast.reWander(this); }
      }
    }
    // conversation in a knot
    if (this.knot && this.state === 'idle') {
      const k = this.knot;
      if (k.speaker === this) { ctx.talk = 1; this.mouthT += dt; ctx.mouth = Math.max(0, Math.sin(this.mouthT * 13) * Math.sin(this.mouthT * 3.7 + 1)) * 0.8; }
      else if (k.speaker && k.speaker.shown) { ctx.look = this.lookV.copy(k.speaker.head); }
    }
    // on the air: the panel at the news desk looks at whoever has the floor, and whoever has it moves their mouth
    if (this.lookAt) ctx.look = this.lookV.copy(this.lookAt);   // JAP-60: a floor speaker turns toward the Chair
    if (this.onAir) {
      const a = this.onAir; if (a.look) ctx.look = this.lookV.copy(a.look); else if (a.lens) ctx.look = this.lookV.copy(C.camPos);
      if (a.talk > 0) { a.talk -= dt; ctx.talk = 1; this.mouthT += dt; ctx.mouth = Math.max(0, Math.sin(this.mouthT * 12) * Math.sin(this.mouthT * 3.1)) * 0.85; }
    }
    // the room hears you: heads come round, those standing turn to you, and some applaud at the end
    if (this.listenT > 0) {
      this.listenT -= dt; ctx.look = this.lookV.copy(C.playerHead);
      if (this.state === 'idle') this.yaw = dampAngle(this.yaw, Math.atan2(C.playerHead.x - this.pos.x, C.playerHead.z - this.pos.z), 3, dt);
      if (this.clapT > 0) { this.clapT -= dt; ctx.clap = 1; }
    }
    // the player draws the eye
    if (this.talkPlayer > 0 || this.held) {
      this.talkPlayer = Math.max(0, this.talkPlayer - dt); ctx.look = this.lookV.copy(C.playerHead); ctx.talk = this.talkPlayer > 0.4 ? 1 : 0;
      this.mouthT += dt; ctx.mouth = ctx.talk ? Math.max(0, Math.sin(this.mouthT * 12) * Math.sin(this.mouthT * 3.1)) * 0.85 : 0;
      if (this.state === 'idle') this.yaw = dampAngle(this.yaw, Math.atan2(C.playerPos.x - this.pos.x, C.playerPos.z - this.pos.z), 5, dt);
    } else if (this.dist < 5 && this.state !== 'walk' && !this.onAir) {   // on the air they look at each other and the lens, not at you
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), px = C.playerPos.x - this.pos.x, pz = C.playerPos.z - this.pos.z, pl = Math.hypot(px, pz) || 1;
      if ((fx * px + fz * pz) / pl > -0.1 && (this.dist < 2.6 || C.playerSpeed > 0.4)) ctx.look = this.lookV.copy(C.playerHead);
    }
    if (this.rig) this.rig.mesh.rotation.y = this.yaw;
  }
}

// ------------------------------------------------------------------ the House, seated
class HouseCrowd {
  constructor(scene, cap, parties) {
    this.seats = cap.seats.house.slice().sort((a, b) => a.ang - b.ang || a.row - b.row);
    const n = this.seats.length, byParty = [];
    // west to east as the Speaker sees it: Federalists, the Second Order in the middle, the Commonwealth
    const fed = parties.FED ?? 80, own = parties.OWN ?? 19;
    this.seats.forEach((s, i) => { s.party = i < fed ? 'FED' : i < fed + own ? 'OWN' : 'COM'; byParty.push(s.party); });
    this.meshes = []; this.slots = [];
    const mat = characterMaterial();
    const variants = {};
    for (const party of ['FED', 'OWN', 'COM']) {
      variants[party] = [];
      for (let v = 0; v < 3; v++) {
        const seed = hashStr(party + v) % 100000;
        const look = randomLook(seed, { fem: v === 1 });
        const g = bakeSeated(look, seed, PARTY_TIE[party]);
        const list = this.seats.filter((s, i) => s.party === party && (hashStr(s.id || ('h' + i)) % 3) === v);
        const im = new THREE.InstancedMesh(g, mat, Math.max(1, list.length));
        im.castShadow = false; im.receiveShadow = true; im.userData.zone = 'in'; im.userData.rooms = ['floor'];
        im.count = list.length;
        list.forEach((s, j) => { this.slots.push({ im, j, s }); _q.setFromAxisAngle(UP, s.yaw); im.setMatrixAt(j, _m4.compose(_v.set(s.x, s.y - 0.46, s.z), _q, _s3.set(1, 1, 1))); });
        im.computeBoundingSphere();
        scene.add(im); this.meshes.push(im);
      }
    }
    for (const sl of this.slots) { const s = sl.s; const h = hashStr(String(s.id)); sl.arrive = (h % 997) / 997; sl.stay = ((h >> 3) % 991) / 991; }
    this.lastKey = '';
  }
  // fill: share of the House present; reserved seats are left to named members
  update(minute) {
    const h = minute / 60;
    let fill = 0;
    if (h >= 9 && h < 16.3) fill = 0.34;
    else if (h >= 16.3 && h < 16.9) fill = lerp(0.34, 0.97, (h - 16.3) / 0.6);
    else if (h >= 16.9 && h < 17.75) fill = 0.97;
    else if (h >= 17.75 && h < 18.4) fill = lerp(0.97, 0.12, (h - 17.75) / 0.65);
    else if (h >= 18.4 && h < 19.5) fill = 0.12;
    const key = Math.round(fill * 60) + '|' + this.seats.filter(s => s.taken).length;
    if (key === this.lastKey) return; this.lastKey = key;
    for (const sl of this.slots) {
      const s = sl.s, on = !s.taken && !s.res && sl.arrive < fill;
      if (on) { _q.setFromAxisAngle(UP, s.yaw); _m4.compose(_v.set(s.x, s.y - 0.46, s.z), _q, _s3.set(1, 1, 1)); }
      else _m4.makeScale(0, 0, 0);
      sl.im.setMatrixAt(sl.j, _m4);
    }
    for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
  }
}

// pose a crowd figure in a seat and freeze it into plain geometry
function bakeSeated(look, seed, tie) {
  const rig = buildCharacter(look, { detail: 2, seed, tie });
  const anim = new Animator(rig, { seed });
  const ctx = { vel: new THREE.Vector3(), grounded: true, sit: 1, seatTop: 0.46, desk: true, ground: () => 0 };
  for (let i = 0; i < 90; i++) anim.update(1 / 30, ctx);
  rig.mesh.updateMatrixWorld(true);
  const src = rig.mesh.geometry, pos = src.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); rig.mesh.applyBoneTransform(i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  for (const k of ['color', 'aRough', 'aStr']) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------ the cast
export class Cast {
  constructor({ scene, phys, B, cap, seed, nav, wet = false }) {
    this.scene = scene; this.phys = phys; this.B = B; this.cap = cap; this.seed = seed; this.wet = wet;
    this.nav = nav || new Nav(B, phys);
    this.list = []; this.byId = new Map(); this.knots = [];
    this.lvl1 = []; this.lvl0 = []; this.budget = 0; this.lastMin = -1;
    this.grid = new Map(); this.barkCool = 0; this.minute = seed.clock.minute;
    this.exits = ['plE', 'plNE', 'plSE'].map(id => B.nodes.get(id)).filter(Boolean);
    this.roster();
    this.crowd = cap.seats.house?.length ? new HouseCrowd(scene, cap, seed.seats?.by || {}) : null;
    this.crowd?.update(((this.minute % 1440) + 1440) % 1440);
  }
  // build the people a camera at p would see first (boot), yielding now and then
  async prebuild(p, inside, maxN = 70, yieldFn = null) {
    const near = this.list.filter(n => n.state !== 'gone' && n.inside === inside).sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p)).slice(0, maxN);
    let t0 = performance.now();
    for (const n of near) { n.ensureRig(); if (yieldFn && performance.now() - t0 > 40) { await yieldFn(); t0 = performance.now(); } }
  }

  // ---- who is in the building, and where they belong
  roster() {
    const S = this.seed, cap = this.cap, seats = cap.seats, R = rng(5410);
    // JAP-68: the justices of the High Court wear their ceremonial robes
    const robeJustice = (d) => { const r = `${d.p?.role || ''} ${d.title || ''}`; if (Array.isArray(d.look) && /Justice/.test(r) && !/Marshal/.test(r)) d.look = judicialRobeLook(d.look, /Chief/.test(r), 1 + ((Number(d.id) || 0) % 3)); };
    const add = (d) => { robeJustice(d); if (d.look && d.name) fitLook(d.look, d.name); const n = new NPC(this, d); this.list.push(n); if (d.id != null) this.byId.set(d.id, n); return n; };
    const knot = (x, y, z) => { const k = { x, y, z, members: new Set(), speaker: null, t: 0 }; this.knots.push(k); return k; };
    const knotSpot = (k, i, n) => { const a = (i / Math.max(1, n)) * Math.PI * 2 + (k.x * 0.37 % 1), rr = n <= 2 ? 0.6 : 0.72; const x = k.x + Math.sin(a) * rr, z = k.z + Math.cos(a) * rr; return { type: 'spot', key: 'k' + this.knots.indexOf(k) + ':' + i, x, y: k.y, z, yaw: Math.atan2(k.x - x, k.z - z), knot: k }; };
    const seatGoal = (s) => (s ? { type: 'seat', key: 'seat:' + (s.id || (s.x.toFixed(1) + ',' + s.z.toFixed(1))), seat: s } : null);
    const spotGoal = (x, y, z, yaw, key) => ({ type: 'spot', key: key || ('spot:' + x.toFixed(1) + ',' + z.toFixed(1)), x, y, z, yaw });
    const free = (list, pred) => (list || []).find(s => !s.res && (!pred || pred(s)));
    const reserve = (s) => { if (s) s.res = true; return s; };

    // knots by room (the steps have a wet set under the portico and a dry set on the plaza)
    const K = {
      corridor: [[17.4, Y, -3.3], [18.2, Y, 3.3], [28.2, Y, -3.3], [31, Y, 3.2]],
      exec: [[-31.6, Y, -7.6], [-31.6, Y, 7.6]],
      engine: [[-19.6, YB, -18.4]],
      district: [[975, 0.15, -17]],
      committee: [[29.8, Y, -14.2]],
      press: [[31.6, Y, 21.6]],
      wet: [[36.2, Y, -12], [36.2, Y, -6.8], [36.2, Y, 6.8], [36.2, Y, 12], [39.6, Y, -10.4], [39.6, Y, -5.2], [39.6, Y, 5.2], [39.6, Y, 10.4], [37.9, Y, -3.4]],
      dry: [[55.5, 0.15, -6], [55.5, 0.15, 6], [58, 0.15, -13], [58, 0.15, 13], [61.5, 0.15, -3.2], [61.5, 0.15, 3.2], [64, 0.15, -9.5], [64, 0.15, 9.5], [38.6, Y, -9]],
    };
    const knots = {}; for (const [k, list] of Object.entries(K)) knots[k] = list.map(([x, y, z]) => knot(x, y, z));
    const fill = {}; const nextKnot = (room, cap2 = 4) => { const L = knots[room]; if (!L?.length) return null; fill[room] = fill[room] || 0; const k = L[fill[room] % L.length]; fill[room]++; return k; };

    const people = S.people.filter(p => !ABSENT.has(p.room) && p.look);
    const roleOf = (p) => {
      const r = p.role || '';
      if (p.kind === 'member') return 'member';
      if (p.kind === 'press') return 'press';
      if (p.kind === 'envoy') return 'envoy';
      if (/Speaker of the House/.test(r)) return 'speaker';
      if (/Justice/.test(r)) return 'justice';
      if (/Marshal/.test(r)) return 'marshal';
      if (p.room === 'senate') return 'senator';
      if (p.room === 'exec') return 'cabinet';
      if (p.room === 'steps') return 'public';
      return 'civ';
    };
    // the House seats for the vote: named members take seats in their party's section
    const houseSeat = (party) => { const list = seats.house || []; const own = list.filter(s => s.party === party && !s.res); const s = own[Math.floor(R() * own.length)] || list.find(s2 => !s2.res); return reserve(s); };
    // the crowd assigns sections later; mark parties now so members can pick theirs
    { const by = S.seats?.by || {}; const sorted = (seats.house || []).slice().sort((a, b) => a.ang - b.ang || a.row - b.row); const fed = by.FED ?? 80, own = by.OWN ?? 19; sorted.forEach((s, i) => { s.party = i < fed ? 'FED' : i < fed + own ? 'OWN' : 'COM'; }); }
    const galleryBench = (i) => { const fl = this.B.rooms.find(r => r.key === 'floor'); const west = i % 2 === 0; const z = 36 + 3 * (Math.floor(i / 2) % 8) + (i % 4 < 2 ? -0.45 : 0.45); return { type: 'seat', key: 'gal:' + i, seat: { x: west ? fl.x0 + 1.6 : fl.x1 - 1.6, y: Y + 0.46, z, yaw: west ? Math.PI / 2 : -Math.PI / 2, kind: 'bench', room: 'floor', id: 'gal' + i } }; };

    let gal = 0;
    for (const p of people) {
      const role = roleOf(p);
      const d = { id: p.id, p, name: p.name, role, look: p.look, gait: p.gait ?? 0.5, seed: (p.id * 7919) % 100003, tie: PARTY_TIE[p.party] ?? 0x2a2d33, party: p.party, x: 0, y: Y, z: 0 };
      if ((role === 'member' || role === 'senator' || role === 'speaker') && p.state) d.pin = pinFor(p.state, role === 'senator' ? 0 : p.dist);
      if (role === 'public' || role === 'press') d.tie = [0x3a2a2a, 0x2a3a4a, 0x4a3a2a, 0x22262c][p.id % 4];
      // an envoy is one of their own people: their face as the save has it, in their own country's dress
      const rk = role === 'envoy' ? realmOf(p) : null;
      if (rk) { d.look = dressFor(rk, p.look, d.seed); d.tie = PEOPLES[rk].dress.tie; d.title = `Envoy of ${NAME[rk]}`; }
      const n = add(d);
      if (rk) n.realm = rk;
      let home = null;
      const room = p.room;
      if (role === 'senator') home = seatGoal(reserve(free(seats.senate)));
      else if (role === 'justice') { const b = seats.court || []; const s = /Chief/.test(p.role) ? b[Math.floor(b.length / 2)] : free(b, s2 => s2 !== b[Math.floor(b.length / 2)]); home = seatGoal(reserve(s)); }
      else if (role === 'marshal') home = spotGoal(-19.2, Y, -34.4, Math.PI * 0.85);
      else if (role === 'speaker' && cap.speakerSeat) home = seatGoal(reserve(cap.speakerSeat));
      else if (room === 'press' && role === 'press') home = seatGoal(reserve(free(seats.press)));
      else if (room === 'committee' && role !== 'press') home = seatGoal(reserve(free(seats.committee)));
      else if (room === 'cloak') home = seatGoal(reserve(free(seats.cloak)));
      else if (role === 'cabinet') { const k = nextKnot('corridor'); home = k ? knotSpot(k, k.members.size + [...this.list].filter(m => m.homeGoal?.knot === k).length, 4) : null; }   // waiting on the head of state in the corridor, not sitting on the office sofas all day
      if (!home || (home.type === 'seat' && !home.seat)) {
        const kroom = room === 'steps' ? (this.wetNow() ? 'wet' : 'dry') : (knots[room] ? room : 'corridor');
        const k = nextKnot(kroom);
        home = knotSpot(k, k.members.size + [...this.list].filter(m => m.homeGoal?.knot === k).length, 4);
      }
      n.homeGoal = home;
      if (role === 'public') { const kd = nextKnot('dry'), kw = nextKnot('wet'); n.dryGoal = knotSpot(kd, this.list.filter(m => m.dryGoal?.knot === kd).length, 4); n.wetGoal = knotSpot(kw, this.list.filter(m => m.wetGoal?.knot === kw).length, 4); n.homeGoal = this.wetNow() ? n.wetGoal : n.dryGoal; }
      if (role === 'member') { n.voteGoal = seatGoal(houseSeat(p.party)); n.afterGoal = seatGoal(reserve(free(p.party === 'OWN' ? seats.caucus : seats.cloak))); }
      if (role === 'press') n.voteGoal = galleryBench(gal++);
    }
    // nobody is a nobody: anyone who appears has a name, a town, something they want and something they fear,
    // and a mind of their own from the moment they exist
    const GOALS = ['to see the children through school', 'to keep the shop open another year', 'to be thought well of at home', 'to get the roof mended before winter', 'to be promoted before the session ends', 'to pay off the note on the house', 'to see the river road rebuilt', 'to leave something with their name on it'];
    const FEARS = ['the rent going up again', 'being let go without a word', 'the river coming higher next time', 'a letter from the bank', 'growing old in the same room', 'being forgotten by their own street', 'the frost coming early', 'saying the wrong thing to the wrong person'];
    const towns = (S.states || []).map((x) => x.n).filter(Boolean), NPn = S.namePool || {}, fN = NPn.first || ['Anna', 'Pieter'], lN = freeLast(NPn.last || ['Visser', 'Kelly'], S);
    const person = (id, role, look, where, says) => {
      const rr = rng('who:' + id), name = firstFor(fN, Array.isArray(look) ? look[6] : look?.fem, rr.pick) + ' ' + rr.pick(lN), town = where || rr.pick(towns.length ? towns : ['the capital']);
      const goal = rr.pick(GOALS), fear = rr.pick(FEARS);
      return { id, kind: 'civ', name, role, state: town, look, party: 'IND', pos: [Math.round((rr() - 0.5) * 80), Math.round((rr() - 0.5) * 80), Math.round((rr() - 0.5) * 80), Math.round((rr() - 0.5) * 80)], rel: [Math.round(rr() * 30), 30, 0, 0],
        traits: { ambition: Math.round(25 + rr() * 60), conviction: Math.round(25 + rr() * 60), loyalty: Math.round(25 + rr() * 60), temper: Math.round(25 + rr() * 60) },
        goal: { k: 'own', t: goal }, fear: { k: 'own', t: fear },
        lines: { town, say: says || `${rr.pick(['I do not ask much, sir.', 'People are counting on this building, sir.', 'We get on, sir. We always have.', 'Somebody has to say it plainly, sir.'])}`, thought: `I am here ${goal}. What keeps me awake is ${fear}.`, hope: `That I manage ${goal.replace(/^to /, 'to ')} and ${fear} stays a fear.`, bio: `${name}, ${role.toLowerCase()}, from ${town}.` } };
    };
    this.person = person;
    // the rest of the press corps, waiting on a briefing
    const NP = S.namePool || {}, first = NP.first || ['Anna', 'Pieter'], lastN = freeLast(NP.last || ['Visser', 'Kelly'], S);
    for (let i = 0; i < 10; i++) {
      const rr = rng(3100 + i * 7), look = randomLook(3100 + i * 7);
      const pr = person('reporter:' + i, 'Reporter', look, null, 'A word for the late edition, sir?');
      const n = add({ id: 'reporter:' + i, p: pr, name: pr.name, role: 'press', look, gait: 0.5, seed: 3100 + i, tie: [0x3a2a2a, 0x2a3a4a, 0x4a3a2a][i % 3], party: 'IND', x: 20, y: Y, z: 10 });
      const st = free(seats.press); n.homeGoal = st ? seatGoal(reserve(st)) : knotSpot(nextKnot('press'), i, 4); n.voteGoal = galleryBench(gal++);
    }
    // your staff at their desks in the anteroom
    (S.staff || []).forEach((st, i) => {
      const look = randomLook(hashStr(st.name) % 100000, { suit: [0x23262b, 0x2e3a4a, 0x1d2330, 0x3a3f47, 0x2f2a3a, 0x21262e][i % 6] });
      const n = add({ id: 'staff:' + st.k, name: st.name, role: 'staff', kind: 'staff', look, gait: 0.5, seed: 900 + i * 37, tie: 0x6b3fa0, party: 'OWN', x: -39, y: Y, z: -18, staff: st });
      n.staff = st; n.title = st.title; if (!n.p) { n.p = person('staff:' + st.k, st.title, look, null, 'Whatever you can leave to me, leave to me.'); n.p.name = st.name; n.p.lines.bio = `${st.name}, ${st.title}.`; }
      const desk = cap.staffDesks?.[i]; n.homeGoal = desk ? seatGoal(reserve(desk)) : knotSpot(nextKnot('exec'), 0, 3);
    });
    // the Capitol police
    for (const [i, [x, z, yaw, y]] of [[35.6, -2.6, Math.PI / 2, Y], [35.6, 2.6, Math.PI / 2, Y], [7.6, 7.6, -Math.PI * 0.75, Y], [-26.7, -2.9, Math.PI / 2, Y], [-12, -16.4, 0, YB], [55.3, -20.6, Math.PI / 2, 0.15], [55.3, 20.6, Math.PI / 2, 0.15]].entries()) {   // the last two stand by the sentry boxes at the foot of the steps
      const look = randomLook(4400 + i * 13, { suit: 0x161b26, fem: i === 2 }); look[2] = 0xc9d6e6;
      const pg = person('guard:' + i, 'Officer of the Capitol Police', look, null, 'Sir. All quiet on this door.');
      const n = add({ id: 'guard:' + i, p: pg, name: pg.name, title: 'Capitol Police', role: 'guard', look, gait: 0.6, seed: 4400 + i, tie: 0x0d0d10, party: 'IND', x, y, z, yaw });
      n.homeGoal = spotGoal(x, y, z, yaw, 'guard' + i); n.dayWatch = i % 2 === 0;   // the day watch goes home at ten; the long watch stands the night
    }
    // pages and staffers on errands inside; visitors outside when it is dry
    const inside = ['rot', 'rotE', 'rotW', 'rotN', 'rotS', 'cor1', 'cor3', 'wh1', 'wh2', 'nh1', 'xc', 'xcE', 'xcW', 'sh1', 'gN', 'por'].filter(id => this.B.nodes.has(id));
    const outside = ['pl', 'plN', 'plS', 'poolN', 'poolS', 'plNE', 'plSE', 'st1', 'st1n', 'st1s'].filter(id => this.B.nodes.has(id));
    const esop = ['esW', 'esM', 'esE', 'esElm', 'esW2', 'esM2', 'esE2', 'elm1', 'elm2', 'wharf'].filter(id => this.B.nodes.has(id));
    this.wanderSets = { in: inside, out: outside, esopus: esop };
    // Esopus: every neighbour has a trade, a shop or a hall they work in, hours, a house on Elm Street and an evening
    const PL = this.B.places || { shops: [], homes: [] };
    const TRADE = { bakery: ['Baker', 5.5, 14], cafe: ['Keeps the café', 7, 19], barber: ['Barber', 9, 18], apothecary: ['Apothecary', 8.5, 18], tailor: ['Tailor and cutter', 9, 18], iron: ['Ironmonger', 8, 17.5], courier: ['Printer at the Courier', 7, 16], hotel: ['Desk clerk at the hotel', 7, 19], grocer: ['Grocer', 7, 18], chandlery: ['Chandler', 8, 17], market: ['Stallholder on Market Row', 6, 14], wharf: ['Weighman at the Grain Exchange', 6, 15], parish: ['Sexton of the parish', 7, 17], union: ['Organiser for Local 7', 9, 18], campaign: ['Volunteer at the campaign office', 9, 19], counter: ['Clerk at your district counter', 8.5, 17], townhall: ['Clerk of the town', 8.5, 17], shop: ['Shop assistant', 8, 18] };
    const nT = esop.length ? Math.max(10, Math.min(18, PL.shops.length)) : 0;
    const cafe = PL.shops.find((x) => x.kind === 'cafe'), wharfN = this.B.nodes.get('wharf'), parish = PL.shops.find((x) => x.kind === 'parish');
    // the places people like to be: each has its regulars, who gather there in a ring and talk
    const outsideOf = (sh, dx = 0, dz = 0) => { const q = sh && this.B.nodes.get(String(sh.p).replace(/:p$/, ':o')); return q ? { x: q.x + dx, y: q.y, z: q.z + dz } : null; };
    const union = PL.shops.find((x) => x.kind === 'union'), sq = this.B.nodes.get('esM');
    const HANG = [[wharfN && { x: wharfN.x + 2, y: wharfN.y, z: wharfN.z }, 'at the wharf rail with the regulars, watching the river'],
      [outsideOf(cafe, 2.2, cafe?.side < 0 ? 1.6 : -1.6), 'outside the café with the usual crowd'],
      [outsideOf(parish, -2, parish?.side < 0 ? 1.8 : -1.8), 'on the parish steps, talking'],
      [outsideOf(union, 2.5, union?.side < 0 ? 1.8 : -1.8), 'on the Union Hall corner, arguing about wages'],
      [sq && { x: sq.x + 3, y: sq.y, z: sq.z + 4 }, 'in the square with friends']].filter((h) => h[0]).map(([p0, what]) => ({ k: knot(p0.x, p0.y, p0.z), what, n: 0 }));
    this.hangouts = HANG; this.hangSpot = (hg, idx) => ({ ...knotSpot(hg.k, idx % 6, 6), key: 'hang:' + HANG.indexOf(hg) + ':' + (idx % 6) });
    for (let i = 0; i < nT; i++) {
      const look = streetLook(randomLook(9100 + i * 29), 9100 + i * 29), nd = this.B.nodes.get(esop[i % esop.length]);
      const sh = PL.shops[i % Math.max(1, PL.shops.length)], hm = PL.homes[i % Math.max(1, PL.homes.length)];
      const [trade, start, end] = TRADE[sh?.kind] || TRADE.shop;
      const pt = person('town:' + i, `${trade}, Esopus`, look, 'Esopus', 'The water came up to the second step, sir.');
      const n = add({ id: 'town:' + i, p: pt, name: pt.name, title: sh ? `${trade} · ${sh.name}` : 'Your neighbour in Esopus', role: sh && hm ? 'worker' : 'town', look, gait: 0.48 + (i % 3) * 0.05, seed: 9100 + i, tie: [0x3a2a2a, 0x2a3a4a, 0x4a3a2a][i % 3], party: 'IND', x: nd.x + (i % 3) - 1, y: nd.y, z: nd.z });
      n.wset = 'esopus';
      if (sh && hm) {
        const st = start + ((i * 7) % 3) * 0.25, en = end + ((i * 5) % 3) * 0.25;
        const homeIn = { ...hm.parlour, x: hm.parlour.x + ((i % 3) - 1) * 0.7 }, enter = { x: homeIn.x, y: homeIn.y, z: homeIn.z };
        const workAt = PL.shops.filter((x) => x === sh).length ? { ...sh.work, x: sh.work.x + ((Math.floor(i / PL.shops.length)) * 1.2) } : sh.work;
        const hg = HANG.length ? HANG[(i * 7 + 3) % HANG.length] : null, hk = hg ? hg.n++ : 0;
        const eveHang = hg ? { ...knotSpot(hg.k, hk % 6, 6), what: hg.what } : null;
        const eve = eveHang ? eveHang : i % 3 === 0 && wharfN ? { x: wharfN.x + (i % 4), y: wharfN.y, z: wharfN.z + ((i % 5) - 2), what: 'at the wharf, watching the river' } : i % 3 === 1 && cafe ? { ...cafe.seat, what: 'at the café after work' } : parish ? { ...parish.seat, what: 'at the parish for the evening office' } : null;
        // the shop's doorstep, and the other shops a day's errands go to
        const oN = this.B.nodes.get(String(sh.p).replace(/:p$/, ':o')), others = PL.shops.filter((x) => x !== sh && x.kind !== 'parish');
        const step = oN ? { type: 'spot', key: 'step:' + i, x: oN.x + ((i % 3) - 1) * 0.6, y: oN.y, z: oN.z, yaw: sh.side < 0 ? 0 : Math.PI } : null;
        const errands = [0, 1, 2].map((k) => others[(i * 3 + k * 5) % Math.max(1, others.length)]).filter(Boolean).map((x, k) => { const q = this.B.nodes.get(String(x.p).replace(/:p$/, ':o')); return q ? { g: { type: 'spot', key: 'errand:' + i + ':' + k, x: q.x + (k - 1) * 0.5, y: q.y, z: q.z, yaw: x.side < 0 ? Math.PI : 0 }, to: x.name } : null; }).filter(Boolean);
        n.job = { trade, place: sh.name, kind: sh.kind, start: st, end: en, step, errands, hmI: hm.i, home: `the ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][hm.i] || 'last'} house on Elm Street`,
          g: { work: { type: 'spot', key: 'work:' + i, ...workAt, enter }, lunch: cafe && sh !== cafe ? { type: 'spot', key: 'lunch:' + i, ...cafe.seat, x: cafe.seat.x + (i % 3) * 0.8, enter } : null,
            eve: eve ? { type: 'spot', key: 'eve:' + i, x: eve.x, y: eve.y, z: eve.z, yaw: eve.yaw ?? 0, enter, knot: eve.knot } : null, home: { type: 'spot', key: 'home:' + i, ...homeIn, enter }, bed: { type: 'gone', key: 'bed:' + i, exit: { x: hm.bed.x, y: hm.bed.y, z: hm.bed.z }, enter } }, eveWhat: eve?.what || 'at home' };
        const fmt = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
        // the first person on a shop's books owns it and keeps it themselves; anyone after is a hand they took on
        const owner = !this.list.some((m) => m !== n && m.job?.place === sh.name && m.job.owner) && !['parish', 'townhall', 'union', 'campaign', 'counter'].includes(sh.kind);
        if (owner) { n.job.owner = true; n.title = `Owns ${sh.name}`; }
        pt.role = owner ? `${trade}, and owns ${sh.name}` : `${trade} at ${sh.name}`; pt.lines = pt.lines || {};
        pt.lines.bio = `${pt.name}, ${owner ? 'owner of ' + sh.name + ', and behind its counter' : trade.toLowerCase() + ' at ' + sh.name} in Esopus, ${fmt(st)} to ${fmt(en)}. Lives in ${n.job.home}. After work: ${n.job.eveWhat}.`;
      }
    }
    for (let i = 0; i < 9; i++) {
      const look = randomLook(7000 + i * 17);
      const nd = this.B.nodes.get(inside[(i * 5) % inside.length]);
      const pp = person('page:' + i, ['Page of the House', 'Staffer', 'Clerk of the House'][i % 3], look, null, 'Sir. I am on an errand for the Clerk.');
      const n = add({ id: 'page:' + i, p: pp, name: pp.name, title: pp.role, role: 'wander', look, gait: 0.5 + (i % 3) * 0.1, seed: 7000 + i, tie: [0x2a2d33, 0x6b3fa0, 0xa45f27, 0x1c5f66][i % 4], party: 'IND', x: nd.x + (i % 2) * 0.6, y: nd.y, z: nd.z });
      n.wset = 'in';
      // a post and the errands that go out from it
      const kind = i % 3, post = ['cor1', 'cor3', 'wh1'].find((k) => this.B.nodes.has(k)) || inside[0];
      const ERR = [['sh1', 'a message for the Secretary of the Senate'], ['xc', 'the day\u2019s papers for the Executive Wing'], ['nh1', 'the Clerk\u2019s copy of the calendar to the North Hall'], ['rot', 'a visitor\u2019s pass to the Rotunda desk'], ['gN', 'the gallery list to the doorkeeper'], ['xcW', 'a member\u2019s note to the cloakroom'], ['wh2', 'the hopper\u2019s new bills to the West Hall'], ['por', 'the post to the portico'], ['rotN', 'the roll for the Sergeant at Arms']].filter(([k]) => this.B.nodes.has(k));
      const mine = ERR.filter((_, j) => (j + i) % 3 !== 0).slice(0, 4), postName = ['the Clerk\u2019s office', 'the Sergeant at Arms\u2019 desk', 'the Speaker\u2019s rooms'][kind];
      const stops = []; for (const e of mine) stops.push([post, `back at ${postName}`], [e[0], `carrying ${e[1]}`]);
      n.job = { trade: pp.role, place: postName, start: 8, end: 19.5, stops };
      pp.lines = pp.lines || {}; pp.lines.bio = `${pp.name}, ${pp.role.toLowerCase()}, posted to ${postName}, 8:00 to 19:30. Runs: ${mine.map((e) => e[1]).join('; ')}.`;
    }
    for (let i = 0; i < 8; i++) {
      const look = randomLook(8100 + i * 23);
      const nd = this.B.nodes.get(outside[(i * 3) % outside.length]);
      const pv = person('visitor:' + i, 'A visitor to the Capitol', look, null, 'Is that \u2014 it is. We came all this way, sir.');
      const n = add({ id: 'visitor:' + i, p: pv, name: pv.name, title: 'Visiting the Capitol', role: 'tourist', look, gait: 0.45, seed: 8100 + i, tie: 0x3a2a2a, party: 'IND', x: nd.x, y: nd.y, z: nd.z });
      n.wset = 'out';
      // a visitor came for a reason, and sees the Capitol in an order
      const STATES = ['Havenport', 'Meriden', 'Zeeland', 'Riverbend', 'Marion', 'Coalport', 'Grantham', 'Vlissingen'], why = ['to see the House vote', 'on a school trip, the teacher counting heads', 'to petition their member about the frost relief', 'for the anniversary of the First Consul', 'to see the Bronze', 'on a honeymoon, of all things', 'to deliver a letter by hand', 'because their grandfather built the dome'][i % 8];
      const TOUR = [['por', 'reading the inscription on the portico'], ['pl', 'on the plaza, taking it in'], ['plN', 'at the north fountain'], ['poolN', 'by the reflecting pool'], ['st1', 'on the East Steps'], ['plS', 'at the south lawn'], ['poolS', 'looking back at the dome from the pool']].filter(([k]) => this.B.nodes.has(k));
      const from = STATES[i % STATES.length];
      n.job = { trade: 'Visitor', place: 'the Capitol grounds', start: 9, end: 18, stops: TOUR.slice(i % 3).concat(TOUR.slice(0, i % 3)) };
      pv.lines = pv.lines || {}; pv.lines.bio = `${pv.name}, visiting from ${from} ${why}. Here 9:00 to 18:00 on a dry day.`; n.title = `Visitor from ${from}`;
    }
    // visitors from abroad, one from each realm, on their own business, and plainly from elsewhere
    { const TOUR = [['por', 'reading the inscription on the portico'], ['pl', 'on the plaza, taking it in'], ['plN', 'at the north fountain'], ['poolN', 'by the reflecting pool'], ['st1', 'on the East Steps'], ['plS', 'at the south lawn'], ['poolS', 'looking back at the dome from the pool']].filter(([k]) => this.B.nodes.has(k));
      Object.keys(VISITORS).forEach((k, i) => {
        const V = VISITORS[k], seed = 8800 + i * 31, who = nameFor(k, rng('abroad:' + k)), look = lookFor(k, seed, { fem: who.fem });
        const nd = this.B.nodes.get(outside[(i * 5 + 2) % outside.length]); if (!nd) return;
        const pv = person('abroad:' + k, `A visitor from ${NAME[k]}`, look, CAPITAL[k], V.say);
        pv.name = who.name; pv.realm = k; pv.bg = `visiting from ${NAME[k]}`;
        const n = add({ id: 'abroad:' + k, p: pv, name: pv.name, title: `Visitor from ${CAPITAL[k]}, ${NAME[k]}`, role: 'tourist', look, gait: 0.45, seed, tie: PEOPLES[k].dress.tie, party: 'IND', x: nd.x, y: nd.y, z: nd.z });
        n.wset = 'out'; n.realm = k; n.visit = { why: V.why };
        n.job = { trade: 'Visitor', place: 'the Capitol grounds', start: 9.5, end: 17.5, stops: TOUR.slice(i % 4).concat(TOUR.slice(0, i % 4)) };
        pv.lines = pv.lines || {}; pv.lines.bio = `${pv.name}, ${PEOPLES[k].one[who.fem ? 1 : 0]} of ${NAME[k]}: ${V.why}. About the Capitol grounds 9:30 to 17:30 on a dry day.`;
      }); }
    // lay out each knot as a ring facing inward, sized to the people who use it
    const byKnot = new Map();
    for (const n of this.list) for (const g of new Set([n.homeGoal, n.dryGoal, n.wetGoal])) if (g?.knot) { if (!byKnot.has(g.knot)) byKnot.set(g.knot, []); byKnot.get(g.knot).push(g); }
    for (const [k, gs] of byKnot) {
      const c = gs.length, rr = c <= 2 ? 0.55 : c <= 4 ? 0.72 : 0.62 + c * 0.06, ph = (k.x * 1.37 + k.z) % 6.28;
      gs.forEach((g, i) => { const a = ph + (i / c) * Math.PI * 2; g.x = k.x + Math.sin(a) * rr; g.z = k.z + Math.cos(a) * rr; g.y = k.y; g.yaw = Math.atan2(k.x - g.x, k.z - g.z); });
    }
    // everyone starts where the hour puts them
    const m = this.minute;
    for (const n of this.list) { const g = this.goalFor(n, m); n.placeAt(g.type === 'wander' ? this.wanderGoal(n, true) : g); }
  }

  wetNow() { return !!this.wet; }
  exitFor(n) { const e = this.exits[(n.seed >>> 0) % Math.max(1, this.exits.length)] || { x: 128, y: 0.15, z: 0 }; return { x: e.x + ((n.seed % 7) - 3) * 0.8, y: e.y, z: e.z + ((n.seed % 5) - 2) * 0.8 }; }
  wanderGoal(n, place = false) {
    // someone with a job goes where it sends them, in order, and says what they are about
    const J = n.job; if (J?.stops?.length) { J.i = ((J.i ?? Math.floor(n.r() * J.stops.length)) + 1) % J.stops.length; const [id, what] = J.stops[J.i], nd = this.B.nodes.get(id); if (nd) { n.doing = what; return { type: 'wander', key: 'w:' + id + ':' + J.i + ':' + Math.floor(n.r() * 1e6), x: nd.x + (n.r() - 0.5) * 1.6, y: nd.y, z: nd.z + (n.r() - 0.5) * 1.6, yaw: n.r() * 6.28 }; } }
    const set = this.wanderSets[n.wset] || this.wanderSets.in, id = set[Math.floor(n.r() * set.length)], nd = this.B.nodes.get(id);
    const g = { type: 'wander', key: 'w:' + id + ':' + Math.floor(n.r() * 1e6), x: nd.x + (n.r() - 0.5) * 2.4, y: nd.y, z: nd.z + (n.r() - 0.5) * 2.4, yaw: n.r() * 6.28 };
    return g;
  }
  reWander(n) { n.setGoal(this.wanderGoal(n)); }

  // ---- the day, by the clock
  goalFor(n, m) {
    const g = this._goalFor(n, m), h = ((m % 1440) + 1440) % 1440 / 60;
    if (g && g.watch) { n.watching = g.watch; if (g.doing) n.doing = g.doing; return g; }   // sent somewhere to watch something (the Ground)
    // what everyone with a fixed post is doing, said plainly
    const R = { member: () => g === n.voteGoal ? 'in the chamber for the vote' : g === n.afterGoal ? 'done for the day, in the cloakroom' : 'at work: the House and their committee', senator: () => 'at work in the Senate', justice: () => 'at work: the Court is sitting', marshal: () => 'at work: keeping the Court', speaker: () => 'at work: in the chair', press: () => g === n.voteGoal ? 'in the gallery for the vote' : 'at work: filing for the late edition', cabinet: () => 'at work in the Executive Wing', civ: () => 'at work at their post', envoy: () => 'here on their government\u2019s business', staff: () => 'at work: your staff, at their desk', public: () => 'waiting to see their member' };
    // (a person placed by a service that says what they are doing itself, such as the academies' cadets and staff, keeps its words)
    if (R[n.role] && !n.keepDoing) n.doing = g?.type === 'gone' ? (h < 12 ? 'not in yet' : 'gone home for the day') : R[n.role]();
    // a League match on in the evening: whoever is off duty may choose to watch it (their own side, more likely)
    n.watching = null;
    const LV = this.leagueLive;
    if (LV && h >= 18 && h < 23 && (g?.type === 'gone' || n.role === 'worker' && /^at home|^watching|with friends|talking|arguing|the river/.test(n.doing || ''))) {
      const st = n.p?.state || this.homeState, fan = st && (st === LV.sa || st === LV.sb), keen = ((n.seed * 7 + 3) % 10) < (fan ? 7 : 2);
      if (keen) { n.watching = LV.key; const inn = n.role === 'worker' && n.job?.g?.eve && (n.seed % 2); n.doing = `watching the League${inn ? ' at the inn' : ' at home'}: ${LV.a} v ${LV.b}`; if (inn) return n.job.g.eve; }
    }
    return g;
  }
  _goalFor(n, m) {
    if (n.script) return n.script;
    { const dd = this.duties?.(n, m); if (dd) return dd; }   // a post with a timetable (duties.js)
    const h = ((m % 1440) + 1440) % 1440 / 60;
    const GONE = { type: 'gone', key: 'gone' };
    const home = n.homeGoal || GONE;
    switch (n.role) {
      case 'member': if (h < 8.5 || h >= 19.5) return GONE; if (h >= 16.6 && h < 17.7 && n.voteGoal?.seat) return n.voteGoal; if (h >= 17.7 && n.afterGoal) return n.afterGoal; return home;
      case 'senator': return h < 8.5 || h >= 18.6 ? GONE : home;
      case 'justice': case 'marshal': return h < 9 || h >= 17.5 ? GONE : home;
      case 'speaker': return h < 9 || h >= 18.2 ? GONE : home;
      case 'press': if (h < 8 || h >= 20.5) return GONE; if (h >= 16.6 && h < 17.7 && n.voteGoal) return n.voteGoal; return home;
      case 'public': if (h < 9 || h >= 18.5) return GONE; return this.wet ? n.wetGoal : n.dryGoal;
      case 'cabinet': case 'envoy': case 'civ': return h < 8 || h >= 20 ? GONE : home;
      case 'staff': return h < 7.75 || h >= 21 ? GONE : home;
      case 'guard': n.doing = n.dayWatch ? 'on the day watch' : 'on the long watch'; return n.dayWatch && (h < 6 || h >= 22) ? GONE : home;
      case 'wander': return h < 8 || h >= 19.5 ? GONE : (n.goal?.type === 'wander' ? n.goal : { type: 'wander', key: 'wander' });
      case 'tourist': return this.wet || h < 9 || h >= 18 ? GONE : (n.goal?.type === 'wander' ? n.goal : { type: 'wander', key: 'wander' });
      case 'town': return n.goal?.type === 'wander' ? n.goal : { type: 'wander', key: 'wander' };
      case 'worker': {
        const J = n.job, G2 = J.g;
        // out of work: the working day goes door to door, asking, and back to the board at the Union Hall
        if (J.out && h >= J.start - 0.35 && h < J.end) {
          if (J.hunt?.length) { const k = Math.floor((h * 60 + (n.seed % 40)) / 40) % J.hunt.length, H = J.hunt[k]; n.doing = H.why; return H.g; }
          n.doing = J.outWhy || 'looking for work'; return J.out;
        }
        if (h >= J.start - 0.35 && h < J.end) {
          n.doing = J.doing || `at work: ${J.trade.toLowerCase()} at ${J.place2 || J.place}`;
          if (G2.lunch && J.end - J.start > 7 && h >= 12.5 && h < 13.1) { n.doing = 'at lunch at the café'; return G2.lunch; }
          // a working day is not one spot: out to sweep the step or take the air, an errand to another shop, then back
          if (h > J.start + 0.5 && h < J.end - 0.5) {
            const slot = Math.floor((h * 60 + (n.seed % 31)) / 30), q = (Math.sin(slot * 12.9898 + n.seed * 78.233) * 43758.5453) % 1, v = q < 0 ? q + 1 : q;
            if (v < 0.11 && J.step) { n.doing = [`sweeping the step outside ${J.place2 || J.place}`, `taking the air outside ${J.place2 || J.place}`, `chalking the board outside ${J.place2 || J.place}`][slot % 3]; return J.step; }
            if (v < 0.2 && J.errands?.length) { const E2 = J.errands[slot % J.errands.length]; n.doing = [`taking a delivery to ${E2.to}`, `on an errand to ${E2.to}`, `settling an account at ${E2.to}`][slot % 3]; return E2.g; }
          }
          return G2.work;
        }
        if (h >= J.end && h < J.end + (G2.eve?.knot ? 2.6 : 1.6) && G2.eve) { n.doing = J.eveWhat; return G2.eve; }
        if (G2.eve?.knot && h >= 7 && h < J.start - 0.4 && (n.seed % 3) === 0) { n.doing = J.eveWhat.replace(/watching the river|talking|arguing about wages|with friends/, 'before work'); return G2.eve; }
        if (h >= 6 && h < 22.5) { n.doing = `at home in ${J.home}`; return G2.home; }
        n.doing = `asleep in ${J.home}`; return G2.bed;
      }
    }
    return home;
  }
  // gameplay can send someone somewhere (null hands them back to the clock)
  summon(n, g) { n.script = g; if (g) n.setGoal(g); else this.lastMin = -1; }
  // someone new for a scene (a delegation); they keep to their script until removed
  spawn(d) {
    let look0 = d.look || randomLook(d.seed ?? 1); if (!d.p && this.person) { d = { ...d, p: this.person(d.id ?? ('spawn:' + (d.seed ?? d.name)), d.title || d.role || 'A caller', look0, null, null) }; if (d.name && !/^(a|an|the)\b/i.test(d.name)) d.p.name = d.name; else d = { ...d, name: d.p.name }; }
    if (d.name) fitLook(look0, d.name);
    { const r = `${d.p?.role || ''} ${d.title || ''}`; if (Array.isArray(look0) && /Justice/.test(r) && !/Marshal/.test(r)) look0 = judicialRobeLook(look0, /Chief/.test(r), 1 + ((d.seed | 0) % 3)); }   // JAP-68
    const n = new NPC(this, { gait: 0.5, tie: 0x2a2d33, ...d, look: look0 });
    n.homeGoal = { type: 'gone', key: 'gone' }; this.list.push(n); if (d.id != null) this.byId.set(d.id, n);
    return n;
  }
  remove(n) {
    const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1);
    if (n.seat) n.seat.taken = null; if (n.knot) n.knot.members.delete(n);
    if (n.rig) { this.scene.remove(n.rig.mesh); n.rig.mesh.traverse((o) => { if (o.isMesh && o !== n.rig.mesh) o.geometry?.dispose?.(); }); for (const g of n.geos) g?.dispose(); }
    for (const L of [this.lvl0, this.lvl1]) { const j = L.indexOf(n); if (j >= 0) L.splice(j, 1); }
    if (n.id != null) this.byId.delete(n.id);
  }
  // a new morning: everyone where the clock says, at once
  resetDay(minute) {
    for (const st of this.B.seats) st.taken = null;
    for (const k of this.knots) { k.members.clear(); k.speaker = null; }
    for (const n of this.list) {
      n.script = null; n.held = null; n.talkPlayer = 0; n.seat = null; n.knot = null; n.path = null;
      const g = this.goalFor(n, minute);
      // Dynamic NPCs can have no scheduled post at this hour. Keep them where they are,
      // just as update() does, and continue placing the rest of the cast.
      if (!g || typeof g !== 'object') {
        const pos = n.pos;
        n.goal = { type: 'spot', key: 'stay:' + (n.id ?? n.seed ?? 'npc'), x: pos?.x ?? 0, y: pos?.y ?? 0, z: pos?.z ?? 0, yaw: n.yaw };
        n.goalKey = n.goal.key;
        if (n.state !== 'gone') n.state = 'idle';
        n.path = null;
        n.vel?.set(0, 0, 0);
        continue;
      }
      if (g.key === 'wander') {
        const w = n.wset ? this.wanderGoal(n) : null;
        n.placeAt(w || { type: 'gone', key: 'gone' });
      }
      else n.placeAt(g);
    }
    this.minute = minute; this.lastMin = Math.floor(minute);
    this.crowd?.update(((minute % 1440) + 1440) % 1440);
  }

  // ---- levels of detail: detail-1 meshes are built a few per frame and kept for the nearest people
  // building a body or a finer level is the costly thing: at most one a frame, and none once this frame has spent 2.5 ms on it,
  // so a crowd coming into view arrives over a few frames instead of stalling one
  mayBuild() { if (this.builds > 0 && (this.builds >= 2 || performance.now() - this.frameT > 2.5)) return false; this.builds++; return true; }
  // the realistic people have arrived (human.js): whoever is near enough now is rebuilt with them at once, and the
  // rest take them when they come close
  realReady() {
    for (const n of this.list) {
      const g0 = n.geos?.[0];
      if (g0 && !g0.userData.real) {
        if (n.lvl === 0 && n.rig) { n.geos[0] = null; n.lvl = -1; this.builds = 0; n.setLevel(0); if (n.geos[0]) g0.dispose(); else { n.geos[0] = g0; n.rig.mesh.geometry = g0; n.lvl = 0; } }
        else { g0.dispose(); n.geos[0] = null; }
      } else if (!g0 && n.rig && n.shown && n.dist < 28 && n.lvl !== 0) {
        this.builds = 0; n.setLevel(0);
      }
    }
  }
  built(n, l) {
    const L = l === 0 ? this.lvl0 : this.lvl1, max = l === 0 ? 84 : 40;
    L.push(n);
    if (L.length > max) { L.sort((a, b) => (a.lvl === l) - (b.lvl === l) || b.dist - a.dist); for (let i = 0; i < L.length && L.length > max; i++) { const o = L[i]; if (o.lvl !== l) { o.dropLevel(l); L.splice(i, 1); i--; } } }
  }

  // ---- steering around other people and you
  avoid(n, dx, dz) {
    const out = this._av || (this._av = { x: 0, z: 0, slow: 1 }); out.x = 0; out.z = 0; out.slow = 1;
    const cx = Math.floor(n.pos.x / 2), cz = Math.floor(n.pos.z / 2);
    const push = (ox, oz, r0, solid) => {
      const rx = n.pos.x - ox, rz = n.pos.z - oz, d = Math.hypot(rx, rz); if (d > r0 || d < 1e-4) return;
      const ahead = (-rx * dx - rz * dz) / d;           // the other is in front of us
      const w = (r0 - d) / r0;
      out.x += rx / d * w * 1.4; out.z += rz / d * w * 1.4;
      if (ahead > 0.3) { out.x += -dz * w * 0.9; out.z += dx * w * 0.9; if (solid && d < 1.0) out.slow = Math.min(out.slow, 0.35 + d * 0.4); }
    };
    for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const cell = this.grid.get(ix * 4099 + iz); if (!cell) continue;
      for (const o of cell) if (o !== n && Math.abs(o.pos.y - n.pos.y) < 1.2) push(o.pos.x, o.pos.z, 1.15, o.state !== 'walk');
    }
    const P = this.C?.playerPos; if (P && Math.abs(P.y - n.pos.y) < 1.2) push(P.x, P.z, 1.5, true);
    return out;
  }

  // the person you are facing, close enough to speak to
  facing(pos, yaw, maxD = 2.3) {
    let best = null, bs = -Infinity; const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const n of this.list) {
      if (!n.shown || n.state === 'gone' || n.dist > 9 || n.noTalk) continue;   // (a squad on the march does not stop to chat)
      const dx = n.pos.x - pos.x, dz = n.pos.z - pos.z, d = Math.hypot(dx, dz);
      if (d > maxD || Math.abs(n.pos.y - pos.y) > 1.2) continue;
      const dot = (dx * fx + dz * fz) / (d || 1); if (dot < 0.35) continue;
      const sc = dot * 2 - d; if (sc > bs) { bs = sc; best = n; }
    }
    return best;
  }

  // ---- per frame
  update(dt, C) {
    this.C = C; this.budget = Math.min(30, this.budget + 9); this.builds = 0; this.frameT = performance.now();
    // whoever was left waiting for a body last frame, nearest first: those right in front of you never queue behind the far side of the square
    if (this._want?.length) { this._want.sort((a, b) => a.dist - b.dist); for (const n of this._want) { if (n.rig || n.state === 'gone') continue; if (!this.mayBuild()) break; n.ensureRig(); } }
    this.wet = C.wet;
    // schedules: once a game minute
    const mm = Math.floor(C.minute);
    if (mm !== this.lastMin) {
      this.lastMin = mm; this.minute = C.minute;
      for (const n of this.list) {
        if (n.held) continue;
        const g = this.goalFor(n, C.minute);
        if (!g || typeof g !== 'object') continue;   // no post for this hour (a street figure without one): leave them where they are
        if (g.key == null || g.key === '') {
          const safe = n.safeGoal(g);
          if (safe.key !== n.goalKey) n.setGoal(safe);
          continue;
        }
        if (g.key === 'wander') { if (n.state === 'gone' || n.goal?.type !== 'wander') n.setGoal(this.wanderGoal(n)); continue; }
        if (g.key !== n.goalKey) n.setGoal(g);
      }
      this.crowd?.update(((C.minute % 1440) + 1440) % 1440);
    }
    // spatial grid of people on their feet nearby
    this.grid.clear();
    const cam = C.camPos;
    for (const n of this.list) {
      if (n.state === 'gone') { n.dist = 1e9; continue; }
      n.dist = Math.hypot(n.pos.x - cam.x, n.pos.y - cam.y, n.pos.z - cam.z);
      if (n.dist < 50) { const k = Math.floor(n.pos.x / 2) * 4099 + Math.floor(n.pos.z / 2); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(n); }
    }
    // knots take turns speaking
    for (const k of this.knots) {
      k.t -= dt; if (k.t > 0) continue;
      const here = this._here || (this._here = []); here.length = 0; for (const m of k.members) if (m.state === 'idle' && m.dist < 60) here.push(m);
      k.speaker = here.length > 1 ? here[Math.floor(Math.random() * here.length)] : null; k.t = 2.5 + Math.random() * 5;
    }
    const pp = C.playerPos, visRooms = C.camRoom ? this.nav.visible(C.camRoom) : null;
    if (!visRooms) C.camRoom = null;
    if (this._want) this._want.length = 0;
    for (const n of this.list) {
      if (n.state === 'gone') { n.show(false); continue; }
      const zoneOK = n.inside ? C.showIn : C.showOut;
      const lodS = C.lodScale || 1;
      let vis = zoneOK && n.dist < (n.inside ? 75 : 145 * lodS);
      if (vis && n.inside && n.dist > 9 && C.camRoom && n.roomKey && !visRooms.has(n.roomKey)) vis = false;
      if (vis && !n.rig) { if (n.dist < 5) n.ensureRig(); else { (this._want ||= []).push(n); vis = false; } }   // the rest wait their turn, nearest first (below)
      n.show(vis);
      _sph.center.set(n.pos.x, n.pos.y + 0.9, n.pos.z); _sph.radius = 1.3;
      n.onScreen = vis && C.frustum.intersectsSphere(_sph);
      n.active = vis && n.dist < 45;
      n.tick(dt, C);
      if (!vis) continue;
      // level of geometry and of animation
      // JAP-64: every NPC near or at mid range wears the same realistic figure and face as the player (detail 0); only the
      // far crowd keeps the simplified sculpted levels
      const gfx = C.faceDetailDist != null ? C : (globalThis.__onu?.citizenGfx || {});
      const faceDist = gfx.faceDetailDist ?? 16;
      const midHz = gfx.npcMidHz ?? 12;
      const farHz = gfx.npcFarHz ?? 3;
      const d0 = faceDist, d1 = 42 * lodS;
      const want = n.dist < d0 || (n.focus && n.held && n.dist < 6) ? 0 : n.dist < d1 ? 1 : 2;   // the close-up face is built when a conversation starts, under the camera's move
      if (want !== n.lvl) { if (want < n.lvl || n.dist > (n.lvl === 1 ? 30 : 10)) n.setLevel(want); }
      if (n.onScreen || n.dist < 4) {
        n.anim.lod = n.dist < Math.min(15, faceDist) ? 0 : n.dist < 38 * lodS ? 1 : 2;
        n.anim.ik = n.state === 'walk' && n.dist < Math.min(14, faceDist);
        // Distance-tiered pose cadence & LOD: < faceDist every frame (full ARKit-52 + morphs + IK); mid-range at midHz; > 48 m at farHz.
        const full = n.dist < faceDist || n.focus || n.held || n.talkPlayer > 0;
        const period = full ? 0 : n.dist < 48 ? 1 / midHz : 1 / farHz;
        n._poseAcc = (n._poseAcc || 0) + dt;
        if (period === 0 || n._poseAcc >= period - 1e-4) {
          if (n.anim.lod === 0) {
            const cm = getCitizenMind(n.id ?? n.p?.id ?? n.name);
            if (cm) {
              n.ctx.emotion = cm.emotion?.name || 'neutral';
              n.ctx.emotionWeight = cm.emotion?.intensity ?? 0.3;
              n.ctx.moodValence = cm.mood?.v ?? 0;
              n.ctx.moodArousal = cm.mood?.a ?? 0.35;
              n.ctx.moodDominance = cm.mood?.d ?? 0.5;
              n.ctx.fatigue = cm.needs?.fatigue ?? 0.2;
              n.ctx.hurried = cm.plan?.activity === 'work' && cm.econ?.rentBurden > 0.45;
            }
          }
          n.anim.update(Math.min(n._poseAcc, 0.35), n.ctx);
          n._poseAcc = 0;
        }
      } else n._poseAcc = (n._poseAcc || 0) + dt;
      // you can't walk through people; a hard shove staggers them
      if (n.dist < 30 && n.state !== 'sit' && !n.gradWalk && !n.gradHeld) {   // JAP-112: graduates and held drillers do not bump
        const dx = pp.x - n.pos.x, dz = pp.z - n.pos.z, d = Math.hypot(dx, dz), R2 = 0.56;
        if (d < R2 && d > 1e-4 && Math.abs(pp.y - n.pos.y) < 1.4) {
          const k = (R2 - d) / d; pp.x += dx * k * 0.85; pp.z += dz * k * 0.85;
          if (n.state === 'idle') { n.pos.x -= dx * k * 0.15; n.pos.z -= dz * k * 0.15; }
          if (C.playerSpeed > 2.6 && n.anim.stag < 0.2) { n.anim.stagger(_v.set(-dx, 0, -dz), 0.9); n.anim.ragdoll(_v.set(-dx * 3.5, 0.15, -dz * 3.5)); this.bark(n, 'bump', true); }
        }
      }
    }
    // Time-sliced autonomous citizen mind & daily plan updates (~2 Hz, 18 minds/slice)
    this._mindAcc = (this._mindAcc || 0) + dt;
    if (this._mindAcc >= 0.5) {
      this._mindAcc = 0;
      const Gw = GS.world();
      if (Gw) tickCitizenMinds(Gw, this.list, pp, { maxPerTick: 18 });
    }
    // greetings as you pass
    this.barkCool -= dt;
    if (this.barkCool <= 0) {
      let best = null;
      for (const n of this.list) { if (!n.shown || n.dist > 8 || n.barkT > C.time) continue; const d = Math.hypot(n.pos.x - pp.x, n.pos.z - pp.z); if (d < 2.4 && Math.abs(n.pos.y - pp.y) < 1.2) { if (!best || d < best.d) best = { n, d }; } }
      if (best) this.bark(best.n, 'pass');
    }
  }

  bark(n, why, force = false) {
    const C = this.C; if (!C) return;
    if (!force && this.barkCool > 0) return;
    // a room at its work does not stop to greet you
    if (why !== 'bump' && this.quiet?.(n)) { n.barkT = C.time + 45; return; }
    let text = null;
    if (why === 'bump') text = barkLine(n, why, C.minute, this.seed, this.day || {});   // a shove gets a short reflex
    else {
      // JAP-88: silence is the default; speech is earned. Walking near someone is not a reason for them to speak.
      const Gw = GS.world();
      let m = { ok: false }; try { m = GS.hasSomethingToSay(n, { G: Gw, toPlayer: true }); } catch (e) { }
      if (!m.ok) { n.barkT = C.time + 25; return; }
      try {
        const Gctx = Gw || { seed: this.seed, clock: { minute: C.minute } };
        const cm = ensureCitizenMind(Gctx, n, n.p);
        const amb = generateAmbientLine(Gctx, cm, { npc: n, roomKey: n.roomKey });
        text = amb?.text || GS.passing(Gctx, n);
        GS.noteSpoke(n, Gw);
      } catch (e) { console.warn('citizen ambient', e); }
    }
    if (!text) { n.barkT = C.time + 60; return; }
    n.barkT = C.time + (why === 'bump' ? 8 : 70 + Math.random() * 60); this.barkCool = why === 'bump' ? 2 : 7;
    const out = (t) => { n.talkPlayer = Math.min(3.2, 0.9 + t.length * 0.045); try { n.anim?.speak(t); } catch (e) {} bus.emit('bark', { npc: n, name: n.p?.name || n.name, text: t, why }); };
    // in their own words when the model is there and free; the record's line otherwise
    if (this.live && why !== 'bump' && n.p) this.live(n, why, text).then(out); else out(text);
  }

  // positions of people near doors, for the doors to open
  doorActors(out, camPos) { for (const n of this.list) if (n.shown && n.state === 'walk' && n.dist < 40) out.push(n.pos); }
}

// ------------------------------------------------------------------ what people say in passing
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function barkLine(n, why, minute, seed, D) {
  // whoever is playing is addressed by their own style and surname, whatever seat they hold
  const AD = D.address || 'sir', SUR = D.surname || lastName(seed?.you?.name || '') || 'sir';
  const h = ((minute % 1440) + 1440) % 1440 / 60;
  const tod = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  const rel = n.p?.rel?.[0] ?? 30;
  if ((why === 'pass' || why === 'talk') && n.passing?.length && Math.random() < (n.role === 'guard' ? 0.6 : 0.45)) return pick(n.passing);
  if (why === 'talk') { const L = n.p?.lines; const opts = [L?.say, L?.now && L.now.length < 160 ? L.now : null, L?.want, L?.hope].filter(Boolean); if (opts.length && n.role !== 'guard' && n.role !== 'staff') return pick(opts); }
  if (why === 'bump') return pick(n.role === 'guard' ? ['Easy, sir.', 'Sir — mind yourself.'] : rel < -30 ? ['Watch it, ' + SUR + '.', 'Do you mind?'] : ['Oh — ' + AD + '.', 'Excuse me, sir.', 'Careful, sir.', 'Sorry — sir.']);
  const vh = D.voteHour ?? 17, bill = D.bill || 'the land bill';
  const vote = D.voted ? null : h < vh ? `${bill[0].toUpperCase() + bill.slice(1)} comes up at ${vh > 12 ? vh - 12 : vh}, sir.` : h < vh + 0.8 ? 'They are calling the roll, sir.' : null;
  const trip = D.trip, deleg = D.deleg, desk = D.desk;
  switch (n.role) {
    case 'guard': return pick(['Sir.', AD + '.', `Good ${tod}, sir.`]);
    case 'staff': {
      const st = n.staff?.k;
      const L = { chief: [vote, trip && h < trip.hour ? `${trip.t}, sir — the car is ready when you are.` : deleg && h < deleg.hour + 1.5 ? `${deleg.t} at ${deleg.hour > 12 ? deleg.hour - 12 : deleg.hour}, sir.` : null, 'Whatever you can leave to me, leave to me.'], polit: [vote, D.sponsor ? `${D.sponsor} has the votes she has, sir. Not one more.` : null, `Count twice before ${vh > 12 ? vh - 12 : vh}, sir.`], econ: ['The guilder held this morning, sir.', 'Relief costs what it costs. The treasury can bear it.'], legal: [desk ? `The ${desk} is on your desk, sir. It is clean.` : 'Your desk is clear, sir.', 'Sign or veto — either will stand.'], foreign: [deleg ? `${deleg.t}, sir. Mind the letter they bring.` : 'The cables are quiet, sir.', 'Every concession buys a week, sir.'], press: ['The desks want a line on the storm, sir.', 'Say nothing you would not say twice, sir.'] }[st] || ['Sir.'];
      return pick(L.filter(Boolean));
    }
    case 'press': return pick([`${AD}! A word on ${bill}?`, desk ? `Sir — will you sign the ${desk}?` : 'Sir — anything for tonight?', trip ? AD + ', are you going down to the river?' : 'Sir, a line on the count?', deleg ? `Anything on ${deleg.realm || 'the Reach'}, sir?` : 'Sir! The Clarion would like a line.']);
    case 'town': return pick(['' + AD + '! The water came up to the second step.', 'Sir — Elm Street flooded at the bottom.', 'You came. Good.', 'The wharf is under, sir.', `Good ${tod}, ${AD}.`, 'Is the bridge on Mill Road coming, sir?']);
    case 'public': return pick(['' + AD + '!', 'God keep you, sir.', 'Sir — the River Road out to Esopus is still broken up from the storm.', 'We voted for you, sir!', 'Sir, the levee!', `Good ${tod}, ${AD}.`]);
    case 'tourist': return pick(['Is that — it is. ' + AD + '!', `Good ${tod}, sir!`, 'Sir, a photograph?']);
    case 'wander': return pick(['Sir.', AD + '.', `${tod === 'morning' ? 'Morning' : 'Afternoon'}, sir.`]);
  }
  if (rel < -40) return pick([SUR + '.', 'Not now, sir.', AD + '.']);
  if (rel < 10) return pick([AD + '.', 'Sir.']);
  const say = n.p?.lines?.say;
  if (say && Math.random() < 0.3) return say;
  return pick([`Good ${tod}, ${AD}.`, AD + '.', 'Sir — good to see you.', vote].filter(Boolean));
}
