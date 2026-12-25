// JAP-105: the Capitol's memorial stone.
//  - the Rotunda's busts get sculpted marble faces (brow, eyes, nose, lips, chin, ears, carved hair);
//  - the Three Honored Statues in the Statuary Corridor (the First Consul, Anneliese Visscher, Ioan Merrick) are a
//    permanent memorial to the first government: they are the same in every playthrough and are never recarved;
//  - a solemn neoclassical mural of the First Consul on the corridor wall, subdued warm low lighting, a polished
//    marble floor that keeps soft reflections without a white blowout, a warm low-key glow on the gold laurels,
//    and the First Consul's Nieuw Oranje VII banner on a pole above and behind his statue;
//  - readable brass nameplates (full name and rank) under the military and academy wall portraits.
import * as THREE from 'three';
import { buildCharacter } from '../actors/rig.js';
import { recarveNiche } from './dressing.js';
import { oranje7Texture } from './furniture.js';
import { founderOf } from '../game/founder.js';

// the historical First Consul: a fixed canonical likeness, never swapped for whoever plays or holds the chair
export const FIRST_CONSUL_LOOK = Object.freeze([12619364, 2042436, 15263970, 4863784, 1.96, 1.07, 0, 6, 0, 4008472, 0, 2, 1.04, 0.96, 1.05, 1.08, 0.96, 0.96, 0.161]);
export const FIRST_CONSUL_NAME = 'Dominic Zachary Taylor';
// Anneliese Visscher: a beautiful woman with dark hair and blue eyes
export const ANNELIESE_LOOK = Object.freeze([0xe8c4a8, 0x2a3550, 0xf1ece2, 0x1b1310, 1.68, 0.96, 1, 4, 0, 0x2d5fa8, 0, 3, 0.96, 0.92, 1.0, 0.98, 1.04, 1.06, 0.34]);
// Ioan Merrick, from his own record in the world (tall, dark brown hair, grey-blue eyes, spectacles)
export const MERRICK_LOOK = Object.freeze([15782842, 6969918, 15787740, 3089176, 1.92, 1.18, 0, 0, 1, 4874352, 0, 0, 1.03, 0.96, 1.01, 1.04, 1.02, 1.04, 0.2048]);
const ANNELIESE_NPC = /^anneliese viss?[cs]?her$/i;

const marble = () => new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.42, metalness: 0.0 });

// ------------------------------------------------------------------ Rotunda busts with sculpted faces
function sculptedHead(variant) {
  const g = new THREE.Group();
  const M = marble(), M2 = new THREE.MeshStandardMaterial({ color: 0xdcd5c7, roughness: 0.5 });
  const fem = variant % 3 === 2;
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = false; m.receiveShadow = true; g.add(m); return m; };   // JAP-107: busts are small indoor marble, no shadow pass
  const S = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  // cranium and face
  add(S(0.128), M, 0, 0, 0, 0.92, 1.16, 1.0);
  add(S(0.1), M, 0, -0.045, 0.035, 0.86, 0.95, 0.92);                       // cheeks / jaw mass
  add(S(0.05), M, 0, -0.105, 0.045, fem ? 0.9 : 1.05, 0.62, 0.8);            // chin
  // brow ridge
  add(S(0.05), M, 0, 0.035, 0.1, 1.9, 0.32, 0.55);
  // eye sockets: recessed shadow, then the carved eyeball with a drilled pupil
  for (const sx of [-1, 1]) {
    add(S(0.03), M2, sx * 0.046, 0.012, 0.104, 1.15, 0.62, 0.45);
    add(S(0.017), M, sx * 0.046, 0.011, 0.116, 1.1, 0.75, 0.6);
    add(S(0.006), M2, sx * 0.046, 0.011, 0.13, 1, 1, 0.5);
    add(S(0.03), M, sx * 0.124, -0.005, 0.0, 0.28, 0.75, 0.5);              // ears
  }
  // nose: bridge, tip, nostrils
  add(new THREE.CylinderGeometry(0.011, 0.02, 0.07, 8), M, 0, -0.012, 0.118, 1, 1, 1, 0.25, 0, 0);
  add(S(0.02), M, 0, -0.046, 0.132, 1.0, 0.75, 0.9);
  // lips and philtrum
  add(S(0.026), M, 0, -0.074, 0.108, 1.25, 0.36, 0.55);
  add(S(0.026), M, 0, -0.088, 0.104, 1.15, 0.4, 0.55);
  // carved hair: a close classical crop, or a waved style drawn back for the women's busts
  const hair = new THREE.MeshStandardMaterial({ color: 0xe2dbcd, roughness: 0.62 });
  add(new THREE.SphereGeometry(0.134, 20, 12, 0, Math.PI * 2, 0, Math.PI * (fem ? 0.5 : 0.42)), hair, 0, 0.012, -0.012, 0.94, 1.12, 1.02);
  if (fem) for (const sx of [-1, 1]) add(S(0.05), hair, sx * 0.1, -0.02, -0.03, 0.55, 1.3, 0.9);
  if (variant % 3 === 1) { // a laurel on one bust in three
    const leaf = new THREE.SphereGeometry(0.014, 6, 4);
    for (let i = 0; i < 14; i++) { const a = Math.PI * (0.15 + 0.7 * i / 13); add(leaf, M2, Math.cos(a) * 0.125 * (i % 2 ? 1 : 1), 0.06 + Math.sin(a) * 0.02, Math.sin(a) * 0.12 - 0.02, 1.6, 0.5, 0.8, 0, -a, 0.4); }
  }
  return g;
}

