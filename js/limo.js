// The state car: an armoured limousine of the Republic's own coachworks. Long and tall, slab-sided, a high belt line
// and short, thick windows, an upright chrome grille between four round lamps, deep wheel arches over heavy wheels.
// The glasshouse grows out of the body (the sides lean in above the belt as one surface), so the roof is not a box
// set on a box. Inside: a walnut and leather cabin with gauges that read, a radio with a lit dial, switches and stalks
// that move when you use them, gloved hands on the wheel, a partition with a glass panel, and the rear bench behind it.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LIMO = { wheelZ: 1.72, wheelX: 0.83, rw: 0.41, len: 3.08, cowl: 1.17, eye: [0.42, 1.40, -0.08] };

function extrude(pts, width, bevel = 0.05, curve = 4) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);   // length along +z (forward), width along x
  return g.index ? g.toNonIndexed() : g;
}
function colorize(g, hex) { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function strip(g) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; }
function box(w, h, d, x, y, z, hex, rx = 0) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (rx) g.rotateX(rx); g.translate(x, y, z); return colorize(g, hex); }
function cyl(r, d, x, y, z, hex, seg = 18) { const g = new THREE.CylinderGeometry(r, r, d, seg).toNonIndexed(); g.rotateX(Math.PI / 2); g.translate(x, y, z); return colorize(g, hex); }
// a thin panel on one side of the car, following a profile drawn in (z, y)
function side(pts, sx, hex, t = 0.04, x = 0.995) { const g = extrude(pts, t, 0.008, 2); g.translate(sx * x, 0, 0); return colorize(g, hex); }
function arch(p, cx, r, cy = 0.41, n = 10) { for (let i = 0; i <= n; i++) { const a = Math.PI - Math.PI * i / n; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } }

// one shaping for every exterior part, so the pillars sit on the glass and the glass meets the body at the belt
const BELT = 1.17;
function shape(g) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), az = Math.min(1, Math.abs(z) / 3.1);
    let k = 1 - 0.07 * Math.pow(az, 6);                                           // corners round off in plan
    if (y < 0.52) k *= 1 - 0.05 * Math.min(1, (0.52 - y) / 0.18);                  // the sills tuck under
    if (y > 0.96) k *= 1 - 0.03 * Math.min(1, (y - 0.96) / (BELT - 0.96));        // the shoulder rolls
    if (y > BELT) k *= 1 - 0.16 * Math.min(1, (y - BELT) / 0.58);                  // the glasshouse leans in
    let dy = 0;
    if (z > 1.3 && y > 0.95) dy = 0.025 * (1 - x * x) * Math.min(1, (y - 0.95) / 0.15);   // a crown along the bonnet
    P.setXYZ(i, x * k, y + dy, z);
  }
  return toCreasedNormals(g, 0.55);
}

