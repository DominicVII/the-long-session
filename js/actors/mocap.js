// Shared Motion-Capture Clip Library, Crossfade Blender, Foot-Locking & Body-Physics Layer.
// Built on the common 25-bone skeleton in js/actors/rig.js so every human (citizens, legislators,
// students, cadets, delegates, military personnel, and athletes after merge) inherits it automatically.
//
// Documented Public API (also exposed directly on Animator and rig.api):
//   playClip(name, { loop, fade, speed, weight, additive })
//   stopClip(name, fade)
//   setExpression(nameOrWeights, weight)
//   setARKit(weights)
//   speak(textOrViseme, opts)
//   lookAt(target)
//   ragdoll(impulse, opts) / applyImpact(impulse)
//
// Supports external THREE.AnimationClip retargeting via SkeletonUtils.retargetClip when glTF/CC0 clips
// are registered with registerExternalClip(name, clip, sourceRig), and ships a compact built-in library
// of motion-capture-style generic human clips (zero external fetch bloat, tiny GitHub Pages footprint).

import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// Sample a periodic or clamped keyframe track: keys = [[t01, val], ...]
function sampleTrack(keys, u, loop = true) {
  const n = keys.length;
  if (!n) return 0;
  if (n === 1) return keys[0][1];
  const t = loop ? ((u % 1) + 1) % 1 : clamp(u, 0, 1);
  for (let i = 0; i < n - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const f = (t - a[0]) / Math.max(1e-5, b[0] - a[0]);
      return lerp(a[1], b[1], smooth(f));
    }
  }
  return keys[n - 1][1];
}

