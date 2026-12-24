// The painted boards: courtside aprons, dasher boards and outfield walls at the Kings Bend Ground and every state
// ground, drawn from the auction. The Center Net is painted here too, only ever from the home club's kit.
import * as THREE from 'three';
import { SLOTS, HOME_VENUE, boardsFor, book, homeTeamOf, venueIdOfState } from '../game/adauction.js';
import { kitFor } from '../game/jerseys.js';

const BUILT = new Map();   // venue id -> { slots: { slotId: [painted] }, net, meshes, sig }

function painted(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, x: c.getContext('2d'), t };
}
function fit(x, text, weight, size, family, max) {
  let s = size; do { x.font = `${weight} ${s}px ${family}`; s -= 2; } while (s > 12 && x.measureText(text).width > max);
}
export function paintAd(sp, ad, full) {
  if (!sp || !ad || sp.c.__centerNet) return;
  const { x, c } = sp, W = c.width, H = c.height;
  x.fillStyle = ad.bg; x.fillRect(0, 0, W, H);
  x.strokeStyle = ad.fg; x.lineWidth = 6; x.strokeRect(8, 8, W - 16, H - 16);
  x.fillStyle = ad.fg; x.fillRect(8, 8, 22, H - 16); x.fillRect(W - 30, 8, 22, H - 16);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  fit(x, ad.headline, '900', Math.round(H * 0.36), 'Georgia, serif', W - 110); x.fillText(ad.headline, W / 2, H * 0.31);
  fit(x, ad.holder, '800', Math.round(H * 0.25), 'system-ui, sans-serif', W - 110); x.fillText(ad.holder, W / 2, H * 0.62);
  const sub = (full ? 'FULL-GAME SPONSOR  \u00b7  ' : '') + ad.tag;
  fit(x, sub, '600', Math.round(H * 0.14), 'system-ui, sans-serif', W - 110); x.fillText(sub, W / 2, H * 0.84);
  sp.t.needsUpdate = true;
}
export function netColours(team) { const k = kitFor(team); return { base: k?.base || '#e8721c', trim: k?.trim || '#d4af37', name: String(team?.name || 'Home Club') }; }
// The Center Net: home club colours, crest name and nothing else. No auction result is ever passed in.
export function paintCenterNet(sp, team) {
  const { x, c } = sp, W = c.width, H = c.height, k = netColours(team);
  sp.c.__centerNet = true;
  x.clearRect(0, 0, W, H);
  x.fillStyle = 'rgba(20,24,28,0.44)'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(235,232,222,0.32)'; x.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 18) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
  for (let gy = 0; gy < H; gy += 16) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
  x.fillStyle = k.base; x.fillRect(16, 12, W - 32, H - 24);
  x.fillStyle = k.trim; x.fillRect(16, 12, W - 32, 9); x.fillRect(16, H - 21, W - 32, 9);
  x.fillStyle = '#fff9ee'; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 5; x.textAlign = 'center'; x.textBaseline = 'middle';
  fit(x, k.name.toUpperCase(), 'bold', 46, 'Georgia, serif', W - 80);
  x.strokeText(k.name.toUpperCase(), W / 2, H / 2); x.fillText(k.name.toUpperCase(), W / 2, H / 2);
  sp.t.needsUpdate = true;
}

function board(V, parent, slot, sp, w, h, x, y, z, ry, flat, spin = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: sp.t, toneMapped: false }));
  if (flat) { m.rotation.x = -Math.PI / 2; m.rotation.z = spin; } else m.rotation.y = ry;
  m.position.set(x, y, z); m.name = 'adboard:' + slot; parent.add(m); V.meshes.push(m);
  return m;
}
// a free-standing hoarding: a dark backing box with the painted face turned to the court
const BACK = new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.7 });
function hoarding(V, parent, slot, sp, len, h, x, base, z, ry) {
  const back = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, h + 0.08, 0.08), BACK);
  back.position.set(x, base + h / 2, z); back.rotation.y = ry; parent.add(back);
  board(V, parent, slot, sp, len, h, x + Math.sin(ry) * 0.05, base + h / 2, z + Math.cos(ry) * 0.05, ry);
}
const newVenue = (slots) => ({ slots: Object.fromEntries(SLOTS.map((s) => [s.id, slots[s.id] || painted(1024, 192)])), net: null, meshes: [], sig: '' });

