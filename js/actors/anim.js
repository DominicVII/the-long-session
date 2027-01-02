// Procedural animation: locomotion with foot IK, look-at, breathing, blinking, talking, sitting,
// kneeling, staggering, driving and a few gestures. No keyframes: every pose is computed.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp, wrapAngle, hashStr } from '../util.js';
import { stepLength, gaitWeights, sampleLeg, pelvisHeight, contactPoses, swingScale, footHeight, footRoll } from './gait.js';
import { Face52Controller } from './face52.js';
import { ClipBlender, BodyPhysics, Inertializer, PoseSearchMatcher } from './mocap.js';
import { SpringBoneSystem } from './spring_bones.js';

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _e = new THREE.Euler();
// JAP-72: scratch for the leg IK, reused every solve instead of allocating per leg per frame
const _ikPole = new THREE.Vector3(), _ikSide = new THREE.Vector3(), _ikK = new THREE.Vector3(), _ikYt = new THREE.Vector3(), _ikZt = new THREE.Vector3(), _ikXt = new THREE.Vector3(),
  _ikYs = new THREE.Vector3(), _ikZs = new THREE.Vector3(), _ikXs = new THREE.Vector3(), _ikZf = new THREE.Vector3(), _ikYf = new THREE.Vector3(), _ikXf = new THREE.Vector3(),
  _ikQT = new THREE.Quaternion(), _ikQS = new THREE.Quaternion(), _ikQF = new THREE.Quaternion();
const _LEGS = [['thighL', 'shinL', 'footL', 1, 0], ['thighR', 'shinR', 'footR', -1, 0.5]];
const _leg = () => ({ u: 0, h: 0, k: 0, f: 0, stance: true });
const _lock = () => ({ on: false, x: 0, z: 0, ox: 0, oz: 0 });
const _ikNorm = new THREE.Vector3(0, 1, 0), _ikTanF = new THREE.Vector3(), _ikTanR = new THREE.Vector3();
const _ikTarget = () => ({ th: '', sh: '', ft: '', side: 1, x: 0, y: 0, z: 0, pitch: 0, gy: 0, nx: 0, ny: 1, nz: 0 });
const FWD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

function basisQuat(X, Y, Z, out) { _m.makeBasis(X, Y, Z); return out.setFromRotationMatrix(_m); }

const POSE_BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'eyeL', 'eyeR', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

const _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bq2 = new THREE.Quaternion(), _bq3 = new THREE.Quaternion(), _be = new THREE.Euler();
// Sword salute wrist orientation, in the body's frame: +z (the thumb side) up and forward,
// the fingers (-y) across toward the body's left.
const _swordWrist = (() => {
  const z = new THREE.Vector3(-0.18, 0.86, 0.48).normalize();
  const y = new THREE.Vector3(-1, 0, 0);
  y.addScaledVector(z, -y.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
})();

// The figure has no finger bones. While the sabre is drawn, curl the right hand's vertices
// around the grip once, and restore the open hand when it is sheathed.
function swordHand(A, closed) {
  const mesh = A.rig?.mesh, hand = A.rig?.bones?.handR;
  const cur = A._swordHand;
  if (cur && (!closed || cur.geo !== mesh?.geometry)) {
    const pos = cur.geo.attributes.position;
    for (let j = 0; j < cur.idx.length; j++) pos.setXYZ(cur.idx[j], cur.open[j * 3], cur.open[j * 3 + 1], cur.open[j * 3 + 2]);
    pos.needsUpdate = true;
    A._swordHand = null;
  }
  if (!closed || A._swordHand || !mesh?.geometry || !hand || !mesh.skeleton) return;
  const geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const hi = mesh.skeleton.bones.indexOf(hand);
  if (!pos || !si || !sw || hi < 0 || pos.isInterleavedBufferAttribute) return;
  const toHand = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[hi], mesh.bindMatrix);
  const fromHand = toHand.clone().invert();
  const sc = A.rig.dims?.sc || 1, idx = [], open = [], shut = [], v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k);
    if (w < 0.5) continue;
    o.fromBufferAttribute(pos, i); v.copy(o).applyMatrix4(toHand);
    const x = v.x / sc, y = v.y / sc, z = v.z / sc;
    // gather the spread fingers together
    const gather = clamp((-y - 0.035) / 0.05, 0, 1);
    let nx = x, ny = y, nz = z + (0.014 - z) * 0.62 * gather;
    const knuckle = 0.072, along = -y;
    if (along > knuckle) {
      const R = 0.034, theta = Math.min((along - knuckle) / R, 3.9);
      // back of the hand is -x; the fingers curl toward the palm (+x) and around the grip
      const r = Math.max(0.012, R - (x + 0.012));
      nx = 0.022 - r * Math.cos(theta);
      ny = -knuckle - r * Math.sin(theta);
    }
    v.set(x + (nx - x) * Math.min(1, w), y + (ny - y) * Math.min(1, w), z + (nz - z) * Math.min(1, w)).multiplyScalar(sc).applyMatrix4(fromHand);
    idx.push(i); open.push(o.x, o.y, o.z); shut.push(v.x, v.y, v.z);
  }
  for (let j = 0; j < idx.length; j++) pos.setXYZ(idx[j], shut[j * 3], shut[j * 3 + 1], shut[j * 3 + 2]);
  pos.needsUpdate = true;
  A._swordHand = { geo, idx, open };
}

