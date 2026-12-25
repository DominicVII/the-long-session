import { teamIdentity, drawCrest } from './leagueid.js';
// The Kings Bend Ground on a League night. When the Kings play, their match is played here on the court, stroke for
// stroke the same match the League channel shows: the ball, the paddles and the two players working them, the board,
// the floodlights, and a crowd in the stands. The people of Esopus who chose to go are in it, and there is a seat for
// you among them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, bus, clamp } from '../util.js';
import { randomLook } from '../actors/rig.js';
import * as PG from './pong.js';
import { UNIFORMS, uniformLook } from './academies.js';
import { dress as svcDress } from './ribbons.js';
import { initStadiumLife, react as crowdReact, drawScreens , auditLiveRefCall } from './stadiumlife.js';
import { makeAthlete } from './jerseys.js';

const ground = (G) => G.city?.stadium || null;
const mins = (G) => ((G.clock.minute % 1440) + 1440) % 1440;
const hex = (c) => (typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c ?? 0x888888);
const nick = (t) => t.name.replace(t.st + ' ', '');
const fmtM = (mm) => { const h = Math.floor(mm / 60), x = Math.round(mm % 60); return `${((h + 11) % 12) + 1}:${String(x).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`; };
const NEAR = 170, FAR = 240, HEAR = 75;   // played within NEAR of the court, put away past FAR; heard within HEAR
// the match's own field is 100 by 60; the court is 18 m end to end and 10 m across
const toX = (S, gx) => S.cx - 9 + gx * 0.18, toZ = (S, gy) => S.cz - 5 + gy / 6;

let K = null;   // what is built, once
const PONGI = [0, 1].map((side) => ({ side, bx: 50, by: 30, py: 30, vx: 0, wait: 0, hits: 0, server: -1, t: null }));   // JAP-108
let RL = null;  // the rallies, which have the pitch when one is on
let R = null;   // tonight's match at the Ground, while you are near it

// ---- the seats: every tier of the four stands, front edge toward the pitch
function seatsOf(S) {
  const out = [], iz0 = S.z0 + 8, iz1 = S.z1 - 8, gm = (S.z0 + S.z1) / 2;
  for (let t = 0; t < 4; t++) {
    const y = 0.15 + (t + 1) * 0.55, o2 = t * 1.6;
    for (let x = S.x0 + 1.6; x <= S.x1 - 1.6; x += 0.62) {
      out.push({ x, y, z: S.z0 + 7 - o2 - 0.32, yaw: 0, st: 'N', t });
      out.push({ x, y, z: S.z1 - 7 + o2 + 0.32, yaw: Math.PI, st: 'S', t });
    }
    for (let z = iz0 + 0.5; z <= iz1 - 0.5; z += 0.62) {
      out.push({ x: S.x0 + 8 - o2 - 0.32, y, z, yaw: Math.PI / 2, st: 'W', t });
      if (Math.abs(z - gm) > 1.7) out.push({ x: S.x1 - 8 + o2 + 0.32, y, z, yaw: -Math.PI / 2, st: 'E', t });   // an aisle to the gate
    }
  }
  return out;
}

