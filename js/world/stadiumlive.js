// The playing surface, props, athletes, ball, board and spectators for the field sports you attend (game/attendance.js).
// Everything lives in one group per match, in field space (leaguesim.js), and is disposed of when you leave.
import * as THREE from 'three';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { attachHeadwear } from '../actors/headwear.js';
import { whenHuman } from '../actors/human.js';
import { Animator } from '../actors/anim.js';
import { kitFor } from '../game/jerseys.js';
import { FIELD, HOOP, NET, DIAMOND, SIDE, GOAL_X, shirtNumber } from '../game/leaguesim.js';
import { uniformLook } from '../game/academies.js';
import { C, playPhase, actionOf, poseTarget, clamp, sstep, ease, wrap } from './sportpose.js';   // JAP-108
import { sampleBallFlight, classifyAthleteState, applyAthleteMotionAndFace, updateCrowdSpectator } from '../game/sport_physics.js';

const num = (c) => parseInt(String(c).replace('#', ''), 16);
const W = FIELD.x * 2 + 1, H = FIELD.z * 2 + 1, PX = 36;   // the surface, and canvas pixels to a metre

function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; }

// ---------------------------------------------------------------- the painted surfaces
function surface(sport, teams) {
  const T = canvasTex(Math.round(W * PX), Math.round(H * PX)), x = T.x, w = T.c.width, h = T.c.height;
  const X = (m) => (m + W / 2) * PX, Z = (m) => (m + H / 2) * PX;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rect = (a, b, c, d, f) => { x.fillStyle = f; x.fillRect(X(a), Z(b), (c - a) * PX, (d - b) * PX); };
  const line = (a, b, c, d, col = '#f4f2ea', lw = 0.09) => { x.strokeStyle = col; x.lineWidth = lw * PX; x.beginPath(); x.moveTo(X(a), Z(b)); x.lineTo(X(c), Z(d)); x.stroke(); };
  const arc = (a, b, r, s, e, col = '#f4f2ea', lw = 0.09) => { x.strokeStyle = col; x.lineWidth = lw * PX; x.beginPath(); x.arc(X(a), Z(b), r * PX, s, e); x.stroke(); };
  const speckle = (n, cols, s) => { for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(rnd() * w, rnd() * h, s, 1 + rnd() * s); } };
  const word = (s, a, b, rot, size, col) => { x.save(); x.translate(X(a), Z(b)); x.rotate(rot); x.fillStyle = col; x.font = '700 ' + size * PX + 'px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 0, (H - 3) * PX); x.restore(); };
  if (sport === 'football' || sport === 'baseball' || sport === 'soccer') {
    rect(-W / 2, -H / 2, W / 2, H / 2, '#3d6b30');
    for (let a = -W / 2, i = 0; a < W / 2; a += 2, i++) if (i % 2) rect(a, -H / 2, a + 2, H / 2, '#457835');
    speckle(26000, ['rgba(20,45,12,.35)', 'rgba(150,185,90,.22)', 'rgba(255,255,220,.08)'], 2);
  }
  if (sport === 'football') {
    const G = GOAL_X, E = FIELD.x, Z9 = 9;
    for (const [k, s] of [[0, -1], [1, 1]]) { rect(s < 0 ? -E : G, -Z9, s < 0 ? -G : E, Z9, teams[k].cols[0]); word(teams[k].nick.toUpperCase(), s * (G + E) / 2, 0, s * Math.PI / 2, 1.8, '#f6f1e2'); }
    for (let i = -10; i <= 10; i++) { const m = i * G / 10; line(m, -Z9, m, Z9, '#f4f2ea', i === 0 || Math.abs(i) === 10 ? 0.16 : i % 2 ? 0.045 : 0.08); if (i % 2 === 0 && Math.abs(i) < 10) { const n = 50 - Math.abs(i) * 5; word(String(n), m, -6.4, 0, 0.95, 'rgba(244,242,234,.9)'); word(String(n), m, 6.4, Math.PI, 0.95, 'rgba(244,242,234,.9)'); } }
    for (let m = -G; m <= G; m += 0.48) for (const z of [-3, 3]) line(m, z - 0.18, m, z + 0.18, '#f4f2ea', 0.05);
    line(-E, -Z9, E, -Z9, '#f4f2ea', 0.18); line(-E, Z9, E, Z9, '#f4f2ea', 0.18); line(-E, -Z9, -E, Z9, '#f4f2ea', 0.18); line(E, -Z9, E, Z9, '#f4f2ea', 0.18);
  } else if (sport === 'baseball') {
    const D = DIAMOND, poly = (pts, f) => { x.fillStyle = f; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(X(p[0]), Z(p[1])) : x.moveTo(X(p[0]), Z(p[1])))); x.closePath(); x.fill(); };
    const disc = (a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(X(a), Z(b), r * PX, 0, Math.PI * 2); x.fill(); };
    const h = D.home[0], mx = D.first[0];
    poly([[h - 1.2, 0], [mx, -8.6], [D.second[0] + 2, 0], [mx, 8.6]], '#a5683c'); poly([[h + 1.6, 0], [mx, -5.2], [D.second[0] - 1.4, 0], [mx, 5.2]], '#457835');
    disc(h, 0, 1.6, '#a5683c'); disc(D.mound[0], 0, 1.0, '#a5683c');
    speckle(5000, ['rgba(70,35,15,.25)', 'rgba(230,180,130,.18)'], 2);
    line(h, 0, h + 9.3, -9.3); line(h, 0, h + 9.3, 9.3); line(h + 9.3, -9.3, 15.3, -9.3); line(h + 9.3, 9.3, 15.3, 9.3);
    for (const b of [D.first, D.second, D.third]) { x.save(); x.translate(X(b[0]), Z(b[1])); x.rotate(Math.PI / 4); x.fillStyle = '#f7f5ee'; x.fillRect(-0.28 * PX, -0.28 * PX, 0.56 * PX, 0.56 * PX); x.restore(); }
    poly([[h - 0.3, 0], [h, -0.3], [h + 0.26, -0.3], [h + 0.26, 0.3], [h, 0.3]], '#f7f5ee');
    rect(D.mound[0] - 0.07, -0.34, D.mound[0] + 0.07, 0.34, '#f7f5ee');
    for (const s of [-1, 1]) { x.strokeStyle = '#f4f2ea'; x.lineWidth = 2; x.strokeRect(X(h - 0.6), Z(s < 0 ? -1.3 : 0.5), 1.2 * PX, 0.8 * PX); }
  } else if (sport === 'basketball') {
    const E = 15.2, V = 9;
    rect(-W / 2, -H / 2, W / 2, H / 2, '#1f2733');
    for (let b = -V, i = 0; b < V; b += 0.25, i++) for (let a = -E - (i % 3) * 0.7; a < E; a += 2.1) rect(Math.max(-E, a), b, Math.min(E, a + 2.08), Math.min(V, b + 0.24), ['#c08a4f', '#b98148', '#c8955a', '#b47c44'][Math.floor(rnd() * 4)]);
    speckle(9000, ['rgba(90,50,20,.18)', 'rgba(255,230,190,.12)'], 3);
    for (const s of [-1, 1]) {
      const ft = HOOP - 4.6;
      rect(s < 0 ? -E : ft, -2.6, s < 0 ? -ft : E, 2.6, teams[s < 0 ? 0 : 1].cols[0]);
      line(s * ft, -2.6, s * ft, 2.6); line(s * ft, -2.6, s * E, -2.6); line(s * ft, 2.6, s * E, 2.6);
      arc(s * ft, 0, 1.8, 0, Math.PI * 2); arc(s * HOOP, 0, 6.6, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5);
    }
    line(-E, -V, E, -V); line(-E, V, E, V); line(-E, -V, -E, V); line(E, -V, E, V); line(0, -V, 0, V); arc(0, 0, 2.2, 0, Math.PI * 2);
    word(teams[0].nick.toUpperCase(), 0, 0, 0, 0.9, teams[0].cols[0]);
  } else {
    rect(-W / 2, -H / 2, W / 2, H / 2, '#e8f0f4');
    speckle(7000, ['rgba(130,170,195,.20)', 'rgba(255,255,255,.55)'], 2);
    for (let i = 0; i < 300; i++) { const a = rnd() * 31 - 15.5, b = rnd() * 19 - 9.5; line(a, b, a + rnd() * 2 - 1, b + rnd() * 1 - 0.5, 'rgba(140,175,200,.25)', 0.02); }
    line(0, -9.3, 0, 9.3, '#c2282f', 0.3); for (const s of [-1, 1]) { line(s * 5, -9.3, s * 5, 9.3, '#2456a8', 0.3); line(s * NET, -8, s * NET, 8, '#c2282f', 0.07); }
    arc(0, 0, 2.2, 0, Math.PI * 2, '#2456a8'); for (const s of [-1, 1]) for (const t of [-1, 1]) { arc(s * 9, t * 4.6, 2, 0, Math.PI * 2, '#c2282f'); arc(s * 9, t * 4.6, 0.12, 0, Math.PI * 2, '#c2282f', 0.2); }
    for (const s of [-1, 1]) { x.fillStyle = 'rgba(70,140,210,.35)'; x.beginPath(); x.arc(X(s * NET), Z(0), 1.4 * PX, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5); x.fill(); }
  }
  T.t.needsUpdate = true;
  return T.t;
}