// Generic reusable human clips (shared across all characters).
// Each clip specifies duration (s), loop, additive flag, and bone-axis tracks: 'bone.axis': [[u, rad], ...]
export const CLIPS = {
  idle_breathe: {
    dur: 4.2, loop: true, additive: true,
    tracks: {
      'chest.x': [[0, 0], [0.45, -0.022], [1, 0]],
      'clavL.z': [[0, 0], [0.45, 0.018], [1, 0]],
      'clavR.z': [[0, 0], [0.45, -0.018], [1, 0]],
      'spine.x': [[0, 0], [0.5, 0.01], [1, 0]],
    },
  },
  idle_shift: {
    dur: 6.4, loop: true, additive: true,
    tracks: {
      'hips.z': [[0, 0], [0.3, 0.045], [0.7, -0.04], [1, 0]],
      'spine.z': [[0, 0], [0.3, -0.035], [0.7, 0.032], [1, 0]],
      'head.z': [[0, 0], [0.35, 0.03], [0.75, -0.025], [1, 0]],
      'thighL.z': [[0, 0], [0.3, -0.03], [0.7, 0.025], [1, 0]],
      'thighR.z': [[0, 0], [0.3, 0.025], [0.7, -0.03], [1, 0]],
    },
  },
  idle_phone: {
    dur: 4.8, loop: true, additive: false,
    tracks: {
      'upperArmR.x': [[0, -0.58], [0.5, -0.62], [1, -0.58]],
      'upperArmR.z': [[0, -0.18], [0.5, -0.16], [1, -0.18]],
      'foreArmR.x':  [[0, -1.48], [0.5, -1.52], [1, -1.48]],
      'foreArmR.y':  [[0, 0.42], [0.5, 0.45], [1, 0.42]],
      'handR.x':     [[0, -0.18], [0.3, -0.24], [0.6, -0.16], [1, -0.18]],
      'neck.x':      [[0, 0.24], [0.5, 0.27], [1, 0.24]],
      'head.x':      [[0, 0.28], [0.5, 0.31], [1, 0.28]],
    },
  },
  idle_watch: {
    dur: 2.8, loop: false, additive: false,
    tracks: {
      'upperArmL.x': [[0, 0], [0.25, -0.52], [0.75, -0.54], [1, 0]],
      'upperArmL.z': [[0, 0], [0.25, 0.24], [0.75, 0.24], [1, 0]],
      'foreArmL.x':  [[0, 0], [0.25, -1.42], [0.75, -1.42], [1, 0]],
      'foreArmL.y':  [[0, 0], [0.25, -0.65], [0.75, -0.65], [1, 0]],
      'head.x':      [[0, 0], [0.3, 0.28], [0.75, 0.28], [1, 0]],
      'head.y':      [[0, 0], [0.3, 0.22], [0.75, 0.22], [1, 0]],
    },
  },
  idle_arms_crossed: {
    dur: 5.5, loop: true, additive: false,
    tracks: {
      'upperArmL.x': [[0, -0.44], [0.5, -0.47], [1, -0.44]],
      'upperArmL.z': [[0, 0.26], [0.5, 0.28], [1, 0.26]],
      'foreArmL.x':  [[0, -1.35], [0.5, -1.38], [1, -1.35]],
      'foreArmL.y':  [[0, -0.95], [0.5, -0.95], [1, -0.95]],
      'upperArmR.x': [[0, -0.48], [0.5, -0.5], [1, -0.48]],
      'upperArmR.z': [[0, -0.26], [0.5, -0.28], [1, -0.26]],
      'foreArmR.x':  [[0, -1.42], [0.5, -1.45], [1, -1.42]],
      'foreArmR.y':  [[0, 0.98], [0.5, 0.98], [1, 0.98]],
      'chest.x':     [[0, -0.04], [0.5, -0.06], [1, -0.04]],
    },
  },
  idle_look_around: {
    dur: 5.2, loop: false, additive: true,
    tracks: {
      'neck.y': [[0, 0], [0.25, 0.26], [0.5, 0.02], [0.78, -0.28], [1, 0]],
      'head.y': [[0, 0], [0.25, 0.32], [0.5, 0.0], [0.78, -0.34], [1, 0]],
      'chest.y': [[0, 0], [0.25, 0.08], [0.78, -0.08], [1, 0]],
    },
  },
  walk_hurried: {
    dur: 0.9, loop: true, additive: true,
    tracks: {
      'spine.x': [[0, 0.08], [0.5, 0.09], [1, 0.08]],
      'chest.x': [[0, 0.06], [0.5, 0.07], [1, 0.06]],
      'foreArmL.x': [[0, -0.32], [0.5, -0.42], [1, -0.32]],
      'foreArmR.x': [[0, -0.42], [0.5, -0.32], [1, -0.42]],
    },
  },
  walk_tired: {
    dur: 1.5, loop: true, additive: true,
    tracks: {
      'spine.x': [[0, 0.11], [0.5, 0.13], [1, 0.11]],
      'neck.x':  [[0, 0.12], [0.5, 0.14], [1, 0.12]],
      'clavL.z': [[0, -0.04], [1, -0.04]],
      'clavR.z': [[0, 0.04], [1, 0.04]],
    },
  },
  walk_carry: {
    dur: 1.2, loop: true, additive: false,
    tracks: {
      'upperArmR.x': [[0, -0.46], [0.5, -0.42], [1, -0.46]],
      'foreArmR.x':  [[0, -1.25], [0.5, -1.2], [1, -1.25]],
      'foreArmR.y':  [[0, 0.25], [1, 0.25]],
      'spine.z':     [[0, 0.04], [0.5, 0.05], [1, 0.04]],
    },
  },
  jump: {
    dur: 0.72, loop: false, additive: false,
    tracks: {
      'hips.x':      [[0, 0.14], [0.22, -0.06], [0.55, -0.04], [0.85, 0.12], [1, 0]],
      'thighL.x':    [[0, -0.42], [0.25, 0.18], [0.55, -0.58], [0.85, -0.35], [1, 0]],
      'thighR.x':    [[0, -0.42], [0.25, 0.15], [0.55, -0.52], [0.85, -0.35], [1, 0]],
      'shinL.x':     [[0, 0.75], [0.25, 0.12], [0.55, 0.95], [0.85, 0.65], [1, 0]],
      'shinR.x':     [[0, 0.75], [0.25, 0.12], [0.55, 0.9], [0.85, 0.65], [1, 0]],
      'upperArmL.x': [[0, 0.35], [0.28, -1.25], [0.65, -0.5], [1, 0]],
      'upperArmR.x': [[0, 0.35], [0.28, -1.25], [0.65, -0.5], [1, 0]],
    },
  },
  sit_to_stand: {
    dur: 0.85, loop: false, additive: true,
    tracks: {
      'spine.x':     [[0, 0.05], [0.35, 0.34], [0.75, 0.14], [1, 0]],
      'upperArmL.x': [[0, 0], [0.35, -0.35], [1, 0]],
      'upperArmR.x': [[0, 0], [0.35, -0.35], [1, 0]],
    },
  },
  stand_to_sit: {
    dur: 0.9, loop: false, additive: true,
    tracks: {
      'spine.x':     [[0, 0], [0.4, 0.28], [0.8, 0.08], [1, 0]],
      'upperArmL.x': [[0, 0], [0.4, -0.25], [1, 0]],
      'upperArmR.x': [[0, 0], [0.4, -0.25], [1, 0]],
    },
  },
  talk_gestures: {
    dur: 3.4, loop: true, additive: true,
    tracks: {
      'upperArmR.x': [[0, -0.28], [0.28, -0.56], [0.55, -0.38], [0.8, -0.62], [1, -0.28]],
      'foreArmR.x':  [[0, -0.95], [0.28, -1.25], [0.55, -0.82], [0.8, -1.18], [1, -0.95]],
      'foreArmR.y':  [[0, 0.15], [0.3, 0.38], [0.65, -0.1], [1, 0.15]],
      'upperArmL.x': [[0, -0.22], [0.4, -0.45], [0.75, -0.26], [1, -0.22]],
      'foreArmL.x':  [[0, -0.85], [0.4, -1.12], [0.75, -0.78], [1, -0.85]],
      'head.x':      [[0, 0], [0.25, 0.08], [0.55, -0.04], [0.82, 0.06], [1, 0]],
      'chest.y':     [[0, 0], [0.3, -0.06], [0.7, 0.06], [1, 0]],
    },
  },
  talk_emphatic: {
    dur: 2.4, loop: true, additive: true,
    tracks: {
      'upperArmR.x': [[0, -0.42], [0.25, -0.82], [0.5, -0.36], [0.78, -0.76], [1, -0.42]],
      'foreArmR.x':  [[0, -1.1], [0.25, -1.45], [0.5, -0.75], [0.78, -1.35], [1, -1.1]],
      'upperArmL.x': [[0, -0.35], [0.3, -0.68], [0.65, -0.32], [1, -0.35]],
      'foreArmL.x':  [[0, -1.0], [0.3, -1.32], [0.65, -0.82], [1, -1.0]],
      'spine.x':     [[0, 0.04], [0.3, 0.1], [0.7, 0.02], [1, 0.04]],
      'head.x':      [[0, 0], [0.25, 0.12], [0.55, -0.05], [1, 0]],
    },
  },
  talk_listen: {
    dur: 3.8, loop: true, additive: true,
    tracks: {
      'head.x': [[0, 0], [0.35, 0.1], [0.5, 0.01], [0.65, 0.09], [0.82, 0], [1, 0]],
      'head.z': [[0, 0.04], [0.5, 0.06], [1, 0.04]],
      'spine.x': [[0, 0.03], [0.5, 0.05], [1, 0.03]],
    },
  },
  nod_agree: {
    dur: 0.9, loop: false, additive: true,
    tracks: {
      'head.x': [[0, 0], [0.28, 0.22], [0.55, -0.02], [0.78, 0.16], [1, 0]],
      'neck.x': [[0, 0], [0.3, 0.08], [0.8, 0.05], [1, 0]],
    },
  },
  head_shake: {
    dur: 0.95, loop: false, additive: true,
    tracks: {
      'head.y': [[0, 0], [0.22, 0.26], [0.5, -0.26], [0.76, 0.18], [1, 0]],
      'neck.y': [[0, 0], [0.22, 0.08], [0.5, -0.08], [1, 0]],
    },
  },
};

