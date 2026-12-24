// The money of the schools: tuition, fees, aid, endowments and the appropriation, for the common schools, the colleges,
// the university, the law school, the medical college and the two service academies. Nothing is rolled and nothing is
// taken from anyone's purse: every figure follows from the appropriation the law sets (the Treasury's "schools" lever),
// prices and wages (economy.js), the institutions' own rolls, standing and endowments (institutions.js) and the laws.
// The books are yearly, in guilders. The Treasury's daily ledger counts in thousands, so \u019240 a day is \u019214.6M a year.
// Every institution's books close: tuition and fees paid + grants and scholarships + endowment draw + appropriation
// + gifts = faculty + facilities + clinical and laboratory + aid + what is carried to reserve.
// Nothing is kept in the save but the appropriation itself; all else is worked out, and cached until an input changes.
import { el, clamp } from '../util.js';

export const HEALTH_BASE = 30;            // the standing public health appropriation, a day (hospitals.js), likewise
// the teaching hospitals' residency places at the standing health appropriation, and a resident's stipend a year
const TEACHING_PLACES = 30, STIPEND = 1400;
export const SCHOOLS_BASE = 40;            // the standing appropriation, a day, carried until now inside "the offices of state"
const BREAD_BASE = 2.3;
const fmt = (n) => (n < 0 ? '\u2212' : '') + '\u0192' + Math.round(Math.abs(n)).toLocaleString('en-US');

// sticker prices and costs at an ordinary year's prices, a student a year
const TIERS = {
  public:       { t: 'Public university or college', tuition: 110, fees: { student: 12, laboratory: 8 }, seat: 100, aidSeat: 20, ratio: 16, salary: 2500, plant: 60, clinical: 0, setAside: 0.05 },
  private:      { t: 'Private college', tuition: 420, fees: { student: 20, laboratory: 10 }, seat: 0, aidSeat: 25, ratio: 11, salary: 3100, plant: 100, clinical: 0, setAside: 0.15 },
  graduate:     { t: 'Graduate school', tuition: 170, fees: { student: 12, library: 10 }, seat: 120, aidSeat: 20, ratio: 9, salary: 2200, plant: 45, clinical: 0, setAside: 0.08 },
  law:          { t: 'Law school', tuition: 300, fees: { student: 14, library: 18, examination: 10 }, seat: 90, aidSeat: 25, ratio: 14, salary: 2800, plant: 55, clinical: 0, setAside: 0.10 },
  medicine:     { t: 'Medical school, public', tuition: 400, fees: { clinical: 60, laboratory: 35, examination: 15, student: 12 }, seat: 420, aidSeat: 40, ratio: 6, salary: 3600, plant: 110, clinical: 190, setAside: 0.10 },
  medicinePriv: { t: 'Medical school, private', tuition: 650, fees: { clinical: 75, laboratory: 45, examination: 15, student: 20 }, seat: 120, aidSeat: 40, ratio: 6, salary: 3600, plant: 120, clinical: 200, setAside: 0.15 },
  service:      { t: 'Service academy', tuition: 0, fees: {}, seat: 480, aidSeat: 0, ratio: 8, salary: 2400, plant: 180, clinical: 0, setAside: 0 },
};
// the common schools and the private day schools
const SCHOOL_TIERS = { primary: { public: [0, 1.5], private: [90, 8] }, secondary: { public: [0, 3], private: [130, 12] } };
// who teaches what. A programme inside a larger institution takes its share of the roll and of the endowment.
export const PROGRAMS = [
  { id: 'esopus', inst: 'esopus', name: 'Esopus University', level: 'University', tier: 'public', roll: 1840, share: 0.78 },
  { id: 'esopus-grad', inst: 'esopus', name: 'Esopus University, Graduate School', level: 'Graduate', tier: 'graduate', roll: 1840, share: 0.13 },
  { id: 'esopus-law', inst: 'esopus', name: 'Esopus University, School of Law', level: 'Law', tier: 'law', roll: 1840, share: 0.09 },
  { id: 'river', inst: 'river', name: 'Riverbend College of Medicine', level: 'Medical', tier: 'medicine', roll: 540, share: 1 },
  { id: 'coal', inst: 'coal', name: 'Coalport School of Mines', level: 'College', tier: 'public', roll: 760, share: 1 },
  { id: 'haven', inst: 'haven', name: 'Havenport College of Navigation and Trade', level: 'College', tier: 'private', roll: 1120, share: 1 },
  { id: 'haarlem', inst: 'haarlem', name: 'Nieuw Haarlem College', level: 'College', tier: 'private', roll: 690, share: 1 },
  { id: 'mil', inst: 'mil', name: 'The Military College', level: 'Academy', tier: 'service', roll: 412, share: 1 },
  { id: 'nav', inst: 'nav', name: 'The Naval Academy', level: 'Academy', tier: 'service', roll: 236, share: 1 },
];
const BY_INST = {}; for (const p of PROGRAMS) BY_INST[p.inst] = p;
const INCOME = [['low', 0.30, 0.45], ['middle', 0.45, 0.15], ['upper', 0.25, 0]];   // households: share of the roll, need met
const MERIT = [[0.90, 0.10, 0.35], [0.75, 0.30, 0.10], [0.50, 0.60, 0]];           // standing, share of the roll, award
const VETERAN_SHARE = 0.06, SERVICE_SHARE = 0.04, SERVICE_COVER = 0.15;

