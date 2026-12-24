// The in-between of a bill. Members who want what a bill is for still argue how much, where first, how fast and who is
// left out; members against it say what would bring them round. The department's witness answers for the figure the
// bill chose and says what another figure would do, in the bill's own numbers. These are the arguments heard in the
// room: they move no vote by themselves (the docket and the whip keep the count).
import { KINDS, argsOf } from './lawbook.js';

const fmtF = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const costText = (c) => (c == null || c === '' ? null : typeof c === 'number' ? (c < 0 ? `${fmtF(-c)} a year raised` : fmtF(c)) : String(c));

// ------------------------------------------------------------------ the department's answer to each middle-ground ask
// one answer for each of a kind's asks, in the lawbook's order: what the change costs, who it leaves out, and the line
// the department could hold
const ANS = {
  breadPrice: [
    'Most of the mills in the valleys are that size, Member. Exempt them and the price holds in the towns and slips in the country, where the loaf is dearest already. Draw the line at half that and the department could defend it.',
    'The department would welcome the House watching it. But three months puts a vote in the middle of the harvest, and a price that may move within the season is a price the millers will wait out. Every six months, with the House free to call it in early.',
    'It is the fairest ask in the room and the dearest. The crop is in the barns at the old price; pay it in full and the Treasury\u2019s share of this bill about doubles this year. Pay it on what was sold before the act, and the early sellers are whole.',
  ],
  levee: [
    'The survey ranks the miles by what floods first, not by whose state they lie in. Write one state into the first list and every Member will want the next line. Put the survey\u2019s own list in the act, and every Member can see where their state falls on it.',
    'Fair, and not cheap: the new line takes the best bottom land in most of those counties. Pay the assessed value and the bill costs about a third more; pay it over five years and the counties can carry their share.',
    'A board from the state knows the river. A board from the state also knows the landowners. The department would take it if one seat in three is an engineer\u2019s, answerable here.',
  ],
  works: [
    'The first list is drawn on traffic and the state of the old crossings. If the Member\u2019s bridge is on the survey it will be on the list in its turn. Name it in the act and the act becomes a list of names.',
    'At the county rate the same money takes on about a fifth more men, and it does not pull hands off the farms at harvest. It also tells a man in a poor county that his day is worth less. The department chose the capital\u2019s rate on purpose; it would not die on it.',
    'Keep the contracts in the state and the money stays where the work is. You also get one bidder where there were five, and you pay his price. Give the state\u2019s firms the first look and the open bid after, and you keep most of both.',
  ],
  tariff: [
    'A duty on goods nobody here makes protects nobody; it only taxes the buyer. The department would take a schedule of exemptions. It would not take one written by each Member for their own state.',
    'A date in the act brings the question back to this House, which is where it belongs. The trade will plan for the date, though, and come asking for more time in the fourth year. Five years, with a review in the third.',
    'The docks lose trade under any duty; that is the point of one. Compensate them from the receipts and the duty raises less than it says. A tenth of the receipts to the port towns for three years would not break it.',
  ],
  incomeTax: [
    'Raise it for them and you have to say in law who is a farmer, and every lawyer in the capital becomes one. Raise it for everyone and the revenue falls by about a quarter. The department would rather an allowance for a working farm, written plainly.',
    'A cap in the act is a promise that this House will not move the rate quietly. The department can live with a cap. It cannot live with one below the rate the bill sets.',
    'The states would collect it as they collect their own taxes: well in some, hardly at all in others. If the states appoint, the Treasury audits, and a state that collects short makes up the difference.',
  ],
  army: [
    'Regiments raised at home fill quickly and desert slowly. Garrisoned at home, they are where the frontier is not. Raise it there and post it where it is needed; that is how every good regiment we have was made.',
    'Three works can make the guns. Spread the order and each gun costs a little more and comes a little later, and you have three works that know how when the next order comes. The department would split it two ways.',
    'Two quiet years is what it looks like when the regiments are doing their work, Member. Disband them then and the frontier learns to wait two years. A review by this House after three, and the regiments stand or fall on a vote.',
  ],
  treaty: [
    'A quota on their iron is the first thing their envoy will ask us to drop, and they will answer it on our grain. Keep it for two years and let it fall by thirds; the works get time and the treaty keeps its word.',
    'A review is reasonable. A treaty that may lapse in three years is one their merchants will not build a warehouse for. Review it in three, and let it run unless this House votes it down.',
    'The ports named first get the ships first, and the Member knows it. The schedule follows the depth of water and the rail. If the Member\u2019s ports have both, they are on it.',
  ],
  schools: [
    'The counties know their children. Some of them also teach whatever the loudest man in the county believes. Leave the rest to the counties above a floor: reading, figures and the Republic\u2019s own history, examined by the board.',
    'The schedule is drawn on which counties have no school at all. If the Member\u2019s three have none, they are on it already. If they have one each, there are counties with nothing that should come first.',
    'The department will take that without argument. A school year that fights the harvest loses. Six weeks, set by the county, and the time made up in the winter.',
  ],
  rail: [
    'Every mile of detour is paid for twice: once in the laying and once in every ton carried for the life of the line. If the county seat is within ten miles of the surveyed route, a spur is the cheaper answer.',
    'Halve the grant and the company raises less against it, and lays the line more slowly, or not at all through the poorest stretch. Keep the grant and take back whatever is unsold in ten years: that takes out the windfall without starving the work.',
    'Coal is a third of what the line would carry. Cap it and the company makes it up on everything else, or does not build. A cap on coal for households, not for the works, is a line the department could hold.',
  ],
  landGrant: [
    'Reserve the timber and the settlers clear their ground by burning what they may not sell. Let them sell what they clear, and keep the standing forest above the watershed to the Republic.',
    'Without a road the first winter kills the stock and the second empties the tract; the department has seen it happen. With one, the act costs more and starts a year later. A road to the first third of the tract before anyone is sent: that is the department\u2019s own preference.',
    'The land belongs to the Republic, not to the state it lies in. Give one state\u2019s people first call and the next act does the same for another state against yours. First call for those already farming the edge of the tract is fair, and the department would write it.',
  ],
  mines: [
    'Three years is three more years of the accidents the limit is for. The owners can find a second shift in one. The department would take eighteen months for the deep pits and none for the rest.',
    'An inspector who has worked a seam knows where it will fall. The department wants them, and examined besides, so the owners cannot fill the posts with their own foremen.',
    'Small pits kill more men for every ton than the big ones; they cannot afford the timber. Exempt them from the hours if the Member must. Not from the inspector.',
  ],
  fisheries: [
    'The fleets know when the fish run. Each fleet also wants the other to stop first. Let the fleets propose the months and the Board fix them, and the fish get a vote as well.',
    'The yards that can build a cutter can be counted on one hand, and the Member\u2019s may be one of them. Build them where they can be built soonest: the patrol is needed this season, not when a new yard is finished.',
    'Double it and the fund helps fewer families, but the ones it helps have nothing else. The department would double it for widows and shorten the term for everyone else.',
  ],
  police: [
    'Three days is enough to charge someone who did something and too short to hold someone on a rumour, which is the Member\u2019s point. The department could work with three if a judge may extend it once, in writing.',
    'A year is about how long it takes to train a constabulary. Withdraw it then and the Republic has paid to train men for the state militia. Review it at a year, and let this House decide.',
    'Name them and the next riot will call itself a union meeting. Leave them out and the sheriffs will use the act against them, as the Member fears. Exempt any meeting held under its own roof, and the street stays the sheriff\u2019s.',
  ],
  press: [
    'A right of reply is the most reasonable thing asked in this hearing and the hardest to enforce. Who decides the reply is fair, and how long it runs? A reply of equal length, on the same page, within a week: the department could write that.',
    'Keep the stamp on the big papers and they split into small ones to escape it. A stamp on circulation above a line is cleaner, and it still lets the small papers live.',
    'A printer in the back counties should not have to travel four days to answer for the paper. There are not judges enough for every county. There are enough for every circuit, and that is half the distance.',
  ],
  pensions: [
    'Two years saves about a fifth of the cost, and leaves out the ones who worked hardest, because they are the ones who do not reach the higher age. The department would rather test it for means than raise it.',
    'The veterans have a claim on this Republic nobody in this room disputes. Pay them first and the others wait a year longer; pay both at once and the duty on spirits has to rise. The committee will have to choose which.',
    'Waive it and the farm hands draw what they have not paid in, and the rest pay the difference. Halve it for farm hands and nobody is carrying anybody.',
  ],
  banking: [
    'Halve it and the small depositor is still whole, and the large depositor watches the bank, which is what large depositors should do. The department could live with the guarantee halved above a line.',
    'The country banks are the ones that fail. They are also the ones that lend to farms nobody in the capital will lend to. Give them a lower reserve, not none, and three years to reach it.',
    'A state examiner knows the bank, and dines with its directors. Let the states examine, and the Treasury examine the examiners every second year, without notice.',
  ],
  franchise: [
    'Phased out over two elections, it keeps the poorest off the rolls for two more elections. Abolished at once, the counties that lived on it have to find the money in a season. Phase it over one election, and pay the counties the difference for that year.',
    'The states printed their own before, and some printed them in colours that showed the clerk how a man voted. Let the states print, to a form this Congress sets, on plain paper.',
    'If a man of eighteen can be called to the colours he can be called to the poll; the Member has heard the argument. Keep twenty-one for the poll, and lower it for anyone who has served.',
  ],
  courts: [
    'One by one is how the Constitution reads, and the department will not argue against it. It also means the circuits sit empty through a session of confirmations. Confirm them in pairs, one from each list.',
    'The circuits are drawn on the caseload. If the Member\u2019s state has the cases, it will have the seat. If it does not, a court that sits there twice a year is the honest answer.',
    'Half and half is fair today, and a bargain the next majority will break. The department would take a rule that no more than half come from any one party.',
  ],
  health: [
    'The department agrees the first hospitals belong where there are none. But a hospital in a county of two thousand stands half empty while the town next door turns people away. Counties with none and more than five thousand people first.',
    'A Board answerable to the states closes a well in one state and not in the next, and the fever does not stop at the line. Let the states name its members, and the Board answer here.',
    'Trained at the state colleges, the doctors stay in the state, and that is the best argument for it. The colleges cannot train enough of them yet. Half from the state colleges, rising as they can.',
  ],
  timber: [
    'Waive it for the local mills and every mill discovers it is local. Halve it for any mill within the county, and audit them.',
    'Halve the reserve and you keep the timber and lose the watershed, which is why the line was drawn where it is. If the Member wants it smaller, take it from the lower slopes, not the high ground.',
    'Local men know the woods and the men who cut them; some of them are the men who cut them. Hire locally, and move them between counties every two years.',
  ],
};
// the ask a sponsor's own town brings on itself
const TOWN_ASK = /^the first call on the money moved from (.+) to my own counties$/i;

