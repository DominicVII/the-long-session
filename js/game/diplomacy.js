// Diplomacy: a world of six realms that each want things, settle them, and move on.
// Nothing is perpetual. A realm sends its envoy only while there is a question open between you. A question is talked
// over across meetings (daily if it is urgent, every few days if not), and it ends: in an agreement, which becomes a
// treaty with a term and leaves the realm quiet for weeks; or in a breakdown, which cools things and can, at the worst,
// come to blows. Relations drift back toward each realm's own temper, so a cold year does not stay cold for ever, and a
// treaty lifts the level they drift to. Wars wear both sides down until someone sues for peace. Realms quarrel and make
// friends with each other too, and the papers report it. The head of the government may open talks on any subject.
import { clamp, rng, bus, el } from '../util.js';
import { REALMS } from './state.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
// treaties.js fills these in: what follows a treaty, how one is shown, and what happens when one runs out
export const hooks = { view: null, expire: null, settled: null };
// each realm's own temper (where its relations rest), what it cares about, and its rival
export const REALM = {
  reach:   { base: 0, cares: ['grain', 'border', 'tariff'], rival: 'pale', word: 'proud, grain-rich, and keeping a settled northern frontier since the Peace of the Reach' },
  marches: { base: 0, cares: ['border', 'grain'], rival: 'rift', word: 'farmers with long memories about where a border runs' },
  horn:    { base: 10, cares: ['tariff', 'lanes'], rival: 'isles', word: 'merchants; everything has a price, and the price is negotiable' },
  pale:    { base: -5, cares: ['border', 'tariff'], rival: 'reach', word: 'patient, cold, and never first to blink' },
  rift:    { base: -5, cares: ['border', 'lanes'], rival: 'marches', word: 'quarrelsome, devout, and quick to feel slighted' },
  isles:   { base: 15, cares: ['lanes', 'fish'], rival: 'horn', word: 'sailors; they want the sea lanes open and their fleet left alone' },
};

// the questions realms raise, and what each settlement does
const ISSUES = {
  grain:  { t: 'Grain at the ration price', ask: (r) => `${cap(REALMS[r])} asks for ten thousand measures of grain at the ration price; their harvest is short.`, give: 'sell them the grain', half: 'sell half, at a fair price', treaty: 'A grain agreement', eco: { grain: -0.06, cash: 380 }, days: 60 },
  border: { t: 'The border', ask: (r) => `${cap(REALMS[r])} wants the patrols kept to an agreed line and the forts on the frontier pulled back.`, give: 'draw the line where they ask', half: 'a joint survey, and patrols on both sides pulled back a mile', treaty: 'A border settlement', eco: { army: -20 }, days: 120 },
  tariff: { t: 'The tariff', ask: (r) => `${cap(REALMS[r])} wants its traders let through the docks without our tariff.`, give: 'waive the tariff for their ships', half: 'halve it, if they halve theirs', treaty: 'A commercial treaty', eco: { dock: 0.04, ship: 0.03, cash: -120 }, days: 90 },
  lanes:  { t: 'The sea lanes', ask: (r) => `${cap(REALMS[r])} wants our warships kept out of the straits their merchantmen use.`, give: 'keep the navy out of the straits', half: 'shared patrols, flags of both on every ship', treaty: 'A sea-lanes accord', eco: { ship: 0.04 }, days: 90 },
  fish:   { t: 'The fishing grounds', ask: (r) => `${cap(REALMS[r])} wants its boats let onto the Grey Banks in the season.`, give: 'open the Banks to them', half: 'open them on alternate weeks', treaty: 'A fisheries convention', eco: { fish: -0.03, cash: 150 }, days: 90 },
  peace:  { t: 'An end to the fighting', ask: (r) => `${cap(REALMS[r])} has sent to ask for an armistice and terms.`, give: 'a peace on the lines as they stand', half: 'an armistice now, and terms to be settled', treaty: 'A peace treaty', eco: { army: -40 }, days: 365, peace: true },
  pact:   { t: 'A friendship pact', ask: (r) => `${cap(REALMS[r])} proposes a pact of friendship and consultation.`, give: 'sign the pact', half: 'a pact of consultation only', treaty: 'A pact of friendship', eco: {}, days: 180, warm: true },
  amity:  { t: 'A lasting peace', ask: (r) => `${cap(REALMS[r])} will hear a proposal for a lasting peace: a treaty of amity, the frontier fixed for good, disputes to arbitration.`, give: 'a treaty of amity, frontier and arbitration both', half: 'arbitration of disputes, the frontier left for later', treaty: 'A treaty of amity', eco: { army: -25 }, days: 720, warm: true, lift: 26 },
  aid:    { t: 'Relief after a disaster', ask: (r) => `${cap(REALMS[r])} has had a flood and asks for relief: blankets, grain and doctors.`, give: 'send everything they ask for', half: 'send doctors and blankets', treaty: 'A relief undertaking', eco: { grain: -0.03, cash: -250 }, days: 30, warm: true },
};
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const label = (v) => (v >= 60 ? 'close' : v >= 25 ? 'warm' : v > -25 ? 'correct' : v > -60 ? 'cold' : 'hostile');

