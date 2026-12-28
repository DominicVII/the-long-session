// Alma mater: the school you came up through. You name it once, when you are sworn in, the way you name your faith; a
// career begun before the Directory of the Congress asked names it once from the record. Then it is printed, and it is
// yours: there is no changing it afterwards.
// Everyone else came up through somewhere too. Their school follows from their own story: a bio that names one says so,
// a trade points to one (officers to the College or the Academy, physicians to Grantham, a farmer to the Common School),
// and envoys were schooled abroad. It is the same for everyone, worked out from who they are, never from who you are.
// It buys nothing: no vote, no favour, no edge in a race. What it gives is the world's memory of it. Your record
// carries it; the people who were there know you were, and say so once; the College welcomes its own back; and two
// people from the same school start out a little closer.
import { el, rng, hashStr } from '../util.js';

export const SCHOOLS = [
  { k: 'college', t: 'the Military College', where: 'on the River Road', label: 'The Military College', note: 'Three years of maps, navigation, field first aid, supply and orders, with drill on the square; a commission at the end of it, and the Pong Classic against the Naval Academy every year.' },
  { k: 'naval', t: 'the Naval Academy', where: 'at the river mouth', label: 'The Naval Academy', note: 'Seamanship, navigation and gunnery, a summer cruise every year, and dress whites for the Classic against the College.' },
  { k: 'grantham', t: 'the University at Grantham', where: 'in the university towns of Grantham', label: 'The University at Grantham', note: 'Letters, law, medicine and the natural sciences, among the orchards.' },
  { k: 'provincial', t: 'a provincial college', where: 'in your home state', label: 'A provincial college', note: 'A college in your own state: law, letters, or a trade learned properly, close to home.' },
  { k: 'common', t: 'the Common School', where: 'in your home town', label: 'The Common School, then work', note: 'No college. The Common School, then a job at sixteen; the rest you learned by doing it.' },
];
const ABROAD = { k: 'abroad', t: 'schools abroad', label: 'Abroad', note: '' };
// the lapel pin each school gives, in regalia.js's numbers: 1 the Military College, 2 the Naval Academy, 3 a university or college
export const PIN_OF = { college: 1, naval: 2, grantham: 3, provincial: 3 };
export const school = (k) => SCHOOLS.find((x) => x.k === k) || (k === 'abroad' ? ABROAD : null);
// the schools a person can name: every one the Republic has (more join as they are founded)
export const choices = () => SCHOOLS.slice();
// how a school reads in a sentence; a school at home names the state it was in
export function at(a, opt = {}) {
  if (!a) return '';
  const S = school(a.k); if (!S) return '';
  if (a.k === 'provincial') return `at a provincial college in ${a.state || 'their home state'}`;
  if (a.k === 'common') return `at the Common School${a.state ? ' in ' + a.state : ''}${opt.short ? '' : ', and then at work'}`;
  if (a.k === 'abroad') return 'abroad';
  return `at ${S.t}`;
}
export const labelFor = (S, state) => (S.k === 'provincial' && state ? `A provincial college in ${state}` : S.k === 'common' && state ? `The Common School in ${state}, then work` : S.label);

// ------------------------------------------------------------------ yours
export function mine(G) {
  const a = G.seed?.you?.alma; if (!a) return null;
  const k = typeof a === 'string' ? a : a.k; if (!school(k)) return null;
  return { k, state: (typeof a === 'object' && a.state) || G.seed.you.state || null };
}
// name it, once; after that the Directory is printed and it stays
export function choose(G, k) {
  const you = G.seed?.you; if (!you || mine(G) || !SCHOOLS.some((x) => x.k === k)) return false;
  you.alma = { k, state: you.state || null, d: G.career?.s?.day ?? 1 };
  try { G.career?.save?.(); } catch (e) { }
  return true;
}

