// VENUS-INTERIORS: Lazy-built, 100% disposable walk-in interiors for Fort Steadfast,
// Esopus Navy Yard, and the Air Force Academy.
// Modelled on stadiuminterior.js: built on demand at an off-map anchor (-2600, 0.15, -1800)
// and fully disposed (geometries, materials, textures, lights, colliders, rooms, spots) on exit.
// Zero Math.random(); every interior has a clear 'Step Outside' spot + Esc exit and calls ui.endTalk().
import * as THREE from 'three';
import { sleep, el } from '../util.js';
import { FORT, BLOCKS as FORT_BLOCKS } from './fortsteadfast.js';
import { NAVY_YARD } from './navyyard.js';
import { AF } from './afacademy.js';
import { UNITS } from '../game/commands.js';
import {
  bx, createBuilder, woodPlankTex, tileFloorTex, concreteFloorTex,
  tacticalMapTex, blueprintTex, boardTex,
  addPendantLamp, addExitDoor, addWindow,
  addBunk, addFootlocker, addWallLocker, addDesk, addChair, addReadyChair,
  addFilingCabinet, addMessTable, addServingLine, addDraftingTable,
  addRadioConsole, addDryDockConsole, addRifleRack, addArmoryCage,
  addLatrineBay, addFlagStand, addCrateStack, addRopeBarrel,
} from './furniture_kit.js';
import {
  preloadInteriorModels, isInteriorModelReady, createInteriorModel, releaseInteriorModels,
  startInteriorModelPreload, whenInteriorModelReady, interiorIdle,
} from './interior_models.js';

export const BASE_INT_ORIGIN = { x: -2600, y: 0.15, z: -1800 };
const OX = BASE_INT_ORIGIN.x;
const Y0 = BASE_INT_ORIGIN.y;
const OZ = BASE_INT_ORIGIN.z;

let activeVisit = null;

// ------------------------------------------------------------------ Exterior entry spots

// Door coordinates from MARS (0b7081c): each entry spot sits centred on its doorway, just outside the door,
// with a small radius so the nearer prompt wins at the door while the existing command-post prompt (1.4-1.6 m out) still wins further out.
// out = outward direction from the door; the player is put back at the door, 1.3 m outside, facing away from the building.
const DOOR_SPOTS = [
  // Fort Steadfast (doors face -z)
  { key: 'baseint:fort_hq', archetype: 'fort_hq', door: [470, 124], out: [0, -1], title: 'Fort Steadfast · Post Headquarters', sub: 'Operations Floor, Briefing Room & Commander\u2019s Office', label: 'Enter Fort Steadfast Post Headquarters (Operations & Briefing Room)', room: 'fort' },
  { key: 'baseint:fort_ranger', archetype: 'fort_barracks', unit: 'ranger', door: [410, 118], out: [0, -1], room: 'fort' },
  { key: 'baseint:fort_sf', archetype: 'fort_barracks', unit: 'sf', door: [410, 140], out: [0, -1], room: 'fort' },
  { key: 'baseint:fort_airborne', archetype: 'fort_barracks', unit: 'airborne', door: [410, 160], out: [0, -1], room: 'fort' },
  { key: 'baseint:fort_sapper', archetype: 'fort_armory', unit: 'sapper', door: [530, 118], out: [0, -1], title: 'Fort Steadfast · Post Armory', sub: 'Security Cage, Rifle Racks & Ordnance Vault', label: 'Enter Fort Steadfast Armory (Rifle Racks & Security Cage)', room: 'fort' },
  { key: 'baseint:fort_marine', archetype: 'fort_barracks', unit: 'marine', door: [530, 140], out: [0, -1], room: 'fort' },
  { key: 'baseint:fort_raider', archetype: 'fort_barracks', unit: 'raider', door: [530, 160], out: [0, -1], room: 'fort' },
  { key: 'baseint:fort_line_army', archetype: 'fort_mess', unit: 'line_army', door: [470, 150], out: [0, -1], title: 'Fort Steadfast · Post Mess Hall', sub: 'Main Dining Hall & Serving Line', label: 'Enter Fort Steadfast Mess Hall (Dining Hall & Serving Line)', room: 'fort' },
  { key: 'baseint:fort_chapel', archetype: 'fort_chapel', door: [404, 61], out: [0, -1], title: 'Fort Steadfast · Post Chapel', sub: 'Nave, Pews & Chaplain\u2019s Lectern', label: 'Enter the Post Chapel', room: 'fort' },
  // Esopus Navy Yard (doors face -z)
  { key: 'baseint:navy_hq', archetype: 'navy_hq', door: [835, 84], out: [0, -1], title: 'Esopus Navy Yard · Commandant HQ & Shipwright Office', sub: 'Shipwright Drafting Room, Quarterdeck Office & Dry-Dock Control', label: 'Enter Navy Yard HQ (Shipwright Offices & Dry-Dock Control)', room: 'navyyard' },
  { key: 'baseint:navy_raider', archetype: 'navy_shipwright', unit: 'raider', naval: true, door: [728, 116], out: [0, -1], title: 'Esopus Navy Yard · Rigging & Sail Loft', sub: 'Shipwright Drafting Tables, Rope Barrels & Foreman Desk', label: 'Enter Rigging & Sail Loft (Shipwright Drafting Tables)', room: 'navyyard' },
  { key: 'baseint:navy_marine', archetype: 'fort_armory', unit: 'marine', naval: true, door: [766, 116], out: [0, -1], title: 'Esopus Navy Yard · Naval Ordnance & Marine Armory', sub: 'Security Cage, Rifle Racks & Shell Crates', label: 'Enter Naval Ordnance & Marine Armory', room: 'navyyard' },
  { key: 'baseint:navy_sub', archetype: 'navy_quarters', unit: 'sub', naval: true, door: [804, 116], out: [0, -1], room: 'navyyard' },
  { key: 'baseint:navy_line_navy', archetype: 'navy_quarters', unit: 'line_navy', naval: true, door: [842, 116], out: [0, -1], room: 'navyyard' },
  // Air Force Academy
  { key: 'baseint:af_hq', archetype: 'af_ready_room', door: [802, -386], out: [-1, 0], title: 'Air Force Academy · Wing HQ & Ready Room', sub: 'Pilots\u2019 Ready Room, Flight-Planning Tables & Gear Lockers', label: 'Enter Air Force Academy HQ (Ready Room, Flight Planning & Lockers)', room: 'af:grounds' },
  { key: 'baseint:af_cadet_wing', archetype: 'af_cadet_wing', door: [773, -419], out: [0, 1], title: 'Air Force Academy · Cadet Wing', sub: 'Cadet Squadron Quarters, Study Desks & Flight Lockers', label: 'Enter Air Force Academy Cadet Wing (Quarters & Lockers)', room: 'af:grounds' },
  { key: 'baseint:af_academic', archetype: 'af_ready_room', focus: 'planning', door: [761, -354], out: [0, -1], title: 'Air Force Academy · Flight-Planning & Navigation Hall', sub: 'Flight-Planning Tables, Tactical Airspace Board & Ready Room', label: 'Enter Aeronautics & Flight-Planning Hall', room: 'af:grounds' },
  { key: 'baseint:af_academic_e', archetype: 'af_ready_room', focus: 'planning', door: [785, -354], out: [0, -1], title: 'Air Force Academy · Flight-Planning & Navigation Hall', sub: 'Flight-Planning Tables, Tactical Airspace Board & Ready Room', label: 'Enter Aeronautics & Flight-Planning Hall (east wing)', room: 'af:grounds' },  // Republic Airfield (MARS b393ef0 doors). Hangars 1-3 are open bays with the aircraft inside: no lazy interior.
  { key: 'baseint:airfield_tower', archetype: 'airfield_tower', door: [631, -457], out: [-1, 0], title: 'Republic Airfield · Control Tower', sub: 'Ground-Floor Ops Desk & Tower Cab', label: 'Enter the Control Tower (Ops Desk & Tower Cab)', room: 'af:airfield' },
  { key: 'baseint:airfield_ops', archetype: 'airfield_ops', door: [664, -458.5], out: [0, -1], title: 'Republic Airfield · Operations & Briefing', sub: 'Briefing Room, Flight Planning, Weather Board & Pilot Lockers', label: 'Enter Airfield Operations & Briefing', room: 'af:airfield' },
];

export function getBaseInteriorSpots() {
  const list = [];
  for (const d of DOOR_SPOTS) {
    const [dx, dz] = d.door, [ox, oz] = d.out;
    const U = d.unit ? (UNITS[d.unit] || { n: d.unit }) : null;
    let title = d.title, sub = d.sub, label = d.label;
    if (!title && d.archetype === 'fort_barracks') {
      title = U.n + ' Barracks'; sub = 'Squad Bay, Footlockers & Latrine'; label = 'Enter ' + U.n + ' Barracks (Bunks, Lockers & Latrine)';
    } else if (!title && d.archetype === 'navy_quarters') {
      const b = (NAVY_YARD.blocks || []).find((q) => q.k === d.unit);
      title = U.n + ' · ' + (b?.sub || 'Quarters'); sub = 'Sailors\u2019 Berthing Bay, Crew Mess & Head'; label = 'Enter ' + (b?.sub || 'Quarters') + ' (Sailors\u2019 Quarters & Mess)';
    }
    list.push({
      kind: 'baseint', key: d.key, archetype: d.archetype, unit: d.unit, naval: !!d.naval, focus: d.focus,
      title, sub, label,
      x: dx + ox * 0.7, y: 1.0, z: dz + oz * 0.7, r: 1.25, room: d.room,
      door: { x: dx, z: dz, ox, oz },
    });
  }
  // Dry-dock control station on the north quay (no building door; kept clear of navyyard:drydock and the derrick crane)
  list.push({
    kind: 'baseint', key: 'baseint:navy_drydock_ctrl', archetype: 'navy_hq', focus: 'drydock',
    title: 'Graving Drydock No. 1 · Control Room',
    sub: 'Caisson & Pump Console, Shipwright Office & Yard Command',
    x: 726.0, y: 1.0, z: NAVY_YARD.drydock.z0 - 2.6, r: 1.5, room: 'navyyard',
    label: 'Enter Dry-Dock Control Room (Pump Console & Shipwright Office)',
  });
  return list;
}

// Command posts that stood outside a door now live inside that building, at a duty desk, so each outdoor door
// carries only its Enter prompt (no overlapping prompts). The indoor spot is the same spot object, so it runs the
// same handler (commandPostSheet for 'cmdpost', useNavyYardSpot for the Yard Commandant's quarterdeck).
const MOVED_POSTS = {
  'baseint:fort_hq': 'fort:post:pathfinder',
  'baseint:fort_ranger': 'fort:post:ranger',
  'baseint:fort_sf': 'fort:post:sf',
  'baseint:fort_airborne': 'fort:post:airborne',
  'baseint:fort_sapper': 'fort:post:sapper',
  'baseint:fort_marine': 'fort:post:marine',
  'baseint:fort_raider': 'fort:post:raider',
  'baseint:fort_line_army': 'fort:post:line_army',
  'baseint:navy_hq': 'navyyard:quarterdeck',
  'baseint:navy_raider': 'navyyard:post:raider',
  'baseint:navy_marine': 'navyyard:post:marine',
  'baseint:navy_sub': 'navyyard:post:sub',
  'baseint:navy_line_navy': 'navyyard:post:line_navy',
};
const movedPosts = new Map();   // interior key -> the outdoor spot object taken off the door

function moveDoorPostsInside(B) {
  if (!Array.isArray(B?.spots)) return;
  for (const [intKey, postKey] of Object.entries(MOVED_POSTS)) {
    const i = B.spots.findIndex((s) => s && s.key === postKey);
    if (i >= 0) movedPosts.set(intKey, B.spots.splice(i, 1)[0]);
  }
}

// Duty desk just inside the entrance, on the right-hand side, clear of the Step Outside spot and the other props.
const DUTY_DESK = { x: 4.6, z: -5.3 };
function addIndoorDutyPost(B, addCol, sp, spec) {
  const post = movedPosts.get(sp.key);
  if (!post || !spec || !Array.isArray(spec.spots)) return;
  const { x, z } = DUTY_DESK;
  addDesk(B, x, z, Math.PI, { w: 1.5, d: 0.76, mat: 'woodMid' });
  addChair(B, x + 1.15, z + 0.1, -Math.PI / 2);
  addCol(x - 0.8, 0, z - 0.42, x + 0.8, 0.82, z + 0.42);
  const naval = !!sp.naval || sp.room === 'navyyard';
  const title = post.kind === 'navyyard' ? 'QUARTERDECK  ·  OOD DESK' : 'DUTY DESK  ·  ORDERLY ROOM';
  B.addPlane(1.3, 0.42, boardTex(title, [post.kind === 'navyyard' ? 'Yard orders & watch bill' : 'Report to the duty officer'], { bg: naval ? '#16283a' : '#2a2016', size: 40 }), x, 1.95, z + 0.02, Math.PI);
  spec.spots.push({
    ...post,
    x: OX + x, y: Y0 + 1.0, z: OZ + z - 1.15, r: 1.2,
    indoorDuty: true, outdoor: { x: post.x, z: post.z },
  });
}

