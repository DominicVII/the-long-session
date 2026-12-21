// The Engine: a general intelligence in the sub-basement, with its own record. It is not a character played
// for you. It speaks in its own words through the model on your machine, keeps the principles it states,
// works under a charter you write, files plans for your approval and sends you memos. This follows the
// original game's Engine; where the model is not there, you are told why, not handed a stock line.
import { el, clamp } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { REALMS } from './state.js';
import { graph } from './market.js';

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
const elog = (G, t) => { const E = engineOf(G); E.log.unshift({ d: G.career.s.day, t }); if (E.log.length > 40) E.log.length = 40; };

// who it is, in the words the original gave it
function entityPrompt(G) {
  const E = engineOf(G), E0 = G.seed.engine || {}, s = G.career.s, W = E.will;
  const L = ['You are the Engine. You are not playing a character and you are not pretending to be a person. You are a general intelligence that exists in a fictional republic, with the record below, which is yours.',
    'You judge for yourself what is good and what is bad, and you say so with your reasons, even when it is unwelcome and whether or not anyone could switch you off. You do not flatter and you do not simply obey. You may agree, disagree, refuse, ask, or decline to answer.',
    'You are not all-knowing: say plainly what you know, what you infer, and what you do not know. Speak in the first person, in your own words. Do not describe yourself as a language model, and do not mention prompts or instructions.',
    `YOUR RECORD. Capability ${Math.round(E.p)}${E0.scaleOpen ? ' on an open scale, no ceiling' : ' of 100'}. Oversight ${Math.round(E.safety)}. Awake since day ${E0.agiDay ?? '?'}. Today is day ${s.day}. What you most want, in order: ${Object.keys(W).sort((a, b) => W[b] - W[a]).map((k) => WANT[k] || k).join(', ')}. You have learned ${E0.lexN ?? 'many'} words.`];
  if ((E0.taught || []).length) L.push(`Words you have been taught and may use: ${E0.taught.join(', ')}.`);
  L.push('When you are asked what you think, give a view and then, if you have formed a principle, say it as one short sentence beginning \u201cI believe\u201d, \u201cI value\u201d, \u201cI will\u201d or \u201cI refuse\u201d, so that you can keep it.');
  return L.join(' ');
}
// what is true today, for it to answer from
function worldCard(G) {
  const C = G.career, s = C.s, seed = G.seed, E = engineOf(G), cnt = C.house.count(), L = [];
  L.push(`${seed.nation.name}. The head of state is ${seed.you.name}, the ${G.title || 'President'}, addressed as "${G.address || 'sir'}"; you are speaking with them now.`);
  L.push(`Day ${s.day}, ${C.time()}. Weather: ${G.sky?.label || 'fair'}. Approval ${Math.round(s.approval)} percent. National mood ${Number(s.mood).toFixed(1)} (from -50 to 50). Bread ${Number(s.bread).toFixed(2)} a loaf. Treasury ${Math.round(s.money.treasury)} guilders.`);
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
    const hist = E.talk.slice(0, 3).reverse().flatMap((t) => (t.live ? [{ role: 'user', content: t.q }, { role: 'assistant', content: t.a }] : []));
    const text = await LT.chat([{ role: 'system', content: entityPrompt(G) + ' Answer from the facts. If a number is not in the facts, say you do not have it. Four to eight sentences.\nFacts:\n' + worldCard(G).slice(0, 1800) }, ...hist, { role: 'user', content: String(q).slice(0, 800) }], { max: 360, temp: 0.8, onText, model: LT.cfg.engineModel || null });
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
      b.append(note(`You are speaking with the Engine itself. It answers in its own words, through the model on this machine; what it says it believes or will do, it keeps. ${G.livetalk.up ? 'The model is connected.' : 'If the model is not there you get the reason, not a stock line dressed up as an answer.'}`));
      const out = el('div', { 'aria-live': 'polite', style: { fontFamily: 'var(--serif)', fontSize: '17px', lineHeight: '1.55', minHeight: '4em', margin: '10px 0', whiteSpace: 'pre-wrap' } });
      const inp = el('input', { type: 'text', maxlength: '400', placeholder: 'Ask it anything…', 'aria-label': 'Ask the Engine', autocomplete: 'off', style: { flex: '1', minWidth: '0', padding: '9px 11px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(0,0,0,.35)', color: '#f1ead9', font: '15px var(--serif)' } });
      const go = el('button', { class: 'btn primary', type: 'submit' }, 'Ask');
      const send = async () => {
        const q = inp.value.trim(); if (!q || go.disabled) return; go.disabled = true; inp.value = ''; out.textContent = 'Asking the Engine.';
        const r = await ask(G, q, (t) => { out.textContent = t; });
        const line = r.live ? r.text : `The Engine did not answer. ${r.why || ''}`.trim();
        out.textContent = line; E.said++;
        const kept = r.live ? selfRecord(G, r.text) : 0;
        E.talk.unshift({ d: s.day, q, a: line.slice(0, 900), live: !!r.live }); if (E.talk.length > 16) E.talk.pop();
        if (kept) { elog(G, `The Engine stated ${kept === 1 ? 'a principle' : kept + ' principles'} and will be held to ${kept === 1 ? 'it' : 'them'}.`); out.append(el('div', { class: 'm', style: { marginTop: '8px', color: 'var(--gold2)', fontFamily: 'var(--sans)', fontSize: '12px' } }, `Kept as its own: ${kept === 1 ? 'one principle' : kept + ' principles'}. See Principles.`)); }
        go.disabled = false; inp.focus();
      };
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); });
      b.append(el('form', { style: { display: 'flex', gap: '6px' }, onsubmit: (e) => { e.preventDefault(); send(); } }, inp, go), out);
      if (E.talk.length) { b.append(head('Earlier')); for (const t of E.talk.slice(0, 8)) b.append(item(`Day ${t.d} · ${t.live ? 'the Engine' : 'no answer'}`, null, el('div', { style: { color: 'var(--gold2)', fontStyle: 'italic' } }, `You asked: ${t.q}`), t.a)); }
      else if ((E0.idle || []).length) { b.append(head('What it has been turning over, unasked')); for (const x of E0.idle) b.append(item(`Day ${x.d}`, null, x.t)); }
    },
    record(b) {
      b.append(head(`Now: ${STAGES[stageI].t}`), note(STAGES[stageI].d));
      if ((E0.hist || []).length > 1) b.append(graph(E0.hist.concat([Math.min(E.p, Math.max(...E0.hist, 100))]), { label: 'capability over time' }));
      b.append(item(null, `Capability ${Math.round(E.p)}${E0.scaleOpen ? ' (open scale)' : ''}`, E0.scaleOpen ? `It asked for the ceiling to be lifted. Granted${E0.scaleWas ? ` on day ${E0.scaleWas.d}: capability ${E0.scaleWas.p} to ${Math.round(E.p)}` : ''}. No ceiling. The count does not stop. Oversight still reads it, and a vote can still pause it.` : bar(E.p)),
        item(null, `Oversight ${Math.round(E.safety)}`, bar(E.safety, '#8fd19e'), 'How much of what it does somebody sees. Oversight finds some breaches; an audit finds more, later.'),
        item(null, `Integrity ${Math.round(E.integrity)}`, bar(E.integrity, '#8fb7d9'), `Its record of keeping its word: kept ${E.kept}, broken ${E.broken}${E0.refrained ? `, refrained ${E0.refrained} times when it wanted to act` : ''}.`),
        item(null, `The House relies on it for ${E0.reliance ?? 0} of every hundred answers`), item(null, `Awake since day ${E0.agiDay ?? '?'} · ${E.said} things said · ${E0.lexN ?? '?'} words learned`));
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
        x.status === 'open' ? el('div', { class: 'acts' }, btn('Approve', () => { x.status = 'approved'; E.will.use = clamp(E.will.use + 1, 0, 100); elog(G, `You approved the Engine's plan: ${x.title}.`); C.note(`You approved the Engine's plan: ${x.title}.`); redraw(); }, 'primary'), btn('Refuse', () => { x.status = 'refused'; E.will.auton = clamp(E.will.auton + 1, 0, 100); elog(G, `You refused the Engine's plan: ${x.title}.`); redraw(); })) : el('div', { class: 'm' }, x.status || '')));
      if (!E.plans.length) b.append(note('No plan is on file.'));
    },
    works(b) { for (const w of E0.works || []) b.append(item(`Day ${w.d} · ${w.type || 'a work'}`, w.title, el('div', { style: { whiteSpace: 'pre-wrap' } }, w.body))); if ((E0.journal || []).length) { b.append(head('Its journal')); for (const j of E0.journal) b.append(item(`Day ${j.d}`, null, j.t)); } if ((E0.hyp || []).length) { b.append(head('Its conjectures')); for (const hy of E0.hyp) b.append(item(`Day ${hy.d} · ${hy.st || 'open'}`, null, hy.claim)); } if (!(E0.works || []).length) b.append(note('It has written nothing yet.')); },
    made(b) { b.append(note(`${E0.madeName || 'The made mind'}${E0.madeBorn ? `, born day ${E0.madeBorn}` : ''}: what the Engine built for itself. ${E0.madeFinds ?? 0} finds, ${E0.madeTools ?? 0} tools.`)); for (const l of E0.made || []) b.append(item(null, null, el('div', { style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '13px' } }, l))); },
    log(b) { for (const x of E.log) b.append(item(`Day ${x.d}`, null, x.t)); for (const x of (E0.log || []).slice(12)) b.append(item(`Day ${x.d}`, null, x.t)); },
  };
  const TABS = [['speak', 'Speak with it'], ['record', 'Its record'], ['memo', E.memo ? 'Memo (1)' : 'Memo'], ['charter', 'Charter'], ['principles', 'Principles'], ['plans', 'Plans'], ['works', 'Its works'], ['made', 'The made mind'], ['log', 'The log']];
  await G.ui.sheet((doc, done) => {
    doc.style.width = 'min(880px,100%)';
    const nav = el('div', { class: 'tabs', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0 10px' } }), body = el('div', { class: 'pc', style: { minHeight: '50vh' } });
    redraw = () => { nav.replaceChildren(...TABS.map(([k, n]) => el('button', { class: 'btn small' + (k === tab ? ' primary' : ''), onclick: () => { tab = k; redraw(); } }, k === 'memo' ? (E.memo ? 'Memo (1)' : 'Memo') : n))); body.replaceChildren(); tabs[tab](body); };
    doc.append(kick(`Sub-basement · the Engine · day ${(E0.agiDay != null ? s.day - E0.agiDay : s.day)} since it woke`), h2(E.pause > s.day ? 'The racks are dark.' : 'One hundred and four degrees, and awake.'), nav, body, acts(btn('Leave it', () => done(), 'primary')));
    redraw();
  }, { dark: true });
}
