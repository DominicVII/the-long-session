// Letters and cables written out in full, in the sender's own hand, and answered in yours.
// A letter in the box is a whole letter: who it is from, what they want, why, and how they sign. With live talk on
// (a model on your own machine), the sender writes it in their own words; without it, it is written from what the
// world knows of them. You can answer with the buttons, or sit down and write back in your own words, and they may
// write again.
import { REALMS } from './state.js';
import { rng } from '../util.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const relWord = (a) => (a >= 60 ? 'warm' : a >= 20 ? 'friendly' : a > -20 ? 'correct' : a > -60 ? 'cool' : 'hostile');
const realmOf = (m) => m.realm || Object.keys(REALMS).find((k) => (m.from + ' ' + m.subject).includes(String(REALMS[k]).replace(/^the /, '')));
const personOf = (G, m) => (m.fromId != null ? (G.seed.people || []).find((p) => p.id === m.fromId) : null);
const surname = (n) => String(n || '').split(/[\s,]+/).filter(Boolean).slice(-1)[0] || n;

// ---- written from the world, without a model
export function writeOut(G, m) {
  if (m.full) return m.full;
  const s = G.career.s, r = rng('letter:' + m.id + ':' + (m.day || s.day)), you = G.seed.you?.name || '', addr = G.address || 'Sir';
  const bill = s.bill?.title, bread = Number(s.bread || 2.4).toFixed(2), wx = (G.sky?.label || 'the weather').toLowerCase(), E = s.eco || {};
  const p = personOf(G, m), L = p?.lines || {}, P = [];
  const k = m.kind || 'note';
  if (k === 'cable') {
    const realm = realmOf(m), rel = s.realms?.[realm] || 0, name = String(REALMS[realm] || 'the realm');
    P.push(`CABLE. ${m.at || ''}. FROM THE MISSION OF ${name.toUpperCase()}. FOR THE PERSONAL ATTENTION OF ${String(G.title || addr).toUpperCase()}.`);
    P.push(`${pick(r, ['Our government presents its compliments, and asks', 'The Foreign Ministry sends its regards, and asks', 'We write on instruction from the capital, and ask'])} that this be read by you and not summarised by a clerk.`);
    P.push(rel >= 20
      ? `Relations between our two governments are ${relWord(rel)}, and we mean to keep them so. ${pick(r, ['Our harvest was fair; yours, we read, is under pressure from the price of bread at ' + bread + '.', 'Our merchants report your ports busy and your tariff steady, and they are glad of both.', 'Our people still speak of your last visit.'])}`
      : rel <= -20
        ? `We will not pretend that relations are what they were. They are ${relWord(rel)}. ${pick(r, ['Your tariff falls hardest on our grain.', 'Your papers print things about our government that your government does nothing to correct.', 'Our fishermen are turned away from waters they have fished for a hundred years.'])}`
        : `Relations are ${relWord(rel)}, which is to say that nothing has gone wrong and nothing has been built.`);
    P.push(`${pick(r, ['We note', 'Our minister notes'])} the weather (${wx}), the price of bread (${bread}) and the border, in that order. ${E.tariff != null ? `Your tariff stands at ${Math.round((E.tariff || 0) * 100)} percent; we would welcome a word on where it is going.` : ''}`);
    P.push(bill ? `We follow the ${bill} with interest, since what passes your House is read in our markets the next morning.` : 'We follow your House with interest.');
    P.push(`We would be grateful for an answer by the end of the week, in whatever form you think fit. A word from you carries further than a note from your ministry.`);
    P.push(`${pick(r, ['With the highest consideration', 'With every respect', 'With assurances of our regard'])},\n${/^The mission/i.test(m.from || '') ? `${pick(r, ['The Ambassador', 'For the Ambassador, the Chargé d’Affaires', 'The Minister Plenipotentiary'])} of ${name}` : m.from}`);
  } else if (k === 'press') {
    P.push(`${addr},`);
    P.push(m.body || 'I am filing tonight.');
    P.push(`${pick(r, ['I would rather have your words than my guess at them.', 'The story runs with or without you. It runs better with you.', 'I have two sources on the other side and none on yours, and I would like that to be fairer.'])} ${bill ? `The question is simple: where do you stand on the ${bill}, and how many votes do you think you have?` : ''}`);
    P.push(`${pick(r, ['Deadline is nine.', 'I can hold the page until nine.', 'My editor wants it by nine and means eight.'])} A line will do. Background will do. Silence will be printed as silence.`);
    P.push(`${m.from || 'The paper'}`);
  } else if (k === 'home' || k === 'homeback') {
    P.push(`Dear ${addr},`);
    P.push(m.body || 'We are writing from home.');
    P.push(`${pick(r, ['Bread is ' + bread + ' at the corner now, and it was less in the spring.', 'The street is quieter since the water went down, but not everyone has come back.', 'My husband says not to bother you. I said that is what you are for.'])} ${E.unemp > 0.09 ? 'Work is thin. The board at the Union Hall has more names than places.' : E.unemp < 0.05 ? 'There is work, if you can get to it.' : ''}`);
    P.push(pick(r, ['We are managing. We would manage better with a word from you.', 'We are not asking for much. We are asking to be heard.', 'Thank you for reading this far. Not everyone does.']));
    P.push(`Yours, from home,\n${String(m.from || 'A neighbour').split(',')[0]}`);
  } else {
    // a colleague
    P.push(`${addr.replace(/^Mr\. |^Representative |^Senator |^Governor /, (x) => x)},`);
    P.push(m.body || L.say || 'A word, when you have a moment.');
    if (L.now) P.push(L.now);
    if (p?.creed) P.push(`You know where I stand: ${p.creed}. ${bill ? `On the ${bill} I will ${pick(r, ['hear you out', 'be where I said I would be', 'want something in return, and you will not be surprised what'])}.` : ''}`);
    else if (bill) P.push(`On the ${bill}: ${pick(r, ['I have not made up my mind, and I would rather make it up with you than against you.', 'count me where I was last week, unless someone gives me a reason.', 'there are three of us who vote together on this. Talk to me and you talk to all three.'])}`);
    P.push(pick(r, ['My door is open, and so is the bottle in the drawer.', 'Write back or find me in the corridor; either will do.', 'No answer needed, but one would be welcome.']));
    P.push(`${pick(r, ['Yours', 'Regards', 'With respect'])},\n${surname(m.from) === m.from ? m.from : String(m.from).split(',')[0]}`);
  }
  return (m.full = P.filter(Boolean).join('\n\n'));
}

