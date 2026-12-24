// The Military College, off the River Road between the capital and Esopus. A brick wall round a square of ground;
// in it, through a stone gatehouse with a sentry box either side, an avenue to the parade ground. Across the top of
// the square stands the Hall: red brick dressed in stone, battlemented, a square clock tower over the door, and the
// broad steps down from that door are the saluting base, between two flagstaffs and two old field guns. A barracks
// block runs down each side of the square; behind the Hall, the assault course on its loop of beaten earth.
// (Built here, with the city; what happens in it is game/college.js.)
import * as THREE from 'three';
import { G as FURN, signTexture } from './furniture.js';
import { buildCollegeAnnex, collegeAnnexClear } from './collegeoffice.js';
import { dressCollege } from './navalcampus.js';
import { buildCollegeChapel } from './collegechapel.js';
import { buildCollegeHalls } from './collegehalls.js';

export const COLLEGE = {
  x0: 538, x1: 692, z0: -238, z1: -60,                   // inside the wall
  gx: 615,                                                 // the gate, the avenue, the tower: one line
  sq: { x0: 576, x1: 654, z0: -131, z1: -78 },             // the parade ground
  hall: { x0: 579, x1: 651, z0: -162, z1: -140 },
  tower: { x0: 609, x1: 621, z0: -149.5, z1: -137.5 },
  landing: { x0: 608.5, x1: 621.5, z0: -137.5, z1: -134.4, y: 0.9 },
  course: { x0: 565, x1: 665, z0: -234, z1: -178 },   // JAP-60: shifted 6 m north, clear of the Command Building south wing (north face z -172.5) and of the stadium wall (z -238)
};
// what to keep clear of trees and hay when the fields are sown (with a margin), and the drive down to the road
export const collegeClear = (x, z) => collegeAnnexClear(x, z) || (x > COLLEGE.x0 - 5 && x < COLLEGE.x1 + 5 && z > COLLEGE.z0 - 5 && z < COLLEGE.z1 + 5) || (x > 603 && x < 627 && z > -64 && z < -6);

