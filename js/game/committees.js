import { weightOfName } from './benefactors.js';
// The standing committees of the House. Each has its own jurisdiction (the kinds of bill it hears), a chair and
// members drawn from the House, and its own days in the hearing room: one sitting in the morning, ten to noon, and
// one in the afternoon, two to four. A committee takes up the bill in its jurisdiction that is nearest the floor;
// with none waiting, it holds an oversight hearing on its own field.
import { rng, el, fmtTime } from '../util.js';

export const COMMITTEES = [
  { k: 'ways', t: 'Ways and Means', field: 'the revenue, the tariff, the banks and the currency', kinds: ['incomeTax', 'tariff', 'banking', 'treaty'] },
  { k: 'armed', t: 'Armed Services', field: 'the army, the frontier and the arsenals', kinds: ['army'] },
  { k: 'judic', t: 'the Judiciary', field: 'the courts, public order, the press and the franchise', kinds: ['courts', 'police', 'press', 'franchise'] },
  { k: 'health', t: 'Health and the Commonwealth', field: 'the public health, the schools, the aged and relief', kinds: ['health', 'schools', 'pensions', 'breadPrice'] },
  { k: 'works', t: 'Public Works and Rivers', field: 'the levees, the roads, the railways and the works', kinds: ['levee', 'works', 'rail'] },
  { k: 'land', t: 'Agriculture and Public Lands', field: 'the land, the forests, the mines and the fisheries', kinds: ['landGrant', 'timber', 'mines', 'fisheries'] },
  { k: 'foreign', t: 'Foreign Affairs', field: 'the realms, the envoys and the treaties', kinds: ['treaty'] },
];
// the week in the hearing room: [weekday 0 = Monday] → [morning, afternoon]
const WEEK = [['ways', 'works'], ['judic', 'health'], ['armed', 'land'], ['foreign', 'ways'], ['works', 'judic'], [null, null], [null, null]];   // the House does not sit at the weekend
const SLOTS = [[10, 12], [14, 16]];
export const byKey = (k) => COMMITTEES.find((c) => c.k === k);

// a bill's committee
export function committeeOf(b) {
  if (!b) return null;
  if (b.kind) { const c = COMMITTEES.find((x) => x.kinds.includes(b.kind)); if (c) return c; }
  const t = `${b.domain || ''} ${b.title || ''}`;
  const re = [[/tax|revenue|tariff|bank|currenc|customs|trade/i, 'ways'], [/army|defen|war|militia|fleet/i, 'armed'], [/court|judic|police|order|press|franchise|ballot/i, 'judic'], [/health|school|pension|aged|bread|relief|welfare/i, 'health'], [/levee|river|road|rail|works|bridge|canal/i, 'works'], [/land|forest|timber|mine|fish|farm|grain/i, 'land'], [/realm|treaty|foreign|envoy/i, 'foreign']];
  for (const [r, k] of re) if (r.test(t)) return byKey(k);
  return byKey('ways');
}

