// The town kit: streets, blocks and buildings in each state's own way of building, as the original drew them
// (Dutch step gables in Nieuw Oranje and the Dutch states, brick rows in the midlands, clapboard false fronts in the
// prairie and Yankee states, galleried fronts in the delta, adobe parapets on the high plains, stone cottages in the
// mountains), with the original's shopfronts: a fascia with the shop's name, display windows with mullions, a
// recessed door, a striped awning, shuttered windows above. One kit builds the new blocks of Esopus and every city
// in the Republic you can travel to.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G as F } from './furniture.js';
import { rng } from '../util.js';
import { dressTown, shopGlass, windowKinds, interiorOf } from './towndetail.js';

export const STYLE_BY_CULT = { dutch: 'dutch_gable', yankee: 'clapboard', pacific: 'clapboard', prairie: 'clapboard', midlands: 'brick_row', delta: 'gallery', highplains: 'adobe', mountain: 'stone_cottage' };
export const STYLES = {
  dutch_gable: { wall: 'brick', cols: [0x9a4a36, 0x7b3a30, 0xa5553c, 0x8a4434, 0x6e3a2e], top: 'gable', roof: 0x3c3a3a, trim: 0xf1ece0, shut: 0x24503a, door: 0x2a3a2a },
  brick_row: { wall: 'brick', cols: [0x9a4a36, 0xb5654a, 0x8e5a44, 0x7b3a30, 0xa86a4c], top: 'cornice', roof: 0x3a3a3c, trim: 0xe8e0cc, shut: 0x1d2b44, door: 0x2a1d14 },
  clapboard: { wall: 'siding', cols: [0xf3f0e8, 0xdfe6e8, 0xe8dcc0, 0xc9d6c6, 0xd9c4b8], top: 'falsefront', roof: 0x45484c, trim: 0xffffff, shut: 0x22303c, door: 0x6a1a1e },
  gallery: { wall: 'siding', cols: [0xe9d7b5, 0xcfe0d4, 0xe8c9c0, 0xd8d0e6, 0xf2ecd8], top: 'cornice', roof: 0x5a5048, trim: 0xffffff, shut: 0x2f5a3a, door: 0x2f4a6a, raised: true },
  adobe: { wall: 'stone', cols: [0xc89b6e, 0xb88a5e, 0xd4a97c, 0xc4946a, 0xdcb48a], top: 'parapet', roof: 0x8a6a4a, trim: 0xd8c0a0, shut: 0x2d5f8a, door: 0x2d5f8a },
  stone_cottage: { wall: 'stone', cols: [0x8e8678, 0x9a9282, 0x7e776a, 0xa39a88, 0x878070], top: 'cornice', roof: 0x3e4248, trim: 0xd8d2c4, shut: 0x5a2a24, door: 0x3a2a1c },
};
// the original's high street, and more in the same spirit
export const SIGNS = ["VAUGHN'S DINER", 'ORANJE APOTHEEK', 'DE GOUDEN KROON', 'BAKKERIJ DE KROON', 'CONSULAR POST', 'THE NO7 LEDGER', 'VAN DIJK & ZONEN', 'TOBACCONIST',
  'HABERDASHERY', 'BOOKSELLER', 'CAFE ZEVEN', 'BANK OF NIEUW ORANJE', 'WATCHMAKER', 'TAILOR & CUTTER', 'CINEMA REX', 'FLORIST', 'HOEDENMAKER', 'SHOEMAKER', 'STATIONER',
  'DE VRIES GROCER', 'PHOTOGRAPHER', 'PASTRY & TEA', 'RADIO & ELECTRIC', 'OPTICIAN', 'TOY SHOP', 'BARBER', 'FISHMONGER', 'WINE & SPIRITS', 'MUSIC HALL', 'LAUNDRY'];
const TRADES = ['HARDWARE', 'DRY GOODS', 'BUTCHER', 'CHEESE & DAIRY', 'SADDLERY', 'PAWNBROKER', 'NOTARY', 'GUNSMITH', 'JEWELLER', 'COBBLER', 'TEA ROOM', 'LUNCH COUNTER', 'TAVERN', 'BILLIARDS',
  'DRUG STORE', 'FURNITURE', 'SEED & FEED', 'TELEGRAPH', 'INSURANCE', 'SAVINGS & LOAN', 'MILLINER', 'GROCER', 'BAKERY', 'NEWSAGENT', 'CHANDLER', 'TAILOR', 'LAUNDERETTE', 'COAL MERCHANT'];
const OWNERS = ['VAN HOUTEN', 'KOWALSKI', 'MERCER', 'DE BOER', 'HALLORAN', 'OKAFOR', 'BRANDT', 'LINDQVIST', 'PELL', 'CROWE', 'WEXLEY', 'TEN BOOM', 'DANFORTH', 'STRAND', 'AMBRISTER', 'FAIRWEATHER', 'HARGREAVE', 'SISTO', 'DE GROOT', 'VILLANUEVA', 'MCCARTHY', 'NIEUWENHUIS', 'ACHEBE', 'BOS'];
export const CHIMNEYS = [];   // the tops of the chimneys with a fire lit below; smoke.js draws what comes out
export const styleFor = (cult) => STYLE_BY_CULT[cult] || 'brick_row';

// ------------------------------------------------------------------ materials (made once, shared by every town)
let MC = null;
function sidingTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 32) { const g = x.createLinearGradient(0, y, 0, y + 32); g.addColorStop(0, '#ffffff'); g.addColorStop(0.85, '#e4e0d8'); g.addColorStop(1, '#a9a49a'); x.fillStyle = g; x.fillRect(0, y, 64, 32); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
function stripeTex(a, b) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
function mats(M) {
  if (MC) return MC; MC = {};
  const hex = (n) => n.toString(16).padStart(6, '0'), base = { brick: M.brick, stone: M.ashlar, plaster: M.plaster };
  const siding = sidingTex();
  MC.wall = (kind, col) => { const k = 'tk:' + kind + ':' + hex(col); if (!M[k]) { const b = base[kind]; const lighten = kind === 'brick' ? new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.45) : new THREE.Color(col);
    const m = new THREE.MeshStandardMaterial({ color: lighten, map: kind === 'siding' ? siding : b?.map || null, normalMap: kind === 'siding' ? null : b?.normalMap || null, roughness: 0.92 }); m.userData.uv = kind === 'siding' ? 2.4 : kind === 'brick' ? 0.7 : kind === 'stone' ? 1.6 : b?.userData.uv || 2; m.name = k; M[k] = m; } return k; };
  MC.paint = (col, rough = 0.6) => { const k = 'tk:p:' + hex(col); if (!M[k]) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough }); m.userData.uv = 1; m.name = k; M[k] = m; } return k; };
  MC.awn = [['#7a1f22', '#efe6d2'], ['#1f4a3a', '#efe6d2'], ['#26405f', '#efe6d2'], ['#6a4a1c', '#f1d99a'], ['#4a2a52', '#efe6d2'], ['#2f5a5f', '#f3ead6']].map(([a, b], i) => { const k = 'tk:awn' + i; if (!M[k]) { const m = new THREE.MeshStandardMaterial({ map: stripeTex(a, b), roughness: 0.9, side: THREE.DoubleSide }); m.userData.uv = 1; M[k] = m; } return k; });
  return MC;
}

