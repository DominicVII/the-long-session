// Live formal gatherings of the state: the State of the Union (a joint session in the House chamber), the formal
// State Balls (a grand evening in the Rotunda), and the Military Parades down the Capital Avenue past a reviewing stand.
//
// Nobody is hardcoded as the protagonist. Whoever holds the head of state's office (the Sovereign, President or whoever
// the record names) presides: delivers the address from the rostrum, hosts the ball, takes the salute on the stand.
// Any player attends, watches, mingles or speaks according to their actual role: head of state, Member of either House,
// Cabinet officer, or citizen in the gallery or the crowd.
//
// While a gathering is live it sets G.ceremony / G.formalEvent / G.parade, and regalia.js dresses every veteran there in
// their branch uniform and every alumnus in their college or academy pin.
import * as THREE from 'three';
import { rng, clamp, bus, fmtTime, dateOf, hashStr } from '../util.js';
import { npcService, dressCrowd } from './regalia.js';
import { militaryOf, titled } from './military.js';
import { ensureWorldCitizens } from './stadiumlife.js';
import { dressLook, sew } from '../world/commandpost.js';
import { UNIFORMS as ACADEMIES } from './academies.js';
import * as RB from './ribbons.js';
import { randomLook, fitLook } from '../actors/rig.js';
import * as PP from './paradeplan.js';
import { ceremonySound } from './ceremonysound.js';

// ---- the cinematic frame for the great sittings: letterbox bars, a shot list, the room's own sound
function letterbox(on) {
  if (typeof document === 'undefined') return;
  let t = document.getElementById('cine-top'), b = document.getElementById('cine-bot');
  if (!t) {
    const mk = (id, top) => { const d = document.createElement('div'); d.id = id; Object.assign(d.style, { position: 'fixed', left: 0, right: 0, [top ? 'top' : 'bottom']: 0, height: '0', background: '#000', zIndex: 40, transition: 'height .9s ease', pointerEvents: 'none' }); document.body.appendChild(d); return d; };
    t = mk('cine-top', true); b = mk('cine-bot', false);
  }
  t.style.height = b.style.height = on ? '9vh' : '0';
  document.body.classList.toggle('cinematic', !!on);
}
// the State of the Union's camera: each line of the address cuts to a new angle, the way a broadcast would
const SOTU_SHOTS = () => [
  { pos: { x: 2, y: YP + 9, z: 30 }, look: { x: 2, y: YP + 1.5, z: 56 }, fov: 58 },          // the wide from the back gallery
  { pos: { x: 2, y: YP + 2.3, z: 52.4 }, look: { x: 2, y: YP + 2.1, z: 57.4 }, fov: 32 },    // close on the rostrum
  { pos: { x: 2, y: YP + 3.0, z: 58.6 }, look: { x: 2, y: YP + 0.6, z: 40 }, fov: 60 },      // the reverse: the chamber from behind the speaker
  { pos: { x: -9, y: YP + 3.4, z: 49 }, look: { x: 3, y: YP + 1.6, z: 55 }, fov: 44 },       // the Cabinet and the Court in the well
  { pos: { x: 14, y: YP + 6.5, z: 36 }, look: { x: 0, y: YP + 0.5, z: 44 }, fov: 52 },       // across the floor
  { pos: { x: 6, y: YP + 2.0, z: 54.2 }, look: { x: 2, y: YP + 2.2, z: 57.2 }, fov: 36 },    // the three-quarter on the speaker
];


const Y = 3, YP = -1;
const mOf = (G) => ((G.clock.minute % 1440) + 1440) % 1440;
const doyOf = (day) => (day - 1) % 365;
const yearOf = (day) => Math.floor((day - 1) / 365);
const hr = (m) => fmtTime(Math.round(m));
const HT = (G) => G.headTitle || 'Sovereign';
const headName = (G) => (G.isHead ? G.seed?.you?.name : (G.career?.s?.headName || G.seed?.nation?.head || G.seed?.head?.name)) || ('the ' + HT(G));
const headNpcName = (G) => G.career?.s?.headName || G.seed?.nation?.head || G.seed?.head?.name || ('the ' + HT(G));
const youName = (G) => G.seed?.you?.name || 'You';
const isMember = (G) => ['house', 'senate'].includes(G.career?.s?.office);
const isCabinet = (G) => G.career?.s?.office === 'cabinet' || !!G.career?.s?.cabinetPost;
const low = (t) => String(t || '').replace(/^The /, 'the ');

// ------------------------------------------------------------------ venues
export const VENUE = {
  sotu: { x: 2, y: YP, z: 50.6, at: { x: 2, y: Y, z: 31.4 }, label: 'The House chamber', where: 'the House chamber of the Capitol' },
  ball: { x: 0, y: Y, z: 0, at: { x: 0, y: Y, z: 7.5 }, label: 'The Rotunda', where: 'the Rotunda of the Capitol' },
  parade: { x: PP.STAND.cx, y: PP.WALK_Y, z: 6.6, at: { x: PP.STAND.cx, y: PP.WALK_Y, z: 6.4 }, label: 'The reviewing stand', where: 'the Capital Avenue' },
};
const ROSTRUM = { x: 2, y: YP + 0.7, z: 57.2, yaw: Math.PI };
const DOOR = { x: 0, y: Y, z: 27.2 };
const ROUTE = { ...PP.ROUTE, y: PP.WALK_Y };

// ------------------------------------------------------------------ the calendar
const KINDS = {
  sotu: { title: 'The State of the Union', from: 20 * 60, to: 21 * 60 + 30, annual: 24 },
  ball: { title: 'The State Ball', from: 19 * 60 + 30, to: 22 * 60 },
  parade: { title: 'The Military Parade', from: 11 * 60, to: 12 * 60 + 30 },
};
// day-of-year: Founder's Day 1 January (0), the Day of the First Consul 7 July (187), Remembrance 11 November (314), the Winter Ball 21 December (354)
const BALL_DAYS = [{ doy: 0, name: "Founder's Day" }, { doy: 187, name: 'the Day of the First Consul' }, { doy: 354, name: 'the Winter Ball' }];
const PARADE_DAYS = [{ doy: 0, name: "Founder's Day" }, { doy: 187, name: 'the Day of the First Consul' }, { doy: 314, name: 'Remembrance' }];

const CS = (G) => { const s = G.career.s; const c = (s.ceremonies ||= { list: [], seq: 0, sotuYear: null }); c.list ||= []; return c; };
function nextDoy(fromDay, doy) { const d = doyOf(fromDay); return fromDay + ((doy - d + 365) % 365); }
function mk(G, kind, day, occasion) {
  const K = KINDS[kind], c = CS(G);
  const title = occasion ? K.title + ' \u00b7 ' + occasion : K.title;
  return { id: ++c.seq, kind, title, day, from: K.from, to: K.to, state: 'planned', occasion: occasion || null, called: false };
}
function schedule(G) {
  const s = G.career.s, c = CS(G), today = s.day;
  const has = (kind, day) => c.list.some((e) => e.kind === kind && e.day === day);
  {
    let d = nextDoy(today, KINDS.sotu.annual);
    if (c.sotuYear === yearOf(d)) d += 365;
    if (!has('sotu', d) && !c.list.some((e) => e.kind === 'sotu' && e.state !== 'done' && e.day >= today)) c.list.push(mk(G, 'sotu', d));
  }
  for (const b of BALL_DAYS) { const d = nextDoy(today, b.doy); if (d <= today + 120 && !has('ball', d)) c.list.push(mk(G, 'ball', d, b.name)); }
  for (const p of PARADE_DAYS) { const d = nextDoy(today, p.doy); if (d <= today + 120 && !has('parade', d)) c.list.push(mk(G, 'parade', d, p.name)); }
  c.list = c.list.filter((e) => e.day >= today - 3);
}
export function upcoming(G, days = 120) { const s = G.career.s; schedule(G); return CS(G).list.filter((e) => e.state !== 'done' && e.day >= s.day && e.day <= s.day + days).sort((a, b) => a.day - b.day || a.from - b.from); }
export const liveNow = (G) => CS(G).list.find((e) => e.state === 'on') || null;
export function todayList(G) { const s = G.career.s; schedule(G); return CS(G).list.filter((e) => e.day === s.day); }

