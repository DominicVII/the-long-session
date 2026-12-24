// The world view of the atlas: a realistic continental chart. The Republic's continent lies in the middle, with the
// twenty states on their shared lattice; the six foreign powers sit on their own continents, islands and basins
// across the oceans, west to east by their clocks. Coastlines are roughened deterministically, the sea carries a
// shelf and depth shading, relief is drawn as hillshaded ranges, and every capital shows its own local time.
import { ONUM_CONTINENTS as CONT, ONUM_NATION_LATTICE as LAT, STATE_DEF } from '../game/atlasdata.js';
import { ZONES, zoneClock, offLabel, phaseIcon } from '../game/worldtime.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, a = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); for (const k of kids) n.append(k); return n; };
export const WORLD = { W: 1200, H: 700 };

// ---- deterministic roughness (seeded, never Math.random)
function edgeRng(sd) { let r = (Math.abs(Math.round(sd)) % 2147483646) + 1; return () => { r = (r * 16807) % 2147483647; return r / 2147483647 - 0.5; }; }
function roughOpen(pts, amp, lv, seed, closed) {
  let a = pts.map((p) => p.slice());
  for (let l = 0; l < lv; l++) {
    const b = [a[0]], n = closed ? a.length : a.length - 1;
    for (let i = 0; i < n; i++) {
      const u = a[i], v = a[(i + 1) % a.length], dx = v[0] - u[0], dy = v[1] - u[1], L = Math.hypot(dx, dy) || 1;
      const rnd = edgeRng(seed + Math.round(u[0] * 131 + u[1] * 17 + v[0] * 7 + v[1] * 311) + l * 977);
      const o = rnd() * L * amp * (L < 6 ? 0.4 : 1);
      b.push([(u[0] + v[0]) / 2 - dy / L * o, (u[1] + v[1]) / 2 + dx / L * o]);
      if (!closed || i < a.length - 1) b.push(v);
    }
    a = b;
  }
  return a;
}
const fmt = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
const coastD = (poly, seed, amp = 0.24, lv = 4) => 'M' + roughOpen(poly, amp, lv, seed, true).map(fmt).join(' L') + ' Z';
const lineD = (pts, seed, amp = 0.18, lv = 3) => 'M' + roughOpen(pts, amp, lv, seed, false).map(fmt).join(' L');
function smooth(pts, closed) {
  // Catmull-Rom through the points, as cubic beziers
  const n = pts.length; if (n < 3) return 'M' + pts.map(fmt).join(' L');
  const P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = 'M' + fmt(pts[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += ' C' + fmt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]) + ' ' + fmt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]) + ' ' + fmt(p2);
  }
  return d + (closed ? ' Z' : '');
}

// ---- projection: equirectangular, 1.9 px per degree of longitude, 2.6 per degree of latitude
const LON0 = -75, LON1 = 75, LAT0 = 78, LAT1 = -58;
export const px = (lon) => (lon - LON0) / (LON1 - LON0) * WORLD.W;
export const py = (lat) => (LAT0 - lat) / (LAT0 - LAT1) * WORLD.H;