// who sits on each: the members of the record keep their own committee; every other seat is placed by its own lot
export function rosterOf(G, k) {
  const H = G.career.house, seed = G.seed, out = [];
  const keyOf = (c) => ({ health: 'health', armed: 'armed', judic: 'judic', ways: 'ways' }[c] || c);
  for (const p of seed.people || []) if (p.kind === 'member' && keyOf(p.cmte) === k) out.push({ name: p.name, party: p.party, state: p.state, id: p.id });
  (H?.seats || []).forEach((st, i) => { if (st.id == null && st.name && COMMITTEES[Math.floor(rng('cm:' + i)() * COMMITTEES.length)].k === k) out.push({ name: st.name, party: st.party, state: st.state, id: null }); });
  const you = seed.you?.name; if (you && mine(G).includes(k)) out.push({ name: you, party: seed.you.party, state: G.career.s.officeState || seed.you.state, you: true });
  // the chair is the senior member of the majority
  const maj = majority(G);
  // the chair is the senior member of the majority, unless a fellow majority member has earned plainly more public stature by giving to the treasury
  let chair = out.find((x) => x.party === maj && !x.you) || out[0];
  try { const w = (x) => weightOfName(G, x.name); const best = out.filter((x) => x.party === maj && !x.you).sort((a, b) => w(b) - w(a))[0];
    if (chair && best && best !== chair && w(best) >= w(chair) + 1) chair = best; } catch (e) { }
  return { chair, members: out.slice(0, 15) };
}
function majority(G) { const c = {}; for (const st of G.career.house?.seats || []) c[st.party] = (c[st.party] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; }
// your own committees, if you sit in the House: the record's, or two by lot
export function mine(G) {
  const s = G.career.s; if (s.office !== 'house') return [];
  if (!s.myCmtes) { const r = rng('mycm:' + (G.seed.you?.name || '')); const ks = COMMITTEES.map((c) => c.k); const a = ks.splice(Math.floor(r() * ks.length), 1)[0], b = ks[Math.floor(r() * ks.length)]; s.myCmtes = [a, b]; }
  return s.myCmtes;
}

// what each committee hears this week: the bill nearest the floor in its field, or its own oversight
function billFor(G, c) {
  const s = G.career.s, list = [s.bill, ...(s.hopper || [])].filter((b) => b && !(b.stage && b.stage !== 'committee' && b === s.bill));
  return list.find((b) => committeeOf(b)?.k === c.k) || null;
}
const wd = (day) => (day - 1) % 7;
export function sittingsOn(G, day) {
  return WEEK[wd(day)].map((k, i) => (k ? { c: byKey(k), from: SLOTS[i][0], to: SLOTS[i][1], day } : null)).filter(Boolean).map((x) => ({ ...x, bill: billFor(G, x.c) }));
}
// in session right now, if anyone is
export function now(G) {
  const m = ((G.clock.minute % 1440) + 1440) % 1440 / 60, s = G.career.s;
  return sittingsOn(G, s.day).find((x) => m >= x.from && m < x.to) || null;
}
export function subjectOf(x) { return x.bill ? `the ${x.bill.title}` : `an oversight hearing on ${x.c.field}`; }

// the phone page: every committee, its chair and members, and the week's sittings
export function committeesView(G, b) {
  const s = G.career.s, P = G.seed.parties || {}, my = mine(G), N = now(G);
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  b.append(el('p', { style: { fontSize: '12.5px', opacity: 0.8 } }, `The House has ${COMMITTEES.length} standing committees. They sit in the hearing room, through the north door off the statuary corridor: mornings ten to noon, afternoons two to four.${N ? ` In session now: ${N.c.t}, on ${subjectOf(N)}.` : ''}`));
  b.append(head('This week'));
  for (let i = 0; i < 7; i++) { const d = s.day - wd(s.day) + i, L = sittingsOn(G, d); if (!L.length) continue;
    b.append(el('div', { class: 'item', style: { opacity: d < s.day ? 0.55 : 1 } }, el('div', { class: 'm' }, `${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}${d === s.day ? ' (today)' : ''}`),
      ...L.map((x) => el('div', { style: { fontSize: '13px', fontWeight: my.includes(x.c.k) ? 600 : 400 } }, `${fmtTime(x.from * 60)}\u2013${fmtTime(x.to * 60)} \u00b7 ${x.c.t}: ${subjectOf(x)}${my.includes(x.c.k) ? ' \u00b7 your committee' : ''}`)))); }
  b.append(head('The committees'));
  for (const c of COMMITTEES) {
    const R = rosterOf(G, c.k), chip = (x) => el('span', { title: P[x.party]?.name || '', style: { display: 'inline-block', fontSize: '10px', padding: '0 4px', borderRadius: '3px', background: P[x.party]?.color || '#666', color: '#fff', marginRight: '4px' } }, x.party || '');
    b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, `The Committee on ${c.t}${my.includes(c.k) ? ' \u00b7 you sit on it' : ''}`), el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, `Its field: ${c.field}.`),
      R.chair ? el('div', { style: { fontSize: '13px', marginTop: '3px' } }, chip(R.chair), `Chair: ${R.chair.name}, of ${R.chair.state}`) : null,
      el('div', { style: { fontSize: '12px', opacity: 0.75, marginTop: '2px' } }, `Members: ${R.members.filter((x) => x !== R.chair).slice(0, 10).map((x) => `${x.name} (${x.party})`).join(', ')}${R.members.length > 11 ? ' and others' : ''}.`)));
  }
}
