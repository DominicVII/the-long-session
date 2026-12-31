// Lazy-built, fully disposable Stadium Concourse & Home Club Locker Room interior.
// Built on demand when entering Kings Bend Ground; 100% disposed (geometries, materials, textures,
// lights, physics colliders, and interaction spots) on exit so zero draw calls or GPU memory linger.
// Zero Math.random(): every locker nameplate, standings board, and formation comes from real_leagues.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sleep } from '../util.js';
import { getLeague, findClub, standingsOf } from '../game/real_leagues.js';

const OX = -1950, OZ = -1450, Y0 = 0.15;
let activeVisit = null;

function bx(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}
function cyl(rt, rb, h, seg, x = 0, y = 0, z = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}
function cleanMerge(list) {
  const clean = list.map((g) => {
    const o = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(o.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') o.deleteAttribute(k);
    }
    return o;
  });
  return clean.length > 1 ? mergeGeometries(clean) : clean[0];
}

function makeBoardTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildInteriorGeometry(G) {
  const root = new THREE.Group();
  root.name = 'stadiumInterior';
  root.position.set(OX, Y0, OZ);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const mat = (opts) => { const m = new THREE.MeshStandardMaterial(opts); ownedMats.push(m); return m; };
  const addMerged = (geos, m) => {
    const merged = cleanMerge(geos);
    ownedGeos.push(merged);
    const mesh = new THREE.Mesh(merged, m);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  // Materials
  const mStone = mat({ color: 0xd4cbb8, roughness: 0.78 });
  const mFloor = mat({ color: 0x3b4046, roughness: 0.55 });
  const mWoodFloor = mat({ color: 0x6b4b2f, roughness: 0.62 });
  const mOak = mat({ color: 0x52341e, roughness: 0.58 });
  const mBrass = mat({ color: 0xc9a24a, roughness: 0.32, metalness: 0.85 });
  const mRoyal = mat({ color: 0x1e4a8a, roughness: 0.55 });
  const mCeil = mat({ color: 0x262b30, roughness: 0.9 });
  const mGlass = mat({ color: 0x9ec4d8, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.38 });
  const mLamp = mat({ color: 0xfff0c8, emissive: 0xffe2a0, emissiveIntensity: 0.9, roughness: 0.3 });

  // 1. Concourse Hall: x[-11, 11], z[-9, 2], H=5.2
  // 2. Home Locker Room: x[-9, 9], z[2, 13], H=4.2
  addMerged([bx(22, 0.2, 11, 0, -0.1, -3.5)], mFloor);
  addMerged([bx(18, 0.2, 11, 0, -0.1, 7.5)], mWoodFloor);
  addMerged([
    bx(22, 0.25, 11, 0, 5.2, -3.5),
    bx(18, 0.25, 11, 0, 4.2, 7.5),
  ], mCeil);

  // Outer & divider walls (with wide central tunnel opening x[-2.6, 2.6] at z=2)
  addMerged([
    bx(22.4, 5.2, 0.4, 0, 2.6, -9.0),     // south exit wall
    bx(0.4, 5.2, 11.2, -11.0, 2.6, -3.5), // west concourse wall
    bx(0.4, 5.2, 11.2, 11.0, 2.6, -3.5),  // east concourse wall
    bx(8.4, 5.2, 0.5, -6.8, 2.6, 2.0),    // divider west
    bx(8.4, 5.2, 0.5, 6.8, 2.6, 2.0),     // divider east
    bx(5.4, 1.8, 0.5, 0, 4.3, 2.0),       // tunnel arch lintel
    bx(18.4, 4.2, 0.4, 0, 2.1, 13.0),     // north locker wall
    bx(0.4, 4.2, 11.2, -9.0, 2.1, 7.5),   // west locker wall
    bx(0.4, 4.2, 11.2, 9.0, 2.1, 7.5),    // east locker wall
  ], mStone);

  // Concourse wainscoting, concession counter (west), trophy cases (east), locker room benches
  addMerged([
    bx(2.0, 1.05, 6.2, -9.4, 0.525, -3.5), // concession counter
    bx(1.2, 0.9, 5.8, 9.8, 0.45, -3.5),    // trophy cabinet base
    bx(1.2, 0.14, 5.8, 9.8, 2.35, -3.5),   // trophy cabinet crown
    bx(5.2, 0.48, 0.9, 0, 0.24, 7.5),      // locker center bench
    bx(1.4, 0.65, 0.85, 0, 0.325, 10.6),   // kit trunk
    bx(2.4, 2.8, 0.16, 0, 1.4, -8.75),     // exit double-door frame
  ], mOak);

  // Trophy glass front
  addMerged([bx(0.06, 1.4, 5.6, 9.22, 1.6, -3.5)], mGlass);

  // Brass trophies, coffee urn, and door handles
  addMerged([
    cyl(0.22, 0.16, 0.55, 12, -9.6, 1.32, -5.0), // concession brass urn
    cyl(0.18, 0.11, 0.48, 12, 9.8, 1.15, -5.2),  // championship cup 1
    cyl(0.22, 0.12, 0.62, 12, 9.8, 1.22, -3.5),  // championship cup 2
    cyl(0.18, 0.11, 0.48, 12, 9.8, 1.15, -1.8),  // championship cup 3
    bx(0.06, 0.45, 0.08, -0.18, 1.15, -8.62),    // door pull L
    bx(0.06, 0.45, 0.08, 0.18, 1.15, -8.62),     // door pull R
  ], mBrass);

  // Club royal-blue banners over the tunnel arch and walls
  addMerged([
    bx(4.8, 0.65, 0.08, 0, 3.85, 1.72),
    bx(1.1, 2.2, 0.06, -4.4, 3.4, 1.72),
    bx(1.1, 2.2, 0.06, 4.4, 3.4, 1.72),
  ], mRoyal);

  // Instanced Player Lockers (10 stalls: 5 on west wall, 5 on east wall) + Hanging Jerseys
  const lockerGeo = cleanMerge([
    bx(0.85, 2.15, 1.4, 0, 1.075, 0),
    bx(0.95, 0.45, 1.35, 0.18, 0.225, 0), // bench lip
  ]);
  const jerseyGeo = cleanMerge([
    bx(0.14, 0.72, 0.48, 0, 1.45, 0),
    bx(0.14, 0.24, 0.78, 0, 1.66, 0),
  ]);
  ownedGeos.push(lockerGeo, jerseyGeo);
  const lockers = new THREE.InstancedMesh(lockerGeo, mOak, 10);
  const jerseys = new THREE.InstancedMesh(jerseyGeo, mRoyal, 10);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    const z = 4.0 + i * 1.75;
    // West wall
    dummy.position.set(-8.3, 0, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    lockers.setMatrixAt(i, dummy.matrix);
    dummy.position.set(-8.05, 0, z); dummy.updateMatrix();
    jerseys.setMatrixAt(i, dummy.matrix);
    // East wall
    dummy.position.set(8.3, 0, z); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix();
    lockers.setMatrixAt(i + 5, dummy.matrix);
    dummy.position.set(8.05, 0, z); dummy.updateMatrix();
    jerseys.setMatrixAt(i + 5, dummy.matrix);
  }
  lockers.instanceMatrix.needsUpdate = true;
  jerseys.instanceMatrix.needsUpdate = true;
  root.add(lockers, jerseys);

  // Instanced Pendant Lamps (6 lamps across concourse & locker room)
  const lampGeo = cyl(0.28, 0.36, 0.26, 12, 0, 0, 0);
  ownedGeos.push(lampGeo);
  const lamps = new THREE.InstancedMesh(lampGeo, mLamp, 6);
  const lampPts = [[-5.5, 4.4, -3.5], [0, 4.4, -3.5], [5.5, 4.4, -3.5], [-3.8, 3.6, 7.5], [0, 3.6, 7.5], [3.8, 3.6, 7.5]];
  lampPts.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    lamps.setMatrixAt(idx, dummy.matrix);
  });
  lamps.instanceMatrix.needsUpdate = true;
  root.add(lamps);

  // Warm interior point lights (only 3 total for crisp performance)
  const l1 = new THREE.PointLight(0xffe5b8, 22, 20, 1.5); l1.position.set(0, 4.1, -3.5);
  const l2 = new THREE.PointLight(0xffe5b8, 18, 18, 1.5); l2.position.set(0, 3.4, 7.5);
  const l3 = new THREE.PointLight(0xfff0d4, 10, 12, 1.6); l3.position.set(-7.5, 3.2, -3.5);
  root.add(l1, l2, l3);

  // Live Standings & Gate Board Canvas on north concourse wall
  const club = findClub(G, 'football', 'Nieuw Oranje') || standingsOf(G, 'football', false)[0];
  const standings = standingsOf(G, 'football', false).slice(0, 5);
  const boardTex = makeBoardTex(512, 280, (ctx, w, h) => {
    ctx.fillStyle = '#15202b'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f2d98c'; ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('KINGS BEND GROUND · LEAGUE BOARD', w / 2, 42);
    ctx.font = '18px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#e8e4da';
    standings.forEach((c, idx) => {
      ctx.fillText((idx + 1) + '. ' + c.name, 28, 84 + idx * 34);
      ctx.textAlign = 'right';
      ctx.fillText(c.w + '-' + c.l + ' (' + c.pf + '-' + c.pa + ')', w - 28, 84 + idx * 34);
      ctx.textAlign = 'left';
    });
    const avg = club?.finances?.homeGames ? Math.round(club.finances.attendanceTotal / club.finances.homeGames) : 12400;
    ctx.fillStyle = '#9ec5a8'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Home Avg Attendance: ' + avg.toLocaleString('en-US') + ' · Gate YTD ƒ' + (club?.finances?.gateYtd || 0).toLocaleString('en-US'), w / 2, h - 22);
  });
  ownedTex.push(boardTex);
  const boardMat = mat({ map: boardTex, roughness: 0.45 });
  const boardGeo = new THREE.PlaneGeometry(4.4, 2.4);
  ownedGeos.push(boardGeo);
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.position.set(-6.6, 2.6, 1.72);
  boardMesh.rotation.y = Math.PI;
  root.add(boardMesh);

  // Coach's Tactical Chalkboard in Locker Room (north wall)
  const starters = (club?.roster || []).filter((p) => p.starter).slice(0, 8);
  const chalkTex = makeBoardTex(512, 280, (ctx, w, h) => {
    ctx.fillStyle = '#1f2d24'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7a5c3a'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f0ebd8'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText((club?.name || 'HOME CLUB').toUpperCase() + ' · STARTING XI', w / 2, 40);
    ctx.font = '16px Georgia, serif'; ctx.textAlign = 'left';
    starters.forEach((p, idx) => {
      const col = idx < 4 ? 30 : 265;
      const row = idx % 4;
      ctx.fillText('#' + p.num + ' ' + (p.displayName || p.name).slice(0, 18) + ' (' + p.pos + ')', col, 86 + row * 42);
    });
  });
  ownedTex.push(chalkTex);
  const chalkMat = mat({ map: chalkTex, roughness: 0.8 });
  const chalkGeo = new THREE.PlaneGeometry(4.6, 2.4);
  ownedGeos.push(chalkGeo);
  const chalkMesh = new THREE.Mesh(chalkGeo, chalkMat);
  chalkMesh.position.set(0, 2.25, 12.76);
  chalkMesh.rotation.y = Math.PI;
  root.add(chalkMesh);

  // Physics colliders
  const cols = [];
  const addBox = (x0, y0, z0, x1, y1, z1) => {
    if (G.phys?.addBox) cols.push(G.phys.addBox(OX + x0, Y0 + y0, OZ + z0, OX + x1, Y0 + y1, OZ + z1, 'stadint'));
  };
  addBox(-11.2, 0, -9.2, 11.2, 5.2, -8.8);  // south wall
  addBox(-11.2, 0, -9.2, -10.8, 5.2, 2.2);  // west concourse
  addBox(10.8, 0, -9.2, 11.2, 5.2, 2.2);    // east concourse
  addBox(-11.2, 0, 1.75, -2.6, 5.2, 2.25);  // divider W
  addBox(2.6, 0, 1.75, 11.2, 5.2, 2.25);    // divider E
  addBox(-9.2, 0, 1.8, -8.8, 4.2, 13.2);    // west locker
  addBox(8.8, 0, 1.8, 9.2, 4.2, 13.2);      // east locker
  addBox(-9.2, 0, 12.8, 9.2, 4.2, 13.2);    // north locker
  addBox(-10.4, 0, -6.6, -8.4, 1.2, -0.4);  // concession counter

  // Interactive spots inside the interior
  const spots = [
    { kind: 'stadintx', key: 'stadint:exit', label: 'Exit to Kings Bend Ground', sub: 'Step back outside to the stadium plaza', x: OX, y: Y0 + 1.1, z: OZ - 8.1, r: 2.2 },
    { kind: 'stadboard', key: 'stadint:board', label: 'League Standings & Gate Board', sub: 'Check standings, attendance & club gate revenue', x: OX - 6.6, y: Y0 + 1.2, z: OZ + 0.6, r: 2.2 },
    { kind: 'stadlocker', key: 'stadint:locker', label: 'Home Club Locker Room & Chalkboard', sub: 'Inspect starting roster, contracts & club form', x: OX, y: Y0 + 1.2, z: OZ + 11.4, r: 2.4 },
    { kind: 'stadconcess', key: 'stadint:concess', label: 'Concourse Refreshment Counter', sub: 'Match-day concessions & stadium hospitality', x: OX - 7.8, y: Y0 + 1.1, z: OZ - 3.5, r: 2.2 },
  ];

  return { root, ownedGeos, ownedMats, ownedTex, cols, spots };
}

