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

  // every nation is its own sovereign power: distinct sovereign colours, never a hardcoded perpetual foe tint
  const foe = null;
  const realmTint = (k) => { if (SOVEREIGN_COLOR[k]) return SOVEREIGN_COLOR[k]; const v = relOf(G, k); return v >= 25 ? '#4f7a55' : v <= -25 ? '#7d4a40' : '#6b7560'; };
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
    g.append(sv('path', { d, fill: '#ffffff', 'fill-opacity': on ? 0.12 : 0.001, stroke: on ? '#ffffff' : 'none', 'stroke-width': on ? 2.4 : 1.8, 'stroke-linejoin': 'round' }));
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
      svg.append(txt(lx, ly, nameOf(k), { fill: '#f3ead2', 'font-size': 12.5, 'font-weight': 600, 'letter-spacing': '0.6px', style: 'paint-order:stroke;stroke:#0d1c28;stroke-width:2.8px', cursor: 'pointer', onclick: () => onPick('realm:' + k) }));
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
  try { decorateSovereignMap(svg, G, { states, onPick, hosted: !!opts.hosted }); } catch (e) { console.warn('world map sovereign overlay', e); }
  return svg;
}
function star(cx, cy, R, r) { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; d += (i ? ' L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1); } return d + ' Z'; }

// =====================================================================================================
// Sovereign World Map: live sovereign borders, land-taking & annexation shifts, active frontlines,
// alliances & treaties, and UN mandates — plus a place dossier for every proper place with a local
// geographical map inset and a deterministic offline photo plate. Strictly read-only on the save:
// never calls geoOf / worldDynamicsOf / territoriesOf / landLogOf / unAnnalsOf (they initialise state).
// =====================================================================================================

export const SOVEREIGN_COLOR = {
  us: '#c9a24a', reach: '#b5563c', marches: '#4f8a5b', horn: '#d08a3a', pale: '#5b7fb5', rift: '#4aa0a0', isles: '#8a6fb0',
  grey: '#8c98a4', amber: '#d9a520', northwater: '#6fb3d9', verdant: '#6fae4a', iron: '#7d7a86', lantern: '#e0c060', copper: '#c0703a', tidewater: '#3f8fb0',
};
const EXTRA_COLORS = ['#c25b8a', '#7a9a3a', '#3f7f9f', '#a0603f', '#6a5acd', '#b08050', '#4f9f7f', '#9f4f6f'];
export function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function prng(seed) { let r = (seed >>> 0) % 2147483646 || 1; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; }
const titleCase = (t) => String(t || '').replace(/\b\w/g, (c) => c.toUpperCase());
const arr = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.entries(x).map(([k, v]) => (v && typeof v === 'object' ? { id: v.id ?? k, ...v } : { id: k, value: v })) : []);
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'string' && x.trim() !== '' && Number.isFinite(+x) ? +x : null);
const idsOf = (x) => (x == null || x === false ? [] : Array.isArray(x) ? x : [x]);

const CAPS_LL = { us: [-2, 41], marches: [-63, 44], rift: [-16.5, 57.5], pale: [-1, 70], horn: [1, -25], isles: [43, -29.5], reach: [57, 41] };
const CAP_NAMES = { us: 'Nieuw Oranje', marches: 'Holt', rift: 'Lowbridge', pale: 'Winterkirk', horn: 'Sefet', isles: 'Culm', reach: 'Vara' };
const LAND_OF = { us: 'republic', marches: 'marches', rift: 'riftBasin', pale: 'pale', horn: 'horn', reach: 'reach', isles: 'isles' };
const NATION_BIOME = {
  us: 'riverfront', marches: 'alpine', rift: 'river', pale: 'pine', horn: 'desert', isles: 'harbor', reach: 'grain',
  grey: 'harbor', amber: 'pine', northwater: 'pine', verdant: 'river', iron: 'alpine', lantern: 'riverfront', copper: 'desert', tidewater: 'harbor',
};
const BIOME_TEXT = {
  riverfront: 'riverfront brick and domes', alpine: 'alpine peaks and canton valleys', river: 'wet river valley and weirs', pine: 'pine uplands and iron ridges',
  desert: 'hot semi-arid coast and desert citadel', harbor: 'maritime harbor and piers', grain: 'humid continental grain plain',
};
const STATE_BIOME = { dutch: 'riverfront', yankee: 'harbor', midlands: 'riverfront', prairie: 'grain', highplains: 'grain', mountain: 'alpine', pacific: 'harbor', delta: 'river' };
// canonical province geography (mirrors geopolitics PROVINCES; used when geo.provinces is not yet initialised)
const CANON_PROVINCES = [
  ['us_esopus', 'Esopus Valley', 'us', -2, 41, 1], ['us_north', 'Northern Frontier', 'us', 8, 47, 0], ['us_west', 'Westrun Basin', 'us', -18, 43, 0],
  ['reach_heart', 'Reach Crownlands', 'reach', 57, 41, 1], ['reach_west', 'Grain Marches', 'reach', 44, 44, 0], ['reach_south', 'Amber Steppe', 'reach', 58, 22, 0],
  ['pale_cit', 'Pale Citadel', 'pale', -1, 70, 1], ['pale_east', 'Frost Steppe', 'pale', 24, 62, 0], ['pale_west', 'Iron Uplands', 'pale', -16, 66, 0],
  ['march_vale', 'Marches Heartland', 'marches', -63, 44, 1], ['march_east', 'River Pass', 'marches', -42, 46, 0], ['march_north', 'High Timberlands', 'marches', -56, 58, 0],
  ['rift_basin', 'Rift Sanctuary', 'rift', -16.5, 57.5, 1], ['rift_south', 'Canyon Reach', 'rift', -14, 50, 0], ['rift_north', 'Ash Ridge', 'rift', -8, 63, 0],
  ['horn_cape', 'Horn Anchorage', 'horn', 1, -25, 1], ['horn_east', 'Strait Coast', 'horn', 18, -24, 0], ['horn_north', 'Cape Tradeports', 'horn', 0, -12, 0],
  ['isles_arch', 'Isles Admiralty', 'isles', 43, -29.5, 1], ['isles_north', 'Windward Cays', 'isles', 48, -14, 0], ['isles_west', 'Coral Channel', 'isles', 31, -28, 0],
];

// ---- nation registry (read-only) -------------------------------------------------------------------
const RISEN_IDS = { 'the Grey Coast': 'grey', 'the Amber Union': 'amber', 'the Northwater League': 'northwater', 'the Verdant Compact': 'verdant', 'the Iron Cantons': 'iron', 'the Lantern Republic': 'lantern', 'the Copper Dominion': 'copper', 'the Tidewater Federation': 'tidewater' };
const REALM_NAMES = { reach: 'the Reach', marches: 'the Free Marches', horn: 'the Horn League', pale: 'the Pale', rift: 'the Rift', isles: 'the Salt Isles' };
const FOUNDING_IDS = ['reach', 'marches', 'horn', 'pale', 'rift', 'isles'];

function nationRegistry(G) {
  const s = G?.career?.s || {};
  const geo = s.geo && typeof s.geo === 'object' ? s.geo : {};
  const gn = geo.n && typeof geo.n === 'object' ? geo.n : {};
  const repName = titleCase(G?.seed?.nation?.name || 'The Republic');
  const list = [{ id: 'us', key: 'us', name: repName, founding: true, live: true, home: 'us', capital: CAP_NAMES.us }];
  const alias = { us: 'us', republic: 'us', 'the republic': 'us', [repName.toLowerCase()]: 'us' };
  for (const k of FOUNDING_IDS) {
    list.push({ id: k, key: k, name: titleCase(gn[k]?.name || REALM_NAMES[k]), founding: true, live: !gn[k]?.dead, home: k, capital: CAP_NAMES[k] });
    alias[k] = k; alias[REALM_NAMES[k]] = k; alias[REALM_NAMES[k].replace(/^the /, '')] = k;
  }
  for (const [k, v] of Object.entries(gn)) {
    if (!v || typeof v !== 'object' || k === 'us' || FOUNDING_IDS.includes(k)) continue;
    const rid = RISEN_IDS[v.name];
    if (!rid && !v.from && !v.risen && !v.born) continue;
    const id = rid || k;
    if (list.some((n) => n.id === id)) continue;
    const fromKey = v.from ? (RISEN_IDS[gn[v.from]?.name] || v.from) : null;
    list.push({ id, key: k, name: titleCase(v.name || k), founding: false, risen: true, live: !v.dead, from: fromKey, home: fromKey && (FOUNDING_IDS.includes(fromKey) || fromKey === 'us') ? fromKey : null, capital: v.capital || null });
    alias[k] = id; alias[id] = id; if (v.name) { alias[String(v.name).toLowerCase()] = id; alias[String(v.name).toLowerCase().replace(/^the /, '')] = id; }
  }
  for (const n of list) { alias[n.id] = n.id; alias[n.name.toLowerCase()] = n.id; alias[n.name.toLowerCase().replace(/^the /, '')] = n.id; }
  return { list, alias, geo, gn };
}
const canonId = (reg, x) => { if (x == null) return null; if (typeof x === 'object') x = x.id ?? x.key ?? x.name ?? x.nation; const t = String(x).trim().toLowerCase(); return reg.alias[t] || reg.alias[t.replace(/^the /, '')] || t; };

// ---- province coordinates: geopolitics stores lon/lat ------------------------------------------------
function provXY(p, lonlatDefault) {
  let x = num(p.x), y = num(p.y);
  if ((x == null || y == null) && Array.isArray(p.pos)) { x = num(p.pos[0]); y = num(p.pos[1]); }
  if ((x == null || y == null) && p.lon != null) { x = num(p.lon); y = num(p.lat); lonlatDefault = true; }
  if (x == null || y == null) return null;
  const kind = p.coord || p.coords || '';
  if (kind === 'px') return [x, y];
  if (kind === 'norm' || (x >= 0 && x <= 1 && y >= 0 && y <= 1)) return [x * WORLD.W, y * WORLD.H];
  if (kind === 'lonlat' || lonlatDefault || p.lon != null) return [px(x), py(y)];
  if (x > WORLD.W || y > WORLD.H) return [x, y];
  if (x >= -75 && x <= 75 && y >= -58 && y <= 78 && (x < 0 || y < 0)) return [px(x), py(y)];
  return [x, y];
}
const centroidLL = (poly) => { let x = 0, y = 0; for (const p of poly) { x += p[0]; y += p[1]; } return [x / poly.length, y / poly.length]; };

function canonProvinces() {
  return CANON_PROVINCES.map(([id, name, core, lon, lat, cap]) => ({ id, name, owner: core, coreOwner: core, x: px(lon), y: py(lat), r: cap ? 26 : 19, contestedBy: [], unZone: null, lastChangedDay: null, history: [], kind: 'province', capital: !!cap, synthetic: true }));
}
function republicStates(G) {
  const AX = (x) => -34 + (x - 226) / (742 - 226) * 64, AY = (y) => 55 - (y - 146) / (476 - 146) * 40;
  const out = [];
  for (const st of G?.seed?.states || []) {
    const def = STATE_DEF.find((d) => d.n === st.n) || st;
    const r = def.row | 0, c = def.col | 0;
    if (!LAT[r] || !LAT[r + 1] || !LAT[r][c] || !LAT[r][c + 1]) continue;
    const [lon, lat] = centroidLL([LAT[r][c], LAT[r][c + 1], LAT[r + 1][c + 1], LAT[r + 1][c]].map((p) => [AX(p[0]), AY(p[1])]));
    out.push({ id: 'state:' + st.n, name: st.n, owner: 'us', coreOwner: 'us', x: px(lon), y: py(lat), r: 15, contestedBy: [], unZone: null, lastChangedDay: null, history: [], kind: 'state', biome: STATE_BIOME[def.cult] || 'riverfront', synthetic: true });
  }
  return out;
}

// ---- wars, alliances, history, UN -----------------------------------------------------------------
function pairOf(w) {
  const a = w.a ?? w.attacker ?? (Array.isArray(w.sides) ? w.sides[0] : null) ?? (Array.isArray(w.parties) ? w.parties[0] : null) ?? (Array.isArray(w.between) ? w.between[0] : null);
  const b = w.b ?? w.defender ?? (Array.isArray(w.sides) ? w.sides[1] : null) ?? (Array.isArray(w.parties) ? w.parties[1] : null) ?? (Array.isArray(w.between) ? w.between[1] : null);
  return [a, b];
}
const ended = (w) => !!(w.end || w.ended || w.over || ['ended', 'peace', 'closed', 'settled', 'history'].includes(String(w.status || w.state || '').toLowerCase()));

function readWars(G, reg) {
  const s = G?.career?.s || {}, geo = reg.geo;
  const src = [];
  if (Array.isArray(geo.wars)) src.push(...geo.wars); else if (Array.isArray(geo.war)) src.push(...geo.war);
  if (Array.isArray(s.wars)) src.push(...s.wars);
  const out = [], seen = new Set();
  for (const w of src) {
    if (!w || typeof w !== 'object' || ended(w)) continue;
    const [a0, b0] = pairOf(w); const a = canonId(reg, a0), b = canonId(reg, b0);
    if (!a || !b || a === b) continue;
    const key = [a, b].sort().join('|'); if (seen.has(key)) continue; seen.add(key);
    out.push({ a, b, since: w.since ?? w.day ?? w.start ?? null, front: w.front ?? null, ceasefire: !!(w.ceasefire || String(w.status).toLowerCase() === 'ceasefire') });
  }
  return out;
}

