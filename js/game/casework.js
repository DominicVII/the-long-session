// Casework: what the people of your district ask of you, and what you actually do about it. Every ask is a case with a
// household, a street and a kind of trouble. You choose how to work it (your district counter, a call to the agency
// yourself, your own purse, the floor of the House, your own two feet, or an honest no), and it resolves days later,
// well or badly, by what you chose and how hard the thing is. A household with an open case does not write again
// about the same thing; when its case closes it writes back, and in time it has a different trouble. Nothing repeats
// for its own sake.
import { clamp, rng, bus, el } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');

// kinds of trouble: who can fix it, what it costs, how hard
const KINDS = {
  pump:    { t: 'the cellar pump',                 agency: 'the county water board',  cost: 40,  hard: 0.35, street: false },
  roof:    { t: 'the roof the storm took',         agency: 'the relief office',       cost: 120, hard: 0.45, street: false },
  pension: { t: 'a pension that stopped coming',   agency: 'the Treasury pension office', cost: 0, hard: 0.5, street: false },
  levee:   { t: 'the levee at the end of the street', agency: 'the Army engineers',   cost: 0,   hard: 0.75, street: true },
  road:    { t: 'the road out, still under water', agency: 'the state highway office', cost: 0,  hard: 0.6,  street: true },
  school:  { t: 'the school bus that stopped running', agency: 'the school board',    cost: 30,  hard: 0.4,  street: true },
  clinic:  { t: 'a place at the clinic for the grandmother', agency: 'the county clinic', cost: 25, hard: 0.35, street: false },
  job:     { t: 'work, since the mill shut',       agency: 'the labour exchange',     cost: 0,   hard: 0.65, street: false },
  permit:  { t: 'a building permit held up for months', agency: 'the town clerk',     cost: 0,   hard: 0.3,  street: false },
  power:   { t: 'the power line down since the storm', agency: 'the power company',   cost: 0,   hard: 0.45, street: true },
  benefit: { t: 'relief money the office keeps losing', agency: 'the relief office',  cost: 0,   hard: 0.4,  street: false },
  visa:    { t: 'a brother stuck at the border with the wrong paper', agency: 'the State Department', cost: 0, hard: 0.6, street: false },
};
const KEYS = Object.keys(KINDS);
// map the record's own words onto a kind, so the first case is the one they already wrote about
function kindOfNeed(t) {
  const s = String(t || '').toLowerCase();
  return /pump|cellar|flood/.test(s) ? 'pump' : /roof|shingle/.test(s) ? 'roof' : /pension|veteran|claim/.test(s) ? 'pension' : /levee|dike|dyke/.test(s) ? 'levee'
    : /road|bridge/.test(s) ? 'road' : /school|bus/.test(s) ? 'school' : /clinic|doctor|hospital|medic/.test(s) ? 'clinic' : /work|job|mill/.test(s) ? 'job'
    : /permit|licen/.test(s) ? 'permit' : /power|electric|line/.test(s) ? 'power' : /relief|benefit|money/.test(s) ? 'benefit' : 'pump';
}

// the ways you can work a case
export const WAYS = {
  counter: { t: 'Give it to the district counter',   sub: 'Your caseworkers chase it; three to six days', days: [3, 6], odds: 0.55 },
  call:    { t: 'Ring the agency yourself',          sub: 'Costs 2 influence; one to three days', days: [1, 3], odds: 0.8, infl: 2 },
  purse:   { t: 'Pay for it from your own purse',    sub: 'Done today', days: [0, 0], odds: 1 },
  floor:   { t: 'Take it to the floor of the House', sub: 'Costs 4 influence; a week or more, and it fixes the whole street', days: [6, 10], odds: 0.6, infl: 4 },
  visit:   { t: 'Go and see it yourself',            sub: 'Knock on their door within three days', days: [3, 3], odds: 0.7 },
  go:      { t: 'Take it to the office in person',   sub: 'Walk it in to the window yourself: the best odds, and you see who is stalling', days: [0, 0], odds: 0.88 },
  no:      { t: 'Tell them plainly you cannot',      sub: 'Honest. It closes the case', days: [0, 0], odds: 0 },
};