export function limoParts(paint = 0x0b0d11) {
  const CH = 0xb9bfc7, DK = 0x08090b, parts = [];
  // the body, one piece, nose to tail with the wheel arches cut in
  const p = [[-3.02, 0.44], [-2.25, 0.34]]; arch(p, -LIMO.wheelZ, 0.53); p.push([-1.19, 0.34], [1.19, 0.34]); arch(p, LIMO.wheelZ, 0.53);
  p.push([2.25, 0.34], [2.98, 0.40], [3.06, 0.52], [3.07, 0.80], [3.03, 0.98], [2.9, 1.05], [2.2, 1.11], [1.18, 1.15], [-2.02, BELT], [-2.4, 1.15], [-2.88, 1.10], [-3.05, 0.98], [-3.08, 0.70], [-3.05, 0.52]);
  parts.push(colorize(extrude(p, 2.0, 0.06), paint));
  // the roof skin over the glass, and the pillars: A along the windscreen, B between the doors, a broad C to the tail
  parts.push(colorize(extrude([[0.5, 1.665], [0.4, 1.712], [-1.52, 1.742], [-1.62, 1.70]], 2.012, 0.03), paint));
  for (const sx of [-1, 1]) {
    parts.push(side([[1.2, 1.15], [1.08, 1.15], [0.36, 1.69], [0.46, 1.70]], sx, paint));
    parts.push(side([[-0.12, BELT], [-0.26, BELT], [-0.27, 1.72], [-0.13, 1.72]], sx, paint));
    parts.push(side([[-1.3, BELT], [-1.3, 1.73], [-1.52, 1.745], [-2.08, BELT]], sx, paint));
    // chrome: the belt line, the drip rail, the window surround
    parts.push(box(0.03, 0.035, 3.26, sx * 1.0, BELT + 0.005, -0.42, CH));
    parts.push(box(0.03, 0.025, 1.98, sx * 0.995, 1.705, -0.56, CH));
    // door shut lines, armoured doors' heavy hinges and handles
    for (const z of [1.12, -0.19, -0.24, -1.32]) parts.push(box(0.012, 0.8, 0.012, sx * 1.006, 0.78, z, 0x020203));
    for (const z of [-0.02, -1.16]) parts.push(box(0.025, 0.035, 0.2, sx * 1.01, 1.0, z, CH));
    // the running board under the doors
    parts.push(box(0.12, 0.08, 2.34, sx * 0.98, 0.39, 0, DK));
    // a slim chrome strip along the flank
    parts.push(box(0.02, 0.025, 5.6, sx * 1.012, 0.66, 0, CH));
  }
  // nose: an upright grille of chrome bars, its frame, the crest; heavy bumpers front and back
  parts.push(box(1.08, 0.44, 0.04, 0, 0.77, 3.075, 0x050506));
  for (let i = 0; i <= 12; i++) parts.push(box(0.018, 0.42, 0.03, -0.51 + i * 0.085, 0.77, 3.095, CH));
  parts.push(box(1.14, 0.035, 0.05, 0, 1.0, 3.09, CH)); parts.push(box(1.14, 0.035, 0.05, 0, 0.545, 3.09, CH));
  for (const x of [-0.56, 0.56]) parts.push(box(0.035, 0.48, 0.05, x, 0.77, 3.09, CH));
  parts.push(cyl(0.045, 0.02, 0, 1.06, 3.07, 0xc9a24a, 20));
  parts.push(box(2.02, 0.17, 0.2, 0, 0.45, 3.06, 0x15171b)); parts.push(box(1.96, 0.04, 0.03, 0, 0.5, 3.165, CH));
  parts.push(box(2.02, 0.17, 0.2, 0, 0.47, -3.06, 0x15171b)); parts.push(box(1.96, 0.04, 0.03, 0, 0.52, -3.165, CH));
  // lamp bezels around the four round lamps
  for (const x of [-0.84, -0.66, 0.66, 0.84]) parts.push(colorize(new THREE.TorusGeometry(0.083, 0.014, 6, 20).toNonIndexed().translate(x, 0.85, 3.07), CH));
  // the boot lid's shut line and the plate
  parts.push(box(1.5, 0.012, 0.012, 0, 1.02, -3.05, 0x020203)); parts.push(box(0.5, 0.13, 0.02, 0, 0.72, -3.085, 0xe8e2d0));
  const body = shape(strip(mergeGeometries(parts.map(strip))));
  // the glass: one piece from the belt up, the same width as the body where they meet
  const glass = shape(strip(colorize(extrude([[1.2, 1.15], [0.42, 1.70], [-1.5, 1.73], [-2.06, BELT]], 2.0, 0.04), 0x0a0e13)));
  // the lamps: four round headlamps, amber turn lamps, fog lamps, tall red tail lamps
  const L = [];
  for (const x of [-0.84, -0.66, 0.66, 0.84]) L.push(cyl(0.072, 0.03, x, 0.85, 3.07, 0xffffff, 20));
  for (const x of [-0.78, 0.78]) { L.push(box(0.18, 0.06, 0.03, x, 0.64, 3.08, 0xffa020)); L.push(cyl(0.05, 0.03, x * 0.86, 0.45, 3.16, 0xfff2d0, 14)); }
  for (const x of [-0.84, 0.84]) { L.push(box(0.2, 0.3, 0.035, x, 0.86, -3.075, 0xff2412)); L.push(box(0.2, 0.06, 0.036, x, 0.66, -3.078, 0xffa020)); }
  const lamps = shape(strip(mergeGeometries(L.map(strip))));
  return { body, glass, lamps };
}

