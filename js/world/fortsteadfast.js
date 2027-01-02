// Fort Steadfast: the Army's post in the south field across the River Road from the Military College, home of the
// 1st River Division and the tabbed commands the academies' graduates compete for (game/commands.js). A wire fence
// round the post, the main gate with its guard house and barrier, the parade ground with the colours and a reviewing
// stand, the Post Headquarters with its duty board, a barracks block for each command with its name over the door,
// the motor pool with its lorries, the rifle range against the berm, a water tower, and the post chapel.
// Who is actually posted here, and who is on the post today, is game/garrison.js.
import * as THREE from 'three';
import { signTexture } from './furniture.js';
import { UNITS, BASE_NAME } from '../game/commands.js';
import { el } from '../util.js';
import { registerMilitaryStatic } from './military_models.js';

export const FORT = {
  x0: 380, x1: 560, z0: 40, z1: 210, gx: 470,
  parade: { x0: 432, x1: 508, z0: 62, z1: 108 },
  hq: { x0: 446, x1: 494, z0: 124, z1: 140 },
  motor: { x0: 392, x1: 436, z0: 176, z1: 202 },
  range: { x0: 478, x1: 552, z0: 172, z1: 204 },
};
export const fortClear = (x, z) => (x > FORT.x0 - 6 && x < FORT.x1 + 6 && z > FORT.z0 - 6 && z < FORT.z1 + 6) || (x > FORT.gx - 9 && x < FORT.gx + 9 && z > 6 && z < FORT.z0 + 2);
// the barracks blocks, one to a command, either side of the Headquarters
export const BLOCKS = [
  { k: 'ranger', x0: 392, x1: 428, z0: 118, z1: 130 }, { k: 'sf', x0: 392, x1: 428, z0: 140, z1: 152 }, { k: 'airborne', x0: 392, x1: 428, z0: 160, z1: 170 },
  { k: 'sapper', x0: 512, x1: 548, z0: 118, z1: 130 }, { k: 'marine', x0: 512, x1: 548, z0: 140, z1: 152 }, { k: 'raider', x0: 512, x1: 548, z0: 160, z1: 170 },
  { k: 'line_army', x0: 446, x1: 494, z0: 150, z1: 162 },
];
const nc = { collide: false }, ncn = { collide: false, cast: false };