// the head of state calls one for today
export function callCeremony(G, kind, opt = {}) {
  const s = G.career.s, c = CS(G), m = mOf(G), K = KINDS[kind];
  const on = c.list.find((e) => e.kind === kind && e.state === 'on'); if (on) return on;
  let e = c.list.find((x) => x.kind === kind && x.day === s.day && x.state === 'planned');
  if (!e) { e = mk(G, kind, s.day, opt.occasion); e.called = true; c.list.push(e); }
  if (opt.now) { e.from = m; e.to = Math.min(m + (K.to - K.from), 23 * 60 + 55); e.called = true; }
  else if (m > e.from - 2) { e.from = Math.min(m + 2, 23 * 60); e.to = Math.min(e.from + (K.to - K.from), 23 * 60 + 55); e.called = true; }
  syncFeed(G);
  return e;
}

// ------------------------------------------------------------------ the Today / Schedule feed
function roleNote(G, e) {
  if (G.isHead) return e.kind === 'sotu' ? 'You deliver the address from the rostrum.' : e.kind === 'ball' ? 'You are the host.' : 'You take the salute on the reviewing stand.';
  if (isMember(G)) return e.kind === 'sotu' ? 'You have your seat in the joint session.' : 'You are invited.';
  return e.kind === 'parade' ? 'Watch from the crowd along the avenue.' : 'The gallery is open to the public.';
}
function syncFeed(G) {
  const s = G.career.s; if (!Array.isArray(s.events)) s.events = [];
  const want = CS(G).list.filter((e) => e.day >= s.day && e.day <= s.day + 120 && e.state !== 'done');
  s.events = s.events.filter((e) => !String(e.key || '').startsWith('ceremony:') || want.some((w) => e.key === 'ceremony:' + w.id));
  for (const e of want) {
    const key = 'ceremony:' + e.id, v = VENUE[e.kind];
    let ev = s.events.find((x) => x.key === key);
    const state = e.state === 'on' ? 'active' : 'pending';
    const when = e.day === s.day ? '' : dateOf(e.day).short + ', ';
    const d = when + (e.state === 'on' ? 'Under way now' : 'From ' + hr(e.from)) + ' at ' + v.where + '. ' + roleNote(G, e);
    if (!ev) s.events.push({ key, ceremony: e.id, t: e.title + (e.called ? ' (called)' : ''), d, hour: e.day === s.day ? e.from / 60 : 23.9, state, room: e.kind === 'parade' ? 'plaza' : 'floor', by: 'The ceremonies of state' });
    else { ev.hour = e.day === s.day ? e.from / 60 : 23.9; ev.state = state; ev.d = d; }
  }
}

// ------------------------------------------------------------------ staging helpers
const live = new Map();
function pool(G, roles, n, used) {
  return (G.cast?.list || []).filter((x) => x && x.p && roles.includes(x.role) && !used.has(x) && !x.deleg && !x._cerMarch).slice(0, n);
}
function place(G, L, n, g) {
  if (!n) return;
  L.held.push(n); G.cast.summon(n, g);
  try { n.placeAt(g); n.show?.(true); } catch (e) { }
}
function spawnExtra(G, L, d, g) {
  try { const n = G.cast.spawn({ ...d, x: g.x, y: g.y, z: g.z }); G.cast.summon(n, g); n.placeAt(g); L.extras.push(n); return n; } catch (e) { return null; }
}
function releaseAll(G, L) {
  L.close?.();
  for (const n of L.held) { try { if (n.ctx) { n.ctx.clap = 0; n.ctx.wave = 0; } n.cheer = null; if (n.anim) n.anim.salute = 0; n._cerMarch = 0; G.cast.summon(n, null); } catch (e) { } }
  for (const n of L.extras) { try { G.cast.remove(n); } catch (e) { } }
  for (const o of L.props) { try { G.scene.remove(o); o.traverse?.((q) => { q.geometry?.dispose?.(); }); } catch (e) { } }
  L.held = []; L.extras = []; L.props = [];
}
function newStage() { return { held: [], extras: [], props: [], applaud: 0, marchers: [], crowd: [], guests: [] }; }
function clapAll(L, v) { for (const n of [...L.held, ...L.extras]) if (n?.ctx) n.ctx.clap = v; }

function banner(text, color, w = 1.2, h = 1.6) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320; const x = cv.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 256, 320); x.strokeStyle = '#d9b657'; x.lineWidth = 12; x.strokeRect(10, 10, 236, 300);
  x.fillStyle = '#f3e6b8'; x.font = 'bold 34px serif'; x.textAlign = 'center';
  const words = String(text).split(' '); let line = '', y; const lines = [];
  for (const wd of words) { if ((line + ' ' + wd).trim().length > 11) { lines.push(line.trim()); line = wd; } else line += ' ' + wd; } lines.push(line.trim());
  y = 165 - (lines.length - 1) * 22; for (const l of lines) { x.fillText(l, 128, y); y += 44; }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a24, roughness: 0.6 }));
  pole.position.set(0.22, 1.8, 0.2); g.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.position.set(0.22 + w / 2 + 0.02, 2.75, 0.2); g.add(cloth);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd9b657, metalness: 0.9, roughness: 0.3 })); tip.position.set(0.22, 3.64, 0.2); g.add(tip);
  return g;
}

// the head of state, when the player is not: a figure of whoever holds the office
function headFigure(G, L, at, key) {
  if (G.isHead) return null;
  const nm = headNpcName(G), p = (G.seed?.people || []).find((x) => x.name === nm);
  return spawnExtra(G, L, { id: 'ceremony:head:' + key, name: nm, title: HT(G), role: 'head', seed: 4242, look: p?.look || null, p: p || { name: nm, bg: 'veteran, served in the Navy as an officer', role: HT(G) } }, { type: 'spot', key: 'cer:head:' + key, ...at });
}

// ================================================================== STATE OF THE UNION
function stageSotu(G, e) {
  const L = newStage(), seats = G.cap?.seats || {}, used = new Set();
  const house = (seats.house || []).slice().sort((a, b) => (a.row ?? 0) - (b.row ?? 0) || (a.idx ?? 0) - (b.idx ?? 0));
  const members = pool(G, ['member'], 80, used); members.forEach((n) => used.add(n));
  const senators = pool(G, ['senator'], 30, used); senators.forEach((n) => used.add(n));
  const taken = new Set();
  const seatFor = (i, front) => { const S = front ? house.slice(0, 40) : house.slice(40); for (let k = 0; k < S.length; k++) { const s = S[(i + k) % S.length]; if (!taken.has(s) && !s.taken) { taken.add(s); return s; } } return null; };
  senators.forEach((n, i) => { const s = seatFor(i, true); if (s) place(G, L, n, { type: 'seat', key: 'cer:sen' + i, seat: s }); });
  members.forEach((n, i) => { const s = seatFor(i, false); if (s) place(G, L, n, { type: 'seat', key: 'cer:mem' + i, seat: s }); });
  L.floor = [...members, ...senators];
  const cab = pool(G, ['cabinet'], 8, used); cab.forEach((n) => used.add(n));
  const jus = pool(G, ['justice'], 7, used); jus.forEach((n) => used.add(n));
  const chairRow = (arr, z, tag) => arr.forEach((n, i) => { const x = 2 + (i - (arr.length - 1) / 2) * 1.05; place(G, L, n, { type: 'spot', key: 'cer:' + tag + i, x, y: YP, z, yaw: 0 }); });
  chairRow(cab, 53.6, 'cab'); chairRow(jus, 52.3, 'jus');
  L.front = [...cab, ...jus];
  const guests = pool(G, ['public', 'tourist', 'press', 'town', 'staff', 'wander'], 22, used);
  guests.forEach((n, i) => {
    let g;
    if (i < 10) g = { x: -7 + i * 2.0, y: Y, z: 31.6 + (i % 2) * 0.9 };
    else if (i % 2) g = { x: -19.4, y: Y, z: 35 + (i - 10) * 1.2 };
    else g = { x: 23.4, y: Y, z: 35 + (i - 10) * 1.2 };
    place(G, L, n, { type: 'spot', key: 'cer:gal' + i, ...g, yaw: Math.atan2(2 - g.x, 57 - g.z) });
  });
  L.gallery = guests;
  L.head = headFigure(G, L, { ...ROSTRUM }, 'sotu' + e.id);
  L.count = L.floor.length + L.front.length + guests.length;
  if (G.isHead) L.playerAt = { ...ROSTRUM };
  else if (isMember(G)) { const s = house.find((q) => !taken.has(q)) || house[house.length - 1]; L.playerAt = s ? { x: s.x, y: YP, z: s.z + 0.9, yaw: s.yaw } : { x: 2, y: YP, z: 40, yaw: 0 }; }
  else if (isCabinet(G)) L.playerAt = { x: 2, y: YP, z: 54.6, yaw: 0 };
  else L.playerAt = { x: 2, y: Y, z: 31.0, yaw: 0 };
  live.set(e.id, L);
  return L;
}

