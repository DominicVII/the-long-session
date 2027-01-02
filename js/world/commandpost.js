// The command posts at the two academies: a watch room built the first time it is needed out of sight of the town, the
// watch on duty standing in it, and the player's part in it. The people are named citizens of the world roster, built by
// the game's own character builder and dressed from their service record (game/military.js); chevrons are sewn on the
// enlisted sleeve here, and nowhere else.
import * as THREE from 'three';
import { Builder } from './kit.js';
import { COLLEGE } from './college.js';
import { NAVAL } from './navalcampus.js';
import { BONES } from '../actors/rig.js';
import { sleep, bus, hashStr } from '../util.js';
import { RIBBONS, sortRack } from '../game/ribbons.js';
import { ensureWorldCitizens } from '../game/stadiumlife.js';
import * as M from '../game/military.js';
import { clearForeignService } from '../actors/uniform_service.js';
import { sitTrial } from '../ui/servicetrials.js';

const O = { x: 4600, z: -4000 }, W = 14, D = 10, H = 4.2;
const DOORS = { army: { x: COLLEGE.gx + 9, z: COLLEGE.z1 + 2.6 }, navy: { x: NAVAL.gx + 9, z: NAVAL.z1 + 2.6 } };
// where each of the watch stands: the commander in the middle, the officer and sergeant beside, the sentries outboard
const STAND = { wc: [0, 4.9], ood: [-0.95, 5.05], sow: [0.95, 5.05], sen0: [-1.85, 4.85], sen1: [1.85, 4.85] };
let S = null, visit = null;

function plate(G, text, w, h, x, y, z, ry, bg = '#efe9d8', fg = '#1d2433') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; G.scene.add(m);
  const draw = (t) => {
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(t).split('\n'), step = c.height / (lines.length + 0.3);
    lines.forEach((ln, i) => { let fs = Math.min(44, step * 0.74); g.font = '700 ' + fs + 'px Georgia, serif'; while (g.measureText(ln).width > c.width - 20 && fs > 10) g.font = '700 ' + (fs -= 1) + 'px Georgia, serif'; g.fillText(ln, c.width / 2, step * (i + 0.65)); });
    tex.needsUpdate = true;
  };
  draw(text); draw.mesh = m; return draw;
}