// ---- built once, the first League night you come near
function build(G, S) {
  const grp = new THREE.Group(); grp.name = 'groundmatch'; grp.visible = false; G.scene.add(grp);
  const M = G.M;
  // the ball, lit from within so it reads from the back of the stands, and a short trail behind it
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe2a0, emissiveIntensity: 0.85, roughness: 0.35 }));
  ball.castShadow = true; grp.add(ball);
  const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.2, depthWrite: false }), 6);
  trail.frustumCulled = false; grp.add(trail);
  // authentic ping pong paddles (wooden grip handle + team-colored rubber paddle face — no hockey sticks!)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f28, roughness: 0.65 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.4, metalness: 0.35 });
  const pads = [0, 1].map((k) => {
    const g = new THREE.Group(), o = k ? 1 : -1;
    const mat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.42, emissive: 0x000000, emissiveIntensity: 0.28 });
    // main hitting paddle blade (scaled on Z by the match paddle reach)
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.72), mat); board.position.set(0, 0.78, 0); board.castShadow = true; g.add(board);
    // gold edge trim around the ping pong paddle face
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.45, 0.75), rimMat); rim.position.set(0, 0.78, 0); rim.scale.set(0.85, 1, 1); g.add(rim);
    // short turned wooden ping pong handle angled toward the player's hand
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.32, 10), woodMat);
    handle.position.set(o * 0.14, 0.78, -0.46);
    handle.rotation.x = Math.PI / 2;
    handle.rotation.z = -o * 0.35;
    handle.castShadow = true; g.add(handle);
    g.visible = false; grp.add(g); return { g, board, mat };
  });
  // the board above the south wall, facing the north stand: the sides, the score, the players, what is on
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const bw = 10.4, bh = 3.9, bz = S.z1 - 7.8, by = 10.8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); face.position.set(S.cx, by, bz - 0.14); face.rotation.y = Math.PI; grp.add(face);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, bh + 0.4, 0.24), M.iron); frame.position.set(S.cx, by, bz); grp.add(frame);
  for (const sx of [-1, 1]) { const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.2, 0.22), M.iron); strut.position.set(S.cx + sx * (bw / 2 - 1.4), by + bh / 2 + 3.1, bz); grp.add(strut); }
  // the floodlights: a lit face under each lamp head, and the beam down to the court on a dark night
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3da, toneMapped: false, side: THREE.DoubleSide });
  const lamps = new THREE.Group(); grp.add(lamps);
  // the light itself: anchors for the engine's pooled lamps, which light the pitch and the stands after dark
  const glow = [];
  for (const [a, b] of [[S.x0 + 2, S.z0 + 2], [S.x1 - 2, S.z0 + 2], [S.x0 + 2, S.z1 - 2], [S.x1 - 2, S.z1 - 2]]) {
    const lf = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.9), lampMat); lf.position.set(a, 15.97, b); lf.rotation.x = Math.PI / 2; lamps.add(lf);
    glow.push({ x: a + (a < S.cx ? 2 : -2), y: 14, z: b + (b < S.cz ? 2 : -2), color: 0xfff1d8, intensity: 900, range: 46, room: 'street', ground: true });
  }
  glow.push({ x: S.cx, y: 11, z: S.cz, color: 0xfff1d8, intensity: 520, range: 30, room: 'street', ground: true });
  // the crowd: figures seated on the tiers, one draw for the coats and one for the heads
  const seats = seatsOf(S);
  const tone = (g, v) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
  const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const parts = [tone(cyl(0.15, 0.18, 0.5, 8).scale(1, 1, 0.72).rotateX(0.1).translate(0, 0.29, -0.05), 1)];
  for (const sx of [-1, 1]) parts.push(
    tone(cyl(0.05, 0.045, 0.3).rotateX(-0.35).translate(sx * 0.2, 0.38, 0.03), 1),              // upper arm
    tone(cyl(0.042, 0.038, 0.28).rotateX(Math.PI / 2 + 0.4).translate(sx * 0.17, 0.19, 0.21), 1),   // forearm, on the thigh
    tone(cyl(0.075, 0.068, 0.42).rotateX(Math.PI / 2).translate(sx * 0.1, 0.04, 0.15), 0.5),      // thigh
    tone(cyl(0.06, 0.055, 0.44).translate(sx * 0.1, -0.2, 0.38), 0.5),                            // shin
    tone(new THREE.BoxGeometry(0.09, 0.06, 0.2).translate(sx * 0.1, -0.43, 0.43), 0.12));          // shoe
  const skinG = mergeGeometries([new THREE.SphereGeometry(0.1, 10, 8).scale(0.92, 1.1, 1).translate(0, 0.73, -0.03), cyl(0.048, 0.055, 0.1).translate(0, 0.61, -0.04),
    new THREE.SphereGeometry(0.042, 6, 4).translate(-0.15, 0.13, 0.35), new THREE.SphereGeometry(0.042, 6, 4).translate(0.15, 0.13, 0.35)]);
  const hairG = new THREE.SphereGeometry(0.106, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1.05, 1.03).translate(0, 0.75, -0.045);
  const body = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true }), seats.length);
  const head = new THREE.InstancedMesh(skinG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }), seats.length);
  const hair = new THREE.InstancedMesh(hairG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), seats.length);
  for (const m of [body, head, hair]) { m.count = 0; m.frustumCulled = false; grp.add(m); }
  // your seat, and the seats around it, are real ones: sit down anywhere near the middle of the north stand
  const mine = [];
  // the built lower bowl (stadium.js), middle of the north side; the flat-tier layout above no longer matches it
  const bowl = (G.stadium?.seats || []).filter((c) => c.tier === 0 && c.z < S.cz - 8 && Math.abs(c.x - S.cx) < 6.3).map((c) => ({ x: c.x, y: c.y + 0.46, z: c.z, st: 'N', t: c.row }));
  for (const q of bowl.length ? bowl : seats) if (q.st === 'N' && Math.abs(q.x - S.cx) < 6.3) { const st = { x: q.x, y: q.y, z: q.z, yaw: 0, foot: q.y - 0.46, room: null, kind: 'bench', id: null, taken: null, auto: true, ground: true, t: q.t }; mine.push(st); q.real = st; }
  (G.B.autoSeats ||= []).push(...mine);
  const mySeat = mine.filter((q) => q.t === 0).sort((a, b) => Math.abs(a.x - S.cx) - Math.abs(b.x - S.cx))[0] || mine[0];
  const ownerBench = { x: S.cx - 5.2, y: 0.74, z: S.cz - 6.55, yaw: 0, foot: 0.24, room: null, kind: 'bench', id: 'owner-bench', taken: null, auto: true, ground: true, ownerBench: true, label: "Team bench (Owner's seat)" };
  (G.B.autoSeats ||= []).push(ownerBench);
  K = { grp, ball, trail, hist: [], pads, board: { cv, cx, tex }, lamps, glow, seats, body, head, hair, who: [], jump: new Map(), mine, mySeat, ownerBench, S };
}

