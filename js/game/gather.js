// Gatherings: people in one place at one time because they chose to come. A party you host, the district supper on
// Saturday evening, the Sunday meeting at the parish. Nobody is scripted: each guest decides whether to come by how
// they feel about the host and their own nature, arrives when they arrive, stands in a knot with whoever is there and
// talks (chatter.js gives every knot its own live conversation), and leaves when they have had enough. Nothing is a
// mission: walk about, listen, talk to whom you like, or say the wrong thing to someone.
import { welcome as HHw } from './household.js';
import { rng, clamp, bus, el, fmtTime, dateOf } from '../util.js';

const HOST_COST = 6;   // food and drink, a head
const hr = (m) => fmtTime(Math.round(m));
const mOf = (G) => ((G.clock.minute % 1440) + 1440) % 1440;

function gs(G) { const s = G.career.s; s.gatherings ||= []; return s.gatherings; }

// the places a gathering can be: your home, any shop you own, and the town's public rooms
export function venues(G) {
  const PL = G.cast?.B?.places || { shops: [] }, N = G.cast?.B?.nodes, out = [], B = G.career.s.biz?.shops || {};
  const at = (sh, inside) => { const q = N?.get(inside ? sh.i : String(sh.p).replace(/:p$/, ':o')); return q ? { x: q.x, y: q.y, z: q.z } : null; };
  const home = G.city?.homeBed; if (home) out.push({ k: 'home', t: 'your home', x: home.x - 2.5, y: home.y, z: home.z, mine: true });
  for (const sh of PL.shops) {
    const owned = Object.values(B).some((x) => x.kind === sh.kind && x.name === sh.name);
    if (owned || ['cafe', 'union', 'hotel', 'townhall'].includes(sh.kind)) { const p = at(sh, true) || at(sh, false); if (p) out.push({ k: 'shop:' + sh.kind + ':' + sh.name, t: sh.name, ...p, mine: owned, shop: sh }); }
  }
  return out;
}
const placeOf = (G, kind) => { const PL = G.cast?.B?.places || { shops: [] }, sh = PL.shops.find((x) => x.kind === kind), N = G.cast?.B?.nodes; if (!sh) return null; const q = N?.get(sh.i) || N?.get(String(sh.p).replace(/:p$/, ':o')); return q ? { x: q.x, y: q.y, z: q.z, t: sh.name } : null; };

// whether someone comes: how they feel about you, how sociable they are, and whether they are free
function comes(G, n, g) {
  const C = G.career, id = n.id, rel = id != null ? C.rel(id)?.[0] ?? 0 : 0, tr = n.p?.traits || {}, r = rng('rsvp:' + g.id + ':' + (n.id ?? n.name))();
  const o = clamp(0.3 + (g.where === 'your home' ? HHw(G) : 0) + rel / 160 + ((tr.warmth ?? tr.openness ?? 50) - 50) / 250 + (g.public ? 0.15 : 0) + ((C.s.approval ?? 50) - 50) / 400, 0.05, 0.95);
  const why = ['has a family supper that night', 'is working late', 'does not much like a crowd', 'is not feeling well', 'has another invitation', 'will not be seen at your table, not yet'];
  return r < o ? { yes: true } : { yes: false, why: why[Math.floor(r * 97) % (rel < -10 ? why.length : why.length - 1)] };
}

// rings of people round a point: one knot of up to five per ring, the rings spread about the room
function rings(G, g, count) {
  const cast = G.cast, out = [], per = 5;
  for (let r = 0; r < Math.ceil(count / per); r++) {
    const a = r * 2.39 + (g.x * 0.13), d = r ? 2.2 + r * 0.5 : 0;
    const k = { x: g.x + Math.sin(a) * d, y: g.y, z: g.z + Math.cos(a) * d, members: new Set(), speaker: null, t: 0 }; cast.knots.push(k);
    const n = Math.min(per, count - r * per);
    for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2 + r, x = k.x + Math.sin(an) * 0.8, z = k.z + Math.cos(an) * 0.8; out.push({ type: 'spot', key: `gat:${g.id}:${r}:${i}`, x, y: g.y, z, yaw: Math.atan2(k.x - x, k.z - z), knot: k }); }
  }
  return out;
}

