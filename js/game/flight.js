// Playable Military Flight & Combat System — FVII7 Multirole Stealth Jet, V-9 Wraith Flying-Wing Stealth Bomber,
// and ARH-66 Phantom Stealth Attack/Recon Helicopter (RAH-66 Comanche class).
// Grounded in published public aerodynamic parameters (USAF Fact Sheets, NASA, FAA Helicopter Flying Handbook):
//   - Fixed-wing: AoA lift curve C_L(alpha) with stall drop-off, induced + parasitic drag, wing loading, T/W ratio,
//     service ceiling air-density lapse (rho(h) = rho0 * exp(-h / 8500)), runway takeoff/landing physics.
//   - Helicopter: collective, cyclic pitch/roll, anti-torque fantail pedals, In-Ground Effect (IGE <= 1.5*D),
//     Effective Translational Lift (ETL 8..16 m/s), Vortex Ring State (VRS) when descending rapidly at low airspeed,
//     and toggleable Auto-Hover Assist (H).
// Pure-JS deterministic simulation core (no Math.random) is importable in Node ESM tests.
import { createRng, computeRotorWashIntensity } from './combatfx.js';

export const FLIGHT_SPECS = {
  fvii7: {
    id: 'fvii7',
    name: 'FVII7 Sovereign',
    shortName: 'FVII7',
    kind: 'fixedwing',
    branch: 'airforce',
    // Grounded in F-35A class public data (USAF Fact Sheet): wing area 42.7 m^2, combat weight ~22470 kg, T/W ~0.87-1.07
    wingArea: 42.7,
    mass: 22470,
    dryThrustN: 125000,
    abThrustN: 191000,
    maxSpeed: 295,          // game-scaled max speed (m/s; ~573 kts) for playable theater
    stallSpeed: 64,         // ~124 kts
    rotSpeed: 68,           // takeoff rotation speed (m/s)
    serviceCeiling: 15240,  // 50,000 ft
    clMax: 1.48,
    alphaStall: 0.31,       // ~17.8 deg critical AoA
    cd0: 0.021,
    inducedK: 0.055,
    pitchRate: 1.75,
    rollRate: 2.85,
    yawRate: 0.72,
    baseRcs: 0.25,
    ammoGun: 480,
    ammoMissile: 6,
    ammoBomb: 0,
    hullMax: 100,
  },
  wraith: {
    id: 'wraith',
    name: 'V-9 Wraith',
    shortName: 'V-9 Wraith',
    kind: 'fixedwing',
    branch: 'airforce',
    // Grounded in B-2 Spirit class public data (USAF Fact Sheet): wing area 478 m^2, loaded ~152200 kg, T/W ~0.205
    wingArea: 478,
    mass: 152200,
    dryThrustN: 308000,
    abThrustN: 308000,
    maxSpeed: 225,          // ~437 kts game-scaled
    stallSpeed: 56,         // ~109 kts
    rotSpeed: 60,
    serviceCeiling: 15200,  // 50,000 ft
    clMax: 1.32,
    alphaStall: 0.27,       // ~15.5 deg
    cd0: 0.015,
    inducedK: 0.042,
    pitchRate: 0.88,
    rollRate: 1.18,
    yawRate: 0.42,
    baseRcs: 0.06,          // ultra-low flying-wing RCS when bay closed & wings level
    ammoGun: 0,
    ammoMissile: 0,
    ammoBomb: 12,
    hullMax: 160,
  },
  phantom: {
    id: 'phantom',
    name: 'ARH-66 Phantom',
    shortName: 'ARH-66 Phantom',
    kind: 'helicopter',
    branch: 'army_aviation',
    // Grounded in RAH-66 Comanche class public data: 5-blade 11.9 m rotor, loaded ~5601 kg, max 175 kts (90 m/s), ceiling 4566 m
    rotorDiameter: 11.9,
    mass: 5601,
    maxSpeed: 92,           // ~179 kts
    serviceCeiling: 4566,   // 14,980 ft
    maxLiftAccel: 17.8,     // m/s^2 at 100% collective
    pitchRate: 1.45,
    rollRate: 1.75,
    yawRate: 1.65,
    baseRcs: 0.14,
    ammoGun: 600,           // 20mm gimbaled chin turret
    ammoMissile: 8,         // internal weapons bay
    ammoBomb: 0,
    hullMax: 120,
  },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const G_ACCEL = 9.81;
const RHO0 = 1.225; // sea-level air density kg/m^3

// Standard atmosphere density lapse with altitude
export function airDensity(altM) {
  return RHO0 * Math.exp(-Math.max(0, altM) / 8500);
}

// ---- Rank & Career Gating (matches existing Army battlefield command gating) ----
export function canFlyAircraft(G, aircraftId = 'fvii7') {
  const s = G?.career?.s || {};
  const m = s.military?.you || null;
  const isHead = s.office === 'sov' || !!G?.isHead;
  const spec = FLIGHT_SPECS[aircraftId] || FLIGHT_SPECS.fvii7;
  if (isHead) return { ok: true, role: 'Commander-in-Chief', reason: 'Authorized by Sovereign command.' };

  const ribbons = (m?.ribbons || []).map(r => r.k);
  const isOfficer = m?.track === 'off' && (m?.g || 0) >= 1;
  const isSeniorNco = m?.track === 'enl' && (m?.g || 0) >= 5;

  if (spec.branch === 'army_aviation') {
    const isSoar = m?.mos === 'SOAR';
    const isArmyQual = m?.svc === 'army' && (isOfficer || isSeniorNco || ribbons.includes('col_grad'));
    if (isSoar || isArmyQual) {
      return { ok: true, role: isSoar ? 'Army Special Operations Aviation' : 'Army Aviation Officer', reason: 'Cleared for ARH-66 Phantom sortie.' };
    }
    return { ok: false, role: 'Restricted', reason: 'ARH-66 Phantom requires Army Aviation (SOAR), Military College graduation, or Army NCO/Officer rank.' };
  }

  // Fixed-wing Air Force aircraft (FVII7 & V-9 Wraith)
  const isAf = m?.svc === 'airforce' || m?.branch === 'airforce' || ribbons.includes('af_grad') || ribbons.includes('col_grad') || ribbons.includes('nav_grad');
  if (isAf || (isOfficer && (m?.g || 0) >= 4)) {
    return { ok: true, role: 'Republic Air Force Pilot', reason: `Cleared for ${spec.shortName} sortie.` };
  }
  return { ok: false, role: 'Restricted', reason: `${spec.shortName} requires Air Force Academy graduation, Air Force service, or field-grade Officer commission (O-4+).` };
}

// ---- Pure-JS Aircraft State & Deterministic Flight Physics (testable in Node) ----
export function createAircraftState(aircraftId = 'fvii7', opts = {}) {
  const spec = FLIGHT_SPECS[aircraftId] || FLIGHT_SPECS.fvii7;
  const airborne = !!opts.airborne;
  const speed0 = airborne ? (spec.kind === 'helicopter' ? 28 : Math.max(spec.rotSpeed + 35, 115)) : 0;
  return {
    id: spec.id,
    kind: spec.kind,
    x: opts.x ?? 0,
    y: opts.y ?? (airborne ? (spec.kind === 'helicopter' ? 45 : 180) : 1.6),
    z: opts.z ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    vz: opts.vz ?? speed0,
    yaw: opts.yaw ?? 0,
    pitch: 0,
    roll: 0,
    speed: speed0,
    throttle: airborne ? 0.68 : 0.0,
    collective: airborne ? 0.56 : 0.15,
    afterburner: false,
    aoa: 0,
    stalled: false,
    onGround: !airborne,
    gearDown: !airborne,
    bayOpen: false,
    autoHover: false,
    inGroundEffect: false,
    inETL: false,
    inVRS: false,
    rcs: spec.baseRcs,
    hull: spec.hullMax,
    hullMax: spec.hullMax,
    ammoGun: spec.ammoGun,
    ammoMissile: spec.ammoMissile,
    ammoBomb: spec.ammoBomb,
    gunCooldown: 0,
    missileCooldown: 0,
    bombCooldown: 0,
    lockTargetId: null,
    lockProgress: 0,        // 0..1 lock-on acquisition
    landedClean: false,
  };
}

// Dynamic Stealth Radar Cross-Section (drops radar detection range when bay closed & wings level)
export function computeStealthRcs(ac) {
  const spec = FLIGHT_SPECS[ac.id] || FLIGHT_SPECS.fvii7;
  let rcs = spec.baseRcs;
  if (ac.bayOpen) rcs += 0.42;
  if (ac.afterburner) rcs += 0.28;
  rcs += Math.abs(Math.sin(ac.roll)) * 0.26;
  return clamp(rcs, 0.05, 1.0);
}

// Fixed-Wing Aerodynamics Step (FVII7 & V-9 Wraith)
export function stepFixedWing(ac, input, dt) {
  const cdt = Math.min(0.05, Math.max(0, dt));
  const spec = FLIGHT_SPECS[ac.id] || FLIGHT_SPECS.fvii7;

  // Throttle & afterburner
  if (input.throttleDelta) ac.throttle = clamp(ac.throttle + input.throttleDelta * cdt * 0.85, 0, 1);
  if (typeof input.throttleSet === 'number') ac.throttle = clamp(input.throttleSet, 0, 1);
  ac.afterburner = !!input.afterburner && ac.throttle > 0.9 && spec.abThrustN > spec.dryThrustN;

  // Control authority scales with dynamic pressure (so ground/stall controls feel weighty)
  const spd = Math.hypot(ac.vx, ac.vy, ac.vz);
  const ctrlAuth = ac.onGround ? clamp(spd / spec.rotSpeed, 0.15, 1) : clamp(spd / (spec.stallSpeed * 1.1), 0.25, 1.15);

  const pitchIn = clamp(input.pitch || 0, -1, 1);
  const rollIn = clamp(input.roll || 0, -1, 1);
  const yawIn = clamp(input.yaw || 0, -1, 1);

  if (ac.onGround) {
    ac.roll *= Math.max(0, 1 - cdt * 6);
    ac.yaw += yawIn * spec.yawRate * 1.15 * cdt;
    // Allow takeoff rotation once past 80% rotation speed
    if (spd >= spec.rotSpeed * 0.8 && pitchIn > 0) {
      ac.pitch = clamp(ac.pitch + pitchIn * spec.pitchRate * 0.65 * cdt, 0, 0.23);
    } else {
      ac.pitch *= Math.max(0, 1 - cdt * 5);
    }
  } else {
    ac.roll = clamp(ac.roll + rollIn * spec.rollRate * ctrlAuth * cdt, -Math.PI * 0.85, Math.PI * 0.85);
    ac.pitch = clamp(ac.pitch + pitchIn * spec.pitchRate * ctrlAuth * cdt, -1.25, 1.25);
    // Coordinated bank-to-turn + manual rudder yaw
    const bankTurn = -Math.sin(ac.roll) * 0.62 * clamp(spd / 120, 0.3, 1.1);
    ac.yaw += (yawIn * spec.yawRate + bankTurn) * cdt;
  }

  // Forward unit vector in world space
  const cp = Math.cos(ac.pitch), sp = Math.sin(ac.pitch);
  const sy = Math.sin(ac.yaw), cy = Math.cos(ac.yaw);
  const fx = sy * cp, fy = sp, fz = cy * cp;

  // Air density at altitude (enforces realistic service ceiling)
  const rho = airDensity(ac.y);
  const q = 0.5 * rho * spd * spd; // dynamic pressure

  // Angle of attack approximation (pitch minus flight-path climb angle)
  const climbAng = spd > 5 ? Math.asin(clamp(ac.vy / spd, -1, 1)) : 0;
  ac.aoa = ac.onGround ? ac.pitch : clamp(ac.pitch - climbAng, -0.5, 0.75);

  // Stall detection & lift coefficient curve C_L(alpha)
  ac.stalled = !ac.onGround && (spd < spec.stallSpeed || ac.aoa > spec.alphaStall);
  const flapsCl = ac.gearDown ? 0.42 : 0; // high-lift takeoff/landing flaps
  let cl = 0.22 + flapsCl + 4.4 * ac.aoa;
  if (ac.stalled) {
    // Post-stall lift drop & natural nose-down recovery tendency
    cl *= 0.42;
    ac.pitch = Math.max(-0.55, ac.pitch - 0.55 * cdt);
  }
  cl = clamp(cl, -0.6, spec.clMax + flapsCl);

  // Lift & Drag forces (scaled cleanly into acceleration)
  const liftAccel = (q * spec.wingArea * cl) / spec.mass;
  const cd = spec.cd0 + spec.inducedK * cl * cl + (ac.gearDown ? 0.025 : 0) + (ac.bayOpen ? 0.008 : 0);
  const dragAccel = (q * spec.wingArea * cd) / spec.mass;

  // Thrust acceleration (lapses with air density at high altitude)
  const thrustN = (ac.afterburner ? spec.abThrustN : spec.dryThrustN) * ac.throttle * Math.pow(rho / RHO0, 0.7);
  const thrustAccel = (thrustN / spec.mass) * 1.35; // crisp game-feel acceleration preserving real T/W hierarchy
  const takeoffAccel = ac.id === 'wraith' && ac.onGround && !input.brake ? thrustAccel * 3 : thrustAccel; // game-scaled V-9 takeoff roll

  // Integrate velocity along heading + lift + gravity + drag
  const liftUp = liftAccel * Math.cos(ac.roll);
  let ax = fx * takeoffAccel;
  let ay = fy * takeoffAccel + liftUp - G_ACCEL;
  let az = fz * takeoffAccel;

  if (spd > 0.1) {
    const dFactor = Math.min(dragAccel, spd * 3) / spd;
    ax -= ac.vx * dFactor;
    ay -= ac.vy * dFactor;
    az -= ac.vz * dFactor;
  }

  // Smooth aerodynamic alignment of velocity vector toward aircraft nose (prevents icy drift)
  const align = ac.onGround ? 6.0 : (ac.stalled ? 1.2 : 3.2);
  ac.vx += (ax + (fx * spd - ac.vx) * align) * cdt;
  ac.vy += (ay + (fy * spd - ac.vy) * (ac.onGround ? 0 : 1.1)) * cdt;
  ac.vz += (az + (fz * spd - ac.vz) * align) * cdt;

  // Wheel rolling friction & braking on ground
  if (ac.onGround) {
    const brake = input.brake ? 14.0 : 0.45;
    const hSpd = Math.hypot(ac.vx, ac.vz);
    if (hSpd > 0.05) {
      const dec = Math.min(hSpd, brake * cdt);
      ac.vx -= (ac.vx / hSpd) * dec;
      ac.vz -= (ac.vz / hSpd) * dec;
    }
    if ((liftUp + fy * thrustAccel) > G_ACCEL && spd >= spec.rotSpeed && ac.pitch > 0.06) {
      ac.onGround = false;
      ac.vy = Math.max(ac.vy, 3.5);
    } else {
      ac.vy = Math.max(0, ac.vy);
    }
  }

  // Clamp top speed to maxSpeed
  const newSpd = Math.hypot(ac.vx, ac.vy, ac.vz);
  if (newSpd > spec.maxSpeed) {
    const s = spec.maxSpeed / newSpd;
    ac.vx *= s; ac.vy *= s; ac.vz *= s;
  }

  ac.x += ac.vx * cdt;
  ac.y += ac.vy * cdt;
  ac.z += ac.vz * cdt;

  // Ground contact & landing check
  const groundY = input.groundY ?? 1.6;
  if (ac.y <= groundY) {
    if (!ac.onGround) {
      const sinkRate = -ac.vy;
      if (sinkRate > 12.5 || Math.abs(ac.roll) > 0.45) {
        ac.hull = Math.max(0, ac.hull - sinkRate * 3.8);
      } else {
        ac.landedClean = true;
      }
    }
    ac.y = groundY;
    ac.vy = 0;
    ac.onGround = true;
    ac.stalled = false;
  }

  ac.speed = Math.hypot(ac.vx, ac.vy, ac.vz);
  ac.rcs = computeStealthRcs(ac);
  ac.gunCooldown = Math.max(0, ac.gunCooldown - cdt);
  ac.missileCooldown = Math.max(0, ac.missileCooldown - cdt);
  ac.bombCooldown = Math.max(0, ac.bombCooldown - cdt);
}

// Helicopter Aerodynamics Step (ARH-66 Phantom — Collective, Cyclic, Pedals, IGE, ETL, VRS, Auto-Hover)
export function stepHelicopter(ac, input, dt) {
  const cdt = Math.min(0.05, Math.max(0, dt));
  const spec = FLIGHT_SPECS.phantom;

  if (input.toggleAutoHover) ac.autoHover = !ac.autoHover;
  if (input.collectiveDelta) ac.collective = clamp(ac.collective + input.collectiveDelta * cdt * 0.75, 0, 1);
  if (typeof input.collectiveSet === 'number') ac.collective = clamp(input.collectiveSet, 0, 1);

  const pitchIn = clamp(input.pitch || 0, -1, 1);
  const rollIn = clamp(input.roll || 0, -1, 1);
  const pedalIn = clamp(input.yaw || 0, -1, 1);

  // Cyclic tilts rotor disk (pitch forward/back, roll left/right); auto-hover gently self-levels when stick centered
  if (ac.autoHover && Math.abs(pitchIn) < 0.08 && Math.abs(rollIn) < 0.08) {
    ac.pitch *= Math.max(0, 1 - cdt * 4.5);
    ac.roll *= Math.max(0, 1 - cdt * 4.5);
  } else {
    ac.pitch = clamp(ac.pitch + pitchIn * spec.pitchRate * cdt, -0.58, 0.58);
    ac.roll = clamp(ac.roll + rollIn * spec.rollRate * cdt, -0.68, 0.68);
    if (Math.abs(pitchIn) < 0.05) ac.pitch *= Math.max(0, 1 - cdt * 1.4);
    if (Math.abs(rollIn) < 0.05) ac.roll *= Math.max(0, 1 - cdt * 1.6);
  }

  // Fantail anti-torque pedals (yaw)
  ac.yaw += pedalIn * spec.yawRate * cdt;

  const groundY = input.groundY ?? 1.2;
  const agl = Math.max(0, ac.y - groundY);
  const hSpd = Math.hypot(ac.vx, ac.vz);

  // 1. In-Ground Effect (IGE): lift cushion within 1.5x rotor diameter (~17.8 m)
  const igeRange = spec.rotorDiameter * 1.5;
  ac.inGroundEffect = agl < igeRange;
  const igeMult = ac.inGroundEffect ? 1 + 0.18 * Math.pow(1 - agl / igeRange, 1.4) : 1.0;

  // 2. Effective Translational Lift (ETL): horizontal airflow 8..18 m/s boosts rotor efficiency +14%
  ac.inETL = hSpd >= 8.0;
  const etlMult = 1 + 0.14 * clamp((hSpd - 6) / 14, 0, 1);

  // 3. Vortex Ring State (VRS / Settling with Power): rapid descent (>3.8 m/s) at low horizontal speed (<6 m/s) with power on
  ac.inVRS = !ac.onGround && ac.vy < -3.8 && hSpd < 6.0 && ac.collective > 0.35;
  const vrsMult = ac.inVRS ? 0.72 : 1.0;

  // Air density ceiling factor
  const rhoFactor = Math.pow(airDensity(ac.y) / RHO0, 0.85);

  // Auto-hover collective governor holds zero vertical speed
  if (ac.autoHover && Math.abs(input.collectiveDelta || 0) < 0.05 && !ac.onGround) {
    const hoverColl = clamp((G_ACCEL / (spec.maxLiftAccel * igeMult * etlMult * rhoFactor)) - ac.vy * 0.06, 0.25, 0.92);
    ac.collective += (hoverColl - ac.collective) * Math.min(1, cdt * 5);
  }

  // Main rotor thrust vector tilted by cyclic pitch & roll
  const thrustAccel = ac.collective * spec.maxLiftAccel * igeMult * etlMult * vrsMult * rhoFactor;
  const sy = Math.sin(ac.yaw), cy = Math.cos(ac.yaw);
  // Forward pitch (+pitch = nose down for forward flight in helo cyclic convention, or -pitch nose down; handle cleanly)
  const fwdTilt = Math.sin(ac.pitch);
  const sideTilt = Math.sin(ac.roll);
  const upTilt = Math.cos(ac.pitch) * Math.cos(ac.roll);

  // World thrust components
  const tx = (sy * fwdTilt + cy * sideTilt) * thrustAccel;
  const ty = upTilt * thrustAccel - G_ACCEL;
  const tz = (cy * fwdTilt - sy * sideTilt) * thrustAccel;

  // Parasitic drag + auto-hover horizontal velocity damping
  const drag = ac.autoHover ? 1.85 : 0.32;
  ac.vx += (tx - ac.vx * drag) * cdt;
  ac.vy += (ty - ac.vy * 0.45) * cdt;
  ac.vz += (tz - ac.vz * drag) * cdt;

  // Clamp horizontal speed
  const newH = Math.hypot(ac.vx, ac.vz);
  if (newH > spec.maxSpeed) {
    const s = spec.maxSpeed / newH;
    ac.vx *= s; ac.vz *= s;
  }

  ac.x += ac.vx * cdt;
  ac.y += ac.vy * cdt;
  ac.z += ac.vz * cdt;

  if (ac.y <= groundY) {
    if (!ac.onGround && -ac.vy > 8.5) ac.hull = Math.max(0, ac.hull - (-ac.vy) * 4.5);
    else if (!ac.onGround) ac.landedClean = true;
    ac.y = groundY;
    ac.vy = Math.max(0, ac.vy);
    ac.vx *= Math.max(0, 1 - cdt * 6);
    ac.vz *= Math.max(0, 1 - cdt * 6);
    ac.onGround = true;
  } else if (ac.y > groundY + 0.35) {
    ac.onGround = false;
  }

  ac.speed = Math.hypot(ac.vx, ac.vy, ac.vz);
  ac.rcs = computeStealthRcs(ac);
  ac.gunCooldown = Math.max(0, ac.gunCooldown - cdt);
  ac.missileCooldown = Math.max(0, ac.missileCooldown - cdt);
}

// Target lock-on acquisition helper (pure-JS, testable in Node)
export function stepLockOn(ac, targets, dt, maxRange = 1400, coneCos = 0.92) {
  const cp = Math.cos(ac.pitch), sp = Math.sin(ac.pitch);
  const fx = Math.sin(ac.yaw) * cp, fy = sp, fz = Math.cos(ac.yaw) * cp;
  let best = null, bestDot = coneCos;
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.alive) continue;
    const dx = t.x - ac.x, dy = t.y - ac.y, dz = t.z - ac.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 20 || d > maxRange) continue;
    const dot = (dx * fx + dy * fy + dz * fz) / d;
    if (dot > bestDot) { bestDot = dot; best = t; }
  }
  if (best) {
    if (ac.lockTargetId !== best.id) { ac.lockTargetId = best.id; ac.lockProgress = 0; }
    ac.lockProgress = Math.min(1, ac.lockProgress + dt * 0.85);
  } else {
    ac.lockTargetId = null;
    ac.lockProgress = 0;
  }
  return best;
}

