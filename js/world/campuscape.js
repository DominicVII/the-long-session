// JAP-94: Academy / school campus architectural and horizon overhaul.
//  1. Connecting wings: walkable, architecturally matching gallery wings that join the Military College's Hall to the
//     Command Building (Dominic's building), the Hall to the Chapel, the Chapel and the Command Building to the barracks,
//     and at the Naval Academy the academic hall to the Admiralty Building and the Admiralty to the Commodore's Hall, so
//     each campus reads and walks as one continuous complex. Wings are exterior covered galleries: they never cut the
//     existing buildings' walls, and they stand clear of the JAP-87 Executive Wings (Military College x 666.8-689.6,
//     z -236.8..-199.6; Naval Academy x 744.0-771.4, z -202.0..-166.0 and its link at z -188.9..-184.6).
//  2. The assault course: already open-air obstacles on a loop of beaten earth; here it becomes a full open training
//     ground - graded dirt-and-turf field, post-and-rail perimeter with open gates, timber observation stand, flagpole,
//     low-crawl wire frames, sand-pit trench, extra hurdle lane, rope climb and log balance stations. No buildings.
//  3. Campus grounds: stone-paved walks, hedgerows, benches and lamp posts on the bare lawns.
//  4. The world's horizon: one seamless procedural terrain skirt (fBm + ridged multifractal) outside the playable
//     rectangle, rising from the flat outer fields into rolling valleys, forested foothills and layered mountain ranges,
//     with slope/elevation vertex colours and distance-driven aerial perspective. One mesh, one draw call, no collision.
import * as THREE from 'three';
import { G as FURN } from './furniture.js';

const nc = { collide: false }, ncn = { collide: false, cast: false };

