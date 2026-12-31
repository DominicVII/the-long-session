// Deterministic sports ball/puck physics, athlete motion/expression thin layer, and crowd LOD.
// Zero Math.random(): every spin vector, bounce, and expression curve is seeded deterministically.
// Does NOT modify shared citizen rig/face/animation files; feature-detects Neptune's upcoming
// 52-blendshape face rig & Quaternius CC0 mocap clips and falls back cleanly when absent.
import { clamp, hashStr } from '../util.js';

export const GRAVITY = 9.81;
export const ATHLETE_CLOSE_DIST_SQ = 38 * 38;
export const CROWD_CLOSE_DIST_SQ = 42 * 42;

export const BALL_PROPS = {
  football:   { r: 0.14, mass: 0.42, restitution: 0.52, drag: 0.018, magnus: 0.012, friction: 0.48, spinBase: 22 },
  baseball:   { r: 0.04, mass: 0.145, restitution: 0.56, drag: 0.022, magnus: 0.028, friction: 0.35, spinBase: 28 },
  basketball: { r: 0.12, mass: 0.62, restitution: 0.78, drag: 0.016, magnus: 0.010, friction: 0.42, spinBase: 14 },
  hockey:     { r: 0.04, mass: 0.17, restitution: 0.35, drag: 0.008, magnus: 0.004, friction: 0.04, spinBase: 10 },
  soccer:     { r: 0.11, mass: 0.43, restitution: 0.65, drag: 0.019, magnus: 0.024, friction: 0.32, spinBase: 18 },
  pong:       { r: 0.02, mass: 0.003, restitution: 0.86, drag: 0.045, magnus: 0.036, friction: 0.22, spinBase: 34 },
};

// Seeded deterministic signed unit value in [-1, 1]
function seededUnit(key) {
  return ((hashStr(String(key)) % 2001) - 1000) / 1000;
}

// Create a mutable rigid-body ball/puck state (zero per-frame allocations when reused)
export function createBallState(sport = 'football', pos = { x: 0, y: 1, z: 0 }, vel = { x: 0, y: 0, z: 0 }, spin = { x: 0, y: 0, z: 0 }) {
  return {
    sport,
    x: pos.x || 0, y: pos.y || 0, z: pos.z || 0,
    vx: vel.x || 0, vy: vel.y || 0, vz: vel.z || 0,
    wx: spin.x || 0, wy: spin.y || 0, wz: spin.z || 0,
    bounces: 0,
    grounded: false,
  };
}

// Full forward-integrated deterministic 3D ball/puck physics step:
// gravity + aerodynamic drag + Magnus spin force (omega x v) + floor restitution & spin friction + board bounds.
export function stepBallPhysics(st, dt, bounds = null) {
  const prop = BALL_PROPS[st.sport] || BALL_PROPS.soccer;
  const subSteps = dt > 0.02 ? Math.min(4, Math.ceil(dt / 0.016)) : 1;
  const h = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    const speed = Math.hypot(st.vx, st.vy, st.vz);
    // Aerodynamic drag: -k_d * |v| * v
    const dragScale = prop.drag * speed;
    // Magnus force: k_m * (omega x v)
    const mx = prop.magnus * (st.wy * st.vz - st.wz * st.vy);
    const my = prop.magnus * (st.wz * st.vx - st.wx * st.vz);
    const mz = prop.magnus * (st.wx * st.vy - st.wy * st.vx);

    const ax = -dragScale * st.vx + mx;
    const ay = -GRAVITY - dragScale * st.vy + my;
    const az = -dragScale * st.vz + mz;

    st.vx += ax * h;
    st.vy += ay * h;
    st.vz += az * h;

    st.x += st.vx * h;
    st.y += st.vy * h;
    st.z += st.vz * h;

    // Spin air decay
    const spinDecay = Math.exp(-0.35 * h);
    st.wx *= spinDecay;
    st.wy *= spinDecay;
    st.wz *= spinDecay;

    // Ground / floor / ice collision with restitution & tangential friction
    const floorY = prop.r;
    if (st.y <= floorY) {
      st.y = floorY;
      if (st.vy < -0.35) {
        st.vy = -st.vy * prop.restitution;
        st.bounces++;
        st.grounded = false;
        // Spin-coupled tangential kick on bounce
        st.vx = st.vx * (1 - prop.friction * 0.25) + st.wz * prop.r * 0.18;
        st.vz = st.vz * (1 - prop.friction * 0.25) - st.wx * prop.r * 0.18;
        st.wx *= 0.78; st.wz *= 0.78;
      } else {
        st.vy = 0;
        st.grounded = true;
        // Rolling / ice sliding friction
        const slide = Math.max(0, 1 - prop.friction * 2.2 * h);
        st.vx *= slide;
        st.vz *= slide;
      }
    }

    // Optional arena / rink dasher-board bounds
    if (bounds) {
      if (bounds.x !== undefined && Math.abs(st.x) > bounds.x - prop.r) {
        st.x = Math.sign(st.x) * (bounds.x - prop.r);
        st.vx = -st.vx * Math.min(0.82, prop.restitution + 0.15);
      }
      if (bounds.z !== undefined && Math.abs(st.z) > bounds.z - prop.r) {
        st.z = Math.sign(st.z) * (bounds.z - prop.r);
        st.vz = -st.vz * Math.min(0.82, prop.restitution + 0.15);
      }
    }
  }
  return st;
}

