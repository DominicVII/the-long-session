// Treaties that do something. The week's treaty goes to the Senate and is voted on, by name, two days after you send
// it. Each senator weighs it against their own state (the dairy counties against grain sold cheap abroad, the ports for
// open harbours), against their party, and against their view of the army. Once in force, its articles work on the
// economy and the treasury for as long as it runs. The realm answers it, so does its rival, and so do the trades it
// helps and hurts. Every four weeks the papers count what it has done. A realm that sours may break an article, and
// the head of the government may protest, let it pass, or give notice. Treaties made across the table with a
// delegation get the same aftermath.
import { rng, bus, clamp } from '../util.js';
import { REALMS } from './state.js';
import { REALM, dipOf, hooks } from './diplomacy.js';

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// the treasury is counted in thousands
const fmt = (n) => '\u0192' + Math.round(Math.abs(n)).toLocaleString('en-US') + ' thousand';
const nm = (tr) => String(tr.t || '').replace(/^(A|An|The) /, (m) => m.toLowerCase());
const were = (k) => (/^the (salt isles|free marches)$/i.test(REALMS[k] || '') ? 'were' : 'was');
const pick = (r, a) => a[Math.floor(r() * a.length)];
export const ADJ = { reach: 'Reach', marches: 'Marches', horn: 'Horn', pale: 'Pale', rift: 'Rift', isles: 'Isles' };