// ------------------------------------------------------------------ connecting wings
// A covered gallery. axis 'x': the wing runs along x from a0 to a1, centred on c across it (z); axis 'z': runs along z, centred on c (x).
// style 'brick' (Military College: red brick, stone dressings, slate roof) or 'stone' (Naval Academy: white stone, slate roof).
function gallery(B, axis, a0, a1, c, w, style, o = {}) {
  const wall = style === 'brick' ? 'brick' : 'ashlar', trim = style === 'brick' ? 'ashlar' : 'white';
  const H = o.h ?? 4.3, t = 0.36, hw = w / 2;
  const P = (u0, v0, u1, v1) => axis === 'x' ? [u0, c + v0, u1, c + v1] : [c + v0, u0, c + v1, u1];   // (along, across) -> (x0,z0,x1,z1)
  const box = (u0, v0, u1, v1, y0, y1, m, op) => { const [x0, z0, x1, z1] = P(u0, v0, u1, v1); B.box(x0, y0, z0, x1, y1, z1, m, op); };
  // walkable paved floor
  box(a0, -hw, a1, hw, -0.25, 0.05, style === 'brick' ? 'pavers' : 'ashlar', { tag: 'floor', cast: false });
  const sideOpen = o.sideOpen || [];   // pass-through openings in the long walls: [{ at, w }]
  for (const s of [-1, 1]) {
    const v0 = s < 0 ? -hw : hw - t, v1 = s < 0 ? -hw + t : hw;
    // wall with side pass-throughs
    const cuts = sideOpen.map((d) => ({ at: d.at, w: d.w })).sort((p, q) => p.at - q.at);
    let cur = a0;
    for (const d of cuts) { const p = d.at - d.w / 2, q = d.at + d.w / 2; if (p > cur) box(cur, v0, p, v1, 0, H, wall); if (0 + 3.0 < H) box(p, v0, q, v1, 3.0, H, wall); box(p, v0, q, v1, 2.95, 3.12, trim, ncn); cur = q; }
    if (cur < a1) box(cur, a0 === cur && false ? v0 : v0, a1, v1, 0, H, wall);
    // plinth, sill band, cornice
    box(a0, s < 0 ? -hw - 0.06 : hw - t, a1, s < 0 ? -hw + t : hw + 0.06, 0, 0.55, trim, nc);
    box(a0, s < 0 ? -hw - 0.08 : hw - t, a1, s < 0 ? -hw + t : hw + 0.08, H - 0.32, H, trim, ncn);
    // tall windows along the wall (skip where a side opening is)
    const out = s < 0 ? -hw - 0.03 : hw + 0.03, inn = s < 0 ? -hw : hw;
    for (let u = a0 + 1.6; u < a1 - 1.0; u += 2.6) {
      if (cuts.some((d) => Math.abs(d.at - u) < d.w / 2 + 0.9)) continue;
      const wz0 = Math.min(inn, out), wz1 = Math.max(inn, out);
      box(u - 0.62, wz0, u + 0.62, wz1, 1.05, 3.05, 'window', ncn);
      box(u - 0.76, wz0, u + 0.76, wz1, 3.05, 3.25, trim, ncn);
      box(u - 0.72, wz0, u + 0.72, wz1, 0.93, 1.05, trim, ncn);
      box(u - 0.03, wz0, u + 0.03, wz1, 1.05, 3.05, 'white', ncn);
    }
  }
  // slate roof, shallow double pitch, with end gable caps
  const rw = hw + 0.35, rh = o.rh ?? 1.15;
  for (const s of [-1, 1]) {
    const L = a1 - a0 + 0.5, S = Math.hypot(rw, rh) + 0.1;
    // the slab runs along the gallery and slopes across it, whichever way the gallery points
    const g = axis === 'x' ? new THREE.BoxGeometry(L, 0.16, S) : new THREE.BoxGeometry(S, 0.16, L);
    const ang = Math.atan2(rh, rw);
    if (axis === 'x') { g.rotateX(s * ang); g.translate((a0 + a1) / 2, H + rh / 2, c + s * rw / 2); }
    else { g.rotateZ(-s * ang); g.translate(c + s * rw / 2, H + rh / 2, (a0 + a1) / 2); }
    B.addGeo(g, 'roofSlate', true);
  }
  box(a0 - 0.25, -0.12, a1 + 0.25, 0.12, H + rh - 0.08, H + rh + 0.1, trim, ncn);   // ridge
  for (const e of [a0 - 0.1, a1 + 0.1]) {   // gable ends (triangular brick/stone tympanum above the open passage)
    const sh = new THREE.Shape([new THREE.Vector2(-rw + 0.3, 0), new THREE.Vector2(rw - 0.3, 0), new THREE.Vector2(0, rh - 0.05)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false });
    if (axis === 'x') { g.rotateY(Math.PI / 2); g.translate(e - 0.15 + (e < (a0 + a1) / 2 ? 0.3 : 0), H, c); }
    else g.translate(c, H, e - 0.15 + (e < (a0 + a1) / 2 ? 0.3 : 0));
    B.addGeo(g, wall, true);
  }
}

export function buildConnectingWings(B) {
  // ---------------- Military College
  // Hall (east face x 651) <-> Command Building south wing (west face x 655.2): the Sovereign's wing to the Hall
  gallery(B, 'x', 650.8, 655.4, -153.1, 16.0, 'brick', { h: 4.6 });
  // Hall (west face x 579) <-> Chapel (east face x 563)
  gallery(B, 'x', 562.8, 579.2, -155.6, 11.0, 'brick');
  // Chapel (south tower face z -143) <-> west barracks (north face z -134)
  gallery(B, 'z', -143.2, -133.8, 557.0, 7.0, 'brick', { sideOpen: [{ at: -138.5, w: 4.2 }] });
  // Command Building south wing (south face z -144.2) <-> east barracks (north face z -134)
  gallery(B, 'z', -144.4, -133.8, 672.5, 9.0, 'brick', { sideOpen: [{ at: -139.1, w: 4.6 }] });
  // ---------------- Naval Academy (white stone)
  // Admiralty Building (east face x 786.6) <-> academic hall (west face x 790)
  gallery(B, 'x', 786.4, 790.2, -171.0, 14.0, 'stone', { h: 4.6 });
  // Admiralty (south face z -156.0) <-> Commodore's Hall (north face z -150)
  gallery(B, 'z', -156.2, -149.8, 780.0, 7.0, 'stone', { sideOpen: [{ at: -151.3, w: 2.6 }] });   // open both sides at the lawn end: the Commodore's Hall closes the far end
}

