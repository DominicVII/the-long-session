// A bill as it is written: the heading, the long title, the enacting clause, and the sections in order, set out the way
// an act of Congress is printed. Built from what the game knows of the bill (its title, domain, sponsor, clauses, reasons,
// cost and stakes), so every bill, invented or from the save, reads as a whole text.
import { el, dateOf } from '../util.js';
import { sections as fiscSections } from './fiscal.js';
import * as AMD from './amend.js';
import { structuredBillSections } from './legislature_depth.js';
import { argsOf } from './lawbook.js';

const ORD = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const CAP = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const UP = (t) => String(t || '').toUpperCase();
const SECRETARY = [[/rail|harbou?r|dock|road|canal|transport/i, 'the Secretary of Transport'], [/school|educat|academ/i, 'the Secretary of Education'], [/army|defen|war|fleet|militia/i, 'the Secretary of War'],
  [/court|justice|crime|police/i, 'the Attorney General'], [/bread|grain|farm|land|forest/i, 'the Secretary of the Interior'], [/mill|trade|commerce|market|bank/i, 'the Secretary of Commerce'],
  [/budget|tax|levy|treasur|appropriat|money/i, 'the Secretary of the Treasury'], [/relief|welfare|poor|famil|health/i, 'the Secretary of the Commonwealth'], [/foreign|realm|envoy|treaty/i, 'the Secretary of State']];
const officerFor = (b) => { const t = `${b.domain || ''} ${b.title || ''} ${(b.clauses || []).join(' ')}`; for (const [re, o] of SECRETARY) if (re.test(t)) return o; return 'the Secretary of the Treasury'; };
const committeeFor = (b) => { const d = String(b.domain || '').replace(/^the /i, ''); return d ? `the Committee on ${d.split(/\s+/).map(CAP).join(' ')}` : 'the Committee on Ways and Means'; };

// the heading words of a section, from its clause: "relief money to the counties…" → "RELIEF MONEY TO THE COUNTIES"
const PART = /^(opened|reserved|paid|held|kept|set|fixed|raised|cut|frozen|sold|granted|given|taken|charged|levied|built|repealed|transferred|extended|closed|required|limited|placed|returned|divided|appointed|elected|exempted|struck|barred|guaranteed|owed|spent|carried|moved|made|drawn|lent|bought|shared|split|capped|tied|named)$/i;
const STOP = /^(at|to|for|out|by|from|in|into|with|through|across|under|over|against|until|after|before|and|or|that|which|who|where|when|not)$/i;
const heading = (c) => {
  const t = c.replace(/^(a|an|the)\s+/i, '');
  if (/\btake effect\b/i.test(t)) return 'TIME OF TAKING EFFECT';
  if (/^paid for\b/i.test(t)) return 'SOURCE OF FUNDS';
  if (/\bsunset\b/i.test(t)) return 'SUNSET';
  const w = t.split(/\s+/), out = [];
  for (const x of w) { const y = x.replace(/[,;:.]$/, ''); if (out.length >= 1 && (STOP.test(y) || PART.test(y))) break; out.push(y); if (out.length >= 5 || /[,;:]$/.test(x)) break; }
  while (out.length > 1 && /^(of|on|the|a|an)$/i.test(out.at(-1))) out.pop();
  return UP(out.join(' '));
};

