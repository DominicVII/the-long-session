// The original game's own panels, on the same career. classic.html is the original (session.html) with one
// handle added; it runs out of sight in a frame, and the toolbar here opens its real docket, phone, statutes,
// gallery, ledgers, purse, family, pocketbook, world map and offices over the 3D world. Its days follow ours.
import { bus } from '../util.js';

const IDB = 'onum-saves';
// what each toolbar button opens in the original, by the id of the original's own button
export const TOOLS = [
  ['Panels', 'uiOpenBtn', 'Your phone, as the original had it: Day, House, Vox, Post, Mail and the count'],
  ['Docket', 'uiDocketBtn', 'The bill before you, clause by clause: what each shift means, every chamber, the groups, how people read it'],
  ['Phone', 'uiPhoneBtn', 'Calls, texts, conversations and contacts'],
  ['Statutes', 'uiStatuteBtn', 'Every law on the books and what it does'],
  ['Purse', 'uiPurseBtn', 'Your own money, not the war chest'],
  ['Gallery', 'uiGalleryBtn', 'Sit in and watch: the Senate, the Court, the State House, a hearing, the caucus, the press'],
  ['Ledger', 'uiPaperBtn', 'The national sheet'],
  ['Family', 'ndFamBtn', 'Your family and your heirs'],
  ['Pocketbook', 'ndPbBtn', 'Your home, savings, salary and spending'],
  ['District Ledger', 'onumCapitalLedgerButton', 'Your district\'s own paper: sources, claims, district life, the market'],
  ['World', 'uiWarMapBtn', 'The realms, the toll, the battles and the delegations waiting on you'],
  ['Offices', 'uiOfficesBtn', 'Who holds each office, who held it, and what each is for'],
  ['Academy', 'fn:inqCard()', 'The Academy: every field the Republic is asking questions in, what is settled, what is next, the benches, the works, and what you can fund'],
  ['Engine', 'fn:engCard()', 'The Engine in full: its stage, its mind, its claims the Academy tests, its charter, its works and its lab'],
];

