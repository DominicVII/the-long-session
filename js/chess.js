// Chess at the café. The table in the window has a game half set up and a regular who will play anyone. The rules are
// the full rules but for two: no castling and no taking in passing, as the café plays it, and a pawn that reaches the
// end becomes a queen. The regular looks two moves ahead, and sometimes misses something, as people do.
import { rng, el } from '../util.js';

const V = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 };
const GLYPH = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658', P: '\u2659', k: '\u265a', q: '\u265b', r: '\u265c', b: '\u265d', n: '\u265e', p: '\u265f' };
const start = () => 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const white = (c) => c !== '.' && c === c.toUpperCase();
const side = (c) => (c === '.' ? 0 : white(c) ? 1 : -1);

function pseudo(b, turn) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const c = b[i]; if (side(c) !== turn) continue; const t = c.toLowerCase(), r = i >> 3, f = i & 7;
    const add = (j) => { if (side(b[j]) !== turn) out.push([i, j]); };
    const ray = (dr, df) => { let rr = r + dr, ff = f + df; while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) { const j = rr * 8 + ff; if (b[j] === '.') out.push([i, j]); else { if (side(b[j]) !== turn) out.push([i, j]); break; } rr += dr; ff += df; } };
    if (t === 'p') { const d = turn === 1 ? -1 : 1, j = i + d * 8; if (j >= 0 && j < 64 && b[j] === '.') { out.push([i, j]); const home = turn === 1 ? 6 : 1; if (r === home && b[j + d * 8] === '.') out.push([i, j + d * 8]); }
      for (const df of [-1, 1]) { const ff = f + df, rr = r + d; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { const k = rr * 8 + ff; if (side(b[k]) === -turn) out.push([i, k]); } } }
    else if (t === 'n') for (const [dr, df] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const rr = r + dr, ff = f + df; if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) add(rr * 8 + ff); }
    else if (t === 'k') for (let dr = -1; dr <= 1; dr++) for (let df = -1; df <= 1; df++) { if (!dr && !df) continue; const rr = r + dr, ff = f + df; if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) add(rr * 8 + ff); }
    else { const dirs = t === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]; for (const [dr, df] of dirs) ray(dr, df); }
  }
  return out;
}
function play(b, [i, j]) { const a = b.split(''); let c = a[i]; if (c === 'P' && j < 8) c = 'Q'; if (c === 'p' && j >= 56) c = 'q'; a[j] = c; a[i] = '.'; return a.join(''); }
function attacked(b, sq, by) { return pseudo(b, by).some((m) => m[1] === sq); }
function inCheck(b, turn) { const k = b.indexOf(turn === 1 ? 'K' : 'k'); return k < 0 || attacked(b, k, -turn); }
export function legal(b, turn) { return pseudo(b, turn).filter((m) => !inCheck(play(b, m), turn)); }
function evalB(b) { let s = 0; for (let i = 0; i < 64; i++) { const c = b[i]; if (c === '.') continue; const t = c.toLowerCase(), r = i >> 3, f = i & 7; let v = V[t]; if (t === 'p') v += (white(c) ? 6 - r : r - 1) * 8; if (t === 'n' || t === 'b') v += 12 - (Math.abs(3.5 - r) + Math.abs(3.5 - f)) * 4; s += white(c) ? v : -v; } return s; }
function search(b, turn, d, a, be) {
  const ms = legal(b, turn); if (!ms.length) return inCheck(b, turn) ? -99999 - d : 0;
  if (d === 0) return turn * evalB(b);
  ms.sort((x, y) => (V[b[y[1]].toLowerCase()] || 0) - (V[b[x[1]].toLowerCase()] || 0));
  for (const m of ms) { const v = -search(play(b, m), -turn, d - 1, -be, -a); if (v > a) a = v; if (a >= be) break; }
  return a;
}
function reply(b, r, slip) {
  const ms = legal(b, -1); if (!ms.length) return null;
  let best = null, bv = -Infinity; for (const m of ms) { const v = -search(play(b, m), 1, 2, -Infinity, Infinity) + (r() - 0.5) * slip; if (v > bv) { bv = v; best = m; } }
  return best;
}