// the trades a state lives on, read from its description
const TRADE = {
  farm: [/grain|corn|hogs|dairy|orchard|marsh/i, 'the farmers'], cattle: [/cattle/i, 'the cattle ranchers'],
  mill: [/mill|foundr|steel/i, 'the mill and foundry hands'], port: [/dock|port|passes through|shipyard|coast/i, 'the dockers and shipowners'],
  commerce: [/commercial|bank|insurance|market town/i, 'the counting-houses'], coal: [/seam|coal|timber/i, 'the miners and loggers'],
  fish: [/fishing|fleet/i, 'the fishing families'],
};
// every article: what it does (eco: the same levers the economy reads; week: the treasury each week; cash: once),
// who it costs and who it helps at home, what a senator against it says, and what it does, in a line
export const ART = {
  // what a realm asks of the Republic
  'grain at the old price': { name: 'Grain Treaty', eco: { grain: -0.05 }, cost: 'farm', why: 'our farmers would sell to them below the market', fx: 'grain goes to them at the old price, and bread at home is a shade dearer' },
  'the river forts left unmanned': { name: 'River Forts Treaty', eco: { army: -8 }, hawk: 1, why: 'it leaves the river open to them', fx: 'the river forts stand empty, and the army is a little smaller' },
  'a seat at the tariff table': { name: 'Tariff Convention', week: -18, cost: 'mill', why: 'they would sit at the table where our duties are set', fx: 'their delegate sits when the tariff is set, and the customs take a little less' },
  'open passes for their herds': { name: 'Passes Treaty', eco: { farm: -0.02 }, cost: 'cattle', why: 'their herds would undersell ours', fx: 'their herds come through the passes, and cattle prices soften' },
  'their courts trusted for their own people': { name: 'Courts Convention', order: 1, why: 'the law of the Republic would stop at their door', fx: 'their people in the Republic answer to their own courts' },
  'no garrison past the fords': { name: 'Treaty of the Fords', eco: { army: -6 }, hawk: 1, why: 'the fords are where they crossed last time', fx: 'no garrison stands past the fords' },
  'a lower duty on their cloth': { name: 'Cloth Convention', eco: { mill: -0.04 }, week: -12, cost: 'mill', gain: 'commerce', why: 'the mills cannot match their prices', plus: 'cheaper cloth sells in every shop', fx: 'their cloth comes in cheaper, and the mill towns feel it' },
  'free harbour for their ships': { name: 'Harbour Treaty', eco: { dock: 0.02 }, week: -15, gain: 'port', why: 'the harbour dues go with it', plus: 'their ships bring trade to the quays', fx: 'their ships berth free: the docks are busier and the harbour dues lighter' },
  'their merchants heard in our courts': { name: 'Merchants\u2019 Convention', gain: 'commerce', order: 0.5, why: 'foreign houses would sue ours in our own courts', plus: 'trade follows a court that will hear it', fx: 'their merchants may sue in our courts' },
  'the border survey redone': { name: 'Survey Treaty', hawk: 0.5, why: 'every survey moves the line toward them', fx: 'surveyors from both sides walk the border again' },
  'coal on credit': { name: 'Coal Credit Agreement', eco: { coal: 0.05 }, cash: -250, gain: 'coal', why: 'it is credit to a realm that has never paid', plus: 'the seams sell more', fx: 'coal goes to them on credit: the seams are busier, and the debt sits on the treasury' },
  'no soldiers within a day\u2019s ride': { name: 'Frontier Treaty', eco: { army: -8 }, hawk: 1.4, why: 'it strips the frontier', fx: 'the frontier garrisons are pulled back a day\u2019s ride' },
  'the refugees counted and fed': { name: 'Refugee Convention', week: -22, mood: 1, order: 0.7, why: 'we cannot feed our own', fx: 'the refugee camps are counted and fed at the Republic\u2019s cost' },
  'their envoy given a house': { name: 'Envoy\u2019s Treaty', cash: -30, why: 'it is a house on the Mall for a spy', fx: 'their envoy keeps a house on the Mall' },
  'their dead brought home': { name: 'Treaty of the Graves', cash: -60, mood: 1, why: 'it opens the war again', fx: 'their dead are brought home from the frontier graves' },
  'the fishing banks shared': { name: 'Banks Convention', eco: { fish: -0.06 }, cost: 'fish', why: 'our fleet already comes home light', fx: 'their boats fish our banks in the season, and our catch is smaller' },
  'salt duty lifted': { name: 'Salt Convention', week: -10, gain: 'fish', why: 'the duty pays for the lights on the coast', plus: 'curing is cheaper for the fleet', fx: 'salt comes in free, and curing is cheaper for the fleet' },
  'a lighthouse on the south reef': { name: 'Reef Light Treaty', cash: -150, eco: { ship: 0.02 }, gain: 'port', why: 'we would build it and they would use it', plus: 'fewer wrecks', fx: 'a lighthouse stands on the south reef, and there are fewer wrecks for both' },
  // what a realm gives
  'grain sold to us in a bad winter': { eco: { grain: 0.06 }, cost: 'farm', costW: 0.4, gain: 'mill', why: 'their grain would undersell ours', plus: 'bread holds its price in a bad winter', fx: 'their grain comes to our markets when ours is short' },
  'their ports open to our ships': { eco: { ship: 0.05, dock: 0.03 }, gain: 'port', plus: 'our ships would trade in their ports', fx: 'our ships trade in their ports: the lines and the docks are busier' },
  'an end to raids on the border farms': { eco: { farm: 0.02 }, mood: 2, gain: 'farm', plus: 'the border farms would sleep at night', fx: 'there are no raids on the border farms' },
  'their vote with us in the councils': { allies: 3, plus: 'it is a friend when the realms meet', fx: 'their vote goes with ours when the realms meet' },
  'coal and timber at the treaty price': { eco: { mill: 0.03, arms: 0.03, coal: -0.04 }, gain: 'mill', cost: 'coal', costW: 0.7, why: 'their coal would undersell our seams', plus: 'the works would run cheaper', fx: 'their coal and timber come at the treaty price: the works are cheaper to run, and our own seams are undersold' },
};
const artOf = (t) => ART[t] || { fx: t };
const noteOf = (G, n) => (G.seed.states || []).find((x) => x.n === n)?.note || '';
const tradesOf = (G, st) => Object.keys(TRADE).filter((k) => TRADE[k][0].test(noteOf(G, st)));
export const treatyName = (k, ask) => `the ${ADJ[k] || cap(REALMS[k] || k)} ${artOf(ask).name || 'Treaty'}`;