// ---- the crowd for one match: how full, who wears what, where the visitors sit
function fillCrowd(gm) {
  const S = K.S, r = rng('gate:' + gm.M.key), home = gm.kings === 0 ? gm.A0 : gm.B0, away = gm.kings === 0 ? gm.B0 : gm.A0;
  const big = gm.classic ? 0.4 : gm.N.phase === 'final' ? 0.35 : gm.N.phase === 'semi' ? 0.22 : 0;
  const f = clamp(0.84 + big * 0.25 + 0.1 * (1 - (gm.rank - 1) / Math.max(1, gm.teams - 1)) + (r() - 0.5) * 0.06, 0.78, 0.98);
  const coats = [0x2a2d33, 0x3a3f47, 0x4a3b2e, 0x2e3a4a, 0x5a5e66, 0x6b5a48, 0x1d2330, 0x7a6a55, 0x8a8f96, 0x31402f];
  const skins = [0xecc9b0, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624, 0xe8c0a2], hairs = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45, 0x6e6e6e, 0xa8a8a8, 0x2b1d14, 0xb9925e];
  // at the Classic the two academies sit in their own stands in their own dress: olive with crimson caps, navy with gold
  const hc = new THREE.Color(gm.classic ? UNIFORMS.college.coat : hex(home.col)), ac = new THREE.Color(gm.classic ? UNIFORMS.naval.coat : hex(away.col)), c = new THREE.Color(), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  K.who = []; let i = 0;
  for (const s of K.seats) {
    if (s.real && (s.real === K.mySeat || s.real.taken || (s.t === 2 && Math.abs(s.x - S.cx) < 1.5))) continue;   // keep your seat and NPC seats open, pack the rest of the stand
    const visitors = s.st === 'S' && s.x > S.cx + 2;
    if (r() > (visitors ? f * 0.8 : f)) continue;
    const roll = r(), side = visitors ? (roll < 0.68 ? 1 : -1) : roll < 0.5 ? 0 : roll < 0.57 ? 1 : -1;
    c.set(side === 0 ? hc : side === 1 ? ac : coats[Math.floor(r() * coats.length)]).multiplyScalar(0.85 + r() * 0.3);
    q.setFromAxisAngle(Y, s.yaw + (r() - 0.5) * 0.3); mx.compose(new THREE.Vector3(s.x + (r() - 0.5) * 0.08, s.y, s.z), q, one);
    K.body.setMatrixAt(i, mx); K.body.setColorAt(i, c); K.hair.setMatrixAt(i, mx); K.hair.setColorAt(i, gm.classic && side >= 0 ? new THREE.Color(side === 0 ? UNIFORMS.college.facing : UNIFORMS.naval.white) : r() < 0.22 ? c.clone().multiplyScalar(0.7) : new THREE.Color(hairs[Math.floor(r() * hairs.length)]));
    K.head.setMatrixAt(i, mx); K.head.setColorAt(i, c.set(skins[Math.floor(r() * skins.length)]));
    K.who.push({ i, s, q: q.clone(), side }); i++;
  }
  // Legacy instanced cylinder-head blobs removed — real buildCharacter Republic citizens populate the full stadium bowl via stadiumlife.js
  K.body.count = K.head.count = K.hair.count = 0;
  for (const m of [K.body, K.head, K.hair]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  K.jump.clear();
  return Math.round(i * 4 + 600 * f);   // the gate, as the Courier will give it
}

// one side on its feet
function cheer(k, now) {
  for (const w of K.who) if (w.side === k || (w.side === -1 && k === R.gm.kings && w.i % 3 === 0)) K.jump.set(w.i, now + ((w.i * 0.137) % 0.35));
}
function jumpTick(now) {
  if (!K.jump.size) return;
  const mx = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (const [i, t0] of K.jump) {
    const u = (now - t0) / 0.85; if (u < 0) continue; const w = K.who[i]; if (!w) { K.jump.delete(i); continue; }
    p.set(w.s.x, w.s.y + (u >= 1 ? 0 : Math.sin(Math.PI * u) * 0.3), w.s.z); mx.compose(p, w.q, one); K.body.setMatrixAt(i, mx); K.head.setMatrixAt(i, mx); K.hair.setMatrixAt(i, mx);
    if (u >= 1) K.jump.delete(i);
  }
  K.body.instanceMatrix.needsUpdate = K.head.instanceMatrix.needsUpdate = K.hair.instanceMatrix.needsUpdate = true;
}

