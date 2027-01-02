// Playable Naval Combat — Command RNS Sovereign (DDG-07 Guided-Missile Destroyer) at sea.
// Grounded in real-world US Navy ballistics (5"/62 Mk 45 shell drag & time-of-flight + ballistic lead)
// and real US Navy Damage Control practice (NSTM Ch. 079: Class A/B Fires, Progressive Flooding, Repair Parties).
// Pure-JS deterministic simulation core (no Math.random) is importable in Node ESM tests.
import { createRng, KELVIN_WAKE_HALF_ANGLE_RAD } from './combatfx.js';

export const TELEGRAPH = [
  { label: 'FULL ASTERN', mult: -0.45 },
  { label: 'ALL STOP', mult: 0.0 },
  { label: 'AHEAD 1/3', mult: 0.33 },
  { label: 'AHEAD 2/3', mult: 0.65 },
  { label: 'STANDARD', mult: 0.82 },
  { label: 'FULL', mult: 1.0 },
  { label: 'FLANK', mult: 1.18 },
];

export const NAVAL_AI_STATES = ['PATROL', 'ENGAGE', 'BROADSIDE', 'EVADE_INCOMING', 'FLANK', 'DISENGAGE_REPAIR'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapAng = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// ---- Rank & Career Gating (equal standing with Army battlefield command) ----
export function canCommandWarship(G) {
  const s = G?.career?.s || {};
  const m = s.military?.you || null;
  const isHead = s.office === 'sov' || !!G?.isHead;
  if (isHead) return { ok: true, role: 'Commander-in-Chief', reason: 'Authorized by Sovereign command.' };

  const ribbons = (m?.ribbons || []).map(r => r.k);
  const isNavy = m?.svc === 'navy' || ribbons.includes('nav_grad');
  const isSeniorOff = m?.track === 'off' && (m?.g || 0) >= 4;
  if (isNavy || isSeniorOff) {
    return { ok: true, role: isNavy ? 'Republic Navy Officer' : 'Joint Task Force Commander', reason: 'Cleared to take the helm of RNS Sovereign.' };
  }
  return { ok: false, role: 'Restricted', reason: 'Warship command requires Navy service, Naval Academy graduation, or field-grade Officer rank (O-4+).' };
}

// ---- Real Ballistic Shell Step (quadratic air drag + gravity) & Lead Solver ----
export const SHELL_DRAG_K = 0.00042; // 1/m drag coefficient for 5-inch naval projectile
export const SHELL_SPEED = 240;      // game-scaled muzzle velocity (m/s; preserves ~3-5s realistic TOF across 700-1000m)

export function stepBallisticShell(sh, dt) {
  const spd = Math.hypot(sh.vx, sh.vy, sh.vz);
  const drag = SHELL_DRAG_K * spd;
  sh.vx -= sh.vx * drag * dt;
  sh.vy -= (9.81 + sh.vy * drag) * dt;
  sh.vz -= sh.vz * drag * dt;
  sh.x += sh.vx * dt;
  sh.y += sh.vy * dt;
  sh.z += sh.vz * dt;
  sh.life -= dt;
}

// Compute ballistic lead point & elevation angle for a moving target
export function solveBallisticLead(sx, sz, tx, tz, tvx, tvz, muzzleSpeed = SHELL_SPEED) {
  const dx0 = tx - sx, dz0 = tz - sz;
  const d0 = Math.hypot(dx0, dz0);
  // First-order TOF with drag adjustment (~1.12x vacuum TOF)
  const tof = (d0 / Math.max(40, muzzleSpeed)) * 1.12;
  const px = tx + tvx * tof;
  const pz = tz + tvz * tof;
  const dist = Math.hypot(px - sx, pz - sz);
  const yaw = Math.atan2(px - sx, pz - sz);
  // Ballistic elevation angle to cover drop 0.5*g*t^2
  const elev = clamp(Math.atan2(0.5 * 9.81 * tof * tof, Math.max(10, dist)), 0.02, 0.55);
  return { leadX: px, leadZ: pz, tof, dist, yaw, elev };
}

// ---- Pure-JS Naval Combat Simulation Core (testable in Node ESM) ----
export function createShipEntity(opts) {
  return {
    id: opts.id,
    type: opts.type || 'destroyer',
    name: opts.name || 'Warship',
    side: opts.side ?? 0,          // 0 = Republic (player), 1 = Hostile
    isPlayer: !!opts.isPlayer,
    x: opts.x || 0,
    z: opts.z || 0,
    yaw: opts.yaw || 0,
    speed: opts.speed || 0,
    maxSpeed: opts.maxSpeed || 24,
    accel: opts.accel || 4.2,
    turnRate: opts.turnRate || 0.42,
    telegraph: opts.telegraph ?? 3, // index into TELEGRAPH
    rudder: 0,                      // -1..1
    hull: opts.hullMax || 1000,
    hullMax: opts.hullMax || 1000,
    // NSTM Ch. 079 Damage Control state
    fire: 0,                        // 0..100 (Class A/B fire intensity)
    flooding: 0,                    // 0..100 (progressive flooding -> list & speed penalty)
    engineHealth: 100,              // 0..100
    dcActive: 0,                    // seconds remaining on active Repair Party
    dcCooldown: 0,                  // seconds until Repair Party ready again
    // Weapons
    gunCooldown: 0,
    gunInterval: opts.gunInterval || 1.35,
    gunDamage: opts.gunDamage || 85,
    gunRange: opts.gunRange || 780,
    missileAmmo: opts.missileAmmo ?? 16,
    missileCooldown: 0,
    torpAmmo: opts.torpAmmo ?? 8,
    torpCooldown: 0,
    turretYaw: 0,
    alive: true,
    sinkingT: 0,
    // Organic AI state
    aiState: 'PATROL',
    aiTimer: 0,
    preferredSide: opts.preferredSide ?? 1,
    lastHitBy: null,
  };
}

export function createNavalSim(seed = 7701) {
  const rng = createRng(seed);
  const player = createShipEntity({
    id: 'player_ddg', type: 'destroyer', name: 'RNS Sovereign (DDG-07)', side: 0, isPlayer: true,
    x: 0, z: 0, yaw: 0, maxSpeed: 24, accel: 4.2, turnRate: 0.44, hullMax: 1000, telegraph: 4,
    gunInterval: 1.35, gunDamage: 88, gunRange: 820, missileAmmo: 16, torpAmmo: 8,
  });
  const enemies = [
    createShipEntity({ id: 'ffg_1', type: 'frigate', name: 'Hostile Frigate Vesper', side: 1, x: -240, z: 620, yaw: Math.PI * 0.85, maxSpeed: 21, turnRate: 0.46, hullMax: 650, gunInterval: 2.3, gunDamage: 52, gunRange: 680, missileAmmo: 8, torpAmmo: 0, preferredSide: 1 }),
    createShipEntity({ id: 'fac_1', type: 'corvette', name: 'Hostile Corvette Dart', side: 1, x: 260, z: 540, yaw: -Math.PI * 0.75, maxSpeed: 28, turnRate: 0.68, hullMax: 380, gunInterval: 1.8, gunDamage: 34, gunRange: 520, missileAmmo: 4, torpAmmo: 4, preferredSide: -1 }),
    createShipEntity({ id: 'cg_1', type: 'cruiser', name: 'Hostile Cruiser Ironclad', side: 1, x: 60, z: 860, yaw: Math.PI, maxSpeed: 18, turnRate: 0.30, hullMax: 1250, gunInterval: 2.5, gunDamage: 86, gunRange: 840, missileAmmo: 12, torpAmmo: 0, preferredSide: 1 }),
  ];
  return {
    rng,
    time: 0,
    ships: [player, ...enemies],
    player,
    projectiles: [], // { kind: 'shell'|'missile'|'torp', side, ownerId, x, y, z, vx, vy, vz, life, damage, targetId }
    events: [],      // drained by 3D renderer for VFX/HUD
  };
}

// Apply naval hit with realistic NSTM Ch. 079 compartment consequences (Fire, Flooding, Engineering)
export function applyNavalDamage(sim, target, damage, kind = 'shell', attackerId = null) {
  if (!target.alive) return { sunk: false };
  target.hull = Math.max(0, target.hull - damage);
  target.lastHitBy = attackerId;

  if (kind === 'torp') {
    target.flooding = Math.min(100, target.flooding + 34 + sim.rng() * 18);
    target.engineHealth = Math.max(20, target.engineHealth - 18);
  } else if (kind === 'missile') {
    target.fire = Math.min(100, target.fire + 28 + sim.rng() * 16);
    target.engineHealth = Math.max(30, target.engineHealth - 10);
  } else {
    if (sim.rng() < 0.35) target.fire = Math.min(100, target.fire + 14);
    if (sim.rng() < 0.22) target.flooding = Math.min(100, target.flooding + 12);
  }

  if (target.hull <= 0) {
    target.alive = false;
    target.sinkingT = 0.01;
    sim.events.push({ type: 'sunk', ship: target, attackerId });
    return { sunk: true };
  }
  return { sunk: false };
}

// Activate US Navy Damage Control Party (Repair 2/3: AFFF firefighting, shoring, dewatering)
export function activateDamageControl(ship) {
  if (!ship.alive || ship.dcActive > 0 || ship.dcCooldown > 0) return false;
  ship.dcActive = 9.0;
  ship.dcCooldown = 22.0;
  return true;
}

// Organic, Non-Scripted State-Driven Enemy Naval AI
export function stepNavalAI(sim, ship, dt) {
  if (!ship.alive || ship.isPlayer) return;
  const target = sim.player;
  if (!target.alive) { ship.aiState = 'PATROL'; return; }

  ship.aiTimer = Math.max(0, ship.aiTimer - dt);
  const dx = target.x - ship.x, dz = target.z - ship.z;
  const dist = Math.max(1, Math.hypot(dx, dz));
  const bearingToTarget = Math.atan2(dx, dz);

  // 1. Check for incoming player missiles or torpedoes -> trigger organic EVADE_INCOMING
  let threat = null;
  for (let i = 0; i < sim.projectiles.length; i++) {
    const p = sim.projectiles[i];
    if (p.side === ship.side || (p.kind !== 'missile' && p.kind !== 'torp')) continue;
    const pd = Math.hypot(p.x - ship.x, p.z - ship.z);
    if (pd < 290) { threat = p; break; }
  }

  // 2. State transitions (utility/situation-driven, never scripted)
  const hullRatio = ship.hull / ship.hullMax;
  if (threat) {
    ship.aiState = 'EVADE_INCOMING';
  } else if (hullRatio < 0.28 || ship.fire > 55 || ship.flooding > 55) {
    ship.aiState = 'DISENGAGE_REPAIR';
    if (ship.dcCooldown <= 0) activateDamageControl(ship);
  } else if (ship.aiTimer <= 0) {
    if (dist > ship.gunRange * 0.85) {
      ship.aiState = 'ENGAGE';
      ship.aiTimer = 3.0;
    } else if (ship.type === 'corvette' && dist > 260) {
      ship.aiState = 'FLANK';
      ship.aiTimer = 4.0 + sim.rng() * 2.0;
    } else {
      ship.aiState = 'BROADSIDE';
      ship.aiTimer = 4.5 + sim.rng() * 2.5;
    }
  }

  // 3. Desired heading & engine order per state
  let desiredYaw = bearingToTarget;
  if (ship.aiState === 'EVADE_INCOMING' && threat) {
    // Hard comb the track / turn perpendicular to incoming missile or torpedo
    const threatAngle = Math.atan2(threat.x - ship.x, threat.z - ship.z);
    desiredYaw = threatAngle + (Math.PI * 0.55) * ship.preferredSide;
    ship.telegraph = 6; // FLANK
  } else if (ship.aiState === 'DISENGAGE_REPAIR') {
    desiredYaw = bearingToTarget + Math.PI; // turn stern to threat
    ship.telegraph = 5;
  } else if (ship.aiState === 'BROADSIDE') {
    // Maintain optimal broadside arc (~78 deg off bearing) at ~420 m
    const rangeCorr = clamp((dist - 420) / 300, -0.45, 0.45);
    desiredYaw = bearingToTarget + (Math.PI * 0.44 - rangeCorr) * ship.preferredSide;
    ship.telegraph = 4;
  } else if (ship.aiState === 'FLANK') {
    desiredYaw = bearingToTarget + 0.52 * ship.preferredSide;
    ship.telegraph = 6;
  } else {
    desiredYaw = bearingToTarget;
    ship.telegraph = 5;
  }

  // 4. Ally ship-to-ship collision avoidance repulsion
  for (let i = 0; i < sim.ships.length; i++) {
    const o = sim.ships[i];
    if (o.id === ship.id || !o.alive) continue;
    const od = Math.hypot(o.x - ship.x, o.z - ship.z);
    if (od < 95) {
      const away = Math.atan2(ship.x - o.x, ship.z - o.z);
      desiredYaw = away;
    }
  }

  const diff = wrapAng(desiredYaw - ship.yaw);
  ship.rudder = clamp(diff * 2.2, -1, 1);

  // 5. Weapons firing with ballistic lead
  const tvx = Math.sin(target.yaw) * target.speed;
  const tvz = Math.cos(target.yaw) * target.speed;
  const sol = solveBallisticLead(ship.x, ship.z, target.x, target.z, tvx, tvz);
  ship.turretYaw = wrapAng(sol.yaw - ship.yaw);

  if (dist < ship.gunRange && ship.gunCooldown <= 0 && ship.aiState !== 'DISENGAGE_REPAIR') {
    fireDeckGun(sim, ship, sol.yaw + (sim.rng() - 0.5) * 0.045, sol.elev);
  }
  if (dist < 760 && dist > 220 && ship.missileAmmo > 0 && ship.missileCooldown <= 0 && ship.aiState !== 'DISENGAGE_REPAIR') {
    fireNavalMissile(sim, ship, target);
  }
}

export function fireDeckGun(sim, ship, worldYaw, elev = 0.08) {
  if (!ship.alive || ship.gunCooldown > 0) return false;
  ship.gunCooldown = ship.gunInterval * (1 + ship.fire * 0.006); // fire degrades gun crew cadence
  const spd = SHELL_SPEED;
  const vx = Math.sin(worldYaw) * Math.cos(elev) * spd;
  const vy = Math.sin(elev) * spd;
  const vz = Math.cos(worldYaw) * Math.cos(elev) * spd;
  const mx = ship.x + Math.sin(ship.yaw) * 14;
  const mz = ship.z + Math.cos(ship.yaw) * 14;
  sim.projectiles.push({ kind: 'shell', side: ship.side, ownerId: ship.id, x: mx, y: 4.5, z: mz, vx, vy, vz, life: 9.0, damage: ship.gunDamage, targetId: null });
  sim.events.push({ type: 'gun_fire', ship, x: mx, y: 4.5, z: mz, vx, vy, vz });
  return true;
}

export function fireNavalMissile(sim, ship, target) {
  if (!ship.alive || ship.missileAmmo <= 0 || ship.missileCooldown > 0) return false;
  ship.missileAmmo--;
  ship.missileCooldown = ship.isPlayer ? 5.5 : 11.5;
  const yaw = target ? Math.atan2(target.x - ship.x, target.z - ship.z) : ship.yaw;
  const mx = ship.x + Math.sin(ship.yaw) * 8;
  const mz = ship.z + Math.cos(ship.yaw) * 8;
  sim.projectiles.push({
    kind: 'missile', side: ship.side, ownerId: ship.id,
    x: mx, y: 6.5, z: mz, vx: Math.sin(yaw) * 115, vy: 12, vz: Math.cos(yaw) * 115,
    life: 13.0, damage: ship.isPlayer ? 240 : 140, targetId: target?.id || null,
  });
  sim.events.push({ type: 'missile_fire', ship, x: mx, y: 6.5, z: mz });
  return true;
}

export function fireTorpedo(sim, ship, worldYaw) {
  if (!ship.alive || ship.torpAmmo <= 0 || ship.torpCooldown > 0) return false;
  ship.torpAmmo--;
  ship.torpCooldown = 8.5;
  const spd = 44; // fast acoustic torpedo
  const mx = ship.x + Math.sin(worldYaw) * 6;
  const mz = ship.z + Math.cos(worldYaw) * 6;
  sim.projectiles.push({
    kind: 'torp', side: ship.side, ownerId: ship.id,
    x: mx, y: 0.25, z: mz, vx: Math.sin(worldYaw) * spd, vy: 0, vz: Math.cos(worldYaw) * spd,
    life: 24.0, damage: 340, targetId: null,
  });
  sim.events.push({ type: 'torp_fire', ship, x: mx, z: mz });
  return true;
}

export function stepNavalSim(sim, dt) {
  const cdt = Math.min(0.05, Math.max(0, dt));
  sim.time += cdt;

  // Step all ships
  for (let i = 0; i < sim.ships.length; i++) {
    const s = sim.ships[i];
    if (!s.alive) {
      s.sinkingT = Math.min(1, s.sinkingT + cdt * 0.08);
      continue;
    }
    if (!s.isPlayer) stepNavalAI(sim, s, cdt);

    // Cooldowns & NSTM Ch. 079 Damage Control ticks
    s.gunCooldown = Math.max(0, s.gunCooldown - cdt);
    s.missileCooldown = Math.max(0, s.missileCooldown - cdt);
    s.torpCooldown = Math.max(0, s.torpCooldown - cdt);
    s.dcCooldown = Math.max(0, s.dcCooldown - cdt);

    if (s.dcActive > 0) {
      s.dcActive = Math.max(0, s.dcActive - cdt);
      s.fire = Math.max(0, s.fire - 24 * cdt);
      s.flooding = Math.max(0, s.flooding - 20 * cdt);
      s.engineHealth = Math.min(100, s.engineHealth + 12 * cdt);
      s.hull = Math.min(s.hullMax, s.hull + 18 * cdt);
    } else {
      // Unchecked fire & flooding gradually drain hull
      if (s.fire > 0) s.hull = Math.max(0, s.hull - s.fire * 0.14 * cdt);
      if (s.flooding > 0) s.hull = Math.max(0, s.hull - s.flooding * 0.11 * cdt);
      if (s.hull <= 0) { s.alive = false; s.sinkingT = 0.01; sim.events.push({ type: 'sunk', ship: s, attackerId: s.lastHitBy }); continue; }
    }

    // Propulsion & Helm kinematics (flooding & engine damage cap top speed)
    const propEff = (s.engineHealth / 100) * (1 - s.flooding * 0.0045);
    const targetSpd = s.maxSpeed * (TELEGRAPH[s.telegraph]?.mult ?? 0) * propEff;
    s.speed += clamp(targetSpd - s.speed, -s.accel * cdt, s.accel * cdt);
    const turnEff = clamp(Math.abs(s.speed) / 8, 0.22, 1.0) * (s.speed < -0.5 ? -1 : 1);
    s.yaw = wrapAng(s.yaw + s.rudder * s.turnRate * turnEff * cdt);
    s.x += Math.sin(s.yaw) * s.speed * cdt;
    s.z += Math.cos(s.yaw) * s.speed * cdt;
  }

  // Step projectiles (shells, sea-skimming missiles, acoustic torpedoes)
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const p = sim.projectiles[i];
    if (p.kind === 'shell') {
      stepBallisticShell(p, cdt);
    } else if (p.kind === 'missile') {
      p.life -= cdt;
      const tgt = sim.ships.find(s => s.id === p.targetId && s.alive);
      if (tgt) {
        const dx = tgt.x - p.x, dz = tgt.z - p.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        const spd = 128;
        p.vx += ((dx / d) * spd - p.vx) * Math.min(1, cdt * 3.8);
        p.vz += ((dz / d) * spd - p.vz) * Math.min(1, cdt * 3.8);
        const desiredY = d < 80 ? 3.5 : 14;
        p.vy = (desiredY - p.y) * 2.5;
      }
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
    } else if (p.kind === 'torp') {
      p.life -= cdt;
      // Gentle acoustic homing if enemy ship within 120 m ahead
      let nearest = null, nd = 120;
      for (let j = 0; j < sim.ships.length; j++) {
        const s = sim.ships[j];
        if (!s.alive || s.side === p.side) continue;
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < nd) { nd = d; nearest = s; }
      }
      if (nearest) {
        const spd = 44;
        const dx = nearest.x - p.x, dz = nearest.z - p.z;
        p.vx += ((dx / nd) * spd - p.vx) * Math.min(1, cdt * 1.4);
        p.vz += ((dz / nd) * spd - p.vz) * Math.min(1, cdt * 1.4);
      }
      p.x += p.vx * cdt; p.z += p.vz * cdt;
    }

    // Impact checks against ships
    let remove = p.life <= 0;
    for (let j = 0; j < sim.ships.length; j++) {
      const s = sim.ships[j];
      if (!s.alive || s.side === p.side) continue;
      const hitR = s.type === 'cruiser' ? 22 : s.type === 'destroyer' ? 18 : 15;
      if (Math.hypot(s.x - p.x, s.z - p.z) < hitR && p.y < 14) {
        const res = applyNavalDamage(sim, s, p.damage, p.kind, p.ownerId);
        sim.events.push({ type: 'hit', ship: s, proj: p, sunk: res.sunk });
        remove = true;
        break;
      }
    }
    if (!remove && p.kind === 'shell' && p.y <= 0.1) {
      sim.events.push({ type: 'splash', x: p.x, z: p.z });
      remove = true;
    }
    if (remove) sim.projectiles.splice(i, 1);
  }
}

