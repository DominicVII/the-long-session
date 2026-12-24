// Things worth buying: the furnishings and goods of your house on the canal. Each is sold in its own shop on Main Street,
// stands where you can see it once the carter has brought it, and is good for something: the news, a night's sleep,
// tomorrow's weather, the stars, the realms, the garden, a warmer welcome for your guests. Nothing here moves a vote.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G as FG } from '../world/furniture.js';
import { el, rng, bus, clamp } from '../util.js';
import * as CR from './craft.js';
import { HomeSet } from '../radio.js';
import { milestone as townNews } from './pulse.js';

const Y0 = 0.15, HOME = { x: 231, z: -31 };
// shop: the Main Street shop that sells it (its kind). use: what you can do with it at home, and where you stand to do it
export const GOODS = [
  { id: 'wireless', t: 'A wireless set', shop: 'iron', base: 140, what: 'A walnut cabinet with a glowing dial. The evening news and the League, read out to the room.', why: 'Hear the day\u2019s headlines and the latest League scores at home, and rest a little. Once a day.', use: 'Listen to the wireless', at: [241.35, -27.0, -Math.PI / 2], spot: [240.45, -27.0, 1.2], solid: [241.1, -27.4, 241.6, -26.6, 1.05] },
  { id: 'gramophone', t: 'A gramophone and six records', shop: 'courier', base: 110, what: 'A horn gramophone on its own cabinet, and six records from the Courier\u2019s back room.', why: 'Put a record on: a better mood and a little rest, once a day. Guests like a house with music.', use: 'Put a record on', at: [220.68, -32.9, Math.PI / 2], spot: [221.7, -32.9, 1.1], solid: [220.4, -33.2, 220.95, -32.6, 0.85] },
  { id: 'telescope', t: 'A brass telescope on a tripod', shop: 'chandlery', base: 95, what: 'A ship\u2019s brass glass on a wooden tripod, with a star atlas in the box.', why: 'On a clear night, learn the sky: a rule of the stars each night, kept in your craft book.', use: 'Look through the telescope', at: [235.0, -21.15, 0], spot: [235.0, -22.0, 1.0], solid: null },
  { id: 'globe', t: 'A globe of the world on a stand', shop: 'courier', base: 55, what: 'A globe on a turned stand, every realm coloured and named, with a gazetteer pasted inside the base.', why: 'Turn it to a realm and read how its people meet, what they hold sacred, and what not to do. One realm a day.', use: 'Turn the globe', at: [240.35, -22.7, 0], spot: [239.75, -23.35, 0.8], solid: null },
  { id: 'barometer', t: 'A barometer for the hall', shop: 'chandlery', base: 45, what: 'A banjo barometer in walnut: Rain, Change, Fair, and a thermometer below.', why: 'Each morning it tells you tomorrow\u2019s weather, so you can plan a party or a trip.', use: 'Tap the glass', at: [220.4, -23.4, Math.PI / 2], spot: [222.4, -23.4, 1.0], solid: null },
  { id: 'clock', t: 'A long-case clock', shop: 'iron', base: 160, what: 'A walnut long-case clock with a brass pendulum. It strikes the hours.', why: 'Strikes the hour whenever you are at home. A house with a clock is a house in order: guests notice.', use: null, at: [225.9, -20.4, Math.PI], spot: null, solid: [225.6, -20.8, 226.2, -20.4, 2.2] },
  { id: 'painting', t: 'A painting of the river at Esopus', shop: 'hotel', base: 180, what: 'Oils, in a gilt frame: the river at evening, a barge, the far bank. The hotel hangs local painters in its lobby, for sale.', why: 'Hangs in the dining room. The painter is paid, and guests talk about it.', use: 'Look at the painting a while', at: [223.5, -33.92, 0], spot: [223.5, -32.6, 1.0], solid: null },
  { id: 'featherbed', t: 'A feather bed and a quilt', shop: 'tailor', base: 120, what: 'A feather bed over the mattress, a patchwork quilt and a bolster, stitched to order.', why: 'Sleep at home and you wake rested and in better spirits.', use: null, at: [222.75, -38.95, 0], spot: null, solid: null },
  { id: 'flowers', t: 'Fresh flowers for the table', shop: 'grocer', base: 4, what: 'A bunch from the morning\u2019s market cart, in a glass vase on the dining table.', why: 'A brighter room for five days, and guests feel welcome. Then they wilt, and you buy more.', use: null, at: [225, -27.5, 0], spot: null, solid: null, fresh: 5 },
  { id: 'chess', t: 'A chess set and a games table', shop: 'cafe', base: 30, what: 'A walnut games table, a board and a boxwood set, from the café that plays every afternoon.', why: 'A neighbour drops by for a game whenever you sit down to it. Guests like a game.', use: 'Sit down to the chessboard', at: [238.0, -32.4, 0], spot: [238.0, -31.5, 1.0], solid: [237.6, -32.8, 238.4, -32.0, 0.8] },
  { id: 'bench', t: 'A garden bench', shop: 'iron', base: 40, what: 'A slatted bench with iron ends, set in the front garden facing the water.', why: 'Sit in the garden a while: a rest and a better mood, once a day. Better with roses.', use: 'Sit in the garden a while', at: [237.5, -16.6, 0], spot: [237.5, -16.0, 1.2], solid: [236.5, -16.9, 238.5, -16.3, 0.6], y: 0 },
  { id: 'roses', t: 'Rose bushes for the front garden', shop: 'market', base: 12, what: 'Seven bushes, red and white, planted along the front of the house.', why: 'The garden in bloom: the bench rests you more, and the street notices the house.', use: null, at: [236.5, -18.95, 0], spot: null, solid: null, y: 0 },
];
export const GOOD = Object.fromEntries(GOODS.map((g) => [g.id, g]));
const RANKS = ['A bare house', 'A comfortable house', 'A house worth visiting', 'The best-kept house on the canal'];
// the house's record, with anything an older save lacks filled in
const H = (s) => { const h = (s.home ||= {}); h.have ||= {}; h.used ||= {}; h.globe ||= []; h.rank ??= 0; return h; };
// ------------------------------------------------------------------ where you live: the housing ladder
// move: the cost of moving in. upkeep: rent or running costs, paid each morning. warmth: what guests make of it.
// slots: how many furnishings it holds (nothing you own is ever taken back). A save from before the ladder lives on the canal.
export const HOMES = [
  { id: 'room', t: 'A rented room', short: 'the rented room', move: 0, upkeep: 12, warmth: -0.04, slots: 3, mood: -0.12, rest: 0, what: 'A bed, a washstand and a landlady who counts the coal.' },
  { id: 'flat', t: 'A rented flat', short: 'the flat', move: 40, upkeep: 24, warmth: -0.02, slots: 5, mood: -0.05, rest: 0, what: 'Two rooms over a shop on Main Street, with your own stove.' },
  { id: 'townhouse', t: 'A townhouse', short: 'the townhouse', move: 180, upkeep: 55, warmth: -0.01, slots: 8, mood: 0, rest: 0.2, what: 'Three floors in a brick row, a proper front room for callers.' },
  { id: 'canal', t: 'The house on the canal', short: 'the house on the canal', move: 600, upkeep: 70, warmth: 0, slots: 12, mood: 0.05, rest: 0.3, what: 'The house on the water with its front garden and dining table.' },
  { id: 'estate', t: 'The estate', short: 'the estate', move: 2400, upkeep: 160, warmth: 0.04, slots: Infinity, mood: 0.2, rest: 1, what: 'A grand residence: staff, long rooms, and a drive that guests remember.' },
];
export const homeOf = (G) => HOMES.find((h) => h.id === G.career?.s?.home?.tier) || HOMES[3];
export const roomFor = (G, id) => !!GOOD[id]?.fresh || lasting(G).length < homeOf(G).slots;
export function move(G, tier) {
  const s = G.career.s, to = HOMES.find((h) => h.id === tier), from = homeOf(G);
  if (!to || to === from) return 'You live there already.';
  if ((s.cash || 0) < to.move) return `Moving in costs \u0192${to.move}, and your purse is short.`;
  const h = H(s), up = HOMES.indexOf(to) > HOMES.indexOf(from);
  s.cash = (s.cash || 0) - to.move; h.tier = to.id;
  G.career.log(`Moved ${up ? 'up' : 'down'} to ${to.short}${to.move ? ` (\u0192${to.move})` : ''}: \u0192${to.upkeep} a day.`, 'money');
  if (up) townNews(G, `${G.seed.you?.name || 'A neighbour'} has moved up in the world, into ${to.short === 'the house on the canal' ? 'a house on the canal' : to.t.toLowerCase()}`);
  bus.emit('household', 'home');
  return `The carter moves your things. You live in ${to.short} now.`;
}
// the morning's rent or upkeep, once a day, never past an empty purse
function payHome(G) {
  const s = G.career.s, h = s.home, T0 = homeOf(G);
  if (h.paid === s.day || (!h.tier && !lasting(G).length)) return;   // nothing of your own in it yet
  h.paid = s.day;
  const due = Math.min(T0.upkeep, Math.max(0, Math.floor(s.cash || 0)));
  if (due) s.cash -= due;
  if (due < T0.upkeep) { G.career.nudge?.('mood', -0.2, -100, 100); G.ui.toast(`The upkeep on ${T0.short} is \u0192${T0.upkeep} and your purse did not cover it. A smaller place would cost less.`, '', 4800); }
  else G.career.log(`${T0.id === 'room' || T0.id === 'flat' ? 'Rent' : 'Upkeep'} on ${T0.short}: \u0192${due}.`, 'money');
}
export function homeView(G, b, redraw) {
  const s = G.career.s, now = homeOf(G);
  b.append(el('h3', null, 'Where you live'), el('p', { class: 'note' }, `${now.t}: \u0192${now.upkeep} a day. ${now.what}`));
  for (const t of HOMES) {
    const here = t === now;
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, t.t + (here ? ' \u00b7 you live here' : '')),
      el('div', { class: 'm' }, `${t.what} Move in \u0192${t.move}, \u0192${t.upkeep} a day. ${t.slots === Infinity ? 'Room for everything' : `Room for ${t.slots} furnishings`}. ${t.warmth > 0 ? 'Guests are glad to be asked.' : t.warmth < 0 ? 'A modest place to ask people to.' : 'A good place to ask people to.'}`),
      here ? null : el('button', { class: 'btn small', disabled: (s.cash || 0) < t.move ? true : null, onclick: () => { G.ui.toast(move(G, t.id), '', 4200); redraw?.(); } }, HOMES.indexOf(t) > HOMES.indexOf(now) ? 'Move up' : 'Move down')));
  }
}
export const has = (G, id) => { const s = G.career?.s; if (!s?.home?.have?.[id]) return false; const g = GOOD[id]; return !g?.fresh || s.day - s.home.have[id] < g.fresh; };
const owned = (G) => GOODS.filter((g) => G.career?.s?.home?.have?.[g.id] != null);
const lasting = (G) => owned(G).filter((g) => !g.fresh);
export function rankOf(G) { const n = lasting(G).length + (has(G, 'flowers') ? 1 : 0); return n >= 10 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0; }
export const rankName = (G) => RANKS[rankOf(G)];
// how much warmer an invitation to your house is received: a little, for a house kept well
export function welcome(G) {
  let w = 0.02 * rankOf(G);
  for (const id of ['painting', 'gramophone', 'chess', 'clock', 'roses', 'wireless']) if (has(G, id)) w += 0.012;
  if (has(G, 'flowers')) w += 0.03;
  w = Math.min(0.15, w) + homeOf(G).warmth;   // where you ask them to counts too
  return clamp(w, 0, 0.2);
}
const shopName = (kind) => ({ iron: 'the Ironmonger', courier: 'The Esopus Courier', chandlery: 'the Chandlery', hotel: 'Hotel Rivervue', tailor: 'Tailor & Cutter', grocer: 'the Grocer', cafe: 'the Café', market: 'Market Row' })[kind] || 'Main Street';