export function casesOf(G) {
  const s = G.career.s;
  if (!s.cases) {
    s.cases = []; s.caseNext = 1;
    const hh = G.seed.town?.hh || [];
    // the first: the household the record already had writing in
    hh.slice(0, 2).forEach((h, i) => openCase(G, i, kindOfNeed(h.need), h.need));
  }
  return s.cases;
}
const town = (G) => G.seed.town?.name || 'Esopus';
const hhOf = (G, i) => (G.seed.town?.hh || [])[i];
export function openCaseFor(G, i) { return casesOf(G).find((c) => c.hh === i && !['done', 'failed', 'refused'].includes(c.state)); }

function openCase(G, i, kind, words) {
  const s = G.career.s, h = hhOf(G, i); if (!h) return null;
  if ((s.cases || []).some((c) => c.hh === i && !['done', 'failed', 'refused'].includes(c.state))) return null;
  const K = KINDS[kind];
  const c = { id: s.caseNext++, hh: i, who: h.people?.[0] || `the ${h.fam}s`, fam: h.fam, street: h.street, kind, t: words && words.length < 60 ? words : K.t, since: s.day, state: 'open', way: null, due: null, notes: [] };
  s.cases.push(c);
  h.need = c.t;   // what they say at the door follows what is actually wrong now
  return c;
}

// the district counter's "take on their case": a real case for a family with an ask, worked by the counter staff
export function takeCase(G) {
  casesOf(G);
  const hh = G.seed.town?.hh || [], free = hh.map((h, i) => i).filter((i) => hh[i]?.need && !openCaseFor(G, i));
  if (!free.length) return null;
  const i = free[Math.floor(Math.random() * free.length)], h = hh[i];
  const c = openCase(G, i, kindOfNeed(h.need), h.need); if (!c) return null;
  let said = ''; try { said = work(G, c, 'counter') || ''; } catch (e) { /* it stays open in the book */ }
  return { c, said };
}
// work a case one way; returns what happens now, in a sentence
export function work(G, c, way) {
  const C = G.career, s = C.s, W = WAYS[way], K = KINDS[c.kind], r = rng('case:' + c.id + ':' + way + ':' + s.day);
  if (!W || c.state !== 'open') return 'That one is already in hand.';
  if (!Number.isFinite(s.influence)) s.influence = Number.isFinite(G.seed.you?.influence) ? G.seed.you.influence : 30;
  if (W.infl && s.influence < W.infl) return `You need ${W.infl} influence for that.`;
  if (way === 'purse') { const cost = K.cost || 0; if (!cost) return 'Money from your purse will not move that. It needs someone with the authority.'; if ((s.cash || 0) < cost) return `Your purse is short of ${fmt(cost)}.`; s.cash -= cost; }
  if (W.infl) s.influence -= W.infl;
  c.way = way;
  if (way === 'no') { c.state = 'refused'; c.closed = s.day; moodOf(G, c.hh, -4); C.nudge('approval', -0.1, 0, 100); C.log(`Told the ${c.fam}s of ${c.street} plainly you could not fix ${c.t}.`, 'town'); return `You tell them straight. ${r() < 0.5 ? 'They do not like it, but they believe you.' : '\u201cAt least you did not string us along.\u201d'}`; }
  if (way === 'purse') { close(G, c, true, 'paid for it yourself'); return `Paid, ${fmt(K.cost)}, and a man is there by the afternoon. The ${c.fam}s will tell the street who paid.`; }
  if (way === 'go') { const pl = placeOf(G, K.agency); c.state = 'going'; c.due = s.day + 4; if (pl) G.waypoint = { x: pl.x, y: pl.y, z: pl.z, label: `${cap(K.agency)} \u00b7 ${pl.label}` };
    C.note(`Said I would take ${c.t} for the ${c.fam}s to ${K.agency} myself, by day ${c.due}.`);
    return pl ? `${cap(K.agency)} keeps its window at ${pl.label}, ${pl.where}. The way is on your compass. Go in and press it at the window.` : `You will take it to ${K.agency} yourself.`; }
  if (way === 'visit') { c.state = 'promised'; c.due = s.day + 3; C.note(`Promised the ${c.fam}s of ${c.street} you would come and see ${c.t} yourself, by day ${c.due}.`); return `You say you will come. They write the day on the calendar by the door.`; }
  const [a, b] = W.days; c.state = 'working'; c.due = s.day + a + Math.floor(r() * (b - a + 1));
  c.odds = clamp(W.odds - K.hard * 0.4 + (s.campStaff && way === 'counter' ? 0.1 : 0) + (way === 'floor' && K.street ? 0.15 : 0), 0.1, 0.95);
  C.log(`${WAYS[way].t.replace(/^./, (x) => x)}: the ${c.fam}s of ${c.street}, ${c.t}.`, 'town');
  return way === 'counter' ? `The counter opens a file on it. ${c.t.replace(/^./, (x) => x.toUpperCase())}, the ${c.fam}s, ${c.street}. They will chase ${K.agency}.`
    : way === 'call' ? `You ring ${K.agency} yourself. A clerk who did not expect you says it will be looked at this week, and means it.`
    : `You put ${c.t} on ${c.street} into the record of the House and ask the committee for it by name. It will take time.`;
}