// a gathering on the calendar
export function plan(G, o) {
  const s = G.career.s, g = { id: (s.gatId = (s.gatId || 0) + 1), kind: o.kind, title: o.title, where: o.where, x: o.x, y: o.y, z: o.z, day: o.day, from: o.from, to: o.to, host: o.host || null, public: !!o.public, invited: o.invited || [], answers: {}, came: [], state: 'planned' };
  gs(G).push(g); return g;
}

// the guests: people you know if you invited them, townspeople if it is a public evening
function guestPool(G, g) {
  const L = G.cast?.list || [];
  if (g.invited.length) return L.filter((n) => g.invited.includes(n.id ?? n.name));
  const town = L.filter((n) => n.wset === 'esopus' && n.p);
  if (g.kind === 'sunday') return town.filter((n) => ['consul', 'latin', 'kerk'].includes(n.p.creed || 'consul'));
  return town;
}

function begin(G, g) {
  g.state = 'on'; const pool = guestPool(G, g), r = rng('gat:' + g.id);
  const yes = pool.filter((n) => { const a = g.answers[n.id ?? n.name] ?? comes(G, n, g); g.answers[n.id ?? n.name] = a; return a.yes; }).slice(0, 18);
  const spots = rings(G, g, yes.length);
  // live guests hold actors (and through them the whole 3D world): kept off the save (not enumerable), rebuilt on load
  Object.defineProperty(g, 'live', { value: yes.map((n, i) => ({ n, spot: spots[i], at: g.from + Math.floor(r() * 35), leave: g.to - Math.floor(r() * 50), here: false })), writable: true, enumerable: false, configurable: true });
  const pp = G.player?.body?.pos, near = pp && Math.hypot(pp.x - g.x, pp.z - g.z) < 40;
  if (near || g.host === 'you') G.ui?.toast?.(`${g.title} has begun at ${g.where}.`, '', 4200);
}
function release(G, x) { if (x.here || x.sent) G.cast.summon(x.n, null); x.here = false; x.sent = false; }
function finish(G, g) {
  g.state = 'done'; for (const x of g.live || []) release(G, x);
  const came = (g.live || []).filter((x) => x.came).map((x) => x.n);
  g.came = came.map((n) => n.name);
  if (g.host === 'you') {
    const C = G.career; for (const n of came) if (n.id != null) C.bumpRel?.(n.id, 2);
    C.s.influence = (C.s.influence || 0) + Math.floor(came.length / 4);
    C.log(`Your party at ${g.where}: ${came.length ? came.map((n) => n.name).slice(0, 8).join(', ') + (came.length > 8 ? ` and ${came.length - 8} more` : '') + ' came' : 'nobody came'}.`, 'town');
    if (came.length >= 6) C.wire?.(`A full room at ${g.where}: ${G.seed.you?.name} hosts ${came.length} guests.`, 'The Esopus Courier');
  }
  g.live = null;
}

function tick(G) {
  const s = G.career.s, m = mOf(G);
  for (const g of gs(G)) {
    if (g.state === 'done') continue;
    if (g.day < s.day) { if (g.state === 'on') finish(G, g); else g.state = 'done'; continue; }
    if (g.day !== s.day) continue;
    if (g.state === 'planned' && m >= g.from) begin(G, g);
    if (g.state !== 'on') continue;
    if (!Array.isArray(g.live) || g.live.some((x) => !x?.n?.pos)) begin(G, g);   // a gathering saved while under way
    if (m >= g.to) { finish(G, g); continue; }
    const pp = G.player?.body?.pos;
    for (const x of g.live) {
      if (!x.sent && !x.gone && m >= x.at) { x.sent = true; x.came = true;
        const far = Math.hypot(x.n.pos.x - g.x, x.n.pos.z - g.z) > 70, unseen = !pp || Math.hypot(pp.x - g.x, pp.z - g.z) > 30;
        G.cast.summon(x.n, x.spot); if (far && unseen) try { x.n.placeAt(x.spot); x.n.show?.(true); } catch (e) { } }
      if (x.sent && !x.gone && m >= x.leave) { x.gone = true; release(G, x); }
    }
  }
  // keep the list short
  if (gs(G).length > 40) s.gatherings = gs(G).filter((g) => g.state !== 'done' || g.day >= s.day - 7);
}

