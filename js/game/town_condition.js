// JAP-106: visible town prosperity and decay, and poverty encampments.
// Each morning the town's economic health is read from the real game state: the treasury, wages against prices,
// the price of bread, employment, unrest in the state, how Main Street's shops are doing, and what the village, town
// and county actually spend on upkeep and relief (local_gov.js). The health moves gradually, so a town declines and
// recovers over weeks, and the streets show it in 3D:
//   prosperous: clean swept pavements, flower planters, warm lit lamps, fresh paint;
//   struggling: weathered, stained surfaces, litter and broken crates, lamps gone dark;
//   hard times: tents, tarpaulins, crates and a cold fire ring on the outskirts, where people with nowhere else live.
// State lives in G.career.s.townCondition (small numbers only), so it saves and loads with the career.
import { clamp, bus } from '../util.js';

const S = (G) => G?.career?.s;
const r3 = (x) => Math.round(x * 1000) / 1000;
const fin = (x, d) => (Number.isFinite(+x) ? +x : d);

// Esopus: the streets and the outskirts, in world coordinates (east bank downtown x 1130..1354, west bank x 884..1066)
const PROSPER_SPOTS = [[1145, 6.5], [1175, -6.5], [1205, 6.5], [1235, -6.5], [1265, 6.5], [950, 56.5], [990, 43.5], [1030, 56.5]];
const LITTER_SPOTS = [[1152, -8], [1190, 8.5], [1222, -7.5], [1258, 8], [1290, -8.5], [962, 44], [1010, 57], [1048, 43], [905, -56], [935, -43]];
const WEAR_SPOTS = [[1160, 0], [1210, 0], [1260, 0], [1300, 0], [970, 50], [1020, 50], [920, -50]];
const LAMP_SPOTS = [[1140, 9], [1180, -9], [1220, 9], [1260, -9], [1300, 9], [945, 59], [1005, 41]];
const CAMP_SPOTS = [[1378, 262], [1386, 270], [1370, 272], [1394, 258], [862, -272], [870, -280], [854, -266]];

function unrestOf(G) {
  const st = (G?.seed?.states || []).find((x) => x.n === 'Nieuw Oranje') || (G?.seed?.states || [])[0];
  let u = fin(st?.unrest, 15); if (u > 1.5) u /= 100; return clamp(u, 0, 1);
}

// 0..1 target health from the real economy
export function measureTown(G) {
  const s = S(G) || {}, E = s.eco || {};
  const treasury = fin(s.money?.treasury, 0) - fin(E.debt, 0);
  const wage = fin(E.wage, 1), cpi = fin(E.cpi, 100);
  const realWage = clamp(wage / Math.max(0.5, cpi / 100), 0, 2);
  const bread = fin(s.bread, fin(E.bread, 2));
  const breadReal = bread / Math.max(0.5, cpi / 100);           // bread price in wage terms
  const unemp = clamp(fin(E.unemp, 0.07), 0, 1);
  const shops = Object.values(s.town?.firms || {});
  const shopHealth = shops.length ? shops.reduce((a, f) => a + (f.open ? fin(f.health, 0.5) : 0), 0) / shops.length : fin(E.sec?.town?.out, 1) * 0.6;
  const unrest = unrestOf(G);
  const parts = {
    treasury: clamp(0.5 + treasury / 40000, 0, 1),
    wages: clamp(realWage / 1.3, 0, 1),
    bread: clamp(1.25 - breadReal / 2.2, 0, 1),
    jobs: clamp(1 - unemp / 0.2, 0, 1),
    shops: clamp(shopHealth, 0, 1),
    calm: 1 - unrest,
  };
  let target = parts.treasury * 0.12 + parts.wages * 0.2 + parts.bread * 0.16 + parts.jobs * 0.22 + parts.shops * 0.2 + parts.calm * 0.1;
  return { target: clamp(target, 0, 1), parts, unrest, unemp, bread };
}

