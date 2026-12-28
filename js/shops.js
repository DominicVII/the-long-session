// What you can do in every storefront in Esopus: buy, be groomed and dressed, raise money, talk to the press,
// hold a town hall, do casework. Every action costs time (and often money) and moves something you can see.
// Most can be done again tomorrow; the small purchases any time you can pay for them.
import { clamp, bus } from '../util.js';
import { ownerActs, ownsHere } from './business.js';
import * as CR from './craft.js';
import * as HH from './household.js';
import { lendHand, canLend } from './minigames.js';
import { priceMul } from './shoptrade.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// hair styles the barber can give, colours the tailor keeps; indices match the character's look
const CUTS = [[0, 'Short back and sides'], [1, 'A side parting'], [6, 'Swept back'], [5, 'Cropped curls'], [3, 'Close, for the thinning'], [4, 'Let it grow long']];
const CLOTH = [[0x1f2a44, 'Navy'], [0x2b2d31, 'Charcoal'], [0x16171a, 'Black'], [0x55585e, 'Mid grey'], [0x4a3628, 'Brown'], [0x2f3d2e, 'Bottle green']];
const SHIRTS = [[0xe8e8e2, 'White'], [0xc9d6e6, 'Pale blue'], [0xeee3cc, 'Cream'], [0xd8c2c6, 'Pink']];
// what the grocer stocks: key, name, price (bread follows the price of bread)
const GOODS = [['bread', 'A loaf of bread', 1], ['cheese', 'A pound of Gouda', 3], ['eggs', 'A dozen eggs', 2], ['milk', 'Milk, a quart', 1], ['apples', 'A bag of apples', 2], ['coffee', 'Coffee, a pound', 4], ['herring', 'Smoked herring', 3], ['beef', 'A joint of beef for Sunday', 9], ['wine', 'A bottle of Rhenish', 7], ['flowers', 'Flowers for the house', 3]];
export const GOOD_NAME = Object.fromEntries(GOODS.map(([k, t]) => [k, t]));
const CUTS_SUIT = [[1, 'Single-breasted, with a tie'], [2, 'Three-piece'], [0, 'Open collar, no tie']];

// what a thing costs here today: the usual price moves with prices across the country (the index), and each shop
// sets its own markup, a little different each day. The word says how it stands against the usual: cheap, fair, dear.
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return ((h >>> 0) % 10000) / 10000; };
// which trade makes what is on the shelf: when that trade is short its goods come in dear, when it is flush they are
// cheap. Laws move the trades (the land acts open farms, the harbour acts the docks), so a law shows at the counter.
const TRADE_OF = { apples: 'farm', pears: 'farm', plums: 'farm', potatoes: 'farm', onions: 'farm', kale: 'farm', eggs: 'farm', milk: 'farm', cheese: 'farm', beef: 'farm',
  bread: 'mill', flour: 'mill', pie: 'mill', cake: 'mill', herring: 'fish', pickles: 'farm', coffee: 'ship', candles: 'town', soap: 'town', soap2: 'town', lamp: 'ship',
  scarf: 'mill', gloves: 'mill', hat: 'mill', shirt: 'mill', tie: 'ship', socks: 'mill', novel: 'print', history: 'print', verse: 'print', newbook: 'print', almanac: 'print', map: 'print',
  hammer: 'arms', saw: 'arms', nails: 'arms', paint: 'ship', brush: 'town', rope: 'dock', tonic: 'ship', lozenges: 'ship', powders: 'ship', cologne: 'ship', razor: 'arms' };
const TRADE_WORD = { farm: 'the harvest', mill: 'the mills', fish: 'the fleet', ship: 'shipping', town: 'Main Street', print: 'the presses', arms: 'the ironworks', dock: 'the docks' };
function supply(G, item) {
  const E = G.career.s.eco, k = TRADE_OF[item], x = k && E?.sec?.[k]; if (!x) return { f: 1, why: '' };
  const f = Math.max(0.8, Math.min(1.35, Math.pow(1 / Math.max(0.4, x.out || 1), 0.45)));
  // the law most lately passed that touched this trade, if any, is what people at the counter name
  const law = Object.entries(E.laws || {}).sort((a, b) => b[1] - a[1]).find(([t]) => (E.why || []).some((w) => w.t.includes(t) && w.t.toLowerCase().includes((TRADE_WORD[k] || '').split(' ').pop())));
  const why = f > 1.06 ? `${TRADE_WORD[k]} ${k === 'farm' ? 'is' : 'are'} short` : f < 0.95 ? `${TRADE_WORD[k]} ${k === 'farm' ? 'is' : 'are'} doing well${law ? ` since the ${law[0]}` : ''}` : '';
  return { f, why };
}
export function priceHere(G, shop, item, base) {
  const s = G.career.s, sup = supply(G, item), lvl = (s.eco?.cpi || 100) / 100, usual = base * lvl;
  const mk = 0.84 + hash(shop + '|' + item + '|' + s.day) * 0.4 * (0.6 + 0.4 * hash(shop));   // 0.84 to about 1.24
  const p = Math.max(0.5, Math.round(usual * mk * sup.f * priceMul(G, shop, item) * (usual < 5 ? 10 : 1)) / (usual < 5 ? 10 : 1)), r = p / usual;
  const word = r < 0.93 ? 'cheap' : r > 1.12 ? 'dear' : 'fair';
  return { p, word, usual, why: (r < 0.93 ? `under the usual ${fmt2(usual)}` : r > 1.12 ? `over the usual ${fmt2(usual)}` : `about the usual`) + (sup.why ? `; ${sup.why}` : '') };
}
const fmt2 = (n) => '\u0192' + (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n).toLocaleString('en-US'));
export function lookOf(G) { const s = G.career.s; return (s.look && s.look.length ? s.look : G.seed.you.look).slice(); }
function restyle(G, look, why) { const s = G.career.s; s.look = look; try { G.restyle?.(look); } catch (e) { console.warn(e); } s.groomed = s.day; C(G).log(why, 'town'); }
const C = (G) => G.career;
const el2 = (tag, cls, txt, btns) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; for (const [t, fn] of btns || []) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = fn; n.append(b); } return n; };
const inf = (s) => (Number.isFinite(s.influence) ? s.influence : 30);

