// The chain of command, framed on the wall: a walnut board of photographs in the order of command, from the
// Commander-in-Chief at its head down through the posts below, each photograph over a brass caption plate with the post
// and its holder's name, joined by brass rules. The builder lays the board; who sits for each photograph and what each
// caption says are set at run time by game/chaincommand.js, from whoever holds each post in the world now, and the
// photographs are shot by the portrait studio (render/portraitstudio.js) from each holder's own figure.
import * as THREE from 'three';

const ncn = { collide: false, cast: false };
export const CHAIN_BOARDS = [];

// the faces of a wall a board can hang on: the way it faces (n: +z, s: -z, e: +x, w: -x, as the other frames of the
// buildings), the direction of "across" as the viewer sees it, and the plane's turn
const FACES = {
  n: { nx: 0, nz: 1, ux: 1, uz: 0, ry: 0 },
  s: { nx: 0, nz: -1, ux: -1, uz: 0, ry: Math.PI },
  e: { nx: 1, nz: 0, ux: 0, uz: -1, ry: Math.PI / 2 },
  w: { nx: -1, nz: 0, ux: 0, uz: 1, ry: -Math.PI / 2 },
};
// the slots, in metres from the board's centre (u across, v up): the head of the chain, two posts below it, two below those
export const CHAIN_LAYOUT = [
  { u: 0, v: 0.79, pw: 0.44, ph: 0.58, cw: 0.86 },
  { u: -0.56, v: -0.17, pw: 0.36, ph: 0.48, cw: 0.78 },
  { u: 0.56, v: -0.17, pw: 0.36, ph: 0.48, cw: 0.78 },
  { u: -0.56, v: -1.05, pw: 0.36, ph: 0.48, cw: 0.78 },
  { u: 0.56, v: -1.05, pw: 0.36, ph: 0.48, cw: 0.78 },
];
export const CHAIN_BOARD_SIZE = { w: 2.2, h: 3.3 };
const BW = CHAIN_BOARD_SIZE.w, BH = CHAIN_BOARD_SIZE.h, BT = 0.05, CAP_GAP = 0.03;
const capH = (L) => L.cw * 150 / 512;
const capV = (L) => L.v - L.ph / 2 - CAP_GAP - capH(L) / 2;

