// Motorcars, fuel and the King's Taxi ride-hailing service.
//  - the vehicle catalog on the Motor Showroom floor, buying and trade-ins from the Purse, and the active car,
//    which stands in the world on the showroom's delivery apron (and comes with you when you drive);
//  - a live fuel tank for every car: driving uses fuel, the pumps on the River Road fill it at the republic's live
//    price per gallon, set by the economy (prices, tariffs) and by international oil and trade (wars, sanctions, pacts);
//  - the King's Taxi as a ride-hailing app: summoned from wherever you stand, any destination, the fare quoted from
//    your current position, paid from the Purse, and you ride straight there. No waiting on a cab in the street.
// One system for everyone: ownership is kept per citizen (s.motors.owners[id]), the player being one citizen among them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { el, clamp, sleep } from '../util.js';
import { carMesh } from '../vehicle.js';
import { limoParts, LIMO } from '../limo.js';
import { ripple } from './geopolitics.js';
import { DISPLAY, DELIVERY, PUMPS, SHOWROOM, STATION } from '../world/motorworks.js';

const F = '\u0192';
export const fmt = (n) => F + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const LITRE_PER_GAL = 3.785;

export const CATALOG = [
  { id: 'economy', name: 'Economy Sedan', price: 1200, tank: 11, kml: 14, paint: 0x8d8a82, shape: 'sedan', scale: [0.9, 0.92, 0.9], blurb: 'Plain, thrifty and easy to park. The car most of Esopus drives.' },
  { id: 'coupe', name: 'Town Coupe', price: 2400, tank: 12, kml: 11, paint: 0x6b1f22, shape: 'sedan', scale: [0.94, 0.9, 0.86], blurb: 'Two doors, a low roof, smart in town and quick off the mark.' },
  { id: 'touring', name: 'Touring Saloon', price: 4200, tank: 15, kml: 9.5, paint: 0x23344f, shape: 'sedan', scale: [1.04, 1.0, 1.02], blurb: 'A long, comfortable saloon for the River Road and the state highways.' },
  { id: 'limo', name: 'Executive Limousine', price: 7800, tank: 20, kml: 6.5, paint: 0x0b0d11, shape: 'limo', scale: [1, 1, 1], blurb: 'Armoured coachwork, a walnut cabin and room for a staff in the back.' },
  { id: 'sovereign', name: 'Grand Sovereign Motorcar', price: 15000, tank: 24, kml: 5.5, paint: 0x1d2a4a, shape: 'limo', scale: [1.06, 1.05, 1.1], blurb: 'The finest motorcar the Republic builds, with gilt coachlines and whitewall tyres.' },
];
export const modelOf = (id) => CATALOG.find((c) => c.id === id) || null;
const TRADE_IN = 0.6;

// ---------------------------------------------------------------- ownership, per citizen
export function playerId(G) { return 'player'; }
export function motorsOf(G) {
  const s = G.career.s;
  const M = (s.motors ||= { v: 1, owners: {}, sales: 0, fuelSold: 0 });
  M.owners ||= {};
  return M;
}
export function ownerOf(G, id = playerId(G)) {
  const M = motorsOf(G);
  const o = (M.owners[id] ||= { cars: [], active: null });
  o.cars ||= [];
  for (const c of o.cars) { const m = modelOf(c.id); if (m && !(c.fuel >= 0)) c.fuel = m.tank; if (m) c.fuel = clamp(c.fuel, 0, m.tank); }
  if (o.active && !o.cars.some((c) => c.id === o.active)) o.active = o.cars[0]?.id || null;
  return o;
}
export const activeCar = (G, id) => { const o = ownerOf(G, id); return o.cars.find((c) => c.id === o.active) || null; };

