// Maps drawn straight from the collision world: the round minimap turns with the camera and shows the floor
// you are on (indoors, the Capitol's rooms; outdoors, roads, blocks and water). The phone map is the same, north up.
import { clamp } from '../util.js';

const COL = { road: '#3b4049', walk: '#2c3139', ground: '#1b2a1e', bridge: '#4a4f57', quay: '#3a3a36', wharf: '#4a3d2c', porch: '#3a332a', building: '#566070', wall: '#8b8576', floor: '#2b2f37', stair: '#3a3e47', dais: '#3d3b33', water: '#1d3b5a', canalbed: '#1d3b5a', riverbed: '#1d3b5a' };
const FLOORISH = new Set(['road', 'walk', 'ground', 'bridge', 'quay', 'wharf', 'porch', 'floor', 'stair', 'dais', 'canalbed', 'riverbed']);

export class Minimap {
  constructor(G, canvas) {
    this.G = G; this.cv = canvas; this.ctx = canvas.getContext('2d'); this.t = 0; this.tmp = []; this.range = 62;
  }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.12;
    const G = this.G, cv = this.cv, x = this.ctx, W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
    if (!cv.offsetParent) return;
    const p = G.player.body.pos, cam = G.camera, d = cam.getWorldDirection(this._d || (this._d = cam.position.clone()));
    const yaw = Math.atan2(d.x, d.z);
    const driving = G.car?.driving, R = driving ? 120 : G.camIndoor ? 34 : this.range, s = (W / 2) / R;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    x.save(); x.beginPath(); x.arc(cx, cy, W / 2 - 2, 0, Math.PI * 2); x.clip();
    x.fillStyle = G.camIndoor ? '#14161b' : '#142018'; x.fillRect(0, 0, W, H);
    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const a = -s * cY, b = -s * sY, c = s * sY, dd = -s * cY;
    x.setTransform(a, b, c, dd, cx - a * p.x - c * p.z, cy - b * p.x - dd * p.z);
    const L = G.phys.query(p.x - R * 1.5, p.z - R * 1.5, p.x + R * 1.5, p.z + R * 1.5, this.tmp);
    const fy = p.y;
    // floors and the ground first, then walls standing at your height
    for (let pass = 0; pass < 2; pass++) for (const k of L) {
      const tag = k.tag;
      if (pass === 0) {
        if (!FLOORISH.has(tag)) continue;
        if (tag === 'canalbed' || tag === 'riverbed') { if (fy < -1.5) continue; }
        else if (k.y1 > fy + 0.45 || k.y1 < fy - 2.5) continue;
        x.fillStyle = COL[tag] || '#2a2f37';
      } else {
        if (FLOORISH.has(tag) || tag === 'prop' || tag === 'ceil' || tag === 'skin') continue;
        if (k.y0 > fy + 1.6 || k.y1 < fy + 0.9) continue;
        x.fillStyle = tag === 'building' ? COL.building : tag === 'car' ? '#6b6f78' : tag === 'tree' || tag === 'post' || tag === 'pole' ? '#55634f' : COL.wall;
      }
      if (k.t === 1) { x.beginPath(); x.arc(k.cx, k.cz, Math.max(k.r, 0.35), 0, Math.PI * 2); x.fill(); }
      else x.fillRect(k.x0, k.z0, k.x1 - k.x0, k.z1 - k.z0);
    }
    // people nearby
    for (const n of G.cast.list) {
      if (n.state === 'gone' || !n.shown) continue;
      if (Math.abs(n.pos.y - fy) > 2.5 || Math.abs(n.pos.x - p.x) > R || Math.abs(n.pos.z - p.z) > R) continue;
      x.fillStyle = n.role === 'staff' ? '#e8cf96' : n.role === 'member' ? '#8fb3e8' : n.deleg ? '#f0a08c' : 'rgba(220,220,220,.55)';
      x.beginPath(); x.arc(n.pos.x, n.pos.z, 0.55 / Math.max(0.6, s / 3) + 0.35, 0, Math.PI * 2); x.fill();
    }
    for (const t of G.traffic?.list || []) if (Math.abs(t.pos.x - p.x) < R * 1.4 && Math.abs(t.pos.z - p.z) < R * 1.4) { x.save(); x.translate(t.pos.x, t.pos.z); x.rotate(-t.yaw); x.fillStyle = '#9aa0a8'; x.fillRect(-0.9, -2.4, 1.8, 4.8); x.restore(); }
    // the state car
    if (G.car && !driving) { const cp = G.car.body.pos; x.save(); x.translate(cp.x, cp.z); x.rotate(-G.car.yaw); x.fillStyle = '#e8cf96'; x.fillRect(-1, -2.6, 2, 5.2); x.restore(); }
    x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0);
    // you: an arrow turned by how you face relative to the camera
    const rel = (driving ? G.car.yaw : G.player.yaw) - yaw;
    x.save(); x.translate(cx, cy); x.rotate(-rel);
    x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill(); x.restore();
    // where to go: on the map, or pinned to the rim
    const o = G.director?.obj;
    const mark = (wx, wz, col) => {
      const dx = wx - p.x, dz = wz - p.z, u = (-cY * dx + sY * dz) * s, v = (-sY * dx - cY * dz) * s, r = Math.hypot(u, v), lim = W / 2 - 16;
      const k = r > lim ? lim / r : 1;
      x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3;
      x.beginPath(); x.arc(cx + u * k, cy + v * k, r > lim ? 9 : 11, 0, Math.PI * 2); x.stroke(); x.fill();
    };
    if (o) mark(o.x, o.z, '#e8cf96');
    if (G.waypoint && (!o || o.label !== G.waypoint.label)) mark(G.waypoint.x, G.waypoint.z, '#7fd1c4');
    // north on the rim
    const nu = (-cY * 0 + sY * -1), nv = (-sY * 0 - cY * -1);
    x.fillStyle = '#c9a45c'; x.font = '600 22px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('N', cx + nu * (W / 2 - 18), cy + nv * (W / 2 - 18));
  }
}