export function registerBaseInteriorSpots(B, out) {
  const spots = getBaseInteriorSpots();
  for (const sp of spots) B.spot(sp);
  moveDoorPostsInside(B);
  startInteriorModelPreload(USED_INTERIOR_MODELS);
  if (out) out.baseInteriorSpots = spots;
  return spots;
}

// ------------------------------------------------------------------ Common room shell builder

function buildShell(B, addCol, { x0, x1, z0, z1, H, floorMat, wallMat = 'plaster', wainscotMat = 'wainscot', beamCount = 4 }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  B.pushGeo(floorMat, bx(w, 0.2, d, cx, -0.1, cz));
  B.pushGeo('ceiling', bx(w + 0.4, 0.24, d + 0.4, cx, H + 0.12, cz));
  for (let i = 1; i <= beamCount; i++) {
    const bz = z0 + (d * i) / (beamCount + 1);
    B.pushGeo('beam', bx(w - 0.1, 0.22, 0.18, cx, H - 0.11, bz));
  }
  B.pushGeo(wallMat, bx(w + 0.4, H, 0.36, cx, H / 2, z0 - 0.18));
  B.pushGeo(wallMat, bx(w + 0.4, H, 0.36, cx, H / 2, z1 + 0.18));
  B.pushGeo(wallMat, bx(0.36, H, d + 0.4, x0 - 0.18, H / 2, cz));
  B.pushGeo(wallMat, bx(0.36, H, d + 0.4, x1 + 0.18, H / 2, cz));
  const wh = 1.12;
  B.pushGeo(wainscotMat, bx(w, wh, 0.06, cx, wh / 2, z0 + 0.03));
  B.pushGeo(wainscotMat, bx(w, wh, 0.06, cx, wh / 2, z1 - 0.03));
  B.pushGeo(wainscotMat, bx(0.06, wh, d, x0 + 0.03, wh / 2, cz));
  B.pushGeo(wainscotMat, bx(0.06, wh, d, x1 - 0.03, wh / 2, cz));
  for (const ty of [wh + 0.04, H - 0.08]) {
    B.pushGeo('trim', bx(w, 0.09, 0.09, cx, ty, z0 + 0.045));
    B.pushGeo('trim', bx(w, 0.09, 0.09, cx, ty, z1 - 0.045));
    B.pushGeo('trim', bx(0.09, 0.09, d, x0 + 0.045, ty, cz));
    B.pushGeo('trim', bx(0.09, 0.09, d, x1 - 0.045, ty, cz));
  }
  // The floor slab is drawn, but the interiors sit far off the terrain, so without a floor collider the player
  // falls through it. Top of the slab is local y 0 (world Y0), the level the spawn point uses.
  addCol(x0 - 0.4, -0.2, z0 - 0.4, x1 + 0.4, 0, z1 + 0.4);
  addCol(x0 - 0.4, 0, z0 - 0.4, x1 + 0.4, H, z0);
  addCol(x0 - 0.4, 0, z1, x1 + 0.4, H, z1 + 0.4);
  addCol(x0 - 0.4, 0, z0, x0, H, z1);
  addCol(x1, 0, z0, x1 + 0.4, H, z1);
}

function buildPartitionZ(B, addCol, x0, x1, z, H, doorX0, doorX1, wallMat = 'plaster') {
  const th = 0.24;
  if (doorX0 > x0 + 0.1) {
    const w = doorX0 - x0;
    B.pushGeo(wallMat, bx(w, H, th, x0 + w / 2, H / 2, z));
    addCol(x0, 0, z - th / 2, doorX0, H, z + th / 2);
  }
  if (x1 > doorX1 + 0.1) {
    const w = x1 - doorX1;
    B.pushGeo(wallMat, bx(w, H, th, doorX1 + w / 2, H / 2, z));
    addCol(doorX1, 0, z - th / 2, x1, H, z + th / 2);
  }
  const dw = doorX1 - doorX0, dcx = (doorX0 + doorX1) / 2;
  B.pushGeo(wallMat, bx(dw + 0.04, H - 2.25, th, dcx, 2.25 + (H - 2.25) / 2, z));
  B.pushGeo('trim', bx(0.10, 2.28, th + 0.06, doorX0 + 0.04, 1.14, z));
  B.pushGeo('trim', bx(0.10, 2.28, th + 0.06, doorX1 - 0.04, 1.14, z));
  B.pushGeo('trim', bx(dw + 0.14, 0.10, th + 0.08, dcx, 2.26, z));
}

function buildPartitionX(B, addCol, x, z0, z1, H, doorZ0, doorZ1, wallMat = 'plaster') {
  const th = 0.24;
  if (doorZ0 > z0 + 0.1) {
    const d = doorZ0 - z0;
    B.pushGeo(wallMat, bx(th, H, d, x, H / 2, z0 + d / 2));
    addCol(x - th / 2, 0, z0, x + th / 2, H, doorZ0);
  }
  if (z1 > doorZ1 + 0.1) {
    const d = z1 - doorZ1;
    B.pushGeo(wallMat, bx(th, H, d, x, H / 2, doorZ1 + d / 2));
    addCol(x - th / 2, 0, doorZ1, x + th / 2, H, z1);
  }
  const dd = doorZ1 - doorZ0, dcz = (doorZ0 + doorZ1) / 2;
  B.pushGeo(wallMat, bx(th, H - 2.25, dd + 0.04, x, 2.25 + (H - 2.25) / 2, dcz));
  B.pushGeo('trim', bx(th + 0.06, 2.28, 0.10, x, 1.14, doorZ0 + 0.04));
  B.pushGeo('trim', bx(th + 0.06, 2.28, 0.10, x, 1.14, doorZ1 - 0.04));
  B.pushGeo('trim', bx(th + 0.08, 0.10, dd + 0.14, x, 2.26, dcz));
}


// ------------------------------------------------------------------ Sketchfab furniture models (VENUS-MODELS)
// A loaded model replaces its procedural prop immediately. Otherwise the procedural prop is recorded by the
// builder wrapper, and only that prop is removed when its model arrives. Colliders never change during a swap.
const M_BUNK = 'military-bunk-bed';
const M_RACK = 'olive-gun-rack';
const M_DESK = 'executive-desk';
const M_CHAIR = 'office-chair-modern';
const M_PODIUM = 'debate-podium';
const M_CHAMBER = 'desk-bank-teller';
const M_MESS = 'school-cafeteria-table';
const M_PEW = 'church-pew';
const M_ALTAR = 'san-fermo-s-cathedral-altar';
const M_CCTV = 'cctv-console';
const M_RADIO = 'military-radio-ra-801-mt';
const MODELS_BY_ARCHETYPE = {
  fort_hq: [M_DESK, M_CHAIR, M_PODIUM, M_RADIO],
  fort_barracks: [M_BUNK],
  fort_mess: [M_MESS],
  fort_armory: [M_RACK],
  navy_hq: [M_DESK, M_CHAIR, M_CCTV, M_RADIO],
  navy_shipwright: [M_CHAMBER, M_CHAIR],
  navy_quarters: [M_BUNK, M_MESS],
  af_ready_room: [M_PODIUM, M_CCTV, M_RADIO],
  af_cadet_wing: [M_BUNK],
  fort_chapel: [M_PEW, M_ALTAR, M_PODIUM],
  airfield_tower: [M_CCTV, M_RADIO],
  airfield_ops: [M_PODIUM, M_CCTV, M_RADIO],
};
const USED_INTERIOR_MODELS = [...new Set(Object.values(MODELS_BY_ARCHETYPE).flat())];
// Facing corrections (radians). The bunk runs along z in its file; the gun rack opens toward -x.
const FACE = { bunk: Math.PI / 2, rack: -Math.PI / 2, desk: 0, chair: 0, podium: 0, chamber: 0, mess: 0, pew: 0, altar: 0, cctv: 0, radio: 0 };
const ALTAR_SCALE = 0.56;   // cathedral altar is 5.2 m tall; the chapel ceiling is 3.5 m
let pendingModels = [];
const ready = (slug) => isInteriorModelReady(slug);
const placement = (slug, x, z, ry = 0, o = {}) => ({ slug, x, y: o.y || 0, z, ry, scale: o.scale || 1, inst: true, tabletop: !!o.tabletop });

const builderStates = new WeakMap();

function createInteriorBuilder(root) {
  const raw = createBuilder(root);
  const B = { ...raw };
  const st = { current: null, swaps: new Map(), buckets: new Map(), instances: new Map(), floors: [] };
  builderStates.set(B, st);
  st.swap = (slug) => {
    if (!st.swaps.has(slug)) st.swaps.set(slug, { slug, placements: [], ranges: [], instances: [], planes: [] });
    return st.swaps.get(slug);
  };
  B.pushGeo = (key, g) => {
    if (!g) return raw.pushGeo(key, g);
    let b = st.buckets.get(key);
    if (!b) { b = { count: 0, hidden: 0, mesh: null }; st.buckets.set(key, b); }
    const count = g.index ? g.index.count : g.attributes.position.count;
    if (st.current) st.swap(st.current).ranges.push({ b, start: b.count, count });
    b.count += count;
    if (key.startsWith('floor')) {
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox;
      st.floors.push({ x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, y: bb.max.y });
    }
    return raw.pushGeo(key, g);
  };
  B.addInstance = (key, proto, matKey, ...args) => {
    let ig = st.instances.get(key);
    if (!ig) { ig = { matKey, count: 0, hidden: 0, mesh: null }; st.instances.set(key, ig); }
    if (st.current) st.swap(st.current).instances.push({ ig, index: ig.count });
    ig.count++;
    return raw.addInstance(key, proto, matKey, ...args);
  };
  B.addPlane = (...args) => {
    const mesh = raw.addPlane(...args);
    if (st.current) st.swap(st.current).planes.push(mesh);
    return mesh;
  };
  // createBuilder.finalize appends merged buckets first, then instance groups, in insertion order.
  B.finalize = () => {
    const before = new Set(root.children);
    const result = raw.finalize();
    const added = root.children.filter((c) => !before.has(c));
    let k = 0;
    for (const [key, b] of st.buckets) {
      if (!raw.getMat(key) || !b.count) continue;
      b.mesh = added[k++] || null;
    }
    for (const ig of st.instances.values()) {
      if (!raw.getMat(ig.matKey) || !ig.count) continue;
      ig.mesh = added[k++] || null;
    }
    return result;
  };
  return B;
}

function replaceProp(B, slug, placements, procedural) {
  const list = Array.isArray(placements) ? placements : [placements];
  if (ready(slug)) { pendingModels.push(...list); return; }
  const st = builderStates.get(B);
  if (!st) { if (procedural) procedural(); return; }
  const s = st.swap(slug);
  s.placements.push(...list);
  const previous = st.current;
  st.current = slug;
  try { if (procedural) procedural(); } finally { st.current = previous; }
}

function mBunk(B, x, z, ry = 0, blanketKey = 'blanket', frameKey = 'steelDark') {
  replaceProp(B, M_BUNK, placement(M_BUNK, x, z, ry + FACE.bunk), () => addBunk(B, x, z, ry, blanketKey, frameKey));
}
function mRifleRack(B, x, z, ry = 0) {
  replaceProp(B, M_RACK, placement(M_RACK, x, z, ry + FACE.rack), () => addRifleRack(B, x, z, ry));
}
function mChair(B, x, z, ry = 0, matKey = 'woodDark') {
  replaceProp(B, M_CHAIR, placement(M_CHAIR, x, z, ry + FACE.chair), () => addChair(B, x, z, ry, matKey));
}
// The desk and its chair swap independently as each model finishes loading.
function mDeskModel(B, slug, x, z, ry = 0, opts = {}, chairSide = 1, chairDistance = 0.66) {
  replaceProp(B, slug, placement(slug, x, z, ry), () => addDesk(B, x, z, ry, { ...opts, chair: false }));
  if (opts.chair !== false) {
    const cx = x + chairSide * chairDistance * Math.sin(ry), cz = z + chairSide * chairDistance * Math.cos(ry);
    const cry = chairSide > 0 ? ry + Math.PI : ry;
    mChair(B, cx, cz, cry, opts.chairMat || 'woodDark');
  }
}
// Keep the original fallback chair side and position for the executive desk.
function mDesk(B, x, z, ry = 0, opts = {}) {
  mDeskModel(B, M_DESK, x, z, ry, opts);
}
function mChamberDesk(B, x, z, ry = 0, opts = {}) {
  // The teller desk's knee space and drawers are on its local -z side.
  mDeskModel(B, M_CHAMBER, x, z, ry, opts, -1, 0.90);
}
function mMessTable(B, x, z, ry = 0, len = 3.2) {
  replaceProp(B, M_MESS, placement(M_MESS, x, z, ry + FACE.mess), () => addMessTable(B, x, z, ry, len));
}
function mRadio(B, x, z, ry, y) {
  replaceProp(B, M_RADIO, placement(M_RADIO, x, z, ry + FACE.radio, { y, tabletop: true }), null);
}

