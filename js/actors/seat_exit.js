// Leaving a chair: rise first (forward lean + push off armrests), then step clear forward or sideways
// based on open space — never stepping backward through the chair's backrest or into neighboring chairs.
const _cols = [];
const valid = s => !!s && Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z);
const floorOf = s => s.foot ?? s.y - 0.46;

function inside(p, s, margin = 0.42) {
  if (!p || !valid(s)) return false;
  const yaw = Number.isFinite(s.yaw) ? s.yaw : 0;
  const dx = p.x - s.x, dz = p.z - s.z;
  return Math.abs(p.y - floorOf(s)) < 1 &&
    Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < margin &&
    Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < margin;
}

function exitPoint(n, s, approach) {
  const ap = approach(s), yaw = Number.isFinite(s.yaw) ? s.yaw : 0, y = floorOf(s);
  const at = (side, fwd) => ({
    x: s.x + Math.cos(yaw) * side + Math.sin(yaw) * fwd,
    y,
    z: s.z - Math.sin(yaw) * side + Math.cos(yaw) * fwd
  });
  // Strictly forward or sideways-forward candidates — NEVER negative fwd (which passes through the backrest).
  const isDesk = s.kind === 'desk' || s.kind === 'cab' || s.kind === 'lecture';
  const candidates = isDesk
    ? [at(0.68, 0.24), at(-0.68, 0.24), at(0.72, 0.06), at(-0.72, 0.06), at(0, 0.68)]
    : [at(0, s.kind === 'sofa' ? 0.76 : 0.68), at(0.68, 0.26), at(-0.68, 0.26), at(0.72, 0.06), at(-0.72, 0.06)];

  let best = candidates[0], bestScore = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    let score = i * 1.2;
    try {
      const ph = n.cast?.phys;
      if (ph?.query) {
        ph.query(Math.min(s.x, c.x) - 0.18, Math.min(s.z, c.z) - 0.18, Math.max(s.x, c.x) + 0.18, Math.max(s.z, c.z) + 0.18, _cols);
        for (const col of _cols) {
          if (col.tag === 'chairs' || col.tag === 'floor' || col.tag === 'ground' || col.tag === 'walk' || col.tag === 'road') continue;
          if (col.y1 <= y + 0.18 || col.y0 >= y + 1.5) continue;
          const contains = (x, z, r) => col.t === 1
            ? Math.hypot(x - col.cx, z - col.cz) < col.r + r
            : x > col.x0 - r && x < col.x1 + r && z > col.z0 - r && z < col.z1 + r;
          // Ignore the citizen's own chair collider, never desks/walls/other furniture
          if (contains(s.x, s.z, 0) && (col.tag === 'chair' || col.tag === 'seat' || col.tag === 'furniture')) continue;
          for (const u of [0.35, 0.65, 1.0]) {
            const x = s.x + (c.x - s.x) * u, z = s.z + (c.z - s.z) * u;
            if (contains(x, z, 0.14)) { score += u === 1 ? 14 : 10; break; }
          }
        }
      }
      // Avoid neighboring chairs in the room
      const seats = n.cast?.B?.seats;
      if (seats) {
        for (let j = 0; j < seats.length; j++) {
          const os = seats[j];
          if (!os || os === s || Math.abs(floorOf(os) - y) > 1) continue;
          if (Math.hypot(os.x - c.x, os.z - c.z) < 0.52) score += 11;
        }
      }
      // Avoid other citizens and their seats
      const list = n.cast?.list;
      if (list) for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (o === n || o.state === 'gone' || !o.pos) continue;
        if (Math.abs(o.pos.y - y) < 1 && Math.hypot(o.pos.x - c.x, o.pos.z - c.z) < 0.48) score += 6;
        if (o.seat && o.seat !== s && inside(c, o.seat, 0.42)) score += 12;
      }
    } catch { /* keep the established exit direction if collision data is unavailable */ }
    if (score < bestScore) { bestScore = score; best = c; }
    if (i === 0 && score === 0) break;
  }
  return { ap, target: best };
}

function begin(n, s, approach) {
  if (!valid(s) || !n.pos || Math.abs(n.pos.y - floorOf(s)) > 1.2 || Math.hypot(n.pos.x - s.x, n.pos.z - s.z) > 1.2) return;
  const e = exitPoint(n, s, approach);
  const age = Number(n.rig?.look?.age ?? 0);
  const individual = Math.random();
  n._seatExit = {
    seat: s, ap: e.ap, target: e.target, t: 0,
    rise: 0.44 + individual * 0.16 + (Number.isFinite(age) ? Math.max(0, age - 0.6) * 0.22 : 0),
    speed: 0.90 + individual * 0.25
  };
}

