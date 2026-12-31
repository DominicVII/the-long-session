// Esopus Navy Yard: the Home Fleet's drydock, fitting-out basin, and naval command yard on the south side of the
// River Road across from the Naval Academy (site x 700..868, z 66..214, clear of Motor Showroom/Station at z 12..42,
// Fort Steadfast at x 380..560, and Esopus at x >= 880).
// Exposes out.navyYard with exact bounds (x0, x1, z0, z1, gx, gate, hq, parade, pier, blocks, drydock, slip) so
// game/garrison.js spawns the naval officers posted here cleanly on open walkable stone/asphalt with zero clipping.
import * as THREE from 'three';
import { signTexture } from './furniture.js';
import { el } from '../util.js';
import { UNITS } from '../game/commands.js';

export const NAVY_YARD_NAME = 'Esopus Navy Yard';

export const NAVY_YARD = {
  x0: 700, x1: 868, z0: 66, z1: 214,
  gx: 848,
  gate: { x: 848, z: 66 },
  hq: { x0: 814, x1: 856, z0: 84, z1: 102 },
  parade: { x0: 734, x1: 806, z0: 74, z1: 106 },
  pier: { x0: 710, x1: 858, z0: 138, z1: 154 },
  drydock: { x0: 716, x1: 778, z0: 158, z1: 204 },
  slip: { x0: 790, x1: 856, z0: 158, z1: 206 },
  blocks: [
    { k: 'raider',    x0: 712, x1: 744, z0: 116, z1: 128, sub: 'Rigging & Sail Loft' },
    { k: 'marine',    x0: 750, x1: 782, z0: 116, z1: 128, sub: 'Ordnance & Marine Barracks' },
    { k: 'sub',       x0: 788, x1: 820, z0: 116, z1: 128, sub: 'Submarine Flotilla Quarters' },
    { k: 'line_navy', x0: 826, x1: 858, z0: 116, z1: 128, sub: 'Home Fleet Crew Quarters' },
  ],
};

export const navyYardClear = (x, z) =>
  (x > NAVY_YARD.x0 - 6 && x < NAVY_YARD.x1 + 6 && z > NAVY_YARD.z0 - 6 && z < NAVY_YARD.z1 + 6) ||
  (x > NAVY_YARD.gx - 8 && x < NAVY_YARD.gx + 8 && z > 6 && z < NAVY_YARD.z0 + 2);

const nc = { collide: false }, ncn = { collide: false, cast: false };

function sign(B, lines, x, y, z, ry, w, h, o = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: signTexture(lines, {
        w: 1024,
        h: Math.max(64, Math.round(1024 * h / w)),
        bg: o.bg || '#101d32',
        fg: o.fg || '#e8d59b',
        size: o.size || 62,
        font: o.font || 'Georgia, serif',
      }),
      roughness: 0.45,
      metalness: 0.12,
    })
  );
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.userData.zone = 'out';
  B.extra.push(m);
  return m;
}

