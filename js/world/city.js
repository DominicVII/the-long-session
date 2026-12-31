// The capital around the Capitol, the road out, and Esopus.
import * as THREE from 'three';
import { furnishCannon, furnishResidence } from './furnish.js';
import { buildCannonFloor } from './cannonwing.js';
import { G, signTexture, partyFlagTexture } from './furniture.js';
import { girandole } from './palace.js';
import { weather } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lastName } from '../util.js';
import { buildTown } from './townkit.js';
import { buildCollege, collegeClear } from './college.js';
import { buildNavalCampus, navalClear } from './navalcampus.js';
import { buildFort, fortClear, FORT } from './fortsteadfast.js';
import { buildNavyYard, navyYardClear, NAVY_YARD } from './navyyard.js';
import { buildAirfield, buildNavalCombatDock } from './aircraft.js';   // MARS: airfield & naval combat dock
import { registerBaseInteriorSpots } from './base_interiors.js';   // VENUS-INTERIORS
import { buildUnHq, unHqClear, UN_HQ } from './unhq.js';
import { carMesh, carFar } from '../vehicle.js';
import { buildMotorworks } from './motorworks.js';

export const CANAL = { x0: 196, x1: 212, water: -1.7 };
export const ESOPUS = { x0: 880, x1: 1110, river0: 1080, river1: 1112 };
// is this point in open water? Only the canal and the river hold water; rooms and pits below ground do not
export const inWater = (p) => (p.x > CANAL.x0 - 0.2 && p.x < CANAL.x1 + 0.2) || (p.x > ESOPUS.river0 - 0.2 && p.x < ESOPUS.river1 + 0.2);

