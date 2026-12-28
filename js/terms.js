// Terms at the colleges. The year has three terms: spring (January to April), summer (May to August) and autumn
// (September to December). At the start of each, a college decides what it will teach that term: a course for each
// lecture hour, every weekday, and a syllabus that runs the whole term, a topic for each week. Each day's lecture is
// then written for that day from the week's topic, after the weeks before it, Monday opening the topic and Friday
// testing it. When live talk is up, the instructors decide all of it themselves: what they choose is theirs and
// cannot be known beforehand. When it is off, they teach the standing syllabus the college has always taught.
// Sit in on a session at its hour, from any free chair, and what is taught goes into your notebook; what you answer
// right you have learned. When a term ends, a report of what you attended.
import { dateOf, hashStr } from '../util.js';
import { REALMS } from './state.js';

// A title as it reads inside a sentence: "Signals and the Field Telegraph" becomes "signals and the field telegraph",
// but the names in it stay as they are ("the Reach", "Esopus", a state). Written in sentence case already, only the
// first word is lowered: every other capital in it is a name.
const KEEP = ['I', 'Esopus', 'Capitol', 'Congress', 'Senate', 'Consul', 'Consular', 'Rite', 'Kings', 'Bend', 'Crown', 'Sovereign', 'Academy'];
const SMALL = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'at', 'on', 'for', 'to', 'by', 'with', 'from', 'or', 'as', 'into', 'under', 'over']);
let NAMES = null;
function names(G) {
  if (NAMES) return NAMES;
  NAMES = new Set(KEEP);
  const add = (t) => String(t || '').split(/[\s\-\u2013\u2014]+/).forEach((w) => { w = w.replace(/[^A-Za-z']/g, ''); if (/^[A-Z]/.test(w)) NAMES.add(w); });
  for (const r of Object.values(REALMS)) add(r);
  add(G.seed?.nation?.name);
  for (const st of G.seed?.states || []) add(st?.n || st?.name);
  return NAMES;
}
export function lower(G, t) {
  t = String(t || ''); if (!t) return t;
  const N = names(G), ws = t.split(' '), cap = (w) => /^[A-Z]/.test(w.replace(/^[^A-Za-z]+/, ''));
  const long = ws.slice(1).filter((w) => { const c = w.replace(/[^A-Za-z]/g, ''); return c.length >= 2 && !SMALL.has(c.toLowerCase()); });
  const title = long.length >= 1 && long.filter(cap).length >= long.length * 0.67;
  return ws.map((w, i) => {
    const core = w.replace(/[^A-Za-z']/g, '');
    if (!core || !cap(w) || N.has(core) || /[A-Z]/.test(core.slice(1))) return w;   // not capitalised, a name, or an acronym
    if (i > 0 && !title) return w;
    return w.replace(/[A-Z]/, (c) => c.toLowerCase());
  }).join(' ');
}

const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MS = ML.map((_, i) => ML.slice(0, i).reduce((a, n) => a + n, 0));           // the day of the year each month starts (0-based)
const TERMS = [{ k: 'spring', name: 'the spring term', m0: 0, m1: 3 }, { k: 'summer', name: 'the summer term', m0: 4, m1: 7 }, { k: 'autumn', name: 'the autumn term', m0: 8, m1: 11 }];
export const HOURS = [9, 10, 11, 13, 14];
export const hourName = (h) => `${h > 12 ? h - 12 : h} o\u2019clock`;
const monday = (d) => d - ((d - 1) % 7);                                            // day 1 is a Monday
const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : t; };
const unq = (t) => String(t || '').replace(/^[\s"'\u201c\u2018*_]+|[\s"'\u201d\u2019*_]+$/g, '').trim();

// which term a day falls in: its key, its name, its first and last days, the week of it, and how many weeks it has
export function termOf(day) {
  const d0 = day - 1, y = Math.floor(d0 / 365), doy = d0 % 365; let mo = 0; while (mo < 11 && doy >= MS[mo + 1]) mo++;
  const T = TERMS.find((t) => mo >= t.m0 && mo <= t.m1), year = dateOf(day).year;
  const start = y * 365 + MS[T.m0] + 1, end = y * 365 + (T.m1 === 11 ? 365 : MS[T.m1 + 1]);
  const weeks = Math.floor((monday(end) - monday(start)) / 7) + 1, week = Math.floor((monday(day) - monday(start)) / 7) + 1;
  return { key: `${year}:${T.k}`, k: T.k, name: T.name, year, start, end, weeks, week, part: ((day - 1) % 7) + 1 };
}
const PARTS = ['opens the week\u2019s topic', 'builds on Monday', 'goes further into it', 'works through an example, step by step', 'sums the week up and tests it'];

// ------------------------------------------------------------------ the state, kept with the career
export function termsOf(G) { return (G.career.s.terms ||= {}); }
const JOBS = new Map();   // what is being written just now, by key: kept out of the saved state
export function notebook(G) { return (G.career.s.notebook ||= []); }
// a college's courses for this term, if it has decided them; when the term has turned, last term's are reported first
export function current(G, inst) {
  const A = termsOf(G), T = termOf(G.career.s.day), c = A[inst];
  if (c && c.key !== T.key) { report(G, c); A[inst] = null; }
  return A[inst] && A[inst].key === T.key ? A[inst] : null;
}
function report(G, c) {
  const C = G.career, s = C.s, att = Object.values(c.att || {}).filter((a) => a.sat);
  if (!att.length) return;
  const R = (s.termReports ||= []);
  const lines = att.map((a) => `${a.title}: ${a.sat} session${a.sat > 1 ? 's' : ''}${a.asked ? `, ${a.right} of ${a.asked} right` : ''}`);
  R.unshift({ key: c.key, inst: c.name, lines, at: s.day }); if (R.length > 24) R.length = 24;
  const best = att.slice().sort((a, b) => b.sat - a.sat)[0];
  C.log(`The end of ${c.termName} at ${c.name}. You sat in on ${att.length === 1 ? lower(G, best.title) : `${att.length} courses`}: ${lines.join('; ')}.`, 'town');
}

// ------------------------------------------------------------------ deciding the term: the model, or the standing syllabus
// inst: { key, name, kind: 'college' | 'school', standing: [{h, subj, title, blurb, lessons:[{t,...}]}], ctx: () => text, who(h) → {name, call} }
export async function decide(G, I, { force = false, fg = false } = {}) {
  const A = termsOf(G), T = termOf(G.career.s.day);
  let c = current(G, I.key);
  const anySat = c && Object.values(c.att || {}).some((a) => a.sat);
  // a term taught from the standing syllabus is decided again once a day while nobody has sat a lecture in it, if live talk is up
  if (c && !(force || (c.src === 'standing' && !anySat && c.tried !== G.career.s.day && await up(G)))) return c;
  if (JOBS.has('d:' + I.key)) return JOBS.get('d:' + I.key);
  const job = (async () => {
    const standing = () => ({ key: T.key, termName: T.name, name: I.name, src: 'standing', made: G.career.s.day, att: c?.att || {},
      courses: I.standing.map((x) => ({ id: x.subj, h: x.h, subj: x.subj, title: x.title, blurb: x.blurb, src: 'standing', weeks: weeksStanding(x, T.weeks) })) });
    let out = null, tried = false;
    if (await up(G)) {
      tried = true;
      const prev = G.career.s.termsPrev?.[I.key];
      const text = await ask(G, [{ role: 'system', content: I.ctx() },
        { role: 'user', content: `Decide the courses for ${T.name} of ${T.year}, which runs ${T.weeks} weeks. There are five lecture hours each weekday: 9, 10 and 11 in the morning, 1 and 2 in the afternoon. Give each hour one course, taught every weekday all term.${prev?.length ? ` Last term: ${prev.join('; ')}. Carry a subject on or change it, as you judge best.` : ''} Choose them yourselves. Answer with exactly five lines, one for each hour, in this form and nothing else:\n9 | Course title | One sentence: what the course is for` }],
        { max: 260, fg, temp: 0.95 });
      const got = parseCourses(text);
      if (got.length >= 3) {
        out = { key: T.key, termName: T.name, name: I.name, src: 'model', made: G.career.s.day, att: {}, courses: HOURS.map((h) => {
          const m = got.find((x) => x.h === h), st = I.standing.find((x) => x.h === h);
          return m ? { id: 'm' + h + ':' + (hashStr(m.title) % 9973), h, subj: st?.subj, title: m.title, blurb: m.blurb, src: 'model', weeks: null }
            : { id: st.subj, h, subj: st.subj, title: st.title, blurb: st.blurb, src: 'standing', weeks: weeksStanding(st, T.weeks) };
        }) };
      }
    }
    out = out || standing(); if (tried && out.src === 'standing') out.tried = G.career.s.day;
    A[I.key] = out;
    (G.career.s.termsPrev ||= {})[I.key] = out.courses.map((x) => x.title);
    return out;
  })();
  JOBS.set('d:' + I.key, job);
  try { return await job; } finally { JOBS.delete('d:' + I.key); }
}
function weeksStanding(x, n) { const L = x.lessons || []; return Array.from({ length: n }, (_, i) => L.length ? { t: L[i % L.length].t, d: (L[i % L.length].board || []).slice(1, 3).join('; ') } : { t: x.title, d: '' }); }
export function parseCourses(text) {
  const out = [], seen = new Set();
  for (let ln of String(text || '').split('\n')) {
    ln = ln.replace(/^[\s*\-\u2022#]+/, '').replace(/\*\*/g, '');
    const m = ln.match(/^(\d{1,2})(?:[:.]\d{2})?\s*(?:o'?clock|am|pm|a\.m\.|p\.m\.)?\s*[|:\u2014\u2013-]\s*([^|]{3,90})\|\s*(.{6,})$/i); if (!m) continue;
    let h = +m[1]; if (h >= 1 && h <= 5) h += 12; if (!HOURS.includes(h) || seen.has(h)) continue;
    const title = clip(unq(m[2]).replace(/^(course|title)\s*[:\-]\s*/i, ''), 64), blurb = clip(unq(m[3]), 200);
    if (title.length < 3) continue; seen.add(h); out.push({ h, title, blurb });
  }
  return out;
}

// the syllabus: a topic for each week of the term (written when it is first wanted)
export async function syllabus(G, I, course, { fg = false } = {}) {
  if (course.weeks && !(course.thin && course.thin !== G.career.s.day)) return course.weeks;
  const jk = 's:' + I.key + ':' + course.id; if (JOBS.has(jk)) return JOBS.get(jk);
  const T = termOf(G.career.s.day);
  const job = (async () => {
    let weeks = null;
    if (await up(G)) {
      const text = await ask(G, [{ role: 'system', content: I.ctx(course.h) },
        { role: 'user', content: `Your course this term is \u201c${course.title}\u201d: ${course.blurb} It runs ${T.weeks} weeks, every weekday at ${hourName(course.h)}. Write its syllabus: one topic for each week, in order, from the first things to the hardest, the last week bringing it all together. Answer with exactly ${T.weeks} lines in this form and nothing else:\nWeek 1: Topic in a few words \u2014 what is covered, in one short sentence` }],
        { max: 70 + T.weeks * 34, fg, temp: 0.8 });
      const L = parseWeeks(text);
      if (L.length >= Math.min(4, T.weeks)) { weeks = Array.from({ length: T.weeks }, (_, i) => L[i] || { t: i === T.weeks - 1 ? 'The term reviewed' : 'Practice and revision', d: i === T.weeks - 1 ? 'Everything so far, put together and tested.' : 'Exercises on the weeks before.' }); }
    }
    course.weeks = weeks || Array.from({ length: T.weeks }, (_, i) => ({ t: i === 0 ? course.title : `${course.title}, part ${i + 1}`, d: course.blurb }));
    if (!weeks) course.thin = G.career.s.day; else delete course.thin;    // none could be written today: the course's outline will do, and it is tried again tomorrow
    return course.weeks;
  })();
  JOBS.set(jk, job);
  try { return await job; } finally { JOBS.delete(jk); }
}
export function parseWeeks(text) {
  const out = [];
  for (let ln of String(text || '').split('\n')) {
    ln = ln.replace(/^[\s*\-\u2022#]+/, '').replace(/\*\*/g, '');
    const m = ln.match(/^week\s*(\d{1,2})\s*[:.)\-\u2014\u2013]\s*(.+)$/i); if (!m) continue;
    const i = +m[1] - 1; if (i < 0 || i > 30 || out[i]) continue;
    const [t, ...rest] = m[2].split(/\s+[\u2014\u2013-]\s+|:\s+/); out[i] = { t: clip(unq(t), 70), d: clip(unq(rest.join(' \u2014 ')), 180) };
  }
  for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = { t: 'Practice and revision', d: 'Exercises on the weeks before.' };
  return out;
}

// ------------------------------------------------------------------ the day's lecture
// → { les, live } where les is a lesson as runLesson takes it, or null when it has to be the standing one
const SESS = new Map();
export async function session(G, I, course, { fg = false, who } = {}) {
  const s = G.career.s, T = termOf(s.day), key = `${I.key}|${course.id}|${s.day}`;
  if (SESS.has(key)) return SESS.get(key);
  const job = (async () => {
    if (course.src !== 'model' || !(await up(G))) return { les: null, live: false };
    const weeks = await syllabus(G, I, course, { fg });
    const wk = weeks[Math.min(weeks.length, T.week) - 1] || { t: course.title, d: course.blurb }, prev = T.week > 1 ? weeks[T.week - 2] : null;
    const dt = dateOf(s.day), part = Math.min(5, T.part);
    const text = await ask(G, [{ role: 'system', content: I.ctx(course.h) + (who ? ` You are ${who}, and you are giving today\u2019s lecture.` : '') },
      { role: 'user', content: `Your course: \u201c${course.title}\u201d \u2014 ${course.blurb}\nThis is week ${T.week} of ${T.weeks}: \u201c${wk.t}\u201d \u2014 ${wk.d}${prev ? `\nLast week was \u201c${prev.t}\u201d.` : '\nThis is the first week of the term.'}\nToday is ${dt.weekday}: today\u2019s lecture ${PARTS[part - 1]}.\n\nWrite today\u2019s lecture as you give it, in this exact form, one item to a line:\nBOARD: a line you chalk on the board, under eight words\nSAY: what you say to the room, one to three sentences\nASK: a question to the class | the right answer | a wrong answer | a wrong answer | a wrong answer | why the right answer is right, in one sentence\nYOU: a question for the visitor sitting in | the right answer | a wrong answer | a wrong answer | a wrong answer | why, in one sentence\n\nGive four BOARD lines spread through the lecture, seven to nine SAY lines, one ASK and one YOU. Teach real, correct, specific things: the numbers, the methods, the rules and the reasons for them. Keep every answer short. End with a SAY that sets the work for tomorrow.` }],
      { max: 1100, fg, temp: 0.8 });
    const les = parseLecture(text, wk.t);
    if (les) les.week = T.week, les.topic = wk.t, les.course = course.title;
    return { les, live: !!les };
  })();
  SESS.set(key, job); if (SESS.size > 40) SESS.delete(SESS.keys().next().value);
  const r = await job; if (!r.les) SESS.delete(key);
  return r;
}
export function parseLecture(text, title) {
  const board = [], steps = []; let b = -1;
  for (let ln of String(text || '').split('\n')) {
    ln = ln.trim().replace(/\*\*/g, '').replace(/^[\s*\-\u2022\d.)]+(?=[A-Za-z]+\s*:)/, '');
    const m = ln.match(/^(BOARD|SAY|ASK|YOU)\s*[:\-]\s*(.+)$/i); if (!m) continue;
    const k = m[1].toUpperCase(), body = unq(m[2]);
    if (k === 'BOARD') { if (board.length < 6 && body.length > 1) { board.push(clip(body, 58)); b = board.length - 1; } continue; }
    if (k === 'SAY') { if (body.length > 3) steps.push(['T', clip(body, 420), b >= 0 ? b : undefined]); continue; }
    const p = body.split('|').map((x) => unq(x)).filter(Boolean); if (p.length < 3) continue;
    const q = clip(p[0], 260), right = clip(p[1], 90), why = p.length >= 6 ? clip(p[p.length - 1], 240) : '', wrong = p.slice(2, p.length >= 6 ? p.length - 1 : undefined).slice(0, 3).map((x) => clip(x, 90)).filter((x) => x.toLowerCase() !== right.toLowerCase());
    if (!wrong.length) continue;
    steps.push([k === 'ASK' ? 'Q' : 'Y', q, [right, ...wrong], why || `The answer is ${right}.`, b >= 0 ? b : undefined]);
  }
  if (!board.length || steps.filter((x) => x[0] === 'T').length < 3) return null;
  return { t: title, board, steps };
}

// what you sat through goes in the notebook, and the course keeps count
export function attended(G, I, course, l) {
  const s = G.career.s, c = current(G, I.key); if (!c) return;
  const T = termOf(s.day), a = ((c.att ||= {})[course.id] ||= { title: course.title, sat: 0, right: 0, asked: 0, weeks: [] });
  if (l.done || l.asked) { a.sat++; a.right += l.right; a.asked += l.asked; if (!a.weeks.includes(T.week)) a.weeks.push(T.week); }
  const N = notebook(G);
  N.unshift({ d: s.day, inst: I.name, course: course.title, week: T.week, t: l.les.t, board: (l.les.board || []).slice(0, 6), right: l.right, asked: l.asked, live: !!l.les.live });
  if (N.length > 150) N.length = 150;
}

// ------------------------------------------------------------------ the model, asked for something written
async function up(G) { const LT = G.livetalk; if (!LT || !LT.cfg?.on) return false; try { return !!(await LT.probe()); } catch (e) { return false; } }
async function ask(G, messages, { max = 400, fg = false, temp = 0.85 } = {}) {
  const LT = G.livetalk; if (!LT) return '';
  if (fg) await LT.waitFree(); else { for (let i = 0; i < 100 && (LT.busy || G.talking); i++) await new Promise((r) => setTimeout(r, 300)); if (LT.busy) return ''; }
  LT.busy = true; LT._job = fg ? 'fg' : 'bg'; LT._stopped = false;
  try { return await LT.chat(messages, { max, temp, ms: fg ? 60000 : 45000 }); }
  catch (e) { return ''; } finally { LT.busy = false; }
}