// ------------------------------------------------------------------ buying: in the shop that sells it
export function forSale(G, kind) { return GOODS.filter((g) => g.shop === kind && (g.fresh ? !has(G, g.id) : G.career.s.home?.have?.[g.id] == null)); }
export function buy(G, id, where) {
  const s = G.career.s, h = H(s), g = GOOD[id]; if (!g) return '';
  if (!roomFor(G, id)) return `There is no room for it in ${homeOf(G).short}.`;
  const before = rankOf(G);
  h.have[id] = s.day; if (id === 'painting') h.painter = painter(G)?.name || null;
  if (id === 'painting') { const p = painter(G); if (p?.id != null) G.career.bumpRel?.(p.id, 3); }
  if (id === 'flowers') G.career.nudge?.('mood', 0.1, -100, 100);
  G.career.log(`Bought ${g.t.replace(/^(A|An|Fresh|Rose) /, (m) => m.toLowerCase())} at ${/^(The |Hotel |Market Row|Tailor)/.test(where) ? where : 'the ' + where}, for the house on the canal.`, 'town');
  bus.emit('household', id); refresh(G);
  const after = rankOf(G); h.rank = Math.max(h.rank || 0, after);
  if (after > before) milestone(G, after);
  const p = id === 'painting' ? painter(G) : null;
  return g.fresh ? 'Wrapped in paper. They will be on your table by the time you are home.'
    : `The docket is written out. \u201cThe carter will have it at your house within the hour.\u201d${p ? ` It is signed in the corner: ${p.name}, who paints the river on Sundays.` : ''} ${g.why}`;
}
function milestone(G, r) {
  const s = G.career.s, YN = G.seed.you?.name || 'the member';
  G.ui.toast(`${RANKS[r]}. ${r === 3 ? 'Every room has something in it worth the visit.' : r === 2 ? 'Invitations to your house are received a little more warmly.' : 'The house begins to feel lived in.'}`, 'gold', 5200);
  G.career.log(`The house on the canal: ${RANKS[r].toLowerCase()}.`, 'town');
  if (r >= 2 && (s.home.wired || 0) < r) { s.home.wired = r; const L = lasting(G).slice(0, 3).map((g) => g.t.replace(/^(A|An) /, (m) => m.toLowerCase()));
    try { G.career.wire(`At home on the canal: the house of ${YN} is said to be ${r === 3 ? 'the best kept on the water' : 'well worth a visit'}, with ${L.join(', ')}.`, 'The Esopus Courier'); } catch (e) { } }
}
// a painter among the Esopus regulars, the same one for every save of this world
function painter(G) {
  const L = (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.name && !n.former);
  const want = G.career.s.home?.painter; if (want) { const n = L.find((x) => x.name === want); if (n) return n; }
  return L.length ? L[Math.floor(rng('painter:' + (G.seed.from?.seedNo ?? 0))() * L.length)] : null;
}

