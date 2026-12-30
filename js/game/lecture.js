// A real lecture for any class: the instructor talks the subject through (definitions, how it works, a worked case,
// the nuance) and questions it with real answers and real wrong answers, each explained. The matter comes from the
// lecture notes (lecturenotes_*.js); when the live model is answering, the instructor gives the lecture in their own
// words from those same notes, so no two periods sound alike. Used by game/classroom_schedule.js (lessonFor).
import { hashStr } from '../util.js';
import { MIL } from './lecturenotes_mil.js';
import { NAV } from './lecturenotes_nav.js';
import { UNI } from './lecturenotes_uni.js';

const NOTES = { ...MIL, ...NAV, ...UNI };
export const notesFor = (topic) => NOTES[topic] || NOTES[String(topic || '').replace(/[\u2018\u2019]/g, "'")] || null;
const lc1 = (x) => String(x || '').charAt(0).toLowerCase() + String(x || '').slice(1);
const clean = (x) => String(x || '').replace(/[*_#`]+/g, '').replace(/\s+/g, ' ').trim();

// the period: an opening, each passage taught, a question to the room after the second and fourth, one to the visitor
// at the end (which question goes where turns with the day, so a second sitting is not the first again), a summing-up
export function periodFrom(t, pt, notes, day = 0) {
  const L = notes.L, Q = notes.Q, rot = Math.abs(day + hashStr(t)) % Q.length;
  const q = (i) => { const [qq, ok, w1, w2, why] = Q[(i + rot) % Q.length]; return [qq, [ok, w1, w2].filter(Boolean), why]; };
  const heads = L.map((x) => x[0]);
  const steps = [['T', `Our subject today is ${lc1(t)}: ${lc1(pt).replace(/\.$/, '')}. ${L.length > 3 ? 'We shall go through it in ' + ['', 'one part', 'two parts', 'three parts', 'four parts', 'five parts', 'six parts'][Math.min(6, L.length)] + ', and I shall want answers as we go.' : 'Listen closely; I shall want answers.'}`, 0]];
  L.forEach(([, text], i) => {
    steps.push(['T', text, i + 1]);
    if (i === 1 && Q.length > 0) { const [qq, o, why] = q(0); steps.push(['Q', qq, o, why, i + 1]); }
    if (i === 3 && Q.length > 1) { const [qq, o, why] = q(1); steps.push(['Q', qq, o, why, i + 1]); }
  });
  if (Q.length > 2) { const [qq, o, why] = q(2); steps.push(['Y', qq, o, why, L.length]); }
  steps.push(['T', `So, to draw it together: ${heads.map(lc1).join('; ')}. Read over your notes on ${lc1(heads[Math.abs(day) % heads.length])} before next time; we build on it.`, L.length]);
  return { t, board: [t.toUpperCase(), ...heads], steps };
}

// the live lecture: the model speaks as the instructor, from the notes where there are notes, in a form we can teach from
const LIVE_WAIT = 4000;   // 20261230a: cap Live Talk wait so classes never stall
const pending = new Map();
function parse(txt) {
  const L = [], Q = []; let head = null;
  for (const raw of String(txt || '').split(/\n+/)) {
    const ln = raw.replace(/^[\s\-*\d.)]+(?=[A-Z]+:)/, '').trim();
    let m;
    if ((m = ln.match(/^HEAD:\s*(.+)$/i))) head = clean(m[1]).slice(0, 48);
    else if ((m = ln.match(/^SAY:\s*(.+)$/i)) && head) { L.push([head, clean(m[1])]); head = null; }
    else if ((m = ln.match(/^Q:\s*(.+)$/i))) { const p = m[1].split('|').map(clean).filter(Boolean); if (p.length >= 5) Q.push([p[0], p[1], p[2], p[3], p.slice(4).join(' ')]); }
  }
  return L.length >= 4 && Q.length >= 2 && L.every(([, s]) => s.length > 60) ? { L, Q } : null;
}
async function compose(G, o) {
  const LT = G.livetalk, n = o.notes;
  const who = o.instr ? `${o.instr.call || o.instr.name}` : 'the instructor';
  const ref = n ? '\n\nYour lecture notes for this period (teach this matter, in your own words, adding detail, examples and nuance):\n' + n.L.map(([h, s]) => `- ${h}: ${s}`).join('\n') + '\n' + n.Q.map(([q, a]) => `- Q: ${q} A: ${a}`).join('\n') : '';
  const sys = `You are ${who}, an instructor at ${o.inst}, lecturing ${o.who} in ${o.room}. You speak aloud to the class as a real professor does: plain spoken sentences, a clear definition of each term, how and why it works, a concrete worked example or case, and the nuance or common mistake. No markdown, no lists, no stage directions. You never mention games, players or anything outside the world of the lecture. Money, where it arises, is in guilders.`;
  const user = `Today's period: ${o.t}: ${o.pt}.${ref}\n\nReply exactly in this form, five or six parts, then three questions:\nHEAD: <a short heading for the blackboard>\nSAY: <what you say on it: three to five spoken sentences>\n(repeat HEAD and SAY for each part)\nQ: <a question on the matter> | <the right answer> | <a plausible wrong answer> | <another plausible wrong answer> | <one sentence on why the right answer is right>\n(three Q lines, each on a different part; never make the answer just the heading's words)`;
  const txt = await LT.chat([{ role: 'system', content: sys }, { role: 'user', content: user }], { max: 1100, temp: 0.8, lane: 'fast', ms: 45000 });
  return parse(txt);
}
// the lesson to teach now: live when the model answers in time (kept for the day, by room and subject), else the notes;
// a live lecture that comes in late is kept for the next sitting. Returns { les, live, notes }.
export async function lectureFor(G, o) {
  const s = G.career.s, key = o.roomId + '|' + o.t, cache = (s.lectures ||= {});
  const notes = notesFor(o.t);
  const fromNotes = notes ? periodFrom(o.t, o.pt, notes, s.day) : null;
  const hit = cache[key];
  if (hit && hit.d === s.day && hit.L) return { les: periodFrom(o.t, o.pt, hit, s.day), live: true, notes: !!notes };
  const LT = G.livetalk;
  if (LT && LT.cfg?.on && LT.up === true) {
    let job = pending.get(key);
    if (!job) {
      job = compose(G, { ...o, notes }).then((r) => { if (r) { cache[key] = { d: s.day, L: r.L, Q: r.Q }; const ks = Object.keys(cache); if (ks.length > 40) delete cache[ks[0]]; } return r; }).catch((e) => { console.warn('lecture', e); return null; }).finally(() => pending.delete(key));
      pending.set(key, job);
    }
    o.onWait?.();
    const r = await Promise.race([job, new Promise((q) => setTimeout(() => q(null), LIVE_WAIT))]);
    if (r) return { les: periodFrom(o.t, o.pt, r, s.day), live: true, notes: !!notes };
  }
  if (hit?.L) return { les: periodFrom(o.t, o.pt, hit, s.day), live: true, notes: !!notes };   // an earlier day's live lecture beats none
  return { les: fromNotes, live: false, notes: !!notes };
}
