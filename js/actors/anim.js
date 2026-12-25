// Procedural animation: locomotion with foot IK, look-at, breathing, blinking, talking, sitting,
// kneeling, staggering, driving and a few gestures. No keyframes: every pose is computed.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp, wrapAngle } from '../util.js';

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _e = new THREE.Euler();
// JAP-72: scratch for the leg IK, reused every solve instead of allocating per leg per frame
const _ikPole = new THREE.Vector3(), _ikSide = new THREE.Vector3(), _ikK = new THREE.Vector3(), _ikYt = new THREE.Vector3(), _ikZt = new THREE.Vector3(), _ikXt = new THREE.Vector3(),
  _ikYs = new THREE.Vector3(), _ikZs = new THREE.Vector3(), _ikXs = new THREE.Vector3(), _ikZf = new THREE.Vector3(), _ikYf = new THREE.Vector3(), _ikXf = new THREE.Vector3(),
  _ikQT = new THREE.Quaternion(), _ikQS = new THREE.Quaternion(), _ikQF = new THREE.Quaternion();
const _LEGS = [['thighL', 'shinL', 'footL', 1, 0], ['thighR', 'shinR', 'footR', -1, 0.5]];
const _ikTarget = () => ({ th: '', sh: '', ft: '', side: 1, x: 0, y: 0, z: 0, pitch: 0, gy: 0 });
const FWD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

function basisQuat(X, Y, Z, out) { _m.makeBasis(X, Y, Z); return out.setFromRotationMatrix(_m); }

const POSE_BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'eyeL', 'eyeR', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

export class Animator {
  constructor(rig, { gait = 0.5, seed = 1 } = {}) {
    this.rig = rig; this.b = rig.bones; this.d = rig.dims; this.mesh = rig.mesh;
    this.gait = gait; this.t = (seed % 100) * 0.37;
    this.phase = (seed % 13) / 13; this.walk = 0; this.run = 0; this.speed = 0;
    this.lean = 0; this.bank = 0; this.prevYaw = null; this.turn = 0;
    this.sit = 0; this.kneel = 0; this.drive = 0; this.talk = 0; this.clap = 0; this.wave = 0; this.salute = 0; this.write = 0; this.point = 0; this.hand = 0;
    this.stag = 0; this.stagDir = new THREE.Vector3();
    this.look = new THREE.Vector2(); this.lookW = 0;
    this.blinkT = 1 + (seed % 7) * 0.4; this.blink = 0; this.blinkDur = 0.16; this.doubleBlink = false;
    this.eye = new THREE.Vector2(); this.eyeTargetX = 0; this.eyeTargetY = 0; this.saccT = 0.8 + (seed % 5) * 0.3; this.sacc = new THREE.Vector2(); this.seedN = seed % 97;
    this.idleT = 3 + (seed % 5); this.idlePose = 0; this.idleTarget = 0;
    this.T = {}; for (const n of POSE_BONES) this.T[n] = new THREE.Euler();
    this.hipOff = new THREE.Vector3();
    this.footLock = [null, null];
    this.ik = true; this.lod = 0; this._skip = 0;
    this.landT = 0;
  }

  stagger(dir, amt = 1) { this.stag = Math.min(1.2, this.stag + amt); this.stagDir.copy(dir).setY(0).normalize(); }