// the operative words: each clause becomes what the Act does
function enact(c, officer) {
  const t = c.trim().replace(/\.$/, '');
  if (/^paid for by\b/i.test(t)) return `The costs of carrying out this Act shall be ${t.replace(/^paid for /i, 'met ')}, and the proceeds shall be paid into a separate account of the Treasury and used for no other purpose.`;
  if (/^(a|an)\s+sunset\b/i.test(t)) return `This Act shall cease to have effect ${t.replace(/^(a|an)\s+sunset\s*/i, '').replace(/^in\b/, 'at the end of') || 'at the end of three sessions of Congress'} after the date of its enactment, unless the Congress provides otherwise by law.`;
  if (/^(a|an)\s+right\b/i.test(t)) return `There is hereby granted ${t}. The right so granted shall be exercised in the manner least injurious to the owner, and just compensation shall be paid for any property taken or damaged in its exercise.`;
  if (/^(a|an)\s+(?:[a-z]+\s+){0,2}(fund|commission|board|office|bureau|council|corps|register|school|charge|levy|tax)\b/i.test(t)) return `There is hereby established ${t}. ${CAP(officer)} shall administer it in accordance with this section and with regulations prescribed under this Act.`;
  // "the money to follow the census" → "The money shall follow the census."
  const inf = t.match(/^(.+?)\s+to\s+(take|be|follow|apply|run|stand|go|pass|cease|remain|expire|lapse|include|cover|come|fall|rest|rise|stay|count|serve|sit|answer|report|vote|meet|hold|keep|pay|bear)\b(.*)$/i);
  if (inf && inf[1].split(/\s+/).length <= 7) return `${CAP(inf[1])} shall ${inf[2]}${inf[3]}.`;
  // "public land opened to settlement…" → "Public land shall be opened to settlement…"
  const w = t.split(/\s+/), k = w.findIndex((x, i) => i >= 1 && i <= 7 && PART.test(x.replace(/[,;:]$/, '')));
  if (k > 0 && !w.slice(0, k).some((x) => STOP.test(x))) return `${CAP(w.slice(0, k).join(' '))} shall be ${w.slice(k).join(' ')}.`;
  return `${CAP(officer)} shall provide for ${t}, in accordance with such regulations as ${officer} shall prescribe under this Act.`;
}

