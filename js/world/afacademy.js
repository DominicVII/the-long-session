// The Air Force Academy: the third service academy, on open ground north of the Collegiate and Naval stadiums
// (site x 640..820, z -432..-340, clear of the canal at x 196..212 and the river at x 1080..1112; every footprint
// was checked against the built world's colliders). Modern, plain construction in pale stone, steel and glass:
// the Cadet Wing along the north edge, the academic hall along the south, the parade ground between them, the
// headquarters at the east end, and the academy's own stadium on the west, built to the plan of the other two.
import * as THREE from 'three';
import { signTexture } from './furniture.js';
import { buildAcademyStadium } from './collegeoffice.js';

export const AF = { x0: 726, x1: 820, z0: -432, z1: -340, gx: 773 };
export const AFSTAD = { x0: 640, x1: 714, z0: -420, z1: -348, cx: 677, cz: -384, cw: 11, cl: 5.5 };

function sign(B, text, w, h, x, y, z, ry, bg = '#2f5d94', fg = '#f2f4f7') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture([text], { w: 1024, h: Math.round(1024 * h / w), bg, fg, size: 64 }), roughness: 0.7 }));
  m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = 'out'; B.extra.push(m);
}
// a plain modern block: pale stone walls, a ribbon of glass on each floor, a flat roof with a parapet
function block(B, x0, z0, x1, z1, floors, face) {
  const h = floors * 3.6;
  B.box(x0, 0, z0, x1, h, z1, 'ashlar', { tag: 'wall' });
  B.box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.6, z1 + 0.2, 'concrete', { cast: true });
  // entrances: face lists the sides that get a door ('s' = +z face, 'n' = -z face, 'w' = -x face, 'e' = +x face).
  // The ground-floor glass stops either side of each door so no window runs through a doorway.
  const faces = face ? [].concat(face) : [];
  const nc = { collide: false, cast: false };
  const doorW = 2.6, doorH = 3.0;
  const entrance = (side, c) => {
    const out = side === 's' ? 1 : side === 'n' ? -1 : side === 'e' ? 1 : -1;
    const along = side === 's' || side === 'n';
    const f = side === 's' ? z1 : side === 'n' ? z0 : side === 'e' ? x1 : x0;
    const put = (a0, y0, d0, a1, y1, d1, m) => {   // a0..a1 along the wall, d0..d1 outward from the face
      const e0 = f + out * d0, e1 = f + out * d1, lo = Math.min(e0, e1), hi = Math.max(e0, e1);
      if (along) B.box(a0, y0, lo, a1, y1, hi, m, nc); else B.box(lo, y0, a0, hi, y1, a1, m, nc);
    };
    put(c - doorW / 2, 0, 0.005, c + doorW / 2, doorH, 0.06, 'iron');
    for (const s of [-1, 1]) put(c + s * doorW / 2, 0, 0.0, c + s * (doorW / 2 + 0.22), doorH + 0.22, 0.12, 'concrete');
    put(c - doorW / 2 - 0.22, doorH, 0.0, c + doorW / 2 + 0.22, doorH + 0.22, 0.12, 'concrete');
    put(c - 0.03, 0.1, 0.06, c + 0.03, doorH - 0.1, 0.075, 'concrete');   // the meeting stile of the double door
    for (const s of [-1, 1]) put(c + s * 0.18 - 0.02, 1.2, 0.06, c + s * 0.18 + 0.02, 1.9, 0.09, 'white');   // pull handles
    // glass transom over the door, and a canopy on two posts
    put(c - doorW / 2, doorH + 0.3, 0.01, c + doorW / 2, doorH + 0.55 + 0.6, 0.05, 'window');
    put(c - doorW / 2 - 1.0, doorH + 1.25, 0.0, c + doorW / 2 + 1.0, doorH + 1.45, 2.2, 'concrete');
    for (const s of [-1, 1]) put(c + s * (doorW / 2 + 0.8) - 0.08, 0, 1.9, c + s * (doorW / 2 + 0.8) + 0.08, doorH + 1.25, 2.06, 'iron');
    put(c - doorW / 2 - 1.2, 0, 0.0, c + doorW / 2 + 1.2, 0.1, 2.6, 'concrete');
  };
  const doorsOn = (side) => faces.filter((d) => d.side === side);
  for (let f = 0; f < floors; f++) {
    const y = f * 3.6 + 1.1;
    for (const side of ['s', 'n']) {
      const zf0 = side === 's' ? z1 + 0.01 : z0 - 0.05, zf1 = side === 's' ? z1 + 0.05 : z0 - 0.01;
      const cuts = f === 0 ? doorsOn(side).map((d) => [d.at - doorW / 2 - 0.5, d.at + doorW / 2 + 0.5]) : [];
      let segs = [[x0 + 1, x1 - 1]];
      for (const [a, b] of cuts) segs = segs.flatMap(([s0, s1]) => (b <= s0 || a >= s1) ? [[s0, s1]] : [[s0, Math.max(s0, a)], [Math.min(s1, b), s1]]).filter(([s0, s1]) => s1 - s0 > 0.6);
      for (const [s0, s1] of segs) B.box(s0, y, zf0, s1, y + 1.6, zf1, 'window', nc);
      // mullions between the panes of the ribbon
      for (let x = x0 + 3; x < x1 - 2; x += 2.4) if (!cuts.some(([a, b]) => x > a - 0.1 && x < b + 0.1)) B.box(x - 0.05, y, zf0 - 0.01, x + 0.05, y + 1.6, zf1 + 0.01, 'concrete', nc);
    }
  }
  // a darker base course and a parapet coping line
  B.box(x0 - 0.06, 0, z0 - 0.06, x1 + 0.06, 0.5, z1 + 0.06, 'concrete', nc);
  for (const d of faces) entrance(d.side, d.at);
  return h;
}