function sotuLines(G, picks) {
  const s = G.career.s, bill = s.bill?.title, bread = Number(s.bread || 2.6).toFixed(2);
  const P = {
    bread: 'Bread stands at ' + bread + '. My first priority is the price of bread, and the wages that buy it.',
    river: 'My first priority is the river: the roads, the levees and the wharves that keep our towns dry.',
    bill: bill ? 'My first priority is the ' + bill + ', and I ask both Houses to send it to my desk.' : 'My first priority is the business already before both Houses, finished and not merely argued.',
    defence: 'My first priority is the defence of the Republic: a fleet and an army fit for what the world is becoming.',
  };
  const F = {
    peace: 'Abroad, we seek peace with every realm that will keep it, and we will keep our word.',
    trade: 'Abroad, we open our harbours to trade, on terms that favour our own people.',
    strength: 'Abroad, let no realm mistake our patience for weakness. We will be ready.',
  };
  const T = {
    unity: 'Let us do it together, whatever our parties. The country is larger than any of us.',
    resolve: 'I will not pretend the road is easy. It is not. But it is ours, and we will walk it.',
    pride: 'Look at what this Republic has built. There is no people on earth I would rather lead.',
  };
  return [
    'Mr. Speaker, Mr. President of the Senate, Members of Congress, justices, members of the Cabinet, and my fellow citizens.',
    'I come before the joint session to report on the state of the union.',
    P[picks?.priority] || P.bill, F[picks?.foreign] || F.peace, T[picks?.tone] || T.unity,
    'Thank you. God bless the Republic.',
  ];
}
function npcPicks(G) { const r = rng('sotu:' + G.career.s.day); const P = ['bread', 'river', 'bill', 'defence'], F = ['peace', 'trade', 'strength'], T = ['unity', 'resolve', 'pride']; return { priority: P[Math.floor(r() * 4)], foreign: F[Math.floor(r() * 3)], tone: T[Math.floor(r() * 3)] }; }
function headline(p) { if (!p) return 'a measured address'; return ({ bread: 'bread and wages first', river: 'the river and the roads first', bill: 'the bill before the Houses pressed', defence: 'defence put first' })[p.priority] + ({ peace: ', peace offered abroad', trade: ', trade on the Republic\u2019s terms', strength: ', a warning to the realms' }[p.foreign] || ''); }
function reaction(G, i, picks) {
  const ap = G.career.s.approval ?? 50, r = rng('react:' + G.career.s.day + ':' + i);
  const good = r() < clamp(0.35 + (ap - 50) / 120 + (picks?.tone === 'unity' ? 0.1 : 0), 0.1, 0.9);
  if (i === 0) return { text: 'The chamber applauds as one as the address begins.', d: 0.3 };
  if (i === 5) return { text: 'The chamber rises. The applause goes on for a long minute.', d: 0.5 };
  if (good) return { text: r() < 0.5 ? 'Applause breaks out on both sides of the aisle.' : 'Members of the government side rise, and a few of the other side clap politely.', d: 0.4 };
  return { text: r() < 0.4 ? 'A voice from the back benches shouts something, and the Speaker raps the gavel.' : 'One side applauds; the other sits with folded arms.', d: -0.2 };
}

async function sotuSequence(G, e) {
  const ui = G.ui, L = live.get(e.id), C = G.career, s = C.s;
  if (!L || e.seq) return; e.seq = 1;
  const H = headName(G), head = !!G.isHead;
  try {
    letterbox(true);
    const snd = ceremonySound(G, { key: 'sotu', x: 2, z: 44, band: false, reach: 200, loud: 1.2 }); e._snd = snd;
    try { snd.start?.(); snd.murmur?.(1); } catch (x) { /* */ }
    shotAt(G, SOTU_SHOTS()[0].pos, SOTU_SHOTS()[0].look, SOTU_SHOTS()[0].fov);
    bus.emit('sfx', 'gavel');
    await ui.say({ name: 'The Sergeant at Arms', role: 'The House chamber \u00b7 joint session', line: HT(G) + ' ' + H + '!', choices: [{ t: head ? 'Walk in to the rostrum' : 'Rise with the chamber' }] });
    L.applaud = 6; clapAll(L, 1); try { snd.applause?.(1.4); snd.cheer?.(0.8); } catch (x) { /* */ }
    if (head) { G.teleport(DOOR.x, DOOR.y, DOOR.z, 0); await walkTo(G, { x: 2, y: YP, z: 50 }); G.teleport(ROSTRUM.x, ROSTRUM.y, ROSTRUM.z, ROSTRUM.yaw); }
    shotAt(G, { x: 2, y: YP + 4.2, z: 41.5 }, { x: 2, y: YP + 2.2, z: 58 }, 55);
    await ui.say({ name: 'The Speaker', role: 'Presiding over the joint session', line: 'Members of Congress, I have the high privilege and the distinct honour of presenting to you the ' + HT(G) + ' of the Republic.', choices: [{ t: 'Applaud' }] });
    ui.endTalk();
    let picks = null;
    if (head) {
      const a = await ui.say({ name: 'The rostrum', role: 'The State of the Union', line: 'The chamber is quiet. Every desk is filled, the Cabinet and the Court sit in the well, the galleries are packed. What is the first priority of your address?', choices: [{ t: 'The price of bread and wages' }, { t: 'The river: roads, levees, wharves' }, { t: s.bill ? 'The ' + s.bill.title : 'The business before the Houses' }, { t: 'The defence of the Republic' }] });
      const b = await ui.say({ name: 'The rostrum', role: 'Foreign policy', line: 'And abroad?', choices: [{ t: 'Peace with every realm that keeps it' }, { t: 'Open harbours, trade on our terms' }, { t: 'Strength: let none mistake patience for weakness' }] });
      const c = await ui.say({ name: 'The rostrum', role: 'The tone of the address', line: 'And how do you close?', choices: [{ t: 'Unity: the country is larger than any party' }, { t: 'Resolve: the road is hard, and ours' }, { t: 'Pride: look at what we have built' }] });
      picks = { priority: ['bread', 'river', 'bill', 'defence'][a] || 'bill', foreign: ['peace', 'trade', 'strength'][b] || 'peace', tone: ['unity', 'resolve', 'pride'][c] || 'unity' };
    } else picks = npcPicks(G);
    e.picks = picks;
    const lines = sotuLines(G, picks);
    // the body of the address, from the state of things today: what is true is what is said
    try {
      const E = s.eco || {}, body = [];
      if (E.unemp != null) body.push(E.unemp > 0.06 ? `Too many of our people are out of work: ${(E.unemp * 100).toFixed(1)} in every hundred. That is not a number to me; it is a kitchen table.` : `More of our people are at work than at any time this year: only ${(E.unemp * 100).toFixed(1)} in a hundred are without it.`);
      if ((E.inflM || 0) > 0.03) body.push(`Prices have run ahead of wages. The Reserve and this government will bring them back to earth.`);
      if ((E.debt || 0) > 0) body.push(`We owe ${'\u0192' + Math.round(E.debt).toLocaleString('en-US')} to the bond houses. We will pay what we owe, and borrow only for what lasts.`);
      if (s.mood < -8) body.push('I know the country is impatient. It has every right to be. I am impatient too.');
      const LT = G.livetalk;
      if (LT && (await Promise.race([LT.probe(), new Promise((r) => setTimeout(() => r(false), 1500))]))) {
        const facts = `approval ${Math.round(s.approval ?? 50)}, mood ${Math.round(s.mood || 0)}, bread ${Number(s.bread || 2.6).toFixed(2)}, the bill ${s.bill?.title || 'none'}, priority ${picks.priority}, abroad ${picks.foreign}, tone ${picks.tone}`;
        const r = await LT.line({ name: H, id: 'sotu' }, `Write three sentences for the middle of the State of the Union address by the ${HT(G)}, ${H}, from these facts: ${facts}. Plain, strong, specific. No headings, no quotation marks.`, '', null, 0, 260, true);
        if (r?.live && r.text) body.push(...r.text.split(/(?<=[.!?])\s+/).filter((x) => x.length > 20).slice(0, 3));
      }
      lines.splice(2, 0, ...body);
    } catch (x) { /* the written address stands */ }
    let score = 0, heckles = 0, applause = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      bus.emit('bark', { name: H, text: line, why: 'ceremony' });
      if (L.head) L.head.speak?.(4);
      { const sh = SOTU_SHOTS()[(i + 1) % 6]; shotAt(G, sh.pos, sh.look, sh.fov); }
      const react = reaction(G, Math.min(i, 4), picks);
      if (react.d > 0) { L.applaud = 2.5; clapAll(L, 1); try { snd.applause?.(0.9); } catch (x) { /* */ } }
      else { try { snd.murmur?.(0.7); } catch (x) { /* */ } }
      const ch = head ? [{ t: i === lines.length - 1 ? 'Step back from the rostrum' : 'Go on' }] : [{ t: 'Applaud' }, { t: 'Stay seated' }, { t: isMember(G) || isCabinet(G) ? 'Heckle' : 'Mutter from the gallery' }];
      const r = await ui.say({ name: H, role: HT(G) + ' \u00b7 the State of the Union', line: '\u201c' + line + '\u201d\n\n' + react.text, choices: ch });
      if (!head) {
        if (r === 0) { applause++; L.applaud = 3; clapAll(L, 1); }
        if (r === 2) { heckles++; bus.emit('bark', { name: youName(G), text: isMember(G) ? 'That is not what the country asked for!' : 'Shame!', why: 'ceremony' }); }
      }
      score += react.d;
    }
    ui.endTalk();
    L.applaud = 9; clapAll(L, 1); try { snd.applause?.(1.8); snd.cheer?.(1.4); } catch (x) { /* */ }
    shotAt(G, SOTU_SHOTS()[0].pos, SOTU_SHOTS()[0].look, 64);   // the chamber on its feet, from the back of the gallery
    await new Promise((r) => setTimeout(r, 4200));
    bus.emit('sfx', 'gavel');
    unshot(G); letterbox(false); try { snd.stop?.(6); } catch (x) { /* */ }
    const tone = score + applause * 0.25 - heckles * 0.3;
    if (head) {
      C.nudge('approval', clamp(1.2 + tone, -2.5, 4), 0, 100);
      if (s.whip && !s.whip.result) CS(G).whipBoost = { day: s.day, v: picks.priority === 'bill' ? 2 : 1 };
      C.wire(H + ' delivers the State of the Union: ' + headline(picks) + '.', 'The Republic Record');
      C.wire(headline(picks) + ': the chamber ' + (tone > 1 ? 'rose more than once' : 'listened politely') + '.', 'The Wire');
      C.log('You delivered the State of the Union from the rostrum: ' + headline(picks) + '.', 'ceremony');
    } else {
      C.wire(H + ' delivers the State of the Union: ' + headline(picks) + '.', 'The Republic Record');
      if (applause >= 3) C.nudge('standing', 0.6, 0, 100);
      if (heckles) { C.nudge('standing', -0.4 * heckles, 0, 100); C.wire(youName(G) + ' heckles the ' + HT(G) + ' during the State of the Union.', 'The Wire'); }
      C.log('You attended the State of the Union' + (applause ? ', applauding ' + applause + ' time' + (applause > 1 ? 's' : '') : '') + (heckles ? ', and heckled ' + heckles + ' time' + (heckles > 1 ? 's' : '') : '') + '.', 'ceremony');
    }
    e.seq = 2;
    await ui.say({ name: 'The Speaker', role: 'The joint session', line: 'The joint session is dissolved. The Members rise, and the chamber empties slowly into the halls.', choices: [{ t: 'Leave the chamber' }] });
    ui.endTalk();
  } catch (er) { console.warn('sotu', er); G.errors?.push('sotu: ' + (er?.stack || er)); unshot(G); letterbox(false); try { e._snd?.stop?.(1); } catch (x) { /* */ } e.seq = 2; }
}