export function dipOf(G) {
  const s = G.career.s;
  if (!s.dip) {
    s.dip = { realms: {}, news: [] };
    for (const k of Object.keys(REALMS)) s.dip.realms[k] = { issue: null, treaties: [], quietUntil: s.day + 2 + (k.length % 4), broke: 0, war: false };
    // the story's own delegation becomes the first question, and it ends when it is settled
    const ev = (s.events || []).find((e) => e.key === 'reach' && e.state !== 'done');
    if (ev) { const k = ev.realm || 'reach'; open(G, k, 'grain', { next: s.day, urgent: true, quiet: true }); }
  }
  return s.dip;
}
const D = (G, k) => dipOf(G).realms[k];
const atWar = (G, k) => !!(D(G, k)?.war || (G.career.s.conflict?.war && G.career.s.conflict.k === k));
export const canTreat = (G) => G.career.s.office === 'sov';

function open(G, k, type, o = {}) {
  const s = G.career.s, R = D(G, k), I = ISSUES[type]; if (!R || !I || R.issue) return null;
  R.issue = { type, t: I.t, ask: I.ask(k), since: s.day, rounds: 0, patience: o.ours ? 4 : 3 + (REALM[k].base > 0 ? 1 : 0), next: o.next ?? s.day + 1, urgent: !!o.urgent, ours: !!o.ours, offered: null };
  if (!o.quiet) G.career.wire(`${cap(REALMS[k])} ${o.ours ? 'agrees to talks' : 'opens talks'}: ${I.t.toLowerCase()}.`, 'The Wire');
  return R.issue;
}

// the treaty's terms work on the economy while it runs
function applyEco(G, eco, sign = 1) {
  const s = G.career.s, E = s.eco; if (!E) return;
  if (eco.grain) E.grain = clamp(E.grain + eco.grain * sign, 0.3, 1.8);
  if (eco.army) E.army = clamp(E.army + eco.army * sign, 20, 400);
  for (const k of ['dock', 'ship', 'fish']) if (eco[k]) E.sec[k].cap = clamp(E.sec[k].cap * (1 + eco[k] * sign), 0.5, 2);
  if (eco.cash && sign > 0) s.money.treasury = Math.round((s.money.treasury || 0) + eco.cash);
}