// which kind and which of its asks a line of a bill's args is, read back from the lawbook's own words
let ASK_RE = null;
function askIndex(t) {
  if (!ASK_RE) ASK_RE = KINDS.flatMap((K) => (K.ask || []).map((a, i) => ({ k: K.k, i, re: new RegExp('^' + esc(a).replace(/\\\{\w+\\\}/g, '.+?') + '$', 'i') })));
  const s = String(t || '').trim(); return ASK_RE.find((x) => x.re.test(s)) || null;
}
// the asks that belong to the bill as it now reads: a bill the corpus has written into another field keeps only its own
export function asksOf(b, C) {
  const out = [];
  let args = b?.args; if (!args && C && b) { try { args = argsOf(C, b)?.args; } catch (e) { args = null; } }
  for (const t of args?.ask || []) {
    const tm = String(t).match(TOWN_ASK); if (tm) { out.push({ t, town: tm[1] }); continue; }
    const ix = askIndex(t); if (!ix || !ANS[ix.k]) continue;
    if (b.kind && ix.k !== b.kind) continue;
    out.push({ t, k: ix.k, i: ix.i });
  }
  return out;
}
export function answerAsk(G, b, a, A = 'Member') {
  if (a.town) return `The first call went to ${a.town} because that is where the need is worst on the department\u2019s own survey, ${A}. Move it, and the money moves away from the worst of it. Share it, a third each to the next two counties on the list, and the department could defend that.`;
  return (ANS[a.k]?.[a.i] || 'The department could live with it if the cost is found. It would rather the committee wrote it in plainly than left it to the regulations.').replace(/\bMember\b/g, A);
}

