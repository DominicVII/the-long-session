// Leaving a chair: rise, step clear, then resume the route chosen by the citizen's own schedule.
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
  const first = s.kind === 'sofa' ? at(0, .75) : at(0, -.62);
  const candidates = [first, at(.68, -.12), at(-.68, -.12), at(0, .72)];
  let best = candidates[0], bestScore = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    let score = i * 1.5;
    try {
      const ph = n.cast?.phys;
      if (ph?.query) {
        // Check the whole short step, not only its end. Some rooms use one large
        // collider for an entire block of chairs; that block must not trap its occupants.
        ph.query(Math.min(s.x, c.x) - .15, Math.min(s.z, c.z) - .15, Math.max(s.x, c.x) + .15, Math.max(s.z, c.z) + .15, _cols);
        for (const col of _cols) {
          if (col.tag === 'chairs' || col.tag === 'floor' || col.tag === 'ground' || col.tag === 'walk' || col.tag === 'road') continue;
          if (col.y1 <= y + .18 || col.y0 >= y + 1.5) continue;
          const contains = (x, z, r) => col.t === 1
            ? Math.hypot(x - col.cx, z - col.cz) < col.r + r
            : x > col.x0 - r && x < col.x1 + r && z > col.z0 - r && z < col.z1 + r;
          if (contains(s.x, s.z, 0) && (col.tag === 'chair' || col.tag === 'seat' || col.tag === 'furniture')) continue;
          for (const u of [.5, 1]) {
            const x = s.x + (c.x - s.x) * u, z = s.z + (c.z - s.z) * u;
            if (contains(x, z, .12)) { score += u === 1 ? 12 : 8; break; }
          }
        }
      }
      const list = n.cast?.list;
      if (list) for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (o === n || o.state === 'gone' || !o.pos) continue;
        if (Math.abs(o.pos.y - y) < 1 && Math.hypot(o.pos.x - c.x, o.pos.z - c.z) < .45) score += 5;
        if (o.seat && o.seat !== s && inside(c, o.seat, .36)) score += 10;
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
    rise: .22 + individual * .16 + (Number.isFinite(age) ? Math.max(0, age - .6) * .2 : 0),
    speed: .85 + individual * .3
  };
}

export function seatPlaced(n, prior, s, approach) {
  n._seatMemo = null;
  n._seatExit = null;
  if (n.state === 'sit' && n.seat) n._seatMemo = n.seat;
  else if (n.state !== 'gone') {
    const old = prior || s;
    if (old && inside(n.pos, old)) begin(n, old, approach);
  }
}

// Returns true while this frame is spent rising or stepping clear.
export function seatTick(n, dt, approach, occupied) {
  const ctx = n.ctx;
  if (n.state === 'gone') { n._seatMemo = null; n._seatExit = null; return false; }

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
    return false;
  }

  if (n._seatMemo) {
    const s = n._seatMemo; n._seatMemo = null;
    begin(n, s, approach);
  }
  // A released or rejected seat must never leave a citizen in the 'sit' state without a chair.
  if (n.state === 'sit' && !n.seat) n.state = 'idle';

  const e = n._seatExit;
  if (!e) return false;
  // Another system may have teleported this citizen away.
  if (!n.pos || Math.abs(n.pos.y - floorOf(e.seat)) > 1.5 || Math.hypot(n.pos.x - e.seat.x, n.pos.z - e.seat.z) > 1.6) {
    n._seatExit = null; return false;
  }
  if (n.state !== 'walk' && n.state !== 'idle' && n.state !== 'drill') { n._seatExit = null; return false; }

  const h = Math.max(0, Number.isFinite(dt) ? dt : 0);
  e.t += h;
  ctx.sit = 0; ctx.seatTop = null;
  if (e.t < e.rise || (n.shown && n.onScreen && n.anim && n.anim.sit > .55 && e.t < e.rise + .35)) {
    n.vel.set(0, 0, 0);
    return true;
  }

  const t = e.target, dx = t.x - n.pos.x, dz = t.z - n.pos.z, d = Math.hypot(dx, dz);
  const step = e.speed * h;
  if (d <= Math.max(step, .025)) {
    n.pos.set(t.x, t.y, t.z);
    n.vel.set(0, 0, 0);
    const p = n.path?.[n.pi];
    if (p && Math.abs(p.x - e.ap.x) < .002 && Math.abs(p.z - e.ap.z) < .002 && n.pi < n.path.length - 1) n.pi++;
    n.segFrom = { x: t.x, y: t.y, z: t.z };
    n.stuck = 0; n.lastD = 0;
    n._seatExit = null;
    n.where?.();
  } else if (h > 0) {
    n.pos.x += dx / d * step;
    n.pos.z += dz / d * step;
    n.pos.y += (t.y - n.pos.y) * Math.min(1, h * 10);
    n.vel.set(dx / d * e.speed, 0, dz / d * e.speed);
  }
  if (n.rig) n.rig.mesh.rotation.y = n.yaw;
  return true;
}