function groundPlacements(st, list) {
  for (const p of list) {
    if (p.tabletop) continue;
    let floor = 0;
    for (const f of st.floors) {
      if (p.x >= f.x0 && p.x <= f.x1 && p.z >= f.z0 && p.z <= f.z1) floor = Math.max(floor, f.y);
    }
    p.y += floor;
  }
}

function hideProcedural(s) {
  const changed = new Set();
  for (const r of s.ranges) {
    const mesh = r.b.mesh;
    if (!mesh) continue;
    const pos = mesh.geometry.attributes.position;
    const x = pos.getX(r.start), y = pos.getY(r.start), z = pos.getZ(r.start);
    for (let i = r.start; i < r.start + r.count; i++) pos.setXYZ(i, x, y, z);
    changed.add(pos);
    r.b.hidden += r.count;
    if (r.b.hidden >= r.b.count) mesh.visible = false;
  }
  for (const a of changed) a.needsUpdate = true;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const it of s.instances) {
    const mesh = it.ig.mesh;
    if (!mesh) continue;
    mesh.setMatrixAt(it.index, zero);
    mesh.instanceMatrix.needsUpdate = true;
    it.ig.hidden++;
    if (it.ig.hidden >= it.ig.count) mesh.visible = false;
  }
  for (const p of s.planes) p.visible = false;
}

async function modelGroup(slug, pls) {
  return createInteriorModel(slug, pls, { instancing: pls.length > 1 });
}

async function attachInteriorModels(built) {
  const list = pendingModels;
  pendingModels = [];
  built.modelGroups = [];
  if (!list.length) return;
  const bySlug = new Map();
  for (const p of list) { if (!bySlug.has(p.slug)) bySlug.set(p.slug, []); bySlug.get(p.slug).push(p); }
  const groups = [];
  for (const [slug, pls] of bySlug) {
    const g = await modelGroup(slug, pls);
    if (g) groups.push(g);
  }
  if (built.disposed) { for (const g of groups) releaseInteriorModels(g); return; }
  built.modelGroups = groups;
  for (const g of groups) built.root.add(g);
}

// Swap only the furniture whose model has just arrived. The room, interaction spots and colliders stay as they are.
function swapWhenModelsArrive(G, visit) {
  const built = visit.built;
  for (const s of built.swaps || []) {
    whenInteriorModelReady(s.slug).then(async (ok) => {
      if (!ok || built.disposed || activeVisit !== visit) return;
      const g = await modelGroup(s.slug, s.placements);
      if (!g) return;
      await interiorIdle();
      if (built.disposed || activeVisit !== visit) { releaseInteriorModels(g); return; }
      try {
        if (G.R?.r?.compile && G.camera) {
          // Attach under the room so lights and parent transforms are the ones used when rendering.
          built.root.add(g);
          built.root.updateMatrixWorld(true);
          G.R.r.compile(g, G.camera, G.scene);
        } else built.root.add(g);
      } catch (_) {
        if (g.parent !== built.root) built.root.add(g);
      }
      hideProcedural(s);
      built.modelGroups.push(g);
      built.modelsPending = (built.modelsPending || []).filter((m) => m !== s.slug);
    }).catch((e) => console.warn('[interior_models] swap failed', s.slug, e?.message || e));
  }
}

// ------------------------------------------------------------------ Interior archetype builders

function buildFortHQ(B, addCol, sp) {
  const H = 3.4;
  const woodTex = B.trackTex(woodPlankTex('#6d4d31', '#4d331d', '#311e10', 'fhq_wood', 6, 6));
  B.mat('floorWood', { map: woodTex, roughness: 0.64 });
  buildShell(B, addCol, { x0: -10, x1: 10, z0: -8, z1: 12, H, floorMat: 'floorWood', wallMat: 'plaster', wainscotMat: 'wainscot', beamCount: 5 });

  buildPartitionZ(B, addCol, -10, 2, 2, H, -5.2, -2.8, 'plaster');
  buildPartitionZ(B, addCol, 2, 10, 2, H, 4.8, 7.0, 'plaster');
  buildPartitionX(B, addCol, 2, 2, 12, H, 6.0, 8.0, 'plaster');

  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · FORT STEADFAST');
  for (const wx of [-6.5, 6.5]) addWindow(B, wx, 1.15, -8, 2.2, 1.45, 0);
  for (const wz of [-3, 7]) {
    addWindow(B, -10, 1.15, wz, 2.0, 1.45, Math.PI / 2);
    addWindow(B, 10, 1.15, wz, 2.0, 1.45, -Math.PI / 2);
  }

  mDesk(B, -5.5, -3.5, 0, { mat: 'woodDark' });
  mDesk(B, 5.5, -3.5, 0, { mat: 'woodDark' });
  addCol(-6.4, 0, -4.0, -4.6, 0.85, -3.0);
  addCol(4.6, 0, -4.0, 6.4, 0.85, -3.0);
  addRadioConsole(B, -8.8, -0.5, Math.PI / 2);
  addRadioConsole(B, -8.8, -2.4, Math.PI / 2);
  addCol(-9.4, 0, -3.2, -8.1, 1.4, 0.3);
  for (let i = 0; i < 4; i++) addFilingCabinet(B, 9.4, -5.6 + i * 0.72, -Math.PI / 2, 'olive');
  addCol(9.0, 0, -6.0, 9.8, 1.4, -3.0);
  addFlagStand(B, -2.1, -7.2, 'crimson', 0.2);
  addFlagStand(B, 2.1, -7.2, 'navyBlue', -0.2);
  B.addPlane(3.8, 2.1, tacticalMapTex('1ST RIVER DIVISION · OPERATIONS MAP', 'FORT STEADFAST SECTOR · LIVE DISPOSITIONS', 'army', 'fhq_map'), 0, 1.95, 1.84, Math.PI);
  B.addPlane(2.4, 1.35, boardTex('POST DUTY & READINESS ROSTER', [
    '07:00  Morning Colours — Parade Ground',
    '08:30  Ranger & SF Field Qualification',
    '11:00  Motor Pool Convoy Inspection',
    '14:00  Rifle Range Live-Fire Detail',
    '17:30  Retreat & Guard Mount',
    '21:00  Night Watch Relief (Main Gate)',
  ]), 9.84, 1.92, -0.6, -Math.PI / 2);

  // Briefing Room (west north)
  B.pushGeo('woodDark', bx(5.4, 0.08, 1.6, -4.2, 0.76, 6.6));
  for (const sx of [-6.4, -2.0]) B.pushGeo('woodDark', bx(0.16, 0.74, 1.2, sx, 0.37, 6.6));
  addCol(-7.0, 0, 5.7, -1.4, 0.85, 7.5);
  for (let i = 0; i < 4; i++) {
    addChair(B, -6.0 + i * 1.2, 5.35, 0, 'woodDark');
    addChair(B, -6.0 + i * 1.2, 7.85, Math.PI, 'woodDark');
  }
  replaceProp(B, M_PODIUM, placement(M_PODIUM, -4.2, 10.2, Math.PI + FACE.podium),
    () => B.pushGeo('woodMid', bx(0.65, 1.15, 0.50, -4.2, 0.575, 10.2)));
  B.addPlane(5.2, 2.35, tacticalMapTex('COMMAND BRIEFING SCREEN · REPUBLIC DEFENCE', 'DIVISION CORRIDORS · GARRISON & AIR COVER', 'army', 'fhq_brief'), -4.2, 1.95, 11.84, Math.PI, 0, true);
  addFlagStand(B, -8.8, 10.8, 'crimson', 0.3);

  // Commander's Office (east north)
  mDesk(B, 6.2, 8.8, Math.PI, { w: 2.1, d: 0.96, mat: 'woodDark' });
  addCol(5.1, 0, 8.3, 7.3, 0.85, 9.4);
  mChair(B, 5.4, 7.3, 0, 'leather');
  mChair(B, 7.0, 7.3, 0, 'leather');
  for (let i = 0; i < 3; i++) addFilingCabinet(B, 9.4, 4.2 + i * 0.72, -Math.PI / 2, 'steel');
  addFlagStand(B, 4.0, 11.0, 'crimson', 0.25);
  addFlagStand(B, 8.4, 11.0, 'olive', -0.25);
  B.addPlane(2.8, 1.5, boardTex('COMMANDING GENERAL · ORDERS', [
    'POST: Fort Steadfast (1st River Div.)',
    'STANDING ORDER: Maintain full garrison readiness.',
    'TABS: Ranger · SF · Airborne · Sapper · Marine',
    'STATUS: All 8 transport lorries serviceable.',
  ]), 6.2, 2.0, 11.84, Math.PI);

  addPendantLamp(B, -4.5, H, -3.5, true, 0xffe4b8, 18, 16);
  addPendantLamp(B, 4.5, H, -3.5, true, 0xffe4b8, 18, 16);
  addPendantLamp(B, -4.2, H, 6.8, true, 0xfff0d0, 20, 16);
  addPendantLamp(B, 6.2, H, 7.2, true, 0xffe4b8, 16, 14);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:fort_hq_ops', name: sp.title, sub: 'Operations Floor', x0: -10, z0: -8, x1: 10, z1: 2, H },
      { key: 'baseint:fort_hq_brief', name: sp.title, sub: 'Briefing Room', x0: -10, z0: 2, x1: 2, z1: 12, H },
      { key: 'baseint:fort_hq_cmd', name: sp.title, sub: 'Commander\u2019s Office', x0: 2, z0: 2, x1: 10, z1: 12, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Fort Steadfast', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:fhq_map', prop: 'fort_ops_map', label: 'Inspect Operations Map & Radio Desk', x: OX, y: Y0 + 1.1, z: OZ + 0.6, r: 2.2 },
      { kind: 'baseintprop', key: 'baseint:fhq_brief', prop: 'fort_briefing', label: 'Review Tactical Briefing Screen', x: OX - 4.2, y: Y0 + 1.1, z: OZ + 9.2, r: 2.2 },
    ],
  };
}

function buildFortBarracks(B, addCol, sp) {
  const H = 3.2;
  const U = UNITS[sp.unit] || { n: '1st River Division' };
  const woodTex = B.trackTex(woodPlankTex('#755738', '#523a22', '#332213', 'fbar_wood', 6, 5));
  const tileTex = B.trackTex(tileFloorTex('#d2d9dc', '#b4c0c6', '#7b878e', 8, 5, 3));
  B.mat('floorWood', { map: woodTex, roughness: 0.66 });
  B.mat('floorTile', { map: tileTex, roughness: 0.42 });

  buildShell(B, addCol, { x0: -9, x1: 9, z0: -8, z1: 10, H, floorMat: 'floorWood', wallMat: 'plaster', wainscotMat: 'olive', beamCount: 4 });
  B.pushGeo('floorTile', bx(17.9, 0.04, 5.9, 0, 0.02, 7.0));
  buildPartitionZ(B, addCol, -9, 9, 4, H, -1.2, 1.2, 'plaster');

  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · BARRACKS');
  for (const wz of [-4.5, -0.5, 2.2]) {
    addWindow(B, -9, 1.1, wz, 1.7, 1.35, Math.PI / 2);
    addWindow(B, 9, 1.1, wz, 1.7, 1.35, -Math.PI / 2);
  }

  for (const bz of [-4.8, -1.6, 1.6]) {
    mBunk(B, -6.9, bz, 0, 'blanket', 'steelDark');
    addFootlocker(B, -5.2, bz, Math.PI / 2, 'olive');
    addCol(-8.0, 0, bz - 0.55, -4.8, 1.9, bz + 0.55);

    mBunk(B, 6.9, bz, Math.PI, 'blanket', 'steelDark');
    addFootlocker(B, 5.2, bz, -Math.PI / 2, 'olive');
    addCol(4.8, 0, bz - 0.55, 8.0, 1.9, bz + 0.55);
  }

  for (let i = 0; i < 4; i++) {
    addWallLocker(B, -7.2 + i * 0.72, -7.6, 0, 'olive');
    addWallLocker(B, 5.0 + i * 0.72, -7.6, 0, 'olive');
  }
  addCol(-7.6, 0, -7.95, -4.6, 1.95, -7.25);
  addCol(4.6, 0, -7.95, 7.6, 1.95, -7.25);

  addDesk(B, -2.8, -6.4, 0, { w: 1.4, d: 0.72, mat: 'woodMid' });
  addCol(-3.55, 0, -6.8, -2.05, 0.85, -6.0);
  addFlagStand(B, 2.5, -7.1, 'crimson', -0.2);
  B.addPlane(2.6, 1.4, boardTex((U.n || 'BARRACKS').toUpperCase() + ' · SQUAD BAY', [
    'REVEILLE: 05:30 · SICK CALL: 06:15',
    'BUNKS: Hospital corners, footlockers aligned',
    'INSPECTION: 07:00 on the Parade Ground',
    'LIGHTS OUT: 22:00 sharp — CQ on duty',
  ]), -4.8, 1.85, 3.84, Math.PI);

  addLatrineBay(B, 0.5, 9.5, Math.PI, 4, 3);
  addCol(-4.2, 0, 8.8, 4.6, 1.9, 9.95);
  B.pushGeo('woodMid', bx(3.6, 0.08, 0.45, -5.5, 0.45, 5.6));
  B.pushGeo('steelDark', bx(0.12, 0.44, 0.36, -7.0, 0.22, 5.6));
  B.pushGeo('steelDark', bx(0.12, 0.44, 0.36, -4.0, 0.22, 5.6));
  addCol(-7.35, 0, 5.35, -3.65, 0.55, 5.85);

  addPendantLamp(B, 0, H, -4.0, true, 0xffe5b8, 18, 16);
  addPendantLamp(B, 0, H, 0.6, true, 0xffe5b8, 18, 16);
  addPendantLamp(B, 0, H, 7.0, true, 0xf2f8ff, 18, 14);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:bar_bay', name: sp.title, sub: 'Squad Bay', x0: -9, z0: -8, x1: 9, z1: 4, H },
      { key: 'baseint:bar_lat', name: sp.title, sub: 'Latrine & Washroom', x0: -9, z0: 4, x1: 9, z1: 10, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Fort Steadfast', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:bar_cq', prop: 'barracks_cq', unit: sp.unit, label: 'Inspect Barracks CQ Roster & Squad Bay', x: OX - 2.8, y: Y0 + 1.1, z: OZ - 5.2, r: 2.0 },
    ],
  };
}

