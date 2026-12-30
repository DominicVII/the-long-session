// Alma mater: the schools you came up through and graduated from.
// Every academy, college, university, and school in the Republic can register as an alma mater —
// both when named in the Directory of the Congress and automatically whenever you enroll in or
// graduate from an academy, college, or university (including multi-degree careers).
import { el, rng, hashStr } from '../util.js';

export const SCHOOLS = [
  { k: 'college', t: 'the Military College', where: 'on the River Road', label: 'The Military College', note: 'Maps, navigation, field first aid, supply and orders, with drill on the square; a commission at the end of it, and the Pong Classic against the Naval Academy every year.' },
  { k: 'naval', t: 'the Naval Academy', where: 'at the river mouth', label: 'The Naval Academy', note: 'Seamanship, navigation and gunnery, a summer cruise every year, and dress whites for the Classic against the College.' },
  { k: 'airforce', t: 'the Air Force Academy', where: 'on the highlands airfield', label: 'The Air Force Academy', note: 'Aeronautics, air navigation, observation and flight command in the Republic’s youngest service arm.' },
  { k: 'catholic', t: 'St. Brigid Catholic College', where: 'in Esopus', label: 'St. Brigid Catholic College', note: 'Theology, moral philosophy, Church and Republic history, literature, and natural philosophy in the twelve-term Catholic Liberal Arts course.' },
  { k: 'university', t: 'the Capitol University', where: 'in the Capitol district', label: 'The Capitol University', note: 'Public administration, law, medicine, economics, engineering, computer science, journalism, and agriculture.' },
  { k: 'grantham', t: 'the University at Grantham', where: 'in the university towns of Grantham', label: 'The University at Grantham', note: 'Letters, law, medicine and the natural sciences, among the orchards.' },
  { k: 'provincial', t: 'a provincial college', where: 'in your home state', label: 'A provincial college', note: 'A college in your own state: law, letters, or a trade learned properly, close to home.' },
  { k: 'highschool', t: 'Esopus High School', where: 'in Esopus', label: 'Esopus High School', note: 'Four years of upper-school letters, history, mathematics and sciences leading to the High School Diploma.' },
  { k: 'common', t: 'the Common School', where: 'in your home town', label: 'The Common School, then work', note: 'The Common School, then a job at sixteen; the rest you learned by doing it.' },
];
const ABROAD = { k: 'abroad', t: 'schools abroad', label: 'Abroad', note: '' };

// Map any institution id / short code to canonical alma key
export const INST_TO_ALMA = Object.freeze({
  college: 'college', military_college: 'college', mc: 'college', army: 'college',
  naval: 'naval', naval_academy: 'naval', na: 'naval', navy: 'naval',
  airforce: 'airforce', air_force_academy: 'airforce', af: 'airforce', air: 'airforce',
  catholic: 'catholic', catholic_college: 'catholic', cath: 'catholic', st_brigid: 'catholic',
  university: 'university', capitol_university: 'university', uni: 'university',
  grantham: 'grantham',
  provincial: 'provincial',
  highschool: 'highschool', high_school: 'highschool', hs: 'highschool',
  common: 'common', common_school: 'common',
});

export function normalizeAlmaKey(k) {
  if (!k) return null;
  const key = String(k).trim().toLowerCase();
  const mapped = INST_TO_ALMA[key] || key;
  return SCHOOLS.some((x) => x.k === mapped) ? mapped : null;
}

// the lapel pin each school gives, in regalia.js's numbers: 1 Military College, 2 Naval Academy, 3 university/college
export const PIN_OF = { college: 1, naval: 2, airforce: 1, catholic: 3, university: 3, grantham: 3, provincial: 3 };
export const school = (k) => SCHOOLS.find((x) => x.k === k) || (k === 'abroad' ? ABROAD : null);
export const choices = () => SCHOOLS.slice();

export function at(a, opt = {}) {
  if (!a) return '';
  const S = school(a.k); if (!S) return '';
  if (a.k === 'provincial') return `at a provincial college in ${a.state || 'their home state'}`;
  if (a.k === 'common') return `at the Common School${a.state ? ' in ' + a.state : ''}${opt.short ? '' : ', and then at work'}`;
  if (a.k === 'abroad') return 'abroad';
  return `at ${S.t}`;
}
export const labelFor = (S, state) => (S.k === 'provincial' && state ? `A provincial college in ${state}` : S.k === 'common' && state ? `The Common School in ${state}, then work` : S.label);