// ------------------------------------------------------------------ open outdoor assault course
function postRailFence(B, x0, z0, x1, z1, gaps = []) {
  const inGap = (x, z) => gaps.some((g) => x > g[0] && x < g[2] && z > g[1] && z < g[3]);
  const post = (x, z) => { if (!inGap(x, z)) { B.box(x - 0.09, 0, z - 0.09, x + 0.09, 1.35, z + 0.09, 'woodDark', nc); B.phys.addBox(x - 0.1, 0, z - 0.1, x + 0.1, 1.35, z + 0.1, 'fence'); } };
  const railX = (xa, xb, z, y) => { if (!inGap((xa + xb) / 2, z)) B.box(xa, y, z - 0.035, xb, y + 0.11, z + 0.035, 'wood', ncn); };
  const railZ = (za, zb, x, y) => { if (!inGap(x, (za + zb) / 2)) B.box(x - 0.035, y, za, x + 0.035, y + 0.11, zb, 'wood', ncn); };
  for (let x = x0; x <= x1 + 0.01; x += 2.5) { post(x, z0); post(x, z1); if (x + 2.5 <= x1 + 0.01) for (const y of [0.55, 1.08]) { railX(x, x + 2.5, z0, y); railX(x, x + 2.5, z1, y); } }
  for (let z = z0; z <= z1 + 0.01; z += 2.5) { post(x0, z); post(x1, z); if (z + 2.5 <= z1 + 0.01) for (const y of [0.55, 1.08]) { railZ(z, z + 2.5, x0, y); railZ(z, z + 2.5, x1, y); } }
  // invisible rails so the fence is solid between posts
  for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1]]) if (!gaps.length) B.phys.addBox(a, 0, b - 0.06, c, 1.2, d + 0.06, 'fence');
}

