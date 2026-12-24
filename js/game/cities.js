// The Republic beyond the capital: every state's capital is a town you can go to, built the first time you arrive, in
// that state's own way of building (the original's house styles by culture), as big as its people, with what the
// state lives by standing at its edge (cranes on the docks, stacks over the mills, a headframe over the pits, grain
// elevators, a campus, timber yards, gas derricks, windmills on the polders). Each has its State House (a governor's
// desk for the governor of that state), a square, a church, a high street of shops with the original's names, and a
// station. You go by train, from Esopus Union Station or from the phone; the journey takes hours by how far it is.
import { Builder } from '../world/kit.js';
import { buildTown, styleFor, landmarkFor, titleCase } from '../world/townkit.js';
import { STATE_DEF } from './atlasdata.js';
import { Traffic } from '../vehicle.js';
import { el, bus, clamp, fmtTime, rng } from '../util.js';
import { rep, repWord } from './streetlife.js';

const BUILT = new Map();
export const builtCities = () => BUILT;
// the state's own League ground, on the open land south of its capital, built in that city's architecture
function hostGround(G, n, b) {
  const cx = (b.x0 + b.x1) / 2, cz = b.z1 + 64;
  Promise.all([import('../world/stadium.js'), import('./leagueid.js')]).then(([S, I]) => {
    const out = S.buildHostStadium(G, I.teamIdentity(n), { cx, cz }); const C = BUILT.get(n); if (C) C.stadiumBuilt = out;
    G.director?.spots.push({ kind: 'hostground', key: 'ground:' + n, label: I.teamIdentity(n).ground, x: cx, y: 1.1, z: cz + 31, r: 4.5, room: 'city:' + n, state: n });
  }).catch((e) => console.warn('host ground', e));
  return { cx, cz };
}
export const homeState = 'Nieuw Oranje';
export const cityStates = (G) => (G.seed.states || STATE_DEF).filter((s) => s.n !== homeState);
const defOf = (n) => STATE_DEF.find((s) => s.n === n) || { col: 3, row: 1 };
const originOf = (k) => ({ x: 30000 + (k % 5) * 5000, z: -10000 + Math.floor(k / 5) * 5000 });
export function trip(fromN, toN) { const a = defOf(fromN), b = defOf(toN), d = Math.hypot(a.col - b.col, a.row - b.row); return { hours: Math.round((0.8 + d * 0.55) * 4) / 4, fare: Math.round(6 + d * 5) }; }
export const whereAmI = (G) => { const k = G.room?.key || ''; return k.startsWith('city:') ? k.slice(5) : homeState; };

