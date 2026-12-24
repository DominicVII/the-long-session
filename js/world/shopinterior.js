// Walk-in shops. Every shop door on a town's high street opens: you step inside into a room fitted for its trade
// (a grocer's crates and scales, a cafe's tables and urn, a clothier's racks and mannequins, a bookseller's stacks
// and ladder, an ironmonger's pegboard and nail barrels, a chemist's drawers and coloured globes, a bank's brass
// grille, a general store's everything), lit by pendant lamps and the daylight through the window, with the keeper
// behind the counter and a customer or two. Talk to anyone; buy at the counter; the door takes you back out.
// One room per trade is built the first time it is needed, out of sight of the towns; each visit dresses it with
// the shop's own name and people.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from './kit.js';
import { G as F } from './furniture.js';
import { furnishShop } from './furnish.js';
import { interiorOf } from './towndetail.js';
import { keeperName } from '../game/cities.js';
import { bus, rng, sleep } from '../util.js';

const KINDS = ['grocer', 'cafe', 'cloth', 'books', 'hardware', 'chemist', 'bank', 'general', 'bakery', 'barber', 'butcher', 'watch', 'exchange', 'tavern', 'office', 'fancy'];   // each its own room: the last three were once built on top of one another
const LOOK = {
  grocer:   { floor: 'checker', wall: 'creamWall', dado: 'panel', ceil: 'ceiling', counter: 'woodDark', top: 'marbleWall' },
  cafe:     { floor: 'woodFloor', wall: 'plasterRed', dado: 'woodPanel', ceil: 'ceiling', counter: 'walnut', top: 'marbleWall' },
  cloth:    { floor: 'parquetV', wall: 'plasterSage', dado: 'panel', ceil: 'ceiling', counter: 'walnut', top: 'walnut' },
  books:    { floor: 'woodFloor', wall: 'damaskGreen', dado: 'woodPanel', ceil: 'ceiling', counter: 'woodDark', top: 'leatherGreen' },
  hardware: { floor: 'wood', wall: 'plaster', dado: 'woodPanel', ceil: 'ceiling', counter: 'woodDark', top: 'wood' },
  chemist:  { floor: 'checker', wall: 'creamWall', dado: 'panel', ceil: 'ceiling', counter: 'ebony', top: 'marbleWall' },
  bank:     { floor: 'marble', wall: 'marbleWall', dado: 'marbleRouge', ceil: 'ceiling', counter: 'walnut', top: 'marbleRouge' },
  general:  { floor: 'woodFloor', wall: 'plasterBlue', dado: 'woodPanel', ceil: 'ceiling', counter: 'woodDark', top: 'wood' },
  bakery:   { floor: 'checker', wall: 'creamWall', dado: 'woodPanel', ceil: 'ceiling', counter: 'walnut', top: 'marbleWall' },
  barber:   { floor: 'checker', wall: 'plasterSage', dado: 'panel', ceil: 'ceiling', counter: 'ebony', top: 'marbleWall' },
  butcher:  { floor: 'checker', wall: 'creamWall', dado: 'panel', ceil: 'ceiling', counter: 'woodDark', top: 'marbleWall' },
  watch:    { floor: 'parquetV', wall: 'damaskGreen', dado: 'woodPanel', ceil: 'ceiling', counter: 'walnut', top: 'velvetRed' },
  exchange: { floor: 'wood', wall: 'plaster', dado: 'woodPanel', ceil: 'ceiling', counter: 'woodDark', top: 'wood' },
  tavern:   { floor: 'woodFloor', wall: 'plasterRed', dado: 'woodPanel', ceil: 'ceiling', counter: 'walnut', top: 'walnut' },
  office:   { floor: 'woodFloor', wall: 'plasterSage', dado: 'panel', ceil: 'ceiling', counter: 'woodDark', top: 'leatherGreen' },
  fancy:    { floor: 'parquetV', wall: 'plasterBlue', dado: 'panel', ceil: 'ceiling', counter: 'walnut', top: 'marbleWall' },
};
const W = 12, D = 16, H = 4.4;
const BUILT = new Map();
let visit = null;
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);

// small coloured materials, made once
function paint(M, col, rough = 0.6, metal = 0) { const k = 'si:' + col.toString(16) + ':' + rough + ':' + metal; if (!M[k]) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal }); m.userData.uv = 1; m.name = k; M[k] = m; } return k; }
function daylight(M) { if (M['si:day']) return 'si:day';
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#dfe9f2'); g.addColorStop(0.55, '#c9d3d6'); g.addColorStop(0.6, '#8f8a80'); g.addColorStop(1, '#6d6860'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = 'rgba(120,110,100,0.5)'; for (let i = 0; i < 6; i++) x.fillRect(20 + i * 40, 90 + (i % 3) * 8, 26, 60);
  x.fillStyle = '#2a2a2a'; x.fillRect(0, 0, 256, 8); x.fillRect(0, 248, 256, 8); x.fillRect(124, 0, 8, 256); x.fillRect(0, 124, 256, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.2 }); m.userData.uv = 2.4; m.name = 'si:day'; M['si:day'] = m; return 'si:day'; }

