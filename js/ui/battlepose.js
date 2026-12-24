// The motions of the battlefield's soldiers, computed frame by frame on the game's own skeleton (js/actors/rig.js):
// no motion capture and no keyframe files. A pose sets the body (the root and the hips), plants the feet by inverse
// kinematics, places the weapon (shouldered, at the ready, slung, or carried), closes both hands on it the same way,
// and turns the head to where the eyes must look. Falls are driven joint by joint through their key positions.
// battlecrowd.js bakes every clip once, for each body, into textures the graphics card plays back for hundreds of
// soldiers at a time. The character faces +Z; +X is its left; +Y is up; lengths are metres.
import * as THREE from 'three';
import { BONES } from '../actors/rig.js';

const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', lidL: 'head', lidR: 'head', clavL: 'chest', upperArmL: 'clavL', foreArmL: 'upperArmL', handL: 'foreArmL', clavR: 'chest', upperArmR: 'clavR', foreArmR: 'upperArmR', handR: 'foreArmR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', eyeL: 'head', eyeR: 'head' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _v2 = V(), _v3 = V(), _m = new THREE.Matrix4(), _e = new THREE.Euler();

// what each kit carries, by slot (battlecrowd.js draws one prop per slot, placed by these matrices)
export const SLOTS = ['helmet', 'crewcap', 'rifle', 'pack', 'shovel', 'shell', 'bino', 'pistol'];
const SI = Object.fromEntries(SLOTS.map((s, i) => [s, i]));

// ------------------------------------------------------------------ the skeleton
export class Skel {
  constructor(J, sc) {
    this.sc = sc; this.b = {}; this.bindW = {}; this.bindL = {};
    for (const n of BONES) {
      const o = new THREE.Object3D(); o.name = n; this.b[n] = o;
      const j = J[n] || [0, 0, 0], pj = PARENT[n] ? (J[PARENT[n]] || [0, 0, 0]) : [0, 0, 0];
      this.bindW[n] = V(j[0] * sc, j[1] * sc, j[2] * sc);
      this.bindL[n] = V((j[0] - pj[0]) * sc, (j[1] - pj[1]) * sc, (j[2] - pj[2]) * sc);
      o.position.copy(this.bindL[n]);
      if (PARENT[n]) this.b[PARENT[n]].add(o);
    }
    this.root = this.b.root;
    const W = this.bindW;
    this.len = (a, b) => W[a].distanceTo(W[b]);
    // the body's own measures, from its joints
    this.d = {
      hipY: W.thighL.y, ankleY: W.footL.y, kneeY: W.shinL.y, hipX: Math.abs(W.thighL.x), shoulderY: W.upperArmL.y, shoulderX: Math.abs(W.upperArmL.x),
      chestY: W.chest.y, neckY: W.neck.y, eyeY: W.eyeL.y, headY: W.head.y, leg: this.len('thighL', 'shinL') + this.len('shinL', 'footL'),
      upper: this.len('upperArmL', 'foreArmL'), fore: this.len('foreArmL', 'handL'), pelvisY: W.hips.y,
    };
  }
  reset() {
    for (const n of BONES) { const o = this.b[n]; o.quaternion.identity(); o.position.copy(this.bindL[n]); o.scale.set(1, 1, 1); }
    this.root.updateMatrixWorld(true);
  }
  upd(n = 'root') { this.b[n].updateMatrixWorld(true); }
  wpos(n, out = V()) { return out.setFromMatrixPosition(this.b[n].matrixWorld); }
  wquat(n, out = new THREE.Quaternion()) { this.b[n].matrixWorld.decompose(_v3, out, _v2); return out; }
  eul(n, x = 0, y = 0, z = 0) { _e.set(x, y, z, 'XYZ'); this.b[n].quaternion.setFromEuler(_e); }
  // add a local rotation on top of the current one
  addEul(n, x = 0, y = 0, z = 0) { _e.set(x, y, z, 'XYZ'); _q.setFromEuler(_e); this.b[n].quaternion.multiply(_q); }
  setWorldQuat(n, q) {
    const o = this.b[n], p = o.parent;
    if (p) { p.updateMatrixWorld(true); p.matrixWorld.decompose(_v3, _q2, _v2); _q2.invert(); o.quaternion.copy(_q2).multiply(q); }
    else o.quaternion.copy(q);
    o.updateMatrixWorld(true);
  }
  // turn a bone so that its child joint points at a target, the shortest way round
  aim(n, child, target) {
    this.upd(n);
    const P = this.wpos(n, V()), C = this.wpos(child, V());
    const u = C.sub(P).normalize(), d = V().subVectors(target, P);
    if (d.lengthSq() < 1e-10) return;
    d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(u, d).multiply(this.wquat(n));
    this.setWorldQuat(n, q);
  }
  // two-bone inverse kinematics: upper and mid joints bend so that the end joint reaches the target; the middle joint
  // (elbow, knee) bends toward the pole direction
  ik(upper, mid, end, target, pole) {
    this.upd(upper);
    const S = this.wpos(upper, V()), a = this.len(upper, mid), b = this.len(mid, end);
    const D = V().subVectors(target, S); let d = D.length();
    const dir = d > 1e-6 ? D.clone().divideScalar(d) : V(0, -1, 0);
    d = clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const pd = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (pd.lengthSq() < 1e-8) pd.set(0, 0, 1); pd.normalize();
    const E = S.clone().addScaledVector(dir, x).addScaledVector(pd, h);
    this.aim(upper, mid, E);
    this.aim(mid, end, S.clone().addScaledVector(dir, d));
  }
  // a foot flat on the ground facing the body's way, toes raised (pitch < 0) or pointed (pitch > 0)
  footFlat(n, yaw = 0, pitch = 0, roll = 0) {
    _e.set(pitch, yaw, roll, 'YXZ'); this.setWorldQuat(n, new THREE.Quaternion().setFromEuler(_e));
  }
  // the head looks along a direction in the world; the neck takes a share of the turn from wherever the chest is
  // (upright, bent over a spade, or lying flat on the ground)
  look(dir, roll = 0, share = 0.35) {
    const d = dir.clone().normalize();
    const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(clamp(d.y, -1, 1));
    _e.set(pitch, yaw, roll, 'YXZ');
    const qh = new THREE.Quaternion().setFromEuler(_e).premultiply(this.rootYawQ());
    this.upd('chest');
    const qc = this.wquat('chest');
    this.setWorldQuat('neck', qc.clone().slerp(qh, share));
    this.setWorldQuat('head', qh);
  }
  rootYawQ() { return this._ry || new THREE.Quaternion(); }
  // the skinning matrix of each bone: its posed transform after its bind position is taken away
  skinMats(out) {
    this.root.updateMatrixWorld(true);
    BONES.forEach((n, i) => { _m.makeTranslation(-this.bindW[n].x, -this.bindW[n].y, -this.bindW[n].z); out[i].multiplyMatrices(this.b[n].matrixWorld, _m); });
    return out;
  }
}