// ---------------------------------------------------------------- what the figures are worked out from
const N = 16 + PROGRAMS.length * 3;
const now = new Float64Array(N), was = new Float64Array(N);
let cacheFor = null, cache = null, builds = 0;
const VET = /veteran|navy|army|sailor|soldier|marine|officer/i;
let vetFor = null, vetBg = null, vetIs = false;
const isVet = (G) => { const bg = G.seed?.you?.bg; if (vetFor !== G || vetBg !== bg) { vetFor = G; vetBg = bg; vetIs = VET.test(String(bg || '')); } return vetIs; };
const lawSeen = new Map();   // title -> 1 aid act, 2 veterans' act, 3 both, 0 neither
function lawFlags(t) {
  let f = lawSeen.get(t);
  if (f === undefined) { f = (/scholarship|tuition|bursar|student aid/i.test(t) ? 1 : 0) | (/veteran/i.test(t) ? 2 : 0); lawSeen.set(t, f); }
  return f;
}
const prestigeOf = (x) => (x ? Math.round(((x.tests ?? 70) + (x.lectures ?? 70)) / 10) * 5 : 70);

// fill the signature in place: no allocation when nothing has changed
function sign(G) {
  const s = G.career.s, E = s.eco;
  now[0] = s.day || 1; now[1] = E?.schools ?? SCHOOLS_BASE; now[2] = E?.cpi ?? 100; now[3] = Number(s.bread) || BREAD_BASE;
  now[4] = E?.wage ?? 1; now[5] = E?.yield ?? 0.035; now[6] = E?.inflM ?? 0; now[7] = E?.conf ?? 0.5; now[8] = E?.unemp ?? 0.07;
  let flags = 0, laws = 0; if (E?.laws) for (const t in E.laws) { laws++; flags |= lawFlags(t); }
  now[9] = laws; now[10] = flags;
  let right = s.college?.right || 0, asked = s.college?.asked || 0;
  if (s.schools) for (const k in s.schools) { right += s.schools[k].right || 0; asked += s.schools[k].asked || 0; }
  now[11] = asked >= 4 ? right / asked : 0.5;
  const purse = (s.cash || 0) + (s.savings || 0); now[12] = purse < 600 ? 0 : purse < 5000 ? 1 : 2;
  now[13] = isVet(G) ? 1 : 0; now[14] = s.office && s.office !== 'none' ? 1 : 0; now[15] = E?.health ?? HEALTH_BASE;
  const I = s.institutions?.inst;
  for (let i = 0; i < PROGRAMS.length; i++) { const p = PROGRAMS[i], x = I?.[p.inst], o = 16 + i * 3; now[o] = x?.roll ?? p.roll; now[o + 1] = x?.endowment ?? p.roll * 35; now[o + 2] = prestigeOf(x); }
}