export function dressRotundaBusts(scene, Y = 3) {
  const group = new THREE.Group(); group.name = 'rotundaSculptedBusts';
  let k = 0;
  for (let q = 0; q < 4; q++) {
    const a = q * Math.PI / 2 + Math.PI / 4;
    for (const da of [-0.33, 0.33]) {
      const b = a + da, x = Math.cos(b) * 9.9, z = Math.sin(b) * 9.9, ry = Math.atan2(-x, -z);
      const head = sculptedHead(k++);
      head.position.set(x, Y + 1.35, z); head.rotation.y = ry;
      head.scale.setScalar(1.04);            // sits just over the plain sphere so the blank head is covered
      head.userData.zone = 'in';
      group.add(head);
    }
  }
  group.traverse((o) => { o.userData.zone = 'in'; });
  scene.add(group);
  return group;
}

// ------------------------------------------------------------------ the Three Honored Statues
function plateTexture(name, line) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#c89a48'); g.addColorStop(0.5, '#e2bc6a'); g.addColorStop(1, '#9c7130');
  x.fillStyle = g; x.fillRect(0, 0, 512, 192);
  x.strokeStyle = '#5a3d14'; x.lineWidth = 8; x.strokeRect(10, 10, 492, 172);
  x.fillStyle = '#2a1c08'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 54; x.font = '700 ' + size + 'px Georgia, serif';
  while (x.measureText(name).width > 460 && size > 22) { size -= 2; x.font = '700 ' + size + 'px Georgia, serif'; }
  x.fillText(name, 256, 76);
  x.font = '600 34px Georgia, serif'; x.fillText(line, 256, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function brassPlate(w, h, name, line) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), new THREE.MeshStandardMaterial({ map: typeof document !== 'undefined' ? plateTexture(name, line) : null, color: typeof document !== 'undefined' ? 0xffffff : 0xc89a48, roughness: 0.34, metalness: 0.8 }));
  m.castShadow = false; m.receiveShadow = true; return m;
}

function liveMerrickLook(G) {
  const p = (G?.seed?.people || []).find((x) => /^(ioan|ion|jan) merrick$/i.test(x.name || ''));
  const npc = G?.cast?.list?.find?.((n) => /^(ioan|ion|jan) merrick$/i.test(n.name || ''));
  const L = (Array.isArray(npc?.look) && npc.look.length ? npc.look : null) || (Array.isArray(p?.look) && p.look.length ? p.look : null);
  return L ? L.slice() : MERRICK_LOOK.slice();
}

