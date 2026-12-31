// AAA Infantry Fighting Depth — Cover (snap-to-cover & peek) and non-scripted state-driven Squad Tactics
// (suppression, flanking, bounding overwatch). Pure-JS deterministic simulation core (no Math.random),
// hooks cleanly into js/ui/fieldplay.js and is fully testable in Node ESM.
import { createRng } from './combatfx.js';

export const SQUAD_STATES = ['ADVANCE', 'SUPPRESS', 'FLANK', 'BOUND_OVERWATCH', 'TAKE_COVER', 'PINNED'];

// ---- Player Cover & Peek System ----
export function createCoverState() {
  return {
    inCover: false,
    coverNormalX: 0,
    coverNormalZ: 1,
    coverX: 0,
    coverZ: 0,
    coverKind: '',       // 'berm' | 'trench' | 'sandbag' | 'wall'
    peeking: 0,          // -1 = peek left, 0 = tucked in cover, +1 = peek right, 2 = peek over top
    peekAmount: 0,       // smooth 0..1 lean interpolation
    snapCooldown: 0,
  };
}

// Find nearest valid cover point within maxDist metres
export function findNearestCover(px, pz, coverNodes, maxDist = 4.2) {
  let best = null, bestD2 = maxDist * maxDist;
  for (let i = 0; i < coverNodes.length; i++) {
    const c = coverNodes[i];
    const dx = c.x - px, dz = c.z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; best = c; }
  }
  return best;
}

// Snap player into or out of cover
export function toggleSnapCover(cov, px, pz, coverNodes, maxDist = 4.2) {
  if (cov.inCover) {
    cov.inCover = false;
    cov.peeking = 0;
    cov.coverKind = '';
    return { snapped: false, reason: 'left_cover' };
  }
  const node = findNearestCover(px, pz, coverNodes, maxDist);
  if (!node) return { snapped: false, reason: 'no_cover_nearby' };
  cov.inCover = true;
  cov.coverX = node.x;
  cov.coverZ = node.z;
  cov.coverNormalX = node.nx ?? 0;
  cov.coverNormalZ = node.nz ?? 1;
  cov.coverKind = node.kind || 'berm';
  cov.peeking = 0;
  return { snapped: true, node };
}

// Incoming hit exposure multiplier: tucked in cover = 0.22 (78% protection), peeking = 0.58, open = 1.0
export function coverExposureFactor(cov, crouch = false, prone = false) {
  if (cov.inCover) {
    return cov.peeking === 0 ? 0.22 : 0.58;
  }
  if (prone) return 0.45;
  if (crouch) return 0.72;
  return 1.0;
}

export function stepCoverPeek(cov, peekDir, dt) {
  const target = cov.inCover && peekDir !== 0 ? 1 : 0;
  cov.peeking = cov.inCover ? peekDir : 0;
  const rate = Math.min(1, dt * 10);
  cov.peekAmount += (target - cov.peekAmount) * rate;
  if (cov.snapCooldown > 0) cov.snapCooldown = Math.max(0, cov.snapCooldown - dt);
}

// ---- Non-Scripted State-Driven Squad Tactics AI ----
// Each fireteam evaluates suppression, distance to threat, buddy-team bounding state, and cover availability.
export function createSquadSim(seed = 8842, coverNodes = []) {
  return {
    rng: createRng(seed),
    time: 0,
    coverNodes,
    teams: [],
  };
}

export function addFireteam(sim, opts) {
  const team = {
    id: opts.id,
    side: opts.side,           // 0 = friendly, 1 = enemy
    x: opts.x || 0,
    z: opts.z || 0,
    vx: 0,
    vz: 0,
    hp: opts.hp ?? 100,
    maxHp: opts.hp ?? 100,
    suppression: 0,            // 0..100 (high suppression pins the team & forces cover)
    state: 'ADVANCE',
    buddyId: opts.buddyId || null,
    flankDir: opts.flankDir ?? (sim.rng() < 0.5 ? -1 : 1),
    stateTimer: 0,
    fireRateMult: 1.0,
    speed: opts.speed ?? 4.6,
    inCover: false,
  };
  sim.teams.push(team);
  return team;
}

export function applySuppression(team, amount) {
  team.suppression = Math.min(100, Math.max(0, team.suppression + amount));
}