// ------------------------------------------------------------------ the rifle and the hands on it
// the rifle in its own frame: the butt plate at the origin, the muzzle along +Z, the sights up +Y
export const RIFLE = { len: 1.12, grip: V(0, -0.035, 0.29), fore: V(0, -0.03, 0.6), sight: V(0, 0.05, 0.5) };
function frameMat(pos, dir, up = V(0, 1, 0)) {
  const z = dir.clone().normalize(), x = V().crossVectors(up, z); if (x.lengthSq() < 1e-8) x.set(1, 0, 0); x.normalize();
  const y = V().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos);
}
// a hand closes on what it holds: the knuckles along it, the thumb toward its far end, the fingers wrapped round it.
// battlecrowd.js curls the fingers once, at the bind pose, and measures each hand (S.hand: the hand's own finger
// direction f, palm direction p, knuckle line a = f x p, which way the thumb lies along a, the palm's length u0 and
// the radius r the fingers curl round)
function holdAt(S, s, at, axis, pole) {
  const H = S.hand?.[s], U = 'upperArm' + s, F = 'foreArm' + s, N = 'hand' + s;
  S.upd(U);
  const sh = S.wpos(U, V());
  if (!H) { S.ik(U, F, N, at.clone().addScaledVector(V().subVectors(sh, at).normalize(), 0.065), pole); S.upd(F); S.setWorldQuat(N, S.wquat(F)); return; }
  const aw = axis.clone().normalize().multiplyScalar(H.t);
  let wrist = at.clone().addScaledVector(V().subVectors(sh, at).normalize(), H.u0), fw = V(0, -1, 0), pw = V(1, 0, 0);
  for (let it = 0; it < 3; it++) {
    S.ik(U, F, N, wrist, pole);
    S.upd(F);
    const fa = V().subVectors(S.wpos(N, V()), S.wpos(F, V())).normalize();
    fw = fa.clone().addScaledVector(aw, -fa.dot(aw)); if (fw.lengthSq() < 1e-6) fw.set(0, -1, 0); fw.normalize();
    pw = V().crossVectors(aw, fw).normalize();
    wrist = at.clone().addScaledVector(fw, -H.u0).addScaledVector(pw, -H.r);
  }
  S.ik(U, F, N, wrist, pole);
  const A = new THREE.Matrix4().makeBasis(H.f, H.p, H.a), B = new THREE.Matrix4().makeBasis(fw, pw, aw.clone().normalize());
  S.setWorldQuat(N, new THREE.Quaternion().setFromRotationMatrix(B.multiply(A.transpose())));
}
// a thing held in one fist: its placement in the hand's bind frame (its long axis along the knuckles, toward the thumb)
function inHand(S, s, local) {
  const H = S.hand?.[s], N = 'hand' + s; S.upd(N);
  const M = S.b[N].matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-S.bindW[N].x, -S.bindW[N].y, -S.bindW[N].z));
  if (!H) return M.multiply(new THREE.Matrix4().makeTranslation(S.bindW[N].x, S.bindW[N].y - 0.08, S.bindW[N].z)).multiply(local);
  const fist = S.bindW[N].clone().addScaledVector(H.f, H.u0).addScaledVector(H.p, H.r);
  const z = H.a.clone().multiplyScalar(H.t), y = H.f.clone().negate(), x = V().crossVectors(y, z).normalize();
  return M.multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(fist)).multiply(local);
}
function gripHands(S, R, o = {}) {
  const g = RIFLE.grip.clone().applyMatrix4(R), f = RIFLE.fore.clone().applyMatrix4(R), ax = V(0, 0, 1).transformDirection(R);
  if (o.right !== false) holdAt(S, 'R', g, ax, o.poleR || V(-0.8, -0.6, -0.2));
  if (o.left !== false) holdAt(S, 'L', o.leftAt || f, ax, o.poleL || V(0.4, -1, 0));
}
// placements of the rifle, made from the posed body
function rifleAt(S, mode, k = {}) {
  const d = S.d;
  if (mode === 'aim') {
    S.upd('upperArmR');
    const sh = S.wpos('upperArmR', V()), dir = (k.dir || V(0, 0, 1)).clone().normalize();
    const pos = sh.clone().add(V(0.06, -0.015, 0.05).applyQuaternion(S.rootYawQ()));
    pos.addScaledVector(dir, -(k.recoil || 0) * 0.05);
    const R = frameMat(pos, dir.clone().applyAxisAngle(V(1, 0, 0).applyQuaternion(S.rootYawQ()), -(k.recoil || 0) * 0.09));
    return R;
  }
  // carried from the chest: at the ready across the body (port), high port when running, charging, slung on the back
  S.upd('chest');
  const C = S.b.chest.matrixWorld, cw = S.bindW.chest;
  const local = {
    port: [V(-d.hipX - 0.03, d.hipY + 0.1, 0.15), V(0.5, 0.74, 0.44)],
    ready: [V(-d.hipX - 0.02, d.hipY + 0.08, 0.12), V(0.3, 0.46, 0.84)],
    high: [V(-d.hipX + 0.0, d.hipY + 0.2, 0.17), V(0.46, 0.8, 0.38)],
    charge: [V(-d.hipX - 0.04, d.hipY + 0.12, 0.1), V(0.08, 0.14, 1)],
    cower: [V(-0.06, d.hipY + 0.1, 0.18), V(0.25, 0.95, 0.12)],
    back: [V(0.12, d.hipY + 0.02, -0.17), V(-0.52, 0.85, -0.06)],
  }[mode];
  if (!local) return null;
  const p = local[0].clone().sub(cw).applyMatrix4(C);
  const dirW = local[1].clone().normalize().transformDirection(C);
  const upW = (mode === 'back' ? V(0, 0, -1) : V(0, 0.3, 1).normalize()).transformDirection(C);
  return frameMat(p, dirW, upW);
}

