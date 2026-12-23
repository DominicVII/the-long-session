// Parties as people choose them. A member can be talked across the floor: by you, if your standing with them and
// their own nature allow it, or by their own drift, when their party stops fitting them. When someone crosses, it
// is real: their party changes, their seat changes with it, the count on every bill after that day is different,
// and the side they left remembers. The head of government also names a Vice, whom the Senate confirms or refuses.
import { rng, clamp, bus, lastName } from '../util.js';
import { reg, holderOf } from './careers.js';

// how near each party sits to each other one: crossing to a neighbour is easier than crossing the room
const NEAR = { FED: { OWN: 0.6, IND: 0.5, COM: 0.15 }, COM: { IND: 0.6, FED: 0.15, OWN: 0.1 }, IND: { FED: 0.5, COM: 0.6, OWN: 0.35 }, OWN: { FED: 0.6, IND: 0.35, COM: 0.1 } };
const pname = (G, k) => G.seed.parties?.[k]?.name || k;

export function seatsOf(G) { const c = {}; for (const st of G.career.house?.seats || []) c[st.party] = (c[st.party] || 0) + 1; return c; }

// the odds that a member comes over to your party when you ask, and why
export function courtOdds(G, id) {
  const C = G.career, p = C.person(id), yp = G.seed.you?.party; if (!p || !yp || p.party === yp) return null;
  const tr = p.traits || {}, rel = C.rel(id)[0], near = NEAR[p.party]?.[yp] ?? 0.3, seats = seatsOf(G), bigger = (seats[yp] || 0) > (seats[p.party] || 0);
  const o = clamp(0.02 + near * 0.25 + rel / 450 + (55 - (tr.loyalty ?? 55)) / 220 + ((tr.ambition ?? 50) - 50) / 400 * (bigger ? 1 : -0.5), 0.02, 0.6);
  const why = [near > 0.45 ? `the ${pname(G, yp)} is not far from where they stand` : near < 0.2 ? `your party is the far side of the room from theirs` : null,
    rel > 30 ? 'they like you' : rel < -10 ? 'they do not trust you' : null, (tr.loyalty ?? 55) > 70 ? 'they are loyal to their own' : (tr.loyalty ?? 55) < 40 ? 'their loyalty is thin' : null,
    bigger && (tr.ambition ?? 50) > 60 ? 'they are ambitious, and your side is the bigger' : null].filter(Boolean);
  return { o, why };
}

