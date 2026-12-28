// World time zones for the atlas and the Situation Room. The Republic keeps its own standard time at the capital,
// Nieuw Oranje (RST, +0); every foreign capital keeps a fixed offset from it, set by where its continent lies.
// The offsets are the ones the Situation Room's wall clocks have always kept.
export const ZONES = {
  us:      { k: 'us',      city: 'Nieuw Oranje', realm: 'The Republic',     off: 0,  lon: 0,   lat: 41, home: true },
  marches: { k: 'marches', city: 'Holt',         realm: 'The Free Marches', off: -2, lon: -30, lat: 46 },
  rift:    { k: 'rift',    city: 'Lowbridge',    realm: 'The Rift',         off: -1, lon: -15, lat: 58 },
  pale:    { k: 'pale',    city: 'Winterkirk',   realm: 'The Pale',         off: 0,  lon: 0,   lat: 66 },
  horn:    { k: 'horn',    city: 'Sefet',        realm: 'The Horn League',  off: 0,  lon: 3,   lat: -24 },
  isles:   { k: 'isles',   city: 'Culm',         realm: 'The Salt Isles',   off: 1,  lon: 15,  lat: -31 },
  reach:   { k: 'reach',   city: 'Vara',         realm: 'The Reach',        off: 2,  lon: 30,  lat: 44 },
};
// west to east, as the wall clocks hang
export const ZONE_ORDER = ['marches', 'rift', 'pale', 'us', 'horn', 'isles', 'reach'];

const mod = (a, n) => ((a % n) + n) % n;
// whole minutes since the Republic's midnight, rounded so 59.999 never reads as a stray minute
export function zoneMinutes(minute, off) {
  const m = Number(minute); return mod(Math.round((Number.isFinite(m) ? m : 0) + off * 60), 1440);
}
export function zoneClock(minute, off) {
  const t = zoneMinutes(minute, off), h = Math.floor(t / 60), mm = t % 60;
  const raw = Number.isFinite(Number(minute)) ? Number(minute) : 0;
  const dayShift = Math.floor((Math.round(raw + off * 60)) / 1440) - Math.floor(Math.round(raw) / 1440);
  const phase = h >= 6 && h < 8 ? 'dawn' : h >= 8 && h < 18 ? 'day' : h >= 18 && h < 20 ? 'dusk' : 'night';
  return { t, h, mm, hhmm: String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), phase, day: phase === 'day' || phase === 'dawn', dayShift };
}
export const offLabel = (off) => (off === 0 ? 'RST ±0' : 'RST ' + (off > 0 ? '+' : '−') + Math.abs(off));
export const phaseIcon = (p) => ({ dawn: '◐', day: '☀', dusk: '◑', night: '☾' }[p] || '');
export const phaseWord = (p) => ({ dawn: 'dawn', day: 'daylight', dusk: 'dusk', night: 'night' }[p] || '');
export const dayWord = (d) => (d > 0 ? 'tomorrow' : d < 0 ? 'yesterday' : 'today');

// a live analog face as an inline SVG string
export function analogSVG(minute, off, size = 64, home = false) {
  const c = zoneClock(minute, off), R = 50;
  const ha = ((c.h % 12) + c.mm / 60) / 12 * Math.PI * 2, ma = c.mm / 60 * Math.PI * 2;
  const face = c.day ? (home ? '#f6e7bf' : '#f4f1e6') : '#1b2740', ink = c.day ? '#1a1a1a' : '#e8eef7', rim = home ? '#c9a24a' : '#8a7a52';
  let ticks = '';
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = i % 3 === 0 ? 36 : 40; ticks += '<line x1="' + (50 + Math.sin(a) * r0).toFixed(1) + '" y1="' + (50 - Math.cos(a) * r0).toFixed(1) + '" x2="' + (50 + Math.sin(a) * 44).toFixed(1) + '" y2="' + (50 - Math.cos(a) * 44).toFixed(1) + '" stroke="' + ink + '" stroke-width="' + (i % 3 === 0 ? 3 : 1.6) + '"/>'; }
  const hand = (a, len, w, col) => '<line x1="50" y1="50" x2="' + (50 + Math.sin(a) * len).toFixed(2) + '" y2="' + (50 - Math.cos(a) * len).toFixed(2) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  const sky = c.day ? '<circle cx="74" cy="27" r="5" fill="#f2b632"/>' : '<circle cx="74" cy="27" r="5" fill="#dfe6f2"/><circle cx="76.5" cy="25" r="4.2" fill="' + face + '"/>';
  return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true" style="display:block">' +
    '<circle cx="50" cy="50" r="' + (R - 2) + '" fill="' + face + '" stroke="' + rim + '" stroke-width="4"/>' + ticks + sky +
    hand(ha, 22, 5, ink) + hand(ma, 33, 3, ink) + '<circle cx="50" cy="50" r="3.2" fill="' + rim + '"/></svg>';
}

// keep every [data-wz] element inside root current; stops by itself once root leaves the page
export function liveClocks(G, root, paint) {
  const tick = () => { if (!root.isConnected) { clearInterval(id); return; } paint(G.clock?.minute ?? 0); };
  const id = setInterval(tick, 1000);
  paint(G.clock?.minute ?? 0);
  return () => clearInterval(id);
}