// ---- the board
function drawBoard(note) {
  const { cv, cx, tex } = K.board, gm = R.gm, S2 = [gm.A0, gm.B0], P = [gm.PA, gm.PB], sc = R.sc;
  cx.fillStyle = '#0c0e11'; cx.fillRect(0, 0, 1024, 384);
  cx.strokeStyle = '#3a3226'; cx.lineWidth = 6; cx.strokeRect(8, 8, 1008, 368);
  cx.textAlign = 'center'; cx.fillStyle = '#e8c46a'; cx.font = '600 34px Georgia, serif'; cx.fillText(gm.classic ? 'THE PONG CLASSIC' : 'KINGS BEND GROUND', 512, 54);
  if (gm.classic) [gm.A0, gm.B0].forEach((t, k) => PG.drawUniform(cx, k ? 940 : 84, 62, t.acad));
  for (const k of [0, 1]) {
    const y = 150 + k * 112, t = S2[k];
    if (t.st && !t.acad) { try { drawCrest(cx, 66, y - 16, 40, teamIdentity(t.st)); } catch (e) { cx.fillStyle = t.col; cx.fillRect(40, y - 52, 26, 72); } }
    else { cx.fillStyle = t.col; cx.fillRect(40, y - 52, 26, 72); }
    cx.textAlign = 'left'; cx.fillStyle = '#f4efe3'; cx.font = '700 62px Georgia, serif'; cx.fillText(nick(t).toUpperCase(), 86, y + 2);
    cx.fillStyle = 'rgba(244,239,227,.6)'; cx.font = '400 26px Georgia, serif'; cx.fillText(`${t.st} \u00b7 ${P[k]?.name || ''}`, 88, y + 34);
    cx.textAlign = 'right'; cx.fillStyle = '#e8c46a'; cx.font = '700 38px "Courier New", monospace'; cx.fillText(`S:${R?.sets?.[k] ?? 0}`, 820, y + 6);
    cx.textAlign = 'right'; cx.fillStyle = '#ffc95a'; cx.font = '700 104px "Courier New", monospace'; cx.fillText(String(sc[k]), 980, y + 22);
  }
  cx.textAlign = 'center'; cx.fillStyle = note.live ? '#ff6b5a' : '#c9c1b0'; cx.font = '600 28px Georgia, serif'; cx.fillText(note.t, 512, 362);
  tex.needsUpdate = true;
  try { drawScreens((x, W, H) => { x.fillStyle = '#0c0e11'; x.fillRect(0, 0, W, H); x.drawImage(cv, 0, 0, W, H); x.fillStyle = '#e8721c'; x.fillRect(0, 0, W, 10); x.fillStyle = '#d4af37'; x.fillRect(0, H - 10, W, 10); }); } catch (e) { }
}
const boardNote = () => (R.over ? { t: `FULL TIME  \u00b7  SETS ${R.sets?.[0] ?? 0}\u2013${R.sets?.[1] ?? 0}` } : R.started ? { t: `\u25cf LIVE  \u00b7  BEST OF 3  \u00b7  SETS ${R.sets?.[0] ?? 0}\u2013${R.sets?.[1] ?? 0}${R.hits > 6 ? `  \u00b7  rally ${R.hits}` : ''}`, live: true } : { t: `TONIGHT  \u00b7  BEST OF 3  \u00b7  FIRST SERVE ${fmtM(R.gm.M.at).toUpperCase()}` });

// ---- tonight's match at the Ground: the people, the players, the generator that plays it
function start(G, S, gm) {
  if (!K) build(G, S);
  const M = gm.M, s = G.career.s, cast = G.cast;
  R = { key: M.key, day: s.day, gm, gen: PG.play(M.key, gm.A, gm.B), f: null, sc: [0, 0], sets: [0, 0], setScores: [], realT: 0, lastReal: 0, hits: 0, started: false, over: false, until: M.end + 6, fans: [], P: [], called: 0 };
  R.gate = fillCrowd(gm);
  // the people of Esopus who chose to go tonight: seated round the middle of the north stand
  if (cast) {
    const r = rng('groundfans:' + M.key), sa = gm.A0.st, sb = gm.B0.st;
    const pool = cast.list.filter((n) => n.wset === 'esopus' && n.state !== 'gone' && n.p && !n.script && !n.held && !n.shopKeeper && !n.child && !n.college && !n.lobby && !n.deleg);
    const go = pool.filter((n) => r() < ([sa, sb, 'Nieuw Oranje'].includes(n.p?.state) ? 0.6 : 0.25)).slice(0, 18);
    const free = K.mine.filter((q) => q !== K.mySeat && !q.taken).sort(() => r() - 0.5);
    go.forEach((n, i) => { const seat = free[i]; if (!seat) return; const g = { type: 'seat', key: 'ground:' + i, seat, watch: M.key, doing: `at the Kings Bend Ground: ${gm.A0.name} v ${gm.B0.name}` };
      cast.summon(n, g); n.placeAt(g); n.watching = M.key; n.doing = g.doing; R.fans.push(n); });
    // the two players, in their sides' colours, behind their paddles
    [gm.PA, gm.PB].forEach((p, k) => {
      if (!p) return; const t = k ? gm.B0 : gm.A0, sd = 9100 + (p.name.length * 37 + k * 11 + (M.key.length % 50));
      try {
        const x = toX(S, k ? 97 : 3) + (k ? 0.95 : -0.95), z = S.cz, g = { type: 'spot', key: 'ground:pl:' + k, x, y: 0.21, z, yaw: k ? -Math.PI / 2 : Math.PI / 2 };
        const look = t.acad ? svcDress(uniformLook(t.acad, sd, false, { cap: true, white: true }), t.acad === 'naval' ? 'navy' : 'army', [], { white: true }) : randomLook(sd, { suit: hex(t.col) });
        const n = cast.spawn({ id: 'ground:pl:' + k, name: p.name, title: `${t.name}, on court`, role: 'town', seed: sd, look, tie: t.acad ? UNIFORMS[t.acad].tie : 0xf2efe6, x, y: 0.21, z });
        n.noTalk = true; n.doing = `playing for the ${t.name}`; cast.summon(n, g); n.placeAt(g);
        let fig = null;
        try { fig = makeAthlete(t, p, sd); fig.group.position.set(x, 0.24, z); fig.group.rotation.y = g.yaw; K.grp.add(fig.group); if (n.rig) n.rig.mesh.visible = false; } catch (e) { console.warn('jersey', e); }
        R.P[k] = { n, g, fig };
      } catch (e) { console.warn('ground player', e); }
    });
  }
  K.pads.forEach((pd, k) => { const t = k ? gm.B : gm.A, T0 = k ? gm.B0 : gm.A0; pd.mat.color.set(hex(T0.col)); pd.mat.emissive.set(hex(T0.col)); pd.board.scale.z = 2 * (t.reach || 1); });
  K.grp.visible = true; K.hist.length = 0; G._groundMatchOn = true; R.streak = 0;
  drawBoard(boardNote());
}
function stop(G) {
  if (!R) return;
  for (const n of R.fans) { try { G.cast.summon(n, null); n.watching = null; } catch (e) { } }
  for (const p of R.P) if (p?.n) { try { G.cast.remove(p.n); } catch (e) { } }
  if (G.player?.seat?.ground) { /* you stay where you sat; the seat is still a seat */ }
  if (/^At the Kings Bend Ground/.test(G.activity || '')) G.activity = null;
  G._groundMatchOn = false; G._watchingMatch = false; crowdReact('unhush');
  if (K) { K.grp.visible = false; K.body.count = K.head.count = K.hair.count = 0; K.jump.clear(); glowOn(G, false); }
  R = null;
}