// ------------------------------------------------------------------ using them
const say = (G, g, line, ch = 'Good.') => G.ui.say({ name: g.t.replace(/^(A|An) /, '').replace(/^./, (c) => c.toUpperCase()), role: 'Your house', line, choices: [{ t: ch }] }).then(() => G.ui.endTalk());
const once = (G, id) => { const h = H(G.career.s); if (h.used[id] === G.career.s.day) return false; h.used[id] = G.career.s.day; return true; };
const rest = (G, tired, mood) => { const s = G.career.s; s.tired = Math.max(0, (s.tired || 0) - tired); if (mood) G.career.nudge?.('mood', mood, -100, 100); };
// the sets in the house, one of each, made when first switched on and kept for the rest of the session
const homeSet = (G, kind, sp) => (G.homeSets ||= {})[kind] ||= new HomeSet(G, kind, { x: sp.x, y: (sp.y ?? 1) - 1, z: sp.z });
const RECORDS = ['\u201cThe Canal Waltz\u201d, strings and a slow piano', '\u201cLanterns on the Water\u201d, a dance band from the capital', '\u201cHarvest Two-Step\u201d, fiddles and a caller', '\u201cRain on the Levee\u201d, a clarinet that takes its time', '\u201cThe Esopus Rag\u201d, all elbows', '\u201cNight Ferry\u201d, a singer and a guitar'];
const WX = { clear: ['Fair', 'a clear day tomorrow'], cloudy: ['Change', 'cloud tomorrow, and little rain'], rain: ['Rain', 'rain tomorrow; take a coat'], storm: ['Stormy', 'a storm tomorrow; keep off the river'], fog: ['Change', 'fog by morning, lifting late'] };
export const tomorrow = (G) => { const w = G.weatherOn?.(G.career.s.day + 1); return w ? WX[w] || WX.cloudy : null; };