// Brick & ashlar naval yard workshop / quarters block with slate roof, cornice, tall windows, and north doorway
function yardBlock(B, r, h, title, sub, mat = 'brick') {
  const { x0, x1, z0, z1 } = r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  B.box(x0, 0, z0, x1, h, z1, mat);
  B.box(x0 - 0.15, 0, z0 - 0.15, x1 + 0.15, 0.75, z1 + 0.15, 'ashlar', nc);
  B.box(x0 - 0.35, h, z0 - 0.35, x1 + 0.35, h + 0.38, z1 + 0.35, 'ashlar', nc);
  {
    const roof = new THREE.BoxGeometry(x1 - x0 + 0.85, 0.5, z1 - z0 + 0.85);
    roof.translate(cx, h + 0.62, cz);
    B.addGeo(roof, 'roofSlate', true);
    // Clerestory roof monitor for natural workshop daylight
    const mon = new THREE.BoxGeometry((x1 - x0) * 0.68, 0.9, (z1 - z0) * 0.36);
    mon.translate(cx, h + 1.25, cz);
    B.addGeo(mon, 'roofSlate', true);
  }
  // Multi-storey multi-pane windows on north and south facades
  const rows = h >= 7.0 ? 2 : 1;
  for (let k = 0; k < rows; k++) {
    const y0 = 1.15 + k * 3.1;
    for (let x = x0 + 2.0; x < x1 - 1.6; x += 3.0) {
      for (const z of [z0 - 0.03, z1 + 0.03]) {
        // the north doorway (cx ± 1.1, up to 2.6 m): no ground-floor window may sit in it
        if (z < z0 && y0 < 2.6 && Math.abs(x - cx) < 1.1 + 0.65 + 0.2) continue;
        B.box(x - 0.65, y0, z - 0.02, x + 0.65, y0 + 1.8, z + 0.02, 'window', ncn);
        B.box(x - 0.72, y0 - 0.1, z - 0.05, x + 0.72, y0, z + 0.05, 'ashlar', ncn);
        B.box(x - 0.72, y0 + 1.8, z - 0.05, x + 0.72, y0 + 1.92, z + 0.05, 'ashlar', ncn);
      }
    }
  }
  // North entrance door, stone portico canopy, and brass-lettered navy signboard
  B.box(cx - 1.1, 0, z0 - 0.05, cx + 1.1, 2.6, z0 + 0.02, 'woodDark', nc);
  for (const sx of [-1, 1]) B.box(cx + sx * 1.1, 0, z0 - 0.09, cx + sx * 1.28, 2.78, z0 - 0.02, 'ashlar', ncn);
  B.box(cx - 1.28, 2.6, z0 - 0.09, cx + 1.28, 2.78, z0 - 0.02, 'ashlar', ncn);
  B.box(cx - 0.02, 0.05, z0 - 0.065, cx + 0.02, 2.55, z0 - 0.05, 'black', ncn);
  // end walls: windows in rows, and corner quoins
  for (const x of [x0 - 0.03, x1 + 0.03]) for (let k = 0; k < rows; k++) { const y0 = 1.15 + k * 3.1; for (const dz of [-2.4, 2.4]) B.box(x - 0.02, y0, cz + dz - 0.6, x + 0.02, y0 + 1.8, cz + dz + 0.6, 'window', ncn); }
  for (const x of [x0, x1]) for (const z of [z0, z1]) B.box(x - 0.2, 0.75, z - 0.2, x + 0.2, h, z + 0.2, 'ashlar', ncn);  B.box(cx - 2.0, 2.8, z0 - 1.7, cx + 2.0, 3.0, z0, 'ashlar', nc);
  for (const sx of [-1, 1]) {
    B.box(cx + sx * 1.8 - 0.1, 0, z0 - 1.6, cx + sx * 1.8 + 0.1, 2.8, z0 - 1.4, 'white', nc);
  }
  B.box(cx - 2.2, 0, z0 - 2.3, cx + 2.2, 0.12, z0, 'ashlar', { tag: 'walk', cast: false });
  sign(B, [title, sub].filter(Boolean), cx, 3.7, z0 - 0.06, Math.PI, Math.min(9.6, x1 - x0 - 2.2), 1.05);
}

// Cast-iron mooring bollard on quay edge
function bollard(B, x, z) {
  const base = new THREE.CylinderGeometry(0.28, 0.32, 0.12, 10);
  base.translate(x, 0.24, z);
  B.addGeo(base, 'iron', true);
  const post = new THREE.CylinderGeometry(0.16, 0.2, 0.62, 10);
  post.translate(x, 0.56, z);
  B.addGeo(post, 'iron', true);
  const cap = new THREE.CylinderGeometry(0.23, 0.18, 0.1, 10);
  cap.translate(x, 0.88, z);
  B.addGeo(cap, 'iron', true);
}

// Riveted steel harbor derrick crane on rails along the drydock quay
function derrickCrane(B, x, z) {
  // Rail sleepers & gantry legs
  B.box(x - 10, 0.03, z - 1.8, x + 10, 0.1, z - 1.6, 'iron', ncn);
  B.box(x - 10, 0.03, z + 1.6, x + 10, 0.1, z + 1.8, 'iron', ncn);
  for (const dx of [-2.0, 2.0]) {
    for (const dz of [-1.7, 1.7]) {
      B.box(x + dx - 0.2, 0, z + dz - 0.2, x + dx + 0.2, 5.2, z + dz + 0.2, 'iron');
    }
  }
  // Portal deck & machinery cab
  B.box(x - 2.4, 5.0, z - 2.1, x + 2.4, 5.6, z + 2.1, 'iron');
  B.box(x - 1.7, 5.6, z - 1.6, x + 1.7, 8.2, z + 1.6, 'facadeGrey');
  B.box(x - 1.75, 6.4, z + 1.58, x + 1.75, 7.6, z + 1.64, 'window', ncn);
  // Diagonal crane boom reaching south over the drydock hull
  const boom = new THREE.BoxGeometry(0.65, 0.65, 16.5);
  boom.rotateX(-0.46);
  boom.translate(x, 11.4, z + 7.2);
  B.addGeo(boom, 'iron', true);
  // Vertical hoist cable and heavy iron block/hook
  const cable = new THREE.CylinderGeometry(0.035, 0.035, 8.8, 6);
  cable.translate(x, 10.6, z + 14.2);
  B.addGeo(cable, 'black', false);
  B.box(x - 0.28, 5.9, z + 13.9, x + 0.28, 6.6, z + 14.5, 'iron', nc);
}

