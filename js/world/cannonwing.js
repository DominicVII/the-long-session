// The Cannon House Office Building, fourth floor, redone: a wide marble-and-wainscot corridor under warm
// chandeliers, two-room office suites (an outer staff reception with the clerks' desks, an inner principal's
// office with its nameplate) opening off the south side, suites and the records room off the north side, and
// two shared briefing rooms at the ends. Every suite is the same for whoever holds it: the principals are
// named at run time by the staff system.
import * as THREE from 'three';
import { G, signTexture } from './furniture.js';
import { FG } from './furnish.js';

export const CF = 13.5;                       // fourth-floor level
const D = (at, w = 1.8, h = 2.7) => ({ at, w, h });

export function buildCannonFloor(B, F = CF) {
  const P = B.phys, out = { suites: [], briefings: [], F };
  // the Cannon Building stands outside the Capitol, where the renderer draws the 'out' zone (as the lobby and the old fourth floor were)
  const zone0 = B.zone; B.zone = 'out';
  const sign = (t, x, y, z, ry, w = 0.7, h = 0.3, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(t, { w: 512, h: Math.round(512 * h / w), size: o.size || 70, bg: o.bg || '#2a1c10', fg: o.fg || '#e8cf96' }), roughness: 0.45, metalness: 0.15 }));
    m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m); return m;
  };
  const dynSign = (x, y, z, ry, w, h) => {   // a brass plate whose lettering the staff system writes
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.2 }));
    m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m);
    const paint = (lines, o = {}) => { const x = c.getContext('2d'); x.fillStyle = o.bg || '#6e5320'; x.fillRect(0, 0, c.width, c.height);
      x.strokeStyle = '#e8cf96'; x.lineWidth = 6; x.strokeRect(6, 6, c.width - 12, c.height - 12);
      x.fillStyle = o.fg || '#f6e7b8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 ' + (o.size || 64) + 'px Georgia, serif';
      const L = Array.isArray(lines) ? lines : [lines]; L.forEach((s, i) => x.fillText(String(s), c.width / 2, c.height * (i + 0.5) / L.length, c.width - 30)); tex.needsUpdate = true; };
    paint(['']);
    return { mesh: m, paint };
  };
  const chand = (x, y, z, room, s = 0.7) => { B.instance('chFrame', G.chandelierFrame, 'brass', x, y - 0.9 * s / 0.7, z, 0, s, s, s, false); B.instance('chBulbs', G.chandelierBulbs, 'lampGlow', x, y - 0.9 * s / 0.7, z, 0, s, s, s, false); B.light(x, y - 1.0, z, 0xffd6a0, 18, 12, room); };
  const sconce = (x, y, z, ry) => B.instance('sconce', G.sconce, 'brass', x, y, z, ry, 1, 1, 1, false);
  const deskSet = (x, y, z, ry, room) => {
    B.instance('desk', G.desk, 'woodDark', x, y, z, ry);
    const cx = x - Math.sin(ry) * 0.62, cz = z - Math.cos(ry) * 0.62;
    B.instance('chair', G.chair, 'leather', cx, y, cz, ry);
    P.addBox(x - 0.75, y, z - 0.45, x + 0.75, y + 0.8, z + 0.45, 'desk');
    B.box(x - 0.25, y + 0.8, z - 0.15, x + 0.2, y + 0.82, z + 0.15, 'paper', { collide: false, cast: false });
    return B.seat(cx, y + 0.46, cz, ry, room, 'desk');
  };

  // ---------------- the corridor (along the north side, where the lift is) ----------------
  const CX0 = -43.2, CX1 = 23.2, CZ0 = 142.8, CZ1 = 150.4;
  const south = [-36.9, -26.4, -17.9, -4.6, 4.6, 11.7, 19.3];
  B.roomShell(CX0, CZ0, CX1, CZ1, F, 4.0, 'marbleWall', { s: south.map((x) => D(x, x === 19.6 ? 2.0 : 1.8)), w: [D(146.6, 2.0)], e: [D(146.6, 2.0)] },
    { floor: 'marble', ceiling: 'ceiling', wainscot: 'panel', wainscotH: 1.25, cornice: 'white', trim: 'woodDark' });
  B.box(CX0 + 0.4, F + 0.002, CZ0 + 0.4, CX1 - 0.4, F + 0.008, CZ1 - 0.4, 'checker', { collide: false, cast: false });
  B.box(CX0 + 0.4, F + 0.009, 146.0, CX1 - 0.4, F + 0.016, 147.4, 'carpetRed', { collide: false, cast: false });
  // the lift, in the north wall
  B.box(-1, F, CZ0 + 0.4, 3.6, F + 3, CZ0 + 0.46, 'brass', { collide: false });
  B.spot({ kind: 'elevator', x: 1.3, y: F + 1.2, z: CZ0 + 1.4, r: 2.2, room: 'cannon4', label: 'Take the lift down to the lobby', to: 0 });
  sign(['LIFT', 'Lobby'], 1.3, F + 3.25, CZ0 + 0.47, 0, 1.0, 0.4);
  for (const x of [-36, -22, -8, 6, 18]) chand(x, F + 3.9, 146.6, 'cannon4');
  for (const x of [-40, -30, -22, -12, 9, 16]) sconce(x, F + 2.5, CZ1 - 0.46, Math.PI);
  for (const x of [-31, -12, 16]) sconce(x, F + 2.5, CZ0 + 0.46, 0);
  for (const x of [-30, 8]) { B.instance('bench', G.bench, 'woodDark', x, F, CZ0 + 0.85, 0); P.addBox(x - 1.0, F, CZ0 + 0.55, x + 1.0, F + 0.5, CZ0 + 1.15, 'bench'); }
  B.instance('cooler', FG.cooler, 'white', -42.4, F, CZ0 + 0.9); P.addCyl(-42.4, CZ0 + 0.9, 0.25, F, F + 1.4, 'cooler');
  B.room('cannon4', 'Cannon Building, fourth floor', 'The members\u2019 corridor', CX0, CZ0, CX1, CZ1, F - 0.5, F + 4.2, { pri: 2 });
  const xs = [-40, -33, -24, -15, -6, 1.3, 10, 19], cn = [];
  xs.forEach((x, i) => { const id = 'cwC' + i; B.node(id, x, F, 146.8); if (i) B.link(cn[i - 1], id); cn.push(id); });
  const nearC = (x) => cn[xs.reduce((b, v, i) => Math.abs(v - x) < Math.abs(xs[b] - x) ? i : b, 0)];

  // ---------------- suites on the south side ----------------
  const suite = (key, num, x0, x1, idx, opt = {}) => {
    const zc = CZ1, zFront = 158.0, zBack = 175.2;
    const dx = opt.dx ?? (x0 + x1) / 2, ix = opt.ix ?? dx + 1.4;
    const rooms = { outer: opt.outerKey || key + 'r', inner: opt.innerKey || key };
    B.roomShell(x0, zc, x1, zFront, F, 3.8, 'plaster', { n: [D(dx)], s: [D(ix, 1.5)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.roomShell(x0, zFront, x1, zBack, F, 3.8, 'plasterSage', { n: [D(ix, 1.5)] }, { floor: 'woodFloor', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.room(rooms.outer, 'Office ' + num, opt.outerSub || 'Cannon Building \u2014 staff reception', x0, zc, x1, zFront, F - 0.5, F + 4.0, { reverb: 0.15, surface: 'wood', pri: 3 });
    B.room(rooms.inner, 'Office ' + num, opt.innerSub || 'Cannon Building \u2014 the principal\u2019s office', x0, zFront, x1, zBack, F - 0.5, F + 4.0, { reverb: 0.15, surface: 'wood', pri: 3 });
    const zp = CZ1 - 0.47;
    sign([String(num)], dx - 1.25, F + 2.25, zp, Math.PI, 0.42, 0.22, { size: 90 });
    const plate = dynSign(dx + 1.35, F + 2.1, zp, Math.PI, 1.6, 0.44);
    // outer reception: two staff desks facing the corridor door, cabinets, a bench for callers, a coat stand
    const zr = zc + 3.9, seats = [];
    const d1 = dx - 2.9, d2 = dx + 2.9;
    seats.push(deskSet(d1, F, zr, Math.PI, rooms.outer));
    seats.push(deskSet(d2, F, zr, Math.PI, rooms.outer));
    for (let i = 0; i < 3; i++) B.instance('fcab', FG.cabinet, 'paint', x0 + 0.75, F, zc + 1.5 + i * 0.56, Math.PI / 2);
    P.addBox(x0 + 0.42, F, zc + 1.2, x0 + 1.08, F + 1.35, zc + 2.9, 'cabinets');
    B.instance('bench', G.bench, 'woodDark', x1 - 0.75, F, zc + 2.2, Math.PI / 2); P.addBox(x1 - 1.05, F, zc + 1.2, x1 - 0.45, F + 0.5, zc + 3.2, 'bench');
    B.instance('frack', FG.rack, 'brass', x1 - 0.8, F, zFront - 0.8);
    B.box(x0 + 1.4, F + 0.004, zc + 0.6, x1 - 1.4, F + 0.012, zFront - 0.6, 'carpetRed', { collide: false, cast: false });
    B.light(dx, F + 3.4, zc + 3.6, 0xffe0b8, 12, 9, rooms.outer);
    sconce(x0 + 0.46, F + 2.4, zc + 3.6, Math.PI / 2);
    // inner office
    let principal;
    if (opt.keepDesk) {   // Office 416: the old desk stays where your own desk spot expects it
      B.box(-7, F + 0.76, 160, -2, F + 0.84, 162, 'woodDark', { collide: false }); P.addBox(-7, F, 160, -2, F + 0.84, 162, 'desk');
      principal = B.seat(-4.5, F + 0.46, 163, Math.PI, rooms.inner, 'desk');
      B.instance('chair', G.chair, 'leather', -4.5, F, 163, Math.PI);
      B.instance('shelf', G.shelf, 'woodDark', 5, F, 165.4, Math.PI); B.instance('books', G.books, 'fabricBlue', 5, F, 165.4, Math.PI);
      for (const x of [-6, 0, 6]) B.box(x - 1, F + 1, 165.58, x + 1, F + 3, 165.62, 'window', { collide: false, cast: false });
      B.spot({ kind: 'pantry', x: 6.5, y: F + 1, z: 164, r: 2, room: rooms.inner, label: 'The pantry shelf' });
      B.light(-1, F + 3.3, 159, 0xffe0b8, 16, 10, rooms.inner);
      B.box(-8.6, F + 0.004, 157.2 + 1.4, -0.6, F + 0.014, 164.8, 'carpetRed', { collide: false, cast: false });
      for (const x of [-5.6, -3.4]) B.instance('chair', G.chair, 'leather', x, F, 158.7, 0);
      B.instance('sofa', G.sofa, 'leather', -10.35, F, 162.4, Math.PI / 2); P.addBox(-10.9, F, 161.3, -9.9, F + 0.6, 163.5, 'sofa');
      for (let i = 0; i < 3; i++) B.instance('fcab', FG.cabinet, 'paint', 8.55, F, 159.6 + i * 0.55, -Math.PI / 2);
      P.addBox(8.2, F, 159.3, 8.9, F + 1.35, 161.2, 'cabinets');
      B.instance('desk', G.desk, 'woodDark', 4.6, F, 159.4, Math.PI); B.instance('chair', G.chair, 'leather', 4.6, F, 160.02, Math.PI); P.addCyl(4.6, 159.4, 0.5, F, F + 0.8, 'desk');
      B.instance('shelf', G.shelf, 'woodDark', 1.2, F, 165.4, Math.PI); B.instance('books', G.books, 'fabricRed', 1.2, F, 165.4, Math.PI); P.addBox(0.3, F, 165.0, 2.1, F + 2.3, 165.8, 'shelf');
    } else {
      const zd = zBack - 3.0, px = dx - 0.6;
      principal = deskSet(px, F, zd, 0, rooms.inner);
      for (const ox of [-1.3, 1.3]) B.instance('chair', G.chair, 'leather', px + ox, F, zd - 2.0, Math.PI);
      const sz = zBack - 3.6;
      B.instance('shelf', G.shelf, 'woodDark', x0 + 0.85, F, sz, Math.PI / 2); B.instance('books', G.books, idx % 2 ? 'fabricRed' : 'fabricBlue', x0 + 0.85, F, sz, Math.PI / 2);
      P.addBox(x0 + 0.45, F, sz - 0.9, x0 + 1.25, F + 2.3, sz + 0.9, 'shelf');
      const soz = zFront + 2.6;
      B.instance('sofa', G.sofa, 'leather', x1 - 0.95, F, soz, -Math.PI / 2); P.addBox(x1 - 1.45, F, soz - 1.0, x1 - 0.45, F + 0.8, soz + 1.0, 'sofa');
      for (const x of [dx - 3.2, dx + 2.0]) B.box(x - 0.9, F + 1.0, zBack - 0.44, x + 0.9, F + 3.0, zBack - 0.41, 'window', { collide: false, cast: false });
      B.box(dx - 3.8, F + 0.004, zd - 4.2, dx + 2.8, F + 0.012, zFront + 1.0, 'carpetBlue', { collide: false, cast: false });
      B.instance('lampBase', FG.lampBase, 'brass', px + 1.0, F + 0.8, zd, 0, 1, 1, 1, false); B.instance('lampShade', FG.lampShade, 'lampGlow', px + 1.0, F + 0.8, zd, 0, 1, 1, 1, false);
      chand(dx, F + 3.7, zBack - 6.0, rooms.inner, 0.6);
    }
    const innerPlate = dynSign(ix + 1.3, F + 2.1, zFront - 0.47, Math.PI, 1.4, 0.38);
    const a = 'cw' + key + 'a', b = 'cw' + key + 'b', c = 'cw' + key + 'c', d = 'cw' + key + 'd';
    B.node(a, dx, F, zc + 2.2); B.node(b, dx, F, zFront - 1.3);
    B.node(c, ix, F, zFront + 1.5); B.node(d, opt.keepDesk ? -1 : dx, F, opt.keepDesk ? 157.6 + 1.2 : zBack - 5.4);
    B.link(nearC(dx), a, b); B.link(b, c, d);
    const S = { key, num, idx, x0, x1, rooms, door: { x: dx, z: zc }, seats, principal, yours: !!opt.keepDesk,
      reception: { x: dx, y: F, z: zc + 2.2 },
      clerkStand: [{ x: d1, y: F, z: zr - 1.0 }, { x: d2, y: F, z: zr - 1.0 }],
      innerSpot: { x: opt.keepDesk ? -1 : dx, y: F, z: opt.keepDesk ? 158.8 : zBack - 5.4 },
      principalStand: { x: opt.keepDesk ? -4.5 : dx - 0.6, y: F, z: opt.keepDesk ? 159.4 : zBack - 4.1 },
      plate, innerPlate, principalName: null };
    out.suites.push(S); return S;
  };
  [[-30.6, -22.2, 410], [-22.2, -15.0, 412], [-15.0, 1.2, 416], [1.2, 8.0, 414], [8.0, 15.4, 418]].forEach(() => {});
  suite('cs410', 410, -30.6, -22.2, 0);
  suite('cs412', 412, -22.2, -13.6, 1);
  suite('office', 416, -13.6, 1.2, 2, { dx: -4.6, ix: -2, outerKey: 'officeR', innerKey: 'office', keepDesk: true, outerSub: 'Cannon Building \u2014 your staff reception', innerSub: 'Cannon Building \u2014 your old suite' });
  suite('cs414', 414, 1.2, 8.0, 3);
  suite('cs418', 418, 8.0, 15.4, 4);

  // ---------------- briefing rooms at both ends of the south row ----------------
  const briefing = (key, name, x0, x1) => {
    const dx = (x0 + x1) / 2, zc = CZ1, zBack = 175.2;
    B.roomShell(x0, zc, x1, zBack, F, 3.8, 'plasterBlue', { n: [D(dx, 2.0)] }, { floor: 'carpetBlue', ceiling: 'ceiling', wainscot: 'panel', cornice: 'white', trim: 'woodDark' });
    B.room(key, name, 'Cannon Building \u2014 shared briefing room', x0, zc, x1, zBack, F - 0.5, F + 4.0, { reverb: 0.25, surface: 'carpet', pri: 3 });
    sign([name.toUpperCase()], dx, F + 3.05, zc - 0.47, Math.PI, 2.0, 0.36, { size: 64 });
    const tz = 164.0;
    B.instance('table', G.table, 'woodDark', dx, F, tz, 0, 1.2, 1, 2.6); P.addBox(dx - 0.8, F, tz - 1.9, dx + 0.8, F + 0.8, tz + 1.9, 'table');
    const seats = [];
    for (const oz of [-1.3, 0, 1.3]) for (const sx of [-1.35, 1.35]) { if (dx + sx < x0 + 0.8 || dx + sx > x1 - 0.8) continue; B.instance('chair', G.chair, 'leather', dx + sx, F, tz + oz, sx < 0 ? Math.PI / 2 : -Math.PI / 2); seats.push(B.seat(dx + sx, F + 0.46, tz + oz, sx < 0 ? Math.PI / 2 : -Math.PI / 2, key, 'chair')); }
    B.instance('chair', G.chair, 'leather', dx, F, tz + 2.5, Math.PI); seats.push(B.seat(dx, F + 0.46, tz + 2.5, Math.PI, key, 'chair'));
    B.box(dx - 1.6, F + 1.0, zBack - 0.46, dx + 1.6, F + 2.6, zBack - 0.42, 'black', { collide: false, cast: false });
    for (const x of [dx - 2.6, dx + 2.6]) B.box(x - 0.8, F + 1.0, zBack - 0.44, x + 0.8, F + 3.0, zBack - 0.41, 'window', { collide: false, cast: false });
    B.instance('shelf', G.shelf, 'woodDark', x0 + 0.85, F, 156.0, Math.PI / 2); B.instance('books', G.books, 'fabricBlue', x0 + 0.85, F, 156.0, Math.PI / 2);
    chand(dx, F + 3.7, tz, key, 0.6);
    const p = key + 'a', q = key + 'b';
    B.node(p, dx, F, zc + 2.2); B.node(q, dx, F, tz - 3.0); B.link(nearC(dx), p, q);
    out.briefings.push({ key, name, seats, stand: { x: dx, y: F, z: tz - 3.0 }, door: { x: dx, z: zc } });
  };
  briefing('cbriefW', 'Briefing Room A', CX0, -30.6);
  briefing('cbriefE', 'Briefing Room B', 15.4, CX1);
  out.records = null;
  B.zone = zone0;
  return out;
}