export async function useGood(G, sp) {
  const g = GOOD[sp.id], s = G.career.s; if (!g || !has(G, g.id)) return;
  const h = (G.clock.minute % 1440) / 60;
  switch (g.id) {
    case 'wireless': {
      // a switch, not a sitting: turn it on and it plays while you do other things, until you turn it off
      const W = homeSet(G, 'wireless', sp), on = W.on;
      const i = await G.ui.say({ name: 'The wireless', role: 'Your house', line: on ? `${W.station.name} is on, at ${W.station.f.toFixed(1)}. It will play on while you are in the house.` : 'The set is off. The valves take a moment to warm.',
        choices: on ? [{ t: 'Turn the dial' }, { t: 'Turn it off' }, { t: 'Leave it playing' }] : [{ t: 'Turn it on' }, { t: 'Leave it off' }] });
      G.ui.endTalk();
      if (!on && i === 0) { W.next(); bus.emit('sfx', 'click'); if (once(G, 'wireless')) rest(G, 0.15, 0.1); G.ui.toast(`The wireless: ${W.station.name}. It plays on while you are in the house; turn it off at the set.`, '', 4200); }
      else if (on && i === 0) { W.next(); if (!W.on) W.next(); bus.emit('sfx', 'click'); }
      else if (on && i === 1) { W.off(); bus.emit('sfx', 'click'); }
      return;
    }
    case 'gramophone': {
      const P = homeSet(G, 'gram', sp), hh = H(s), name = (n) => RECORDS[((n % RECORDS.length) + RECORDS.length) % RECORDS.length];
      const play = (n) => { P.playRecord(n, name(n)); hh.used.recN = n - s.day; };
      P.onEnd = (n) => play(n);   // the changer drops the next record
      const on = P.playing;
      const i = await G.ui.say({ name: 'The gramophone', role: 'Your house', line: on ? `On the turntable: ${name(P.rec)}. The changer will drop the next record when this one ends.` : `Six records in the cabinet. The top one is ${name(s.day + (hh.used.recN || 0))}.`,
        choices: on ? [{ t: 'The next record' }, { t: 'Lift the needle' }, { t: 'Leave it playing' }] : [{ t: 'Put it on' }, { t: 'Leave it' }] });
      G.ui.endTalk();
      if (!on && i === 0) { play(s.day + (hh.used.recN || 0)); bus.emit('sfx', 'click'); if (once(G, 'gramophone')) rest(G, 0.1, 0.2); G.ui.toast('The record plays on while you are in the house. Lift the needle at the gramophone.', '', 4200); }
      else if (on && i === 0) play(P.rec + 1);
      else if (on && i === 1) P.lift();
      return;
    }
    case 'telescope': {
      const night = h >= 20 || h < 5, wx = G.sky?.wKey || '';
      if (!night) { G.clock.minute += 5; return say(G, g, `By day the glass shows the river: a barge low in the water, gulls on the far bank, a man fishing who has caught nothing. ${h >= 17 ? 'The stars come out after eight.' : 'Come back after dark for the stars.'}`); }
      if (/rain|storm|fog/.test(wx) || G.cast?.wet) { G.clock.minute += 5; return say(G, g, 'Cloud from one edge of the sky to the other. Not a star tonight. The atlas will keep.'); }
      if (CR.workedToday(G, 'sky')) { G.clock.minute += 15; return say(G, g, 'You find the stars you already learned tonight, and they are where you left them. Enough for one night.'); }
      const r = await CR.session(G, 'sky', { name: 'The star atlas', role: 'In the telescope\u2019s box', count: 2, goal: false, doing: 'At the telescope', logAs: 'Studied the night sky through the telescope',
        intro: 'You open the shutters, find the eyepiece in the dark, and the atlas falls open at tonight\u2019s page.' });
      return r;
    }
    case 'globe': {
      const P = await import('./peoples.js'), keys = Object.keys(P.PEOPLES), hh = H(s);
      if (!once(G, 'globe')) { G.clock.minute += 3; return say(G, g, 'You spin it idly and stop it with a finger: the Salt Isles, again. One realm a day is enough to remember.'); }
      const k = keys.find((x) => !hh.globe.includes(x)) || keys[s.day % keys.length]; if (!hh.globe.includes(k)) hh.globe.push(k);
      const R = P.PEOPLES[k], cap = P.CAPITAL[k], nm = P.NAME[k];
      G.clock.minute += 10;
      return say(G, g, `You turn it until ${nm} is under your hand, ${cap} picked out in red. The gazetteer: the ${R.folk}. ${R.meet?.lesson ? R.meet.lesson.replace(/^./, (c) => c.toUpperCase()) : ''} Their word: ${R.word?.w}, ${R.word?.g}.${hh.globe.length === keys.length ? ' That is every realm on the globe.' : ` ${hh.globe.length} of ${keys.length} realms read.`}`, 'Let it turn.');
    }
    case 'barometer': {
      const t = tomorrow(G); G.clock.minute += 1; bus.emit('sfx', 'tick');
      return say(G, g, t ? `You tap the glass. The needle trembles and settles at ${t[0]}: ${t[1]}.` : 'You tap the glass. The needle does not move: the weather has made up its mind.');
    }
    case 'painting': {
      const p = painter(G); G.clock.minute += 5; if (once(G, 'painting')) G.career.nudge?.('mood', 0.05, -100, 100);
      return say(G, g, `The river at evening, in oils: the light going copper on the water, a barge with its lamp lit, the far bank already blue. ${p ? `${p.name} signed it in the corner.` : 'It is signed in the corner.'}`);
    }
    case 'chess': return import('./chess.js').then((m) => m.chessScene(G, { ...sp, home: true }));
    case 'bench': {
      const roses = has(G, 'roses'), bloom = roses && !/winter/.test(G.seed.wx?.s || '');
      if (!once(G, 'bench')) { G.clock.minute += 10; return say(G, g, 'You sit a little longer. The street goes about its business.'); }
      rest(G, roses ? 0.3 : 0.2, roses ? 0.2 : 0.1); G.clock.minute += 20;
      return say(G, g, `You sit and let the canal go by: a barge, two boys on the towpath, the bell from the parish. ${bloom ? 'The roses are out and the air smells of them.' : roses ? 'The roses are cut back for the winter.' : 'Roses would not hurt, along the front.'}`, 'Back inside.');
    }
  }
}
// the morning: a good night's sleep, and the glass in the hall
export function morning(G, why) {
  const s = G.career.s; if (!s.home) return;
  payHome(G);
  if (why === 'bed') { const T0 = homeOf(G); s.tired = Math.max(0, (s.tired || 0) - T0.rest); if (T0.mood) G.career.nudge?.('mood', T0.mood, -100, 100); }
  if (has(G, 'featherbed') && why === 'bed') { s.tired = 0; G.career.nudge?.('mood', 0.2, -100, 100); G.ui.toast('You slept like a stone in the feather bed.', '', 3600); }
  if (has(G, 'barometer')) { const t = tomorrow(G); if (t) setTimeout(() => G.ui.toast(`The barometer in the hall: ${t[0]}. ${t[1].replace(/^./, (c) => c.toUpperCase())}.`, '', 4200), 2200); }
  if (s.home.have.flowers != null && s.day - s.home.have.flowers === GOOD.flowers.fresh) setTimeout(() => G.ui.toast('The flowers on the table have wilted. The grocer has fresh.', '', 3600), 4600);
}