// update the existing Anneliese in place (never spawn another): dark hair, blue eyes
export function actualizeAnneliese(G) {
  const list = G?.cast?.list || [];
  let n = 0;
  for (const npc of list) {
    if (!npc || !ANNELIESE_NPC.test(String(npc.name || npc.p?.name || ''))) continue;
    if (npc._jap105Anneliese) continue;
    const L = Array.isArray(npc.look) ? npc.look.slice() : ANNELIESE_LOOK.slice();
    while (L.length < 19) L.push(ANNELIESE_LOOK[L.length]);
    L[3] = 0x1b1310; L[9] = 0x2d5fa8; L[6] = 1; L[8] = 0; if (L[7] == null || L[7] < 3) L[7] = 4;
    npc.look = L; npc._jap105Anneliese = true; n++;
    try { if (npc.rig) { for (let i = 0; i < (npc.geos || []).length; i++) { if (npc.geos[i] && npc.geos[i] !== npc.rig.mesh.geometry) npc.geos[i].dispose?.(); npc.geos[i] = null; } npc.rig.mesh.geometry = null; npc.lvl = -1; npc.setLevel?.(2); } } catch (e) { console.warn('anneliese', e); }
  }
  for (const p of G?.seed?.people || []) if (ANNELIESE_NPC.test(String(p.name || '')) && Array.isArray(p.look)) { p.look = p.look.slice(); p.look[3] = 0x1b1310; p.look[9] = 0x2d5fa8; p.look[6] = 1; }
  return n;
}

function honoredSideStatue(G, scene, spot, look, name, line, stone) {
  const L = look.slice(); L[29] = 0; L[22] = 0; L[31] = 0;
  const rig = buildCharacter(L, { seed: 7, material: stone, real: false });
  const m = rig.mesh; m.position.set(spot.x, spot.y, spot.z); m.rotation.set(0, spot.yaw, 0); m.scale.setScalar(1.08);
  const b = rig.bones;
  b.upperArmL.rotation.set(-0.2, 0, 0.12); b.foreArmL.rotation.set(-1.4, -0.4, 0); b.upperArmR.rotation.set(0.05, 0, -0.1); b.head.rotation.set(0.04, 0, 0);
  m.castShadow = true; m.userData.zone = 'in'; m.userData.honoredStatue = name;
  scene.add(m);
  const plate = brassPlate(1.1, 0.34, name, line);
  const fx = Math.sin(spot.yaw), fz = Math.cos(spot.yaw);
  plate.position.set(spot.x + fx * 0.62, spot.y - 0.62, spot.z + fz * 0.62); plate.rotation.y = spot.yaw;
  plate.userData.zone = 'in'; scene.add(plate);
  return { rig, plate };
}

export function sealHonoredStatues(G, scene, cap) {
  const spots = cap?.statues || [];
  if (spots.length < 2) return null;
  const stone = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.42, metalness: 0 });
  // remove the changeable niche figures and carve the two honored companions in their places
  for (const r of G.niche || []) if (r?.mesh) { r.mesh.visible = false; scene.remove(r.mesh); }
  const A = honoredSideStatue(G, scene, spots[0], ANNELIESE_LOOK, 'ANNELIESE VISSCHER', 'HONORED BY THE HOUSE', stone);
  const Mk = honoredSideStatue(G, scene, spots[1], liveMerrickLook(G), 'IOAN MERRICK', 'HONORED BY THE HOUSE', stone);
  G.honoredStatues = { anneliese: A, merrick: Mk, immutable: true };
  G.niche = [A.rig, Mk.rig];
  // any later attempt to recarve the niches (the Greatest) leaves the honored pair as they are
  G.rebuildNiche = () => {};
  Object.freeze?.(G.honoredStatues);
  return G.honoredStatues;
}

