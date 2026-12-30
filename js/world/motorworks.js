// The motor trade on the River Road, where the road comes into Esopus: a walk-in Motor Showroom (car dealership) with
// plate-glass windows, a striped awning and a gilded fascia, and a Gas & Service Station with a lit canopy, red and
// brass pumps, an oil and tyre bay and an attendant's booth. Both stand in the world itself, so anyone (any citizen,
// any legislator, the Sovereign) walks in and does business there on the same terms. Buying, fuel and rides live in
// game/motors.js; the spots below open them.
import * as THREE from 'three';
import { signTexture } from './furniture.js';

export const SHOWROOM = { x0: 734, x1: 776, z0: 18, z1: 42, h: 6.4, door: { x: 755, w: 3.2 }, key: 'motor:showroom' };
export const STATION = { x0: 790, x1: 830, z0: 12, z1: 40, key: 'motor:station' };
// where the display cars stand on the showroom floor (game/motors.js puts the models there)
export const DISPLAY = [
  { id: 'economy', x: 741, z: 26.5, ry: -0.35 },
  { id: 'coupe', x: 748, z: 26.5, ry: -0.3 },
  { id: 'touring', x: 762, z: 26.5, ry: 0.3 },
  { id: 'limo', x: 769, z: 26.5, ry: 0.35 },
  { id: 'sovereign', x: 755, z: 33.2, ry: 0 },
];
export const PUMPS = [{ x: 802, z: 20 }, { x: 810, z: 20 }, { x: 818, z: 20 }];
export const DELIVERY = { x: 767, y: 0.1, z: 13.6, yaw: Math.PI / 2 };   // your car, delivered to the showroom forecourt

