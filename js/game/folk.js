// The people of the country, as the people who run it come from them. Candidates for every seat are drawn from the
// people who live in that state (the ones you can meet in the street, knock on, buy bread from, and the ones on the
// record), each with a home, a trade, a family, a record and a reason. Children grow up: the house on Elm Street that
// had a boy breaking his arm on the ice has, a few Congresses on, a young man at the mill, and later a candidate.
// The game's years run at the Congress's pace (two years to a Congress), so a child grows up in a handful of them.
// And work: out of office, you can take a job in town until the next race, the same jobs the townspeople do, at the
// same pay, and do it shift by shift.
import { rng, bus, clamp, el, lastName, firstName } from '../util.js';
import { originRows } from './origins.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const yearDays = (G) => (G.seed.termLength || 52) / 2;
const ESOPUS_STATE = 'Nieuw Oranje';

export function folkOf(G) {
  const s = G.career.s;
  if (!s.folk) {
    s.folk = { lean: {}, kids: [], grown: [], slate: {}, rep: 0, shifts: 0, day0: s.day };
    const r = rng('kids:' + (G.seed.from?.seedNo ?? 0));
    // the children of the town's houses, and of everyone on the record with children
    for (const [i, h] of (G.seed.town?.hh || []).entries()) if (h.kid) s.folk.kids.push({ name: `${h.kid} ${h.fam}`, fam: h.fam, hh: i, state: ESOPUS_STATE, town: G.seed.town?.name || 'Esopus', age: 13 + Math.floor(r() * 5), news: h.kidNews || '', parents: h.people.slice(0, 2) });
    for (const p of G.seed.people || []) for (const k of p.kin?.kids || []) {
      const m = /^(.*?) \((\d+|\?)\)$/.exec(k); if (!m) continue; const age = m[2] === '?' ? 10 + Math.floor(r() * 8) : +m[2];
      if (age >= 18) s.folk.grown.push({ name: `${m[1]} ${lastName(p.name)}`, state: p.state, town: p.lines?.town || p.state, age, parents: [p.name], trade: r() < 0.5 ? 'works for the family' : 'clerks in the state house', party: p.party });
      else s.folk.kids.push({ name: `${m[1]} ${lastName(p.name)}`, state: p.state, town: p.lines?.town || p.state, age, parents: [p.name], party: p.party });
    }
  }
  return s.folk;
}
// where a townsperson leans: their own party if they have one; otherwise from their trade and their town, the same for
// the same person every time
export function leanOf(G, name, hint) {
  const F = folkOf(G); if (F.lean[name]) return F.lean[name];
  const p = (G.seed.people || []).find((x) => x.name === name); if (p?.party) return (F.lean[name] = p.party);
  const parties = Object.keys(G.seed.parties || {}).filter((k) => k !== 'IND' && k !== 'OWN'), r = rng('lean:' + name);
  const t = String(hint || '').toLowerCase(), w = /union|dock|mill|wharf|hand|porter|labour/.test(t) ? 0.35 : /bank|owner|exchange|hotel|merchant/.test(t) ? -0.35 : 0;
  return (F.lean[name] = r() + w > 0.5 ? (parties[1] || 'COM') : (parties[0] || 'FED'));
}