// ------------------------------------------------------------------ yours (primary + multi-school auto-sync)
function ensureAlmaList(G) {
  const s = (G.career ||= {}).s ||= {};
  if (!Array.isArray(s.almaMaters)) s.almaMaters = [];
  return s.almaMaters;
}

function upsertEntry(list, entry) {
  const idx = list.findIndex((x) => x.k === entry.k);
  if (idx < 0) { list.push(entry); return true; }
  const cur = list[idx];
  let changed = false;
  if (entry.status === 'graduated' && cur.status !== 'graduated') { cur.status = 'graduated'; changed = true; }
  if (entry.degree && !cur.degree) { cur.degree = entry.degree; changed = true; }
  if (entry.major && !cur.major) { cur.major = entry.major; changed = true; }
  if (entry.day && (!cur.day || entry.status === 'graduated')) { cur.day = entry.day; changed = true; }
  return changed;
}

export function registerAlma(G, instOrKey, meta = {}) {
  if (!G) return null;
  const k = normalizeAlmaKey(instOrKey);
  if (!k) return null;
  const you = G.seed?.you;
  const day = meta.day ?? G.career?.s?.day ?? 1;
  const status = meta.status === 'enrolled' ? 'enrolled' : 'graduated';
  const entry = {
    k,
    state: meta.state || you?.state || null,
    status,
    degree: meta.degree || null,
    major: meta.major || null,
    day,
  };
  const list = ensureAlmaList(G);
  const changed = upsertEntry(list, entry);
  if (you) {
    if (!you.alma) you.alma = { k, state: entry.state, d: day };
    you.almaList = list.map((x) => ({ ...x }));
  }
  if (changed && !meta.silent) {
    const S = school(k);
    G.career?.log?.(
      status === 'graduated'
        ? `${S.label} is registered as your alma mater${entry.degree ? ` (${entry.degree})` : ''}.`
        : `Enrolled at ${S.label}; added to your academic record.`,
      'town',
    );
  }
  return list.find((x) => x.k === k) || entry;
}

export function syncAlmaFromRecords(G) {
  if (!G?.career?.s) return [];
  const s = G.career.s;
  const list = ensureAlmaList(G);
  const you = G.seed?.you;

  // 1. Seed primary alma
  if (you?.alma) {
    const k = normalizeAlmaKey(typeof you.alma === 'string' ? you.alma : you.alma.k);
    if (k) upsertEntry(list, { k, state: (typeof you.alma === 'object' && you.alma.state) || you.state || null, status: 'graduated', degree: null, major: null, day: you.alma.d || 1 });
  }
  // 2. academyLife.you (Military College / Naval Academy)
  const ay = s.academyLife?.you;
  if (Array.isArray(ay)) {
    const k = ay[0] === 1 ? 'naval' : 'college';
    const grad = ay[6] === 1;
    upsertEntry(list, { k, state: you?.state || null, status: grad ? 'graduated' : 'enrolled', degree: grad ? 'BS' : null, major: null, day: ay[14] || ay[5] || s.day || 1 });
  }
  // 3. realSchools player records (Capitol University, St. Brigid Catholic College, Air Force Academy, High School, etc.)
  const rs = s.realSchools?.st;
  if (rs && typeof rs === 'object') {
    for (const [id, r] of Object.entries(rs)) {
      if (!Array.isArray(r)) continue;
      const isYou = id === 'you' || (r[6] & 16) !== 0 || (you?.name && r[1] === you.name);
      if (!isYou) continue;
      const k = normalizeAlmaKey(r[2]);
      if (!k) continue;
      const grad = (r[6] & 1) !== 0;
      upsertEntry(list, { k, state: you?.state || null, status: grad ? 'graduated' : 'enrolled', degree: null, major: r[3] || null, day: s.day || 1 });
    }
  }
  // 4. Promote first registered school to seed.you.alma if none chosen yet
  if (you && !you.alma && list.length) {
    you.alma = { k: list[0].k, state: list[0].state || you.state || null, d: list[0].day || s.day || 1 };
  }
  if (you && list.length) you.almaList = list.map((x) => ({ ...x }));
  return list;
}