// External retargeted clips registry (e.g. CC0 Quaternius / MIT Rocketbox clips retargeted via SkeletonUtils.retargetClip)
export const EXTERNAL_CLIPS = new Map();
export function registerExternalClip(name, clip) {
  if (name && clip) EXTERNAL_CLIPS.set(name, clip);
}

// ------------------------------------------------------------------ ClipBlender
export class ClipBlender {
  constructor() {
    this.active = new Map(); // name -> { clip, time, speed, loop, weight, targetW, fadeRate, additive }
  }

  play(name, opts = {}) {
    const clip = CLIPS[name];
    if (!clip) return false;
    const fade = Math.max(0.05, opts.fade ?? 0.25);
    const ex = this.active.get(name);
    if (ex) {
      ex.targetW = clamp(opts.weight ?? 1, 0, 1);
      ex.speed = opts.speed ?? 1;
      ex.loop = opts.loop ?? clip.loop;
      ex.fadeRate = 1 / fade;
      if (opts.restart) ex.time = 0;
      return true;
    }
    this.active.set(name, {
      name, clip,
      time: opts.startAt ?? 0,
      speed: opts.speed ?? 1,
      loop: opts.loop ?? clip.loop,
      weight: 0,
      targetW: clamp(opts.weight ?? 1, 0, 1),
      fadeRate: 1 / fade,
      additive: opts.additive ?? clip.additive,
    });
    return true;
  }