const cap = (t) => String(t).replace(/^./, (x) => x.toUpperCase());
// where an agency keeps its window: a real door in Esopus (the Federal Building, the County Building, the Labour Exchange...)
export function placeOf(G, agency) { const a = G.city?.agencies?.[agency]; if (!a) return null; const p = G.city.agencies[a.key] || a; return { x: p.x, y: p.y ?? 0.15, z: p.z, label: a.label || p.label, where: 'across Kings Bend Bridge, on Front Street in Esopus East' }; }
export function showWay(G, agency) { const pl = placeOf(G, agency); if (!pl) return null; G.waypoint = { x: pl.x, y: pl.y, z: pl.z, label: `${cap(agency)} \u00b7 ${pl.label}` }; return pl; }
// at the window: every case that agency holds, pressed in person
export async function agencyScene(G, sp) {
  try { await agencyInner(G, sp); } finally { G.ui.endTalk(); }
}
async function agencyInner(G, sp) {
  const s = G.career.s, list = casesOf(G).filter((c) => (sp.agencies || []).includes(KINDS[c.kind].agency) && ['open', 'going', 'working', 'promised'].includes(c.state));
  const names = (sp.agencies || []).map(cap).join(', ');
  if (sp.key === 'agency:labour') { const W = await import('./whoever.js'); await G.ui.sheet((doc, done) => { const b = el('div'); const draw = () => { b.replaceChildren(); W.jobsBoard(G, b, draw); }; doc.append(kick('Esopus East'), h2('The jobs board'), b, acts(btn(list.length ? 'And the casework window\u2026' : 'Leave', () => done(null)))); draw(); }); if (!list.length) return; }
  if (!list.length) { await G.ui.say({ name: sp.label, role: 'Esopus', line: `A long room of windows: ${names}. A clerk looks up. \u201cNothing in your name today, ${G.address || 'sir'}. If anyone in the district has a trouble with us, bring it in and we will see to it while you stand there.\u201d`, choices: [{ t: 'Good day.' }] }); return; }
  for (const c of list) {
    const K = KINDS[c.kind], ch = [{ t: 'Press it at the window, and wait while they do it', k: 'press' }, { t: 'Leave it with them', k: 'leave' }];
    const i = await G.ui.say({ name: cap(K.agency), role: sp.label, line: `The window for ${K.agency}. ${c.state === 'working' ? 'They have a file already, ' + (c.way ? 'from ' + WAYS[c.way].t.toLowerCase() : 'somewhere') + '.' : 'They have never heard of it.'} \u201c${c.t.replace(/^./, (x) => x.toUpperCase())}, the ${c.fam}s, ${c.street}?\u201d`, choices: ch });
    if (ch[i]?.k !== 'press') continue;
    const r = rng('window:' + c.id + ':' + s.day)(), ok = r < clamp(WAYS.go.odds - K.hard * 0.25 + (c.state === 'working' ? 0.08 : 0), 0.35, 0.97);
    c.way = 'go'; close(G, c, ok, ok ? 'you took it to the window yourself' : 'the window could not move it');
    if (G.waypoint && /\u00b7/.test(G.waypoint.label || '')) G.waypoint = null;
    G.career.done?.('case'); bus.emit('sfx', ok ? 'tick' : 'thud');
    await G.ui.say({ name: cap(K.agency), role: sp.label, line: ok ? `Forty minutes, three stamps and a telephone call upstairs. \u201cDone. They will have it by the end of the week.\u201d The ${c.fam}s will hear it was you.` : `\u201cIt is not ours to give, ${G.address || 'sir'}. It goes to the capital.\u201d You make them write that down. It will not help.`, choices: [{ t: 'Thank you.' }] });
  }
}