// ---------------------------------------------------------------- the live fuel price
export function fuelPrice(G) {
  const s = G.career?.s || {}, E = s.eco || {};
  let R = { trade: 1, price: 1, risk: 0 };
  try { R = ripple(G) || R; } catch (e) { }
  const cpi = (E.cpi || 100) / 100, tariff = 1 + (E.tariff ?? 0.06) * 1.5;
  const supply = 1 / clamp(R.trade || 1, 0.6, 1.35);          // thin trade and closed lanes make oil dear
  const world = R.price || 1;                                   // wars and sanctions abroad raise world prices
  const day = s.day || 0, drift = 1 + 0.04 * Math.sin(day * 0.7) + 0.02 * Math.sin(day * 0.23 + 1);
  const gallon = clamp(2.4 * cpi * tariff * supply * world * drift, 1.2, 9);
  const why = [];
  if ((R.risk || 0) > 0) why.push(R.risk + (R.risk > 1 ? ' wars' : ' war') + ' abroad');
  if ((R.trade || 1) < 0.97) why.push('shipping and trade running thin'); else if ((R.trade || 1) > 1.03) why.push('trade pacts keeping the tankers full');
  if ((E.tariff ?? 0.06) > 0.1) why.push('high tariffs on imports');
  if (cpi > 1.05) why.push('prices generally up'); else if (cpi < 0.95) why.push('prices generally down');
  return { gallon: +gallon.toFixed(2), litre: +(gallon / LITRE_PER_GAL).toFixed(3), trade: R.trade, world, cpi: +cpi.toFixed(3), why };
}

// ---------------------------------------------------------------- 3D models
const mats = {};
function carMaterial() { if (!mats.body) mats.body = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06 }); return mats.body; }
function limoWheels() {
  const parts = [];
  for (const x of [-LIMO.wheelX, LIMO.wheelX]) for (const z of [-LIMO.wheelZ, LIMO.wheelZ]) {
    const t = new THREE.CylinderGeometry(LIMO.rw, LIMO.rw, 0.28, 22); t.rotateZ(Math.PI / 2); t.translate(x, LIMO.rw, z);
    const g = t.toNonIndexed(), c = new THREE.Color(0x141414), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    parts.push(g);
    const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 18); hub.rotateZ(Math.PI / 2); hub.translate(x, LIMO.rw, z);
    const h2 = hub.toNonIndexed(), hc = new THREE.Color(0xc4c9d0), hn = h2.attributes.position.count, ha = new Float32Array(hn * 3);
    for (let i = 0; i < hn; i++) { ha[i * 3] = hc.r; ha[i * 3 + 1] = hc.g; ha[i * 3 + 2] = hc.b; } h2.setAttribute('color', new THREE.BufferAttribute(ha, 3));
    for (const k of Object.keys(h2.attributes)) if (!['position', 'normal', 'color'].includes(k)) h2.deleteAttribute(k);
    parts.push(h2);
  }
  return parts;
}
export function modelMesh(id, paint) {
  const m = modelOf(id) || CATALOG[0], col = paint ?? m.paint, g = new THREE.Group();
  if (m.shape === 'limo') {
    const P = limoParts(col);
    const geo = mergeGeometries([P.body, P.glass, P.lamps, ...limoWheels()].map((x) => (x.index ? x.toNonIndexed() : x)), false);
    const mesh = new THREE.Mesh(geo, carMaterial()); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    if (m.id === 'sovereign') {
      const gilt = new THREE.MeshStandardMaterial({ color: 0xd4af55, metalness: 0.9, roughness: 0.25 });
      for (const sx of [-1, 1]) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 5.4), gilt); line.position.set(sx * 1.03, 1.0, 0); g.add(line); }
      const orna = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gilt); orna.position.set(0, 1.2, 3.05); g.add(orna);
      const ww = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.8 });
      for (const x of [-LIMO.wheelX, LIMO.wheelX]) for (const z of [-LIMO.wheelZ, LIMO.wheelZ]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 24), ww); w.rotation.y = Math.PI / 2; w.position.set(x + Math.sign(x) * 0.15, LIMO.rw, z); g.add(w); }
    }
  } else {
    const mesh = carMesh(col); g.add(mesh);
  }
  g.scale.set(...m.scale);
  g.name = 'motor:' + m.id;
  return g;
}