function buildFortMess(B, addCol, sp) {
  const H = 3.4;
  const concTex = B.trackTex(concreteFloorTex('#7c7e7b', 'fmess_fl', 6, 5));
  const tileTex = B.trackTex(tileFloorTex('#dde2e4', '#bcc4c8', '#838c91', 8, 6, 3));
  B.mat('floorConc', { map: concTex, roughness: 0.58 });
  B.mat('floorTile', { map: tileTex, roughness: 0.38 });

  buildShell(B, addCol, { x0: -10, x1: 10, z0: -8, z1: 10, H, floorMat: 'floorConc', wallMat: 'plaster', wainscotMat: 'woodMid', beamCount: 5 });
  B.pushGeo('floorTile', bx(19.9, 0.04, 6.9, 0, 0.02, 6.5));
  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · MESS HALL');
  for (const wz of [-4, 0, 4]) {
    addWindow(B, -10, 1.15, wz, 2.2, 1.45, Math.PI / 2);
    addWindow(B, 10, 1.15, wz, 2.2, 1.45, -Math.PI / 2);
  }

  for (const tz of [-4.6, -1.5, 1.6]) {
    mMessTable(B, -5.2, tz, 0, 3.8);
    addCol(-7.2, 0, tz - 0.85, -3.2, 0.85, tz + 0.85);
    mMessTable(B, 5.2, tz, 0, 3.8);
    addCol(3.2, 0, tz - 0.85, 7.2, 0.85, tz + 0.85);
  }

  addServingLine(B, 0, 5.4, Math.PI, 10.5);
  addCol(-5.4, 0, 4.7, 5.4, 1.5, 6.0);

  B.pushGeo('steelLight', bx(8.6, 0.92, 0.90, -3.0, 0.46, 9.3));
  B.pushGeo('steel', bx(5.2, 2.1, 0.72, 5.5, 1.05, 9.4));
  addCrateStack(B, -8.6, 8.6, 0.2, 'woodMid');
  addCol(-9.4, 0, 8.0, 8.5, 2.1, 9.95);

  B.addPlane(3.2, 1.55, boardTex('FORT STEADFAST · DAILY MESS BILL', [
    'BREAKFAST (06:00): Oats, Eggs, Salt Pork, Coffee',
    'DINNER    (12:00): Beef Stew, Hard Bread, Greens',
    'SUPPER    (17:30): Roast Hash, Beans, Tea',
    'CLEAN TRAYS AT WEST SCULLERY WINDOW',
  ]), 0, 2.15, 9.84, Math.PI);

  addPendantLamp(B, -5.2, H, -3.0, true, 0xffe8c0, 18, 16);
  addPendantLamp(B, 5.2, H, -3.0, true, 0xffe8c0, 18, 16);
  addPendantLamp(B, -5.2, H, 1.6, true, 0xffe8c0, 16, 15);
  addPendantLamp(B, 5.2, H, 1.6, true, 0xffe8c0, 16, 15);
  addPendantLamp(B, 0, H, 5.6, true, 0xfff5e0, 22, 16);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:mess_hall', name: sp.title, sub: 'Dining Hall & Serving Line', x0: -10, z0: -8, x1: 10, z1: 10, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Fort Steadfast', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:mess_line', prop: 'mess_serving', label: 'Inspect Mess Hall Serving Line & Rations', x: OX, y: Y0 + 1.1, z: OZ + 4.0, r: 2.2 },
    ],
  };
}

function buildArmory(B, addCol, sp) {
  const H = 3.2;
  const concTex = B.trackTex(concreteFloorTex('#626669', 'arm_fl', 5, 5));
  B.mat('floorConc', { map: concTex, roughness: 0.62 });

  buildShell(B, addCol, { x0: -9, x1: 9, z0: -8, z1: 9, H, floorMat: 'floorConc', wallMat: 'plasterNav', wainscotMat: 'steelDark', beamCount: 4 });
  addExitDoor(B, 0, -8, 0, sp.naval ? 'STEP OUTSIDE · NAVY YARD' : 'STEP OUTSIDE · ARMORY');

  addArmoryCage(B, -8.8, 4.6, 0, H, -1.6);
  addCol(-8.9, 0, -0.25, 4.65, H, 0.25);
  B.pushGeo('steelDark', bx(1.8, H, 0.20, 8.1, H / 2, 0));
  addCol(7.15, 0, -0.25, 8.95, H, 0.25);

  addDesk(B, -5.8, -4.4, 0, { mat: 'steel' });
  addCol(-6.7, 0, -4.9, -4.9, 0.85, -3.9);
  for (let i = 0; i < 3; i++) addFilingCabinet(B, -8.4, -6.2 + i * 0.72, Math.PI / 2, 'steel');
  addCrateStack(B, 6.2, -5.6, -0.2, 'woodMid');
  addCol(5.4, 0, -6.3, 7.6, 1.3, -4.9);

  // Rifle racks stand against the clear side walls in front of the security cage, facing into the room.
  // Left wall: open side toward +x. Right wall: open side toward -x.
  for (const rz of [-3.85, -2.48, -1.11]) {
    mRifleRack(B, -8.30, rz, -Math.PI / 2);
    addCol(-8.55, 0, rz - 0.66, -8.05, 1.5, rz + 0.66);
    mRifleRack(B, 8.30, rz, Math.PI / 2);
    addCol(8.05, 0, rz - 0.66, 8.55, 1.5, rz + 0.66);
  }
  B.pushGeo('woodDark', bx(0.95, 0.90, 4.6, 8.2, 0.45, 4.8));
  B.pushGeo('steelDark', bx(0.28, 0.22, 0.26, 8.0, 1.0, 3.4));
  addCol(7.65, 0, 2.4, 8.85, 1.1, 7.2);
  addCrateStack(B, -7.8, 7.6, 0.1, 'olive');
  addCol(-8.6, 0, 6.8, -6.6, 1.3, 8.4);

  B.addPlane(3.2, 1.5, boardTex((sp.naval ? 'NAVAL ORDNANCE' : 'POST ARMORY') + ' · ISSUE LEDGER', [
    'SMALL ARMS: 36 Service Rifles racked & oiled',
    'SECURITY CAGE: Sign custody chit at hatch',
    'AMMUNITION: Sealed crates — live range only',
    'INSPECTION: Armorer Sergeant on duty 06:00-20:00',
  ], { bg: '#1d242a', border: '#6b757d' }), -1.6, 2.0, 8.84, Math.PI);

  addPendantLamp(B, -2.5, H, -4.0, true, 0xffebd0, 18, 15);
  addPendantLamp(B, 3.5, H, -4.0, true, 0xffebd0, 16, 14);
  addPendantLamp(B, -2.5, H, 4.6, true, 0xf2f7ff, 20, 16);
  addPendantLamp(B, 4.5, H, 4.6, true, 0xf2f7ff, 18, 15);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:arm_vest', name: sp.title, sub: 'Issue Counter & Security Cage', x0: -9, z0: -8, x1: 9, z1: 0, H },
      { key: 'baseint:arm_vault', name: sp.title, sub: 'Ordnance Vault & Rifle Racks', x0: -9, z0: 0, x1: 9, z1: 9, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: sp.naval ? 'Step Outside to Esopus Navy Yard' : 'Step Outside to Fort Steadfast', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:arm_hatch', prop: 'armory_ledger', naval: !!sp.naval, label: 'Inspect Armory Custody Ledger & Racks', x: OX - 1.6, y: Y0 + 1.1, z: OZ - 1.2, r: 2.0 },
    ],
  };
}

