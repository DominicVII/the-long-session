// racetrack.js — JAP-82: the Republic Motor Speedway, a dedicated 3D racetrack on the open south field,
// separate from Kings Bend Stadium. F1 races run on its asphalt oval; Neon Tron events switch the surface,
// kerbs and barriers into glowing cyan / amber / magenta light-ribbons (setNeon). Lean by design: shared
// geometries and materials, the whole group hidden and paused when the player is far away, and at most
// 28 real named citizen spectators, culled when the player is outside the track.
import * as THREE from 'three';
import { buildCharacter, randomLook } from '../actors/rig.js';
import { ensureWorldCitizens } from './stadiumlife.js';

export const RACETRACK = Object.freeze({
  name: 'Republic Motor Speedway',
  cx: 550, cz: 560,            // centre of the oval, on the horizon field south of the playable rectangle (z > 300)
  a: 120, b: 58,               // centreline radii: 240 m long, 116 m wide oval; circuit ≈ 577 m
  width: 14,                   // asphalt width
  apron: 4,                    // flat runoff apron outside the asphalt
  bankDeg: 11,                 // banking at the apex of each turn (0 on the straights)
});

const T = RACETRACK;
const N = 192;                 // samples round the circuit
const INNER = Math.min(T.a, T.b) - T.width / 2;   // inner edge radius at the turns (44 m): everything inside is infield