// ---- the continents (lon, lat)
export const LANDS = {
  marches: { seed: 11, poly: [[-70, 58], [-66, 63], [-60, 65], [-55, 62], [-52, 57], [-49, 52], [-50, 46], [-47, 41], [-49, 35], [-52, 30], [-50, 25], [-54, 20], [-58, 16], [-62, 18], [-65, 23], [-68, 28], [-71, 34], [-69, 40], [-72, 46], [-73, 52]] },
  riftBasin: { seed: 17, poly: [[-27, 65], [-20, 68], [-12, 67], [-6, 64], [-4, 59], [-7, 54], [-13, 51], [-20, 52], [-26, 56], [-29, 60]] },
  pale: { seed: 23, poly: [[-34, 76], [-20, 77.5], [-5, 76.5], [10, 77.5], [24, 76], [33, 72], [30, 67], [22, 64.5], [12, 65.5], [4, 63], [-6, 64.5], [-15, 62.5], [-24, 64], [-32, 67], [-36, 71]] },
  republic: { seed: 31, poly: [[-38, 55], [-30, 58], [-20, 57], [-10, 58.5], [0, 57.5], [10, 58], [20, 56.5], [28, 54], [32, 49], [30, 44], [33, 39], [31, 33], [34, 28], [30, 23], [24, 19], [16, 17], [10, 14], [3, 16], [-4, 13], [-10, 15], [-17, 12], [-23, 16], [-28, 20], [-33, 24], [-36, 30], [-34, 36], [-38, 41], [-36, 47], [-39, 51]] },
  horn: { seed: 41, poly: [[-30, -14], [-20, -12], [-10, -13], [0, -11], [10, -13], [20, -12], [28, -15], [30, -20], [26, -25], [28, -31], [22, -36], [14, -39], [6, -37], [-2, -40], [-10, -38], [-18, -35], [-24, -30], [-28, -24], [-32, -19]] },
  reach: { seed: 53, poly: [[44, 60], [52, 64], [60, 63], [67, 60], [72, 54], [70, 48], [73, 42], [71, 35], [68, 30], [70, 24], [65, 18], [58, 15], [52, 18], [47, 22], [43, 28], [45, 34], [41, 40], [43, 47], [40, 53]] },
};
export const ISLES = { seed: 61, list: [
  [[36, -27], [41, -24], [47, -25], [50, -29], [47, -33], [41, -34], [36, -31]],
  [[53, -30], [58, -28], [61, -31], [58, -35], [53, -34]],
  [[31, -35], [35, -33], [37, -37], [33, -39]],
  [[45, -38], [50, -37], [51, -41], [46, -42]],
  [[63, -24], [67, -23], [68, -26], [64, -27]],
  [[38, -42], [42, -41], [43, -44], [39, -45]],
] };
const MINOR = [ // uninhabited skerries and islets, for a lived-in sea
  [[-44, 20], [-42, 21], [-41, 19], [-43, 18]], [[-45, 62], [-42, 63], [-41, 61]], [[37, 66], [40, 67], [41, 65], [38, 64]],
  [[-40, -8], [-37, -7], [-36, -9]], [[36, -6], [39, -5], [40, -8], [37, -9]], [[-58, 6], [-55, 7], [-54, 4], [-57, 3]],
];
// relief: ranges as ridge lines, drawn with a lit north-west flank and a shadowed south-east flank
const RANGES = {
  marches: [[[-64, 56], [-62, 46], [-64, 36], [-61, 26], [-60, 20]], [[-56, 50], [-55, 42], [-57, 34]]],
  riftBasin: [[[-24, 62], [-16, 60], [-9, 61]]],
  pale: [[[-28, 71], [-14, 70], [0, 71], [14, 70], [26, 71]]],
  republic: [[[-33, 50], [-32, 40], [-34, 30], [-31, 22]], [[-28, 46], [-27, 36], [-29, 26]], [[6, 52], [8, 44], [5, 36]]],
  horn: [[[-20, -20], [-8, -24], [4, -22], [16, -26]], [[-10, -32], [2, -33], [12, -31]]],
  reach: [[[62, 56], [64, 46], [62, 36], [65, 26]], [[56, 50], [57, 40], [55, 30]]],
};
const RIVERS = {
  republic: [[[-8, 56], [-7, 46], [-9, 36], [-7, 26], [-5, 15]], [[4, 46], [12, 44], [20, 40]]],
  riftBasin: [[[-25, 60], [-17, 58], [-8, 59]]],
  reach: [[[50, 58], [52, 46], [50, 34], [53, 20]]],
  marches: [[[-66, 40], [-58, 38], [-50, 40]]],
};
const SEAS = [ // name, lon, lat, rotation
  ['The Western Ocean', -44, 8, -70], ['The Eastern Ocean', 37, 8, 70], ['The Northern Sea', -44, 66, 0],
  ['The Pale Strait', -2, 61, 0], ['The Gulf of Holt', -42, 36, -80], ['The Strait of the Horn', 0, -3, 0],
  ['The Southern Sea', -6, -49, 0], ['The Isle Sea', 47, -17, 0], ['The Far Eastern Sea', 71, 0, 80],
];

const L = (poly) => poly.map(([lon, lat]) => [px(lon), py(lat)]);
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