// ------------------------------------------------------------------ everyone else's
// officers to the College or the Academy, the learned professions to Grantham or a college at home, the trades to the
// Common School; a bio that names a school is believed first
const BIO = [
  [/Military College|\bcadets?\b/i, 'college'], [/Naval Academy|midshipm/i, 'naval'], [/University at Grantham|\buniversity\b/i, 'grantham'],
  [/provincial college|read law|normal school|state college/i, 'provincial'],
  [/finish(?:ed)? school|left school|no schooling|self-taught|never went to college|out of school at/i, 'common'],
];
const TRADES = [
  [/\b(naval|navy|admiral|commodore|midship|fleet|sailor|mariner)/i, { naval: 7, common: 2, college: 1 }],
  [/\b(general|colonel|major|veteran|soldier|army|frontier|officer|militia|commandant|cadet|sergeant|captain)/i, { college: 6, common: 3, naval: 1 }],
  [/\b(physician|surgeon|doctor|economist|professor|scientist|engineer|chemist|astronomer|apothecary)/i, { grantham: 6, provincial: 3, common: 1 }],
  [/\b(lawyer|prosecutor|judge|justice|counsel|attorney|banker|underwriter|magistrate)/i, { provincial: 5, grantham: 4, common: 1 }],
  [/\b(schoolteacher|teacher|pastor|minister|priest|newspaperman|editor|journalist|writer|reporter|correspondent|clergy)/i, { grantham: 4, provincial: 4, common: 2 }],
  [/\b(farmer|organi[sz]er|union|sheriff|small-business|shop|miner|smith|labou?r|fisher|carter|mill|grocer|baker|barber|tailor|driver|porter|cook|waiter|guard|constable|clerk|developer|builder)/i, { common: 7, provincial: 2, grantham: 1 }],
];
const DEFAULT = { common: 4, provincial: 3, grantham: 2, college: 1, naval: 1 };
const pickW = (r, W) => { let t = 0; for (const v of Object.values(W)) t += v; let x = r() * t; for (const [k, v] of Object.entries(W)) { x -= v; if (x <= 0) return k; } return Object.keys(W)[0]; };
// a person, from whatever the game holds for them: a cast member, a seed person, or a seat in the House
function personOf(G, x) {
  if (!x) return null;
  const p = x.p || (x.id != null && !x.name ? null : x), seat = !x.p && x.id != null && G.career?.person ? G.career.person(x.id) : null, q = seat || p || {};
  const name = q.name || x.name; if (!name) return null;
  const text = [q.lines?.bio, q.bio, q.bg, q.role, q.post, x.title, x.job?.trade].filter(Boolean).join(' \u00b7 ');
  const foreign = !!(x.realm || q.realm || q.kind === 'envoy' || x.kind === 'envoy');
  return { name, state: q.state || x.state || x.former?.state || null, text, foreign, alma: q.alma || null, age: q.kin?.age ?? x.kin?.age ?? null, you: q.kind === 'you' || q === G.seed?.you };
}
export function almaOf(G, x) {
  const P = personOf(G, x); if (!P) return null;
  if (P.you) return mine(G);
  if (P.alma) return typeof P.alma === 'string' ? { k: P.alma, state: P.state } : P.alma;
  if (P.foreign) return { k: 'abroad', state: null };
  for (const [re, k] of BIO) if (re.test(P.text)) return { k, state: P.state };
  const r = rng('alma:' + hashStr(P.name));
  let W = DEFAULT; for (const [re, w] of TRADES) if (re.test(P.text)) { W = w; break; }
  if (P.state === 'Grantham' && W.grantham) W = { ...W, grantham: W.grantham * 2 };
  return { k: pickW(r, W), state: P.state };
}
// the same school: the national ones are shared by anyone who went; a school at home only by people from that state
export function same(a, b) {
  if (!a || !b || a.k !== b.k || a.k === 'abroad') return false;
  if (a.k === 'common' || a.k === 'provincial') return !!a.state && a.state === b.state;
  return true;
}
export const shared = (G, x, y) => { try { return same(almaOf(G, x), almaOf(G, y)); } catch (e) { return false; } };
// how far apart in years, when both ages are known
function apart(G, x) {
  const P = personOf(G, x), me = G.seed?.you?.kin?.age;
  if (!P || P.age == null || me == null || P.age > 120) return null;
  return P.age - me;
}
const whenLine = (d) => (d == null ? '' : Math.abs(d) <= 1 ? 'We were there the same years.' : d > 0 && d <= 5 ? 'I was a few years ahead of you.' : d < 0 && d >= -5 ? 'I came a few years after you.' : d > 0 ? 'Long before your time, mind.' : 'Long after your time, mind.');
const GREET = {
  college: ['You were at the College, I hear. So was I. {when} Do they still run the assault course before breakfast?', 'A College hand, they tell me. {when} I can still hear the bugle at five.', 'They tell me you were a cadet on the River Road. {when} Then you know what a wet greatcoat weighs.'],
  naval: ['You were at the Naval Academy, I hear. So was I. {when} Did they still send you up the rigging in the rain?', 'Another midshipman, once. {when} The river mouth in January: I can still feel it.', 'An Academy hand, they tell me. {when} Dress whites at the Classic, and the College across the field.'],
  grantham: ['Grantham, weren\u2019t you? So was I. {when} The orchards in May. I have never worked as hard or slept as little.', 'You were at Grantham, I hear. {when} The lecture halls, and the long walk home through the apple rows.'],
  provincial: ['You read at the college in {state} too, I am told. {when} The same benches, the same draughty hall.', 'The college in {state}: me too. {when} Somebody there is still owed a library book of mine.'],
  common: ['We both came up through the Common School in {state}, I hear. {when} The bell, the stove, and the long walk in winter.', 'No college for you either, I am told. {when} The Common School in {state}, and then work. It taught me more than I knew.'],
};
// what someone from your school says the first time they speak to you after they know it: once each, and only to you
export function greet(G, n) {
  const me = mine(G), p = n?.p || n; if (!me || !p?.name || n.realm) return null;
  const s = G.career.s, met = (s.almaMet ||= {});
  if (met[p.name]) return null;
  const a = almaOf(G, n); if (!same(a, me)) return null;
  met[p.name] = s.day;
  const r = rng('almagreet:' + p.name + ':' + me.k), L = GREET[me.k] || []; if (!L.length) return null;
  return L[Math.floor(r() * L.length)].replace('{when}', whenLine(apart(G, n))).replace(/\{state\}/g, me.state || 'your state').replace(/\s+/g, ' ').trim();
}
// for the model: where this person was schooled, where the Member was, and whether it was the same place
export function liveLines(G, n, youName) {
  const out = []; let a = null; try { a = almaOf(G, n); } catch (e) { a = null; }
  const me = mine(G), who = youName || G.seed?.you?.name || 'the Member';
  if (a) out.push(a.k === 'abroad' ? 'Your schooling: in your own country, abroad.' : `Your schooling: ${at(a).replace(/^at /, '')}.`);
  if (me) out.push(`${who} was schooled ${at(me)}.${same(a, me) ? ` So were you: it is a thing you share, though it decides nothing between you.${(() => { const d = apart(G, n); return d == null ? '' : Math.abs(d) <= 1 ? ' You were there the same years.' : ` You were there ${Math.abs(d)} years ${d > 0 ? 'before' : 'after'} ${who}.`; })()}` : ''}`);
  return out;
}
// the Members of the House who came up through the same school
export function alumni(G, a = mine(G), limit = 8) {
  const H = G.career?.house; if (!a || !H?.seats) return { list: [], n: 0 };
  const you = G.seed?.you?.name, out = [];
  for (const st of H.seats) { const nm = st.name || (st.id != null ? G.career.person?.(st.id)?.name : null); if (!nm || nm === you) continue;
    const b = almaOf(G, st.id != null ? (G.career.person?.(st.id) || st) : st); if (same(a, b)) out.push({ name: nm, state: st.state, party: st.party }); }
  return { list: out.slice(0, limit), n: out.length };
}