// Compute deterministic ballistic + Magnus-curved flight & realistic multi-bounce landing
// for watchable live stadium segments without breaking segment start/end synchronization.
export function sampleBallFlight(sport, from, to, apex, u, segKey, isLoose, out) {
  const prop = BALL_PROPS[sport] || BALL_PROPS.soccer;
  const t = clamp(u, 0, 1);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = -dz / dist;
  const nz = dx / dist;

  // Deterministic Magnus spin curve perpendicular to flight path (peaks mid-flight, zero at endpoints)
  const spinDir = seededUnit('spin:' + sport + ':' + segKey);
  const curveAmp = (apex > 0.25 ? prop.magnus * dist * 4.2 : prop.magnus * dist * 1.1) * spinDir;
  const lateral = Math.sin(t * Math.PI) * curveAmp;

  // Gravity-shaped parabolic arc + realistic multi-bounce decay on loose/missed balls
  let y = from.y + (to.y - from.y) * t + apex * 4 * t * (1 - t);
  if (isLoose && t > 0.68) {
    const bt = (t - 0.68) / 0.32;
    const bounce1 = bt < 0.55 ? Math.sin((bt / 0.55) * Math.PI) * prop.restitution * 0.65 : 0;
    const bounce2 = bt >= 0.55 ? Math.sin(((bt - 0.55) / 0.45) * Math.PI) * prop.restitution * prop.restitution * 0.42 : 0;
    y = Math.max(prop.r, y * (1 - bt * 0.6) + bounce1 + bounce2);
  }

  out.x = from.x + dx * t + nx * lateral;
  out.y = Math.max(prop.r, y);
  out.z = from.z + dz * t + nz * lateral;
  out.spinRate = prop.spinBase * (apex > 0.2 ? 1.1 : 0.45) * (spinDir >= 0 ? 1 : -1);
  return out;
}

// Classify athlete animation & facial expression state from live game phase & motion
export function classifyAthleteState(phase, action, speed, isScoringSide, isDown) {
  if (isDown) return { state: 'tackle', expr: 'wince', clip: 'hit_fall', intensity: 0.85 };
  if (phase === 'score' || phase === 'goal' || phase === 'cheer') {
    return isScoringSide
      ? { state: 'celebrate', expr: 'joy', clip: 'celebrate_cheer', intensity: 0.95 }
      : { state: 'dejected', expr: 'sad', clip: 'idle_dejected', intensity: 0.65 };
  }
  if (action === 'throw' || action === 'pitch' || phase === 'pass' || phase === 'pitch') {
    return { state: 'throw', expr: 'focus', clip: 'throw_ball', intensity: 0.8 };
  }
  if (action === 'kick' || phase === 'kick' || phase === 'kickoff') {
    return { state: 'kick', expr: 'effort', clip: 'kick_ball', intensity: 0.85 };
  }
  if (action === 'shoot' || action === 'swing' || phase === 'shoot' || phase === 'shot') {
    return { state: 'shoot', expr: 'effort', clip: 'shoot_sport', intensity: 0.9 };
  }
  if (speed > 4.6) return { state: 'sprint', expr: 'effort', clip: 'sprint', intensity: 0.75 };
  if (speed > 1.2) return { state: 'run', expr: 'focus', clip: 'run', intensity: 0.45 };
  return { state: 'idle', expr: 'neutral', clip: 'idle_ready', intensity: 0.2 };
}