// Naval frigate hull under refit in Graving Drydock #1 (centered at cx, cz, oriented E-W)
function drydockShip(B, cx, cz) {
  const keelY = -1.95;
  // Timber keel blocks along centerline
  for (let dx = -20; dx <= 20; dx += 2.6) {
    B.box(cx + dx - 0.35, keelY - 0.25, cz - 0.85, cx + dx + 0.35, keelY + 0.55, cz + 0.85, 'woodDark', nc);
  }
  // Stepped steel hull: lower bilge (rust-oxide antifouling red-brown) + upper freeboard (naval slate gray)
  B.box(cx - 18, keelY + 0.55, cz - 3.6, cx + 17, keelY + 2.4, cz + 3.6, 'plasterRed');
  B.box(cx - 21, keelY + 2.4, cz - 4.4, cx + 19, keelY + 5.6, cz + 4.4, 'facadeGrey');
  // Raked bow (east end) and transom stern (west end)
  for (let i = 0; i < 4; i++) {
    const w = 3.8 - i * 0.85, x0 = cx + 19 + i * 1.4, x1 = x0 + 1.5;
    B.box(x0, keelY + 1.4 + i * 0.45, cz - w, x1, keelY + 5.8 + i * 0.25, cz + w, 'facadeGrey');
  }
  B.box(cx - 22.8, keelY + 2.6, cz - 3.6, cx - 21, keelY + 5.6, cz + 3.6, 'facadeGrey');
  // Weather deck planking
  B.box(cx - 21.8, keelY + 5.6, cz - 4.2, cx + 22.5, keelY + 5.75, cz + 4.2, 'woodDark', nc);
  // Bridge superstructure, chart house, funnel, and foremast
  B.box(cx - 4, keelY + 5.75, cz - 2.9, cx + 7, keelY + 9.2, cz + 2.9, 'facadeGrey');
  B.box(cx - 1.5, keelY + 9.2, cz - 2.3, cx + 5.5, keelY + 11.4, cz + 2.3, 'facadeGrey');
  B.box(cx + 5.45, keelY + 9.9, cz - 2.0, cx + 5.55, keelY + 10.9, cz + 2.0, 'window', ncn);
  const funnel = new THREE.CylinderGeometry(1.05, 1.25, 4.4, 14);
  funnel.translate(cx - 6.5, keelY + 7.9, cz);
  B.addGeo(funnel, 'iron', true);
  const mast = new THREE.CylinderGeometry(0.11, 0.19, 11.5, 10);
  mast.translate(cx + 2.5, keelY + 15.2, cz);
  B.addGeo(mast, 'white', true);
  // Timber drydock shores bracing the hull to the granite steps
  for (let dx = -15; dx <= 15; dx += 6) {
    for (const sz of [-1, 1]) {
      const sh = new THREE.BoxGeometry(0.24, 0.24, 5.2);
      sh.rotateX(sz * 0.24);
      sh.translate(cx + dx, keelY + 3.2, cz + sz * 6.5);
      B.addGeo(sh, 'woodDark', false);
    }
  }
}

