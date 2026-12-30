// The pocket: a brass-and-enamel watch, a pull-out pocket notepad, and the first-person immersive HUD (JAP-93).
// Adapted from Neptune's JAP-53 js/ui/pocket.js onto Build 20261224f, with: immersive mode switched on by itself when
// the view goes to first person, a live compass strip at the top centre, a dynamic immediate-needs display that only
// shows what matters right now, the watch and notepad on the Xbox controller (stick clicks), and a notepad page that
// carries the day: tasks, the numbers, the date and season, Congress and the weather.
// Self-contained: its own styles and DOM, started once from main.js with initPocket(G).
// Performance rule: the per-frame ticker compares a few numbers and returns. The DOM is written only when the
// displayed minute, the day or the next obligation actually changes; nothing is queried or allocated per frame.
import { el, clear, bus, fmtTime, dateOf } from '../util.js';

export const POCKET_KEYS = { immersive: 'Semicolon', watch: 'BracketLeft', notes: 'BracketRight' };
  const SVGNS = 'http://www.w3.org/2000/svg';
  let _dir = null;   // a Vector3, made from the camera's own position on first use
const ENTRY_MAX = 200, ENTRY_LEN = 2000, PAD_LEN = 12000;

const CSS = `
#pk-dock,#pk-watch{position:absolute;right:max(14px,env(safe-area-inset-right));transition:opacity .25s}
#pk-dock{bottom:214px;display:flex;gap:6px;align-items:center;pointer-events:none}
#pk-dock button{pointer-events:auto;height:36px;display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;color:#f3e7c6;background:linear-gradient(#2b2418,#17130c);border:1px solid #9c7b3b;border-radius:18px;box-shadow:inset 0 1px 0 rgba(255,232,170,.22),0 3px 10px rgba(0,0,0,.45);padding:0 10px;font:13px var(--serif)}
#pk-dock button:hover,#pk-dock button.on{border-color:#e8cf96;background:linear-gradient(#41351f,#241c0f)}
#pk-dock button:focus-visible{outline:2px solid #e8cf96;outline-offset:2px}
#pk-dock .pk-pill{padding:0 12px 0 4px}
#pk-dock .pk-pill b{font-weight:400;font-variant-numeric:tabular-nums;font-size:14px;white-space:nowrap}
#pk-dock .pk-ico{width:36px;padding:0}
#pk-dock svg{display:block}
#pk-watch{bottom:260px;width:216px;transform-origin:100% 100%;pointer-events:none;text-align:center;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5))}
#pk-watch .pk-face{display:block;width:204px;height:236px;margin:0 auto -4px;pointer-events:auto;cursor:pointer}
#pk-watch .pk-card{pointer-events:auto;background:linear-gradient(#f8f0da,#eadcb9);color:#2b2115;border:2px solid #a8833d;border-radius:12px;box-shadow:inset 0 0 0 1px #f6e4ad,inset 0 0 0 3px rgba(120,88,34,.35);padding:8px 11px 9px;font-family:var(--serif);line-height:1.25}
#pk-watch .pk-time{font-size:20px;font-variant-numeric:tabular-nums}
#pk-watch .pk-date{font-size:11.5px;color:#5d4a2c;margin-top:1px}
#pk-watch .pk-next{border-top:1px solid rgba(120,88,34,.45);margin-top:6px;padding-top:5px}
#pk-watch .pk-when{font:600 9.5px var(--sans);letter-spacing:.14em;text-transform:uppercase;color:#8a5f16}
#pk-watch .pk-what{font-size:13px;margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#app.busy:not(.pk-noting) #pk-dock,#app.busy:not(.pk-noting) #pk-watch{opacity:0}
#app.busy:not(.pk-noting) #pk-dock *,#app.busy:not(.pk-noting) #pk-watch *{pointer-events:none}
body.pk-immersive #hud-tl,body.pk-immersive #hud-tr,body.pk-immersive #goals,body.pk-immersive #tick{display:none!important}
body.touch #pk-dock{right:auto;left:max(14px,env(safe-area-inset-left))}

#pocket-note{position:absolute;z-index:31;top:50%;transform:translateY(-50%);right:246px;width:min(430px,calc(100vw - 20px));height:min(540px,calc(100dvh - 48px));display:flex;padding:9px 9px 9px 16px;border-radius:8px 14px 14px 8px;background:linear-gradient(100deg,#2a160c,#4a2a17 9%,#3a2012 55%,#2b170d);box-shadow:0 18px 50px rgba(0,0,0,.6),inset 0 0 0 1px rgba(232,207,150,.25)}
#pocket-note::after{content:'';position:absolute;inset:4px;border:1px dashed rgba(232,207,150,.4);border-radius:6px 11px 11px 6px;pointer-events:none}
#pocket-note .pk-leaf{position:relative;z-index:1;flex:1;min-width:0;display:flex;flex-direction:column;border-radius:3px 9px 9px 3px;color:#2b2115;padding:12px 15px 11px;font-family:var(--serif);background-color:#f4ecd6;background-image:repeating-linear-gradient(90deg,rgba(120,96,56,.055) 0 1px,transparent 1px 4px),radial-gradient(120% 90% at 30% 20%,#fbf6e6,transparent 70%),linear-gradient(90deg,rgba(80,56,24,.22),transparent 22px)}
#pocket-note h3{margin:0;font-weight:400;font-style:italic;font-size:22px;display:flex;align-items:baseline;justify-content:space-between;gap:8px}
#pocket-note h3 small{font:600 10px var(--sans);font-style:normal;letter-spacing:.14em;text-transform:uppercase;color:#8a5f16}
#pocket-note .pk-h{font:600 9.5px var(--sans);letter-spacing:.16em;text-transform:uppercase;color:#8a5f16;border-bottom:1px solid rgba(120,88,34,.45);padding-bottom:3px;margin:10px 0 4px}
#pocket-note textarea{display:block;width:100%;border:0;resize:none;color:#2b2115;font:15px/22px var(--serif);padding:0 2px;background:repeating-linear-gradient(transparent 0 21px,rgba(78,104,140,.28) 21px 22px);background-attachment:local;outline:none;border-radius:0}
#pocket-note textarea:focus{background-color:rgba(255,252,240,.7);box-shadow:-3px 0 0 #9c7b3b}
#pocket-note textarea::placeholder{color:#8d7c5c;font-style:italic}
#pocket-note .pk-list{flex:1 1 40px;min-height:40px;overflow:auto}
#pocket-note .pk-entry{margin:0 0 8px}
#pocket-note .pk-stamp{display:flex;justify-content:space-between;align-items:center;font:600 10.5px var(--sans);color:#6d4d17;letter-spacing:.05em}
#pocket-note .pk-stamp button{border:0;background:none;color:#8c2f2a;cursor:pointer;font:12px var(--sans);padding:0 2px}
#pocket-note .pk-empty{font-style:italic;color:#7d6c4d;font-size:13.5px;margin:6px 2px}
#pocket-note .pk-pad{flex:1 1 66px;min-height:66px}
#pocket-note .pk-day{flex:0 1 auto;max-height:46%;overflow:auto;padding-right:4px}
#pocket-note .pk-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center}
#pocket-note .pk-acts button{font:600 12px var(--sans);padding:7px 10px;border-radius:7px;border:1px solid rgba(80,56,24,.45);background:rgba(120,88,34,.09);color:#2b2115;cursor:pointer}
#pocket-note .pk-acts button:hover,#pocket-note .pk-acts button:focus-visible{background:rgba(120,88,34,.22);outline:none}
#pocket-note .pk-acts button.pk-main{background:#2a2116;color:#f4ecda;border-color:#2a2116}
#pocket-note .pk-acts button.pk-last{margin-left:auto}
#pocket-note .pk-status{font:italic 11.5px var(--serif);color:#7d6c4d;margin-top:6px;min-height:14px}
@media (max-width:760px){#pocket-note{right:10px;left:10px;width:auto}}

/* JAP-93: first-person immersive mode */
body.pk-immersive #minimap,body.pk-fp #pk-dock{opacity:0;pointer-events:none}
body.pk-immersive #minimap{transition:opacity .35s}
body.pk-immersive #pk-dock *{pointer-events:none}
body.pk-fp #waypoint{display:none!important}
#pk-compass{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:min(460px,64vw);height:52px;pointer-events:none;opacity:0;transition:opacity .35s;z-index:4}
#pk-compass.on{opacity:1}
#pk-compass canvas{display:block;width:100%;height:52px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))}
#pk-compass .pk-hdg{position:absolute;left:50%;top:36px;transform:translateX(-50%);font:600 10px var(--sans);letter-spacing:.18em;color:#f3e7c6;text-shadow:0 1px 3px #000;white-space:nowrap}
#pk-needs{position:absolute;left:50%;top:66px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;z-index:4;opacity:0;transition:opacity .45s}
#pk-needs.on{opacity:1}
#pk-needs .pk-need{font:12.5px var(--sans);color:#f3ecdc;background:rgba(12,14,18,.55);border:1px solid rgba(232,207,150,.28);border-radius:999px;padding:3px 11px;white-space:nowrap;max-width:min(460px,80vw);overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px #000;backdrop-filter:blur(4px)}
#pk-needs .pk-need b{color:#e8cf96;font-weight:600}
#pk-needs .pk-need.pk-alert{border-color:rgba(232,170,110,.6)}
#app.busy #pk-needs,#app.busy #pk-compass{opacity:0}
body.pk-immersive #toasts{top:104px}
#pocket-note .pk-day{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:13px;line-height:1.35;margin:2px 0}
#pocket-note .pk-day dt{font:600 10px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:#8a5f16;padding-top:2px}
#pocket-note .pk-day dd{margin:0}
#pocket-note .pk-day .pk-done{text-decoration:line-through;opacity:.6}
#pocket-note .pk-day .pk-fail{text-decoration:line-through;color:#8c2f2a;opacity:.7}
`;