export function buildAirForceAcademy(B, out) {
  const { x0, x1, z0, z1, gx } = AF;
  // the grounds: one level lawn with a stone perimeter kerb, and the gate walk south to the campus road
  B.box(x0, -0.3, z0, x1, 0.06, z1, 'grass', { tag: 'ground', cast: false });
  B.box(gx - 3, -0.3, z1, gx + 3, 0.08, -300, 'pavers', { tag: 'walk', cast: false });
  for (const sx of [-1, 1]) B.box(gx + sx * 4 - 0.5, 0, z1 - 0.5, gx + sx * 4 + 0.5, 5.5, z1 + 0.5, 'ashlar', { tag: 'wall' });
  sign(B, 'AIR FORCE ACADEMY', 7.5, 0.9, gx, 4.8, z1 + 0.52, 0);
  // the Cadet Wing: four storeys along the north edge, 90 m long
  block(B, x0 + 2, z0 + 1, x1 - 2, z0 + 13, 4, [{ side: 's', at: gx }]);
  sign(B, 'CADET WING', 8, 0.8, gx, 15.2, z0 + 13.06, 0);
  // the academic hall: three storeys along the south edge, with a 6 m passage through its centre to the gate
  block(B, x0 + 2, z1 - 14, gx - 3, z1 - 2, 3, [{ side: 'n', at: gx - 12 }, { side: 's', at: gx - 12 }]); block(B, gx + 3, z1 - 14, x1 - 2, z1 - 2, 3, [{ side: 'n', at: gx + 12 }, { side: 's', at: gx + 12 }]);
  B.box(gx - 3, 3.6, z1 - 14, gx + 3, 10.8, z1 - 2, 'ashlar', { tag: 'wall' });
  sign(B, 'ACADEMIC HALL', 7, 0.7, gx, 4.6, z1 - 14.06, Math.PI);
  // the headquarters at the east end, two storeys, entered from the parade ground
  block(B, x1 - 18, z0 + 17, x1 - 2, z1 - 18, 2, [{ side: 'w', at: (z0 + z1) / 2 }]);
  sign(B, 'HEADQUARTERS', 6, 0.7, x1 - 18.06, 5.2, (z0 + z1) / 2, -Math.PI / 2);
  // the parade ground between them, and the flagstaff on its centre line
  B.box(x0 + 4, 0, z0 + 17, x1 - 22, 0.1, z1 - 18, 'pavers', { tag: 'walk', cast: false });
  B.box(gx - 0.12, 0, (z0 + z1) / 2 - 0.12, gx + 0.12, 18, (z0 + z1) / 2 + 0.12, 'iron', { tag: 'wall' });
  // benches along the parade ground's south edge, 4 m apart, each one a seat
  for (let x = x0 + 8; x <= x1 - 26; x += 4) {
    B.box(x - 0.9, 0.42, z1 - 19.2, x + 0.9, 0.48, z1 - 18.7, 'woodDark', { collide: false });
    B.phys.addBox(x - 0.9, 0, z1 - 19.2, x + 0.9, 0.5, z1 - 18.7, 'bench');
    B.seat(x - 0.45, 0.46, z1 - 18.95, Math.PI, 'af:grounds', 'bench'); B.seat(x + 0.45, 0.46, z1 - 18.95, Math.PI, 'af:grounds', 'bench');
  }
  B.room('af:grounds', 'The Air Force Academy', 'The parade ground', x0, z0, x1, z1, -1, 40, { indoor: false, reverb: 0.1, surface: 'stone', pri: 1 });
  // the academy's own stadium on the west
  try { const o = buildAcademyStadium(B, out, AFSTAD, 'af'); out.airStadBoard = o.board; out.airNet = o.net; } catch (e) { console.warn('air stadium', e); }
  B.room('af:stadium', 'The Air Force Academy Stadium', 'The Aviators at home', AFSTAD.x0, AFSTAD.z0, AFSTAD.x1, AFSTAD.z1, -1, 30, { indoor: false, reverb: 0.1, surface: 'concrete', pri: 2 });
  B.box(AFSTAD.x1, -0.3, AFSTAD.cz - 3, x0, 0.08, AFSTAD.cz + 3, 'pavers', { tag: 'walk', cast: false });
  out.airAcademy = AF;
}