// every week: the district supper on Saturday, the Sunday meeting at the parish
function weekly(G) {
  const s = G.career.s, D = dateOf(s.day);
  if (D.weekday === 'Saturday' && !gs(G).some((g) => g.kind === 'supper' && g.day === s.day)) {
    const p = placeOf(G, 'union') || placeOf(G, 'cafe'); if (p) plan(G, { kind: 'supper', title: 'The district supper', where: p.t, ...p, day: s.day, from: 18 * 60, to: 21 * 60 + 30, public: true });
  }
  if (D.weekday === 'Sunday' && !gs(G).some((g) => g.kind === 'sunday' && g.day === s.day)) {
    const p = placeOf(G, 'parish'); if (p) plan(G, { kind: 'sunday', title: 'The Sunday meeting of the Consular Rite', where: p.t, ...p, day: s.day, from: 10 * 60 + 30, to: 12 * 60, public: true });
  }
}

export function startGatherings(G) {
  bus.on('newday', () => { try { weekly(G); } catch (e) { console.warn('gatherings', e); } });
  try { weekly(G); } catch (e) { }
  let last = performance.now(); (G.tickers ||= []).push(() => { const t = performance.now(); if (t - last < 500) return; last = t; try { tick(G); } catch (e) { console.warn('gatherings', e); } });
}

// what is on: today's and the week's
export function upcoming(G) { const s = G.career.s; return gs(G).filter((g) => g.state !== 'done' && g.day >= s.day && g.day <= s.day + 7).sort((a, b) => a.day - b.day || a.from - b.from); }
export const nowAt = (G, kind) => gs(G).find((g) => g.state === 'on' && (!kind || g.kind === kind));

