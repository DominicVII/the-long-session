// Equipment held as people hold it. The realistic hands are a single bone each (no fingers to close), so a grip is two
// things: the handle sits in the palm, where the curled fingers would close on it, and the arms are set by a two-bone
// solve (as anim.js sets the legs) so that each hand reaches its place on a stick, a bat, a paddle or a ball.
// Run after the body's pose for the frame (Animator.update and any sport pose on top of it).
import * as THREE from 'three';

const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _G = new THREE.Vector3(), _E2 = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _p = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

// the middle of the palm, in the hand bone's own frame (bone frames are world-aligned at rest: with the arm hanging,
// -y runs down the fingers, +z ahead, +x to the body's left); the palm faces in, toward the body
export function palm(rig, side, out = new THREE.Vector3()) {
  const sc = rig.dims?.sc ?? 1;
  return out.set((side === 'L' ? -1 : 1) * 0.012 * sc, -0.08 * sc, 0.014 * sc);
}

// turn a bone by a rotation given in world space, keeping its parent where it is
function turnBone(bone, q) {
  bone.getWorldQuaternion(_qw); bone.parent.getWorldQuaternion(_qp);
  _qw.premultiply(q); bone.quaternion.copy(_qp.invert().multiply(_qw));
  bone.updateMatrixWorld(true);
}

// turn the wrist so that a tool held in that hand points its own axis (a direction in the tool's frame) along a world
// direction; the hand stays where it is, and the wrist goes no further than maxBend (radians) in one go
export function pointTool(rig, side, tool, axis, dirWorld, maxBend = 1.2) {
  const ha = rig.bones?.['hand' + side]; if (!ha || !ha.parent) return false;
  tool.updateMatrixWorld(true);
  _a.copy(axis).transformDirection(tool.matrixWorld); _b.copy(dirWorld).normalize();
  _q.setFromUnitVectors(_a, _b);
  const ang = 2 * Math.acos(Math.min(1, Math.abs(_q.w)));
  if (ang > maxBend) _q.slerp(_qp.identity(), 1 - maxBend / ang);
  turnBone(ha, _q.clone());
  return true;
}

// put the palm of one hand (side 'L' or 'R') at a point in the world: the elbow bends toward pole (a world direction:
// for most reaches down, out and a little back), and goes no further than the arm will
export function reach(rig, side, target, pole) {
  const b = rig.bones || {}, up = b['upperArm' + side], fo = b['foreArm' + side], ha = b['hand' + side];
  if (!up || !fo || !ha || !up.parent) return false;
  up.parent.updateWorldMatrix(true, false); up.updateMatrixWorld(true);
  up.getWorldPosition(_S); fo.getWorldPosition(_E); ha.localToWorld(palm(rig, side, _G));
  const a = _S.distanceTo(_E), c = _E.distanceTo(_G);
  _d.subVectors(target, _S); let dist = _d.length(); if (dist < 1e-4 || a < 1e-4 || c < 1e-4) return false;
  _d.divideScalar(dist);
  dist = Math.min(Math.max(dist, Math.abs(a - c) + 0.01), (a + c) * 0.999);
  // the elbow: in the plane of the shoulder, the target and the pole
  _n.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_n.lengthSq() < 1e-8) _n.set(0, -1, 0).addScaledVector(_d, _d.y);
  _n.normalize();
  const x = (a * a - c * c + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, a * a - x * x));
  _E2.copy(_S).addScaledVector(_d, x).addScaledVector(_n, h);
  // the upper arm onto the elbow, then the forearm (and the hand with it) onto the target
  turnBone(up, _q.setFromUnitVectors(_a.subVectors(_E, _S).normalize(), _b.subVectors(_E2, _S).normalize()));
  fo.getWorldPosition(_E); ha.localToWorld(palm(rig, side, _G));
  turnBone(fo, _q.setFromUnitVectors(_a.subVectors(_G, _E).normalize(), _b.subVectors(target, _E).normalize()));
  return true;
}

