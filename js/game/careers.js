// Careers and elections. Anybody can be elected to anything: the House, the Senate, a governor's chair or the head
// of state. Whatever you hold decides what you are called, where your desk is, what your day asks of you and what
// you may do. Every term ends in an election: you file for an office, campaign, and on election night the country
// decides every race, yours among them. When you do not hold the head of state, someone else does, and they sign.
import { el, clamp, rng, lastName, bus } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { fit } from './state.js';

export const OFFICES = { sov: 'the head of state', house: 'the House', senate: 'the Senate', gov: 'a governor\u2019s chair', none: 'no office' };
const SEEK = { sov: 'the chair itself', house: 'a seat in the House', senate: 'a seat in the Senate', gov: 'the governorship' };
const FROM_SAVE = { pres: 'sov', sov: 'sov', president: 'sov', house: 'house', member: 'house', senate: 'senate', senator: 'senate', gov: 'gov', governor: 'gov' };

const crownOf = (G) => /monarch|crown|king/i.test(G.seed.nation.form || '');
export const headTitle = (G) => (crownOf(G) ? 'Sovereign' : 'President');

// begin the career from the record, the first time
export function careerOf(G) {
  const s = G.career.s, seed = G.seed;
  if (!s.office) {
    s.office = FROM_SAVE[String(seed.you.office || 'pres').toLowerCase()] || 'sov'; s.officeState = seed.you.state || (seed.states || [])[0]?.n || '';
    s.officeSince = seed.clock.day;
  }
  if (!s.election) {
    const T = seed.termLength || 52; let d = (seed.lastRace?.d ?? seed.clock.day) + T; while (d <= s.day) d += T;
    s.election = { day: d, congress: (seed.clock.congress || 1) + 1 };
  }
  if (s.running === undefined) s.running = s.office !== 'none' ? { office: s.office, state: s.officeState } : null;
  if (!s.camp) s.camp = { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 };
  if (s.office !== 'sov' && !s.headName) s.headName = pickHead(G);
  return s;
}
function pickHead(G) { const m = G.seed.people.filter((x) => x.kind === 'member').sort((a, b) => (b.influence || 0) - (a.influence || 0)); return m[0]?.name || 'the incumbent'; }

// what you are called, and what everyone else is called
export function applyTitle(G) {
  const s = careerOf(G), you = G.seed.you, last = String(you.name).trim().split(/\s+/).pop(), head = headTitle(G);
  G.headTitle = head; G.isHead = s.office === 'sov';
  if (s.office === 'sov') { G.title = head; G.address = head === 'Sovereign' ? 'Your Majesty' : 'Mr. President'; }
  else if (s.office === 'house') { G.title = `Member of the House for ${s.officeState}`; G.address = `Representative ${last}`; }
  else if (s.office === 'senate') { G.title = `Senator for ${s.officeState}`; G.address = `Senator ${last}`; }
  else if (s.office === 'gov') { G.title = `Governor of ${s.officeState}`; G.address = `Governor ${last}`; }
  else { G.title = 'a private citizen'; G.address = you.name; }
  bus.emit('title', G.title);
}