export function allMine(G) {
  if (!G) return [];
  return syncAlmaFromRecords(G).map((x) => ({ ...x }));
}

export function mine(G) {
  const list = allMine(G);
  const a = G?.seed?.you?.alma;
  if (a) {
    const k = normalizeAlmaKey(typeof a === 'string' ? a : a.k);
    if (k) return { k, state: (typeof a === 'object' && a.state) || G.seed.you.state || null };
  }
  if (list.length) return { k: list[0].k, state: list[0].state || G?.seed?.you?.state || null };
  return null;
}

// name it, once as your primary Directory entry (additional schools still register automatically on graduation/enrollment)
export function choose(G, k) {
  const you = G.seed?.you;
  const nk = normalizeAlmaKey(k);
  if (!you || !nk) return false;
  if (you.alma) return false;
  you.alma = { k: nk, state: you.state || null, d: G.career?.s?.day ?? 1 };
  registerAlma(G, nk, { status: 'graduated', day: G.career?.s?.day ?? 1, silent: true });
  try { G.career?.save?.(); } catch (e) { }
  return true;
}

// ------------------------------------------------------------------ everyone else's
const BIO = [
  [/Military College|\bcadets?\b/i, 'college'],
  [/Naval Academy|midshipm/i, 'naval'],
  [/Air Force Academy|Air Service Academy|aviator/i, 'airforce'],
  [/St\.?\s*Brigid|Catholic College/i, 'catholic'],
  [/Capitol University/i, 'university'],
  [/University at Grantham|\buniversity\b/i, 'grantham'],
  [/provincial college|read law|normal school|state college/i, 'provincial'],
  [/High School/i, 'highschool'],
  [/finish(?:ed)? school|left school|no schooling|self-taught|never went to college|out of school at/i, 'common'],
];
const TRADES = [
  [/\b(naval|navy|admiral|commodore|midship|fleet|sailor|mariner)/i, { naval: 7, common: 2, college: 1 }],
  [/\b(air force|air service|pilot|aviator|flight|squadron)/i, { airforce: 7, college: 2, common: 1 }],
  [/\b(general|colonel|major|veteran|soldier|army|frontier|officer|militia|commandant|cadet|sergeant|captain)/i, { college: 6, common: 3, naval: 1 }],
  [/\b(physician|surgeon|doctor|economist|professor|scientist|engineer|chemist|astronomer|apothecary)/i, { grantham: 5, university: 3, provincial: 2 }],
  [/\b(lawyer|prosecutor|judge|justice|counsel|attorney|banker|underwriter|magistrate)/i, { university: 4, provincial: 4, grantham: 2 }],
  [/\b(priest|clergy|theolog|seminary|parish|catholic)/i, { catholic: 6, grantham: 2, provincial: 2 }],
  [/\b(schoolteacher|teacher|pastor|minister|newspaperman|editor|journalist|writer|reporter|correspondent)/i, { grantham: 3, university: 3, catholic: 2, provincial: 2 }],
  [/\b(farmer|organi[sz]er|union|sheriff|small-business|shop|miner|smith|labou?r|fisher|carter|mill|grocer|baker|barber|tailor|driver|porter|cook|waiter|guard|constable|clerk|developer|builder)/i, { common: 6, highschool: 2, provincial: 2 }],
];
const DEFAULT = { common: 4, provincial: 3, grantham: 2, university: 1, college: 1, naval: 1 };
const pickW = (r, W) => { let t = 0; for (const v of Object.values(W)) t += v; let x = r() * t; for (const [k, v] of Object.entries(W)) { x -= v; if (x <= 0) return k; } return Object.keys(W)[0]; };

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
  if (P.alma) return typeof P.alma === 'string' ? { k: normalizeAlmaKey(P.alma) || P.alma, state: P.state } : P.alma;
  if (P.foreign) return { k: 'abroad', state: null };
  for (const [re, k] of BIO) if (re.test(P.text)) return { k, state: P.state };
  const r = rng('alma:' + hashStr(P.name));
  let W = DEFAULT; for (const [re, w] of TRADES) if (re.test(P.text)) { W = w; break; }
  if (P.state === 'Grantham' && W.grantham) W = { ...W, grantham: W.grantham * 2 };
  return { k: pickW(r, W), state: P.state };
}

