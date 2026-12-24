// The walk-in hospital: one ward and reception, built the first time it is needed out of sight of the towns, and used
// for whichever hospital's door you came through. The people in it are that hospital's staff on duty and today's
// patients, all citizens of the world roster, built by the game's own character builder.
import * as THREE from 'three';
import { Builder } from './kit.js';
import { G as F } from './furniture.js';
import { sleep, bus, rng, el } from '../util.js';
import { ensureWorldCitizens } from '../game/stadiumlife.js';
import { milestone } from '../game/pulse.js';
import { hospitalList, advance, tick, onDuty, patientsOn, checkup, feeFor, coverage, summary, ROLE } from '../game/hospitals.js';

const O = { x: 4400, z: -4000 }, W = 18, D = 14, H = 4.4, KEY = 'hospital';
let S = null, visit = null;

function plate(G, meshes, text, w, h, x, y, z, ry, bg = '#f4f1e8', fg = '#1d2433') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; G.scene.add(m); meshes.push(m);
  const draw = (t) => {
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(t).split('\n'), step = c.height / (lines.length + 0.4);
    lines.forEach((ln, i) => { let fs = Math.min(46, step * 0.72); g.font = '700 ' + fs + 'px Georgia, serif'; while (g.measureText(ln).width > c.width - 24 && fs > 12) g.font = '700 ' + (fs -= 2) + 'px Georgia, serif'; g.fillText(ln, c.width / 2, step * (i + 0.7)); });
    tex.needsUpdate = true;
  };
  draw(text); return draw;
}