// ---------------------------------------------------------------- the world: display cars and your parked car
const shown = { display: [], owned: null, ownedId: null, board: null };
function placard(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#0b1020'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#e2be63'; x.lineWidth = 8; x.strokeRect(7, 7, 498, 146);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 54; x.font = '700 ' + fs + 'px Georgia, serif'; while (x.measureText(text).width > 470 && fs > 20) { fs -= 2; x.font = '700 ' + fs + 'px Georgia, serif'; }
  x.fillStyle = '#ffd866'; x.fillText(text, 256, 60);
  x.font = '700 40px Georgia, serif'; x.fillStyle = '#ffffff'; x.fillText(sub, 256, 118);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.54, 0.04), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0xb08d3e })).map((mm, i) => i === 4 ? mm : mm));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.52), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  face.position.z = 0.022; card.add(face);
  const face2 = new THREE.Mesh(face.geometry, face.material); face2.position.z = -0.022; face2.rotation.y = Math.PI; card.add(face2);
  card.position.y = 0.62; card.rotation.x = -0.35;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 8), new THREE.MeshStandardMaterial({ color: 0xb08d3e, metalness: 0.9, roughness: 0.25 })); stand.position.y = 0.3;
  g.add(card, stand); return g;
}
function priceBoard(G) {
  const fp = fuelPrice(G);
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 256, 320); x.fillStyle = '#a8201c'; x.fillRect(0, 0, 256, 70);
  x.fillStyle = '#fff3d6'; x.textAlign = 'center'; x.font = '700 34px Georgia, serif'; x.fillText('FUEL', 128, 48);
  x.fillStyle = '#141414'; x.font = '700 64px Georgia, serif'; x.fillText(fp.gallon.toFixed(2), 128, 170);
  x.font = '600 28px Georgia, serif'; x.fillText(F + ' per gallon', 128, 214);
  x.font = '500 24px Georgia, serif'; x.fillText(fp.litre.toFixed(2) + ' per litre', 128, 262);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function refreshWorld(G) {
  if (!G.scene || !G.city?.showroom) return;
  if (!shown.display.length) {
    for (const d of DISPLAY) {
      const m = modelOf(d.id); if (!m) continue;
      const car = modelMesh(d.id); car.position.set(d.x, 0.08 + (d.id === 'sovereign' ? 0.34 : 0.18), d.z); car.rotation.y = d.ry; G.scene.add(car);
      const pc = placard(m.name, fmt(m.price)); pc.position.set(d.x + 2.0, 0.08, d.z - (d.id === 'sovereign' ? 2.6 : 2.0)); pc.rotation.y = d.ry; G.scene.add(pc);
      shown.display.push(car, pc);
    }
  }
  // your active car, delivered to the apron in front of the showroom
  const a = activeCar(G), driving = !!G.car?.driving;
  const want = a && !driving ? a.id : null;
  if (want !== shown.ownedId) {
    if (shown.owned) { G.scene.remove(shown.owned); shown.owned = null; }
    shown.ownedId = want;
    if (want) { const c = modelMesh(want); c.position.set(DELIVERY.x, 0.07, DELIVERY.z); c.rotation.y = DELIVERY.yaw; G.scene.add(c); shown.owned = c; }
  }
  if (G.city.station?.priceSign && (!shown.board || shown.boardDay !== G.career.s.day)) {
    const ps = G.city.station.priceSign;
    if (!shown.board) { const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.45), new THREE.MeshStandardMaterial({ roughness: 0.6 })); b.position.set(ps.x, 6.3, ps.z - 0.01); b.rotation.y = Math.PI; G.scene.add(b); shown.board = b; }
    shown.board.material.map?.dispose?.(); shown.board.material.map = priceBoard(G); shown.board.material.needsUpdate = true; shown.boardDay = G.career.s.day;
  }
}

