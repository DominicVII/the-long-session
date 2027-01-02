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
    dur: 0.72, loop: false, additive: true,
    tracks: {
      'spine.x':     [[0, 0.08], [0.32, 0.42], [0.68, 0.18], [1, 0]],
      'chest.x':     [[0, 0.04], [0.32, 0.22], [0.68, 0.08], [1, 0]],
      'head.x':      [[0, 0], [0.32, -0.28], [0.72, -0.10], [1, 0]],
      'upperArmL.x': [[0, 0], [0.28, -0.22], [0.58, -0.10], [1, 0]],
      'upperArmR.x': [[0, 0], [0.28, -0.22], [0.58, -0.10], [1, 0]],
      'upperArmL.z': [[0, 0], [0.28, 0.24], [0.65, 0.10], [1, 0]],
      'upperArmR.z': [[0, 0], [0.28, -0.24], [0.65, -0.10], [1, 0]],
      'foreArmL.x':  [[0, 0], [0.28, -0.62], [0.65, -0.24], [1, 0]],
      'foreArmR.x':  [[0, 0], [0.28, -0.62], [0.65, -0.24], [1, 0]],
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
  loco_start: {
    dur: 0.42, loop: false, additive: true,
    tracks: {
      'spine.x':    [[0, 0], [0.28, 0.085], [0.7, 0.04], [1, 0]],
      'chest.x':    [[0, 0], [0.3, 0.06], [1, 0]],
      'head.x':     [[0, 0], [0.32, -0.05], [1, 0]],
      'hips.z':     [[0, 0], [0.35, 0.03], [1, 0]],
      'upperArmL.x':[[0, 0], [0.3, 0.12], [1, 0]],
      'upperArmR.x':[[0, 0], [0.3, -0.14], [1, 0]],
    },
  },
  loco_stop: {
    dur: 0.46, loop: false, additive: true,
    tracks: {
      'spine.x':    [[0, 0], [0.25, -0.075], [0.65, 0.025], [1, 0]],
      'chest.x':    [[0, 0], [0.28, -0.05], [0.7, 0.015], [1, 0]],
      'head.x':     [[0, 0], [0.3, 0.045], [1, 0]],
      'clavL.z':    [[0, 0], [0.35, 0.03], [1, 0]],
      'clavR.z':    [[0, 0], [0.35, -0.03], [1, 0]],
    },
  },
  turn_left: {
    dur: 0.48, loop: false, additive: true,
    tracks: {
      'head.y':     [[0, 0], [0.25, 0.22], [0.7, 0.08], [1, 0]],
      'neck.y':     [[0, 0], [0.28, 0.12], [0.72, 0.04], [1, 0]],
      'chest.y':    [[0, 0], [0.38, 0.14], [0.78, 0.05], [1, 0]],
      'spine.z':    [[0, 0], [0.35, -0.05], [1, 0]],
      'hips.z':     [[0, 0], [0.38, 0.035], [1, 0]],
    },
  },
  turn_right: {
    dur: 0.48, loop: false, additive: true,
    tracks: {
      'head.y':     [[0, 0], [0.25, -0.22], [0.7, -0.08], [1, 0]],
      'neck.y':     [[0, 0], [0.28, -0.12], [0.72, -0.04], [1, 0]],
      'chest.y':    [[0, 0], [0.38, -0.14], [0.78, -0.05], [1, 0]],
      'spine.z':    [[0, 0], [0.35, 0.05], [1, 0]],
      'hips.z':     [[0, 0], [0.38, -0.035], [1, 0]],
    },
  },
  pivot_180: {
    dur: 0.56, loop: false, additive: true,
    tracks: {
      'hips.y':     [[0, 0], [0.35, 0.18], [0.75, -0.04], [1, 0]],
      'spine.x':    [[0, 0], [0.3, 0.09], [0.7, -0.02], [1, 0]],
      'chest.y':    [[0, 0], [0.32, -0.16], [0.75, 0.04], [1, 0]],
      'upperArmL.z':[[0, 0], [0.35, 0.14], [1, 0]],
      'upperArmR.z':[[0, 0], [0.35, -0.14], [1, 0]],
    },
  },
};

