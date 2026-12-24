// The state car: a procedural sedan with an arcade drift model (velocity lags the heading when the tyres let go),
// four-wheel ground sampling for pitch and roll, collisions against the city, props and people stepping aside.
// Also the traffic that circles the ring road and the avenue.
import * as THREE from 'three';
import { inWater } from './world/city.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, wrapAngle, lerp, bus, rng } from './util.js';
import { flagTexture } from './world/furniture.js';
import { LIMO, limoParts, limoOutside, limoCabin, paintRadio } from './limo.js';

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _r2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const L = 3.0, TRACK = 1.62, R_WHEEL = 0.36;

// ------------------------------------------------------------------ the shape of a sedan
function arch(pts, cx, r, from, to, n = 9) { for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n; pts.push([cx + Math.cos(a) * r, 0.36 + Math.sin(a) * r]); } }
function sideBody() {
  const p = [[-2.62, 0.34], [-2.02, 0.34]];
  arch(p, -1.5, 0.46, Math.PI, 0); p.push([-0.98, 0.34], [0.98, 0.34]); arch(p, 1.5, 0.46, Math.PI, 0);
  p.push([2.02, 0.34], [2.58, 0.36], [2.66, 0.56], [2.6, 0.76], [2.3, 0.86], [1.0, 0.99], [-1.55, 1.01], [-2.45, 0.97], [-2.66, 0.78]);
  return p;
}
function extrude(pts, width, bevel = 0.05) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);   // length along +z (forward), width along x
  return g.index ? g.toNonIndexed() : g;
}
function colorize(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.index) return g.toNonIndexed(); return g; }
function box(w, h, d, x, y, z, hex) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); return colorize(g, hex); }
function strip(g) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; }