export function same(a, b) {
  if (!a || !b || a.k !== b.k || a.k === 'abroad') return false;
  if (a.k === 'common' || a.k === 'provincial') return !!a.state && a.state === b.state;
  return true;
}
export const shared = (G, x, y) => { try { return same(almaOf(G, x), almaOf(G, y)); } catch (e) { return false; } };

function apart(G, x) {
  const P = personOf(G, x), me = G.seed?.you?.kin?.age;
  if (!P || P.age == null || me == null || P.age > 120) return null;
  return P.age - me;
}
const whenLine = (d) => (d == null ? '' : Math.abs(d) <= 1 ? 'We were there the same years.' : d > 0 && d <= 5 ? 'I was a few years ahead of you.' : d < 0 && d >= -5 ? 'I came a few years after you.' : d > 0 ? 'Long before your time, mind.' : 'Long after your time, mind.');
const GREET = {
  college: ['You were at the College, I hear. So was I. {when} Do they still run the assault course before breakfast?', 'A College hand, they tell me. {when} I can still hear the bugle at five.', 'They tell me you were a cadet on the River Road. {when} Then you know what a wet greatcoat weighs.'],
  naval: ['You were at the Naval Academy, I hear. So was I. {when} Did they still send you up the rigging in the rain?', 'Another midshipman, once. {when} The river mouth in January: I can still feel it.', 'An Academy hand, they tell me. {when} Dress whites at the Classic, and the College across the field.'],
  airforce: ['Air Force Academy, I hear. So was I. {when} Nothing like the wind over the highlands strip.', 'Another highlands cadet, they tell me. {when} Keep your wings level.'],
  catholic: ['St. Brigid’s, I hear. So was I. {when} Moral philosophy at eight in the morning stays with a person.', 'A St. Brigid graduate, they tell me. {when} The bells over Esopus still sound the same.'],
  university: ['Capitol University, weren’t you? So was I. {when} Half the Republic’s clerks and lawyers walked those steps.', 'I hear you read at Capitol University. {when} Good library, long evenings.'],
  grantham: ['Grantham, weren\u2019t you? So was I. {when} The orchards in May. I have never worked as hard or slept as little.', 'You were at Grantham, I hear. {when} The lecture halls, and the long walk home through the apple rows.'],
  provincial: ['You read at the college in {state} too, I am told. {when} The same benches, the same draughty hall.', 'The college in {state}: me too. {when} Somebody there is still owed a library book of mine.'],
  highschool: ['Esopus High School, I hear. Me too. {when} Same halls, same bell.'],
  common: ['We both came up through the Common School in {state}, I hear. {when} The bell, the stove, and the long walk in winter.', 'No college for you either, I am told. {when} The Common School in {state}, and then work. It taught me more than I knew.'],
};

export function greet(G, n) {
  const mineList = allMine(G), p = n?.p || n;
  if (!mineList.length || !p?.name || n.realm) return null;
  const s = G.career.s, met = (s.almaMet ||= {});
  if (met[p.name]) return null;
  const a = almaOf(G, n);
  const match = mineList.find((m) => same(a, m));
  if (!match) return null;
  met[p.name] = s.day;
  const r = rng('almagreet:' + p.name + ':' + match.k), L = GREET[match.k] || []; if (!L.length) return null;
  return L[Math.floor(r() * L.length)].replace('{when}', whenLine(apart(G, n))).replace(/\{state\}/g, match.state || 'your state').replace(/\s+/g, ' ').trim();
}

export function liveLines(G, n, youName) {
  const out = []; let a = null; try { a = almaOf(G, n); } catch (e) { a = null; }
  const mineList = allMine(G), who = youName || G.seed?.you?.name || 'the Member';
  if (a) out.push(a.k === 'abroad' ? 'Your schooling: in your own country, abroad.' : `Your schooling: ${at(a).replace(/^at /, '')}.`);
  if (mineList.length) {
    const match = mineList.find((m) => same(a, m));
    const schoolsText = mineList.map((m) => at(m)).join(', ');
    out.push(`${who} was schooled ${schoolsText}.${match ? ` You share ${school(match.k)?.label || match.k}: it is a thing you share, though it decides nothing between you.` : ''}`);
  }
  return out;
}