// what has changed since the seed, kept in the career so it survives the night (the House is rebuilt each morning)
const book = (s) => (s.parties ||= { p: {}, g: {}, sen: {} });
export function applyParties(G) {
  const s = G.career.s, B = book(s);
  for (const q of G.seed.people || []) if (B.p[q.id]) q.party = B.p[q.id];
  for (const row of G.seed.senate || []) if (B.sen[row[2]]) row[1] = B.sen[row[2]];
}
// the House constructor calls this on its fresh seats
export function fixSeats(s, seats) {
  const B = s.parties; if (!B) return;
  for (const [i, pt] of Object.entries(B.g || {})) if (seats[i] && seats[i].id == null) seats[i].party = pt;
  for (const st of seats) if (st.id != null && B.p?.[st.id]) st.party = B.p[st.id];
}
function record(G, name, state, from, to, how, id) {
  const C = G.career, s = C.s;
  (s.crossings ||= []).unshift({ d: s.day, n: name, id, from, to, how });
  const t = `${name}${state ? ' of ' + state : ''} crosses the floor from the ${pname(G, from)} to the ${pname(G, to)}${how === 'you' ? ', after a word from ' + (G.seed.you?.name || 'the government') : ''}.`;
  C.wire?.(t, 'The Republic Record'); C.log(t, 'house');
  if (how === 'you') for (const q of G.seed.people || []) if (q.kind === 'member' && q.party === from && q.id !== id) C.bumpRel?.(q.id, -2);
  try { C.house?.leans?.(); } catch (e) { }
  bus.emit('whip');
}
// a named person changes sides: their record, their seat, the Senate roll
export function cross(G, id, to, how) {
  const C = G.career, p = C.person(id); if (!p || p.party === to) return false;
  const from = p.party; p.party = to; book(C.s).p[id] = to;
  const H = C.house, i = H?.seatOf?.(id) ?? -1; if (i >= 0) H.seats[i].party = to;
  for (const row of G.seed.senate || []) if (row[2] === p.name) { row[1] = to; book(C.s).sen[p.name] = to; }
  record(G, p.name, p.state, from, to, how, id); return true;
}
// a seat with no one you have met in it
export function crossSeat(G, i, to, how) {
  const H = G.career.house, st = H?.seats?.[i]; if (!st || st.party === to) return false;
  const from = st.party; st.party = to; book(G.career.s).g[i] = to;
  record(G, st.name, st.state, from, to, how, null); return true;
}
// a senator
export function crossSenator(G, name, to, how) {
  const row = (G.seed.senate || []).find((x) => x[2] === name); if (!row || row[1] === to) return false;
  const from = row[1]; row[1] = to; book(G.career.s).sen[name] = to; record(G, 'Senator ' + name, row[0], from, to, how, null); return true;
}
// the odds for someone you have not met: their party's distance and their own nature, which you learn by asking
export function seatOdds(G, i) {
  const H = G.career.house, st = H.seats[i], yp = G.seed.you?.party; if (!st || st.party === yp) return null;
  const r = rng('seat-nature:' + st.name), loyalty = 30 + r() * 60, near = NEAR[st.party]?.[yp] ?? 0.3, seats = seatsOf(G);
  const o = clamp(0.02 + near * 0.25 + (55 - loyalty) / 220 + ((seats[yp] || 0) > (seats[st.party] || 0) ? 0.03 : -0.02), 0.02, 0.5);
  return { o, why: [near > 0.45 ? 'their party is not far from yours' : near < 0.2 ? 'their party sits across the room from yours' : null, loyalty > 70 ? 'they are known to be loyal to their own' : loyalty < 40 ? 'their loyalty is said to be thin' : null].filter(Boolean) };
}
// a word with a member you have not met: one try in ten days each, by the political director's arrangement
export function courtSeat(G, i) {
  const C = G.career, s = C.s, H = C.house, st = H.seats[i], k = 'courtseat:' + st.name, yp = G.seed.you?.party;
  if ((s.asked[k] ?? -99) > s.day - 10) return `${st.name} has heard your case already. Ask again in a week or so.`;
  s.asked[k] = s.day; const x = seatOdds(G, i); if (!x) return `${st.name} sits with you already.`;
  if (rng('courtseat:' + st.name + s.day)() < x.o) { crossSeat(G, i, yp, 'you'); return `${st.name} of ${st.state} comes over to the ${pname(G, yp)}. They will tell their people tonight.`; }
  return `${st.name} of ${st.state} hears you out and stays where they are${x.why[0] ? ': ' + x.why[0] : ''}.`;
}
export function courtSenator(G, name) {
  const C = G.career, s = C.s, k = 'courtsen:' + name, yp = G.seed.you?.party, row = (G.seed.senate || []).find((x) => x[2] === name); if (!row) return '';
  if ((s.asked[k] ?? -99) > s.day - 10) return `Senator ${name} has heard your case already.`;
  s.asked[k] = s.day; const r = rng('sen-nature:' + name), loyalty = 35 + r() * 55, near = NEAR[row[1]]?.[yp] ?? 0.3;
  const o = clamp(0.015 + near * 0.2 + (55 - loyalty) / 260, 0.01, 0.4);
  if (rng('courtsen:' + name + s.day)() < o) { crossSenator(G, name, yp, 'you'); return `Senator ${name} of ${row[0]} will sit with the ${pname(G, yp)}.`; }
  return `Senator ${name} of ${row[0]} thanks you for the conversation and stays with the ${pname(G, row[1])}.`;
}

// you ask, face to face
export function court(G, n) {
  const C = G.career, s = C.s, id = n.id ?? n.p?.id, k = 'court:' + id, yp = G.seed.you?.party;
  if ((s.asked[k] ?? -99) > s.day - 10) return `You asked me ${s.day - s.asked[k] === 0 ? 'today' : 'not ten days ago'}. The answer has not changed.`;
  s.asked[k] = s.day;
  const x = courtOdds(G, id); if (!x) return 'I am on your side already.';
  const roll = rng('court:' + id + ':' + s.day)();
  if (roll < x.o) { cross(G, id, yp, 'you'); C.bumpRel(id, 6); return `I have been thinking about it longer than you know. All right. I will sit with the ${pname(G, yp)}, and I will tell my people tonight before they read it.`; }
  C.bumpRel(id, roll > 0.85 ? -4 : -1);
  return roll > 0.85 ? `You ask a member of the ${pname(G, C.person(id)?.party)} to turn their coat in a hallway? I will forget you asked. Once.` : `Not now. ${x.why[0] ? 'You are right that ' + x.why[0] + ', but ' : ''}I was sent here as what I am, and the people at home would want to be asked first.`;
}