// coachwork is never a box: the sides lean in above the belt line (tumblehome), the shoulders roll, the sills tuck
// under, and the corners round off in plan. Every part goes through the same shaping so pillars meet the glass.
function sculpt(g) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), az = Math.min(1, Math.abs(z) / 2.66);
    let k = 1 - 0.075 * Math.pow(az, 4);
    if (y > 0.98) k *= 1 - 0.2 * Math.min(1, (y - 0.98) / 0.47);
    else if (y > 0.74) k *= 1 - 0.03 * (y - 0.74) / 0.24;
    if (y < 0.52) k *= 1 - 0.05 * Math.min(1, (0.52 - y) / 0.2);
    // the bonnet and the boot fall away a little toward the ends
    const dy = y > 0.8 ? -0.05 * Math.pow(Math.max(0, az - 0.55) / 0.45, 2) : 0;
    P.setXYZ(i, x * k, y + dy, z);
  }
  return toCreasedNormals(g, 0.6);
}
// a tyre with a rounded sidewall, a dished steel wheel and a chrome hubcap; axis along x
function wheelGeo(lite) {
  const seg = lite ? 14 : 24, r = R_WHEEL, w = 0.27;
  const prof = [[0.2, -w / 2], [r - 0.05, -w / 2], [r - 0.01, -w / 2 + 0.03], [r, -w / 2 + 0.07], [r, w / 2 - 0.07], [r - 0.01, w / 2 - 0.03], [r - 0.05, w / 2], [0.2, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  const tyre = new THREE.LatheGeometry(prof, seg); tyre.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.205, 0.205, w - 0.03, seg); rim.rotateZ(Math.PI / 2);
  const cap = new THREE.SphereGeometry(0.13, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.35, 1);
  const capL = cap.clone().rotateZ(Math.PI / 2).translate(-(w / 2 - 0.02), 0, 0), capR = cap.clone().rotateZ(-Math.PI / 2).translate(w / 2 - 0.02, 0, 0);
  return strip(mergeGeometries([colorize(tyre.toNonIndexed(), 0x161616), colorize(rim.toNonIndexed(), 0x8e939a), colorize(capL.toNonIndexed(), 0xc4c9d0), colorize(capR.toNonIndexed(), 0xc4c9d0)].map(strip)));
}

// body (paint + chrome + lamps as vertex colours), glass, and lamp glow; wheels apart so they can turn
export function carParts(paint = 0x101318, { lite = false } = {}) {
  const parts = [];
  parts.push(colorize(extrude(sideBody(), 1.9, 0.07), paint));
  const roof = extrude([[0.98, 0.98], [0.22, 1.40], [-0.98, 1.43], [-1.62, 1.0]], 1.84, 0.06);   // as wide as the body at the belt, so the glasshouse grows out of it
  const glass = colorize(roof, 0x0b0f14);
  const cap = extrude([[0.12, 1.405], [-0.92, 1.435], [-0.95, 1.47], [0.1, 1.445]], 1.7, 0.03);
  parts.push(colorize(cap, paint));
  // chrome: bumpers, grille, sills, the belt line
  for (const z of [2.66, -2.66]) parts.push(box(1.86, 0.13, 0.12, 0, 0.42, z, 0x9aa0a8));
  parts.push(box(1.0, 0.3, 0.06, 0, 0.6, 2.66, 0x6d727a));
  for (const x of [-0.955, 0.955]) { parts.push(box(0.03, 0.05, 4.2, x, 0.98, -0.25, 0x8a9098)); parts.push(box(0.04, 0.06, 2.0, x, 0.37, 0, 0x6d727a)); }
  // mirrors
  for (const x of [-1.02, 1.02]) parts.push(box(0.16, 0.1, 0.2, x, 1.08, 0.95, paint));
  // the glasshouse's frame: A pillars along the windscreen, B pillars between the doors, broad C pillars, and a drip rail
  for (const sx of [-1, 1]) {
    const pill = (z0, y0, z1, y1, t) => { const L2 = Math.hypot(z1 - z0, y1 - y0), g = new THREE.BoxGeometry(0.05, L2, t).toNonIndexed(); g.rotateX(Math.atan2(z1 - z0, y1 - y0));
      let ny = -(z1 - z0) / L2, nz = (y1 - y0) / L2; if (ny > 0) { ny = -ny; nz = -nz; }   // set in from the roof line by half its breadth
      g.translate(sx * 0.925, (y0 + y1) / 2 + ny * t / 2, (z0 + z1) / 2 + nz * t / 2); parts.push(colorize(g, paint)); };
    pill(0.96, 0.99, 0.24, 1.41, 0.07); pill(-0.32, 1.0, -0.3, 1.42, 0.09); pill(-1.0, 1.42, -1.58, 1.0, 0.07);
    parts.push(box(0.04, 0.03, 2.5, sx * 0.93, 1.43, -0.38, 0x8a9098));
    // door shut lines and handles
    for (const z of [0.97, -0.31, -1.18]) parts.push(box(0.012, 0.58, 0.012, sx * 0.958, 0.67, z, 0x050607));
    for (const z of [0.62, -0.62]) parts.push(box(0.025, 0.03, 0.16, sx * 0.962, 0.9, z, 0xb8bec6));
  }
  const body = sculpt(strip(mergeGeometries(parts.map(strip))));
  // lamps: emissive, so they bloom at night
  const lamps = strip(mergeGeometries([box(0.4, 0.12, 0.05, -0.62, 0.66, 2.66, 0xffffff), box(0.4, 0.12, 0.05, 0.62, 0.66, 2.66, 0xffffff), box(0.36, 0.12, 0.05, -0.66, 0.78, -2.68, 0xff2a1a), box(0.36, 0.12, 0.05, 0.66, 0.78, -2.68, 0xff2a1a)].map(strip)));
  return { body, glass: sculpt(strip(glass)), lamps: sculpt(lamps), wheel: wheelGeo(lite) };
}

// the driver's view: everything the car is from inside, left-hand drive (the driver sits at +x, the car faces +z)
function cabin() {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, side: THREE.DoubleSide, ...o });
  const leather = M(0x3a2a20), dash = M(0x1c1a18, { roughness: 0.5 }), wood = M(0x5a3620, { roughness: 0.35 }), liner = M(0xb8ae98, { roughness: 0.95 }), chrome = M(0xb8bec6, { metalness: 0.9, roughness: 0.25 }), paint = M(0x0c0e12, { metalness: 0.6, roughness: 0.3 }), face = M(0xe8e0cc, { emissive: 0xffe2a8, emissiveIntensity: 0.35 }), red = M(0xb02a1a);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // dashboard, its wooden fascia, the glovebox, the floor and the tunnel
  add(B(1.78, 0.24, 0.42), dash, 0, 0.86, 0.92); add(B(1.74, 0.12, 0.03), wood, 0, 0.86, 0.705); add(B(1.8, 0.05, 0.5), dash, 0, 0.99, 0.94, -0.12);
  add(B(1.76, 0.04, 2.6), M(0x24201c), 0, 0.3, -0.3); add(B(0.3, 0.16, 1.6), M(0x24201c), 0, 0.38, -0.1);
  // the inside of the doors, the sills under the windows, the roof lining
  for (const x of [-0.9, 0.9]) { add(B(0.05, 0.56, 2.5), leather, x, 0.66, -0.3); add(B(0.08, 0.04, 2.5), wood, x * 0.98, 0.95, -0.3); add(B(0.04, 0.05, 0.22), chrome, x * 0.95, 0.78, 0.25); }
  add(B(1.72, 0.03, 2.3), liner, 0, 1.385, -0.35); add(B(0.12, 0.06, 0.1), liner, 0.38, 1.35, 0.62);
  // pillars: A (leaning back from the windscreen), B, C
  for (const x of [-0.86, 0.86]) { add(B(0.07, 0.55, 0.08), paint, x, 1.18, 0.62, -0.95); add(B(0.08, 0.44, 0.14), paint, x * 1.02, 1.18, -0.42); add(B(0.08, 0.44, 0.3), paint, x, 1.18, -1.42, 0.5); }
  add(B(1.7, 0.06, 0.08), paint, 0, 1.39, 0.24);   // the header rail above the windscreen
  // the mirror
  add(B(0.26, 0.07, 0.03), M(0x111111), 0, 1.31, 0.5); add(B(0.24, 0.055, 0.005), M(0x9fb2c4, { metalness: 1, roughness: 0.05 }), 0, 1.31, 0.484);
  // the steering wheel on its column, in front of the driver
  const col = add(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 10), dash, 0.4, 0.86, 0.72, Math.PI / 2 - 0.5);
  const wheel = new THREE.Group(); wheel.position.set(0.4, 0.98, 0.54); wheel.rotation.x = -0.5 + Math.PI; g.add(wheel);
  { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 36), M(0x2a1a10, { roughness: 0.4 })); wheel.add(rim);
    for (const a of [0, 2.1, -2.1]) { const sp = new THREE.Mesh(B(0.17, 0.018, 0.01), chrome); sp.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0); sp.rotation.z = a; wheel.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), chrome); hub.rotation.x = Math.PI / 2; wheel.add(hub); }
  // two dials behind the wheel: speed and revolutions, lit at night
  const dial = (x) => { const f = add(new THREE.CircleGeometry(0.075, 28), face, x, 0.93, 0.69, 0, Math.PI); add(new THREE.TorusGeometry(0.078, 0.008, 6, 28), chrome, x, 0.93, 0.688, 0, Math.PI); const n = new THREE.Group(); n.position.set(x, 0.93, 0.684); const nd = new THREE.Mesh(B(0.006, 0.065, 0.003), red); nd.position.y = 0.03; n.add(nd); n.rotation.y = Math.PI; g.add(n); return n; };
  const needle = dial(0.31), rev = dial(0.49); void col;
  // the radio and its dial in the middle
  add(B(0.3, 0.09, 0.02), chrome, 0, 0.84, 0.692); add(B(0.26, 0.05, 0.005), face, 0, 0.845, 0.68);
  // seats: two fronts and the bench behind
  for (const x of [-0.4, 0.4]) { add(B(0.56, 0.12, 0.55), leather, x, 0.52, -0.2); add(B(0.56, 0.62, 0.12), leather, x, 0.86, -0.52, -0.12); add(B(0.3, 0.16, 0.1), leather, x, 1.22, -0.58, -0.12); }
  add(B(1.6, 0.14, 0.6), leather, 0, 0.55, -1.15); add(B(1.6, 0.6, 0.12), leather, 0, 0.88, -1.5, -0.15);
  return { g, wheel, needle, rev };
}