function readAlliances(G, reg) {
  const s = G?.career?.s || {}, geo = reg.geo, day = s.day ?? 0;
  const out = [], seen = new Set();
  const add = (a0, b0, t, o = {}) => {
    const a = canonId(reg, a0), b = canonId(reg, b0); if (!a || !b || a === b || a === 'un' || b === 'un') return;
    const key = [a, b].sort().join('|') + '|' + t; if (seen.has(key)) return; seen.add(key);
    out.push({ a, b, t, since: o.from ?? o.since ?? o.day ?? null, until: o.until ?? null, peace: !!o.peace, historic: o.historic || null });
  };
  for (const p of [...arr(geo.pact), ...arr(geo.pacts)]) {
    if (!p || typeof p !== 'object') continue;
    if (p.until != null && day && p.until < day && !p.historic) continue;
    add(p.a, p.b, p.t || p.type || 'pact', p);
  }
  for (const k of ['alliances', 'treaties']) for (const p of arr(geo[k])) if (p && typeof p === 'object') { const [a, b] = pairOf(p); add(a, b, p.t || p.type || (k === 'alliances' ? 'alliance' : 'treaty'), p); }
  for (const [k, d] of Object.entries(s.dip?.realms || {})) for (const t of arr(d?.treaties)) if (t && typeof t === 'object' && (t.until == null || !day || t.until >= day)) add('us', k, t.type || 'treaty', t);
  return out;
}

function readLandHistory(G, reg, provinces) {
  const geo = reg.geo;
  const out = [];
  const push = (e, kind) => {
    if (e == null) return;
    if (typeof e === 'string') { out.push({ day: null, kind, text: e }); return; }
    if (typeof e !== 'object') return;
    const day = e.day ?? e.d ?? e.date ?? null;
    let prov = e.province ?? e.prov ?? e.territory ?? e.region ?? e.name ?? null;
    if (prov == null && e.id && provinces.some((p) => p.id === e.id)) prov = e.id;
    if (typeof prov === 'string') prov = provinces.find((p) => p.id === prov)?.name || prov;
    const from = e.from ?? e.prev ?? e.prevOwner ?? e.loser ?? null, to = e.to ?? e.newOwner ?? e.winner ?? e.by ?? (kind === 'landLog' ? e.to : null);
    out.push({ day, kind: e.kind || e.type || kind, province: prov && typeof prov === 'object' ? prov.name || prov.id : prov, from: from != null ? canonId(reg, from) : null, to: to != null ? canonId(reg, to) : null, text: e.text ?? e.t ?? e.summary ?? e.why ?? null });
  };
  for (const e of arr(geo.landLog)) push(e, 'landLog');
  for (const k of ['annexations', 'borderChanges', 'transfers', 'landHistory', 'territoryHistory']) for (const e of arr(geo[k])) push(e, k === 'annexations' ? 'annexation' : 'transfer');
  for (const e of arr(geo.history)) {
    if (e && typeof e === 'object' && e.kind === 'peace_of_the_reach') continue;
    const t = typeof e === 'string' ? e : JSON.stringify(e || {});
    if (/annex|cede|ceded|territor|province|border|land|liberat|occup|restore/i.test(t)) push(e, 'history');
  }
  const seen = new Set();
  return out.filter((e) => { const k = [e.day, e.province, e.from, e.to].join('|') + (e.from || e.to ? '' : e.text); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => (b.day ?? 0) - (a.day ?? 0));
}

function readReachPeace(G, reg, wars) {
  const s = G?.career?.s || {}, geo = reg.geo;
  const active = wars.some((w) => [w.a, w.b].includes('reach') && [w.a, w.b].includes('us') && !w.ceasefire);
  const entries = [];
  let day = num(geo.reachWarEnded);
  for (const e of arr(geo.history)) if (e && typeof e === 'object' && (e.kind === 'peace_of_the_reach' || /peace of the reach/i.test(String(e.title || '')))) { entries.push({ day: e.day ?? null, text: e.text || e.title }); if (day == null) day = num(e.day); }
  for (const p of arr(geo.pact)) if (p?.historic === 'Peace of the Reach' && day == null) day = num(p.from);
  for (const w of arr(s.wg?.done)) {
    if (!w || typeof w !== 'object') continue;
    const ks = [w.a, w.b, ...String(w.key || '').split('|')].map((x) => canonId(reg, x));
    if (ks.includes('reach') && ks.includes('us')) entries.push({ day: w.end?.day ?? null, text: w.end?.why ? 'Last campaign: ' + w.end.why + '.' : '' });
  }
  for (const e of [...arr(s.un?.history), ...arr(s.unAnnals?.treaties)]) {
    const t = typeof e === 'string' ? e : JSON.stringify(e || {});
    if (/reach/i.test(t) && /peace|settle|end|armistice/i.test(t)) entries.push({ day: e?.day ?? null, text: typeof e === 'string' ? e : e.text || e.terms || e.title || '' });
  }
  entries.sort((a, b) => (b.day ?? 0) - (a.day ?? 0));
  if (day == null) day = entries.find((e) => e.day != null)?.day ?? null;
  return { settled: !active, active, day, entries, title: 'The Peace of the Reach' };
}

function readUN(G, reg) {
  const s = G?.career?.s || {};
  const un = s.un && typeof s.un === 'object' ? s.un : {};
  const an = s.unAnnals && typeof s.unAnnals === 'object' ? s.unAnnals : {};
  const resolutions = [], seen = new Set();
  for (const r of [...arr(un.resolutions), ...arr(un.history).filter((x) => x && typeof x === 'object' && (x.title || x.code) && !x.kind?.startsWith?.('peace')), ...arr(an.resolutions)]) {
    if (!r || typeof r !== 'object') continue;
    const key = (r.code || r.id || '') + '|' + (r.day ?? '') + '|' + (r.title || ''); if (seen.has(key)) continue; seen.add(key);
    resolutions.push({ code: r.code || r.id || 'UN', chamber: String(r.chamber || r.body || 'GA').toUpperCase().startsWith('S') ? 'SC' : 'GA', day: r.day ?? null, title: r.title || r.name || 'Resolution', outcome: String(r.outcome || r.status || 'recorded').toLowerCase() });
  }
  const rulings = [];
  const addRuling = (r, forceType) => {
    if (r == null) return;
    if (typeof r !== 'object') r = { target: r };
    const type = String(forceType || r.kind || r.type || r.ruling || 'ruling').toLowerCase();
    const provs = [...idsOf(r.provinceId), ...idsOf(r.provinces), ...idsOf(r.province), ...idsOf(r.territory), ...idsOf(r.zone)].map((x) => (x && typeof x === 'object' ? x.id ?? x.name : x)).filter((x) => x != null).map(String);
    const parties = idsOf(r.parties ?? r.between ?? r.nations).map((x) => canonId(reg, x)).filter(Boolean);
    const [a, b] = pairOf(r);
    if (a != null) parties.push(canonId(reg, a)); if (b != null && canonId(reg, b) !== 'un') parties.push(canonId(reg, b));
    const target = r.target ?? r.nation ?? r.state ?? null;
    rulings.push({
      id: r.id || r.code || null, code: r.code || null, type, day: r.day ?? null, title: r.title || r.name || null, text: r.text || r.summary || r.terms || '',
      provinces: [...new Set(provs)], parties: [...new Set(parties)], target: target != null ? canonId(reg, target) : null, owner: r.owner != null ? canonId(reg, r.owner) : null,
      active: !(r.active === false || ended(r) || ['lifted', 'expired', 'revoked'].includes(String(r.status || '').toLowerCase())),
      x: num(r.x), y: num(r.y),
    });
  };
  for (const src of [un.territorialRulings, un.rulings, an.territorialRulings]) for (const r of arr(src)) addRuling(r);
  for (const r of arr(un.peacekeeping)) addRuling(r, 'peacekeeping');
  for (const r of arr(un.sanctions)) addRuling(r, 'sanctions');
  for (const r of arr(un.ceasefires)) addRuling(r, 'ceasefire');
  // UN sanctions recorded as geopolitics pacts { a: 'un', b: target, t: 'sanction', un: true }
  const day = s.day ?? 0;
  for (const p of arr(reg.geo.pact)) if (p && (p.a === 'un' || p.b === 'un') && /sanction/.test(String(p.t)) && (p.until == null || !day || p.until >= day)) addRuling({ target: p.a === 'un' ? p.b : p.a, day: p.from, title: 'UN sanctions' }, 'sanctions');
  return { present: !!(s.un || s.unAnnals), resolutions: resolutions.sort((a, b) => (b.day ?? 0) - (a.day ?? 0)), rulings, treaties: [...arr(an.treaties), ...arr(un.treaties)].filter((t) => t && typeof t === 'object') };
}

export function buildWorldMapModel(G) {
  const reg = nationRegistry(G);
  const s = G?.career?.s || {}, geo = reg.geo;
  const colorOf = {};
  for (const n of reg.list) colorOf[n.id] = SOVEREIGN_COLOR[n.id] || EXTRA_COLORS[hashStr(n.id) % EXTRA_COLORS.length];
  const nameOfId = (id) => reg.list.find((n) => n.id === id)?.name || titleCase(REALM_NAMES[id] || id);

  let raw = null, source = 'canonical';
  for (const k of ['provinces', 'territories', 'regions']) { const v = geo[k] ?? s.geopolitics?.[k]; if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) { raw = arr(v); source = 'geo.' + k; break; } }
  let provinces;
  if (raw) {
    provinces = raw.filter((p) => p && typeof p === 'object').map((p, i) => {
      const xy = provXY(p, true);
      const owner = canonId(reg, p.owner ?? p.heldBy ?? p.controller ?? p.core) || 'us';
      const core = canonId(reg, p.coreOwner ?? p.core ?? p.homeland) || owner;
      const contested = idsOf(p.contestedBy).map((c) => canonId(reg, c)).filter((c) => c && c !== owner);
      const rr = num(p.r ?? p.radius);
      const r = rr == null ? (p.capital ? 26 : 19) : rr <= 12 ? Math.max(16, rr * 3.6) : Math.min(90, rr);
      const unZone = p.unZone === true ? (p.unStatus && p.unStatus !== 'sovereign' ? 'peacekeeping · ' + p.unStatus : 'peacekeeping') : p.unZone || null;
      return { id: String(p.id ?? 'p' + i), name: p.name || String(p.id ?? 'Province ' + (i + 1)), owner, coreOwner: core, x: xy ? xy[0] : null, y: xy ? xy[1] : null, r, contestedBy: [...new Set(contested)], unZone, unStatus: p.unStatus || null, lastChangedDay: p.lastChangedDay ?? p.since ?? null, history: arr(p.history), kind: 'province', capital: !!p.capital, biome: p.biome || null, synthetic: false };
    });
    const byCore = {};
    for (const p of provinces) (byCore[p.coreOwner] ||= []).push(p);
    for (const [core, ps] of Object.entries(byCore)) {
      const seat = CAPS_LL[core] || CAPS_LL[reg.list.find((n) => n.id === core)?.home] || [0, 30];
      ps.forEach((p, i) => { if (p.x != null) return; const a = (i / Math.max(1, ps.length)) * Math.PI * 2 + (hashStr(core) % 7); const rr = ps.length > 1 ? 3.2 : 0; p.x = px(seat[0] + Math.cos(a) * rr * 1.4); p.y = py(seat[1] + Math.sin(a) * rr); });
    }
  } else provinces = canonProvinces();
  const states = republicStates(G);

  const wars = readWars(G, reg);
  const alliances = readAlliances(G, reg);
  const land = readLandHistory(G, reg, provinces);
  const reach = readReachPeace(G, reg, wars);
  const un = readUN(G, reg);

  const nations = reg.list.filter((n) => n.live !== false).map((n) => {
    const held = provinces.filter((p) => p.owner === n.id);
    const core = provinces.filter((p) => p.coreOwner === n.id);
    const key = n.key;
    const rel = n.id === 'us' ? null : (geo.rel?.[key < 'us' ? key + '|us' : 'us|' + key] ?? s.realms?.[key] ?? s.realms?.[n.id] ?? null);
    const N = reg.gn[key] || {};
    const capProv = provinces.find((p) => p.coreOwner === n.id && p.capital) || core[0] || held[0];
    const capLL = CAPS_LL[n.id];
    let capXY;
    if (capLL) capXY = [px(capLL[0]), py(capLL[1])];
    else if (capProv) capXY = [capProv.x, capProv.y];
    else if (n.home && CAPS_LL[n.home]) { const h = hashStr(n.id); capXY = [px(CAPS_LL[n.home][0] + ((h % 100) / 100 - 0.5) * 8), py(CAPS_LL[n.home][1] + (((h >>> 8) % 100) / 100 - 0.5) * 5)]; }
    else capXY = [WORLD.W / 2, WORLD.H / 2];
    return {
      ...n, color: colorOf[n.id], held: held.length, core: core.length, share: provinces.length ? held.length / provinces.length : 0,
      annexed: held.filter((p) => p.coreOwner !== n.id).length, lost: core.filter((p) => p.owner !== n.id).length,
      standing: typeof rel === 'number' ? Math.round(rel) : null, status: N.st || null,
      wars: wars.filter((w) => w.a === n.id || w.b === n.id), allies: alliances.filter((p) => (p.a === n.id || p.b === n.id) && ['alliance', 'treaty', 'trade', 'research'].includes(p.t)),
      capitalXY: capXY, biome: NATION_BIOME[n.id] || NATION_BIOME[n.home] || 'riverfront',
    };
  });
  const base = { day: s.day ?? null, source, provinces, states, nations, wars, alliances, land, reach, un, colorOf, nameOfId, reg };
  const rts = buildRtsForces(G, base);
  base.forces = rts.forces;
  base.vectors = rts.vectors;
  return base;
}

// ---- RTS force counters & operational vectors (deterministic, pure read) ------------------------------
const SEA_LANES = {
  us: [-52, 34, '1st Atlantic Flotilla'],
  reach: [16, 44, 'Reach Coastal Squadron'],
  horn: [24, 15, 'Horn Strait Fleet'],
  isles: [60, 22, 'Isles Home Fleet'],
  pale: [-6, 18, 'Pale Gulf Flotilla'],
  marches: [36, 40, 'Marches River Patrol'],
  rift: [52, 30, 'Rift Offshore Squadron'],
};