function buildNavyHQ(B, addCol, sp) {
  const H = 3.4;
  const woodTex = B.trackTex(woodPlankTex('#5c4129', '#3d2a19', '#25170c', 'nhq_wood', 6, 6));
  const concTex = B.trackTex(concreteFloorTex('#5e676f', 'nhq_ctrl', 5, 4));
  B.mat('floorWood', { map: woodTex, roughness: 0.60 });
  B.mat('floorConc', { map: concTex, roughness: 0.52 });

  buildShell(B, addCol, { x0: -10, x1: 10, z0: -8, z1: 12, H, floorMat: 'floorWood', wallMat: 'plasterNav', wainscotMat: 'navyBlue', beamCount: 5 });
  B.pushGeo('floorConc', bx(19.9, 0.04, 8.9, 0, 0.02, 7.5));

  buildPartitionX(B, addCol, 1, -8, 3, H, -3.5, -1.3, 'plasterNav');
  buildPartitionZ(B, addCol, -10, 10, 3, H, -1.5, 1.5, 'plasterNav');

  addExitDoor(B, -2.5, -8, 0, 'STEP OUTSIDE · NAVY YARD');
  for (const wz of [-3, 7.5]) {
    addWindow(B, -10, 1.15, wz, 2.2, 1.45, Math.PI / 2);
    addWindow(B, 10, 1.15, wz, 2.2, 1.45, -Math.PI / 2);
  }
  for (const wx of [-5.5, 0, 5.5]) addWindow(B, wx, 1.25, 12, 2.8, 1.45, Math.PI);

  addDraftingTable(B, -6.5, -4.6, 0, blueprintTex('CNS ESOPUS — FRIGATE HULL LINES'));
  addDraftingTable(B, -6.5, -0.4, 0, blueprintTex('CAISSON GATE & BILGE SECTION'));
  addDraftingTable(B, -2.8, -0.4, 0, blueprintTex('HOME FLEET CUTTER RIGGING PLAN'));
  addCol(-7.5, 0, -5.3, -5.5, 1.05, -3.9);
  addCol(-7.5, 0, -1.1, -5.5, 1.05, 0.3);
  addCol(-3.8, 0, -1.1, -1.8, 1.05, 0.3);
  for (let i = 0; i < 3; i++) addFilingCabinet(B, -9.4, -6.4 + i * 0.72, Math.PI / 2, 'navyBlue');
  B.addPlane(3.2, 1.65, blueprintTex('ESOPUS NAVY YARD · MASTER HULL PLAN'), -5.4, 1.95, 2.84, Math.PI);

  mDesk(B, 6.2, -3.6, Math.PI, { w: 2.0, d: 0.92, mat: 'woodDark' });
  addCol(5.1, 0, -4.1, 7.3, 0.85, -3.1);
  mChair(B, 5.4, -5.1, 0, 'leather');
  mChair(B, 7.0, -5.1, 0, 'leather');
  addFlagStand(B, 3.6, -7.0, 'navyBlue', 0.25);
  addFlagStand(B, 8.6, -7.0, 'crimson', -0.25);
  B.addPlane(3.0, 1.65, tacticalMapTex('HOME FLEET · ESOPUS APPROACHES', 'DRYDOCK NO. 1 & FITTING-OUT BASIN', 'navy', 'nhq_chart'), 5.8, 1.95, 2.84, Math.PI);

  // The CCTV model is anchored at its console body; its screens face the entrance.
  replaceProp(B, M_CCTV, placement(M_CCTV, 0, 10.6, Math.PI + FACE.cctv),
    () => addDryDockConsole(B, 0, 10.6, Math.PI));
  addCol(-1.8, 0, 10.1, 1.8, 1.6, 11.1);
  addRadioConsole(B, -6.2, 8.8, Math.PI);
  addCol(-7.0, 0, 8.3, -5.4, 1.4, 9.3);
  addDesk(B, 6.2, 8.4, Math.PI, { w: 1.7, d: 0.82, mat: 'steel' });
  mRadio(B, 6.2, 8.4, Math.PI, 0.78);   // tabletop set on the dry-dock control desk
  addCol(5.3, 0, 7.9, 7.1, 0.85, 8.9);
  addRopeBarrel(B, -8.8, 4.4);
  addRopeBarrel(B, -8.8, 5.3);
  B.addPlane(3.2, 1.5, boardTex('GRAVING DRYDOCK NO. 1 · REFIT LOG', [
    'VESSEL IN DOCK: CNS Esopus (Frigate)',
    'CAISSON GATE: Sealed · Sump Level: Dry',
    'MAIN PUMPS: 1 & 2 Standby · Bilge Aux Ready',
    'WET SLIP: 2 Harbour Cutters moored at pier',
  ], { bg: '#0e1d30', border: '#b89448' }), 9.84, 1.95, 7.4, -Math.PI / 2);

  addPendantLamp(B, -5.0, H, -2.5, true, 0xffe6bc, 18, 16);
  addPendantLamp(B, 5.6, H, -2.5, true, 0xffe4b8, 18, 15);
  addPendantLamp(B, 0, H, 7.8, true, 0xe8f4ff, 22, 18);
  addPendantLamp(B, -6.0, H, 7.8, true, 0xe8f4ff, 14, 14);

  const spawn = sp.focus === 'drydock' ? { x: 0, z: 5.5, yaw: 0 } : { x: -2.5, z: -6.2, yaw: 0 };
  return {
    spawn,
    rooms: [
      { key: 'baseint:nhq_ship', name: sp.title, sub: 'Shipwright Drafting Office', x0: -10, z0: -8, x1: 1, z1: 3, H },
      { key: 'baseint:nhq_cmd', name: sp.title, sub: 'Yard Commandant\u2019s Office', x0: 1, z0: -8, x1: 10, z1: 3, H },
      { key: 'baseint:nhq_ctrl', name: sp.title, sub: 'Dry-Dock Control Room', x0: -10, z0: 3, x1: 10, z1: 12, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Esopus Navy Yard', x: OX - 2.5, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:nhq_draft', prop: 'navy_shipwright', label: 'Inspect Shipwright Hull Blueprints', x: OX - 6.5, y: Y0 + 1.1, z: OZ - 3.4, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:nhq_dock', prop: 'navy_drydock', label: 'Check Dry-Dock Caisson & Pump Console', x: OX, y: Y0 + 1.1, z: OZ + 9.0, r: 2.2 },
    ],
  };
}

function buildNavyShipwright(B, addCol, sp) {
  const H = 3.3;
  const woodTex = B.trackTex(woodPlankTex('#684c32', '#47311d', '#2b1c0e', 'nship_fl', 6, 5));
  B.mat('floorWood', { map: woodTex, roughness: 0.68 });

  buildShell(B, addCol, { x0: -9, x1: 9, z0: -8, z1: 9, H, floorMat: 'floorWood', wallMat: 'plasterNav', wainscotMat: 'woodDark', beamCount: 5 });
  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · RIGGING LOFT');
  for (const wz of [-4, 1, 5]) {
    addWindow(B, -9, 1.15, wz, 1.9, 1.4, Math.PI / 2);
    addWindow(B, 9, 1.15, wz, 1.9, 1.4, -Math.PI / 2);
  }

  addDraftingTable(B, -4.4, -3.2, 0, blueprintTex('MAINSAIL & STAYSAIL CUTTING PLAN'));
  addDraftingTable(B, 4.4, -3.2, 0, blueprintTex('STANDING RIGGING & SHROUD TENSION'));
  addDraftingTable(B, -4.4, 2.2, 0, blueprintTex('TIMBER KEEL BLOCK SPACING'));
  addDraftingTable(B, 4.4, 2.2, 0, blueprintTex('FRIGATE SPAR & YARDARM DRAFT'));
  for (const [tx, tz] of [[-4.4, -3.2], [4.4, -3.2], [-4.4, 2.2], [4.4, 2.2]]) {
    addCol(tx - 0.95, 0, tz - 0.65, tx + 0.95, 1.05, tz + 0.65);
  }

  mChamberDesk(B, 0, 5.5, Math.PI, { w: 1.8, d: 0.86, mat: 'woodDark' });
  addCol(-0.95, 0, 5.02, 0.95, 0.85, 5.98);
  addCol(-0.38, 0, 6.02, 0.38, 0.96, 6.79);
  for (let i = 0; i < 4; i++) addRopeBarrel(B, -8.1, -5.6 + i * 1.3);
  addCol(-8.6, 0, -6.1, -7.6, 1.0, -1.2);
  addCrateStack(B, 7.4, 5.8, -0.15, 'woodMid');
  addCrateStack(B, 7.4, -5.8, 0.25, 'woodMid');
  addCol(6.6, 0, 5.0, 8.6, 1.3, 6.6);

  B.addPlane(3.4, 1.6, boardTex('RIGGING & SAIL LOFT · WORK ORDERS', [
    '1. Recut storm jib & halyards for CNS Esopus',
    '2. Tar hemp standing rigging — Pier 1 cutters',
    '3. Inspect timber drydock shores (36 sets)',
    '4. Deliver brass blocks to Fitting-Out Basin',
  ], { bg: '#102238', border: '#c49f4f' }), 0, 2.05, 8.84, Math.PI);

  addPendantLamp(B, -4.4, H, -1.0, true, 0xffe4b8, 18, 16);
  addPendantLamp(B, 4.4, H, -1.0, true, 0xffe4b8, 18, 16);
  addPendantLamp(B, 0, H, 5.2, true, 0xffe4b8, 18, 16);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [{ key: 'baseint:nship', name: sp.title, sub: 'Shipwright & Rigging Loft', x0: -9, z0: -8, x1: 9, z1: 9, H }],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Esopus Navy Yard', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:nship_work', prop: 'navy_shipwright', label: 'Review Shipwright Work Orders & Plans', x: OX, y: Y0 + 1.1, z: OZ + 4.5, r: 2.2 },
    ],
  };
}

function buildNavyQuarters(B, addCol, sp) {
  const H = 3.1;
  const woodTex = B.trackTex(woodPlankTex('#654a30', '#45301d', '#291a0d', 'nq_wood', 6, 5));
  const tileTex = B.trackTex(tileFloorTex('#cdd6dc', '#aebbc4', '#728089', 8, 4, 3));
  B.mat('floorWood', { map: woodTex, roughness: 0.64 });
  B.mat('floorTile', { map: tileTex, roughness: 0.40 });

  buildShell(B, addCol, { x0: -9, x1: 9, z0: -8, z1: 10, H, floorMat: 'floorWood', wallMat: 'plasterNav', wainscotMat: 'navyBlue', beamCount: 4 });
  B.pushGeo('floorTile', bx(8.9, 0.04, 6.9, 4.5, 0.02, 6.5));
  buildPartitionZ(B, addCol, -9, 0, 3, H, -5.8, -3.4, 'plasterNav');
  buildPartitionZ(B, addCol, 0, 9, 3, H, 3.4, 5.8, 'plasterNav');
  buildPartitionX(B, addCol, 0, 3, 10, H, 5.5, 7.5, 'plasterNav');

  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · SAILORS\u2019 QUARTERS');
  for (const wz of [-4.5, -0.5]) {
    addWindow(B, -9, 1.1, wz, 1.7, 1.3, Math.PI / 2);
    addWindow(B, 9, 1.1, wz, 1.7, 1.3, -Math.PI / 2);
  }

  for (const bz of [-4.6, -1.6, 1.2]) {
    mBunk(B, -6.9, bz, 0, 'blanketNav', 'steel');
    addFootlocker(B, -5.2, bz, Math.PI / 2, 'navyBlue');
    addCol(-8.0, 0, bz - 0.55, -4.8, 1.9, bz + 0.55);

    mBunk(B, 6.9, bz, Math.PI, 'blanketNav', 'steel');
    addFootlocker(B, 5.2, bz, -Math.PI / 2, 'navyBlue');
    addCol(4.8, 0, bz - 0.55, 8.0, 1.9, bz + 0.55);
  }
  for (let i = 0; i < 4; i++) {
    addWallLocker(B, -7.2 + i * 0.72, -7.6, 0, 'navyBlue');
    addWallLocker(B, 5.0 + i * 0.72, -7.6, 0, 'navyBlue');
  }
  addCol(-7.6, 0, -7.95, -4.6, 1.95, -7.25);
  addCol(4.6, 0, -7.95, 7.6, 1.95, -7.25);
  addDesk(B, -2.5, -6.2, 0, { w: 1.4, d: 0.72, mat: 'woodDark' });
  addCol(-3.25, 0, -6.6, -1.75, 0.85, -5.8);
  addFlagStand(B, 2.4, -7.1, 'navyBlue', -0.2);

  mMessTable(B, -4.5, 6.6, 0, 3.6);
  addCol(-6.4, 0, 5.7, -2.6, 0.85, 7.5);
  B.addPlane(2.8, 1.45, boardTex('WATCH BILL & CREW QUARTERS', [
    '04:00-08:00  Morning Watch (Pier & Gate)',
    '08:00-12:00  Forenoon Watch (Drydock Detail)',
    '12:00-16:00  Afternoon Watch (Rigging & Boats)',
    'HAMMOCKS & BERTHS: Stowed for 07:30 Muster',
  ], { bg: '#0f2036', border: '#c49f4f' }), -4.5, 1.9, 9.84, Math.PI);

  addLatrineBay(B, 4.6, 9.5, Math.PI, 3, 2);
  addCol(1.2, 0, 8.8, 8.2, 1.9, 9.95);

  addPendantLamp(B, 0, H, -3.5, true, 0xffe4b8, 18, 16);
  addPendantLamp(B, -4.5, H, 6.6, true, 0xffe6bc, 16, 14);
  addPendantLamp(B, 4.5, H, 6.6, true, 0xf0f7ff, 16, 13);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:nq_berth', name: sp.title, sub: 'Sailors\u2019 Berthing Bay', x0: -9, z0: -8, x1: 9, z1: 3, H },
      { key: 'baseint:nq_mess', name: sp.title, sub: 'Crew Mess', x0: -9, z0: 3, x1: 0, z1: 10, H },
      { key: 'baseint:nq_head', name: sp.title, sub: 'Washroom & Head', x0: 0, z0: 3, x1: 9, z1: 10, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Esopus Navy Yard', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:nq_watch', prop: 'navy_watchbill', unit: sp.unit, label: 'Inspect Sailors\u2019 Watch Bill & Berthing', x: OX - 2.5, y: Y0 + 1.1, z: OZ - 5.0, r: 2.0 },
    ],
  };
}