function moodOf(G, i, d) { const s = G.career.s, fx = (s.flags.hh = s.flags.hh || {}), h = hhOf(G, i); const st = fx[i] || (fx[i] = { mood: h?.mood ?? 50, seen: 0 }); st.mood = clamp((st.mood ?? 50) + d, 0, 100); if (h) h.mood = st.mood; }

function close(G, c, ok, how) {
  const C = G.career, s = C.s, K = KINDS[c.kind];
  c.state = ok ? 'done' : 'failed'; c.closed = s.day;
  moodOf(G, c.hh, ok ? 10 : -6); C.nudge('approval', ok ? 0.8 : -0.3, 0, 100);
  if (ok && c.way === 'floor' && K.street) {   // the whole street gets it
    (G.seed.town?.hh || []).forEach((h, i) => { if (h.street === c.street && i !== c.hh) moodOf(G, i, 6); });
    C.wire(`${c.t.replace(/^./, (x) => x.toUpperCase())} on ${c.street}, ${town(G)}: fixed after its member took it to the floor`, 'The Commonwealth Courier');
  }
  C.log(ok ? `The ${c.fam}s of ${c.street}: ${c.t}, fixed (${how}).` : `The ${c.fam}s of ${c.street}: ${c.t}, not fixed (${how}).`, 'town');
  const h = hhOf(G, c.hh);
  s.mail.unshift({ id: 70000 + c.id * 3 + (ok ? 1 : 2), from: `${c.who}, ${c.street}, ${town(G)}`, subject: ok ? 'Thank you' : 'Still waiting', kind: 'homeback', caseId: c.id, day: s.day, at: C.time(), read: false, answered: false,
    body: ok ? `${c.t.replace(/^./, (x) => x.toUpperCase())} is done. ${how === 'paid for it yourself' ? 'We know who paid. We will not forget it.' : `${K.agency.replace(/^./, (x) => x.toUpperCase())} came on ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][c.id % 5]}.`} ${h?.kid ? h.kid + ' wanted to write this himself.' : ''}`
      : `Nobody came about ${c.t}. ${K.agency.replace(/^./, (x) => x.toUpperCase())} says it has no file. We are not angry yet. We are tired.`,
    options: ok ? ['Write back: glad to', 'Leave it'] : ['Reopen it: I will see to it', 'Write back: I am sorry'] });
  bus.emit('mail');
}