// ---- the Kings Bend Ground: the aprons and net already stand in stadium.js; dashers and outfield boards are added
function dressKingsBend(G) {
  const st = G.stadium, S = G.city?.stadium; if (!st?.adSpots || !S) return null;
  const V = newVenue({ apronN: st.adSpots.courtNorth, apronS: st.adSpots.courtSouth }), g = st.group;
  V.net = st.adSpots.net; V.net.c.__centerNet = true;
  twoFaced(g.children.find((o) => o.material?.map === V.net.t));
  const cx = S.cx, cz = S.cz, hw = (S.x1 - S.x0) / 2, hd = (S.z1 - S.z0) / 2;
  const sides = V.slots.dasherSides, ends = V.slots.dasherEnds, out = V.slots.outfield;
  for (const k of [-1, 1]) {
    for (const dx of [-8.4, -2.8, 2.8, 8.4]) hoarding(V, g, 'dasherSides', sides, 5.3, 0.62, cx + dx, 0.24, cz + k * 9.6, k > 0 ? Math.PI : 0);
    for (const dz of [-5.4, 0, 5.4]) hoarding(V, g, 'dasherEnds', ends, 5.1, 0.62, cx + k * 14.6, 0.24, cz + dz, k > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  // the outfield wall is the front wall of the lower bowl
  const maxIn = Math.max(3.6, Math.min(hw - 17.7, hd - 11.9)), fx = hw - maxIn - 0.06, fz = hd - maxIn - 0.06;
  for (const k of [-1, 1]) {
    for (let dx = -12; dx <= 12; dx += 6) board(V, g, 'outfield', out, 5.6, 0.7, cx + dx, 0.57, cz + k * fz, k > 0 ? Math.PI : 0);
    for (let dz = -6; dz <= 6; dz += 6) board(V, g, 'outfield', out, 5.6, 0.7, cx + k * fx, 0.57, cz + dz, k > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  return V;
}

// ---- a state ground (buildHostStadium): everything is added here
function dressHost(G, grp) {
  const V = newVenue({}), net = grp.getObjectByName('center-net');
  const base = grp.userData.base || 0;   // riverside grounds stand on a deck
  const y = base + 0.19;
  board(V, grp, 'apronN', V.slots.apronN, 11.8, 1.7, 0, y, -6.2, 0, true);
  board(V, grp, 'apronS', V.slots.apronS, 11.8, 1.7, 0, y, 6.2, 0, true, Math.PI);
  for (const k of [-1, 1]) {
    for (const dx of [-8.4, -2.8, 2.8, 8.4]) hoarding(V, grp, 'dasherSides', V.slots.dasherSides, 5.3, 0.8, dx, base + 0.16, k * 9.6, k > 0 ? Math.PI : 0);
    for (const dz of [-5.4, 0, 5.4]) hoarding(V, grp, 'dasherEnds', V.slots.dasherEnds, 5.1, 0.8, k * 14.6, base + 0.16, dz, k > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  const out = V.slots.outfield;
  for (let x = -21; x <= 21; x += 7) hoarding(V, grp, 'outfield', out, 6.6, 1.25, x, base + 0.16, -18.3, 0);
  for (const x of [-21, -14, -8.2, 8.2, 14, 21]) hoarding(V, grp, 'outfield', out, Math.abs(x) < 10 ? 5.4 : 6.6, 1.25, x, base + 0.16, 18.3, Math.PI);   // the gate aisle stays open
  for (const k of [-1, 1]) for (const z of [-10.5, -3.5, 3.5, 10.5]) hoarding(V, grp, 'outfield', out, 6.6, 1.25, k * 26.3, base + 0.16, z, k > 0 ? -Math.PI / 2 : Math.PI / 2);
  if (net) {
    V.net = painted(1024, 128); V.net.c.__centerNet = true;
    net.material = new THREE.MeshBasicMaterial({ map: V.net.t, transparent: true, side: THREE.DoubleSide, toneMapped: false });
    net.position.y = base + 0.68;
    twoFaced(net);
  }
  return V;
}

// the name reads the right way round from both ends: a second face on the back of the net, same painting
function twoFaced(net) {
  if (!net?.material || net.userData.backFace) return;
  net.material.side = THREE.FrontSide;
  const back = new THREE.Mesh(net.geometry, net.material); back.name = 'center-net-back'; back.rotation.y = Math.PI; net.add(back); net.userData.backFace = true;
}
function repaint(G, id, V) {
  const boards = boardsFor(G, id), full = !!book(G, id).buyout, team = homeTeamOf(G, id);
  for (const s of SLOTS) paintAd(V.slots[s.id], boards[s.id], full);
  if (V.net && team) paintCenterNet(V.net, team);
}
const sigOf = (G, id) => { const t = homeTeamOf(G, id); if (!t) return ''; const b = book(G, id), k = netColours(t); return JSON.stringify([b.buyout?.brand, b.buyout?.bid, Object.values(b.slots).map((c) => [c.brand, c.bid]), k.base, k.trim, k.name]); };

export function syncBoards(G, force = false) {
  if (!G.career?.s?.league) return BUILT;
  if (!BUILT.has(HOME_VENUE) && G.stadium) { const V = dressKingsBend(G); if (V) BUILT.set(HOME_VENUE, V); }
  for (const o of G.scene?.children || []) {
    if (!o.name?.startsWith('host-stadium:') || o.userData.adBoards) continue;
    o.userData.adBoards = true; BUILT.set(venueIdOfState(o.name.slice(13)), dressHost(G, o));
  }
  for (const [id, V] of BUILT) {
    const sig = sigOf(G, id); if (!sig || (!force && sig === V.sig)) continue;
    V.sig = sig; repaint(G, id, V);
  }
  return BUILT;
}
export function startAdBoards(G) {
  let last = 0;
  G.adAuction.redraw = () => syncBoards(G);
  G.adAuction.boards = () => BUILT;
  (G.tickers ||= []).push(() => {
    const now = performance.now(); if (now - last < 1500) return; last = now;
    try { syncBoards(G); } catch (e) { if (!G._adWarn) { G._adWarn = 1; console.warn('ad boards', e); } }
  });
  syncBoards(G);
}
