// Cinema Rex, walked into. The door on the street takes you inside: a welcoming lobby with the ticket booth (buy a
// ticket), the concession stand (popcorn, drinks, sweets; a named attendant), then through the curtained doors into a
// tiered auditorium with rows of seats, a projection booth at the back throwing its beam to the giant screen.
// The picture runs to a real daily schedule (matinee, afternoon feature, early evening, evening show), drawn live on the
// screen the way the television draws its broadcast, with projector whirr, a procedural score and subtitles; real named
// citizens (G.seed.npcs) come to the showings and sit watching with you.
import * as THREE from 'three';
import { Builder } from './kit.js';
import { G as F } from './furniture.js';
import { rng, bus, el } from '../util.js';

const O = { x: -4000, z: 6000 };
const W = 22, H = 9.0;
const X0 = O.x - W / 2, X1 = O.x + W / 2;
const Z0 = O.z, ZD = O.z + 11, Z1 = O.z + 36;          // lobby Z0..ZD, auditorium ZD..Z1
const ROOM = 'cinemarex';
const SHOWS = [
  { at: 11 * 60, slot: 'Late-morning matinee' },
  { at: 14 * 60, slot: 'Afternoon feature' },
  { at: 17 * 60 + 30, slot: 'Early-evening show' },
  { at: 20 * 60 + 30, slot: 'Evening drama' },
];
const SHOW_LEN = 95;
const TICKET = 2;
const CONCESSIONS = [
  ['A bag of buttered popcorn', 1.2], ['A box of salted popcorn', 1.5], ['A bottle of ginger beer', 0.8], ['A cup of lemonade', 0.7],
  ['A bar of chocolate', 0.6], ['A paper cone of sugared almonds', 0.9],
];

let S = null, visit = null, hud = null, audio = null;
const minuteNow = (G) => ((G.clock.minute % 1440) + 1440) % 1440;
const hhmm = (m) => { const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60); return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const money = (v) => '\u0192' + (+v).toFixed(2).replace(/\.00$/, '');
const nationOf = (G) => G.career?.s?.nation?.name || G.seed?.nation?.name || 'the Republic';
const seedOf = (t) => 1000 + [...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 890000, 7);

