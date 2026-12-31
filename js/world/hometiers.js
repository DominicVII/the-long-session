// The housing ladder, built in 3D straight from the descriptions in js/game/household.js (HOMES).
// The residence itself (city.js) is left as it is; each tier lays its own look over it, outside and in:
//   room       "A bed, a washstand and a landlady who counts the coal."
//   flat       "Two rooms over a shop on Main Street, with your own stove."
//   townhouse  "Three floors in a brick row, a proper front room for callers."
//   canal      "The house on the water with its front garden and dining table."
//   estate     "A grand residence: staff, long rooms, and a drive that guests remember."
// refreshHomeTier(G) swaps the tier's group (G._homeTierGroup) whenever the tier changes: on load, and on every move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const Y0 = 0.15, X0 = 220, X1 = 242, Z0 = -42, Z1 = -20;
const FZ = Z1 + 0.6;            // the outer face of the front wall (-19.4)
const TOP = 12, ROOF = 12.6;    // the brick block and its slate roof
const CEIL = Y0 + 4.2;          // the ceiling inside (4.35)
const DOOR = [228.2, 229.8];    // the front doorway, kept clear in every tier

// ------------------------------------------------------------------ small helpers
const flatten = (g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); return o; };
const bx = (x0, y0, z0, x1, y1, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cyl = (rt, rb, h, x, y, z, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const sph = (r, x, y, z, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h).translate(x, y, z);
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function boardTex(lines, { bg = '#1d2a22', fg = '#e8cf96', border = '#c9a24a', font = 'Georgia, serif' } = {}) {
  return canvasTex(512, 128 * Math.max(1, lines.length) / (lines.length > 1 ? 1 : 1), (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = Math.min(h / (lines.length + 0.6), 70); g.font = 'bold ' + Math.round(size) + 'px ' + font;
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + 1) / (lines.length + 1) + h * 0.0 / 2, w - 40));
  });
}

class Kit {
  constructor(G) { this.G = G; this.M = G.M; this.group = new THREE.Group(); this.group.name = 'homeTier'; this.parts = new Map(); this.own = []; this.cols = []; this.spots = []; this.staff = []; }
  mat(key) { return typeof key === 'string' ? (this.M[key] || this.M.woodDark) : key; }
  own_(m) { m.userData.homeTier = true; this.own.push(m); return m; }
  color(hex, opts = {}) { return this.own_(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, ...opts })); }
  add(geo, key) { const m = this.mat(key); if (!this.parts.has(m)) this.parts.set(m, []); this.parts.get(m).push(flatten(geo)); }
  box(x0, y0, z0, x1, y1, z1, key) { this.add(bx(x0, y0, z0, x1, y1, z1), key); }
  cyl(rt, rb, h, x, y, z, key, seg = 12) { this.add(cyl(rt, rb, h, x, y, z, seg), key); }
  sph(r, x, y, z, key) { this.add(sph(r, x, y, z), key); }
  // a turned column: base, shaft, capital
  column(x, z, y0, h, r, key = 'ashlar') { this.box(x - r * 1.4, y0, z - r * 1.4, x + r * 1.4, y0 + 0.35, z + r * 1.4, key); this.cyl(r * 0.88, r, h - 0.7, x, y0 + 0.35 + (h - 0.7) / 2, z, key, 16); this.box(x - r * 1.45, y0 + h - 0.35, z - r * 1.45, x + r * 1.45, y0 + h, z + r * 1.45, key); }
  // a sign board facing +z (the street) or another way by ry
  sign(lines, x, y, z, w, h, ry = 0, style = {}) {
    const t = boardTex(lines, style); const m = this.own_(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.map.userData.homeTier = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(x, y, z); mesh.rotation.y = ry; this.group.add(mesh);
    return mesh;
  }
  light(x, y, z, color, intensity, dist) { const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); this.group.add(l); return l; }
  solid(x0, z0, x1, z1, h = 1.2, y0 = Y0) { if (!this.G.phys) return; if (x0 > DOOR[0] - 0.3 && x1 < DOOR[1] + 0.3 && z0 > Z1 - 2.5 && z1 < Z1 + 4) return; this.cols.push(this.G.phys.addBox(x0, y0, z0, x1, y0 + h, z1, 'hometier')); }
  finish() {
    for (const [m, gs] of this.parts) { const mesh = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], m); mesh.castShadow = true; mesh.receiveShadow = true; this.group.add(mesh); }
    this.parts.clear(); return this.group;
  }
}

// record visual look for a real animated G.cast NPC spawned in refreshHomeTier (same character system as every citizen)
function figure(K, x, z, ry, { coat = 0x1b1b22, legs = 0x141418, skin = 0xd9b08c, hair = 0x3a2a1e, apron = null, cap = null, hat = null } = {}) {
  const fem = !!(apron || cap);
  const seed = Math.abs(Math.round(x * 37 + z * 19)) % 9000 + 301;
  const look = [
    skin, coat, apron ? 0xf2efe8 : 0xeae8e0, hair,
    fem ? 1.66 : 1.78, fem ? 0.96 : 1.02, fem ? 1 : 0, fem ? 2 : 1,
    0, 0x3b4a3c, 0, fem ? 0 : 2,
    1, 1, 1, 1, 1, 1, 0.58, fem ? 1 : 0, legs, 0,
    hat ? 2 : 0, hat ? 0x261d14 : null, hat || null
  ];
  (K.figLooks ||= []).push({ x, z, ry, seed, look, tie: fem ? 0x23232c : 0x18181f });
  return null;
}