function sign(B, lines, x, y, z, ry, w, h, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(lines, { w: 1024, h: Math.max(128, Math.round(1024 * h / w)), bg: o.bg || '#1f2a1c', fg: o.fg || '#e8dcb0', size: o.size || 64, font: o.font || 'Georgia, serif' }), roughness: 0.5 }));
  m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m); return m;
}
// a two-storey block in brick under a slate roof, windows in rows, its door on the north face (toward the parade)
function block(B, r, h, name, sub, mat = 'brick') {
  const { x0, x1, z0, z1 } = r, cx = (x0 + x1) / 2;
  B.box(x0, 0, z0, x1, h, z1, mat);
  B.box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.35, z1 + 0.3, 'concrete', nc);
  { const g = new THREE.BoxGeometry(x1 - x0 + 0.8, 0.4, z1 - z0 + 0.8); g.translate(cx, h + 0.55, (z0 + z1) / 2); B.addGeo(g, 'roofSlate', true); }
  // windows in rows, never in the doorway: on the north face a ground-floor window that would meet the door is left out,
  // and every window gets a stone sill and lintel
  const doorHalf = 0.9 + 0.2;
  for (let k = 0; k < 2; k++) { const y0 = 0.9 + k * (h / 2); for (let x = x0 + 1.6; x < x1 - 1.2; x += 2.6) for (const z of [z0 - 0.03, z1 + 0.03]) {
    const north = z < z0; if (north && y0 < 2.4 && Math.abs(x - cx) < doorHalf + 0.55) continue;
    B.box(x - 0.55, y0, z - 0.02, x + 0.55, y0 + 1.5, z + 0.02, 'window', ncn);
    const zo = north ? -1 : 1;
    B.box(x - 0.66, y0 - 0.1, z + zo * 0.05 - 0.05, x + 0.66, y0, z + zo * 0.05 + 0.05, 'concrete', ncn);
    B.box(x - 0.64, y0 + 1.5, z + zo * 0.04 - 0.04, x + 0.64, y0 + 1.62, z + zo * 0.04 + 0.04, 'concrete', ncn);
  } }
  // side walls: a window or two on each end wall
  for (const x of [x0 - 0.03, x1 + 0.03]) for (let k = 0; k < 2; k++) { const y0 = 0.9 + k * (h / 2); const zc = (z0 + z1) / 2; for (const dz of [-2.2, 2.2]) B.box(x - 0.02, y0, zc + dz - 0.5, x + 0.02, y0 + 1.5, zc + dz + 0.5, 'window', ncn); }
  // a stone base course and corner pilasters
  B.box(x0 - 0.08, 0, z0 - 0.08, x1 + 0.08, 0.55, z1 + 0.08, 'concrete', ncn);
  for (const x of [x0, x1]) for (const z of [z0, z1]) B.box(x - 0.22, 0, z - 0.22, x + 0.22, h, z + 0.22, 'concrete', ncn);
  // the door and its canopy, the name over it
  B.box(cx - 0.9, 0, z0 - 0.05, cx + 0.9, 2.4, z0 + 0.02, 'woodDark', nc);
  // door frame: jambs and a lintel, and a panel line down the middle of the double door
  for (const sx of [-1, 1]) B.box(cx + sx * 0.9, 0, z0 - 0.09, cx + sx * 1.08, 2.58, z0 - 0.02, 'white', ncn);
  B.box(cx - 1.08, 2.4, z0 - 0.09, cx + 1.08, 2.58, z0 - 0.02, 'white', ncn);
  B.box(cx - 0.02, 0.05, z0 - 0.065, cx + 0.02, 2.35, z0 - 0.05, 'black', ncn);
  B.box(cx - 1.6, 2.6, z0 - 1.6, cx + 1.6, 2.75, z0, 'concrete', nc);
  for (const sx of [-1, 1]) B.box(cx + sx * 1.45 - 0.08, 0, z0 - 1.5, cx + sx * 1.45 + 0.08, 2.6, z0 - 1.34, 'white', nc);
  B.box(cx - 1.8, 0, z0 - 2.2, cx + 1.8, 0.12, z0, 'concrete', { tag: 'walk', cast: false });
  sign(B, [name, sub].filter(Boolean), cx, 3.4, z0 - 0.06, Math.PI, Math.min(9, x1 - x0 - 2), 1.0);
}
function lorry(B, x, z, ry, col = 'paint') {
  // The procedural lorry's cab faces +X; the imported truck faces +Z.
  const placement = { x: x + Math.cos(ry) * 0.8, y: 0, z: z - Math.sin(ry) * 0.8, ry: ry + Math.PI / 2 };
  return registerMilitaryStatic(B, 'truck', [placement], () => proceduralLorry(B, x, z, ry, col));
}
function proceduralLorry(B, x, z, ry, col = 'paint') {
  const parts = [[-1.1, 0.6, -0.95, 1.1, 1.4, 0.95, col], [1.3, 0.6, -0.9, 2.7, 2.3, 0.9, col], [1.4, 1.5, -0.92, 2.6, 2.1, 0.92, 'window'], [-1.2, 1.4, -1.0, 1.2, 2.6, 1.0, 'burlap'], [-1.4, 0.4, -1.0, 3.0, 0.62, 1.0, 'iron']];
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const [a0, y0, b0, a1, y1, b1, m] of parts) { const g = new THREE.BoxGeometry(a1 - a0, y1 - y0, b1 - b0); g.translate((a0 + a1) / 2, (y0 + y1) / 2, (b0 + b1) / 2); g.rotateY(ry); g.translate(x, 0, z); B.addGeo(g, m, true); }
  for (const a of [-0.7, 0.8, 2.1]) for (const b of [-0.95, 0.95]) { const w = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14); w.rotateX(Math.PI / 2); w.translate(a, 0.46, b); w.rotateY(ry); w.translate(x, 0, z); B.addGeo(w, 'black', true); }
  B.phys?.addBox?.(x - 3 * Math.abs(c) - 1.1 * Math.abs(s), 0, z - 3 * Math.abs(s) - 1.1 * Math.abs(c), x + 3 * Math.abs(c) + 1.1 * Math.abs(s), 2.6, z + 3 * Math.abs(s) + 1.1 * Math.abs(c), 'desk');
}