// the phone map: north up, pan and zoom; view {cx, cz, scale (px per metre at 700px)}
export function drawWorld(G, cv, view) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, s = view.scale;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0d1410'; x.fillRect(0, 0, W, H);
  const ox = W / 2 - view.cx * s, oz = H / 2 - view.cz * s;
  x.setTransform(s, 0, 0, s, ox, oz);
  const R = W / 2 / s + 10;
  const L = G.phys.query(view.cx - R, view.cz - R, view.cx + R, view.cz + R, []);
  const order = ['ground', 'canalbed', 'riverbed', 'walk', 'quay', 'road', 'bridge', 'wharf', 'porch', 'building'];
  for (const tag of order) {
    x.fillStyle = COL[tag];
    for (const k of L) { if (k.tag !== tag || k.t === 1) continue; if (tag === 'building' || k.y1 < 1) x.fillRect(k.x0, k.z0, k.x1 - k.x0, k.z1 - k.z0); }
  }
  // the Capitol and the other buildings you can enter, from their rooms
  for (const r of G.B.rooms) {
    if (!r.indoor || r.y0 > 6 || r.y1 < 0) continue;
    x.fillStyle = r.key === 'district' ? 'rgba(0,0,0,0)' : 'rgba(214,205,186,.22)'; x.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  const at = (wx, wz) => [wx * s + ox, wz * s + oz];
  x.font = '600 15px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [n, wx, wz] of [['The Capitol', 0, -70], ['East Plaza', 95, 0], ['The Residence', 231, -50], ['Cannon Building', -10, 182], ['The Canal', 204, 60], ['Esopus', 990, -70], ['The river', 1096, 60], ['To Esopus', 560, -14]]) {
    const [X, Y] = at(wx, wz); if (X < -60 || X > W + 60 || Y < -20 || Y > H + 20) continue;
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillText(n, X + 1, Y + 1); x.fillStyle = '#e9dfc8'; x.fillText(n, X, Y);
  }
  // the car, the objective, your waypoint, you
  const dot = (wx, wz, col, r) => { const [X, Y] = at(wx, wz); x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.stroke(); x.fill(); };
  if (G.car) dot(G.car.body.pos.x, G.car.body.pos.z, '#e8cf96', 6);
  const o = G.director?.obj; if (o) dot(o.x, o.z, '#e8cf96', 9);
  if (G.waypoint) dot(G.waypoint.x, G.waypoint.z, '#7fd1c4', 9);
  const p = G.player.body.pos, [PX, PY] = at(p.x, p.z), yaw = G.car?.driving ? G.car.yaw : G.player.yaw;
  x.save(); x.translate(PX, PY); x.rotate(Math.PI - yaw);
  x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 4); x.lineTo(-9, 10); x.closePath(); x.stroke(); x.fill(); x.restore();
  x.fillStyle = '#c9a45c'; x.font = '600 16px system-ui, sans-serif'; x.fillText('N ↑', W - 30, 22);
}
export function worldPick(cv, view, e) {
  const r = cv.getBoundingClientRect(), k = cv.width / r.width;
  const X = (e.clientX - r.left) * k, Y = (e.clientY - r.top) * k;
  return { x: view.cx + (X - cv.width / 2) / view.scale, z: view.cz + (Y - cv.height / 2) / view.scale };
}