// the bill as a list of printed pieces: { k: kind, t: text, n?: label }
export function billText(G, b, opt = {}) {
  const seed = G.seed || {}, s = G.career?.s || {};
  const nation = String(seed.nation?.name || 'the Union').replace(/^the /i, '');
  const crown = /monarch|crown|king/i.test(seed.nation?.form || '');
  const year0 = seed.clock?.year0 || 1812, day = b.day ?? s.day ?? 1;
  const congress = +seed.clock?.congress || Math.max(1, Math.floor(day / 730) + 1), session = Math.floor(day / 365) % 2 === 0 ? 'FIRST' : 'SECOND';
  const officer = b.stateLeg ? `the State Commissioner of ${String(b.domain || 'Public Works').replace(/^the /i, '').split(/\s+/).map(CAP).join(' ')}` : officerFor(b), clauses = (b.clauses || []).map((c) => String(c).trim()).filter(Boolean);
  const enrolled = !!(b.house && b.senate) || opt.enrolled;
  const out = [];
  out.push({ k: 'congress', t: b.stateLeg ? `${UP(b.state || 'THE STATE')} GENERAL ASSEMBLY\n${session} SESSION` : `${UP(ORD(congress))} CONGRESS\n${session} SESSION` });
  out.push({ k: 'number', t: b.stateLeg ? `A. B. ${b.id ?? 1}` : `H. R. ${b.id ?? 1}` });
  out.push({ k: 'long', t: `To provide for ${clauses[0] || (b.domain ? 'the regulation of ' + b.domain : 'the general welfare')}${clauses.length > 1 ? ', and for other purposes' : ''}.` });
  const meta = structuredBillSections(G, b);
  if (meta?.reportNo) out.push({ k: 'report', t: `${meta.reportNo}${meta.committeeDisposition ? ' — ' + meta.committeeDisposition : ''}` });
  if (!enrolled) {
    out.push({ k: 'chamber', t: b.stateLeg ? `IN THE GENERAL ASSEMBLY OF ${UP(b.state || 'THE STATE')}` : 'IN THE HOUSE OF REPRESENTATIVES' });
    out.push({ k: 'intro', t: `${dateOf(Math.max(1, b.introDay ?? day - 9), year0).text}\n${b.sponsor ? CAP(b.sponsor) + (b.state && !b.stateLeg ? ', of ' + b.state + ',' : '') : 'The Speaker'}${b.cosponsor ? ' (for themself and ' + b.cosponsor + ')' : ''}${b.byRequest ? ' (by request)' : ''} introduced the following bill; which was referred to ${b.stateLeg ? 'the Committee on ' + CAP(String(b.domain || 'state affairs').replace(/^the /i, '')) : committeeFor(b)}.` });
    out.push({ k: 'kind', t: 'A BILL' });
  } else {
    out.push({ k: 'chamber', t: `Passed the House of Representatives ${b.house[0]} to ${b.house[1]}${b.senate ? `, and the Senate ${b.senate[0]} to ${b.senate[1]}` : ''}.` });
    out.push({ k: 'kind', t: 'AN ACT' });
  }
  out.push({ k: 'enact', t: b.stateLeg ? `Be it enacted by the People of the State of ${b.state || 'the State'}, represented in General Assembly,` : `Be it enacted by the Senate and House of Representatives of the ${nation} in Congress assembled,` });
  let n = 1;
  const sec = (head, ...body) => { out.push({ k: 'sec', n: n === 1 ? 'SECTION 1.' : `SEC. ${n}.`, t: UP(head) + '.' }); for (const x of body) out.push(typeof x === 'string' ? { k: 'p', t: x } : x); n++; };
  const finds = [];
  if (b.why) { const w = String(b.why).replace(/\.$/, ''); finds.push(/^[A-Z][a-z]/.test(w) && /^(The|A|An|It|This|That|There|Their|His|Her|Its|Our|We|They)\b/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w); }
  if (b.domain) finds.push(b.stateLeg ? `the condition of ${b.domain} in this State calls for the action of the State, and the counties cannot settle it alone` : `the condition of ${b.domain} is a matter of national concern that the several States cannot settle alone`);
  if (b.stakes) finds.push(`the matter is one of ${String(b.stakes).replace(/\.$/, '')} importance, and delay would add to the cost of remedying it`);
  // a clause the House calls by number ("section 6: …") must print as that section: the opening sections give way to it
  const called = clauses.map((c, i) => { const m = c.match(/^section\s+(\d+)\s*[:.—-]\s*/i); return m ? +m[1] - i : null; }).filter((x) => x != null);
  const room = called.length ? Math.min(...called) - 2 : 2;            // sections free between the short title and the first clause
  const wantFind = finds.length && room >= 2, wantDef = room >= 1;
  if (finds.length && !wantFind) {
    // the findings go before the enacting clause, as a preamble
    const at = out.findIndex((x) => x.k === 'enact');
    out.splice(at, 0, ...finds.map((f, i) => ({ k: 'p', t: `Whereas ${f}${i < finds.length - 1 ? ';' : ': Now, therefore,'}` })));
  }
  sec('Short title', `This Act may be cited as the “${b.title || 'Act'}”.`);
  if (wantFind) sec('Findings', b.stateLeg ? 'The General Assembly finds that—' : 'The Congress finds that—', ...finds.map((f, i) => ({ k: 'para', n: `(${i + 1})`, t: CAP(f) + (i < finds.length - 2 ? ';' : i === finds.length - 2 ? '; and' : '.') })));
  if (wantDef) sec('Definitions', 'In this Act:',
    { k: 'para', n: '(1)', t: `SECRETARY.—The term “Secretary” means ${officer}.` },
    { k: 'para', n: '(2)', t: b.stateLeg ? `STATE.—The term “State” means the State of ${b.state}.` : `STATE.—The term “State” means each of the several States of the ${nation}.` },
    { k: 'para', n: '(3)', t: `COUNTY.—The term “county” means a county, parish or like division of a State.` });
  clauses.forEach((c) => {
    const am = AMD.isAmendClause(c); if (am) c = AMD.clauseText(c);   // a section put in by amendment is printed as one
    const m = c.match(/^section\s+(\d+)\s*[:.—-]\s*/i), body = m ? c.slice(m[0].length) : c;
    if (m) { const want = +m[1]; while (n < want) sec('Reserved', '[Reserved.]'); }
    sec(heading(body) + (am ? ' (added by amendment)' : ''), enact(body, wantDef ? 'the Secretary' : officer).replace(/^the Secretary/, 'The Secretary'));
  });
  for (const f of fiscSections(G, b)) sec(f.head, f.t);
  sec('Reports', `Not later than 90 days after the date of enactment of this Act, and annually thereafter, the Secretary shall report to the ${b.stateLeg ? 'General Assembly' : 'Congress'} on the carrying out of each section of this Act.`);
  sec('Administration', `The Secretary shall prescribe such regulations as are necessary to carry out this Act. The Comptroller of the Treasury may audit any account kept under this Act and shall report any irregularity to the ${b.stateLeg ? 'General Assembly' : 'Congress'}.`);
  if (b.cost != null) sec('Authorization of appropriations', `There are authorized to be appropriated such sums as may be necessary to carry out this Act, not to exceed ${typeof b.cost === 'number' ? '\u0192' + Math.abs(Math.round(b.cost)).toLocaleString('en-US') : b.cost} in any fiscal year, to remain available until expended.`);
  else sec('Authorization of appropriations', `There are authorized to be appropriated such sums as may be necessary to carry out this Act, to remain available until expended.`);
  sec('Severability', `If any provision of this Act, or its application to any person or circumstance, is held invalid, the remainder of this Act, and the application of the provision to other persons or circumstances, shall not be affected.`);
  sec('Effective date', `This Act shall take effect on the date of its enactment${crown ? ', the Sovereign’s assent having been given' : ''}.`);
  if (enrolled) out.push({ k: 'attest', t: `Speaker of the House of Representatives.\n\n${crown ? 'President of the Senate.' : 'Vice President of the ' + nation + ' and President of the Senate.'}` });
  return out;
}

