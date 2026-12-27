// The Bureau of State Intelligence: the nation's own intelligence service, an original body. Its headquarters stand
// on a measured site west of the Military College: the footprint (x 430..470, z -168..-142) was chosen by testing
// every collider in the built world with an 8 m setback, so it touches no other building, wall or road.
// A walk-in block: the entrance lobby facing south, the operations floor with the situation wall, and the Director's
// office at the back. The intel work (agents, postings, operations, reports) is done from the operations desk.
import * as THREE from 'three';
import { G as FURN, portraitTexture, signTexture } from './furniture.js';
import { hashStr } from '../util.js';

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
  // The inner rooms use period furnishings and clear working paths; the floor and fittings stay inside the shell.
  B.box(x0 + T, F, z0 + T, x1 - T, F + 0.018, z1 - T, 'woodFloor', { collide: false, cast: false });
  B.box(x0 + T, h - 0.22, z0 + T, x1 - T, h - 0.18, z1 - T, 'ceiling', { collide: false, cast: false });
  for (const x of [x0 + T, x1 - T - 0.06]) {
    B.box(x, 0, z0 + T, x + 0.06, h - 0.25, z1 - T, 'plaster', { collide: false, cast: false });
    B.box(x, 0, z0 + T, x + 0.06, 1.18, z1 - T, 'woodPanel', { collide: false, cast: false });
    B.box(x, 1.18, z0 + T, x + 0.06, 1.25, z1 - T, 'brass', { collide: false, cast: false });
  }
  for (const y of [1.4, 5.6]) for (let x = x0 + 3; x < x1 - 2; x += 4) {
    if (Math.abs(x - cx) < 2.8) continue;
    for (const z of [z0 + T + 0.05, z1 - T - 0.05]) B.box(x - 0.85, y, z - 0.015, x + 0.85, y + 1.9, z + 0.015, 'window', { collide: false, cast: false });
  }
  // lobby: a formal runner, staffed registry counter, waiting benches and the memorial wall
  B.box(cx - 1.7, F + 0.02, z1 - 7.1, cx + 1.7, F + 0.04, z1 - 0.55, 'carpetRed', { collide: false, cast: false });
  B.box(cx - 2.2, F, z1 - 4.6, cx + 2.2, F + 0.02, z1 - 3.4, 'brass', { collide: false, cast: false });
  B.box(x0 + 3, 0, lz + 2, x0 + 7, 1.04, lz + 2.9, 'walnut', { tag: 'desk' });
  B.box(x0 + 2.8, 1.04, lz + 1.9, x0 + 7.2, 1.14, lz + 3.0, 'walnut', { collide: false });
  B.box(x0 + 4.2, 1.15, lz + 2.25, x0 + 5.4, 1.18, lz + 2.7, 'paper', { collide: false, cast: false });
  B.instance('chair', FURN.chair, 'leather', x0 + 5, 0, lz + 1.0, 0);
  for (const [x, ry] of [[x0 + 2.0, Math.PI / 2], [x1 - 2.0, -Math.PI / 2]]) {
    B.instance('bench', FURN.bench, 'walnut', x, 0, lz + 4.6, ry);
    B.phys.addBox(x - 0.32, 0, lz + 3.6, x + 0.32, 0.55, lz + 5.6, 'bench');
  }
  plate(B, ['IN MEMORY OF THOSE WHO SERVED IN SILENCE', '\u2605 \u2605 \u2605 \u2605 \u2605 \u2605 \u2605'], 8, 2.2, x1 - T - 0.02, 3, z1 - 4, -Math.PI / 2, { bg: '#e9e4d8', fg: '#1b2330', size: 48 });
  plate(B, ['OPERATIONS FLOOR', 'AGENT POSTS \u00b7 REPORTS \u00b7 DISPATCH'], 7.2, 1.15, cx, 4.7, lz - 0.18, 0, { bg: '#1b2330', fg: '#e8dcc0', size: 48 });
  // operations floor: a working chart board, six staffed stations and locked-looking files, not empty rows of boxes
  const map = operationsMap();
  framedChart(B, map, cx + 6, 3.8, z0 + T + 0.17, 13.2, 3.5, 0, 'walnut');
  B.box(cx + 2.0, F + 0.02, dz + 2.1, cx + 18.0, F + 0.04, lz - 0.8, 'carpetGreen', { collide: false, cast: false });
  for (const z of [dz + 7.0, dz + 10.0]) for (const x of [cx + 3.5, cx + 9.5, cx + 15.5]) desk(B, x, z);
  recordShelf(B, x1 - 0.85, dz + 5.1, -Math.PI / 2, 'fabricRed');
  recordShelf(B, x1 - 0.85, dz + 8.2, -Math.PI / 2, 'fabricBlue');
  framedChart(B, map, x1 - 0.46, 4.2, dz + 5.0, 2.5, 2.2, -Math.PI / 2, 'walnut');
  // director's office: a private working desk, visitor chairs, correspondence shelves and a wall chart
  B.box(x0 + 1.0, F + 0.02, z0 + 0.8, cx - 1.0, F + 0.04, dz - 0.8, 'carpetBlue', { collide: false, cast: false });
  desk(B, x0 + 7, z0 + 2.6);
  for (const x of [x0 + 3.4, x0 + 10.2]) B.instance('chair', FURN.chair, 'leather', x, 0, dz - 1.5, Math.PI);
  recordShelf(B, x0 + 0.85, z0 + 2.0, Math.PI / 2, 'fabricRed');
  recordShelf(B, x0 + 0.85, z0 + 5.0, Math.PI / 2, 'fabricBlue');
  framedChart(B, map, cx - 0.17, 4.0, z0 + 1.85, 2.6, 2.0, -Math.PI / 2, 'walnut');
  {
    const portrait = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.45), new THREE.MeshStandardMaterial({ map: portraitTexture(1813), roughness: 0.8, side: THREE.DoubleSide }));
    portrait.position.set(cx - 0.17, 4.0, z0 + 5.0); portrait.rotation.y = -Math.PI / 2; portrait.userData.zone = B.zone || 'out'; B.extra.push(portrait);
    B.instance('frame', FURN.frame, 'walnut', cx - 0.17, 4.0, z0 + 5.0, -Math.PI / 2, 0.85, 0.85, 1, false);
  }
  for (const [x, z] of [[cx, z1 - 4.8], [cx + 6, dz + 6.3], [cx + 12, dz + 6.3], [cx + 6, dz + 9.5], [x0 + 7, z0 + 3.2]]) {
    B.instance('chFrame', FURN.chandelierFrame, 'brass', x, h - 1.8, z, 0, 0.48, 0.48, 0.48, false);
    B.instance('chBulbs', FURN.chandelierBulbs, 'lampGlow', x, h - 1.8, z, 0, 0.48, 0.48, 0.48, false);
    B.light(x, h - 2.0, z, 0xffdfaf, 15, 12, 'ia:hq');
  }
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
