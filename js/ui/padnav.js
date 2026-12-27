// The controller in every prompt, menu and panel: the D-pad (or the left stick) moves between choices,
// A presses the one that is lit, B backs out, the right stick scrolls. It works on whatever is open on top:
// a sheet, the pause menu, the phone, a conversation, or the opening screen.
const LAYERS = ['#bookread', '#pongtv', '#sheet', '#menu', '#phone', '#pocket-note', '#dialog', '#watch', '#boot'];
const BACK_WORDS = /^(\d\s*)?(goodbye|not now|not yet|leave|leave it|stand up|never mind|close|back|end conversation|stop talking|farewell|bye)\b/i;

export function startPadNav(G) {
  const st = document.createElement('style');
  st.textContent = '.padfocus{outline:3px solid #e8cf96 !important;outline-offset:2px;box-shadow:0 0 0 6px rgba(232,207,150,.18)}';
  document.head.append(st);
  let prev = [], rep = 0, cur = null, lastDir = 0, aT = 0, aHeard = false;
  const vis = (e) => e && !e.classList.contains('hide') && (e.offsetParent !== null || e.getClientRects().length > 0);   // a fixed box (a sitting, the news) has no offsetParent
  const top = () => { for (const s of LAYERS) { const e = document.querySelector(s); if (vis(e) && (s !== '#boot' || document.querySelector('#boot-start button'))) return e; } return null; };
  const all = (L) => [...L.querySelectorAll('button, summary, select, input[type=checkbox], input[type=range], a[href]')].filter((e) => !e.disabled && e.offsetParent !== null);
  // the tabs along the top belong to the bumpers; the D-pad moves through what the open tab holds
  const tabsOf = (L) => { const t = L.querySelector('.tabs'); return t ? [...t.querySelectorAll('button')].filter((e) => !e.disabled && e.offsetParent !== null) : []; };
  const items = (L) => { const t = L.querySelector('.tabs'), list = all(L), inner = t ? list.filter((e) => !t.contains(e)) : list; return inner.length ? inner : list; };
  const bump = (L, d) => { const tabs = tabsOf(L); if (!tabs.length) return false; let i = tabs.findIndex((e) => e.classList.contains('on')); if (i < 0) i = tabs.findIndex((e) => e.classList.contains('primary')); if (i < 0) i = d > 0 ? -1 : 0; tabs[(i + d + tabs.length) % tabs.length].click(); if (cur) { cur.classList.remove('padfocus'); cur = null; } return true; };
  const light = (e) => { if (cur && cur !== e) cur.classList.remove('padfocus'); cur = e; if (!e) return; e.classList.add('padfocus'); try { e.focus({ preventScroll: true }); } catch (x) { /* */ } e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const move = (L, d) => { const list = items(L); if (!list.length) return; let i = list.indexOf(cur); if (i < 0) i = list.findIndex((e) => e.classList.contains('hl') || e.classList.contains('primary')); if (i < 0) i = d > 0 ? -1 : 0; light(list[(i + d + list.length) % list.length]); };
  const scroller = (L) => { let e = cur || L.querySelector('.doc, .body, .line') || L; while (e && e !== document.body) { if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; e = e.parentElement; } return L.querySelector('.doc, .body') || L; };
  const back = (L) => {
    if (L.id === 'bookread' || L.id === 'pongtv') { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); return; }
    if (L.id === 'sheet' || L.id === 'watch' || L.id === 'pocket-note') { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); return; }   // a sitting or the news: B leaves, as Esc does
    if (L.id === 'menu') { G.menu?.close(); return; }
    if (L.id === 'phone') { const ph = G.phone; if (ph?.app) ph.back(); else ph?.close(); return; }
    if (L.id === 'dialog') { const list = items(L).filter((e) => e.closest('.ch')); const b = list.reverse().find((e) => BACK_WORDS.test(e.textContent.trim())); if (b) b.click(); else G.ui?.cancelTalk?.(); }
  };
  const tick = () => {
    requestAnimationFrame(tick);
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of pads) if (p && p.connected) { g = p; break; }
    if (!g) { prev = []; return; }
    const now = g.buttons.map((b) => b.pressed || b.value > 0.5), hit = (i) => now[i] && !prev[i];
    const L = top();
    if (!L) { if (cur) { cur.classList.remove('padfocus'); cur = null; } prev = now; return; }
    if (cur && (!L.contains(cur) || cur.offsetParent === null)) { cur.classList.remove('padfocus'); cur = null; }
    const ay = g.axes[1] || 0, ax = g.axes[0] || 0;
    const dir = now[13] || ay > 0.6 ? 1 : now[12] || ay < -0.6 ? -1 : now[15] || ax > 0.6 ? 2 : now[14] || ax < -0.6 ? -2 : 0, t = performance.now();
    // a book: left and right (D-pad, stick or bumpers) turn the pages
    if (L.id === 'bookread') { const turn = (d) => window.dispatchEvent(new KeyboardEvent('keydown', { key: d > 0 ? 'ArrowRight' : 'ArrowLeft', bubbles: true }));
      if (Math.abs(dir) === 2 && (dir !== lastDir || t > rep)) { rep = t + (dir === lastDir ? 260 : 420); turn(dir); }
      if (hit(4)) turn(-1); if (hit(5)) turn(1); if (hit(1)) back(L); if (hit(0)) turn(1);
      const ry0 = g.axes[3] || 0, sc = L.querySelector('div[style*="overflow"]'); if (sc && Math.abs(ry0) > 0.25) sc.scrollTop += ry0 * 22; if (sc && Math.abs(dir) === 1) sc.scrollTop += dir * 30;
      lastDir = dir; prev = now; return; }
    if (dir && (dir !== lastDir || t > rep)) {
      rep = t + (dir === lastDir ? 140 : 380);
      if (cur && cur.type === 'range' && Math.abs(dir) === 2) { cur.value = String(+cur.value + Math.sign(dir) * (+cur.step || 1)); cur.dispatchEvent(new Event('input', { bubbles: true })); }
      else if (cur && cur.tagName === 'SELECT' && Math.abs(dir) === 2) { cur.selectedIndex = Math.max(0, Math.min(cur.options.length - 1, cur.selectedIndex + Math.sign(dir))); cur.dispatchEvent(new Event('change', { bubbles: true })); }
      else move(L, dir > 0 ? 1 : -1);
    }
    lastDir = dir;
    // A: a press chooses; in a conversation, holding it speaks aloud instead
    const pressA = () => { if (!cur) move(L, 1); else if (cur.tagName === 'SUMMARY') cur.parentElement.open = !cur.parentElement.open; else cur.click(); };
    if (L.id === 'dialog' && G.ui?._listen) {
      if (hit(0)) aT = performance.now(), aHeard = false;
      if (now[0] && aT && !aHeard && performance.now() - aT > 350) { aHeard = true; G.ui._listen(); }
      if (!now[0] && prev[0] && aT) { if (!aHeard) pressA(); else G.ui._rec?.stop(); aT = 0; }
    } else if (hit(0)) pressA();
    if (hit(1)) back(L);
    if (hit(4) || hit(5)) { if (!bump(L, hit(5) ? 1 : -1)) move(L, hit(5) ? 1 : -1); }
    const ry = g.axes[3] || 0; if (Math.abs(ry) > 0.25 && !(L.id === 'phone' && G._watchingMatch)) scroller(L).scrollTop += ry * 22;   // at a match the right stick looks at the game instead
    prev = now;
  };
  requestAnimationFrame(tick);
}