function build(G) {
  if (S) return S;
  const B = new Builder(G.phys, G.M), x0 = O.x - W / 2, x1 = O.x + W / 2, z0 = O.z, z1 = O.z + D;
  B.box(x0 - 0.3, -0.3, z0 - 0.3, x1 + 0.3, 0, z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
  B.box(x0 - 0.3, H, z0 - 0.3, x1 + 0.3, H + 0.3, z1 + 0.3, 'ceiling', { cast: false });
  for (const [a, b, c, d] of [[x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0 - 0.3, x1 + 0.3, z0], [x1, z0, x1 + 0.3, z1], [x0 - 0.3, z0, x0, z1]]) B.box(a, 0, b, c, H, d, 'plaster', { tag: 'wall' });
  for (const [a, b, c, d] of [[x0, z1 - 0.05, x1, z1], [x0, z0, x0 + 0.05, z1], [x1 - 0.05, z0, x1, z1]]) B.box(a, 0, b, c, 1.2, d, 'woodDark', { collide: false, cast: false });
  B.box(O.x - 1.0, 0, z0, O.x + 1.0, 2.8, z0 + 0.06, 'woodDark', { collide: false });
  for (const sx of [x0 + 0.05, x1 - 0.1]) for (const zz of [z0 + 2.8, z0 + 7.0]) B.box(sx, 1.5, zz - 0.8, sx + 0.05, 3.3, zz + 0.8, 'window', { collide: false, cast: false });
  for (const [lx, lz] of [[O.x - 3, z0 + 3], [O.x + 3, z0 + 3], [O.x, z0 + 7]]) { B.box(lx - 0.6, H - 0.06, lz - 0.2, lx + 0.6, H, lz + 0.2, 'lampGlow', { collide: false, cast: false }); B.light(lx, H - 0.5, lz, 0xfff0d8, 16, 12); }
  // the watch desk with the log open on it, a brass bell, arms lockers along one wall and a bench along the other
  B.box(O.x - 1.5, 0, z0 + 6.3, O.x + 1.5, 0.92, z0 + 7.0, 'walnut', { tag: 'desk' });
  B.box(O.x - 0.35, 0.92, z0 + 6.42, O.x + 0.35, 0.96, z0 + 6.88, 'plaster', { collide: false });
  B.box(O.x + 1.05, 0.92, z0 + 6.5, O.x + 1.25, 1.14, z0 + 6.7, 'lampGlow', { collide: false });
  for (let k = 0; k < 4; k++) B.box(x0 + 0.05, 0, z0 + 3.6 + k * 0.9, x0 + 0.6, 2.0, z0 + 4.4 + k * 0.9, 'walnut', { tag: 'locker' });
  B.box(x1 - 0.65, 0, z0 + 3.6, x1 - 0.1, 0.48, z0 + 7.0, 'woodDark', { tag: 'bench' });
  B.room('commandpost', 'Command Post', 'Inside', x0 - 0.3, z0 - 0.4, x1 + 0.3, z1 + 0.3, -1, H + 0.5, { indoor: true, reverb: 0.4, surface: 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  const title = plate(G, ' ', 4.6, 0.5, O.x, 3.45, z1 - 0.07, Math.PI, '#14213d', '#f0d77a');
  const board = plate(G, ' ', 4.6, 1.5, O.x, 2.45, z1 - 0.07, Math.PI, '#1c2b22', '#f1eee4');
  const spot = (s) => (G.director.spots.push(s), s);
  spot({ kind: 'cpx', key: 'cp:exit', x: O.x, y: 1.1, z: z0 + 0.8, r: 1.8, room: 'commandpost', label: 'Go back out' });
  spot({ kind: 'cpdesk', key: 'cp:desk', x: O.x, y: 1.1, z: z0 + 5.9, r: 2.2, room: 'commandpost', label: 'The watch desk' });
  spot({ kind: 'cpboard', key: 'cp:board', x: O.x - 3.6, y: 1.1, z: z1 - 1.4, r: 2.0, room: 'commandpost', label: 'The watch bill and the log' });
  G.zones?.zoneOut.push(...meshes, title.mesh, board.mesh); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  S = { title, board, room: B.rooms[B.rooms.length - 1] };
  return S;
}

// ---------------------------------------------------------------- dress
const citizen = (G, name) => (G.seed.npcs || []).find((c) => c.name === name);
const stripes = (p) => sortRack(p.ribbons.map((r) => r.k)).map((k) => RIBBONS[k].s.slice());
// a look dressed by the record: the same face and figure, the clothes and insignia of the track
// \`age\` is given for a citizen: the face is aged to the roster's own figure, and shaved to regulation
export function dressLook(look, p, age, order = 'duty') {
  const U = M.uniformSpec(p), l = look.slice();
  // JAP-83: a parade or ceremony is taken in the Army Dress Uniform (the crimson tunic); duty in fatigues
  const dress = order === 'dress' && p.svc === 'army';
  if (age) { l[10] = 0; l[18] = Math.min(0.9, Math.max(0.05, (age - 20) / 55)); }
  l[1] = U.coat; l[2] = U.shirt; l[11] = l[6] ? l[11] : 1; l[19] = l[6] ? 2 : l[19]; l[20] = dress ? 0x1d1a1c : U.coat;
  if (dress) { l[1] = 0x7f131b; }
  l[22] = 1; l[23] = U.band; l[24] = U.coat; l[25] = null; l[26] = null; l[27] = 0; l[28] = null;
  l[29] = dress ? 4 : U.look29; l[31] = 0; l[32] = stripes(p); l[33] = U.tabs; l[35] = 0; l[36] = 1;
  l[37] = p.svc === 'army' ? (U.rankCode || 1) : 0;   // JAP-83: earned rank
  if (dress) { l[24] = 0x16151a; l[23] = 0x0e0d10; }
  return clearForeignService(l);
}
const patches = new Map();
function patch(U) {
  const key = U.svc + U.chevrons + ':' + U.rockers + (U.star ? '*' : '');
  if (patches.has(key)) return patches.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 176;
  const g = c.getContext('2d'); g.lineJoin = 'miter'; g.lineCap = 'butt';
  const stroke = (path) => { for (const [col, w] of [['#14130e', 19], [U.svc === 'navy' ? '#e8c454' : '#f0cc58', 12]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); path(); g.stroke(); } };
  const top = 26;
  for (let i = 0; i < U.chevrons; i++) stroke(() => { const y = top + i * 22; g.moveTo(14, y + 30); g.lineTo(64, y); g.lineTo(114, y + 30); });
  for (let i = 0; i < U.rockers; i++) stroke(() => { const y = top + U.chevrons * 22 + 20 + i * 20; g.moveTo(14, y); g.quadraticCurveTo(64, y + 26, 114, y); });
  if (U.star) { g.fillStyle = '#f0cc58'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; g.lineTo(64 + Math.cos(a) * r, top + 62 + Math.sin(a) * r); } g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(0.11, 0.151, 8, 1), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, -(P.getX(i) ** 2) / 0.11);   // bent round the sleeve
  geo.computeVertexNormals();
  const out = { geo, mat: new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }) };
  patches.set(key, out); return out;
}
export function strip(rig) { for (const m of rig?._chev || []) m.parent?.remove(m); if (rig) { rig._chev = null; rig._chevKey = null; } }
// sew the chevrons to the outside of both upper sleeves, on whatever figure is standing
export function sew(rig, p) {
  const U = M.uniformSpec(p), mesh = rig?.mesh, pos = mesh?.geometry?.attributes?.position, sk = mesh?.skeleton;
  if (!pos || !sk) return false;
  if (rig.look && (p.svc || null) !== (rig.look.service || null)) { strip(rig); return false; }
  const key = p.svc + payKey(p) + ':' + mesh.geometry.uuid;
  if (rig._chevKey === key) return true;
  strip(rig); rig._chevKey = key; rig._chev = [];
  if (!U.chevrons) return true;
  const { geo, mat } = patch(U), v = new THREE.Vector3(), at = (n) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[BONES.indexOf(n)].clone().invert());
  for (const sd of ['L', 'R']) {
    const bi = BONES.indexOf('upperArm' + sd), A = at('upperArm' + sd), B = at('foreArm' + sd), c = A.clone().lerp(B, 0.48);
    const s = Math.sign(A.x) || 1, ang = s * (Math.PI / 2 - 0.75), n = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    let r = 0;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (Math.abs(v.y - c.y) < 0.05 && Math.hypot(v.x - c.x, v.z - c.z) < 0.085) r = Math.max(r, (v.x - c.x) * n.x + (v.z - c.z) * n.z); }
    const m = new THREE.Mesh(geo, mat), inv = sk.boneInverses[bi];
    m.position.copy(c).addScaledVector(n, (r || 0.055) + 0.006).applyMatrix4(inv);
    m.quaternion.setFromRotationMatrix(inv).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang));
    sk.bones[bi].add(m); rig._chev.push(m);
  }
  return true;
}
const payKey = (p) => M.payGrade(p);

