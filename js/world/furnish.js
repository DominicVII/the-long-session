// Furnishing the rest of the Capitol: the halls, the corridors, the rotunda, the working rooms. Runners down the
// halls, benches under the portraits, consoles with vases, palms in tubs, busts, velvet ropes round the bronze,
// clocks over the doors, the Charter under glass, water and nameplates on the committee dais, the cloakroom's
// telephone booths and card table, filing cabinets and a water cooler for the staff, bookcases in the caucus room.
import * as THREE from 'three';
import { G } from './furniture.js';
import { PG, bust, orangeTub } from './palace.js';

const merge = (gs) => { const out = []; let n = 0; for (const g of gs) { const gg = g.index ? g.toNonIndexed() : g; out.push(gg); n += gg.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of out) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += c; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return m; };
const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cy = (r0, r1, h, x, y, z, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z);
const lathe = (pts, s = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s);

// the pieces
export const FG = {
  vase: () => lathe([[0.001, 0], [0.09, 0.01], [0.12, 0.08], [0.15, 0.2], [0.12, 0.32], [0.07, 0.38], [0.08, 0.44], [0.1, 0.46], [0.001, 0.46]]),
  post: () => merge([cy(0.16, 0.18, 0.05, 0, 0.025, 0, 16), cy(0.025, 0.025, 0.9, 0, 0.47, 0, 8), new THREE.SphereGeometry(0.05, 10, 8).translate(0, 0.95, 0)]),
  clockFace: () => new THREE.CircleGeometry(0.36, 32).translate(0, 0, 0.03),
  clockRim: () => new THREE.TorusGeometry(0.38, 0.04, 8, 32).translate(0, 0, 0.03),
  hands: () => merge([bx(0.02, 0.24, 0.01, 0, 0.1, 0.05), bx(0.16, 0.02, 0.01, 0.07, 0, 0.05)]),
  caseBase: () => merge([bx(1.4, 0.85, 0.7, 0, 0.425, 0), bx(1.46, 0.05, 0.76, 0, 0.875, 0)]),
  caseGlass: () => bx(1.36, 0.42, 0.66, 0, 1.11, 0),
  caseDoc: () => new THREE.PlaneGeometry(1.0, 0.5).rotateX(-Math.PI / 2 + 0.25).translate(0, 0.93, 0),
  pitcher: () => lathe([[0.001, 0], [0.05, 0], [0.055, 0.1], [0.045, 0.18], [0.05, 0.2], [0.001, 0.2]], 12),
  glass: () => lathe([[0.001, 0], [0.028, 0], [0.032, 0.1], [0.001, 0.1]], 10),
  plate: () => merge([bx(0.34, 0.09, 0.02, 0, 0.045, 0).rotateX(-0.35)]),
  booth: () => merge([bx(0.95, 2.25, 0.05, 0, 1.125, -0.45), bx(0.05, 2.25, 0.95, -0.45, 1.125, 0), bx(0.05, 2.25, 0.95, 0.45, 1.125, 0), bx(0.95, 0.06, 0.95, 0, 2.25, 0), bx(0.5, 0.04, 0.3, 0, 0.95, -0.3), bx(0.3, 0.05, 0.25, 0, 2.0, 0.45)]),
  phone: () => merge([bx(0.2, 0.3, 0.1, 0, 1.55, -0.4), bx(0.06, 0.18, 0.05, -0.12, 1.55, -0.36)]),
  cabinet: () => merge([bx(0.5, 1.32, 0.62, 0, 0.66, 0), ...[0.25, 0.55, 0.85, 1.15].map((y) => bx(0.14, 0.02, 0.02, 0, y, 0.32))]),
  cooler: () => merge([bx(0.34, 0.95, 0.34, 0, 0.475, 0), cy(0.14, 0.14, 0.42, 0, 1.17, 0, 16)]),
  rack: () => merge([cy(0.025, 0.025, 1.8, 0, 0.9, 0, 8), cy(0.25, 0.25, 0.03, 0, 0.02, 0, 12), ...[0, 1, 2, 3].map((i) => bx(0.3, 0.02, 0.02, Math.cos(i * 1.57) * 0.12, 1.72, Math.sin(i * 1.57) * 0.12).rotateY(i * 1.57))]),
  coat: () => merge([bx(0.34, 0.75, 0.12, 0, 1.3, 0.18)]),
  sideTable: () => merge([cy(0.28, 0.28, 0.03, 0, 0.62, 0, 18), cy(0.03, 0.04, 0.6, 0, 0.31, 0, 8), cy(0.2, 0.22, 0.03, 0, 0.015, 0, 14)]),
  lampBase: () => merge([cy(0.06, 0.08, 0.32, 0, 0.79, 0, 12)]),
  lampShade: () => { const g = new THREE.CylinderGeometry(0.1, 0.17, 0.2, 18, 1, true); g.translate(0, 1.05, 0); return g; },
  cardTable: () => merge([bx(0.95, 0.04, 0.95, 0, 0.74, 0), ...[[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].map(([x, z]) => bx(0.04, 0.72, 0.04, x, 0.36, z))]),
  cardTop: () => bx(0.86, 0.006, 0.86, 0, 0.763, 0),
  newsRack: () => merge([bx(0.8, 1.2, 0.05, 0, 0.6, -0.15), bx(0.04, 1.2, 0.35, -0.38, 0.6, 0), bx(0.04, 1.2, 0.35, 0.38, 0.6, 0), ...[0.3, 0.65, 1.0].map((y) => bx(0.76, 0.03, 0.3, 0, y, 0).rotateX(-0.3))]),
  papers: () => merge([0.33, 0.68, 1.03].flatMap((y) => [bx(0.3, 0.02, 0.22, -0.18, y + 0.03, 0.02).rotateX(-0.3), bx(0.3, 0.02, 0.22, 0.18, y + 0.03, 0.02).rotateX(-0.3)])),
  board: () => merge([bx(1.6, 1.0, 0.04, 0, 1.5, 0)]),
  notes: () => merge([[-0.5, 1.7], [-0.1, 1.75], [0.35, 1.68], [-0.4, 1.3], [0.05, 1.32], [0.5, 1.28]].map(([x, y], i) => bx(0.26, 0.32, 0.01, x, y, 0.025).rotateZ((i % 3 - 1) * 0.05))),
  umbrella: () => merge([cy(0.12, 0.1, 0.55, 0, 0.275, 0, 14), cy(0.012, 0.012, 0.9, 0.04, 0.6, 0.02, 6), cy(0.012, 0.012, 0.85, -0.04, 0.58, -0.03, 6)]),
  urn: () => merge([lathe([[0.001, 0], [0.12, 0], [0.13, 0.05], [0.14, 0.35], [0.1, 0.42], [0.04, 0.46], [0.001, 0.48]], 16), bx(0.06, 0.03, 0.1, 0, 0.12, 0.15)]),
  cups: () => merge([[-0.15, 0], [-0.05, 0.05], [0.05, -0.02], [0.15, 0.04]].map(([x, z]) => cy(0.035, 0.03, 0.07, x, 0.035, z, 10))),
  col: () => merge([cy(0.5, 0.55, 0.3, 0, 0.15, 0, 20), cy(0.36, 0.4, 4.3, 0, 2.45, 0, 20), cy(0.55, 0.42, 0.3, 0, 4.7, 0, 20)]),
  seal: () => new THREE.RingGeometry(1.75, 1.95, 48).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
  sealIn: () => new THREE.CircleGeometry(1.75, 48).rotateX(-Math.PI / 2).translate(0, 0.018, 0),
  mic: () => merge([cy(0.05, 0.06, 0.02, 0, 0.01, 0, 10), cy(0.006, 0.006, 0.3, 0, 0.16, 0.05, 6).rotateX(-0.35), new THREE.SphereGeometry(0.02, 8, 6).translate(0, 0.3, 0.12)]),
};
const K = (k) => 'fur:' + k;

export function furnishCapitol(B, { Y, YB, ROYAL, chand, portrait }) {
  const P = B.phys;
  const I = (k, mat, x, y, z, ry = 0, s = 1, cast = true) => B.instance(K(k), FG[k], mat, x, y, z, ry, s, s, s, cast);
  const runner = (x0, z0, x1, z1, mat = 'carpetRed') => { B.box(x0, Y + 0.004, z0, x1, Y + 0.016, z1, mat, { collide: false, cast: false }); const e = 0.06; B.box(x0 - e, Y + 0.002, z0 - e, x1 + e, Y + 0.012, z1 + e, 'gold', { collide: false, cast: false }); };
  // a bench whose seat faces (sin ry, cos ry)
  const bench = (x, z, ry, y = Y) => { B.instance('bench', G.bench, 'woodDark', x, y, z, ry); const a = Math.abs(Math.sin(ry)) > 0.5; P.addBox(x - (a ? 0.3 : 1.0), y, z - (a ? 1.0 : 0.3), x + (a ? 0.3 : 1.0), y + 0.5, z + (a ? 1.0 : 0.3), 'bench'); };
  const consoleVase = (x, z, ry) => { B.instance('pal:console', PG.console, 'giltSoft', x, Y, z, ry); B.instance('pal:consoleTop', PG.consoleTop, 'marbleRouge', x, Y, z, ry, 1, 1, 1, false); I('vase', 'white', x, Y + 0.9, z, 0, 1); const a = Math.abs(Math.sin(ry)) > 0.5; P.addBox(x - (a ? 0.3 : 0.82), Y, z - (a ? 0.82 : 0.3), x + (a ? 0.3 : 0.82), Y + 0.9, z + (a ? 0.82 : 0.3), 'console'); };
  const clock = (x, y, z, ry) => { I('clockRim', 'brass', x, y, z, ry, 1, false); I('clockFace', 'white', x, y, z, ry, 1, false); I('hands', 'black', x, y, z, ry, 1, false); };
  const charterCase = (x, z, ry, y = Y) => { I('caseBase', 'walnut', x, y, z, ry); I('caseGlass', 'glass', x, y, z, ry, 1, false); I('caseDoc', 'paper', x, y, z, ry, 1, false); const a = Math.abs(Math.sin(ry)) > 0.5; P.addBox(x - (a ? 0.38 : 0.73), y, z - (a ? 0.73 : 0.38), x + (a ? 0.38 : 0.73), y + 1.35, z + (a ? 0.73 : 0.38), 'case'); };
  const rope = (pts, y = Y) => { for (const [x, z] of pts) I('post', 'brass', x, y, z, 0); for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), g = () => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.9, 0), new THREE.Vector3(L / 2, 0.72, 0), new THREE.Vector3(L, 0.9, 0)]); return new THREE.TubeGeometry(c, 10, 0.02, 6); }; B.instance('fur:rope' + Math.round(L * 10), g, 'velvetRed', x0, y, z0, -Math.atan2(z1 - z0, x1 - x0), 1, 1, 1, false); } };
  const lampTable = (x, z) => { I('sideTable', 'walnut', x, Y, z); I('lampBase', 'brass', x, Y, z, 0, 1, false); I('lampShade', 'lampGlow', x, Y, z, 0, 1, false); P.addCyl(x, z, 0.3, Y, Y + 0.65, 'table'); };

  // ---- the Rotunda: benches before the middle pilasters, busts on the quarter pilasters
  for (let q = 0; q < 4; q++) {
    const a = q * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 9.5, z = Math.sin(a) * 9.5;
    bench(x, z, Math.atan2(-x, -z));
    for (const da of [-0.33, 0.33]) { const b = a + da, bxp = Math.cos(b) * 9.9, bzp = Math.sin(b) * 9.9; bust(B, P, bxp, Y, bzp, Math.atan2(-bxp, -bzp)); }
  }
  // ---- the Statuary Corridor: a rope round the bronze, benches between the columns, the Charter under glass
  rope([[21.6, -1.5], [24.4, -1.5], [24.4, 1.5], [21.6, 1.5], [21.6, -1.5]]);
  for (const x of [23.25, 30.25]) bench(x, -4.5, 0);
  for (const x of [16.25, 19.75, 30.25]) bench(x, 4.5, Math.PI);
  charterCase(13.4, -3.0, Math.PI / 2);
  clock(34 - 0.08, Y + 6.9, 0, -Math.PI / 2);
  // ---- the North and South Halls: runners, benches under the portraits, palms at the doors, a chandelier
  for (const [z0, z1, zc, k] of [[-25.6, -12.6, -19, 'n'], [12.6, 25.6, 19, 's']]) {
    runner(-1.0, z0, 1.0, z1);
    bench(-3.45, zc, Math.PI / 2); bench(3.45, zc, -Math.PI / 2);
    for (const x of [-3.1, 3.1]) for (const z of [z0 + 0.8, z1 - 0.8]) orangeTub(B, P, x, Y, z);
    consoleVase(-3.55, zc + (k === 'n' ? 4 : -4), Math.PI / 2); consoleVase(3.55, zc + (k === 'n' ? 4 : -4), -Math.PI / 2);
    chand(0, Y + 6, zc, k === 'n' ? 'northhall' : 'southhall', 0.75, 0.1, 1);
  }
  // ---- the Senate corridor: a long runner, benches under the portraits, busts and palms between the doors, the old journals under glass
  runner(-37.4, -29.7, 23.4, -28.3);
  for (const x of [-34, -27, -10, -4, 14, 20]) bench(x, -26.6, Math.PI);
  for (const x of [-30.5, -14]) bust(B, P, x, Y, -31.45, 0);
  for (const x of [4.5, 13.5]) orangeTub(B, P, x, Y, -31.3);
  charterCase(-4, -31.25, 0); clock(-8.5, Y + 4.6, -31.92, 0);
  for (const x of [-30, 2, 16]) chand(x, Y + 6, -29, 'senhall', 0.6, 0.1, 1);
  // ---- the West Hall, when it is not the Hall of Mirrors
  if (!ROYAL) { runner(-27.4, -0.9, -12.8, 0.9); bench(-17, 3.45, Math.PI); bench(-25, 3.45, Math.PI); consoleVase(-15, -3.55, 0); consoleVase(-26.6, -3.55, 0); }
  // ---- the committee room: nameplates, water and microphones on the dais; a clock; the reporters' table
  for (let i = 0; i < 9; i++) { const x = 15.2 + i * 1.95; I('plate', 'paper', x, Y + 0.45 + 0.78, -19.95, 0); I('mic', 'black', x + 0.2, Y + 0.45 + 0.78, -20.05, 0, 1, false); if (i % 2 === 0) { I('pitcher', 'glass', x - 0.35, Y + 0.45 + 0.78, -20.3, 0, 1, false); I('glass', 'glass', x - 0.2, Y + 0.45 + 0.78, -20.15, 0, 1, false); } }
  I('mic', 'black', 23, Y + 0.78, -12.9, Math.PI, 1, false); I('pitcher', 'glass', 22.4, Y + 0.78, -12.7, 0, 1, false); I('glass', 'glass', 22.6, Y + 0.78, -12.55, 0, 1, false); I('glass', 'glass', 23.6, Y + 0.78, -12.55, 0, 1, false);
  clock(19.5, Y + 4.4, -23.55, 0);
  { B.box(31.6, Y + 0.72, -16.5, 33.4, Y + 0.78, -11.5, 'woodDark', { collide: false }); B.box(31.7, Y, -16.4, 33.3, Y + 0.72, -11.6, 'woodDark', { collide: false }); P.addBox(31.6, Y, -16.5, 33.4, Y + 0.78, -11.5, 'table');
    for (const z of [-15.6, -14, -12.4]) B.instance('chair', G.chair, 'leather', 31.0, Y, z, Math.PI / 2); }
  // ---- the press room: a notice board and a clock
  I('board', 'woodDark', 33.9, Y, 12, -Math.PI / 2); I('notes', 'paper', 33.9, Y, 12, -Math.PI / 2, 1, false); clock(33.92, Y + 4.4, 18.6, -Math.PI / 2);
  // ---- the Cloakroom: telephone booths, side tables with lamps, a card table, the papers on a rack, coats
  for (const z of [29.6, 30.8]) { I('booth', 'walnut', -22.7, Y, z, -Math.PI / 2); I('phone', 'black', -22.7, Y, z, -Math.PI / 2, 1, false); P.addBox(-23.2, Y, z - 0.5, -22.2, Y + 2.3, z - 0.42, 'booth'); }
  for (const z of [32.75, 36.25]) lampTable(-37.8, z);
  { const x = -36.6, z = 41.9; I('cardTable', 'walnut', x, Y, z); I('cardTop', 'baize', x, Y, z, 0, 1, false); P.addBox(x - 0.5, Y, z - 0.5, x + 0.5, Y + 0.78, z + 0.5, 'table'); for (const [dx, dz, ry] of [[-0.85, 0, Math.PI / 2], [0.85, 0, -Math.PI / 2], [0, -0.85, 0]]) B.instance('chair', G.chair, 'leather', x + dx, Y, z + dz, ry); }
  I('newsRack', 'woodDark', -23.3, Y, 40.2, -Math.PI / 2); I('papers', 'paper', -23.3, Y, 40.2, -Math.PI / 2, 1, false); P.addBox(-23.7, Y, 39.75, -22.9, Y + 1.2, 40.65, 'rack');
  I('rack', 'brass', -23.0, Y, 43.3); I('coat', 'fabricBlue', -23.0, Y, 43.3, 0.4, 1, false); I('coat', 'leatherBrown', -23.0, Y, 43.3, 2.4, 1, false); I('umbrella', 'black', -23.1, Y, 42.5); P.addCyl(-23.0, 43.3, 0.3, Y, Y + 1.8, 'rack');
  clock(-31, Y + 3.9, 28.08, 0);
  // ---- the Caucus Room: bookcases, a sideboard with the coffee, a clock
  for (const x of [-34, -28]) { B.instance('shelf', G.shelf, 'woodDark', x, Y, 61.6, Math.PI); B.instance('books', G.books, 'fabricRed', x, Y, 61.6, Math.PI); P.addBox(x - 0.9, Y, 61.2, x + 0.9, Y + 2.3, 61.9, 'shelf'); }
  { const x = -22.75, z = 52; B.box(x - 0.3, Y, z - 1.2, x + 0.3, Y + 0.86, z + 1.2, 'walnut', {}); B.box(x - 0.34, Y + 0.86, z - 1.25, x + 0.34, Y + 0.9, z + 1.25, 'marbleRouge', { collide: false }); I('urn', 'silver', x, Y + 0.9, z - 0.6, -Math.PI / 2); I('cups', 'white', x, Y + 0.9, z + 0.2, 0, 1, false); }
  clock(-31, Y + 3.9, 44.08, 0);
  // ---- the Staff Room: filing cabinets, a water cooler, a coat rack, a sofa for the long nights
  for (let i = 0; i < 5; i++) I('cabinet', ROYAL ? 'walnut' : 'paint', -48.8 + i * 0.55, Y, -25.25, 0);
  P.addBox(-49.1, Y, -25.6, -46.3, Y + 1.35, -24.9, 'cabinets');
  I('cooler', 'white', -29.2, Y, -25.0); P.addCyl(-29.2, -25.0, 0.25, Y, Y + 1.4, 'cooler');
  I('rack', 'brass', -29.2, Y, -12.9); I('coat', 'fabricBlue', -29.2, Y, -12.9, 1.1, 1, false); P.addCyl(-29.2, -12.9, 0.3, Y, Y + 1.8, 'rack');
  B.instance('sofa', G.sofa, ROYAL ? 'damaskBlue' : 'leather', -29.05, Y, -19.5, -Math.PI / 2); P.addBox(-29.6, Y, -20.6, -28.6, Y + 0.6, -18.4, 'sofa');
  clock(ROYAL ? -28.5 : -28.08, Y + 3.9, -16, -Math.PI / 2);
  // ---- the Senate and the Court: a clock each, and the clerk's table below the dais
  clock(9, Y + 7.6, -32.08, Math.PI);
  { B.box(6.8, Y + 0.72, -51.4, 11.2, Y + 0.78, -50.4, 'woodDark', { collide: false }); B.box(6.9, Y, -51.3, 11.1, Y + 0.72, -50.5, 'woodDark', { collide: false }); P.addBox(6.8, Y, -51.4, 11.2, Y + 0.78, -50.4, 'table'); for (const x of [8, 10]) I('pitcher', 'glass', x, Y + 0.78, -50.9, 0, 1, false); }
  clock(-22, Y + 6.6, -32.08, Math.PI);
  { B.box(-24.2, Y + 0.72, -50.6, -19.8, Y + 0.78, -49.6, 'woodDark', { collide: false }); B.box(-24.1, Y, -50.5, -19.9, Y + 0.72, -49.7, 'woodDark', { collide: false }); P.addBox(-24.2, Y, -50.6, -19.8, Y + 0.78, -49.6, 'table'); for (const x of [-23.2, -20.8]) I('pitcher', 'glass', x, Y + 0.78, -50.1, 0, 1, false); }
  for (const x of [-28, -16]) { I('mic', 'black', x, Y + 0.8, -45.9, Math.PI, 1, false); I('glass', 'glass', x + 0.4, Y + 0.8, -45.6, 0, 1, false); }
}