const mats = {};
function carMats() {
  if (mats.body) return mats;
  mats.body = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06 });   // lacquer over the colour
  mats.glass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.04 });
  mats.lamps = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 });
  mats.wheel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.6 });
  return mats;
}

// a parked or passing car as one mesh
export function carMesh(paint) {
  const P = carParts(paint, { lite: true }), M = carMats();
  const ws = [[-0.8, 1.5], [0.8, 1.5], [-0.8, -1.5], [0.8, -1.5]].map(([x, z]) => { const g = P.wheel.clone(); g.translate(x, R_WHEEL, z); return g; });
  const g = mergeGeometries([P.body, P.glass, P.lamps, ...ws]);
  const m = new THREE.Mesh(g, M.body); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// the same car seen from down the street: its outline, glass and wheels in about two hundred triangles,
// for the parked cars past the near ring (world/kit.js STREAM draws them)
export function carFar(paint) {
  const flat = (pts, w, hex) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return colorize(strip(g.toNonIndexed()), hex); };
  const parts = [
    flat([[-2.62, 0.3], [2.58, 0.3], [2.66, 0.62], [2.3, 0.86], [1.0, 0.99], [-1.55, 1.01], [-2.45, 0.97], [-2.66, 0.72]], 1.86, paint),
    flat([[0.98, 0.98], [0.22, 1.4], [-0.98, 1.43], [-1.62, 1.0]], 1.66, 0x0b0f14),
  ];
  for (const [x, z] of [[-0.8, 1.5], [0.8, 1.5], [-0.8, -1.5], [0.8, -1.5]]) { const g = new THREE.CylinderGeometry(R_WHEEL, R_WHEEL, 0.27, 8).toNonIndexed(); g.rotateZ(Math.PI / 2); g.translate(x, R_WHEEL, z); parts.push(colorize(strip(g), 0x161616)); }
  return mergeGeometries(parts);
}

