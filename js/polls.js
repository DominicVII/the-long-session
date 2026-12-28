// The polls: a tracking poll taken every morning and kept. How the country rates you, how each party would do if
// the House were chosen today, and, when you are on the ballot, where you stand in your own race. Shown as charts
// on the phone, in the race sheet, in the Ledger and on the evening news.
import { el, rng, clamp, bus } from '../util.js';

// the party lines: three categorical slots, in fixed order, validated for the dark surface (all pairs)
const SLOT = ['#338ced', '#e76624', '#00a888'];
const SURF = '#14181f', INK = '#e8e6e1', INK2 = '#9c9c9c', GRID = 'rgba(255,255,255,.08)';

function parties(G) { return Object.keys(G.seed.parties || {}).filter((k) => k !== 'IND').slice(0, 3); }
export function partyColor(G, k) { const i = parties(G).indexOf(k); return SLOT[i] || INK2; }

// one morning's numbers, from the House as it leans, the country's mood and you
function take(G, day, r) {
  const C = G.career, s = C.s, H = C.house, you = G.seed.you || {}, P = parties(G), out = {};
  const seats = {}; for (const st of H?.seats || []) seats[st.party] = (seats[st.party] || 0) + 1;
  const total = Object.values(seats).reduce((a, b) => a + b, 0) || 1;
  let sum = 0;
  for (const k of P) {
    let v = (seats[k] || 0) / total * 100;
    if (k === you.party) v += (s.approval - 50) * 0.12 + ((s.standing ?? 50) - 50) * 0.05;
    const govP = s.headParty || G.seed.head?.party; if (govP) v += (k === govP ? 1 : -0.5) * (s.mood || 0) * 0.08;
    v = Math.max(2, v + (r() - 0.5) * 2.4); out[k] = v; sum += v;
  }
  for (const k of P) out[k] = +(out[k] / sum * 100).toFixed(1);
  return { d: day, you: Math.round(clamp(s.approval + (r() - 0.5) * 3, 0, 100)), p: out, proj: null };
}

export function pollsOf(G) {
  const s = G.career.s;
  if (!s.pollHist || !s.pollHist.length) {
    // the first edition prints the last fortnight of the Ledger's tracking from its own files: a walk back from today
    s.pollHist = []; const r = rng('polls0:' + s.day), now = take(G, s.day, r), back = [now];
    for (let i = 1; i < 14; i++) { const q = back[back.length - 1], p = {}; for (const k of Object.keys(q.p)) p[k] = Math.max(2, q.p[k] + (r() - 0.5) * 1.6); const t = Object.values(p).reduce((a, b) => a + b, 0); for (const k in p) p[k] = +(p[k] / t * 100).toFixed(1); back.push({ d: s.day - i, you: Math.round(clamp(q.you + (r() - 0.5) * 4, 0, 100)), p }); }
    s.pollHist = back.reverse();
  }
  return s.pollHist;
}
export function startPolls(G) {
  pollsOf(G);
  bus.on('newday', () => { const s = G.career.s, H = pollsOf(G); if (H[H.length - 1]?.d === s.day) return; const q = take(G, s.day, rng('poll:' + s.day)); try { if (s.running) import('../game/careers.js').then((m) => { q.proj = Math.round(m.projection(G) || 0); }); } catch (e) { } H.push(q); if (H.length > 90) H.splice(0, H.length - 90); });
}