export function buildAssaultGround(B, out) {
  const Cc = { x0: 565, x1: 665, z0: -234, z1: -178 };
  const F = { x0: 562.5, x1: 665.6, z0: -236.2, z1: -175.6 };   // fenced training ground, clear of the Command Building (x >= 666.8) and JAP-87 wing
  // graded training surface inside the loop of beaten earth: packed earth lanes on worn turf
  B.box(Cc.x0 + 4, -0.02, Cc.z0 + 4, Cc.x1 - 4, 0.028, Cc.z1 - 4, 'soil', { tag: 'walk', cast: false });
  B.box(F.x0, -0.02, F.z0, F.x1, 0.018, Cc.z0, 'soil', { tag: 'walk', cast: false });
  B.box(F.x0, -0.02, Cc.z1, F.x1, 0.018, F.z1, 'soil', { tag: 'walk', cast: false });
  // perimeter post-and-rail fence, open at the south-west gate (from the Hall side) and the east gate
  // a gate in every side, so the ground can be entered from wherever you come at it: the south-west gate from the
  // Hall, the middle of the south side, the back (north) side, the west side and the east gate by the Command Building
  const W = 6, xm = (F.x0 + F.x1) / 2, zm = -203;
  const gx = { s: [[F.x0 + 9, F.x0 + 15], [xm - W / 2, xm + W / 2]], n: [[xm - W / 2, xm + W / 2]] }, gz = { w: [[zm - W / 2, zm + W / 2]], e: [[-206, -200]] };
  const gaps = [...gx.s.map(([a, b]) => [a, F.z1 - 0.5, b, F.z1 + 0.5]), ...gx.n.map(([a, b]) => [a, F.z0 - 0.5, b, F.z0 + 0.5]),
    ...gz.w.map(([a, b]) => [F.x0 - 0.5, a, F.x0 + 0.5, b]), ...gz.e.map(([a, b]) => [F.x1 - 0.5, a, F.x1 + 0.5, b])];
  postRailFence(B, F.x0, F.z0, F.x1, F.z1, gaps);
  // the solid line of the fence, broken at each gate
  const runs = (lo, hi, gs) => { const out = []; let at = lo; for (const [a, b] of gs.slice().sort((p, q) => p[0] - q[0])) { if (a > at) out.push([at, a]); at = Math.max(at, b); } if (at < hi) out.push([at, hi]); return out; };
  for (const [a, b] of runs(F.x0, F.x1, gx.n)) B.phys.addBox(a, 0, F.z0 - 0.1, b, 1.2, F.z0 + 0.1, 'fence');
  for (const [a, b] of runs(F.x0, F.x1, gx.s)) B.phys.addBox(a, 0, F.z1 - 0.1, b, 1.2, F.z1 + 0.1, 'fence');
  for (const [a, b] of runs(F.z0, F.z1, gz.w)) B.phys.addBox(F.x0 - 0.1, 0, a, F.x0 + 0.1, 1.2, b, 'fence');
  for (const [a, b] of runs(F.z0, F.z1, gz.e)) B.phys.addBox(F.x1 - 0.1, 0, a, F.x1 + 0.1, 1.2, b, 'fence');
  // gate posts at every opening
  for (const [a, b] of gx.s) for (const x of [a, b]) B.box(x - 0.16, 0, F.z1 - 0.16, x + 0.16, 2.3, F.z1 + 0.16, 'woodDark', nc);
  for (const [a, b] of gx.n) for (const x of [a, b]) B.box(x - 0.16, 0, F.z0 - 0.16, x + 0.16, 2.3, F.z0 + 0.16, 'woodDark', nc);
  for (const [a, b] of gz.w) for (const z of [a, b]) B.box(F.x0 - 0.16, 0, z - 0.16, F.x0 + 0.16, 2.3, z + 0.16, 'woodDark', nc);

  // timber observation stand on the south edge: three tiered benches on posts, open underneath
  { const x0 = 590, x1 = 604, z1 = F.z0 + 0.6;
    for (let k = 0; k < 3; k++) { const z = z1 + k * 0.9, y = 0.45 + k * 0.45;
      B.box(x0, y - 0.08, z, x1, y, z + 0.8, 'wood', { tag: 'floor' });
      for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) B.box(x - 0.07, 0, z + 0.3, x + 0.07, y - 0.08, z + 0.44, 'woodDark', nc); }
    B.phys.addBox(x0, 0, z1, x1, 0.45, z1 + 2.7, 'stand');
  }
  // flagpole at the start corner
  { const x = 568.5, z = -177.4; B.box(x - 0.35, 0, z - 0.35, x + 0.35, 0.3, z + 0.35, 'ashlar', nc);
    const p = new THREE.CylinderGeometry(0.06, 0.1, 11, 10); p.translate(x, 5.8, z); B.addGeo(p, 'white', true); B.phys.addCyl(x, z, 0.2, 0, 11, 'pole');
    (out.flags = out.flags || []).push({ x, z, h: 11, w: 3.0, kind: 'nation' }); }

  // interior stations (inside the loop, clear of the running lanes)
  // low-crawl wire frames: timber posts with sagging wire strands
  for (const zc of [-196, -200.5]) { const x0 = 578, x1 = 590;
    for (let x = x0; x <= x1; x += 3) for (const dz of [-1.3, 1.3]) B.box(x - 0.06, 0, zc + dz - 0.06, x + 0.06, 0.62, zc + dz + 0.06, 'woodDark', nc);
    for (const dz of [-1.3, -0.43, 0.43, 1.3]) B.box(x0, 0.56, zc + dz - 0.012, x1, 0.585, zc + dz + 0.012, 'iron', ncn);
    for (let x = x0; x <= x1; x += 1.0) B.box(x - 0.012, 0.56, zc - 1.3, x + 0.012, 0.585, zc + 1.3, 'iron', ncn);
  }
  // sand-pit trench with timber revetment
  { const x0 = 596, x1 = 608, z0 = -203, z1 = -195;
    B.box(x0, 0.0, z0, x1, 0.04, z1, 'gravel', ncn);
    for (const [a, b, c, d] of [[x0 - 0.15, z0 - 0.15, x1 + 0.15, z0], [x0 - 0.15, z1, x1 + 0.15, z1 + 0.15], [x0 - 0.15, z0, x0, z1], [x1, z0, x1 + 0.15, z1]]) B.box(a, 0, b, c, 0.22, d, 'wood', nc);
  }
  // scaling wall (timber, with rope) in the middle
  { const x = 614, z0 = -204, z1 = -194;
    B.box(x - 0.15, 0, z0, x + 0.15, 3.2, z1, 'wood');
    for (const z of [z0, z1 - 0.25]) { B.box(x - 0.9, 0, z, x - 0.7, 3.6, z + 0.25, 'bark', nc); B.box(x + 0.7, 0, z, x + 0.9, 3.6, z + 0.25, 'bark', nc); }
    for (let z = z0 + 1; z < z1; z += 1.6) { B.box(x - 0.2, 0.4, z, x - 0.15, 3.0, z + 0.05, 'burlap', ncn); B.box(x + 0.15, 0.4, z + 0.6, x + 0.2, 3.0, z + 0.65, 'burlap', ncn); }
    for (let y = 0.5; y < 3.1; y += 0.55) B.box(x - 0.17, y, z0, x - 0.15, y + 0.07, z1, 'woodDark', ncn);
  }
  // rope climb frame: two tall posts, crossbeam, hanging ropes
  { const x0 = 622, x1 = 628, z = -199;
    for (const x of [x0, x1]) B.box(x - 0.12, 0, z - 0.12, x + 0.12, 4.6, z + 0.12, 'bark', nc);
    B.box(x0, 4.4, z - 0.12, x1, 4.62, z + 0.12, 'bark', nc);
    for (let x = x0 + 1; x < x1; x += 1.2) B.box(x - 0.025, 0.3, z - 0.025, x + 0.025, 4.4, z + 0.025, 'burlap', ncn);
  }
  // log balance station
  { const z = -207, x0 = 620, x1 = 632; const g = new THREE.CylinderGeometry(0.2, 0.2, x1 - x0, 10); g.rotateZ(Math.PI / 2); g.translate((x0 + x1) / 2, 0.75, z); B.addGeo(g, 'bark', true);
    for (const x of [x0 + 0.6, x1 - 0.6]) B.box(x - 0.12, 0, z - 0.3, x + 0.12, 0.6, z + 0.3, 'woodDark', nc);
    B.phys.addBox(x0, 0, z - 0.25, x1, 0.95, z + 0.25, 'beam'); }
  // extra hurdle lane
  for (let x = 636; x <= 652; x += 4) { for (const dz of [-1.2, 1.2]) B.box(x - 0.05, 0, -207 + dz - 0.05, x + 0.05, 0.95, -207 + dz + 0.05, 'white', nc);
    B.box(x - 0.04, 0.78, -208.2, x + 0.04, 0.9, -205.8, 'white', nc); B.phys.addBox(x - 0.06, 0, -208.2, x + 0.06, 0.9, -205.8, 'hurdle'); }
  // monkey-bar / cargo-net tower frame at the east interior
  { const x0 = 640, x1 = 652, z = -197;
    for (const x of [x0, x1]) for (const dz of [-1.4, 1.4]) B.box(x - 0.1, 0, z + dz - 0.1, x + 0.1, 3.0, z + dz + 0.1, 'bark', nc);
    for (const dz of [-1.4, 1.4]) B.box(x0, 2.85, z + dz - 0.08, x1, 3.0, z + dz + 0.08, 'bark', nc);
    for (let x = x0 + 0.5; x < x1; x += 0.5) B.box(x - 0.025, 2.86, z - 1.4, x + 0.025, 2.92, z + 1.4, 'iron', ncn);
  }
}