// ------------------------------------------------------------------ the figures a bill's sections set
const CMP = /(?:over|under|beyond|above|more than|less than|deeper than|fewer than)\s*$/i, NOCMP = /no (?:more|less) than\s*$/i;
const AGEW = /\b(?:age|boy|boys|child|children|person|persons|citizen|citizens|widow|widows|orphans?|man|men)\b/;
function classify(pre, post, c) {
  const P = post.toLowerCase(), Q = pre.toLowerCase(), C = c.toLowerCase(), near = (Q + ' ' + P);
  if (/^(?:st|nd|rd|th)\b/.test(P) || /gauge of\s*$/.test(Q)) return null;
  if (/^\s*in the hundred/.test(P)) { if (/up to\s*$/.test(Q)) return null; return /tax|dut(?:y|ies)|levy|drawback|tariff|incomes?\b/.test(C) ? 'rate' : 'pct'; }
  // an age: "of 21 years", "under 12 years", "over 65", "from 5 to 14 years of age", "the age of 14"
  const minAge = /\bno (?:boy|boys|child|children)\b/.test(C);
  if (/^\s*years? of age/.test(P) || /\bage of\s*$/.test(Q)) return minAge ? 'minage' : 'age';
  if (/(?:under|over|from|until|of|aged)\s*$/.test(Q) && /^\s*(?:years?\b(?!\s+(?:in|of service))|to \d)/.test(P) && AGEW.test(C) && !/\b(?:paid over|enlist|service|for \d)/.test(C) && !/\b(?:for|over|within|after)\s*$/.test(Q.replace(/(?:under|from|until|of|aged)\s*$/, ''))) return minAge ? 'minage' : 'age';
  if (/(?:under|over|aged)\s*$/.test(Q) && /\b(?:boy|boys|child|children|person|persons|citizen|citizens)\b/.test(C) && !/^\s*(?:hundred\s+|thousand\s+|,000\s+)?(?:guilders?|cents?|coppers?|acres?|miles?|yards?|feet|fathoms|inches|souls|persons|counties)\b/.test(P)) return minAge ? 'minage' : 'age';
  if (/^\s*(?:times a year|days? a (?:week|month|year))/.test(P)) return 'freq';
  if (/^\s*years?\b/.test(P) && /\bover\s*$/.test(Q) && /\b(?:paid|repaid|repay|payable|loans?|bonds?|instal\w*|mortgages?|purchase|an acre)\b/.test(C)) return 'term';
  if (/^\s*years?\b/.test(P)) return 'years';
  if (/^\s*months?\b/.test(P)) return 'months';
  if (/^\s*(?:days?|weeks?)\b/.test(P)) return 'days';
  if (/^\s*hours?\b/.test(P)) return 'hours';
  if (/^\s*(?:,000\s+)?(?:thousand\s+)?acres?\b/.test(P)) return /\b(?:each|per|a holding|any family|every family|settlers?)\b/.test(C) && !/^\s*,000/.test(P) ? 'area' : /reserve|set aside|forest|watershed/.test(C) ? 'reserve' : /settle|settlement|homestead|opened to/.test(C) ? 'tract' : 'spend';
  const money = /^\s*(?:hundred\s+|thousand\s+)?(?:guilders?|cents?|coppers?)\b/.test(P);
  if (/(?:more than|over)\s*$/.test(Q) && /^\s*counties\b/.test(P)) return 'cap';
  if (CMP.test(Q) && !NOCMP.test(Q)) return 'threshold';
  if (money) {
    if (/licen|fee\b|fine\b|duty|levy|tax|toll|stamp|bond|an acre|a mile|ton-mile|in rates|stall|renewed|sold at|fares?\b|ticket|on pain|penalt/.test(near)) return 'charge';
    const paid = /\b(?:wage|salary)\b/.test(C) || (/^\s*(?:thousand\s+)?guilders?\s+(?:a|an|per)\s+(?:day|week|month|year)\b/.test(P) && /\b(?:cadets|regiments|teachers|judges|men of|men taken|rangers|constables)\b/.test(C));
    // a public post's salary is argued as one: the bench and the schoolroom are not the harvest
    return !paid ? 'spend' : /\b(?:judges?|teachers?|inspectors?|constables?|surgeons?|magistrates?|clerks?|officers?|rangers?)\b/.test(C) ? 'salary' : 'wage';
  }
  if (/^\s*feet\b/.test(P) && /rais|high|levee|bank/.test(C)) return 'height';
  if (/^\s*(?:miles?|yards?|feet|fathoms|inches)\b/.test(P)) return /within\s*$/.test(Q) ? 'zone' : 'length';
  if (/^\s*(?:,000\s+)?(?:thousand\s+)?(?:new\s+)?(?:men|judges|rangers|cutters|inspectors|companies|schoolhouses|public granaries|granaries|beds|places|regiments|field guns|guns|trees|boats|hospitals|towns|houses|circuits|constables|teachers)\b/.test(P)) return 'count';
  return null;
}
const UNITX = /^\s*(in the hundred|(?:,000\s+)?(?:hundred\s+|thousand\s+)?(?:(?:new|public|field|district|county)\s+)?[a-z\u2019'-]+(?:\s+(?:a|an|per)\s+(?:ton-mile|day|week|month|year|acre|bushel|ton|mile|tree))?(?:\s+of age)?)/i;
const UNITW = /^(?:in the hundred|acres?|guilders?|cents?|coppers?|years?|months?\u2019?|weeks?|days?|hours?|miles?|yards?|feet|fathoms|inches|men|persons|souls|counties|judges|rangers|cutters|inspectors|companies|schoolhouses|granaries|beds|places|regiments|guns|trees|boats|hospitals|towns|houses|circuits|constables|teachers|times|children)\b/;
export function figuresOf(b) {
  const out = [];
  (b?.clauses || []).forEach((c0, i) => {
    const c = String(c0); if (/^as amended/i.test(c)) return;
    for (const m of c.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      const raw = m[0].replace(/,$/, ''), at = m.index, pre = c.slice(Math.max(0, at - 26), at), post = c.slice(at + raw.length, at + raw.length + 44);
      let cat = classify(pre, post, c);
      if (!cat && /\.\d+$/.test(raw) && /(?:held at|sold at|price of)\s*$/i.test(pre)) cat = 'charge';   // the older lawbook's loaf
      if (!cat) continue;
      const v = parseFloat(raw.replace(/,/g, '')); if (!(v > 0)) continue;
      let u = cat === 'age' || cat === 'minage' ? 'years' : (post.match(UNITX) || [, ''])[1].trim();
      if (u && !UNITW.test(u.replace(/^,000\s+/, '').replace(/^(?:hundred|thousand)\s+/, '').replace(/^(?:new|public|field|district|county)\s+/, ''))) u = '';
      out.push({ i, clause: c, raw, v, dec: (raw.split('.')[1] || '').length, unit: u, cat, pre: pre.trim() });
    }
  });
  return out;
}
const WEIGHT = { salary: 3, cap: 1.8, term: 2, tract: 2.6, reserve: 2.4, wage: 3, minage: 2.2, spend: 3, area: 3, count: 2.5, charge: 2.5, rate: 2.5, age: 2, height: 2, zone: 1.8, hours: 2.2, pct: 1.6, years: 1.6, threshold: 1.6, length: 1.6, freq: 1.2, months: 1.2, days: 0.8 };
function chooseFig(F, r, avoid) {
  const pool = F.filter((f) => !avoid?.has(f.i + ':' + f.raw)); if (!pool.length) return null;
  let t = r() * pool.reduce((a, f) => a + (WEIGHT[f.cat] || 1), 0);
  for (const f of pool) { t -= WEIGHT[f.cat] || 1; if (t <= 0) return f; }
  return pool[0];
}
// a figure moved one way or the other, rounded as a person would say it
function moved(f, dir, r) {
  const v = f.v; let m;
  if (f.cat === 'age') m = v + (dir > 0 ? 1 : -1) * (2 + Math.floor(r() * 2));
  else if (f.cat === 'freq') m = Math.max(1, v + (dir > 0 ? 1 : -1) * (1 + Math.floor(r() * 2)));
  else m = v * (dir > 0 ? 1.3 + r() * 0.3 : 0.55 + r() * 0.2);
  if (f.dec) m = +m.toFixed(f.dec);
  else if (m >= 2000) m = Math.round(m / 500) * 500;
  else if (m >= 200) m = Math.round(m / 10) * 10;
  else if (m >= 30) m = Math.round(m / 5) * 5;
  else m = Math.round(m);
  if (m === v) m = f.dec ? +(v + dir * Math.pow(10, -f.dec)).toFixed(f.dec) : v + dir;
  if (m <= 0) m = f.dec ? +(v / 2).toFixed(f.dec) : Math.max(1, Math.floor(v / 2));
  return m;
}
const show = (f, x) => (f.dec ? x.toFixed(f.dec) : x.toLocaleString('en-US')) + (f.unit ? ' ' + f.unit.replace(/^,000\s+/, '') : '');
const share = (p) => (p < 12 ? 'a little' : p < 22 ? 'about a fifth' : p < 29 ? 'about a quarter' : p < 40 ? 'about a third' : p < 58 ? 'about half' : p < 80 ? 'about two-thirds' : 'nearly all');
const more = (p) => (p < 12 ? 'a little more' : p < 22 ? 'about a fifth more' : p < 29 ? 'about a quarter more' : p < 40 ? 'about a third more' : p < 58 ? 'about half as much again' : p < 80 ? 'about two-thirds more' : 'nearly twice as much');
const less = (p) => (p < 12 ? 'a little less' : p < 22 ? 'about a fifth less' : p < 29 ? 'about a quarter less' : p < 40 ? 'about a third less' : p < 58 ? 'about half as much' : 'a fraction of it');
const fewer = (p) => (p < 12 ? 'a few fewer' : p < 22 ? 'about a fifth fewer' : p < 29 ? 'about a quarter fewer' : p < 40 ? 'about a third fewer' : p < 58 ? 'about half as many' : 'only a fraction as many');
const placeIn = (c, b) => (String(c).match(/\b(?:at|in|of|beyond|below|above|between|through|for)\s+((?:[A-Z][a-z\u2019']+)(?:\s+[A-Z][a-z\u2019']+)*)/) || [])[1] || b?.town || 'the next county';

// why a member wants the figure moved, and what the department says it would do
const WANT = {
  area: { up: ['{n} will not feed a family through a dry year on that ground. Make it {m}.', 'Nobody in {state} would cross a river for {n}. At {m}, they will.'],
    down: ['{n} is more than one family can work; inside ten years it is bought up by the big holders. Make it {m}, and more families get a start.', 'Make it {m}, not {n}. The same land settles more families.'] },
  wage: { up: ['Nobody leaves a paying job for {n}. Make it {m}.', 'At {n} the work goes to whoever cannot find anything better. {m}, and it goes to the best.'],
    down: ['{n} is more than the same work pays anywhere in {state}; it will empty the farms at harvest. {m} is plenty.', 'Make it {m}, not {n}. The rate in the counties is lower, and the money goes further.'] },
  spend: { up: ['{n} is not enough to do what this section promises. Make it {m}.', 'At {n} it is a promise made on the cheap. {m} does what the bill says.'],
    down: ['{n} is more than this needs. {m} is plenty.', 'Make it {m}, not {n}. Whoever pays it can carry {m} in a bad year as well as a good one.'] },
  charge: { up: ['{n} does not pay for what it costs to run. {m} would.', 'At {n} the Republic gives it away. Make it {m}.'],
    down: ['{n} is more than a family in {state} can find. At {m} they will pay it.', 'Make it {m}, not {n}. A charge nobody can pay raises nothing.'] },
  rate: { up: ['{n} will not raise what this bill spends. {m} would.'], down: ['At {n} the trade goes to the next port. At {m} it stays.'] },
  years: { up: ['{n} is not long enough to see whether it works. Make it {m}.', '{n} is too short for anyone to plan on. {m}.'],
    down: ['{n} is a lifetime. Make it {m}, and let this House look at it again.', '{n} is too long to wait. {m}.'] },
  months: { up: ['{n} is not time enough to do it properly. Give it {m}.'], down: ['{n} is too long for the people waiting on it. {m}.'] },
  days: { up: ['{n} is not time enough to do it properly. {m}.'], down: ['{n} is too long. {m} is plenty.'] },
  age: { up: ['Make it {m}, not {n}. The fund cannot carry everyone from {n}.'], down: ['Make it {m}. At {n} it leaves out the very people who need it.'] },
  minage: { up: ['{n} is too young to be sent there. Make it {m}.'], down: ['Make it {m}, not {n}. At {n}, the families who live on that wage lose it, and nobody in this bill pays them for it.'] },
  length: { up: ['{n} stops short of {p}. Make it {m}.'], down: ['{n} is more than one season can do well. {m}, and done properly.'] },
  count: { up: ['{n} will not reach the back counties of {state}. {m} would.'], down: ['{n} is more than the work needs. Start with {m}, and see what they do.'] },
  freq: { up: ['{n} is not often enough to catch anything. {m}.'], down: ['{n} is more than there are people to do it. {m}.'] },
  threshold: { up: ['Raise the line to {m}. At {n} it catches people it was never meant for.'], down: ['Lower the line to {m}. At {n} it misses the people it was written for.'] },
  height: { up: ['{n} will not hold a spring like the last one. Make it {m}.'], down: ['{n} is more than the river has ever reached. {m} would hold it.'] },
  zone: { up: ['Make it {m}. At {n} the next flood takes the houses just outside the line.'], down: ['{n} takes half of somebody\u2019s town. {m} would do.'] },
  tract: { up: ['{n} will not settle the families already waiting for land. Make it {m}.'], down: ['{n} is more than the Republic can survey and keep in one act. Make it {m}, and do it properly.'] },
  reserve: { up: ['Make it {m}. At {n} the high ground above {p} is left open to the cutters.'], down: ['{n} locks up timber the mills in {state} need. Make it {m}.'] },
  salary: { up: ['At {n} the posts go to whoever cannot get better work. {m}, and they go to the best.', 'Nobody good leaves a practice for {n}. Make it {m}.'],
    down: ['{n} for a public post, when the counties pay their own people less? Make it {m}.', '{n} is more than the post needs to be filled well. {m} is plenty.'] },
  cap: { up: ['At {n} a circuit there is a courthouse in every other town and a judge with nothing to do. Make it {m}.'], down: ['{n} is more than one judge can ride in a season; the far end of every circuit waits a year. Make it {m}.'] },
  term: { up: ['At {n} the payments break a family in the first bad harvest. Spread them over {m}.', '{n} asks a young family to pay for the land before the first child is grown. {m} is a term people can keep.'],
    down: ['Make it {m}, not {n}. The Republic should not wait a generation for its money.', 'Nobody in this room will see {n} paid off. {m}, and the money comes back while it can still be spent.'] },
  hours: { up: ['{n} is not a shift anybody can earn a living in. {m}.'], down: ['{n} is too long for anybody to work safely. {m}.'] },
  pct: { up: ['{n} is too little to matter. Make it {m}.'], down: ['{n} is more than anyone can carry in a bad year. {m}.'] },
};
const SAYS = {
  area: { up: 'The department settled on {n} because the survey says that is what the ground carries. At {m}, {fewer} families settle the same land.', down: 'At {m}, more families settle, and more of them leave after the first dry year. {n} is the survey\u2019s figure, not the department\u2019s wish.' },
  wage: { up: 'The department chose {n} as the rate the same work pays today. At {m}, the wage bill is {more}, and the men come off the farms at harvest.', down: 'At {m} the same money takes on {more} men, and the best of them go elsewhere. The department could live with it in the poorer counties.' },
  spend: { up: 'At {m}, that section costs {more}, and somebody has to find it. {n} is the figure the department can stand behind.', down: 'At {m} that section costs {less}, and does about that much less. If it comes to that, the department would rather do less properly than all of it badly.' },
  charge: { up: 'At {m} it raises more from fewer people; some will not pay at all. {n} is what the department thinks people will bear.', down: 'At {m} it raises {less}. The department could live with that if the difference is found somewhere the Members will name.' },
  rate: { up: 'At {m} it raises more on paper and less in practice: the trade moves to wherever is cheaper. {n} is where the department thinks it still holds.', down: 'At {m} it raises {less}. Somebody in this room has to say where the rest comes from.' },
  years: { up: '{m} is easier to keep and harder to explain to the people waiting. The department could live with it.', down: '{m} can be kept if the work starts this season; any later and it is a promise the department cannot keep. {n} was the honest figure.' },
  months: { up: '{m} is easier to keep and harder to explain to the people waiting. The department could live with it.', down: '{m} can be kept if the work starts at once. {n} was the honest figure.' },
  days: { up: '{m} is easier to keep, and longer for whoever is waiting on the other end of it. The department could live with either.', down: '{m} can be kept with more hands to do it. Without them, it is a limit that will be broken in the first month.' },
  age: { up: 'At {m} it reaches fewer people, and the ones it leaves out are the ones who could least wait.', down: 'At {m} it reaches more people and costs more. The department would want to see the figures before it said yes.' },
  minage: { up: 'The department would take {m}. The owners will say they cannot find the hands; they found them before.', down: 'At {m} the department would be sending children where {n} keeps them out, and calling it reform. It will not defend that.' },
  length: { up: '{m} runs past what has been surveyed, and the cost of every mile past that is a guess. {n} is what the department can stand behind.', down: 'At {m} it stops short, and the places past the end will ask why they paid for the rest.' },
  count: { up: 'The department could find {m}. It could not pay for {m} without {more}. {n} is what the estimate covers.', down: '{m} means {fewer}, and the department chooses who waits. The Members will not like the choosing.' },
  freq: { up: 'There are not the people to do it {m}; there are for {n}. Give the department the people and it will.', down: 'At {m}, whatever goes wrong between visits goes wrong for longer.' },
  threshold: { up: 'At {m} it catches fewer, and the bill loses {share} of what it was counting on.', down: 'At {m} it catches more people than it was written for, and they will write to the Members about it.' },
  height: { up: 'Every foot higher is a wider base and more earth: at {m} it costs {more}. {n} is the highest water on record, with a foot to spare.', down: 'At {m}, a spring like the worst on record comes over the top. The department would not put its name to that.' },
  zone: { up: 'At {m} the line takes more houses than the department can pay for. {n} is where the last flood reached.', down: 'At {m}, the houses between the two lines flood with the next high water, and the Republic pays for them twice.' },
  tract: { up: 'At {m} the survey runs past ground anyone has walked, and the cost runs with it: {more}. {n} is what the department has surveyed.', down: 'At {m}, {fewer} families get land under this act, and the rest wait for the next one.' },
  reserve: { up: 'At {m} the reserve takes in land the mills are already cutting, and they will say so. {n} keeps the watershed and leaves them the lower slopes.', down: 'At {m} you keep the timber and lose the watershed. If it must be smaller, take it from the lower slopes, not the high ground.' },
  salary: { up: 'At {m} the salaries cost {more}. The department would get better people for it, and the counties would ask why their own are paid less.', down: 'At {m} the department fills the posts more slowly, and with whoever will take them. {n} is what the same work is paid elsewhere.' },
  cap: { up: 'At {m} the judge rides further and the outer counties wait longer for their day in court. {n} is what one judge can keep up with.', down: 'At {m} the Republic needs {morePay} circuits, and the judges and the courthouses to go with them. The judges can be found; the courthouses are another matter.' },
  term: { up: 'At {m} the payments are smaller and more families keep up with them. The Treasury waits longer for its money, and a little more of it never comes.', down: 'At {m} each payment is {morePay}. The families who can meet it are not, by and large, the families this act was written for.' },
  hours: { up: 'At {m}, the accidents come in the last hour, as they always have; {n} is from the inspectors\u2019 own records.', down: 'At {m} the pits need another shift, and the owners will say they cannot find the men. They can.' },
  pct: { up: '{m} is safer on paper and harder in practice. The department chose {n} as what can be kept.', down: 'At {m} it holds in a good year and fails in a bad one.' },
};
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : _));
// the stance a member brings to the number: those who want the bill bigger push one way, the careful the other
function dirFor(f, n, r) {
  const party = n?.p?.party || 'IND', thrift = { FED: 0.72, OWN: 0.58, COM: 0.3, IND: 0.5 }[party] ?? 0.5;
  if (['spend', 'wage', 'salary', 'count', 'area', 'tract', 'length'].includes(f.cat)) return r() < thrift ? -1 : 1;
  if (['charge', 'rate', 'term'].includes(f.cat)) return r() < thrift ? -1 : 1;
  return r() < 0.5 ? -1 : 1;
}
function figLines(G, b, f, n, dir, r, A) {
  const m = moved(f, dir, r), p = Math.round(Math.abs(m - f.v) / f.v * 100), way = dir > 0 ? 'up' : 'down';
  // land shared out by the holding: families go as one over the acres each, not with them
  const pf = f.cat === 'area' && dir > 0 ? Math.round((1 - f.v / m) * 100) : p;
  const o = { n: show(f, f.v), m: show(f, m), share: share(p), more: more(p), less: less(p), fewer: fewer(pf), morePay: more(Math.round(Math.abs(f.v / m - 1) * 100)), state: n?.p?.state || 'my state', p: placeIn(f.clause, b) };
  return { m, o, want: fill(pick(r, WANT[f.cat][way]), o), says: fill(SAYS[f.cat][way], o).replace(/\bMember\b/g, A) };
}
const sectionOf = (f) => `Section ${f.i + 1}`;