// the usual pole for a reach in front of the body: elbows down, out to their own side and a touch back (from the body's
// own axes in the world, so a body inside a turned group is right too)
export function elbowPole(mesh, side, out = new THREE.Vector3()) {
  const e = mesh.matrixWorld.elements, s = side === 'L' ? 1 : -1;
  _a.set(e[0], e[1], e[2]).normalize(); _b.set(e[8], e[9], e[10]).normalize();
  return out.set(0, -1, 0).addScaledVector(_a, s * 0.55).addScaledVector(_b, -0.3).normalize();
}

// point a tool's local +y along dir from a point, its local +z as near to `up` as it will go (in its parent's frame)
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function aim(tool, from, dir, up = Y) {
  _y.copy(dir).normalize(); _z.copy(up).addScaledVector(_y, -up.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize(); _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z); tool.quaternion.setFromRotationMatrix(_m); tool.position.copy(from);
}

// lay a tool along a line in its holder's own frame: its local +y from `from` toward `to`, its butt at `from`
export function lay(tool, from, to, roll = 0) {
  _p.subVectors(to, from).normalize();
  tool.position.copy(from);
  tool.quaternion.setFromUnitVectors(Y, _p);
  if (roll) tool.quaternion.multiply(_q.setFromAxisAngle(Y, roll));
}

// a point given in a body's own frame (x to its left, y up, z ahead), in the world
export const toWorld = (mesh, x, y, z, out = new THREE.Vector3()) => mesh.localToWorld(out.set(x, y, z));

// hold something in one hand: a paddle or racket's handle (its local -y end) in the palm, the blade out past the fist
export function inHand(rig, side, tool, { tilt = 0 } = {}) {
  const hand = rig.bones?.['hand' + side]; if (!hand) return false;
  const g = new THREE.Group(); g.add(tool); hand.add(g);
  g.position.copy(palm(rig, side));
  // the handle across the palm, the way a fist closes on it, then tipped up out of the fist
  g.rotation.set(Math.PI / 2 - 0.35 + tilt, 0, 0);
  return g;
}

// ------------------------------------------------------------------ the sports
// Everything below works in the body's own frame (x to its left, y up, z ahead); the stick and bat are children of the
// figure (rig.mesh), the ball a child of the field's group.
const _h = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _w = new THREE.Vector3(), _pl = new THREE.Vector3(), _dir = new THREE.Vector3(), _bd = new THREE.Vector3(), _k = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const via = (a, b, c, e) => (e < 0.5 ? lerp(a, b, e * 2) : lerp(b, c, e * 2 - 1));
function hipsLocal(rig, out) { rig.mesh.updateMatrixWorld(true); rig.bones.hips.getWorldPosition(out); return rig.mesh.worldToLocal(out); }
const reachLocal = (rig, side, p) => reach(rig, side, rig.mesh.localToWorld(_w.copy(p)), elbowPole(rig.mesh, side, _pl));

// reach one hand to a point given in the body's own frame
export const reachTo = (rig, side, x, y, z) => reachLocal(rig, side, _k.set(x, y, z));