export function buildCollege(B, out, { tree, lamp }) {
  const P = B.phys, K = COLLEGE, gx = K.gx;
  const nc = { collide: false }, ncn = { collide: false, cast: false };
  // ---------------- the drive from the road, and the avenue inside the gate
  B.box(gx - 4, -0.3, -61.6, gx + 4, 0.03, -7.6, 'gravel', { tag: 'road', cast: false });
  B.box(gx - 4, -0.3, -78, gx + 4, 0.03, -61.6, 'gravel', { tag: 'road', cast: false });
  for (const sx of [-1, 1]) { B.box(gx + sx * 4 - 0.12, -0.3, -78, gx + sx * 4 + 0.12, 0.1, -7.6, 'ashlar', { tag: 'walk', cast: false }); }
  for (const z of [-20, -29, -38, -47]) { tree(gx - 9.5, z, 1.15); tree(gx + 9.5, z, 1.15); }
  for (const z of [-66, -73]) { tree(gx - 10, z, 1.0); tree(gx + 10, z, 1.0); }
  for (const z of [-30, -50]) { lamp(gx - 5.2, z); lamp(gx + 5.2, z); }
  lamp(gx - 5.2, -70); lamp(gx + 5.2, -70);

  // ---------------- the wall round it all: brick, a stone coping, a pier every six metres
  const wallSeg = (x0, z0, x1, z1) => {
    const t = 0.25, alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    if (alongX) { B.box(x0, 0, z0 - t, x1, 1.6, z0 + t, 'brick'); B.box(x0, 1.6, z0 - t - 0.06, x1, 1.72, z0 + t + 0.06, 'ashlar', nc); for (let x = x0; x <= x1 + 0.01; x += 6) B.box(x - 0.35, 0, z0 - 0.35, x + 0.35, 1.95, z0 + 0.35, 'brick', nc); }
    else { B.box(x0 - t, 0, z0, x0 + t, 1.6, z1, 'brick'); B.box(x0 - t - 0.06, 1.6, z0, x0 + t + 0.06, 1.72, z1, 'ashlar', nc); for (let z = z0; z <= z1 + 0.01; z += 6) B.box(x0 - 0.35, 0, z - 0.35, x0 + 0.35, 1.95, z + 0.35, 'brick', nc); }
  };
  wallSeg(K.x0, K.z1, gx - 8, K.z1); wallSeg(gx + 8, K.z1, K.x1, K.z1);
  // JAP-60: the north wall is split for a grand open archway from the college grounds into the Collegiate Stadium
  { const G0 = gx - 4.2, G1 = gx + 4.2, t = 0.25, ncA = { collide: false };
    wallSeg(K.x0, K.z0, G0, K.z0); wallSeg(G1, K.z0, K.x1, K.z0);
    const zc = K.z0, spring = 3.4, r = 4.2, top = 8.6;   // JAP-60: crown (spring + r = 7.6) must stay below top, or the outline crosses itself and the opening is filled
    const sh = new THREE.Shape(); sh.moveTo(G0 - 0.6, 0); sh.lineTo(G0, 0); sh.lineTo(G0, spring); sh.absarc(gx, spring, r, Math.PI, 0, true); sh.lineTo(G1, 0); sh.lineTo(G1 + 0.6, 0); sh.lineTo(G1 + 0.6, top); sh.lineTo(G0 - 0.6, top); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * t + 0.3, bevelEnabled: false, curveSegments: 24 });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
    g.translate(0, 0, zc - t - 0.15); B.addGeo(g, 'brick', true);
    // stone archivolt ring and keystone around the arch, on both faces
    for (const sz of [-1, 1]) { const zf = zc + sz * (t + 0.16);
      const ring = new THREE.Shape(); ring.moveTo(gx - r - 0.45, spring); ring.absarc(gx, spring, r + 0.45, Math.PI, 0, true); ring.lineTo(gx + r, spring); ring.absarc(gx, spring, r, 0, Math.PI, false); ring.closePath();
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.08, bevelEnabled: false, curveSegments: 24 }); rg.translate(0, 0, sz > 0 ? zf : zf - 0.08); B.addGeo(rg, 'ashlar', false);
      for (const sx of [-1, 1]) B.box(gx + sx * (r + 0.22) - 0.3, 0, zf - (sz > 0 ? 0 : 0.08), gx + sx * (r + 0.22) + 0.3, spring + 0.05, zf + (sz > 0 ? 0.08 : 0), 'ashlar', ncA);
      B.box(gx - 0.4, spring + r - 0.1, zf - (sz > 0 ? 0 : 0.1), gx + 0.4, spring + r + 0.75, zf + (sz > 0 ? 0.1 : 0), 'ashlar', ncA);
    }
    // brick piers with stone plinths and caps flanking the passage
    for (const sx of [-1, 1]) { const px = gx + sx * (r + 1.05);
      B.box(px - 0.55, 0, zc - 0.6, px + 0.55, 0.5, zc + 0.6, 'ashlar', ncA);
      B.box(px - 0.45, 0.5, zc - 0.5, px + 0.45, top - 0.2, zc + 0.5, 'brick', ncA);
      B.box(px - 0.62, top - 0.2, zc - 0.66, px + 0.62, top + 0.15, zc + 0.66, 'ashlar', ncA); }
    // stone lintel band and cornice over the arch
    B.box(G0 - 1.9, top, zc - 0.45, G1 + 1.9, top + 0.32, zc + 0.45, 'ashlar', ncA);
    B.box(G0 - 2.1, top + 0.32, zc - 0.55, G1 + 2.1, top + 0.5, zc + 0.55, 'ashlar', ncA);
    // collision only on the wall above the arch and the piers outside the opening: the passage itself is open
    P.addBox(G0 - 0.6, spring + r, zc - t - 0.15, G1 + 0.6, top, zc + t + 0.15, 'wall');
    for (const sx of [-1, 1]) { const px = gx + sx * (r + 1.05); P.addBox(px - 0.62, 0, zc - 0.66, px + 0.62, top + 0.15, zc + 0.66, 'pier'); }
  }
  wallSeg(K.x0, K.z0, K.x0, K.z1); wallSeg(K.x1, K.z0, K.x1, K.z1);

  // ---------------- the gatehouse: a round arch in dressed stone, a cornice, and the name over it
  {
    const W2 = 8, Hh = 10.4, r = 4, spring = 5.6, zf = -58.5, depth = 3;
    const sh = new THREE.Shape(); sh.moveTo(-W2, 0); sh.lineTo(-r, 0); sh.lineTo(-r, spring); sh.absarc(0, spring, r, Math.PI, 0, true); sh.lineTo(r, 0); sh.lineTo(W2, 0); sh.lineTo(W2, Hh); sh.lineTo(-W2, Hh); sh.lineTo(-W2, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 20 });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
    g.translate(gx, 0, zf - depth); B.addGeo(g, 'ashlar', true);
    P.addBox(gx - W2, 0, zf - depth, gx - r, Hh, zf, 'wall'); P.addBox(gx + r, 0, zf - depth, gx + W2, Hh, zf, 'wall');
    // rusticated quoins, the keystone, a cornice and a parapet with the name
    for (const sx of [-1, 1]) for (let y = 0; y < Hh - 0.3; y += 0.9) B.box(sx < 0 ? gx - W2 - 0.05 : gx + W2 - 0.55, y, zf - depth - 0.05, sx < 0 ? gx - W2 + 0.55 : gx + W2 + 0.05, y + 0.75, zf + 0.06, 'ashlar', nc);
    B.box(gx - 0.45, spring + r - 0.35, zf - depth - 0.06, gx + 0.45, spring + r + 0.5, zf + 0.1, 'ashlar', nc);
    B.box(gx - W2 - 0.4, Hh, zf - depth - 0.4, gx + W2 + 0.4, Hh + 0.5, zf + 0.4, 'ashlar', nc);
    B.box(gx - W2 + 0.2, Hh + 0.5, zf - depth + 0.2, gx + W2 - 0.2, Hh + 2.0, zf - 0.2, 'ashlar', nc);
    B.box(gx - W2, Hh + 2.0, zf - depth, gx + W2, Hh + 2.25, zf, 'ashlar', nc);
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.15), new THREE.MeshStandardMaterial({ map: signTexture(['THE MILITARY COLLEGE'], { w: 1024, h: 104, bg: '#cfc4ab', fg: '#2a2116', size: 70, font: 'Georgia, serif' }), roughness: 0.8 }));
    sgn.position.set(gx, Hh + 1.25, zf - 0.18); B.extra.push(sgn);
    const sgb = sgn.clone(); sgb.rotation.y = Math.PI; sgb.position.set(gx, Hh + 1.25, zf - depth + 0.18); B.extra.push(sgb);
    // the gates, folded back inside the arch: iron bars on a frame
    for (const sx of [-1, 1]) { const x = gx + sx * (r - 0.12); B.box(x - 0.05, 0.05, zf - depth + 0.1, x + 0.05, 3.2, zf - depth + 2.5, 'iron', nc); for (let z = zf - depth + 0.25; z < zf - depth + 2.45; z += 0.16) B.box(x - 0.02, 0.1, z - 0.015, x + 0.02, 3.1, z + 0.015, 'iron', ncn); }
    // a sentry box either side of the gate, facing the road, white with a slate roof
    for (const sx of [-1, 1]) {
      const x = gx + sx * 12, z = -57.2, hw = 0.75;
      B.box(x - hw, 0, z - hw, x - hw + 0.08, 2.5, z + hw, 'white'); B.box(x + hw - 0.08, 0, z - hw, x + hw, 2.5, z + hw, 'white'); B.box(x - hw, 0, z - hw, x + hw, 2.5, z - hw + 0.08, 'white');
      B.box(x - hw, 0, z - hw, x + hw, 0.1, z + hw, 'woodDark', nc);
      const rg = new THREE.ConeGeometry(1.2, 0.8, 4); rg.rotateY(Math.PI / 4); rg.translate(x, 2.9, z); B.addGeo(rg, 'roofSlate', true);
      B.box(x - hw - 0.04, 2.42, z + hw - 0.06, x + hw + 0.04, 2.52, z + hw + 0.02, 'ashlar', nc);
      for (const px of [x - hw - 0.02, x + hw - 0.1]) for (let k = 0; k < 5; k++) B.box(px, k * 0.5, z + hw - 0.1, px + 0.12, k * 0.5 + 0.5, z + hw + 0.02, k % 2 ? 'white' : 'black', ncn);   // the striped posts of its doorway
    }
  }

  // ---------------- the parade ground: tarmac, a white border, the markers' dots
  { const S = K.sq;
    B.box(S.x0, -0.3, S.z0, S.x1, 0.04, S.z1, 'asphalt', { tag: 'walk', cast: false });
    for (const [a, b, c, d] of [[S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z0 + 1.15], [S.x0 + 1, S.z1 - 1.15, S.x1 - 1, S.z1 - 1], [S.x0 + 1, S.z0 + 1, S.x0 + 1.15, S.z1 - 1], [S.x1 - 1.15, S.z0 + 1, S.x1 - 1, S.z1 - 1]]) B.box(a, 0.04, b, c, 0.046, d, 'white', ncn);
    for (let x = S.x0 + 8; x < S.x1 - 4; x += 10) B.box(x - 0.18, 0.04, -112.18, x + 0.18, 0.046, -111.82, 'white', ncn);
    for (const [x, z] of [[S.x0 - 1.5, S.z1 + 1.5], [S.x1 + 1.5, S.z1 + 1.5], [S.x0 - 1.5, S.z0 + 6], [S.x1 + 1.5, S.z0 + 6], [S.x0 - 1.5, (S.z0 + S.z1) / 2], [S.x1 + 1.5, (S.z0 + S.z1) / 2]]) lamp(x, z);
    // lawns edged with box hedges either side of the avenue, and benches
    for (const sx of [-1, 1]) { B.box(gx + sx * 5, 0, -77.4, gx + sx * 24, 0.55, -76.8, 'hedge', nc); }
    for (const sx of [-1, 1]) B.instance('bench', FURN.bench, 'woodDark', gx + sx * 14, 0, -72, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
  }

  // ---------------- the Hall
  const H = K.hall, T = K.tower, hH = 14;
  const winZ = (x, y0, y1, zf, o, w = 1.5, mat = 'window') => {   // a sash window in a wall along x (o: which way is out)
    B.box(x - w / 2, y0, zf, x + w / 2, y1, zf + o * 0.03, mat, ncn);
    B.box(x - w / 2 - 0.16, y1, zf, x + w / 2 + 0.16, y1 + 0.32, zf + o * 0.12, 'ashlar', ncn);
    B.box(x - w / 2 - 0.1, y0 - 0.12, zf, x + w / 2 + 0.1, y0, zf + o * 0.18, 'ashlar', ncn);
    B.box(x - 0.03, y0, zf, x + 0.03, y1, zf + o * 0.05, 'white', ncn); B.box(x - w / 2, (y0 + y1) / 2 - 0.03, zf, x + w / 2, (y0 + y1) / 2 + 0.03, zf + o * 0.05, 'white', ncn);
  };
  const winX = (z, y0, y1, xf, o, w = 1.4, mat = 'window') => {
    B.box(xf, y0, z - w / 2, xf + o * 0.03, y1, z + w / 2, mat, ncn);
    B.box(xf, y1, z - w / 2 - 0.16, xf + o * 0.12, y1 + 0.32, z + w / 2 + 0.16, 'ashlar', ncn);
    B.box(xf, y0 - 0.12, z - w / 2 - 0.1, xf + o * 0.18, y0, z + w / 2 + 0.1, 'ashlar', ncn);
    B.box(xf, y0, z - 0.03, xf + o * 0.05, y1, z + 0.03, 'white', ncn); B.box(xf, (y0 + y1) / 2 - 0.03, z - w / 2, xf + o * 0.05, (y0 + y1) / 2 + 0.03, z + w / 2, 'white', ncn);
  };
  const merlonsX = (x0, x1, z, y, d = 0.5) => { for (let x = x0 + 0.2; x + 0.8 <= x1; x += 1.6) B.box(x, y, z - d / 2, x + 0.8, y + 0.75, z + d / 2, 'ashlar', ncn); };
  const merlonsZ = (z0, z1, x, y, d = 0.5) => { for (let z = z0 + 0.2; z + 0.8 <= z1; z += 1.6) B.box(x - d / 2, y, z, x + d / 2, y + 0.75, z + 0.8, 'ashlar', ncn); };
  {
    B.box(H.x0, 0, H.z0, H.x1, hH, H.z1, 'brick');
    B.box(H.x0 - 0.1, 0, H.z0 - 0.1, H.x1 + 0.1, 1.0, H.z1 + 0.1, 'ashlar', nc);                         // the plinth
    for (const y of [4.6, 9.1]) B.box(H.x0 - 0.08, y, H.z0 - 0.08, H.x1 + 0.08, y + 0.28, H.z1 + 0.08, 'ashlar', ncn);   // string courses
    B.box(H.x0 - 0.2, hH - 0.45, H.z0 - 0.2, H.x1 + 0.2, hH, H.z1 + 0.2, 'ashlar', ncn);                 // the cornice
    B.box(H.x0, hH, H.z0, H.x1, hH + 0.6, H.z0 + 0.5, 'brick', ncn); B.box(H.x0, hH, H.z1 - 0.5, H.x1, hH + 0.6, H.z1, 'brick', ncn);
    B.box(H.x0, hH, H.z0, H.x0 + 0.5, hH + 0.6, H.z1, 'brick', ncn); B.box(H.x1 - 0.5, hH, H.z0, H.x1, hH + 0.6, H.z1, 'brick', ncn);
    merlonsX(H.x0, T.x0, H.z1 - 0.25, hH + 0.6); merlonsX(T.x1, H.x1, H.z1 - 0.25, hH + 0.6); merlonsX(H.x0, H.x1, H.z0 + 0.25, hH + 0.6);
    merlonsZ(H.z0, H.z1, H.x0 + 0.25, hH + 0.6); merlonsZ(H.z0, H.z1, H.x1 - 0.25, hH + 0.6);
    // a low slate roof behind the battlements
    { const sh = new THREE.Shape([new THREE.Vector2(-(H.z1 - H.z0) / 2 + 0.6, 0), new THREE.Vector2((H.z1 - H.z0) / 2 - 0.6, 0), new THREE.Vector2(0, 3.2)]); const g = new THREE.ExtrudeGeometry(sh, { depth: H.x1 - H.x0 - 1.2, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(H.x0 + 0.6, hH, (H.z0 + H.z1) / 2); B.addGeo(g, 'roofSlate', true); }
    // the corner pavilions stand forward and higher
    for (const [a, b] of [[H.x0, H.x0 + 10], [H.x1 - 10, H.x1]]) {
      B.box(a, 0, H.z0, b, hH + 2.2, H.z1 + 1.5, 'brick'); B.box(a - 0.1, 0, H.z1, b + 0.1, 1.0, H.z1 + 1.6, 'ashlar', nc);
      B.box(a - 0.2, hH + 1.7, H.z0 - 0.2, b + 0.2, hH + 2.2, H.z1 + 1.7, 'ashlar', ncn); merlonsX(a, b, H.z1 + 1.25, hH + 2.2); merlonsX(a, b, H.z0 + 0.25, hH + 2.2); merlonsZ(H.z0, H.z1 + 1.5, a + 0.25, hH + 2.2); merlonsZ(H.z0, H.z1 + 1.5, b - 0.25, hH + 2.2);
      for (const [qx] of [[a], [b - 0.6]]) for (let y = 1; y < hH + 1.6; y += 1.0) B.box(qx - 0.05, y, H.z1 + 1.45, qx + 0.65, y + 0.5, H.z1 + 1.58, 'ashlar', ncn);   // quoins
      for (const y0 of [1.4, 5.8, 10.3]) winZ((a + b) / 2, y0, y0 + 2.4, H.z1 + 1.5, 1, 2.2);
    }
    // windows: three storeys along the front and the back, and the ends
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) { const x = gx + sx * (9 + 3.6 * k); for (const y0 of [1.5, 5.9, 10.4]) winZ(x, y0, y0 + 2.3, H.z1, 1); }
    for (let x = H.x0 + 3; x < H.x1 - 2; x += 3.6) for (const y0 of [1.5, 5.9, 10.4]) winZ(x, y0, y0 + 2.3, H.z0, -1);
    for (let z = H.z0 + 3; z < H.z1 - 2; z += 3.6) for (const y0 of [1.5, 5.9, 10.4]) { winX(z, y0, y0 + 2.3, H.x0, -1); winX(z, y0, y0 + 2.3, H.x1, 1); }
    // the tower: brick to the belfry, a stone belfry with tall openings, battlements, pinnacles at the corners,
    // a copper spire and a weathervane
    const tH = 24, bH = 29;
    B.box(T.x0, 0, T.z0, T.x1, tH, T.z1, 'brick');
    B.box(T.x0 - 0.12, 0, T.z0 - 0.12, T.x1 + 0.12, 1.0, T.z1 + 0.12, 'ashlar', nc);
    for (const y of [4.6, 9.1, 15.6]) B.box(T.x0 - 0.1, y, T.z0 - 0.1, T.x1 + 0.1, y + 0.3, T.z1 + 0.1, 'ashlar', ncn);
    for (const [qx, qz] of [[T.x0, T.z1], [T.x1, T.z1], [T.x0, T.z0], [T.x1, T.z0]]) for (let y = 1; y < tH; y += 1.0) B.box(qx - 0.4, y, qz - 0.4, qx + 0.4, y + 0.5, qz + 0.4, 'ashlar', ncn);
    B.box(T.x0 + 0.3, tH, T.z0 + 0.3, T.x1 - 0.3, bH, T.z1 - 0.3, 'ashlar');
    for (const dx of [-2.2, 2.2]) {    // belfry openings: dark, with louvres, on all four faces
      const ox = (T.x0 + T.x1) / 2 + dx, oz = (T.z0 + T.z1) / 2 + dx;
      B.box(ox - 0.8, tH + 0.9, T.z1 - 0.32, ox + 0.8, bH - 1.0, T.z1 - 0.25, 'black', ncn); B.box(ox - 0.8, tH + 0.9, T.z0 + 0.25, ox + 0.8, bH - 1.0, T.z0 + 0.32, 'black', ncn);
      B.box(T.x0 + 0.25, tH + 0.9, oz - 0.8, T.x0 + 0.32, bH - 1.0, oz + 0.8, 'black', ncn); B.box(T.x1 - 0.32, tH + 0.9, oz - 0.8, T.x1 - 0.25, bH - 1.0, oz + 0.8, 'black', ncn);
      for (let y = tH + 1.2; y < bH - 1.1; y += 0.35) { B.box(ox - 0.8, y, T.z1 - 0.36, ox + 0.8, y + 0.06, T.z1 - 0.2, 'woodDark', ncn); B.box(ox - 0.8, y, T.z0 + 0.2, ox + 0.8, y + 0.06, T.z0 + 0.36, 'woodDark', ncn); B.box(T.x0 + 0.2, y, oz - 0.8, T.x0 + 0.36, y + 0.06, oz + 0.8, 'woodDark', ncn); B.box(T.x1 - 0.36, y, oz - 0.8, T.x1 - 0.2, y + 0.06, oz + 0.8, 'woodDark', ncn); }
    }
    B.box(T.x0 - 0.15, bH, T.z0 - 0.15, T.x1 + 0.15, bH + 0.5, T.z1 + 0.15, 'ashlar', ncn);
    merlonsX(T.x0, T.x1, T.z1, bH + 0.5); merlonsX(T.x0, T.x1, T.z0, bH + 0.5); merlonsZ(T.z0, T.z1, T.x0, bH + 0.5); merlonsZ(T.z0, T.z1, T.x1, bH + 0.5);
    for (const [qx, qz] of [[T.x0, T.z1], [T.x1, T.z1], [T.x0, T.z0], [T.x1, T.z0]]) { B.box(qx - 0.5, bH, qz - 0.5, qx + 0.5, bH + 2.6, qz + 0.5, 'ashlar', ncn); const c = new THREE.ConeGeometry(0.62, 1.6, 4); c.rotateY(Math.PI / 4); c.translate(qx, bH + 3.4, qz); B.addGeo(c, 'roofCopper', true); }
    { const c = new THREE.ConeGeometry(7.2, 7.5, 4); c.rotateY(Math.PI / 4); c.translate((T.x0 + T.x1) / 2, bH + 0.5 + 3.75, (T.z0 + T.z1) / 2); B.addGeo(c, 'roofCopper', true);
      const cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2, ay = bH + 9.6;
      const pole = new THREE.CylinderGeometry(0.05, 0.05, ay - bH - 8, 6); pole.translate(cx, (bH + 8 + ay) / 2, cz); B.addGeo(pole, 'iron', false);
      const ball = new THREE.SphereGeometry(0.17, 10, 8); ball.translate(cx, bH + 8.7, cz); B.addGeo(ball, 'gold', false);
      // the vane: an arrow on its pivot, its tail a flat banner, turned to the wind (a westerly today)
      const parts = [new THREE.BoxGeometry(2.1, 0.06, 0.06).translate(0.2, 0, 0), new THREE.BoxGeometry(0.62, 0.42, 0.03).translate(-0.62, 0.06, 0)];
      { const sh = new THREE.Shape(); sh.moveTo(0, -0.2); sh.lineTo(0.42, 0); sh.lineTo(0, 0.2); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); g.translate(1.25, 0, -0.015); parts.push(g); }
      for (const g of parts) { g.rotateY(0.65); g.translate(cx, ay, cz); B.addGeo(g.index ? g.toNonIndexed() : g, 'iron', false); }
      const cap = new THREE.SphereGeometry(0.07, 8, 6); cap.translate(cx, ay + 0.06, cz); B.addGeo(cap, 'gold', false); }
    // the door: a tall arched opening in the tower's foot, double doors in it, a lantern over it
    { const zf = T.z1, dx0 = gx - 1.7, dx1 = gx + 1.7;
      B.box(dx0 - 0.5, 1.0, zf, dx1 + 0.5, 6.4, zf + 0.25, 'ashlar', ncn);
      B.box(dx0, 1.0, zf + 0.2, dx1, 5.2, zf + 0.3, 'woodDark', ncn); B.box(gx - 0.03, 1.0, zf + 0.3, gx + 0.03, 5.2, zf + 0.33, 'black', ncn);
      const fan = new THREE.CircleGeometry(1.7, 18, 0, Math.PI); fan.translate(gx, 5.2, zf + 0.29); B.addGeo(fan, 'window', false);
      for (const dx of [-0.7, 0.7]) B.box(gx + dx - 0.05, 2.9, zf + 0.3, gx + dx + 0.05, 3.1, zf + 0.36, 'brass', ncn);
      B.box(dx0 - 0.9, 6.4, zf, dx1 + 0.9, 7.0, zf + 0.5, 'ashlar', ncn); }
    // the clock faces: on the front of the tower and both its sides (the hands are turned by game/college.js)
    out.collegeClock = [];
    { const tex = clockFace(); const mt = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), hm = new THREE.MeshStandardMaterial({ color: 0x15120e, roughness: 0.5, metalness: 0.3 });
      const cy = 19.6, R2 = 1.75, faces = [{ p: [gx, cy, T.z1 + 0.06], ry: 0, ax: 'z', s: -1 }, { p: [T.x0 - 0.06, cy, (T.z0 + T.z1) / 2], ry: -Math.PI / 2, ax: 'x', s: 1 }, { p: [T.x1 + 0.06, cy, (T.z0 + T.z1) / 2], ry: Math.PI / 2, ax: 'x', s: -1 }];
      for (const f of faces) {
        const face = new THREE.Mesh(new THREE.CircleGeometry(R2, 48), mt); face.position.set(...f.p); face.rotation.y = f.ry; B.extra.push(face);
        const rim = new THREE.TorusGeometry(R2 + 0.06, 0.1, 8, 48); rim.rotateY(f.ry); rim.translate(...f.p); B.addGeo(rim, 'ashlar', false);
        const hand = (len, wd) => { const g = new THREE.BoxGeometry(wd, len, 0.04); g.translate(0, len / 2 - 0.15, 0); const m = new THREE.Mesh(g, hm); const o = new THREE.Object3D(); o.position.set(...f.p); o.rotation.y = f.ry; o.position.add(new THREE.Vector3(0, 0, 0.06).applyAxisAngle(new THREE.Vector3(0, 1, 0), f.ry)); o.add(m); B.extra.push(o); return m; };
        out.collegeClock.push({ h: hand(1.05, 0.13), m: hand(1.5, 0.08) });
      }
    }
    // the landing before the door, which is the saluting base, and the steps down to the square
    { const Lg = K.landing;
      B.box(Lg.x0, 0, Lg.z0, Lg.x1, Lg.y, Lg.z1, 'ashlar', { tag: 'floor' });
      for (let i = 0; i < 3; i++) B.box(Lg.x0 - 0.3 * (i + 1), 0, Lg.z1 + 0.7 * i, Lg.x1 + 0.3 * (i + 1), Lg.y - 0.225 * (i + 1), Lg.z1 + 0.7 * (i + 1), 'ashlar', { tag: 'floor' });
      for (const sx of [-1, 1]) { const x = sx < 0 ? Lg.x0 : Lg.x1 - 0.4; B.box(x, Lg.y, Lg.z0, x + 0.4, Lg.y + 0.95, Lg.z1, 'ashlar'); const urn = new THREE.SphereGeometry(0.32, 12, 10); urn.translate(x + 0.2, Lg.y + 1.3, Lg.z1 - 0.3); B.addGeo(urn, 'ashlar', true); }
    }
    // two old field guns either side of the steps, and the flagstaffs
    for (const sx of [-1, 1]) {
      const x = gx + sx * 18, z = -135.6;
      const brl = new THREE.CylinderGeometry(0.13, 0.2, 2.2, 14); brl.rotateX(Math.PI / 2 - 0.12); brl.translate(x, 1.0, z + 0.4); B.addGeo(brl, 'bronze', true);
      B.box(x - 0.28, 0.35, z - 0.9, x + 0.28, 0.85, z + 0.6, 'woodDark', nc);
      for (const wx of [-0.45, 0.45]) { const wh = new THREE.CylinderGeometry(0.55, 0.55, 0.1, 16); wh.rotateZ(Math.PI / 2); wh.translate(x + wx, 0.55, z + 0.1); B.addGeo(wh, 'woodDark', true); }
      P.addBox(x - 0.6, 0, z - 1, x + 0.6, 1.2, z + 1.5, 'prop');
      out.flags.push({ x: gx + sx * 12, z: -134, h: 15, w: 4.2, kind: 'nation' }); P.addCyl(gx + sx * 12, -134, 0.2, 0, 15, 'pole');
    }
  }

  // ---------------- the barracks: a long brick block down each side of the square, windows on both faces
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? 549 : 664, x1 = x0 + 17, z0 = -134, z1 = -82, bh = 11, inner = sx < 0 ? x1 : x0, o = sx < 0 ? 1 : -1;
    B.box(x0, 0, z0, x1, bh, z1, 'brick');
    B.box(x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.9, z1 + 0.1, 'ashlar', nc);
    for (const y of [3.9, 7.5]) B.box(x0 - 0.08, y, z0 - 0.08, x1 + 0.08, y + 0.22, z1 + 0.08, 'ashlar', ncn);
    B.box(x0 - 0.25, bh - 0.35, z0 - 0.25, x1 + 0.25, bh, z1 + 0.25, 'ashlar', ncn);
    const doorZ = [(z0 + z1) / 2 - 14, (z0 + z1) / 2 + 14];
    for (let z = z0 + 2.5; z < z1 - 1.5; z += 3.2) for (const y0 of [1.4, 4.9, 8.4]) { const byDoor = y0 < 2 && doorZ.some((d) => Math.abs(d - z) < 1.9); if (!(byDoor && inner === x0)) winX(z, y0, y0 + 1.9, x0, -1, 1.2); if (!(byDoor && inner === x1)) winX(z, y0, y0 + 1.9, x1, 1, 1.2); }
    for (let x = x0 + 3; x < x1 - 2; x += 3.6) for (const y0 of [1.4, 4.9, 8.4]) { winZ(x, y0, y0 + 1.9, z1, 1, 1.2); winZ(x, y0, y0 + 1.9, z0, -1, 1.2); }
    for (const z of doorZ) { B.box(inner + o * 0.02, 0.9, z - 1.0, inner + o * 0.12, 3.5, z + 1.0, 'woodDark', ncn); B.box(inner, 3.5, z - 1.3, inner + o * 0.6, 3.8, z + 1.3, 'ashlar', ncn); for (let k = 0; k < 3; k++) B.box(inner + o * (0.0 + k * 0.4), 0, z - 1.4, inner + o * (0.4 + k * 0.4), 0.9 - k * 0.3, z + 1.4, 'ashlar', { tag: 'floor' }); }
    const sh = new THREE.Shape([new THREE.Vector2(-(x1 - x0) / 2 - 0.4, 0), new THREE.Vector2((x1 - x0) / 2 + 0.4, 0), new THREE.Vector2(0, 4.6)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 + 0.8, bevelEnabled: false }); g.translate((x0 + x1) / 2, bh, z0 - 0.4); B.addGeo(g, 'roofSlate', true);
    for (const z of [z0 + 8, (z0 + z1) / 2, z1 - 8]) B.box((x0 + x1) / 2 - 0.6, bh + 3.0, z - 1.2, (x0 + x1) / 2 + 0.6, bh + 6.4, z + 1.2, 'brick', nc);
  }

  // ---------------- the assault course, behind the Hall: a loop of beaten earth with its obstacles
  { const Cc = K.course, tw = 4;
    B.box(Cc.x0, -0.3, Cc.z1 - tw, Cc.x1, 0.035, Cc.z1, 'soil', { tag: 'walk', cast: false });
    B.box(Cc.x0, -0.3, Cc.z0, Cc.x1, 0.035, Cc.z0 + tw, 'soil', { tag: 'walk', cast: false });
    B.box(Cc.x0, -0.3, Cc.z0 + tw, Cc.x0 + tw, 0.035, Cc.z1 - tw, 'soil', { tag: 'walk', cast: false });
    B.box(Cc.x1 - tw, -0.3, Cc.z0 + tw, Cc.x1, 0.035, Cc.z1 - tw, 'soil', { tag: 'walk', cast: false });
    const zN = Cc.z1 - tw / 2, zS = Cc.z0 + tw / 2, xE = Cc.x1 - tw / 2, xW = Cc.x0 + tw / 2;
    // rails either side of each obstacle so it is gone over, not round
    const railsX = (x, z) => { for (const dz of [-tw / 2 - 0.1, tw / 2 + 0.1]) { B.box(x - 2.5, 0, z + dz - 0.05, x + 2.5, 1.1, z + dz + 0.05, 'wood', nc); P.addBox(x - 2.5, 0, z + dz - 0.08, x + 2.5, 1.6, z + dz + 0.08, 'rail'); } };
    const railsZ = (x, z) => { for (const dx of [-tw / 2 - 0.1, tw / 2 + 0.1]) { B.box(x + dx - 0.05, 0, z - 2.5, x + dx + 0.05, 1.1, z + 2.5, 'wood', nc); P.addBox(x + dx - 0.08, 0, z - 2.5, x + dx + 0.08, 1.6, z + 2.5, 'rail'); } };
    // 1: the low wall (jump it)
    B.box(580 - 0.2, 0, zN - tw / 2, 580 + 0.2, 0.6, zN + tw / 2, 'wood'); railsX(580, zN);
    // 2: the balance beam (a log on trestles; a step up at each end)
    { B.box(591.5, 0.8, zN - 0.42, 600.5, 0.9, zN + 0.42, 'wood', { tag: 'floor' }); P.addBox(591.5, 0, zN - 0.42, 600.5, 0.9, zN + 0.42, 'beam');
      for (const x of [591.05, 600.95]) B.box(x - 0.45, 0, zN - 0.5, x + 0.45, 0.45, zN + 0.5, 'wood');
      for (const x of [592, 596, 600]) { B.box(x - 0.06, 0, zN - 0.45, x + 0.06, 0.8, zN + 0.45, 'wood', nc); B.box(x - 0.05, 0.35, zN - 0.5, x + 0.05, 0.42, zN + 0.5, 'wood', ncn); }
      B.box(591.5, 0.02, zN - 1.9, 600.5, 0.05, zN + 1.9, 'black', ncn);   // the ditch it crosses (dark water)
      for (const sz of [-1, 1]) P.addBox(591.5, 0, sz < 0 ? zN - 2.2 : zN + 0.42, 600.5, 2.2, sz < 0 ? zN - 0.42 : zN + 2.2, 'ditch');
      railsX(596, zN); }
    // 3: the high wall, climbed by its cleats (steps of timber up one face and down the other)
    { const x = 613; B.box(x - 0.15, 0, zN - tw / 2, x + 0.15, 2.0, zN + tw / 2, 'wood');
      for (let k = 0; k < 4; k++) { const h = 0.45 * (k + 1); B.box(x - 0.15 - 0.45 * (4 - k), 0, zN - 0.6, x - 0.15 - 0.45 * (3 - k), h, zN + 0.6, 'wood'); B.box(x + 0.15 + 0.45 * (3 - k), 0, zN - 0.6, x + 0.15 + 0.45 * (4 - k), h, zN + 0.6, 'wood'); }
      railsX(x, zN); }
    // 4: stepping logs
    { let k = 0; for (let x = 627; x < 637; x += 1.1) { const h = 0.3 + (k++ % 3) * 0.07, z = zN + ((k % 2) ? -0.5 : 0.5); const g = new THREE.CylinderGeometry(0.24, 0.26, h, 9); g.translate(x, h / 2, z); B.addGeo(g, 'bark', true); P.addCyl(x, z, 0.25, 0, h, 'log'); } railsX(632, zN); }
    // 5: the monkey bars (hang and swing across: walked under here)
    { const x0 = 645, x1 = 652; for (const x of [x0, x1]) for (const dz of [-1, 1]) B.box(x - 0.06, 0, zN + dz - 0.06, x + 0.06, 2.4, zN + dz + 0.06, 'iron', nc);
      B.box(x0, 2.3, zN - 1.06, x1, 2.4, zN - 0.94, 'iron', nc); B.box(x0, 2.3, zN + 0.94, x1, 2.4, zN + 1.06, 'iron', nc); for (let x = x0 + 0.4; x < x1; x += 0.4) B.box(x - 0.02, 2.33, zN - 1, x + 0.02, 2.37, zN + 1, 'iron', ncn); }
    // 6: the cargo net on its frame, up one side and down the other (the climb is a stair under the net)
    { const z = -201, x = xE, hT = 3.6, half = 3.4;
      for (const dx of [-tw / 2, tw / 2]) { B.box(x + dx - 0.1, 0, z - 0.1, x + dx + 0.1, hT + 0.4, z + 0.1, 'bark', nc); }
      B.box(x - tw / 2, hT, z - 0.12, x + tw / 2, hT + 0.16, z + 0.12, 'bark', nc);
      const net = netMat(); for (const sz of [-1, 1]) { const len = Math.hypot(half, hT), g = new THREE.PlaneGeometry(tw, len); g.rotateX(-Math.PI / 2 + sz * Math.atan2(hT, half)); g.translate(x, hT / 2, z + sz * half / 2); const m = new THREE.Mesh(g, net); m.userData.zone = 'out'; B.extra.push(m); }
      for (let k = 0; k < 8; k++) { const h = (k + 1) * hT / 8; for (const sz of [-1, 1]) { const a = z + sz * (half - (k + 1) * half / 8), b = a + sz * half / 8; P.addBox(x - tw / 2, 0, Math.min(a, b), x + tw / 2, h, Math.max(a, b), 'net'); } }
      railsZ(x, z); }
    // 7: three hurdles across the south leg (jump them)
    for (const x of [628, 633, 638]) { B.box(x - 0.06, 0.38, zS - tw / 2, x + 0.06, 0.58, zS + tw / 2, 'white', nc); P.addBox(x - 0.08, 0, zS - tw / 2, x + 0.08, 0.58, zS + tw / 2, 'hurdle'); for (const dz of [-tw / 2 + 0.1, 0, tw / 2 - 0.1]) B.box(x - 0.05, 0, zS + dz - 0.05, x + 0.05, 0.4, zS + dz + 0.05, 'wood', ncn); railsX(x, zS); }
    // 8: the tyres, laid flat in two rows
    { for (let k = 0; k < 10; k++) for (const dx of [-0.7, 0.7]) { const g = new THREE.TorusGeometry(0.36, 0.12, 6, 14); g.rotateX(Math.PI / 2); g.translate(xW + dx, 0.12, -221 + k * 0.85 + (dx > 0 ? 0.4 : 0)); B.addGeo(g, 'black', true); } }
    // the start, with a post and a board
    B.box(Cc.x0 + 0.4, 0, zN - 2.6, Cc.x0 + 0.55, 2.2, zN - 2.45, 'wood', nc);
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: signTexture(['ASSAULT COURSE', 'Start · finish'], { w: 512, h: 256, size: 64, bg: '#2a2a22', fg: '#f2ead2' }), roughness: 0.8 }));
    sgn.position.set(Cc.x0 + 0.48, 1.9, zN - 2.0); sgn.rotation.y = Math.PI / 2; B.extra.push(sgn);
    out.collegeCourse = { start: { x: Cc.x0 + 2, z: zN }, gates: [{ x: 580, z: zN }, { x: 596, z: zN }, { x: 613, z: zN }, { x: 632, z: zN }, { x: 648.5, z: zN }, { x: xE, z: -195 }, { x: 633, z: zS }, { x: xW, z: -217 }] };
    B.spot({ kind: 'collegecourse', x: Cc.x0 + 2.2, y: 1.1, z: zN, r: 2.0, room: 'college', label: 'The assault course: run it against the clock' });
  }

  // ---------------- the ground as a place, and the way in
  B.room('college', 'The Military College', 'On the River Road', K.x0, K.z0, K.x1, -58, -1, 45, { indoor: false, reverb: 0.05, surface: 'grass', pri: 0 });
  B.spot({ kind: 'college', key: 'college:hall', x: gx, y: K.landing.y + 1.1, z: K.tower.z1 + 1.1, r: 2.2, room: 'college', label: 'The Hall of the Military College' });
  try { buildCollegeAnnex(B, out, K); } catch (e) { console.warn('college annex', e); }
  try { buildCollegeChapel(B, out, { lamp }); } catch (e) { console.warn('college chapel', e); }
  try { buildCollegeHalls(B, out, { lamp }); } catch (e) { console.warn('college halls', e); }
  try { dressCollege(B, out, { tree, lamp }); } catch (e) { console.warn('college showcase', e); }
  out.college = { gate: { x: gx, z: -57.2 }, sentries: [{ x: gx - 12, z: -56.1, yaw: 0 }, { x: gx + 12, z: -56.1, yaw: 0 }], base: { x: gx, y: K.landing.y, z: -135.6 }, sq: K.sq };
}