// a question settled: a treaty, quiet for weeks, and warmer relations from now on
function settle(G, k, how) {
  const s = G.career.s, R = D(G, k), q = R.issue, I = ISSUES[q.type], C = G.career;
  const full = how === 'full', days = Math.round(I.days * (full ? 1 : 0.7));
  const tr = { type: q.type, t: I.treaty + (full ? '' : ' (limited)'), from: s.day, until: s.day + days, lift: Math.round((I.lift || 12) * (full ? 1 : 0.6)), terms: full ? I.give : I.half };
  R.treaties = R.treaties.filter((x) => x.type !== q.type); R.treaties.push(tr);
  applyEco(G, Object.fromEntries(Object.entries(I.eco).map(([a, b]) => [a, b * (full ? 1 : 0.5)])));
  s.realms[k] = clamp((s.realms[k] || 0) + (full ? 18 : 10) + (I.warm ? 8 : 0), -100, 100);
  if (I.peace) { R.war = false; if (s.conflict?.k === k) s.conflict = null; const w = G.seed.world || {}; w.heat = clamp((w.heat || 0) - 40, 0, 100); C.nudge('mood', 4, -50, 50); C.nudge('approval', 3, 0, 100); }
  R.issue = null; R.quietUntil = s.day + 18 + Math.floor(rng('q' + k + s.day)() * 20); R.broke = 0;
  const line = `${tr.t} with ${REALMS[k]}: ${full ? I.give : I.half}. It runs to day ${tr.until}.`;
  C.log(line, 'foreign'); C.note(line); C.wire(`${tr.t} with ${REALMS[k]} is signed.`, 'The Republic Record');
  news(G, `Day ${s.day}: ${tr.t} with ${REALMS[k]} after ${q.rounds} meeting${q.rounds === 1 ? '' : 's'}.`);
  try { hooks.settled?.(G, k, tr); } catch (e) { console.warn('treaty aftermath', e); }
  return tr;
}
// talks broken off: colder, and quiet for a while; a broken border talk with a hostile realm may come to blows
function breakOff(G, k, why) {
  const s = G.career.s, R = D(G, k), q = R.issue, C = G.career;
  s.realms[k] = clamp((s.realms[k] || 0) - (q.type === 'pact' || q.type === 'aid' ? 6 : 14), -100, 100); R.broke++;
  R.issue = null; R.quietUntil = s.day + 8 + Math.floor(rng('b' + k + s.day)() * 10);
  C.log(`Talks with ${REALMS[k]} on ${q.t.toLowerCase()} broke down: ${why}`, 'foreign'); C.wire(`Talks with ${REALMS[k]} break down.`, 'The Wire');
  news(G, `Day ${s.day}: talks with ${REALMS[k]} on ${q.t.toLowerCase()} broke down.`);
  if (q.type === 'border' && s.realms[k] < -65 && R.broke >= 2 && !atWar(G, k) && rng('w' + k + s.day)() < 0.5) war(G, k);
}
function war(G, k) {
  const s = G.career.s, R = D(G, k), C = G.career, w = G.seed.world = G.seed.world || {};
  R.war = true; R.warSince = s.day; w.foe = k; w.heat = clamp((w.heat || 0) + 25, 0, 100);
  s.conflict = s.conflict || { k, war: true, acts: [], pressure: 0, due: s.day + 30 };
  C.wire(`Shots on the frontier: ${REALMS[k]} and the Republic are at war.`, 'The Republic Record'); C.nudge('mood', -6, -50, 50);
  bus.emit('notify', { from: 'The duty officer', text: `It has come to fighting with ${REALMS[k]}, sir. The Situation Room is manned.` });
  news(G, `Day ${s.day}: war with ${REALMS[k]}.`);
}
const news = (G, t) => { const d = dipOf(G); d.news.unshift(t); if (d.news.length > 30) d.news.length = 30; };