// ------------------------------------------------------------------ a line chart: one axis, thin lines, end labels,
// a crosshair and a tooltip on hover, and the table beneath for anyone who would rather read the numbers
export function lineChart(series, { w = 340, h = 150, unit = '%', lo = null, hi = null, title = '', days } = {}) {
  const ns = 'http://www.w3.org/2000/svg', padL = 30, padR = 74, padT = 10, padB = 20;
  const xs = days || series[0]?.v.map((_, i) => i) || [], n = xs.length;
  const all = series.flatMap((s) => s.v.filter((x) => x != null));
  let mn = lo ?? Math.floor(Math.min(...all) - 2), mx = hi ?? Math.ceil(Math.max(...all) + 2); if (mx - mn < 4) { mn -= 2; mx += 2; }
  const X = (i) => padL + (n <= 1 ? 0 : i / (n - 1)) * (w - padL - padR), Y = (v) => padT + (1 - (v - mn) / (mx - mn)) * (h - padT - padB);
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', title);
  svg.style.cssText = `display:block;background:${SURF};border-radius:8px;font:11px system-ui,sans-serif;touch-action:none`;
  const mk = (tag, at, txt) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3, y = Y(v); mk('line', { x1: padL, x2: w - padR, y1: y, y2: y, stroke: GRID }); mk('text', { x: padL - 4, y: y + 3.5, 'text-anchor': 'end', fill: INK2 }, Math.round(v) + (k === 3 ? unit : '')); }
  if (n) { mk('text', { x: padL, y: h - 5, fill: INK2 }, `Day ${xs[0]}`); mk('text', { x: w - padR, y: h - 5, fill: INK2, 'text-anchor': 'end' }, `Day ${xs[n - 1]}`); }
  // end labels, nudged apart so they never sit on each other
  const ends = series.map((s) => ({ s, y: Y(s.v[n - 1] ?? mn) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  for (const s of series) {
    const d = s.v.map((v, i) => (v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean);
    if (d.length > 1) mk('polyline', { points: d.join(' '), fill: 'none', stroke: s.col, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    const last = s.v[n - 1]; if (last != null) mk('circle', { cx: X(n - 1), cy: Y(last), r: 4, fill: s.col, stroke: SURF, 'stroke-width': 2 });
  }
  for (const e of ends) { mk('rect', { x: w - padR + 6, y: e.y - 4, width: 8, height: 3, rx: 1.5, fill: e.s.col }); mk('text', { x: w - padR + 18, y: e.y + 3.5, fill: INK }, `${e.s.name} ${e.s.v[n - 1] ?? '\u2013'}${unit}`); }
  // hover: a crosshair and a tooltip with every series at that day
  const cross = mk('line', { y1: padT, y2: h - padB, stroke: INK2, 'stroke-dasharray': '2 3', visibility: 'hidden' });
  const tipG = mk('g', { visibility: 'hidden' }); const tipBg = document.createElementNS(ns, 'rect'); tipBg.setAttribute('fill', '#0b0d11'); tipBg.setAttribute('stroke', 'rgba(255,255,255,.2)'); tipBg.setAttribute('rx', 4); tipG.append(tipBg);
  const tipT = document.createElementNS(ns, 'text'); tipT.setAttribute('fill', INK); tipG.append(tipT);
  const hit = mk('rect', { x: padL, y: 0, width: w - padL - padR, height: h, fill: 'transparent' });
  const move = (ev) => {
    const b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width * w, i = clamp(Math.round((px - padL) / (w - padL - padR) * (n - 1)), 0, n - 1);
    cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible');
    tipT.replaceChildren(); const lines = [`Day ${xs[i]}`, ...series.map((s) => `${s.name}: ${s.v[i] ?? '\u2013'}${unit}`)];
    lines.forEach((t, k) => { const sp = document.createElementNS(ns, 'tspan'); sp.setAttribute('x', 0); sp.setAttribute('dy', k ? 13 : 0); sp.textContent = t; tipT.append(sp); });
    const tw = 12 + Math.max(...lines.map((t) => t.length)) * 6, th = lines.length * 13 + 8, tx = X(i) + 8 + tw > w ? X(i) - tw - 8 : X(i) + 8;
    tipBg.setAttribute('x', -6); tipBg.setAttribute('y', -13); tipBg.setAttribute('width', tw); tipBg.setAttribute('height', th);
    tipG.setAttribute('transform', `translate(${tx + 6},${padT + 14})`); tipG.setAttribute('visibility', 'visible');
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tipG.setAttribute('visibility', 'hidden'); });
  const wrap = el('figure', { style: { margin: '6px 0 10px' } }, title ? el('figcaption', { style: { font: '600 11px/1.4 system-ui', letterSpacing: '.12em', textTransform: 'uppercase', color: INK2, margin: '0 0 4px' } }, title) : null, svg);
  if (series.length > 1) wrap.append(el('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', font: '12px system-ui', color: INK, margin: '4px 2px' } }, ...series.map((s) => el('span', null, el('span', { style: { display: 'inline-block', width: '10px', height: '3px', borderRadius: '2px', background: s.col, verticalAlign: 'middle', marginRight: '5px' } }), s.name))));
  const tbl = el('details', { style: { font: '12px system-ui', color: INK2 } }, el('summary', null, 'The numbers'), el('table', { style: { width: '100%', borderCollapse: 'collapse', marginTop: '4px' } },
    el('tr', null, el('th', { style: { textAlign: 'left' } }, 'Day'), ...series.map((s) => el('th', { style: { textAlign: 'right' } }, s.name))),
    ...xs.map((d, i) => el('tr', null, el('td', null, String(d)), ...series.map((s) => el('td', { style: { textAlign: 'right', color: INK, fontVariantNumeric: 'tabular-nums' } }, s.v[i] == null ? '\u2013' : s.v[i] + unit))))));
  wrap.append(tbl);
  return wrap;
}

// seats in the House now, a single bar split by party, labelled
function seatBar(G) {
  const H = G.career.house, P = Object.keys(G.seed.parties || {}), seats = {}; let total = 0;
  for (const st of H?.seats || []) { seats[st.party] = (seats[st.party] || 0) + 1; total++; }
  const bar = el('div', { style: { display: 'flex', gap: '2px', height: '14px', borderRadius: '4px', overflow: 'hidden', margin: '4px 0' } });
  const leg = el('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', font: '12px system-ui', color: INK } });
  for (const k of P) { if (!seats[k]) continue; const col = k === 'IND' ? '#6b7280' : partyColor(G, k); bar.append(el('div', { title: `${G.seed.parties[k].name}: ${seats[k]}`, style: { flex: String(seats[k]), background: col } })); leg.append(el('span', null, el('span', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '2px', background: col, verticalAlign: 'middle', marginRight: '5px' } }), `${G.seed.parties[k].name} ${seats[k]}`)); }
  return el('figure', { style: { margin: '6px 0 10px' } }, el('figcaption', { style: { font: '600 11px/1.4 system-ui', letterSpacing: '.12em', textTransform: 'uppercase', color: INK2 } }, `The House today \u00b7 ${total} seats \u00b7 ${Math.floor(total / 2) + 1} to carry`), bar, leg);
}