  // ctx: { vel:Vector3 (world), grounded, ground(x,z,yHint) => y, look: Vector3|null, mouth 0..1, sit/kneel/drive/talk/clap/wave/write targets 0..1, seatTop }
  update(dt, ctx) {
    const b = this.b, d = this.d, T = this.T, mesh = this.mesh;
    this.t += dt;
    // level of detail: far characters update at a reduced rate
    if (this.lod >= 2) { this._skip += dt; if (this._skip < 0.1) return; dt = this._skip; this._skip = 0; }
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
    const moving = smooth(0.05, 0.6, sp) * stand;
    const runB = smooth(2.6, 4.6, sp);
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
    const sc = d.sc, g = this.gait;
    const stepLen = lerp(0.62 + 0.14 * g, 1.2, runB) * sc * clamp(0.55 + sp * 0.35, 0.55, 1.25);
    if (moving > 0.01) this.phase = (this.phase + sp / (2 * stepLen) * dt) % 1;
    const ph = this.phase, TAU = Math.PI * 2;
    const swingA = (0.32 + 0.2 * g + 0.5 * runB) * moving;
    const bob = (Math.cos(ph * TAU * 2) * (0.014 + 0.03 * runB)) * moving;

    // ---- idle life: weight shift, breathing, occasional pose change
    this.idleT -= dt;
    if (this.idleT < 0) { this.idleT = 4 + Math.random() * 8; this.idleTarget = 0; }   // arms hang at the sides; no clasped hands held out in front
    this.idlePose = damp(this.idlePose, this.idleTarget * (1 - moving) * stand * (1 - this.talk), 2, dt);
    const breath = Math.sin(this.t * (moving > 0.5 ? 3.2 : 1.6));
    const shift = Math.sin(this.t * 0.37) * (1 - moving) * stand;

    // hips
    T.hips.y = Math.sin(ph * TAU) * 0.13 * moving * (1 - runB * 0.4);
    T.hips.z = this.bank + shift * 0.03;
    T.hips.x = 0;
    T.spine.y = -T.hips.y * 0.7;
    T.spine.x = (0.03 + 0.14 * runB) * moving + this.lean + 0.02;
    T.chest.x = breath * 0.012 - 0.02 * moving;
    T.chest.y = -T.hips.y * 0.3;
    T.neck.x = -(0.03 + 0.1 * runB) * moving;

    // arms (FK): swing opposite to legs
    const armL = Math.cos((ph) * TAU), armR = Math.cos((ph + 0.5) * TAU);
    const elbowBase = 0.08 + 0.14 * moving + 1.1 * runB;
    T.upperArmL.x = armL * swingA * 0.55 + 0.04; T.upperArmR.x = armR * swingA * 0.55 + 0.04;
    T.upperArmL.z = 0.1 + 0.06 * runB; T.upperArmR.z = -0.1 - 0.06 * runB;
    T.foreArmL.x = -(elbowBase + Math.max(0, -armL) * 0.35 * moving); T.foreArmR.x = -(elbowBase + Math.max(0, -armR) * 0.35 * moving);
    T.handL.z = 0.1; T.handR.z = -0.1;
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
      set(T.upperArmR, 'x', -1.2); set(T.upperArmR, 'y', 0.3); set(T.upperArmR, 'z', -0.8);
      set(T.foreArmR, 'x', -2.2); set(T.foreArmR, 'y', -0.6); set(T.foreArmR, 'z', 0.3);
      set(T.handR, 'x', -0.15); set(T.handR, 'z', -0.1);
      T.chest.x += -0.02 * e;   // stands tall
    }
    // point (right hand forward)
    if (this.point > 0.01) { const k = this.point; T.upperArmR.x += -1.35 * k; T.foreArmR.x += 0.1 * k; T.upperArmR.z += 0.1 * k; }