// once a week the House drifts by itself: a member whose party no longer fits them goes, and now and then a seat
export function startParties(G) {
  applyParties(G); try { fixSeats(G.career.s, G.career.house.seats); G.career.house.leans(); } catch (e) { }
  bus.on('newday', () => { try {
    const C = G.career, s = C.s; if (s.day % 7) return;
    const r = rng('drift:' + s.day);
    for (const p of G.seed.people || []) {
      if (p.kind !== 'member' || p.id == null) continue;
      const tr = p.traits || {}, loose = (60 - (tr.loyalty ?? 55)) / 100; if (loose <= 0 || r() > loose * 0.05) continue;
      const near = Object.entries(NEAR[p.party] || {}).sort((a, b) => b[1] - a[1])[0]; if (near && near[1] > 0.4) { cross(G, p.id, near[0], 'own'); break; }
    }
    // an unnamed seat crosses once in a while, toward whichever side is gaining
    if (r() < 0.25) { const H = C.house, seats = seatsOf(G), up = Object.entries(seats).sort((a, b) => b[1] - a[1])[0]?.[0];
      const i = H.seats.findIndex((st, j) => st.id == null && st.party !== up && (NEAR[st.party]?.[up] ?? 0) > 0.4 && rng('ds' + s.day + j)() < 0.1);
      if (i >= 0) crossSeat(G, i, up, 'own');
    }
  } catch (e) { console.warn('parties', e); } });
}