// ---------------------------------------------------------------- the Senate's count
// one senator's lean on the treaty: party, your standing, the realm, their state's trades, their view of the army
function lean(G, row, T, res) {
  const s = G.career.s, [st, party, name] = row, p = G.seed.people.find((x) => x.name === name), pos = p?.pos || [0, 0, 0, 0];
  const mine = G.seed.you?.party, rel = s.realms?.[T.k] || 0, tr = tradesOf(G, st), why = [];
  let v = 0.5 + (party === mine ? 0.14 : party === 'IND' ? 0 : -0.12) + (s.standing - 50) / 400 + rel / 450;
  for (const [i, t] of [[1, T.ask], [2, T.give]]) {
    const a = artOf(t), soft = res && i === 1 ? 0.4 : 1;
    if (a.cost && tr.includes(a.cost)) { const d = 0.28 * (a.costW || 1) * soft; v -= d; why.push([-d, `${a.why} (Article ${i === 1 ? 'I' : 'II'})`]); }
    if (a.gain && tr.includes(a.gain)) { v += 0.18; why.push([0.18, a.plus || 'it helps the state']); }
    if (a.hawk && pos[2] > 20) { const d = 0.12 * a.hawk * Math.min(2, pos[2] / 40) * soft; v -= d; why.push([-d, `${a.why}: they want a strong army`]); }
    if (a.order && pos[1] < -20) { const d = 0.08 * a.order * soft; v -= d; why.push([-d, `${a.why}: they put order first`]); }
    if ((a.cash || a.week) && pos[0] < -20) { const d = 0.07 * soft; v -= d; why.push([-d, `the treasury pays for it, and they would rather it did not`]); }
  }
  if (party === mine) why.push([0.14, 'they sit with your party']); else if (party !== 'IND') why.push([-0.12, 'they sit on the other side of the aisle']);
  v += (rng('tv:' + name + ':' + T.wk + (T.sent ? ':v' : ''))() - 0.5) * 0.26;
  why.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  return { name, st, party, v, aye: v > 0.5, firm: Math.abs(v - 0.5) > 0.12, why };
}
export function whip(G, T, res) {
  const rows = (G.seed.senate || []).map((r) => lean(G, r, T, res)), n = rows.length || 46, aye = rows.filter((r) => r.aye).length;
  return { rows, n, aye, nay: n - aye, need: Math.ceil(n * 2 / 3), doubt: rows.filter((r) => !r.firm).length };
}