// ---------------------------------------------------------------- buying, trade-ins, choosing the active car
export function buyCar(G, id, { tradeIn = true } = {}, who = playerId(G)) {
  const s = G.career.s, m = modelOf(id), o = ownerOf(G, who);
  if (!m) return { ok: false, msg: 'No such model.' };
  if (o.cars.some((c) => c.id === id)) return { ok: false, msg: 'You already own the ' + m.name + '.' };
  const old = tradeIn ? activeCar(G, who) : null, om = old && modelOf(old.id);
  const credit = om ? +(om.price * TRADE_IN).toFixed(2) : 0, cost = +(m.price - credit).toFixed(2);
  if ((s.cash || 0) < cost) return { ok: false, msg: 'Your purse (' + fmt(s.cash || 0) + ') does not cover ' + fmt(cost) + '.' };
  s.cash = +((s.cash || 0) - cost).toFixed(2);
  if (old) o.cars = o.cars.filter((c) => c !== old);
  o.cars.push({ id, fuel: +(m.tank * 0.5).toFixed(2), bought: s.day });
  o.active = id;
  const M = motorsOf(G); M.sales = (M.sales || 0) + 1;
  G.career.log?.('Bought the ' + m.name + ' at the Motor Showroom for ' + fmt(cost) + (old ? ' (the ' + om.name + ' traded in for ' + fmt(credit) + ')' : '') + '.', 'money');
  refreshWorld(G);
  return { ok: true, cost, credit, traded: om?.name || null, msg: 'The ' + m.name + ' is yours: ' + fmt(cost) + ' paid' + (old ? ' after ' + fmt(credit) + ' for your ' + om.name : '') + '. It is delivered to the forecourt with half a tank.' };
}
export function sellCar(G, id, who = playerId(G)) {
  const s = G.career.s, o = ownerOf(G, who), c = o.cars.find((x) => x.id === id), m = c && modelOf(id);
  if (!c) return { ok: false, msg: 'You do not own that car.' };
  const v = +(m.price * TRADE_IN).toFixed(2); s.cash = +((s.cash || 0) + v).toFixed(2);
  o.cars = o.cars.filter((x) => x !== c); if (o.active === id) o.active = o.cars[0]?.id || null;
  G.career.log?.('Sold the ' + m.name + ' back to the Motor Showroom for ' + fmt(v) + '.', 'money');
  refreshWorld(G);
  return { ok: true, msg: 'The showroom takes the ' + m.name + ' for ' + fmt(v) + '.' };
}
export function setActive(G, id, who = playerId(G)) {
  const o = ownerOf(G, who); if (!o.cars.some((c) => c.id === id)) return false;
  o.active = id; refreshWorld(G); return true;
}

// ---------------------------------------------------------------- fuel
export function fillUp(G, who = playerId(G)) {
  const s = G.career.s, c = activeCar(G, who);
  if (!c) return { ok: false, msg: 'You have no car of your own yet. The Motor Showroom next door sells them.' };
  const m = modelOf(c.id), need = +(m.tank - c.fuel).toFixed(2), fp = fuelPrice(G);
  if (need < 0.05) return { ok: false, msg: 'The ' + m.name + '\u2019s tank is already full.' };
  const afford = +((s.cash || 0) / fp.gallon).toFixed(2), gal = Math.min(need, afford);
  if (gal < 0.05) return { ok: false, msg: 'Your purse (' + fmt(s.cash || 0) + ') cannot buy fuel at ' + fmt(fp.gallon) + ' a gallon.' };
  const cost = +(gal * fp.gallon).toFixed(2);
  s.cash = +((s.cash || 0) - cost).toFixed(2); c.fuel = +Math.min(m.tank, c.fuel + gal).toFixed(2);
  const M = motorsOf(G); M.fuelSold = +((M.fuelSold || 0) + cost).toFixed(2);
  const full = c.fuel >= m.tank - 0.01;
  G.career.log?.('Fuel at River Road Gas & Service: ' + gal.toFixed(2) + ' gal at ' + fmt(fp.gallon) + ' = ' + fmt(cost) + '.', 'money');
  return { ok: true, gal, cost, price: fp.gallon, msg: 'Receipt: ' + gal.toFixed(2) + ' gallons at ' + fmt(fp.gallon) + '/gal = ' + fmt(cost) + '. Tank ' + (full ? 'full' : Math.round(100 * c.fuel / m.tank) + '%') + '. Purse ' + fmt(s.cash) + '.' };
}
export function fuelLevel(G, who = playerId(G)) { const c = activeCar(G, who); if (!c) return null; const m = modelOf(c.id); return { car: m, fuel: c.fuel, tank: m.tank, pct: c.fuel / m.tank }; }

// the gauge on the dashboard side of the speedometer
let gaugeEl = null, gaugeKey = '';
function drawGauge(G) {
  const L = fuelLevel(G), driving = !!G.car?.driving;
  if (!gaugeEl) {
    gaugeEl = document.createElement('div'); gaugeEl.id = 'fuelgauge';
    gaugeEl.style.cssText = 'position:absolute;right:220px;bottom:66px;padding:5px 10px;font:12px var(--sans,sans-serif);color:#f0e6cc;background:rgba(10,12,16,.62);border:1px solid rgba(201,164,92,.5);border-radius:4px;min-width:150px;pointer-events:none;z-index:5';
    (document.getElementById('app') || document.body).append(gaugeEl);
  }
  const show = !!L && (driving || nearStation(G));
  gaugeEl.style.display = show ? 'block' : 'none';
  if (!show) return;
  const pct = Math.round(L.pct * 100), key = L.car.id + ':' + pct + ':' + driving;
  if (key === gaugeKey) return; gaugeKey = key;
  const col = pct < 12 ? '#e0503a' : pct < 30 ? '#e0b03a' : '#7cc46a';
  gaugeEl.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px"><span>' + L.car.name + '</span><span>Fuel ' + pct + '%' + (pct < 12 ? ' \u00b7 LOW' : '') + '</span></div><div style="height:6px;background:rgba(255,255,255,.15);margin-top:4px;border-radius:3px"><div style="height:6px;width:' + pct + '%;background:' + col + ';border-radius:3px"></div></div>';
}
function nearStation(G) { const p = G.player?.body?.pos; return !!p && p.x > STATION.x0 - 8 && p.x < STATION.x1 + 8 && p.z > 4 && p.z < STATION.z1 + 4; }