export function seatPlaced(n, prior, s, approach) {
  n._seatMemo = null;
  n._seatExit = null;
  if (n.ctx) n.ctx.seatRise = 0;
  if (n.state === 'sit' && n.seat) n._seatMemo = n.seat;
  else if (n.state !== 'gone') {
    const old = prior || s;
    if (old && inside(n.pos, old)) begin(n, old, approach);
  }
}

// Returns true while this frame is spent rising or stepping clear.
export function seatTick(n, dt, approach, occupied) {
  const ctx = n.ctx;
  if (n.state === 'gone') { n._seatMemo = null; n._seatExit = null; ctx.seatRise = 0; return false; }

  // Office staff are first placed at their desk chairs before their first schedule tick.
  if (!n._seatChecked) {
    n._seatChecked = true;
    const s = n.cs?.seat;
    if (!n.seat && n.state === 'idle' && valid(s) && inside(n.pos, s)) {
      let g = null;
      try {
        const minute = n.cast?.C?.minute;
        if (Number.isFinite(minute)) g = n.cast.goalFor(n, minute);
      } catch {}
      if (g?.type === 'seat' && g.seat === s && !occupied(s, n, n.cast)) {
        n.goal = g; n.goalKey = g.key; n.seat = s; s.taken = n; n.state = 'sit';
        n.pos.set(s.x, floorOf(s), s.z); n.yaw = s.yaw;
        if (n.anim) n.anim.sit = 1;
      } else begin(n, s, approach);
    }
  }

  if (n.state === 'sit' && valid(n.seat)) {
    n._seatMemo = n.seat;
    n._seatExit = null;
    ctx.seatRise = 0;
    return false;
  }

  if (n._seatMemo) {
    const s = n._seatMemo; n._seatMemo = null;
    begin(n, s, approach);
  }
  // A released or rejected seat must never leave a citizen in the 'sit' state without a chair.
  if (n.state === 'sit' && !n.seat) n.state = 'idle';

  const e = n._seatExit;
  if (!e) { ctx.seatRise = 0; return false; }
  // Another system may have teleported this citizen away.
  if (!n.pos || Math.abs(n.pos.y - floorOf(e.seat)) > 1.5 || Math.hypot(n.pos.x - e.seat.x, n.pos.z - e.seat.z) > 1.6) {
    n._seatExit = null; ctx.seatRise = 0; return false;
  }
  if (n.state !== 'walk' && n.state !== 'idle' && n.state !== 'drill') { n._seatExit = null; ctx.seatRise = 0; return false; }

  const h = Math.max(0, Number.isFinite(dt) ? dt : 0);
  e.t += h;
  ctx.sit = 0;
  // Phase 1: visibly rise first (forward lean + hands pushing armrests) before stepping out
  if (e.t < e.rise) {
    ctx.seatTop = e.seat.y;
    ctx.seatRise = Math.min(1, Math.max(0.01, e.t / Math.max(0.05, e.rise)));
    n.vel.set(0, 0, 0);
    if (n.rig) n.rig.mesh.rotation.y = n.yaw;
    return true;
  }
  ctx.seatRise = 0;
  ctx.seatTop = null;

  // Phase 2: step cleanly forward or sideways into open space
  const t = e.target, dx = t.x - n.pos.x, dz = t.z - n.pos.z, d = Math.hypot(dx, dz);
  const step = e.speed * h;
  if (d <= Math.max(step, 0.025)) {
    n.pos.set(t.x, t.y, t.z);
    n.vel.set(0, 0, 0);
    const p = n.path?.[n.pi];
    if (p && Math.abs(p.x - e.ap.x) < 0.002 && Math.abs(p.z - e.ap.z) < 0.002 && n.pi < n.path.length - 1) n.pi++;
    n.segFrom = { x: t.x, y: t.y, z: t.z };
    n.stuck = 0; n.lastD = 0;
    n._seatExit = null;
    n.where?.();
  } else if (h > 0) {
    n.pos.x += dx / d * step;
    n.pos.z += dz / d * step;
    n.pos.y += (t.y - n.pos.y) * Math.min(1, h * 10);
    n.vel.set(dx / d * e.speed, 0, dz / d * e.speed);
    // Gently turn toward the step-out direction while clearing the chair
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - n.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    n.yaw += diff * Math.min(1, h * 6);
  }
  if (n.rig) n.rig.mesh.rotation.y = n.yaw;
  return true;
}
