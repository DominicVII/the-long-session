// Fiscal law. The rates and the money (income tax, the tariff at the docks, the excise, public works, relief, the
// army, out-of-work pay, bread at the ration price) are set by acts of Congress: a bill carries its schedule of
// changes, printed as sections of the text, and when it becomes law the levers move. What the head of government may
// do without Congress depends on the form of government: a crown governs the purse by decree; a president may move
// the spending within a margin of what the law appropriates and cannot touch a rate at all; nobody else may move any.
import { clamp, rng } from '../util.js';

export const RATES = new Set(['tax', 'tariff', 'excise', 'sevTax']);
const STEP = { tax: 0.01, tariff: 0.01, excise: 0.01, works: 50, relief: 25, army: 20, dole: 0.25, breadAid: 0.05, schools: 5, health: 5, sevTax: 0.01, forestRule: 1 };
const BAND = { works: 100, relief: 50, army: 40, dole: 0.25, breadAid: 0.1, schools: 10, health: 10 };   // a president's margin either side of the law
export const WORD = { tax: 'the rate of the income tax', tariff: 'the general rate of duty at the ports of entry', excise: 'the excise on spirits, sugar and tobacco', sevTax: 'the severance tax on timber', forestRule: 'the rule that no forest be cut faster than it grows', works: 'the daily appropriation for public works', relief: 'the daily appropriation for relief to families', army: 'the daily appropriation for the army', dole: 'out-of-work pay, a day for each thousand idle', breadAid: 'the share of the price of the standard loaf borne by the Treasury', health: 'the daily appropriation for hospitals and public health', schools: 'the daily appropriation for the schools and universities' };

// what each kind of bill does to the levers: drawn once, when the bill is drafted
const FOR = {
  works: (r) => ({ works: 100 + 50 * Math.floor(r() * 4) }),
  levee: (r) => ({ works: 50 + 50 * Math.floor(r() * 3) }),
  tariff: (r) => ({ tariff: 0.02 + 0.01 * Math.floor(r() * 4) }),
  timber: (r) => ({ sevTax: 0.02 + 0.01 * Math.floor(r() * 3), forestRule: 1 }),
  treaty: (r) => ({ tariff: -(0.01 + 0.01 * Math.floor(r() * 2)) }),
  incomeTax: (r) => ({ tax: 0.02 + 0.01 * Math.floor(r() * 3) }),
  army: (r) => ({ army: 20 + 20 * Math.floor(r() * 3) }),
  breadPrice: (r) => ({ breadAid: 0.1 + 0.05 * Math.floor(r() * 3) }),
  pensions: (r) => ({ relief: 25 + 25 * Math.floor(r() * 2) }),
  health: () => ({ relief: 10, health: 5 }),
  schools: (r) => ({ schools: 5 + 5 * Math.floor(r() * 3) }),
};
export function fiscFor(kind, r) { return FOR[kind] ? FOR[kind](r) : null; }
// the gov keys an older lawbook entry already applies, which a schedule replaces
export const SUPERSEDES = { breadAid: 'breadAid', relief: 'relief', army: 'army' };

let LV = null; const levers = async () => (LV ||= (await import('./economy.js')).LEVERS);
export const show = (k, v) => (k === 'forestRule' ? (v >= 0.5 ? 'in force' : 'not in force') : RATES.has(k) || k === 'breadAid' ? Math.round(v * 100) + ' percent' : k === 'dole' ? '\u0192' + Number(v).toFixed(2) : '\u0192' + Math.round(v).toLocaleString('en-US'));

// the levels the law sets: whatever stood when this was first read, then each act's schedule
export function statOf(E) { if (!E.stat) { E.stat = {}; for (const k of Object.keys(STEP)) E.stat[k] = E[k] ?? 0; } return E.stat; }

// who may move a lever, and how far, without Congress
export function powerOver(G, k) {
  const s = G.career.s; if (s.office !== 'sov') return { can: false, why: 'Only the head of government sets the budget; you can move it through the laws you carry.' };
  const form = String(G.seed.nation?.form || ''), absolute = /absolute|autocra|empire|dictator/i.test(form), crown = absolute || /monarch|crown|king/i.test(form) || !!G.crown;
  // an absolute ruler governs the purse by decree; a crown with a Congress, or a president, does not set a rate alone
  if (absolute) return { can: true, lo: -Infinity, hi: Infinity, why: 'By decree.' };
  if (k === 'forestRule') return { can: false, why: 'Only an act of Congress makes or repeals the forest rule.' };
  if (RATES.has(k)) return { can: false, why: `Rates are set by act of Congress, ${crown ? 'Crown or no Crown' : 'not by the President'}. Send Congress a bill.` };
  const E = s.eco, st = statOf(E)[k] ?? E[k] ?? 0, b = (BAND[k] ?? 0) * (crown ? 2 : 1);
  return { can: true, lo: st - b, hi: st + b, why: `${crown ? 'The Crown may' : 'You may'} move it within ${show(k, b)} of what the law appropriates (${show(k, st)}). Beyond that, Congress must vote it.` };
}