// ---------------------------------------------------------------- the rules
function conditions() {
  const price = clamp(0.7 * now[2] / 100 + 0.3 * now[3] / BREAD_BASE, 0.5, 4);
  const appro = now[1], ratio = appro / SCHOOLS_BASE, real = ratio / price;
  return {
    day: now[0], health: now[15], appropriation: appro, ratio, price, wage: now[4], conf: now[7], unemp: now[8],
    publicFactor: clamp(1 - 0.4 * (real - 1), 0.7, 1.5),                       // what the Republic does not pay, the student does
    eligibility: clamp(ratio, 0.25, 1.5) * ((now[10] & 1) !== 0 ? 1.2 : 1),   // a scholarship act widens who gets what                                      // how generous the statutory awards are
    drawRate: clamp(0.045 + (now[5] - 0.035) * 0.3 - Math.max(0, now[6]) * 0.2, 0.03, 0.06),
    aidAct: (now[10] & 1) !== 0, veteranCover: (now[10] & 2) !== 0 ? 0.75 : 0.6,
  };
}
function stickerFor(tier, C, prestige) {
  const T = TIERS[tier], standing = 1 + (prestige - 70) / 200;
  const tuition = Math.round(T.tuition * C.price * standing * (tier.endsWith('Priv') || tier === 'private' ? 1 : C.publicFactor));
  const fees = {}; let fee = 0;
  for (const k in T.fees) { fees[k] = Math.round(T.fees[k] * C.price); fee += fees[k]; }
  return { tuition, fees, fee, sticker: tuition + fee };
}
// the award for one student, before the fund is counted
function eligible(st, C, income, merit, veteran, service) {
  const vet = veteran ? Math.round(st.tuition * C.veteranCover) : 0;
  const svc = service && !veteran ? Math.round(st.tuition * SERVICE_COVER) : 0;
  const rest = st.tuition - vet - svc;
  const need = rest * (INCOME.find((b) => b[0] === income) || INCOME[1])[2] * C.eligibility;
  const band = merit >= 0.85 ? MERIT[0] : merit >= 0.7 ? MERIT[1] : MERIT[2];
  const mer = rest * band[2] * C.eligibility;
  const k = Math.min(1, rest / Math.max(1, need + mer));
  return { veteran: vet, service: svc, need: need * k, merit: mer * k };
}
function books(i, C) {
  const p = PROGRAMS[i], T = TIERS[p.tier], o = 16 + i * 3;
  const roll = Math.round(now[o] * p.share), principal = Math.round(now[o + 1] * p.share), prestige = now[o + 2];
  const st = stickerFor(p.tier, C, prestige);
  // demand for aid across the households and standings on the roll
  let needD = 0, meritD = 0;
  for (const [inc, wi] of INCOME) for (const [m, wm] of MERIT) { const a = eligible(st, C, inc, m, false, false); needD += a.need * wi * wm; meritD += a.merit * wi * wm; }
  const plain = 1 - VETERAN_SHARE - SERVICE_SHARE;
  needD *= roll * plain; meritD *= roll * plain;
  // veterans and public servants are entitlements: the appropriation pays them in full
  const vetA = Math.round(roll * VETERAN_SHARE * st.tuition * C.veteranCover), svcA = Math.round(roll * SERVICE_SHARE * st.tuition * SERVICE_COVER);
  const draw = Math.round(principal * C.drawRate);
  const gifts = Math.round(roll * 3 * clamp(prestige / 70, 0.6, 1.4) * clamp(C.conf / 0.5, 0.4, 1.6) * ((1 - C.unemp) / 0.93));
  const giftsAid = Math.round(gifts * 0.6), giftsPrincipal = gifts - giftsAid;
  const operating = Math.round(roll * T.seat * C.ratio), aidVote = Math.round(roll * T.aidSeat * C.ratio * (C.aidAct ? 1.2 : 1));
  const appropriation = operating + aidVote + vetA + svcA;
  const billed = roll * st.sticker;
  const aidFund = aidVote + Math.round(draw * 0.5) + giftsAid + Math.round(roll * st.tuition * T.setAside);
  const funded = Math.min(1, aidFund / Math.max(1, needD + meritD));
  const needG = Math.round(needD * funded), meritG = Math.round(meritD * funded);
  const aid = needG + meritG + vetA + svcA;
  const studentNet = billed - aid;
  const revenue = studentNet + aid + draw + appropriation + giftsAid;
  const want = { faculty: (roll / T.ratio) * T.salary * C.wage, facilities: roll * T.plant * C.price, clinical: roll * T.clinical * C.price };
  const cost = want.faculty + want.facilities + want.clinical;
  const k = Math.min(1, (revenue - aid) / Math.max(1, cost));
  const faculty = Math.round(want.faculty * k), facilities = Math.round(want.facilities * k), clinical = Math.round(want.clinical * k);
  const reserve = revenue - aid - faculty - facilities - clinical;
  // a medical school places its graduates in the teaching hospitals: the health vote pays their stipends through it
  let teaching = null;
  if (p.tier === 'medicine' || p.tier === 'medicinePriv') {
    const places = Math.round(TEACHING_PLACES * clamp(C.health / HEALTH_BASE, 0, 2.5)), stipend = Math.round(STIPEND * C.wage);
    teaching = { places, stipend, total: places * stipend };
  }
  const stip = teaching?.total || 0;
  return {
    id: p.id, inst: p.inst, name: p.name, level: p.level, tier: p.tier, control: p.tier === 'private' || p.tier === 'medicinePriv' ? 'private' : 'public',
    roll, prestige, tuition: st.tuition, fees: st.fees, feeTotal: st.fee, sticker: st.sticker,
    averageAid: Math.round(aid / Math.max(1, roll)), averageNet: Math.round(studentNet / Math.max(1, roll)), aidFunded: funded,
    endowment: { principal, drawRate: C.drawRate, draw, toScholarships: Math.round(draw * 0.5), toFaculty: Math.round(draw * 0.3), toUpkeep: draw - Math.round(draw * 0.5) - Math.round(draw * 0.3), gifts, giftsToAid: giftsAid, giftsToPrincipal: giftsPrincipal },
    appropriation: { total: appropriation, operating, aid: aidVote, veterans: vetA, publicService: svcA },
    revenue: { studentNet, grantsAndScholarships: aid, endowmentDraw: draw, appropriation, gifts: giftsAid, teachingStipend: stip, total: revenue + stip },
    outlays: { faculty, facilities, clinical, aid, reserve, residents: stip, total: faculty + facilities + clinical + aid + reserve + stip }, teaching,
    aid: { need: needG, merit: meritG, veterans: vetA, publicService: svcA, total: aid },
    balance: reserve, costsMet: k,
  };
}

