// VRM 1.0-Style Verlet Spring-Bone & Inertial Secondary Motion System (LOD 0).
// Adds physical hair/head-mass inertia, collar/shoulder/sleeve follow-through, and
// Verlet secondary chains on any attached rig accessories (scabbards, hats, ribbons,
// ponytails, coat tails) with zero extra draw calls and zero per-frame allocations.
//
// Reference: VRMC_springBone-1.0 (MIT) Verlet integrator:
//   nextTail = currTail + (currTail - prevTail) * (1 - drag) + stiffness * restDir * dt + gravity * dt
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Module-level scratch objects (reused across all citizens, zero GC pressure)
const _pos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _acc = new THREE.Vector3();
const _localAcc = new THREE.Vector3();
const _invQ = new THREE.Quaternion();
const _parentPos = new THREE.Vector3();
const _parentQ = new THREE.Quaternion();
const _restDir = new THREE.Vector3();
const _nextTail = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _deltaQ = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _down = new THREE.Vector3(0, -1, 0);

// A single VRM-style Verlet spring joint for an attached Object3D / Bone
class VerletChainNode {
  constructor(node, opts = {}) {
    this.node = node;
    this.boneAxis = new THREE.Vector3(opts.ax ?? 0, opts.ay ?? -1, opts.az ?? 0).normalize();
    this.length = opts.length ?? 0.22;
    this.stiffness = opts.stiffness ?? 14.0;
    this.drag = clamp(opts.drag ?? 0.35, 0.05, 0.95);
    this.gravityPower = opts.gravityPower ?? 1.8;
    this.maxAngle = opts.maxAngle ?? 0.42;
    this.baseQuat = node.quaternion.clone();
    this.currTail = new THREE.Vector3();
    this.prevTail = new THREE.Vector3();
    this.inited = false;
  }

  reset() {
    this.inited = false;
  }

  step(dt) {
    const node = this.node;
    if (!node || !node.parent || !node.visible) return;
    node.parent.getWorldQuaternion(_parentQ);
    node.getWorldPosition(_parentPos);

    // Rest direction in world space
    _restDir.copy(this.boneAxis).applyQuaternion(this.baseQuat).applyQuaternion(_parentQ).normalize();

    if (!this.inited) {
      this.currTail.copy(_parentPos).addScaledVector(_restDir, this.length);
      this.prevTail.copy(this.currTail);
      this.inited = true;
      return;
    }

    const h = Math.min(dt, 0.04);
    const keep = 1 - this.drag;
    // Verlet integration: inertia + stiffness toward rest + gravity
    _nextTail.set(
      this.currTail.x + (this.currTail.x - this.prevTail.x) * keep + _restDir.x * this.stiffness * h * h,
      this.currTail.y + (this.currTail.y - this.prevTail.y) * keep + (_restDir.y * this.stiffness - this.gravityPower) * h * h,
      this.currTail.z + (this.currTail.z - this.prevTail.z) * keep + _restDir.z * this.stiffness * h * h
    );

    // Length constraint
    _dir.subVectors(_nextTail, _parentPos);
    const len = _dir.length();
    if (len < 1e-5) _dir.copy(_restDir);
    else _dir.multiplyScalar(1 / len);

    // Angular clamp relative to rest direction so accessories never clip through torso
    const dot = clamp(_dir.dot(_restDir), -1, 1);
    const ang = Math.acos(dot);
    if (ang > this.maxAngle && ang > 1e-4) {
      _axis.crossVectors(_restDir, _dir);
      if (_axis.lengthSq() > 1e-8) {
        _axis.normalize();
        _deltaQ.setFromAxisAngle(_axis, this.maxAngle);
        _dir.copy(_restDir).applyQuaternion(_deltaQ).normalize();
      }
    }

    this.prevTail.copy(this.currTail);
    this.currTail.copy(_parentPos).addScaledVector(_dir, this.length);

    // Rotate node from rest direction to solved direction in parent space
    _invQ.copy(_parentQ).invert();
    _restDir.applyQuaternion(_invQ).normalize();
    _dir.applyQuaternion(_invQ).normalize();
    _deltaQ.setFromUnitVectors(_restDir, _dir);
    node.quaternion.copy(_deltaQ).multiply(this.baseQuat);
  }
}