function disposeInterior(G, built) {
  if (!built) return;
  try { G.scene?.remove(built.root); } catch (_) { }
  for (const g of built.ownedGeos || []) { try { g.dispose(); } catch (_) { } }
  for (const m of built.ownedMats || []) { try { m.dispose(); } catch (_) { } }
  for (const t of built.ownedTex || []) { try { t.dispose(); } catch (_) { } }
  if (G.phys && built.cols?.length) {
    if (typeof G.phys.remove === 'function') {
      for (const c of built.cols) { try { G.phys.remove(c); } catch (_) { } }
    } else if (Array.isArray(G.phys.boxes)) {
      const set = new Set(built.cols);
      G.phys.boxes = G.phys.boxes.filter((b) => !set.has(b));
    }
  }
  const spotList = Array.isArray(G.director?.spots) ? G.director.spots : (Array.isArray(G.spots) ? G.spots : null);
  if (spotList && built.spots?.length) {
    const set = new Set(built.spots);
    for (let i = spotList.length - 1; i >= 0; i--) if (set.has(spotList[i])) spotList.splice(i, 1);
  }
}

export async function enterStadiumInterior(G, sp) {
  if (activeVisit) exitStadiumInterior(G);
  const ret = {
    x: G.player?.body?.pos?.x ?? sp?.x ?? 1240,
    y: G.player?.body?.pos?.y ?? 0.15,
    z: G.player?.body?.pos?.z ?? sp?.z ?? 75,
    yaw: G.player?.yaw ?? 0,
  };
  const built = buildInteriorGeometry(G);
  G.scene?.add(built.root);
  const spotList = Array.isArray(G.director?.spots) ? G.director.spots : (Array.isArray(G.spots) ? G.spots : null);
  if (spotList) spotList.push(...built.spots);
  activeVisit = { built, ret, sp };
  if (G.teleport) G.teleport(OX, Y0 + 0.05, OZ - 6.8, 0);
  await sleep(50);
  G.ui?.toast?.('Kings Bend Ground — Concourse & Home Locker Room', 3600);
  return { ok: true, spots: built.spots.length };
}