// ---------------------------------------------------------------- queries
export function financeOf(G) {
  sign(G);
  if (cacheFor === G.career.s && cache) { let i = 0; while (i < N && now[i] === was[i]) i++; if (i === N) return cache; }
  const C = conditions(), programs = PROGRAMS.map((p, i) => books(i, C));
  const annual = Math.round(C.appropriation * 1000 * 365), higher = programs.reduce((a, p) => a + p.appropriation.total, 0);
  const sum = (f) => programs.reduce((a, p) => a + f(p), 0);
  const schedules = {};
  for (const t in TIERS) schedules[t] = { label: TIERS[t].t, ...stickerFor(t, C, 70) };
  for (const lvl in SCHOOL_TIERS) for (const ctl in SCHOOL_TIERS[lvl]) {
    const [tu, fe] = SCHOOL_TIERS[lvl][ctl], tuition = Math.round(tu * C.price), fee = Math.round(fe * C.price);
    schedules[lvl + '-' + ctl] = { label: (ctl === 'public' ? 'Common' : 'Private') + ' ' + lvl + ' school', tuition, fees: { materials: fee }, fee, sticker: tuition + fee };
  }
  was.set(now); cacheFor = G.career.s; builds++;
  return (cache = {
    conditions: C, programs, schedules, awards: {},
    fiscal: { perDay: C.appropriation, annual, colleges: higher, commonSchools: annual - higher },
    totals: { revenue: sum((p) => p.revenue.total), outlays: sum((p) => p.outlays.total), aid: sum((p) => p.aid.total), endowment: sum((p) => p.endowment.principal), draw: sum((p) => p.endowment.draw) },
  });
}
export const programFinance = (G, id) => financeOf(G).programs.find((p) => p.id === id) || null;