// ================================================================== STATE BALL
function stageBall(G, e) {
  const L = newStage(), used = new Set();
  const guests = pool(G, ['senator', 'member', 'cabinet', 'justice', 'envoy', 'public', 'tourist', 'staff'], 30, used);
  const K = 6;
  for (let k = 0; k < K; k++) { const a = (k / K) * Math.PI * 2 + 0.3; L.knots = L.knots || []; L.knots.push({ x: Math.sin(a) * 6.2, z: Math.cos(a) * 6.2 }); }
  guests.forEach((n, i) => {
    const k = L.knots[i % K], j = Math.floor(i / K), a = (j / 5) * Math.PI * 2 + i;
    const x = k.x + Math.sin(a) * 0.95, z = k.z + Math.cos(a) * 0.95;
    place(G, L, n, { type: 'spot', key: 'cer:ball' + i, x, y: Y, z, yaw: Math.atan2(k.x - x, k.z - z) });
  });
  L.guests = guests;
  const officers = ['Captain Visser', 'Lieutenant Harlow', 'Commander Brandt', 'Major Okafor'];
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; spawnExtra(G, L, { id: 'cer:officer:' + e.id + ':' + i, name: officers[i], title: 'Officer of the Guard', role: 'guard', seed: 6100 + i, p: { name: officers[i], bg: i % 2 ? 'Army officer, decorated veteran' : 'Navy officer, served aboard the fleet', role: 'officer' } }, { type: 'spot', key: 'cer:off' + i, x: Math.sin(a) * 10.5, y: Y, z: Math.cos(a) * 10.5, yaw: a + Math.PI }); }
  L.head = headFigure(G, L, { x: 0, y: Y, z: -8.5, yaw: 0 }, 'ball' + e.id);
  for (const [x, z] of [[0, 0], [6, 6], [-6, 6], [6, -6], [-6, -6]]) { const l = new THREE.PointLight(0xffc27a, 60, 26, 1.6); l.position.set(x, Y + 7.5, z); G.scene.add(l); L.props.push(l); }
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.8 })); top.position.y = 1.0; table.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0x4a2f1c })); leg.position.y = 0.5; table.add(leg);
  for (let i = 0; i < 9; i++) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xf3e3a0, transparent: true, opacity: 0.8 })); const a = i * 0.7; gl.position.set(Math.sin(a) * 0.55, 1.11, Math.cos(a) * 0.55); table.add(gl); }
  table.position.set(7.8, Y, -2.5); G.scene.add(table); L.props.push(table);
  L.playerAt = G.isHead ? { x: 0, y: Y, z: -7.0, yaw: 0 } : { x: 0, y: Y, z: 8.8, yaw: Math.PI };
  live.set(e.id, L);
  return L;
}

async function ballSequence(G, e) {
  const ui = G.ui;
  if (e.seq) return; e.seq = 2;
  bus.emit('sfx', 'record');
  await ui.say({ name: 'The Master of Ceremonies', role: e.title, line: 'The Rotunda is lit gold under the dome. The orchestra strikes up a waltz, and the guests turn as ' + (G.isHead ? 'you are announced' : HT(G) + ' ' + headName(G) + ' is announced') + '.', choices: [{ t: 'Go in' }] });
  ui.endTalk();
  ui.toast('Mingle: speak to any guest, or step to the ball and use it for the toast, a private word or a dance.', '', 5500);
}