export function buildRtsForces(G, model) {
  const s = G?.career?.s || {}, w = G?.seed?.world || {};
  const heat = Number(w.heat || 0);
  const warPairs = model.wars.filter((x) => !x.ceasefire);
  const atWar = new Set();
  for (const x of warPairs) { atWar.add(x.a); atWar.add(x.b); }
  const mobilized = !!(s.conflict?.acts || []).some((a) => a.k === 'mobilize' || a.k === 'war' || a.k === 'strike');
  const forces = [];

  for (const n of model.nations) {
    const [cx, cy] = n.capitalXY;
    const h = hashStr('force:' + n.id);
    const activeWar = atWar.has(n.id);
    const isUs = n.id === 'us';
    const baseStr = Math.max(1, Math.min(4, Math.round((n.held || 1) / 2) + (isUs ? 1 : 0) + (activeWar ? 1 : 0)));
    const readiness = Math.max(62, Math.min(100, (isUs ? (mobilized ? 96 : 84) : 74) + (activeWar ? 12 : 0) + Math.round(heat * 0.1) + (h % 9) - 4));
    // Army corps counter near capital
    forces.push({
      id: 'army:' + n.id,
      kind: 'army',
      code: activeWar || (isUs && mobilized) ? 'ARM' : 'INF',
      owner: n.id,
      name: isUs ? '1st Republic Corps' : n.name + ' Field Army',
      x: cx + (isUs ? 26 : ((h % 3) - 1) * 16),
      y: cy + (isUs ? -18 : 20),
      strength: baseStr,
      readiness,
      status: activeWar ? 'engaged' : (isUs && mobilized) ? 'mobilized' : 'garrison',
    });
    // Frontier garrison on a second held province if they hold >= 3
    const provs = model.provinces.filter((p) => p.owner === n.id && !p.capital && p.x != null);
    if (provs.length && (isUs || activeWar || provs.some((p) => p.contestedBy.length || p.coreOwner !== p.owner))) {
      const fp = provs.find((p) => p.contestedBy.length) || provs.find((p) => p.coreOwner !== p.owner) || provs[0];
      forces.push({
        id: 'guard:' + fp.id,
        kind: 'army',
        code: fp.contestedBy.length ? 'ARM' : 'INF',
        owner: n.id,
        provinceId: fp.id,
        name: fp.name + (fp.contestedBy.length ? ' Frontline Div' : ' Frontier Guard'),
        x: fp.x + 14,
        y: fp.y + 10,
        strength: Math.max(1, Math.min(4, baseStr - (fp.contestedBy.length ? 0 : 1))),
        readiness: Math.min(100, readiness + (fp.contestedBy.length ? 6 : -3)),
        status: fp.contestedBy.length ? 'engaged' : 'patrol',
      });
    }
    // Air wing for major powers
    if (isUs || activeWar || n.id === 'reach' || n.id === 'marches' || n.id === 'horn') {
      forces.push({
        id: 'air:' + n.id,
        kind: 'air',
        code: 'AIR',
        owner: n.id,
        name: isUs ? 'Republic Air Wing' : n.name + ' Air Command',
        x: cx - (isUs ? 26 : 18),
        y: cy - 22,
        strength: Math.max(1, Math.min(4, isUs ? 3 : activeWar ? 3 : 2)),
        readiness: Math.min(100, readiness + 2),
        status: activeWar ? 'sortie' : 'standby',
      });
    }
    // Naval squadron on sea lane
    const sl = SEA_LANES[n.id];
    if (sl) {
      forces.push({
        id: 'navy:' + n.id,
        kind: 'navy',
        code: 'NAV',
        owner: n.id,
        name: sl[2],
        x: px(sl[0]),
        y: py(sl[1]),
        strength: Math.max(1, Math.min(4, isUs || n.id === 'isles' || n.id === 'horn' ? 3 : 2)),
        readiness: Math.min(100, readiness),
        status: activeWar ? 'blockade' : 'patrol',
      });
    }
  }

  // UN Peacekeeper counters on UN-mandated provinces/rulings
  const seenUn = new Set();
  for (const p of model.provinces) {
    if (p.unZone && p.x != null) {
      seenUn.add(p.id);
      forces.push({
        id: 'un:' + p.id,
        kind: 'un',
        code: 'UN',
        owner: 'un',
        provinceId: p.id,
        name: 'UN Peacekeepers · ' + p.name,
        x: p.x - 16,
        y: p.y - 14,
        strength: 2,
        readiness: 92,
        status: 'peacekeeping',
      });
    }
  }
  for (const r of model.un.rulings || []) {
    if (/peacekeep|demilitar/.test(String(r.type || ''))) {
      const p = r.province ? model.provinces.find((x) => x.id === r.province || x.name === r.province) : null;
      const key = p ? p.id : (r.target || r.code || 'zone');
      if (seenUn.has(key)) continue;
      seenUn.add(key);
      const [ux, uy] = p ? [p.x, p.y] : nationAnchor(model, r.target || 'reach');
      forces.push({
        id: 'un:' + key,
        kind: 'un',
        code: 'UN',
        owner: 'un',
        provinceId: p?.id || null,
        name: 'UN Mission · ' + (p ? p.name : model.nameOfId(r.target || 'reach')),
        x: ux - 18,
        y: uy - 16,
        strength: 2,
        readiness: 90,
        status: 'peacekeeping',
      });
    }
  }

  // Operational vectors: active war clash arrows + strategic supply/trade corridors
  const vectors = [];
  for (const wr of model.wars) {
    const [ax, ay] = nationAnchor(model, wr.a), [bx, by] = nationAnchor(model, wr.b);
    vectors.push({ id: 'war:' + wr.a + '|' + wr.b, kind: wr.ceasefire ? 'ceasefire' : 'clash', a: wr.a, b: wr.b, ax, ay, bx, by, label: (wr.ceasefire ? 'Ceasefire: ' : 'Frontline: ') + model.nameOfId(wr.a) + ' → ' + model.nameOfId(wr.b) });
  }
  for (const al of model.alliances) {
    if (!['alliance', 'treaty', 'trade'].includes(al.t)) continue;
    const [ax, ay] = nationAnchor(model, al.a), [bx, by] = nationAnchor(model, al.b);
    vectors.push({ id: 'corridor:' + al.a + '|' + al.b, kind: 'corridor', a: al.a, b: al.b, ax, ay, bx, by, label: titleCase(al.t) + ' Corridor: ' + model.nameOfId(al.a) + ' ↔ ' + model.nameOfId(al.b) });
  }
  return { forces, vectors };
}


// ---- layers ------------------------------------------------------------------------------------------
function nationAnchor(model, id) {
  const n = model.nations.find((x) => x.id === id); if (n) return n.capitalXY;
  const p = model.provinces.find((x) => x.owner === id); return p ? [p.x, p.y] : [WORLD.W / 2, WORLD.H / 2];
}
function landPathOf(k) {
  if (k === 'isles') return ISLES.list.map((p, i) => coastD(L(p), ISLES.seed + i, 0.22, 3)).join(' ');
  const c = LANDS[k]; return c ? coastD(L(c.poly), c.seed) : '';
}