// each morning: cases come due, households find new trouble (not the same one, not every day)
export function caseDay(G) {
  const C = G.career, s = C.s, list = casesOf(G), r = rng('caseday:' + s.day);
  for (const c of list) {
    if (c.state === 'working' && s.day >= c.due) close(G, c, rng('caseres:' + c.id)() < c.odds, c.way === 'counter' ? 'the counter chased it' : c.way === 'call' ? 'you rang them yourself' : 'the House took it up');
    else if (c.state === 'going' && s.day > c.due) { c.state = 'open'; c.way = null; moodOf(G, c.hh, -3); }
    else if (c.state === 'promised' && s.day > c.due) { c.state = 'open'; c.way = null; moodOf(G, c.hh, -8); C.nudge('approval', -0.4, 0, 100); C.log(`You did not go to the ${c.fam}s of ${c.street} as you promised.`, 'town'); s.mail.unshift({ id: 71000 + c.id * 7 + s.day, from: `${c.who}, ${c.street}, ${town(G)}`, subject: 'You said you would come', kind: 'home', caseId: c.id, day: s.day, at: C.time(), read: false, answered: false, body: `We kept the day on the calendar. ${c.t.replace(/^./, (x) => x.toUpperCase())} is still there.`, options: caseOptions(G, c) }); }
    else if (c.state === 'open' && !c.wrote && s.day - c.since >= 0) { c.wrote = s.day; s.mail.unshift({ id: 72000 + c.id, from: `${c.who}, ${c.street}, ${town(G)}`, subject: 'From home', kind: 'home', caseId: c.id, day: s.day, at: C.time(), read: false, answered: false, body: `Writing about ${c.t}. ${hhOf(G, c.hh)?.kid || ''} ${hhOf(G, c.hh)?.kidNews || ''} We are managing, mostly.`.replace(/\s+/g, ' '), options: caseOptions(G, c) }); }
  }
  // new trouble: one household in three days or so, never one with an open case, never the trouble it just had
  const hh = G.seed.town?.hh || [];
  if (hh.length && r() < 0.22 && list.filter((c) => ['open', 'working', 'promised', 'going'].includes(c.state)).length < 4) {
    const free = hh.map((h, i) => i).filter((i) => !openCaseFor(G, i) && !list.some((c) => c.hh === i && s.day - (c.closed ?? -99) < 4));
    if (free.length) { const i = r.pick(free); const last = list.filter((c) => c.hh === i).map((c) => c.kind); const k = r.pick(KEYS.filter((x) => !last.includes(x))); openCase(G, i, k); }
  }
  // old closed cases drop off the book after a month
  s.cases = list.filter((c) => !c.closed || s.day - c.closed < 30);
}
export function caseOptions(G, c) {
  const K = KINDS[c.kind], o = ['counter', 'call'];
  if (K.cost) o.push('purse'); if (K.street) o.push('floor'); o.push('go', 'visit', 'no');
  return o.map((k) => WAYS[k].t + (k === 'purse' ? ' (' + fmt(K.cost) + ')' : ''));
}
export function wayFromOption(G, c, i) { const K = KINDS[c.kind], o = ['counter', 'call']; if (K.cost) o.push('purse'); if (K.street) o.push('floor'); o.push('go', 'visit', 'no'); return o[i]; }

// a letter answered from the phone
export function answerLetter(G, m, i) {
  const s = G.career.s, c = (s.cases || []).find((x) => x.id === m.caseId); if (!c) return null;
  if (m.kind === 'homeback') {
    if (c.state === 'failed' && i === 0) { c.state = 'open'; c.way = null; c.closed = null; c.since = s.day; c.wrote = s.day; moodOf(G, c.hh, 3); return 'Reopened. It is on your casework book again.'; }
    moodOf(G, c.hh, 1); return null;
  }
  const way = wayFromOption(G, c, i); return way ? work(G, c, way) : null;
}