// Thin layer calling the existing human rig API AND feature-detecting Neptune's upcoming
// 52-blendshape face rig + Quaternius CC0 mocap clips. Never edits shared rig files.
export function applyAthleteMotionAndFace(rig, motion, distSq, dt) {
  if (!rig) return false;
  const close = distSq < ATHLETE_CLOSE_DIST_SQ;
  // Distant LOD: skip facial blendshapes & mocap clip switching to keep frame time near zero
  if (!close) return false;

  // 1. Feature-detect Neptune's Quaternius CC0 mocap clip API
  if (typeof rig.playClip === 'function') {
    if (rig._lastSportClip !== motion.clip) {
      rig._lastSportClip = motion.clip;
      try { rig.playClip(motion.clip, { fade: 0.16, loop: motion.state === 'run' || motion.state === 'sprint' || motion.state === 'idle' }); } catch (_) { }
    }
  }

  // 2. Feature-detect Neptune's 52-blendshape facial expression API
  if (typeof rig.setExpression === 'function') {
    try { rig.setExpression(motion.expr, motion.intensity, dt); } catch (_) { }
  } else if (typeof rig.setBlendshape === 'function') {
    // Graceful ARKit-52 subset mapping if setBlendshape is exposed directly
    const joy = motion.expr === 'joy' ? motion.intensity : 0;
    const effort = motion.expr === 'effort' || motion.expr === 'wince' ? motion.intensity : 0;
    const focus = motion.expr === 'focus' ? motion.intensity * 0.6 : 0;
    const sad = motion.expr === 'sad' ? motion.intensity : 0;
    try {
      rig.setBlendshape('mouthSmileLeft', joy);
      rig.setBlendshape('mouthSmileRight', joy);
      rig.setBlendshape('jawOpen', joy * 0.35 + effort * 0.25);
      rig.setBlendshape('browDownLeft', effort * 0.7 + focus);
      rig.setBlendshape('browDownRight', effort * 0.7 + focus);
      rig.setBlendshape('browInnerUp', sad * 0.8);
    } catch (_) { }
  }
  return true;
}

// Cheap LOD crowd reaction updater: full arm/face reaction for near spectators,
// single y-bob & traveling wave for distant spectators (zero bone traversal far away).
export function updateCrowdSpectator(r, t, now, until, groan, camPos, sitFn) {
  const mp = r.rig?.mesh?.position;
  if (!mp) return;
  const wave = Math.sin(t * 3.4 - mp.x * 0.14 - mp.z * 0.08);
  const up = now < until[r.side] && (Math.sin(r.phase * 3.3) > -0.55 || wave > 0.35);
  const sad = now < groan[r.side];
  const distSq = camPos ? ((mp.x - camPos.x) ** 2 + (mp.z - camPos.z) ** 2) : 0;
  const near = distSq < CROWD_CLOSE_DIST_SQ;

  // Cheap distant LOD: single vertical hop/wave without touching skeleton bones
  if (!near) {
    mp.y = r.y + (up ? Math.max(0, Math.sin(t * 7.5 + r.phase) + wave * 0.3) * 0.13 : 0);
    return;
  }

  const b = r.rig.bones;
  if (!b?.upperArmL) return;
  const w = Math.sin(t * 9 + r.phase) * 0.32;
  sitFn(r, up);
  mp.y = r.y + (up ? Math.max(0, Math.sin(t * 8 + r.phase)) * 0.15 : 0);
  b.upperArmL.rotation.set(up ? -2.55 + w : sad ? -2.3 : 0, 0, up ? 0.3 : sad ? 0.5 : 0);
  b.upperArmR.rotation.set(up ? -2.55 - w : sad ? -2.3 : 0, 0, up ? -0.3 : sad ? -0.5 : 0);
  b.foreArmL.rotation.x = b.foreArmR.rotation.x = up ? -0.4 : sad ? -2 : -0.8;

  // Feature-detect Neptune's facial expression API on near spectators
  if (typeof r.rig.setExpression === 'function') {
    try { r.rig.setExpression(up ? 'joy' : sad ? 'sad' : 'neutral', up ? 0.85 : sad ? 0.6 : 0.1); } catch (_) { }
  }
}