export function buildCity(B, M, seed = null) {
  const P = B.phys, r = rng(1813);
  const out = { lamps: [], trees: [], flags: [], traffic: [], parking: [], peds: [], houses: [], blocks: [] };
  const road = (x0, z0, x1, z1, mat = 'asphalt') => B.box(x0, -0.3, z0, x1, 0.02, z1, mat, { tag: 'road', cast: false });
  const walk = (x0, z0, x1, z1, mat = 'concrete') => B.box(x0, -0.3, z0, x1, 0.15, z1, mat, { tag: 'walk', cast: false });
  // painted lines: cut into short pieces (a single kilometre-long sliver of a box gets its depth wrong and shows through
  // the wharf), merged back into one mesh
  const line = (x0, z0, x1, z1, col = 'white') => {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const nx = Math.ceil((x1 - x0) / 30), nz = Math.ceil((z1 - z0) / 30), parts = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a0 = x0 + (x1 - x0) * i / nx, a1 = x0 + (x1 - x0) * (i + 1) / nx, b0 = z0 + (z1 - z0) * j / nz, b1 = z0 + (z1 - z0) * (j + 1) / nz;
      parts.push(new THREE.BoxGeometry(a1 - a0, 0.006, b1 - b0).translate((a0 + a1) / 2, 0.023, (b0 + b1) / 2));
    }
    B.addGeo(parts.length > 1 ? mergeGeometries(parts, false) : parts[0], col, false);
  };
  const lamp = (x, z, y = 0) => {
    B.instance('lampPost', G.lampPost, 'iron', x, y, z, 0); B.instance('lampHead', G.lampHead, 'lampGlow', x, y, z, 0, 1, 1, 1, false);
    P.addCyl(x, z, 0.16, y, y + 4, 'post'); out.lamps.push({ x, y: y + 3.7, z }); B.light(x, y + 3.6, z, 0xffcf8a, 18, 16, 'street');
  };
  // a cast-iron quay railing along z at x: square posts with ball finials, a moulded top rail, a foot rail, and between
  // them close bars (drawn as a cut-out sheet so a kilometre of it costs two triangles a panel). Solid to walk into.
  const barsMat = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.clearRect(0, 0, 64, 64); x.fillStyle = '#fff'; x.fillRect(26, 0, 12, 64);              // one bar per tile
    x.beginPath(); x.arc(32, 8, 9, 0, Math.PI * 2); x.fill();                               // a collar near the top
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0x1b1d1f, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.55, roughness: 0.5 });
  })();
  const railing = (x, za, zb, y = 0.15) => {
    if (zb - za < 0.5) return;
    P.addBox(x - 0.08, y, za, x + 0.08, y + 1.1, zb, 'rail');
    B.box(x - 0.045, y + 1.0, za, x + 0.045, y + 1.07, zb, 'iron', { collide: false, cast: false });
    B.box(x - 0.06, y + 1.07, za, x + 0.06, y + 1.1, zb, 'iron', { collide: false, cast: false });
    B.box(x - 0.035, y + 0.12, za, x + 0.035, y + 0.17, zb, 'iron', { collide: false, cast: false });
    for (let z = za; z <= zb + 0.01; z += 2.4) {
      B.instance('qrail:post', () => new THREE.BoxGeometry(0.1, 1.12, 0.1).translate(0, 0.56, 0), 'iron', x, y, z, 0, 1, 1, 1, false);
      B.instance('qrail:ball', () => new THREE.SphereGeometry(0.065, 10, 8).translate(0, 1.18, 0), 'iron', x, y, z, 0, 1, 1, 1, false);
    }
    const L = zb - za, g = new THREE.PlaneGeometry(L, 0.83); g.rotateY(Math.PI / 2); g.translate(x, y + 0.585, (za + zb) / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 0.13);
    const m = new THREE.Mesh(g, barsMat); m.userData.zone = 'out'; m.castShadow = false; B.extra.push(m);
  };
  // the quay's edge: a coping course of big dressed stones, iron bollards for the boats, and the dark tide line on the wall
  const coping = (x, za, zb, dir) => {
    // dir points inland from the water's edge at x; the stones overhang the wall by a hand's breadth
    B.box(Math.min(x - dir * 0.12, x + dir * 0.6), 0.15, za, Math.max(x - dir * 0.12, x + dir * 0.6), 0.25, zb, 'ashlar', { collide: false });
    B.box(Math.min(x - dir * 0.13, x), -1.75, za, Math.max(x - dir * 0.13, x), -1.15, zb, 'woodDark', { collide: false, cast: false });   // the tide line
  };
  const tree = (x, z, s = 1, y = 0) => { out.trees.push({ x, y, z, s }); P.addCyl(x, z, 0.28 * s, y, y + 3, 'tree'); };
  // a proper shopfront: stall riser, display windows with mullions, a recessed door, a fascia for the sign, an awning,
  // upper storeys with sills and lintels, pilasters and a cornice. `front` is the face's z (or x when ax is 'x'); `side`
  // is which way the building lies from that face (-1 behind it on the low side, +1 on the high side)
  const stripe = (a2, b2) => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b2 : a2; x.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const AWN = [['#7a1f22', '#efe6d2'], ['#1f4a3a', '#efe6d2'], ['#26405f', '#efe6d2'], ['#6a4a1c', '#f1d99a'], ['#4a2a52', '#efe6d2'], ['#2f5a5f', '#f3ead6']];
  const awnMats = AWN.map(([a2, b2]) => new THREE.MeshStandardMaterial({ map: stripe(a2, b2), roughness: 0.9, side: THREE.DoubleSide }));
  let awnI = 0; const awnBucket = [];
  const facade = (x0, x1, side, h, front, ai, door = true, ax = 'z', opt = {}) => {
    const out2 = side < 0 ? 1 : -1, D = (d0, d1) => [front + out2 * d0, front + out2 * d1].sort((a2, b2) => a2 - b2);
    const bx2 = (xa, xb, ya, yb, d0, d1, m) => { const [da, db] = D(d0, d1); if (ax === 'z') B.box(xa, ya, da, xb, yb, db, m, { collide: false, cast: false }); else B.box(da, ya, xa, db, yb, xb, m, { collide: false, cast: false }); };
    const w = x1 - x0, mid = (x0 + x1) / 2, stone = opt.stone || 'ashlar', y0 = opt.y0 ?? 0.15;
    bx2(x0, x0 + 0.45, y0, h, 0, 0.22, stone); bx2(x1 - 0.45, x1, y0, h, 0, 0.22, stone);                                  // pilasters
    const span = (a, b, f) => { if (opt.open) { if (mid - 0.85 > a) f(a, mid - 0.85); if (b > mid + 0.85) f(mid + 0.85, b); } else f(a, b); };
    span(x0 + 0.45, x1 - 0.45, (a, b) => bx2(a, b, y0, 0.8, 0, 0.12, 'woodDark'));                                         // stall riser
    span(x0 + 0.45, x1 - 0.45, (a, b) => bx2(a, b, 0.8, 3.0, 0.02, 0.05, 'window'));                                         // display glass
    for (let x = x0 + 0.45; x <= x1 - 0.44; x += Math.max(1.4, (w - 0.9) / Math.max(1, Math.round((w - 0.9) / 1.7)))) { if (!(opt.open && Math.abs(x - mid) < 0.85)) bx2(x - 0.05, x + 0.05, 0.8, 3.0, 0, 0.1, 'woodDark'); }
    span(x0 + 0.45, x1 - 0.45, (a, b) => bx2(a, b, 2.35, 2.45, 0, 0.1, 'woodDark')); span(x0 + 0.45, x1 - 0.45, (a, b) => bx2(a, b, 0.8, 0.88, 0, 0.16, 'woodDark'));  // transom and sill
    if (opt.open) { bx2(mid - 0.95, mid - 0.8, y0, 3.0, 0, 0.14, 'woodDark'); bx2(mid + 0.8, mid + 0.95, y0, 3.0, 0, 0.14, 'woodDark'); }   // an open doorway: jambs only
    else if (door) { bx2(mid - 0.75, mid + 0.75, y0, 2.9, -0.02, 0.06, 'woodDark'); bx2(mid - 0.55, mid + 0.55, 1.4, 2.6, 0.06, 0.08, 'window'); }
    bx2(x0 + 0.2, x1 - 0.2, 3.0, 4.6, 0, 0.2, 'woodDark'); bx2(x0, x1, 4.6, 4.82, 0, 0.38, stone);                       // fascia and cornice
    if (!opt.noUpper) for (let y = 5.5; y + 1.6 < h - 0.5; y += 3.0) for (let x = x0 + 1.6; x < x1 - 1.2; x += 2.6) { bx2(x - 0.6, x + 0.6, y, y + 1.6, 0.01, 0.04, 'window'); bx2(x - 0.72, x + 0.72, y - 0.12, y, 0, 0.18, stone); bx2(x - 0.72, x + 0.72, y + 1.6, y + 1.78, 0, 0.12, stone); }
    if (!opt.noTop) bx2(x0 - 0.1, x1 + 0.1, h - 0.55, h, 0, 0.45, stone);                                                  // top cornice
    // the awning, sloping out over the pavement, with a valance
    const mat = awnMats[ai % awnMats.length], place = (m2, along, y, d) => { if (ax === 'z') { m2.position.set(along, y, front + out2 * d); if (side > 0) m2.rotation.y = Math.PI; } else { m2.position.set(front + out2 * d, y, along); m2.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; }
      m2.updateMatrix(); const g = m2.geometry.clone().applyMatrix4(m2.matrix); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * Math.max(1, Math.round(w / 1.4))); (awnBucket[ai % awnMats.length] ||= []).push(g); };
    const ag = new THREE.PlaneGeometry(w - 0.6, 2.0); ag.rotateX(-Math.PI / 2 + 0.33); place(new THREE.Mesh(ag, mat), mid, 2.75, 0.95);
    const vm = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, 0.28), mat); place(vm, mid, 2.28, 1.88);
  };

  // ---------------- ground layers ----------------
  // the ground west of the canal, with the Capitol's footprint cut out (its House pit and the Engine sit below grade)
  {
    const holes = [[-51, -27, 35, 27], [-39.2, -57.2, 25.2, -26], [-41.2, 26, 29.2, 63.2]];
    const xs = [...new Set([-300, CANAL.x0 - 4, ...holes.flatMap(h => [h[0], h[2]])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const xa = xs[i], xb = xs[i + 1], xm = (xa + xb) / 2;
      const cover = holes.filter(h => xm > h[0] && xm < h[2]).map(h => [h[1], h[3]]).sort((a, b) => a[0] - b[0]);
      let z = -300;
      for (const [z0, z1] of cover) { if (z0 > z) B.box(xa, -1, z, xb, 0, z0, 'grass', { tag: 'ground', cast: false }); z = Math.max(z, z1); }
      if (z < 300) B.box(xa, -1, z, xb, 0, 300, 'grass', { tag: 'ground', cast: false });
    }
  }
  B.box(CANAL.x1 + 4, -1, -300, 330, 0, -7.6, 'grass', { tag: 'ground', cast: false }); B.box(CANAL.x1 + 4, -1, 7.6, 330, 0, 300, 'grass', { tag: 'ground', cast: false }); B.box(CANAL.x1 + 4, -1, -7.6, 330, -0.31, 7.6, 'grass', { tag: 'ground', cast: false, visible: false });
  B.box(330, -1, -300, 880, 0, -7.6, 'field', { tag: 'ground', cast: false }); B.box(330, -1, 7.6, 880, 0, 300, 'field', { tag: 'ground', cast: false }); B.box(330, -1, -7.6, 880, -0.31, 7.6, 'field', { tag: 'ground', cast: false, visible: false });
  B.box(880, -1, -300, ESOPUS.river0, 0, 300, 'grass', { tag: 'ground', cast: false });
  B.box(ESOPUS.river1, -1, -300, 1400, 0, -7.6, 'field', { tag: 'ground', cast: false }); B.box(ESOPUS.river1, -1, 7.6, 1400, 0, 300, 'field', { tag: 'ground', cast: false }); B.box(ESOPUS.river1, -1, -7.6, 1400, -0.31, 7.6, 'field', { tag: 'ground', cast: false, visible: false }); B.box(1240, -1, -7.6, 1400, 0, 7.6, 'field', { tag: 'ground', cast: false });
  // the horizon: four big fields around the playable rectangle (x -300..1400, z -300..300)
  for (const [x0, z0, x1, z1] of [[-4000, -4000, ESOPUS.river0, -300], [ESOPUS.river1, -4000, 5000, -300], [-4000, 300, ESOPUS.river0, 4000], [ESOPUS.river1, 300, 5000, 4000], [-4000, -300, -300, 300], [1400, -300, 5000, 300]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, -0.02, (z0 + z1) / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 12, uv.getY(i) * (z1 - z0) / 12);
    const m = new THREE.Mesh(g, M.field); m.receiveShadow = true; B.extra.push(m);
  }

  // ---------------- the Capitol grounds ----------------
  walk(51.6, -42, 132, 42, 'pavers');
  walk(-62, -72, 46, -60, 'pavers'); walk(-62, 70, 46, 82, 'pavers'); walk(-66, -72, -54, 82, 'pavers'); walk(34, -72, 46, -16, 'pavers'); walk(34, 16, 46, 82, 'pavers');
  // reflecting pool
  B.box(74, 0.15, -9, 116, 0.6, -8.4, 'ashlar'); B.box(74, 0.15, 8.4, 116, 0.6, 9, 'ashlar'); B.box(74, 0.15, -9, 74.6, 0.6, 9, 'ashlar'); B.box(115.4, 0.15, -9, 116, 0.6, 9, 'ashlar');
  { const g = new THREE.PlaneGeometry(40.8, 16.8); g.rotateX(-Math.PI / 2); g.translate(95, 0.42, 0); B.addGeo(g, 'water', false); P.addBox(74.6, -0.4, -8.4, 115.4, 0.3, 8.4, 'water'); }
  out.pool = { x0: 74.6, x1: 115.4, z0: -8.4, z1: 8.4, y: 0.42 };
  for (let x = 58; x <= 128; x += 10) { lamp(x, -38); lamp(x, 38); }
  for (let x = 56; x <= 130; x += 12) { tree(x, -48, 1.1); tree(x, 48, 1.1); }
  for (let z = -60; z <= 60; z += 12) { tree(-80, z, 1.2); tree(150, z, 1.0); }
  for (let x = -60; x <= 30; x += 12) { tree(x, -90, 1.15); tree(x, 96, 1.15); }
  for (let x = 62; x <= 124; x += 12) { for (const z of [-30, 30]) { B.instance('bench', G.bench, 'woodDark', x, 0.15, z, z < 0 ? 0 : Math.PI); P.addBox(x - 1, 0.15, z - 0.3, x + 1, 1, z + 0.3, 'bench'); } }
  // ---- the gardens: hedged parterres beside the pool, a fountain at its head, urns and sentry boxes at the steps,
  // clipped yews along the side walks, and on the west lawn an obelisk to the First Congress inside a gravel ring
  {
    const bloomG = new THREE.IcosahedronGeometry(0.13, 0); bloomG.scale(1, 0.7, 1);
    const blooms = { bloomRed: [], bloomGold: [], bloomWhite: [], bloomBlue: [] };
    const rG = rng ? rng('gardens') : Math.random;
    const bed = (x0, z0, x1, z1, cols) => {   // a box hedge round a bed of soil, planted in bands
      const h = 0.55, t = 0.35;
      B.box(x0, 0.15, z0, x1, h, z0 + t, 'hedge'); B.box(x0, 0.15, z1 - t, x1, h, z1, 'hedge'); B.box(x0, 0.15, z0, x0 + t, h, z1, 'hedge'); B.box(x1 - t, 0.15, z0, x1, h, z1, 'hedge');
      B.box(x0 + t, 0.15, z0 + t, x1 - t, 0.22, z1 - t, 'soil', { cast: false }); B.box(x0 + t + 0.12, 0.22, z0 + t + 0.12, x1 - t - 0.12, 0.34, z1 - t - 0.12, 'hedge', { cast: false });   // the planting: foliage, with the flowers standing out of it P.addBox(x0, 0, z0, x1, 0.6, z1, 'hedge');
      const n = Math.round((z1 - z0 - 2 * t) / 0.55);
      for (let i = 0; i < n; i++) { const z = z0 + t + 0.3 + i * 0.55, col = cols[Math.floor(i / 2) % cols.length];
        for (let x = x0 + t + 0.3; x < x1 - t - 0.2; x += 0.5) { const g = bloomG.clone(); g.rotateY(rG() * 6); if (rG() < 0.3) continue; g.translate(x + (rG() - 0.5) * 0.2, 0.38 + rG() * 0.07, z + (rG() - 0.5) * 0.16); blooms[col].push(g); } }
    };
    const urn = (x, z, y = 0.15) => {   // a stone urn on a pedestal, planted with a little box ball
      B.box(x - 0.42, y, z - 0.42, x + 0.42, y + 1.0, z + 0.42, 'ashlar'); B.box(x - 0.5, y + 1.0, z - 0.5, x + 0.5, y + 1.1, z + 0.5, 'ashlar');
      const u = new THREE.LatheGeometry([[0.12, 0], [0.22, 0.05], [0.14, 0.18], [0.2, 0.3], [0.38, 0.6], [0.42, 0.7], [0.36, 0.72]].map(([a, b]) => new THREE.Vector2(a, b)), 16); u.translate(x, y + 1.1, z); B.addGeo(u, 'ashlarIn');
      const ball = new THREE.IcosahedronGeometry(0.34, 1); ball.translate(x, y + 1.95, z); B.addGeo(ball, 'hedge'); P.addBox(x - 0.5, 0, z - 0.5, x + 0.5, y + 1.5, z + 0.5, 'urn');
    };
    // the parterres, two each side of the pool
    for (const sd of [-1, 1]) for (const [xa, xb] of [[78, 93], [97, 112]]) bed(xa, sd < 0 ? -25.5 : 13.5, xb, sd < 0 ? -13.5 : 25.5, sd < 0 ? ['bloomRed', 'bloomWhite', 'bloomGold'] : ['bloomBlue', 'bloomWhite', 'bloomRed']);
    for (const sd of [-1, 1]) for (const x of [78, 93, 97, 112]) urn(x + (x === 78 || x === 97 ? -0.9 : 0.9), sd * 19.5);
    // the fountain at the pool's head: a round basin, a tiered column, a bowl and a jet
    { const FX = 123, FZ = 0, R = 3.6;
      const ring = new THREE.TorusGeometry(R, 0.32, 8, 40); ring.rotateX(Math.PI / 2); ring.translate(FX, 0.62, FZ); B.addGeo(ring, 'ashlar');
      const wall = new THREE.CylinderGeometry(R, R, 0.5, 40, 1, true); wall.translate(FX, 0.4, FZ); B.addGeo(wall, 'ashlar');
      const wat = new THREE.CircleGeometry(R - 0.1, 40); wat.rotateX(-Math.PI / 2); wat.translate(FX, 0.52, FZ); B.addGeo(wat, 'water', false);
      const col = new THREE.LatheGeometry([[0.7, 0], [0.7, 0.3], [0.45, 0.45], [0.32, 1.4], [0.5, 1.55], [1.5, 1.75], [1.55, 1.9], [0.3, 1.95], [0.22, 2.6], [0.6, 2.75], [0.65, 2.85], [0.12, 2.9], [0.08, 3.3]].map(([a, b]) => new THREE.Vector2(a, b)), 24); col.translate(FX, 0.3, FZ); B.addGeo(col, 'ashlarIn');
      const sheet = new THREE.CylinderGeometry(1.52, 1.62, 0.05, 32, 1, true); sheet.translate(FX, 2.15, FZ); B.addGeo(sheet, 'water', false);
      P.addCyl(FX, FZ, R + 0.3, 0, 0.9, 'fountain'); out.fountain = { x: FX, z: FZ, y: 3.6 }; }
    // urns and sentry boxes at the foot of the steps
    for (const sd of [-1, 1]) { urn(53.2, sd * 17.6);
      const sx = 54.2, sz = sd * 20.6; B.box(sx - 0.7, 0.15, sz - 0.7, sx + 0.7, 2.5, sz + 0.7, 'paint'); B.box(sx - 0.85, 2.5, sz - 0.85, sx + 0.85, 2.7, sz + 0.85, 'roofSlate');
      const cap = new THREE.ConeGeometry(0.75, 0.6, 4); cap.rotateY(Math.PI / 4); cap.translate(sx, 3.0, sz); B.addGeo(cap, 'roofSlate');
      B.box(sx + 0.69, 0.4, sz - 0.45, sx + 0.72, 2.2, sz + 0.45, 'black', { collide: false }); B.box(sx + 0.72, 1.9, sz - 0.5, sx + 0.75, 2.05, sz + 0.5, 'gold', { collide: false });
      out.sentries = (out.sentries || []).concat([{ x: sx + 1.1, z: sz, yaw: Math.PI / 2 }]); }
    // clipped yews along the side walks, north and south of the wings
    const yew = new THREE.ConeGeometry(0.55, 2.2, 10); yew.translate(0, 1.25, 0); const yewTub = () => yew;
    for (let x = -56; x <= 40; x += 8) for (const z of [69.4, 82.6, -59.4, -72.6]) { B.instance('cap:yew', yewTub, 'hedge', x, 0.15, z); P.addCyl(x, z, 0.5, 0, 2, 'yew'); }
    // long borders under the wings' windows
    bed(-48, 64.2, 26, 66.6, ['bloomWhite', 'bloomRed']); bed(-36, -59.0, 22, -57.6 - 0.9, ['bloomGold', 'bloomWhite']);
    // the west lawn: a gravel ring, an obelisk on a stepped plinth with a bronze plaque, four benches facing it
    { const OX = -104, OZ = 0;
      const gr = new THREE.RingGeometry(7, 9.2, 48); gr.rotateX(-Math.PI / 2); gr.translate(OX, 0.17, OZ); B.addGeo(gr, 'gravel', false);
      walk(-96.8, -1.1, -66, 1.1, 'gravel');
      for (const [i, s] of [[0, 3.6], [1, 2.8], [2, 2.1]].map(([i, s]) => [i, s])) B.box(OX - s / 2, 0.15 + i * 0.35, OZ - s / 2, OX + s / 2, 0.5 + i * 0.35, OZ + s / 2, 'granite');
      const ob = new THREE.CylinderGeometry(0.42, 0.78, 9, 4, 1); ob.rotateY(Math.PI / 4); ob.translate(OX, 1.2 + 4.5, OZ); B.addGeo(ob, 'ashlar');
      const py = new THREE.ConeGeometry(0.42 * Math.SQRT2 * 0.72, 0.8, 4); py.rotateY(Math.PI / 4); py.translate(OX, 1.2 + 9.4, OZ); B.addGeo(py, 'gold');
      B.box(OX + 1.06, 1.3, OZ - 0.55, OX + 1.1, 2.1, OZ + 0.55, 'bronze', { collide: false });
      P.addBox(OX - 1.8, 0, OZ - 1.8, OX + 1.8, 10, OZ + 1.8, 'obelisk');
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, bx = OX + Math.cos(a) * 8.1, bz = OZ + Math.sin(a) * 8.1; B.instance('bench', G.bench, 'woodDark', bx, 0.15, bz, Math.atan2(OX - bx, OZ - bz)); P.addBox(bx - 0.9, 0.15, bz - 0.9, bx + 0.9, 1, bz + 0.9, 'bench'); }
      out.blocks.push({ key: 'obelisk', name: 'The First Congress Obelisk', x: OX + 2, z: OZ });
      B.spot({ kind: 'block', key: 'obelisk', x: OX + 2.4, y: 1.2, z: OZ, r: 2.6, room: 'grounds', label: 'The First Congress Obelisk' }); }
    for (const [k, gs] of Object.entries(blooms)) if (gs.length) B.addGeo(mergeGeometries(gs), k, false);
  }
  // flags: the Crown in the centre, party standards on the steps' foot
  out.flags.push({ x: 66, z: 0, h: 18, w: 5.2, kind: 'nation' });
  out.flags.push({ x: 56, z: -24, h: 12, w: 3.2, kind: 'nation' }, { x: 56, z: 24, h: 12, w: 3.2, kind: 'nation' });
  out.flags.push({ x: -8, z: 62.9, h: 9, w: 3.6, kind: 'nation', y: 16.6, roof: true }, { x: 6, z: -56.9, h: 9, w: 3.6, kind: 'nation', y: 16.6, roof: true });
  for (const f of out.flags) P.addCyl(f.x, f.z, 0.2, f.y || 0, (f.y || 0) + f.h, 'pole');
  // state car and a few parked
  out.carSpawn = { x: 62, y: 0.2, z: 33.2, yaw: 0 };
  out.parking.push({ x: 72, z: 33.2, yaw: 0 }, { x: 82, z: 33.2, yaw: 0 }, { x: 102, z: -33.2, yaw: Math.PI });
  B.room('plaza', 'The East Plaza', 'The Capitol grounds', 46, -60, 140, 60, -1, 30, { indoor: false, reverb: 0.05, surface: 'stone' });
  B.room('grounds', 'The Capitol Grounds', '', -130, -130, 160, 130, -1, 30, { indoor: false, reverb: 0.05, surface: 'grass', pri: -1 });
  B.node('pl', 60, 0.15, 0); B.node('plN', 60, 0.15, -30); B.node('plS', 60, 0.15, 30); B.node('plE', 128, 0.15, 0); B.node('plNE', 120, 0.15, -30); B.node('plSE', 120, 0.15, 30);
  B.node('poolN', 95, 0.15, -14); B.node('poolS', 95, 0.15, 14);
  B.link('st1', 'pl', 'plN', 'poolN', 'plNE', 'plE', 'plSE', 'poolS', 'plS', 'pl'); B.link('st1n', 'plN'); B.link('st1s', 'plS');
  B.node('gNWp', 40, 0.15, -66); B.node('gSWp', 40, 0.15, 76); B.node('gWW', -60, 0.15, 0); B.node('gNWW', -60, 0.15, -66); B.node('gSWW', -60, 0.15, 76);
  B.link('plN', 'gNWp', 'gNWW', 'gWW', 'gSWW', 'gSWp', 'plS');

  // ---------------- ring road and city grid ----------------
  const RX0 = -136, RX1 = 166, RZ0 = -136, RZ1 = 136, RW = 12;
  road(RX0, RZ0, RX1, RZ0 + RW); road(RX0, RZ1 - RW, RX1, RZ1); road(RX0, RZ0, RX0 + RW, RZ1); road(RX1 - RW, RZ0, RX1, RZ1);
  for (const [x0, z0, x1, z1] of [[RX0 + RW, RZ0 + RW, RX1 - RW, RZ0 + RW + 4], [RX0 + RW, RZ1 - RW - 4, RX1 - RW, RZ1 - RW], [RX0 + RW, RZ0 + RW, RX0 + RW + 4, RZ1 - RW], [RX1 - RW - 4, RZ0 + RW, RX1 - RW, RZ1 - RW]]) walk(x0, z0, x1, z1);
  line(RX0 + 6, RZ0 + 5.95, RX1 - 6, RZ0 + 6.05, 'gold'); line(RX0 + 6, RZ1 - 6.05, RX1 - 6, RZ1 - 5.95, 'gold');
  line(RX0 + 5.95, RZ0 + 6, RX0 + 6.05, RZ1 - 6, 'gold'); line(RX1 - 6.05, RZ0 + 6, RX1 - 5.95, RZ1 - 6, 'gold');
  // driveway from the plaza to the ring
  road(132, -6, RX1 - RW, 6); walk(132, -10, RX1 - RW, -6); walk(132, 6, RX1 - RW, 10);
  // avenue east to Esopus
  // the avenue east: Main Street stops at the wharf and picks up again on the east bank; King's Bridge carries it over the Esopus
  road(RX1, -6, 1086, 6); road(1112, -6, 1240, 6); line(RX1, -0.05, CANAL.x0, 0.05, 'gold'); line(CANAL.x1, -0.05, 1086, 0.05, 'gold'); line(1112, -0.05, 1240, 0.05, 'gold');
  walk(RX1, -10, CANAL.x0, -6); walk(RX1, 6, CANAL.x0, 10); walk(CANAL.x1, -10, 330, -6); walk(CANAL.x1, 6, 330, 10);
  // traffic loop (clockwise, keep right) and the avenue
  const ringPath = [[RX0 + 3, RZ1 - 3], [RX0 + 3, RZ0 + 3], [RX1 - 3, RZ0 + 3], [RX1 - 3, RZ1 - 3]];
  out.traffic.push({ loop: true, pts: ringPath.map(([x, z]) => new THREE.Vector3(x, 0.02, z)) });
  out.traffic.push({ loop: true, pts: [[RX1 - 3, 3], [600, 3], [600, -3], [RX1 - 3, -3]].map(([x, z]) => new THREE.Vector3(x, 0.02, z)) });
  // cars parked at the kerb: a body, a cabin and four wheels, in six paints
  const car = () => { const parts = [new THREE.BoxGeometry(4.3, 0.62, 1.74).translate(0, 0.62, 0), new THREE.BoxGeometry(2.3, 0.56, 1.56).translate(-0.2, 1.2, 0)];
    for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) { const w2 = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12); w2.rotateX(Math.PI / 2); w2.translate(x, 0.34, z); parts.push(w2); }
    return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }), false); };
  const paints = ['#2b3a52', '#6b1f22', '#2f4a36', '#d9d2c2', '#1d1f22', '#7a6a4a'];
  paints.forEach((c, i) => { if (!M['carPaint' + i]) M['carPaint' + i] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.45 }); });
  // the same shaped car as the ones on the road (doors, pillars, glass, chrome), turned to lie along x as the old blocks did
  const carGeoFns = paints.map((_, k) => { const f = () => { const g = carMesh(paints[k]).geometry.clone(); g.rotateY(Math.PI / 2); return g; }; f.far = () => carFar(paints[k]).rotateY(Math.PI / 2); return f; });
  const carGeo = (k) => carGeoFns[k];
  if (!M.parkedCarMat) M.parkedCarMat = carMesh(paints[0]).material;
  const parked = (x, z, ry) => { const k = Math.floor(r() * paints.length), c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)); B.instance('parkedCar' + k, carGeo(k), 'parkedCarMat', x, 0.02, z, ry); const hx = 2.15 * c + 0.87 * sn, hz = 0.87 * c + 2.15 * sn; P.addBox(x - hx, 0, z - hz, x + hx, 1.5, z + hz, 'car'); };
  // city blocks outside the ring
  const facades = ['offCream', 'offRed', 'offGrey', 'offBrick'];
  // the four walls of an office block, each with its bays snapped to fit (the wall shader draws the windows from them)
  const officeWalls = (x0, z0, x1, z1, h, mk) => {
    const tile = M[mk]?.userData.uv || 2, P = [], Nn = [], U = [], I = [];
    const face = (ax, ay, bx, by, nx, nz) => {
      const L = Math.hypot(bx - ax, by - ay), k = 3.2 / (L / Math.max(1, Math.round(L / 3.2))), b = P.length / 3;
      // along runs (nz, -nx); start from whichever end that direction begins at
      const tx = nz, tz = -nx, s0 = Math.min(ax * tx + ay * tz, bx * tx + by * tz);
      for (const [x, z, y] of [[ax, ay, 0.15], [bx, by, 0.15], [bx, by, h], [ax, ay, h]]) { P.push(x, y, z); Nn.push(nx, 0, nz); U.push((x * tx + z * tz - s0) * k / tile, y / tile); }
      const flip = (bx - ax) * nz - (by - ay) * nx;   // keep the winding facing out
      if (flip > 0) I.push(b, b + 1, b + 2, b, b + 2, b + 3); else I.push(b, b + 2, b + 1, b, b + 3, b + 2);
    };
    face(x0, z0, x1, z0, 0, -1); face(x0, z1, x1, z1, 0, 1); face(x0, z0, x0, z1, -1, 0); face(x1, z0, x1, z1, 1, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    B.addGeo(g, mk);
  };
  const blockAt = (bx0, bz0, bx1, bz1) => {
    walk(bx0, bz0, bx1, bz1);
    const inset = 3, w = bx1 - bx0 - inset * 2, d = bz1 - bz0 - inset * 2;
    const nx = r() < 0.5 ? 1 : 2, nz = r() < 0.5 ? 1 : 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x0 = bx0 + inset + w * i / nx + 0.4, x1 = bx0 + inset + w * (i + 1) / nx - 0.4, z0 = bz0 + inset + d * j / nz + 0.4, z1 = bz0 + inset + d * (j + 1) / nz - 0.4;
      const h = Math.round((12 + r() * 30) / 3.5) * 3.5, mat = facades[Math.floor(r() * facades.length)];
      B.box(x0, 0.15, z0, x1, h, z1, mat, { tag: 'building', visible: false }); officeWalls(x0, z0, x1, z1, h, mat);
      B.box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.8, z1 + 0.3, 'ashlar', { collide: false });
      // shops at street level on every face that looks onto a street, string courses up the tower
      const st = 'ashlar', o = { stone: st, noUpper: true, noTop: true };
      const shops = (a0, a1, side, front, ax) => { const n = Math.max(1, Math.round((a1 - a0) / 11)), sw = (a1 - a0) / n; for (let k = 0; k < n; k++) facade(a0 + k * sw + 0.2, a0 + (k + 1) * sw - 0.2, side, 5.2, front, awnI++, true, ax, o); };
      if (j === 0) shops(x0, x1, 1, z0, 'z'); if (j === nz - 1) shops(x0, x1, -1, z1, 'z');
      if (i === 0) shops(z0, z1, 1, x0, 'x'); if (i === nx - 1) shops(z0, z1, -1, x1, 'x');
      for (let y = 6.9; y < h - 2; y += 7) B.box(x0 - 0.12, y, z0 - 0.12, x1 + 0.12, y + 0.22, z1 + 0.12, st, { collide: false, cast: false });
      if (r() < 0.4) B.box((x0 + x1) / 2 - 2, h + 0.8, (z0 + z1) / 2 - 2, (x0 + x1) / 2 + 2, h + 3.4, (z0 + z1) / 2 + 2, 'roofSlate', { collide: false });
    }
  };
  const step = 64, half = 26;
  for (let gx = -256; gx <= 320; gx += step) for (let gz = -256; gz <= 256; gz += step) {
    const cx = gx, cz = gz;
    if (cx + half > RX0 - 8 && cx - half < RX1 + 8 && cz + half > RZ0 - 8 && cz - half < RZ1 + 8) continue; // the grounds
    if (cx + half > CANAL.x0 - 6 && cx - half < CANAL.x1 + 6) continue; // canal
    if (Math.abs(cz) < half + 12 && cx > RX1) continue; // the avenue
    if (cx - half - 8 < 252 && cx + half + 2 > 212 && cz - half - 8 < -8 && cz + half + 2 > -52) continue; // the Residence and its garden
    if (cz > 120 && cz < 200 && cx > -70 && cx < 50) continue; // the Cannon building
    if (cx === -192 && cz === 0) { walk(cx - half, cz - half, cx + half, cz + half, 'pavers'); buildAcademy(B, P, out); } else
    blockAt(cx - half, cz - half, cx + half, cz + half);
    road(cx - half - 6, cz - half - 6, cx + half + 6, cz - half);
    road(cx - half - 6, cz - half, cx - half, cz + half + 6);
    // trees in iron grates and lamps along the pavement, dashes down the street, a zebra crossing at the corner, cars at the kerb
    const b0x = cx - half, b0z = cz - half, b1x = cx + half, b1z = cz + half;
    for (let t = 6; t < 2 * half - 4; t += 12) { tree(b0x + t, b0z + 1.4, 0.75); tree(b0x + 1.4, b0z + t + 6, 0.75); B.box(b0x + t - 0.6, 0.15, b0z + 0.8, b0x + t + 0.6, 0.17, b0z + 2, 'iron', { collide: false, cast: false }); }
    lamp(b1x - 1.2, b0z + 1.2); lamp(b0x + 1.2, b1z - 1.2);
    for (let t = b0x + 2; t < b1x - 2; t += 6) line(t, b0z - 3.06, t + 3, b0z - 2.94, 'white');
    for (let t = b0z + 2; t < b1z - 2; t += 6) line(b0x - 3.06, t, b0x - 2.94, t + 3, 'white');
    for (let k = 0; k < 6; k++) line(b0x - 5.6 + k * 0.95 - 0.3, b0z - 5.6, b0x - 5.6 + k * 0.95 + 0.3, b0z - 0.4, 'white');
    if (r() < 0.7) parked(b0x + 8 + r() * 30, b0z - 1.0, 0); if (r() < 0.6) parked(b0x - 1.0, b0z + 8 + r() * 30, Math.PI / 2);
  }

  // ---------------- the canal ----------------
  {
    const { x0, x1, water } = CANAL;
    B.box(x0 - 4, -6, -300, x0, 0.15, 300, 'ashlar', { tag: 'quay' }); B.box(x1, -6, -300, x1 + 4, 0.15, 300, 'ashlar', { tag: 'quay' });
    // carve: the ground boxes overlap; the channel floor and water sit below
    B.box(x0, -6, -300, x1, -4.5, 300, 'concrete', { tag: 'canalbed', cast: false });
    const g = new THREE.PlaneGeometry(x1 - x0, 600, 1, 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, water, 0); B.addGeo(g, 'water', false);
    for (const z of [-120, 0, 120]) { B.box(x0 - 4, -0.4, z - 7, x1 + 4, 0.15, z + 7, 'ashlar', { tag: 'bridge' }); B.box(x0 - 4, -2.2, z - 7, x1 + 4, -0.4, z + 7, 'ashlar', { collide: false }); road(x0 - 4, z - 6, x1 + 4, z + 6); }
    for (const x of [x0 - 0.5, x1 + 0.5]) { for (const [za, zb] of [[-300, -127], [-113, -7], [7, 113], [127, 300]]) railing(x, za, zb); }
    for (const [za, zb] of [[-300, -127], [-113, -7], [7, 113], [127, 300]]) { coping(x0, za, zb, -1); coping(x1, za, zb, 1); }
    for (const z of [-120, 0, 120]) for (const zz of [z - 7.1, z + 7.1]) B.box(x0 - 4, 0.15, zz - 0.1, x1 + 4, 1.0, zz + 0.1, 'ashlar', { tag: 'rail' });
    B.room('canal', 'The Canal', 'Water under the avenue', x0 - 4, -300, x1 + 4, 300, -6, 20, { indoor: false, surface: 'stone' });
  }

  // ---------------- the Residence (home) ----------------
  {
    const X0 = 220, X1 = 242, Z0 = -42, Z1 = -20, Y0 = 0.15;
    B.roomShell(X0, Z0, X1, Z1, Y0, 4.2, 'plaster', { s: [D(229, 1.6, 2.6)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.box(X0 - 0.6, 0.15, Z0 - 0.6, X1 + 0.6, 12, Z0, 'brick');   // (the front, Z1, is built round its doorway below)
    B.box(X0 - 0.6, 0.15, Z0, X0, 12, Z1, 'brick'); B.box(X1, 0.15, Z0, X1 + 0.6, 12, Z1, 'brick');
    B.box(X0 - 0.6, 4.35, Z1, X1 + 0.6, 12, Z1 + 0.6, 'brick', { collide: false });
    B.box(X0 - 0.6, 0.15, Z1, 228.2, 4.35, Z1 + 0.6, 'brick', { collide: false }); B.box(229.8, 0.15, Z1, X1 + 0.6, 4.35, Z1 + 0.6, 'brick', { collide: false });
    // the front door: a stone case and pediment, a fanlight, and the door itself standing open into the hall
    B.box(227.85, 0.15, Z1 + 0.55, 228.2, 3.05, Z1 + 0.78, 'ashlar', { collide: false }); B.box(229.8, 0.15, Z1 + 0.55, 230.15, 3.05, Z1 + 0.78, 'ashlar', { collide: false });
    B.box(227.7, 3.05, Z1 + 0.55, 230.3, 3.3, Z1 + 0.85, 'ashlar', { collide: false }); B.box(227.5, 3.3, Z1 + 0.55, 230.5, 3.42, Z1 + 0.95, 'ashlar', { collide: false });
    B.box(228.2, 2.62, Z1 + 0.28, 229.8, 3.05, Z1 + 0.34, 'window', { collide: false, cast: false });
    B.box(228.2, 2.75, Z1, 229.8, 4.35, Z1 + 0.6, 'brick', { collide: false });
    B.box(228.22, 0.17, Z1 - 1.55, 228.28, 2.58, Z1 - 0.02, 'woodDark', { collide: false });   // the leaf, swung back against the hall wall
    B.box(228.28, 1.2, Z1 - 1.35, 228.33, 1.28, Z1 - 1.27, 'brass', { collide: false, cast: false });
    B.box(X0 - 1, 12, Z0 - 1, X1 + 1, 12.6, Z1 + 1, 'roofSlate', { collide: false });
    for (const x of [223.5, 235, 239]) B.box(x - 0.8, 1.2, Z1 + 0.6, x + 0.8, 3.4, Z1 + 0.66, 'window', { collide: false, cast: false });
    B.stairs('z', -16.4, Z1 + 0.6, 228, 230, 0.15, Y0 + 0.01, 'ashlar', 1);
    B.instance('sofa', G.sofa, 'fabricBlue', 232, Y0, -30, 0); P.addBox(231, Y0, -30.45, 233, Y0 + 0.8, -29.55, 'sofa');
    B.instance('armchair', G.armchair, 'leather', 236, Y0, -27, -Math.PI / 2); P.addCyl(236, -27, 0.5, Y0, Y0 + 0.9, 'chair');
    B.box(230.5, Y0 + 0.42, -28.4, 233.5, Y0 + 0.48, -27.2, 'woodDark', { collide: false });
    B.instance('shelf', G.shelf, 'woodDark', 220.6, Y0, -35.4, Math.PI / 2); B.instance('books', G.books, 'fabricRed', 220.6, Y0, -35.4, Math.PI / 2); P.addBox(220.2, Y0, -36.4, 221.0, Y0 + 2.4, -34.4, 'shelf');
    B.box(238, Y0, -41.6, 241.6, Y0 + 0.9, -39.6, 'white'); B.box(238, Y0 + 0.9, -41.6, 241.6, Y0 + 0.95, -39.6, 'marbleWall', { collide: false });
    B.box(221, Y0, -41.5, 224.5, Y0 + 0.55, -37.5, 'fabricBlue'); B.box(221, Y0, -41.6, 224.6, Y0 + 1.2, -41.3, 'woodDark', { collide: false });
    B.spot({ kind: 'pantry', x: 239.8, y: Y0 + 1, z: -40.2, r: 2.2, room: 'home', label: 'The pantry shelf' });
    // the residence furnished as a home: a rug, a fireplace with a mantel, a dining table, a writing desk by the window,
    // a wardrobe and nightstand by the bed, pictures, a reading lamp, and the flag
    B.box(228.2, Y0, -33, 235.8, Y0 + 0.02, -24.8, 'carpetRed', { collide: false, cast: false });
    B.box(228.8, Y0 + 0.02, -32.4, 235.2, Y0 + 0.025, -25.4, 'carpetGreen', { collide: false, cast: false });
    B.box(241.0, Y0, -31.4, 241.6, 2.6, -28.6, 'ashlar'); B.box(240.96, Y0 + 0.2, -30.5, 241.02, 1.2, -29.5, 'black', { collide: false, cast: false });
    B.box(240.7, 1.5, -31.6, 241.6, 1.62, -28.4, 'woodDark', { collide: false }); B.box(240.6, Y0, -31.5, 241.0, Y0 + 0.12, -28.5, 'marbleWall');
    B.light(240.5, 0.7, -30, 0xff8a3a, 8, 7, 'home');
    for (const z of [-30.9, -29.1]) B.box(240.9, 1.62, z - 0.06, 241.02, 1.95, z + 0.06, 'brass', { collide: false });
    B.instance('table', G.table, 'wood', 225, Y0, -27.5, 0, 1.4, 1, 1.4); P.addBox(224.2, Y0, -28.3, 225.8, Y0 + 0.8, -26.7, 'table');
    for (const [dx, dz, ry] of [[-1.1, 0, Math.PI / 2], [1.1, 0, -Math.PI / 2], [0, -1.1, 0], [0, 1.1, Math.PI]]) B.instance('chair', G.chair, 'leather', 225 + dx, Y0, -27.5 + dz, ry);
    B.instance('desk', G.desk, 'woodDark', 238.8, Y0, -21.4, Math.PI); B.instance('chair', G.chair, 'leather', 238.8, Y0, -22.3, 0); P.addBox(238.2, Y0, -21.8, 239.4, Y0 + 0.8, -21.0, 'desk');
    B.box(238.4, Y0 + 0.8, -21.6, 238.7, Y0 + 0.82, -21.2, 'paper', { collide: false, cast: false }); B.light(239.2, 1.3, -21.4, 0xffd6a0, 4, 5, 'home');
    B.box(226.0, Y0, -41.65, 228.4, 2.3, -40.85, 'walnut'); B.box(225.92, 2.3, -41.7, 228.48, 2.42, -40.78, 'woodDark', { collide: false }); B.box(225.95, Y0, -40.87, 228.45, Y0 + 0.14, -40.8, 'woodDark', { collide: false, cast: false });
    for (const [a, b2] of [[226.1, 227.15], [227.25, 228.3]]) B.box(a, 0.4, -40.86, b2, 2.18, -40.83, 'woodDark', { collide: false, cast: false });
    for (const x of [227.08, 227.32]) B.box(x - 0.02, 1.1, -40.84, x + 0.02, 1.4, -40.79, 'brass', { collide: false, cast: false });
    B.box(224.7, Y0, -41.4, 225.3, Y0 + 0.6, -40.8, 'woodDark'); B.light(225, 0.9, -41.1, 0xffd6a0, 3, 4, 'home');
    // (the frame reaches 0.97 below its origin: at 1.0 its foot was 12 cm into the floorboards; hung at 2.3 it sits above the dado, clear of the dresser and the stove)
    for (const [x, z, ry] of [[231.5, -41.555, 0], [236, -41.555, 0]]) { B.instance('frame', G.frame, 'gold', x, 2.3, z, ry); B.instance('canvas', G.canvas, 'paint', x, 2.3, z - 0.02, ry); }
    B.instance('frame', G.frame, 'gold', 220.445, 2.3, -27.5, Math.PI / 2); B.instance('canvas', G.canvas, 'paint', 220.465, 2.3, -27.5, Math.PI / 2);
    { const g = new THREE.CylinderGeometry(0.03, 0.12, 1.6, 10); g.translate(237.6, Y0 + 0.8, -26); B.addGeo(g, 'brass'); const sh = new THREE.CylinderGeometry(0.14, 0.26, 0.3, 14, 1, true); sh.translate(237.6, Y0 + 1.7, -26); B.addGeo(sh, 'paper'); B.light(237.6, 1.6, -26, 0xffd6a0, 5, 6, 'home'); }
    B.light(225, 3.8, -27.5, 0xffd6a0, 14, 10, 'home'); B.light(223, 3.8, -38, 0xffd6a0, 10, 8, 'home');
    // a television in the sitting room: a walnut console on legs, the glass, the dial and two knobs, facing the sofa
    { const tx = 232, tz = -26.4, ty = Y0;
      for (const dx of [-0.48, 0.48]) for (const dz of [-0.2, 0.2]) B.box(tx + dx - 0.03, ty, tz + dz - 0.03, tx + dx + 0.03, ty + 0.28, tz + dz + 0.03, 'woodDark', { collide: false });
      B.box(tx - 0.58, ty + 0.28, tz - 0.27, tx + 0.58, ty + 1.12, tz + 0.27, 'walnut'); P.addBox(tx - 0.6, ty, tz - 0.3, tx + 0.6, ty + 1.12, tz + 0.3, 'tv');
      B.box(tx - 0.5, ty + 0.4, tz - 0.285, tx + 0.14, ty + 1.0, tz - 0.27, 'black', { collide: false, cast: false });
      B.box(tx - 0.45, ty + 0.45, tz - 0.292, tx + 0.09, ty + 0.95, tz - 0.285, 'glass', { collide: false, cast: false });
      B.box(tx + 0.22, ty + 0.4, tz - 0.285, tx + 0.52, ty + 1.0, tz - 0.27, 'burlap', { collide: false, cast: false });
      for (const y of [0.85, 0.62]) B.box(tx + 0.33, ty + y, tz - 0.3, tx + 0.41, ty + y + 0.08, tz - 0.27, 'brass', { collide: false, cast: false });
      B.spot({ kind: 'tv', x: tx, y: ty + 0.8, z: tz - 1.0, r: 2.2, room: 'home', label: 'Turn on the television' }); }
    B.spot({ kind: 'bed', x: 222.8, y: Y0 + 0.6, z: -39.5, r: 2.2, room: 'home', label: 'Turn in for the night' });
    B.spot({ kind: 'wardrobe', x: 227.6, y: Y0 + 1.0, z: -39.6, r: 1.6, room: 'home', label: 'Your wardrobe and the mirror' });
    B.spot({ kind: 'homedesk', x: 238.8, y: Y0 + 0.9, z: -22.6, r: 1.5, room: 'home', label: 'Sit at your desk' });
    B.light(231, 3.8, -31, 0xffd6a0, 22, 14, 'home');
    // rooms within the house: a bedroom behind a wall and a door, a kitchen with its stove, so it reads as a home
    // and not one hall; panelled to the dado like the rest, with door cases
    { const H = Y0 + 4.2, wall = (x0, z0, x1, z1) => { B.box(x0, Y0, z0, x1, H, z1, 'plaster'); B.box(x0 - 0.03, Y0, z0 - 0.03, x1 + 0.03, Y0 + 1.1, z1 + 0.03, 'panel', { collide: false, cast: false }); B.box(x0 - 0.04, H - 0.25, z0 - 0.04, x1 + 0.04, H, z1 + 0.04, 'white', { collide: false, cast: false }); };
      const doorCase = (ax, at, a0, a1) => { for (const a of [a0, a1]) ax === 'z' ? B.box(a - 0.09, Y0, at - 0.12, a + 0.09, Y0 + 2.4, at + 0.12, 'woodDark', { collide: false }) : B.box(at - 0.12, Y0, a - 0.09, at + 0.12, Y0 + 2.4, a + 0.09, 'woodDark', { collide: false }); ax === 'z' ? B.box(a0 - 0.09, Y0 + 2.3, at - 0.12, a1 + 0.09, Y0 + 2.5, at + 0.12, 'woodDark', { collide: false }) : B.box(at - 0.12, Y0 + 2.3, a0 - 0.09, at + 0.12, Y0 + 2.5, a1 + 0.09, 'woodDark', { collide: false }); B.box(ax === 'z' ? a0 : at - 0.08, Y0 + 2.5, ax === 'z' ? at - 0.08 : a0, ax === 'z' ? a1 : at + 0.08, H, ax === 'z' ? at + 0.08 : a1, 'plaster'); };
      // the bedroom (north-west): a wall along z -34 with its door, and one along x 230
      wall(X0, -34.08, 226, -33.92); wall(227.8, -34.08, 230, -33.92); doorCase('z', -34, 226, 227.8);
      wall(229.92, Z0, 230.08, -34.08);
      // the kitchen (north-east): a wall along x 234 with its door, and one along z -35
      wall(233.92, Z0, 234.08, -38.6); doorCase('x', 234, -38.6, -36.8); wall(233.92, -36.8, 234.08, -35.08); wall(233.92, -35.08, X1, -34.92);
      B.box(234.4, Y0, -41.6, 236.2, Y0 + 0.92, -40.6, 'iron'); B.box(234.3, Y0 + 0.92, -41.7, 236.3, Y0 + 0.97, -40.5, 'black', { collide: false });
      B.light(235.3, Y0 + 1.2, -40.9, 0xff9a4a, 3, 4, 'home');
      B.instance('table', G.table, 'wood', 238.2, Y0, -37.4, 0); for (const dx of [-0.8, 0.8]) B.instance('chair', G.chair, 'woodDark', 238.2 + dx, Y0, -37.4, dx < 0 ? Math.PI / 2 : -Math.PI / 2); P.addBox(237.6, Y0, -37.9, 238.8, Y0 + 0.8, -36.9, 'table');
      B.box(234.3, Y0, -36.2, 236.2, Y0 + 0.9, -35.2, 'woodDark'); B.box(234.25, Y0 + 0.9, -36.25, 236.25, Y0 + 0.95, -35.15, 'marbleWall', { collide: false });
      B.light(238, 3.8, -38.5, 0xffd6a0, 8, 7, 'home');
      // the garden: a hedge round it, a gravel path from the gate to the steps, two trees and a lamp at the gate
      for (const [a, b, c, d] of [[216.5, -50, 247.5, -49.2], [216.5, -50, 217.3, -12], [246.7, -50, 247.5, -12], [216.5, -12.8, 227, -12], [231, -12.8, 247.5, -12]]) { B.box(a, 0, b, c, 1.3, d, 'hedge'); }
      B.box(228, 0.01, -16.4, 230, 0.05, -12, 'pavers', { collide: false, cast: false });
      tree(219.5, -46, 1.0); tree(244.5, -46, 1.0); tree(219.5, -16, 0.8); lamp(232.2, -12.4); }
    try { furnishResidence(B, Y0); } catch (e) { console.warn('furnish home', e); }
    B.room('home', 'Your Residence', 'Canal side', X0, Z0, X1, Z1, 0, 4.5, { reverb: 0.2, surface: 'wood' });
    B.node('homeD', 229, 0.15, -16.6); B.node('home', 229, 0.15, -24); B.link('homeD', 'home');
    out.homeDoor = { x: 229, z: -18 };
  }

  // ---------------- the Cannon House Office Building ----------------
  {
    const X0 = -44, X1 = 24, Z0 = 142, Z1 = 176, H = 24;
    // ground floor shell with entrance on the north side
    B.box(X0, 0.15, Z0, -12, H, Z0 + 0.8, 'facadeGrey'); B.box(-8, 0.15, Z0, X1, H, Z0 + 0.8, 'facadeGrey'); B.box(-12, 4.4, Z0, -8, H, Z0 + 0.8, 'facadeGrey');
    B.box(X0, 0.15, Z1 - 0.8, X1, H, Z1, 'facadeGrey'); B.box(X0, 0.15, Z0, X0 + 0.8, H, Z1, 'facadeGrey'); B.box(X1 - 0.8, 0.15, Z0, X1, H, Z1, 'facadeGrey');
    B.box(X0 - 0.4, H, Z0 - 0.4, X1 + 0.4, H + 1, Z1 + 0.4, 'ashlar', { collide: false });
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshStandardMaterial({ map: signTexture('CANNON HOUSE OFFICE BUILDING', { w: 1024, h: 140, bg: '#e9e1cf', fg: '#2a2116', size: 70 }), roughness: 0.7 }));
    sgn.position.set(-10, 5.6, Z0 - 0.02); sgn.rotation.y = Math.PI; B.extra.push(sgn);
    B.roomShell(X0 + 0.8, Z0 + 0.8, X1 - 0.8, 158, 0.15, 5, 'marbleWall', { n: [D(-10, 3.4, 4.2)] }, { floor: 'marble', ceiling: 'ceiling', cornice: 'white', trim: 'marbleWall' });
    B.box(-2, 0.15, 156.6, 4, 3.6, 157.2, 'brass', { collide: false });
    B.spot({ kind: 'elevator', x: 1, y: 1.2, z: 156, r: 2.2, room: 'cannon', label: 'Take the lift to the fourth floor', to: 4 });
    B.light(-10, 4.6, 150, 0xffe6c4, 20, 14, 'cannon');
    B.room('cannon', 'Cannon Building', 'Lobby', X0, Z0, X1, 158, 0, 5.2);
    // fourth floor: redone as two-room office suites, briefing rooms and a wide marble corridor (cannonwing.js)
    const F = 13.5;
    try { out.cannonFloor = buildCannonFloor(B, F); } catch (e) { console.warn('cannon floor', e); }
    try { furnishCannon(B, F, signTexture); } catch (e) { console.warn('furnish cannon', e); }
    out.cannon = { lobby: { x: 1, y: 0.15, z: 154.5 }, floor4: { x: 1, y: F, z: 149 } };
    B.node('canD', -10, 0.15, 140); B.node('canL', -10, 0.15, 150); B.link('canD', 'canL');
  }

  // ---------------- the country road ----------------
  // (the Military College stands in the north field: nothing grows on its ground or across its drive; the dice are thrown all the same, so the rest of the field is as it was)
  // the Bureau of State Intelligence (x 430..470, z -168..-142) and the United Nations Headquarters parcel (unHqClear): nothing grows or is stacked there
  const intelClear = (x, z) => x > 430 - 6 && x < 470 + 6 && z > -168 - 6 && z < -142 + 6;
  const fieldTree = (x, z, sc) => { if (!collegeClear(x, z) && !navalClear(x, z) && !fortClear(x, z) && !navyYardClear(x, z) && !intelClear(x, z) && !unHqClear(x, z)) tree(x, z, sc); };
  for (let x = 340; x < 870; x += 22) { fieldTree(x + r() * 6, -16 - r() * 8, 0.9 + r() * 0.5); fieldTree(x + r() * 6, 16 + r() * 8, 0.9 + r() * 0.5); }
  for (let i = 0; i < 70; i++) { const x = 340 + r() * 530, z = (r() < 0.5 ? -1 : 1) * (40 + r() * 240); fieldTree(x, z, 1 + r() * 0.8); }
  for (let x = 340; x < 870; x += 40) { B.instance('pole', () => { const g = new THREE.CylinderGeometry(0.09, 0.13, 8, 6); g.translate(0, 4, 0); return g; }, 'bark', x, 0, -12, 0); }
  for (const [x, z] of [[450, -70], [620, 85], [760, -110]]) { B.box(x - 6, 0, z - 9, x + 6, 6, z + 9, 'plasterRed'); B.box(x - 6.6, 6, z - 9.6, x + 6.6, 7, z + 9.6, 'roofSlate', { collide: false }); }
  // the River Road dressed as a road: white edge lines, gravel shoulders, post-and-rail fences, wires on the poles,
  // hay in the fields and a milestone every half kilometre
  line(340, -5.65, 870, -5.55, 'white'); line(340, 5.55, 870, 5.65, 'white');
  road(330, -7.6, 880, -6, 'pavers'); road(330, 6, 880, 7.6, 'pavers'); road(1112, -7.6, 1240, -6, 'pavers'); road(1112, 6, 1240, 7.6, 'pavers');
  for (const zf of [-10.5, 10.5]) {
    const gaps = zf < 0 ? [[UN_HQ.gx - 5.5, UN_HQ.gx + 5.5], [610.5, 619.5], [817.5, 826.5]] : [[FORT.gx - 4.5, FORT.gx + 4.5], [NAVY_YARD.gx - 4.5, NAVY_YARD.gx + 4.5]], gapAt = gaps[0], gap = (x) => gaps.some(([a, b]) => x > a && x < b);   // the College drive goes through on the north side, Fort Steadfast's on the south
    for (let x = 342; x < 868; x += 3) if (!gap(x)) B.box(x - 0.07, 0, zf - 0.07, x + 0.07, 1.25, zf + 0.07, 'bark', { collide: false });
    for (const y of [0.55, 1.05]) for (let x = 342; x < 866; x += 30) { const x1 = x + 30; const hit = gaps.find(([a, b]) => x < b && x1 > a); if (hit) { if (x < hit[0]) B.box(x, y, zf - 0.04, hit[0], y + 0.12, zf + 0.04, 'woodDark', { collide: false, cast: false }); if (x1 > hit[1]) B.box(hit[1], y, zf - 0.04, x1, y + 0.12, zf + 0.04, 'woodDark', { collide: false, cast: false }); } else B.box(x, y, zf - 0.04, x1, y + 0.12, zf + 0.04, 'woodDark', { collide: false, cast: false }); }
  }
  for (let x = 340; x < 830; x += 40) { const g = new THREE.CylinderGeometry(0.018, 0.018, 40, 4); g.rotateZ(Math.PI / 2); for (const dz of [-0.35, 0.35]) B.addGeo(g.clone().translate(x + 20, 7.55 - (dz > 0 ? 0.15 : 0), -12 + dz), 'iron', false); B.box(x - 0.6, 7.4, -12.4, x + 0.6, 7.5, -11.6, 'bark', { collide: false }); }
  for (let i = 0; i < 26; i++) { const x = 360 + r() * 490, z = (r() < 0.5 ? -1 : 1) * (22 + r() * 120); const hb = new THREE.CylinderGeometry(0.75, 0.75, 1.1, 14); hb.rotateZ(Math.PI / 2); hb.rotateY(r() * 3); hb.translate(x, 0.75, z); if (!collegeClear(x, z) && !navalClear(x, z) && !fortClear(x, z) && !navyYardClear(x, z) && !intelClear(x, z) && !unHqClear(x, z)) B.addGeo(hb, 'burlap'); }
  for (let x = 400; x < 870; x += 100) { const mx = (x > UN_HQ.gx - 6 && x < UN_HQ.gx + 6) ? UN_HQ.gx + 7 : x; B.box(mx - 0.3, 0, -8.6, mx + 0.3, 0.9, -8.2, 'ashlar'); }
  B.room('road', 'The River Road', 'Between the capital and home', 330, -300, 880, 300, -1, 40, { indoor: false, reverb: 0, surface: 'grass', pri: -1 });
  try { buildNavalCampus(B, out, { tree, lamp }); } catch (e) { console.warn('naval campus', e); }
  try { buildFort(B, out, { tree, lamp }); } catch (e) { console.warn('fort', e); }
  try { buildNavyYard(B, out, { tree, lamp }); } catch (e) { console.warn('navy yard', e); }
  try { buildCollege(B, out, { tree, lamp }); } catch (e) { console.warn('college', e); }
  try { buildUnHq(B, out, { tree, lamp }); } catch (e) { console.warn('un hq', e); }
  try { buildAirfield(B, out); buildNavalCombatDock(B, out); } catch (e) { console.warn('airfield/naval dock', e); }   // MARS
  try { registerBaseInteriorSpots(B, out); } catch (e) { console.warn('base interiors', e); }   // VENUS-INTERIORS

  // ---------------- Esopus ----------------
  {
    const E = ESOPUS;
    walk(E.x0, -18, E.river0 - 2, -6); walk(E.x0, 6, E.river0 - 2, 18);
    const kindOf = (nm) => /bak/i.test(nm) ? 'bakery' : /barber/i.test(nm) ? 'barber' : /apoth/i.test(nm) ? 'apothecary' : /tailor/i.test(nm) ? 'tailor' : /caf/i.test(nm) ? 'cafe' : /iron/i.test(nm) ? 'iron' : /courier/i.test(nm) ? 'courier' : /hotel/i.test(nm) ? 'hotel' : /grocer/i.test(nm) ? 'grocer' : /chandl/i.test(nm) ? 'chandlery' : 'shop';
    const infill = (x0, x1, side, h, mat, name, sub) => {
      const z0 = side < 0 ? -40 : 18, z1 = side < 0 ? -18 : 40, front = side < 0 ? z1 : z0;
      hollow(x0, x1, side, h, mat, kindOf(name) + ':' + x0, name); B.box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.6, z1 + 0.2, 'roofSlate', { collide: false });
      facade(x0, x1, side, h, front, awnI++, true, 'z', { open: true });
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(8, x1 - x0 - 0.8), 1.0), new THREE.MeshStandardMaterial({ map: signTexture([name, sub || ''].filter(Boolean), { w: 1024, h: 150, size: 64, bg: '#2a2016', fg: '#f0dfb5' }), roughness: 0.6 }));
      sgn.position.set((x0 + x1) / 2, 3.8, front + (side < 0 ? 0.22 : -0.22)); if (side > 0) sgn.rotation.y = Math.PI; B.extra.push(sgn);
      (B.shopfronts ||= []).push({ name, town: 'Esopus', x: (x0 + x1) / 2, y: 3.8, z: front + (side < 0 ? 0.22 : -0.22), ry: side > 0 ? Math.PI : 0, w: Math.min(8, x1 - x0 - 0.8), h: 1.0, mesh: sgn, sub });
    };
    // ---- inside every shop: a ground floor you can walk into, lined and lit, furnished for its trade; the storeys
    // above stay solid. u runs along the street, w is depth from the front wall inward
    const MS = [];   // every Main Street building, for the windows on its back and its open ends
    const hollow = (x0, x1, side, h, mat, key, name) => {
      MS.push([x0, x1, side, h]);
      const z0 = side < 0 ? -40 : 18, z1 = side < 0 ? -18 : 40, front = side < 0 ? z1 : z0, mid = (x0 + x1) / 2, H1 = 4.3;
      B.roomShell(x0, z0, x1, z1, 0.15, H1, mat, side < 0 ? { s: [D(mid, 1.6, 2.95)] } : { n: [D(mid, 1.6, 2.95)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
      B.box(x0, 0.15 + H1 + 0.35, z0, x1, h, z1, mat, { tag: 'building' });
      const back = side < 0 ? z0 + 0.4 : z1 - 0.4, fz = side < 0 ? z1 - 0.4 : z0 + 0.4, dir = Math.sign(back - fz), ix0 = x0 + 0.45, ix1 = x1 - 0.45;
      const Z = (w) => fz + dir * w, face = dir > 0 ? 0 : Math.PI;            // ry that faces the street from the back
      const rk = 'shop:' + key;
      B.room(rk, name, 'Esopus, Main Street', x0, z0, x1, z1, 0.15, 0.15 + H1, { reverb: 0.25, surface: 'wood', pri: 2 });
      { const P0 = B.places || (B.places = { shops: [], homes: [] }), id = 'sh:' + key, oz = front + (side < 0 ? 1.4 : -1.4), pz = side < 0 ? -12 : 12;
        B.node(id + ':p', mid, 0.15, pz); B.node(id + ':o', mid, 0.15, oz); B.node(id + ':i', mid, 0.15, Z(1.6)); B.link(id + ':p', id + ':o', id + ':i');
        P0.shops.push({ key: rk, kind: String(key).split(':')[0], name, side, p: id + ':p', i: id + ':i', work: { x: mid + Math.min(2.2, (x1 - x0) / 4), y: 0.15, z: Z(2.6), yaw: dir > 0 ? Math.PI : 0 }, seat: { x: mid - Math.min(2.4, (x1 - x0) / 4), y: 0.15, z: Z(4.2), yaw: dir > 0 ? Math.PI : 0 } }); }
      B.light(mid, 3.7, Z(5), 0xffd9a8, 14, 12, rk); if (x1 - x0 > 16) B.light(mid, 3.7, Z(15), 0xffd9a8, 12, 12, rk);
      const w = x1 - x0, dp = Math.abs(back - fz);
      const fur = (k, fn, m, u, wd, ry = 0, sc = 1) => B.instance(k, fn, m, u, 0.15, Z(wd), ry, sc, sc, sc);
      const counter = (wd, a = ix0 + 0.6, b = Math.min(ix1 - 0.6, ix0 + Math.max(3, w * 0.55))) => { const [za, zb] = [Z(wd), Z(wd + 0.7)].sort((q, r2) => q - r2); B.box(a, 0.15, za, b, 1.05, zb, 'woodDark'); B.box(a - 0.05, 1.05, za - 0.05, b + 0.05, 1.12, zb + 0.05, 'wood', { collide: false }); };
      const shelves = (n = Math.floor((w - 1) / 2)) => { for (let i = 0; i < n; i++) { const u = ix0 + 1.1 + i * 2.0; if (u > ix1 - 0.9) break; B.instance('shelf', G.shelf, 'woodDark', u, 0.15, back + dir * -0.35, face); B.instance('books', G.books, i % 2 ? 'fabricRed' : 'fabricBlue', u, 0.15, back + dir * -0.35, face); P.addBox(u - 0.95, 0.15, Math.min(back, back - dir * 0.7), u + 0.95, 2.5, Math.max(back, back - dir * 0.7), 'shelf'); } };
      const crates = (u, wd, n = 3) => { for (let i = 0; i < n; i++) { fur('crate', G.crate, 'wood', u + (i % 2) * 0.65, wd + Math.floor(i / 2) * 0.65); } P.addBox(u - 0.35, 0.15, Math.min(Z(wd - 0.35), Z(wd + 1.0)), u + 1.0, 0.8, Math.max(Z(wd - 0.35), Z(wd + 1.0)), 'crate'); };
      const tables = (n, wd0 = 3.5) => { let k = 0; for (let wd = wd0; wd < dp - 3 && k < n; wd += 3.4) for (let u = ix0 + 1.6; u < ix1 - 1.4 && k < n; u += 3.2, k++) { if (Math.abs(u - mid) < 1.2 && wd < 5) continue; fur('table', G.table, 'wood', u, wd); fur('chair', G.chair, 'leather', u - 0.85, wd, Math.PI / 2); fur('chair', G.chair, 'leather', u + 0.85, wd, -Math.PI / 2); P.addBox(u - 0.55, 0.15, Math.min(Z(wd - 0.55), Z(wd + 0.55)), u + 0.55, 0.8, Math.max(Z(wd - 0.55), Z(wd + 0.55)), 'table'); } };
      const rug = (m = 'carpetRed') => { const [za, zb] = [Z(2.5), Z(Math.min(dp - 2, 12))].sort((q, r2) => q - r2); B.box(mid - Math.min(3, w / 2 - 1), 0.15, za, mid + Math.min(3, w / 2 - 1), 0.17, zb, m, { collide: false, cast: false }); };
      const frame = (u, y = 2.1) => { B.instance('frame', G.frame, 'gold', u, y - 0.87, back + dir * -0.06, face); B.instance('canvas', G.canvas, 'paint', u, y - 0.87, back + dir * -0.08, face); };
      const sacks = (u, wd, n = 4) => { for (let i = 0; i < n; i++) { const g = new THREE.CapsuleGeometry(0.28, 0.35, 3, 8); g.rotateZ(Math.PI / 2); g.translate(u + (i % 2) * 0.62, 0.42 + Math.floor(i / 2) * 0.42, Z(wd)); B.addGeo(g, 'burlap'); } };
      const kind = key.split(':')[0];
      B.spot({ kind: 'block', key: kind, inside: true, x: mid, y: 1.1, z: Z(3.2), r: 2.8, room: rk, label: name });
      if (kind === 'parish') {
        for (let wd = 3; wd < dp - 5; wd += 1.5) for (const u of [mid - 3, mid + 3]) { fur('benchSt', G.bench, 'woodDark', u, wd, face + Math.PI); P.addBox(u - 1, 0.15, Math.min(Z(wd - 0.3), Z(wd + 0.3)), u + 1, 0.9, Math.max(Z(wd - 0.3), Z(wd + 0.3)), 'bench'); }
        { const [za, zb] = [Z(1), Z(dp - 2)].sort((q, r2) => q - r2); B.box(mid - 0.9, 0.15, za, mid + 0.9, 0.17, zb, 'carpetRed', { collide: false, cast: false }); }
        { const [za, zb] = [Z(dp - 2.2), Z(dp - 1.2)].sort((q, r2) => q - r2); B.box(mid - 1.6, 0.15, za, mid + 1.6, 1.05, zb, 'marbleWall'); B.box(mid - 1.7, 1.05, za - 0.05, mid + 1.7, 1.1, zb + 0.05, 'white', { collide: false }); for (const du of [-1.2, 1.2]) B.box(mid + du - 0.04, 1.1, (za + zb) / 2 - 0.04, mid + du + 0.04, 1.5, (za + zb) / 2 + 0.04, 'gold', { collide: false }); }
        fur('lectern', G.lectern, 'woodDark', mid + 3, dp - 3.5, face); frame(mid, 2.6); B.light(mid, 3.6, Z(dp - 2), 0xffe2b0, 16, 10, rk);
      } else if (kind === 'union' || kind === 'campaign') {
        for (let wd = 4; wd < dp - 5; wd += 1.4) for (let u = ix0 + 1.2; u < ix1 - 1; u += 1.0) if (Math.abs(u - mid) > 0.8) fur('chair', G.chair, 'leather', u, wd, face + Math.PI);
        { const [za, zb] = [Z(dp - 3), Z(dp - 2)].sort((q, r2) => q - r2); B.box(mid - 2.2, 0.15, za, mid + 2.2, 0.95, zb, 'wood'); }
        fur('lectern', G.lectern, 'woodDark', mid, dp - 4, face); frame(mid - 3); frame(mid + 3);
        if (kind === 'campaign') { crates(ix0 + 1, 2, 4); tables(2, dp - 6); } else rug('carpetRed');
      } else if (kind === 'counter' || kind === 'townhall' || kind === 'courier') {
        counter(4, ix0 + 0.6, ix1 - 0.6); for (let u = ix0 + 2; u < ix1 - 1.5; u += 3.4) { fur('desk', G.desk, 'woodDark', u, 8, face); fur('chair', G.chair, 'leather', u, 8.9, face + Math.PI); P.addBox(u - 0.6, 0.15, Math.min(Z(7.6), Z(8.4)), u + 0.6, 0.9, Math.max(Z(7.6), Z(8.4)), 'desk'); }
        shelves(); frame(mid); for (let u = ix0 + 1.2; u < mid - 1.2; u += 2.2) { fur('benchSt', G.bench, 'woodDark', u, 1.4, face + Math.PI, 0.7); }
        if (kind === 'courier') { const [za, zb] = [Z(12), Z(14)].sort((q, r2) => q - r2); B.box(ix1 - 3.4, 0.15, za, ix1 - 0.8, 1.6, zb, 'iron'); }
      } else if (kind === 'market' || kind === 'grocer' || kind === 'wharf' || kind === 'chandlery' || kind === 'iron') {
        counter(2.2); shelves(); for (let u = ix0 + 1; u < ix1 - 2; u += 3.4) crates(u, 6 + ((u | 0) % 2) * 3, 3 + ((u | 0) % 2));
        if (kind === 'wharf' || kind === 'market' || kind === 'grocer') { sacks(ix1 - 2.2, 4, 6); sacks(ix1 - 2.2, 9, 4); }
        // the Grain Exchange: a sample table down the middle with its bowls of grain, the weighbridge plate and its beam by
        // the back, and the day's prices chalked on the back wall (the board is hung and painted by the game each morning)
        if (kind === 'wharf') {
          const tz = Math.min(dp - 3.4, 7.2), [za, zb] = [Z(tz - 0.5), Z(tz + 0.5)].sort((q, r2) => q - r2), t0 = mid - 2.6, t1 = mid + 1.2;
          B.box(t0, 0.95, za, t1, 1.0, zb, 'woodDark'); for (const [u, q] of [[t0 + 0.1, za + 0.1], [t1 - 0.1, za + 0.1], [t0 + 0.1, zb - 0.1], [t1 - 0.1, zb - 0.1]]) B.box(u - 0.04, 0.15, q - 0.04, u + 0.04, 0.95, q + 0.04, 'woodDark', { collide: false });
          P.addBox(t0, 0.15, za, t1, 1.0, zb, 'desk');
          for (let k = 0; k < 6; k++) { const g = new THREE.CylinderGeometry(0.15, 0.1, 0.08, 14); g.translate(t0 + 0.45 + (k % 3) * 1.2, 1.04, (za + zb) / 2 + (k < 3 ? -0.22 : 0.22)); B.addGeo(g, 'woodDark');
            const h = new THREE.SphereGeometry(0.13, 12, 5, 0, Math.PI * 2, 0, 1.2); h.scale(1, 0.34, 1); h.translate(t0 + 0.45 + (k % 3) * 1.2, 1.065, (za + zb) / 2 + (k < 3 ? -0.22 : 0.22)); B.addGeo(h, 'burlap'); }
          const [wa, wb] = [Z(dp - 2.6), Z(dp - 1.0)].sort((q, r2) => q - r2); B.box(ix0 + 0.8, 0.15, wa, ix0 + 2.6, 0.22, wb, 'iron', { collide: false });
          { const g = new THREE.BoxGeometry(0.1, 1.5, 0.1); g.translate(ix0 + 0.55, 0.9, (wa + wb) / 2); B.addGeo(g, 'brass'); const b2 = new THREE.BoxGeometry(1.1, 0.05, 0.05); b2.translate(ix0 + 1.0, 1.63, (wa + wb) / 2); B.addGeo(b2, 'brass'); }
          (B.places ||= { shops: [], homes: [] }).boards = [...(B.places.boards || []), { x: mid + (w > 12 ? 1.5 : 0.8), y: 3.4, z: Z(dp - 0.08), ry: dir > 0 ? Math.PI : 0, w: Math.min(3.2, w * 0.36), key: 'shop:' + key }];
        }
        if (kind === 'chandlery') for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 14); g.translate(ix1 - 1.2, 0.3 + i * 0.26, Z(5)); B.addGeo(g, 'burlap'); }
      } else if (kind === 'cafe' || kind === 'bakery' || kind === 'hotel') {
        counter(dp - 4, ix0 + 0.6, ix1 - 0.6); tables(kind === 'hotel' ? 0 : 6); frame(mid);
        if (kind === 'hotel') { rug('carpetGreen'); fur('sofa', G.sofa, 'fabricRed', mid, 5, face + Math.PI); fur('armchair', G.armchair, 'leather', mid - 2.4, 7, face + Math.PI / 2); fur('armchair', G.armchair, 'leather', mid + 2.4, 7, face - Math.PI / 2); B.box(mid - 0.6, 0.15, Math.min(Z(6.6), Z(7.6)), mid + 0.6, 0.6, Math.max(Z(6.6), Z(7.6)), 'woodDark'); }
        if (kind === 'bakery') crates(ix0 + 0.8, 2.2, 2);
      } else if (kind === 'barber') {
        for (let i = 0; i < 2; i++) { const u = ix0 + 1.2 + i * 1.8; fur('armchair', G.armchair, 'leather', u, dp - 2.6, face + Math.PI); B.box(u - 0.6, 1.2, back + dir * -0.06, u + 0.6, 2.4, back + dir * -0.02, 'glass', { collide: false }); }
        fur('benchSt', G.bench, 'woodDark', mid, 1.4, face + Math.PI, 0.7);
      } else if (kind === 'apothecary' || kind === 'tailor') {
        counter(3.5, ix0 + 0.6, ix1 - 0.6); shelves();
        if (kind === 'tailor') { const [za, zb] = [Z(7), Z(8.4)].sort((q, r2) => q - r2); B.box(ix0 + 0.8, 0.15, za, ix1 - 0.8, 0.9, zb, 'wood'); for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(0.14, 0.14, 1.2, 12); g.rotateZ(Math.PI / 2); g.translate(ix0 + 1.6 + i * 0.32, 1.05, (za + zb) / 2); B.addGeo(g, i % 2 ? 'fabricRed' : 'fabricBlue'); } fur('armchair', G.armchair, 'fabricBlue', ix1 - 1.3, 12, face + Math.PI); }
      } else { counter(3); shelves(); crates(ix1 - 2, 6); }
      dressShop(kind, { x0, x1, ix0, ix1, mid, dp, back, fz, dir, Z, face, rk, w, H1, name });
    };
    // ---- every room finished like somebody keeps it: beams, hanging lamps and sconces, a clock, a price board in the
    // trade's own words, goods on the shelves, a till, plants in the window, a door to the back and a mat at the front
    const PRICES = { grocer: ['Bread \u0192 1 \u00b7 Eggs \u0192 2', 'Cheese \u0192 3 \u00b7 Coffee \u0192 4'], market: ['Apples \u0192 2 \u00b7 Fish \u0192 3', 'Potatoes \u0192 1 \u00b7 Herring \u0192 2'], bakery: ['Rye \u0192 1 \u00b7 Krentenbol \u0192 1', 'Apple tart \u0192 3'], cafe: ['Coffee \u0192 1 \u00b7 Soup \u0192 2', 'Today: pea soup and bread'],
      barber: ['Cut \u0192 6 \u00b7 Shave \u0192 3', 'Colour \u0192 8 \u00b7 Hot towel'], tailor: ['Suits made to measure', 'Shirts \u0192 12 \u00b7 Ties \u0192 5'], apothecary: ['Tonics \u00b7 Salts \u00b7 Powders', 'Ask the dispenser'], iron: ['Nails by the pound', 'Tools \u00b7 Stoves \u00b7 Wire'], chandlery: ['Rope \u00b7 Lamp oil \u00b7 Tar', 'Candles by the dozen'],
      courier: ['Letters \u0192 1 \u00b7 Parcels \u0192 3', 'Telegrams sent'], hotel: ['Rooms by the night', 'Supper at seven'], counter: ['Your Representative', 'Letters taken \u00b7 Cases opened'], townhall: ['County business', 'Clerk in the back'], wharf: ['Grain \u00b7 Coal \u00b7 Timber', 'Weighed at the scale'], union: ['Members meet Thursdays', 'Dues at the table'], campaign: ['Volunteers welcome', 'Every door, every street'] };
    const GOODS_MAT = ['paint', 'brass', 'glass', 'burlap', 'fabricRed', 'fabricBlue', 'paper', 'leatherGreen', 'copper'];
    const dressShop = (kind, o) => {
      const { x0, x1, ix0, ix1, mid, dp, back, fz, dir, Z, face, rk, w, H1 } = o, Y0 = 0.15, top = Y0 + H1, rr = rng('dress:' + kind + ':' + x0);
      const zs = (a, b) => [Z(a), Z(b)].sort((q, r2) => q - r2);
      // ceiling beams across the room
      for (let wd = 2; wd < dp - 0.5; wd += 3.2) { const [za, zb] = zs(wd, wd + 0.28); B.box(x0 + 0.2, top - 0.3, za, x1 - 0.2, top - 0.02, zb, 'woodDark', { collide: false, cast: false }); }
      // hanging lamps: a rod, a brass shade and a glowing bulb
      for (let wd = 3.5; wd < dp - 2; wd += Math.max(5, dp / 3)) for (const u of (w > 12 ? [mid - w / 4, mid + w / 4] : [mid])) {
        const rod = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5); rod.translate(u, top - 0.45, Z(wd)); B.addGeo(rod, 'iron', false);
        const sh = new THREE.ConeGeometry(0.32, 0.26, 14, 1, true); sh.translate(u, top - 1.0, Z(wd)); B.addGeo(sh, 'brass', false);
        const bulb = new THREE.SphereGeometry(0.09, 10, 8); bulb.translate(u, top - 1.1, Z(wd)); B.addGeo(bulb, 'lampGlow', false);
      }
      // sconces along both side walls
      for (let wd = 3; wd < dp - 1; wd += 4.5) { B.instance('sconce', G.sconce, 'brass', x0 + 0.42, 2.4, Z(wd), Math.PI / 2, 1, 1, 1, false); B.instance('sconce', G.sconce, 'brass', x1 - 0.42, 2.4, Z(wd), -Math.PI / 2, 1, 1, 1, false); }
      // a wall clock over the back wall
      { const c = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 24); c.rotateX(Math.PI / 2); c.translate(ix1 - 1.4, 3.1, back + dir * -0.06); B.addGeo(c, 'white', false); const r2 = new THREE.TorusGeometry(0.33, 0.035, 6, 24); r2.translate(ix1 - 1.4, 3.1, back + dir * -0.08); B.addGeo(r2, 'brass', false);
        for (const [a, L] of [[0.6, 0.2], [2.4, 0.27]]) { const hnd = new THREE.BoxGeometry(0.02, L, 0.01); hnd.translate(0, L / 2, 0); hnd.rotateZ(a); hnd.translate(ix1 - 1.4, 3.1, back + dir * -0.1); B.addGeo(hnd, 'black', false); } }
      // the price board, in the trade's own words
      const pb = PRICES[kind]; if (pb && kind !== 'parish') { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshStandardMaterial({ map: signTexture(pb, { w: 768, h: 314, size: 52, bg: '#1d2420', fg: '#f3ecd6' }), roughness: 0.9 })); m.position.set(ix0 + 1.6, 2.75, back + dir * -0.07); m.rotation.y = face; B.extra.push(m); B.box(ix0 + 0.45, 2.27, back + dir * -0.05 - 0.02, ix0 + 2.75, 3.23, back + dir * -0.05 + 0.02, 'woodDark', { collide: false, cast: false }); }
      // goods: jars, tins and bolts in rows along the side wall, on two shelves
      if (!['parish', 'union', 'campaign', 'barber', 'hotel'].includes(kind)) {
        for (const yy of [1.25, 1.85]) { const [za, zb] = zs(3, Math.min(dp - 3, 11)); B.box(x0 + 0.42, yy - 0.04, za, x0 + 0.85, yy, zb, 'woodDark', { collide: false, cast: false });
          for (let z = za + 0.2; z < zb - 0.1; z += 0.24) { const hgt = 0.14 + rr() * 0.16, g = rr() < 0.5 ? new THREE.CylinderGeometry(0.07, 0.07, hgt, 8) : new THREE.BoxGeometry(0.13, hgt, 0.13); g.translate(x0 + 0.62, yy + hgt / 2, z); B.addGeo(g, GOODS_MAT[Math.floor(rr() * GOODS_MAT.length)], false); } }
      }
      // a till on the counter, if there is a counter in the front of the shop
      if (!['parish', 'union', 'campaign', 'barber'].includes(kind)) { const wd = ['cafe', 'bakery', 'hotel'].includes(kind) ? dp - 3.6 : kind === 'counter' || kind === 'townhall' || kind === 'courier' ? 4.35 : ['apothecary', 'tailor'].includes(kind) ? 3.85 : ['market', 'grocer', 'wharf', 'chandlery', 'iron'].includes(kind) ? 2.55 : 3.35;
        const tx = ix0 + 1.3; B.box(tx - 0.24, 1.12, Z(wd) - 0.18, tx + 0.24, 1.36, Z(wd) + 0.18, 'brass', { collide: false }); B.box(tx - 0.2, 1.36, Z(wd) - 0.1, tx + 0.2, 1.5, Z(wd) + 0.08, 'brass', { collide: false }); B.box(tx - 0.12, 1.5, Z(wd) - 0.02, tx + 0.12, 1.6, Z(wd), 'white', { collide: false, cast: false }); }
      // plants in the window and by the door
      for (const u of [x0 + 0.9, x1 - 0.9]) { const pot = new THREE.CylinderGeometry(0.22, 0.17, 0.42, 12); pot.translate(u, Y0 + 0.21, Z(0.9)); B.addGeo(pot, 'brick'); const lf = new THREE.IcosahedronGeometry(0.36, 1); lf.scale(1, 1.2, 1); lf.translate(u, Y0 + 0.75, Z(0.9)); B.addGeo(lf, 'leaf'); }
      // a mat inside the door, and a door to the back room
      { const [za, zb] = zs(0.2, 1.4); B.box(mid - 0.9, Y0, za, mid + 0.9, Y0 + 0.02, zb, 'burlap', { collide: false, cast: false }); }
      { const bu = ix0 + 1.1 > mid - 2 ? mid + 2.2 : ix1 - 1.3; if (kind !== 'parish') { B.box(bu - 0.6, Y0, back + dir * -0.04 - 0.03, bu + 0.6, Y0 + 2.3, back + dir * -0.04 + 0.03, 'panel', { collide: false, cast: false }); B.box(bu - 0.7, Y0 + 2.3, back + dir * -0.05 - 0.04, bu + 0.7, Y0 + 2.42, back + dir * -0.05 + 0.04, 'woodDark', { collide: false, cast: false }); const kn = new THREE.SphereGeometry(0.04, 8, 6); kn.translate(bu + 0.42, Y0 + 1.05, back + dir * -0.09); B.addGeo(kn, 'brass', false); } }
      // produce stands down the middle of the floor: low tables heaped with the trade's goods
      if (['grocer', 'market', 'bakery', 'apothecary', 'iron', 'chandlery', 'tailor'].includes(kind) && dp > 12) {
        const PROD = { grocer: ['paint', 'leaf', 'burlap', 'copper'], market: ['leaf', 'paint', 'copper', 'burlap'], bakery: ['burlap', 'copper', 'wood'], apothecary: ['glass', 'brass', 'white'], iron: ['iron', 'black', 'copper'], chandlery: ['burlap', 'white', 'wood'], tailor: ['fabricBlue', 'fabricRed', 'paper', 'leatherGreen'] }[kind];
        for (let wd = 8; wd < dp - 4; wd += 4.2) for (const u of [mid - 2.6, mid + 2.6]) {
          if (u < ix0 + 1.4 || u > ix1 - 1.4) continue;
          const [za, zb] = zs(wd, wd + 1.6); B.box(u - 1.1, Y0, za, u + 1.1, Y0 + 0.78, zb, 'wood'); B.box(u - 1.18, Y0 + 0.78, za - 0.06, u + 1.18, Y0 + 0.84, zb + 0.06, 'woodDark', { collide: false });
          for (let i = 0; i < 18; i++) { const px = u - 0.95 + (i % 6) * 0.38, pz = za + 0.25 + Math.floor(i / 6) * 0.52, m = PROD[(i + Math.floor(wd)) % PROD.length];
            const g = kind === 'tailor' ? new THREE.BoxGeometry(0.34, 0.08 + rr() * 0.1, 0.46) : kind === 'iron' ? new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8) : new THREE.SphereGeometry(0.11 + rr() * 0.05, 8, 6);
            g.translate(px, Y0 + 0.95, pz); B.addGeo(g, m, false); }
        }
      }
      // a framed licence by the till, and a warm light over the counter
      B.light(mid, top - 1.2, Z(Math.min(dp - 2, 3.5)), 0xffe0b4, 8, 9, rk);
    };
    const shop = (x0, x1, side, h, mat, name, sub, key, enter = false) => {
      const z0 = side < 0 ? -40 : 18, z1 = side < 0 ? -18 : 40, front = side < 0 ? z1 : z0;
      hollow(x0, x1, side, h, mat, key, name);
      B.box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.8, z1 + 0.3, 'roofSlate', { collide: false });
      if (key !== 'parish') facade(x0, x1, side, h, front, awnI++, true, 'z', { open: true }); else for (let x = x0 + 2; x < x1 - 1.5; x += 3.2) if (Math.abs(x - (x0 + x1) / 2) > 1.8) B.box(x - 0.8, 1.0, front + side * -0.04, x + 0.8, 3.0, front + side * 0.04, 'window', { collide: false, cast: false });
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(10, x1 - x0 - 1), 1.2), new THREE.MeshStandardMaterial({ map: signTexture([name, sub || ''].filter(Boolean), { w: 1024, h: 150, size: 64, bg: '#2a2016', fg: '#f0dfb5' }), roughness: 0.6 }));
      sgn.position.set((x0 + x1) / 2, 3.8, front + side * -0.24); if (side < 0) sgn.rotation.y = 0; else sgn.rotation.y = Math.PI; B.extra.push(sgn);
      (B.shopfronts ||= []).push({ name, town: 'Esopus', key, x: (x0 + x1) / 2, y: 3.8, z: front + side * -0.24, ry: side < 0 ? 0 : Math.PI, w: Math.min(10, x1 - x0 - 1), h: 1.2, mesh: sgn, sub });
      const door = { x: (x0 + x1) / 2, z: front + side * -0.8 };
      out.blocks.push({ key, name, x: door.x, z: door.z });
      B.spot({ kind: 'block', key, x: door.x, y: 1.1, z: front + side * -1.8, r: 2.4, room: 'district', label: name });   // on the pavement, clear of the inside spot's reach
      return door;
    };
    shop(900, 922, -1, 9, 'ashlar', 'Klein Oranje Parish', 'Sunday 10 and 6', 'parish');
    // steeple
    B.box(906, 9, -34, 914, 17, -26, 'ashlar'); { const g = new THREE.ConeGeometry(5.6, 12, 4); g.rotateY(Math.PI / 4); g.translate(910, 23, -30); B.addGeo(g, 'roofSlate'); }
    shop(928, 950, -1, 8, 'brick', 'Kings Bend Union Hall', 'Local 7', 'union');
    shop(956, 972, -1, 7, 'plasterRed', (seed?.you?.name ? lastName(seed.you.name).toUpperCase() + ' — Esopus' : 'Esopus'), 'District office', 'counter');
    shop(978, 998, -1, 9, 'brick', 'Campaign Block', 'Volunteers welcome', 'campaign');
    shop(900, 935, 1, 6, 'facadeGrey', 'Market Row', 'Bread · Fish · Cloth', 'market');
    shop(941, 962, 1, 10, 'ashlar', 'Esopus Town Hall', 'County of Nieuw Oranje', 'townhall');
    shop(968, 990, 1, 7, 'brick', 'The Grain Exchange', 'Wharf and weights', 'wharf');
    // the rest of Main Street: narrow shops between the big ones, so the street runs unbroken
    for (const [x0, x1, side, h, mat, nm, sub] of [[922, 928, -1, 7, 'plasterSage', 'Bakery', 'Fresh at six'], [950, 956, -1, 8, 'plaster', 'The Barber', 'Shaves · Cuts'], [972, 978, -1, 7, 'plasterBlue', 'Apothecary', 'Tinctures'],
      [998, 1011, -1, 9, 'plasterRed', 'Tailor & Cutter', 'Suits and coats made'], [935, 941, 1, 7, 'plasterBlue', 'Caf\u00e9', 'Coffee · Pie'], [962, 968, 1, 8, 'plasterSage', 'Ironmonger', 'Nails · Tools'],
      [990, 1004, 1, 8, 'plaster', 'The Esopus Courier', 'Printed daily'], [1012, 1026, 1, 9, 'brick', 'Hotel Rivervue', 'Rooms'], [1028, 1042, 1, 7, 'plasterRed', 'Grocer', 'Dry goods'], [1044, 1058, 1, 8, 'plasterSage', 'Chandlery', 'Rope · Lamps · Oil']]) infill(x0, x1, side, h, mat, nm, sub);
    // the backs of the Main Street buildings, and their ends wherever no neighbour stands against them, have windows
    // too: glass in a painted sash with a stone sill and lintel, on the ground floor and the floor above
    { const box = (xa, ya, za, xb, yb, zb, m) => B.box(xa, ya, za, xb, yb, zb, m, { collide: false, cast: false });
      const win = (ax, a, y, c, o) => {   // ax 'x': the window runs along x on the plane z = c; 'z': along z on x = c; o: which way is out
        const W = (a0, a1, y0, y1, d0, d1, m) => ax === 'x' ? box(a + a0, y0, c + o * d0, a + a1, y1, c + o * d1, m) : box(c + o * d0, y0, a + a0, c + o * d1, y1, a + a1, m);
        W(-0.62, 0.62, y, y + 1.6, -0.02, 0.02, 'window'); W(-0.74, 0.74, y - 0.14, y, 0, 0.17, 'ashlar'); W(-0.74, 0.74, y + 1.6, y + 1.82, 0, 0.1, 'ashlar');
        W(-0.035, 0.035, y, y + 1.6, 0, 0.05, 'white'); W(-0.62, 0.62, y + 0.92, y + 0.98, 0, 0.05, 'white');
        for (const e of [-0.66, 0.6]) W(e, e + 0.06, y, y + 1.6, 0, 0.06, 'white');
      };
      const rows = (h) => [1.1, ...(h >= 7.6 ? [5.5] : [])];
      for (const [x0, x1, side, h] of MS) {
        const zb = side < 0 ? -40 : 40, ob = side < 0 ? -1 : 1, z0 = side < 0 ? -40 : 18, z1 = side < 0 ? -18 : 40;
        for (const y of rows(h)) for (let x = x0 + 1.6; x < x1 - 1.2; x += 2.6) win('x', x, y, zb, ob);
        for (const [ex, oe] of [[x0, -1], [x1, 1]]) {
          if (MS.some(([a0, a1, s2, h2]) => s2 === side && Math.abs((oe < 0 ? a1 : a0) - ex) < 0.05 && h2 >= h - 0.5)) continue;   // a neighbour as tall stands against it
          for (const y of rows(h)) for (let z = z0 + 2.4; z < z1 - 3.5; z += 3.0) win('z', z, y, ex, oe);
        }
      }
    }
    // on the pavement: benches, planters, bins, bicycles at their racks, and cars at the kerb
    const bike = () => { const parts = []; for (const x of [-0.52, 0.52]) { const t = new THREE.TorusGeometry(0.33, 0.025, 5, 16); t.translate(x, 0.36, 0); parts.push(t); }
      const bar = (ax, ay, bx3, by) => { const L = Math.hypot(bx3 - ax, by - ay), g = new THREE.CylinderGeometry(0.018, 0.018, L, 5); g.rotateZ(-Math.atan2(bx3 - ax, by - ay)); g.translate((ax + bx3) / 2, (ay + by) / 2, 0); parts.push(g); };
      bar(-0.52, 0.36, -0.05, 0.36); bar(-0.05, 0.36, 0.4, 0.8); bar(-0.1, 0.78, 0.4, 0.8); bar(-0.52, 0.36, -0.1, 0.78); bar(0.52, 0.36, 0.4, 0.8); bar(0.4, 0.8, 0.42, 0.95); bar(-0.1, 0.78, -0.12, 0.88);
      const h2 = new THREE.CylinderGeometry(0.015, 0.015, 0.45, 5); h2.rotateX(Math.PI / 2); h2.translate(0.42, 0.95, 0); parts.push(h2); const sd = new THREE.BoxGeometry(0.22, 0.05, 0.1); sd.translate(-0.12, 0.9, 0); parts.push(sd);
      return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }), false); };
    let ci = 0;
    for (let x = 905; x < 1062; x += 23) for (const side of [-1, 1]) { if ((x * 7 + side) % 3 === 0) continue; const z = side * 7.0, k = (ci++) % paints.length;
      B.instance('parkedCar' + k, carGeo(k), 'parkedCarMat', x + (side > 0 ? 6 : 0), 0.02, z, side < 0 ? Math.PI : 0); P.addBox(x + (side > 0 ? 6 : 0) - 2.15, 0, z - 0.87, x + (side > 0 ? 6 : 0) + 2.15, 1.5, z + 0.87, 'car'); }
    for (const [x, z] of [[915, -16.4], [944, -16.4], [987, 16.4], [1020, 16.4], [960, 16.4]]) { for (let k = 0; k < 3; k++) B.instance('bike', bike, 'iron', x + k * 0.55, 0.15, z, Math.PI / 2 + (k - 1) * 0.05); B.box(x - 0.4, 0.15, z - 0.05, x + 1.6, 0.85, z + 0.05, 'iron', { collide: false }); }
    for (let x = 908; x < 1062; x += 30) for (const side of [-1, 1]) {
      const z = side * 13.5; B.instance('benchSt', G.bench, 'woodDark', x, 0.15, z, side < 0 ? 0 : Math.PI, 0.8, 1, 0.8); P.addBox(x - 0.8, 0, z - 0.25, x + 0.8, 0.9, z + 0.25, 'bench');
      B.box(x + 6, 0.15, z - 0.5, x + 7, 0.75, z + 0.5, 'ashlar'); const pl = new THREE.IcosahedronGeometry(0.62, 1); pl.scale(1, 0.7, 1); pl.translate(x + 6.5, 1.05, z); B.addGeo(pl, 'hedge');
      B.instance('binSt', G.bin, 'iron', x + 11, 0.15, z, 0);
    }
    // the press kiosk on the sidewalk
    B.box(1004, 0.15, 8, 1008, 2.8, 11, 'fabricRed'); B.box(1003.6, 2.8, 7.6, 1008.4, 3.1, 11.4, 'roofSlate', { collide: false });
    out.blocks.push({ key: 'kiosk', name: 'The press kiosk', x: 1006, z: 7 });
    B.spot({ kind: 'block', key: 'kiosk', x: 1006, y: 1.2, z: 7.4, r: 2.4, room: 'district', label: 'The press kiosk' });
    for (let x = 892; x <= 1070; x += 14) { lamp(x, -8.5); lamp(x + 7, 8.5); }
    // the trees behind the shops stand clear of the buildings, and none on Elm Street or in its gardens
    // (the rows of trees behind the shops are streets now: see the new blocks below)
    // Elm Street: north from Main Street
    road(1018, -171, 1030, -6); walk(1012, -171, 1018, -18); walk(1030, -171, 1036, -18);   // up to the pavement in front of the Common School
    const hhSide = [-1, 1, -1, 1, -1, 1, -1];
    for (let i = 0; i < 7; i++) {
      // the houses begin north of the shops' back walls (z -40), so no house stands inside a shop
      const side = hhSide[i], z = -54 - i * 16, x0 = side < 0 ? 996 : 1040, x1 = side < 0 ? 1010 : 1054;
      const mat = ['plasterRed', 'plaster', 'brick', 'plasterBlue', 'plasterSage', 'brick', 'plaster'][i];
      // the ground floor is a home you can walk into: a parlour at the front, a table, a stove, a bed at the back
      const fxw = side < 0 ? x1 : x0, rk = 'house:' + i, Y = 0.15, H1 = 3.1;
      B.roomShell(x0, z - 5, x1, z + 5, Y, H1, mat, side < 0 ? { e: [D(z, 1.5, 2.5)] } : { w: [D(z, 1.5, 2.5)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
      B.box(x0, Y + H1 + 0.35, z - 5, x1, 6.5, z + 5, mat, { tag: 'building' });
      B.room(rk, 'A house on Elm Street', 'Esopus', x0, z - 5, x1, z + 5, Y, Y + H1, { reverb: 0.2, surface: 'wood', pri: 2 });
      { const P0 = B.places || (B.places = { shops: [], homes: [] }), id = 'hm:' + i, inw = side < 0 ? -1 : 1;
        B.node(id + ':s', 1024, 0.15, z); B.node(id + ':o', fxw - inw * 1.4, 0.15, z); B.node(id + ':i', fxw + inw * 1.8, Y, z); B.link(id + ':s', id + ':o', id + ':i');
        P0.homes.push({ key: rk, i, s: id + ':s', i2: id + ':i', parlour: { x: fxw + inw * 3.2, y: Y, z: z + 1.2, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 }, bed: { x: fxw + inw * 9, y: Y, z: z - 1, yaw: 0 } }); }
      { const inw = side < 0 ? -1 : 1, X = (d) => fxw + inw * d, rot = side < 0 ? -Math.PI / 2 : Math.PI / 2;   // d: depth in from the front door
        B.box(Math.min(X(1.5), X(6)), Y, z - 2.2, Math.max(X(1.5), X(6)), Y + 0.02, z + 2.2, ['carpetRed', 'carpetGreen', 'carpetBlue'][i % 3], { collide: false, cast: false });
        B.instance('sofa', G.sofa, i % 2 ? 'fabricBlue' : 'fabricRed', X(4), Y, z - 3.9, 0); P.addBox(X(4) - 1, Y, z - 4.4, X(4) + 1, Y + 0.8, z - 3.4, 'sofa');
        B.instance('armchair', G.armchair, 'leather', X(4), Y, z + 3.6, Math.PI); P.addCyl(X(4), z + 3.6, 0.5, Y, Y + 0.9, 'chair');
        B.box(X(3.4) - 0.5, Y + 0.38, z - 2.4, X(3.4) + 0.5, Y + 0.44, z - 1.6, 'woodDark', { collide: false });
        B.instance('table', G.table, 'wood', X(8), Y, z + 2.6, 0); B.instance('chair', G.chair, 'woodDark', X(8) - 0.8, Y, z + 2.6, Math.PI / 2); B.instance('chair', G.chair, 'woodDark', X(8) + 0.8, Y, z + 2.6, -Math.PI / 2); P.addBox(X(8) - 0.55, Y, z + 2.05, X(8) + 0.55, Y + 0.8, z + 3.15, 'table');
        B.box(Math.min(X(7.2), X(8.6)), Y, z - 4.6, Math.max(X(7.2), X(8.6)), Y + 0.95, z - 3.9, 'iron'); B.light(X(7.9), Y + 0.7, z - 4.1, 0xff9a4a, 3, 4, rk);   // the stove, warm
        B.instance('shelf', G.shelf, 'woodDark', X(10.5), Y, z - 4.55, 0); B.instance('books', G.books, 'fabricRed', X(10.5), Y, z - 4.55, 0); P.addBox(X(10.5) - 0.95, Y, z - 4.6, X(10.5) + 0.95, Y + 2.4, z - 4.0, 'shelf');
        B.box(Math.min(X(11), X(13.4)), Y, z + 2.4, Math.max(X(11), X(13.4)), Y + 0.55, z + 4.5, 'fabricBlue'); B.box(Math.min(X(13.2), X(13.5)), Y, z + 2.4, Math.max(X(13.2), X(13.5)), Y + 1.1, z + 4.5, 'woodDark', { collide: false });   // the bed
        B.instance('frame', G.frame, 'gold', X(4), Y + 1.3, z - 4.55, 0); B.instance('canvas', G.canvas, 'paint', X(4), Y + 1.3, z - 4.57, 0);
        B.light(X(4.5), Y + 2.7, z, 0xffd6a0, 10, 9, rk); }
      // showcase interior: a panelled wainscot with a chair rail, a picture rail, ceiling beams, a chandelier, curtains at
      // the windows, a dresser of china, a writing desk, a grandfather clock, a hearth rug and lamps
      { const inw = side < 0 ? -1 : 1, X = (d) => fxw + inw * d, bw = side < 0 ? x0 : x1;
        const dep = (d0, d1, za, zb, y0, y1, mat) => B.box(Math.min(X(d0), X(d1)), y0, za, Math.max(X(d0), X(d1)), y1, zb, mat, { collide: false, cast: false });
        dep(13.5, 13.56, z - 4.56, z + 4.56, Y, Y + 1.0, 'woodPanel'); dep(13.46, 13.58, z - 4.56, z + 4.56, Y + 1.0, Y + 1.08, 'walnut');
        for (const sz of [-1, 1]) { const zz = z + sz * 4.56; B.box(x0 + 0.44, Y, Math.min(zz, zz - sz * 0.06), x1 - 0.44, Y + 1.0, Math.max(zz, zz - sz * 0.06), 'woodPanel', { collide: false, cast: false }); B.box(x0 + 0.44, Y + 1.0, Math.min(zz, zz - sz * 0.08), x1 - 0.44, Y + 1.08, Math.max(zz, zz - sz * 0.08), 'walnut', { collide: false, cast: false });
          B.box(x0 + 0.44, Y + 2.55, Math.min(zz, zz - sz * 0.06), x1 - 0.44, Y + 2.62, Math.max(zz, zz - sz * 0.06), 'creamWall', { collide: false, cast: false }); }
        for (const d of [1.2, 4.2, 7.2, 10.2, 12.6]) B.box(Math.min(X(d - 0.12), X(d + 0.12)), Y + 2.86, z - 4.56, Math.max(X(d - 0.12), X(d + 0.12)), Y + 3.08, z + 4.56, 'walnut', { collide: false, cast: false });
        // chandelier
        B.instance('chFrame', G.chandelierFrame, 'brass', X(4.5), Y + 1.9, z, 0, 0.55, 0.55, 0.55, false); B.instance('chBulbs', G.chandelierBulbs, 'lampGlow', X(4.5), Y + 1.9, z, 0, 0.55, 0.55, 0.55, false);
        // curtains either side of the front windows
        for (const dz of [-3, 3]) for (const sz of [-1, 1]) dep(0.42, 0.56, z + dz + sz * 0.92, z + dz + sz * 1.22, Y + 1.25, Y + 3.05, ['velvetRed', 'damaskGreen', 'velvetBlue'][i % 3]);
        // dresser with plates, grandfather clock, writing desk with a lamp
        dep(1.0, 1.5, z + 3.9 - 4.4, z + 4.4 - 4.4, Y, Y + 0.9, 'walnut');
        B.instance('shelf', G.shelf, 'walnut', X(1.25), Y + 0.9, z - 4.3, Math.PI / 2 * inw);
        dep(6.4, 6.95, z + 3.95, z + 4.5, Y, Y + 2.35, 'walnut'); dep(6.5, 6.9, z + 3.9, z + 3.95, Y + 1.75, Y + 2.15, 'white'); B.instance('ci:pend', () => new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), 'brass', X(6.67), Y + 1.2, z + 3.93, 0, 1, 1, 1, false);
        dep(9.6, 10.4, z + 4.0, z + 4.5, Y, Y + 0.78, 'walnut'); B.instance('lampBase', () => new THREE.CylinderGeometry(0.05, 0.09, 0.3, 8).translate(0, 0.15, 0), 'brass', X(10), Y + 0.78, z + 4.25, 0, 1, 1, 1, false);
        B.light(X(10), Y + 1.1, z + 4.2, 0xffd0a0, 3, 4, rk);
        B.box(Math.min(X(2.4), X(5.8)), Y + 0.025, z - 1.6, Math.max(X(2.4), X(5.8)), Y + 0.035, z + 1.6, 'carpetRed', { collide: false, cast: false });
      }
      const g = new THREE.CylinderGeometry(0, 8.6, 3.8, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.8); g.translate((x0 + x1) / 2, 8.4, z); B.addGeo(g, 'roofSlate');
      const fx = side < 0 ? x1 : x0;
      B.box(fx + (side < 0 ? 0 : -2.6), 0.15, z - 2.5, fx + (side < 0 ? 2.6 : 0), 0.45, z + 2.5, 'woodDark', { tag: 'porch' });
      for (const dz of [-0.85, 0.85]) B.box(fx + (side < 0 ? 0.02 : -0.12), 0.45, z + dz - 0.08, fx + (side < 0 ? 0.12 : -0.02), 2.75, z + dz + 0.08, 'woodDark', { collide: false });
      for (const dz of [-3, 3]) B.box(fx + (side < 0 ? 0.02 : -0.06), 1.4, z + dz - 0.8, fx + (side < 0 ? 0.06 : -0.02), 3.0, z + dz + 0.8, 'window', { collide: false, cast: false });
      const door = { x: fx + (side < 0 ? 2.0 : -2.0), z };
      out.houses.push({ i, x: door.x, z: door.z, side });
      B.spot({ kind: 'house', i, x: door.x, y: 1.2, z, r: 2.3, room: 'district', label: 'Knock' });
      if (i % 2 === 0) tree(side < 0 ? x0 - 3 : x1 + 3, z - 4, 1.0);
      // showcase: a stone plinth, corner quoins, a moulded cornice under the eaves, shuttered and curtained windows on
      // every face, upper-floor windows, a fanlight and panelled door in a pilastered case, a proper porch with turned
      // posts, balustrade and a hipped roof, a dormer facing the street, a brick chimney, window boxes and a garden gate
      { const out2 = side < 0 ? 1 : -1, X = (d) => fx + out2 * d;
        const face = (d0, d1, za, zb, y0, y1, mat, o = { collide: false, cast: false }) => B.box(Math.min(X(d0), X(d1)), y0, za, Math.max(X(d0), X(d1)), y1, zb, mat, o);
        const trim = i % 3 === 1 ? 'white' : 'creamWall';
        B.box(x0 - 0.12, 0, z - 5.12, x1 + 0.12, 0.62, z + 5.12, 'ashlar', { collide: false, cast: false });
        for (const qx of [x0 - 0.06, x1 + 0.06]) for (const qz of [z - 5.06, z + 5.06]) for (let y = 0.62; y < 6.3; y += 0.62) B.box(qx - 0.22, y, qz - 0.22, qx + 0.22, y + 0.32, qz + 0.22, 'ashlar', { collide: false, cast: false });
        B.box(x0 - 0.45, 6.3, z - 5.45, x1 + 0.45, 6.62, z + 5.45, trim, { collide: false });
        B.box(x0 - 0.3, 6.12, z - 5.3, x1 + 0.3, 6.3, z + 5.3, trim, { collide: false, cast: false });
        B.box(x0 - 0.52, 6.62, z - 5.52, x1 + 0.52, 6.74, z + 5.52, 'roofSlate', { collide: false, cast: false });
        // the belt course between the floors, all round
        B.box(x0 - 0.08, 3.42, z - 5.08, x1 + 0.08, 3.58, z + 5.08, trim, { collide: false, cast: false });
        const shut = ['paint', 'fabricBlue', 'woodDark'][i % 3];
        const win = (d, zc, y, w = 1.5, h = 1.7, sideFace = false) => {
          if (!sideFace) {
            face(-0.02, 0.05, zc - w / 2 - 0.12, zc + w / 2 + 0.12, y - h / 2 - 0.12, y + h / 2 + 0.12, trim);
            face(0.05, 0.07, zc - w / 2, zc + w / 2, y - h / 2, y + h / 2, 'window');
            face(0.07, 0.09, zc - 0.025, zc + 0.025, y - h / 2, y + h / 2, trim); face(0.07, 0.09, zc - w / 2, zc + w / 2, y - 0.025, y + 0.025, trim);
            face(-0.04, 0.16, zc - w / 2 - 0.2, zc + w / 2 + 0.2, y - h / 2 - 0.2, y - h / 2 - 0.08, 'ashlar');
            face(0.0, 0.14, zc - w / 2 - 0.22, zc + w / 2 + 0.22, y + h / 2 + 0.12, y + h / 2 + 0.26, trim);
            for (const sz of [-1, 1]) face(0.03, 0.08, zc + sz * (w / 2 + 0.14), zc + sz * (w / 2 + 0.5), y - h / 2, y + h / 2, shut);
            if (i % 2 === 0) { face(0.1, 0.42, zc - w / 2 - 0.08, zc + w / 2 + 0.08, y - h / 2 - 0.38, y - h / 2 - 0.12, 'woodDark'); for (let k = -2; k <= 2; k++) B.box(X(0.26) - 0.1, y - h / 2 - 0.12, zc + k * 0.22 - 0.08, X(0.26) + 0.1, y - h / 2 + 0.08, zc + k * 0.22 + 0.08, k % 2 ? 'bloomRed' : 'bloomWhite', { collide: false, cast: false }); }
          }
        };
        // upper windows over the porch and beside it; side walls get their own windows
        for (const dz of [-3, 0, 3]) win(0, z + dz, 4.95, dz === 0 ? 1.2 : 1.5, 1.6);
        for (const dz of [-3, 3]) { face(-0.02, 0.05, z + dz - 0.87, z + dz + 0.87, 1.28, 3.12, trim); for (const sz of [-1, 1]) face(0.03, 0.08, z + dz + sz * 0.9, z + dz + sz * 1.26, 1.4, 3.0, shut); face(-0.04, 0.16, z + dz - 0.95, z + dz + 0.95, 1.2, 1.32, 'ashlar'); }
        for (const sz of [-1, 1]) { const zz = z + sz * 5; for (const dx of [3.5, 10.5]) for (const y of [2.2, 4.95]) { const xa = x0 + dx; B.box(xa - 0.85, y - 0.95, Math.min(zz, zz + sz * 0.05), xa + 0.85, y + 0.95, Math.max(zz, zz + sz * 0.05), trim, { collide: false, cast: false }); B.box(xa - 0.72, y - 0.82, Math.min(zz + sz * 0.05, zz + sz * 0.07), xa + 0.72, y + 0.82, Math.max(zz + sz * 0.05, zz + sz * 0.07), 'window', { collide: false, cast: false }); B.box(xa - 0.03, y - 0.82, Math.min(zz + sz * 0.07, zz + sz * 0.09), xa + 0.03, y + 0.82, Math.max(zz + sz * 0.07, zz + sz * 0.09), trim, { collide: false, cast: false }); B.box(xa - 0.95, y - 1.06, Math.min(zz - sz * 0.02, zz + sz * 0.18), xa + 0.95, y - 0.95, Math.max(zz - sz * 0.02, zz + sz * 0.18), 'ashlar', { collide: false, cast: false }); } }
        // the door: panelled, in a pilastered case with a fanlight
        face(0.0, 0.06, z - 0.62, z + 0.62, 0.45, 2.75, ['fabricRed', 'paint', 'woodDark'][i % 3]);
        for (const py of [0.75, 1.62]) for (const pz of [-0.27, 0.27]) face(0.06, 0.08, z + pz - 0.2, z + pz + 0.2, py, py + 0.62, trim);
        face(0.06, 0.12, z + 0.42, z + 0.5, 1.55, 1.63, 'brass');
        for (const pz of [-0.86, 0.86]) face(0, 0.12, z + pz - 0.12, z + pz + 0.12, 0.45, 3.05, trim);
        face(0, 0.14, z - 0.98, z + 0.98, 3.05, 3.2, trim);
        face(0.0, 0.05, z - 0.6, z + 0.6, 2.8, 3.02, 'window');
        // the porch: turned posts on plinths, a balustrade, a hipped roof with a cornice, two steps and a lamp
        for (const pz of [-2.25, 2.25]) { face(2.25, 2.55, z + pz - 0.15, z + pz + 0.15, 0.45, 0.8, 'ashlar'); face(2.3, 2.5, z + pz - 0.1, z + pz + 0.1, 0.8, 3.2, trim); face(2.22, 2.58, z + pz - 0.18, z + pz + 0.18, 3.1, 3.22, trim); }
        face(2.3, 2.46, z - 2.25, z + 2.25, 1.32, 1.42, trim);
        for (const pz of [-1.9, -1.55, 1.55, 1.9]) face(2.34, 2.42, z + pz - 0.03, z + pz + 0.03, 0.45, 1.32, trim);
        face(0, 2.85, z - 2.8, z + 2.8, 3.22, 3.4, trim); face(-0.1, 2.6, z - 2.6, z + 2.6, 3.4, 3.62, 'roofSlate');
        face(2.6, 3.1, z - 1.2, z + 1.2, 0.0, 0.15, 'ashlar');
        face(1.9, 2.0, z - 2.2, z - 2.05, 2.3, 2.6, 'brass'); face(1.85, 2.05, z - 2.22, z - 2.03, 2.05, 2.3, 'lampGlow');
        // a street dormer and a chimney
        { const g = new THREE.BoxGeometry(1.6, 1.5, 1.4); const cx = X(-1.3); B.box(cx - 0.8, 7.0, z - 0.8, cx + 0.8, 8.3, z + 0.8, mat, { collide: false }); face(-1.32, -1.26, z - 0.5, z + 0.5, 7.15, 8.1, trim); face(-1.27, -1.22, z - 0.42, z + 0.42, 7.2, 8.05, 'window');
          const dg = new THREE.CylinderGeometry(0, 1.3, 0.9, 4, 1); dg.rotateY(Math.PI / 4); dg.translate(cx, 8.7, z); B.addGeo(dg, 'roofSlate'); }
        B.box(x0 + 2.2, 8.4, z - 3.6, x0 + 3.2, 10.6, z - 2.6, 'brick', { collide: false }); B.box(x0 + 2.05, 10.6, z - 3.75, x0 + 3.35, 10.8, z - 2.45, 'ashlar', { collide: false });
        // the front garden: a low fence with a gate, a path to the steps
        const gx = X(6.2); if (Math.abs(gx - 1024) > 5.2) {
          for (const seg of [[z - 6.5, z - 0.8], [z + 0.8, z + 6.5]]) { B.box(gx - 0.05, 0.85, seg[0], gx + 0.05, 0.95, seg[1], trim, { collide: false, cast: false }); for (let zz = seg[0]; zz <= seg[1]; zz += 0.45) B.box(gx - 0.04, 0.15, zz - 0.04, gx + 0.04, 1.05, zz + 0.04, trim, { collide: false, cast: false }); }
          for (const pz of [-0.85, 0.85]) B.box(gx - 0.1, 0.15, z + pz - 0.1, gx + 0.1, 1.3, z + pz + 0.1, trim, { collide: false });
          B.box(Math.min(gx, X(3.1)), 0.15, z - 0.7, Math.max(gx, X(3.1)), 0.19, z + 0.7, 'pavers', { collide: false, cast: false }); }
      }
      lamp(side < 0 ? 1016 : 1032, z + 8);
    }
    // the river and the wharf
    B.box(E.river0 - 2, -4, -300, E.river0, 0.15, 300, 'ashlar', { tag: 'quay' });
    B.box(E.river0, -5, -4000, E.river1, -3.5, 4000, 'concrete', { tag: 'riverbed', cast: false });
    B.box(E.river1, -4, -300, E.river1 + 2, 0.15, 300, 'ashlar', { tag: 'quay' });
    for (const [a, b] of [[-4000, -300], [300, 4000]]) { B.box(E.river0 - 2, -4, a, E.river0, -0.02, b, 'ashlar', { tag: 'quay', cast: false }); B.box(E.river1, -4, a, E.river1 + 2, -0.02, b, 'ashlar', { tag: 'quay', cast: false }); }
    // the river is its own mesh so the storm can raise it (see buildFlood)
    { const g = new THREE.PlaneGeometry(E.river1 - E.river0, 8000); g.rotateX(-Math.PI / 2); g.translate((E.river0 + E.river1) / 2, 0, 0);
      const river = out.river = new THREE.Mesh(g, M.water); river.position.y = -1.4; river.receiveShadow = true; river.userData.zone = 'out'; B.extra.push(river); }
    B.box(E.river0 - 14, 0.15, -14, E.river0 + 6, 0.6, 14, 'woodDark', { tag: 'wharf' });
    for (let z = -13; z <= 13; z += 3.25) B.column(E.river0 + 5.6, z, -3.5, 4.1, 0.2, 'bark', false);
    B.box(E.river0 + 5.9, 0.6, -14, E.river0 + 6.1, 1.6, 14, 'woodDark', { tag: 'rail' });
    // the quay rails, open where the bridges land
    const BR = [[-14, 14], [41, 59], [147, 153]];
    for (const x of [E.river0, E.river1 + 0.1]) { let z = -300; for (const [a, b] of [...(x === E.river0 ? BR : BR.slice(1)), [300, 300]]) { if (a - z > 0.5) railing(x, z, a); z = b; } }
    coping(E.river0, -300, -14, -1); coping(E.river0, 14, 41, -1); coping(E.river0, 59, 147, -1); coping(E.river0, 153, 300, -1);
    coping(E.river1, -300, 41, 1); coping(E.river1, 59, 147, 1); coping(E.river1, 153, 300, 1);
    // Kings Bend Bridge: Water Street over the river to the east bank, on two stone piers
    B.box(E.river0, -0.7, 41, E.river1, -0.3, 59, 'ashlar'); B.box(E.river0, -0.3, 45, E.river1, 0.02, 55, 'asphalt', { tag: 'road', cast: false });
    B.box(E.river0, -0.3, 41, E.river1, 0.15, 45, 'concrete', { tag: 'walk', cast: false }); B.box(E.river0, -0.3, 55, E.river1, 0.15, 59, 'concrete', { tag: 'walk', cast: false });
    for (const z of [40.6, 59]) B.box(E.river0, 0.15, z, E.river1, 1.15, z + 0.4, 'ashlar', { tag: 'rail' });
    for (const x of [E.river0 + 10.7, E.river0 + 21.3]) { B.box(x - 1.3, -5, 41.5, x + 1.3, -0.7, 58.5, 'ashlar'); for (const z of [40.4, 59.6]) B.box(x - 0.5, 0.15, z - 0.3, x + 0.5, 1.6, z + 0.3, 'ashlar'); }
    // the footbridge at Bleeker Street
    B.box(E.river0, -0.2, 147, E.river1, 0.15, 153, 'woodDark', { tag: 'walk' }); for (const z of [146.9, 153]) B.box(E.river0, 0.15, z, E.river1, 1.2, z + 0.1, 'iron', { tag: 'rail' });
    for (let x = E.river0 + 4; x < E.river1; x += 8) B.box(x - 0.3, -5, 147.5, x + 0.3, -0.2, 152.5, 'woodDark');
    // ---- King's Bridge: Main Street carried straight over the Esopus on a stone-and-iron bridge ----
    // The old crossing was the avenue's asphalt laid flat across the river, a hand above the water. Now a stone deck
    // stands well above the river on two piers with cutwaters, under three segmental arches, with iron balustrades,
    // lamp standards and a carved nameplate on each parapet, and stepped stone approaches at both ends.
    {
      const KB = { x0: 1084.6, x1: 1113.6, z0: -7.6, z1: 7.6, deck: 1.3 };
      const plate = (z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.62), new THREE.MeshStandardMaterial({ map: signTexture(["KING'S BRIDGE", 'ESOPUS  \u00b7  MAIN STREET'], { w: 1024, h: 140, size: 62, bg: '#d8cfba', fg: '#2a2218' }), roughness: 0.8 })); m.position.set((E.river0 + E.river1) / 2, 2.05, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m); };
      B.box(KB.x0, 0.62, KB.z0, KB.x1, KB.deck, KB.z1, 'ashlar', { tag: 'bridge' });
      B.box(KB.x0, KB.deck, -4.6, KB.x1, KB.deck + 0.03, 4.6, 'pavers', { tag: 'bridge', cast: false });
      B.box(KB.x0, KB.deck, KB.z0, KB.x1, KB.deck + 0.16, -4.6, 'ashlar', { tag: 'bridge', cast: false });
      B.box(KB.x0, KB.deck, 4.6, KB.x1, KB.deck + 0.16, KB.z1, 'ashlar', { tag: 'bridge', cast: false });
      B.addGeo(new THREE.BoxGeometry(KB.x1 - KB.x0, 0.006, 0.14).translate((KB.x0 + KB.x1) / 2, KB.deck + 0.036, 0), 'gold', false);
      for (const z of [KB.z0 - 0.12, KB.z1]) B.box(KB.x0, 0.5, z, KB.x1, 0.66, z + 0.12, 'marbleWall', { collide: false, cast: false });
      const piers = [E.river0 + 10.6, E.river0 + 21.4];
      for (const x of piers) {
        B.box(x - 1.2, -5, KB.z0 - 0.4, x + 1.2, 0.66, KB.z1 + 0.4, 'ashlar', { collide: false });
        for (const [zc, dir] of [[KB.z1 + 0.4, 1], [KB.z0 - 0.4, -1]]) { const c = new THREE.CylinderGeometry(1.2, 1.35, 5.66, 3, 1); c.rotateY(dir > 0 ? 0 : Math.PI); c.scale(1, 1, 1.5); c.translate(x, -2.17, zc + dir * 0.9); B.addGeo(c, 'ashlar', true); }
        for (const z of [KB.z0 - 0.1, KB.z1 - 0.25]) B.box(x - 1.45, 0.6, z, x + 1.45, 0.78, z + 0.35, 'marbleWall', { collide: false });
      }
      const arch = (xa, xb, zf, dir) => {
        const c = (xa + xb) / 2, half = (xb - xa) / 2, R = half + 0.55, cy = -1.55, n = 13;
        for (let k = 0; k < n; k++) { const t = Math.PI * (k + 0.5) / n; const px = c - R * Math.cos(t), py = cy + R * Math.sin(t) * 0.62;
          const g = new THREE.BoxGeometry((Math.PI * R / n) * 1.05, 0.62, 0.34); g.rotateZ(Math.atan2(Math.cos(t) * 0.62, Math.sin(t))); g.translate(px, py, zf + dir * 0.17); B.addGeo(g, 'marbleWall', true); }
        for (let k = 0; k < 9; k++) { const a = xa + (xb - xa) * k / 9, b = xa + (xb - xa) * (k + 1) / 9, m = (a + b) / 2; const u = Math.max(-1, Math.min(1, (m - c) / R)); const top = cy + R * 0.62 * Math.sqrt(1 - u * u) + 0.3;
          if (0.62 > top) B.box(a, top, Math.min(zf, zf + dir * 0.3), b, 0.64, Math.max(zf, zf + dir * 0.3), 'ashlar', { collide: false }); }
      };
      const spans = [[E.river0 + 0.2, piers[0] - 1.2], [piers[0] + 1.2, piers[1] - 1.2], [piers[1] + 1.2, E.river1 - 0.2]];
      for (const [a, b] of spans) { arch(a, b, KB.z1, 1); arch(a, b, KB.z0, -1); }
      B.box(KB.x0 - 0.2, -3.5, KB.z0 - 0.3, E.river0 + 0.3, 0.64, KB.z1 + 0.3, 'ashlar', { collide: false });
      B.box(E.river1 - 0.3, -3.5, KB.z0 - 0.3, KB.x1 + 0.2, 0.64, KB.z1 + 0.3, 'ashlar', { collide: false });
      for (const z of [KB.z0, KB.z1 - 0.32]) {
        B.box(KB.x0, KB.deck, z, KB.x1, KB.deck + 0.28, z + 0.32, 'ashlar', { tag: 'rail' });
        B.box(KB.x0, KB.deck + 1.22, z + 0.04, KB.x1, KB.deck + 1.32, z + 0.28, 'iron', { collide: false });
        B.box(KB.x0, KB.deck + 0.42, z + 0.08, KB.x1, KB.deck + 0.48, z + 0.24, 'iron', { collide: false });
        for (let x = KB.x0; x <= KB.x1 + 0.01; x += 1.45) B.box(x - 0.05, KB.deck + 0.28, z + 0.1, x + 0.05, KB.deck + 1.24, z + 0.22, 'iron', { collide: false, cast: false });
        const cx = (E.river0 + E.river1) / 2;
        B.box(cx - 2.5, KB.deck + 0.28, z - 0.06, cx + 2.5, KB.deck + 1.12, z + 0.38, 'ashlar', { collide: false });
        B.box(cx - 2.6, KB.deck + 1.12, z - 0.08, cx + 2.6, KB.deck + 1.24, z + 0.4, 'marbleWall', { collide: false });
      }
      plate(KB.z1 + 0.07, 0); plate(KB.z0 - 0.07, Math.PI);
      for (const x of [KB.x0 + 0.3, ...piers, KB.x1 - 0.3]) for (const z of [KB.z0 + 0.16, KB.z1 - 0.16]) {
        B.box(x - 0.28, KB.deck + 0.28, z - 0.28, x + 0.28, KB.deck + 0.6, z + 0.28, 'ashlar', { collide: false });
        B.column(x, z, KB.deck + 0.6, 3.2, 0.08, 'iron', false);
        B.instance('kb:lamp', () => new THREE.SphereGeometry(0.26, 12, 10), 'lampGlow', x, KB.deck + 3.85, z, 0, 1, 1.25, 1, false);
        B.light(x, KB.deck + 3.8, z, 0xffcf8a, 14, 14, 'street');
      }
      B.box(1082.6, 0.15, KB.z0, KB.x0, 0.95, KB.z1, 'ashlar', { tag: 'bridge' });
      B.box(KB.x1, -0.3, KB.z0, 1115.4, 0.46, KB.z1, 'ashlar', { tag: 'bridge' });
      B.box(1115.4, -0.3, KB.z0, 1117.0, 0.03, KB.z1, 'ashlar', { tag: 'bridge' });
      for (const z of [KB.z0, KB.z1 - 0.32]) { B.box(1082.6, 0.95, z, KB.x0, 1.9, z + 0.32, 'ashlar', { tag: 'rail' }); B.box(KB.x1, 0.46, z, 1117.0, 1.2, z + 0.32, 'ashlar', { tag: 'rail' }); }
      for (const x of [1082.4, 1117.2]) for (const z of [KB.z0 + 0.16, KB.z1 - 0.16]) { const yb = x < 1100 ? 0.95 : 0.46;
        B.box(x - 0.45, yb, z - 0.45, x + 0.45, yb + 2.1, z + 0.45, 'ashlar', { tag: 'rail' }); B.box(x - 0.55, yb + 2.1, z - 0.55, x + 0.55, yb + 2.25, z + 0.55, 'marbleWall', { collide: false });
        B.instance('kb:gl', () => new THREE.SphereGeometry(0.24, 12, 10), 'lampGlow', x, yb + 2.5, z, 0, 1, 1.2, 1, false); }
      out.kingsBridge = { x: (E.river0 + E.river1) / 2, y: KB.deck, z: 0 };
    }
    // ---- the Esopus Waterfront: a promenade along the riverbank on both sides ----
    {
      const bollard = (x, z, y) => { B.column(x, z, y, 0.75, 0.15, 'iron', false); B.instance('wf:bcap', () => new THREE.SphereGeometry(0.18, 10, 8), 'iron', x, y + 0.78, z, 0, 1, 0.8, 1, false); P.addCyl(x, z, 0.18, y, y + 0.8, 'post'); };
      const bench = (x, z, ry, y) => { B.instance('bench', G.bench, 'woodDark', x, y, z, ry); P.addBox(x - 1, y, z - 0.3, x + 1, y + 0.9, z + 0.3, 'bench'); };
      const skiff = (x, z, ry, len = 4.6, col = 'woodDark') => {
        const hull = new THREE.CylinderGeometry(0.78, 0.5, len, 10, 1); hull.rotateZ(Math.PI / 2); hull.scale(1, 1, 0.55); hull.rotateY(ry); hull.translate(x, -1.12, z); B.addGeo(hull, col, true);
        const ins = new THREE.BoxGeometry(len * 0.78, 0.06, 0.9); ins.rotateY(ry); ins.translate(x, -1.02, z); B.addGeo(ins, 'wood', false);
        for (const t of [-0.18, 0.18]) { const th = new THREE.BoxGeometry(0.28, 0.05, 1.05); th.rotateY(ry); th.translate(x + Math.cos(ry) * len * t, -0.96, z - Math.sin(ry) * len * t); B.addGeo(th, 'wood', false); }
        const oar = new THREE.BoxGeometry(len * 0.6, 0.04, 0.07); oar.rotateY(ry + 0.3); oar.translate(x, -0.95, z); B.addGeo(oar, 'wood', false);
      };
      for (const [za, zb] of [[-96, -15.5], [15.5, 40], [60, 146], [154, 200]]) {
        B.box(1074.6, 0.15, za, 1077.9, 0.24, zb, 'wood', { tag: 'walk', cast: false });
        for (let z = za + 3; z < zb - 1; z += 7) bollard(1077.4, z, 0.24);
        for (let z = za + 6; z < zb - 2; z += 14) bench(1075.4, z, Math.PI / 2, 0.24);
        for (let z = za + 10; z < zb - 2; z += 24) lamp(1074.9, z, 0.24);
      }
      for (const [z, ry, len, col] of [[-22, 0.05, 4.8, 'woodDark'], [-30, -0.04, 4.2, 'wood'], [-52, 0.02, 5.2, 'plasterRed'], [-70, 0.06, 4.4, 'woodDark'], [24, 0, 4.6, 'wood'], [32, 0.03, 5.0, 'woodDark'], [72, -0.05, 4.4, 'wood'], [96, 0.02, 5.4, 'plasterBlue'], [120, 0, 4.2, 'woodDark'], [170, 0.04, 4.8, 'wood']]) {
        skiff(1081.6, z, ry, len, col); B.box(1079.9, -1.3, z - 0.06, 1081.2, -1.24, z + 0.06, 'burlap', { collide: false, cast: false });
        B.column(1079.2, z + len / 2 + 0.6, -3.5, 3.4, 0.14, 'bark', false);
      }
      for (const [za, zb] of [[-200, 40], [60, 146], [154, 200]]) {
        B.box(1114.1, 0.15, za, 1117.2, 0.24, zb, 'wood', { tag: 'walk', cast: false });
        for (let z = za + 3; z < zb - 1; z += 7) bollard(1114.5, z, 0.24);
        for (let z = za + 6; z < zb - 2; z += 14) bench(1116.4, z, -Math.PI / 2, 0.24);
        for (let z = za + 12; z < zb - 2; z += 24) lamp(1116.9, z, 0.24);
      }
      for (const [z, ry, len, col] of [[-20, 0.03, 4.8, 'woodDark'], [-44, -0.02, 5.2, 'wood'], [20, 0.04, 4.4, 'plasterRed'], [80, 0, 4.6, 'woodDark'], [112, 0.05, 5.0, 'wood'], [176, 0, 4.4, 'woodDark']]) {
        skiff(1110.4, z, ry, len, col); B.column(1112.8, z + len / 2 + 0.6, -3.5, 3.4, 0.14, 'bark', false);
      }
      B.box(1066, 0.15, -24, 1074.6, 0.2, -15.5, 'pavers', { tag: 'walk', cast: false });
      B.box(1066, 0.15, 15.5, 1074.6, 0.2, 24, 'pavers', { tag: 'walk', cast: false });
      for (const z of [-20, 20]) { bench(1070, z, z < 0 ? 0 : Math.PI, 0.2); }
      for (const [x, z] of [[1067.5, -22.5], [1067.5, 22.5]]) { B.box(x - 0.8, 0.2, z - 0.8, x + 0.8, 0.75, z + 0.8, 'ashlar', { collide: true }); const lf = new THREE.IcosahedronGeometry(0.9, 1); lf.scale(1, 0.8, 1); lf.translate(x, 1.3, z); B.addGeo(lf, 'leaf'); }
      B.spot({ kind: 'view', key: 'kingsbridge', x: 1078, y: 1.2, z: -10.5, r: 2.2, room: 'district', label: "King's Bridge and the Esopus Waterfront" });
    }
    // the east bank promenade
    B.box(E.river1 + 2, -0.3, -300, 1121, 0.15, 300, 'pavers', { tag: 'walk', cast: false });
    out.wharf = { x: E.river0 - 4, z: 0 };
    out.flood = buildFlood(B, M, E, out.river);
    // ---- Esopus, the whole town: the east bank downtown over Kings Bend Bridge, and the streets behind Main on the
    // west bank, all in Nieuw Oranje's step gables. The agencies people write to you about have their doors here.
    {
      const civic = [
        { block: '0,4', kind: 'agency', key: 'agency:federal', label: 'The Federal Building', sign: 'FEDERAL BUILDING', face: 1, sub: 'The State Department (passports and visas), the Treasury pension office, the relief office, the Army engineers', agencies: ['the State Department', 'the Treasury pension office', 'the relief office', 'the Army engineers'] },
        { block: '2,4', kind: 'agency', key: 'agency:county', label: 'The County Building', sign: 'COUNTY OF NIEUW ORANJE', face: 1, sub: 'The water board, the clinic, the school board, the state highway office, the town clerk', agencies: ['the county water board', 'the county clinic', 'the school board', 'the state highway office', 'the town clerk'] },
        { block: '1,4', kind: 'agency', key: 'agency:labour', label: 'The Labour Exchange', sign: 'LABOUR EXCHANGE', face: 1, sub: 'Work found, wages argued, the jobs board', agencies: ['the labour exchange'] },
        { block: '1,5', kind: 'hospital', key: 'hospital:esopus-general', label: 'Esopus General Hospital', sign: 'ESOPUS GENERAL HOSPITAL', face: -1, sub: 'The teaching hospital: wards, surgery, and the dispensary' },
        { block: '2,5', kind: 'agency', key: 'agency:power', label: 'Esopus Power & Light', sign: 'ESOPUS POWER & LIGHT', face: -1, sub: 'The power company', agencies: ['the power company'] },
        { block: '0,5', kind: 'square', label: 'Kings Bend Square' },
        { block: '3,4', kind: 'church', key: 'church:willibrord', label: "St. Willibrord's", sign: "ST. WILLIBRORD'S", face: 1, sub: 'Mass at seven and at noon' },
        { block: '1,6', kind: 'stadium', key: 'stadium:esopus', label: 'Kings Bend Ground', sign: 'KINGS BEND GROUND', face: 1, sub: 'The home of the Nieuw Oranje Kings; rallies and meetings when the League is away' },
        { block: '3,6', kind: 'cinema', key: 'cinema:rex', label: 'Cinema Rex', sign: 'CINEMA REX', face: 1, sub: 'Kings Bend Pictures: a new picture every week' },
        { block: '3,5', kind: 'station', key: 'station:esopus', label: 'Esopus Union Station', sign: 'UNION STATION', face: -1, sub: 'Trains to every state capital in the Republic' },
      ];
      const T = [
        buildTown(B, M, { name: 'Esopus East', style: 'dutch_gable', seed: 541, xs: [1130, 1186, 1242, 1298, 1354], zs: [-250, -200, -150, -100, -50, 0, 50, 100, 150, 200, 250], main: 0, streetNames: { z: { 0: 'Front Street', 50: 'Water Street', '-50': 'Kings Street', 150: 'Bleeker Street' }, x: { 1130: 'Quay Avenue' } }, floors: [3, 6], civic }),
        buildTown(B, M, { name: 'Esopus South', style: 'dutch_gable', seed: 542, xs: [884, 940, 996, 1066], zs: [50, 100, 150, 200, 250], main: 50, streetNames: { z: { 50: 'Water Street', 150: 'Bleeker Street' } }, floors: [3, 4] }),
        buildTown(B, M, { name: 'Esopus North', style: 'dutch_gable', seed: 543, xs: [884, 940, 986], zs: [-250, -200, -150, -100, -50], main: -50, floors: [2, 4] }),
        buildTown(B, M, { name: 'Esopus Heights', style: 'dutch_gable', seed: 544, xs: [1000, 1066], zs: [-250, -180], floors: [2, 3], civic: [
          { block: '0,0', kind: 'school', key: 'school:esopus', label: 'The Esopus Common School', sign: 'ESOPUS COMMON SCHOOL', face: 1, sub: 'At the top of Elm Street. Classes nine till three, Monday to Friday' }] }),
      ];
      for (const t of T) if (t.flag) { out.flags.push(t.flag); P.addCyl(t.flag.x, t.flag.z, 0.2, 0, t.flag.h, 'pole'); }
      out.towns = T; out.agencies = {}; out.stadium = T.find((t) => t.stadium)?.stadium || null;
      for (const t of T) for (const tr of t.trees) out.trees.push({ x: tr.x, y: tr.y, z: tr.z, s: (tr.s || 1) * (tr.street ? 0.85 : 1), kind: tr.street ? 2 + (Math.abs(Math.round(tr.x + tr.z)) % 2) : undefined });
      for (const t of T) { for (const sp of t.spots) B.spot({ ...sp, room: 'district' }); Object.assign(out.agencies, t.pois); out.traffic.push(...t.traffic.slice(0, 3)); t.lamps.forEach((l, k) => { if (k % 2 === 0) B.light(l.x, 3.6, l.z, 0xffcf8a, 16, 15, 'street'); }); }
      for (const c of civic) if (c.agencies) for (const a of c.agencies) out.agencies[a] = { ...(out.agencies[c.key] || {}), key: c.key, label: c.label };
      const PLc = B.places || { shops: [], homes: [] }, nd = (id) => B.nodes.get(id);
      const crowdDoors = [...T.flatMap((t) => t.doors || []), ...PLc.shops.map((sh) => nd(sh.p.replace(/:p$/, ':o'))).filter(Boolean).map((q) => ({ x: q.x, z: q.z, k: 'shop' })), ...PLc.homes.map((h) => nd(h.s)).filter(Boolean).map((q) => ({ x: q.x, z: q.z, k: 'home' }))];
      out.crowd = [{ name: 'esopus', doors: crowdDoors, lanes: [...T.flatMap((t) => t.lanes), [892, -12, 1070, -12], [892, 12, 1070, 12], [1015, -160, 1015, -14], [1033, -160, 1033, -14], [1114, -290, 1114, 290], [1118, -290, 1118, 290], [1080, 43, 1112, 43], [1080, 57, 1112, 57], [1080, 150, 1112, 150]], bounds: { x0: 870, x1: 1420, z0: -300, z1: 300 } }];
    }
    B.room('district', 'Esopus', 'Nieuw Oranje, seventh district', E.x0 - 20, -300, 1420, 300, -6, 60, { indoor: false, reverb: 0.05, surface: 'stone' });
    B.node('esW', 892, 0.15, -12); B.node('esM', 980, 0.15, -12); B.node('esE', 1060, 0.15, -12); B.node('esElm', 1024, 0.15, -12);
    B.node('esW2', 892, 0.15, 12); B.node('esM2', 980, 0.15, 12); B.node('esE2', 1060, 0.15, 12);
    B.node('elm1', 1024, 0.15, -80); B.node('elm2', 1024, 0.15, -140); B.node('wharf', E.river0 - 6, 0.6, 0);
    B.link('esW', 'esM', 'esElm', 'esE', 'wharf', 'esE2', 'esM2', 'esW2'); B.link('esElm', 'elm1', 'elm2'); B.link('esW', 'esW2');
    // every shop door and every house door is on the walking graph, so people go in by the door
    { const P0 = B.places || { shops: [], homes: [] }, north = ['esW', 'esM', 'esElm', 'esE'], south = ['esW2', 'esM2', 'esE2'];
      for (const sh of P0.shops) { const pn = B.nodes.get(sh.p), L = (sh.side < 0 ? north : south).map((k) => B.nodes.get(k)).filter(Boolean).sort((a, b) => Math.abs(a.x - pn.x) - Math.abs(b.x - pn.x)); if (L[0]) B.link(sh.p, L[0].id); }
      const elm = P0.homes.map((h) => h.s).sort((a, b) => B.nodes.get(b).z - B.nodes.get(a).z); if (elm.length) B.link('esElm', ...elm); }
    out.esopusSpawn = { x: 960, y: 0.15, z: 0 };
    out.parking.push({ x: 935, z: 3.2, yaw: Math.PI / 2 }, { x: 1040, z: -3.2, yaw: -Math.PI / 2 });
  }

  // posted limits where the law changes: leaving the Capitol gates (80 on the avenue), coming back to them (30), and
  // either side of the Esopus town line (50 in the town, 80 out of it). A white disc in a red ring on a grey post,
  // facing the drivers it is meant for (traffic keeps right)
  { const disc = {}, plate = (n) => disc[n] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      x.fillStyle = '#c8241c'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.fillStyle = '#f6f3ea'; x.beginPath(); x.arc(128, 128, 96, 0, 7); x.fill();
      x.fillStyle = '#141414'; x.font = '700 112px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 128, 136);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, transparent: true, alphaTest: 0.5 }); })();
    const post = (x, z, n, ry) => {
      const pg = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8); pg.translate(x, 1.3, z); B.addGeo(pg, 'iron'); P.addCyl?.(x, z, 0.08, 0, 2.6, 'post');
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), plate(n)); d.position.set(x, 2.35, z); d.rotation.y = ry; d.userData.zone = 'out'; B.extra.push(d);
      const bk = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28), M.iron); bk.position.set(x - Math.sin(ry) * 0.01, 2.35, z - Math.cos(ry) * 0.01); bk.rotation.y = ry + Math.PI; bk.userData.zone = 'out'; B.extra.push(bk);
    };
    post(RX1 + 8, 8.6, 80, -Math.PI / 2); post(RX1 + 18, -8.6, 30, Math.PI / 2);
    post(884, 8.6, 50, -Math.PI / 2); post(872, -8.6, 80, Math.PI / 2);
    for (const [x, z, ry] of [[RX0 + 20, RZ1 - 13.5, 0], [RX1 - 20, RZ0 + 13.5, Math.PI], [RX0 + 13.5, RZ0 + 20, -Math.PI / 2], [RX1 - 13.5, RZ1 - 20, Math.PI / 2]]) post(x, z, 30, ry);
  }
  // street lights along the avenue
  for (let x = 176; x < 330; x += 24) { lamp(x, -8.5); lamp(x + 12, 8.5); }
  for (let x = RX0 + 10; x < RX1 - 10; x += 26) { lamp(x, RZ0 + 14); lamp(x, RZ1 - 14); }
  for (let z = RZ0 + 24; z < RZ1 - 20; z += 26) { lamp(RX0 + 14, z); lamp(RX1 - 14, z); }

  // pedestrian routes (sidewalk loops)
  out.peds.push([[RX0 + 14, RZ0 + 14], [RX1 - 14, RZ0 + 14], [RX1 - 14, RZ1 - 14], [RX0 + 14, RZ1 - 14]]);
  out.peds.push([[60, -36], [128, -36], [128, 36], [60, 36]]);
  out.peds.push([[892, -12], [1070, -12], [1070, 12], [892, 12]]);
  out.peds.push([[176, -8], [320, -8], [320, 8], [176, 8]]);
  // ---------------- every street meets another ----------------
  // The grids were laid block by block, each paving only its own top and left street, so the outer rows stopped short of
  // the ring road, the avenue and each other. Propose every grid line whole; pave only the stretches nothing already
  // paves, never through a building or water, and only where the new stretch joins road to road (no dead ends).
  {
    const BLOCK = new Set(['building', 'wall', 'quay', 'canalbed', 'riverbed', 'water', 'column', 'stair', 'porch', 'wharf']);
    const tmpQ = [], NOGO = [[RX0 + RW, RZ0 + RW, RX1 - RW, RZ1 - RW], [-96, 96, 32, 226], [208, -56, 256, -4]];
    const join = (x0, z0, x1, z1) => {
      const alongX = x1 - x0 >= z1 - z0, lo = alongX ? x0 : z0, hi = alongX ? x1 : z1, w0 = alongX ? z0 : x0, w1 = alongX ? z1 : x1;
      const paved = [], blocked = [];
      for (const k of P.query(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, tmpQ)) {
        if (k.t === 1) continue;
        const a0 = alongX ? k.x0 : k.z0, a1 = alongX ? k.x1 : k.z1, b0 = alongX ? k.z0 : k.x0, b1 = alongX ? k.z1 : k.x1;
        if (a1 <= lo || a0 >= hi || b1 <= w0 || b0 >= w1) continue;
        if (k.tag === 'road' || k.tag === 'bridge') { if (Math.min(b1, w1) - Math.max(b0, w0) >= (w1 - w0) * 0.8) paved.push([Math.max(lo, a0), Math.min(hi, a1)]); }
        else if (BLOCK.has(k.tag) && k.y1 > 0.2 && k.y0 < 3 && Math.min(b1, w1) - Math.max(b0, w0) > (w1 - w0) * 0.25) blocked.push([Math.max(lo, a0 - 1), Math.min(hi, a1 + 1)]);
      }
      // ground that is not the street's to take: the Capitol grounds inside the ring, the Cannon building, the Residence
      for (const [nx0, nz0, nx1, nz1] of NOGO) { if (nx1 <= x0 || nx0 >= x1 || nz1 <= z0 || nz0 >= z1) continue; blocked.push(alongX ? [Math.max(lo, nx0), Math.min(hi, nx1)] : [Math.max(lo, nz0), Math.min(hi, nz1)]); }
      // walk the line: each run of open ground between two paved stretches becomes road
      const ev = [...paved.map(([a, b]) => ({ a, b, k: 'p' })), ...blocked.map(([a, b]) => ({ a, b, k: 'b' }))].sort((p1, p2) => p1.a - p2.a);
      let t = lo, prev = 'edge';
      const flush = (end, next) => { if (end - t >= 1.5 && prev === 'p' && next === 'p') (alongX ? road(t, z0, end, z1) : road(x0, t, x1, end)); };
      for (const e of ev) { if (e.a > t) flush(e.a, e.k); if (e.b > t) { t = e.b; prev = e.k; } else if (e.k === 'b') prev = 'b'; }
    };
    // the city grid: rows and columns 64 m apart, around the grounds, over the canal only at its bridges
    for (let g = -256; g <= 384; g += 64) { join(g - 32, -290, g - 26, 294); }
    for (let g = -256; g <= 320; g += 64) { join(-290, g - 32, 358, g - 26); }
    // Esopus: the quarters down to the avenue and the river road, and across to the hill road
    for (const x of [884, 940, 996]) join(x - 5, 4, x + 5, 56);      // Esopus South down to Front Street
    join(1058.5, 4, 1066, 56);                                              // and the river street, between the chandlery and the wharf
    for (const x of [884, 940, 986]) join(x - 5, -56, x + 5, -4);          // Esopus North down to Front Street
    join(980, -55, 1032, -45);                                              // North's bottom street across to the hill road
    join(1018, -190, 1030, -150);                                           // the hill road up to the Heights
  }
  try { buildMotorworks(B, M, out); } catch (e) { console.warn('motorworks', e); }
  awnBucket.forEach((gs, i) => { if (!gs?.length) return; const m = new THREE.Mesh(mergeGeometries(gs, false), awnMats[i]); m.castShadow = true; m.receiveShadow = true; m.userData.zone = 'out'; B.extra.push(m); });
  return out;
}
const D = (at, w = 2.2, h = 3.4) => ({ at, w, h });