// ------------------------------------------------------------------ the walking and running legs
// p: phase of the stride, 0..1 (the left foot strikes at 0, the right at 0.5). The body moves `stride` metres in one
// cycle; a planted foot keeps still on the ground while the body passes over it, so nothing slides.
function gait(S, p, g) {
  const d = S.d, beta = g.duty;
  const feet = [0, 0.5].map((off, i) => {
    const ph = (p + off) % 1;
    let z, lift = 0, pitch = 0;
    if (ph < beta) { const u = ph / beta; z = g.stride * beta * (0.5 - u); pitch = -0.05 + smooth(0.6, 1, u) * 0.55; }
    else { const u = (ph - beta) / (1 - beta), e = 0.5 - 0.5 * Math.cos(Math.PI * u); z = g.stride * beta * (-0.5 + e); lift = g.lift * Math.sin(Math.PI * u) * (1 - 0.35 * u); pitch = lerp(0.5, -0.18, smooth(0, 0.85, u)); }
    return { x: (i ? -1 : 1) * (d.hipX * 0.82), y: d.ankleY + lift, z: z + (g.fwd || 0), pitch };
  });
  const bobPh = g.run ? 4 * Math.PI * (p - beta / 2) : 4 * Math.PI * p;
  const drop = (g.drop || 0) + g.bob * (0.5 - 0.5 * Math.cos(bobPh));
  S.b.hips.position.y -= drop;
  S.b.hips.position.z += g.hipZ || 0;
  S.addEul('hips', g.lean * 0.3, 0.09 * Math.sin(TAU * p) * (g.twist ?? 1), 0.035 * Math.sin(TAU * p + Math.PI / 2));
  S.eul('spine', g.lean * 0.6, -0.05 * Math.sin(TAU * p) * (g.twist ?? 1), 0);
  S.eul('chest', g.lean * 0.4, -0.04 * Math.sin(TAU * p) * (g.twist ?? 1), 0);
  return feet;
}
function plantFeet(S, feet, pole = V(0, 0, 1)) {
  S.upd();
  for (const [i, s] of [[0, 'L'], [1, 'R']]) {
    const f = feet[i]; if (!f) continue;
    S.ik('thigh' + s, 'shin' + s, 'foot' + s, V(f.x, f.y, f.z), f.pole || pole.clone().add(V(i ? -0.15 : 0.15, 0, 0)));
    S.footFlat('foot' + s, f.yaw || 0, f.pitch || 0, 0);
  }
}