// ---- Live 3D Playable Flight Sortie Session + Clean Sortie API ----
// Exposes startSortie(G, { aircraft, mission, bypassGate }) so Airfield, War Board, and combat systems plug in cleanly.
export async function startSortie(G, opts = {}) {
  const aircraftId = opts.aircraft || 'fvii7';
  const mission = opts.mission || (aircraftId === 'wraith' ? 'stealth_strike' : aircraftId === 'phantom' ? 'cas_recon' : 'air_superiority');
  const spec = FLIGHT_SPECS[aircraftId] || FLIGHT_SPECS.fvii7;

  if (!opts.bypassGate) {
    const gate = canFlyAircraft(G, aircraftId);
    if (!gate.ok) {
      G?.ui?.toast?.(gate.reason, 5500);
      return { ok: false, why: gate.reason };
    }
  }

  G?._releaseCursorForCombat?.();
  // Dynamically import Three.js + our aircraft & combat FX modules (keeps pure-JS sim Node-testable!)
  const THREE = await import('three');
  const { createAircraftMesh, updatePilotVisibility } = await import('../world/aircraft.js');
  const { createCombatFX } = await import('./combatfx.js');

  // Set airborne throttle flag so main world skips ground interior/NPC loops while airborne (60 FPS budget!)
  if (G) G.airborneThrottle = { active: true, altitude: 0, aircraft: aircraftId };

  // Full-screen sortie overlay container
  // Only one combat overlay may be active; close any previous session and release its controls.
  for (const previous of [...document.querySelectorAll('#flight-sortie, #naval-combat')]) previous.__exitCombat?.();
  try { G?.menu?.close?.(); } catch (e) { /* menu may not exist */ }
  G?.input?.edge?.delete('Escape');
  G?.input?.down?.delete('Escape');
  if (G) G.airborneThrottle = { active: true, altitude: 0, aircraft: aircraftId };
  const root = document.createElement('div');
  root.id = 'flight-sortie';
  root.style.cssText = 'position:fixed;inset:0;z-index:1200;background:#0a111a;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#b8f5c8;';
  document.body.appendChild(root);
  if (document.pointerLockElement) {
    if (G) G._combatUnlock = true;
    document.exitPointerLock?.();
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
  renderer.setSize(window.innerWidth, window.innerHeight);
  root.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6d9bc3);
  scene.fog = new THREE.FogExp2(0x7fa6c8, 0.00032);

  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.5, 4800);
  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x3b4d36, 0.9);
  const sun = new THREE.DirectionalLight(0xfff4dd, 1.35);
  sun.position.set(420, 680, -320);
  scene.add(hemi, sun);

  // Terrain + Esopus River + Airfield Runway 09/27
  const groundGeo = new THREE.PlaneGeometry(5200, 5200, 32, 32);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x3b5438, roughness: 0.95 }));
  scene.add(ground);

  const river = new THREE.Mesh(new THREE.PlaneGeometry(140, 5200), new THREE.MeshStandardMaterial({ color: 0x1a4b6e, roughness: 0.25, metalness: 0.35 }));
  river.rotation.x = -Math.PI / 2; river.position.set(420, 0.25, 0);
  scene.add(river);

  const runway = new THREE.Mesh(new THREE.BoxGeometry(36, 0.25, 480), new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.85 }));
  runway.position.set(0, 0.14, 160);
  scene.add(runway);
  // Thin, lit runway paint. The previous 14 m pure-white slab behind the
  // starting aircraft resembled a white-robed figure beneath the exhaust.
  const dashPositions = [], dashNormals = [], dashIndices = [];
  for (let z = -50; z <= 370; z += 30) {
    const c = z + 15, i = dashPositions.length / 3;
    dashPositions.push(-0.225, 0.272, c - 3, -0.225, 0.272, c + 3, 0.225, 0.272, c + 3, 0.225, 0.272, c - 3);
    dashNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    dashIndices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPositions, 3));
  dashGeo.setAttribute('normal', new THREE.Float32BufferAttribute(dashNormals, 3));
  dashGeo.setIndex(dashIndices);
  const centerline = new THREE.Mesh(dashGeo, new THREE.MeshStandardMaterial({ color: 0xb8b8ae, roughness: 0.95 }));
  centerline.name = 'runway-centerline';
  scene.add(centerline);

  // Player Aircraft with Player's Own Human Character Model inside cockpit!
  const playerLook = G?.career?.s?.look || G?.player?.look || null;
  const acMesh = createAircraftMesh(aircraftId, { pilotLook: playerLook, seed: 77 });
  scene.add(acMesh.root);

  const ac = createAircraftState(aircraftId, { airborne: false, x: 0, y: spec.kind === 'helicopter' ? 1.2 : 1.6, z: -20 });
  const fx = createCombatFX(THREE, scene, root, { seed: 20261230 });
  const rng = createRng(4049);

  // Enemy Targets (Human-piloted hostile jets + ground SAM/armor batteries — never faceless drones!)
  const targets = [];
  const enemyDefs = [
    { id: 'bandit1', kind: 'air', name: 'Hostile Interceptor Alpha', x: -180, y: 210, z: 980, hp: 100, speed: 120 },
    { id: 'bandit2', kind: 'air', name: 'Hostile Interceptor Bravo', x: 260, y: 250, z: 1250, hp: 100, speed: 115 },
    { id: 'sam1', kind: 'ground', name: 'Radar SAM Battery North', x: -120, y: 2, z: 860, hp: 140, speed: 0 },
    { id: 'sam2', kind: 'ground', name: 'Armored Convoy East', x: 310, y: 2, z: 1100, hp: 160, speed: 0 },
    { id: 'depot1', kind: 'ground', name: 'Hostile Munitions Depot', x: 40, y: 2, z: 1480, hp: 220, speed: 0 },
  ];
  for (let i = 0; i < enemyDefs.length; i++) {
    const d = enemyDefs[i];
    let meshObj = null;
    if (d.kind === 'air') {
      const m = createAircraftMesh('fvii7', { enemy: true, seed: 200 + i });
      m.root.position.set(d.x, d.y, d.z);
      scene.add(m.root);
      meshObj = m;
    } else {
      const grp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 14), new THREE.MeshStandardMaterial({ color: 0x5c3630, roughness: 0.7 }));
      base.position.y = 2.25;
      const dish = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.5 }));
      dish.position.set(0, 6, 0);
      grp.add(base, dish);
      grp.position.set(d.x, 0, d.z);
      scene.add(grp);
      meshObj = { root: grp, update() { dish.rotation.y += 0.04; } };
    }
    targets.push({ ...d, alive: true, maxHp: d.hp, yaw: Math.PI, fireCd: 2.5 + i * 0.8, meshObj });
  }

  // Active ordnance pool (missiles & bombs)
  const ordnance = [];
  const ordGeo = new THREE.CylinderGeometry(0.18, 0.24, 3.2, 6);
  ordGeo.rotateX(Math.PI / 2);
  const ordMat = new THREE.MeshBasicMaterial({ color: 0xffdf80 });

  // HUD overlay
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:15;';
  hud.innerHTML = `
    <div id="fl-top" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(8,18,14,0.72);border:1px solid #4be38a;padding:5px 16px;border-radius:4px;font-size:13px;font-weight:700;letter-spacing:1.2px;"></div>
    <div id="fl-left" style="position:absolute;left:18px;top:50%;transform:translateY(-50%);background:rgba(8,18,14,0.68);border-left:3px solid #4be38a;padding:10px 14px;font-size:13px;line-height:1.65;"></div>
    <div id="fl-right" style="position:absolute;right:18px;bottom:56px;background:rgba(8,18,14,0.68);border-right:3px solid #4be38a;padding:10px 14px;font-size:12.5px;line-height:1.65;text-align:right;"></div>
    <div id="fl-warn" style="position:absolute;top:24%;left:50%;transform:translateX(-50%);color:#ff453a;font-size:18px;font-weight:800;letter-spacing:2px;text-shadow:0 0 8px #000;"></div>
    <div id="fl-reticle" style="position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border:1.5px solid rgba(110,255,155,0.75);border-radius:50%;"></div>
    <div id="fl-lock" style="position:absolute;display:none;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #ffd60a;transform:rotate(45deg);"></div>
    <div style="position:absolute;bottom:12px;left:50%;transform:translateX(-50%);background:rgba(6,12,18,0.82);padding:6px 14px;border-radius:4px;font-size:11.5px;color:#d6e4dc;white-space:nowrap;">
      ${spec.kind === 'helicopter'
        ? 'W/S: Cyclic Pitch · A/D: Cyclic Roll · Q/E: Pedals · Shift/Ctrl: Collective · H: Auto-Hover · LMB/Space: 20mm Chin Gun · RMB/F: Missile · B: Stealth Bay · V: Chase/Cockpit · Esc: Exit'
        : 'W/S: Pitch · A/D: Roll · Q/E: Yaw · Shift/Ctrl: Throttle · Space/LMB: Cannon · F/RMB: Missile/Bomb · B: Stealth Bay · V: Chase/Cockpit · Esc: Exit'}
    </div>
  `;
  root.appendChild(hud);
  const elTop = hud.querySelector('#fl-top');
  const elLeft = hud.querySelector('#fl-left');
  const elRight = hud.querySelector('#fl-right');
  const elWarn = hud.querySelector('#fl-warn');
  const elLock = hud.querySelector('#fl-lock');

  // Input state (Keyboard + Mouse + Gamepad)
  const keys = new Set();
  let camMode = 'chase'; // 'chase' | 'cockpit'
  let mousePitch = 0, mouseRoll = 0, mouseDownL = false, mouseDownR = false;
  let running = true, raf = 0;

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (e.code === 'KeyV') camMode = camMode === 'chase' ? 'cockpit' : 'chase';
    if (e.code === 'KeyB') ac.bayOpen = !ac.bayOpen;
    if (e.code === 'KeyH' && spec.kind === 'helicopter') ac.autoHover = !ac.autoHover;
    if (e.code === 'KeyG' && spec.kind === 'fixedwing') ac.gearDown = !ac.gearDown;
    if (e.code === 'Escape' || e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      e.stopImmediatePropagation();
      cleanup();
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onMouseMove = (e) => {
    mouseRoll = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
    mousePitch = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
  };
  const onMouseDown = (e) => { if (e.button === 0) mouseDownL = true; if (e.button === 2) mouseDownR = true; };
  const onMouseUp = (e) => { if (e.button === 0) mouseDownL = false; if (e.button === 2) mouseDownR = false; };
  const onCtx = (e) => e.preventDefault();
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  const exitButton = document.createElement('button');
  exitButton.type = 'button';
  exitButton.id = 'fl-exit';
  exitButton.textContent = 'Exit (Esc)';
  exitButton.setAttribute('aria-label', 'Exit to world');
  exitButton.style.cssText = 'position:absolute;top:12px;right:16px;z-index:30;pointer-events:auto;padding:8px 14px;border:1px solid #b7f7ce;border-radius:5px;background:rgba(8,18,14,0.94);color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer;';
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart']) {
    exitButton.addEventListener(type, (e) => e.stopPropagation());
  }
  let exitPointer = false;
  exitButton.addEventListener('pointerdown', (e) => { if (e.button === 0) exitPointer = true; });
  exitButton.addEventListener('pointercancel', () => { exitPointer = false; });
  exitButton.addEventListener('pointerup', (e) => {
    if (exitPointer && e.button === 0) {
      exitPointer = false;
      e.preventDefault();
      e.stopPropagation();
      cleanup();
    }
  });
  exitButton.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); cleanup(); });
  root.appendChild(exitButton);
  root.__exitCombat = cleanup;
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', onCtx);
  window.addEventListener('resize', onResize);

  // Scratch vectors (zero per-frame allocations!)
  const _fwd = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  const _lookAt = new THREE.Vector3();
  const _proj = new THREE.Vector3();

  function fireGun() {
    if (ac.ammoGun <= 0 || ac.gunCooldown > 0) return;
    ac.ammoGun--;
    ac.gunCooldown = 0.085;
    const cp = Math.cos(ac.pitch), sp = Math.sin(ac.pitch);
    const fxv = Math.sin(ac.yaw) * cp, fy = sp, fz = Math.cos(ac.yaw) * cp;
    fx.spawnMuzzleFlash(ac.x + fxv * 6, ac.y + fy * 6 - 0.4, ac.z + fz * 6, 0.9, 0.045);
    fx.spawnTracer(ac.x + fxv * 6, ac.y + fy * 6 - 0.4, ac.z + fz * 6, fxv * 520, fy * 520, fz * 520, 1.1, 0xffe47a, 1.15);
    fx.recoil(0.008, (rng() - 0.5) * 0.005);
    fx.sfx.gun(false);
    // Hit check along gun cone
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.alive) continue;
      const dx = t.x - ac.x, dy = t.y - ac.y, dz = t.z - ac.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 850) continue;
      const dot = (dx * fxv + dy * fy + dz * fz) / d;
      if (dot > 0.985) {
        t.hp -= 18;
        fx.spawnImpactSparks(t.x, t.y, t.z, 6);
        fx.hit(t.hp <= 0 ? 'kill' : 'hit');
        if (t.hp <= 0) destroyTarget(t);
        break;
      }
    }
  }

  function fireSecondary(lockedTarget) {
    if (spec.ammoBomb > 0) {
      if (ac.ammoBomb <= 0 || ac.bombCooldown > 0) return;
      ac.bayOpen = true;
      ac.ammoBomb--;
      ac.bombCooldown = 1.1;
      const m = new THREE.Mesh(ordGeo, ordMat);
      m.position.set(ac.x, ac.y - 1.5, ac.z);
      scene.add(m);
      ordnance.push({ kind: 'bomb', x: ac.x, y: ac.y - 1.5, z: ac.z, vx: ac.vx, vy: ac.vy - 2, vz: ac.vz, life: 14, target: null, mesh: m });
      fx.trauma(0.14);
      fx.sfx.missile();
      return;
    }
    if (ac.ammoMissile <= 0 || ac.missileCooldown > 0) return;
    if (spec.kind === 'helicopter') ac.bayOpen = true;
    ac.ammoMissile--;
    ac.missileCooldown = 1.8;
    const cp = Math.cos(ac.pitch), sp = Math.sin(ac.pitch);
    const fxv = Math.sin(ac.yaw) * cp, fyv = sp, fzv = Math.cos(ac.yaw) * cp;
    const m = new THREE.Mesh(ordGeo, ordMat);
    m.position.set(ac.x + fxv * 4, ac.y - 0.8, ac.z + fzv * 4);
    scene.add(m);
    ordnance.push({
      kind: 'missile', x: ac.x + fxv * 4, y: ac.y - 0.8, z: ac.z + fzv * 4,
      vx: ac.vx + fxv * 180, vy: ac.vy + fyv * 180, vz: ac.vz + fzv * 180,
      life: 9, target: (ac.lockProgress >= 0.85 ? lockedTarget : null), mesh: m,
    });
    fx.trauma(0.18);
    fx.sfx.missile();
  }

  function destroyTarget(t) {
    t.alive = false;
    t.meshObj.root.visible = false;
    fx.spawnExplosion(t.x, t.y, t.z, t.kind === 'air' ? 2.4 : 3.2, false);
    fx.trauma(0.35);
    fx.kill(t.name, t.kind === 'air' ? 200 : 150);
  }

  let last = performance.now(), elapsed = 0;
  let fpsFrames = 0, fpsAccum = 0, fpsVal = 60;
  let trailTimer = 0, washTimer = 0, camLagRoll = 0, camLagPitch = 0;

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now; elapsed += dt;
    fpsFrames++; fpsAccum += dt;
    if (fpsAccum >= 0.5) { fpsVal = Math.round(fpsFrames / fpsAccum); fpsFrames = 0; fpsAccum = 0; }

    // Read Gamepad if connected
    const gp = navigator.getGamepads?.()?.find?.(g => g && g.connected);
    const gpPitch = gp ? (Math.abs(gp.axes[1]) > 0.14 ? -gp.axes[1] : 0) : 0;
    const gpRoll = gp ? (Math.abs(gp.axes[0]) > 0.14 ? gp.axes[0] : 0) : 0;
    const gpYaw = gp ? (Math.abs(gp.axes[2]) > 0.14 ? -gp.axes[2] : 0) : 0;

    const pitchIn = clamp((keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) + gpPitch + (mouseDownL ? -mousePitch * 0.35 : 0), -1, 1);
    const rollIn = clamp((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + gpRoll + (mouseDownL ? mouseRoll * 0.35 : 0), -1, 1);
    const yawIn = clamp((keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0) + gpYaw, -1, 1);
    const thDelta = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0) - (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);

    if (spec.kind === 'helicopter') {
      stepHelicopter(ac, { pitch: -pitchIn, roll: rollIn, yaw: yawIn, collectiveDelta: thDelta }, dt);
    } else {
      stepFixedWing(ac, {
        pitch: pitchIn, roll: rollIn, yaw: yawIn,
        throttleDelta: thDelta,
        afterburner: keys.has('ShiftLeft') && ac.throttle > 0.92,
        brake: keys.has('KeyX'),
      }, dt);
    }

    if (G?.airborneThrottle) G.airborneThrottle.altitude = ac.y;

    // Lock-on & Weapons
    const locked = stepLockOn(ac, targets, dt);
    if (keys.has('Space') || mouseDownL || (gp && gp.buttons[7]?.pressed)) fireGun();
    if (keys.has('KeyF') || mouseDownR || (gp && gp.buttons[5]?.pressed)) {
      fireSecondary(locked);
      mouseDownR = false;
    }

    // Update Enemy Targets & Stealth-Aware Radar Detection
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.alive) continue;
      if (t.kind === 'air') {
        // Orbit / intercept player when player's RCS is detected
        const dx = ac.x - t.x, dz = ac.z - t.z;
        const dist = Math.hypot(dx, dz);
        const detectRange = 1600 * (0.35 + ac.rcs * 0.85); // stealth drops detection range dramatically!
        const desiredYaw = dist < detectRange ? Math.atan2(dx, dz) : t.yaw + 0.25 * dt;
        let diff = desiredYaw - t.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        t.yaw += clamp(diff, -0.8 * dt, 0.8 * dt);
        t.x += Math.sin(t.yaw) * t.speed * dt;
        t.z += Math.cos(t.yaw) * t.speed * dt;
        t.meshObj.root.position.set(t.x, t.y, t.z);
        t.meshObj.root.rotation.set(0, t.yaw, -clamp(diff * 2.2, -0.7, 0.7));
        t.meshObj.update?.(elapsed, { throttle: 0.75 });
      } else {
        t.meshObj.update?.(elapsed);
      }

      // Enemy fire if player detected within stealth-adjusted radar envelope
      t.fireCd -= dt;
      const dist3 = Math.hypot(ac.x - t.x, ac.y - t.y, ac.z - t.z);
      const fireRange = (t.kind === 'ground' ? 1150 : 950) * (0.32 + ac.rcs * 0.85);
      if (t.fireCd <= 0 && dist3 < fireRange) {
        t.fireCd = 3.6 + rng() * 1.8;
        const vx = ((ac.x - t.x) / dist3) * 380;
        const vy = ((ac.y - t.y) / dist3) * 380;
        const vz = ((ac.z - t.z) / dist3) * 380;
        fx.spawnTracer(t.x, t.y + 3, t.z, vx, vy, vz, 1.4, 0xff453a, 1.3);
        if (rng() < 0.24 * (0.4 + ac.rcs)) {
          ac.hull = Math.max(0, ac.hull - 9);
          const bearing = Math.atan2(t.x - ac.x, t.z - ac.z) - ac.yaw;
          fx.damageFrom(bearing, 0.65);
        }
      }
    }

    // Update active missiles & bombs
    for (let i = ordnance.length - 1; i >= 0; i--) {
      const o = ordnance[i];
      o.life -= dt;
      if (o.kind === 'bomb') {
        o.vy -= G_ACCEL * dt;
      } else if (o.target && o.target.alive) {
        const dx = o.target.x - o.x, dy = o.target.y - o.y, dz = o.target.z - o.z;
        const d = Math.max(1, Math.hypot(dx, dy, dz));
        const spd = 290;
        o.vx += ((dx / d) * spd - o.vx) * Math.min(1, dt * 5.5);
        o.vy += ((dy / d) * spd - o.vy) * Math.min(1, dt * 5.5);
        o.vz += ((dz / d) * spd - o.vz) * Math.min(1, dt * 5.5);
      }
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      o.mesh.position.set(o.x, o.y, o.z);
      if (o.kind === 'missile' && trailTimer <= 0) {
        fx.spawnContrail(o.x, o.y, o.z, -o.vx * 0.04, 0.5, -o.vz * 0.04, 0.85, 0xe8edf2, 0.55);
      }
      o.mesh.lookAt(o.x + o.vx, o.y + o.vy, o.z + o.vz);

      let hit = false;
      for (let j = 0; j < targets.length; j++) {
        const t = targets[j];
        if (!t.alive) continue;
        const blastR = o.kind === 'bomb' ? 38 : 18;
        if (Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z) < blastR) {
          t.hp -= (o.kind === 'bomb' ? 180 : 120);
          fx.hit(t.hp <= 0 ? 'kill' : 'crit');
          if (t.hp <= 0) destroyTarget(t);
          hit = true;
          break;
        }
      }
      if (hit || o.y <= 0.5 || o.life <= 0) {
        fx.spawnExplosion(o.x, Math.max(0.6, o.y), o.z, o.kind === 'bomb' ? 3.4 : 2.0, false);
        if (o.kind === 'bomb') {
          // Splash damage on ground impact
          for (let j = 0; j < targets.length; j++) {
            const t = targets[j];
            if (t.alive && Math.hypot(t.x - o.x, t.z - o.z) < 55) {
              t.hp -= 160;
              if (t.hp <= 0) destroyTarget(t);
            }
          }
        }
        scene.remove(o.mesh);
        ordnance.splice(i, 1);
      }
    }

    // Update player aircraft 3D transform + human pilot animations
    acMesh.root.position.set(ac.x, ac.y, ac.z);
    acMesh.root.rotation.order = 'YXZ';
    acMesh.root.rotation.set(-ac.pitch, ac.yaw, -ac.roll);
    acMesh.update(elapsed, {
      throttle: ac.throttle, collective: ac.collective, afterburner: ac.afterburner,
      bayOpen: ac.bayOpen, gearDown: ac.gearDown, pitch: pitchIn, roll: rollIn,
    }, dt);

    // Wingtip contrails / vortex condensation (high-G or high-altitude) & ARH-66 rotor wash dust
    trailTimer -= dt;
    if (trailTimer <= 0) {
      trailTimer = 0.065;
      if (spec.kind !== 'helicopter' && ac.speed > 75 && (Math.abs(ac.roll) > 0.36 || ac.y > 110 || ac.afterburner)) {
        const span = aircraftId === 'wraith' ? 14.5 : 5.4;
        const rx = Math.cos(ac.yaw) * span, rz = -Math.sin(ac.yaw) * span;
        fx.spawnContrail(ac.x + rx, ac.y, ac.z + rz, 0, 0.2, 0, ac.afterburner ? 1.15 : 0.85);
        fx.spawnContrail(ac.x - rx, ac.y, ac.z - rz, 0, 0.2, 0, ac.afterburner ? 1.15 : 0.85);
      }
    }
    washTimer -= dt;
    if (spec.kind === 'helicopter' && washTimer <= 0) {
      washTimer = 0.08;
      const wash = computeRotorWashIntensity(ac.y, ac.collective, 11.9);
      if (wash > 0.06) fx.spawnRotorWash(ac.x, 0, ac.z, wash, 7.2);
    }

    // Camera (Chase or Cockpit) + G-force inertia lag + Coherent Trauma Shake & Recoil Kick
    camLagRoll += (ac.roll * 0.22 - camLagRoll) * Math.min(1, dt * 5.0);
    camLagPitch += (ac.pitch * 0.14 - camLagPitch) * Math.min(1, dt * 5.0);
    const cp = Math.cos(ac.pitch), sp = Math.sin(ac.pitch);
    _fwd.set(Math.sin(ac.yaw) * cp, sp, Math.cos(ac.yaw) * cp);
    if (camMode === 'cockpit') {
      _camPos.set(ac.x + _fwd.x * 2.6 + fx.state.shakeX * 0.25, ac.y + 1.15 + fx.state.shakeY * 0.25, ac.z + _fwd.z * 2.6);
      _lookAt.set(_camPos.x + _fwd.x * 60, _camPos.y + (_fwd.y + fx.state.recoilPitch + fx.state.shakePitch * 0.5) * 60, _camPos.z + _fwd.z * 60);
    } else {
      const dist = (aircraftId === 'wraith' ? 32 : 20) + (ac.afterburner ? 2.4 : 0);
      _camPos.set(ac.x - _fwd.x * dist + fx.state.shakeX, ac.y + 6.5 - _fwd.y * dist * 0.4 + fx.state.shakeY - camLagPitch * 2.5, ac.z - _fwd.z * dist);
      _lookAt.set(ac.x + _fwd.x * 18, ac.y + 1.5, ac.z + _fwd.z * 18);
    }
    camera.position.copy(_camPos);
    camera.lookAt(_lookAt);
    camera.rotation.z += fx.state.shakeRoll + fx.state.recoilRoll - camLagRoll;

    updatePilotVisibility(acMesh, camMode === 'chase');
    fx.update(dt, camera);

    // HUD updates
    const hdg = ((Math.round((ac.yaw * 180) / Math.PI) % 360) + 360) % 360;
    const kts = Math.round(ac.speed * 1.94384);
    const altFt = Math.round(ac.y * 3.28084);
    const aliveEnemies = targets.filter(t => t.alive).length;
    elTop.textContent = `${spec.name} · HDG ${String(hdg).padStart(3, '0')}° · ${camMode.toUpperCase()} · TARGETS ${aliveEnemies}/${targets.length} · ${fpsVal} FPS`;
    elLeft.innerHTML = spec.kind === 'helicopter'
      ? `SPD: <b>${kts} KTS</b><br>ALT: <b>${altFt} FT</b><br>COLL: <b>${Math.round(ac.collective * 100)}%</b><br>HOVER: <b>${ac.autoHover ? 'AUTO' : 'MANUAL'}</b><br>AERO: <b>${ac.inGroundEffect ? 'IGE ' : ''}${ac.inETL ? 'ETL ' : ''}${ac.inVRS ? 'VRS!' : 'NORM'}</b>`
      : `SPD: <b>${kts} KTS</b><br>ALT: <b>${altFt} FT</b><br>THR: <b>${Math.round(ac.throttle * 100)}%${ac.afterburner ? ' AB' : ''}</b><br>AOA: <b>${(ac.aoa * 57.3).toFixed(1)}°</b><br>GEAR: <b>${ac.gearDown ? 'DN' : 'UP'}</b>`;
    elRight.innerHTML = `HULL: <b>${Math.round(ac.hull)}/${ac.hullMax}</b><br>STEALTH RCS: <b>${Math.round(ac.rcs * 100)}%</b> ${ac.bayOpen ? '(BAY OPEN)' : '(LO)'}<br>` +
      (spec.ammoGun > 0 ? `GUN: <b>${ac.ammoGun}</b><br>` : '') +
      (spec.ammoMissile > 0 ? `MSL: <b>${ac.ammoMissile}</b> ${ac.lockProgress >= 0.85 ? '<span style="color:#ffd60a">LOCK</span>' : ''}<br>` : '') +
      (spec.ammoBomb > 0 ? `BOMBS: <b>${ac.ammoBomb}</b>` : '');

    elWarn.textContent = ac.stalled ? '⚠ STALL — NOSE DOWN' : ac.inVRS ? '⚠ VORTEX RING STATE — FORWARD CYCLIC' : ac.hull <= 25 ? '⚠ CRITICAL DAMAGE' : '';

    if (locked && elLock) {
      _proj.set(locked.x, locked.y, locked.z).project(camera);
      if (_proj.z < 1) {
        elLock.style.display = 'block';
        elLock.style.left = `${(_proj.x * 0.5 + 0.5) * 100}%`;
        elLock.style.top = `${(-_proj.y * 0.5 + 0.5) * 100}%`;
        elLock.style.borderColor = ac.lockProgress >= 0.85 ? '#ff3b30' : '#ffd60a';
      } else elLock.style.display = 'none';
    } else if (elLock) elLock.style.display = 'none';

    renderer.render(scene, camera);
  }

  function cleanup() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('contextmenu', onCtx);
    window.removeEventListener('resize', onResize);
    if (root.parentNode) root.parentNode.removeChild(root);
    G?._leaveCombat?.();
    try { fx.dispose(); } catch (e) { console.warn('flight effects cleanup', e); }
    try { renderer.dispose(); } catch (e) { console.warn('flight renderer cleanup', e); }
    if (G) G.airborneThrottle = { active: false, altitude: 0, aircraft: null };
    // Record sortie safely in service history without altering save schema
    const m = G?.career?.s?.military?.you;
    if (m && Array.isArray(m.hist)) {
      m.hist.unshift({ d: G.career.s.day || 1, t: `Flew ${spec.shortName} sortie (${mission}): ${fx.state.kills} targets destroyed.` });
      if (m.hist.length > 40) m.hist.length = 40;
    }
    opts.onEnd?.({ kills: fx.state.kills, score: fx.state.score, hull: ac.hull, aircraft: aircraftId });
  }

  raf = requestAnimationFrame(frame);
  return {
    ok: true,
    aircraft: aircraftId,
    mission,
    getState: () => ({ ac, fps: fpsVal, drawCalls: renderer.info.render.calls, kills: fx.state.kills }),
    end: cleanup,
  };
}