// ------------------------------------------------------------------ shared pieces
// sash window on the front face, framed, with a stone lintel and sill; f = distance in front of the wall face
function sash(K, x, y, w, h, { frame = 'white', lintel = 'ashlar', f = 0.06, glass = 'window' } = {}) {
  const z = FZ + f;
  K.box(x - w / 2 - 0.1, y - 0.1, z, x + w / 2 + 0.1, y + h + 0.1, z + 0.06, frame);
  K.box(x - w / 2, y, z + 0.03, x + w / 2, y + h, z + 0.05, glass);
  K.box(x - 0.025, y, z + 0.05, x + 0.025, y + h, z + 0.07, frame);
  K.box(x - w / 2, y + h / 2 - 0.025, z + 0.05, x + w / 2, y + h / 2 + 0.025, z + 0.07, frame);
  if (lintel) { K.box(x - w / 2 - 0.22, y + h + 0.1, z - 0.02, x + w / 2 + 0.22, y + h + 0.32, z + 0.12, lintel); K.box(x - w / 2 - 0.2, y - 0.2, z - 0.02, x + w / 2 + 0.2, y - 0.08, z + 0.14, lintel); }
}
// a stretch of the front facade, skipping the doorway band when y is below the fanlight
function frontBand(K, y0, y1, key, f0 = 0.0, d = 0.05) {
  if (y0 < 3.3) { K.box(X0 - 0.6, y0, FZ + f0, DOOR[0] - 0.36, y1, FZ + f0 + d, key); K.box(DOOR[1] + 0.36, y0, FZ + f0, X1 + 0.6, y1, FZ + f0 + d, key); if (y1 > 3.3) K.box(DOOR[0] - 0.36, 3.3, FZ + f0, DOOR[1] + 0.36, y1, FZ + f0 + d, key); }
  else K.box(X0 - 0.6, y0, FZ + f0, X1 + 0.6, y1, FZ + f0 + d, key);
}
function lantern(K, x, y, z, s = 1) { K.box(x - 0.1 * s, y, z - 0.1 * s, x + 0.1 * s, y + 0.36 * s, z + 0.1 * s, 'lampGlow'); K.box(x - 0.13 * s, y + 0.36 * s, z - 0.13 * s, x + 0.13 * s, y + 0.42 * s, z + 0.13 * s, 'brass'); K.box(x - 0.12 * s, y - 0.04 * s, z - 0.12 * s, x + 0.12 * s, y, z + 0.12 * s, 'brass'); }
function lampPost(K, x, z, h = 2.6, globe = true) {
  K.cyl(0.07, 0.1, h, x, Y0 + h / 2, z, 'iron', 8); K.cyl(0.2, 0.24, 0.2, x, Y0 + 0.1, z, 'iron', 8);
  if (globe) { K.sph(0.22, x, Y0 + h + 0.2, z, 'lampGlow'); K.cyl(0.03, 0.03, 0.12, x, Y0 + h + 0.46, z, 'iron', 6); }
  else lantern(K, x, Y0 + h, z, 1.2);
  K.solid(x - 0.14, z - 0.14, x + 0.14, z + 0.14, h);
}
function hedgeRun(K, x0, z0, x1, z1, h = 0.9) { K.box(x0, 0.02, z0, x1, h, z1, 'hedge'); }
function shrub(K, x, z, r = 0.45, h = 1.6) { K.cyl(0.05, 0.07, 0.3, x, 0.15, z, 'bark', 6); K.add(new THREE.ConeGeometry(r, h, 10).translate(x, 0.3 + h / 2, z), 'hedge'); }
function flowerBed(K, x0, z0, x1, z1, seed = 1) {
  K.box(x0, 0.02, z0, x1, 0.16, z1, 'soil');
  const cols = ['bloomRed', 'bloomGold', 'bloomWhite', 'bloomBlue']; let k = seed;
  const nx = Math.max(1, Math.round((x1 - x0) / 0.45)), nz = Math.max(1, Math.round((z1 - z0) / 0.45));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { k = (k * 9301 + 49297) % 233280; const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz; K.sph(0.11 + (k % 5) * 0.012, x, 0.24, z, cols[k % 4]); K.cyl(0.012, 0.012, 0.1, x, 0.19, z, 'leaf', 4); }
}
function urn(K, x, z, s = 1) { K.box(x - 0.28 * s, Y0 - 0.13, z - 0.28 * s, x + 0.28 * s, Y0 + 0.35 * s, z + 0.28 * s, 'ashlar'); K.cyl(0.12 * s, 0.2 * s, 0.25 * s, x, Y0 + 0.47 * s, z, 'ashlar'); K.sph(0.36 * s, x, Y0 + 0.75 * s, z, 'ashlar'); K.cyl(0.3 * s, 0.18 * s, 0.22 * s, x, Y0 + 1.02 * s, z, 'ashlar'); K.sph(0.3 * s, x, Y0 + 1.2 * s, z, 'bloomRed'); }

// ------------------------------------------------------------------ 1. a rented room
function room(K) {
  const worn = K.color(0x8d8474, { roughness: 0.95 }), board = K.color(0x5a4a3a, { roughness: 0.9 });
  // weathered plaster and timber boarding over the brick front, and a patched look above
  frontBand(K, 0.15, 4.6, worn, 0.0, 0.04);
  for (let y = 4.8; y < TOP - 0.4; y += 0.42) frontBand(K, y, y + 0.3, board, 0.0, 0.035);
  for (const x of [221, 226, 232.5, 237.5, 241.5]) K.box(x - 0.08, 4.6, FZ + 0.03, x + 0.08, TOP, FZ + 0.07, board);
  // the upper windows dulled, a couple of shutters hanging
  for (const y of [5.6, 8.8]) for (const x of [223.5, 227, 231, 235, 239]) sash(K, x, y, 1.1, 1.7, { frame: board, lintel: null, f: 0.07, glass: 'glass' });
  K.box(222.6, 5.5, FZ + 0.1, 223.0, 7.3, FZ + 0.14, board);
  // a small painted "ROOMS TO LET" sign by the door, and a bare bulb over the stoop
  K.sign(['ROOMS TO LET'], 226.2, 2.2, FZ + 0.08, 1.5, 0.42, 0, { bg: '#efe6cf', fg: '#5a1d1d', border: '#5a1d1d' });
  K.box(226.1, 2.62, FZ + 0.02, 226.3, 2.95, FZ + 0.06, 'iron');
  lantern(K, 230.6, 2.75, FZ + 0.2, 0.8);
  // a dented dustbin and a coal sack by the stoop
  K.cyl(0.28, 0.25, 0.75, 231.6, Y0 + 0.37, -18.3, 'iron', 12); K.sph(0.3, 232.3, Y0 + 0.22, -18.4, 'burlap');
  // inside: a washstand with a ceramic basin and pitcher near the bed, a coal scuttle and iron grate
  const wx = 221.0, wz = -36.6;
  K.box(wx - 0.3, Y0, wz - 0.45, wx + 0.3, Y0 + 0.78, wz + 0.45, 'wood'); K.box(wx - 0.33, Y0 + 0.78, wz - 0.48, wx + 0.33, Y0 + 0.84, wz + 0.48, 'woodDark');
  K.box(wx - 0.3, Y0 + 0.84, wz - 0.46, wx - 0.24, Y0 + 1.6, wz + 0.46, 'wood');   // splash back
  K.cyl(0.2, 0.15, 0.12, wx + 0.02, Y0 + 0.9, wz - 0.16, 'white', 16);           // basin
  K.cyl(0.09, 0.12, 0.3, wx + 0.02, Y0 + 0.99, wz + 0.24, 'white', 12); K.sph(0.12, wx + 0.02, Y0 + 0.96, wz + 0.24, 'white');   // pitcher
  K.cyl(0.13, 0.12, 0.22, wx + 0.1, Y0 + 0.3, wz, 'white', 12);                    // slop pail on the shelf
  K.solid(wx - 0.33, wz - 0.48, wx + 0.33, wz + 0.48, 0.9);
  // the coal: a small iron grate in the bedroom corner and a scuttle beside it
  K.box(220.1, Y0, -41.9, 220.5, Y0 + 0.9, -40.9, 'iron'); for (let i = 0; i < 4; i++) K.box(220.48, Y0 + 0.12 + i * 0.18, -41.82, 220.52, Y0 + 0.16 + i * 0.18, -40.98, 'black');
  K.cyl(0.16, 0.12, 0.3, 220.95, Y0 + 0.15, -41.55, 'iron', 10); K.sph(0.13, 220.95, Y0 + 0.3, -41.55, 'black');
  // worn floorboards showing through: a threadbare runner from the door
  K.box(228.5, Y0 + 0.003, -24.5, 229.5, Y0 + 0.012, -20.2, 'burlap');
  // the landlady by the front stoop, counting the coal
  figure(K, 226.6, -17.9, 0.5, { coat: 0x3d3446, apron: 0xd8d2c4, hair: 0x9a9a9a });
  K.staff.push({ id: 'landlady', name: 'Mrs. Voss', role: 'Your landlady', x: 226.6, z: -17.9, r: 2.2, room: null,
    lines: ['The coal is counted, every scuttle of it. Two a week is what the rent covers, and not a lump more.', 'Rent is due on the first, and I keep the book by the door. The washstand water is changed in the morning.', 'It is a small room, but it is clean, and the bed is aired. Mind the stair rail; it is loose.'] });
}