export function buildFort(B, out, { tree, lamp }) {
  const F = FORT, gx = F.gx;
  // the drive from the River Road, and the post's own ground
  B.box(gx - 4.5, -0.3, 7.6, gx + 4.5, 0.035, F.z0 + 1, 'asphalt', { tag: 'road', cast: false });
  B.box(F.x0, 0, F.z0, F.x1, 0.02, F.z1, 'grass', { tag: 'walk', cast: false });
  // the perimeter: concrete posts and a wire mesh, two strands of barbed wire along the top
  const fence = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 3), ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; B.box(x - 0.08, 0, z - 0.08, x + 0.08, 2.4, z + 0.08, 'concrete', nc); }
    if (ax) { B.box(Math.min(x0, x1), 0.05, z0 - 0.02, Math.max(x0, x1), 2.1, z0 + 0.02, 'iron', ncn); for (const y of [2.25, 2.4]) B.box(Math.min(x0, x1), y, z0 - 0.01, Math.max(x0, x1), y + 0.02, z0 + 0.01, 'iron', ncn); B.phys.addBox(Math.min(x0, x1), 0, z0 - 0.1, Math.max(x0, x1), 2.4, z0 + 0.1, 'wall'); }
    else { B.box(x0 - 0.02, 0.05, Math.min(z0, z1), x0 + 0.02, 2.1, Math.max(z0, z1), 'iron', ncn); for (const y of [2.25, 2.4]) B.box(x0 - 0.01, y, Math.min(z0, z1), x0 + 0.01, y + 0.02, Math.max(z0, z1), 'iron', ncn); B.phys.addBox(x0 - 0.1, 0, Math.min(z0, z1), x0 + 0.1, 2.4, Math.max(z0, z1), 'wall'); }
  };
  fence(F.x0, F.z0, gx - 7, F.z0); fence(gx + 7, F.z0, F.x1, F.z0); fence(F.x0, F.z1, F.x1, F.z1); fence(F.x0, F.z0, F.x0, F.z1); fence(F.x1, F.z0, F.x1, F.z1);
  // the main gate: brick piers with the post's name, a guard house on the inbound side, a striped barrier arm (raised)
  for (const sx of [-1, 1]) { const x = gx + sx * 6.2; B.box(x - 0.8, 0, F.z0 - 0.8, x + 0.8, 3.2, F.z0 + 0.8, 'brick'); B.box(x - 0.95, 3.2, F.z0 - 0.95, x + 0.95, 3.45, F.z0 + 0.95, 'concrete', nc); lamp?.(x, F.z0 - 1.6); }
  sign(B, [BASE_NAME.toUpperCase(), 'Home of the 1st River Division'], gx, 5.0, F.z0 - 0.2, Math.PI, 9, 1.6, { size: 80 });
  { const g = new THREE.BoxGeometry(9.5, 0.4, 0.3); g.translate(gx, 6.2, F.z0); B.addGeo(g, 'iron', true); }
  { const x0 = gx + 5.4, z0 = F.z0 + 1.2; B.box(x0, 0, z0, x0 + 3.2, 2.7, z0 + 3.0, 'concrete'); B.box(x0 - 0.2, 2.7, z0 - 0.2, x0 + 3.4, 2.95, z0 + 3.2, 'roofSlate', nc);
    B.box(x0 - 0.02, 1.0, z0 + 0.5, x0 + 0.02, 2.1, z0 + 2.5, 'window', ncn); sign(B, ['GUARD'], x0 + 1.6, 2.35, z0 - 0.03, Math.PI, 1.6, 0.4, { size: 60 });
    B.box(x0 - 0.85, 0, z0 + 1.1, x0 - 0.25, 1.05, z0 + 1.7, 'woodDark');
    B.spot({ kind: 'fortspot', sub: 'guard', key: 'fort:guard', x: x0 - 1.3, y: 1.0, z: z0 + 1.4, r: 1.8, room: 'fort', label: 'Main Gate Guardhouse: inspect the Post Guard Log' }); }
  { const ax = gx - 4.3; B.box(ax - 0.25, 0, F.z0 + 1.4, ax + 0.25, 1.1, F.z0 + 1.9, 'concrete'); for (let i = 0; i < 6; i++) B.box(ax - 0.06, 1.1 + i * 0.6, F.z0 + 1.6, ax + 0.06, 1.1 + (i + 1) * 0.6, F.z0 + 1.7, i % 2 ? 'white' : 'fabricRed', ncn); }
  // the main avenue to the Headquarters, with the parade ground beside it
  B.box(gx - 3.5, 0, F.z0, gx + 3.5, 0.03, F.hq.z0 - 2, 'asphalt', { tag: 'road', cast: false });
  { const P = F.parade; B.box(P.x0, 0, P.z0, P.x1, 0.025, P.z1, 'asphalt', { tag: 'walk', cast: false });
    for (let x = P.x0 + 4; x < P.x1 - 2; x += 6) B.box(x - 0.05, 0.03, P.z0 + 2, x + 0.05, 0.035, P.z1 - 2, 'white', ncn);   // the markers for the files
    // the colours on a tall staff at the head of the ground, the reviewing stand facing it
    const fx = (P.x0 + P.x1) / 2, fz = P.z1 + 3;
    B.box(fx - 1.2, 0, fz - 1.2, fx + 1.2, 0.45, fz + 1.2, 'concrete');
    { const p = new THREE.CylinderGeometry(0.07, 0.12, 14, 10); p.translate(fx, 7.45, fz); B.addGeo(p, 'white', true); const f = new THREE.SphereGeometry(0.15, 10, 8); f.translate(fx, 14.55, fz); B.addGeo(f, 'gold', false); }
    B.box(fx + 0.1, 11.6, fz - 0.01, fx + 3.4, 13.8, fz + 0.01, 'fabricRed', ncn);
    B.spot({ kind: 'fortspot', sub: 'flagstaff', key: 'fort:flagstaff', x: fx, y: 1.0, z: fz - 2.0, r: 2.0, room: 'fort', label: 'Parade Ground Flagstaff: inspect Post Colours & parade schedule' });
    { const sx0 = P.x0 + 6, sx1 = P.x0 + 22, sz = P.z0 - 2; for (let r = 0; r < 3; r++) B.box(sx0, 0, sz - 4 + r * 1.2, sx1, 0.45 * (3 - r), sz - 4 + (r + 1) * 1.2, 'concrete');
      B.box(sx0, 2.9, sz - 4.4, sx1, 3.05, sz - 0.2, 'roofSlate', nc); for (const x of [sx0 + 0.2, sx1 - 0.2]) B.box(x - 0.1, 0, sz - 4.3, x + 0.1, 2.9, sz - 4.1, 'iron', nc);
      sign(B, ['REVIEWING STAND'], (sx0 + sx1) / 2, 3.35, sz - 0.18, 0, 5, 0.5, { size: 56 }); } }
  // the Post Headquarters: the duty board by its door shows who is posted here
  block(B, F.hq, 7.2, 'POST HEADQUARTERS', BASE_NAME, 'facadeRed');
  { const bx = gx + 3.6, bz = F.hq.z0 - 2.6; B.box(bx - 0.06, 0, bz - 0.06, bx + 0.06, 1.2, bz + 0.06, 'woodDark', nc); B.box(bx - 0.9, 1.2, bz - 0.05, bx + 0.9, 2.3, bz + 0.05, 'woodDark', nc);
    sign(B, ['DUTY BOARD', 'Units posted at ' + BASE_NAME], bx, 1.75, bz - 0.07, Math.PI, 1.7, 0.95, { bg: '#2a2016', size: 44 });
    B.phys.addBox(bx - 0.9, 0, bz - 0.2, bx + 0.9, 2.3, bz + 0.2, 'desk');
    B.spot({ kind: 'acadroll', sheet: 'garrison', key: 'fort:duty', x: bx, y: 1.0, z: bz - 1.1, r: 1.6, room: 'fort', label: 'Read the duty board: who is posted at ' + BASE_NAME }); }
  // a barracks block for each command
  for (const b of BLOCKS) { const U = UNITS[b.k]; block(B, b, 6.4, (U.n || '').toUpperCase(), U.tab ? 'The ' + U.tab[0].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) + ' tab' : 'The line', b.k === 'line_army' ? 'facade' : 'brick');
    const dcx = (b.x0 + b.x1) / 2;
    B.box(dcx - 0.6, 0, b.z0 - 4.6, dcx + 0.6, 0.03, b.z0, 'concrete', { tag: 'walk', cast: false });
    B.spot({ kind: 'cmdpost', unit: b.k, key: 'fort:post:' + b.k, x: dcx, y: 1.0, z: b.z0 - 1.6, r: 2.0, room: 'fort', label: `${U.n} Command Post: qualify for ${U.tab ? U.tab[0] + ' rocker' : 'command posting'}` }); }
  B.spot({ kind: 'cmdpost', unit: 'pathfinder', key: 'fort:post:pathfinder', x: gx - 3.6, y: 1.0, z: F.hq.z0 - 2.6, r: 2.0, room: 'fort', label: 'The Pathfinder Wing Command Post: qualify for PATHFINDER rocker' });
  // the motor pool: an open shed and the lorries drawn up before it
  { const M = F.motor; B.box(M.x0, 0, M.z0, M.x1, 0.03, M.z1, 'concrete', { tag: 'road', cast: false });
    B.box(M.x0, 4.8, M.z1 - 7, M.x1, 5.0, M.z1, 'roofSlate', nc); for (let x = M.x0 + 0.3; x <= M.x1; x += 6) B.box(x - 0.15, 0, M.z1 - 0.4, x + 0.15, 4.8, M.z1 - 0.1, 'iron', nc);
    B.box(M.x0, 0, M.z1 - 0.1, M.x1, 4.8, M.z1, 'concrete');
    for (let i = 0; i < 5; i++) lorry(B, M.x0 + 5 + i * 8, M.z1 - 3.6, -Math.PI / 2, 'facadeGrey');
    for (let i = 0; i < 3; i++) lorry(B, M.x0 + 9 + i * 10, M.z0 + 6, -Math.PI / 2, 'facadeGrey');
    // Oil drum rack & maintenance bay lines
    for (let i = 0; i < 4; i++) { const d = new THREE.CylinderGeometry(0.32, 0.32, 0.92, 10); d.translate(M.x0 + 1.2 + i * 0.85, 0.46, M.z0 + 2.2); B.addGeo(d, i % 2 ? 'plasterRed' : 'iron', true); }
    for (let x = M.x0 + 5; x < M.x1 - 2; x += 8) B.box(x - 0.06, 0.035, M.z0 + 1, x + 0.06, 0.042, M.z1 - 7.2, 'white', ncn);
    sign(B, ['MOTOR POOL'], (M.x0 + M.x1) / 2, 5.4, M.z1 - 7.05, Math.PI, 5, 0.6, { size: 60 });
    B.spot({ kind: 'fortspot', sub: 'motor', key: 'fort:motor', x: (M.x0 + M.x1) / 2, y: 1.0, z: M.z0 + 1.6, r: 2.2, room: 'fort', label: 'Motor Pool: inspect 1st River Division transport readiness' }); }
  // the rifle range: firing points, the target frames, the earth berm behind them
  { const R = F.range; B.box(R.x0, 0, R.z0, R.x1, 0.03, R.z0 + 4, 'concrete', { tag: 'walk', cast: false });
    for (let x = R.x0 + 4; x < R.x1 - 2; x += 5) {
      registerMilitaryStatic(B, 'sandbags_wall', [{ x, z: R.z0 + 1.7, length: 1.8, depth: 1.4 }], () => B.box(x - 0.9, 0, R.z0 + 1, x + 0.9, 0.35, R.z0 + 2.4, 'burlap')); B.box(x - 0.6, 0, R.z1 - 6, x + 0.6, 1.9, R.z1 - 5.9, 'paper', nc); B.box(x - 0.25, 1.0, R.z1 - 6.02, x + 0.25, 1.5, R.z1 - 5.99, 'black', ncn); }
    B.box(R.x0, 0, R.z1 - 4, R.x1, 3.6, R.z1, 'soil');
    // Sandbag parapet & red range safety flagstaff at west flank
    {
      const len = R.x1 - R.x0 - 4, n = Math.round(len / 3.5), placements = [];
      for (let i = 0; i < n; i++) placements.push({ x: R.x0 + 2 + (i + 0.5) * len / n, z: R.z0 + 3.95, length: len / n, depth: 0.7 });
      registerMilitaryStatic(B, 'sandbags_wall', placements, () => B.box(R.x0 + 2, 0, R.z0 + 3.6, R.x1 - 2, 0.55, R.z0 + 4.3, 'burlap'));
    }
    { const rfx = R.x0 + 1.5, rfz = R.z0 + 1.5; const rp = new THREE.CylinderGeometry(0.05, 0.07, 6.2, 8); rp.translate(rfx, 3.1, rfz); B.addGeo(rp, 'white', true); B.box(rfx + 0.06, 5.1, rfz - 0.01, rfx + 1.5, 6.0, rfz + 0.01, 'fabricRed', ncn); }
    sign(B, ['RIFLE RANGE', 'Live firing when the red flag flies'], (R.x0 + R.x1) / 2, 1.8, R.z0 - 0.4, Math.PI, 6, 1, { bg: '#5a1a14', size: 48 });
    B.spot({ kind: 'fortspot', sub: 'range', key: 'fort:range', x: (R.x0 + R.x1) / 2, y: 1.0, z: R.z0 - 1.4, r: 2.2, room: 'fort', label: 'Fort Steadfast Rifle Range: inspect firing line & qualification ledger' }); }
  // the water tower and the post chapel
  { const wx = 548, wz = 60; for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) B.box(wx + dx - 0.15, 0, wz + dz - 0.15, wx + dx + 0.15, 14, wz + dz + 0.15, 'iron');
    const t = new THREE.CylinderGeometry(3.2, 3.2, 4.5, 20); t.translate(wx, 16.2, wz); B.addGeo(t, 'white', true); const c = new THREE.ConeGeometry(3.4, 1.6, 20); c.translate(wx, 19.3, wz); B.addGeo(c, 'roofSlate', true);
    sign(B, ['FORT STEADFAST'], wx, 16.4, wz - 3.22, Math.PI, 5.4, 0.9, { bg: '#f2f0e6', fg: '#1f2a1c', size: 70 }); }
  { const cx = 404, cz = 70; B.box(cx - 6, 0, cz - 9, cx + 6, 6.5, cz + 9, 'white'); { const g = new THREE.BoxGeometry(13, 0.5, 19); g.translate(cx, 6.75, cz); B.addGeo(g, 'roofSlate', true); }
    B.box(cx - 1.5, 6.5, cz - 10.5, cx + 1.5, 12, cz - 7.5, 'white'); { const sp = new THREE.ConeGeometry(2.2, 4.5, 4); sp.rotateY(Math.PI / 4); sp.translate(cx, 14.25, cz - 9); B.addGeo(sp, 'roofSlate', true); }
    B.box(cx - 1.0, 0, cz - 9.05, cx + 1.0, 3.0, cz - 8.98, 'woodDark', nc); sign(B, ['POST CHAPEL'], cx, 3.6, cz - 9.08, Math.PI, 4, 0.55, { size: 56 });
    for (const sx of [-1, 1]) B.box(cx + sx * 1.0, 0, cz - 9.1, cx + sx * 1.18, 3.18, cz - 9.02, 'concrete', ncn);
    B.box(cx - 1.18, 3.0, cz - 9.1, cx + 1.18, 3.18, cz - 9.02, 'concrete', ncn);
    // tall lancet windows either side of the door and along both side walls, clear of the doorway
    for (const sx of [-1, 1]) { B.box(cx + sx * 3.4 - 0.55, 1.6, cz - 9.04, cx + sx * 3.4 + 0.55, 4.6, cz - 8.99, 'window', ncn); B.box(cx + sx * 3.4 - 0.66, 1.48, cz - 9.1, cx + sx * 3.4 + 0.66, 1.6, cz - 8.98, 'concrete', ncn); }
    for (const sx of [-1, 1]) for (const dz of [-5.5, -1.5, 2.5, 6.0]) B.box(cx + sx * 6 - 0.04, 1.8, cz + dz - 0.55, cx + sx * 6 + 0.04, 4.8, cz + dz + 0.55, 'window', ncn);
    B.box(cx - 6.1, 0, cz - 9.1, cx + 6.1, 0.6, cz + 9.1, 'concrete', ncn);
    for (const sx of [-1, 1]) B.box(cx + sx * 1.7 - 0.45, 0, cz - 10.4, cx + sx * 1.7 + 0.45, 0.16, cz - 9.0, 'concrete', { tag: 'walk', cast: false }); }
  // trees along the avenue, lamps along the drive
  for (const z of [56, 116]) { tree(gx - 9, z, 0.9); tree(gx + 9, z, 0.9); }
  for (const z of [76, 96]) { tree(F.parade.x0 - 4, z, 0.9); tree(F.parade.x1 + 4, z, 0.9); }
  for (const z of [16, 28]) { lamp(gx - 5.6, z); lamp(gx + 5.6, z); }
  B.room('fort', BASE_NAME, 'Home of the 1st River Division', F.x0, F.z0, F.x1, F.z1, -1, 40, { indoor: false, reverb: 0, surface: 'grass', pri: 1 });
  out.fort = { gate: { x: gx, z: F.z0 }, parade: F.parade, hq: F.hq, blocks: BLOCKS, range: F.range, motor: F.motor };
}