// ---- what happens on court
const near = (G) => { const S = ground(G), p = G.player?.body?.pos; return S && p ? Math.hypot(p.x - S.cx, p.z - S.cz) : 1e9; };
function call(G, text) { if (near(G) < HEAR) bus.emit('bark', { name: 'The Ground announcer', text, why: 'ground' }); }
function onPoint(G, e, quiet) {
  R.sc = [...e.sc];
  if (!quiet && R.f) {
    try { auditLiveRefCall(G, { bx: R.f.bx, by: R.f.by, hits: e.hits || 0, scorer: e.k }); } catch (err) { }
  } R.hits = 0; R.scorer = e.k; R.scoredAt = performance.now() / 1000; if (R.gm?.M) { R.gm.M.sc = [...R.sc]; R.gm.M.sets = [...(R.sets || [0, 0])]; R.gm.M.live = true; } bus.emit('league');
  const gm = R.gm, S2 = [gm.A0, gm.B0], k = e.k, d = near(G);
  if (!quiet && d < HEAR + 40) { cheer(k, performance.now() / 1000); bus.emit('sfx', k === gm.kings ? 'cheer' : 'groan'); }
  if (!quiet) {
    const [a2, b2] = R.sc, tot = a2 + b2, long = (e.hits || 0) >= 10, close = Math.abs(a2 - b2) <= 1 && Math.max(a2, b2) >= 8;
    const energy = Math.min(1, 0.35 + tot / 22 + (long ? 0.2 : 0));
    if (long || (k === gm.kings && close)) crowdReact('roar', { k: long ? 1.3 : 1, energy });
    else if ((e.hits || 0) >= 6 && k !== gm.kings) crowdReact('gasp', { energy });
    else if (k !== gm.kings && (e.hits || 0) <= 2) crowdReact('gasp', { k: 0.7, energy });
    else crowdReact('clap', { dur: 1.8, energy });
    const streak = (R.streak = R.streakK === k ? (R.streak || 0) + 1 : 1); R.streakK = k;
    if (streak === 3) { const P = k ? gm.PB : gm.PA; crowdReact('chant', { name: (P?.name || nick(S2[k])).split(' ').pop(), energy }); }
  }
  crowdReact(Math.max(...R.sc) >= 10 && R.sc[0] !== R.sc[1] ? 'hush' : 'unhush');
  if (!quiet) {
    const [a, b] = R.sc, lead = a === b ? 'level' : `${a > b ? nick(S2[0]) : nick(S2[1])} lead`;
    const big = e.hits >= 14 ? ` after a rally of ${e.hits}` : '';
    const leadK = a > b ? 0 : 1; const isMP = Math.max(a, b) === 10 && a !== b && (R.sets?.[leadK] || 0) >= 1; const isSP = Math.max(a, b) === 10 && a !== b && !isMP; const mp = isMP ? ` Match point, ${nick(S2[leadK])}.` : isSP ? ` Set point, ${nick(S2[leadK])}.` : '';
    if (Math.max(a, b) < 11) call(G, `Point, ${nick(S2[k])}${big}. ${a}\u2013${b}, ${lead}.${mp}`);
  }
  seatedNow(G);
  drawBoard(boardNote());
}
function onSet(G, e, quiet) {
  R.sets = [...e.sets]; R.setScores = e.setScores || R.setScores; R.sc = [0, 0];
  const gm = R.gm, S2 = [gm.A0, gm.B0], k = e.k;
  if (!quiet) { crowdReact('roar', { k: 1.25, energy: 0.95 }); call(G, `Set to the ${nick(S2[k])}, ${e.setScore[0]}\u2013${e.setScore[1]}! ${R.sets[0]}\u2013${R.sets[1]} in sets.`); }
  seatedNow(G); drawBoard(boardNote());
}
function onEnd(G, quiet) {
  R.over = true; G._watchingMatch = false; const gm = R.gm, [a, b] = R.sets || R.sc, w = a > b ? 0 : 1; R.winner = w; const W = w ? gm.B0 : gm.A0, Lo = w ? gm.A0 : gm.B0, P = w ? gm.PB : gm.PA;
  drawBoard(boardNote()); seatedNow(G);
  crowdReact('unhush'); if (!quiet) crowdReact(w === gm.kings ? 'roar' : 'clap', { k: 1.6, dur: 5, energy: 1 });
  if (quiet) return;
  if (R?.gm?.M) { R.gm.M.live = false; R.gm.M.sc = [...(R.sc || [0, 0])]; R.gm.M.sets = [...(R.sets || [0, 0])]; } bus.emit('league');
  bus.emit('sfx', 'whistle'); if (near(G) < HEAR + 40) { setTimeout(() => bus.emit('sfx', w === gm.kings ? 'cheer' : 'groan'), 400); cheer(w, performance.now() / 1000 + 0.3); }
  call(G, `Full time at the Kings Bend Ground: the ${W.name} beat the ${Lo.name}, ${Math.max(a, b)} sets to ${Math.min(a, b)}. ${P?.name || 'The winner'} takes it. About ${R.gate.toLocaleString('en-US')} here tonight; mind the steps on the way out.`);
}
function seatedNow(G) {
  const S2 = [R.gm.A0, R.gm.B0];
  if (G.player?.seat?.ground) G.activity = `At the Kings Bend Ground: ${nick(S2[0])} ${R.sc[0]}\u2013${R.sc[1]} ${nick(S2[1])}${R.over ? ', full time' : ''}`;
  else if (/^At the Kings Bend Ground/.test(G.activity || '')) G.activity = null;
}