export function townConditionOf(G) {
  const s = S(G); if (!s) return null;
  if (!s.townCondition || s.townCondition.v !== 1) {
    const m = measureTown(G);
    s.townCondition = { v: 1, day: s.day || 1, towns: { Esopus: { health: r3(m.target), hardship: r3(1 - m.target), camps: 0, band: '' } } };
  }
  return s.townCondition;
}

export const bandOf = (h) => (h >= 0.66 ? 'prosperous' : h >= 0.5 ? 'steady' : h >= 0.34 ? 'struggling' : 'hard times');

export async function townConditionDay(G) {
  const TC = townConditionOf(G); if (!TC) return;
  const s = S(G), t = TC.towns.Esopus, m = measureTown(G);
  let upkeep = 1;
  try { const LG = await import('./local_gov.js'); upkeep = LG.upkeepFunding(G); } catch (e) { }
  // upkeep money pulls the street toward its economic target faster when funded, and lets it slide when cut
  const target = clamp(m.target + (upkeep - 1) * 0.12, 0, 1);
  t.health = r3(clamp(t.health + (target - t.health) * 0.08, 0, 1));
  const unchecked = fin(s.streetPolice?.unchecked, 0);
  t.health = r3(clamp(t.health - unchecked * 0.004, 0, 1));
  t.hardship = r3(clamp((1 - t.health) * 0.6 + m.unemp / 0.2 * 0.25 + clamp(m.bread / 3, 0, 1) * 0.15 - (upkeep - 1) * 0.05, 0, 1));
  // encampments grow while hardship stays high and relief is thin; they clear slowly when times mend
  const want = t.hardship > 0.62 ? Math.min(CAMP_SPOTS.length, Math.round((t.hardship - 0.55) * 14 / Math.max(0.5, upkeep))) : t.hardship > 0.5 ? Math.min(2, t.camps || 0) : 0;
  t.camps = want > (t.camps || 0) ? (t.camps || 0) + 1 : want < (t.camps || 0) ? (t.camps || 0) - 1 : (t.camps || 0);
  const band = bandOf(t.health);
  if (band !== t.band) {
    if (t.band) G.career?.log?.('Esopus: the town looks ' + band + ' now.', 'town');
    t.band = band;
  }
  TC.day = s.day;
  dressTown(G).catch(() => { });
}

// ------------------------------------------------------------------ 3D dressing
const V = { group: null, key: '', three: null };
function mat(THREE, color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.opacity, opacity: o.opacity ?? 1 }); }