export function drawSovereignLayers(svg, G, model, layers, onSelect) {
  svg.querySelector('g[data-wm-layers]')?.remove();
  const defs = svg.querySelector('defs');
  const uid = 'wm' + (svg._wmUid ||= String(++WM_SEQ));
  if (defs && !defs.querySelector('#' + uid + 'Annex')) {
    defs.append(sv('pattern', { id: uid + 'Annex', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, sv('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#fff4d0', 'stroke-width': 1.6, opacity: 0.75 })));
    defs.append(sv('pattern', { id: uid + 'UN', width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, sv('circle', { cx: 2.5, cy: 2.5, r: 0.9, fill: '#6fb7ff', opacity: 0.8 })));
  }
  const g = sv('g', { 'data-wm-layers': '1' });
  const pick = (sel) => (e) => { if (!onSelect) return; e.stopPropagation(); onSelect(sel); };
  const clickable = onSelect ? 'cursor:pointer' : '';

  // sovereign borders: every province tinted and outlined in its live owner's colour
  const prov = sv('g', { 'data-wm-layer': 'borders', display: layers.borders ? '' : 'none' });
  for (const p of model.provinces) {
    if (p.x == null) continue;
    const col = model.colorOf[p.owner] || '#888';
    const c = sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r, fill: col, 'fill-opacity': 0.36, stroke: col, 'stroke-width': 2, 'data-wm-prov': p.id, style: clickable });
    const t = sv('title'); t.textContent = p.name + ' · held by ' + model.nameOfId(p.owner) + (p.coreOwner !== p.owner ? ' · core of ' + model.nameOfId(p.coreOwner) : ''); c.append(t);
    c.addEventListener('click', pick({ type: 'province', id: p.id }));
    prov.append(c);
    if (p.coreOwner !== p.owner) prov.append(sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r + 3, fill: 'none', stroke: model.colorOf[p.coreOwner] || '#fff', 'stroke-width': 1.6, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }));
    prov.append(txt(p.x, p.y + 3, p.name, { fill: '#fff', 'font-size': 7, 'font-weight': 600, 'pointer-events': 'none', style: 'paint-order:stroke;stroke:#0c141c;stroke-width:2.2px' }));
  }
  g.append(prov);

  // land & frontlines
  const land = sv('g', { 'data-wm-layer': 'land', display: layers.land ? '' : 'none' });
  for (const p of model.provinces) {
    if (p.x == null) continue;
    if (p.coreOwner !== p.owner) {
      land.append(sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r, fill: 'url(#' + uid + 'Annex)', 'pointer-events': 'none', 'data-wm-annexed': p.id }));
      land.append(txt(p.x, p.y - p.r - 4, '⚑ ' + (p.owner === p.coreOwner ? '' : 'held by ' + model.nameOfId(p.owner) + ', core of ' + model.nameOfId(p.coreOwner)), { fill: '#ffe39a', 'font-size': 7.4, 'pointer-events': 'none', style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.2px' }));
    }
    if (p.contestedBy.length) {
      const b = sv('g', { transform: 'translate(' + (p.x + p.r * 0.7).toFixed(1) + ',' + (p.y - p.r * 0.7).toFixed(1) + ')', 'data-wm-contested': p.id, style: clickable });
      b.append(sv('circle', { r: 8, fill: '#b3261e', stroke: '#ffe39a', 'stroke-width': 1.4 }));
      b.append(txt(0, 3.5, '⚔', { fill: '#fff', 'font-size': 10 }));
      const t = sv('title'); t.textContent = 'Contested: ' + p.name + ' — ' + model.nameOfId(p.owner) + ' vs ' + p.contestedBy.map(model.nameOfId).join(', '); b.append(t);
      b.addEventListener('click', pick({ type: 'province', id: p.id }));
      land.append(b);
    }
  }
  for (const w of model.wars) {
    const [ax, ay] = nationAnchor(model, w.a), [bx, by] = nationAnchor(model, w.b);
    const mx = (ax + bx) / 2, my = (ay + by) / 2 - 30;
    const cx = (ax + 2 * mx + bx) / 4, cy = (ay + 2 * my + by) / 4;
    const f = sv('g', { 'data-wm-front': w.a + '|' + w.b, style: clickable });
    f.append(sv('path', { d: 'M' + ax.toFixed(1) + ',' + ay.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + bx.toFixed(1) + ',' + by.toFixed(1), fill: 'none', stroke: w.ceasefire ? '#7fd1ff' : '#ff4d3d', 'stroke-width': 3, 'stroke-dasharray': '9 5', opacity: 0.9 }));
    f.append(sv('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 9, fill: w.ceasefire ? '#1d5f8a' : '#8f1d14', stroke: '#ffe39a', 'stroke-width': 1.3 }));
    f.append(txt(cx, cy + 3.6, w.ceasefire ? '☮' : '⚔', { fill: '#fff', 'font-size': 10.5 }));
    f.append(txt(cx, cy + 20, (w.ceasefire ? 'Ceasefire: ' : 'Front: ') + model.nameOfId(w.a) + ' – ' + model.nameOfId(w.b), { fill: '#ffd9cf', 'font-size': 8, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.4px' }));
    f.addEventListener('click', pick({ type: 'nation', id: w.a }));
    land.append(f);
  }
  if (model.reach.settled) {
    const mx = px(28), my = py(52);
    const m = sv('g', { 'data-wm-reach-peace': '1', style: clickable });
    m.append(sv('circle', { cx: mx.toFixed(1), cy: my.toFixed(1), r: 8, fill: '#1f5a3a', stroke: '#bfe8c8', 'stroke-width': 1.2 }));
    m.append(txt(mx, my + 3.5, '☮', { fill: '#eafff0', 'font-size': 10 }));
    m.append(txt(mx, my + 19, 'Peace of the Reach' + (model.reach.day ? ' · Day ' + model.reach.day : ' · history'), { fill: '#cdeed6', 'font-size': 8, 'font-style': 'italic', style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.4px' }));
    m.addEventListener('click', pick({ type: 'nation', id: 'reach' }));
    land.append(m);
  }
  g.append(land);

  // alliances & treaties
  const al = sv('g', { 'data-wm-layer': 'alliances', display: layers.alliances ? '' : 'none', 'pointer-events': 'none' });
  const style = { alliance: ['#ffd86b', 2.2, ''], treaty: ['#9fe0b0', 1.5, ''], trade: ['#8fc7ff', 1.2, '5 4'], research: ['#c9b6ff', 1, '2 4'] };
  for (const p of model.alliances) {
    const st = style[p.t]; if (!st) continue;
    const [ax, ay] = nationAnchor(model, p.a), [bx, by] = nationAnchor(model, p.b);
    const mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.min(80, Math.hypot(bx - ax, by - ay) * 0.22);
    al.append(sv('path', { d: 'M' + ax.toFixed(1) + ',' + ay.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + bx.toFixed(1) + ',' + by.toFixed(1), fill: 'none', stroke: st[0], 'stroke-width': st[1], 'stroke-dasharray': st[2], opacity: 0.85, 'data-wm-arc': p.t }));
  }
  g.append(al);

  // UN mandates
  const un = sv('g', { 'data-wm-layer': 'un', display: layers.un ? '' : 'none', 'pointer-events': 'none' });
  const provById = (id) => model.provinces.find((p) => p.id === id || p.name === id);
  for (const p of model.provinces) {
    if (!p.unZone || p.x == null) continue;
    un.append(sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r + 6, fill: 'url(#' + uid + 'UN)', stroke: '#6fb7ff', 'stroke-width': 2, 'stroke-dasharray': '3 3', 'data-wm-unzone': p.id }));
    un.append(txt(p.x, p.y + p.r + 18, 'UN · ' + (typeof p.unZone === 'string' ? p.unZone : 'peacekeeping zone'), { fill: '#bfe0ff', 'font-size': 7.4, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.2px' }));
  }
  for (const r of model.un.rulings) {
    if (!r.active) continue;
    const spots = [...new Set(r.provinces.map(provById).filter((p) => p && !p.unZone))].map((p) => [p.x, p.y, p.r]);
    if (!spots.length && r.provinces.some((id) => provById(id)?.unZone)) continue;
    if (!spots.length && r.x != null && r.y != null) { const xy = provXY(r, true); spots.push([xy[0], xy[1], 22]); }
    const sanc = /sanction/.test(r.type), cease = /cease|truce|armistice/.test(r.type), pk = /peacekeep/.test(r.type);
    if (!spots.length && !sanc && r.parties.length >= 2) { const [ax, ay] = nationAnchor(model, r.parties[0]), [bx, by] = nationAnchor(model, r.parties[1]); spots.push([(ax + bx) / 2, (ay + by) / 2 + 16, 14]); }
    if (!spots.length && r.target) { const [x, y] = nationAnchor(model, r.target); spots.push([x, y, 34]); }
    if (!spots.length && r.parties.length === 1) { const [x, y] = nationAnchor(model, r.parties[0]); spots.push([x, y, 34]); }
    for (const [x, y, rr] of spots) {
      if (x == null) continue;
      const m = sv('g', { 'data-wm-unruling': r.type });
      if (sanc) { m.append(sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: rr + 9, fill: 'none', stroke: '#ff9f43', 'stroke-width': 2.4, 'stroke-dasharray': '7 4' })); m.append(txt(x, y - rr - 12, 'UN sanctions', { fill: '#ffd2a1', 'font-size': 7.6, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.2px' })); }
      else if (cease) { m.append(sv('rect', { x: (x - 8).toFixed(1), y: (y - 8).toFixed(1), width: 16, height: 16, rx: 3, fill: '#e8f4ff', stroke: '#2b6fa8', 'stroke-width': 1.2, transform: 'rotate(45 ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' })); m.append(txt(x, y + 3.5, '☮', { fill: '#1d4f7a', 'font-size': 10 })); }
      else if (pk) { m.append(sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: rr + 6, fill: 'url(#' + uid + 'UN)', stroke: '#6fb7ff', 'stroke-width': 2 })); m.append(txt(x, y - rr - 9, 'UN peacekeepers', { fill: '#dff0ff', 'font-size': 7.6, 'font-weight': 700, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.2px' })); }
      else { m.append(sv('path', { d: 'M' + x.toFixed(1) + ',' + (y - rr - 14).toFixed(1) + ' l6,6 l-6,6 l-6,-6 Z', fill: '#f4e7b8', stroke: '#8a6a2a', 'stroke-width': 1.2 })); m.append(txt(x, y - rr - 18, /recogni/.test(r.type) ? 'UN border recognized' : /restore/.test(r.type) ? 'UN border restored' : 'UN ruling', { fill: '#f4e7b8', 'font-size': 7.4, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.2px' })); }
      const t = sv('title'); t.textContent = (r.code ? r.code + ' · ' : '') + (r.title || r.type); m.append(t);
      un.append(m);
    }
  }
  g.append(un);

  // risen nations: capital markers (founding capitals are already drawn by the base chart)
  const caps = sv('g', { 'data-wm-layer': 'risen' });
  for (const n of model.nations) {
    if (!n.risen) continue;
    const [x, y] = n.capitalXY;
    const m = sv('g', { 'data-wm-nation': n.id, style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': n.name + ' sovereign dossier' });
    m.append(sv('path', { d: star(x, y, 6, 2.6), fill: n.color, stroke: '#fff4d0', 'stroke-width': 1.2 }));
    m.append(txt(x, y - 9, n.name, { fill: '#fff4d0', 'font-size': 8.5, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.4px' }));
    m.addEventListener('click', pick({ type: 'nation', id: n.id }));
    caps.append(m);
  }
  g.append(caps);

  // RTS Tactical Layer: NATO-style military & UN force counters + animated operational vectors
  const rtsOn = layers.units !== false;
  const rtsG = sv('g', { 'data-wm-layer': 'units', display: rtsOn ? '' : 'none' });
  if (defs && !defs.querySelector('#' + uid + 'ArrRed')) {
    const mkArr = (id, fill) => sv('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, sv('path', { d: 'M0,1 L10,5 L0,9 z', fill }));
    defs.append(mkArr(uid + 'ArrRed', '#ff5247'), mkArr(uid + 'ArrCyan', '#5dd3ff'));
  }
  // Tactical vectors (animated clash vectors & supply corridors)
  for (const v of model.vectors || []) {
    const mx = (v.ax + v.bx) / 2, my = (v.ay + v.by) / 2 - (v.kind === 'clash' ? 38 : 22);
    if (v.kind === 'clash') {
      rtsG.append(sv('path', {
        d: 'M' + v.ax.toFixed(1) + ',' + v.ay.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + v.bx.toFixed(1) + ',' + v.by.toFixed(1),
        fill: 'none', stroke: '#ff5247', 'stroke-width': 2.6, 'stroke-dasharray': '8 5', 'marker-end': 'url(#' + uid + 'ArrRed)',
        class: 'wm-rts-march', 'data-wm-vector': v.id, 'pointer-events': 'none', opacity: 0.92,
      }));
    } else if (v.kind === 'corridor' && layers.alliances) {
      rtsG.append(sv('path', {
        d: 'M' + v.ax.toFixed(1) + ',' + v.ay.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + v.bx.toFixed(1) + ',' + v.by.toFixed(1),
        fill: 'none', stroke: '#5dd3ff', 'stroke-width': 1.2, 'stroke-dasharray': '3 6',
        class: 'wm-rts-corridor', 'data-wm-vector': v.id, 'pointer-events': 'none', opacity: 0.45,
      }));
    }
  }
  // NATO-style force chits (Army, Navy, Air, UN Peacekeepers)
  for (const f of model.forces || []) {
    const col = f.kind === 'un' ? '#2c7ec8' : (model.colorOf[f.owner] || '#6b7d8c');
    const border = f.status === 'engaged' ? '#ff6454' : f.kind === 'un' ? '#9fd4ff' : '#e6d7a8';
    const cg = sv('g', {
      transform: 'translate(' + f.x.toFixed(1) + ',' + f.y.toFixed(1) + ')',
      'data-wm-unit': f.id, 'data-wm-unit-kind': f.kind, 'data-wm-unit-owner': f.owner,
      class: 'wm-rts-unit', style: clickable, tabindex: 0, role: 'button', 'aria-label': f.name + ' (' + f.code + ', readiness ' + f.readiness + '%)',
    });
    // Chit body
    cg.append(sv('rect', { x: -12, y: -7.5, width: 24, height: 15, rx: 2.5, fill: '#0b1622', 'fill-opacity': 0.92, stroke: border, 'stroke-width': f.status === 'engaged' ? 1.6 : 1.1 }));
    // Owner color band on left
    cg.append(sv('rect', { x: -12, y: -7.5, width: 4.2, height: 15, rx: 1.5, fill: col }));
    // Symbol / code
    const sym = f.kind === 'navy' ? '⚓' : f.kind === 'air' ? '▲' : f.kind === 'un' ? 'UN' : f.code;
    cg.append(txt(2, 1.5, sym, { fill: f.kind === 'un' ? '#bfe3ff' : '#f4ecd8', 'font-size': f.kind === 'navy' || f.kind === 'air' ? 7.2 : 6.2, 'font-weight': 700, 'pointer-events': 'none' }));
    // Strength pips along bottom edge
    for (let i = 0; i < Math.min(4, f.strength); i++) {
      cg.append(sv('rect', { x: -6 + i * 4.5, y: 4.3, width: 3.2, height: 1.9, rx: 0.5, fill: f.status === 'engaged' ? '#ff7c6b' : '#d6b45a', 'pointer-events': 'none' }));
    }
    const tt = sv('title'); tt.textContent = f.name + ' · ' + f.code + ' · Strength ' + f.strength + '/4 · Readiness ' + f.readiness + '% (' + f.status + ')'; cg.append(tt);
    const selObj = f.provinceId ? { type: 'province', id: f.provinceId } : (f.owner !== 'un' ? { type: 'nation', id: f.owner } : { type: 'nation', id: 'us' });
    cg.addEventListener('click', pick(selObj));
    rtsG.append(cg);
  }
  g.append(rtsG);

  // Selection pulsing tactical ring placeholder (updated live on select)
  const selG = sv('g', { 'data-wm-selection-ring': '1', 'pointer-events': 'none' });
  g.append(selG);

  svg.append(g);
  return g;
}
let WM_SEQ = 0;

// ---- local geographical map inset ------------------------------------------------------------------
export function placeInsetSVG(G, model, place) {
  const [cx, cy] = place.xy;
  const span = place.span || 260;
  const w = span, h = span * 0.64;
  const x0 = Math.max(-20, Math.min(WORLD.W - w + 20, cx - w / 2)), y0 = Math.max(-20, Math.min(WORLD.H - h + 20, cy - h / 2));
  const uid = 'ins' + hashStr(place.key);
  const svg = sv('svg', { viewBox: x0.toFixed(1) + ' ' + y0.toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1), 'data-wm-inset': place.key, role: 'img', 'aria-label': 'Local geographical map of ' + place.name, style: 'width:100%;height:auto;display:block;border-radius:8px;border:1px solid #2b4459;background:#071a28' });
  const defs = sv('defs');
  defs.append(sv('radialGradient', { id: uid + 'sea', cx: '50%', cy: '45%', r: '80%' }, sv('stop', { offset: '0%', 'stop-color': '#1d5676' }), sv('stop', { offset: '100%', 'stop-color': '#061826' })));
  svg.append(defs, sv('rect', { x: x0 - 50, y: y0 - 50, width: w + 100, height: h + 100, fill: 'url(#' + uid + 'sea)' }));
  const grat = sv('g', { 'pointer-events': 'none', opacity: 0.55 });
  for (let lon = -75; lon <= 75; lon += 5) { const x = px(lon); grat.append(sv('line', { x1: x, y1: 0, x2: x, y2: WORLD.H, stroke: '#3b6a86', 'stroke-width': 0.5 })); if (x > x0 && x < x0 + w) grat.append(txt(x + 2, y0 + 7, Math.abs(lon) + '°' + (lon < 0 ? 'W' : lon > 0 ? 'E' : ''), { fill: '#7fa6bd', 'font-size': 5, 'text-anchor': 'start' })); }
  for (let lat = 75; lat >= -55; lat -= 5) { const y = py(lat); grat.append(sv('line', { x1: 0, y1: y, x2: WORLD.W, y2: y, stroke: '#3b6a86', 'stroke-width': 0.5 })); if (y > y0 && y < y0 + h) grat.append(txt(x0 + 2, y - 2, Math.abs(lat) + '°' + (lat < 0 ? 'S' : 'N'), { fill: '#7fa6bd', 'font-size': 5, 'text-anchor': 'start' })); }
  svg.append(grat);
  const allD = Object.keys(LANDS).map(landPathOf).concat(landPathOf('isles'));
  svg.append(sv('path', { d: allD.join(' '), fill: 'none', stroke: '#3f86a6', 'stroke-width': 10, opacity: 0.25 }));
  svg.append(sv('path', { d: allD.join(' '), fill: '#cdbf95', stroke: '#f1e8c8', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }));
  const clip = sv('clipPath', { id: uid + 'clip' }); for (const d of allD) clip.append(sv('path', { d })); defs.append(clip);
  // elevation contours
  const cont = sv('g', { 'clip-path': 'url(#' + uid + 'clip)', 'pointer-events': 'none', fill: 'none', 'data-wm-contours': '1' });
  for (const c of Object.values(LANDS)) { const [lx, ly] = centroidLL(c.poly); for (const [sc, col] of [[0.84, '#b39b68'], [0.66, '#9c8452'], [0.48, '#86703f'], [0.3, '#705c30']]) { const pts = c.poly.map(([lo, la]) => [px(lx + (lo - lx) * sc), py(ly + (la - ly) * sc)]); cont.append(sv('path', { d: smooth(pts, true), stroke: col, 'stroke-width': 0.7, opacity: 0.75 })); } }
  svg.append(cont);
  const relief = sv('g', { 'pointer-events': 'none', 'clip-path': 'url(#' + uid + 'clip)' });
  for (const rs of Object.values(RANGES)) for (const [i, r] of rs.entries()) { const pts = roughOpen(L(r), 0.08, 3, 200 + i, false); relief.append(sv('path', { d: smooth(pts, false), fill: 'none', stroke: '#5a4a32', 'stroke-width': 3.2, opacity: 0.55, 'stroke-linecap': 'round' })); for (let j = 1; j < pts.length - 1; j += 2) { const [x, y] = pts[j]; relief.append(sv('path', { d: 'M' + fmt([x - 4, y + 2.5]) + ' L' + fmt([x, y - 4]) + ' L' + fmt([x + 4, y + 2.5]) + ' Z', fill: '#efe7cc', stroke: '#5a4a32', 'stroke-width': 0.6 })); } }
  svg.append(relief);
  const riv = sv('g', { 'pointer-events': 'none', 'clip-path': 'url(#' + uid + 'clip)' });
  for (const rs of Object.values(RIVERS)) for (const r of rs) riv.append(sv('path', { d: smooth(roughOpen(L(r), 0.1, 3, 300, false), false), fill: 'none', stroke: '#5aa2cc', 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
  svg.append(riv);
  // neighbouring sovereign borders by live owner
  const near = [...model.provinces, ...(place.type === 'state' ? model.states : [])];
  for (const p of near) {
    if (p.x == null || Math.abs(p.x - cx) > w || Math.abs(p.y - cy) > h) continue;
    const col = model.colorOf[p.owner] || '#888';
    svg.append(sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r, fill: col, 'fill-opacity': 0.36, stroke: col, 'stroke-width': 1.4 }));
    if (p.coreOwner !== p.owner) svg.append(sv('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r + 2.5, fill: 'none', stroke: model.colorOf[p.coreOwner] || '#fff', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }));
    svg.append(txt(p.x, p.y + 2.5, p.name, { fill: '#fff', 'font-size': 6.2, style: 'paint-order:stroke;stroke:#0c141c;stroke-width:2px', 'pointer-events': 'none' }));
  }
  for (const n of model.nations) { const [x, y] = n.capitalXY; if (Math.abs(x - cx) > w / 2 + 10 || Math.abs(y - cy) > h / 2 + 10) continue; svg.append(sv('rect', { x: (x - 2.6).toFixed(1), y: (y - 2.6).toFixed(1), width: 5.2, height: 5.2, fill: '#ffe39a', stroke: '#1b140c', 'stroke-width': 0.8, transform: 'rotate(45 ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' })); }
  svg.append(sv('path', { d: 'M' + cx.toFixed(1) + ',' + (cy + 2).toFixed(1) + ' c-7,-9 -7,-16 0,-16 c7,0 7,7 0,16 Z', fill: '#e23b2f', stroke: '#fff', 'stroke-width': 1.2, 'data-wm-pin': '1' }));
  svg.append(sv('circle', { cx: cx.toFixed(1), cy: (cy - 9).toFixed(1), r: 2.4, fill: '#fff' }));
  const rx = x0 + w - 14, ry = y0 + 18;
  svg.append(sv('path', { d: 'M' + rx + ',' + (ry - 10) + ' L' + (rx + 3) + ',' + ry + ' L' + rx + ',' + (ry + 10) + ' L' + (rx - 3) + ',' + ry + ' Z', fill: '#e4d6ac', stroke: '#1b140c', 'stroke-width': 0.5 }));
  svg.append(txt(rx, ry - 12, 'N', { fill: '#e4d6ac', 'font-size': 6.5 }));
  return svg;
}

// ---- deterministic offline photo plate -------------------------------------------------------------
const llOf = (x, y) => [LON0 + x / WORLD.W * (LON1 - LON0), LAT0 - y / WORLD.H * (LAT0 - LAT1)];
export function coordText(x, y) { const [lon, lat] = llOf(x, y); return Math.abs(lat).toFixed(1) + '°' + (lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(lon).toFixed(1) + '°' + (lon >= 0 ? 'E' : 'W'); }

export function placePhotoSVG(place) {
  const W = 480, H = 270, biome = BIOME_TEXT[place.biome] ? place.biome : 'riverfront';
  const rnd = prng(hashStr('photo:' + place.key));
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'data-wm-photo': place.key, 'data-wm-biome': biome, role: 'img', 'aria-label': 'Photo plate of ' + place.name, style: 'width:100%;height:auto;display:block;border-radius:8px;border:1px solid #3a3222' });
  const uid = 'ph' + hashStr(place.key);
  const sky = { riverfront: ['#8fb4d6', '#e9d9b4'], alpine: ['#6f9fd0', '#dfe9f2'], river: ['#9bb8c8', '#e3e6d8'], pine: ['#7f9bb5', '#d6dde0'], desert: ['#5aa0d8', '#f3dcae'], harbor: ['#7aa6c8', '#e6e2cf'], grain: ['#86b0d8', '#f0e3b0'] }[biome];
  const defs = sv('defs');
  defs.append(sv('linearGradient', { id: uid + 's', x1: 0, y1: 0, x2: 0, y2: 1 }, sv('stop', { offset: '0%', 'stop-color': sky[0] }), sv('stop', { offset: '100%', 'stop-color': sky[1] })));
  svg.append(defs, sv('rect', { width: W, height: H, fill: 'url(#' + uid + 's)' }));
  svg.append(sv('circle', { cx: (60 + rnd() * 360).toFixed(1), cy: (30 + rnd() * 40).toFixed(1), r: biome === 'desert' ? 22 : 16, fill: biome === 'pine' ? '#f4f1e0' : '#fff3c4', opacity: 0.9 }));
  for (let i = 0; i < 4; i++) svg.append(sv('ellipse', { cx: (rnd() * W).toFixed(1), cy: (20 + rnd() * 50).toFixed(1), rx: (30 + rnd() * 50).toFixed(1), ry: (8 + rnd() * 6).toFixed(1), fill: '#ffffff', opacity: biome === 'desert' ? 0.25 : 0.55 }));
  const seedOff = hashStr(place.key) % 400;
  const ridge = (base, amp, col, off, snow) => {
    const pts = [];
    for (let x = 0; x <= W; x += 24) pts.push([x, base - Math.abs(Math.sin((x + off) * 0.013 + off)) * amp - rnd() * amp * 0.35]);
    svg.append(sv('path', { d: 'M0,' + H + ' L' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L') + ' L' + W + ',' + H + ' Z', fill: col }));
    if (snow) for (const [x, y] of pts) if (y < base - amp * 0.55) svg.append(sv('path', { d: 'M' + (x - 9) + ',' + (y + 12) + ' L' + x + ',' + y.toFixed(1) + ' L' + (x + 9) + ',' + (y + 12) + ' L' + (x + 3) + ',' + (y + 9) + ' L' + (x - 2) + ',' + (y + 11) + ' Z', fill: '#f7fbff' }));
  };
  const pine = (x, y, s, col = '#23432c') => { x = +x.toFixed(1); y = +y.toFixed(1); svg.append(sv('path', { d: 'M' + x + ',' + (y - 26 * s).toFixed(1) + ' L' + (x - 9 * s).toFixed(1) + ',' + y + ' L' + (x + 9 * s).toFixed(1) + ',' + y + ' Z M' + x + ',' + (y - 18 * s).toFixed(1) + ' L' + (x - 12 * s).toFixed(1) + ',' + (y + 8 * s).toFixed(1) + ' L' + (x + 12 * s).toFixed(1) + ',' + (y + 8 * s).toFixed(1) + ' Z', fill: col }), sv('rect', { x: (x - 1.5 * s).toFixed(1), y, width: 3 * s, height: 6 * s, fill: '#4a3322' })); };
  const house = (x, y, w, h, wall, roof, dome) => {
    svg.append(sv('rect', { x: x.toFixed(1), y: y - h, width: w, height: h, fill: wall, stroke: '#2a2118', 'stroke-width': 0.8 }));
    if (dome) svg.append(sv('path', { d: 'M' + x.toFixed(1) + ',' + (y - h) + ' a' + w / 2 + ',' + w / 2 + ' 0 0 1 ' + w + ',0 Z', fill: roof }), sv('rect', { x: (x + w / 2 - 1.5).toFixed(1), y: y - h - w / 2 - 8, width: 3, height: 9, fill: roof }));
    else svg.append(sv('path', { d: 'M' + (x - 2).toFixed(1) + ',' + (y - h) + ' L' + (x + w / 2).toFixed(1) + ',' + (y - h - w * 0.45).toFixed(1) + ' L' + (x + w + 2).toFixed(1) + ',' + (y - h) + ' Z', fill: roof }));
    for (let wy = y - h + 5; wy < y - 4; wy += 9) for (let wx = x + 4; wx < x + w - 4; wx += 8) svg.append(sv('rect', { x: wx.toFixed(1), y: wy, width: 3.5, height: 5, fill: '#f3e3a8', opacity: 0.85 }));
  };
  if (biome === 'alpine') {
    ridge(150, 110, '#7d8aa0', seedOff, true); ridge(185, 70, '#5f6d80', seedOff + 90, true);
    svg.append(sv('rect', { x: 0, y: 200, width: W, height: 70, fill: '#6f8a4e' }));
    for (let i = 0; i < 14; i++) pine(10 + rnd() * 460, 205 + rnd() * 40, 0.6 + rnd() * 0.6, '#1f3f2a');
    house(200, 236, 34, 26, '#8a6a4a', '#4a2f22'); house(238, 238, 26, 20, '#a08464', '#4a2f22');
    svg.append(sv('path', { d: 'M215,206 L215,184 L232,189 L215,194 Z', fill: '#c9a24a', stroke: '#3a2a1a', 'stroke-width': 0.8 }));
  } else if (biome === 'desert') {
    ridge(170, 40, '#c9a36a', seedOff, false);
    svg.append(sv('rect', { x: 0, y: 170, width: W, height: 40, fill: '#2f7fa8' }), sv('rect', { x: 0, y: 206, width: W, height: 64, fill: '#dcb878' }));
    svg.append(sv('rect', { x: 180, y: 120, width: 120, height: 70, fill: '#c8a06a', stroke: '#6a4a2a', 'stroke-width': 1 }));
    for (let x = 180; x < 300; x += 14) svg.append(sv('rect', { x, y: 112, width: 8, height: 9, fill: '#c8a06a', stroke: '#6a4a2a', 'stroke-width': 0.6 }));
    svg.append(sv('rect', { x: 166, y: 96, width: 22, height: 94, fill: '#bd945e', stroke: '#6a4a2a' }), sv('rect', { x: 292, y: 96, width: 22, height: 94, fill: '#bd945e', stroke: '#6a4a2a' }));
    svg.append(sv('path', { d: 'M214,190 L214,160 a26,26 0 0 1 52,0 L266,190 Z', fill: '#5a3a22' }));
    svg.append(sv('path', { d: 'M300,170 a22,22 0 0 1 44,0 Z', fill: '#3f8f8a' }), sv('rect', { x: 318, y: 128, width: 8, height: 22, fill: '#d8c49a' }));
    for (let i = 0; i < 3; i++) { const x = 30 + i * 26; svg.append(sv('rect', { x, y: 190, width: 3, height: 30, fill: '#6a4a2a' }), sv('path', { d: 'M' + (x + 1) + ',190 q-16,-6 -22,4 M' + (x + 1) + ',190 q16,-6 22,4 M' + (x + 1) + ',190 q-6,-16 -14,-18 M' + (x + 1) + ',190 q6,-16 14,-18', stroke: '#3f6a34', 'stroke-width': 2, fill: 'none' })); }
    svg.append(sv('path', { d: 'M350,206 L440,206 L430,196 L360,196 Z', fill: '#6a4a2a' }), sv('path', { d: 'M396,196 L396,160 L420,192 Z', fill: '#f3ead2' }));
  } else if (biome === 'harbor') {
    ridge(150, 50, '#6d7f8a', seedOff, false);
    svg.append(sv('rect', { x: 0, y: 150, width: W, height: 120, fill: '#2c6286' }));
    for (let i = 0; i < 18; i++) svg.append(sv('path', { d: 'M' + (rnd() * W).toFixed(1) + ',' + (160 + rnd() * 100).toFixed(1) + ' h' + (8 + rnd() * 18).toFixed(1), stroke: '#bfe0f0', 'stroke-width': 1, opacity: 0.5 }));
    for (let i = 0; i < 6; i++) house(20 + i * 40, 156, 30, 26 + (hashStr(place.key + i) % 18), ['#b8b0a0', '#a05848', '#d8d0b8'][i % 3], '#3a3a44');
    svg.append(sv('rect', { x: 0, y: 214, width: 300, height: 14, fill: '#6a5640' }));
    for (let x = 6; x < 300; x += 22) svg.append(sv('rect', { x, y: 228, width: 4, height: 30, fill: '#4a3a2a' }));
    for (const [bx, sc] of [[330, 1], [410, 0.7]]) svg.append(sv('path', { d: 'M' + bx + ',206 L' + (bx + 60 * sc) + ',206 L' + (bx + 50 * sc) + ',220 L' + (bx + 8 * sc) + ',220 Z', fill: '#3a2a22' }), sv('rect', { x: bx + 28 * sc, y: 150, width: 2, height: 56, fill: '#2a2118' }), sv('path', { d: 'M' + (bx + 31 * sc) + ',154 L' + (bx + 31 * sc) + ',200 L' + (bx + 56 * sc) + ',200 Z', fill: '#f1ead6' }));
    svg.append(sv('rect', { x: 262, y: 150, width: 12, height: 64, fill: '#e8e0c8', stroke: '#444' }), sv('path', { d: 'M260,150 L268,138 L276,150 Z', fill: '#a03030' }), sv('rect', { x: 264, y: 158, width: 8, height: 8, fill: '#ffe39a' }));
  } else if (biome === 'pine') {
    ridge(160, 60, '#6c7d8c', seedOff, true);
    svg.append(sv('rect', { x: 0, y: 176, width: W, height: 30, fill: '#7fa3b8' }), sv('rect', { x: 0, y: 204, width: W, height: 66, fill: '#dfe6ea' }));
    for (let i = 0; i < 26; i++) pine(rnd() * W, 180 + rnd() * 70, 0.7 + rnd() * 0.9, i % 3 ? '#1d3b2a' : '#274a33');
    house(210, 214, 40, 30, '#7a6a5a', '#2f2a2a'); svg.append(sv('rect', { x: 226, y: 160, width: 8, height: 26, fill: '#6a6a6a' }));
    svg.append(sv('path', { d: 'M60,236 L420,226', stroke: '#8a8f96', 'stroke-width': 3 }));
  } else if (biome === 'grain') {
    ridge(165, 18, '#b9a868', seedOff, false);
    svg.append(sv('rect', { x: 0, y: 165, width: W, height: 105, fill: '#d2b45a' }));
    for (let i = 0; i < 9; i++) svg.append(sv('path', { d: 'M0,' + (172 + i * 11) + ' Q240,' + (166 + i * 12) + ' 480,' + (174 + i * 11), fill: 'none', stroke: i % 2 ? '#b8963e' : '#e2c874', 'stroke-width': 3, opacity: 0.7 }));
    svg.append(sv('path', { d: 'M230,270 L250,180 L262,180 L300,270 Z', fill: '#a98a5a', opacity: 0.8 }));
    house(120, 190, 36, 24, '#9a4a3a', '#4a2a22'); svg.append(sv('rect', { x: 162, y: 150, width: 16, height: 40, fill: '#b8b0a0', stroke: '#444' }), sv('path', { d: 'M160,150 a10,8 0 0 1 20,0 Z', fill: '#8a8a8a' }));
    for (let i = 0; i < 4; i++) { const x = (340 + i * 22 + rnd() * 6).toFixed(1), y = (214 + rnd() * 10).toFixed(1); svg.append(sv('path', { d: 'M' + x + ',' + y + ' l-8,-14 l16,0 Z', fill: '#c9a24a', stroke: '#7a5a2a', 'stroke-width': 1.2 })); }
  } else if (biome === 'river') {
    ridge(150, 45, '#6f8a78', seedOff, false);
    svg.append(sv('path', { d: 'M0,170 Q160,160 250,200 T480,230 L480,270 L0,270 Z', fill: '#3f7fa0' }));
    svg.append(sv('path', { d: 'M0,150 L0,172 Q160,160 250,200 L230,206 Q150,170 0,184 Z', fill: '#6f8a4e' }));
    svg.append(sv('rect', { x: 200, y: 186, width: 90, height: 8, fill: '#6a5640' })); for (let x = 206; x < 290; x += 18) svg.append(sv('rect', { x, y: 194, width: 4, height: 16, fill: '#4a3a2a' }));
    for (let i = 0; i < 5; i++) house(20 + i * 34, 160, 26, 22 + (i % 2) * 8, ['#a8705a', '#c8b898', '#8a8f96'][i % 3], '#3a3030');
    svg.append(sv('path', { d: 'M330,214 L380,214 L372,206 L338,206 Z', fill: '#4a3322' }));
  } else {
    ridge(150, 20, '#8a9aa8', seedOff, false);
    svg.append(sv('rect', { x: 0, y: 196, width: W, height: 74, fill: '#3a6f90' }), sv('rect', { x: 0, y: 186, width: W, height: 12, fill: '#8a8070' }));
    const walls = ['#9a4a38', '#8a4434', '#a85a42', '#7a3e30'];
    let x = 4;
    for (let i = 0; x < W - 10; i++) { const w = 28 + (hashStr(place.key + ':' + i) % 22), h = 40 + (hashStr(place.key + '#' + i) % 50); house(x, 188, w, h, walls[i % 4], '#3a3030', i % 5 === 2); x += w + 3; }
    for (let i = 0; i < 10; i++) svg.append(sv('path', { d: 'M' + (10 + i * 48) + ',' + (214 + (i % 3) * 16) + ' h30', stroke: '#bcd8e8', 'stroke-width': 1.2, opacity: 0.6 }));
    svg.append(sv('path', { d: 'M340,240 L420,240 L410,228 L350,228 Z', fill: '#2e2a28' }), sv('rect', { x: 376, y: 206, width: 3, height: 22, fill: '#222' }), sv('path', { d: 'M379,208 L379,226 L398,226 Z', fill: '#f1ead6' }));
  }
  svg.append(sv('rect', { x: 0, y: H - 34, width: W, height: 34, fill: '#0b1620', opacity: 0.78 }));
  svg.append(txt(10, H - 19, place.name, { fill: '#f4e7b8', 'font-size': 14, 'font-weight': 700, 'text-anchor': 'start' }));
  svg.append(txt(10, H - 6, coordText(place.xy[0], place.xy[1]) + ' · ' + (place.terrain || BIOME_TEXT[biome]), { fill: '#cfd9df', 'font-size': 9.5, 'text-anchor': 'start', 'font-family': 'ui-monospace,Menlo,monospace' }));
  svg.append(txt(W - 8, H - 6, 'offline plate', { fill: '#8a9aa8', 'font-size': 8, 'text-anchor': 'end' }));
  return svg;
}

// optional place-media manifest (e.g. Neptune's): explicit URL when present, procedural fallback otherwise
export function placeMediaFor(place) {
  const ids = [place.key, place.id, place.name].filter(Boolean).map(String);
  const man = (typeof globalThis !== 'undefined' && globalThis.ONUM_PLACE_MEDIA) || null;
  let m = null;
  if (man && typeof man === 'object') for (const id of ids) { const e = man[id] ?? man[id.replace(/^(nation|capital|province|state):/, '')]; if (e) { m = typeof e === 'string' ? { photo: e } : e; break; } }
  const photo = place.photoUrl || place.photo || m?.photo || m?.photoUrl || null;
  const map = place.mapUrl || m?.map || m?.mapUrl || null;
  return { photo: typeof photo === 'string' && photo ? photo : null, map: typeof map === 'string' && map ? map : null };
}
function mediaOrFallback(url, fallback, kind, place) {
  if (!url) { fallback.dataset.wmMediaSrc = 'procedural'; return fallback; }
  const wrap = document.createElement('div'); wrap.dataset.wmMedia = kind; wrap.dataset.wmMediaSrc = 'url';
  const img = document.createElement('img'); img.alt = (kind === 'photo' ? 'Photo of ' : 'Map of ') + place.name; img.loading = 'lazy';
  img.style.cssText = 'width:100%;height:auto;display:block;border-radius:8px;border:1px solid #2b4459';
  img.onerror = () => { wrap.dataset.wmMediaSrc = 'fallback'; fallback.dataset.wmMediaSrc = 'procedural'; wrap.replaceChildren(fallback); };
  img.src = url;
  wrap.append(img);
  return wrap;
}


// optional lazy hook to Neptune's Place Atlas (js/game/place_atlas.js): real 640x400 JPEG photo + relief map when
// getPlaceAtlas matches this place; the procedural plate/inset stay as the instant fallback (and on any load error).
let _placeAtlasP = null;
let _registeredPlaceAtlas = null;
export function registerPlaceAtlas(mod) { _registeredPlaceAtlas = mod || null; _placeAtlasP = Promise.resolve(_registeredPlaceAtlas); }
function hasPlaceAtlasSignal(G) {
  if (_registeredPlaceAtlas || G?.__placeAtlas || globalThis.ONUM_PLACE_ATLAS) return true;
  if (globalThis.__ONUM_HAS_PLACE_ATLAS) return true;
  try {
    if (typeof document !== 'undefined' && document.querySelector?.('script[src*="place_atlas"], link[href*="place_atlas"]')) return true;
    if (typeof performance !== 'undefined' && performance.getEntriesByType?.('resource')?.some((r) => /place_atlas\.js/.test(r.name))) return true;
  } catch { /* ignore */ }
  return false;
}
function loadPlaceAtlas(G) {
  const direct = _registeredPlaceAtlas || G?.__placeAtlas || globalThis.ONUM_PLACE_ATLAS;
  if (direct) return Promise.resolve(direct);
  if (!hasPlaceAtlasSignal(G)) return Promise.resolve(null);
  if (!_placeAtlasP) _placeAtlasP = import('../game/place_atlas.js').then((m) => m || null, () => null);
  return _placeAtlasP;
}
function atlasLookupKeys(place) {
  if (place.type === 'nation') return place.id === 'us' ? ['republic'] : [place.id, place.name];
  if (place.type === 'capital') return place.id === 'us' ? ['nieuw_oranje'] : [place.name, place.id];
  return [place.name, String(place.id || '').replace(/^(province|state):/, '')];
}
function upgradeFromPlaceAtlas(place, media, fMap, fPhoto, G) {
  loadPlaceAtlas(G).then((m) => {
    if (!m || typeof m.getPlaceAtlas !== 'function') return;
    let e = null;
    for (const k of atlasLookupKeys(place)) { try { e = m.getPlaceAtlas(k); } catch { e = null; } if (e) break; }
    if (!e) return;
    // a province/state only upgrades on an exact atlas entry of its own, never a parent nation's
    if ((place.type === 'province' || place.type === 'state') && String(e.name).toLowerCase() !== String(place.name).toLowerCase() && e.id !== place.id) return;
    const swap = (figEl, url, kind, label) => {
      if (!url || typeof url !== 'string') return;
      const cur = figEl.lastElementChild; if (!cur) return;
      const wrap = mediaOrFallback(url, cur, kind, place);
      if (wrap === cur) return;
      wrap.dataset.wmAtlas = e.id;
      figEl.replaceChild(wrap, cur);
      const cap = figEl.querySelector('figcaption'); if (cap) cap.textContent = label + ' \u00b7 Place Atlas';
    };
    if (!media.map) swap(fMap, e.map, 'map', 'Local geographical map');
    if (!media.photo) swap(fPhoto, e.photo, 'photo', 'Photo plate');
  }).catch(() => {});
}

// ---- places ------------------------------------------------------------------------------------------
function biomeOfProvince(model, p) {
  if (p.biome && BIOME_TEXT[p.biome]) return p.biome;
  const core = model.nations.find((n) => n.id === p.coreOwner) || model.nations.find((n) => n.id === p.owner);
  if (/timber|upland|ridge|frost/i.test(p.name)) return core?.biome === 'pine' ? 'pine' : 'alpine';
  return core?.biome || 'riverfront';
}
const findProv = (model, id) => model.provinces.find((x) => x.id === id) || model.states.find((x) => x.id === id);
export function listPlaces(G, model = buildWorldMapModel(G)) {
  const out = [];
  for (const n of model.nations) {
    out.push({ key: 'nation:' + n.id, id: n.id, type: 'nation', name: n.name, xy: n.capitalXY, biome: n.biome });
    out.push({ key: 'capital:' + n.id, id: n.id, type: 'capital', name: n.capital || CAP_NAMES[n.id] || n.name + ' capital', xy: n.capitalXY, biome: n.biome });
  }
  for (const p of [...model.provinces, ...model.states]) if (p.x != null) out.push({ key: (p.kind === 'state' ? 'state:' : 'province:') + p.id, id: p.id, type: p.kind === 'state' ? 'state' : 'province', name: p.name, xy: [p.x, p.y], biome: biomeOfProvince(model, p) });
  return out;
}
function resolvePlace(model, sel) {
  if (!sel) return null;
  if (sel.type === 'province' || sel.type === 'state') {
    const p = findProv(model, sel.id); if (!p || p.x == null) return null;
    return { key: (p.kind === 'state' ? 'state:' : 'province:') + p.id, id: p.id, type: p.kind === 'state' ? 'state' : 'province', name: p.name, xy: [p.x, p.y], biome: biomeOfProvince(model, p), span: 210, prov: p };
  }
  const n = model.nations.find((x) => x.id === sel.id) || model.nations.find((x) => x.key === sel.id); if (!n) return null;
  if (sel.type === 'capital') return { key: 'capital:' + n.id, id: n.id, type: 'capital', name: n.capital || CAP_NAMES[n.id] || n.name + ' capital', xy: n.capitalXY, biome: n.biome, span: 190, nation: n };
  return { key: 'nation:' + n.id, id: n.id, type: 'nation', name: n.name, xy: n.capitalXY, biome: n.biome, span: 340, nation: n };
}

// ---- dossier ------------------------------------------------------------------------------------------
const css = {
  panel: 'background:#0e1a24;color:#e8e2d0;border:1px solid #3a4a3a;border-radius:10px;padding:10px 12px;margin:8px 0;font-family:Georgia,serif',
  btn: (on) => 'cursor:pointer;border-radius:999px;padding:4px 10px;font-size:12px;border:1px solid ' + (on ? '#c9a24a' : '#3b5266') + ';background:' + (on ? '#c9a24a' : 'transparent') + ';color:' + (on ? '#1b140c' : '#e8dcb8') + ';font-weight:' + (on ? 700 : 500),
  h: 'margin:10px 0 4px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#c9a24a;font-weight:700',
  small: 'font-size:12px;line-height:1.45;color:#d8d2c0',
};
function h(tag, style, ...kids) { const e = document.createElement(tag); if (style) e.style.cssText = style; for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k))); return e; }
const dayTxt = (d) => (d == null ? '' : 'Day ' + d + ' · ');
const posture = (n, model) => {
  if (n.wars.length) return 'at war with ' + n.wars.map((w) => model.nameOfId(w.a === n.id ? w.b : w.a)).join(', ');
  if (n.id === 'reach' && model.reach.settled) return 'sovereign · Reach war is history';
  if (n.standing == null) return 'sovereign';
  return n.standing >= 60 ? 'close partner' : n.standing >= 25 ? 'friendly' : n.standing > -25 ? 'correct' : n.standing > -60 ? 'cool' : 'estranged';
};
const histLine = (model, e) => (typeof e === 'string' ? e : dayTxt(e.day ?? e.d) + (e.text || e.t || '') + (!e.text && !e.t ? [e.from != null ? model.nameOfId(canonId(model.reg, e.from)) : null, e.to != null ? '→ ' + model.nameOfId(canonId(model.reg, e.to)) : null, e.why ? '(' + e.why + ')' : null].filter(Boolean).join(' ') : ''));

export function placeDossier(G, sel, model = buildWorldMapModel(G)) {
  const place = resolvePlace(model, sel);
  const box = h('div', css.panel + ';margin-top:8px'); box.dataset.wmDossier = place ? place.key : 'none';
  if (!place) { box.append(h('div', css.small, 'Select a nation, capital or province on the map.')); return box; }
  const media = placeMediaFor(place);
  box.append(h('div', 'font-size:16px;font-weight:700;color:#f4e7b8', place.name), h('div', 'font-size:11px;color:#9fb3c0;font-family:ui-monospace,Menlo,monospace', (place.type === 'state' ? 'Republic state' : place.type) + ' · ' + coordText(place.xy[0], place.xy[1]) + ' · ' + (BIOME_TEXT[place.biome] || place.biome)));
  const grid = h('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin:8px 0');
  const fig = (label, node, attr) => { const f = h('figure', 'margin:0'); f.setAttribute('data-' + attr, '1'); f.append(h('figcaption', 'font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#c9a24a;margin-bottom:3px', label), node); return f; };
  const fMap = fig('Local geographical map', mediaOrFallback(media.map, placeInsetSVG(G, model, place), 'map', place), 'wm-inset');
  const fPhoto = fig('Photo plate', mediaOrFallback(media.photo, placePhotoSVG(place), 'photo', place), 'wm-photo');
  grid.append(fMap, fPhoto);
  if (!media.map || !media.photo) upgradeFromPlaceAtlas(place, media, fMap, fPhoto, G);
  box.append(grid);

  const n = place.nation || (place.prov ? model.nations.find((x) => x.id === place.prov.owner) : null);
  if (place.prov) {
    const p = place.prov;
    box.append(h('div', css.h, p.kind === 'state' ? 'State' : 'Province'));
    box.append(h('div', css.small, 'Held by ', h('b', '', model.nameOfId(p.owner)), p.coreOwner !== p.owner ? ' · core territory of ' + model.nameOfId(p.coreOwner) + ' (annexed / occupied)' : ' · core territory', p.lastChangedDay != null && p.lastChangedDay > 1 ? ' · last changed Day ' + p.lastChangedDay : '', p.unStatus && p.unStatus !== 'sovereign' ? ' · UN status: ' + p.unStatus : ''));
    if (p.contestedBy.length) box.append(h('div', css.small + ';color:#ff9f8a', '⚔ Contested by ' + p.contestedBy.map(model.nameOfId).join(', ')));
    if (p.unZone) box.append(h('div', css.small + ';color:#9fd0ff', 'UN zone: ' + (typeof p.unZone === 'string' ? p.unZone : 'peacekeeping')));
    const hist = arr(p.history);
    box.append(h('div', css.h, 'Place history (' + hist.length + ')'));
    if (!hist.length) box.append(h('div', css.small, 'No changes of hands recorded; held as core territory.'));
    for (const e of hist.slice(0, 12)) box.append(h('div', css.small, histLine(model, e)));
  }
  if (n) {
    box.append(h('div', css.h, 'Sovereign dossier · ' + n.name));
    const held = model.provinces.filter((p) => p.owner === n.id);
    const reachHist = (n.id === 'reach' || n.id === 'us') && model.reach.settled;
    const lines = [
      ['Status', (n.founding ? 'Founding sovereign nation' : 'Risen sovereign nation' + (n.from ? ' (from ' + model.nameOfId(n.from) + ')' : '')) + (n.status ? ' · ' + n.status : '')],
      ['Seat of government', n.capital || CAP_NAMES[n.id] || '—'],
      ['Posture', posture(n, model) + (n.standing != null ? ' · standing with the Republic ' + n.standing : '')],
      ['Territory held', held.length + ' of ' + model.provinces.length + ' provinces (' + Math.round(n.share * 100) + '%)' + (n.annexed ? ' · ' + n.annexed + ' annexed/occupied' : '') + (n.lost ? ' · ' + n.lost + ' core lost' : '')],
      ['Alliances & treaties', n.allies.length ? n.allies.map((p) => (p.historic || p.t) + ' with ' + model.nameOfId(p.a === n.id ? p.b : p.a)).join('; ') : 'none on record'],
      ['Wars & ceasefires', n.wars.length ? n.wars.map((w) => (w.ceasefire ? 'ceasefire' : 'war') + ' with ' + model.nameOfId(w.a === n.id ? w.b : w.a) + (w.since ? ' since Day ' + w.since : '')).join('; ') : reachHist ? 'none — the war with the Reach is finished history' : 'none'],
    ];
    const unr = model.un.rulings.filter((r) => r.target === n.id || r.parties.includes(n.id) || r.owner === n.id || r.provinces.some((id) => held.some((p) => p.id === id || p.name === id)));
    const unz = held.filter((p) => p.unZone).length;
    lines.push(['UN standing', (n.founding ? 'Founding signatory · Security Council' : 'Admitted risen state · General Assembly') + (unr.length ? ' · ' + unr.map((r) => r.title || r.type.replace('_', ' ')).join('; ') : '') + (unz ? ' · ' + unz + ' province(s) under UN zone' : '')]);
    for (const [k, v] of lines) box.append(h('div', css.small, h('b', 'color:#f0e6c8', k + ': '), v));
    const chips = h('div', 'display:flex;flex-wrap:wrap;gap:4px;margin-top:6px');
    const chip = (label, s) => { const b = h('button', 'cursor:pointer;border:1px solid #3b5266;background:#132433;color:#e8dcb8;border-radius:6px;padding:2px 7px;font-size:11px', label); b.dataset.wmPlace = s.type + ':' + s.id; b.onclick = () => { box.dispatchEvent(new CustomEvent('wm-select', { detail: s, bubbles: true })); }; return b; };
    chips.append(chip('Capital: ' + (n.capital || CAP_NAMES[n.id] || n.name), { type: 'capital', id: n.id }));
    for (const p of held) chips.append(chip(p.name, { type: 'province', id: p.id }));
    if (n.id === 'us') for (const p of model.states) chips.append(chip(p.name, { type: 'state', id: p.id }));
    box.append(chips);
  }
  return box;
}

// ---- the interactive panel (RTS Strategic Command Map) -----------------------------------------------
const LAYER_DEF = [['borders', 'Sovereign Borders'], ['land', 'Land & Frontlines'], ['units', 'Force Counters'], ['alliances', 'Alliances & Treaties'], ['un', 'UN Mandates']];
const DEFAULT_LAYERS = { borders: true, land: true, units: true, alliances: true, un: true };

export const RTS_MODES = [
  { id: 'political', label: 'Political', layers: { borders: true, land: true, units: false, alliances: false, un: false } },
  { id: 'military', label: 'Tactical / Military', layers: { borders: true, land: true, units: true, alliances: true, un: true } },
  { id: 'diplomacy', label: 'Diplomacy & Alliances', layers: { borders: true, land: false, units: false, alliances: true, un: false } },
  { id: 'un', label: 'UN Mandates', layers: { borders: true, land: false, units: true, alliances: false, un: true } },
  { id: 'terrain', label: 'Terrain', layers: { borders: false, land: false, units: false, alliances: false, un: false } },
];

function ensureRtsStyle() {
  if (typeof document === 'undefined' || document.querySelector('style[data-wm-rts-style]')) return;
  const st = document.createElement('style');
  st.dataset.wmRtsStyle = '1';
  st.textContent = [
    '@keyframes wmRtsMarch{to{stroke-dashoffset:-26}}',
    '@keyframes wmRtsPulse{0%,100%{opacity:.95;stroke-width:2.6}50%{opacity:.4;stroke-width:4.4}}',
    '.wm-rts-march{animation:wmRtsMarch 1.4s linear infinite}',
    '.wm-rts-corridor{animation:wmRtsMarch 4.2s linear infinite}',
    '.wm-rts-pulse{animation:wmRtsPulse 1.5s ease-in-out infinite}',
    '.wm-rts-unit{transition:filter .14s ease}',
    '.wm-rts-unit:hover{filter:drop-shadow(0 0 5px rgba(255,227,154,.95))}',
    '[data-wm-prov]:hover,[data-wm-nation]:hover{filter:brightness(1.22) drop-shadow(0 0 4px rgba(255,227,154,.75))}',
    '[data-wm-viewport]{cursor:grab;user-select:none;overflow:hidden;border-radius:10px;border:1px solid #2b4459;background:#071a28;position:relative}',
    '[data-wm-viewport][data-dragging="1"]{cursor:grabbing}',
  ].join('\n');
  document.head.append(st);
}

function legendAndFeeds(G, model, root, onSelect) {
  const row = h('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:8px');
  const c1 = h('div', css.panel); c1.dataset.wmFeed = 'sovereigns';
  c1.append(h('div', css.k, 'Sovereign Nations (' + model.nations.length + ')'));
  const nlist = h('div', 'display:flex;flex-wrap:wrap;gap:5px;margin-top:4px');
  for (const n of model.nations) {
    const b = h('button', css.btn(false) + ';font-size:11.5px;padding:3px 7px'); b.dataset.wmNationBtn = n.id; b.dataset.wmLegendNation = n.id;
    b.append(h('span', 'display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:middle;background:' + n.color), n.name + ' (' + n.held + ')');
    b.onclick = () => onSelect({ type: 'nation', id: n.id });
    nlist.append(b);
  }
  c1.append(nlist);

  const c2 = h('div', css.panel); c2.dataset.wmFeed = 'land';
  c2.append(h('div', css.k, 'Land-taking & Frontlines'));
  const activeW = model.wars.filter((w) => !w.ceasefire);
  if (activeW.length) for (const w of activeW) c2.append(h('div', css.small + ';color:#ffcbc4', '⚔ Active war: ' + model.nameOfId(w.a) + ' vs ' + model.nameOfId(w.b) + (w.since != null ? ' (since Day ' + w.since + ')' : '')));
  else c2.append(h('div', css.small + ';color:#bfe8c8', 'No active war on the world map.'));
  if (model.reach.settled) c2.append(h('div', css.small + ';color:#bfe8c8;margin-top:3px', '☮ Peace of the Reach — finished history' + (model.reach.day ? ' (Day ' + model.reach.day + ')' : '') + '.'));
  const annex = model.provinces.filter((p) => p.coreOwner !== p.owner);
  if (annex.length) for (const p of annex) { const b = h('button', css.btn(false) + ';display:block;width:100%;text-align:left;margin-top:4px;font-size:11.5px', '⚑ ' + p.name + ': ' + model.nameOfId(p.coreOwner) + ' → ' + model.nameOfId(p.owner)); b.onclick = () => onSelect({ type: 'province', id: p.id }); c2.append(b); }
  else if (model.land.length) for (const e of model.land.slice(0, 4)) c2.append(h('div', css.small + ';margin-top:3px', '• ' + histLine(model, e)));
  else c2.append(h('div', css.small + ';opacity:.8;margin-top:3px', 'No provinces have changed hands yet.'));

  const c3 = h('div', css.panel); c3.dataset.wmFeed = 'un';
  c3.append(h('div', css.k, 'Alliances & UN Mandates'));
  if (model.alliances.length) for (const a of model.alliances.slice(0, 5)) c3.append(h('div', css.small, '• ' + titleCase(a.t) + ': ' + model.nameOfId(a.a) + ' ↔ ' + model.nameOfId(a.b)));
  else c3.append(h('div', css.small + ';opacity:.8', 'No formal international alliances recorded yet.'));
  if (model.un.rulings.length) for (const r of model.un.rulings.slice(0, 4)) c3.append(h('div', css.small + ';color:#cde8ff;margin-top:3px', '🇺🇳 ' + (r.code ? r.code + ' · ' : '') + (r.title || r.type)));
  else c3.append(h('div', css.small + ';opacity:.75;margin-top:3px', model.un.present ? 'UN active; no territorial sanctions or peacekeeping zones in force.' : 'UN mandates appear here as the Council acts.'));

  row.append(c1, c2, c3);
  root.append(row);
}

function atlasStates(G) { return (G?.seed?.states || []).map((st) => ({ ...(STATE_DEF.find((d) => d.n === st.n) || {}), ...st })).filter((s) => s.col != null); }

export function worldMapView(G, container, opts = {}) {
  ensureRtsStyle();
  const root = h('div', (opts.warTable ? '' : 'background:linear-gradient(180deg,#0b1622 0%,#0f1f30 100%);border:1px solid #2b4459;border-radius:10px;padding:12px;') + 'color:#e6edf5;font-family:system-ui,-apple-system,sans-serif'); root.dataset.wmRoot = '1';
  const initMode = RTS_MODES.some((m) => m.id === opts.mode) ? opts.mode : (opts.warTable ? 'military' : 'military');
  const modeDef = RTS_MODES.find((m) => m.id === initMode) || RTS_MODES[1];
  const ui = {
    mode: initMode,
    layers: { ...DEFAULT_LAYERS, ...modeDef.layers, ...(opts.layers || {}) },
    sel: opts.initialTarget ? { type: 'nation', id: opts.initialTarget } : null,
    cam: { zoom: 1, cx: WORLD.W / 2, cy: WORLD.H / 2 },
    cursorLL: null,
  };

  const clampCam = () => {
    ui.cam.zoom = Math.max(1, Math.min(3.5, +ui.cam.zoom.toFixed(2)));
    const vw = WORLD.W / ui.cam.zoom, vh = WORLD.H / ui.cam.zoom;
    const minX = vw / 2, maxX = WORLD.W - vw / 2;
    const minY = vh / 2, maxY = WORLD.H - vh / 2;
    ui.cam.cx = Math.max(minX, Math.min(maxX, ui.cam.cx));
    ui.cam.cy = Math.max(minY, Math.min(maxY, ui.cam.cy));
  };

  const render = () => {
    const model = buildWorldMapModel(G);
    root.replaceChildren();
    const activeWars = model.wars.filter((w) => !w.ceasefire);
    const theaterStatus = activeWars.length ? 'ACTIVE WAR (' + activeWars.length + ')' : G?.career?.s?.conflict ? 'OPERATIONS' : 'PEACETIME';
    const statusCol = activeWars.length ? '#c62828' : G?.career?.s?.conflict ? '#b27b16' : '#1f6f50';

    // Top RTS Header + Telemetry
    const hdr = h('div', 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px');
    hdr.append(
      h('div', 'font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#c9a24a;font-weight:700',
        (opts.warTable ? 'RTS War Table · Tactical Theater' : 'Sovereign World Map · RTS Command') +
        (model.day != null ? ' · Day ' + model.day : '') + ' · ' + model.nations.length + ' nations · ' + model.provinces.length + ' provinces · ' + (model.forces?.length || 0) + ' units'),
      h('span', 'font-size:10.5px;font-weight:700;letter-spacing:.12em;padding:2px 8px;border-radius:4px;color:#fff;background:' + statusCol, theaterStatus)
    );
    root.append(hdr);

    // RTS Map Mode Strip
    const modebar = h('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:4px 0 6px'); modebar.dataset.wmModebar = '1';
    modebar.append(h('span', 'font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;color:#8ea6bc;margin-right:4px', 'Mode:'));
    for (const m of RTS_MODES) {
      const b = h('button', css.btn(ui.mode === m.id) + ';font-size:11.5px;padding:3px 9px', m.label);
      b.dataset.wmMode = m.id;
      b.setAttribute('aria-pressed', String(ui.mode === m.id));
      b.onclick = () => { ui.mode = m.id; ui.layers = { ...DEFAULT_LAYERS, ...m.layers }; render(); };
      modebar.append(b);
    }
    root.append(modebar);

    // Layer Toggle Strip (kept for fine control & backwards compatibility)
    const bar = h('div', 'display:flex;flex-wrap:wrap;gap:5px;margin:0 0 6px'); bar.dataset.wmLayerbar = '1';
    for (const [k, label] of LAYER_DEF) {
      const b = h('button', css.btn(ui.layers[k]) + ';font-size:11px;padding:3px 8px', label);
      b.dataset.wmLayerToggle = k; b.setAttribute('aria-pressed', String(!!ui.layers[k]));
      b.onclick = () => { ui.layers[k] = !ui.layers[k]; render(); };
      bar.append(b);
    }
    root.append(bar);

    // RTS Camera HUD Toolbar
    const hud = h('div', 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;border-radius:7px 7px 0 0;background:rgba(9,20,30,.95);border:1px solid #2b4459;border-bottom:none');
    hud.dataset.wmHud = '1';
    const zGrp = h('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px');
    const telemetry = h('div', 'font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#a8c5dc');
    telemetry.dataset.wmTelemetry = '1';

    let svg = null;
    const applyCamera = () => {
      clampCam();
      const vw = WORLD.W / ui.cam.zoom, vh = WORLD.H / ui.cam.zoom;
      const vx = ui.cam.cx - vw / 2, vy = ui.cam.cy - vh / 2;
      if (svg) {
        svg.setAttribute('viewBox', vx.toFixed(1) + ' ' + vy.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1));
        svg.dataset.wmZoom = ui.cam.zoom.toFixed(2);
      }
      const llTxt = ui.cursorLL ? (Math.abs(ui.cursorLL[1]).toFixed(1) + '°' + (ui.cursorLL[1] >= 0 ? 'N' : 'S') + ' ' + Math.abs(ui.cursorLL[0]).toFixed(1) + '°' + (ui.cursorLL[0] >= 0 ? 'E' : 'W')) : 'Drag to pan · Wheel to zoom';
      const selPlace = resolvePlace(model, ui.sel);
      telemetry.textContent = 'ZOOM ' + ui.cam.zoom.toFixed(1) + '× · ' + (selPlace ? 'LOCK: ' + selPlace.name.toUpperCase() + ' · ' : '') + llTxt;
    };

    const mkHudBtn = (label, attr, val, fn) => {
      const b = h('button', css.btn(false) + ';font-size:11px;padding:2px 8px', label);
      b.dataset[attr] = val;
      b.onclick = fn;
      return b;
    };
    zGrp.append(
      mkHudBtn('+', 'wmZoom', 'in', () => { ui.cam.zoom *= 1.35; applyCamera(); }),
      mkHudBtn('−', 'wmZoom', 'out', () => { ui.cam.zoom /= 1.35; applyCamera(); }),
      mkHudBtn('Reset', 'wmZoom', 'reset', () => { ui.cam = { zoom: 1, cx: WORLD.W / 2, cy: WORLD.H / 2 }; applyCamera(); }),
      mkHudBtn('Focus Republic', 'wmFocus', 'republic', () => { const us = model.nations.find((n) => n.id === 'us'); if (us) { ui.cam = { zoom: 2.1, cx: us.capitalXY[0], cy: us.capitalXY[1] }; applyCamera(); } }),
      mkHudBtn('Focus Frontline', 'wmFocus', 'frontline', () => {
        const w0 = activeWars[0];
        if (w0) { const [ax, ay] = nationAnchor(model, w0.a), [bx, by] = nationAnchor(model, w0.b); ui.cam = { zoom: 2.0, cx: (ax + bx) / 2, cy: (ay + by) / 2 }; }
        else { const cont = model.provinces.find((p) => p.contestedBy.length || p.coreOwner !== p.owner); if (cont) ui.cam = { zoom: 2.2, cx: cont.x, cy: cont.y }; else { const r = model.nations.find((n) => n.id === 'reach'); ui.cam = { zoom: 1.9, cx: r ? r.capitalXY[0] : WORLD.W / 2, cy: r ? r.capitalXY[1] : WORLD.H / 2 }; } }
        applyCamera();
      })
    );
    hud.append(zGrp, telemetry);
    root.append(hud);

    const openPick = (pick) => {
      if (typeof pick !== 'string') return;
      if (pick.startsWith('realm:')) return select({ type: 'nation', id: canonId(model.reg, pick.slice(6)) });
      const st = model.states.find((x) => x.name === pick); if (st) return select({ type: 'state', id: st.id });
    };

    const viewport = h('div', 'border-radius:0 0 10px 10px'); viewport.dataset.wmViewport = '1';
    svg = drawWorldMap(G, { sel: null, mode: 'lean', view: 'world' }, openPick, { states: atlasStates(G), home: G?.career?.s?.officeState || G?.seed?.you?.state, natName: titleCase(G?.seed?.nation?.name || 'The Republic'), hosted: true });
    svg.style.maxHeight = opts.maxHeight || '58vh';
    svg.style.borderRadius = '0 0 9px 9px';
    svg.style.border = 'none';
    if (ui.mode === 'military') svg.style.filter = 'contrast(1.06) saturate(1.08)';
    viewport.append(svg);
    root.append(viewport);

    // Command / Selection Strip right beneath the RTS viewport
    const cmdBar = h('div', 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;margin-top:6px;border-radius:8px;background:rgba(12,24,36,.92);border:1px solid #2b4459');
    cmdBar.dataset.wmCmdbar = '1';
    root.append(cmdBar);

    const dossierHost = h('div', ''); dossierHost.dataset.wmDossierHost = '1';

    const drawSelectionRing = () => {
      const ringHost = svg.querySelector('g[data-wm-selection-ring]');
      if (!ringHost) return;
      ringHost.replaceChildren();
      const place = resolvePlace(model, ui.sel);
      if (!place) return;
      const [sx, sy] = place.xy;
      const rr = place.prov ? place.prov.r + 7 : 22;
      ringHost.append(
        sv('circle', { cx: sx.toFixed(1), cy: sy.toFixed(1), r: rr, fill: 'none', stroke: '#ffe39a', 'stroke-width': 2.6, 'stroke-dasharray': '7 4', class: 'wm-rts-pulse' }),
        sv('circle', { cx: sx.toFixed(1), cy: sy.toFixed(1), r: rr + 5, fill: 'none', stroke: '#5dd3ff', 'stroke-width': 1.1, opacity: 0.7 })
      );
    };

    const renderCmdBar = () => {
      cmdBar.replaceChildren();
      const place = resolvePlace(model, ui.sel);
      if (!place) {
        cmdBar.append(
          h('div', 'font-size:12px;color:#b8cbe0', 'Click any nation, capital, province, or military counter on the map to lock tactical telemetry & orders.'),
          h('div', 'font-size:11px;color:#7fa1be', 'Tip: Mouse wheel to zoom · Click & drag to pan')
        );
        return;
      }
      const nationId = place.prov ? place.prov.owner : place.nation?.id || 'us';
      const nat = model.nations.find((n) => n.id === nationId);
      const localUnits = (model.forces || []).filter((f) => (place.prov ? f.provinceId === place.prov.id : f.owner === nationId));
      const info = h('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12.5px');
      info.append(
        h('span', 'display:inline-block;width:10px;height:10px;border-radius:2px;background:' + (nat?.color || '#c9a24a')),
        h('strong', 'color:#fff', place.name),
        h('span', 'color:#9cb7cf;font-size:11.5px',
          (place.prov ? 'Held by ' + model.nameOfId(place.prov.owner) : place.type === 'capital' ? 'Capital of ' + (nat?.name || '') : (nat?.held || 0) + ' provinces') +
          (nat?.standing != null ? ' · Standing ' + (nat.standing >= 0 ? '+' : '') + nat.standing : '') +
          ' · ' + localUnits.length + ' unit' + (localUnits.length === 1 ? '' : 's')
        )
      );
      const btns = h('div', 'display:flex;flex-wrap:wrap;gap:6px');
      const bZoom = h('button', css.btn(false) + ';font-size:11.5px;padding:3px 9px', 'Zoom To');
      bZoom.dataset.wmCmd = 'zoom';
      bZoom.onclick = () => { ui.cam = { zoom: 2.3, cx: place.xy[0], cy: place.xy[1] }; applyCamera(); };
      const bDos = h('button', css.btn(false) + ';font-size:11.5px;padding:3px 9px', 'Inspect Dossier');
      bDos.dataset.wmCmd = 'dossier';
      bDos.onclick = () => { dossierHost.replaceChildren(placeDossier(G, ui.sel, model)); dossierHost.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); };
      btns.append(bZoom, bDos);
      if (nationId && nationId !== 'us') {
        const bWar = h('button', css.btn(true) + ';font-size:11.5px;padding:3px 10px', opts.warTable ? 'Target in War Command' : 'Open War Command');
        bWar.dataset.wmCmd = 'war';
        bWar.onclick = () => {
          if (typeof opts.onSelectTarget === 'function') opts.onSelectTarget(nationId);
          else import('../game/sitroom.js').then((m) => m.situationTable?.(G, nationId)).catch(() => {});
        };
        btns.append(bWar);
      }
      cmdBar.append(info, btns);
    };

    let select = (sel) => {
      ui.sel = sel;
      drawSelectionRing();
      renderCmdBar();
      applyCamera();
      dossierHost.replaceChildren(placeDossier(G, sel, model));
      if (typeof opts.onSelectTarget === 'function' && sel) {
        const p = resolvePlace(model, sel);
        const nid = p?.prov ? p.prov.owner : p?.nation?.id;
        if (nid && nid !== 'us' && REALM_NAMES[nid]) opts.onSelectTarget(nid);
      }
    };

    drawSovereignLayers(svg, G, model, ui.layers, select);
    for (const k of FOUNDING_IDS) svg.querySelector('[data-realm="' + k + '"]')?.addEventListener('click', () => select({ type: 'nation', id: k }));

    // Mouse-wheel zoom & click-drag pan
    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const fx = (e.clientX - rect.left) / rect.width, fy = (e.clientY - rect.top) / rect.height;
      const oldW = WORLD.W / ui.cam.zoom, oldH = WORLD.H / ui.cam.zoom;
      const wx = (ui.cam.cx - oldW / 2) + fx * oldW, wy = (ui.cam.cy - oldH / 2) + fy * oldH;
      ui.cam.zoom *= e.deltaY < 0 ? 1.2 : 1 / 1.2;
      clampCam();
      const newW = WORLD.W / ui.cam.zoom, newH = WORLD.H / ui.cam.zoom;
      ui.cam.cx = wx - (fx - 0.5) * newW;
      ui.cam.cy = wy - (fy - 0.5) * newH;
      applyCamera();
    }, { passive: false });

    let drag = null;
    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, cx: ui.cam.cx, cy: ui.cam.cy, moved: false };
    });
    viewport.addEventListener('pointermove', (e) => {
      const rect = svg.getBoundingClientRect();
      if (rect.width && rect.height) {
        const vw = WORLD.W / ui.cam.zoom, vh = WORLD.H / ui.cam.zoom;
        const wx = (ui.cam.cx - vw / 2) + ((e.clientX - rect.left) / rect.width) * vw;
        const wy = (ui.cam.cy - vh / 2) + ((e.clientY - rect.top) / rect.height) * vh;
        const lon = ((wx - WORLD.PAD) / (WORLD.W - WORLD.PAD * 2)) * 220 - 110;
        const lat = 70 - ((wy - WORLD.PAD) / (WORLD.H - WORLD.PAD * 2)) * 88;
        ui.cursorLL = [lon, lat];
      }
      if (!drag) { applyCamera(); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; viewport.dataset.dragging = '1'; }
      if (drag.moved && rect.width && rect.height) {
        const vw = WORLD.W / ui.cam.zoom, vh = WORLD.H / ui.cam.zoom;
        ui.cam.cx = drag.cx - (dx / rect.width) * vw;
        ui.cam.cy = drag.cy - (dy / rect.height) * vh;
        applyCamera();
      }
    });
    const endDrag = () => { if (drag?.moved) setTimeout(() => { viewport.dataset.dragging = '0'; }, 30); drag = null; };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointerleave', endDrag);

    drawSelectionRing();
    renderCmdBar();
    applyCamera();

    if (!opts.compact) legendAndFeeds(G, model, root, select);
    if (ui.sel && !opts.compact) dossierHost.append(placeDossier(G, ui.sel, model));
    else if (!opts.compact) dossierHost.append(h('div', css.small + ';opacity:.8;margin-top:6px', 'Click a nation, capital, province or Republic state for its sovereign dossier, local geographical map and photo plate.'));
    root.append(dossierHost);
  };
  render();
  if (container) container.replaceChildren(root);
  root._wmRefresh = render;
  return root;
}
export const renderWorldMap = worldMapView;
export function openWorldMap(G) { return G.ui.sheet((doc, done) => { doc.dataset.timestop = '1'; doc.style.maxWidth = 'min(1220px, 98vw)'; worldMapView(G, doc); const b = h('button', 'background:#132638;color:#f4ebd9;border:1px solid #355068;border-radius:6px;padding:6px 14px;font-weight:600;cursor:pointer', 'Close'); b.onclick = () => done(null); doc.append(h('div', 'margin-top:8px', b)); }); }

// called at the end of drawWorldMap: sovereign tint/markers on the plain atlas chart, and the interactive
// sovereign panel mounted beneath it when the atlas (Phone → World) shows the world view.
function decorateSovereignMap(svg, G, o = {}) {
  if (o.hosted) { svg.dataset.wmHosted = '1'; return; }
  const model = buildWorldMapModel(G);
  svg.dataset.wmSovereign = '1';
  drawSovereignLayers(svg, G, model, DEFAULT_LAYERS, null);
  const mount = () => {
    if (!svg.isConnected || svg.dataset.wmMounted) return;
    if (!svg.parentElement || svg.closest('[data-wm-root]')) return;
    svg.dataset.wmMounted = '1';
    const holder = h('div', ''); holder.dataset.wmAtlasPanel = '1';
    svg.after(holder);
    worldMapView(G, holder);
  };
  queueMicrotask(mount);
  setTimeout(mount, 80);
}