export function buildCity(G, n) {
  if (BUILT.has(n)) return BUILT.get(n);
  const list = cityStates(G), k = Math.max(0, list.findIndex((s) => s.n === n)), st = list[k] || { n, cult: 'midlands', pop: 2 }, O = originOf(k);
  const cols = clamp(Math.round(2 + (st.pop || 2) * 0.8), 3, 6), rows = clamp(Math.round(2 + (st.pop || 2) * 0.7) & ~1, 2, 6);
  const xs = Array.from({ length: cols + 1 }, (_, i) => O.x + i * 56), zs = Array.from({ length: rows + 1 }, (_, j) => O.z + (j - rows / 2) * 50);
  const mid = Math.floor(cols / 2), hj = rows / 2;
  const civic = [
    { block: `${mid},${hj - 1}`, kind: 'statehouse', key: 'statehouse:' + n, label: `The State House of ${n}`, sign: `STATE HOUSE \u00b7 ${n.toUpperCase()}`, face: 1, sub: 'The governor, the legislature, the state\u2019s own business' },
    { block: `0,${hj - 1}`, kind: 'hospital', key: 'hospital:seat:' + n, label: `${n} General Hospital`, sign: `${n.toUpperCase()} GENERAL HOSPITAL`, face: 1, sub: 'Wards, surgery and the dispensary' },
    { block: `${mid},${hj}`, kind: 'square', label: `${n} Square` },
    { block: `0,${hj}`, kind: 'station', key: 'station:' + n, label: `${n} Station`, sign: `${n.toUpperCase()} STATION`, face: -1, sub: 'Trains to Esopus and every capital' },
    { block: `${cols - 1},${hj}`, kind: 'school', key: 'school:' + n, label: `The ${n} Common School`, sign: `${n.toUpperCase()} COMMON SCHOOL`, face: -1, sub: 'Classes nine till three, Monday to Friday' },
    { block: `${cols - 1},${hj - 1}`, kind: 'church', key: 'church:' + n, label: st.creed === 'kerk' ? 'The Grote Kerk' : st.creed === 'latin' ? 'St. Mary\u2019s' : 'The meeting house', face: 1, sub: 'Open' },
  ];
  const B = new Builder(G.phys, G.M);
  const T = buildTown(B, G.M, { name: n, style: styleFor(st.cult), seed: 9000 + k * 31, xs, zs, main: O.z, floors: (st.pop || 2) > 3.5 ? [3, 7] : [2, 5], civic, ground: true, landmark: landmarkFor(st), room: { key: 'city:' + n, name: n, sub: `Capital of the state of ${n}` } });
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes);
  G.B.rooms.push(...B.rooms);
  for (const sp of T.spots) G.director?.spots.push({ ...sp, room: 'city:' + n, state: n });
  G.crowd?.addArea(n, T.lanes, T.bounds, clamp(0.55 + (st.pop || 2) * 0.12, 0.6, 1));
  const tr = new Traffic(G.scene, T.traffic, clamp(Math.round(6 + (st.pop || 2) * 2), 8, 16)); G.zones?.zoneOut.push(...tr.list.map((c) => c.m));
  const b = T.bounds; G.tickers?.push((dt, blocks, minute) => { const p = G.player.body.pos; if (p.x > b.x0 - 200 && p.x < b.x1 + 200 && p.z > b.z0 - 200 && p.z < b.z1 + 200) tr.update(dt, blocks, minute); });
  const C = { n, st, O, T, station: T.pois['station:' + n], statehouse: T.pois['statehouse:' + n], square: T.pois.square };
  try { C.stadium = hostGround(G, n, T.bounds); } catch (e) { console.warn('host ground', e); }
  BUILT.set(n, C); return C;
}

// where you step off: a city's station, Esopus Union Station, or the Capitol's plaza
function arrivalOf(G, n) {
  if (n === 'Esopus') { const a = G.city?.agencies?.['station:esopus']; return a ? { x: a.x, y: 0.4, z: a.z + 1.5, label: 'Esopus Union Station' } : { x: 962, y: 0.4, z: -6, label: 'Esopus' }; }
  if (n === 'The Capitol') { const r = G.B.rooms.find((x) => x.key === 'plaza'); return { x: r ? (r.x0 + r.x1) / 2 : 90, y: (r?.y0 ?? 0) + 0.4, z: r ? (r.z0 + r.z1) / 2 : 0, label: 'The East Plaza' }; }
  const C = buildCity(G, n), s = C.station || C.square; return { x: s.x, y: 0.5, z: s.z + (s === C.station ? -1.5 : 0), label: C.station ? `${n} Station` : n };
}
export async function travel(G, to) {
  const C = G.career, s = C.s, here = whereAmI(G), dest = to === 'Esopus' || to === 'The Capitol' ? homeState : to, tr = trip(here, dest);
  const now = ((G.clock.minute % 1440) + 1440) % 1440;
  if (now + tr.hours * 60 > 23 * 60) { G.ui.toast(`The last train has gone. The first in the morning is at six; it is ${tr.hours} hours to ${to}.`, 6000); return false; }
  if ((s.cash || 0) < tr.fare) { G.ui.toast(`The fare is \u0192${tr.fare}. Your purse is short.`, 5000); return false; }
  await G.ui.fade(true, 600);
  try { s.cash -= tr.fare; const A = arrivalOf(G, to); G.clock.minute += tr.hours * 60; G.setTime?.(G.clock.minute); G.teleport(A.x, A.y, A.z, Math.PI); G.waypoint = null;
    C.log(`Took the train to ${to}: ${tr.hours} hours, \u0192${tr.fare}.`, 'town'); s.travels = (s.travels || 0) + 1; (s.visited ||= {})[to] = s.day;
    bus.emit('travel', to); setTimeout(() => G.ui.toast(`${to}. ${A.label}, ${fmtTime(((G.clock.minute % 1440) + 1440) % 1440)}.`, 'gold'), 900);
  } catch (e) { console.warn('travel', e); }
  await G.ui.fade(false, 900); return true;
}