// ------------------------------------------------------------------ instanced parts (unit geometry, facing +z)
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const P = {
  glass: () => box(1.0, 1.5, 0.04, 0, 0.75, 0.0),
  frame: () => mergeGeometries([box(1.16, 0.08, 0.1, 0, 1.54, 0.03), box(1.16, 0.08, 0.1, 0, -0.04, 0.03), box(0.08, 1.6, 0.1, -0.54, 0.75, 0.03), box(0.08, 1.6, 0.1, 0.54, 0.75, 0.03), box(1.0, 0.04, 0.06, 0, 0.95, 0.03), box(0.04, 1.5, 0.06, 0, 0.75, 0.03), box(1.34, 0.08, 0.2, 0, -0.1, 0.07), box(1.3, 0.12, 0.12, 0, 1.66, 0.05)]),
  shut: () => mergeGeometries([box(0.46, 1.5, 0.04, -0.8, 0.75, 0.05), box(0.46, 1.5, 0.04, 0.8, 0.75, 0.05)]),
  awning: () => { const g = new THREE.PlaneGeometry(1, 1.7, 1, 1); g.rotateX(-Math.PI / 2 + 0.36); g.translate(0, 0, 0.8); return g; },
  roof: () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; },
  post: () => box(0.16, 1, 0.16, 0, 0.5, 0),
  viga: () => new THREE.CylinderGeometry(0.11, 0.11, 0.9, 7).rotateX(Math.PI / 2).translate(0, 0, 0.3),
  trunk: () => new THREE.CylinderGeometry(0.14, 0.22, 3.2, 7).translate(0, 1.6, 0),
  crown: () => { const g = new THREE.IcosahedronGeometry(1.9, 1); g.scale(1, 0.85, 1); g.translate(0, 4.4, 0); return g; },
  crown2: () => { const g = new THREE.IcosahedronGeometry(1.3, 1); g.translate(0.9, 3.6, 0.4); return g; },
  tank: () => mergeGeometries([new THREE.CylinderGeometry(1.4, 1.4, 2.6, 12).translate(0, 3.3, 0), new THREE.ConeGeometry(1.55, 0.9, 12).translate(0, 5.05, 0), ...[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z]) => box(0.12, 2, 0.12, x, 1, z))]),
  chimney: () => box(0.7, 1.6, 0.7, 0, 0.8, 0),
  stack: () => new THREE.CylinderGeometry(0.9, 1.3, 26, 12).translate(0, 13, 0),
  crane: () => mergeGeometries([box(1.2, 16, 1.2, 0, 8, 0), box(1.0, 1.0, 18, 0, 16.5, 5), box(0.6, 3, 0.6, 0, 18.5, -2), box(2.4, 1.8, 2.4, 0, 1, 0)]),
  elevator: () => mergeGeometries([...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(2.6, 2.6, 22, 14).translate(i * 5.4, 11, 0)), box(4, 30, 5, -4.8, 15, 0)]),
  headframe: () => mergeGeometries([box(0.5, 20, 0.5, -3, 10, -3), box(0.5, 20, 0.5, 3, 10, -3), box(0.5, 20, 0.5, -3, 10, 3), box(0.5, 20, 0.5, 3, 10, 3), box(6.6, 0.5, 6.6, 0, 20, 0), new THREE.CylinderGeometry(2, 2, 0.4, 16).rotateX(Math.PI / 2).translate(0, 21.5, 0), box(0.4, 18, 0.4, 0, 11, -7).rotateX(0.35)]),
  logs: () => mergeGeometries(Array.from({ length: 10 }, (_, i) => new THREE.CylinderGeometry(0.32, 0.32, 9, 8).rotateZ(Math.PI / 2).translate(0, 0.33 + Math.floor(i / 4) * 0.58, (i % 4) * 0.66 - 1 + (Math.floor(i / 4) % 2) * 0.33))),
  derrick: () => mergeGeometries([new THREE.ConeGeometry(2.4, 18, 4, 1, true).translate(0, 9, 0), box(5, 0.4, 5, 0, 0.2, 0)]),
  windmill: () => mergeGeometries([new THREE.CylinderGeometry(2.2, 3.6, 12, 8).translate(0, 6, 0), new THREE.ConeGeometry(2.8, 3, 8).translate(0, 13.5, 0), ...[0, 1, 2, 3].map((i) => box(0.5, 9, 0.12, 0, 0, 0).translate(0, 4.5, 0).rotateZ(i * Math.PI / 2).translate(0, 13, 3.1))]),
  // a window's dressing in the wall: a projecting sill on corbels, a flat-arch lintel with a keystone, and dark
  // reveals at the jambs so the glass reads as set back in the thickness of the wall
  surr: () => mergeGeometries([box(1.42, 0.09, 0.2, 0, -0.1, 0.1), box(0.12, 0.08, 0.14, -0.5, -0.19, 0.07), box(0.12, 0.08, 0.14, 0.5, -0.19, 0.07),
    box(1.46, 0.24, 0.1, 0, 1.68, 0.05), box(0.24, 0.32, 0.14, 0, 1.69, 0.07)]),
  reveal: () => mergeGeometries([box(0.06, 1.56, 0.12, -0.57, 0.75, 0.06), box(0.06, 1.56, 0.12, 0.57, 0.75, 0.06), box(1.2, 0.06, 0.12, 0, 1.56, 0.06)]),
  // a panelled street door: the leaf with four raised fields and a lock rail, in its painted case
  doorLeaf: () => mergeGeometries([box(1.06, 2.3, 0.05, 0, 1.15, 0.025),
    ...[[-0.24, 0.55], [0.24, 0.55], [-0.24, 1.65], [0.24, 1.65]].map(([x, y]) => box(0.38, y > 1 ? 0.95 : 0.75, 0.025, x, y, 0.062)),
    box(1.0, 0.1, 0.02, 0, 1.08, 0.06)]),
  doorCase: () => mergeGeometries([box(0.16, 2.9, 0.12, -0.63, 1.45, 0.06), box(0.16, 2.9, 0.12, 0.63, 1.45, 0.06), box(1.42, 0.1, 0.12, 0, 2.35, 0.06),
    box(1.6, 0.14, 0.18, 0, 2.97, 0.09), box(1.75, 0.08, 0.32, 0, 3.08, 0.16), box(0.12, 0.3, 0.2, -0.72, 2.8, 0.1), box(0.12, 0.3, 0.2, 0.72, 2.8, 0.1)]),
  knob: () => mergeGeometries([new THREE.SphereGeometry(0.035, 10, 8).translate(0.38, 1.05, 0.1), box(0.06, 0.16, 0.012, 0.38, 1.05, 0.056), box(0.2, 0.04, 0.012, 0, 1.4, 0.058)]),
  // a shopfront pilaster's plinth, its capital, and the carved console that carries the end of the fascia
  plinth: () => mergeGeometries([box(0.52, 0.42, 0.26, 0, 0.21, 0.13), box(0.56, 0.06, 0.3, 0, 0.45, 0.15)]),
  capital: () => mergeGeometries([box(0.5, 0.08, 0.24, 0, 0, 0.12), box(0.56, 0.12, 0.3, 0, 0.1, 0.15)]),
  console: () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 1.1); s.lineTo(0.32, 1.1); s.quadraticCurveTo(0.34, 0.6, 0.12, 0.25); s.quadraticCurveTo(0.06, 0.08, 0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false, curveSegments: 6 }); g.rotateY(-Math.PI / 2); g.translate(0.12, 0, 0); return g; },
  bench: () => mergeGeometries([box(1.8, 0.06, 0.45, 0, 0.45, 0), box(1.8, 0.4, 0.06, 0, 0.7, -0.2), box(0.06, 0.45, 0.4, -0.8, 0.22, 0), box(0.06, 0.45, 0.4, 0.8, 0.22, 0)]),
};

// a face of a building: along runs [a0, a1] on axis 'x' (face normal ±z) or 'z' (normal ±x); n is the outward sign
function faceFns(B, ax, f, n) {
  const ry = ax === 'x' ? (n > 0 ? 0 : Math.PI) : (n > 0 ? Math.PI / 2 : -Math.PI / 2);
  // a slab standing proud of the face by [d0, d1]
  const slab = (a0, a1, y0, y1, d0, d1, mat, o = { collide: false, cast: false }) => { const p0 = f + n * d0, p1 = f + n * d1, lo = Math.min(p0, p1), hi = Math.max(p0, p1); if (ax === 'x') B.box(a0, y0, lo, a1, y1, hi, mat, o); else B.box(lo, y0, a0, hi, y1, a1, mat, o); };
  const at = (a, d) => (ax === 'x' ? [a, f + n * d] : [f + n * d, a]);
  const inst = (key, geo, mat, a, y, d, sx = 1, sy = 1, sz = 1, cast = false) => { const [x, z] = at(a, d); B.instance(key, geo, mat, x, y, z, ry, sx, sy, sz, cast); };
  return { slab, at, inst, ry };
}