// ---------------------------------------------------------------- the car you drive takes on your active owned car's look
// The drivable car keeps its own physics, cabin and controls; its coachwork is swapped for the owned model's body,
// paint, trim and scale. With no car of your own, the state car is as it was.
const driven = { id: undefined, overlay: null, hidden: [] };
function drivenMats(car, src) {
  const mk = (m) => { const c = m.clone(); c.clippingPlanes = car.bodyMat.clippingPlanes; c.clipShadows = car.bodyMat.clipShadows; return c; };
  if (Array.isArray(src)) return src.map(mk);
  return mk(src);
}
export function applyDrivenLook(G) {
  const car = G.car; if (!car?.bodyG) return;
  const a = activeCar(G), want = a ? a.id : null;
  if (want === driven.id) return;
  driven.id = want;
  if (driven.overlay) { car.bodyG.remove(driven.overlay); driven.overlay = null; }
  for (const o of driven.hidden) o.visible = true; driven.hidden = [];
  car.bodyG.scale.set(1, 1, 1);
  if (!want) return;
  const m = modelOf(want); if (!m) return;
  const look = modelMesh(want);
  look.traverse((o) => { if (o.isMesh) { o.material = drivenMats(car, o.material); o.castShadow = true; } });
  // the state car's own coachwork steps aside (body, glass, lamps, mirrors and wipers); the cabin inside stays
  for (const o of car.bodyG.children) { if (o === car.cabin?.g || !o.visible) continue; o.visible = false; driven.hidden.push(o); }
  look.scale.set(1, 1, 1);
  car.bodyG.add(look); driven.overlay = look;
  car.bodyG.scale.set(...m.scale);
  car.bodyG.userData.motorLook = want;
}
let lastPos = null, lowWarned = false, emptyWarned = false;
export function tickMotors(G, dt) {
  try {
    if (!G.career?.s || !G.player) return;
    refreshWorld(G);
    try { applyDrivenLook(G); } catch (e) { if (!G._lookWarn) { G._lookWarn = 1; console.warn('motor look', e); } }
    const car = G.car;
    if (car?.driving) {
      const p = car.root.position, c = activeCar(G);
      if (c) {
        // distance from the change in position, or from the car's own speed if the body is moved another way
        const dp = lastPos ? Math.hypot(p.x - lastPos.x, p.z - lastPos.z) : 0, ds = Math.abs(car.vF || 0) * Math.min(0.1, dt || 0.016);
        const d = dp > 0.001 && dp < 30 ? dp : ds < 5 ? ds : 0;
        const m = modelOf(c.id); c.fuel = +Math.max(0, c.fuel - (d / 1000) / m.kml * LITRE_PER_GAL).toFixed(6);
      }
      lastPos = { x: p.x, z: p.z };
      if (c) {
        const m = modelOf(c.id), pct = c.fuel / m.tank;
        if (c.fuel <= 0 && !emptyWarned) { emptyWarned = true; G.ui.toast('The ' + m.name + ' is out of fuel. Call the King\u2019s Taxi (K) or have it brought to the River Road pumps.', '', 6000); car.vel?.multiplyScalar?.(0.9); }
        else if (pct < 0.12 && !lowWarned) { lowWarned = true; G.ui.toast('Fuel low: ' + Math.round(pct * 100) + '%. The River Road Gas & Service Station is on the way into Esopus.', '', 5000); }
        if (pct > 0.2) { lowWarned = false; emptyWarned = false; }
      }
    } else { lastPos = null; if (shown.ownedId === null) refreshWorld(G); }
    drawGauge(G);
  } catch (e) { if (!G._motorsWarn) { G._motorsWarn = 1; console.warn('motors', e); } }
}

