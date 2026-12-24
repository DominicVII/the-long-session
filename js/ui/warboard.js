// The Situation Room tactical board: a live, watchable war and military games table. A theater map drawn in relief
// (sea and coastline, terrain ridges, the river, ports, rail and supply corridors, the frontier and today's front line)
// with moving counters for infantry, armour, artillery, naval squadrons and air wings. Engagements play out in real
// time: movement, bombardments, blockades, counterattacks, with casualty, morale and supply readouts and dispatches.
import { el } from '../util.js';
import { nameOf, geoOf } from '../game/geopolitics.js';
import { wgOf, boardList, forcesOf, tacticalDay, newTheater, TYPES, TYPE_NAME, SECTORS, occupation, warScoreOf, EXERCISES, defenceSpend } from '../game/wargames.js';

const COL = ['#2f5fa8', '#b23a2e'];
const MW = 1000, MH = 640;
// deterministic noise for the relief
function hash(x, y, s = 0) { let h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function noise(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const coastX = (y, side) => side === 0 ? 78 + Math.sin(y * 0.011) * 26 + Math.sin(y * 0.037 + 1) * 12 : MW - 78 - Math.sin(y * 0.013 + 2) * 26 - Math.sin(y * 0.031) * 12;
const frontierX = (y) => MW / 2 + Math.sin(y * 0.009 + 0.5) * 34 + Math.sin(y * 0.023) * 14;
const secY = (k) => 60 + k * ((MH - 120) / 6);
const riverY = (x) => secY(2) + Math.sin(x * 0.012) * 22 + Math.sin(x * 0.03) * 8;
// screen x of the front in a sector: front -1..1 mapped around the frontier
const frontX = (k, f) => frontierX(secY(k)) + f * 250;

function buildRelief(T) {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const x = c.getContext('2d');
  const img = x.createImageData(MW, MH), D = img.data, seed = T.key.length * 7 + T.a.length;
  for (let y = 0; y < MH; y++) for (let px = 0; px < MW; px++) {
    const i = (y * MW + px) * 4, cl = coastX(y, 0), cr = coastX(y, 1);
    if (px < cl || px > cr) { const d = px < cl ? cl - px : px - cr, deep = Math.min(1, d / 70); D[i] = 34 - deep * 16; D[i + 1] = 78 - deep * 30; D[i + 2] = 112 - deep * 34; D[i + 3] = 255; continue; }
    const h = noise(px / 70, y / 70, seed) * 0.6 + noise(px / 28, y / 28, seed + 3) * 0.3 + noise(px / 11, y / 11, seed + 9) * 0.1;
    const hx = noise((px + 2) / 70, y / 70, seed) - noise((px - 2) / 70, y / 70, seed), hy = noise(px / 70, (y + 2) / 70, seed) - noise(px / 70, (y - 2) / 70, seed);
    const shade = 1 + (hx * -1.6 + hy * -1.6);
    let r, g, b; if (h < 0.42) { r = 150; g = 166; b = 108; } else if (h < 0.55) { r = 172; g = 170; b = 112; } else if (h < 0.66) { r = 166; g = 142; b = 98; } else { r = 150; g = 130; b = 108; }
    // ridges and hills marked by the theater's sectors
    D[i] = Math.min(255, r * shade); D[i + 1] = Math.min(255, g * shade); D[i + 2] = Math.min(255, b * shade); D[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
function symbol(x, t, cx, cy, col, str, sel) {
  const w = 30, h = 20;
  x.save(); x.translate(cx, cy);
  if (t === 'nav') { x.fillStyle = '#d9dde3'; x.strokeStyle = col; x.lineWidth = 2.2; x.beginPath(); x.moveTo(-16, -5); x.lineTo(13, -5); x.lineTo(18, 0); x.lineTo(13, 5); x.lineTo(-16, 5); x.closePath(); x.fill(); x.stroke(); x.fillStyle = col; x.fillRect(-4, -10, 8, 5); }
  else if (t === 'air') { x.fillStyle = col; x.beginPath(); x.moveTo(0, -11); x.lineTo(4, -2); x.lineTo(16, 3); x.lineTo(16, 6); x.lineTo(3, 4); x.lineTo(2, 9); x.lineTo(6, 12); x.lineTo(-6, 12); x.lineTo(-2, 9); x.lineTo(-3, 4); x.lineTo(-16, 6); x.lineTo(-16, 3); x.lineTo(-4, -2); x.closePath(); x.fill(); x.strokeStyle = '#f4efe2'; x.lineWidth = 1; x.stroke(); }
  else {
    x.fillStyle = col; x.fillRect(-w / 2, -h / 2, w, h); x.strokeStyle = sel ? '#ffe08a' : '#f4efe2'; x.lineWidth = sel ? 2.5 : 1.4; x.strokeRect(-w / 2, -h / 2, w, h);
    x.strokeStyle = '#f4efe2'; x.lineWidth = 1.6; x.beginPath();
    if (t === 'inf') { x.moveTo(-w / 2, -h / 2); x.lineTo(w / 2, h / 2); x.moveTo(w / 2, -h / 2); x.lineTo(-w / 2, h / 2); }
    else if (t === 'arm') { x.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2); }
    else if (t === 'art') { x.fillStyle = '#f4efe2'; x.arc(0, 0, 3.6, 0, Math.PI * 2); x.fill(); }
    x.stroke();
    // strength bar
    x.fillStyle = '#1b1b1b'; x.fillRect(-w / 2, h / 2 + 2, w, 3); x.fillStyle = str > 60 ? '#7cc36a' : str > 30 ? '#e0b64a' : '#d8503c'; x.fillRect(-w / 2, h / 2 + 2, w * str / 100, 3);
  }
  x.restore();
}

export function openWarBoard(G) {
  if (document.getElementById('warboard')) return;
  const s = G.career.s; wgOf(G);
  let list = boardList(G), cur = 0;
  const root = el('div', { id: 'warboard', style: { position: 'fixed', inset: '0', zIndex: '90', background: 'rgba(8,10,14,0.94)', color: '#e8e2d2', font: '14px Georgia, serif', display: 'flex', flexDirection: 'column' } });
  const head = el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 14px', borderBottom: '1px solid #3a3f4a', flexWrap: 'wrap' } });
  const title = el('div', { style: { fontSize: '18px', letterSpacing: '1px', marginRight: 'auto' } }, 'The Situation Room \u00b7 Tactical War & Military Games Board');
  const tabs = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
  const body = el('div', { style: { flex: '1', display: 'flex', minHeight: '0' } });
  const cv = el('canvas', { width: String(MW), height: String(MH), style: { flex: '1', minWidth: '0', height: '100%', objectFit: 'contain', background: '#101820' } });
  const side = el('div', { style: { width: '330px', overflow: 'auto', padding: '10px 12px', borderLeft: '1px solid #3a3f4a', background: '#12161d' } });
  const foot = el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '6px 14px', borderTop: '1px solid #3a3f4a', fontSize: '13px', flexWrap: 'wrap' } });
  body.append(cv, side); root.append(head, body, foot); document.body.append(root);
  try { document.exitPointerLock?.(); } catch (e) { }
  const ctx = cv.getContext('2d');
  let relief = null, reliefKey = '', playing = true, speed = 1, phase = 0, raf = 0, last = performance.now(), anim = new Map(), dispatches = [], dayTick = 0;
  const btn = (t, fn) => el('button', { class: 'btn small', style: { cursor: 'pointer' }, onclick: fn }, t);
  const close = () => { cancelAnimationFrame(raf); root.remove(); window.removeEventListener('keydown', onKey, true); G._noMenuOnUnlock = false; };
  const onKey = (e) => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  window.addEventListener('keydown', onKey, true); G._noMenuOnUnlock = true;

  // the exercise being watched for games/staff entries: a live copy that keeps playing tactical days
  let live = null;
  const entry = () => list[cur];
  function theater() {
    const e = entry(); if (!e) return null;
    if (e.kind === 'war') return e.T;
    if (e.kind === 'games') { if (!live || live.key !== 'games') { const R = e.res; live = newTheater(G, R.final[0], R.final[1], R.d, { kind: 'games', ex: R.ex, transient: true }); if (R.front) live.front = [...R.front]; if (R.board?.units) live.units = R.board.units.map((u) => ({ ...u })); live.key = 'games'; } return live; }
    if (!live || live.key !== 'staff') { live = e.T; live.key = 'staff'; } return live;
  }
  function drawTabs() { tabs.replaceChildren(); list.forEach((e, i) => tabs.append(el('button', { class: 'btn small' + (i === cur ? '' : ' ghost'), onclick: () => { cur = i; live = null; anim.clear(); dispatches = []; relief = null; drawTabs(); drawSide(); } }, (e.kind === 'war' ? '\u2694 ' : '\u2691 ') + e.label))); }
  head.append(title, tabs, btn('Close the board', close));
  const playBtn = btn('Pause', () => { playing = !playing; playBtn.textContent = playing ? 'Pause' : 'Play'; });
  const spd = btn('Speed \u00d71', () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; spd.textContent = 'Speed \u00d7' + speed; });
  const nextDay = btn('Run the next tactical day', () => { stepDay(); });
  foot.append(playBtn, spd, nextDay, el('span', { style: { opacity: '0.75' } }, 'Anyone may watch. Counters: \u2715 infantry \u00b7 \u25ad oval armor \u00b7 \u25cf artillery \u00b7 hull naval squadron \u00b7 aircraft air wing. Blue is the western side, red the eastern.'));

  function stepDay() {
    const e = entry(), T = theater(); if (!T) return;
    dayTick++;
    if (e.kind === 'war') { /* a real war advances with the world clock; the board replays today's operations */ }
    else tacticalDay(G, T, s.day, { salt: 'watch' + dayTick });
    for (const l of T.log.slice(-2)) dispatches.unshift(l); dispatches = dispatches.slice(0, 14);
    drawSide();
  }
  const fmt = (n) => Math.round(n).toLocaleString();
  function drawSide() {
    const e = entry(), T = theater(); side.replaceChildren(); if (!T) { side.append(el('p', null, 'Nothing is on the board.')); return; }
    const g = geoOf(G), nm = [nameOf(G, T.a), nameOf(G, T.b)];
    const H = (t) => el('div', { style: { fontSize: '11px', letterSpacing: '2px', textTransform: 'uppercase', color: '#b8a67a', margin: '10px 0 4px' } }, t);
    side.append(el('div', { style: { fontSize: '17px' } }, e.kind === 'war' ? 'War: ' + nm[0] + ' against ' + nm[1] : e.kind === 'games' ? 'International Military Games \u00b7 ' + e.res.t : e.label));
    side.append(el('div', { style: { fontSize: '12.5px', opacity: '0.8' } }, e.kind === 'war' ? 'Day ' + T.days + ' of fighting, since day ' + T.since + '. Watched on day ' + s.day + '.' : 'Blank rounds: judged on training, doctrine and readiness.'));
    if (e.kind === 'war') {
      const oc = occupation(T), ws = warScoreOf(T);
      side.append(H('War score and diplomacy'));
      const bar = el('div', { style: { display: 'flex', height: '12px', border: '1px solid #555' } }, el('div', { style: { width: (50 + ws / 2) + '%', background: COL[0] } }), el('div', { style: { flex: '1', background: COL[1] } }));
      side.append(bar, el('div', { style: { fontSize: '12.5px' } }, 'War score ' + (ws > 0 ? '+' : '') + ws + ' (' + (ws === 0 ? 'even' : (ws > 0 ? nm[0] : nm[1]) + ' ahead') + '). Ground held beyond the frontier: ' + nm[0] + ' ' + oc.a + '%, ' + nm[1] + ' ' + oc.b + '%.'));
      if (T.offer) side.append(el('div', { style: { fontSize: '12.5px', color: '#e6cf8a' } }, 'Truce offer on the table from ' + nameOf(G, T.offer.by) + ' (day ' + T.offer.day + '): ' + T.offer.terms + '.'));
    }
    if (e.kind === 'games') {
      side.append(H('Judges\u2019 table, year ' + e.res.year));
      const tb = el('table', { style: { width: '100%', fontSize: '12.5px', borderCollapse: 'collapse' } });
      tb.append(el('tr', null, ...['Nation', 'Train.', 'Doctr.', 'Ready', 'Score'].map((t) => el('th', { style: { textAlign: 'left', borderBottom: '1px solid #444' } }, t))));
      for (const r of e.res.table) tb.append(el('tr', { style: r.k === e.res.winner ? { color: '#f0d58a', fontWeight: 'bold' } : null }, ...[nameOf(G, r.k), r.training, r.doctrine, r.readiness, r.score].map((t) => el('td', null, String(t)))));
      side.append(tb, el('div', { style: { fontSize: '12.5px' } }, 'Honours: ' + nameOf(G, e.res.winner) + '. Prestige and deterrence follow the result.'));
    }
    const Gm = wgOf(G).games; if (Gm.next) side.append(el('div', { style: { fontSize: '12px', opacity: '0.8', marginTop: '4px' } }, 'Next games: ' + Gm.next.t + ', day ' + Gm.next.d + ' (' + Gm.next.field.map((k) => nameOf(G, k)).join(', ') + ').'));
    side.append(H('Forces, funding and industry'));
    for (const k of [T.a, T.b]) {
      const F = forcesOf(G, k), i = k === T.a ? 0 : 1, S = T.side[i];
      const box = el('div', { style: { borderLeft: '4px solid ' + COL[i], padding: '2px 8px', margin: '6px 0', fontSize: '12.5px' } });
      box.append(el('div', { style: { fontWeight: 'bold' } }, nm[i] + (k === 'us' ? ' (the daily appropriation for the army: ' + fmt(defenceSpend(G, k)) + ')' : ' (defence spending ' + fmt(F.spend) + ')')));
      box.append(el('div', null, TYPES.map((t) => F.n[t] + ' ' + ({ inf: 'inf. div.', arm: 'arm. bde.', art: 'art. bty.', nav: 'naval sqn.', air: 'air wing' + (F.n[t] === 1 ? '' : 's') }[t])).join(' \u00b7 ') + ' \u00b7 reserve ' + S.reserve));
      box.append(el('div', null, 'Men under arms ~' + fmt(F.men) + '. Industry backing \u00d7' + F.industry.toFixed(2) + ', treasury capacity ' + Math.round(F.treasury * 100) + '%.'));
      box.append(el('div', null, 'Training ' + F.training + ', doctrine ' + F.doctrine + ' (' + F.school + '), readiness ' + F.readiness + (g.n[k]?.prestige ? ', games prestige ' + g.n[k].prestige : '') + '.'));
      box.append(el('div', null, 'Supply ' + Math.round(S.supply) + ' \u00b7 morale ' + Math.round(S.morale) + (e.kind === 'war' ? ' \u00b7 exhaustion ' + Math.round(S.exh) + ' \u00b7 casualties ' + fmt(T.cas[i]) : '') + (S.blockade ? ' \u00b7 under blockade' : '')));
      side.append(box);
    }
    side.append(H('Dispatches'));
    const logs = [...dispatches, ...T.log.slice().reverse()].slice(0, 16);
    for (const l of logs) side.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0', borderBottom: '1px dotted #333' } }, 'Day ' + l.d + ': ' + l.t));
    const done = wgOf(G).done; if (done.length) { side.append(H('Wars ended')); for (const d of done.slice(0, 4)) side.append(el('div', { style: { fontSize: '12px' } }, 'Day ' + d.end.day + ': ' + nameOf(G, d.a) + ' and ' + nameOf(G, d.b) + ', ' + d.end.why + '.')); }
  }

  // ------------------------------------------------------------ positions
  function targets(T) {
    const P = new Map(), count = {};
    for (const u of T.units) {
      const key = u.side + ':' + u.t + ':' + u.sec, idx = count[key] = (count[key] ?? -1) + 1;
      const y0 = secY(u.sec), f = T.front[u.sec], fx = frontX(u.sec, f);
      let x, y = y0 + ((idx % 3) - 1) * 20 + (TYPES.indexOf(u.t) - 2) * 3;
      const back = u.side === 0 ? -1 : 1;
      if (u.t === 'nav') { x = u.side === 0 ? coastX(y0, 0) - 36 - idx * 6 : coastX(y0, 1) + 36 + idx * 6; y = y0 + (u.sec === 0 ? 30 : -30) + idx * 18; if (T.side[1 - u.side].blockade) x += (u.side === 0 ? 1 : -1) * 0; }
      else if (u.t === 'air') { x = fx + back * (150 + idx * 10); y = y0 - 26 + idx * 14; }
      else { const d = u.t === 'art' ? 78 : u.t === 'arm' ? 40 : 26; x = fx + back * (d + Math.floor(idx / 3) * 26); x += ((idx % 3) - 1) * 4; }
      P.set(u.id, { x, y, u });
    }
    return P;
  }
  function draw(now) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing) { phase += dt * speed * 0.12; if (phase >= 1) { phase = 0; stepDay(); } }
    const T = theater(); if (!T) return;
    if (!relief || reliefKey !== T.key + T.a) { relief = buildRelief(T); reliefKey = T.key + T.a; }
    const x = ctx; x.clearRect(0, 0, MW, MH); x.drawImage(relief, 0, 0);
    // sector bands
    x.strokeStyle = 'rgba(40,40,40,0.18)'; x.lineWidth = 1; for (let k = 0; k < 6; k++) { const y = (secY(k) + secY(k + 1)) / 2; x.beginPath(); x.moveTo(0, y); x.lineTo(MW, y); x.stroke(); }
    // river
    x.strokeStyle = '#3f78a8'; x.lineWidth = 7; x.beginPath(); for (let px = coastX(riverY(0), 0); px < coastX(riverY(MW), 1); px += 8) { const y = riverY(px); px === coastX(riverY(0), 0) || px < 90 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke();
    x.fillStyle = '#1d3c5a'; x.font = 'italic 13px Georgia'; x.fillText('River', MW / 2 - 120, riverY(MW / 2 - 120) - 8);
    // ridges: hachures
    x.strokeStyle = 'rgba(80,60,40,0.55)'; x.lineWidth = 1.5; for (const k of [1, 5]) for (let i = 0; i < 26; i++) { const px = 130 + i * 29 + (k === 5 ? 12 : 0), y = secY(k) + Math.sin(i * 1.7) * 16 + (k === 1 ? -10 : 12); x.beginPath(); x.moveTo(px - 6, y + 5); x.lineTo(px, y - 6); x.lineTo(px + 6, y + 5); x.stroke(); }
    // rail and supply corridors
    for (const sd of [0, 1]) {
      const base = sd === 0 ? 190 : MW - 190;
      x.strokeStyle = '#3a2f26'; x.lineWidth = 3; x.setLineDash([]); x.beginPath();
      for (let k = 0; k < 7; k++) { const y = secY(k), px = base + Math.sin(k * 1.3 + sd) * 14; k ? x.lineTo(px, y) : x.moveTo(px, y); } x.stroke();
      x.strokeStyle = '#d8cfc0'; x.lineWidth = 1.4; x.setLineDash([6, 6]); x.stroke(); x.setLineDash([]);
      // supply lines from the railhead to each sector's rear
      x.strokeStyle = sd === 0 ? 'rgba(47,95,168,0.55)' : 'rgba(178,58,46,0.55)'; x.lineWidth = 1.5; x.setLineDash([3, 5]);
      for (let k = 0; k < 7; k++) { const y = secY(k), fx = frontX(k, T.front[k]); x.beginPath(); x.moveTo(base, y); x.lineTo(fx + (sd ? 95 : -95), y + 8); x.stroke(); }
      x.setLineDash([]);
    }
    // ports and towns
    const ports = [[coastX(secY(0), 0) + 6, secY(0) + 20, 'Westport'], [coastX(secY(6), 0) + 6, secY(6) - 16, 'Harbour Light'], [coastX(secY(0), 1) - 8, secY(0) + 24, 'East Quay'], [coastX(secY(6), 1) - 8, secY(6) - 20, 'South Haven']];
    x.font = '12px Georgia'; for (const [px, py, nm, right] of ports.map((p, i) => [...p, i > 1])) { x.fillStyle = '#222'; x.fillRect(px - 4, py - 4, 8, 8); x.fillStyle = '#f2ead6'; x.fillText(nm, right ? px - 70 : px + 8, py + 4); }
    for (const [px, py, nm] of [[230, secY(4) + 12, 'Railhead'], [MW - 230, secY(4) + 12, 'Junction'], [MW / 2 - 70, secY(3) + 30, 'Marchford']]) { x.fillStyle = '#3a2a1a'; x.beginPath(); x.arc(px, py, 4, 0, Math.PI * 2); x.fill(); x.fillStyle = '#f2ead6'; x.fillText(nm, px + 7, py + 4); }
    // frontier
    x.strokeStyle = '#2b2b2b'; x.lineWidth = 2; x.setLineDash([10, 6]); x.beginPath(); for (let y = 0; y <= MH; y += 6) { const px = frontierX(y); y ? x.lineTo(px, y) : x.moveTo(px, y); } x.stroke(); x.setLineDash([]);
    // occupied ground shading and front line
    const pts = []; for (let k = 0; k < 7; k++) pts.push([frontX(k, T.front[k]), secY(k)]);
    x.fillStyle = 'rgba(47,95,168,0.13)'; x.beginPath(); x.moveTo(frontierX(0), 0); x.lineTo(pts[0][0], 0); for (const [px, py] of pts) x.lineTo(px, py); x.lineTo(pts[6][0], MH); x.lineTo(frontierX(MH), MH); for (let y = MH; y >= 0; y -= 8) x.lineTo(frontierX(y), y); x.closePath();
    // shade whichever side holds ground past the frontier
    x.save(); x.clip(); x.fillStyle = 'rgba(0,0,0,0)'; x.restore();
    x.lineWidth = 4; x.beginPath(); x.moveTo(pts[0][0], 0); for (const [px, py] of pts) x.lineTo(px, py); x.lineTo(pts[6][0], MH);
    const lead = T.score >= 0 ? 0 : 1; x.strokeStyle = COL[lead]; x.stroke(); x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 1; x.stroke();
    // sector names
    x.font = '11px Georgia'; x.fillStyle = 'rgba(20,20,20,0.65)'; for (let k = 0; k < 7; k++) x.fillText(SECTORS[k] + ' \u00b7 ' + T.terr[k].kind, MW / 2 - 250, secY(k) - 30 > 10 ? secY(k) - 30 : 14);
    // units, eased toward targets
    const P = targets(T), t = now / 1000;
    for (const [id, p] of P) {
      let a = anim.get(id); if (!a) { a = { x: p.x, y: p.y }; anim.set(id, a); }
      const k = Math.min(1, dt * 2.2 * speed); a.x += (p.x - a.x) * k; a.y += (p.y - a.y) * k;
      const u = p.u; let ox = 0, oy = 0;
      if (u.t === 'air') { ox = Math.sin(t * 1.3 + id.length * 2 + u.sec) * 26; oy = Math.cos(t * 1.1 + u.sec) * 10; }
      if (u.t === 'nav') oy = Math.sin(t * 0.9 + u.sec) * 5;
      if (u.t === 'arm' || u.t === 'inf') ox = Math.sin(t * 2 + u.sec * 3 + id.length) * 2;
      symbol(x, u.t, a.x + ox, a.y + oy, COL[u.side], u.str, false);
    }
    for (const id of [...anim.keys()]) if (!P.has(id)) anim.delete(id);
    // effects: bombardments, counterattacks, blockades, salients
    for (const f of T.fx || []) {
      if (f.k === 'bomb') { const y = secY(f.sec), fx = frontX(f.sec, T.front[f.sec]) + (f.side === 0 ? 40 : -40); for (let i = 0; i < 4; i++) { const ph = (t * 1.7 + i * 0.27 + f.sec) % 1, rr = 4 + ph * 16; x.strokeStyle = 'rgba(255,' + Math.round(180 - ph * 120) + ',60,' + (1 - ph) + ')'; x.lineWidth = 2; x.beginPath(); x.arc(fx + Math.sin(i * 2.1 + f.sec) * 18, y + Math.cos(i * 1.7) * 22, rr, 0, Math.PI * 2); x.stroke(); } if (f.air) { x.fillStyle = 'rgba(255,230,150,0.8)'; x.fillText('\u2708 strike', fx - 18, y - 34); } }
      if (f.k === 'counter') { const y = secY(f.sec), fx = frontX(f.sec, T.front[f.sec]), dir = f.side === 0 ? 1 : -1; x.strokeStyle = '#ffe08a'; x.fillStyle = '#ffe08a'; x.lineWidth = 3; x.beginPath(); x.moveTo(fx - dir * 80, y + 34); x.quadraticCurveTo(fx - dir * 40, y + 50, fx + dir * 10, y + 34); x.stroke(); x.beginPath(); x.moveTo(fx + dir * 16, y + 32); x.lineTo(fx + dir * 4, y + 26); x.lineTo(fx + dir * 6, y + 40); x.fill(); x.font = 'bold 11px Georgia'; x.fillText('counterattack', fx - 36, y + 58); }
      if (f.k === 'salient') { const y = secY(f.sec), fx = frontX(f.sec, T.front[f.sec]); x.strokeStyle = 'rgba(255,255,255,0.7)'; x.setLineDash([4, 4]); x.lineWidth = 1.5; x.beginPath(); x.arc(fx, y, 44, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
      if (f.k === 'blockade') { x.fillStyle = COL[f.side]; x.font = 'bold 13px Georgia'; const px = f.side === 0 ? coastX(secY(0), 1) + 14 : 10; x.fillText('BLOCKADE', Math.min(px, MW - 80), secY(3)); x.strokeStyle = COL[f.side]; x.setLineDash([8, 6]); x.lineWidth = 2; x.beginPath(); const cx = f.side === 0 ? coastX(0, 1) : coastX(0, 0); for (let y = 20; y < MH; y += 8) { const q = (f.side === 0 ? coastX(y, 1) : coastX(y, 0)) + (f.side === 0 ? 22 : -22); y === 20 ? x.moveTo(q, y) : x.lineTo(q, y); } x.stroke(); x.setLineDash([]); void cx; }
    }
    // legend and header on the map
    x.fillStyle = 'rgba(10,12,16,0.72)'; x.fillRect(10, 8, 470, 50);
    const e = entry(); x.fillStyle = '#f0e6cc'; x.font = 'bold 15px Georgia'; x.fillText((e.kind === 'war' ? 'Front line, day ' + T.days + ' of the war' : 'Exercise play, tactical day ' + (T.days)) + ' \u00b7 ' + nameOf(G, T.a) + ' (west) v ' + nameOf(G, T.b) + ' (east)', 18, 28);
    x.font = '12px Georgia'; x.fillText('Dashed: the frontier. Solid: today\u2019s front. Dotted: supply lines from the rail corridors.', 18, 48);
    symbol.legendDrawn = true;
    x.fillStyle = 'rgba(10,12,16,0.72)'; x.fillRect(10, MH - 40, 520, 30);
    let lx = 20; for (const ty of TYPES) { symbol(x, ty, lx + 14, MH - 25, '#555e6b', 100, false); x.fillStyle = '#f0e6cc'; x.font = '12px Georgia'; x.fillText(TYPE_NAME[ty], lx + 34, MH - 21); lx += 44 + TYPE_NAME[ty].length * 6.5; }
  }
  drawTabs(); drawSide(); raf = requestAnimationFrame(draw);
  // refresh the list of theaters as wars start and end while the board is open
  const iv = setInterval(() => { if (!document.getElementById('warboard')) { clearInterval(iv); return; } const L = boardList(G); if (L.map((e) => e.key + e.kind).join() !== list.map((e) => e.key + e.kind).join()) { list = L; cur = Math.min(cur, list.length - 1); live = null; drawTabs(); } drawSide(); }, 4000);
  root.dataset.ready = '1';
  return root;
}