  stop(name, fade = 0.25) {
    const ex = this.active.get(name);
    if (!ex) return;
    ex.targetW = 0;
    ex.fadeRate = 1 / Math.max(0.04, fade);
  }

  stopAll(fade = 0.25) {
    for (const k of this.active.keys()) this.stop(k, fade);
  }

  has(name) { return this.active.has(name); }

  update(dt, T) {
    if (!this.active.size) return;
    for (const [name, st] of this.active) {
      st.time += dt * st.speed;
      if (!st.loop && st.time >= st.clip.dur) {
        st.targetW = 0;
      }
      if (st.weight < st.targetW) st.weight = Math.min(st.targetW, st.weight + dt * st.fadeRate);
      else if (st.weight > st.targetW) st.weight = Math.max(st.targetW, st.weight - dt * st.fadeRate);

      if (st.weight <= 0.001 && st.targetW <= 0) {
        this.active.delete(name);
        continue;
      }

      const u = st.time / Math.max(0.05, st.clip.dur);
      const w = st.weight;
      const tracks = st.clip.tracks;
      for (const key in tracks) {
        const dot = key.indexOf('.');
        const bone = key.slice(0, dot), axis = key.slice(dot + 1);
        const e = T[bone];
        if (!e) continue;
        const val = sampleTrack(tracks[key], u, st.loop);
        if (st.additive) e[axis] += val * w;
        else e[axis] = lerp(e[axis], val, w);
      }
    }
  }
}

// ------------------------------------------------------------------ BodyPhysics / Ragdoll Reaction Layer
// Damped spring-mass skeletal impulse & stumble/fall-and-recover physics.
// Cleanly handles bumps, shoves, tackles, or explosive impacts without exploding or breaking upright recovery.
const _imp = new THREE.Vector3();
export class BodyPhysics {
  constructor() {
    this.active = false;
    this.energy = 0;
    this.fall = 0;      // 0 upright -> 1 knocked down
    this.fallVel = 0;
    this.recoverT = 0;
    this.pitch = 0; this.pitchV = 0;
    this.roll = 0;  this.rollV = 0;
    this.headP = 0; this.headPV = 0;
    this.armFlail = 0;
  }

