// Walk-in civic interiors: the Federal Building, the Labour Exchange, the County Building and Esopus Power & Light in
// Esopus, and every state's State House. The door in the street opens into a real room, built the first time it is
// needed out of sight of the towns (as the walk-in shops are): a floor you stand on, a public counter with the clerks
// behind their windows, a notice board, benches for those waiting, warm lamps, and the door back out.
// Anyone may walk in, on the republic's universal rules: the counter does what the counter does for whoever stands at it.
import * as THREE from 'three';
import { Builder } from './kit.js';
import { G as F } from './furniture.js';
import { sleep } from '../util.js';

const W = 18, D = 14, H = 5.2;
const BUILT = new Map();
let visit = null;
const cyl = (r0, r1, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);

function paint(M, col, rough = 0.6, metal = 0) { const k = 'ci:' + col.toString(16) + ':' + rough + ':' + metal; if (!M[k]) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal }); m.userData.uv = 1; m.name = k; M[k] = m; } return k; }

// which kind of room a street door leads to
export function civicKindOf(sp) {
  if (!sp) return null;
  if (sp.kind === 'statehouse') return 'statehouse';
  if (sp.kind !== 'agency') return null;
  const k = String(sp.key || '');
  return k === 'agency:federal' ? 'federal' : k === 'agency:labour' ? 'labour' : k === 'agency:county' ? 'county' : k === 'agency:power' ? 'power' : 'federal';
}

const KINDS = {
  federal: { title: 'The Federal Building', floor: 'marbleFloor', wall: 'marbleWall', dado: 'panel', counter: 'walnut', windows: ['STATE DEPARTMENT', 'TREASURY PENSIONS', 'RELIEF OFFICE', 'ARMY ENGINEERS'], board: 'FEDERAL NOTICES', staff: [['A clerk at the passport window', 'State Department'], ['A pensions clerk', 'Treasury pension office'], ['A relief officer', 'the relief office']] },
  labour: { title: 'The Labour Exchange', floor: 'woodFloor', wall: 'creamWall', dado: 'woodPanel', counter: 'woodDark', windows: ['JOBS BOARD', 'WAGES', 'PLACEMENTS'], board: 'WORK TODAY', staff: [['The clerk at the jobs board', 'Labour Exchange'], ['A wages clerk', 'Labour Exchange']] },
  county: { title: 'The County Building', floor: 'marbleChecker', wall: 'plaster', dado: 'panel', counter: 'woodDark', windows: ['WATER BOARD', 'COUNTY CLINIC', 'SCHOOL BOARD', 'TOWN CLERK'], board: 'COUNTY NOTICES', staff: [['The town clerk', 'County of Nieuw Oranje'], ['A water board clerk', 'county water board']] },
  power: { title: 'Esopus Power & Light', floor: 'marbleChecker', wall: 'plasterSage', dado: 'woodPanel', counter: 'woodDark', windows: ['BILLS', 'CONNECTIONS', 'METERS'], board: 'POWER & LIGHT', staff: [['The cashier', 'Esopus Power & Light'], ['A linesman at the counter', 'Esopus Power & Light']] },
  statehouse: { title: 'The State House', floor: 'marbleFloor', wall: 'marbleWall', dado: 'panel', counter: 'walnut', windows: ["GOVERNOR'S OFFICE", 'STATE LEGISLATURE', 'ENQUIRIES'], board: 'STATE NOTICES', staff: [["The governor's secretary", "The governor's office"], ['A state clerk', 'The State House']] },
};
const ORDER = ['federal', 'labour', 'county', 'power', 'statehouse'];