// ---------------------------------------------------------------- in force
function applyArt(G, a, sign, half) {
  const s = G.career.s, E = s.eco, k = sign * (half ? 0.5 : 1); if (!E) return;
  for (const [x, d] of Object.entries(a.eco || {})) {
    if (x === 'grain') E.grain = clamp(E.grain + d * k, 0.3, 1.8);
    else if (x === 'army') E.army = clamp(E.army + d * k, 20, 400);
    else if (E.sec?.[x]) E.sec[x].cap = clamp(E.sec[x].cap * (1 + d * k), 0.5, 2);
  }
  if (a.cash && sign > 0) s.money.treasury = Math.round((s.money.treasury || 0) + a.cash * (half ? 0.5 : 1));
  if (a.mood && sign > 0) G.career.nudge('mood', a.mood, -50, 50);
}
// the week's treaty, ratified: into the realm's treaties, at work on the economy, and the story starts
function ratify(G, V) {
  const C = G.career, s = C.s, k = V.k, R = dipOf(G).realms[k], E = s.eco || {};
  const tr = { type: 'senate', id: 'sen' + V.wk, t: treatyName(k, V.ask), from: s.day, until: s.day + 3 * 365, lift: V.res ? 8 : 12, art: [V.ask, V.give], res: !!V.res,
    base: { bread: +(s.bread || 0), army: Math.round(E.army || 0), treasury: Math.round(s.money?.treasury || 0) }, paid: 0, log: [] };
  R.treaties = (R.treaties || []).filter((x) => x.id !== tr.id); R.treaties.push(tr);
  applyArt(G, artOf(V.ask), 1, V.res); applyArt(G, artOf(V.give), 1, false);
  const al = artOf(V.give).allies; if (al) for (const o of Object.keys(REALMS)) if (o !== k) s.realms[o] = clamp((s.realms[o] || 0) + (REALM[k]?.rival === o ? -al : al / 2), -100, 100);
  s.realms[k] = clamp((s.realms[k] || 0) + (V.res ? 8 : 15), -100, 100); C.nudge('standing', 2, 0, 100);
  aftermath(G, k, tr, { senate: V.voted });
  return tr;
}
// what follows any treaty: the realm's answer, its rival's, the trades at home, a letter, and the count every four weeks
export function aftermath(G, k, tr, o = {}) {
  const s = G.career.s, q = (s.treatyFx ||= []);
  q.push({ day: s.day + 1, kind: 'abroad', k, id: tr.id || tr.type }, { day: s.day + 1, kind: 'letter', k, id: tr.id || tr.type }, { day: s.day + 2, kind: 'home', k, id: tr.id || tr.type }, { day: s.day + 3, kind: 'rival', k, id: tr.id || tr.type });
  if (!tr.id) tr.id = tr.type + ':' + s.day;
  for (const x of q) if (x.id === tr.type && x.k === k) x.id = tr.id;
  tr.base ||= { bread: +(s.bread || 0), army: Math.round(s.eco?.army || 0), treasury: Math.round(s.money?.treasury || 0) };
  tr.log ||= []; tr.paid ||= 0; tr.next = s.day + 28;
  if (o.senate) tr.log.push({ d: s.day, t: `Ratified by the Senate, ${o.senate.aye} to ${o.senate.nay} (${o.senate.need} needed).` });
}
const find = (G, k, id) => (dipOf(G).realms[k]?.treaties || []).find((x) => x.id === id);

