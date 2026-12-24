// Where you stand on today's bill: aye, no or undecided, and why, in your own words. Every party reads it the way it
// reads its own members' votes: with them, against them, or still to be won. They hear your reasons in their own
// terms (the economy, liberty, defence, welfare) and remember them; Vox and the people you talk to know them too.
import { el, bus, lastName } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { IDEO, fit } from './state.js';

const AX = {
  econ: { name: 'the economy', words: /econom|market|jobs?|wage|tax|trade|business|industr|price|money|budget|debt|guilder|cost/i },
  lib: { name: 'liberty and order', words: /libert|freedom|free\b|rights?|order|law|police|court|land|property|private|consent|conscien/i },
  def: { name: 'defence', words: /defen[cs]e|army|war|border|secur|soldier|navy|realm|enemy|strong/i },
  wel: { name: 'welfare and relief', words: /relief|welfare|bread|famil|poor|hunger|frost|winter|ration|widow|orphan|dead|pension|help|care|counties|county|convoy/i },
};
const WORD = { y: 'aye', n: 'no', u: 'undecided' };

// what a party itself does on this bill: the way most of its members lean
export function partyLine(G, pk) {
  const H = G.career.house; let y = 0, n = 0, u = 0;
  H.seats.forEach((st, i) => { if (st.party !== pk) return; const v = H.vote(i); if (v === 'y') y++; else if (v === 'n') n++; else u++; });
  const tot = y + n + u, v = y > n && y >= u ? 'y' : n > y && n >= u ? 'n' : 'u';
  return { v, y, n, u, tot };
}

// which of the four questions your words are about
export function themes(why) { return Object.keys(AX).filter((k) => AX[k].words.test(why || '')); }

// how one party reads your vote, as if it were one of its own members casting it
export function partyReading(G, pk, v, why) {
  const seed = G.seed, you = seed.you, own = pk === you.party, pl = partyLine(G, pk), b = G.career.s.bill, ide = IDEO[pk] || IDEO.IND;
  const nm = seed.parties?.[pk]?.name || pk, th = themes(why), cares = th.filter((k) => Math.abs(ide[k] || 0) >= 25);
  const f = fit(pk, b?.pos);   // how the bill sits with what the party believes
  const same = v !== 'u' && v === pl.v, against = v !== 'u' && pl.v !== 'u' && v !== pl.v;
  let tone = same ? 1 : against ? -1 : 0;
  if (cares.length) tone += against ? 0.45 : 0.25;        // they hear you on something they care about
  if (!why || why.trim().length < 6) tone -= against ? 0.25 : 0.1;   // no reasons given: they fill in their own
  const heard = cares.length ? `They hear you on ${cares.map((k) => AX[k].name).join(' and ')}, which their own members argue about.` : th.length ? `You spoke of ${th.map((k) => AX[k].name).join(' and ')}; it is not what moves them, but they note it.` : why?.trim() ? 'They read your reasons, but find nothing in them that speaks to what they care about.' : 'You gave no reasons, so they will supply their own.';
  const theirs = `${nm} is ${pl.v === 'u' ? 'split' : 'voting ' + WORD[pl.v]} (${pl.y} aye, ${pl.n} no, ${pl.u} undecided)${f > 0.25 ? '; the bill is close to what they believe' : f < -0.25 ? '; the bill cuts against what they believe' : ''}.`;
  let read;
  if (own) read = same ? 'Your own caucus counts you as one of theirs. The whip ticks your name.' : against ? (cares.length ? 'Your own caucus sees you break ranks, but on grounds they understand. The whip will want a word, not a war.' : 'Your own caucus sees you break ranks. The whip writes your name down, and not kindly.') : 'Your own caucus sees a member still weighing it. They will send someone before the roll.';
  else read = same ? `They read it as they would one of their own: you are voting with ${nm} today.` : against ? (cares.length ? `They read it as one of their own members voting the other way for a reason they respect: an opponent, not an enemy.` : `They read it as a vote against them, plainly.`) : `They read it as they would one of their own undecided: someone to be won. Expect a visit.`;
  return { pk, nm, own, v, pl, f, tone, cares, th, heard, theirs, read };
}

