// JAP-85: the First Consul statues. The First Consul, bare-headed under the golden laurel crown, in their own dress
// uniform (the Republic Army dress uniform if they wore none), with the Commander-in-Chief's regalia. The First Consul is
// the nation's founder (game/founder.js): in the founder's own world that is the player, carved from the player's look
// as it is now; in a new career it is the founder of the nation's history, in their likeness and honours, whoever holds
// the chair of state now. The head of state of the day has their own portrait, at the head of the chain of command.
// One stands where the First Consul's bronze stood in the Capitol's Statuary Corridor, and one in the middle of every
// military school courtyard: the Military College parade ground and the Naval Academy parade square.
import * as THREE from 'three';
import { buildCharacter } from '../actors/rig.js';
import { COLLEGE } from './college.js';
import { NAVAL } from './navalcampus.js';
import { founderOf } from '../game/founder.js';

export const U_ARMY_DRESS = 4, LAUREL = 9, ARMY_CINC = 30;
const PIN = { college: 1, naval: 2, university: 3 };

// the courtyards: the exact centre of each military school's square, facing the gate (south, +z)
export const MILITARY_COURTYARDS = [
  { key: 'college', name: 'the Military College parade ground', x: (COLLEGE.sq.x0 + COLLEGE.sq.x1) / 2, y: 0.04, z: (COLLEGE.sq.z0 + COLLEGE.sq.z1) / 2, yaw: 0 },
  { key: 'naval', name: 'the Naval Academy parade square', x: NAVAL.gx, y: 0.066, z: (NAVAL.sq.z0 + NAVAL.sq.z1) / 2, yaw: 0 },
];

// who the First Consul is, and their likeness: the founder (game/founder.js)
export function firstConsulNow(G) {
  const f = founderOf(G);
  return { name: f.name, look: f.look, player: f.player, service: f.service, alma: f.alma };
}

// the likeness, dressed as the founder's statues have always stood, whatever the sitter wears today: the crimson Army
// dress uniform, their alma mater's pin, no peaked cover, the golden laurel round the brow, the Commander-in-Chief's
// regalia and the office's rank
export function statueLook(look, alma = null) {
  const L = Array.isArray(look) ? look.slice() : [];
  while (L.length < 38) L.push(undefined);
  L[29] = U_ARMY_DRESS;
  if (!L[30] && PIN[alma]) L[30] = PIN[alma];
  L[22] = LAUREL; L[35] = 1; L[31] = 1; L[37] = ARMY_CINC;
  return L;
}
// the honours under the name: the founder's own (the Seven-Star rank of the Supreme Admiral and the command of every
// service), whatever the dress
const honoursLine = () => 'SEVEN-STAR ADMIRAL \u00b7 COMMANDER-IN-CHIEF';

function nameplateTexture(name, sub = '') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#b98a3e'); g.addColorStop(0.5, '#d8ad5a'); g.addColorStop(1, '#9a6f2c');
  x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#5a3d14'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 232);
  x.fillStyle = '#2a1c08'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '600 44px Georgia, serif'; x.fillText('THE FIRST CONSUL', 256, sub ? 64 : 78);
  const nm = String(name || '').toUpperCase();
  let size = 62; x.font = `600 ${size}px Georgia, serif`;
  while (nm && x.measureText(nm).width > 450 && size > 24) { size -= 3; x.font = `600 ${size}px Georgia, serif`; }
  if (nm) x.fillText(nm, 256, sub ? 138 : 168);
  if (sub) { let ss = 24; x.font = `600 ${ss}px Georgia, serif`; while (x.measureText(sub).width > 456 && ss > 14) { ss -= 1; x.font = `600 ${ss}px Georgia, serif`; } x.fillText(sub, 256, 204); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const MATS = {};
function mats() {
  if (MATS.marble) return MATS;
  MATS.marble = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.38, metalness: 0.02 });
  MATS.granite = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.62, metalness: 0.04 });
  MATS.gold = new THREE.MeshStandardMaterial({ color: 0xd4af45, roughness: 0.24, metalness: 1.0 });
  return MATS;
}
function box(g, mat, x0, y0, z0, x1, y1, z1) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
}

// a monumental pose: standing tall, feet apart, arms at the sides, chin up
function poseStatue(b) {
  b.hips.rotation.set(0, 0, 0); b.spine.rotation.set(-0.02, 0, 0); b.chest.rotation.set(-0.03, 0, 0);
  b.neck.rotation.set(-0.03, 0, 0); b.head.rotation.set(-0.06, 0, 0);
  b.upperArmL.rotation.set(0.02, 0, 0.07); b.upperArmR.rotation.set(0.02, 0, -0.07);
  b.foreArmL.rotation.set(-0.12, 0, 0); b.foreArmR.rotation.set(-0.12, 0, 0);
  b.thighL.rotation.set(0, 0, 0.035); b.thighR.rotation.set(0, 0, -0.035);
}

