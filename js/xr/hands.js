// WebXR articulated hand tracking + procedural Quest 2 controller meshes + mixed input + gesture recognizer.
// 100% offline: uses lightweight InstancedMesh joint spheres & bone capsules (2 draw calls per hand) — no external CDN GLBs.

import * as THREE from 'three';

const JOINT_NAMES = [
  'wrist',
  'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip',
];

const BONE_PAIRS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8], [8, 9],
  [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
  [0, 15], [15, 16], [16, 17], [17, 18], [18, 19],
  [0, 20], [20, 21], [21, 22], [22, 23], [23, 24],
];

// Hysteresis & debounce constants (meters / milliseconds)
const PINCH_ENTER_M = 0.025;
const PINCH_EXIT_M = 0.038;
const PINCH_DEBOUNCE_MS = 45;
const PINCH_HOLD_MS = 380;
const FIST_DIST_M = 0.068;
const FIST_HOLD_MS = 550;
const FIST_COOLDOWN_MS = 850;
const PALM_ENTER_DOT = 0.56;
const PALM_EXIT_DOT = 0.38;
const PALM_DEBOUNCE_MS = 180;

function makeHandVisual() {
  const group = new THREE.Group();
  group.name = 'xr-hand-visual';

  const jointGeo = new THREE.SphereGeometry(1, 10, 8);
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0xd8b89a,
    roughness: 0.55,
    metalness: 0.08,
  });
  const joints = new THREE.InstancedMesh(jointGeo, jointMat, JOINT_NAMES.length);
  joints.frustumCulled = false;
  joints.count = JOINT_NAMES.length;

  const boneGeo = new THREE.CylinderGeometry(0.0062, 0.0068, 1, 8);
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xc9a482,
    roughness: 0.6,
    metalness: 0.05,
  });
  const bones = new THREE.InstancedMesh(boneGeo, boneMat, BONE_PAIRS.length);
  bones.frustumCulled = false;
  bones.count = BONE_PAIRS.length;

  // Pinch-proximity gold ring between thumb and index tip
  const pinchGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.011, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xe8cf96, transparent: true, opacity: 0.0 })
  );
  pinchGlow.visible = false;

  group.add(joints, bones, pinchGlow);
  group.visible = false;
  return { group, joints, bones, pinchGlow };
}

function makeControllerVisual(side) {
  const g = new THREE.Group();
  g.name = 'xr-controller-' + side;
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6e7ea, roughness: 0.42, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e232c, roughness: 0.65, metalness: 0.15 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xc9a45c });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.115, 12), bodyMat);
  grip.rotation.x = Math.PI * 0.18;
  grip.position.set(0, -0.04, 0.025);

  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.016, 14), darkMat);
  face.rotation.x = -Math.PI * 0.25;
  face.position.set(0, 0.005, -0.005);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 22), bodyMat);
  ring.rotation.x = Math.PI * 0.35;
  ring.position.set(0, 0.028, -0.022);

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.014, 10), goldMat);
  stick.position.set(side === 'left' ? 0.005 : -0.005, 0.016, -0.004);

  g.add(grip, face, ring, stick);
  g.visible = false;
  return g;
}

function makeRayLine() {
  const geo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -6),
  ]);
  const mat = new THREE.LineBasicMaterial({ color: 0xe8cf96, transparent: true, opacity: 0.72 });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

function makeSideState(side) {
  return {
    side,
    connected: false,
    mode: 'none', // 'hand' | 'controller' | 'none'
    inputSource: null,
    controller: null,
    grip: null,
    hand: null,
    rayOrigin: new THREE.Vector3(),
    rayDir: new THREE.Vector3(0, 0, -1),
    rayActive: false,
    wristPos: new THREE.Vector3(),
    wristQuat: new THREE.Quaternion(),
    palmNormal: new THREE.Vector3(0, 1, 0),
    pinchPos: new THREE.Vector3(),
    pinchDist: 1,
    pinching: false,
    pinchHolding: false,
    _pinchCandidateAt: 0,
    _pinchStartAt: 0,
    pointing: false,
    palmUp: false,
    _palmCandidateAt: 0,
    fisting: false,
    _fistStartAt: 0,
    _fistCooldownUntil: 0,
    // Controller axes & buttons
    axes: [0, 0, 0, 0],
    trigger: false,
    _prevTrigger: false,
    squeeze: false,
    btnA: false,
    _prevBtnA: false,
    btnB: false,
    _prevBtnB: false,
    // Simulated / synthetic override for headless QA
    _sim: null,
  };
}

