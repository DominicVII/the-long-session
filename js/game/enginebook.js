// Ask the Engine for a book. At any library shelf a reader can name a subject the shelves do not have; the Engine
// plans the book (title and chapters), then writes it chapter by chapter, in full, as a textbook a student could learn
// from (medicine, law, engineering, history, anything). The finished volume is kept in the reader's own library, read
// in the same reader as every other book, and can be downloaded as a text file. With no model answering, it says so
// plainly and writes nothing: the Engine does not pretend to have written a book it has not.
import { el } from '../util.js';
import { paginate } from './bookwriter.js';
import { read } from './books.js';

const KEEP = 40;   // books kept in the save, newest first
const lib = (G) => (G.career.s.engineBooks ||= []);

function overlay(title) {
  document.getElementById('ebook')?.remove();
  const box = el('div', { id: 'ebook', style: { position: 'fixed', inset: '0', background: 'rgba(12,10,8,.82)', zIndex: '60', display: 'flex', alignItems: 'center', justifyContent: 'center' } });
  const card = el('div', { style: { width: 'min(620px, 92vw)', maxHeight: '86vh', overflow: 'auto', background: 'linear-gradient(#f4ecd8,#e9dfc6)', color: '#2a2218', padding: '28px 32px', borderRadius: '6px', font: '16px/1.5 Georgia, serif', boxShadow: '0 20px 60px rgba(0,0,0,.6)' } });
  card.append(el('div', { style: { font: '600 12px var(--sans,system-ui)', letterSpacing: '.14em', textTransform: 'uppercase', color: '#7a5a1c' } }, 'The Engine \u00b7 the library'), el('h2', { style: { margin: '6px 0 12px', font: 'italic 26px Georgia, serif' } }, title));
  box.append(card); document.body.append(box);
  return { box, card };
}
const bst = { background: '#3a2c1c', color: '#f4ecd8', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', font: '15px var(--sans,system-ui)', marginRight: '8px' };

// the subject, typed (keyboard or the phone's own keyboard)
function askSubject(G) {
  return new Promise((done) => {
    const { box, card } = overlay('Ask the Engine for a book');
    const inp = el('input', { type: 'text', placeholder: 'e.g. Human anatomy for first-year medical students', style: { width: '100%', boxSizing: 'border-box', padding: '10px 12px', font: '17px Georgia, serif', border: '1px solid #8a7550', borderRadius: '4px', background: '#fffaf0', margin: '6px 0 10px' } });
    const lvl = el('select', { style: { padding: '8px', font: '15px var(--sans,system-ui)', marginBottom: '14px' } }, ...['an introduction', 'a full course textbook', 'an advanced reference'].map((t, i) => el('option', { value: String(i) }, t)));
    card.append(el('p', { style: { margin: '0 0 6px' } }, 'Name the subject the shelves do not have. The Engine will plan the book and write every chapter in full, to learn from.'), inp, el('div', null, 'Write it as ', lvl));
    const end = (v) => { G._noMenuOnUnlock = false; box.remove(); done(v); };
    card.append(el('div', { style: { marginTop: '8px' } }, el('button', { style: bst, onclick: () => end(inp.value.trim() ? { q: inp.value.trim(), lvl: +lvl.value } : null) }, 'Write it'), el('button', { style: { ...bst, background: '#8a7a64' }, onclick: () => end(null) }, 'Never mind')));
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(inp.value.trim() ? { q: inp.value.trim(), lvl: +lvl.value } : null); if (e.key === 'Escape') end(null); });
    G._noMenuOnUnlock = true; try { document.exitPointerLock?.(); } catch (e) { /* */ } setTimeout(() => inp.focus(), 50);
  });
}

const LEVEL = ['an introduction for a newcomer, clear and complete', 'a full one-semester course textbook for a university student, rigorous and complete', 'an advanced reference for a practitioner, exact and thorough'];
const strip = (t) => String(t || '').replace(/^```\w*\n?|```$/g, '').trim();

// the plan: a title and eight to twelve chapters, each with what it must teach
async function plan(LT, q, lvl) {
  const t = await LT.chat([{ role: 'system', content: 'You plan books. Reply with the plan only, no preamble.' }, { role: 'user', content: `Plan ${LEVEL[lvl]} on: ${q}.\nReply exactly in this form:\nTITLE: <the book's title>\n1. <chapter title> | <what this chapter teaches, one line>\n2. ...\nGive ${lvl === 0 ? 8 : 12} chapters, in teaching order, covering the whole subject.` }], { max: 900, temp: 0.4, ms: 120000, lane: 'fast', bg: true });
  const L = strip(t).split('\n').map((x) => x.trim()).filter(Boolean);
  const title = (L.find((x) => /^TITLE:/i.test(x)) || '').replace(/^TITLE:\s*/i, '').replace(/^["\u201c]|["\u201d]$/g, '') || q.replace(/^./, (c) => c.toUpperCase());
  const chs = L.filter((x) => /^\d+[.)]/.test(x)).map((x) => { const [a, b] = x.replace(/^\d+[.)]\s*/, '').split('|'); return { t: a.trim().replace(/\*+/g, ''), what: (b || '').trim() }; }).filter((c) => c.t);
  return { title, chs };
}