// ------------------------------------------------------------------ the sign atlas: one texture per town
function signAtlas(names, style) {
  const W = 2048, H = 2048, cw = 512, ch = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bgs = ['#1d2b22', '#2a1d14', '#1d2433', '#3a1a1c', '#2b2b2b', '#24331f', '#2f2416'];
  names.forEach((nm, i) => { const cx = (i % 4) * cw, cy = Math.floor(i / 4) * ch; if (cy + ch > H) return;
    const st = /^\u2192/.test(nm); if (st) nm = nm.slice(1);
    x.fillStyle = st ? '#1d3550' : bgs[i % bgs.length]; x.fillRect(cx, cy, cw, ch); x.strokeStyle = st ? '#e8e4da' : '#c9a45c'; x.lineWidth = 3; x.strokeRect(cx + 4, cy + 4, cw - 8, ch - 8);
    x.fillStyle = st ? '#f4f1ea' : i % 3 === 0 ? '#f0dfb5' : '#e8cf96'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 34; x.font = `600 ${fs}px Georgia, serif`; while (x.measureText(nm).width > cw - 40 && fs > 14) { fs -= 2; x.font = `600 ${fs}px Georgia, serif`; } x.fillText(nm, cx + cw / 2, cy + ch / 2 + 2); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, uv: (i) => { i = Math.min(i, 127); const u0 = (i % 4) * cw / W, v1 = 1 - Math.floor(i / 4) * ch / H; return [u0, v1 - ch / H, u0 + cw / W, v1]; } };
}

// ------------------------------------------------------------------ a town
// o: { name, style, seed, xs: [cross-street x], zs: [street z], main: z of the high street, skip(block) -> bool,
//      lot: [min, max] lot width, floors: [min, max] on the high street, civic: [{ kind, key, label, sub, block }],
//      room: { key, name, sub }, ground: true for a town on open land, landmark: one of the landmark kinds }
export function buildTown(B, M, o) {
  const R = rng(o.seed || 7), S = STYLES[o.style] || STYLES.brick_row, mc = mats(M);
  const xs = o.xs, zs = o.zs, rd = 5, wk = 4, out = { lanes: [], traffic: [], spots: [], pois: {}, lamps: [], trees: [] };
  const X0 = xs[0] - rd - wk - 6, X1 = xs[xs.length - 1] + rd + wk + 6, Z0 = zs[0] - rd - wk - 6, Z1 = zs[zs.length - 1] + rd + wk + 6;
  out.bounds = { x0: X0, x1: X1, z0: Z0, z1: Z1 };
  const trimK = mc.paint(S.trim, 0.5), shutK = mc.paint(S.shut, 0.55), doorK = mc.paint(S.door, 0.5), roofK = mc.paint(S.roof, 0.85), darkK = mc.paint(0x1e1a16, 0.5);
  if (o.ground) { B.box(X0 - 160, -1, Z0 - 160, X1 + 160, 0, Z1 + 160, 'grass', { tag: 'ground', cast: false });
    const g = new THREE.PlaneGeometry(9000, 9000, 30, 30); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, -0.6, (Z0 + Z1) / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 750, uv.getY(i) * 750);
    const far = new THREE.Mesh(g, M.field); far.receiveShadow = true; far.userData.zone = 'out'; B.extra.push(far);
    for (const [a, b, c, d] of [[X0 - 170, Z0 - 170, X1 + 170, Z0 - 160], [X0 - 170, Z1 + 160, X1 + 170, Z1 + 170], [X0 - 170, Z0 - 170, X0 - 160, Z1 + 170], [X1 + 160, Z0 - 170, X1 + 170, Z1 + 170]]) B.box(a, 0, b, c, 8, d, 'white', { visible: false, tag: 'wall' }); }
  // ---- streets
  const road = (x0, z0, x1, z1) => B.box(x0, -0.3, z0, x1, 0.02, z1, 'asphalt', { tag: 'road', cast: false });
  const walk = (x0, z0, x1, z1) => B.box(x0, -0.3, z0, x1, 0.15, z1, 'concrete', { tag: 'walk', cast: false });
  const xa = xs[0] - rd - wk, xb = xs[xs.length - 1] + rd + wk, za = zs[0] - rd - wk, zb = zs[zs.length - 1] + rd + wk;
  // the pavements stop at every crossing street, so the crossings are road (and the zebras show)
  const cut = (cs, lo, hi) => { const segs = []; let a = lo; for (const c of [...cs, hi + rd + 99]) { const b = Math.min(c - rd, hi); if (b - a > 0.3) segs.push([a, b]); a = Math.max(a, c + rd); } return segs; };
  for (const z of zs) { road(xa, z - rd, xb, z + rd); for (const [a, b] of cut(xs, xa, xb)) { walk(a, z - rd - wk, b, z - rd); walk(a, z + rd, b, z + rd + wk); } out.lanes.push([xa, z - rd - 2, xb, z - rd - 2], [xa, z + rd + 2, xb, z + rd + 2]);
    for (let x = xa + 6; x < xb; x += 22) { lampAt(x, z - rd - 0.6); lampAt(x + 11, z + rd + 0.6); } }
  for (const x of xs) { road(x - rd, za, x + rd, zb); for (const [a, b] of cut(zs, za, zb)) { walk(x - rd - wk, a, x - rd, b); walk(x + rd, a, x + rd + wk, b); } out.lanes.push([x - rd - 2, za, x - rd - 2, zb], [x + rd + 2, za, x + rd + 2, zb]); }
  function lampAt(x, z) { B.instance('lampPost', F.lampPost, 'iron', x, 0.15, z, 0); B.instance('lampHead', F.lampHead, 'lampGlow', x, 0.15, z, 0, 1, 1, 1, false); B.phys.addCyl(x, z, 0.16, 0, 4, 'post'); out.lamps.push({ x, z }); }
  // painted centre lines
  { const parts = []; for (const z of zs) parts.push(new THREE.BoxGeometry(xb - xa, 0.006, 0.14).translate((xa + xb) / 2, 0.025, z)); for (const x of xs) parts.push(new THREE.BoxGeometry(0.14, 0.006, zb - za).translate(x, 0.026, (za + zb) / 2)); B.addGeo(mergeGeometries(parts), 'white', false); }
  // traffic: a loop round every other pair of blocks, and the length of the high street
  for (let i = 0; i + 1 < xs.length; i += 2) for (let j = 0; j + 1 < zs.length; j += 2) { const a = xs[i] + 1.8, b = xs[i + 1] - 1.8, c = zs[j] + 1.8, d = zs[j + 1] - 1.8; out.traffic.push({ loop: true, pts: [[a, c], [a, d], [b, d], [b, c]].map(([x, z]) => new THREE.Vector3(x, 0.02, z)) }); }
  if (o.main != null) out.traffic.push({ loop: true, pts: [[xa + 4, o.main + 1.8], [xb - 4, o.main + 1.8], [xb - 4, o.main - 1.8], [xa + 4, o.main - 1.8]].map(([x, z]) => new THREE.Vector3(x, 0.02, z)) });

  // ---- the names over the doors
  const names = [], used = new Set(); const pool = [...SIGNS].sort(() => R() - 0.5);
  const nextName = () => { if (names.length >= 104) return Math.floor(R() * 60); let n = pool.pop(); if (!n || used.has(n)) n = R.pick(OWNERS) + (R() < 0.5 ? "'S " : ' ') + R.pick(TRADES); if (used.has(n)) n = R.pick(OWNERS) + ' & SONS'; used.add(n); names.push(n); return names.length - 1; };
  const signs = [], blds = [], doors = [], squares = [], WK = windowKinds(M);
  // ---- the buildings
  const civic = new Map((o.civic || []).map((c) => [c.block, c]));
  let bi = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const bx0 = xs[i] + rd + wk, bx1 = xs[i + 1] - rd - wk, bz0 = zs[j] + rd + wk, bz1 = zs[j + 1] - rd - wk, id = i + ',' + j;
    if (o.skip?.({ i, j, x0: bx0, x1: bx1, z0: bz0, z1: bz1 })) continue;
    B.box(bx0, -0.3, bz0, bx1, 0.15, bz1, 'pavers', { tag: 'walk', cast: false });
    const cv = civic.get(id); if (cv) { civicBuilding(cv, bx0, bz0, bx1, bz1); continue; }
    const nearMain = o.main == null ? 9 : Math.min(Math.abs(zs[j] - o.main), Math.abs(zs[j + 1] - o.main)), commercial = nearMain < 1 || (nearMain < 60 && R() < 0.6) || o.allShops;
    const fl = commercial ? o.floors || [3, 5] : [2, 3], depth = Math.min(15, (bz1 - bz0) / 2 - 1);
    for (const side of [-1, 1]) {   // -1: faces the street at bz0 (normal -z); +1: faces bz1
      let x = bx0;
      while (x < bx1 - 3) {
        let w = (o.lot?.[0] || 7) + R() * ((o.lot?.[1] || 12) - (o.lot?.[0] || 7)); if (bx1 - (x + w) < 5) w = bx1 - x;
        const z0 = side < 0 ? bz0 : bz1 - depth, z1 = side < 0 ? bz0 + depth : bz1, f = side < 0 ? bz0 : bz1;
        building(x, x + w, z0, z1, f, side, Math.round(fl[0] + R() * (fl[1] - fl[0])), commercial, x === bx0 ? -1 : x + w >= bx1 - 0.01 ? 1 : 0);
        x += w;
      }
    }
    if (R() < 0.7) { for (const [tx, tz] of [[bx0 + (bx1 - bx0) * 0.3, (bz0 + bz1) / 2], [bx0 + (bx1 - bx0) * 0.7, (bz0 + bz1) / 2]]) tree(tx, tz, 0.9 + R() * 0.3); }
    bi++;
  }
  function tree(x, z, s = 1, street = false) { B.phys.addCyl(x, z, 0.25 * s, 0, 3, 'tree'); out.trees.push({ x, y: 0.15, z, s, street }); }   // grown with the rest of the forest (trees.js)
  // trees along the pavements of the quieter streets
  // (none in front of a civic door: the way in, and the name over it, stay in sight)
  const clearAt = (x, z) => !(out.clear || []).some((c) => Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < 8);
  for (const z of zs) if (z !== o.main) for (let x = xa + 14; x < xb - 8; x += 26) { if (!xs.some((cx) => Math.abs(cx - x) < 10)) { if (clearAt(x, z - rd - 1.6)) tree(x, z - rd - 1.6, 0.8, true); if (clearAt(x + 13, z + rd + 1.6)) tree(x + 13, z + rd + 1.6, 0.8, true); } }

  function building(x0, x1, z0, z1, f, side, floors, shop, end) {
    const w = x1 - x0, H = 0.15 + 4.4 + (floors - 1) * 3.2, wallK = mc.wall(S.wall, S.cols[Math.floor(R() * S.cols.length)]), n = side, fc = faceFns(B, 'x', f, n);
    const rec = { end, x0, x1, f, n, H, floors, style: S.wall, top: S.top, fc, trimK, shop, ax: 'x', windows: [] }; blds.push(rec);
    // a shop's ground floor is set back behind its display windows: a real recess with warm depth, not a painted pane.
    // The glass line stays shut (an invisible pane), so the way in is still the door, as before.
    const REC = 0.95, GF = 0.15 + 4.4;
    if (shop) {
      const rz0 = side < 0 ? z0 + REC : z0, rz1 = side < 0 ? z1 : z1 - REC;
      B.box(x0, 0, rz0, x1, Math.min(GF, H), rz1, wallK, { tag: 'building' });
      if (H > GF) B.box(x0, GF, z0, x1, H, z1, wallK, { tag: 'building' });
      const gz = side < 0 ? z0 : z1 - 0.06; B.phys.addBox(x0, 0, gz, x1, GF, gz + 0.06, 'wall');
    } else B.box(x0, 0, z0, x1, H, z1, wallK, { tag: 'building' });
    const winK = () => (R() < 0.45 ? 'window' : WK[Math.floor(R() * WK.length)]);
    const surrK = S.wall === 'brick' ? 'ashlar' : trimK;
    const win = (ff, a, y) => { ff.inst('tk:glass', P.glass, winK(), a, y, 0.0); ff.inst('tk:frame', P.frame, trimK, a, y, 0.0); ff.inst('tk:reveal', P.reveal, darkK, a, y, 0.0); ff.inst('tk:surr', P.surr, surrK, a, y, 0.0); };
    // ground floor
    if (shop) {
      const ni = nextName(), mid = (x0 + x1) / 2;
      fc.slab(x0, x0 + 0.4, 0.15, 4.4, 0, 0.18, trimK); fc.slab(x1 - 0.4, x1, 0.15, 4.4, 0, 0.18, trimK);
      rec.name = names[ni]; rec.interior = interiorOf(names[ni]); doors.push(fc.at(mid, 1));
      // the recessed display: a warm lit back wall dressed for the trade, a wooden display floor and ceiling, side cheeks,
      // the stall riser and a clear pane set back from the pilasters, the door recessed further still with a stone threshold
      const gk = shopGlass(M, rec.interior), warmK = mc.paint(0xffd2a0, 0.9);
      fc.slab(x0 + 0.4, x1 - 0.4, 0.15, 3.0, -REC, -REC + 0.03, gk);
      fc.slab(x0 + 0.4, x1 - 0.4, 0.15, 0.75, -REC + 0.03, 0.12, darkK);
      fc.slab(x0 + 0.4, x1 - 0.4, 0.75, 0.8, -REC + 0.03, -0.02, trimK);
      fc.slab(x0 + 0.4, x1 - 0.4, 2.95, 3.0, -REC + 0.03, -0.02, trimK);
      for (const [ca, cb] of [[x0 + 0.4, x0 + 0.46], [x1 - 0.46, x1 - 0.4]]) fc.slab(ca, cb, 0.15, 3.0, -REC, 0.0, trimK);
      for (let a = x0 + 1.6; a < x1 - 1.2; a += 1.5) if (Math.abs(a - mid) > 0.9) fc.slab(a - 0.04, a + 0.04, 0.75, 3.0, -0.1, -0.02, doorK);
      fc.slab(x0 + 0.4, x1 - 0.4, 0.75, 3.0, -0.06, -0.04, 'glass');
      fc.slab(mid - 0.8, mid + 0.8, 0.15, 2.85, -0.5, -0.43, doorK); fc.slab(mid - 0.6, mid + 0.6, 1.3, 2.6, -0.43, -0.41, 'window');
      for (const [ja, jb] of [[mid - 0.84, mid - 0.8], [mid + 0.8, mid + 0.84]]) fc.slab(ja, jb, 0.15, 2.9, -0.5, 0.0, doorK);
      fc.slab(mid - 0.84, mid + 0.84, 2.85, 2.9, -0.5, 0.0, doorK);
      fc.slab(mid - 0.9, mid + 0.9, 0.15, 0.19, -0.5, 0.3, 'ashlar', { collide: false, cast: false });
      fc.slab(mid - 0.62, mid + 0.62, 0.19, 0.21, -0.47, -0.3, 'brass'); fc.slab(mid + 0.4, mid + 0.52, 1.0, 1.12, -0.43, -0.38, 'brass');
      void warmK;
      fc.slab(x0 + 0.25, x1 - 0.25, 3.0, 4.2, 0, 0.16, doorK); fc.slab(x0, x1, 4.2, 4.4, 0, 0.34, trimK);
      for (const pa of [x0 + 0.2, x1 - 0.2]) { fc.inst('tk:plinth', P.plinth, trimK, pa, 0.15, 0.0); fc.inst('tk:cap', P.capital, trimK, pa, 2.88, 0.0); fc.inst('tk:console', P.console, trimK, pa, 3.05, 0.0); }
      fc.slab(x0 + 0.4, x1 - 0.4, 0.73, 0.8, 0, 0.2, trimK); fc.slab(x0 + 0.25, x1 - 0.25, 2.98, 3.06, 0, 0.22, trimK); fc.slab(x0 + 0.25, x1 - 0.25, 4.1, 4.2, 0, 0.24, trimK);
      signs.push({ i: ni, a: mid, f, n, w: Math.min(w - 1.2, 7.5) });
      const awnOn = R() < 0.75;   // the same draw as before, so every town keeps its dice; every shop now has its awning
      fc.inst('tk:awn' + (ni % 6), P.awning, mc.awn[ni % 6], mid, 2.95, 0.02, w - 0.9, 1, 1);
      fc.slab(mid - (w - 0.9) / 2, mid + (w - 0.9) / 2, 2.36, 2.62, 1.5, 1.54, mc.awn[ni % 6]);   // the valance
      void awnOn;
      // a framed sign board: a dark backing with a gilt-painted moulding round the fascia sign
      fc.slab(mid - Math.min(w - 1.2, 7.5) / 2 - 0.12, mid + Math.min(w - 1.2, 7.5) / 2 + 0.12, 3.1, 4.12, 0.16, 0.18, 'brass');
      fc.slab(mid - Math.min(w - 1.2, 7.5) / 2 - 0.06, mid + Math.min(w - 1.2, 7.5) / 2 + 0.06, 3.15, 4.07, 0.18, 0.185, doorK);
      // the door is somewhere to go: a shop spot on the pavement
      const [sx, sz] = fc.at(mid, 1.6); out.spots.push({ kind: 'tshop', key: 'tshop:' + o.name + ':' + ni, name: names[ni], x: sx, y: 1.1, z: sz, r: 2.0, label: titleCase(names[ni]) });
      { const [gx, gz] = fc.at(mid, 0.2); (B.shopfronts ||= []).push({ name: names[ni], town: o.name, x: gx, y: 3.62, z: gz, ry: fc.ry, w: Math.min(w - 1.2, 7.5), nx: 0, nz: n, street: true }); }
    } else {
      const mid = (x0 + x1) / 2; doors.push(fc.at(mid, 1));
      // two stone steps up to a panelled door in a pedimented case, a brass knob and letter plate, a fanlight over it
      fc.slab(mid - 0.95, mid + 0.95, 0.15, 0.3, 0, 0.78, 'ashlar', { collide: true, cast: false }); fc.slab(mid - 0.85, mid + 0.85, 0.3, 0.45, 0, 0.42, 'ashlar', { collide: true, cast: false });
      fc.inst('tk:door', P.doorLeaf, doorK, mid, 0.45, -0.02); fc.inst('tk:dcase', P.doorCase, trimK, mid, 0.45, 0.0); fc.inst('tk:knob', P.knob, 'brass', mid, 0.45, -0.02);
      fc.inst('tk:glass', P.glass, 'window', mid, 2.86, 0.0, 1.1, 0.26, 1);
      for (let a = x0 + 1.3; a < x1 - 1; a += 2.4) if (Math.abs(a - mid) > 1.3) win(fc, a, 1.2);
    }
    // upper floors: windows, shutters, a string course per floor
    const bays = Math.max(1, Math.round((w - 1.2) / 2.5)), step = (w - 1.2) / bays;
    for (let k = 1; k < floors; k++) { const y = 0.15 + 4.4 + (k - 1) * 3.2 + 0.7;
      for (let b = 0; b < bays; b++) { const a = x0 + 0.6 + step * (b + 0.5); rec.windows.push([a, y]); win(fc, a, y); if (S.wall !== 'brick' || S.top === 'gable') fc.inst('tk:shut', P.shut, shutK, a, y, 0.0); }
      fc.slab(x0, x1, y - 0.85, y - 0.72, 0, 0.1, trimK); }
    // the end of a block shows its side to the cross street: windows there too
    if (end) { const fx = end < 0 ? x0 : x1, sf = faceFns(B, 'z', fx, end); for (let k = 1; k < floors; k++) { const y = 0.15 + 4.4 + (k - 1) * 3.2 + 0.7; for (let a = Math.min(z0, z1) + 2; a < Math.max(z0, z1) - 1.5; a += 3) { win(sf, a, y); } } }
    // the top, in the state's own way
    const d = Math.abs(z1 - z0);
    if (S.top === 'gable') {
      B.instance('tk:roof', P.roof, roofK, (x0 + x1) / 2, H, (z0 + z1) / 2, 0, w + 0.1, Math.min(4.2, w * 0.7), d + 0.2, true);
      const gh = Math.min(3.6, w * 0.75), kN = 4; for (let s = 0; s < kN; s++) { const ww = w * (1 - (s + 1) / (kN + 1)) + 0.4; fc.slab((x0 + x1) / 2 - ww / 2, (x0 + x1) / 2 + ww / 2, H + s * gh / kN, H + (s + 1) * gh / kN, -0.05, 0.22, wallK); fc.slab((x0 + x1) / 2 - ww / 2 - 0.06, (x0 + x1) / 2 + ww / 2 + 0.06, H + (s + 1) * gh / kN, H + (s + 1) * gh / kN + 0.08, -0.05, 0.3, trimK); }
      fc.inst('tk:glass', P.glass, 'window', (x0 + x1) / 2, H + 0.4, 0.2, 0.7, 0.8, 1);
    } else if (S.top === 'falsefront') {
      fc.slab(x0, x1, H, H + 1.8, -0.2, 0.0, wallK, { collide: false, cast: true }); fc.slab(x0 - 0.1, x1 + 0.1, H + 1.8, H + 2.0, -0.2, 0.25, trimK);
      B.instance('tk:roof', P.roof, roofK, (x0 + x1) / 2, H, (z0 + z1) / 2, Math.PI / 2, d, 1.6, w, true);
    } else if (S.top === 'parapet') {
      B.box(x0 - 0.05, H, z0 - 0.05, x1 + 0.05, H + 0.8, z1 + 0.05, wallK, { collide: false });
      for (let a = x0 + 0.8; a < x1 - 0.5; a += 1.3) fc.inst('tk:viga', P.viga, 'wood', a, H - 0.6, 0.0);
    } else {
      fc.slab(x0 - 0.1, x1 + 0.1, H - 0.5, H - 0.2, 0, 0.45, trimK); fc.slab(x0, x1, H - 0.2, H + 0.6, -0.15, 0.1, wallK); B.box(x0, H - 0.05, z0, x1, H + 0.05, z1, roofK, { collide: false, cast: false });
      if (R() < 0.18) B.instance('tk:tank', P.tank, 'wood', (x0 + x1) / 2 + (R() - 0.5) * (w - 3), H, (z0 + z1) / 2, 0, 1, 1, 1, true);
    }
    if (S.raised && floors > 1) { const y = 0.15 + 4.4; fc.slab(x0, x1, y - 0.12, y, 0, 1.6, trimK, { collide: false, cast: true }); for (let a = x0 + 0.3; a <= x1 - 0.2; a += Math.max(1.6, (w - 0.6) / Math.round((w - 0.6) / 2))) fc.inst('tk:post', P.post, trimK, a, 0.15, 1.5, 1, y - 0.15, 1); fc.slab(x0, x1, y + 0.9, y + 1.0, 1.5, 1.6, trimK); }
    if (R() < 0.35 && S.top !== 'parapet') { const cx = x0 + 1 + R() * (w - 2), cz = (z0 + z1) / 2 + (R() - 0.5) * d * 0.5; B.instance('tk:chim', P.chimney, 'brick', cx, H, cz, 0, 1, 1, 1, true); if (R() < 0.6) CHIMNEYS.push({ x: cx, y: H + 1.65, z: cz, k: R() }); }
  }

  // civic buildings: the State House, the station, the agencies, a church, a square
  function civicBuilding(cv, x0, z0, x1, z1) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, fz = cv.face > 0 ? z1 : z0, n = cv.face > 0 ? 1 : -1, fc = faceFns(B, 'x', fz, n);
    const spot = (label, sub, kind, key, a = cx, d = 2.2) => { const [x, z] = fc.at(a, d); const s = { kind, key, label, sub, x, y: 1.1, z, r: 2.6, town: o.name, agencies: cv.agencies }; out.spots.push(s); out.pois[key] = { x, y: 0.15, z, label }; return s; };
    if (cv.kind === 'square') {
      B.box(x0, 0, z0, x1, 0.18, z1, 'pavers', { collide: false, cast: false });
      B.instance('tk:basin', () => new THREE.CylinderGeometry(4, 4.3, 0.7, 28).translate(0, 0.35, 0), 'ashlar', cx, 0.15, cz, 0); B.phys.addCyl(cx, cz, 4.3, 0, 0.8, 'wall');
      B.instance('tk:jet', () => new THREE.CylinderGeometry(0.4, 0.6, 2.6, 12).translate(0, 1.3, 0), 'ashlar', cx, 0.15, cz, 0);
      for (const [a, b] of [[x0 + 3, z0 + 3], [x1 - 3, z0 + 3], [x0 + 3, z1 - 3], [x1 - 3, z1 - 3]]) tree(a, b, 1.1);
      for (let k = 0; k < 6; k++) { const ang = k / 6 * Math.PI * 2; B.instance('tk:bench', P.bench, 'woodDark', cx + Math.cos(ang) * 8, 0.15, cz + Math.sin(ang) * 8, -ang + Math.PI / 2, 1, 1, 1, true); }
      squares.push({ x: cx, z: cz }); out.pois.square = { x: cx, y: 0.15, z: cz + 9, label: cv.label || 'The square' }; out.lanes.push([x0 + 2, z0 + 2, x1 - 2, z1 - 2], [x0 + 2, z1 - 2, x1 - 2, z0 + 2]);
      return;
    }
    if (cv.kind === 'stadium') {   // a League ground: stands on four sides, an open pitch with the court laid out, floodlights
      B.box(x0, 0, z0, x1, 0.16, z1, 'pavers', { collide: false, cast: false });
      const ix0 = x0 + 9, ix1 = x1 - 9, iz0 = z0 + 8, iz1 = z1 - 8;
      B.box(ix0, 0.15, iz0, ix1, 0.2, iz1, 'grass', { collide: false, cast: false });
      const cxx = (ix0 + ix1) / 2, czz = (iz0 + iz1) / 2;
      B.box(cxx - 9, 0.2, czz - 5, cxx + 9, 0.23, czz + 5, 'woodDark', { collide: false, cast: false });   // the court
      for (const [a0, b0, a1, b1] of [[cxx - 9, czz - 5, cxx + 9, czz - 4.85], [cxx - 9, czz + 4.85, cxx + 9, czz + 5], [cxx - 9, czz - 5, cxx - 8.85, czz + 5], [cxx + 8.85, czz - 5, cxx + 9, czz + 5], [cxx - 0.05, czz - 5, cxx + 0.05, czz + 5]]) B.box(a0, 0.23, b0, a1, 0.24, b1, 'plaster', { collide: false, cast: false });
      // tiers: four steps on each side, rising away from the pitch; you can climb and sit on them
      for (let t = 0; t < 4; t++) {
        const y = 0.15 + (t + 1) * 0.55, o2 = t * 1.6;
        B.box(x0 + 1 + o2 * 0, y - 0.55, z0 + 1 + 6 - o2 - 1.6, x1 - 1, y, z0 + 1 + 6 - o2, 'ashlar', { tag: 'stand' });   // north stand
        B.box(x0 + 1, y - 0.55, z1 - 1 - 6 + o2, x1 - 1, y, z1 - 1 - 6 + o2 + 1.6, 'ashlar', { tag: 'stand' });           // south stand
        B.box(x0 + 1 + 7 - o2 - 1.6, y - 0.55, iz0, x0 + 1 + 7 - o2, y, iz1, 'ashlar', { tag: 'stand' });                 // west stand
        // the east stand is broken by the aisle from the gate to the pitch (the seats leave it clear too), or the way in is a wall
        const ea0 = x1 - 1 - 7 + o2, ea1 = ea0 + 1.6, gz0 = (z0 + z1) / 2 - 1.7, gz1 = (z0 + z1) / 2 + 1.7;
        B.box(ea0, y - 0.55, iz0, ea1, y, gz0, 'ashlar', { tag: 'stand' });                                              // east stand, north of the aisle
        B.box(ea0, y - 0.55, gz1, ea1, y, iz1, 'ashlar', { tag: 'stand' });                                              // east stand, south of the aisle
      }
      B.box(x0, 0.15, z0, x1, 3.0, z0 + 0.6, 'brick', { tag: 'building' }); B.box(x0, 0.15, z1 - 0.6, x1, 3.0, z1, 'brick', { tag: 'building' }); B.box(x0, 0.15, z0, x0 + 0.6, 3.0, z1, 'brick', { tag: 'building' });
      // the gate: the street side is open in the middle
      const gz = cv.face > 0 ? z1 : z0; B.box(x1 - 0.6, 0.15, z0, x1, 3.0, (z0 + z1) / 2 - 3, 'brick', { tag: 'building' }); B.box(x1 - 0.6, 0.15, (z0 + z1) / 2 + 3, x1, 3.0, z1, 'brick', { tag: 'building' });
      for (const [a, b] of [[x0 + 2, z0 + 2], [x1 - 2, z0 + 2], [x0 + 2, z1 - 2], [x1 - 2, z1 - 2]]) { B.box(a - 0.25, 0.15, b - 0.25, a + 0.25, 16, b + 0.25, 'iron', { tag: 'pole' }); B.box(a - 1.4, 16, b - 0.5, a + 1.4, 17.6, b + 0.5, 'iron', { collide: false }); }
      const ni = names.length; names.push(cv.sign || cv.label.toUpperCase()); signs.push({ i: ni, free: true, x: x1 + 0.05, y: 3.7, z: (z0 + z1) / 2, axis: 'z', w: 10 });
      const s2 = { kind: 'stadium', key: cv.key, label: cv.label, sub: cv.sub, x: x1 + 2.2, y: 1.1, z: (z0 + z1) / 2, r: 3, town: o.name }; out.spots.push(s2); out.pois[cv.key] = { x: x1 + 2.2, y: 0.15, z: (z0 + z1) / 2, label: cv.label };
      out.stadium = { x0, x1, z0, z1, cx: cxx, cz: czz, gate: { x: x1 + 2.2, z: (z0 + z1) / 2 }, stand: { x: x0 + 3.2, y: 0.15 + 4 * 0.55, z: czz } };
      return;
    }
    if (cv.kind === 'school') {   // the Common School: two storeys of red brick behind iron railings, tall windows, a bell in a white cupola, the yard behind
      const SET = 4.5, dep = 14, h = 8.6, bw = Math.min(x1 - x0 - 8, 34), a0 = cx - bw / 2, a1 = cx + bw / 2;
      const zf = fc.at(cx, -SET)[1], zb = fc.at(cx, -SET - dep)[1], zb0 = Math.min(zf, zb), zb1 = Math.max(zf, zb), zc = (zb0 + zb1) / 2;
      B.box(a0, 0, zb0, a1, h, zb1, 'brick', { tag: 'building' });
      fc.slab(a0 - 0.1, a1 + 0.1, 0.15, 0.95, -SET, -SET + 0.12, 'ashlar');            // the stone plinth
      fc.slab(a0 - 0.05, a1 + 0.05, 4.2, 4.45, -SET, -SET + 0.1, 'ashlar');            // the string course between the storeys
      fc.slab(a0 - 0.25, a1 + 0.25, h - 0.5, h, -SET, -SET + 0.38, 'ashlar');          // the cornice
      for (let k = 0; k < 2; k++) for (let a = a0 + 2.1; a < a1 - 1.4; a += 2.9) if (Math.abs(a - cx) > 4.2) {
        const y = k ? 4.95 : 1.2; fc.inst('tk:glass', P.glass, 'window', a, y, -SET, 1.15, 1.72, 1); fc.inst('tk:frame', P.frame, 'white', a, y, -SET, 1.15, 1.72, 1);
        fc.slab(a - 0.78, a + 0.78, y + 2.64, y + 2.9, -SET, -SET + 0.1, 'ashlar');     // a stone lintel over each
      }
      // the porch: a bay standing forward with the double door, a fanlight, a pediment, the name over it, stone steps
      fc.slab(cx - 3.4, cx + 3.4, 0, h - 0.4, -SET, -SET + 1.1, 'brick', { collide: true, cast: true });
      fc.slab(cx - 1.15, cx + 1.15, 0.3, 3.0, -SET + 1.1, -SET + 1.17, doorK); fc.slab(cx - 0.03, cx + 0.03, 0.3, 3.0, -SET + 1.17, -SET + 1.2, 'woodDark');
      fc.slab(cx - 1.15, cx + 1.15, 3.08, 3.7, -SET + 1.1, -SET + 1.15, 'window'); fc.slab(cx - 1.45, cx + 1.45, 3.7, 3.95, -SET + 1.1, -SET + 1.25, 'ashlar');
      fc.slab(cx - 1.4, cx - 1.15, 0.3, 3.7, -SET + 1.1, -SET + 1.22, 'ashlar'); fc.slab(cx + 1.15, cx + 1.4, 0.3, 3.7, -SET + 1.1, -SET + 1.22, 'ashlar');
      for (let k = 0; k < 2; k++) { const a = k ? cx + 2.25 : cx - 2.25; fc.inst('tk:glass', P.glass, 'window', a, 4.95, -SET + 1.1, 0.9, 1.72, 1); fc.inst('tk:frame', P.frame, 'white', a, 4.95, -SET + 1.1, 0.9, 1.72, 1); }
      fc.slab(cx - 2.3, cx + 2.3, 0.15, 0.3, -SET + 1.1, -SET + 2.1, 'ashlar'); fc.slab(cx - 2.0, cx + 2.0, 0.3, 0.42, -SET + 1.1, -SET + 1.55, 'ashlar');
      fc.inst('sch:ped', P.roof, 'ashlar', cx, h - 0.4, -SET + 0.55, 7.3, 1.7, 1.15, true);
      const ni0 = names.length; names.push(cv.sign || cv.label.toUpperCase()); { const [sx, sz] = fc.at(cx, -SET + 1.32); signs.push({ i: ni0, free: true, x: sx, y: 4.5, z: sz, axis: 'x', w: 6.2 }); }
      // the roof, slated, two chimneys, and the bell in its white cupola on the ridge
      B.instance('sch:roof', P.roof, 'roofSlate', cx, h, zc, Math.PI / 2, dep + 0.9, 3.6, bw + 0.9, true);
      for (const a of [a0 + 3.5, a1 - 3.5]) B.box(a - 0.5, h + 1.2, zc - 0.55, a + 0.5, h + 4.9, zc + 0.55, 'brick', { collide: false });
      B.box(cx - 1.25, h + 2.6, zc - 1.25, cx + 1.25, h + 3.95, zc + 1.25, 'white', { collide: false });
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(cx + dx * 1.05 - 0.14, h + 3.95, zc + dz * 1.05 - 0.14, cx + dx * 1.05 + 0.14, h + 5.55, zc + dz * 1.05 + 0.14, 'white', { collide: false });
      B.box(cx - 1.42, h + 5.55, zc - 1.42, cx + 1.42, h + 5.85, zc + 1.42, 'white', { collide: false });
      B.instance('sch:cap', () => new THREE.ConeGeometry(1.95, 1.9, 4).rotateY(Math.PI / 4).translate(0, 0.95, 0), 'roofCopper', cx, h + 5.85, zc, 0, 1, 1, 1, true);
      B.instance('sch:bell', () => new THREE.CylinderGeometry(0.22, 0.48, 0.72, 16, 1, true).translate(0, -0.36, 0), 'bronze', cx, h + 5.35, zc, 0, 1, 1, 1, false);
      B.instance('sch:vane', () => new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6).translate(0, 0.65, 0), 'iron', cx, h + 7.7, zc, 0, 1, 1, 1, false);
      B.box(cx - 0.02, h + 8.3, zc - 0.55, cx + 0.02, h + 8.55, zc + 0.55, 'iron', { collide: false });
      // the railings round the forecourt and the yard, a gate with stone posts, the flag; the yard behind: trees, a shelter, the pump
      const rail = (xa, za, xb, zb2) => { const L = Math.hypot(xb - xa, zb2 - za), n2 = Math.max(1, Math.round(L / 1.9)), ax2 = Math.abs(xb - xa) > Math.abs(zb2 - za);
        for (let k = 0; k <= n2; k++) { const t = k / n2; B.instance('sch:post', () => new THREE.BoxGeometry(0.06, 1.3, 0.06).translate(0, 0.65, 0), 'iron', xa + (xb - xa) * t, 0.15, za + (zb2 - za) * t, 0, 1, 1, 1, false); }
        const lo = ax2 ? [Math.min(xa, xb), za - 0.03, Math.max(xa, xb), za + 0.03] : [xa - 0.03, Math.min(za, zb2), xa + 0.03, Math.max(za, zb2)];
        for (const y of [0.4, 1.32]) B.box(lo[0], y, lo[1], lo[2], y + 0.05, lo[3], 'iron', { collide: false, cast: false });
        for (let k = 0; k < n2 * 4; k++) { const t = (k + 0.5) / (n2 * 4); B.instance('sch:bar', () => new THREE.BoxGeometry(0.022, 0.92, 0.022).translate(0, 0.46, 0), 'iron', xa + (xb - xa) * t, 0.42, za + (zb2 - za) * t, 0, 1, 1, 1, false); }
        B.phys.addBox(lo[0] - 0.05, 0, lo[1] - 0.05, lo[2] + 0.05, 1.35, lo[3] + 0.05, 'wall'); };
      const zF = fc.at(cx, -0.35)[1], zB = cv.face > 0 ? z0 + 0.35 : z1 - 0.35, xL = x0 + 0.35, xR = x1 - 0.35;
      rail(xL, zF, cx - 2.3, zF); rail(cx + 2.3, zF, xR, zF); rail(xL, zF, xL, zB); rail(xR, zF, xR, zB); rail(xL, zB, xR, zB);
      for (const a of [cx - 2.55, cx + 2.55]) { const [px, pz] = fc.at(a, -0.35); B.box(px - 0.28, 0.15, pz - 0.28, px + 0.28, 1.75, pz + 0.28, 'ashlar', { tag: 'wall' }); B.instance('sch:ball', () => new THREE.SphereGeometry(0.2, 12, 8).translate(0, 0.2, 0), 'ashlar', px, 1.75, pz, 0, 1, 1, 1, true); }
      { const [fx2, fz2] = fc.at(a0 + 2.5, -1.9); out.flag = { x: fx2, z: fz2, h: 9.5, w: 2.4, kind: 'nation' }; }   // (the caller hangs it and gives the pole its body)
      const yd = (d) => fc.at(cx, d)[1], yz0 = yd(-SET - dep - 2), yz1 = zB;
      for (const [a, zz] of [[x0 + 4, yz0 + (yz1 - yz0) * 0.35], [x1 - 4, yz0 + (yz1 - yz0) * 0.35], [x0 + 4, yz0 + (yz1 - yz0) * 0.85], [x1 - 4, yz0 + (yz1 - yz0) * 0.85]]) tree(a, zz, 1.05);
      { const sz2 = yz0 + (yz1 - yz0) * 0.6, s0 = Math.min(sz2 - 2, sz2 + 2), s1 = Math.max(sz2 - 2, sz2 + 2);   // the shelter where they eat on a wet day
        B.box(cx - 6, 2.6, s0, cx + 6, 2.75, s1, 'roofSlate', { collide: false }); for (const a of [cx - 5.8, cx - 2, cx + 2, cx + 5.8]) for (const zz of [s0 + 0.2, s1 - 0.2]) B.box(a - 0.1, 0.15, zz - 0.1, a + 0.1, 2.6, zz + 0.1, 'woodDark', { tag: 'post' });
        B.instance('tk:bench', P.bench, 'woodDark', cx - 3, 0.15, (s0 + s1) / 2, 0, 1, 1, 1, true); B.instance('tk:bench', P.bench, 'woodDark', cx + 3, 0.15, (s0 + s1) / 2, 0, 1, 1, 1, true); }
      { const [px, pz] = fc.at(a1 + 1.8, -SET - dep - 3); B.box(px - 0.15, 0.15, pz - 0.15, px + 0.15, 1.4, pz + 0.15, 'iron', { tag: 'post' }); B.box(px - 0.05, 1.1, pz, px + 0.05, 1.16, pz + 0.5, 'iron', { collide: false }); B.box(px - 0.4, 0.15, pz - 0.4, px + 0.4, 0.2, pz + 0.4, 'ashlar', { collide: false, cast: false }); }
      // hopscotch chalked on the yard
      for (let k = 0; k < 8; k++) { const [hx, hz] = fc.at(cx - 9 + (k === 3 || k === 6 ? -0.3 : k === 4 || k === 7 ? 0.3 : 0), -SET - dep - 4 - k * 0.6); B.box(hx - 0.28, 0.151, hz - 0.28, hx + 0.28, 0.156, hz + 0.28, 'white', { collide: false, cast: false }); }
      spot(cv.label, cv.sub, 'school', cv.key, cx, -SET + 2.2);
      (out.clear ||= []).push({ x: cx, z: fz, r: 9 });
      return;
    }
    const h = cv.kind === 'statehouse' ? 14 : cv.kind === 'church' ? 11 : cv.kind === 'station' ? 9 : 10;
    const bz0 = cv.face > 0 ? z1 - 18 : z0, bz1 = cv.face > 0 ? z1 : z0 + 18;
    B.box(x0 + 1, 0, bz0, x1 - 1, h, bz1, 'ashlar', { tag: 'building' });
    fc.slab(x0 + 1, x1 - 1, h - 0.6, h, 0, 0.5, 'ashlar'); fc.slab(x0 + 1, x1 - 1, 0.15, 0.6, 0, 0.6, 'ashlar');
    for (let k = 0; k < 2; k++) for (let a = x0 + 3; a < x1 - 2; a += 3) if (Math.abs(a - cx) > 3) { fc.inst('tk:glass', P.glass, 'window', a, 1.4 + k * 4.4, 0.0, 1, 1.5, 1); fc.inst('tk:frame', P.frame, trimK, a, 1.4 + k * 4.4, 0.0, 1, 1.5, 1); }
    fc.slab(cx - 1.4, cx + 1.4, 0.15, 3.6, 0, 0.08, doorK);
    if (cv.kind === 'statehouse') {
      for (let a = cx - 7; a <= cx + 7; a += 2.8) { const [px, pz] = fc.at(a, 3.2); B.column(px, pz, 0.6, h - 1.2, 0.42, 'ashlar'); }
      fc.slab(cx - 8.4, cx + 8.4, 0.15, 0.6, 0, 4.4, 'ashlar', { collide: true, cast: false }); fc.slab(cx - 8.4, cx + 8.4, h - 1.2, h - 0.4, 0, 4.0, 'ashlar');
      const [dx, dz] = fc.at(cx, -9); B.instance('tk:drum', () => new THREE.CylinderGeometry(5.4, 5.4, 5, 24).translate(0, 2.5, 0), 'ashlar', dx, h, dz, 0, 1, 1, 1, true); B.instance('tk:dome', () => new THREE.SphereGeometry(5.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'roofCopper', dx, h + 5, dz, 0, 1, 1, 1, true);
    }
    if (cv.kind === 'church') { const [tx, tz] = fc.at(x0 + 5, -4); B.box(tx - 3, 0, tz - 3, tx + 3, h + 12, tz + 3, 'ashlar', { tag: 'building' }); B.instance('tk:spire', () => new THREE.ConeGeometry(3.6, 12, 4).rotateY(Math.PI / 4).translate(0, 6, 0), roofK, tx, h + 12, tz, 0, 1, 1, 1, true); }
    if (cv.kind === 'cinema') { fc.slab(cx - 6, cx + 6, 3.9, 4.5, 0, 3.2, 'iron', { collide: false, cast: true }); fc.slab(cx - 6, cx + 6, 4.5, 5.6, 3.0, 3.25, 'plaster', { collide: false, cast: false }); for (const a of [cx - 5.6, cx + 5.6]) fc.inst('tk:post', P.post, 'iron', a, 0.15, 3.0, 1, 3.8, 1); }
    if (cv.kind === 'station') { fc.slab(x0 + 1, x1 - 1, 4.6, 4.9, 0, 5.5, roofK, { collide: false, cast: true }); for (let a = x0 + 3; a < x1 - 2; a += 5) fc.inst('tk:post', P.post, 'iron', a, 0.15, 5.2, 1.4, 4.5, 1.4); }
    // the name over the door
    const ni = names.length; names.push(cv.sign || cv.label.toUpperCase()); signs.push({ i: ni, a: cx, f: fz, n, w: Math.min(x1 - x0 - 6, 12), y: cv.kind === 'statehouse' ? h - 2.2 : cv.kind === 'cinema' ? 6.8 : 4.5 });
    spot(cv.label, cv.sub, cv.kind === 'agency' ? 'agency' : cv.kind, cv.key);
  }
  // ---- the fine grain: kerbs, crossings, parked cars, wires, fire escapes, window boxes, hanging signs, cafe tables
  const ZN = ['Front', 'Water', 'Wall', 'Crown', 'Pearl', 'Green', 'Fair', 'Union', 'Mill', 'Church', 'Market', 'Bridge', 'Maiden Lane', 'Orchard', 'Prince', 'Hurley', 'North Front', 'Kings'], XN = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  const nameIdx = new Map(), streetName = (ax, c) => { const k = ax + c; if (!nameIdx.has(k)) { const custom = o.streetNames?.[ax]?.[c]; const nm = custom || (ax === 'z' ? (ZN[(zs.indexOf(c) + (o.seed || 0)) % ZN.length] + (/Lane/.test(ZN[(zs.indexOf(c) + (o.seed || 0)) % ZN.length]) ? '' : ' Street')) : XN[xs.indexOf(c) % XN.length] + ' Avenue'); nameIdx.set(k, nm); } return nameIdx.get(k); };
  const addSign = (nm, x, y, z, axis, w) => { let i = names.indexOf(nm); const street = /Street|Avenue|Lane/.test(nm) && !/[A-Z]{4}/.test(nm);
    if (i < 0) { if (names.length >= 127) return; names.push(street ? '\u2192' + nm.toUpperCase() : nm); i = names.length - 1; }
    B.instance('td:board', () => new THREE.BoxGeometry(1, 0.2, 0.03), street ? mc.paint(0x1d3550, 0.5) : darkK, x, y, z, axis === 'x' ? 0 : Math.PI / 2, w, w * 0.125 / 0.2 + 0.02, 1, false);
    signs.push({ i, free: true, x, y, z, axis, w }); };
  try { dressTown({ B, M, R, mc, out, xs, zs, rd, wk, main: o.main, blds, doors, squares, streetName, addSign }); } catch (e) { console.warn('town detail', e); }
  // ---- signs: one mesh for the whole town
  if (signs.length) {
    const A = signAtlas(names, o.style), parts = [];
    for (const s of signs) { const [u0, v0, u1, v1] = A.uv(s.i), g = new THREE.PlaneGeometry(s.w, s.w * 0.125); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
      if (s.free) { for (const side of [1, -1]) { const g2 = g.clone(); if (side < 0) g2.rotateY(Math.PI); if (s.axis === 'z') g2.rotateY(Math.PI / 2); const off = side * 0.022; g2.translate(s.x + (s.axis === 'z' ? off : 0), s.y, s.z + (s.axis === 'x' ? off : 0)); parts.push(g2); } continue; }
      if (s.n < 0) g.rotateY(Math.PI); g.translate(s.a, s.y ?? 3.62, s.f + s.n * 0.19); parts.push(g); }
    const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ map: A.tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: A.tex, emissiveIntensity: 0.12 }));
    mesh.userData.zone = 'out'; mesh.castShadow = false; B.extra.push(mesh);
  }
  // ---- the landmark that says which state you are in
  if (o.landmark) landmark(o.landmark);
  function landmark(k) {
    const lx = X1 + 40, lz = (Z0 + Z1) / 2, at = (dx, dz) => [lx + dx, lz + dz];
    const many = (key, geo, mat, list) => list.forEach(([dx, dz, ry = 0, s = 1]) => { const [x, z] = at(dx, dz); B.instance(key, geo, mat, x, 0, z, ry, s, s, s, true); });
    if (k === 'port') { B.box(lx - 30, -1, Z0 - 60, lx + 400, 0.1, Z1 + 60, 'concrete', { cast: false }); const w = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2).translate(lx + 1520, -0.9, lz), M.water); w.userData.zone = 'out'; B.extra.push(w); B.box(lx + 18, -0.9, Z0 - 60, lx + 20, 0.1, Z1 + 60, 'white', { visible: false, tag: 'wall' });
      many('tk:crane', P.crane, 'paint', [[10, -60], [10, -20], [10, 20], [10, 60]]); for (let z = Z0; z < Z1; z += 7) B.box(lx - 20, 0.1, z, lx - 8, 2.6 + (z % 3), z + 5, z % 2 ? 'facadeRed' : 'iron', { cast: true }); }
    else if (k === 'mill' || k === 'steel') many('tk:stack', P.stack, 'brick', [[0, -30, 0, 1], [14, -30, 0, 0.8], [28, -30, 0, 1.1], [0, 30, 0, 0.9]]), B.box(lx - 10, 0, lz - 20, lx + 40, 14, lz + 20, 'brick', { tag: 'building' });
    else if (k === 'mine') { many('tk:head', P.headframe, 'iron', [[10, 0]]); for (const [dx, dz, s] of [[40, -40, 18], [60, 30, 14], [30, 60, 10]]) B.instance('tk:slag', () => new THREE.ConeGeometry(1, 1, 10).translate(0, 0.5, 0), 'iron', lx + dx, 0, lz + dz, 0, s * 1.6, s * 0.6, s * 1.6, true); }
    else if (k === 'grain') many('tk:elev', P.elevator, 'concrete', [[0, -10], [0, 40]]);
    else if (k === 'timber') many('tk:logs', P.logs, 'bark', [[0, -40], [0, -34], [0, -28], [12, -40], [12, -34], [0, 30], [12, 30]]);
    else if (k === 'gas') many('tk:derrick', P.derrick, 'iron', [[0, -60], [30, -20], [10, 30], [50, 60], [70, -50]]);
    else if (k === 'dairy') many('tk:windmill', P.windmill, 'woodDark', [[20, -40], [40, 30]]);
    else if (k === 'campus') { B.box(lx - 10, 0, lz - 40, lx + 50, 12, lz - 20, 'ashlar', { tag: 'building' }); B.box(lx - 10, 0, lz + 20, lx + 50, 12, lz + 40, 'ashlar', { tag: 'building' }); B.box(lx + 14, 0, lz - 4, lx + 26, 30, lz + 4, 'ashlar', { tag: 'building' }); B.instance('tk:spire', () => new THREE.ConeGeometry(3.6, 12, 4).rotateY(Math.PI / 4).translate(0, 6, 0), roofK, lx + 20, 30, lz, 0, 0.8, 0.8, 0.8, true); }
  }
  if (o.room) B.room(o.room.key, o.room.name, o.room.sub, X0 - 170, Z0 - 170, X1 + 170, Z1 + 170, -6, 80, { indoor: false, reverb: 0.05, surface: 'stone', pri: o.room.pri ?? 0 });
  // the street doors, for the people of the town to come out of and go into
  out.doors = [...doors.map(([x, z]) => ({ x, z, k: 'home' })), ...out.spots.filter((sp) => sp.kind === 'tshop').map((sp) => ({ x: sp.x, z: sp.z, k: 'shop' }))];
  return out;
}
export const titleCase = (n) => String(n).toLowerCase().replace(/(^|[\s'&-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// which landmark a state's own description calls for
export function landmarkFor(st) { const t = (st.note || '').toLowerCase();
  return /dock|port|shipyard|fish|coast|deepwater/.test(t) ? 'port' : /steel|foundr|small arms/.test(t) ? 'steel' : /mill/.test(t) ? 'mill' : /coal|seam|silver|mountain/.test(t) ? 'mine'
    : /universit/.test(t) ? 'campus' : /grain|corn|rail|cattle|hogs/.test(t) ? 'grain' : /timber/.test(t) ? 'timber' : /gas/.test(t) ? 'gas' : /dairy|marsh/.test(t) ? 'dairy' : 'campus'; }
