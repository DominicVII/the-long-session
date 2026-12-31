// The Bureau of State Intelligence: the nation's own intelligence service, an original body. Its headquarters stand
// on a measured site west of the Military College: the footprint (x 430..470, z -168..-142) was chosen by testing
// every collider in the built world with an 8 m setback, so it touches no other building, wall or road.
// A walk-in block: the entrance lobby facing south, the operations floor with the situation wall, and the Director's
// office at the back. The intel work (agents, postings, operations, reports) is done from the operations desk.
import * as THREE from 'three';
import { G as FURN, portraitTexture, signTexture } from './furniture.js';
import { hashStr } from '../util.js';
import { buildBureauInterior } from './bureau_interior.js';

export const HQ = { x0: 430, x1: 470, z0: -168, z1: -142, h: 9, cx: 450 };
const T = 0.4;   // wall thickness

function plate(B, lines, w, h, x, y, z, ry, o = {}) {
  const tex = signTexture(lines, { w: 1024, h: Math.round(1024 * h / w), bg: o.bg || '#1b2330', fg: o.fg || '#e8dcc0', size: o.size || 64 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = B.zone || 'out'; B.extra.push(m); return m;
}

function operationsMap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 720;
  const x = c.getContext('2d');
  x.fillStyle = '#ddcda4'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#eee3c5'; x.fillRect(24, 24, 976, 672);
  x.strokeStyle = '#8a6c3e'; x.lineWidth = 8; x.strokeRect(34, 34, 956, 652);
  x.strokeStyle = 'rgba(91,75,51,.18)'; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { const px = 80 + i * 108, py = 90 + i * 74; x.beginPath(); x.moveTo(px, 92); x.lineTo(px, 590); x.stroke(); x.beginPath(); x.moveTo(80, py); x.lineTo(944, py); x.stroke(); }
  x.fillStyle = '#392a1a'; x.textAlign = 'center'; x.font = 'bold 38px Georgia, serif'; x.fillText('FIELD REPORTS  \u00b7  NETWORKS  \u00b7  DISPATCHES', 512, 82);
  x.strokeStyle = '#527d8c'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(160, 522); x.bezierCurveTo(320, 485, 330, 355, 468, 370); x.bezierCurveTo(605, 385, 594, 210, 830, 174); x.stroke();
  x.strokeStyle = '#9b4b36'; x.lineWidth = 6; x.setLineDash([15, 12]); x.beginPath(); x.moveTo(190, 180); x.bezierCurveTo(325, 310, 445, 140, 565, 282); x.bezierCurveTo(700, 435, 780, 440, 852, 548); x.stroke(); x.setLineDash([]);
  for (const [px, py] of [[190, 180], [330, 310], [468, 370], [565, 282], [700, 435], [830, 174], [852, 548]]) {
    x.fillStyle = '#f3e5c4'; x.beginPath(); x.arc(px, py, 13, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#7a3029'; x.lineWidth = 5; x.stroke();
  }
  x.fillStyle = '#392a1a'; x.textAlign = 'left'; x.font = 'italic 23px Georgia, serif';
  x.fillText('Working chart \u00b7 update from verified reports', 80, 646);
  x.textAlign = 'right'; x.fillText('N', 925, 622);
  x.strokeStyle = '#392a1a'; x.lineWidth = 5; x.beginPath(); x.moveTo(925, 600); x.lineTo(925, 540); x.lineTo(909, 566); x.moveTo(925, 540); x.lineTo(941, 566); x.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

function framedChart(B, tex, x, y, z, w, h, ry = 0, material = 'walnut') {
  B.instance('frame', FURN.frame, material, x, y, z, ry, w / 1.42, h / 1.88, 1, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.82), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
  m.position.set(x + Math.sin(ry) * 0.07, y, z + Math.cos(ry) * 0.07); m.rotation.y = ry; m.userData.zone = B.zone || 'out'; B.extra.push(m);
  return m;
}

function desk(B, x, z, material = 'walnut') {
  B.instance('desk', FURN.desk, material, x, 0, z);
  B.instance('chair', FURN.chair, 'leather', x, 0, z - 0.62);
  B.phys.addBox(x - 0.62, 0, z - 0.34, x + 0.62, 0.82, z + 0.34, 'desk');
  B.box(x - 0.28, 0.77, z - 0.12, x + 0.19, 0.79, z + 0.12, 'paper', { collide: false, cast: false });
  B.box(x + 0.29, 0.77, z - 0.12, x + 0.36, 0.9, z + 0.02, 'brass', { collide: false, cast: false });
}

function recordShelf(B, x, z, ry = -Math.PI / 2, cloth = 'fabricRed') {
  B.instance('shelf', FURN.shelf, 'walnut', x, 0, z, ry);
  B.instance('books', FURN.books, cloth, x, 0, z, ry);
  B.phys.addBox(x - 0.3, 0, z - 0.95, x + 0.3, 2.5, z + 0.95, 'prop');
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
  // south front: a 2.2 m double-door entrance, 2.5 m high (the interior fit-out narrows the reveal and hangs the leaves)
  B.box(x0, 0, z1 - T, cx - 1.1, h, z1, 'ashlar', { tag: 'wall' });
  B.box(cx + 1.1, 0, z1 - T, x1, h, z1, 'ashlar', { tag: 'wall' });
  B.box(cx - 1.1, 2.65, z1 - T, cx + 1.1, h, z1, 'ashlar', { tag: 'wall' });
  // windows on the long sides, set into the wall face
  for (let x = x0 + 3; x < x1 - 2; x += 4) for (const y of [1.4, 5.6]) {
    if (!(Math.abs(x - cx) < 2.8 && y < 3.6)) B.box(x - 0.9, y, z1 + 0.01, x + 0.9, y + 2, z1 + 0.05, 'window', { collide: false, cast: false });   // no window over the entrance
    B.box(x - 0.9, y, z0 - 0.05, x + 0.9, y + 2, z0 - 0.01, 'window', { collide: false, cast: false });
  }
  // bronze-lined entrance surround and a plaque above the doors
  for (const dx of [-1.28, 1.1]) B.box(cx + dx, F, z1, cx + dx + 0.18, 2.86, z1 + 0.12, 'walnut', { collide: false, cast: false });
  B.box(cx - 1.28, 2.65, z1, cx + 1.28, 2.86, z1 + 0.12, 'walnut', { collide: false, cast: false });
  plate(B, ['ENTRANCE', 'VISITORS REPORT TO RECEPTION'], 2.4, 0.52, cx, 3.25, z1 + 0.03, 0, { size: 92 });
  // the portico: four columns before the door, a pediment band with the name
  for (const dx of [-5, -2.6, 2.6, 5]) B.box(cx + dx - 0.35, F, z1 + 2.2, cx + dx + 0.35, 7.2, z1 + 2.9, 'ashlar', { tag: 'wall' });
  B.box(cx - 6, 7.2, z1, cx + 6, 8.2, z1 + 3.2, 'ashlar', { cast: true });
  plate(B, ['BUREAU OF STATE INTELLIGENCE'], 11, 0.8, cx, 7.7, z1 + 3.22, 0, { bg: '#cfc4ab', fg: '#1b2330', size: 70 });
  // The fitted interior (lobby and security, spine corridor, briefing room, analyst floors, Director's office,
  // records vault, stair to the upper floor) is built by bureau_interior.js into a group culled while the player is away.
  const lz = z1 - 8, dz = z0 + 7;   // kept: the interaction spots below are placed from these
  try { buildBureauInterior(B, HQ); } catch (e) { console.warn('bureau interior', e); }
  B.room('ia:hq', 'The Bureau of State Intelligence', 'Headquarters', x0, z0, x1, z1, -1, h, { indoor: true, reverb: 0.35, surface: 'wood', pri: 3 });
  B.spot({ kind: 'ia:ops', x: cx + 6, y: 1.1, z: dz + 2.2, r: 2.4, label: 'The operations desk: agents, postings and operations' });
  B.spot({ kind: 'ia:director', x: x0 + 7, y: 1.1, z: z0 + 4.6, r: 2.5, label: "Call on the Director of the Bureau" });
  B.spot({ kind: 'ia:reception', x: x0 + 5, y: 1.1, z: lz + 3.5, r: 2.2, label: 'The reception desk' });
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