// ---- the Cannon House Office Building: the lobby, the fourth-floor corridor and Office 416
export function furnishCannon(B, F, signTexture) {
  const P = B.phys, L = 0.15;
  const I = (k, mat, x, y, z, ry = 0, s = 1, cast = true) => B.instance(K(k), FG[k], mat, x, y, z, ry, s, s, s, cast);
  const bench = (x, y, z, ry) => { B.instance('bench', G.bench, 'woodDark', x, y, z, ry); const a = Math.abs(Math.sin(ry)) > 0.5; P.addBox(x - (a ? 0.3 : 1.0), y, z - (a ? 1.0 : 0.3), x + (a ? 0.3 : 1.0), y + 0.5, z + (a ? 1.0 : 0.3), 'bench'); };
  const sign = (t, x, y, z, ry, w = 0.5, h = 0.22) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(t, { w: 256, h: 112, size: 44 }), roughness: 0.6 })); m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m); };
  // the lobby: a runner from the door to the lifts, the guard's desk, benches, palms, the directory
  B.box(-11, L + 0.004, 143.2, -9, L + 0.016, 155.6, 'carpetRed', { collide: false, cast: false });
  B.box(-9, L + 0.004, 154.6, 4, L + 0.016, 156.2, 'carpetRed', { collide: false, cast: false });
  { const x = -17, z = 151; B.box(x - 1.4, L, z - 0.4, x + 1.4, L + 1.05, z + 0.4, 'walnut', {}); B.box(x - 1.5, L + 1.05, z - 0.5, x + 1.5, L + 1.1, z + 0.5, 'marble', { collide: false }); B.instance('chair', G.chair, 'leather', x, L, z - 0.95, 0); B.box(x - 0.3, L + 1.1, z - 0.2, x + 0.3, L + 1.45, z - 0.17, 'screen', { collide: false, cast: false }); sign(['SECURITY', 'Sign in, please'], x, L + 1.3, z + 0.52, 0, 0.7, 0.3); }
  for (const x of [-34, -26, 8, 16]) bench(x, L, 157.5, Math.PI);
  for (const [x, z] of [[-42, 144], [22, 144], [-42, 157], [22, 157]]) { I('vase', 'white', x, L, z, 0, 2.4); }
  for (const x of [-36, -28, -20, 4, 12, 20]) for (const z of [146.5, 154]) { I('col', 'marble', x, L, z); P.addCyl(x, z, 0.5, L, L + 5, 'column'); }
  for (const x of [-32, -24, 8, 16]) orangeTub(B, P, x, L, 144.2);
  I('seal', 'gold', -10, L, 150.2, 0, 1, false); I('sealIn', 'carpetBlue', -10, L, 150.2, 0, 1, false);
  for (const x of [-30, 10]) B.light(x, 4.6, 150, 0xffe6c4, 14, 12, 'cannon');
  { B.box(-6.2, L + 1.0, 157.55, -3.2, L + 2.8, 157.62, 'woodDark', { collide: false }); sign(['DIRECTORY', '2  Committee staff', '3  Members 300\u2013348', '4  Members 400\u2013448', '5  The Clerk'], -4.7, L + 1.9, 157.5, Math.PI, 2.8, 1.7); }
  // the fourth floor: a runner, the other members' doors with their numbers, benches, a fountain
  B.box(-42.6, F + 0.004, 148.2, 22.6, F + 0.016, 149.8, 'carpetRed', { collide: false, cast: false });
  for (const x of [-38, -30, -22, -14, 8, 16]) { B.box(x - 0.6, F, 151.5, x + 0.6, F + 2.5, 151.6, 'woodDark', { collide: false, cast: false }); B.box(x + 0.4, F + 1.0, 151.44, x + 0.48, F + 1.08, 151.5, 'brass', { collide: false, cast: false }); sign([String(400 + Math.round((x + 42) / 2))], x - 0.95, F + 1.8, 151.48, Math.PI, 0.3, 0.16); }
  for (const x of [-38, -30, -22, -14, -6, 8, 16]) { B.box(x - 0.6, F, 146.4, x + 0.6, F + 2.5, 146.5, 'woodDark', { collide: false, cast: false }); B.box(x - 0.48, F + 1.0, 146.5, x - 0.4, F + 1.08, 146.56, 'brass', { collide: false, cast: false }); sign([String(401 + Math.round((x + 42) / 2))], x + 0.95, F + 1.8, 146.52, 0, 0.3, 0.16); }
  for (const x of [-34, -18, 12]) bench(x, F, 146.95, 0);
  I('cooler', 'white', 20.5, F, 151.4); P.addCyl(20.5, 151.4, 0.25, F, F + 1.4, 'cooler');
  for (const x of [-34, -10, 14]) B.light(x, F + 3.2, 149, 0xffe6c4, 10, 9, 'cannon4');
  // Office 416: a rug, two chairs for callers, a sofa, cabinets, a second desk for the staffer, a lamp and the post
  B.box(-8.6, F + 0.004, 157.2, -0.6, F + 0.014, 164.8, 'carpetRed', { collide: false, cast: false });
  for (const x of [-5.6, -3.4]) B.instance('chair', G.chair, 'leather', x, F, 158.7, 0);
  B.instance('sofa', G.sofa, 'leather', -9.35, F, 156.4, Math.PI / 2); P.addBox(-9.9, F, 155.3, -8.9, F + 0.6, 157.5, 'sofa');
  I('sideTable', 'walnut', -9.3, F, 158.3); P.addCyl(-9.3, 158.3, 0.3, F, F + 0.65, 'table');
  for (let i = 0; i < 3; i++) I('cabinet', 'paint', 7.45, F, 159.6 + i * 0.55, -Math.PI / 2);
  P.addBox(7.1, F, 159.3, 7.8, F + 1.35, 161.2, 'cabinets');
  B.instance('desk', G.desk, 'woodDark', 4.6, F, 156.2, Math.PI); B.instance('chair', G.chair, 'leather', 4.6, F, 156.82, Math.PI); P.addCyl(4.6, 156.2, 0.5, F, F + 0.8, 'desk');
  B.instance('shelf', G.shelf, 'woodDark', 1.2, F, 165.4, Math.PI); B.instance('books', G.books, 'fabricRed', 1.2, F, 165.4, Math.PI); P.addBox(0.3, F, 165.0, 2.1, F + 2.3, 165.8, 'shelf');
  I('lampBase', 'brass', -6.6, F + 0.06, 160.4, 0, 1, false); I('lampShade', 'lampGlow', -6.6, F + 0.06, 160.4, 0, 1, false);
  B.box(-3.6, F + 0.84, 160.4, -3.0, F + 0.9, 160.85, 'paper', { collide: false, cast: false }); B.box(-2.9, F + 0.84, 160.3, -2.4, F + 0.87, 160.7, 'paper', { collide: false, cast: false });
  I('rack', 'brass', -9.2, F, 152.9); I('coat', 'fabricBlue', -9.2, F, 152.9, 0.7, 1, false);
  B.box(-9.95, F + 1.2, 161, -9.9, F + 2.6, 163.4, 'gold', { collide: false, cast: false }); B.box(-9.9, F + 1.3, 161.1, -9.86, F + 2.5, 163.3, 'paper', { collide: false, cast: false });
}