function guestKind(n) { return ({ senator: 'Senator', member: 'Member of Congress', cabinet: 'Cabinet officer', justice: 'Justice of the High Court', envoy: 'Envoy', press: 'Of the press' })[n.role] || 'Guest'; }
function nearestGuest(G, L, r) {
  const pp = G.player?.body?.pos; if (!pp || !L) return null; let best = null, bd = r;
  for (const n of L.guests || []) { const d = Math.hypot(n.pos.x - pp.x, n.pos.z - pp.z); if (d < bd) { bd = d; best = n; } }
  return best;
}
async function ballMenu(G, e) {
  const ui = G.ui, C = G.career, L = live.get(e.id), H = headName(G);
  const near = nearestGuest(G, L, 7);
  const ch = [];
  if (G.isHead) ch.push({ t: e.toasted ? 'Raise your glass again' : 'Propose the toast', k: 'toast' });
  else ch.push({ t: 'Raise your glass to the toast', k: 'toast' });
  if (near) ch.push({ t: 'A private word with ' + near.name, k: 'word' });
  ch.push({ t: 'Listen to the talk around you', k: 'listen' });
  ch.push({ t: 'Dance', k: 'dance' });
  ch.push({ t: 'Leave the ball' });
  const i = await ui.say({ name: e.title, role: 'The Rotunda \u00b7 evening', line: (L?.guests?.length || 0) + ' guests are here: legislators, the Cabinet, envoys, officers, benefactors and their spouses, in evening dress and dress uniform.', choices: ch });
  ui.endTalk();
  const k = ch[i]?.k;
  if (k === 'toast') {
    bus.emit('sfx', 'chime');
    if (G.isHead && !e.toasted) {
      const t = await ui.say({ name: 'The toast', role: 'Your glass raised', line: 'The room falls quiet and every glass comes up. What do you toast?', choices: [{ t: 'The Republic, and those who serve it' }, { t: 'Our guests from abroad, and peace between us' }, { t: 'The veterans in this room' }] });
      ui.endTalk(); e.toasted = 1;
      C.nudge('approval', t === 2 ? 1.2 : 0.8, 0, 100);
      for (const n of L?.guests || []) if (n.id != null) C.bumpRel?.(n.id, t === 1 && n.role === 'envoy' ? 4 : 2);
      C.wire(youName(G) + ' hosts ' + low(e.title) + ': ' + (['a toast to the Republic', 'a toast to the foreign guests', 'a toast to the veterans'][t] || 'a toast') + '.', 'The Wire');
    } else if (!G.isHead) {
      for (const n of L?.guests || []) if (n.id != null) C.bumpRel?.(n.id, 1);
      C.nudge('standing', 0.4, 0, 100);
      C.log('You raised your glass to ' + HT(G) + ' ' + H + '\u2019s toast at ' + low(e.title) + '.', 'ceremony');
      await ui.say({ name: HT(G) + ' ' + H, role: 'The toast', line: '\u201cTo the Republic, and to all who serve it, in this room and far from it.\u201d The glasses rise.', choices: [{ t: 'Drink' }] }); ui.endTalk();
    }
    if (L) { L.applaud = 3; clapAll(L, 1); }
  }
  if (k === 'word' && near) {
    const r0 = rng('side:' + near.name + C.s.day)();
    const lines = [near.name + ' turns from the knot of guests with a glass in hand. \u201cA fine evening. Better music than last year.\u201d', near.name + ' lowers their voice. \u201cBetween us, there are three votes in this room that nobody has counted yet.\u201d', near.name + ' smiles. \u201cI was hoping to catch you away from the floor. It is easier to talk here.\u201d'];
    const r = await ui.say({ name: near.name, role: near.title || guestKind(near), line: lines[Math.floor(r0 * lines.length)], choices: [{ t: 'Speak warmly of their work' }, { t: 'Ask what they make of the government' }, { t: 'Excuse yourself' }] });
    ui.endTalk();
    if (r !== 2 && r != null) { if (near.id != null) C.bumpRel?.(near.id, r === 0 ? 3 : 1); C.nudge('standing', 0.3, 0, 100); e.words = (e.words || 0) + 1; }
  }
  if (k === 'listen') {
    const gs = (L?.guests || []).slice(0, 3).map((n) => n.name);
    await ui.say({ name: 'The Rotunda', role: 'Overheard', line: (gs[0] || 'A senator') + ' is telling ' + (gs[1] || 'an envoy') + ' that the vote next week will be closer than the whips say. ' + (gs[2] || 'A benefactor') + ' laughs too loudly at something an officer said.', choices: [{ t: 'Move on' }] }); ui.endTalk();
  }
  if (k === 'dance') {
    bus.emit('sfx', 'record');
    const p = near || (L?.guests || [])[0];
    if (p?.id != null) C.bumpRel?.(p.id, 2);
    C.nudge('mood', 2, -100, 100);
    await ui.say({ name: 'The waltz', role: 'The Rotunda', line: (p ? p.name : 'A guest') + ' takes the floor with you. The orchestra plays the old waltz, and for three minutes nobody talks politics.', choices: [{ t: 'Bow and step back' }] }); ui.endTalk();
  }
}

// ================================================================== MILITARY PARADE
// the reviewing stand: built once for the world, its solids switched on only while a parade lasts
const stands = new WeakMap();
function standColliders(G, on) {
  let cols = stands.get(G.phys);
  if (!cols) { cols = PP.standBoxes().filter((q) => q.solid).map((q) => G.phys.addBox(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, q.part === 'deck' || q.part === 'step' ? 'floor' : 'bench')); stands.set(G.phys, cols); }
  for (const c of cols) c.on = on;
}
function standMesh() {
  const m = (color, roughness = 0.75, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const wood = m(0x6b4528), dark = m(0x3f2a18), red = m(0x8e1f2d, 0.85), gold = m(0xd9b657, 0.3, 0.8), cloth = m(0xefe6cf, 0.9);
  const mats = { deck: m(0x8a6a48), step: m(0x8a6a48), bench: wood, back: wood, leg: dark, rail: gold, post: dark, bunting: red, trim: gold, wall: red, side: dark, pillar: dark, canopy: cloth };
  const g = new THREE.Group(); g.name = 'parade-stand';
  for (const q of PP.standBoxes()) {
    if (q.part === 'block') continue;   // solid only, not seen
    const b = new THREE.Mesh(new THREE.BoxGeometry(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0), mats[q.part]);
    b.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); b.castShadow = true; b.receiveShadow = true; g.add(b);
  }
  return g;
}

// a named citizen's own face and figure (a copy), the sex their name goes by
const faceOf = (c) => { const l = Array.isArray(c.look) ? c.look.slice() : randomLook(hashStr('cit:' + c.name) % 100000); fitLook(l, c.name); return l; };
const roster = (G) => { ensureWorldCitizens(G); return G.seed.npcs || []; };
const taken = (G) => new Set([youName(G), headNpcName(G), ...(G.cast?.list || []).map((n) => n.name)]);