// ---------------------------------------------------------------- the watch in the room
const recordLine = (p) => 'I have ' + p.watches + ' watches behind me, ' + p.clean + ' of them clean' + (p.wc ? ', and ' + p.wc + ' in command' : '') + '.' + (p.ribbons.length ? ' The ribbons are ' + sortRack(p.ribbons.map((r) => r.k)).map((k) => RIBBONS[k].t).join(', ') + '.' : '');
function talkFor(G, p, post, bill) {
  const what = () => M.postName(post, bill.st), W0 = M.WATCHES[bill.w];
  return {
    line: () => M.rankOf(p) + ' ' + p.n + ', ' + what() + ', ' + W0.name + '.',
    ctx: () => 'You are ' + M.titled(p) + ' (' + M.payGrade(p) + '), standing ' + what() + ' for the ' + W0.name + ' at ' + M.SERVICE[p.svc].station + '.',
    choices: () => [{ t: 'Report your post', k: 'mil', q: 'post' }, { t: 'Tell me about your service', k: 'mil', q: 'record' }, { t: 'What do you need for your next step?', k: 'mil', q: 'next' }],
    answer(q) {
      if (q === 'post') { const inc = M.incidentsFor(G, bill.d); return what() + ' until ' + M.fmtClock(W0.to) + '. ' + (inc.length ? inc.map((k) => M.INCIDENT[k].t).join('; ') + '.' : 'All secure.'); }
      if (q === 'record') return recordLine(p);
      const n = M.nextStep(p, G.career.s.day);
      return !n.g ? 'There is no step above this one for me.' : n.ok ? n.rank + ' is due. It comes with the morning orders.' : 'For ' + n.rank + ': ' + n.need.join(', ') + '.';
    },
  };
}
function unseat(G) { for (const n of visit?.people || []) { try { strip(n.rig); G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } } if (visit) visit.people = []; }
function seatWatch(G) {
  unseat(G);
  const bill = M.billFor(G, visit.svc, M.curAbs(G)), me = M.militaryOf(G);
  visit.abs = bill.a; visit.stood = me.stood;
  const mine = me.stood === bill.a && me.you?.svc === visit.svc ? me.log.find((e) => e.a === bill.a && e.st === visit.svc && e.you) : null;
  const rows = [['wc', 'wc', bill.wc], ['ood', 'ood', bill.ood], ['sow', 'sow', bill.sow], ['sen0', 'sen', bill.sen[0]], ['sen1', 'sen', bill.sen[1]]];
  for (const [slot, post, p] of rows) {
    if (!p || (mine && mine.relieved === p.n)) continue;
    const c = citizen(G, p.n); if (!c?.look) continue;
    const [dx, dz] = STAND[slot], at = { x: O.x + dx, y: 0, z: O.z + dz }, title = M.rankOf(p) + ', ' + M.postName(post, visit.svc);
    const n = G.cast.spawn({ id: 'mil:' + (c.id || p.n), name: p.n, title, role: 'public', seed: hashStr('mil:' + p.n) % 90000 + 1000, look: dressLook(c.look, p, c.age || p.age), tie: 0x262a18, party: 'IND', ...at });
    const goal = { type: 'spot', key: 'cp:' + slot, ...at, yaw: Math.PI };
    n.script = goal; n.placeAt(goal); n.mil = talkFor(G, p, post, bill); n.milRec = p; n.doing = 'on watch';
    if (n.p) { n.p.role = title; n.p.lines = { town: c.st, say: 'I am on watch.', bio: M.titled(p) + ', ' + c.age + ', of ' + (c.st || 'Esopus') + '.' }; }
    visit.people.push(n);
  }
  S.title(M.SERVICE[visit.svc].station.toUpperCase());
  const b = (x) => (x ? M.titled(x) : 'vacant'), inc = M.incidentsFor(G, bill.d);
  S.board(M.WATCHES[bill.w].name.toUpperCase() + '  ' + M.fmtClock(M.WATCHES[bill.w].from) + '-' + M.fmtClock(M.WATCHES[bill.w].to) + '\nWatch Commander: ' + b(bill.wc) + '\n' + M.postName('ood', visit.svc) + ': ' + b(bill.ood) + '\n' + M.postName('sow', visit.svc) + ': ' + b(bill.sow) + '\n' + (inc.length ? inc.map((k) => M.INCIDENT[k].t).join(' / ') : 'All secure') + '  \u00b7  Day ' + bill.d);
}