// ---------------------------------------------------------------- the building
function tierY(z) { // floor height in the auditorium: flat at the front by the screen, stepping up toward the back
  const front = Z1 - 8.0, back = ZD + 3.2;
  if (z >= front) return 0;
  if (z <= back) return 2.4;
  return 2.4 * (front - z) / (front - back);
}
function build(G) {
  if (S) return S;
  const M = G.M, B = new Builder(G.phys, M);
  // shell
  B.box(X0 - 0.4, -0.4, Z0 - 0.4, X1 + 0.4, 0, Z1 + 0.4, 'carpetRed', { tag: 'floor', cast: false });
  B.box(X0 - 0.4, H, Z0 - 0.4, X1 + 0.4, H + 0.4, Z1 + 0.4, 'ceiling', { cast: false });
  B.box(X0 - 0.4, 0, Z1, X1 + 0.4, H, Z1 + 0.4, 'velvetRed', { tag: 'wall' });
  B.box(X0 - 0.4, 0, Z0 - 0.4, X0, H, Z1, 'damaskRed', { tag: 'wall' });
  B.box(X1, 0, Z0 - 0.4, X1 + 0.4, H, Z1, 'damaskRed', { tag: 'wall' });
  // street doors (front wall) with a glazed pair in the middle
  B.wallX(X0 - 0.4, X1 + 0.4, Z0 - 0.2, 0, H, 0.4, 'damaskRed', [{ at: O.x, w: 2.6, h: 3.2 }]);
  B.box(O.x - 1.3, 0, Z0 - 0.36, O.x + 1.3, 3.2, Z0 - 0.3, 'woodDark', { collide: false, cast: false });
  B.box(O.x - 1.15, 0.2, Z0 - 0.29, O.x - 0.05, 3.0, Z0 - 0.27, 'brass', { collide: false, cast: false });
  B.box(O.x + 0.05, 0.2, Z0 - 0.29, O.x + 1.15, 3.0, Z0 - 0.27, 'brass', { collide: false, cast: false });
  for (const [a, b, c, d] of [[X0, Z0, X0 + 0.08, ZD], [X1 - 0.08, Z0, X1, ZD]]) B.box(a, 0, b, c, 1.2, d, 'woodPanel', { collide: false, cast: false });
  // lobby pendants
  for (const [x, z] of [[O.x - 4, Z0 + 3.5], [O.x + 4, Z0 + 3.5], [O.x, Z0 + 7.5]]) { B.box(x - 0.02, 4.2, z - 0.02, x + 0.02, H, z + 0.02, 'brass', { collide: false }); B.instance('rex:lamp', () => new THREE.SphereGeometry(0.32, 12, 8), 'lampGlow', x, 4.0, z, 0, 1, 0.8, 1, false); }
  B.light(O.x - 4, 4.0, Z0 + 3.5, 0xffd9a0, 26, 14); B.light(O.x + 4, 4.0, Z0 + 3.5, 0xffd9a0, 26, 14); B.light(O.x, 4.0, Z0 + 7.5, 0xffd9a0, 26, 14);

  // ticket booth: a brass-trimmed kiosk in the middle of the lobby, seller inside
  const tb = { x: O.x, z: Z0 + 5.2 };
  // hollow: a counter across the front under the window, solid sides and back, open floor inside for the seller
  B.box(tb.x - 1.3, 0, tb.z - 1.1, tb.x + 1.3, 1.1, tb.z - 0.55, 'walnut', { tag: 'wall' });
  B.box(tb.x - 1.3, 0, tb.z - 0.55, tb.x - 1.15, 1.1, tb.z + 1.1, 'walnut', { tag: 'wall' }); B.box(tb.x + 1.15, 0, tb.z - 0.55, tb.x + 1.3, 1.1, tb.z + 1.1, 'walnut', { tag: 'wall' });
  B.box(tb.x - 1.3, 0, tb.z + 0.95, tb.x + 1.3, 1.1, tb.z + 1.1, 'walnut', { tag: 'wall' });
  B.box(tb.x - 1.15, 0, tb.z - 0.55, tb.x + 1.15, 0.02, tb.z + 0.95, 'woodFloor', { collide: false, cast: false });
  B.box(tb.x - 1.1, 0.86, tb.z - 0.55, tb.x + 1.1, 0.92, tb.z - 0.2, 'woodDark', { collide: false, cast: false });   // a shelf inside under the window
  B.box(tb.x - 1.4, 1.1, tb.z - 1.2, tb.x + 1.4, 1.2, tb.z - 0.5, 'marbleWall', { collide: false, cast: false });   // the counter top only across the front, so the seller stands in the open inside
  for (const [x, z] of [[tb.x - 1.25, tb.z - 1.05], [tb.x + 1.25, tb.z - 1.05], [tb.x - 1.25, tb.z + 1.05], [tb.x + 1.25, tb.z + 1.05]]) B.box(x - 0.05, 1.2, z - 0.05, x + 0.05, 3.0, z + 0.05, 'brass', { collide: false });
  B.box(tb.x - 1.2, 1.25, tb.z - 1.02, tb.x + 1.2, 2.3, tb.z - 0.99, 'glass', { collide: false, cast: false });
  B.box(tb.x - 1.45, 3.0, tb.z - 1.25, tb.x + 1.45, 3.35, tb.z + 1.25, 'velvetRed', { collide: false });
  B.box(tb.x - 1.5, 3.35, tb.z - 1.3, tb.x + 1.5, 3.45, tb.z + 1.3, 'giltSoft', { collide: false, cast: false });
  B.light(tb.x, 2.8, tb.z, 0xffe2b0, 10, 6);

  // concession stand along the right wall
  const cs = { x: X1 - 1.6, z: Z0 + 6.2 };
  B.box(X1 - 2.6, 0, cs.z - 3.4, X1 - 1.3, 1.1, cs.z + 3.4, 'walnut', { tag: 'wall' });
  B.box(X1 - 2.7, 1.1, cs.z - 3.5, X1 - 1.2, 1.18, cs.z + 3.5, 'marbleWall', { collide: false, cast: false });
  B.box(X1 - 0.5, 1.18, cs.z - 3.4, X1 - 0.05, 3.0, cs.z + 3.4, 'woodPanel', { collide: false, cast: false });
  // popcorn machine (glass case, red roof), drink cups, sweet jars, popcorn boxes
  B.box(X1 - 2.4, 1.18, cs.z - 3.0, X1 - 1.6, 2.2, cs.z - 2.0, 'glass', { collide: false, cast: false });
  B.box(X1 - 2.45, 2.2, cs.z - 3.05, X1 - 1.55, 2.45, cs.z - 1.95, 'velvetRed', { collide: false, cast: false });
  B.instance('rex:pop', () => new THREE.SphereGeometry(0.3, 10, 6), 'bloomGold', X1 - 2.0, 1.35, cs.z - 2.5, 0, 1, 0.6, 1, false);
  for (let i = 0; i < 5; i++) B.instance('rex:cup', () => new THREE.CylinderGeometry(0.07, 0.05, 0.24, 10).translate(0, 0.12, 0), i % 2 ? 'bloomRed' : 'white', X1 - 2.1, 1.18, cs.z - 1.2 + i * 0.35, 0, 1, 1, 1, false);
  for (let i = 0; i < 4; i++) B.instance('rex:jar', () => new THREE.CylinderGeometry(0.12, 0.12, 0.4, 10).translate(0, 0.2, 0), 'glass', X1 - 2.0, 1.18, cs.z + 0.9 + i * 0.55, 0, 1, 1, 1, false);
  for (let i = 0; i < 3; i++) B.box(X1 - 2.45, 1.18 + i * 0.27, cs.z + 2.6, X1 - 2.05, 1.45 + i * 0.27, cs.z + 3.1, i % 2 ? 'bloomRed' : 'white', { collide: false, cast: false });
  B.light(cs.x - 0.5, 3.2, cs.z, 0xffd9a0, 14, 8);

  // poster cases on the left wall
  for (let i = 0; i < 3; i++) { const z = Z0 + 3 + i * 2.6; B.box(X0, 0.9, z - 0.75, X0 + 0.08, 3.1, z + 0.75, 'giltSoft', { collide: false, cast: false }); }

  // the wall between lobby and auditorium, with two curtained doorways
  B.wallX(X0, X1, ZD, 0, H, 0.4, 'damaskRed', [{ at: O.x - 5.5, w: 2.2, h: 3.0 }, { at: O.x + 5.5, w: 2.2, h: 3.0 }]);
  for (const dx of [O.x - 5.5, O.x + 5.5]) { B.box(dx - 1.2, 0, ZD - 0.28, dx - 0.75, 3.1, ZD - 0.2, 'velvetRed', { collide: false, cast: false }); B.box(dx + 0.75, 0, ZD - 0.28, dx + 1.2, 3.1, ZD - 0.2, 'velvetRed', { collide: false, cast: false }); B.box(dx - 1.3, 3.0, ZD - 0.3, dx + 1.3, 3.35, ZD - 0.2, 'giltSoft', { collide: false, cast: false }); }

  // auditorium: raked floor, flat at the back (top) landing and flat in front of the screen
  const segs = 60, za = ZD + 0.2;
  for (let i = 0; i < segs; i++) { const a = za + (Z1 - za) * i / segs, b = za + (Z1 - za) * (i + 1) / segs; const y = tierY(b); if (y > 0.001) B.box(X0, 0, a, X1, y, b + 0.001, 'carpetRed', { tag: 'floor', cast: false }); }
  for (let z = ZD + 4; z < Z1 - 3; z += 4.5) for (const x of [X0 + 0.1, X1 - 0.1]) B.instance('rex:sconce', () => new THREE.SphereGeometry(0.13, 8, 6), 'lampGlow', x + (x < O.x ? 0.08 : -0.08), tierY(z) + 2.6, z, 0, 1, 1.3, 1, false);
  B.light(O.x, 7.5, ZD + 10, 0x8a6a4a, 10, 22); B.light(O.x, 6.5, Z1 - 8, 0x9a7a55, 10, 20);

  // seats: rows stepping up toward the back, two blocks either side of the centre aisle
  const seats = [];
  const rows = 8, pitch = 1.0, rowGap = 1.3, backRow = ZD + 4.4;
  for (let r = 0; r < rows; r++) {
    const z = backRow + r * rowGap;            // r = 0 is the back (top) row
    const y = tierY(z);
    for (const side of [-1, 1]) for (let k = 0; k < 8; k++) {
      const x = O.x + side * (1.3 + k * pitch);
      B.instance('chair', F.chair, 'velvetRed', x, y, z, 0);
      seats.push({ x, y: y + 0.46, z, yaw: 0, room: ROOM, kind: 'cinema', id: 'rex:' + r + ':' + side + ':' + k, taken: null, auto: true, row: rows - r });
    }
  }

  // the giant screen and its curtains, on the far wall
  const scr = { w: 15.2 }; scr.h = 15.2 * 9 / 16; scr.y = 1.5 + scr.h / 2 + 0.3; scr.z = Z1 - 0.06;
  { const fx0 = O.x - scr.w / 2 - 0.35, fx1 = O.x + scr.w / 2 + 0.35, fy0 = scr.y - scr.h / 2 - 0.35, fy1 = scr.y + scr.h / 2 + 0.35;
    B.box(fx0, fy1 - 0.35, Z1 - 0.14, fx1, fy1, Z1 - 0.08, 'giltSoft', { collide: false, cast: false }); B.box(fx0, fy0, Z1 - 0.14, fx1, fy0 + 0.35, Z1 - 0.08, 'giltSoft', { collide: false, cast: false });
    B.box(fx0, fy0, Z1 - 0.14, fx0 + 0.35, fy1, Z1 - 0.08, 'giltSoft', { collide: false, cast: false }); B.box(fx1 - 0.35, fy0, Z1 - 0.14, fx1, fy1, Z1 - 0.08, 'giltSoft', { collide: false, cast: false }); }
  for (const s of [-1, 1]) { const x = O.x + s * (scr.w / 2 + 1.5); B.box(x - 1.1, 0.3, Z1 - 0.6, x + 1.1, H - 0.3, Z1 - 0.2, 'velvetRed', { collide: false, cast: false }); }
  B.box(O.x - scr.w / 2 - 2.6, H - 1.1, Z1 - 0.65, O.x + scr.w / 2 + 2.6, H - 0.3, Z1 - 0.2, 'velvetRed', { collide: false, cast: false });
  B.box(O.x - scr.w / 2 - 1.5, 0, Z1 - 2.4, O.x + scr.w / 2 + 1.5, 1.1, Z1 - 0.1, 'woodDark', { tag: 'wall' });   // the stage

  // projection booth at the back, high on the dividing wall, with its window
  const pb = { x: O.x, y: 6.3, z: ZD + 0.22 };
  B.box(pb.x - 2.2, pb.y - 1.3, ZD + 0.2, pb.x + 2.2, pb.y + 1.3, ZD + 0.28, 'ebony', { collide: false, cast: false });
  B.box(pb.x - 0.45, pb.y - 0.3, ZD + 0.28, pb.x + 0.45, pb.y + 0.3, ZD + 0.3, 'lampGlow', { collide: false, cast: false });

  B.room(ROOM, 'Cinema Rex', 'Kings Bend Pictures', X0 - 0.4, Z0 - 0.4, X1 + 0.4, Z1 + 0.4, -1, H + 0.5, { indoor: true, reverb: 0.45, surface: 'carpet', pri: 3 });
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes);
  G.B.rooms.push(...B.rooms);
  G.lights?.anchors.push(...B.lights);
  (G.B.autoSeats ||= []).push(...seats);

  // the screen itself: a live canvas
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scr.w, scr.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(O.x, scr.y, scr.z); screen.rotation.y = Math.PI; screen.userData.zone = 'out'; G.scene.add(screen);

  // the projector and its beam
  const proj = new THREE.Group();
  proj.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.9), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5, metalness: 0.6 })));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.8 }));
  lens.position.z = 0.55; proj.add(lens); proj.position.set(pb.x, pb.y, pb.z + 0.6); G.scene.add(proj);
  const from = new THREE.Vector3(pb.x, pb.y, pb.z + 0.9), to = new THREE.Vector3(O.x, scr.y, scr.z - 0.05);
  const len = from.distanceTo(to);
  const beamGeo = new THREE.CylinderGeometry(scr.h * 0.55, 0.08, len, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, len / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.copy(from); beam.lookAt(to); beam.renderOrder = 5; G.scene.add(beam);

  G.director?.spots.push(
    { kind: 'rexticket', x: O.x, y: 1.2, z: tb.z - 2.0, r: 1.7, room: ROOM, label: 'The ticket booth' },
    { kind: 'rexsnack', x: cs.x - 1.8, y: 1.2, z: cs.z, r: 1.7, room: ROOM, label: 'The concession stand' },
    { kind: 'rexx', x: O.x, y: 1.1, z: Z0 + 0.6, r: 1.5, room: ROOM, label: 'Go back out to the street' },
  );

  S = { cv, cx: cv.getContext('2d'), tex, screen, beam, proj, seats, staff: [], patrons: [], showKey: null, lastDraw: 0, door: { x: O.x, y: 0.05, z: Z0 + 1.6 }, posters: [], scr };
  for (let i = 0; i < 3; i++) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 384; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    m.position.set(X0 + 0.1, 2.0, Z0 + 3 + i * 2.6); m.rotation.y = Math.PI / 2; m.userData.zone = 'out'; G.scene.add(m); S.posters.push({ c, t, key: null });
  }
  // a "TICKETS" board over the booth and a "CONFECTIONS" board over the stand
  const board = (text, x, y, z, ry, w = 2.2) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#2a0c10'; q.fillRect(0, 0, 512, 128); q.strokeStyle = '#d8b46a'; q.lineWidth = 8; q.strokeRect(6, 6, 500, 116); q.fillStyle = '#f2d28a'; q.textAlign = 'center'; q.font = '700 64px Georgia, serif'; q.fillText(text, 256, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; G.scene.add(m); };
  board('TICKETS', tb.x, 3.85, tb.z - 1.31, Math.PI);
  board('CONFECTIONS', X1 - 3.3, 3.35, cs.z, -Math.PI / 2, 3.6);
  board('CONFECTIONS', X1 - 3.3, 3.35, cs.z, Math.PI / 2, 3.6);
  for (const dz of [-1.4, 1.4]) B.box(X1 - 3.32, 3.8, cs.z + dz - 0.015, X1 - 3.28, H, cs.z + dz + 0.015, 'brass', { collide: false, cast: false });
  buildMarquee(G);
  return S;
}