export class Animator {
  constructor(rig, { gait = 0.5, seed = 1 } = {}) {
    this.rig = rig; this.b = rig.bones; this.d = rig.dims; this.mesh = rig.mesh;
    // Citizen ids can be strings (for example Bureau staff). Convert them deterministically before seeding the animation.
    if (typeof seed !== 'number' || !Number.isFinite(seed)) {
      const numeric = typeof seed === 'string' && seed.trim() !== '' ? Number(seed) : NaN;
      seed = Number.isFinite(numeric) ? numeric : seed != null ? hashStr(String(seed)) : 1;
    }
    this.gait = gait; this.t = (seed % 100) * 0.37;
    this.phase = (seed % 13) / 13; this.walk = 0; this.run = 0; this.speed = 0;
    this.lean = 0; this.bank = 0; this.prevYaw = null; this.turn = 0;
    this.sit = 0; this.kneel = 0; this.drive = 0; this.talk = 0; this.clap = 0; this.wave = 0; this.salute = 0; this.write = 0; this.point = 0; this.hand = 0;
    this.stag = 0; this.stagDir = new THREE.Vector3();
    this.look = new THREE.Vector2(); this.lookW = 0;
    this.blinkT = 1 + (seed % 7) * 0.4; this.blink = 0; this.blinkDur = 0.16; this.doubleBlink = false;
    this.eye = new THREE.Vector2(); this.eyeTargetX = 0; this.eyeTargetY = 0; this.saccT = 0.8 + (seed % 5) * 0.3; this.sacc = new THREE.Vector2(); this.seedN = seed % 97;
    this.idleT = 3 + (seed % 5); this.idlePose = 0; this.idleTarget = 0;
    this.face52 = new Face52Controller(seed);
    this.clips = new ClipBlender();
    this.physics = new BodyPhysics();
    this.inertializer = new Inertializer(POSE_BONES);
    this.motionMatcher = new PoseSearchMatcher();
    this.springs = new SpringBoneSystem(rig, seed);
    this._prevSeated = false;
    this._lookOverride = null;
    // Shared documented human API (inherited automatically by every human on rig.js)
    const api = {
      playClip: (name, opts) => this.playClip(name, opts),
      stopClip: (name, fade) => this.stopClip(name, fade),
      setExpression: (nameOrWeights, weight) => this.setExpression(nameOrWeights, weight),
      setBlendshape: (name, weight) => this.setBlendshape(name, weight),
      setARKit: (weights) => this.setARKit(weights),
      speak: (textOrViseme, opts) => this.speak(textOrViseme, opts),
      lookAt: (target) => this.lookAt(target),
      ragdoll: (impulse, opts) => this.ragdoll(impulse, opts),
      applyImpact: (impulse, opts) => this.ragdoll(impulse, opts),
    };
    this.api = api;
    if (rig) { rig.api = api; Object.assign(rig, api); }
    this.T = {}; for (const n of POSE_BONES) this.T[n] = new THREE.Euler();
    this.hipOff = new THREE.Vector3();
    this.lock = [_lock(), _lock()]; this._ikOn = false; this.air = 0; this.hipBase = null; this.hipDrop = 0; this.hipX0 = this.b.hips.position.x;
    this._W = { walk: 1, run: 0, sprint: 0, runB: 0, sprB: 0, stanceF: 0.6 }; this._gl = _leg(); this._gr = _leg(); this._fa = [0, 0]; this._latM = [0, 0]; this.sideW = 0; this.backW = 0; this.sideDir = 1; this.strideYaw = 0;
    this.ik = true; this.lod = 0; this.snap = false;   // snap: the pose lands at once (baking a frame), no easing
    // own: the body eases from its own last pose, not from whatever was laid over it after (a grip, a twist, a crouch),
    // so a pose added on top each frame stays the size it was given and never builds up
    this.own = false; this._own = null;
    this.landT = 0;
  }

  // the length of one step this body takes at a speed (a stride is two)
  stepLen(sp) { const d = this.d; return stepLength(sp) * ((d.thigh + d.shin + d.ankle) / 0.9) * (0.95 + 0.1 * this.gait); }

  playClip(name, opts = {}) { if (this.inertializer) this.inertializer.trigger(Math.min(0.32, Math.max(0.12, opts.fade ?? 0.22))); return this.clips.play(name, opts); }
  stopClip(name, fade = 0.25) { if (this.inertializer) this.inertializer.trigger(Math.min(0.32, Math.max(0.12, fade))); this.clips.stop(name, fade); }
  setExpression(nameOrWeights, weight = 1) { this.face52.setExpression(nameOrWeights, weight); }
  setBlendshape(name, weight = 1) { if (name) this.face52.setARKit({ [name]: weight }); }
  setARKit(weights) { this.face52.setARKit(weights); }
  speak(textOrViseme, opts = {}) { this.face52.speak(textOrViseme, opts); }
  lookAt(target) { this._lookOverride = target || null; }
  ragdoll(impulse, opts = {}) { this.physics.applyImpact(impulse, opts); }
  applyImpact(impulse, opts = {}) { this.physics.applyImpact(impulse, opts); }

  stagger(dir, amt = 1) { this.stag = Math.min(1.2, this.stag + amt); this.stagDir.copy(dir).setY(0).normalize(); }