export async function enterPost(G, sp) {
  const svc = String(sp?.key || '').endsWith('navy') ? 'navy' : 'army';
  ensureWorldCitizens(G); M.advance(G);
  await G.ui.fade(true, 380);
  try {
    build(G);
    if (G.inHospital) (await import('./hospital.js')).leave(G, true);
    if (G.inCivic) (await import('./civicinterior.js')).leave(G, true);
    leave(G, true);
    const p = G.player.body.pos;
    visit = G.inCommandPost = { svc, people: [], out: { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI } };
    S.room.name = M.SERVICE[svc].station; S.room.sub = M.SERVICE[svc].name;
    G.teleport(O.x, 0.2, O.z + 1.2, 0);
    seatWatch(G);
  } catch (e) { console.warn('command post', e); }
  await sleep(250); await G.ui.fade(false, 500);
  if (visit) G.ui.toast(M.SERVICE[visit.svc].station + '. ' + M.WATCHES[M.watchOfAbs(visit.abs)].name + ': ' + visit.people.length + ' on watch.', 5000);
}
export function leave(G, quiet) {
  if (!visit) return;
  unseat(G);
  const o = visit.out; visit = G.inCommandPost = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
export async function exitPost(G) { await G.ui.fade(true, 350); leave(G); await sleep(200); await G.ui.fade(false, 450); }

// ---------------------------------------------------------------- the player's own uniform
const DRESSED = [1, 2, 6, 11, 19, 20, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 36, 37];
const lookNow = (G) => (G.career.s.look?.length ? G.career.s.look : G.seed.you.look);
function restyle(G, look) { G.career.s.look = look; try { G.restyle?.(look); } catch (e) { console.warn('military restyle', e); } }
export function wear(G, on) {
  const st = M.militaryOf(G), base = lookNow(G);
  if (!Array.isArray(base)) return false;
  if (on) {
    if (!st.you) return false;
    st.civ ||= { was: Object.fromEntries(DRESSED.map((i) => [i, base[i] ?? null])) };
    st.civ.grade = st.you.track + st.you.g + ':' + st.you.ribbons.length;
    restyle(G, dressLook(base, st.you));
  } else if (st.civ) {
    const l = base.slice(); for (const i of DRESSED) l[i] = st.civ.was?.[i] ?? ([29, 31, 33, 35, 36].includes(i) ? 0 : l[i]);
    if (st.civ.was?.[32] == null) l[32] = null;
    st.civ = null; strip(G.player?.rig); restyle(G, l);
  }
  return true;
}
// whatever else changes the player's clothes, the track's line holds: no enlisted officer's dress, no officer's jumper
export function keepLine(G) {
  const st = M.militaryOf(G), p = st.you; if (!p) return;
  const svc = G.career.s.service, officer = p.track === 'off';
  if (!svc || svc.src !== 'military' || svc.officer !== officer || svc.branch !== p.svc) G.career.s.service = { veteran: true, branch: p.svc, officer, src: 'military' };
  const l = lookNow(G); if (!Array.isArray(l)) return;
  const u = l[29] | 0;
  if (st.civ && (u !== M.uniformSpec(p).look29 || l[1] !== M.uniformSpec(p).coat) && !(p.svc === 'army' && (u === 4 || u === 11))) { st.civ = null; strip(G.player?.rig); }   // JAP-83: either Army uniform chosen at the wardrobe stays on   // changed at the mirror
  if (st.civ) { if (st.civ.grade !== p.track + p.g + ':' + p.ribbons.length) wear(G, true); sew(G.player?.rig, p); return; }
  strip(G.player?.rig);
  if (l[36]) { const c = l.slice(); c[36] = 0; restyle(G, c); return; }   // no longer the duty dress: the wardrobe's own rules again
  if (officer ? u === 3 : u === 1 || u === 2 || (p.svc !== 'army' && (u === 4 || u === 11))) { const c = l.slice(); c[29] = 0; c[31] = 0; restyle(G, c); }   // JAP-83: an enlisted soldier may wear Army Dress or Fatigues
}
// the dress uniforms the wardrobe may offer: only those of the player's own track and service
export function wardrobe(G, list) {
  const p = M.militaryOf(G).you;
  if (!p) return list;
  // JAP-83: every Army rank may choose the Army Dress Uniform or Army Fatigues; each is dressed by the earned rank
  const k = p.track === 'off' ? (p.svc === 'navy' ? [1, 2] : [4, 11]) : p.svc === 'navy' ? [3] : [4, 11];
  return list.filter((u) => k.includes(u.k));
}

// ---------------------------------------------------------------- the watch desk
const say = (G, line, choices, role) => G.ui.say({ name: 'Watch desk', role, line, choices });
async function commandWatch(G, svc) {
  const bill = M.billFor(G, svc, M.curAbs(G)), inc = M.incidentsFor(G, bill.d), role = M.SERVICE[svc].station;
  const last = M.militaryOf(G).log.find((e) => e.st === svc && e.a === bill.a - 1);
  const turn = 'You relieve ' + (bill.wc ? M.titled(bill.wc) : 'an empty chair') + '. ' + (last ? 'The last entry, ' + (last.wc || 'unsigned') + ': ' + last.act + '.' : 'The log is new.');
  const a = await say(G, turn, [{ t: '\u201cI relieve you.\u201d Walk the posts' }, { t: '\u201cI relieve you.\u201d Stay at the desk' }, { t: 'Not now' }], role);
  if (a !== 0 && a !== 1) return false;
  const inspected = a === 0;
  const found = (inspected ? 'You go round the gate, the armoury and the wall; every post answers. ' : 'The posts go unvisited. ') + (inc.length ? inc.map((k) => M.INCIDENT[k].t).join('; ') + ': you have ' + inc.map((k) => M.INCIDENT[k].act).join('; ') + '.' : 'Nothing to report.');
  const b = await say(G, found, [{ t: 'Sign the Watch Log and hand over at the bell' }, { t: 'Hand over without signing' }], role);
  if (b !== 0 && b !== 1) return false;
  return { inspected, signed: b === 0 };
}
export async function deskScene(G) {
  if (!visit) return;
  const svc = visit.svc, role = M.SERVICE[svc].station;
  let line = '';
  for (;;) {
    M.advance(G);
    const st = M.militaryOf(G), p = st.you, day = G.career.s.day, abs = M.curAbs(G), W0 = M.WATCHES[M.watchOfAbs(abs)];
    const ch = [];
    // an enlisted rank takes the officers' dress, the head of state's stars included, out of your wardrobe: say so first
    if (!p) ch.push({ t: 'Enlist in the ' + M.SERVICE[svc].name, k: 'enlist', sub: M.isHeadOfState(G) ? 'While you hold an enlisted rank, the head of state\u2019s officer dress is set aside.' : undefined });
    for (const c of M.commissionPaths(G)) if (c.svc === svc) ch.push({ t: c.t, k: 'commission', q: c.key });
    if (p?.svc === svc) {
      for (const post of M.playerPosts(G)) ch.push({ t: 'Stand the ' + W0.name + ' as ' + M.postName(post, svc), k: 'stand', q: post });
      ch.push({ t: st.civ ? 'Change back into your own clothes' : 'Put on your uniform', k: 'dress' });
      for (const [k, T] of Object.entries(M.TRIALS)) if (p.tr?.['last_' + k] !== day) ch.push({ t: k === 'insp' ? 'Fall in for dress inspection' : k === 'range' ? 'Fire the qualifying range' : 'Take the physical fitness test', k: 'trial', q: k, sub: 'Pass: ' + T.pass + '.' });
    }
    if (p?.svc === svc) ch.push({ t: 'Leave the service', k: 'leave' });
    ch.push({ t: 'Read the watch bill, the log and the service records', k: 'ledger' }, { t: 'Step back', k: 'back' });
    const head = !line ? (p ? M.titled(p) + (p.svc === svc ? '. ' : ', the ' + M.SERVICE[p.svc].name + ' stands its watches at its own post. ') : 'You are not on the books. ') + W0.name + ', ' + M.fmtClock(W0.from) + ' to ' + M.fmtClock(W0.to) + '.' + (p && st.stood >= abs ? ' You have stood it.' : '') : line;
    const i = await say(G, head, ch, role), c = ch[i];
    line = '';
    if (!c || c.k === 'back') break;
    if (c.k === 'ledger') { G.ui.endTalk(); return ledgerScene(G); }
    if (c.k === 'enlist') { const r = M.enlist(G, svc); line = r.text; if (r.ok) { keepLine(G); G.career.log(r.text, 'town'); } }
    if (c.k === 'commission') { const r = M.commission(G, c.q); line = r.text; if (r.ok) { keepLine(G); G.career.log(r.text, 'town'); } }
    if (c.k === 'leave') {
      const y = await say(G, 'A discharge closes your record: rank and watches. The ribbons you earned stay yours, and go with you into any other service.', [{ t: 'Sign the discharge' }, { t: 'Stay in' }], role);
      if (y === 0) { wear(G, false); const r = M.leaveService(G); line = r.text; G.career.log(r.text, 'town'); }
    }
    if (c.k === 'trial') { G.ui.endTalk(); line = await sitTrial(G, c.q, svc); continue; }
    if (c.k === 'dress') { wear(G, !st.civ); line = M.militaryOf(G).civ ? 'You change at the locker into the uniform of ' + M.rankOf(p) + '.' : 'You change back into your own clothes.'; }
    if (c.k === 'stand') {
      let o = {};
      if (c.q === 'wc') { o = await commandWatch(G, svc); if (!o) continue; }
      const r = M.standWatch(G, c.q, o); line = r.text;
      if (r.ok) {
        const end = M.WATCHES[r.entry.w].to;
        G.clock.minute = Math.floor(G.clock.minute / 1440) * 1440 + Math.min(1439, end);
        G.career.log(r.text + ' ' + role + '.', 'town');
        seatWatch(G);
      }
    }
  }
  G.ui.endTalk();
}
export async function ledgerScene(G) {
  const m = await import('../ui/militaryui.js');
  return m.openLedger(G, visit?.svc);
}

export function startMilitary(G) {
  if (G.military) return G.military;
  ensureWorldCitizens(G);
  G.hospitals?.advance?.();   // the wards' staff are not also on the watch bill
  const api = G.military = {
    of: () => M.militaryOf(G), bill: (svc, a) => M.billFor(G, svc, a ?? M.curAbs(G)), advance: () => M.advance(G), enter: (svc) => enterPost(G, { key: 'cpost:' + svc }),
    ledger: () => ledgerScene(G), visit: () => visit, wear: (on) => wear(G, on), wardrobe: (list) => wardrobe(G, list),
    // the dress an enrolled citizen wears to a formal occasion, by their own track (see game/regalia.js)
    formalLook: (n) => { const p = G.career.s.military?.people?.find((q) => q.n === n?.name); return p ? dressLook(n._regCiv || n.look, p, p.age, 'dress') : null; },
  };
  if (typeof window !== 'undefined') window.ONUM_MILITARY = api;
  for (const svc of ['army', 'navy']) {
    const d = DOORS[svc], name = M.SERVICE[svc].station;
    G.director.spots.push({ kind: 'cpost', key: 'cpost:' + svc, x: d.x, y: 1.1, z: d.z, r: 2.2, room: M.SERVICE[svc].school, label: name });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 0.8 }));
    post.position.set(d.x, 0.95, d.z - 0.9); G.scene.add(post);
    const sign = plate(G, svc === 'army' ? 'COMMAND POST\nWatch bill \u00b7 Enlistment' : 'QUARTERDECK\nWatch bill \u00b7 Enlistment', 1.7, 0.6, d.x, 2.1, d.z - 0.82, 0, svc === 'army' ? '#3a2a18' : '#14213d', '#f0d77a');
    G.zones?.zoneOut.push(post, sign.mesh);
  }
  const turn = () => { try { M.advance(G); if (visit && !G.ui.layers?.has('dialog') && (visit.abs !== M.curAbs(G))) seatWatch(G); } catch (e) { console.warn('military', e); } };
  bus.on('newday', turn);
  let acc = 0;
  (G.tickers ||= []).push((dt) => {
    for (const n of visit?.people || []) if (n.lvl === 0) sew(n.rig, n.milRec);
    if ((acc += dt || 0) < 1) return;
    acc = 0;
    if (visit && Math.hypot(G.player.body.pos.x - O.x, G.player.body.pos.z - O.z - D / 2) > 40) leave(G, true);
    turn();
    try { keepLine(G); } catch (e) { console.warn('military dress', e); }
  });
  turn();
  return api;
}