// ------------------------------------------------------------------ 2. a rented flat
function flat(K) {
  const brick = 'brick', timber = K.color(0x2f4a3a, { roughness: 0.6 });
  // a brick front with a timber shop-front below: pilasters, a cornice and a fascia, and a striped awning over the front window
  K.box(X0 - 0.6, 0.15, FZ, DOOR[0] - 0.36, 3.6, FZ + 0.05, timber); K.box(DOOR[1] + 0.36, 0.15, FZ, X1 + 0.6, 3.6, FZ + 0.05, timber);
  for (const x of [220.0, 224.6, 227.4, 230.6, 236.8, 242.2]) K.box(x - 0.18, 0.15, FZ + 0.04, x + 0.18, 3.6, FZ + 0.16, 'woodDark');
  K.box(X0 - 0.7, 3.6, FZ, X1 + 0.7, 4.0, FZ + 0.3, 'woodDark'); K.box(X0 - 0.7, 3.95, FZ + 0.28, X1 + 0.7, 4.05, FZ + 0.36, 'brass');
  K.sign(['GROCER  ·  PROVISIONS'], 233.7, 3.8, FZ + 0.31, 5.4, 0.34, 0, { bg: '#2f4a3a', fg: '#f1e2b0', border: '#c9a24a' });
  // shop windows with goods, either side of the door to the stair
  for (const [a, b] of [[220.5, 224.4], [224.9, 227.2], [230.9, 236.6], [237.0, 241.9]]) { K.box(a, 0.75, FZ + 0.05, b, 3.2, FZ + 0.08, 'glass'); K.box(a, 0.15, FZ + 0.05, b, 0.75, FZ + 0.12, 'woodDark'); }
  for (let i = 0; i < 9; i++) K.box(231.2 + i * 0.55, 0.8, FZ + 0.08, 231.6 + i * 0.55, 1.25 + (i % 3) * 0.1, FZ + 0.3, ['bloomRed', 'bloomGold', 'burlap'][i % 3]);
  // the awning, sloping out over the pavement above the shop window
  { const m = K.own_(new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.9, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.05, 1.7), m); mesh.position.set(236.35, 3.25, FZ + 0.9); mesh.rotation.x = 0.28; mesh.castShadow = true; K.group.add(mesh);
    const v = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.28, 0.04), m); v.position.set(236.35, 2.9, FZ + 1.72); K.group.add(v); }
  // upper floors: plain brick with sash windows, and a side door plate for the flat
  for (const y of [5.4, 8.8]) for (const x of [223.5, 227, 231, 235, 239]) sash(K, x, y, 1.2, 1.8, { frame: 'white', lintel: 'ashlar', f: 0.04 });
  K.sign(['THE FLAT', 'UPSTAIRS'], 230.55, 2.1, FZ + 0.08, 0.62, 0.42, 0, { bg: '#1c140d', fg: '#e8cf96' });
  // inside: your own stove in the kitchen, a cast-iron range with its stovepipe and a kettle
  const sx = 239.6, sz = -41.1;
  K.box(sx - 0.55, Y0, sz - 0.4, sx + 0.55, Y0 + 0.9, sz + 0.4, 'iron'); K.box(sx - 0.6, Y0 + 0.9, sz - 0.44, sx + 0.6, Y0 + 0.96, sz + 0.44, 'black');
  K.box(sx - 0.35, Y0 + 0.2, sz + 0.4, sx + 0.35, Y0 + 0.7, sz + 0.42, 'black'); K.box(sx + 0.38, Y0 + 0.45, sz + 0.41, sx + 0.46, Y0 + 0.5, sz + 0.5, 'brass');
  K.cyl(0.09, 0.09, CEIL - (Y0 + 0.96), sx + 0.3, (Y0 + 0.96 + CEIL) / 2, sz - 0.2, 'iron', 10);
  K.cyl(0.12, 0.15, 0.2, sx - 0.15, Y0 + 1.06, sz, 'iron', 12); K.sph(0.14, sx - 0.15, Y0 + 1.08, sz, 'iron'); K.add(new THREE.TorusGeometry(0.1, 0.014, 6, 12).rotateX(0).translate(sx - 0.15, Y0 + 1.27, sz), 'iron');
  K.cyl(0.03, 0.05, 0.1, sx - 0.15, Y0 + 1.2, sz + 0.15, 'iron', 8);
  K.solid(sx - 0.6, sz - 0.44, sx + 0.6, sz + 0.44, 1.0);
  // warm curtains at the front windows, and a checkered runner on the table
  const curt = K.color(0xb5543a, { roughness: 0.95 });
  for (const x of [223.5, 235, 239]) for (const s of [-1, 1]) K.box(x + s * 0.8 - 0.16, 1.05, Z1 - 0.12, x + s * 0.8 + 0.16, 3.5, Z1 - 0.04, curt);
  for (const x of [223.5, 235, 239]) K.box(x - 1.0, 3.42, Z1 - 0.14, x + 1.0, 3.56, Z1 - 0.04, 'woodDark');
  runner(K, 225, -27.5, 0.5, 1.9, 'white', K.color(0xa8302a, { roughness: 0.9 }));
  // a small rug and a coat hook by the door to make it feel lived in
  K.box(227.2, Y0 + 0.003, -25.5, 230.8, Y0 + 0.012, -23.4, 'carpetBlue');
}
function stripeTex() { return canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f1ead8' : '#2f6a4a'; g.fillRect(i * w / 8, 0, w / 8 + 1, h); } }); }
function runner(K, x, z, w, l, a, b) {
  K.box(x - w / 2, Y0 + 0.8, z - l / 2, x + w / 2, Y0 + 0.81, z + l / 2, a);
  const n = Math.round(l / 0.22); for (let i = 0; i < n; i += 2) K.box(x - w / 2, Y0 + 0.81, z - l / 2 + i * 0.22, x + w / 2, Y0 + 0.815, z - l / 2 + (i + 1) * 0.22, b);
}

// ------------------------------------------------------------------ 3. a townhouse
function townhouse(K) {
  const brick = K.color(0x8e3f2e, { roughness: 0.9 });
  // three floors in a brick row: the front re-laid in warm brick with stone bands, tall sashed windows on each floor
  frontBand(K, 0.15, TOP, brick, 0.0, 0.04);
  for (const y of [4.3, 7.9]) frontBand(K, y, y + 0.16, 'ashlar', 0.04, 0.05);
  for (const y of [1.2, 5.2, 8.7]) for (const x of [222.6, 225.8, 232.2, 235.6, 239.2]) sash(K, x, y, 1.25, y < 4 ? 2.2 : 2.0, { frame: 'white', lintel: 'ashlar', f: 0.05 });
  // cornice, parapet and a row of chimney pots
  K.box(X0 - 0.8, TOP - 0.1, FZ, X1 + 0.8, TOP + 0.35, FZ + 0.45, 'ashlar'); K.box(X0 - 0.9, TOP + 0.35, FZ - 0.1, X1 + 0.9, TOP + 0.6, FZ + 0.55, 'ashlar');
  for (const x of [222, 231, 240]) { K.box(x - 0.6, ROOF, Z0 + 0.5, x + 0.6, ROOF + 1.6, Z0 + 1.6, brick); for (const dx of [-0.3, 0.3]) K.cyl(0.14, 0.16, 0.6, x + dx, ROOF + 1.9, Z0 + 1.05, 'brick', 10); }
  // party-wall piers at either end, so it reads as one house in a row
  for (const x of [X0 - 0.6, X1 + 0.6]) K.box(x - 0.25, 0.15, FZ, x + 0.25, TOP + 0.6, FZ + 0.12, 'ashlar');
  // wrought-iron stoop railings either side of the steps, and a brass lantern by the front door
  for (const x of [227.75, 230.25]) { for (let z = -19.2; z <= -16.5; z += 0.28) K.cyl(0.018, 0.018, 0.95, x, 0.6, z, 'iron', 6); K.box(x - 0.03, 1.02, -19.3, x + 0.03, 1.08, -16.4, 'iron'); K.box(x - 0.05, 0.1, -19.3, x + 0.05, 0.16, -16.4, 'iron'); }
  K.box(227.5, 2.9, FZ + 0.1, 227.66, 2.96, FZ + 0.5, 'brass'); lantern(K, 227.58, 2.42, FZ + 0.42, 0.9); K.light(227.58, 2.6, FZ + 0.5, 0xffd6a0, 4, 5);
  K.sign(['No. 14'], 230.45, 2.35, FZ + 0.1, 0.42, 0.26, 0, { bg: '#101418', fg: '#e8cf96', border: '#c9a24a' });
  // iron railings and an area step down, as a row house has
  for (const [a, b] of [[220.2, 226.8], [231.2, 241.8]]) { for (let x = a; x <= b; x += 0.3) K.cyl(0.018, 0.018, 1.0, x, 0.5, -18.4, 'iron', 6); K.box(a, 0.98, -18.43, b, 1.04, -18.37, 'iron'); }
  // inside: a proper front room for callers, to the right of the hall
  const velvet = 'velvetRed';
  K.box(233.4, Y0 + 0.003, -24.6, 238.2, Y0 + 0.014, -21.6, 'carpetRed');
  for (const [x, ry] of [[234.3, Math.PI / 2], [237.3, -Math.PI / 2]]) wingback(K, x, -23.1, ry);
  K.cyl(0.36, 0.36, 0.04, 235.8, Y0 + 0.62, -23.1, 'brass', 20); K.cyl(0.05, 0.08, 0.6, 235.8, Y0 + 0.3, -23.1, 'brass', 10); K.cyl(0.24, 0.28, 0.03, 235.8, Y0 + 0.02, -23.1, 'brass', 16);
  K.cyl(0.07, 0.05, 0.1, 235.7, Y0 + 0.69, -23.2, 'white', 10); K.cyl(0.07, 0.05, 0.1, 235.92, Y0 + 0.69, -23.0, 'white', 10);   // tea cups
  K.cyl(0.08, 0.1, 0.2, 235.8, Y0 + 0.74, -23.1, 'white', 12);                                                               // teapot
  K.box(235.5, Y0 + 0.64, -22.85, 235.72, Y0 + 0.66, -22.72, 'silver');                                                       // the visiting-card salver
  for (const [dx, dz] of [[0.02, 0.02], [0.08, 0.05]]) K.box(235.5 + dx, Y0 + 0.66, -22.85 + dz, 235.62 + dx, Y0 + 0.665, -22.78 + dz, 'paper');
  K.box(234.3, Y0 + 0.015, -24.3, 237.3, Y0 + 0.022, -21.9, velvet);
  K.solid(234.0, -23.5, 234.7, -22.7, 1.0); K.solid(237.0, -23.5, 237.7, -22.7, 1.0);
}
function wingback(K, x, z, ry) {
  const g = new THREE.Group(), V = K.mat('velvetBlue'), W = K.mat('woodDark');
  const put = (geo, m) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; g.add(mesh); };
  put(bx(-0.36, 0.2, -0.36, 0.36, 0.48, 0.36), V); put(bx(-0.42, 0.48, -0.38, 0.42, 1.3, -0.26), V);
  for (const s of [-1, 1]) { put(bx(s * 0.36 - 0.07, 0.48, -0.36, s * 0.36 + 0.07, 0.72, 0.36), V); put(bx(s * 0.3 - 0.08, 0.72, -0.36, s * 0.3 + 0.08, 1.2, 0.02), V); }
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) put(bx(dx - 0.03, 0, dz - 0.03, dx + 0.03, 0.2, dz + 0.03), W);
  g.position.set(x, Y0, z); g.rotation.y = ry; K.group.add(g);
}