// ---------------------------------------------------------------- films, schedule
async function filmsOf(G) { const C = await import('../game/cinema.js'); return { F: C.filmsOf(G), C }; }
function scheduleAt(G, m = minuteNow(G)) {
  let cur = null, next = null;
  for (const s of SHOWS) { if (m >= s.at && m < s.at + SHOW_LEN) cur = s; else if (m < s.at && !next) next = s; }
  return { cur, next, m };
}
function filmFor(FL, s) { if (!FL.length) return null; const i = SHOWS.indexOf(s); return i === 3 && FL[1] ? FL[1] : FL[0]; }
function reelOf(f, studio) {
  const reel = [{ c: `${studio} presents` }, { c: f.t }, { c: `Directed by ${f.dir}${f.cast?.length ? '. With ' + f.cast.join(', ') : ''}.` }];
  (f.shots || []).forEach((sh, i) => { reel.push({ s: sh, d: 7 }); if (f.cards?.[i]) reel.push({ c: f.cards[i] }); });
  reel.push({ c: 'THE END' });
  return reel;
}
const durOf = (x) => (x.s ? x.d : Math.max(3.2, (x.c || '').length * 0.07));

// where in the day's programme we are: the showing, its film, the reel item and the seconds into it
async function programme(G) {
  const { F: FL, C } = await filmsOf(G);
  const { cur, next, m } = scheduleAt(G);
  const base = { cur, next, m, F: FL, C };
  if (!cur) return base;
  const f = filmFor(FL, cur); if (!f) return base;
  const reel = reelOf(f, C.STUDIO_NAME), total = reel.reduce((a, x) => a + durOf(x), 0);
  let t = ((m - cur.at) * 60) % total;   // game minutes -> seconds; the reel loops through the showing
  let i = 0; while (i < reel.length - 1 && t > durOf(reel[i])) { t -= durOf(reel[i]); i++; }
  return { ...base, f, reel, i, t, total };
}