// ---------------------------------------------------------------- goals, hoops, nets, boards
function props(sport, teams, g) {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.5, metalness: o.m ?? 0.2, ...o.x });
  const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
  const tube = (a, b, rad, m) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), me = add(new THREE.CylinderGeometry(rad, rad, d.length(), 10), m, 0, 0, 0); me.position.copy(A).addScaledVector(d, 0.5); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return me; };
  const netTex = canvasTex(128, 128); netTex.x.strokeStyle = 'rgba(245,247,250,.85)'; netTex.x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) { netTex.x.beginPath(); netTex.x.moveTo(i, 0); netTex.x.lineTo(i, 128); netTex.x.moveTo(0, i); netTex.x.lineTo(128, i); netTex.x.stroke(); }
  netTex.t.wrapS = netTex.t.wrapT = THREE.RepeatWrapping;
  const netMat = new THREE.MeshBasicMaterial({ map: netTex.t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const gold = std(0xe2b53a, { m: 0.6, r: 0.35 }), white = std(0xf2f2ee), red = std(0xc22730), dark = std(0x23272f, { m: 0.5 });
  if (sport === 'football') {
    for (const s of [-1, 1]) { const x = s * 15.4; tube([x, 0, 0], [x, 1.9, 0], 0.09, gold); tube([x, 1.9, -1.7], [x, 1.9, 1.7], 0.07, gold); for (const z of [-1.7, 1.7]) tube([x, 1.9, z], [x, 4.6, z], 0.055, gold);
      for (const z of [-9, 9]) for (const px of [GOAL_X, FIELD.x]) add(new THREE.BoxGeometry(0.14, 0.45, 0.14), std(0xe8721c), s * px, 0.22, z); }
  } else if (sport === 'basketball') {
    const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6f0, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const bx = s * (HOOP + 0.45);
      tube([s * 15.3, 0, 0], [s * 15.3, 2.7, 0], 0.11, dark); tube([s * 15.3, 2.7, 0], [bx + s * 0.05, 3.3, 0], 0.07, dark);
      add(new THREE.BoxGeometry(0.45, 1.3, 0.7), std(teams[s < 0 ? 0 : 1].col, { r: 0.8 }), s * 15.3, 0.65, 0);
      add(new THREE.BoxGeometry(0.05, 1.05, 1.8), glass, bx, 3.45, 0);
      for (const [y, z, h, w] of [[3.96, 0, 0.05, 1.8], [2.94, 0, 0.05, 1.8], [3.45, -0.9, 1.05, 0.05], [3.45, 0.9, 1.05, 0.05], [3.5, -0.3, 0.45, 0.04], [3.5, 0.3, 0.45, 0.04], [3.72, 0, 0.04, 0.6]]) add(new THREE.BoxGeometry(0.06, h, w), white, bx, y, z);
      const rim = add(new THREE.TorusGeometry(0.27, 0.022, 8, 24), std(0xe05a12), s * HOOP, 3.05, 0); rim.rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.26, 0.17, 0.42, 14, 1, true), netMat, s * HOOP, 2.83, 0);
    }
  } else if (sport === 'hockey') {
    for (const s of [-1, 1]) {
      const x = s * NET, back = s * (NET + 0.8);
      for (const z of [-0.95, 0.95]) { tube([x, 0, z], [x, 1.15, z], 0.045, red); tube([x, 1.15, z], [back, 0.55, z], 0.035, red); tube([x, 0.04, z], [back, 0.04, z], 0.035, white); }
      tube([x, 1.15, -0.95], [x, 1.15, 0.95], 0.045, red); tube([back, 0.55, -0.95], [back, 0.55, 0.95], 0.03, white);
      add(new THREE.PlaneGeometry(1.9, 0.6), netMat, back, 0.3, 0).rotation.y = Math.PI / 2;
      const roof = add(new THREE.PlaneGeometry(1.9, 1.0), netMat, s * (NET + 0.4), 0.85, 0); roof.rotation.order = 'YXZ'; roof.rotation.y = -s * Math.PI / 2; roof.rotation.x = -Math.PI / 2 + 0.64;
    }
    // the rink boards with a yellow kick plate and glass above, rounded at the corners
    const pts = [], rx = FIELD.x + 0.1, rz = FIELD.z + 0.05, rc = 2.6;
    for (const [cx, cz, a0] of [[rx - rc, rz - rc, 0], [-rx + rc, rz - rc, Math.PI / 2], [-rx + rc, -rz + rc, Math.PI], [rx - rc, -rz + rc, Math.PI * 1.5]]) for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; pts.push([cx + Math.cos(a) * rc, cz + Math.sin(a) * rc]); }
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfdcea, transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const [hh, y, t, m] of [[0.72, 0.36, 0.14, white], [0.13, 0.065, 0.17, std(0xe4b51f)], [0.07, 0.75, 0.18, std(0x2456a8)]]) add(new THREE.BoxGeometry(len + 0.04, hh, t), m, mx, y, mz).rotation.y = ry;
      add(new THREE.PlaneGeometry(len, 0.75), glass, mx, 1.16, mz).rotation.y = ry;
    }
  } else {   // the backstop behind the plate and the outfield wall
    add(new THREE.PlaneGeometry(6.5, 2.6), netMat, -14.8, 1.3, 0).rotation.y = Math.PI / 2;
    for (const z of [-3.25, 0, 3.25]) tube([-14.8, 0, z], [-14.8, 2.7, z], 0.06, dark);
    add(new THREE.BoxGeometry(0.25, 1.0, H - 0.6), std(0x1f4a2e, { r: 0.85 }), 15.7, 0.5, 0); add(new THREE.BoxGeometry(0.3, 0.08, H - 0.6), gold, 15.7, 1.04, 0);
    for (const z of [-9.3, 9.3]) tube([15.4, 0, z], [15.4, 4.5, z], 0.06, gold);
    const rubber = add(new THREE.SphereGeometry(0.9, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x9a6038, { r: 0.95 }), DIAMOND.mound[0], -0.03, 0); rubber.scale.y = 0.2;
  }
}

// ---------------------------------------------------------------- people
function human(look, opts) {
  const rig = buildCharacter(look, opts);
  if (opts.real && !rig.real) whenHuman(() => realify(rig, look, opts));
  return rig;
}

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.4, metalness: o.m ?? 0.15, ...(o.x || {}) });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; return me; };
const tubeThrough = (pts, rad, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, rad, 6, false), m);
// a group on a bone, measured in the reference body and scaled to this person's height
function mount(rig, bone) { const b = rig.bones?.[bone]; if (!b) return null; const g = new THREE.Group(); g.scale.setScalar(rig.dims?.sc ?? 1); b.add(g); return g; }

// ---------------------------------------------------------------- headgear (head joint at the origin: eyes y .11, crown y .217, nose z .10)
// Fit separately attached sports headgear to the skull and reapply the fit if the athlete becomes realistic.
function fitSportsGear(rig, h, kind, spec) {
  attachHeadwear(rig, kind, h, ({ H, J }) => {
    // Full helmets extend down over the face and neck: preserve their vertical shape and face guards.
    if (kind === 'football' || kind === 'hockey') {
      const sc = rig.dims?.sc ?? 1;
      const sx = (H.A + spec.clear) / spec.rx, sz = (H.B + spec.clear) / spec.rz;
      h.scale.set(sc * sx, sc, sc * sz);
      h.position.set(sc * (H.cx - J.head[0]), 0, sc * (H.cz - J.head[2] + 0.006 * sz));
      return;
    }
    const sx = (H.A + spec.clear) / spec.rx;
    const sz = (H.B + spec.clear) / spec.rz;
    const bottom = H.eye + spec.bottom - J.head[1];
    const top = Math.max(bottom + 0.04, H.top + spec.topClear - J.head[1]);
    const sy = (top - bottom) / (spec.top - spec.anchor);
    const sc = rig.dims?.sc ?? 1;
    h.scale.set(sc * sx, sc * sy, sc * sz);
    h.position.set(
      sc * (H.cx - J.head[0]),
      sc * (bottom - sy * spec.anchor),
      sc * (H.cz - J.head[2] + 0.006 * sz),
    );
  });
}