// what each kind of store offers. Each action: t (label), sub (cost line), min (minutes), cash (purse), daily (once a day),
// off (why it cannot be done now, or ''), run (returns the result line, or a promise of one)
function acts(G, kind, name) {
  const s = C(G).s, A = [], hh = G.seed.town?.hh || [];
  const add = (o) => A.push(o);
  const approval = (v) => C(G).nudge('approval', v, 0, 100);
  const stand = (v) => { s.standing = clamp(s.standing + v, 0, 100); };
  const infl = (v) => { s.influence = clamp(inf(s) + v, 0, 100); };
  const feed = (v) => { s.hunger = clamp((s.hunger ?? 0.5) - v, 0, 1); };
  switch (kind) {
    case 'barber': {
      const L = lookOf(G);
      add({ t: 'A trim and a hot shave', item: 'razor', cash: 4, min: 30, run: () => { s.groomed = s.day; approval(0.3); return pick(['Hot towel, a razor that knows its business, and the chair talks about the river the whole time. You come out looking like the office.', 'A trim, a shave, bay rum. “Photographers out at the wharf today,” the barber says. “Now you’re ready for them.”']); } });
      add({ t: 'Sit in the chair', sub: 'A cut, a colour, a shave or a beard, in the mirror before you pay', min: 0, run: () => import('../ui/dresser.js').then((m) => m.openDresser(G, 'barber')).then((r) => r || 'You get up out of the chair as you sat down in it.') });
      if (false) add({ t: 'A new cut', sub: 'Choose the style', cash: 6, min: 40, menu: () => CUTS.map(([k, n]) => ({ t: n + (L[7] === k ? ' (as now)' : ''), dis: L[7] === k, run: () => { const l = lookOf(G); l[7] = k; restyle(G, l, `A new cut at the barber: ${n.toLowerCase()}.`); approval(0.2); return `${n}. The barber holds up the hand mirror. People will notice.`; } })) });
      if (false && !L[6]) add(L[10]
        ? { t: 'Take the beard off', cash: 3, min: 25, run: () => { const l = lookOf(G); l[10] = 0; restyle(G, l, 'You had the beard shaved off.'); return 'Clean-shaven. The face underneath looks younger than you remembered.'; } }
        : { t: 'Have them shape a beard', sub: 'A few days’ growth, trimmed square', cash: 3, min: 25, run: () => { const l = lookOf(G); l[10] = 1; restyle(G, l, 'You started a beard.'); return 'The barber shapes what is there into something deliberate. It looks like a decision.'; } });
      if (false) add({ t: 'Silver at the temples', sub: 'Or the colour back', cash: 8, min: 45, menu: () => [[0x3a2a20, 'Dark brown'], [0x1c1a19, 'Black'], [0x8a8580, 'Distinguished grey'], [0x6a4a2c, 'Chestnut']].map(([c, n]) => ({ t: n, run: () => { const l = lookOf(G); l[3] = c; restyle(G, l, `The barber coloured your hair ${n.toLowerCase()}.`); return `${n}. “Nobody will ask,” the barber says, “and everyone will notice.”`; } })) });
      add({ t: 'Sit and listen to the chair', min: 20, daily: true, run: () => { approval(0.6); const h = pick(hh); return h ? `The talk in the chair: the ${h.fam} family on ${h.street} need ${h.need}, and ${h.kid} ${h.kidNews}. You are seen listening, which is half of it.` : 'Twenty minutes of the town talking. You are seen listening, which is half of it.'; } });
      break;
    }
    case 'tailor': {
      const L = lookOf(G);
      add({ t: 'Have the suit pressed', item: 'shirt', cash: 5, min: 30, run: () => { s.groomed = s.day; return 'Pressed, brushed, a loose button sewn tight. It hangs the way it did the day it was made.'; } });
      add({ t: 'The fitting room', sub: 'Cut, cloth, shirt and tie, on you in the glass before you pay', min: 0, run: () => import('../ui/dresser.js').then((m) => m.openDresser(G, 'tailor')).then((r) => r || 'You hand the jacket back. The cutter is too polite to sigh.') });
      if (false) add({ t: 'A new suit, made to measure', sub: 'Choose the cloth', cash: 60, min: 90, menu: () => CLOTH.map(([c, n]) => ({ t: n + (L[1] === c ? ' (as now)' : ''), run: () => ({ next: CUTS_SUIT.map(([w, wn]) => ({ t: wn, run: () => { const l = lookOf(G); l[1] = c; l[11] = w; restyle(G, l, `A new ${n.toLowerCase()} suit from ${name}.`); stand(0.5); return `${n}, ${wn.toLowerCase()}. The cutter chalks, pins and stands back. “Wear it to the House,” he says. “Let them look.”`; } })) }) })) });
      if (false) add({ t: 'New shirts', cash: 12, min: 20, menu: () => SHIRTS.map(([c, n]) => ({ t: n, run: () => { const l = lookOf(G); l[2] = c; restyle(G, l, `New ${n.toLowerCase()} shirts.`); return `${n}, half a dozen, folded in paper.`; } })) });
      if (false) add({ t: 'Glasses from the optician’s case', cash: 15, min: 15, run: () => { const l = lookOf(G); l[8] = l[8] ? 0 : 1; restyle(G, l, l[8] ? 'You took to wearing glasses.' : 'You gave up the glasses.'); return l[8] ? 'Wire frames. You can read the back row of the gallery now.' : 'You leave the frames on the counter. The world is softer and you look less tired.'; } });
      break;
    }
    case 'cafe': case 'bakery': case 'hotel': case 'market': case 'grocer': {
      const meal = { cafe: ['Coffee and a slice of pie', 3], bakery: ['A loaf, warm', 3], hotel: ['Lunch in the dining room', 9], market: ['Bread and smoked fish from the stalls', 4], grocer: ['Cheese, apples and a twist of tea', 5] }[kind];
      add({ t: meal[0], item: { cafe: 'coffee', bakery: 'bread', hotel: 'beef', market: 'herring', grocer: 'cheese' }[kind], cash: meal[1], min: kind === 'hotel' ? 45 : 15, run: () => { feed(kind === 'hotel' ? 1 : 0.6); C(G).nudge('mood', 0.1); return pick(['You eat standing at the counter, like anyone.', 'Good. Better than anything in the Capitol.', 'It is gone before you mean it to be.']); } });
      if (kind === 'cafe') add({ t: 'Buy the room a round', sub: 'Everyone at the tables', cash: 15, min: 30, daily: true, run: () => { approval(2); return '“To the river going down,” somebody says, and a dozen cups go up. The owner tells it at dinner.'; } });
      if (kind === 'cafe' || kind === 'hotel') add({ t: "The bookmaker's board", sub: 'Bets on the League, the Classic, the vote and the exchange, from your purse', min: 5, run: () => import('./betting.js').then((m) => m.bettingSheet(G, 'league')).then(() => `Your purse stands at ${fmt(s.cash || 0)}.`) });
      if (kind === 'cafe' || kind === 'hotel') add({ t: 'Sit at the window and be seen', min: 40, daily: true, run: () => { approval(1.2); const h = pick(hh); return `Four people stop at your table. ${h ? `One is ${h.people?.[0] || 'a neighbour'}, about ${h.need}.` : ''} You write it down where they can see you do it.`; } });
      if (kind === 'bakery') add({ t: 'Rolls for the volunteers', item: 'bread', sub: 'Two dozen to the campaign block', cash: 10, min: 15, daily: true, run: () => { stand(0.5); approval(0.4); s.camp = s.camp || { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 }; s.camp.morale = (s.camp.morale || 0) + 1; return 'Two dozen rolls in a basket. The volunteers will knock harder on a full stomach.'; } });
      if (kind === 'grocer') {
        const L = (s.larder = s.larder || {}), n = Object.values(L).reduce((a, b) => a + b, 0);
        const goods = () => GOODS.map(([k, t, p0]) => { const P = k === 'bread' ? { p: +Math.max(0.4, 0.5 * (s.bread ?? 1)).toFixed(1), word: (s.bread ?? 1) > 2.7 ? 'dear' : (s.bread ?? 1) < 2.3 ? 'cheap' : 'fair' } : priceHere(G, name, k, p0), p1 = P.p; return { t: `${t} \u00b7 ${fmt2(p1)}, ${P.word}${L[k] ? ' \u00b7 ' + L[k] + ' at home' : ''}`, dis: (s.cash || 0) < p1, run: () => { s.cash = +((s.cash || 0) - p1).toFixed(1); L[k] = (L[k] || 0) + 1; G.clock.minute += 2; bus.emit('shop', { kind, t }); return { next: goods() }; } }; });
        add({ t: 'Do the shopping', sub: n ? `${n} thing${n === 1 ? '' : 's'} in the larder at home` : 'The larder at home is bare', menu: goods });
      }
      if (kind === 'grocer') add({ t: 'A basket for a family in need', sub: hh[0] ? `For the ${pick(hh).fam} family` : 'For a family in need', cash: 12, min: 30, daily: true, run: () => { const h = pick(hh); if (h) { h.mood = clamp((h.mood ?? 60) + 3, 0, 100); h.last = 'a basket of groceries from you'; } approval(1.5); return h ? `You carry it to ${h.street} yourself. ${h.people?.[0] || 'They'} cries a little and pretends not to.` : 'Delivered. Nobody photographs it, which is how it should be.'; } });
      if (kind === 'market') add({ t: 'Walk the stalls and shake hands', min: 30, daily: true, run: () => { approval(1.5); return 'Forty hands, a fishwife who tells you exactly what she thinks, and a boy who wants your autograph on a bread bag.'; } });
      if (kind === 'hotel') add({ t: 'Host donors in the back room', sub: 'Raise money for the war chest', min: 90, daily: true, run: () => raise(G, 1.4) });
      if (kind === 'hotel') add({ t: 'Take a room and rest an hour', cash: 20, min: 60, run: () => { s.tired = 0; C(G).nudge('mood', 0.3); return 'An hour on a hotel bed with the curtains drawn. You wake up as yourself.'; } });
      break;
    }
    case 'apothecary':
      add({ t: 'Something for the head', item: 'powders', cash: 2, min: 10, run: () => { s.tired = Math.max(0, (s.tired || 0) - 0.3); return 'Willow bark and a glass of water. The ache backs off.'; } });
      add({ t: 'Pay for flood-fever tonics for the wharf', item: 'tonic', sub: 'For the crews working the water', cash: 25, min: 20, daily: true, run: () => { approval(1.4); C(G).nudge('mood', 0.3); return 'The apothecary writes your name in the ledger beside the tonics. By evening the wharf knows.'; } });
      break;
    case 'iron': case 'chandlery':
      add({ item: kind === 'iron' ? 'nails' : 'lamp', t: kind === 'iron' ? 'Nails and tarpaulin for the flooded houses' : 'Lamp oil and rope for the wharf crews', cash: kind === 'iron' ? 25 : 20, min: 30, daily: true, run: () => { approval(1.5); C(G).nudge('mood', 0.4); return kind === 'iron' ? 'A cart of it goes down to the low houses. By dark there are tarpaulins on three roofs.' : 'Oil for the lamps, rope for the pumps. The crews work into the night.'; } });
      add({ t: 'Ask what the town is short of', min: 15, daily: true, run: () => { approval(0.4); return `“Everything that floats and everything that dries,” says the shopkeeper. “And a road the trucks can use.”`; } });
      break;
    case 'courier': case 'kiosk':
      if (kind === 'kiosk') add({ t: 'Buy the paper', item: 'almanac', cash: 1, min: 5, run: () => { const w = s.wire?.[0]?.h || G.seed.wire?.[0]?.heads?.[0]?.h || 'Storm on the river.'; return `Front page: “${w}”`; } });
      add({ t: 'Give a quote', min: 15, daily: true, run: () => { const good = (approval0(s) + inf(s)) / 2 > 46 || chance(0.35); approval(good ? 3 : -2); C(G).wire(good ? `${G.seed.you.name || 'The member'} in Esopus: “The river goes down, and so does the price of bread. That is the job.”` : `${G.seed.you.name || 'The member'} stumbles on bread prices in Esopus`, name); return good ? '“Good,” the reporter says, writing. “That one runs.” +3 approval' : 'It is a quote that writes its own headline, and not for you. −2 approval'; } });
      add({ t: 'A background briefing', sub: 'Off the record · costs 5 influence', min: 25, daily: true, off: inf(s) < 5 ? 'You need 5 influence.' : '', run: () => { infl(-5); approval(2); return 'Off the record, you give them the shape of the week. They will write it the way you said it. +2 approval'; } });
      if (kind === 'courier') add({ t: 'Take out an advertisement', sub: 'Paid from the war chest · ' + fmt(20), min: 20, daily: true, off: (s.funds || 0) < 20 ? 'The war chest is short of ' + fmt(20) + '.' : '', run: () => { s.funds -= 20; approval(2.5); s.camp = s.camp || { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 }; s.camp.spent = (s.camp.spent || 0) + 20; s.camp.ads = (s.camp.ads || 0) + 1; return 'Half a page, Thursday, with the photograph from the wharf. +2.5 approval'; } });
      if (kind === 'courier') add({ t: 'Write a letter to the editor', min: 40, daily: true, run: () => { stand(1); approval(0.8); return 'Six hundred words on the river and the road. The editor runs it under your name, uncut.'; } });
      break;
    case 'campaign': {
      const CP = () => import('./careers.js').then((m) => { m.careerOf(G); const c = s.camp; for (const k of ['spent', 'rallies', 'doors', 'posts', 'ads']) c[k] = c[k] || 0; return m; });
      add({ t: 'The race: file, stand, and where you stand', sub: 'Every office on the ballot, the date, the polls', min: 15, run: () => CP().then((m) => G.ui.sheet((doc, done) => { const body = el2('div'); const redraw = () => { body.replaceChildren(); m.campaignBlock(G, body, redraw); }; doc.append(el2('div', 'kick', 'The campaign office \u00b7 the race'), body, el2('div', 'acts', null, [['Back to the office', () => done(null)]])); redraw(); }).then(() => { const pr = m.projection(G); return s.running ? `The whiteboard says ${Math.round(pr)} percent, and somebody has underlined it twice.` : 'You are not on any ballot. The volunteers look at each other.'; })) });
      add({ t: 'Organise for the election', sub: 'Lists, precinct captains, the turf for the week · 100 minutes', min: 100, daily: true, run: () => CP().then(() => { const f = rint(8, 16) + Math.round(s.approval / 6); s.funds = (s.funds || 0) + f; s.camp.doors += 2; s.camp.posts += 1; return `Lists, doors, and a volunteer who has been here since the first campaign. +${fmt(f)} to the war chest, and the precincts are cut for the week.`; }) });
      add({ t: 'Fund field operations', sub: 'From the war chest \u00b7 ' + fmt(40), min: 20, daily: true, off: (s.funds || 0) < 40 ? 'The war chest is short of ' + fmt(40) + '.' : '', run: () => CP().then(() => { s.funds -= 40; s.camp.spent += 400; s.camp.doors += 1; return 'Canvass kits, bus fare for the volunteers, and a second phone line. It shows in the count.'; }) });
      if (!s.campStaff) add({ t: 'Hire a field organiser', sub: 'From the war chest \u00b7 ' + fmt(60) + ' \u00b7 once', min: 30, off: (s.funds || 0) < 60 ? 'The war chest is short of ' + fmt(60) + '.' : '', run: () => CP().then(() => { s.funds -= 60; s.campStaff = { day: s.day }; s.camp.rallies += 1; return 'She ran the river wards two cycles ago and won them both. She starts tomorrow, and she has already rearranged the whiteboard.'; }) });
      else add({ t: 'Ask the organiser for the numbers', min: 10, run: () => CP().then((m) => { const pr = m.projection(G); return s.running ? `\u201cWe are at ${Math.round(pr)}. ${pr > 55 ? 'Do not get comfortable.' : pr > 48 ? 'It is a coin, and we are the hand that flips it.' : 'We need doors, and we need you on them.'}\u201d` : '\u201cFile first. Then I can count.\u201d'; }) });
      add({ t: 'Read the precinct polls', min: 10, run: () => CP().then((m) => { const pr = m.projection(G), c = s.camp; return s.running ? `About ${Math.round(pr)} percent. Spent ${fmt(c.spent)}, ${c.rallies} rallies, ${c.doors} rounds of doors, ${c.ads} papers. Election day: ${s.election.day}.` : `You are not on the ballot. Election day: ${s.election.day}.`; }) });
      add({ t: 'Raise money', sub: 'A room of forty and dinner · two hours', min: 120, daily: true, run: () => raise(G, 1) });
      add({ t: 'Work the phones to donors', min: 45, daily: true, run: () => { const got = rint(3, 9) + Math.round(inf(s) / 8); s.funds = (s.funds || 0) + got; return `Twelve calls, five yeses. +${fmt(got)} to the war chest.`; } });
      add({ t: 'Knock on doors with the volunteers', min: 60, daily: true, run: () => { if (s.camp && Number.isFinite(s.camp.doors)) s.camp.doors += 1; approval(2); stand(0.5); const h = pick(hh); return `Sixty doors. ${h ? `At the ${h.fam} house they want ${h.need}.` : ''} The volunteers walk taller for having you with them. +2 approval`; } });
      add({ t: 'Pay for posters and leaflets', sub: 'From the war chest · ' + fmt(30), min: 20, daily: true, off: (s.funds || 0) < 30 ? 'The war chest is short of ' + fmt(30) + '.' : '', run: () => { s.funds -= 30; s.camp = s.camp || { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 }; s.camp.spent = (s.camp.spent || 0) + 30; approval(2); return 'Your face on every lamp post on Main Street by morning. +2 approval'; } });
      add({ t: 'Thank the volunteers', min: 10, run: () => { approval(0.2); return '“We would knock for you in the rain,” one says. “We have.”'; } });
      break;
    }
    case 'counter':
      add({ t: 'Take the letters yourself', min: 30, daily: true, run: () => { approval(1); C(G).nudge('mood', 0.5); return 'Thirty minutes, a stack of letters, and one problem you can fix by phone before you leave. +1 approval'; } });
      add({ t: 'Open the casework book', sub: 'Every ask from home, and what you are doing about it', min: 10, run: () => import('./casework.js').then((m) => m.caseBook(G)).then(() => 'You close the book. The counter staff pretend they were not watching you read it.') });
      add({ t: 'Hear a constituent out', min: 30, daily: true, run: () => { approval(4); const h = pick(hh); C(G).log(`Took a meeting in Esopus about ${h?.need || 'the river'}.`, 'town'); return `It is about ${h?.need || 'the river'}. Nobody from your office had been out to them in months. +4 approval`; } });
      add({ t: 'Take on their case', sub: 'Casework · costs 4 influence', min: 60, daily: true, off: inf(s) < 4 ? 'You need 4 influence.' : '', run: () => import('./casework.js').then((m) => { const r = m.takeCase(G); if (!r) return 'Every family with an ask already has someone on their case. The counter staff look relieved.'; infl(-4); return `“You will actually file it?” The ${r.c.fam} family’s case is opened: ${r.c.t}. ${r.said ? r.said + ' ' : ''}It is in the casework book, and the counter chases it.`; }) });
      break;
    case 'townhall':
      add({ t: 'Hold a town hall', sub: 'An hour and a half, any question', min: 90, daily: true, run: () => { const ok = approval0(s) > 40 || chance(0.45); approval(ok ? 8 : -5); C(G).wire(ok ? 'Packed town hall in Esopus ends in applause' : 'Esopus town hall turns rowdy', 'The Esopus Courier'); return ok ? 'Two hundred people, and a hand at the end. +8 approval' : 'Two hundred people, and forty of them came to shout. −5 approval'; } });
      { const head = !!G.isHead && !!s.money;   // only the head of state spends the public purse; anyone else pays their own way
      add({ t: 'Promise the county a road crew', sub: head ? 'From the treasury · ' + fmt(20) : 'From your own purse', cash: head ? 0 : 20, min: 20, daily: true, off: head && (s.money.treasury || 0) < 20 ? 'The treasury is short of ' + fmt(20) + '.' : '', run: () => { if (head) s.money.treasury -= 20; approval(0.8); return 'The clerk writes your name at the top of the list, and underlines it. +0.8 approval'; } }); }
      add({ t: 'Meet the county clerk', min: 30, daily: true, run: () => { infl(2); return 'The roads out, the pumps, the schools. You leave with a list and the clerk’s private number. +2 influence'; } });
      break;
    case 'parish':
      add({ t: 'Sit in on the Sunday meeting of the Consular Rite', sub: 'Sunday mornings, ten to half past twelve', min: 0, off: G.faith?.sundayOpen?.(G) ? '' : 'The Rite meets here on Sunday mornings.', run: () => G.faith.sundayMeeting(G).then(() => 'You come out into the day.') });
      add({ t: 'Kneel a minute', min: 10, run: () => { stand(0.5); return G.seed.you.lines?.prayer || 'You pray where nobody is scoring it.'; } });
      add({ t: 'Give to the flood fund', cash: 20, min: 10, daily: true, run: () => { approval(1); return 'The verger enters it in the book. The parish will know by Sunday. +1 approval'; } });
      add({ t: 'Stay and help with the shelter', min: 60, daily: true, run: () => { approval(1.5); C(G).nudge('mood', 0.5); return 'Soup, cots and sandbags in the back pews. Nobody makes a speech. +1.5 approval'; } });
      break;
    case 'union':
      add({ t: 'Carry a cot in', min: 15, daily: true, run: () => { C(G).nudge('mood', 0.6); approval(0.5); return 'Somebody takes a photograph. Nobody makes a speech.'; } });
      add({ t: 'Address the local', sub: 'Forty-five minutes on the floor', min: 45, daily: true, run: () => { const ok = approval0(s) > 45 || chance(0.5); approval(ok ? 3 : -2); infl(ok ? 3 : 0); return ok ? 'They bang the tables at the end, which in Local 7 is love. +3 approval, +3 influence' : 'They hear you out with their arms folded. −2 approval'; } });
      add({ t: 'Ask for their endorsement', min: 30, daily: true, off: s.flags?.unionBack ? 'Local 7 already backs you.' : '', run: () => { if (approval0(s) > 55 && chance(0.6)) { (s.flags ||= {}).unionBack = 1; s.funds = (s.funds || 0) + 25; approval(2); return `The steward shakes your hand. Local 7 backs you, and ${fmt(25)} goes to the war chest.`; } return '“Come back after the river is down,” says the steward, “and we will talk.”'; } });
      break;
    case 'wharf':
      add({ t: 'Trade on the floor', sub: 'The stock book, nine to five, from your own purse', min: 10, run: () => import('./market.js').then((m) => G.ui.sheet((doc, done) => { const body = el2('div'); const redraw = () => { body.replaceChildren(); m.marketView(G, body, redraw); }; doc.dataset.timestop = '1'; doc.append(el2('div', 'kick', 'The Grain Exchange \u00b7 the floor'), el2('h2', null, 'Buy and sell'), body, el2('div', 'acts', null, [['Step off the floor', () => done(null)]])); redraw(); })).then(() => { const v = (G.career.s.mkt && Object.values(G.career.s.mkt.stocks).reduce((a, x) => a + x.px * x.own, 0)) || 0; return `You step off the floor. Your holdings stand at ${fmt(v)}; your purse at ${fmt(s.cash || 0)}.`; }) });
      add({ t: "Bet on the exchange", sub: 'Will a stock close today higher than it stands now?', min: 5, run: () => import('./betting.js').then((m) => m.bettingSheet(G, 'market')).then(() => `Your purse stands at ${fmt(s.cash || 0)}.`) });
      add({ t: 'Read the board', min: 5, run: () => `Bread ${(s.bread ?? 1).toFixed(2)}, the guilder ${(s.money?.index ?? 100).toFixed(1)}, and a note in chalk: NO CREDIT TO ANYONE.` });
      add({ t: 'Lend a hand with the sacks', min: 45, daily: true, run: () => { approval(1.5); C(G).nudge('mood', 0.4); s.hunger = clamp((s.hunger ?? 0.5) + 0.15, 0, 1); return 'An hour of sacks with the grain men. Your back will tell you about it tomorrow. +1.5 approval'; } });
      add({ t: 'Hear the merchants on prices', min: 30, daily: true, run: () => { infl(1); return 'Freight is up, the mill is down, and the insurers want a levee before they pay. +1 influence'; } });
      break;
    default:
      add({ t: 'Ask what they need', min: 15, daily: true, run: () => { approval(0.5); return 'They tell you, plainly. You write it down.'; } });
  }
  // the trade itself: your shift, if this is where you work; otherwise a stretch behind the counter learning it
  try {
    const tk = kind === 'wharf' ? (CR.tradeOfCalling(G.seed.you.calling) === 'dock' ? 'dock' : 'exchange') : CR.tradeOfShop(kind), wk = (s.goals || []).find((g) => g.craft && g.craft === tk);
    if (tk && CR.BOOKS[tk]) {
      const B = CR.BOOKS[tk], rk = CR.rankOf(G, tk), mine = !!wk && s.office === 'none' && [].concat(wk.at).some((a) => a === 'shop:' + kind || a === 'district');
      const keeper = G.cast?.list?.find((n) => n.job?.place === name && n.state !== 'gone') || null, first = keeper?.p?.name?.split(' ')[0];
      const act = { t: mine ? 'Work your shift' : `Learn the trade from ${first || 'the keeper'}`, sub: `${B.t}: ${rk.t.toLowerCase()} \u00b7 ${CR.progress(G, tk)}${mine ? '' : ' \u00b7 no pay, only the knowing'}`,
        off: mine && wk.done ? 'Today\u2019s shift is done.' : CR.workedToday(G, tk) ? 'You have worked at it today. Come back tomorrow.' : '',
        run: async () => { const r = await CR.session(G, tk, { n: keeper, count: mine ? 4 : 3, goal: mine }); return r ? `${r.right} of ${r.total} right${r.stopped ? ', and you left it there' : ''}. ${r.up ? `You are a ${r.rank.t.toLowerCase()} ${B.one} now.` : `${CR.cap(CR.progress(G, tk))}.`}` : 'Another time, then.'; } };
      if (mine) A.unshift(act); else A.push(act);
    }
  } catch (e) { console.warn('craft', e); }
  // a hand behind the counter, in any shop with a trade to it
  if (canLend(kind)) { const keeper = G.cast?.list?.find((n) => n.job?.place === name && n.state !== 'gone');
    add({ t: 'Lend the keeper a hand', sub: `A small piece of the trade${s.shopHelp?.[name] ? ` \u00b7 you have helped here ${s.shopHelp[name]} times` : ''}`, off: s.handed?.[name] === s.day ? 'You have helped here today. Come back tomorrow.' : '', run: async () => { await lendHand(G, kind, keeper?.p?.name || 'The keeper', name); return 'You hang the apron back on its nail.'; } }); }
  // things for the house, carted to the canal the same day
  try { for (const g of HH.forSale(G, kind)) add({ t: `${g.t}, for the house`, sub: g.why, cash: g.base, min: 10, off: HH.roomFor(G, g.id) ? '' : `No room for it in ${HH.homeOf(G).short}.`, run: () => HH.buy(G, g.id, name) }); } catch (e) { console.warn('household', e); }
  // the business side: your own shop's till and books first; any other shop can be bought
  const O = []; try { ownerActs(G, kind, name, (o) => O.push(o)); } catch (e) { console.warn('business', e); }
  return ownsHere(G, kind, name) ? [...O, ...A] : [...A, ...O];
}
const approval0 = (s) => s.approval ?? 50;