function wrapText(c, text, x, y, w, lh, max = 3) { const words = String(text).split(' '); let ln = '', n = 0; for (const wd of words) { const tt = ln ? ln + ' ' + wd : wd; if (c.measureText(tt).width > w && ln) { c.fillText(ln, x, y + n * lh); ln = wd; if (++n >= max) { ln = ''; break; } } else ln = tt; } if (ln) c.fillText(ln, x, y + n * lh); }
function drawScreen(G, P, now) {
  const c = S.cx, Wd = S.cv.width, Ht = S.cv.height, r = rng('rex:' + Math.floor(now / 70));
  if (P.cur && P.f) {
    const x = P.reel[P.i], anim = P.t + (now % 100000) / 1000 % 7;
    if (x.s) P.C.paintScene(c, x.s, anim, r); else P.C.paintCard(c, x.c, r);
    const sub = x.c && !/presents|THE END/.test(x.c) && x.c !== P.f.t ? x.c : x.s ? P.f.p : '';
    if (sub) { c.font = '600 30px Georgia, serif'; c.textAlign = 'center'; const w = Math.min(Wd - 60, c.measureText(sub).width + 40); c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(Wd / 2 - w / 2, Ht - 72, w, 48); c.fillStyle = '#fff6dc'; c.fillText(sub, Wd / 2, Ht - 39, Wd - 80); }
    c.fillStyle = 'rgba(255,240,210,.75)'; c.font = '600 18px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(`${P.cur.slot.toUpperCase()}  \u00b7  \u201c${P.f.t}\u201d`, 22, 34);
  } else {
    const g = c.createLinearGradient(0, 0, 0, Ht); g.addColorStop(0, '#3a0d12'); g.addColorStop(1, '#120406'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
    c.textAlign = 'center'; c.fillStyle = '#f2d28a'; c.font = '700 84px Georgia, serif'; c.fillText('CINEMA REX', Wd / 2, 130);
    c.font = 'italic 30px Georgia, serif'; c.fillStyle = '#e8dcc0'; c.fillText(`${P.C.STUDIO_NAME} \u00b7 ${nationOf(G)}`, Wd / 2, 176);
    c.font = '600 32px Georgia, serif'; c.fillStyle = '#fff6dc'; c.fillText(P.next ? `NEXT SHOWING \u00b7 ${P.next.slot.toUpperCase()} \u00b7 ${hhmm(P.next.at)}` : 'THE LAST SHOW HAS GONE IN \u00b7 THE MATINEE IS AT 11 AM TOMORROW', Wd / 2, 250);
    c.font = '28px Georgia, serif';
    SHOWS.forEach((s, i) => { const f = filmFor(P.F, s); c.fillStyle = s === P.next ? '#f2d28a' : 'rgba(232,220,192,.8)'; c.fillText(`${hhmm(s.at)}   ${s.slot}   ${f ? '\u201c' + f.t + '\u201d' : ''}`, Wd / 2, 320 + i * 46); });
  }
  S.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- the exterior marquee
function buildMarquee(G) {
  const sp = G.director?.spots?.find((s) => s.key === 'cinema:rex'); if (!sp) return;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  // which way the street lies from the facade: the spot is 2.2 m out from the door; look for the building behind it
  let nx = 0, nz = 1, best = 1e9;
  const cols = G.phys?.cols || [];
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let d = 0.8; d < 4; d += 0.2) { const px = sp.x - dx * d, pz = sp.z - dz * d;
    if (cols.some?.((b) => px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1 && b.y1 > 3 && (b.y0 ?? 0) < 3)) { if (d < best) { best = d; nx = dx; nz = dz; } break; } }
  // Hung under the entrance canopy, just in front of its outer lip (the canopy reaches 3.2 m out from the facade, the
  // street spot stands 2.2 m out), below the canopy and well under the building's own CINEMA REX sign, clear of the trees.
  const grp = new THREE.Group(), out = 1.25, yc = 2.72, w = 7.2, h = 1.8;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(nz !== 0 ? w + 0.16 : 0.1, h + 0.16, nz !== 0 ? 0.1 : w + 0.16), new THREE.MeshStandardMaterial({ color: 0x6e1418, roughness: 0.6 }));
  frame.position.set(sp.x + nx * (out - 0.06), yc, sp.z + nz * (out - 0.06)); grp.add(frame);
  for (const side of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(sp.x + nx * (out + side * 0.01), yc, sp.z + nz * (out + side * 0.01)); m.rotation.y = Math.atan2(nx * side, nz * side); grp.add(m); }
  for (const dx of [-w / 2 + 0.4, w / 2 - 0.4]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.6 }));
    rod.position.set(sp.x + nx * (out - 0.06) + (nz !== 0 ? dx : 0), yc + h / 2 + 0.6, sp.z + nz * (out - 0.06) + (nx !== 0 ? dx : 0)); grp.add(rod); }
  grp.traverse((o) => { o.userData.zone = 'out'; });
  G.scene.add(grp);
  S.marquee = { c, t, key: null, nx, nz, sp, found: best < 1e9 };
}
function paintMarquee(G, P) {
  const Mq = S.marquee; if (!Mq) return;
  const key = (P.cur?.at ?? 'x') + ':' + (P.next?.at ?? 'y') + ':' + (P.F[0]?.t || ''); if (Mq.key === key) return; Mq.key = key;
  const c = Mq.c.getContext('2d'), Wd = 1024, Ht = 256;
  c.fillStyle = '#fbf5e2'; c.fillRect(0, 0, Wd, Ht); c.strokeStyle = '#b3262e'; c.lineWidth = 12; c.strokeRect(6, 6, Wd - 12, Ht - 12);
  c.textAlign = 'center';
  const f = P.F[0]; c.fillStyle = '#a3161f'; c.font = '700 62px Georgia, serif'; c.fillText(f ? `NOW SHOWING “${f.t.toUpperCase()}”` : 'NOW SHOWING', Wd / 2, 76, Wd - 60);
  c.fillStyle = '#141414'; c.font = '700 52px Georgia, serif';
  c.fillText(SHOWS.map((s) => hhmm(s.at).replace(':00', '').replace(' ', '')).join('  ·  '), Wd / 2, 146);
  c.font = 'italic 38px Georgia, serif'; c.fillStyle = P.cur ? '#a3161f' : '#444';
  c.fillText(P.cur ? `${P.cur.slot} is on now  ·  tickets ${money(TICKET)}` : P.next ? `Next: ${P.next.slot} at ${hhmm(P.next.at)}  ·  tickets ${money(TICKET)}` : "Tomorrow's matinee at 11 AM", Wd / 2, 212, Wd - 60);
  Mq.t.needsUpdate = true;
}
function paintPosters(G, FL) {
  S.posters.forEach((p, i) => { const f = FL[i]; const key = f?.t || '-'; if (p.key === key) return; p.key = key; const c = p.c.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, ['#5a1a22', '#1d2f4a', '#3d3a1a'][i]); g.addColorStop(1, '#0c0806'); c.fillStyle = g; c.fillRect(0, 0, 256, 384);
    c.strokeStyle = '#d8b46a'; c.lineWidth = 6; c.strokeRect(8, 8, 240, 368); c.textAlign = 'center'; c.fillStyle = '#e8cf96'; c.font = '600 18px Georgia, serif'; c.fillText('KINGS BEND PICTURES', 128, 44);
    c.fillStyle = '#f6ecd2'; c.font = '700 30px Georgia, serif'; wrapText(c, f?.t || 'Coming soon', 128, 170, 200, 36, 4);
    c.fillStyle = '#e8cf96'; c.font = 'italic 20px Georgia, serif'; c.fillText(f?.g || '', 128, 300); c.font = '16px Georgia, serif'; if (f) wrapText(c, 'Directed by ' + f.dir, 128, 340, 210, 20, 2); p.t.needsUpdate = true; });
}

