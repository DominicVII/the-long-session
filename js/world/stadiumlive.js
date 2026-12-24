// The playing surface, props, athletes, ball, board and spectators for the field sports you attend (game/attendance.js).
// Everything lives in one group per match, in field space (leaguesim.js), and is disposed of when you leave.
import * as THREE from 'three';
import { buildCharacter, randomLook, realify } from '../actors/rig.js';
import { whenHuman } from '../actors/human.js';
import { Animator } from '../actors/anim.js';
import { kitFor } from '../game/jerseys.js';
import { FIELD, HOOP, NET, DIAMOND, SIDE } from '../game/leaguesim.js';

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
  if (sport === 'football' || sport === 'baseball') {
    rect(-W / 2, -H / 2, W / 2, H / 2, '#3d6b30');
    for (let a = -W / 2, i = 0; a < W / 2; a += 2, i++) if (i % 2) rect(a, -H / 2, a + 2, H / 2, '#457835');
    speckle(26000, ['rgba(20,45,12,.35)', 'rgba(150,185,90,.22)', 'rgba(255,255,220,.08)'], 2);
  }
  if (sport === 'football') {
    for (const [k, s] of [[0, -1], [1, 1]]) { rect(s < 0 ? -13 : 10, -8, s < 0 ? -10 : 13, 8, teams[k].cols[0]); word(teams[k].nick.toUpperCase(), s * 11.5, 0, s * Math.PI / 2, 1.5, '#f6f1e2'); }
    for (let m = -10; m <= 10; m += 2) { line(m, -8, m, 8, '#f4f2ea', m === 0 ? 0.14 : 0.07); if (Math.abs(m) < 10) { const n = 50 - Math.abs(m) * 5; word(String(n), m, -5.6, 0, 0.8, 'rgba(244,242,234,.85)'); word(String(n), m, 5.6, Math.PI, 0.8, 'rgba(244,242,234,.85)'); } }
    for (let m = -10; m <= 10; m += 0.4) for (const z of [-2.6, 2.6]) line(m, z - 0.18, m, z + 0.18, '#f4f2ea', 0.05);
    line(-13, -8, 13, -8, '#f4f2ea', 0.14); line(-13, 8, 13, 8, '#f4f2ea', 0.14); line(-13, -8, -13, 8, '#f4f2ea', 0.14); line(13, -8, 13, 8, '#f4f2ea', 0.14);
  } else if (sport === 'baseball') {
    const D = DIAMOND, poly = (pts, f) => { x.fillStyle = f; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(X(p[0]), Z(p[1])) : x.moveTo(X(p[0]), Z(p[1])))); x.closePath(); x.fill(); };
    const disc = (a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(X(a), Z(b), r * PX, 0, Math.PI * 2); x.fill(); };
    poly([[-11.6, 0], [-4.5, -7.8], [3.4, 0], [-4.5, 7.8]], '#a5683c'); poly([[-9.4, 0], [-4.5, -4.9], [0.4, 0], [-4.5, 4.9]], '#457835');
    disc(D.home[0], 0, 1.5, '#a5683c'); disc(D.mound[0], 0, 0.9, '#a5683c');
    speckle(5000, ['rgba(70,35,15,.25)', 'rgba(230,180,130,.18)'], 2);
    line(D.home[0], 0, -2.5, -8.4); line(D.home[0], 0, -2.5, 8.4); line(-2.5, -8.4, 13.4, -8.4); line(-2.5, 8.4, 13.4, 8.4);
    for (const b of [D.first, D.second, D.third]) { x.save(); x.translate(X(b[0]), Z(b[1])); x.rotate(Math.PI / 4); x.fillStyle = '#f7f5ee'; x.fillRect(-0.24 * PX, -0.24 * PX, 0.48 * PX, 0.48 * PX); x.restore(); }
    poly([[D.home[0] - 0.28, 0], [D.home[0], -0.26], [D.home[0] + 0.24, -0.26], [D.home[0] + 0.24, 0.26], [D.home[0], 0.26]], '#f7f5ee');
    rect(D.mound[0] - 0.06, -0.3, D.mound[0] + 0.06, 0.3, '#f7f5ee');
    for (const s of [-1, 1]) { x.strokeStyle = '#f4f2ea'; x.lineWidth = 2; x.strokeRect(X(D.home[0] - 0.55), Z(s * 0.45 - (s < 0 ? 0.75 : 0)), 1.1 * PX, 0.75 * PX); }
  } else if (sport === 'basketball') {
    rect(-W / 2, -H / 2, W / 2, H / 2, '#1f2733');
    for (let b = -8, i = 0; b < 8; b += 0.25, i++) for (let a = -14 - (i % 3) * 0.7; a < 14; a += 2.1) rect(Math.max(-14, a), b, Math.min(14, a + 2.08), Math.min(8, b + 0.24), ['#c08a4f', '#b98148', '#c8955a', '#b47c44'][Math.floor(rnd() * 4)]);
    speckle(9000, ['rgba(90,50,20,.18)', 'rgba(255,230,190,.12)'], 3);
    for (const s of [-1, 1]) {
      rect(s < 0 ? -14 : 8.2, -2.5, s < 0 ? -8.2 : 14, 2.5, teams[s < 0 ? 0 : 1].cols[0]);
      line(s * 8.2, -2.5, s * 8.2, 2.5); line(s * 8.2, -2.5, s * 14, -2.5); line(s * 8.2, 2.5, s * 14, 2.5);
      arc(s * 8.2, 0, 1.8, 0, Math.PI * 2); arc(s * HOOP, 0, 6.6, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5);
    }
    line(-14, -8, 14, -8); line(-14, 8, 14, 8); line(-14, -8, -14, 8); line(14, -8, 14, 8); line(0, -8, 0, 8); arc(0, 0, 1.9, 0, Math.PI * 2);
    word(teams[0].nick.toUpperCase(), 0, 0, 0, 0.75, teams[0].cols[0]);
  } else {
    rect(-W / 2, -H / 2, W / 2, H / 2, '#e8f0f4');
    speckle(7000, ['rgba(130,170,195,.20)', 'rgba(255,255,255,.55)'], 2);
    for (let i = 0; i < 260; i++) { const a = rnd() * 28 - 14, b = rnd() * 17 - 8.5; line(a, b, a + rnd() * 2 - 1, b + rnd() * 1 - 0.5, 'rgba(140,175,200,.25)', 0.02); }
    line(0, -8.2, 0, 8.2, '#c2282f', 0.3); for (const s of [-1, 1]) { line(s * 4.4, -8.2, s * 4.4, 8.2, '#2456a8', 0.3); line(s * NET, -7.2, s * NET, 7.2, '#c2282f', 0.07); }
    arc(0, 0, 2, 0, Math.PI * 2, '#2456a8'); for (const s of [-1, 1]) for (const t of [-1, 1]) { arc(s * 8, t * 4.2, 1.8, 0, Math.PI * 2, '#c2282f'); arc(s * 8, t * 4.2, 0.12, 0, Math.PI * 2, '#c2282f', 0.2); }
    for (const s of [-1, 1]) { x.fillStyle = 'rgba(70,140,210,.35)'; x.beginPath(); x.arc(X(s * NET), Z(0), 1.3 * PX, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5); x.fill(); }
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
    for (const s of [-1, 1]) { const x = s * 13.4; tube([x, 0, 0], [x, 1.9, 0], 0.09, gold); tube([x, 1.9, -1.7], [x, 1.9, 1.7], 0.07, gold); for (const z of [-1.7, 1.7]) tube([x, 1.9, z], [x, 4.6, z], 0.055, gold);
      for (const z of [-8, 8]) add(new THREE.BoxGeometry(0.14, 0.45, 0.14), std(0xe8721c), s * 13, 0.22, z); }
  } else if (sport === 'basketball') {
    const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6f0, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const bx = s * (HOOP + 0.45);
      tube([s * 13.9, 0, 0], [s * 13.9, 2.7, 0], 0.11, dark); tube([s * 13.9, 2.7, 0], [bx + s * 0.05, 3.3, 0], 0.07, dark);
      add(new THREE.BoxGeometry(0.45, 1.3, 0.7), std(teams[s < 0 ? 0 : 1].col, { r: 0.8 }), s * 13.9, 0.65, 0);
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
    add(new THREE.PlaneGeometry(6.5, 2.6), netMat, -12.9, 1.3, 0).rotation.y = Math.PI / 2;
    for (const z of [-3.25, 0, 3.25]) tube([-12.9, 0, z], [-12.9, 2.7, z], 0.06, dark);
    add(new THREE.BoxGeometry(0.25, 1.0, H - 0.6), std(0x1f4a2e, { r: 0.85 }), 14.2, 0.5, 0); add(new THREE.BoxGeometry(0.3, 0.08, H - 0.6), gold, 14.2, 1.04, 0);
    for (const z of [-8.4, 8.4]) tube([13.9, 0, z], [13.9, 4.5, z], 0.06, gold);
    const rubber = add(new THREE.SphereGeometry(0.9, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x9a6038, { r: 0.95 }), DIAMOND.mound[0], -0.03, 0); rubber.scale.y = 0.2;
  }
}