// Moored naval patrol launch / harbor cutter in the wet fitting-out slip
function harborCutter(B, x, z) {
  B.box(x - 2.1, -0.5, z - 6.5, x + 2.1, 0.85, z + 6.0, 'facadeGrey', nc);
  B.box(x - 1.5, -0.35, z + 6.0, x + 1.5, 0.95, z + 8.2, 'facadeGrey', nc);
  B.box(x - 1.9, 0.85, z - 6.2, x + 1.9, 0.95, z + 5.8, 'woodDark', ncn);
  B.box(x - 1.3, 0.95, z - 2.0, x + 1.3, 2.75, z + 2.4, 'white', nc);
  B.box(x - 1.34, 1.6, z + 2.38, x + 1.34, 2.35, z + 2.44, 'window', ncn);
  const mast = new THREE.CylinderGeometry(0.06, 0.09, 5.8, 8);
  mast.translate(x, 4.9, z + 0.2);
  B.addGeo(mast, 'white', false);
}

export function buildNavyYard(B, out, { tree, lamp }) {
  const Y = NAVY_YARD, gx = Y.gx;

  // Access drive from the River Road into Esopus Navy Yard
  B.box(gx - 4.5, -0.3, 7.6, gx + 4.5, 0.035, Y.z0 + 1, 'asphalt', { tag: 'road', cast: false });
  // Yard ground apron: north operational yard + perimeter quays around the open drydock and wet fitting-out basin
  B.box(Y.x0, 0, Y.z0, Y.x1, 0.025, Y.drydock.z0 - 1.0, 'concrete', { tag: 'walk', cast: false });
  B.box(Y.x0, 0, Y.drydock.z0 - 1.0, Y.drydock.x0 - 1.0, 0.025, Y.z1, 'concrete', { tag: 'walk', cast: false });
  B.box(Y.drydock.x1 + 1.0, 0, Y.drydock.z0 - 1.0, Y.slip.x0 - 0.8, 0.025, Y.z1, 'concrete', { tag: 'walk', cast: false });
  B.box(Y.slip.x1 + 0.8, 0, Y.drydock.z0 - 1.0, Y.x1, 0.025, Y.z1, 'concrete', { tag: 'walk', cast: false });
  B.box(Y.x0, 0, Y.slip.z1 + 0.8, Y.x1, 0.025, Y.z1, 'concrete', { tag: 'walk', cast: false });
  // Parade / morning quarters square paved in darker asphalt with white formation markers
  {
    const P = Y.parade;
    B.box(P.x0, 0.01, P.z0, P.x1, 0.035, P.z1, 'asphalt', { tag: 'walk', cast: false });
    for (let x = P.x0 + 6; x < P.x1 - 4; x += 8) {
      B.box(x - 0.05, 0.038, P.z0 + 3, x + 0.05, 0.044, P.z1 - 3, 'white', ncn);
    }
  }
  // Masonry quay promenade along the waterfront (walkable by Mars's garrison pier watch)
  {
    const Q = Y.pier;
    B.box(Q.x0, 0.01, Q.z0, Q.x1, 0.14, Q.z1, 'ashlar', { tag: 'walk', cast: false });
  }

  // Perimeter brick-and-iron naval yard wall (with gate opening at gx)
  const wall = (x0, z0, x1, z1) => {
    const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    if (ax) {
      B.box(Math.min(x0, x1), 0, z0 - 0.22, Math.max(x0, x1), 2.35, z0 + 0.22, 'brick');
      B.box(Math.min(x0, x1), 2.35, z0 - 0.28, Math.max(x0, x1), 2.52, z0 + 0.28, 'ashlar', nc);
    } else {
      B.box(x0 - 0.22, 0, Math.min(z0, z1), x0 + 0.22, 2.35, Math.max(z0, z1), 'brick');
      B.box(x0 - 0.28, 2.35, Math.min(z0, z1), x0 + 0.28, 2.52, Math.max(z0, z1), 'ashlar', nc);
    }
  };
  wall(Y.x0, Y.z0, gx - 6.8, Y.z0);
  wall(gx + 6.8, Y.z0, Y.x1, Y.z0);
  wall(Y.x0, Y.z1, Y.x1, Y.z1);
  wall(Y.x0, Y.z0, Y.x0, Y.z1);
  wall(Y.x1, Y.z0, Y.x1, Y.z1);

  // Main Gate: grand brick & ashlar piers, iron header, navy sign, and sentry box
  for (const sx of [-1, 1]) {
    const x = gx + sx * 6.4;
    B.box(x - 0.9, 0, Y.z0 - 0.9, x + 0.9, 3.8, Y.z0 + 0.9, 'brick');
    B.box(x - 1.05, 3.8, Y.z0 - 1.05, x + 1.05, 4.15, Y.z0 + 1.05, 'ashlar', nc);
    lamp?.(x, Y.z0 - 1.8);
  }
  {
    const arch = new THREE.BoxGeometry(13.2, 0.45, 0.35);
    arch.translate(gx, 6.2, Y.z0);
    B.addGeo(arch, 'iron', true);
  }
  sign(B, [NAVY_YARD_NAME.toUpperCase(), 'Home Fleet Drydock & Fitting-Out Basin'], gx, 5.05, Y.z0 - 0.22, Math.PI, 10.6, 1.65, { size: 74 });
  // Gatehouse sentry box (east inside gate, clear of Mars's gate watch at gx ± 3.8)
  {
    const x0 = gx + 6.0, z0 = Y.z0 + 1.6;
    B.box(x0, 0, z0, x0 + 3.2, 2.8, z0 + 3.0, 'ashlar');
    B.box(x0 - 0.2, 2.8, z0 - 0.2, x0 + 3.4, 3.05, z0 + 3.2, 'roofSlate', nc);
    B.box(x0 - 0.02, 1.0, z0 + 0.5, x0 + 0.02, 2.1, z0 + 2.5, 'window', ncn);
    sign(B, ['NAVY YARD GUARD'], x0 + 1.6, 2.45, z0 - 0.04, Math.PI, 2.3, 0.42, { size: 48 });
  }

  // Yard Command Headquarters / Yard Commandant's Quarterdeck
  yardBlock(B, Y.hq, 7.6, 'YARD COMMANDANT', 'Quarterdeck · ' + NAVY_YARD_NAME, 'facadeRed');
  {
    const hcx = (Y.hq.x0 + Y.hq.x1) / 2;
    // Tall naval flagstaff with signal yardarm & Home Fleet ensign on the Quarterdeck
    const fx = Y.hq.x0 - 3.6, fz = Y.hq.z0 - 2.4;
    B.box(fx - 1.1, 0, fz - 1.1, fx + 1.1, 0.48, fz + 1.1, 'ashlar');
    const mast = new THREE.CylinderGeometry(0.07, 0.13, 15.0, 10);
    mast.translate(fx, 7.98, fz);
    B.addGeo(mast, 'white', true);
    const yard = new THREE.CylinderGeometry(0.045, 0.055, 5.4, 8);
    yard.rotateZ(Math.PI / 2);
    yard.translate(fx, 11.8, fz);
    B.addGeo(yard, 'white', false);
    const fin = new THREE.SphereGeometry(0.16, 10, 8);
    fin.translate(fx, 15.55, fz);
    B.addGeo(fin, 'gold', false);
    B.box(fx + 0.1, 12.6, fz - 0.01, fx + 3.4, 14.7, fz + 0.01, 'fabricBlue', ncn);

    // Duty Board stand beside HQ entrance (offset right of door so OOD spawns clear)
    const bx = hcx + 5.8, bz = Y.hq.z0 - 2.6;
    B.box(bx - 0.07, 0, bz - 0.07, bx + 0.07, 1.25, bz + 0.07, 'woodDark', nc);
    B.box(bx - 1.0, 1.25, bz - 0.06, bx + 1.0, 2.4, bz + 0.06, 'woodDark', nc);
    sign(B, ['NAVY YARD DUTY BOARD', 'Commands posted at ' + NAVY_YARD_NAME], bx, 1.82, bz - 0.08, Math.PI, 1.88, 1.02, { bg: '#0f1c30', size: 42 });
    B.phys.addBox(bx - 1.0, 0, bz - 0.2, bx + 1.0, 2.4, bz + 0.2, 'desk');

    // Interactive Spot 1: Navy Yard Duty Board
    B.spot({
      kind: 'navyyard', sub: 'duty', key: 'navyyard:duty',
      x: bx, y: 1.0, z: bz - 1.2, r: 1.8, room: 'navyyard',
      label: 'Read the Navy Yard duty board: commands posted at ' + NAVY_YARD_NAME,
    });

    // Interactive Spot 2: Yard Commandant's Quarterdeck (naval orders & yard readiness)
    B.spot({
      kind: 'navyyard', sub: 'quarterdeck', key: 'navyyard:quarterdeck',
      x: hcx, y: 1.0, z: Y.hq.z0 - 3.0, r: 1.8, room: 'navyyard',
      label: 'Yard Commandant’s Quarterdeck: naval orders & yard readiness',
    });
  }

  // Four command quarters & workshop blocks (aligned with MARS's NAVY_UNIT_KEYS)
  for (const b of Y.blocks) {
    const U = UNITS[b.k] || { n: b.k };
    yardBlock(B, b, 6.4, (U.n || b.k).toUpperCase(), b.sub, b.k === 'line_navy' ? 'facade' : 'brick');
    B.spot({ kind: 'cmdpost', unit: b.k, key: 'navyyard:post:' + b.k, x: (b.x0 + b.x1) / 2, y: 1.0, z: b.z0 - 1.6, r: 2.0, room: 'navyyard', label: `${U.n || b.k} Command Post: qualify for ${U.tab ? U.tab[0] + ' rocker' : 'command posting'}` });
  }
  B.spot({ kind: 'seamanship', where: 'navyyard', key: 'navyyard:seamanship', x: (Y.pier.x0 + Y.pier.x1) / 2, y: 1.0, z: Y.pier.z0 + 2.0, r: 2.4, room: 'navyyard', label: 'Esopus Wharf Seamanship Practical: rigging, helm & qualification' });

  // Brick foundry chimney stack beside the Ordnance workshop
  {
    const cx = 747, cz = 122;
    B.box(cx - 1.4, 0, cz - 1.4, cx + 1.4, 2.4, cz + 1.4, 'ashlar');
    const stack = new THREE.CylinderGeometry(0.75, 1.15, 15.5, 12);
    stack.translate(cx, 10.1, cz);
    B.addGeo(stack, 'brick', true);
  }

  // Graving Drydock #1: stepped masonry walls, concrete floor, keel blocks, frigate hull under refit, derrick crane
  {
    const D = Y.drydock, dcx = (D.x0 + D.x1) / 2, dcz = (D.z0 + D.z1) / 2;
    B.box(D.x0, -2.5, D.z0, D.x1, -2.2, D.z1, 'concrete', { cast: false });
    // Coping & stepped granite walls around the graving basin
    const cop = 1.0;
    B.box(D.x0 - cop, -2.2, D.z0 - cop, D.x1 + cop, 0.2, D.z0, 'ashlar');
    B.box(D.x0 - cop, -2.2, D.z1, D.x1 + cop, 0.2, D.z1 + cop, 'ashlar');
    B.box(D.x0 - cop, -2.2, D.z0, D.x0, 0.2, D.z1, 'ashlar');
    B.box(D.x1, -2.2, D.z0, D.x1 + cop, 0.2, D.z1, 'ashlar');
    // Interior altar steps along north & south walls
    for (let st = 0; st < 2; st++) {
      const yTop = -0.6 - st * 0.8, inset = (st + 1) * 1.1;
      B.box(D.x0, -2.2, D.z0, D.x1, yTop, D.z0 + inset, 'ashlar', nc);
      B.box(D.x0, -2.2, D.z1 - inset, D.x1, yTop, D.z1, 'ashlar', nc);
    }
    B.phys.addBox(D.x0, -2.2, D.z0, D.x1, 0.0, D.z1, 'water');
    drydockShip(B, dcx, dcz);
    derrickCrane(B, dcx + 6, D.z0 - 2.6);
    sign(B, ['GRAVING DRYDOCK NO. 1', 'Refit: CNS Esopus'], dcx - 12, 1.5, D.z0 - 1.1, Math.PI, 4.2, 0.85, { bg: '#101d32', size: 46 });

    // Interactive Spot 3: Drydock Inspection
    B.spot({
      kind: 'navyyard', sub: 'drydock', key: 'navyyard:drydock',
      x: dcx - 12, y: 1.0, z: D.z0 - 2.4, r: 2.0, room: 'navyyard',
      label: 'Inspect Graving Drydock No. 1 (CNS Esopus refit)',
    });
  }

  // Fitting-Out Basin & Wet Slip: stone quay, dark harbor water, timber finger pier, bollards, moored cutters
  {
    const W = Y.slip;
    B.box(W.x0, -1.6, W.z0, W.x1, -1.3, W.z1, 'concrete', { cast: false });
    const wg = new THREE.PlaneGeometry(W.x1 - W.x0, W.z1 - W.z0);
    wg.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      wg,
      new THREE.MeshStandardMaterial({ color: 0x204258, roughness: 0.16, metalness: 0.38, transparent: true, opacity: 0.92 })
    );
    water.position.set((W.x0 + W.x1) / 2, -0.18, (W.z0 + W.z1) / 2);
    B.extra.push(water);
    // Stone quay coping around the slip
    B.box(W.x0 - 0.8, -1.5, W.z0 - 0.8, W.x1 + 0.8, 0.22, W.z0, 'ashlar');
    B.box(W.x0 - 0.8, -1.5, W.z1, W.x1 + 0.8, 0.22, W.z1 + 0.8, 'ashlar');
    B.box(W.x0 - 0.8, -1.5, W.z0, W.x0, 0.22, W.z1, 'ashlar');
    B.box(W.x1, -1.5, W.z0, W.x1 + 0.8, 0.22, W.z1, 'ashlar');
    B.phys.addBox(W.x0, -1.5, W.z0, W.x1, 0.0, W.z1, 'water');
    // Timber fitting-out finger pier projecting south from the north quay
    const px = (W.x0 + W.x1) / 2;
    B.box(px - 2.6, 0.05, W.z0 - 0.2, px + 2.6, 0.36, W.z0 + 34, 'woodDark', { tag: 'walk' });
    for (let z = W.z0 + 2; z <= W.z0 + 33; z += 4.5) {
      for (const sx of [-2.3, 2.3]) {
        const pile = new THREE.CylinderGeometry(0.18, 0.21, 1.8, 8);
        pile.translate(px + sx, -0.5, z);
        B.addGeo(pile, 'bark', true);
      }
    }
    // Two moored naval patrol cutters alongside the finger pier
    harborCutter(B, px - 10.5, W.z0 + 18);
    harborCutter(B, px + 10.5, W.z0 + 22);
    // Cast-iron mooring bollards along the quay apron
    for (let x = Y.drydock.x0 + 4; x <= Y.slip.x1 - 4; x += 12) {
      bollard(B, x, Y.pier.z1 + 0.4);
    }
  }

  // Warm harbor lamps along the drive, quarterdeck, and quay promenade
  for (const z of [22, 46]) { lamp?.(gx - 5.4, z); lamp?.(gx + 5.4, z); }
  for (let x = 720; x <= 852; x += 26) { lamp?.(x, Y.pier.z0 + 1.2); }
  for (const x of [716, 730]) { tree?.(x, 76, 0.9); }

  B.room('navyyard', NAVY_YARD_NAME, 'Home Fleet Drydock & Fitting-Out Basin', Y.x0, Y.z0, Y.x1, Y.z1, -1, 45, {
    indoor: false, reverb: 0.06, surface: 'stone', pri: 1,
  });

  // Expose exact geometry anchor for MARS's game/garrison.js and map/telemetry consumers
  out.navyYard = {
    name: NAVY_YARD_NAME,
    x0: Y.x0, x1: Y.x1, z0: Y.z0, z1: Y.z1,
    gx: Y.gx,
    gate: Y.gate,
    hq: Y.hq,
    parade: Y.parade,
    pier: Y.pier,
    dock: Y.pier,
    drydock: Y.drydock,
    slip: Y.slip,
    blocks: Y.blocks,
  };
}