function footballHelmet(rig, col, trim) {
  const h = mount(rig, 'head'); if (!h) return;
  const shell = std(col, { r: 0.18, m: 0.45, x: { side: THREE.DoubleSide } }), bar = std(0x2b3038, { r: 0.32, m: 0.85 }), stripe = std(trim, { r: 0.25, m: 0.3 }), strap = std(0xf2f0ea, { r: 0.7 });
  const R = [0.113, 0.132, 0.136], C = [0, 0.112, -0.006], gap = Math.PI * 0.29;
  const dome = mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), shell, ...C); dome.scale.set(...R);
  const sides = mesh(new THREE.SphereGeometry(1, 28, 12, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, Math.PI * 0.36, Math.PI * 0.42), shell, ...C); sides.scale.set(...R);
  h.add(dome, sides);
  const arc = (dx) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = Math.PI * 0.36 - i / 14 * Math.PI * 1.08; pts.push([dx, C[1] + (R[1] + 0.003) * Math.cos(t), C[2] + (R[2] + 0.003) * Math.sin(t)]); } return pts; };
  for (const dx of [-0.011, 0, 0.011]) h.add(tubeThrough(arc(dx), 0.0052, stripe));
  for (const s of [-1, 1]) h.add(mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12), bar, s * 0.11, 0.072, 0.012).rotateZ(Math.PI / 2));
  for (const [y, zf, w] of [[0.07, 0.146, 0.094], [0.036, 0.15, 0.09], [0.004, 0.136, 0.078]]) h.add(tubeThrough([[-w, y + 0.006, 0.066], [-w * 0.68, y, zf - 0.02], [0, y - 0.003, zf], [w * 0.68, y, zf - 0.02], [w, y + 0.006, 0.066]], 0.0052, bar));
  for (const x of [-0.042, 0.042]) h.add(tubeThrough([[x, 0.072, 0.14], [x, 0.036, 0.146], [x, 0.004, 0.132]], 0.0048, bar));
  h.add(tubeThrough([[-0.093, 0.055, 0.045], [-0.055, 0.008, 0.085], [0, -0.008, 0.1], [0.055, 0.008, 0.085], [0.093, 0.055, 0.045]], 0.0065, strap));
  fitSportsGear(rig, h, 'football', { rx: 0.113, rz: 0.136, clear: 0.016, anchor: 0.168, top: 0.244, bottom: 0.030, topClear: 0.018 });
}
function hockeyHelmet(rig, col, trim) {
  const h = mount(rig, 'head'); if (!h) return;
  const shell = std(col, { r: 0.22, m: 0.35, x: { side: THREE.DoubleSide } });
  const R = [0.104, 0.118, 0.128], C = [0, 0.122, -0.01];
  const dome = mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), shell, ...C); dome.scale.set(...R);
  const back = mesh(new THREE.SphereGeometry(1, 24, 8, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.4, Math.PI * 0.26), shell, ...C); back.scale.set(...R);
  h.add(dome, back, tubeThrough([[0, 0.2, 0.09], [0, 0.243, -0.01], [0, 0.2, -0.115]], 0.008, std(trim)));
  const visor = mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.058, 20, 1, true, -Math.PI * 0.33, Math.PI * 0.66), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }), 0, 0.122, 0.018);
  h.add(visor);
  fitSportsGear(rig, h, 'hockey', { rx: 0.104, rz: 0.128, clear: 0.012, anchor: 0.158, top: 0.240, bottom: 0.028, topClear: 0.014 });
}
function ballCap(rig, col, helmet = false) {
  const h = mount(rig, 'head'); if (!h) return;
  const m = std(col, { r: helmet ? 0.2 : 0.85, m: helmet ? 0.4 : 0, x: { side: THREE.DoubleSide } });
  const crown = mesh(new THREE.SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, Math.PI * (helmet ? 0.47 : 0.44)), m, 0, helmet ? 0.14 : 0.152, -0.006); crown.scale.set(helmet ? 0.108 : 0.097, helmet ? 0.105 : 0.088, helmet ? 0.128 : 0.118);
  const brim = mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.011, 18, 1, false, -Math.PI / 2, Math.PI), m, 0, helmet ? 0.158 : 0.164, 0.07); brim.scale.z = 1.05; brim.rotation.x = 0.1;
  h.add(crown, brim);
  if (helmet) { const flap = mesh(new THREE.SphereGeometry(1, 14, 8), m, -0.098, 0.096, -0.005); flap.scale.set(0.014, 0.055, 0.05); h.add(flap); }
  else h.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), m, 0, 0.241, -0.006));
  fitSportsGear(rig, h, 'cap', helmet
    ? { rx: 0.108, rz: 0.128, clear: 0.012, anchor: 0.14 + 0.105 * Math.cos(Math.PI * 0.47), top: 0.245, bottom: 0.026, topClear: 0.014 }
    : { rx: 0.097, rz: 0.118, clear: 0.004, anchor: 0.152 + 0.088 * Math.cos(Math.PI * 0.44), top: 0.240, bottom: 0.026, topClear: 0.006 });
}
// shoulder pads over the jersey, football pants with a side stripe, and gloves
function pads(rig, col, trim, size = 1) {
  const c = mount(rig, 'chest'); if (!c) return;
  const m = std(col, { r: 0.55 }), t = std(trim, { r: 0.55 });
  for (const s of [-1, 1]) {
    const cap = mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), m, s * 0.19, 0.165, -0.008); cap.scale.set(0.11 * size, 0.082 * size, 0.125 * size); cap.rotation.z = -s * 0.32;
    const band = mesh(new THREE.TorusGeometry(0.098 * size, 0.008, 6, 20), t, s * 0.2, 0.152, -0.008); band.rotation.x = Math.PI / 2; band.scale.y = 1.12; band.rotation.y = -s * 0.32;
    c.add(cap, band);
  }
  const yoke = mesh(new THREE.TorusGeometry(0.098, 0.036 * size, 8, 22), m, 0, 0.19, -0.008); yoke.rotation.x = Math.PI / 2; yoke.scale.set(1.25, 1, 1); c.add(yoke);
}
// every uniform on a field is a man's athletic build: tall, broad, hair cut short
function athleticLook(seed) { const look = randomLook(seed, { fem: false }); look[6] = 0; look[7] = [0, 2, 0][Math.round(look[4] * 1000) % 3]; look[4] = 1.79 + (look[4] - 1.68) * 0.6; look[5] = 1.06 + (look[5] - 0.9) * 0.4; look[11] = 1; look[13] = Math.max(1.02, look[13] || 1); return look; }
// below the knee, always one to each leg: trousers or socks, knee pads, and the boot, cleat or high-top
function shins(rig, sock, shoe, { pad = null, high = false, blade = false } = {}) {
  for (const bone of ['shinL', 'shinR']) {
    const g = mount(rig, bone); if (!g) continue;
    g.add(mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.4, 14), std(sock, { r: 0.75 }), 0, -0.21, 0));
    if (pad !== null) { const k = mesh(new THREE.SphereGeometry(0.052, 12, 8), std(pad, { r: 0.5 }), 0, -0.02, 0.048); k.scale.set(1, 1.1, 0.6); g.add(k); }
    g.add(mesh(new THREE.CylinderGeometry(0.052, 0.058, high ? 0.15 : 0.08, 12), std(shoe, { r: 0.5 }), 0, high ? -0.37 : -0.405, 0.004));
    if (blade) g.add(mesh(new THREE.BoxGeometry(0.012, 0.03, 0.27), std(0xd5dbe2, { r: 0.2, m: 0.9 }), 0, -0.47, 0.035));
  }
}
function legs(rig, pants, stripe) {
  const p = std(pants, { r: 0.6 }), st = std(stripe, { r: 0.6 });
  for (const [bone, s] of [['thighL', 1], ['thighR', -1]]) { const g = mount(rig, bone); if (!g) continue; g.add(mesh(new THREE.CylinderGeometry(0.112, 0.08, 0.5, 16), p, 0, -0.235, 0.002), mesh(new THREE.BoxGeometry(0.008, 0.46, 0.038), st, s * 0.1, -0.23, 0.002)); }
  const hips = mount(rig, 'hips'); if (hips) { const seat = mesh(new THREE.SphereGeometry(1, 18, 10), p, 0, -0.035, 0); seat.scale.set(0.185, 0.125, 0.145); hips.add(seat); }
}
// football kit by position: receivers / corners (2, 3) and the tight end / linebacker (5) in team-coloured
// grip gloves with a contrast palm; the quarterback (0) and the kicker (4) in wristbands, the quarterback with a
// play-card band on his left wrist and a towel at the belt; the backs (1) in gloves and an arm sleeve; the linemen
// (6-10) in heavy black gloves. Every side's kit is its own colours.
function football_drip(rig, i, main, second, trim) {
  const band = (bone, col, w = 0.05, r = 0.046) => { const g = mount(rig, bone); if (g) g.add(mesh(new THREE.CylinderGeometry(r, r, w, 14), std(col, { r: 0.85, m: 0 }), 0, 0.045, 0)); };
  const glove = (col, palm) => { mitts(rig, col, 0.056); for (const bone of ['handL', 'handR']) { const g = mount(rig, bone); if (g) { const p = mesh(new THREE.BoxGeometry(0.07, 0.055, 0.012), std(palm, { r: 0.6 }), 0, -0.05, -0.035); g.add(p); } } };
  if (i === 0 || i === 4) { band('handL', second); band('handR', second); if (i === 0) { band('handL', 0xf2f2ee, 0.075, 0.05); const h = mount(rig, 'hips'); if (h) h.add(mesh(new THREE.BoxGeometry(0.11, 0.2, 0.012), std(0xf6f6f2, { r: 0.95, m: 0 }), 0.1, -0.13, 0.14)); } }
  else if (i === 2 || i === 3 || i === 5) { glove(main, trim); band('handL', second, 0.035); band('handR', second, 0.035); }
  else if (i === 1) { glove(main, trim); const g = mount(rig, 'foreArmR'); if (g) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.24, 14), std(second, { r: 0.7 }), 0, -0.12, 0)); }
  else mitts(rig, 0x1a1c20);
}
function mitts(rig, col, r = 0.052) { const m = std(col, { r: 0.75 }); for (const bone of ['handL', 'handR']) { const g = mount(rig, bone); if (g) { const x = mesh(new THREE.SphereGeometry(r, 10, 8), m, 0, -0.055, 0.005); x.scale.set(0.85, 1.25, 1); g.add(x); } } }