// ---------------------------------------------------------------- the oval
// returns { x, z, nx, nz, bank, turn } at parameter t (0..1), lapT measured from the start/finish line
function ovalAt(t, rOff = 0) {
  const th = t * Math.PI * 2;
  const c = Math.cos(th), s = Math.sin(th);
  // outward normal of the ellipse
  let nx = c / T.a, nz = s / T.b; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  const turn = Math.abs(s);                       // 0 on the straights' middles... use curvature proxy below
  const bank = (T.bankDeg * Math.PI / 180) * Math.pow(Math.abs(s), 0.7);
  return { x: T.cx + (T.a) * c + nx * rOff, z: T.cz + (T.b) * s + nz * rOff, nx, nz, bank, turn, th };
}
// The start/finish line sits on the south straight, at the middle (theta = PI/2 → t = 0.25). Shift so lapT 0 = line.
const START_T = 0.25;
export function trackPoint(lapT, rOff = 0) { return ovalAt((lapT + START_T) % 1, rOff); }
export const CIRCUIT_M = (() => { let L = 0, p = ovalAt(0); for (let i = 1; i <= 720; i++) { const q = ovalAt(i / 720); L += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return L; })();

// height of the asphalt at radial offset rOff (negative = toward the infield)
function surfY(p, rOff) { return 0.04 + Math.tan(p.bank) * (rOff + T.width / 2); }

let RT = null;

function stripGeometry(r0, r1, yLift0, yLift1, segFn, colorFn) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = ovalAt(t);
    for (const [k, r] of [[0, r0], [1, r1]]) {
      pos.push(p.x + p.nx * r, surfY(p, r) + (k ? yLift1 : yLift0), p.z + p.nz * r);
      const c = colorFn ? colorFn(i, k) : [1, 1, 1]; col.push(c[0], c[1], c[2]);
    }
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a vertical ribbon (barrier / wall) along the oval at radial offset r, from y0 to y1 above the surface
function wallGeometry(r, h0, h1) {
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = ovalAt(i / N), y = surfY(p, r);
    pos.push(p.x + p.nx * r, y + h0, p.z + p.nz * r, p.x + p.nx * r, y + h1, p.z + p.nz * r);
    if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function buildTrack(G) {
  const grp = new THREE.Group(); grp.name = 'republic-motor-speedway';
  const M = {
    ground: new THREE.MeshStandardMaterial({ color: 0x4f6b3a, roughness: 1 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }),
    apron: new THREE.MeshStandardMaterial({ color: 0x6d7f8c, roughness: 0.95, side: THREE.DoubleSide }),
    infield: new THREE.MeshStandardMaterial({ color: 0x3f6a34, roughness: 1 }),
    curb: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
    line: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.8, side: THREE.DoubleSide }),
    barrier: new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.6, roughness: 0.4 }),
    seatA: new THREE.MeshStandardMaterial({ color: 0xd8681a, roughness: 0.6 }),
    seatB: new THREE.MeshStandardMaterial({ color: 0x1d2a44, roughness: 0.6 }),
    pit: new THREE.MeshStandardMaterial({ color: 0x555b63, roughness: 0.9 }),
    gantry: new THREE.MeshStandardMaterial({ color: 0x101418, emissive: 0x22ff88, emissiveIntensity: 1.4 }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x39f3ff, side: THREE.DoubleSide }),
    neonAmber: new THREE.MeshBasicMaterial({ color: 0xffb02e, side: THREE.DoubleSide }),
    neonMagenta: new THREE.MeshBasicMaterial({ color: 0xff3fd1, side: THREE.DoubleSide }),
    neonFloor: new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }),
  };
  const hw = T.width / 2;

  // ground pad under the whole facility
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(T.a * 2 + 90, T.b * 2 + 100), M.ground);
  pad.rotation.x = -Math.PI / 2; pad.position.set(T.cx, 0.005, T.cz + 6); pad.receiveShadow = true; grp.add(pad);

  // asphalt with a darker racing line and subtle tone bands
  const asphaltGeo = stripGeometry(-hw, hw, 0, 0, null, (i, k) => (i % 16 < 8 ? [0.2, 0.2, 0.21] : [0.23, 0.23, 0.24]));
  const asphalt = new THREE.Mesh(asphaltGeo, M.asphalt); asphalt.receiveShadow = true; grp.add(asphalt);
  const apron = new THREE.Mesh(stripGeometry(hw, hw + T.apron, -0.005, -0.02), M.apron); grp.add(apron);
  const apronIn = new THREE.Mesh(stripGeometry(-hw - 3, -hw, -0.02, -0.005), M.apron); grp.add(apronIn);

  // infield grass
  const inG = new THREE.Shape();
  for (let i = 0; i <= 96; i++) { const p = ovalAt(i / 96, -hw - 3); if (i === 0) inG.moveTo(p.x - T.cx, -(p.z - T.cz)); else inG.lineTo(p.x - T.cx, -(p.z - T.cz)); }
  const infield = new THREE.Mesh(new THREE.ShapeGeometry(inG, 1), M.infield);
  infield.rotation.x = -Math.PI / 2; infield.position.set(T.cx, 0.02, T.cz); grp.add(infield);

  // red / white apex kerbs on the inside and outside edges of both turns
  const kerbCol = (i) => (Math.floor(i / 2) % 2 ? [0.85, 0.1, 0.1] : [0.95, 0.95, 0.95]);
  const kerbIn = new THREE.Mesh(stripGeometry(-hw - 1.2, -hw, 0.03, 0.0, null, kerbCol), M.curb);
  const kerbOut = new THREE.Mesh(stripGeometry(hw, hw + 1.2, 0.0, 0.03, null, kerbCol), M.curb);
  grp.add(kerbIn, kerbOut);
  // start/finish line
  const sf = trackPoint(0); const sfMesh = new THREE.Mesh(box(1.2, 0.02, T.width), M.line);
  sfMesh.position.set(sf.x, surfY(sf, 0) + 0.012, sf.z); sfMesh.rotation.y = Math.atan2(sf.nx, sf.nz) + Math.PI / 2; grp.add(sfMesh);

  // barriers: outer guardrail and inner wall
  const outerR = hw + T.apron, innerR = -hw - 3;
  const outerWall = new THREE.Mesh(wallGeometry(outerR, 0, 1.25), M.barrier); grp.add(outerWall);
  const innerWall = new THREE.Mesh(wallGeometry(innerR, 0, 1.0), M.concrete); grp.add(innerWall);

  // pit lane: inside the south straight, with a low pit wall and garage row
  const pitZ0 = T.cz + INNER - 12, pit = new THREE.Group();
  const pitLane = new THREE.Mesh(box(120, 0.03, 7), M.pit); pitLane.position.set(T.cx, 0.03, T.cz + INNER - 5.2); pit.add(pitLane);
  const pitWall = new THREE.Mesh(box(120, 1.0, 0.4), M.concrete); pitWall.position.set(T.cx, 0.5, T.cz + INNER - 1.4); pit.add(pitWall);
  const garages = new THREE.InstancedMesh(box(13.5, 4.2, 6), M.concrete, 8), gm = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) { gm.makeTranslation(T.cx - 52.5 + i * 15, 2.1, T.cz + INNER - 12.2); garages.setMatrixAt(i, gm); }
  pit.add(garages); grp.add(pit);

  // grandstands: main stand south of the front straight (outside), second stand on the north outside
  const seats = [];
  const standMat = M.concrete;
  const buildStand = (side, rows, len) => {
    const g = new THREE.Group();
    const zEdge = T.cz + side * (T.b + hw + T.apron + 3);
    for (let r = 0; r < rows; r++) {
      const z = zEdge + side * (r * 1.1 + 0.6), y = 0.6 + r * 0.55;
      const step = new THREE.Mesh(box(len, y, 1.1), standMat); step.position.set(T.cx, y / 2, z); g.add(step);
      const n = Math.floor(len / 0.62);
      const sMesh = new THREE.InstancedMesh(box(0.48, 0.42, 0.46), r % 2 ? M.seatA : M.seatB, n);
      for (let k = 0; k < n; k++) { const x = T.cx - len / 2 + 0.31 + k * 0.62; gm.makeTranslation(x, y + 0.21, z); sMesh.setMatrixAt(k, gm); if (r < 3 && k % 3 === 0) seats.push({ x, y: y + 0.42, z, foot: y, yaw: side > 0 ? Math.PI : 0, row: r, tier: side > 0 ? 0 : 1 }); }
      g.add(sMesh);
    }
    const roofY = 0.6 + rows * 0.55 + 4.2;
    const roof = new THREE.Mesh(box(len + 2, 0.3, rows * 1.1 + 2), M.steel); roof.position.set(T.cx, roofY, zEdge + side * (rows * 0.55 + 0.4)); g.add(roof);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(box(0.35, roofY, 0.35), M.steel); post.position.set(T.cx + sx * (len / 2 - 0.5), roofY / 2, zEdge + side * (rows * 1.1 + 0.8)); g.add(post); }
    return g;
  };
  grp.add(buildStand(1, 9, 110));
  grp.add(buildStand(-1, 6, 80));

  // start/finish gantry across the track, with a glowing timing board
  const gantry = new THREE.Group();
  const span = T.width + T.apron + 8;
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(box(0.6, 8.5, 0.6), M.steel); leg.position.set(sf.x, 4.25, sf.z + s * span / 2); gantry.add(leg); }
  const beam = new THREE.Mesh(box(1.0, 1.4, span + 0.6), M.steel); beam.position.set(sf.x, 8.4, sf.z); gantry.add(beam);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const cx2 = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4), new THREE.MeshBasicMaterial({ map: tex }));
  board.position.set(sf.x - 0.55, 6.6, sf.z); board.rotation.y = -Math.PI / 2; gantry.add(board);
  const board2 = board.clone(); board2.position.x = sf.x + 0.55; board2.rotation.y = Math.PI / 2; gantry.add(board2);
  const lamps = new THREE.Mesh(box(0.3, 0.3, span - 2), M.gantry); lamps.position.set(sf.x, 7.6, sf.z); gantry.add(lamps);
  grp.add(gantry);

  // neon light-grid overlay (hidden until a Neon Tron event runs)
  const neon = new THREE.Group(); neon.name = 'speedway-neon'; neon.visible = false;
  const nFloor = new THREE.Mesh(asphaltGeo, M.neonFloor); nFloor.position.y = 0.004; neon.add(nFloor);
  neon.add(new THREE.Mesh(stripGeometry(-hw - 0.15, -hw + 0.25, 0.05, 0.05), M.neonCyan));
  neon.add(new THREE.Mesh(stripGeometry(hw - 0.25, hw + 0.15, 0.05, 0.05), M.neonCyan));
  neon.add(new THREE.Mesh(stripGeometry(-0.12, 0.12, 0.05, 0.05), M.neonAmber));
  const nOut = new THREE.Mesh(wallGeometry(outerR - 0.05, 1.2, 1.45), M.neonMagenta); neon.add(nOut);
  const nIn = new THREE.Mesh(wallGeometry(innerR + 0.05, 0.95, 1.2), M.neonCyan); neon.add(nIn);
  // grid lines across the track every ~12 m
  const gridGeo = box(0.18, 0.02, T.width - 0.6), gridN = Math.round(CIRCUIT_M / 12);
  const grid = new THREE.InstancedMesh(gridGeo, M.neonAmber, gridN); const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < gridN; i++) { const p = trackPoint(i / gridN), nx = trackPoint(i / gridN + 0.001); const yaw = Math.atan2(nx.x - p.x, nx.z - p.z); q.setFromAxisAngle(up, yaw); gm.compose(new THREE.Vector3(p.x, surfY(p, 0) + 0.05, p.z), q, one); grid.setMatrixAt(i, gm); }
  neon.add(grid);
  grp.add(neon);

  // entry plaza: south of the main grandstand, joined to the south edge of the town by a paved walk
  const gateZ = T.cz + T.b + hw + T.apron + 3 + 9 * 1.1 + 5;
  const walk = new THREE.Mesh(box(6, 0.03, gateZ - 300 + 2), M.concrete); walk.position.set(T.cx, 0.02, (gateZ + 300) / 2 - 1); grp.add(walk);
  const plaza = new THREE.Mesh(box(40, 0.03, 12), M.concrete); plaza.position.set(T.cx, 0.022, gateZ); grp.add(plaza);
  const signCv = document.createElement('canvas'); signCv.width = 1024; signCv.height = 160; const sx = signCv.getContext('2d');
  sx.fillStyle = '#0d1a2b'; sx.fillRect(0, 0, 1024, 160); sx.fillStyle = '#f0b43c'; sx.font = 'bold 78px Georgia, serif'; sx.textAlign = 'center'; sx.fillText('REPUBLIC MOTOR SPEEDWAY', 512, 106);
  const signTex = new THREE.CanvasTexture(signCv); signTex.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const post = new THREE.Mesh(box(0.4, 7, 0.4), M.steel); post.position.set(T.cx + s * 11, 3.5, gateZ + 5); grp.add(post); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(T.cx, 6.2, gateZ + 5.25); grp.add(sign);
  const signB = sign.clone(); signB.rotation.y = Math.PI; signB.position.z = gateZ + 4.75; grp.add(signB);

  G.scene.add(grp);
  return { grp, M, neon, seats, board: { cv, cx: cx2, tex }, gate: { x: T.cx, z: gateZ }, asphalt, kerbIn, kerbOut };
}

