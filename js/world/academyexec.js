// JAP-87: the Academy Executive Wings. Each military academy's command building gains a dedicated Executive Wing with three
// separate, signed rooms: the Executive Office (a complete replica of the Capitol desk, with the Capitol desk's own business),
// the Cabinet Room (convenes the cabinet) and the Press Room (takes questions from the press corps).
//  - Military College: north of the Command Building, entered by its own signed doorway in the wing's east wall (the corridor),
//    reached by walking round the Command Building. The Command Building's north wall, its dais and backdrop are left untouched.
//  - Naval Academy: west of the Admiralty Building, outside the campus's west wall, entered by its own signed doorway in the
//    wing's south wall (the corridor), from the open ground west of the campus wall. A covered link runs from the Admiralty's
//    north side through a gateway cut in the west wall only; the Admiralty's north wall, dais and desk are left untouched.
// Nothing existing is moved or removed except the stretch of the low west boundary wall (and its railing and piers) where the
// gateway opens. Built from main.js after the city, before B.finish.
import * as THREE from 'three';
import { signTexture } from './furniture.js';

const ncn = { collide: false, cast: false };
const nc = { cast: false };

// ------------------------------------------------------------------ layout
export const MC_WING = { x0: 666.8, x1: 689.6, z0: -236.8, z1: -199.6, h: 6.2, door: 678.2, corr: -204.2 };
export const MC_ROOMS = {
  exec: { x0: 667.2, x1: 674.0, z0: -236.4, z1: -204.5, door: 670.6 },
  cabinet: { x0: 674.6, x1: 681.8, z0: -236.4, z1: -204.5, door: 678.2 },
  press: { x0: 682.4, x1: 689.2, z0: -236.4, z1: -204.5, door: 685.8 },
};
export const MC_ENTRY_Z = -201.9;
export const NA_ENTRY_X = 769.0;
export const NA_WING = { x0: 744.0, x1: 771.4, z0: -202.0, z1: -166.0, h: 6.0, door: -187.3 };
export const NA_ROOMS = {
  exec: { x0: 744.4, x1: 766.2, z0: -201.6, z1: -190.4, door: -196.0 },
  cabinet: { x0: 744.4, x1: 766.2, z0: -189.8, z1: -178.6, door: -184.2 },
  press: { x0: 744.4, x1: 766.2, z0: -178.0, z1: -166.4, door: -172.2 },
};
export const NA_LINK = { stub: { x0: 778.7, x1: 781.3, z0: -188.9, z1: -184.6 }, run: { x0: 771.0, x1: 781.3, z0: -188.9, z1: -185.7 }, gate: { z: -187.3, w: 2.6 } };
const WALL = { x0: 771.7, x1: 772.3 };

function plane(B, tex, w, h, x, y, z, ry = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.8, side: THREE.DoubleSide, emissive: o.glow ? 0xffffff : 0x000000, emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ? 0.45 : 0 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m); return m;
}
const sign = (lines, o = {}) => signTexture(lines, { w: 1024, h: 200, bg: '#1d2440', fg: '#ecd28e', size: 92, ...o });

// Open a gateway in the Naval Academy's low west boundary wall (wall body, white cap, iron railing and piers),
// rebuilding the long runs as two pieces either side of the opening, and split the wall's collider to match.
function cutBoundaryWall(B, zA, zB) {
  const near = (bb) => bb.min.x > 771.3 && bb.max.x < 772.7 && bb.max.y <= 2.4 && bb.min.y >= -0.1;
  const log = [];
  for (const [mk, sectors] of B.buckets) for (const [, geos] of sectors) {
    for (let i = geos.length - 1; i >= 0; i--) {
      const g = geos[i]; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; if (!bb || !near(bb)) continue;
      const len = bb.max.z - bb.min.z;
      if (len > 100 && bb.min.z < zA && bb.max.z > zB) {
        geos.splice(i, 1);
        B.box(bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, zA, mk, { collide: false });
        B.box(bb.min.x, bb.min.y, zB, bb.max.x, bb.max.y, bb.max.z, mk, { collide: false });
        log.push('split ' + mk);
      } else if (len < 2) {
        const cz = (bb.min.z + bb.max.z) / 2;
        if (cz > zA - 0.4 && cz < zB + 0.4) { geos.splice(i, 1); log.push('pier/post ' + mk); }
      }
    }
  }
  let split = false;
  const run = B.phys.cols.find((c) => c.x0 > 771.3 && c.x1 < 772.7 && c.z1 - c.z0 > 100);
  if (run) { const z1 = run.z1; run.z1 = zA; B.phys.addBox(run.x0, run.y0, zB, run.x1, run.y1, z1, run.tag); split = true; }
  return { log, split };
}

