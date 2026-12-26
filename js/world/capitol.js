// The Capitol of the Crown of Aurelis: one continuous building, every room walkable.
// Axes: +X east, +Z south, Y up. Main floor at Y=3, House pit at -1, Engine basement at -2.
import * as THREE from 'three';
import { palaceRoom, girandole, torchere, bust, fauteuil, consoleMirror, orangeTub, PG } from './palace.js';
import { G, flagTexture, portraitTexture, signTexture, muralTexture } from './furniture.js';
import { sgPortraitMeshes } from './sgportrait.js';
import { rng } from '../util.js';
import { furnishCapitol } from './furnish.js';
import { buildSovereignQuarters } from './sovquarters.js';

export const Y = 3, YP = -1, YB = -2;
// The building's footprint (main block and the two wings), below the roofline.
const FOOT = [[-51, -27, 35, 27], [-39.2, -57.2, 25.2, -26], [-41.2, 26, 29.2, 63.2]];
export function insideCapitol(x, y, z) {
  if (y > 15.8 || y < -4) return x * x + z * z < 13.5 * 13.5 && y < 40; // under the dome
  for (const [x0, z0, x1, z1] of FOOT) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
  return false;
}
const D = (at, w = 2.2, h = 3.4) => ({ at, w, h });

function flipGeo(g) {
  const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}
// Inward-facing arc wall with world-ish UVs (u = arc length, v = height)
function arcWall(R, a0, a1, y0, y1, uvs, inward = true, seg = 24) {
  const P = [], Nn = [], U = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a), n = inward ? -1 : 1;
    P.push(c * R, y0, s * R, c * R, y1, s * R); Nn.push(c * n, 0, s * n, c * n, 0, s * n);
    const u = (a * R) / uvs; U.push(u, y0 / uvs, u, y1 / uvs);
    if (i < seg) { const b = i * 2; if (inward) I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); else I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
// Triangular prism (pediment) along Z, apex up
function pediment(x0, x1, z0, z1, y0, y1, uvs) {
  const zm = (z0 + z1) / 2;
  const sh = new THREE.Shape([new THREE.Vector2(z0, y0), new THREE.Vector2(z1, y0), new THREE.Vector2(zm, y1)].map(v => v));
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false });
  g.rotateY(Math.PI / 2); g.translate(x0, 0, 0);
  // ExtrudeGeometry after rotateY: shape x->-z... rebuild uvs from positions
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) + p.getX(i)) / uvs, p.getY(i) / uvs);
  return g;
}