// ------------------------------------------------------------------ the state car you drive
export class Car {
  constructor({ scene, phys, props, nationFlag, spawn }) {
    this.phys = phys; this.props = props;
    const P = { ...limoParts(0x0b0d11), wheel: wheelGeo(false) }, M = carMats();
    this.root = new THREE.Group(); scene.add(this.root);
    this.bodyG = new THREE.Group(); this.root.add(this.bodyG);
    // from the driver's seat the coachwork behind the windscreen is cut away (the cabin stands in for it from inside)
    this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    this.bodyMat = M.body.clone(); this.bodyMat.clippingPlanes = [this.clip]; this.glassMat = M.glass.clone(); this.glassMat.clippingPlanes = [this.clip];
    const body = new THREE.Mesh(P.body, this.bodyMat); body.castShadow = true; body.receiveShadow = true;
    const glass = new THREE.Mesh(P.glass, this.glassMat);
    this.lampMat = M.lamps.clone(); this.lampMat.clippingPlanes = [this.clip]; const lamps = new THREE.Mesh(P.lamps, this.lampMat);
    this.bodyG.add(body, glass, lamps);
    this.outside = limoOutside(0x0b0d11); this.bodyG.add(this.outside.g);
    this.rw = LIMO.rw; this.eye = new THREE.Vector3(...LIMO.eye);
    this.lights = 'auto'; this.wipers = 0; this.wipeT = 0; this.wetGlass = 0; this.radioOn = false;
    // fender flags in the nation's colours
    const ft = flagTexture(nationFlag), fm = new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 0.8 });
    this.flags = [];
    for (const x of [-0.84, 0.84]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0xc0c6ce, metalness: 0.9, roughness: 0.2 })); pole.position.set(x, 1.27, 2.66); this.bodyG.add(pole);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.17), fm); f.position.set(x, 1.38, 2.51); f.rotation.y = Math.PI / 2; this.bodyG.add(f); this.flags.push(f);
    }
    this.cabin = limoCabin(); this.cabin.g.visible = false; this.bodyG.add(this.cabin.g); this.radioState = null;   // the inside: dashboard, wheel, gauges, seats, lining (seen from the driver's seat)
    this.wheels = [[LIMO.wheelX, LIMO.wheelZ], [-LIMO.wheelX, LIMO.wheelZ], [LIMO.wheelX, -LIMO.wheelZ], [-LIMO.wheelX, -LIMO.wheelZ]].map(([x, z]) => { const m = new THREE.Mesh(P.wheel, M.wheel); m.scale.setScalar(LIMO.rw / R_WHEEL); m.castShadow = true; const g = new THREE.Group(); g.position.set(x, R_WHEEL, z); g.add(m); this.root.add(g); return { g, m, x, z, front: z > 0, comp: 0 }; });
    this.head = new THREE.SpotLight(0xfff1d8, 0, 60, 0.55, 0.5, 1.4); this.head.position.set(0, 0.86, 3.15); this.head.target.position.set(0, -0.6, 15);
    // the headlamp lives in the scene, not in the car: when the car is out of sight indoors the scene keeps the same lights, so nothing recompiles
    scene.add(this.head, this.head.target); this._hl = [new THREE.Vector3(0, 0.86, 3.15), new THREE.Vector3(0, -0.6, 15)];
    // state
    this.body = { pos: this.root.position };
    this.yaw = 0; this.vel = new THREE.Vector3(); this.vF = 0; this.vR = 0; this.omega = 0; this.steer = 0; this.vy = 0;
    this.pitch = 0; this.roll = 0; this.spin = 0; this.driving = false; this.throttle = 0; this.rpm = 0.15; this.gear = 1;
    this.air = 0; this.safe = new THREE.Vector3(); this.safeYaw = 0; this.sunk = 0; this.honkT = 0; this.wet = 0;
    this.place(spawn.x, spawn.y ?? 0.2, spawn.z, spawn.yaw ?? 0);
  }
  get speed() { return this.vF; }
  place(x, y, z, yaw) {
    this.root.position.set(x, y, z); this.yaw = yaw; this.vel.set(0, 0, 0); this.vF = this.vR = this.omega = this.vy = 0;
    const gy = this.phys.groundAt(x, z, y + 1.5, 0.3); if (gy > -1e8) this.root.position.y = gy;
    this.safe.copy(this.root.position); this.safeYaw = yaw; this.root.rotation.set(0, yaw, 0);
  }
  seatTop() { return this.root.position.y + 0.7; }
  doorPoint(out = _v) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.root.position.x + c * 1.6 + s * 0.1, this.root.position.y, this.root.position.z - s * 1.6 + c * 0.1); }
  seatPoint(out = _v) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.root.position.x + c * 0.42 - s * 0.08, this.root.position.y + 0.22, this.root.position.z - s * 0.42 - c * 0.08); }

  // inp: {throttle 0..1, brake 0..1, steer -1..1, handbrake bool}
  update(dt, inp, env) {
    const p = this.root.position, wet = env.wet ?? 0;
    const sY = Math.sin(this.yaw), cY = Math.cos(this.yaw);
    _f.set(sY, 0, cY); _r.set(-cY, 0, sY);
    let vF = this.vel.dot(_f), vR = this.vel.dot(_r);
    // longitudinal: engine, brakes, reverse, drag
    const vmax = 41, grip = lerp(12, 6.5, wet);
    let acc = 0;
    if (inp.throttle > 0.02) {
      if (vF < -0.6) acc += 11 * inp.throttle; // braking out of reverse
      else acc += inp.throttle * 9.2 * Math.pow(clamp(1 - vF / vmax, 0, 1), 0.75) * (this.air > 0.1 ? 0.2 : 1);
    }
    if (inp.brake > 0.02) { if (vF > 0.6) acc -= 12.5 * inp.brake; else acc -= inp.brake * 6 * clamp(1 + vF / 9, 0, 1); }
    acc -= 0.0026 * vF * Math.abs(vF) + 0.18 * vF;
    if (inp.handbrake) acc -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, 3.5);
    if (!this.driving) acc -= Math.sign(vF) * Math.min(Math.abs(vF) / Math.max(dt, 1e-3), 5);
    vF += acc * dt;
    if (Math.abs(vF) < 0.05 && inp.throttle < 0.02 && inp.brake < 0.02) vF = 0;
    // steering: less lock at speed
    const lock = lerp(0.6, 0.11, clamp(Math.abs(vF) / 36, 0, 1));
    this.steer = damp(this.steer, inp.steer * lock, inp.steer ? 6 : 9, dt);
    let wTarget = vF * Math.tan(this.steer) / L;
    if (inp.handbrake && Math.abs(vF) > 4) wTarget += inp.steer * 0.9 * clamp(Math.abs(vF) / 14, 0, 1) * Math.sign(vF);
    this.omega = damp(this.omega, this.air > 0.1 ? this.omega : wTarget, this.air > 0.1 ? 0.5 : 8, dt);
    // lateral: tyres scrub sideways velocity, up to what they can bear (less on the handbrake and in the wet)
    const k = inp.handbrake ? 1.6 : grip, maxLat = (inp.handbrake ? 3.5 : lerp(10.5, 6.8, wet)) * dt;
    const want = vR * (1 - Math.exp(-k * dt));
    vR -= clamp(want, -maxLat, maxLat);
    this.slip = Math.abs(vR);
    this.yaw = wrapAngle(this.yaw + this.omega * dt);
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw);
    _f.set(s2, 0, c2); _r.set(-c2, 0, s2);
    this.vel.copy(_f).multiplyScalar(vF).addScaledVector(_r, vR);
    // move in steps, resolving against the city with three circles along the body
    const stepN = Math.max(1, Math.ceil(this.vel.length() * dt / 0.4));
    let hit = 0, nx = 0, nz = 0;
    for (let i = 0; i < stepN; i++) {
      p.x += this.vel.x * dt / stepN; p.z += this.vel.z * dt / stepN;
      for (const off of [2.05, 0.68, -0.68, -2.05]) {
        const q = { x: p.x + _f.x * off, y: p.y + 0.2, z: p.z + _f.z * off };
        const ox = q.x, oz = q.z;
        if (this.phys.resolve(q, 0.98, 1.3, 0.42)) { const dx = q.x - ox, dz = q.z - oz, d = Math.hypot(dx, dz); if (d > 1e-5) { p.x += dx; p.z += dz; nx += dx / d; nz += dz / d; hit++; } }
      }
    }
    if (hit) {
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const into = this.vel.x * nx + this.vel.z * nz;
      if (into < 0) {
        this.vel.x -= into * nx * 1.25; this.vel.z -= into * nz * 1.25;
        const imp = -into;
        if (imp > 2.5) { bus.emit('crash', imp); this.omega += (Math.random() - 0.5) * imp * 0.08; }
        this.vel.multiplyScalar(clamp(1 - imp * 0.025, 0.55, 1));
      }
    }
    // ground: four wheels sample the surface; the body takes the mean, pitch and roll
    const hs = [];
    for (const w of this.wheels) {
      const wx = p.x + _r.x * -w.x + _f.x * w.z, wz = p.z + _r.z * -w.x + _f.z * w.z;
      const gy = this.phys.groundAt(wx, wz, p.y + 0.9, 0);
      hs.push(gy > -1e8 ? gy : p.y - 3);
    }
    const mean = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
    if (p.y > mean + 0.06) { this.vy -= 22 * dt; p.y += this.vy * dt; if (p.y <= mean) { if (this.vy < -6) bus.emit('crash', -this.vy * 0.6); p.y = mean; this.vy = 0; } this.air = p.y - mean; }
    else { p.y = damp(p.y, mean, 20, dt); this.vy = 0; this.air = 0; }
    const pitchT = Math.atan2(((hs[2] + hs[3]) - (hs[0] + hs[1])) / 2, LIMO.wheelZ * 2) - acc * 0.0045;
    const rollT = Math.atan2(((hs[1] + hs[3]) - (hs[0] + hs[2])) / 2, TRACK) + vF * this.omega * 0.009;
    this.pitch = damp(this.pitch, clamp(pitchT, -0.5, 0.5), 9, dt); this.roll = damp(this.roll, clamp(rollT, -0.4, 0.4), 7, dt);
    this.root.rotation.set(0, this.yaw, 0);
    this.bodyG.rotation.set(this.pitch, 0, this.roll, 'YXZ');
    this.bodyG.position.y = Math.sin(performance.now() / 70) * Math.min(0.006, Math.abs(vF) * 0.0002);
    // wheels: spin with the road, fronts steer, each finds its own height
    this.spin += vF * dt / this.rw;
    this.inside(dt, env);
    this.wheels.forEach((w, i) => { w.g.rotation.set(0, w.front ? this.steer : 0, 0); w.m.rotation.x = this.spin; w.g.position.y = this.rw + clamp(hs[i] - p.y, -0.25, 0.25); });
    // water: the canal and the river take the car; a minute later it is back on the road
    if (p.y < -0.9 && inWater(p)) { this.sunk += dt; this.vel.multiplyScalar(Math.exp(-3 * dt)); if (this.sunk > 1.6) { bus.emit('sunk'); this.place(this.safe.x, this.safe.y, this.safe.z, this.safeYaw); this.sunk = 0; } }
    else { this.sunk = 0; if (!hit && this.air < 0.1 && Math.abs(this.vel.length()) > 3) { this.safe.copy(p); this.safeYaw = this.yaw; } }
    // things in the way
    this.props?.pushFrom(_v.set(p.x + _f.x * 2.1, p.y, p.z + _f.z * 2.1), this.vel, 1.05, 2.2);
    this.props?.pushFrom(_v.set(p.x, p.y, p.z), this.vel, 1.0, 2.2);
    if (env.people) this.people(env.people, dt);
    if (env.traffic) this.bumpTraffic(env.traffic);
    // the engine note and the lamps
    this.vF = this.vel.dot(_f);
    const gearSpeed = [0, 8, 15, 23, 31, 60];
    let g = 1; while (g < 5 && Math.abs(this.vF) > gearSpeed[g]) g++;
    this.gear = g;
    const lo = gearSpeed[g - 1], hi = gearSpeed[g];
    this.rpm = damp(this.rpm, clamp(0.18 + (Math.abs(this.vF) - lo) / (hi - lo) * 0.75 + inp.throttle * 0.1, 0.12, 1), 6, dt);
    this.throttle = inp.throttle;
    const night = env.night ?? 0;
    const lit = this.lights === 'on' || (this.lights === 'auto' && (night > 0.25 || (env.wet ?? 0) > 0.6));
    this.lamps = lit && (this.driving || this.lights === 'on');
    this.head.intensity = this.lamps ? Math.max(9, 26 * night) : 0;
    this.bodyG.updateWorldMatrix(true, false); this.head.position.copy(this._hl[0]).applyMatrix4(this.bodyG.matrixWorld); this.head.target.position.copy(this._hl[1]).applyMatrix4(this.bodyG.matrixWorld); this.head.target.updateMatrixWorld();
    this.lampMat.emissiveIntensity = (this.lamps ? 1.1 + night * 1.4 : 0.06) + (inp.brake > 0.1 && this.driving ? 1.6 : 0);
    for (const f of this.flags) f.rotation.z = Math.sin(performance.now() / 90 + f.position.x * 3) * Math.min(0.5, Math.abs(this.vF) * 0.02);
  }

  // the controls you can use at the wheel
  setLights(mode) { this.lights = mode; return mode; }
  cycleLights() { return this.setLights({ auto: 'on', on: 'off', off: 'auto' }[this.lights] || 'auto'); }
  cycleWipers() { this.wipers = (this.wipers + 1) % 3; return this.wipers; }
  setRadio(st) { this.radioState = st; const C = this.cabin; if (C?.radio) paintRadio(C.radio, !!st, st?.name || '', st?.f || 88); if (C?.radio?.tune) C.radio.tune.rotation.y = st ? (st.f - 88) * 0.3 : 0; }
  // inside: the dials, the tell-tales, the stalks, the wipers and the rain on the glass, your arms on the wheel
  inside(dt, env) {
    const C = this.cabin, inV = this.viewInside; if (!C) return;
    C.g.visible = !!inV;
    if (inV) { this.bodyG.updateWorldMatrix(true, false); _v.set(0, 0, 1).transformDirection(this.bodyG.matrixWorld); const pt = _r2.set(0, 0, LIMO.cowl).applyMatrix4(this.bodyG.matrixWorld); this.clip.setFromNormalAndCoplanarPoint(_v, pt); }
    else { this.clip.normal.set(0, 1, 0); this.clip.constant = 1e6; }
    // the wipers sweep at one of two speeds; in rain without them the windscreen gathers drops
    const rain = env.wet ?? 0;
    if (this.wipers) { this.wipeT += dt * (this.wipers === 2 ? 3.4 : 1.7); } else if (this.wipeT % (Math.PI * 2) > 0.02) { this.wipeT += dt * 2.2; if (this.wipeT % (Math.PI * 2) < dt * 2.3) this.wipeT = 0; }
    const ph = this.wipeT % (Math.PI * 2), ang = (1 - Math.cos(ph)) / 2 * 1.95;
    for (const w of this.outside.wipers) w.rotation.z = ang;
    if (this.wipers && ph < dt * 4) this.wetGlass *= 0.15;
    this.wetGlass = clamp(this.wetGlass + rain * dt * (this.driving ? 0.09 + Math.abs(this.vF) * 0.004 : 0.04) - (this.wipers ? dt * 0.4 : 0) - (rain < 0.05 ? dt * 0.02 : 0), 0, 1);
    if (!inV) return;
    C.dropsMat.opacity = this.wetGlass * 0.75;
    C.wheel.rotation.z = -this.steer * 2.6;
    const sp = Math.min(1, Math.abs(this.vF) * 3.6 / 200), a0 = Math.PI * 0.75, span = Math.PI * 1.5;
    C.needle.rotation.z = -(a0 + span * sp) + Math.PI / 2 + Math.PI; C.rev.rotation.z = -(a0 + span * Math.min(1, (this.rpm ?? 0.2) * 0.9)) + Math.PI / 2 + Math.PI;
    C.fuel.rotation.z = -(a0 + span * 0.78) + Math.PI * 1.5; C.temp.rotation.z = -(a0 + span * (this.driving ? 0.48 : 0.2)) + Math.PI * 1.5;
    const night = env.night ?? 0; for (const f of C.faces) f.emissiveIntensity = this.lamps ? 0.25 + night * 0.6 : 0.08;
    C.tLamp.emissiveIntensity = this.lamps ? 2.2 : 0; C.tWipe.emissiveIntensity = this.wipers ? 2.2 : 0; C.tHigh.emissiveIntensity = this.lamps && night > 0.6 ? 1.6 : 0;
    C.lampKnob.rotation.y = { off: -0.7, auto: 0, on: 0.7 }[this.lights] || 0;
    C.wipeStalk.rotation.x = [0, -0.25, -0.5][this.wipers];
    // arms from the gloves on the rim back to the shoulders
    C.g.updateMatrixWorld(true);
    C.hands.forEach((h, i) => { h.getWorldPosition(_v); C.g.worldToLocal(_v); const sh = _r2.set(i ? 0.68 : 0.16, 1.0, -0.3), m = C.sleeves[i];
      const d = _v.clone().sub(sh).normalize(), L = 0.3; m.position.copy(_v).addScaledVector(d, -L / 2 - 0.03); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(_up, d); });   // forearms, from the cuff back toward the elbow
  }

  // people step aside; the car slows for them
  people(list, dt) {
    const p = this.root.position, sp = this.vel.length();
    if (sp < 0.4) return;
    for (const n of list) {
      if (n.state === 'gone' || n.state === 'sit' || n.dist > 60) continue;
      const dx = n.pos.x - p.x, dz = n.pos.z - p.z; if (dx * dx + dz * dz > 49 || Math.abs(n.pos.y - p.y) > 1.6) continue;
      const fwd = dx * _f.x + dz * _f.z, side = dx * _r.x + dz * _r.z;
      if (fwd < -3.2 || fwd > 3.1 + sp * 0.5 || Math.abs(side) > 1.6) continue;
      const dir = side >= 0 ? 1 : -1, push = (1.6 - Math.abs(side)) * Math.min(8, 2 + sp) * dt;
      n.pos.x += _r.x * dir * push; n.pos.z += _r.z * dir * push;
      if (fwd < 3.2 && Math.abs(side) < 1.25) {
        this.vel.multiplyScalar(Math.exp(-6 * dt));
        if (n.anim && n.anim.stag < 0.2) { n.anim.stagger(_v.set(_r.x * dir, 0, _r.z * dir), 0.9); bus.emit('ped', n); }
      }
    }
  }
  bumpTraffic(list) {
    const p = this.root.position;
    for (const t of list) { if (!t.m.visible) continue;
      const dx = p.x - t.pos.x, dz = p.z - t.pos.z, d = Math.hypot(dx, dz), R = 3.0;
      if (d > R || d < 1e-3) continue;
      const k = (R - d) / d; p.x += dx * k * 0.7; p.z += dz * k * 0.7;
      const into = (this.vel.x * dx + this.vel.z * dz) / d;
      if (into < 0) { this.vel.x -= into * dx / d * 1.3; this.vel.z -= into * dz / d * 1.3; if (-into > 3) bus.emit('crash', -into); }
      t.wait = 3; t.honk = true;
    }
  }
}

