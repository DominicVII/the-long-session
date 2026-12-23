// Anyone can be you. Every person in the world except the realms' envoys is someone you can play: the President,
// a governor, a senator, a member of the House, a justice of the High Court, a clerk, a secretary, a reporter, a marshal,
// the chaplain, a schoolteacher in Esopus, a union steward. Whoever you take keeps their name, face, party, state and
// place; their seat, if they have one, becomes yours; the rest of the world goes on exactly as before without them in it.
// Those who hold no seat have a calling, with a day that fits it: a justice sits the bench and writes, a reporter covers
// the briefing and gets people on the record, a marshal walks the building, a clerk keeps the papers moving, a teacher
// teaches in Esopus and talks to the parents. Each day pays a wage when its work is done, and any of them may stand
// for office at the next election.
import { el, bus, clamp } from '../util.js';

const kindOfKey = (key) => (key === 'pres' ? 'sov' : key.startsWith('house:') ? 'house' : key.startsWith('gov:') ? 'gov' : /^sen2?:/.test(key) && !/^sen:(maj|min|ppt)$/.test(key) ? 'senate' : null);

// what someone with no seat does for a living, read from how the record describes them
export function callingOf(role = '') {
  const r = String(role).toLowerCase();
  if (/justice/.test(r)) return 'justice';
  if (/reporter|bureau|columnist|editor/.test(r)) return 'press';
  if (/marshal|sheriff|^chief$|police/.test(r)) return 'police';
  if (/chaplain/.test(r)) return 'chaplain';
  if (/teacher/.test(r)) return 'teacher';
  if (/union|steward/.test(r)) return 'union';
  if (/county chair/.test(r)) return 'party';
  if (/clerk|secretary|bookkeeper|counsel|attorney general|deputy|registered agent/.test(r)) return 'clerk';
  if (/tradesman|owner/.test(r)) return 'trade';
  return 'citizen';
}