// what one student would pay. profile: { income: 'low'|'middle'|'upper', merit: 0..1, veteran, publicService }
export function awardFor(G, id, profile) {
  const p = programFinance(G, id); if (!p) return null;
  if (!profile && cache.awards[id]) return cache.awards[id];
  const C = cache.conditions, me = profile || { income: INCOME[now[12]][0], merit: now[11], veteran: now[13] === 1, publicService: now[14] === 1 };
  const e = eligible(p, C, me.income, me.merit ?? 0.5, !!me.veteran, !!me.publicService);
  const need = Math.round(e.need * p.aidFunded), merit = Math.round(e.merit * p.aidFunded), total = need + merit + e.veteran + e.service;
  const out = { program: p.id, profile: me, sticker: p.sticker, tuition: p.tuition, fees: p.fees, need, merit, veteran: e.veteran, publicService: e.service, total, net: p.sticker - total };
  if (!profile) cache.awards[id] = out;
  return out;
}

// a town's common school, from its own roll and staff
export function commonSchool(G, sch) {
  sign(G); const C = conditions(), roll = sch?.roll ?? 200, teachers = sch?.teachers ?? 7;
  const appropriation = Math.round(roll * 30 * C.ratio), fees = roll * Math.round(1.5 * C.price), revenue = appropriation + fees;
  const wantT = teachers * 600 * C.wage, wantP = roll * 8 * C.price, k = Math.min(1, revenue / Math.max(1, wantT + wantP));
  const faculty = Math.round(wantT * k), facilities = Math.round(wantP * k);
  return { roll, teachers, tuition: 0, fee: Math.round(1.5 * C.price), revenue: { appropriation, fees, total: revenue }, outlays: { faculty, facilities, reserve: revenue - faculty - facilities, total: revenue }, balance: revenue - faculty - facilities, costsMet: k };
}
export function commonSchoolLine(G, sch) {
  const c = commonSchool(G, sch);
  return `\u201cNo tuition here: it is a Common School. A family finds ${fmt(c.fee)} a year for slates and copy books. The Republic\u2019s share is ${fmt(c.revenue.appropriation)} a year. Wages take ${fmt(c.outlays.faculty)}, the building and the books ${fmt(c.outlays.facilities)}, and ${c.costsMet < 1 ? `we are short: only ${Math.round(c.costsMet * 100)} in the hundred of what we need is paid for.` : `${fmt(c.balance)} is put by.`}\u201d`;
}

// the endowment's own day: what is drawn goes out to the books above, part of the gifts stays in the principal
export function endowFlowPerDay(G, x) {
  const p = x && BY_INST[x.id]; if (!p) return 0;
  sign(G); const C = conditions();
  const gifts = x.roll * 3 * clamp(prestigeOf(x) / 70, 0.6, 1.4) * clamp(C.conf / 0.5, 0.4, 1.6) * ((1 - C.unemp) / 0.93);
  return (0.4 * gifts - x.endowment * C.drawRate) / 365;
}