const idbGet = () => new Promise((res) => { try { const q = indexedDB.open(IDB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => res(null); q.onsuccess = () => { try { const g = q.result.transaction('s').objectStore('s').get('career'); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); } catch (e) { res(null); } }; } catch (e) { res(null); } });
const idbPut = (raw) => new Promise((res) => { try { const q = indexedDB.open(IDB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => res(false); q.onsuccess = () => { try { const tx = q.result.transaction('s', 'readwrite'); tx.objectStore('s').put(raw, 'career'); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (e) { res(false); } }; } catch (e) { res(false); } });

// a save from the original, brought in through the menu, also becomes the original's own career here
export async function keepOriginal(d) { try { await idbPut(typeof d === 'string' ? d : JSON.stringify(d)); } catch (e) { /* */ } }

export function startClassic(G) {
  const C = G.classic = { frame: null, ready: false, open: false, want: null, hiddenAt: 0 };
  const css = document.createElement('style');
  css.textContent = `
#classicbar{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:50px;display:flex;flex-wrap:wrap;gap:4px;max-width:calc(100% - 250px);z-index:6;transition:opacity .3s}
#classicbar button{font:600 10.5px/1 var(--sans,system-ui);letter-spacing:.07em;text-transform:uppercase;color:#f1e7cf;background:rgba(14,16,22,.78);border:1px solid rgba(232,207,150,.28);border-radius:6px;padding:7px 9px;cursor:pointer}
#classicbar button:hover,#classicbar button.padfocus{background:rgba(60,48,26,.9);border-color:#e8cf96}
#classicbar.dim{opacity:0;pointer-events:none}
#classic{position:fixed;inset:0;z-index:60;display:none;background:rgba(6,8,12,.55);backdrop-filter:blur(3px)}
#classic.on{display:block}
#classic iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;color-scheme:light}
#classic .back{position:absolute;right:max(14px,env(safe-area-inset-right));top:12px;z-index:2;font:600 12px/1 var(--sans,system-ui);letter-spacing:.06em;color:#f1e7cf;background:rgba(14,16,22,.9);border:1px solid #e8cf96;border-radius:7px;padding:9px 12px;cursor:pointer}
#classic .wait{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);color:#f1e7cf;font:15px/1.5 var(--serif,Georgia);text-align:center;max-width:440px}
body.touch #classicbar{bottom:auto;top:62px;left:auto;right:max(14px,env(safe-area-inset-right));max-width:60vw;justify-content:flex-end}
@media (max-width:900px){#classicbar button{padding:6px 7px;font-size:9.5px}}`;
  document.head.append(css);

  const bar = document.createElement('div'); bar.id = 'classicbar'; bar.setAttribute('aria-label', 'The House: the original panels');
  for (const [label, id, title] of TOOLS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.onclick = () => C.show(id); bar.append(b); }
  // the panels need the original beside this page; where it is not served, the toolbar stays away
  fetch('classic.html', { method: 'HEAD' }).then((r) => { if (r.ok) { C.available = true; (document.querySelector('#hud') || document.body).append(bar); } }).catch(() => {});

  const wrap = document.createElement('div'); wrap.id = 'classic'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'The House');
  const back = document.createElement('button'); back.className = 'back'; back.type = 'button'; back.textContent = '✕ Back to the world (Esc · B)'; back.onclick = () => C.hide();
  const wait = document.createElement('div'); wait.className = 'wait'; wait.textContent = 'Opening the House…';
  wrap.append(wait, back); document.body.append(wrap);

  const win = () => C.frame?.contentWindow;
  const ev = (code) => { try { return win().__ONU_CLASSIC.ev(code); } catch (e) { return undefined; } };
  C.ev = ev;
  // is one of the original's own panels open (a card, the phone, a paper or a book laid over it)?
  const HUD = /^(veil|uiToolbar|clDock|sxDock|onumPlay|hmWire|kClock|cvLive|handbookText|padBar|hmBar|sxParkBar|sxTab|brHint|onumSeeDock|engLine|pauseOverlay)$/;
  const layered = () => { const out = []; try { const d = C.frame.contentDocument; for (const e of d.querySelectorAll('body > *, [role=dialog]')) { if (HUD.test(e.id) || e.classList.contains('shell') || e.hidden || /^(SCRIPT|STYLE|LINK)$/.test(e.tagName)) continue; const s = getComputedStyle(e); if (s.display !== 'none' && s.visibility !== 'hidden' && (s.position === 'fixed' || s.position === 'absolute') && e.offsetWidth > 200 && e.offsetHeight > 160) out.push(e); } } catch (e) { /* */ } return out; };
  const busyInside = () => { try { if (ev('!veil.hidden')) return true; if (C.frame.contentDocument.getElementById('pbPhone')) return true; return layered().length > 0; } catch (e) { return false; } };
  // put away everything of the original's that is open: its card, its phone, and any paper or book laid over them
  const putAway = () => { try { ev('(veil.hidden = true, card.classList.remove("card--open"), 1)'); const d = C.frame.contentDocument; d.getElementById('pbPhone')?.remove(); for (const e of layered()) { const x = [...e.querySelectorAll('button')].find((b) => /^(×|✕|x|close|done|put it away|back)$/i.test(b.textContent.trim()) || /close/i.test(b.getAttribute('aria-label') || '')); try { x?.click(); } catch (er) { /* */ } if (!e.hidden && getComputedStyle(e).display !== 'none') e.hidden = true; } } catch (e) { /* */ } };

  // the original draws nothing here: only its panels show, over our own world
  const dress = () => {
    const d = C.frame.contentDocument, st = d.createElement('style'); st.id = 'onuEmbed';
    st.textContent = `html,body{background:transparent!important}
canvas{visibility:hidden!important}
.shell>*:not(#veil):not(.card):not(.veil){visibility:hidden}
#uiToolbar,#clDock,#sxDock,#onumPlay,#hmWire,#kClock,#cvLive,#handbookText,#padBar,#hmBar,#sxParkBar,#sxTab,#brHint,#onumSeeDock,#engLine{display:none!important}
.veil{background:transparent!important}`;
    d.head.append(st);
    // Esc with nothing of its own open goes back to the world, not to the original's pause menu
    win().addEventListener('keydown', (e) => { if (e.key === 'Escape' && !busyInside() && performance.now() - C.hiddenAt > 250) { e.preventDefault(); e.stopImmediatePropagation(); C.hide(); } }, true);
    try { new MutationObserver(() => { if (ev('veil.hidden')) C.hiddenAt = performance.now(); }).observe(d.getElementById('veil'), { attributes: true, attributeFilter: ['hidden'] }); } catch (e) { /* */ }
  };
  // it sleeps while nobody is looking at it: no frames, no draw
  const sleep = (on) => ev(`GL_LOST = ${on ? 'true' : 'false'}`);

  const load = () => C.loading || (C.loading = (async () => {
    // the career it opens is this one: the save it came from, unless the original already holds a newer one
    // the original opens on whatever career this browser holds there: your own save, brought in through Load a save,
    // or, with none, its own title, where a new player makes theirs
    const f = C.frame = document.createElement('iframe'); f.title = 'The House'; f.src = 'classic.html'; f.setAttribute('allow', 'gamepad; microphone; autoplay');
    wrap.insertBefore(f, back);
    await new Promise((res) => f.addEventListener('load', res, { once: true }));
    // past the title: Continue, the same career
    for (let i = 0; i < 240; i++) {
      await new Promise((r) => setTimeout(r, 250));
      if (ev('!!(G.you && G.running)')) break;
      try { const c = f.contentDocument.getElementById('cont'); if (c && !c.dataset.onu && ev('typeof titleIdbAnswered === "function" ? titleIdbAnswered() : true')) { c.dataset.onu = '1'; c.click(); } } catch (e) { /* */ }
    }
    try { dress(); } catch (e) { console.warn('classic dress', e); }
    await new Promise((r) => setTimeout(r, 1500));
    ev('(veil.hidden = true, card.classList.remove("card--open"), G.running = true, 1)');
    C.ready = true; wait.textContent = '';
    // no limits on discovery: the Academy never runs out of open questions. When the benches settle the last one,
    // the newest theory opens the next frontier, as the original does after any hard question.
    try { ev(`(function(){ if (window.__onuOpenFrontier || typeof rsOpen !== 'function' || typeof rsFrontier !== 'function') return; window.__onuOpenFrontier = 1; const base = rsOpen; rsOpen = function(){ let a = base(); if (!a.length) { try { const R = rsEnsure(), last = (R.theories || []).slice(-1)[0], q = last && rsQ(last.id); if (q) { rsFrontier(q.t >= 4 ? q : Object.assign({}, q, { t: 4 })); a = base(); } } catch (e) {} } return a; }; })()`); } catch (e) { /* */ }
    await C.catchUp();
    if (!C.open) sleep(true);
  })());

  // the original's days follow ours: one morning there for each morning here
  C.catchUp = async () => {
    const want = G.career?.s?.day; if (!C.ready || !want) return;
    for (let n = 0; n < 30; n++) {
      const d = ev('G.day'); if (!(d < want)) break;
      sleep(false); ev('nextDay(false)');
      for (let i = 0; i < 40 && ev('!!nextDay._busy'); i++) await new Promise((r) => setTimeout(r, 150));
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!C.open) { ev('(veil.hidden = true, card.classList.remove("card--open"), G.running = true, 1)'); sleep(true); }
  };
  bus.on('newday', () => { if (C.ready) C.catchUp(); });

  C.show = async (id) => {
    C.open = true; wrap.classList.add('on'); G.ui?.open('classic'); bar.classList.add('dim');
    if (!C.ready) { wait.textContent = 'Opening the House on your career… (the first time takes a moment)'; await load(); }
    if (!C.open) return;
    sleep(false);
    // its clock reads ours
    try { const m = G.career?.s?.minute; if (m != null) ev(`G.minute = ${Math.round(((m % 1440) + 1440) % 1440)}`); ev('G.speed = 0'); } catch (e) { /* */ }
    try { const d = C.frame.contentDocument; putAway(); ev('G.running = true'); if (id.startsWith('fn:')) { const fn = id.slice(3), name = fn.replace(/\(.*$/, ''); if (ev(`typeof ${name} === 'function'`)) ev(fn); else wait.textContent = 'That panel is not open to you yet.'; } else { const b = d.getElementById(id); if (b) b.click(); else wait.textContent = 'That panel is not open to you yet.'; } C.frame.focus(); } catch (e) { console.warn('classic open', e); }
  };
  C.hide = () => {
    if (!C.open) return; C.open = false; wrap.classList.remove('on'); G.ui?.close('classic'); bar.classList.remove('dim');
    putAway(); ev('try{ save(true) }catch(e){}');
    sleep(true); try { document.querySelector('#view')?.focus(); } catch (e) { /* */ }
  };
  window.addEventListener('keydown', (e) => { if (C.open && e.key === 'Escape') { e.preventDefault(); C.hide(); } }, true);
  // B on the controller: the original closes its own panel first; with nothing of its own open, back to the world
  let prevB = false;
  const pad = () => {
    requestAnimationFrame(pad);
    if (!C.open) { prevB = false; return; }
    let g = null; for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected) { g = p; break; }
    const b = !!(g && g.buttons[1]?.pressed);
    if (b && !prevB && C.ready && !busyInside() && performance.now() - C.hiddenAt > 300) C.hide();
    prevB = b;
  };
  requestAnimationFrame(pad);
  // the toolbar steps aside for menus, talk and the road
  setInterval(() => { const hide = !!(G.ui?.layers?.size || G.talking || G.car?.driving || G.testing === 'shots'); bar.classList.toggle('dim', hide); }, 400);
  // warm it up once the world is quiet, so the first press is quick
  setTimeout(() => { if (!G.testing && bar.isConnected) load(); }, 25000);
  return C;
}