// mirrors and wipers live outside the body (they show from the driver's seat through the glass)
export function limoOutside(paint = 0x0b0d11) {
  const g = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: paint, metalness: 0.6, roughness: 0.3 }), ch = new THREE.MeshStandardMaterial({ color: 0xb9bfc7, metalness: 0.95, roughness: 0.2 }), blk = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.05), pm); arm.position.set(sx * 1.02, 1.2, 1.02); g.add(arm);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.13, 0.2, 2, 0.03), pm); head.position.set(sx * 1.12, 1.24, 1.0); g.add(head);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.11), new THREE.MeshStandardMaterial({ color: 0x9fb4c8, metalness: 1, roughness: 0.05 })); gl.position.set(sx * 1.12, 1.24, 0.898); gl.rotation.y = Math.PI; g.add(gl);
  }
  // the wipers: two arms that rest along the foot of the windscreen and sweep up across it
  const th = -Math.atan2(0.78, 0.55), wipers = [];
  for (const px of [-0.5, 0.22]) {
    const piv = new THREE.Group(); piv.position.set(px, 1.21, 1.18); piv.rotation.x = th; g.add(piv);
    const sw = new THREE.Group(); piv.add(sw); sw.position.z = 0.025;
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.016, 0.014), blk); a.position.x = 0.29; sw.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 0.02), blk); b.position.set(0.31, 0.012, 0.01); sw.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 10), ch); cap.rotation.x = Math.PI / 2; sw.add(cap);
    wipers.push(sw);
  }
  return { g, wipers };
}

// ------------------------------------------------------------------ inside
function dialTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#ece4cf'; x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#1a1712'; x.fillStyle = '#1a1712'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, N = kind === 'speed' ? 20 : kind === 'rev' ? 12 : 4;
  for (let i = 0; i <= N; i++) {
    const a = a0 + (a1 - a0) * i / N, big = kind === 'speed' ? i % 2 === 0 : true, r0 = big ? 92 : 102;
    x.lineWidth = big ? 5 : 3; x.beginPath(); x.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); x.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); x.stroke();
    if (kind === 'speed' && i % 2 === 0) { x.font = 'bold 22px Georgia, serif'; x.fillText(String(i * 10), 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72); }
    if (kind === 'rev' && i % 2 === 0) { x.font = 'bold 24px Georgia, serif'; x.fillText(String(i / 2), 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72); }
  }
  if (kind === 'rev') { x.strokeStyle = '#a3241c'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 108, a0 + (a1 - a0) * 0.83, a1); x.stroke(); }
  x.font = 'italic 17px Georgia, serif'; x.fillStyle = '#3a342a';
  x.fillText(kind === 'speed' ? 'km/h' : kind === 'rev' ? '\u00d71000 r/min' : kind === 'fuel' ? 'FUEL' : 'TEMP', 128, kind === 'speed' || kind === 'rev' ? 176 : 170);
  if (kind === 'fuel') { x.font = 'bold 24px Georgia'; x.fillStyle = '#1a1712'; x.fillText('E', 128 + Math.cos(a0) * 70, 128 + Math.sin(a0) * 70); x.fillText('F', 128 + Math.cos(a1) * 70, 128 + Math.sin(a1) * 70); }
  if (kind === 'temp') { x.font = 'bold 24px Georgia'; x.fillStyle = '#1a1712'; x.fillText('C', 128 + Math.cos(a0) * 70, 128 + Math.sin(a0) * 70); x.fillText('H', 128 + Math.cos(a1) * 70, 128 + Math.sin(a1) * 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function dropsTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const px = r() * 1024, py = r() * 512, rr = 1.2 + r() * r() * 5;
    const g = x.createRadialGradient(px - rr * 0.35, py - rr * 0.35, 0, px, py, rr);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.35, 'rgba(210,222,235,0.16)'); g.addColorStop(0.85, 'rgba(60,70,80,0.18)'); g.addColorStop(1, 'rgba(60,70,80,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rr, rr * (1 + r() * 0.5), 0, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 70; i++) { const px = r() * 1024, py = r() * 400; x.strokeStyle = 'rgba(220,230,240,0.16)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 6, py + 20 + r() * 40); x.stroke(); }
  return new THREE.CanvasTexture(c);
}