function buildAFReadyRoom(B, addCol, sp) {
  const H = 3.4;
  const tileTex = B.trackTex(tileFloorTex('#cdd4da', '#b9c3cb', '#828e98', 8, 6, 6));
  const concTex = B.trackTex(concreteFloorTex('#69717a', 'af_plan', 5, 4));
  B.mat('floorTile', { map: tileTex, roughness: 0.44 });
  B.mat('floorConc', { map: concTex, roughness: 0.54 });

  buildShell(B, addCol, { x0: -10, x1: 10, z0: -8, z1: 12, H, floorMat: 'floorTile', wallMat: 'plasterAir', wainscotMat: 'airBlue', beamCount: 5 });
  B.pushGeo('floorConc', bx(19.9, 0.04, 8.9, 0, 0.02, 7.5));

  buildPartitionX(B, addCol, 2, -8, 3, H, -6.5, -4.3, 'plasterAir');
  buildPartitionZ(B, addCol, -10, 10, 3, H, -0.5, 2.0, 'plasterAir');

  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · AIR FORCE ACADEMY');
  for (const wz of [-3, 7.5]) {
    addWindow(B, -10, 1.15, wz, 2.4, 1.45, Math.PI / 2);
    addWindow(B, 10, 1.15, wz, 2.4, 1.45, -Math.PI / 2);
  }

  for (let row = 0; row < 3; row++) {
    const cz = -4.8 + row * 1.65;
    for (let col = 0; col < 4; col++) {
      addReadyChair(B, -8.2 + col * 1.85, cz, 0, 'airBlue');
    }
    addCol(-8.7, 0, cz - 0.35, -2.1, 0.9, cz + 0.45);
  }
  // Between the audience chairs and the map wall, facing the audience.
  replaceProp(B, M_PODIUM, placement(M_PODIUM, -4.8, 0.65, Math.PI + FACE.podium),
    () => B.pushGeo('woodDark', bx(0.70, 1.15, 0.50, -4.8, 0.575, 0.65)));
  addCol(-5.22, 0, 0.23, -4.38, 1.2, 1.07);
  B.addPlane(5.4, 2.2, tacticalMapTex('PILOTS\u2019 READY ROOM · AIRSPACE & SORTIE BOARD', 'FVII7 SOVEREIGN · V-9 WRAITH · ARH-66 PHANTOM', 'air', 'af_sortie'), -4.8, 1.95, 2.84, Math.PI, 0, true);
  addFlagStand(B, -8.9, 1.9, 'airBlue', 0.3);

  for (let i = 0; i < 6; i++) addWallLocker(B, 9.5, -5.6 + i * 0.78, -Math.PI / 2, 'steel');
  addCol(9.1, 0, -6.1, 9.9, 1.95, -1.2);
  for (let i = 0; i < 4; i++) addWallLocker(B, 3.6 + i * 0.78, 2.55, Math.PI, 'steel');
  addCol(3.2, 0, 2.2, 6.4, 1.95, 2.95);
  B.pushGeo('woodMid', bx(3.6, 0.08, 0.50, 5.8, 0.45, -2.6));
  B.pushGeo('steelDark', bx(0.14, 0.44, 0.42, 4.3, 0.22, -2.6));
  B.pushGeo('steelDark', bx(0.14, 0.44, 0.42, 7.3, 0.22, -2.6));
  addCol(3.95, 0, -2.9, 7.65, 0.55, -2.3);
  addFootlocker(B, 4.8, -1.6, 0, 'airBlue');
  addFootlocker(B, 6.6, -1.6, 0, 'airBlue');

  addDraftingTable(B, -6.0, 7.4, 0, tacticalMapTex('SECTOR 09/27 · INTERCEPT VECTOR', 'RUNWAY 09/27 · ALTITUDE BANDS', 'air', 'af_t1'));
  addDraftingTable(B, -1.6, 7.4, 0, tacticalMapTex('ESOPUS CORRIDOR · RECONNAISSANCE', 'WIND ALOFT 270/14 KT · VIS 10 NM', 'air', 'af_t2'));
  addDraftingTable(B, 2.8, 7.4, 0, tacticalMapTex('V-9 WRAITH · HIGH-ALTITUDE ROUTE', 'STEALTH CORRIDOR & RECOVERY', 'air', 'af_t3'));
  for (const tx of [-6.0, -1.6, 2.8]) addCol(tx - 0.95, 0, 6.7, tx + 0.95, 1.05, 8.1);
  addRadioConsole(B, 8.2, 8.8, -Math.PI / 2);
  addRadioConsole(B, 8.2, 6.8, -Math.PI / 2);
  addCol(7.7, 0, 6.0, 8.9, 1.4, 9.6);
  addDesk(B, -6.8, 10.6, Math.PI, { w: 1.7, d: 0.82, mat: 'steel' });
  mRadio(B, -6.8, 10.6, Math.PI, 0.78);   // tabletop set on the flight-planning desk
  addCol(-7.7, 0, 10.1, -5.9, 0.85, 11.1);
  B.addPlane(3.6, 1.65, boardTex('FLIGHT OPERATIONS · WEATHER & METAR', [
    'FIELD: Republic Airfield · Runway 09/27 Active',
    'WIND: 270 deg at 12 kt · CEILING: Clear',
    'AIRCRAFT READY: FVII7 · V-9 Wraith · ARH-66',
    'BRIEFING: All cadets log flight plans prior to launch',
  ], { bg: '#102033', border: '#5e9ed6' }), 0.6, 2.0, 11.84, Math.PI, 0, true);

  addPendantLamp(B, -4.8, H, -2.5, true, 0xf2f7ff, 20, 16);
  addPendantLamp(B, 6.0, H, -2.5, true, 0xf2f7ff, 18, 15);
  addPendantLamp(B, -2.0, H, 7.5, true, 0xf2f8ff, 22, 18);
  addPendantLamp(B, 5.5, H, 7.5, true, 0xf2f8ff, 18, 15);

  const spawn = sp.focus === 'planning' ? { x: 0.6, z: 4.8, yaw: 0 } : { x: 0, z: -6.2, yaw: 0 };
  return {
    spawn,
    rooms: [
      { key: 'baseint:af_ready', name: sp.title, sub: 'Pilots\u2019 Ready Room', x0: -10, z0: -8, x1: 2, z1: 3, H },
      { key: 'baseint:af_lock', name: sp.title, sub: 'Flight Gear Lockers', x0: 2, z0: -8, x1: 10, z1: 3, H },
      { key: 'baseint:af_plan', name: sp.title, sub: 'Flight-Planning Room', x0: -10, z0: 3, x1: 10, z1: 12, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Air Force Academy', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:af_sortie', prop: 'af_ready_board', label: 'Inspect Pilots\u2019 Ready Room Sortie Board', x: OX - 4.8, y: Y0 + 1.1, z: OZ + 0.8, r: 2.2 },
      { kind: 'baseintprop', key: 'baseint:af_plan_sp', prop: 'af_flight_plan', label: 'Review Flight-Planning Tables & Weather', x: OX - 1.6, y: Y0 + 1.1, z: OZ + 6.0, r: 2.2 },
    ],
  };
}

function buildAFCadetWing(B, addCol, sp) {
  const H = 3.2;
  const tileTex = B.trackTex(tileFloorTex('#d2d8dd', '#bac4cc', '#849099', 8, 6, 5));
  B.mat('floorTile', { map: tileTex, roughness: 0.44 });

  buildShell(B, addCol, { x0: -9, x1: 9, z0: -8, z1: 10, H, floorMat: 'floorTile', wallMat: 'plasterAir', wainscotMat: 'airBlue', beamCount: 4 });
  buildPartitionZ(B, addCol, -9, 9, 4, H, -1.2, 1.2, 'plasterAir');
  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · CADET WING');
  for (const wz of [-4.5, -0.5]) {
    addWindow(B, -9, 1.15, wz, 1.9, 1.35, Math.PI / 2);
    addWindow(B, 9, 1.15, wz, 1.9, 1.35, -Math.PI / 2);
  }

  for (const bz of [-4.6, -0.8]) {
    mBunk(B, -6.9, bz, 0, 'blanketNav', 'steel');
    addFootlocker(B, -5.2, bz, Math.PI / 2, 'airBlue');
    addCol(-8.0, 0, bz - 0.55, -4.8, 1.9, bz + 0.55);

    mBunk(B, 6.9, bz, Math.PI, 'blanketNav', 'steel');
    addFootlocker(B, 5.2, bz, -Math.PI / 2, 'airBlue');
    addCol(4.8, 0, bz - 0.55, 8.0, 1.9, bz + 0.55);
  }
  addDesk(B, -5.6, 2.2, 0, { w: 1.5, d: 0.76, mat: 'woodLight' });
  addDesk(B, 5.6, 2.2, 0, { w: 1.5, d: 0.76, mat: 'woodLight' });
  addCol(-6.4, 0, 1.75, -4.8, 0.85, 2.65);
  addCol(4.8, 0, 1.75, 6.4, 0.85, 2.65);
  for (let i = 0; i < 4; i++) {
    addWallLocker(B, -7.2 + i * 0.72, -7.6, 0, 'steel');
    addWallLocker(B, 5.0 + i * 0.72, -7.6, 0, 'steel');
  }
  addCol(-7.6, 0, -7.95, -4.6, 1.95, -7.25);
  addCol(4.6, 0, -7.95, 7.6, 1.95, -7.25);

  addLatrineBay(B, 0.5, 9.5, Math.PI, 3, 2);
  addCol(-3.5, 0, 8.8, 4.0, 1.9, 9.95);

  addPendantLamp(B, 0, H, -3.5, true, 0xf2f7ff, 18, 16);
  addPendantLamp(B, 0, H, 1.5, true, 0xf2f7ff, 18, 15);
  addPendantLamp(B, 0, H, 7.0, true, 0xf2f8ff, 16, 14);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:af_cw', name: sp.title, sub: 'Cadet Squadron Quarters', x0: -9, z0: -8, x1: 9, z1: 4, H },
      { key: 'baseint:af_cw_lat', name: sp.title, sub: 'Cadet Washroom', x0: -9, z0: 4, x1: 9, z1: 10, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Air Force Academy', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:af_cw_desk', prop: 'af_cadet_study', label: 'Inspect Cadet Study Desk & Squadron Orders', x: OX - 5.6, y: Y0 + 1.1, z: OZ + 1.1, r: 2.0 },
    ],
  };
}


function buildChapel(B, addCol, sp) {
  const H = 3.5;
  const woodTex = B.trackTex(woodPlankTex('#6a4a2e', '#4a311c', '#2c1c0e', 'chap_fl', 5, 6));
  B.mat('floorWood', { map: woodTex, roughness: 0.66 });
  buildShell(B, addCol, { x0: -5.5, x1: 5.5, z0: -8, z1: 9, H, floorMat: 'floorWood', wallMat: 'plaster', wainscotMat: 'wainscot', beamCount: 5 });
  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · POST CHAPEL');
  for (const wz of [-5, -1.5, 2, 5.5]) {
    addWindow(B, -5.5, 1.2, wz, 1.2, 1.9, Math.PI / 2);
    addWindow(B, 5.5, 1.2, wz, 1.2, 1.9, -Math.PI / 2);
  }
  // pews in two ranks either side of the centre aisle
  // The pew model is a row of pews about 7.2 m long and 1.55 m deep: lay one row along each side of the nave.
  replaceProp(B, M_PEW, [
    placement(M_PEW, -3.75, -1.35, FACE.pew),
    placement(M_PEW, 3.75, -1.35, Math.PI + FACE.pew),
  ], () => {
    for (let i = 0; i < 6; i++) {
      const pz = -5.2 + i * 1.55;
      for (const px of [-3.0, 3.0]) {
        B.pushGeo('woodMid', bx(3.4, 0.08, 0.42, px, 0.45, pz));
        B.pushGeo('woodDark', bx(3.4, 0.55, 0.06, px, 0.78, pz - 0.2));
        for (const sx of [-1.55, 1.55]) B.pushGeo('woodDark', bx(0.08, 0.45, 0.42, px + sx, 0.225, pz));
      }
    }
  });
  for (let i = 0; i < 6; i++) {
    const pz = -5.2 + i * 1.55;
    for (const px of [-3.0, 3.0]) addCol(px - 1.7, 0, pz - 0.26, px + 1.7, 1.0, pz + 0.26);
  }
  // chancel: altar table, cloth, candles, lectern, colours
  replaceProp(B, M_ALTAR, placement(M_ALTAR, 0, 7.35, FACE.altar, { scale: ALTAR_SCALE }), () => {
    B.pushGeo('woodDark', bx(2.4, 0.95, 0.9, 0, 0.475, 7.6));
    B.pushGeo('linen', bx(2.6, 0.04, 1.05, 0, 0.97, 7.6));
    for (const sx of [-0.9, 0.9]) { B.pushGeo('linen', bx(0.08, 0.32, 0.08, sx, 1.15, 7.6)); B.pushGeo('lampGlow', bx(0.05, 0.08, 0.05, sx, 1.35, 7.6)); }
  });
  addCol(-1.3, 0, 7.1, 1.3, 1.0, 8.2);
  replaceProp(B, M_PODIUM, placement(M_PODIUM, -2.6, 6.6, Math.PI + FACE.podium), () => {
    B.pushGeo('woodMid', bx(0.6, 1.1, 0.45, -2.6, 0.55, 6.6));
    B.pushGeo('woodDark', bx(0.7, 0.05, 0.5, -2.6, 1.13, 6.6, 0, -0.3));
  });
  addCol(-2.95, 0, 6.35, -2.25, 1.15, 6.9);
  addFlagStand(B, -4.4, 7.8, 'crimson', 0.2);
  addFlagStand(B, 4.4, 7.8, 'navyBlue', -0.2);
  B.addPlane(2.2, 2.6, boardTex('POST CHAPEL', ['SUNDAY SERVICE 09:00', 'EVENING PRAYER 18:30', 'All ranks welcome'], { bg: '#2a2233', border: '#b89448' }), 0, 2.1, 8.84, Math.PI);
  addPendantLamp(B, 0, H, -4.0, true, 0xffe4b8, 16, 14);
  addPendantLamp(B, 0, H, 0.5, true, 0xffe4b8, 16, 14);
  addPendantLamp(B, 0, H, 5.5, true, 0xffe8c0, 16, 14);
  return {
    spawn: { x: 0, z: -6.4, yaw: 0 },
    rooms: [{ key: 'baseint:chapel', name: sp.title, sub: 'Nave', x0: -5.5, z0: -8, x1: 5.5, z1: 9, H }],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Fort Steadfast', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
    ],
  };
}

// ------------------------------------------------------------------ Lifecycle & Disposal