// the bill on paper, for a sheet or a phone screen
export function billDoc(G, b, opt = {}) {
  const parts = billText(G, b, opt);
  const doc = el('div', { class: 'billtext', style: { fontFamily: 'var(--serif, Georgia, serif)', lineHeight: '1.6', fontSize: opt.small ? '13.5px' : '15px', color: 'inherit', maxWidth: '640px', margin: '0 auto' } });
  const C = { textAlign: 'center' };
  for (const x of parts) {
    if (x.k === 'congress') doc.append(el('div', { style: { ...C, whiteSpace: 'pre-line', fontSize: '12px', letterSpacing: '.12em', opacity: '.8' } }, x.t));
    else if (x.k === 'number') doc.append(el('div', { style: { ...C, fontSize: opt.small ? '20px' : '24px', fontWeight: '700', margin: '6px 0' } }, x.t));
    else if (x.k === 'long') { doc._long = x.t; }
    else if (x.k === 'chamber') doc.append(el('div', { style: { ...C, borderTop: '1px solid currentColor', borderBottom: '1px solid currentColor', padding: '6px 0', margin: '10px 0', fontSize: '12.5px', letterSpacing: '.08em', opacity: '.85' } }, x.t));
    else if (x.k === 'intro') doc.append(el('div', { style: { whiteSpace: 'pre-line', fontSize: '13.5px', textIndent: '0', margin: '6px 0 12px' } }, x.t));
    else if (x.k === 'kind') { doc.append(el('div', { style: { ...C, fontSize: opt.small ? '18px' : '22px', fontWeight: '700', letterSpacing: '.18em', margin: '12px 0 4px' } }, x.t)); if (doc._long) doc.append(el('div', { style: { ...C, fontStyle: 'italic', margin: '0 0 14px' } }, doc._long)); doc.append(el('hr', { style: { width: '30%', margin: '10px auto 14px', opacity: '.4' } })); }
    else if (x.k === 'enact') doc.append(el('p', { style: { textIndent: '2em', fontStyle: 'italic', margin: '0 0 10px' } }, x.t));
    else if (x.k === 'sec') doc.append(el('p', { style: { margin: '14px 0 4px', textIndent: '2em' } }, el('b', null, x.n + ' '), el('span', { style: { fontVariant: 'small-caps', letterSpacing: '.04em' } }, x.t)));
    else if (x.k === 'p') doc.append(el('p', { style: { margin: '2px 0', textIndent: '2em' } }, x.t));
    else if (x.k === 'para') doc.append(el('p', { style: { margin: '3px 0 3px 2em', textIndent: '0' } }, el('span', { style: { marginRight: '.5em' } }, x.n), x.t));
    else if (x.k === 'attest') doc.append(el('div', { style: { whiteSpace: 'pre-line', marginTop: '28px', fontSize: '13px', textAlign: 'right', opacity: '.85' } }, x.t));
  }
  // the clerk's note pinned to the back: what it does, who it reaches, what it costs, and the case each side makes
  // a bill from before the lawbook has its papers read from its kind (the view keeps the bill itself underneath)
  if (!b.args && G?.career) { try { const v = argsOf(G.career, b); if (v?.args) b = v; } catch (e) { /* the text stands without the note */ } }
  if (b.args) {
    const note = el('div', { style: { marginTop: '22px', padding: '12px 14px', borderTop: '1px dashed currentColor', fontFamily: 'var(--sans, system-ui)', fontSize: '13px', lineHeight: '1.5' } });
    const row = (k, v) => v ? note.append(el('div', { style: { margin: '3px 0' } }, el('b', null, k + ' '), v)) : null;
    note.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: '.7', marginBottom: '4px' } }, 'THE CLERK\u2019S NOTE'));
    row('What it does:', `It ${b.does}.`);
    row('Cost:', b.cost < 0 ? `raises \u0192${Math.abs(b.cost).toLocaleString('en-US')} a year` : `\u0192${(b.cost || 0).toLocaleString('en-US')}`);
    row('States that gain:', (b.gain || []).join(', '));
    row('States that pay:', (b.lose || []).join(', '));
    if (b.cosponsor) row('Carried across the aisle by:', b.cosponsor);
    row('The case for it:', b.args.pro[0]);
    row('The case against:', b.args.con[0]);
    row('What the waverers want:', b.args.ask.join('; '));
    // what has been done to it since it was introduced, by whom
    { const ch = AMD.changesOf(b); if (ch.adopted.length || ch.refused.length || ch.older) { row('Amendments:', AMD.summary(ch)); for (const a of [...ch.adopted, ...ch.refused]) note.append(el('div', { style: { margin: '2px 0 2px 14px' } }, '\u00b7 ' + AMD.lineOf(a))); } }
    doc.append(note);
  }
  return doc;
}

