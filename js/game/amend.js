// Amendments: what was done to a bill on its way through. Each amendment is entered in the bill's own record with its
// words, who moved it, where (in committee, on the floor of the House, in the Senate) and when, and whether it was
// taken or refused; and the bill keeps the sections it was introduced with, so the act that reaches the desk can show
// what changed between the two. Older saves entered only the day (a bare number) beside an "as amended:" section, and
// your floor amendments as a line of the count: all of it is still read, and shown for what it is.
import { el } from '../util.js';

const AM = /^as amended:\s*/i;
const AXIS_NAME = { econ: 'the economy', lib: 'liberty', def: 'defence', wel: 'welfare' };
export const WHERE = { committee: 'in committee', floor: 'on the floor of the House', senate: 'in the Senate' };

export const isAmendClause = (c) => AM.test(String(c || ''));
export const clauseText = (c) => String(c || '').replace(AM, '');
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;

// the sections the bill was introduced with
export function introduced(b) {
  if (!b) return [];
  if (Array.isArray(b.orig?.clauses)) return b.orig.clauses;
  return (b.clauses || []).filter((c) => !isAmendClause(c));
}
// the bill as it was introduced, kept once, before anything is done to it
export function keepOriginal(b) {
  if (b && !b.orig) b.orig = { clauses: introduced(b).slice(), pos: b.pos ? { ...b.pos } : null, cost: b.cost ?? null };
  return b;
}
const stageOf = (b) => (b?.chamber === 'senate' ? 'senate' : /committee|hearing|markup/.test(String(b?.stage || '')) ? 'committee' : 'floor');

// enter an amendment in the bill's record. o: { t: what it does, by, party, via: who took or refused it,
// status: 'adopted' | 'refused', clause: the section it adds (put into the bill when it is taken),
// axis, from, to: the bill's lean moved on one question, mine: moved by you, note: the clerk's line }
export function enter(C, b, o = {}) {
  if (!b) return null;
  keepOriginal(b);
  const rec = { d: C?.s?.day ?? null, at: typeof C?.time === 'function' ? C.time() : '', t: String(o.t || ''), by: o.by || '', status: o.status || 'adopted', stage: o.stage || stageOf(b) };
  for (const k of ['party', 'via', 'clause', 'axis', 'from', 'to', 'mine', 'note']) if (o[k] != null && o[k] !== '') rec[k] = o[k];
  if (rec.status === 'adopted' && rec.clause && !(b.clauses || []).includes(rec.clause)) b.clauses = [...(b.clauses || []), rec.clause];
  (b.amended ||= []).push(rec);
  return rec;
}
// has anyone but you entered an amendment today (the Speaker's table takes one a day)
// what a bill takes with it from the House to the Senate and onto the desk: its record of amendments, the text it was
// introduced with, its number, and the clerk's papers (what it does, who gains and who pays, the case each side makes)
export function carry(b) {
  if (!b) return {};
  return { amended: (b.amended || []).slice(), orig: b.orig || null, cost: b.cost ?? null, cid: b.cid, hr: b.hr, links: b.links, preamble: b.preamble, kind: b.kind, domain: b.domain,
    does: b.does, gain: b.gain, lose: b.lose, args: b.args, cosponsor: b.cosponsor, state: b.state, town: b.town, fisc: b.fisc, fiscFrom: b.fiscFrom };
}
// the asks on a bill not yet put to the Speaker: an amendment taken or refused is not offered a second time
export function untried(b, asks) {
  const done = new Set((b?.amended || []).filter((a) => a && typeof a === 'object').map((a) => String(a.t || '').trim().toLowerCase()));
  return (asks || []).filter((x) => !done.has(String(x).trim().toLowerCase()));
}
export const takenUpOn = (b, day) => (b?.amended || []).some((a) => (typeof a === 'number' ? a : a && !a.mine && a.via ? a.d : null) === day);

// the record as a reader needs it: what was taken, what was offered and not taken, and the bill as introduced
export function changesOf(b) {
  const out = { orig: introduced(b), adopted: [], refused: [], older: 0 };
  if (!b) return out;
  const seen = new Set();
  for (const a of b.amended || []) {
    if (!a || typeof a !== 'object') continue;
    const r = !a.by && !a.mine && /^Filed at the clerk/.test(String(a.t || '')) ? { ...a, mine: true } : a;   // your floor amendments, as older builds entered them
    if (/refused|withdrawn|ruled out|failed|rejected/.test(String(a.status || ''))) out.refused.push(r);
    else { out.adopted.push(r); if (a.clause) seen.add(a.clause); }
  }
  // a section put in by amendment with no record of its own (an older save): taken, its mover not entered
  for (const c of b.clauses || []) if (isAmendClause(c) && !seen.has(c)) out.adopted.push({ t: clauseText(c), clause: c, older: true, status: 'adopted' });
  // older entries by day alone, with no section to show for them: offered and not taken
  const bare = (b.amended || []).filter((a) => typeof a === 'number').length;
  out.older = Math.max(0, bare - out.adopted.filter((a) => a.older).length);
  return out;
}
export const takenCount = (b) => changesOf(b).adopted.length;