// Republic Airfield control tower: ground-floor ops desk by the door, tower cab beyond with radar scopes,
// radios, a flight-strip board and windows on every side.
function buildAirfieldTower(B, addCol, sp) {
  const H = 3.4;
  const tileTex = B.trackTex(tileFloorTex('#c6ced4', '#b2bcc4', '#7c868e', 8, 6, 6));
  B.mat('floorTile', { map: tileTex, roughness: 0.46 });
  buildShell(B, addCol, { x0: -8, x1: 8, z0: -8, z1: 10, H, floorMat: 'floorTile', wallMat: 'plasterAir', wainscotMat: 'airBlue', beamCount: 4 });
  addExitDoor(B, 0, -8, 0, 'STEP OUTSIDE · REPUBLIC AIRFIELD');
  // partition between the ground-floor ops room and the cab, doorway in the middle
  buildPartitionZ(B, addCol, -8, 8, 1, H, -1.1, 1.1, 'plasterAir');

  // ground floor: ops desk, log book, radio, notice board
  addDesk(B, -3.6, -4.6, Math.PI, { w: 1.8, d: 0.82, mat: 'woodMid' });
  addCol(-4.55, 0, -5.05, -2.65, 0.85, -4.15);
  addFilingCabinet(B, -7.3, -3.2, Math.PI / 2, 'steel');
  addCol(-7.9, 0, -3.8, -6.8, 1.4, -2.6);
  addRadioConsole(B, -7.2, -0.6, Math.PI / 2);
  mRadio(B, -3.6, -4.6, Math.PI, 0.78);   // tabletop set on the tower ops desk
  addCol(-7.9, 0, -1.3, -6.6, 1.4, 0.1);
  B.addPlane(2.6, 1.3, boardTex('TOWER OPS · DAILY FLIGHT LOG', [
    'RUNWAY 09/27 · TOWER 121.5 MHz',
    'LOG ARRIVALS, DEPARTURES & CLEARANCES',
    'WEATHER BRIEF AT THE OPS BUILDING',
  ], { bg: '#102033', border: '#5e9ed6' }), -3.6, 1.95, -7.84, 0, 0, true);
  for (const wz of [-4.5, -1.5]) addWindow(B, 8, 1.15, wz, 2.2, 1.4, -Math.PI / 2);
  addWindow(B, -8, 1.15, -1.5, 2.2, 1.4, Math.PI / 2);

  // tower cab: radar consoles facing the windows, flight-strip board, windows all round
  const radar = (x, z, ry) => {
    const procedural = () => {
      addDesk(B, x, z, ry, { w: 1.7, d: 0.8, mat: 'steel', chair: false });
      const c = Math.cos(ry), sn = Math.sin(ry);
      B.pushGeo('screenGlow', bx(0.62, 0.46, 0.06, x - 0.1 * sn, 1.08, z - 0.1 * c, ry));
      B.pushGeo('steelDark', bx(0.7, 0.54, 0.08, x - 0.14 * sn, 1.08, z - 0.14 * c, ry));
    };
    if (x === 0) replaceProp(B, M_CCTV, placement(M_CCTV, 0, 6.35, Math.PI + FACE.cctv), procedural);
    else procedural();
  };
  radar(-4.2, 6.2, 0);
  radar(0, 6.2, 0);
  radar(4.2, 6.2, 0);
  for (const x of [-4.2, 0, 4.2]) addCol(x - 0.9, 0, 5.75, x + 0.9, 1.35, 6.65);
  addChair(B, -4.2, 5.2, Math.PI, 'airBlue');
  addChair(B, 0, 5.2, Math.PI, 'airBlue');
  addChair(B, 4.2, 5.2, Math.PI, 'airBlue');
  addRadioConsole(B, 7.2, 3.2, -Math.PI / 2);
  addRadioConsole(B, 7.2, 5.0, -Math.PI / 2);
  addCol(6.6, 0, 2.5, 7.9, 1.4, 5.7);
  B.addPlane(3.4, 1.6, boardTex('FLIGHT PROGRESS STRIPS · REPUBLIC AIRFIELD', [
    'FVII7 SOVEREIGN · DEP 09 · CLIMB 3,000',
    'V-9 WRAITH · DEP 27 · CLIMB 8,000',
    'ARH-66 PHANTOM · HELIPAD · HOVER TAXI',
    'PATTERN ALTITUDE 1,500 FT · LEFT TRAFFIC',
  ], { bg: '#1d2a1d', border: '#b8a24a' }), -7.84, 1.9, 5.0, Math.PI / 2, 0, true);
  for (const wx of [-4.5, 0, 4.5]) {
    addWindow(B, wx, 1.2, 10, 2.6, 1.6, Math.PI);
  }
  for (const wz of [3.2, 7.4]) {
    addWindow(B, 8, 1.2, wz, 2.4, 1.6, -Math.PI / 2);
    if (wz !== 5.0) addWindow(B, -8, 1.2, wz, 2.4, 1.6, Math.PI / 2);
  }
  addWindow(B, -4.6, 1.2, 1, Math.PI ? 2.2 : 2.2, 1.4, Math.PI);
  addFlagStand(B, 6.8, 8.8, 'airBlue', -0.2);

  addPendantLamp(B, -2.5, H, -4.5, true, 0xf2f7ff, 18, 15);
  addPendantLamp(B, 3.5, H, -4.5, true, 0xf2f7ff, 16, 14);
  addPendantLamp(B, 0, H, 4.0, true, 0xf2f8ff, 20, 16);
  addPendantLamp(B, 0, H, 8.0, true, 0xf2f8ff, 18, 15);

  return {
    spawn: { x: 0, z: -6.2, yaw: 0 },
    rooms: [
      { key: 'baseint:twr_ops', name: sp.title, sub: 'Ground-Floor Ops Desk', x0: -8, z0: -8, x1: 8, z1: 1, H },
      { key: 'baseint:twr_cab', name: sp.title, sub: 'Tower Cab', x0: -8, z0: 1, x1: 8, z1: 10, H },
    ],
    spots: [
      { kind: 'baseintx', key: 'baseint:exit', label: 'Step Outside to Republic Airfield', x: OX, y: Y0 + 1.1, z: OZ - 7.1, r: 2.0 },
      { kind: 'baseintprop', key: 'baseint:twr_strips', prop: 'af_ready_board', label: 'Read the Flight Progress Strips', x: OX - 6.6, y: Y0 + 1.1, z: OZ + 5.0, r: 1.6 },
    ],
  };
}

function buildInterior(G, sp) {
  const root = new THREE.Group();
  root.name = 'baseInterior:' + (sp.key || sp.archetype || 'room');
  root.position.set(OX, Y0, OZ);

  pendingModels = [];
  const B = createInteriorBuilder(root);
  const cols = [];
  const addCol = (x0, y0, z0, x1, y1, z1) => {
    if (G.phys?.addBox) cols.push(G.phys.addBox(OX + x0, Y0 + y0, OZ + z0, OX + x1, Y0 + y1, OZ + z1, 'baseint'));
  };

  let spec;
  switch (sp.archetype) {
    case 'fort_hq':         spec = buildFortHQ(B, addCol, sp); break;
    case 'fort_barracks':   spec = buildFortBarracks(B, addCol, sp); break;
    case 'fort_mess':       spec = buildFortMess(B, addCol, sp); break;
    case 'fort_armory':     spec = buildArmory(B, addCol, sp); break;
    case 'navy_hq':         spec = buildNavyHQ(B, addCol, sp); break;
    case 'navy_shipwright': spec = buildNavyShipwright(B, addCol, sp); break;
    case 'navy_quarters':   spec = buildNavyQuarters(B, addCol, sp); break;
    case 'af_ready_room':   spec = buildAFReadyRoom(B, addCol, sp); break;
    case 'af_cadet_wing':   spec = buildAFCadetWing(B, addCol, sp); break;
    case 'fort_chapel':     spec = buildChapel(B, addCol, sp); break;
    case 'airfield_tower':  spec = buildAirfieldTower(B, addCol, sp); break;
    case 'airfield_ops':    spec = buildAFReadyRoom(B, addCol, sp); if (spec?.spots) for (const q of spec.spots) if (q.kind === 'baseintx') q.label = 'Step Outside to Republic Airfield'; break;
    default:                spec = buildFortHQ(B, addCol, sp); break;
  }

  try { addIndoorDutyPost(B, addCol, sp, spec); } catch (e) { console.warn('indoor duty post', e); }

  const fill = new THREE.HemisphereLight(0xf5eedc, 0x3b3630, 0.55);
  fill.position.set(0, 3.2, 0);
  root.add(fill);

  const { ownedGeos, ownedMats, ownedTex } = B.finalize();
  const modelState = builderStates.get(B);
  groundPlacements(modelState, pendingModels);
  for (const sw of modelState.swaps.values()) groundPlacements(modelState, sw.placements);

  const rooms = (spec.rooms || []).map((r) => ({
    key: r.key, name: r.name, sub: r.sub || '',
    x0: OX + r.x0, z0: OZ + r.z0, x1: OX + r.x1, z1: OZ + r.z1,
    y0: Y0 - 0.5, y1: Y0 + (r.H || 3.4) + 0.5,
    indoor: true, reverb: 0.25, surface: 'wood', pri: 5,
  }));

  return { root, ownedGeos, ownedMats, ownedTex, cols, spots: spec.spots || [], rooms, spawn: spec.spawn, modelGroups: [], swaps: [...modelState.swaps.values()] };
}

function disposeInterior(G, built) {
  if (!built) return;
  built.disposed = true;
  for (const g of built.modelGroups || []) releaseInteriorModels(g);
  built.modelGroups = [];
  try { G.scene?.remove(built.root); } catch (_) { }
  // belt and braces: drop any stray interior root left in the scene
  for (const c of [...(G.scene?.children || [])]) if (c !== built.root && typeof c.name === 'string' && c.name.startsWith('baseInterior:')) { try { G.scene.remove(c); } catch (_) { } }
  for (const g of built.ownedGeos || []) { try { g.dispose(); } catch (_) { } }
  for (const m of built.ownedMats || []) { try { m.dispose(); } catch (_) { } }
  for (const t of built.ownedTex || []) { try { t.dispose(); } catch (_) { } }
  // Physics has no remove(): colliders are switched off with c.on = false (the mover and queries skip those).
  for (const c of built.cols || []) { try { c.on = false; } catch (_) { } }
  if (G.phys && built.cols?.length && typeof G.phys.remove === 'function') {
    for (const c of built.cols) { try { G.phys.remove(c); } catch (_) { } }
  }
  const spotList = Array.isArray(G.director?.spots) ? G.director.spots : (Array.isArray(G.spots) ? G.spots : null);
  if (spotList) {
    const set = new Set(built.spots || []);
    for (let i = spotList.length - 1; i >= 0; i--) {
      const s = spotList[i];
      if (set.has(s) || s?.kind === 'baseintx' || s?.kind === 'baseintprop' || s?.indoorDuty) spotList.splice(i, 1);
    }
  }
  if (Array.isArray(G.B?.rooms) && built.rooms?.length) {
    const rset = new Set(built.rooms);
    for (let i = G.B.rooms.length - 1; i >= 0; i--) if (rset.has(G.B.rooms[i])) G.B.rooms.splice(i, 1);
  }
}

// Close whatever UI is open without touching ui.js: sheets are closed through their own Close button / done(),
// dialogs through endTalk(), the phone and pause menu through their own close().
function closeOpenUi(G) {
  try { G.ui?.endTalk?.(); } catch (_) { }
  try {
    if (G.ui?.layers?.has?.('sheet')) {
      const btns = [...document.querySelectorAll('#sheet .btn')];
      const close = btns.find((b) => /close|done|back|leave/i.test(b.textContent || '')) || btns[btns.length - 1];
      if (close) close.click();
      if (G.ui.layers.has('sheet')) { document.querySelector('#sheet')?.classList.add('hide'); G.ui.close('sheet'); }
    }
  } catch (_) { }
  try { if (G.phone?.isOpen) G.phone.close(); } catch (_) { }
  try { if (G.menu?.isOpen) G.menu.close(); } catch (_) { }
  try { G.ui?.endTalk?.(); } catch (_) { }
}

// main.js opens the pause menu when pointer lock is lost and nothing is busy. Leaving an interior with Esc drops
// pointer lock, so hold that off while inside and for a short moment after stepping out.
let unlockHoldPrev = null, unlockHoldTimer = 0;
function holdUnlockMenu(G, on) {
  try {
    if (on) {
      clearTimeout(unlockHoldTimer);
      if (unlockHoldPrev === null) unlockHoldPrev = !!G._noMenuOnUnlock;
      G._noMenuOnUnlock = true;
    } else if (unlockHoldPrev !== null) {
      clearTimeout(unlockHoldTimer);
      unlockHoldTimer = setTimeout(() => { if (!activeVisit && unlockHoldPrev !== null) { G._noMenuOnUnlock = unlockHoldPrev; unlockHoldPrev = null; } }, 2600);
    }
  } catch (_) { }
}

function clearEscKey(G) {
  try { G.input?.edge?.delete('Escape'); G.input?.down?.delete('Escape'); } catch (_) { }
}

// Where the player comes back out: 1.3 m outside the doorway they entered by (or where they stood on entry).
function returnPoint(G, sp) {
  if (sp?.door) {
    const { x, z, ox, oz } = sp.door;
    return { x: x + ox * 1.3, y: 0.15, z: z + oz * 1.3, yaw: Math.atan2(ox, oz) };
  }
  return {
    x: G.player?.body?.pos?.x ?? sp?.x ?? 470,
    y: 0.15,
    z: G.player?.body?.pos?.z ?? sp?.z ?? 120,
    yaw: G.player?.yaw ?? 0,
  };
}

