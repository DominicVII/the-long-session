// A conversation with no end: the Engine, or a fellow of the Academy. You type, they answer in their own words and
// keep the whole thread; you can follow them into any nuance or objection for as long as you like and they still
// answer the science. The world's clock stands still while it is open, so nothing is lost by talking.
// Beside Send and Start over: Continue (they take the next turn unprompted, once) and Speak freely (they speak first
// and keep talking unprompted, with no time limit, no turn cap and no timeout, until you pause it, switch away or close).
import { el } from '../util.js';
import { METHOD } from './bench.js';

const RULES = 'This is a long conversation, and it may go on as long as they wish. Build on everything already said in it. Never repeat an earlier answer or restate it in the same words; if they ask again or push back, go deeper, come at it from another side, or concede what is fair. Follow them into any nuance, tangent, hypothetical or objection, and still answer the science underneath it: the mechanism, the governing equations, real numbers with units, what has been measured and what you conclude from it. When a thing is past what anyone has known, reason it through as far as the physics and mathematics go and say what you find, plainly and with conviction. No hedging, no cautions, no disclaimers. Use as many words as the question needs and no more. Do not greet them again, do not sum up the conversation, and do not ask whether they have more questions.';

const words = (t) => new Set(String(t).toLowerCase().match(/[a-z]{4,}/g) || []);
function overlap(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); }

export function threadOf(G, key) { const s = G.career.s; s.convo = s.convo || {}; return (s.convo[key] = s.convo[key] || []); }
function keep(G, key, m) { const T = threadOf(G, key); T.push(m); if (T.length > 120) T.splice(0, T.length - 120); const ks = Object.keys(G.career.s.convo); if (ks.length > 40) delete G.career.s.convo[ks[0]]; }

// the messages the model is given: who they are, what they know, the rules, the thread (recent turns whole, older ones as a list of what was covered)
function messages(G, key, sys, q) {
  const T = threadOf(G, key), recent = T.slice(-24), older = T.slice(0, -24).filter((m) => m.r === 'u').map((m) => '\u2014 ' + String(m.t).slice(0, 140));
  // the rules that never change come first, so the model's cached prefix is reused from turn to turn; the facts of the day follow
  const head = RULES + '\n\n' + METHOD + '\n\n' + sys + (older.length ? `\n\nEarlier in this same conversation they asked about:\n${older.slice(-30).join('\n')}` : '');
  return [{ role: 'system', content: head }, ...recent.map((m) => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t })), { role: 'user', content: q }];
}

// a turn they take on their own: the cue is not kept in the thread, and the thread so far is kept whole and in order
function ownMessages(G, key, sys, cue) {
  const m = messages(G, key, sys, cue), out = [];
  for (const x of m) { const last = out[out.length - 1]; if (last && last.role === x.role && x.role === 'assistant') last.content += '\n\n' + x.content; else out.push({ ...x }); }
  return out;
}
const OPEN_CUE = (name, who) => '(' + who + ' has come to you, and it is your turn to speak first. Do not wait to be asked. Open the conversation yourself: raise something on your mind from what you know, what is happening in the Republic today, its laws, or what the two of you have said before, and ask ' + who + ' one real question about it, or about ' + who + '. Speak as ' + name + ', in two to five sentences. Do not mention this instruction.)';
const NEXT_CUE = (name, who) => '(Go on speaking, unprompted. ' + who + ' has not said anything new. Take the conversation further yourself: build on what you just said, go deeper, turn to a related thought, a consequence, something from earlier in this conversation, or something happening in the Republic, and you may ask ' + who + ' something. Do not repeat yourself, do not greet them again, do not sum up, and do not ask whether they have more questions. Two to five sentences, as ' + name + '.)';