// ------------------------------------------------------------------ falls: key positions, joint by joint
const KEYJ = ['spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'upperArmL', 'upperArmR', 'foreArmL', 'foreArmR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
function applyKeys(S, keys, u) {
  let i = 0; while (i < keys.length - 2 && u > keys[i + 1].t) i++;
  const A = keys[i], B = keys[i + 1], t = smooth(0, 1, (u - A.t) / Math.max(1e-6, B.t - A.t));
  const L3 = (a, b) => [lerp(a?.[0] || 0, b?.[0] || 0, t), lerp(a?.[1] || 0, b?.[1] || 0, t), lerp(a?.[2] || 0, b?.[2] || 0, t)];
  const rp = L3(A.rootP, B.rootP), rr = L3(A.rootR, B.rootR), hp = L3(A.hipP, B.hipP);
  S.root.position.set(rp[0], rp[1], rp[2]);
  _e.set(rr[0], rr[1], rr[2], 'YXZ'); S.root.quaternion.setFromEuler(_e);
  S.b.hips.position.add(V(hp[0], hp[1], hp[2]));
  for (const j of KEYJ) { const e = L3(A[j], B[j]); S.eul(j, e[0], e[1], e[2]); }
  return { A, B, t };
}

// ------------------------------------------------------------------ the clips
// Each clip: frames, whether it loops, the stride it covers (walking ones), and a function that poses the skeleton
// for frame f and returns where each prop goes ({ slot: Matrix4 } — a slot left out is not carried in that clip).
const FWD = V(0, 0, 1);
function head(S, R) { return S.b.head.matrixWorld.clone(); }
function packOn(S) { S.upd('chest'); return new THREE.Matrix4().multiplyMatrices(S.b.chest.matrixWorld, new THREE.Matrix4().makeTranslation(-S.bindW.chest.x, -S.bindW.chest.y, -S.bindW.chest.z)); }
function stdProps(S, R, o = {}) { S.upd(); const p = { helmet: head(S), pack: packOn(S) }; if (R) p.rifle = R; return Object.assign(p, o); }

function standBase(S, f, F, o = {}) {
  const br = Math.sin(TAU * f / F);
  S.b.hips.position.y -= 0.02 + (o.crouch || 0);
  S.b.hips.position.z += o.hipZ || 0;
  S.eul('spine', 0.05 + (o.lean || 0) + br * 0.008, 0, 0); S.eul('chest', 0.03 + br * 0.012, 0, 0);
  const d = S.d;
  plantFeet(S, [{ x: d.hipX * 0.95, y: d.ankleY, z: 0.08 + (o.footL || 0), yaw: 0.12 }, { x: -d.hipX * 0.95, y: d.ankleY, z: -0.12 + (o.footR || 0), yaw: -0.2 }], V(0, 0, 1));
}
function kneelBase(S, f, F) {
  const d = S.d, br = Math.sin(TAU * f / F);
  // the right knee on the ground, the left foot planted forward; the hips sit over the right heel
  const thighA = S.len('thighR', 'shinR');
  S.b.hips.position.y -= (d.hipY - (thighA * 0.93 + 0.05));
  S.b.hips.position.z -= 0.08;
  S.eul('spine', 0.12 + br * 0.008, 0.18, 0); S.eul('chest', 0.06, 0.14, 0);
  S.upd();
  plantFeet(S, [{ x: d.hipX * 1.05, y: d.ankleY, z: 0.42, yaw: 0.2, pole: V(0.25, 0.4, 1) }, { x: -d.hipX * 0.9, y: 0.12, z: -0.42, pitch: 1.1, pole: V(-0.1, -1, 0.35) }]);
}
function proneBase(S, f, F) {
  const d = S.d, br = Math.sin(TAU * f / F);
  _e.set(Math.PI / 2 - 0.06, 0, 0, 'YXZ'); S.root.quaternion.setFromEuler(_e);
  S.root.position.set(0, 0.17, -d.pelvisY - 0.2);
  S.eul('spine', -0.22, 0, 0); S.eul('chest', -0.26 - br * 0.01, 0, 0);
  S.eul('thighL', 0.02, 0, 0.14); S.eul('thighR', 0.02, 0, -0.18); S.eul('shinL', 0.12, 0, 0); S.eul('shinR', 0.3, 0, 0);
  S.eul('footL', 0.9, 0, 0); S.eul('footR', 1.0, 0, 0);
}

function rifleClip(name, F, opt, poseFn) { return { name, frames: F, loop: opt.loop !== false, stride: opt.stride || 0, ground: opt.ground || /^(prone|die)/.test(name), fn: poseFn }; }

export function clipList() {
  const C = [];
  // ---- the rifleman
  const walkLike = (name, F, g, mode, extra) => C.push(rifleClip(name, F, { stride: g.stride }, (S, f) => {
    const p = f / F; const feet = gait(S, p, g); plantFeet(S, feet);
    S.upd();
    const R = mode ? rifleAt(S, mode) : null;
    if (R) gripHands(S, R, extra?.grip);
    extra?.after?.(S, p, R);
    S.look(extra?.look ? extra.look(p) : V(0, -0.08 - (g.lean || 0) * 0.3, 1));
    return stdProps(S, R);
  }));
  walkLike('walk', 16, { stride: 1.5, duty: 0.6, lift: 0.1, bob: 0.025, drop: 0.025, lean: 0.06 }, 'ready');
  walkLike('run', 12, { stride: 2.7, duty: 0.38, lift: 0.22, bob: 0.04, drop: 0.075, lean: 0.24, run: true, hipZ: 0.04 }, 'high');
  walkLike('charge', 12, { stride: 2.9, duty: 0.36, lift: 0.22, bob: 0.045, drop: 0.09, lean: 0.3, run: true, hipZ: 0.05 }, 'charge', { grip: { poleR: V(-1, -0.4, -0.3) } });
  // the rout: the rifle carried in the right hand, the left arm swinging, a look back over the shoulder
  C.push(rifleClip('rout', 12, { stride: 2.7 }, (S, f) => {
    const F = 12, p = f / F; const feet = gait(S, p, { stride: 2.7, duty: 0.38, lift: 0.2, bob: 0.04, drop: 0.07, lean: 0.2, run: true }); plantFeet(S, feet);
    S.upd();
    const sw = Math.sin(TAU * p);
    S.eul('upperArmL', -0.7 * sw, 0, 0.15); S.eul('foreArmL', -1.2 - 0.3 * Math.max(0, sw), 0, 0);
    S.eul('upperArmR', 0.45 * sw - 0.1, 0, -0.12); S.eul('foreArmR', -0.35, 0, 0);
    const R = inHand(S, 'R', new THREE.Matrix4().makeRotationX(0.18).multiply(new THREE.Matrix4().makeTranslation(-RIFLE.grip.x, -RIFLE.grip.y, -RIFLE.grip.z)));
    const back = smooth(0.15, 0.4, p) * (1 - smooth(0.55, 0.8, p));
    S.look(V(-Math.sin(back * 2.2) * 1.0, -0.05, Math.cos(back * 2.2)));
    return stdProps(S, R);
  }));
  C.push(rifleClip('stand', 8, {}, (S, f) => {
    standBase(S, f, 8); S.upd(); const R = rifleAt(S, 'port'); gripHands(S, R); S.look(V(0.05 * Math.sin(TAU * f / 8), -0.06, 1)); return stdProps(S, R);
  }));
  const aimClip = (name, F, base, recoil) => C.push(rifleClip(name, F, { loop: !recoil }, (S, f) => {
    base(S, f, F);
    S.upd();
    const r = recoil ? [0, 1, 0.6, 0.3, 0.1][Math.min(4, f)] : 0;
    const sway = recoil ? 0 : 0.008 * Math.sin(TAU * f / F);
    if (r) { S.addEul('clavR', 0, 0.06 * r, 0); S.addEul('chest', -0.03 * r, 0.03 * r, 0); S.upd(); }
    const dir = V(sway, -0.015 + (name.startsWith('prone') ? 0.03 : 0), 1);
    const R = rifleAt(S, 'aim', { dir, recoil: r });
    gripHands(S, R, { poleR: V(-1, -0.25, 0), poleL: V(0.25, -1, 0.1) });
    S.upd();
    // the cheek down onto the stock, the eye along the sights
    const sight = RIFLE.sight.clone().applyMatrix4(R), eye = S.wpos('head', V()).add(V(-0.03, 0.08, 0.06));
    const L = V().subVectors(sight.clone().addScaledVector(dir.normalize(), 30), eye);
    S.look(L, -0.16, 0.45);
    return stdProps(S, R);
  }));
  aimClip('aim', 6, (S, f, F) => standBase(S, f, F, { lean: 0.06, footL: 0.15 }), false);
  aimClip('fire', 5, (S, f, F) => standBase(S, 0, 6, { lean: 0.06, footL: 0.15 }), true);
  aimClip('kneelaim', 6, kneelBase, false);
  aimClip('kneelfire', 5, (S) => kneelBase(S, 0, 6), true);
  aimClip('proneaim', 6, proneBase, false);
  aimClip('pronefire', 5, (S) => proneBase(S, 0, 6), true);
  // going down to one knee, and flat on the ground
  C.push(rifleClip('kneel', 6, { loop: false }, (S, f) => {
    const u = smooth(0, 1, f / 5), d = S.d;
    const thighA = S.len('thighR', 'shinR');
    S.b.hips.position.y -= lerp(0.02, d.hipY - (thighA * 0.93 + 0.05), u); S.b.hips.position.z -= 0.08 * u;
    S.eul('spine', lerp(0.05, 0.12, u), 0.18 * u, 0); S.eul('chest', 0.04, 0.14 * u, 0);
    S.upd();
    plantFeet(S, [{ x: d.hipX * 1.0, y: d.ankleY, z: lerp(0.08, 0.42, u), yaw: 0.15, pole: V(0.25, 0.3, 1) }, { x: -d.hipX * 0.92, y: lerp(d.ankleY, 0.12, u), z: lerp(-0.12, -0.42, u), pitch: 1.1 * u, pole: V(-0.1, -u, 1 - 0.65 * u) }]);
    S.upd(); const R = rifleAt(S, 'port'); gripHands(S, R); S.look(V(0, -0.1, 1)); return stdProps(S, R);
  }));
  C.push(rifleClip('prone', 8, { loop: false }, (S, f) => {
    // down to the knees, hands forward, then flat
    const u = f / 7, d = S.d;
    const kneelAmt = smooth(0, 0.45, u), lie = smooth(0.4, 1, u);
    _e.set((Math.PI / 2 - 0.06) * lie, 0, 0, 'YXZ'); S.root.quaternion.setFromEuler(_e);
    S.root.position.set(0, lerp(0, 0.17, lie) - (d.hipY * 0.45) * kneelAmt * (1 - lie), lerp(0, -d.pelvisY - 0.2, lie));
    S.eul('spine', lerp(0.3 * kneelAmt, -0.22, lie), 0, 0); S.eul('chest', lerp(0.2 * kneelAmt, -0.26, lie), 0, 0);
    S.eul('thighL', lerp(-1.2 * kneelAmt, 0.02, lie), 0, 0.14 * lie); S.eul('thighR', lerp(-1.0 * kneelAmt, 0.02, lie), 0, -0.18 * lie);
    S.eul('shinL', lerp(1.9 * kneelAmt, 0.12, lie), 0, 0); S.eul('shinR', lerp(1.9 * kneelAmt, 0.3, lie), 0, 0);
    S.eul('footL', lerp(0.5 * kneelAmt, 0.9, lie), 0, 0); S.eul('footR', lerp(0.5 * kneelAmt, 1.0, lie), 0, 0);
    S.upd();
    const R = lie > 0.6 ? rifleAt(S, 'aim', { dir: V(0, 0.015, 1) }) : rifleAt(S, 'port');
    gripHands(S, R, lie > 0.6 ? { poleR: V(-1, -0.25, 0), poleL: V(0.25, -1, 0.1) } : {});
    S.look(V(0, lie > 0.5 ? 0.25 : -0.2, 1));
    return stdProps(S, R);
  }));
  // under shellfire: down on the heels, the head between the shoulders, the hands on the helmet
  C.push(rifleClip('cower', 8, {}, (S, f) => {
    const d = S.d, sh = 0.012 * Math.sin(TAU * f * 2 / 8);
    S.b.hips.position.y -= d.hipY * 0.52; S.b.hips.position.z -= 0.12;
    S.eul('spine', 0.55 + sh, 0, 0); S.eul('chest', 0.35, 0, 0);
    S.upd();
    plantFeet(S, [{ x: d.hipX * 1.15, y: d.ankleY, z: 0.12, pitch: 0.15, pole: V(0.3, 0.2, 1) }, { x: -d.hipX * 1.15, y: d.ankleY + 0.04, z: -0.05, pitch: 0.55, pole: V(-0.3, 0.2, 1) }]);
    S.upd();
    S.look(V(0, -0.9, 0.4));
    S.upd();
    const top = S.wpos('head', V()).add(V(0, 0.14, 0.04).applyQuaternion(S.wquat('head')));
    S.ik('upperArmL', 'foreArmL', 'handL', top.clone().add(V(0.06, 0, 0)), V(0.8, 0.2, 0.6));
    S.ik('upperArmR', 'foreArmR', 'handR', top.clone().add(V(-0.06, 0, 0)), V(-0.8, 0.2, 0.6));
    const R = rifleAt(S, 'back');
    return stdProps(S, R);
  }));
  // digging in: on one knee, the rifle slung, the spade going into the ground
  C.push(rifleClip('dig', 12, {}, (S, f) => {
    const p = f / 12, d = S.d;
    kneelBase(S, 0, 12);
    const stroke = 0.5 - 0.5 * Math.cos(TAU * p);
    S.addEul('spine', 0.25 + 0.25 * stroke, -0.18, 0); S.addEul('chest', 0.12 * stroke, 0, 0);
    S.upd();
    // the spade's blade: forward of the knee, driven down then levered up
    const blade = V(0.02, lerp(0.02, 0.22, 1 - stroke), lerp(0.62, 0.5, stroke));
    const handle = blade.clone().add(V(-0.12, 0.62, -0.18 + 0.12 * stroke));
    const sp = frameMat(blade, V().subVectors(handle, blade), V(0, 0, 1));
    const shaft = V().subVectors(blade, handle).normalize();
    holdAt(S, 'R', handle.clone(), shaft, V(-1, -0.5, -0.2));
    holdAt(S, 'L', blade.clone().lerp(handle, 0.5), shaft, V(0.8, -0.8, 0));
    S.look(V(0, -0.8, 0.6));
    const R = rifleAt(S, 'back');
    return stdProps(S, R, { shovel: sp });
  }));
  // ---- the fall: three ways of going down. The last frame is how he lies.
  const KEYS = {
    die1: [   // hit from in front: thrown back, knees go, flat on his back
      { t: 0, rootP: [0, 0, 0], rootR: [0, 0, 0], hipP: [0, -0.02, 0], spine: [0.05, 0, 0], chest: [0.03, 0, 0], upperArmL: [-0.6, 0, 0.3], upperArmR: [-0.7, 0, -0.3], foreArmL: [-1.1, 0, 0], foreArmR: [-1.2, 0, 0], thighL: [-0.1, 0, 0], thighR: [0.12, 0, 0], shinL: [0.1, 0, 0], shinR: [0.15, 0, 0] },
      { t: 0.22, rootP: [0, 0, -0.08], rootR: [-0.12, 0, 0], hipP: [0, -0.06, 0], spine: [-0.28, 0, 0], chest: [-0.2, 0, 0], neck: [-0.3, 0, 0], head: [-0.25, 0.1, 0], upperArmL: [-2.1, 0, 0.6], upperArmR: [-1.9, 0, -0.7], foreArmL: [-0.6, 0, 0], foreArmR: [-0.5, 0, 0], thighL: [-0.25, 0, 0.05], thighR: [0.05, 0, -0.05], shinL: [0.4, 0, 0], shinR: [0.5, 0, 0] },
      { t: 0.55, rootP: [0, 0.05, -0.15], rootR: [-0.75, 0.15, 0], hipP: [0, -0.32, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], neck: [0.1, 0, 0], head: [0.15, 0.2, 0], upperArmL: [-2.6, 0, 1.0], upperArmR: [-2.3, 0, -1.1], foreArmL: [-0.3, 0, 0], foreArmR: [-0.35, 0, 0], thighL: [-0.9, 0, 0.1], thighR: [-0.5, 0, -0.1], shinL: [1.2, 0, 0], shinR: [0.9, 0, 0] },
      { t: 0.82, rootP: [0, 0.14, -0.32], rootR: [-1.53, 0.2, 0], hipP: [0, 0, 0], spine: [0.04, 0, 0], chest: [0.02, 0, 0], neck: [0.18, 0, 0], head: [0.2, 0.55, 0.1], upperArmL: [-0.5, 0, 1.0], upperArmR: [-0.3, 0, -0.5], foreArmL: [-0.6, 0, 0], foreArmR: [-0.5, 0, 0], thighL: [-0.35, 0, 0.2], thighR: [-0.1, 0, -0.15], shinL: [0.65, 0, 0], shinR: [0.25, 0, 0], footL: [0.5, 0, 0], footR: [0.6, 0, 0] },
      { t: 1, rootP: [0, 0.12, -0.3], rootR: [-1.57, 0.22, 0], hipP: [0, 0, 0], spine: [0, 0, 0.04], chest: [0, 0, 0], neck: [0.15, 0, 0], head: [0.15, 0.7, 0.12], upperArmL: [-0.15, 0, 1.15], upperArmR: [0.05, 0, -0.55], foreArmL: [-0.55, 0, 0], foreArmR: [-0.25, 0, 0], thighL: [-0.3, 0, 0.22], thighR: [-0.05, 0, -0.18], shinL: [0.6, 0, 0], shinR: [0.2, 0, 0], footL: [0.6, 0, 0], footR: [0.7, 0, 0] },
    ],
    die2: [   // crumples: to the knees, then forward onto his face
      { t: 0, rootP: [0, 0, 0], rootR: [0, 0, 0], hipP: [0, -0.02, 0], spine: [0.05, 0, 0], chest: [0.03, 0, 0], upperArmL: [-0.6, 0, 0.3], upperArmR: [-0.7, 0, -0.3], foreArmL: [-1.1, 0, 0], foreArmR: [-1.2, 0, 0], thighL: [-0.1, 0, 0], thighR: [0.12, 0, 0], shinL: [0.1, 0, 0], shinR: [0.15, 0, 0] },
      { t: 0.25, rootP: [0, 0, 0], rootR: [0, 0, 0], hipP: [0, -0.2, -0.05], spine: [0.45, 0, 0], chest: [0.3, 0, 0], neck: [0.3, 0, 0], head: [0.2, 0, 0], upperArmL: [-0.2, 0, 0.1], upperArmR: [-0.3, 0, -0.1], foreArmL: [-1.4, 0, 0], foreArmR: [-1.5, 0, 0], thighL: [-0.5, 0, 0.05], thighR: [-0.4, 0, -0.05], shinL: [0.9, 0, 0], shinR: [0.85, 0, 0] },
      { t: 0.5, rootP: [0, 0, 0], rootR: [0, 0, 0], hipP: [0, -0.48, -0.2], spine: [0.6, 0, 0], chest: [0.4, 0, 0], neck: [0.25, 0, 0], head: [0.1, 0, 0], upperArmL: [-0.5, 0, 0.2], upperArmR: [-0.6, 0, -0.2], foreArmL: [-0.8, 0, 0], foreArmR: [-0.9, 0, 0], thighL: [-0.25, 0, 0.05], thighR: [-0.2, 0, -0.05], shinL: [2.0, 0, 0], shinR: [2.0, 0, 0], footL: [0.6, 0, 0], footR: [0.6, 0, 0] },
      { t: 0.8, rootP: [0, 0.1, 0.25], rootR: [1.2, 0, 0.1], hipP: [0, -0.2, -0.2], spine: [0.2, 0, 0], chest: [0.1, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0.4, 0], upperArmL: [-1.5, 0, 0.4], upperArmR: [-1.2, 0, -0.5], foreArmL: [-0.6, 0, 0], foreArmR: [-0.5, 0, 0], thighL: [-0.3, 0, 0.05], thighR: [-0.15, 0, -0.05], shinL: [0.8, 0, 0], shinR: [0.6, 0, 0], footL: [0.8, 0, 0], footR: [0.8, 0, 0] },
      { t: 1, rootP: [0, 0.1, 0.42], rootR: [1.53, 0, 0.12], hipP: [0, 0, 0], spine: [0, 0, 0], chest: [-0.05, 0, 0], neck: [-0.25, 0, 0], head: [-0.2, 0.85, 0], upperArmL: [0.15, 0, 0.18], upperArmR: [-2.3, 0, -0.45], foreArmL: [-0.5, 0, 0], foreArmR: [-0.7, 0, 0], thighL: [-0.15, 0, 0.15], thighR: [0.05, 0, -0.1], shinL: [0.4, 0, 0], shinR: [0.2, 0, 0], footL: [1.1, 0, 0], footR: [1.0, 0, 0] },
    ],
    die3: [   // spun round by the hit and down on his side
      { t: 0, rootP: [0, 0, 0], rootR: [0, 0, 0], hipP: [0, -0.02, 0], spine: [0.05, 0, 0], chest: [0.03, 0, 0], upperArmL: [-0.6, 0, 0.3], upperArmR: [-0.7, 0, -0.3], foreArmL: [-1.1, 0, 0], foreArmR: [-1.2, 0, 0], thighL: [-0.1, 0, 0], thighR: [0.12, 0, 0], shinL: [0.1, 0, 0], shinR: [0.15, 0, 0] },
      { t: 0.3, rootP: [0, 0, 0], rootR: [0, -0.9, 0.1], hipP: [0, -0.1, 0], spine: [0.2, -0.3, 0.2], chest: [0.1, -0.2, 0.1], neck: [0.2, 0, 0], head: [0.2, 0, 0.2], upperArmL: [-0.3, 0, 1.1], upperArmR: [-0.2, 0, -0.2], foreArmL: [-0.5, 0, 0], foreArmR: [-1.4, 0, 0], thighL: [-0.3, 0, 0.1], thighR: [0.05, 0, -0.05], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0] },
      { t: 0.65, rootP: [0.2, 0.05, 0], rootR: [0.05, -1.4, 0.7], hipP: [0, -0.35, 0], spine: [0.3, -0.1, 0.2], chest: [0.2, 0, 0], neck: [0.2, 0, 0], head: [0.1, 0, 0.2], upperArmL: [-0.8, 0, 1.3], upperArmR: [-0.6, 0, -0.4], foreArmL: [-0.3, 0, 0], foreArmR: [-1.2, 0, 0], thighL: [-0.8, 0, 0.1], thighR: [-0.5, 0, -0.1], shinL: [1.3, 0, 0], shinR: [1.0, 0, 0] },
      { t: 1, rootP: [0.72, 0.16, 0], rootR: [0.05, -1.6, 1.5], hipP: [0, 0, 0], spine: [0.25, 0, 0.05], chest: [0.15, 0, 0], neck: [0.1, 0, 0.2], head: [0.05, 0.2, 0.3], upperArmL: [-1.4, 0, 0.6], upperArmR: [-0.9, 0, -0.2], foreArmL: [-0.9, 0, 0], foreArmR: [-1.5, 0, 0], thighL: [-0.85, 0, 0.05], thighR: [-0.55, 0, -0.05], shinL: [1.1, 0, 0], shinR: [1.3, 0, 0], footL: [0.5, 0, 0], footR: [0.5, 0, 0] },
    ],
  };
  for (const name of ['die1', 'die2', 'die3']) C.push(rifleClip(name, 14, { loop: false }, (S, f) => {
    const u = f / 13; applyKeys(S, KEYS[name], u); S.upd();
    // the rifle leaves his hands as he goes and lands beside him
    const R = rifleAt(S, 'port');
    const k = smooth(0.1, 0.9, u), drop = new THREE.Matrix4();
    S.wpos('hips', _v);
    const side = name === 'die2' ? 0.55 : -0.6;
    const land = frameMat(V(side, 0.04, name === 'die1' ? 0.25 : 0.9).applyQuaternion(S.rootYawQ()), V(0.9, 0, 0.45 * (name === 'die3' ? -1 : 1)), V(0, 1, 0));
    if (u < 0.12) { gripHands(S, R); return stdProps(S, R); }
    drop.copy(R); const e = drop.elements, l = land.elements; for (let i = 0; i < 16; i++) e[i] = lerp(e[i], l[i], k);
    if (u >= 1) drop.copy(land);
    return stdProps(S, drop);
  }));
  // ---- the gun crews: at the ready by the gun, carrying the round to the breech, laying the gun, and the flinch as it fires
  C.push(rifleClip('crewready', 8, {}, (S, f) => {
    const d = S.d, br = Math.sin(TAU * f / 8);
    S.b.hips.position.y -= d.hipY * 0.22; S.eul('spine', 0.35 + br * 0.01, 0, 0); S.eul('chest', 0.12, 0, 0);
    S.upd();
    plantFeet(S, [{ x: d.hipX * 1.2, y: d.ankleY, z: 0.12, yaw: 0.2, pole: V(0.3, 0, 1) }, { x: -d.hipX * 1.2, y: d.ankleY, z: -0.1, yaw: -0.2, pole: V(-0.3, 0, 1) }]);
    S.upd();
    for (const [s, sx] of [['L', 1], ['R', -1]]) { const kn = S.wpos('shin' + s, V()); S.ik('upperArm' + s, 'foreArm' + s, 'hand' + s, kn.add(V(sx * 0.02, 0.06, 0.05)), V(sx * 0.6, -0.4, -0.5)); }
    S.look(V(0, -0.15, 1));
    return { helmet: head(S), rifle: rifleAt(S, 'back') };
  }));
  C.push(rifleClip('crewload', 16, {}, (S, f) => {
    // two steps in with the round held at the chest, a push into the breech, two steps back for the next
    const p = f / 16, d = S.d;
    const go = p < 0.5 ? smooth(0, 0.35, p) : 1 - smooth(0.6, 1, p), push = smooth(0.3, 0.42, p) * (1 - smooth(0.45, 0.6, p));
    const g = { stride: 1.1, duty: 0.6, lift: 0.08, bob: 0.02, drop: 0.06, lean: 0.25 };
    const feet = gait(S, (p * 2) % 1, g);
    for (const ft of feet) ft.z += lerp(-0.3, 0.3, go);
    plantFeet(S, feet);
    S.upd();
    S.addEul('spine', 0.1 * push, 0, 0);
    S.upd();
    const ch = S.wpos('chest', V());
    const hold = ch.clone().add(V(0.0, -0.08, 0.32 + 0.18 * push));
    const shell = frameMat(hold.clone().add(V(0, 0, -0.05)), V(0, 0.15, 1), V(0, 1, 0));
    const sax = V(0, 0.15, 1).normalize();
    holdAt(S, 'L', hold.clone().add(V(0.0, -0.035, 0.12)), sax, V(0.7, -0.6, -0.2));
    holdAt(S, 'R', hold.clone().add(V(0.0, -0.035, -0.08)), sax, V(-0.7, -0.6, -0.3));
    S.look(V(0, -0.3, 1));
    return { helmet: head(S), shell: push > 0.95 ? null : shell, rifle: rifleAt(S, 'back') };
  }));
  C.push(rifleClip('crewlay', 8, {}, (S, f) => {
    kneelBase(S, 0, 8);
    S.addEul('spine', 0.1, -0.2, 0);
    S.upd();
    const sh = S.wpos('chest', V()), turn = Math.sin(TAU * f / 8);
    const wheel = sh.clone().add(V(-0.2, -0.05, 0.38));
    holdAt(S, 'R', wheel.clone().add(V(0, 0.06 * Math.cos(TAU * f / 8), 0.06 * turn)), V(1, 0, 0), V(-1, -0.4, 0));
    holdAt(S, 'L', sh.clone().add(V(0.14, 0.05, 0.34)), V(0, 1, 0), V(0.7, -0.7, 0));
    S.look(V(-0.15, -0.05, 1), -0.05);
    return { helmet: head(S), rifle: rifleAt(S, 'back') };
  }));
  C.push(rifleClip('crewflinch', 8, { loop: false }, (S, f) => {
    const d = S.d, u = f / 7, k = Math.sin(Math.PI * Math.min(1, u * 1.3));
    S.b.hips.position.y -= d.hipY * (0.22 + 0.1 * k); S.eul('spine', 0.35 + 0.25 * k, 0.3 * k, 0); S.eul('chest', 0.12 + 0.1 * k, 0.2 * k, 0);
    S.upd();
    plantFeet(S, [{ x: d.hipX * 1.2, y: d.ankleY, z: 0.12, yaw: 0.2, pole: V(0.3, 0, 1) }, { x: -d.hipX * 1.2, y: d.ankleY, z: -0.1, yaw: -0.2, pole: V(-0.3, 0, 1) }]);
    S.upd();
    S.look(V(0.9 * k, -0.2 - 0.3 * k, 1 - 0.6 * k));
    S.upd();
    const hd = S.wpos('head', V()), hq = S.wquat('head');
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const ear = hd.clone().add(V(sx * 0.085, 0.05, 0.0).applyQuaternion(hq));
      const rest = S.wpos('shin' + s, V()).add(V(sx * 0.02, 0.06, 0.05));
      S.ik('upperArm' + s, 'foreArm' + s, 'hand' + s, rest.lerp(ear, k), V(sx * 0.9, -0.2, 0.2));
    }
    return { helmet: head(S), rifle: rifleAt(S, 'back') };
  }));
  // ---- the officer: leading the advance with an arm forward, the field glasses, pointing the way
  C.push(rifleClip('offwalk', 16, { stride: 1.5 }, (S, f) => {
    const p = f / 16; const feet = gait(S, p, { stride: 1.5, duty: 0.6, lift: 0.1, bob: 0.025, drop: 0.025, lean: 0.05 }); plantFeet(S, feet);
    S.upd();
    const wave = Math.sin(TAU * p);
    S.eul('upperArmR', -1.45 - 0.12 * wave, 0, -0.25); S.eul('foreArmR', -0.3 - 0.15 * Math.max(0, wave), 0, 0);
    S.eul('upperArmL', 0.25 * Math.sin(TAU * p + Math.PI) + 0.05, 0, 0.12); S.eul('foreArmL', -0.35, 0, 0);
    const pistol = inHand(S, 'R', new THREE.Matrix4().makeRotationX(Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0)));
    S.look(V(0.25 * Math.sin(TAU * p * 0.5), -0.05, 1));
    return { helmet: head(S), pistol };
  }));
  C.push(rifleClip('offbino', 8, {}, (S, f) => {
    standBase(S, f, 8, { lean: 0.02 });
    S.upd();
    S.look(V(0.06 * Math.sin(TAU * f / 8), 0.02, 1));
    S.upd();
    const hd = S.wpos('head', V()), hq = S.wquat('head');
    const eyes = hd.clone().add(V(0, 0.075, 0.13).applyQuaternion(hq));
    const fwd = V(0, 0, 1).applyQuaternion(hq);
    holdAt(S, 'L', eyes.clone().add(V(0.034, -0.005, 0.1).applyQuaternion(hq)), fwd, V(0.8, -0.6, -0.3));
    holdAt(S, 'R', eyes.clone().add(V(-0.034, -0.005, 0.1).applyQuaternion(hq)), fwd, V(-0.8, -0.6, -0.3));
    const bino = new THREE.Matrix4().makeRotationFromQuaternion(hq).setPosition(eyes.clone().add(V(0, -0.01, 0.06).applyQuaternion(hq)));
    return { helmet: head(S), bino };
  }));
  C.push(rifleClip('offpoint', 8, {}, (S, f) => {
    standBase(S, f, 8, { lean: 0.03 });
    S.upd();
    const k = Math.sin(TAU * f / 8);
    S.eul('upperArmL', -1.5 - 0.1 * k, 0, 0.35); S.eul('foreArmL', -0.12, 0, 0);
    S.eul('upperArmR', 0.05, 0, -0.1); S.eul('foreArmR', -0.4, 0, 0);
    const pistol = inHand(S, 'R', new THREE.Matrix4().makeRotationX(Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0)));
    S.look(V(0.3, 0, 1));
    return { helmet: head(S), pistol };
  }));
  // ---- the tank commander, standing in the cupola: the hands on the hatch ring, looking out
  C.push(rifleClip('hatch', 16, {}, (S, f) => {
    const p = f / 16, d = S.d;
    standBase(S, 0, 16);
    S.upd();
    const sh = S.wpos('chest', V());
    holdAt(S, 'L', sh.clone().add(V(0.3, -0.3, 0.12)), V(0, 0, 1), V(1, -0.2, -0.4));
    holdAt(S, 'R', sh.clone().add(V(-0.3, -0.3, 0.12)), V(0, 0, 1), V(-1, -0.2, -0.4));
    S.look(V(Math.sin(TAU * p) * 0.7, -0.02, Math.cos(TAU * p * 0.5) * 0.4 + 0.7));
    void d;
    return { crewcap: head(S) };
  }));
  return C;
}

// the clips each kit plays, by its own name for what it is doing
export const KIT = {
  rifle: { walk: 'walk', run: 'run', stand: 'stand', aim: 'aim', fire: 'fire', kneel: 'kneel', kneelaim: 'kneelaim', kneelfire: 'kneelfire', prone: 'prone', proneaim: 'proneaim', pronefire: 'pronefire', cower: 'cower', dig: 'dig', rout: 'rout', charge: 'charge' },
  crew: { walk: 'walk', run: 'run', stand: 'crewready', ready: 'crewready', load: 'crewload', lay: 'crewlay', flinch: 'crewflinch', cower: 'cower', rout: 'rout' },
  officer: { walk: 'offwalk', run: 'run', stand: 'offpoint', bino: 'offbino', point: 'offpoint', cower: 'cower', rout: 'rout' },
  tanker: { stand: 'hatch', hatch: 'hatch' },
};
export const DIE = ['die1', 'die2', 'die3'];
export { frameMat, holdAt, inHand, SI as SLOT_INDEX };