// ---------------------------------------------------------------- collision (lean: posts round the outer fence and the stand backs)
function addCollision(G, B) {
  if (!G.phys?.addCyl) return;
  const hw = T.width / 2;
  for (let i = 0; i < 72; i++) { const p = ovalAt(i / 72, hw + T.apron + 0.3); G.phys.addCyl(p.x, p.z, 0.9, 0, 1.3, 'speedway-fence'); }
  for (let i = 0; i < 56; i++) { const p = ovalAt(i / 56, -hw - 3); G.phys.addCyl(p.x, p.z, 0.8, 0, 1.0, 'speedway-inner'); }
  const zBack = T.cz + (T.b + hw + T.apron + 3) + 9 * 1.1 + 1.2;
  for (let x = T.cx - 55; x <= T.cx + 55; x += 3) G.phys.addCyl(x, zBack, 1.6, 0, 6, 'speedway-stand');
  const zBackN = T.cz - (T.b + hw + T.apron + 3) - 6 * 1.1 - 1.2;
  for (let x = T.cx - 40; x <= T.cx + 40; x += 3) G.phys.addCyl(x, zBackN, 1.6, 0, 5, 'speedway-stand');
  G.phys.addBox(T.cx - 60, 0, T.cz + INNER - 15.4, T.cx + 60, 4.2, T.cz + INNER - 9.2, 'speedway-garages');
}