// ------------------------------------------------------------------ 4. the house on the canal
function canal(K) {
  // a lush, fenced front garden: clipped boxwood, flowerbeds, a stone path and lantern posts
  for (const [a, b] of [[217.6, 227.4], [230.6, 246.4]]) {
    for (let x = a; x <= b; x += 0.6) K.box(x - 0.035, 0.02, -14.3, x + 0.035, 0.95, -14.22, 'white');
    K.box(a, 0.86, -14.31, b, 0.93, -14.21, 'white'); K.box(a, 0.1, -14.31, b, 0.17, -14.21, 'white');
  }
  for (const x of [217.6, 227.4, 230.6, 246.4]) K.box(x - 0.1, 0.02, -14.36, x + 0.1, 1.1, -14.16, 'white');
  hedgeRun(K, 218.0, -15.9, 227.2, -15.4, 0.75); hedgeRun(K, 230.8, -15.9, 246.0, -15.4, 0.75);
  flowerBed(K, 218.2, -18.9, 226.8, -16.3, 3); flowerBed(K, 231.2, -18.9, 240.6, -16.3, 7);
  K.box(227.4, 0.01, -16.4, 227.9, 0.04, -14.2, 'pavers'); K.box(230.1, 0.01, -16.4, 230.6, 0.04, -14.2, 'pavers');
  lampPost(K, 227.2, -13.4, 2.2, false); lampPost(K, 230.8, -13.4, 2.2, false);
  for (const x of [227.4, 230.6]) urn(K, x, -18.6, 0.8);
  shrub(K, 221.5, -18.6, 0.4, 1.4); shrub(K, 237.5, -18.6, 0.4, 1.4);
  // dressed dining table: a white cloth, candlesticks and porcelain, over the dining table
  const tx = 225, tz = -27.5;
  K.box(tx - 1.0, Y0 + 0.5, tz - 1.0, tx + 1.0, Y0 + 0.81, tz + 1.0, 'white');
  K.box(tx - 1.02, Y0 + 0.46, tz - 1.02, tx + 1.02, Y0 + 0.52, tz + 1.02, 'white');
  for (const dz of [-0.35, 0.35]) { K.cyl(0.05, 0.07, 0.04, tx, Y0 + 0.83, tz + dz, 'brass', 10); K.cyl(0.018, 0.022, 0.26, tx, Y0 + 0.98, tz + dz, 'brass', 8); K.cyl(0.016, 0.016, 0.14, tx, Y0 + 1.18, tz + dz, 'paper', 8); K.sph(0.025, tx, Y0 + 1.27, tz + dz, 'lampGlow'); }
  for (const [dx, dz] of [[-0.55, 0], [0.55, 0], [0, -0.62], [0, 0.62]]) { K.cyl(0.14, 0.12, 0.015, tx + dx * 1.2, Y0 + 0.82, tz + dz * 1.2, 'white', 16); K.cyl(0.08, 0.07, 0.012, tx + dx * 1.2, Y0 + 0.835, tz + dz * 1.2, 'white'); }
  K.cyl(0.2, 0.14, 0.06, tx, Y0 + 0.84, tz, 'white', 16);
  K.light(tx, Y0 + 1.3, tz, 0xffd0a0, 3, 4);
}
// porcelainBlue is not a library key: fall back through a tinted white
// ------------------------------------------------------------------ 5. the estate
function estate(K) {
  const stone = 'ashlar', gilt = 'gold';
  // grand neoclassical front: white limestone over the brick, pilasters, a string course and a balustraded parapet
  frontBand(K, 0.15, TOP, stone, 0.0, 0.06);
  for (const x of [220.4, 223.2, 226.2, 231.8, 234.8, 237.8, 240.6, 242.2]) { K.box(x - 0.32, 0.3, FZ + 0.06, x + 0.32, 8.6, FZ + 0.2, stone); K.box(x - 0.42, 8.6, FZ + 0.06, x + 0.42, 8.95, FZ + 0.26, stone); K.box(x - 0.42, 0.15, FZ + 0.06, x + 0.42, 0.45, FZ + 0.26, stone); }
  frontBand(K, 4.45, 4.75, stone, 0.06, 0.12);
  for (const y of [1.2, 5.3, 8.9]) for (const x of [221.8, 224.7, 233.3, 236.3, 239.2]) sash(K, x, y, 1.2, y < 4 ? 2.4 : 2.1, { frame: 'white', lintel: stone, f: 0.07 });
  // rusticated base
  for (let y = 0.15; y < 1.1; y += 0.32) frontBand(K, y, y + 0.03, K.color(0xcfc7b6), 0.06, 0.02);
  // rooftop parapet with balusters, and a cupola with a gilt dome
  K.box(X0 - 0.8, TOP, FZ - 0.1, X1 + 0.8, TOP + 0.3, FZ + 0.3, stone);
  for (let x = X0 - 0.6; x <= X1 + 0.6; x += 0.45) K.box(x - 0.07, TOP + 0.3, FZ + 0.02, x + 0.07, TOP + 0.95, FZ + 0.18, stone);
  K.box(X0 - 0.85, TOP + 0.95, FZ - 0.12, X1 + 0.85, TOP + 1.2, FZ + 0.32, stone);
  { const cx = 231, cz = -31; K.cyl(2.0, 2.2, 0.4, cx, ROOF + 0.2, cz, stone, 16); K.cyl(1.6, 1.6, 2.2, cx, ROOF + 1.5, cz, stone, 12);
    for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; K.box(cx + Math.cos(t) * 1.62 - 0.25, ROOF + 0.8, cz + Math.sin(t) * 1.62 - 0.25, cx + Math.cos(t) * 1.62 + 0.25, ROOF + 2.2, cz + Math.sin(t) * 1.62 + 0.25, 'window'); }
    K.cyl(1.9, 1.9, 0.25, cx, ROOF + 2.72, cz, stone, 16); K.add(new THREE.SphereGeometry(1.55, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx, ROOF + 2.85, cz), 'roofCopper'); K.cyl(0.04, 0.04, 0.9, cx, ROOF + 4.6, cz, gilt, 6); K.sph(0.14, cx, ROOF + 4.3, cz, gilt); }
  // the portico: four tall fluted columns carrying a pedimented gable, and a balustraded terrace above it
  const pz0 = FZ + 0.1, pz1 = FZ + 3.4, px = [225.6, 227.6, 230.4, 232.4];
  K.box(224.9, 0.0, pz0, 233.1, Y0 + 0.02, pz1 + 0.3, stone);
  for (const x of px) { K.column(x, pz1 - 0.45, Y0, 6.4, 0.34, stone); for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2; K.cyl(0.025, 0.025, 5.6, x + Math.cos(t) * 0.31, Y0 + 3.2, pz1 - 0.45 + Math.sin(t) * 0.31, K.color(0xd8d0c0), 4); } }
  K.box(224.7, Y0 + 6.4, pz0, 233.3, Y0 + 7.1, pz1 + 0.2, stone);                 // entablature
  K.box(224.6, Y0 + 7.1, pz0, 233.4, Y0 + 7.3, pz1 + 0.3, stone);
  { // pediment: a triangular prism
    const sh = new THREE.Shape(); sh.moveTo(-4.5, 0); sh.lineTo(4.5, 0); sh.lineTo(0, 1.9); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: pz1 + 0.3 - pz0, bevelEnabled: false }); g.translate(229, Y0 + 7.3, pz0); K.add(g, stone);
    const sh2 = new THREE.Shape(); sh2.moveTo(-3.7, 0.12); sh2.lineTo(3.7, 0.12); sh2.lineTo(0, 1.62); sh2.closePath();
    const g2 = new THREE.ExtrudeGeometry(sh2, { depth: 0.06, bevelEnabled: false }); g2.translate(229, Y0 + 7.3, pz1 + 0.3); K.add(g2, K.color(0xdcd4c4));
    K.sph(0.22, 229, Y0 + 8.1, pz1 + 0.38, gilt);
  }
  // balustrade along the portico roof (the upper terrace)
  for (let x = 224.9; x <= 233.1; x += 0.4) K.box(x - 0.06, Y0 + 7.3, pz1 + 0.05, x + 0.06, Y0 + 7.95, pz1 + 0.2, stone);
  K.box(224.7, Y0 + 7.95, pz1, 233.3, Y0 + 8.12, pz1 + 0.25, stone);
  for (const x of px) K.solid(x - 0.4, pz1 - 0.85, x + 0.4, pz1 - 0.05, 6.4);
  // the royal, gilded plaque over the door
  K.sign(['THE ESTATE', 'DOMUS SOVEREIGN'], 229, 3.75, FZ + 0.12, 2.3, 0.62, 0, { bg: '#1a1208', fg: '#f2d27a', border: '#d4af37' });
  for (const x of [227.75, 230.25]) { K.box(x - 0.04, 2.4, FZ + 0.08, x + 0.04, 2.46, FZ + 0.6, 'brass'); lantern(K, x, 1.95, FZ + 0.52, 1.0); }
  // the formal carriage drive: gravel sweeping out from the gate to the portico steps, edged in stone
  K.box(225.6, 0.005, -16.4, 232.4, 0.045, -12.0, 'gravel'); K.box(224.6, 0.005, -12.0, 233.4, 0.045, -10.6, 'gravel');
  for (const x of [225.5, 232.5]) K.box(x - 0.12, 0.0, -16.4, x + 0.12, 0.1, -12.0, stone);
  // stone gate piers with wrought-iron gates standing open, globe lanterns on the piers
  for (const x of [225.9, 232.1]) { K.box(x - 0.5, 0.0, -12.5, x + 0.5, 2.9, -11.5, stone); K.box(x - 0.6, 2.9, -12.6, x + 0.6, 3.1, -11.4, stone); K.sph(0.3, x, 3.35, -12.0, stone); K.sph(0.24, x, 3.85, -12.0, 'lampGlow'); K.solid(x - 0.5, -12.5, x + 0.5, -11.5, 3.0, 0); }
  for (const [x, s] of [[226.45, 1], [231.55, -1]]) { // gate leaves swung back along the drive edge
    const z0 = -12.0, dir = -1; for (let k = 0; k <= 5; k++) K.cyl(0.02, 0.02, 1.9, x + (s > 0 ? -0.0 : 0), 1.05, z0 + dir * k * 0.25, 'iron', 6);
    K.box(x - 0.03, 1.95, z0 + dir * 1.25 - 0.02, x + 0.03, 2.02, z0 + 0.02, 'iron'); K.box(x - 0.03, 0.2, z0 + dir * 1.25 - 0.02, x + 0.03, 0.27, z0 + 0.02, 'iron');
    K.sph(0.06, x, 2.1, z0 + dir * 1.25, gilt);
  }
  // manicured cypress and boxwood, urns and a fountain basin in the forecourt
  for (const x of [223.6, 234.4]) { shrub(K, x, -17.6, 0.55, 2.8); shrub(K, x, -14.6, 0.5, 2.4); }
  hedgeRun(K, 218.0, -18.9, 224.4, -18.4, 0.7); hedgeRun(K, 233.6, -18.9, 241.0, -18.4, 0.7);
  hedgeRun(K, 218.0, -14.2, 224.4, -13.7, 0.7); hedgeRun(K, 233.6, -14.2, 241.0, -13.7, 0.7);
  flowerBed(K, 218.4, -18.2, 224.0, -14.4, 11); flowerBed(K, 234.0, -18.2, 240.6, -14.4, 5);
  urn(K, 224.4, -16.8, 1); urn(K, 233.6, -16.8, 1);
  for (const x of [222.0, 236.0]) lampPost(K, x, -12.4, 2.8, true);
  // a fountain on the east lawn of the forecourt
  { const fx = 243.2, fz = -16.0; K.cyl(1.5, 1.6, 0.55, fx, 0.28, fz, stone, 24); K.cyl(1.3, 1.3, 0.04, fx, 0.5, fz, 'water', 24); K.cyl(0.18, 0.26, 1.1, fx, 0.9, fz, stone, 12); K.cyl(0.55, 0.3, 0.16, fx, 1.5, fz, stone, 18); K.sph(0.16, fx, 1.75, fz, stone); K.solid(fx - 1.6, fz - 1.6, fx + 1.6, fz + 1.6, 0.6, 0); }
  // ---------------- interior: the long rooms ----------------
  const giltM = 'giltSoft';
  // coffered, gilded ceiling beams
  for (let x = 221; x <= 241; x += 2.5) K.box(x - 0.09, CEIL - 0.2, Z0 + 0.1, x + 0.09, CEIL - 0.02, Z1 - 0.1, giltM);
  for (let z = -41; z <= -21; z += 2.5) K.box(X0 + 0.1, CEIL - 0.2, z - 0.09, X1 - 0.1, CEIL - 0.02, z + 0.09, giltM);
  for (let x = 221; x <= 241; x += 2.5) K.box(x - 0.12, CEIL - 0.22, Z0 + 0.1, x + 0.12, CEIL - 0.19, Z1 - 0.1, 'gold');
  // marble pilasters and wainscoting on the long walls
  for (const z of [-21.5, -25, -28.5, -32]) { K.box(X0 + 0.01, Y0, z - 0.22, X0 + 0.1, CEIL - 0.22, z + 0.22, 'marbleWall'); K.box(X1 - 0.1, Y0, z - 0.22, X1 - 0.01, CEIL - 0.22, z + 0.22, 'marbleWall'); }
  K.box(X0 + 0.01, Y0, Z0 + 0.1, X0 + 0.06, Y0 + 1.15, -34.1, 'marbleWall'); K.box(X0 + 0.01, Y0, -33.9, X0 + 0.06, Y0 + 1.15, Z1 - 0.1, 'marbleWall');
  // long crimson-and-gold runner from the door through the long room
  K.box(228.3, Y0 + 0.026, -33.6, 229.9, Y0 + 0.034, -20.1, 'carpetRed');
  K.box(228.3, Y0 + 0.034, -33.6, 228.42, Y0 + 0.038, -20.1, 'gold'); K.box(229.78, Y0 + 0.034, -33.6, 229.9, Y0 + 0.038, -20.1, 'gold');
  K.box(229.9, Y0 + 0.026, -31.2, 240.6, Y0 + 0.034, -29.0, 'carpetRed');
  K.box(229.9, Y0 + 0.034, -31.2, 240.6, Y0 + 0.038, -31.08, 'gold'); K.box(229.9, Y0 + 0.034, -29.12, 240.6, Y0 + 0.038, -29.0, 'gold');
  // chandeliers with warm pools of light
  for (const [x, z] of [[229.0, -23.5], [236.5, -30.1], [225.0, -27.5]]) chandelier(K, x, z);
  // grand long banquet table with candelabras, along the east long room
  { const tx = 237.6, z0 = -33.3, z1 = -26.6;
    K.box(tx - 0.75, Y0 + 0.74, z0, tx + 0.75, Y0 + 0.82, z1, 'walnut'); K.box(tx - 0.78, Y0 + 0.82, z0 - 0.03, tx + 0.78, Y0 + 0.84, z1 + 0.03, 'white');
    for (const z of [z0 + 0.4, z1 - 0.4]) for (const dx of [-0.55, 0.55]) K.box(tx + dx - 0.06, Y0, z - 0.06, tx + dx + 0.06, Y0 + 0.74, z + 0.06, 'woodDark');
    for (const z of [z0 + 1.6, z1 - 1.6]) candelabra(K, tx, z);
    for (let z = z0 + 0.6; z < z1 - 0.4; z += 0.75) for (const dx of [-0.45, 0.45]) { K.cyl(0.13, 0.11, 0.015, tx + dx, Y0 + 0.85, z, 'white', 14); K.cyl(0.05, 0.04, 0.1, tx + dx * 0.4, Y0 + 0.89, z, 'crystal', 8); }
    for (let z = z0 + 0.6; z < z1 - 0.4; z += 0.75) for (const s of [-1, 1]) { const cx = tx + s * 1.15; K.box(cx - 0.22, Y0 + 0.44, z - 0.22, cx + 0.22, Y0 + 0.52, z + 0.22, 'velvetRed'); K.box(cx + s * 0.18 - 0.04, Y0 + 0.52, z - 0.22, cx + s * 0.18 + 0.04, Y0 + 1.15, z + 0.22, 'velvetRed'); for (const dz of [-0.18, 0.18]) K.box(cx - 0.03, Y0, z + dz - 0.03, cx + 0.03, Y0 + 0.44, z + dz + 0.03, 'woodDark'); }
    K.solid(tx - 0.8, z0, tx + 0.8, z1, 0.85);
  }
  // framed oil portraits on the walls, and velvet drapes at the front windows
  for (const [x, z, ry] of [[X0 + 0.08, -23.2, Math.PI / 2], [X0 + 0.08, -30.5, Math.PI / 2], [233.5, Z0 + 0.08, 0], [240.0, -34.9, Math.PI]]) portrait(K, x, z, ry);
  for (const x of [223.5, 235, 239]) { for (const s of [-1, 1]) K.box(x + s * 0.95 - 0.2, 0.6, Z1 - 0.2, x + s * 0.95 + 0.2, 3.7, Z1 - 0.06, 'velvetRed'); K.box(x - 1.25, 3.55, Z1 - 0.26, x + 1.25, 3.85, Z1 - 0.05, 'velvetRed'); K.box(x - 1.3, 3.85, Z1 - 0.28, x + 1.3, 3.95, Z1 - 0.04, 'gold'); }
  // household staff in livery
  figure(K, 230.9, -22.4, -Math.PI / 2 - 0.4, { coat: 0x14141a, trim: 'brass', hair: 0xbfbfbf });
  figure(K, 231.0, -32.4, 0.3, { coat: 0x23232c, apron: 0xe8e4da, hair: 0x6a5a4a, cap: 0xf2f0ea });
  figure(K, 233.8, -14.4, Math.PI, { coat: 0x4a3b26, legs: 0x3a3022, trim: 'bronze', hat: 0x5a4630 });
  K.staff.push({ id: 'butler', name: 'Mr. Aldous Crane', role: 'Head Butler of the estate', x: 230.9, z: -22.4, r: 2.0, room: 'home',
    lines: ['Welcome home, sir. The long rooms are lit, the fires are laid, and dinner can be served whenever you wish.', 'The post is on the silver tray in the hall, and two callers left cards this afternoon.'] });
  K.staff.push({ id: 'housekeeper', name: 'Mrs. Hester Poole', role: 'Housekeeper', x: 231.0, z: -32.4, r: 2.0, room: 'home',
    lines: ['The banquet table is laid for twelve, sir, and the portraits have all been dusted this morning.', 'Every room in the house is in order. If you have guests coming, I shall see the beds aired and the lamps trimmed.'] });
  K.staff.push({ id: 'groundskeeper', name: 'Old Willem', role: 'Groundskeeper', x: 233.8, z: -14.4, r: 2.2, room: null,
    lines: ['The drive is raked fresh, sir, and the cypress are clipped square. Guests always remember the drive.', 'The fountain is running clear, and the gate lanterns will be lit at dusk.'] });
}
function chandelier(K, x, z) {
  K.cyl(0.02, 0.02, 0.7, x, CEIL - 0.5, z, 'brass', 6); K.cyl(0.12, 0.18, 0.25, x, CEIL - 0.95, z, 'brass', 10);
  K.add(new THREE.TorusGeometry(0.55, 0.035, 6, 24).rotateX(Math.PI / 2).translate(x, CEIL - 1.1, z), 'brass');
  for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2, px = x + Math.cos(t) * 0.55, pz = z + Math.sin(t) * 0.55; K.cyl(0.025, 0.025, 0.14, px, CEIL - 1.0, pz, 'paper', 6); K.sph(0.035, px, CEIL - 0.9, pz, 'lampGlow');
    for (let k = 0; k < 3; k++) K.sph(0.035, x + Math.cos(t + 0.39) * (0.2 + k * 0.12), CEIL - 1.15 - k * 0.08, z + Math.sin(t + 0.39) * (0.2 + k * 0.12), 'crystal'); }
  for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2; K.sph(0.04, x + Math.cos(t) * 0.5, CEIL - 1.22, z + Math.sin(t) * 0.5, 'crystal'); }
  K.sph(0.09, x, CEIL - 1.35, z, 'crystal');
  K.light(x, CEIL - 1.2, z, 0xffe2b8, 18, 11);
}
function candelabra(K, x, z) {
  K.cyl(0.1, 0.13, 0.04, x, Y0 + 0.86, z, 'silver', 12); K.cyl(0.02, 0.03, 0.42, x, Y0 + 1.08, z, 'silver', 8);
  for (const s of [-1, 1]) { K.box(x + (s < 0 ? -0.24 : 0), Y0 + 1.2, z - 0.015, x + (s > 0 ? 0.24 : 0), Y0 + 1.23, z + 0.015, 'silver'); K.cyl(0.018, 0.018, 0.16, x + s * 0.24, Y0 + 1.31, z, 'paper', 6); K.sph(0.025, x + s * 0.24, Y0 + 1.41, z, 'lampGlow'); }
  K.cyl(0.018, 0.018, 0.16, x, Y0 + 1.37, z, 'paper', 6); K.sph(0.025, x, Y0 + 1.47, z, 'lampGlow');
}
function portrait(K, x, z, ry) {
  const g = new THREE.Group();
  const fr = new THREE.Mesh(bx(-0.55, -0.7, 0, 0.55, 0.7, 0.06), K.mat('gold')); g.add(fr);
  const t = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#2a2118'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2b24'; c.beginPath(); c.ellipse(w / 2, h * 0.42, 26, 32, 0, 0, 7); c.fill(); c.fillStyle = '#c9a07e'; c.beginPath(); c.ellipse(w / 2, h * 0.4, 20, 26, 0, 0, 7); c.fill(); c.fillStyle = '#20202a'; c.fillRect(w * 0.22, h * 0.62, w * 0.56, h * 0.36); c.fillStyle = '#d8d0c0'; c.fillRect(w * 0.44, h * 0.62, w * 0.12, h * 0.2); });
  const m = K.own_(new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  const cv = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.2), m); cv.position.z = 0.065; g.add(cv);
  g.position.set(x, 2.45, z); g.rotation.y = ry; K.group.add(g);
}

