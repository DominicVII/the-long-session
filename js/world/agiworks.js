// What the research builds, standing in the world: monuments, discovery stones, compute annexes, fellows' houses and
// the works that come out of it. Each is placed once, on open ground (never over a road, a walk or a wall), where its
// state's town is; the site is kept in the save so it stands in the same place when you come back.
import * as THREE from 'three';
import { agiOf, agiDay, HOME } from '../game/agi.js';
import { builtCities } from '../game/cities.js';
import { bus } from '../util.js';

const BUILT = new Map();   // work id -> group
const FOOT = { monument: [6, 6], plaque: [2.6, 1.6], annex: [12, 9], housing: [14, 8], enterprise: [14, 10] };
// open ground to try, in order: the Capitol's lawns first; in a state town, the land around it
const HOME_SPOTS = [[62, -54], [92, -56], [122, -54], [62, 56], [92, 58], [122, 56], [148, -30], [148, 30], [-30, -108], [0, -108], [30, -108], [62, -108], [92, -108], [122, -108], [-30, 112], [0, 112], [30, 112], [62, 112], [92, 112], [122, 112], [-95, -40], [-95, 0], [-95, 40], [-120, -90], [-120, 90], [180, -60], [180, 60], [180, -100], [180, 100], [210, -90], [210, 90]];

// when the near lawns are full, the open country north and south of them
for (let r = 140; r <= 270; r += 22) for (let x = -200; x <= 280; x += 24) HOME_SPOTS.push([x, -r], [x, r]);

const mat = (G, k, fallback) => G.M?.[k] || new THREE.MeshStandardMaterial({ color: fallback, roughness: 0.8 });
function sign(text, sub, w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d');
  x.fillStyle = '#3b2a14'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#d9b25f'; x.lineWidth = 10; x.strokeRect(8, 8, c.width - 16, c.height - 16);
  x.fillStyle = '#f3dfa8'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = Math.min(52, c.height * 0.3); x.font = `bold ${size}px Georgia, serif`; while (x.measureText(text).width > c.width - 50 && size > 16) { size -= 2; x.font = `bold ${size}px Georgia, serif`; }
  x.fillText(text, c.width / 2, c.height * (sub ? 0.4 : 0.5));
  if (sub) { let s2 = Math.min(30, c.height * 0.17); x.font = `${s2}px Georgia, serif`; while (x.measureText(sub).width > c.width - 50 && s2 > 12) { s2 -= 1; x.font = `${s2}px Georgia, serif`; } x.fillText(sub, c.width / 2, c.height * 0.72); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.45, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 }));
}
const box = (g, m, w, h, d, x, y, z) => { const geo = new THREE.BoxGeometry(w, h, d); const uv = geo.attributes.uv, n = geo.attributes.normal; for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); uv.setXY(i, uv.getX(i) * (nx > 0.5 ? d : w) / 2, uv.getY(i) * (ny > 0.5 ? d : h) / 2); } const o = new THREE.Mesh(geo, m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };

// every shape faces +z; returns the solid boxes to collide with, in local coordinates
function shape(G, w) {
  const g = new THREE.Group(), solid = [], stone = mat(G, 'ashlar', 0xbfb8a8), bronze = mat(G, 'bronze', 0x8a6a30), iron = mat(G, 'iron', 0x222428), brick = mat(G, 'brick', 0x8a4b38), slate = mat(G, 'slate', 0x3c4248), wood = mat(G, 'woodDark', 0x3a281a), concrete = mat(G, 'concrete', 0x9a9a96);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2a38, metalness: 0.6, roughness: 0.15, emissive: w.sealed ? 0x000000 : 0x3a78a8, emissiveIntensity: 0.55 });
  const plate = (y, z, W, H, sub = `Day ${w.d}`) => { const s = sign(w.title, w.sealed ? 'SEALED BY STATUTE' : sub, W, H); s.position.set(0, y, z); g.add(s); };
  const solidBox = (x0, z0, x1, z1, y1) => solid.push([x0, 0, z0, x1, y1, z1]);
  if (w.kind === 'monument') {
    box(g, stone, 5, 0.3, 5, 0, 0, 0); box(g, stone, 3.8, 0.3, 3.8, 0, 0.3, 0); box(g, stone, 1.8, 2.2, 1.8, 0, 0.6, 0); box(g, stone, 2.1, 0.22, 2.1, 0, 2.8, 0);
    const ring = (r, rx, ry) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 14, 72), bronze); t.position.set(0, 4.7, 0); t.rotation.set(rx, ry, 0); t.castShadow = true; g.add(t); };
    if (w.title.includes('Ouroboros')) { const k = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.17, 160, 18, 2, 3), bronze); k.position.set(0, 4.6, 0); k.castShadow = true; g.add(k); }
    else if (w.title.includes('Question')) { ring(1.5, 0, 0); ring(1.15, Math.PI / 2, 0); ring(0.8, 0, Math.PI / 2); }
    else { ring(1.35, 0, 0); ring(1.35, 0, Math.PI / 3); ring(1.35, 0, -Math.PI / 3); }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), new THREE.MeshStandardMaterial({ color: 0xf6e2a8, emissive: 0xf0c060, emissiveIntensity: 0.9, roughness: 0.3 })); orb.position.set(0, 4.7, 0); g.add(orb);
    plate(1.75, 0.92, 1.66, 0.9); solidBox(-2.5, -2.5, 2.5, 2.5, 0.6); solidBox(-0.9, -0.9, 0.9, 0.9, 3);
  } else if (w.kind === 'plaque') {
    box(g, stone, 2.2, 0.25, 0.9, 0, 0, 0); box(g, stone, 1.8, 1.5, 0.4, 0, 0.25, 0); box(g, stone, 2, 0.16, 0.55, 0, 1.75, 0);
    plate(1.05, 0.21, 1.6, 1.0); solidBox(-1.1, -0.45, 1.1, 0.45, 1.9);
  } else if (w.kind === 'annex') {
    box(g, concrete, 11, 0.25, 8, 0, 0, 0); box(g, brick, 10, 4.2, 7, 0, 0.25, 0); box(g, slate, 10.4, 0.35, 7.4, 0, 4.45, 0);
    for (let i = -3; i <= 3; i++) if (i) { box(g, glass, 0.85, 2.2, 0.08, i * 1.35, 1.2, 3.52); box(g, stone, 1.05, 0.14, 0.2, i * 1.35, 3.42, 3.56); }
    box(g, wood, 1.1, 2.5, 0.12, 0, 0.25, 3.52);
    for (let i = -1; i <= 1; i++) { box(g, iron, 2.2, 0.9, 2.4, i * 3, 4.8, -0.8); const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.18, 20), concrete); fan.position.set(i * 3, 5.78, -0.8); g.add(fan); }
    plate(3.95, 3.66, 6.2, 0.75, `Day ${w.d} \u00b7 research racks`); solidBox(-5, -3.5, 5, 3.5, 4.8);
  } else if (w.kind === 'housing') {
    for (const ox of [-4.4, 0, 4.4]) { box(g, brick, 3.9, 3.1, 5, ox, 0, -0.5); const roof = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.7, 4), slate); roof.position.set(ox, 3.95, -0.5); roof.rotation.y = Math.PI / 4; roof.scale.z = 1.15; roof.castShadow = true; g.add(roof); box(g, wood, 0.9, 2.1, 0.1, ox - 0.9, 0, 2.02); box(g, glass, 1.2, 1.2, 0.08, ox + 0.8, 1, 2.02); box(g, stone, 0.5, 1.2, 0.5, ox + 1.1, 3.6, -1.6); solidBox(ox - 1.95, -3, ox + 1.95, 2, 3.1); }
    plate(2.65, 2.1, 3, 0.6);
  } else {
    box(g, concrete, 13, 0.25, 9, 0, 0, 0); box(g, brick, 12, 5, 8, 0, 0.25, 0); box(g, slate, 12.4, 0.35, 8.4, 0, 5.25, 0);
    for (let i = -4; i <= 4; i += 2) if (i) box(g, glass, 1.4, 2.6, 0.08, i * 1.25, 1.4, 4.02);
    box(g, wood, 2.2, 3, 0.12, 0, 0.25, 4.02); const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 6, 18), brick); stack.position.set(4.6, 8.4, -2.4); stack.castShadow = true; g.add(stack);
    plate(4.6, 4.16, 6.5, 0.8); solidBox(-6, -4, 6, 4, 5.6);
  }
  return { g, solid };
}