// the realm's own papers, its rival's, and the trades at home: told as the papers tell it, with more than one view
function abroad(G, k, tr, r) {
  const rn = REALMS[k], C = G.career, res = tr.res, word = REALM[k]?.word || '';
  const camp = {
    reach: ['the grain lords call it bread bought with patience', 'the war party calls it a bribe the Republic will want back'],
    marches: ['the valley councils call it the first honest line drawn in a generation', 'the old families say a line on paper has never kept a herd from straying'],
    horn: ['the merchant houses price it as a good bargain', 'the guilds say the Republic got the better of the bargain, as it always does'],
    pale: ['the council says nothing, which in the Pale is approval', 'the frontier lords say the Republic will break it first, and they will be ready'],
    rift: ['the temples ring for it', 'the zealots call it a peace with the unfaithful and preach against it'],
    isles: ['the captains drink to it', 'the harbour masters ask who will keep it when the fleets meet'],
  }[k] || ['its friends welcome it', 'its critics call it a mistake'];
  const resWord = res ? ` The Senate\u2019s reservation is read aloud in their council, and not kindly.` : '';
  const t = `In ${rn}, ${camp[0]}; ${camp[1]}.${resWord}`;
  C.wire(`${cap(rn)} on ${nm(tr)}: ${pick(r, ['a bargain, or a bribe?', 'two views in their council', 'welcome, and a warning'])}`, 'The Wire');
  tr.log.push({ d: G.career.s.day, t });
  dipOf(G).news.unshift(`Day ${G.career.s.day}: ${t}`);
  if (res) G.career.s.realms[k] = clamp((G.career.s.realms[k] || 0) - 2, -100, 100);
  void word;
}
function letter(G, k, tr) {
  const s = G.career.s, rn = REALMS[k], res = tr.res;
  const body = res
    ? `Excellency,\n\nMy Council has the treaty, and the reservation your Senate wrote into it. We will keep our side of it to the letter, as you have kept yours. You will understand that the letter is all we will keep.\n\nWe will speak of the reservation again.\n\nThe Envoy of ${rn}`
    : `Excellency,\n\nMy Council has the treaty, ratified, and has ordered it read in every town of ${rn}. ${artOf(tr.art?.[1]).fx ? cap(artOf(tr.art[1]).fx) + ', as we promised.' : ''} We will remember who brought it to a vote.\n\nWith the respect of my government,\nThe Envoy of ${rn}`;
  (s.pendingMail ||= []).push({ id: 88000 + (s.day % 500) * 6 + Object.keys(REALMS).indexOf(k), from: `The Envoy of ${rn}`, subject: cap(tr.t), kind: 'foreign', day: s.day, at: '9:00 am', read: false, answered: false, body });
}
function home(G, k, tr, r) {
  const C = G.career, losers = new Set(), winners = new Set();
  const art = tr.art || [];
  for (const t of art) { const a = artOf(t); if (a.cost) losers.add(a.cost); if (a.gain) winners.add(a.gain); }
  // a treaty made across the table: who its settlement costs and who it helps, by the question it settled
  const BY = { grain: ['mill', 'farm'], tariff: ['mill', 'commerce'], lanes: ['port', null], fish: ['fish', null], border: [null, 'farm'] }[tr.type];
  if (!art.length && BY) { if (BY[0]) losers.add(BY[0]); if (BY[1]) winners.add(BY[1]); }
  const stOf = (tk) => (G.seed.states || []).filter((x) => TRADE[tk]?.[0].test(x.note || '')).map((x) => x.n).slice(0, 2);
  const parts = [];
  for (const tk of losers) { const sts = stOf(tk); if (sts.length) parts.push(`in ${sts.join(' and ')}, ${TRADE[tk][1]} count what it costs them`); }
  for (const tk of winners) { const sts = stOf(tk); if (sts.length) parts.push(`in ${sts.join(' and ')}, ${TRADE[tk][1]} expect to do well by it`); }
  if (!parts.length) parts.push('the trades shrug: nobody at home gains or loses much by it, and the argument is about the realm itself');
  const t = cap(parts.join('; ')) + '.';
  C.wire(`${cap(tr.t)}: who wins at home, and who pays`, 'The Ledger');
  tr.log.push({ d: C.s.day, t });
  if (losers.size && !winners.size) C.nudge('approval', -0.6, 0, 100); else if (winners.size && !losers.size) C.nudge('approval', 0.6, 0, 100);
  void r;
}
function rival(G, k, tr, r) {
  const s = G.career.s, C = G.career, rv = REALM[k]?.rival; if (!rv || !REALMS[rv]) return;
  const warm = (s.realms[rv] || 0) > 25, t = warm
    ? `${cap(REALMS[rv])}, on good terms with the Republic, asks quietly what ${REALMS[k]} ${were(k)} given, and whether the same is on offer.`
    : `${cap(REALMS[rv])}\u2019s papers call the treaty with ${REALMS[k]} ${pick(r, ['a knife sold to a neighbour', 'proof the Republic chooses its friends badly', 'a bargain made against them'])}.`;
  s.realms[rv] = clamp((s.realms[rv] || 0) - (warm ? 1 : 3), -100, 100);
  C.wire(`${cap(REALMS[rv])} answers the treaty with ${REALMS[k]}`, 'The Wire');
  tr.log.push({ d: s.day, t }); dipOf(G).news.unshift(`Day ${s.day}: ${t}`);
}
// every four weeks: what it has done, in numbers the papers can print
function count(G, k, tr) {
  const s = G.career.s, C = G.career, E = s.eco || {}, b = tr.base || {}, weeks = Math.max(1, Math.round((s.day - tr.from) / 7));
  const bits = [];
  if (b.bread) bits.push(`bread is ${(+s.bread || 0).toFixed(2)} (it was ${b.bread.toFixed(2)} when it was signed)`);
  if (tr.art?.some((t) => artOf(t).eco?.army)) bits.push(`the army stands at ${Math.round(E.army || 0)} (${b.army})`);
  if (tr.paid) bits.push(`the treasury has paid ${fmt(tr.paid)} under it`);
  const fx = (tr.art || []).map((t) => artOf(t).fx).filter(Boolean);
  const t = `${weeks} weeks of ${nm(tr)}: ${fx.length ? fx.join('; ') + '. ' : ''}${bits.length ? cap(bits.join('; ')) + '.' : ''} ${tr.breach ? `${cap(REALMS[k])} has not kept Article II since day ${tr.breach.day}.` : ''}`.trim();
  tr.log.push({ d: s.day, t }); C.wire(`${cap(tr.t)}, ${weeks} weeks on`, 'The Ledger');
  (E.why ||= []).unshift({ d: s.day, t }); if (E.why.length > 20) E.why.length = 20;
  tr.next = s.day + 28;
}