// ---------------------------------------------------------------- people: real named citizens
function citizens(G) {
  const L = (G.seed?.npcs || []).filter((c) => c && c.name && !/^(a|an|the)\b/i.test(c.name));
  if (L.length) return L;
  return (G.cast?.list || []).filter((n) => n.name && !/^(a|an|the)\b/i.test(n.name)).map((n) => ({ name: n.name, title: n.title }));
}
function pickCitizens(G, n, salt) {
  const L = citizens(G), r = rng('rexpeople:' + salt), out = [], used = new Set([G.seed?.you?.name]);
  let guard = 0; while (out.length < n && L.length && guard++ < 800) { const c = L[Math.floor(r() * L.length)]; if (used.has(c.name)) continue; used.add(c.name); out.push(c); }
  return out;
}
function spawnPerson(G, c, id, x, y, z, title) {
  const n = G.cast.spawn({ id, name: c.name, title: title || c.title || 'A citizen', role: 'public', seed: seedOf(id + ':' + c.name), look: null, party: 'IND', x, y, z });
  n.name = c.name; if (n.p) n.p.name = c.name;
  return n;
}
function seatStaff(G) {
  if (S.staff.length) return;
  const [a, b] = pickCitizens(G, 2, 'staff');
  if (a) { const n = spawnPerson(G, a, 'rex:seller', O.x, 0, Z0 + 5.45, 'Ticket seller, Cinema Rex'); const g = { type: 'spot', key: 'rex:seller', x: O.x, y: 0, z: Z0 + 5.45, yaw: Math.PI }; n.script = g; n.placeAt(g); n.doing = 'selling tickets at Cinema Rex'; S.staff.push(n); S.seller = a.name; }
  if (b) { const n = spawnPerson(G, b, 'rex:snack', X1 - 0.62, 0, Z0 + 6.2, 'Concession attendant, Cinema Rex'); const g = { type: 'spot', key: 'rex:snack', x: X1 - 0.62, y: 0, z: Z0 + 6.2, yaw: -Math.PI / 2 }; n.script = g; n.placeAt(g); n.doing = 'behind the concession stand'; S.staff.push(n); S.snackName = b.name; }
}
function seatPatrons(G, P) {
  const key = P.cur && P.f ? `${G.career.s.day}:${P.cur.at}` : null;
  if (key === S.showKey) return;
  S.showKey = key;
  for (const n of S.patrons) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { } }
  S.patrons = [];
  if (!key) return;
  const r = rng('rexaud:' + key), count = 10 + Math.floor(r() * 6);
  const people = pickCitizens(G, count + 2, key).filter((c) => !S.staff.some((s) => s.name === c.name)).slice(0, count);
  const order = S.seats.filter((s) => !s.taken && G.player?.seat !== s).sort(() => r() - 0.5);
  people.forEach((c, i) => { const seat = order[i]; if (!seat) return;
    const n = spawnPerson(G, c, 'rex:patron' + i, seat.x, seat.y - 0.46, seat.z, `${c.title || 'Citizen'} \u00b7 at the pictures`);
    const g = { type: 'seat', key: 'rex:patron' + i, seat }; n.script = g; n.placeAt(g); n.doing = `watching \u201c${P.f.t}\u201d at Cinema Rex`; n.rexPatron = true; S.patrons.push(n); });
}

