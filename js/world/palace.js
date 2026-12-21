// The Sovereign's palace: when the state is a crown, the Executive Wing is dressed as a royal palace in the manner
// of the great French one. Gilded boiserie and silk damask on the walls, arched mirrors, Versailles parquet, painted
// ceilings in gilt frames, crystal girandoles, a bureau plat with gilt-bronze mounts, gilt fauteuils and canapés,
// velvet drapes, torchères, busts on rouge marble, and the Sovereign's own chair.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clean = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
const merge = (a) => mergeGeometries(a.filter(Boolean).map(clean), false);
const bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rb = (w, h, d, x = 0, y = 0, z = 0, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)).translate(x, y, z);
const cy = (rt, rbm, h, x = 0, y = 0, z = 0, seg = 14) => new THREE.CylinderGeometry(rt, rbm, h, seg).translate(x, y, z);
const sph = (r, x = 0, y = 0, z = 0, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs).translate(x, y, z);
const lathe = (pts, x = 0, y = 0, z = 0, seg = 16) => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg).translate(x, y, z);
const tube = (pts, r, seg = 12, rs = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, rs, false);
const torus = (R, r, x = 0, y = 0, z = 0, rx = 0, arc = Math.PI * 2) => { const g = new THREE.TorusGeometry(R, r, 6, 20, arc); g.rotateX(rx); g.translate(x, y, z); return g; };
// a cabriole leg: knee out, ankle in, a scroll foot
const cabriole = (h, x, z, sx = 1, sz = 1, r = 0.028) => merge([tube([[x, h, z], [x + 0.03 * sx, h * 0.78, z + 0.03 * sz], [x + 0.01 * sx, h * 0.45, z + 0.01 * sz], [x - 0.02 * sx, h * 0.18, z - 0.02 * sz], [x + 0.005 * sx, 0.03, z + 0.005 * sz]], r, 14, 7), sph(r * 1.35, x + 0.01 * sx, 0.03, z + 0.01 * sz, 8, 6)]);
// a C-scroll in the plane of x (an ornament on aprons and crests)
const scroll = (x, y, z, s = 0.1, ry = 0) => { const g = merge([torus(s, s * 0.16, 0, 0, 0, 0, Math.PI * 1.4), torus(s * 0.45, s * 0.14, s * 0.55, -s * 0.2, 0, 0, Math.PI * 1.6)]); g.rotateY(ry); g.translate(x, y, z); return g; };