// once a day, for every realm
function dipDay(G) {
  const s = G.career.s, dd = dipOf(G), r = rng('dip' + s.day), C = G.career;
  // today's meeting is put on the schedule fresh each morning
  s.events = (s.events || []).filter((e) => e.key !== 'reach');
  for (const [k, R] of Object.entries(dd.realms)) {
    // treaties run out; their lift on relations goes with them
    for (const tr of R.treaties.filter((x) => x.until < s.day)) { C.log(`${cap(tr.t)}${tr.type === 'senate' ? '' : ` with ${REALMS[k]}`} has run its term.`, 'foreign'); try { hooks.expire?.(G, k, tr); } catch (e) { console.warn(e); } if (ISSUES[tr.type]) applyEco(G, ISSUES[tr.type].eco, -0.5); if (!R.issue && ['tariff', 'border', 'grain', 'lanes', 'fish'].includes(tr.type) && s.realms[k] > -30) R.renew = tr.type; }
    R.treaties = R.treaties.filter((x) => x.until >= s.day);
    // relations drift toward where this realm rests, lifted by every treaty in force; war drags them down
    const rest = REALM[k].base + R.treaties.reduce((a, x) => a + x.lift, 0) - (R.broke * 4);
    const v = s.realms[k] ?? 0;
    s.realms[k] = +clamp(R.war ? v - 0.6 : v + (rest - v) * 0.015, -100, 100).toFixed(1);
    // war wears both sides down: after some weeks someone sues for peace
    if (atWar(G, k)) { const since = R.warSince || s.conflict?.started || s.day, weeks = (s.day - since) / 7; if (R.issue?.type !== 'peace' && weeks > 1 && r() < 0.1 + weeks * 0.03) { R.issue = null; open(G, k, 'peace', { next: s.day, urgent: true }); } }
    // a new question, when the realm is not resting after the last one
    if (!R.issue && s.day >= R.quietUntil) {
      const tension = Math.max(0, -(s.realms[k] ?? 0)) / 100, warm = Math.max(0, s.realms[k] ?? 0) / 100;
      if (R.renew && r() < 0.3) { open(G, k, R.renew, { next: s.day + 1 }); R.renew = null; }
      else if (r() < 0.025 + tension * 0.07) { const cares = REALM[k].cares; open(G, k, cares[Math.floor(r() * cares.length)], { next: s.day + 1 + Math.floor(r() * 2), urgent: tension > 0.5 }); }
      else if (r() < warm * 0.03 && !R.treaties.some((x) => x.type === 'pact')) open(G, k, 'pact', { next: s.day + 2 });
      else if (r() < 0.006) open(G, k, 'aid', { next: s.day, urgent: true });
    }
    // talks going on: a meeting today?
    const q = R.issue;
    if (q && s.day >= q.next) {
      // one delegation an hour: the first at six, the next earlier in the afternoon, never two at once
      const taken = new Set((s.events || []).filter((e) => e.state !== 'done' && e.state !== 'missed').map((e) => e.hour)), hour = [18, 16, 17, 15, 19, 14].find((h) => !taken.has(h)) ?? 18;
      if (canTreat(G)) s.events.push({ key: 'reach', realm: k, t: `${q.rounds ? 'Talks resume' : 'A delegation'} from ${REALMS[k]}: ${q.t.toLowerCase()}`, d: q.ask, hour, room: 'exec', by: 'The Foreign advisor', state: 'pending' });
      else execTalks(G, k);   // the head of the government handles it; you read about it
    }
  }
  // the realms among themselves
  if (r() < 0.12) {
    const ks = Object.keys(REALMS), a = ks[Math.floor(r() * ks.length)], b = REALM[a].rival, good = r() < 0.45;
    news(G, `Day ${s.day}: ${cap(REALMS[a])} and ${REALMS[b]} ${good ? 'agree a truce on their own frontier' : 'trade insults over a seized ship'}.`);
    C.wire(`Abroad: ${REALMS[a]} and ${REALMS[b]} ${good ? 'patch up their quarrel' : 'are at odds again'}.`, 'The Wire');
    if (!good) s.realms[b] = clamp((s.realms[b] || 0) + (s.realms[a] < 0 ? 2 : -1), -100, 100);   // the enemy of my enemy
  }
  G.director?.drawBoard?.();
}

// when you do not hold the chair, the head of the government meets them
function execTalks(G, k) {
  const s = G.career.s, R = D(G, k), q = R.issue, r = rng('ex' + k + s.day); q.rounds++;
  const temper = s.exec?.temper || 'careful', give = temper === 'a dealer' ? 0.55 : temper === 'stubborn' ? 0.2 : temper === 'cold' ? 0.25 : 0.4;
  const x = r();
  if (x < give) settle(G, k, x < give / 2 ? 'full' : 'half');
  else if (q.rounds >= q.patience) breakOff(G, k, `the ${temper === 'a dealer' ? 'President would not pay their price' : 'President would not move'}.`);
  else { q.next = s.day + (q.urgent ? 1 : 3); G.career.wire(`Talks with ${REALMS[k]} on ${q.t.toLowerCase()}: no agreement yet, and they will meet again.`, 'The Wire'); }
}

