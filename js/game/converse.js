// A conversation with no end: the Engine, or a fellow of the Academy. You type, they answer in their own words and
// keep the whole thread; you can follow them into any nuance or objection for as long as you like and they still
// answer the science. The world's clock stands still while it is open, so nothing is lost by talking.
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

// o: { key, name, sub, system: () => string, offline: (q) => string, after: (q, a, live) => void, seed: first question to send at once, back }
export function chatView(G, body, o) {
  const LT = G.livetalk, T = threadOf(G, o.key);
  const wrap = el('div', { 'data-timestop': '1', style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  const top = el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' } },
    o.back ? el('button', { class: 'btn small', onclick: () => { LT?.abort?.(); o.back(); } }, '\u2190 Back') : null,
    el('b', { style: { fontFamily: 'var(--serif)', fontSize: '18px' } }, o.name),
    el('span', { style: { opacity: '.7', fontSize: '12.5px' } }, o.sub || ''));
  const stat = el('div', { class: 'note', style: { margin: '0' } }, `${LT?.up ? `Live \u00b7 ${LT.model}.` : 'The model on this machine is not answering; you will get the record, marked as such.'} The clock stands still while you talk.`);
  const log = el('div', { 'aria-live': 'polite', style: { maxHeight: 'min(54vh, 560px)', overflowY: 'auto', padding: '6px 4px', display: 'flex', flexDirection: 'column', gap: '10px' } });
  const bubble = (m) => el('div', { style: { alignSelf: m.r === 'u' ? 'flex-end' : 'flex-start', maxWidth: '88%', padding: '8px 12px', borderRadius: '10px', background: m.r === 'u' ? 'rgba(201,164,92,.16)' : 'rgba(255,255,255,.06)', border: '1px solid ' + (m.r === 'u' ? 'rgba(201,164,92,.35)' : 'rgba(255,255,255,.12)'), whiteSpace: 'pre-wrap', fontFamily: m.r === 'u' ? 'inherit' : 'var(--serif)', fontSize: '15px', lineHeight: '1.55' } },
    el('div', { class: 'm', style: { fontSize: '11px', opacity: '.65', marginBottom: '2px' } }, `${m.r === 'u' ? 'You' : o.name}${m.d ? ' \u00b7 day ' + m.d : ''}${m.r === 'a' && m.live === false ? ' \u00b7 from the record, not live' : ''}`), m.t);
  const draw = () => { log.replaceChildren(...T.map(bubble)); if (!T.length) log.append(el('p', { class: 'note' }, o.empty || 'Ask anything. Nothing is off the table, and they will go as deep as you want.')); log.scrollTop = log.scrollHeight; };
  const inp = el('textarea', { rows: '2', maxlength: '4000', placeholder: 'Say anything\u2026 (Enter to send, Shift+Enter for a new line)', 'aria-label': 'Your words to ' + o.name, style: { flex: '1', minWidth: '0', resize: 'vertical', padding: '9px 11px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(0,0,0,.35)', color: '#f1ead9', font: '15px var(--serif)' } });
  const go = el('button', { class: 'btn primary', type: 'submit' }, 'Send');
  const stop = el('button', { class: 'btn small', type: 'button', style: { display: 'none' }, onclick: () => LT?.abort?.() }, 'Stop');
  let busy = false;
  const send = async (q) => {
    q = String(q || '').trim(); if (!q || busy) return; busy = true; go.disabled = true; stop.style.display = '';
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
    busy = false; go.disabled = false; stop.style.display = 'none'; draw(); inp.focus();
  };
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const q = inp.value; inp.value = ''; send(q); } });
  inp.addEventListener('keyup', (e) => e.stopPropagation());
  const form = el('form', { style: { display: 'flex', gap: '6px', alignItems: 'flex-end' }, onsubmit: (e) => { e.preventDefault(); const q = inp.value; inp.value = ''; send(q); } }, inp, el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, go, stop));
  const tools = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    ...(o.starters || []).map((t) => el('button', { class: 'btn small', type: 'button', onclick: () => send(t) }, t)),
    T.length ? el('button', { class: 'btn small', type: 'button', style: { marginLeft: 'auto', opacity: '.75' }, onclick: () => { if (confirm('Start this conversation over? What was said is forgotten.')) { T.length = 0; draw(); } } }, 'Start over') : null);
  wrap.append(top, stat, log, form, tools); body.append(wrap); draw();
  setTimeout(() => inp.focus(), 50);
  if (o.seed) send(o.seed);
  return { send };
}