function buildFigure(st) {
  const who = firstConsulNow(st.G);
  const L = statueLook(st.look || who.look, who.alma);
  const rig = buildCharacter(L, { seed: 1, real: true });
  const m = rig.mesh;
  m.position.set(0, st.figY, 0); m.rotation.y = 0; m.scale.setScalar(st.scale);
  poseStatue(rig.bones);
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  m.userData.firstConsulStatue = st.key;
  st.group.add(m);
  st.rig = rig; st.who = who; st.dressed = L;
  return rig;
}

function setPlate(st, name) {
  if (!st.plate || typeof document === 'undefined') return;
  const old = st.plate.material.map; st.plate.material.map = nameplateTexture(name, honoursLine(st.dressed)); st.plate.material.needsUpdate = true; old?.dispose?.();
}

/**
 * Build a First Consul statue.
 * opts: { key, x, y, z (ground level the pedestal stands on), yaw, scale, pedestal: true | false (false: stands on an
 *         existing pedestal, e.g. the Capitol bronze's), height (pedestal height), phys, zone }
 */
export function buildFirstConsulStatue(G, opts = {}) {
  const scene = opts.scene || G.scene;
  const M = mats();
  const group = new THREE.Group(); group.name = 'firstConsulStatue:' + (opts.key || 'statue');
  const ped = opts.pedestal !== false, H = opts.height ?? 2.0;
  const st = { G, key: opts.key || 'statue', group, scale: opts.scale ?? 1.42, figY: ped ? H : 0, look: opts.look || null, plate: null, collider: null };
  if (ped) {
    box(group, M.granite, -1.25, 0, -1.25, 1.25, 0.28, 1.25);
    box(group, M.marble, -1.02, 0.28, -1.02, 1.02, 0.46, 1.02);
    box(group, M.marble, -0.82, 0.46, -0.82, 0.82, H - 0.14, 0.82);
    box(group, M.marble, -0.95, H - 0.14, -0.95, 0.95, H, 0.95);
    box(group, M.gold, -0.84, 0.46, -0.84, 0.84, 0.50, 0.84);            // a gilt band round the foot of the die
    if (typeof document !== 'undefined') {
      st.plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.75 }));
      st.plate.position.set(0, 0.46 + (H - 0.6) * 0.55, 0.826); group.add(st.plate);
    }
    if (opts.phys?.addBox) st.collider = opts.phys.addBox(opts.x - 1.25, opts.y, opts.z - 1.25, opts.x + 1.25, opts.y + H, opts.z + 1.25, 'monument');
  } else if (typeof document !== 'undefined' && opts.plate !== false) {
    // the Capitol: the nameplate on the front (east) face of the bronze's own pedestal
    st.plate = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.75 }));
    st.plate.position.set(0, -(opts.plateDrop ?? 0.78), 0.905); group.add(st.plate);
  }
  group.position.set(opts.x, opts.y, opts.z); group.rotation.y = opts.yaw ?? 0;
  if (opts.zone) group.traverse((o) => { o.userData.zone = opts.zone; });
  buildFigure(st);
  setPlate(st, st.who.name);
  if (opts.zone) group.traverse((o) => { o.userData.zone = opts.zone; });
  scene.add(group);
  st.refresh = () => refreshStatue(st);
  return st;
}

function refreshStatue(st) {
  const who = firstConsulNow(st.G);
  const sig = JSON.stringify([who.name, statueLook(st.look || who.look, who.alma)]);
  if (sig === st.sig) return false;
  st.sig = sig;
  if (st.rig) { st.group.remove(st.rig.mesh); st.rig.mesh.geometry?.dispose?.(); }
  buildFigure(st);
  setPlate(st, who.name);
  const z = st.group.userData.zone; if (z) st.group.traverse((o) => { o.userData.zone = z; });
  if (st.zoneList && !st.zoneList.includes(st.rig.mesh)) st.zoneList.push(st.rig.mesh);
  return true;
}

// the Capitol statue (replacing the bronze) and one in the middle of every military school courtyard
export function placeFirstConsulStatues(G, { scene, cap, phys }) {
  const all = [];
  const capitol = buildFirstConsulStatue(G, { scene, key: 'capitol', x: cap.bronze.x, y: cap.bronze.y, z: cap.bronze.z, yaw: cap.bronze.yaw, scale: 1.36, pedestal: false, zone: 'in' });
  capitol.spot = { ...cap.bronze, where: "the Capitol's Statuary Corridor, on the bronze's pedestal" };
  all.push(capitol);
  for (const c of MILITARY_COURTYARDS) {
    const s = buildFirstConsulStatue(G, { scene, key: c.key, x: c.x, y: c.y, z: c.z, yaw: c.yaw, scale: 1.45, pedestal: true, height: 2.0, phys, zone: 'out' });
    s.spot = { ...c, where: c.name };
    all.push(s);
  }
  G.firstConsulStatues = all;
  G.refreshFirstConsulStatues = () => { for (const s of all) { try { s.refresh(); } catch (e) { console.warn('first consul statue', e); } } };
  return all;
}