// ------------------------------------------------------------------ pieces (each faces +Z; the sitter's back is at −Z)
export const PG = {
  // crystal girandole: a gilt baluster, two tiers of S-arms with candle cups, and festoons and drops of crystal
  girFrame: () => { const a = [cy(0.02, 0.02, 1.2, 0, 1.9, 0, 6), lathe([[0.001, 0], [0.12, 0.02], [0.16, 0.1], [0.08, 0.2], [0.14, 0.34], [0.06, 0.5], [0.1, 0.62], [0.04, 0.8], [0.07, 0.95], [0.02, 1.3], [0.001, 1.32]], 0, 0, 0, 18), torus(0.18, 0.02, 0, 1.36, 0, Math.PI / 2)];
    for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); a.push(tube([[c * 0.1, 0.24, s * 0.1], [c * 0.4, 0.08, s * 0.4], [c * 0.72, 0.18, s * 0.72], [c * 0.82, 0.38, s * 0.82]], 0.018, 12, 5), cy(0.05, 0.03, 0.06, c * 0.82, 0.41, s * 0.82, 10)); }
    for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2 + 0.3, c = Math.cos(t), s = Math.sin(t); a.push(tube([[c * 0.06, 0.6, s * 0.06], [c * 0.28, 0.52, s * 0.28], [c * 0.46, 0.62, s * 0.46], [c * 0.5, 0.78, s * 0.5]], 0.014, 10, 5), cy(0.04, 0.025, 0.05, c * 0.5, 0.8, s * 0.5, 8)); }
    a.push(torus(0.62, 0.012, 0, 0.16, 0, Math.PI / 2)); return merge(a); },
  girCandles: () => { const a = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2; a.push(cy(0.014, 0.014, 0.12, Math.cos(t) * 0.82, 0.5, Math.sin(t) * 0.82, 6), sph(0.022, Math.cos(t) * 0.82, 0.58, Math.sin(t) * 0.82, 6, 4)); } for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2 + 0.3; a.push(cy(0.012, 0.012, 0.1, Math.cos(t) * 0.5, 0.87, Math.sin(t) * 0.5, 6), sph(0.02, Math.cos(t) * 0.5, 0.94, Math.sin(t) * 0.5, 6, 4)); } return merge(a); },
  girCrystals: () => { const a = [], drop = (x, y, z, r = 0.03) => a.push(new THREE.OctahedronGeometry(r, 0).scale(0.7, 1.4, 0.7).translate(x, y, z));
    for (let i = 0; i < 10; i++) { const t0 = (i / 10) * Math.PI * 2, t1 = ((i + 1) / 10) * Math.PI * 2;
      for (let k = 1; k < 8; k++) { const f = k / 8, t = t0 + (t1 - t0) * f, R = 0.8, sag = Math.sin(f * Math.PI) * 0.16; drop(Math.cos(t) * R, 0.36 - sag, Math.sin(t) * R, 0.018); }
      const c = Math.cos(t0), s = Math.sin(t0); drop(c * 0.82, 0.3, s * 0.82, 0.04); drop(c * 0.82, 0.2, s * 0.82, 0.03); }
    for (let k = 0; k < 24; k++) { const t = (k / 24) * Math.PI * 2; drop(Math.cos(t) * 0.3, -0.02 - (k % 2) * 0.05, Math.sin(t) * 0.3, 0.026); drop(Math.cos(t) * 0.18, 0.4 + (k % 3) * 0.04, Math.sin(t) * 0.18, 0.02); }
    drop(0, -0.14, 0, 0.07); return merge(a); },
  // an arched mirror, 1.6 x 3.6, of bevelled panes in a gilt frame with a cartouche at the crown
  mirrorGlass: () => { const w = 1.6, h = 3.6, r = w / 2, sh = new THREE.Shape(); sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, h - r); sh.absarc(0, h - r, r, 0, Math.PI, false); sh.lineTo(-r, 0); const g = new THREE.ShapeGeometry(sh, 24); g.translate(0, 0, 0.02); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6); return g; },
  mirrorFrame: () => { const w = 1.6, h = 3.6, r = w / 2, R = r + 0.14, sh = new THREE.Shape(); sh.moveTo(-R, -0.14); sh.lineTo(R, -0.14); sh.lineTo(R, h - r); sh.absarc(0, h - r, R, 0, Math.PI, false); sh.lineTo(-R, -0.14);
    const hole = new THREE.Path(); hole.moveTo(-r, 0); hole.lineTo(r, 0); hole.lineTo(r, h - r); hole.absarc(0, h - r, r, 0, Math.PI, false); hole.lineTo(-r, 0); sh.holes.push(hole);
    const a = [new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 24 })];
    for (const y of [0.9, 1.8, 2.7]) a.push(bx(w, 0.022, 0.03, 0, y, 0.04)); a.push(bx(0.022, h - r, 0.03, 0, (h - r) / 2, 0.04));
    a.push(rb(0.42, 0.34, 0.1, 0, h + 0.12, 0.05, 0.05), scroll(-0.26, h + 0.08, 0.08, 0.09), scroll(0.26, h + 0.08, 0.08, 0.09, Math.PI), sph(0.07, 0, h + 0.34, 0.06));
    return merge(a); },
  // a rouge-marble pilaster with a gilt capital and base; 0.5 wide, 1 m tall (scaled in y)
  pilShaft: () => bx(0.5, 1, 0.12, 0, 0.5, 0.06),
  pilCap: () => merge([bx(0.62, 0.08, 0.2, 0, 0.04, 0.1), bx(0.56, 0.22, 0.16, 0, 0.19, 0.08), scroll(-0.2, 0.22, 0.17, 0.07), scroll(0.2, 0.22, 0.17, 0.07, Math.PI), bx(0.7, 0.07, 0.24, 0, 0.335, 0.12), ...[-0.15, 0, 0.15].map((x) => sph(0.035, x, 0.12, 0.17, 8, 6))]),
  pilBase: () => merge([bx(0.64, 0.12, 0.2, 0, 0.06, 0.1), bx(0.58, 0.06, 0.17, 0, 0.15, 0.085), torus(0.0, 0.0)]).translate(0, 0, 0),
  // a gilt console table with a rouge-marble top (1.6 x 0.55), against a wall
  console: () => { const a = [rb(1.5, 0.14, 0.45, 0, 0.78, 0, 0.03), scroll(0, 0.68, 0.2, 0.12), scroll(-0.4, 0.7, 0.22, 0.08), scroll(0.4, 0.7, 0.22, 0.08, Math.PI), bx(1.3, 0.05, 0.3, 0, 0.14, -0.03)];
    for (const x of [-0.68, 0.68]) a.push(cabriole(0.72, x, 0.16, x < 0 ? -1 : 1, 1, 0.035), cabriole(0.72, x, -0.16, x < 0 ? -1 : 1, -1, 0.03));
    a.push(lathe([[0.001, 0], [0.12, 0.02], [0.08, 0.12], [0.12, 0.2], [0.001, 0.22]], 0, 0.16, -0.03, 12)); return merge(a); },
  consoleTop: () => rb(1.64, 0.05, 0.56, 0, 0.875, 0, 0.015),
  // the bureau plat: 3.0 x 1.5, ebony with gilt-bronze mounts and a leather top; top at 0.86
  bureau: () => merge([rb(2.9, 0.16, 1.4, 0, 0.73, 0, 0.02), ...[[-1.36, -0.62], [1.36, -0.62], [-1.36, 0.62], [1.36, 0.62]].map(([x, z]) => cabriole(0.66, x, z, x < 0 ? -1 : 1, z < 0 ? -1 : 1, 0.045)), bx(1.2, 0.05, 0.05, 0, 0.62, -0.68)]),
  bureauTop: () => merge([bx(2.86, 0.012, 1.36, 0, 0.854, 0)]),
  bureauMounts: () => { const a = [bx(3.04, 0.04, 1.54, 0, 0.83, 0), bx(3.0, 0.025, 0.02, 0, 0.71, 0.71), bx(3.0, 0.025, 0.02, 0, 0.71, -0.71)];
    for (const x of [-0.95, 0, 0.95]) a.push(rb(0.5, 0.12, 0.03, x, 0.73, 0.715, 0.02), scroll(x - 0.1, 0.73, 0.73, 0.04), scroll(x + 0.1, 0.73, 0.73, 0.04, Math.PI));
    for (const [x, z] of [[-1.36, -0.62], [1.36, -0.62], [-1.36, 0.62], [1.36, 0.62]]) a.push(rb(0.14, 0.18, 0.14, x + Math.sign(x) * 0.03, 0.62, z + Math.sign(z) * 0.03, 0.03), sph(0.06, x + Math.sign(x) * 0.01, 0.04, z + Math.sign(z) * 0.01, 10, 8));
    a.push(rb(0.4, 0.06, 0.25, -0.7, 0.9, 0.2, 0.02), cy(0.04, 0.05, 0.1, -0.75, 0.95, 0.2, 10), cy(0.04, 0.05, 0.1, -0.62, 0.95, 0.2, 10));   // an inkstand
    return merge(a); },
  // a fauteuil: damask seat and back, a gilt frame with cabriole legs and a carved crest
  fauteuil: () => merge([rb(0.56, 0.1, 0.5, 0, 0.47, 0.02, 0.04), rb(0.46, 0.6, 0.07, 0, 0.92, -0.24, 0.05), rb(0.07, 0.05, 0.3, -0.29, 0.69, 0.02, 0.02), rb(0.07, 0.05, 0.3, 0.29, 0.69, 0.02, 0.02)]),
  fauteuilFrame: () => { const a = [bx(0.6, 0.06, 0.54, 0, 0.41, 0.02)]; for (const [x, z] of [[-0.27, 0.25], [0.27, 0.25], [-0.27, -0.22], [0.27, -0.22]]) a.push(cabriole(0.4, x, z, x < 0 ? -1 : 1, z < 0 ? -1 : 1, 0.022));
    a.push(tube([[-0.27, 0.45, -0.26], [-0.29, 0.8, -0.28], [-0.25, 1.2, -0.28], [0, 1.3, -0.28], [0.25, 1.2, -0.28], [0.29, 0.8, -0.28], [0.27, 0.45, -0.26]], 0.025, 24, 6), scroll(0, 1.3, -0.25, 0.07), sph(0.04, 0, 1.4, -0.27));
    for (const x of [-0.3, 0.3]) a.push(tube([[x, 0.45, 0.25], [x * 1.05, 0.62, 0.24], [x, 0.7, 0.12], [x, 0.72, -0.08], [x * 0.95, 0.8, -0.24]], 0.02, 14, 6), sph(0.03, x, 0.7, 0.22));
    return merge(a); },
  // the Sovereign's chair: a high back, a crown at the crest
  throne: () => merge([rb(0.7, 0.12, 0.62, 0, 0.5, 0.03, 0.05), rb(0.6, 1.05, 0.09, 0, 1.18, -0.3, 0.06), rb(0.1, 0.06, 0.42, -0.37, 0.76, 0.03, 0.02), rb(0.1, 0.06, 0.42, 0.37, 0.76, 0.03, 0.02)]),
  throneFrame: () => { const a = [bx(0.76, 0.07, 0.66, 0, 0.42, 0.03)]; for (const [x, z] of [[-0.34, 0.3], [0.34, 0.3], [-0.34, -0.28], [0.34, -0.28]]) a.push(cabriole(0.42, x, z, x < 0 ? -1 : 1, z < 0 ? -1 : 1, 0.03));
    a.push(tube([[-0.35, 0.45, -0.33], [-0.38, 1.0, -0.36], [-0.34, 1.6, -0.36], [0, 1.78, -0.36], [0.34, 1.6, -0.36], [0.38, 1.0, -0.36], [0.35, 0.45, -0.33]], 0.035, 28, 6));
    for (const x of [-0.38, 0.38]) a.push(tube([[x, 0.46, 0.32], [x * 1.05, 0.68, 0.3], [x, 0.78, 0.14], [x, 0.8, -0.1], [x * 0.95, 0.9, -0.3]], 0.028, 14, 6), sph(0.045, x, 0.78, 0.3));
    // the crown
    a.push(cy(0.15, 0.13, 0.08, 0, 1.84, -0.36, 16), torus(0.15, 0.015, 0, 1.88, -0.36, Math.PI / 2));
    for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; a.push(cy(0.012, 0.02, 0.12, Math.cos(t) * 0.13, 1.94, -0.36 + Math.sin(t) * 0.13, 6), sph(0.022, Math.cos(t) * 0.13, 2.01, -0.36 + Math.sin(t) * 0.13, 8, 6)); }
    a.push(sph(0.05, 0, 2.02, -0.36), cy(0.008, 0.008, 0.1, 0, 2.1, -0.36, 4), bx(0.06, 0.012, 0.012, 0, 2.12, -0.36));
    return merge(a); },
  // a canapé: 1.9 long
  canape: () => merge([rb(1.8, 0.12, 0.6, 0, 0.47, 0.03, 0.05), rb(1.72, 0.55, 0.08, 0, 0.88, -0.27, 0.05), rb(0.08, 0.06, 0.4, -0.92, 0.7, 0.03, 0.02), rb(0.08, 0.06, 0.4, 0.92, 0.7, 0.03, 0.02)]),
  canapeFrame: () => { const a = [bx(1.86, 0.06, 0.64, 0, 0.41, 0.03)]; for (const x of [-0.88, 0, 0.88]) for (const z of [0.3, -0.26]) a.push(cabriole(0.4, x, z, x < 0 ? -1 : x > 0 ? 1 : 0, z < 0 ? -1 : 1, 0.024));
    a.push(tube([[-0.9, 0.45, -0.3], [-0.92, 0.95, -0.32], [-0.5, 1.12, -0.32], [0, 1.22, -0.32], [0.5, 1.12, -0.32], [0.92, 0.95, -0.32], [0.9, 0.45, -0.3]], 0.025, 32, 6), scroll(0, 1.22, -0.29, 0.08));
    for (const x of [-0.94, 0.94]) a.push(tube([[x, 0.45, 0.3], [x * 1.02, 0.65, 0.28], [x, 0.72, 0.1], [x * 0.98, 0.82, -0.3]], 0.02, 12, 6));
    return merge(a); },
  // a low table, gilt with a marble top, 1.6 x 0.9
  lowTable: () => { const a = [bx(1.5, 0.1, 0.8, 0, 0.4, 0)]; for (const [x, z] of [[-0.7, 0.35], [0.7, 0.35], [-0.7, -0.35], [0.7, -0.35]]) a.push(cabriole(0.38, x, z, x < 0 ? -1 : 1, z < 0 ? -1 : 1, 0.026)); a.push(scroll(0, 0.36, 0.41, 0.07), scroll(0, 0.36, -0.41, 0.07, Math.PI)); return merge(a); },
  lowTableTop: () => rb(1.62, 0.04, 0.92, 0, 0.47, 0, 0.012),
  // a torchère: a gilt stand 1.9 tall with a girandole of five candles
  torchere: () => merge([lathe([[0.001, 0], [0.26, 0.02], [0.24, 0.08], [0.12, 0.16], [0.06, 0.3], [0.09, 0.5], [0.04, 0.7], [0.05, 1.2], [0.08, 1.4], [0.04, 1.55], [0.12, 1.62], [0.001, 1.64]], 0, 0, 0, 16), ...[0, 1, 2, 3, 4].map((i) => { const t = (i / 5) * Math.PI * 2; return tube([[0, 1.62, 0], [Math.cos(t) * 0.18, 1.66, Math.sin(t) * 0.18], [Math.cos(t) * 0.24, 1.78, Math.sin(t) * 0.24]], 0.012, 8, 5); }), cy(0.04, 0.03, 0.05, 0, 1.68, 0, 8)]),
  torchCandles: () => merge([0, 1, 2, 3, 4].flatMap((i) => { const t = (i / 5) * Math.PI * 2; return [cy(0.014, 0.014, 0.12, Math.cos(t) * 0.24, 1.86, Math.sin(t) * 0.24, 6), sph(0.022, Math.cos(t) * 0.24, 1.94, Math.sin(t) * 0.24, 6, 4)]; }).concat([cy(0.014, 0.014, 0.14, 0, 1.78, 0, 6)])),
  // a bust on a marble pedestal
  pedestal: () => merge([bx(0.5, 0.08, 0.5, 0, 0.04, 0), bx(0.38, 1.0, 0.38, 0, 0.58, 0), bx(0.5, 0.08, 0.5, 0, 1.12, 0)]),
  bust: () => merge([sph(0.13, 0, 1.6, 0, 16, 12).scale(1, 1.15, 1).translate(0, -0.25, 0), cy(0.06, 0.07, 0.12, 0, 1.28, 0, 10), new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.7, 0.75).translate(0, 1.16, 0), cy(0.1, 0.12, 0.08, 0, 1.2, 0, 12)]),
  // velvet drapes: a curtain of folds, 1 m wide, 1 m tall (scaled), hanging from y = 1
  drape: () => { const g = new THREE.PlaneGeometry(1, 1, 18, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin((x + 0.5) * Math.PI * 7) * 0.06 + (0.5 - y) * 0.02); } g.translate(0, 0.5, 0.08); g.computeVertexNormals(); const b = g.clone(); b.rotateY(Math.PI); b.translate(0, 0, 0.16); return merge([g, b]); },
  pelmet: () => merge([rb(1, 0.4, 0.16, 0, 0, 0.08, 0.04), scroll(0, -0.1, 0.18, 0.1), bx(1.04, 0.05, 0.2, 0, 0.2, 0.1)]),
  // a Versailles orange-tree tub: white box, gilt finials, a clipped bay
  tub: () => merge([bx(0.7, 0.62, 0.7, 0, 0.36, 0)]),
  tubGilt: () => merge([...[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].flatMap(([x, z]) => [bx(0.08, 0.7, 0.08, x, 0.35, z), sph(0.06, x, 0.75, z)])]),
  tubTree: () => merge([cy(0.04, 0.05, 1.1, 0, 1.2, 0, 8), new THREE.IcosahedronGeometry(0.55, 2).translate(0, 2.0, 0)]),
};