const paint = (M, col, rough = 0.6, metal = 0, extra = {}) => {
  const k = 'mw:' + col.toString(16) + ':' + rough + ':' + metal + ':' + (extra.emissive ?? '');
  if (!M[k]) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, ...extra }); m.userData.uv = 1; m.name = k; M[k] = m; }
  return k;
};
function stripeTex(a, b) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
function litSignTex(lines, w, h, opt = {}) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = Math.max(256, Math.round(2048 * h / w)); const x = c.getContext('2d'), H = c.height;
  x.fillStyle = opt.bg || '#0b1020'; x.fillRect(0, 0, 2048, H);
  x.strokeStyle = opt.border || '#e2be63'; x.lineWidth = Math.max(4, H * 0.05); x.strokeRect(x.lineWidth, x.lineWidth, 2048 - 2 * x.lineWidth, H - 2 * x.lineWidth);
  const L = Array.isArray(lines) ? lines : [lines]; x.textAlign = 'center'; x.textBaseline = 'middle';
  L.forEach((t, i) => { let fs = i === 0 ? Math.round(H * (L.length > 1 ? 0.52 : 0.66)) : Math.round(H * 0.24); x.font = (i === 0 ? '700 ' : '600 ') + fs + 'px Georgia, serif'; while (x.measureText(t).width > 1880 && fs > 8) { fs -= 2; x.font = (i === 0 ? '700 ' : '600 ') + fs + 'px Georgia, serif'; }
    const y = L.length > 1 ? (i === 0 ? H * 0.4 : H * 0.78) : H * 0.52; x.fillStyle = i === 0 ? (opt.fg || '#ffe08a') : (opt.sub || '#fff4d6'); x.fillText(t, 1024, y); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function signPlane(B, lines, w, h, x, y, z, ry, opt = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: litSignTex(lines, w, h, { bg: opt.bg, fg: opt.fg }), roughness: 0.5, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: opt.glow ? 0.9 : 0.8 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.material.emissiveMap = m.material.map; m.userData.zone = 'out'; B.extra.push(m); return m;
}
function priceBoardTex(rows) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d');
  x.fillStyle = '#14231a'; x.fillRect(0, 0, 512, 384); x.strokeStyle = '#c9a45c'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 368);
  x.fillStyle = '#f0dfb5'; x.textAlign = 'center'; x.font = '700 40px Georgia, serif'; x.fillText('TODAY\u2019S PRICES', 256, 62);
  x.font = '600 34px Georgia, serif'; rows.forEach((r, i) => { x.textAlign = 'left'; x.fillText(r[0], 50, 125 + i * 60); x.textAlign = 'right'; x.fillText(r[1], 462, 125 + i * 60); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildMotorworks(B, M, out = {}) {
  const P = B.phys;
  // nothing of the field grows on the two lots
  if (Array.isArray(out.trees)) { const inLot = (t) => (t.x > 726 && t.x < 783 && t.z > 6 && t.z < 47) || (t.x > 770 && t.x < 856 && t.z > -8 && t.z < 66);
    for (const t of out.trees) if (inLot(t)) for (const c of P.cols) if (c.tag === 'tree' && c.on !== false && Math.abs((c.cx ?? 1e9) - t.x) < 0.01 && Math.abs((c.cz ?? 1e9) - t.z) < 0.01) c.on = false;
    out.trees = out.trees.filter((t) => !inLot(t)); }
  const chrome = paint(M, 0xc8ccd2, 0.18, 0.95), brass = 'brass';
  const redPump = paint(M, 0xa8201c, 0.35, 0.35), cream = paint(M, 0xefe6d2, 0.6, 0.05);
  const canopyW = paint(M, 0xf4f1e8, 0.5, 0.1), canopyR = paint(M, 0xa8201c, 0.45, 0.2);
  const glowRed = paint(M, 0xd8352a, 0.4, 0.1, { emissive: 0xd8352a, emissiveIntensity: 0.9 });

  // ================================================================ the Motor Showroom
  {
    const S = SHOWROOM, { x0, x1, z0, z1, h } = S, mid = S.door.x, dw = S.door.w / 2, t = 0.35;
    // forecourt and delivery apron between the road and the glass
    B.box(x0 - 4, 0.0, 7.8, x1 + 3, 0.06, z0, 'pavers', { tag: 'walk', cast: false });
    B.box(x0 - 4, 0.0, z1, x1 + 3, 0.06, z1 + 3, 'concrete', { tag: 'walk', cast: false });
    // floor: polished chequer, a ceiling, the shell
    B.box(x0, -0.3, z0, x1, 0.08, z1, 'marbleChecker', { tag: 'floor', cast: false });
    B.box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.45, z1 + 0.2, 'roofSlate', { tag: 'ceil' });
    B.box(x0 + t, h - 0.06, z0 + 0.18, x1 - t, h, z1 - t, 'ceiling', { collide: false, cast: false });   // a pale ceiling inside
    B.box(x0 - 0.2, h + 0.45, z0 - 0.2, x1 + 0.2, h + 0.75, z1 + 0.2, 'ashlar', { collide: false, cast: false });
    // back and side walls
    B.box(x0, 0, z1 - t, x1, h, z1, 'offCream', { tag: 'wall' });
    B.box(x0, 0, z0, x0 + t, h, z1, 'offCream', { tag: 'wall' });
    B.box(x1 - t, 0, z0, x1, h, z1, 'offCream', { tag: 'wall' });
    // front: a low stone stall riser, plate glass from there to the fascia, a doorway in the middle, pilasters
    const fz0 = z0, fz1 = z0 + 0.18;
    for (const [a, b] of [[x0, mid - dw], [mid + dw, x1]]) {
      B.box(a, 0, fz0, b, 0.55, fz1 + 0.12, 'ashlar', { tag: 'wall' });
      B.box(a, 0.55, fz0 + 0.04, b, 4.7, fz0 + 0.1, 'glass', { collide: false, cast: false });
      B.box(a, 0.0, fz0, b, 4.7, fz1, 'glass', { visible: false, tag: 'wall' });
      B.box(a, 4.7, fz0, b, h, fz1 + 0.12, 'offCream', { tag: 'wall' });
    }
    B.box(mid - dw, 3.4, fz0, mid + dw, h, fz1 + 0.12, 'offCream', { tag: 'wall' });
    for (let x = x0; x <= x1 + 0.01; x += 3.5) { if (Math.abs(x - mid) < dw + 0.3) continue; B.box(x - 0.09, 0.5, fz0 - 0.04, x + 0.09, 4.75, fz0 + 0.2, brass, { collide: false, cast: false }); }
    for (const x of [mid - dw, mid + dw]) B.box(x - 0.12, 0, fz0 - 0.06, x + 0.12, 3.45, fz0 + 0.24, brass, { collide: false, cast: false });
    B.box(mid - dw - 0.12, 3.4, fz0 - 0.06, mid + dw + 0.12, 3.56, fz0 + 0.24, brass, { collide: false, cast: false });
    for (const x of [x0, x1 - 0.6]) B.box(x, 0, fz0 - 0.12, x + 0.6, h, fz1 + 0.2, 'ashlar', { tag: 'wall' });
    // brass threshold and a red carpet runner from the door to the centre turntable
    B.box(mid - dw, 0.08, z0 - 0.3, mid + dw, 0.1, z0 + 0.6, brass, { collide: false, cast: false });
    B.box(mid - 1.1, 0.08, z0 + 0.4, mid + 1.1, 0.09, 31.4, 'carpetRed', { collide: false, cast: false });
    // the gilded fascia and framed signboard over the glass, cornice above
    B.box(x0, 4.75, fz0 - 0.16, x1, 5.95, fz0 + 0.02, 'walnut', { collide: false, cast: false });
    B.box(x0 - 0.1, 5.95, fz0 - 0.3, x1 + 0.1, 6.25, fz0 + 0.05, 'giltSoft', { collide: false, cast: false });
    B.box(x0 + 5.5, 4.85, fz0 - 0.22, x1 - 5.5, 5.85, fz0 - 0.16, 'giltSoft', { collide: false, cast: false });
    signPlane(B, ['ESOPUS MOTOR SHOWROOM', 'NEW & USED MOTORCARS \u00b7 TRADE-INS TAKEN'], 31, 0.92, mid, 5.35, fz0 - 0.27, Math.PI, { bg: '#070b16', fg: '#ffd866' });
    // striped awning with a scalloped valance over the pavement side of the glass
    const awn = new THREE.MeshStandardMaterial({ map: stripeTex('#1f4f9a', '#ffffff'), roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.85 });
    awn.emissiveMap = awn.map;
    const ag = new THREE.PlaneGeometry(x1 - x0 - 1.2, 2.1); ag.rotateX(-Math.PI / 2 - 0.32); ag.translate(mid, 4.45, fz0 - 1.05);
    const am = new THREE.Mesh(ag, awn); am.castShadow = true; am.userData.zone = 'out'; B.extra.push(am);
    const vg = new THREE.PlaneGeometry(x1 - x0 - 1.2, 0.32); vg.translate(mid, 3.95, fz0 - 2.02);
    const vm = new THREE.Mesh(vg, awn); vm.userData.zone = 'out'; B.extra.push(vm);
    for (const x of [x0 + 0.8, mid, x1 - 0.8]) B.box(x - 0.03, 3.95, fz0 - 2.0, x + 0.03, 4.75, fz0, 'iron', { collide: false, cast: false });
    // side windows on the east and west walls, daylight onto the floor
    for (const sx of [x0, x1 - t]) for (const zz of [24, 30, 36]) B.box(sx + 0.05, 1.6, zz - 1.6, sx + t - 0.05, 4.3, zz + 1.6, 'window', { collide: false, cast: false });
    // ceiling lights: rows of pendants over the cars
    for (const lx of [742, 749, 755, 762, 769]) for (const lz of [25, 33]) {
      B.box(lx - 0.02, h - 0.9, lz - 0.02, lx + 0.02, h, lz + 0.02, 'iron', { collide: false, cast: false });
      B.box(lx - 0.45, h - 1.05, lz - 0.45, lx + 0.45, h - 0.9, lz + 0.45, 'lampGlow', { collide: false, cast: false });
    }
    for (const lx of [743, 755, 767]) B.light(lx, h - 1.2, 30, 0xfff0d8, 34, 18, S.key);
    // display plinths: low round turntables under the four cars in the row, a lit round dais for the Grand Sovereign
    for (const d of DISPLAY) {
      const big = d.id === 'sovereign', r = big ? 3.6 : 2.9;
      const g = new THREE.CylinderGeometry(r, r + 0.1, big ? 0.34 : 0.18, 40); g.translate(d.x, 0.08 + (big ? 0.17 : 0.09), d.z);
      B.addGeo(g, big ? 'walnut' : 'ashlar');
      const ring = new THREE.TorusGeometry(r - 0.05, 0.035, 8, 48); ring.rotateX(Math.PI / 2); ring.translate(d.x, 0.08 + (big ? 0.35 : 0.19), d.z); B.addGeo(ring, 'giltSoft', false);
      P.addCyl(d.x, d.z, r, 0, 0.3, 'plinth');
      // a brass rail on two posts in front of each plinth, and a framed placard
      const pz = d.z - r - 0.55;
      for (const dx of [-0.9, 0.9]) { B.box(d.x + dx - 0.03, 0.08, pz - 0.03, d.x + dx + 0.03, 0.95, pz + 0.03, brass, { collide: false }); }
      B.box(d.x - 0.95, 0.88, pz - 0.025, d.x + 0.95, 0.94, pz + 0.025, 'carpetRed', { collide: false, cast: false });
    }
    // the sales desk at the back, with a brass counter rail, a ledger and a lamp; office chairs behind
    B.box(748.6, 0.08, 38.2, 761.4, 1.12, 39.1, 'walnut', { tag: 'desk' });
    B.box(748.5, 1.12, 38.1, 761.5, 1.2, 39.2, 'marbleWall', { collide: false });
    B.box(748.6, 1.0, 38.16, 761.4, 1.06, 38.2, brass, { collide: false, cast: false });
    B.box(750.2, 1.2, 38.5, 750.8, 1.24, 38.9, 'white', { collide: false, cast: false });
    B.box(758.8, 1.2, 38.45, 759.0, 1.65, 38.65, brass, { collide: false, cast: false });
    B.box(758.55, 1.65, 38.3, 759.25, 1.9, 38.8, 'lampGlow', { collide: false, cast: false });
    for (const cx of [751.5, 758.5]) { B.box(cx - 0.3, 0.08, 39.6, cx + 0.3, 0.55, 40.2, 'woodDark', { collide: false }); B.box(cx - 0.3, 0.55, 40.1, cx + 0.3, 1.15, 40.2, 'woodDark', { collide: false }); }
    signPlane(B, ['SALES DESK'], 3.2, 0.5, 755, 3.3, z1 - t - 0.02, Math.PI, { size: 90 });
    // framed maker's plates along the back wall, a waiting bench and a plant by the door
    for (const [px, nm] of [[742, 'COACHWORKS OF THE REPUBLIC'], [768, 'TRADE-INS WELCOME']]) { B.box(px - 1.9, 2.2, z1 - t - 0.06, px + 1.9, 3.6, z1 - t - 0.02, 'giltSoft', { collide: false, cast: false }); signPlane(B, [nm], 3.6, 1.25, px, 2.9, z1 - t - 0.07, Math.PI, { bg: '#2a2016', size: 60 }); }
    B.box(738, 0.08, 20.5, 740.4, 0.52, 22.6, 'woodDark'); B.box(738, 0.52, 22.4, 738.12, 1.1, 22.6, 'woodDark', { collide: false });
    for (const px of [736.3 + 0, 773.6]) { B.box(px - 0.35, 0.08, 20.2, px + 0.35, 0.7, 20.9, 'walnut', { collide: false }); const s = new THREE.SphereGeometry(0.75, 10, 8); s.translate(px, 1.45, 20.55); B.addGeo(s, 'leaf'); }
    // a price board on an easel just inside the door
    B.box(760.2, 0.08, 21.2, 760.3, 1.9, 22.6, 'woodDark', { collide: false });
    const pb = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.12), new THREE.MeshStandardMaterial({ map: priceBoardTex([['Economy Sedan', '\u0192 1,200'], ['Town Coupe', '\u0192 2,400'], ['Touring Saloon', '\u0192 4,200'], ['Exec. Limousine', '\u0192 7,800']]), roughness: 0.8 }));
    pb.position.set(760.25, 1.35, 21.86); pb.rotation.set(-0.12, -Math.PI / 2, 0); pb.userData.zone = 'out'; B.extra.push(pb);
    // flagpoles with pennants on the forecourt
    for (const px of [x0 - 2.5, x1 + 1.5]) { B.box(px - 0.06, 0, 10.5, px + 0.06, 7.5, 10.62, 'white', { collide: false }); P.addCyl(px, 10.56, 0.12, 0, 7.5, 'pole'); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ color: px < mid ? 0x1f3a5f : 0xa8201c, side: THREE.DoubleSide, roughness: 0.8 })); f.position.set(px + 0.85, 7.0, 10.56); f.userData.zone = 'out'; B.extra.push(f); }

    B.room(S.key, 'The Esopus Motor Showroom', 'Motorcars on the River Road', x0, z0, x1, z1, -0.2, h, { indoor: true, reverb: 0.35, surface: 'marble', pri: 3 });
    for (const d of DISPLAY) B.spot({ kind: 'motorcar', car: d.id, x: d.x, y: 1.1, z: d.z - (d.id === 'sovereign' ? 3.6 : 2.9) - 1.0, r: 1.9, room: S.key, label: 'Look over the car' });
    B.spot({ kind: 'motordesk', x: 755, y: 1.1, z: 37.4, r: 2.2, room: S.key, label: 'The sales desk: buy, trade in or choose your car' });
    out.showroom = { ...S, delivery: DELIVERY };
  }

  // ================================================================ the Gas & Service Station
  {
    const S = STATION, { x0, x1 } = S;
    // forecourt
    B.box(x0 - 2, 0.0, 7.8, x1 + 2, 0.06, 31, 'concrete', { tag: 'walk', cast: false });
    B.box(x0 - 2, 0.0, 31, x1 + 2, 0.06, 40, 'pavers', { tag: 'walk', cast: false });
    // the canopy: a flat slab with a red band and an illuminated fascia, on four columns, strip lights beneath
    const cx0 = 798, cx1 = 822, cz0 = 16.5, cz1 = 23.5;
    B.box(cx0, 4.9, cz0, cx1, 5.5, cz1, canopyW, { collide: false });
    B.box(cx0 - 0.05, 4.95, cz0 - 0.05, cx1 + 0.05, 5.2, cz1 + 0.05, canopyR, { collide: false, cast: false });
    B.box(cx0 + 1.5, 5.5, cz0 + 0.8, cx1 - 1.5, 6.5, cz0 + 1.1, canopyW, { collide: false });
    B.box(cx0 + 1.5, 5.5, cz1 - 1.1, cx1 - 1.5, 6.5, cz1 - 0.8, canopyW, { collide: false });
    signPlane(B, ['RIVER ROAD GAS & SERVICE'], 20.4, 0.86, (cx0 + cx1) / 2, 6.0, cz0 + 0.78, Math.PI, { bg: '#a8201c', fg: '#fff3d6', size: 70, glow: true });
    signPlane(B, ['RIVER ROAD GAS & SERVICE'], 20.4, 0.86, (cx0 + cx1) / 2, 6.0, cz1 - 0.78, 0, { bg: '#a8201c', fg: '#fff3d6', size: 70, glow: true });
    for (const px of [800.5, 819.5]) for (const pz of [18.2, 21.8]) { B.box(px - 0.22, 0, pz - 0.22, px + 0.22, 4.9, pz + 0.22, cream, { tag: 'column' }); B.box(px - 0.26, 0, pz - 0.26, px + 0.26, 0.9, pz + 0.26, canopyR, { collide: false, cast: false }); }
    for (const lz of [18.6, 21.4]) B.box(cx0 + 1, 4.82, lz - 0.12, cx1 - 1, 4.9, lz + 0.12, 'lampGlow', { collide: false, cast: false });
    B.light(810, 4.6, 20, 0xfff4e0, 40, 16, 'motor:station');
    // pump islands and the vintage red & brass pumps with hoses and nozzles
    for (const iz of [0]) void iz;
    for (const isl of [[800.6, 803.4], [808.6, 811.4], [816.6, 819.4]]) B.box(isl[0], 0.06, 18.9, isl[1], 0.22, 21.1, 'concrete', { tag: 'walk' });
    for (const p of PUMPS) {
      B.box(p.x - 0.42, 0.22, p.z - 0.3, p.x + 0.42, 1.95, p.z + 0.3, redPump, { tag: 'pump' });
      B.box(p.x - 0.46, 1.95, p.z - 0.34, p.x + 0.46, 2.12, p.z + 0.34, brass, { collide: false, cast: false });
      const dome = new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, 0.55, 0.75); dome.translate(p.x, 2.12, p.z); B.addGeo(dome, brass);
      const globe = new THREE.SphereGeometry(0.2, 12, 10); globe.translate(p.x, 2.5, p.z); B.addGeo(globe, glowRed, false);
      B.box(p.x - 0.02, 2.2, p.z - 0.02, p.x + 0.02, 2.36, p.z + 0.02, brass, { collide: false, cast: false });
      for (const s of [-1, 1]) {
        B.box(p.x - 0.3, 1.18, p.z + s * 0.3, p.x + 0.3, 1.72, p.z + s * 0.315, 'white', { collide: false, cast: false });   // the dial face
        B.box(p.x - 0.3, 1.74, p.z + s * 0.3, p.x + 0.3, 1.9, p.z + s * 0.315, brass, { collide: false, cast: false });
        B.box(p.x + s * 0.42, 0.9, p.z - 0.06, p.x + s * 0.5, 1.25, p.z + 0.06, 'iron', { collide: false, cast: false });      // nozzle holster
        const hose = new THREE.TorusGeometry(0.32, 0.035, 6, 14, Math.PI); hose.rotateY(Math.PI / 2); hose.rotateZ(s > 0 ? 0 : Math.PI); hose.translate(p.x + s * 0.47, 0.95, p.z); B.addGeo(hose, 'black', false);
      }
      B.spot({ kind: 'fuelpump', x: p.x, y: 1.1, z: p.z - 1.25, r: 1.15, label: 'Fill up at the pump' });
      B.spot({ kind: 'fuelpump', x: p.x, y: 1.1, z: p.z + 1.25, r: 1.15, label: 'Fill up at the pump' });
    }
    // the station house: attendant's booth and the oil & tyre bay with a roller door
    const hx0 = 793, hx1 = 827, hz0 = 31, hz1 = 39.5, hh = 4.4;
    B.box(hx0, -0.1, hz0, hx1, 0.06, hz1, 'concrete', { tag: 'floor', cast: false });
    B.box(hx0, hh, hz0 - 0.3, hx1, hh + 0.4, hz1 + 0.3, 'roofSlate', { tag: 'ceil' });
    B.box(hx0, 0, hz1 - 0.3, hx1, hh, hz1, cream, { tag: 'wall' });
    B.box(hx0, 0, hz0, hx0 + 0.3, hh, hz1, cream, { tag: 'wall' });
    B.box(hx1 - 0.3, 0, hz0, hx1, hh, hz1, cream, { tag: 'wall' });
    // front wall: booth door and window on the left, open service bay on the right
    B.box(hx0, 0, hz0, 796.2, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(797.6, 0, hz0, 799.4, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(796.2, 3.0, hz0, 797.6, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(799.4, 0, hz0, 812, 0.9, hz0 + 0.3, cream, { tag: 'wall' }); B.box(799.4, 3.2, hz0, 812, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(799.4, 0.9, hz0 + 0.1, 812, 3.2, hz0 + 0.16, 'glass', { collide: false, cast: false }); B.box(799.4, 0.9, hz0, 812, 3.2, hz0 + 0.3, 'glass', { visible: false, tag: 'wall' });
    B.box(812, 0, hz0, 813, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(813, 3.6, hz0, 826, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(826, 0, hz0, hx1, hh, hz0 + 0.3, cream, { tag: 'wall' });
    B.box(813, 3.3, hz0 + 0.02, 826, 3.6, hz0 + 0.28, 'iron', { collide: false, cast: false });   // rolled-up roller door
    for (let y = 0.3; y < 3.3; y += 0.3) B.box(813, y, hz1 - 0.36, 826, y + 0.02, hz1 - 0.31, 'iron', { collide: false, cast: false });
    // red band round the house, fascia sign
    B.box(hx0 - 0.05, 3.75, hz0 - 0.08, hx1 + 0.05, 4.15, hz1 + 0.05, canopyR, { collide: false, cast: false });
    signPlane(B, ['OIL \u00b7 TYRES \u00b7 REPAIRS'], 12, 0.7, 819.5, 3.95, hz0 - 0.1, Math.PI, { bg: '#a8201c', fg: '#fff3d6', size: 80 });
    signPlane(B, ['ATTENDANT'], 3.4, 0.55, 805.7, 3.95, hz0 - 0.1, Math.PI, { bg: '#14231a', fg: '#f0dfb5', size: 80 });
    // inside the booth: counter, till, shelves of oil cans
    B.box(800.2, 0.06, 33.2, 811.2, 1.05, 33.9, 'woodDark', { tag: 'desk' }); B.box(800.1, 1.05, 33.1, 811.3, 1.12, 34.0, 'wood', { collide: false });
    B.box(809.6, 1.12, 33.3, 810.3, 1.5, 33.8, 'brass', { collide: false, cast: false });
    for (let y = 0.6; y < 3.0; y += 0.7) B.box(800, y, hz1 - 0.75, 811.4, y + 0.06, hz1 - 0.32, 'woodDark', { collide: false });
    for (let y = 0.66; y < 3.0; y += 0.7) for (let x = 800.3; x < 811.2; x += 0.55) { const can = new THREE.CylinderGeometry(0.14, 0.14, 0.42, 10); can.translate(x, y + 0.21, hz1 - 0.53); B.addGeo(can, (Math.round(x * 2 + y) % 2) ? redPump : 'giltSoft', false); }
    B.box(hx0 + 0.3, 0, 35.2, 812, hh, 35.4, cream, { tag: 'wall' });   // booth / bay partition, behind the counter
    // the bay: a lift with a car-sized platform, tool bench, stacked tyres, oil drums
    B.box(816.5, 0.06, 34.2, 822.5, 0.2, 36.4, 'iron', { tag: 'floor', cast: false });
    for (const px of [816.2, 822.8]) B.box(px - 0.15, 0.06, 35.1, px + 0.15, 3.2, 35.5, canopyR, { tag: 'column' });
    B.box(813.4, 0.06, hz1 - 1.0, 826, 0.95, hz1 - 0.35, 'woodDark');
    for (const [tx, tz] of [[824.6, 32.2], [814.2, 37.6]]) for (let k = 0; k < 4; k++) { const ty = new THREE.TorusGeometry(0.34, 0.13, 8, 18); ty.rotateX(Math.PI / 2); ty.translate(tx, 0.2 + k * 0.26, tz); B.addGeo(ty, 'black'); P.addCyl(tx, tz, 0.48, 0, 1.2, 'tyres'); }
    for (const dx of [823.8, 824.9]) { const dr = new THREE.CylinderGeometry(0.36, 0.36, 1.0, 14); dr.translate(dx, 0.56, 38.3); B.addGeo(dr, redPump); P.addCyl(dx, 38.3, 0.38, 0, 1.1, 'drum'); }
    B.light(805.7, 3.8, 34.5, 0xffe2b8, 18, 10, 'motor:booth'); B.light(819.5, 3.8, 35, 0xffe2b8, 22, 12, 'motor:bay');
    // the roadside price pylon
    B.box(828.2, 0, 10.2, 828.6, 6.6, 10.6, 'iron', { tag: 'column' });
    B.box(826.6, 5.0, 10.1, 830.2, 7.6, 10.7, cream, { collide: false });
    B.box(826.5, 7.6, 10.0, 830.3, 8.0, 10.8, canopyR, { collide: false });
    out.station = { ...S, pumps: PUMPS, priceSign: { x: 828.4, z: 10.1 } };
    B.room('motor:booth', 'River Road Gas & Service', 'The attendant\u2019s booth', hx0, hz0, 812, hz1, -0.1, hh, { indoor: true, reverb: 0.3, surface: 'stone', pri: 3 });
    B.room('motor:bay', 'River Road Gas & Service', 'Oil, tyres and repairs', 812, hz0, hx1, hz1, -0.1, hh, { indoor: true, reverb: 0.35, surface: 'stone', pri: 3 });
    B.spot({ kind: 'fuelpump', booth: true, x: 805.7, y: 1.1, z: 32.3, r: 1.8, label: 'The attendant: fill up and pay' });
  }
  return out;
}