// make it so: record it, let every party read it, let the members remember it, put it on Vox
export function declare(G, v, why) {
  const C = G.career, s = C.s, H = C.house, seed = G.seed, b = s.bill; if (!b) return null;
  why = String(why || '').trim().slice(0, 400);
  const d = s.stand = { v, why, day: s.day, at: C.time(), bill: b.title, parties: {} };
  // your vote, where you hold a seat that votes
  if (v !== 'u' && s.office === 'house' && !s.whip.result) { s.myVote = v; s.myVoteDay = s.day; s.myVoteFor = s.bill.id; C.done('vote'); C.done('pos'); }
  if (v !== 'u' && s.office === 'senate' && !s.whip.result?.sDone) { s.mySVote = v; s.mySVoteDay = s.day; s.mySVoteFor = s.bill.id; C.done('svote'); }
  for (const pk of Object.keys(seed.parties || {})) {
    const r = partyReading(G, pk, v, why); d.parties[pk] = { tone: +r.tone.toFixed(2), read: r.read, heard: r.heard };
    // the members feel it as they would a colleague's vote
    H.seats.forEach((st, i) => {
      if (st.party !== pk) return; const mv = H.vote(i);
      if (v !== 'u' && mv === 'u' && r.cares.length) H.push(i, (v === 'y' ? 1 : -1) * 0.018 * (r.tone > 0 ? 1.4 : 1));   // your reasons reach the undecided who share your concern
      if (st.id != null && Math.random() < 0.35) C.bumpRel(st.id, Math.round((mv === v ? 1.5 : mv === 'u' ? 0.4 : -1) + (r.cares.length ? 0.8 : 0)));
    });
    if (r.own && v !== 'u' && r.pl.v !== 'u' && v !== r.pl.v) C.nudge('standing', r.cares.length ? -1 : -3, 0, 100);
    if (r.own && v !== 'u' && v === r.pl.v) C.nudge('standing', 0.5, 0, 100);
  }
  // the people in the world remember what you said, and why
  const said = `${seed.you.name} said they are ${v === 'u' ? 'undecided on' : 'voting ' + WORD[v] + ' on'} the ${b.title}${why ? ': \u201c' + why.slice(0, 160) + '\u201d' : '.'}`;
  for (const n of (G.cast?.list || [])) if (n.p && G.minds) { try { G.minds.remember(n.p, 'experience', said); } catch (e) { /* not everyone has a mind yet */ } }
  // and on Vox, in your words
  try { G.minds?.post(null, `${v === 'u' ? 'I have not made up my mind on' : v === 'y' ? 'I am voting aye on' : 'I am voting no on'} the ${b.title}.${why ? ' ' + why : ''}`.slice(0, 280), 'bill'); } catch (e) { /* Vox is closed */ }
  C.note(`Said where you stand on the ${b.title}: ${WORD[v]}.${why ? ' \u201c' + why.slice(0, 120) + '\u201d' : ''}`); C.log(said, 'vote');
  bus.emit('whip'); bus.emit('stand', d);
  return d;
}