// ---------------------------------------------------------------- sheets: showroom and pumps
const row = (left, right) => el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.07)' } }, left, right);

export async function showroomSheet(G, focusId = null) {
  const s = G.career.s;
  return G.ui.sheet((doc, done) => {
    const body = el('div', { style: { maxHeight: '58vh', overflowY: 'auto' } });
    const note = el('p', { class: 'note' });
    const draw = (msg) => {
      const o = ownerOf(G), act = activeCar(G), am = act && modelOf(act.id);
      body.replaceChildren();
      note.textContent = msg || ('Purse ' + fmt(s.cash || 0) + '. ' + (o.cars.length ? 'Your cars: ' + o.cars.map((c) => modelOf(c.id).name + (c.id === o.active ? ' (active)' : '')).join(', ') + '.' : 'You have no car of your own yet.') + ' Trade-ins are taken at ' + Math.round(TRADE_IN * 100) + '% of the price.');
      for (const m of CATALOG) {
        const owned = o.cars.find((c) => c.id === m.id), credit = am && !owned ? +(am.price * TRADE_IN).toFixed(2) : 0, cost = +(m.price - credit).toFixed(2);
        const left = el('span', null, el('b', null, m.name), owned ? el('span', { style: { color: '#d4af55' } }, owned.id === o.active ? '  \u00b7 yours, active' : '  \u00b7 yours') : null,
          el('div', { style: { fontSize: '11.5px', opacity: 0.75 } }, m.blurb + ' \u00b7 ' + m.tank + ' gal \u00b7 ' + m.kml + ' km/l' + (m.id === focusId ? ' \u00b7 in front of you' : '')));
        const acts = el('span', { style: { display: 'flex', gap: '6px', whiteSpace: 'nowrap' } });
        if (owned) {
          if (owned.id !== o.active) acts.append(el('button', { class: 'btn small primary', onclick: () => { setActive(G, m.id); draw('The ' + m.name + ' is now your active car, on the forecourt.'); } }, 'Make active'));
          acts.append(el('button', { class: 'btn small', onclick: () => { const r = sellCar(G, m.id); draw(r.msg); } }, 'Sell \u00b7 ' + fmt(m.price * TRADE_IN)));
        } else {
          const short = (s.cash || 0) < cost;
          acts.append(el('button', { class: 'btn small' + (short ? '' : ' primary'), disabled: short ? 'disabled' : null, onclick: () => { const r = buyCar(G, m.id); draw(r.msg); if (r.ok) G.ui.toast(r.msg, 'gold', 6000); } }, short ? fmt(cost) + ' \u00b7 purse short' : (credit ? 'Trade in for ' : 'Buy \u00b7 ') + fmt(cost)));
        }
        body.append(row(left, acts));
      }
    };
    doc.append(el('div', { class: 'kick' }, 'The Esopus Motor Showroom'), el('h2', null, focusId ? modelOf(focusId)?.name || 'Motorcars' : 'Motorcars for sale'), note, body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Step away')));
    draw();
  });
}

export async function pumpSheet(G) {
  return G.ui.sheet((doc, done) => {
    const body = el('div');
    const draw = (msg) => {
      const fp = fuelPrice(G), L = fuelLevel(G), s = G.career.s;
      body.replaceChildren();
      body.append(el('p', null, 'Today\u2019s price: ' + el('b', null, fmt(fp.gallon) + ' per gallon').textContent + ' (' + fmt(fp.litre) + ' per litre)' + (fp.why.length ? '. Set by the economy and the world\u2019s oil trade: ' + fp.why.join(', ') + '.' : '.')));
      if (L) {
        const need = +(L.tank - L.fuel).toFixed(2);
        body.append(el('p', { class: 'note' }, 'Your ' + L.car.name + ': ' + L.fuel.toFixed(1) + ' of ' + L.tank + ' gal (' + Math.round(L.pct * 100) + '%). To fill: ' + need.toFixed(2) + ' gal, ' + fmt(need * fp.gallon) + '. Purse ' + fmt(s.cash || 0) + '.'));
        if (need >= 0.05) body.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { const r = fillUp(G); draw(r.msg); if (r.ok) G.ui.toast(r.msg, 'gold', 6500); } }, 'Fill the tank')));
      } else body.append(el('p', { class: 'note' }, 'You have no car of your own yet. The Motor Showroom next door sells them.'));
      if (msg) body.append(el('p', { class: 'note', style: { color: '#f0dfb5' } }, msg));
    };
    doc.append(el('div', { class: 'kick' }, 'River Road Gas & Service'), el('h2', null, 'The pumps'), body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Step away')));
    draw();
  });
}

