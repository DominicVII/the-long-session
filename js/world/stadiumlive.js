// The playing surface, props, athletes, ball, board and spectators for the field sports you attend (game/attendance.js).
// Everything lives in one group per match, in field space (leaguesim.js), and is disposed of when you leave.
import * as THREE from 'three';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { whenHuman } from '../actors/human.js';
import { Animator } from '../actors/anim.js';
import { kitFor, paintKit } from '../game/jerseys.js';
import { palm, reachTo, makeStick, holdStick, raiseStick, holdBat, dropBat, holdBall, dribble, tuck } from '../actors/grip.js';
import { FIELD, HOOP, NET, DIAMOND, SIDE, GOAL_X } from '../game/leaguesim.js';
import { uniformLook } from '../game/academies.js';

const num = (c) => parseInt(String(c).replace('#', ''), 16);
// every body on the field eases from its own last pose, so the grips, twists and crouches laid over it each frame never build up
const ownAnim = (rig, o) => { const a = new Animator(rig, o); a.own = true; return a; };
const lum = (c) => { const v = typeof c === 'number' ? c : num(c); return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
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
  if (sport === 'football' || sport === 'baseball') {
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
function footballHelmet(rig, col, trim, mark = '') {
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
  if (mark) { const m = logoMat('fb:' + mark + hex6(trim) + hex6(col), (x) => letter(x, mark, hex6(trim), lum(col) > 0.6 ? '#14161c' : '#f7f3e8', { px: 104, lw: 14 })); for (const s of [-1, 1]) onShell(h, m, C, R, [s * 0.94, 0.33, -0.12], 0.082); }
}
function hockeyHelmet(rig, col, trim, num = '') {
  const h = mount(rig, 'head'); if (!h) return;
  const shell = std(col, { r: 0.22, m: 0.35, x: { side: THREE.DoubleSide } });
  const R = [0.104, 0.118, 0.128], C = [0, 0.122, -0.01];
  const dome = mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), shell, ...C); dome.scale.set(...R);
  const back = mesh(new THREE.SphereGeometry(1, 24, 8, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.4, Math.PI * 0.26), shell, ...C); back.scale.set(...R);
  h.add(dome, back, tubeThrough([[0, 0.2, 0.09], [0, 0.243, -0.01], [0, 0.2, -0.115]], 0.008, std(trim)));
  const visor = mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.058, 20, 1, true, -Math.PI * 0.33, Math.PI * 0.66), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }), 0, 0.122, 0.018);
  h.add(visor);
  if (num) { const m = logoMat('hk:' + num + hex6(col), (x) => letter(x, num, lum(col) > 0.6 ? '#14161c' : '#f7f3e8', null, { font: 'Arial, sans-serif', px: 84 })); for (const s of [-1, 1]) onShell(h, m, C, R, [s * 0.78, 0.36, -0.52], 0.05); }
}
function ballCap(rig, col, helmet = false, mark = '', ink = 0xf7f3e8) {
  const h = mount(rig, 'head'); if (!h) return;
  const m = std(col, { r: helmet ? 0.2 : 0.85, m: helmet ? 0.4 : 0, x: { side: THREE.DoubleSide } });
  const crown = mesh(new THREE.SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, Math.PI * (helmet ? 0.47 : 0.44)), m, 0, helmet ? 0.14 : 0.152, -0.006); crown.scale.set(helmet ? 0.108 : 0.097, helmet ? 0.105 : 0.088, helmet ? 0.128 : 0.118);
  const brim = mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.011, 18, 1, false, -Math.PI / 2, Math.PI), m, 0, helmet ? 0.158 : 0.164, 0.07); brim.scale.z = 1.05; brim.rotation.x = 0.1;
  h.add(crown, brim);
  if (helmet) { const flap = mesh(new THREE.SphereGeometry(1, 14, 8), m, 0.098, 0.096, -0.005); flap.scale.set(0.014, 0.055, 0.05); h.add(flap); }
  else h.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), m, 0, 0.241, -0.006));
  // the side's letter on the front of the crown, stitched on the cap and painted on the helmet
  if (mark) { const lm = logoMat('cap:' + mark + hex6(ink), (x) => letter(x, mark, hex6(ink), null, { px: 100 })); onShell(h, lm, [0, helmet ? 0.14 : 0.152, -0.006], helmet ? [0.108, 0.105, 0.128] : [0.097, 0.088, 0.118], [0, 0.4, 0.9], helmet ? 0.062 : 0.058); }
}
// ---------------------------------------------------------------- the marks on the gear
// a side's letter (or a number) painted on a helmet or stitched on a cap: drawn once to a small sheet, laid on the
// rounded shell along a direction from its centre (C the shell's centre, R its radii, in the head's frame)
const LOGO = new Map();
function logoMat(key, draw) {
  if (LOGO.has(key)) return LOGO.get(key);
  const T = canvasTex(128, 128); draw(T.x);
  const m = new THREE.MeshStandardMaterial({ map: T.t, transparent: true, alphaTest: 0.35, roughness: 0.32, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  LOGO.set(key, m); return m;
}
function letter(x, ch, fill, edge, { font = 'Georgia, serif', px = 96, lw = 12 } = {}) {
  x.font = `900 ${px}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (edge) { x.lineWidth = lw; x.strokeStyle = edge; x.strokeText(ch, 64, 68, 118); }
  x.fillStyle = fill; x.fillText(ch, 64, 68, 118);
}
const hex6 = (c) => '#' + (typeof c === 'number' ? c.toString(16).padStart(6, '0') : String(c).replace('#', ''));
const _ln = new THREE.Vector3(), _lz = new THREE.Vector3(0, 0, 1);
function onShell(parent, mat, C, R, dir, size) {
  const n = _ln.set(...dir).normalize();
  const d = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  const nn = new THREE.Vector3(n.x / R[0], n.y / R[1], n.z / R[2]).normalize();
  d.position.set(C[0] + R[0] * n.x, C[1] + R[1] * n.y, C[2] + R[2] * n.z).addScaledVector(nn, 0.0022);
  d.quaternion.setFromUnitVectors(_lz, nn); parent.add(d); return d;
}
// a fielder's glove on the left hand: the pocket open toward the body's middle, four finger stalls and the thumb past the
// fist, laced web between them; the catcher's is the round, thick mitt
function glove(rig, col = 0x8a5a2b, catcher = false) {
  const h = mount(rig, 'handL'); if (!h) return null;
  const lea = std(col, { r: 0.72, m: 0.04 }), dark = std(0x3a2414, { r: 0.8 }), G = new THREE.Group();
  if (catcher) {
    const pad = mesh(new THREE.SphereGeometry(1, 18, 12), lea, -0.005, -0.1, 0.02); pad.scale.set(0.06, 0.13, 0.13);
    const rim = mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 24), lea, -0.012, -0.1, 0.02); rim.rotation.y = Math.PI / 2; rim.scale.set(1.12, 1, 1);
    const pocket = mesh(new THREE.CircleGeometry(0.085, 20), dark, -0.068, -0.1, 0.02); pocket.rotation.y = -Math.PI / 2;
    G.add(pad, rim, pocket);
  } else {
    const back = mesh(new THREE.SphereGeometry(1, 16, 10), lea, 0.006, -0.085, 0.01); back.scale.set(0.042, 0.1, 0.082);
    G.add(back);
    for (let f = 0; f < 4; f++) { const st = mesh(new THREE.CapsuleGeometry(0.018, 0.12, 4, 8), lea, 0.004, -0.2, 0.05 - f * 0.028); st.rotation.x = (f - 1.5) * 0.07; G.add(st); }
    const thumb = mesh(new THREE.CapsuleGeometry(0.02, 0.1, 4, 8), lea, 0.004, -0.13, 0.1); thumb.rotation.x = -0.42; G.add(thumb);
    const web = mesh(new THREE.BoxGeometry(0.012, 0.085, 0.045), dark, 0.002, -0.21, 0.098); G.add(web);
    const pocket = mesh(new THREE.CircleGeometry(0.06, 16), dark, -0.04, -0.12, 0.03); pocket.rotation.y = -Math.PI / 2; G.add(pocket);
  }
  G.add(mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.055, 14), lea, 0, 0.005, 0));
  h.add(G); return G;
}
// behind the plate: a skull cap, the cage over the face, and the shin guards
function catcherGear(rig, col) {
  const h = mount(rig, 'head');
  if (h) {
    const bar = std(0x1c1f25, { r: 0.4, m: 0.7 }), pad = std(0x2a2d33, { r: 0.75 });
    const cap = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), std(col, { r: 0.3, m: 0.35, x: { side: THREE.DoubleSide } }), 0, 0.135, -0.012); cap.scale.set(0.106, 0.104, 0.124); h.add(cap);
    for (const [y, w] of [[0.16, 0.08], [0.12, 0.09], [0.08, 0.088], [0.04, 0.075], [0.0, 0.055]]) h.add(tubeThrough([[-w, y, 0.05], [-w * 0.62, y, 0.118], [0, y, 0.136], [w * 0.62, y, 0.118], [w, y, 0.05]], 0.0042, bar));
    for (const x of [-0.034, 0.034]) h.add(tubeThrough([[x, 0.172, 0.112], [x, 0.09, 0.136], [x, -0.008, 0.112]], 0.0042, bar));
    for (const s of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(0.04, 10, 8), pad, s * 0.092, 0.07, 0.04); ear.scale.set(0.5, 1.2, 1.2); h.add(ear); }
  }
  for (const bone of ['shinL', 'shinR']) { const g = mount(rig, bone); if (!g) continue; g.add(mesh(new THREE.BoxGeometry(0.13, 0.42, 0.06), std(col, { r: 0.4, m: 0.3 }), 0, -0.21, 0.06)); const kc = mesh(new THREE.SphereGeometry(0.06, 12, 8), std(col, { r: 0.4, m: 0.3 }), 0, -0.01, 0.07); kc.scale.set(1, 1, 0.6); g.add(kc); }
}
// a goalie's catching glove (left), his blocker (right) and his mask with its cage
function goalieGear(rig, col, trim) {
  const L = mount(rig, 'handL'), R = mount(rig, 'handR'), m = std(col, { r: 0.6 }), w = std(0xf1efe8, { r: 0.6 });
  if (L) { const tr = mesh(new THREE.SphereGeometry(1, 16, 12), m, -0.012, -0.11, 0.035); tr.scale.set(0.07, 0.17, 0.145); const cuff = mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.1, 12), w, 0, 0.0, 0); L.add(tr, cuff); }
  if (R) { const bl = mesh(new THREE.BoxGeometry(0.04, 0.3, 0.21), w, -0.048, -0.075, 0.0); const st = mesh(new THREE.BoxGeometry(0.042, 0.06, 0.212), m, -0.049, -0.03, 0.0); const cuff = mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 12), m, 0, 0.0, 0); R.add(bl, st, cuff); }
  const h = mount(rig, 'head'); if (!h) return;
  const shell = std(0xf4f2ec, { r: 0.25, m: 0.3, x: { side: THREE.DoubleSide } }), bar = std(0x1c1f25, { r: 0.4, m: 0.7 });
  const mask = mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.82), shell, 0, 0.11, -0.005); mask.scale.set(0.114, 0.152, 0.13); h.add(mask);
  h.add(tubeThrough([[0, 0.255, 0.06], [0, 0.262, -0.02], [0, 0.22, -0.11]], 0.012, std(trim)));
  for (const [y, wd] of [[0.15, 0.06], [0.115, 0.066], [0.08, 0.06], [0.045, 0.05]]) h.add(tubeThrough([[-wd, y, 0.112], [0, y, 0.142], [wd, y, 0.112]], 0.004, bar));
  for (const x of [-0.03, 0.03]) h.add(tubeThrough([[x, 0.17, 0.125], [x, 0.03, 0.13]], 0.004, bar));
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
function athleticLook(seed) { const look = randomLook(seed, { fem: false }); look[6] = 0; look[7] = [0, 2, 0][Math.round(look[4] * 1000) % 3]; look[4] = 1.79 + (look[4] - 1.68) * 0.6; look[5] = 1.06 + (look[5] - 0.9) * 0.4; look[11] = 1; look[13] = Math.max(1.02, look[13] || 1);
  look[18] = 0.1 + ((look[18] ?? 0.4) % 1) * 0.3;   // players are young: no greying (it starts at 0.5)
  return look; }
// below the knee, always one to each leg: trousers or socks, knee pads, and the boot, cleat or high-top
function shins(rig, sock, shoe, { pad = null, high = false, blade = false, sock: hasSock = true, over = false } = {}) {
  for (const bone of ['shinL', 'shinR']) {
    const g = mount(rig, bone); if (!g) continue;
    if (hasSock) g.add(mesh(new THREE.CylinderGeometry(over ? 0.082 : 0.066, over ? 0.07 : 0.046, over ? 0.4 : 0.36, 14), std(sock, { r: 0.75 }), 0, over ? -0.2 : -0.21, over ? 0.006 : 0));
    if (pad !== null) { const k = mesh(new THREE.SphereGeometry(0.052, 12, 8), std(pad, { r: 0.5 }), 0, -0.02, 0.048); k.scale.set(1, 1.1, 0.6); g.add(k); }
    g.add(mesh(new THREE.CylinderGeometry(0.052, 0.058, high ? 0.15 : 0.08, 12), std(shoe, { r: 0.5 }), 0, high ? -0.37 : -0.405, 0.004));
    if (blade) g.add(mesh(new THREE.BoxGeometry(0.012, 0.03, 0.27), std(0xd5dbe2, { r: 0.2, m: 0.9 }), 0, -0.47, 0.035));
  }
}
function mitts(rig, col, r = 0.052, cuff = false) { const m = std(col, { r: 0.75 }); for (const bone of ['handL', 'handR']) { const g = mount(rig, bone); if (g) { const x = mesh(new THREE.SphereGeometry(r, 12, 10), m, 0, -0.055, 0.008); x.scale.set(0.85, 1.25, 1.05); g.add(x); if (cuff) { const c = mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.11, 12), m, 0, 0.02, 0); const roll = mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 16), m, 0, 0.075, 0); roll.rotation.x = Math.PI / 2; g.add(c, roll); } } } }

// ---------------------------------------------------------------- the players
function athlete(sport, team, k, i, name, key) {
  const kit = kitFor(team.kit), numb = String(2 + ((i * 7 + k * 31) % 88)), main = num(team.cols[0]), trim = num(team.cols[2] || team.cols[1]), second = num(team.cols[1]);
  const look = athleticLook(key + ':' + name);
  look[1] = look[2] = num(kit.base); look[11] = 6; look[20] = sport === 'baseball' ? 0xe9e7e0 : num(kit.shorts); look[22] = 0; look[29] = 0;
  if (sport === 'football' || sport === 'hockey') { look[7] = 0; look[5] = Math.max(look[5], 1.02); }
  // the shirt as this game wears it (jerseys.js paintKit): sleeveless on the court
  const pants = sport === 'football' ? (k ? 0xe9e7e0 : 0xd8c48a) : sport === 'baseball' ? 0xe9e7e0 : sport === 'hockey' ? 0x15171d : sport === 'basketball' ? kit.base : undefined;
  // (the court plays in a matched set, shorts the shirt's colour, and white crew socks)
  const wear = sport === 'basketball' ? { ...kit, shorts: kit.base, socks: '#f1f0ec' } : kit;
  const rig = human(look, { detail: 0, real: true, kit: { kit: wear, name: name.split(' ').pop(), num: numb, layout: sport, paint: paintKit, sleeveless: sport === 'basketball', pants, knee: sport === 'basketball', top: sport === 'hockey' ? 'sweater' : undefined } });
  const b = rig.bones || {}, goalie = sport === 'hockey' && i === 0, catcher = sport === 'baseball' && i === 1;
  const mark = String(team.nick || kit.short || '').trim().charAt(0).toUpperCase();
  let hs = 0; for (const c of name) hs = (hs * 31 + c.charCodeAt(0)) >>> 0;
  let gear = null, mitt = null;
  if (sport === 'football') { footballHelmet(rig, main, second, mark); pads(rig, main, second); shins(rig, main, 0x14151a, { pad: k ? 0xe9e7e0 : 0xd8c48a, over: true }); }
  else if (sport === 'hockey') {
    if (goalie) goalieGear(rig, main, second); else { hockeyHelmet(rig, main, second, numb); mitts(rig, main, 0.06, true); }
    pads(rig, main, second, 0.9); shins(rig, main, 0x101216, { high: true, blade: true, over: true });
    // the stick, in both hands (grip.js lays it each frame)
    gear = makeStick({ goalie, shaft: goalie ? 0xe9e5da : [0xb98a52, 0x1d2026, 0xc9c4b8][hs % 3] }); rig.mesh.add(gear.shaft, gear.blade);
    if (goalie) for (const bone of ['shinL', 'shinR']) { const g = mount(rig, bone); g?.add(mesh(new THREE.BoxGeometry(0.22, 0.56, 0.09), std(0xf1efe8, { r: 0.7 }), 0, -0.2, 0.09)); }
  } else if (sport === 'baseball') {
    if (catcher) catcherGear(rig, main); else ballCap(rig, main, false, mark, trim);
    shins(rig, main, 0x17181d, { sock: false });   // white trousers to the shoe
    mitt = glove(rig, catcher ? 0x5a3a22 : [0x8a5a2b, 0x6b4426, 0x2a2420][hs % 3], catcher);
    if (catcher) { const c = mount(rig, 'chest'); c?.add(mesh(new THREE.BoxGeometry(0.3, 0.38, 0.05), std(0x23272f, { r: 0.7 }), 0, 0.02, 0.14)); }
  } else if (sport === 'basketball') {
    // the long shorts are the kit's own trousers cut off at the knee (skinned, so they move with the legs), in the shirt's
    // colour; the crew socks are the kit's own too, and the high-tops go over them
    shins(rig, 0xf1f0ec, k ? 0x1a1c22 : 0xf1f0ec, { high: true, sock: false });
  }
  return { rig, anim: ownAnim(rig, { gait: 0.4 + (i % 5) * 0.12, seed: 31 * k + i * 7 + 3 }), gear, mitt, goalie, catcher, idx: i, mark, name, num: numb, team: k, vel: new THREE.Vector3(), yaw: k ? -Math.PI / 2 : Math.PI / 2, placed: false, phase: i * 1.7 + k, lie: 0,
    // three in five shoot left; one dribbler in four goes left-handed (from the name: the same man, the same hand)
    shoots: hs % 5 < 3 ? 'L' : 'R', hand: hs % 4 === 0 ? 'L' : 'R', hold: null, holdV: new THREE.Vector3(), rel: new THREE.Vector3(), relSeg: null, batting: false, tucked: false };
}
// the batter trades his cap for a flapped helmet
function batterHelmet(A, col, ink) { if (A.helmeted) return; A.helmeted = true; ballCap(A.rig, col, true, A.mark, ink); }
// a bat in the hands of whoever is at the plate
function makeBat() {
  // ash, turned: the knob, a thin handle that thickens into the barrel, the end cupped (its origin at the knob, along +y)
  const pts = [[0, -0.02], [0.022, -0.02], [0.024, -0.008], [0.014, 0.0], [0.0135, 0.28], [0.02, 0.45], [0.032, 0.62], [0.035, 0.8], [0.034, 0.85], [0.026, 0.862], [0, 0.858]].map(([r, y]) => new THREE.Vector2(r, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), new THREE.MeshStandardMaterial({ color: 0xc79a62, roughness: 0.45 }));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.24, 12).translate(0, 0.13, 0), new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.9 }));
  m.add(grip); m.castShadow = true; return m;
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
function sideliner(kind, team, k, name, key, role, sport) {
  const look = athleticLook(key + ':' + role + ':' + name);
  const coach = kind === 'coach', kit = kitFor(team.kit);
  let rig;
  if (coach) { look[1] = num(team.cols[0]); look[11] = 6; look[20] = 0x2b2e36; look[22] = 0; look[29] = 0; look[18] = 0.45 + (name.length % 4) * 0.1; rig = human(look, { detail: 0, real: true }); headset(rig); ballCap(rig, num(team.cols[0]));
    const g = mount(rig, 'handL'); if (g) { g.add(mesh(new THREE.BoxGeometry(0.02, 0.3, 0.22), std(0x8a6136, { r: 0.8 }), -0.025, -0.11, 0.06), mesh(new THREE.BoxGeometry(0.022, 0.25, 0.18), std(0xf6f4ec, { r: 0.9 }), -0.028, -0.115, 0.06)); }
  } else { look[1] = look[2] = num(kit.base); look[11] = 6; look[20] = num(kit.shorts); look[22] = 0; look[29] = 0; rig = human(look, { detail: 0, real: true, kit: { kit: sport === 'basketball' ? { ...kit, shorts: kit.base, socks: '#f1f0ec' } : kit, name: name.split(' ').pop(), num: String(40 + name.length % 50), layout: sport, paint: paintKit, sleeveless: sport === 'basketball', top: sport === 'hockey' ? 'sweater' : undefined, pants: sport === 'football' ? (k ? 0xe9e7e0 : 0xd8c48a) : sport === 'hockey' ? 0x15171d : sport === 'basketball' ? kit.base : undefined, knee: sport === 'basketball' } }); }
  if (coach) rig.mesh.add(tag(role + ' \u00b7 ' + name.replace(/^(Cdt\.|Mid\.) /, ''), team.cols[0]));
  return { rig, anim: ownAnim(rig, { gait: 0.4, seed: 7 + name.length }), team: k, kind, role, name, vel: new THREE.Vector3(), phase: name.length + k * 3, fist: 0, sad: 0, jump: 0 };
}
function official(name, key, role) {
  const look = athleticLook('ref:' + key + name); look[1] = look[2] = 0xf4f4f0; look[11] = 6; look[20] = 0x121419; look[22] = 0; look[29] = 0;
  const rig = human(look, { detail: 0, real: true, kit: { kit: { key: 'official-stripes', base: '#f4f4f0', second: '#121419', trim: '#121419', shorts: '#121419', socks: '#121419', pattern: 'stripes' }, name: '', num: '', ref: true, pants: 0x14161c } });
  ballCap(rig, 0x14161c);
  rig.mesh.add(tag(role + ' \u00b7 ' + name, '#f4f4f0'));
  return { rig, anim: ownAnim(rig, { gait: 0.5, seed: 11 + name.length }), vel: new THREE.Vector3(), yaw: 0, placed: false, name, role };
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
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const A = athlete(M.sport, teams[k], k, i, squadNames[k][i % squadNames[k].length], M.key); g.add(A.rig.mesh); list.push(A); }
  // the officials in their stripes
  const refs = OFFICIALS[M.sport].map((role, i) => { const R = official(staff.officials[i], M.key, role); g.add(R.rig.mesh); return R; });
  // the sidelines: home on the -z side, visitors on the +z side; a head coach, two assistants and the bench
  const side = [];
  for (let k = 0; k < 2; k++) {
    const sd = k ? 1 : -1, face = k ? Math.PI : 0;
    staff.coaches[k].forEach((name, i) => { const C = sideliner('coach', teams[k], k, name, M.key, ['Head Coach', 'Asst. Coach', 'Asst. Coach'][i]); C.home = [[-3.2, sd * 10.3], [3.4, sd * 10.45], [7.4, sd * 10.45]][i]; C.face = face; g.add(C.rig.mesh); side.push(C); });
    if (M.sport !== 'baseball') {
      const bench = mesh(new THREE.BoxGeometry(4.6, 0.09, 0.42), std(0xc9ced6, { m: 0.7, r: 0.35 }), -8.4, 0.46, sd * 11.15); g.add(bench);
      staff.bench[k].forEach((name, i) => { const B = sideliner('bench', teams[k], k, name, M.key, 'Bench', M.sport); B.home = [-10.2 + i * 1.2, sd * 11.1]; B.face = face; g.add(B.rig.mesh); side.push(B); });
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
  if (M.sport === 'football') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.087, 18, 12), bm); ball.scale.set(1.62, 1, 1); bm.color.set(0x7a3f1d); const lace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: 0xf4f2ea })); lace.position.y = 0.086; ball.add(lace); }
  else if (M.sport === 'basketball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.121, 20, 14), bm); bm.color.set(0xd9661c); for (const ry of [0, Math.PI / 2]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.1215, 0.004, 4, 32), new THREE.MeshBasicMaterial({ color: 0x20130a })); s.rotation.y = ry; ball.add(s); } }
  else if (M.sport === 'baseball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), bm); bm.color.set(0xf6f4ec); bm.emissive.set(0x333028); }
  else { ball = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), bm); bm.color.set(0x101114); }
  ball.castShadow = true; g.add(ball);
  const bat = M.sport === 'baseball' ? makeBat() : null; if (bat) { g.add(bat); dropBat(bat, DIAMOND.home[0] + 0.7, DIAMOND.home[1] - 1.6); }
  const BOXP = [DIAMOND.home[0] - 0.05, DIAMOND.home[1] - 0.9];   // where the batter stands (leaguesim's batter's box)
  let batIdx = -1, swNow = 0, swBack = 0;

  const P = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), still = new THREE.Vector3();
  const look = new THREE.Vector3();
  const lim = M.sport === 'hockey' ? 6.8 : M.sport === 'baseball' ? 6.0 : 6.2;
  // where a ball end is: a fixed point, or in the hands (or on the stick) of a player
  const end = (e, out, start = false, seg = null) => {
    if (e?.p === undefined) return out.set(e?.[0] ?? 0, Math.max(0.07, e?.[1] ?? 0.15), e?.[2] ?? 0);
    const A = list[e.p];
    if (start && seg && A.relSeg === seg) return out.copy(A.rel);
    if (A.hold) return out.copy(A.hold);
    const p = A.rig.mesh.position, fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
    const ahead = M.sport === 'hockey' ? 0.85 : 0.34;
    const y = M.sport === 'hockey' ? 0.04 : M.sport === 'football' ? 1.05 : 1.1;
    return out.set(p.x + fx * ahead, y, p.z + fz * ahead);
  };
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
  // ---- the hands: what each player holds, and how, frame by frame (grip.js sets the arms; the ball rides the hands)
  const lerp = (a, b2, x) => a + (b2 - a) * x, sstep = (a, b2, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b2 - a))); return v * v * (3 - 2 * v); };
  const _hw = new THREE.Vector3(), _hb = new THREE.Vector3(), _hc = new THREE.Vector3();
  const palmField = (A, side, out) => g.worldToLocal(A.rig.bones['hand' + side].localToWorld(palm(A.rig, side, out)));
  const fieldOf = (A, x, y, z, out) => g.worldToLocal(A.rig.mesh.localToWorld(out.set(x, y, z)));
  const bodyOf = (A, fieldPoint, out) => A.rig.mesh.worldToLocal(g.localToWorld(out.copy(fieldPoint)));
  const MITT = [DIAMOND.home[0] - 0.9, 0.6, 0], isMitt = (e) => Array.isArray(e) && Math.abs(e[0] - MITT[0]) < 0.05 && Math.abs(e[2] - MITT[2]) < 0.05;
  const keyed = (K, w, out) => { let j = 0; while (j < K.length - 2 && w > K[j + 1][0]) j++; const A0 = K[j], B0 = K[j + 1], e = sstep(0, 1, (w - A0[0]) / (B0[0] - A0[0])); return out.set(lerp(A0[1][0], B0[1][0], e), lerp(A0[1][1], B0[1][1], e), lerp(A0[1][2], B0[1][2], e)); };
  // the pitcher's delivery, by its share: 0 the set, ball in the glove at the chest; .35 the knee up; .6 the arm back;
  // .75 the release out front, over the stride; 1 the finish, the arm across the body and the back leg through
  const THROW = [[0, [-0.04, 1.2, 0.24]], [0.35, [-0.06, 1.3, 0.1]], [0.6, [-0.44, 1.72, -0.44]], [0.75, [-0.22, 1.8, 0.52]], [1, [0.24, 0.82, 0.5]]];
  const GLOVE = [[0, [0.03, 1.2, 0.26]], [0.35, [0.05, 1.3, 0.14]], [0.6, [0.3, 1.42, 0.46]], [0.75, [0.22, 1.12, 0.22]], [1, [0.26, 1.0, 0.1]]];
  function deliver(A, w) {
    const R = A.rig, b = R.bones, k = (R.dims?.height ?? 1.8) / 1.8;
    keyed(THROW, w, _hw); reachTo(R, 'R', _hw.x, _hw.y * k, _hw.z);
    keyed(GLOVE, w, _hw); reachTo(R, 'L', _hw.x, _hw.y * k, _hw.z);
    const lift = sstep(0.05, 0.35, w) * (1 - sstep(0.42, 0.62, w)), stride = sstep(0.45, 0.72, w);
    if (b.thighL) { b.thighL.rotation.x = -1.3 * lift - 0.72 * stride; b.shinL.rotation.x = 1.6 * lift + 0.32 * stride; b.thighR.rotation.x = 0.42 * stride; b.shinR.rotation.x = 0.55 * stride; }
    if (b.hips) b.hips.position.y = (R.dims?.hipY ?? 0.92) * (1 - 0.1 * stride);
    if (b.spine) b.spine.rotation.x = 0.08 + 0.45 * sstep(0.62, 1, w);
    if (b.chest) b.chest.rotation.y = -0.6 * sstep(0.2, 0.55, w) * (1 - sstep(0.6, 0.78, w)) + 0.45 * sstep(0.62, 0.92, w);
  }
  // an overhand throw from the field: the same arm, quicker and without the leg kick
  function fling(A, w) { const R = A.rig, k = (R.dims?.height ?? 1.8) / 1.8; keyed(THROW, 0.5 + w * 0.5, _hw); reachTo(R, 'R', _hw.x, _hw.y * k, _hw.z); keyed(GLOVE, 0.5 + w * 0.5, _hw); reachTo(R, 'L', _hw.x, _hw.y * k, _hw.z); }
  function hands(A, i, o) {
    const R = A.rig, b = R.bones, k = (R.dims?.height ?? 1.8) / 1.8, seg = o.seg, u = o.u;
    if (!b.handR) return;
    if (M.sport === 'hockey') {
      const S = A.gear; if (!S) return;
      if (o.cheering) { raiseStick(R, S, o.t + i); return; }
      // a wrist shot: the blade drawn back beside the skates, swept through and lifted in the follow-through
      const shot = seg.shoot === i ? Math.min(1, u * 3.2) : 0;
      holdStick(R, S, { shoots: A.shoots, reachOut: shot ? (shot < 0.35 ? 0.74 : 0.74 + (shot - 0.35) * 0.66) : 1, lift: shot > 0.5 ? (shot - 0.5) * 0.7 : 0, wide: shot && shot < 0.35 ? 0.14 : 0 });
      if (A.goalie) {
        // the glove up and open at his side; it goes for the puck when one comes at him
        let gx = 0.42, gy = 0.95 * k, gz = 0.36;
        if (o.take && u > 0.3) { bodyOf(A, ball.position, _hw); if (_hw.length() < 1.7) { gx = _hw.x; gy = Math.max(0.3, _hw.y); gz = Math.max(0.22, _hw.z); } }
        reachTo(R, 'L', gx, gy, gz);
        if (o.take || o.carry) A.hold = palmField(A, 'L', A.holdV);
        else if (o.give) A.hold = g.worldToLocal(R.mesh.localToWorld(A.holdV.copy(S.puck)));
        return;
      }
      if (o.carry || o.give || o.take) A.hold = g.worldToLocal(R.mesh.localToWorld(A.holdV.copy(S.puck)));
      return;
    }
    if (M.sport === 'basketball') {
      const r = 0.135;
      if (seg.shoot === i) {
        // the set point over the forehead, up to the release; then the follow-through, arms high
        const e = Math.min(1, u / 0.12), y = lerp(1.8, 2.14, e) * k, z = lerp(0.18, 0.3, e);
        if (e < 1) holdBall(R, _hb.set(0, y, z), r); else { reachTo(R, 'R', -0.04, 2.2 * k, 0.38); reachTo(R, 'L', 0.1, 2.08 * k, 0.3); }
        A.hold = fieldOf(A, 0, y, z, A.holdV);
      } else if (o.carry && seg.dribble) { dribble(R, o.t * 1.15 + i * 0.37, 1.6, A.hand, _hb); A.hold = fieldOf(A, _hb.x, _hb.y, _hb.z, A.holdV); }
      else if (o.carry || o.give) {
        // holding it, or the chest pass leaving both hands
        const z = o.give ? lerp(0.3, 0.62, Math.min(1, u / 0.12)) : 0.3;
        if (!o.give || u < 0.12) holdBall(R, _hb.set(0, 1.12 * k, z), r);
        A.hold = fieldOf(A, 0, 1.12 * k, z, A.holdV);
      } else if (o.take) { if (u > 0.5) holdBall(R, _hb.set(0, 1.2 * k, 0.42), r); A.hold = fieldOf(A, 0, 1.2 * k, 0.42, A.holdV); }
      else if (o.guard && o.sp < 2.6 && A.lie < 0.1) { const w = Math.sin(o.t * 2.3 + i) * 0.06; reachTo(R, 'L', 0.46, (1.28 + w) * k, 0.3); reachTo(R, 'R', -0.46, (1.28 - w) * k, 0.3); }   // a defender's hands up and wide
      return;
    }
    if (M.sport === 'football') {
      if (o.carry) {
        A.tucked = o.sp > 1.6 || A.lie > 0.1;
        if (A.tucked) { tuck(R, 'R', _hb); A.hold = fieldOf(A, _hb.x, _hb.y, _hb.z, A.holdV); }
        else { holdBall(R, _hb.set(0, 1.14 * k, 0.3), 0.16); A.hold = fieldOf(A, 0, 1.14 * k, 0.3, A.holdV); }
      } else if (o.give) {
        const to = seg.b?.p !== undefined ? list[seg.b.p] : null, far = to && to.rig.mesh.position.distanceTo(R.mesh.position) > 3.5;
        if (far) {
          // a pass: cocked by the ear, the arm through and over, the off hand out ahead to aim it
          if (u < 0.1) { const e = u / 0.1; reachTo(R, 'R', -0.2, lerp(1.78, 1.86, e) * k, lerp(-0.12, 0.42, e)); A.hold = palmField(A, 'R', A.holdV); }
          else { const e = Math.min(1, (u - 0.1) * 4); reachTo(R, 'R', lerp(-0.1, 0.18, e), lerp(1.75, 1.0, e) * k, 0.45); }
          reachTo(R, 'L', 0.22, 1.42 * k, 0.5);
        } else { const z = lerp(0.3, 0.55, Math.min(1, u / 0.2)); holdBall(R, _hb.set(0, 1.1 * k, z), 0.16); A.hold = fieldOf(A, 0, 1.1 * k, z, A.holdV); }   // a handoff: both hands
      } else if (o.take) { if (u > 0.45) holdBall(R, _hb.set(0, lerp(1.25, 1.32, sstep(0.45, 0.9, u)) * k, 0.42), 0.16); A.hold = fieldOf(A, 0, 1.3 * k, 0.42, A.holdV); }
      return;
    }
    // baseball
    if (A.batting) {
      // stance and waggle, the load on every pitch, the swing on the ones he goes after, then back to the stance
      let set = null;
      if (seg.swingAt === i) set = u < 0.45 ? 0 : u < 0.8 ? 0.12 * (u - 0.45) / 0.35 : seg.cut ? 0.12 + 0.38 * (u - 0.8) / 0.2 : 0.12;
      else if (seg.swing === i) set = Math.min(1, 0.5 + u * 2.2);
      else if (seg.whiff === i) set = Math.min(1, 0.5 + u * 1.6);
      if (set !== null) { swNow = set; swBack = 0; }
      else if (swNow >= 0.5) { swBack = Math.min(1, swBack + o.dt * 1.6); if (swBack >= 1) { swNow = 0; swBack = 0; } }
      else swNow = Math.max(0, swNow - o.dt * 0.5);
      crouch(A, 0.26); if (b.thighL) { b.thighL.rotation.z = 0.2 - 0.08 * sstep(0.02, 0.12, swNow); b.thighR.rotation.z = -0.2; }
      const tw = lerp(-0.25, 0.9, sstep(0.1, 1, swNow)) * (1 - swBack);
      if (b.spine) b.spine.rotation.y += tw * 0.45; if (b.chest) b.chest.rotation.y += tw * 0.45; if (b.head) b.head.rotation.y += 1.15 - tw * 0.85;
      holdBat(R, bat, swNow, { back: swBack, waggle: swNow === 0 && !swBack ? o.t * 2.2 + i : 0 });
      return;
    }
    const mound = Math.hypot(R.mesh.position.x - DIAMOND.mound[0], R.mesh.position.z - DIAMOND.mound[1]) < 1.3;
    if (A.idx === 0 && mound && (o.carry || o.give)) {
      const w = seg.at !== undefined ? (u < 0.55 ? 0 : (u - 0.55) / 0.45 * 0.6) : seg.swingAt !== undefined ? 0.6 + Math.min(1, u / 0.12) * 0.15 + sstep(0.12, 0.55, u) * 0.25 : 0;
      deliver(A, w);
      if (w <= 0.75) A.hold = palmField(A, 'R', A.holdV);
      return;
    }
    if (A.catcher && (isMitt(seg.a) || isMitt(seg.b)) && seg.swing === undefined) {
      // the target: the mitt held where the pitch comes in, the bare hand tucked behind him
      bodyOf(A, _hc.set(...MITT), _hw); reachTo(R, 'L', _hw.x, _hw.y, _hw.z); reachTo(R, 'R', -0.2, 0.62 * k, -0.05);
      return;
    }
    if (o.carry) { if (o.sp < 2) { reachTo(R, 'R', -0.16, 1.12 * k, 0.28); reachTo(R, 'L', 0.12, 1.12 * k, 0.3); } A.hold = palmField(A, 'R', A.holdV); return; }
    if (o.give) { const w = Math.min(1, u / 0.3); fling(A, w); if (u < 0.1) A.hold = palmField(A, 'R', A.holdV); return; }
    if (o.take) {
      // the glove goes to the ball once it is near, up to a catch in front of him till then
      bodyOf(A, ball.position, _hw); const near = _hw.length() < 1.9 && u > 0.35;
      if (near) reachTo(R, 'L', _hw.x, Math.max(0.15, _hw.y), Math.max(0.18, _hw.z)); else if (u > 0.3) reachTo(R, 'L', 0.12, 1.25 * k, 0.45);
      A.hold = palmField(A, 'L', A.holdV);
      return;
    }
    // the rest of the defence on its toes, gloves down and open, while the pitch is on its way
    if ((seg.at !== undefined || seg.swingAt !== undefined) && o.fielding && o.sp < 0.4 && !A.catcher && A.idx !== 0) {
      crouch(A, 0.32); if (b.spine) b.spine.rotation.x = 0.32; reachTo(R, 'L', 0.2, 0.62 * k, 0.4); reachTo(R, 'R', -0.2, 0.62 * k, 0.4);
    }
  }
  let clock = 0;
  const api = {
    group: g, list, ball, refs, side, flag,
    // world position of a point of the field
    world(x, y, z, out = new THREE.Vector3()) { return g.localToWorld(out.set(x, y, z)); },
    // the sidelines answer a big play: the side it favours celebrates, the other throws up its hands
    react(sd, big) { for (const S of side) { if (sd === undefined) continue; if (S.team === sd) { S.fist = big ? 3.2 : 1.4; if (big && S.kind === 'bench') S.jump = 3.2; } else if (big) S.sad = 2.6; } },
    update(dt, t, seg, u) {
      clock += dt;
      const preSnap = M.sport === 'football' && seg.a?.p === undefined && !seg.down && !seg.add && seg.line && seg.h === undefined;
      const offense = seg.a?.p !== undefined ? list[seg.a.p]?.team : seg.b?.p !== undefined ? list[seg.b.p]?.team : undefined;   // the side with the ball (or about to have it)
      const bi = seg.at ?? seg.swingAt ?? seg.swing ?? seg.whiff;
      if (bat && bi !== undefined && bi !== batIdx) { if (batIdx >= 0 && list[batIdx].batting) { list[batIdx].batting = false; g.add(bat); dropBat(bat, BOXP[0] + 0.7, BOXP[1] - 0.6); } batIdx = bi; swNow = 0; swBack = 0; }
      const fieldingSide = batIdx >= 0 ? 1 - list[batIdx].team : -1;
      for (let i = 0; i < list.length; i++) {
        const A = list[i], q = seg.pos?.[i]; if (q) move(A, q[0], q[1], dt);
        const sp = Math.hypot(A.vel.x, A.vel.z), mp = A.rig.mesh.position;
        A.hold = null;
        if (A.mitt) A.mitt.visible = fieldingSide < 0 || A.team === fieldingSide;
        // the man at the plate keeps his bat from stepping in till he runs; then it lies where he dropped it
        if (bat && i === batIdx) {
          const inBox = Math.hypot(mp.x - BOXP[0], mp.z - BOXP[1]) < 1.1;
          if (inBox && sp < 1.4 && A.lie < 0.1) { if (bat.parent !== A.rig.mesh) A.rig.mesh.add(bat); A.batting = true; }
          else if (A.batting) { A.batting = false; g.add(bat); dropBat(bat, mp.x + 0.5, mp.z - 0.3, A.yaw + 0.9); swNow = 0; swBack = 0; }
        }
        const carry = seg.a?.p === i && seg.b?.p === i, give = seg.a?.p === i && seg.b?.p !== i, take = seg.b?.p === i && seg.a?.p !== i;
        const pitching = M.sport === 'baseball' && A.idx === 0 && (carry || give || take) && Math.hypot(mp.x - DIAMOND.mound[0], mp.z - DIAMOND.mound[1]) < 1.3;
        const aimAt = give ? (seg.b?.p !== undefined ? list[seg.b.p].rig.mesh.position : seg.b ? { x: seg.b[0], z: seg.b[2] } : null) : null;
        // a defender keeps the ball in front of them: below a sprint they slide and backpedal facing it (anim.js reads the
        // side-step and the backpedal from the way the body goes against the way it faces); everyone else faces their run
        const guard = (M.sport === 'basketball' || M.sport === 'football') && offense !== undefined && A.team !== offense && sp < 3.4 && !preSnap;
        // (the batter squares to the plate; the pitcher to home; a passer or shooter to where it is going; whoever has it keeps his line)
        const want = A.batting || seg.swingAt === i || seg.swing === i ? Math.PI * 0.08 : pitching ? Math.atan2(DIAMOND.home[0] - mp.x, DIAMOND.home[1] - mp.z) : sp > 0.7 && !guard ? Math.atan2(A.vel.x, A.vel.z)
          : aimAt ? Math.atan2(aimAt.x - mp.x, aimAt.z - mp.z) : carry ? A.yaw : preSnap ? Math.atan2((seg.a[0] - mp.x) || (A.team ? -1 : 1), 0) : Math.atan2(ball.position.x - mp.x, ball.position.z - mp.z);
        A.yaw = turn(A.yaw, want, dt * 9); A.rig.mesh.rotation.order = 'YXZ'; A.rig.mesh.rotation.y = A.yaw;
        const skate = M.sport === 'hockey';
        A.anim.ik = false;
        A.anim.update(dt, { vel: skate ? still : A.vel, grounded: true, ground: () => 0 });
        const b = A.rig.bones;
        // a tackled or checked player goes down, and gets up for the next play
        const downNow = seg.down?.includes(i) && sp < 2.5 && u > 0.15;
        A.lie += ((downNow ? 1 : 0) - A.lie) * Math.min(1, dt * 7);
        A.rig.mesh.rotation.x = A.lie * 1.35 * (i < n ? 1 : -1); mp.y = A.lie * 0.16;
        if (skate && b.thighL) {
          const s = Math.min(1, sp / 3), w = Math.sin(t * 5.2 + A.phase) * s, c = A.goalie ? 0.75 : 0.45;
          b.thighL.rotation.set(-c - Math.max(0, w) * 0.1, 0, 0.08 + Math.max(0, w) * 0.42); b.thighR.rotation.set(-c - Math.max(0, -w) * 0.1, 0, -0.08 - Math.max(0, -w) * 0.42);
          b.shinL.rotation.x = c * 1.7 - Math.max(0, w) * 0.4; b.shinR.rotation.x = c * 1.7 - Math.max(0, -w) * 0.4;
          if (b.footL) b.footL.rotation.x = -c * 0.7; if (b.footR) b.footR.rotation.x = -c * 0.7;
          if (b.hips) b.hips.position.y = (A.rig.dims?.hipY ?? 0.92) * (1 - c * 0.17);
          if (b.spine) b.spine.rotation.x = 0.35;
          if (b.upperArmR) { b.upperArmR.rotation.set(-0.55, 0, -0.18); b.foreArmR.rotation.set(-0.5, 0, 0); }
          if (b.upperArmL) { b.upperArmL.rotation.set(-0.75, 0, -0.12); b.foreArmL.rotation.set(-0.7, 0, 0); }
        } else if (sp < 0.5 && A.lie < 0.1) {
          if (preSnap) { const pi = i % n; if (pi >= 5) { crouch(A, pi >= 6 ? 0.95 : 0.6); if (b.spine) b.spine.rotation.x = 0.55; arms(b, -0.7, -0.4, 0.1); } else if (pi >= 1) { crouch(A, 0.3); if (b.spine) b.spine.rotation.x = 0.2; } }
          else if (A.catcher && seg.a !== undefined && !seg.swing) { crouch(A, 1.35); if (b.spine) b.spine.rotation.x = 0.2; arms(b, -0.9, -0.8, 0.1); }
          else if (M.sport === 'basketball') { crouch(A, 0.28); }
        }
        if (seg.shoot === i && b.upperArmR) { const k = Math.min(1, u * 3); for (const s of ['L', 'R']) { b['upperArm' + s].rotation.x = -2.5 * (M.sport === 'basketball' ? k : 0.3); b['foreArm' + s].rotation.x = -0.4; } }
        const cheering = seg.cheer === Math.floor(i / n) && seg.cheer !== undefined && sp < 0.7 && A.lie < 0.1 && !!b.upperArmR && !!(i % 2 || seg.cue === 'final');
        if (cheering) { const w = Math.sin(t * 7 + i) * 0.25; b.upperArmL.rotation.set(-2.7 + w, 0, 0.25); b.upperArmR.rotation.set(-2.7 - w, 0, -0.25); b.foreArmL.rotation.x = b.foreArmR.rotation.x = -0.3; mp.y = Math.max(0, Math.sin(t * 9 + i)) * 0.18; }
        if (A.team !== undefined && seg.swingAt === i) batterHelmet(A, num(teams[A.team].cols[0]), num(teams[A.team].cols[2] || teams[A.team].cols[1]));
        // what is in the hands this frame; a ball that has left them flies from where it left
        if (A.lie < 0.35 && (!cheering || carry || M.sport === 'hockey')) hands(A, i, { seg, u, t, dt, sp, carry, give, take, cheering, guard, fielding: A.team === fieldingSide });
        if (give) { if (A.relSeg !== seg) { A.relSeg = seg; end(seg.a, A.rel); } else if (A.hold && u < (M.sport === 'baseball' ? 0.12 : 0.1)) A.rel.copy(A.hold); }
        else if (A.relSeg && A.relSeg !== seg) A.relSeg = null;
        A.rig.mesh.updateMatrixWorld();
      }
      // coaches pace and gesture; the bench sits until something happens
      for (const S of side) {
        const m = S.rig.mesh, coach = S.kind === 'coach';
        if (coach) move(S, S.home[0] + Math.sin(clock * 0.22 + S.phase) * (S.role === 'Head Coach' ? 1.7 : 0.6), S.home[1], dt, 1.3); else m.position.set(S.home[0], 0, S.home[1]);
        const sp = Math.hypot(S.vel.x, S.vel.z);
        m.rotation.y = coach && sp > 0.55 ? Math.atan2(S.vel.x, S.vel.z) : S.face;
        S.anim.ik = false; S.anim.update(dt, { vel: coach ? S.vel : still, grounded: true, ground: () => 0 });
        const b = S.rig.bones;
        S.fist = Math.max(0, S.fist - dt); S.sad = Math.max(0, S.sad - dt); S.jump = Math.max(0, S.jump - dt);
        if (!coach && !S.jump && b.thighL) { b.hips.position.y = (S.rig.dims?.hipY ?? 0.92) - 0.42; b.thighL.rotation.x = b.thighR.rotation.x = -1.45; b.shinL.rotation.x = b.shinR.rotation.x = 1.42; arms(b, -0.15, -0.8, 0.05); }
        if (!coach && S.jump) { m.position.y = Math.max(0, Math.sin(clock * 10 + S.phase)) * 0.28; arms(b, -2.7, -0.3, 0.3); }
        else if (coach && S.fist && b.upperArmR) { b.upperArmR.rotation.set(-2.1 + Math.sin(clock * 13) * 0.45, 0, -0.15); b.foreArmR.rotation.x = -1.3; }
        else if (S.sad && b.upperArmL) { arms(b, -2.55, -1.85, 0.55); if (b.spine) b.spine.rotation.x = -0.08; }
        else if (coach && sp < 0.3 && b.upperArmL) { b.upperArmL.rotation.set(-0.5, 0, 0.05); b.foreArmL.rotation.x = -1.25; if (Math.sin(clock * 0.7 + S.phase) > 0.6) { b.upperArmR.rotation.set(-1.4, 0, -0.1); b.foreArmR.rotation.x = -0.35; } }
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
        if (i === 0 && seg.flag && thrown < 0.8 && R.rig.bones.upperArmR) { R.rig.bones.upperArmR.rotation.set(-2.6, 0, -0.2); R.rig.bones.foreArmR.rotation.x = -0.2; }
        R.rig.mesh.updateMatrixWorld();
      });
      // the flag: out of the official's hand and onto the turf where the foul was
      if (seg.flag) {
        thrown += dt; const k = Math.min(1, thrown / 0.75), from0 = refs[0].rig.mesh.position;
        flag.visible = true; flag.position.set(from0.x + (seg.flag[0] - from0.x) * k, (1 - k) * 2 + 4 * 1.3 * k * (1 - k), from0.z + (seg.flag[1] - from0.z) * k); flag.rotation.set(0, k * 9, 0);
      } else { flag.visible = false; thrown = 0; }
      // the ball
      end(seg.a, from, true, seg); end(seg.b, to);
      if (bat && batIdx >= 0 && list[batIdx].batting) {
        // a pitch he will meet ends on the barrel out front, and the hit starts there
        const B = list[batIdx], kk = (B.rig.dims?.height ?? 1.8) / 1.8;
        if (seg.swingAt === batIdx && seg.meet) fieldOf(B, -0.01, 1.03 * kk, 0.99, to);
        if (seg.swing === batIdx) fieldOf(B, -0.01, 1.03 * kk, 0.99, from);
      }
      P.lerpVectors(from, to, u); P.y += (seg.h || 0) * 4 * u * (1 - u);
      const carrier = seg.a?.p !== undefined && seg.a.p === seg.b?.p ? list[seg.a.p] : null;
      if (carrier && M.sport === 'football' && carrier.lie > 0.3) P.y = 0.25;
      ball.position.copy(P);
      if (M.sport !== 'hockey') { ball.rotation.x += dt * 6 * (seg.h ? 1 : 0.2); }
      // a football points where it goes: along the carrier's line, or nose up then down along a pass
      if (M.sport === 'football') { if (carrier && !seg.h) ball.rotation.set(0, carrier.yaw - Math.PI / 2, carrier.tucked ? 0.5 : 0); else ball.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z) - Math.PI / 2, seg.h ? (0.5 - u) * 0.9 : 0); }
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
      look[22] = 1; look[29] = sd ? (i % 4 === 1 ? 2 : 1) : 7; look[35] = 0;
    } else {
      look = randomLook(key + ':fan:' + i, { fem: i % 2 === 1 });
      if (i % 3 !== 2) look[1] = num(teams[sd].cols[0]);
    }
    const rig = buildCharacter(look, { detail: s.near ? 0 : 1 });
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
      for (const r of rigs) {
        const b = r.rig.bones; if (!b?.upperArmL) continue;
        const up = now < until[r.side] && Math.sin(r.phase * 3.3) > -0.55, sad = now < groan[r.side], w = Math.sin(t * 9 + r.phase) * 0.3;
        sit(r, up);
        r.rig.mesh.position.y = r.y + (up ? Math.max(0, Math.sin(t * 8 + r.phase)) * 0.14 : 0);
        b.upperArmL.rotation.set(up ? -2.55 + w : sad ? -2.3 : 0, 0, up ? 0.3 : sad ? 0.5 : 0); b.upperArmR.rotation.set(up ? -2.55 - w : sad ? -2.3 : 0, 0, up ? -0.3 : sad ? -0.5 : 0);
        b.foreArmL.rotation.x = b.foreArmR.rotation.x = up ? -0.4 : sad ? -2 : -0.8;
      }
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