export function alumni(G, a = mine(G), limit = 8) {
  const H = G.career?.house; if (!a || !H?.seats) return { list: [], n: 0 };
  const you = G.seed?.you?.name, out = [];
  for (const st of H.seats) { const nm = st.name || (st.id != null ? G.career.person?.(st.id)?.name : null); if (!nm || nm === you) continue;
    const b = almaOf(G, st.id != null ? (G.career.person?.(st.id) || st) : st); if (same(a, b)) out.push({ name: nm, state: st.state, party: st.party }); }
  return { list: out.slice(0, limit), n: out.length };
}

// ------------------------------------------------------------------ the page: on the phone and on the desk
export function almaView(G, b, redraw, opt = {}) {
  const list = allMine(G), you = G.seed?.you || {};
  const H = opt.head || ((t) => el('h3', null, t));
  b.append(H('Alma mater'));
  if (list.length) {
    for (const entry of list) {
      const S = school(entry.k), A = alumni(G, entry);
      if (!S) continue;
      const badge = entry.status === 'enrolled' ? 'Currently enrolled' : (entry.degree ? `Graduated · ${entry.degree}` : 'Registered alma mater');
      b.append(el('div', { class: 'item' },
        el('div', { class: 'h' }, `${S.label} · ${badge}`),
        S.note ? el('div', { style: { fontSize: '13px', opacity: 0.85, marginTop: '2px' } }, S.k === 'common' || S.k === 'provincial' ? S.note : `${S.t.replace(/^./, (c) => c.toUpperCase())}, ${S.where}. ${S.note}`) : null,
        entry.major ? el('div', { style: { fontSize: '12.5px', marginTop: '4px', opacity: 0.8 } }, `Course / Major: ${entry.major}`) : null,
        el('div', { style: { fontSize: '12.5px', marginTop: '6px', opacity: 0.8 } }, A.n ? `Of the same school in the House: ${A.list.map((x) => `${x.name} (${x.party}, ${x.state})`).join(', ')}${A.n > A.list.length ? `, and ${A.n - A.list.length} more` : ''}.` : 'Nobody else in the House came up through it.')));
    }
    const svcSchool = list.find((m) => m.k === 'college' || m.k === 'naval');
    if (svcSchool) {
      const leg = el('div', { class: 'item' }); b.append(leg);
      import('./ribbons.js').then((RB) => {
        const svc = svcSchool.k === 'naval' ? 'navy' : 'army';
        leg.append(el('div', { class: 'h' }, svcSchool.k === 'naval' ? 'The Academy\u2019s ribbons' : 'The College\u2019s ribbons'),
          el('div', { style: { fontSize: '12.5px', opacity: 0.8, margin: '2px 0 4px' } }, svcSchool.k === 'naval' ? 'Worn over the left breast in rows of three, the most senior at the top. A midshipman earns them at sea and at the examinations; an officer\u2019s lace is on the cuff.' : 'Worn over the left breast in rows of three, the most senior at the top. A cadet has the College ribbon from the day they are sworn in, and one more for each course as they pass its examination; passes are read out on the Friday.'));
        for (const k of RB.legend(svc).filter((k) => RB.RIBBONS[k].svc === svc)) leg.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '3px 0' } }, RB.bar(k, 11), el('span', { style: { fontSize: '12.5px' } }, el('b', null, RB.RIBBONS[k].t), ' \u00b7 ', RB.RIBBONS[k].why)));
      }).catch(() => leg.remove());
    }
    return;
  }
  const box = el('div', { class: 'item' }, el('div', { class: 'h' }, 'Where were you schooled?'),
    el('div', { style: { fontSize: '13px', opacity: 0.85, margin: '2px 0 6px' } }, 'The Clerk is printing the Directory of the Congress, and your entry wants a school. Any academy, college, or university you attend or graduate from is also registered automatically.'));
  for (const S of choices()) box.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '4px 0', borderTop: '1px solid rgba(255,255,255,.06)' } },
    el('button', { class: 'btn small', onclick: () => { if (choose(G, S.k)) { G.ui?.toast?.(`The Directory will print it: schooled ${at(mine(G))}.`, 4200); redraw?.(); } } }, labelFor(S, you.state)),
    el('span', { style: { fontSize: '12.5px', opacity: 0.75 } }, S.note)));
  b.append(box);
}
