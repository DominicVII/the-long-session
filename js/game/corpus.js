// The living legislative corpus. Every bill the Congress takes up is written into a registry kept in the save: its
// number (H.R. 418), its title, its field, its numbered sections with their own figures and places, its sponsor, where
// it stands, and the earlier acts it touches. A new bill is written against that registry and the country as it stands
// today, and it is checked against every title and every section ever written, so nothing repeats. Once there is law on
// the books, new bills amend a section of it, add money to it, carve an exemption out of it, build on it, repeal part
// of it, or bring back a defeated bill as a compromise: a body of law that grows the way a Congress's does.

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
export const roman = (n) => ROMAN[n] || String(n);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const between = (r, a, b, step = 1) => Math.round((a + r() * (b - a)) / step) * step;
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const ord = (n) => ORD[n] || n + 'th';
const fmtF = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const fpTitle = (t) => String(t || '').toLowerCase().replace(/\(no\.\s*\d+\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const fpClause = (t) => String(t || '').toLowerCase().replace(/^as amended:\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const HOME = ['Esopus', 'Kings Bend', 'Nieuw Oranje', 'Klein Oranje'];

const FIELDS = {
  breadPrice: { dom: 'bread', noun: ['Bread', 'Grain', 'the Loaf', 'Flour'], verb: ['Price', 'Supply', 'Market'],
    cl: ['the standard loaf sold at no more than {n1} guilders in {p1} and the markets of {p2}', '{n2} public granaries opened, one each in {p1}, {p2} and the towns named in the schedule', 'millers paid {n3} guilders a bushel from the Treasury for grain sold under cost', 'grain held above {n4} months\u2019 supply reported to the Board of Trade within {n5} days', 'bakers in {p1} licensed free of the stamp duty for {n6} years'] },
  levee: { dom: 'the rivers', noun: ['Levee', 'Flood', 'River', 'Embankment'], verb: ['Works', 'Defence', 'Repair'],
    cl: ['{n1} miles of levee raised {n2} feet along the river below {p1}', 'the work given first to men of {p2} and the flooded counties, at {n3} guilders a day', 'a River Board for {p1}, answerable to this Congress, to inspect the banks each {m}', 'no new building on the flood plain within {n4} yards of the water below {p2}', 'the bridges at {p1} and {p2} surveyed before the spring rise, at a cost of {n5} thousand guilders'] },
  works: { dom: 'public works', noun: ['Public Works', 'Roads', 'Bridges', 'Employment'], verb: ['Programme', 'Relief', 'Improvement'],
    cl: ['{n1},000 men taken on for the roads between {p1} and {p2} for {n2} years', 'a day wage of {n3} guilders, paid weekly in the men\u2019s own county', 'the bridge at {p1} rebuilt in stone, and the post road through {p2} metalled', 'contracts let by sealed bid, opened in public at {p1} on the first Monday of {m}', 'a fifth of the money set aside for the canals of {p2}'] },
  tariff: { dom: 'trade', noun: ['Tariff', 'Customs', 'Import', 'Home Industry'], verb: ['Revision', 'Schedule', 'Duty'],
    cl: ['a duty of {n1} in the hundred on foreign {g} landed at {p1} and {p2}', 'the duty lowered by a {n2}th each year after the {ord3} year', 'a Tariff Board sitting at {p1} to hear complaints from the trade within {n3} days', 'goods from friendly realms admitted at half the duty, and none at all from {p2}\u2019s own carriers', 'drawback of {n4} in the hundred on {g} re-exported within the year'] },
  incomeTax: { dom: 'the revenue', noun: ['Revenue', 'Income Tax', 'Treasury', 'Excise'], verb: ['Measure', 'Act', 'Bill'],
    cl: ['a tax of {n1} in the hundred on incomes over {n2},000 guilders a year', 'rising to {n3} in the hundred on incomes over {n4},000 guilders', 'collectors appointed by the Treasury, sitting at {p1} and {p2}', 'every return sealed, and opened only by order of a judge of the circuit', 'the receipts paid into a sinking fund for the debt, reported each {m}'] },
  army: { dom: 'the army', noun: ['Defence', 'Army', 'Militia', 'Frontier'], verb: ['Authorization', 'Establishment', 'Readiness'],
    cl: ['{n1} new companies of foot raised for the frontier posts beyond {p1}', 'the regiments paid {n2} guilders a month, and clothed at the arsenal at {p2}', 'a magazine built at {p1}, holding {n3} thousand pounds of powder', 'the militia of {p2} drilled {n4} days a year at the Republic\u2019s expense', 'the enlistment set at {n5} years, with a bounty of {n6} guilders'] },
  treaty: { dom: 'trade abroad', noun: ['Reciprocal Trade', 'Commerce and Navigation', 'Treaty'], verb: ['Act', 'Agreement', 'Convention'],
    cl: ['the duties on goods from {realm} set at {n1} in the hundred for {n2} years', 'consuls of the Republic received at the ports of {realm}, and theirs at {p1}', 'ships of {realm} charged the same harbour dues at {p1} as our own', 'disputes under the treaty heard by a commission of {n3}, meeting each {m}', 'the treaty laid before the Senate within {n4} days of its signature'] },
  schools: { dom: 'the schools', noun: ['Schools', 'Education', 'Schoolhouse', 'Common Schools'], verb: ['Fund', 'Grant', 'Establishment'],
    cl: ['{n1} new schoolhouses built, in {p1}, {p2} and the counties of the schedule', 'a grant of {n2} guilders a year for every {n3} children on the roll', 'teachers examined by a board at {p1} and paid no less than {n4} guilders a month', 'schooling free to every child from {n5} to {n6} years of age', 'the school at {p2} endowed with {n7} acres of public land'] },
  rail: { dom: 'the railways', noun: ['Railway', 'Branch Line', 'Interstate Rail'], verb: ['Charter', 'Regulation', 'Extension'],
    cl: ['a line chartered from {p1} to {p2}, {n1} miles, on a gauge of {n2} feet', 'fares capped at {n3} cents a mile for passengers and {n4} for goods', 'the company to carry the mails free between {p1} and {p2}', 'level crossings gated wherever the line crosses a post road', 'the charter reviewed by this Congress after {n5} years'] },
  landGrant: { dom: 'public land', noun: ['Homestead', 'Public Land', 'Settlement'], verb: ['Opening', 'Reform', 'Grant'],
    cl: ['{n1},000 acres of public land beyond {p1} opened to settlement', 'each settler granted {n2} acres at {n3} guilders an acre, paid over {n4} years', 'a quarter of the land kept for veterans of the frontier regiments', 'surveys of the {p2} tract finished before {m} of next year', 'no holding sold on within {n5} years of the grant'] },
  mines: { dom: 'the mines', noun: ['Mine Safety', 'Collieries', 'Coal Mines'], verb: ['Inspection', 'Regulation', 'Act'],
    cl: ['every pit in {p1} and {p2} inspected {n1} times a year', 'no boy under {n2} years sent below ground', 'owners answerable for deaths caused by want of timbering, at {n3} hundred guilders to the family', 'ventilation shafts sunk in every seam deeper than {n4} fathoms', 'inspectors appointed by the Board of Mines, reporting each {m}'] },
  fisheries: { dom: 'the fisheries', noun: ['Fisheries', 'Coastal Waters', 'Fishing Fleet'], verb: ['Conservation', 'Protection', 'Act'],
    cl: ['no net of less than {n1} inches drawn in the waters off {p1} between {m} and the autumn', '{n2} cutters stationed at {p1} and {p2} to keep foreign boats off the banks', 'a bounty of {n3} guilders a ton on fish cured at {p2}', 'licences for the fleet renewed each year at {n4} guilders', 'the close season enforced by the harbour master of {p1}'] },
  police: { dom: 'public order', noun: ['Public Order', 'Constabulary', 'Watch'], verb: ['Powers', 'Act', 'Establishment'],
    cl: ['a constabulary of {n1} men established for {p1} and {p2}', 'the watch paid from the county rate, and armed only on the order of a magistrate', 'public meetings of more than {n2} persons notified to the magistrate {n3} days before', 'a lock-up built at {p2}, at no more than {n4} thousand guilders', 'constables answerable to a board chosen by the county'] },
  press: { dom: 'the press', noun: ['Free Press', 'Printers\u2019 Liberty', 'Libel'], verb: ['Reform', 'Act', 'Protection'],
    cl: ['the stamp duty on newspapers printed at {p1} and {p2} repealed', 'truth admitted as a defence in every libel tried before a jury', 'printers\u2019 bonds reduced to {n1} hundred guilders', 'no paper seized without a warrant naming it', 'the proceedings of this Congress printed and sold at {n2} cents'] },
  pensions: { dom: 'the aged', noun: ['Old Age Pension', 'Veterans\u2019 Pension', 'Widows and Orphans'], verb: ['Fund', 'Act', 'Provision'],
    cl: ['a pension of {n1} guilders a month to every person over {n2} without means', 'widows of men killed in the Republic\u2019s service paid {n3} guilders a month', 'claims heard at {p1} and {p2} within {n4} weeks', 'the fund fed by a duty of {n5} cents on spirits', 'orphans kept at the charge of the fund until {n6} years of age'] },
  banking: { dom: 'the banks', noun: ['Banking', 'Currency', 'Savings Bank'], verb: ['Reform', 'Regulation', 'Charter'],
    cl: ['every bank of issue to hold coin equal to a {n1}th of its notes', 'the banks at {p1} and {p2} examined twice a year by the Treasury', 'savings banks allowed to lend on land up to {n2} in the hundred of its worth', 'notes under {n3} guilders withdrawn from circulation within {n4} years', 'a failed bank\u2019s depositors paid before its shareholders'] },
  franchise: { dom: 'the franchise', noun: ['Franchise', 'Ballot', 'Electoral'], verb: ['Reform', 'Act', 'Extension'],
    cl: ['the vote extended to every man of {n1} years paying {n2} guilders in rates', 'the ballot taken in secret, in booths provided at {p1} and {p2}', 'polls open from seven in the morning until eight at night', 'no treating or bribery, on pain of {n3} hundred guilders and the loss of the seat', 'the rolls revised each {m} by the returning officer'] },
  courts: { dom: 'the courts', noun: ['Judiciary', 'Circuit Courts', 'Court'], verb: ['Reorganization', 'Reform', 'Act'],
    cl: ['a circuit court sitting at {p1} and {p2} four times a year', '{n1} new judges appointed, each paid {n2} thousand guilders a year', 'causes under {n3} hundred guilders heard without a jury, and appealed within {n4} days', 'the circuits redrawn so that none holds more than {n5} counties', 'prisoners brought to trial within {n6} weeks of committal'] },
  health: { dom: 'the public health', noun: ['Public Health', 'Clean Water', 'Hospitals'], verb: ['Grant', 'Act', 'Provision'],
    cl: ['clean water piped to {p1} and {p2}, at {n1} thousand guilders', 'a hospital of {n2} beds built at {p1}', 'drains laid in the lower streets of {p2} before the summer', 'boards of health in every town of more than {n3},000 souls', 'a fine of {n4} guilders for fouling a public well'] },
  timber: { dom: 'the forests', noun: ['Forest Reserve', 'Timber', 'Watershed'], verb: ['Conservation', 'Act', 'Protection'],
    cl: ['{n1},000 acres of forest above {p1} set aside as a reserve', '{n2} rangers appointed to keep the cut within the yearly growth', 'no felling within {n3} yards of the streams that feed {p2}', 'licences to cut sold by auction at {p1} each {m}', 'replanting of {n4} trees for every acre cleared'] },
  league: { dom: 'the Pong League', noun: ['Pong League', 'Public Games', 'League Grounds'], verb: ['Charter', 'Act', 'Regulation'],
    cl: ['the grounds of the {p1} club kept open to the public on {n1} days a month', 'a levy of {n2} cents on every ticket sold at a League match, for the town schools', 'matches between the clubs of {p1} and {p2} played under the League\u2019s own rules', 'no match played for stakes beyond {n3} guilders', 'the League\u2019s accounts laid before this Congress each {m}'] },
  academy: { dom: 'the academies', noun: ['Academy', 'Military Academy', 'Academies'], verb: ['Endowment', 'Act', 'Establishment'],
    cl: ['{n1} places at the Academy kept for the sons of {p1} and {p2}', 'cadets paid {n2} guilders a month while under instruction', 'the Academy\u2019s library endowed with {n3} thousand guilders', 'examinations held in public at {p2} each {m}', 'graduates bound to {n4} years in the Republic\u2019s service'] },
  shops: { dom: 'the shops and markets', noun: ['Markets', 'Shop Hours', 'Weights and Measures'], verb: ['Regulation', 'Act', 'Reform'],
    cl: ['the market at {p1} held on {n1} days a week, and its stalls let by the town', 'shops in {p2} closed by nine at night, and all day on the Sabbath', 'weights and measures inspected at {p1} twice a year', 'a stall fee of no more than {n2} cents a day', 'hawkers licensed by the town at {n3} guilders a year'] },
};
const FIELD_KEYS = Object.keys(FIELDS);
const GOODS = ['iron and steel', 'cloth and yarn', 'tools and machines', 'glass, paper and ink', 'salt and sugar', 'rope and sailcloth'];
const TITLE_HEAD = ['', '', 'National', 'Federal', 'Interstate', 'General'];
const KIND_RE = [[/bread|grain|loaf|flour/i, 'breadPrice'], [/levee|flood|river|embank/i, 'levee'], [/tariff|customs|import/i, 'tariff'], [/revenue|tax|treasury|excise/i, 'incomeTax'], [/army|defen|militia|frontier/i, 'army'], [/trade|commerce|treaty|navigation/i, 'treaty'], [/school|educat/i, 'schools'], [/rail/i, 'rail'], [/land|homestead|settle/i, 'landGrant'], [/mine|coal|collier/i, 'mines'], [/fish|fleet|coast|harbo/i, 'fisheries'], [/order|riot|police|constab|watch/i, 'police'], [/press|print|libel/i, 'press'], [/pension|widow|aged|orphan/i, 'pensions'], [/bank|currency|credit/i, 'banking'], [/franchise|ballot|elect|union/i, 'franchise'], [/court|judic/i, 'courts'], [/health|hospital|water/i, 'health'], [/forest|timber/i, 'timber'], [/pong|league|games/i, 'league'], [/academ/i, 'academy'], [/shop|market|weights/i, 'shops'], [/works|employ|relief|road|bridge|commonwealth/i, 'works']];
function kindFromText(t) { return (KIND_RE.find(([re]) => re.test(t)) || [null, 'works'])[1]; }
const GENERIC = /^(a charge on .+ set by the Congress, not the counties|the money to follow the census|a sunset in three sessions)$/i;

function congressOf(C) { return +C.seed?.clock?.congress || 11; }
// who put the amendment abolishing term limits on the chair: read from the register of the chair on the day it was ratified,
// from the save's own register first, then the world's; never from whoever happens to be playing
function limitsSponsor(C) {
  const day = 157, R = C.s?.reg?.pres?.holders || (C.seed?.register || []).find((x) => x && x[0] === 'pres')?.[2] || [];
  const h = R.find((x) => x && (x.f ?? 1) <= day && (x.t == null || x.t > day)) || R.find((x) => x && x.f === day);
  return h?.n || 'the sitting head of state';
}
export function registry(C) {
  const s = C.s; const R = s.corpus && s.corpus.v === 1 ? s.corpus : (s.corpus = { v: 1, seq: 0, hrNext: 401, actNext: 1, congress: congressOf(C), entries: [], titles: [], clauses: [], seeded: false });
  if (!R.seeded) seedRegistry(C, R);
  if ((s.law?.amended || C.seed?.law?.amended || []).includes('limits')) {
    const title = 'Constitutional Amendment Abolishing Term Limits on the Chair';
    const sponsor = limitsSponsor(C);
    const clauses = [
      'Proposed with constitutional influence by ' + sponsor + ' and ratified by majority vote under the constitutional amendment process.',
      'All term limits upon the office of the Sovereign and head of state are hereby abolished; an incumbent Sovereign may stand on the four-term constitutional cycle without cap.',
    ];
    if (!R.entries.some((e) => e.title === title)) {
      const e = addEntry(C, R, { id: 'const-amend-limits', title, domain: 'constitution', kind: 'amendment', sponsor, clauses, day: 157, status: 'law', legacy: true });
      e.hr = 'Const. Amend.'; e.code = 'Const. Amend. (Term Limits)'; e.fate = 'ratified by majority vote under the constitutional amendment process';
    }
    if (Array.isArray(s.statute) && !s.statute.some((x) => x && x.title === title)) {
      s.statute.push({ title, day: 157, fate: 'ratified by majority vote (constitutional amendment)', kind: 'amendment', text: { id: 'const-amend-limits', title, domain: 'constitution', sponsor, clauses } });
    }
  }
  refresh(C, R);
  return R;
}
const isLaw = (e) => e.status === 'law' || e.status === 'passed';
function statusOfFate(f) { f = String(f || ''); if (/^signed|law over/i.test(f)) return 'law'; if (/^carried/i.test(f)) return 'passed'; if (/before the Senate/i.test(f)) return 'before the Senate'; if (/reject|vetoed|failed|died|not called/i.test(f)) return 'defeated'; return 'pending'; }

function remember(R, title, clauses) {
  if (title) { const f = fpTitle(title); if (f && !R.titles.includes(f)) R.titles.push(f); }
  for (const c of clauses || []) { const f = fpClause(c); if (f && !R.clauses.includes(f)) R.clauses.push(f); }
}
function findEntry(R, b) {
  if (!b || !R) return null;
  if (b.cid) { const e = R.entries.find((x) => x.cid === b.cid); if (e) return e; }
  if (b.id != null) { const e = R.entries.find((x) => x.id === b.id); if (e) return e; }
  return R.entries.find((x) => x.title === b.title) || null;
}
function addEntry(C, R, o) {
  const e = { cid: ++R.seq, id: o.id ?? null, hr: 'H.R. ' + (R.hrNext++), code: null, title: o.title, domain: o.domain || '', kind: o.kind || null, sponsor: o.sponsor || '', clauses: (o.clauses || []).slice(0, 10), links: o.links || [], relation: o.relation || null, status: o.status || 'introduced', day: o.day ?? C.s.day, legacy: !!o.legacy };
  R.entries.push(e); remember(R, e.title, e.clauses);
  return e;
}
function giveAct(R, e) { if (e.code && !isLaw(e)) e.code = null; if (!e.code && isLaw(e)) e.code = 'Act ' + roman(R.congress) + '-' + (R.actNext++); }
function renumberActs(R) {
  const laws = R.entries.filter(isLaw); if (laws.every((e, i) => e.code === 'Act ' + roman(R.congress) + '-' + (i + 1))) return;
  const map = new Map(); laws.forEach((e, i) => { const c = 'Act ' + roman(R.congress) + '-' + (i + 1); if (e.code) map.set(e.cid, [e.code, c]); e.code = c; });
  R.actNext = laws.length + 1;
  for (const e of R.entries) for (const l of e.links || []) { const m = map.get(l.cid); if (m && m[0] !== m[1]) { l.code = m[1]; l.text = String(l.text).split(m[0] + ',').join(m[1] + ','); } }
}
const byCid = (R, cid) => R.entries.find((x) => x.cid === cid) || null;
function liveCode(R, l) { const p = byCid(R, l.cid); return p ? (p.code || p.hr) : l.code; }
function liveText(R, l) { const p = byCid(R, l.cid); if (!p) return l.text; const now = p.code || p.hr; return now === l.code ? l.text : String(l.text).split(l.code + ',').join(now + ','); }

function seedRegistry(C, R) {
  R.seeded = true; const s = C.s;
  for (const x of (s.statute || []).slice().reverse()) {
    if (!x || !x.title) continue;
    const id = x.text?.id ?? null;
    let e = id != null ? R.entries.find((y) => y.id === id) : R.entries.find((y) => y.title === x.title && y.legacy);
    if (!e) e = addEntry(C, R, { id, title: x.title, domain: x.text?.domain || '', kind: x.kind || null, sponsor: x.text?.sponsor || '', clauses: x.text?.clauses || [], day: x.day, legacy: true });
    else if (x.text?.clauses?.length && !e.clauses.length) e.clauses = x.text.clauses.slice(0, 10);
    const st = statusOfFate(x.fate);
    if (st !== 'pending') e.status = st;
    e.fate = x.fate; giveAct(R, e);
    remember(R, x.title, x.text?.clauses);
  }
  for (const b of [s.senateBill, s.bill, ...(s.hopper || []), ...(s.desk || [])]) {
    if (!b || !b.title) continue;
    let e = findEntry(R, b);
    if (!e) e = addEntry(C, R, { id: b.id, title: b.title, domain: b.domain, kind: b.kind, sponsor: b.sponsor, clauses: b.clauses, day: b.introDay ?? s.day, legacy: !b.cid, status: b === s.senateBill ? 'before the Senate' : 'introduced' });
    if (b === s.senateBill && e.status === 'introduced') e.status = 'before the Senate';
    if (!b.cid) { b.cid = e.cid; b.hr = b.hr || e.hr; }
  }
}

export function refresh(C, R = C.s.corpus) {
  if (!R) return; const s = C.s;
  for (const x of s.statute || []) {
    if (!x?.title) continue; const id = x.text?.id ?? null;
    let e = id != null ? R.entries.find((y) => y.id === id) : null;
    if (!e) e = R.entries.find((y) => y.title === x.title);
    if (!e) e = addEntry(C, R, { id, title: x.title, domain: x.text?.domain || '', sponsor: x.text?.sponsor || '', clauses: x.text?.clauses || [], day: x.day, legacy: true });
    const st = statusOfFate(x.fate);
    if (st !== 'pending' && !(e.status === 'law' && st !== 'law')) e.status = st;
    if (x.fate) e.fate = x.fate;
    if (x.text?.clauses?.length) { const extra = x.text.clauses.filter((c) => !e.clauses.includes(c)); if (extra.length) { e.clauses = e.clauses.concat(extra).slice(0, 12); remember(R, null, extra); } }
    giveAct(R, e);
  }
  for (const b of [s.bill, s.senateBill, ...(s.hopper || [])]) {
    if (!b?.cid) continue; const e = R.entries.find((y) => y.cid === b.cid); if (!e) continue;
    if (e.id == null && b.id != null) e.id = b.id;
    const extra = (b.clauses || []).filter((c) => /^as amended:/i.test(c) && !e.clauses.includes(c)); if (extra.length) e.clauses = e.clauses.concat(extra).slice(0, 14);
  }
  for (const e of R.entries) if (e.code && !isLaw(e)) e.code = null;
  renumberActs(R);
}

function worldFigures(C) {
  const s = C.s, E = s.eco || {};
  const states = (C.seed?.states || []).map((x) => x.n).filter(Boolean);
  return { places: [...HOME, ...states.filter((x) => !HOME.includes(x))], treasury: Math.round(s.money?.treasury ?? 0), bread: Number(s.bread || 2.4), unemp: E.unemp ?? 0.08, realms: ['the Reach', 'the Free Marches', 'the Horn League', 'the Pale', 'the Rift', 'the Salt Isles'] };
}
function fillClause(t, W, r) {
  const p = () => pick(r, W.places), p1 = p(); let p2 = p(); for (let i = 0; i < 6 && p2 === p1; i++) p2 = p();
  const N = { n1: between(r, 3, 240), n2: between(r, 2, 60), n3: between(r, 2, 40), n4: between(r, 3, 30), n5: between(r, 2, 14), n6: between(r, 10, 16), n7: between(r, 20, 400, 10) };
  if (/loaf/.test(t)) N.n1 = Math.max(1.2, W.bread * (0.8 + r() * 0.2)).toFixed(2);
  if (/schooling free/.test(t)) { N.n5 = between(r, 5, 7); N.n6 = between(r, 13, 16); }
  if (/companies of foot/.test(t)) N.n1 = between(r, 2, 12);
  return t.replace(/\{(n\d)\}/g, (_, k) => N[k]).replace(/\{ord3\}/g, ord(between(r, 2, 5))).replace(/\{p1\}/g, p1).replace(/\{p2\}/g, p2).replace(/\{m\}/g, pick(r, MONTHS)).replace(/\{g\}/g, pick(r, GOODS)).replace(/\{realm\}/g, pick(r, W.realms));
}
function uniqueClause(R, make) {
  for (let i = 0; i < 50; i++) { const c = make(i); const f = fpClause(c); if (f && !R.clauses.includes(f)) return c; }
  let k = 1, c; do { c = make(k) + ', as entered in the register of the ' + ord(k + 1) + ' session'; k++; } while (R.clauses.includes(fpClause(c)) && k < 300);
  return c;
}
function uniqueTitle(R, make) {
  for (let i = 0; i < 80; i++) { const t = make(i); if (t && !R.titles.includes(fpTitle(t))) return t; }
  let k = 2, t; do { t = make(k) + ' of the ' + ord(k) + ' Session'; k++; } while (R.titles.includes(fpTitle(t)) && k < 300);
  return t;
}

const nameOf = (e) => (e.code || e.hr) + ', the ' + e.title;
const RELW = { amends: 3, expands: 2.2, builds: 2, carves: 1.6, repeals: 1.2 };

function chooseRelation(R, r, kind) {
  // an ordinary act does not amend, fund or carve an exemption from the Charter: amendments to it are left out of the pool
  const laws = R.entries.filter((e) => isLaw(e) && !e.superseded && e.kind !== 'amendment' && e.domain !== 'constitution'), lost = R.entries.filter((e) => e.status === 'defeated' && !e.superseded);
  if (!laws.length && !lost.length) return { rel: 'new' };
  const opts = [];
  if (laws.length) for (const k of Object.keys(RELW)) opts.push([k, RELW[k]]);
  if (lost.length) opts.push(['revives', 1.6]);
  opts.push(['new', laws.length > 3 ? 1.2 : 2.5]);
  let t = r() * opts.reduce((a, b) => a + b[1], 0), rel = 'new';
  for (const [k, w] of opts) { t -= w; if (t <= 0) { rel = k; break; } }
  if (rel === 'new') return { rel };
  const pool = rel === 'revives' ? lost : laws;
  const same = pool.filter((e) => e.kind && e.kind === kind);
  return { rel, parent: (same.length && r() < 0.6) ? pick(r, same) : pick(r, pool) };
}
function sectionOf(parent, r) { const n = Math.max(1, (parent.clauses || []).filter((x) => !/^as amended:/i.test(x)).length); return 1 + Math.floor(r() * Math.min(n, 6)); }
function legacyClauses(R, parent) {
  if (parent.clauses && parent.clauses.length) return parent.clauses;
  const F = FIELDS[parent.kind && FIELDS[parent.kind] ? parent.kind : kindFromText(parent.title + ' ' + (parent.domain || ''))];
  let h = 7; for (const ch of String(parent.title)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rr = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  const W = { places: HOME.concat(['Vlissingen', 'Zeeland', 'Coalport', 'Grantham', 'Marion']), bread: 2.4, realms: ['the Reach'] };
  parent.clauses = F.cl.slice(0, 4).map((c) => fillClause(c, W, rr)); parent.inferred = true;
  return parent.clauses;
}
function clauseAt(parent, sec) { const L = (parent.clauses || []).filter((x) => !/^as amended:/i.test(x)); const c = L[sec - 1]; return c ? String(c) : null; }

function linkClauses(rel, parent, sec, W, r, F) {
  const P = nameOf(parent), old = clauseAt(parent, sec), oldT = old ? '\u201c' + old + '\u201d' : 'the provision on ' + (parent.domain || 'the matter');
  const n1 = between(r, 5, 60), n2 = between(r, 2, 12), p1 = pick(r, W.places), yr = between(r, 2, 7);
  const fresh = () => fillClause(pick(r, F.cl), W, r);
  if (rel === 'amends') return ['section ' + sec + ' of ' + P + ' is amended by striking ' + oldT + ' and inserting \u201c' + fresh() + '\u201d', 'the amendment of ' + P + ' to take effect on the first day of ' + pick(r, MONTHS) + ', and not before'];
  if (rel === 'expands') return ['the sum provided under ' + P + ' increased by ' + fmtF(between(r, 80, 900, 10) * 1000) + ', to carry out ' + (old ? 'its section ' + sec : 'its purposes') + ' in ' + p1 + ' and the counties around it', n1 + ' further posts created to administer ' + P + ', appointed within ' + n2 + ' months'];
  if (rel === 'builds') return ['the provisions of ' + P + ' extended to ' + p1 + ' and to every district named in the schedule', fresh()];
  if (rel === 'carves') return [p1 + ' and the small holders there exempted from section ' + sec + ' of ' + P + ' for ' + yr + ' years', 'the exemption from ' + P + ' claimed in writing before the collector at ' + p1 + ', and reviewed by this Congress after ' + Math.max(1, yr - 1) + ' years'];
  if (rel === 'repeals') return ['section ' + sec + ' of ' + P + ' (' + oldT + ') is repealed', 'anything done under the repealed section of ' + P + ' stands, and nothing in it is revived after ' + yr + ' years'];
  if (rel === 'revives') return ['the measure defeated as ' + P + ' brought in again, with its section ' + sec + ' struck out and \u201c' + fresh() + '\u201d put in its place', 'the revived ' + parent.title + ' to lapse after ' + yr + ' years unless this Congress renews it, the compromise offered to those who voted against it'];
  return [];
}
export function linkText(rel, parent, sec) {
  const P = nameOf(parent);
  return rel === 'amends' ? 'Amends Sec. ' + sec + ' of ' + P : rel === 'repeals' ? 'Repeals Sec. ' + sec + ' of ' + P : rel === 'expands' ? 'Expands funding under ' + P : rel === 'carves' ? 'Carves an exemption from Sec. ' + sec + ' of ' + P : rel === 'revives' ? 'Revives, as a compromise, ' + P + ' (' + (parent.fate || 'defeated') + ')' : 'Builds on ' + P;
}
function relTitle(rel, parent, r, W) {
  const tailWord = /\s+Bill$/i.test(parent.title) ? 'Bill' : 'Act';
  const short = parent.title.replace(/\s+(Act|Bill)$/i, '').replace(/\s+(Amendment|Repeal|Compromise)$/i, '').replace(/\s+Extension and Funding/gi, '').replace(/\s+Extension to .+$/i, '').replace(/^.+ Exemption from the /i, '').trim() || parent.title;
  const p = pick(r, W.places);
  if (rel === 'amends') return short + ' Amendment ' + tailWord;
  if (rel === 'expands') return short + ' Extension and Funding Act';
  if (rel === 'builds') return short + ' Extension to ' + p + ' Act';
  if (rel === 'carves') return p + ' Exemption from the ' + short + ' Act';
  if (rel === 'repeals') return short + ' Repeal ' + tailWord;
  if (rel === 'revives') return short + ' Compromise ' + tailWord;
  return '';
}

export function enliven(C, b, r, opt = {}) {
  if (!b || !C?.s) return b;
  const R = registry(C); const W = worldFigures(C);
  let kind = b.kind && FIELDS[b.kind] ? b.kind : null;
  if (!kind) { const t = (b.title || '') + ' ' + (b.domain || ''); kind = kindFromText(t); }
  if (!opt.kind && !b.mine && r() < 0.14) kind = pick(r, ['league', 'academy', 'shops']);
  let F = FIELDS[kind];
  const { rel, parent } = chooseRelation(R, r, kind);
  if (parent && rel !== 'builds') { const pk = parent.kind && FIELDS[parent.kind] ? parent.kind : kindFromText(parent.title + ' ' + (parent.domain || '')); if (pk && FIELDS[pk]) { kind = pk; F = FIELDS[pk]; } }
  if (parent) legacyClauses(R, parent);
  const sec = parent ? sectionOf(parent, r) : 0;
  const links = parent ? [{ rel, cid: parent.cid, code: parent.code || parent.hr, hr: parent.hr, title: parent.title, section: sec, text: linkText(rel, parent, sec) }] : [];
  const last = (n) => String(n || '').split(' ').slice(-1)[0];
  const title = uniqueTitle(R, (i) => {
    if (parent) {
      const t = relTitle(rel, parent, r, W); if (i === 0) return t;
      const p = W.places[Math.floor(r() * W.places.length)];
      const base = t.replace(/ (Act|Bill)$/, ''), tw = /Bill$/.test(t) ? 'Bill' : 'Act';
      const v = [base + ' for ' + p + ' ' + tw, 'Second ' + base + ' ' + tw, p + ' ' + base + ' ' + tw, base + ' (No. ' + (i + 1) + ') ' + tw, base + ' of the ' + ord(i + 1) + ' Session ' + tw];
      return v[i % v.length].replace(/\s+/g, ' ');
    }
    const noun = pick(r, F.noun), tail = pick(r, ['Act', 'Act', 'Bill']), head = pick(r, TITLE_HEAD), p = pick(r, W.places);
    const forms = [(head ? head + ' ' : '') + noun + ' ' + pick(r, F.verb) + ' ' + tail, noun + ' ' + pick(r, F.verb) + ' for ' + p + ' ' + tail, p + ' ' + noun + ' ' + tail, (b.sponsor ? last(b.sponsor) + ' ' : '') + noun + ' ' + pick(r, F.verb) + ' ' + tail];
    // a kind whose own word is Act or Bill closes the title itself: never 'Military Academy Act Act'
    return forms[Math.floor(r() * forms.length)].replace(/\s+/g, ' ').trim().replace(/\b(Act|Bill) (Act|Bill)$/, '$1');
  });
  const clauses = [];
  const seen = new Set();
  const push = (c) => { const u = uniqueClause(R, () => c); if (seen.has(fpClause(u))) return; seen.add(fpClause(u)); clauses.push(u); R.clauses.push(fpClause(u)); };
  if (parent) for (const c of linkClauses(rel, parent, sec, W, r, F)) push(c);
  const want = parent ? between(r, 2, 3) : between(r, 3, 5);
  const order = F.cl.map((c, i) => [i, r()]).sort((a, b2) => a[1] - b2[1]).map((x) => x[0]);
  for (let i = 0; i < want; i++) { const tpl = F.cl[order[i % order.length]]; const c = uniqueClause(R, () => fillClause(tpl, W, r)); if (clauses.some((x) => x.includes(c))) continue; push(c); }
  if (!parent && r() < 0.35 && b.sponsor) push('a first call on the money for ' + (b.state || pick(r, W.places)) + ' and the counties around it, as ' + last(b.sponsor) + ' asked');
  const treas = W.treasury > 0 ? 'the Treasury standing at ' + fmtF(W.treasury) : 'the Treasury drawn down to nothing';
  const preamble = parent
    ? 'Whereas ' + nameOf(parent) + ' ' + (isLaw(parent) ? 'is law' : 'was ' + (parent.fate || 'defeated')) + ', and ' + pick(r, ['its working has shown where it falls short', 'the country has changed since it was written', 'the districts it touches have asked for it to be set right']) + '; and whereas ' + treas + '; this bill ' + links[0].text.charAt(0).toLowerCase() + links[0].text.slice(1) + '.'
    : 'Whereas ' + pick(r, ['the ' + F.dom.replace(/^the /, '') + ' of ' + pick(r, W.places) + ' can no longer be left as it is', 'petitions from ' + pick(r, W.places) + ' have lain on the clerk\u2019s table since the spring', 'the question of ' + F.dom.replace(/^the /, '') + ' has been put off for three sessions']) + '; and whereas ' + treas + '; be it enacted as follows.';
  const e = addEntry(C, R, { id: b.id, title, domain: F.dom, kind, sponsor: b.sponsor, clauses, links, relation: rel, status: 'introduced', day: C.s.day });
  remember(R, title, clauses);
  Object.assign(b, { title, domain: F.dom, kind, clauses, preamble, links, relation: rel, cid: e.cid, hr: e.hr, living: true });
  b.why = parent ? links[0].text + '. ' + (b.sponsor || 'The sponsor') + ' brought it in on day ' + C.s.day + '.' : (b.sponsor || 'The sponsor') + ' brought it in on day ' + C.s.day + '.';
  if (b.args) {
    const ref = parent ? ' ' + links[0].text + ', and that is the point of it.' : '';
    b.args = { pro: ['Read section 1: ' + clauses[0] + '.' + ref, ...(b.args.pro || []).slice(0, 2)], con: ['Section ' + Math.min(2, clauses.length) + ': ' + (clauses[1] || clauses[0]) + '. Who pays for that?' + (parent ? ' And why reopen ' + nameOf(parent) + '?' : ''), ...(b.args.con || []).slice(0, 2)], ask: b.args.ask || [] };
  }
  return b;
}

// a bill from before the corpus still waiting in the hopper (or on the floor before it has been debated) is written
// again as a living bill when its turn comes, unless it is one of your own or a declaration of war
export function enlivenWaiting(C, b, r) {
  if (!b || b.living || b.mine || b.war || b.oversight) return b;
  // an amended bill keeps its text, wherever it is: the amendments were made to that text, and it is kept with them
  if (b.amended?.length || b.orig) return b;
  // a bill on the floor or beyond keeps the text it was heard on; one still in committee may be written again as a living bill
  if (b === C.s.bill && b.stage && b.stage !== 'committee') return b;
  const R = registry(C); const e = findEntry(R, b);
  // every waiting bill from before the corpus is written again as a living bill
  const id = b.id;
  if (e) e.superseded = true;
  enliven(C, b, r);
  b.id = id; const ne = R.entries.find((x) => x.cid === b.cid); if (ne) ne.id = id;
  return b;
}

export function linksOf(C, b) {
  if (!b) return [];
  const R = C?.s?.corpus;
  let L = b.links?.length ? b.links : (R ? findEntry(R, b)?.links : null) || [];
  if (R && L.length) L = L.map((l) => ({ ...l, code: liveCode(R, l), text: liveText(R, l) }));
  return L;
}
export function lineageLines(C, b) { return linksOf(C, b).map((l) => l.text); }
export function codeOf(C, b) { if (!b) return ''; if (b.hr) return b.hr; const e = C?.s?.corpus ? findEntry(C.s.corpus, b) : null; return e?.hr || ''; }
export function actOf(C, b) { const e = C?.s?.corpus ? findEntry(C.s.corpus, b) : null; return e?.code || ''; }

// debate that takes up the numbered sections and the earlier law the bill touches
export function debateLines(C, b, r = Math.random) {
  if (!b || b.oversight) return [];
  const cl = (b.clauses || []).filter((c) => !/^as amended/i.test(c)); if (!cl.length) return [];
  const L = linksOf(C, b), out = [];
  const i1 = Math.floor(r() * cl.length), i2 = (i1 + 1) % cl.length;
  out.push('Section ' + (i1 + 1) + ' \u2014 ' + cl[i1] + ' \u2014 is the clause this committee must settle before anything else.');
  if (cl.length > 1) out.push('And section ' + (i2 + 1) + ': ' + cl[i2] + '. I want to know who wrote it, and for whom.');
  for (const l of L) {
    const P = l.code + ', the ' + l.title;
    out.push(l.rel === 'amends' ? l.text + '. We passed ' + P + '; if its section ' + l.section + ' was right then, why strike it now? If it was wrong, why did we pass it?'
      : l.rel === 'repeals' ? l.text + '. A repeal is a confession that this House got it wrong. Let the sponsor say so plainly.'
      : l.rel === 'expands' ? l.text + '. More money for the same purpose. Show us what the first money bought before we vote more.'
      : l.rel === 'carves' ? l.text + '. An exemption for one district is a door; every district will come knocking at it.'
      : l.rel === 'revives' ? l.text + '. The House refused it once. What has changed, besides the section they struck out?'
      : l.text + '. Then let it be judged by how ' + P + ' has worked, not by its promises.');
  }
  return out;
}

// how a member's own priorities answer the bill's concrete sections and the law it touches: -0.25..0.25
export function clauseLean(C, b, prio = {}, state = '') {
  if (!b) return 0; const text = (b.clauses || []).join(' ') + ' ' + (b.title || '');
  let d = 0; const hit = (re) => re.test(text);
  if (hit(/tax|duty|tariff|levy|treasury|fund|sum|guilders|cost/i)) d += (prio.econ || 0) / 400;
  if (hit(/exempt|repeal|liberty|secret|warrant|jury|press/i)) d += (prio.lib || 0) / 400;
  if (hit(/army|regiment|frontier|defen|magazine|militia|cadet/i)) d += (prio.def || 0) / 400;
  if (hit(/school|pension|relief|hospital|wage|poor|children|widow/i)) d += (prio.wel || 0) / 400;
  if (state && text.includes(state)) d += 0.06;
  for (const l of linksOf(C, b)) { if (l.rel === 'repeals') d -= (prio.econ || 0) / 800; if (l.rel === 'expands') d += (prio.wel || 0) / 800; }
  return Math.max(-0.25, Math.min(0.25, d));
}