export function useFortSpot(G, sp) {
  if (!sp || G.ui?.busy) return;
  const s = G.career?.s || {};
  const students = s.acadService?.students || [];
  const armyPosted = students.filter((st) => st && st.status !== 'student' && st.path?.k === 'career' && st.unit && UNITS[st.unit.k]?.where === BASE_NAME);
  if (sp.sub === 'guard') {
    return G.ui.sheet((doc, done) => {
      doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Main Gate'), el('h2', null, 'Post Guardhouse & Entry Log'));
      doc.append(el('p', null, `Main Gate barrier manned round the clock by the 1st River Division guard detail. ${armyPosted.length} serving officers currently on the Fort Steadfast post roll.`));
      const ul = el('ul', null,
        el('li', null, 'Colours & Morning Parade: 07:00 \u2013 08:30 on the Parade Ground.'),
        el('li', null, 'Night Watch & Gate Guard: 21:00 \u2013 06:00 (4-officer relief).'),
        el('li', null, 'Access: Official visitors, academy officers, and Sovereign command.')
      );
      doc.append(ul);
      doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
    });
  }
  if (sp.sub === 'flagstaff') {
    return G.ui.sheet((doc, done) => {
      doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Parade Ground'), el('h2', null, 'Post Colours & Reviewing Stand'));
      doc.append(el('p', null, `The colours of ${BASE_NAME} fly over the parade ground of the 1st River Division. ${armyPosted.length} posted officers fall in here by command each morning at 07:00.`));
      doc.append(el('div', { class: 'acts' },
        el('button', { class: 'btn primary', onclick: () => {
          try { G.career?.log?.('Rendered salute to the Post Colours at ' + BASE_NAME + '.', 'town'); } catch (e) { /* */ }
          done('salute');
          G.ui?.toast?.('You render a crisp salute to the Colours of ' + BASE_NAME + '.', 3500);
        } }, 'Render salute to the Colours'),
        el('button', { class: 'btn', onclick: () => done(null) }, 'Close')
      ));
    });
  }
  if (sp.sub === 'motor') {
    return G.ui.sheet((doc, done) => {
      doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 Motor Pool'), el('h2', null, '1st River Division Transport Pool'));
      doc.append(el('p', null, 'Eight heavy service lorries are marshalled under the motor pool shed and forecourt bays, maintained by Sapper and Line transport detachments.'));
      const ul = el('ul', null,
        el('li', null, 'Serviceable lorries: 8 of 8 fuelled and road-ready.'),
        el('li', null, 'Convoy dispatch: River Road & Capitol supply circuit.'),
        el('li', null, 'Fuel & oil reserve: Full drum rack on hand.')
      );
      doc.append(ul);
      doc.append(el('div', { class: 'acts' },
        el('button', { class: 'btn primary', onclick: () => {
          try { G.career?.log?.('Inspected the Motor Pool at ' + BASE_NAME + ': all 8 lorries serviceable.', 'town'); } catch (e) { /* */ }
          done('motor');
          G.ui?.toast?.('Motor Pool inspection logged: 8/8 lorries serviceable.', 3500);
        } }, 'Log transport inspection'),
        el('button', { class: 'btn', onclick: () => done(null) }, 'Close')
      ));
    });
  }
  if (sp.sub === 'range') {
    return G.ui.sheet((doc, done) => {
      doc.append(el('div', { class: 'kick' }, BASE_NAME + ' \u00b7 South Berm'), el('h2', null, 'Fort Steadfast Rifle Range'));
      doc.append(el('p', null, 'Twelve sandbagged firing points facing the earth backstop berm. Rangers, Special Forces, and Pathfinder detachments qualify here daily.'));
      doc.append(el('div', { class: 'acts' },
        el('button', { class: 'btn primary', onclick: () => {
          done('range');
          import('../game/range.js').then((m) => m.rangeScene(G, { acad: 'college' })).catch((e) => console.warn('fort range', e));
        } }, 'Take a firing point on the range'),
        el('button', { class: 'btn', onclick: () => done(null) }, 'Close')
      ));
    });
  }
}