    // ---- seated pose
    if (seated > 0.01) {
      const k = seated;
      T.thighL.x = -1.5 * k; T.thighR.x = -1.5 * k; T.shinL.x = 1.45 * k; T.shinR.x = 1.45 * k;
      T.thighL.z = 0.06 * k; T.thighR.z = -0.06 * k; T.footL.x = 0.05 * k; T.footR.x = 0.05 * k;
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
    if (ctx.look && this.lod < 2) {
      _v1.copy(ctx.look);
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

    // ---- apply FK targets with smoothing
    const rate = this.lod === 0 ? 18 : 30;
    const kk = 1 - Math.exp(-rate * dt);
    for (const n of POSE_BONES) {
      const bone = b[n]; _q2.setFromEuler(T[n]);
      if (n === 'jaw' || n === 'lidL' || n === 'lidR' || n === 'eyeL' || n === 'eyeR') { if (bone) bone.quaternion.copy(_q2); } else bone.quaternion.slerp(_q2, kk);
    }

    // ---- hip height
    let hipY = d.hipY + bob - 0.02 * moving;
    let hipZ = 0;
    if (seated > 0.01 && ctx.seatTop != null) {
      const seatH = ctx.seatTop + 0.06 - mesh.position.y;
      hipY = lerp(hipY, seatH, seated); hipZ = lerp(0, -0.06, seated);
    }
    if (this.kneel > 0.01) hipY = lerp(hipY, d.hipY * 0.5, this.kneel);
    if (this.stag > 0.01) hipY -= 0.04 * this.stag;
    if (this.landT > 0) { this.landT = Math.max(0, this.landT - dt * 3); hipY -= Math.sin(this.landT * Math.PI) * 0.12; }

    // ---- legs: IK when standing on the ground
    const doIK = this.ik && stand > 0.3 && ctx.grounded !== false && this.lod === 0 && ctx.ground;
    if (doIK) {
      mesh.updateMatrixWorld();
      const fwd = _v4.set(Math.sin(yaw), 0, Math.cos(yaw));
      const right = _v5.set(Math.cos(yaw), 0, -Math.sin(yaw)); // local +X (character's left) in world
      const legs = _LEGS;
      const targets = this._ikT || (this._ikT = [_ikTarget(), _ikTarget()]);
      let minReachY = Infinity;
      for (let li = 0; li < legs.length; li++) { const [th, sh, ft, side, off] = legs[li];
        const p = (ph + off) % 1, stanceF = lerp(0.6, 0.36, runB);
        let z, lift, pitch = 0;
        if (p < stanceF) { const u = p / stanceF; z = stepLen * (0.5 - u); lift = 0; pitch = smooth(0.7, 1, u) * 0.4; lift = Math.sin(pitch) * 0.09 * sc; }
        else { const u = (p - stanceF) / (1 - stanceF); z = stepLen * (-0.5 + smooth(0, 1, u)); lift = Math.sin(Math.PI * u) * (0.07 + 0.13 * runB) * sc; pitch = (1 - smooth(0, 0.35, u)) * 0.4 - smooth(0.55, 1, u) * 0.28; }
        z *= moving; lift *= moving; pitch *= moving;
        const lx = side * d.hipX * 1.08 + side * shift * 0.01;
        const wx = mesh.position.x + right.x * lx + fwd.x * (z + 0.02 * sc), wz = mesh.position.z + right.z * lx + fwd.z * (z + 0.02 * sc);
        let gy = ctx.ground(wx, wz, mesh.position.y + 0.55);
        if (!(gy > -1e8) || gy < mesh.position.y - 0.9) gy = mesh.position.y;
        const ty = gy + d.ankle + lift;
        const tg = targets[li]; tg.th = th; tg.sh = sh; tg.ft = ft; tg.side = side; tg.x = wx; tg.y = ty; tg.z = wz; tg.pitch = pitch; tg.gy = gy;
        minReachY = Math.min(minReachY, ty);
      }
      // lower the hips if a foot can't reach (stairs down, uneven ground)
      const legLen = (d.thigh + d.shin) * 0.985;
      const needHip = minReachY - mesh.position.y + legLen * 0.97 + (d.hipY - d.thigh - d.shin - d.ankle) * 0 + 0.05 * sc;
      if (hipY > needHip) hipY = lerp(hipY, needHip, 0.9);
      this.hipOff.y = damp(this.hipOff.y, hipY, 14, dt);
      b.hips.position.y = this.hipOff.y; b.hips.position.z = hipZ;
      mesh.updateMatrixWorld();
      b.hips.getWorldQuaternion(_q3);
      for (const L of targets) this.solveLeg(L, fwd, _q3);
    } else {
      this.hipOff.y = damp(this.hipOff.y, hipY, 10, dt);
      b.hips.position.y = this.hipOff.y; b.hips.position.z = hipZ;
      if (stand > 0.3) {
        // FK legs (far LOD / airborne)
        const air = ctx.grounded === false ? 1 : 0;
        for (const [th, sh, side, off] of [['thighL', 'shinL', 1, 0], ['thighR', 'shinR', -1, 0.5]]) {
          const p = (ph + off) % 1, s = Math.sin(p * TAU);
          const thx = -s * swingA * 0.9 - air * (side > 0 ? 0.6 : 0.2), shx = Math.max(0, Math.cos(p * TAU)) * (0.3 + 0.8 * runB) * moving + air * 0.7;
          b[th].quaternion.slerp(_q2.setFromEuler(_e.set(thx, 0, 0)), kk); b[sh].quaternion.slerp(_q2.setFromEuler(_e.set(shx, 0, 0)), kk);
        }
      }
    }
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
    // foot flat on the ground, pitched for heel strike / toe off
    const Zf = _ikZf.copy(fwd); const Yf = _ikYf.copy(UP); const Xf = _ikXf.crossVectors(Yf, Zf);
    const qF = basisQuat(Xf, Yf, Zf, _ikQF);
    qF.multiply(_q1.setFromAxisAngle(_v5.set(1, 0, 0), L.pitch));
    foot.quaternion.copy(qS).invert().multiply(qF);
  }
}
