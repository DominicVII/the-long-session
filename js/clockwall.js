// The Situation Room's live world time-zone clock wall: an analog face and a digital HH:MM for the Republic's
// capital and every foreign capital, west to east, ticking from the game clock.
import { el } from '../util.js';
import { ZONES, ZONE_ORDER, zoneClock, offLabel, phaseIcon, phaseWord, dayWord, analogSVG, liveClocks } from '../game/worldtime.js';

export function clockWall(G, opts = {}) {
  const wall = el('div', { 'data-clockwall': '1', style: { margin: '8px 0 12px', padding: '10px 10px 8px', borderRadius: '10px', background: 'linear-gradient(#1a120b,#0d0906)', border: '2px solid #6b5430', boxShadow: 'inset 0 0 18px rgba(0,0,0,.6)' } });
  wall.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap', margin: '0 2px 8px' } },
    el('div', { style: { fontSize: '11px', letterSpacing: '.16em', textTransform: 'uppercase', color: '#d9bf82', fontWeight: 700 } }, opts.title || 'World time zones \u00b7 live'),
    el('div', { 'data-cw-home': '1', style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '12px', color: '#f1e3bd' } })));
  const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px' } });
  const cells = [];
  for (const k of ZONE_ORDER) {
    const z = ZONES[k];
    const face = el('div', { style: { display: 'flex', justifyContent: 'center' } });
    const dig = el('div', { style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '19px', fontWeight: 700, letterSpacing: '1px', color: z.home ? '#ffd98a' : '#d8f3d0', marginTop: '3px' } });
    const sub = el('div', { style: { fontSize: '10.5px', color: '#b9ad90', marginTop: '1px' } });
    const cell = el('div', { 'data-cw-cell': k, style: { textAlign: 'center', padding: '6px 3px 5px', borderRadius: '7px', background: z.home ? 'rgba(201,162,74,.16)' : 'rgba(255,255,255,.04)', border: '1px solid ' + (z.home ? '#c9a24a' : '#3a3022') } },
      el('div', { style: { fontSize: '11.5px', fontWeight: 700, color: '#f3ead2', whiteSpace: 'nowrap' } }, z.city),
      el('div', { style: { fontSize: '9.5px', color: '#a89b80', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, z.home ? 'The Republic \u00b7 capital' : z.realm + (G.seed?.world?.foe === k ? ' \u2694' : '')),
      face, dig, sub);
    grid.append(cell); cells.push({ k, z, face, dig, sub });
  }
  if (typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches) grid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
  wall.append(grid);
  wall.append(el('div', { style: { fontSize: '10.5px', color: '#9c9078', margin: '6px 2px 0' } }, 'Republic Standard Time (RST) is kept at Nieuw Oranje. \u2600 daylight \u00b7 \u263e night.'));
  const paint = (m) => {
    const h = zoneClock(m, 0); wall.querySelector('[data-cw-home]').textContent = 'Capital ' + h.hhmm + ' RST';
    for (const c of cells) { const t = zoneClock(m, c.z.off); c.face.innerHTML = analogSVG(m, c.z.off, 58, !!c.z.home); c.dig.textContent = t.hhmm; c.sub.textContent = phaseIcon(t.phase) + ' ' + offLabel(c.z.off) + (t.dayShift ? ' \u00b7 ' + dayWord(t.dayShift) : ' \u00b7 ' + phaseWord(t.phase)); }
  };
  liveClocks(G, wall, paint);
  if (opts.highlight && ZONES[opts.highlight]) { const c = wall.querySelector('[data-cw-cell="' + opts.highlight + '"]'); if (c) c.style.outline = '2px solid #ffe39a'; }
  return wall;
}

// a single capital's local time, for the direct-line list
export function lineTime(G, k) {
  const z = ZONES[k]; if (!z) return null;
  const n = el('span', { 'data-line-zone': k, style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '12.5px', whiteSpace: 'nowrap' } });
  liveClocks(G, n, (m) => { const t = zoneClock(m, z.off); n.textContent = phaseIcon(t.phase) + ' ' + t.hhmm + ' \u00b7 ' + offLabel(z.off) + (t.dayShift ? ' \u00b7 ' + dayWord(t.dayShift) : ''); });
  return n;
}