// a clock face: Roman hours on white enamel, minute marks, a gilt ring
function clockFace() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = 256;
  x.fillStyle = '#f3efe4'; x.beginPath(); x.arc(R, R, R - 4, 0, 7); x.fill();
  x.strokeStyle = '#b08a3a'; x.lineWidth = 12; x.beginPath(); x.arc(R, R, R - 10, 0, 7); x.stroke();
  x.strokeStyle = '#1b1712'; x.lineWidth = 3; x.beginPath(); x.arc(R, R, R - 58, 0, 7); x.stroke(); x.beginPath(); x.arc(R, R, R - 26, 0, 7); x.stroke();
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, r0 = R - 26, r1 = R - (i % 5 ? 36 : 50); x.lineWidth = i % 5 ? 3 : 7; x.beginPath(); x.moveTo(R + Math.sin(a) * r0, R - Math.cos(a) * r0); x.lineTo(R + Math.sin(a) * r1, R - Math.cos(a) * r1); x.stroke(); }
  const NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  x.fillStyle = '#1b1712'; x.font = '600 46px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = R - 98; x.save(); x.translate(R + Math.sin(a) * r, R - Math.cos(a) * r); x.rotate(a); x.fillText(NUM[i], 0, 0); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// rope net: a square mesh drawn into an alpha map
let _net = null;
function netMat() {
  if (_net) return _net;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64); x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.needsUpdate = true;
  _net = new THREE.MeshStandardMaterial({ color: 0xb8a578, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 });
  return _net;
}