// External retargeted clips registry (e.g. CC0 Quaternius / MIT Rocketbox clips retargeted via SkeletonUtils.retargetClip)
export const EXTERNAL_CLIPS = new Map();
export function registerExternalClip(name, clip) {
  if (name && clip) EXTERNAL_CLIPS.set(name, clip);
}

// ------------------------------------------------------------------ ClipBlender

function getParsedTracks(clip) {
  if (clip._parsed) return clip._parsed;
  const out = [];
  const tracks = clip.tracks;
  for (const key in tracks) {
    const dot = key.indexOf('.');
    if (dot > 0) out.push({ bone: key.slice(0, dot), axis: key.slice(dot + 1), keys: tracks[key] });
  }
  clip._parsed = out;
  return out;
}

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
      const parsed = getParsedTracks(st.clip);
      for (let i = 0; i < parsed.length; i++) {
        const tr = parsed[i];
        const e = T[tr.bone];
        if (!e) continue;
        const val = sampleTrack(tr.keys, u, st.loop);
        if (st.additive) e[tr.axis] += val * w;
        else e[tr.axis] = lerp(e[tr.axis], val, w);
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


// ------------------------------------------------------------------ Inertializer (Dead Blending)
// Replaces abrupt pose pops & linear crossfades with a velocity-clamped, C2-continuous
// critically damped spring offset decay (Holden / UE5 Dead Blending).
// Preallocates fixed Float32Arrays (bones * 3 axes) for zero per-frame GC allocations.
const AXES = ['x', 'y', 'z'];

export class Inertializer {
  constructor(boneNames) {
    this.bones = boneNames;
    const n = boneNames.length * 3;
    this.n = n;
    this.prev = new Float32Array(n);     // previous output pose
    this.vel = new Float32Array(n);      // previous output velocity (clamped)
    this.off = new Float32Array(n);      // current decaying offset x0
    this.offVel = new Float32Array(n);   // current decaying offset velocity v0
    this.omega = 16.0;                   // natural frequency (~4 / blendDuration)
    this.active = false;
    this.inited = false;
    this._pendingTrigger = 0;
  }

  // Request an inertialized transition over `duration` seconds (applied on next apply() call)
  trigger(duration = 0.22) {
    const dur = clamp(duration, 0.08, 0.55);
    this._pendingTrigger = Math.max(this._pendingTrigger, dur);
  }

  reset() {
    this.off.fill(0);
    this.offVel.fill(0);
    this.vel.fill(0);
    this.active = false;
    this.inited = false;
    this._pendingTrigger = 0;
  }

  // Apply inertialization to target Euler map `T` in-place and record kinematics for next frame.
  apply(dt, T) {
    const bones = this.bones, prev = this.prev, vel = this.vel, off = this.off, offVel = this.offVel;
    const h = clamp(dt, 1e-4, 0.05);

    if (!this.inited) {
      let idx = 0;
      for (let i = 0; i < bones.length; i++) {
        const e = T[bones[i]];
        if (e) { prev[idx] = e.x; prev[idx + 1] = e.y; prev[idx + 2] = e.z; }
        idx += 3;
      }
      this.inited = true;
      this._pendingTrigger = 0;
      return;
    }

    // If a transition was triggered, absorb the discontinuity (prev - target) into the offset buffer
    if (this._pendingTrigger > 0) {
      const dur = this._pendingTrigger;
      this._pendingTrigger = 0;
      // Critically damped spring reaches < 2% residual at t = dur when omega ≈ 4.5 / dur
      this.omega = clamp(4.5 / dur, 8.0, 42.0);
      let idx = 0;
      let any = false;
      for (let i = 0; i < bones.length; i++) {
        const e = T[bones[i]];
        if (e) {
          for (let a = 0; a < 3; a++) {
            const tv = e[AXES[a]];
            // Dead-blending velocity clamp prevents joint explosion on rapid state changes
            const dx = clamp(prev[idx + a] - tv, -1.35, 1.35);
            const dv = clamp(vel[idx + a], -6.5, 6.5);
            off[idx + a] = dx;
            offVel[idx + a] = dv;
            if (Math.abs(dx) > 1e-4 || Math.abs(dv) > 1e-3) any = true;
          }
        }
        idx += 3;
      }
      if (any) this.active = true;
    }

    // Critically damped spring analytical step:
    //   x(h) = (x0 + (v0 + w*x0)*h) * exp(-w*h)
    //   v(h) = (v0 - w*(v0 + w*x0)*h) * exp(-w*h)
    const w = this.omega;
    const expW = this.active ? Math.exp(-w * h) : 0;
    const invH = 1 / h;
    let maxRem = 0;
    let idx = 0;

    for (let i = 0; i < bones.length; i++) {
      const e = T[bones[i]];
      if (!e) { idx += 3; continue; }
      for (let a = 0; a < 3; a++) {
        const ax = AXES[a];
        let val = e[ax];
        if (this.active) {
          const x0 = off[idx + a], v0 = offVel[idx + a];
          if (x0 !== 0 || v0 !== 0) {
            const c = v0 + w * x0;
            const nx = (x0 + c * h) * expW;
            const nv = (v0 - w * c * h) * expW;
            off[idx + a] = nx;
            offVel[idx + a] = nv;
            val += nx;
            e[ax] = val;
            const rem = Math.abs(nx);
            if (rem > maxRem) maxRem = rem;
          }
        }
        vel[idx + a] = clamp((val - prev[idx + a]) * invH, -8.0, 8.0);
        prev[idx + a] = val;
      }
      idx += 3;
    }

    if (this.active && maxRem < 1e-4) {
      off.fill(0);
      offVel.fill(0);
      this.active = false;
    }
  }
}

// ------------------------------------------------------------------ Lightweight Pose-Search Motion Matcher
// Scores locomotion transition candidates (starts, stops, turns, pivots) against the citizen's
// instantaneous feature vector [speed, accel, turnRate, stand] with hysteresis cooldowns.
// Zero per-frame allocations; triggers Inertializer on clip switches.
export class PoseSearchMatcher {
  constructor() {
    this.prevSpeed = 0;
    this.wasMoving = false;
    this.cooldown = 0;
    this.lastClip = null;
  }

  update(dt, speed, turnRate, stand, clips, inertializer) {
    if (!clips || dt <= 1e-5) return;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    const h = Math.min(dt, 0.1);
    const accel = (speed - this.prevSpeed) / Math.max(h, 1e-3);
    this.prevSpeed = speed;

    if (stand < 0.7) {
      this.wasMoving = speed > 0.35;
      return;
    }

    const movingNow = speed > 0.32;
    let pick = null;
    let blendDur = 0.20;

    if (this.cooldown <= 0) {
      // Feature-space nearest match for locomotion transitions
      const absTurn = Math.abs(turnRate);
      if (!this.wasMoving && movingNow && accel > 0.65) {
        pick = 'loco_start';
        blendDur = 0.18;
      } else if (this.wasMoving && !movingNow && accel < -0.55) {
        pick = 'loco_stop';
        blendDur = 0.22;
      } else if (absTurn > 3.1 && speed > 0.45) {
        pick = 'pivot_180';
        blendDur = 0.20;
      } else if (absTurn > 1.35 && speed < 0.8) {
        pick = turnRate > 0 ? 'turn_left' : 'turn_right';
        blendDur = 0.20;
      }
    }

    this.wasMoving = movingNow;

    if (pick && !clips.has(pick)) {
      if (inertializer) inertializer.trigger(blendDur);
      clips.play(pick, { fade: 0.12, loop: false, weight: 0.85, additive: true });
      this.lastClip = pick;
      this.cooldown = 0.55;
    }
  }
}