// the full text in its own sheet
export function readBill(G, b, opt = {}) {
  return G.ui.sheet((doc, done) => {
    doc.append(billDoc(G, b, opt));
    const row = el('div', { class: 'acts', style: { marginTop: '18px', display: 'flex', justifyContent: 'center' } }, el('button', { class: 'btn primary', onclick: () => done(null) }, 'Put it down'));
    doc.append(row);
  });
}

// a fold that opens onto the full text, for pages that show a bill in brief
export function billFold(G, b, opt = {}) {
  const box = el('div', { style: { maxHeight: opt.tall ? 'none' : '56vh', overflowY: 'auto', padding: '14px 16px', margin: '8px 0', borderRadius: '8px', background: opt.dark ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.035)', border: '1px solid rgba(128,128,128,.25)' } });
  const d = el('details', { open: opt.open ? true : null, style: { margin: '8px 0' } }, el('summary', { style: { cursor: 'pointer', fontWeight: '600' } }, opt.label || 'Read the full text, as written'), box);
  let built = false; const build = () => { if (!built) { box.append(billDoc(G, b, opt)); built = true; } };
  if (opt.open) build(); d.addEventListener('toggle', () => { if (d.open) build(); });
  return d;
}

export function structuredBillText(G, b) { return structuredBillSections(G, b); }