// the timetable: from a station's ticket window, or the phone
export function timetable(G, b, redraw, close) {
  const here = whereAmI(G), s = G.career.s, now = ((G.clock.minute % 1440) + 1440) % 1440;
  b.append(el('p', { class: 'note' }, `You are in ${here === homeState ? (G.room?.key === 'district' ? 'Esopus' : 'the capital') : here}. The Republic\u2019s trains run from six in the morning; the last arrives by eleven at night. Purse \u0192${Math.round(s.cash || 0)}.`));
  const row = (to, sub) => { const t = trip(here, to === 'Esopus' || to === 'The Capitol' ? homeState : to), late = now + t.hours * 60 > 23 * 60;
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, to), el('div', { class: 'm' }, `${sub} \u00b7 ${t.hours} h \u00b7 \u0192${t.fare}${s.visited?.[to] ? ' \u00b7 last there day ' + s.visited[to] : ''}${s.rep?.[to === 'The Capitol' ? '' : to] != null ? ' \u00b7 you are ' + repWord(rep(G, to)) + ' there' : ''}`),
      el('div', { class: 'acts' }, el('button', { class: 'btn small' + (late ? '' : ' primary'), onclick: async () => { G.phone?.close?.(); close?.(); await travel(G, to); if (!close) redraw?.(); } }, late ? 'No train tonight' : 'Take the train')))); };
  row('The Capitol', 'Nieuw Oranje VII: the House, the Senate, the Court'); row('Esopus', 'Home: the seventh district, Kings Bend');
  for (const st of cityStates(G)) row(st.n, `${titleCase(st.cult || '')} country \u00b7 ${st.note || ''}`.replace(/^ \u00b7 /, ''));
}

