// The Sovereign's Capitol Residence: private living quarters on the upper floor of the Executive Wing, above
// the Sovereign's Office, the Cabinet Room and the Staff Room. Whoever holds the Sovereign office lives here:
// a sitting room with a working television, a bedroom with a bed to turn in for the night, a study with a
// writing desk, and the personal staff who attend the residence as the Sovereign's Capitol home.
import * as THREE from 'three';
import { G, signTexture } from './furniture.js';
import { FG } from './furnish.js';

export const QY = 11.0;   // the residence floor, above the Executive Wing ceilings and under the roof (16)

export function buildSovereignQuarters(B, opt = {}) {
  const P = B.phys, Y = QY, out = { y: Y };
  B.zone = 'in';
  const sign = (t, x, y, z, ry, w = 0.7, h = 0.3, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(t, { w: 512, h: Math.round(512 * h / w), size: o.size || 64, bg: o.bg || '#2a1c10', fg: o.fg || '#e8cf96' }), roughness: 0.45, metalness: 0.15 }));
    m.position.set(x, y, z); m.rotation.y = ry; B.extra.push(m); return m;
  };
  const chand = (x, z, room, s = 0.75) => { B.instance('chFrame', G.chandelierFrame, 'brass', x, Y + 4.2 - 1.4 * s, z, 0, s, s, s, false); B.instance('chBulbs', G.chandelierBulbs, 'lampGlow', x, Y + 4.2 - 1.4 * s, z, 0, s, s, s, false); B.light(x, Y + 3.0, z, 0xffd6a0, 22, 14, room); };
  const sconce = (x, y, z, ry) => B.instance('sconce', G.sconce, 'brass', x, y, z, ry, 1, 1, 1, false);
  const X0 = -50, X1 = -28, Z0 = -26, Z1 = 26, H = 4.2;
  const style = { floor: 'parquetV', ceiling: 'ceiling', wainscot: 'creamWall', cornice: 'giltSoft', trim: 'woodDark' };

  // ---- the sitting room (middle): the stair door in the west wall, sofas, the television
  B.roomShell(X0, -8, X1, 8, Y, H, 'creamWall', { w: [D2(-3.2)], n: [D2(-44, 1.6)], s: [D2(-34, 1.6)] }, style);
  B.room('sovres', "The Sovereign's Residence", 'Capitol living quarters \u00b7 sitting room', X0, -8, X1, 8, Y - 0.5, Y + H, { reverb: 0.25, surface: 'wood', pri: 2 });
  // the private stair: a closed oak door; the stair itself is kept by the household (a spot carries you up or down)
  B.box(X0 + 0.4, Y, -4.3, X0 + 0.46, Y + 2.9, -2.1, 'woodDark', { collide: false });
  B.box(X0 + 0.46, Y + 1.0, -3.0, X0 + 0.5, Y + 1.1, -2.85, 'brass', { collide: false, cast: false });
  sign(['PRIVATE STAIR', 'Down to the Office'], X0 + 0.48, Y + 3.2, -3.2, Math.PI / 2, 1.6, 0.42);
  B.spot({ kind: 'sovstair', x: X0 + 1.3, y: Y + 1.0, z: -3.2, r: 2.0, room: 'sovres', label: 'Take the private stair down to the Sovereign\u2019s Office', to: 'down' });
  out.landing = { x: X0 + 2.4, y: Y, z: -3.2, yaw: -Math.PI / 2 };
  B.box(-46.5, Y + 0.004, -6.8, -31, Y + 0.014, 6.8, 'carpetRed', { collide: false, cast: false });
  B.box(-45.8, Y + 0.015, -6.1, -31.7, Y + 0.022, 6.1, 'carpetBlue', { collide: false, cast: false });
  for (const z of [-2.4, 2.4]) { B.instance('sofa', G.sofa, 'fabricBlue', -38.5, Y, z, z < 0 ? 0 : Math.PI); P.addBox(-39.6, Y, z - 0.45, -37.4, Y + 0.8, z + 0.45, 'sofa'); }
  B.instance('armchair', G.armchair, 'leather', -35.2, Y, -4.4, Math.PI * 0.8); P.addCyl(-35.2, -4.4, 0.5, Y, Y + 0.9, 'chair');
  B.box(-38.9, Y + 0.42, -0.7, -38.1, Y + 0.48, 0.7, 'walnut', { collide: false }); P.addBox(-38.9, Y, -0.7, -38.1, Y + 0.48, 0.7, 'table');
  // the television: a walnut console facing the sofas, wired to the evening news and the League channel
  { const tx = -31.6, tz = 0;
    for (const dz of [-0.5, 0.5]) B.box(tx - 0.2, Y, tz + dz - 0.03, tx + 0.2, Y + 0.3, tz + dz + 0.03, 'woodDark', { collide: false });
    B.box(tx - 0.3, Y + 0.3, tz - 0.75, tx + 0.3, Y + 1.25, tz + 0.75, 'walnut'); P.addBox(tx - 0.32, Y, tz - 0.77, tx + 0.32, Y + 1.25, tz + 0.77, 'tv');
    B.box(tx - 0.315, Y + 0.42, tz - 0.62, tx - 0.3, Y + 1.13, tz + 0.36, 'black', { collide: false, cast: false });
    B.box(tx - 0.322, Y + 0.47, tz - 0.57, tx - 0.315, Y + 1.08, tz + 0.31, 'glass', { collide: false, cast: false });
    B.box(tx - 0.315, Y + 0.42, tz + 0.42, tx - 0.3, Y + 1.13, tz + 0.68, 'burlap', { collide: false, cast: false });
    B.spot({ kind: 'tv', x: tx - 1.2, y: Y + 0.9, z: tz, r: 2.6, room: 'sovres', label: 'Turn on the television' });
    out.tv = { x: tx, y: Y, z: tz };
  }
  // a fireplace on the east wall side, bookcases, plants
  B.box(X1 - 0.8, Y, 4.6, X1 - 0.4, Y + 1.3, 7.2, 'marbleWall'); B.box(X1 - 0.82, Y + 0.15, 5.0, X1 - 0.78, Y + 1.0, 6.8, 'black', { collide: false, cast: false });
  B.light(X1 - 1.2, Y + 0.6, 5.9, 0xff8a3a, 7, 6, 'sovres');
  B.instance('shelf', G.shelf, 'woodDark', -41, Y, 7.55, Math.PI); B.instance('books', G.books, 'fabricRed', -41, Y, 7.55, Math.PI); P.addBox(-41.9, Y, 7.2, -40.1, Y + 2.3, 7.6, 'shelf');
  chand(-38.5, 0, 'sovres', 0.85);
  for (const z of [-6.5, 6.5]) sconce(-46, Y + 2.6, z > 0 ? 7.55 : -7.55, z > 0 ? Math.PI : 0);

  // ---- the bedroom (north)
  B.roomShell(X0, Z0, X1, -8, Y, H, 'plasterSage', { s: [D2(-44, 1.6)] }, { ...style, floor: 'woodFloor' });
  B.room('sovbed', "The Sovereign's Bedroom", 'Capitol living quarters', X0, Z0, X1, -8, Y - 0.5, Y + H, { reverb: 0.2, surface: 'wood', pri: 2 });
  { const bx0 = -43.2, bx1 = -39.2, bz1 = Z0 + 0.45, bz0 = bz1 + 0.0;
    B.box(bx0, Y, bz1, bx1, Y + 0.5, bz1 + 2.3, 'woodDark');                       // bed frame
    B.box(bx0 + 0.06, Y + 0.5, bz1 + 0.06, bx1 - 0.06, Y + 0.66, bz1 + 2.24, 'white');  // mattress
    B.box(bx0 + 0.06, Y + 0.66, bz1 + 0.8, bx1 - 0.06, Y + 0.72, bz1 + 2.24, 'fabricBlue');  // coverlet
    B.instance('fpillow', FG.pillow, 'white', bx0 + 0.95, Y + 0.66, bz1 + 0.4); B.instance('fpillow2', FG.pillow, 'white', bx1 - 0.95, Y + 0.66, bz1 + 0.4);
    B.box(bx0 - 0.05, Y, bz1 - 0.05, bx1 + 0.05, Y + 1.7, bz1 + 0.06, 'walnut', { collide: false });   // headboard
    P.addBox(bx0, Y, bz1, bx1, Y + 0.72, bz1 + 2.3, 'bed');
    for (const x of [bx0 - 0.7, bx1 + 0.7]) { B.box(x - 0.3, Y, bz1, x + 0.3, Y + 0.62, bz1 + 0.55, 'woodDark'); B.instance('lampBase', FG.lampBase, 'brass', x, Y + 0.62, bz1 + 0.28, 0, 1, 1, 1, false); B.instance('lampShade', FG.lampShade, 'lampGlow', x, Y + 0.62, bz1 + 0.28, 0, 1, 1, 1, false); P.addBox(x - 0.3, Y, bz1, x + 0.3, Y + 0.62, bz1 + 0.55, 'table'); }
    B.light(-41.2, Y + 1.6, bz1 + 0.6, 0xffd6a0, 5, 6, 'sovbed');
    B.spot({ kind: 'bed', x: -41.2, y: Y + 0.7, z: bz1 + 2.9, r: 2.3, room: 'sovbed', label: 'Turn in for the night' });
    out.bed = { x: -41.2, y: Y, z: bz1 + 1.2 };
  }
  B.instance('dresser', FG.dresser, 'walnut', -48.9, Y, -17, Math.PI / 2); P.addBox(-49.2, Y, -17.7, -48.6, Y + 0.9, -16.3, 'dresser');
  // wardrobe: warm grained wood, framed doors on the two faces toward the room
  B.box(-30.2, Y, -24.8, -28.5, Y + 2.3, -22.6, 'wood'); P.addBox(-30.2, Y, -24.8, -28.5, Y + 2.3, -22.6, 'wardrobe');
  { const nc = { collide: false, cast: false };
    B.box(-30.25, Y + 2.3, -24.85, -28.5, Y + 2.38, -22.55, 'woodPanel', nc);       // cornice
    B.box(-30.24, Y, -24.84, -28.5, Y + 0.1, -22.56, 'woodDark', nc);               // plinth
    for (const z of [-24.7, -23.66, -22.72]) {
      const z1 = z === -24.7 ? -23.74 : z === -23.66 ? -22.72 : null; if (z1 == null) continue;
      B.box(-30.225, Y + 0.2, z, -30.2, Y + 2.18, z1, 'woodPanel', nc);
    }
    for (const x of [-30.1, -29.31]) B.box(x, Y + 0.2, -22.6, x + (x === -30.1 ? 0.75 : 0.71), Y + 2.18, -22.575, 'woodPanel', nc);
    for (const z of [-23.82, -23.58]) B.box(-30.26, Y + 1.0, z - 0.015, -30.225, Y + 1.22, z + 0.015, 'brass', nc);
    for (const x of [-29.42, -29.24]) B.box(x - 0.015, Y + 1.0, -22.575, x + 0.015, Y + 1.22, -22.54, 'brass', nc);
  }
  B.spot({ kind: 'wardrobe', x: -30.6, y: Y + 1.0, z: -23.7, r: 1.8, room: 'sovbed', label: 'The wardrobe' });
  B.instance('armchair', G.armchair, 'leather', -33.5, Y, -12.5, Math.PI * 0.25); P.addCyl(-33.5, -12.5, 0.5, Y, Y + 0.9, 'chair');
  B.box(-46, Y + 0.004, -23.5, -35, Y + 0.014, -11, 'carpetRed', { collide: false, cast: false });
  for (const x of [-45, -37]) B.box(x - 1.0, Y + 1.1, Z0 + 0.41, x + 1.0, Y + 3.2, Z0 + 0.44, 'window', { collide: false, cast: false });
  B.instance('frame', G.frame, 'gold', -28.45, Y + 2.3, -16, -Math.PI / 2); B.instance('canvas', G.canvas, 'paint', -28.47, Y + 2.3, -16, -Math.PI / 2);
  chand(-40, -17, 'sovbed', 0.65);
  B.light(-34, Y + 3.0, -20, 0xffd6a0, 8, 8, 'sovbed');

  // ---- the study (south)
  B.roomShell(X0, 8, X1, Z1, Y, H, 'plasterBlue', { n: [D2(-34, 1.6)] }, { ...style, floor: 'woodFloor' });
  B.room('sovstudy', "The Sovereign's Study", 'Capitol living quarters', X0, 8, X1, Z1, Y - 0.5, Y + H, { reverb: 0.2, surface: 'wood', pri: 2 });
  B.instance('desk', G.desk, 'woodDark', -40, Y, 21.5, 0); B.instance('chair', G.chair, 'leather', -40, Y, 22.12, 0);
  P.addBox(-40.9, Y, 21.05, -39.1, Y + 0.8, 21.95, 'desk');
  B.box(-40.6, Y + 0.8, 21.3, -39.9, Y + 0.82, 21.7, 'paper', { collide: false, cast: false }); B.box(-39.8, Y + 0.8, 21.35, -39.4, Y + 0.83, 21.62, 'paper', { collide: false, cast: false });
  B.instance('lampBase', FG.lampBase, 'brass', -39.3, Y + 0.8, 21.7, 0, 1, 1, 1, false); B.instance('lampShade', FG.lampShade, 'lampGlow', -39.3, Y + 0.8, 21.7, 0, 1, 1, 1, false);
  B.spot({ kind: 'sovdesk', x: -40, y: Y + 0.9, z: 20.4, r: 2.2, room: 'sovstudy', label: 'Sit at the study desk' });
  out.studyDesk = { x: -40, y: Y, z: 21.5 };
  for (const x of [-47.5, -44.5]) B.instance('chair', G.chair, 'leather', x, Y, 18.6, Math.PI);
  for (const x of [-46.5, -42.5, -37.5, -33.5]) { B.instance('shelf', G.shelf, 'woodDark', x, Y, Z1 - 0.45, Math.PI); B.instance('books', G.books, x % 2 ? 'fabricBlue' : 'fabricRed', x, Y, Z1 - 0.45, Math.PI); P.addBox(x - 0.9, Y, Z1 - 0.8, x + 0.9, Y + 2.3, Z1 - 0.4, 'shelf'); }
  B.instance('globe', FG.globe, 'walnut', -30.2, Y, 23.8); B.instance('globeBall', FG.globeBall, 'fabricBlue', -30.2, Y, 23.8, 0, 1, 1, 1, false); P.addCyl(-30.2, 23.8, 0.3, Y, Y + 1.3, 'globe');
  // the personal staff's writing table by the door
  B.instance('desk', G.desk, 'woodDark', -46.5, Y, 11.2, Math.PI); B.instance('chair', G.chair, 'leather', -46.5, Y, 11.82, Math.PI); P.addBox(-47.4, Y, 10.75, -45.6, Y + 0.8, 11.65, 'desk');
  out.staffSeat = B.seat(-46.5, Y + 0.46, 11.82, Math.PI, 'sovstudy', 'desk');
  B.box(-44, Y + 0.004, 12, -34, Y + 0.014, 23, 'carpetGreen', { collide: false, cast: false });
  for (const x of [-43, -36]) B.box(x - 1.0, Y + 1.1, Z1 - 0.44, x + 1.0, Y + 3.2, Z1 - 0.41, 'window', { collide: false, cast: false });
  chand(-39.5, 17, 'sovstudy', 0.7);

  // ---- navigation
  B.node('sqL', -47.4, Y, -3.2); B.node('sqC', -38.5, Y, 0); B.node('sqB', -44, Y, -7.2); B.node('sqB2', -41.2, Y, -21.5);
  B.node('sqS', -34, Y, 7.2); B.node('sqS2', -40, Y, 19.4); B.node('sqS3', -46.5, Y, 12.6);
  B.link('sqL', 'sqC', 'sqB', 'sqB2'); B.link('sqC', 'sqS', 'sqS2', 'sqS3');
  B.link('ex', 'sqL');   // the private stair joins the residence to the office below

  // ---- downstairs: the private stair door in the Sovereign's Office (west wall, south of the desk)
  B.box(-49.6, 3, 8.0, -49.54, 3 + 3.0, 9.6, 'woodDark', { collide: false });
  B.box(-49.54, 3 + 1.0, 8.25, -49.5, 3 + 1.1, 8.4, 'brass', { collide: false, cast: false });
  sign(["THE SOVEREIGN'S", 'RESIDENCE'], -49.5, 3 + 3.35, 8.8, Math.PI / 2, 1.7, 0.46);
  B.spot({ kind: 'sovstair', x: -48.6, y: 4.0, z: 8.8, r: 1.9, room: 'exec', label: "The private stair to the Sovereign's Residence", to: 'up' });
  out.foot = { x: -47.8, y: 3, z: 8.8, yaw: Math.PI / 2 };
  return out;
}
function D2(at, w = 1.6, h = 2.9) { return { at, w, h }; }