// ------------------------------------------------------------------ the dressing of a room
// walls: [{ axis: 'x'|'z', at, dn, a0, a1, holes: [[a, b], ...], mirrors: [a, ...] }], y0, y1
export function palaceRoom(B, P, o) {
  const { y0, y1, damask = 'damaskRed', room } = o;
  const gilt = 'giltSoft', F = 0.07, T = 0.045;
  // a box against a wall: along the wall a..b, height ya..yb, standing out from the face d0..d1
  const slab = (w, a, b, ya, yb, d0, d1, mat) => { const f0 = w.at + w.dn * d0, f1 = w.at + w.dn * d1; if (w.axis === 'x') B.box(a, ya, Math.min(f0, f1), b, yb, Math.max(f0, f1), mat, { collide: false, cast: false }); else B.box(Math.min(f0, f1), ya, a, Math.max(f0, f1), yb, b, mat, { collide: false, cast: false }); };
  const frame = (w, a, b, ya, yb, d, t = F) => { slab(w, a, b, yb - t, yb, d, d + T, gilt); slab(w, a, b, ya, ya + t, d, d + T, gilt); slab(w, a, a + t, ya, yb, d, d + T, gilt); slab(w, b - t, b, ya, yb, d, d + T, gilt); };
  const ryOf = (w) => (w.axis === 'x' ? (w.dn > 0 ? 0 : Math.PI) : (w.dn > 0 ? Math.PI / 2 : -Math.PI / 2));
  const at = (w, a, d) => (w.axis === 'x' ? [a, w.at + w.dn * d] : [w.at + w.dn * d, a]);
  for (const w of o.walls) {
    // what is free along this wall: between the openings, the mirrors and the reserved places
    const busy = (w.holes || []).map(([a, b]) => [a - 0.25, b + 0.25]).concat((w.mirrors || []).map((m) => [m - 1.05, m + 1.05])).concat((w.keep || []).map(([a, b]) => [a, b])).sort((p, q) => p[0] - q[0]);
    const free = []; let c = w.a0 + 0.3; for (const [a, b] of busy) { if (a > c + 0.6) free.push([c, a]); c = Math.max(c, b); } if (w.a1 - 0.3 > c + 0.6) free.push([c, w.a1 - 0.3]);
    for (const [a, b] of free) {
      const n = Math.max(1, Math.round((b - a) / 2.6)), step = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const p0 = a + i * step + 0.12, p1 = a + (i + 1) * step - 0.12;
        // a silk panel in a gilt frame above, a framed field in the dado below
        slab(w, p0, p1, y0 + 1.5, y1 - 1.05, 0.005, 0.025, damask); frame(w, p0, p1, y0 + 1.5, y1 - 1.05, 0.02); frame(w, p0 + 0.14, p1 - 0.14, y0 + 1.64, y1 - 1.19, 0.02, 0.025);
        if (p1 - p0 > 0.8) { frame(w, p0 + 0.06, p1 - 0.06, y0 + 0.32, y0 + 0.98, 0.05, 0.03); const m = (p0 + p1) / 2; slab(w, m - 0.14, m + 0.14, y1 - 1.0, y1 - 0.72, 0.02, 0.07, gilt); }
      }
    }
    // the arched mirrors, each between rouge pilasters
    for (const m of w.mirrors || []) {
      const [x, z] = at(w, m, 0.02), ry = ryOf(w), my = y0 + 0.9;
      B.instance('pal:mirG', PG.mirrorGlass, 'mirror', x, my, z, ry, 1, 1, 1, false); B.instance('pal:mirF', PG.mirrorFrame, gilt, x, my, z, ry, 1, 1, 1, false);
      slab(w, m - 0.82, m + 0.82, y0, y0 + 0.9, 0.05, 0.12, 'marbleRouge'); slab(w, m - 0.86, m + 0.86, y0 + 0.86, y0 + 0.92, 0.05, 0.16, gilt);
      for (const s of [-1, 1]) { const pa = m + s * 1.08, [px, pz] = at(w, pa, 0), h = y1 - y0 - 1.0;
        B.instance('pal:pilS', PG.pilShaft, 'marbleRouge', px, y0 + 0.2, pz, ry, 1, h - 0.55, 1, false); B.instance('pal:pilB', PG.pilBase, gilt, px, y0, pz, ry, 1, 1, 1, false); B.instance('pal:pilC', PG.pilCap, gilt, px, y0 + h - 0.36, pz, ry, 1, 1, 1, false); }
    }
    // a gilt cove under the cornice, all round
    slab(w, w.a0, w.a1, y1 - 0.62, y1 - 0.35, 0, 0.16, gilt); slab(w, w.a0, w.a1, y1 - 0.72, y1 - 0.66, 0, 0.1, gilt);
    // drapes and a gilt pelmet at each window
    for (const [a, b] of w.windows || []) { const ry = ryOf(w), hh = (o.winTop || y1 - 1.2) - y0;
      for (const s of [a - 0.25, b + 0.25]) { const [x, z] = at(w, s, 0.05); B.instance('pal:drape', PG.drape, 'velvetRed', x, y0, z, ry, 0.75, hh, 1, false); }
      const [x, z] = at(w, (a + b) / 2, 0.02); B.instance('pal:pelmet', PG.pelmet, gilt, x, y0 + hh + 0.15, z, ry, b - a + 1.4, 1, 1, false); }
  }
  // the painted ceiling in a gilt frame, and a cove of gilt at its edge
  if (o.ceil) { const [x0, z0, x1, z1] = o.ceil, ins = 1.1, yc = y1 - 0.012;
    const g = new THREE.PlaneGeometry(x1 - x0 - ins * 2, z1 - z0 - ins * 2); g.rotateX(Math.PI / 2); g.translate((x0 + x1) / 2, yc, (z0 + z1) / 2);
    const tex = ceilingTexture(o.seed || 1, (x1 - x0) / (z1 - z0)), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.9, side: THREE.DoubleSide }));
    m.userData.zone = 'in'; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m);
    const fb = (a0, b0, a1, b1) => B.box(a0, yc - 0.1, b0, a1, yc + 0.005, b1, gilt, { collide: false, cast: false });
    fb(x0 + ins - 0.2, z0 + ins - 0.2, x1 - ins + 0.2, z0 + ins); fb(x0 + ins - 0.2, z1 - ins, x1 - ins + 0.2, z1 - ins + 0.2); fb(x0 + ins - 0.2, z0 + ins, x0 + ins, z1 - ins); fb(x1 - ins, z0 + ins, x1 - ins + 0.2, z1 - ins);
    const fb2 = (a0, b0, a1, b1) => B.box(a0, yc - 0.05, b0, a1, yc, b1, gilt, { collide: false, cast: false });
    fb2(x0 + 0.35, z0 + 0.35, x1 - 0.35, z0 + 0.45); fb2(x0 + 0.35, z1 - 0.45, x1 - 0.35, z1 - 0.35); fb2(x0 + 0.35, z0 + 0.45, x0 + 0.45, z1 - 0.45); fb2(x1 - 0.45, z0 + 0.45, x1 - 0.35, z1 - 0.45); }
  // a Savonnerie carpet
  if (o.carpet) { const [x0, z0, x1, z1] = o.carpet, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y0 + 0.012, (z0 + z1) / 2);
    const tex = carpetTexture((x1 - x0) / (z1 - z0)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); m.receiveShadow = true; m.userData.zone = 'in'; m.matrixAutoUpdate = false; m.updateMatrix(); B.extra.push(m); }
}