export function chessScene(G, sp) {
  return new Promise(async (done) => {
    const C = G.career, s = C.s, ui = G.ui, r = rng('chess:' + s.day + ':' + Math.round(G.clock.minute));
    const regulars = (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.name && n.job && !n.former);
    const opp = regulars[Math.floor(r() * regulars.length)] || { name: 'Old Pieter', id: 'chess:pieter' };
    const slip = 40 + Math.floor(r() * 160);   // how often they miss something
    const i = await ui.say({ name: opp.name, role: 'At the chess table', line: `\u201cYou play? Sit. White moves first, and you are white. We play café rules: no castling, no taking in passing.\u201d`, choices: [{ t: 'Sit down and play' }, { t: 'Watch for a while' }, { t: 'Not today' }] });
    ui.endTalk();
    if (i !== 0) { if (i === 1) ui.toast(`${opp.name} beats a man from the wharf in twenty moves and sets the pieces up again.`); return done(); }
    G.activity = `Playing chess with ${opp.name}`;
    let b = start(), sel = -1, over = '', moves = 0, last = null;
    const box = el('div', { style: { position: 'fixed', inset: '0', background: 'rgba(10,8,6,.82)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', color: '#eadfc8', font: '14px var(--sans,system-ui)' } });
    const info = el('div', { style: { fontSize: '14px', minHeight: '20px' } }), grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(8, min(9vh, 64px))', gridAutoRows: 'min(9vh, 64px)', border: '6px solid #4a3020', boxShadow: '0 10px 40px rgba(0,0,0,.6)' } });
    const btns = el('div', { style: { display: 'flex', gap: '10px' } }, el('button', { class: 'btn small', onclick: () => finish('resign') }, 'Resign'), el('button', { class: 'btn small', onclick: () => finish('draw') }, 'Offer a draw'));
    box.append(el('div', { style: { font: '600 16px Georgia, serif' } }, `You against ${opp.name}`), grid, info, btns); document.body.append(box);
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); finish('resign'); } }; window.addEventListener('keydown', key, true);
    function draw() {
      grid.innerHTML = ''; const lm = sel >= 0 ? legal(b, 1).filter((m) => m[0] === sel).map((m) => m[1]) : [];
      for (let k = 0; k < 64; k++) { const dark = ((k >> 3) + (k & 7)) % 2, c = b[k], hl = last && (last[0] === k || last[1] === k);
        const cell = el('div', { style: { background: k === sel ? '#c8a84a' : hl ? (dark ? '#8a7a3a' : '#d8c87a') : dark ? '#7a5a3a' : '#e8d8b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'min(6.4vh, 46px)', cursor: 'pointer', color: white(c) ? '#fff' : '#111', textShadow: white(c) ? '0 0 2px #000, 0 1px 2px #000' : '0 0 1px #fff8', position: 'relative' }, onclick: () => click(k) }, c === '.' ? '' : GLYPH[c]);
        if (lm.includes(k)) cell.append(el('div', { style: { position: 'absolute', width: '26%', height: '26%', borderRadius: '50%', background: 'rgba(40,30,10,.45)' } }));
        grid.append(cell); }
    }
    function status() { const ms = legal(b, 1); if (!ms.length) return inCheck(b, 1) ? 'lost' : 'stale'; return ''; }
    function click(k) {
      if (over) return;
      if (sel >= 0) { const m = legal(b, 1).find((x) => x[0] === sel && x[1] === k); if (m) { b = play(b, m); last = m; sel = -1; moves++; draw(); info.textContent = `${opp.name} is thinking\u2026`; setTimeout(think, 350); return; } }
      sel = side(b[k]) === 1 ? k : -1; draw();
    }
    function think() {
      const m = reply(b, r, slip);
      if (!m) { over = inCheck(b, -1) ? 'won' : 'stale'; draw(); return finish(over); }
      b = play(b, m); last = m; draw();
      const st = status(); if (st) { over = st; return finish(st); }
      info.textContent = inCheck(b, 1) ? 'Check.' : `Your move. (${moves} played)`;
    }
    async function finish(how) {
      over = over || how; window.removeEventListener('keydown', key, true);
      const line = { won: `${opp.name} tips the king over and laughs. \u201cAgain, some day. You owe me a coffee for that.\u201d`, lost: `\u201cMate.\u201d ${opp.name} sets the pieces back up. \u201cYou came out well. The queen was too early.\u201d`, stale: `Stalemate. ${opp.name} shrugs: \u201cA draw is a draw.\u201d`, resign: `You tip your own king. ${opp.name} nods: \u201cWise. Another day.\u201d`, draw: (evalB(b) > 150 ? `${opp.name} looks at the board a long time. \u201cA draw. Fine.\u201d` : `\u201cNo. Play on.\u201d`) }[how];
      if (how === 'draw' && evalB(b) <= 150) { info.textContent = line; over = ''; window.addEventListener('keydown', key, true); return; }
      box.remove(); G.activity = null; G.clock.minute += Math.min(90, 10 + moves * 2);
      await ui.say({ name: opp.name, role: 'At the chess table', line, choices: [{ t: 'Get up' }] }); ui.endTalk();
      if (opp.id) C.bumpRel?.(opp.id, how === 'won' ? 2 : 3);
      (s.chess ||= { w: 0, l: 0, d: 0 })[how === 'won' ? 'w' : how === 'lost' || how === 'resign' ? 'l' : 'd']++;
      C.log(`Chess at the café with ${opp.name}: ${how === 'won' ? 'you won' : how === 'lost' ? 'you lost' : how === 'resign' ? 'you resigned' : 'a draw'} in ${moves} moves.`, 'town');
      done();
    }
    draw(); info.textContent = 'Your move. Click a piece, then where it goes.';
  });
}