// everyone in a state who could stand: adults on the record, the townspeople, the grown children
export function poolOf(G, state) {
  const F = folkOf(G), you = G.seed.you?.name, out = [], seen = new Set([you]);
  const add = (x) => { if (!x.name || seen.has(x.name)) return; seen.add(x.name); out.push(x); };
  for (const p of G.seed.people || []) if ((p.kind === 'civ' || p.kind === 'member') && (!state || p.state === state)) add({ name: p.name, party: p.party || leanOf(G, p.name, p.role), from: 'record', trade: p.role, town: p.lines?.town || state });
  if (!state || state === ESOPUS_STATE) for (const n of G.cast?.list || []) if (n.wset === 'esopus' && n.job && n.name && !/^(page|tour)/.test(String(n.id)) && (!n.p?.state || n.p.state === ESOPUS_STATE)) add({ name: n.name, party: leanOf(G, n.name, n.job.trade), from: 'town', trade: / at /.test(n.job.trade) ? n.job.trade : `${n.job.trade} at ${n.job.place}`, town: G.seed.town?.name || 'Esopus', npc: n.id });
  for (const g of F.grown) if ((!state || g.state === state) && g.age >= 25) add({ name: g.name, party: g.party || leanOf(G, g.name, g.trade), from: 'grown', trade: g.trade, town: g.town });
  return out;
}
// the person standing for a seat: decided once, so the papers and the town know who is running before the night
export function pickFor(G, E, key, state, party, used, idx = 0) {
  const F = folkOf(G), S = (F.slate[E] ||= {}), k = key + ':' + idx;
  if (S[k] && !used.has(S[k].name)) { used.add(S[k].name); return S[k]; }
  const r = rng('slate:' + E + ':' + k), pool = poolOf(G, state).filter((x) => !used.has(x.name));
  const same = pool.filter((x) => x.party === party), list = same.length ? same : pool;
  let c;
  if (list.length) { const x = list[Math.floor(r() * list.length)]; c = { name: x.name, party, from: x.from, trade: x.trade, town: x.town, npc: x.npc }; }
  else { const NP = G.seed.namePool || {}; c = { name: `${(NP.first || ['Anna'])[Math.floor(r() * (NP.first || ['Anna']).length)]} ${(NP.last || ['Visser'])[Math.floor(r() * (NP.last || ['Visser']).length)]}`, party, from: 'new', trade: 'a newcomer to politics', town: state }; }
  used.add(c.name); S[k] = c; return c;
}

// who someone is, as far as anyone in their state could tell you
export function profile(G, name) {
  const F = folkOf(G), s = G.career.s, p = (G.seed.people || []).find((x) => x.name === name), n = (G.cast?.list || []).find((x) => x.name === name), g = F.grown.find((x) => x.name === name);
  const rows = [];
  const party = G.seed.parties?.[leanOf(G, name, n?.job?.trade || p?.role)]?.name;
  for (const row of originRows(G, name)) rows.push(row);   // born, hometown, roots: the same for everyone
  const fs = n?.former?.state || n?.p?.state;
  rows.push(['Home', !p && fs && fs !== ESOPUS_STATE ? `${fs}; ${n.job?.home || 'rooms in the capital'}` : p?.state ? `${p.lines?.town ? p.lines.town + ', ' : ''}${p.state}` : n ? `${n.job?.home || 'Esopus'}, ${ESOPUS_STATE}` : g ? `${g.town}, ${g.state}` : '']);
  rows.push(['Work', p?.role || (n?.job ? (/ at /.test(n.job.trade) ? n.job.trade : `${n.job.trade} at ${n.job.place}`) : g?.trade || '')]);
  if (party) rows.push(['Leans', party]);
  if (p?.kin?.spouse || p?.kin?.kids) rows.push(['Family', [p.kin.spouse && 'married to ' + p.kin.spouse, p.kin.kids && 'children ' + p.kin.kids.join(', ')].filter(Boolean).join('; ')]);
  if (g) rows.push(['Family', `the child of ${g.parents.join(' and ')}${g.news ? '; ' + g.news : ''}`]);
  const hh = (G.seed.town?.hh || []).find((h) => h.people.includes(name)); if (hh) rows.push(['Family', `the ${hh.fam} house on ${hh.street}${hh.kid ? '; ' + hh.kid + ' ' + (hh.kidNews || '') : ''}`]);
  if (p?.lines?.want) rows.push(['Wants', p.lines.want]); else if (n?.p?.lines?.want) rows.push(['Wants', n.p.lines.want]);
  if (p?.lines?.bio) rows.push(['Story', p.lines.bio]);
  const won = (s.raceBook || []).filter((x) => x.w === name); if (won.length) rows.push(['Record', won.map((x) => `won ${x.k === 'pres' ? 'the chair' : x.k} in the ${x.c}th Congress`).join('; ')]);
  try { const T = G.ties; if (T && n) { const fr = T.closest(G, n, 3).map((x) => x.o.name); if (fr.length) rows.push(['Friends', fr.join(', ')]); } } catch (e) { }
  const stump = p?.lines?.want || p?.lines?.hope || (hh?.need ? `${hh.need}, and the people on ${hh.street} who have waited for it` : null); if (stump) rows.push(['Standing for', stump]);
  try { const p2 = G.career.s.jobMerit?.ppl?.[String(name).trim().toLowerCase()]; if (p2 && !p2.away) { const t = (p2.t || 0) > 0.6 ? 'rising' : (p2.t || 0) < -0.6 ? 'slipping' : 'steady'; rows.push(['Job approval', `${Math.round(p2.a)} of 100, ${t}${p2.dm ? ', demoted' : ''} · ${p2.e}${p2.pay != null ? ' · about ƒ' + Math.round(p2.pay) + ' a day' : ''}`]); } } catch (e) { }
  return rows.filter((x) => x[1]);
}