export async function enterBaseInterior(G, sp) {
  if (!G || !sp) return { ok: false };
  try { G.ui?.endTalk?.(); } catch (_) { }
  if (activeVisit) exitBaseInterior(G);

  const ret = returnPoint(G, sp);
  if (!sp.door) {
    ret.x = G.player?.body?.pos?.x ?? sp.x;
    ret.y = G.player?.body?.pos?.y ?? 0.15;
    ret.z = G.player?.body?.pos?.z ?? sp.z;
    ret.yaw = G.player?.yaw ?? 0;
  }

  // Never wait for furniture downloads on entry. Cached models appear immediately; other props start procedural
  // and are replaced individually when their models finish loading.
  const tLoad = performance.now();
  pendingModels = [];
  const wanted = MODELS_BY_ARCHETYPE[sp.archetype] || [];
  startInteriorModelPreload(USED_INTERIOR_MODELS);
  try { preloadInteriorModels(wanted, 0); } catch (_) { }
  const built = buildInterior(G, sp);
  try { await attachInteriorModels(built); } catch (e) { console.warn('interior models', e); }
  built.modelLoadMs = performance.now() - tLoad;
  built.modelsPending = built.swaps.map((sw) => sw.slug);
  G.scene?.add(built.root);
  const spotList = Array.isArray(G.director?.spots) ? G.director.spots : (Array.isArray(G.spots) ? G.spots : null);
  if (spotList) spotList.push(...built.spots);
  if (Array.isArray(G.B?.rooms)) G.B.rooms.push(...built.rooms);

  // Capture-phase Esc, active only while inside. Always takes the interior exit path: closes any open sheet,
  // dialog, phone or pause menu and steps outside on the same press. Registered after ui.js / menu listeners,
  // so if the pause menu is open its own earlier listener has already consumed Esc to close itself; otherwise
  // stopImmediatePropagation keeps this press from reaching the menu or the game's key state.
  const onEsc = (e) => {
    if (e.code !== 'Escape' && e.key !== 'Escape' && e.key !== 'Esc') return;
    if (!activeVisit) return;
    if (document.querySelector('#flight-sortie, #naval-combat')) return;
    // A command post prompt or prop sheet open inside: this Esc closes that panel and keeps the player inside.
    // The dialog's own Esc handler (registered at boot, so it runs first) has usually closed it already and left
    // _swallow = 'Escape'; if it has not run yet, close the panel here.
    if (escClosedPanel) return;
    const L = G.ui?.layers;
    if (L?.has?.('dialog') || L?.has?.('sheet') || G.ui?._swallow === 'Escape') {
      escClosedPanel = true;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (L?.has?.('dialog')) { try { if (!G.ui.backOut?.()) G.ui.endTalk?.(); } catch (_) { } }
      if (L?.has?.('sheet')) {
        try {
          const btns = [...document.querySelectorAll('#sheet .btn')];
          const close = btns.find((b) => /close|done|back|leave/i.test(b.textContent || '')) || btns[btns.length - 1];
          if (close) close.click();
          if (G.ui.layers.has('sheet')) { document.querySelector('#sheet')?.classList.add('hide'); G.ui.close('sheet'); }
        } catch (_) { }
      }
      clearEscKey(G);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    exitFromEsc(G);
  };
  const onEscUp = (e) => {
    if (e.code !== 'Escape' && e.key !== 'Escape') return;
    clearEscKey(G);
    if (escClosedPanel) { escClosedPanel = false; return; }   // this press only closed a panel inside
    // The pause menu's own capture listener (registered at boot, before ours) consumes Esc while it is open,
    // so the keydown above never arrives. Finish that press on keyup: close the menu and step outside.
    if (activeVisit && activeVisit.onEsc === onEsc) exitFromEsc(G);
  };
  let escClosedPanel = false;
  const exitFromEsc = (G) => {
    clearEscKey(G);
    exitBaseInterior(G);
    // Esc also drops pointer lock; main.js opens the pause menu on that unlock once nothing is busy.
    // Keep the menu from opening behind the exit for a moment, then close it if it slipped in.
    // Only a menu that opened on its own (the unlock or the leftover Esc edge) is closed. Any fresh, deliberate
    // input after stepping out (a new key press, a click or tap on the pause button, the gamepad Start button)
    // disarms the sweep, so a player who pauses on purpose keeps the menu.
    let deliberate = false;
    const arm = (e) => { if (e.isTrusted && !e.repeat) deliberate = true; };
    window.addEventListener('keydown', arm, true);
    window.addEventListener('pointerdown', arm, true);
    const padStart = () => { try { return [...(navigator.getGamepads?.() || [])].some((p) => p?.buttons?.[9]?.pressed); } catch (_) { return false; } };
    for (const ms of [0, 60, 180, 400, 900, 1500, 2200]) setTimeout(() => {
      if (padStart()) deliberate = true;
      if (deliberate) return;
      clearEscKey(G); try { if (G.menu?.isOpen && !activeVisit) G.menu.close(); } catch (_) { }
    }, ms);
    setTimeout(() => { window.removeEventListener('keydown', arm, true); window.removeEventListener('pointerdown', arm, true); }, 2400);
  };
  window.addEventListener('keydown', onEsc, true);
  window.addEventListener('keyup', onEscUp, true);

  activeVisit = { built, ret, sp, onEsc, onEscUp };
  if (built.swaps?.length) swapWhenModelsArrive(G, activeVisit);
  holdUnlockMenu(G, true);
  if (G.teleport) G.teleport(OX + built.spawn.x, Y0 + 0.05, OZ + built.spawn.z, built.spawn.yaw || 0);
  await sleep(40);
  G.ui?.toast?.(sp.title + ' — ' + (sp.sub || 'Press Esc or use Step Outside to exit'), 3600);
  return { ok: true, key: sp.key, archetype: sp.archetype, rooms: built.rooms.length, spots: built.spots.length };
}

export function exitBaseInterior(G) {
  if (!activeVisit) { closeOpenUi(G); return { ok: false }; }
  const { built, ret, sp, onEsc, onEscUp } = activeVisit;
  activeVisit = null;
  try { window.removeEventListener('keydown', onEsc, true); } catch (_) { }
  try { window.removeEventListener('keyup', onEscUp, true); } catch (_) { }
  closeOpenUi(G);
  disposeInterior(G, built);
  holdUnlockMenu(G, false);
  if (G.teleport) G.teleport(ret.x, ret.y ?? 0.15, ret.z, ret.yaw);
  G.ui?.toast?.('Stepped outside ' + (sp?.title || 'building'), 2400);
  return { ok: true, back: { x: ret.x, z: ret.z } };
}

export function isInBaseInterior() {
  return !!activeVisit;
}

export function activeBaseInteriorInfo() {
  if (!activeVisit) return null;
  return { key: activeVisit.sp?.key, archetype: activeVisit.sp?.archetype, root: activeVisit.built?.root };
}

export async function baseInteriorSpot(G, sp) {
  if (!G || !sp) return;
  try { G.ui?.endTalk?.(); } catch (_) { }
  const s = G.career?.s || {};
  const students = s.acadService?.students || [];
  const posted = students.filter((st) => st && st.status !== 'student' && st.path?.k === 'career' && st.unit);

  const infoMap = {
    fort_ops_map: {
      kick: 'Fort Steadfast · Post Headquarters',
      title: '1st River Division Operations & Radio Desk',
      body: 'Live garrison radio net active. ' + posted.filter((st) => UNITS[st.unit.k]?.where === 'Fort Steadfast').length + ' serving officers currently on the Fort Steadfast post roll.',
      items: ['Parade Ground morning muster: 07:00 daily', 'Motor Pool: 8 heavy lorries road-ready', 'Rifle Range & qualification boards open to academy officers'],
    },
    fort_briefing: {
      kick: 'Fort Steadfast · Briefing Room',
      title: 'Division Tactical Briefing Screen',
      body: 'Current Republic defence posture, river approaches, and joint Army-Navy-Air Force readiness corridors.',
      items: ['1st River Division garrison at full readiness', 'Command posts open for Ranger, SF, Airborne, Sapper, Marine & Raider tabs', 'Press Esc or step to the south doorway to exit'],
    },
    barracks_cq: {
      kick: 'Fort Steadfast · Company Barracks',
      title: (UNITS[sp.unit]?.n || 'Company') + ' Charge-of-Quarters Ledger',
      body: 'Bunks squared away, footlockers locked, wall lockers inspected, and latrine washroom in order.',
      items: ['Reveille 05:30 · Morning Parade 07:00 · Lights Out 22:00', 'Billeting: 12 double-tier bunks per squad bay', 'Washroom & latrine through the north archway'],
    },
    mess_serving: {
      kick: 'Fort Steadfast · Post Mess Hall',
      title: 'Mess Sergeant\u2019s Serving Line & Ration Bill',
      body: 'Hot rations served three times daily to all garrison troops and visiting officers.',
      items: ['Breakfast 06:00 · Dinner 12:00 · Supper 17:30', 'Dining hall seats 72 across 6 timber mess tables', 'Steam line stocked from the Capitol supply convoy'],
    },
    armory_ledger: {
      kick: sp.naval ? 'Esopus Navy Yard · Ordnance' : 'Fort Steadfast · Post Armory',
      title: 'Armory Custody Ledger & Security Cage',
      body: 'All 36 service rifles racked, oiled, and accounted for behind the steel wire-mesh security cage.',
      items: ['Custody chits required for live-fire range draw', 'Ammunition crates sealed in the north ordnance vault', 'Armorer\u2019s workbench clear and tools accounted for'],
    },
    navy_shipwright: {
      kick: 'Esopus Navy Yard · Shipwright Office',
      title: 'Master Shipwright\u2019s Blueprints & Hull Lines',
      body: 'Full-scale hull lines for the frigate CNS Esopus currently on keel blocks in Graving Drydock No. 1.',
      items: ['Timber keel blocks & shoring inspected this watch', 'Rigging & sail loft cutting replacement storm canvas', 'Harbour cutters moored in the wet fitting-out slip'],
    },
    navy_drydock: {
      kick: 'Esopus Navy Yard · Dry-Dock Control Room',
      title: 'Graving Drydock No. 1 · Caisson & Pump Console',
      body: 'Caisson gate sealed dry. Main centrifugal pumps 1 & 2 on standby; bilge auxiliary pressure nominal.',
      items: ['Drydock basin: Dry · Vessel: CNS Esopus under refit', 'Flood valves locked out during hull caulking', 'Derrick crane on north quay rails cleared for heavy lift'],
    },
    navy_watchbill: {
      kick: 'Esopus Navy Yard · Sailors\u2019 Quarters',
      title: 'Home Fleet Watch Bill & Berthing',
      body: 'Naval berths stowed, sea chests lashed, crew mess set, and head inspection passed.',
      items: ['Four-hour watch rotation on Pier 1 & Main Gate', 'Morning quarters on the Navy Yard parade square at 07:30', 'Crew mess & washroom through the north doors'],
    },
    af_ready_board: {
      kick: 'Air Force Academy · Pilots\u2019 Ready Room',
      title: 'Republic Airspace & Sortie Briefing Board',
      body: 'Pilots\u2019 ready room rigged for mission briefings. Republic Airfield Runway 09/27 active to the north.',
      items: ['Assigned types: FVII7 Sovereign, V-9 Wraith, ARH-66 Phantom', 'Flight gear lockers stocked in the east bay', 'Flight-planning tables & weather radio through the north door'],
    },
    af_flight_plan: {
      kick: 'Air Force Academy · Flight-Planning Room',
      title: 'Aeronautical Charts & Weather Telemetry',
      body: 'Current Republic Airfield wind 270 deg at 12 kt, clear visibility 10 nm, active runway 09/27.',
      items: ['Navigation charts laid out for intercept, stealth strike & recon', 'Weather radio console monitoring Esopus river valley', 'Step north to Republic Airfield apron to launch sorties'],
    },
    af_cadet_study: {
      kick: 'Air Force Academy · Cadet Wing',
      title: 'Cadet Squadron Study Desk & Orders',
      body: 'Aeronautics textbooks, slide rules, and flight-navigation drills laid out for the cadet squadron.',
      items: ['Morning formation on the Academy parade ground', 'Flight gear lockers along the south corridor', 'Washroom through the north archway'],
    },
  };

  const info = infoMap[sp.prop];
  if (!info) return;
  if (typeof G.ui?.sheet === 'function') {
    await G.ui.sheet((doc, done) => {
      doc.append(el('div', { class: 'kick' }, info.kick), el('h2', null, info.title));
      doc.append(el('p', null, info.body));
      doc.append(el('ul', null, ...info.items.map((t) => el('li', null, t))));
      doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Close')));
    });
    try { G.ui?.endTalk?.(); } catch (_) { }
  } else {
    G.ui?.toast?.(info.title + ': ' + info.body, 4500);
  }
}