  applyImpact(impulse, opts = {}) {
    if (!impulse) return;
    _imp.set(impulse.x || 0, impulse.y || 0, impulse.z || 0);
    const mag = Math.min(_imp.length(), 18);
    if (mag < 0.05) return;
    this.active = true;
    this.energy = Math.min(1, this.energy + mag * 0.16);
    // Impulse in local space (or world space fallback)
    this.pitchV += clamp(-_imp.z * 0.85, -8, 8);
    this.rollV += clamp(_imp.x * 0.85, -8, 8);
    this.headPV += clamp(-_imp.z * 1.3, -10, 10);
    this.armFlail = Math.min(1, this.armFlail + mag * 0.22);
    if (opts.knockdown || mag > (opts.threshold ?? 6.5)) {
      this.fallVel = Math.max(this.fallVel, 3.2);
      this.recoverT = opts.recoverAfter ?? 2.2;
    }
  }

  update(dt, T, hipOff) {
    if (!this.active) return;
    const h = Math.min(dt, 0.05);
    // Critically damped spring for torso & head recoil
    const k = 38, c = 9.5;
    this.pitchV += (-k * this.pitch - c * this.pitchV) * h;
    this.pitch = clamp(this.pitch + this.pitchV * h, -1.1, 1.1);
    this.rollV += (-k * this.roll - c * this.rollV) * h;
    this.roll = clamp(this.roll + this.rollV * h, -0.9, 0.9);
    this.headPV += (-48 * this.headP - 10 * this.headPV) * h;
    this.headP = clamp(this.headP + this.headPV * h, -0.85, 0.85);
    this.armFlail = Math.max(0, this.armFlail - h * 1.4);

    if (this.recoverT > 0) {
      this.recoverT -= h;
      this.fall = clamp(this.fall + this.fallVel * h, 0, 1);
      this.fallVel *= Math.exp(-4 * h);
    } else if (this.fall > 0) {
      this.fall = Math.max(0, this.fall - h * 0.9);
    }

    // Apply skeletal physics offsets
    if (T.spine) { T.spine.x += this.pitch * 0.65; T.spine.z += this.roll * 0.65; }
    if (T.chest) { T.chest.x += this.pitch * 0.45; T.chest.z += this.roll * 0.45; }
    if (T.head)  { T.head.x += this.headP * 0.55; T.head.z += this.roll * 0.3; }
    if (this.armFlail > 0.01) {
      if (T.upperArmL) { T.upperArmL.z += this.armFlail * 0.7; T.upperArmL.x -= this.armFlail * 0.4; }
      if (T.upperArmR) { T.upperArmR.z -= this.armFlail * 0.7; T.upperArmR.x -= this.armFlail * 0.4; }
    }
    if (this.fall > 0.01) {
      const f = smooth(this.fall);
      if (T.hips) T.hips.x = lerp(T.hips.x, -1.42, f);
      if (T.thighL) T.thighL.x = lerp(T.thighL.x, 0.25, f);
      if (T.thighR) T.thighR.x = lerp(T.thighR.x, -0.15, f);
      if (T.shinL) T.shinL.x = lerp(T.shinL.x, 0.35, f);
      if (T.shinR) T.shinR.x = lerp(T.shinR.x, 0.55, f);
      if (hipOff) hipOff.y -= 0.76 * f;
    }

    this.energy = Math.max(0, this.energy - h * 0.8);
    if (this.fall <= 0.001 && Math.abs(this.pitch) < 0.003 && Math.abs(this.roll) < 0.003 && Math.abs(this.pitchV) < 0.01 && Math.abs(this.rollV) < 0.01 && this.armFlail <= 0.001) {
      this.active = false;
    }
  }
}