// ------------------------------------------------------------------ the 3D goods, built when bought and on every load
let group = null, pend = null, sig = '', spotsOf = [], cols = {}, lastHour = -1, sOf = null;
const T = THREE;
const bx = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const cy = (rt, rb, h, x, y, z, seg = 12) => new T.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const sp = (r, x, y, z, w = 10, hh = 7) => new T.SphereGeometry(r, w, hh).translate(x, y, z);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const flat = (g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); return o; };
// parts: [[geometry, material key or material]] merged into one mesh per material
function piece(M, parts, x, y, z, ry, cast = false) {
  const gr = new T.Group(), by = new Map();
  for (const [g, m] of parts) { if (!by.has(m)) by.set(m, []); by.get(m).push(flat(g)); }
  for (const [m, gs] of by) { const mesh = new T.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], typeof m === 'string' ? M[m] || M.woodDark : m); mesh.castShadow = cast; mesh.receiveShadow = true; gr.add(mesh); }
  gr.position.set(x, y, z); gr.rotation.y = ry; return gr;
}
const lift = (g, q) => g.applyQuaternion(q);
function leg(x0, y0, z0, x1, y1, z1, r) {
  const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1), d = b.clone().sub(a), L = d.length();
  const g = new T.CylinderGeometry(r * 0.8, r, L, 6); lift(g, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
  return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}