// ---------------------------------------------------------------- the players
function fullKit(team) {
  return kitFor({ ...(team?.kit || {}), st: team?.state || team?.kit?.st, cols: team?.cols, nick: team?.nick, short: team?.short, name: team?.name });
}
function athlete(sport, team, k, i, name, key, side = null) {
  const kit = fullKit(team), numb = String(shirtNumber(sport, i, k, name, side)), main = num(team.cols[0]), trim = num(team.cols[2] || team.cols[1]), second = num(team.cols[1]);
  const look = athleticLook(key + ':' + name);
  look[1] = look[2] = num(kit.base); look[11] = 6; look[20] = sport === 'baseball' ? 0xe9e7e0 : num(kit.shorts); look[22] = 0; look[29] = 0;
  if (sport === 'football' || sport === 'hockey') { look[7] = 0; look[5] = Math.max(look[5], 1.02); }
  const rig = human(look, { detail: 0, real: true, kit: { kit, name: name.split(' ').pop(), num: numb } });
  const b = rig.bones || {}, goalie = sport === 'hockey' && i === 0, catcher = sport === 'baseball' && i === 1;
  let gear = null;
  if (sport === 'football') { footballHelmet(rig, main, second); pads(rig, main, second); legs(rig, k ? 0xe9e7e0 : 0xd8c48a, main); shins(rig, main, 0x14151a, { pad: k ? 0xe9e7e0 : 0xd8c48a }); football_drip(rig, i, main, second, trim); }
  else if (sport === 'hockey') {
    hockeyHelmet(rig, main, second); pads(rig, main, second, 0.9); legs(rig, 0x15171d, main); shins(rig, main, 0x101216, { high: true, blade: true }); mitts(rig, 0x15171c, goalie ? 0.085 : 0.066);
    const hand = b.handR || b.foreArmR;
    if (hand) {
      gear = new THREE.Group(); const wood = std(0xb98a52, { r: 0.6 });
      gear.add(mesh(new THREE.BoxGeometry(0.035, 1.35, 0.025), wood, 0, -0.5, 0), mesh(new THREE.BoxGeometry(0.05, 0.08, goalie ? 0.55 : 0.34), std(0x15171c), 0, -1.17, goalie ? 0.2 : 0.14));
      gear.position.set(0, b.handR ? -0.04 : -0.27, 0.02); gear.rotation.x = -0.62; hand.add(gear);
    }
    if (goalie) for (const bone of ['shinL', 'shinR']) { const g = mount(rig, bone); g?.add(mesh(new THREE.BoxGeometry(0.22, 0.56, 0.09), std(0xf1efe8, { r: 0.7 }), 0, -0.2, 0.09)); }
  } else if (sport === 'baseball') {
    ballCap(rig, main);
    legs(rig, 0xe9e7e0, main); shins(rig, 0xe9e7e0, 0x17181d);
    if (b.handL) { const g = mount(rig, 'handL'); const glove = mesh(new THREE.SphereGeometry(0.085, 14, 10), std(0x7a4a24, { r: 0.8 }), 0, -0.08, 0.02); glove.scale.set(0.6, 1.2, 1); g.add(glove); }
    if (catcher) { const c = mount(rig, 'chest'); c?.add(mesh(new THREE.BoxGeometry(0.3, 0.38, 0.05), std(0x23272f, { r: 0.7 }), 0, 0.02, 0.14)); }
  } else if (sport === 'basketball') {
    // men's game shorts to the knee, one leg each, over crew socks and high-tops
    for (const [bone, s] of [['thighL', 1], ['thighR', -1]]) { const g = mount(rig, bone); if (g) g.add(mesh(new THREE.CylinderGeometry(0.093, 0.084, 0.36, 14), std(second, { r: 0.7 }), 0, -0.17, 0), mesh(new THREE.BoxGeometry(0.008, 0.34, 0.04), std(main), s * 0.091, -0.17, 0)); }
    shins(rig, 0xf1f0ec, k ? 0x1a1c22 : 0xf1f0ec, { high: true });
  }
  return { rig, anim: new Animator(rig, { gait: 0.4 + (i % 5) * 0.12, seed: 31 * k + i * 7 + 3 }), gear, goalie, catcher, name, num: numb, team: k, vel: new THREE.Vector3(), yaw: k ? -Math.PI / 2 : Math.PI / 2, placed: false, phase: i * 1.7 + k, lie: 0,
    // JAP-108 pose blending state (allocated once per athlete)
    ps: new Float32Array(C.N), pt: new Float32Array(C.N), pw: new Float32Array(C.N), pvx: 0, pvz: 0, lat: 0, headY: 0, headX: 0, act: 'idle', spd: 0 };
}
// the batter trades his cap for a flapped helmet
function batterHelmet(A, col) { if (A.helmeted) return; A.helmeted = true; ballCap(A.rig, col, true); }
// a bat in the hands of whoever is at the plate
function makeBat() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.018, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xc79a62, roughness: 0.5 }));
  m.geometry.translate(0, 0.4, 0); m.castShadow = true; return m;
}
// a name over a coach or an official
function tag(text, col) {
  const T = canvasTex(384, 64), x = T.x;
  x.fillStyle = 'rgba(10,12,18,.82)'; x.fillRect(0, 0, 384, 64); x.fillStyle = col; x.fillRect(0, 0, 10, 64);
  x.fillStyle = '#f7f1e3'; x.font = '600 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 196, 33, 360);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.t, toneMapped: false, depthWrite: false })); sp.scale.set(1.05, 0.175, 1); sp.position.y = 2.12; return sp;
}
function headset(rig) {
  const h = mount(rig, 'head'); if (!h) return;
  const m = std(0x14161b, { r: 0.4, m: 0.6 });
  h.add(tubeThrough([[-0.096, 0.11, 0], [-0.07, 0.215, 0], [0, 0.238, 0], [0.07, 0.215, 0], [0.096, 0.11, 0]], 0.008, m));
  for (const s of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 14), m, s * 0.094, 0.105, 0.004); cup.rotation.z = Math.PI / 2; h.add(cup); }
  h.add(tubeThrough([[0.098, 0.095, 0.02], [0.092, 0.06, 0.09], [0.04, 0.048, 0.128]], 0.0045, m), mesh(new THREE.SphereGeometry(0.014, 8, 6), m, 0.036, 0.048, 0.128));
}
function sideliner(kind, team, k, name, key, role) {
  const look = athleticLook(key + ':' + role + ':' + name);
  const coach = kind === 'coach', kit = fullKit(team);
  let rig;
  if (coach) { look[1] = num(team.cols[0]); look[11] = 6; look[20] = 0x2b2e36; look[22] = 0; look[29] = 0; look[18] = 0.45 + (name.length % 4) * 0.1; rig = human(look, { detail: 0, real: true }); headset(rig); ballCap(rig, num(team.cols[0]));
    const g = mount(rig, 'handL'); if (g) { g.add(mesh(new THREE.BoxGeometry(0.02, 0.3, 0.22), std(0x8a6136, { r: 0.8 }), -0.025, -0.11, 0.06), mesh(new THREE.BoxGeometry(0.022, 0.25, 0.18), std(0xf6f4ec, { r: 0.9 }), -0.028, -0.115, 0.06)); }
  } else { look[1] = look[2] = num(kit.base); look[11] = 6; look[20] = num(kit.shorts); look[22] = 0; look[29] = 0; rig = human(look, { detail: 0, real: true, kit: { kit, name: name.split(' ').pop(), num: String(40 + name.length % 50) } }); }
  if (coach) rig.mesh.add(tag(role + ' \u00b7 ' + name.replace(/^(Cdt\.|Mid\.) /, ''), team.cols[0]));
  return { rig, anim: new Animator(rig, { gait: 0.4, seed: 7 + name.length }), team: k, kind, role, name, vel: new THREE.Vector3(), phase: name.length + k * 3, fist: 0, sad: 0, jump: 0 };
}
function official(name, key, role) {
  const look = athleticLook('ref:' + key + name); look[1] = look[2] = 0xf4f4f0; look[11] = 6; look[20] = 0x121419; look[22] = 0; look[29] = 0;
  const rig = human(look, { detail: 0, real: true, kit: { kit: { key: 'official-stripes', base: '#f4f4f0', second: '#121419', trim: '#121419', shorts: '#121419', socks: '#121419', pattern: 'stripes' }, name: '', num: '', ref: true } });
  ballCap(rig, 0x14161c); legs(rig, 0x14161c, 0xf4f4f0);
  rig.mesh.add(tag(role + ' \u00b7 ' + name, '#f4f4f0'));
  return { rig, anim: new Animator(rig, { gait: 0.5, seed: 11 + name.length }), vel: new THREE.Vector3(), yaw: 0, placed: false, name, role };
}
export const OFFICIALS = { football: ['Referee', 'Line Judge', 'Umpire'], baseball: ['Plate Umpire', '1st Base Ump', '3rd Base Ump'], basketball: ['Referee', 'Umpire'], hockey: ['Referee', 'Linesman', 'Linesman'] };