function stageParade(G, e) {
  const L = newStage(), used = new Set();
  const key = 'parade:' + e.id + ':';
  const npcs = roster(G), M = militaryOf(G), busy = taken(G);
  // ---- the column
  const cols = [];
  PP.column(npcs, M.people, { exclude: busy, key }).forEach((m, i) => {
    const u = PP.UNITS[m.unit], start = { x: PP.marchX(PP.START, m.off), y: PP.ROAD_Y, z: m.z };
    let look = faceOf(m.citizen), title;
    if (m.cadet) {
      look = PP.cadetFields(look, ACADEMIES[m.cadet]); look[30] = m.cadet === 'college' ? 1 : 2;
      if (m.cadet === 'college') look = RB.dress(look, 'army', RB.cadetRack(G.career.s.day, hashStr(m.name) % 100000));
      title = (m.cadet === 'college' ? 'Cadet, the Military College' : 'Midshipman, the Naval Academy');
    } else {
      look = dressLook(look, m.rec, m.citizen.age || m.rec.age, 'dress');   // JAP-83: the parade in Army Dress
      title = titled(m.rec) + (m.unit === 0 ? ', Parade Commander' : '');
    }
    const n = spawnExtra(G, L, { id: 'cer:march:' + e.id + ':' + i, name: m.name, title, role: 'public', seed: hashStr(key + m.name) % 90000 + 1000, look, party: 'IND', tie: 0x1a1a22 }, { type: 'spot', key: 'cer:march' + i, ...start, yaw: Math.PI / 2 });
    if (!n) return;
    n._cerMarch = 1; n.dressLock = 1; n.noTalk = true; n.doing = 'marching in the parade, ' + u.name.replace(/^The /, 'the ');
    n.state = 'drill'; n.drill = (f) => marchStep(L, f);
    cols.push({ n, ...m });
  });
  L.marchers = cols;
  PP.UNITS.forEach((u, k) => { if (!u.color) return; const m = cols.find((c) => c.unit === k && c.rank === 0 && c.file === 1); if (!m) return; const b = banner(u.name.replace(/^The /, ''), u.color); G.scene.add(b); L.props.push(b); m.holds = b; });
  // ---- the crowd on the pavements: whoever of the town is at hand, the rest named citizens of the roster
  const spots = PP.crowdSpots(), crowd = pool(G, ['town', 'worker', 'tourist', 'public', 'wander'], 12, used);
  crowd.forEach((n, i) => { used.add(n); place(G, L, n, { type: 'spot', key: 'cer:crowd' + i, ...spots[i] }); });
  const onHand = new Set([...taken(G), ...cols.map((m) => m.name)]);
  const fill = PP.pickCitizens(npcs, spots.length - crowd.length + 24, { key: key + 'crowd', exclude: onHand });
  let fi = 0;
  const citizen = (g, role = 'town') => { const c = fill[fi]; if (!c) return null; const i = fi++; return spawnExtra(G, L, { id: 'cer:cit:' + e.id + ':' + i, name: c.name, title: c.title || c.role || 'Citizen', role, look: faceOf(c), seed: hashStr(key + c.name) % 90000 + 1000 }, g); };
  for (let i = crowd.length; i < spots.length; i++) { const n = citizen({ type: 'spot', key: 'cer:cheer' + i, ...spots[i] }); if (n) crowd.push(n); }
  crowd.forEach((n, i) => { n.cheer = i % 3 === 0 ? 'wave' : i % 3 === 1 ? 'clap' : null; });
  L.crowd = crowd;
  // ---- the reviewing stand and its benches
  const stand = standMesh(); G.scene.add(stand); L.props.push(stand);
  standColliders(G, true);
  const seats = PP.standSeats();
  (G.extraSeats ||= []).push(...seats);
  const digs = pool(G, ['senator', 'cabinet', 'member'], 6, used); digs.forEach((n) => used.add(n));
  const headHere = !G.isHead, S = PP.seating(seats, { guests: digs.length, public: 36, hasHead: headHere, key });
  const sit = (s, tag) => ({ type: 'seat', key: 'cer:' + tag + ':' + s.id, seat: s, x: s.x, y: s.foot, z: s.z, yaw: s.yaw });
  S.vip.forEach((s, i) => place(G, L, digs[i], sit(s, 'vip')));
  for (const s of S.public) if (!citizen(sit(s, 'pub'))) break;
  L.head = S.head ? headFigure(G, L, sit(S.head, 'head'), 'parade' + e.id) : null;
  L.seats = seats; L.yourSeat = S.you;
  L.progress = PP.START; L.speed = 1.25; L.cheers = 0; L.cheerT = 5;
  L.playerAt = PP.beforeSeat(S.you);
  G.traffic && (G.traffic.closed = { x0: PP.ROUTE.x0 - 8, x1: PP.ROUTE.x1 + 8, z0: -7, z1: 7 });
  L.close = () => {
    const P = G.player;
    if (P && seats.includes(P.seat)) P.stand();
    const p = P?.body?.pos, st = PP.STAND;
    if (p && p.x > st.x0 - 0.5 && p.x < st.x1 + 0.5 && p.z > st.z0 - 0.5 && p.z < st.z1 + 0.5 && p.y < 2) P.place(st.cx, PP.WALK_Y, st.z0 - 1, P.yaw);
    for (const n of G.cast?.list || []) if (seats.includes(n.seat)) { n.seat.taken = null; n.seat = null; if (n.state === 'sit') n.state = 'idle'; }
    G.extraSeats = (G.extraSeats || []).filter((q) => !seats.includes(q));
    standColliders(G, false);
    if (G.traffic) G.traffic.closed = null;
  };
  live.set(e.id, L);
  return L;
}

// one marcher's frame (npc.js calls it for a figure at drill): in file, in step, eyes right at the stand
function marchStep(L, n) {
  const m = L.marchers.find((q) => q.n === n); if (!m) return;
  const x = PP.marchX(L.progress, m.off);
  n.pos.set(x, PP.ROAD_Y, m.z); n.yaw = Math.PI / 2;
  n.vel.set(L.speed, 0, 0);
  if (n.anim) n.anim.phase = ((L.progress / 1.4) % 1 + 1) % 1;
  if (n.goal) { n.goal.x = x; n.goal.z = m.z; }
  const passing = Math.abs(x - PP.STAND.cx) < 8, officer = m.rec?.track === 'off';
  n.ctx.salute = passing && officer ? 1 : 0;
  if (passing && !officer && m.file !== 3) n.ctx.look = n.lookV.set(x + 2.5, 1.6, m.z + 4);
  if (m.holds) { m.holds.position.set(x, PP.ROAD_Y, m.z); m.holds.rotation.y = Math.PI / 2; }
  if (m.rec?.track === 'enl' && n.rig) sew(n.rig, m.rec);
}

const CHEERS = ['Hurrah!', 'Here they come!', 'Look at the cadets!', 'God save the Republic!'];
function marchTick(G, L, dt) {
  if (L.seats) PP.fitSeats(L.seats, G.player);
  L.progress += L.speed * dt;
  L.cheerT -= dt;
  if (L.cheerT <= 0 && L.crowd.length) {
    const k = hashStr('cheer:' + (G.career.s.day) + ':' + L.cheers++);
    L.cheerT = 6 + (k % 500) / 100;
    bus.emit('bark', { name: L.crowd[k % L.crowd.length].name, text: CHEERS[(k >>> 9) % CHEERS.length], why: 'parade' });
  }
}

async function paradeSequence(G, e) {
  const ui = G.ui, L = live.get(e.id), C = G.career;
  if (!L || e.seq) return; e.seq = 1;
  bus.emit('sfx', 'strike');
  const head = !!G.isHead;
  const ch = head ? [{ t: 'Take the salute' }, { t: 'Review the columns as they pass' }, { t: 'Step down' }] : [{ t: 'Cheer the columns' }, { t: 'Stand to attention' }, { t: 'Step back into the crowd' }];
  const i = await ui.say({ name: e.title, role: head ? 'The reviewing stand \u00b7 Capital Avenue' : 'The Capital Avenue', line: 'The drums come up the avenue. The colour guard leads, then the Navy and Army veterans, then the cadets of the Military College and the midshipmen of the Naval Academy, banners high. The crowd on both sidewalks is cheering.', choices: ch });
  ui.endTalk();
  if (i === 0 || i === 1) {
    if (head) { try { if (G.player) G.player.saluteT = 6; } catch (er) { } C.nudge('approval', 1.0, 0, 100); C.wire(youName(G) + ' takes the salute at ' + low(e.title) + ' on the Capital Avenue.', 'The Republic Record'); }
    else { C.nudge('mood', 2, -100, 100); if (i === 0) bus.emit('bark', { name: youName(G), text: 'Hurrah!', why: 'parade' }); C.wire(low(e.title) + ' marches down the Capital Avenue before cheering crowds.', 'The Wire'); }
    for (const n of L.crowd) n.cheer = 'wave';
    e.reviewed = true;
  }
  unshot(G);
  e.seq = 2;
}

// ================================================================== camera and walking
function shotAt(G, pos, look, fov = 50) { try { G.camRig._resume = G.camRig._resume || 'third'; G.camRig.setShot({ pos: new THREE.Vector3(pos.x, pos.y, pos.z), look: new THREE.Vector3(look.x, look.y, look.z), fov }, 1.0); } catch (e) { } }
function unshot(G) { try { if (G.camRig?.mode === 'shot') G.camRig.clearShot(0.8); } catch (e) { } }
async function walkTo(G, to) {
  const P = G.player; if (!P) return;
  const from = P.body.pos.clone(), steps = 24;
  for (let i = 1; i <= steps; i++) { const t = i / steps; P.place(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, 0); await new Promise((r) => setTimeout(r, 70)); }
}