// the clock says how far into the match we are; the generator is walked up to it. A long way behind (you came in
// late, or the clock was run on) is walked through quietly.
function advance(G, m) {
  const M = R.gm.M; if (m < M.at || R.over) return;
  const watchingHere = near(G) < HEAR;
  G._watchingMatch = watchingHere && !R.over;
  if (!R.started) { R.started = true; R.lastReal = performance.now() / 1000; drawBoard(boardNote()); if (m - M.at < 0.4) { call(G, `Welcome to the Kings Bend Ground. On court for the ${R.gm.A0.name}, ${R.gm.PA?.name}; for the ${R.gm.B0.name}, ${R.gm.PB?.name}. Best of three sets. Play.`); bus.emit('sfx', 'whistle'); } }
  const nowR = performance.now() / 1000, dtR = Math.min(0.1, Math.max(0, nowR - (R.lastReal || nowR))); R.lastReal = nowR;
  if (watchingHere) R.realT = Math.max(R.realT, R.f?.t || 0) + dtR * Math.max(1, G.clock?.speed || 1);
  const clockTarget = (m - M.at) / R.gm.rate;
  const target = watchingHere ? Math.max(R.realT, clockTarget) : clockTarget, quiet = !watchingHere && target - (R.f?.t || 0) > 5;
  let guard = 0;
  while ((R.f?.t || 0) < target && guard++ < 250000) {
    const v = R.gen.next(); if (v.done) { onEnd(G, quiet); break; }
    const e = v.value;
    if (e.e === 'f') R.f = e;
    else if (e.e === 'hit') { R.hits = e.hits; if (!quiet && near(G) < HEAR) { bus.emit('sfx', 'pock'); if (e.hits === 6) call(G, `Six strokes in this rally!`); else if (e.hits === 10) call(G, `Ten strokes — neither side giving an inch!`); else if (e.hits === 15) call(G, `Fifteen-stroke rally! Listen to this crowd!`); if (e.hits === 8 || e.hits === 12 || e.hits >= 16 && e.hits % 4 === 0) drawBoard(boardNote()); } }
    else if (e.e === 'point') onPoint(G, e, quiet);
    else if (e.e === 'set') onSet(G, e, quiet);
  }
}
function pose(G, S) {
  const f = R.f, b = K.ball;
  if (!f || !R.started) { b.position.set(S.cx, 0.38, S.cz); for (const [k, pd] of K.pads.entries()) pd.g.position.set(toX(S, k ? 97 : 3), 0, S.cz); }
  else {
    b.position.set(toX(S, f.bx), 0.38, toZ(S, f.by));
    K.pads[0].g.position.set(toX(S, 3), 0, toZ(S, f.p0)); K.pads[1].g.position.set(toX(S, 97), 0, toZ(S, f.p1));
  }
  b.visible = !R.over;
  // the trail: where the ball was over the last few frames
  const H = K.hist; H.unshift(b.position.clone()); if (H.length > 7) H.length = 7;
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (let i = 0; i < 6; i++) { const p = H[i + 1] || b.position, s2 = R.over ? 0.001 : 0.9 - i * 0.13; sc.set(s2, s2, s2); mx.compose(p, q, sc); K.trail.setMatrixAt(i, mx); }
  K.trail.instanceMatrix.needsUpdate = true; K.trail.visible = !!f && f.wait <= 0 && !R.over;
  // the players follow their paddles
  for (const [k, P] of R.P.entries()) {
    if (!P?.n) continue; const pg = K.pads[k].g.position, x = pg.x + (k ? 0.95 : -0.95), z = pg.z;
    P.g.x = x; P.g.z = z; P.n.pos.set(x, 0.21, z); P.n.yaw = P.g.yaw; P.n.vel.set(0, 0, 0);
    if (P.n.rig) { P.n.rig.mesh.position.copy(P.n.pos); P.n.rig.mesh.rotation.y = P.n.yaw; }
    if (P.fig) {   // the kit: the suited rig stays hidden while the athlete is on court
      if (P.n.rig) P.n.rig.mesh.visible = false;
      P.fig.group.position.set(x, 0.24, z); P.fig.group.rotation.y = P.g.yaw;
      const now = performance.now() / 1000, scored = R.scorer === k && now < (R.scoredAt || 0) + 2.2;
      // JAP-108: hand the athlete the live ball (position, direction, serve wait) so swings, lunges and the serve toss follow the rally
      const PI = PONGI[k], fbx = f ? f.bx : 50;
      PI.vx = PI.t !== null && f && f.t > PI.t ? (fbx - PI.bx) / Math.max(1e-3, f.t - PI.t) : (f && f.t === PI.t ? PI.vx : 0);
      PI.t = f ? f.t : null;
      PI.bx = fbx; PI.by = f ? f.by : 30; PI.py = k ? (f ? f.p1 : 30) : (f ? f.p0 : 30); PI.wait = f ? f.wait : 0; PI.hits = f ? f.hits : 0;
      PI.server = f && f.wait > 0 ? (fbx < 50 ? 0 : 1) : PI.server;
      P.fig.update(now + k, R.over ? (R.winner === k ? 'cheer' : 'ready') : scored ? 'cheer' : R.started && !R.over ? 'play' : 'ready', PI);
    }
  }
}
function glowOn(G, on) {
  const A = G.lights?.anchors; if (!A || !K) return;
  const has = A.includes(K.glow[0]);
  if (on && !has) A.push(...K.glow); else if (!on && has) for (const g of K.glow) { const i = A.indexOf(g); if (i >= 0) A.splice(i, 1); }
}
function lights(G, m) {
  const on = !!R && m >= R.gm.M.at - 20;
  K.lamps.visible = on; glowOn(G, on);
}

