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

  // ==== the third pass: what the long rooms were still missing
  const pilZ = (x, z0, z1, x1, y0, h, mat = 'marbleWall', cap = 'gold') => { B.box(Math.min(x, x1), y0, z0, Math.max(x, x1), y0 + h, z1, mat, { collide: false }); const e = 0.05; B.box(Math.min(x, x1) - (x1 > x ? 0 : e), y0 + h - 0.22, z0 - e, Math.max(x, x1) + (x1 > x ? e : 0), y0 + h, z1 + e, cap, { collide: false, cast: false }); B.box(Math.min(x, x1) - (x1 > x ? 0 : e), y0, z0 - e, Math.max(x, x1) + (x1 > x ? e : 0), y0 + 0.28, z1 + e, mat, { collide: false, cast: false }); };
  const pilX = (z, x0, x1, z1, y0, h, mat = 'marbleWall', cap = 'gold') => { B.box(x0, y0, Math.min(z, z1), x1, y0 + h, Math.max(z, z1), mat, { collide: false }); const e = 0.05; B.box(x0 - e, y0 + h - 0.22, Math.min(z, z1) - (z1 > z ? 0 : e), x1 + e, y0 + h, Math.max(z, z1) + (z1 > z ? e : 0), cap, { collide: false, cast: false }); B.box(x0 - e, y0, Math.min(z, z1) - (z1 > z ? 0 : e), x1 + e, y0 + 0.28, Math.max(z, z1) + (z1 > z ? e : 0), mat, { collide: false, cast: false }); };
  const sconce = (x, y, z, ry) => B.instance('sconce', G.sconce, 'brass', x, y, z, ry, 1, 1, 1, false);
  const sealTex = (ring, mid, { bg = '#1b2a4a', fg = '#e2c57a' } = {}) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = fg; x.beginPath(); x.arc(256, 256, 254, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(256, 256, 238, 0, 7); x.fill();
    x.strokeStyle = fg; x.lineWidth = 4; x.beginPath(); x.arc(256, 256, 170, 0, 7); x.stroke();
    x.fillStyle = fg; x.font = 'bold 30px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = ring.split(''), span = Math.PI * 1.7; chars.forEach((ch, i) => { const a = -Math.PI / 2 - span / 2 + span * (i + 0.5) / chars.length; x.save(); x.translate(256 + Math.cos(a) * 204, 256 + Math.sin(a) * 204); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); });
    // a star and a laurel of dots inside
    x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 46 : 110, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(256 + Math.cos(a) * r, 236 + Math.sin(a) * r); } x.closePath(); x.fill();
    for (let i = 0; i < 26; i++) { const a = Math.PI * 0.15 + i * Math.PI * 0.7 / 25; for (const sd of [-1, 1]) { x.beginPath(); x.ellipse(256 + sd * Math.cos(a) * 150, 256 + Math.sin(a) * 150, 9, 5, sd * a, 0, 7); x.fill(); } }
    x.font = 'bold 34px Georgia, serif'; x.fillText(mid, 256, 384);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const disc = (tex, x, y, z, ry, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.25 })); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m); };
  const frieze = (text, x, y, z, ry, w, h, { bg = '#d8cfbf', fg = '#5a4a32' } = {}) => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.font = `bold ${Math.round(c.height * 0.55)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height * 0.54); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, c.width, 3); g.fillRect(0, c.height - 3, c.width, 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m); };

  // ---- the Senate Corridor: pilasters between the portraits, portraits on the south wall too, sconces, beams across the ceiling
  { const N = -26.4, S = -31.6, doorsN = [9, -22], doorsS = [0], picsN = [-34, -27, -10, -4, 14, 20], picsS = [-34, -24, -18, 9, 18];
    const clear = (x, doors, pics) => doors.every((d) => Math.abs(x - d) > 2.4) && pics.every((p) => Math.abs(x - p) > 1.1);
    for (let x = -37; x <= 23; x += 3.5) { if (clear(x, doorsN, picsN)) pilZ(x - 0.28, N - 0.16, N, x + 0.28, Y, 6); }
    for (let x = -37; x <= 23; x += 3.5) { if (clear(x, doorsS, [...picsS, -30.5, -14, -4, 4.5, 13.5])) pilZ(x - 0.28, S, S + 0.16, x + 0.28, Y, 6); }
    for (const x of picsS) portrait(x, Y + 3.2, S + 0.05, 0, 80 + x);
    for (const x of picsN) { sconce(x - 1.15, Y + 3.5, N - 0.02, Math.PI); sconce(x + 1.15, Y + 3.5, N - 0.02, Math.PI); }
    for (const x of picsS) { sconce(x - 1.15, Y + 3.5, S + 0.02, 0); sconce(x + 1.15, Y + 3.5, S + 0.02, 0); }
    for (let x = -34; x <= 22; x += 4) B.box(x - 0.18, Y + 5.72, S, x + 0.18, Y + 6, N, 'white', { collide: false, cast: false });
    B.box(-37.6, Y + 5.86, S, 23.6, Y + 6, S + 0.2, 'gold', { collide: false, cast: false }); B.box(-37.6, Y + 5.86, N - 0.2, 23.6, Y + 6, N, 'gold', { collide: false, cast: false });
  }

  // ---- the Senate: the chamber's seal above the chair, pilasters with gilt capitals round the walls, portraits between them, a public gallery over the door
  { const W = -3.6, E = 21.6, Nw = -55.6, Sw = -32.4, H = 10;
    disc(sealTex('THE SENATE \u00b7 IN COUNCIL ASSEMBLED \u00b7', 'SENATUS'), 9, Y + 6.4, Nw + 0.04, 0, 1.55);
    B.box(7.2, Y + 4.55, Nw, 10.8, Y + 4.7, Nw + 0.12, 'gold', { collide: false, cast: false });
    for (const sx of [5.6, 12.4]) { B.box(sx - 0.7, Y + 2.2, Nw, sx + 0.7, Y + 8.8, Nw + 0.08, 'velvetBlue', { collide: false, cast: false }); B.box(sx - 0.78, Y + 8.6, Nw, sx + 0.78, Y + 8.95, Nw + 0.14, 'gold', { collide: false, cast: false }); }
    for (let z = -53; z <= -35; z += 4.5) { pilZ(W, z - 0.3, z + 0.3, W + 0.2, Y, H, 'woodDark', 'gold'); pilZ(E, z - 0.3, z + 0.3, E - 0.2, Y, H, 'woodDark', 'gold'); }
    for (let z = -50.75; z <= -37; z += 4.5) { portrait(W + 0.06, Y + 4.4, z, Math.PI / 2, 90 + z); portrait(E - 0.06, Y + 4.4, z, -Math.PI / 2, 120 + z); sconce(W + 0.02, Y + 3.0, z - 1.3, Math.PI / 2); sconce(E - 0.02, Y + 3.0, z + 1.3, -Math.PI / 2); }
    B.box(W, Y + H - 0.5, Nw, E, Y + H - 0.2, Nw + 0.25, 'gold', { collide: false, cast: false });
    // the gallery: a deck on corbels, a balustrade, two rows of benches for the public
    const gz = Sw - 2.0, gy = Y + 4.4;
    B.box(W, gy, gz, E, gy + 0.22, Sw, 'woodDark', { collide: false });
    B.box(W, gy - 0.06, gz - 0.06, E, gy + 0.02, gz + 0.1, 'gold', { collide: false, cast: false });
    for (let x = -1.5; x <= 20; x += 3) B.box(x - 0.15, gy - 0.9, gz + 0.1, x + 0.15, gy, Sw, 'woodDark', { collide: false, cast: false });
    for (let x = W + 0.2; x <= E - 0.15; x += 0.32) B.instance('p3:bal', () => merge([cy(0.045, 0.06, 0.12, 0, 0.06, 0, 8), cy(0.035, 0.05, 0.55, 0, 0.4, 0, 8), cy(0.05, 0.035, 0.12, 0, 0.74, 0, 8)]), 'woodDark', x, gy + 0.22, gz + 0.08, 0, 1, 1, 1, false);
    B.box(W, gy + 1.02, gz, E, gy + 1.1, gz + 0.16, 'walnut', { collide: false, cast: false });
    for (const row of [0, 1]) for (let x = -1.2; x <= 19.5; x += 2.6) B.instance('bench', G.bench, 'woodDark', x, gy + 0.22, gz + 0.65 + row * 0.75, Math.PI);
  }

  // ---- the High Court: its seal over the bench between red drapes, and the line cut over the bench
  { const Nw = -55.6;
    disc(sealTex('THE HIGH COURT \u00b7 OF THE REPUBLIC \u00b7', 'JUSTICE', { bg: '#3a1d14' }), -22, Y + 4.7, Nw + 0.05, 0, 1.3);
    for (const [a, b] of [[-26.6, -24.6], [-19.4, -17.4]]) { B.box(a, Y + 0.6, Nw, b, Y + 7.6, Nw + 0.1, 'damaskRed', { collide: false, cast: false }); B.box(a + 0.1, Y + 2.6, Nw + 0.1, b - 0.1, Y + 2.75, Nw + 0.18, 'gold', { collide: false, cast: false }); }
    B.box(-27, Y + 7.4, Nw, -17, Y + 8.0, Nw + 0.22, 'damaskRed', { collide: false, cast: false }); B.box(-27.05, Y + 7.95, Nw, -16.95, Y + 8.1, Nw + 0.26, 'gold', { collide: false, cast: false });
    frieze('NO ONE ABOVE THE LAW \u00b7 NO ONE BENEATH IT', -22, Y + 8.5, Nw + 0.04, 0, 13, 0.55);
    for (const x of [-30, -14]) { sconce(x, Y + 3.4, Nw + 0.02, 0); }
  }

  // ---- the Caucus Room: the party's past leaders on the side walls, with sconces
  { for (const z of [48.5, 56.5]) { portrait(-39.55, Y + 2.9, z, Math.PI / 2, 140 + z); sconce(-39.58, Y + 2.7, z - 1.2, Math.PI / 2); sconce(-39.58, Y + 2.7, z + 1.2, Math.PI / 2); }
    for (const z of [47.5, 57]) { portrait(-22.45, Y + 2.9, z, -Math.PI / 2, 170 + z); }
    B.box(-39.6, Y + 2.05, 44.4, -39.56, Y + 2.1, 61.6, 'woodDark', { collide: false, cast: false }); B.box(-22.44, Y + 2.05, 44.4, -22.4, Y + 2.1, 61.6, 'woodDark', { collide: false, cast: false });
  }

  // ---- the Situation Room: a row of clocks over the screens, one for each foreign capital and one for home, kept to the hour
  if (YB != null) { const cities = [['HOLT', -2], ['LOWBRIDGE', -1], ['WINTERKIRK', 0], ['ESOPUS', 0], ['SEFET', 0], ['CULM', 1], ['VARA', 2]];
    B.worldClocks = [];
    const hg = new THREE.BoxGeometry(0.018, 0.1, 0.008).translate(0, 0.045, 0.045), mg = new THREE.BoxGeometry(0.012, 0.15, 0.008).translate(0, 0.07, 0.05);
    const hm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
    cities.forEach(([name, off], i) => { const x = -48.3 + i * 2.1, y = YB + 3.72, z = -26.31;
      I('clockRim', 'brass', x, y, z, 0, 0.45, false); I('clockFace', name === 'ESOPUS' ? 'paper' : 'white', x, y, z, 0, 0.45, false);
      const h = new THREE.Mesh(hg, hm), m = new THREE.Mesh(mg, hm); for (const k of [h, m]) { k.position.set(x, y, z); B.extra.push(k); }
      B.worldClocks.push({ h, m, off });
      const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#0b1218'; g.fillRect(0, 0, 256, 48); g.fillStyle = name === 'ESOPUS' ? '#ffd27a' : '#cfe6f2'; g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 26);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.17), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); lab.position.set(x, YB + 3.4, z + 0.01); lab.matrixAutoUpdate = false; lab.updateMatrix(); B.extra.push(lab); });
  }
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

// more pieces for homes and shops
Object.assign(FG, {
  piano: () => merge([bx(1.5, 1.2, 0.6, 0, 0.6, 0), bx(1.5, 0.06, 0.3, 0, 0.72, 0.42), bx(0.06, 0.7, 0.3, -0.72, 0.35, 0.42), bx(0.06, 0.7, 0.3, 0.72, 0.35, 0.42), bx(1.4, 0.4, 0.04, 0, 1.0, 0.31)]),
  keys: () => bx(1.3, 0.02, 0.16, 0, 0.76, 0.48),
  stool: () => merge([cy(0.18, 0.18, 0.05, 0, 0.66, 0, 14), ...[0, 1, 2, 3].map((i) => bx(0.035, 0.64, 0.035, Math.cos(i * 1.57 + 0.78) * 0.13, 0.32, Math.sin(i * 1.57 + 0.78) * 0.13))]),
  barStool: () => merge([cy(0.19, 0.19, 0.06, 0, 0.78, 0, 14), cy(0.03, 0.03, 0.76, 0, 0.38, 0, 8), cy(0.2, 0.22, 0.03, 0, 0.015, 0, 14), new THREE.TorusGeometry(0.15, 0.012, 6, 16).rotateX(Math.PI / 2).translate(0, 0.32, 0)]),
  sideboard: () => merge([bx(1.8, 0.85, 0.5, 0, 0.475, 0), bx(1.86, 0.04, 0.54, 0, 0.92, 0), ...[-0.6, 0, 0.6].map((x) => bx(0.5, 0.6, 0.02, x, 0.5, 0.26))]),
  decanter: () => merge([lathe([[0.001, 0], [0.07, 0], [0.08, 0.08], [0.05, 0.18], [0.02, 0.22], [0.02, 0.27], [0.001, 0.27]], 12).translate(-0.25, 0.94, 0), lathe([[0.001, 0], [0.06, 0], [0.07, 0.1], [0.03, 0.2], [0.02, 0.26], [0.001, 0.26]], 12).translate(0.05, 0.94, 0)]),
  pillow: () => bx(0.65, 0.14, 0.38, 0, 0.07, 0),
  dresser: () => merge([bx(1.4, 0.9, 0.5, 0, 0.45, 0), ...[0.2, 0.45, 0.7].map((y) => bx(1.3, 0.02, 0.02, 0, y, 0.26))]),
  kettle: () => merge([lathe([[0.001, 0], [0.11, 0], [0.12, 0.08], [0.09, 0.16], [0.03, 0.18], [0.001, 0.2]], 14), cy(0.015, 0.02, 0.12, 0.12, 0.1, 0, 6).rotateZ(-0.8)]),
  pots: () => merge([bx(1.6, 0.03, 0.03, 0, 0, 0), cy(0.12, 0.11, 0.16, -0.5, -0.3, 0, 14), cy(0.1, 0.09, 0.14, 0, -0.28, 0, 14), cy(0.14, 0.12, 0.08, 0.5, -0.25, 0, 14), cy(0.006, 0.006, 0.2, -0.5, -0.12, 0, 4), cy(0.006, 0.006, 0.2, 0, -0.12, 0, 4), cy(0.006, 0.006, 0.2, 0.5, -0.12, 0, 4)]),
  plates: () => merge([-0.6, -0.3, 0, 0.3, 0.6].map((x) => cy(0.12, 0.12, 0.015, x, 0.13, 0, 18).rotateX(Math.PI / 2 - 0.25))),
  bowl: () => merge([lathe([[0.001, 0], [0.08, 0], [0.16, 0.08], [0.17, 0.09], [0.001, 0.02]], 16), ...[[0, 0.1, 0], [0.07, 0.09, 0.03], [-0.06, 0.09, 0.04], [0.02, 0.1, -0.07]].map(([x, y, z]) => new THREE.SphereGeometry(0.05, 8, 6).translate(x, y, z))]),
  stove: () => merge([cy(0.32, 0.36, 0.9, 0, 0.55, 0, 18), cy(0.36, 0.36, 0.06, 0, 1.03, 0, 18), ...[0, 1, 2].map((i) => bx(0.05, 0.12, 0.05, Math.cos(i * 2.1) * 0.26, 0.06, Math.sin(i * 2.1) * 0.26)), cy(0.08, 0.08, 3.4, 0, 2.75, 0, 10)]),
  sack: () => merge([lathe([[0.001, 0], [0.24, 0], [0.27, 0.2], [0.24, 0.45], [0.12, 0.6], [0.06, 0.62], [0.001, 0.62]], 12)]),
  broom: () => merge([cy(0.015, 0.015, 1.3, 0, 0.9, 0, 6), bx(0.28, 0.3, 0.06, 0, 0.15, 0)]),
  bucket: () => merge([lathe([[0.001, 0], [0.13, 0], [0.16, 0.3], [0.155, 0.3], [0.125, 0.01], [0.001, 0.01]], 14)]),
  chalk: () => merge([bx(0.9, 1.2, 0.03, 0, 0, 0)]),
  chalkFrame: () => merge([bx(0.98, 0.05, 0.05, 0, 0.62, 0.01), bx(0.98, 0.05, 0.05, 0, -0.62, 0.01), bx(0.05, 1.28, 0.05, -0.47, 0, 0.01), bx(0.05, 1.28, 0.05, 0.47, 0, 0.01)]),
  bolts: () => merge(Array.from({ length: 8 }, (_, i) => cy(0.09, 0.09, 0.9, -0.7 + (i % 4) * 0.22, 0.85 + Math.floor(i / 4) * 0.17, 0, 12).rotateX(Math.PI / 2))),
  hatStand: () => merge([cy(0.02, 0.02, 1.7, 0, 0.85, 0, 6), cy(0.22, 0.22, 0.03, 0, 0.015, 0, 12), ...[0, 1, 2].map((i) => cy(0.16, 0.16, 0.02, Math.cos(i * 2.1) * 0.18, 1.45 + i * 0.08, Math.sin(i * 2.1) * 0.18, 14)), ...[0, 1, 2].map((i) => cy(0.09, 0.1, 0.1, Math.cos(i * 2.1) * 0.18, 1.51 + i * 0.08, Math.sin(i * 2.1) * 0.18, 12))]),
  globe: () => merge([cy(0.2, 0.25, 0.04, 0, 0.02, 0, 14), cy(0.025, 0.025, 0.7, 0, 0.37, 0, 8), new THREE.TorusGeometry(0.29, 0.015, 6, 24).translate(0, 1.0, 0)]),
  globeBall: () => new THREE.SphereGeometry(0.27, 20, 14).translate(0, 1.0, 0),
  vise: () => merge([bx(0.2, 0.14, 0.14, 0, 0.07, 0), bx(0.04, 0.12, 0.14, 0.12, 0.08, 0), cy(0.012, 0.012, 0.3, 0.2, 0.08, 0, 6).rotateZ(Math.PI / 2)]),
  ladder: () => merge([bx(0.05, 2.6, 0.05, -0.22, 1.3, 0), bx(0.05, 2.6, 0.05, 0.22, 1.3, 0), ...Array.from({ length: 8 }, (_, k) => bx(0.44, 0.03, 0.04, 0, 0.25 + k * 0.32, 0))]).rotateX(-0.22),
  showcase: () => merge([bx(1.6, 0.8, 0.6, 0, 0.4, 0)]),
  showGlass: () => bx(1.56, 0.5, 0.56, 0, 1.05, 0),
  inkwells: () => merge([cy(0.035, 0.04, 0.05, -0.5, 0.025, 0, 10), cy(0.035, 0.04, 0.05, 0.5, 0.025, 0, 10), cy(0.004, 0.004, 0.2, -0.48, 0.1, 0, 4).rotateZ(0.3), bx(0.22, 0.005, 0.3, 0, 0.003, 0), bx(0.22, 0.005, 0.3, -0.25, 0.003, 0.05)]),
  mat: () => bx(1.4, 0.015, 0.8, 0, 0.008, 0),
  pastry: () => merge([bx(1.0, 0.04, 0.45, 0, 0.02, 0)]),
  pastryGlass: () => bx(0.98, 0.34, 0.43, 0, 0.21, 0),
  buns: () => merge(Array.from({ length: 10 }, (_, i) => new THREE.SphereGeometry(0.055, 8, 6).scale(1, 0.6, 1).translate(-0.38 + (i % 5) * 0.19, 0.07, -0.08 + Math.floor(i / 5) * 0.17))),
  checkers: () => bx(0.4, 0.01, 0.4, 0, 0, 0),
});

// ---- the Residence: a home lived in
export function furnishResidence(B, Y0) {
  const P = B.phys;
  const I = (k, mat, x, y, z, ry = 0, s = 1, cast = true) => B.instance(K(k), FG[k], mat, x, y, z, ry, s, s, s, cast);
  const lampTable = (x, z) => { I('sideTable', 'walnut', x, Y0, z); I('lampBase', 'brass', x, Y0, z, 0, 1, false); I('lampShade', 'lampGlow', x, Y0, z, 0, 1, false); P.addCyl(x, z, 0.3, Y0, Y0 + 0.65, 'table'); };
  // the sitting room: a second armchair to the fire, lamps by the sofa, a mirror and a clock on the mantel, two chandeliers
  B.instance('armchair', G.armchair, 'leather', 229.1, Y0, -28.2, Math.PI / 2); P.addCyl(229.1, -28.2, 0.5, Y0, Y0 + 0.9, 'chair');
  lampTable(230.3, -30.3); lampTable(233.7, -30.3);
  B.box(241.54, 2.0, -31.1, 241.6, 3.3, -28.9, 'giltSoft', { collide: false, cast: false }); B.box(241.48, 2.08, -31.0, 241.54, 3.22, -29.0, 'mirror', { collide: false, cast: false });   // hung on the east wall (its face at 241.6), not 4 cm off it
  B.box(240.95, 1.62, -30.2, 241.15, 1.92, -29.8, 'walnut', { collide: false }); B.box(240.93, 1.72, -30.08, 240.95, 1.86, -29.92, 'white', { collide: false, cast: false });
  for (const [x, z] of [[225, -27.5], [232, -28.6]]) { B.instance('chFrame', G.chandelierFrame, 'brass', x, Y0 + 4.2 - 0.84, z, 0, 0.6, 0.6, 0.6, false); B.instance('chBulbs', G.chandelierBulbs, 'lampGlow', x, Y0 + 4.2 - 0.84, z, 0, 0.6, 0.6, 0.6, false); }
  // a runner from the door, a coat stand and umbrellas, palms at the windows
  B.box(228.4, Y0 + 0.002, -24.8, 229.6, Y0 + 0.014, -20.5, 'carpetRed', { collide: false, cast: false });
  I('rack', 'brass', 227.2, Y0, -20.8); I('coat', 'fabricBlue', 227.2, Y0, -20.8, 0.6, 1, false); I('coat', 'leatherBrown', 227.2, Y0, -20.8, 2.6, 1, false); P.addCyl(227.2, -20.8, 0.3, Y0, Y0 + 1.8, 'rack');
  I('umbrella', 'black', 230.8, Y0, -20.7); P.addCyl(230.8, -20.7, 0.15, Y0, Y0 + 0.6, 'stand');
  orangeTub(B, P, 221.0, Y0, -20.9); orangeTub(B, P, 241.2, Y0, -20.9);
  // the piano against the west wall, and its stool
  I('piano', 'ebony', 220.75, Y0, -23.4, Math.PI / 2); I('keys', 'white', 220.75, Y0, -23.4, Math.PI / 2, 1, false); I('stool', 'ebony', 221.85, Y0, -23.4); P.addBox(220.4, Y0, -24.2, 221.15, Y0 + 1.25, -22.6, 'piano');
  // a sideboard with the decanters by the dining table; a bookcase by the desk
  I('sideboard', 'walnut', 220.7, Y0, -30.2, Math.PI / 2); I('decanter', 'glass', 220.7, Y0, -30.2, Math.PI / 2, 1, false); P.addBox(220.4, Y0, -31.1, 220.8, Y0 + 0.95, -29.3, 'sideboard');
  B.instance('shelf', G.shelf, 'woodDark', 241.4, Y0, -24.6, -Math.PI / 2); B.instance('books', G.books, 'leatherGreen', 241.4, Y0, -24.6, -Math.PI / 2); P.addBox(241.0, Y0, -25.5, 241.8, Y0 + 2.4, -23.7, 'shelf');
  // the bedroom: pillows and a coverlet on the bed, a bench at its foot, a rug, a dresser with a looking glass, a second nightstand
  for (const x of [222.0, 223.5]) I('pillow', 'white', x, Y0 + 0.55, -41.0);
  B.box(220.95, Y0 + 0.55, -40.6, 224.55, Y0 + 0.6, -37.45, 'velvetRed', { collide: false }); B.box(220.95, Y0 + 0.1, -37.5, 224.55, Y0 + 0.6, -37.44, 'velvetRed', { collide: false, cast: false });
  B.instance('bench', G.bench, 'walnut', 222.75, Y0, -36.95, Math.PI, 0.8, 1, 1); P.addBox(221.9, Y0, -37.25, 223.6, Y0 + 0.5, -36.65, 'bench');
  B.box(225.0, Y0 + 0.002, -40.2, 227.4, Y0 + 0.012, -37.0, 'carpetGreen', { collide: false, cast: false });
  I('dresser', 'walnut', 229.55, Y0, -38.4, -Math.PI / 2); P.addBox(229.2, Y0, -39.1, 229.9, Y0 + 0.9, -37.7, 'dresser');
  B.box(229.86, 1.2, -39.0, 229.9, 2.4, -37.8, 'giltSoft', { collide: false, cast: false }); B.box(229.8, 1.27, -38.93, 229.86, 2.33, -37.87, 'mirror', { collide: false, cast: false });
  I('vase', 'white', 229.55, Y0 + 0.9, -37.9, 0, 0.6, false);
  B.box(220.42, Y0, -41.5, 220.98, Y0 + 0.6, -40.9, 'woodDark'); B.light(220.7, 0.9, -41.2, 0xffd6a0, 2, 3, 'home');
  B.instance('chair', G.chair, 'leather', 229.1, Y0, -41.0, -Math.PI * 0.75); P.addCyl(229.1, -41.0, 0.35, Y0, Y0 + 0.9, 'chair');
  // the kitchen: an icebox, the kettle on the stove, pots on a rail, plates on a rack, fruit on the table
  B.box(241.2, Y0, -36.6, 241.9, Y0 + 1.45, -35.3, 'white'); B.box(241.17, Y0 + 0.8, -36.5, 241.2, Y0 + 0.84, -36.3, 'silver', { collide: false, cast: false });
  I('kettle', 'iron', 235.0, Y0 + 0.97, -41.1, 0, 1, false);
  I('pots', 'copper', 235.3, Y0 + 2.4, -41.5, 0, 1, false);
  B.box(238.1, 1.75, -41.6, 241.5, 1.79, -41.3, 'woodDark', { collide: false, cast: false }); I('plates', 'white', 239.8, 1.66, -41.45, 0, 1, false);
  I('bowl', 'paint', 238.2, Y0 + 0.78, -37.4, 0, 1, false);
}

// ---- the shops: what every shop has (a mat at the door, a stool behind the counter, an umbrella stand, a chalkboard)
// and what each trade has besides
export function furnishShop(B, M, kind, O, x0, x1, z0, z1, cx0, cx1, cz) {
  const P = B.phys;
  const I = (k, mat, x, y, z, ry = 0, s = 1, cast = true) => B.instance(K(k), FG[k], mat, x, y, z, ry, s, s, s, cast);
  const board = (x, y, z, ry) => { I('chalk', 'black', x, y, z, ry, 1, false); I('chalkFrame', 'woodDark', x, y, z, ry, 1, false); };
  I('mat', kind === 'bank' ? 'carpetRed' : 'burlap', O.x, 0, O.z + 0.75, 0, 1, false);
  I('stool', 'woodDark', cx1 - 0.35, 0, cz + 1.25);
  { const ux = O.x - (kind === 'chemist' ? 1.3 : 1.55), uz = O.z + (kind === 'chemist' ? 2.3 : 1.3); I('umbrella', 'black', ux, 0, uz); P.addCyl(ux, uz, 0.14, 0, 0.6, 'stand'); }
  if (kind !== 'bank' && kind !== 'books') board(x1 - 0.09, 2.3, O.z + 9.5, -Math.PI / 2);
  if (kind === 'grocer' || kind === 'general') {
    for (const [x, z, r] of [[x1 - 0.7, O.z + 2.6, 0], [x1 - 0.7, O.z + 3.3, 1], [x1 - 1.35, O.z + 2.9, 2], [x1 - 0.75, O.z + 2.95, 0.5]]) I('sack', 'burlap', x, r === 0.5 ? 0.55 : 0, z, r);
    P.addBox(x1 - 1.7, 0, O.z + 2.2, x1 - 0.3, 1.1, O.z + 3.7, 'sacks');
    I('pastry', 'woodDark', cx0 + 2.0, 1.06, cz - 0.05); I('buns', 'burlap', cx0 + 2.0, 1.06, cz - 0.05, 0, 1, false);
  }
  if (kind === 'general') { // the stove in the middle, the chairs round it and a game on a barrel
    const sx = O.x + 3.2, sz = O.z + 7.2; I('stove', 'iron', sx, 0, sz); P.addCyl(sx, sz, 0.42, 0, 1.2, 'stove'); B.light(sx, 0.6, sz, 0xff8a3a, 3, 4, null);
    for (const [dx, dz, ry] of [[-1.1, 0.3, Math.PI / 2 - 0.3], [0.2, 1.2, Math.PI + 0.2]]) B.instance('chair', G.chair, 'woodDark', sx + dx, 0, sz + dz, ry);
    const bx2 = sx - 0.6, bz2 = sz + 1.6; B.instance('si:barrelG', () => merge([cy(0.36, 0.3, 0.9, 0, 0.45, 0, 16)]), 'wood', bx2, 0, bz2); I('checkers', 'checker', bx2, 0.91, bz2, 0.3, 1, false); P.addCyl(bx2, bz2, 0.37, 0, 0.9, 'prop');
    for (const z of [O.z + 4.6, O.z + 4.9, O.z + 5.2]) I('broom', 'burlap', x1 - 0.2, 0, z, 0.15);
  }
  if (kind === 'cafe') {
    for (const x of [cx0 + 1.0, cx1 - 1.0]) { I('barStool', 'brass', x, 0, cz - 0.95); P.addCyl(x, cz - 0.95, 0.22, 0, 0.8, 'stool'); }
    I('pastry', 'woodDark', cx0 + 2.8, 1.06, cz - 0.05, 0, 0.9); I('pastryGlass', 'glass', cx0 + 2.8, 1.06, cz - 0.05, 0, 0.9, false); I('buns', 'giltSoft', cx0 + 2.8, 1.06, cz - 0.05, 0, 0.9, false);
    I('rack', 'brass', O.x + 1.6, 0, O.z + 1.4); I('coat', 'fabricRed', O.x + 1.6, 0, O.z + 1.4, 0.4, 1, false); P.addCyl(O.x + 1.6, O.z + 1.4, 0.3, 0, 1.8, 'rack');
    I('newsRack', 'woodDark', x1 - 0.45, 0, O.z + 5, -Math.PI / 2); I('papers', 'paper', x1 - 0.45, 0, O.z + 5, -Math.PI / 2, 1, false); P.addBox(x1 - 0.8, 0, O.z + 4.55, x1 - 0.1, 1.2, O.z + 5.45, 'rack');
    orangeTub(B, P, x0 + 0.6, 0, O.z + 12.6);
  }
  if (kind === 'cloth') {
    const tx = O.x + 3.0, tz = O.z + 7.0; B.box(tx - 1.2, 0.78, tz - 0.5, tx + 1.2, 0.84, tz + 0.5, 'walnut', { collide: false }); B.box(tx - 1.1, 0, tz - 0.4, tx + 1.1, 0.78, tz + 0.4, 'walnut', { collide: false }); P.addBox(tx - 1.2, 0, tz - 0.5, tx + 1.2, 0.84, tz + 0.5, 'table');
    I('bolts', 'fabricBlue', tx, 0, tz - 0.1, 0, 1, false); B.box(tx - 0.3, 0.84, tz + 0.05, tx + 0.6, 0.85, tz + 0.4, 'fabricRed', { collide: false, cast: false });
    // a fitting room with its curtain
    B.box(x0, 0, z1 - 5.2, x0 + 1.6, 2.4, z1 - 5.14, 'walnut'); B.box(x0 + 1.54, 0.05, z1 - 5.14, x0 + 1.6, 2.4, z1 - 3.4, 'velvetRed', { collide: true }); B.box(x0 + 1.5, 2.4, z1 - 5.2, x0 + 1.62, 2.45, z1 - 3.4, 'brass', { collide: false, cast: false });
    I('hatStand', 'brass', x1 - 0.7, 0, O.z + 4.5); I('hatStand', 'brass', x1 - 0.7, 0, O.z + 8.6); P.addCyl(x1 - 0.7, O.z + 4.5, 0.25, 0, 1.7, 'stand'); P.addCyl(x1 - 0.7, O.z + 8.6, 0.25, 0, 1.7, 'stand');
    B.instance('armchair', G.armchair, 'velvetBlue', O.x + 4.5, 0, O.z + 10.8, -Math.PI / 2);
  }
  if (kind === 'books') {
    B.instance('armchair', G.armchair, 'leatherGreen', O.x + 3.6, 0, O.z + 4.2, Math.PI); P.addCyl(O.x + 3.6, O.z + 4.2, 0.5, 0, 0.9, 'chair');
    I('sideTable', 'walnut', O.x + 2.6, 0, O.z + 4.4); I('lampBase', 'brass', O.x + 2.6, 0, O.z + 4.4, 0, 1, false); I('lampShade', 'lampGlow', O.x + 2.6, 0, O.z + 4.4, 0, 1, false);
    I('globe', 'brass', O.x + 2.4, 0, O.z + 8.8); I('globeBall', 'plasterBlue', O.x + 2.4, 0, O.z + 8.8, 0.4, 1, false); P.addCyl(O.x + 2.4, O.z + 8.8, 0.3, 0, 1.3, 'globe');
    I('newsRack', 'woodDark', O.x + 1.6, 0, O.z + 1.5, 0); I('papers', 'paper', O.x + 1.6, 0, O.z + 1.5, 0, 1, false); P.addBox(O.x + 1.15, 0, O.z + 1.3, O.x + 2.05, 1.2, O.z + 1.7, 'rack');
  }
  if (kind === 'hardware') {
    const wx = x1 - 0.55; B.box(wx - 0.45, 0.85, O.z + 5, wx + 0.45, 0.92, O.z + 8.4, 'wood', { collide: false }); B.box(wx - 0.4, 0, O.z + 5.1, wx + 0.4, 0.85, O.z + 8.3, 'woodDark', { collide: false }); P.addBox(wx - 0.45, 0, O.z + 5, wx + 0.45, 0.92, O.z + 8.4, 'bench');
    I('vise', 'iron', wx - 0.25, 0.92, O.z + 5.6, Math.PI / 2, 1, false);
    I('ladder', 'wood', x1 - 0.35, 0, O.z + 10.2, -Math.PI / 2);
    for (let k = 0; k < 5; k++) I('bucket', 'silver', O.x + 2.2 + (k % 3) * 0.36, Math.floor(k / 3) * 0.3, O.z + 11.2);
    for (const z of [O.z + 3.6, O.z + 3.85, O.z + 4.1]) I('broom', 'burlap', x1 - 0.2, 0, z, 0.15);
    for (const [x, z] of [[O.x + 3.4, O.z + 2.6], [O.x + 3.9, O.z + 2.7]]) I('sack', 'burlap', x, 0, z); P.addBox(O.x + 3.0, 0, O.z + 2.2, O.x + 4.3, 0.65, O.z + 3.1, 'sacks');
  }
  if (kind === 'chemist') {
    I('showcase', 'walnut', O.x + 3.4, 0, O.z + 6.5); I('showGlass', 'glass', O.x + 3.4, 0, O.z + 6.5, 0, 1, false); I('decanter', 'glass', O.x + 3.4, 0.86 - 0.94, O.z + 6.5, 0, 1, false); P.addBox(O.x + 2.6, 0, O.z + 6.2, O.x + 4.2, 1.3, O.z + 6.8, 'case');
    B.instance('bench', G.bench, 'walnut', x1 - 0.5, 0, O.z + 9.8, -Math.PI / 2); P.addBox(x1 - 0.8, 0, O.z + 8.8, x1 - 0.2, 0.5, O.z + 10.8, 'bench');
    B.instance('si:scaleC', () => merge([bx(0.4, 0.06, 0.3, 0, 0.03, 0), cy(0.02, 0.02, 0.4, 0, 0.26, 0, 8), bx(0.5, 0.02, 0.02, 0, 0.46, 0), cy(0.08, 0.08, 0.01, -0.24, 0.3, 0, 12), cy(0.08, 0.08, 0.01, 0.24, 0.3, 0, 12)]), 'brass', cx0 + 1.2, 1.06, cz, 0, 1, 1, 1, false);
    orangeTub(B, P, x1 - 0.6, 0, O.z + 12.5);
  }
  if (kind === 'bank') {
    // the clerks' desks behind the grille, the writing table with its inkwells, the rope for the queue, palms, a portrait
    for (const x of [O.x - 3.4, O.x - 1.0]) { B.instance('desk', G.desk, 'walnut', x, 0, z1 - 1.3, Math.PI); B.instance('chair', G.chair, 'leather', x, 0, z1 - 0.7, Math.PI); P.addCyl(x, z1 - 1.3, 0.5, 0, 0.8, 'desk'); }
    const tx = O.x + 3.4, tz = O.z + 6; B.box(tx - 0.9, 1.0, tz - 0.4, tx + 0.9, 1.06, tz + 0.4, 'marbleRouge', { collide: false }); B.box(tx - 0.8, 0, tz - 0.3, tx + 0.8, 1.0, tz + 0.3, 'walnut', { collide: false }); P.addBox(tx - 0.9, 0, tz - 0.4, tx + 0.9, 1.06, tz + 0.4, 'table'); I('inkwells', 'ebony', tx, 1.06, tz, 0, 1, false);
    const ry = cz - 1.7; for (const x of [O.x - 2.0, O.x + 0.2, O.x + 2.4]) I('post', 'brass', x, 0, ry);
    { const L = 2.2, g = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.9, 0), new THREE.Vector3(L / 2, 0.72, 0), new THREE.Vector3(L, 0.9, 0)]), 10, 0.02, 6); for (const x of [O.x - 2.0, O.x + 0.2]) B.instance('fur:rope22', g, 'velvetRed', x, 0, ry, 0, 1, 1, 1, false); }
    orangeTub(B, P, x0 + 0.6, 0, O.z + 1.4); orangeTub(B, P, x1 - 0.6, 0, O.z + 1.4);
    B.box(x1 - 0.08, 1.6, O.z + 8.4, x1 - 0.04, 3.4, O.z + 9.9, 'giltSoft', { collide: false, cast: false }); B.box(x1 - 0.1, 1.7, O.z + 8.5, x1 - 0.08, 3.3, O.z + 9.8, 'paint', { collide: false, cast: false });
  }
}