// First Consul statues: always the historical First Consul
export function sealFirstConsul(G) {
  for (const st of G.firstConsulStatues || []) {
    st.look = FIRST_CONSUL_LOOK.slice();
    st.refresh = () => false;
    if (st.plate && typeof document !== 'undefined') { const old = st.plate.material.map; st.plate.material.map = plateTexture(String(founderOf(G).name || 'The First Consul').toUpperCase(), 'FIRST CONSUL OF THE REPUBLIC'); st.plate.material.needsUpdate = true; old?.dispose?.(); }
  }
  // rebuild each figure once in the canonical likeness
  for (const st of G.firstConsulStatues || []) {
    try {
      if (st.rig) { st.group.remove(st.rig.mesh); }
      const L = FIRST_CONSUL_LOOK.slice(); while (L.length < 38) L.push(undefined);
      L[29] = 4; L[22] = 9; L[35] = 1; L[37] = 30;
      const rig = buildCharacter(L, { seed: 1, real: true });
      rig.mesh.position.set(0, st.figY, 0); rig.mesh.scale.setScalar(st.scale); rig.mesh.frustumCulled = false;
      const b = rig.bones;
      b.spine.rotation.set(-0.02, 0, 0); b.chest.rotation.set(-0.03, 0, 0); b.neck.rotation.set(-0.03, 0, 0); b.head.rotation.set(-0.06, 0, 0);
      b.upperArmL.rotation.set(0.02, 0, 0.07); b.upperArmR.rotation.set(0.02, 0, -0.07); b.foreArmL.rotation.set(-0.12, 0, 0); b.foreArmR.rotation.set(-0.12, 0, 0);
      rig.mesh.userData.firstConsulStatue = st.key;
      st.group.add(rig.mesh); st.rig = rig; st.who = { name: FIRST_CONSUL_NAME, look: FIRST_CONSUL_LOOK, player: false };
      const z = st.group.userData.zone; if (z) st.group.traverse((o) => { o.userData.zone = z; });
      if (st.zoneList && !st.zoneList.includes(rig.mesh)) st.zoneList.push(rig.mesh);
    } catch (e) { console.warn('honored first consul', e); }
  }
  G.refreshFirstConsulStatues = () => {};
}