export const CALLINGS = {
  dock: { t: 'Dockhand at the Esopus wharf', wage: 28, town: true, goals: [
    { key: 'c:shift', t: 'Work the morning shift on the wharf (two hours in Esopus, before noon)', room: 'district', mins: 120, before: 12 },
    { key: 'c:ex', t: 'Weigh in at the Grain Exchange (twenty minutes)', room: 'shop:wharf', mins: 20 },
    { key: 'c:talk', t: 'Talk with two of the crew', talk: 2 } ] },
  baker: { t: 'Baker\u2019s hand', wage: 24, town: true, goals: [
    { key: 'c:oven', t: 'Bake the morning\u2019s bread (an hour in the Bakery, before ten)', room: 'shop:bakery', mins: 60, before: 10 },
    { key: 'c:counter', t: 'Mind the counter (half an hour in the Bakery)', room: 'shop:bakery', mins: 30 },
    { key: 'c:talk', t: 'Serve three customers', talk: 3 } ] },
  waiter: { t: 'Waiting tables at the Caf\u00e9', wage: 20, town: true, goals: [
    { key: 'c:lunch', t: 'Work the lunch rush (an hour in the Caf\u00e9, after eleven)', room: 'shop:cafe', mins: 60, after: 11 },
    { key: 'c:talk', t: 'Wait on three tables', talk: 3 },
    { key: 'c:close', t: 'Close up (twenty minutes in the Caf\u00e9, after four)', room: 'shop:cafe', mins: 20, after: 16 } ] },
  courier: { t: 'Reporter for the Esopus Courier', wage: 30, town: true, goals: [
    { key: 'c:desk', t: 'The morning at the Courier\u2019s desk (half an hour)', room: 'shop:courier', mins: 30 },
    { key: 'c:talk', t: 'Get three people in town on the record', talk: 3 },
    { key: 'c:file', t: 'File from the Capitol press room (twenty minutes)', room: 'press', mins: 20 } ] },
  porter: { t: 'Porter at the Hotel Rivervue', wage: 22, town: true, goals: [
    { key: 'c:desk', t: 'Mind the front desk (an hour at the Hotel)', room: 'shop:hotel', mins: 60 },
    { key: 'c:talk', t: 'See three guests to their rooms', talk: 3 },
    { key: 'c:station', t: 'Meet the noon train at Union Station (Esopus East, twenty minutes in town after noon)', room: 'district', mins: 20, after: 12 } ] },
  clerkx: { t: 'Clerk at the Grain Exchange', wage: 34, town: true, goals: [
    { key: 'c:board', t: 'Chalk the morning prices (an hour at the Grain Exchange)', room: 'shop:wharf', mins: 60 },
    { key: 'c:talk', t: 'Settle two accounts with traders', talk: 2 },
    { key: 'c:books', t: 'Read the markets on your phone: Economy', app: 'economy' } ] },
  constable: { t: 'Constable of the Esopus town police', wage: 30, town: true, scene: 'constable', goals: [
    { key: 'c:beat', t: 'Walk the beat on Main Street (an hour in town)', room: 'district', mins: 60 },
    { key: 'c:calls', t: 'Answer the day\u2019s calls (Work, in town)', scene: true },
    { key: 'c:talk', t: 'Check in with two shopkeepers', talk: 2 } ] },
  trooper: { t: 'Trooper of the State Police', wage: 34, town: true, scene: 'trooper', goals: [
    { key: 'c:road', t: 'Patrol the state road out of Esopus (an hour in town)', room: 'district', mins: 60 },
    { key: 'c:calls', t: 'Work the road: stops and calls (Work, in town)', scene: true },
    { key: 'c:talk', t: 'Talk with two drivers', talk: 2 } ] },
  mechanic: { t: 'Mechanic at the garage behind the ironmonger\u2019s', wage: 26, town: true, scene: 'mechanic', goals: [
    { key: 'c:bay', t: 'Open the bay and take the morning\u2019s cars (an hour in town, before noon)', room: 'district', mins: 60, before: 12 },
    { key: 'c:calls', t: 'Work the day\u2019s jobs (Work, in town)', scene: true },
    { key: 'c:talk', t: 'Talk two customers through their bills', talk: 2 } ] },
  justice: { t: 'Justice of the High Court', wage: 60, goals: [
    { key: 'c:bench', t: 'Sit the bench at the High Court through the morning\u2019s argument (an hour in the Court)', room: 'court', mins: 60 },
    { key: 'c:talk', t: 'Hear counsel out: speak with two people about the case before the Court', talk: 2 },
    { key: 'c:write', t: 'Write the day\u2019s opinion in chambers (half an hour in the Court, after noon)', room: 'court', mins: 30, after: 12 } ] },
  press: { t: 'Of the press', wage: 35, goals: [
    { key: 'c:brief', t: 'Cover the briefing in the Press Room (half an hour)', room: 'press', mins: 30 },
    { key: 'c:talk', t: 'Get three people on the record about the bill or the country', talk: 3 },
    { key: 'c:floor', t: 'Watch the House from the gallery and file the story (twenty minutes on the Floor)', room: 'floor', mins: 20 } ] },
  police: { t: 'Of the Capitol Police', wage: 30, goals: [
    { key: 'c:steps', t: 'Stand the post at the East Steps (forty minutes)', room: 'steps', mins: 40 },
    { key: 'c:round', t: 'Walk the round: the Rotunda (fifteen minutes)', room: 'rotunda', mins: 15 },
    { key: 'c:talk', t: 'Check in with two people on your round', talk: 2 } ] },
  chaplain: { t: 'Chaplain', wage: 25, goals: [
    { key: 'c:open', t: 'Open the House with a prayer: be on the Floor in the morning (twenty minutes)', room: 'floor', mins: 20, before: 12 },
    { key: 'c:talk', t: 'Visit three people who need a word', talk: 3 },
    { key: 'c:still', t: 'An hour of quiet in the Rotunda', room: 'rotunda', mins: 30 } ] },
  clerk: { t: 'On the staff of the Capitol', wage: 32, goals: [
    { key: 'c:post', t: 'Be at your post and keep the papers moving (an hour in the committee room)', room: 'committee', mins: 60 },
    { key: 'c:talk', t: 'Carry the day\u2019s questions to two members', talk: 2 },
    { key: 'c:file', t: 'File the record in the Statuary Corridor (twenty minutes)', room: 'corridor', mins: 20 } ] },
  teacher: { t: 'Schoolteacher in Esopus', wage: 22, goals: [
    { key: 'c:road', t: 'Go to Esopus by the River Road, and up Elm Street to the Common School', room: 'district', mins: 5 },
    { key: 'c:teach', t: 'Teach the morning: two hours in the classroom at the Common School', room: 'school:in', mins: 120 },
    { key: 'c:talk', t: 'Speak with three parents in town', talk: 3 } ] },
  union: { t: 'Of the union', wage: 26, goals: [
    { key: 'c:hall', t: 'Hold the hall in Esopus for the members (an hour in town)', room: 'district', mins: 60 },
    { key: 'c:talk', t: 'Hear out three working people about wages and the price of bread', talk: 3 },
    { key: 'c:lobby', t: 'Press your case at the Capitol: half an hour in the Statuary Corridor', room: 'corridor', mins: 30 } ] },
  party: { t: 'Of the party', wage: 24, goals: [
    { key: 'c:block', t: 'Rally the volunteers in Esopus (an hour in town)', room: 'district', mins: 60 },
    { key: 'c:talk', t: 'Bring three people round to the party', talk: 3 },
    { key: 'c:caucus', t: 'Report to the Caucus Room (twenty minutes)', room: 'caucus', mins: 20 } ] },
  trade: { t: 'In trade', wage: 40, goals: [
    { key: 'c:open', t: 'Open up and keep the shop in Esopus (two hours in town)', room: 'district', mins: 120 },
    { key: 'c:talk', t: 'Serve and talk with three customers', talk: 3 },
    { key: 'c:books', t: 'Do the books at the counter on your phone: Economy and Markets', app: 'economy' } ] },
  citizen: { t: 'A private citizen', wage: 15, goals: [
    { key: 'c:town', t: 'See to your affairs in Esopus (an hour in town)', room: 'district', mins: 60 },
    { key: 'c:talk', t: 'Talk with three neighbours about how things are', talk: 3 },
    { key: 'c:gallery', t: 'Sit in the public gallery at the Capitol (twenty minutes on the Floor)', room: 'floor', mins: 20 } ] },
};