// ---------------------------------------------------------------- sound: projector whirr and a procedural score
function startAudio(G) {
  if (audio) return audio;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = G.sound?.ctx || new AC(); ctx.resume?.();
    const master = ctx.createGain(); master.gain.value = 0.0; master.connect(G.sound?.master || ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
    const flutter = ctx.createGain(); flutter.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 24; const lfoG = ctx.createGain(); lfoG.gain.value = 0.035; lfo.connect(lfoG).connect(flutter.gain);
    noise.connect(bp).connect(flutter).connect(master); noise.start(); lfo.start();
    const voices = [0, 1, 2].map(() => { const o = ctx.createOscillator(); o.type = 'triangle'; const g = ctx.createGain(); g.gain.value = 0; o.connect(g).connect(master); o.start(); return { o, g }; });
    const bass = ctx.createOscillator(); bass.type = 'sine'; const bg = ctx.createGain(); bg.gain.value = 0.0; bass.connect(bg).connect(master); bass.start();
    audio = { ctx, master, voices, bass, bg, chord: -1 };
  } catch (e) { audio = null; }
  return audio;
}
function scoreTick(G, P, seated) {
  const A = audio; if (!A) return;
  const t = A.ctx.currentTime, on = seated && P.cur && P.f;
  A.master.gain.setTargetAtTime(on ? 0.5 * (G.sound?.volume ?? 0.7) : 0, t, 0.4);
  if (!on) return;
  const step = Math.floor(P.t / 1.6) + P.i * 5; if (step === A.chord) return; A.chord = step;
  const minor = !/comedy|romance/.test(P.f.g || '');
  const prog = minor ? [[57, 60, 64], [53, 57, 60], [48, 55, 60], [52, 56, 59]] : [[60, 64, 67], [65, 69, 72], [55, 59, 62], [55, 60, 64]];
  const ch = prog[step % prog.length], f = (n) => 440 * Math.pow(2, (n - 69) / 12);
  A.voices.forEach((v, i) => { v.o.frequency.setTargetAtTime(f(ch[i] + (i === 2 && step % 2 ? 12 : 0)), t, 0.02); v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(0.0001, t); v.g.gain.exponentialRampToValueAtTime(0.09, t + 0.05); v.g.gain.exponentialRampToValueAtTime(0.02, t + 1.5); });
  A.bass.frequency.setTargetAtTime(f(ch[0] - 24), t, 0.03); A.bg.gain.setTargetAtTime(0.12, t, 0.1);
}