// the schedule as sections of the bill: "the rate … is amended by striking 12 percent and inserting 14 percent"
export function sections(G, b) {
  const E = G.career?.s?.eco; if (!b.fisc || !E) return [];
  return Object.entries(b.fisc).filter(([k, d]) => !(k === 'forestRule' && d > 0 && (b.fiscFrom?.[k] ?? E[k] ?? 0) >= 0.5)).map(([k, d]) => {   // a rule already in force is not re-enacted
    const from = b.fiscFrom?.[k] ?? E[k] ?? 0, to = from + d;
    return { head: k === 'forestRule' ? 'Forest reserve' : RATES.has(k) ? `Amendment of rates: ${k === 'tax' ? 'income tax' : k === 'tariff' ? 'duties' : k === 'sevTax' ? 'timber' : 'excise'}` : 'Appropriations', t: `${WORD[k].charAt(0).toUpperCase() + WORD[k].slice(1)} is amended by striking \u201c${show(k, from)}\u201d and inserting \u201c${show(k, to)}\u201d, with effect from the first day after the date of enactment of this Act.` };
  });
}

// the act is law: the levers move, and the new levels are the law's
export async function enactFisc(G, E, title, fisc) {
  if (!fisc) return [];
  const L = await levers(), st = statOf(E), done = [];
  for (const [k, d] of Object.entries(fisc)) { const Lk = L[k]; if (!Lk) continue; const was = E[k] ?? 0, now = clamp(was + d, Lk.lo, Lk.hi); E[k] = +now.toFixed(3); st[k] = E[k]; done.push(`${Lk.t.toLowerCase()} ${Lk.show(was)} to ${Lk.show(E[k])}`); }
  if (done.length) { const t = `The ${title} is law: ${done.join('; ')}.`; E.why.unshift({ d: G.career.s.day, t }); G.career.log(t, 'money'); }
  return done;
}

// a bill you write: the kind of law, its schedule, and it goes in the hopper with your name on it
export async function draftOwn(G, kind, fisc, opt = {}) {
  const C = G.career, s = C.s, LB = await import('./lawbook.js');
  if ((s.ownBillDay ?? -99) > s.day - 5) return { err: `You introduced a bill on day ${s.ownBillDay}. The clerk takes one from each member a week.` };
  const r = rng('own:' + s.day + ':' + kind), b = LB.draftBill(C, r, { kind }), t0 = b.title;
  const you = G.seed.you || {}, head = s.office === 'sov';
  // the head of government does not sit in the House: a member of their party carries it for them
  const carrier = head ? (C.house?.seats || []).find((x) => x.party === you.party && x.name) : null;
  b.sponsor = head ? (carrier?.name || b.sponsor) : you.name; b.sponsorId = head ? (carrier?.id ?? null) : null; b.party = you.party || b.party; b.state = head ? (carrier?.state || b.state) : (s.officeState || you.state || b.state);
  b.mine = true; b.byRequest = head ? `at the request of the ${G.headTitle || 'head of government'}` : null;
  if (fisc && Object.keys(fisc).length) {
    // a schedule that runs against the kind's own (a revenue bill that cuts the tax) turns its politics round with it
    const dflt = FOR[kind]?.(rng('x')) || {}, flip = Object.entries(fisc).some(([k, d]) => dflt[k] != null && Math.sign(d) !== Math.sign(dflt[k]));
    if (flip && b.pos) for (const k of ['econ', 'wel']) if (b.pos[k] != null) b.pos[k] = -b.pos[k];
    if (flip) { const [k0] = Object.keys(fisc); b.title = b.title.replace(/\b(Measure|Control Act|Relief Act|Act|Bill|Appropriation)$/, 'Relief Act'); if (!/Relief Act$/.test(b.title)) b.title += ' Relief Act';
      b.clauses = [`${WORD[k0]} lowered as set out in the schedule of this Act`, 'the Treasury to report to the Congress each quarter on what the change has cost and whom it has reached', 'no new charge laid in its place without an act of Congress']; b.does = `lowers ${WORD[k0]}`; b.domain = 'the revenue'; delete b.args; }
    b.fisc = fisc; b.fiscFrom = Object.fromEntries(Object.keys(fisc).map((k) => [k, s.eco?.[k] ?? 0]));
  } else { delete b.fisc; delete b.fiscFrom; }
  b.why = head ? `The ${G.headTitle || 'head of government'} sent it to Congress and asked for it by name.` : `${you.name} wrote it and introduced it in their own name.`;
  b.id = 8000 + s.day; b.introDay = s.day;
  const fx0 = (s.billFx ||= {})[t0] || {}; if (t0 !== b.title) delete s.billFx[t0];
  s.billFx[b.title] = { ...fx0, does: b.does || fx0.does, fisc: b.fisc || null };
  s.hopper = s.hopper || []; s.hopper.splice(Math.min(1, s.hopper.length), 0, b);
  s.ownBillDay = s.day;
  C.log(`You introduced the ${b.title}${b.byRequest ? ', carried by ' + b.sponsor : ''}. It comes to the floor in ${Math.min(1, s.hopper.length - 1) + 1} days.`, 'house');
  C.wire?.(`${b.byRequest ? `The ${G.headTitle} sends Congress` : `${you.name} introduces`} the ${b.title}.`, 'The Republic Record');
  return { b };
}
export const KIND_LABELS = async () => (await import('./lawbook.js')).KINDS.map((K) => ({ k: K.k, t: `${K.words[0]} ${K.kind[0]}`, dom: K.dom, does: K.does, fisc: FOR[K.k] ? FOR[K.k](rng('show:' + K.k)) : null }));
export { STEP };