// ------------------------------------------------------------------ interactive spots
function fallbackNavyDutySheet(G) {
  const students = G.career?.s?.acadService?.students || [];
  const navalKeys = ['raider', 'marine', 'sub', 'line_navy'];
  const posted = students.filter((st) => st && st.status !== 'student' && (st.acad === 'naval' || navalKeys.includes(st.unit?.k)));
  const cadets = students.filter((st) => st && st.acad === 'naval' && st.status === 'student');
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, NAVY_YARD_NAME + ' · Yard Command Headquarters'), el('h2', null, 'The Navy Yard duty board'));
    doc.append(el('p', null, posted.length
      ? `${posted.length} naval officers on the active Home Fleet & Navy Yard roll (${cadets.length} midshipmen currently in training at the Naval Academy).`
      : `No graduated naval officers are posted to the yard yet (${cadets.length} midshipmen currently on the roll at the Naval Academy).`));
    for (const k of navalKeys) {
      const U = UNITS[k]; if (!U) continue;
      const list = posted.filter((st) => st.unit?.k === k);
      doc.append(el('h3', null, U.n + (U.tab ? ' · ' + U.tab[0] + ' tab' : '') + ` (${list.length})`));
      if (!list.length) { doc.append(el('p', { style: { opacity: '0.72' } }, 'Standby billet — ' + (U.why || 'Home Fleet rotation') + '.')); continue; }
      const ul = el('ul');
      for (const st of list) ul.append(el('li', null, `${st.rank || 'Ensign'} ${st.name}${st.ribbons?.length ? ' · ' + st.ribbons.length + ' ribbon(s)' : ''}`));
      doc.append(ul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

function drydockSheet(G) {
  const s = G.career?.s || {};
  const day = s.day || 1;
  const pct = Math.min(98, 42 + ((day * 7) % 54));
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, NAVY_YARD_NAME + ' · Graving Drydock No. 1'), el('h2', null, 'Drydock Inspection — CNS Esopus'));
    doc.append(el('p', null, `Home Fleet patrol frigate CNS Esopus is shored on timber keel blocks for hull scraping, rudder-post refit, and boiler overhaul. Refit progress: ${pct}%.`));
    const ul = el('ul', null,
      el('li', null, 'Keel blocks & timber shores: sound, plumb, zero list.'),
      el('li', null, 'Antifouling copper-oxide bottom coat: two coats cured.'),
      el('li', null, 'Harbor derrick crane: rigged for forward turret & hoist lifts.'),
      el('li', null, 'Wet fitting-out basin: two patrol cutters moored and fuelled.')
    );
    doc.append(ul);
    doc.append(el('div', { class: 'acts' },
      el('button', { class: 'btn primary', onclick: () => {
        try { G.career?.log?.('Inspected CNS Esopus in Graving Drydock No. 1 at ' + NAVY_YARD_NAME + ' (' + pct + '% complete).', 'town'); } catch (e) { /* */ }
        done('inspected');
        G.ui?.toast?.('Drydock inspection logged: CNS Esopus refit at ' + pct + '%.', 4000);
      } }, 'Log official drydock inspection'),
      el('button', { class: 'btn', onclick: () => done(null) }, 'Close')
    ));
  });
}