// everyone who can be played, from a fresh world: the people, and every office-holder of the register
export function candidates(s) {
  const out = [], seen = new Set();
  const held = {}; for (const [key, title, hs] of s.register || []) { const h = [...(hs || [])].reverse().find((x) => x.t == null); if (h && h.i !== 'you' && kindOfKey(key)) held[h.n] = { key, title }; }
  for (const p of s.people || []) {
    if (p.kind === 'envoy' || !p.name) continue; seen.add(p.name);
    const seat = held[p.name];
    out.push({ id: p.id, name: p.name, role: seat ? seat.title : (p.role || 'A member of the House'), state: p.state, party: p.party, key: seat?.key || null, group: seat ? kindOfKey(seat.key) : callingOf(p.role) });
  }
  for (const [n, seat] of Object.entries(held)) if (!seen.has(n)) out.push({ id: null, name: n, role: seat.title, state: seat.key.split(':')[1]?.replace(/ \d+$/, '') || '', party: null, key: seat.key, group: kindOfKey(seat.key) });
  return out;
}
export const GROUPS = [['sov', 'The head of state'], ['gov', 'Governors'], ['senate', 'Senators'], ['house', 'Members of the House'], ['justice', 'The High Court'], ['clerk', 'Officers and staff of the Capitol'], ['police', 'The Capitol Police'], ['chaplain', 'The chaplain'], ['press', 'The press'], ['party', 'The parties'], ['union', 'The unions'], ['teacher', 'Teachers'], ['trade', 'In trade'], ['citizen', 'Citizens']];