// ---------------------------------------------------------------- the watch face (drawn once)
const pt = (r, deg) => { const a = deg * Math.PI / 180; return [(120 + r * Math.sin(a)).toFixed(2), (148 - r * Math.cos(a)).toFixed(2)]; };
function faceSVG() {
  let fine = '', bold = '';
  for (let i = 0; i < 60; i++) { const [x1, y1] = pt(84, i * 6), [x2, y2] = pt(79, i * 6); if (i % 5) fine += `M${x1} ${y1}L${x2} ${y2}`; else bold += `M${x1} ${y1}L${x2} ${y2}`; }
  const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    .map((n, i) => { const [x, y] = pt(67, i * 30); return `<text x="${x}" y="${y}" dy=".35em">${n}</text>`; }).join('');
  return `<svg class="pk-face" viewBox="0 0 240 278" role="img" aria-label="Pocket watch">
<defs>
<linearGradient id="pkBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dc9a"/><stop offset=".22" stop-color="#b08a3e"/><stop offset=".45" stop-color="#6e5122"/><stop offset=".66" stop-color="#d6b566"/><stop offset=".82" stop-color="#8d6c2e"/><stop offset="1" stop-color="#4d3711"/></linearGradient>
<linearGradient id="pkBrass2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e9cf86"/><stop offset=".5" stop-color="#806129"/><stop offset="1" stop-color="#c9a552"/></linearGradient>
<radialGradient id="pkEnamel" cx=".42" cy=".34" r=".75"><stop offset="0" stop-color="#fffdf4"/><stop offset=".7" stop-color="#f5ecd2"/><stop offset="1" stop-color="#dccb9f"/></radialGradient>
<linearGradient id="pkBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4668ab"/><stop offset=".5" stop-color="#1c2d60"/><stop offset="1" stop-color="#0d1533"/></linearGradient>
<linearGradient id="pkGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<g fill="none"><circle cx="120" cy="21" r="17" stroke="url(#pkBrass)" stroke-width="7"/><circle cx="120" cy="21" r="20.5" stroke="#3c2b0c" stroke-width=".8" opacity=".6"/></g>
<rect x="111" y="28" width="18" height="17" rx="4" fill="url(#pkBrass2)" stroke="#3c2b0c" stroke-width=".8"/>
<path d="M114 29V44M117 29V44M120 29V44M123 29V44M126 29V44" stroke="#4d3711" stroke-width="1" opacity=".7"/>
<circle cx="120" cy="148" r="109" fill="url(#pkBrass)" stroke="#33240a" stroke-width="1.2"/>
<circle cx="120" cy="148" r="103" fill="none" stroke="#4d3711" stroke-width="3.5" stroke-dasharray="1.1 1.9" opacity=".75"/>
<circle cx="120" cy="148" r="97" fill="url(#pkBrass2)" stroke="#f6e0a0" stroke-width=".7"/>
<circle cx="120" cy="148" r="91.5" fill="#2e2108"/>
<circle cx="120" cy="148" r="90" fill="url(#pkEnamel)"/>
<g stroke="#2a2118" fill="none"><circle cx="120" cy="148" r="84" stroke-width=".8"/><circle cx="120" cy="148" r="79" stroke-width=".8"/><path d="${fine}" stroke-width=".8"/><path d="${bold}" stroke-width="2.6"/></g>
<g fill="#1f1811" text-anchor="middle" style="font:600 13.5px var(--serif);letter-spacing:-.02em">${nums}</g>
<g fill="#4a3a22" text-anchor="middle" style="font-family:var(--serif)"><text x="120" y="112" style="font-size:8px;letter-spacing:.22em">AURELIS</text><text x="120" y="123" style="font-size:8.5px;font-style:italic">Capitol Works</text></g>
<rect x="96" y="178" width="48" height="15" rx="3" fill="#fbf5e2" stroke="#9c7b3b" stroke-width=".9"/>
<text class="pk-daywin" x="120" y="189" text-anchor="middle" fill="#2a2118" style="font:600 9.5px var(--serif);letter-spacing:.06em"></text>
<g class="pk-hh" fill="url(#pkBlue)" stroke="#0b1129" stroke-width=".4"><path d="M117.6 161L118.3 148L117.9 118Q109.5 108 117.6 100.5L120 91L122.4 100.5Q130.5 108 122.1 118L121.7 148L122.4 161Q120 165 117.6 161ZM120 103.5a5.2 5.6 0 1 0 .01 0Z" fill-rule="evenodd"/></g>
<g class="pk-mh" fill="url(#pkBlue)" stroke="#0b1129" stroke-width=".4"><path d="M118.3 166L118.9 148L118.9 95Q113.6 88 118.5 82.5L120 66L121.5 82.5Q126.4 88 121.1 95L121.1 148L121.7 166Q120 170 118.3 166ZM120 85a2.9 3.2 0 1 0 .01 0Z" fill-rule="evenodd"/></g>
<circle cx="120" cy="148" r="6" fill="url(#pkBrass)" stroke="#33240a" stroke-width=".8"/><circle cx="120" cy="148" r="1.8" fill="#1c2d60"/>
<path d="M42 128C48 88 82 62 120 62C152 62 180 79 193 106C170 92 142 89 112 95C80 102 57 113 42 128Z" fill="url(#pkGlass)" opacity=".55"/>
<path d="M186 196A82 82 0 0 1 134 229" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
</svg>`;
}
const miniSVG = `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="#a8833d" stroke="#f0d690" stroke-width="1"/><circle cx="15" cy="15" r="11" fill="#f8f1da"/><path d="M15 5v2M25 15h-2M15 25v-2M5 15h2" stroke="#2a2118" stroke-width="1"/><path class="pk-mhh" d="M15 16V9" stroke="#1c2d60" stroke-width="2.2" stroke-linecap="round"/><path class="pk-mmh" d="M15 16V6" stroke="#1c2d60" stroke-width="1.3" stroke-linecap="round"/><circle cx="15" cy="15" r="1.6" fill="#8a6a2e"/></svg>`;
const bookSVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3.5" y="2" width="11" height="14" rx="1.5"/><path d="M6 2v14M8.5 6h4M8.5 9h4"/></svg>';
const clearViewSVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 6V3h3M13 3h3v3M16 12v3h-3M5 15H2v-3"/><circle cx="9" cy="9" r="2.4"/></svg>';