// a hockey stick: a shaft (unit length up +y, scaled to the reach) and a blade, both laid each frame
export function makeStick({ shaft = 0xb98a52, blade = 0x15171c, goalie = false } = {}) {
  const tapeM = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.85 });
  const sh = new THREE.Group(), wood = new THREE.Mesh(new THREE.BoxGeometry(goalie ? 0.036 : 0.03, 1, 0.022).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: shaft, roughness: 0.5 }));
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 10).translate(0, 0.055, 0), tapeM);
  sh.add(wood, knob); wood.castShadow = true;
  // the blade: heel at the origin, toe up +y, standing on its edge (+z up), taped
  const bl = new THREE.Group(), bw = goalie ? 0.4 : 0.31, bh = goalie ? 0.09 : 0.065;
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.014, bw, bh).translate(0, bw / 2, bh / 2), new THREE.MeshStandardMaterial({ color: blade, roughness: 0.8 }));
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.016, bw * 0.7, bh * 0.8).translate(0, bw * 0.55, bh * 0.45), tapeM);
  bl.add(face, tape); face.castShadow = true;
  // a goalie's shaft widens into the paddle for its last two feet above the blade (his stick is always 1.35 long)
  if (goalie) sh.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.64, 0.024).translate(0, 1.03, 0), face.material));
  return { shaft: sh, wood, blade: bl, goalie, puck: new THREE.Vector3() };
}
// the stick in both hands: the top hand on the butt in front of the belt, the bottom hand a forearm down the shaft, the
// blade flat on the ice on the forehand side (shoots 'R': blade to the right, left hand on top). reachOut moves the blade
// out (below 1) or in toward the skates; lift raises it off the ice (a shot's follow-through); wide swings it across.
// A goalie holds his in the blocker hand just above the paddle, the blade flat in front of his skates.
export function holdStick(rig, S, { shoots = 'R', reachOut = 1, lift = 0, wide = 0 } = {}) {
  if (!rig.bones?.hips) return;
  const s = shoots === 'L' ? 1 : -1, top = s < 0 ? 'L' : 'R', bot = top === 'L' ? 'R' : 'L', hp = hipsLocal(rig, _h);
  if (S.goalie) {
    const heel = _t2.set(-0.05, 0.03, hp.z + 0.5);
    _dir.set(0.06, -0.93, 0.36).normalize();   // from the butt down to the blade, the butt up and back toward the body
    aim(S.shaft, _k.copy(heel).addScaledVector(_dir, -1.35), _dir); S.wood.scale.y = 1.35;
    aim(S.blade, heel, _bd.set(1, 0, 0.1).normalize(), Y);   // the toe across to the glove side
    reachLocal(rig, 'R', _t1.copy(heel).addScaledVector(_dir, -0.66));
    S.puck.set(-0.05 + 0.2, 0.035, hp.z + 0.62);
    return;
  }
  _t1.set(-s * 0.1, hp.y + 0.05, hp.z + 0.3);
  const heel = _t2.set(s * (0.34 + wide), 0.03 + lift, hp.z + 0.98 * reachOut);
  _dir.subVectors(heel, _t1); const L = _dir.length(); _dir.divideScalar(L);
  aim(S.shaft, _k.copy(_t1).addScaledVector(_dir, -0.07), _dir); S.wood.scale.y = L + 0.07;
  aim(S.blade, heel, _bd.set(s * 0.5, 0, 0.86).normalize(), Y);
  reachLocal(rig, top, _t1);
  reachLocal(rig, bot, _k.copy(_t1).addScaledVector(_dir, 0.42));
  // where the puck rides: off the middle of the blade, on the forehand face
  S.puck.copy(heel).addScaledVector(_bd, 0.17).add(_k.set(-s * 0.06, 0, 0.035)); S.puck.y = 0.035 + lift * 0.6;
}
// a stick up in one hand over the head (a goal), the other fist up beside it
export function raiseStick(rig, S, t = 0) {
  if (!rig.bones?.hips) return;
  const k = (rig.dims?.height ?? 1.8) / 1.8, hy = 2.05 * k + Math.sin(t * 6) * 0.04;
  reachLocal(rig, 'R', _t1.set(-0.2, hy, 0.12));
  reachLocal(rig, 'L', _k.set(0.24, hy - 0.06, 0.1));
  _dir.set(-0.32, 0.9, 0.3).normalize();
  aim(S.shaft, _k.copy(_t1).addScaledVector(_dir, -0.25), _dir); S.wood.scale.y = 1.4;
  aim(S.blade, _t2.copy(_k).addScaledVector(_dir, 1.4), _bd.set(-0.5, 0.2, 0.84).normalize(), Y);
}