// ------------------------------------------------------------------ traffic
// who drives, when, and how often they stop: [what, from hour, to hour, stops along the route (share of a lap), seconds at a stop]
const JOBS = [
  ['The bread van from the bakery, on its morning round', 5.5, 13, [0.12, 0.47, 0.81], 22],
  ['A clerk driving in to the Treasury', 7, 19, [0.3], 12],
  ['A taxi, plying for fares', 6, 24, [0.2, 0.55, 0.9], 15],
  ['The mail coach between the post offices', 7, 18, [0.05, 0.38, 0.7], 25],
  ['The grain lorry from the wharf to the mills', 6, 16, [0.25, 0.75], 30],
  ['A member\u2019s car, going to and from the Capitol', 7.5, 20.5, [0.6], 10],
  ['The doctor on her rounds', 8, 21, [0.15, 0.5, 0.85], 35],
  ['A builder\u2019s truck, mending the storm damage', 7, 17, [0.33, 0.66], 40],
];
export class Traffic {
  constructor(scene, paths, n = 7) {
    this.list = [];
    const r = rng(77), paints = [0x7a1f1f, 0x1f3a5f, 0x2d4a2d, 0x8c8a84, 0x2b2b2b, 0x6b5a3a, 0xd8d4cc, 0x3a2f4f];
    const routes = paths.map(pp => { const pts = pp.pts; const segs = []; let tot = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const l = a.distanceTo(b); segs.push({ a, b, l, s0: tot }); tot += l; } return { segs, tot }; });
    for (let i = 0; i < n; i++) {
      const rt = routes[i % routes.length]; if (!rt) break;
      const m = carMesh(paints[i % paints.length]); scene.add(m);
      // every car is going somewhere for someone, in their hours, and stops where its work is
      const J = JOBS[i % JOBS.length];
      this.list.push({ m, pos: m.position, rt, s: (i * 137.5 + r() * 40) % rt.tot, v: 9 + r() * 4, vmax: 10 + r() * 4, wait: 0, yaw: 0, job: J[0], hours: [J[1] + (r() - 0.5) * 0.6, J[2] + (r() - 0.5) * 0.6], stops: J[3].map((f) => (f + r() * 0.08) * rt.tot), stopFor: J[4], last: -1 });
    }
  }
  at(rt, s, out) { s = ((s % rt.tot) + rt.tot) % rt.tot; for (const g of rt.segs) if (s <= g.s0 + g.l) { const u = (s - g.s0) / g.l; out.lerpVectors(g.a, g.b, u); return Math.atan2(g.b.x - g.a.x, g.b.z - g.a.z); } return 0; }
  update(dt, block, minute = 720) {
    const h = ((minute % 1440) + 1440) % 1440 / 60;
    for (const t of this.list) {
      // outside its hours the car is home in a garage; it comes back on its round in the morning
      const on = h >= t.hours[0] && h < t.hours[1];
      if (!on) { if (t.m.visible) { t.m.visible = false; t.pos.y = -50; } continue; }
      if (!t.m.visible) { t.m.visible = true; t.pos.y = 0; }
      // a stop on its round: the bread delivered, a fare taken, a patient seen
      for (const sp of t.stops) { const ahead = sp - t.s; if (ahead > 0 && ahead < t.v * dt + 0.01 && t.wait <= 0) { t.wait = t.stopFor * (0.7 + Math.random() * 0.6); t.atStop = true; } }
      // keep a gap to the car ahead on the same route, and to whatever is in the road
      let gap = 1e9;
      for (const o of this.list) if (o !== t && o.rt === t.rt) { let d = o.s - t.s; if (d < 0) d += t.rt.tot; if (d < gap) gap = d; }
      for (const b of block) { const dx = b.x - t.pos.x, dz = b.z - t.pos.z, f = dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw), sd = Math.abs(dx * Math.cos(t.yaw) - dz * Math.sin(t.yaw)); if (f > 0 && f < 14 && sd < 2.2) gap = Math.min(gap, f + 2); }
      if (t.wait > 0) { t.wait -= dt; t.v = damp(t.v, 0, 6, dt); }
      else { const want = gap < 9 ? 0 : gap < 22 ? t.vmax * (gap - 9) / 13 : t.vmax; t.v = damp(t.v, want, want < t.v ? 4 : 1.2, dt); }
      if (t.honk) { t.honk = false; bus.emit('horn', t.pos); }
      t.s = (t.s + t.v * dt) % t.rt.tot;
      const yaw = this.at(t.rt, t.s, t.pos);
      // round the corners instead of snapping
      t.yaw = dampAngle(t.yaw, yaw, 4, dt);
      t.m.rotation.y = t.yaw;
      // a street closed for a parade: cars on that stretch are not seen (their round goes on)
      const c = this.closed;
      if (c) t.m.visible = !(t.pos.x > c.x0 && t.pos.x < c.x1 && t.pos.z > c.z0 && t.pos.z < c.z1);
    }
  }
}