// ---------------------------------------------------------------- the seated viewer's captions (as the television shows them)
function hudShow(G, P) {
  if (!hud) {
    hud = el('div', { id: 'rexwatch', role: 'status', style: { position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: '16px', width: 'min(760px,94vw)', zIndex: 20, background: 'rgba(12,10,8,.82)', color: '#f1e7cf', border: '1px solid rgba(232,207,150,.35)', borderRadius: '10px', padding: '10px 14px', font: '15px/1.45 Georgia, serif', pointerEvents: 'none', textAlign: 'center' } });
    document.body.append(hud);
  }
  let top, line;
  if (P.cur && P.f) { const x = P.reel[P.i]; top = `Cinema Rex \u00b7 ${P.cur.slot} \u00b7 \u201c${P.f.t}\u201d (${P.f.g})${visit?.ticket === G.career.s.day ? '' : ' \u00b7 no ticket yet: the ticket booth is in the lobby'}`; line = x.c ? x.c : P.f.p; }
  else { top = 'Cinema Rex \u00b7 between showings'; line = P.next ? `The next showing is the ${P.next.slot.toLowerCase()} at ${hhmm(P.next.at)}.` : 'The house is dark until tomorrow\u2019s matinee at 11 AM.'; }
  const k = top + '|' + line; if (hud._k === k) return; hud._k = k;
  hud.replaceChildren(el('div', { style: { font: '600 11px system-ui', letterSpacing: '.14em', textTransform: 'uppercase', color: '#e8cf96', marginBottom: '4px' } }, top), el('div', null, line));
}
function hudHide() { hud?.remove(); hud = null; }