export function stepSquadTactics(sim, dt) {
  const cdt = Math.min(0.1, Math.max(0, dt));
  sim.time += cdt;

  for (let i = 0; i < sim.teams.length; i++) {
    const t = sim.teams[i];
    if (t.hp <= 0) { t.vx = 0; t.vz = 0; continue; }

    // Natural suppression decay (faster in cover)
    t.suppression = Math.max(0, t.suppression - (t.inCover ? 16 : 9) * cdt);
    t.stateTimer = Math.max(0, t.stateTimer - cdt);

    // Locate nearest living enemy fireteam
    let target = null, bestD = Infinity;
    for (let j = 0; j < sim.teams.length; j++) {
      const o = sim.teams[j];
      if (o.side === t.side || o.hp <= 0) continue;
      const d = Math.hypot(o.x - t.x, o.z - t.z);
      if (d < bestD) { bestD = d; target = o; }
    }
    if (!target) { t.vx = 0; t.vz = 0; continue; }

    const dx = target.x - t.x, dz = target.z - t.z;
    const dist = Math.max(0.001, bestD);
    const nx = dx / dist, nz = dz / dist;

    // Look up buddy fireteam for bounding overwatch coordination
    const buddy = t.buddyId ? sim.teams.find(b => b.id === t.buddyId && b.hp > 0) : null;

    // ---- State Transitions (utility / state-driven, never scripted) ----
    if (t.suppression >= 75) {
      t.state = 'PINNED';
    } else if (t.suppression >= 42 && !t.inCover) {
      t.state = 'TAKE_COVER';
    } else if (t.stateTimer <= 0) {
      if (buddy && buddy.state === 'SUPPRESS' && dist > 28) {
        // Buddy is laying down base of fire -> bound forward or flank!
        t.state = dist < 95 ? 'FLANK' : 'BOUND_OVERWATCH';
        t.stateTimer = 3.5 + sim.rng() * 2.5;
      } else if (buddy && (buddy.state === 'BOUND_OVERWATCH' || buddy.state === 'FLANK')) {
        // Cover buddy's movement with suppressing fire
        t.state = 'SUPPRESS';
        t.stateTimer = 3.0 + sim.rng() * 2.0;
      } else if (dist > 110) {
        t.state = 'ADVANCE';
        t.stateTimer = 2.5;
      } else if (dist > 45) {
        t.state = sim.rng() < 0.45 ? 'FLANK' : 'SUPPRESS';
        t.stateTimer = 3.0 + sim.rng() * 2.0;
      } else {
        t.state = 'SUPPRESS';
        t.stateTimer = 2.5;
      }
    }

    // ---- Steering & Actions per State ----
    t.fireRateMult = 1.0;
    t.inCover = false;
    let moveX = 0, moveZ = 0, spd = t.speed;

    if (t.state === 'PINNED') {
      t.fireRateMult = 0.2;
      const cov = findNearestCover(t.x, t.z, sim.coverNodes, 16);
      if (cov) {
        const cd = Math.hypot(cov.x - t.x, cov.z - t.z);
        if (cd < 1.8) { t.inCover = true; }
        else { moveX = (cov.x - t.x) / cd; moveZ = (cov.z - t.z) / cd; spd = t.speed * 1.1; }
      }
    } else if (t.state === 'TAKE_COVER') {
      t.fireRateMult = 0.55;
      const cov = findNearestCover(t.x, t.z, sim.coverNodes, 24);
      if (cov) {
        const cd = Math.hypot(cov.x - t.x, cov.z - t.z);
        if (cd < 1.8) { t.inCover = true; t.state = 'SUPPRESS'; t.stateTimer = 3.0; }
        else { moveX = (cov.x - t.x) / cd; moveZ = (cov.z - t.z) / cd; spd = t.speed * 1.15; }
      } else {
        // No cover node nearby: drop & suppress
        t.state = 'SUPPRESS';
      }
    } else if (t.state === 'SUPPRESS') {
      t.fireRateMult = 1.65; // heavy base-of-fire volume
      const cov = findNearestCover(t.x, t.z, sim.coverNodes, 3.0);
      if (cov) t.inCover = true;
      // Deliver suppression pressure onto target
      if (dist < 180) applySuppression(target, 14 * cdt);
    } else if (t.state === 'FLANK') {
      // Perpendicular vector + slight closure to envelop enemy flank
      const px = -nz * t.flankDir, pz = nx * t.flankDir;
      moveX = px * 0.82 + nx * 0.35;
      moveZ = pz * 0.82 + nz * 0.35;
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml; moveZ /= ml;
      spd = t.speed * 1.12;
      t.fireRateMult = 0.8;
    } else if (t.state === 'BOUND_OVERWATCH') {
      // Fast aggressive bound forward while buddy suppresses
      moveX = nx; moveZ = nz;
      spd = t.speed * 1.25;
      t.fireRateMult = 0.5;
    } else { // ADVANCE
      moveX = nx; moveZ = nz;
      spd = t.speed * 0.9;
    }

    t.vx = moveX * spd;
    t.vz = moveZ * spd;
    t.x += t.vx * cdt;
    t.z += t.vz * cdt;
  }
}