// ---- every frame
let acc = 0, last = 0;
function tick(G) {
  const t = performance.now(), dt = Math.min(0.25, (t - (last || t)) / 1000); last = t;
  const S = ground(G); if (!S || !G.career?.s) return;
  const d = near(G), m = mins(G), s = G.career.s;
  acc += dt;
  if (acc > 0.5) {
    acc = 0;
    const rally = !!RL?.rallyOn?.();
    if (R && (d > FAR || m >= R.until || s.day !== R.day || m < 12 * 60 || rally)) stop(G);
    if (!R && d < NEAR && !rally) { const gm = PG.groundMatch(G); if (gm && m >= gm.M.at - 25 && m < gm.M.end + 6 && !gm.M.done) start(G, S, gm); }
    if (R) seatedNow(G);
  }
  if (!R) return;
  advance(G, m);
  pose(G, S);
  lights(G, m);
  jumpTick(t / 1000);
}

// ---- from the gate: your seat in the north stand, the middle, second row
export function isClubOwner(G) {
  const you = G?.seed?.you?.name, teams = G?.career?.s?.league?.teams;
  if (!you || !Array.isArray(teams)) return false;
  return teams.some((t) => t.owner === you || (t.shares && (t.shares[you] || 0) > 0));
}
function ownedMatchSide(G, gm) {
  if (!gm) return 0;
  const you = G?.seed?.you?.name;
  const owns = (t) => t && you && (t.owner === you || (t.shares && (t.shares[you] || 0) > 0));
  if (owns(gm.A0)) return 0;
  if (owns(gm.B0)) return 1;
  return gm.kings === 1 ? 1 : 0;
}
export function takeOwnerBench(G) {
  const S = ground(G); if (!S) return false;
  if (RL?.rallyOn?.()) return false;
  if (!isClubOwner(G)) { G.ui?.toast?.('Only a club owner may sit on the court-side team bench.', '', 4000); return false; }
  if (!K) build(G, S);
  if (!R) { const gm = PG.groundMatch(G); if (gm && !gm.M.done) start(G, S, gm); }
  const seat = K.ownerBench; if (!seat) return false;
  const side = ownedMatchSide(G, R?.gm);
  const sx = side === 1 ? 1 : -1;
  seat.x = S.cx + sx * 5.2; seat.z = S.cz - 7.15; seat.y = 0.48; seat.foot = 0.04; seat.yaw = 0;
  const sideName = R?.gm ? (side === 1 ? R.gm.B0?.name : R.gm.A0?.name) : 'your team';
  G.teleport(seat.x, seat.foot, seat.z, 0); G.player.sitOn(seat);
  if (R) seatedNow(G);
  G.ui?.toast?.(`Owner's bench (${sideName} side): court-side looking straight onto the court.`, '', 5000);
  return true;
}
export function takeSeat(G) {
  const S = ground(G); if (!S) return false;
  if (RL?.rallyOn?.()) return false;   // a rally has the pitch: the match is on the screen in the gatehouse
  if (!R) { const gm = PG.groundMatch(G); if (!gm || gm.M.done) return false; start(G, S, gm); }
  const seat = !K.mySeat.taken ? K.mySeat : K.mine.find((q) => !q.taken);
  if (!seat) { G.ui?.toast?.('Every seat in the middle is taken. Stand at the rail, or find one along the stand.', '', 4200); return false; }
  G.teleport(seat.x, seat.foot, seat.z - 0.4, seat.yaw); G.player.sitOn(seat);   // the teleport turns the camera to the court too
  seatedNow(G);
  const gm = R.gm, m = mins(G);
  G.ui?.toast?.(m < gm.M.at ? `Your seat: north stand, front row. First serve at ${fmtM(gm.M.at)}; the scoreboard is across the ground.${isClubOwner(G) ? ' As an owner, you can also sit court-side on the Team Bench.' : ''}` : `Your seat: north stand, front row. The scoreboard is across the ground.${isClubOwner(G) ? ' Use Team Bench below to sit court-side.' : ''}`, '', 5200);
  return true;
}
export const groundLive = () => !!R && R.started && !R.over;
// the match at the Ground as a scene, for commentary spoken from the stands: null unless you are near it
export function groundScene(G) {
  if (!R) return null;
  const S = ground(G), p = G.player?.body?.pos; if (!S || !p || Math.hypot(p.x - S.cx, p.z - S.cz) > 120) return null;
  const gm = R.gm, sc = [...(R.sc || [0, 0])];
  const ownSide = ownedMatchSide(G, gm);
  return { kind: 'ground', title: 'the Kings Bend Ground', a: gm.A0.name, b: gm.B0.name, pa: gm.PA?.name, pb: gm.PB?.name, ownSide, sc, rally: R.hits || 0, done: !!R.over, classic: !!gm.classic, fans: (R.fans || []).slice(),
    text: `${gm.classic ? 'the Pong Classic' : 'the match'} at the Kings Bend Ground: ${gm.A0.name} ${sc[0]}\u2013${sc[1]} ${gm.B0.name}${gm.PA ? ` (${gm.PA.name} v ${gm.PB?.name || ''})` : ''}${R.over ? ', full time' : !R.started ? ', before the first serve' : R.hits ? `, rally of ${R.hits}` : ''}` };
}