function daily(G) {
  const C = G.career, s = C.s, dd = dipOf(G), r = rng('trty' + s.day);
  // the follow-ups that are due
  const q = s.treatyFx || [];
  for (const x of q.filter((y) => y.day <= s.day)) {
    const tr = find(G, x.k, x.id); if (!tr) continue;
    try { if (x.kind === 'abroad') abroad(G, x.k, tr, r); else if (x.kind === 'letter') letter(G, x.k, tr); else if (x.kind === 'home') home(G, x.k, tr, r); else if (x.kind === 'rival') rival(G, x.k, tr, r); } catch (e) { console.warn('treaty fx', e); }
  }
  s.treatyFx = q.filter((y) => y.day > s.day);
  for (const [k, R] of Object.entries(dd.realms)) for (const tr of R.treaties || []) {
    if (!tr.log) continue;   // an old treaty, from before treaties had an aftermath
    // the treasury's side, a day at a time
    const wk = (tr.art || []).reduce((a, t) => a + (artOf(t).week || 0) * (tr.res && t === tr.art[0] ? 0.5 : 1), 0);
    if (wk) { s.money.treasury = Math.round((s.money.treasury || 0) + wk / 7); tr.paid = Math.round((tr.paid || 0) - wk / 7); }
    if (s.day >= (tr.next || 0)) count(G, k, tr);
    // a realm that sours may stop keeping its side
    if (tr.type === 'senate' && !tr.breach && !tr.notice && (s.realms[k] || 0) < -30 && r() < 0.02) {
      tr.breach = { day: s.day }; applyArt(G, artOf(tr.art?.[1]), -1, false);
      const t = `${cap(REALMS[k])} has stopped keeping Article II of ${nm(tr)}: ${artOf(tr.art?.[1]).fx ? 'no more of ' + tr.art[1] : 'its side of it'}.`;
      tr.log.push({ d: s.day, t }); C.wire(`${cap(REALMS[k])} breaks ${nm(tr)}`, 'The Republic Record'); dd.news.unshift(`Day ${s.day}: ${t}`);
      bus.emit('notify', { from: 'The Foreign advisor', text: `${t} You can protest, let it pass, or give notice. It is on the Diplomacy page.` });
    }
    // a breach left alone wears the treaty down
    if (tr.breach && !tr.breach.answered && s.day - tr.breach.day > 10) { tr.breach.answered = 'let pass'; tr.lift = Math.max(0, tr.lift - 6); C.nudge('standing', -1, 0, 100); }
  }
}