// make the fresh world's `you` into this person (called at the end of freshSeed, after every name is settled)
export function become(s, as, { newName, randomLook, seedNo }) {
  const all = candidates(s), c = all.find((x) => (as.key && x.key === as.key) || (as.id != null && x.id === as.id) || (as.name && x.name === as.name)); if (!c) return s;
  const p = c.id != null ? s.people.find((x) => x.id === c.id) : null;
  // the freshman's seat goes back to somebody who is not you
  const mine = 'you';
  for (const r of s.register || []) for (const h of r[2]) if (h.i === mine) { h.i = undefined; h.n = newName(); }
  const office = c.key ? kindOfKey(c.key) : 'none';
  if (c.key) { const r = s.register.find((x) => x[0] === c.key); const h = [...r[2]].reverse().find((x) => x.t == null); if (h) { h.i = 'you'; h.n = c.name; } }
  for (const r of s.register || []) if (!kindOfKey(r[0])) for (const h of r[2]) if (h.t == null && h.n === c.name) h.i = 'you';   // the bench, the chair: still theirs
  const st = c.state || s.you.state, dist = c.key?.startsWith('house:') ? Number(c.key.split(' ').pop()) || 1 : s.you.dist;
  s.you = { ...s.you, name: c.name, party: c.party || p?.party || s.you.party, state: st, dist, role: c.role, office, creed: p?.creed || s.you.creed,
    look: Array.isArray(p?.look) ? p.look.slice() : randomLook(seedNo + 77, { fem: Math.random() < 0.5 }), calling: office === 'none' ? callingOf(c.role) : null,
    approval: office === 'none' ? 50 : s.you.approval, officeTerms: office === 'none' ? {} : { [office]: 1 }, playedAs: true };
  s.youDist = dist;
  if (p) s.people = s.people.filter((x) => x !== p);
  return s;
}

// ------------------------------------------------------------------ the day of someone with no seat
export function callingGoals(G, s) {
  const k = G.seed.you.calling; if (s.office !== 'none' || !k) return;
  const C = CALLINGS[k] || CALLINGS.citizen;
  s.goals = C.goals.map((g) => ({ ...g, done: false, got: 0 }));
  s.events = (s.events || []).filter((e) => e.key === 'visit' || e.key === 'esopus');
  s.goals.push({ key: 'mail', t: 'Answer your mail', done: false });
  if (s.running && s.election && s.election.day - s.day <= 10) s.goals.push({ key: 'camp', t: `Campaign: the election is in ${s.election.day - s.day} days`, done: false });
}
let lastMin = null, talks = 0;
function track(G) {
  const C = G.career, s = C?.s; if (!s || s.office !== 'none' || !G.seed.you.calling) return;
  const m = G.clock?.minute ?? s.minute, h = (m % 1440) / 60, dm = lastMin == null ? 0 : clamp(m - lastMin, 0, 30); lastMin = m;
  const room = G.room?.key || '';
  for (const g of s.goals) {
    if (g.done) continue;
    if (g.room && (room === g.room || room.startsWith(g.room + ':')) && (g.after == null || h >= g.after) && (g.before == null || h < g.before)) { g.got = (g.got || 0) + dm; if (g.got >= g.mins) C.done(g.key); }
    if (g.talk && talks >= g.talk) C.done(g.key);
  }
  const work = s.goals.filter((g) => g.key.startsWith('c:'));
  if (work.length && work.every((g) => g.done) && !s.paidDay) { s.paidDay = s.day; const w = (CALLINGS[G.seed.you.calling] || CALLINGS.citizen).wage; s.cash = (s.cash || 0) + w; C.log(`A full day's work: \u0192${w} in your pocket.`, 'money'); bus.emit('notify', { from: 'Your day', text: `The day's work is done. \u0192${w} earned.` }); }
}
export function startCallings(G) {
  const s = G.career.s;
  if ((s.vox || []).length < 3) setTimeout(() => { try { morningVoices(G); } catch (e) { } }, 6000);
  if (s.office === 'none' && G.seed.you.calling && !s.goals.some((g) => g.key?.startsWith('c:'))) callingGoals(G, s);
  bus.on('newday', (d) => { try { journalDay(G, d ?? G.career.s.day); } catch (e) { } setTimeout(() => { try { morningVoices(G); } catch (e) { } }, 4000); talks = 0; lastMin = null; G.career.s.paidDay = null; callingGoals(G, G.career.s); G.director?.drawBoard?.(); });
  bus.on('talk', () => { talks++; track(G); });
  bus.on('phoneApp', (k) => { const g = G.career.s.goals.find((x) => x.app === k && !x.done); if (g) G.career.done(g.key); });
  setInterval(() => { try { track(G); } catch (e) { } }, 1500);
}