async function chapter(LT, q, lvl, title, chs, i, onText) {
  const c = chs[i], toc = chs.map((x, k) => `${k + 1}. ${x.t}`).join('\n');
  const t = await LT.chat([{ role: 'system', content: 'You write textbooks. Write in plain prose paragraphs with worked examples, definitions and, where they help, numbered steps. No markdown symbols (no #, *, or tables). Accurate and complete; never pad.' },
    { role: 'user', content: `Book: "${title}", ${LEVEL[lvl]} on ${q}.\nContents:\n${toc}\n\nWrite chapter ${i + 1}, "${c.t}"${c.what ? ` (${c.what})` : ''}, in full: ${lvl === 0 ? 'about 1,200' : 'about 2,000'} words. Teach it so the reader could pass an examination on it. End with a short "Review questions" list. Begin directly with the text, not the chapter title.` }],
  { max: lvl === 0 ? 2000 : 3200, temp: 0.5, ms: 240000, lane: 'fast', bg: true, onText });
  return strip(t).replace(/^#+\s*/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*]\s+/gm, '\u2022 ');
}

function asBook(rec) {
  const chapters = rec.ch.map((c) => [c.t, c.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)]);
  return { key: 'engine:' + rec.id, t: rec.title, g: 'written for you by the Engine', by: 'the Engine', year: rec.day, P: paginate(chapters, 1400) };
}

export function download(rec) {
  const txt = `${rec.title}\nWritten by the Engine, day ${rec.day}, on: ${rec.q}\n\n` + rec.ch.map((c, i) => `Chapter ${i + 1}. ${c.t}\n\n${c.text}`).join('\n\n\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = rec.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 80) + '.txt';
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

// write a new book: plan, then each chapter, shown as it is written; kept even if the reader stops partway
export async function commission(G) {
  const ask = await askSubject(G); if (!ask) return null;
  const LT = G.livetalk, { box, card } = overlay('The Engine is writing'), log = el('div', { style: { whiteSpace: 'pre-line', font: '14px/1.45 Georgia, serif', maxHeight: '46vh', overflow: 'auto', background: 'rgba(255,255,255,.35)', padding: '10px', borderRadius: '4px' } }), stat = el('p', { style: { margin: '6px 0' } }, 'Planning the book\u2026');
  let stop = false; const bar = el('div', { style: { marginTop: '12px' } }, el('button', { style: { ...bst, background: '#8a7a64' }, onclick: () => { stop = true; stat.textContent = 'Stopping after this chapter\u2026'; } }, 'Stop here and keep what is written'));
  card.append(stat, log, bar); G._noMenuOnUnlock = true;
  const finish = () => { G._noMenuOnUnlock = false; box.remove(); };
  if (!LT || !(await LT.probe?.())) { stat.textContent = `The Engine is not answering (${LT?.why || 'no model is connected'}), so it cannot write a book now. When the model is running, ask again.`; bar.replaceChildren(el('button', { style: bst, onclick: finish }, 'Close')); return null; }
  let P; try { P = await plan(LT, ask.q, ask.lvl); } catch (e) { P = null; }
  if (!P || !P.chs.length) { stat.textContent = 'The Engine could not plan that book. Try naming the subject another way.'; bar.replaceChildren(el('button', { style: bst, onclick: finish }, 'Close')); return null; }
  const s = G.career.s, rec = { id: (s.day || 0) + '-' + Date.now().toString(36), q: ask.q, lvl: ask.lvl, title: P.title, day: s.day, plan: P.chs, ch: [] };
  card.querySelector('h2').textContent = P.title;
  for (let i = 0; i < P.chs.length && !stop; i++) {
    stat.textContent = `Chapter ${i + 1} of ${P.chs.length}: ${P.chs[i].t}`; log.textContent = '';
    let text = ''; try { text = await chapter(LT, ask.q, ask.lvl, P.title, P.chs, i, (piece) => { log.textContent = String(piece).slice(-1800); log.scrollTop = 1e9; }); } catch (e) { text = ''; }
    if (!text) { stat.textContent = `Chapter ${i + 1} did not come; the book is kept up to chapter ${i}.`; break; }
    rec.ch.push({ t: P.chs[i].t, text });
  }
  if (!rec.ch.length) { stat.textContent = 'Nothing was written.'; bar.replaceChildren(el('button', { style: bst, onclick: finish }, 'Close')); return null; }
  const L = lib(G); L.unshift(rec); if (L.length > KEEP) L.length = KEEP;
  stat.textContent = `\u201c${rec.title}\u201d: ${rec.ch.length} chapter${rec.ch.length === 1 ? '' : 's'}, kept in your library.`;
  await new Promise((res) => bar.replaceChildren(el('button', { style: bst, onclick: () => { finish(); res(); read(G, asBook(rec)); } }, 'Read it'), el('button', { style: bst, onclick: () => download(rec) }, 'Download'), el('button', { style: { ...bst, background: '#8a7a64' }, onclick: () => { finish(); res(); } }, 'Close')));
  return rec;
}

// the reader's own shelf of books the Engine has written
export async function myShelf(G) {
  const L = lib(G); if (!L.length) { G.ui.toast?.('The Engine has written you no books yet.'); return; }
  const i = await G.ui.say({ name: 'Your shelf', role: 'written by the Engine', line: `${L.length} volume${L.length === 1 ? '' : 's'}, newest first.`, choices: [...L.slice(0, 12).map((r) => ({ t: `\u201c${r.title}\u201d`, sub: `${r.ch.length} chapters \u00b7 day ${r.day}` })), { t: 'Leave them' }] });
  G.ui.endTalk(); const r = L[i]; if (!r) return;
  const j = await G.ui.say({ name: r.title, role: 'the Engine', line: `On ${r.q}.`, choices: [{ t: 'Read it' }, { t: 'Download it' }, { t: 'Put it back' }] }); G.ui.endTalk();
  if (j === 0) await read(G, asBook(r)); else if (j === 1) download(r);
}