function quarterdeckSheet(G) {
  const s = G.career?.s || {};
  const orders = (s.navyYardOrders ||= []);
  const directives = [
    'Expedite CNS Esopus refit to double watch',
    'Order full dress morning quarters on the yard square',
    'Inspect Sea Raider & Fleet Marine readiness at the piers',
    'Grant shore liberty in Esopus for the off-watch division',
  ];
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', { class: 'kick' }, NAVY_YARD_NAME), el('h2', null, 'Yard Commandant’s Quarterdeck'));
    doc.append(el('p', null, 'Home Fleet refit, ordnance issue, and harbour watch are directed from this quarterdeck. Signal flags fly from the yardarm when the basin is active.'));
    doc.append(el('h3', null, 'Issue a yard directive'));
    const row = el('div', { class: 'acts', style: { flexWrap: 'wrap' } });
    for (const d of directives) {
      row.append(el('button', { class: 'btn', onclick: () => {
        orders.unshift({ day: s.day || 1, text: d });
        if (orders.length > 15) orders.length = 15;
        try { G.career?.log?.(NAVY_YARD_NAME + ' Quarterdeck order: ' + d + '.', 'town'); } catch (e) { /* */ }
        done('order');
        G.ui?.toast?.('Yard directive logged: ' + d + '.', 4000);
      } }, d));
    }
    doc.append(row);
    if (orders.length) {
      doc.append(el('h3', null, 'Recent yard orders'));
      const ul = el('ul');
      for (const o of orders.slice(0, 6)) ul.append(el('li', null, 'Day ' + o.day + ': ' + o.text));
      doc.append(ul);
    }
    doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
  });
}

export async function useNavyYardSpot(G, sp) {
  if (!sp || G.ui?.busy) return;
  if (sp.sub === 'duty') {
    try {
      const m = await import('../game/garrison.js');
      if (typeof m.navyYardSheet === 'function') return m.navyYardSheet(G);
    } catch (e) { console.warn('navyyard duty', e); }
    return fallbackNavyDutySheet(G);
  }
  if (sp.sub === 'drydock') return drydockSheet(G);
  if (sp.sub === 'quarterdeck') return quarterdeckSheet(G);
}