export async function dressTown(G) {
  if (!G?.scene || typeof document === 'undefined') return null;
  const TC = townConditionOf(G); if (!TC) return null;
  const t = TC.towns.Esopus;
  const key = [Math.round(t.health * 20), t.camps, t.band].join('|');
  if (V.group && V.key === key) return V.group;
  const THREE = V.three || (V.three = await import('three'));
  if (V.group) { G.scene.remove(V.group); V.group.traverse((o) => { o.geometry?.dispose?.(); }); }
  const g = new THREE.Group(); g.name = 'jap106-town-condition';
  const h = t.health, prosperity = clamp((h - 0.5) / 0.3, 0, 1), decay = clamp((0.55 - h) / 0.35, 0, 1);

  // prosperity: planters with flowers, swept clean paving stones
  const nP = Math.round(prosperity * PROSPER_SPOTS.length);
  for (let i = 0; i < nP; i++) {
    const [x, z] = PROSPER_SPOTS[i];
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.6), mat(THREE, 0x6b4a2e)); box.position.set(x, 0.4, z); g.add(box);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(THREE, 0x3f7a34)); leaf.scale.set(1.2, 0.7, 0.8); leaf.position.set(x, 0.8, z); g.add(leaf);
    for (let k = 0; k < 4; k++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(THREE, [0xd94b4b, 0xf2c14e, 0xe8e3f0, 0xd97ab5][(i + k) % 4])); fl.position.set(x - 0.35 + k * 0.23, 0.98, z + ((k % 2) - 0.5) * 0.25); g.add(fl); }
  }
  // lamps: warm and lit when prosperous, dim and broken when decayed
  LAMP_SPOTS.forEach(([x, z], i) => {
    const broken = decay > 0.3 && (i % 3 === 0 || decay > 0.7);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), mat(THREE, broken ? 0x3a332c : 0x1f2420, { metal: 0.5, rough: 0.6 })); post.position.set(x, 1.7, z); if (broken) post.rotation.z = 0.06; g.add(post);
    const warm = prosperity > 0.2 ? 0xffc978 : 0x8a7a5a;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), broken ? mat(THREE, 0x2a2a2a) : mat(THREE, warm, { emissive: warm, ei: 0.6 + prosperity * 0.9 })); head.position.set(x, 3.45, z); g.add(head);
  });
  // decay: weathered stains on the street and litter, broken crates
  const nW = Math.round(decay * WEAR_SPOTS.length);
  for (let i = 0; i < nW; i++) {
    const [x, z] = WEAR_SPOTS[i];
    const st = new THREE.Mesh(new THREE.CircleGeometry(2.2 + (i % 3) * 0.6, 12), mat(THREE, 0x3b3630, { opacity: 0.35 + decay * 0.3 })); st.rotation.x = -Math.PI / 2; st.position.set(x, 0.17, z); g.add(st);
  }
  const nL = Math.round(decay * LITTER_SPOTS.length);
  for (let i = 0; i < nL; i++) {
    const [x, z] = LITTER_SPOTS[i];
    for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), mat(THREE, k === 1 ? 0x9a8f78 : 0xbfb6a0)); p.rotation.set(-Math.PI / 2, 0, (i * 1.7 + k) % 3); p.position.set(x + k * 0.4 - 0.4, 0.18, z + ((k * 7 + i) % 5) * 0.18); g.add(p); }
    if (i % 2 === 0) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.45), mat(THREE, 0x7a6244)); c.rotation.set(0.2, i, 1.2); c.position.set(x + 0.9, 0.3, z - 0.3); g.add(c); }
  }
  // poverty encampments on the outskirts
  for (let i = 0; i < Math.min(t.camps || 0, CAMP_SPOTS.length); i++) {
    const [x, z] = CAMP_SPOTS[i];
    const cloth = [0x6d6a55, 0x5b5147, 0x707a6a, 0x7a6a52][i % 4];
    if (i % 3 === 2) {
      const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.8), mat(THREE, 0x3d4a5a)); tarp.position.set(x, 1.25, z); tarp.rotation.z = 0.35; g.add(tarp);
      for (const dx of [-1.1, 1.1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), mat(THREE, 0x4a3a2a)); pole.position.set(x + dx, 0.65, z); g.add(pole); }
    } else {
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 1.3, 1.5, 4), mat(THREE, cloth)); tent.rotation.y = Math.PI / 4 + i * 0.3; tent.position.set(x, 0.75, z); g.add(tent);
    }
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.5), mat(THREE, 0x6e5638)); crate.position.set(x + 1.6, 0.22, z + 0.4); crate.rotation.y = i; g.add(crate);
    if (i === 0) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 5, 10), mat(THREE, 0x2b2724)); ring.rotation.x = Math.PI / 2; ring.position.set(x + 0.4, 0.08, z + 1.9); g.add(ring); }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  G.scene.add(g); V.group = g; V.key = key;
  return g;
}

let started = false;
export function startTownCondition(G) {
  if (!S(G)) return;
  townConditionOf(G);
  setTimeout(() => { dressTown(G).catch((e) => console.warn('town condition dress', e)); }, 2500);
  if (started) return; started = true;
  bus.on('newday', () => setTimeout(() => { townConditionDay(G).catch((e) => console.warn('town condition', e)); }, 20));
}
