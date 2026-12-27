// The Bureau of State Intelligence: the nation's own intelligence service, an original body. Its headquarters stand
// on a measured site west of the Military College: the footprint (x 430..470, z -168..-142) was chosen by testing
// every collider in the built world with an 8 m setback, so it touches no other building, wall or road.
// A walk-in block: the entrance lobby facing south, the operations floor with the situation wall, and the Director's
// office at the back. The intel work (agents, postings, operations, reports) is done from the operations desk.
import * as THREE from 'three';
import { signTexture } from './furniture.js';
import { hashStr } from '../util.js';

export const HQ = { x0: 430, x1: 470, z0: -168, z1: -142, h: 9, cx: 450 };
const T = 0.4;   // wall thickness

function plate(B, lines, w, h, x, y, z, ry, o = {}) {
  const tex = signTexture(lines, { w: 1024, h: Math.round(1024 * h / w), bg: o.bg || '#1b2330', fg: o.fg || '#e8dcc0', size: o.size || 64 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m); return m;
}

export function buildIntelHQ(B, out) {
  const { x0, x1, z0, z1, h, cx } = HQ, F = 0.15;
  // plinth, floor and roof slab
  B.box(x0 - 1.2, -0.3, z1, x1 + 1.2, F, z1 + 6, 'gravel', { tag: 'walk', cast: false });             // forecourt to the south
  B.box(x0, -0.3, z0, x1, F, z1, 'marbleFloor', { tag: 'floor', cast: false });
  B.box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.5, z1 + 0.3, 'ashlar', { cast: false });
  B.box(x0, h - 0.1, z0, x1, h, z1, 'ceiling', { collide: false, cast: false });
  // outer walls: the south front has a 4 m doorway at the centre
  B.box(x0, 0, z0, x0 + T, h, z1, 'ashlar', { tag: 'wall' });
  B.box(x1 - T, 0, z0, x1, h, z1, 'ashlar', { tag: 'wall' });
  B.box(x0, 0, z0, x1, h, z0 + T, 'ashlar', { tag: 'wall' });
  B.box(x0, 0, z1 - T, cx - 2, h, z1, 'ashlar', { tag: 'wall' });
  B.box(cx + 2, 0, z1 - T, x1, h, z1, 'ashlar', { tag: 'wall' });
  B.box(cx - 2, 3.6, z1 - T, cx + 2, h, z1, 'ashlar', { tag: 'wall' });
  // windows on the long sides, set into the wall face
  for (let x = x0 + 3; x < x1 - 2; x += 4) for (const y of [1.4, 5.6]) {
    B.box(x - 0.9, y, z1 + 0.01, x + 0.9, y + 2, z1 + 0.05, 'window', { collide: false, cast: false });
    B.box(x - 0.9, y, z0 - 0.05, x + 0.9, y + 2, z0 - 0.01, 'window', { collide: false, cast: false });
  }
  // the portico: four columns before the door, a pediment band with the name
  for (const dx of [-5, -2.6, 2.6, 5]) B.box(cx + dx - 0.35, F, z1 + 2.2, cx + dx + 0.35, 7.2, z1 + 2.9, 'ashlar', { tag: 'wall' });
  B.box(cx - 6, 7.2, z1, cx + 6, 8.2, z1 + 3.2, 'ashlar', { cast: true });
  plate(B, ['BUREAU OF STATE INTELLIGENCE'], 11, 0.8, cx, 7.7, z1 + 3.22, 0, { bg: '#cfc4ab', fg: '#1b2330', size: 70 });
  // interior partition: lobby (south 8 m) | operations floor | Director's office (north 7 m, west half)
  const lz = z1 - 8, dz = z0 + 7;
  B.box(x0, 0, lz - 0.15, cx - 1.5, 3.6, lz + 0.15, 'plaster', { tag: 'wall' });
  B.box(cx + 1.5, 0, lz - 0.15, x1, 3.6, lz + 0.15, 'plaster', { tag: 'wall' });
  B.box(x0, 3.6, lz - 0.15, x1, h, lz + 0.15, 'plaster', { tag: 'wall' });
  B.box(x0, 0, dz - 0.15, cx - 4, h, dz + 0.15, 'plaster', { tag: 'wall' });
  B.box(cx - 2, 0, dz - 0.15, cx, h, dz + 0.15, 'plaster', { tag: 'wall' });
  B.box(cx - 4, 3, dz - 0.15, cx - 2, h, dz + 0.15, 'plaster', { tag: 'wall' });
  // The Director's office opens directly onto the operations floor through a real doorway.
  const door0 = z0 + 3.4, door1 = z0 + 4.6;
  B.box(cx - 0.15, 0, z0, cx + 0.15, h, door0, 'plaster', { tag: 'wall' });
  B.box(cx - 0.15, 0, door1, cx + 0.15, h, dz, 'plaster', { tag: 'wall' });
  B.box(cx - 0.15, 2.4, door0, cx + 0.15, h, door1, 'plaster', { tag: 'wall' });
  B.box(cx - 0.22, 0, door0 - 0.08, cx + 0.22, 0.08, door1 + 0.08, 'walnut', { collide: false, cast: false });
  // lobby: the seal on the floor, a reception desk, the memorial wall of stars for those lost in service
  B.box(cx - 2.2, F, z1 - 4.6, cx + 2.2, F + 0.02, z1 - 3.4, 'brass', { collide: false, cast: false });
  B.box(x0 + 3, 0, lz + 2, x0 + 7, 1.1, lz + 2.9, 'walnut', { tag: 'desk' });
  plate(B, ['IN MEMORY OF THOSE WHO SERVED IN SILENCE', '\u2605 \u2605 \u2605 \u2605 \u2605 \u2605 \u2605'], 8, 2.2, x1 - T - 0.02, 3, z1 - 4, -Math.PI / 2, { bg: '#e9e4d8', fg: '#1b2330', size: 48 });
  // operations floor: the situation wall and three rows of desks facing it
  plate(B, ['OPERATIONS', 'stations \u00b7 agents \u00b7 reports'], 14, 4.5, cx + 6, 4.2, dz + 0.17, 0, { bg: '#0e1622', fg: '#8fd3ff', size: 56 });
  for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) {
    const x = cx + 6 + k * 2.6, z = dz + 5 + r * 3;
    B.box(x - 0.9, 0, z - 0.4, x + 0.9, 0.76, z + 0.4, 'walnut', { tag: 'desk' });
    B.box(x - 0.3, 0.76, z - 0.25, x + 0.3, 1.1, z - 0.2, 'iron', { collide: false });
  }
  // Director's office: desk, flag and the map
  B.box(x0 + 5, 0, z0 + 2.6, x0 + 9, 0.8, z0 + 3.6, 'walnut', { tag: 'desk' });
  plate(B, ['THE DIRECTOR'], 3, 0.6, x0 + 7, 2.6, z0 + T + 0.02, 0, { size: 60 });
  B.room('ia:hq', 'The Bureau of State Intelligence', 'Headquarters', x0, z0, x1, z1, -1, h, { indoor: true, reverb: 0.35, surface: 'stone', pri: 3 });
  B.spot({ kind: 'ia:ops', x: cx + 6, y: 1.1, z: dz + 2.2, r: 2.4, label: 'The operations desk: agents, postings and operations' });
  B.spot({ kind: 'ia:director', x: x0 + 7, y: 1.1, z: z0 + 4.6, r: 2.0, label: "Call on the Director of the Bureau" });
  B.spot({ kind: 'ia:reception', x: x0 + 5, y: 1.1, z: lz + 3.8, r: 1.8, label: 'The reception desk' });
  out.intelHQ = HQ;
}