// ---------------------------------------------------------------- people
function human(look, opts) {
  const rig = buildCharacter(look, opts);
  if (opts.real && !rig.real) whenHuman(() => realify(rig, look, opts));
  return rig;
}
function athlete(sport, team, k, i, name, key) {
  const kit = kitFor(team.kit), numb = String(2 + ((i * 7 + k * 3) % 58));
  const look = randomLook(key + ':' + name, { fem: false });
  look[1] = look[2] = num(kit.base); look[11] = 6; look[20] = num(kit.shorts); look[22] = 0; look[29] = 0;
  const rig = human(look, { detail: 0, real: true, kit: { kit, name, num: numb } });
  const b = rig.bones || {};
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.4, metalness: o.m ?? 0.15 });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; return me; };
  const goalie = sport === 'hockey' && i === 0;
  if (b.head && (sport === 'football' || sport === 'hockey')) {   // a helmet, open at the face
    const shell = mesh(new THREE.SphereGeometry(0.152, 20, 14, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.7), std(num(sport === 'football' ? kit.shorts : kit.base), { r: 0.25, m: 0.35 }), 0, 0.12, 0);
    const top = mesh(new THREE.SphereGeometry(0.153, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), shell.material, 0, 0.12, 0);
    shell.material.side = THREE.DoubleSide; b.head.add(shell, top);
    if (sport === 'football') for (const y of [0.07, 0.025]) { const bar = mesh(new THREE.TorusGeometry(0.145, 0.008, 6, 14, Math.PI * 0.8), std(0xc9ced6, { m: 0.7 }), 0, y, 0); bar.rotation.x = Math.PI / 2; bar.rotation.z = Math.PI * 0.1; b.head.add(bar); }
  } else if (b.head && sport === 'baseball') {
    const m = std(num(kit.base), { r: 0.8 });
    b.head.add(mesh(new THREE.SphereGeometry(0.128, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), m, 0, 0.145, 0), mesh(new THREE.BoxGeometry(0.13, 0.012, 0.11), m, 0, 0.19, 0.14));
  }
  let gear = null;
  const hand = b.handR || b.foreArmR;
  if (sport === 'hockey' && hand) {
    gear = new THREE.Group(); const wood = std(0xb98a52, { r: 0.6 });
    gear.add(mesh(new THREE.BoxGeometry(0.035, 1.35, 0.025), wood, 0, -0.5, 0), mesh(new THREE.BoxGeometry(0.05, 0.08, goalie ? 0.55 : 0.34), std(0x15171c), 0, -1.17, goalie ? 0.2 : 0.14));
    gear.position.set(0, b.handR ? -0.04 : -0.27, 0.02); gear.rotation.x = -0.62; hand.add(gear);
    if (goalie) for (const s of [b.shinL, b.shinR]) s?.add(mesh(new THREE.BoxGeometry(0.22, 0.56, 0.09), std(0xf1efe8, { r: 0.7 }), 0, -0.2, 0.09));
  }
  return { rig, anim: new Animator(rig, { gait: 0.4 + (i % 5) * 0.12, seed: 31 * k + i * 7 + 3 }), gear, hand, goalie, name, num: numb, vel: new THREE.Vector3(), yaw: k ? -Math.PI / 2 : Math.PI / 2, placed: false, phase: i * 1.7 + k };
}
// a bat in the hands of whoever is at the plate
function makeBat() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.018, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xc79a62, roughness: 0.5 }));
  m.geometry.translate(0, 0.4, 0); m.castShadow = true; return m;
}