// ------------------------------------------------------------------ a member's five minutes on the in-between
// v: the member's stance ('y' for, 'n' against, 'u' open). Returns lines [who, text] (who: 'm' the member, 'w' the witness),
// or null when the bill gives nothing to argue over.
export function exchange(G, b, n, v, r, used, wN = 'the witness', A = 'Member') {
  if (!b || b.oversight) return null;
  const asks = asksOf(b, G?.career).filter((a) => !used?.has('ask:' + a.t)), F = figuresOf(b);
  const useAsk = asks.length && (!F.length || r() < 0.5);
  const state = n?.p?.state || 'my state', named = !!wN && !/^the witness$/i.test(wN), W = named ? wN : '', V = (t) => (named ? `${wN}, ${t}` : cap(t)), at = named ? `, ${wN}` : '';
  const land1 = (arr) => { const f = arr.filter((x) => !used?.has('land:' + x)), t = pick(r, f.length ? f : arr); used?.add('land:' + t); return t; };
  if (useAsk) {
    const a = pick(r, asks); used?.add('ask:' + a.t);
    const q = v === 'n' ? pick(r, [`I am against this bill as it stands${at}. Write in ${a.t}, and I would look at it again. Would the department live with that?`, V(`what would it cost the department to accept ${a.t}? Because without it, ${state} is a no.`)])
      : v === 'y' ? pick(r, [V(`I am for this bill, and I want it to work in ${state}. Would the department take ${a.t}?`), `I will vote for it. I want to know whether ${a.t} would break it${at}.`])
      : pick(r, [`I could vote for this with ${a.t}${at}. Without it, I do not know. What does it do to the bill?`, `Say the committee writes in ${a.t}. What breaks${at}?`]);
    const land = v === 'n' ? land1(['Then offer it, Chair, and we will see who is serious. I yield back.', 'Closer. Not close enough. I yield back.', 'I have heard what the department can live with. I have not heard what my county can. I yield back.', 'Put that in writing and send it to my office. Until then, no. I yield back.'])
      : v === 'y' ? land1(['Then I will offer it in the markup, and vote for the bill either way. I yield back.', 'The department\u2019s middle is near enough to mine. I yield back.', 'That is what I wanted on the record. I yield back.', 'Good. Then the markup has something to work with. I yield back.'])
      : land1(['Write that middle into the bill and I am a yes. Leave it out and I am still listening. I yield back.', 'That is the first straight answer I have had on it. My vote waits on the markup. I yield back.', 'Then it comes down to the markup. I yield back.', 'I will take that home to my district and see what they make of it. I yield back.']);
    return { kind: 'ask', ask: a.t, lines: [['m', q], ['w', answerAsk(G, b, a, A)], ['m', land]] };
  }
  const f = chooseFig(F, r, used); if (!f) return null;
  used?.add(f.i + ':' + f.raw);
  const dir = v === 'n' && ['spend', 'wage', 'salary', 'count', 'area', 'tract', 'length'].includes(f.cat) ? -1 : dirFor(f, n, r), L = figLines(G, b, f, n, dir, r, A);
  const again = used?.has('sec:' + f.i); used?.add('sec:' + f.i);
  const q = again ? V(`back to ${sectionOf(f).toLowerCase()}, and the ${L.o.n} in it. ${L.want}`) : V(`${sectionOf(f).toLowerCase()}: ${f.clause}. ${L.want}`);
  const land = v === 'n' ? land1([`At ${L.o.m} I could vote for it. At ${L.o.n} I cannot. I yield back.`, `${cap(L.o.n)} is a no from me. ${cap(L.o.m)} is a conversation. I yield back.`])
    : v === 'y' ? land1([`I can live with ${L.o.n} if I have to. I would rather ${L.o.m}, and I will move it. I yield back.`, `Then I will move ${L.o.m} in the markup, and vote for the bill either way. I yield back.`, `Either way I am a yes. But I will move ${L.o.m}. I yield back.`])
    : land1([`Make it ${L.o.m} and I am a yes. Leave it at ${L.o.n} and I am still listening. I yield back.`, `${cap(L.o.m)}, and I am with you. I yield back.`]);
  return { kind: 'fig', fig: f, dir, m: L.m, o: L.o, lines: [['m', q], ['w', L.says], ['m', land]] };
}
// a second member takes the other end of the same figure: the committee hears both sides of the middle
export function otherEnd(G, b, ex, n2, first, r, A = 'Member', used) {
  if (!ex || ex.kind !== 'fig') return null;
  const f = ex.fig, dir = -ex.dir, L = figLines(G, b, f, n2, dir, r, A);
  const from = first?.p?.state ? `the ${A} from ${first.p.state}` : `my colleague`;
  const open = pick(r, [`I would say to ${from} that I would go the other way.`, `With respect to ${from}, I come at it from the other side.`, `${cap(from)} and I want different things from the same section.`, `I heard ${from}. My county would say the opposite.`]);
  const out = [['m', `${open} ${L.want}`]];
  if (!used?.has('chair:markup')) { used?.add('chair:markup'); out.push(['chair', `The committee has ${ex.o.m} from one side and ${L.o.m} from the other, on a section that says ${ex.o.n}. That is what a markup is for.`]); }
  else if (r() < 0.5) out.push(['chair', pick(r, [`The Chair notes ${ex.o.m} against ${L.o.m}. The markup will settle it.`, `${cap(ex.o.m)} or ${L.o.m}. Members will have their amendments ready.`])]);
  return out;
}