export class SpringBoneSystem {
  constructor(rig, seed = 1) {
    this.rig = rig || null;
    // Per-citizen subtle stiffness/damping variation so no two citizens move identically
    const s = ((Math.abs(seed | 0) * 2654435761) >>> 0) / 4294967296;
    this.stiffScale = 0.88 + s * 0.24;

    // 2nd-order spring states (position & velocity) for hair/head inertia,
    // shoulder/collar/coat follow-through, and sleeve/wrist lag
    this.headP = 0; this.headPV = 0;
    this.headR = 0; this.headRV = 0;
    this.collarP = 0; this.collarPV = 0;
    this.collarR = 0; this.collarRV = 0;
    this.sleeveL = 0; this.sleeveLV = 0;
    this.sleeveR = 0; this.sleeveRV = 0;

    // Previous world kinematics for computing linear & angular acceleration
    this._inited = false;
    this._prevPos = new THREE.Vector3();
    this._prevVel = new THREE.Vector3();
    this._prevYaw = 0;
    this._prevYawRate = 0;
    this._prevHipY = 0;

    // Attached Verlet Object3D / Bone chains (auto-discovered if present on rig)
    this.chains = [];
    if (rig) {
      if (rig.cutlass) this.addChain(rig.cutlass, { ay: -1, length: 0.34, stiffness: 18, drag: 0.38, maxAngle: 0.26 });
      if (rig.hairNode) this.addChain(rig.hairNode, { ay: -1, length: 0.20, stiffness: 14, drag: 0.32, maxAngle: 0.45 });
      if (rig.coatTail) this.addChain(rig.coatTail, { ay: -1, length: 0.28, stiffness: 12, drag: 0.36, maxAngle: 0.38 });
      if (rig.tieNode) this.addChain(rig.tieNode, { ay: -1, length: 0.24, stiffness: 16, drag: 0.40, maxAngle: 0.30 });
    }
  }

  addChain(node, opts) {
    if (!node) return null;
    const ch = new VerletChainNode(node, opts);
    this.chains.push(ch);
    return ch;
  }

  reset() {
    this._inited = false;
    this.headP = this.headPV = this.headR = this.headRV = 0;
    this.collarP = this.collarPV = this.collarR = this.collarRV = 0;
    this.sleeveL = this.sleeveLV = this.sleeveR = this.sleeveRV = 0;
    for (let i = 0; i < this.chains.length; i++) this.chains[i].reset();
  }