// ------------------------------------------------------------------ what there is to do in a town
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export async function stationScene(G, sp) {
  return G.ui.sheet((doc, done) => { const b = el('div'); const draw = () => { b.replaceChildren(); timetable(G, b, () => done(null), () => done(null)); }; doc.append(el('div', { class: 'kick' }, sp.label), el('h2', null, 'The timetable'), b, el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Not today'))); draw(); });
}
export async function stateHouseScene(G, sp) {
  try {
  const s = G.career.s, n = sp.state || (sp.key || '').split(':')[1];
  if (s.office === 'gov' && s.officeState === n) { const CA = await import('./careers.js'); if (await CA.governorDesk?.(G)) return; }
  const st = (G.seed.states || []).find((x) => x.n === n) || {}, gov = (await import('./careers.js')).holderOf?.(G, 'gov:' + n);
  const ch = [{ t: 'Ask what the state needs from the capital', k: 'need' }, { t: `Ask for ${gov?.n || 'the governor'}\u2019s support on the ${s.bill?.title || 'bill'}`, k: 'bill' }, { t: 'Leave your card', k: 'bye' }];
  for (let round = 0; round < 3; round++) {
    const i = await G.ui.say({ name: `The State House of ${n}`, role: gov?.n ? `Governor ${gov.n}` : 'The governor\u2019s office', line: round ? 'Anything else?' : `Marble, a rotunda smaller than the Capitol\u2019s and prouder of it. The governor\u2019s secretary knows who you are. \u201c${G.address || 'Sir'}. ${n} does not see many from the capital.\u201d`, choices: ch });
    const k = ch[i]?.k; if (!k || k === 'bye') break;
    if (k === 'need') await G.ui.say({ name: 'The governor\u2019s secretary', role: n, line: `${st.note || ''} Unrest ${Math.round(st.unrest ?? 20)} in a hundred; the state leans ${st.lean > 5 ? 'Federalist' : st.lean < -5 ? 'Commonwealth' : 'whichever way the wind is'}. \u201cWhat we need is someone in that building who has been here.\u201d`, choices: [{ t: 'I have been here now.' }] });
    if (k === 'bill') { const ok = Math.random() < 0.5 + (s.standing || 40) / 300; if (ok && !s['sh:' + n + ':' + s.day]) { s['sh:' + n + ':' + s.day] = 1; G.career.nudge('standing', 1.5, 0, 100); G.career.log(`The governor of ${n} will put in a word for the ${s.bill?.title || 'bill'}.`, 'whip'); }
      await G.ui.say({ name: gov?.n || 'The governor', role: `Governor of ${n}`, line: ok ? '\u201cI will call our delegation tonight. You came all this way; that counts for something here.\u201d' : '\u201cI will read it. That is all I promise anyone from the capital.\u201d', choices: [{ t: 'Thank you.' }] }); }
  }
  } finally { G.ui.endTalk(); }
}
// a shop on any high street: what it sells, a word with the keeper, the town's mood
// who keeps a shop: the name over the door (DE VRIES GROCER is Mr. or Mrs. De Vries), or the street's own families
export function keeperName(nm, day) {
  const r = rng('shop:' + nm + ':' + day), t = pick(['Mrs. ', 'Mr. ', 'Old ', ''], r); nm = String(nm).toUpperCase();
  let own = null; const pos = nm.match(/^([A-Z][A-Z .-]*?)'S\b/); if (pos) own = pos[1];
  else if (!/^THE\b/.test(nm)) { const w = nm.split(/\s+/).filter((x) => x !== '&'); if (w.length > 1) own = w.slice(0, -1).join(' ').replace(/\s*&.*$/, ''); }
  // a sign that only names the trade (FLORIST, CAFE ZEVEN, TOY SHOP) says nothing about who keeps it
  if (own && /^(CAFE|CAF\u00c9|FLORIST|BARBER|LAUNDRY|WATCHMAKER|WINE|PHOTOGRAPHER|TOBACCONIST|TOY|BAKERY|BAKKERIJ|GROCER|HOEDENMAKER|BOOKS?|BUTCHER|CHEMIST|TAILOR|HAT|SHOE|FISH|NEW|OLD|GRAND|CITY|CORNER)$/.test(own.split(' ')[0]) || /^(DE|HET|THE)( (GOUDEN|ZWARTE|WITTE|OUDE|NIEUWE|BLAUWE|RODE|GOLDEN|OLD|NEW|GRAND)\b.*)?$/.test(own)) own = /^BAKKERIJ\s+(\S+)/.exec(nm)?.[1] || null;
  if (!own || own.length < 2) own = pick(['MABIE', 'HASBROUCK', 'DE WITT', 'ELTING', 'ROOSA', 'TEN BROECK', 'OSTRANDER', 'VAN AKEN', 'SCHOONMAKER', 'DUBOIS', 'BEEKMAN', 'KIERSTED'], r);
  return (t + titleCase(own.toLowerCase())).trim();
}
export async function townShopScene(G, sp) {
  try {
  const s = G.career.s, nm = String(sp.name || sp.label), r = rng('shop:' + nm + ':' + s.day), where = sp.state || 'Esopus';
  const k = /DINER|CAFE|TEA|LUNCH|TAVERN|PASTRY/.test(nm) ? 'eat' : /BAKER|GROCER|BAKKERIJ|DAIRY|CHEESE|BUTCHER|FISH/.test(nm) ? 'food' : /LEDGER|NEWS|BOOK|STATIONER/.test(nm) ? 'paper' : /BARBER/.test(nm) ? 'barber' : /BANK|SAVINGS|INSURANCE|LOAN/.test(nm) ? 'bank' : 'shop';
  const keeper = keeperName(nm, s.day);
  const E = s.eco || {}, mood = E.unemp > 0.09 ? 'Trade is thin. Half the street is buying on tick.' : E.unemp < 0.05 ? 'Busy. I could take on a hand if I could find one.' : 'Steady. Nobody is getting rich.';
  const buy = { eat: ['A coffee and a slice of pie', 3, () => { s.hunger = Math.max(0, (s.hunger || 0) - 0.4); return 'Hot, and the pie is better than it has any right to be.'; }], food: ['A loaf and something for later', 4, () => { s.hunger = Math.max(0, (s.hunger || 0) - 0.3); return 'Wrapped in paper, still warm.'; }],
    paper: ['The papers', 1, () => { setTimeout(() => import('../ui/papers.js').then((m) => m.openPapers(G, 'home')), 400); const w = s.wire?.[0]; return w ? `You buy the morning papers. The front page: ${w.h || w.t || w}.` : 'You buy the morning papers.'; }], barber: ['A shave', 4, () => { s.groomed = s.day; G.career.nudge('approval', 0.2, 0, 100); return 'Hot towel, a straight razor, and the chair\u2019s opinions on the capital.'; }],
    bank: ['Ask about the rates', 0, () => `\u201c${E.conf > 0.55 ? 'Lending, carefully' : 'Not lending, mostly'}. ${E.why?.[0]?.t || ''}\u201d`], shop: ['Something small for the house', 6, () => 'You leave with a parcel under your arm and the keeper\u2019s good opinion.'] }[k];
  const SL = await import('./streetlife.js'), town = SL.townHere(G) || where, pf = SL.priceFactor(G, town), rv = SL.rep(G, town); buy[1] = Math.round(buy[1] * pf * 100) / 100;
  const greet = rv >= 20 ? ` \u201cFor you, the friends\u2019 price.\u201d` : rv <= -20 ? ' The price on the card has been changed recently, in pencil.' : '';
  const ch = [{ t: `${buy[0]}${buy[1] ? ' \u00b7 \u0192' + buy[1] : ''}`, k: 'buy' }, { t: 'Lend the keeper a hand', sub: 'Behind the counter for a while', k: 'hand' }, { t: 'How is trade?', k: 'trade' }, { t: `What does ${where} think of the capital?`, k: 'think' }, { t: 'Good day.', k: 'bye' }];
  for (let round = 0; round < 4; round++) {
    const i = await G.ui.say({ name: titleCase(nm), role: `${where} \u00b7 ${keeper}`, line: round ? 'Anything else?' : `${pick(['A bell over the door.', 'The smell of the trade.', 'A counter worn pale in the middle.'], r)} ${keeper} looks up. \u201c${G.address || 'Afternoon'}.\u201d${greet}`, choices: ch });
    const c = ch[i]?.k; if (!c || c === 'bye') break;
    if (c === 'buy') { if ((s.cash || 0) < buy[1]) { G.ui.toast('Your purse is short.'); continue; } s.cash -= buy[1]; await G.ui.say({ name: keeper, role: titleCase(nm), line: buy[2](), choices: [{ t: 'Thank you.' }] }); bus.emit('talk', { shop: nm }); }
    if (c === 'hand') { G.ui.endTalk?.(); const TD = await import('../world/towndetail.js'), MG = await import('./minigames.js'); await MG.lendHand(G, TD.interiorOf(nm), keeper, titleCase(nm)); break; }
    if (c === 'trade') await G.ui.say({ name: keeper, role: titleCase(nm), line: `\u201c${mood} Bread is \u0192${(E.bread ?? s.bread ?? 2).toFixed?.(2)}.\u201d`, choices: [{ t: 'I hear you.' }] });
    if (c === 'think') { const st = (G.seed.states || []).find((x) => x.n === where) || {}; await G.ui.say({ name: keeper, role: titleCase(nm), line: `\u201c${st.unrest > 30 ? 'That it has forgotten us.' : st.lean > 10 ? 'That it spends what we earn.' : st.lean < -10 ? 'That it listens to the banks and not the halls.' : 'That it is a long way off, and so are you, mostly.'}\u201d`, choices: [{ t: 'Fair.' }] }); G.career.nudge('approval', 0.05, 0, 100); }
  }
  } finally { G.ui.endTalk(); }
}