const BUILD = { room, flat, townhouse, canal, estate };

// ------------------------------------------------------------------ swap
function dispose(G) {
  const g = G._homeTierGroup; if (!g) return;
  G.scene.remove(g);
  g.traverse((o) => { if (o.isMesh || o.isPoints) { o.geometry?.dispose?.(); const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m?.userData?.homeTier) { m.map?.dispose?.(); m.dispose(); } } if (o.isLight) o.dispose?.(); });
  for (const c of G._homeTierCols || []) c.on = false;
  G._homeTierCols = []; G._homeTierGroup = null;
  for (const n of G._homeTierNpcs || []) { try { G.cast?.remove?.(n); } catch {} }
  G._homeTierNpcs = [];
  const D = G.director; if (D?.spots) D.spots = D.spots.filter((s) => !s.homeTier);
}
export function currentTier(G) { return G.career?.s?.home?.tier || 'canal'; }
export function refreshHomeTier(G, tier) {
  if (!G?.scene || !G.M || !G.career?.s) return null;
  const t = tier || currentTier(G);
  if (G._homeTierGroup && G._homeTierBuilt === t) return G._homeTierGroup;
  dispose(G);
  const K = new Kit(G); K.group.userData.tier = t;
  try { (BUILD[t] || canal)(K); } catch (e) { console.warn('home tier', t, e); }
  K.finish();
  G.scene.add(K.group); G._homeTierGroup = K.group; G._homeTierCols = K.cols; G._homeTierBuilt = t;
  const D = G.director;
  G._homeTierStaff = K.staff;
  G._homeTierNpcs = [];
  const figs = K.figLooks || [];
  for (let i = 0; i < K.staff.length; i++) {
    const st = K.staff[i];
    const fg = figs.find((f) => Math.hypot(f.x - st.x, f.z - st.z) < 0.5) || figs[i];
    if (G.cast?.spawn) {
      const n = G.cast.spawn({
        id: 'home:staff:' + st.id,
        name: st.name,
        title: st.role,
        role: 'public',
        seed: fg?.seed ?? (5100 + i * 37),
        look: fg?.look || null,
        tie: fg?.tie ?? 0x18181f,
        party: 'IND',
        x: st.x,
        y: Y0,
        z: st.z
      });
      if (n) {
        const goal = { type: 'spot', key: 'home:staff:' + st.id, x: st.x, y: Y0, z: st.z, yaw: fg?.ry ?? 0 };
        n.homeGoal = goal; n.dryGoal = goal; n.wetGoal = goal;
        try { n.placeAt?.(goal); } catch {}
        n.doing = st.role.toLowerCase();
        if (st.lines?.length) {
          n.p = n.p || { name: st.name, role: st.role, kind: 'public' };
          n.p.lines = { ...(n.p.lines || {}), bio: st.lines[0], homeStaff: st.lines };
        }
        G._homeTierNpcs.push(n);
      }
    } else if (D?.spots) {
      D.spots.push({ kind: 'homegood', id: 'staff:' + st.id, x: st.x, y: Y0 + 1, z: st.z, r: st.r, room: st.room, label: 'Speak with ' + st.name + ', ' + st.role.toLowerCase(), homeTier: true });
    }
  }
  return K.group;
}
// talking to the household staff (and the landlady), through the household goods prompt
export function staffTalk(G, sp) {
  const id = String(sp.id || '').slice(6), s = (G._homeTierStaff || []).find((q) => q.id === id); if (!s) return null;
  const k = (G._homeTierTalkN = (G._homeTierTalkN || 0) + 1);
  return G.ui.say({ name: s.name, role: s.role, line: s.lines[k % s.lines.length], choices: [{ t: 'Thank you.' }] }).then(() => G.ui.endTalk());
}