  // Update at LOD 0 only; applies subtle damped secondary follow-through to T and Verlet chains.
  update(dt, mesh, yaw, hipY, T) {
    if (!mesh || !T || dt <= 1e-5) return;
    const h = Math.min(dt, 0.05);
    _pos.copy(mesh.position);

    if (!this._inited) {
      this._prevPos.copy(_pos);
      this._prevVel.set(0, 0, 0);
      this._prevYaw = yaw;
      this._prevYawRate = 0;
      this._prevHipY = hipY;
      this._inited = true;
      return;
    }

    // Teleport guard: reset springs if character jumped > 1.5 m in a single frame
    const dx = _pos.x - this._prevPos.x, dy = _pos.y - this._prevPos.y, dz = _pos.z - this._prevPos.z;
    if (dx * dx + dy * dy + dz * dz > 2.25) {
      this.reset();
      return;
    }

    const invH = 1 / h;
    _vel.set(dx * invH, dy * invH, dz * invH);
    _acc.subVectors(_vel, this._prevVel).multiplyScalar(invH);
    // Include vertical hip-bob acceleration (footstep impacts drive hair/collar bounce)
    const hipVel = (hipY - this._prevHipY) * invH;
    this._prevHipY = hipY;

    // Transform world linear acceleration into character-local frame
    _invQ.copy(mesh.quaternion).invert();
    _localAcc.copy(_acc).applyQuaternion(_invQ);
    const ax = clamp(_localAcc.x, -12, 12);
    const az = clamp(_localAcc.z, -12, 12);
    const ay = clamp(_localAcc.y + hipVel * 3.5, -10, 10);

    // Yaw angular acceleration for centrifugal hair/collar/sleeve sway
    let dYaw = yaw - this._prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const yawRate = clamp(dYaw * invH, -8, 8);
    const yawAcc = clamp((yawRate - this._prevYawRate) * invH, -20, 20);

    this._prevPos.copy(_pos);
    this._prevVel.copy(_vel);
    this._prevYaw = yaw;
    this._prevYawRate = yawRate;

    // Semi-implicit Euler spring integration (critically/slightly under-damped for organic feel)
    const st = this.stiffScale;

    // 1. Hair / head-mass secondary inertia (pitch & roll follow-through on steps, starts, stops, turns)
    const hk = 58 * st, hc = 11.5 * st;
    const targetHeadP = clamp(-az * 0.011 + ay * 0.009, -0.09, 0.09);
    const targetHeadR = clamp(ax * 0.012 + yawAcc * 0.0045, -0.09, 0.09);
    this.headPV += (hk * (targetHeadP - this.headP) - hc * this.headPV) * h;
    this.headP = clamp(this.headP + this.headPV * h, -0.11, 0.11);
    this.headRV += (hk * (targetHeadR - this.headR) - hc * this.headRV) * h;
    this.headR = clamp(this.headR + this.headRV * h, -0.11, 0.11);

    // 2. Collar / coat-shoulders secondary lag
    const ck = 42 * st, cc = 10.5 * st;
    const targetCollarP = clamp(-az * 0.009 + ay * 0.012, -0.08, 0.08);
    const targetCollarR = clamp(ax * 0.010 + yawRate * 0.018, -0.08, 0.08);
    this.collarPV += (ck * (targetCollarP - this.collarP) - cc * this.collarPV) * h;
    this.collarP = clamp(this.collarP + this.collarPV * h, -0.09, 0.09);
    this.collarRV += (ck * (targetCollarR - this.collarR) - cc * this.collarRV) * h;
    this.collarR = clamp(this.collarR + this.collarRV * h, -0.09, 0.09);

    // 3. Sleeve / trailing wrist follow-through
    const sk = 36 * st, sc = 9.0 * st;
    const targetSL = clamp(-az * 0.012 - yawRate * 0.022, -0.12, 0.12);
    const targetSR = clamp(-az * 0.012 + yawRate * 0.022, -0.12, 0.12);
    this.sleeveLV += (sk * (targetSL - this.sleeveL) - sc * this.sleeveLV) * h;
    this.sleeveL = clamp(this.sleeveL + this.sleeveLV * h, -0.14, 0.14);
    this.sleeveRV += (sk * (targetSR - this.sleeveR) - sc * this.sleeveRV) * h;
    this.sleeveR = clamp(this.sleeveR + this.sleeveRV * h, -0.14, 0.14);

    // Apply subtle secondary motion additively onto target bone Eulers
    if (T.head) { T.head.x += this.headP; T.head.z += this.headR; }
    if (T.neck) { T.neck.x += this.headP * 0.35; T.neck.z += this.headR * 0.35; }
    if (T.clavL) { T.clavL.z += this.collarP * 0.65 - this.collarR * 0.35; }
    if (T.clavR) { T.clavR.z += -this.collarP * 0.65 - this.collarR * 0.35; }
    if (T.handL) { T.handL.x += this.sleeveL; }
    if (T.handR) { T.handR.x += this.sleeveR; }

    // 4. Step any attached Verlet Object3D / Bone chains (scabbards, ponytails, coat tails, ties)
    for (let i = 0; i < this.chains.length; i++) {
      this.chains[i].step(h);
    }
  }
}