// a year goes by every half Congress: the children are a year older; at eighteen they come of age and go to work, and
// at twenty-five they can stand
function yearTurns(G) {
  const F = folkOf(G), s = G.career.s, C = G.career, r = rng('year:' + s.day);
  for (const k of F.kids) k.age++;
  for (const g of F.grown) g.age++;
  const up = F.kids.filter((k) => k.age >= 18);
  for (const k of up) {
    const T = s.town?.firms ? Object.values(s.town.firms).filter((f) => f.open) : [];
    const f = T.length ? T[Math.floor(r() * T.length)] : null;
    const trade = k.news && /mill|trade/.test(k.news) ? 'at the mill, like the family' : f ? `a hand at ${f.name}` : 'looking for work';
    F.grown.push({ ...k, trade, party: k.party || leanOf(G, k.parents?.[0] || k.name) });
    const hh = k.hh != null ? G.seed.town?.hh?.[k.hh] : null; if (hh && !hh.people.includes(k.name)) hh.people.push(k.name);   // they answer the door now
    C.wire(`${k.town}: ${k.name}, the ${k.fam || lastName(k.name)}s' ${k.age === 18 ? 'youngest' : 'eldest'}, comes of age and takes work ${trade.replace(/^a hand at /, 'at ')}.`, `The ${k.town} Courier`);
  }
  F.kids = F.kids.filter((k) => k.age < 18);
  const ready = F.grown.filter((g) => g.age === 25); for (const g of ready) C.wire(`${g.name} of ${g.town} is old enough to stand for the House, and people are already asking.`, `The ${g.town} Courier`);
}