// a bat in both hands, for a batter with the pitcher on his glove side (bats 'R': the pitcher on his left). sw runs
// through the swing: 0 the stance, the bat up over the back shoulder; 0.25 the launch, barrel back toward the catcher;
// 0.5 contact, level over the plate; 0.75 extension toward the pitcher; 1 the finish, wrapped round behind the shoulders.
// back (0..1) carries the finished bat back to the stance for the next pitch.
const BAT = [   // sw, knob (x, y, z), barrel direction
  [0, [-0.16, 1.38, 0.0], [-0.42, 0.8, -0.42]],
  [0.25, [-0.12, 1.12, 0.18], [-0.86, 0.22, 0.12]],
  [0.5, [0.02, 1.0, 0.34], [-0.05, 0.05, 1]],
  [0.75, [0.2, 1.08, 0.3], [0.86, 0.16, 0.32]],
  [1, [0.22, 1.4, 0.02], [0.12, 0.55, -0.82]],
];
const _kn = new THREE.Vector3(), _kd = new THREE.Vector3(), _k0 = new THREE.Vector3(), _d0 = new THREE.Vector3();
function batKey(sw, knob, dir) {
  const v = Math.min(1, Math.max(0, sw)); let j = 0; while (j < BAT.length - 2 && v > BAT[j + 1][0]) j++;
  const A = BAT[j], B = BAT[j + 1], e = ease((v - A[0]) / (B[0] - A[0]));
  knob.set(lerp(A[1][0], B[1][0], e), lerp(A[1][1], B[1][1], e), lerp(A[1][2], B[1][2], e));
  dir.set(lerp(A[2][0], B[2][0], e), lerp(A[2][1], B[2][1], e), lerp(A[2][2], B[2][2], e)).normalize();
}
export function holdBat(rig, bat, sw, { bats = 'R', back = 0, waggle = 0 } = {}) {
  if (!rig.bones?.hips) return;
  const s = bats === 'R' ? 1 : -1, k = (rig.dims?.height ?? 1.8) / 1.8;
  rig.mesh.updateMatrixWorld(true);
  batKey(sw, _kn, _kd);
  if (back > 0) { batKey(0, _k0, _d0); const e = ease(back); _kn.lerp(_k0, e); _kd.lerp(_d0, e).normalize(); }
  if (waggle) { _kd.x += Math.sin(waggle) * 0.08; _kd.z += Math.cos(waggle * 0.7) * 0.06; _kd.normalize(); }
  _kn.x *= s; _kd.x *= s; _kn.y *= k;
  aim(bat, _kn, _kd, _bd.set(0, 1, 0));
  const bottom = s > 0 ? 'L' : 'R', topH = s > 0 ? 'R' : 'L';
  reachLocal(rig, bottom, _t1.copy(_kn).addScaledVector(_kd, 0.03));
  reachLocal(rig, topH, _t2.copy(_kn).addScaledVector(_kd, 0.115));
}
// the bat dropped where the batter stood, when he runs
export function dropBat(bat, x, z, yaw = 0.6) { bat.position.set(x, 0.035, z); bat.rotation.set(0, yaw, Math.PI / 2, 'YXZ'); }

// a ball held in both hands at a point of the body's own frame (in front of the chest, for a pass or a catch): the
// palms either side of it
export function holdBall(rig, at, r = 0.13) {
  reachLocal(rig, 'L', _k.set(at.x + r * 0.95, at.y - r * 0.1, at.z - r * 0.25));
  reachLocal(rig, 'R', _k.set(at.x - r * 0.95, at.y - r * 0.1, at.z - r * 0.25));
}
// a dribble: the ball goes down from the hand to the floor and back up into it, at the side and ahead; out is where the
// ball is, in the body's frame
export function dribble(rig, t, rate = 1.25, side = 'R', out = new THREE.Vector3()) {
  const s = side === 'R' ? -1 : 1, k = (rig.dims?.height ?? 1.8) / 1.8, ph = (t * rate) % 1, up = Math.abs(Math.cos(Math.PI * ph));
  const y = 0.122 + up * 0.72 * k;
  out.set(s * 0.26, y, 0.42);
  // the hand rides the top of the ball while it is high and waits for it at the top of the bounce
  reachLocal(rig, side, _k.set(s * 0.26, Math.max(y + 0.125, 0.8 * k), 0.4));
  return out;
}
// a ball tucked under the arm against the ribs, its point ahead, the hand over its front end
export function tuck(rig, side = 'R', out = new THREE.Vector3()) {
  const s = side === 'R' ? -1 : 1, k = (rig.dims?.height ?? 1.8) / 1.8;
  out.set(s * 0.17, 1.06 * k, 0.14);
  reachLocal(rig, side, _k.set(s * 0.15, 1.0 * k, 0.28));
  return out;
}