function build(G, kind) {
  if (BUILT.has(kind)) return BUILT.get(kind);
  const i = KINDS.indexOf(kind), O = { x: -4000, z: 4000 + i * 60 }, L = LOOK[kind], M = G.M, B = new Builder(G.phys, M), R = rng('shop:' + kind);
  const x0 = O.x - W / 2, x1 = O.x + W / 2, z0 = O.z, z1 = O.z + D, key = 'shopin:' + kind;
  // the shell: floor, ceiling, walls with a dado, the shop front with its windows and door
  B.box(x0 - 0.3, -0.3, z0 - 0.3, x1 + 0.3, 0, z1 + 0.3, L.floor, { tag: 'floor', cast: false });
  B.box(x0 - 0.3, H, z0 - 0.3, x1 + 0.3, H + 0.3, z1 + 0.3, L.ceil, { cast: false });
  for (const [a, b, c, d] of [[x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0, x0, z1], [x1, z0, x1 + 0.3, z1]]) { B.box(a, 0, b, c, H, d, L.wall, { tag: 'wall' }); }
  // dado rail and panelling on three walls, a cornice under the ceiling
  B.box(x0, 0, z1 - 0.06, x1, 1.1, z1, L.dado, { collide: false, cast: false }); B.box(x0, 0, z0, x0 + 0.06, 1.1, z1, L.dado, { collide: false, cast: false }); B.box(x1 - 0.06, 0, z0, x1, 1.1, z1, L.dado, { collide: false, cast: false });
  for (const [a, b, c, d] of [[x0, z1 - 0.12, x1, z1], [x0, z0, x0 + 0.12, z1], [x1 - 0.12, z0, x1, z1]]) { B.box(a, 1.1, b, c, 1.16, d, 'giltSoft', { collide: false, cast: false }); B.box(a, H - 0.25, b, c, H, d, 'white', { collide: false, cast: false }); }
  // the front: windows either side of a glazed door
  const dw = 1.0; B.box(x0, 0, z0 - 0.3, O.x - dw, 0.8, z0, 'woodDark', { tag: 'wall' }); B.box(O.x + dw, 0, z0 - 0.3, x1, 0.8, z0, 'woodDark', { tag: 'wall' });
  B.box(x0, 0.8, z0 - 0.12, O.x - dw - 0.2, 3.4, z0 - 0.08, daylight(M), { collide: true, cast: false }); B.box(O.x + dw + 0.2, 0.8, z0 - 0.12, x1, 3.4, z0 - 0.08, daylight(M), { collide: true, cast: false });
  B.box(x0, 3.4, z0 - 0.3, x1, H, z0, 'woodDark', { tag: 'wall' }); B.box(O.x - dw - 0.2, 0, z0 - 0.3, O.x - dw, 3.4, z0, 'woodDark'); B.box(O.x + dw, 0, z0 - 0.3, O.x + dw + 0.2, 3.4, z0, 'woodDark');
  B.box(O.x - dw, 0, z0 - 0.26, O.x + dw, 2.7, z0 - 0.18, 'woodDark', { tag: 'wall' }); B.box(O.x - dw + 0.2, 1.0, z0 - 0.17, O.x + dw - 0.2, 2.5, z0 - 0.15, daylight(M), { collide: false, cast: false });
  B.box(O.x - 0.1, 1.2, z0 - 0.14, O.x + 0.1, 1.24, z0 - 0.04, 'brass', { collide: false, cast: false });
  // window display shelves inside the glass
  B.box(x0 + 0.3, 0.8, z0, O.x - dw - 0.3, 0.88, z0 + 0.9, L.counter, { collide: true }); B.box(O.x + dw + 0.3, 0.8, z0, x1 - 0.3, 0.88, z0 + 0.9, L.counter, { collide: true });
  // pendant lamps
  const lamps = [[O.x - 3, O.z + 4.5], [O.x + 3, O.z + 4.5], [O.x - 3, O.z + 10.5], [O.x + 3, O.z + 10.5]];
  for (const [lx, lz] of lamps) { B.instance('si:cord', () => cyl(0.012, 0.012, 1.0, 4, 0, 0.5, 0), 'iron', lx, H - 1.0, lz, 0, 1, 1, 1, false); B.instance('si:shade', () => { const g = new THREE.CylinderGeometry(0.12, 0.34, 0.28, 16, 1, true); g.translate(0, 0.14, 0); return g; }, paint(M, 0x2c4a36, 0.4), lx, H - 1.3, lz, 0, 1, 1, 1, false); B.instance('si:bulb', () => new THREE.SphereGeometry(0.09, 10, 8), 'lampGlow', lx, H - 1.3, lz, 0, 1, 1, 1, false); B.light(lx, H - 1.4, lz, 0xffd9a0, 26, 11, key); }
  // the counter at the back right, a till, and the wall of goods behind it
  const cx0 = O.x + 0.5, cx1 = x1 - 0.6, cz = z1 - 3.4;
  B.box(cx0, 0, cz - 0.4, cx1, 1.0, cz + 0.3, L.counter, { tag: 'desk' }); B.box(cx0 - 0.05, 1.0, cz - 0.45, cx1 + 0.05, 1.06, cz + 0.35, L.top, { collide: false });
  B.box(cx0, 0, cz + 0.3, cx0 + 0.7, 1.0, z1 - 1.4, L.counter, { tag: 'desk' });
  B.instance('si:till', () => mergeGeometries([box(0.46, 0.26, 0.4, 0, 0.13, 0), box(0.46, 0.22, 0.12, 0, 0.36, -0.12).rotateX(-0.5), ...Array.from({ length: 8 }, (_, k) => cyl(0.025, 0.025, 0.05, 8, -0.15 + (k % 4) * 0.1, 0.3, 0.06 + Math.floor(k / 4) * 0.07))]), 'brass', cx1 - 0.6, 1.06, cz, Math.PI, 1, 1, 1, true);
  const GSTYLE = { grocer: 'tins', general: 'mixed', cafe: 'jars', cloth: 'bolts', books: 'books', hardware: 'tins', chemist: 'drawers', bank: 'ledgers', tavern: 'bottles', office: 'ledgers', fancy: 'mixed' };
  const goods = (gx0, gx1, gz, y0, rows, deep, face, style = GSTYLE[kind] || 'books') => { // shelves on a wall, stocked
    for (let r = 0; r < rows; r++) { const y = y0 + r * 0.42; B.box(gx0, y, gz - (face < 0 ? deep : 0), gx1, y + 0.03, gz + (face > 0 ? deep : 0), 'woodDark', { collide: false, cast: false });
      for (let a = gx0 + 0.06; a < gx1 - 0.1;) { const st = style === 'mixed' ? ['tins', 'jars', 'books'][Math.floor(R() * 3)] : style;
        if (st === 'drawers' && r < 3) { const w = 0.3; B.box(a, y + 0.035, gz + face * deep * 0.95, a + w - 0.02, y + 0.39, gz + face * deep, 'walnut', { collide: false, cast: false }); B.instance('si:knob', () => new THREE.SphereGeometry(0.018, 8, 6), 'brass', a + w / 2 - 0.01, y + 0.21, gz + face * (deep + 0.01), 0, 1, 1, 1, false); a += w; continue; }
        const pal = { tins: [0xb8352a, 0xd9a531, 0x2f5a8a, 0xe0d6b8, 0x5e8c32, 0xc4622d], jars: [0xc89a52, 0x9a5a2a, 0xd8c070, 0x7a8a3a, 0xe8d8b0, 0x8a3a2a], bolts: [0x2a3a5a, 0x6a2a2a, 0x8a7a5a, 0x3a4a3a, 0xc8b8a0, 0x4a3a5a, 0x7a6a8a, 0xa88a5a], bottles: [0x2a6a5a, 0x3a4a8a, 0x8a5a2a, 0x7a2a2a, 0xd8d0c0, 0x4a7a3a], ledgers: [0x3a2216, 0x4a1b1c, 0x1f2a3a, 0x2c3a2a] }[st === 'drawers' ? 'bottles' : st];
        const cK = pal ? paint(M, pal[Math.floor(R() * pal.length)], st === 'jars' || st === 'bottles' || st === 'drawers' ? 0.15 : 0.55) : paint(M, [0xb8352a, 0xd9a531, 0x5e8c32, 0xe0d6b8, 0x3c6aa0, 0xc4622d, 0x6a2a22, 0x24395a, 0x2f4a2c, 0x8a6a3a, 0xe8e8e8][Math.floor(R() * 11)], 0.55);
        const zc = gz + face * deep * 0.5;
        if (st === 'tins') { const w = 0.1 + R() * 0.05, h = 0.12 + R() * 0.08; B.instance('si:tin', () => cyl(0.5, 0.5, 1, 12, 0, 0.5, 0), cK, a + w / 2, y + 0.03, zc, 0, w, h, w, false); a += w + 0.012; }
        else if (st === 'jars') { const w = 0.12 + R() * 0.04, h = 0.16 + R() * 0.1; B.instance('si:jar2', () => mergeGeometries([cyl(0.5, 0.5, 1, 12, 0, 0.5, 0), cyl(0.42, 0.42, 0.12, 12, 0, 1.06, 0)]), cK, a + w / 2, y + 0.03, zc, 0, w, h, w, false); a += w + 0.02; }
        else if (st === 'bottles' || st === 'drawers') { const w = 0.07 + R() * 0.03, h = 0.18 + R() * 0.1; B.instance('si:bottle', () => new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.5, 0.62], [0.2, 0.8], [0.16, 1], [0, 1]].map(([u, v]) => new THREE.Vector2(u, v)), 10), cK, a + w / 2, y + 0.03, zc, 0, w, h, w, false); a += w + 0.025; }
        else if (st === 'bolts') { const w = 0.34 + R() * 0.12, h = 0.1 + R() * 0.05; for (let k = 0; k < 2; k++) B.instance('si:bolt', () => box(1, 1, 1, 0, 0.5, 0), paint(M, pal[Math.floor(R() * pal.length)], 0.85), a + w / 2, y + 0.03 + k * h, zc, 0, w * 0.96, h * 0.95, deep * 0.85, false); a += w + 0.02; }
        else { const w = 0.08 + R() * (st === 'ledgers' ? 0.06 : 0.18), h = st === 'ledgers' ? 0.3 + R() * 0.06 : 0.12 + R() * 0.24; B.instance('si:good', () => box(1, 1, 1, 0, 0.5, 0), cK, a + w / 2, y + 0.03, zc, 0, w * 0.9, h, deep * 0.7, false); a += w + 0.01; } } }
    B.box(gx0 - 0.04, y0 - 0.4, gz - (face < 0 ? deep + 0.02 : 0), gx0, y0 + rows * 0.42, gz + (face > 0 ? deep + 0.02 : 0), 'woodDark', { collide: false }); B.box(gx1, y0 - 0.4, gz - (face < 0 ? deep + 0.02 : 0), gx1 + 0.04, y0 + rows * 0.42, gz + (face > 0 ? deep + 0.02 : 0), 'woodDark', { collide: false });
  };
  if (kind === 'bank') {   // the strong room's door: a round steel door in a frame, its wheel and bolts
    const vx = (O.x + x1) / 2 + 0.2, vz = z1 - 0.1; B.box(vx - 1.35, 0, vz - 0.12, vx + 1.35, 2.75, vz, 'granite', { collide: false });
    B.instance('si:vault', () => mergeGeometries([cyl(1.05, 1.05, 0.22, 40).rotateX(Math.PI / 2), cyl(0.9, 0.9, 0.06, 40).rotateX(Math.PI / 2).translate(0, 0, 0.13)]), 'silver', vx, 1.38, vz - 0.2, 0, 1, 1, 1, false);
    B.instance('si:wheel', () => mergeGeometries([new THREE.TorusGeometry(0.32, 0.03, 8, 24), ...[0, 1, 2].map((k) => box(0.62, 0.035, 0.035).rotateZ(k * Math.PI / 3)), cyl(0.07, 0.07, 0.1, 12).rotateX(Math.PI / 2)]), 'brass', vx, 1.38, vz - 0.42, 0, 1, 1, 1, false);
    for (let k = 0; k < 8; k++) { const a2 = k / 8 * Math.PI * 2; B.instance('si:bolthead', () => cyl(0.05, 0.05, 0.05, 10).rotateX(Math.PI / 2), 'brass', vx + Math.cos(a2) * 0.78, 1.38 + Math.sin(a2) * 0.78, vz - 0.36, 0, 1, 1, 1, false); }
    goods(O.x + 0.3, vx - 1.5, z1 - 0.06, 0.6, 6, 0.32, -1, 'ledgers');
  } else if (!['bakery', 'barber', 'butcher', 'watch', 'exchange'].includes(kind)) goods(O.x + 0.3, x1 - 0.3, z1 - 0.06, 0.6, 7, 0.4, -1);
  else { // their own back walls: bread racks for the baker, glass shelves of tonics for the barber, white tile and a meat rail for the butcher
    if (kind === 'bakery') for (let r = 0; r < 5; r++) B.box(O.x + 0.3, 0.58 + r * 0.42, z1 - 0.5, x1 - 0.3, 0.62 + r * 0.42, z1 - 0.06, 'wood', { collide: false, cast: false });
    if (kind === 'barber') { for (let r = 0; r < 3; r++) B.box(O.x + 0.3, 1.3 + r * 0.45, z1 - 0.3, x1 - 0.3, 1.33 + r * 0.45, z1 - 0.06, 'marbleWall', { collide: false, cast: false }); for (let k = 0; k < 36; k++) B.instance('si:jar', () => cyl(0.05, 0.05, 0.18, 10, 0, 0.09, 0), paint(M, [0x2a6a5a, 0x3a4a8a, 0xc8b070, 0x7a2a2a, 0xe0e0e0][k % 5], 0.3, 0.1), O.x + 0.6 + (k % 12) * 0.45, 1.33 + Math.floor(k / 12) * 0.45, z1 - 0.18, 0, 1, 1, 1, false); }
    if (kind === 'butcher') B.box(O.x + 0.3, 0.2, z1 - 0.08, x1 - 0.3, 2.4, z1 - 0.04, 'white', { collide: false, cast: false });
  }
  // a clock, and pictures
  B.instance('si:clock', () => mergeGeometries([cyl(0.32, 0.32, 0.06, 24).rotateX(Math.PI / 2), cyl(0.36, 0.36, 0.04, 24).rotateX(Math.PI / 2).translate(0, 0, -0.02)]), 'giltSoft', O.x - 3, 3.4, z1 - 0.1, 0, 1, 1, 1, false);
  B.instance('si:face', () => cyl(0.3, 0.3, 0.01, 24).rotateX(Math.PI / 2).translate(0, 0, 0.035), 'white', O.x - 3, 3.4, z1 - 0.1, 0, 1, 1, 1, false);
  for (const z of [O.z + 4, O.z + 9]) { B.instance('frame', F.frame, 'giltSoft', x0 + 0.036, 2.4, z, Math.PI / 2, 0.8, 0.8, 1, false); B.instance('canvas', F.canvas, 'paper', x0 + 0.036, 2.4, z, Math.PI / 2, 0.8, 0.8, 1, false);   // back of the frame (0.045 deep, scaled 0.8) against the wall
  }
  const browse = [];
  // ---- the trade
  if (kind === 'grocer' || kind === 'general') {
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const bx = O.x - 4.6 + k * 1.15, bz = O.z + 4 + r * 3; B.instance('crate', F.crate, 'wood', bx, 0, bz, 0.05, 1.05, 0.9, 1.05, true); B.phys.addBox(bx - 0.5, 0, bz - 0.5, bx + 0.5, 0.75, bz + 0.5, 'prop');
      const fruit = paint(M, [0xc43a2a, 0xe7b131, 0x7aa83a, 0xe98a2b, 0x7a2a5a, 0xd8c070][(k + r * 4) % 6], 0.5); for (let f = 0; f < 16; f++) B.instance('si:fruit', () => new THREE.SphereGeometry(0.075, 10, 8), fruit, bx - 0.36 + (f % 4) * 0.24 + (R() - 0.5) * 0.04, 0.615 + (f % 3) * 0.03, bz - 0.36 + Math.floor(f / 4) * 0.24, 0, 1, 1, 1, false); }
    for (const [bx, bz] of [[x0 + 0.8, z1 - 2.4], [x0 + 0.8, z1 - 3.4], [x0 + 1.7, z1 - 2.9]]) { B.instance('si:barrel', () => mergeGeometries([cyl(0.36, 0.3, 0.9, 16, 0, 0.45, 0), cyl(0.37, 0.37, 0.05, 16, 0, 0.2, 0), cyl(0.37, 0.37, 0.05, 16, 0, 0.7, 0)]), 'wood', bx, 0, bz, 0, 1, 1, 1, true); B.phys.addCyl(bx, bz, 0.37, 0, 0.9, 'prop'); }
    B.instance('si:scale', () => mergeGeometries([box(0.4, 0.06, 0.3, 0, 0.03, 0), cyl(0.03, 0.03, 0.3, 8, 0, 0.2, 0), cyl(0.16, 0.12, 0.05, 16, 0, 0.37, 0)]), 'brass', cx0 + 0.8, 1.06, cz, 0, 1, 1, 1, false);
    goods(x0 + 0.06, x0 + 0.06, 0, 0, 0, 0, 1); goods(x0 + 0.3, O.x - 0.6, z1 - 0.06, 0.6, 6, 0.4, -1);
    browse.push([O.x - 3.5, O.z + 5.6, Math.PI], [O.x - 1.2, O.z + 8.6, 0]);
  }
  if (kind === 'cafe') {
    for (const [tx, tz] of [[O.x - 3.8, O.z + 3.2], [O.x - 3.8, O.z + 6.8], [O.x - 3.8, O.z + 10.4], [O.x - 0.6, O.z + 4.6], [O.x - 0.6, O.z + 8.6]]) {
      B.instance('si:ctable', () => mergeGeometries([cyl(0.45, 0.45, 0.04, 20, 0, 0.75, 0), cyl(0.04, 0.05, 0.72, 8, 0, 0.37, 0), cyl(0.28, 0.3, 0.04, 16, 0, 0.02, 0)]), 'marbleWall', tx, 0, tz, 0, 1, 1, 1, true); B.phys.addCyl(tx, tz, 0.45, 0, 0.78, 'table');
      B.instance('si:cloth', () => cyl(0.47, 0.47, 0.012, 20, 0, 0.778, 0), 'white', tx, 0, tz, 0, 1, 1, 1, false);
      for (const a of [0, Math.PI]) B.instance('chair', F.chair, 'woodDark', tx + Math.sin(a) * 0.75, 0, tz + Math.cos(a) * 0.75, a + Math.PI, 1, 1, 1, true);
      B.instance('si:cup', () => mergeGeometries([cyl(0.04, 0.032, 0.07, 12, 0, 0.035, 0), cyl(0.07, 0.07, 0.008, 16, 0, 0.004, 0)]), 'white', tx + 0.15, 0.785, tz, 0, 1, 1, 1, false); }
    B.instance('si:urn', () => mergeGeometries([cyl(0.2, 0.22, 0.6, 18, 0, 0.3, 0), new THREE.SphereGeometry(0.2, 18, 10, 0, 6.3, 0, 1.6).translate(0, 0.6, 0), cyl(0.03, 0.03, 0.12, 8, 0, 0.82, 0), box(0.2, 0.03, 0.03, 0.2, 0.12, 0)]), 'brass', cx1 - 1.4, 1.06, cz, 0, 1, 1, 1, true);
    for (let k = 0; k < 3; k++) B.instance('si:cake', () => mergeGeometries([cyl(0.16, 0.16, 0.12, 18, 0, 0.1, 0), cyl(0.2, 0.2, 0.015, 18, 0, 0.02, 0)]), paint(M, [0xe8d2b0, 0x6a3a22, 0xf0e0e8][k], 0.6), cx0 + 0.9 + k * 0.55, 1.06, cz - 0.1, 0, 1, 1, 1, false);
    browse.push([O.x - 0.6, O.z + 3.85, 0, 'seat'], [O.x - 3.8, O.z + 9.65, 0, 'seat']);
  }
  if (kind === 'cafe') {   // a chess table in the window, with a board set up and a game half played
    const tx = O.x + 3.2, tz = O.z + 2.6;
    B.instance('si:ctable', () => mergeGeometries([cyl(0.45, 0.45, 0.04, 20, 0, 0.75, 0), cyl(0.04, 0.05, 0.72, 8, 0, 0.37, 0), cyl(0.28, 0.3, 0.04, 16, 0, 0.02, 0)]), 'marbleWall', tx, 0, tz, 0, 1, 1, 1, true); B.phys.addCyl(tx, tz, 0.45, 0, 0.78, 'desk');
    for (let i = 0; i < 64; i++) { const fx = (i % 8) - 3.5, fz = Math.floor(i / 8) - 3.5; B.instance('si:sq' + ((i + Math.floor(i / 8)) % 2), () => box(0.05, 0.006, 0.05, 0, 0.003, 0), (i + Math.floor(i / 8)) % 2 ? 'ebony' : 'white', tx + fx * 0.05, 0.772, tz + fz * 0.05, 0, 1, 1, 1, false); }
    for (let k = 0; k < 20; k++) { const fx = (k % 8) - 3.5, row = k < 8 ? -3.5 : k < 12 ? -2.5 : k < 16 ? 2.5 : 3.5; B.instance('si:pc', () => mergeGeometries([cyl(0.012, 0.016, 0.03, 8, 0, 0.015, 0), new THREE.SphereGeometry(0.011, 8, 6).translate(0, 0.036, 0)]), row < 0 ? 'white' : 'ebony', tx + fx * 0.05, 0.778, tz + row * 0.05, 0, 1, 1, 1, false); }
    for (const a of [Math.PI / 2, -Math.PI / 2]) B.instance('chair', F.chair, 'woodDark', tx + Math.sin(a) * 0.75, 0, tz + Math.cos(a) * 0.75, a + Math.PI, 1, 1, 1, true);
    G.director?.spots.push({ kind: 'chess', x: tx, y: 1.1, z: tz, r: 1.5, room: key, label: 'The chess table' });
  }
  if (kind === 'bakery') {   // racks of loaves behind the counter, cakes under glass, a proving table and the oven door
    for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) B.instance('si:loaf', () => { const g = new THREE.SphereGeometry(0.09, 10, 8); g.scale(1.6, 0.8, 1); return g.translate(0, 0.07, 0); }, paint(M, [0xc8904a, 0xa86a30, 0xd8a868][(k + r) % 3], 0.85), O.x + 0.6 + k * 0.36, 0.62 + r * 0.42, z1 - 0.3, 0, 1, 1, 1, false);
    for (let k = 0; k < 4; k++) { B.instance('si:cake', () => mergeGeometries([cyl(0.16, 0.16, 0.12, 18, 0, 0.1, 0), cyl(0.2, 0.2, 0.015, 18, 0, 0.02, 0)]), paint(M, [0xe8d2b0, 0x6a3a22, 0xf0e0e8, 0xd8b070][k], 0.6), cx0 + 0.6 + k * 0.55, 1.06, cz - 0.1, 0, 1, 1, 1, false); B.instance('si:dome', () => new THREE.SphereGeometry(0.22, 16, 8, 0, 6.3, 0, 1.6), 'window', cx0 + 0.6 + k * 0.55, 1.08, cz - 0.1, 0, 1, 1, 1, false); }
    B.instance('si:rtable', () => mergeGeometries([box(2.2, 0.05, 1.0, 0, 0.86, 0), ...[[-1, -0.42], [1, -0.42], [-1, 0.42], [1, 0.42]].map(([a, b]) => box(0.06, 0.84, 0.06, a, 0.42, b))]), 'wood', O.x - 2.8, 0, O.z + 6, 0, 1, 1, 1, true); B.phys.addBox(O.x - 3.9, 0, O.z + 5.5, O.x - 1.7, 0.9, O.z + 6.5, 'desk');
    for (let k = 0; k < 10; k++) B.instance('si:dough', () => new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.5, 1), 'white', O.x - 3.7 + (k % 5) * 0.42, 0.9, O.z + 5.75 + Math.floor(k / 5) * 0.5, 0, 1, 1, 1, false);
    B.box(x0 + 0.06, 0.4, z1 - 3.6, x0 + 0.12, 1.6, z1 - 2.2, 'iron', { collide: false });
    browse.push([O.x - 2.8, O.z + 7, 0], [(cx0 + cx1) / 2 - 1, cz - 1.0, Math.PI]);
  }
  if (kind === 'barber') {   // two chairs facing the mirror wall, a pole by the door, a bench for the wait
    for (const [k, bz] of [[0, O.z + 5], [1, O.z + 8.2]]) { B.instance('si:bchair', () => mergeGeometries([cyl(0.22, 0.28, 0.45, 12, 0, 0.22, 0), box(0.62, 0.14, 0.6, 0, 0.52, 0), box(0.62, 0.7, 0.1, 0, 0.9, 0.3), box(0.08, 0.2, 0.5, -0.32, 0.68, 0), box(0.08, 0.2, 0.5, 0.32, 0.68, 0)]), 'leatherBrown', x1 - 1.6, 0, bz, -Math.PI / 2, 1, 1, 1, true); B.phys.addBox(x1 - 1.95, 0, bz - 0.35, x1 - 1.25, 0.7, bz + 0.35, 'desk');
      B.box(x1 - 0.1, 1.0, bz - 0.6, x1 - 0.06, 2.3, bz + 0.6, 'mirror', { collide: false }); B.box(x1 - 0.14, 0.95, bz - 0.68, x1 - 0.06, 2.35, bz + 0.68, 'giltSoft', { collide: false, cast: false }); B.box(x1 - 0.5, 0.9, bz - 0.7, x1 - 0.06, 0.95, bz + 0.7, 'marbleWall', { collide: false });
      for (let j = 0; j < 5; j++) B.instance('si:jar', () => cyl(0.05, 0.05, 0.18, 10, 0, 0.09, 0), paint(M, [0x2a6a5a, 0x3a4a8a, 0xc8b070, 0x7a2a2a, 0xe0e0e0][j], 0.3, 0.1), x1 - 0.3, 0.95, bz - 0.5 + j * 0.25, 0, 1, 1, 1, false); }
    B.instance('bench', F.bench, 'walnut', x0 + 1.2, 0, O.z + 6.5, Math.PI / 2, 1, 1, 1, true);
    for (let k = 0; k < 9; k++) B.instance('si:pole' + (k % 3), () => cyl(0.09, 0.09, 0.2, 12, 0, 0.1, 0), k % 3 === 0 ? 'white' : k % 3 === 1 ? 'fabricRed' : 'fabricBlue', O.x + 5, 1.2 + k * 0.2, O.z + 0.6, 0, 1, 1, 1, false);
    browse.push([x0 + 1.4, O.z + 6.5, Math.PI / 2, 'seat']);
  }
  if (kind === 'butcher') {   // hams and sausages hanging from a rail, the block, and the cold counter
    for (let k = 0; k < 12; k++) B.instance('si:ham', () => { const g = new THREE.SphereGeometry(0.14, 10, 8); g.scale(0.8, 1.5, 0.8); return g.translate(0, -0.3, 0); }, paint(M, k % 3 ? 0x8a3a2a : 0xa85a40, 0.6), O.x + 0.6 + k * 0.4, 2.6, z1 - 0.8, 0, 1, 1, 1, false);
    B.box(O.x + 0.4, 2.62, z1 - 0.85, x1 - 0.4, 2.66, z1 - 0.75, 'iron', { collide: false });
    B.instance('si:block', () => cyl(0.4, 0.42, 0.85, 16, 0, 0.42, 0), 'wood', O.x - 2.6, 0, O.z + 6, 0, 1, 1, 1, true); B.phys.addCyl(O.x - 2.6, O.z + 6, 0.42, 0, 0.85, 'desk');
    for (let k = 0; k < 8; k++) B.instance('si:cut', () => box(0.22, 0.05, 0.16, 0, 0.025, 0), paint(M, [0xa83a2a, 0xc8604a, 0xe0b0a0][k % 3], 0.5), cx0 + 0.4 + k * 0.32, 1.06, cz - 0.2, 0, 1, 1, 1, false);
    browse.push([O.x - 2.6, O.z + 7, 0]);
  }
  if (kind === 'cloth') {
    for (const rz of [O.z + 4, O.z + 7.5, O.z + 11]) { const rx = O.x - 2.6; B.instance('si:rack', () => mergeGeometries([box(2.4, 0.04, 0.04, 0, 1.6, 0), box(0.04, 1.6, 0.04, -1.2, 0.8, 0), box(0.04, 1.6, 0.04, 1.2, 0.8, 0), box(0.5, 0.04, 0.5, -1.2, 0.02, 0), box(0.5, 0.04, 0.5, 1.2, 0.02, 0)]), 'brass', rx, 0, rz, 0, 1, 1, 1, true); B.phys.addBox(rx - 1.3, 0, rz - 0.3, rx + 1.3, 1.6, rz + 0.3, 'prop');
      for (let k = 0; k < 12; k++) B.instance('si:coat', () => mergeGeometries([box(0.06, 0.9, 0.5, 0, -0.45, 0), box(0.06, 0.1, 0.2, 0, 0.02, 0)]), paint(M, [0x2d3a55, 0x5a2b2b, 0x3b4a34, 0x7a6a50, 0x222222, 0x8a8070, 0xd8cfbc][Math.floor(R() * 7)], 0.85), rx - 1.05 + k * 0.19, 1.58, rz, 0, 1, 0.9 + R() * 0.2, 1, false); }
    for (const [mx, mz] of [[O.x + 1.2, O.z + 1.6], [O.x + 3.4, O.z + 1.6], [O.x - 4.6, O.z + 1.4]]) { B.instance('si:manq', () => mergeGeometries([cyl(0.02, 0.02, 1.0, 6, 0, 0.5, 0), cyl(0.18, 0.22, 0.04, 16, 0, 0.02, 0), cyl(0.17, 0.13, 0.6, 14, 0, 1.3, 0), new THREE.SphereGeometry(0.17, 12, 8).scale(1.2, 0.5, 0.8).translate(0, 1.6, 0), cyl(0.05, 0.05, 0.12, 8, 0, 1.7, 0)]), 'creamWall', mx, 0, mz, Math.PI, 1, 1, 1, true); B.instance('si:dress', () => new THREE.CylinderGeometry(0.16, 0.36, 0.85, 16).translate(0, 0.85, 0), paint(M, [0x6a2f2f, 0x2c3f5a, 0x3a4a2a][Math.floor(R() * 3)], 0.8), mx, 0, mz, 0, 1, 1, 1, true); B.phys.addCyl(mx, mz, 0.3, 0, 1.7, 'prop'); }
    B.box(x1 - 0.1, 0.3, O.z + 6, x1 - 0.06, 2.4, O.z + 7.2, 'mirror', { collide: false }); B.box(x1 - 0.14, 0.25, O.z + 5.9, x1 - 0.06, 2.45, O.z + 7.3, 'giltSoft', { collide: false, cast: false });
    browse.push([O.x - 2.6, O.z + 5, Math.PI], [O.x - 1.6, O.z + 8.5, Math.PI]);
  }
  if (kind === 'books') {
    for (let z = O.z + 1.5; z < z1 - 2; z += 1.6) for (const [x, ry] of [[x0 + 0.35, Math.PI / 2], [x1 - 0.35, -Math.PI / 2]]) { B.instance('shelf', F.shelf, 'woodDark', x, 0, z, ry, 1, 1.25, 1, true); B.instance('books', F.books, ['fabricRed', 'fabricBlue', 'leatherGreen', 'leatherBrown'][Math.floor((z - O.z) / 1.6 + (x > O.x ? 2 : 0)) % 4], x, 0, z, ry, 1, 1.25, 1, false); B.phys.addBox(x - 0.35, 0, z - 0.75, x + 0.35, 2.6, z + 0.75, 'shelf'); }
    for (const z of [O.z + 5, O.z + 9]) { B.instance('si:rtable', () => mergeGeometries([box(2.2, 0.05, 1.0, 0, 0.76, 0), ...[[-1, -0.42], [1, -0.42], [-1, 0.42], [1, 0.42]].map(([a, b]) => box(0.06, 0.74, 0.06, a, 0.37, b))]), 'walnut', O.x - 1.6, 0, z, 0, 1, 1, 1, true); B.phys.addBox(O.x - 2.7, 0, z - 0.5, O.x - 0.5, 0.8, z + 0.5, 'table');
      for (let k = 0; k < 9; k++) B.instance('si:book', () => box(0.22, 0.05, 0.3, 0, 0.025, 0), paint(M, [0x6a2a22, 0x24395a, 0x2f4a2c, 0x7a5a2a][k % 4], 0.7), O.x - 2.5 + (k % 5) * 0.42, 0.785 + Math.floor(k / 5) * 0.05, z - 0.2 + (k % 2) * 0.35, R() * 0.4, 1, 1, 1, false); }
    B.instance('si:ladder', () => mergeGeometries([box(0.05, 3.2, 0.05, -0.22, 1.6, 0), box(0.05, 3.2, 0.05, 0.22, 1.6, 0), ...Array.from({ length: 9 }, (_, k) => box(0.44, 0.03, 0.04, 0, 0.3 + k * 0.33, 0))]).rotateX(-0.2), 'woodDark', x0 + 1.0, 0, O.z + 7.5, Math.PI / 2, 1, 1, 1, true);
    browse.push([x0 + 1.2, O.z + 3.2, -Math.PI / 2], [x1 - 1.2, O.z + 6.4, Math.PI / 2]);
  }
  if (kind === 'hardware') {
    B.box(x0 + 0.06, 1.2, O.z + 2, x0 + 0.1, 3.4, z1 - 2, paint(M, 0x9a8a6a, 0.8), { collide: false });
    for (let k = 0; k < 60; k++) { const z = O.z + 2.3 + (k % 15) * 0.72, y = 1.4 + Math.floor(k / 15) * 0.5; B.instance('si:tool', () => box(0.04, 0.4, 0.06, 0, -0.2, 0), paint(M, [0x555555, 0x8a5a2a, 0x3a3a3a, 0x7a7a7a][k % 4], 0.4, 0.4), x0 + 0.14, y + 0.3, z, 0, 1, 0.6 + R() * 0.8, 1, false); }
    for (let k = 0; k < 6; k++) { const bx = O.x - 3.8 + (k % 3) * 1.1, bz = O.z + 4 + Math.floor(k / 3) * 2.6; B.instance('si:keg', () => mergeGeometries([cyl(0.34, 0.3, 0.8, 16, 0, 0.4, 0), cyl(0.35, 0.35, 0.04, 16, 0, 0.2, 0), cyl(0.35, 0.35, 0.04, 16, 0, 0.6, 0)]), 'wood', bx, 0, bz, 0, 1, 1, 1, true); B.instance('si:nails', () => cyl(0.3, 0.3, 0.06, 16, 0, 0.78, 0), 'iron', bx, 0, bz, 0, 1, 1, 1, false); B.phys.addCyl(bx, bz, 0.35, 0, 0.85, 'prop'); }
    for (let k = 0; k < 4; k++) B.instance('si:rope', () => new THREE.TorusGeometry(0.22, 0.07, 8, 18).rotateX(Math.PI / 2).translate(0, 0.07, 0), 'burlap', O.x - 0.8, k * 0.14, O.z + 9.5, 0, 1, 1, 1, true);
    for (let k = 0; k < 12; k++) B.instance('si:can', () => cyl(0.1, 0.1, 0.18, 12, 0, 0.09, 0), paint(M, [0xb8352a, 0x3c6aa0, 0xe0d6b8, 0x2f4a2c][k % 4], 0.5, 0.3), O.x + 0.4 + (k % 4) * 0.22, Math.floor(k / 4) * 0.18, O.z + 2.2, 0, 1, 1, 1, false);
    browse.push([x0 + 1.0, O.z + 5, -Math.PI / 2], [O.x - 2.6, O.z + 6.6, 0]);
  }
  if (kind === 'chemist') {
    for (let k = 0; k < 80; k++) { const a = x0 + 0.6 + (k % 10) * 0.5, y = 0.3 + Math.floor(k / 10) * 0.36; B.instance('si:drawer', () => mergeGeometries([box(0.46, 0.32, 0.04, 0, 0.16, 0), cyl(0.02, 0.02, 0.03, 8, 0, 0.16, 0.03).rotateX(0)]), 'walnut', a, y, z1 - 0.56, 0, 1, 1, 1, false); }
    B.box(x0 + 0.3, 0, z1 - 0.54, O.x - 0.5, 3.2, z1 - 0.06, 'woodDark', { collide: true });
    for (let k = 0; k < 40; k++) { const z = O.z + 2 + (k % 10) * 0.9, y = 1.2 + Math.floor(k / 10) * 0.45; B.instance('si:jar', () => cyl(0.08, 0.08, 0.24, 12, 0, 0.12, 0), paint(M, [0x2a6a5a, 0x7a2a2a, 0x3a4a8a, 0xc8b060, 0xd8e8e8][k % 5], 0.15, 0.1), x0 + 0.3, y, z, 0, 1, 1, 1, false); }
    for (let r = 0; r < 4; r++) B.box(x0 + 0.06, 1.17 + r * 0.45, O.z + 1.6, x0 + 0.5, 1.2 + r * 0.45, z1 - 3, 'woodDark', { collide: false, cast: false });
    for (const [gx, col] of [[O.x - 2, 0x2a8a5a], [O.x + 2, 0xa02a3a]]) { B.instance('si:globeS', () => cyl(0.02, 0.02, 1.4, 6, 0, 0.7, 0), 'brass', gx, 0, O.z + 1.2, 0, 1, 1, 1, false); B.instance('si:globe' + col, () => new THREE.SphereGeometry(0.28, 18, 14).translate(0, 1.65, 0), (() => { const k2 = 'si:glow' + col; if (!M[k2]) { const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8, roughness: 0.1, transparent: true, opacity: 0.85 }); m.userData.uv = 1; M[k2] = m; } return k2; })(), gx, 0, O.z + 1.2, 0, 1, 1, 1, false); }
    browse.push([x0 + 1.2, O.z + 4, -Math.PI / 2], [O.x - 1, O.z + 9, 0]);
  }
  if (kind === 'bank') {
    for (let a = cx0 - 4.6; a < cx1; a += 0.12) B.instance('si:bar', () => cyl(0.012, 0.012, 1.1, 6, 0, 0.55, 0), 'brass', a, 1.06, cz - 0.1, 0, 1, 1, 1, false);
    B.box(cx0 - 4.8, 0, cz - 0.4, cx0, 1.0, cz + 0.3, L.counter, { tag: 'desk' }); B.box(cx0 - 4.85, 1.0, cz - 0.45, cx0, 1.06, cz + 0.35, L.top, { collide: false }); B.box(cx0 - 4.85, 2.12, cz - 0.2, cx1 + 0.05, 2.2, cz, 'brass', { collide: false });
    for (const z of [O.z + 4, O.z + 7]) { B.instance('bench', F.bench, 'walnut', O.x - 3, 0, z, 0, 1, 1, 1, true); B.phys.addBox(O.x - 4, 0, z - 0.3, O.x - 2, 0.5, z + 0.3, 'bench'); }
    B.instance('si:safe', () => mergeGeometries([cyl(0.9, 0.9, 0.2, 32).rotateX(Math.PI / 2), cyl(0.12, 0.12, 0.3, 16).rotateX(Math.PI / 2).translate(0, 0, 0.1), ...[0, 1, 2, 3].map((k) => box(0.06, 0.6, 0.06, 0, 0, 0.14).rotateZ(k * Math.PI / 4))]), 'iron', O.x + 3, 1.6, z1 - 0.15, 0, 1, 1, 1, false);
    browse.push([O.x - 2.2, O.z + 6.4, 0], [O.x - 3, O.z + 4.05, 0, 'seat']);
  }
  // a grain sack standing up: a full body, a shoulder, and the neck tied off with twine
  const SACK = () => { const b = new THREE.CylinderGeometry(0.24, 0.29, 0.56, 12, 1); b.translate(0, 0.28, 0); const sh = new THREE.SphereGeometry(0.24, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); sh.scale(1, 0.45, 1); sh.translate(0, 0.56, 0); return mergeGeometries([b, sh, cyl(0.06, 0.08, 0.12, 8, 0, 0.7, 0)]); };
  // a clock face for a wall: the case, the dial facing into the room, and two hands set to a time of its own
  const dial = (x, y, z, sc, mat, t) => {
    B.instance('si:wcase', () => cyl(0.3, 0.3, 0.07, 28).rotateX(Math.PI / 2), mat, x, y, z, 0, sc, sc, 1, false);
    B.instance('si:wdial', () => cyl(0.26, 0.26, 0.01, 28).rotateX(Math.PI / 2).translate(0, 0, -0.04), 'white', x, y, z, 0, sc, sc, 1, false);
    const hk = 'si:hands' + (t % 6); B.instance(hk, () => mergeGeometries([box(0.016, 0.15, 0.008, 0, 0.07, 0).rotateZ(-(t % 6) * 1.05), box(0.012, 0.22, 0.008, 0, 0.1, 0).rotateZ(-(t % 6) * 2.4 - 0.3)]).translate(0, 0, -0.05), 'black', x, y, z, 0, sc, sc, 1, false);
  };
  if (kind === 'watch') {
    // the wall of clocks behind the counter, every one at its own time, and a longcase clock either side: the
    // regulator, the one every watch in the shop is set by, stands on the right
    for (let k = 0; k < 21; k++) { const c = k % 7, rw = Math.floor(k / 7), sc = 0.55 + ((k * 7) % 5) * 0.11; dial(O.x + 1.1 + c * 0.66, 1.5 + rw * 0.72, z1 - 0.12, sc, k % 3 ? 'woodDark' : k % 3 === 0 && k % 2 ? 'giltSoft' : 'walnut', k); }
    for (const [lx, m] of [[O.x + 0.45, 'walnut'], [x1 - 0.55, 'ebony']]) {
      B.instance('si:longcase', () => mergeGeometries([box(0.5, 1.9, 0.32, 0, 0.95, 0), box(0.62, 0.62, 0.36, 0, 2.21, 0), box(0.68, 0.1, 0.4, 0, 2.57, 0), box(0.58, 0.12, 0.36, 0, 0.06, 0)]), m, lx, 0, z1 - 0.32, 0, 1, 1, 1, true);
      dial(lx, 2.21, z1 - 0.48, 0.85, 'giltSoft', lx > O.x + 1 ? 2 : 5);
      B.instance('si:pend', () => mergeGeometries([box(0.012, 0.9, 0.012, 0, -0.45, 0), cyl(0.07, 0.07, 0.02, 16, 0, -0.92, 0).rotateX(Math.PI / 2)]), 'brass', lx, 1.75, z1 - 0.49, 0, 1, 1, 1, false);
      B.box(lx - 0.18, 0.6, z1 - 0.5, lx + 0.18, 1.7, z1 - 0.49, 'glass', { collide: false, cast: false });
    }
    // glass cases down the room: walnut, red velvet, watches laid out in rows, and a ring tray
    for (const gz of [O.z + 3.6, O.z + 6.8, O.z + 10]) {
      const gx = O.x - 3.1;
      B.box(gx - 1.1, 0, gz - 0.42, gx + 1.1, 0.86, gz + 0.42, 'walnut', { tag: 'desk' });
      B.box(gx - 1.04, 0.86, gz - 0.38, gx + 1.04, 0.875, gz + 0.38, 'velvetRed', { collide: false, cast: false });
      for (let k = 0; k < 12; k++) B.instance('si:pwatch', () => mergeGeometries([cyl(0.045, 0.045, 0.014, 18, 0, 0.007, 0), cyl(0.01, 0.01, 0.02, 8, 0, 0.007, -0.052).rotateZ(0), new THREE.TorusGeometry(0.016, 0.004, 6, 12).rotateX(Math.PI / 2).translate(0, 0.007, -0.07)]), k % 3 ? 'gold' : 'silver', gx - 0.85 + (k % 6) * 0.34, 0.875, gz - 0.16 + Math.floor(k / 6) * 0.32, (R() - 0.5) * 0.6, 1, 1, 1, false);
      B.box(gx - 1.1, 0.875, gz - 0.42, gx + 1.1, 1.18, gz + 0.42, 'glass', { collide: true, cast: false });
      B.box(gx - 1.12, 1.18, gz - 0.44, gx + 1.12, 1.2, gz + 0.44, 'brass', { collide: false, cast: false });
    }
    // the bench in the window, where the watches are mended: a high bench, a lamp, the loupe, tweezers laid in a row,
    // a movement out of its case, and the stool
    { const bx = O.x + 3.2, bz = O.z + 2.7;
      B.box(bx - 0.9, 0, bz - 0.38, bx + 0.9, 0.98, bz + 0.38, 'woodDark', { tag: 'desk' }); B.box(bx - 0.92, 0.98, bz - 0.4, bx + 0.92, 1.0, bz + 0.4, 'leatherGreen', { collide: false, cast: false });
      B.instance('si:blamp', () => mergeGeometries([cyl(0.08, 0.1, 0.03, 12, 0, 0.015, 0), cyl(0.01, 0.01, 0.45, 6, 0, 0.24, 0), cyl(0.03, 0.13, 0.13, 14, 0, 0.5, 0.06)]), 'brass', bx + 0.62, 1.0, bz - 0.18, 0, 1, 1, 1, false);
      B.instance('si:loupe', () => cyl(0.024, 0.03, 0.045, 12, 0, 0.022, 0), 'ebony', bx - 0.15, 1.0, bz + 0.05, 0, 1, 1, 1, false);
      for (let k = 0; k < 7; k++) B.instance('si:tweez', () => box(0.007, 0.006, 0.13, 0, 0.003, 0), 'silver', bx - 0.7 + k * 0.05, 1.0, bz + 0.18, 0, 1, 1, 1, false);
      B.instance('si:mvmt', () => mergeGeometries([cyl(0.065, 0.065, 0.012, 24, 0, 0.006, 0), cyl(0.024, 0.024, 0.016, 14, -0.02, 0.014, 0.01), cyl(0.017, 0.017, 0.016, 12, 0.025, 0.014, -0.012), cyl(0.012, 0.012, 0.016, 10, 0.012, 0.014, 0.03)]), 'brass', bx + 0.1, 1.0, bz - 0.06, 0.4, 1, 1, 1, false);
      B.instance('si:bstool', () => mergeGeometries([cyl(0.2, 0.2, 0.05, 14, 0, 0.78, 0), cyl(0.03, 0.03, 0.76, 6, 0, 0.39, 0), cyl(0.18, 0.2, 0.03, 12, 0, 0.015, 0)]), 'woodDark', bx, 0, bz + 0.72, 0, 1, 1, 1, true); }
    browse.push([O.x - 3.1, O.z + 4.5, Math.PI], [O.x - 3.1, O.z + 7.7, Math.PI]);
  }
  if (kind === 'exchange') {
    // the floor of the exchange: two long sample tables with their bowls of grain, sacks along the wall, the brass rail
    // that keeps the public off the floor, and the weighbridge with its beam; the prices are chalked on the back wall
    for (const tz of [O.z + 4.6, O.z + 8.2]) {
      B.instance('si:stable', () => mergeGeometries([box(3.2, 0.06, 1.0, 0, 0.8, 0), ...[[-1.5, -0.42], [1.5, -0.42], [-1.5, 0.42], [1.5, 0.42]].map(([a, b]) => box(0.07, 0.8, 0.07, a, 0.4, b))]), 'woodDark', O.x - 2.4, 0, tz, 0, 1, 1, 1, true); B.phys.addBox(O.x - 4.0, 0, tz - 0.5, O.x - 0.8, 0.83, tz + 0.5, 'desk');
      for (let k = 0; k < 8; k++) { const sx = O.x - 3.6 + (k % 4) * 0.8, sz = tz - 0.22 + Math.floor(k / 4) * 0.44;
        B.instance('si:sbowl', () => cyl(0.15, 0.1, 0.08, 16, 0, 0.04, 0), 'woodDark', sx, 0.83, sz, 0, 1, 1, 1, false);
        B.instance('si:sgrain' + (k % 4), () => new THREE.SphereGeometry(0.13, 14, 6, 0, Math.PI * 2, 0, 1.2).scale(1, 0.34, 1).translate(0, 0.055, 0), paint(M, [0xd8b060, 0xc89a48, 0xb08a52, 0xe4c878][k % 4], 0.95), sx, 0.83, sz, 0, 1, 1, 1, false);
        B.instance('si:scard', () => box(0.12, 0.004, 0.08, 0, 0.002, 0), 'paper', sx + 0.17, 0.83, sz + 0.1, 0.3, 1, 1, 1, false); }
    }
    for (let k = 0; k < 16; k++) { const row = k % 2, col = Math.floor(k / 2); B.instance('si:xsack', SACK, 'burlap', x0 + 0.45 + row * 0.6, 0, O.z + 2.6 + col * 0.72, row * 0.4 + col * 0.13, 1, 1, 1, true); }
    B.phys.addBox(x0, 0, O.z + 2.2, x0 + 1.4, 1.1, O.z + 8.3, 'sacks');
    B.box(O.x - 4.9, 0.96, O.z + 2.0, O.x + 1.4, 1.01, O.z + 2.06, 'brass', { collide: false, cast: false });
    for (let a = O.x - 4.9; a <= O.x + 1.41; a += 1.575) B.instance('si:rpost', () => cyl(0.025, 0.025, 1.0, 8, 0, 0.5, 0), 'brass', a, 0, O.z + 2.03, 0, 1, 1, 1, false);
    { const wx = O.x + 3.3, wz = O.z + 6;
      B.box(wx - 0.85, 0, wz - 0.85, wx + 0.85, 0.1, wz + 0.85, 'iron', { collide: false, cast: false });
      B.instance('si:wbeam', () => mergeGeometries([box(0.1, 1.5, 0.1, 0, 0.75, 0), box(1.1, 0.05, 0.05, 0.35, 1.48, 0), cyl(0.07, 0.07, 0.09, 12, 0.85, 1.4, 0), box(0.12, 0.25, 0.04, 0.05, 1.25, 0.06)]), 'brass', wx - 0.95, 0, wz, 0, 1, 1, 1, true); B.phys.addCyl(wx - 0.95, wz, 0.1, 0, 1.5, 'stand');
      for (let k = 0; k < 4; k++) B.instance('si:xsack', SACK, 'burlap', wx - 0.3 + (k % 2) * 0.6, 0.1, wz - 0.3 + Math.floor(k / 2) * 0.6, k, 1, 1, 1, true); }
    B.box(O.x + 0.3, 0.3, z1 - 0.1, x1 - 0.3, 3.7, z1 - 0.06, 'woodDark', { collide: false, cast: false });
    browse.push([O.x - 2.4, O.z + 5.5, Math.PI], [O.x - 2.4, O.z + 9.1, Math.PI]);
  }
  if (kind === 'tavern') {
    // the bar: taps along the counter, stools in front of it, tables with chairs, a dartboard, and a billiard table at the back
    for (let k = 0; k < 4; k++) B.instance('si:tap', () => mergeGeometries([cyl(0.022, 0.022, 0.26, 10, 0, 0.13, 0), box(0.035, 0.18, 0.035, 0, 0.35, 0), cyl(0.012, 0.012, 0.06, 6, 0, 0.24, -0.04).rotateX(0.6)]), 'brass', cx0 + 0.7 + k * 0.32, 1.06, cz - 0.15, 0, 1, 1, 1, false);
    for (let k = 0; k < 5; k++) B.instance('si:bstool', () => mergeGeometries([cyl(0.2, 0.2, 0.05, 14, 0, 0.78, 0), cyl(0.03, 0.03, 0.76, 6, 0, 0.39, 0), cyl(0.18, 0.2, 0.03, 12, 0, 0.015, 0)]), 'woodDark', cx0 + 0.4 + k * 0.85, 0, cz - 0.95, 0, 1, 1, 1, true);
    for (let k = 0; k < 6; k++) B.instance('si:glass', () => cyl(0.04, 0.035, 0.14, 10, 0, 0.07, 0), 'glass', cx0 + 2.2 + k * 0.16, 1.06, cz - 0.05, 0, 1, 1, 1, false);
    for (const [tx, tz] of [[O.x - 3.6, O.z + 3.4], [O.x - 3.6, O.z + 6.6], [O.x - 0.9, O.z + 4.6]]) {
      B.instance('si:ttable', () => mergeGeometries([cyl(0.5, 0.5, 0.05, 18, 0, 0.74, 0), cyl(0.05, 0.06, 0.72, 8, 0, 0.36, 0), cyl(0.3, 0.32, 0.04, 14, 0, 0.02, 0)]), 'walnut', tx, 0, tz, 0, 1, 1, 1, true); B.phys.addCyl(tx, tz, 0.5, 0, 0.77, 'desk');
      for (const a of [0, Math.PI]) B.instance('chair', F.chair, 'woodDark', tx + Math.sin(a) * 0.8, 0, tz + Math.cos(a) * 0.8, a + Math.PI, 1, 1, 1, true);
      B.instance('si:mug', () => cyl(0.045, 0.04, 0.12, 10, 0, 0.06, 0), 'glass', tx + 0.12, 0.765, tz - 0.08, 0, 1, 1, 1, false); }
    { const bx = O.x - 2.6, bz = O.z + 10.4;
      B.box(bx - 1.3, 0, bz - 0.7, bx + 1.3, 0.76, bz + 0.7, 'woodDark', { tag: 'desk' }); B.box(bx - 1.2, 0.76, bz - 0.6, bx + 1.2, 0.79, bz + 0.6, 'carpetGreen', { collide: false, cast: false });
      for (let k = 0; k < 7; k++) B.instance('si:ball', () => new THREE.SphereGeometry(0.03, 12, 8).translate(0, 0.03, 0), paint(M, [0xf0f0e8, 0xc8302a, 0xe0b020, 0x2a4a9a, 0x1a1a1a, 0x5a2a7a, 0xd86a2a][k], 0.2), bx - 0.4 + (k % 4) * 0.09 + Math.floor(k / 4) * 0.045, 0.79, bz + Math.floor(k / 4) * 0.08, 0, 1, 1, 1, false);
      B.instance('si:cue', () => cyl(0.01, 0.016, 1.45, 8).rotateZ(Math.PI / 2).translate(0, 0.02, 0), 'walnut', bx + 0.4, 0.79, bz - 0.3, 0.2, 1, 1, 1, false); }
    B.instance('si:dart', () => mergeGeometries([cyl(0.23, 0.23, 0.04, 24).rotateZ(Math.PI / 2), cyl(0.12, 0.12, 0.045, 20).rotateZ(Math.PI / 2), cyl(0.02, 0.02, 0.05, 10).rotateZ(Math.PI / 2)]), 'black', x0 + 0.08, 1.75, O.z + 8.4, 0, 1, 1, 1, false);
    browse.push([O.x - 3.6, O.z + 2.6, 0, 'seat'], [O.x - 0.9, O.z + 3.8, 0, 'seat']);
  }
  if (kind === 'office') {
    // two clerks' desks with their lamps, filing cabinets down the left wall, the telegraph key and sounder at the
    // counter, the press with its seal, and a map of the Republic on the wall
    for (const [dx, dz] of [[O.x - 3, O.z + 5.6], [O.x - 3, O.z + 9]]) {
      B.instance('desk', F.desk, 'woodDark', dx, 0, dz, 0, 1, 1, 1, true); B.phys.addBox(dx - 0.75, 0, dz - 0.4, dx + 0.75, 0.8, dz + 0.4, 'desk');
      B.instance('chair', F.chair, 'leather', dx, 0, dz + 0.75, Math.PI, 1, 1, 1, true);
      B.instance('si:dlamp', () => mergeGeometries([cyl(0.07, 0.09, 0.03, 12, 0, 0.015, 0), cyl(0.012, 0.012, 0.3, 6, 0, 0.16, 0), cyl(0.04, 0.13, 0.1, 14, 0, 0.33, 0)]), 'brass', dx + 0.5, 0.78, dz - 0.15, 0, 1, 1, 1, false);
      for (let k = 0; k < 3; k++) B.instance('si:paper', () => box(0.21, 0.004, 0.29, 0, 0.002, 0), 'paper', dx - 0.3 + k * 0.05, 0.785 + k * 0.004, dz + 0.05 - k * 0.03, 0.1 * k, 1, 1, 1, false); }
    for (let k = 0; k < 6; k++) { const fz = O.z + 2.4 + k * 0.62; B.instance('si:filing', () => mergeGeometries([box(0.5, 1.3, 0.6, 0, 0.65, 0), ...[0, 1, 2, 3].map((j) => box(0.1, 0.03, 0.02, 0, 0.25 + j * 0.31, -0.31))]), 'woodDark', x0 + 0.36, 0, fz, -Math.PI / 2, 1, 1, 1, true); }
    B.phys.addBox(x0, 0, O.z + 2.1, x0 + 0.7, 1.3, O.z + 6.3, 'desk');
    B.instance('si:tkey', () => mergeGeometries([box(0.22, 0.03, 0.12, 0, 0.015, 0), box(0.18, 0.015, 0.02, 0.02, 0.045, 0).rotateZ(0.08), cyl(0.018, 0.018, 0.02, 10, 0.1, 0.06, 0)]), 'brass', cx0 + 0.6, 1.06, cz - 0.1, 0, 1, 1, 1, false);
    B.instance('si:sounder', () => mergeGeometries([box(0.24, 0.04, 0.16, 0, 0.02, 0), cyl(0.03, 0.03, 0.1, 10, -0.05, 0.09, 0), cyl(0.03, 0.03, 0.1, 10, 0.05, 0.09, 0), box(0.18, 0.02, 0.03, 0, 0.15, 0)]), 'woodDark', cx0 + 1.0, 1.06, cz - 0.1, 0, 1, 1, 1, false);
    B.instance('si:sealpress', () => mergeGeometries([box(0.14, 0.03, 0.2, 0, 0.015, 0), cyl(0.03, 0.035, 0.18, 10, 0, 0.12, 0.05), box(0.02, 0.02, 0.22, 0, 0.22, -0.02)]), 'iron', cx0 + 1.6, 1.06, cz - 0.08, 0, 1, 1, 1, false);
    B.box(x0 + 0.06, 1.6, O.z + 8.2, x0 + 0.08, 2.8, O.z + 10.4, paint(M, 0xd8c8a0, 0.9), { collide: false, cast: false });
    browse.push([O.x - 1.6, O.z + 4.4, -Math.PI / 2], [O.x - 3, O.z + 6.35, 0, 'seat']);
  }
  if (kind === 'fancy') {
    // fancy goods: glass-topped tables of small things, a rocking horse and a train for the children, a camera on its
    // tripod, a gramophone on its stand, jars of tobacco, and buckets of flowers by the door
    for (const tz of [O.z + 4.4, O.z + 8]) {
      B.box(O.x - 4.2, 0, tz - 0.45, O.x - 1.4, 0.82, tz + 0.45, 'walnut', { tag: 'desk' }); B.box(O.x - 4.2, 0.82, tz - 0.45, O.x - 1.4, 0.84, tz + 0.45, 'glass', { collide: false, cast: false });
      for (let k = 0; k < 10; k++) B.instance('si:trinket', () => box(1, 1, 1, 0, 0.5, 0), paint(M, [0xb8352a, 0xd9a531, 0x2f5a8a, 0x5e8c32, 0x8a4a8a, 0xe0d6b8][k % 6], 0.5), O.x - 3.9 + (k % 5) * 0.55, 0.84, tz - 0.18 + Math.floor(k / 5) * 0.36, R(), 0.12 + R() * 0.1, 0.06 + R() * 0.1, 0.1, false); }
    B.instance('si:rhorse', () => { const rock = new THREE.TorusGeometry(0.55, 0.025, 6, 20, Math.PI * 0.6).rotateZ(Math.PI * 1.2).translate(0, 0.62, 0); return mergeGeometries([rock, box(0.7, 0.22, 0.2, 0, 0.5, 0), box(0.14, 0.32, 0.16, 0.36, 0.72, 0).rotateZ(-0.3), box(0.08, 0.3, 0.08, -0.25, 0.3, 0.06), box(0.08, 0.3, 0.08, 0.25, 0.3, 0.06), box(0.08, 0.3, 0.08, -0.25, 0.3, -0.06), box(0.08, 0.3, 0.08, 0.25, 0.3, -0.06)]); }, 'fabricRed', O.x + 2.6, 0, O.z + 7.4, 0.5, 1, 1, 1, true);
    for (let k = 0; k < 4; k++) B.instance('si:train', () => mergeGeometries([box(0.3, 0.14, 0.14, 0, 0.1, 0), cyl(0.04, 0.04, 0.16, 8, 0.12, 0.2, 0)]), paint(M, [0x2a4a9a, 0xc8302a, 0x2a6a3a, 0x1a1a1a][k], 0.4, 0.3), O.x + 1.0 + k * 0.36, 0, O.z + 9.6, 0, 1, 1, 1, false);
    B.instance('si:tripod', () => mergeGeometries([box(0.24, 0.2, 0.3, 0, 1.45, 0), cyl(0.06, 0.06, 0.1, 12, 0, 1.45, -0.2).rotateX(Math.PI / 2), ...[0, 1, 2].map((k) => box(0.03, 1.4, 0.03, 0, 0.7, 0).rotateZ(0.18).rotateY(k * 2.1))]), 'ebony', O.x + 3.4, 0, O.z + 2.8, 0.6, 1, 1, 1, true);
    B.instance('si:gram', () => mergeGeometries([box(0.4, 0.2, 0.4, 0, 0.9, 0), box(0.44, 0.8, 0.44, 0, 0.4, 0), new THREE.ConeGeometry(0.28, 0.5, 16, 1, true).rotateX(-1.2).translate(0.06, 1.22, -0.1)]), 'walnut', O.x + 3.6, 0, O.z + 10.6, -0.4, 1, 1, 1, true);
    for (let k = 0; k < 5; k++) { const fx = O.x - 4.6 + k * 0.45; B.instance('si:bucket', () => cyl(0.16, 0.13, 0.36, 12, 0, 0.18, 0), 'iron', fx, 0, O.z + 1.4, 0, 1, 1, 1, false);
      for (let j = 0; j < 7; j++) B.instance('si:bloom' + (k % 4), () => new THREE.SphereGeometry(0.05, 8, 6).translate(0, 0.62, 0), paint(M, [0xc43a5a, 0xe8c040, 0xf0eee8, 0xd86a2a][k % 4], 0.7), fx + (j % 3 - 1) * 0.07, (j % 2) * 0.08, O.z + 1.4 + (Math.floor(j / 3) - 1) * 0.07, 0, 1, 1, 1, false); }
    browse.push([O.x - 2.8, O.z + 5.3, Math.PI], [O.x - 2.8, O.z + 8.9, Math.PI]);
  }
  // ---- the goods themselves, where they sit: walk up to a crate, a rack or a shelf and buy from it
  const W2 = {
    grocer: [[O.x - 3.4, O.z + 4, 'the fruit crates', [['apples', 'A bag of apples', 2, 'food'], ['pears', 'Pears, a pound', 2, 'food'], ['plums', 'A punnet of plums', 2, 'food']]],
      [O.x - 3.4, O.z + 7, 'the vegetables', [['potatoes', 'Potatoes, five pounds', 2, 'food'], ['onions', 'Onions, a string', 1, 'food'], ['kale', 'A head of kale', 1, 'food']]],
      [x0 + 1.4, z1 - 2.9, 'the barrels', [['herring', 'Smoked herring', 3, 'food'], ['pickles', 'Pickles from the barrel', 1, 'food'], ['flour', 'Flour, a sack', 4, 'food']]]],
    general: [[O.x - 3.4, O.z + 4, 'the crates', [['apples', 'A bag of apples', 2, 'food'], ['candles', 'A box of candles', 2, 'house'], ['soap', 'Soap, three bars', 1, 'house']]],
      [x0 + 1.4, z1 - 2.9, 'the barrels', [['flour', 'Flour, a sack', 4, 'food'], ['coffee', 'Coffee, a pound', 4, 'food'], ['lamp', 'Lamp oil, a quart', 2, 'house']]]],
    cafe: [[(cx0 + cx1) / 2 - 1.6, cz - 1.0, 'the cake stand', [['pie', 'A slice of apple pie', 2, 'eat'], ['cake', 'Chocolate cake', 3, 'eat'], ['coffee', 'A cup of coffee', 1, 'eat']]]],
    cloth: [[O.x - 1.4, O.z + 4, 'the coat rack', [['scarf', 'A wool scarf', 6, 'wear'], ['gloves', 'Kid gloves', 8, 'wear'], ['hat', 'A felt hat', 12, 'wear']]],
      [O.x - 1.4, O.z + 7.5, 'the shirts', [['shirt', 'A white shirt', 9, 'wear'], ['tie', 'A silk tie', 5, 'wear'], ['socks', 'Socks, three pair', 2, 'wear']]]],
    books: [[x0 + 1.2, O.z + 3.2, 'the shelves', [['novel', 'A novel', 4, 'book'], ['history', 'A history of the Republic', 7, 'book'], ['verse', 'A book of verse', 3, 'book']]],
      [O.x - 2.5, O.z + 6, 'the new books table', [['newbook', 'Something new this month', 5, 'book'], ['almanac', 'The almanac', 2, 'book'], ['map', 'A map of the state', 3, 'book']]]],
    hardware: [[x0 + 1.0, O.z + 5, 'the tool wall', [['hammer', 'A claw hammer', 5, 'house'], ['saw', 'A hand saw', 8, 'house'], ['nails', 'Nails, a pound', 1, 'house']]],
      [O.x + 0.8, O.z + 5.5, 'the paint cans', [['paint', 'Paint, a gallon', 6, 'house'], ['brush', 'A good brush', 2, 'house'], ['rope', 'Rope, fifty feet', 3, 'house']]]],
    bakery: [[(cx0 + cx1) / 2 - 1, cz - 1.0, 'the bread racks', [['loaf', 'A white loaf', 1, 'food'], ['rye', 'Rye bread', 1, 'food'], ['rolls', 'A dozen rolls', 2, 'food']]],
      [O.x - 2.8, O.z + 6.6, 'the cakes', [['cake2', 'A honey cake', 3, 'eat'], ['tart', 'An apple tart', 2, 'eat'], ['olie', 'Oliebollen, a bag', 2, 'eat']]]],
    barber: [[x1 - 2.4, O.z + 5, 'the chair', [['cut', 'A haircut', 3, 'wear'], ['shave', 'A shave with a hot towel', 2, 'wear'], ['tonic2', 'Hair tonic', 2, 'wear']]]],
    butcher: [[O.x - 2.6, O.z + 7, 'the block', [['chops', 'Pork chops, two', 4, 'food'], ['sausage', 'Smoked sausage', 3, 'food'], ['stew', 'Stewing beef, a pound', 3, 'food']]]],
    watch: [[O.x - 3.1, O.z + 4.5, 'the watch cases', [['pocketw', 'A silver pocket watch', 24, 'wear'], ['wristw', 'A wristwatch on a strap', 30, 'wear'], ['chain', 'A watch chain', 6, 'wear']]],
      [O.x - 3.1, O.z + 7.7, 'the ring trays', [['ring', 'A plain gold ring', 40, 'wear'], ['studs', 'Cufflinks and studs', 9, 'wear'], ['mend', 'Your watch cleaned and regulated', 4, 'service']]]],
    exchange: [[O.x - 2.4, O.z + 5.5, 'the sample tables', [['seedw', 'Seed wheat, a bushel', 6, 'house'], ['oats', 'Oats for a horse, a sack', 3, 'house'], ['coalc', 'Coal, a hundredweight', 2, 'house']]]],
    tavern: [[(cx0 + cx1) / 2 - 1, cz - 1.0, 'the bar', [['ale', 'A pint of ale', 1, 'eat'], ['wine', 'A glass of wine', 2, 'eat'], ['bottle', 'A bottle to take home', 5, 'house']]]],
    office: [[O.x - 1.6, O.z + 4.4, 'the counter rail', [['wire', 'A telegram, ten words', 1, 'service'], ['seal', 'A paper witnessed and sealed', 2, 'service'], ['policy', 'A year\u2019s fire policy on your house', 8, 'service']]]],
    fancy: [[O.x - 2.8, O.z + 5.3, 'the glass tables', [['toy', 'A tin toy', 3, 'house'], ['pipe', 'A briar pipe and tobacco', 4, 'wear'], ['flowers', 'A bunch of flowers', 1, 'house']]],
      [O.x - 2.8, O.z + 8.9, 'the shelves', [['portrait', 'Your portrait taken', 5, 'service'], ['records', 'A gramophone record', 2, 'house'], ['frame2', 'A silver photograph frame', 6, 'house']]]],
    chemist: [[x0 + 1.2, O.z + 4, 'the jars', [['tonic', 'A tonic', 3, 'tonic'], ['lozenges', 'Lozenges', 1, 'tonic'], ['powders', 'Headache powders', 2, 'tonic']]],
      [O.x - 1, O.z + 9, 'the soaps and scents', [['soap2', 'Lavender soap', 2, 'house'], ['cologne', 'Bay rum cologne', 6, 'wear'], ['razor', 'A safety razor', 5, 'wear']]]],
  }[kind] || [];
  const wares = W2.map(([x, z, where, items]) => ({ kind: 'shopg', x, y: 1.1, z, r: 1.4, room: key, label: where, where, items }));
  G.director?.spots.push(...wares);
  try { furnishShop(B, M, kind, O, x0, x1, z0, z1, cx0, cx1, cz); } catch (e) { console.warn('furnish shop', e); }
  // the seats for anyone who sits: chairs and benches register themselves in the builder's autoSeats
  // showcase: a panelled dado with a moulded rail, pilasters, ceiling beams, a cornice, warm sconces on the walls,
  // a patterned runner down the floor, and a hanging trade sign over the counter
  {
    for (const sx of [x0, x1]) { const a = sx === x0 ? x0 : x1 - 0.05; B.box(a, 0, z0, a + 0.05, 1.05, z1, 'woodPanel', { collide: false, cast: false }); B.box(sx === x0 ? x0 : x1 - 0.08, 1.05, z0, (sx === x0 ? x0 : x1 - 0.08) + 0.08, 1.13, z1, 'walnut', { collide: false, cast: false });
      for (let zz = z0 + 1.2; zz < z1 - 0.6; zz += 2.4) { const b = sx === x0 ? x0 : x1 - 0.1; B.box(b, 1.13, zz - 0.14, b + 0.1, H - 0.25, zz + 0.14, 'walnut', { collide: false, cast: false }); }
      for (const zz of [z0 + 3.0, z0 + 8.0, z0 + 12.5]) { const b = sx === x0 ? x0 + 0.05 : x1 - 0.3; B.box(b, 2.1, zz - 0.05, b + 0.25, 2.16, zz + 0.05, 'brass', { collide: false, cast: false }); B.instance('si:sc', () => new THREE.SphereGeometry(0.11, 10, 8), 'lampGlow', sx === x0 ? x0 + 0.3 : x1 - 0.3, 2.3, zz, 0, 1, 1.2, 1, false); }
    }
    B.box(x0, 0, z1 - 0.05, x1, 1.05, z1, 'woodPanel', { collide: false, cast: false }); B.box(x0, 1.05, z1 - 0.08, x1, 1.13, z1, 'walnut', { collide: false, cast: false });
    for (let zz = z0 + 1.5; zz < z1 - 0.5; zz += 2.5) B.box(x0, H - 0.22, zz - 0.1, x1, H, zz + 0.1, 'walnut', { collide: false, cast: false });
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.25], [x0, z1 - 0.25, x1, z1], [x0, z0, x0 + 0.25, z1], [x1 - 0.25, z0, x1, z1]]) B.box(a, H - 0.3, b, c, H - 0.2, d, 'creamWall', { collide: false, cast: false });
    B.box(O.x - 0.9, 0.002, z0 + 0.6, O.x + 0.9, 0.012, z1 - 3.9, 'carpetRed', { collide: false, cast: false });
    for (const dx of [-0.95, 0.95]) B.box(O.x + dx - 0.03, 0.002, z0 + 0.6, O.x + dx + 0.03, 0.013, z1 - 3.9, 'gold', { collide: false, cast: false });
  }
  B.room(key, 'A shop', 'Inside', x0, z0 - 0.4, x1, z1, -1, H + 0.5, { indoor: true, reverb: 0.25, surface: /marble|checker/.test(L.floor) ? 'marble' : 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  // the trades that sell to eat put up a chalk board of what is in today, on the wall between the pictures
  if (['grocer', 'cafe', 'bakery', 'butcher', 'general'].includes(kind) && W2.length) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 280; const x = c.getContext('2d');
    x.fillStyle = '#5a4128'; x.fillRect(0, 0, 384, 280); x.fillStyle = '#232a28'; x.fillRect(12, 12, 360, 256);
    x.fillStyle = 'rgba(240,236,224,.92)'; x.textAlign = 'center'; x.font = '700 30px Georgia, serif'; x.fillText(kind === 'cafe' ? 'TODAY' : 'FRESH IN', 192, 52);
    x.fillRect(120, 64, 144, 2); x.font = 'italic 24px Georgia, serif';
    const items = W2.flatMap((w) => w[3].map((it) => it[1])).slice(0, 6); items.forEach((t, i) => x.fillText(t, 192, 100 + i * 30));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.37, 1.0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    m.position.set(x0 + 0.07, 2.25, O.z + 6.5); m.rotation.y = Math.PI / 2; m.userData.zone = 'out'; G.scene.add(m); meshes.push(m);
  }
  let board = null;
  if (kind === 'exchange') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 600; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.93), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
    m.position.set((O.x + 0.3 + x1 - 0.3) / 2, 2.0, z1 - 0.13); m.rotation.y = Math.PI; m.userData.zone = 'out'; G.scene.add(m); meshes.push(m);
    board = { c, t }; paintBoard(G, board);
  }
  G.zones?.zoneOut.push(...meshes);
  G.B.rooms.push(...B.rooms);
  if (B.autoSeats) (G.B.autoSeats ||= []).push(...B.autoSeats);
  G.lights?.anchors.push(...B.lights);
  const S = { kind, key, O, board, room: B.rooms[B.rooms.length - 1], door: { x: O.x, y: 0.05, z: O.z + 1.4, yaw: 0 }, keeper: { x: (cx0 + cx1) / 2 + 0.8, z: cz + 0.95, yaw: Math.PI }, counter: { x: (cx0 + cx1) / 2 + 0.6, z: cz - 1.0 }, browse };
  // the counter, and the way out
  const sp1 = { kind: 'shopc', x: S.counter.x, y: 1.1, z: S.counter.z, r: 1.6, room: key, label: 'At the counter' }, sp2 = { kind: 'shopx', x: O.x, y: 1.1, z: O.z + 0.5, r: 1.3, room: key, label: 'Go back out' };
  G.director?.spots.push(sp1, sp2);
  BUILT.set(kind, S); return S;
}