// ------------------------------------------------------------------ the picker on the start screen
export function pickSomeone(G, base, freshSeed, done) {
  const seedNo = (Date.now() % 100000) | 0, world = freshSeed(base, { name: 'Someone', party: 'FED', seedNo }), list = candidates(world);
  const wrap = el('div', { style: { position: 'fixed', inset: '0', zIndex: 60, background: 'rgba(10,8,6,.86)', display: 'flex', alignItems: 'center', justifyContent: 'center' } });
  const box = el('div', { style: { width: 'min(760px,94vw)', maxHeight: '88vh', overflow: 'auto', background: '#f3ecdc', color: '#2a2016', borderRadius: '10px', padding: '22px 26px', font: '15px/1.4 var(--serif, Georgia)' } });
  const q = el('input', { type: 'search', placeholder: 'Find someone by name, office or state', style: { width: '100%', padding: '8px 10px', margin: '8px 0 6px', borderRadius: '6px', border: '1px solid #b9a98a', font: '15px var(--sans, system-ui)' } });
  const body = el('div');
  const draw = () => {
    body.replaceChildren(); const t = q.value.trim().toLowerCase();
    for (const [g, title] of GROUPS) {
      const xs = list.filter((x) => x.group === g && (!t || `${x.name} ${x.role} ${x.state}`.toLowerCase().includes(t))); if (!xs.length) continue;
      body.append(el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', color: '#8a6a32' } }, `${title} · ${xs.length}`));
      for (const x of xs) body.append(el('button', { class: 'btn small', style: { display: 'block', width: '100%', textAlign: 'left', margin: '3px 0', background: '#fffaf0', color: '#2a2016', border: '1px solid #d8c9a8' }, onclick: () => { wrap.remove(); done({ seedNo, as: { id: x.id, key: x.key, name: x.name }, name: x.name, party: x.party }); } },
        el('b', null, x.name), ` \u2014 ${x.role}${x.state ? ', ' + x.state : ''}${x.party ? ' · ' + x.party : ''}`, x.key ? '' : el('span', { style: { opacity: 0.6 } }, ` · ${(CALLINGS[x.group] || CALLINGS.citizen).t.toLowerCase()}`)));
    }
  };
  q.addEventListener('input', draw);
  box.append(el('h2', { style: { margin: '0 0 4px' } }, 'Play as someone already here'),
    el('p', { style: { margin: '0', opacity: 0.8 } }, `Anyone in this world except the realms\u2019 envoys: ${list.length} people. You take their name, face, party, state and place. A seat they hold is yours; those without one have a calling and a day of work. Day 1 of a new Congress.`),
    q, body, el('button', { class: 'btn small', style: { marginTop: '12px' }, onclick: () => { wrap.remove(); done(null); } }, 'Back'));
  wrap.append(box); document.body.append(wrap); draw(); q.focus();
}

// ------------------------------------------------------------------ the country talking in the morning, and the journal
// Vox is never a blank page: each morning a handful of people say what the country is living through (bread, work,
// the bill, the realms), each in their own place, and the evening's journal records your day as it was.
const pk = (a) => a[Math.floor(Math.random() * a.length)];
export function morningVoices(G) {
  const C = G.career, s = C.s, M = G.minds; if (!M?.post) return;
  const E = s.eco || {}, d = s.dip || {}, bill = s.bill?.title, bread = (E.bread ?? s.bread ?? s.world?.bread ?? 2).toFixed?.(2), un = E.unemp != null ? Math.round(E.unemp * 100) : null;
  const ppl = (G.seed.people || []).filter((p) => p.kind !== 'envoy' && p.name); if (!ppl.length) return;
  const lines = [
    bread && ((p) => `Bread at \u0192${bread} in ${p.state || 'town'} this morning. ${Number(bread) > 2.4 ? 'Somebody in that building ought to buy a loaf.' : 'Holding, for now.'}`),
    un != null && ((p) => un >= 9 ? `${un} in a hundred out of work. You can see them outside the Union Hall by eight.` : un <= 5 ? `Every shop in ${p.state || 'town'} has a card in the window for hands. Good times, if they last.` : `Work is steady at ${100 - un} in a hundred. Nobody is cheering.`),
    bill && ((p) => pk([`The ${bill}: has anyone in the House actually read it?`, `Write to your member about the ${bill}. They count the letters.`, `${p.party === 'FED' ? 'The Federalists' : 'My party'} had better get the ${bill} right.`])),
    d.news?.[0] && (() => `Word from abroad: ${String(d.news[0]).replace(/\.$/, '')}.`),
    E.why?.[0]?.t && (() => `The counting houses say: ${E.why[0].t}`),
    () => pk(['Rain on the River Road again. The wagons are an hour late.', 'Fine morning on the Capitol steps. The pigeons have the gallery.', 'Somebody tell the Senate the clock in the North Hall is five minutes slow.', 'Market day in Esopus. Bring your own sack.']),
  ].filter(Boolean);
  const n = Math.min(4, lines.length);
  for (let i = 0; i < n; i++) { const p = pk(ppl), f = lines.splice(Math.floor(Math.random() * lines.length), 1)[0]; try { M.post(p, f(p), 'human'); } catch (e) { } }
}
export function journalDay(G, day) {
  const C = G.career, s = C.s, done = (s.goals || []).filter((g) => g.done).map((g) => g.t.replace(/\s*\(.*$/, '').toLowerCase()), left = (s.goals || []).filter((g) => !g.done).length;
  const E = s.eco || {}, bread = E.bread ?? s.bread;
  const parts = [done.length ? `Did what the day asked: ${done.slice(0, 3).join('; ')}${done.length > 3 ? ', and more' : ''}.` : 'The day got away from me.', left ? `${left} thing${left > 1 ? 's' : ''} left undone.` : 'Nothing left undone.'];
  if (bread != null) parts.push(`Bread at \u0192${Number(bread).toFixed(2)}${E.unemp != null ? `, ${Math.round(E.unemp * 100)} in a hundred out of work` : ''}.`);
  if (s.dip?.news?.[0]) parts.push(String(s.dip.news[0]));
  s.journal.unshift({ day: day - 1, at: 'evening', t: parts.join(' '), auto: true }); if (s.journal.length > 220) s.journal.length = 220;
}

// ------------------------------------------------------------------ the jobs board (the phone's Work app, and the Labour Exchange)
export function jobsBoard(G, b, redraw) {
  const s = G.career.s, you = G.seed.you, cur = you.calling;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  if (s.office !== 'none') b.append(el('p', { class: 'note' }, `You hold office. Work is for those out of it: lose a seat, leave one, or start a life as someone already here, and the board is yours. What it pays and asks, so you know:`));
  else b.append(el('p', { class: 'note' }, cur ? `You work as ${(CALLINGS[cur] || CALLINGS.citizen).t.toLowerCase()}. A full day\u2019s work pays when the last of it is done. Change trades any morning.` : 'Out of office. Pick a trade: each has its day, its places and its pay, and any of them can stand for office at the next election.'));
  // the day's calls, for the trades that have them: the town police, the State Police on the road, the garage
  const cj = CALLINGS[cur], cg = s.goals?.find((g) => g.key === 'c:calls');
  if (s.office === 'none' && cj?.scene && cg) { const rk = String(G.room?.key || ''), inTown = rk === 'district' || rk.startsWith('shop:') || rk.startsWith('town');
    b.append(el('div', { class: 'acts', style: { margin: '6px 0 4px' } }, el('button', { class: 'btn primary', disabled: cg.done || !inTown, onclick: () => { G.phone?.close?.(); import('./folk.js').then((m) => m.shift(G, cj.scene)).then(() => redraw?.()); } }, cg.done ? 'Today\u2019s calls are done' : inTown ? 'Take the day\u2019s calls' : 'Go to Esopus to take the day\u2019s calls'))); }
  const row = (k) => { const C = CALLINGS[k]; const on = cur === k;
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${C.t}${on ? ' \u00b7 yours' : ''}`), el('div', { class: 'm' }, `\u0192${C.wage} a day \u00b7 ${C.goals.map((g) => g.t.replace(/\s*\(.*\)$/, '')).join('; ')}`),
      s.office === 'none' && !on ? el('div', { class: 'acts' }, el('button', { class: 'btn small primary', onclick: () => { you.calling = k; you.role = C.t; callingGoals(G, s); import('./careers.js').then((m) => m.applyTitle?.(G)); G.director?.drawBoard?.(); G.career.log(`Took work: ${C.t}.`, 'town'); bus.emit('notify', { from: 'The Labour Exchange', text: `${C.t}. Start when you like; the day is on your list.` }); redraw?.(); } }, 'Take this work')) : null)); };
  b.append(head('In town'));
  for (const k of Object.keys(CALLINGS).filter((k) => CALLINGS[k].town)) row(k);
  b.append(head('At the Capitol and beyond'));
  for (const k of Object.keys(CALLINGS).filter((k) => !CALLINGS[k].town)) row(k);
}