// ---------------------------------------------------------------- what comes next today
// sittings: the day's list from week.js; returns { when, what }
export function nextObligation(s, nowMin, sittings = []) {
  const events = s.events || [], goals = s.goals || [];
  const active = events.find((e) => e.state === 'active');
  if (active) return { when: 'Now', what: active.t };
  const timed = [];
  for (const e of events) if (e.state === 'pending') timed.push({ at: Math.round((e.hour ?? 12) * 60), what: e.t });
  const picked = s.attend?.day === s.day ? s.attend.list || [] : null;
  const goal = (k) => goals.find((g) => g.key === k);
  for (const x of sittings) {
    const vote = /votes on/.test(x.t);
    if (!vote && !(picked ? picked.some((a) => a.room === x.room && a.h === x.h) : x.on)) continue;
    if (x.room === 'cabinet' && goal('cabinet')?.done) continue;
    timed.push({ at: Math.round(x.h * 60), what: x.t });
  }
  let best = null;
  for (const t of timed) if (t.at + 45 > nowMin && (!best || t.at < best.at)) best = t;
  if (best) {
    const d = best.at - nowMin;
    return { when: d <= 0 ? `Now · from ${fmtTime(best.at)}` : `Next · ${fmtTime(best.at)} · in ${d >= 60 ? Math.floor(d / 60) + ' h ' : ''}${d % 60} min`, what: best.what };
  }
  const open = goals.find((g) => !g.done && !g.failed && !['vote', 'svote', 'visit', 'esopus', 'caucus'].includes(g.key) && !(g.key === 'press' && nowMin >= 20 * 60));
  if (open) return { when: 'Next · any time today', what: open.t };
  return { when: 'Open schedule', what: 'Nothing more is set for today.' };
}

// ---------------------------------------------------------------- the notebook's page in the save
function readNotes(s) {
  const n = s?.pocketNotes;
  return { pad: typeof n?.pad === 'string' ? n.pad : '', entries: Array.isArray(n?.entries) ? n.entries.filter((e) => e && typeof e.t === 'string') : [] };
}