// the phone page: what is on, and a party of your own
let form = null;
export function gatheringsView(G, b, redraw) {
  const s = G.career.s, C = G.career, head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'Gatherings'), el('p', { style: { opacity: 0.8, fontSize: '13px' } }, 'Who comes is up to them. Walk in, listen to whoever is talking, and talk to whom you like.'));
  const U = upcoming(G);
  b.append(head('On the calendar'));
  if (!U.length) b.append(el('div', { style: { opacity: 0.7, fontSize: '13px' } }, 'Nothing this week yet. The district supper is on Saturday evenings and the Sunday meeting on Sunday mornings.'));
  for (const g of U) { const D = dateOf(g.day);
    b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${g.day === s.day ? 'Today' : D.weekday} \u00b7 ${hr(g.from)}\u2013${hr(g.to)}${g.state === 'on' ? ' \u00b7 \u25cf under way' : ''}`),
      el('div', { style: { fontWeight: 600 } }, g.title), el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, `At ${g.where}${g.host === 'you' ? ` \u00b7 you are the host \u00b7 ${Object.values(g.answers).filter((a) => a.yes).length} said yes, ${Object.values(g.answers).filter((a) => !a.yes).length} sent regrets` : ''}`),
      el('button', { class: 'btn small', style: { marginTop: '4px' }, onclick: () => { G.waypoint = { x: g.x, y: g.y, z: g.z, label: g.title }; G.ui.toast('The way is marked.'); } }, 'Mark the way'))); }
  // host
  b.append(head('Throw a party'));
  const V = venues(G), known = (G.cast?.list || []).filter((n) => n.id != null && n.p && n.role !== 'guard').map((n) => ({ n, rel: C.rel(n.id)?.[0] ?? 0 })).sort((a, c) => c.rel - a.rel).slice(0, 14);
  form ||= { v: V[0]?.k, when: 'tonight', pick: new Set(known.filter((x) => x.rel > 15).slice(0, 6).map((x) => x.n.id)), town: true };
  const vs = el('select', { onchange: () => { form.v = vs.value; } }, ...V.map((v) => el('option', { value: v.k }, cap(v.t) + (v.mine ? ' (yours)' : ''))));
  vs.value = form.v || V[0]?.k || '';
  const ws = el('select', { onchange: () => { form.when = ws.value; } }, el('option', { value: 'tonight' }, 'Tonight, seven to ten'), el('option', { value: 'tomorrow' }, 'Tomorrow, seven to ten'), el('option', { value: 'saturday' }, 'Saturday, eight to midnight'));
  ws.value = form.when;
  b.append(el('div', { style: { display: 'grid', gap: '6px' } }, el('label', null, 'Where ', vs), el('label', null, 'When ', ws)));
  b.append(el('div', { style: { fontSize: '12.5px', opacity: 0.8, margin: '8px 0 4px' } }, 'Who you ask (people you know, warmest first):'));
  for (const x of known) { const cb = el('input', { type: 'checkbox' }); cb.checked = form.pick.has(x.n.id); cb.onchange = () => { cb.checked ? form.pick.add(x.n.id) : form.pick.delete(x.n.id); };
    b.append(el('label', { style: { display: 'flex', gap: '8px', fontSize: '13px', padding: '2px 0' } }, cb, `${x.n.name}`, el('span', { style: { opacity: 0.6 } }, x.n.title || ''))); }
  const tcb = el('input', { type: 'checkbox' }); tcb.checked = form.town; tcb.onchange = () => { form.town = tcb.checked; };
  b.append(el('label', { style: { display: 'flex', gap: '8px', fontSize: '13px', padding: '2px 0' } }, tcb, 'And open the door to the street (anyone in Esopus may come)'));
  const n0 = form.pick.size + (form.town ? 10 : 0), cost = n0 * HOST_COST;
  b.append(el('button', { class: 'btn primary', style: { marginTop: '8px' }, onclick: () => { G.ui.toast(host(G, form)); form = null; redraw(); } }, `Send the invitations (about ${cost} for food and drink)`));
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function host(G, f) {
  const s = G.career.s, v = venues(G).find((x) => x.k === f.v); if (!v) return 'There is nowhere to have it.';
  const D = dateOf(s.day), add = f.when === 'tonight' ? 0 : f.when === 'tomorrow' ? 1 : ((5 - ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].indexOf(D.weekday)) + 7) % 7 || 7;
  const from = f.when === 'saturday' ? 20 * 60 : 19 * 60, to = f.when === 'saturday' ? 24 * 60 - 1 : 22 * 60;
  if (add === 0 && mOf(G) > from - 30) return 'Too late to ask anyone for tonight. Make it tomorrow.';
  const town = f.town ? (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.p).map((n) => n.id ?? n.name) : [];
  const invited = [...new Set([...f.pick, ...town])], cost = invited.length * HOST_COST;
  if ((s.cash || 0) < cost) return `Your purse is short: food and drink for that many is about ${cost}.`;
  s.cash -= cost;
  const g = plan(G, { kind: 'party', title: `${G.seed.you?.name || 'Your'}'s party`, where: v.t, x: v.x, y: v.y, z: v.z, day: s.day + add, from, to, host: 'you', invited, public: f.town });
  // answers come back over the next hour, each by their own lights
  const list = (G.cast?.list || []).filter((n) => f.pick.has(n.id));
  list.forEach((n, i) => setTimeout(() => { const a = comes(G, n, g); g.answers[n.id] = a; G.ui?.toast?.(a.yes ? `${n.name} will come.` : `${n.name} sends regrets: ${a.why}.`, '', 3200); }, 2500 + i * 2200));
  G.career.log(`You invited ${list.length} people${f.town ? ' and the street' : ''} to ${v.t}, ${add === 0 ? 'tonight' : add === 1 ? 'tomorrow' : 'on Saturday'}.`, 'town');
  return `Invitations out for ${add === 0 ? 'tonight' : add === 1 ? 'tomorrow' : 'Saturday'} at ${v.t}. Answers will come back.`;
}
