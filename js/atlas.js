// The atlas, as the original had it: the twenty states drawn to their shapes on one shared-border lattice, the six
// realms around them, coloured by lean, party, faith or unrest. Click a state for how it is governed, who sits for
// it, who held its seats before, what it remembers, eats and believes, and what is on its governor's desk. Click a
// realm for how it is run, who stands behind it and where it stands with the country.
import { el, rng, clamp } from '../util.js';
import { STATE_DEF, CULT_BANK, ONUM_CONTINENTS as CONT, ONUM_NATION_LATTICE as LAT, REALM_GOV } from '../game/atlasdata.js';
import { reg, holderOf } from '../game/careers.js';
import { REALMS } from '../game/state.js';
import * as PE from '../game/peoples.js';
import { drawWorldMap } from './worldmap.js';
import { ZONES, zoneClock, offLabel, phaseIcon, phaseWord, dayWord, analogSVG, liveClocks } from '../game/worldtime.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, a = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); for (const k of kids) n.append(k); return n; };
const CREED = { latin: 'the Latin church', kerk: 'the Kerk', flame: 'the Flame', circle: 'the Circle', poll: 'the meeting-house', study: 'the Study', green: 'the Green chapels', none: 'no church in particular', self: 'their own counsel', consul: 'the Consular Rite' };
const CREED_COL = { latin: '#7c5aa6', kerk: '#4f6fa8', circle: '#5b8f6a', flame: '#b5473a', none: '#888', self: '#a79b4f', poll: '#8a7a5a', study: '#5a8a8a', green: '#4e8a4e', consul: '#c46a1a' };
const ADJ = { reach: 'Eastern', horn: 'Southern', pale: 'Northern', marches: 'Western', isles: 'Off-coast', rift: 'Inland' };