// ------------------------------------------------------------------ campus grounds
export function buildCampusGrounds(B, lamp) {
  const walk = (x0, z0, x1, z1) => B.box(x0, 0.0, z0, x1, 0.035, z1, 'pavers', { tag: 'walk', cast: false });
  const hedge = (x0, z0, x1, z1) => B.box(x0, 0, z0, x1, 0.7, z1, 'hedge', nc);
  const bench = (x, z, ry) => B.instance('bench', FURN.bench, 'woodDark', x, 0, z, ry);
  // Military College: walks behind the Hall to the assault ground gate, and round the east and west lawns
  walk(570.0, -176.0, 572.6, -162.0);          // from the Hall's west rear toward the course
  walk(571.5, -176.0, 616.0, -173.6);
  walk(540.5, -176.0, 549.0, -136.0);          // west lawn behind the chapel
  walk(540.5, -137.0, 549.0, -134.5);
  for (const [x0, z0, x1, z1] of [[541.0, -200, 541.6, -180], [541.0, -228, 541.6, -206]]) hedge(x0, z0, x1, z1);
  hedge(688.0, -134.0, 690.6, -110.0); hedge(688.0, -104.0, 690.6, -82.0);
  bench(543.0, -160, Math.PI / 2); bench(543.0, -150, Math.PI / 2);
  if (lamp) { lamp(543.0, -170); lamp(543.0, -140); lamp(573.5, -170); }
  // Naval Academy: walks along the north lawn behind the hall and round the basin side
  walk(790.0, -188.6, 852.0, -186.2);
  walk(774.0, -228.0, 776.4, -206.0);
  hedge(773.0, -150.0, 773.6, -120.0);
  bench(800, -187.4, 0); bench(844, -187.4, 0);
  if (lamp) { lamp(800, -186.8); lamp(844, -186.8); }
}

