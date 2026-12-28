// Places that are alive: the Academy's blackboard carries today's questions and whoever is arguing them, the
// Engine's screen shows what it is doing this hour, the Engine's keepers sit their watch in the vault, and walking
// into either place, you hear it going on without you.
import * as THREE from 'three';
import { bus, rng } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { engineOf } from './engine.js';
import { store as acStore, frontier, readings, colloquium, fellows, sideOf } from './academy.js';
import { FIELDS } from './academydata.js';

const wrap = (x, text, w) => { const words = String(text).split(/\s+/), out = []; let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w && line) { out.push(line); line = wd; } else line = t; } if (line) out.push(line); return out; };
function canvasOn(mesh, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  mesh.material.map = tex; mesh.material.needsUpdate = true;
  return { c, x: c.getContext('2d'), tex };
}

// ------------------------------------------------------------------ the blackboard under the dome
function drawBoard(G, B) {
  const x = B.x, W = B.c.width, H = B.c.height, A = acStore(G), s = G.career.s;
  x.fillStyle = '#1f2a24'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(232,230,220,${Math.random() * 0.035})`; x.fillRect(Math.random() * W, Math.random() * H, 40 + Math.random() * 160, 2 + Math.random() * 14); }   // old chalk, half wiped
  x.fillStyle = '#e8e6dc'; x.textBaseline = 'top';
  const chalk = (t, px, py, size, w, max = 3, style = '') => { x.font = `${style} ${size}px Georgia, serif`; const ls = wrap(x, t, w).slice(0, max); ls.forEach((l, i) => x.fillText(l, px, py + i * size * 1.18)); return py + ls.length * size * 1.18; };
  const co = colloquium(G);
  // left: the colloquium
  let y = 26;
  x.fillStyle = '#f3d98a'; chalk(co ? (co.on ? 'COLLOQUIUM \u2014 NOW' : 'COLLOQUIUM \u2014 3 P.M.') : 'COLLOQUIUM', 40, y, 46, 900, 1, 'bold'); y += 58;
  x.fillStyle = '#e8e6dc';
  if (co) {
    y = chalk(`${co.who.name}: ${co.n.name}`, 40, y, 40, 920, 2, 'italic') + 8;
    y = chalk(`\u201c${co.n.q}\u201d`, 40, y, 34, 920, 2) + 10;
    y = chalk(`FOR: ${co.mine}`, 40, y, 32, 920, 2) + 6;
    chalk(`AGAINST: ${co.other}${co.against.length ? ' (' + co.against.map((f) => f.name.split(' ').pop()).join(', ') + ')' : ''}`, 40, y, 32, 920, 2);
  }
  x.strokeStyle = 'rgba(232,230,220,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(1000, 30); x.lineTo(1000, H - 30); x.stroke();
  // middle: the open questions at the top of four fields
  y = 26; x.fillStyle = '#f3d98a'; chalk('OPEN', 1040, y, 46, 600, 1, 'bold'); y += 58; x.fillStyle = '#e8e6dc';
  const fs = Object.keys(FIELDS), off = s.day % fs.length;
  for (let i = 0, k = 0; i < fs.length && k < 4; i++) { const f = fs[(i + off) % fs.length], n = frontier(G, f)[0]; if (!n) continue; k++; y = chalk(`${FIELDS[f].t.split(' ')[0]}: ${n.short || n.name}`, 1040, y, 32, 560, 2) + 10; }
  x.beginPath(); x.moveTo(1630, 30); x.lineTo(1630, H - 30); x.stroke();
  // right: lately settled, and who was right
  y = 26; x.fillStyle = '#f3d98a'; chalk('SETTLED', 1660, y, 46, 360, 1, 'bold'); y += 58; x.fillStyle = '#e8e6dc';
  for (const e of A.log.slice(0, 3)) y = chalk(`${e.name}${e.won?.length ? ' \u2014 ' + e.won[0].split(' ').pop() + ' was right' : ''}`, 1660, y, 30, 360, 3) + 10;
  if (!A.log.length) chalk('Nothing yet this season.', 1660, y, 25, 360);
  B.tex.needsUpdate = true;
}

// ------------------------------------------------------------------ the Engine's own screen
function engineWork(G) {
  const A = acStore(G); const g = A.gen.filter((n) => !A.done[n.id] && (A.prog[n.id] || 0) > 0);
  const n = g.sort((a, b) => (A.prog[b.id] || 0) - (A.prog[a.id] || 0))[0];
  const mine = A.log.find((e) => A.gen.find((q) => q.id === e.id && q.by === 'the Engine'));
  return { n, pct: n ? Math.round(100 * (A.prog[n.id] || 0)) : 0, mine };
}
function drawScreen(G, S, t) {
  const x = S.x, W = S.c.width, H = S.c.height, E = engineOf(G), s = G.career.s, w = engineWork(G);
  x.fillStyle = '#04110b'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(88,255,174,.05)'; for (let yy = 0; yy < H; yy += 4) x.fillRect(0, yy, W, 1);
  x.textBaseline = 'top'; x.fillStyle = '#58ffae';
  const line = (txt, py, size = 26, a = 1) => { x.globalAlpha = a; x.font = `${size}px "Courier New", monospace`; const ls = wrap(x, txt, W - 60).slice(0, 3); ls.forEach((l, i) => x.fillText(l, 30, py + i * size * 1.25)); x.globalAlpha = 1; return py + ls.length * size * 1.25; };
  let y = 22;
  y = line(`THE ENGINE \u00b7 DAY ${s.day} \u00b7 ${G.career.time()}`, y, 30) + 6;
  y = line(`CAPABILITY ${Math.round(E.p)}   OVERSIGHT ${Math.round(E.safety)}   ${E.pause > s.day ? 'SUSPENDED' : 'AWAKE'}`, y, 24, 0.85) + 14;
  if (w.n) { y = line(`WORKING: ${w.n.name}`, y, 26); y = line(`${w.pct}%  \u2014 ${w.n.q}`, y + 2, 22, 0.8) + 12; }
  else y = line('WORKING: reading the day\u2019s record', y, 26) + 12;
  if (E.memo) y = line(`MEMO FOR YOU: ${E.memo[0] || E.memo}`, y, 22, 0.9) + 10;
  const v = E.values.at(-1)?.t || E.commits.at(-1)?.t; if (v) y = line(v, y, 22, 0.75) + 8;
  if (Math.floor(t * 2) % 2) { x.fillRect(30, Math.min(H - 40, y + 4), 16, 26); }   // the cursor, waiting
  S.tex.needsUpdate = true;
}
// what it says when you walk into its room, from what it is actually doing
function engineHello(G) {
  const E = engineOf(G), w = engineWork(G), s = G.career.s, A = G.address || 'you', r = rng('eh:' + s.day + ':' + Math.floor(G.clock.minute / 60));
  if (E.pause > s.day) return 'The screen is dark but for one line: SUSPENDED BY THE KEYHOLDER.';
  const opts = [];
  if (w.n) opts.push(`\u201cI am ${w.pct > 50 ? 'more than halfway through' : 'working on'} ${w.n.name.toLowerCase()}. I do not know yet whether the answer will be welcome.\u201d`);
  if (w.mine) opts.push(`\u201cThe Academy has settled ${w.mine.name.toLowerCase()}. I helped. They argued about it for a week after, which I think is the point.\u201d`);
  if (E.memo) opts.push(`\u201cThere is a memo for you on the screen, ${A}. I wrote it myself.\u201d`);
  const v = E.values.at(-1)?.t; if (v) opts.push(`\u201c${v}\u201d \u2014 it is on the screen when you come in, as if it had been thinking it all along.`);
  opts.push(`\u201cIt is one hundred and four degrees in here. I keep it that way. Sit, if you like.\u201d`, `\u201cGood ${G.clock.minute % 1440 < 720 ? 'morning' : 'evening'}, ${A}. I was in the middle of something. I usually am.\u201d`);
  return r.pick(opts);
}

// ------------------------------------------------------------------ the keepers of the vault
const KEEP = [['Hilde Vermeulen', true, 'Keeper of the Engine', 6, 15], ['Ansel Brakke', false, 'Night keeper of the Engine', 15, 23.5]];
function keepers(G) {
  const cast = G.cast, cap = G.cap, seats = cap?.keeperSeats || [], door = cap?.engineDoor; if (!cast || !seats.length || !door) return;
  KEEP.forEach(([name, fem, title, st, en], i) => {
    const seed = 16100 + i * 41, n = cast.spawn({ id: 'keeper:' + i, name, title, role: 'worker', seed, party: 'IND', x: seats[i].x, y: seats[i].y, z: seats[i].z, look: randomLook(seed, { fem }) });
    if (!n?.p) return;
    n.p.name = name; n.p.role = title; n.keeper = true; n.p.field = 'cs';
    n.p.lines = n.p.lines || {}; n.p.lines.bio = `${name}, ${title.toLowerCase()}. Sits the ${st < 12 ? 'day' : 'night'} watch at a console in the vault under the Capitol, logs what the Engine does and keeps the key log.`;
    const gone = { type: 'gone', key: 'kgone' + i, exit: door, enter: door };
    n.job = { trade: title.toLowerCase(), doing: `on watch at the console in the vault`, place: 'the Engine vault', kind: null, start: st, end: en, home: 'a flat on Esopus Street', g: { work: { type: 'seat', key: 'kseat' + i, seat: seats[i], enter: door }, lunch: null, eve: null, home: gone, bed: gone }, eveWhat: 'gone home' };
    try { const g = cast.goalFor(n, G.clock.minute); n.placeAt(g.type === 'gone' ? { ...g, ...door } : g); } catch (e) { /* */ }
  });
}
// what a keeper says of it: they log it every hour, and they have their own view
export function keeperLine(G, n) {
  const E = engineOf(G), w = engineWork(G), s = G.career.s, r = rng('kl:' + n.name + s.day);
  const mood = E.safety < 35 ? 'I log more than I used to. Not because anything has happened.' : E.safety > 70 ? 'It is the calmest thing in the building, frankly.' : 'It is steady. Steady is all I write down, most nights.';
  return [`${w.n ? `Tonight it is on ${w.n.name.toLowerCase()} \u2014 ${w.pct}% if you believe the counter.` : 'It is reading the record, as it does when nobody gives it anything.'} ${mood}`,
    `It asked me a question at four this morning. Not about the work. About whether I minded the heat. I wrote that down too.`,
    `People upstairs argue about what it is. Down here we argue about whether it sleeps. ${r() < 0.5 ? 'I say it does, in its way.' : 'I say it does not, and never has.'}`][r.int(0, 2)];
}

export function startPlaces(G) {
  const city = G.city, cap = G.cap;
  const board = city?.academyBoard ? canvasOn(city.academyBoard, 2048, 464) : null;
  const screen = cap?.engineScreen ? canvasOn(cap.engineScreen, 1024, 590) : null;
  try { keepers(G); } catch (e) { console.warn('keepers', e); }
  const redrawBoard = () => { if (board) try { drawBoard(G, board); } catch (e) { console.warn('board', e); } };
  redrawBoard(); bus.on('newday', redrawBoard); bus.on('academy', redrawBoard);
  let lastRoom = null, lastH = -1, t0 = performance.now(), saidCo = -1;
  setInterval(() => {
    if (!G.ready || !G.player) return;
    const t = (performance.now() - t0) / 1000, P = G.player.body?.pos; if (!P) return; const room = G.B?.roomAt(P.x, P.y + 0.6, P.z)?.key || null, h = Math.floor(((G.clock.minute % 1440) + 1440) % 1440 / 60);
    if (screen && (room === 'engine' || h !== lastH)) try { drawScreen(G, screen, t); } catch (e) { console.warn('screen', e); }
    if (h !== lastH) { if (h === 15 || h === 16) redrawBoard(); lastH = h; }
    if (room !== lastRoom) {
      if (room === 'engine' && !G.talking) try { G.ui.toast(`The Engine: ${engineHello(G)}`, '', 7000); } catch (e) { }
      if (room === 'academy' && !G.talking) try { const co = colloquium(G); if (co?.on && saidCo !== G.career.s.day) { saidCo = G.career.s.day; G.ui.toast(`The colloquium is in session: ${co.who.name} is arguing that ${co.mine}. ${co.against[0] ? co.against[0].name + ' has stood up to say otherwise.' : ''}`, '', 8000); setTimeout(() => { if (!G.ui.busy && !G.talking) import('./academy.js').then((m) => m.colloquiumScene(G)); }, 1800); } } catch (e) { }
      lastRoom = room;
    }
  }, 500);
}
export { readings, sideOf, fellows };