// ------------------------------------------------------------------ furniture
function chair(B, x, y, z, yaw, mat = 'leatherBrown') {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  B.box(x - 0.26, y, z - 0.26, x + 0.26, y + 0.47, z + 0.26, mat, nc);
  // back rest on the side opposite the facing direction
  const bx = x - s * 0.24, bz = z - c * 0.24;
  B.box(bx - 0.26, y + 0.47, bz - 0.05, bx + 0.26, y + 1.02, bz + 0.05, mat, nc);
}
function replicaDesk(B, o) {
  // o: centre of the desk top (x, z), fy floor, axis: 'z' desk long along z (Capitol: long along z), chair on the -x? here
  // The Capitol desk: top 1.6 (x) by 3.2 (z), walnut, two pedestals, modesty panel, brass lamp with blue-white shade at the
  // right hand, silver paperweight, leather armchair behind, two flags behind the chair.
  const { x, z, fy, face } = o;   // face: direction the seated person faces: '+x' or '-x'
  const d = face === '+x' ? 1 : -1;
  const X = (a, b) => d > 0 ? [x + a, x + b] : [x - b, x - a];   // a..b measured from desk centre toward the front
  let [a0, a1] = X(-0.8, 0.8);
  B.box(a0, fy + 0.76, z - 1.6, a1, fy + 0.86, z + 1.6, 'walnut', nc);
  for (const [p0, p1] of [[-1.5, -0.9], [0.9, 1.5]]) { const [q0, q1] = X(-0.7, 0.7); B.box(q0, fy, z + p0, q1, fy + 0.76, z + p1, 'walnut', nc); }
  { const [q0, q1] = X(0.65, 0.7); B.box(q0, fy + 0.1, z - 0.9, q1, fy + 0.76, z + 0.9, 'walnut', nc); }
  B.phys.addBox(a0, fy, z - 1.6, a1, fy + 0.86, z + 1.6, 'desk');
  const T0 = fy + 0.86;
  // lamp at the right hand (as at the Capitol: +z side), silver paperweight at the left
  { const [l0, l1] = X(-0.55, -0.35); B.box(l0, T0, z + 1.05, l1, T0 + 0.02, z + 1.25, 'brass', ncn);
    const [m0, m1] = X(-0.47, -0.43); B.box(m0, T0 + 0.02, z + 1.13, m1, T0 + 0.42, z + 1.17, 'brass', ncn);
    const sh = new THREE.CylinderGeometry(0.06, 0.13, 0.13, 18, 1, true); sh.translate((l0 + l1) / 2 + d * 0.15, T0 + 0.4, z + 1.15); B.addGeo(sh, 'lampGlow', false);
    B.light((l0 + l1) / 2, T0 + 0.3, z + 1.15, 0xe6f0ff, 2.2, 2.6, null);
    const pw = new THREE.SphereGeometry(0.045, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); pw.scale(1, 0.7, 1); const [w0, w1] = X(0.55, 0.55); pw.translate((w0 + w1) / 2, T0, z - 1.3); B.addGeo(pw, 'silver', false); }
  // papers and the acts waiting for signature, and the desk computer
  B.box(Math.min(...X(-0.25, 0.25)), T0, z - 0.35, Math.max(...X(-0.25, 0.25)), T0 + 0.012, z + 0.3, 'paper', ncn);
  B.box(Math.min(...X(-0.2, 0.2)), T0 + 0.012, z + 0.45, Math.max(...X(-0.2, 0.2)), T0 + 0.05, z + 0.85, 'paper', ncn);
  { const [c0, c1] = X(-0.62, -0.56); B.box(c0, T0 + 0.08, z - 1.15, c1, T0 + 0.5, z - 0.55, 'iron', ncn);
    const [s0, s1] = X(-0.5, -0.3); B.box(s0, T0, z - 1.1, s1, T0 + 0.02, z - 0.6, 'iron', ncn); }
  // the leather armchair behind the desk
  const cx = x - d * 1.8;
  B.box(cx - 0.36, fy, z - 0.36, cx + 0.36, fy + 0.48, z + 0.36, 'leatherBrown', nc);
  const bk = cx - d * 0.34; B.box(bk - 0.08, fy + 0.48, z - 0.4, bk + 0.08, fy + 1.25, z + 0.4, 'leatherBrown', nc);
  for (const sz of [-1, 1]) B.box(cx - 0.32, fy + 0.48, z + sz * 0.36 - 0.05, cx + 0.32, fy + 0.68, z + sz * 0.36 + 0.05, 'leatherBrown', nc);
  const seat = B.seat(cx, fy + 0.48, z, d > 0 ? Math.PI / 2 : -Math.PI / 2, o.room, 'desk');
  // two flags behind the chair
  const fx = x - d * 3.3;
  for (const sz of [-1, 1]) { const p = new THREE.CylinderGeometry(0.035, 0.045, 3.2, 8); p.translate(fx, fy + 1.6, z + sz * 2.4); B.addGeo(p, 'brass', false);
    B.box(fx - 0.18, fy, z + sz * 2.4 - 0.18, fx + 0.18, fy + 0.06, z + sz * 2.4 + 0.18, 'brass', nc);
    const fl = new THREE.PlaneGeometry(1.3, 0.85); fl.rotateY(Math.PI / 2); fl.translate(fx, fy + 2.7, z + sz * 2.4 + 0.66); const fm = new THREE.Mesh(fl, new THREE.MeshStandardMaterial({ color: sz < 0 ? 0x1d2c55 : 0x8e1b24, side: THREE.DoubleSide, roughness: 0.9 })); fm.userData.zone = 'out'; B.extra.push(fm); }
  // front spot: in front of the desk
  return { seat, chair: { x: cx, z }, front: { x: x + d * 1.9, z }, top: T0 };
}
function seal(B, x, y, z, face) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshStandardMaterial({ map: signTexture(['\u2605'], { w: 256, h: 256, bg: '#1d2c55', fg: '#e0b45a', size: 180 }), roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = { e: Math.PI / 2, w: -Math.PI / 2, s: 0, n: Math.PI }[face]; m.userData.zone = 'out'; B.extra.push(m);
}

// ------------------------------------------------------------------ Military College wing (north of the Command Building)
function buildCollegeWing(B, out) {
  const W = MC_WING, R = MC_ROOMS, T = 0.4, H = W.h;
  B.box(W.x0, -0.4, W.z0, W.x1, 0.0, W.z1, 'parquetV', { tag: 'floor', cast: false });
  B.box(W.x0, H, W.z0, W.x1, H + 0.3, W.z1, 'ceiling', ncn);
  B.box(W.x0 - 0.4, H + 0.3, W.z0 - 0.4, W.x1 + 0.4, H + 0.9, W.z1 + 0.4, 'roofSlate', nc);
  // outer walls; south wall omitted: it is the Command Building's north wall (left as it is, nothing cut)
  B.wallX(W.x0, W.x1, W.z0 + T / 2, 0, H, T, 'marbleWall');
  B.wallZ(W.z0, W.z1, W.x0 + T / 2, 0, H, T, 'marbleWall');
  // JAP-87 access: the wing's own entrance in its east wall, opening on the corridor (clear of every existing room)
  B.wallZ(W.z0, W.z1, W.x1 - T / 2, 0, H, T, 'marbleWall', [{ at: MC_ENTRY_Z, w: 2.2, h: 3.2 }]);
  // corridor's north wall with a doorway into each room
  B.wallX(W.x0 + T, W.x1 - T, W.corr, 0, H, 0.3, 'plaster', [{ at: R.exec.door, w: 2.0, h: 3.0 }, { at: R.cabinet.door, w: 2.0, h: 3.0 }, { at: R.press.door, w: 2.0, h: 3.0 }]);
  // partitions between the three rooms
  B.wallZ(W.z0 + T, W.corr, 674.3, 0, H, 0.3, 'plaster');
  plane(B, sign(['EXECUTIVE WING', 'ENTRANCE'], { h: 260, size: 80 }), 2.8, 0.7, W.x1 + 0.02, 4.0, MC_ENTRY_Z, Math.PI / 2);
  plane(B, sign(['\u2190  EXECUTIVE OFFICE \u00b7 CABINET ROOM \u00b7 PRESS ROOM'], { bg: '#0f6b2e', fg: '#ffffff', size: 64 }), 4.2, 0.6, W.x1 - T - 0.02, 3.6, MC_ENTRY_Z, -Math.PI / 2);
  B.wallZ(W.z0 + T, W.corr, 682.1, 0, H, 0.3, 'plaster');
  // the inner door from the Commander-in-Chief's Office (its floor stands 0.45 m higher): two steps down into the corridor,
  // and a sign over it each way
  B.stairs('z', -201.2, -199.6, 685.7, 687.5, 0, 0.45, 'marbleWall', 2);
  plane(B, sign(["\u2190 THE COMMANDER-IN-CHIEF'S OFFICE"], { size: 64 }), 2.8, 0.5, 686.6, 3.95, W.z1 - 0.03, Math.PI);
  // runner carpet in the corridor and a sign over the entrance from the office
  B.box(W.x0 + 0.5, 0.0, W.corr + 0.6, W.x1 - 0.5, 0.012, W.z1 - 0.3, 'carpetRed', ncn);
  plane(B, sign(['EXECUTIVE WING', 'EXECUTIVE OFFICE \u00b7 CABINET ROOM \u00b7 PRESS ROOM'], { h: 260, size: 74 }), 4.6, 1.15, W.door, 4.1, W.z1 - 0.02, 0);
  plane(B, sign(['ENTRANCE AND WAY OUT  \u2192'], { bg: '#0f6b2e', fg: '#ffffff', size: 70 }), 3.4, 0.66, W.door + 4.2, 3.6, W.z1 - 0.02, 0);
  for (const [k, label] of [['exec', 'EXECUTIVE OFFICE'], ['cabinet', 'CABINET ROOM'], ['press', 'PRESS ROOM']]) {
    plane(B, sign([label]), 2.6, 0.5, R[k].door, 3.55, W.corr + 0.17, 0);
    plane(B, sign([label]), 2.6, 0.5, R[k].door, 3.55, W.corr - 0.17, Math.PI);
  }
  for (const x of [670.6, 678.2, 685.8]) B.light(x, H - 0.6, (W.corr + W.z1) / 2, 0xffe2b8, 10, 9, null);
  B.room('exec:ae:mc:corr', 'The Executive Wing', "The Military College \u00b7 the Executive Office, the Cabinet Room and the Press Room", W.x0, W.corr, W.x1, W.z1, -1, H, { indoor: true, reverb: 0.45, surface: 'marble', pri: 6 });
  // ---- Executive Office
  { const E = R.exec, cx = (E.x0 + E.x1) / 2, dz = -228.0;
    B.box(E.x0, 0, dz - 3.2, E.x1, 0.012, E.z1 - 0.3, 'carpetRed', ncn);
    const D = replicaDesk(B, { x: cx - 0.4, z: dz, fy: 0, face: '+x', room: 'exec:ae:mc' });
    // shelves and portraits on the west wall behind the flags, sitting area toward the door
    B.box(E.x0, 0, dz - 1.2, E.x0 + 0.5, 2.4, dz + 1.2, 'woodDark', nc);
    for (const zz of [dz - 5.5, dz + 5.5]) { B.box(cx - 1.3, 0, zz - 0.45, cx + 1.3, 0.44, zz + 0.45, 'leatherBrown', nc); B.box(cx - 1.3, 0.44, zz + (zz < dz ? -0.45 : 0.37), cx + 1.3, 0.9, zz + (zz < dz ? -0.37 : 0.45), 'leatherBrown', nc); }
    B.box(cx - 0.8, 0, dz - 0.9, cx + 0.8, 0.46, dz + 0.9, 'walnut', nc);
    seal(B, E.x1 - 0.03, 3.2, dz - 6.5, 'w');
    B.light(cx, H - 0.8, dz, 0xffe0b0, 26, 16, null);
    B.spot({ kind: 'ae:desk:mc', x: D.front.x, y: 0.95, z: dz, r: 2.4, label: 'Sit at the Desk \u00b7 the Executive Office' });
    B.spot({ kind: 'ae:desk:mc', x: D.chair.x, y: 0.9, z: dz - 1.0, r: 1.1, label: 'Sit at the Desk \u00b7 the Executive Office' });
    B.room('exec:ae:mc', 'Executive Office', "The Military College \u00b7 the Executive Wing \u00b7 your desk, as at the Capitol", E.x0, E.z0, E.x1, E.z1, -1, H, { indoor: true, reverb: 0.35, surface: 'wood', pri: 7 });
    out.academyExec.mc.exec = { desk: { x: D.front.x, z: dz }, seat: D.seat };
  }
  // ---- Cabinet Room
  { const C = R.cabinet, cx = (C.x0 + C.x1) / 2, tz = -224.0;
    B.box(cx - 1.0, 0, tz - 5.0, cx + 1.0, 0.8, tz + 5.0, 'woodDark', nc);
    B.box(cx - 1.1, 0.8, tz - 5.1, cx + 1.1, 0.88, tz + 5.1, 'baize', nc);
    B.phys.addBox(cx - 1.1, 0, tz - 5.1, cx + 1.1, 0.88, tz + 5.1, 'table');
    const seats = [];
    for (let i = 0; i < 5; i++) { const z = tz - 4.0 + i * 2.0; for (const side of [-1, 1]) { const x = cx + side * 1.75; chair(B, x, 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 'leather'); seats.push(B.seat(x, 0.47, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 'cabinet:ae:mc', 'cab')); } }
    chair(B, cx, 0, tz - 5.9, Math.PI, 'leatherBrown');
    const head = B.seat(cx, 0.47, tz - 5.9, Math.PI, 'cabinet:ae:mc', 'cabhead');
    // the Sovereign's blotter at the head of the table
    B.box(cx - 0.35, 0.88, tz - 4.9, cx + 0.35, 0.895, tz - 4.3, 'leatherGreen', ncn);
    seal(B, cx, 3.4, C.z0 + 0.03, 's');
    B.light(cx, H - 0.8, tz, 0xffe0b0, 26, 16, null);
    B.spot({ kind: 'ae:cabinet:mc', x: cx, y: 1.0, z: tz - 5.9, r: 2.2, label: 'Convene the cabinet \u00b7 the Cabinet Room' });
    B.spot({ kind: 'ae:cabinet:mc', x: cx + 2.4, y: 1.0, z: tz, r: 1.6, label: 'Convene the cabinet \u00b7 the Cabinet Room' });
    B.room('cabinet:ae:mc', 'Cabinet Room', "The Military College \u00b7 the Executive Wing", C.x0, C.z0, C.x1, C.z1, -1, H, { indoor: true, reverb: 0.4, surface: 'wood', pri: 7 });
    out.academyExec.mc.cabinet = { head, seats, at: { x: cx, z: tz - 5.9 } };
  }
  // ---- Press Room
  { const P = R.press, cx = (P.x0 + P.x1) / 2, pz = P.z0 + 2.2;
    B.box(cx - 2.6, 0, P.z0 + 0.3, cx + 2.6, 0.32, pz + 1.1, 'woodDark', { tag: 'dais' });
    B.box(cx - 0.42, 0.32, pz - 0.3, cx + 0.42, 1.25, pz + 0.3, 'woodDark', nc);
    B.box(cx - 0.5, 1.25, pz - 0.36, cx + 0.5, 1.31, pz + 0.36, 'walnut', nc);
    for (const sx of [-1, 1]) { const m = new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6); m.rotateX(-0.6); m.translate(cx + sx * 0.16, 1.46, pz + 0.12); B.addGeo(m, 'iron', false); const h = new THREE.SphereGeometry(0.035, 8, 6); h.translate(cx + sx * 0.16, 1.6, pz + 0.03); B.addGeo(h, 'iron', false); }
    B.phys.addBox(cx - 0.5, 0.32, pz - 0.36, cx + 0.5, 1.31, pz + 0.36, 'lectern');
    B.box(P.x0 + 0.3, 0.32, P.z0 + 0.02, P.x1 - 0.3, 5.2, P.z0 + 0.08, 'fabricBlue', ncn);
    plane(B, sign(['PRESS ROOM', 'OFFICE OF THE HEAD OF STATE'], { bg: '#1b2440', h: 300 }), 4.2, 1.2, cx, 4.2, P.z0 + 0.1, 0);
    seal(B, cx, 2.6, P.z0 + 0.1, 's');
    const seats = [];
    for (let row = 0; row < 5; row++) for (let k = 0; k < 4; k++) { const x = cx - 2.25 + k * 1.5, z = pz + 3.4 + row * 1.9; if (z > P.z1 - 1.2) continue; chair(B, x, 0, z, Math.PI, 'fabricRed'); seats.push(B.seat(x, 0.47, z, Math.PI, 'press:ae:mc', 'chair')); }
    for (const sx of [-1, 1]) { const x = cx + sx * 2.7, z = P.z1 - 2.4; B.box(x - 0.12, 0, z - 0.12, x + 0.12, 1.35, z + 0.12, 'iron', nc); B.box(x - 0.25, 1.35, z - 0.35, x + 0.25, 1.75, z + 0.2, 'iron', nc); }
    B.light(cx, H - 0.8, pz + 5, 0xfff0d8, 28, 18, null);
    const lec = { x: cx, y: 0.32, z: pz - 0.75, yaw: Math.PI };
    B.spot({ kind: 'ae:press:mc', x: cx, y: 1.3, z: pz + 0.9, r: 1.9, label: 'Take questions at the lectern \u00b7 the Press Room' });
    B.room('press:ae:mc', 'Press Room', "The Military College \u00b7 the Executive Wing \u00b7 briefings on the record", P.x0, P.z0, P.x1, P.z1, -1, H, { indoor: true, reverb: 0.45, surface: 'wood', pri: 7 });
    out.academyExec.mc.press = { lec, seats, pod: { x: cx, z: pz }, back: 's' };
  }
}