// ---------------------------------------------------------------- spectators: real named citizens, capped at 28
const CROWD_CAP = 28;
function buildSpectators(G, seats) {
  const grp = new THREE.Group(); grp.name = 'speedway-crowd'; G.scene.add(grp);
  let pool = [];
  try { pool = ensureWorldCitizens(G, 320) || []; } catch (e) { pool = G.seed?.npcs || []; }
  const you = G.seed?.you?.name;
  pool = pool.filter((c) => c?.name && c.name !== you);
  const rigs = [];
  const pick = seats.filter((s) => s.tier === 0);
  const step = Math.max(1, Math.floor(pick.length / CROWD_CAP));
  for (let i = 0, k = 0; i < pick.length && rigs.length < CROWD_CAP; i += step, k++) {
    const s = pick[i], cit = pool[(k * 11 + 5) % Math.max(1, pool.length)]; if (!cit) break;
    try {
      const look = cit.look ? [...cit.look] : randomLook('cit:' + cit.name, { fem: k % 2 === 1 });
      const rig = buildCharacter(look, { detail: 1 });
      rig.mesh.position.set(s.x, s.y, s.z); rig.mesh.rotation.y = s.yaw;
      const b = rig.bones || {};
      if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - 0.30;
      if (b.thighL) b.thighL.rotation.x = -1.42; if (b.thighR) b.thighR.rotation.x = -1.42;
      if (b.shinL) b.shinL.rotation.x = 1.38; if (b.shinR) b.shinR.rotation.x = 1.38;
      grp.add(rig.mesh); rigs.push({ rig, phase: k * 0.7, name: cit.name });
    } catch (e) { /* a rig that fails to build is simply not seated */ }
  }
  return { grp, rigs };
}