// ---------------------------------------------------------------- one match, built
export function buildMatch(G, M, frame, teams, squadNames, staff) {
  const g = new THREE.Group(); g.name = 'attend:' + M.sport; g.position.set(frame.cx, frame.y, frame.cz); g.rotation.y = frame.rot || 0; G.scene.add(g);
  // an apron under the playing surface: it covers whatever court the ground had laid here, out to the benches
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.x * 2 + 3.6, 23), new THREE.MeshStandardMaterial({ color: M.sport === 'hockey' || M.sport === 'basketball' ? 0x222833 : 0x35592b, roughness: 0.92 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.006; apron.receiveShadow = true; g.add(apron);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: surface(M.sport, teams), roughness: M.sport === 'hockey' ? 0.14 : M.sport === 'basketball' ? 0.3 : 0.95, metalness: M.sport === 'hockey' ? 0.1 : 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  props(M.sport, teams, g);
  const n = SIDE[M.sport], list = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const A = athlete(M.sport, teams[k], k, i, squadNames[k][i % squadNames[k].length], M.key, squadNames[k]); g.add(A.rig.mesh); list.push(A); }
  // the officials in their stripes
  const refs = OFFICIALS[M.sport].map((role, i) => { const R = official(staff.officials[i], M.key, role); g.add(R.rig.mesh); return R; });
  // the sidelines: home on the -z side, visitors on the +z side; a head coach, two assistants and the bench
  const side = [];
  for (let k = 0; k < 2; k++) {
    const sd = k ? 1 : -1, face = k ? Math.PI : 0;
    staff.coaches[k].forEach((name, i) => { const C = sideliner('coach', teams[k], k, name, M.key, ['Head Coach', 'Asst. Coach', 'Asst. Coach'][i]); C.home = [[-3.2, sd * 10.3], [3.4, sd * 10.45], [7.4, sd * 10.45]][i]; C.face = face; g.add(C.rig.mesh); side.push(C); });
    if (M.sport !== 'baseball') {
      const bench = mesh(new THREE.BoxGeometry(4.6, 0.09, 0.42), std(0xc9ced6, { m: 0.7, r: 0.35 }), -8.4, 0.46, sd * 11.15); g.add(bench);
      staff.bench[k].forEach((name, i) => { const B = sideliner('bench', teams[k], k, name, M.key, 'Bench'); B.home = [-10.2 + i * 1.2, sd * 11.1]; B.face = face; g.add(B.rig.mesh); side.push(B); });
    }
    const banner = canvasTex(512, 72); banner.x.fillStyle = teams[k].cols[0]; banner.x.fillRect(0, 0, 512, 72); banner.x.fillStyle = teams[k].cols[1]; banner.x.font = '700 40px Georgia, serif'; banner.x.textAlign = 'center'; banner.x.textBaseline = 'middle'; banner.x.fillText(teams[k].nick.toUpperCase() + (k ? ' \u00b7 AWAY' : ' \u00b7 HOME'), 256, 38, 490);
    const flag = mesh(new THREE.PlaneGeometry(4.6, 0.65), new THREE.MeshBasicMaterial({ map: banner.t, side: THREE.DoubleSide, toneMapped: false }), 0, 0.36, sd * 11.45); flag.rotation.y = face; g.add(flag);
  }
  // hockey: the two penalty boxes behind the boards
  if (M.sport === 'hockey') for (const s of [-1, 1]) {
    const rail = std(0xe4b51f, { m: 0.4 });
    for (const dx of [-0.8, 0.8]) g.add(mesh(new THREE.BoxGeometry(0.07, 1.15, 0.9), rail, s * 2.2 + dx, 0.57, -9.45));
    g.add(mesh(new THREE.BoxGeometry(1.7, 0.07, 0.07), rail, s * 2.2, 1.15, -9.0));
    const t = tag('PENALTY BOX', teams[s < 0 ? 0 : 1].cols[0]); t.position.set(s * 2.2, 2.3, -9.45); g.add(t);
  }
  // the officials' yellow flag
  const flag = new THREE.Group(); flag.name = 'penalty-flag'; { const y = new THREE.MeshStandardMaterial({ color: 0xffd400, emissive: 0x8a6d00, roughness: 0.7, side: THREE.DoubleSide });
    const cloth = new THREE.PlaneGeometry(0.75, 0.62, 5, 5), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 11) * 0.05 + Math.cos(p.getY(i) * 9) * 0.04); cloth.computeVertexNormals();
    const c = mesh(cloth, y, 0, 0.07, 0); c.rotation.x = -Math.PI / 2; flag.add(c, mesh(new THREE.SphereGeometry(0.09, 10, 8), y, 0.2, 0.13, 0.12)); } flag.visible = false; g.add(flag);
  let thrown = 0;
  const bm = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  let ball;
  if (M.sport === 'football') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), bm); ball.scale.set(1.65, 1, 1); bm.color.set(0x7a3f1d); const lace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.03), new THREE.MeshStandardMaterial({ color: 0xf4f2ea })); lace.position.y = 0.14; ball.add(lace); }
  else if (M.sport === 'basketball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 14), bm); bm.color.set(0xd9661c); for (const ry of [0, Math.PI / 2]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.005, 4, 32), new THREE.MeshBasicMaterial({ color: 0x20130a })); s.rotation.y = ry; ball.add(s); } }
  else if (M.sport === 'baseball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), bm); bm.color.set(0xf6f4ec); bm.emissive.set(0x333028); }
  else if (M.sport === 'soccer') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), bm); bm.color.set(0xf6f6f2); }
  else { ball = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), bm); bm.color.set(0x101114); }
  ball.castShadow = true; g.add(ball);
  const bat = M.sport === 'baseball' ? makeBat() : null; if (bat) g.add(bat);

  const P = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), still = new THREE.Vector3();
  const look = new THREE.Vector3();
  const lim = M.sport === 'hockey' ? 6.8 : M.sport === 'baseball' ? 6.0 : 6.2;
  // where a ball end is: a fixed point, or in the hands (or on the stick) of a player
  const end = (e, out) => {
    if (e?.p === undefined) return out.set(e?.[0] ?? 0, Math.max(0.07, e?.[1] ?? 0.15), e?.[2] ?? 0);
    const A = list[e.p], p = A.rig.mesh.position, fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
    const ahead = M.sport === 'hockey' ? 0.85 : 0.34;
    const y = M.sport === 'hockey' ? 0.04 : M.sport === 'football' ? 1.05 : 1.1;
    return out.set(p.x + fx * ahead, y, p.z + fz * ahead);
  };
  const held_ = (e) => !!e && e.p !== undefined;
  const onBase = (p) => M.sport === 'baseball' && nearBase(p, 0.9);
  function nearBase(p, r) { if (!BASES) return false; for (let k = 0; k < 4; k++) { const q = BASES[k]; if ((p.x - q[0]) ** 2 + (p.z - q[1]) ** 2 < r * r) return true; } return false; }
  const turn = (a, want, k) => a + Math.atan2(Math.sin(want - a), Math.cos(want - a)) * Math.min(1, k);
  function move(A, tx, tz, dt, top = lim) {
    const p = A.rig.mesh.position;
    if (!A.placed) { p.set(tx, 0, tz); A.placed = true; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = d < 0.06 ? 0 : Math.min(top, d * 2.6 + 0.4);
    const step = Math.min(d, sp * dt);
    if (step > 0) { p.x += dx / d * step; p.z += dz / d * step; }
    A.vel.set(sp && d ? dx / d * sp : 0, 0, sp && d ? dz / d * sp : 0);
    return d;
  }
  const crouch = (A, c) => {
    const b = A.rig.bones; if (!b.thighL) return;
    b.thighL.rotation.set(-c, 0, 0.1); b.thighR.rotation.set(-c, 0, -0.1); b.shinL.rotation.x = b.shinR.rotation.x = c * 1.75;
    if (b.footL) b.footL.rotation.x = -c * 0.7; if (b.footR) b.footR.rotation.x = -c * 0.7;
    if (b.hips) b.hips.position.y = (A.rig.dims?.hipY ?? 0.92) * (1 - c * (c > 1 ? 0.3 : 0.19));
  };
  const arms = (b, upper, fore, spread = 0.2) => { if (!b.upperArmL) return; b.upperArmL.rotation.set(upper, 0, spread); b.upperArmR.rotation.set(upper, 0, -spread); b.foreArmL.rotation.x = b.foreArmR.rotation.x = fore; };
  let clock = 0;
  // ---------------------------------------------------------------- JAP-108: athletic pose blending
  // Scratch objects live here, outside the tick, so the per-frame path allocates nothing.
  const F = { i: 0, n, team: 0, pi: 0, offense: false, goalie: false, catcher: false, speed: 0, lat: 0, fwd: 0, u: 0,
    carrier: false, shooter: false, batter: false, runner: false, fielder: false, fielding: false, batting: false, pitcher: false,
    nearBall: false, ballDist: 0, cut: false, chase: false, target: false, holdsBall: false, passer: false, receiver: false,
    nearBase: false, turnBag: false, dive: false, ballHigh: false, gloveSide: false, pitch: false, boxout: false, side: 0 };
  const PO = { t: 0, ph: 0, u: 0, speed: 0, side: 0, lat: 0, dive: false, ballHigh: false, pitch: false, boxout: false };
  const BASES = M.sport === 'baseball' ? [DIAMOND.first, DIAMOND.second, DIAMOND.third, DIAMOND.home] : null;
  const SEEN = {};   // which actions have played, for verification only (keys are interned strings)
  let prevSeg = null, lastSeg = null, phase = 'idle', batSide = 0;
  // blend one channel: the eased state follows the target; a NaN target releases the channel back to the animator
  const ch = (A, k, dt, rate) => {
    const tg = A.pt[k], on = tg === tg;
    A.pw[k] = ease(A.pw[k], on ? 1 : 0, on ? rate : rate * 0.7, dt);
    if (on) A.ps[k] = ease(A.ps[k], tg, rate, dt);
    return A.pw[k];
  };
  const mix = (bone, axis, v, w) => { if (bone && w > 0.002) bone.rotation[axis] += (v - bone.rotation[axis]) * w; };
  const api = {
    group: g, list, ball, refs, side, flag, seen: SEEN, phase: () => phase,
    // world position of a point of the field
    world(x, y, z, out = new THREE.Vector3()) { return g.localToWorld(out.set(x, y, z)); },
    // the sidelines answer a big play: the side it favours celebrates, the other throws up its hands
    react(sd, big) { for (const S of side) { if (sd === undefined) continue; if (S.team === sd) { S.fist = big ? 3.2 : 1.4; if (big && S.kind === 'bench') S.jump = 3.2; } else if (big) S.sad = 2.6; } },
    update(dt, t, seg, u) {
      clock += dt;
      const sport = M.sport;
      if (seg !== lastSeg) { prevSeg = lastSeg; lastSeg = seg; }
      phase = playPhase(sport, seg, u, prevSeg);
      if (sport === 'baseball' && seg.half !== undefined) batSide = seg.half;
      SEEN[phase] = (SEEN[phase] || 0) + 1;
      const preSnap = sport === 'football' && (phase === 'set' || phase === 'huddle' || phase === 'kick-set' || phase === 'flag' || phase === 'kickoff-set');
      const bx0 = ball.position.x, bz0 = ball.position.z;
      const carrierIdx = held_(seg.a) && held_(seg.b) && seg.a.p === seg.b.p ? seg.a.p : -1;
      const tgtIdx = !held_(seg.b) ? -1 : seg.b.p;
      for (let i = 0; i < list.length; i++) {
        const A = list[i], q = seg.pos?.[i]; if (q) move(A, q[0], q[1], dt);
        const sp = Math.hypot(A.vel.x, A.vel.z), mp = A.rig.mesh.position;
        const pi = i % n, team = i < n ? 0 : 1;
        const want = seg.swingAt === i || seg.swing === i ? Math.PI * 0.08 : sp > 0.7 ? Math.atan2(A.vel.x, A.vel.z) : preSnap && seg.a?.[0] !== undefined ? Math.atan2((seg.a[0] - mp.x) || (A.team ? -1 : 1), 0) : Math.atan2(bx0 - mp.x, bz0 - mp.z);
        const yaw0 = A.yaw;
        A.yaw = turn(A.yaw, want, dt * 9); A.rig.mesh.rotation.order = 'YXZ'; A.rig.mesh.rotation.y = A.yaw;
        const skate = sport === 'hockey';
        A.anim.ik = false;
        A.anim.update(dt, { vel: skate ? still : A.vel, grounded: true, ground: () => 0 });
        const b = A.rig.bones;
        // a tackled or checked player goes down, and gets up for the next play
        const downNow = seg.down?.includes(i) && sp < 2.5 && u > 0.15;
        A.lie += ((downNow ? 1 : 0) - A.lie) * Math.min(1, dt * 7);
        // ---- JAP-108: who is doing what in this phase
        const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
        const ddx = dt > 1e-4 ? (A.vel.x - A.pvx) / dt : 0, ddz = dt > 1e-4 ? (A.vel.z - A.pvz) / dt : 0;
        A.pvx = A.vel.x; A.pvz = A.vel.z;
        const latAcc = ddx * fz - ddz * fx;                      // sideways acceleration in the body's frame
        A.lat = ease(A.lat, clamp(latAcc, -30, 30), 8, dt);
        const turnRate = dt > 1e-4 ? wrap(A.yaw - yaw0) / dt : 0;
        F.i = i; F.pi = pi; F.team = team; F.speed = sp; F.u = u; F.lat = A.vel.x * fz - A.vel.z * fx; F.fwd = A.vel.x * fx + A.vel.z * fz;
        F.goalie = A.goalie; F.cut = Math.abs(turnRate) > 2.2 && sp > 1.2;
        F.ballDist = Math.hypot(bx0 - mp.x, bz0 - mp.z); F.nearBall = F.ballDist < 3.2;
        F.carrier = carrierIdx === i; F.holdsBall = carrierIdx === i;
        F.target = tgtIdx === i || (!held_(seg.b) && Array.isArray(seg.b) && Math.hypot(seg.b[0] - mp.x, seg.b[2] - mp.z) < 2.4);
        F.passer = held_(seg.a) && seg.a.p === i; F.receiver = tgtIdx === i;
        F.shooter = seg.shoot === i;
        F.offense = seg.poss !== undefined ? seg.poss === team : true;
        F.chase = F.offense ? false : true;
        F.dive = sp > 2.2 || u < 0.5;
        F.ballHigh = ball.position.y > 1.45;
        if (sport === 'baseball') {
          const batting = team === batSide;
          F.batting = batting; F.fielding = !batting;
          F.pitcher = !batting && pi === 0; F.catcher = !batting && pi === 1;
          F.batter = seg.at === i || seg.swingAt === i || seg.swing === i;
          F.runner = batting && !F.batter && (sp > 0.4 || onBase(mp));
          F.nearBase = nearBase(mp, 1.7); F.turnBag = nearBase(mp, 2.6) && Math.abs(turnRate) > 0.8;
          PO.pitch = phase === 'pitch';
        } else { F.pitcher = false; F.catcher = false; F.batter = false; F.runner = false; }
        if (sport === 'hockey' && A.goalie) { const gz = seg.b && !held_(seg.b) ? seg.b[2] : bz0; F.gloveSide = (gz - mp.z) * (team ? -1 : 1) > 0.15; }
        if (sport === 'basketball') F.boxout = F.nearBall;
        const act = actionOf(sport, phase, seg, F);
        A.act = act; SEEN[act] = (SEEN[act] || 0) + 1;
        PO.t = t; PO.ph = A.phase; PO.u = u; PO.speed = sp; PO.lat = A.lat; PO.dive = F.dive; PO.ballHigh = F.ballHigh; PO.pitch = phase === 'pitch'; PO.boxout = F.nearBall && !F.offense; PO.side = i;
        poseTarget(A.pt, act, PO);
        // hockey skating: alternating edge pushes, stride rate follows speed, torso pitched into the glide
        if (skate && b.thighL && A.lie < 0.1) {
          const sN = Math.min(1, sp / 3.2), rate = 3.4 + sp * 0.55;
          A.stride = (A.stride || 0) + dt * rate;
          const w = Math.sin(A.stride + A.phase) * sN, c = A.goalie ? 0.75 : 0.45;
          const pushL = Math.max(0, w), pushR = Math.max(0, -w);
          b.thighL.rotation.set(-c - pushL * 0.12, 0, 0.08 + pushL * 0.46); b.thighR.rotation.set(-c - pushR * 0.12, 0, -0.08 - pushR * 0.46);
          b.shinL.rotation.x = c * 1.7 - pushL * 0.45; b.shinR.rotation.x = c * 1.7 - pushR * 0.45;
          if (b.footL) b.footL.rotation.x = -c * 0.7 + pushL * 0.2; if (b.footR) b.footR.rotation.x = -c * 0.7 + pushR * 0.2;
          if (b.hips) { b.hips.position.y = (A.rig.dims?.hipY ?? 0.92) * (1 - c * 0.17); b.hips.rotation.z = -w * 0.06; }
          if (b.spine) { b.spine.rotation.x = 0.32 + sN * 0.12; b.spine.rotation.z = w * 0.05; }
          if (b.upperArmR) { b.upperArmR.rotation.set(-0.55, 0, -0.18); b.foreArmR.rotation.set(-0.5, 0, 0); }
          if (b.upperArmL) { b.upperArmL.rotation.set(-0.75, 0, -0.12); b.foreArmL.rotation.set(-0.7, 0, 0); }
        }
        // ---- eased overlay of the action pose on top of whatever the animator (or the skate cycle) produced
        const rate = 11;
        let w;
        w = ch(A, C.SPX, dt, rate); if (b.spine) mix(b.spine, 'x', A.ps[C.SPX], w);
        w = ch(A, C.SPY, dt, rate); if (b.spine) mix(b.spine, 'y', A.ps[C.SPY], w);
        w = ch(A, C.SPZ, dt, rate); if (b.spine) mix(b.spine, 'z', A.ps[C.SPZ], w);
        w = ch(A, C.ULX, dt, rate); mix(b.upperArmL, 'x', A.ps[C.ULX], w);
        w = ch(A, C.ULY, dt, rate); mix(b.upperArmL, 'y', A.ps[C.ULY], w);
        w = ch(A, C.ULZ, dt, rate); mix(b.upperArmL, 'z', A.ps[C.ULZ], w);
        w = ch(A, C.FLX, dt, rate); mix(b.foreArmL, 'x', A.ps[C.FLX], w);
        w = ch(A, C.URX, dt, rate); mix(b.upperArmR, 'x', A.ps[C.URX], w);
        w = ch(A, C.URY, dt, rate); mix(b.upperArmR, 'y', A.ps[C.URY], w);
        w = ch(A, C.URZ, dt, rate); mix(b.upperArmR, 'z', A.ps[C.URZ], w);
        w = ch(A, C.FRX, dt, rate); mix(b.foreArmR, 'x', A.ps[C.FRX], w);
        const legsPosed = A.pt[C.TLX] === A.pt[C.TLX];
        w = ch(A, C.TLX, dt, rate); mix(b.thighL, 'x', A.ps[C.TLX], w);
        w = ch(A, C.TLZ, dt, rate); mix(b.thighL, 'z', A.ps[C.TLZ], w);
        w = ch(A, C.SLX, dt, rate); mix(b.shinL, 'x', A.ps[C.SLX], w);
        w = ch(A, C.TRX, dt, rate); mix(b.thighR, 'x', A.ps[C.TRX], w);
        w = ch(A, C.TRZ, dt, rate); mix(b.thighR, 'z', A.ps[C.TRZ], w);
        w = ch(A, C.SRX, dt, rate); mix(b.shinR, 'x', A.ps[C.SRX], w);
        // crouch when the legs are not explicitly posed: knees bend, hips drop, breathing bob at rest
        w = ch(A, C.CR, dt, 8);
        const breath = sp < 0.5 ? Math.sin(t * 1.8 + A.phase) * 0.006 : 0;
        if (b.hips) b.hips.position.y += breath;
        if (w > 0.002 && !legsPosed && b.thighL && A.lie < 0.1) {
          const c = A.ps[C.CR] * w;
          b.thighL.rotation.x += (-c - b.thighL.rotation.x) * w * 0.85; b.thighR.rotation.x += (-c - b.thighR.rotation.x) * w * 0.85;
          b.shinL.rotation.x += (c * 1.75 - b.shinL.rotation.x) * w * 0.85; b.shinR.rotation.x += (c * 1.75 - b.shinR.rotation.x) * w * 0.85;
          if (b.hips) b.hips.position.y = (A.rig.dims?.hipY ?? 0.92) * (1 - c * (c > 1 ? 0.3 : 0.19));
        }
        if (legsPosed && b.footL) { b.footL.rotation.x = ease(b.footL.rotation.x, -0.25, 8, dt); b.footR.rotation.x = ease(b.footR.rotation.x, -0.25, 8, dt); }
        // forward sprint lean and lateral banking into cuts, smoothed
        const leanT = A.pt[C.LEAN] === A.pt[C.LEAN] ? A.pt[C.LEAN] : 0, rollT = A.pt[C.ROLL] === A.pt[C.ROLL] ? A.pt[C.ROLL] : 0;
        A.lean = ease(A.lean || 0, Math.min(0.2, sp * 0.026) + leanT, 6, dt);
        A.bank = ease(A.bank || 0, clamp(A.lat * 0.012, -0.28, 0.28) * Math.min(1, sp / 2) + rollT, 6, dt);
        w = ch(A, C.LIFT, dt, 9);
        const lift = w > 0.002 ? A.ps[C.LIFT] * w : 0;
        A.rig.mesh.rotation.x = A.lie * 1.35 * (i < n ? 1 : -1) + (1 - A.lie) * A.lean;
        A.rig.mesh.rotation.z = (1 - A.lie) * A.bank;
        mp.y = A.lie * 0.16 + (1 - A.lie) * Math.max(-0.05, lift);
        // head tracking toward the ball / puck, plus the pose's own head offset
        if (b.head) {
          const hy = clamp(wrap(Math.atan2(bx0 - mp.x, bz0 - mp.z) - A.yaw), -1.15, 1.15);
          const hx = clamp(Math.atan2(ball.position.y - 1.55, Math.max(0.6, F.ballDist)) * -0.6, -0.45, 0.4);
          const ox = A.pt[C.HX] === A.pt[C.HX] ? A.pt[C.HX] : 0, oy = A.pt[C.HY] === A.pt[C.HY] ? A.pt[C.HY] : 0;
          A.headY = ease(A.headY, (A.lie > 0.3 ? 0 : hy * 0.8) + oy, 7, dt);
          A.headX = ease(A.headX, (A.lie > 0.3 ? 0 : hx) + ox, 7, dt);
          b.head.rotation.y = A.headY; b.head.rotation.x = A.headX;
        }
        // celebrations that hop the body (kept from the earlier build, now eased in by the pose weights)
        if (A.team !== undefined && seg.swingAt === i) batterHelmet(A, num(teams[A.team].cols[0]));
        const camP = G?.camera?.position;
        const distSq = camP ? ((mp.x - camP.x) ** 2 + (mp.z - camP.z) ** 2) : 100;
        const motion = classifyAthleteState(phase, F.act, sp, seg.who === team, A.lie > 0.35);
        applyAthleteMotionAndFace(A.rig, motion, distSq, dt);
        A.rig.mesh.updateMatrixWorld();
      }
      // coaches pace and gesture; the bench sits until something happens
      for (const S of side) {
        const m = S.rig.mesh, coach = S.kind === 'coach';
        // a coach walks a few steps along the sideline, stops, stands and watches a while, then moves again: no chasing a sliding mark
        if (coach) {
          if (!S.goal || ((S.wait -= dt) <= 0 && !S.walking)) { const r = S.role === 'Head Coach' ? 1.8 : 0.7, h = Math.sin(S.phase * 7.13 + clock * 0.37); S.goal = [S.home[0] + h * r, S.home[1]]; S.walking = true; }
          const p0 = m.position, gd = S.placed ? Math.hypot(S.goal[0] - p0.x, S.goal[1] - p0.z) : 0;
          if (S.walking && gd > 0.12) move(S, S.goal[0], S.goal[1], dt, 0.95);
          else { if (S.walking) { S.walking = false; S.wait = 3.5 + ((S.phase * 13.7) % 1) * 5; } if (!S.placed) move(S, S.home[0], S.home[1], dt, 0.95); S.vel.set(0, 0, 0); }
        } else m.position.set(S.home[0], 0, S.home[1]);
        const sp = Math.hypot(S.vel.x, S.vel.z);
        // turn smoothly toward where they walk, and back to the field when they stop
        { const want = coach && S.walking && sp > 0.2 ? Math.atan2(S.vel.x, S.vel.z) : S.face; let dy = want - m.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.rotation.y += dy * Math.min(1, dt * 4.5); }
        S.anim.ik = false; S.anim.update(dt, { vel: coach ? S.vel : still, grounded: true, ground: () => 0 });
        const b = S.rig.bones;
        S.fist = Math.max(0, S.fist - dt); S.sad = Math.max(0, S.sad - dt); S.jump = Math.max(0, S.jump - dt);
        if (!coach && !S.jump && b.thighL) { b.hips.position.y = (S.rig.dims?.hipY ?? 0.92) - 0.42; b.thighL.rotation.x = b.thighR.rotation.x = -1.45; b.shinL.rotation.x = b.shinR.rotation.x = 1.42; arms(b, -0.15, -0.8, 0.05); }
        if (!coach && S.jump) { m.position.y = Math.max(0, Math.sin(clock * 10 + S.phase)) * 0.28; arms(b, -2.7, -0.3, 0.3); }
        else if (coach && S.fist && b.upperArmR) { b.upperArmR.rotation.set(-2.1 + Math.sin(clock * 5.5) * 0.3, 0, -0.15); b.foreArmR.rotation.x = -1.3; }
        else if (S.sad && b.upperArmL) { arms(b, -2.55, -1.85, 0.55); if (b.spine) b.spine.rotation.x = -0.08; }
        else if (coach && !S.walking && b.upperArmL) { b.upperArmL.rotation.set(-0.5, 0, 0.05); b.foreArmL.rotation.x = -1.25; if (Math.sin(clock * 0.7 + S.phase) > 0.6) { b.upperArmR.rotation.set(-1.4, 0, -0.1); b.foreArmR.rotation.x = -0.35; } }
        m.updateMatrixWorld();
      }
      // the officials keep pace a few yards off the play
      const bx = ball.position.x, bz = ball.position.z;
      refs.forEach((R, i) => {
        let tx, tz;
        if (M.sport === 'baseball') [tx, tz] = [[-14.1, -0.7], [-3.6, -8.6], [-3.6, 8.6]][i];
        else if (i === 0) { tx = Math.max(-13.5, Math.min(13.5, bx - 2.4)); tz = bz > 0 ? bz - 4.2 : bz + 4.2; }
        else { tx = Math.max(-14, Math.min(14, bx + (i === 1 ? 0.5 : 3))); tz = i === 1 ? -8.9 : 8.9; }
        move(R, tx, Math.max(-9, Math.min(9, tz)), dt);
        const rs = Math.hypot(R.vel.x, R.vel.z), rp = R.rig.mesh.position;
        R.yaw = turn(R.yaw, rs > 0.7 ? Math.atan2(R.vel.x, R.vel.z) : Math.atan2(bx - rp.x, bz - rp.z), dt * 6); R.rig.mesh.rotation.y = R.yaw;
        R.anim.ik = false; R.anim.update(dt, { vel: R.vel, grounded: true, ground: () => 0 });
        // JAP-108: referee signals, eased in and out: flag toss, both arms up for a touchdown / arms swept for a score,
        // one arm up to stop play on a whistle, fist pump is left to the crews' stride
        const rb = R.rig.bones, sg = R.sig || (R.sig = { up: 0, both: 0, flag: 0 });
        const scoring = seg.cue === 'score' || seg.cue === 'goal' || seg.big === 'TOUCHDOWN!';
        sg.flag = ease(sg.flag, i === 0 && seg.flag && thrown < 0.8 ? 1 : 0, 12, dt);
        sg.both = ease(sg.both, scoring && i === 0 ? 1 : 0, 6, dt);
        sg.up = ease(sg.up, !scoring && (seg.cue === 'whistle' || (seg.dead && seg.cue !== 'period')) && i === 0 ? 1 : 0, 6, dt);
        if (rb.upperArmR) {
          const fl = Math.max(sg.flag, sg.up);
          if (fl > 0.002) { mix(rb.upperArmR, 'x', -2.7, fl); mix(rb.foreArmR, 'x', -0.15, fl); mix(rb.upperArmR, 'z', -0.2, fl); }
          if (sg.both > 0.002) { mix(rb.upperArmR, 'x', -2.9, sg.both); mix(rb.upperArmL, 'x', -2.9, sg.both); mix(rb.foreArmR, 'x', -0.1, sg.both); mix(rb.foreArmL, 'x', -0.1, sg.both); mix(rb.upperArmR, 'z', -0.25, sg.both); mix(rb.upperArmL, 'z', 0.25, sg.both); }
        }
        R.rig.mesh.updateMatrixWorld();
      });
      // the flag: out of the official's hand and onto the turf where the foul was
      if (seg.flag) {
        thrown += dt; const k = Math.min(1, thrown / 0.75), from0 = refs[0].rig.mesh.position;
        flag.visible = true; flag.position.set(from0.x + (seg.flag[0] - from0.x) * k, (1 - k) * 2 + 4 * 1.3 * k * (1 - k), from0.z + (seg.flag[1] - from0.z) * k); flag.rotation.set(0, k * 9, 0);
      } else { flag.visible = false; thrown = 0; }
      // the ball
      end(seg.a, from); end(seg.b, to);
      const isLoose = !held_(seg.b) && !held_(seg.a) && (seg.cue === 'miss' || seg.cue === 'loose' || seg.cue === 'bounce');
      sampleBallFlight(M.sport, from, to, seg.h || 0, u, (seg.cue || '') + ':' + (seg.line || '') + ':' + Math.round(from.x * 10), isLoose, P);
      const carrier = seg.a?.p !== undefined && seg.a.p === seg.b?.p ? list[seg.a.p] : null;
      if (carrier && M.sport === 'basketball' && seg.dribble) P.y = 0.14 + Math.abs(Math.sin(t * 7.5)) * 0.85;
      if (carrier && M.sport === 'football' && carrier.lie > 0.3) P.y = 0.25;
      if (M.sport === 'football') {
        // a thrown ball spirals around its long axis and noses over as it drops; a carried ball stays tucked
        if (seg.h && !held_(seg.a)) { ball.rotation.set((0.5 - u) * 0.7, 0, 0); ball.rotateX(t * 22); }
        else if (seg.h) { ball.rotation.set(0, 0, (0.5 - u) * 0.9); ball.rotateX(t * 22); }
        else ball.rotation.set(0, ball.rotation.y, 0);
      } else if (M.sport === 'basketball') {
        if (!carrier) ball.rotation.x += dt * (seg.shoot !== undefined ? 11 : 6);   // backspin on the shot
      } else if (M.sport === 'baseball') {
        ball.rotation.x += dt * (seg.h ? 14 : 3);
      } else if (!carrier && (seg.h || 0) < 0.05) {
        ball.rotation.y += dt * 3;   // the puck slides and turns slowly on the ice
      }
      // a loose football or baseball that lands takes a small hop
      if ((M.sport === 'football' || M.sport === 'baseball') && !held_(seg.b) && !held_(seg.a) && seg.cue === 'miss' && u > 0.8) P.y += Math.abs(Math.sin((u - 0.8) * 16)) * 0.25 * (1 - u) * 5;
      ball.position.copy(P);
      if (bat) {
        const bi = seg.swingAt ?? seg.swing ?? seg.at, A = bi !== undefined ? list[bi] : null;
        bat.visible = !!A;
        if (A) {
          batterHelmet(A, num(teams[A.team].cols[0]));
          const p = A.rig.mesh.position;
          // JAP-108: the swing is eased (load -> whip through -> wrap around) instead of a linear snap
          const swT = seg.swing !== undefined ? sstep(0, 0.32, u) : seg.swingAt !== undefined ? sstep(0.72, 1, u) : 0;
          A.batSw = ease(A.batSw || 0, swT, 18, dt);
          const sw = A.batSw, wig = seg.at === bi && sw < 0.05 ? Math.sin(t * 6 + A.phase) * 0.06 : 0;
          bat.position.set(p.x + Math.sin(A.yaw) * 0.3, 1.1 + sw * 0.12, p.z + Math.cos(A.yaw) * 0.3);
          bat.rotation.set(0, -sw * 3.4 + wig, 0.5 + sw * 1.07 - wig, 'YXZ');
        }
      }
      return look.copy(P);
    },
    dispose() { dropGroup(G, g); },
  };
  return api;
}