// regalia.js drops a figure's geometry to rebuild it in uniform, and the rebuild can be deferred by the frame's build
// budget, which leaves the mesh with no geometry for the renderer. Put a geometry back on any such figure.
// the cast builds figures a couple per frame, nearest the camera first, and hides anyone past its draw distance. A
// staged gathering must be seen whole at once, so every staged figure is built here and kept shown while it lasts.
function forceFigures(G) {
  const cast = G.cast; if (!cast || !G.ceremony) return;
  const L = live.get(G.ceremony.id); if (!L) return;
  const cam = G.camRig?.cam?.position;
  for (const n of [...L.held, ...L.extras]) {
    if (!n || n.state === 'gone') continue;
    try {
      if (!n.rig) { const save = cast.builds; cast.builds = 0; n.ensureRig(); cast.builds = save; }
      if (n.rig && !n.rig.mesh.geometry) { const k = (n.geos || []).findIndex((g) => g); if (k >= 0) { n.rig.mesh.geometry = n.geos[k]; n.lvl = k; } }
      const d = cam ? Math.hypot(n.pos.x - cam.x, n.pos.z - cam.z) : 0;
      if (d < 140) n.show(true);
    } catch (e) { }
  }
}

function repairRigs(G) {
  const cast = G.cast; if (!cast) return;
  for (const n of cast.list) {
    if (!n.rig || n.rig.mesh.geometry || n.state === 'gone') continue;
    try {
      const l = n.lvl >= 0 ? n.lvl : 2;
      if (n.geos?.[l]) { n.rig.mesh.geometry = n.geos[l]; continue; }
      const save = cast.builds; cast.builds = 0; n.lvl = -1; n.setLevel(l); cast.builds = save;
      if (!n.rig.mesh.geometry) { const k = (n.geos || []).findIndex((g) => g); if (k >= 0) { n.rig.mesh.geometry = n.geos[k]; n.lvl = k; } }
    } catch (e) { }
  }
}

// put the camera where the gathering can be seen
function frameView(G, e) {
  try {
    const c = G.camRig; if (!c) return;
    if (e.kind === 'sotu') { shotAt(G, { x: 2, y: YP + 5.2, z: 40.5 }, { x: 2, y: YP + 1.6, z: 57 }, 58); return; }
    if (e.kind === 'parade') { if ((e.seq | 0) < 2) shotAt(G, { x: PP.STAND.x1 + 5, y: 3.4, z: -1.5 }, { x: PP.STAND.cx - 2, y: 1.2, z: 6 }, 55); else unshot(G); return; }
    else { c.yaw = 0.35; c.pitch = 0.16; }
    c.pivotInit = false;
  } catch (er) { }
}

// ================================================================== lifecycle
function flags(G, e) {
  if (!e) { G.ceremony = null; G.formalEvent = null; G.parade = null; return; }
  G.ceremony = { id: e.id, kind: e.kind, title: e.title };
  G.formalEvent = { id: e.id, kind: e.kind, title: e.title };
  G.parade = e.kind === 'parade' ? { id: e.id, title: e.title } : null;
}

function begin(G, e, restage = false) {
  e.state = 'on'; e.seq = 0; e.auto = 0;
  try { if (e.kind === 'sotu') stageSotu(G, e); else if (e.kind === 'ball') stageBall(G, e); else stageParade(G, e); }
  catch (err) { console.warn('ceremony stage', err); G.errors?.push('ceremony: ' + (err?.stack || err)); if (!live.has(e.id)) live.set(e.id, newStage()); }
  flags(G, e);
  try { dressCrowd(G); } catch (er) { }
  repairRigs(G);
  forceFigures(G);
  const v = VENUE[e.kind];
  if (!restage) bus.emit('notify', { from: 'The ceremonies of state', text: e.title + ' is beginning at ' + v.where + '. ' + roleNote(G, e) });
  if (e.kind === 'parade' && !restage) G.career.wire?.(e.title + ' steps off down the Capital Avenue.', 'The Wire');
  invite(G, e);
  syncFeed(G);
}

async function invite(G, e) {
  if (e.invited) return;
  if (G.ui?.busy) { e.inviteLater = 1; return; }
  e.invited = 1;
  const v = VENUE[e.kind], ui = G.ui;
  const i = await ui.say({ name: 'An invitation', role: e.title, line: e.title + ' is under way at ' + v.where + '. ' + roleNote(G, e), choices: [{ t: 'Attend now' }, { t: 'Mark the way' }, { t: 'Not now' }] });
  ui.endTalk();
  if (i === 0) attend(G, e);
  if (i === 1) { G.waypoint = { x: v.at.x, y: v.at.y, z: v.at.z, label: e.title }; ui.toast('The way is marked.'); }
}

export function attend(G, e) {
  e ||= liveNow(G); if (!e) return false;
  if (e.state === 'planned') { e.from = mOf(G); begin(G, e); }
  const L = live.get(e.id), at = L?.playerAt || VENUE[e.kind].at;
  try { G.ui?.closeAll?.(); } catch (er) { }
  G.teleport(at.x, at.y, at.z, at.yaw ?? 0);
  // at the parade you are shown to your place on the bench (move to stand up and walk)
  if (e.kind === 'parade' && L?.yourSeat && !L.yourSeat.taken) G.player?.sitOn?.(L.yourSeat);
  frameView(G, e);
  e.attended = true;
  if (e.kind === 'ball' && !e.seq) ballSequence(G, e).catch((er) => console.warn(er));
  return true;
}

function finish(G, e) {
  const L = live.get(e.id);
  e.state = 'done';
  if (e.kind === 'sotu') CS(G).sotuYear = yearOf(e.day);
  if (L) { releaseAll(G, L); live.delete(e.id); }
  if (G.ceremony?.id === e.id) { flags(G, null); try { dressCrowd(G); } catch (er) { } try { if (e.seq) G.ui?.endTalk?.(); } catch (er) { } }
  unshot(G);
  if (!e.attended && G.isHead) { G.career.nudge?.('approval', -0.5, 0, 100); G.career.log?.('You did not attend ' + low(e.title) + '.', 'ceremony'); }
  else if (e.attended && e.kind === 'ball') G.career.log?.('You spent the evening at ' + low(e.title) + ' in the Rotunda' + (e.words ? ', and spoke privately with ' + e.words + ' guest' + (e.words > 1 ? 's' : '') : '') + '.', 'ceremony');
  if (e.kind === 'sotu' && !e.seq) G.career.wire?.('The State of the Union is delivered to the joint session by ' + headName(G) + ': ' + headline(npcPicks(G)) + '.', 'The Republic Record');
  syncFeed(G);
}

// ================================================================== venue scenes
function venueSceneFor(G, kind) {
  return async () => {
    const ui = G.ui, s = G.career.s;
    schedule(G);
    const on = CS(G).list.find((e) => e.kind === kind && e.state === 'on');
    const next = upcoming(G).find((e) => e.kind === kind);
    const ch = [];
    if (on) {
      if (kind === 'ball') ch.push({ t: 'Join the ball', k: 'ball' });
      else if (kind === 'sotu') ch.push({ t: G.isHead ? 'Deliver the State of the Union' : 'Follow the joint session', k: on.seq ? null : 'sotu' });
      else ch.push({ t: G.isHead ? 'Take the salute on the reviewing stand' : 'Watch the parade', k: 'parade' });
    }
    if (G.isHead && !on) ch.push({ t: kind === 'sotu' ? 'Call a joint session for the State of the Union' : kind === 'ball' ? 'Host a State Ball' : 'Call a Military Parade', k: 'call' });
    ch.push({ t: 'The ceremonies of state: what is coming', k: 'list' });
    ch.push({ t: 'Leave' });
    const i = await ui.say({ name: VENUE[kind].label, role: on ? on.title + ' \u00b7 under way' : 'The ceremonies of state', line: on ? on.title + ' is under way.' : next ? 'Nothing is on here now. Next: ' + next.title + ', ' + (next.day === s.day ? 'today' : dateOf(next.day).text) + ' at ' + hr(next.from) + '.' : 'Nothing is on here now.', choices: ch });
    ui.endTalk();
    const k = ch[i]?.k;
    if (k === 'sotu') { on.attended = true; sotuSequence(G, on); }
    if (k === 'ball') ballMenu(G, on).catch((er) => console.warn(er));
    if (k === 'parade') { on.attended = true; if (G.isHead) { const S = live.get(on.id)?.yourSeat; if (S) { const at = PP.beforeSeat(S); G.teleport(at.x, at.y, at.z, at.yaw); G.player?.sitOn?.(S); } } paradeSequence(G, on); }
    if (k === 'call') callFromDesk(G, kind);
    if (k === 'list') listSheet(G);
  };
}
function callFromDesk(G, kind) {
  const e = callCeremony(G, kind);
  G.career.wire?.(headName(G) + ' ' + (kind === 'ball' ? 'will host a State Ball' : kind === 'sotu' ? 'has called a joint session for the State of the Union' : 'has called a Military Parade') + ', ' + hr(e.from) + '.', 'The Wire');
  G.ui.toast(e.title + ' is called for ' + hr(e.from) + '. Invitations are going out.', 'gold', 5000);
  return e;
}