  // ctx: { vel:Vector3 (world), grounded, ground(x,z,yHint) => y, look: Vector3|null, mouth 0..1, sit/kneel/drive/talk/clap/wave/write targets 0..1, seatTop }
  update(dt, ctx) {
    const b = this.b, d = this.d, T = this.T, mesh = this.mesh;
    this.t += dt;
    for (const n of POSE_BONES) T[n].set(0, 0, 0);

    // ---- blend weights
    const speed = ctx.vel ? Math.hypot(ctx.vel.x, ctx.vel.z) : 0;
    this.speed = damp(this.speed, speed, 10, dt);
    const sp = this.speed;
    this.sit = damp(this.sit, ctx.sit || 0, 5, dt);
    this.kneel = damp(this.kneel, ctx.kneel || 0, 3.2, dt);
    this.drive = damp(this.drive, ctx.drive || 0, 6, dt);
    this.talk = damp(this.talk, ctx.talk || 0, 4, dt);
    this.clap = damp(this.clap, ctx.clap || 0, 6, dt);
    this.wave = damp(this.wave, ctx.wave || 0, 6, dt); this.salute = damp(this.salute, ctx.salute || 0, 16, dt);   // JAP-105: crisp snap up and down
    this.write = damp(this.write, ctx.write || 0, 5, dt);
    this.point = damp(this.point, ctx.point || 0, 5, dt);
    this.hand = damp(this.hand, ctx.hand || 0, 6, dt);
    const seated = Math.max(this.sit, this.drive);
    const stand = 1 - Math.max(seated, this.kneel);
    const moving = smooth(0.05, 0.6, sp) * stand, mv = moving;
    const W = gaitWeights(sp, this._W), runB = W.runB;
    this.walk = moving; this.run = runB;

    // turning and acceleration (for leaning)
    // the way the body faces, from its orientation itself: the same facing can be stored as other angle triples (a turn
    // can end stored as (-pi, pi, -pi), which faces straight ahead), and reading rotation.y alone then aims the feet
    // backwards and crosses the legs
    const mq = mesh.quaternion, yaw = Math.atan2(2 * (mq.x * mq.z + mq.w * mq.y), 1 - 2 * (mq.x * mq.x + mq.y * mq.y));
    this.yaw = yaw;
    if (this.prevYaw === null) this.prevYaw = yaw;
    const yr = wrapAngle(yaw - this.prevYaw) / Math.max(dt, 1e-3); this.prevYaw = yaw;
    this.turn = damp(this.turn, yr, 8, dt);
    this.bank = damp(this.bank, clamp(-this.turn * sp * 0.045, -0.3, 0.3) * moving, 6, dt);
    const acc = ctx.accel || 0;
    this.lean = damp(this.lean, clamp(acc * 0.025, -0.12, 0.2), 4, dt);

    // ---- locomotion cycle
    // (the stride itself: measured-style curves for a walk, a run and a sprint, blended by speed; see gait.js)
    // which way the body goes against the way it faces: ahead, backwards (the stride runs in reverse, as people
    // backpedal), off at an angle (the stride runs along the way the body goes, the hips turning with it and the
    // shoulders square), or sideways (a side-step: the leading foot steps out and the other closes in after it)
    const vx = ctx.vel ? ctx.vel.x : 0, vz = ctx.vel ? ctx.vel.z : 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const vF = vx * fx + vz * fz, vS = vx * fz - vz * fx, aF = Math.abs(vF), aS = Math.abs(vS);
    if (speed > 0.15) {
      const alpha = Math.atan2(vS, aF);   // how far off the facing (or off straight back) the body goes, toward its left
      this.backW = damp(this.backW, vF < -0.05 && aF > aS * 0.3 ? 1 : 0, 6, dt);
      this.sideW = damp(this.sideW, smooth(0.96, 1.4, Math.abs(alpha)) * (1 - smooth(2.5, 3.5, speed)), 6, dt);
      this.strideYaw = damp(this.strideYaw, clamp(this.backW > 0.5 ? -alpha : alpha, -1.05, 1.05), 6, dt);
      if (aS > 0.05) this.sideDir = vS > 0 ? 1 : -1;
    } else this.strideYaw = damp(this.strideYaw, 0, 4, dt);
    const sideW = this.sideW, sYaw = this.strideYaw * (1 - sideW) * moving;
    // a side-step's step: each foot moves this far a cycle (longer the quicker), so the feet go wide, then close
    const sideStep = (0.28 + 0.22 * clamp(sp, 0, 1.6)) * d.sc;
    const sc = d.sc, g = this.gait, stepLen = this.stepLen(Math.max(sp, 0.05)), cycleHz = lerp(sp / (2 * stepLen), sp / sideStep, sideW);
    if (moving > 0.01) this.phase = (this.phase + (this.backW > 0.5 ? -1 : 1) * cycleHz * dt + 1) % 1;
    const ph = this.phase, TAU = Math.PI * 2;
    contactPoses(W);
    const hs = swingScale(W, stepLen, d.thigh + d.shin); W.hTO *= hs; W.hTD *= hs;
    const gl = sampleLeg(ph, W, this._gl, hs), gr = sampleLeg((ph + 0.5) % 1, W, this._gr, hs);
    // the pelvis: it dips on the side of the swinging leg, turns with the leg going forward, and shifts over the
    // planted foot; the shoulders turn against it, the trunk leans into speed, and the head holds the eyes level
    const pp = ph - W.stanceF * 0.5;
    const roll = (0.065 * W.walk + 0.05 * W.run + 0.04 * W.sprint) * Math.cos(TAU * pp) * mv;
    const pyaw = -(0.07 * W.walk + 0.11 * W.run + 0.15 * W.sprint) * Math.cos(TAU * ph) * mv;
    const thor = (0.05 * W.walk + 0.08 * W.run + 0.12 * W.sprint) * Math.cos(TAU * ph) * mv;
    const shiftX = (0.022 * W.walk + 0.01 * W.run + 0.005 * W.sprint) * sc * Math.cos(TAU * pp) * mv;
    const runLean = (0.04 * W.walk + 0.12 * W.run + 0.2 * W.sprint) * mv;

    // ---- idle life: weight shift, breathing, occasional pose change
    this.idleT -= dt;
    if (this.idleT < 0) { this.idleT = 4 + Math.random() * 8; this.idleTarget = 0; }   // arms hang at the sides; no clasped hands held out in front
    this.idlePose = damp(this.idlePose, this.idleTarget * (1 - moving) * stand * (1 - this.talk), 2, dt);
    const breath = Math.sin(this.t * (moving > 0.5 ? 3.2 : 1.6));
    const shift = Math.sin(this.t * 0.37) * (1 - moving) * stand;

    // hips, trunk and head (off at an angle the hips turn part of the way to the stride and the trunk turns back)
    T.hips.y = pyaw + sYaw * 0.4;
    T.hips.z = this.bank + roll + shift * 0.03;
    T.hips.x = 0;
    T.spine.y = (thor - pyaw) * 0.6 - sYaw * 0.25; T.chest.y = (thor - pyaw) * 0.4 - sYaw * 0.15;
    T.spine.z = -roll * 0.6; T.chest.z = -roll * 0.3;
    T.spine.x = runLean + this.lean + 0.02;
    T.chest.x = breath * 0.012 - 0.02 * moving;
    T.neck.x = -runLean * 0.45; T.head.x = -runLean * 0.3;
    T.neck.y = -thor * 0.5; T.head.y = -thor * 0.5; T.head.z = -roll * 0.1;

    // arms: they swing against the legs (the left arm back as the left leg reaches forward); a walker's hang almost
    // straight, a runner's are bent near a right angle and pump, a sprinter's drive hard, hands to the chin in front
    // and past the hip behind, crossing a little toward the middle on the way forward
    const armL = Math.cos(ph * TAU), armR = -armL, fwdL = Math.max(0, -armL), fwdR = Math.max(0, -armR);
    const amp = ((0.2 + 0.1 * clamp(sp - 1, 0, 1.2)) * (0.8 + 0.4 * g) * W.walk + 0.55 * W.run + 0.78 * W.sprint) * mv;
    const ctr = 0.04 * W.walk + 0.06 * W.run + 0.0 * W.sprint;
    T.upperArmL.x = ctr + armL * amp; T.upperArmR.x = ctr + armR * amp;
    const elb = (0.08 + 0.12 * mv) * W.walk + (0.08 + 1.34 * mv) * W.run + (0.08 + 1.42 * mv) * W.sprint, eSw = (0.3 * W.walk + 0.18 * W.run + 0.26 * W.sprint) * mv * 0.5;
    T.foreArmL.x = -(elb - armL * eSw); T.foreArmR.x = -(elb - armR * eSw);
    T.upperArmL.z = 0.1 + 0.06 * runB * mv - 0.07 * fwdL * runB * mv; T.upperArmR.z = -(0.1 + 0.06 * runB * mv - 0.07 * fwdR * runB * mv);
    T.foreArmL.y = -0.22 * fwdL * runB * mv; T.foreArmR.y = 0.22 * fwdR * runB * mv;
    T.handL.z = 0.1; T.handR.z = -0.1;
    // legs: the stride's thigh, knee and foot at every distance; tucked up in the air. The thighs undo the pelvis's turn
    // and dip, so the knees keep to the line of travel
    const air = this.air = damp(this.air, ctx.grounded === false ? stand : 0, 8, dt);
    // a side-step, in the direction of travel: a planted foot keeps its spot while the body passes over it, and a lifted
    // one swings across to land ahead; the leading foot works out wide of its hip and the other in, so the feet go apart,
    // then together, and never cross
    const sStep = sp / Math.max(cycleHz, 1e-3), sD = W.stanceF * sStep, hX = 1.04 * d.hipX, del = Math.max(0, 0.15 * sc - 2 * hX + sStep / 2);
    const sideK = sideW * mv * (1 - air);
    let sideH = 0;
    for (let li = 0; li < 2; li++) {
      const LG = _LEGS[li], s = li === 0 ? gl : gr, lead = LG[3] === this.sideDir;
      const swing = s.u < 0.5 ? 0 : Math.sin(Math.PI * (s.u - 0.5) * 2), ss = sideK * swing;
      const e = s.u < 0.5 ? 0 : (s.u - 0.5) * 2, r = (lead ? del : -del) / 2 + (s.u < 0.5 ? sD / 2 - sD * s.u * 2 : -sD / 2 + sD * e * e * (3 - 2 * e));
      const latM = this.sideDir * r * sideK;   // metres toward the body's left
      // the stride's thigh, knee and foot, lifted for a side-step's swing and a little bent in the knees throughout
      const h = lerp(s.h * mv * (1 - sideW) + 0.32 * ss + 0.06 * sideK, LG[3] > 0 ? 0.6 : 0.2, air), k = lerp(s.k * mv * (1 - sideW) + 0.75 * ss + 0.12 * sideK, 0.7, air), fa = s.f * mv * (1 - air) * (1 - sideW);
      const E = d.thigh * Math.cos(h) + d.shin * Math.cos(h - k), abd = Math.asin(clamp(latM / Math.max(E, 0.3), -0.7, 0.7));
      T[LG[0]].x = -h; T[LG[1]].x = k; T[LG[2]].x = fa + h - k;
      T[LG[0]].y = -pyaw + sYaw * 0.6; T[LG[0]].z = -roll + abd;
      this._fa[li] = fa; this._latM[li] = latM;
      if (s.stance) sideH = Math.max(sideH, E * Math.cos(abd) + d.ankle);
    }
    // the hips' rise and fall: what keeps the planted foot on the ground through the stride (the stride itself, so not eased)
    const bobY = (lerp(pelvisHeight(gl, gr, W, d, cycleHz), sideH || d.thigh + d.shin + d.ankle, sideW) - (d.thigh + d.shin + d.ankle)) * mv * (1 - air);
    // idle pose 1: hands clasped in front
    if (this.idlePose > 0.01) {
      const k = this.idlePose;
      T.upperArmL.x += -0.32 * k; T.upperArmR.x += -0.32 * k; T.upperArmL.z += -0.2 * k; T.upperArmR.z += 0.2 * k;
      T.foreArmL.x += -0.9 * k; T.foreArmR.x += -0.9 * k; T.foreArmL.y += -0.6 * k; T.foreArmR.y += 0.6 * k;
    }
    // talking gestures
    if (this.talk > 0.01) {
      const k = this.talk * stand + this.talk * seated * 0.6, tt = this.t;
      // gestures start from the arms at the sides: now and then one hand comes up a little to make a point, then drops
      const beatL = Math.pow(Math.max(0, Math.sin(tt * 0.9 + Math.sin(tt * 0.37) * 2)), 3), beatR = Math.pow(Math.max(0, Math.sin(tt * 1.1 + 1.9 + Math.sin(tt * 0.53))), 3);
      T.upperArmL.x += -0.1 * beatL * k; T.upperArmR.x += -0.14 * beatR * k;
      T.foreArmL.x += -0.55 * beatL * k; T.foreArmR.x += -0.65 * beatR * k;
      T.foreArmL.y += -0.15 * beatL * k; T.foreArmR.y += 0.15 * beatR * k;
      T.handL.x += -0.15 * k * beatL; T.handR.x += -0.15 * k * beatR;
      T.head.x += Math.sin(tt * 4.3) * 0.035 * k; T.head.z += Math.sin(tt * 1.7) * 0.03 * k;
      T.chest.y += Math.sin(tt * 1.1) * 0.05 * k;
    }
    // clap
    if (this.clap > 0.01) {
      const k = this.clap, c = Math.max(0, Math.sin(this.t * 14));
      T.upperArmL.x += -0.55 * k; T.upperArmR.x += -0.55 * k; T.upperArmL.z += -0.25 * k; T.upperArmR.z += 0.25 * k;
      T.foreArmL.x += -1.35 * k; T.foreArmR.x += -1.35 * k; T.foreArmL.y += (-0.75 + c * 0.25) * k; T.foreArmR.y += (0.75 - c * 0.25) * k;
    }
    // wave (right hand)
    if (this.wave > 0.01) {
      const k = this.wave;
      T.upperArmR.z += -2.3 * k; T.upperArmR.x += -0.25 * k; T.foreArmR.x += -0.25 * k; T.foreArmR.z += Math.sin(this.t * 9) * 0.45 * k;
    }
    // salute (the right hand up to the brow, the elbow out to the side)
    if (this.salute > 0.01) {   // JAP-105: crisp military salute: upper arm out and forward, forearm across, fingertips to the brow
      const k = this.salute, e = k * k * (3 - 2 * k);
      const set = (o, key, v) => { o[key] = o[key] + (v - o[key]) * e; };
      if (this.rig?.cutlass) {   // wearing the cutlass: the sword salute, hilt to the chin, blade upright before the face
        set(T.upperArmR, 'x', -0.75); set(T.upperArmR, 'y', 0.15); set(T.upperArmR, 'z', -0.2);
        set(T.foreArmR, 'x', -1.75); set(T.foreArmR, 'y', -0.35); set(T.foreArmR, 'z', 0.1);
        set(T.handR, 'x', 0.1); set(T.handR, 'z', 0);
      } else {
        set(T.upperArmR, 'x', -1.2); set(T.upperArmR, 'y', 0.3); set(T.upperArmR, 'z', -0.8);
        set(T.foreArmR, 'x', -2.2); set(T.foreArmR, 'y', -0.6); set(T.foreArmR, 'z', 0.3);
        set(T.handR, 'x', -0.15); set(T.handR, 'z', -0.1);
      }
      T.chest.x += -0.02 * e;   // stands tall
    }
    // point (right hand forward)
    if (this.point > 0.01) { const k = this.point; T.upperArmR.x += -1.35 * k; T.foreArmR.x += 0.1 * k; T.upperArmR.z += 0.1 * k; }

    // ---- rising from a chair: forward torso lean, hands pushing down on armrests, smooth lift off seat
    const seatRise = clamp(ctx.seatRise || 0, 0, 1);
    if (seatRise > 0.01) {
      const lean = Math.sin(seatRise * Math.PI);
      const push = Math.sin(clamp(seatRise / 0.72, 0, 1) * Math.PI);
      T.spine.x += 0.36 * lean;
      T.chest.x += 0.18 * lean;
      T.head.x -= 0.26 * lean;
      T.upperArmL.x += -0.16 * push; T.upperArmR.x += -0.16 * push;
      T.upperArmL.z += 0.22 * push;  T.upperArmR.z -= 0.22 * push;
      T.foreArmL.x += -0.65 * push;  T.foreArmR.x += -0.65 * push;
      T.handL.x += 0.38 * push;      T.handR.x += 0.38 * push;
    }

    // ---- seated pose
    if (seated > 0.01) {
      const k = seated;
      T.thighL.x = lerp(T.thighL.x, -1.5, k); T.thighR.x = lerp(T.thighR.x, -1.5, k); T.shinL.x = lerp(T.shinL.x, 1.45, k); T.shinR.x = lerp(T.shinR.x, 1.45, k);
      T.thighL.z = lerp(T.thighL.z, 0.06, k); T.thighR.z = lerp(T.thighR.z, -0.06, k); T.footL.x = lerp(T.footL.x, 0.05, k); T.footR.x = lerp(T.footR.x, 0.05, k);
      T.thighL.y *= 1 - k; T.thighR.y *= 1 - k;
      T.spine.x = lerp(T.spine.x, -0.04 + 0.06 * this.write, k); T.hips.y *= 1 - k; T.hips.z *= 1 - k;
      // arms on the desk / lap / wheel
      const desk = ctx.desk ? 1 : 0;
      const wantU = this.drive > 0.5 ? -0.95 : desk ? -0.42 : -0.25, wantF = this.drive > 0.5 ? -0.55 : desk ? -1.25 : -1.1;
      T.upperArmL.x = lerp(T.upperArmL.x, wantU, k); T.upperArmR.x = lerp(T.upperArmR.x, wantU, k);
      T.foreArmL.x = lerp(T.foreArmL.x, wantF, k); T.foreArmR.x = lerp(T.foreArmR.x, wantF, k);
      T.upperArmL.z = lerp(T.upperArmL.z, 0.12, k); T.upperArmR.z = lerp(T.upperArmR.z, -0.12, k);
      if (this.write > 0.01) { const w = this.write; T.foreArmR.y += (Math.sin(this.t * 7) * 0.12) * w; T.handR.x += (-0.2 + Math.sin(this.t * 11) * 0.15) * w; T.foreArmR.x += -0.1 * w; T.head.x += 0.25 * w; }
      if (this.drive > 0.5) { T.foreArmL.y = -0.4; T.foreArmR.y = 0.4; T.foreArmL.z = -(ctx.steer || 0) * 0.5; T.foreArmR.z = -(ctx.steer || 0) * 0.5; }
    }
    // ---- a hand up (a question at a briefing): after the seat, which sets the arms
    if (this.hand > 0.01) {
      const k = this.hand;
      T.upperArmR.x = lerp(T.upperArmR.x, -2.75, k); T.upperArmR.z = lerp(T.upperArmR.z, -0.18, k);
      T.foreArmR.x = lerp(T.foreArmR.x, -0.3, k); T.foreArmR.y = lerp(T.foreArmR.y, 0, k); T.foreArmR.z = lerp(T.foreArmR.z, 0, k);
    }
    // ---- kneeling (genuflection): left knee up, right knee down
    if (this.kneel > 0.01) {
      const k = this.kneel;
      T.thighL.x = lerp(T.thighL.x, -1.45, k); T.shinL.x = lerp(T.shinL.x, 1.45, k); T.footL.x = lerp(T.footL.x, 0.0, k);
      T.thighR.x = lerp(T.thighR.x, 0.18, k); T.shinR.x = lerp(T.shinR.x, 1.52, k); T.footR.x = lerp(T.footR.x, -0.75, k);
      T.spine.x = lerp(T.spine.x, 0.22, k); T.chest.x += 0.1 * k; T.neck.x += 0.25 * k; T.head.x += 0.3 * k;
      T.upperArmR.x = lerp(T.upperArmR.x, -0.45, k); T.foreArmR.x = lerp(T.foreArmR.x, -2.05, k); T.foreArmR.y = lerp(T.foreArmR.y, 0.9, k); T.upperArmR.z = lerp(T.upperArmR.z, 0.18, k);
      T.upperArmL.x = lerp(T.upperArmL.x, -0.55, k); T.foreArmL.x = lerp(T.foreArmL.x, -0.6, k);
    }
    // ---- stagger
    if (this.stag > 0.01) {
      this.stag = Math.max(0, this.stag - dt * 1.8);
      const s = smooth(0, 0.6, this.stag);
      const inv = _q1.copy(mesh.quaternion).invert(); _v1.copy(this.stagDir).applyQuaternion(inv);
      T.spine.x += -_v1.z * 0.35 * s; T.spine.z += _v1.x * 0.3 * s; T.upperArmL.z += 0.6 * s; T.upperArmR.z -= 0.6 * s; T.head.x += -_v1.z * 0.2 * s;
    }

    // ---- head look-at
    const lookTgt = ctx.look || this._lookOverride;
    if (lookTgt && this.lod < 2) {
      _v1.copy(lookTgt);
      mesh.updateMatrixWorld();
      b.neck.getWorldPosition(_v2);
      _v1.sub(_v2);
      _q1.copy(mesh.quaternion).invert(); _v1.applyQuaternion(_q1);
      const yawL = clamp(Math.atan2(_v1.x, _v1.z), -1.15, 1.15), pitchL = clamp(-Math.atan2(_v1.y, Math.hypot(_v1.x, _v1.z)), -0.5, 0.55);
      this.eyeTargetX = yawL; this.eyeTargetY = pitchL;   // where the eyes themselves aim (they lead the head)
      const behind = Math.abs(Math.atan2(_v1.x, _v1.z)) > 1.9;
      this.lookW = damp(this.lookW, behind ? 0 : 1, 5, dt);
      this.look.x = damp(this.look.x, yawL, 6, dt); this.look.y = damp(this.look.y, pitchL, 6, dt);
    } else { this.lookW = damp(this.lookW, 0, 3, dt); }
    T.neck.y += this.look.x * 0.4 * this.lookW; T.head.y += this.look.x * 0.6 * this.lookW;
    T.neck.x += this.look.y * 0.35 * this.lookW; T.head.x += this.look.y * 0.55 * this.lookW;
    T.head.z += Math.sin(this.t * 0.6) * 0.015;

    // ---- eyes: gaze tracking. The eyes lead the head toward what it looks at and arrive first; when nothing is
    // looked at they wander in small saccades, as eyes do. The head has already turned most of the way, so the eyes
    // take the remainder plus a lead while the head is still turning.
    if (b.eyeL && b.eyeR) {
      let ey = 0, ep = 0;
      if (this.lookW > 0.01 && this.lod < 2) {
        const headYaw = this.look.x * this.lookW, headPitch = this.look.y * this.lookW;
        ey = clamp(this.eyeTargetX - headYaw * 0.55, -0.42, 0.42) * this.lookW;
        ep = clamp(this.eyeTargetY - headPitch * 0.55, -0.25, 0.25) * this.lookW;
      }
      this.saccT -= dt;
      if (this.saccT <= 0) { this.saccT = 0.7 + Math.random() * 2.4; this.sacc.set((Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.08); }
      const wander = 1 - this.lookW * 0.7;
      this.eye.x = damp(this.eye.x, ey + this.sacc.x * wander, 14, dt);
      this.eye.y = damp(this.eye.y, ep + this.sacc.y * wander, 14, dt);
      T.eyeL.y = this.eye.x; T.eyeR.y = this.eye.x; T.eyeL.x = this.eye.y; T.eyeR.x = this.eye.y;
    }

    // ---- Shared Mocap ClipBlender, context clips (idle variety, sit/stand transitions, tired/hurried walk) & BodyPhysics
    if (this.lod < 2) {
      const isSeatedNow = seated > 0.5;
      if (isSeatedNow !== this._prevSeated) {
        if (this.inertializer) this.inertializer.trigger(0.24);
        this.clips.play(isSeatedNow ? 'stand_to_sit' : 'sit_to_stand', { fade: 0.18, loop: false });
        this._prevSeated = isSeatedNow;
      }
      if (this.lod === 0) {
        if (this.motionMatcher) this.motionMatcher.update(dt, sp, this.turn, stand, this.clips, this.inertializer);
        // Subtle living breathing & idle variety when standing still
        if (stand > 0.7 && mv < 0.08 && !ctx.talk && !this.clips.has('idle_phone') && !this.clips.has('idle_arms_crossed')) {
          if (!this.clips.has('idle_breathe')) this.clips.play('idle_breathe', { fade: 0.6, weight: 0.85 });
          if (!this.clips.has('idle_shift')) this.clips.play('idle_shift', { fade: 0.8, weight: 0.7 });
        }
        // Context-aware walking overlays (tired / hurried)
        if (mv > 0.35 && ctx.fatigue > 0.65 && !this.clips.has('walk_tired')) this.clips.play('walk_tired', { fade: 0.4, weight: 0.7 });
        else if ((mv <= 0.35 || !(ctx.fatigue > 0.65)) && this.clips.has('walk_tired')) this.clips.stop('walk_tired', 0.35);
        if (mv > 0.7 && ctx.hurried && !this.clips.has('walk_hurried')) this.clips.play('walk_hurried', { fade: 0.3, weight: 0.8 });
        else if ((mv <= 0.7 || !ctx.hurried) && this.clips.has('walk_hurried')) this.clips.stop('walk_hurried', 0.3);
        // Conversational gestures when talking
        if (ctx.talk > 0.25 && stand > 0.5 && !this.clips.has('talk_gestures')) this.clips.play('talk_gestures', { fade: 0.35, weight: 0.65 });
        else if ((!(ctx.talk > 0.25) || stand <= 0.5) && this.clips.has('talk_gestures')) this.clips.stop('talk_gestures', 0.4);
      }
      this.clips.update(dt, T);
      this.physics.update(dt, T, this.hipOff);
      if (this.inertializer) {
        if (this.snap) this.inertializer.reset();
        else this.inertializer.apply(dt, T);
      }
      if (this.lod === 0 && this.springs && !this.snap) {
        this.springs.update(dt, mesh, yaw, this.hipBase ?? d.hipY, T);
      }
    }

    // ---- face: 52-ARKit + 15-Oculus-Viseme + One Euro Filter at LOD 0; lightweight fallback at LOD 1+
    if (this.lod === 0) {
      if (ctx.emotion) this.face52.setExpression(ctx.emotion, ctx.emotionWeight ?? 0.8);
      const fCtx = this._faceCtx || (this._faceCtx = { talk: 0, moodValence: 0, moodArousal: 0.35, moodDominance: 0.5, fatigue: 0.2, eyeYaw: 0, eyePitch: 0, lookActive: false });
      fCtx.talk = ctx.talk || ctx.mouth || 0;
      fCtx.moodValence = ctx.moodValence;
      fCtx.moodArousal = ctx.moodArousal;
      fCtx.moodDominance = ctx.moodDominance;
      fCtx.fatigue = ctx.fatigue;
      fCtx.eyeYaw = this.eye.x;
      fCtx.eyePitch = this.eye.y;
      fCtx.lookActive = this.lookW > 0.1;
      this.face52.update(dt, fCtx);
      // Unify eyeball bone angles with Face52 physiological saccades (zero desync between eyes & lids)
      if (b.eyeL && b.eyeR) {
        const gx = clamp(this.face52.gazeX, -0.46, 0.46), gy = clamp(this.face52.gazeY, -0.28, 0.28);
        T.eyeL.y = gx; T.eyeR.y = gx; T.eyeL.x = gy; T.eyeR.x = gy;
      }
      this.face52.applyToRig(this.rig, T);
      // Sync lid bone convention with blink + mood/fatigue droop + squint - eyeWide
      const blL = this.face52.getChannel('eyeBlinkLeft'), blR = this.face52.getChannel('eyeBlinkRight');
      const sqL = this.face52.getChannel('eyeSquintLeft'), sqR = this.face52.getChannel('eyeSquintRight');
      const wdL = this.face52.getChannel('eyeWideLeft'), wdR = this.face52.getChannel('eyeWideRight');
      const droop = this.face52.lidDroop || 0;
      const lidCloseL = clamp(Math.max(blL, droop * 0.34 + sqL * 0.22) - wdL * 0.22, -0.18, 1.0);
      const lidCloseR = clamp(Math.max(blR, droop * 0.36 + sqR * 0.22) - wdR * 0.22, -0.18, 1.0);
      const isReal = !!mesh.geometry?.userData?.real;
      T.lidL.x = isReal ? lidCloseL * 0.72 + this.kneel * 0.45 : -0.69 + lidCloseL * 1.22 + this.kneel * 0.75;
      T.lidR.x = isReal ? lidCloseR * 0.72 + this.kneel * 0.45 : -0.69 + lidCloseR * 1.22 + this.kneel * 0.75;
      T.jaw.x = Math.max(clamp(ctx.mouth || 0, 0, 1) * 0.16, this.face52.getChannel('jawOpen') * 0.26);
      // Subtle speech-synchronized head nod & conversational tilt
      T.head.x += this.face52.headNod || 0;
      T.head.z += this.face52.headTilt || 0;
    } else if (false) {
    // ---- face: blink and jaw. A blink closes quickly (~60 ms) and opens a little slower (~110 ms); now and then a
    // second blink follows the first, and people blink a touch more while talking.
    this.blinkT -= dt;
    if (this.blinkT < 0 && this.blink <= 0) {
      this.blink = 1e-4; this.blinkDur = 0.15 + Math.random() * 0.05;
      if (this.doubleBlink) { this.doubleBlink = false; this.blinkT = 2.2 + Math.random() * 4.2 - (ctx.talk ? 0.6 : 0); }
      else if (Math.random() < 0.16) { this.doubleBlink = true; this.blinkT = 0.24; }
      else this.blinkT = 2.2 + Math.random() * 4.2 - (ctx.talk ? 0.6 : 0);
    }
    let lidClose = 0;
    if (this.blink > 0) {
      this.blink += dt / this.blinkDur;
      if (this.blink >= 1) this.blink = 0;
      else { const p = this.blink; lidClose = p < 0.36 ? smooth(0, 0.36, p) : 1 - smooth(0.36, 1, p); }
    }
    // (the sculpted lid is made shut and held open; the realistic one is made open, as a face at rest)
    const lid = mesh.geometry?.userData?.real ? lidClose * 0.72 + this.kneel * 0.45 : -0.69 + lidClose * 1.22 + this.kneel * 0.75;
    T.lidL.x = lid; T.lidR.x = lid;
    T.jaw.x = clamp(ctx.mouth || 0, 0, 1) * 0.22;
    } else if (this.lod === 1) {
      const isReal = !!mesh.geometry?.userData?.real;
      T.lidL.x = isReal ? this.kneel * 0.45 : -0.69 + this.kneel * 0.75;
      T.lidR.x = T.lidL.x;
      T.jaw.x = clamp(ctx.mouth || 0, 0, 1) * 0.18;
    }

    // ---- apply FK targets with smoothing (in motion the stride is itself smooth, and easing it would only blunt a
    // runner's knees and arms, so moving bodies follow it closely)
    const rate = this.lod === 0 ? 18 : 30;
    const kk = this.snap ? 1 : lerp(1 - Math.exp(-rate * dt), 1 - Math.exp(-70 * dt), mv);
    for (const n of POSE_BONES) {
      const bone = b[n]; if (!bone) continue; _q2.setFromEuler(T[n]);
      if (this.own && this._own?.[n]) bone.quaternion.copy(this._own[n]);
      if (n === 'jaw' || n === 'lidL' || n === 'lidR' || n === 'eyeL' || n === 'eyeR') bone.quaternion.copy(_q2); else bone.quaternion.slerp(_q2, kk);
    }

    // ---- hip height: the posture's (seated, kneeling, landing: eased) plus the stride's own rise and fall
    let base = d.hipY, hipZ = 0;
    if (seated > 0.01 && ctx.seatTop != null) {
      const seatH = ctx.seatTop + 0.06 - mesh.position.y;
      base = lerp(base, seatH, seated); hipZ = lerp(0, -0.06, seated);
    }
    if (seatRise > 0.01) {
      const riseLift = Math.sin(seatRise * Math.PI);
      base += 0.07 * riseLift;
      hipZ += 0.09 * riseLift;
    }
    if (this.kneel > 0.01) base = lerp(base, d.hipY * 0.5, this.kneel);
    if (this.stag > 0.01) base -= 0.04 * this.stag;
    if (this.landT > 0) { this.landT = Math.max(0, this.landT - dt * 3); base -= Math.sin(this.landT * Math.PI) * 0.12; }
    const doIK = this.ik && stand > 0.3 && ctx.grounded !== false && this.lod === 0 && ctx.ground;
    this.hipBase = this.hipBase == null || this.snap ? base : damp(this.hipBase, base, doIK ? 14 : 10, dt);
    let hipY = this.hipBase + bobY + (this.hipOff?.y || 0);
    const offHT = d.hipY - (d.thigh + d.shin + d.ankle);   // how far the hips bone sits above the hip joints
    b.hips.position.x = this.hipX0 + shiftX;

    // ---- legs on the ground: IK, close up. Each foot goes where the stride's own thigh and knee would put it, on the
    // ground under it (a step, a slope), and while it is planted it stays planted: its spot on the ground is held from
    // the moment it lands, rolling over the heel and then the ball of the foot, until it lifts
    if (doIK) {
      if (!this._ikOn) for (const lk of this.lock) { lk.on = false; lk.ox = 0; lk.oz = 0; }
      this._ikOn = true;
      mesh.updateMatrixWorld();
      const fwd = _v4.set(Math.sin(yaw + sYaw), 0, Math.cos(yaw + sYaw));   // the line the stride runs along
      const right = _v5.set(Math.cos(yaw), 0, -Math.sin(yaw)); // local +X (character's left) in world
      const targets = this._ikT || (this._ikT = [_ikTarget(), _ikTarget()]);
      const Hj = hipY - offHT, legL2 = (d.thigh + d.shin) * 0.995;
      let needHip = Infinity;
      for (let li = 0; li < 2; li++) { const [th, sh, ft, side] = _LEGS[li], s = li === 0 ? gl : gr, lk = this.lock[li];
        const hF = -T[th].x, kF = T[sh].x, fF = this._fa[li];
        const xf = d.thigh * Math.sin(hF) + d.shin * Math.sin(hF - kF) + 0.02 * sc, E = d.thigh * Math.cos(hF) + d.shin * Math.cos(hF - kF);
        const lx = side * d.hipX * lerp(1.04, 0.62, runB * mv) + side * shift * 0.01 + this._latM[li];
        let wx = mesh.position.x + right.x * lx + fwd.x * xf, wz = mesh.position.z + right.z * lx + fwd.z * xf;
        const fh = footHeight(fF, d.ankle, sc), planted = air < 0.5 && ((s.stance && mv > 0.05) || (mv <= 0.05 && Math.abs(this.turn) < 0.65));
        const rl = footRoll(fF, d.ankle, sc), ax = wx - fwd.x * rl, az = wz - fwd.z * rl;   // where this ankle stands with the foot flat
        if (planted) {
          if (!lk.on) { lk.on = true; lk.x = ax; lk.z = az; }
          let dx = lk.x - ax, dz = lk.z - az; const dv = Math.hypot(dx, dz), lim = 0.07 * sc + 0.01 * sp;
          if (dv > 1) { lk.x = ax; lk.z = az; dx = 0; dz = 0; }   // moved bodily (a seat, a door): plant afresh
          else if (dv > lim) { const q = lim / dv; dx *= q; dz *= q; lk.x = ax + dx; lk.z = az + dz; }   // dragged, never stretched
          lk.ox = dx; lk.oz = dz; wx += dx; wz += dz;
        } else {
          lk.on = false;
          const e = 1 - smooth(0.5, 0.72, s.u); wx += lk.ox * e; wz += lk.oz * e;   // ease off the old spot early in the swing
        }
        let gy = ctx.ground(wx, wz, mesh.position.y + 0.55);
        if (!(gy > -1e8) || gy < mesh.position.y - 0.9) gy = mesh.position.y;
        const ty = gy + (planted ? fh : Math.max(Hj - E, fh + 0.004));
        // Ground slope normal estimation for planted feet (adapts ankle pitch & roll to slopes/ramps)
        let nx = 0, ny = 1, nz = 0;
        if (planted) {
          const probeF = 0.14 * sc, probeR = 0.08 * sc;
          let gyF = ctx.ground(wx + fwd.x * probeF, wz + fwd.z * probeF, gy + 0.32);
          let gyR = ctx.ground(wx + right.x * probeR, wz + right.z * probeR, gy + 0.32);
          if (!(gyF > -1e8) || Math.abs(gyF - gy) > 0.12) gyF = gy;
          if (!(gyR > -1e8) || Math.abs(gyR - gy) > 0.08) gyR = gy;
          _ikTanF.set(fwd.x * probeF, gyF - gy, fwd.z * probeF);
          _ikTanR.set(right.x * probeR, gyR - gy, right.z * probeR);
          _ikNorm.crossVectors(_ikTanF, _ikTanR);
          if (_ikNorm.y < 0) _ikNorm.negate();
          const nLen = _ikNorm.length();
          if (nLen > 1e-5) {
            _ikNorm.multiplyScalar(1 / nLen);
            // Clamp slope normal to ~28 deg so sharp curb/stair edges never hyper-flex ankles
            if (_ikNorm.y < 0.88) {
              const sXY = Math.sqrt((1 - 0.88 * 0.88) / Math.max(1e-5, _ikNorm.x * _ikNorm.x + _ikNorm.z * _ikNorm.z));
              _ikNorm.set(_ikNorm.x * sXY, 0.88, _ikNorm.z * sXY);
            }
            nx = _ikNorm.x; ny = _ikNorm.y; nz = _ikNorm.z;
          }
        }
        const tg = targets[li]; tg.th = th; tg.sh = sh; tg.ft = ft; tg.side = side; tg.x = wx; tg.y = ty; tg.z = wz; tg.pitch = fF; tg.gy = gy; tg.nx = nx; tg.ny = ny; tg.nz = nz;
        // how high the hips may stand for this foot to be reached
        const jx = mesh.position.x + right.x * side * d.hipX, jz = mesh.position.z + right.z * side * d.hipX;
        const dh2 = (wx - jx) * (wx - jx) + (wz - jz) * (wz - jz);
        needHip = Math.min(needHip, ty - mesh.position.y + Math.sqrt(Math.max(0, legL2 * legL2 - dh2)) + offHT);
      }
      // lower the hips where a foot cannot reach (a step down, a slope)
      this.hipDrop = damp(this.hipDrop, Math.max(0, hipY - needHip), 16, dt);
      hipY -= this.hipDrop;
      b.hips.position.y = hipY; b.hips.position.z = hipZ;
      mesh.updateMatrixWorld();
      b.hips.getWorldQuaternion(_q3);
      for (const L of targets) this.solveLeg(L, fwd, _q3);
    } else if (this.lod === 1 && this.ik && stand > 0.3 && ctx.grounded !== false && ctx.ground) {
      // LOD 1 (16-48 m, 12 Hz): lightweight foot-plant pelvis adaptation (2 cheap ground probes, no full IK)
      this._ikOn = false;
      const rx = Math.cos(yaw) * d.hipX, rz = -Math.sin(yaw) * d.hipX;
      let gyL = ctx.ground(mesh.position.x + rx, mesh.position.z + rz, mesh.position.y + 0.5);
      let gyR = ctx.ground(mesh.position.x - rx, mesh.position.z - rz, mesh.position.y + 0.5);
      if (!(gyL > -1e8) || gyL < mesh.position.y - 0.8) gyL = mesh.position.y;
      if (!(gyR > -1e8) || gyR < mesh.position.y - 0.8) gyR = mesh.position.y;
      const minG = Math.min(gyL, gyR);
      const drop = clamp(mesh.position.y - minG, 0, 0.32 * sc);
      this.hipDrop = damp(this.hipDrop, drop, 12, dt);
      b.hips.position.y = hipY - this.hipDrop; b.hips.position.z = hipZ;
    } else {
      // farther off (LOD 2), or seated, or in the air: the legs are as the pose above set them
      this._ikOn = false; this.hipDrop = 0;
      b.hips.position.y = hipY; b.hips.position.z = hipZ;
    }
    // the drawn blade: shown in the right hand while the sword salute is up, held upright, edge forward
    if (this.rig?.cutlass) {
      let bl = this._blade;
      if (!bl && this.salute > 0.05) {
        bl = this._blade = new THREE.Group();
        const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.18, metalness: 0.95 }), brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.3, metalness: 0.85 });
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.72, 0.026), steel); blade.position.y = 0.42; bl.add(blade);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.06, 4), steel); tip.scale.set(0.3, 1, 1); tip.position.y = 0.81; bl.add(tip);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.09), brass); guard.position.y = 0.055; bl.add(guard);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x231a14, roughness: 0.6 })); bl.add(grip);
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 5, 12, Math.PI), brass); bow.rotation.y = Math.PI / 2; bow.position.set(0, 0.005, 0.03); bl.add(bow);
        for (const m of bl.children) m.castShadow = false;
        b.hips.add(bl);
      }
      if (bl) {
        // waving keeps the sword sheathed unless the sword salute itself is active
        bl.visible = this.salute > 0.35;
        for (const c of this.rig.cutlass.children || []) if (c.userData?.hilt) c.visible = !bl.visible;   // the hilt leaves the scabbard with the blade
        swordHand(this, bl.visible && !!b.handR);
        if (bl.visible && b.handR) {
          // The hand is one bone: turn the wrist so the thumb side points up and forward.
          // The sabre stays fixed across the palm, in the hand bone's own frame.
          mesh.updateMatrixWorld();
          const body = mesh.getWorldQuaternion(_bq2);
          _bq3.copy(body).multiply(_swordWrist);
          b.handR.parent.getWorldQuaternion(_bq).invert().multiply(_bq3);
          const k = clamp((this.salute - 0.35) / 0.4, 0, 1);
          b.handR.quaternion.slerp(_bq, k);
          if (bl.parent !== b.handR) b.handR.add(bl);
          const hs = this.rig.dims?.sc || 1;
          bl.position.set(0.012 * hs, -0.08 * hs, 0.014 * hs);
          bl.rotation.set(Math.PI / 2, 0, 0);   // through the closed fist, out on the thumb side (+z)
          bl.scale.setScalar(hs);
        }
      }
    }
    if (this.own) { const o = this._own || (this._own = {}); for (const n of POSE_BONES) { const bone = b[n]; if (bone) (o[n] || (o[n] = new THREE.Quaternion())).copy(bone.quaternion); } }
  }

  solveLeg(L, fwd, hipsQ) {
    const b = this.b, d = this.d;
    const thigh = b[L.th], shin = b[L.sh], foot = b[L.ft];
    const A = thigh.getWorldPosition(_v1);
    const T = _v2.set(L.x, L.y, L.z);
    const l1 = d.thigh, l2 = d.shin;
    const AT = _v3.subVectors(T, A); let dist = AT.length();
    const maxR = (l1 + l2) * 0.999, minR = Math.abs(l1 - l2) + 0.02;
    if (dist > maxR) { AT.multiplyScalar(maxR / dist); dist = maxR; T.copy(A).add(AT); }
    if (dist < minR) { AT.multiplyScalar(minR / Math.max(dist, 1e-4)); dist = minR; T.copy(A).add(AT); }
    const dir = AT.normalize();
    // pole: forward, slightly outward
    const pole = _ikPole.copy(fwd).addScaledVector(_ikSide.set(Math.cos(this.yaw ?? 0), 0, -Math.sin(this.yaw ?? 0)), L.side * 0.12);
    const n = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const K = _ikK.copy(A).addScaledVector(dir, a).addScaledVector(n, h);
    // thigh frame
    const Yt = _ikYt.subVectors(A, K).normalize();
    const Zt = _ikZt.copy(n).addScaledVector(Yt, -n.dot(Yt)).normalize();
    const Xt = _ikXt.crossVectors(Yt, Zt);
    const qT = basisQuat(Xt, Yt, Zt, _ikQT);
    thigh.quaternion.copy(hipsQ).invert().multiply(qT);
    // shin frame
    const Ys = _ikYs.subVectors(K, T).normalize();
    const Zs = _ikZs.copy(n).addScaledVector(Ys, -n.dot(Ys)).normalize();
    const Xs = _ikXs.crossVectors(Ys, Zs);
    const qS = basisQuat(Xs, Ys, Zs, _ikQS);
    shin.quaternion.copy(qT).invert().multiply(qS);
    // foot aligned to terrain slope normal, then pitched for heel strike / toe off
    const Yf = _ikYf.set(L.nx ?? 0, L.ny ?? 1, L.nz ?? 0).normalize();
    const Zf = _ikZf.copy(fwd).addScaledVector(Yf, -fwd.dot(Yf));
    if (Zf.lengthSq() < 1e-6) Zf.copy(fwd); else Zf.normalize();
    const Xf = _ikXf.crossVectors(Yf, Zf).normalize();
    const qF = basisQuat(Xf, Yf, Zf, _ikQF);
    qF.multiply(_q1.setFromAxisAngle(_v5.set(1, 0, 0), L.pitch));
    foot.quaternion.copy(qS).invert().multiply(qF);
  }
}