// ---------------------------------------------------------------- the Vice
export function viceCandidates(G) {
  const C = G.career, yp = G.seed.you?.party, sen = new Set((G.seed.senate || []).map((x) => x[2]));
  return (G.seed.people || []).filter((p) => (p.kind === 'member' || sen.has(p.name)) && p.party === yp && p.name !== G.seed.you?.name)
    .map((p) => ({ p, rel: C.rel(p.id)[0], sen: sen.has(p.name) })).sort((a, b) => b.rel - a.rel).slice(0, 6);
}
export function confirmOdds(G, p) {
  const S = G.seed.senate || [], yp = G.seed.you?.party, ours = S.filter((x) => x[1] === yp).length / Math.max(1, S.length), C = G.career;
  return clamp(0.25 + ours * 0.7 + C.rel(p.id)[0] / 400 + (C.s.approval - 50) / 250, 0.05, 0.97);
}
export function nameVice(G, p) {
  const C = G.career, s = C.s, cong = s.election?.congress ?? 0;
  if (s.office !== 'sov') return 'Only the head of government names a Vice.';
  if (s.viceNamed === cong) return 'You have named a Vice already in this Congress. The Senate will not take a second this session.';
  s.viceNamed = cong;
  const odds = confirmOdds(G, p), yes = rng('vice:' + p.name + s.day)() < odds, S = G.seed.senate || [], n = S.length, aye = Math.round(n * clamp(odds + (yes ? 0.08 : -0.08), 0.1, 0.95));
  const title = `Vice ${G.headTitle || 'President'}`;
  if (!yes) { C.wire?.(`The Senate refuses ${p.name} as ${title}, ${aye} to ${n - aye}.`, 'The Republic Record'); C.nudge('approval', -0.6, 0, 100); return `The Senate refused ${p.name}, ${aye} to ${n - aye}. ${holderOf(G, 'vp')?.n || 'The old Vice'} stays.`; }
  const R = reg(G).vp || (reg(G).vp = { title: 'vp', holders: [] }), h = holderOf(G, 'vp'); if (h) { h.t = s.day; h.h = 'was replaced by the head of government'; }
  R.holders.push({ n: p.name, i: p.id, f: s.day + 1 });
  C.bumpRel(p.id, 12); C.wire?.(`The Senate confirms ${p.name} as ${title}, ${aye} to ${n - aye}.`, 'The Republic Record'); C.log(`You named ${p.name} your ${title}; the Senate confirmed, ${aye} to ${n - aye}.`, 'house');
  return `Confirmed, ${aye} to ${n - aye}. ${p.name} is your ${title}${h ? `; ${h.n} steps down` : ''}.`;
}
// the phone page: who you could name, and the odds in the Senate
export async function viceView(G, b, redraw) {
  const { el } = await import('../util.js'), C = G.career, s = C.s, h = holderOf(G, 'vp'), title = `Vice ${G.headTitle || 'President'}`, P = G.seed.parties || {};
  b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, title), el('div', { style: { fontWeight: 600 } }, h?.n || 'Vacant'), el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, h?.f ? `Since day ${h.f}.` : '')));
  if (s.office !== 'sov') { b.append(el('p', { class: 'note' }, `The head of government names the ${title}, and the Senate confirms.`)); }
  else if (s.viceNamed === (s.election?.congress ?? 0)) b.append(el('p', { class: 'note' }, 'You have named one this Congress already.'));
  else {
    b.append(el('p', { style: { fontSize: '12.5px', opacity: 0.8, margin: '8px 0' } }, `Name your own ${title}. They come from your party; the Senate votes on them the same day. If it refuses, the present one stays, and you cannot ask again this Congress.`));
    for (const x of viceCandidates(G)) { const o = confirmOdds(G, x.p);
      b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, x.p.name, el('span', { style: { marginLeft: '6px', fontSize: '10px', padding: '0 4px', borderRadius: '3px', background: P[x.p.party]?.color || '#666', color: '#fff' } }, x.p.party)),
        el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, `${x.sen ? 'Senator' : 'Member'} for ${x.p.state || '?'} \u00b7 ${x.rel > 30 ? 'close to you' : x.rel < 0 ? 'cool toward you' : 'on good terms'} \u00b7 about ${Math.round(o * 100)} in a hundred the Senate confirms`),
        el('button', { class: 'btn small primary', style: { marginTop: '4px' }, onclick: () => { G.ui.toast(nameVice(G, x.p)); redraw(); } }, `Name them ${title}`)));
    }
  }
  // members across the aisle you might bring over: the nearest-leaning first, your own state's delegation before all
  const yp = G.seed.you?.party, H = C.house, ys = G.seed.you?.state;
  if (yp && H?.seats) {
    const cand = H.seats.map((st, i) => ({ st, i, x: st.party !== yp ? seatOdds(G, i) : null })).filter((c) => c.x && (s.asked['courtseat:' + c.st.name] ?? -99) <= s.day - 10)
      .sort((a, c) => (c.st.state === ys) - (a.st.state === ys) || c.x.o - a.x.o).slice(0, 5);
    if (cand.length) { b.append(el('div', { class: 'm', style: { margin: '14px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Across the aisle'));
      b.append(el('p', { style: { fontSize: '12.5px', opacity: 0.8, margin: '0 0 6px' } }, `Members of other parties your political director thinks might listen. A word costs nothing but their side's goodwill; each can be asked once in ten days. Members you know in person you can ask face to face.`));
      for (const c of cand) b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, c.st.name, el('span', { style: { marginLeft: '6px', fontSize: '10px', padding: '0 4px', borderRadius: '3px', background: P[c.st.party]?.color || '#666', color: '#fff' } }, c.st.party)),
        el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, `${c.st.state} · about ${Math.round(c.x.o * 100)} in a hundred${c.x.why.length ? ' · ' + c.x.why.join('; ') : ''}`),
        el('button', { class: 'btn small', style: { marginTop: '4px' }, onclick: () => { G.ui.toast(courtSeat(G, c.i)); redraw(); } }, 'Have a word'))); }
    const sens = (G.seed.senate || []).filter((x) => x[1] !== yp && (s.asked['courtsen:' + x[2]] ?? -99) <= s.day - 10).sort((a, c) => (c[0] === ys) - (a[0] === ys) || (NEAR[c[1]]?.[yp] ?? 0) - (NEAR[a[1]]?.[yp] ?? 0)).slice(0, 3);
    for (const x of sens) b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, 'Senator ' + x[2], el('span', { style: { marginLeft: '6px', fontSize: '10px', padding: '0 4px', borderRadius: '3px', background: P[x[1]]?.color || '#666', color: '#fff' } }, x[1])),
      el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, x[0]), el('button', { class: 'btn small', style: { marginTop: '4px' }, onclick: () => { G.ui.toast(courtSenator(G, x[2])); redraw(); } }, 'Have a word')));
  }
  const X = (s.crossings || []).slice(0, 8);
  if (X.length) { b.append(el('div', { class: 'm', style: { margin: '14px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Who has crossed the floor'));
    for (const x of X) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${x.d}`), `${x.n}: ${pname(G, x.from)} \u2192 ${pname(G, x.to)}${x.how === 'you' ? ' (your doing)' : ''}`)); }
  const seats = seatsOf(G); b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, 'The House by party'), Object.entries(seats).sort((a, b2) => b2[1] - a[1]).map(([k, v]) => `${pname(G, k)} ${v}`).join(' \u00b7 ')));
}