// ------------------------------------------------------------------ on the floor: what a member would change
export function floorLine(G, b, n, yes, r, A = 'Speaker') {
  const asks = asksOf(b, G?.career), F = figuresOf(b), state = n?.p?.state || 'my state';
  if (!yes) {
    const f = chooseFig(F, r);
    if (f && (!asks.length || r() < 0.6)) { const L = figLines(G, b, f, n, ['spend', 'wage', 'salary', 'count', 'area', 'tract', 'length'].includes(f.cat) ? -1 : dirFor(f, n, r), r, 'Member');
      return `${A}, I oppose the bill as written, and I will say exactly why. ${sectionOf(f)}: ${f.clause}. ${L.want} Change that, and I will vote for it.`; }
    if (asks.length) { const a = pick(r, asks); return `${A}, nobody here doubts what this bill is for. I cannot vote for it without ${a.t}. Offer it, and ${state} is with you.`; }
    return null;
  }
  const f = chooseFig(F, r);
  if (f && r() < 0.6) { const L = figLines(G, b, f, n, dirFor(f, n, r), r, 'Member');
    return `I rise in support, and I will tell the House what I would change. ${sectionOf(f)} says ${L.o.n}. I would rather ${L.o.m}. But I will not let the bill I would have written stand in the way of the one in front of us.`; }
  if (asks.length) { const a = pick(r, asks); return `I rise in support. I would have liked ${a.t}, and if it is offered I will vote for that too. Without it, this is still better than what we have.`; }
  return null;
}

// ------------------------------------------------------------------ your own five minutes: the in-between, to the witness
// in the shape of the hearing's question list: [what you ask, () => the answer, standing, key]
export function playerQuestions(G, b, A = 'Member') {
  if (!b || b.oversight) return [];
  const out = [], r = Math.random, F = figuresOf(b), asks = asksOf(b, G?.career), you = { p: { party: G.seed?.you?.party, state: G.career?.s?.officeState || G.seed?.you?.state } };
  const seen = new Set();
  for (let k = 0; k < (asks.length ? 1 : 2); k++) {   // a figure or two to push on, and one of the asks if there are any
    const f = chooseFig(F, r, seen); if (!f) break; seen.add(f.i + ':' + f.raw);
    const dir = dirFor(f, you, r), L = figLines(G, b, f, you, dir, r, A);
    out.push([`${sectionOf(f)} says ${L.o.n}. Why not ${L.o.m}?`, () => L.says, 0.9, 'fig']);
  }
  if (asks.length) { const a = pick(r, asks);
    out.push([`Would the department take ${a.t}?`, () => answerAsk(G, b, a, A), 0.9, 'ask']); }
  return out;
}