// ---------------------------------------------------------------- the Diplomacy page's part
function viewTreaty(G, k, tr, box, redraw) {
  const C = G.career, s = C.s, head = G.career.s.office === 'sov', E = (t, css, x) => { const n = document.createElement(t); if (css) Object.assign(n.style, css); if (x != null) n.textContent = x; return n; };
  const card = E('div', { fontSize: '13px', margin: '4px 0 2px', padding: '6px 8px', borderLeft: '2px solid rgba(240,201,106,.5)', background: 'rgba(255,255,255,.03)' });
  card.append(E('div', { fontWeight: '600' }, `\u2713 ${cap(tr.t)}${tr.notice ? ' (notice given)' : ''}, in force to day ${tr.until}`));
  if (tr.art) tr.art.forEach((t, i) => card.append(E('div', { opacity: 0.85 }, `Article ${i ? 'II' : 'I'}: ${t}${i === 0 && tr.res ? ', with the Senate\u2019s reservation' : ''}. ${cap(artOf(t).fx || '')}.`)));
  else if (tr.terms) card.append(E('div', { opacity: 0.85 }, `The terms: ${tr.terms}.`));
  for (const L of (tr.log || []).slice(-3)) card.append(E('div', { opacity: 0.7, marginTop: '2px' }, `Day ${L.d}: ${L.t}`));
  if (head) {
    const row = E('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' });
    const b = (t, fn) => { const x = document.createElement('button'); x.className = 'btn small'; x.textContent = t; x.onclick = () => { fn(); redraw?.(); }; row.append(x); };
    if (tr.breach && !tr.breach.answered) {
      b('Protest the breach', () => { tr.breach.answered = 'protest'; s.realms[k] = clamp((s.realms[k] || 0) - 2, -100, 100); const ok = rng('amends' + tr.id + s.day)() < 0.5 + (s.standing - 50) / 150;
        const t = ok ? `${cap(REALMS[k])} answers the protest: Article II will be kept again.` : `${cap(REALMS[k])} answers the protest with a protest of its own.`;
        if (ok) { applyArt(G, artOf(tr.art?.[1]), 1, false); tr.breach = null; } tr.log.push({ d: s.day, t }); C.wire(t, 'The Republic Record'); C.log(t, 'foreign'); });
      b('Let it pass', () => { tr.breach.answered = 'let pass'; tr.lift = Math.max(0, tr.lift - 6); C.nudge('standing', -1, 0, 100); tr.log.push({ d: s.day, t: 'The Republic lets the breach pass, for now.' }); });
    }
    if (!tr.notice && tr.type === 'senate') b('Give notice (ninety days)', () => { tr.notice = s.day; tr.until = Math.min(tr.until, s.day + 90); s.realms[k] = clamp((s.realms[k] || 0) - 8, -100, 100);
      const t = `The Republic gives ${REALMS[k]} ninety days\u2019 notice: ${nm(tr)} ends on day ${tr.until}.`; tr.log.push({ d: s.day, t }); C.wire(t, 'The Republic Record'); C.log(t, 'foreign'); dipOf(G).news.unshift(`Day ${s.day}: ${t}`); });
    if (row.childNodes.length) card.append(row);
  }
  box.append(card);
}
// a treaty that runs its term: its articles stop working
function expire(G, k, tr) {
  if (tr.type !== 'senate') return;
  if (!tr.breach) applyArt(G, artOf(tr.art?.[1]), -1, false);
  applyArt(G, artOf(tr.art?.[0]), -1, tr.res);
}