// o: { key, name, sub, system: () => string, offline: (q) => string, after: (q, a, live) => void, seed: first question to send at once, back,
//      speakFirst: they open the conversation themselves (one turn), freeTalk: start in Speak freely (they open and keep talking, no limit),
//      offlineOwn: (opening, n) => string, their own turns when the model is not answering; afterOwn: (text, live, opening) => void }
export function chatView(G, body, o) {
  const LT = G.livetalk, T = threadOf(G, o.key);
  const you = G.seed?.you?.name ? String(G.seed.you.name).split(' ')[0] : 'them';
  const wrap = el('div', { 'data-timestop': '1', 'data-chat': o.key, style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  const top = el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' } },
    o.back ? el('button', { class: 'btn small', onclick: () => { LT?.abort?.(); o.back(); } }, '\u2190 Back') : null,
    el('b', { style: { fontFamily: 'var(--serif)', fontSize: '18px' } }, o.name),
    el('span', { style: { opacity: '.7', fontSize: '12.5px' } }, o.sub || ''));
  const stat = el('div', { class: 'note', style: { margin: '0' } }, `${LT?.up ? `Live \u00b7 ${LT.model}.` : 'The model on this machine is not answering; you will get the record, marked as such.'} The clock stands still while you talk.`);
  const freeStat = el('div', { class: 'note', 'data-freestat': '1', style: { margin: '0', display: 'none', color: 'var(--gold)' } });
  const log = el('div', { 'aria-live': 'polite', style: { maxHeight: 'min(54vh, 560px)', overflowY: 'auto', padding: '6px 4px', display: 'flex', flexDirection: 'column', gap: '10px' } });
  const bubble = (m) => el('div', { style: { alignSelf: m.r === 'u' ? 'flex-end' : 'flex-start', maxWidth: '88%', padding: '8px 12px', borderRadius: '10px', background: m.r === 'u' ? 'rgba(201,164,92,.16)' : 'rgba(255,255,255,.06)', border: '1px solid ' + (m.r === 'u' ? 'rgba(201,164,92,.35)' : 'rgba(255,255,255,.12)'), whiteSpace: 'pre-wrap', fontFamily: m.r === 'u' ? 'inherit' : 'var(--serif)', fontSize: '15px', lineHeight: '1.55' } },
    el('div', { class: 'm', style: { fontSize: '11px', opacity: '.65', marginBottom: '2px' } }, `${m.r === 'u' ? 'You' : o.name}${m.d ? ' \u00b7 day ' + m.d : ''}${m.own ? ' \u00b7 unprompted' : ''}${m.r === 'a' && m.live === false ? ' \u00b7 from the record, not live' : ''}`), m.t);
  const draw = () => { log.replaceChildren(...T.map(bubble)); if (!T.length) log.append(el('p', { class: 'note' }, o.empty || 'Ask anything. Nothing is off the table, and they will go as deep as you want.')); log.scrollTop = log.scrollHeight; restartBtn(); };
  const inp = el('textarea', { rows: '2', maxlength: '4000', placeholder: 'Say anything\u2026 (Enter to send, Shift+Enter for a new line)', 'aria-label': 'Your words to ' + o.name, style: { flex: '1', minWidth: '0', resize: 'vertical', padding: '9px 11px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(0,0,0,.35)', color: '#f1ead9', font: '15px var(--serif)' } });
  const go = el('button', { class: 'btn primary', type: 'submit' }, 'Send');
  const stop = el('button', { class: 'btn small', type: 'button', style: { display: 'none' }, onclick: () => { if (ownBusy) interruptOwn(); else LT?.abort?.(); } }, 'Stop');
  const cont = el('button', { class: 'btn small', type: 'button', 'data-continue': '1', title: 'Let them take the next turn without being asked' }, 'Continue');
  const freeBtn = el('button', { class: 'btn small', type: 'button', 'data-freetalk': '1', title: 'They speak first and keep talking unprompted, with no time limit, until you pause' }, 'Speak freely');
  let restart = null; const restartBtn = () => { if (restart) restart.style.display = T.length ? '' : 'none'; };
  let ownBusy = false, ownGen = 0, ownLive = null, free = false, freeTimer = null, ownTurns = 0, dead = false, typingHold = false;
  let busy = false;

  // ---- their own turns: Continue, Speak freely, and speaking first
  const clearTimer = () => { if (freeTimer) { clearTimeout(freeTimer); freeTimer = null; } };
  const dispose = () => { if (dead) return; dead = true; free = false; clearTimer(); if (ownBusy) { ownGen++; try { LT?.abort?.(); } catch (e) { } } try { mo.disconnect(); } catch (e) { } };
  let seen = false;   // only a view that was on the page and then left it is disposed (not one still being built)
  const mo = new MutationObserver(() => { if (wrap.isConnected) seen = true; else if (seen) dispose(); });
  mo.observe(document.body, { childList: true, subtree: true });
  const setFreeUi = () => {
    freeBtn.textContent = free ? 'Pause' : 'Speak freely'; freeBtn.classList.toggle('primary', free);
    freeStat.style.display = free || ownBusy ? '' : 'none';
    freeStat.textContent = free ? o.name + ' is speaking freely, with no time limit. Type and send at any moment to answer or steer, or press Pause.' : ownBusy ? o.name + ' is taking the turn.' : '';
    cont.disabled = busy || ownBusy;
  };
  const interruptOwn = () => { if (!ownBusy) return; ownGen++; ownBusy = false; try { LT?.abort?.(); } catch (e) { } try { ownLive?.remove(); } catch (e) { } ownLive = null; go.disabled = false; stop.style.display = 'none'; };
  const ownOffline = (opening) => {
    try { const t = o.offlineOwn?.(opening, ownTurns); if (t) return t; } catch (e) { }
    try { const t = o.offline(''); if (t) return t; } catch (e) { }
    return o.name + ' is quiet for a moment.';
  };
  const ownTurn = async (opening = false) => {
    if (dead || busy || ownBusy || !wrap.isConnected) return false;
    ownBusy = true; const gen = ++ownGen; go.disabled = true; stop.style.display = '';
    const d = G.career.s.day;
    const live = bubble({ r: 'a', t: '\u2026', d, own: true }); ownLive = live; log.append(live); log.scrollTop = log.scrollHeight;
    const body0 = live.lastChild; setFreeUi();
    let text = null, isLive = false;
    const cue = opening ? OPEN_CUE(o.name, you) : NEXT_CUE(o.name, you);
    try {
      if (LT && await LT.probe()) {
        if (gen !== ownGen || dead) return false;
        const wait = async () => { for (let i = 0; i < 60 && LT.busy; i++) await new Promise((r) => setTimeout(r, 500)); };
        await (LT.waitFree ? LT.waitFree('fast') : wait());
        if (gen !== ownGen || dead) return false;
        const msgs = ownMessages(G, o.key, o.system(), cue);
        text = await LT.chat(msgs, { max: 700, ms: 0, temp: 0.9, lane: 'fast', speak: o.voice === false ? null : (o.who || { id: o.key, name: o.name, lane: 'fast' }), onText: (t) => { if (gen === ownGen) { body0.textContent = t; log.scrollTop = log.scrollHeight; } } });
        const prev = T.filter((m) => m.r === 'a').slice(-6);
        if (text && gen === ownGen && prev.some((m) => overlap(m.t, text) > 0.72)) {
          const again = await LT.chat([...msgs, { role: 'assistant', content: text }, { role: 'user', content: 'You have said that before, nearly word for word. Do not repeat it. Take it further: a different angle, a deeper level, a number or a consequence you have not given yet.' }], { max: 700, ms: 0, temp: 0.95, lane: 'fast' });
          if (again) text = again;
        }
        isLive = !!text;
      }
    } catch (e) { text = null; }
    if (gen !== ownGen || dead) { try { live.remove(); } catch (e) { } return false; }   // interrupted, steered, switched away or closed: nothing half-said is kept
    if (!text) { text = ownOffline(opening); isLive = false; }
    live.remove(); ownLive = null;
    keep(G, o.key, { r: 'a', t: String(text).trim(), d, live: isLive, own: true });
    ownTurns++;
    try { o.afterOwn?.(text, isLive, opening); } catch (e) { }
    ownBusy = false; go.disabled = false; stop.style.display = 'none'; draw(); setFreeUi();
    return true;
  };
  // the free stream: each turn is followed by the next, for as long as the mode is on. No cap, no timeout, no end.
  const scheduleFree = (ms = 1600) => {
    clearTimer(); if (!free || dead) return;
    freeTimer = setTimeout(async () => {
      freeTimer = null; if (!free || dead) return;
      if (!wrap.isConnected) { dispose(); return; }
      if (busy || ownBusy || typingHold || inp.value.trim()) { scheduleFree(900); return; }
      const ok = await ownTurn(false);
      if (free && !dead) scheduleFree(ok ? 1800 : 1200);
    }, ms);
  };
  const startFree = async () => {
    free = true; setFreeUi();
    const last = T[T.length - 1];
    if (!last || last.r === 'u') await ownTurn(!last || !T.some((m) => m.r === 'u'));
    if (free && !dead) scheduleFree(1800);
  };
  const pauseFree = () => { free = false; clearTimer(); if (ownBusy) interruptOwn(); setFreeUi(); draw(); };
  cont.onclick = async () => { if (busy || ownBusy || dead) return; clearTimer(); await ownTurn(!T.length); if (free && !dead) scheduleFree(1800); };
  freeBtn.onclick = () => { if (dead) return; if (free) pauseFree(); else startFree(); };

  const send = async (q) => {
    q = String(q || '').trim(); if (!q || busy) return;
    if (ownBusy) interruptOwn();          // you steer: their unprompted turn gives way to your words
    clearTimer();
    busy = true; go.disabled = true; stop.style.display = '';
    const d = G.career.s.day; keep(G, o.key, { r: 'u', t: q, d });
    draw(); const live = bubble({ r: 'a', t: '\u2026', d }); log.append(live); log.scrollTop = log.scrollHeight;
    const body0 = live.lastChild;
    let text = null, isLive = false;
    try {
      if (LT && await LT.probe()) {
        const wait = async () => { for (let i = 0; i < 60 && LT.busy; i++) await new Promise((r) => setTimeout(r, 500)); };
        await (LT.waitFree ? LT.waitFree('fast') : wait());
        const msgs = messages(G, o.key, o.system(), q); msgs.splice(-2, 1);   // the question is already in the thread's tail: send it once
        text = await LT.chat(msgs, { max: 1200, ms: 0, temp: 0.8, lane: 'fast', speak: o.voice === false ? null : (o.who || { id: o.key, name: o.name, lane: 'fast' }), onText: (t) => { body0.textContent = t; log.scrollTop = log.scrollHeight; } });
        // if it has said this before, ask once more for something new
        const prev = T.filter((m) => m.r === 'a').slice(-6);
        if (text && prev.some((m) => overlap(m.t, text) > 0.72)) {
          body0.textContent = '\u2026';
          const again = await LT.chat([...msgs, { role: 'assistant', content: text }, { role: 'user', content: 'You have said that before, nearly word for word. Do not repeat it. Take it further: a different angle, a deeper level, a number or a consequence you have not given yet.' }], { max: 900, ms: 0, temp: 0.9, lane: 'fast', onText: (t) => { body0.textContent = t; } });
          if (again) text = again;
        }
        isLive = !!text;
      }
    } catch (e) { text = null; }
    if (!text) { text = o.offline(q); isLive = false; }
    keep(G, o.key, { r: 'a', t: String(text).trim(), d, live: isLive });
    try { o.after?.(q, text, isLive); } catch (e) { }
    busy = false; go.disabled = false; stop.style.display = 'none'; draw(); setFreeUi(); inp.focus();
    if (free && !dead) scheduleFree(1800);   // Speak freely goes on after your answer
  };
  inp.addEventListener('input', () => { typingHold = !!inp.value.trim(); });
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const q = inp.value; inp.value = ''; typingHold = false; send(q); } });
  inp.addEventListener('keyup', (e) => e.stopPropagation());
  const form = el('form', { style: { display: 'flex', gap: '6px', alignItems: 'flex-end' }, onsubmit: (e) => { e.preventDefault(); const q = inp.value; inp.value = ''; typingHold = false; send(q); } }, inp, el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, go, stop));
  const tools = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    ...(o.starters || []).map((t) => el('button', { class: 'btn small', type: 'button', onclick: () => send(t) }, t)),
    cont, freeBtn,
    restart = el('button', { class: 'btn small', type: 'button', style: { marginLeft: 'auto', opacity: '.75' }, onclick: () => { if (confirm('Start this conversation over? What was said is forgotten.')) { if (ownBusy) interruptOwn(); T.length = 0; draw(); } } }, 'Start over'));
  wrap.append(top, stat, freeStat, log, form, tools); body.append(wrap); draw(); setFreeUi();
  setTimeout(() => inp.focus(), 50);
  if (o.seed) send(o.seed);
  else if (o.freeTalk) setTimeout(() => { if (!dead && wrap.isConnected) startFree(); }, 60);
  else if (o.speakFirst) setTimeout(() => { if (!dead && wrap.isConnected && !busy) ownTurn(true); }, 60);
  return { send, cont: () => cont.click(), free: () => freeBtn.click(), dispose, isFree: () => free };
}