// the Republic's lattice, mapped from atlas pixels into its continent: lon -34..30, lat 55..15
const AX = (x) => -34 + (x - 226) / (742 - 226) * 64;
const AY = (y) => 55 - (y - 146) / (476 - 146) * 40;
const atlasLL = (p) => [AX(p[0]), AY(p[1])];
function stateLattice(st) {
  const r = st.row | 0, c = st.col | 0; if (!LAT[r] || !LAT[r + 1] || !LAT[r][c] || !LAT[r][c + 1]) return null;
  return [LAT[r][c], LAT[r][c + 1], LAT[r + 1][c + 1], LAT[r + 1][c]].map(atlasLL);
}
// the Rift and the Free Marches share the western continent: the Rift holds its eastern uplands
const RIFT_SPLIT = [[-56.5, 66], [-55, 58], [-53.5, 50], [-55, 42], [-52.5, 34], [-54, 26], [-53, 15]];

function txt(x, y, t, a = {}) { const n = sv('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'font-family': 'Georgia,serif', ...a }); n.textContent = t; return n; }

export function drawWorldMap(G, V, onPick, opts = {}) {
  const { W, H } = WORLD;
  const relOf = opts.relOf || (() => 0), fill = opts.fill || (() => '#6d6a62');
  const states = opts.states || [], home = opts.home, natName = opts.natName || 'The Republic', minute = G.clock?.minute ?? 0;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Continental map of the world and its time zones', 'data-worldmap': '1', style: 'width:100%;height:auto;max-height:66vh;display:block;border-radius:10px;background:#071a28;border:1px solid #2b4459;touch-action:manipulation' });
  const defs = sv('defs');
  defs.append(sv('radialGradient', { id: 'wzSea', cx: '50%', cy: '45%', r: '78%' }, sv('stop', { offset: '0%', 'stop-color': '#1d5676' }), sv('stop', { offset: '55%', 'stop-color': '#113a55' }), sv('stop', { offset: '100%', 'stop-color': '#061826' })));
  const land = sv('linearGradient', { id: 'wzLand', x1: '0', y1: '0', x2: '0', y2: '1' }, sv('stop', { offset: '0%', 'stop-color': '#d9d3b4' }), sv('stop', { offset: '100%', 'stop-color': '#b9b58e' }));
  defs.append(land);
  const forest = sv('pattern', { id: 'wzForest', width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, sv('circle', { cx: 2, cy: 2, r: 1.1, fill: '#5f7d4a', opacity: 0.35 }), sv('circle', { cx: 5.5, cy: 5, r: 0.9, fill: '#4f7040', opacity: 0.3 }));
  defs.append(forest);
  svg.append(defs, sv('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#wzSea)' }));

  // graticule with degree labels
  const grat = sv('g', { 'pointer-events': 'none' });
  for (let lon = -75; lon <= 75; lon += 15) {
    const x = px(lon), tz = lon === 0;
    grat.append(sv('line', { x1: x, y1: 0, x2: x, y2: H, stroke: tz ? '#d9c48a' : '#3b6a86', 'stroke-width': tz ? 1.1 : 0.6, opacity: tz ? 0.55 : 0.45, 'stroke-dasharray': tz ? '6 4' : '' }));
    const lab = (lon === 0 ? '0°' : Math.abs(lon) + '°' + (lon < 0 ? 'W' : 'E'));
    grat.append(txt(Math.min(W - 16, Math.max(16, x)), 12, lab, { fill: tz ? '#e6d39a' : '#7fa6bd', 'font-size': 8.5, 'font-family': 'ui-monospace,Menlo,monospace' }));
    const off = Math.round(lon / 15);
    grat.append(txt(Math.min(W - 22, Math.max(22, x)), H - 6, off === 0 ? 'RST' : 'RST' + (off > 0 ? '+' : '−') + Math.abs(off), { fill: tz ? '#e6d39a' : '#6f97ad', 'font-size': 8, 'font-family': 'ui-monospace,Menlo,monospace' }));
  }
  for (let lat = 60; lat >= -45; lat -= 15) {
    const y = py(lat);
    grat.append(sv('line', { x1: 0, y1: y, x2: W, y2: y, stroke: lat === 0 ? '#9cc3d8' : '#3b6a86', 'stroke-width': lat === 0 ? 1 : 0.6, opacity: lat === 0 ? 0.55 : 0.45 }));
    grat.append(txt(18, y - 3, lat === 0 ? 'Equator' : Math.abs(lat) + '°' + (lat > 0 ? 'N' : 'S'), { fill: '#7fa6bd', 'font-size': 8.5, 'font-family': 'ui-monospace,Menlo,monospace', 'text-anchor': 'start' }));
  }
  for (const lat of [66.5, -66.5 + 8.5]) { const y = py(lat === 66.5 ? 66.5 : -50); grat.append(sv('line', { x1: 0, y1: y, x2: W, y2: y, stroke: '#6f97ad', 'stroke-width': 0.6, 'stroke-dasharray': '2 4', opacity: 0.4 })); }
  svg.append(grat);

  // land shapes
  const shapes = {};
  for (const [k, c] of Object.entries(LANDS)) shapes[k] = coastD(L(c.poly), c.seed);
  const isleD = ISLES.list.map((p, i) => coastD(L(p), ISLES.seed + i, 0.22, 3));
  const allD = Object.values(shapes).concat(isleD);

  // continental shelf
  svg.append(sv('path', { d: allD.join(' '), fill: 'none', stroke: '#3f86a6', 'stroke-width': 16, 'stroke-linejoin': 'round', opacity: 0.16, 'pointer-events': 'none' }));
  svg.append(sv('path', { d: allD.join(' '), fill: 'none', stroke: '#62a8c4', 'stroke-width': 6, 'stroke-linejoin': 'round', opacity: 0.2, 'pointer-events': 'none' }));

  const foe = G.seed.world?.foe;
  const realmTint = (k) => { if (foe === k) return '#7a3530'; const v = relOf(G, k); return v >= 25 ? '#4f7a55' : v <= -25 ? '#7d4a40' : '#6b7560'; };
  const landG = sv('g');
  const clip = sv('clipPath', { id: 'wzClipLand' }); for (const d of allD) clip.append(sv('path', { d })); defs.append(clip);

  // base land for the foreign continents
  for (const k of ['riftBasin', 'pale', 'horn', 'reach']) {
    landG.append(sv('path', { d: shapes[k], fill: 'url(#wzLand)' }));
    landG.append(sv('path', { d: shapes[k], fill: 'url(#wzForest)' }));
  }
  landG.append(sv('path', { d: shapes.marches, fill: realmTint('marches'), 'fill-opacity': 0.62 }));
  for (const k of ['riftBasin', 'pale', 'horn', 'reach']) landG.append(sv('path', { d: shapes[k], fill: realmTint(k), 'fill-opacity': 0.58 }));
  isleD.forEach((d) => { landG.append(sv('path', { d, fill: 'url(#wzLand)' }), sv('path', { d, fill: realmTint('isles'), 'fill-opacity': 0.6 })); });
  for (const [i, p] of MINOR.entries()) { const d = coastD(L(p), 90 + i, 0.2, 2); landG.append(sv('path', { d, fill: '#a9a984', stroke: '#e8e0c0', 'stroke-width': 0.6 })); }
  // the Republic's continent and its twenty states
  landG.append(sv('path', { d: shapes.republic, fill: 'url(#wzLand)' }));
  const repClip = sv('clipPath', { id: 'wzClipRep' }); repClip.append(sv('path', { d: shapes.republic })); defs.append(repClip);
  const stG = sv('g', { 'clip-path': 'url(#wzClipRep)' });
  const stateAnchors = [];
  for (const st of states) {
    const pts = stateLattice(st); if (!pts) continue;
    const P = L(pts), cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4;
    const on = V.sel === st.n, mine = home === st.n;
    const g = sv('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': st.n + ', ' + st.seats + ' seats' });
    const ti = sv('title'); ti.textContent = st.n + ': ' + st.seats + ' seats, unrest ' + Math.round(st.unrest || 0); g.append(ti);
    g.append(sv('path', { d: 'M' + P.map(fmt).join(' L') + ' Z', fill: fill(G, st, V.mode), 'fill-opacity': 0.9, stroke: on ? '#ffffff' : mine ? '#ffe39a' : '#2a2218', 'stroke-width': on ? 2.2 : mine ? 1.6 : 0.8, 'stroke-linejoin': 'round' }));
    g.onclick = () => onPick(st.n); g.onkeydown = (e) => { if (e.key === 'Enter') onPick(st.n); };
    stG.append(g); stateAnchors.push({ st, cx, cy, mine });
  }
  landG.append(stG);
  svg.append(landG);

  // relief: hillshaded ranges
  const relief = sv('g', { 'pointer-events': 'none', 'clip-path': 'url(#wzClipLand)' });
  for (const [k, rs] of Object.entries(RANGES)) for (const [i, r] of rs.entries()) {
    const pts = roughOpen(L(r), 0.08, 3, 200 + i, false);
    relief.append(sv('path', { d: smooth(pts.map(([x, y]) => [x + 2.2, y + 2.2]), false), fill: 'none', stroke: '#4a3b26', 'stroke-width': 5.5, opacity: 0.32, 'stroke-linecap': 'round' }));
    relief.append(sv('path', { d: smooth(pts.map(([x, y]) => [x - 1.2, y - 1.2]), false), fill: 'none', stroke: '#f3ecd2', 'stroke-width': 3.2, opacity: 0.55, 'stroke-linecap': 'round' }));
    // peaks
    for (let j = 1; j < pts.length - 1; j += 2) { const [x, y] = pts[j]; relief.append(sv('path', { d: 'M' + fmt([x - 4, y + 2.5]) + ' L' + fmt([x, y - 4]) + ' L' + fmt([x + 4, y + 2.5]) + ' Z', fill: '#efe7cc', stroke: '#5a4a32', 'stroke-width': 0.6, opacity: 0.85 })); }
    void k;
  }
  svg.append(relief);
  // rivers
  const riv = sv('g', { 'pointer-events': 'none', 'clip-path': 'url(#wzClipLand)' });
  for (const rs of Object.values(RIVERS)) for (const r of rs) riv.append(sv('path', { d: smooth(roughOpen(L(r), 0.1, 3, 300, false), false), fill: 'none', stroke: '#5aa2cc', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.9 }));
  svg.append(riv);

  // coastlines on top
  const coasts = sv('g', { 'pointer-events': 'none' });
  coasts.append(sv('path', { d: allD.join(' '), fill: 'none', stroke: '#efe6c8', 'stroke-width': 1.1, 'stroke-linejoin': 'round', opacity: 0.85 }));
  svg.append(coasts);

  // clickable foreign territories (transparent hit shapes over the land)
  const hit = (k, d, label) => {
    const on = V.sel === 'realm:' + k;
    const g = sv('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': label, 'data-realm': k });
    g.append(sv('path', { d, fill: '#ffffff', 'fill-opacity': on ? 0.12 : 0.001, stroke: on ? '#ffffff' : foe === k ? '#f08a7a' : 'none', 'stroke-width': on ? 2.4 : 1.8, 'stroke-linejoin': 'round' }));
    const ti = sv('title'); ti.setAttribute('data-zone-title', k); g.append(ti);
    g.onclick = () => onPick('realm:' + k); g.onkeydown = (e) => { if (e.key === 'Enter') onPick('realm:' + k); };
    svg.append(g); return g;
  };
  const cont = CONT;
  const nameOf = (k) => cont.find((c) => c.k === k)?.name || ZONES[k].realm;
  hit('marches', shapes.marches, nameOf('marches'));
  hit('rift', shapes.riftBasin, nameOf('rift'));
  hit('pale', shapes.pale, nameOf('pale'));
  hit('horn', shapes.horn, nameOf('horn'));
  hit('isles', isleD.join(' '), nameOf('isles'));
  hit('reach', shapes.reach, nameOf('reach'));

  // state labels
  for (const { st, cx, cy, mine } of stateAnchors) {
    svg.append(txt(cx, cy - 1, (mine ? '★ ' : '') + st.n, { fill: '#fff', 'font-size': 7.6, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0c141c;stroke-width:2.2px', 'pointer-events': 'none' }));
    svg.append(sv('circle', { cx: (cx - 10).toFixed(1), cy: (cy + 7.5).toFixed(1), r: 2.2, fill: (st.unrest || 0) > 55 ? '#d84a3a' : (st.unrest || 0) > 25 ? '#e0b040' : '#78b86a', stroke: '#101820', 'stroke-width': 0.5, 'pointer-events': 'none' }));
    svg.append(txt(cx + 2, cy + 10, st.seats + 's', { fill: '#f3ead2', 'font-size': 6.8, 'font-family': 'ui-monospace,Menlo,monospace', 'pointer-events': 'none' }));
  }

  // sea names
  for (const [n, lon, lat, rot] of SEAS) { const x = px(lon), y = py(lat); svg.append(txt(x, y, n, { fill: '#8fbad0', 'font-size': 10.5, 'font-style': 'italic', 'letter-spacing': '2px', opacity: 0.85, transform: rot ? 'rotate(' + rot + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' : '', 'pointer-events': 'none' })); }

  // capitals, realm names and live local times
  const caps = {
    us: [-2, 41], marches: [-63, 44], rift: [-16.5, 57.5], pale: [-1, 70], horn: [1, -25], isles: [43, -29.5], reach: [57, 41],
  };
  const labels = {
    us: [-2, 48.5], marches: [-63, 52], rift: [-16.5, 63.2], pale: [-1, 73.5], horn: [0, -18], isles: [49, -22], reach: [57, 50],
  };
  const timeNodes = [];
  for (const k of ['marches', 'rift', 'pale', 'horn', 'isles', 'reach', 'us']) {
    const z = ZONES[k], [cx, cy] = L([caps[k]])[0], [lx, ly] = L([labels[k]])[0];
    const isHome = k === 'us';
    if (isHome) {
      svg.append(sv('path', { d: star(cx, cy, 6, 2.6), fill: '#ffe39a', stroke: '#1b140c', 'stroke-width': 0.8, 'pointer-events': 'none' }));
      svg.append(txt(lx, ly, natName, { fill: '#fff4d0', 'font-size': 14, 'font-weight': 700, 'letter-spacing': '1.5px', style: 'paint-order:stroke;stroke:#0a1824;stroke-width:3.2px', 'pointer-events': 'none' }));
      svg.append(txt(cx, cy + 14, '✪ Nieuw Oranje, the capital', { fill: '#ffe9a8', 'font-size': 8, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.4px', 'pointer-events': 'none' }));
    } else {
      svg.append(sv('circle', { cx, cy, r: 3.4, fill: '#ffe39a', stroke: '#1b140c', 'stroke-width': 1, 'pointer-events': 'none' }));
      svg.append(sv('circle', { cx, cy, r: 1.2, fill: '#1b140c', 'pointer-events': 'none' }));
      svg.append(txt(cx + 6, cy + 3, z.city, { fill: '#fff4d0', 'font-size': 8.2, 'text-anchor': 'start', style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.4px', 'pointer-events': 'none' }));
      const f = foe === k;
      svg.append(txt(lx, ly, nameOf(k) + (f ? ' ⚔' : ''), { fill: '#f3ead2', 'font-size': 12.5, 'font-weight': 600, 'letter-spacing': '0.6px', style: 'paint-order:stroke;stroke:#0d1c28;stroke-width:2.8px', cursor: 'pointer', onclick: () => onPick('realm:' + k) }));
    }
    const ty = isHome ? ly + 13 : ly + 13;
    const t = txt(lx, ty, '', { 'font-size': 8.6, 'font-family': 'ui-monospace,Menlo,monospace', fill: '#d7ecf7', style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.6px', 'pointer-events': 'none', 'data-zone-map': k });
    svg.append(t); timeNodes.push([k, t]);
  }
  // the Rift's basin label link

  // compass rose and scale
  const rose = sv('g', { transform: 'translate(1150,52)', opacity: 0.85, 'pointer-events': 'none' }, sv('circle', { r: 17, fill: 'none', stroke: '#9db9c9', 'stroke-width': 0.9 }), sv('path', { d: 'M0,-15 L3.2,-3.2 L15,0 L3.2,3.2 L0,15 L-3.2,3.2 L-15,0 L-3.2,-3.2 Z', fill: '#e4d6ac', opacity: 0.85 }));
  rose.append(txt(0, -20, 'N', { fill: '#e4d6ac', 'font-size': 9 })); svg.append(rose);

  const paint = (m) => {
    for (const [k, t] of timeNodes) { const c = zoneClock(m, ZONES[k].off); t.textContent = phaseIcon(c.phase) + ' ' + c.hhmm + ' · ' + offLabel(ZONES[k].off) + (c.dayShift ? (c.dayShift > 0 ? ' (+1)' : ' (−1)') : ''); }
    for (const ti of svg.querySelectorAll('[data-zone-title]')) { const k = ti.getAttribute('data-zone-title'), c = zoneClock(m, ZONES[k].off); ti.textContent = nameOf(k) + ' · ' + ZONES[k].city + ': ' + c.hhmm + ' local (' + offLabel(ZONES[k].off) + '), ' + c.phase; }
  };
  paint(minute);
  svg._wzPaint = paint;
  void inPoly;
  return svg;
}
function star(cx, cy, R, r) { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; d += (i ? ' L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1); } return d + ' Z'; }