// ---------------------------------------------------------------- coming and going
export async function enterCinema(G, sp) {
  build(G);
  const p = G.player.body.pos;
  await G.ui.fade(true, 380);
  try {
    if (!visit) visit = G.inCinema = { out: { x: p.x, y: p.y, z: p.z, yaw: (G.player.yaw ?? 0) + Math.PI }, sp, ticket: null };
    seatStaff(G);
    G.teleport(S.door.x, S.door.y, S.door.z, 0);
    bus.emit('sfx', 'door');
  } catch (e) { console.warn('cinema rex', e); }
  await G.ui.fade(false, 500);
  const { cur, next } = scheduleAt(G);
  G.ui.toast(`Cinema Rex. ${S.seller ? S.seller + ' is in the ticket booth. ' : ''}${cur ? `The ${cur.slot.toLowerCase()} is on now.` : next ? `Next showing: ${next.slot.toLowerCase()} at ${hhmm(next.at)}.` : 'No more showings today.'}`, 5000);
}
export async function exitCinema(G) {
  if (!visit) return;
  await G.ui.fade(true, 350);
  const o = visit.out; visit = G.inCinema = null; hudHide();
  G.teleport(o.x, o.y, o.z, o.yaw);
  await G.ui.fade(false, 450);
}
export async function ticketScene(G) {
  build(G); seatStaff(G);
  const s = G.career.s, P = await programme(G), seller = S.seller || 'The ticket seller';
  const list = SHOWS.map((sh) => { const f = filmFor(P.F, sh); return `${hhmm(sh.at)} ${sh.slot.toLowerCase()}${f ? ` \u2014 \u201c${f.t}\u201d` : ''}`; }).join('; ');
  const has = visit?.ticket === s.day;
  const ch = [];
  if (!has) ch.push({ t: `Buy a ticket (${money(TICKET)})`, sub: `Purse ${money(s.cash || 0)}`, dis: (s.cash || 0) < TICKET, k: 'buy' });
  ch.push({ t: 'Ask what is showing today', k: 'list' }, { t: 'Step away', k: 'go' });
  const m = minuteNow(G);
  const i = await G.ui.say({ name: seller, role: 'Ticket booth \u00b7 Cinema Rex', line: has ? '\u201cYou have your ticket for today. Go on in and find a seat.\u201d' : `\u201cGood ${m < 720 ? 'morning' : m < 1080 ? 'afternoon' : 'evening'}. ${P.cur ? `The ${P.cur.slot.toLowerCase()} is on now.` : P.next ? `The next showing is the ${P.next.slot.toLowerCase()} at ${hhmm(P.next.at)}.` : 'That was the last show today.'} Tickets are ${money(TICKET)}.\u201d`, choices: ch });
  G.ui.endTalk();
  const k = ch[i]?.k;
  if (k === 'buy') { s.cash = +Math.max(0, (s.cash || 0) - TICKET).toFixed(2); if (!visit) visit = G.inCinema = { out: null, ticket: null }; visit.ticket = s.day; bus.emit('sfx', 'coin'); G.career.log?.(`Bought a ticket at Cinema Rex, ${money(TICKET)}.`, 'town'); G.ui.toast(`${seller} slides a ticket under the glass. Enjoy the picture.`); }
  else if (k === 'list') { await G.ui.say({ name: seller, role: 'Today at Cinema Rex', line: list + '.', choices: [{ t: 'Thank you' }] }); G.ui.endTalk(); }
}
export async function concessionScene(G) {
  build(G); seatStaff(G);
  const s = G.career.s, who = S.snackName || 'The attendant';
  let line = '\u201cPopcorn, drinks, sweets. What will it be?\u201d';
  try {
    for (let g = 0; g < 10; g++) {
      const ch = CONCESSIONS.map(([t, p]) => ({ t: `${t} \u00b7 ${money(p)}`, dis: (s.cash || 0) < p }));
      ch.push({ t: 'Nothing, thanks', sub: `Purse ${money(s.cash || 0)}` });
      const i = await G.ui.say({ name: who, role: 'Concession stand \u00b7 Cinema Rex', line, choices: ch });
      if (i == null || typeof i === 'object' || i >= CONCESSIONS.length) break;
      const [t, p] = CONCESSIONS[i]; s.cash = +Math.max(0, (s.cash || 0) - p).toFixed(2); bus.emit('sfx', 'coin');
      if (/popcorn|chocolate|almonds/.test(t)) s.hunger = Math.max(0, (s.hunger ?? 0.5) - 0.1);
      G.career.log?.(`${t} at the Cinema Rex concession stand, ${money(p)}.`, 'town');
      line = `${who} hands it over. \u201c${money(p)}, thank you. Anything else?\u201d`;
    }
  } finally { G.ui.endTalk(); }
}

// ---------------------------------------------------------------- per frame
let busy = false, lastP = null, lastAt = 0;
const inside = (G) => { const p = G.player?.body?.pos; return !!p && p.x > X0 - 1 && p.x < X1 + 1 && p.z > Z0 - 1 && p.z < Z1 + 1; };
async function frame(G, now) {
  if (busy) return; busy = true;
  try {
    const P = await programme(G); lastP = P;
    paintMarquee(G, P); paintPosters(G, P.F);
    const near = inside(G);
    if (near || now - S.lastDraw > 2000) { drawScreen(G, P, now); S.lastDraw = now; }
    if (near) {
      if (!S.staff.length) seatStaff(G);
      for (const n of S.staff) { try { n.ensureRig?.(); if (n.rig) { if (n.lvl !== 0) n.setLevel?.(0); if (n.state !== 'gone') { n.show?.(true); n.rig.mesh.visible = true; } } } catch (e) { } }
      seatPatrons(G, P);
      const st = G.player.seat, seated = G.player.state === 'seat' && st && st.kind === 'cinema';
      if (seated) { startAudio(G); hudShow(G, P); } else hudHide();
      scoreTick(G, P, seated);
      if (seated && P.cur && P.f && S.logged !== P.cur.at + ':' + G.career.s.day) { S.logged = P.cur.at + ':' + G.career.s.day; G.career.log?.(`You sat down at Cinema Rex for the ${P.cur.slot.toLowerCase()}: \u201c${P.f.t}\u201d.`, 'town'); P.f.seen = true; }
      S.beam.visible = !!P.cur; S.beam.material.opacity = 0.095 + 0.02 * Math.sin(now / 90);
    } else { hudHide(); if (audio) audio.master.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.3); }
    if (visit && !near && (!visit.out || Math.hypot(G.player.body.pos.x - visit.out.x, G.player.body.pos.z - visit.out.z) > 80)) visit = G.inCinema = null;
  } catch (e) { console.warn('cinema rex frame', e); } finally { busy = false; }
}
export function startCinemaRex(G) {
  if (G._rexHouse) return; G._rexHouse = true;
  const boot = () => { try { build(G); } catch (e) { console.warn('cinema rex build', e); } };
  if (G.director) boot(); else setTimeout(boot, 1500);
  (G.tickers ||= []).push(() => { const now = performance.now(); if (!S || now - lastAt < 80) return; lastAt = now; frame(G, now); });
  G.cinemaRex = { enter: enterCinema, exit: exitCinema, state: () => ({ built: !!S, visit, programme: lastP && { cur: lastP.cur, next: lastP.next, film: lastP.f?.t, item: lastP.reel?.[lastP.i] }, patrons: S?.patrons.map((n) => ({ name: n.name, state: n.state })), staff: S?.staff.map((n) => ({ name: n.name, state: n.state })), marquee: S?.marquee && { nx: S.marquee.nx, nz: S.marquee.nz, found: S.marquee.found, sp: S.marquee.sp }, seats: S?.seats.length }), O, ROOM, SHOWS };
}