export function buildCapitol(B, M, seed, opt = {}) {
  const ROYAL = !!opt.royal, ROYAL_ALL = ROYAL;
  B.zone = 'in';
  const r = rng(541);
  const P = B.phys;
  const out = { seats: { house: [], senate: [], committee: [], cabinet: [], court: [], press: [], caucus: [], cloak: [] } };
  const chand = (x, y, z, room, s = 1, intensity = 40, range = 20) => {
    B.instance('chFrame', G.chandelierFrame, 'brass', x, y - 1.4 * s, z, 0, s, s, s, false);
    B.instance('chBulbs', G.chandelierBulbs, 'lampGlow', x, y - 1.4 * s, z, 0, s, s, s, false);
    B.light(x, y - 1.6 * s, z, 0xffd6a0, intensity, range, room);
  };
  const sconce = (x, y, z, ry, room) => { B.instance('sconce', G.sconce, 'brass', x, y, z, ry, 1, 1, 1, false); };
  const portrait = (x, y, z, ry, k) => {
    B.instance('pframe', G.frame, 'gold', x, y, z, ry, 1, 1, 1, false);
    const m = new THREE.Mesh(G.canvas(), new THREE.MeshStandardMaterial({ map: portraitTexture(k), roughness: 0.6 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m);
  };
  const windowPanel = (x0, y0, z0, x1, y1, z1) => B.box(x0, y0, z0, x1, y1, z1, 'window', { collide: false, cast: false });
  const desk = (x, y, z, ry, seatList, room, id) => {
    B.instance('desk', G.desk, 'woodDark', x, y, z, ry);
    const cx = x - Math.sin(ry) * 0.62, cz = z - Math.cos(ry) * 0.62;
    B.instance('chair', G.chair, 'leather', cx, y, cz, ry);
    P.addCyl(x, z, 0.5, y, y + 0.8, 'desk');
    const s = B.seat(cx, y + 0.46, cz, ry, room, 'desk', id); seatList && seatList.push(s); return s;
  };

  // ======================= ROTUNDA =======================
  const RI = 11, RO = 12.2, TOP = 20;
  B.box(-RO, Y - 0.3, -RO, RO, Y, RO, 'checker', { tag: 'floor' });
  { const g = new THREE.CircleGeometry(2.2, 48); g.rotateX(-Math.PI / 2); g.translate(0, Y + 0.006, 0); B.addGeo(g, 'brass', false);
    const g2 = new THREE.RingGeometry(3.2, 3.5, 64); g2.rotateX(-Math.PI / 2); g2.translate(0, Y + 0.006, 0); B.addGeo(g2, 'brass', false); }
  const doorsA = [0, Math.PI / 2, Math.PI, Math.PI * 1.5], gap = 0.16;
  for (let i = 0; i < 4; i++) {
    const a0 = doorsA[i] + gap, a1 = doorsA[i] + Math.PI / 2 - gap;
    B.addGeo(arcWall(RI, a0, a1, Y, TOP, M.ashlarIn.userData.uv), 'ashlarIn');
    B.addGeo(arcWall(RI - 0.06, a0, a1, Y, Y + 1.2, M.marbleWall.userData.uv), 'marbleWall');
    for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; P.addCyl(Math.cos(a) * (RI + 0.7), Math.sin(a) * (RI + 0.7), 0.75, Y, TOP, 'wall'); }
    // pilasters
    for (let k = 1; k <= 3; k++) { const a = a0 + (a1 - a0) * k / 4; B.column(Math.cos(a) * (RI - 0.35), Math.sin(a) * (RI - 0.35), Y, 13, 0.42, 'marbleWall', false); }
  }
  // door reveals (lintels over the four openings)
  for (let i = 0; i < 4; i++) {
    const a = doorsA[i], c = Math.cos(a), s = Math.sin(a);
    B.addGeo(arcWall(RI, a - gap, a + gap, Y + 6.2, TOP, M.ashlarIn.userData.uv, true, 4), 'ashlarIn');
    // side jambs
    for (const sg of [-1, 1]) { const aa = a + sg * gap; const jx = Math.cos(aa) * (RI + 0.6), jz = Math.sin(aa) * (RI + 0.6); B.box(jx - 0.35, Y, jz - 0.35, jx + 0.35, Y + 6.4, jz + 0.35, 'marbleWall', { collide: false }); }
  }
  // frieze band and dome
  B.addGeo(arcWall(RI - 0.15, 0, Math.PI * 2, TOP - 1.6, TOP - 0.2, 1, true, 96), 'brass', false);
  { const g = new THREE.SphereGeometry(RI, 64, 24, 0, Math.PI * 2, 0.1, Math.PI / 2 - 0.1); flipGeo(g); g.translate(0, TOP, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2); B.addGeo(g, 'domeIn', false); }
  { const g = new THREE.CylinderGeometry(1.15, 1.15, 3, 24, 1, true); flipGeo(g); g.translate(0, TOP + RI + 0.8, 0); B.addGeo(g, 'window', false);
    const c = new THREE.CircleGeometry(1.15, 24); c.rotateX(Math.PI / 2); c.translate(0, TOP + RI + 2.3, 0); B.addGeo(c, 'window', false); }
  // the mural on the inside of the dome: painted flat, as seen from the floor, and laid onto the shell
  { const g = new THREE.SphereGeometry(RI - 0.06, 72, 28, 0, Math.PI * 2, 0.085, Math.PI / 2 - 0.2); flipGeo(g);
    const pos = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i), ang = Math.atan2(pz, px), k = Math.acos(Math.min(1, py / (RI - 0.06))) / (Math.PI / 2) * 0.5; uv.setXY(i, 0.5 + Math.cos(ang) * k, 0.5 + Math.sin(ang) * k); }
    g.translate(0, TOP, 0);
    const tex = muralTexture(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.92 }));
    m.userData.zone = 'in'; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m); out.mural = m; }
  chand(0, TOP - 2, 0, 'rotunda', 1.8, 60, 26);
  out.oculus = new THREE.Vector3(0, TOP + RI, 0);
  B.room('rotunda', 'The Rotunda', 'Under the dome', -RI, -RI, RI, RI, Y, TOP + RI, { reverb: 0.9 });
  B.node('rot', 0, Y, 0); B.node('rotE', 8.5, Y, 0); B.node('rotW', -8.5, Y, 0); B.node('rotN', 0, Y, -8.5); B.node('rotS', 0, Y, 8.5);
  B.node('rotNE', 6, Y, -6); B.node('rotNW', -6, Y, -6); B.node('rotSE', 6, Y, 6); B.node('rotSW', -6, Y, 6);
  B.link('rotE', 'rot', 'rotW'); B.link('rotN', 'rot', 'rotS'); B.link('rotE', 'rotNE', 'rotN', 'rotNW', 'rotW', 'rotSW', 'rotS', 'rotSE', 'rotE');
  B.node('dE', RO + 0.6, Y, 0); B.node('dW', -RO - 0.6, Y, 0); B.node('dN', 0, Y, -RO - 0.6); B.node('dS', 0, Y, RO + 0.6);
  B.link('rotE', 'dE'); B.link('rotW', 'dW'); B.link('rotN', 'dN'); B.link('rotS', 'dS');

  // ======================= STATUARY CORRIDOR =======================
  const CX0 = RO, CX1 = 34;
  B.roomShell(CX0, -5, CX1, 5, Y, 9, 'ashlarIn', { w: [D(0, 3.4, 6.2)], e: [D(0, 3.8, 6.6)], n: [D(18, 2.4, 3.6)], s: [D(28, 2.4, 3.6)] },
    { floor: 'marble', ceiling: 'domeIn', wainscot: 'marbleWall', cornice: 'marbleWall', trim: 'marbleWall' });
  // the colonnade stands clear of the two doors: the committee wing to the north (x 18) and the Press Room to the south (x 28)
  for (let x = 14.5; x <= 32; x += 3.5) { if (Math.abs(x - 18) > 2) B.column(x, -3.7, Y, 8.6, 0.36); if (Math.abs(x - 28) > 2) B.column(x, 3.7, Y, 8.6, 0.36); }
  for (let x = 16; x <= 31; x += 7) { windowPanel(x - 1.4, Y + 8.98, -2, x + 1.4, Y + 9.02, 2); B.light(x, Y + 7.5, 0, 0xfff1dd, 26, 16, 'corridor'); }
  sconce(15.5, Y + 3.2, -4.55, 0, 'corridor'); sconce(31, Y + 3.2, 4.55, Math.PI, 'corridor');
  // pedestal of the bronze
  B.box(22.1, Y, -0.9, 23.9, Y + 1.5, 0.9, 'marbleWall', { tag: 'pedestal' });
  B.box(21.9, Y, -1.1, 24.1, Y + 0.25, 1.1, 'marbleWall', { collide: false });
  B.box(21.95, Y + 1.45, -0.95, 24.05, Y + 1.6, 0.95, 'marbleWall', { collide: false });
  out.bronze = { x: 23, y: Y + 1.6, z: 0, yaw: Math.PI / 2 };
  // side statues in niches (greatest)
  out.statues = [{ x: 20.4, y: Y + 1.2, z: -4.1, yaw: 0, idx: 2 }, { x: 25.6, y: Y + 1.2, z: 4.1, yaw: Math.PI, idx: 3 }];
  for (const s of out.statues) B.box(s.x - 0.7, Y, s.z - 0.6, s.x + 0.7, Y + 1.2, s.z + 0.6, 'marbleWall', { tag: 'pedestal' });
  B.room('corridor', 'Statuary Corridor', 'The bronze of the First Consul', CX0, -5, CX1, 5, Y, Y + 9, { reverb: 0.75 });
  B.node('cor1', 15, Y, 0); B.node('cor2n', 23, Y, -2.4); B.node('cor2s', 23, Y, 2.4); B.node('cor3', 30, Y, 0); B.node('corE', 33.2, Y, 0);
  B.node('cmD', 18, Y, -5.6); B.node('prD', 28, Y, 5.6);
  B.link('dE', 'cor1', 'cor2n', 'cor3', 'corE'); B.link('cor1', 'cor2s', 'cor3'); B.link('cor1', 'cmD'); B.link('cor3', 'prD');
  B.node('bronzeW', 21, Y, 0); B.link('cor1', 'bronzeW'); B.node('bronzeE', 25.4, Y, 0); B.link('cor3', 'bronzeE');
  out.bronzeKneel = { x: 24.9, y: Y, z: 0, yaw: -Math.PI / 2 };   // in front of the bronze, which faces the doors to the east

  // ======================= COMMITTEE ROOM (north of corridor) =======================
  {
    const s = B.roomShell(CX0, -24, CX1, -5, Y, 6, 'plasterRed', { s: [D(18, 2.4, 3.6)] }, { floor: 'carpetRed', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    // dais: raised platform with a U of desks facing south
    B.box(14, Y, -23.6, 32.5, Y + 0.3, -18.5, 'woodDark', { tag: 'dais' });
    B.stairs('z', -17.9, -18.5, 21.5, 25, Y, Y + 0.3, 'woodDark', 2);
    for (let i = 0; i < 9; i++) { const x = 15.2 + i * 1.95; desk(x, Y + 0.3, -20.2, 0, out.seats.committee, 'committee', 'cm' + i); }
    // witness table
    B.box(21.2, Y + 0.72, -13.3, 24.8, Y + 0.78, -12.3, 'woodDark', { collide: false }); P.addBox(21.2, Y, -13.3, 24.8, Y + 0.78, -12.3, 'table');
    for (const x of [22.1, 23.9]) { B.instance('chair', G.chair, 'leather', x, Y, -11.7, Math.PI); out.seats.committee.push(B.seat(x, Y + 0.46, -11.7, Math.PI, 'committee', 'witness')); }
    B.instance('lectern', G.lectern, 'woodDark', 18.5, Y, -12.4, 0);
    // public rows
    for (let row = 0; row < 3; row++) for (let k = 0; k < 2; k++) { const x = 15.8 + k * 13, z = -9.6 + row * 1.5; B.instance('bench', G.bench, 'woodDark', x, Y, z, Math.PI); B.instance('bench', G.bench, 'woodDark', x + 2.2, Y, z, Math.PI); P.addBox(x - 1, Y, z - 0.3, x + 3.2, Y + 0.9, z + 0.3, 'bench'); }
    for (const x of [16, 23, 30]) windowPanel(x - 1.2, Y + 1.4, -23.62, x + 1.2, Y + 4.8, -23.58);
    chand(19, Y + 6, -15, 'committee', 1, 30, 14); chand(27, Y + 6, -15, 'committee', 1, 30, 14);
    portrait(14.5, Y + 3.4, -18, Math.PI / 2, 11); portrait(31.6, Y + 3.4, -18, -Math.PI / 2, 12);
    B.room('committee', 'The Committee Hearing Room', 'Hearing room', CX0, -24, CX1, -5, Y, Y + 6);
    B.node('cm', 18, Y, -8.5); B.node('cm2', 23, Y, -15.5); B.node('cm3', 28, Y, -8.5); B.link('cmD', 'cm', 'cm2', 'cm3', 'cm');
    out.flagCommittee = { x: 32.8, y: Y, z: -22.6 };
  }

  // ======================= PRESS ROOM (south of corridor) =======================
  {
    B.roomShell(CX0, 5, CX1, 24, Y, 6, 'plasterBlue', { n: [D(28, 2.4, 3.6)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.box(16, Y, 19.4, 30, Y + 0.35, 23.6, 'woodDark', { tag: 'dais' });
    B.stairs('z', 18.6, 19.4, 21.2, 24.8, Y, Y + 0.35, 'woodDark', 2);
    B.instance('lectern', G.lectern, 'woodDark', 23, Y + 0.35, 20.6, Math.PI);
    P.addBox(22.6, Y, 20.3, 23.4, Y + 1.5, 20.9, 'lectern');
    out.lectern = { x: 23, y: Y + 0.35, z: 21.3, yaw: Math.PI };
    B.spot({ kind: 'presser', x: 23, y: Y + 0.35 + 0.9, z: 21.3, r: 1.6, room: 'press', label: 'Take questions at the lectern' });
    // backdrop with the seal
    B.box(16.5, Y + 0.35, 23.55, 29.5, Y + 5.2, 23.6, 'fabricBlue', { collide: false });
    const seal = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshStandardMaterial({ map: signTexture(['★'], { w: 256, h: 256, bg: '#1d2c55', fg: '#e0b45a', size: 180 }), roughness: 0.4, metalness: 0.3 }));
    seal.position.set(23, Y + 3.6, 23.5); seal.rotation.y = Math.PI; B.extra.push(seal);
    for (let row = 0; row < 4; row++) for (let k = 0; k < 7; k++) { const x = 17.6 + k * 1.8, z = 9 + row * 2.0; B.instance('chair', G.chair, 'fabricRed', x, Y, z, 0); out.seats.press.push(B.seat(x, Y + 0.46, z, 0, 'press', 'chair')); }
    P.addBox(16.8, Y, 8.6, 29.2, Y + 0.9, 15.5, 'chairs');
    for (const x of [16, 23, 30]) windowPanel(x - 1.2, Y + 1.4, 23.58, x + 1.2, Y + 4.8, 23.62);
    chand(19, Y + 6, 14, 'press', 1, 30, 14); chand(27, Y + 6, 14, 'press', 1, 30, 14);
    B.room('press', 'Press Room', 'Briefings on the record', CX0, 5, CX1, 24, Y, Y + 6);
    B.node('pr', 28, Y, 7.5); B.node('pr2', 15, Y, 7.5); B.node('pr3', 15, Y, 17); B.node('pr4', 23, Y, 17.6); B.link('prD', 'pr', 'pr2', 'pr3', 'pr4'); B.link('pr', 'pr4');
  }

  // ======================= EAST PORTICO + STEPS =======================
  B.zone = 'out';
  B.box(34, 0, -15, 42.2, Y, 15, 'ashlar', { tag: 'floor' });
  B.box(34, Y - 0.02, -15, 42.2, Y + 0.0, 15, 'marble', { collide: false, cast: false });
  for (const z of [-13.5, -9.6, -5.8, -1.9, 1.9, 5.8, 9.6, 13.5]) B.column(41.2, z, Y, 12, 0.66, 'ashlar');
  for (const z of [-13.5, 13.5]) B.column(35.4, z, Y, 12, 0.66, 'ashlar');
  B.box(33.6, Y + 12, -15.6, 42.6, Y + 13.6, 15.6, 'ashlar', { collide: false });
  B.addGeo(pediment(40.6, 42.6, -15.6, 15.6, Y + 13.6, Y + 18.5, M.ashlar.userData.uv), 'ashlar');
  B.box(34, Y + 11.7, -15, 41.4, Y + 12, 15, 'domeIn', { collide: false, cast: false });
  B.stairs('x', 51.6, 42.2, -13, 13, 0, Y, 'ashlar', 19);
  for (const z of [-14.2, 14.2]) { B.box(42.2, 0, z - 0.9, 51.8, 1.2, z + 0.9, 'ashlar'); B.box(42.2, 1.2, z - 0.9, 46, Y + 0.9, z + 0.9, 'ashlar'); }
  out.steps = { x0: 42.2, x1: 51.6 };
  B.room('steps', 'The East Steps', 'Where the public waits', 34, -16, 58, 16, -1, Y + 14, { indoor: false, reverb: 0.1, surface: 'stone' });
  B.room('portico', 'The East Portico', 'Under the pediment', 34, -15, 42.2, 15, Y - 0.5, Y + 12, { indoor: false, reverb: 0.35, surface: 'stone', pri: 1 });
  B.node('por', 37.5, Y, 0); B.node('porN', 37.5, Y, -9); B.node('porS', 37.5, Y, 9); B.node('st0', 41.6, Y, 0); B.node('st1', 52.4, 0, 0);
  B.node('st0n', 41.6, Y, -8); B.node('st1n', 52.4, 0, -8); B.node('st0s', 41.6, Y, 8); B.node('st1s', 52.4, 0, 8);
  B.link('corE', 'por', 'st0', 'st1'); B.link('por', 'porN', 'st0n', 'st1n'); B.link('por', 'porS', 'st0s', 'st1s'); B.link('st0', 'st0n'); B.link('st0', 'st0s');
  out.mainDoor = { x: 34.1, y: Y, z: 0 };

  // ======================= WEST HALL, EXECUTIVE WING =======================
  B.zone = 'in';
  if (!ROYAL) {
    B.roomShell(-28, -4, -RO, 4, Y, 6, 'plaster', { e: [D(0, 3.4, 6)], w: [D(0, 2.6, 3.8)], n: [D(-22, 4, 4.6)] }, { floor: 'marble', ceiling: 'ceiling', wainscot: 'marbleWall', cornice: 'white', trim: 'marbleWall' });
    chand(-20, Y + 6, 0, 'westhall', 0.8, 22, 12);
    portrait(-17, Y + 3.2, 3.55, Math.PI, 21); portrait(-25, Y + 3.2, 3.55, Math.PI, 22);
  } else {
    // the Hall of Mirrors: arched mirrors between rouge pilasters, a painted ceiling, three girandoles
    B.roomShell(-28, -4, -RO, 4, Y, 6, 'creamWall', { e: [D(0, 3.4, 6)], w: [D(0, 2.6, 3.8)], n: [D(-22, 4, 4.6)] }, { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'creamWall', cornice: 'giltSoft', trim: 'giltSoft' });
    palaceRoom(B, P, { y0: Y, y1: Y + 6, damask: 'damaskRed', room: 'westhall', ceil: [-28, -4, -RO, 4], seed: 3,
      walls: [{ axis: 'x', at: 3.6, dn: -1, a0: -27.6, a1: -12.6, mirrors: [-14.9, -18.3, -21.7, -25.1] }, { axis: 'x', at: -3.6, dn: 1, a0: -27.6, a1: -12.6, holes: [[-24.16, -19.84]], mirrors: [-14.9, -17.4] }] });
    for (const x of [-15, -20, -25]) girandole(B, x, Y + 6, 0, 'westhall', 0.85, 18, 11);
    for (const x of [-16.6, -23.4]) { torchere(B, P, x, Y, 2.95); }
    orangeTub(B, P, -13.4, Y, -2.9); orangeTub(B, P, -13.4, Y, 2.9); bust(B, P, -25.8, Y, -3.0, 0); bust(B, P, -18.6, Y, -3.0, 0);
  }
  B.room('westhall', 'West Hall', 'Toward the Executive Wing', -28, -4, -RO, 4, Y, Y + 6);
  B.node('wh1', -15.5, Y, 0); B.node('wh2', -22, Y, 1.2); B.node('wh3', -26.5, Y, 0); B.node('exD', -28.6, Y, 0);
  B.link('dW', 'wh1', 'wh2', 'wh3', 'exD');

  // stairwell down to the Engine
  B.box(-24.4, YB, -14, -24, Y + 6, -4, 'concrete'); B.box(-20, YB, -14, -19.6, Y + 6, -4, 'concrete');
  B.box(-24.4, Y + 6, -14, -19.6, Y + 6.3, -4, 'ceiling', { collide: false });
  B.stairs('z', -14, -4.4, -24, -20, YB, Y, 'marble', 30);
  B.box(-24.4, Y + 4.6, -4.4, -19.6, Y + 6, -3.6, 'plaster');
  B.light(-22, Y + 1, -9, 0xfff0dd, 12, 10, 'stairs');
  B.room('stairs', 'Stairs to the Engine', 'Down where it is warm', -24, -14, -20, -4, YB, Y + 6, { pri: 1 });
  B.node('esT', -22, Y, -3.2); B.node('esB', -22, YB, -14.8); B.link('wh2', 'esT', 'esB');

  // Executive office (the Sovereign's)
  {
    const ROYAL = ROYAL_ALL && opt.officeStyle !== 'engine';   // the Sovereign may have the Engine's design instead of the palace's
    B.roomShell(-50, -12, -28, 12, Y, 7, ROYAL ? 'creamWall' : 'damaskBrown', { e: [D(0, 2.6, 3.8)], n: [D(-39, 2, 3.2)], s: [D(-39, 2, 3.2)] }, ROYAL ? { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'creamWall', cornice: 'giltSoft', trim: 'giltSoft' } : { floor: 'granite', ceiling: 'ceiling', wainscot: 'woodDark', cornice: 'gold', trim: 'woodDark' });
    if (!ROYAL) B.box(-46, Y, -6.5, -32, Y + 0.02, 6.5, 'carpetRed', { collide: false, cast: false });
    else {
      // the Sovereign's cabinet, as a king's: crimson damask, gilt, mirrors, a painted ceiling and a Savonnerie carpet
      const wN = { axis: 'x', at: -11.6, dn: 1, a0: -49.6, a1: -28.4, holes: [[-40.16, -37.84]], keep: [[-45.1, -42.9], [-34.4, -31.6]] }, wS = { axis: 'x', at: 11.6, dn: -1, a0: -49.6, a1: -28.4, holes: [[-40.16, -37.84]], keep: [[-45.1, -42.9], [-34.4, -31.6]] };
      palaceRoom(B, P, { y0: Y, y1: Y + 7, damask: 'damaskRed', room: 'exec', ceil: [-50, -12, -28, 12], carpet: [-47, -7, -31, 7], seed: 1, winTop: Y + 5.9,
        walls: [wN, wS, { axis: 'z', at: -28.4, dn: -1, a0: -11.6, a1: 11.6, holes: [[-1.46, 1.46]], mirrors: [-3.2, 3.2, -9.7, 9.7] }, { axis: 'z', at: -49.6, dn: 1, a0: -11.6, a1: 11.6, holes: [[-7.7, -5.3], [-1.2, 1.2], [5.3, 7.7]], windows: [[-7.7, -5.3], [-1.2, 1.2], [5.3, 7.7]] }] });
      consoleMirror(B, P, wN, -33, Y); consoleMirror(B, P, wS, -33, Y);
      for (const [x, z] of [[-48.7, -10.7], [-48.7, 10.7], [-29.3, -6.2], [-29.3, 6.2]]) torchere(B, P, x, Y, z);
      bust(B, P, -29.1, Y, -1.95, -Math.PI / 2); bust(B, P, -29.1, Y, 1.95, -Math.PI / 2);
      // an overdoor cartouche with the crown, above the east door
      B.box(-28.5, Y + 4.1, -1.2, -28.36, Y + 4.95, 1.2, 'giltSoft', { collide: false, cast: false });
    }
    for (const z of (ROYAL ? [-6.5, 0, 6.5] : [-6.5, 6.5])) { windowPanel(-49.62, Y + 1.2, z - 1.2, -49.58, Y + 5.6, z + 1.2); B.box(-49.6, Y + 1.0, z - 1.5, -49.3, Y + 1.15, z + 1.5, 'white', { collide: false }); }
    if (!ROYAL) {
      // as the Engine drew it: blue velvet drapes with gilt valances at the windows, the portrait above the desk where the
      // middle window was, floor lamps by the windows, small framed plates from old texts along the side walls
      for (const z of [-6.5, 6.5]) {
        for (const sd of [-1, 1]) B.box(-49.58, Y + 0.05, z + sd * 1.2 - (sd < 0 ? 0.62 : 0), -49.28, Y + 6.1, z + sd * 1.2 + (sd > 0 ? 0.62 : 0), 'velvetBlue', { collide: false });
        B.box(-49.6, Y + 5.75, z - 1.9, -49.2, Y + 6.35, z + 1.9, 'velvetBlue', { collide: false });
        B.box(-49.22, Y + 5.72, z - 1.9, -49.18, Y + 5.8, z + 1.9, 'gold', { collide: false, cast: false });
        for (const sd of [-1, 1]) B.box(-49.3, Y + 2.2, z + sd * 1.5 - 0.05, -49.2, Y + 2.28, z + sd * 1.5 + 0.05, 'gold', { collide: false, cast: false });
        // a floor lamp just inside each window
        const lz = z + (z < 0 ? 2.4 : -2.4);
        B.box(-48.85, Y, lz - 0.16, -48.55, Y + 0.04, lz + 0.16, 'brass', { collide: false });
        B.box(-48.72, Y + 0.04, lz - 0.02, -48.68, Y + 1.55, lz + 0.02, 'brass', { collide: false, cast: false });
        B.instance('engLampShade', () => { const g = new THREE.CylinderGeometry(0.16, 0.24, 0.3, 20, 1, true); g.translate(0, 0.15, 0); return g; }, 'lampGlow', -48.7, Y + 1.5, lz, 0, 1, 1, 1, false);
        B.light(-48.7, Y + 1.55, lz, 0xfff1dc, 4, 5, 'exec');
        P.addBox(-48.9, Y, lz - 0.2, -48.5, Y + 1.8, lz + 0.2, 'lamp');
      }
      portrait(-49.55, Y + 3.7, 0, Math.PI / 2, 30);
      for (const [x, zz, ry] of [[-41.2, -11.58, 0], [-39.8, -11.58, 0], [-41.2, 11.58, Math.PI], [-39.8, 11.58, Math.PI], [-35.2, -11.58, 0], [-33.8, -11.58, 0], [-35.2, 11.58, Math.PI], [-33.8, 11.58, Math.PI]]) {
        const sz = zz < 0 ? 1 : -1;
        B.box(x - 0.32, Y + 2.3, zz, x + 0.32, Y + 2.74, zz + sz * 0.035, 'woodDark', { collide: false, cast: false });
        B.box(x - 0.26, Y + 2.35, zz + sz * 0.035, x + 0.26, Y + 2.69, zz + sz * 0.042, 'paper', { collide: false, cast: false });
      }
    }
    // the Desk
    if (!ROYAL) {
      B.box(-46.2, Y + 0.76, -1.6, -44.6, Y + 0.86, 1.6, 'walnut', { collide: false });
      B.box(-46.1, Y, -1.5, -44.7, Y + 0.76, -0.9, 'walnut', { collide: false }); B.box(-46.1, Y, 0.9, -44.7, Y + 0.76, 1.5, 'walnut', { collide: false });
      B.box(-44.75, Y + 0.1, -0.9, -44.7, Y + 0.76, 0.9, 'walnut', { collide: false });
    } else {
      // the bureau plat: ebony, a leather top, gilt-bronze mounts
      B.instance('pal:bureau', PG.bureau, 'ebony', -45.4, Y, 0, Math.PI / 2); B.instance('pal:bureauT', PG.bureauTop, 'leatherGreen', -45.4, Y, 0, Math.PI / 2, 1, 1, 1, false); B.instance('pal:bureauM', PG.bureauMounts, 'giltSoft', -45.4, Y, 0, Math.PI / 2);
    }
    // on the desk: a lamp at the right hand, with a blue-white shade, and a silver paperweight on the edge
    { const T0 = Y + 0.86;
      B.box(-45.95, T0, 1.05, -45.75, T0 + 0.02, 1.25, 'brass', { collide: false, cast: false });
      B.box(-45.87, T0 + 0.02, 1.13, -45.83, T0 + 0.42, 1.17, 'brass', { collide: false, cast: false });
      B.instance('engDeskShade', () => { const g = new THREE.CylinderGeometry(0.06, 0.13, 0.13, 18, 1, true); g.translate(0, -0.065, 0); return g; }, 'lampGlow', -45.7, T0 + 0.46, 1.15, 0, 1, 1, 1, false);
      B.box(-45.86, T0 + 0.41, 1.14, -45.7, T0 + 0.44, 1.16, 'brass', { collide: false, cast: false });
      B.light(-45.7, T0 + 0.3, 1.15, 0xe6f0ff, 2.2, 2.6, 'exec');
      B.instance('engWeight', () => { const g = new THREE.SphereGeometry(0.045, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.7, 1); return g; }, 'silver', -44.85, T0, -1.3, 0, 1, 1, 1, false); }
    P.addBox(-46.2, Y, -1.6, -44.6, Y + 0.86, 1.6, 'desk');
    if (!ROYAL) B.instance('armchairX', G.armchair, 'leatherBrown', -47.2, Y, 0, Math.PI / 2, 0.9, 1.1, 0.9);
    else { B.instance('pal:throneF', PG.throneFrame, 'giltSoft', -47.3, Y, 0, Math.PI / 2); B.instance('pal:throne', PG.throne, 'damaskRed', -47.3, Y, 0, Math.PI / 2); }
    out.desk = { x: -47.0, y: Y, z: 0, yaw: Math.PI / 2, top: Y + 0.86, front: { x: -43.6, z: 0 } };
    B.spot({ kind: 'desk', x: -45.4, y: Y + 0.9, z: 0, r: 2.6, room: 'exec', label: 'Sit at the Desk' });
    // flags behind the desk
    out.flagsExec = [{ x: -49.1, y: Y, z: -2.4 }, { x: -49.1, y: Y, z: 2.4 }];
    // sitting area
    for (const z of [-3.2, 3.2]) { if (ROYAL) { B.instance('pal:canF', PG.canapeFrame, 'giltSoft', -36.5, Y, z, z < 0 ? 0 : Math.PI); B.instance('pal:can', PG.canape, 'damaskRed', -36.5, Y, z, z < 0 ? 0 : Math.PI); } else B.instance('sofa', G.sofa, 'leatherBrown', -36.5, Y, z, z < 0 ? 0 : Math.PI); P.addBox(-37.6, Y, z - 0.45, -35.4, Y + 0.8, z + 0.45, 'sofa'); out.seats.cabinet.push(B.seat(-36.5, Y + 0.42, z, z < 0 ? 0 : Math.PI, 'exec', 'sofa')); }
    if (ROYAL) { B.instance('pal:lowT', PG.lowTable, 'giltSoft', -36.5, Y, 0, Math.PI / 2); B.instance('pal:lowTT', PG.lowTableTop, 'marbleRouge', -36.5, Y, 0, Math.PI / 2); fauteuil(B, -33.6, Y, 0, -Math.PI / 2); } else { B.box(-37.4, Y + 0.42, -1.2, -35.6, Y + 0.48, 1.2, 'walnut', { collide: false }); B.instance('armchairX', G.armchair, 'leatherBrown', -33.6, Y, 0, -Math.PI / 2); }
    // the chair at the head: where you receive callers, with the delegation on the sofas either side
    out.audienceSeat = B.seat(-33.6, Y + 0.44, 0, -Math.PI / 2, 'exec', 'audience', 'audience'); P.addBox(-33.95, Y, -0.4, -33.25, Y + 0.5, 0.4, 'sofa');
    P.addBox(-37.4, Y, -1.2, -35.6, Y + 0.48, 1.2, 'table');
    for (const z of [-10.6, 10.6]) { B.instance('shelf', G.shelf, ROYAL ? 'ebony' : 'woodDark', -44, Y, z, z < 0 ? 0 : Math.PI); B.instance('books', G.books, 'fabricBlue', -44, Y, z, z < 0 ? 0 : Math.PI); P.addBox(-45, Y, z - 0.3, -43, Y + 2.4, z + 0.3, 'shelf'); }
    portrait(-28.55, Y + 3.6, -6, -Math.PI / 2, 31); portrait(-28.55, Y + 3.6, 6, -Math.PI / 2, 32);
    if (ROYAL) { girandole(B, -39, Y + 7, 0, 'exec', 1.35, 40, 20); girandole(B, -39, Y + 7, -7, 'exec', 1.0, 18, 12); girandole(B, -39, Y + 7, 7, 'exec', 1.0, 18, 12); } else { chand(-44.6, Y + 7, 0, 'exec', 1.15, 36, 18); B.light(-36.5, Y + 4.5, 0, 0xffd6a0, 10, 12, 'exec'); }
    B.room('exec', "The Sovereign's Office", 'Executive Wing', -50, -12, -28, 12, Y, Y + 7, { reverb: 0.3 });
    B.node('ex', -32, Y, 0); B.node('ex2', -40.5, Y, -4.8); B.node('ex3', -40.5, Y, 4.8); B.node('exDesk', -43.3, Y, -2.6);
    B.link('exD', 'ex', 'ex2', 'exDesk'); B.link('ex', 'ex3');
  }
  // Cabinet room
  {
    B.roomShell(-50, 12, -28, 26, Y, 6.5, ROYAL ? 'creamWall' : 'plasterSage', { n: [D(-39, 2, 3.2)] }, ROYAL ? { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'creamWall', cornice: 'giltSoft', trim: 'giltSoft' } : { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    if (ROYAL) {
      // the council chamber: green damask, mirrors flanking the portrait, a console under a trumeau
      const wS = { axis: 'x', at: 25.6, dn: -1, a0: -49.6, a1: -28.4, keep: [[-39.9, -38.1]] };
      palaceRoom(B, P, { y0: Y, y1: Y + 6.5, damask: 'damaskGreen', room: 'cabinet', ceil: [-50, 12, -28, 26], seed: 2, winTop: Y + 5.2,
        walls: [{ axis: 'x', at: 12.4, dn: 1, a0: -49.6, a1: -28.4, holes: [[-40.16, -37.84]] }, wS, { axis: 'z', at: -28.4, dn: -1, a0: 12.4, a1: 25.6, keep: [[17.9, 20.1]], mirrors: [15.2, 22.8] }, { axis: 'z', at: -49.6, dn: 1, a0: 12.4, a1: 25.6, holes: [[14, 16], [18, 20], [22, 24]], windows: [[14, 16], [18, 20], [22, 24]] }] });
      consoleMirror(B, P, wS, -39, Y);
      // gilt legs and apron under the council table
      for (let i = 0; i < 6; i++) { const x = -44.6 + i * 2.4; for (const z of [18.1, 19.9]) B.instance('pal:tleg', () => { const g = new THREE.CylinderGeometry(0.05, 0.035, 0.74, 10); g.translate(0, 0.37, 0); return g; }, 'giltSoft', x, Y, z); }
      B.box(-45.4, Y + 0.64, 17.95, -32.6, Y + 0.74, 20.05, 'giltSoft', { collide: false });
    }
    B.box(-45.5, Y + 0.74, 17.9, -32.5, Y + 0.82, 20.1, ROYAL ? 'baize' : 'woodDark', { collide: false }); P.addBox(-45.5, Y, 17.9, -32.5, Y + 0.82, 20.1, 'table');
    for (let i = 0; i < 6; i++) { const x = -44.2 + i * 2.2; for (const side of [-1, 1]) { const z = 19 + side * 1.75; const ry = side < 0 ? 0 : Math.PI; if (ROYAL) fauteuil(B, x, Y, z, ry); else B.instance('chair', G.chair, 'leather', x, Y, z, ry); out.seats.cabinet.push(B.seat(x, Y + 0.46, z, ry, 'cabinet', 'cab')); } }
    if (ROYAL) { B.instance('pal:throneF', PG.throneFrame, 'giltSoft', -47.1, Y, 19, Math.PI / 2); B.instance('pal:throne', PG.throne, 'damaskRed', -47.1, Y, 19, Math.PI / 2); } else B.instance('chair', G.chair, 'leather', -47, Y, 19, Math.PI / 2); out.cabinetHead = B.seat(-47, Y + 0.46, 19, Math.PI / 2, 'cabinet', 'head');
    for (const z of [15, 19, 23]) windowPanel(-49.62, Y + 1.2, z - 1, -49.58, Y + 5.0, z + 1);
    if (ROYAL) { girandole(B, -42.5, Y + 6.5, 19, 'cabinet', 1.0, 22, 13); girandole(B, -35.5, Y + 6.5, 19, 'cabinet', 1.0, 22, 13); } else chand(-39, Y + 6.5, 19, 'cabinet', 1, 34, 16);
    portrait(-28.55, Y + 3.3, 19, -Math.PI / 2, 41);
    B.extra.push(...sgPortraitMeshes(-44.6, Y + 3.4, 12.46, 0, 2.1));   // the Surgeon General, Brandi de Lorraine, beside the head of the table
    // no standing-room "Convene the cabinet" prompt: the head of government sits in the chair at the head of the table and,
    // from there, looks down at the Sovereign's blotter in front of that chair and clicks to convene (js/game/cabinetgaze.js)
    {
      const BX = -44.65, BZ = 19, BY = Y + 0.82, grp = new THREE.Group();
      const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(BX, y, BZ); m.receiveShadow = true; grp.add(m); return m; };
      add(new THREE.PlaneGeometry(0.8, 0.54), new THREE.MeshStandardMaterial({ color: 0x3a1f14, roughness: 0.55 }), BY + 0.003);
      const trim = add(new THREE.RingGeometry(0.3, 0.325, 48), new THREE.MeshStandardMaterial({ color: 0xd4af5a, metalness: 0.85, roughness: 0.3 }), BY + 0.0045); trim.scale.set(1.18, 1, 1);
      add(new THREE.CircleGeometry(0.085, 32), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.35 }), BY + 0.005);
      add(new THREE.CircleGeometry(0.035, 8), new THREE.MeshStandardMaterial({ color: 0x7a1f24, roughness: 0.5 }), BY + 0.006);
      const glow = add(new THREE.RingGeometry(0.36, 0.44, 64), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), BY + 0.007);
      glow.scale.set(1.18, 1, 1); glow.visible = false; glow.renderOrder = 3;
      grp.userData.zone = 'in'; grp.userData.rooms = ['cabinet'];
      B.extra.push(grp); out.cabinetBlotter = { group: grp, glow, x: BX, y: BY, z: BZ, r: 0.55 };
    }
    B.room('cabinet', 'The Cabinet Room', 'Executive Wing', -50, 12, -28, 26, Y, Y + 6.5);
    B.node('cbD', -39, Y, 11.4); B.node('cb', -39, Y, 15.4); B.node('cb2', -30.5, Y, 19); B.link('ex3', 'cbD', 'cb', 'cb2');
  }
  // Anteroom (staff)
  {
    B.roomShell(-50, -26, -28, -12, Y, 5.5, ROYAL ? 'creamWall' : 'plasterBlue', { s: [D(-39, 2, 3.2)] }, ROYAL ? { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'creamWall', cornice: 'giltSoft', trim: 'giltSoft' } : { floor: 'carpetGreen', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    if (ROYAL) palaceRoom(B, P, { y0: Y, y1: Y + 5.5, damask: 'damaskBlue', room: 'anteroom', ceil: [-50, -26, -28, -12], seed: 4,
      walls: [{ axis: 'x', at: -25.6, dn: 1, a0: -49.6, a1: -28.4 }, { axis: 'x', at: -12.4, dn: -1, a0: -49.6, a1: -28.4, holes: [[-40.16, -37.84]] }, { axis: 'z', at: -49.6, dn: 1, a0: -25.6, a1: -12.4 }, { axis: 'z', at: -28.4, dn: -1, a0: -25.6, a1: -12.4 }] });
    const ad = [[-46, -22.5], [-42, -22.5], [-38, -22.5], [-34, -22.5], [-46, -17.5], [-34, -17.5]];
    out.staffDesks = ad.map(([x, z], i) => desk(x, Y, z, Math.PI, null, 'anteroom', 'staff' + i));
    if (ROYAL) girandole(B, -39, Y + 5.5, -19, 'anteroom', 0.85, 24, 14); else chand(-39, Y + 5.5, -19, 'anteroom', 0.8, 24, 14);
    B.spot({ kind: 'xsec', x: -34, y: Y + 1.0, z: -15.6, r: 2.0, room: 'anteroom', label: 'The Executive\u2019s secretary: the diary' });
    B.room('anteroom', 'Staff Room', 'Where your advisers keep the day', -50, -26, -28, -12, Y, Y + 5.5);
    B.node('anD', -39, Y, -11.4); B.node('an', -39, Y, -15.5); B.node('an2', -40, Y, -20); B.link('ex2', 'anD', 'an', 'an2');
  }

  // ======================= THE ENGINE (basement) =======================
  {
    B.roomShell(-34, -34, -10, -14, YB, 4.6, 'concrete', { s: [D(-22, 3.6, 3.4)], w: [D(-16.2, 2.2, 3.0)] }, { floor: 'concrete', ceiling: 'concrete' });
    const racksZ = [-31, -27.6, -24.2, -20.8];
    for (const z of racksZ) for (let x = -32; x <= -13; x += 0.7) {
      if (x > -24.4 && x < -19.6 && z > -22) continue;
      B.instance('server', G.server, 'server', x, YB, z, 0); B.instance('serverL', G.serverLights, 'screen', x, YB, z, 0, 1, 1, 1, false);
      B.instance('serverL2', G.serverLights, 'screen', x, YB, z, Math.PI, 1, 1, 1, false);
    }
    for (const z of racksZ) { P.addBox(-32.4, YB, z - 0.5, -24.4, YB + 2.1, z + 0.5, 'rack'); P.addBox(-19.6, YB, z - 0.5, -12.6, YB + 2.1, z + 0.5, 'rack'); }
    B.box(-23.6, YB, -18.4, -20.4, YB + 0.8, -17.6, 'server', {});
    B.box(-23.2, YB + 0.8, -18.2, -20.8, YB + 2.2, -18.12, 'screen', { collide: false, cast: false });
    out.terminal = { x: -22, y: YB, z: -17, yaw: Math.PI };
    // its own screen, which says what it is doing, and the keepers' consoles either side
    { const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.36), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); sc.position.set(-22, YB + 1.5, -18.1); B.extra.push(sc); out.engineScreen = sc; }
    out.keeperSeats = [];
    for (const kx of [-29, -15]) {
      B.box(kx - 0.8, YB, -18.9, kx + 0.8, YB + 0.78, -18.1, 'server', {}); B.box(kx - 0.55, YB + 0.78, -18.8, kx + 0.55, YB + 1.42, -18.74, 'screen', { collide: false, cast: false });
      B.instance('chair', G.chair, 'leather', kx, YB, -17.3, Math.PI); out.keeperSeats.push(B.seat(kx, YB + 0.46, -17.3, Math.PI, 'engine', 'chair'));
    }
    out.engineDoor = { x: -22, y: YB, z: -15 };
    B.spot({ kind: 'engine', x: -22, y: YB + 1.2, z: -17.8, r: 2.2, room: 'engine', label: 'Speak to the Engine' });
    for (let x = -30; x <= -14; x += 8) B.light(x, YB + 4.2, -24, 0x9fd8ff, 16, 12, 'engine');
    B.light(-22, YB + 2, -17, 0x58ffae, 10, 6, 'engine');
    B.room('engine', 'The Engine', 'One hundred and four degrees', -34, -34, -10, -14, YB, YB + 4.6, { reverb: 0.5, surface: 'concrete' });
    B.node('eng', -22, YB, -16.5); B.node('eng2', -22, YB, -19.5); B.link('esB', 'eng', 'eng2');
  }

  // ======================= THE SITUATION ROOM (basement, through the Engine) =======================
  {
    B.roomShell(-50, -26.8, -34, -14, YB, 4.2, 'plasterBlue', { e: [D(-16.2, 2.2, 3.0)] }, { floor: 'carpetBlue', ceiling: 'concrete', wainscot: 'wood', cornice: 'white', trim: 'woodDark' });
    // the long table, with the chart of the country and its neighbours under glass
    B.box(-46.5, YB, -22.2, -37.5, YB + 0.76, -19.0, 'woodDark', {});
    {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d');
      g.fillStyle = '#123247'; g.fillRect(0, 0, 1024, 512);
      import('../game/atlasdata.js').then(({ ONUM_NATION_LATTICE: L, STATE_DEF: SD, ONUM_CONTINENTS: CT }) => {
        const tx = (p) => [(p[0] - 0) * 1.024, (p[1] - 0) * 0.8];
        g.strokeStyle = '#c7b887'; g.lineWidth = 2;
        for (const c of CT) for (const poly of (c.islands || [c.poly])) { g.beginPath(); poly.forEach((q, i) => { const [x, y] = tx(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = '#3e5245'; g.fill(); g.stroke(); }
        for (const st of SD) { const r = st.row, c = st.col; if (!L[r + 1]) continue; const k = [L[r][c], L[r][c + 1], L[r + 1][c + 1], L[r + 1][c]]; g.beginPath(); k.forEach((q, i) => { const [x, y] = tx(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = st.lean > 8 ? '#8a4b4b' : st.lean < -8 ? '#4b5f8a' : '#6d6a62'; g.fill(); g.strokeStyle = '#1c1810'; g.lineWidth = 1.5; g.stroke(); }
        g.fillStyle = '#f3ead2'; g.font = 'bold 20px Georgia'; g.textAlign = 'center'; g.fillText('THE SITUATION', 512, 470);
        tex.needsUpdate = true;
      }).catch(() => {});
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.05 }));
      top.rotation.x = -Math.PI / 2; top.position.set(-42, YB + 0.775, -20.6); B.extra.push(top);
    }
    out.sitSeats = [];
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const x = -45.6 + i * 1.8, z = -20.6 + sd * 2.2; B.instance('chair', G.chair, 'leather', x, YB, z, sd < 0 ? 0 : Math.PI); out.sitSeats.push(B.seat(x, YB + 0.46, z, sd < 0 ? 0 : Math.PI, 'sitroom', 'chair')); }
    // the wall of screens: the frontiers, the ports, the bread price
    for (const [x0, x1] of [[-48.6, -45.4], [-44.8, -39.2], [-38.6, -35.4]]) { B.box(x0 - 0.1, YB + 1.1, -26.42, x1 + 0.1, YB + 3.3, -26.35, 'server', { collide: false }); const sc = document.createElement('canvas'); sc.width = 512; sc.height = 256; const c2 = sc.getContext('2d'), r2 = rng(Math.round(x0 * 7));
      c2.fillStyle = '#06141e'; c2.fillRect(0, 0, 512, 256); c2.strokeStyle = '#1f4a5e'; c2.lineWidth = 1; for (let gx = 0; gx < 512; gx += 32) { c2.beginPath(); c2.moveTo(gx, 0); c2.lineTo(gx, 256); c2.stroke(); } for (let gy = 0; gy < 256; gy += 32) { c2.beginPath(); c2.moveTo(0, gy); c2.lineTo(512, gy); c2.stroke(); }
      c2.font = 'bold 22px monospace'; c2.fillStyle = '#7fd6ff'; c2.fillText(x0 < -46 ? 'BREAD \u00b7 30 DAYS' : x0 < -40 ? 'FRONTIERS AND PORTS' : 'CABLE TRAFFIC', 16, 32);
      if (x0 < -46 || x0 > -39) { c2.strokeStyle = x0 < -46 ? '#ffb347' : '#6dff9e'; c2.lineWidth = 3; c2.beginPath(); let yv = 170; for (let i = 0; i <= 30; i++) { yv = Math.max(60, Math.min(230, yv + (r2() - 0.45) * 22)); const px = 16 + i * 16; i ? c2.lineTo(px, yv) : c2.moveTo(px, yv); } c2.stroke(); }
      else { c2.fillStyle = '#2a5a3a'; c2.beginPath(); c2.ellipse(256, 140, 150, 80, 0, 0, 7); c2.fill(); for (let i = 0; i < 9; i++) { c2.fillStyle = r2() < 0.4 ? '#ff5a4a' : '#ffe39a'; c2.beginPath(); c2.arc(120 + r2() * 270, 80 + r2() * 120, 5, 0, 7); c2.fill(); } }
      const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 2.0), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false })); sm.position.set((x0 + x1) / 2, YB + 2.2, -26.32); B.extra.push(sm); }
    // the telephones: a desk of direct lines on the west wall
    B.box(-49.6, YB, -20.4, -48.6, YB + 0.78, -16.4, 'woodDark', {});
    for (let z = -19.8; z <= -17; z += 0.9) B.box(-49.3, YB + 0.78, z - 0.14, -49.0, YB + 0.9, z + 0.14, 'leather', { collide: false });
    B.instance('chair', G.chair, 'leather', -48, YB, -18.4, -Math.PI / 2);
    // the duty officer's desk, by the door
    B.instance('desk', G.desk, 'woodDark', -36.4, YB, -25.2, 0); P.addBox(-37, YB, -25.55, -35.8, YB + 0.8, -24.85, 'desk');
    B.box(-36.8, YB + 0.8, -25.5, -36.0, YB + 1.3, -25.46, 'screen', { collide: false, cast: false });
    B.instance('chair', G.chair, 'leather', -36.4, YB, -24.4, Math.PI);
    B.spot({ kind: 'sitroom', x: -42, y: YB + 1.0, z: -17.4, r: 2.8, room: 'sitroom', label: 'The situation table' });
    B.spot({ kind: 'sitlines', x: -47.9, y: YB + 1.0, z: -18.4, r: 2.0, room: 'sitroom', label: 'The direct lines to the foreign capitals' });
    B.spot({ kind: 'sitduty', x: -36.4, y: YB + 1.0, z: -23.6, r: 2.0, room: 'sitroom', label: 'The duty officer: the cables' });
    for (const x of [-46, -38]) B.light(x, YB + 3.9, -20.6, 0xdfe8ff, 14, 11, 'sitroom');
    B.light(-42, YB + 2.2, -25.6, 0x7fc0ff, 8, 7, 'sitroom');
    B.room('sitroom', 'The Situation Room', 'Beneath the Executive Wing', -50, -26.8, -34, -14, YB, YB + 4.2, { reverb: 0.3 });
    B.node('srD', -33.2, YB, -16.2); B.node('sr1', -36.5, YB, -16.4); B.node('sr2', -42, YB, -16.8); B.link('eng', 'srD', 'sr1', 'sr2');
  }

  // ======================= NORTH: HALL, CROSS CORRIDOR, SENATE, COURT =======================
  B.roomShell(-4, -26, 4, -RO, Y, 6, 'plaster', { n: [D(0, 3, 4.2)], s: [D(0, 3.4, 6)] }, { floor: 'marble', ceiling: 'ceiling', wainscot: 'marbleWall', cornice: 'white', trim: 'marbleWall' });
  B.light(0, Y + 5, -19, 0xffe6c4, 18, 12, 'northhall');
  portrait(-3.55, Y + 3.2, -19, Math.PI / 2, 51); portrait(3.55, Y + 3.2, -19, -Math.PI / 2, 52);
  B.room('northhall', 'North Hall', 'Toward the Senate', -4, -26, 4, -RO, Y, Y + 6);
  B.node('nh1', 0, Y, -17); B.node('nh2', 0, Y, -24); B.link('dN', 'nh1', 'nh2');

  B.roomShell(-38, -32, 24, -26, Y, 6, 'plaster', { s: [D(0, 3, 4.2)], n: [D(9, 2.6, 4), D(-22, 2.6, 4)] }, { floor: 'marble', ceiling: 'ceiling', wainscot: 'marbleWall', cornice: 'white', trim: 'marbleWall' });
  for (const x of [-30, -16, 2, 16]) B.light(x, Y + 5, -29, 0xffe6c4, 16, 12, 'senhall');
  for (const x of [-34, -27, -10, -4, 14, 20]) portrait(x, Y + 3.2, -26.45, Math.PI, 60 + x);
  B.room('senhall', 'Senate Corridor', 'Between the Senate and the Court', -38, -32, 24, -26, Y, Y + 6);
  B.node('xc', 0, Y, -29); B.node('xcE', 9, Y, -29); B.node('xcW', -22, Y, -29);
  B.link('nh2', 'xc', 'xcE'); B.link('xc', 'xcW');

  {
    B.roomShell(-4, -56, 22, -32, Y, 10, 'plasterBlue', { s: [D(9, 2.6, 4)] }, { floor: 'carpetRed', ceiling: 'ceiling', wainscot: 'panel', cornice: 'gold', trim: 'woodDark' });
    B.box(4, Y, -55.6, 14, Y + 1.0, -52.4, 'woodDark', { tag: 'dais' }); B.box(6.5, Y, -55.6, 11.5, Y + 1.8, -54.2, 'woodDark', { tag: 'dais' });
    B.instance('armchair', G.armchair, 'leather', 9, Y + 1.8, -55.0, 0); B.box(5, Y + 1.0, -52.5, 13, Y + 1.1, -52.4, 'gold', { collide: false });
    // steps up the dais: a flight at each front corner to the platform, and one between the two chairs to the top
    B.stairs('z', -50.2, -52.4, 4.0, 5.0, Y, Y + 1.0, 'woodDark', 6);
    B.stairs('z', -50.2, -52.4, 13.0, 14.0, Y, Y + 1.0, 'woodDark', 6);
    B.stairs('z', -52.55, -54.2, 9.5, 10.5, Y + 1.0, Y + 1.8, 'woodDark', 5);
    // and in the Senate: the head's chair on the dais, beside the presiding officer's
    if (ROYAL_ALL) { B.instance('pal:throneF', PG.throneFrame, 'giltSoft', 11.0, Y + 1.8, -55.0, 0); B.instance('pal:throne', PG.throne, 'damaskRed', 11.0, Y + 1.8, -55.0, 0); }
    else B.instance('armchair', G.armchair, 'leather', 11.0, Y + 1.8, -55.0, 0, 1.1, 1.3, 1.1);
    out.headSeatSenate = { x: 11.0, y: Y + 1.8, z: -55.0 };
    const cx = 9, cz = -52;
    let k = 0;
    for (let row = 0; row < 4; row++) {
      const rad = 6 + row * 2.2, n = 8 + row * 2;
      for (let i = 0; i < n; i++) { const a = -1.05 + 2.1 * (i + 0.5) / n; const x = cx + Math.sin(a) * rad, z = cz + Math.cos(a) * rad; desk(x, Y, z, a + Math.PI, out.seats.senate, 'senate', 'sen' + (k++)); }
    }
    for (const x of [0, 9, 18]) windowPanel(x - 1.5, Y + 9.98, -46, x + 1.5, Y + 10.02, -38);
    chand(3, Y + 10, -44, 'senate', 1.2, 36, 18); chand(15, Y + 10, -44, 'senate', 1.2, 36, 18);
    out.flagsSenate = [{ x: 4.6, y: Y + 1, z: -55.2 }, { x: 13.4, y: Y + 1, z: -55.2 }];
    B.room('senate', 'The Senate', 'Upper chamber', -4, -56, 22, -32, Y, Y + 10, { reverb: 0.6 });
    B.node('sD', 9, Y, -32.8); B.node('sen', 9, Y, -36); B.node('senW', 0, Y, -38); B.node('senE', 18, Y, -38); B.link('xcE', 'sD', 'sen', 'senW'); B.link('sen', 'senE');
  }
  {
    B.roomShell(-38, -56, -8, -32, Y, 9, 'plaster', { s: [D(-22, 2.6, 4)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'gold', trim: 'woodDark' });
    B.box(-33, Y, -55.6, -11, Y + 0.55, -51.5, 'woodDark', { tag: 'dais' });   // low enough that the floor sees the bench, not a wall
    for (let i = 0; i < 9; i++) { const x = -31 + i * 2.25; B.instance('armchairJ', G.armchair, 'leather', x, Y + 0.55, -53.6, 0, 0.9, 1.15, 0.9); out.seats.court.push(B.seat(x, Y + 0.97, -53.6, 0, 'court', 'bench')); }
    B.box(-33, Y + 0.55, -51.6, -11, Y + 1.35, -51.4, 'woodDark', { collide: false }); B.box(-33.1, Y + 1.35, -51.7, -10.9, Y + 1.41, -51.3, 'walnut', { collide: false });
    for (const x of [-28, -16]) { B.box(x - 2, Y + 0.74, -46.5, x + 2, Y + 0.8, -45, 'woodDark', { collide: false }); P.addBox(x - 2, Y, -46.5, x + 2, Y + 0.8, -45, 'table'); }
    B.instance('lectern', G.lectern, 'woodDark', -22, Y, -47.6, Math.PI);
    for (let row = 0; row < 4; row++) for (const x of [-32, -27.5, -16.5, -12]) { const z = -40 + row * 1.6; B.instance('bench', G.bench, 'woodDark', x, Y, z, Math.PI); P.addBox(x - 1, Y, z - 0.3, x + 1, Y + 0.9, z + 0.3, 'bench'); }
    for (let i = 0; i < 6; i++) B.column(-36.6, -52 + i * 3.6, Y, 9, 0.36, 'marbleWall'), B.column(-9.4, -52 + i * 3.6, Y, 9, 0.36, 'marbleWall');
    chand(-23, Y + 9, -44, 'court', 1.3, 38, 20);
    B.room('court', 'The High Court', 'Equal justice, slowly', -38, -56, -8, -32, Y, Y + 9, { reverb: 0.65 });
    B.node('ctD', -22, Y, -32.8); B.node('ct', -22, Y, -36); B.node('ct2', -22, Y, -43); B.link('xcW', 'ctD', 'ct', 'ct2');
  }

  // ======================= SOUTH: HALL, HOUSE, CLOAK, CAUCUS =======================
  B.roomShell(-4, RO, 4, 26, Y, 6, 'plaster', { n: [D(0, 3.4, 6)], s: [D(0, 3, 4.4)] }, { floor: 'marble', ceiling: 'ceiling', wainscot: 'marbleWall', cornice: 'white', trim: 'marbleWall' });
  B.light(0, Y + 5, 19, 0xffe6c4, 18, 12, 'southhall');
  portrait(-3.55, Y + 3.2, 19, Math.PI / 2, 71); portrait(3.55, Y + 3.2, 19, -Math.PI / 2, 72);
  B.room('southhall', 'South Hall', 'Toward the House', -4, RO, 4, 26, Y, Y + 6);
  B.node('sh1', 0, Y, 17); B.node('sh2', 0, Y, 25); B.link('dS', 'sh1', 'sh2');

  {
    const X0 = -22, X1 = 26, Z0 = 26, Z1 = 62, TOPH = 15;
    // walls (manual: the doors open onto the gallery level, not the pit)
    const t = 0.4;
    B.box(X0, YP, Z0, X1, Y, Z0 + t, 'ashlarIn');
    B.wallX(X0, X1, Z0 + t / 2, Y, TOPH, t, 'ashlarIn', [D(0, 3, 4.4)]);
    B.box(X0, YP, Z1 - t, X1, TOPH, Z1, 'ashlarIn');
    B.box(X0, YP, Z0, X0 + t, Y, Z1, 'ashlarIn');
    B.wallZ(Z0, Z1, X0 + t / 2, Y, TOPH, t, 'ashlarIn', [D(36, 2.4, 3.6)]);
    B.box(X1 - t, YP, Z0, X1, TOPH, Z1, 'ashlarIn');
    B.box(X0, TOPH, Z0, X1, TOPH + 0.4, Z1, 'ceiling', { collide: false, cast: false });
    windowPanel(-6, TOPH - 0.02, 38, 10, TOPH + 0.01, 54);
    // ledges (galleries) and pit
    const LX0 = -17, LX1 = 21, LZ = 33;
    B.box(X0 + t, YP, Z0 + t, LX0, Y, Z1 - t, 'marble', { tag: 'floor' });
    B.box(LX1, YP, Z0 + t, X1 - t, Y, Z1 - t, 'marble', { tag: 'floor' });
    B.box(LX0, YP, Z0 + t, LX1, Y, LZ, 'marble', { tag: 'floor' });
    B.box(LX0, YP - 0.3, LZ, LX1, YP, Z1 - t, 'carpetBlue', { tag: 'floor' });
    // gallery faces trimmed in wood
    B.box(LX0 - 0.05, YP, LZ, LX0 + 0.02, Y, Z1 - t, 'panel', { collide: false }); B.box(LX1 - 0.02, YP, LZ, LX1 + 0.05, Y, Z1 - t, 'panel', { collide: false });
    B.box(LX0, YP, LZ - 0.02, LX1, Y, LZ + 0.05, 'panel', { collide: false });
    B.balustrade('x', -15, 19, LZ - 0.15, Y, 'marbleWall', 1.0);
    B.balustrade('z', 40.6, Z1 - t, LX0 - 0.15, Y, 'marbleWall', 1.0);
    B.balustrade('z', 40.6, Z1 - t, LX1 + 0.15, Y, 'marbleWall', 1.0);
    B.balustrade('z', LZ, 40.6, LX0 - 0.15, Y, 'marbleWall', 1.0);
    B.balustrade('z', LZ, 40.6, LX1 + 0.15, Y, 'marbleWall', 1.0);
    // stairs from the north gallery corners down into the pit
    B.stairs('z', 40.6, LZ, LX0, LX0 + 2, YP, Y, 'marble', 25);
    B.stairs('z', 40.6, LZ, LX1 - 2, LX1, YP, Y, 'marble', 25);
    B.balustrade('z', LZ + 0.6, 40.6, LX0 + 2.12, YP + 0.2, 'woodDark', 1.0, false);
    B.balustrade('z', LZ + 0.6, 40.6, LX1 - 2.12, YP + 0.2, 'woodDark', 1.0, false);
    for (const [x0, x1] of [[LX0 + 2.0, LX0 + 2.25], [LX1 - 2.25, LX1 - 2.0]]) P.addBox(x0, YP, LZ + 1.2, x1, Y + 1, 40.4, 'rail');
    // gallery benches
    for (let z = 36; z <= 58; z += 3) { B.instance('bench', G.bench, 'woodDark', X0 + 1.6, Y, z, Math.PI / 2); B.instance('bench', G.bench, 'woodDark', X1 - 1.6, Y, z, -Math.PI / 2); P.addBox(X0 + 1.2, Y, z - 1, X0 + 2.0, Y + 0.9, z + 1, 'bench'); P.addBox(X1 - 2.0, Y, z - 1, X1 - 1.2, Y + 0.9, z + 1, 'bench'); }
    // rostrum
    B.box(-5, YP, 55.6, 9, YP + 0.7, 61.6, 'woodDark', { tag: 'dais' });
    B.box(-1.5, YP + 0.7, 58.2, 5.5, YP + 1.6, 61.6, 'woodDark', { tag: 'dais' });
    B.box(-5, YP + 0.7, 55.6, 9, YP + 1.6, 55.9, 'marbleWall', {});
    B.box(-1.5, YP + 1.6, 58.2, 5.5, YP + 2.6, 58.45, 'marbleWall', {});
    // steps up the rostrum: from the well to the clerks' tier at either end, and from there to the Speaker's tier
    B.stairs('x', -7.3, -5.0, 57.0, 58.4, YP, YP + 0.7, 'woodDark', 4);
    B.stairs('x', 11.3, 9.0, 57.0, 58.4, YP, YP + 0.7, 'woodDark', 4);
    B.stairs('x', -3.9, -1.5, 59.0, 60.2, YP + 0.7, YP + 1.6, 'woodDark', 6);
    B.stairs('x', 7.9, 5.5, 59.0, 60.2, YP + 0.7, YP + 1.6, 'woodDark', 6);
    B.instance('armchairS', G.armchair, 'leather', 2, YP + 1.6, 60.4, Math.PI, 1, 1.5, 1);
    out.speakerSeat = B.seat(2, YP + 2.0, 60.4, Math.PI, 'floor', 'speaker');
    // the head of government's own chair on the rostrum, at the Speaker's right hand: crowned for a sovereign
    if (ROYAL_ALL) { B.instance('pal:throneF', PG.throneFrame, 'giltSoft', 4.6, YP + 1.6, 60.6, Math.PI); B.instance('pal:throne', PG.throne, 'damaskRed', 4.6, YP + 1.6, 60.6, Math.PI); }
    else { B.instance('armchairS', G.armchair, 'leather', 4.6, YP + 1.6, 60.6, Math.PI, 1, 1.5, 1); B.seat(4.6, YP + 2.0, 60.6, Math.PI, 'floor', 'arm', 'headHouse'); }
    out.headSeatHouse = { x: 4.6, y: YP + 1.6, z: 60.6 };
    out.clerkSeats = [-3, 0, 4, 7].map(x => { B.instance('chair', G.chair, 'leather', x, YP + 0.7, 57.0, Math.PI); return B.seat(x, YP + 1.16, 57.0, Math.PI, 'floor', 'clerk'); });
    B.box(-4.6, YP + 0.7, 56.0, 8.6, YP + 1.5, 56.3, 'woodDark', { collide: false });
    out.flagsHouse = [{ x: -3.6, y: YP + 0.7, z: 60.8 }, { x: 7.6, y: YP + 0.7, z: 60.8 }];   // on the clerks' tier they stand on
    out.tally = { x: 2, y: 9.2, z: 61.55, w: 14, h: 4.6 };
    out.mace = { x: 6.2, y: YP + 1.6, z: 58.8 };
    // 181 desks in arcs facing the rostrum
    const cx = 2, cz = 56.5, rows = [], aisles = [-0.42, 0.42];
    let total = 0;
    for (let i = 0; i < 8; i++) { const rad = 6.5 + i * 2.05; rows.push({ rad, n: Math.round(rad * 2.2 / 1.36) }); total += rows[i].n; }
    let diff = 181 - total, ri = 7; while (diff !== 0) { rows[ri].n += Math.sign(diff); diff -= Math.sign(diff); ri = ri > 3 ? ri - 1 : 7; }
    let id = 0;
    const span = 1.1;
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        let a = -span + 2 * span * (i + 0.5) / row.n;
        // nudge around aisles
        for (const ai of aisles) if (Math.abs(a - ai) < 0.05) a += Math.sign(a - ai || 1) * 0.05;
        const x = cx + Math.sin(a) * row.rad, z = cz - Math.cos(a) * row.rad;
        const s = desk(x, YP, z, -a, out.seats.house, 'floor', 'h' + id);
        s.row = rows.indexOf(row); s.ang = a; s.idx = id++;
      }
    }
    // the well's lecterns
    B.instance('lectern', G.lectern, 'woodDark', -1.5, YP, 52.2, 0); B.instance('lectern', G.lectern, 'woodDark', 5.5, YP, 52.2, 0);
    P.addBox(-1.9, YP, 51.9, -1.1, YP + 1.2, 52.5, 'lectern'); P.addBox(5.1, YP, 51.9, 5.9, YP + 1.2, 52.5, 'lectern');
    out.well = { x: 2, y: YP, z: 51.4 };
    for (const [x, z] of [[-6, 40], [10, 40], [-6, 50], [10, 50], [2, 34.5]]) chand(x, TOPH, z, 'floor', 1.4, 44, 22);
    for (let z = 30; z <= 58; z += 7) { portrait(X0 + 0.45, Y + 4.6, z, Math.PI / 2, 80 + z); portrait(X1 - 0.45, Y + 4.6, z, -Math.PI / 2, 90 + z); }
    B.spot({ kind: 'gallery', x: 2, y: Y + 0.9, z: 32.6, r: 3.2, room: 'floor', label: 'Watch from the gallery rail' });
    B.spot({ kind: 'tally', x: 2, y: YP + 1, z: 53.5, r: 3.5, room: 'floor', label: 'Read the whip count' });
    B.room('floor', 'The House Floor', 'The People’s chamber', X0, Z0, X1, Z1, YP, TOPH, { reverb: 0.85, surface: 'carpet' });
    B.node('hD', 0, Y, 26.4); B.node('gN', 0, Y, 30.4); B.node('gNW', -16, Y, 30.4); B.node('gNE', 20, Y, 30.4);
    B.node('gW', -19.6, Y, 36); B.node('gW2', -19.6, Y, 50); B.node('gE', 23.6, Y, 36); B.node('gE2', 23.6, Y, 50);
    B.node('swB', -16, YP, 41.6); B.node('seB', 20, YP, 41.6); B.node('pW', -10, YP, 43); B.node('pC', 2, YP, 46.5); B.node('pE', 14, YP, 43); B.node('well', 2, YP, 50.6);
    B.node('pW2', -12, YP, 52); B.node('pE2', 16, YP, 52);
    B.link('sh2', 'hD', 'gN', 'gNW', 'gW', 'gW2'); B.link('gN', 'gNE', 'gE', 'gE2');
    B.link('gNW', 'swB', 'pW', 'pC', 'pE', 'seB', 'gNE'); B.link('pC', 'well'); B.link('pW', 'pW2', 'well', 'pE2', 'pE');
    out.gallery = { x: 2, y: Y, z: 31.4, yaw: 0 };
  }
  {
    // Cloakroom (with the members' buffet)
    B.roomShell(-40, 28, -22, 44, Y, 5, 'plasterSage', { e: [D(36, 2.4, 3.6)], s: [D(-31, 2.2, 3.2)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    for (const [x, z, ry] of [[-37.5, 31, Math.PI / 2], [-37.5, 34.5, Math.PI / 2], [-37.5, 38, Math.PI / 2], [-31, 30.8, 0], [-27, 30.8, 0]]) { B.instance('armchair', G.armchair, 'leather', x, Y, z, ry); P.addCyl(x, z, 0.5, Y, Y + 0.9, 'chair'); out.seats.cloak.push(B.seat(x, Y + 0.42, z, ry, 'cloak', 'arm')); }
    // the buffet stands against the south wall east of the Caucus Room door (x -32.1 to -29.9), so the doorway is clear
    B.box(-29.3, Y + 0.86, 42.5, -24.3, Y + 0.92, 43.5, 'white', { collide: false }); P.addBox(-29.3, Y, 42.5, -24.3, Y + 0.92, 43.5, 'table');
    B.box(-29.2, Y, 42.6, -24.4, Y + 0.86, 43.4, 'woodDark', { collide: false });
    for (let i = 0; i < 6; i++) B.instance('plate', () => new THREE.CylinderGeometry(0.16, 0.12, 0.05, 16), 'white', -28.8 + i * 0.85, Y + 0.95, 43.0);
    B.spot({ kind: 'buffet', x: -26.8, y: Y + 1, z: 41.9, r: 2.4, room: 'cloak', label: 'Eat something' });
    chand(-31, Y + 5, 36, 'cloak', 0.8, 26, 14);
    B.room('cloak', 'The Cloakroom', 'Off the floor, on the record of no one', -40, 28, -22, 44, Y, Y + 5, { reverb: 0.25, surface: 'wood' });
    B.node('clD', -22.6, Y, 36); B.node('cl', -27, Y, 36); B.node('cl2', -33, Y, 35); B.node('clS', -31, Y, 40.6);
    B.link('gW', 'clD', 'cl', 'cl2'); B.link('cl', 'clS');
    // Caucus room
    B.roomShell(-40, 44, -22, 62, Y, 5, 'plaster', { n: [D(-31, 2.2, 3.2)] }, { floor: 'carpetGreen', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.box(-36, Y + 0.74, 51, -26, Y + 0.8, 55, 'woodDark', { collide: false }); P.addBox(-36, Y, 51, -26, Y + 0.8, 55, 'table');
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) { const x = -35 + i * 2.2, z = 53 + side * 2.6, ry = side < 0 ? 0 : Math.PI; B.instance('chair', G.chair, 'leather', x, Y, z, ry); out.seats.caucus.push(B.seat(x, Y + 0.46, z, ry, 'caucus', 'chair')); }
    // the chair at the head of the table: whoever calls the party into session sits here
    B.instance('armchair', G.armchair, 'leather', -37.4, Y, 53, Math.PI / 2); out.caucusHead = B.seat(-37.4, Y + 0.46, 53, Math.PI / 2, 'caucus', 'caucusHead', 'caucusHead');
    B.spot({ kind: 'caucus', x: -31, y: Y + 0.8, z: 48.2, r: 3.2, room: 'caucus', label: 'Call the party into session' });
    out.flagCaucus = { x: -38.8, y: Y, z: 58.8 };
    chand(-31, Y + 5, 53, 'caucus', 0.9, 28, 14);
    B.room('caucus', 'Caucus Room', 'The Second Order meets here', -40, 44, -22, 62, Y, Y + 5, { reverb: 0.3 });
    B.node('caD', -31, Y, 44.6); B.node('ca', -31, Y, 48); B.node('ca2', -24, Y, 58); B.link('clS', 'caD', 'ca', 'ca2');
  }

  // ======================= EXTERIOR SHELL =======================
  B.zone = 'out';
  const SK = 0.9, H = 16;
  const skin = (x0, z0, x1, z1) => {
    B.box(x0, 0, z0, x1, 3, z1, 'ashlar', { tag: 'skin' });
    B.box(x0, 3, z0, x1, H, z1, 'ashlar', { tag: 'skin' });
  };
  // main block (x -50..34, z -26..26), north wing (-38..24, -56..-26), south wing (-40..28, 26..62)
  skin(-50 - SK, -26, -50, 26);                // west of main
  skin(-50 - SK, -26 - SK, -38, -26);          // main north-west
  skin(24, -26 - SK, 34 + SK, -26);            // main north-east
  skin(-50 - SK, 26, -40, 26 + SK);            // main south-west
  skin(28, 26, 34 + SK, 26 + SK);              // main south-east
  skin(34, -26, 34 + SK, -15); skin(34, 15, 34 + SK, 26); // east face beside the portico
  B.box(34, Y + 6.6, -15, 34 + SK, H, 15, 'ashlar', { tag: 'skin' }); // above the main doors
  B.box(34, Y, -15, 34 + SK, Y + 6.6, -1.9, 'ashlar'); B.box(34, Y, 1.9, 34 + SK, Y + 6.6, 15, 'ashlar');
  skin(-38 - SK, -56 - SK, -38, -26); skin(24, -56 - SK, 24 + SK, -26); skin(-38 - SK, -56 - SK, 24 + SK, -56);
  skin(-40 - SK, 26, -40, 62 + SK); skin(28, 26, 28 + SK, 62 + SK); skin(-40 - SK, 62, 28 + SK, 62 + SK);
  // plinth and podium fill under the main floor (hidden), roofs
  const roofs = [[-50 - SK, -26 - SK, 34 + SK, -14], [-50 - SK, 14, 34 + SK, 26 + SK], [-50 - SK, -14, -14, 14], [14, -14, 34 + SK, 14], [-38 - SK, -56 - SK, 24 + SK, -26], [-40 - SK, 26, 28 + SK, 62 + SK]];
  for (const [x0, z0, x1, z1] of roofs) { B.box(x0, H, z0, x1, H + 0.6, z1, 'roofSlate', { collide: false }); }
  { const g = new THREE.RingGeometry(13.9, 20.2, 64, 1); g.rotateX(-Math.PI / 2); g.translate(0, H + 0.62, 0); B.addGeo(g, 'roofSlate'); }
  // cornice band + parapet balustrade
  const cornice = (axis, a0, a1, b, out_) => {
    if (axis === 'x') B.box(a0, H - 0.8, b - 0.5 * out_, a1, H, b + 0.5 * out_, 'ashlar', { collide: false });
    else B.box(b - 0.5 * out_, H - 0.8, a0, b + 0.5 * out_, H, a1, 'ashlar', { collide: false });
  };
  cornice('z', -26, 26, -50.6, 1.6); cornice('z', -56.9, -26, -38.6, 1.6); cornice('z', -56.9, -26, 24.6, 1.6); cornice('x', -38.9, 24.9, -56.6, 1.6);
  cornice('z', 26, 62.9, -40.6, 1.6); cornice('z', 26, 62.9, 28.6, 1.6); cornice('x', -40.9, 28.9, 62.6, 1.6);
  B.balustrade('z', -26, 26, -50.6, H + 0.6, 'ashlar', 1.1, false); B.balustrade('x', -38.6, 24.6, -56.6, H + 0.6, 'ashlar', 1.1, false);
  B.balustrade('x', -40.6, 28.6, 62.6, H + 0.6, 'ashlar', 1.1, false); B.balustrade('z', -26, 26, 34.6, H + 0.6, 'ashlar', 1.1, false);
  // exterior windows (frames + panes) along the facades
  const winX = (x0, x1, z, face) => { for (let x = x0; x <= x1; x += 4.4) { B.box(x - 0.95, 6.2, z, x + 0.95, 11.2, z + face * 0.06, 'window', { collide: false, cast: false }); B.box(x - 1.2, 11.2, z, x + 1.2, 11.7, z + face * 0.3, 'ashlar', { collide: false }); B.box(x - 1.15, 5.9, z, x + 1.15, 6.2, z + face * 0.25, 'ashlar', { collide: false }); } };
  const winZ = (z0, z1, x, face) => { for (let z = z0; z <= z1; z += 4.4) { B.box(x, 6.2, z - 0.95, x + face * 0.06, 11.2, z + 0.95, 'window', { collide: false, cast: false }); B.box(x, 11.2, z - 1.2, x + face * 0.3, 11.7, z + 1.2, 'ashlar', { collide: false }); B.box(x, 5.9, z - 1.15, x + face * 0.25, 6.2, z + 1.15, 'ashlar', { collide: false }); } };
  winZ(-22, 22, -50 - SK, -1); winZ(-52, -30, -38 - SK, -1); winZ(-52, -30, 24 + SK, 1); winX(-35, 21, -56 - SK, -1);
  winZ(30, 58, -40 - SK, -1); winZ(30, 58, 28 + SK, 1); winX(-37, 25, 62 + SK, 1); winZ(-24, -17, 34 + SK, 1); winZ(18, 24, 34 + SK, 1);
  winX(-48, -40, 26 + SK, 1); winX(-48, -40, -26 - SK, -1); winX(26, 32, -26 - SK, -1); winX(30, 32, 26 + SK, 1);
  // pilasters along the long facades
  for (let z = -54; z <= -28; z += 4.4) { B.column(-38 - SK - 0.35, z + 2.2, 3, 12.4, 0.4, 'ashlar', false); B.column(24 + SK + 0.35, z + 2.2, 3, 12.4, 0.4, 'ashlar', false); }
  for (let z = 28; z <= 60; z += 4.4) { B.column(-40 - SK - 0.35, z + 2.2, 3, 12.4, 0.4, 'ashlar', false); B.column(28 + SK + 0.35, z + 2.2, 3, 12.4, 0.4, 'ashlar', false); }

  // drum, peristyle and the great dome
  { const g = new THREE.CylinderGeometry(14, 14, 10.5, 72, 1, true); g.translate(0, H + 0.6 + 5.25, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 88 / 3.2, uv.getY(i) * 10.5 / 3.2); B.addGeo(g, 'ashlar'); }
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; B.column(Math.cos(a) * 15.6, Math.sin(a) * 15.6, H + 0.6, 9.4, 0.5, 'ashlar', false); }
  { const g = new THREE.CylinderGeometry(16.6, 16.6, 1.4, 72, 1, false); g.translate(0, H + 10.7, 0); B.addGeo(g, 'ashlar'); const g2 = new THREE.CylinderGeometry(16.9, 16.9, 0.6, 72); g2.translate(0, H + 0.3, 0); B.addGeo(g2, 'ashlar'); }
  { const g = new THREE.CylinderGeometry(14.4, 14.4, 3.6, 72, 1, true); g.translate(0, H + 13.2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 28, uv.getY(i)); B.addGeo(g, 'ashlar'); }
  { const g = new THREE.SphereGeometry(14.2, 72, 28, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 1.08, 1); g.translate(0, H + 15, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 6); B.addGeo(g, 'white'); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const g = new THREE.TorusGeometry(14.25, 0.14, 6, 40, Math.PI / 2 - 0.12); g.scale(1, 1.08, 1); g.rotateY(-a); g.rotateX(0); const m = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), 0); g.applyMatrix4(m);
    // orient the quarter-torus as a meridian rib
    const rib = new THREE.TorusGeometry(14.3, 0.16, 6, 36, Math.PI / 2 - 0.1); rib.rotateY(Math.PI / 2); rib.rotateY(a); rib.scale(1, 1.08, 1); rib.translate(0, H + 15, 0); B.addGeo(rib, 'white'); g.dispose(); }
  { const L = H + 15 + 14.2 * 1.08 - 0.6; const g = new THREE.CylinderGeometry(2.6, 3.0, 5.5, 32); g.translate(0, L + 2.75, 0); B.addGeo(g, 'white');
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; B.column(Math.cos(a) * 3.1, Math.sin(a) * 3.1, L, 5.5, 0.18, 'white', false); }
    const c = new THREE.SphereGeometry(3.0, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2); c.translate(0, L + 5.5, 0); B.addGeo(c, 'copper');
    const cr = G.crown(); cr.scale(0.55, 0.55, 0.55); cr.translate(0, L + 6.6, 0); B.addGeo(cr, 'gold');
    B.light(0, L + 2.5, 0, 0xffe0a8, 0, 0, null);
    out.domeTop = L + 9; }

  // ======================= DOORS (animated leaves) =======================
  B.zone = 'in';
  const doorLeaf = (hx, hz, w, h, ry, mat, y0 = Y) => {
    const g = new THREE.BoxGeometry(w, h, 0.12); g.translate(w / 2, h / 2, 0);
    const m = new THREE.Mesh(g, M[mat]); m.position.set(hx, y0, hz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true;
    B.extra.push(m); return m;
  };
  const doubleDoor = (cx, cz, w, h, axis, mat, open = 1.35) => {
    // axis 'x': door plane along X (wall along X); 'z': along Z
    const hw = w / 2;
    let a, b;
    if (axis === 'x') { a = doorLeaf(cx - hw, cz, hw, h, 0, mat); b = doorLeaf(cx + hw, cz, hw, h, Math.PI, mat); }
    else { a = doorLeaf(cx, cz + hw, hw, h, Math.PI / 2, mat); b = doorLeaf(cx, cz - hw, hw, h, -Math.PI / 2, mat); }
    const col = axis === 'x' ? P.addBox(cx - hw, Y, cz - 0.1, cx + hw, Y + h, cz + 0.1, 'door') : P.addBox(cx - 0.1, Y, cz - hw, cx + 0.1, Y + h, cz + hw, 'door');
    const d = { x: cx, z: cz, leaves: [a, b], base: [a.rotation.y, b.rotation.y], open: 0, target: 0, swing: open, col, axis };
    B.doors.push(d); return d;
  };
  // the bronze doors are seen from the portico and from the corridor alike
  for (const l of doubleDoor(34.2, 0, 3.6, 6.4, 'z', 'bronze').leaves) l.userData.zone = 'both';
  doubleDoor(-28.2, 0, 2.5, 3.7, 'z', 'woodDark');
  doubleDoor(-39, -12.2, 1.9, 3.1, 'x', 'woodDark'); doubleDoor(-39, 12.2, 1.9, 3.1, 'x', 'woodDark');
  doubleDoor(9, -32.2, 2.5, 3.9, 'x', 'woodDark'); doubleDoor(-22, -32.2, 2.5, 3.9, 'x', 'woodDark');
  doubleDoor(0, 26.2, 2.9, 4.3, 'x', 'woodDark');
  doubleDoor(18, -5.2, 2.3, 3.5, 'x', 'woodDark'); doubleDoor(28, 5.2, 2.3, 3.5, 'x', 'woodDark');
  doubleDoor(-22.2, 36, 2.3, 3.5, 'z', 'woodDark');

  // relic spots: one per room key, set into a wall
  const RS = {
    corridor: [16.8, Y + 1.6, 4.55, Math.PI], committee: [33.5, Y + 1.6, -10, -Math.PI / 2], caucus: [-39.5, Y + 1.6, 48, Math.PI / 2], floor: [-21.5, Y + 1.6, 44, Math.PI / 2],
    cloak: [-39.5, Y + 1.6, 31.5, Math.PI / 2], press: [12.7, Y + 1.6, 12, Math.PI / 2], exec: [-28.5, Y + 1.6, -9, -Math.PI / 2], senate: [21.5, Y + 1.6, -36, -Math.PI / 2],
    engine: [-10.5, YB + 1.5, -16, -Math.PI / 2], court: [-37.5, Y + 1.6, -36, Math.PI / 2], steps: [44.5, Y + 1.0, -13.2, 0], rotunda: [7.6, Y + 1.6, 7.6, -Math.PI * 0.75],
    cabinet: [-28.5, Y + 1.6, 23, -Math.PI / 2], anteroom: [-49.5, Y + 1.6, -15, Math.PI / 2], senhall: [-37.5, Y + 1.6, -29, Math.PI / 2], westhall: [-14, Y + 1.6, -3.6, 0],
  };
  for (const k in RS) { const [x, y, z, ry] = RS[k]; B.relicSpots.push({ room: k, x, y, z, ry }); }

  B.zone = 'in';
  try { out.sovQuarters = buildSovereignQuarters(B, { royal: ROYAL_ALL }); } catch (e) { console.warn('sovereign quarters', e); }
  try { furnishCapitol(B, { Y, YB, ROYAL, chand, portrait }); } catch (e) { console.warn('furnish', e); }
  B.zone = 'out';
  B.zoneOf = (x, y, z) => (insideCapitol(x, y, z) ? 'in' : 'out');
  out.royalNation = ROYAL_ALL;
  return out;
}