// ------------------------------------------------------------------ the meeting itself, in your office
// returns the outcome; the scene speaks it
export function meetingTerms(G, k) {
  const s = G.career.s, R = D(G, k), q = R?.issue; if (!q) return null;
  const I = ISSUES[q.type], v = s.realms[k] ?? 0, round = q.rounds + 1;
  return { q, I, v, round, realm: REALMS[k], temper: REALM[k].word,
    history: q.rounds ? `This is the ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][q.rounds] || 'next'} meeting on it. ${q.offered ? `Last time you offered to ${q.offered}.` : 'Last time nothing was offered.'} Their patience is ${q.rounds >= q.patience - 1 ? 'nearly gone' : 'holding'}.` : 'This is the first meeting on it.',
    choices: [
      { k: 'full', t: `Agree: ${I.give}`, sub: 'they will sign tonight' },
      { k: 'half', t: `Offer: ${I.half}`, sub: v > 20 ? 'they are likely to take it' : v > -30 ? 'they may take it' : 'they will probably want more' },
      { k: 'wait', t: 'Ask for time: meet again', sub: q.urgent ? 'tomorrow evening' : 'in a few days' },
      { k: 'no', t: q.type === 'peace' ? 'Refuse: the war goes on' : 'Refuse, and close the question', sub: 'they will remember it' },
    ] };
}
export function meetingAnswer(G, k, choice) {
  const s = G.career.s, R = D(G, k), q = R?.issue; if (!q) return { done: true, line: 'There is nothing left between us tonight. Good evening.' }; q.rounds++;
  const v = s.realms[k] ?? 0, r = rng('m' + k + s.day + q.rounds)();
  if (choice === 'full') { settle(G, k, 'full'); return { done: true, line: `Then it is agreed. I will have the text drawn up tonight, and our seal on it by morning.` }; }
  if (choice === 'half') {
    const p = clamp(0.45 + v / 150 + (q.rounds - 1) * 0.12 + (q.ours ? 0.1 : 0), 0.1, 0.92);
    if (r < p) { settle(G, k, 'half'); return { done: true, line: `It is less than we came for. It is more than we feared. We will take it.` }; }
    q.offered = ISSUES[q.type].half;
    if (q.rounds >= q.patience) { breakOff(G, k, 'they would not take half, and their patience ran out.'); return { done: true, broke: true, line: `We have come back ${q.rounds} times for half a loaf. We will not come again.` }; }
    q.next = s.day + (q.urgent ? 1 : 2 + Math.floor(r * 3)); return { line: `Half is not enough. We will put it to the Council and come back ${q.urgent ? 'tomorrow' : 'in a few days'}.` };
  }
  if (choice === 'wait') {
    if (q.rounds >= q.patience) { breakOff(G, k, 'you asked for time once too often.'); return { done: true, broke: true, line: `Time is the one thing we have run out of. Good evening.` }; }
    q.next = s.day + (q.urgent ? 1 : 3 + Math.floor(r * 3)); s.realms[k] = clamp(v - 2, -100, 100);
    return { line: `Then we will wait. Not for ever. We will come back ${q.urgent ? 'tomorrow' : 'within the week'}.` };
  }
  breakOff(G, k, 'you refused.');
  return { done: true, broke: true, line: q.type === 'peace' ? `Then the guns will say it for us.` : `Then we will stop asking. You will not like what we do instead.` };
}
// missed meeting: colder, a day's delay, a little less patience
export function missedMeeting(G, k) {
  const s = G.career.s, R = D(G, k), q = R?.issue; if (!q) return;
  q.patience -= 1; q.next = s.day + 1; s.realms[k] = clamp((s.realms[k] || 0) - 6, -100, 100);
  if (q.patience <= q.rounds) breakOff(G, k, 'you kept them waiting, and they went home.');
}
// you send for them
export function invite(G, k, type) { const R = D(G, k); if (R.issue) return 'Talks are already open.'; const q = open(G, k, type, { ours: true, next: G.career.s.day + 1 }); if (!q) return 'They will not talk about that.'; return `${cap(REALMS[k])} will send its envoy to your office tomorrow at six.`; }