// a crystal girandole and its light
export function girandole(B, x, y, z, room, s = 1, intensity = 40, range = 20) {
  const yy = y - 1.5 * s;
  B.instance('pal:girF', PG.girFrame, 'giltSoft', x, yy, z, 0, s, s, s, false);
  B.instance('pal:girC', PG.girCandles, 'lampGlow', x, yy, z, 0, s, s, s, false);
  B.instance('pal:girX', PG.girCrystals, 'crystal', x, yy, z, 0, s, s, s, false);
  B.light(x, yy + 0.3 * s, z, 0xffdcae, intensity, range, room);
}
export function torchere(B, P, x, y, z) { B.instance('pal:torch', PG.torchere, 'giltSoft', x, y, z, 0, 1, 1, 1, false); B.instance('pal:torchC', PG.torchCandles, 'lampGlow', x, y, z, 0, 1, 1, 1, false); P.addCyl(x, z, 0.28, y, y + 1.9, 'torchere'); }
export function bust(B, P, x, y, z, ry) { B.instance('pal:ped', PG.pedestal, 'marbleRouge', x, y, z, ry, 1, 1, 1, true); B.instance('pal:bust', PG.bust, 'marbleWall', x, y, z, ry, 1, 1, 1, true); P.addBox(x - 0.27, y, z - 0.27, x + 0.27, y + 1.2, z + 0.27, 'pedestal'); }
export function fauteuil(B, x, y, z, ry, mat = 'damaskRed') { B.instance('pal:fautF', PG.fauteuilFrame, 'giltSoft', x, y, z, ry); B.instance('pal:faut', PG.fauteuil, mat, x, y, z, ry); }
export function consoleMirror(B, P, w, a, y0, mat = 'marbleRouge') {
  const ry = w.axis === 'x' ? (w.dn > 0 ? 0 : Math.PI) : (w.dn > 0 ? Math.PI / 2 : -Math.PI / 2), d = 0.3, x = w.axis === 'x' ? a : w.at + w.dn * d, z = w.axis === 'x' ? w.at + w.dn * d : a;
  B.instance('pal:cons', PG.console, 'giltSoft', x, y0, z, ry); B.instance('pal:consT', PG.consoleTop, mat, x, y0, z, ry);
  const mx = w.axis === 'x' ? a : w.at + w.dn * 0.02, mz = w.axis === 'x' ? w.at + w.dn * 0.02 : a;
  B.instance('pal:mirG', PG.mirrorGlass, 'mirror', mx, y0 + 1.15, mz, ry, 1, 0.9, 1, false); B.instance('pal:mirF', PG.mirrorFrame, 'giltSoft', mx, y0 + 1.15, mz, ry, 1, 0.9, 1, false);
  if (w.axis === 'x') P.addBox(a - 0.8, y0, Math.min(w.at, z + w.dn * 0.3), a + 0.8, y0 + 0.9, Math.max(w.at, z + w.dn * 0.3), 'console'); else P.addBox(Math.min(w.at, x + w.dn * 0.3), y0, a - 0.8, Math.max(w.at, x + w.dn * 0.3), y0 + 0.9, a + 0.8, 'console');
}
export function orangeTub(B, P, x, y, z) { B.instance('pal:tub', PG.tub, 'white', x, y, z); B.instance('pal:tubG', PG.tubGilt, 'giltSoft', x, y, z, 0, 1, 1, 1, false); B.instance('pal:tubT', PG.tubTree, 'hedge', x, y, z); P.addBox(x - 0.38, y, z - 0.38, x + 0.38, y + 0.75, z + 0.38, 'tub'); }