export function limoCabin() {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, side: THREE.DoubleSide, ...o });
  const leather = M(0x1e2533, { roughness: 0.62 }), dashM = M(0x141312, { roughness: 0.55 }), wood = M(0x5b3519, { roughness: 0.28, metalness: 0.05 }), liner = M(0xc9c0aa, { roughness: 0.95 }),
    chrome = M(0xc0c6ce, { metalness: 0.92, roughness: 0.2 }), carpet = M(0x161a22, { roughness: 1 }), gold = M(0xc9a24a, { metalness: 0.85, roughness: 0.3 }), black = M(0x0b0b0c, { roughness: 0.5 }),
    glove = M(0x121110, { roughness: 0.55 }), sleeve = M(0x1b2233, { roughness: 0.8 }), cuff = M(0xe8e4da, { roughness: 0.7 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), R = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  // floor, the tunnel and its walnut console, the gear selector, the secure handset in its cradle
  add(B(1.8, 0.04, 3.4), carpet, 0, 0.44, -0.45);
  add(R(0.3, 0.22, 1.05), dashM, 0, 0.56, 0.2); add(R(0.27, 0.03, 0.9, 0.012), wood, 0, 0.68, 0.16);
  add(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 8), chrome, 0, 0.75, 0.36); add(new THREE.SphereGeometry(0.026, 12, 10), black, 0, 0.815, 0.36);
  add(R(0.16, 0.035, 0.24, 0.012), black, 0, 0.71, -0.12); add(new THREE.CapsuleGeometry(0.022, 0.16, 4, 10), black, 0, 0.745, -0.12, Math.PI / 2);
  // the bulkhead behind the dash, so nothing of the engine bay shows below the windscreen
  add(B(1.86, 0.78, 0.03), dashM, 0, 0.82, 1.2);
  // the dashboard: a padded top, a walnut fascia across its face, a knee roll beneath
  add(R(1.82, 0.3, 0.42, 0.05), dashM, 0, 0.93, 0.99); add(R(1.82, 0.07, 0.5, 0.03), dashM, 0, 1.08, 1.0, -0.1);
  add(R(1.76, 0.085, 0.025, 0.01), wood, 0, 0.965, 0.773);
  add(R(1.74, 0.16, 0.2, 0.05), dashM, 0, 0.74, 0.9);
  // the instrument hood in front of the driver, four dials beneath it
  add(R(0.56, 0.035, 0.16, 0.015), dashM, 0.42, 1.2, 0.83, 0.18);
  add(R(0.58, 0.18, 0.03, 0.01), M(0x1a1410, { roughness: 0.5 }), 0.42, 1.1, 0.79);
  const dial = (x, y, r, kind) => {
    const tx = dialTexture(kind), face = M(0xffffff, { map: tx, emissive: 0xffe6b0, emissiveMap: tx, emissiveIntensity: 0.12, roughness: 0.5, side: THREE.FrontSide });
    add(new THREE.CircleGeometry(r, 32), face, x, y, 0.772, 0, Math.PI); add(new THREE.TorusGeometry(r + 0.004, 0.006, 6, 30), chrome, x, y, 0.771, 0, Math.PI);
    const n = new THREE.Group(); n.position.set(x, y, 0.766); g.add(n); const nd = new THREE.Mesh(B(0.005, r * 0.86, 0.002), M(0xc22a1a, { emissive: 0x801808, emissiveIntensity: 0.4 })); nd.position.y = r * 0.36; n.add(nd);
    add(new THREE.CircleGeometry(r * 0.12, 12), black, x, y, 0.765, 0, Math.PI); n.rotation.y = Math.PI; return { n, face };
  };
  const speed = dial(0.3, 1.11, 0.068, 'speed'), rev = dial(0.54, 1.11, 0.068, 'rev'), fuel = dial(0.42, 1.145, 0.026, 'fuel'), temp = dial(0.42, 1.075, 0.026, 'temp');
  // the tell-tales between the dials: lamps (green), wipers (amber), radio (white)
  const tell = (x, y, col) => { const m = add(new THREE.CircleGeometry(0.008, 10), M(0x222222, { emissive: col, emissiveIntensity: 0, side: THREE.FrontSide }), x, y, 0.77, 0, Math.PI); return m.material; };
  const tLamp = tell(0.39, 1.195, 0x40ff60), tWipe = tell(0.42, 1.195, 0xffb030), tHigh = tell(0.45, 1.195, 0x4080ff);
  // the centre stack: the radio with its lit dial and two knobs, the heater's knobs, a row of switches
  add(R(0.42, 0.36, 0.06, 0.02), dashM, 0, 0.86, 0.79, 0.22);
  add(R(0.34, 0.1, 0.02, 0.008), chrome, 0, 0.955, 0.768, 0.22);
  const rc = document.createElement('canvas'); rc.width = 256; rc.height = 64; const rtx = new THREE.CanvasTexture(rc); rtx.colorSpace = THREE.SRGBColorSpace;
  const rMat = M(0xffffff, { map: rtx, emissive: 0xffffff, emissiveMap: rtx, emissiveIntensity: 0.9, side: THREE.FrontSide });
  add(new THREE.PlaneGeometry(0.24, 0.06), rMat, 0, 0.955, 0.756, 0.22, Math.PI);
  const knob = (x, y, z, r = 0.017) => add(new THREE.CylinderGeometry(r, r, 0.022, 16), chrome, x, y, z, Math.PI / 2 + 0.22);
  knob(-0.145, 0.955, 0.758); const tune = knob(0.145, 0.955, 0.758);
  for (const x of [-0.1, 0, 0.1]) knob(x, 0.86, 0.737, 0.015);
  // switches: the lamp switch is a rotary by the driver's left knee; the hazard switch is red
  const lampKnob = add(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 16), chrome, 0.76, 0.98, 0.765, Math.PI / 2);
  add(B(0.008, 0.03, 0.004), black, 0, 0, -0.014, 0, 0, 0, lampKnob);
  for (const [x, c] of [[-0.06, 0x111111], [0, 0xa01a12], [0.06, 0x111111]]) add(R(0.03, 0.02, 0.02, 0.005), M(c), x, 0.79, 0.73, 0.22);
  // vents: chrome rings on the dash ends and in the middle
  for (const x of [-0.78, 0.78, -0.12, 0.12]) { add(new THREE.TorusGeometry(0.034, 0.008, 8, 20), chrome, x, x * x > 0.3 ? 0.99 : 1.06, 0.772, 0, Math.PI); add(new THREE.CircleGeometry(0.032, 16), black, x, x * x > 0.3 ? 0.99 : 1.06, 0.774, 0, Math.PI); }
  // the glovebox, and the Republic's seal on the passenger's side of the dash
  add(R(0.4, 0.14, 0.02, 0.01), wood, -0.46, 0.86, 0.775); add(B(0.06, 0.012, 0.012), chrome, -0.46, 0.9, 0.762);
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 24), gold, -0.46, 0.99, 0.765, Math.PI / 2);
  // the steering column and its stalks; the wheel: a walnut rim, three chrome spokes, the crest at the boss
  add(new THREE.CylinderGeometry(0.032, 0.045, 0.34, 12), dashM, 0.42, 0.95, 0.73, Math.PI / 2 + 0.45);
  const wipeStalk = new THREE.Group(); wipeStalk.position.set(0.34, 0.96, 0.67); g.add(wipeStalk); add(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 8), black, -0.06, 0, 0, 0, 0, Math.PI / 2, wipeStalk);
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 8), black, 0.56, 0.96, 0.67, 0, 0, Math.PI / 2);
  const wheel = new THREE.Group(); wheel.position.set(0.42, 1.02, 0.6); wheel.rotation.x = Math.PI + 0.45; g.add(wheel);
  add(new THREE.TorusGeometry(0.19, 0.019, 10, 40), M(0x4a2a14, { roughness: 0.3 }), 0, 0, 0, 0, 0, 0, wheel);
  for (const a of [Math.PI - 0.25, 0.25, Math.PI / 2]) {   // the wheel is turned over: these read left, right and bottom from the seat
    const sp = add(B(0.17, 0.02, 0.012), chrome, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.004, 0, 0, a, wheel); void sp; }
  add(new THREE.CylinderGeometry(0.052, 0.052, 0.035, 20), black, 0, 0, 0.012, Math.PI / 2, 0, 0, wheel);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 20), gold, 0, 0, -0.008, Math.PI / 2, 0, 0, wheel);
  add(new THREE.TorusGeometry(0.11, 0.004, 6, 30), chrome, 0, 0, -0.004, 0, 0, 0, wheel);
  // gloved hands at ten to two, and the sleeves of your coat back to your shoulders
  const hands = [-1, 1].map((s) => { const h = add(new THREE.SphereGeometry(0.042, 12, 10), glove, s * 0.165, -0.085, 0.02, 0, 0, 0, wheel); h.scale.set(1, 1.35, 0.85); return h; });
  const sleeves = hands.map(() => { const m = add(new THREE.CylinderGeometry(0.034, 0.04, 1, 12), sleeve, 0, 0, 0); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), cuff); c.position.y = 0.48; m.add(c); return m; });
  // pedals
  for (const [x, w] of [[0.3, 0.1], [0.46, 0.07]]) add(R(w, 0.12, 0.02, 0.006), black, x, 0.56, 0.78, -0.5);
  // the doors from inside: thick leather panels with a walnut cap, armrests, chrome pulls, speaker grilles
  for (const sx of [-1, 1]) {
    add(R(0.07, 0.74, 3.24, 0.03), leather, sx * 0.9, 0.82, -0.45);
    add(R(0.13, 0.04, 3.24, 0.015), wood, sx * 0.885, 1.19, -0.45);
    for (const z of [0.12, -1.35]) { add(R(0.11, 0.06, 0.55, 0.02), leather, sx * 0.84, 0.9, z); add(B(0.02, 0.025, 0.14), chrome, sx * 0.86, 1.04, z + 0.12); add(new THREE.CircleGeometry(0.06, 20), black, sx * 0.864, 0.6, z + 0.05, 0, -sx * Math.PI / 2); }
    // pillars inside: A along the windscreen, B between the doors, the C quarter
    const pil = (z0, y0, z1, y1, t, x) => { const L = Math.hypot(z1 - z0, y1 - y0), m = add(R(0.07, L, t, 0.02), liner, sx * x, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); return m; };
    pil(1.15, 1.18, 0.43, 1.7, 0.08, 0.86); pil(-0.2, 1.18, -0.22, 1.71, 0.16, 0.85); pil(-1.32, 1.18, -1.4, 1.72, 0.26, 0.84);
    add(B(0.06, 0.03, 0.18), chrome, sx * 0.8, 1.6, 0.05);   // grab handle
  }
  // the roof lining, the header rail, the sun visors, the dome lamp and the mirror
  add(B(1.66, 0.025, 2.7), liner, 0, 1.695, -0.8); add(R(1.72, 0.07, 0.1, 0.02), liner, 0, 1.665, 0.42);
  for (const x of [-0.42, 0.42]) add(R(0.38, 0.02, 0.18, 0.008), liner, x, 1.655, 0.3, 0.12);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 20), M(0xf2ead8, { emissive: 0xffe2b0, emissiveIntensity: 0.2 }), 0, 1.68, -0.3);
  add(B(0.026, 0.06, 0.02), black, 0, 1.63, 0.46); add(R(0.26, 0.07, 0.025, 0.01), black, 0, 1.58, 0.45); add(B(0.24, 0.055, 0.004), M(0x9fb2c4, { metalness: 1, roughness: 0.05 }), 0, 1.58, 0.436);
  // front seats: deep cushions, tall backs with piping, headrests
  for (const x of [-0.42, 0.42]) {
    add(R(0.56, 0.15, 0.56, 0.05), leather, x, 0.62, -0.08); add(R(0.56, 0.74, 0.15, 0.05), leather, x, 1.03, -0.42, -0.1);
    add(R(0.3, 0.18, 0.11, 0.04), leather, x, 1.5, -0.5, -0.1); for (const dx of [-0.13, 0.13]) add(B(0.012, 0.66, 0.012), M(0x2c3446), x + dx, 1.03, -0.34, -0.1);
  }
  // the partition: walnut below, a glass panel above; the rear compartment behind it with its bench and the seal
  add(R(1.76, 0.66, 0.06, 0.02), wood, 0, 0.8, -0.64); add(R(1.74, 0.04, 0.12, 0.01), wood, 0, 1.14, -0.64);
  add(B(1.66, 0.52, 0.012), M(0x1d2a33, { transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3, depthWrite: false }), 0, 1.42, -0.64);
  add(B(1.7, 0.025, 0.03), chrome, 0, 1.685, -0.64);
  add(R(1.56, 0.17, 0.62, 0.05), leather, 0, 0.66, -1.62); add(R(1.56, 0.66, 0.16, 0.05), leather, 0, 1.03, -1.98, -0.16);
  add(R(1.7, 0.04, 0.3, 0.01), wood, 0, 1.18, -2.12);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 28), gold, 0, 1.05, -1.9, Math.PI / 2 - 0.16);
  // rain on the windscreen: drops gather when the wipers are off and are swept away when they run
  const dropsTx = dropsTexture(), dropsMat = new THREE.MeshBasicMaterial({ map: dropsTx, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const th = -Math.atan2(0.78, 0.55), wsL = Math.hypot(0.78, 0.55);
  const drops = add(new THREE.PlaneGeometry(1.7, wsL - 0.04), dropsMat, 0, 1.39, 0.79, th);
  drops.renderOrder = 2;
  mergeStill(g, new Set([lampKnob, drops]));
  return { g, wheel, needle: speed.n, rev: rev.n, fuel: fuel.n, temp: temp.n, faces: [speed.face, rev.face, fuel.face, temp.face], tLamp, tWipe, tHigh, radio: { canvas: rc, tex: rtx, mat: rMat, tune }, lampKnob, wipeStalk, hands, sleeves, dropsMat, rearDome: null };
}

// the cabin is a hundred and fifty small parts; those that never move are welded into one mesh per material,
// so the inside of the car costs a dozen draws, not a hundred and fifty
function mergeStill(g, keep) {
  const by = new Map();
  for (const m of [...g.children]) {
    if (!m.isMesh || keep.has(m) || m.children.length || m.material.transparent) continue;
    m.updateMatrix();
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.clearGroups(); geo.applyMatrix4(m.matrix);
    let a = by.get(m.material); if (!a) by.set(m.material, a = []); a.push({ geo, m });
  }
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const merged = mergeGeometries(list.map((x) => x.geo));
    if (!merged) continue;
    for (const x of list) g.remove(x.m);
    const mm = new THREE.Mesh(merged, mat); mm.matrixAutoUpdate = false; g.add(mm);
  }
}

// paint the radio's dial: the station and where the needle sits along the band
export function paintRadio(R, on, name, freq) {
  const x = R.canvas.getContext('2d'), W = 256, H = 64;
  x.fillStyle = on ? '#2a1a08' : '#0b0a09'; x.fillRect(0, 0, W, H);
  if (on) {
    x.fillStyle = '#ffb347'; x.strokeStyle = '#ffb347'; x.lineWidth = 1;
    for (let i = 0; i <= 20; i++) { const px = 14 + i * 11.4; x.beginPath(); x.moveTo(px, 44); x.lineTo(px, i % 5 ? 50 : 54); x.stroke(); }
    const nx = 14 + (freq - 88) / 20 * 228; x.fillStyle = '#ff5a2a'; x.fillRect(nx - 1.5, 38, 3, 22);
    x.fillStyle = '#ffcf87'; x.font = 'bold 22px Georgia, serif'; x.textAlign = 'left'; x.fillText(name, 10, 27);
    x.font = '15px Georgia, serif'; x.textAlign = 'right'; x.fillText(freq.toFixed(1), W - 8, 27);
  }
  R.tex.needsUpdate = true; R.mat.emissiveIntensity = on ? 1.0 : 0.05;
}