// ------------------------------------------------------------------ the page: on the phone and on the desk
export function almaView(G, b, redraw, opt = {}) {
  const me = mine(G), you = G.seed?.you || {};
  const H = opt.head || ((t) => el('h3', null, t));
  b.append(H('Alma mater'));
  if (me) {
    const S = school(me.k), A = alumni(G, me);
    b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `Schooled ${at(me)}`), S.note ? el('div', { style: { fontSize: '13px', opacity: 0.85, marginTop: '2px' } }, S.k === 'common' || S.k === 'provincial' ? S.note : `${S.t.replace(/^./, (c) => c.toUpperCase())}, ${S.where}. ${S.note}`) : null,
      el('div', { style: { fontSize: '12.5px', marginTop: '6px', opacity: 0.8 } }, A.n ? `Of the same school in the House: ${A.list.map((x) => `${x.name} (${x.party}, ${x.state})`).join(', ')}${A.n > A.list.length ? `, and ${A.n - A.list.length} more` : ''}.` : 'Nobody else in the House came up through it.'),
      el('div', { style: { fontSize: '12px', marginTop: '6px', opacity: 0.6 } }, 'Printed in the Directory of the Congress. It stays as it is.')));
    // a service school: its ribbons, as the cadets and midshipmen wear them, so the racks on the square can be read
    if (me.k === 'college' || me.k === 'naval') {
      const leg = el('div', { class: 'item' }); b.append(leg);
      import('./ribbons.js').then((RB) => {
        const svc = me.k === 'naval' ? 'navy' : 'army';
        leg.append(el('div', { class: 'h' }, me.k === 'naval' ? 'The Academy\u2019s ribbons' : 'The College\u2019s ribbons'),
          el('div', { style: { fontSize: '12.5px', opacity: 0.8, margin: '2px 0 4px' } }, me.k === 'naval' ? 'Worn over the left breast in rows of three, the most senior at the top. A midshipman earns them at sea and at the examinations; an officer\u2019s lace is on the cuff.' : 'Worn over the left breast in rows of three, the most senior at the top. A cadet has the College ribbon from the day they are sworn in, and one more for each course as they pass its examination; passes are read out on the Friday.'));
        for (const k of RB.legend(svc).filter((k) => RB.RIBBONS[k].svc === svc)) leg.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '3px 0' } }, RB.bar(k, 11), el('span', { style: { fontSize: '12.5px' } }, el('b', null, RB.RIBBONS[k].t), ' \u00b7 ', RB.RIBBONS[k].why)));
      }).catch(() => leg.remove());
    }
    return;
  }
  const box = el('div', { class: 'item' }, el('div', { class: 'h' }, 'Where were you schooled?'),
    el('div', { style: { fontSize: '13px', opacity: 0.85, margin: '2px 0 6px' } }, 'The Clerk is printing the Directory of the Congress, and your entry wants a school. Name it once: once the Directory is printed, it stays.'));
  for (const S of choices()) box.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '4px 0', borderTop: '1px solid rgba(255,255,255,.06)' } },
    el('button', { class: 'btn small', onclick: () => { if (choose(G, S.k)) { G.ui?.toast?.(`The Directory will print it: schooled ${at(mine(G))}.`, 4200); redraw?.(); } } }, labelFor(S, you.state)),
    el('span', { style: { fontSize: '12.5px', opacity: 0.75 } }, S.note)));
  b.append(box);
}
