// The paper in your hand. Whatever is being argued in front of you — the bill on the floor, in committee, in the
// Senate, at the party's table or the cabinet's, or the case before the High Court — can be read in a panel at the
// side while the room carries on: nothing stops, nothing waits for you to finish. B opens and closes it anywhere.
import { el } from '../util.js';
import { billDoc } from '../game/billtext.js';

let panel = null, keyOn = false;

// what is at hand: the room you are watching or sitting in decides it
export function atHand(G) {
  const s = G.career.s, P = G.proceedings, room = P?.watching || G._meeting || P?.room || G.room?.key;
  if (room === 'court') { const c = P?.caseNow?.(); if (c) return { kind: 'case', room, c }; }
  if (room === 'senate' && s.senateBill && !s.senateBill.done) return { kind: 'bill', room, b: s.senateBill, where: 'Before the Senate' };
  if (s.bill) return { kind: 'bill', room, b: s.bill, where: room === 'committee' ? 'Before the committee' : room === 'caucus' ? 'Before the party' : room === 'cabinet' || room === 'exec' ? 'Before the cabinet' : 'Before the House' };
  const last = (s.statute || [])[0]; if (last) return { kind: 'bill', room, b: { title: last.title, ...(last.text || {}) }, where: 'The last act on the books' };
  return null;
}

function caseDoc(G, c) {
  const s = G.career.s, d = el('div', { style: { fontFamily: 'var(--serif, Georgia, serif)', lineHeight: '1.55', fontSize: '14.5px' } });
  d.append(el('div', { style: { textAlign: 'center', fontSize: '11px', letterSpacing: '.14em', opacity: '.75' } }, 'IN THE HIGH COURT OF THE REPUBLIC'),
    el('div', { style: { textAlign: 'center', fontSize: '20px', fontWeight: '700', margin: '6px 0 2px' } }, c.name),
    el('div', { style: { textAlign: 'center', fontStyle: 'italic', marginBottom: '12px' } }, `No. ${c.no} \u00b7 on the ${c.act}`));
  const sec = (h, t) => d.append(el('p', { style: { margin: '10px 0 2px', fontVariant: 'small-caps', letterSpacing: '.05em', fontWeight: '700' } }, h), el('p', { style: { margin: '0 0 6px' } }, t));
  sec('The question presented', `Whether ${c.q.replace(/^whether /, '')}.`);
  sec('For the petitioner', `${c.who ? c.who + ' argues' : 'The petitioner argues'} that ${c.pet}.`);
  sec('For the Republic', `The Republic answers that ${c.resp}.`);
  // the act itself, if it is on the books
  const act = (s.statute || []).find((x) => x.title === c.act) || (G.seed.lastActs || []).find((x) => x.title === c.act);
  if (act) { d.append(el('div', { style: { borderTop: '1px dashed currentColor', margin: '14px 0 8px' } })); d.append(billDoc(G, { title: act.title, ...(act.text || act), clauses: act.text?.clauses || act.clauses || [] }, { small: true })); }
  return d;
}

export function toggleReader(G, force) {
  if (panel && force !== true) { panel.remove(); panel = null; return; }
  const what = atHand(G); if (!what) { G.ui.toast('There is nothing before the room to read.'); return; }
  panel?.remove();
  if (!document.getElementById('readerCss')) { const st = document.createElement('style'); st.id = 'readerCss'; st.textContent = '#reader{position:fixed;right:14px;top:120px;bottom:90px;width:min(460px,44vw);z-index:35;display:flex;flex-direction:column;background:#f3ead8;color:#241c12;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden}#reader .hd{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#2a2118;color:#f0e6d2;font:600 12px var(--sans,system-ui);letter-spacing:.06em}#reader .hd b{flex:1;text-transform:uppercase}#reader .hd button{background:none;border:1px solid rgba(240,230,210,.35);color:inherit;border-radius:6px;padding:2px 9px;cursor:pointer;font:inherit}#reader .bd{overflow:auto;padding:14px 18px;flex:1}@media (max-width:760px){#reader{left:8px;right:8px;width:auto;top:70px;bottom:auto;height:52vh}}'; document.head.append(st); }
  const close = el('button', { onclick: () => toggleReader(G) }, 'Close \u00b7 B');
  const body = el('div', { class: 'bd' });
  panel = el('div', { id: 'reader' }, el('div', { class: 'hd' }, el('b', null, what.kind === 'case' ? 'The case before the Court' : what.where), close), body);
  body.append(what.kind === 'case' ? caseDoc(G, what.c) : billDoc(G, what.b, { small: true }));
  // keep the wheel and clicks to the paper, so the room's own look-around does not move with them
  for (const ev of ['wheel', 'mousedown', 'click', 'touchstart']) panel.addEventListener(ev, (e) => e.stopPropagation());
  document.body.append(panel);
}
export const readerOpen = () => !!panel;

// B, anywhere: the paper in or out, without stopping anything
export function startReader(G) {
  if (keyOn) return; keyOn = true;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    if (G.ui.layers?.has?.('sheet') && !panel) return;   // a sheet (the desk computer, a panel) has B for its own use
    toggleReader(G);
  });
}
// a button for the rooms' own panels
export function readerButton(G, label) {
  const b = el('button', { type: 'button', class: 'btn small', onclick: () => toggleReader(G) }, el('kbd', null, 'B'), ' ', label || 'Read it while they argue');
  return b;
}