// ---- written by the sender, when a model is there: their own words, once, kept
export async function pen(G, m) {
  const LT = G.livetalk; if (!LT || m.penned || m.penning) return false;
  if (!(await LT.probe())) return false;
  m.penning = true;
  try {
    const s = G.career.s, p = personOf(G, m), realm = realmOf(m);
    const who = p ? { p, name: p.name, id: p.id, title: p.role } : { p: { name: m.from, role: m.kind === 'cable' ? `the mission of ${REALMS[realm]}` : m.kind === 'home' ? `a constituent in ${s.district || 'the district'}` : '' }, name: m.from };
    const facts = [`Today is day ${s.day}.`, s.bill?.title ? `The bill before the House is the ${s.bill.title}.` : '', `Bread costs ${Number(s.bread || 2.4).toFixed(2)}.`,
      m.kind === 'cable' && realm ? `Your government's relations with the Republic are ${relWord(s.realms?.[realm] || 0)}.` : ''].filter(Boolean).join(' ');
    const ask = m.kind === 'cable'
      ? `Write the diplomatic cable your mission sends to ${G.title || 'the head of government'} today. Subject: ${m.subject}. What it must say: ${m.body}. ${facts} Write it as a real cable: a header line, then four or five short paragraphs, then the formal close and who signs it. 180 to 320 words. Only the cable.`
      : `Write the letter you send to ${G.address || 'them'} (${G.title || ''}) today. Subject: ${m.subject}. What it is about: ${m.body}. ${facts} Write it in your own voice, as you would really write it: a greeting, three to five paragraphs saying what you want and why, and your sign-off with your name. 160 to 320 words. Only the letter.`;
    const t = await LT.line(who, ask, '', null, 0, 700, true);
    if (t.live && t.text && t.text.length > 120) { m.full = t.text.trim(); m.penned = true; return true; }
    return false;
  } catch (e) { return false; } finally { m.penning = false; }
}