// ---------------------------------------------------------------- the page
const open = new Set();
export function financeBlock(G) {
  const F = financeOf(G), C = F.conditions;
  const row = (k, v) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '2px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } }, el('span', null, k), el('b', { style: { textAlign: 'right' } }, v));
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  const card = (p) => {
    const mine = awardFor(G, p.id);
    const d = el('details', { class: 'item', 'data-sf': p.id },
      el('summary', { style: { cursor: 'pointer' } }, el('b', null, p.name), el('div', { class: 'm' }, `${p.level} \u00b7 ${p.control} \u00b7 ${p.roll.toLocaleString('en-US')} enrolled \u00b7 ${p.sticker ? `sticker ${fmt(p.sticker)}, average net ${fmt(p.averageNet)}` : 'no tuition: the Republic pays'}`)),
      head('A student, a year'), row('Tuition', fmt(p.tuition)), ...Object.entries(p.fees).map(([k, v]) => row(k.charAt(0).toUpperCase() + k.slice(1) + ' fee', fmt(v))),
      row('Sticker price', fmt(p.sticker)), row('Your need grant', fmt(-mine.need)), row('Your merit scholarship', fmt(-mine.merit)),
      mine.veteran ? row('Your veteran\u2019s benefit', fmt(-mine.veteran)) : null, mine.publicService ? row('Your public service award', fmt(-mine.publicService)) : null,
      row('What you would pay', fmt(mine.net)),
      head('Endowment'), row('Principal', fmt(p.endowment.principal)), row(`Draw at ${(p.endowment.drawRate * 100).toFixed(1)}%`, fmt(p.endowment.draw)), row('Gifts: to scholarships / to principal', fmt(p.endowment.giftsToAid) + ' / ' + fmt(p.endowment.giftsToPrincipal)),
      head('Money in, a year'), row('Tuition and fees paid by students', fmt(p.revenue.studentNet)), row('Grants and scholarships', fmt(p.revenue.grantsAndScholarships)), row('Endowment draw', fmt(p.revenue.endowmentDraw)), row('Legislative appropriation', fmt(p.revenue.appropriation)), row('Gifts for scholarships', fmt(p.revenue.gifts)), p.teaching ? row('Teaching-hospital stipends', fmt(p.revenue.teachingStipend)) : null, row('Total', fmt(p.revenue.total)),
      head('Money out, a year'), row('Faculty and research', fmt(p.outlays.faculty)), row('Buildings and upkeep', fmt(p.outlays.facilities)), p.outlays.clinical ? row('Clinical and laboratory', fmt(p.outlays.clinical)) : null, row('Student aid', fmt(p.outlays.aid)), p.teaching ? row('Residents\u2019 stipends', fmt(p.outlays.residents)) : null, row('Carried to reserve', fmt(p.outlays.reserve)), row('Total', fmt(p.outlays.total)),
      row('Institutional balance', p.costsMet < 1 ? `short: ${Math.round(p.costsMet * 100)}% of costs met` : fmt(p.balance) + ' to the good'));
    d.open = open.has(p.id); d.addEventListener('toggle', () => (d.open ? open.add(p.id) : open.delete(p.id)));
    return d;
  };
  const price = (k) => { const x = F.schedules[k]; return row(x.label, x.tuition ? `${fmt(x.tuition)} + ${fmt(x.fee)} fees` : x.fee ? `free + ${fmt(x.fee)} fees` : 'free'); };
  return [
    head('Schools, colleges and medicine'),
    row('Appropriation, a day (ledger, in thousands)', fmt(F.fiscal.perDay)), row('A year', fmt(F.fiscal.annual)), row('To the colleges and academies', fmt(F.fiscal.colleges)), row('To the common schools of the counties', fmt(F.fiscal.commonSchools)),
    row('Endowments held', fmt(F.totals.endowment)),
    head('What schools charge, a year'), ...['primary-public', 'primary-private', 'secondary-public', 'secondary-private', 'public', 'private', 'graduate', 'law', 'medicine', 'medicinePriv'].map(price),
    head('The institutions\u2019 books'), ...F.programs.map(card),
  ];
}
export function mountFinance(G, host) { try { host.replaceChildren(...financeBlock(G)); } catch (e) { console.warn('school finance', e); } }

export function startSchoolFinance(G) {
  const api = {
    finance: () => financeOf(G), program: (id) => programFinance(G, id), award: (id, profile) => awardFor(G, id, profile),
    schedules: () => financeOf(G).schedules, commonSchool: (sch) => commonSchool(G, sch), stats: () => ({ builds }),
  };
  G.schoolFinance = api; if (typeof window !== 'undefined') window.ONUM_SCHOOL_FINANCE = api;
  return api;
}