// one amendment, as the clerk enters it
export function lineOf(a, { you = '' } = {}) {
  const who = a.mine ? (you ? `${you} (you)` : 'you') : a.by ? a.by + (a.party ? ` (${a.party})` : '') : '';
  const when = [WHERE[a.stage] || '', a.d != null ? `day ${a.d}${a.at ? ', ' + a.at : ''}` : ''].filter(Boolean).join(', ');
  const t = String(a.t || '').replace(/^Filed at the clerk\u2019s table:\s*/i, '').replace(/^Filed at the clerk's table:\s*/i, '');
  const refused = /refused|withdrawn|ruled out|failed|rejected/.test(String(a.status || ''));
  const what = a.clause || a.older ? `${refused ? 'Would add' : 'Adds'} a section: \u201c${clauseText(a.clause || t)}\u201d` : a.axis && a.from != null && a.to != null ? `On ${AXIS_NAME[a.axis] || a.axis}: ${t || `its lean moved from ${a.from} to ${a.to}`}` : t || 'An amendment';
  const by = a.older ? 'its mover not entered in the older record' : who ? `${refused ? 'offered' : 'moved'} by ${who}${a.via ? `, ${refused ? 'refused' : 'taken'} by ${a.via}` : ''}` : 'entered at the clerk\u2019s table';
  return `${what} \u2014 ${by}${when ? ' \u00b7 ' + when : ''}.`;
}
// one sentence: how far the bill on the page is from the bill as introduced
export function summary(b) {
  const ch = typeof b?.adopted === 'object' ? b : changesOf(b);
  const added = ch.adopted.filter((a) => a.clause || a.older).length, moved = ch.adopted.length - added, ref = ch.refused.length + ch.older;
  if (!ch.adopted.length && !ref) return `It stands as it was introduced: ${plural(ch.orig.length, 'section')}, no amendment taken.`;
  const parts = [];
  if (added) parts.push(`${plural(added, 'section')} added to the ${ch.orig.length} it was introduced with`);
  if (moved) parts.push(`${plural(moved, 'floor amendment')} moving where it stands`);
  if (!ch.adopted.length) parts.push('nothing taken');
  if (ref) parts.push(`${plural(ref, 'amendment')} offered and not taken`);
  const s = parts.join('; ');
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}
// the summary, only when something was amended or offered (for lists where most bills are untouched)
export const changedNote = (b) => { const ch = changesOf(b); return ch.adopted.length || ch.refused.length || ch.older ? summary(ch) : ''; };
// text lines, for places that print rather than build
export const changeLines = (b, opt) => changesOf(b).adopted.map((a) => lineOf(a, opt));

// the block for a sheet or a panel: the summary, what was taken, and what was offered and not taken
export function changeBlock(b, { title = 'What changed since it was introduced', you = '' } = {}) {
  const ch = changesOf(b);
  const box = el('div', { class: 'changes', style: { margin: '10px 0', padding: '10px 12px', borderLeft: '3px solid rgba(214,178,94,.75)', background: 'rgba(214,178,94,.07)', borderRadius: '6px', fontSize: '14px', lineHeight: '1.5' } });
  box.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: '.75', marginBottom: '4px', textTransform: 'uppercase' } }, title));
  box.append(el('div', null, summary(ch)));
  const list = (L) => { const ul = el('ul', { style: { margin: '4px 0 4px 18px', padding: '0' } }); for (const a of L) ul.append(el('li', { style: { margin: '2px 0' } }, lineOf(a, { you }))); return ul; };
  if (ch.adopted.length) box.append(el('div', { style: { marginTop: '6px', fontWeight: '600' } }, 'Taken'), list(ch.adopted));
  if (ch.refused.length || ch.older) {
    box.append(el('div', { style: { marginTop: '6px', fontWeight: '600', opacity: '.85' } }, 'Offered and not taken'));
    const ul = list(ch.refused); if (ch.older) ul.append(el('li', { style: { margin: '2px 0', opacity: '.8' } }, `${ch.older} more, entered by day alone in an older record.`));
    box.append(ul);
  }
  return box;
}