export function startDiplomacy(G) {
  dipOf(G);
  bus.on('newday', () => { try { dipDay(G); } catch (e) { console.warn('diplomacy day', e); } });
}

// ------------------------------------------------------------------ the Diplomacy page
export function diplomacyView(G, b, redraw) {
  const s = G.career.s, dd = dipOf(G), chair = canTreat(G);
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'The realms'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px', fontSize: '13px' } }, 'Each realm raises a question only when it has one. Talks run over meetings until they end in a treaty or a breakdown, and a settled realm leaves you be for weeks. Relations drift back toward each realm\u2019s own temper; treaties lift it.'));
  for (const [k, R] of Object.entries(dd.realms)) {
    const v = s.realms[k] ?? 0, q = R.issue, w = atWar(G, k);
    const box = el('div', { style: { padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } });
    box.append(el('div', { style: { display: 'flex', justifyContent: 'space-between' } }, el('b', null, cap(REALMS[k])), el('span', { style: { color: w ? '#e39a8a' : v >= 25 ? '#9fd39a' : v <= -25 ? '#e3b08a' : '' } }, w ? 'AT WAR' : `${label(v)} (${Math.round(v)})`)));
    box.append(el('div', { style: { fontSize: '12px', opacity: 0.65 } }, cap(REALM[k].word) + '.'));
    for (const tr of R.treaties) { let shown = false; try { shown = !!hooks.view?.(G, k, tr, box, redraw); } catch (e) { console.warn(e); } if (!shown) box.append(el('div', { style: { fontSize: '13px' } }, `\u2713 ${tr.t}, to day ${tr.until}`)); }
    if (q) box.append(el('div', { style: { fontSize: '13px', marginTop: '3px' } }, `Talks open: ${q.t}. ${q.rounds} meeting${q.rounds === 1 ? '' : 's'} so far; next on day ${q.next}${chair ? ', six o\u2019clock in your office' : ''}.`));
    else box.append(el('div', { style: { fontSize: '13px', opacity: 0.7, marginTop: '3px' } }, s.day < R.quietUntil ? `Nothing open. Quiet until about day ${R.quietUntil}.` : 'Nothing open.'));
    if (chair && w && q?.type !== 'peace') box.append(el('button', { class: 'btn small primary', style: { marginTop: '5px' }, onclick: () => { R.issue = null; G._dipMsg = invite(G, k, 'peace'); redraw(); } }, 'Sue for peace: send for their envoy'));
    if (chair && !q) {
      const row = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '5px' } });
      const opts = w ? ['peace'] : [...new Set([...REALM[k].cares, v > 10 ? 'pact' : null, v > -45 && !R.treaties.some((x) => x.type === 'amity') ? 'amity' : null].filter(Boolean))];
      for (const t of opts) row.append(el('button', { class: 'btn small', onclick: () => { G._dipMsg = invite(G, k, t); redraw(); } }, `Invite talks: ${ISSUES[t].t.toLowerCase()}`));
      box.append(row);
    }
    b.append(box);
  }
  if (G._dipMsg) { b.prepend(el('div', { class: 'm', style: { color: 'var(--gold)', margin: '4px 0' } }, G._dipMsg)); G._dipMsg = null; }
  if (!chair) b.append(el('p', { style: { opacity: 0.75, fontSize: '13px' } }, 'Talks are held by the head of the government. You read the outcome in the papers.'));
  b.append(head('Abroad, lately'));
  for (const t of dd.news.slice(0, 10)) b.append(el('div', { style: { fontSize: '13px', padding: '2px 0', opacity: 0.85 } }, t));
  import('./geopolitics.js').then((m) => m.geoPanel(G, b, redraw)).catch((e) => console.warn('geopolitics', e));
}

export { openBorderNegotiation, referBorderArbitration, callBorderPlebiscite, renewTreaty, worldSimulationSnapshot } from './geopolitics.js';