// ------------------------------------------------------------------ world horizon terrain
function hash(ix, iz) { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vn(x, z) { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz; }
function fbm(x, z, oct = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * vn(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.01 - 9.7; a *= 0.5; } return s / n; }
function ridged(x, z, oct = 5) { let s = 0, a = 0.5, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(vn(x, z) * 2 - 1); v *= v; v *= w; w = Math.min(1, v * 2.2); s += a * v; n += a; x = x * 2.07 + 5.3; z = z * 2.05 + 11.9; a *= 0.5; } return s / n; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// playable rectangle of flat ground
const PB = { x0: -300, x1: 1400, z0: -300, z1: 300 };
function outsideDist(x, z) { const dx = Math.max(PB.x0 - x, 0, x - PB.x1), dz = Math.max(PB.z0 - z, 0, z - PB.z1); return Math.hypot(dx, dz); }

export function terrainHeight(x, z) {
  const d = outsideDist(x, z);
  const inside = x > PB.x0 && x < PB.x1 && z > PB.z0 && z < PB.z1;
  if (inside) return -1.2;
  const roll = fbm(x / 420, z / 420, 5), roll2 = fbm(x / 150 + 3.1, z / 150 - 7.7, 4), det = fbm(x / 48, z / 48, 3);
  const mtnN = ridged(x / 900 + 2.0, z / 900, 6), mtnS = ridged(x / 760 - 4.0, z / 760, 6);
  // foothills start a little way out; the great ranges rise further away, higher to the north and west (Catskills / Hudson Valley)
  const foot = sstep(25, 330, d), far = sstep(380, 1250, d);
  let h = foot * (2 + roll * 26 + roll2 * 9 + det * 2.2);
  const northness = sstep(0, 900, -z + 100) * 0.6 + 0.55, westness = sstep(600, -600, x) * 0.35 + 0.8;
  h += far * (mtnN * 150 * northness * westness + mtnS * 70 + roll * 30);
  // river valley: the Esopus runs north-south at x 1080..1112; its valley continues beyond the map, with bluffs either side
  const rv = Math.abs(x - 1096);
  if (rv < 260 && (z < PB.z0 || z > PB.z1)) { const bank = sstep(18, 200, rv); h = h * (0.25 + 0.75 * bank) + bank * 0; }
  // blend down to the flat outer fields at the boundary
  h *= sstep(0, 60, d);
  // The northern shelf: the Air Force Academy (z -432..-340), its stadium and Republic Airfield (z -560..-452) stand
  // on level ground north of the playable rectangle. The foothills used to rise straight out of the z -300 boundary
  // (5-15 m over the airfield), and the flat outer field planes are hidden, so from the ground the camera sat under
  // the terrain skirt: its underside is culled and the sky below the horizon showed through as a pale, water-like
  // sheet outside the fence. Keep the shelf flat at field level and let the hills start beyond it.
  const shelf = (1 - sstep(-640, -780, z)) * sstep(-300, -320, z) * sstep(440, 520, x) * (1 - sstep(990, 1060, x));
  h *= 1 - shelf;
  // gentle meadow undulation on the shelf so it does not read as a bare slab (a few tens of cm, fading at the boundary)
  const meadow = shelf * sstep(0, 40, d) * ((fbm(x / 70 + 11, z / 70 + 5, 3) - 0.5) * 0.22 + (fbm(x / 23 - 3, z / 23 + 8, 2) - 0.5) * 0.06);
  return -0.015 + h + meadow - shelf * 0.16;   // shelf sits just under the airfield grass (top -0.01) and the academy lawn
}

export function buildHorizon(scene, quality = 'high') {
  const X0 = -2500, X1 = 3600, Z0 = -2500, Z1 = 2500;
  const S = quality === 'low' ? 32 : quality === 'medium' ? 24 : 16;
  const nx = Math.round((X1 - X0) / S) + 1, nz = Math.round((Z1 - Z0) / S) + 1;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S, k = j * nx + i;
    const inside = x > PB.x0 - S && x < PB.x1 + S && z > PB.z0 - S && z < PB.z1 + S;
    const h = inside && x > PB.x0 && x < PB.x1 && z > PB.z0 && z < PB.z1 ? -1.2 : terrainHeight(x, z);
    H[k] = h; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    const cx = X0 + (i + 0.5) * S, cz = Z0 + (j + 0.5) * S;
    if (cx > PB.x0 && cx < PB.x1 && cz > PB.z0 && cz < PB.z1) continue;       // nothing under the playable map
    if (cx > 1074 && cx < 1118 && (cz < PB.z0 || cz > PB.z1)) continue;       // the river runs on to the horizon
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal;
  const meadow = new THREE.Color(0.30, 0.40, 0.19), field = new THREE.Color(0.40, 0.40, 0.21), wood = new THREE.Color(0.12, 0.23, 0.11), wood2 = new THREE.Color(0.19, 0.29, 0.13);
  const rock = new THREE.Color(0.40, 0.39, 0.37), peak = new THREE.Color(0.56, 0.58, 0.60), haze = new THREE.Color(0.60, 0.66, 0.74), sand = new THREE.Color(0.50, 0.46, 0.34);
  const tmp = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = pos[k * 3], z = pos[k * 3 + 2], h = H[k];
    const slope = 1 - Math.abs(nor.getY(k));
    const d = outsideDist(x, z);
    const patch = fbm(x / 90 + 9, z / 90 - 4, 3);
    tmp.copy(meadow).lerp(field, sstep(0.35, 0.65, patch));
    const forest = sstep(6, 30, h) * sstep(0.3, 0.6, fbm(x / 210 - 2, z / 210 + 6, 3) + 0.15);
    tmp.lerp(patch > 0.5 ? wood : wood2, Math.min(1, forest + sstep(0.25, 0.5, slope) * 0.4));
    tmp.lerp(rock, sstep(0.38, 0.62, slope));
    tmp.lerp(rock, sstep(70, 120, h) * 0.7);
    tmp.lerp(peak, sstep(135, 190, h));
    if (Math.abs(x - 1096) < 60 && (z < PB.z0 || z > PB.z1)) tmp.lerp(sand, 0.35);
    // aerial perspective: distant ranges soften into misty blue-grey
    tmp.lerp(haze, sstep(500, 2100, d) * 0.72 + sstep(120, 200, h) * 0.12);
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'jap94-horizon'; mesh.receiveShadow = false; mesh.castShadow = false; mesh.userData.zone = 'out';
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  scene.add(mesh);
  return { mesh, verts: nx * nz, tris: idx.length / 3 };
}

export function buildCampusOverhaul(B, out) {
  const lamp = (x, z) => { B.instance('lampPost', FURN.lampPost, 'iron', x, 0, z, 0); B.instance('lampHead', FURN.lampHead, 'lampGlow', x, 0, z, 0, 1, 1, 1, false); };
  try { buildConnectingWings(B); } catch (e) { console.warn('jap94 wings', e); }
  try { buildAssaultGround(B, out); } catch (e) { console.warn('jap94 assault', e); }
  try { buildCampusGrounds(B, lamp); } catch (e) { console.warn('jap94 grounds', e); }
  // Visible turf on the northern shelf around the Air Force Academy and Republic Airfield. The terrain skirt there
  // is drawn with the dry olive field vertex colour, which at eye level reads as a pale khaki sheet; the same grass
  // material the airfield uses gives real turf. It sits above the skirt (top -0.035) and just under the airfield
  // grass (top -0.01), and its collider keeps the player from falling through the land outside the fence.
  try {
    B.box(524, -0.3, -640, 986, -0.035, -300, 'grass', { tag: 'ground', collide: true, cast: false });
  } catch (e) { console.warn('northern shelf ground', e); }
}