export function exitStadiumInterior(G) {
  if (!activeVisit) return { ok: false };
  const { built, ret } = activeVisit;
  activeVisit = null;
  disposeInterior(G, built);
  if (G.teleport) G.teleport(ret.x, ret.y, ret.z, ret.yaw);
  G.ui?.toast?.('Stepped back out to Kings Bend Plaza', 2500);
  return { ok: true };
}

export function isInStadiumInterior() {
  return !!activeVisit;
}

export async function stadiumInteriorSpot(G, sp) {
  const club = findClub(G, 'football', 'Nieuw Oranje') || standingsOf(G, 'football', false)[0];
  if (sp.kind === 'stadboard') {
    const f = club?.finances || {};
    const avg = f.homeGames ? Math.round((f.attendanceTotal || 0) / f.homeGames) : 0;
    G.ui?.toast?.((club?.name || 'Kings') + ' (' + (club?.w || 0) + '-' + (club?.l || 0) + ') · Avg Att. ' + avg.toLocaleString('en-US') + ' · Gate YTD ƒ' + (f.gateYtd || 0).toLocaleString('en-US'), 5000);
    return;
  }
  if (sp.kind === 'stadlocker') {
    const starters = (club?.roster || []).filter((p) => p.starter).slice(0, 4).map((p) => '#' + p.num + ' ' + (p.displayName || p.name)).join(', ');
    G.ui?.toast?.('Locker Room · Starters on the board: ' + (starters || 'Full squad ready'), 5000);
    return;
  }
  if (sp.kind === 'stadconcess') {
    G.ui?.toast?.('Concourse Counter · Hot coffee, pies, and match programmes — proceeds feed the club & stadium-quarter trade.', 4500);
  }
}