// ---- your own words back; they answer, in a day or so, by letter
export async function writeBack(G, m, text) {
  const C = G.career, s = C.s, t = String(text || '').trim(); if (!t) return;
  m.answered = true; m.reply = t.length > 140 ? t.slice(0, 137) + '\u2026' : t; m.replyFull = t;
  const warm = /thank|grateful|glad|welcome|friend|happy to|of course|count on|agree|support|will do|yes/i.test(t), cold = /no\b|cannot|won't|refuse|demand|unacceptable|never|threat/i.test(t);
  const realm = realmOf(m);
  if (m.kind === 'cable' && realm) s.realms[realm] = Math.max(-100, Math.min(100, (s.realms[realm] || 0) + (warm ? 3 : cold ? -3 : 1) + Math.min(2, t.length / 400)));
  else if (m.fromId != null) C.bumpRel?.(m.fromId, warm ? 5 : cold ? -4 : 2, 1);
  if (m.kind === 'press') { C.wire(`${G.title || 'The member'}, in a letter to ${String(m.from).split(',')[0]}: \u201c${t.slice(0, 160)}${t.length > 160 ? '\u2026' : ''}\u201d`, String(m.from).split(',').slice(-1)[0].trim() || 'The Wire'); }
  C.note(`You wrote back to ${m.from} in your own words.`);
  // their answer: written now if the model is there (and kept for when it arrives), else from the world
  const back = { id: m.id * 10 + 7 + Math.floor(Math.random() * 3), from: m.from, fromId: m.fromId, realm, subject: `Re: ${m.subject}`, kind: m.kind === 'cable' ? 'cable' : m.kind === 'press' ? 'press' : 'note', day: s.day + 1, at: '7:40 am', read: false, answered: false, inReplyTo: m.id, body: '' };
  back.body = m.kind === 'cable'
    ? (warm ? 'The minister has read your reply himself, and was glad of it. He asks that a meeting be fixed.' : cold ? 'Your reply has been received, and forwarded to the capital without comment, which is itself a comment.' : 'Your reply has been received with thanks and sent on to the capital.')
    : m.kind === 'press' ? (cold ? 'Noted. It runs tomorrow as you wrote it.' : 'Thank you. It runs tomorrow, in your words, near the top.')
      : (warm ? 'Thank you for writing back yourself. Not many do.' : cold ? 'I read your letter twice. I had hoped for better, and I will say so.' : 'Thank you for your letter. I will hold you to it.');
  (s.pendingMail ||= []).push(back);
  try {
    const LT = G.livetalk;
    if (LT && (await LT.probe())) {
      const p = personOf(G, m), who = p ? { p, name: p.name, id: p.id } : { p: { name: m.from }, name: m.from };
      const ask = `You wrote to ${G.address || 'them'}: "${(m.full || m.body || '').slice(0, 1500)}"\n\nThey wrote back in their own hand: "${t.slice(0, 2000)}"\n\nWrite your answer to their letter, as a ${m.kind === 'cable' ? 'cable from the mission' : 'letter'} in your own voice: what you make of what they said, and what you will do now. 120 to 260 words. Only the ${m.kind === 'cable' ? 'cable' : 'letter'}.`;
      const r = await LT.line(who, ask, '', null, 0, 600, true);
      if (r.live && r.text?.length > 80) { back.full = r.text.trim(); back.penned = true; }
    }
  } catch (e) { /* the world writes it instead */ }
}
// answers due today come into the box with the morning post
export function deliver(G) {
  const s = G.career.s, P = s.pendingMail || []; if (!P.length) return 0;
  const due = P.filter((x) => x.day <= s.day); s.pendingMail = P.filter((x) => x.day > s.day);
  for (const x of due) s.mail.unshift(x);
  return due.length;
}