const BUILD = {
  wireless: (M) => [[bx(0.72, 0.8, 0.42, 0, 0.6, 0), 'walnut'], [bx(0.76, 0.03, 0.46, 0, 1.015, 0), 'woodDark'], ...[-0.3, 0.3].flatMap((x) => [-0.16, 0.16].map((z) => [cy(0.022, 0.018, 0.2, x, 0.1, z, 6), 'woodDark'])),
    [bx(0.52, 0.36, 0.012, 0, 0.72, 0.212), 'burlap'], [bx(0.34, 0.07, 0.01, 0, 0.43, 0.214), 'lampGlow'], [sp(0.035, -0.22, 0.3, 0.22), 'brass'], [sp(0.035, 0.22, 0.3, 0.22), 'brass'], [bx(0.6, 0.02, 0.012, 0, 0.92, 0.212), 'brass']],
  gramophone: (M) => { const horn = new T.CylinderGeometry(0.24, 0.025, 0.52, 18); horn.rotateX(0.75); horn.translate(0.06, 1.12, 0.1);
    return [[bx(0.5, 0.72, 0.5, 0, 0.36, 0), 'walnut'], [bx(0.52, 0.03, 0.52, 0, 0.735, 0), 'woodDark'], [bx(0.42, 0.08, 0.42, 0, 0.79, 0), 'woodDark'], [cy(0.16, 0.16, 0.015, 0, 0.84, 0, 24), 'black'],
      [bx(0.02, 0.02, 0.2, 0.12, 0.86, 0.02), 'silver'], [cy(0.012, 0.012, 0.26, 0.06, 0.95, -0.12, 6), 'brass'], [horn, 'brass']]; },
  telescope: (M) => { const tube = new T.CylinderGeometry(0.045, 0.062, 1.1, 14); tube.rotateX(0.96); tube.translate(0, 1.42, 0.06);
    const eye = new T.CylinderGeometry(0.02, 0.02, 0.14, 8); eye.rotateX(0.96); eye.translate(0, 1.0, -0.39);
    const legs = [90, 210, 330].map((a) => { const r = a * Math.PI / 180; return [leg(0, 1.28, 0, Math.cos(r) * 0.45, 0, Math.sin(r) * 0.45, 0.018), 'woodDark']; });
    return [...legs, [bx(0.1, 0.08, 0.1, 0, 1.3, 0), 'brass'], [tube, 'brass'], [eye, 'black']]; },
  globe: (M) => { const ring = new T.TorusGeometry(0.28, 0.011, 6, 40); ring.rotateZ(0.41); ring.translate(0, 1.05, 0);
    return [[cy(0.18, 0.22, 0.05, 0, 0.025, 0, 18), 'woodDark'], [cy(0.03, 0.045, 0.72, 0, 0.41, 0, 10), 'woodDark'], [ring, 'brass'], [cy(0.05, 0.03, 0.06, 0, 0.79, 0, 10), 'brass']]; },
  barometer: (M) => [[bx(0.27, 0.9, 0.05, 0, 1.75, 0.025), 'walnut'], [new T.CylinderGeometry(0.15, 0.15, 0.05, 24).rotateX(Math.PI / 2).translate(0, 1.92, 0.025), 'walnut'], [bx(0.05, 0.32, 0.012, 0, 1.48, 0.056), 'white'], [bx(0.3, 0.04, 0.06, 0, 2.2, 0.03), 'woodDark']],
  clock: (M) => [[bx(0.56, 0.5, 0.34, 0, 0.25, 0.17), 'walnut'], [bx(0.44, 1.12, 0.28, 0, 1.06, 0.14), 'walnut'], [bx(0.56, 0.52, 0.35, 0, 1.88, 0.175), 'walnut'], [bx(0.62, 0.08, 0.39, 0, 2.18, 0.195), 'woodDark'],
    [bx(0.2, 0.56, 0.012, 0, 1.0, 0.285), 'glass'], [bx(0.6, 0.06, 0.38, 0, 0.52, 0.19), 'woodDark'], [sp(0.04, -0.2, 2.27, 0.2), 'brass'], [sp(0.04, 0.2, 2.27, 0.2), 'brass'], [sp(0.05, 0, 2.29, 0.2), 'brass']],
  painting: (M) => [[bx(2.2, 0.1, 0.06, 0, 2.55, 0.03), 'gold'], [bx(2.2, 0.1, 0.06, 0, 1.35, 0.03), 'gold'], [bx(0.1, 1.3, 0.06, -1.05, 1.95, 0.03), 'gold'], [bx(0.1, 1.3, 0.06, 1.05, 1.95, 0.03), 'gold']],
  featherbed: (M) => { const bol = new T.CylinderGeometry(0.11, 0.11, 3.1, 14); bol.rotateZ(Math.PI / 2); bol.translate(0, 0.72, -1.45); return [[bol, 'white']]; },
  chess: (M) => [[bx(0.72, 0.04, 0.72, 0, 0.74, 0), 'walnut'], [cy(0.05, 0.07, 0.7, 0, 0.37, 0, 10), 'woodDark'], [cy(0.25, 0.28, 0.04, 0, 0.02, 0, 16), 'woodDark']],
  bench: (M) => [[FG.bench(), 'walnut']],
  roses: (M, G) => { const out = [[bx(8.2, 0.08, 0.8, 0, 0.04, 0), 'soil']], r = rng('roses'), winter = /winter/.test(G?.seed?.wx?.s || '');
    for (let i = 0; i < 7; i++) { const x = -3.6 + i * 1.2; out.push([sp(0.4, x, 0.36, 0, 10, 7).scale(1, 0.85, 1), 'leaf']);
      if (!winter) for (let k = 0; k < 10; k++) { const a = r() * Math.PI * 2, e = 0.15 + r() * 0.9; out.push([sp(0.065, x + Math.cos(a) * 0.38 * Math.cos(e), 0.36 + Math.sin(e) * 0.3, Math.sin(a) * 0.38 * Math.cos(e), 7, 5), i % 3 === 1 ? 'bloomWhite' : 'bloomRed']); } }
    return out; },
};
// the painted and printed faces: the river in oils, the quilt, the dials, the board, the world
const FACES = {
  painting: () => tex(512, 300, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.55); sky.addColorStop(0, '#2e3b5e'); sky.addColorStop(0.6, '#c98a52'); sky.addColorStop(1, '#e8b679'); c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.56);
    c.fillStyle = '#3f4a5a'; c.beginPath(); c.moveTo(0, h * 0.5); for (let x = 0; x <= w; x += 16) c.lineTo(x, h * 0.46 + Math.sin(x * 0.02) * 9 + Math.sin(x * 0.07) * 4); c.lineTo(w, h * 0.58); c.lineTo(0, h * 0.58); c.fill();
    const wa = c.createLinearGradient(0, h * 0.56, 0, h); wa.addColorStop(0, '#b97a45'); wa.addColorStop(0.4, '#5a5f6e'); wa.addColorStop(1, '#2a3140'); c.fillStyle = wa; c.fillRect(0, h * 0.56, w, h * 0.44);
    c.strokeStyle = 'rgba(240,200,140,0.5)'; for (let i = 0; i < 40; i++) { const y = h * 0.6 + Math.random() * h * 0.35, x = Math.random() * w; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + Math.random() * 30, y); c.stroke(); }
    c.fillStyle = '#1d1a18'; c.fillRect(w * 0.3, h * 0.66, w * 0.22, h * 0.05); c.fillRect(w * 0.36, h * 0.6, w * 0.07, h * 0.06); c.fillStyle = '#ffcf6a'; c.fillRect(w * 0.385, h * 0.615, 6, 6);
    c.fillStyle = '#26301f'; for (let i = 0; i < 9; i++) { const x = w * 0.72 + i * 16, y = h * 0.5; c.beginPath(); c.ellipse(x, y - 14 - (i % 3) * 6, 12, 22 + (i % 2) * 8, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, 3); c.fillStyle = '#e9d7b0'; c.font = 'italic 13px Georgia'; c.fillText('Esopus', w - 64, h - 12);
  }),
  quilt: () => tex(256, 256, (c, w, h) => { const P = ['#8c3b32', '#d8c7a4', '#3c5a7a', '#b88d3c', '#5e7a4f', '#efe6d2', '#7a4a6a']; const r = rng('quilt'); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { c.fillStyle = P[Math.floor(r() * P.length)]; c.fillRect(i * 32, k * 32, 32, 32); c.strokeStyle = 'rgba(40,30,20,0.35)'; c.strokeRect(i * 32 + 1, k * 32 + 1, 30, 30); } }),
  board: () => tex(256, 256, (c, w, h) => { c.fillStyle = '#4a2e1a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { c.fillStyle = (i + k) % 2 ? '#5c3a22' : '#e2cfa8'; c.fillRect(16 + i * 28, 16 + k * 28, 28, 28); } }),
  dial: (words) => tex(256, 256, (c, w, h) => { c.fillStyle = '#f1e8d4'; c.beginPath(); c.arc(128, 128, 124, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#2a1e14'; c.textAlign = 'center'; c.font = 'bold 22px Georgia';
    if (words) { [['RAIN', -0.9], ['CHANGE', 0], ['FAIR', 0.9]].forEach(([t, a]) => { c.save(); c.translate(128, 128); c.rotate(a); c.fillText(t, 0, -84); c.restore(); }); }
    else for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; c.fillText(String(i), 128 + Math.sin(a) * 96, 136 - Math.cos(a) * 96); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; c.lineWidth = i % 5 ? 1 : 3; c.beginPath(); c.moveTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112); c.lineTo(128 + Math.sin(a) * 120, 128 - Math.cos(a) * 120); c.stroke(); } }),
  world: () => tex(512, 256, (c, w, h) => { c.fillStyle = '#2f5d7c'; c.fillRect(0, 0, w, h); const r = rng('globe'); const pal = ['#c9a86a', '#9bb06a', '#d48a5a', '#b5c48a', '#cf9f9f', '#a8b8d0'];
    for (let i = 0; i < 14; i++) { c.fillStyle = pal[i % pal.length]; const x = r() * w, y = 40 + r() * (h - 80); c.beginPath(); for (let a = 0; a < Math.PI * 2; a += 0.4) { const rr = 18 + r() * 34; c.lineTo(x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr); } c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,0.18)'; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); } }),
};
let faceMats = null;
const mat = (map, rough = 0.7) => new T.MeshStandardMaterial({ map, roughness: rough, metalness: 0 });
function faces() { return faceMats ||= { painting: mat(FACES.painting(), 0.85), quilt: mat(FACES.quilt(), 0.95), board: mat(FACES.board(), 0.6), baro: mat(FACES.dial(true), 0.4), clock: mat(FACES.dial(false), 0.4), world: mat(FACES.world(), 0.5) }; }
function extra(G, id, gr) {
  const F = faces(), M = G.M;
  const plane = (w, h, m, x, y, z, rx = 0) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.x = rx; gr.add(p); return p; };
  if (id === 'painting') plane(2.0, 1.1, F.painting, 0, 1.95, 0.035);
  if (id === 'featherbed') { const q = new T.Mesh(new T.BoxGeometry(3.4, 0.07, 2.8), [M.white, M.white, F.quilt, M.white, F.quilt, F.quilt]); q.position.set(0, 0.635, 0.0); gr.add(q); }
  if (id === 'chess') { plane(0.5, 0.5, F.board, 0, 0.763, 0, -Math.PI / 2);
    for (const [side, mk] of [[-1, 'white'], [1, 'ebony']]) { const parts = []; for (let i = 0; i < 8; i++) for (const row of [0, 1]) { const x = -0.2 + i * 0.057, z = side * (0.2 - row * 0.057); parts.push(flat(cy(0.012, 0.016, 0.03 + (row ? 0 : 0.02), x, 0.775 + (row ? 0 : 0.01), z, 8))); if (!row) parts.push(flat(sp(0.013, x, 0.81, z, 6, 4))); }
      const m = new T.Mesh(mergeGeometries(parts), M[mk]); gr.add(m); }
    for (const [x, ry] of [[-0.78, Math.PI / 2], [0.78, -Math.PI / 2]]) { const c = new T.Group(); c.add(new T.Mesh(FG.chair(), M.leather)); if (FG.chair.wood) c.add(new T.Mesh(FG.chair.wood(), M[FG.chair.woodMat] || M.woodDark)); c.position.set(x, 0, 0); c.rotation.y = ry; gr.add(c); } }
  if (id === 'barometer') { const d = plane(0.26, 0.26, F.baro, 0, 1.92, 0.052); const n = new T.Mesh(new T.BoxGeometry(0.008, 0.11, 0.004).translate(0, 0.05, 0), M.black); n.position.set(0, 1.92, 0.056); n.rotation.z = 0.5; gr.add(n); gr.userData.needle = n; }
  if (id === 'clock') { plane(0.34, 0.34, F.clock, 0, 1.9, 0.353); const hands = new T.Group(); hands.position.set(0, 1.9, 0.356);
    const hr = new T.Mesh(new T.BoxGeometry(0.012, 0.08, 0.004).translate(0, 0.04, 0), M.black), mn = new T.Mesh(new T.BoxGeometry(0.008, 0.12, 0.004).translate(0, 0.06, 0), M.black); hands.add(hr, mn); gr.add(hands); gr.userData.hands = [hr, mn];
    pend = new T.Group(); pend.position.set(0, 1.42, 0.25); pend.add(new T.Mesh(new T.BoxGeometry(0.012, 0.46, 0.006).translate(0, -0.23, 0), M.brass), new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.012, 16).rotateX(Math.PI / 2).translate(0, -0.47, 0), M.brass)); gr.add(pend); }
  if (id === 'globe') { const gl = new T.Mesh(new T.SphereGeometry(0.25, 28, 18), F.world); gl.position.set(0, 1.05, 0); gl.rotation.z = 0.41; gr.add(gl); gr.userData.globe = gl; }
  if (id === 'flowers') { const fresh = has(G, 'flowers'), r = rng('fl' + (G.career.s.home?.have?.flowers || 0)), parts = new Map(), add = (m, g) => { if (!parts.has(m)) parts.set(m, []); parts.get(m).push(flat(g)); };
    add('glass', cy(0.055, 0.045, 0.22, 0, 0.11, 0, 14));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + r(), lean = fresh ? 0.12 : 0.32, top = new T.Vector3(Math.cos(a) * lean * 0.5, fresh ? 0.48 : 0.36, Math.sin(a) * lean * 0.5);
      add('leaf', leg(0, 0.05, 0, top.x, top.y, top.z, 0.005)); add(fresh ? ['bloomRed', 'bloomGold', 'bloomWhite', 'bloomBlue'][i % 4] : 'bark', sp(fresh ? 0.04 : 0.028, top.x * (fresh ? 1 : 1.3), top.y - (fresh ? 0 : 0.05), top.z * (fresh ? 1 : 1.3), 7, 5)); }
    for (const [m, gs] of parts) gr.add(new T.Mesh(mergeGeometries(gs), M[m] || M.leaf)); }
}
// every second or so: rebuild when what you own changes (a purchase, a load, a new life), animate, strike the hour
export function tick(G, dt) {
  const s = G.career?.s; if (!s || !G.scene) return;
  if (sOf !== s || (G._hhT = (G._hhT || 0) + dt) > 1) { G._hhT = 0; if (sigOf(G) !== sig || sOf !== s) refresh(G); }
  if (!group) return;
  const p = G.player?.body?.pos; group.visible = !p || Math.hypot(p.x - HOME.x, p.z - HOME.z) < 70;
  if (!group.visible) return;
  const t = performance.now() / 1000;
  if (pend) pend.rotation.z = Math.sin(t * Math.PI) * 0.12;
  for (const c of group.children) { const u = c.userData; if (u.hands) { const m = ((G.clock.minute % 720) + 720) % 720; u.hands[0].rotation.z = -m / 720 * Math.PI * 2; u.hands[1].rotation.z = -(m % 60) / 60 * Math.PI * 2; } if (u.globe) u.globe.rotation.y += dt * 0.05;
    if (u.needle) { const w = G.weatherOn?.(s.day + 1); u.needle.rotation.z = w === 'clear' ? -0.85 : w === 'rain' ? 0.85 : w === 'storm' ? 1.2 : 0; } }
  // the clock strikes the hour when you are in the house or the garden
  const hr = Math.floor(((G.clock.minute % 1440) + 1440) % 1440 / 60);
  if (hr !== lastHour) { const first = lastHour < 0; lastHour = hr; if (!first && has(G, 'clock') && p && Math.hypot(p.x - HOME.x, p.z - HOME.z) < 22) { const n = hr % 12 || 12; for (let i = 0; i < n; i++) setTimeout(() => bus.emit('sfx', 'strike'), i * 1300); } }
}
const sigOf = (G) => JSON.stringify([owned(G).map((g) => g.id), has(G, 'flowers'), G.career.s.home?.have?.flowers]);
export function refresh(G) {
  const s = G.career?.s; if (!s || !G.scene || !G.M) return;
  sig = sigOf(G); sOf = s;
  if (group) { G.scene.remove(group); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  group = new T.Group(); group.name = 'household'; pend = null;
  const D = G.director; if (D?.spots) D.spots = D.spots.filter((x) => x.kind !== 'homegood');
  for (const g of GOODS) {
    const own = s.home?.have?.[g.id] != null, col = cols[g.id];
    if (col) col.on = own;
    if (!own) continue;
    const [x, z, ry] = g.at, y = g.y ?? Y0;
    try {
      const gr = piece(G.M, BUILD[g.id] ? BUILD[g.id](G.M, G) : [], x, y, z, ry, ['clock', 'bench', 'chess', 'wireless'].includes(g.id));
      if (g.id === 'flowers') gr.position.y = Y0 + 0.77;
      extra(G, g.id, gr); group.add(gr);
      if (g.solid && !col && G.phys) { const [a, b, c2, d, hgt] = g.solid; cols[g.id] = G.phys.addBox(a, y, b, c2, y + hgt, d, 'furniture'); }
      if (g.use && g.spot && D?.spots) D.spots.push({ kind: 'homegood', id: g.id, x: g.spot[0], y: y + 1, z: g.spot[1], r: g.spot[2], room: g.y === 0 ? null : 'home', label: g.use });
    } catch (e) { console.warn('household', g.id, e); }
  }
  G.scene.add(group);
}

// ------------------------------------------------------------------ the phone: your house, what it has, what it could have
export function houseView(G, b, redraw) {
  const s = G.career.s, r = rankOf(G), mine = owned(G), rest = GOODS.filter((g) => !mine.includes(g) || (g.fresh && !has(G, g.id)));
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  homeView(G, b, redraw);
  b.append(el('h3', null, homeOf(G).id === 'canal' ? 'Your house on the canal' : `Your things, in ${homeOf(G).short}`),
    el('p', { class: 'note' }, `${RANKS[r]}. ${r < 3 ? `${[3, 6, 10][r] - (lasting(G).length + (has(G, 'flowers') ? 1 : 0))} more things make it ${RANKS[r + 1].toLowerCase()}.` : 'There is nothing left in Esopus to add.'} Things bought on Main Street are carted to the house the same day, and each is good for something.`));
  if (mine.length) { b.append(head('In the house')); for (const g of mine) b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, g.t + (g.fresh ? (has(G, g.id) ? ` \u00b7 fresh for ${g.fresh - (s.day - s.home.have[g.id])} more days` : ' \u00b7 wilted') : '')), el('div', { class: 'm' }, `${g.why}${g.use ? ` At home: \u201c${g.use}\u201d.` : ''}`))); }
  if (rest.length) { b.append(head('Worth buying, and where')); for (const g of rest) b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, g.t), el('div', { class: 'm' }, `${shopName(g.shop)}, Main Street \u00b7 ${g.base < 10 ? 'a few guilders' : g.base < 60 ? 'not dear' : g.base < 130 ? 'a fair sum' : 'a good deal of money'} \u00b7 ${g.why}`))); }
  if (welcome(G) > 0) b.append(el('p', { class: 'note' }, `People you invite to the house are a little readier to come: the flowers, the music and the rest count.`));
}