// open ground: nothing but ground colliders (no road, walk, water, wall or tree) under or above the footprint
const tmp = [];
function open(G, x, z, hw, hd) {
  G.phys.query(x - hw - 1, z - hd - 1, x + hw + 1, z + hd + 1, tmp);
  if (tmp.some((c) => c.tag !== 'ground' && (c.y1 > 0.05 || /road|walk|water/.test(c.tag)) && c.y0 < 8)) return false;
  return !(G.city?.trees || []).some((t) => Math.abs(t.x - x) < hw + 1.5 && Math.abs(t.z - z) < hd + 1.5);
}
function findSite(G, w, a) {
  const [fw, fd] = FOOT[w.kind] || [6, 6];
  let cands, tag;
  if (w.state === HOME) cands = HOME_SPOTS;
  else {
    const C = builtCities().get(w.state); if (!C) return null;
    const sp = G.director?.spots.find((s) => s.room === 'city:' + w.state); if (!sp) return null;
    const cx = C.O?.x ?? sp.x, cz = C.O?.z ?? sp.z, b = C.T?.bounds; cands = [];
    for (let r = 14; r <= 240; r += 16) for (let k = 0; k < 16; k++) { const px = Math.round(cx + Math.cos(k * Math.PI / 8) * r), pz = Math.round(cz + Math.sin(k * Math.PI / 8) * r); if (!(b && pz > b.z1 + 16 && Math.abs(px - cx) < 80)) cands.push([px, pz]); }   // the League ground stands south
    tag = 'city:' + w.state;
  }
  for (const [x, z] of cands) {
    if (a.works.some((o) => o !== w && o.site && o.state === w.state && Math.hypot(o.site.x - x, o.site.z - z) < (fw + (FOOT[o.kind]?.[0] || 6)) / 2 + 2)) continue;
    const y = G.phys.groundAt(x, z, 3); if (y < -0.5 || y > 1) continue;
    if (!open(G, x, z, fw / 2, fd / 2)) continue;
    const face = w.state === HOME ? (Math.abs(z) > 40 ? (z < 0 ? 0 : Math.PI) : (x > 60 ? -Math.PI / 2 : Math.PI / 2)) : 0;
    return { x, y: +y.toFixed(2), z, ry: face, room: tag || null };
  }
  return null;
}

export function placeWork(G, w) {
  if (BUILT.has(w.id)) return BUILT.get(w.id);
  const a = agiOf(G);
  if (!w.site) { w.site = findSite(G, w, a); if (!w.site) return null; }
  const { x, y, z, ry } = w.site, { g, solid } = shape(G, w);
  g.position.set(x, y, z); g.rotation.y = ry; g.name = 'agi:' + w.kind + ':' + w.id; G.scene.add(g); g.updateMatrixWorld(true);
  const c = Math.cos(ry), s = Math.sin(ry), cols = [];
  for (const [x0, y0, z0, x1, y1, z1] of solid) { const px = [x0 * c + z0 * s, x1 * c + z1 * s], pz = [-x0 * s + z0 * c, -x1 * s + z1 * c]; cols.push(G.phys.addBox(x + px[0], y + y0, z + pz[0], x + px[1], y + y1, z + pz[1], 'agiwork')); }
  const [, fd] = FOOT[w.kind] || [6, 6], d = fd / 2 + 1;
  const spot = { kind: 'agiwork', id: w.id, x: x + s * d, y: y + 1.1, z: z + c * d, r: 2.6, label: 'Read: ' + w.title };
  G.director?.spots.push(spot);
  if (G.zones) G.zones.zoneOut.push(g);
  g.userData = { work: w.id, cols, spot }; BUILT.set(w.id, g);
  return g;
}
function rebuild(G, w) {
  const g = BUILT.get(w.id);
  if (g) { G.scene.remove(g); g.userData.cols.forEach((c) => { c.on = false; }); const i = G.director?.spots.indexOf(g.userData.spot); if (i >= 0) G.director.spots.splice(i, 1); const j = G.zones?.zoneOut.indexOf(g); if (j >= 0) G.zones.zoneOut.splice(j, 1); g.traverse((o) => o.geometry?.dispose()); BUILT.delete(w.id); }
  return placeWork(G, w);
}
export function placeAll(G) { for (const w of agiOf(G).works) try { placeWork(G, w); } catch (e) { console.warn('agi work', w.id, e); } }
export const standing = () => BUILT;

export function readWork(G, id) {
  const w = agiOf(G).works.find((x) => x.id === id); if (!w) return;
  return G.ui.say({ name: w.title, role: `${w.state} \u00b7 day ${w.d}`, line: w.text });
}

export function startAgiWorks(G) {
  bus.on('agiwork', (w) => { try { rebuild(G, w); } catch (e) { console.warn('agi work', w.id, e); } });
  let career = null, t = 0;
  G.tickers.push(() => {
    if (!G.career) return;
    if (G.career !== career) { career = G.career; try { agiDay(G); placeAll(G); } catch (e) { console.warn('research', e); } return; }
    // a state town is built when you first go there; its works rise then
    if (++t % 90 === 0 && agiOf(G).works.some((q) => !BUILT.has(q.id) && builtCities().has(q.state))) placeAll(G);
  });
}