// Bureau staff are distinct, established adult citizens, selected consistently for each world.
export function bureauStaff(G) {
  const world = G.seed?.id || G.seed?.name || G.seed?.nation?.name || '';
  const player = G.seed?.you;
  const pool = (Array.isArray(G.seed?.npcs) ? G.seed.npcs : []).filter((n) => {
    const age = Number(n?.age || 40), role = String(n?.role || '');
    return n?.name && age >= 25 && (!player?.id || n.id !== player.id) && (!player?.name || n.name !== player.name) &&
      !/sovereign|president|consul|senator|governor|minister|secretary|judge|student|cadet|midshipman/i.test(role);
  });
  const used = new Set();
  const pick = (key, title) => {
    const c = pool.filter((n) => !used.has(n.id || n.name))
      .map((n) => ({ n, score: Math.abs(hashStr('bsi:' + world + ':' + key + ':' + (n.id || n.name))) }))
      .sort((a, b) => a.score - b.score)[0]?.n;
    if (!c) return null;
    used.add(c.id || c.name);
    return { ...c, bureauTitle: title };
  };
  return {
    director: pick('director', 'Director of the Bureau'),
    duty: [
      pick('day', 'Day Operations Officer'),
      pick('night', 'Night Operations Officer'),
      pick('reception', 'Reception and Registry'),
      pick('analyst', 'Senior Intelligence Analyst'),
    ],
  };
}