export class XRHands {
  constructor(renderer, dolly) {
    this.renderer = renderer;
    this.dolly = dolly;
    this.sides = { left: makeSideState('left'), right: makeSideState('right') };
    this.events = [];

    this.visuals = {
      left: { hand: makeHandVisual(), ctrl: makeControllerVisual('left'), ray: makeRayLine() },
      right: { hand: makeHandVisual(), ctrl: makeControllerVisual('right'), ray: makeRayLine() },
    };
    this.dolly.add(this.visuals.left.hand.group, this.visuals.right.hand.group);
    this.dolly.add(this.visuals.left.ray, this.visuals.right.ray);

    // Scratch math objects (zero per-frame allocations)
    this._m4 = new THREE.Matrix4();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._q1 = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
    this._scale = new THREE.Vector3();
    this._jointPos = Array.from({ length: JOINT_NAMES.length }, () => new THREE.Vector3());
    this._jointRad = new Float32Array(JOINT_NAMES.length);

    // Bind WebXR slots 0 and 1
    this.slots = [0, 1].map((idx) => this._bindSlot(idx));
  }

  _bindSlot(index) {
    const xr = this.renderer.xr;
    const controller = xr.getController(index);
    const grip = xr.getControllerGrip(index);
    const hand = xr.getHand(index);
    this.dolly.add(controller, grip, hand);

    const slot = { index, controller, grip, hand, side: null, source: null };

    const onConnect = (e) => {
      const src = e.data;
      if (!src) return;
      const side = src.handedness === 'left' ? 'left' : src.handedness === 'right' ? 'right' : (index === 0 ? 'left' : 'right');
      slot.side = side;
      slot.source = src;
      const st = this.sides[side];
      st.connected = true;
      st.inputSource = src;
      st.controller = controller;
      st.grip = grip;
      st.hand = hand;
      st.mode = src.hand ? 'hand' : 'controller';

      // Attach procedural controller mesh to grip if controller
      const ctrlVis = this.visuals[side].ctrl;
      if (ctrlVis.parent !== grip) grip.add(ctrlVis);
      ctrlVis.visible = st.mode === 'controller';
      this.visuals[side].hand.group.visible = st.mode === 'hand';
    };

    const onDisconnect = () => {
      const side = slot.side;
      if (side && this.sides[side].inputSource === slot.source) {
        const st = this.sides[side];
        st.connected = false;
        st.mode = 'none';
        st.inputSource = null;
        st.pinching = false;
        st.pinchHolding = false;
        st.palmUp = false;
        st.rayActive = false;
        this.visuals[side].hand.group.visible = false;
        this.visuals[side].ctrl.visible = false;
        this.visuals[side].ray.visible = false;
      }
      slot.side = null;
      slot.source = null;
    };

    controller.addEventListener('connected', onConnect);
    controller.addEventListener('disconnected', onDisconnect);
    hand.addEventListener('connected', onConnect);
    hand.addEventListener('disconnected', onDisconnect);

    return slot;
  }

  // Push a semantic gesture event consumed by xr.js / locomotion.js / panels.js
  _emit(type, side, extra = null) {
    this.events.push({ type, side, ...extra });
  }