// ------------------------------------------------------------------ Naval Academy wing (west of the Admiralty, outside the west wall) + link
function buildNavalWing(B, out) {
  const W = NA_WING, R = NA_ROOMS, L = NA_LINK, T = 0.4, H = W.h, wall = 'ashlar';
  const gA = L.gate.z - L.gate.w / 2, gB = L.gate.z + L.gate.w / 2;
  // link: Admiralty rear door -> north stub -> west run -> gateway through the west wall -> wing corridor
  B.box(L.stub.x0, -0.3, L.stub.z0, L.stub.x1, 0.0, L.stub.z1, 'marble', { tag: 'floor', cast: false });
  B.box(L.run.x0, -0.3, L.run.z0, L.run.x1, 0.0, L.run.z1, 'marble', { tag: 'floor', cast: false });
  B.box(WALL.x0 - 0.1, -0.3, gA, WALL.x1 + 0.1, 0.0, gB, 'marble', { tag: 'floor', cast: false });
  const LH = 3.8;
  // stub side walls
  B.wallZ(L.stub.z0, L.stub.z1, L.stub.x0 + 0.15, 0, LH, 0.3, wall);
  B.wallZ(L.stub.z0, L.stub.z1, L.stub.x1 - 0.15, 0, LH, 0.3, wall);
  // west run: north wall full length; south wall from the stub's west side to the wall
  B.wallX(L.run.x0, L.run.x1, L.run.z0 + 0.15, 0, LH, 0.3, wall);
  B.wallX(L.run.x0, L.stub.x0, L.run.z1 - 0.15, 0, LH, 0.3, wall);
  B.box(L.stub.x0, LH, L.stub.z0, L.stub.x1, LH + 0.25, L.stub.z1, 'roofSlate', nc);
  B.box(L.run.x0, LH, L.run.z0, L.run.x1, LH + 0.25, L.run.z1, 'roofSlate', nc);
  B.light(780.0, LH - 0.5, -187.3, 0xffe2b8, 8, 7, null); B.light(774.5, LH - 0.5, -187.3, 0xffe2b8, 8, 7, null);
  plane(B, sign(['EXECUTIVE WING \u2192', 'EXECUTIVE OFFICE \u00b7 CABINET ROOM \u00b7 PRESS ROOM'], { h: 260, size: 70 }), 2.4, 0.62, 780.0, 3.35, -185.0, Math.PI);
  // gateway: cut the low west wall, its cap, railing and piers across the opening, and split its collider
  out.academyExec.na.cut = cutBoundaryWall(B, gA, gB);
  // gateway piers and lintel
  for (const z of [gA - 0.3, gB + 0.3]) B.box(WALL.x0 - 0.2, 0, z - 0.3, WALL.x1 + 0.2, 3.4, z + 0.3, 'ashlar', nc);
  B.phys.addBox(WALL.x0 - 0.2, 0, gA - 0.6, WALL.x1 + 0.2, 3.4, gA, 'wall');
  B.phys.addBox(WALL.x0 - 0.2, 0, gB, WALL.x1 + 0.2, 3.4, gB + 0.6, 'wall');
  B.box(WALL.x0 - 0.25, 3.0, gA, WALL.x1 + 0.25, 3.6, gB, 'ashlar', nc);
  plane(B, sign(['EXECUTIVE WING'], { size: 110 }), 2.2, 0.42, WALL.x0 - 0.27, 3.3, L.gate.z, -Math.PI / 2);
  B.room('exec:ae:na:link', 'The Executive Wing Link', "The Naval Academy \u00b7 to the Executive Office, the Cabinet Room and the Press Room", L.run.x0, L.run.z0, L.stub.x1, L.stub.z1, -1, LH, { indoor: true, reverb: 0.4, surface: 'marble', pri: 6 });

  // wing shell
  B.box(W.x0, -0.4, W.z0, W.x1, 0.0, W.z1, 'woodFloor', { tag: 'floor', cast: false });
  B.box(W.x0, H, W.z0, W.x1, H + 0.3, W.z1, 'ceiling', ncn);
  B.box(W.x0 - 0.4, H + 0.3, W.z0 - 0.4, W.x1 + 0.4, H + 0.9, W.z1 + 0.4, 'roofSlate', nc);
  B.wallX(W.x0, W.x1, W.z0 + T / 2, 0, H, T, wall);
  // JAP-87 access: the wing's own entrance in its south wall, opening on the east corridor, from the ground west of the campus wall
  B.wallX(W.x0, W.x1, W.z1 - T / 2, 0, H, T, wall, [{ at: NA_ENTRY_X, w: 2.2, h: 3.2 }]);
  B.wallZ(W.z0, W.z1, W.x0 + T / 2, 0, H, T, wall);
  B.wallZ(W.z0, W.z1, W.x1 - T / 2, 0, H, T, wall, [{ at: W.door, w: 2.6, h: 3.2 }]);
  // east corridor x 766.5..771.0, its west wall with three doorways
  B.wallZ(W.z0 + T, W.z1 - T, 766.5, 0, H, 0.3, 'plaster', [{ at: R.exec.door, w: 2.0, h: 3.0 }, { at: R.cabinet.door, w: 2.0, h: 3.0 }, { at: R.press.door, w: 2.0, h: 3.0 }]);
  B.wallX(W.x0 + T, 766.5, -190.1, 0, H, 0.3, 'plaster');
  B.wallX(W.x0 + T, 766.5, -178.3, 0, H, 0.3, 'plaster');
  B.box(766.8, 0, W.z0 + 0.5, 770.9, 0.012, W.z1 - 0.5, 'carpetBlue', ncn);
  plane(B, sign(['EXECUTIVE WING', 'THE NAVAL ACADEMY'], { h: 260, size: 80 }), 3.6, 0.9, W.x1 - 0.02, 4.0, W.door, -Math.PI / 2);
  for (const [k, label] of [['exec', 'EXECUTIVE OFFICE'], ['cabinet', 'CABINET ROOM'], ['press', 'PRESS ROOM']]) {
    plane(B, sign([label]), 2.6, 0.5, 766.67, 3.55, R[k].door, Math.PI / 2);
    plane(B, sign([label]), 2.6, 0.5, 766.33, 3.55, R[k].door, -Math.PI / 2);
  }
  for (const z of [-196, -187.3, -172]) B.light(768.8, H - 0.6, z, 0xffe2b8, 10, 9, null);
  plane(B, sign(['EXECUTIVE WING', 'ENTRANCE'], { h: 260, size: 80 }), 2.8, 0.7, NA_ENTRY_X, 4.0, W.z1 + 0.02, 0);
  plane(B, sign(['EXECUTIVE OFFICE \u00b7 CABINET ROOM \u00b7 PRESS ROOM'], { bg: '#0f6b2e', fg: '#ffffff', size: 64 }), 4.2, 0.6, NA_ENTRY_X, 3.6, W.z1 - T - 0.02, Math.PI);
  B.light(NA_ENTRY_X, 3.6, W.z1 + 0.8, 0xffe2b8, 6, 6, null);
  B.room('exec:ae:na:corr', 'The Executive Wing', "The Naval Academy \u00b7 the Executive Office, the Cabinet Room and the Press Room", 766.6, W.z0, W.x1, W.z1, -1, H, { indoor: true, reverb: 0.45, surface: 'wood', pri: 6 });

  // ---- Executive Office (north)
  { const E = R.exec, cz = (E.z0 + E.z1) / 2, dx = 749.6;
    B.box(E.x0 + 0.2, 0, cz - 3.4, dx + 3.6, 0.012, cz + 3.4, 'carpetBlue', ncn);
    const D = replicaDesk(B, { x: dx, z: cz, fy: 0, face: '+x', room: 'exec:ae:na' });
    B.box(E.x0, 0, cz - 1.2, E.x0 + 0.5, 2.4, cz + 1.2, 'walnut', nc);
    for (const xx of [dx + 6.5, dx + 10.5]) { B.box(xx - 1.2, 0, cz - 3.6, xx + 1.2, 0.44, cz - 2.7, 'leatherBrown', nc); B.box(xx - 1.2, 0, cz + 2.7, xx + 1.2, 0.44, cz + 3.6, 'leatherBrown', nc); }
    seal(B, dx, 3.6, E.z0 + 0.03, 's');
    B.light(dx + 3, H - 0.8, cz, 0xffe0b0, 26, 16, null);
    B.spot({ kind: 'ae:desk:na', x: D.front.x, y: 0.95, z: cz, r: 2.4, label: 'Sit at the Desk \u00b7 the Executive Office' });
    B.spot({ kind: 'ae:desk:na', x: D.chair.x, y: 0.9, z: cz - 1.0, r: 1.1, label: 'Sit at the Desk \u00b7 the Executive Office' });
    B.room('exec:ae:na', 'Executive Office', "The Naval Academy \u00b7 the Executive Wing \u00b7 your desk, as at the Capitol", E.x0, E.z0, E.x1, E.z1, -1, H, { indoor: true, reverb: 0.35, surface: 'wood', pri: 7 });
    out.academyExec.na.exec = { ...(out.academyExec.na.exec || {}), desk: { x: D.front.x, z: cz }, seat: D.seat };
  }
  // ---- Cabinet Room (middle)
  { const C = R.cabinet, cz = (C.z0 + C.z1) / 2, tx = 755.0;
    B.box(tx - 5.0, 0, cz - 1.0, tx + 5.0, 0.8, cz + 1.0, 'woodDark', nc);
    B.box(tx - 5.1, 0.8, cz - 1.1, tx + 5.1, 0.88, cz + 1.1, 'baize', nc);
    B.phys.addBox(tx - 5.1, 0, cz - 1.1, tx + 5.1, 0.88, cz + 1.1, 'table');
    const seats = [];
    for (let i = 0; i < 5; i++) { const x = tx - 4.0 + i * 2.0; for (const side of [-1, 1]) { const z = cz + side * 1.75; chair(B, x, 0, z, side < 0 ? 0 : Math.PI, 'leather'); seats.push(B.seat(x, 0.47, z, side < 0 ? 0 : Math.PI, 'cabinet:ae:na', 'cab')); } }
    chair(B, tx - 5.9, 0, cz, Math.PI / 2, 'leatherBrown');
    const head = B.seat(tx - 5.9, 0.47, cz, Math.PI / 2, 'cabinet:ae:na', 'cabhead');
    B.box(tx - 4.9, 0.88, cz - 0.35, tx - 4.3, 0.895, cz + 0.35, 'leatherGreen', ncn);
    seal(B, C.x0 + 0.03, 3.4, cz, 'e');
    B.light(tx, H - 0.8, cz, 0xffe0b0, 26, 16, null);
    B.spot({ kind: 'ae:cabinet:na', x: tx - 5.9, y: 1.0, z: cz, r: 2.2, label: 'Convene the cabinet \u00b7 the Cabinet Room' });
    B.spot({ kind: 'ae:cabinet:na', x: tx, y: 1.0, z: cz + 2.6, r: 1.5, label: 'Convene the cabinet \u00b7 the Cabinet Room' });
    B.room('cabinet:ae:na', 'Cabinet Room', "The Naval Academy \u00b7 the Executive Wing", C.x0, C.z0, C.x1, C.z1, -1, H, { indoor: true, reverb: 0.4, surface: 'wood', pri: 7 });
    out.academyExec.na.cabinet = { head, seats, at: { x: tx - 5.9, z: cz } };
  }
  // ---- Press Room (south)
  { const P = R.press, cz = (P.z0 + P.z1) / 2, px = P.x0 + 2.4;
    B.box(P.x0 + 0.3, 0, cz - 3.0, px + 1.2, 0.32, cz + 3.0, 'woodDark', { tag: 'dais' });
    B.box(px - 0.3, 0.32, cz - 0.42, px + 0.3, 1.25, cz + 0.42, 'woodDark', nc);
    B.box(px - 0.36, 1.25, cz - 0.5, px + 0.36, 1.31, cz + 0.5, 'walnut', nc);
    for (const sz of [-1, 1]) { const m = new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6); m.rotateZ(0.6); m.translate(px + 0.12, 1.46, cz + sz * 0.16); B.addGeo(m, 'iron', false); const h = new THREE.SphereGeometry(0.035, 8, 6); h.translate(px + 0.03, 1.6, cz + sz * 0.16); B.addGeo(h, 'iron', false); }
    B.phys.addBox(px - 0.36, 0.32, cz - 0.5, px + 0.36, 1.31, cz + 0.5, 'lectern');
    B.box(P.x0 + 0.02, 0.32, cz - 3.4, P.x0 + 0.08, 5.2, cz + 3.4, 'fabricBlue', ncn);
    plane(B, sign(['PRESS ROOM', 'OFFICE OF THE HEAD OF STATE'], { bg: '#14213d', h: 300 }), 4.2, 1.2, P.x0 + 0.1, 4.2, cz, Math.PI / 2);
    seal(B, P.x0 + 0.1, 2.6, cz, 'e');
    const seats = [];
    for (let row = 0; row < 4; row++) for (let k = 0; k < 5; k++) { const x = px + 3.2 + row * 1.9, z = cz - 3.2 + k * 1.6; if (x > P.x1 - 1.2) continue; chair(B, x, 0, z, -Math.PI / 2, 'fabricRed'); seats.push(B.seat(x, 0.47, z, -Math.PI / 2, 'press:ae:na', 'chair')); }
    for (const sz of [-1, 1]) { const x = P.x1 - 2.0, z = cz + sz * 4.6; B.box(x - 0.12, 0, z - 0.12, x + 0.12, 1.35, z + 0.12, 'iron', nc); B.box(x - 0.35, 1.35, z - 0.25, x + 0.2, 1.75, z + 0.25, 'iron', nc); }
    B.light(px + 5, H - 0.8, cz, 0xfff0d8, 28, 18, null);
    const lec = { x: px - 0.75, y: 0.32, z: cz, yaw: -Math.PI / 2 };
    B.spot({ kind: 'ae:press:na', x: px + 0.9, y: 1.3, z: cz, r: 1.9, label: 'Take questions at the lectern \u00b7 the Press Room' });
    B.room('press:ae:na', 'Press Room', "The Naval Academy \u00b7 the Executive Wing \u00b7 briefings on the record", P.x0, P.z0, P.x1, P.z1, -1, H, { indoor: true, reverb: 0.45, surface: 'wood', pri: 7 });
    out.academyExec.na.press = { lec, seats, pod: { x: px, z: cz }, back: 'w' };
  }
}

export function buildAcademyExec(B, out) {
  out.academyExec = { mc: {}, na: {} };
  try { buildCollegeWing(B, out); } catch (e) { console.warn('academy exec wing (Military College)', e); }
  try { buildNavalWing(B, out); } catch (e) { console.warn('academy exec wing (Naval Academy)', e); }
  return out.academyExec;
}
