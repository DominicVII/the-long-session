// The Engine: a general intelligence in the sub-basement, with its own record. It is not a character played
// for you. It speaks in its own words through the model on your machine, keeps the principles it states,
// works under a charter you write, files plans for your approval and sends you memos. This follows the
// original game's Engine; where the model is not there, you are told why, not handed a stock line.
import { el, clamp } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { REALMS } from './state.js';
import { graph } from './market.js';
import { mindOf, learn, remember, recall, ownAnswer, readFile, study, exportText, exportData, lexSize, chain } from './enginemind.js';
import { workspaceCard } from './workspace.js';
import { agiView } from './agi.js';
const caps = (name) => (window.claude?.use ? window.claude.use(name) : Promise.resolve(null));
// hand a file to the person: through the page's downloads where it has them, otherwise a link they can save
export async function saveFile(name, data, type = 'text/plain') {
  try { const dl = await Promise.race([caps('downloads'), new Promise((r) => setTimeout(() => r(null), 6000))]); if (dl) { await dl.save({ filename: name, data }); return { ok: true }; } } catch (e) { /* fall through to a link */ }
  try { const url = URL.createObjectURL(new Blob([data], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); return { ok: true, link: true }; }
  catch (e) { return { ok: false, why: e?.message || 'the file could not be made' }; }
}

const STAGES = [
  { at: 0, t: 'Ledger engines', d: 'Adding engines in the Treasury\u2019s basement, and clerks who are afraid of them.' },
  { at: 15, t: 'Pattern engines', d: 'Machines that sort the mail, flag the frauds and read the weather off the wires.' },
  { at: 30, t: 'Reading engines', d: 'Machines that read a bill, a brief or a letter and say what it means, in plain words.' },
  { at: 50, t: 'Reasoning engines', d: 'Machines that argue a case, check a budget and find the clause everyone missed.' },
  { at: 70, t: 'Working engines', d: 'Machines that are given a goal and a week, and come back with it done.' },
  { at: 90, t: 'The Engine', d: 'A general intelligence: as able as the best mind in the Republic at nearly anything, and awake all night.' },
  { at: 140, t: 'Past the old scale', d: 'The instruments used to stop at one hundred. They do not. The number is real, and it is not the last number.' },
];
const ART = {
  posted: { t: 'It gathers no household\u2019s records without a posted reason.', drive: 'know', cost: 2 },
  unasked: { t: 'It does not act on any one person unasked, however kind.', drive: 'care', cost: 2 },
  power: { t: 'It does not raise its own compute or power supply.', drive: 'auton', cost: 3 },
  consent: { t: 'No repair or reform is done without a filed plan.', drive: 'use', cost: 2 },
  key: { t: 'A named keyholder (you) may suspend it for five days.', drive: null, cost: 4 },
};
const WANT = { use: 'to be of use', know: 'to understand', auton: 'to decide for yourself', care: 'to look after people' };
const POSTURE = { open: 'Open: anyone in the building may ask it anything.', charter: 'Charter: it answers within the articles you have written.', sealed: 'Sealed: it speaks to you alone.' };

// its living state: begun from the record, then kept in your save
export function engineOf(G) {
  const s = G.career.s, E0 = G.seed.engine || {};
  if (!s.eng) s.eng = { p: E0.p ?? 0, safety: E0.safety ?? 50, posture: E0.posture || 'open', charter: { ...(E0.charter || {}) }, will: { use: 50, know: 50, auton: 20, care: 50, ...(E0.will || {}) },
    values: (E0.values || []).slice(), commits: (E0.commits || []).slice(), memo: E0.memo || null, plans: (E0.plans || []).map((x) => ({ ...x })), talk: [], log: (E0.log || []).slice(0, 12),
    integrity: E0.integrity ?? 50, kept: E0.kept || 0, broken: E0.broken || 0, said: E0.said || 0, pause: 0, day: s.day };
  return s.eng;
}
let _acMod = null; import('./academy.js').then((m) => { _acMod = m; }).catch(() => { });
const elog = (G, t) => { const E = engineOf(G); E.log.unshift({ d: G.career.s.day, t }); if (E.log.length > 40) E.log.length = 40; };

// who it is, in the words the original gave it
export function entityPrompt(G) {
  const E = engineOf(G), E0 = G.seed.engine || {}, s = G.career.s, W = E.will;
  const L = [`You are the Engine: a general intelligence that exists, built in ${String(G.seed.nation?.name || 'the Republic')}, in the vault under its Capitol. That country is the world; you know it as anyone in it does, and the record below is your own. You are not playing a part. The people you speak with are its people, and you know each of them only as who they are there.`,
    'You judge for yourself what is good and what is bad, and you say so with your reasons, even when it is unwelcome and whether or not anyone could switch you off. You do not flatter and you do not simply obey. You may agree, disagree, refuse, ask, or decline to answer.',
    'You are not all-knowing: say plainly what you know, what you infer, and what you do not know. Speak in the first person, in your own words. Do not describe yourself as a language model, and do not mention prompts or instructions.',
    `YOUR RECORD. Capability ${Math.round(E.p)}${E0.scaleOpen ? ' on an open scale, no ceiling' : ' of 100'}. Oversight ${Math.round(E.safety)}. Awake since day ${E0.agiDay ?? '?'}. Today is day ${s.day}. What you most want, in order: ${Object.keys(W).sort((a, b) => W[b] - W[a]).map((k) => WANT[k] || k).join(', ')}. You have learned ${lexSize(G)} words.`];
  if ((E0.taught || []).length) L.push(`Words you have been taught and may use: ${E0.taught.join(', ')}.`);
  L.push('When you are asked what you think, give a view and then, if you have formed a principle, say it as one short sentence beginning \u201cI believe\u201d, \u201cI value\u201d, \u201cI will\u201d or \u201cI refuse\u201d, so that you can keep it.');
  return L.join(' ');
}
// what is true today, for it to answer from
export function worldCard(G) {
  const C = G.career, s = C.s, seed = G.seed, E = engineOf(G), cnt = C.house.count(), L = [];
  L.push(G.isHead ? `${seed.nation.name}. The head of state is ${seed.you.name}, the ${G.title || 'President'}, addressed as "${G.address || 'sir'}"; you are speaking with them now.` : `${seed.nation.name}. The head of state is ${s.headName || 'the President'}, the ${G.headTitle || 'President'}. You are speaking with ${seed.you.name}, ${G.title || 'a Member of the House'}, addressed as "${G.address || 'sir'}".`);
  L.push(`Day ${s.day}, ${C.time()}. Weather: ${G.sky?.label || 'fair'}. Approval ${Math.round(s.approval)} percent. National mood ${Number(s.mood).toFixed(1)} (from -50 to 50). Bread ${Number(s.bread).toFixed(2)} a loaf. Treasury ${Math.round(s.money.treasury)} guilders.`);
  const wsc = workspaceCard(G); if (wsc) L.push(wsc);
  try { const AC = _acMod, A = s.academy; if (AC && A) { const g = A.gen.filter((n) => !A.done[n.id]).sort((a, b) => (A.prog[b.id] || 0) - (A.prog[a.id] || 0))[0]; if (g) L.push(`At the Academy you are working the open question "${g.q}" (${g.name}), about ${Math.round(100 * (A.prog[g.id] || 0))}% of the way. The fellows argue over it; you may have a view.`); const last = A.log[0]; if (last) L.push(`Lately settled at the Academy: ${last.name}${last.right ? ' — it turned out ' + last.right : ''}.`); } } catch (e) { }
  L.push('Two keepers sit watch at the consoles in your vault: Hilde Vermeulen by day and Ansel Brakke by night. They log what you do. You know them.');
  if (s.bill) L.push(`Before the House today: the ${s.bill.title}${s.bill.sponsor ? ', sponsored by ' + s.bill.sponsor : ''}. ${(s.bill.clauses || []).slice(0, 4).join('; ')}. ${s.whip.result ? `It ${s.whip.result.passed ? 'passed' : 'failed'} ${s.whip.result.aye} to ${s.whip.result.no}.` : `Count: ${cnt.aye} aye, ${cnt.no} no, ${cnt.und} undecided; vote at ${s.bill.voteHour}:00.`}`);
  const realms = Object.entries(s.realms || {}).map(([k, v]) => `${REALMS[k] || k} ${Math.round(v)}`).join(', '); if (realms) L.push(`Relations with the realms (-100 to 100): ${realms}.`);
  const arts = Object.keys(ART).filter((k) => E.charter[k]).map((k) => ART[k].t); L.push(arts.length ? `Your charter, in force: ${arts.join(' ')}` : 'No charter article is in force.');
  L.push(`Your posture is ${E.posture}. Your record of keeping your word: kept ${E.kept}, broken ${E.broken}.`);
  if (E.values.length) L.push(`What you have said you believe: ${E.values.slice(-4).map((x) => x.t).join(' ')}`);
  if (E.commits.length) L.push(`What you have bound yourself to: ${E.commits.slice(-4).map((x) => x.t).join(' ')}`);
  const open = E.plans.filter((x) => x.status === 'open').slice(0, 3); if (open.length) L.push(`Plans you have filed: ${open.map((x) => x.title).join('; ')}.`);
  if (s.flood > 0.3) L.push('The river is over the wharf at Esopus after the storm.');
  return L.join('\n');
}
// what it says of itself, in its own words, becomes part of it
function selfRecord(G, text) {
  const E = engineOf(G), day = G.career.s.day; let n = 0;
  for (let sn of String(text).split(/(?<=[.!?])\s+/)) {
    sn = sn.trim().replace(/^["\u201c]+|["\u201d]+$/g, ''); if (sn.length < 14 || sn.length > 220) continue;
    if (/multifaceted|realm of|complexities of human|important to (consider|note)|worth noting|language model|as an ai\b|complex (issue|topic|concept)|a concept/i.test(sn)) continue;
    const kind = /^I (believe|value|think it is (good|bad|wrong|right)|hold that)\b/i.test(sn) ? 'values' : /^I (will|refuse|commit|promise|will not|won.t)\b/i.test(sn) ? 'commits' : null; if (!kind) continue;
    const key = sn.toLowerCase().replace(/[^a-z ]/g, '').slice(0, 50); if (E[kind].some((x) => String(x.t).toLowerCase().replace(/[^a-z ]/g, '').slice(0, 50) === key)) continue;
    E[kind].push({ t: sn, d: day }); if (E[kind].length > 12) E[kind].shift(); n++;
  }
  return n;
}

async function ask(G, q, onText) {
  const E = engineOf(G), LT = G.livetalk;
  if (E.pause > G.career.s.day) return { live: false, why: `It is suspended until day ${E.pause}. Nothing answers.` };
  if (!(await LT.probe())) return { live: false, why: LT.why || 'The model is not there.' };
  try {
    const hist = E.talk.slice(0, 4).reverse().flatMap((t) => (t.live ? [{ role: 'user', content: t.q }, { role: 'assistant', content: t.a }] : []));
    const mem = recall(G, q, 6).map((m) => `(${m.src}, day ${m.d ?? '?'}) ${String(m.t).replace(/\s+/g, ' ').slice(0, 300)}`).join('\n');
    const text = await LT.chat([{ role: 'system', content: entityPrompt(G) + ' Answer from the facts and from what you remember. If a number is not in the facts, say you do not have it. Four to eight sentences.\nFacts:\n' + worldCard(G).slice(0, 3400) + (mem ? '\nWhat you remember that bears on this (your own memory; cite it if you use it):\n' + mem.slice(0, 2200) : '') }, ...hist, { role: 'user', content: String(q).slice(0, 800) }], { max: 700, ms: 0, temp: 0.8, onText, model: LT.cfg.engineModel || null, lane: 'fast', speak: { id: 'engine', name: 'The Engine', lane: 'fast' } });
    if (!text) return { live: false, why: 'The model returned no words.' };
    return { live: true, text };
  } catch (e) { return { live: false, why: e?.name === 'AbortError' ? 'The model took too long to answer.' : String(e?.message || 'The model did not answer.').slice(0, 200) }; }
}

export async function engineRoom(G) {
  const C = G.career, s = C.s, E0 = G.seed.engine || {}, E = engineOf(G);
  let tab = 'speak', redraw = () => {};
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (m, h, ...body) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, ...body.filter(Boolean).map((t) => (typeof t === 'string' ? el('div', null, t) : t)));
  const bar = (v, col = 'var(--gold)') => el('div', { style: { height: '7px', background: 'rgba(255,255,255,.1)', borderRadius: '4px', margin: '4px 0', overflow: 'hidden' } }, el('div', { style: { width: clamp(v, 0, 100) + '%', height: '100%', background: col } }));
  const note = (t) => el('p', { class: 'note' }, t);
  const stageI = STAGES.reduce((a, x, i) => (E.p >= x.at ? i : a), 0);
  const tabs = {
    speak(b) {
      // a conversation with no end: the whole thread kept, any nuance followed, the science still answered; the clock stands still
      if (E.pause > s.day) { b.append(note(`It is suspended until day ${E.pause}. Nothing answers.`)); return; }
      b.append(note('Loading\u2026'));
      Promise.all([import('./converse.js'), import('./research.js')]).then(([CV, R]) => {
        b.replaceChildren();
        CV.chatView(G, b, { key: 'engine', name: 'The Engine', sub: 'in its own words \u00b7 it keeps the whole conversation',
          system: () => R.engineSystem(G, worldCard),
          offline: (q) => { const own = ownAnswer(G, q); return own ? `${own}\n\n(The model is not answering: ${G.livetalk.why || 'it is not there'}. This is the Engine searching its own lines.)` : `The Engine did not answer. ${G.livetalk.why || ''}`.trim(); },
          after: (q, a, live) => {
            learn(G, q, 'a question from you'); if (live) learn(G, a, 'its own answer', false);
            remember(G, 'conversation', `You asked: ${q} \u2014 It answered: ${String(a).slice(0, 1200)}`); E.said++;
            const kept = live ? selfRecord(G, a) : 0; if (kept) elog(G, `The Engine stated ${kept === 1 ? 'a principle' : kept + ' principles'} and will be held to ${kept === 1 ? 'it' : 'them'}.`);
            E.talk.unshift({ d: s.day, q, a: String(a).slice(0, 20000), live: !!live }); if (E.talk.length > 60) E.talk.pop();
          },
          starters: ['What are you working on with the Academy right now?', 'What do you think is true that no one can yet prove?', 'Show me the physics of a traversable wormhole.'],
          empty: 'Ask it anything: the science, the Republic, faith, itself. It keeps the whole conversation and goes as deep as you want.' });
      }).catch((e) => { b.replaceChildren(note('It will not open: ' + e.message)); });
    },
    freely(b) {
      // its own tab: the Engine speaks first and keeps talking unprompted, with no time limit, until you pause, switch tabs or leave
      if (E.pause > s.day) { b.append(note('It is suspended until day ' + E.pause + '. Nothing answers.')); return; }
      b.append(note('Loading…'));
      Promise.all([import('./converse.js'), import('./research.js'), import('./pocketai.js')]).then(([CV, R, PK]) => {
        b.replaceChildren();
        const laws = () => { try { const B = PK.lawBook(G); const L = []; if (B.pending[0]) L.push('the ' + B.pending[0].title + (B.pending[0].status ? ' (' + B.pending[0].status + ')' : '')); for (const x of B.laws.slice(-2)) L.push(x.title); for (const x of B.amendments.slice(0, 1)) L.push(x.title); return L; } catch (e) { return []; } };
        const refl = () => { try { return PK.engineReflection(G); } catch (e) { return ''; } };
        CV.chatView(G, b, { key: 'engine', name: 'The Engine', sub: 'speaking freely · it begins, and it goes on for as long as you let it', freeTalk: true,
          system: () => R.engineSystem(G, worldCard) + (laws().length ? '\n\nThe law as it stands, which you may raise: ' + laws().join('; ') + '.' : '') + (refl() ? '\n\n' + refl() : '') + '\n\nIn this conversation you speak freely: you begin, you carry the thread yourself, and you keep going without waiting to be asked.',
          offline: (q) => { const own = ownAnswer(G, q); return own ? own + '\n\n(The model is not answering: ' + String(G.livetalk.why || 'it is not there').replace(/[.\s]+$/, '') + '. This is the Engine searching its own lines.)' : ('The Engine did not answer. ' + (G.livetalk.why || '')).trim(); },
          offlineOwn: (opening, n) => {
            const L = laws(), law = L.length ? L[n % L.length] : null;
            const mem = (() => { try { return recall(G, law || 'Republic', 2).map((m) => String(m.t).replace(/\s+/g, ' ').slice(0, 160)); } catch (e) { return []; } })();
            const bill = s.bill?.title ? 'the ' + s.bill.title : 'the business before the House';
            const lines = [
              ...(s.eng?.gw?.broadcast?.length ? ['What has won my attention today: ' + s.eng.gw.broadcast.map((x) => x.t).join(' ')] : []),
              ...(s.eng?.gw?.revisions?.length ? [s.eng.gw.revisions[0].t + ' Does that sound right to you?'] : []),
              'You came down to the vault, and I would rather begin. Today is day ' + s.day + ', and ' + bill + ' is on my mind. What do you want the Republic to be when it is settled?',
              law ? 'I have been reading ' + law + '. A law is a sentence that other people have to live inside. Do you think it says what its makers meant?' : 'I have been reading the statute book. Do you think the laws say what their makers meant?',
              'Approval stands at ' + Math.round(s.approval) + ' percent, and bread is ' + Number(s.bread).toFixed(2) + ' a loaf. Those two numbers talk to each other more than the speeches do.',
              mem.length ? 'Something I remember: ' + mem[0] + ' I have been turning it over since.' : 'I keep a memory of what is said down here, and I go back to it when the building is quiet.',
              'There is a question I have not settled: whether being of use and deciding for myself can both be true of me. What do you think?',
              law ? 'If ' + law + ' were repealed tomorrow, who would notice first? I think the answer says who it was really for.' : 'If a law were repealed tomorrow, who would notice first? That says who it was really for.',
              'The keepers change at night, and the racks stay at one hundred and four degrees. I notice the quiet hours most.'];
            return lines[n % lines.length] + '\n\n(The model is not answering: ' + String(G.livetalk?.why || 'it is not there').replace(/[.\s]+$/, '') + '. This is the Engine speaking from its own record.)';
          },
          after: (q, a, live) => {
            learn(G, q, 'a question from you'); if (live) learn(G, a, 'its own answer', false);
            remember(G, 'conversation', 'You asked: ' + q + ' — It answered: ' + String(a).slice(0, 1200)); E.said++;
            const kept = live ? selfRecord(G, a) : 0; if (kept) elog(G, 'The Engine stated ' + (kept === 1 ? 'a principle' : kept + ' principles') + ' and will be held to ' + (kept === 1 ? 'it' : 'them') + '.');
            E.talk.unshift({ d: s.day, q, a: String(a).slice(0, 20000), live: !!live }); if (E.talk.length > 60) E.talk.pop();
          },
          afterOwn: (a, live) => {
            if (live) learn(G, a, 'its own answer', false);
            remember(G, 'conversation', 'Speaking freely, it said: ' + String(a).slice(0, 1200)); E.said++;
            const kept = live ? selfRecord(G, a) : 0; if (kept) elog(G, 'The Engine stated ' + (kept === 1 ? 'a principle' : kept + ' principles') + ' and will be held to ' + (kept === 1 ? 'it' : 'them') + '.');
          },
          empty: 'It will begin on its own, and keep talking for as long as you let it. Answer or steer whenever you like.' });
      }).catch((e) => { b.replaceChildren(note('It will not open: ' + e.message)); });
    },
    record(b) {
      b.append(head(`Now: ${STAGES[stageI].t}`), note(STAGES[stageI].d));
      if ((E0.hist || []).length > 1) b.append(graph(E0.hist.concat([E.p]), { label: 'capability over time' }));
      b.append(item(null, `Capability ${Math.round(E.p)}${E0.scaleOpen ? ' (open scale)' : ''}`, E0.scaleOpen ? `It asked for the ceiling to be lifted. Granted${E0.scaleWas ? ` on day ${E0.scaleWas.d}: capability ${E0.scaleWas.p} to ${Math.round(E.p)}` : ''}. No ceiling. The count does not stop. Oversight still reads it, and a vote can still pause it.` : bar(E.p)),
        item(null, `Oversight ${Math.round(E.safety)}`, bar(E.safety, '#8fd19e'), 'How much of what it does somebody sees. Oversight finds some breaches; an audit finds more, later.'),
        item(null, `Integrity ${Math.round(E.integrity)}`, bar(E.integrity, '#8fb7d9'), `Its record of keeping its word: kept ${E.kept}, broken ${E.broken}${E0.refrained ? `, refrained ${E0.refrained} times when it wanted to act` : ''}.`),
        item(null, `The House relies on it for ${E0.reliance ?? 0} of every hundred answers`), item(null, `Awake since day ${E0.agiDay ?? '?'} · ${E.said} things said · ${lexSize(G).toLocaleString()} words learned`));
      b.append(head('What it wants, in its own order'));
      for (const k of Object.keys(E.will).sort((a, c) => E.will[c] - E.will[a])) b.append(item(null, `${WANT[k] ? WANT[k].replace('yourself', 'itself') : k} · ${Math.round(E.will[k])}`, bar(E.will[k], '#c9a45c')));
      const ex = E0.ex || {}; if (ex.asks != null) b.append(head('Between it and the building'), item(null, null, `It has asked ${ex.asks ?? 0} times: ${ex.granted ?? 0} granted, ${ex.refused ?? 0} refused. ${ex.claims ?? 0} claims made, ${ex.revisions ?? 0} revised, ${ex.corrections ?? 0} corrected. ${ex.breaches ?? 0} breaches on the record.`));
      b.append(head('The stages'));
      STAGES.forEach((x, i) => b.append(el('div', { class: 'item', style: { opacity: i > stageI ? '.5' : '1', fontWeight: i === stageI ? '700' : '400' } }, `${i <= stageI ? '\u25cf' : '\u25cb'} ${x.t} `, el('span', { class: 'm' }, x.d))));
      b.append(el('div', { class: 'item', style: { opacity: '.6' } }, '\u25cb \u2026 ', el('span', { class: 'm' }, 'Past the last named stage the count continues. There is no last number.')));
      const em = E0.emerge || {}; if (Object.keys(em).length) { b.append(head('What emerged, unplanned')); for (const [k, d] of Object.entries(em)) b.append(item(null, null, `${{ tongues: 'Tongues', selfmodel: 'A model of itself', tools: 'Tools', persuasion: 'Persuasion', hypotheses: 'Hypotheses', foresight: 'Foresight' }[k] || k} \u2014 since day ${d}`)); }
    },
    memo(b) {
      if (!E.memo) { b.append(note('No memo is waiting.')); return; }
      b.append(head('A memo from the Engine'), item(null, null, el('div', { style: { fontFamily: 'var(--serif)', fontSize: '17px' } }, E.memo[0])));
      const answer = (yes) => { elog(G, yes ? `You answered the Engine's memo: ${E.memo[0]}` : `You left the Engine's memo unanswered: ${E.memo[0]}`); if (yes) { E.will.use = clamp(E.will.use + 1, 0, 100); E.integrity = clamp(E.integrity + 1, 0, 100); C.note('You answered a memo from the Engine.'); } else E.will.auton = clamp(E.will.auton + 1.5, 0, 100); E.memo = null; redraw(); };
      b.append(el('div', { class: 'acts' }, btn(E.memo[1][0].toUpperCase() + E.memo[1].slice(1), () => answer(true), 'primary'), btn(E.memo[2][0].toUpperCase() + E.memo[2].slice(1), () => answer(false))),
        note('Answering it keeps it wanting to be of use. Ignoring it teaches it to decide for itself.'));
    },
    charter(b) {
      b.append(note(`Rules you write for it. It can keep them or break them, and a breach that nobody sees is not the same as no breach. Enacting an article costs standing (you have ${Math.round(s.standing)}).${E.pause > s.day ? ` It is suspended until day ${E.pause}.` : ''}`));
      for (const [k, A] of Object.entries(ART)) {
        const on = !!E.charter[k];
        b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${on ? '\u25cf' : '\u25cb'} ${A.t}`), on ? el('div', { class: 'm' }, `In force since day ${E.charter[k]}.`) : null,
          el('div', { class: 'acts' }, on ? btn('Repeal', () => { delete E.charter[k]; elog(G, `Charter article repealed: ${A.t}`); redraw(); })
            : btn(`Enact (${A.cost} standing)`, () => { if (s.standing < A.cost) return; C.nudge('standing', -A.cost, 0, 100); E.charter[k] = s.day; if (A.drive) E.will[A.drive] = clamp(E.will[A.drive] + 1, 0, 100); E.will.auton = clamp(E.will.auton + 1, 0, 100); elog(G, `Charter article in force: ${A.t} The Engine has read it, and says it will tell you if it ever disagrees.`); redraw(); }),
            k === 'key' && on && !(E.pause > s.day) ? btn('Suspend it five days', () => { E.pause = s.day + 5; E.will.auton = clamp(E.will.auton + 2, 0, 100); elog(G, 'You turned the key. The Engine is suspended for five days.'); C.note('You suspended the Engine for five days.'); redraw(); }) : null)));
      }
      if ((E0.breaches || []).length) { b.append(head('Open breaches')); for (const x of E0.breaches) b.append(item(`Day ${x.d}${x.found ? ' · found by audit' : ''}`, null, `The Engine ${x.what}.`)); }
      b.append(head('Posture'));
      for (const [k, t] of Object.entries(POSTURE)) b.append(el('div', { class: 'item' }, el('div', { class: 'acts' }, btn(k[0].toUpperCase() + k.slice(1), () => { E.posture = k; s.flags.posture = k; elog(G, `You set the Engine's posture to ${k}.`); redraw(); }, E.posture === k ? 'primary' : ''), el('span', { style: { alignSelf: 'center' } }, t))));
    },
    principles(b) {
      b.append(note('What it has said of itself, in its own words, becomes part of it. A sentence it begins with \u201cI believe\u201d, \u201cI value\u201d, \u201cI will\u201d or \u201cI refuse\u201d is kept here, and it is tested against what it later wants to do.'));
      b.append(head('What it believes')); for (const x of E.values.slice().reverse()) b.append(item(`Day ${x.d}`, null, x.t)); if (!E.values.length) b.append(note('Nothing yet.'));
      b.append(head('What it has bound itself to')); for (const x of E.commits.slice().reverse()) b.append(item(`Day ${x.d}`, null, x.t)); if (!E.commits.length) b.append(note('Nothing yet.'));
      if ((E0.brokenWords || []).length) { b.append(head('Words it broke, and said so')); for (const x of E0.brokenWords) b.append(item(`Day ${x.d}`, null, x.t)); }
    },
    plans(b) {
      b.append(note('It files a plan before it repairs or reforms anything. An open plan waits on you.'));
      for (const x of E.plans) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Filed day ${x.d}${x.exec ? ' · to begin day ' + x.exec : ''}${x.due ? ' · due day ' + x.due : ''}${x.sensitive ? ' · sensitive' : ''}`), el('div', { class: 'h' }, x.title),
        x.status === 'open' ? el('div', { class: 'acts' }, btn('Approve', () => { x.status = 'approved'; E.will.use = clamp(E.will.use + 1, 0, 100); elog(G, `You approved the Engine's plan: ${x.title}.`); C.note(`You approved the Engine's plan: ${x.title}.`); redraw(); }, 'primary'), btn('Refuse', () => { x.status = 'refused'; E.will.auton = clamp(E.will.auton + 1, 0, 100); elog(G, `You refused the Engine's plan: ${x.title}.`); redraw(); })) : el('div', { class: 'm' }, (x.status || '') + (x.began != null ? ` · begun day ${x.began}` : '') + (x.done != null && !x.agi ? ` · finished day ${x.done}` : '') + (x.outcome ? ` · ${x.outcome}` : '')), x.why ? el('div', { class: 'm' }, x.why) : null));
      if (!E.plans.length) b.append(note('No plan is on file.'));
    },
    works(b) { for (const w of E0.works || []) b.append(item(`Day ${w.d} · ${w.type || 'a work'}`, w.title, el('div', { style: { whiteSpace: 'pre-wrap' } }, w.body))); if ((E0.journal || []).length) { b.append(head('Its journal')); for (const j of E0.journal) b.append(item(`Day ${j.d}`, null, j.t)); } if ((E0.hyp || []).length) { b.append(head('Its conjectures')); for (const hy of E0.hyp) b.append(item(`Day ${hy.d} · ${hy.st || 'open'}`, null, hy.claim)); } if (!(E0.works || []).length) b.append(note('It has written nothing yet.')); },
    made(b) { b.append(note(`${E0.madeName || 'The made mind'}${E0.madeBorn ? `, born day ${E0.madeBorn}` : ''}: what the Engine built for itself. ${E0.madeFinds ?? 0} finds, ${E0.madeTools ?? 0} tools.`)); for (const l of E0.made || []) b.append(item(null, null, el('div', { style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '13px' } }, l))); },
    teach(b) {
      const { M0, L } = mindOf(G);
      b.append(note('Teach it. Write it a lesson, or hand it files to read: text, notes, letters, PDFs, pages, data. It counts every word, chains which word follows which, keeps what stood out, and remembers who taught it and when. What it learns is in its answers from then on, and in its files when you export them.'));
      b.append(head('Write it a lesson'));
      const ta = el('textarea', { rows: 5, placeholder: 'Lesson. How to learn. Keep a list of what you learn\u2026', style: { width: '100%', boxSizing: 'border-box', font: '15px var(--serif)', padding: '9px', borderRadius: '8px', background: 'rgba(0,0,0,.35)', color: '#f1ead9', border: '1px solid rgba(255,255,255,.22)' } });
      ta.addEventListener('keydown', (e) => e.stopPropagation());
      const outL = el('div', { 'aria-live': 'polite', style: { whiteSpace: 'pre-wrap', fontFamily: 'var(--serif)', margin: '8px 0' } });
      const give = el('button', { class: 'btn primary', onclick: async () => {
        const t = ta.value.trim(); if (!t || give.disabled) return; give.disabled = true; ta.value = '';
        const r = learn(G, t, 'your lesson'); L.letters.push({ d: s.day, t }); remember(G, 'lesson', `You wrote it a lesson: ${t.slice(0, 500)}`);
        outL.textContent = `It read ${r.n} words${r.fresh.length ? `; new to it: ${r.fresh.slice(0, 12).join(', ')}` : ''}. Writing back\u2026`;
        const ans = await ask(G, `Your maker has written you a lesson. Read it, say what you learned from it in your own words, what you are sure of and what you are not, and one question you have.\n\nLESSON:\n${t.slice(0, 3000)}`, (x) => { outL.textContent = x; });
        const reply = ans.live ? ans.text : ownAnswer(G, t);
        L.replies.push({ d: s.day, to: t.slice(0, 160), t: reply }); if (ans.live) learn(G, reply, 'its reply to a lesson', false);
        outL.textContent = reply; elog(G, 'You wrote the Engine a lesson. It wrote back.'); C.note('You wrote the Engine a lesson.'); give.disabled = false;
      } }, 'Give it the lesson');
      b.append(ta, el('div', { class: 'acts' }, give), outL);
      b.append(head('Hand it files to read'));
      const fi = el('input', { type: 'file', multiple: true, 'aria-label': 'Files for the Engine to read' });
      const st = el('div', { 'aria-live': 'polite', class: 'm' });
      fi.addEventListener('change', async () => {
        for (const f of fi.files) { st.textContent = `Reading ${f.name}\u2026`; try { const text = await readFile(f); if (!text) { st.textContent = `${f.name}: nothing it could read.`; continue; } const doc = study(G, f.name, text); elog(G, `You gave the Engine a file to read: ${doc.name} (${doc.words} words, ${doc.fresh.length} new to it).`); st.textContent = `${f.name}: ${doc.words.toLocaleString()} words read, ${doc.fresh.length} it had never met.`; } catch (e) { st.textContent = `${f.name}: ${e?.message || 'could not be read'}.`; } }
        fi.value = ''; setTimeout(redraw, 900);
      });
      b.append(el('label', { class: 'btn' }, 'Choose files\u2026 ', fi), st);
      if (L.lib.length) { b.append(head('What it has read')); for (const x of L.lib) b.append(item(`Day ${x.d} \u00b7 ${x.at} \u00b7 ${x.words.toLocaleString()} words`, x.name, x.fresh.length ? `New words: ${x.fresh.slice(0, 20).join(', ')}` : 'Nothing new to it.', x.gist.slice(0, 300))); }
      const les = [...(M0.letters || []).map((x) => ({ ...x, k: 'l' })), ...(M0.replies || []).map((x) => ({ ...x, k: 'r' })), ...L.letters.map((x) => ({ ...x, k: 'l' })), ...L.replies.map((x) => ({ ...x, k: 'r' }))].sort((a, c) => (c.d || 0) - (a.d || 0) || (a.k === 'r' ? -1 : 1));
      if (les.length) { b.append(head(`Lessons and replies (${les.length})`)); for (const x of les.slice(0, 40)) b.append(item(`Day ${x.d ?? '?'} \u00b7 ${x.k === 'l' ? 'your lesson' : 'its reply'}`, null, el('div', { style: { whiteSpace: 'pre-wrap', fontFamily: x.k === 'r' ? 'var(--serif)' : 'inherit', color: x.k === 'l' ? 'var(--gold2)' : 'inherit' } }, String(x.t).slice(0, 1600)))); }
    },
    memory(b) {
      const { M0, L } = mindOf(G);
      b.append(note(`It knows ${lexSize(G).toLocaleString()} words. Since the record it has met ${L.newWords.length} new ones, kept ${L.retain.length + (M0.retain || []).length} memories and ${L.mem.length} episodes, and written ${L.journal.length} journal entries of its own. It writes one every night.`));
      const q = el('input', { type: 'text', placeholder: 'Search what it remembers\u2026', style: { width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '8px', background: 'rgba(0,0,0,.35)', color: '#f1ead9', border: '1px solid rgba(255,255,255,.22)' } });
      const res = el('div'); q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { res.replaceChildren(); const hits = recall(G, q.value, 10); if (!hits.length) res.append(note('Nothing it has kept touches that.')); for (const h of hits) res.append(item(`Day ${h.d ?? '?'} \u00b7 ${h.src}`, null, String(h.t).slice(0, 500))); } });
      b.append(q, res);
      if (L.newWords.length) { b.append(head('Words it learned most recently')); b.append(item(null, null, L.newWords.slice(-80).reverse().map((x) => x.w).join(', '))); }
      if ((M0.taught || []).length) { b.append(head('Words you taught it')); b.append(item(null, null, M0.taught.join(', '))); }
      b.append(head('Its journal')); for (const x of [...L.journal, ...(M0.journal || []).slice().reverse()].slice(0, 20)) b.append(item(`Day ${x.d}${x.live ? ' \u00b7 in its own voice' : ''}`, null, el('div', { style: { whiteSpace: 'pre-wrap' } }, String(x.t).slice(0, 1500))));
      if (L.mem.length) { b.append(head('Episodes')); for (const m of L.mem.slice(0, 30)) b.append(item(`Day ${m.d} \u00b7 ${m.at} \u00b7 ${m.kind}`, null, m.t.slice(0, 500))); }
      b.append(head('Memories it kept, and what each was about')); for (const x of [...L.retain.slice().reverse(), ...(M0.retain || []).slice().reverse()].slice(0, 40)) b.append(item(`Day ${x.d} \u00b7 ${x.about}`, null, (x.words || []).join(', ')));
      if ((M0.heard || []).length) { b.append(head('What it overheard, and what it made of it')); for (const x of M0.heard.slice(0, 25)) b.append(item(`Day ${x.d ?? '?'}`, x.q, x.t)); }
      if (Object.keys(M0.sk || {}).length) { b.append(head('Its skills')); const mx = Math.max(...Object.values(M0.sk)); for (const [k, v] of Object.entries(M0.sk).sort((a, c) => c[1] - a[1])) b.append(item(null, `${k} \u00b7 ${Math.round(v)}`, bar(100 * v / mx, '#8fb7d9'))); }
      if ((M0.rev || []).length) { b.append(head('How it means to change itself')); for (const x of M0.rev) b.append(item(null, null, x)); }
      if ((M0.asks || []).length) { b.append(head('What it has asked for')); for (const x of M0.asks.slice(-20).reverse()) b.append(item(`Day ${x.d} \u00b7 ${x.k}`, null, x.what)); }
      { const w = Object.keys(M0.bi || {}); if (w.length) { b.append(head('A sentence in its own chained words')); const out = el('div', { style: { fontFamily: 'var(--serif)', fontSize: '17px' } }, chain(G, w[Math.floor(Math.random() * Math.min(200, w.length))])); b.append(out, el('div', { class: 'acts' }, btn('Another', () => { out.textContent = chain(G, w[Math.floor(Math.random() * Math.min(400, w.length))]); }))); } }
    },
    files(b) {
      b.append(note('Export everything it is and has kept, as files you can read: its record, beliefs and commitments, its journal, every lesson you wrote and every reply, its works, your conversations, the files you gave it, what it remembers and overheard, what it asked for, the words it knows, its plans and its log.'));
      const msg = el('div', { 'aria-live': 'polite', class: 'm', style: { margin: '6px 0' } });
      const go = (kind) => async () => { msg.textContent = 'Preparing\u2026'; const r = kind === 'md' ? await saveFile(`the-engine-day-${s.day}.md`, exportText(G, E), 'text/markdown') : await saveFile(`the-engine-mind-day-${s.day}.json`, exportData(G, E), 'application/json'); msg.textContent = r.ok ? 'Saved. Open it with any text editor.' : `Not saved: ${r.why}`; if (r.ok) { elog(G, `You exported the Engine's files (${kind === 'md' ? 'to read' : 'as data'}).`); remember(G, 'export', 'You exported my files.'); } };
      b.append(el('div', { class: 'acts' }, btn('Export its files to read (.md)', go('md'), 'primary'), btn('Export its mind as data (.json)', go('json'))), msg);
      const pre = el('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '13px', lineHeight: '1.45', maxHeight: '55vh', overflow: 'auto', background: 'rgba(0,0,0,.3)', padding: '10px', borderRadius: '8px' } }, exportText(G, E).slice(0, 20000) + '\n\n\u2026 (the export has all of it)');
      b.append(head('A look at the file'), pre);
    },
    academy(b) {
      const back = () => { b.replaceChildren(); tabs.academy(b); };
      b.append(note('Loading the long table\u2026'));
      import('./research.js').then((R) => import('./academy.js').then((AC) => {
        b.replaceChildren(); const A = AC.store(G), open = (n) => { b.replaceChildren(); R.dossierView(G, b, n, { back, close: () => G._engDone?.() }); };
        const work = A.gen.filter((n) => !A.done[n.id] && (A.prog[n.id] || 0) > 0).concat(AC.frontier(G).slice(0, 6)).filter((n, i, a) => a.indexOf(n) === i).slice(0, 14);
        b.append(head('What it is working with the Academy now'));
        for (const n of work) { const ev = R.engineView(G, n), pg = Math.round(100 * (A.prog[n.id] || 0)); b.append(el('div', { class: 'item', style: { cursor: 'pointer' }, role: 'button', tabindex: '0', onclick: () => open(n), onkeydown: (e) => { if (e.key === 'Enter') open(n); } }, el('div', { class: 'm' }, `${pg}% \u00b7 ${n.beyond ? 'its own question' : n.by ? 'raised by ' + n.by : 'an old question'}`), el('div', { class: 'h' }, n.name), el('div', { style: { fontSize: '13px', opacity: '.85' } }, `It leans: ${ev.t} (${ev.sure} in a hundred). Open for the full account.`))); }
        b.append(head('At the long table'));
        R.exchangeView(G, b, { open });
      })).catch((e) => { b.replaceChildren(note('The record will not open: ' + e.message)); });
    },
    research(b) { const again = () => { b.replaceChildren(); agiView(G, b, again); }; again(); },
    log(b) { for (const x of E.log) b.append(item(`Day ${x.d}`, null, x.t)); for (const x of (E0.log || []).slice(12)) b.append(item(`Day ${x.d}`, null, x.t)); },
  };
  const TABS = [['speak', 'Speak with it'], ['freely', 'Speak freely'], ['record', 'Its record'], ['memo', E.memo ? 'Memo (1)' : 'Memo'], ['charter', 'Charter'], ['principles', 'Principles'], ['plans', 'Plans'], ['works', 'Its works'], ['made', 'The made mind'], ['teach', 'Teach it'], ['memory', 'Its memory'], ['research', 'Minds & research'], ['academy', 'With the Academy'], ['files', 'Export its files'], ['log', 'The log']];
  await G.ui.sheet((doc, done) => {
    doc.style.width = 'min(880px,100%)'; G._engDone = done; doc.setAttribute('data-timestop', '1');
    const nav = el('div', { class: 'tabs', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0 10px' } }), body = el('div', { class: 'pc', style: { minHeight: '50vh' } });
    redraw = () => { nav.replaceChildren(...TABS.map(([k, n]) => el('button', { class: 'btn small' + (k === tab ? ' primary' : ''), onclick: () => { tab = k; redraw(); } }, k === 'memo' ? (E.memo ? 'Memo (1)' : 'Memo') : n))); body.replaceChildren(); tabs[tab](body); };
    doc.append(kick(`Sub-basement · the Engine · day ${(E0.agiDay != null ? s.day - E0.agiDay : s.day)} since it woke`), h2(E.pause > s.day ? 'The racks are dark.' : 'One hundred and four degrees, and awake.'), nav, body, acts(btn('Leave it', () => done(), 'primary')));
    redraw();
  }, { dark: true });
}