  consumeEvents() {
    if (!this.events.length) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  // Deterministic helper for headless QA / emulated hand verification
  setSimulatedHand(side, spec) {
    const st = this.sides[side];
    if (!st) return;
    st._sim = spec || null;
    if (spec) {
      st.connected = true;
      st.mode = 'hand';
      this.visuals[side].hand.group.visible = true;
      this.visuals[side].ctrl.visible = false;
    }
  }

  update(now, headWorldPos, dollyWorldInv) {
    for (const side of ['left', 'right']) {
      const st = this.sides[side];
      const vis = this.visuals[side];

      if (st._sim) {
        this._updateSimulated(st, vis, now, headWorldPos, dollyWorldInv);
        continue;
      }

      if (!st.connected) {
        vis.hand.group.visible = false;
        vis.ctrl.visible = false;
        vis.ray.visible = false;
        continue;
      }

      // Dynamically detect if inputSource switched between hand and controller
      // Trust the input source itself: joint objects stay 'visible' after a hand is swapped for a controller (mixed input).
      const hasHand = !!st.inputSource?.hand;
      if (hasHand && st.mode !== 'hand') {
        st.mode = 'hand';
        vis.hand.group.visible = true;
        vis.ctrl.visible = false;
      } else if (!hasHand && st.mode !== 'controller') {
        st.mode = 'controller';
        vis.hand.group.visible = false;
        vis.ctrl.visible = true;
      }

      if (st.mode === 'hand') {
        this._updateHand(st, vis, now, headWorldPos, dollyWorldInv);
      } else {
        this._updateController(st, vis, now);
      }
    }
  }

  _updateSimulated(st, vis, now, headWorldPos, dollyWorldInv) {
    const sim = st._sim;
    // Render a visible articulated hand pose in dolly space so screenshots show real hand geometry
    const base = sim.wristLocal || (st.side === 'left' ? new THREE.Vector3(-0.22, 1.28, -0.38) : new THREE.Vector3(0.24, 1.30, -0.40));
    const fingerDirs = [
      new THREE.Vector3(st.side === 'left' ? 0.035 : -0.035, 0.01, -0.03), // thumb
      new THREE.Vector3(st.side === 'left' ? 0.018 : -0.018, 0.005, -0.095), // index
      new THREE.Vector3(0, 0.004, -0.105), // middle
      new THREE.Vector3(st.side === 'left' ? -0.016 : 0.016, 0.002, -0.095), // ring
      new THREE.Vector3(st.side === 'left' ? -0.032 : 0.032, 0.0, -0.08), // pinky
    ];
    this._jointPos[0].copy(base);
    this._jointRad[0] = 0.017;
    const fingerSpecs = [
      { start: 1, count: 4, dir: fingerDirs[0] }, // thumb: 1..4
      { start: 5, count: 5, dir: fingerDirs[1] }, // index: 5..9
      { start: 10, count: 5, dir: fingerDirs[2] }, // middle: 10..14
      { start: 15, count: 5, dir: fingerDirs[3] }, // ring: 15..19
      { start: 20, count: 5, dir: fingerDirs[4] }, // pinky: 20..24
    ];
    for (let f = 0; f < 5; f++) {
      const { start, count, dir } = fingerSpecs[f];
      const curl = (sim.pinch && (f === 0 || f === 1)) ? 0.72 : (sim.fist ? 0.30 : 1.0);
      for (let seg = 0; seg < count; seg++) {
        const ji = start + seg;
        const frac = ((seg + 1) / count) * curl;
        this._jointPos[ji].copy(base).addScaledVector(dir, frac);
        this._jointRad[ji] = seg === count - 1 ? 0.0072 : 0.0092 - seg * 0.0005;
      }
    }
    if (sim.pinch) {
      // Bring thumb-tip [4] to index-tip [9]
      this._jointPos[4].copy(this._jointPos[9]).add(new THREE.Vector3(0, -0.006, 0));
    }
    this._uploadHandInstances(vis.hand, sim.pinch ? 0.012 : 0.06);

    // World transforms
    st.wristPos.copy(base).applyMatrix4(this.dolly.matrixWorld);
    st.wristQuat.setFromRotationMatrix(this.dolly.matrixWorld);
    st.pinchPos.copy(this._jointPos[9]).applyMatrix4(this.dolly.matrixWorld);

    if (sim.rayOrigin && sim.rayDir) {
      st.rayOrigin.copy(sim.rayOrigin);
      st.rayDir.copy(sim.rayDir).normalize();
      st.rayActive = true;
      this._updateRayLine(vis.ray, st.rayOrigin, st.rayDir, dollyWorldInv, sim.rayLen || 5);
    } else {
      st.rayActive = false;
      vis.ray.visible = false;
    }

    st.palmUp = !!sim.palmUp;
    st.pointing = !!sim.pointing;

    // Trigger pinch state transitions cleanly
    this._processPinch(st, sim.pinch ? 0.012 : 0.06, now);
  }

  _updateHand(st, vis, now, headWorldPos, dollyWorldInv) {
    const hand = st.hand;
    if (!hand?.joints) return;

    const wrist = hand.joints['wrist'];
    if (!wrist || !wrist.visible) {
      vis.hand.group.visible = false;
      vis.ray.visible = false;
      st.rayActive = false;
      return;
    }
    vis.hand.group.visible = true;

    // Sample all 25 joints in dolly-local space
    for (let i = 0; i < JOINT_NAMES.length; i++) {
      const j = hand.joints[JOINT_NAMES[i]];
      if (j && j.visible) {
        this._jointPos[i].copy(j.position);
        this._jointRad[i] = j.jointRadius || (i === 0 ? 0.017 : 0.0085);
      } else {
        this._jointPos[i].copy(wrist.position);
        this._jointRad[i] = 0.005;
      }
    }

    // Pinch distance (thumb-tip [4] to index-tip [9])
    const thumbTip = this._jointPos[4];
    const indexTip = this._jointPos[9];
    const pinchDist = thumbTip.distanceTo(indexTip);
    st.pinchDist = pinchDist;

    this._uploadHandInstances(vis.hand, pinchDist);

    // World-space wrist and pinch midpoint
    st.wristPos.copy(this._jointPos[0]).applyMatrix4(this.dolly.matrixWorld);
    st.wristQuat.copy(wrist.quaternion);
    st.pinchPos.copy(thumbTip).add(indexTip).multiplyScalar(0.5).applyMatrix4(this.dolly.matrixWorld);

    // Pinch gesture with hysteresis & debounce
    this._processPinch(st, pinchDist, now);

    // Pointing detection: index extended, middle/ring/pinky relatively curled
    const wristL = this._jointPos[0];
    const idxLen = indexTip.distanceTo(wristL);
    const midLen = this._jointPos[14].distanceTo(wristL);
    const ringLen = this._jointPos[19].distanceTo(wristL);
    st.pointing = idxLen > 0.115 && (idxLen > midLen + 0.015 || idxLen > ringLen + 0.02);

    // Aim ray: prefer controller targetRay if available (Quest exposes hand pointer ray on controller!), else index proximal -> tip
    if (st.controller) {
      st.controller.getWorldPosition(st.rayOrigin);
      st.controller.getWorldDirection(st.rayDir).negate();
      st.rayActive = true;
    } else {
      this._v1.copy(this._jointPos[6]).applyMatrix4(this.dolly.matrixWorld);
      this._v2.copy(indexTip).applyMatrix4(this.dolly.matrixWorld);
      st.rayOrigin.copy(this._v2);
      st.rayDir.copy(this._v2).sub(this._v1).normalize();
      st.rayActive = true;
    }

    // Show pointer ray when pointing or pinching (keep clean when palm-up menu is open on left)
    if (st.rayActive && !st.palmUp) {
      this._updateRayLine(vis.ray, st.rayOrigin, st.rayDir, dollyWorldInv, 6);
    } else {
      vis.ray.visible = false;
    }

    // Palm-up detection (wrist -> index-metacarpal [5] cross wrist -> pinky-metacarpal [20])
    this._v1.copy(this._jointPos[5]).sub(wristL);
    this._v2.copy(this._jointPos[20]).sub(wristL);
    if (st.side === 'left') this._v3.crossVectors(this._v1, this._v2);
    else this._v3.crossVectors(this._v2, this._v1);
    if (this._v3.lengthSq() > 1e-8) {
      this._v3.normalize().transformDirection(this.dolly.matrixWorld);
      st.palmNormal.copy(this._v3);
      const upDot = st.palmNormal.y;
      const toHead = this._v4.copy(headWorldPos).sub(st.wristPos).normalize();
      const headDot = st.palmNormal.dot(toHead);
      const score = upDot * 0.65 + headDot * 0.35;
      if (!st.palmUp) {
        if (score > PALM_ENTER_DOT) {
          if (!st._palmCandidateAt) st._palmCandidateAt = now;
          if (now - st._palmCandidateAt >= PALM_DEBOUNCE_MS) {
            st.palmUp = true;
            this._emit('palmUpStart', st.side);
          }
        } else {
          st._palmCandidateAt = 0;
        }
      } else {
        if (score < PALM_EXIT_DOT) {
          st.palmUp = false;
          st._palmCandidateAt = 0;
          this._emit('palmUpEnd', st.side);
        }
      }
    }

    // Fist-hold ("Back"): all 4 fingertips close to middle-metacarpal [10]
    const palmCenter = this._jointPos[10];
    const isFist =
      this._jointPos[9].distanceTo(palmCenter) < FIST_DIST_M &&
      this._jointPos[14].distanceTo(palmCenter) < FIST_DIST_M &&
      this._jointPos[19].distanceTo(palmCenter) < FIST_DIST_M &&
      this._jointPos[24].distanceTo(palmCenter) < FIST_DIST_M &&
      !st.palmUp;

    if (isFist) {
      if (!st._fistStartAt) st._fistStartAt = now;
      if (!st.fisting && now >= st._fistCooldownUntil && now - st._fistStartAt >= FIST_HOLD_MS) {
        st.fisting = true;
        st._fistCooldownUntil = now + FIST_COOLDOWN_MS;
        this._emit('back', st.side);
      }
    } else {
      st.fisting = false;
      st._fistStartAt = 0;
    }
  }

  _processPinch(st, pinchDist, now) {
    if (!st.pinching) {
      if (pinchDist < PINCH_ENTER_M) {
        if (!st._pinchCandidateAt) st._pinchCandidateAt = now;
        if (now - st._pinchCandidateAt >= PINCH_DEBOUNCE_MS) {
          st.pinching = true;
          st.pinchHolding = false;
          st._pinchStartAt = now;
          this._emit('pinchStart', st.side, { pos: st.pinchPos.clone(), origin: st.rayOrigin.clone(), dir: st.rayDir.clone() });
        }
      } else {
        st._pinchCandidateAt = 0;
      }
    } else {
      if (!st.pinchHolding && now - st._pinchStartAt >= PINCH_HOLD_MS) {
        st.pinchHolding = true;
        this._emit('pinchHoldStart', st.side, { pos: st.pinchPos.clone() });
      }
      if (pinchDist > PINCH_EXIT_M) {
        const dur = now - st._pinchStartAt;
        const wasHold = st.pinchHolding;
        st.pinching = false;
        st.pinchHolding = false;
        st._pinchCandidateAt = 0;
        if (wasHold) {
          this._emit('pinchHoldEnd', st.side, { pos: st.pinchPos.clone() });
        }
        // A release is always a select/teleport candidate; xr.js ignores it when that pinch actually grabbed a prop.
        // (Tying the tap to wall-clock duration made slow frames, or a deliberate press, swallow the selection.)
        this._emit('pinchTap', st.side, { pos: st.pinchPos.clone(), origin: st.rayOrigin.clone(), dir: st.rayDir.clone(), held: wasHold, dur });
        this._emit('pinchEnd', st.side, { pos: st.pinchPos.clone() });
      }
    }
  }

  _updateController(st, vis, now) {
    vis.hand.group.visible = false;
    vis.ctrl.visible = true;

    const ctrl = st.controller;
    if (ctrl) {
      ctrl.getWorldPosition(st.rayOrigin);
      ctrl.getWorldDirection(st.rayDir).negate();
      st.wristPos.copy(st.rayOrigin);
      st.pinchPos.copy(st.rayOrigin);
      st.rayActive = true;
      this._updateRayLine(vis.ray, st.rayOrigin, st.rayDir, this.dolly.matrixWorld.clone().invert(), 6);
    }

    const gp = st.inputSource?.gamepad;
    if (!gp) return;

    // Standard WebXR xr-standard gamepad mapping:
    // axes[2], axes[3] = thumbstick X, Y (fallback axes[0], axes[1])
    st.axes[0] = gp.axes[0] || 0;
    st.axes[1] = gp.axes[1] || 0;
    st.axes[2] = gp.axes.length > 2 ? gp.axes[2] : (gp.axes[0] || 0);
    st.axes[3] = gp.axes.length > 3 ? gp.axes[3] : (gp.axes[1] || 0);

    const trig = !!(gp.buttons[0]?.pressed || (gp.buttons[0]?.value ?? 0) > 0.65);
    const squeeze = !!(gp.buttons[1]?.pressed || (gp.buttons[1]?.value ?? 0) > 0.65);
    const btnA = !!gp.buttons[4]?.pressed;
    const btnB = !!gp.buttons[5]?.pressed;

    st.trigger = trig;
    st.squeeze = squeeze;
    st.btnA = btnA;
    st.btnB = btnB;

    // Map trigger to pinchStart / pinchTap / pinchEnd so controller & hand share identical selection semantics
    if (trig && !st._prevTrigger) {
      st.pinching = true;
      st._pinchStartAt = now;
      this._emit('pinchStart', st.side, { pos: st.rayOrigin.clone(), origin: st.rayOrigin.clone(), dir: st.rayDir.clone() });
    } else if (!trig && st._prevTrigger) {
      st.pinching = false;
      this._emit('pinchTap', st.side, { pos: st.rayOrigin.clone(), origin: st.rayOrigin.clone(), dir: st.rayDir.clone() });
      this._emit('pinchEnd', st.side, { pos: st.rayOrigin.clone() });
    }
    st._prevTrigger = trig;

    // Y / B button toggles wrist menu on that side (helpful in mixed input with left controller!)
    if (btnB && !st._prevBtnB) {
      this._emit('menuToggle', st.side);
    }
    st._prevBtnB = btnB;

    // X / A button triggers Back
    if (btnA && !st._prevBtnA) {
      this._emit('back', st.side);
    }
    st._prevBtnA = btnA;
  }

  _uploadHandInstances(handVis, pinchDist) {
    // Upload 25 joint spheres
    for (let i = 0; i < JOINT_NAMES.length; i++) {
      const r = this._jointRad[i];
      this._scale.set(r, r, r);
      this._m4.compose(this._jointPos[i], this._q1.identity(), this._scale);
      handVis.joints.setMatrixAt(i, this._m4);
    }
    handVis.joints.instanceMatrix.needsUpdate = true;

    // Upload 24 bone cylinders
    for (let i = 0; i < BONE_PAIRS.length; i++) {
      const [a, b] = BONE_PAIRS[i];
      const pa = this._jointPos[a], pb = this._jointPos[b];
      const len = pa.distanceTo(pb);
      this._v1.copy(pa).add(pb).multiplyScalar(0.5);
      if (len > 1e-4) {
        this._v2.copy(pb).sub(pa).divideScalar(len);
        this._q1.setFromUnitVectors(this._up, this._v2);
      } else {
        this._q1.identity();
      }
      this._scale.set(1, Math.max(0.001, len), 1);
      this._m4.compose(this._v1, this._q1, this._scale);
      handVis.bones.setMatrixAt(i, this._m4);
    }
    handVis.bones.instanceMatrix.needsUpdate = true;

    // Pinch glow feedback between thumb & index tip
    const nearPinch = pinchDist < 0.055;
    handVis.pinchGlow.visible = nearPinch;
    if (nearPinch) {
      handVis.pinchGlow.position.copy(this._jointPos[4]).add(this._jointPos[9]).multiplyScalar(0.5);
      const t = Math.max(0, Math.min(1, 1 - (pinchDist - 0.015) / 0.04));
      handVis.pinchGlow.material.opacity = 0.25 + t * 0.65;
      const sc = 0.6 + t * 0.7;
      handVis.pinchGlow.scale.setScalar(sc);
    }
  }

  _updateRayLine(line, worldOrigin, worldDir, dollyInv, length = 6) {
    const pos = line.geometry.attributes.position;
    this._v1.copy(worldOrigin).applyMatrix4(dollyInv);
    this._v2.copy(worldOrigin).addScaledVector(worldDir, length).applyMatrix4(dollyInv);
    pos.setXYZ(0, this._v1.x, this._v1.y, this._v1.z);
    pos.setXYZ(1, this._v2.x, this._v2.y, this._v2.z);
    pos.needsUpdate = true;
    line.visible = true;
  }

  setRayLength(side, len, highlight = false) {
    const line = this.visuals[side]?.ray;
    if (!line || !line.visible) return;
    line.material.color.setHex(highlight ? 0x7fe8a8 : 0xe8cf96);
    const st = this.sides[side];
    if (st?.rayActive) {
      this._updateRayLine(line, st.rayOrigin, st.rayDir, this.dolly.matrixWorld.clone().invert(), len);
    }
  }

  summary() {
    return {
      left: { connected: this.sides.left.connected, mode: this.sides.left.mode, pinching: this.sides.left.pinching, palmUp: this.sides.left.palmUp },
      right: { connected: this.sides.right.connected, mode: this.sides.right.mode, pinching: this.sides.right.pinching, palmUp: this.sides.right.palmUp },
    };
  }
}