// ---------------------------------------------------------------- one match, built
export function buildMatch(G, M, frame, teams, squadNames) {
  const g = new THREE.Group(); g.name = 'attend:' + M.sport; g.position.set(frame.cx, frame.y, frame.cz); g.rotation.y = frame.rot || 0; G.scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: surface(M.sport, teams), roughness: M.sport === 'hockey' ? 0.14 : M.sport === 'basketball' ? 0.3 : 0.95, metalness: M.sport === 'hockey' ? 0.1 : 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  props(M.sport, teams, g);
  const n = SIDE[M.sport], list = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const A = athlete(M.sport, teams[k], k, i, squadNames[k][i % squadNames[k].length], M.key); g.add(A.rig.mesh); list.push(A); }
  // an official in the stripes
  const rl = randomLook('ref:' + M.key, { fem: false }); rl[1] = rl[2] = 0xf4f4f0; rl[11] = 6; rl[20] = 0x121419; rl[22] = 0; rl[29] = 0;
  const rr = human(rl, { detail: 0, real: true, kit: { kit: { key: 'official', base: '#f4f4f0', second: '#121419', trim: '#121419', shorts: '#121419', socks: '#121419' }, name: '', num: '', ref: true } });
  g.add(rr.mesh);
  const ref = { rig: rr, anim: new Animator(rr, { gait: 0.5, seed: 11 }), vel: new THREE.Vector3(), yaw: 0, placed: false };
  const bm = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  let ball;
  if (M.sport === 'football') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), bm); ball.scale.set(1.65, 1, 1); bm.color.set(0x7a3f1d); const lace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.03), new THREE.MeshStandardMaterial({ color: 0xf4f2ea })); lace.position.y = 0.14; ball.add(lace); }
  else if (M.sport === 'basketball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 14), bm); bm.color.set(0xd9661c); for (const ry of [0, Math.PI / 2]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.005, 4, 32), new THREE.MeshBasicMaterial({ color: 0x20130a })); s.rotation.y = ry; ball.add(s); } }
  else if (M.sport === 'baseball') { ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), bm); bm.color.set(0xf6f4ec); bm.emissive.set(0x333028); }
  else { ball = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), bm); bm.color.set(0x101114); }
  ball.castShadow = true; g.add(ball);
  const bat = M.sport === 'baseball' ? makeBat() : null; if (bat) g.add(bat);

  const P = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const look = new THREE.Vector3();
  const lim = M.sport === 'hockey' ? 6.2 : M.sport === 'baseball' ? 5.0 : 5.6;
  // where a ball end is: a fixed point, or in the hands (or on the stick) of a player
  const end = (e, out, t) => {
    if (e?.p === undefined) return out.set(e?.[0] ?? 0, Math.max(0.07, e?.[1] ?? 0.15), e?.[2] ?? 0);
    const A = list[e.p], p = A.rig.mesh.position, fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
    const ahead = M.sport === 'hockey' ? 0.85 : 0.34;
    const y = M.sport === 'hockey' ? 0.04 : M.sport === 'football' ? 1.05 : 1.1;
    return out.set(p.x + fx * ahead, y, p.z + fz * ahead);
  };
  const turn = (a, want, k) => a + Math.atan2(Math.sin(want - a), Math.cos(want - a)) * Math.min(1, k);
  function move(A, tx, tz, dt, t) {
    const p = A.rig.mesh.position;
    if (!A.placed) { p.set(tx, 0, tz); A.placed = true; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = d < 0.06 ? 0 : Math.min(lim, d * 2.6 + 0.4);
    const step = Math.min(d, sp * dt);
    if (step > 0) { p.x += dx / d * step; p.z += dz / d * step; }
    A.vel.set(sp && d ? dx / d * sp : 0, 0, sp && d ? dz / d * sp : 0);
    return d;
  }
  const api = {
    group: g, list, ball,
    // world position of a point of the field
    world(x, y, z, out = new THREE.Vector3()) { return g.localToWorld(out.set(x, y, z)); },
    update(dt, t, seg, u) {
      for (let i = 0; i < list.length; i++) {
        const A = list[i], q = seg.pos?.[i]; if (q) move(A, q[0], q[1], dt, t);
        const sp = Math.hypot(A.vel.x, A.vel.z);
        const want = seg.swingAt === i || seg.swing === i ? Math.PI * 0.08 : sp > 0.7 ? Math.atan2(A.vel.x, A.vel.z) : Math.atan2(ball.position.x - A.rig.mesh.position.x, ball.position.z - A.rig.mesh.position.z);
        A.yaw = turn(A.yaw, want, dt * 9); A.rig.mesh.rotation.y = A.yaw; A.rig.mesh.updateMatrixWorld();
        const skate = M.sport === 'hockey';
        A.anim.ik = false;
        A.anim.update(dt, { vel: skate ? from.set(0, 0, 0) : A.vel, grounded: true, ground: () => 0 });
        const b = A.rig.bones;
        if (skate && b.thighL) {   // the skating crouch: knees bent, one leg driving out then the other
          const s = Math.min(1, sp / 3), w = Math.sin(t * 5.2 + A.phase) * s, crouch = A.goalie ? 0.75 : 0.45;
          b.thighL.rotation.set(-crouch - Math.max(0, w) * 0.1, 0, 0.08 + Math.max(0, w) * 0.42); b.thighR.rotation.set(-crouch - Math.max(0, -w) * 0.1, 0, -0.08 - Math.max(0, -w) * 0.42);
          b.shinL.rotation.x = crouch * 1.7 - Math.max(0, w) * 0.4; b.shinR.rotation.x = crouch * 1.7 - Math.max(0, -w) * 0.4;
          if (b.footL) b.footL.rotation.x = -crouch * 0.7; if (b.footR) b.footR.rotation.x = -crouch * 0.7;
          if (b.hips) b.hips.position.y = (A.rig.dims?.hipY ?? 0.92) * (1 - crouch * 0.17);
          if (b.spine) b.spine.rotation.x = 0.35;
          if (b.upperArmR) { b.upperArmR.rotation.set(-0.55, 0, -0.18); b.foreArmR.rotation.set(-0.5, 0, 0); }
          if (b.upperArmL) { b.upperArmL.rotation.set(-0.75, 0, -0.12); b.foreArmL.rotation.set(-0.7, 0, 0); }
        }
        if (seg.shoot === i && b.upperArmR) { const k = Math.min(1, u * 3); for (const s of ['L', 'R']) { b['upperArm' + s].rotation.x = -2.5 * (M.sport === 'basketball' ? k : 0.3); b['foreArm' + s].rotation.x = -0.4; } }
        if (seg.cheer === Math.floor(i / n) && seg.cheer !== undefined && sp < 0.7 && b.upperArmR && (i % 2 || seg.cue === 'final')) { const w = Math.sin(t * 7 + i) * 0.25; b.upperArmL.rotation.set(-2.7 + w, 0, 0.25); b.upperArmR.rotation.set(-2.7 - w, 0, -0.25); b.foreArmL.rotation.x = b.foreArmR.rotation.x = -0.3; }
      }
      // the official keeps pace a few yards off the play
      move(ref, Math.max(-12, Math.min(12, ball.position.x - 1.5)), Math.max(-7.6, Math.min(7.6, ball.position.z > 0 ? ball.position.z - 4 : ball.position.z + 4)), dt, t);
      const rs = Math.hypot(ref.vel.x, ref.vel.z);
      ref.yaw = turn(ref.yaw, rs > 0.7 ? Math.atan2(ref.vel.x, ref.vel.z) : Math.atan2(ball.position.x - rr.mesh.position.x, ball.position.z - rr.mesh.position.z), dt * 6); rr.mesh.rotation.y = ref.yaw; rr.mesh.updateMatrixWorld();
      ref.anim.ik = false; ref.anim.update(dt, { vel: ref.vel, grounded: true, ground: () => 0 });
      // the ball
      end(seg.a, from, t); end(seg.b, to, t);
      P.lerpVectors(from, to, u); P.y += (seg.h || 0) * 4 * u * (1 - u);
      const carrier = seg.a?.p !== undefined && seg.a.p === seg.b?.p ? list[seg.a.p] : null;
      if (carrier && M.sport === 'basketball' && seg.dribble) P.y = 0.14 + Math.abs(Math.sin(t * 7.5)) * 0.85;
      ball.position.copy(P);
      if (M.sport !== 'hockey') { ball.rotation.x += dt * 6 * (seg.h ? 1 : 0.2); ball.rotation.z = M.sport === 'football' && seg.h ? 0.25 : 0; }
      if (M.sport === 'football') ball.rotation.set(0, 0, seg.h ? (0.5 - u) * 0.9 : 0);
      if (bat) {
        const bi = seg.swingAt ?? seg.swing, A = bi !== undefined ? list[bi] : null;
        bat.visible = !!A;
        if (A) {
          const p = A.rig.mesh.position, sw = seg.swing !== undefined ? Math.min(1, u * 4) : seg.swingAt !== undefined && u > 0.8 ? (u - 0.8) * 3 : 0;
          bat.position.set(p.x + Math.sin(A.yaw) * 0.3, 1.1, p.z + Math.cos(A.yaw) * 0.3);
          bat.rotation.set(0, -sw * 3.4, 0.5 + sw * 1.07, 'YXZ');
          const b = A.rig.bones; for (const s of ['L', 'R']) if (b['upperArm' + s]) { b['upperArm' + s].rotation.set(-1.15, 0, s === 'L' ? -0.25 : 0.25); b['foreArm' + s].rotation.x = -0.9; }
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
export function buildSpectators(G, seats, teams, key) {
  const g = new THREE.Group(); g.name = 'attend:crowd'; G.scene.add(g); const rigs = [];
  seats.forEach((s, i) => {
    const look = randomLook(key + ':fan:' + i, { fem: i % 2 === 1 });
    if (i % 3 === 0) look[1] = num(teams[(i / 3) % 5 < 3 ? 0 : 1].cols[0]);
    const rig = buildCharacter(look, { detail: s.near ? 0 : 1 });
    rig.mesh.position.set(s.x, s.y, s.z); rig.mesh.rotation.y = s.yaw + ((i * 37) % 10 - 5) * 0.03;
    const b = rig.bones || {};
    if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - 0.42;
    if (b.thighL) b.thighL.rotation.x = -1.45; if (b.thighR) b.thighR.rotation.x = -1.45;
    if (b.shinL) b.shinL.rotation.x = 1.42; if (b.shinR) b.shinR.rotation.x = 1.42;
    if (b.foreArmL) b.foreArmL.rotation.x = -0.8; if (b.foreArmR) b.foreArmR.rotation.x = -0.8;
    g.add(rig.mesh); rigs.push({ rig, phase: i * 2.1 });
  });
  let until = 0, was = false;
  return {
    cheer(sec) { until = Math.max(until, performance.now() / 1000 + sec); },
    update(t) {
      const on = t < until; if (!on && !was) return; was = on;
      for (const { rig, phase } of rigs) {
        const b = rig.bones; if (!b?.upperArmL) continue;
        const up = on && Math.sin(phase * 3.3) > -0.3, w = Math.sin(t * 9 + phase) * 0.22;
        b.upperArmL.rotation.x = up ? -2.5 + w : 0; b.upperArmR.rotation.x = up ? -2.5 - w : 0;
        b.foreArmL.rotation.x = b.foreArmR.rotation.x = up ? -0.45 : -0.8;
      }
    },
    dispose() { dropGroup(G, g); },
  };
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