// ---- Live 3D Playable Warship Command Session ----
export async function startNavalCombat(G, opts = {}) {
  if (!opts.bypassGate) {
    const gate = canCommandWarship(G);
    if (!gate.ok) {
      G?.ui?.toast?.(gate.reason, 5500);
      return { ok: false, why: gate.reason };
    }
  }

  G?._releaseCursorForCombat?.();
  const THREE = await import('three');
  const { createWarshipMesh, createCombatOcean, createWakePool } = await import('../world/warships.js');
  const { createCombatFX } = await import('./combatfx.js');

  // Only one combat overlay may be active; close any previous session and release its controls.
  for (const previous of [...document.querySelectorAll('#flight-sortie, #naval-combat')]) previous.__exitCombat?.();
  try { G?.menu?.close?.(); } catch (e) { /* menu may not exist */ }
  G?.input?.edge?.delete('Escape');
  G?.input?.down?.delete('Escape');
  const root = document.createElement('div');
  root.id = 'naval-combat';
  root.style.cssText = 'position:fixed;inset:0;z-index:1200;background:#0a1929;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#dceeff;';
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
  scene.background = new THREE.Color(0x7ca7cc);
  scene.fog = new THREE.FogExp2(0x88b0d1, 0.00048);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.8, 3600);
  const hemi = new THREE.HemisphereLight(0xdff0ff, 0x1a344c, 0.95);
  const sun = new THREE.DirectionalLight(0xfff3db, 1.35);
  sun.position.set(350, 480, -420);
  scene.add(hemi, sun);

  const ocean = createCombatOcean(4400, 96);
  scene.add(ocean.mesh);
  const wakes = createWakePool(scene, 320);
  const fx = createCombatFX(THREE, scene, root, { seed: 7701 });

  const sim = createNavalSim(opts.seed || 7701);
  const playerLook = G?.career?.s?.look || G?.player?.look || null;

  const shipMeshes = new Map();
  for (let i = 0; i < sim.ships.length; i++) {
    const s = sim.ships[i];
    const m = createWarshipMesh(s.type, { enemy: s.side !== 0, captainLook: s.isPlayer ? playerLook : null, seed: 60 + i * 7 });
    scene.add(m.root);
    shipMeshes.set(s.id, m);
  }

  // InstancedMesh pool for naval projectiles (shells, missiles, torpedoes — 1 draw call!)
  const MAX_PROJ = 128;
  const pGeo = new THREE.SphereGeometry(0.65, 6, 6);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xffe28a });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PROJ);
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pMesh.frustumCulled = false;
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const _obj = new THREE.Object3D();
  for (let i = 0; i < MAX_PROJ; i++) pMesh.setMatrixAt(i, _zeroMat);
  scene.add(pMesh);

  // HUD
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:15;';
  hud.innerHTML = `
    <div id="nv-top" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(8,20,34,0.78);border:1px solid #59a8e8;padding:6px 16px;border-radius:4px;font-size:13px;font-weight:700;letter-spacing:1px;"></div>
    <div id="nv-left" style="position:absolute;left:18px;bottom:56px;background:rgba(8,20,34,0.75);border-left:3px solid #59a8e8;padding:10px 14px;font-size:12.5px;line-height:1.65;"></div>
    <div id="nv-right" style="position:absolute;right:18px;bottom:56px;background:rgba(8,20,34,0.75);border-right:3px solid #59a8e8;padding:10px 14px;font-size:12.5px;line-height:1.65;text-align:right;"></div>
    <div id="nv-lead" style="position:absolute;display:none;width:28px;height:28px;margin:-14px 0 0 -14px;border:2px dashed #ffd60a;border-radius:50%;"></div>
    <div style="position:absolute;bottom:12px;left:50%;transform:translateX(-50%);background:rgba(6,14,24,0.85);padding:6px 14px;border-radius:4px;font-size:11.5px;color:#d6e8f8;white-space:nowrap;">
      W/S: Engine Telegraph · A/D: Helm · Mouse/LMB/Space: 5" Deck Gun · F/RMB: VLS Missile · T: Torpedo · R: Damage Control (Repair Party) · V: Bridge/Chase Cam · Esc: Return
    </div>
  `;
  root.appendChild(hud);
  const elTop = hud.querySelector('#nv-top');
  const elLeft = hud.querySelector('#nv-left');
  const elRight = hud.querySelector('#nv-right');
  const elLead = hud.querySelector('#nv-lead');

  const keys = new Set();
  let camMode = 'chase', aimYawOffset = 0, running = true, raf = 0, wakeTimer = 0;
  let fpsFrames = 0, fpsAccum = 0, fpsVal = 60;

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (e.code === 'KeyW') sim.player.telegraph = Math.min(TELEGRAPH.length - 1, sim.player.telegraph + 1);
    if (e.code === 'KeyS') sim.player.telegraph = Math.max(0, sim.player.telegraph - 1);
    if (e.code === 'KeyR') {
      if (activateDamageControl(sim.player)) fx.sfx.lock();
    }
    if (e.code === 'KeyV') camMode = camMode === 'chase' ? 'bridge' : 'chase';
    if (e.code === 'KeyF') {
      const tgt = nearestEnemy();
      if (fireNavalMissile(sim, sim.player, tgt)) { fx.trauma(0.16); fx.sfx.missile(); }
    }
    if (e.code === 'KeyT') {
      if (fireTorpedo(sim, sim.player, sim.player.yaw + aimYawOffset)) { fx.trauma(0.12); fx.sfx.missile(); }
    }
    if (e.code === 'Escape' || e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      e.stopImmediatePropagation();
      cleanup();
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onMouseMove = (e) => { aimYawOffset = ((e.clientX / window.innerWidth) - 0.5) * Math.PI * 1.4; };
  const onMouseDown = (e) => {
    if (e.button === 0) firePlayerGun();
    if (e.button === 2) {
      const tgt = nearestEnemy();
      if (fireNavalMissile(sim, sim.player, tgt)) { fx.trauma(0.16); fx.sfx.missile(); }
    }
  };
  const onCtx = (e) => e.preventDefault();
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  const exitButton = document.createElement('button');
  exitButton.type = 'button';
  exitButton.id = 'nv-exit';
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
  window.addEventListener('contextmenu', onCtx);
  window.addEventListener('resize', onResize);

  function nearestEnemy() {
    let best = null, bd = Infinity;
    for (let i = 0; i < sim.ships.length; i++) {
      const s = sim.ships[i];
      if (!s.alive || s.side === 0) continue;
      const d = Math.hypot(s.x - sim.player.x, s.z - sim.player.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function firePlayerGun() {
    const tgt = nearestEnemy();
    let yaw = sim.player.yaw + aimYawOffset, elev = 0.085;
    if (tgt) {
      const tvx = Math.sin(tgt.yaw) * tgt.speed, tvz = Math.cos(tgt.yaw) * tgt.speed;
      const sol = solveBallisticLead(sim.player.x, sim.player.z, tgt.x, tgt.z, tvx, tvz);
      // Assist elevation to ballistic TOF while honoring player aim bearing
      elev = sol.elev;
      // No auto-snap: player aims at the ballistic lead reticle; hit comes strictly from physics
    }
    if (fireDeckGun(sim, sim.player, yaw, elev)) {
      fx.trauma(0.22);
      fx.recoil(0.015, 0);
      fx.sfx.gun(true);
    }
  }

  const _proj = new THREE.Vector3();
  let last = performance.now();

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    fpsFrames++; fpsAccum += dt;
    if (fpsAccum >= 0.5) { fpsVal = Math.round(fpsFrames / fpsAccum); fpsFrames = 0; fpsAccum = 0; }

    // Helm input (A = port / left, D = starboard / right)
    const steer = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    sim.player.rudder += (steer - sim.player.rudder) * Math.min(1, dt * 6);
    sim.player.turretYaw = aimYawOffset;
    if (keys.has('Space')) firePlayerGun();

    stepNavalSim(sim, dt);

    // Drain simulation events into AAA Combat FX
    for (let i = 0; i < sim.events.length; i++) {
      const ev = sim.events[i];
      if (ev.type === 'gun_fire') {
        fx.spawnMuzzleFlash(ev.x, ev.y, ev.z, 1.8, 0.08);
        fx.spawnTracer(ev.x, ev.y, ev.z, ev.vx, ev.vy, ev.vz, 1.8, ev.ship.side === 0 ? 0xffe27a : 0xff5a4a, 1.4);
      } else if (ev.type === 'splash') {
        fx.spawnExplosion(ev.x, 0.5, ev.z, 1.6, true);
      } else if (ev.type === 'hit') {
        fx.spawnExplosion(ev.proj.x, Math.max(2, ev.proj.y), ev.proj.z, ev.proj.kind === 'torp' ? 3.2 : 1.9, ev.proj.kind === 'torp');
        if (ev.ship.side !== 0) {
          fx.hit(ev.sunk ? 'kill' : (ev.proj.kind === 'shell' ? 'hit' : 'crit'));
        } else {
          const bearing = Math.atan2(ev.proj.x - sim.player.x, ev.proj.z - sim.player.z) - sim.player.yaw;
          fx.damageFrom(bearing, 0.78);
        }
      } else if (ev.type === 'sunk') {
        fx.spawnExplosion(ev.ship.x, 4, ev.ship.z, 3.8, false);
        if (ev.ship.side !== 0) {
          fx.kill(ev.ship.name, ev.ship.type === 'cruiser' ? 350 : 200);
          fx.trauma(0.45);
        }
      }
    }
    sim.events.length = 0;

    // Update ocean & ship meshes + wakes
    ocean.update(sim.time);
    wakeTimer += dt;
    const emitWake = wakeTimer > 0.14;
    if (emitWake) wakeTimer = 0;

    for (let i = 0; i < sim.ships.length; i++) {
      const s = sim.ships[i];
      const m = shipMeshes.get(s.id);
      if (!m) continue;
      const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
      const modeled = !!m.root.userData.militaryModel;
      const halfLen = modeled ? m.root.userData.militaryLength / 2 : s.type === 'cruiser' ? 28 : s.type === 'destroyer' ? 22 : 15;
      const halfBeam = modeled ? m.root.userData.militaryBeam / 2 : s.type === 'cruiser' ? 6.5 : 5.0;
      const wh = ocean.waveHeight(s.x, s.z, sim.time);
      const whBow = ocean.waveHeight(s.x + sy * halfLen, s.z + cy * halfLen, sim.time);
      const whStern = ocean.waveHeight(s.x - sy * halfLen, s.z - cy * halfLen, sim.time);
      const whPort = ocean.waveHeight(s.x - cy * halfBeam, s.z + sy * halfBeam, sim.time);
      const whStbd = ocean.waveHeight(s.x + cy * halfBeam, s.z - sy * halfBeam, sim.time);
      const pitchWave = Math.atan2(whBow - whStern, halfLen * 2) * 0.72;
      const rollWave = Math.atan2(whPort - whStbd, halfBeam * 2) * 0.65;
      const helmHeel = -s.rudder * Math.min(1, Math.abs(s.speed) / 14) * 0.055;
      const sinkY = s.alive ? 0 : -s.sinkingT * 14;
      const listZ = (s.flooding * 0.0025) + (s.alive ? 0 : s.sinkingT * 0.65);
      m.root.position.set(s.x, wh * 0.58 + sinkY, s.z);
      m.root.rotation.order = 'YXZ';
      m.root.rotation.set(pitchWave, s.yaw, rollWave + helmHeel + listZ);
      m.update(sim.time, { turretYaw: s.turretYaw, rudder: s.rudder });
      if (emitWake && s.alive) {
        if (Math.abs(s.speed) > 2.5) {
          const sc = s.type === 'corvette' ? 0.75 : 1.15;
          // Centerline stern turbulent wash + Kelvin 19.47 deg V-wake diverging twin foam arms
          wakes.emit(s.x - sy * halfLen, s.z - cy * halfLen, s.yaw, sc);
          const bowX = s.x + sy * (halfLen * 0.82), bowZ = s.z + cy * (halfLen * 0.82);
          wakes.emit(bowX - cy * halfBeam, bowZ + sy * halfBeam, s.yaw - KELVIN_WAKE_HALF_ANGLE_RAD, sc * 0.65);
          wakes.emit(bowX + cy * halfBeam, bowZ - sy * halfBeam, s.yaw + KELVIN_WAKE_HALF_ANGLE_RAD, sc * 0.65);
          if (Math.abs(s.speed) > 7.5) {
            fx.spawnBowSpray(bowX, wh * 0.5 + 0.8, bowZ, sy * s.speed * 0.35, cy * s.speed * 0.35, Math.min(1, Math.abs(s.speed) / 16));
          }
        }
        if (s.fire > 12) {
          fx.spawnSmokePlume(s.x, 5.5, s.z, 1.3 + s.fire * 0.015, true);
        }
      }
    }
    wakes.update(dt);

    // Update instanced projectiles
    for (let i = 0; i < MAX_PROJ; i++) {
      if (i < sim.projectiles.length) {
        const p = sim.projectiles[i];
        _obj.position.set(p.x, p.y, p.z);
        _obj.scale.setScalar(p.kind === 'missile' ? 1.4 : p.kind === 'torp' ? 1.2 : 0.9);
        if (emitWake && p.kind === 'missile') fx.spawnContrail(p.x, p.y, p.z, 0, 0.5, 0, 0.9, 0xebeff2, 0.5);
        _obj.updateMatrix();
        pMesh.setMatrixAt(i, _obj.matrix);
      } else {
        pMesh.setMatrixAt(i, _zeroMat);
      }
    }
    pMesh.instanceMatrix.needsUpdate = true;

    fx.update(dt, camera);

    // Camera (Chase or Bridge)
    const p = sim.player;
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const modeled = !!shipMeshes.get(p.id)?.root.userData.militaryModel;
    if (camMode === 'bridge' && modeled) {
      camera.position.set(p.x + sy * 17 + fx.state.shakeX * 0.3, 16.5 + fx.state.shakeY * 0.3, p.z + cy * 17);
      camera.lookAt(p.x + Math.sin(p.yaw + aimYawOffset) * 160, 4 + fx.state.recoilPitch * 20, p.z + Math.cos(p.yaw + aimYawOffset) * 160);
    } else if (camMode === 'bridge') {
      camera.position.set(p.x + sy * 4 + fx.state.shakeX * 0.3, 12.2 + fx.state.shakeY * 0.3, p.z + cy * 4);
      camera.lookAt(p.x + Math.sin(p.yaw + aimYawOffset) * 120, 4 + fx.state.recoilPitch * 20, p.z + Math.cos(p.yaw + aimYawOffset) * 120);
    } else {
      const back = modeled ? 125 : 62, height = modeled ? 52 : 24;
      camera.position.set(p.x - sy * back + fx.state.shakeX, height + fx.state.shakeY, p.z - cy * back);
      camera.lookAt(p.x + sy * 22, 5, p.z + cy * 22);
    }
    camera.rotation.z += fx.state.shakeRoll;

    // Ballistic lead reticle on nearest enemy
    const tgt = nearestEnemy();
    if (tgt && elLead) {
      const tvx = Math.sin(tgt.yaw) * tgt.speed, tvz = Math.cos(tgt.yaw) * tgt.speed;
      const sol = solveBallisticLead(p.x, p.z, tgt.x, tgt.z, tvx, tvz);
      _proj.set(sol.leadX, 5, sol.leadZ).project(camera);
      if (_proj.z < 1) {
        elLead.style.display = 'block';
        elLead.style.left = `${(_proj.x * 0.5 + 0.5) * 100}%`;
        elLead.style.top = `${(-_proj.y * 0.5 + 0.5) * 100}%`;
      } else elLead.style.display = 'none';
    } else if (elLead) elLead.style.display = 'none';

    // HUD text
    const hdg = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360;
    const kts = Math.round(p.speed * 1.94384);
    const foesAlive = sim.ships.filter(s => s.side !== 0 && s.alive).length;
    elTop.textContent = `RNS SOVEREIGN (DDG-07) · HDG ${String(hdg).padStart(3, '0')}° · ${kts} KTS · ${TELEGRAPH[p.telegraph].label} · HOSTILES ${foesAlive}/3 · ${fpsVal} FPS`;
    elLeft.innerHTML = `HULL: <b>${Math.round(p.hull)}/${p.hullMax}</b><br>FIRE: <b style="color:${p.fire > 20 ? '#ff453a' : '#8fd3ff'}">${Math.round(p.fire)}%</b> · FLOOD: <b style="color:${p.flooding > 20 ? '#ffd60a' : '#8fd3ff'}">${Math.round(p.flooding)}%</b><br>ENGINES: <b>${Math.round(p.engineHealth)}%</b><br>REPAIR PARTY [R]: <b>${p.dcActive > 0 ? 'ACTIVE ' + Math.ceil(p.dcActive) + 's' : p.dcCooldown > 0 ? 'CD ' + Math.ceil(p.dcCooldown) + 's' : 'READY'}</b>`;
    elRight.innerHTML = `5" DECK GUN: <b>${p.gunCooldown <= 0 ? 'READY' : p.gunCooldown.toFixed(1) + 's'}</b><br>VLS MISSILES [F]: <b>${p.missileAmmo}</b><br>TORPEDOES [T]: <b>${p.torpAmmo}</b>${tgt ? `<br>LOCK: <b>${tgt.name}</b> (${Math.round(Math.hypot(tgt.x - p.x, tgt.z - p.z))}m · ${tgt.aiState})` : ''}`;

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
    window.removeEventListener('contextmenu', onCtx);
    window.removeEventListener('resize', onResize);
    if (root.parentNode) root.parentNode.removeChild(root);
    G?._leaveCombat?.();
    ocean.dispose(); wakes.dispose(); fx.dispose();
    pGeo.dispose(); pMat.dispose();
    renderer.dispose();
    if (root.parentNode) root.parentNode.removeChild(root);
    const m = G?.career?.s?.military?.you;
    if (m && Array.isArray(m.hist)) {
      m.hist.unshift({ d: G.career.s.day || 1, t: `Commanded RNS Sovereign (DDG-07) at sea: ${fx.state.kills} hostile warships sunk.` });
      if (m.hist.length > 40) m.hist.length = 40;
    }
    opts.onEnd?.({ kills: fx.state.kills, score: fx.state.score, hull: sim.player.hull });
  }

  raf = requestAnimationFrame(frame);
  return {
    ok: true,
    getState: () => ({ sim, fps: fpsVal, drawCalls: renderer.info.render.calls, kills: fx.state.kills }),
    end: cleanup,
  };
}