// ---------------------------------------------------------------- work, out of office
const pick0 = (a) => a[Math.floor(Math.random() * a.length)];
const people = (G) => (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.job && n.name);
// a shift: three things happen, each from the work and the town as it is today, and you choose what to do
export async function shift(G, kind, opt = {}) {
  const s = G.career.s, C = G.career, F = folkOf(G), ui = G.ui, J = (F.work ||= {})[kind] ||= { shifts: 0, up: { constable: ['Constable', 'Sergeant', 'Inspector'], trooper: ['Trooper', 'Corporal', 'Lieutenant'], mechanic: ['Mechanic', 'Head mechanic', 'Partner in the garage'] }[kind] || ['Hand', 'Senior hand', 'Manager'] }, r = rng('shift:' + s.day + ':' + F.shifts), P = people(G);
  const who = () => P[Math.floor(r() * P.length)]?.name || 'a stranger', bread = Number(s.bread || 2.6).toFixed(2);
  // promotion wants both: the shifts served (twelve to a step) and the trade known (journeyman, then master)
  const CRm = await import('./craft.js').catch(() => null), tk = CRm ? (opt.shopKind ? CRm.tradeOfShop(opt.shopKind) : CRm.tradeOfCalling(kind)) : null;
  if (J.made == null) J.made = Math.min(J.up.length - 1, Math.floor((J.shifts || 0) / 12));   // what was earned before the trade was counted stays earned
  const rank = J.up[J.made];
  let pay = 0, rep = 0, log = [];
  const EV = {
    constable: [
      () => { const a = who(), b = who(); return { line: `${a} and ${b} are shouting at each other outside the Union Hall about a debt.`, ch: [['Take them both aside and settle it', 2, 0, `You settled a quarrel between ${a} and ${b}.`], ['Book them for a breach of the peace', -1, 10, `You booked ${a} and ${b}.`], ['Let them shout it out', -2, 0, 'You let a quarrel run its course.']] }; },
      () => { const a = who(); return { line: `A crate is missing from the wharf. The foreman says it was ${a}; ${a} says it was the river.`, ch: [['Look into it properly', 2, 0, `You looked into the missing crate and cleared ${a}.`], ['Take the foreman\u2019s word', -2, 0, `You took the foreman's word against ${a}.`]] }; },
      () => ({ line: `A delivery van is parked across the bakery door. Bread at ${bread}, and the baker is furious.`, ch: [['Write a ticket', 0, 15, 'You wrote a parking ticket on Main Street.'], ['Find the driver and move it', 2, 0, 'You found the driver and moved the van.']] }),
    ],
    trooper: [
      () => { const a = who(), v = 45 + Math.floor(r() * 25); return { line: `On the state road, ${a}'s car comes past at ${v} in a 40.`, ch: [['Pull them over and fine them', v > 55 ? 1 : 0, 20 + (v - 40) * 2, `You fined ${a} for ${v} in a 40.`], ['Pull them over and warn them', 1, 0, `You warned ${a} for speeding.`], ['Let it go', -1, 0, 'You let a speeder go.']] }; },
      () => ({ line: 'A farm truck has shed half its load of turnips across the road at the bend.', ch: [['Stop the traffic and help clear it', 2, 0, 'You cleared a spilled load at the bend.'], ['Wave the traffic round it', 0, 0, 'You waved traffic round a spill.']] }),
      () => { const a = who(); return { line: `A car is off the road in the ditch. ${a} is at the wheel, shaken, and says the brakes went.`, ch: [['Check them over and call the garage', 2, 0, `You helped ${a} out of the ditch.`], ['Check for drink', 0, 0, `You breathalysed ${a}: sober.`]] }; },
    ],
    mechanic: [
      () => { const a = who(); return { line: `${a} brings in a car that pulls to the left and squeals when it stops.`, ch: [['Do the brakes properly (two hours)', 2, 30, `You did the brakes on ${a}'s car.`], ['Adjust them and send them off', -1, 12, `You patched ${a}'s brakes.`]] }; },
      () => ({ line: 'The delivery van for the bakery will not start. The baker needs it by noon.', ch: [['Strip the carburettor', 2, 25, 'You got the bakery van running.'], ['Tell them to push it', -1, 0, 'You told the baker to push the van.']] }),
      () => { const a = who(); return { line: `${a} wants a quote to fix a dented wing, and cannot really afford it.`, ch: [['A fair quote', 1, 18, `You gave ${a} a fair quote.`], ['A cheap job, done on your own time', 2, 6, `You did ${a}'s wing cheaply.`], ['Full price', 0, 30, `You charged ${a} full price.`]] }; },
    ],
    shop: [
      () => { const a = who(); return { line: `${a} is at the counter, short of change for what they want.`, ch: [['Put it on the slate', 1, 0, `You let ${a} pay later.`], ['Tell them to come back', -1, 0, `You sent ${a} away to find the money.`]] }; },
      () => ({ line: 'The delivery is late and the shelves are thin. The owner wants the window dressed anyway.', ch: [['Dress the window with what there is', 2, 0, 'You dressed the window.'], ['Leave it', -1, 0, 'You left the window thin.']] }),
      () => { const a = who(); return { line: `${a} complains the price went up again since last week.`, ch: [['Explain where it comes from (the grain, the tariff)', 1, 0, `You explained the prices to ${a}.`], ['Shrug', -1, 0, `You shrugged at ${a}.`]] }; },
    ],
  };
  const order = EV[kind].slice().sort(() => r() - 0.5);
  for (let i = 0; i < 3; i++) {
    const e = order[i % order.length]();
    const k = await ui.say({ name: rank, role: kind === 'trooper' ? 'The state road out of Esopus' : kind === 'mechanic' ? 'The garage behind the ironmonger\u2019s' : 'Esopus', line: e.line, choices: e.ch.map((c) => ({ t: c[0] })) });
    const c = e.ch[k] || e.ch[0]; rep += c[1]; if (c[2]) { if (kind === 'trooper' || kind === 'constable') { s.money = s.money || {}; s.money.treasury = (s.money.treasury || 0) + c[2]; } else pay += c[2]; } log.push(c[3]);
  }
  // between the calls, the work itself: whoever is over you shows you something of the trade, and asks for it after
  if (tk && CRm?.BOOKS[tk]) try { await CRm.session(G, tk, { count: 2, goal: false, role: kind === 'trooper' ? 'The state road out of Esopus' : kind === 'mechanic' ? 'The garage behind the ironmonger\u2019s' : 'Esopus', intro: pick0(['Between calls, then.', 'Before the next one comes in.', 'While it is quiet.']) }); } catch (e) { console.warn('craft', e); }
  ui.endTalk();
  J.shifts = (J.shifts || 0) + 1; F.shifts++; F.rep = clamp((F.rep || 0) + rep, -50, 50); J.lastDay = s.day;
  if (pay) s.cash = (s.cash || 0) + pay; C.done('c:calls');
  const served = Math.min(J.up.length - 1, Math.floor(J.shifts / 12)), knows = tk && CRm ? CRm.rankOf(G, tk).i : J.up.length - 1;
  J.made = Math.max(J.made, Math.min(served, knows)); const rank2 = J.up[J.made], held = served > J.made ? ` The time is served for ${J.up[J.made + 1].toLowerCase()}; the trade is not known well enough yet.` : '';
  C.log(`The day\u2019s calls as ${rank.toLowerCase()}: ${log.join(' ')}${pay ? ` Extra work paid ${fmt(pay)}.` : ''}`, 'work');
  ui.toast(`The day\u2019s calls are done.${pay ? ` Extra work paid ${fmt(pay)}.` : ''}${rank2 !== rank ? ` You are made ${rank2}.` : held}`, '', 4200);
  if (rank2 !== rank) C.wire(`${G.seed.you.name}, once in office, is made ${rank2.toLowerCase()} in Esopus.`, 'The Esopus Courier');
}
// ---------------------------------------------------------------- the ballot: the whole country, only the seats that are up
// A seat is on the ballot only when its term is out: the House every Congress, governors and the chair every two,
// the Senate every three. Whoever sits through a midterm is not listed, you included: your name appears only when
// you are standing.
let ballotOpen = null, ballotFilter = 'all';
export async function ballotView(G, b, redraw) {
  const CA = await import('./careers.js');
  CA.careerOf(G); const s = G.career.s, E = s.election?.congress, F = folkOf(G), R = CA.reg(G), YN = G.seed.you?.name, run = s.running;
  const home = s.officeState || G.seed.you?.state;
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  const P = (k) => G.seed.parties?.[k];
  const kind = (k) => (k === 'pres' ? 'chair' : k.startsWith('house:') ? 'house' : k.startsWith('gov:') ? 'gov' : /^sen2?:/.test(k) && !/^sen:(maj|min|ppt)$/.test(k) ? 'senate' : null);
  const stateOf = (k) => (k.split(':')[1] || '').replace(/ \d+$/, '');
  // the House: every seat on the roll, district by district (the register only remembers the seats with a history)
  const H = G.career.house, dn = {}, HS = {}, SY = {};
  for (const st of H?.seats || []) { const st0 = st.state; dn[st0] = (dn[st0] || 0) + 1; const p = st.id != null ? G.career.person(st.id) : null, d = p?.dist || dn[st0], k = `house:${st0} ${d}`;
    if (HS[k]) continue; HS[k] = { name: st.name, party: st.party, id: st.id }; if (!R[k]) SY[k] = { title: `Representative for ${st0} ${d}`, holders: [{ n: st.name, i: st.id, f: 1 }] }; }
  const RV = (k) => R[k] || SY[k];
  const up = [...Object.keys(R), ...Object.keys(SY)].filter((k) => kind(k) && (SY[k] || CA.isUp(G, k)) && (kind(k) !== 'house' || HS[k] || R[k]?.holders?.some((h) => h.t == null && (h.i === 'you' || h.n === YN))));
  const left = Math.max(0, (s.election?.day || 0) - s.day);
  b.append(el('h3', null, `The ${E}th Congress: the ballot`), el('p', { style: { opacity: 0.8, fontSize: '13px' } },
    `Election day is day ${s.election?.day}${left ? `, in ${left} day${left === 1 ? '' : 's'}` : ', today'}. On the ballot: every House seat, ${up.filter((k) => kind(k) === 'senate').length} Senate seats, ${up.filter((k) => kind(k) === 'gov').length} governorships${up.includes('pres') ? ', and the chair itself' : ''}. Seats whose term runs on are not listed.`));
  // you: standing, or not on the ballot
  const runKey = run?.key || (run?.office ? CA.seatFor(G, run.office, run.state || home) : (CA.incumbentUp(G) && up.includes(s.seatKey) ? s.seatKey : null));
  if (runKey) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, 'Your race'), el('div', { style: { fontWeight: 600 } }, `${YN} stands for ${R[runKey]?.title || runKey}`)));
  else b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, 'Your race'), el('div', null, s.office !== 'none' && s.seatKey && !CA.isUp(G, s.seatKey) ? 'You are not on the ballot: your term runs on through this election.' : 'You are not standing at this election.')));
  const card = (c, label) => {
    const pt = P(c.party), box = el('div', { style: { margin: '6px 0', padding: '8px 10px', borderRadius: '8px', background: c.you ? 'rgba(201,164,92,.14)' : 'rgba(255,255,255,.04)' } });
    let open = false; const body = el('div', { style: { display: 'none', marginTop: '6px', fontSize: '12.5px' } });
    box.append(el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: c.you ? 'default' : 'pointer', flexWrap: 'wrap' }, onclick: () => { if (c.you) return; open = !open; body.style.display = open ? 'block' : 'none'; if (open && !body.firstChild) for (const [k, v] of profile(G, c.name)) body.append(el('div', { style: { padding: '2px 0' } }, el('b', null, k + ': '), v)); } },
      pt ? el('span', { style: { display: 'inline-block', minWidth: '30px', textAlign: 'center', font: '700 9.5px/15px var(--sans,system-ui)', color: '#fff', background: pt.color, borderRadius: '3px' } }, c.party) : null,
      el('span', { style: { fontWeight: 600 } }, c.name), el('span', { style: { opacity: 0.7, fontSize: '12px' } }, label)), body);
    return box;
  };
  const used = new Set([YN]);
  const race = (k, out) => {
    const st = stateOf(k), h = CA.holderOf(G, k) || SY[k]?.holders[0], mine = h && (h.i === 'you' || h.n === YN), youRun = runKey === k;
    const incP = h && !mine ? (HS[k]?.party || (G.seed.people || []).find((x) => x.name === h.n)?.party || leanOf(G, h.n)) : null;
    const parties = Object.keys(G.seed.parties || {}).filter((x) => x !== 'IND'), other = (p) => parties.find((x) => x !== p) || 'COM';
    out.append(el('div', { style: { margin: '10px 0 2px', fontSize: '13px', color: 'var(--gold)' } }, RV(k).title || k));
    if (youRun) out.append(card({ name: YN, party: G.seed.you?.party, you: true }, mine ? 'you, standing again' : 'you'));
    if (h && !mine) out.append(card({ name: h.n, party: incP }, 'holds the seat, standing again'));
    const n = (youRun ? 1 : 0) + (h && !mine ? 1 : 0), first = youRun ? G.seed.you?.party : incP;
    if (n === 0) out.append(el('div', { style: { fontSize: '12px', opacity: 0.7 } }, 'An open seat: the holder is not standing again.'));
    for (let i = n; i < 2; i++) { const ch = pickFor(G, E, k, st, i === 0 && !first ? parties[0] : other(first || parties[0]), used, i); out.append(card(ch, i === 0 && n === 0 ? 'standing' : 'standing against')); }
  };
  // the chair first, then state by state
  if (up.includes('pres')) { b.append(head(R.pres?.title || 'The chair')); race('pres', b); }
  const states = [...new Set(up.filter((k) => k !== 'pres').map(stateOf))].sort((a, c) => (c === home) - (a === home) || a.localeCompare(c));
  const sel = el('select', { style: { margin: '10px 0 4px', width: '100%' }, onchange: () => { ballotFilter = sel.value; redraw(); } },
    el('option', { value: 'all' }, 'The whole country'), ...states.map((x) => el('option', { value: x }, x + (x === home ? ' (home)' : ''))));
  sel.value = states.includes(ballotFilter) ? ballotFilter : 'all';
  b.append(sel);
  for (const st of states) {
    if (sel.value !== 'all' && sel.value !== st) continue;
    const ks = up.filter((k) => k !== 'pres' && stateOf(k) === st).sort((a, c) => ['gov', 'senate', 'house'].indexOf(kind(a)) - ['gov', 'senate', 'house'].indexOf(kind(c)) || a.localeCompare(c, undefined, { numeric: true }));
    const cnt = { gov: 0, senate: 0, house: 0 }; for (const k of ks) cnt[kind(k)]++;
    const isOpen = sel.value === st || ballotOpen === st;
    const sum = [cnt.gov ? 'governor' : null, cnt.senate ? `${cnt.senate} Senate` : null, cnt.house ? `${cnt.house} House` : null].filter(Boolean).join(' \u00b7 ');
    b.append(el('div', { class: 'item', style: { cursor: 'pointer' }, onclick: () => { ballotOpen = ballotOpen === st ? null : st; redraw(); } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between' } }, el('b', null, st + (st === home ? ' \u00b7 home' : '')), el('span', { style: { opacity: 0.7, fontSize: '12px' } }, `${sum} ${isOpen ? '\u25be' : '\u25b8'}`))));
    if (isOpen) { const box = el('div', { style: { padding: '0 4px 8px' } }); for (const k of ks) race(k, box); b.append(box); }
  }
  if (F.grown.length || F.kids.length) {
    b.append(head('Growing up'));
    for (const g of F.grown.slice(-6)) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `${g.name}, ${g.age}, ${g.trade}${g.age >= 25 ? ' \u00b7 old enough to stand' : ''}`));
    for (const k of F.kids.slice(0, 6)) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0', opacity: 0.75 } }, `${k.name}, ${k.age}${k.news ? ', ' + k.news : ''}`));
  }
}

export function startFolk(G) {
  folkOf(G);
  const s = G.career.s; s.folkYear ??= Math.floor(s.day / yearDays(G));
  bus.on('newday', () => { const y = Math.floor(G.career.s.day / yearDays(G)); if (y > G.career.s.folkYear) { G.career.s.folkYear = y; try { yearTurns(G); } catch (e) { console.warn('folk', e); } } });
}