export function pollsView(G, b) {
  const H = pollsOf(G), s = G.career.s, P = parties(G), days = H.map((q) => q.d);
  const name = (k) => G.seed.parties?.[k]?.name || k;
  b.append(el('p', { class: 'note' }, `The Capitol Ledger's tracking poll, taken every morning. ${s.election ? `The election is on day ${s.election.day}, ${s.election.day - s.day <= 0 ? 'tonight' : 'in ' + (s.election.day - s.day) + ' days'}.` : ''}`));
  b.append(lineChart(P.map((k) => ({ name: name(k).replace(/^The /, ''), col: partyColor(G, k), v: H.map((q) => q.p?.[k] ?? null) })), { title: 'If the House were chosen today', days }));
  b.append(lineChart([{ name: 'Approve', col: SLOT[0], v: H.map((q) => q.you) }], { title: `How the country rates ${G.seed.you?.name || 'you'}`, days, lo: 0, hi: 100 }));
  const pr = H.filter((q) => q.proj != null); if (pr.length > 1) b.append(lineChart([{ name: 'You', col: SLOT[0], v: H.map((q) => q.proj ?? null) }], { title: 'Your own race', days, lo: 0, hi: 100 }));
  b.append(seatBar(G));
  const book = (s.raceBook?.length ? s.raceBook : G.seed.raceBook || []).filter((r) => r.k === 'pres').slice(-8);
  if (book.length) {
    b.append(el('div', { style: { font: '600 11px/1.4 system-ui', letterSpacing: '.12em', textTransform: 'uppercase', color: INK2, margin: '10px 0 4px' } }, 'The chair, election by election (winning margin)'));
    const mxm = Math.max(...book.map((r) => r.m || 1));
    for (const r of book) b.append(el('div', { style: { display: 'grid', gridTemplateColumns: '84px 1fr 120px', gap: '8px', alignItems: 'center', font: '12px system-ui', color: INK, margin: '3px 0' } },
      el('span', { style: { color: INK2 } }, `Congress ${r.c}`), el('div', { style: { height: '10px', borderRadius: '0 4px 4px 0', background: r.p === 'IND' ? '#6b7280' : partyColor(G, r.p), width: `${Math.max(4, (r.m || 1) / mxm * 100)}%` } }), el('span', null, `${r.w} +${r.m}`)));
  }
}