function build(G) {
  if (S) return S;
  const M = G.M, B = new Builder(G.phys, M), x0 = O.x - W / 2, x1 = O.x + W / 2, z0 = O.z, z1 = O.z + D;
  B.box(x0 - 0.3, -0.3, z0 - 0.3, x1 + 0.3, 0, z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
  B.box(x0 - 0.3, H, z0 - 0.3, x1 + 0.3, H + 0.3, z1 + 0.3, 'ceiling', { cast: false });
  for (const [a, b, c, d] of [[x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0 - 0.3, x0, z1], [x1, z0 - 0.3, x1 + 0.3, z1], [x0, z0 - 0.3, x1, z0]]) B.box(a, 0, b, c, H, d, 'plaster', { tag: 'wall' });
  for (const [a, b, c, d] of [[x0, z1 - 0.05, x1, z1], [x0, z0, x0 + 0.05, z1], [x1 - 0.05, z0, x1, z1]]) B.box(a, 0, b, c, 1.3, d, 'plasterSage', { collide: false, cast: false });
  // the street doors, tall windows, lamps
  B.box(O.x - 1.2, 0, z0, O.x + 1.2, 3.0, z0 + 0.06, 'woodDark', { collide: false }); B.box(O.x - 1.0, 1.0, z0 + 0.06, O.x + 1.0, 2.8, z0 + 0.08, 'window', { collide: false, cast: false });
  for (const sx of [x0 + 0.05, x1 - 0.1]) for (const zz of [z0 + 3.4, z0 + 7.4, z0 + 11.4]) B.box(sx, 1.5, zz - 0.8, sx + 0.05, 3.5, zz + 0.8, 'window', { collide: false, cast: false });
  for (const [lx, lz] of [[O.x - 4.5, z0 + 4], [O.x + 4.5, z0 + 4], [O.x - 4.5, z0 + 10], [O.x + 4.5, z0 + 10]]) { B.box(lx - 0.6, H - 0.06, lz - 0.2, lx + 0.6, H, lz + 0.2, 'lampGlow', { collide: false, cast: false }); B.light(lx, H - 0.5, lz, 0xfff0d8, 17, 12, KEY); }
  // reception, left of the door, and the waiting bench
  B.box(x0 + 1.4, 0, z0 + 3.0, x0 + 4.4, 1.05, z0 + 3.8, 'walnut', { tag: 'desk' }); B.box(x0 + 1.3, 1.05, z0 + 2.95, x0 + 4.5, 1.11, z0 + 3.85, 'marbleWall', { collide: false });
  B.instance('hp:bench', F.bench, 'woodDark', x1 - 3.0, 0, z0 + 1.2, 0); B.phys.addBox(x1 - 4.0, 0, z0 + 0.9, x1 - 2.0, 0.9, z0 + 1.5, 'bench');
  // the ward: six iron beds in two rows, a red blanket, a white pillow, a screen and a locker between
  const beds = [];
  for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
    const hx = side < 0 ? x0 + 0.3 : x1 - 0.3, bz = z0 + 6.0 + k * 2.7, fx = hx - side * 2.1, lo = Math.min(hx, fx), hi = Math.max(hx, fx);
    B.box(lo, 0.34, bz - 0.5, hi, 0.46, bz + 0.5, 'iron', { collide: false }); B.box(lo + 0.04, 0.46, bz - 0.47, hi - 0.04, 0.66, bz + 0.47, 'white', { collide: false });
    const bl0 = Math.min(fx, fx + side * 1.45), bl1 = Math.max(fx, fx + side * 1.45);
    B.box(bl0, 0.66, bz - 0.5, bl1, 0.7, bz + 0.5, 'fabricRed', { collide: false, cast: false });
    B.box(Math.min(hx - side * 0.08, hx - side * 0.5), 0.66, bz - 0.34, Math.max(hx - side * 0.08, hx - side * 0.5), 0.78, bz + 0.34, 'white', { collide: false, cast: false });
    B.box(Math.min(hx, hx - side * 0.07), 0, bz - 0.52, Math.max(hx, hx - side * 0.07), 1.15, bz + 0.52, 'iron', { collide: false });
    B.box(Math.min(fx, fx + side * 0.05), 0, bz - 0.5, Math.max(fx, fx + side * 0.05), 0.8, bz + 0.5, 'iron', { collide: false });
    B.phys.addBox(lo, 0, bz - 0.52, hi, 0.9, bz + 0.52, 'desk');
    B.box(Math.min(hx - side * 0.1, hx - side * 0.55), 0, bz + 0.72, Math.max(hx - side * 0.1, hx - side * 0.55), 0.7, bz + 1.12, 'woodDark', { collide: false });
    beds.push({ x: fx - side * 0.55, z: bz, side });
  }
  // the dispensary cupboards along the back wall, and a red cross over them
  for (let px = x0 + 3.4; px < x1 - 3.4; px += 1.3) { B.box(px - 0.55, 0, z1 - 0.55, px + 0.55, 2.0, z1 - 0.06, 'white', { collide: true }); B.box(px - 0.03, 1.0, z1 - 0.58, px + 0.03, 1.2, z1 - 0.55, 'brass', { collide: false, cast: false }); }
  B.box(O.x - 0.18, 2.45, z1 - 0.08, O.x + 0.18, 3.55, z1 - 0.04, 'fabricRed', { collide: false, cast: false }); B.box(O.x - 0.55, 2.82, z1 - 0.09, O.x + 0.55, 3.18, z1 - 0.05, 'fabricRed', { collide: false, cast: false });
  B.room(KEY, 'Hospital', 'Inside', x0 - 0.3, z0 - 0.4, x1 + 0.3, z1 + 0.3, -1, H + 0.5, { indoor: true, reverb: 0.4, surface: 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  const title = plate(G, meshes, 'HOSPITAL', 4.6, 0.55, O.x, 3.95, z1 - 0.1, Math.PI);
  const board = plate(G, meshes, '', 2.6, 1.6, x0 + 0.08, 2.35, z0 + 3.4, Math.PI / 2, '#1c2426', '#f0ece0');
  plate(G, meshes, 'RECEPTION', 1.8, 0.3, x0 + 2.9, 0.75, z0 + 2.94, Math.PI, '#1d2433', '#f0dfb5');
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  S = { title, board, beds, meshes, room: B.rooms[B.rooms.length - 1], door: { x: O.x, y: 0.05, z: z0 + 1.8 },
    staff: [
      { x: x0 + 2.9, z: z0 + 4.4, yaw: Math.PI }, { x: O.x - 1.6, z: z0 + 6.4, yaw: Math.PI + 0.35 }, { x: O.x + 1.7, z: z0 + 7.2, yaw: Math.PI - 0.4 },
      { x: x1 - 3.1, z: z0 + 7.4, yaw: Math.PI / 2 + 0.5 }, { x: x0 + 3.1, z: z0 + 10.1, yaw: -Math.PI / 2 }, { x: O.x + 0.4, z: z0 + 10.4, yaw: Math.PI },
    ],
    patients: [{ x: x0 + 3.0, z: z0 + 7.4, yaw: Math.PI / 2 }, { x: x1 - 3.1, z: z0 + 10.2, yaw: -Math.PI / 2 }, { x: x1 - 3.0, z: z0 + 2.0, yaw: -0.5 }] };
  G.director?.spots.push(
    { kind: 'hospx', x: O.x, y: 1.1, z: z0 + 0.6, r: 1.4, room: KEY, label: 'Go back out to the street' },
    { kind: 'hospdesk', x: x0 + 2.9, y: 1.1, z: z0 + 2.4, r: 1.8, room: KEY, label: 'Reception' },
    { kind: 'hospledger', x: x0 + 0.9, y: 1.1, z: z0 + 2.0, r: 1.3, room: KEY, label: 'The ledger board' },
  );
  return S;
}

const citizen = (G, name) => (G.seed.npcs || []).find((c) => c.name === name);
function talkFor(G, id, who, patient) {
  const h = hospitalList(G).find((x) => x.id === id);
  const books = () => advance(G).books[id];
  return {
    line() {
      if (patient) return 'I am in with ' + patient.ail + '. ' + (books().sup < 0.5 ? 'They keep saying the medicine is on its way.' : 'They are looking after me.');
      const b = books();
      return b.away > 0 ? 'We have no bed to spare. ' + b.away + ' turned away today.' : b.sup < 0.5 ? 'We are washing bandages to use them twice.' : 'On the ' + h.wards[0].toLowerCase() + ' ward. What can I do for you?';
    },
    choices: () => (patient ? [{ t: 'How are they treating you?', k: 'hosp', q: 'care' }] : [{ t: 'How are the wards today?', k: 'hosp', q: 'wards' }, { t: 'How did you come to work here?', k: 'hosp', q: 'path' }]),
    answer(q) {
      const b = books();
      if (q === 'care') return 'Of those going home, about ' + Math.round(b.rec * 100) + ' in a hundred go home well. I mean to be one.';
      if (q === 'wards') { const v = coverage(advance(G), h); return b.census + ' of ' + h.beds + ' beds are full, supplies are at ' + Math.round(b.sup * 100) + ' percent, and we have ' + Math.round(Math.min(1, v.doctors) * 100) + ' percent of our doctors and ' + Math.round(Math.min(1, v.nurses) * 100) + ' percent of our nurses.'; }
      const p = advance(G).staff.find((x) => x.n === who);
      if (!p) return 'That is a long story for a quieter day.';
      return p.r === 'nurse' ? 'I trained with the medical college and came straight to the wards.' : p.r === 'resident' ? 'I finished at Riverbend College of Medicine and matched here. The stipend is thin and the nights are long.' : 'Riverbend, then my residency, and the hospital had a post. I have stayed.';
    },
    ctx: () => (patient ? 'You are a patient at ' + h.name + ' with ' + patient.ail + '.' : 'You are on duty at ' + h.name + '. ' + books().census + ' of ' + h.beds + ' beds are full.'),
  };
}

// dress for the ward: the citizen's own face and figure, the coat or gown of the post (suit and shirt colours)
const DRESS = { surgeon: [0x2f6b60, 0x2f6b60], doctor: [0xecebe4, 0xdfe7ef], resident: [0xd8dde2, 0x8fb2d9], nurse: [0x5b84b8, 0xf2f2ee], patient: [0xaebfc4, 0xc9d6da] };
function spawn(G, id, name, title, spot, key, doing, talk, dress) {
  const c = citizen(G, name); if (!c?.look) return null;
  const n = G.cast.spawn({ id: 'hosp:' + (c.id || name), name, title, role: 'public', seed: Math.floor(rng('hosp:' + name)() * 90000) + 1000, look: Object.assign(c.look.slice(), { 1: DRESS[dress][0], 2: DRESS[dress][1] }), party: 'IND', x: spot.x, y: 0, z: spot.z });
  const goal = { type: 'spot', key, x: spot.x, y: 0, z: spot.z, yaw: spot.yaw };
  n.script = goal; n.placeAt(goal); n.hosp = talk; n.doing = doing;
  if (n.p) { n.p.role = title; n.p.state = c.st || n.p.state; n.p.lines = { town: c.st, say: 'I am on duty.', bio: name + ', ' + c.age + ', of ' + (c.st || 'Esopus') + '. ' + title + '.' }; }
  visit.people.push(n); return n;
}

function chalk(G) {
  const b = advance(G).books[visit.id], h = visit.h, x = summary(G);
  S.board(h.name.toUpperCase() + '\nBeds ' + b.census + ' of ' + h.beds + (b.away ? '  \u00b7  ' + b.away + ' turned away' : '') + '\nSupplies ' + Math.round(b.sup * 100) + '%  \u00b7  Recovery ' + Math.round(b.rec * 100) + '%\nPublic health ' + Math.round(x.health) + ' of 100\nDay ' + x.day);
}
function seatPeople(G) {
  const { id, h } = visit, duty = onDuty(G, id);
  // at most one nurse at the desk, then doctors and nurses about the ward
  const nurses = duty.filter((p) => p.r === 'nurse'), others = duty.filter((p) => p.r !== 'nurse');
  const order = [nurses[0], ...others.slice(0, 3), ...nurses.slice(1, 3), ...others.slice(3)].filter(Boolean).slice(0, S.staff.length);
  order.forEach((p, i) => spawn(G, id, p.n, ROLE[p.r] + ', ' + h.name, S.staff[i], 'hospital:staff' + i, p.r === 'nurse' ? 'on the ward' : p.r === 'surgeon' ? 'between operations' : 'doing the rounds', talkFor(G, id, p.n, null), p.r));
  patientsOn(G, id, S.patients.length).forEach((p, i) => spawn(G, id, p.n, 'Patient, ' + p.ward + ' ward', S.patients[i], 'hospital:patient' + i, 'waiting on the doctor', talkFor(G, id, p.n, p), 'patient'));
  chalk(G);
}

export async function enterHospital(G, sp) {
  const id = String(sp?.key || '').replace(/^hospital:/, '') || 'esopus-general';
  ensureWorldCitizens(G);
  const h = hospitalList(G).find((x) => x.id === id) || hospitalList(G)[0];
  await G.ui.fade(true, 380);
  try {
    build(G);
    // from the county clinic window you are already indoors: come out of that room, and remember its street door
    let out = null;
    if (G.inCivic) { out = G.inCivic.out; (await import('./civicinterior.js')).leave(G, true); }
    leave(G, true);
    const p = G.player.body.pos;
    visit = G.inHospital = { id: h.id, h, out: out || { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI }, people: [] };
    S.room.name = h.name; S.room.sub = h.st; S.title(h.name.toUpperCase());
    G.teleport(S.door.x, S.door.y, S.door.z, 0);
    seatPeople(G);
  } catch (e) { console.warn('hospital', e); }
  await sleep(250); await G.ui.fade(false, 500);
  G.ui.toast(h.name + '. ' + (visit ? visit.people.filter((n) => n.title.includes(h.name)).length : 0) + ' of the staff are on the floor.', 5000);
}
export function leave(G, quiet) {
  if (!visit) return;
  for (const n of visit.people) { try { G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } }
  const o = visit.out; visit = G.inHospital = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
export async function exitHospital(G) { await G.ui.fade(true, 350); leave(G); await sleep(200); await G.ui.fade(false, 450); }

export async function deskScene(G) {
  if (!visit) return;
  const { id, h } = visit;
  let line = h.name + ', reception. A check-up is \u0192' + feeFor(G, id) + (h.control === 'public' ? ', and nobody is turned away for want of it.' : ', paid in advance.');
  for (;;) {
    const i = await G.ui.say({ name: 'Reception', role: h.name, line, choices: [{ t: 'See a doctor' }, { t: 'Open the hospital and medical school ledger' }, { t: 'Step back' }] });
    if (i === 0) { const r = checkup(G, id); line = r.text; if (r.ok) { G.clock.minute += 30; G.career.log('Seen at ' + h.name + ' by ' + r.doctor + '.', 'town'); } continue; }
    G.ui.endTalk();
    if (i === 1) return ledgerScene(G);
    return;
  }
}
export async function ledgerScene(G) {
  const m = await import('../ui/hospitalsui.js');
  return m.openLedger(G, visit?.id);
}

export function startHospitals(G) {
  if (G.hospitals) return G.hospitals;
  const api = G.hospitals = { list: () => hospitalList(G), summary: () => summary(G), advance: () => advance(G), onDuty: (id) => onDuty(G, id), enter: (id) => enterHospital(G, { key: 'hospital:' + id }), ledger: () => ledgerScene(G), visit: () => visit };
  if (typeof window !== 'undefined') window.ONUM_HOSPITALS = api;
  ensureWorldCitizens(G);
  const turn = () => {
    try {
      if (!tick(G)) return;
      const Hs = G.career.s.hospitals, away = Object.values(Hs.books).reduce((a, b) => a + b.away, 0), today = G.career.s.day;
      if (away > 20 && today - (Hs.cried || 0) >= 7) { Hs.cried = today; milestone(G, 'The hospitals are full: ' + away + ' turned away in a day'); }
      if (visit) chalk(G);
    } catch (e) { console.warn('hospitals', e); }
  };
  bus.on('newday', turn);
  // once a second: catch a day that turned without the bell, and empty the ward when you have gone
  let acc = 0;
  (G.tickers ||= []).push((dt) => {
    if ((acc += dt || 0) < 1) return;
    acc = 0;
    if (visit && Math.hypot(G.player.body.pos.x - O.x, G.player.body.pos.z - O.z - D / 2) > 40) leave(G, true);
    turn();
  });
  turn();
  return api;
}