// at their door: what they say, and the choices, by where the case stands
export function doorLine(G, i) {
  const s = G.career.s, c = openCaseFor(G, i) || (s.cases || []).filter((x) => x.hh === i).sort((a, b) => (b.closed ?? 0) - (a.closed ?? 0))[0], A = G.address || 'sir';
  if (!c) return { c: null, line: `\u201c${A}. Nothing wrong today, for once. Come in out of the wet.\u201d` };
  if (c.state === 'promised') { work2(G, c); return { c, line: `\u201cYou came. You actually came.\u201d They walk you round to ${c.t}, and you see it with your own eyes. You make two calls from their kitchen.` }; }
  if (c.state === 'working') return { c, line: `\u201c${A}. ${KINDS[c.kind].agency.replace(/^./, (x) => x.toUpperCase())} wrote to say they have it. ${s.day >= c.due - 1 ? 'Any day now, they say.' : 'We are waiting.'}\u201d` };
  if (c.state === 'done' && s.day - c.closed < 10) return { c, line: `\u201c${c.t.replace(/^./, (x) => x.toUpperCase())}: done, and it holds. Thank you, ${A}. Truly.\u201d` };
  if (c.state === 'failed') return { c, line: `\u201cNobody ever came about ${c.t}, ${A}. You know that?\u201d` };
  if (c.state === 'refused') return { c, line: `\u201cYou were honest about ${c.t}. We found a cousin with a van.\u201d` };
  return { c, line: `\u201c${A}. It is ${c.t}. ${s.day - c.since > 3 ? 'Still. ' : ''}We wrote to you about it.\u201d` };
}
// going yourself: the visit itself is the work
function work2(G, c) { const s = G.career.s; c.state = 'working'; c.way = 'visit'; c.due = s.day + 1; c.odds = clamp(0.75 - KINDS[c.kind].hard * 0.3, 0.3, 0.95); moodOf(G, c.hh, 6); G.career.nudge('approval', 0.4, 0, 100); }

// the casework book: every open case and what you can do about it
export function caseBook(G) {
  const s = G.career.s, list = casesOf(G);
  return G.ui.sheet((doc, done) => {
    const body = el('div');
    const draw = (msg) => {
      body.replaceChildren();
      if (msg) body.append(p(msg, { color: 'var(--gold2)' }));
      const open = list.filter((c) => ['open', 'promised', 'working', 'going'].includes(c.state)), shut = list.filter((c) => !open.includes(c));
      body.append(p(`${open.length} open in ${town(G)}. Influence ${Math.round(s.influence ?? 0)} \u00b7 purse ${fmt(s.cash || 0)}.`, { opacity: 0.8 }));
      for (const c of open) {
        const K = KINDS[c.kind], st = c.state === 'working' ? `In hand (${WAYS[c.way]?.t.toLowerCase() || 'working'}), expected about day ${c.due}` : c.state === 'promised' ? `You promised to go yourself by day ${c.due}` : c.state === 'going' ? `You are taking it to the window yourself, by day ${c.due}` : `Open since day ${c.since}`;
        const pl = placeOf(G, K.agency);
        const row = el('div', { class: 'item' }, el('div', { class: 'h' }, `The ${c.fam}s, ${c.street}: ${c.t}`), el('div', { class: 'm' }, `${st}. The one who can fix it: ${K.agency}${pl ? `, at ${pl.label} (${pl.where})` : ''}.`));
        if (pl) row.append(el('div', { class: 'acts' }, btn(`Show me the way to ${pl.label}`, () => { showWay(G, K.agency); done(null); G.ui.toast(`${pl.label}: on your compass.`); }, 'small')));
        if (c.state === 'open') { const a = el('div', { class: 'acts' }); const o = ['counter', 'call']; if (K.cost) o.push('purse'); if (K.street) o.push('floor'); o.push('go', 'visit', 'no'); for (const w of o) a.append(btn(WAYS[w].t + (w === 'purse' ? ' \u00b7 ' + fmt(K.cost) : ''), () => draw(work(G, c, w)), 'small')); row.append(a); }
        body.append(row);
      }
      if (shut.length) { body.append(kick('Closed this month')); for (const c of shut.slice().reverse()) body.append(el('div', { class: 'item' }, `Day ${c.closed}: the ${c.fam}s, ${c.street}, ${c.t}: ${c.state === 'done' ? 'fixed' : c.state === 'refused' ? 'you said no' : 'not fixed'}.`)); }
    };
    doc.append(kick(`The district \u00b7 ${town(G)}`), h2('The casework book'), body, acts(btn('Close the book', () => done(null))));
    draw();
  });
}

export function startCasework(G) { bus.on('newday', () => { try { caseDay(G); } catch (e) { console.warn('casework day', e); } }); }