// the prompt itself
export function standSheet(G, { auto = false } = {}) {
  const C = G.career, s = C.s, b = s.bill, seed = G.seed, ui = G.ui; if (!b) return Promise.resolve(null);
  const prev = s.stand?.day === s.day && s.stand.bill === b.title ? s.stand : null;
  const office = s.office, seatVotes = office === 'house' || office === 'senate', sov = office === 'sov';
  return ui.sheet((doc, done) => buildStand(G, doc, done, auto));
}
export function buildStand(G, doc, done, auto = false) {
  const C = G.career, s = C.s, b = s.bill, seed = G.seed, ui = G.ui; if (!b) return;
  const prev = s.stand?.day === s.day && s.stand.bill === b.title ? s.stand : null;
  const office = s.office, seatVotes = office === 'house' || office === 'senate', sov = office === 'sov';
  {
    let pick = prev?.v || null;
    const ta = el('textarea', { rows: 3, placeholder: 'Where are you coming from? In your own words: who it helps, who it costs, what you believe. (V or the \uD83C\uDF99 button to say it aloud)', style: { width: '100%', boxSizing: 'border-box', font: 'inherit', padding: '8px', borderRadius: '8px', background: 'rgba(0,0,0,.25)', color: 'inherit', border: '1px solid rgba(255,255,255,.18)' } });
    ta.value = prev?.why || '';
    const preview = el('div', { 'aria-live': 'polite' });
    const draw = () => {
      preview.replaceChildren();
      if (!pick) { preview.append(p('Choose aye, no or undecided to see how each party would read it.', { opacity: 0.7 })); return; }
      for (const pk of Object.keys(seed.parties || {})) {
        const r = partyReading(G, pk, pick, ta.value), col = seed.parties[pk].color || '#ccc', mood = r.tone > 0.6 ? 'with you' : r.tone > 0.15 ? 'warm' : r.tone > -0.35 ? 'watching' : r.tone > -0.8 ? 'cool' : 'against you';
        preview.append(el('div', { class: 'item', style: { borderLeft: `4px solid ${col}`, paddingLeft: '10px', margin: '6px 0' } },
          el('div', { class: 'm' }, `${r.nm}${r.own ? ' \u00b7 your party' : ''} \u00b7 ${mood}`), el('div', null, r.read), el('div', { class: 'm' }, r.theirs + ' ' + r.heard)));
      }
    };
    const choice = (v, t, sub) => { const bt = el('button', { class: 'btn' + (pick === v ? ' primary' : ''), 'data-v': v, onclick: () => { pick = v; for (const x of row.querySelectorAll('button')) x.classList.toggle('primary', x.dataset.v === v); draw(); } }, t); bt.title = sub; return bt; };
    const row = acts(choice('y', sov ? 'Aye: I would sign it' : 'Aye', 'For it'), choice('n', sov ? 'No: I would veto it' : 'No', 'Against it'), choice('u', 'Undecided', 'Still weighing it'));
    const mic = el('button', { class: 'btn', title: 'Say it aloud', onclick: () => listen() }, '\uD83C\uDF99 Speak');
    const listen = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { ui.toast('This browser cannot listen. Type it instead.', '', 3000); return; } const rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; mic.textContent = '\u25CF Listening\u2026'; rec.onresult = (e) => { ta.value = (ta.value ? ta.value + ' ' : '') + e.results[0][0].transcript; draw(); }; rec.onend = () => { mic.textContent = '\uD83C\uDF99 Speak'; }; try { rec.start(); } catch (e) { mic.textContent = '\uD83C\uDF99 Speak'; } };
    ta.addEventListener('input', () => { if (pick) draw(); });
    ta.addEventListener('keydown', (e) => e.stopPropagation());
    const res = s.whip.result, when = res ? 'The roll has been called; this is where you stand for the record.' : `The roll is called at ${b.voteHour}:00.`;
    doc.append(kick(auto ? 'Before the vote' : 'Where you stand'), h2(`The ${b.title}`),
      p(`${(b.clauses || []).slice(0, 3).join('; ')}. ${when} ${seatVotes ? 'Aye or no is also your vote from your seat; undecided keeps it open.' : sov ? 'You do not vote in the chambers; this is how you mean to treat it when it reaches your desk.' : 'You do not hold a seat that votes on it; this is your public position.'}`),
      row, el('div', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', margin: '8px 0' } }, ta, mic),
      el('h3', { style: { margin: '10px 0 2px' } }, 'How each party reads it, as if it were their own vote'), preview,
      acts(btn('Declare it', () => { if (!pick) { ui.toast('Choose aye, no or undecided first.', '', 2500); return; } const d = declare(G, pick, ta.value); done(d); }, 'primary'), btn(auto ? 'Not now' : 'Close', () => done(null))));
    draw();
    if (auto) setTimeout(() => row.querySelector('button')?.focus(), 50);
  }
}

// one line for the people you talk to (live talk) about where you stand
export function standLine(G) {
  const s = G.career.s, d = s.stand; if (!d || d.day !== s.day) return '';
  return `${G.seed.you.name} has said publicly they are ${d.v === 'u' ? 'undecided on' : 'voting ' + WORD[d.v] + ' on'} the ${d.bill}${d.why ? ', and why: \u201c' + d.why.slice(0, 220) + '\u201d' : ', without giving reasons'}. You know this; react to it as someone of your party would, and say whether you understand where they are coming from.`;
}

// whether the day's bill is up and not yet answered. Nothing opens the sheet unasked: where you stand is said when you
// choose, from the Floor (H, Before the House: Where you stand)
export function standDue(G) {
  const s = G.career.s; if (!s.bill || s.whip.result) return false;
  const m = (G.clock?.minute ?? 0) % 1440; if (m < 9 * 60 || m > s.bill.voteHour * 60 - 20) return false;
  return s.standAsked !== s.day && !(s.stand?.day === s.day && s.stand.bill === s.bill.title);
}