// ------------------------------------------------------------------ painted canvases
function ceilingTexture(seed, aspect) {
  const W = 1024, H = Math.max(256, Math.round(W / Math.max(0.5, Math.min(3, aspect)))), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  let s = seed * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, '#fff4d6'); g.addColorStop(0.25, '#f3d9a0'); g.addColorStop(0.55, '#8fb2d2'); g.addColorStop(1, '#5b7fa6'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // the sun at the centre, and its rays
  x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 48; i++) { x.rotate(Math.PI * 2 / 48); x.fillStyle = `rgba(255,236,180,${0.12 + (i % 2) * 0.1})`; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.max(W, H), -14); x.lineTo(Math.max(W, H), 14); x.fill(); } x.restore();
  // clouds and figures in them, as a painter suggests them from the floor
  for (let i = 0; i < 60; i++) { const cx = r() * W, cyy = r() * H, rr = 30 + r() * 90, d = Math.hypot(cx - W / 2, cyy - H / 2) / Math.max(W, H); if (d < 0.12) continue; const cg = x.createRadialGradient(cx, cyy, 2, cx, cyy, rr); cg.addColorStop(0, 'rgba(255,250,240,0.9)'); cg.addColorStop(0.6, 'rgba(240,226,210,0.5)'); cg.addColorStop(1, 'rgba(240,226,210,0)'); x.fillStyle = cg; x.beginPath(); x.arc(cx, cyy, rr, 0, Math.PI * 2); x.fill(); }
  // garlands of gilt laurel ringing the sun, as the painters framed the centre
  x.strokeStyle = 'rgba(200,160,70,0.55)'; x.lineWidth = 6; for (let k = 0; k < 2; k++) { x.beginPath(); x.ellipse(W / 2, H / 2, Math.min(W, H) * (0.2 + k * 0.05), Math.min(W, H) * (0.2 + k * 0.05), 0, 0, Math.PI * 2); x.stroke(); }
  for (let i = 0; i < 36; i++) { const t = (i / 36) * Math.PI * 2, R = Math.min(W, H) * 0.225; x.fillStyle = 'rgba(214,178,90,0.7)'; x.beginPath(); x.ellipse(W / 2 + Math.cos(t) * R, H / 2 + Math.sin(t) * R, 9, 4, t + 0.6, 0, Math.PI * 2); x.fill(); }
  // a gilt border with corner cartouches
  x.strokeStyle = '#c9a24a'; x.lineWidth = 18; x.strokeRect(9, 9, W - 18, H - 18); x.strokeStyle = '#7a5a20'; x.lineWidth = 3; x.strokeRect(26, 26, W - 52, H - 52);
  for (const [px, py] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) { x.fillStyle = '#d8b35c'; x.beginPath(); x.arc(px, py, 22, 0, Math.PI * 2); x.fill(); x.fillStyle = '#8a6a2c'; x.beginPath(); x.arc(px, py, 10, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function carpetTexture(aspect) {
  const W = 1024, H = Math.round(W / Math.max(0.4, Math.min(2.5, aspect))), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#4a1418'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#1e2440'; x.fillRect(46, 46, W - 92, H - 92);
  x.strokeStyle = '#c9a04a'; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80); x.lineWidth = 4; x.strokeRect(70, 70, W - 140, H - 140);
  // a border of acanthus and rosettes
  const ros = (px, py, R, col) => { for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; x.fillStyle = col; x.beginPath(); x.ellipse(px + Math.cos(t) * R * 0.55, py + Math.sin(t) * R * 0.55, R * 0.45, R * 0.2, t, 0, Math.PI * 2); x.fill(); } x.fillStyle = '#e9c76a'; x.beginPath(); x.arc(px, py, R * 0.28, 0, Math.PI * 2); x.fill(); };
  for (let px = 110; px < W - 80; px += 90) { ros(px, 56, 16, '#d6b25a'); ros(px, H - 56, 16, '#d6b25a'); }
  for (let py = 110; py < H - 80; py += 90) { ros(56, py, 16, '#d6b25a'); ros(W - 56, py, 16, '#d6b25a'); }
  // the field: a central medallion, corner fans, and scrolling leaves
  x.fillStyle = '#5a1a20'; x.beginPath(); x.ellipse(W / 2, H / 2, W * 0.22, H * 0.28, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#e1bd62'; x.lineWidth = 6; x.stroke();
  ros(W / 2, H / 2, Math.min(W, H) * 0.12, '#c9a04a'); ros(W / 2, H / 2, Math.min(W, H) * 0.06, '#7a2a30');
  for (const [px, py] of [[110, 110], [W - 110, 110], [110, H - 110], [W - 110, H - 110]]) { x.fillStyle = '#6a2228'; x.beginPath(); x.arc(px, py, 70, 0, Math.PI * 2); x.fill(); ros(px, py, 40, '#c9a04a'); }
  x.strokeStyle = '#a8803a'; x.lineWidth = 5; for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; x.beginPath(); x.moveTo(W / 2 + Math.cos(t) * W * 0.23, H / 2 + Math.sin(t) * H * 0.29); x.bezierCurveTo(W / 2 + Math.cos(t) * W * 0.32, H / 2 + Math.sin(t) * H * 0.33, W / 2 + Math.cos(t + 0.3) * W * 0.36, H / 2 + Math.sin(t + 0.3) * H * 0.38, W / 2 + Math.cos(t + 0.2) * W * 0.4, H / 2 + Math.sin(t + 0.2) * H * 0.42); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