export function startGround(G) {
  if (G._ground) return; G._ground = true; G.groundScene = () => groundScene(G); G.takeOwnerBench = () => takeOwnerBench(G); G.takeGroundSeat = () => takeSeat(G); G.isClubOwner = () => isClubOwner(G);
  try { initStadiumLife(G); } catch (e) { console.warn('stadium life', e); }
  // what the people round you in the stand say: their side, the score, the rally, the players
  G._groundChat = (n, prev, r) => {
    if (!R || n.watching !== R.key) return null;
    const gm = R.gm, H = gm.kings === 0 ? gm.A0 : gm.B0, A = gm.kings === 0 ? gm.B0 : gm.A0, mine = n.p?.state === A.st ? A : H, k = mine === gm.A0 ? 0 : 1;
    const us = R.sc[k], them = R.sc[1 - k], P = k ? gm.PB : gm.PA, Q = k ? gm.PA : gm.PB, fnm = (p) => (p?.name || '').split(' ')[0];
    const nm = prev ? (prev.p?.name || prev.name || '').split(' ')[0] : '', pick = (a) => a[Math.floor(r() * a.length)];
    const lb = G.world?.refCommission?.lastBlown;
    if (lb && (Date.now() - lb.ts) < 180000 && r() < 0.34) {
      return pick([
        `Did you see ${lb.ref} blow that ${lb.lineType} call by ${lb.lineDist} meters? ${lb.acc}% accuracy — and I have real money on this match.`,
        lb.replayOverturned
          ? `Thank heaven Instant Replay overturned ${lb.ref} on that ${lb.lineType} shot — my wager would have been cooked.`
          : `That blown ${lb.lineType} call by ${lb.ref} (${lb.acc}% audited) is going to move the betting window by half a point.`,
        `The Commission needs to look at ${lb.ref}. ${lb.acc}% accuracy is too low when half the valley has tickets on the line.`,
      ]);
    }
    if (!R.started) return pick([`Who do you have tonight? I have had the ${nick(mine)} since I was six.`, `${P?.name} against ${Q?.name}. I would not miss it.`, `They say ${fnm(Q)} has a sore wrist. We will see.`, `First serve at ${fmtM(gm.M.at)}. Shove up${nm ? ', ' + nm : ''}, you are on my coat.`]);
    if (R.over) return pick([us > them ? 'I will have no voice tomorrow, and I do not care.' : 'Well. There is always next week.', us > them ? `${fnm(P)} was everywhere tonight.` : `${fnm(Q)} deserved it. I will not say it twice.`, 'Mind the steps on the way down.', `Same seats next time${nm ? ', ' + nm : ''}?`]);
    const L = [`Come on, ${nick(mine)}!`, `${us}\u2013${them}. ${us > them ? 'Keep it there.' : us < them ? 'Plenty of time yet.' : 'Anybody\u2019s.'}`, `${fnm(P)} is reading it well tonight.`, `Watch ${fnm(Q)} on the far side. Every time.`, 'That was in. I saw it from here.', `Sit down${nm ? ', ' + nm : ''}, I cannot see.`, 'Thirty years I have been coming here and I still cannot watch the close ones.', `${fnm(Q)} is slower than last season. Look at that.`];
    if (R.hits >= 8) L.push(`${R.hits} strokes! Nobody breathe.`, 'Keep it going, keep it going\u2026');
    if (Math.max(us, them) >= 9) L.push(us > them ? 'Two more. Just two more.' : 'Not like this. Not tonight.');
    return pick(L);
  };
  import('./rallies.js').then((m) => { RL = m; }).catch(() => { });
  (G.tickers ||= []).push(() => { try { tick(G); } catch (e) { if (!G._groundWarn) { G._groundWarn = 1; console.warn('ground', e); } } });
}