// ---------------------------------------------------------------- King's Taxi: summonable anywhere
export async function taxiDestinations(G) {
  const T = await import('./taxi.js');
  const list = T.destinations(G).slice();
  const add = (name, x, z, kind) => { if (!Number.isFinite(x) || !Number.isFinite(z)) return; const i = list.findIndex((d) => d.name.toLowerCase() === name.toLowerCase()); if (i >= 0) list.splice(i, 1); list.unshift({ name, x, z, kind }); };
  add('River Road Gas & Service Station', (STATION.x0 + STATION.x1) / 2, 13.5, 'motor');
  add('The Esopus Motor Showroom', SHOWROOM.door.x, 15.5, 'motor');
  const sh = G.city?.stadium; if (sh) add('Kings Bend Ground (the Stadium)', sh.door?.x ?? sh.x ?? 1242, (sh.door?.z ?? sh.z ?? 0), 'stadium');
  add('The Capitol (the East Plaza)', 92, 0, 'landmark');
  add('Esopus Main Street', 980, -12, 'district');
  const cg = G.city?.college?.gate; if (cg) add('The Military College', cg.x, cg.z + 4, 'landmark');
  add("The Commander-in-Chief's Office (Military College)", 652.6, -151, 'landmark');
  if (G.city?.navalOfficeDoor) add("The Supreme Admiral's Office (Naval Academy)", G.city.navalOfficeDoor.x, G.city.navalOfficeDoor.z, 'landmark');
  const nv = G.city?.naval; if (nv) { const q = nv.gate || nv.entry || nv; if (Number.isFinite(q?.x)) add('The Naval Academy', q.x, q.z, 'landmark'); }
  else { const nr = (G.B?.rooms || []).find((r) => /naval/i.test(r.name || '')); if (nr) add('The Naval Academy', (nr.x0 + nr.x1) / 2, nr.z0 - 3, 'landmark'); }
  try { const C = await import('./cities.js'); for (const c of C.builtCities?.() || []) { const list = Array.isArray(c) ? c : [...(c.values?.() || [])]; for (const cc of list) if (cc?.statehouse) add(cc.statehouse.label || 'The State House of ' + cc.n, cc.statehouse.x, cc.statehouse.z, 'statehouse'); } } catch (e) { }
  for (const sp of G.director?.spots || []) if (/state ?house/i.test(sp.label || '') || sp.kind === 'statehouse') add(sp.label, sp.x, sp.z, 'statehouse');
  const towns = G.city?.towns || [];
  for (const t of towns) for (const [k, p] of Object.entries(t.pois || {})) if (/statehouse/i.test(k) && p) add(p.label || 'The State House', p.door?.x ?? p.x, p.door?.z ?? p.z, 'statehouse');
  return list;
}
export async function taxiQuote(G, dest, from = G.player.body.pos) {
  const T = await import('./taxi.js');
  return T.quote(G, dest, from);
}
export async function rideTaxi(G, dest) {
  const T = await import('./taxi.js');
  if (G.car?.driving) { G.ui.toast('Not while you are driving.'); return { ok: false }; }
  if (G._taxiSummon) return { ok: false };
  const q = T.quote(G, dest, G.player.body.pos);
  if (!T.payFare(G, q, dest)) { G.ui.toast('Your purse (' + fmt(G.career.s.cash || 0) + ') does not cover the fare of ' + fmt(q.fare) + '.'); return { ok: false, q }; }
  G._taxiSummon = true;
  try {
    G.ui.toast('King\u2019s Taxi: your car is here. ' + fmt(q.fare) + ' paid for ' + q.km + ' km to ' + dest.name + '.', '', 3000);
    await G.ui.fade(true, 420);
    const road = T.nearestRoad(G, dest.x, dest.z) || dest;
    const dx = dest.x - road.x, dz = dest.z - road.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, 3.5);
    if (G.player.state === 'seat') G.player.stand?.();
    G.teleport?.(road.x + dx / l * k, 0.1, road.z + dz / l * k, Math.atan2(dx, dz));
    if (G.clock) G.clock.minute += Math.max(1, Math.round(q.metres / 17 / 8));
    await sleep(250); await G.ui.fade(false, 520);
    G.ui.toast('Arrived: ' + dest.name + '. The King\u2019s Taxi thanks you.', 'gold', 5000);
  } finally { G._taxiSummon = false; }
  return { ok: true, q };
}
export async function taxiHailSheet(G) {
  if (G.car?.driving) { G.ui.toast('Not while you are driving.'); return; }
  const T = await import('./taxi.js');
  const here = { x: G.player.body.pos.x, z: G.player.body.pos.z };
  const dests = await taxiDestinations(G);
  const list = dests.map((d) => ({ ...d, q: T.quote(G, d, here) })).filter((d) => d.q.metres > 25).sort((a, b) => a.q.metres - b.q.metres);
  const F2 = T.fareFactors(G);
  return G.ui.sheet((doc, done) => {
    const body = el('div', { style: { maxHeight: '55vh', overflowY: 'auto' } });
    const search = el('input', { type: 'text', placeholder: 'Where to?\u2026', style: { width: '100%', boxSizing: 'border-box', padding: '6px', margin: '6px 0' } });
    const draw = () => {
      body.replaceChildren();
      const f = search.value.trim().toLowerCase();
      for (const d of list.filter((x) => !f || x.name.toLowerCase().includes(f)).slice(0, 80)) {
        const short = (G.career.s.cash || 0) < d.q.fare;
        body.append(row(el('span', null, d.name, el('div', { style: { fontSize: '11.5px', opacity: 0.7 } }, d.kind + ' \u00b7 ' + d.q.km + ' km from where you stand')),
          el('button', { class: 'btn small' + (short ? '' : ' primary'), disabled: short ? 'disabled' : null, onclick: () => { done(null); rideTaxi(G, d); } }, short ? fmt(d.q.fare) + ' \u00b7 purse short' : 'Ride \u00b7 ' + fmt(d.q.fare))));
      }
    };
    search.addEventListener('input', draw); search.addEventListener('keydown', (e) => e.stopPropagation());
    const why = [F2.rush ? 'rush hour' : '', F2.late ? 'late night' : '', F2.weather === 'storm' ? 'storm' : F2.wx > 1 ? 'rain' : '', F2.trafficK > 1.18 ? 'heavy traffic' : '', F2.demand > 1.1 ? 'high demand' : ''].filter(Boolean).join(', ');
    doc.append(el('div', { class: 'kick' }, "The King's Taxi \u00b7 ride-hailing"), el('h2', null, 'Where to?'),
      el('p', { class: 'note' }, 'Summoned to wherever you are now. Pick any destination, see the fare from here, pay from your purse and ride straight there. Fares follow distance, demand, traffic, the hour and the weather' + (why ? ' (now: ' + why + ')' : '') + '. A fifth of each fare goes to the town treasury. Purse ' + fmt(G.career.s.cash || 0) + '.'),
      search, body, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Not now')));
    draw();
  });
}
export async function taxiAppView(G, b) {
  b.append(el('h3', null, "The King's Taxi"), el('p', { style: { opacity: 0.8 } }, 'Summon a taxi from wherever you are, choose any district, landmark, shop, station or residence, see the fare from your current position and ride straight there. Fares follow distance, demand, traffic, the hour and the weather.'));
  b.append(el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: () => { G.phone?.close?.(); taxiHailSheet(G); } }, 'Summon a taxi')));
  const T = G.career.s.taxi; if (T) b.append(el('p', { class: 'note' }, 'Rides so far: ' + T.rides.length + ' \u00b7 operator ' + fmt(T.operator) + ' \u00b7 to the town treasury ' + fmt(T.treasury)));
  const L = fuelLevel(G); if (L) b.append(el('p', { class: 'note' }, 'Your ' + L.car.name + ': fuel ' + Math.round(L.pct * 100) + '% \u00b7 fuel today ' + fmt(fuelPrice(G).gallon) + '/gal'));
}

export function startMotors(G) {
  G.motors = { CATALOG, buyCar, sellCar, setActive, fillUp, fuelPrice, fuelLevel, taxiHailSheet, rideTaxi, refreshWorld, ownerOf };
  refreshWorld(G);
  (G.tickers ||= []).push((dt) => tickMotors(G, dt));
}