export function dropGroup(G, g) {
  G.scene.remove(g);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material)) { if (!m || /^people:/.test(m.name || '') || m.userData?.shared) continue; if (m.map?.isCanvasTexture) m.map.dispose(); }
  });
}

// ---------------------------------------------------------------- the people in the seats
export function buildSpectators(G, seats, teams, key, opts = {}) {
  const g = new THREE.Group(); g.name = 'attend:crowd'; G.scene.add(g); const rigs = [];
  seats.forEach((s, i) => {
    const sd = s.side ?? (i % 4 === 0 ? 1 : 0);
    let look;
    if (opts.college) {
      // Generals' cadets on the home side, Admirals' midshipmen across the field, and every one of them covered
      look = uniformLook(sd ? 'naval' : 'college', key + ':fan:' + i, i % 3 === 0, { cap: true });
      look[22] = 1; look[29] = sd ? 3 : 7;   // midshipmen in their own dress blues, not officers' whites or blues look[35] = 0;
    } else {
      look = randomLook(key + ':fan:' + i, { fem: i % 2 === 1 });
      if (i % 3 !== 2) look[1] = num(teams[sd].cols[0]);
    }
    const rig = buildCharacter(look, { detail: s.near ? 0 : 1 });
    // every spectator on the same realistic body as the people in town, not the old figure
    whenHuman(() => realify(rig, look, {}));
    rig.mesh.position.set(s.x, s.y, s.z); rig.mesh.rotation.y = s.yaw + ((i * 37) % 10 - 5) * 0.03;
    rig.mesh.userData.fan = { side: sd, college: !!opts.college };
    g.add(rig.mesh); rigs.push({ rig, phase: i * 2.1, side: sd, y: s.y });
  });
  // signs along the front rail of each college's stand
  for (const sign of opts.signs || []) {
    const T = canvasTex(768, 80), x = T.x, t = teams[sign.side];
    x.fillStyle = t.cols[0]; x.fillRect(0, 0, 768, 80); x.fillStyle = sign.side ? '#f4f1e6' : '#d4af37'; x.fillRect(0, 0, 768, 6); x.fillRect(0, 74, 768, 6);
    x.font = '700 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = sign.side ? '#f4f1e6' : '#f3e3b0'; x.fillText(sign.text, 384, 42, 740);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.62), new THREE.MeshBasicMaterial({ map: T.t, toneMapped: false, side: THREE.DoubleSide }));
    m.position.set(sign.x, sign.y, sign.z); m.rotation.y = sign.yaw; g.add(m);
  }
  const until = [0, 0], groan = [0, 0]; let settled = false;
  const sit = (r, up) => {
    const b = r.rig.bones; if (!b?.hips) return;
    b.hips.position.y = (r.rig.dims?.hipY ?? 0.92) - (up ? 0.04 : 0.42);
    b.thighL.rotation.x = b.thighR.rotation.x = up ? -0.06 : -1.45; b.shinL.rotation.x = b.shinR.rotation.x = up ? 0.08 : 1.42;
  };
  const api = {
    group: g, rigs,
    // the side that scored leaps up and waves; the other slumps
    cheer(sec, sd) { const now = performance.now() / 1000; for (const k of sd === undefined ? [0, 1] : [sd]) { until[k] = Math.max(until[k], now + sec); groan[k] = 0; } if (sd !== undefined && sec > 2.5) { groan[1 - sd] = now + 2.4; until[1 - sd] = 0; } settled = false; },
    cheering: () => [until[0] > performance.now() / 1000, until[1] > performance.now() / 1000],
    update(t) {
      const now = performance.now() / 1000, any = now < Math.max(until[0], until[1], groan[0], groan[1]);
      if (!any && settled) return; settled = !any;
      const camP = G?.camera?.position || null;
      for (const r of rigs) updateCrowdSpectator(r, t, now, until, groan, camP, sit);
    },
    dispose() { dropGroup(G, g); },
  };
  for (const r of rigs) { sit(r, false); const b = r.rig.bones; if (b?.foreArmL) b.foreArmL.rotation.x = b.foreArmR.rotation.x = -0.8; }
  return api;
}

// ---------------------------------------------------------------- the board on the wall
export function buildBoard(G, frame) {
  const T = canvasTex(1024, 448);
  const g = new THREE.Group(); g.name = 'attend:board'; g.position.set(frame.cx, frame.y, frame.cz); g.rotation.y = frame.rot || 0; G.scene.add(g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(frame.bw, frame.bw * 448 / 1024), new THREE.MeshBasicMaterial({ map: T.t, toneMapped: false }));
  scr.position.set(frame.bx, frame.by, 0); scr.rotation.y = -Math.PI / 2; g.add(scr);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, frame.bw * 448 / 1024 + 0.3, frame.bw + 0.3), new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.5, metalness: 0.5 }));
  back.position.set(frame.bx + 0.15, frame.by, 0); g.add(back);
  for (const s of [-1, 1]) { const top = frame.by - frame.bw * 448 / 2048; const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, top, 0.22), back.material); post.position.set(frame.bx + 0.15, top / 2, s * frame.bw * 0.36); g.add(post); }
  return { T, group: g, paint(draw) { draw(T.x, 1024, 448); T.t.needsUpdate = true; }, dispose() { dropGroup(G, g); } };
}