// a painted board: a title band and pinned cards of text
function boardTex(title, lines, bg = '#2c3a2c', fg = '#f0e8d0') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 360; const x = c.getContext('2d');
  x.fillStyle = '#5a4128'; x.fillRect(0, 0, 512, 360); x.fillStyle = bg; x.fillRect(14, 14, 484, 332);
  x.fillStyle = fg; x.textAlign = 'center'; x.font = '700 34px Georgia, serif'; x.fillText(title, 256, 62);
  x.fillRect(120, 78, 272, 3); x.textAlign = 'left';
  lines.forEach((t, i) => { const px = 36 + (i % 2) * 225, py = 112 + Math.floor(i / 2) * 56; x.fillStyle = i % 3 ? '#f3ecd8' : '#f6e7b0'; x.fillRect(px, py - 20, 205, 46); x.fillStyle = '#2a2218'; x.font = '600 17px Georgia, serif';
    const words = String(t).split(' '); let ln = '', yy = py; for (const w of words) { const s = ln ? ln + ' ' + w : w; if (x.measureText(s).width > 190 && ln) { x.fillText(ln, px + 7, yy); ln = w; yy += 19; } else ln = s; } x.fillText(ln, px + 7, yy); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function plateTex(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#1d2433'; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#c9a45c'; x.lineWidth = 5; x.strokeRect(6, 6, 500, 84);
  x.fillStyle = '#f0dfb5'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 40; x.font = '700 ' + fs + 'px Georgia, serif'; while (x.measureText(text).width > 470 && fs > 16) { fs -= 2; x.font = '700 ' + fs + 'px Georgia, serif'; }
  x.fillText(text, 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function portraitBlank() { const c = document.createElement('canvas'); c.width = 128; c.height = 180; const x = c.getContext('2d'); x.fillStyle = '#2a2118'; x.fillRect(0, 0, 128, 180); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function addPlane(G, meshes, tex, w, h, x, y, z, ry) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; G.scene.add(m); meshes.push(m); return m; }

function boardLines(G, kind) {
  const s = G.career?.s || {}, E = s.econ || {};
  const un = E.unemp != null ? (E.unemp * 100).toFixed(1) + ' in 100 out of work' : 'Hands wanted';
  if (kind === 'labour') return ['Dockhands, wharf: morning shift', 'Mill hands, the seams', 'Clerks, county offices', 'Kitchen, Hotel Rivervue', 'Drivers, the River Road', un, 'Wages paid by the day', 'Cards left at the window'];
  if (kind === 'federal') return ['Passports: apply in person', 'Pensions paid on Fridays', 'Relief: bread aid forms', 'Army engineers: river works', 'Bring papers and proof', 'Hours: nine till four', 'Queue at the window', 'No fee for enquiries'];
  if (kind === 'county') return ['Water rates due', 'Clinic: mornings', 'School board meets', 'Town clerk: licences', 'Highway works', 'Rates and taxes', 'Births and marriages', 'Notices of meetings'];
  if (kind === 'power') return ['Bills paid at the window', 'New connections', 'Meters read monthly', 'Report a fault', 'Street lamps', 'Hours: nine till five'];
  return ['The legislature sits', 'Petitions received', "The governor's diary", 'State budget', 'Roads and bridges', 'Public hearings'];
}

function build(G, kind) {
  if (BUILT.has(kind)) return BUILT.get(kind);
  const K = KINDS[kind], i = ORDER.indexOf(kind), O = { x: 4000, z: -4000 + i * 60 }, M = G.M, B = new Builder(G.phys, M);
  const x0 = O.x - W / 2, x1 = O.x + W / 2, z0 = O.z, z1 = O.z + D, key = 'civic:' + kind;
  // the shell: a floor you stand on, ceiling, walls
  B.box(x0 - 0.3, -0.3, z0 - 0.3, x1 + 0.3, 0, z1 + 0.3, K.floor, { tag: 'floor', cast: false });
  B.box(x0 - 0.3, H, z0 - 0.3, x1 + 0.3, H + 0.3, z1 + 0.3, 'ceiling', { cast: false });
  for (const [a, b, c, d] of [[x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0 - 0.3, x0, z1], [x1, z0 - 0.3, x1 + 0.3, z1]]) B.box(a, 0, b, c, H, d, K.wall, { tag: 'wall' });
  for (const [a, b, c, d] of [[x0, z1 - 0.06, x1, z1], [x0, z0, x0 + 0.06, z1], [x1 - 0.06, z0, x1, z1]]) { B.box(a, 0, b, c, 1.2, d, K.dado, { collide: false, cast: false }); B.box(a, 1.2, b, c, 1.27, d, 'giltSoft', { collide: false, cast: false }); }
  for (const [a, b, c, d] of [[x0, z1 - 0.14, x1, z1], [x0, z0, x0 + 0.14, z1], [x1 - 0.14, z0, x1, z1]]) B.box(a, H - 0.3, b, c, H, d, 'white', { collide: false, cast: false });
  // the front wall with the street door in the middle: glazed double doors, a brass threshold, a fanlight
  const dw = 1.2;
  B.box(x0, 0, z0 - 0.3, O.x - dw, H, z0, K.wall, { tag: 'wall' }); B.box(O.x + dw, 0, z0 - 0.3, x1, H, z0, K.wall, { tag: 'wall' });
  B.box(O.x - dw, 3.3, z0 - 0.3, O.x + dw, H, z0, K.wall, { tag: 'wall' });
  B.box(O.x - dw, 0, z0 - 0.24, O.x + dw, 3.0, z0 - 0.16, K.counter, { tag: 'wall' });
  B.box(O.x - dw + 0.15, 1.0, z0 - 0.15, O.x - 0.04, 2.8, z0 - 0.13, 'glass', { collide: false, cast: false }); B.box(O.x + 0.04, 1.0, z0 - 0.15, O.x + dw - 0.15, 2.8, z0 - 0.13, 'glass', { collide: false, cast: false });
  B.box(O.x - dw, 3.02, z0 - 0.1, O.x + dw, 3.28, z0 - 0.04, 'window', { collide: false, cast: false });
  B.box(O.x - dw - 0.1, 0, z0 - 0.02, O.x + dw + 0.1, 0.02, z0 + 0.5, 'brass', { collide: false, cast: false });   // the threshold
  // tall windows in the side walls, daylight
  for (const sx of [x0, x1]) for (const zz of [z0 + 4, z0 + 9]) { const a = sx === x0 ? x0 : x1 - 0.05; B.box(a, 1.4, zz - 1.0, a + 0.05, 4.0, zz + 1.0, 'window', { collide: false, cast: false }); }
  // warm pendant lamps
  for (const [lx, lz] of [[O.x - 4.5, z0 + 4], [O.x + 4.5, z0 + 4], [O.x - 4.5, z0 + 9.5], [O.x + 4.5, z0 + 9.5]]) {
    B.instance('ci:cord', () => cyl(0.012, 0.012, 1.1, 4, 0, 0.55, 0), 'iron', lx, H - 1.1, lz, 0, 1, 1, 1, false);
    B.instance('ci:shade', () => { const g = new THREE.CylinderGeometry(0.14, 0.42, 0.3, 16, 1, true); g.translate(0, 0.15, 0); return g; }, paint(M, 0x2c4a36, 0.4), lx, H - 1.4, lz, 0, 1, 1, 1, false);
    B.instance('ci:bulb', () => new THREE.SphereGeometry(0.1, 10, 8), 'lampGlow', lx, H - 1.42, lz, 0, 1, 1, 1, false);
    B.light(lx, H - 1.5, lz, 0xffd9a0, 30, 13, key);
  }
  // the public counter across the back, with a brass grille and a window for each office
  const cz = z1 - 3.6, cx0 = x0 + 1.0, cx1 = x1 - 1.0;
  B.box(cx0, 0, cz - 0.45, cx1, 1.08, cz + 0.35, K.counter, { tag: 'desk' }); B.box(cx0 - 0.06, 1.08, cz - 0.5, cx1 + 0.06, 1.15, cz + 0.4, 'marbleWall', { collide: false });
  const nw = K.windows.length, ww = (cx1 - cx0) / nw;
  for (let k = 0; k <= nw; k++) { const px = cx0 + k * ww; B.box(px - 0.06, 1.15, cz - 0.06, px + 0.06, 3.2, cz + 0.06, 'brass', { collide: false }); }
  B.box(cx0, 3.2, cz - 0.08, cx1, 3.32, cz + 0.08, 'brass', { collide: false });
  for (let k = 0; k < nw; k++) for (let q = 1; q < 4; q++) { const px = cx0 + k * ww + q * ww / 4; B.box(px - 0.015, 1.15, cz - 0.02, px + 0.015, 3.2, cz + 0.02, 'brass', { collide: false, cast: false }); }
  // clerks' desks behind the counter, filing cabinets on the back wall
  for (let k = 0; k < nw; k++) { const px = cx0 + (k + 0.5) * ww; B.instance('ci:desk', F.desk, 'woodDark', px, 0, cz + 1.6, Math.PI); }
  for (let px = x0 + 1.2; px < x1 - 1; px += 1.6) B.box(px - 0.6, 0, z1 - 0.75, px + 0.6, 1.9, z1 - 0.08, 'woodDark', { collide: false });
  // benches for those waiting, a rope line to the counter, a carpet runner
  for (const bx of [x0 + 3.2, x1 - 3.2]) for (const bz of [z0 + 4.2, z0 + 6.4]) { B.instance('ci:bench', F.bench, 'woodDark', bx, 0, bz, bx < O.x ? Math.PI / 2 : -Math.PI / 2); B.phys.addBox(bx - 0.35, 0, bz - 1.0, bx + 0.35, 0.9, bz + 1.0, 'bench'); }
  B.box(O.x - 2.2, 0, z0 + 3.0, O.x + 2.2, 0.012, cz - 1.4, kind === 'labour' ? 'carpetGreen' : 'carpetRed', { collide: false, cast: false });
  for (const rx of [O.x - 1.6, O.x + 1.6]) { B.instance('ci:stanch', () => cyl(0.04, 0.06, 1.0, 8, 0, 0.5, 0), 'brass', rx, 0, cz - 1.6, 0, 1, 1, 1, false); B.phys.addCyl(rx, cz - 1.6, 0.12, 0, 1, 'post'); }
  // a flag behind the counter (federal and state), a clock over the door
  if (kind === 'federal' || kind === 'statehouse') { B.box(O.x - 0.04, 0, z1 - 0.5, O.x + 0.04, 4.6, z1 - 0.42, 'brass', { collide: false }); B.box(O.x + 0.04, 3.3, z1 - 0.46, O.x + 1.5, 4.5, z1 - 0.44, 'fabricRed', { collide: false, cast: false }); }
  B.instance('ci:clock', () => new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24).rotateX(Math.PI / 2), 'white', O.x, 4.2, z0 + 0.02, 0, 1, 1, 1, false);

  // showcase: pilasters and panel mouldings on the walls, a coffered ceiling border, a brass chandelier over the hall,
  // framed portraits and notices, a writing ledge with inkstands for the public, planters by the door
  {
    for (const sx of [x0, x1]) for (let zz = z0 + 1.6; zz < z1 - 1; zz += 2.6) { const a = sx === x0 ? x0 : x1 - 0.16; B.box(a, 1.27, zz - 0.22, a + 0.16, H - 0.3, zz + 0.22, 'white', { collide: false, cast: false }); B.box(a - 0.02, H - 0.55, zz - 0.3, a + 0.18, H - 0.3, zz + 0.3, 'white', { collide: false, cast: false }); B.box(a - 0.02, 1.27, zz - 0.3, a + 0.18, 1.42, zz + 0.3, 'white', { collide: false, cast: false }); }
    for (const sz of [z0, z1]) { const b = sz === z0 ? z0 : z1 - 0.16; for (let px = x0 + 1.6; px < x1 - 1; px += 2.6) B.box(px - 0.22, 1.27, b, px + 0.22, H - 0.3, b + 0.16, 'white', { collide: false, cast: false }); }
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.5], [x0, z1 - 0.5, x1, z1], [x0, z0, x0 + 0.5, z1], [x1 - 0.5, z0, x1, z1]]) B.box(a, H - 0.12, b, c, H, d, 'white', { collide: false, cast: false });
    for (let px = x0 + 1; px < x1 - 0.5; px += 3.0) B.box(px - 0.08, H - 0.1, z0 + 0.5, px + 0.08, H, z1 - 0.5, 'white', { collide: false, cast: false });
    for (let pz = z0 + 1; pz < z1 - 0.5; pz += 3.0) B.box(x0 + 0.5, H - 0.1, pz - 0.08, x1 - 0.5, H, pz + 0.08, 'white', { collide: false, cast: false });
    B.instance('ci:chf', F.chandelierFrame, 'brass', O.x, H - 1.9, z0 + 6.2, 0, 0.9, 0.9, 0.9, false); B.instance('ci:chb', F.chandelierBulbs, 'lampGlow', O.x, H - 1.9, z0 + 6.2, 0, 0.9, 0.9, 0.9, false);
    B.light(O.x, H - 2.0, z0 + 6.2, 0xffd6a0, 22, 12, key);
    // framed portraits on the side walls between the windows
    for (const sx of [x0, x1]) for (const zz of [z0 + 6.5, z0 + 11.5]) { const a = sx === x0 ? x0 + 0.06 : x1 - 0.1; B.box(a, 2.0, zz - 0.62, a + 0.04, 3.5, zz + 0.62, 'gold', { collide: false, cast: false }); B.box(sx === x0 ? a + 0.04 : a - 0.01, 2.08, zz - 0.54, sx === x0 ? a + 0.05 : a, 3.42, zz + 0.54, 'paint', { collide: false, cast: false }); }
    // the public writing ledge along one side, with inkstands and forms
    B.box(x0 + 0.1, 0.98, z0 + 6.0, x0 + 0.7, 1.04, z0 + 8.2, 'walnut', { collide: true }); for (const zz of [z0 + 6.2, z0 + 8.0]) B.box(x0 + 0.2, 0, zz - 0.04, x0 + 0.28, 0.98, zz + 0.04, 'iron', { collide: false });
    for (const zz of [z0 + 6.6, z0 + 7.6]) { B.instance('ci:ink', () => new THREE.CylinderGeometry(0.05, 0.06, 0.07, 8), 'brass', x0 + 0.45, 1.04, zz, 0, 1, 1, 1, false); B.box(x0 + 0.25, 1.04, zz + 0.12, x0 + 0.6, 1.045, zz + 0.4, 'paper', { collide: false, cast: false }); }
    // planters flanking the door
    for (const px of [O.x - 2.2, O.x + 2.2]) { B.instance('ci:pot', () => new THREE.CylinderGeometry(0.32, 0.24, 0.55, 12), 'marbleWall', px, 0, z0 + 0.7, 0, 1, 1, 1, true); const lf = new THREE.IcosahedronGeometry(0.5, 1); lf.scale(1, 1.2, 1); lf.translate(px, 1.0, z0 + 0.7); B.addGeo(lf, 'leaf'); }
    B.box(O.x - 1.0, 0.002, z0 + 0.5, O.x + 1.0, 0.014, z0 + 1.8, 'carpetRed', { collide: false, cast: false });
  }
  B.room(key, K.title, 'Inside', x0 - 0.3, z0 - 0.4, x1 + 0.3, z1 + 0.3, -1, H + 0.5, { indoor: true, reverb: 0.45, surface: /marble|checker/.test(K.floor) ? 'marble' : 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
    // JAP-84: the framed portraits get a picture plane, filled at run time with a realistic studio portrait
    for (const sx of [x0, x1]) for (const zz of [z0 + 6.5, z0 + 11.5]) { const px = sx === x0 ? x0 + 0.115 : x1 - 0.115; addPlane(G, meshes, portraitBlank(), 1.08, 1.34, px, 2.75, zz, sx === x0 ? Math.PI / 2 : -Math.PI / 2); }
  // the painted plates over each window, and the notice board on the left wall
  for (let k = 0; k < nw; k++) addPlane(G, meshes, plateTex(K.windows[k]), Math.min(ww - 0.3, 3.2), 0.42, cx0 + (k + 0.5) * ww, 3.62, cz - 0.1, Math.PI);
  addPlane(G, meshes, boardTex(K.board, boardLines(G, kind)), 2.6, 1.83, x0 + 0.08, 2.3, z0 + 6.2, Math.PI / 2);
  addPlane(G, meshes, plateTex(K.title.toUpperCase().replace(/^THE /, '')), 5.0, 0.7, O.x, 4.25, z1 - 0.02, Math.PI);
  G.zones?.zoneOut.push(...meshes);
  G.B.rooms.push(...B.rooms);
  G.lights?.anchors.push(...B.lights);
  const S = { kind, key, K, O, room: B.rooms[B.rooms.length - 1], door: { x: O.x, y: 0.05, z: z0 + 1.6 }, counter: { x: O.x, z: cz - 1.1 },
    staff: K.staff.map((_, k) => ({ x: cx0 + (k + 0.5 + (nw - K.staff.length) / 2) * ww, z: cz + 0.95 })),
    waiting: [{ x: x0 + 3.9, z: z0 + 5.3, yaw: Math.PI / 2 }, { x: x1 - 3.9, z: z0 + 5.3, yaw: -Math.PI / 2 }] };
  const spots = [
    { kind: 'civicx', x: O.x, y: 1.1, z: z0 + 0.6, r: 1.4, room: key, label: 'Go back out to the street' },
    { kind: 'civicdesk', civic: kind, x: S.counter.x, y: 1.1, z: S.counter.z, r: 1.9, room: key, label: 'At the counter' },
    { kind: 'civicboard', civic: kind, x: x0 + 0.9, y: 1.1, z: z0 + 6.2, r: 1.6, room: key, label: 'The notice board' },
  ];
  if (kind === 'county') spots.push({ kind: 'hospital', key: 'hospital:oranje-clinic', x: x1 - 1.2, y: 1.1, z: z0 + 8.6, r: 1.6, room: key, label: 'The county clinic' });
  G.director?.spots.push(...spots);
  BUILT.set(kind, S); return S;
}

function put(n, g) { n.script = g; try { n.placeAt(g); } catch (e) { } }

export async function enterCivic(G, sp) {
  const kind = civicKindOf(sp); if (!kind) return;
  const S = build(G, kind), p = G.player.body.pos;
  await G.ui.fade(true, 380);
  try {
    leave(G, true);
    const name = sp.label || S.K.title;
    visit = G.inCivic = { S, kind, sp, name, out: { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI }, people: [] };
    S.room.name = name; S.room.sub = sp.town || sp.state || (kind === 'statehouse' ? 'The State House' : 'Esopus East');
    G.teleport(S.door.x, S.door.y, S.door.z, 0);
    S.K.staff.forEach(([title], k) => { const q = S.staff[k]; const n = G.cast.spawn({ id: 'civic:' + kind + ':staff' + k, title, role: 'public', seed: 4100 + ORDER.indexOf(kind) * 17 + k * 3, look: null, party: 'IND', x: q.x, y: 0, z: q.z });
      put(n, { type: 'spot', key: 'civic:' + kind + ':staff' + k, x: q.x, y: 0, z: q.z, yaw: Math.PI }); n.doing = 'behind the counter'; visit.people.push(n); });
    const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
    if (h >= 8.5 && h < 16.5) S.waiting.forEach((q, k) => { if (k && kind !== 'labour') return; const n = G.cast.spawn({ id: 'civic:' + kind + ':wait' + k, title: kind === 'labour' ? 'Looking for work' : 'Waiting at the counter', role: 'public', seed: 7700 + ORDER.indexOf(kind) * 11 + k, look: null, party: 'IND', x: q.x, y: 0, z: q.z });
      put(n, { type: 'spot', key: 'civic:' + kind + ':wait' + k, x: q.x, y: 0, z: q.z, yaw: q.yaw }); n.doing = 'waiting'; visit.people.push(n); });
    if (!G._civicTick) { G._civicTick = 1; (G.tickers ||= []).push(() => { if (visit && Math.hypot(G.player.body.pos.x - visit.S.O.x, G.player.body.pos.z - visit.S.O.z - D / 2) > 40) leave(G, true); }); }
  } catch (e) { console.warn('civic', e); }
  await sleep(250); await G.ui.fade(false, 500);
  G.ui.toast((visit?.name || S.K.title) + '. ' + (kind === 'labour' ? 'People wait on the benches; the jobs board is on the wall.' : 'The clerks look up from behind the counter.'), 5000);
}
export function leave(G, quiet) {
  if (!visit) return;
  for (const n of visit.people) { try { G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } }
  const o = visit.out; visit = G.inCivic = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
export async function exitCivic(G) { await G.ui.fade(true, 350); leave(G); await sleep(200); await G.ui.fade(false, 450); }
export const inCivic = () => visit;

// at the counter: the windows do what they did at the door, now in person, inside
export async function counterScene(G) {
  if (!visit) return;
  const { kind, sp } = visit;
  if (kind === 'statehouse') return import('../game/cities.js').then((m) => m.stateHouseScene(G, sp));
  return import('../game/casework.js').then((m) => m.agencyScene(G, sp));
}

// the notice board, read where it hangs
export async function boardScene(G) {
  if (!visit) return;
  const { kind, name } = visit, L = boardLines(G, kind);
  if (kind === 'labour') {
    const W2 = await import('../game/whoever.js'), { el } = await import('../util.js');
    await G.ui.sheet((doc, done) => { const b = el('div'); const draw = () => { b.replaceChildren(); W2.jobsBoard(G, b, draw); }; doc.append(el('div', { class: 'm' }, 'The Labour Exchange - the jobs board'), b, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Step back'))); draw(); });
    return;
  }
  await G.ui.say({ name: 'The notice board', role: name, line: 'Pinned up in rows, some curling at the corners: ' + L.join('; ') + '.', choices: [{ t: 'Step back' }] });
  G.ui.endTalk();
}