function raise(G, mult) {
  const s = G.career.s;
  const got = Math.round((rint(6, 18) + Math.round(inf(s) / 4)) * mult);
  s.funds = (s.funds || 0) + got; G.career.nudge('approval', -1, 0, 100);
  const who = pick(['Coalport Mutual', 'Tri-State Growers', 'Local 344', 'The Hargreave Trust', 'Dunmore Freight', 'Riverbend Physicians', 'Pinevale Energy']);
  const ax = pick(['the river levee', 'freight rates', 'the grain tariff', 'land regulation', 'the hospital bond']);
  s.donors = s.donors || []; s.donors.push({ name: who, about: ax, given: got, day: s.day }); if (s.donors.length > 40) s.donors.shift();
  G.career.log(`${who} gave ${fmt(got)} to the war chest. They mentioned ${ax}.`, 'money');
  return `A room of forty and a rubber chicken. ${who} mentioned ${ax} nine times. +${fmt(got)} to the war chest (now ${fmt(s.funds)}), −1 approval: they expect something.`;
}

// the store: a menu that stays open until you leave
export async function storeScene(G, spot) {
  const { ui, career: Cr } = G, s = Cr.s, kind = spot.key, name = spot.label || 'The shop';
  s.shopDay = s.shopDay || {};
  const keeper = G.cast?.list?.find((n) => n.job?.place === name && n.state !== 'gone');
  const role = keeper?.p?.name ? `${keeper.p.name}, behind the counter` : spot.town && spot.town !== 'Esopus' ? spot.town : 'Esopus, Main Street';
  let line = greeting(G, kind, name);
  if (keeper) G.livetalk?.rememberNpc(keeper, line);
  for (let guard = 0; guard < 40; guard++) {
    const list = acts(G, kind, name);
    for (const a of list) if (a.cash) { const P = priceHere(G, name, a.item || a.t, a.cash); a.cash = P.p; a.word = P.word; a.why = P.why; }
    const today = (a) => a.daily && s.shopDay[kind + ':' + a.t] === s.day;
    const choices = list.map((a) => {
      const why = today(a) ? 'Done today' : a.off || ((a.cash || 0) > (s.cash || 0) ? `Your purse is short: ${fmt2(a.cash)}` : '');
      const cost = [a.cash ? `${fmt2(a.cash)}, ${a.word}` : '', a.min ? (a.min >= 60 ? `${+(a.min / 60).toFixed(1)} h` : `${a.min} min`) : ''].filter(Boolean).join(' \u00b7 ');
      return { t: a.t, sub: [a.sub, cost, why].filter(Boolean).join(' \u00b7 '), dis: !!why };
    });
    choices.push({ t: 'Leave', sub: `Purse ${fmt(s.cash || 0)} \u00b7 war chest ${fmt(s.funds || 0)}` });
    const i = await ui.say({ name, role, line, choices });
    // your own words: the person behind the counter answers, and the menu stays
    if (i && typeof i === 'object') { const stopP = ui.sayRaw({ name, role, you: `You: ${i.text}`, line: '\u2026', choices: [{ t: 'Stop waiting' }] }).then(() => { G.livetalk?.abort?.(); return null; }); line = (await Promise.race([answer(G, keeper, i.text, name, line, spot.town), stopP])) || line; continue; }
    if (i == null || i < 0 || i >= list.length) break;
    let a = list[i];
    // a choice with a second menu (the cut, the cloth)
    let sub = a.menu ? a.menu() : null, chosen = null;
    while (sub) {
      const j = await ui.say({ name, role, line: a.sub ? `${a.t}. ${a.sub}.` : a.t, choices: [...sub.map((o) => ({ t: o.t, dis: o.dis })), { t: 'Never mind' }] });
      if (j && typeof j === 'object') continue;
      if (j == null || j < 0 || j >= sub.length) { sub = null; chosen = null; break; }
      const r = sub[j].run(); if (r && r.next) { sub = r.next; continue; } chosen = r; sub = null;
    }
    if (a.menu && chosen == null) { line = 'Anything else?'; continue; }
    const res = a.menu ? chosen : await a.run();
    if (a.cash) s.cash = +((s.cash || 0) - a.cash).toFixed(1);
    if (a.min) G.clock.minute += a.min;
    if (a.daily) s.shopDay[kind + ':' + a.t] = s.day;
    bus.emit('shop', { kind, t: a.t });
    line = res || 'Done.';
  }
  ui.endTalk();
}