// ------------------------------------------------------------------ Statuary Corridor mural, light, floor, laurels, banner
function muralTexture() {
  const W = 1024, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a3026'); g.addColorStop(0.55, '#4a3b2c'); g.addColorStop(1, '#2c241c');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // columns and a pediment, drawn in muted stone tones
  x.fillStyle = '#6b5b48'; x.fillRect(70, 120, 70, 420); x.fillRect(W - 140, 120, 70, 420);
  x.fillStyle = '#7a6852'; x.beginPath(); x.moveTo(40, 120); x.lineTo(W / 2, 30); x.lineTo(W - 40, 120); x.closePath(); x.fill();
  x.fillStyle = '#5a4a38'; x.fillRect(40, 540, W - 80, 40);
  // the First Consul, standing in army dress under the laurel, painted solemnly
  const cx = W / 2;
  x.fillStyle = '#6e1620'; x.beginPath(); x.moveTo(cx - 120, 540); x.lineTo(cx - 95, 300); x.quadraticCurveTo(cx, 270, cx + 95, 300); x.lineTo(cx + 120, 540); x.closePath(); x.fill();
  x.fillStyle = '#1a1516'; x.fillRect(cx - 40, 292, 80, 40);
  x.fillStyle = '#c49a6c'; x.fillRect(cx - 22, 250, 44, 50);
  x.beginPath(); x.ellipse(cx, 210, 52, 66, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3e2e22'; x.beginPath(); x.ellipse(cx, 168, 56, 30, 0, Math.PI, Math.PI * 2); x.fill();
  x.strokeStyle = '#c9a24a'; x.lineWidth = 9; x.beginPath(); x.ellipse(cx, 160, 62, 16, 0, Math.PI * 0.95, Math.PI * 2.05); x.stroke();
  x.fillStyle = '#c9a24a'; for (let i = 0; i < 5; i++) x.fillRect(cx - 12, 350 + i * 30, 24, 10);
  x.fillStyle = '#d9c08a'; x.textAlign = 'center'; x.font = '600 34px Georgia, serif'; x.fillText('DOMINIC ZACHARY TAYLOR', cx, 612);
  x.font = '500 24px Georgia, serif'; x.fillText('FIRST CONSUL OF THE REPUBLIC', cx, 470 + 0); x.fillStyle = '#d9c08a';
  // subdued vignette
  const v = x.createRadialGradient(cx, H / 2, H * 0.25, cx, H / 2, W * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,6,4,0.55)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function dressStatuaryCorridor(G, scene, cap) {
  const Y = 3, out = new THREE.Group(); out.name = 'statuaryCorridorHonors';
  const bx = cap?.bronze?.x ?? 23;
  // mural on the north wall (z = -5), facing into the corridor, behind the north niche
  if (typeof document !== 'undefined') {
    const tex = muralTexture();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.9, 0.08), new THREE.MeshStandardMaterial({ color: 0x8a6a34, roughness: 0.38, metalness: 0.7 }));
    frame.position.set(bx, Y + 5.6, -4.86); out.add(frame);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.08 }));
    m.position.set(bx, Y + 5.6, -4.81); out.add(m);
  }
  // subdued warm low lighting
  const warm = new THREE.PointLight(0xffc98a, 9, 11, 2); warm.position.set(bx, Y + 3.2, -2.6); out.add(warm);
  const warm2 = new THREE.PointLight(0xffc08a, 6, 9, 2); warm2.position.set(bx + 1.5, Y + 2.6, 2.2); out.add(warm2);
  // polished marble floor overlay: soft reflections kept, specular blowout held down by roughness and a warm tint
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 9.6), new THREE.MeshPhysicalMaterial({ color: 0xd8d0c2, roughness: 0.28, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.32, reflectivity: 0.35, envMapIntensity: 0.45, transparent: true, opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(24, Y + 0.012, 0); floor.receiveShadow = true; out.add(floor);
  // soften the corridor's own ceiling lights
  for (const a of G.lights?.anchors || []) if (a.room === 'corridor') { a.intensity = Math.min(a.intensity, 15); a.color = 0xffd9ad; }

  // laurel glow on every First Consul statue
  for (const st of G.firstConsulStatues || []) {
    const headY = (st.figY || 0) + 1.72 * (st.scale || 1.4);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2 * (st.scale || 1.4), 0.035, 8, 32), new THREE.MeshStandardMaterial({ color: 0xe8c36a, emissive: 0xffb454, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.3, transparent: true, opacity: 0.55 }));
    halo.rotation.x = Math.PI / 2; halo.position.set(0, headY + 0.3 * (st.scale || 1.4), 0.0);   // a crown of light over the head, not a ring round the face halo.name = 'laurelGlow';
    st.group.add(halo);
    const glow = new THREE.PointLight(0xffc070, 1.6, 2.4, 2); glow.position.set(0, headY + 0.1, 0.25); st.group.add(glow);
  }

  // Nieuw Oranje VII banner on a pole above and slightly behind the Capitol statue's head
  const capSt = G.firstConsulCapitol || (G.firstConsulStatues || []).find((s) => s.key === 'capitol');
  if (capSt && typeof document !== 'undefined') {
    const yaw = cap.bronze.yaw;                 // faces +x (east) when yaw = PI/2; behind is -x
    const back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const base = new THREE.Vector3(cap.bronze.x, cap.bronze.y, cap.bronze.z).addScaledVector(back, 0.75);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 6.2, 12), new THREE.MeshStandardMaterial({ color: 0xb08d3e, roughness: 0.3, metalness: 0.85 }));
    pole.position.set(base.x, Y + 3.1, base.z); out.add(pole);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), pole.material); finial.position.set(base.x, Y + 6.25, base.z); out.add(finial);
    const tex = oranje7Texture('Nieuw Oranje VII');
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06, 12, 1), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
    // hung from the pole, extending sideways (along z) so it reads from the front, its lower edge clear above the head
    flag.rotation.y = Math.PI / 2;
    const side = new THREE.Vector3(0, 0, 1);
    flag.position.set(base.x, Y + 5.55, base.z).addScaledVector(side, 0.9);
    out.add(flag);
    out.userData.banner = flag;
  }
  out.traverse((o) => { if (o.userData.zone == null) o.userData.zone = 'in'; });
  scene.add(out);
  return out;
}

// ------------------------------------------------------------------ brass nameplates under military / academy portraits
function plateLines(G, rank) {
  let name = '';
  try {
    const s = G?.career?.s;
    name = G?.isHead || s?.office === 'sov' ? (G?.seed?.you?.name || '') : (s?.headName || '');
  } catch (e) { name = ''; }
  return [name || 'The Commander-in-Chief', rank];
}