export function listSheet(G) {
  const ui = G.ui, s = G.career.s;
  ui.sheet((doc, done) => {
    const h = document.createElement('h2'); h.textContent = 'The ceremonies of state'; doc.append(h);
    const U = upcoming(G);
    if (!U.length) { const p = document.createElement('p'); p.textContent = 'Nothing is scheduled.'; doc.append(p); }
    for (const e of U) {
      const v = VENUE[e.kind], row = document.createElement('div'); row.className = 'item'; row.style.margin = '8px 0';
      row.textContent = (e.day === s.day ? 'Today' : dateOf(e.day).text) + ' \u00b7 ' + hr(e.from) + ' \u00b7 ' + e.title + ' \u00b7 ' + v.where + (e.state === 'on' ? ' \u00b7 under way' : '') + ' ';
      const b = document.createElement('button'); b.className = 'btn small'; b.textContent = e.state === 'on' ? 'Attend now' : 'Mark the way';
      b.onclick = () => { done(null); if (e.state === 'on') attend(G, e); else { G.waypoint = { x: v.at.x, y: v.at.y, z: v.at.z, label: e.title }; ui.toast('The way is marked.'); } };
      row.append(b); doc.append(row);
    }
  });
}

// the head of state's desk: call or review the ceremonies
export async function deskCeremonies(G) {
  const ui = G.ui;
  if (!G.isHead) { listSheet(G); return; }
  const on = liveNow(G), nx = upcoming(G).slice(0, 3).map((e) => e.title + ' (' + dateOf(e.day).short + ', ' + hr(e.from) + ')').join('; ');
  const ch = [];
  if (on) ch.push({ t: 'Attend ' + on.title, k: 'attend' });
  ch.push({ t: 'Call a joint session: the State of the Union', k: 'sotu' }, { t: 'Host a State Ball', k: 'ball' }, { t: 'Call a Military Parade', k: 'parade' }, { t: 'The calendar of ceremonies', k: 'list' }, { t: 'Back' });
  const i = await ui.say({ name: 'The ' + HT(G) + '\u2019s desk', role: 'The ceremonies of state', line: on ? on.title + ' is under way.' : nx ? 'Coming: ' + nx + '.' : 'Nothing is scheduled.', choices: ch });
  ui.endTalk();
  const k = ch[i]?.k;
  if (k === 'attend') attend(G, on);
  if (k === 'list') listSheet(G);
  if (KINDS[k]) callFromDesk(G, k);
}

function spotLabel(G, sp) {
  const on = CS(G).list.find((e) => e.kind === sp.cer && e.state === 'on');
  if (on) return sp.cer === 'sotu' ? on.title + ': ' + (G.isHead ? 'deliver the address' : 'join the joint session') : sp.cer === 'ball' ? on.title + ': join the ball' : on.title + ': ' + (G.isHead ? 'the reviewing stand' : 'watch the parade');
  return sp.label;
}

// ================================================================== start
export function startCeremonies(G) {
  schedule(G); syncFeed(G);
  const D = G.director;
  if (D?.spots) {
    D.spots.push(
      { kind: 'ceremony', cer: 'sotu', x: 2, y: Y + 0.9, z: 32.6, r: 3.4, label: 'The House chamber: the joint session' },
      { kind: 'ceremony', cer: 'sotu', x: 2, y: YP + 1, z: 50.6, r: 3.0, label: 'The well of the House: the joint session' },
      { kind: 'ceremony', cer: 'ball', x: 0, y: Y + 1, z: 7.5, r: 4.0, label: 'The Rotunda: the State Ball' },
      { kind: 'ceremony', cer: 'parade', x: PP.STAND.cx, y: ROUTE.y + 1, z: 6.4, r: 3.0, label: 'The reviewing stand on the Capital Avenue' },
    );
  }
  G.ceremonies = {
    upcoming: (d) => upcoming(G, d), today: () => todayList(G), live: () => liveNow(G), call: (k, o) => callCeremony(G, k, o), attend: (e) => attend(G, e),
    scene: (sp) => venueSceneFor(G, sp.cer || 'sotu')(), label: (sp) => spotLabel(G, sp), desk: () => deskCeremonies(G), list: () => listSheet(G),
    stage: (id) => live.get(id), start: (k) => { const e = callCeremony(G, k, { now: true }); if (e.state === 'planned') begin(G, e); return e; },
    end: () => { const e = liveNow(G); if (e) finish(G, e); },
  };
  bus.on('newday', () => { try { for (const e of CS(G).list) if (e.state === 'on') finish(G, e); schedule(G); syncFeed(G); } catch (er) { console.warn('ceremonies', er); } });
  let feedT = 0, dressT = 0;
  (G.tickers ||= []).push((dt) => {
    try {
      const s = G.career?.s; if (!s || !G.cast) return;
      const m = mOf(G), now = performance.now();
      for (const e of CS(G).list) {
        if (e.state === 'done') continue;
        if (e.day < s.day) { if (e.state === 'on') finish(G, e); else e.state = 'done'; continue; }
        if (e.day !== s.day) continue;
        if (e.state === 'planned' && m >= e.from - 30 && m < e.from && !e.warned) { e.warned = 1; const v = VENUE[e.kind]; bus.emit('notify', { from: 'The ceremonies of state', text: e.title + ' begins at ' + hr(e.from) + ' at ' + v.where + '. ' + roleNote(G, e) }); }
        if (e.state === 'planned' && m >= e.from && m < e.to && !liveNow(G)) begin(G, e);
        if (e.state === 'planned' && m >= e.to) { e.state = 'done'; continue; }
        if (e.state !== 'on') continue;
        // a parade saved while under way is put back on the avenue when the save is loaded
        if (e.kind === 'parade' && !live.has(e.id) && m < e.to) { e.invited = 1; begin(G, e, true); }
        if (e.inviteLater && !e.invited && !G.ui?.busy) { e.inviteLater = 0; invite(G, e); }
        const L = live.get(e.id);
        if (L) {
          const d = typeof dt === 'number' ? Math.min(0.1, dt) : 0.016;
          if (L.applaud > 0) { L.applaud -= d; if (L.applaud <= 0) clapAll(L, 0); }
          if (e.kind === 'parade') marchTick(G, L, d);
          const pp = G.player?.body?.pos;
          if (pp && !e.seq && !e.auto && !G.ui?.busy && e.kind === 'ball' && Math.hypot(pp.x, pp.z) < 11 && Math.abs(pp.y - Y) < 2) { e.auto = 1; e.attended = true; ballSequence(G, e).catch(() => { }); }
          if (pp && !e.seq && !e.auto && !G.ui?.busy && e.kind !== 'ball') {
            const v = VENUE[e.kind];
            const near = e.kind === 'sotu' ? (pp.z > 26 && pp.z < 62 && pp.x > -22 && pp.x < 26 && pp.y < 5) : Math.hypot(pp.x - v.x, pp.z - v.z) < 10;
            if (near) { e.auto = 1; e.attended = true; (e.kind === 'sotu' ? sotuSequence(G, e) : paradeSequence(G, e)).catch((er) => { console.warn(er); }); }
          }
        }
        if (m >= e.to) finish(G, e);
      }
      if (now - feedT > 3000) { feedT = now; syncFeed(G); }
      if (G.ceremony && now - dressT > 2500) { dressT = now; try { dressCrowd(G); } catch (er) { } }
      repairRigs(G);
      forceFigures(G);
    } catch (er) { if (!G._cerWarn) { G._cerWarn = 1; console.warn('ceremonies', er); G.errors?.push('ceremonies: ' + (er?.stack || er)); } }
  });
}
export const runSotu = (G, e) => sotuSequence(G, e);   // the address on demand (the desk and tests)