// ---------------------------------------------------------------- the week's treaty, start to finish
export function sentOf(G) { const E = G.career.s.exec; return E?.vote || null; }
export function send(G, T, res) {
  const C = G.career, s = C.s, E = s.exec, rn = REALMS[T.k];
  T.sent = s.day; T.res = !!res; const W = whip(G, T, res);
  E.vote = { wk: T.wk, k: T.k, ask: T.ask, give: T.give, res: !!res, day: s.day + 2, count: [W.aye, W.n] };
  T.done = `Sent to the Senate${res ? ', with a reservation on Article I' : ''}. The vote is on day ${s.day + 2}, in the evening. The whips count ${W.aye} for and ${W.nay} against, with ${W.need} needed.`;
  C.wire(`The treaty with ${rn} goes to the Senate`, 'The Republic Record'); C.log(T.done, 'exec'); C.done('treaty');
  // the debate, in the papers the next morning: the loudest voice on each side, by name
  const by = W.rows.slice().sort((a, b) => a.v - b.v), against = by[0], forr = by[by.length - 1];
  (s.treatyDebate ||= []).push({ day: s.day + 1, k: T.k, a: against && { n: against.name, st: against.st, w: against.why.find((x) => x[0] < 0)?.[1] }, f: forr && { n: forr.name, st: forr.st, w: forr.why.find((x) => x[0] > 0)?.[1] } });
  return T.done;
}
export function vote(G) {
  const C = G.career, s = C.s, E = s.exec, V = E?.vote; if (!V || V.voted) return null;
  const T = { k: V.k, ask: V.ask, give: V.give, wk: V.wk, sent: true }, W = whip(G, T, V.res), ok = W.aye >= W.need, rn = REALMS[V.k];
  V.voted = { day: s.day, aye: W.aye, nay: W.nay, need: W.need, ok, roll: W.rows.map((r) => [r.name, r.st, r.aye ? 1 : 0]) };
  const name = treatyName(V.k, V.ask);
  if (ok) { ratify(G, V); const t = `The Senate ratifies ${name}, ${W.aye} to ${W.nay}. It is in force from tomorrow.`; C.wire(t, 'The Republic Record'); C.log(t, 'exec'); bus.emit('notify', { from: 'The Senate', text: `${t} The Diplomacy page has its articles and what follows.` }); dipOf(G).news.unshift(`Day ${s.day}: ${cap(name)} is ratified, ${W.aye} to ${W.nay}.`); }
  else { s.realms[V.k] = clamp((s.realms[V.k] || 0) - 6, -100, 100); C.nudge('standing', -2, 0, 100); const t = `The treaty with ${rn} falls short in the Senate, ${W.aye} to ${W.nay}: ${W.need} were needed.`; C.wire(t, 'The Republic Record'); C.log(t, 'exec'); bus.emit('notify', { from: 'The Senate', text: t }); dipOf(G).news.unshift(`Day ${s.day}: ${t}`); }
  (E.past ||= []).unshift({ ...V, t: name }); if (E.past.length > 20) E.past.length = 20;
  E.vote = null;
  return V.voted;
}
function debate(G) {
  const s = G.career.s, C = G.career, L = s.treatyDebate || [];
  for (const d of L.filter((x) => x.day <= s.day)) {
    const rn = REALMS[d.k];
    if (d.a?.w) C.wire(`Senator ${d.a.n} of ${d.a.st} against the treaty with ${rn}: \u201c${cap(d.a.w.replace(/ \(Article [I]+\)$/, ''))}.\u201d`, 'The Courier');
    if (d.f?.w) C.wire(`Senator ${d.f.n} of ${d.f.st} for it: \u201c${cap(d.f.w)}.\u201d`, 'The Republic Record');
  }
  s.treatyDebate = L.filter((x) => x.day > s.day);
}

export function startTreaties(G) {
  hooks.view = (G2, k, tr, box, redraw) => { if (tr.log) viewTreaty(G2, k, tr, box, redraw); else return false; return true; };
  hooks.expire = expire;
  hooks.settled = (G2, k, tr) => aftermath(G2, k, tr);
  bus.on('newday', () => { try { debate(G); daily(G); } catch (e) { console.warn('treaties day', e); } });
  // the vote: in the evening of its day
  setInterval(() => {
    try { const s = G.career?.s, V = s?.exec?.vote; if (!V || !G.running) return; const m = ((G.clock.minute % 1440) + 1440) % 1440; if (s.day > V.day || (s.day === V.day && m >= 18 * 60)) vote(G); } catch (e) { console.warn('treaty vote', e); }
  }, 3000);
}

export { ensureTreatyRegistry, registerTreaty, renewTreaty } from './world_depth.js';

export { ratifyTreaty, addTreatyReservation, withdrawFromTreaty } from './world_depth.js';