// ---------------- the storm at Esopus ----------------
// High water over the wharf, a swollen river, sandbags along the quay, a pump, a fallen tree and loose planks.
// flood.set(k): k from 1 (the morning after the storm) down to 0 (the river back in its banks).
function floodMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x6a6450, roughness: 0.035, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, envMapIntensity: 1.7 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFT = weather.uTime; sh.uniforms.uFW = weather.uWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uFT; uniform float uFW; varying vec3 vFW;
      float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      // a line of dirty foam where the water thins out
      float fFoam = smoothstep(0.05, 0.26, vColor.a) * (1.0 - smoothstep(0.26, 0.6, vColor.a));
      fFoam = clamp(fFoam * (0.35 + 0.9 * fn(vFW.xz * 3.1 + vec2(uFT * 0.35, 0.0)) * fn(vFW.xz * 1.2 - uFT * 0.12)), 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb * 0.92, vec3(0.74, 0.71, 0.63), fFoam * 0.7);
      diffuseColor.a = max(diffuseColor.a, fFoam * 0.75 * opacity);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.75, fFoam);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 p = vFW.xz; float t = uFT; vec2 g = vec2(0.0);
        g += vec2(0.9, 0.44) * cos(dot(p, vec2(0.9, 0.44)) * 2.2 - t * 1.6) * 0.08;
        g += vec2(-0.3, 0.95) * cos(dot(p, vec2(-0.3, 0.95)) * 3.7 - t * 2.4) * 0.05;
        g += vec2(0.6, -0.8) * cos(dot(p, vec2(0.6, -0.8)) * 8.3 - t * 4.1) * 0.03;
        vec2 q = p * 1.7;
        vec2 cell = floor(q);
        vec2 f = fract(q) - 0.5;
        float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float ph = fract(t * 0.9 + h);
        vec2 d = f - (vec2(fract(h * 7.31), fract(h * 3.17)) - 0.5) * 0.4;
        float rr = length(d);
        float R = ph * 0.42;
        g += d / max(rr, 1e-3) * sin((rr - R) * 70.0) * (1.0 - ph) * smoothstep(0.06, 0.0, abs(rr - R)) * 0.25 * uFW;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1.0, -g.y)), 0.0)).xyz);
      }`);
  };
  m.customProgramCacheKey = () => 'flood';
  return m;
}

function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#efe9dc'; x.fillRect(0, 0, 128, 32); x.fillStyle = '#b3261e';
  for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 16, 32); x.lineTo(i * 16 + 8, 32); x.lineTo(i * 16 + 24, 0); x.lineTo(i * 16 + 16, 0); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildFlood(B, M, E, river) {
  const P = B.phys, r = rng(541), cols = [], grp = new THREE.Group(), holder = new THREE.Group();
  holder.add(grp); holder.userData.zone = 'out'; B.extra.push(holder);
  const surf = (x, z) => Math.max(0, P.groundAt(x, z, 2));

  // water standing on the river end of the wharf, with a ragged landward edge
  const edge = (z) => E.river0 - 6.4 + 1.3 * Math.sin(0.55 * z + 0.4) + 0.7 * Math.sin(1.6 * z + 1.1);
  const fx0 = E.river0 - 9, fx1 = E.river0 + 6, fz = 14;
  const sheetMat = floodMaterial();
  {
    const g = new THREE.PlaneGeometry(fx1 - fx0, fz * 2, 36, 56); g.rotateX(-Math.PI / 2);
    const A = g.attributes.position, col = new Float32Array(A.count * 4);
    for (let i = 0; i < A.count; i++) {
      const x = A.getX(i) + (fx0 + fx1) / 2, z = A.getZ(i);
      const a = Math.min(1, Math.max(0, (x - edge(z)) / 2.4));
      col.set([1, 1, 1, a * a * (3 - 2 * a)], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const sheet = new THREE.Mesh(g, sheetMat); sheet.position.set((fx0 + fx1) / 2, 0.628, 0); sheet.renderOrder = 2; sheet.receiveShadow = true;
    grp.add(sheet);
  }

  // sandbags: courses of bags, wider at the bottom
  const bags = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const bag = (x, y, z, ry) => {
    _q.setFromEuler(_e.set((r() - 0.5) * 0.08, ry + (r() - 0.5) * 0.16, (r() - 0.5) * 0.08));
    const k = 0.94 + r() * 0.12; bags.push(_m.compose(_p.set(x, y, z), _q, _s.set(k, 0.9 + r() * 0.2, k)).clone());
  };
  const wall = (axis, at, a0, a1, y0, courses) => {
    const len = Math.abs(a1 - a0), dir = Math.sign(a1 - a0), pitch = 0.58, n = Math.max(1, Math.floor(len / pitch));
    courses.forEach((w, k) => {
      const y = y0 + 0.08 + k * 0.145;
      for (let j = 0; j < w; j++) {
        const off = (j - (w - 1) / 2) * 0.31;
        for (let i = 0; i < n - (k % 2); i++) {
          const a = a0 + dir * (pitch / 2 + i * pitch + (k % 2) * pitch / 2);
          if (axis === 'z') bag(at + off, y, a, Math.PI / 2); else bag(a, y, at + off, 0);
        }
      }
    });
    const h = y0 + 0.17 + (courses.length - 1) * 0.145, hw = Math.max(...courses) * 0.155 + 0.02;
    cols.push(axis === 'z' ? P.addBox(at - hw, y0, Math.min(a0, a1), at + hw, h, Math.max(a0, a1), 'sandbag') : P.addBox(Math.min(a0, a1), y0, at - hw, Math.max(a0, a1), h, at + hw, 'sandbag'));
  };
  wall('z', E.river0 - 1.3, -15.6, -34, 0.15, [2, 2, 1]);
  wall('z', E.river0 - 1.3, 15.6, 34, 0.15, [2, 2, 1]);
  wall('x', 17.55, 969.4, 976.6, 0.15, [1, 1]);   // the Grain Exchange, either side of its door
  wall('x', 17.55, 981.4, 988.6, 0.15, [1, 1]);
  {
    const g = new THREE.CapsuleGeometry(0.15, 0.3, 3, 8); g.rotateZ(Math.PI / 2); g.scale(1, 0.55, 1);
    const im = new THREE.InstancedMesh(g, M.burlap, bags.length);
    bags.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
    grp.add(im);
  }

  // loose planks and broken branches left by the water
  const planks = [], sticks = [];
  for (const [x, z, ry, len] of [[E.river0 - 9.8, -9.5, 0.4, 2.4], [E.river0 - 2.5, -6.2, 1.3, 1.8], [E.river0 + 2, 3.5, 2.6, 2.2], [E.river0 - 7.2, 8.8, -0.7, 1.6],
    [E.river0 + 4, -11, 0.15, 2.6], [E.river0 - 1, 10.8, 1.9, 2.0], [E.river0 - 13.5, -16, 0.9, 2.0], [E.river0 - 19, 15.2, 2.2, 1.7], [E.river0 - 5.8, -22.5, 1.6, 2.3], [E.river0 - 9.5, 24, 0.3, 1.9]]) {
    const g = new THREE.BoxGeometry(0.22, 0.035, len); g.rotateZ((r() - 0.5) * 0.06); g.rotateY(ry); g.translate(x, surf(x, z) + 0.02, z); planks.push(g);
  }
  for (const [x, z, ry, len] of [[E.river0 - 15.5, -19.5, 0.5, 1.4], [E.river0 - 12, -24, 2.1, 1.1], [E.river0 - 21, -13, 1.2, 0.9], [E.river0 - 8, 4.2, 0.8, 1.0], [E.river0 - 25, 9.5, 2.6, 1.2], [E.river0 - 3.6, -27, 0.2, 1.6]]) {
    const g = new THREE.CylinderGeometry(0.022, 0.04, len, 5); g.rotateX(Math.PI / 2); g.rotateY(ry); g.translate(x, surf(x, z) + 0.04, z); sticks.push(g);
  }

  // a tree down on the green north of the street, roots in the air
  const bark = [], leaves = [], mud = [];
  {
    const bx = E.river0 - 6, bz = -41, yaw = -Math.PI / 2 + 0.2, s = Math.sin(yaw), c = Math.cos(yaw);
    const L = (lx, ly, lz) => new THREE.Vector3(bx + lx * c + lz * s, ly, bz - lx * s + lz * c);
    const piece = (g, list) => { g.rotateY(yaw); g.translate(bx, 0, bz); list.push(g); };
    { const g = new THREE.CylinderGeometry(0.12, 0.24, 6.4, 9); g.rotateX(Math.PI / 2 - 0.07); g.translate(0, 0.3 + 0.224, 3.2); piece(g, bark); }
    const limb = (at, d, len, r0) => {
      const g = new THREE.CylinderGeometry(r0 * 0.4, r0, len, 6), dir = new THREE.Vector3(...d).normalize();
      g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      g.translate(0, 0.3 + 0.07 * at, at); piece(g, bark);
    };
    limb(2.8, [-0.6, 0.25, 0.25], 1.1, 0.06); limb(3.6, [0.7, 0.5, 0.5], 1.6, 0.07); limb(4.6, [-0.8, 0.45, 0.45], 1.4, 0.06); limb(5.4, [0.3, 0.9, 0.3], 1.2, 0.05);
    for (const [x, y, z, rad] of [[0.5, 0.9, 6.7, 1.25], [-1.0, 0.7, 5.7, 1.05], [1.3, 0.75, 5.2, 0.95], [-0.3, 1.45, 7.6, 1.0], [0.1, 0.55, 4.7, 0.85], [1.6, 1.1, 7.2, 0.9], [-1.5, 1.1, 7.0, 0.85], [0.6, 1.7, 5.9, 0.8], [-0.7, 0.5, 8.3, 0.8]]) {
      const g = new THREE.IcosahedronGeometry(rad, 1), A = g.attributes.position, sd = r() * 10, v = new THREE.Vector3();
      for (let i = 0; i < A.count; i++) {
        v.set(A.getX(i), A.getY(i), A.getZ(i)); const n = v.clone().normalize();
        v.multiplyScalar(1 + 0.16 * Math.sin(n.x * 5.1 + sd) * Math.sin(n.y * 4.3 + sd * 2) * Math.sin(n.z * 6.7 + sd));
        A.setXYZ(i, v.x, v.y * 0.75, v.z);
      }
      g.computeVertexNormals(); g.translate(x, y, z); piece(g, leaves);
    }
    { const g = new THREE.CylinderGeometry(1.25, 1.35, 0.4, 11); g.rotateX(Math.PI / 2); g.translate(0, 0.9, -0.15); piece(g, mud); }
    { const g = new THREE.CircleGeometry(1.4, 14); g.rotateX(-Math.PI / 2); g.translate(0, 0.012, -1.3); piece(g, mud); }
    for (const t of [0.7, 1.9, 3.1, 4.3, 5.5]) { const p = L(0, 0, t); cols.push(P.addBox(p.x - 0.28, 0, p.z - 0.28, p.x + 0.28, 0.5 + 0.07 * t, p.z + 0.28, 'tree')); }
    { const p = L(0, 0, -0.15); cols.push(P.addCyl(p.x, p.z, 1.0, 0, 2.2, 'tree')); }
  }

  // a pump on the wharf, its hose over the rail into the river
  const red = [], iron = [], rubber = [];
  const px = E.river0 - 6.5, pz = 12.3;
  { const g = new THREE.BoxGeometry(0.95, 0.5, 0.6); g.translate(px, 0.6 + 0.37, pz); red.push(g); }
  { const g = new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12); g.rotateZ(Math.PI / 2); g.translate(px - 0.05, 0.6 + 0.78, pz); red.push(g); }
  for (const [dx, dz] of [[-0.5, -0.33], [0.5, -0.33], [-0.5, 0.33], [0.5, 0.33]]) { const g = new THREE.BoxGeometry(0.04, 0.62, 0.04); g.translate(px + dx, 0.6 + 0.31, pz + dz); iron.push(g); }
  for (const dz of [-0.33, 0.33]) { const g = new THREE.BoxGeometry(1.04, 0.04, 0.04); g.translate(px, 0.6 + 0.62, pz + dz); iron.push(g); }
  { const g = new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6); g.translate(px - 0.32, 0.6 + 0.95, pz - 0.12); iron.push(g); }
  {
    const pts = [[px + 0.48, 0.72, pz], [px + 1.6, 0.64, pz + 0.55], [E.river0, 0.645, pz + 0.75], [E.river0 + 4.6, 0.66, pz + 0.6], [E.river0 + 5.7, 1.2, pz + 0.6],
      [E.river0 + 6.0, 1.68, pz + 0.6], [E.river0 + 6.35, 1.2, pz + 0.6], [E.river0 + 6.6, 0.2, pz + 0.6], [E.river0 + 6.8, -0.8, pz + 0.6]].map(a => new THREE.Vector3(...a));
    rubber.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.05, 6, false));
  }
  cols.push(P.addBox(px - 0.55, 0.6, pz - 0.38, px + 0.55, 1.6, pz + 0.38, 'prop'));

  // sawhorses at the landward end: HIGH WATER
  const stripes = new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.6 });
  const signM = new THREE.MeshStandardMaterial({ map: signTexture(['HIGH WATER', 'County of Nieuw Oranje'], { w: 512, h: 160, size: 66, bg: '#d9b62c', fg: '#16130e', font: 'Arial, sans-serif' }), roughness: 0.55 });
  const wood = [], bars = [], boards = [];
  for (const sz of [-12.6, 12.6]) {
    const sx = E.river0 - 13.2;
    { const g = new THREE.BoxGeometry(0.08, 0.16, 1.5); g.translate(sx, 0.6 + 0.98, sz); bars.push(g); }
    for (const dz of [-0.62, 0.62]) for (const side of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, 1.02, 0.05); g.rotateZ(side * 0.22); g.translate(sx + side * 0.11, 0.6 + 0.48, sz + dz); wood.push(g); }
    for (const face of [-1, 1]) { const g = new THREE.PlaneGeometry(1.3, 0.42); g.rotateY(face * Math.PI / 2); g.translate(sx + face * 0.045, 0.6 + 1.35, sz); boards.push(g); }
    { const g = new THREE.BoxGeometry(0.06, 0.46, 1.34); g.translate(sx, 0.6 + 1.35, sz); wood.push(g); }
    cols.push(P.addBox(sx - 0.3, 0.6, sz - 0.75, sx + 0.3, 1.8, sz + 0.75, 'prop'));
  }

  const mudMat = new THREE.MeshStandardMaterial({ color: 0x3b2f23, roughness: 1 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.65 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xa63a24, roughness: 0.45, metalness: 0.25 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x587c3e, roughness: 0.85 });
  for (const [list, mat] of [[planks, M.wood], [sticks, M.bark], [bark, M.bark], [leaves, leafMat], [mud, mudMat], [red, pumpMat], [iron, M.iron], [rubber, rubberMat], [wood, M.woodDark], [bars, stripes], [boards, signM]]) {
    if (!list.length) continue;
    const g = mergeGeometries(list, false); if (!g) continue;
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mat !== signM; mesh.receiveShadow = true; grp.add(mesh);
  }

  // crates from the Grain Exchange, knocked about by the water: main.js makes them props you can kick
  const crates = [[-11, -11.6, 0.2], [-9.7, -12.3, 0.75], [-2.4, -9.8, 1.1], [1.5, -4.2, 0.4], [3.2, 6.6, 1.3], [-1.6, 9.4, 0.1], [-10.4, 10.6, 0.5], [4.4, -12.4, 0.9]]
    .map(([dx, z, ry]) => ({ x: E.river0 + dx, y: 0.6, z, ry }));

  let level = -1;
  return {
    crates, edge,
    get level() { return level; },
    set(k) {
      k = Math.max(0, Math.min(1, k)); level = k;
      river.position.y = -1.4 + 1.2 * k;
      grp.visible = k > 0.12;
      sheetMat.opacity = 0.9 * Math.min(1, k * 1.6);
      for (const c of cols) c.on = k > 0.12;
    },
    // is a point standing in the water on the wharf?
    wet(p) { return level > 0.3 && Math.abs(p.z) < fz && p.x > edge(p.z) + 0.8 && p.x < fx1 && p.y > 0.45 && p.y < 0.9; },
  };
}

// ---------------- the Academy: its own building, west of the Capitol ring ----------------
// A stone hall on a podium: a portico of six columns under a pediment facing the ring road, a dome over the reading room.
// Inside, two tiers of bookcases, long reading tables with green lamps, an armillary sphere, the blackboard, and the
// Academy's desk, where what the Republic is working out can be read and funded.
function buildAcademy(B, P, out) {
  const X0 = -214, X1 = -186, Z0 = -20, Z1 = 20, Y = 1.35, H = 9;
  // podium, with its steps down to the forecourt
  B.box(X0 - 2, 0.15, Z0 - 2, X1 + 1, Y - 0.012, Z1 + 2, 'ashlar');   // just under the hall's floor, so the two never fight for the same plane
  B.box(X1 + 1, 0.15, -10, X1 + 4.6, Y, 10, 'ashlar');
  B.stairs('x', X1 + 10.4, X1 + 4.6, -9, 9, 0.15, Y, 'ashlar');
  // the hall
  const sh = B.roomShell(X0, Z0, X1, Z1, Y, H, 'creamWall', { e: [D(0, 3.2, 4.6)] }, { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'woodDark', wainscotH: 1.0, cornice: 'giltSoft', trim: 'giltSoft' });
  // the stone outside it, the cornice, the roof and the dome
  B.box(X0 - 0.5, Y, Z0 - 0.5, X1 + 0.5, Y + H + 0.4, Z0, 'ashlar', { collide: false });
  B.box(X0 - 0.5, Y, Z1, X1 + 0.5, Y + H + 0.4, Z1 + 0.5, 'ashlar', { collide: false });
  B.box(X0 - 0.5, Y, Z0, X0, Y + H + 0.4, Z1, 'ashlar', { collide: false });
  B.box(X1, Y + 4.6, Z0, X1 + 0.5, Y + H + 0.4, Z1, 'ashlar', { collide: false });
  B.box(X1, Y, Z0, X1 + 0.5, Y + 4.6, -1.6, 'ashlar', { collide: false }); B.box(X1, Y, 1.6, X1 + 0.5, Y + 4.6, Z1, 'ashlar', { collide: false });
  B.box(X0 - 1.1, Y + H + 0.4, Z0 - 1.1, X1 + 1.1, Y + H + 1.1, Z1 + 1.1, 'ashlar', { collide: false });
  B.box(X0 - 0.6, Y + H + 1.1, Z0 - 0.6, X1 + 0.6, Y + H + 1.5, Z1 + 0.6, 'roofSlate', { collide: false });
  { const cx = (X0 + X1) / 2, top = Y + H + 1.5;
    const drum = new THREE.CylinderGeometry(7.2, 7.2, 3, 32, 1, true); drum.translate(cx, top + 1.5, 0); B.addGeo(drum, 'ashlar', false);
    const dome = new THREE.SphereGeometry(7.4, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(cx, top + 3, 0); B.addGeo(dome, 'roofCopper', false);
    const lan = new THREE.CylinderGeometry(0.9, 1.1, 2.2, 12); lan.translate(cx, top + 11.4, 0); B.addGeo(lan, 'ashlar', false);
    const ball = new THREE.SphereGeometry(0.5, 12, 8); ball.translate(cx, top + 13, 0); B.addGeo(ball, 'giltSoft', false);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; B.box(cx + Math.cos(a) * 7.25 - 0.4, top + 0.6, Math.sin(a) * 7.25 - 0.4, cx + Math.cos(a) * 7.25 + 0.4, top + 2.6, Math.sin(a) * 7.25 + 0.4, 'window', { collide: false, cast: false }); } }
  // tall windows down both long sides, inside and out
  for (let x = X0 + 3.5; x <= X1 - 3; x += 4.4) for (const [z, dz] of [[Z0 - 0.52, -1], [Z1 + 0.5, 1]]) {
    B.box(x - 0.9, Y + 2.6, z, x + 0.9, Y + 7.6, z + 0.04 * dz, 'window', { collide: false, cast: false });
    B.box(x - 1.1, Y + 7.6, z - 0.1 * (dz < 0 ? 1 : 0), x + 1.1, Y + 8.0, z + 0.12 * dz, 'ashlar', { collide: false, cast: false });
    const zi = dz < 0 ? sh.iz0 + 0.02 : sh.iz1 - 0.02; B.box(x - 0.9, Y + 5.0, zi, x + 0.9, Y + 7.6, zi + 0.02 * -dz, 'window', { collide: false, cast: false });
  }
  // the portico: six columns, the entablature, the pediment and the name
  const PX = X1 + 3.6;
  for (let z = -7.5; z <= 7.5; z += 3) B.column(PX, z, Y, 8.4, 0.5, 'marbleWall');
  B.box(X1 + 0.5, Y + 8.4, -9, PX + 0.9, Y + 9.6, 9, 'ashlar', { collide: false });
  { const sh2 = new THREE.Shape(); sh2.moveTo(-9.4, 0); sh2.lineTo(9.4, 0); sh2.lineTo(0, 2.7); sh2.closePath();
    const depth = PX + 0.9 - (X1 + 0.5), g = new THREE.ExtrudeGeometry(sh2, { depth, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(X1 + 0.5, Y + 9.6, 0); B.addGeo(g, 'ashlar', false);
    const rim = new THREE.ExtrudeGeometry((() => { const t = new THREE.Shape(); t.moveTo(-9.7, -0.05); t.lineTo(9.7, -0.05); t.lineTo(0, 2.95); t.closePath(); const h = new THREE.Path(); h.moveTo(-9.1, 0.12); h.lineTo(9.1, 0.12); h.lineTo(0, 2.5); h.closePath(); t.holes.push(h); return t; })(), { depth: 0.3, bevelEnabled: false });
    rim.rotateY(Math.PI / 2); rim.translate(PX + 0.9, Y + 9.6, 0); B.addGeo(rim, 'marbleWall', false); }
  B.box(X1 + 0.5, Y, -9, PX + 0.9, Y + 0.05, 9, 'marbleWall', { collide: false, cast: false });
  { const tex = signTexture(['THE ACADEMY'], { w: 1024, h: 128, bg: '#d9cfb8', fg: '#3a2f20', size: 72, font: 'Georgia, serif' });
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.1), m);
    pl.position.set(PX + 0.92, Y + 9.0, 0); pl.rotation.y = Math.PI / 2; B.extra.push(pl); }
  // bookcases in two tiers on the long walls, and either side of the blackboard
  for (let x = X0 + 2.2; x <= X1 - 2.6; x += 1.85) for (const [z, ry] of [[sh.iz0 + 0.22, 0], [sh.iz1 - 0.22, Math.PI]]) for (const y of [Y, Y + 2.42]) {
    if (y > Y && ((x - X0) % 4.4) < 0.2) continue;
    B.instance('shelf', G.shelf, 'woodDark', x, y, z, ry); B.instance('books', G.books, (Math.round(x) % 3) ? 'fabricRed' : 'leatherGreen', x, y, z, ry);
  }
  P.addBox(X0 + 1.2, Y, sh.iz0, X1 - 1.6, Y + 2.4, sh.iz0 + 0.45, 'shelf'); P.addBox(X0 + 1.2, Y, sh.iz1 - 0.45, X1 - 1.6, Y + 2.4, sh.iz1, 'shelf');
  B.box(X0 + 0.4, Y + 2.42, sh.iz0, X1 - 1.6, Y + 2.5, sh.iz0 + 0.6, 'woodDark', { collide: false }); B.box(X0 + 0.4, Y + 2.42, sh.iz1 - 0.6, X1 - 1.6, Y + 2.5, sh.iz1, 'woodDark', { collide: false });
  for (const z of [-11, -8.9, 8.9, 11]) { B.instance('shelf', G.shelf, 'woodDark', sh.ix0 + 0.22, Y, z, Math.PI / 2); B.instance('books', G.books, 'fabricRed', sh.ix0 + 0.22, Y, z, Math.PI / 2); }
  // the blackboard, with the morning's working still on it
  B.box(sh.ix0 + 0.02, Y + 1.0, -5.5, sh.ix0 + 0.1, Y + 3.6, 5.5, 'woodDark', { collide: false });
  { const tex = signTexture(['∇·E = ρ/ε₀     S = k log W     iħ ∂ψ/∂t = Ĥψ', 'P(A|B) = P(B|A)P(A)/P(B)     e^{iπ} + 1 = 0', 'What is a measurement?   —   Can experience be measured?'], { w: 2048, h: 512, bg: '#1f2a24', fg: '#e8e6dc', size: 64, font: 'Georgia, serif' });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); pl.position.set(sh.ix0 + 0.12, Y + 2.3, 0); pl.rotation.y = Math.PI / 2; B.extra.push(pl); out.academyBoard = pl; }
  // the Academy's desk, before the blackboard
  B.instance('bureau', G.desk, 'woodDark', X0 + 4.2, Y, 0, -Math.PI / 2, 1.6, 1, 1.4); P.addBox(X0 + 3.6, Y, -0.9, X0 + 4.8, Y + 0.8, 0.9, 'desk');
  B.box(X0 + 4.0, Y + 0.8, -0.5, X0 + 4.4, Y + 0.84, 0.2, 'paper', { collide: false, cast: false });
  B.spot({ kind: 'academy', x: X0 + 5.2, y: Y + 1.1, z: 0, r: 2.4, room: 'academy', label: 'The Academy: what the Republic is working out' });
  // three long reading tables with green lamps, chairs both sides
  out.academySeats = [];
  for (const z of [-8, 0, 8]) {
    if (z === 0) continue;
    const ax0 = X0 + 8, ax1 = X1 - 5;
    B.box(ax0, Y + 0.74, z - 0.75, ax1, Y + 0.8, z + 0.75, 'woodDark'); B.box(ax0 + 0.15, Y + 0.8, z - 0.6, ax1 - 0.15, Y + 0.81, z + 0.6, 'leatherGreen', { collide: false, cast: false });
    for (const x of [ax0 + 0.3, ax1 - 0.3, (ax0 + ax1) / 2]) for (const dz of [-0.6, 0.6]) B.box(x - 0.06, Y, z + dz - 0.06, x + 0.06, Y + 0.74, z + dz + 0.06, 'woodDark', { collide: false });
    P.addBox(ax0, Y, z - 0.75, ax1, Y + 0.8, z + 0.75, 'table');
    for (let x = ax0 + 0.9; x < ax1 - 0.5; x += 1.5) {
      for (const [dz, ry] of [[-1.15, 0], [1.15, Math.PI]]) { B.instance('chair', G.chair, 'leather', x, Y, z + dz, ry); out.academySeats.push(B.seat(x, Y + 0.46, z + dz, ry, 'academy', 'chair')); }
      if (Math.round((x - ax0) / 1.5) % 2 === 0) { B.box(x - 0.03, Y + 0.81, z - 0.03, x + 0.03, Y + 1.2, z + 0.03, 'brass', { collide: false, cast: false }); B.box(x - 0.24, Y + 1.2, z - 0.09, x + 0.24, Y + 1.32, z + 0.09, 'leatherGreen', { collide: false, cast: false }); }
    }
    B.light((ax0 + ax1) / 2, Y + 1.6, z, 0xffd9a0, 10, 7, 'academy');
  }
  // the armillary sphere in the middle of the room
  { const cx = -199, cy = Y + 2.2;
    B.box(cx - 0.6, Y, -0.6, cx + 0.6, Y + 0.25, 0.6, 'marbleWall'); B.box(cx - 0.12, Y + 0.25, -0.12, cx + 0.12, cy - 0.9, 0.12, 'giltSoft', { collide: false });
    P.addCyl(cx, 0, 0.7, Y, Y + 3, 'globe');
    for (const [rx, rz] of [[Math.PI / 2, 0], [0, 0], [Math.PI / 2, Math.PI / 2], [0.41, 0.3]]) { const t = new THREE.TorusGeometry(0.9, 0.03, 8, 48); t.rotateX(rx); t.rotateZ(rz); t.translate(cx, cy, 0); B.addGeo(t, 'giltSoft', false); }
    const e = new THREE.SphereGeometry(0.22, 16, 12); e.translate(cx, cy, 0); B.addGeo(e, 'carpetGreen', false); }
  // light: chandeliers down the room, daylight through the dome
  for (const x of [-207, -199, -191]) girandole(B, x, Y + H - 0.4, 0, 'academy', 1.1, 34, 18);
  B.light(-200, Y + H - 1, -10, 0xfff1dc, 18, 16, 'academy'); B.light(-200, Y + H - 1, 10, 0xfff1dc, 18, 16, 'academy');
  B.room('academy', 'The Academy', 'Where the Republic asks its questions', X0, Z0, X1, Z1, Y, Y + H, { reverb: 0.5, surface: 'wood', pri: 2 });
  B.room('academyPortico', 'The Academy', 'On the steps', X1, -10, X1 + 11, 10, 0.1, Y + 9, { indoor: false, reverb: 0.15, surface: 'stone', pri: 1 });
  B.node('acSt', X1 + 12, 0.15, 0); B.node('acD', X1 + 2.5, Y, 0); B.node('ac1', X1 - 3, Y, 0); B.node('ac2', -199, Y, -4); B.node('ac3', -199, Y, 4); B.node('ac4', X0 + 6, Y, 0);
  B.node('acNE', X1 - 3.5, Y, -11.5); B.node('acSE', X1 - 3.5, Y, 11.5); B.node('ac5', -199, Y, -11.5); B.node('ac6', -199, Y, 11.5); B.node('ac7', X0 + 6, Y, -11.5); B.node('ac8', X0 + 6, Y, 11.5);
  B.link('acSt', 'acD', 'ac1', 'ac2', 'ac4', 'ac3', 'ac1'); B.link('ac1', 'acNE', 'ac5', 'ac7', 'ac4'); B.link('ac1', 'acSE', 'ac6', 'ac8', 'ac4');
  out.academy = { door: { x: X1 + 2.5, y: Y, z: 0 }, street: { x: X1 + 12, y: 0.15, z: 0 }, desk: { x: X0 + 5.2, y: Y, z: 0 }, y: Y };
}