// what the day asks of whoever you are
export function officeGoals(G, s) {
  const bill = s.bill?.title || 'the bill', ev = s.events || [];
  const keep = (k) => ev.filter((e) => k.includes(e.key));
  if (s.office === 'sov') return;   // the head of state's day is the one the game was built on
  if (s.office !== 'sov') s.events = keep(['visit', 'esopus']);          // delegations call on the head of state, not on you
  const G0 = [];
  if (s.office === 'house') G0.push({ key: 'vote', t: `Vote on the ${bill} at 5 pm (H \u2192 Floor, or from your seat)`, room: 'floor' }, { key: 'hearing', t: 'Sit your committee\u2019s hearing', room: 'committee' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer the mail from home' });
  else if (s.office === 'senate') G0.push({ key: 'svote', t: `Vote in the Senate on the ${bill} this evening (H \u2192 Floor)`, room: 'senate' }, { key: 'hearing', t: 'Sit your committee\u2019s hearing', room: 'committee' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer your mail' });
  else if (s.office === 'gov') { s.stateDesk = stateActs(G, s); G0.push({ key: 'statedesk', t: `Sign or veto ${s.officeState}\u2019s acts at your office in Esopus (the counter on Main Street)`, room: 'district' }, { key: 'press', t: 'Take questions in the Press Room', room: 'press' }, { key: 'mail', t: 'Answer your mail' }); }
  else G0.push({ key: 'mail', t: 'Answer your mail' });
  if (s.running && s.election.day - s.day <= 10) G0.push({ key: 'camp', t: `Campaign for ${SEEK[s.running.office]}: election in ${s.election.day - s.day} days` });
  s.goals = G0.map((g) => ({ ...g, done: false }));
}

// a governor's acts: what the state legislature sent up this week
function stateActs(G, s) {
  const r = rng('state' + s.day), st = s.officeState, what = [['the levees on the river', 'Levee'], ['the county roads', 'Roads'], ['the schools in the valley', 'Schools'], ['the state militia', 'Militia'], ['market licences', 'Markets'], ['the hospitals', 'Hospitals']];
  return [0, 1].map((i) => { const [d, w] = r.pick(what); return { id: 's' + s.day + i, title: `${st} ${w} ${r.pick(['Act', 'Relief Act', 'Authorization'])}`, about: d, cost: Math.round(100 + r() * 500), lean: Math.round((r() - 0.5) * 60) }; });
}

// the head of state, when it is not you, signs what reaches their desk
export function headSigns(G, s) {
  if (s.office === 'sov' || !s.desk?.length) return;
  for (const a of s.desk) { const sign = rng('hs' + a.id + s.day)() < 0.8; s.statute.unshift({ title: a.title, day: s.day, fate: sign ? `signed by ${G.headTitle} ${lastName(s.headName || '')}` : `vetoed by ${G.headTitle} ${lastName(s.headName || '')}` }); G.career.note(`${G.headTitle} ${s.headName} ${sign ? 'signed' : 'vetoed'} the ${a.title}.`); }
  s.desk = [];
}

// ---------------------------------------------------------------- campaigning
export function projection(G) {
  const s = careerOf(G), c = s.camp, run = s.running; if (!run) return null;
  const camp = Math.min(8, c.spent / 250) + Math.min(6, c.rallies * 1.5) + Math.min(6, c.doors * 0.8) + Math.min(3, c.posts * 0.3) + Math.min(4, c.ads * 1);
  const inc = s.office === run.office && s.officeState === run.state ? 3 : run.office === 'sov' && s.office !== 'none' ? 1 : 0;
  const reach = run.office === 'sov' ? -4 : run.office === 'senate' ? -1.5 : 0;
  return clamp(50 + (s.approval - 50) * 0.34 + (s.standing - 50) * 0.12 + s.mood * 0.12 + camp + inc + reach, 5, 95);
}

// ---------------------------------------------------------------- election night
export async function electionNight(G) {
  const C = G.career, s = careerOf(G), seed = G.seed, r = rng('election' + s.election.day), run = s.running, T = seed.termLength || 52;
  const parties = Object.keys(seed.parties || {}).filter((k) => k !== 'IND'), mine = seed.you.party, other = (k) => parties.find((x) => x !== k) || 'COM';
  // nobody stands in two races on the same night; when a state runs out of known names, someone new stands
  const used = new Set([seed.you.name, s.headName].filter(Boolean)), NP = seed.namePool || {};
  const fresh = (party) => { for (let i = 0; i < 30; i++) { const n = r.pick(NP.first || ['Anna']) + ' ' + r.pick((NP.last || ['Visser']).filter((l) => !/Taylor/.test(l))); if (!used.has(n)) { used.add(n); return { name: n, party }; } } return { name: 'A newcomer', party }; };
  const opponentFor = (office, state, party = null) => { const pool = seed.people.filter((x) => (x.kind === 'member' || x.kind === 'civ') && x.party && x.party !== 'IND' && !used.has(x.name) && (party ? x.party === party : x.party !== mine) && (office === 'sov' || !state || x.state === state)); const pk = pool.length ? pool[Math.floor(r() * pool.length)] : fresh(party || other(mine)); used.add(pk.name); return pk; };
  const pop = (st) => (seed.states || []).find((x) => x.n === st)?.pop || 3;
  const results = [];
  const race = (office, state, candA, candB, shareA) => { const turnout = Math.round((office === 'sov' ? 60000 : pop(state) * 1800) * (0.85 + r() * 0.3)), a = Math.round(turnout * shareA / 100), b = turnout - a; const row = { office, state, a: candA, b: candB, va: a, vb: b, won: a > b ? candA : candB }; results.push(row); return row; };
  let outcome = null;
  if (run) {
    const opp = opponentFor(run.office, run.state), share = clamp(projection(G) + (r() - 0.5) * 12, 3, 97);
    const row = race(run.office, run.state, { name: seed.you.name, party: mine, you: true }, { name: opp.name, party: opp.party }, share); outcome = row;
  }
  // the other races the country decides tonight
  if (!run || run.office !== 'sov') { const inc = s.office === 'sov' ? null : (s.headName || pickHead(G)), ch = inc ? null : opponentFor('sov'), incP = inc ? (seed.people.find((x) => x.name === inc)?.party || '') : ch.party, op = opponentFor('sov', '', other(incP || mine)); race('sov', '', { name: inc || ch.name, party: incP }, { name: op.name, party: op.party }, clamp(52 + (r() - 0.5) * 20, 20, 80)); }
  for (const st of (seed.states || []).slice(0, 6)) for (const office of ['house', 'gov']) { if (run && run.office === office && run.state === st.n) continue; const a = opponentFor(office, st.n), b = opponentFor(office, st.n, other(a.party || mine)); race(office, st.n, { name: a.name, party: a.party }, { name: b.name, party: b.party }, clamp(50 + (r() - 0.5) * 30, 20, 80)); }
  // what it means for you
  const was = s.office, wasState = s.officeState;
  if (outcome) {
    if (outcome.won.you) { s.office = run.office; s.officeState = run.state; s.officeSince = s.day + 1; if (run.office === 'sov') s.headName = null; }
    else { s.office = 'none'; if (was === 'sov') s.headName = outcome.won.name; }
  } else if (was !== 'none') { if (was === 'sov') s.headName = results.find((x) => x.office === 'sov')?.won.name; s.office = 'none'; }
  if (s.office !== 'sov' && (!outcome || outcome.office !== 'sov' || !outcome.won.you)) { const hs = results.find((x) => x.office === 'sov'); if (hs && !hs.won.you) s.headName = hs.won.name; }
  const margin = outcome ? Math.abs(outcome.va - outcome.vb) : 0;
  (s.races = s.races || []).push({ d: s.day, congress: s.election.congress, seeking: run ? run.office : null, won: !!outcome?.won.you, margin, poll: Math.round(projection(G) || 0), approval: Math.round(s.approval) });
  (s.raceBook = s.raceBook || []).push(...results.map((x) => ({ c: s.election.congress, d: s.day, k: x.office === 'sov' ? 'pres' : x.office, st: x.state, w: x.won.name, p: x.won.party, m: Math.abs(x.va - x.vb) })));
  if (s.raceBook.length > 80) s.raceBook.splice(0, s.raceBook.length - 80);
  // the sheet
  await G.ui.sheet((doc, done) => {
    const P = (k) => seed.parties?.[k]?.name || k || '';
    doc.append(kick(`Election night · the ${s.election.congress}th Congress`));
    if (outcome) doc.append(h2(outcome.won.you ? `You have won ${SEEK[run.office]}${run.state && run.office !== 'sov' ? ' for ' + run.state : ''}.` : `${outcome.won.name} has beaten you for ${SEEK[run.office]}.`), p(`${outcome.va.toLocaleString()} to ${outcome.vb.toLocaleString()}, a margin of ${margin.toLocaleString()}. ${outcome.won.you ? (was === s.office && wasState === s.officeState ? 'Returned to the office you held.' : `From tomorrow you are ${OFFICES[s.office] === 'the head of state' ? 'the ' + G.headTitle : 'in ' + OFFICES[s.office]}.`) : 'From tomorrow you hold no office. The next race is yours to run.'}`));
    else doc.append(h2('You were not on the ballot.'), p(was !== 'none' ? 'Your term is over and you hold no office from tomorrow.' : 'The country voted without you.'));
    const ul = el('ul'); for (const x of results) ul.append(el('li', null, `${x.office === 'sov' ? 'The chair' : x.office === 'gov' ? 'Governor of ' + x.state : x.office === 'house' ? 'The House, ' + x.state : x.office === 'senate' ? 'The Senate, ' + x.state : x.office}: ${x.won.name}${x.won.party ? ' (' + P(x.won.party) + ')' : ''}, ${Math.max(x.va, x.vb).toLocaleString()} to ${Math.min(x.va, x.vb).toLocaleString()}`)); doc.append(ul);
    if (s.office !== 'sov') doc.append(p(`${G.headTitle}: ${s.headName}.`));
    doc.append(acts(btn('To the morning', () => done(), 'primary')));
  }, { closable: false });
  C.note(outcome ? (outcome.won.you ? `Won ${SEEK[run.office]}${run.office !== 'sov' ? ' for ' + run.state : ''} by ${margin}.` : `Lost ${SEEK[run.office]} to ${outcome.won.name} by ${margin}.`) : 'Not on the ballot.');
  C.wire(outcome ? `${outcome.won.name} wins ${SEEK[run.office]}${run.office !== 'sov' ? ' in ' + run.state : ''}` : `${results.find((x) => x.office === 'sov')?.won.name} takes the chair`);
  s.election = { day: s.election.day + T, congress: s.election.congress + 1 }; s.camp = { spent: 0, rallies: 0, doors: 0, posts: 0, ads: 0 };
  s.running = s.office !== 'none' ? { office: s.office, state: s.officeState } : null;
  applyTitle(G);
}

// ---------------------------------------------------------------- the Career screen's campaign block
export function campaignBlock(G, b, redraw) {
  const C = G.career, s = careerOf(G), seed = G.seed, run = s.running, left = s.election.day - s.day, head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (m, h, ...x) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, ...x.filter(Boolean).map((t) => (typeof t === 'string' ? el('div', null, t) : t)));
  b.append(head(`You hold ${s.office === 'sov' ? 'the chair: ' + G.headTitle : OFFICES[s.office]}${s.office !== 'sov' && s.office !== 'none' ? ' · ' + s.officeState : ''}`),
    item(null, `The election is on day ${s.election.day}: ${left <= 0 ? 'tonight' : left === 1 ? 'tomorrow' : 'in ' + left + ' days'}`, `Every office is decided: the chair, the House, the Senate and the governors. Anyone may stand for any of them. Filing closes two days before.${s.office !== 'sov' ? ` The ${G.headTitle} now is ${s.headName}.` : ''}`));
  const pr = projection(G);
  b.append(item(null, run ? `You are standing for ${SEEK[run.office]}${run.office !== 'sov' ? ' in ' + run.state : ''}` : 'You are not on the ballot', run ? `Where you stand: about ${Math.round(pr)} percent. Approval, standing, the country\u2019s mood and the campaign you run decide it, with the luck of the night.` : 'File below to stand.'));
  if (left > 2) {
    const states = (seed.states || []).map((x) => x.n), stSel = el('select', { 'aria-label': 'State' }, ...states.map((n) => el('option', { value: n, selected: n === (run?.state || s.officeState || seed.you.state) ? true : null }, n)));
    const row = el('div', { class: 'acts' });
    for (const o of ['house', 'senate', 'gov', 'sov']) row.append(el('button', { class: 'btn small' + (run?.office === o ? ' primary' : ''), onclick: () => { s.running = { office: o, state: o === 'sov' ? '' : stSel.value }; C.note(`Filed to stand for ${SEEK[o]}${o !== 'sov' ? ' in ' + stSel.value : ''}.`); C.wire(`${seed.you.name} files for ${SEEK[o]}${o !== 'sov' ? ' in ' + stSel.value : ''}`); redraw(); } }, `Stand for ${SEEK[o]}`));
    if (run) row.append(el('button', { class: 'btn small', onclick: () => { s.running = null; C.note('Withdrew from the race.'); redraw(); } }, 'Withdraw'));
    b.append(item('File for an office (for a seat or a governorship, choose the state)', null, stSel, row));
  } else b.append(item(null, null, 'Filing has closed.'));
  if (run) {
    const c = s.camp, h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
    b.append(head(`The campaign · spent \u00a4${Math.round(c.spent)} · ${c.rallies} rallies · ${c.doors} doors · ${c.ads} papers`));
    const a = (t, sub, off, run2) => b.append(el('div', { class: 'item' }, el('div', { class: 'acts' }, el('button', { class: 'btn', disabled: off ? true : null, onclick: () => { const m = run2(); if (m) G.ui.toast(m, 4500); redraw(); } }, t)), el('div', { class: 'm' }, sub)));
    a('Put \u00a4500 from your purse into the campaign', `Your purse holds \u00a4${Math.round(s.cash)}. Money buys halls, posters and the people who carry them.`, s.cash < 500, () => { s.cash -= 500; c.spent += 500; return 'Five hundred into the campaign.'; });
    a('Hold a rally (two hours)', 'A hall, a crowd and a speech. It moves the undecided and costs the afternoon.', h >= 21 || !!s.asked['rally:' + s.day], () => { s.asked['rally:' + s.day] = 1; c.rallies++; G.clock.minute += 120; C.nudge('approval', 0.6, 0, 100); C.note('Held a rally.'); return 'The hall was full. The papers will say so, or will not.'; });
    a('Buy space in the papers', '\u00a4300. Every paper in the state carries your face tomorrow.', s.cash < 300 || !!s.asked['ad:' + s.day], () => { s.asked['ad:' + s.day] = 1; s.cash -= 300; c.ads++; return 'Bought.'; });
    b.append(el('p', { class: 'note' }, 'Knocking on doors in Esopus and posting on Vox count too.'));
  }
}

// ---------------------------------------------------------------- desks for the other offices
export async function officeDesk(G) {
  const s = careerOf(G), C = G.career;
  if (s.office === 'sov') { G.ui.toast('Your desk is in the Sovereign\u2019s Office.'); return; }
  const SC = await import('./scenes.js');
  const pick = await G.ui.sheet((doc, done) => {
    doc.append(kick(`Your desk · ${s.office === 'none' ? 'Office 416' : G.title}`), h2('Your own desk.'), p(s.office === 'none' ? 'You hold no office. The suite is yours until someone tells you otherwise.' : 'The House\u2019s business, your committee and your mail, from your own chair.'));
    const col = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' } });
    for (const [t, sub, k] of [['Read the bills', 'Today\u2019s bill and what is coming to the floor.', 'bills'], ['Wake the desk computer', 'Inbox, bills, schedule, the wire, polls, money, the parties, minds, staff, lore, statutes, journal.', 'pc'], ['Your career and the election', 'File, campaign, and see where you stand.', 'career'], ['Stand up', 'Back to the room.', null]]) col.append(el('button', { class: 'btn', style: { textAlign: 'left' }, onclick: () => done(k) }, t, el('div', { style: { fontSize: '12px', opacity: '.75', marginTop: '2px' } }, sub)));
    doc.append(col);
  });
  if (pick === 'bills') await SC.deskComputer(G, 'bills'); else if (pick === 'pc') await SC.deskComputer(G, 'inbox'); else if (pick === 'career') await SC.housePanels(G, 'career');
  void C;
}
export async function governorDesk(G) {
  const s = careerOf(G), C = G.career, H = C;
  if (s.office !== 'gov') return false;
  if (!s.stateDesk?.length) { G.ui.toast('Nothing from the state legislature waits on you today.'); return true; }
  while (s.stateDesk.length) {
    const a = s.stateDesk[0];
    const k = await G.ui.sheet((doc, done) => { doc.append(kick(`Governor of ${s.officeState}`), h2(`The ${a.title}`), p(`It concerns ${a.about}. It would cost the state \u00a4${a.cost}.`), p(a.lean > 0 ? 'The towns want it. The treasury men do not.' : 'The treasury men want it. The towns are not sure.'), acts(btn('Sign it', () => done('s'), 'primary'), btn('Veto it', () => done('v')), btn('Later', () => done(null)))); });
    if (!k) return true;
    s.stateDesk.shift(); const st = (G.seed.states || []).find((x) => x.n === s.officeState);
    if (k === 's') { C.nudge('approval', a.lean > 0 ? 1.2 : -0.4, 0, 100); if (st) st.unrest = Math.max(0, (st.unrest || 0) - 1.5); C.note(`Signed the ${a.title}.`); }
    else { C.nudge('approval', a.lean > 0 ? -0.8 : 0.6, 0, 100); C.note(`Vetoed the ${a.title}.`); }
  }
  C.done('statedesk'); void H; return true;
}

// ---------------------------------------------------------------- a committee hearing, live
export async function hearing(G) {
  const C = G.career, s = careerOf(G), seed = G.seed, H = C.house, b = s.bill;
  if (s.office !== 'house' && s.office !== 'senate') { G.ui.toast('Hearings are for members of the House and the Senate.'); return; }
  if (C.goal('hearing')?.done) { G.ui.toast('The committee has heard its witness today.'); return; }
  const r = rng('hear' + s.day), wit = seed.people.filter((x) => x.kind === 'civ' && x.role && !/Speaker/.test(x.role))[Math.floor(r() * 40) % Math.max(1, seed.people.filter((x) => x.kind === 'civ').length)] || { name: 'A witness', role: 'for the department' };
  const chair = seed.people.find((x) => x.kind === 'member' && x.cmte) || { name: 'The chair' };
  const who = (x) => ({ name: x.name, role: x.role || 'Witness' });
  const say = (x, line, ch) => G.ui.say({ ...who(x), line, choices: ch || [{ t: 'Go on' }] });
  await say(chair, `The committee will come to order. We take testimony on the ${b.title}. ${wit.name}, you are recognised.`);
  await say(wit, `${b.why || 'Thank you, members.'} ${(b.clauses || [])[0] ? 'The first clause, ' + b.clauses[0] + ', is the heart of it.' : ''}`);
  const Q = [
    ['What does it cost, and who pays?', () => `About ${b.cost ?? 'what the department says'}. ${b.stakes === 'landmark' ? 'It is not small. The counties pay first.' : 'The treasury can bear it.'}`, 0.02, 0.5],
    ['What does it do for my district?', () => `For ${s.officeState}? ${fit(seed.you.party, b.pos || {}) > 0 ? 'More than most.' : 'Less than you would like, honestly.'}`, 0.0, 1],
    ['Isn\u2019t the third clause a giveaway?', () => `${(b.clauses || [])[2] ? 'The third clause, ' + b.clauses[2] + ', ' : 'That clause '}was written by people who wanted it, yes. Not by me.`, -0.03, 1.2],
    ['Who asked for this bill?', () => `${b.sponsor || 'Its sponsor'} did, member. ${b.town ? 'For ' + b.town + '.' : ''}`, 0.01, 0.3],
    ['Would you stake your name on it?', () => 'I am here, member. That is my name on the record.', 0.02, 0.8],
  ];
  const used = new Set(); let moved = 0;
  for (let k = 0; k < 3; k++) {
    const opts = Q.map((q, i) => ({ q, i })).filter((x) => !used.has(x.i));
    const i = await say(chair, k === 0 ? 'The member is recognised. Five minutes.' : 'The member has time remaining.', opts.map((x) => ({ t: x.q[0] })));
    const q = opts[i].q; used.add(opts[i].i);
    await say(wit, q[1]());
    H.seats.forEach((st, j) => { if (st.id != null && seed.people.find((x) => x.id === st.id)?.cmte) { H.push(j, q[2]); moved++; } });
    C.nudge('standing', q[3], 0, 100);
  }
  await say(chair, 'The committee thanks the witness. We stand in recess.');
  G.ui.endTalk(); C.done('hearing'); C.note(`Sat the hearing on the ${b.title} and questioned ${wit.name}.`); C.log(`You questioned ${wit.name} at the hearing on the ${b.title}.`, 'vote'); bus.emit('whip'); void moved;
}