// the boards hung in the town's own exchanges (the Grain Exchange on the Esopus wharf): painted now and every morning
export function startBoards(G) {
  const L = (G.B?.places?.boards || []).map((p) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 600; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.w * 600 / 1024), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
    m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry; G.scene.add(m); return { c, t, m, key: p.key };
  });
  const paint = () => L.forEach((b) => { try { paintBoard(G, b); } catch (e) { console.warn(e); } });
  paint(); bus.on('newday', paint);
  // the trading pit on the Grain Exchange floor takes over its board (grainpit.js)
  G.boards = L; import('../game/grainpit.js').then((g) => g.startGrainPit(G)).catch((e) => console.warn('grain pit', e));
}
// the exchange's board: the day's prices in chalk, each with which way it moved since yesterday
function paintBoard(G, bd) {
  const x = bd.c.getContext('2d'), Wd = bd.c.width, Ht = bd.c.height, s = G.career?.s || {}, MK = G.seed?.market || {}, base = MK.px || {}, E = s.eco || {};
  // today's prices: the book prices, moved by the harvest and the seams as the economy has them, and bread as it is
  const px = { grain: (base.grain || 5.6) / Math.max(0.4, E.grain || 1), bread: (+s.bread || base.bread || 2.4), coal: (base.coal || 9) / Math.max(0.5, E.sec?.coal?.out || 1), iron: (base.iron || 4) * (1 + Math.max(0, (G.seed?.world?.heat || 0)) / 300) };
  const F0 = (s.flags ||= {}), ex = (F0.exPx ||= {}); if (ex.day !== s.day) { ex.prev = ex.now || null; ex.now = px; ex.day = s.day; }
  const prev = ex.prev || {};
  x.fillStyle = '#4a3420'; x.fillRect(0, 0, Wd, Ht); x.fillStyle = '#20282a'; x.fillRect(16, 16, Wd - 32, Ht - 32);
  x.fillStyle = 'rgba(240,236,224,.94)'; x.textAlign = 'center'; x.font = '700 46px Georgia, serif'; x.fillText('TODAY\u2019S PRICES', Wd / 2, 74);
  x.font = 'italic 24px Georgia, serif'; x.fillStyle = 'rgba(240,236,224,.7)'; x.fillText(`Day ${s.day || ''}  \u00b7  bid and asked, in guilders`, Wd / 2, 108);
  const rows = [['Wheat, a bushel', px.grain, prev.grain, 1], ['Oats, a bushel', px.grain, prev.grain, 0.52], ['Barley, a bushel', px.grain, prev.grain, 0.78], ['Flour, a barrel', px.bread, prev.bread, 3.1], ['Coal, a ton', px.coal, prev.coal, 1], ['Iron, a hundredweight', px.iron, prev.iron, 1]];
  x.textAlign = 'left'; x.font = '34px Georgia, serif';
  rows.forEach(([t, v, v0, k], i) => {
    const y = 172 + i * 66, val = (v || 1) * k, bid = val * 0.985, ask = val * 1.015, up = v0 == null ? 0 : Math.sign((v || 0) - v0);
    x.fillStyle = 'rgba(240,236,224,.92)'; x.fillText(t, 60, y);
    x.textAlign = 'right'; x.fillText(bid.toFixed(2), 700, y); x.fillText(ask.toFixed(2), 860, y);
    x.fillStyle = up > 0 ? '#9fd39a' : up < 0 ? '#e39a8a' : 'rgba(240,236,224,.6)'; x.fillText(up > 0 ? '\u25b2' : up < 0 ? '\u25bc' : '\u2013', 940, y); x.textAlign = 'left';
    x.fillStyle = 'rgba(240,236,224,.25)'; x.fillRect(60, y + 18, Wd - 120, 2);
  });
  x.textAlign = 'right'; x.font = 'italic 22px Georgia, serif'; x.fillStyle = 'rgba(240,236,224,.6)'; x.fillText('BID', 700, 140); x.fillText('ASKED', 860, 140);
  bd.t.needsUpdate = true;
}
// step inside a shop from its door in the street
export async function enterShop(G, sp) {
  const name = String(sp.name || sp.label), kind = interiorOf(name), S = build(G, kind), p = G.player.body.pos;
  const SL = await import('../game/streetlife.js'), town = SL.townHere(G) || sp.state || 'Esopus';
  await G.ui.fade(true, 380);
  try {
    leave(G, true);
    visit = G.inShop = { S, name, town, out: { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI }, sp, people: [] };
    // travelled away by other means (the phone, a car): the shop empties behind you
    if (!G._shopTick) { G._shopTick = 1; (G.tickers ||= []).push(() => { if (visit && G.player.body.pos.distanceTo(new THREE.Vector3(visit.S.O.x, 0, visit.S.O.z + D / 2)) > 40) leave(G, true); }); }
    { let dn = titleCase(name), own = ''; try { const BR = await import('../game/branding.js'); dn = BR.displayName(G, name); const o = BR.ownerFor(G, { name, town }); if (o.name) own = `${o.player ? 'owned' : 'kept'} by ${o.name}`; } catch (e) { }
    S.room.name = dn; S.room.sub = [town, own, S.kind === 'cafe' || S.kind === 'tavern' ? 'open till late' : 'open'].filter(Boolean).join(' \u00b7 '); }
    if (S.board) try { paintBoard(G, S.board); } catch (e) { console.warn(e); }
    G.teleport(S.door.x, S.door.y, S.door.z, 0);
    // the keeper behind the counter, and whoever else is in
    const r = rng('inside:' + name + ':' + G.career.s.day), keeperName = keeperOf(G, name), own = ownerOf(G, name);
    const put = (n, g) => { n.script = g; n.placeAt(g); visit.people.push(n); };
    // the owner, the same person the town knows: their face, their name, their memory of you
    const k = G.cast.spawn({ id: 'shop:keeper', name: keeperName, p: own?.p || undefined, title: own ? `Owns ${titleCase(name)}` : `Keeps ${titleCase(name)}`, role: 'public', seed: own?.seed ?? (1000 + [...String(name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 89000, 7)), look: own?.look || null, tie: own?.tie, party: 'IND', x: S.keeper.x, y: 0, z: S.keeper.z });
    if (own) { k.job = own.job; k.ownerOf = own; }
    put(k, { type: 'spot', key: 'shop:keeper', x: S.keeper.x, y: 0, z: S.keeper.z, yaw: S.keeper.yaw }); k.doing = 'behind the counter'; k.shopKeeper = true;
    const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60, n = Math.max(S.browse.length ? 1 : 0, h < 8 || h > 20 ? 0 : 1 + Math.floor(r() * S.browse.length));   // at least one customer in, even late
    for (let i = 0; i < n; i++) { const [bx, bz, yaw] = S.browse[i]; const c = G.cast.spawn({ id: 'shop:cust' + i, title: 'A customer', role: 'public', seed: Math.floor(r() * 90000) + 1000, look: null, party: 'IND', x: bx, y: 0, z: bz });
      const seat = S.browse[i][3] === 'seat' ? (G.B.autoSeats || []).find((q) => !q.taken && Math.hypot(q.x - bx, q.z - bz) < 0.5) : null;
      put(c, seat ? { type: 'seat', key: 'shop:cust' + i, seat } : { type: 'spot', key: 'shop:cust' + i, x: bx, y: 0, z: bz, yaw }); c.doing = S.kind === 'cafe' ? 'over a coffee' : 'looking along the shelves'; }
    bus.emit('sfx', 'bell');
    try { const ST = await import('../game/shoptrade.js'); visit.trade = ST; ST.shopRec(G, town, name, S.kind); startLive(G); } catch (e) { console.warn('shop trade', e); }
  } catch (e) { console.warn('shop', e); }
  await sleep(250); await G.ui.fade(false, 500);
  G.ui.toast(`${titleCase(name)}. ${keeperOf(G, name)} looks up from the counter.`);
}
export function leave(G, quiet) {
  if (!visit) return;
  for (const n of visit.people) { try { G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } }
  LIVE.list = [];
  const o = visit.out; visit = G.inShop = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
// standing at the goods: what is here, what it costs today and whether that is cheap, fair or dear; buy it where it sits
export async function waresScene(G, sp) {
  if (!visit) return;
  const s = G.career.s, SH = await import('../game/shops.js'), SL = await import('../game/streetlife.js'), pf = SL.priceFactor(G, visit.town);
  const keeper = keeperOf(G, visit.name);
  let line = `${titleCase(sp.where)}. Each has a card with the price written on it in the keeper's hand.`;
  try {
    for (let g = 0; g < 12; g++) {
      const P = sp.items.map(([k, t, base]) => { const q = SH.priceHere(G, visit.name, k, base * pf); return { k, t, ...q }; });
      const ch = P.map((q) => ({ t: `${q.t} · ƒ${q.p < 10 ? q.p.toFixed(1).replace(/\.0$/, '') : Math.round(q.p)}, ${q.word}`, sub: q.why + (pf < 1 ? ' · the friends’ price' : pf > 1 ? ' · the price for you has gone up' : ''), dis: (s.cash || 0) < q.p }));
      ch.push({ t: 'Ask what is good today' }, { t: 'Leave it', sub: `Purse ƒ${(s.cash || 0).toFixed(1).replace(/\.0$/, '')}` });
      const i = await G.ui.say({ name: titleCase(visit.name), role: titleCase(sp.where), line, choices: ch });
      if (i == null || typeof i === 'object' || i >= ch.length - 1) break;
      if (i === P.length) { const c = P.slice().sort((a, b) => a.p / a.usual - b.p / b.usual)[0], d = P.slice().sort((a, b) => b.p / b.usual - a.p / a.usual)[0];
        line = `${keeper}, from the counter: “${c.word === 'cheap' ? `The ${c.t.replace(/^(A|An) /, '').toLowerCase()} is going cheap today.` : 'Everything is about what it was.'}${d.word === 'dear' ? ` I won’t pretend the ${d.t.replace(/^(A|An) /, '').toLowerCase()} is a bargain; it came in dear and I sell it dear.` : ''}”`; continue; }
      const it = P[i], kind = sp.items[i][3];
      s.cash = +((s.cash || 0) - it.p).toFixed(1); G.clock.minute += 2; bus.emit('sfx', 'coin');
      const L = (s.larder ||= {}); if (kind === 'food') L[it.k] = (L[it.k] || 0) + 1;
      if (kind === 'eat') { s.hunger = Math.max(0, (s.hunger ?? 0.5) - 0.3); }
      if (kind === 'tonic') { s.tired = Math.max(0, (s.tired || 0) - 0.15); }
      (s.bought ||= []).unshift({ d: s.day, t: it.t, where: visit.name, p: it.p }); if (s.bought.length > 40) s.bought.length = 40;
      if (kind === 'book') { (s.shelf ||= []).unshift({ d: s.day, t: it.t, from: visit.name }); }
      if (kind === 'wear' && it.k !== 'cut' && it.k !== 'shave') { const W = (s.wardrobe ||= { wear: [], suit: [], shirt: [], tie: [] }); (W.bought ||= []).unshift({ d: s.day, k: it.k, t: it.t, where: visit.name }); if (W.bought.length > 40) W.bought.length = 40; G.career.log(`${it.t} from ${titleCase(visit.name)} is in your wardrobe at home.`, 'town'); }
      G.career.log(`Bought ${it.t.replace(/^(A|An) /, 'a ').toLowerCase()} at ${titleCase(visit.name)}, ƒ${it.p} (${it.word}).`, 'town');
      line = `${keeper} wraps it in brown paper and takes your ƒ${it.p}. ${it.word === 'dear' ? '“I know. It came in dear.”' : it.word === 'cheap' ? '“You caught it on a good day.”' : '“Thank you kindly.”'}${kind === 'food' ? ' It goes in the larder at home.' : kind === 'eat' ? ' You eat it standing.' : kind === 'book' ? ' It will go on the shelf at home.' : ''}`;
    }
  } finally { G.ui.endTalk(); }
}
export async function counterScene(G) {
  if (!visit) return;
  // every trade opens its own counter (the bank and the general store keep the town counter)
  const key = { grocer: 'grocer', butcher: 'grocer', bakery: 'bakery', cafe: 'cafe', barber: 'barber', cloth: 'tailor', chemist: 'apothecary', hardware: 'iron', books: 'courier' }[visit.S?.kind];
  if (key) { const SH = await import('../game/shops.js'); await SH.storeScene(G, { key, label: visit.name, town: visit.town }); return; }
  const C = await import('../game/cities.js');
  await C.townShopScene(G, { ...visit.sp, name: visit.name, state: visit.town });
}
export async function exitShop(G) { await G.ui.fade(true, 350); leave(G); await sleep(200); await G.ui.fade(false, 450); }
export const inShop = () => visit;
const titleCase = (n) => String(n).toLowerCase().replace(/(^|[\s'&-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// the same keeper the counter talks with
// the shop's owner: a real townsperson who keeps it (whoever the town's books name), or, for a shop nobody in the cast
// keeps, the name on the sign, the same every day
function ownerOf(G, nm) { const f = Object.values(G.career.s.town?.firms || {}).find((x) => x.name === nm); const L = G.cast?.list || [];
  return (f?.owner && L.find((n) => (n.p?.name || n.name) === f.owner && n.job)) || L.find((n) => n.job?.place === nm && n.job.owner) || null; }
function keeperOf(G, nm) { const o = ownerOf(G, nm); return o ? (o.p?.name || o.name) : keeperName(nm, 0); }

// ---- live shoppers: townspeople who come in through the door, look along the shelves or the counter, choose something,
// pay for it at the counter (a real purchase: stock, purse, till) and go back out. They keep coming while you are inside.
const LIVE = { list: [], t: 0, seq: 0, tick: false };
const nmOf = (n) => n.p?.name || n.name;
function go(G, n, x, z, yaw) { const g = { type: 'spot', key: 'shop:live:' + n.id + ':' + (++LIVE.seq), x, y: 0, z, yaw: yaw ?? 0 }; n.script = g; try { G.cast.summon(n, g); } catch (e) { n.placeAt(g); } }
function put(n, x, z, yaw) { const g = { type: 'spot', key: 'shop:live:' + n.id + ':' + (++LIVE.seq), x, y: 0, z, yaw: yaw ?? 0 }; n.script = g; try { n.placeAt(g); } catch (e) { } }
function near(n, x, z, d = 0.7) { const p = n.pos || n.body?.pos; return !!p && Math.hypot(p.x - x, p.z - z) < d; }
function shelfPoints(S) {
  const O = S.O, pts = [];
  for (const b of S.browse || []) if (b[3] !== 'seat') pts.push([b[0], b[1], b[2]]);
  pts.push([S.counter.x - 1.2, S.counter.z - 0.2, Math.PI], [O.x + 0.2, O.z + 13.2, Math.PI], [O.x - 3.0, O.z + 12.6, Math.PI]);
  return pts;
}
function pickShopper(G, taken) {
  const L = (G.cast?.list || []).filter((n) => n.state !== 'gone' && !n.script && !taken.has(nmOf(n)) && (n.role === 'public' || n.role === 'wander' || n.wset) && !n.shopKeeper && n.role !== 'guard');
  const pool = L.length ? L : (G.cast?.list || []).filter((n) => n.state !== 'gone' && !taken.has(nmOf(n)) && !n.shopKeeper);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}
function spawnLive(G) {
  const v = visit; if (!v) return;
  const S = v.S, O = S.O;
  const taken = new Set(v.people.map(nmOf));
  const src = pickShopper(G, taken);
  const name = src ? nmOf(src) : null;
  const id = 'shop:live' + (++LIVE.seq);
  const n = G.cast.spawn({ id, name: name || undefined, p: src?.p || undefined, title: 'A customer', role: 'public', seed: src?.seed ?? (Math.floor(Math.random() * 90000) + 1000), look: src?.look || null, party: 'IND', x: O.x + (Math.random() - 0.5) * 0.8, y: 0, z: O.z + 1.0 });
  n.shopLive = { shop: v.name, town: v.town, kind: S.kind, stage: 'in', t: 0, bought: null, want: null };
  n.doing = 'coming in to shop';
  v.people.push(n); LIVE.list.push(n);
  const pts = shelfPoints(S), p = pts[Math.floor(Math.random() * pts.length)];
  n.shopLive.pt = p;
  go(G, n, p[0], p[1], p[2]);
}
function dropLive(G, n) {
  const v = visit; try { G.cast.remove(n); } catch (e) { }
  if (v) v.people = v.people.filter((x) => x !== n);
  LIVE.list = LIVE.list.filter((x) => x !== n);
}
function startLive(G) {
  LIVE.list = []; LIVE.t = 0;
  if (!LIVE.tick) { LIVE.tick = true; (G.tickers ||= []).push((dt) => { try { liveTick(G, dt); } catch (e) { console.warn('live shoppers', e); } }); }
  const S = visit?.S; if (!S || !CATALOG_OK(S.kind)) return;
  spawnLive(G); if (['cafe', 'tavern', 'grocer', 'general', 'bakery'].includes(S.kind)) spawnLive(G);
}
function CATALOG_OK(kind) { return !!visit?.trade?.sells?.(kind); }
function liveTick(G, dt) {
  const v = visit; if (!v) { LIVE.list = []; return; }
  if (!CATALOG_OK(v.S.kind)) return;
  const S = v.S, O = S.O, ST = v.trade;
  const now = performance.now() / 1000; dt = Math.min(2, Math.max(0, now - (LIVE.wall ?? now))); LIVE.wall = now;
  LIVE.t += dt;
  if (LIVE.t > 9 && LIVE.list.length < 3) { LIVE.t = 0; spawnLive(G); }
  for (const n of LIVE.list.slice()) {
    const L = n.shopLive; if (!L) continue;
    L.t += dt;
    if (L.stage === 'in') {
      if (L.t > 25 && !near(n, L.pt[0], L.pt[1], 0.9)) put(n, L.pt[0], L.pt[1], L.pt[2]);
      if (near(n, L.pt[0], L.pt[1], 0.9) || L.t > 25) { L.stage = 'browse'; L.t = 0; n.doing = S.kind === 'cafe' ? 'looking at the cake stand' : S.kind === 'tavern' ? 'waiting at the bar' : S.kind === 'watch' ? 'bent over the watch cases' : 'looking along the shelves'; }
    } else if (L.stage === 'browse') {
      if (L.t > 5 + (n.seed % 5)) {
        // choose something that is on the shelf
        const sh = ST.shopRec(G, v.town, v.name, S.kind), cat = ST.CATALOG[sh.k] || [];
        const ok = cat.filter(([k]) => sh.k === 'barber' || (sh.stock[k] || 0) > 0);
        if (!ok.length) { L.stage = 'out'; L.t = 0; n.doing = 'leaving, the shelves are bare'; n.shopLive.bought = { ok: false, why: 'sold out' }; go(G, n, O.x, O.z + 1.0, Math.PI); continue; }
        L.want = ok[Math.floor(Math.random() * ok.length)];
        L.stage = 'counter'; L.t = 0; n.doing = 'taking ' + L.want[1] + ' to the counter';
        go(G, n, S.counter.x + ((n.seed % 3) - 1) * 0.6, S.counter.z - 0.1, Math.PI);
      }
    } else if (L.stage === 'counter') {
      if (L.t > 25 && !near(n, S.counter.x, S.counter.z, 1.6)) put(n, S.counter.x, S.counter.z - 0.1, Math.PI);
      if (near(n, S.counter.x, S.counter.z, 1.6) || L.t > 25) {
        if (L.t < 2.5 && near(n, S.counter.x, S.counter.z, 1.6)) { n.doing = 'paying at the counter'; continue; }
        L.bought = ST.npcBuy(G, v.town, v.name, S.kind, nmOf(n), true, L.want?.[0]);
        L.stage = 'paid'; L.t = 0;
        n.doing = L.bought?.ok ? 'bought ' + L.bought.name + ' for ' + money(L.bought.p) : L.bought?.why === 'short' ? 'counting out coins, short of the price' : 'leaving empty-handed';
        (L.boughtAll ||= []).push(L.bought);
      }
    } else if (L.stage === 'paid') {
      if (L.t > 2.5) { L.stage = 'out'; L.t = 0; go(G, n, O.x, O.z + 1.0, Math.PI); }
    } else if (L.stage === 'out') {
      if (near(n, O.x, O.z + 1.0, 1.2) || L.t > 30) dropLive(G, n);
    }
  }
}
// ---- talking with the people in a shop, grounded in the shelf, the prices and the till
export function shopTalkChoices(G, n) {
  const v = visit; if (!v || !v.people.includes(n) || !v.trade) return [];
  const ST = v.trade, sh = ST.shopRec(G, v.town, v.name, v.S.kind);
  if (n.shopKeeper) return [
    { t: 'How is trade today?', k: 'shoptalk', q: 'trade' },
    { t: 'What is on the shelves?', k: 'shoptalk', q: 'stock' },
    { t: 'Why are prices what they are?', k: 'shoptalk', q: 'prices' },
    { t: 'I would like to buy something.', k: 'shoptalk', q: 'buy' }];
  return [
    { t: 'What are you buying?', k: 'shoptalk', q: 'buying' },
    { t: 'How are the prices here?', k: 'shoptalk', q: 'prices' },
    { t: 'How is trade in town?', k: 'shoptalk', q: 'trade' }];
}
const money = (x) => 'ƒ' + (+x).toFixed(2).replace(/\.00$/, '');
function shelfWords(G, v) {
  const ST = v.trade, sh = ST.shopRec(G, v.town, v.name, v.S.kind), cat = ST.CATALOG[sh.k] || [];
  return cat.map(([k, nm]) => { const q = ST.priceOf(G, sh, k); return { k, nm, left: sh.stock[k] ?? 0, ...q }; });
}
export function shopTalkLine(G, n) {
  const v = visit; if (!v || !v.people.includes(n) || !v.trade) return null;
  const W = shelfWords(G, v); if (!W.length) return null;
  const cheap = W.slice().sort((a, b) => a.p / a.usual - b.p / b.usual)[0], dear = W.slice().sort((a, b) => b.p / b.usual - a.p / a.usual)[0];
  if (n.shopKeeper) return 'Good day. ' + (dear.word === 'dear' ? 'The ' + bare(dear.nm) + ' ' + isAre(dear.nm) + ' dear just now, ' + money(dear.p) + '.' : cheap.word === 'cheap' ? 'The ' + bare(cheap.nm) + ' ' + isAre(cheap.nm) + ' going cheap, ' + money(cheap.p) + '.' : 'Prices are about what they were.') + ' What can I get you?';
  const L = n.shopLive;
  if (L?.bought?.ok) return 'I just bought ' + bare(L.bought.name) + ' for ' + money(L.bought.p) + '.';
  if (L?.want) return 'I am after ' + bare(L.want[1]) + '. ' + (dear.word === 'dear' ? 'Things have got dear.' : 'Prices are fair enough.');
  return S_kind_word(v.S.kind) + (dear.word === 'dear' ? ' Though the ' + bare(dear.nm) + ' ' + isAre(dear.nm) + ' dear today.' : '');
}
const bare = (t) => String(t).replace(/^(a|an|the) /i, '');
const isAre = (t) => (!/^(a|an|the) /i.test(String(t)) && /s$/i.test(String(t)) ? 'are' : 'is');
const S_kind_word = (k) => k === 'cafe' ? 'Just having a coffee and watching the room.' : k === 'tavern' ? 'Just having a drink and watching the room.' : 'Just looking to see what is in.';
export function shopTalkAnswer(G, n, q) {
  const v = visit; if (!v || !v.trade) return 'Nothing to say.';
  const ST = v.trade, sh = ST.shopRec(G, v.town, v.name, v.S.kind), W = shelfWords(G, v), t = ST.tradeOf(G);
  const ow = ST.ownerOf(G, v.town, v.name);
  const list = W.map((w) => w.nm + ' ' + money(w.p) + ' (' + w.word + (sh.k === 'barber' ? '' : ', ' + w.left + ' left') + ')').join('; ');
  const low = W.filter((w) => sh.k !== 'barber' && w.left <= 5);
  if (q === 'stock') return W.length ? 'On the shelves: ' + list + '.' + (sh.on.length ? ' I have ' + sh.on.length + ' restock order' + (sh.on.length > 1 ? 's' : '') + ' in with the wholesaler.' : '') : 'Nothing on the shelves.';
  if (q === 'prices') {
    const dear = W.filter((w) => w.word === 'dear'), cheap = W.filter((w) => w.word === 'cheap');
    return (dear.length ? 'The ' + dear.map((w) => bare(w.nm)).join(', ') + ' came in dear' + (low.length ? ', and the shelf is thin' : '') + '. ' : '') + (cheap.length ? 'The ' + cheap.map((w) => bare(w.nm)).join(', ') + (cheap.length > 1 ? ' are cheap. ' : ' ' + isAre(cheap[0].nm) + ' cheap. ') : '') + (!dear.length && !cheap.length ? 'Prices are fair today. ' : '') + 'Prices follow what comes in from the wholesaler and how fast the shelf empties.';
  }
  if (q === 'trade') {
    const td = t.today;
    return (n.shopKeeper ? 'We have taken ' + money(sh.rev) + ' at this counter since the shelves were counted, ' + sh.sold + ' sales. ' : '') + 'Across the town shops today: ' + td.sales + ' sales, ' + money(td.rev) + ' taken, ' + td.restockOrders + ' restock orders, ' + money(td.restockCost) + ' paid to the wholesalers' + (td.lost ? ', ' + td.lost + ' customers turned away sold out' : '') + '.' + (ow.player ? ' This shop is yours.' : ow.name ? ' ' + ow.name + ' keeps this shop.' : '');
  }
  if (q === 'buying') {
    const L = n.shopLive, purse = ST.purseOf(G, nmOf(n));
    if (L?.bought?.ok) return 'I bought ' + bare(L.bought.name) + ' for ' + money(L.bought.p) + '. I have ' + money(purse) + ' left in my purse.';
    if (L?.want) return 'I am getting ' + bare(L.want[1]) + '. I have ' + money(purse) + ' on me.';
    return ({ cafe: 'A coffee, and maybe a slice of cake. ', tavern: 'A drink after work. ', watch: 'Something that keeps time and lasts. ', exchange: 'Seed and feed, at the board price. ', fancy: 'A present for someone. ', cloth: 'Something to wear that will last. ', books: 'Something to read. ' }[v.S.kind] || 'Whatever is fresh and not too dear. ') + 'I have ' + money(purse) + ' on me.';
  }
  return 'Well.';
}
export function shopTalkCtx(G, n) {
  const v = visit; if (!v || !v.people.includes(n) || !v.trade) return null;
  const W = shelfWords(G, v);
  const who = n.shopKeeper ? 'You keep ' + titleCase(v.name) + ' in ' + v.town + ' and are behind its counter.' : 'You are a customer in ' + titleCase(v.name) + ' in ' + v.town + (n.shopLive?.want ? ', here for ' + n.shopLive.want[1] : '') + (n.shopLive?.bought?.ok ? ', and you just bought ' + n.shopLive.bought.name : '') + '.';
  return who + ' On sale here: ' + W.map((w) => w.nm + ' at ' + money(w.p) + ' (' + w.word + (v.S.kind === 'barber' ? '' : ', ' + w.left + ' in stock') + ')').join('; ') + '.';
}