export function initPocket(G) {
  if (G.pocket) return G.pocket;
  const app = document.getElementById('app'), hud = document.getElementById('hud');
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const stats = { ticks: 0, refreshes: 0, handWrites: 0, dayWrites: 0, nextWrites: 0, timeWrites: 0, sittingLoads: 0 };

  // ---- DOM, built once; every node that changes is held here
  const icon = (svg, cls, label, fn) => { const b = el('button', { type: 'button', class: cls, title: label, 'aria-label': label, onmousedown: (e) => e.preventDefault(), onclick: fn }); b.innerHTML = svg; return b; };
  const pill = icon(miniSVG, 'pk-pill', 'Pocket watch ( [ )', () => setWatch(!watchOpen));
  const pillText = el('b'); pill.append(pillText);
  const noteBtn = icon(bookSVG, 'pk-ico', 'Pocket notepad ( ] )', () => (note ? closeNotes() : openNotes()));
  const immBtn = icon(clearViewSVG, 'pk-ico', 'Immersive view ( ; )', () => setImmersive(!immersive));
  const dock = el('div', { id: 'pk-dock' }, pill, noteBtn, immBtn);
  const watch = el('div', { id: 'pk-watch', class: 'hide' });
  watch.innerHTML = faceSVG();
  const timeEl = el('div', { class: 'pk-time' }), dateEl = el('div', { class: 'pk-date' }), whenEl = el('div', { class: 'pk-when' }), whatEl = el('div', { class: 'pk-what' });
  watch.append(el('div', { class: 'pk-card' }, timeEl, dateEl, el('div', { class: 'pk-next' }, whenEl, whatEl)));
  watch.firstElementChild.addEventListener('click', () => setWatch(false));
  hud.append(watch, dock);

  // ---------------------------------------------------------------- JAP-93: the live compass and the immediate-needs display
  const compass = el('div', { id: 'pk-compass', 'aria-hidden': 'true' });
  const cc = document.createElement('canvas'); compass.append(cc);
  const hdgEl = el('div', { class: 'pk-hdg' }); compass.append(hdgEl);
  const needs = el('div', { id: 'pk-needs', 'aria-live': 'off' });
  hud.append(compass, needs);
  const cx2 = cc.getContext('2d');
  const CARDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const SPAN = 75;   // degrees either side of the centre
  let compKey = '', marks = null, marksAt = 0;
  const D2R = Math.PI / 180;
  const wrapDeg = (a) => { a %= 360; if (a > 180) a -= 360; if (a < -180) a += 360; return a; };
  // north is +Z on this map (the minimap draws +Z up)
  const bearingTo = (x, z, px, pz) => (Math.atan2(x - px, z - pz) / D2R + 360) % 360;
  function landmarks() {
    const now = performance.now();
    if (marks && now - marksAt < 20000) return marks;
    marksAt = now; marks = [];
    const rooms = G.B?.rooms || [];
    const centre = (k) => { const r = rooms.find((q) => q.key === k); return r ? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 } : null; };
    const add = (name, short, pt) => { if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.z)) marks.push({ name, short, x: pt.x, z: pt.z }); };
    add('The Capitol', 'Capitol', centre('rotunda') || { x: 0, z: 0 });
    add('The Military College', 'College', centre('college'));
    add('The Naval Academy', 'Navy', centre('naval'));
    add('Fort Steadfast', 'Fort', centre('fort'));
    add('Esopus Navy Yard', 'Navy Yard', centre('navyyard'));
    add('United Nations HQ', 'UN HQ', G.city?.unHq?.gate || G.city?.unHQ?.gate || G.city?.un?.gate || centre('unhq') || centre('un_hq'));
    add('The Stadium', 'Stadium', G.city?.stadium || centre('co:stadium'));
    add('Your Residence', 'Home', centre('home'));
    add('The Academy', 'Academy', centre('academy'));
    return marks;
  }
  function drawCompass() {
    const cam = G.camera; if (!cam) return;
    _dir ||= cam.position.clone();
    cam.getWorldDirection(_dir);
    const hdg = (Math.atan2(_dir.x, _dir.z) / D2R + 360) % 360;
    const W = compass.clientWidth || 460, H = 52, dpr = Math.min(2, devicePixelRatio || 1);
    const p = G.player?.body?.pos || cam.position;
    const o = G.director?.obj || null;
    const wp = o ? { x: o.x, z: o.z, label: o.label, user: !!G.waypoint } : null;
    const L = landmarks();
    const key = [Math.round(hdg * 2), W, dpr, wp ? Math.round(bearingTo(wp.x, wp.z, p.x, p.z)) : '-', Math.round(p.x / 3), Math.round(p.z / 3), L.length].join('|');
    if (key === compKey) return; compKey = key;
    if (cc.width !== Math.round(W * dpr)) { cc.width = Math.round(W * dpr); cc.height = Math.round(H * dpr); }
    const g = cx2; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const mid = W / 2, pxd = (W / 2 - 6) / SPAN;
    // a soft band so the ticks read against sky and stone alike
    const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, 'rgba(8,10,14,0)'); grad.addColorStop(.18, 'rgba(8,10,14,.42)'); grad.addColorStop(.82, 'rgba(8,10,14,.42)'); grad.addColorStop(1, 'rgba(8,10,14,0)');
    g.fillStyle = grad; g.fillRect(0, 0, W, 33);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let d = 0; d < 360; d += 5) {
      const rel = wrapDeg(d - hdg); if (Math.abs(rel) > SPAN) continue;
      const x = mid + rel * pxd, fade = 1 - Math.pow(Math.abs(rel) / SPAN, 2.2);
      const card = d % 45 === 0, major = d % 15 === 0;
      g.globalAlpha = fade * (card ? 1 : .75);
      g.strokeStyle = '#f3e7c6'; g.lineWidth = card ? 1.6 : 1;
      g.beginPath(); g.moveTo(x, 26); g.lineTo(x, card ? 17 : major ? 20 : 23); g.stroke();
      if (card) { const lab = CARDS[d / 45]; g.fillStyle = lab === 'N' ? '#f0c96a' : '#f6efdf'; g.font = (lab.length === 1 ? '700 14px ' : '700 11px ') + 'Georgia, serif'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 3; g.fillText(lab, x, 9); g.shadowBlur = 0; }
    }
    // nearby major landmarks: small pips with a short name, along the lower edge of the band
    g.font = '600 8.5px system-ui, sans-serif';
    for (const m of L) {
      const dist = Math.hypot(m.x - p.x, m.z - p.z); if (dist < 12) continue;
      const rel = wrapDeg(bearingTo(m.x, m.z, p.x, p.z) - hdg); if (Math.abs(rel) > SPAN - 3) continue;
      const x = mid + rel * pxd; g.globalAlpha = (1 - Math.pow(Math.abs(rel) / SPAN, 2.2)) * .95;
      g.fillStyle = '#d6e2ee'; g.beginPath(); g.moveTo(x, 27.5); g.lineTo(x + 3, 30.5); g.lineTo(x, 33.5); g.lineTo(x - 3, 30.5); g.closePath(); g.fill();
    }
    // the waypoint / appointment bearing: a gold diamond; pinned to the edge with a chevron when it is behind you
    if (wp) {
      const rel = wrapDeg(bearingTo(wp.x, wp.z, p.x, p.z) - hdg);
      g.globalAlpha = 1; g.fillStyle = wp.user ? '#7fd1c4' : '#f0c96a';
      if (Math.abs(rel) <= SPAN - 2) { const x = mid + rel * pxd; g.beginPath(); g.moveTo(x, 15); g.lineTo(x + 5, 21); g.lineTo(x, 27); g.lineTo(x - 5, 21); g.closePath(); g.fill(); g.strokeStyle = '#1a1408'; g.lineWidth = 1; g.stroke(); }
      else { const x = rel > 0 ? W - 8 : 8, sg = rel > 0 ? 1 : -1; g.beginPath(); g.moveTo(x + 4 * sg, 21); g.lineTo(x - 3 * sg, 16); g.lineTo(x - 3 * sg, 26); g.closePath(); g.fill(); }
    }
    // centre caret
    g.globalAlpha = 1; g.fillStyle = '#f0c96a'; g.beginPath(); g.moveTo(mid, 33.5); g.lineTo(mid - 4, 28.5); g.lineTo(mid + 4, 28.5); g.closePath(); g.fill();
    const ci = Math.round(hdg / 45) % 8, txt = CARDS[ci] + '  ' + String(Math.round(hdg) % 360).padStart(3, '0') + '\u00b0';
    if (hdgEl.textContent !== txt) hdgEl.textContent = txt;
    if (compass.dataset.heading !== CARDS[ci]) compass.dataset.heading = CARDS[ci]; const dg = String(Math.round(hdg) % 360); if (compass.dataset.deg !== dg) compass.dataset.deg = dg;   // JAP-107: dirty-checked
  }

  // ---- immediate needs: only what matters right now, and it fades away when nothing does
  let needKey = '', needAt = 0, alert = null;
  bus.on('notify', (n) => { if (n && n.text) alert = { text: (n.from ? n.from + ': ' : '') + n.text, until: performance.now() + 9000 }; });
  function upcoming(s, m) {
    const list = [];
    for (const e of s.events || []) if (e.state === 'pending' || e.state === 'active') list.push({ at: Math.round((e.hour ?? 12) * 60), what: e.t, active: e.state === 'active' });
    const picked = s.attend?.day === s.day ? s.attend.list || [] : null;
    for (const x of sittings) { if (!(picked ? picked.some((a) => a.room === x.room && a.h === x.h) : x.on)) continue; list.push({ at: Math.round(x.h * 60), what: x.t }); }
    let best = null;
    for (const t of list) { const d = t.at - m; if ((t.active || (d >= -10 && d <= 60)) && (!best || t.at < best.at)) best = { ...t, d }; }
    return best;
  }
  function updateNeeds() {
    const s = G.career?.s; if (!s) return;
    const m = ((Math.floor(G.clock.minute) % 1440) + 1440) % 1440;
    const rows = [];
    const o = G.director?.obj;
    if (o && o.d > 4) rows.push(['wp', (G.waypoint ? '\u25c6 ' : '\u25c7 ') + (o.label || 'Your waypoint') + ' \u00b7 ' + (o.d > 1000 ? (o.d / 1000).toFixed(1) + ' km' : Math.round(o.d) + ' m')]);
    const u = upcoming(s, m);
    if (u) rows.push(['ap', u.active || u.d <= 0 ? 'Now \u00b7 ' + u.what : 'In ' + (u.d >= 60 ? '1 h' : u.d + ' min') + ' \u00b7 ' + fmtTime(u.at) + ' \u00b7 ' + u.what]);
    if (alert && performance.now() < alert.until) rows.push(['alert', alert.text]); else alert = null;
    const key = JSON.stringify(rows);
    if (key !== needKey) {
      needKey = key; clear(needs);
      for (const [k, t] of rows) needs.append(el('div', { class: 'pk-need' + (k === 'alert' ? ' pk-alert' : '') }, t));
    }
    needs.classList.toggle('on', rows.length > 0 && immersive);
  }
  const hh = watch.querySelector('.pk-hh'), mh = watch.querySelector('.pk-mh'), dayWin = watch.querySelector('.pk-daywin');
  const mhh = pill.querySelector('.pk-mhh'), mmh = pill.querySelector('.pk-mmh');

  // ---- preferences
  let prefImm = G.store?.get('immersiveHud', false) === true, watchOpen = G.store?.get('pocketWatchOpen', false) === true;
  let immersive = false, fp = false, fpOff = false;   // fp: in first person; fpOff: I turned immersive off during this first-person visit

  // ---- layout: measured only when something changes size, never per frame
  const hudTr = document.getElementById('hud-tr'), mini = document.getElementById('minimap');
  let lay = 0;
  function layout() {
    lay = 0;
    const H = innerHeight, m = mini?.getBoundingClientRect(), tr = hudTr?.getBoundingClientRect();
    // the dock sits just above the compass map when the map is bottom right; otherwise low in its own corner
    const overMap = m && m.height && m.top > H / 2 && m.right > innerWidth - 60;
    const dockB = overMap ? Math.round(H - m.top + 10) : document.body.classList.contains('touch') ? 190 : 14;
    dock.style.bottom = dockB + 'px';
    if (!watchOpen) return;
    const wb = dockB + 46, natural = watch.offsetHeight || 340;
    const top = tr && tr.height ? tr.bottom + 8 : 8;
    let scale = Math.min(1, (H - wb - top) / natural), right = '', bottom = wb;
    // too short under the stats panel: stand the watch to the left of that column instead
    if (scale < 0.78) { const side = Math.round((overMap ? m.width : 0) + 30); right = side + 'px'; bottom = 54; scale = Math.min(1, (H - 54 - 58) / natural); }
    watch.style.right = right; watch.style.bottom = bottom + 'px'; watch.style.transform = scale < 0.999 ? `scale(${Math.max(0.55, scale).toFixed(3)})` : '';
  }
  const relayout = () => { if (!lay) lay = requestAnimationFrame(layout); };
  addEventListener('resize', relayout);
  if (window.ResizeObserver) { const ro = new ResizeObserver(relayout); for (const n of [hudTr, mini, watch, hud]) if (n) ro.observe(n); }

  function setWatch(on, keep = true) {
    watchOpen = !!on; watch.classList.toggle('hide', !watchOpen); pill.classList.toggle('on', watchOpen); pill.setAttribute('aria-pressed', String(watchOpen));
    if (keep) G.store?.set('pocketWatchOpen', watchOpen);
    relayout(); if (note) placeNotes();
  }
  function applyImmersive() {
    const want = prefImm;   // first person no longer hides the HUD by itself: only the standing preference (I) does
    if (want === immersive && document.body.classList.contains('pk-immersive') === want) return;
    immersive = want; document.body.classList.toggle('pk-immersive', immersive); immBtn.classList.toggle('on', immersive); immBtn.setAttribute('aria-pressed', String(immersive));
    relayout();
  }
  // I: in first person it turns the immersive view off or on for this visit; otherwise it sets the standing preference
  function setImmersive(on, keep = true) {
    prefImm = !!on; if (keep) G.store?.set('immersiveHud', prefImm);
    applyImmersive();
    if (keep) G.ui?.toast?.(immersive ? 'Immersive view. Press ; for the full HUD.' : 'Full HUD restored.', '', 2600);
  }
  // entering first person switches immersive mode on by itself; leaving it gives back the standing choice
  function watchView() {
    const now = G.camRig?.mode === 'first';
    if (document.body.classList.contains('pk-fp') !== now) document.body.classList.toggle('pk-fp', now);   // JAP-107
    if (now !== fp) { fp = now; fpOff = false; applyImmersive(); }
  }

  // ---- the clock: dirty-checked
  let lastMin = -1, lastDay = -1, lastS = null, dirty = true, lastTime = '', lastWhen = '', lastWhat = '';
  let sittings = [], sitKey = '', weekMod = null;
  function loadSittings(s) {
    const key = [s.day, s.office, s.bill?.title, s.bill?.stage, s.bill?.voteHour].join('|');
    if (key === sitKey) return;
    sitKey = key; sittings = []; stats.sittingLoads++;
    (weekMod ||= import('../game/week.js')).then((m) => m.dayAhead(G)).then((list) => { if (key === sitKey) { sittings = list || []; dirty = true; } }).catch(() => { });
  }
  function refresh(s, min) {
    stats.refreshes++;
    const m = ((min % 1440) + 1440) % 1440, day = G.clock.day;
    const time = fmtTime(m);
    if (time !== lastTime) {
      lastTime = time; stats.handWrites++; stats.timeWrites++;
      const ha = (m % 720) / 2, ma = (m % 60) * 6;
      hh.setAttribute('transform', `rotate(${ha} 120 148)`); mh.setAttribute('transform', `rotate(${ma} 120 148)`);
      mhh.setAttribute('transform', `rotate(${ha} 15 15)`); mmh.setAttribute('transform', `rotate(${ma} 15 15)`);
      timeEl.textContent = time; pillText.textContent = time;
    }
    if (day !== lastDay || s !== lastS) {
      stats.dayWrites++;
      const d = dateOf(day, G.seed?.clock?.year0 || 1812);
      dateEl.textContent = `Day ${day} · ${d.weekday}, ${d.dom} ${d.month} · ${d.season[0].toUpperCase() + d.season.slice(1)}`;
      dayWin.textContent = `DAY ${day}`;
    }
    loadSittings(s);
    const n = nextObligation(s, m, sittings);
    if (n.when !== lastWhen || n.what !== lastWhat) { lastWhen = n.when; lastWhat = n.what; stats.nextWrites++; whenEl.textContent = n.when; whatEl.textContent = n.what; watch.title = n.what; }
  }
  let frameT = 0, lastFrame = performance.now();
  function frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
    try {
      watchView(); padTick(dt);
      const show = immersive && G.running && !document.body.classList.contains('cine');
      if (compass.classList.contains('on') !== !!show) compass.classList.toggle('on', !!show);   // JAP-107
      if (show) drawCompass();
      frameT -= dt; if (frameT <= 0) { frameT = 0.25; updateNeeds(); }
      else if (!immersive && needs.classList.contains('on')) needs.classList.remove('on');
    } catch (e) { if (!frame._err) { frame._err = true; console.warn('pocket frame', e); } }
  }
  function tick() {
    frame();
    const s = G.career?.s; if (!s || !G.clock) return;
    stats.ticks++;
    const min = Math.floor(G.clock.minute);
    if (!dirty && min === lastMin && G.clock.day === lastDay && s === lastS) return;
    dirty = false;
    try { refresh(s, min); } catch (e) { console.warn('pocket', e); }
    if (s !== lastS && note) fillNotes();
    if (note) { try { fillDay(); } catch (e) { console.warn('pocket day', e); } }
    lastMin = min; lastDay = G.clock.day; lastS = s;
  }
  (G.tickers ||= []).push(tick);
  const touch = () => { dirty = true; };
  bus.on('goal', touch); bus.on('newday', touch); bus.on('ui', touch);

  // ---------------------------------------------------------------- the pocket notebook
  let note = null, listEl = null, padEl = null, statusEl = null, saveT = 0, armed = null, dayEl = null, dayKey = '';
  // the day on the first page of the notepad: date, season, weather, Congress, the numbers, today's tasks and sittings
  function fillDay() {
    if (!dayEl) return;
    const s = G.career?.s; if (!s) return;
    const d = dateOf(G.clock.day, G.seed?.clock?.year0 || 1812);
    const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
    const wx = (G.sky?.label || 'Clear') + (G.seed?.wx?.t != null ? ' \u00b7 ' + G.seed.wx.t + '\u00b0' : '');
    let cong = ''; try { cong = G.congressName?.() || ''; } catch (e) { }
    let stats = [];
    try { const c = G.career.house.count(); stats = [['Approval', Math.round(s.approval) + '%'], ['Standing', Math.round(s.standing)], ['The country', (s.mood > 0 ? '+' : '') + Number(s.mood || 0).toFixed(1)], s.whip?.result ? ['The vote', s.whip.result.aye + '\u2013' + s.whip.result.no] : ['Whip', c.aye + ' / ' + c.need], ['Purse', '\u0192' + Math.round(s.cash || 0).toLocaleString('en-US')]]; } catch (e) { }
    let bill = ''; try { const b = s.bill; if (b) bill = b.title + (G.billStage ? ' \u2014 ' + G.billStage(s, b) : ''); } catch (e) { }
    const tasks = (s.goals || []).map((g) => ({ t: g.t, done: g.done, failed: g.failed }));
    const evs = (s.events || []).filter((e) => e.state === 'pending' || e.state === 'active').map((e) => ({ t: fmtTime(Math.round((e.hour ?? 12) * 60)) + ' \u00b7 ' + e.t, done: false }));
    const sits = (sittings || []).filter((x) => x.on).map((x) => ({ t: fmtTime(Math.round(x.h * 60)) + ' \u00b7 ' + x.t }));
    let acadKey = ''; try { acadKey = G._academyStayKey ? G._academyStayKey() : String(G.career.s.academyStayMode ?? ''); } catch (e) { }   // JAP-111
    const key = JSON.stringify([G.clock.day, wx, cong, stats, bill, tasks, evs, sits, acadKey, Math.floor((G.clock.minute || 0) / 15) * (acadKey.startsWith('1') ? 1 : 0)]);
    if (key === dayKey) return; dayKey = key;
    clear(dayEl);
    const row = (k, ...v) => dayEl.append(el('dt', null, k), el('dd', null, ...v));
    row('Date', 'Day ' + G.clock.day + ' \u00b7 ' + d.weekday + ', ' + d.dom + ' ' + d.month + (d.holiday ? ' \u00b7 ' + d.holiday.name : ''));
    row('Season', cap(d.season)); row('Weather', wx); if (cong) row('Congress', cong);
    if (stats.length) row('Standing', stats.map(([k, v]) => k + ' ' + v).join(' \u00b7 '));
    if (bill) row('Your bill', bill);
    const all = [...tasks, ...evs];
    row('Tasks', ...(all.length ? all.map((x) => el('div', { class: x.done ? 'pk-done' : x.failed ? 'pk-fail' : null }, (x.done ? '\u2611 ' : '\u2610 ') + x.t)) : [el('span', { class: 'pk-empty' }, 'Nothing set.')]));
    if (sits.length) row('Sittings', ...sits.map((x) => el('div', null, x.t)));
    // JAP-111: Follow Academy Schedule toggle and, while on, the whole Academy day
    import('../game/academy_stay.js').then((m) => { G._academyStayKey = () => m.pocketKey(G); if (dayEl && !dayEl.querySelector('.pk-academy-toggle')) m.fillPocketDay(G, dayEl, el); }).catch(() => { });
  }
  const data = () => {
    const s = G.career.s;
    if (!s.pocketNotes || typeof s.pocketNotes !== 'object') s.pocketNotes = { v: 1, pad: '', entries: [] };
    if (typeof s.pocketNotes.pad !== 'string') s.pocketNotes.pad = '';
    if (!Array.isArray(s.pocketNotes.entries)) s.pocketNotes.entries = [];
    return s.pocketNotes;
  };
  const status = (t) => { if (statusEl && statusEl.textContent !== t) statusEl.textContent = t; };
  function flush() {
    if (!saveT) return;
    clearTimeout(saveT); saveT = 0;
    Promise.resolve(G.saver?.save('event')).then((ok) => status(ok === false ? 'Kept; it will be written with the next save.' : 'Saved with your career.')).catch(() => status('Kept; it will be written with the next save.'));
  }
  // the words go into the career at once; the write to storage waits for a pause in the typing
  function changed() { status('Writing…'); clearTimeout(saveT); saveT = setTimeout(flush, 900); }
  const stamp = (e) => `Day ${e.day} · ${fmtTime(e.min)}`;
  // a two-press guard on anything that throws words away
  function sure(btn, again, fn) {
    if (armed?.btn === btn) { clearTimeout(armed.t); armed = null; btn.textContent = btn.dataset.label; fn(); return; }
    if (armed) { clearTimeout(armed.t); armed.btn.textContent = armed.btn.dataset.label; }
    btn.dataset.label = btn.textContent; btn.textContent = again;
    armed = { btn, t: setTimeout(() => { btn.textContent = btn.dataset.label; armed = null; }, 3000) };
  }
  function entryNode(e) {
    const ta = el('textarea', { rows: '1', maxlength: String(ENTRY_LEN), 'aria-label': 'Entry, ' + stamp(e), placeholder: 'Note it down…' }); ta.value = e.t;
    const grow = () => { ta.style.height = '22px'; ta.style.height = Math.max(22, ta.scrollHeight) + 'px'; };
    ta.addEventListener('input', () => { e.t = ta.value; grow(); changed(); });
    const del = el('button', { type: 'button', title: 'Remove this entry' }, '×');
    const node = el('div', { class: 'pk-entry' }, el('div', { class: 'pk-stamp' }, el('span', null, stamp(e)), del), ta);
    del.onclick = () => sure(del, 'Remove?', () => { const L = data().entries, i = L.indexOf(e); if (i >= 0) L.splice(i, 1); node.remove(); if (!L.length) emptyList(); changed(); });
    node._grow = grow; return node;
  }
  function emptyList() { clear(listEl); listEl.append(el('div', { class: 'pk-empty' }, 'No dated entries yet.')); }
  function fillNotes() {
    const n = readNotes(G.career.s);
    padEl.value = n.pad;
    clear(listEl);
    if (!n.entries.length) return emptyList();
    for (const e of n.entries) listEl.append(entryNode(e));
    for (const c of listEl.children) c._grow();
  }
  function newEntry() {
    const L = data().entries;
    if (L.length && !L[0].t.trim()) { listEl.querySelector('textarea')?.focus(); return; }
    if (L.length >= ENTRY_MAX) { status(`The notebook holds ${ENTRY_MAX} dated entries. Remove one first.`); return; }
    const m = ((Math.floor(G.clock.minute) % 1440) + 1440) % 1440, e = { day: G.clock.day, min: m, t: '' };
    L.unshift(e);
    listEl.querySelector('.pk-empty')?.remove();
    const node = entryNode(e); listEl.prepend(node); node._grow(); listEl.scrollTop = 0; node.querySelector('textarea').focus(); changed();
  }
  const asText = () => { const n = readNotes(G.career.s); return [...n.entries.filter((e) => e.t.trim()).map((e) => `${stamp(e)}\n${e.t.trim()}`), n.pad.trim()].filter(Boolean).join('\n\n'); };
  async function copy() {
    const t = asText(); if (!t) return status('Nothing to copy yet.');
    try { await navigator.clipboard.writeText(t); status('Copied.'); } catch (e) {
      const a = el('textarea', { style: { position: 'fixed', opacity: '0' } }); a.value = t; note?.append(a); a.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* */ }
      a.remove(); status(ok ? 'Copied.' : 'The browser would not copy. Select the words and copy them by hand.');
    }
  }
  function placeNotes() {
    if (!note) return;
    if (innerWidth <= 760) { note.style.right = ''; return; }
    requestAnimationFrame(() => {
      if (!note) return;
      const r = watchOpen ? watch.getBoundingClientRect() : null;
      const right = r && r.width ? innerWidth - r.left + 16 : 24;
      note.style.right = Math.round(Math.min(right, Math.max(10, innerWidth - note.offsetWidth - 10))) + 'px';
    });
  }
  function canOpen() { return G.running && G.career && !G.ui.layers.has('sheet') && !G.ui.layers.has('menu') && !G.ui.layers.has('phone') && !document.getElementById('dress'); }
  function openNotes() {
    if (note || !canOpen()) return false;
    listEl = el('div', { class: 'pk-list' });
    padEl = el('textarea', { class: 'pk-pad', maxlength: String(PAD_LEN), 'aria-label': 'Scratchpad', placeholder: 'Scratchpad: names, counts, promises, things to raise…' });
    padEl.addEventListener('input', () => { data().pad = padEl.value; changed(); });
    statusEl = el('div', { class: 'pk-status', role: 'status' }, 'Saved with your career.');
    const wipe = el('button', { type: 'button' }, 'Clear');
    wipe.onclick = () => sure(wipe, 'Clear all?', () => { const n = data(); n.pad = ''; n.entries.length = 0; fillNotes(); changed(); });
    note = el('div', { id: 'pocket-note', role: 'dialog', 'aria-label': 'Pocket notepad' },
      el('div', { class: 'pk-leaf' },
        el('h3', null, 'Pocket Notepad', el('small', null, G.seed?.you?.name || '')),
        el('div', { class: 'pk-h' }, 'Today'), (dayEl = el('dl', { class: 'pk-day' })),
        el('div', { class: 'pk-h' }, 'Dated entries'), listEl,
        el('div', { class: 'pk-h' }, 'Scratchpad'), padEl,
        el('div', { class: 'pk-acts' },
          el('button', { type: 'button', class: 'pk-main', onclick: newEntry }, 'New dated entry'),
          el('button', { type: 'button', onclick: copy }, 'Copy'), wipe,
          el('button', { type: 'button', class: 'pk-last', onclick: () => closeNotes() }, 'Close (Esc)')),
        statusEl));
    app.append(note); G._noting = true; app.classList.add('pk-noting'); noteBtn.classList.add('on');
    // while it is out you stand still and the mouse is free to write and click on its pages (main.js reads G._noting)
    dayKey = ''; fillDay(); fillNotes(); placeNotes(); padEl.focus({ preventScroll: true });
    return true;
  }
  function closeNotes() {
    if (!note) return;
    flush();
    if (armed) { clearTimeout(armed.t); armed = null; }
    note.remove(); note = listEl = padEl = statusEl = dayEl = null;
    G._noting = false; app.classList.remove('pk-noting'); noteBtn.classList.remove('on');

  }

  // ---- keys. While the notepad is out, typing goes into its pages; Esc (or ]) puts it away. Keys that are not
  // typed into the notepad still reach the game, so you can keep walking and looking with the notepad pulled out.
  addEventListener('keydown', (e) => {
    const a = document.activeElement, typingHere = !!(note && a && note.contains(a) && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable));
    if (note) {
      const covered = G.ui.layers.has('sheet') || G.ui.layers.has('menu');
      if (covered && !(e.target instanceof Node && note.contains(e.target))) return;
      if (e.code === 'Escape' || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeNotes(); return; }
      if (e.code === POCKET_KEYS.notes && !typingHere) { e.preventDefault(); e.stopImmediatePropagation(); closeNotes(); return; }
      if (typingHere) { e.stopPropagation(); return; }   // letters typed on the page never walk you anywhere
    }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !G.running) return;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    // I only changes the HUD behind whatever is open, so it still answers while a sheet, the pause menu or the phone is up
    if (e.code === POCKET_KEYS.immersive) { e.preventDefault(); setImmersive(!immersive); return; }
    if (G.ui.layers.has('sheet') || G.ui.layers.has('menu') || G.ui.layers.has('phone')) return;
    if (e.code === POCKET_KEYS.watch) { e.preventDefault(); setWatch(!watchOpen); }
    else if (e.code === POCKET_KEYS.notes) { e.preventDefault(); openNotes(); }
  }, true);
  addEventListener('pagehide', flush);

  // ---- the Xbox controller: click the left stick for the pocket watch, the right stick for the notepad.
  // Neither stick click is used by anything else in the game. Hold the left stick to turn immersive view on or off.
  let padPrev = [false, false], holdT = 0, held = false;
  function padTick(dt) {
    const g = G.input?.gpad; if (!g || !G.running) { padPrev = [false, false]; holdT = 0; held = false; return; }
    const L = !!(g.buttons[10]?.pressed), R = !!(g.buttons[11]?.pressed);
    const blocked = G.ui.layers.has('sheet') || G.ui.layers.has('menu') || G.ui.layers.has('phone');
    if (L && padPrev[0]) { holdT += dt; if (holdT > 0.7 && !held) { held = true; setImmersive(!immersive); } }
    if (!L && padPrev[0]) { if (!held && !blocked) setWatch(!watchOpen); holdT = 0; held = false; }
    if (R && !padPrev[1] && !blocked) { if (note) closeNotes(); else openNotes(); }
    padPrev = [L, R];
  }
  watchView(); applyImmersive(); setWatch(watchOpen, false); tick();
  return (G.pocket = { openNotes, closeNotes, setWatch, setImmersive, stats, tick, landmarks, get firstPerson() { return fp; }, get immersive() { return immersive; }, get watchOpen() { return watchOpen; }, get notesOpen() { return !!note; } });
}