// portrait planes are separate meshes (B.extra) carrying canvas paintings; find them by their canvas size and
// by standing in the military / academy grounds (x > 520), then hang a brass plate just under each frame.
export function addPortraitPlates(G, scene) {
  if (typeof document === 'undefined') return null;
  const group = new THREE.Group(); group.name = 'portraitBrassPlates';
  const plates = [];
  scene.updateMatrixWorld(true);
  const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.geometry.type !== 'PlaneGeometry') return;
    const img = o.material?.map?.image; if (!img || !img.width) return;
    const w = img.width, h = img.height;
    const portrait = (w === 512 && h === 700) || (w === 384 && h === 512);
    if (!portrait) return;
    o.getWorldPosition(wp);
    if (wp.x < 520 || wp.z > -20 || wp.z < -260) return;
    o.getWorldQuaternion(wq); o.getWorldScale(ws);
    const prm = o.geometry.parameters || {};
    const pw = (prm.width || 1) * ws.x, ph = (prm.height || 1) * ws.y;
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(wq);
    const cinC = w === 512 && h === 700;
    const lines = cinC ? plateLines(G, 'Commander-in-Chief') : [wp.z < -89 && wp.z > -107 ? 'Commodore' : 'Professor', wp.x > 770 ? 'Naval Academy' : wp.x > 693 && wp.x < 723 ? 'Esopus University' : 'Military College'];
    const p = brassPlate(Math.min(1.3, Math.max(0.7, pw * 0.8)), Math.min(1.3, Math.max(0.7, pw * 0.8)) * 0.32, String(lines[0]).toUpperCase(), String(lines[1]).toUpperCase());
    p.position.copy(wp).addScaledVector(n, 0.035); p.position.y -= ph / 2 + 0.2;
    p.quaternion.copy(wq);
    p.userData.zone = o.userData.zone || 'out';
    group.add(p); plates.push({ mesh: p, portrait: o, cinC, lines });
  });
  scene.add(group);
  let sig = '';
  const update = () => {
    const l = plateLines(G, 'Commander-in-Chief'), s2 = l.join('|');
    if (s2 === sig) return; sig = s2;
    for (const p of plates) if (p.cinC) { const old = p.mesh.material.map; p.mesh.material.map = plateTexture(l[0].toUpperCase(), l[1].toUpperCase()); p.mesh.material.needsUpdate = true; old?.dispose?.(); }
  };
  G.portraitPlates = { group, plates, update };
  return G.portraitPlates;
}

export function installHonored(G, { scene, cap }) {
  const Y = 3;
  try { G.rotundaBusts = dressRotundaBusts(scene, Y); } catch (e) { console.warn('rotunda busts', e); }
  try { sealFirstConsul(G); } catch (e) { console.warn('seal first consul', e); }
  try { sealHonoredStatues(G, scene, cap); } catch (e) { console.warn('honored statues', e); }
  try { G.corridorHonors = dressStatuaryCorridor(G, scene, cap); } catch (e) { console.warn('corridor honors', e); }
  try { addPortraitPlates(G, scene); } catch (e) { console.warn('portrait plates', e); }
  try { actualizeAnneliese(G); } catch (e) { console.warn('anneliese', e); }
  // JAP-107: hide the Rotunda busts, corridor honors and brass plates when the player is far from them (they were drawn even 1000 m away)
  G.honoredCull = () => {
    const p = G.player?.body?.pos; if (!p) return;
    const near = (g, d) => { if (!g) return; let cx = 0, cz = 0, n = 0; if (!g.userData._cullC) { g.updateMatrixWorld(true); const v = new THREE.Vector3(); g.traverse((o) => { if (o.isMesh) { o.getWorldPosition(v); cx += v.x; cz += v.z; n++; } }); g.userData._cullC = n ? [cx / n, cz / n] : [g.position.x, g.position.z]; } const c = g.userData._cullC; g.visible = (p.x - c[0]) ** 2 + (p.z - c[1]) ** 2 < d * d; };
    near(G.rotundaBusts, 180); near(G.corridorHonors, 180); near(G.portraitPlates?.group, 180);
  };
  G.honoredTick = () => { try { actualizeAnneliese(G); } catch (e) {} try { G.honoredCull(); } catch (e) {} };
  return true;
}