function greeting(G, kind, name) {
  const s = G.career.s;
  const g = {
    barber: 'The chair is free and the strop is warm. “The usual, or are we trying something?”',
    tailor: 'Bolts of cloth to the ceiling and a tape measure around the cutter’s neck.',
    cafe: 'Coffee on the stove, pie under glass, and every table listening to every other.',
    bakery: 'Flour on everything. The last of the morning’s loaves are on the rack.',
    hotel: 'Brass, palms and a dining room that has seen three governors.',
    market: `Market Row. Bread is ${(s.bread ?? 1).toFixed(2)} a loaf and the fish came in wet.`,
    grocer: 'Dry goods in sacks, tins on the shelves, and a slate of who owes what.',
    apothecary: 'Brown bottles, brass scales, and the smell of camphor.',
    iron: 'Nails by the pound, rope by the fathom, and a queue of people with wet houses.',
    chandlery: 'Lamp oil, rope, pumps on order. The wharf crews come and go.',
    courier: 'The Esopus Courier. Presses at the back, a reporter at every desk, and one of them already standing up.',
    kiosk: 'The press kiosk. Today’s papers, damp at the edges, and a vendor who knows every reporter in town.',
    campaign: `The campaign block. Phones, a kettle, maps of the precincts on the wall, and volunteers who still believe it. The war chest stands at ${fmt(s.funds || 0)}.`,
    counter: `${(G.seed?.you?.name || '').trim().split(/\s+/).pop() || 'The'} District Office, Esopus. People waiting with letters, and the sign-up sheet by the door.`,
    townhall: 'Esopus Town Hall. The county clerk has a list of roads out and a pencil behind one ear.',
    parish: 'Klein Oranje Parish. The back pews are stacked with sandbags.',
    union: 'Kings Bend Union Hall, Local 7. Tonight it is a shelter: cots, a kettle, a radio.',
    wharf: 'The Grain Exchange. Weights, chalk, and men who have read the river all their lives.',
  }[kind];
  return g || `${name}. What can they do for you?`;
}

async function answer(G, n, text, name, said, town = 'Esopus') {
  const LT = G.livetalk;
  if (n && LT?.up && LT.reply) {
    n._ctx = `You work at ${name} in ${town} and are serving the person in front of you at the counter. Answer in one or two sentences about your trade, the town, or what they just said.`;
    try { const r = await LT.reply(n, text, (t) => G.ui.setLine(t), said); if (r?.text) return r.text; } catch (e) { } finally { n._ctx = null; }
  }
  if (n && LT?.offline) { try { const r = LT.offline(n, text); if (r) return r; } catch (e) { } }
  return pick(['“Can’t say I know,” they say, wiping the counter. “But I’ll ask around.”', '“That is the talk of the street,” they say. “Everyone has a view.”', '“Hm,” they say, and think about it properly before they go on.']);
}