export function initRacetrack(G) {
  if (RT && RT.G === G) return G.racetrack;
  const B = buildTrack(G);
  try { addCollision(G, B); } catch (e) { console.warn('speedway collision', e); }
  let crowd = null;
  try { crowd = buildSpectators(G, B.seats); } catch (e) { console.warn('speedway crowd', e); }
  const entry = { x: B.gate.x, y: 0.15, z: B.gate.z + 2, yaw: Math.PI };
  const info = { cx: T.cx, cz: T.cz, entry, seats: B.seats, name: T.name, group: B.grp, circuit: CIRCUIT_M,
    bounds: { x0: T.cx - T.a - 45, x1: T.cx + T.a + 45, z0: T.cz - T.b - 45, z1: T.cz + T.b + 55 } };
  (G.city ||= {}).racetrack = info;
  let neonOn = false, boardText = '';
  const setBoard = (lines) => {
    const key = lines.join('|'); if (key === boardText) return; boardText = key;
    const x = B.board.cx; x.fillStyle = neonOn ? '#04060c' : '#0b0d11'; x.fillRect(0, 0, 512, 96);
    x.fillStyle = neonOn ? '#39f3ff' : '#f0b43c'; x.textAlign = 'center';
    x.font = 'bold 34px Georgia, serif'; x.fillText(lines[0] || T.name.toUpperCase(), 256, 40);
    x.font = '24px sans-serif'; x.fillStyle = '#f3ead8'; x.fillText(lines[1] || 'Republic Grand Prix Series', 256, 78);
    B.board.tex.needsUpdate = true;
  };
  setBoard([]);
  const api = G.racetrack = {
    ...info, trackPoint, circuit: CIRCUIT_M, surfaceY: (lapT, rOff = 0) => surfY(trackPoint(lapT, rOff), rOff),
    setNeon(on) {
      on = !!on; if (on === neonOn) return; neonOn = on; B.neon.visible = on;
      B.asphalt.visible = !on; B.kerbIn.material = on ? B.M.neonAmber : B.M.curb; B.kerbOut.material = on ? B.M.neonAmber : B.M.curb;
      boardText = ''; setBoard(on ? ['NEON TRON · LIGHT-GRID', 'Republic Light-Grid League'] : []);
    },
    neon: () => neonOn, setBoard,
    crowd: () => crowd?.rigs?.map((r) => r.name) || [],
  };
  G.goRacetrack = (seat = false) => {
    const s = seat ? B.seats.find((q) => q.row === 2) : null;
    if (s && G.player?.sitOn) { try { G.teleport?.(s.x, s.foot + 0.1, s.z + 1.2, s.yaw); G.player.sitOn({ ...s, kind: 'stand', room: 'speedway', label: T.name }); return; } catch (e) { /* fall through to the entry */ } }
    G.teleport?.(entry.x, entry.y, entry.z, entry.yaw);
  };
  RT = { G };
  let last = 0, animT = 0, warned = false;
  (G.tickers ||= []).push(() => { try {
    const now = performance.now() / 1000; last = now;
    const p = G.player?.body?.pos; if (!p) return;
    const d = Math.hypot(p.x - T.cx, p.z - T.cz);
    const near = d < 650; if (B.grp.visible !== near) B.grp.visible = near;
    if (crowd) { const cv = d < 190; if (crowd.grp.visible !== cv) crowd.grp.visible = cv;
      if (cv && now - animT > 0.066) { animT = now; for (const w of crowd.rigs) { const b = w.rig.bones || {}, ph = now * 1.6 + w.phase; if (b.head) b.head.rotation.y = Math.sin(ph * 0.5) * 0.18; if (b.upperArmR) b.upperArmR.rotation.x = -0.3 + Math.sin(ph) * 0.12; } } }
    if (near && neonOn) { const pulse = 0.8 + Math.sin(now * 2.2) * 0.2; B.M.neonCyan.color.setRGB(0.22 * pulse, 0.95 * pulse, 1 * pulse); }
  } catch (e) { if (!warned) { warned = true; console.warn('speedway', e); } } });
  return api;
}
export default initRacetrack;