// the edges are roughened from a seed made of the two corners, so neighbouring states share the same border exactly
function edgeRng(sd) { let r = (Math.abs(Math.round(sd)) % 2147483646) + 1; return () => { r = (r * 16807) % 2147483647; return r / 2147483647 - 0.5; }; }
function rough(p, q, amp, lv) {
  const flip = p[0] > q[0] || (p[0] === q[0] && p[1] > q[1]);
  const a0 = flip ? q : p, b0 = flip ? p : q, rnd = edgeRng(Math.round(a0[0] * 7919 + a0[1] * 104729 + b0[0] * 31 + b0[1] * 17));
  let a = [a0, b0];
  for (let l = 0; l < lv; l++) {
    const b = [a[0]];
    for (let i = 0; i < a.length - 1; i++) { const u = a[i], v = a[i + 1], dx = v[0] - u[0], dy = v[1] - u[1], L = Math.hypot(dx, dy) || 1, o = rnd() * L * amp; b.push([(u[0] + v[0]) / 2 - dy / L * o, (u[1] + v[1]) / 2 + dx / L * o], v); }
    a = b;
  }
  return flip ? a.reverse() : a;
}
const polyD = (pts, amp, lv) => { let all = []; for (let i = 0; i < pts.length; i++) all = all.concat(rough(pts[i], pts[(i + 1) % pts.length], amp, lv).slice(0, -1)); return 'M' + all.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L') + ' Z'; };
function statePts(col, row) {
  const r = row | 0, c = col | 0; if (!LAT[r] || !LAT[r + 1] || !LAT[r][c] || !LAT[r][c + 1]) return null;
  const k = [LAT[r][c], LAT[r][c + 1], LAT[r + 1][c + 1], LAT[r + 1][c]];
  let pts = []; for (let i = 0; i < 4; i++) pts = pts.concat(rough(k[i], k[(i + 1) % 4], 0.14, 3).slice(0, -1));
  return pts;
}

// everything the atlas knows about a state, from the live world
function states(G) {
  return (G.seed.states || []).map((st) => ({ ...(STATE_DEF.find((d) => d.n === st.n) || {}), ...st, def: STATE_DEF.find((d) => d.n === st.n) || {} })).filter((s) => s.col != null);
}
const seatsOf = (G, n) => (G.career.house?.seats || []).filter((x) => x.state === n);
function partyTop(G, n) { const by = {}; for (const x of seatsOf(G, n)) by[x.party] = (by[x.party] || 0) + 1; return Object.keys(by).sort((a, b) => by[b] - by[a])[0]; }
function fill(G, st, mode) {
  if (mode === 'party') { const t = partyTop(G, st.n); return G.seed.parties?.[t]?.color || '#6d6a62'; }
  if (mode === 'faith') return CREED_COL[st.creed] || '#777';
  if (mode === 'unrest') { const u = clamp(st.unrest || 0, 0, 100); return `hsl(${120 - u * 1.2},45%,${52 - u * 0.15}%)`; }
  const ln = +st.lean || 0;
  if (ln > 8) { const k = Math.min(1, ln / 40); return `rgb(${Math.round(118 + 38 * k)},${Math.round(68 - 8 * k)},${Math.round(68 - 8 * k)})`; }
  if (ln < -8) { const k = Math.min(1, -ln / 40); return `rgb(${Math.round(68 - 8 * k)},${Math.round(88 + 10 * k)},${Math.round(126 + 34 * k)})`; }
  return '#6d6a62';
}
const relOf = (G, k) => (G.career.s.realms || G.seed.realms || {})[k] || 0;
const relLabel = (v) => (v >= 60 ? 'close' : v >= 25 ? 'warm' : v > -25 ? 'correct' : v > -60 ? 'cold' : 'hostile');
function realmFill(G, k) {
  if (G.seed.world?.foe === k) return '#6b2b2b';
  const v = relOf(G, k); return v >= 25 ? `hsl(140,${20 + v / 5}%,${30 + v / 10}%)` : v <= -25 ? `hsl(8,${20 - v / 5}%,${32 + v / 12}%)` : '#4a5650';
}

function drawMap(G, V, onPick) {
  const W = 1000, H = 640, S = states(G), nat = G.seed.nation || {}, home = G.career.s.officeState || G.seed.you?.state;
  if (V.view === 'world') return drawWorldMap(G, V, onPick, { states: S, home, natName: nat.name || 'The Republic', relOf, fill });
  const svg = sv('svg', { viewBox: V.view === 'nation' ? '214 142 548 342' : `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Map of the country and its neighbours', style: 'width:100%;height:auto;max-height:62vh;display:block;border-radius:10px;background:#0e2538;border:1px solid #2b4459;touch-action:manipulation' });
  const defs = sv('defs');
  const g0 = sv('radialGradient', { id: 'atSea', cx: '48%', cy: '46%', r: '74%' }, sv('stop', { offset: '0%', 'stop-color': '#19455e' }), sv('stop', { offset: '60%', 'stop-color': '#102c3f' }), sv('stop', { offset: '100%', 'stop-color': '#091a26' }));
  defs.append(g0); svg.append(defs, sv('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#atSea)' }));
  const grat = sv('g', { stroke: '#29526c', 'stroke-width': 0.6, opacity: 0.45 });
  for (let x = 100; x < W; x += 100) grat.append(sv('line', { x1: x, y1: 0, x2: x, y2: H }));
  for (let y = 80; y < H; y += 80) grat.append(sv('line', { x1: 0, y1: y, x2: W, y2: y }));
  svg.append(grat);
  svg.append(sv('path', { d: polyD([[236, 158], [344, 148], [502, 146], [740, 152], [752, 240], [716, 312], [742, 394], [712, 442], [578, 464], [498, 476], [344, 474], [260, 454], [228, 386], [214, 312], [238, 238]], 0.16, 3), fill: '#1c4e66', stroke: '#235c77', 'stroke-width': 10, 'stroke-linejoin': 'round', opacity: 0.55 }));
  const txt = (x, y, t, a = {}) => { const n = sv('text', { x, y, 'text-anchor': 'middle', 'font-family': 'Georgia,serif', ...a }); n.textContent = t; return n; };
  // the realms
  for (const c of CONT) {
    const foe = G.seed.world?.foe === c.k, on = V.sel === 'realm:' + c.k;
    const g = sv('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': c.name });
    g.append(sv('path', { d: c.islands ? c.islands.map((p) => polyD(p, 0.22, 3)).join(' ') : polyD(c.poly, 0.22, 3), fill: realmFill(G, c.k), stroke: on ? '#ffffff' : foe ? '#e07a6e' : '#c7b887', 'stroke-width': on ? 2.4 : foe ? 2.1 : 1.3, 'stroke-linejoin': 'round' }));
    g.append(sv('circle', { cx: c.capPt[0], cy: c.capPt[1], r: 2.8, fill: '#ffe39a', stroke: '#1b140c', 'stroke-width': 0.9 }));
    g.append(txt(c.label[0], c.label[1], c.name + (foe ? ' ⚔' : ''), { fill: '#f3ead2', 'font-size': 11.5, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0d1c28;stroke-width:2.6px' }));
    g.append(txt(c.label[0], c.label[1] + 12, `${c.cap} · ${relLabel(relOf(G, c.k))}`, { fill: '#c7d6df', 'font-size': 8.5 }));
    g.onclick = () => onPick('realm:' + c.k); g.onkeydown = (e) => { if (e.key === 'Enter') onPick('realm:' + c.k); };
    svg.append(g);
  }
  // the states
  for (const st of S) {
    const pts = statePts(st.col, st.row); if (!pts) continue;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const on = V.sel === st.n, mine = home === st.n;
    const g = sv('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': `${st.n}, ${st.seats} seats` });
    const ti = sv('title'); ti.textContent = `${st.n}: ${st.seats} seats, unrest ${Math.round(st.unrest || 0)}`; g.append(ti);
    g.append(sv('path', { d: 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L') + ' Z', fill: fill(G, st, V.mode), 'fill-opacity': 0.9, stroke: on ? '#ffffff' : mine ? '#ffe39a' : '#1c1810', 'stroke-width': on ? 2.4 : mine ? 1.8 : 0.95, 'stroke-linejoin': 'round' }));
    g.append(txt(cx, cy - 2, (mine ? '★ ' : '') + st.n, { fill: '#fff', 'font-size': V.view === 'nation' ? 8.8 : 8.2, 'font-weight': 600, style: 'paint-order:stroke;stroke:#0c141c;stroke-width:2.3px' }));
    g.append(sv('circle', { cx: (cx - 12).toFixed(1), cy: (cy + 8.5).toFixed(1), r: 2.5, fill: (st.unrest || 0) > 55 ? '#d84a3a' : (st.unrest || 0) > 25 ? '#e0b040' : '#78b86a', stroke: '#101820', 'stroke-width': 0.6 }));
    g.append(txt(cx + 2, cy + 11, st.seats + 's', { fill: '#f3ead2', 'font-size': 7.4, 'font-family': 'ui-monospace,Menlo,monospace' }));
    if (st.n === 'Nieuw Oranje') g.append(txt(cx, cy + 21, '✪ the Capitol', { fill: '#ffe9a8', 'font-size': 7 }));
    g.onclick = () => onPick(st.n); g.onkeydown = (e) => { if (e.key === 'Enter') onPick(st.n); };
    svg.append(g);
  }
  // rivers and the western ridge
  const rP = [LAT[0][3], [LAT[1][3][0] - 6, LAT[1][3][1]], [LAT[2][3][0] + 5, LAT[2][3][1]], [LAT[3][3][0] - 4, LAT[3][3][1]], LAT[4][3]];
  svg.append(sv('path', { 'pointer-events': 'none', d: 'M' + rP.map((p) => p.join(',')).join(' L'), fill: 'none', stroke: '#8ec4e6', 'stroke-width': 2.1, 'stroke-linecap': 'round', opacity: 0.85 }));
  const oP = [LAT[1][4], [LAT[1][5][0], LAT[1][5][1] + 8], [LAT[1][6][0] - 8, LAT[1][6][1] + 22]];
  svg.append(sv('path', { 'pointer-events': 'none', d: 'M' + oP.map((p) => p.join(',')).join(' L'), fill: 'none', stroke: '#8ec4e6', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.78 }));
  for (const [x, y] of [[268, 212], [264, 248], [254, 284], [252, 326], [140, 224], [136, 278]]) svg.append(sv('path', { 'pointer-events': 'none', d: `M${x - 5},${y + 3} L${x},${y - 4} L${x + 5},${y + 3}`, fill: 'none', stroke: '#d8ceb4', 'stroke-width': 1, opacity: 0.55 }));
  if (V.view === 'world') {
    svg.append(sv('path', { 'pointer-events': 'none', d: 'M180,504 Q440,516 710,508', fill: 'none', stroke: '#7fb0cc', 'stroke-width': 1, 'stroke-dasharray': '4 4', opacity: 0.6 }));
    svg.append(txt(440, 502, 'Strait of the Horn', { fill: '#9bc0d6', 'font-size': 8.5, 'font-style': 'italic', 'pointer-events': 'none' }));
    svg.append(txt(494, 138, nat.name || 'The Republic', { fill: '#f3ead2', 'font-size': 13, 'font-weight': 700, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:3px', 'pointer-events': 'none' }));
    const rose = sv('g', { transform: 'translate(52,58)', opacity: 0.82, 'pointer-events': 'none' }, sv('circle', { r: 16, fill: 'none', stroke: '#9db9c9', 'stroke-width': 0.9 }), sv('path', { d: 'M0,-14 L3,-3 L14,0 L3,3 L0,14 L-3,3 L-14,0 L-3,-3 Z', fill: '#e4d6ac', opacity: 0.85 }));
    rose.append(txt(0, -19, 'N', { fill: '#e4d6ac', 'font-size': 9 })); svg.append(rose);
  } else svg.append(txt(494, 156, `${nat.name || 'The Republic'} · ${S.length} states`, { fill: '#f3ead2', 'font-size': 11.5, 'font-weight': 700, style: 'paint-order:stroke;stroke:#0a1824;stroke-width:2.5px', 'pointer-events': 'none' }));
  return svg;
}

const H = (t) => el('div', { style: { margin: '14px 0 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#8a6a2a', fontWeight: 600 } }, t);
const P = (b, t) => el('p', { style: { margin: '4px 0', lineHeight: '1.5' } }, b ? el('b', null, b + ' ') : '', t);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const since = (h) => (h.f != null ? (h.f <= 0 ? 'since before the record' : 'since day ' + h.f) : 'since before the record');

function stateCard(G, n) {
  const st = states(G).find((x) => x.n === n); if (!st) return el('div');
  const R = reg(G), s = G.career.s, home = (s.officeState || G.seed.you?.state) === n;
  const B = CULT_BANK[st.cult] || CULT_BANK.midlands, r = rng('lore:' + n), pick = (a) => a[Math.floor(r() * a.length)];
  const box = el('div', { style: { marginTop: '12px', padding: '14px 16px', border: '1px solid rgba(0,0,0,.18)', borderRadius: '10px', background: 'rgba(255,255,255,.35)' } });
  box.append(el('h2', { style: { margin: '0 0 2px' } }, n + (home ? ' · home' : '')), el('p', { style: { margin: '0 0 6px', fontStyle: 'italic' } }, st.def.note || st.note || ''));
  // how it is governed
  box.append(H(`How ${n} is governed`));
  const gov = holderOf(G, 'gov:' + n), sens = ['sen:' + n, 'sen2:' + n].map((k) => holderOf(G, k)).filter(Boolean);
  box.append(P('Governor.', gov ? `${gov.n}${gov.i === 'you' ? ' (you)' : ''}, ${since(gov)}.` : 'The chair is vacant.'));
  box.append(P('In the Senate.', sens.length ? list(sens.map((h) => `${h.n}${h.i === 'you' ? ' (you)' : ''}`)) + '.' : 'No sitting senators on the roll.'));
  const seats = seatsOf(G, n), by = {}; for (const x of seats) by[x.party] = (by[x.party] || 0) + 1;
  const pn = (k) => G.seed.parties?.[k]?.name || k;
  box.append(P(`In the House (${st.seats} seats).`, Object.keys(by).sort((a, b) => by[b] - by[a]).map((k) => `${pn(k)} ${by[k]}`).join(' · ') || '—'));
  const dist = Object.keys(R).filter((k) => k.startsWith('house:' + n + ' ')).sort((a, b) => +a.split(' ').pop() - +b.split(' ').pop());
  const named = seats.filter((x) => x.name);
  const deleg = el('details', null, el('summary', { style: { cursor: 'pointer', margin: '4px 0' } }, 'The delegation, seat by seat'));
  for (const k of dist) { const h = holderOf(G, k); deleg.append(el('div', { style: { fontSize: '13px', padding: '2px 0' } }, `${R[k].title}: ${h ? h.n + (h.i === 'you' ? ' (you)' : '') : 'vacant'}`)); }
  for (const x of named.filter((x) => !dist.some((k) => holderOf(G, k)?.n === x.name)).slice(0, 30)) deleg.append(el('div', { style: { fontSize: '13px', padding: '2px 0', color: '#555' } }, `${x.name}, ${pn(x.party)}`));
  box.append(deleg);
  if (st.bill || st.def.bill) box.append(P('On the governor\u2019s desk.', `${st.bill?.title || st.bill}.`));
  // history: who held its seats before, and what the record says of it
  box.append(H('History'));
  const h1 = pick(B.hist); let h2 = pick(B.hist); for (let i = 0; h2 === h1 && i < 6; i++) h2 = pick(B.hist);
  box.append(P('Remembered for', h2 === h1 ? `${h1}.` : `${h1} and ${h2}.`));
  const past = [];
  for (const k of Object.keys(R).filter((k) => (k.split(':')[1] || '').replace(/ \d+$/, '') === n)) for (const h of R[k].holders) if (h.t != null) past.push({ d: h.t, t: `${h.n}, ${R[k].title}${h.f > 0 ? ' from day ' + h.f : ''}: ${h.h || 'left the seat'}.` });
  const said = [];
  const hit = (t) => typeof t === 'string' && t.includes(n);
  for (const a of (G.seed.annals || [])) if (hit(a.t)) said.push({ d: a.d, t: a.t });
  for (const w of (G.seed.wire || []).concat(s.wire || [])) { const h = (w.heads || []).find((x) => hit(x.h)); if (h || hit(w.fact)) said.push({ d: w.d, t: h ? `${h.paper}: ${h.h}` : w.fact }); }
  for (const a of (s.statute || G.seed.statute || [])) if (hit(a.title || a.t)) said.push({ d: a.d, t: `Law: ${a.title || a.t}` });
  const hist = past.concat(said).filter((x) => x.t).sort((a, b) => (b.d || 0) - (a.d || 0));
  const seen = new Set(), hl = el('ul', { style: { margin: '4px 0 0', paddingLeft: '18px' } });
  for (const x of hist) { if (seen.has(x.t)) continue; seen.add(x.t); hl.append(el('li', { style: { margin: '2px 0', fontSize: '13.5px' } }, (x.d != null ? `Day ${x.d}. ` : '') + x.t)); if (seen.size >= 14) break; }
  box.append(seen.size ? hl : P(null, 'Nothing on the record yet. The record grows as the session does.'));
  // its people
  box.append(H('Its people'));
  const up = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  box.append(P('Customs.', `${up(pick(B.custom))}; ${pick(B.food)}; they say \u201c${pick(B.phrase)}\u201d.`));
  box.append(P('Held sacred.', `${up(pick(B.sacred))}.`));
  box.append(P('Faith.', `Mostly ${CREED[st.creed] || st.creed || 'mixed'}.`));
  box.append(P('Economy.', `${up(list(B.ind || []))}; ${st.pop || st.def.pop || '?'} million people; industry ${Math.round(st.ind || st.def.ind || 0)}.`));
  box.append(P('Institutions.', list(B.inst || []) + '.'));
  box.append(P('Lean and temper.', `${st.lean > 8 ? 'Leans to the right' : st.lean < -8 ? 'Leans to the left' : 'Sits in the middle'} (${Math.round(st.lean || 0)}); unrest ${Math.round(st.unrest || 0)} of 100${(st.unrest || 0) > 55 ? ', and the streets show it' : (st.unrest || 0) > 25 ? ', and restless' : ', and quiet'}.`));
  const folk = (G.cast?.list || []).filter((p) => p.state === n && p.state !== 'gone' && p.name).slice(0, 8);
  const ppl = (G.seed.people || []).filter((p) => p.state === n && p.name).slice(0, 10);
  const names = [...new Set(ppl.map((p) => `${p.name}${p.role ? ' (' + p.role + ')' : ''}`).concat(folk.map((p) => p.name)))].slice(0, 10);
  if (names.length) box.append(P('People of the land you could meet.', list(names) + '.'));
  return box;
}

function realmCard(G, k) {
  const g = REALM_GOV[k] || {}, c = CONT.find((x) => x.k === k) || {}, v = relOf(G, k), W = G.seed.world || {};
  const box = el('div', { style: { marginTop: '12px', padding: '14px 16px', border: '1px solid rgba(0,0,0,.18)', borderRadius: '10px', background: 'rgba(255,255,255,.35)' } });
  box.append(el('h2', { style: { margin: '0 0 2px' } }, c.name || REALMS[k]), el('p', { style: { margin: '0 0 6px', fontStyle: 'italic' } }, `${ADJ[k] || ''} neighbour · ${c.sub || ''} · capital ${c.cap || ''}`));
  if (ZONES[k]) { const z = ZONES[k], row = el('div', { 'data-zone-card': k, style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '6px 0 4px', padding: '6px 10px', borderRadius: '8px', background: '#0e2538', color: '#e8f1f7' } });
    const face = el('span', { 'data-zc-face': '1' }), tx = el('div');
    const big = el('div', { 'data-zc-time': '1', style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '20px', fontWeight: '700', letterSpacing: '1px' } }), sub = el('div', { 'data-zc-sub': '1', style: { fontSize: '12px', color: '#b9cfdd' } });
    tx.append(big, sub); row.append(face, tx); box.append(row);
    const paint = (m) => { const c = zoneClock(m, z.off), h = zoneClock(m, 0); face.innerHTML = analogSVG(m, z.off, 52); big.textContent = phaseIcon(c.phase) + ' ' + c.hhmm + ' in ' + z.city; sub.textContent = 'Local time · ' + offLabel(z.off) + ' · ' + phaseWord(c.phase) + (c.dayShift ? ' · ' + dayWord(c.dayShift) + ' there' : '') + ' · ' + h.hhmm + ' at the capital, Nieuw Oranje'; };
    row._wzPaint = paint; paint(G.clock?.minute ?? 0); }
  box.append(H(`How ${c.name || REALMS[k]} is run`));
  if (g.form) box.append(P(g.form + '.', g.d));
  if (g.head) box.append(P('Head of government.', `The ${g.head}, sitting at ${g.seat}.`));
  if (g.style) box.append(P('Temper.', g.style));
  if (g.powers) { box.append(P('The powers behind it.', '')); box.append(el('ul', { style: { margin: '2px 0', paddingLeft: '18px' } }, ...g.powers.map(([a, b]) => el('li', { style: { fontSize: '13.5px' } }, el('b', null, a[0].toUpperCase() + a.slice(1)), ` ${b}.`)))); }
  if (g.lean) box.append(P('What moves them.', g.lean[0].toUpperCase() + g.lean.slice(1) + '.'));
  if (PE.PEOPLES[k]) { box.append(H(`The ${PE.PEOPLES[k].folk}`)); for (const [a, b] of PE.rows(G, k)) box.append(P(a, b)); }
  for (const [a, t] of (G._geoAtlas?.[k] || [])) box.append(P(a, t));   // geopolitics: standing, dealings and science in the world
  box.append(H('Towards us'));
  box.append(P('Relations.', `${relLabel(v)[0].toUpperCase() + relLabel(v).slice(1)} (${Math.round(v)}).`));
  if (W.foe === k) box.append(P('The rival.', `Named this term as the country\u2019s chief rival; the heat stands at ${Math.round(W.heat || 0)}.${W.war ? ` At war: ${(W.dead || 0).toLocaleString('en-US')} dead so far.` : ''}`));
  const mail = (G.career.s.mail || []).concat(G.seed.mail || []).filter((m) => m.realm === k || (m.subject || '').includes(REALMS[k])).slice(0, 4);
  if (mail.length) { box.append(H('Dispatches')); for (const m of mail) box.append(P(null, `${m.from ? m.from + ': ' : ''}${m.subject || ''}`)); }
  box.append(P(null, 'Their envoy can be rung from the phone, under Calls.'));
  return box;
}

// draw the atlas into a container; V keeps the view, the colouring and the selection between visits
export function atlasView(G, root, V = G._atlas || (G._atlas = { view: 'world', mode: 'lean', sel: null })) {
  const draw = () => {
    root.replaceChildren();
    const nat = G.seed.nation || {};
    root.append(el('div', { class: 'kick' }, `The atlas · ${nat.name || 'the Republic'}`));
    const bar = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0' } });
    const tog = (t, on, fn) => el('button', { class: 'btn small' + (on ? '' : ' ghost'), 'aria-pressed': String(on), onclick: () => { fn(); draw(); } }, t);
    bar.append(tog('The world', V.view === 'world', () => (V.view = 'world')), tog('The nation', V.view === 'nation', () => (V.view = 'nation')), el('span', { style: { width: '10px' } }));
    for (const [k, t] of [['lean', 'Lean'], ['party', 'Party'], ['faith', 'Faith'], ['unrest', 'Unrest']]) bar.append(tog(t, V.mode === k, () => (V.mode = k)));
    root.append(bar, drawMap(G, V, (sel) => { V.sel = V.sel === sel ? null : sel; draw(); requestAnimationFrame(() => root.querySelector('[data-card]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })); }));
    if (V.view === 'world') root.append(worldClockStrip(G));
    const key = { lean: 'Red leans right, blue leans left, grey sits in the middle.', party: 'Each state in the colour of the party holding most of its House seats.', faith: 'Each state in the colour of its main church.', unrest: 'Green is quiet; red is restless.' }[V.mode];
    root.append(el('div', { style: { fontSize: '12px', color: '#666', margin: '4px 2px' } }, `${key} The dot is unrest; the number is House seats. ★ is home. Click a state or a realm.`));
    if (!G._geoAtlas && G.career.s.geo) { G._geoAtlas = {}; import('../game/geopolitics.js').then((m) => { for (const k of Object.keys(G.career.s.geo.n)) if (k !== 'us') G._geoAtlas[k] = m.atlasLines(G, k); if (V.sel) draw(); }).catch(() => {}); }
    if (V.sel) { const c = V.sel.startsWith('realm:') ? realmCard(G, V.sel.slice(6)) : stateCard(G, V.sel); c.dataset.card = '1'; root.append(c); }
    else if ((nat.forms || []).length) { root.append(H('The form of the state')); for (const f of nat.forms.slice(-6).reverse()) root.append(P(`Day ${f.d}.`, f.t)); }
    liveWorld(G, root);
  };
  draw();
}

// a strip of the world's local times under the continental map
function worldClockStrip(G) {
  const row = el('div', { 'data-zone-strip': '1', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))', gap: '6px', margin: '8px 0 2px' } });
  for (const k of ['marches', 'rift', 'pale', 'us', 'horn', 'isles', 'reach']) { const z = ZONES[k];
    row.append(el('div', { 'data-zone-cell': k, style: { padding: '5px 7px', borderRadius: '7px', background: z.home ? '#f4ead0' : '#eef3f6', border: '1px solid ' + (z.home ? '#c9a24a' : '#cfd9df'), textAlign: 'center' } },
      el('div', { style: { fontSize: '11px', fontWeight: '600' } }, z.city + (z.home ? ' · capital' : '')), el('div', { style: { fontSize: '10px', color: '#666' } }, z.realm),
      el('div', { 'data-zc-time': '1', style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '16px', fontWeight: '700' } }), el('div', { 'data-zc-sub': '1', style: { fontSize: '10px', color: '#666' } }))); }
  return row;
}
function liveWorld(G, root) {
  const paint = (m) => {
    const svg = root.querySelector('svg[data-worldmap]'); if (svg && svg._wzPaint) svg._wzPaint(m);
    for (const card of root.querySelectorAll('[data-zone-card]')) if (card._wzPaint) card._wzPaint(m);
    for (const cell of root.querySelectorAll('[data-zone-cell]')) { const z = ZONES[cell.dataset.zoneCell], c = zoneClock(m, z.off); cell.querySelector('[data-zc-time]').textContent = phaseIcon(c.phase) + ' ' + c.hhmm; cell.querySelector('[data-zc-sub]').textContent = offLabel(z.off) + (c.dayShift ? ' · ' + dayWord(c.dayShift) : ''); }
  };
  if (root._wzStop) root._wzStop();
  root._wzStop = liveClocks(G, root, paint);
}

export function openAtlas(G) {
  return G.ui.sheet((doc, done) => { doc.style.maxWidth = 'min(980px, 96vw)'; const root = el('div'); doc.append(root); atlasView(G, root); doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn ghost', onclick: () => { done(null); G.phone?.open('map'); } }, 'The street map'), el('button', { class: 'btn', onclick: () => done(null) }, 'Close the atlas'))); });
}