function canvasTex(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, x: c.getContext('2d'), tex: t };
}
// a photograph waiting for its sitter: a dark studio ground with the shape of head and shoulders
function blankPhoto() {
  const T = canvasTex(192, 256), x = T.x;
  const g = x.createRadialGradient(96, 100, 10, 96, 120, 150); g.addColorStop(0, '#3a4256'); g.addColorStop(1, '#151923');
  x.fillStyle = g; x.fillRect(0, 0, 192, 256);
  x.fillStyle = 'rgba(10,12,18,0.55)'; x.beginPath(); x.ellipse(96, 104, 38, 48, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(96, 250, 84, 70, 0, Math.PI, Math.PI * 2); x.fill();
  return T;
}
export function paintHeader(T, title, sub) {
  const x = T.x, w = T.c.width, h = T.c.height;
  x.fillStyle = '#2a1c10'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#c9a14a'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
  x.fillStyle = '#e8cf96'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 64px Georgia, serif'; x.fillText(title, w / 2, h * 0.4);
  let s = 30; x.font = `600 ${s}px Georgia, serif`; while (x.measureText(sub).width > w - 80 && s > 16) { s -= 1; x.font = `600 ${s}px Georgia, serif`; }
  x.fillText(sub, w / 2, h * 0.76);
  T.tex.needsUpdate = true;
}
// a brass caption plate: the post in small capitals, the holder's style and name, and a third line when there is one
export function paintCaption(T, post, name, note = '') {
  const x = T.x, w = T.c.width, h = T.c.height;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9a14a'); g.addColorStop(0.5, '#e2c27a'); g.addColorStop(1, '#a8802f');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#5a3d14'; x.lineWidth = 5; x.strokeRect(6, 6, w - 12, h - 12);
  x.fillStyle = '#2a1c08'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = (t, size, weight, y) => { let s = size; x.font = `${weight} ${s}px Georgia, serif`; while (x.measureText(t).width > w - 36 && s > 12) { s -= 1; x.font = `${weight} ${s}px Georgia, serif`; } x.fillText(t, w / 2, y); };
  fit(String(post || '').toUpperCase(), 30, 700, note ? h * 0.24 : h * 0.3);
  fit(String(name || ''), 34, 600, note ? h * 0.55 : h * 0.66);
  if (note) fit(note, 22, 'italic 500', h * 0.82);
  T.tex.needsUpdate = true;
}

// lay a board on the wall at (x, z), its face on the wall's surface, its centre at height y.
// o: { key, title, sub, back (the studio's backdrop for its photographs) }
export function chainBoard(B, x, y, z, face, o = {}) {
  const F = FACES[face] || FACES.n;
  const at = (u, d) => [x + F.ux * u + F.nx * d, z + F.uz * u + F.nz * d];
  const slab = (u0, u1, v0, v1, d0, d1, mat) => {
    const [ax, az] = at(u0, d0), [bx, bz] = at(u1, d1);
    B.box(Math.min(ax, bx), y + v0, Math.min(az, bz), Math.max(ax, bx), y + v1, Math.max(az, bz), mat, ncn);
  };
  // the board and its gilt edge
  slab(-BW / 2 - 0.07, BW / 2 + 0.07, -BH / 2 - 0.07, BH / 2 + 0.07, 0, BT * 0.6, 'gold');
  slab(-BW / 2, BW / 2, -BH / 2, BH / 2, 0, BT, 'walnut');
  const plane = (tex, w, h, u, v, d, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat || new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
    const [px, pz] = at(u, d); m.position.set(px, y + v, pz); m.rotation.y = F.ry; m.userData.zone = 'out'; B.extra.push(m); return m;
  };
  // the header: the title of the board and the institution
  const head = canvasTex(1024, 220); paintHeader(head, o.title || 'THE CHAIN OF COMMAND', o.sub || '');
  plane(head.tex, 2.0, 0.42, 0, BH / 2 - 0.28, BT + 0.012);
  // the brass rules joining the posts: a spine down the middle from the head's plate, a bar across each row below it,
  // and a drop to each photograph. The last row's bar and drops are their own meshes: with one photograph in that row,
  // it hangs in the middle from the end of the spine.
  const r = 0.028, R0 = CHAIN_LAYOUT, top = (L) => L.v + L.ph / 2, bar1 = top(R0[1]) + 0.06, bar2 = top(R0[3]) + 0.06;
  const headFoot = capV(R0[0]) - capH(R0[0]) / 2;
  slab(-r / 2, r / 2, bar2 - r / 2, headFoot, BT, BT + 0.008, 'brass');
  slab(R0[1].u, R0[2].u, bar1 - r / 2, bar1 + r / 2, BT, BT + 0.008, 'brass');
  for (const k of [1, 2]) slab(R0[k].u - r / 2, R0[k].u + r / 2, top(R0[k]), bar1, BT, BT + 0.008, 'brass');
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.75 });
  const bar = (u0, u1, v0, v1) => { const m = plane(null, u1 - u0, v1 - v0, (u0 + u1) / 2, (v0 + v1) / 2, BT + 0.004, brass); return m; };
  const last = { bar: bar(R0[3].u, R0[4].u, bar2 - r / 2, bar2 + r / 2), drops: [3, 4].map((k) => bar(R0[k].u - r / 2, R0[k].u + r / 2, top(R0[k]), bar2)), stub: bar(-r / 2, r / 2, top(R0[3]), bar2) };
  last.stub.visible = false;
  // the slots: a brass mat, the photograph, the caption plate under it; each a mesh of its own, so that a post with no
  // holder can be taken down and the last row's single photograph moved to the middle
  const slots = R0.map((L, i) => {
    const T = blankPhoto(), C = canvasTex(512, 150);
    paintCaption(C, '', '');
    const mat = plane(null, L.pw + 0.05, L.ph + 0.05, L.u, L.v, BT + 0.006, brass);
    const photo = plane(T.tex, L.pw, L.ph, L.u, L.v, BT + 0.012);
    photo.userData.chainPhoto = true; photo.userData.back = o.back || 'academy';
    const cap = plane(C.tex, L.cw, capH(L), L.u, capV(L), BT + 0.012);
    return { i, L, photo, mat, cap, capT: C, blank: T.tex, sig: '' };
  });
  const board = { key: o.key || 'board', title: o.title, sub: o.sub, x, y, z, face, F, slots, last, at };
  CHAIN_BOARDS.push(board);
  return board;
}

// move a slot's meshes across the board (u) without moving it up or down
export function slideSlot(board, slot, u) {
  const F = board.F, du = u - (slot.u ?? slot.L.u);
  if (!du) return;
  for (const m of [slot.mat, slot.photo, slot.cap]) { m.position.x += F.ux * du; m.position.z += F.uz * du; }
  slot.u = u;
}
