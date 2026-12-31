// The phone: notices, mail with answers that count, the whip by telephone, the papers, the public, your journal,
// the map with waypoints, the car service and the statute book. Tab opens it; Tab or Esc puts it away.
import { serviceRecordView } from './servicerecord.js';
import { serviceAppView } from './serviceapp.js';
import { serviceAlmanacView } from './servicealmanac.js';
import { holdScroll } from './keepscroll.js';
import { $, el, clear, clamp, bus, sleep, fmtTime, dateOf, lastName } from '../util.js';
import { REALMS, actsOf } from '../game/state.js';
import { phoneOdds, phoneWhip, oddsWord, relWord, shortBill } from '../game/talk.js';
import { drawWorld, worldPick } from './minimap.js';
import { marketView } from '../game/market.js';
import { economyView } from '../game/economy.js';
// the House: every panel the original had, drawn here, in this world
const HOUSE = [
  ['Gallery', '⌂', 'Sit in and watch: the House, the Senate, the High Court, a hearing, the cabinet'],
  ['Docket', '❡', 'The bill before you, clause by clause'], ['Phone', '☎', 'Calls and the whip by telephone'], ['Statutes', '§', 'Every law on the books'],
  ['Purse', 'ƒ', 'Your own money, the treasury, giving to the state and the benefactors of the treasury'], ['Ledger', '▤', 'The Capitol Ledger and the other papers: today and back issues'], ['Family', '♡', 'Your family'],
  ['District Ledger', '▥', 'Your district: every ask from home and what you did'], ['World', '◍', 'The Atlas: states and realms'], ['Offices', '⚖', 'Who holds each office'],
  ['Academy', '✧', 'The Academy'], ['Engine', '⚙', 'The Engine'],
];
import { billDoc, billFold } from '../game/billtext.js';
import { academyView } from '../game/academy.js';

function nationMonogram(name) {
  const raw = String(name || 'The Republic').trim();
  const cleaned = raw.replace(/^(the\s+)?(republic|kingdom|empire|commonwealth|dominion|federation|principality|duchy|grand duchy|free state|state)\s+of\s+/i, '').trim() || raw;
  const words = cleaned.split(/[\s\-']+/).filter((w) => w && !/^(of|the|and|de|la|du|des)$/i.test(w));
  if (words.length >= 2) return words.slice(0, 4).map((w) => w[0].toUpperCase()).join(' · ');
  const w = (words[0] || raw).replace(/[^A-Za-z]/g, '').toUpperCase();
  return (w.length >= 3 ? w.slice(0, 3) : w || 'R').split('').join(' · ');
}
const spqrSeal = (G) => {
  const nn = G?.seed?.nation?.name || 'The Republic';
  return el('div', { style: { textAlign: 'center', margin: '0 0 10px', padding: '7px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,.35)', background: 'linear-gradient(180deg, rgba(122,18,32,.22), rgba(16,20,28,.35))' } },
    el('div', { style: { fontFamily: 'var(--serif)', fontWeight: '700', fontSize: '13px', letterSpacing: '.34em', color: '#f3e3b0' } }, nationMonogram(nn)),
    el('div', { style: { fontSize: '11px', letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--gold)', marginTop: '2px' } }, nn)
  );
};

const APPS = [
  ['exec', 'The Executive', '✪'], ['give', 'Giving', '❦'], ['house', 'The House', '▦'], ['bill', 'The Bill', '❡'], ['advisors', 'Advisors', '☰'], ['committees', 'Committees', '⚑'], ['party', 'Parties & Vice', '⚐'], ['gatherings', 'Gatherings', '✦'], ['greatest', 'The Greatest', '♛'], ['law', 'Local law', '⚖'], ['library', 'Your books', '❧'], ['forbes', 'Forbes', '$'], ['faith', 'Faith', '✝'], ['alma', 'Alma mater', '⚜'], ['academy', 'The Academy', '✧'], ['mail', 'Mail', '✉'], ['calls', 'Calls', '☏'], ['schedule', 'Schedule', '◷'], ['market', 'Markets', '≋'], ['finance', 'Finance', 'ƒ'], ['economy', 'Economy', '⚙︎'], ['diplomacy', 'Diplomacy', '✦'], ['un', 'United Nations', '🌐'], ['travel', 'Travel', '⇄'], ['work', 'Work', '⚒'], ['wire', 'The Wire', '¶'], ['orgs', 'The interests', 'ƒ'],
  ['household', 'Your house', '⌂'], ['classes', 'Classes', '✎'], ['atlas', 'The Atlas', '⌖'], ['gov', 'The government', '⚖'], ['intel', 'Foreign Intelligence', '◈'], ['map', 'Map', '◎'], ['car', 'Car', '⛟'], ['vox', 'Vox', '❝'],
  ['svc', 'Service', '⚔'], ['service', 'Service & Watch', '⚓'], ['srecord', 'Service Record', '🎖'], ['almanac', 'Service Almanac', '📖'], ['registrar', 'Academy Registrar', '🎓'],
  ['research', 'Research Archive', '⚗'],
  ['offices', 'Offices', '⚖'], ['corridor', 'Around the Capitol', '⌂'], ['papers', 'The Papers', '▤'], ['polls', 'The Polls', '▲'], ['league', 'The League', '◐'], ['stadium', 'Stadium', '🏟'], ['worldsport', 'World Sport', '◍'], ['bets', 'The Book', '⛃'], ['taxi', "King's Taxi", '☛'], ['ballot', 'The Ballot', '☐'], ['journal', 'Journal', '✎'], ['record', 'Statutes', '§'], ['lore', 'Lore', '❦'], ['craft', 'Craft book', '❖'], ['settings', 'Settings', '⚙'],
];
// the home screen: the car, the house and the bill first; then the day's own row; then folders
const TOP = ['car', 'house', 'bill', 'svc'], ROW2 = ['diplomacy', 'mail', 'calls', 'schedule'];
const FOLDERS = [
  ['gov', 'Government', '⚖', ['exec', 'intel', 'give', 'advisors', 'gov', 'bill', 'house', 'committees', 'party', 'greatest', 'offices', 'record', 'ballot', 'polls', 'corridor', 'service', 'srecord', 'almanac', 'registrar', 'research']],
  ['money', 'Markets', '≋', ['finance', 'market', 'forbes', 'economy', 'wire', 'orgs', 'papers']],
  ['life', 'Life & town', '⌂', ['work', 'craft', 'household', 'gatherings', 'faith', 'alma', 'law', 'library', 'travel', 'map', 'league', 'stadium', 'worldsport', 'bets', 'taxi', 'vox', 'journal']],
  ['world', 'The world', '⌖', ['atlas', 'diplomacy', 'un']],
  ['mind', 'Learning', '✧', ['classes', 'alma', 'academy', 'lore', 'craft']],
];
const appOf = (k) => APPS.find((a) => a[0] === k);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const DEFAULT_OPTS = { cable: ['Acknowledge it', 'Pass it to the Foreign advisor'], note: ['Write back warmly', 'Leave it'], press: ['Give them a line', 'Background only', 'No comment'], home: ['Have the counter look into it', 'Write back yourself'] };

export class Phone {
  constructor(G) {
    this.G = G; this.el = $('#phone'); import('../game/billstage.js').then((m) => { this.BS = m; }); import('../game/letters.js').then((m) => { this.L = m; bus.on('newday', () => setTimeout(() => { try { m.deliver(G); } catch (e) { } }, 50)); try { m.deliver(G); } catch (e) { } }); this.isOpen = false; this.notes = []; this.app = null; this.stack = []; this._lgT = 0; bus.on('league', () => { if (!this.isOpen || (this.app !== 'league' && this.app !== 'bets')) return; const now = performance.now(); if (now - this._lgT < 800) return; this._lgT = now; if (this._busyControl()) { this._deferredRender = true; return; } this.render(); });
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return;
      // JAP-81: in the Stadium app, Esc / B-as-Backspace go back one step (to the phone home), as the B button does
      if (this.app === 'stadium' && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (this._stadBack) this._stadBack(); else this.back(); return; }
      if (e.code === 'Tab' || e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopPropagation(); this.close(); }
      else if (e.code === 'Backspace' && this.app) { e.preventDefault(); this.back(); }
    }, true);
    bus.on('wire', () => { if (this.isOpen && this.app === 'wire') { if (this._busyControl()) { this._deferredRender = true; return; } this.render(); } });
    bus.on('vox', () => { if (!this.isOpen || this.app !== 'vox' || ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName) || this._selOpen || this._voxPend) return; this._voxPend = setTimeout(() => { this._voxPend = null; if (this.isOpen && this.app === 'vox' && this._busyControl()) { this._deferredRender = true; return; } if (this.isOpen && this.app === 'vox' && !['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName)) { const sc = this.el.querySelector('.body')?.scrollTop || 0; this.render(); const bd = this.el.querySelector('.body'); if (bd) bd.scrollTop = sc; } }, 1500); });
    // JAP-58: keep open <select> dropdowns ("drop bars") open: background refreshes wait until the control is done
    this._selOpen = false; this._deferredRender = false;
    const onSel = (e) => { const t = e.target; if (t && t.closest && t.closest('select')) { this._selOpen = true; clearTimeout(this._selT); this._selT = setTimeout(() => { this._selOpen = false; this._flushDeferred(); }, 15000); } e.stopPropagation(); };
    this.el.addEventListener('pointerdown', onSel);
    this.el.addEventListener('mousedown', onSel);
    this.el.addEventListener('click', (e) => e.stopPropagation());
    const done = (e) => { if (e.target && e.target.tagName === 'SELECT') { clearTimeout(this._selT); setTimeout(() => { this._selOpen = false; this._flushDeferred(); }, 50); } };
    this.el.addEventListener('change', done, true);
    this.el.addEventListener('blur', done, true);
  }
  // true while a dropdown, text field or text area in the phone is in use
  _busyControl() {
    if (this._selOpen) return true;
    const a = document.activeElement;
    return !!a && ['SELECT', 'INPUT', 'TEXTAREA'].includes(a.tagName) && !!this.el && this.el.contains(a);
  }
  _flushDeferred() {
    if (!this._deferredRender || this._busyControl()) return;
    this._deferredRender = false;
    if (this.isOpen) { const sc = this.el.querySelector('.body')?.scrollTop || 0; try { this.render(); } catch (e) { console.warn('phone deferred render', e); } const bd = this.el.querySelector('.body'); if (bd) bd.scrollTop = sc; }
  }
  get C() { return this.G.career; }
  push(n) {
    const m = ((this.G.clock.minute % 1440) + 1440) % 1440;
    this.notes.unshift({ from: n.from || '', text: n.text || '', at: fmtTime(m), day: this.G.clock.day });
    if (this.notes.length > 40) this.notes.length = 40;
    if (this.isOpen && !this.app) { if (this._busyControl()) { this._deferredRender = true; } else this.render(); }
  }
  open(app = null) {
    const ui = this.G.ui;
    if (this.isOpen) { if (app) this.go(app); return; }
    // a sheet or the pause menu has the screen; a conversation or a sitting does not: it carries on beside the phone
    if (ui.layers.has('sheet') || ui.layers.has('menu') || ui.layers.has('boot')) return;
    this.isOpen = true; ui.open('phone'); this.el.classList.remove('hide'); ui.phoneSide?.(true);
    this.app = null; this.stack = []; if (app) this.go(app); else this.render();
    bus.emit('sfx', 'phone');
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.el.classList.add('hide'); clear(this.el); this.G.ui.close('phone'); this.G.ui.phoneSide?.(false); }
  go(app, sub = null) { this.stack.push([this.app, this.sub]); this.app = app; this.sub = sub; this.render(); bus.emit('phoneApp', app); }
  back() { const [a, s] = this.stack.pop() || [null, null]; this.app = a; this.sub = s; this.render(); }

  // ------------------------------------------------------------- frame
  render() {
    const E = this.el, oldBody = E.querySelector(':scope > .body'); const keepTop = oldBody && this._lastApp === (this.app + '|' + (this.sub || '')) ? oldBody.scrollTop : 0; this._lastApp = this.app + '|' + (this.sub || ''); clear(E);
    // a click that redraws the same app keeps the reader's place; opening another app starts at its top
    if (keepTop) { const put = () => { const b = E.querySelector(':scope > .body'); if (b) b.scrollTop = keepTop; }; queueMicrotask(put); requestAnimationFrame(put); setTimeout(put, 120); }
    const title = this.app === 'folder' ? (FOLDERS.find((f) => f[0] === this.sub)?.[1] || '') : this.app ? (APPS.find(a => a[0] === this.app)?.[1] || '') : 'Phone';
    const bar = el('div', { class: 'bar' },
      this.app ? el('button', { class: 'btn small', 'aria-label': 'Back', onclick: () => this.back() }, '‹') : el('span', { class: 'clock' }, fmtTime(((this.G.clock.minute % 1440) + 1440) % 1440)),
      el('span', { class: 't' }, title),
      el('button', { class: 'btn small', 'aria-label': 'Put the phone away', onclick: () => this.close() }, '×'));
    const body = el('div', { class: 'body' });
    E.append(bar, body);
    const fn = this['app_' + (this.app || 'home')]; if (fn) fn.call(this, body);
    holdScroll(`${this.app}|${this.sub}`, oldBody, body, this._scroll ||= {});   // a redraw of the same page keeps its place
  }

  launch(k) { if (k === 'settings') { this.close(); this.G.menu.open('settings'); } else if (k === 'offices') { this.close(); import('../game/offices.js').then((m) => m.officesSheet(this.G)); } else this.go(k); }
  app_srecord(b) { try { serviceRecordView(this.G, b); } catch (e) { console.warn('service record', e); } }   // static: its ribbons and terms load with the game
  app_intel(b) { import('./intelapp.js').then((m) => m.intelView(this.G, b, () => this.render())).catch((e) => console.warn('intel app', e)); }
  app_gatherings(b) { import('../game/gather.js').then((m) => m.gatheringsView(this.G, b, () => this.render())); }
  app_greatest(b) { import('../game/emergent.js').then((m) => m.greatestView(this.G, b, () => this.render())); }
  app_library(b) { const G = this.G, S = G.career.s.shelf || []; b.append(el('h3', null, 'Your books'), el('p', { style: { fontSize: '13px', opacity: 0.8 } }, 'What you have bought, to read wherever you are. Every bookcase in the country also has its own, written by the country\u2019s people: walk up to one.'));
    if (!S.length) b.append(el('div', { style: { opacity: 0.7, fontSize: '13px' } }, 'None yet. The bookshops in Esopus sell them.'));
    import('../game/books.js').then((m) => { for (const x of S.slice(0, 30)) { const bk = m.bookOf(G, 'bought:' + x.d + ':' + x.t); b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.08)' } }, el('div', null, el('div', null, `\u201c${bk.t}\u201d`), el('div', { style: { fontSize: '12px', opacity: 0.7 } }, `${bk.g}, by ${bk.by} \u00b7 bought day ${x.d}${(G.career.s.read || []).includes(bk.key) ? ' \u00b7 read' : ''}`)), el('button', { class: 'btn small', onclick: () => { this.close(); m.read(G, bk); } }, 'Read'))); } }); }
  app_forbes(b) { Promise.all([import('../game/forbes.js'), import('../game/market.js')]).then(([m, mk]) => { try { mk.tickMarket?.(this.G) || mk.marketOf?.(this.G); } catch (e) { } m.forbesView(this.G, b); }); }
  app_law(b) { import('../game/police.js').then((m) => m.lawView(this.G, b)); }
  app_faith(b) { import('../game/faith.js').then((m) => m.faithView(this.G, b)); }
  app_alma(b) { import('../game/alma.js').then((m) => m.almaView(this.G, b, () => this.render())); }
  app_party(b) { import('../game/party.js').then((m) => m.viceView(this.G, b, () => this.render())); }
  app_committees(b) { import('../game/committees.js').then((m) => m.committeesView(this.G, b)); }
  app_advisors(b) { import('../game/advisors.js').then((m) => m.advisorsView(this.G, b, () => this.render())); }
  app_finance(b) { import('../game/storefronts.js').then((m) => m.financeView(this.G, b, () => this.render())); }
  app_folder(b) {
    const F = FOLDERS.find((f) => f[0] === this.sub); if (!F) return;
    const g = el('div', { class: 'apps', style: { marginTop: '8px' } });
    for (const k of F[3]) { const [, name, glyph] = appOf(k) || [k, k, '·']; g.append(el('button', { class: 'app', onclick: () => this.launch(k) }, el('span', { class: 'g', 'aria-hidden': 'true' }, glyph), el('span', null, name))); }
    b.append(g);
  }
  app_home(b) {
    const C = this.C, s = C.s, unread = C.unread();
    if (this.notes.length) {
      b.append(el('div', { class: 'm', style: { margin: '2px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Notices'));
      for (const n of this.notes.slice(0, 4)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${n.at}${n.from ? ' · ' + n.from : ''}`), el('div', null, n.text)));
    }
    const icon = (k) => { const [, name, glyph] = appOf(k) || [k, k, '·']; const badge = k === 'mail' && unread ? el('span', { class: 'badge' }, String(unread)) : null;
      return el('button', { class: 'app', 'data-app-key': k, onclick: () => this.launch(k) }, el('span', { class: 'g', 'aria-hidden': 'true' }, glyph), el('span', null, name), badge); };
    const searchWrap = el('div', { style: { marginBottom: '10px' } });
    const searchIn = el('input', {
      id: 'phone-app-search', type: 'search', placeholder: 'Search apps (League, Economy, Finance, Stadium…)',
      'aria-label': 'Search phone apps',
      style: { width: '100%', padding: '7px 11px', borderRadius: '10px', border: '1px solid rgba(255,255,255,.14)', background: 'rgba(255,255,255,.05)', color: 'var(--text)', fontSize: '13px' },
    });
    const searchRes = el('div', { class: 'apps', style: { marginTop: '8px', display: 'none' } });
    const homeSections = el('div');
    searchIn.oninput = () => {
      const q = searchIn.value.trim().toLowerCase();
      if (!q) { searchRes.style.display = 'none'; homeSections.style.display = ''; return; }
      searchRes.replaceChildren();
      const hits = APPS.filter(([k, name]) => name.toLowerCase().includes(q) || k.toLowerCase().includes(q)).slice(0, 12);
      for (const [k] of hits) searchRes.append(icon(k));
      searchRes.style.display = hits.length ? 'grid' : 'none';
      homeSections.style.display = 'none';
    };
    searchWrap.append(searchIn, searchRes);
    b.append(searchWrap, homeSections);
    const row = (ks, mt) => { const g = el('div', { class: 'apps', style: { marginTop: mt } }); for (const k of ks) g.append(icon(k)); return g; };
    const head = s.office === 'sov' || this.G.isHead;   // the head of state's own tab sits before the House
    // the first row: the Executive for anyone who holds executive office, then Life & town, then the Car; the House and the Bill after
    const lifeBtn = () => el('button', { class: 'app', onclick: () => this.go('folder', 'life'), style: { background: 'rgba(255,255,255,.07)' } }, el('span', { class: 'g', 'aria-hidden': 'true' }, '⌂'), el('span', null, 'Life & town'));
    const top = el('div', { class: 'apps', style: { marginTop: '12px' } });
    if (head) top.append(icon('exec'));
    top.append(lifeBtn(), icon('car'), icon('house'), icon('bill'), icon('stadium'));
    homeSections.append(top, row(ROW2, '8px'));
    const fg = el('div', { class: 'apps', style: { marginTop: '8px' } });
    for (const [k, name, glyph, ks] of FOLDERS) fg.append(el('button', { class: 'app', title: ks.map((x) => appOf(x)?.[1]).join(', '), onclick: () => this.go('folder', k), style: { background: 'rgba(255,255,255,.07)' } },
      el('span', { class: 'g', 'aria-hidden': 'true' }, glyph), el('span', null, name), el('span', { style: { fontSize: '10px', opacity: 0.6 } }, `${ks.length} inside`)));
    fg.append(icon('settings'));
    homeSections.append(fg);
    homeSections.append(el('div', { class: 'm', style: { margin: '14px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'The House'));
    const g2 = el('div', { class: 'apps' });
    for (const [label, glyph, title] of HOUSE) g2.append(el('button', { class: 'app', title, onclick: () => this.openHouse(label) }, el('span', { class: 'g', 'aria-hidden': 'true' }, glyph), el('span', null, label)));
    homeSections.append(g2);
    const c = C.house.count();
    homeSections.append(el('div', { class: 'item', style: { marginTop: '10px', borderBottom: 'none' } }, el('div', { class: 'm' }, `Day ${s.day} · ${dateOf(s.day, this.G.seed.clock.year0 || 1812).full}`),
      el('div', null, s.whip.result ? `${cap(shortBill(s.bill))}: ${s.whip.result.aye} to ${s.whip.result.no}, ${s.whip.result.passed ? 'carried' : 'lost'}.` : `${cap(shortBill(s.bill))} at ${fmtTime(s.bill.voteHour * 60)}: ${c.aye} aye, ${c.no} no, ${c.und} open; ${c.need} carries it.`)));
  }

  // ------------------------------------------------------------- the House: the original's panels
  app_house(b) {
    for (const [label, , title] of HOUSE) b.append(el('button', { class: 'item', style: { display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid rgba(255,255,255,.06)', cursor: 'pointer', color: 'inherit' }, onclick: () => this.openHouse(label) },
      el('div', { class: 'h' }, label), el('div', { style: { color: 'var(--dim)', fontSize: '12.5px', lineHeight: '1.4' } }, title)));
  }
  openHouse(label) {
    const G = this.G, go = (k) => this.go(k), out = (fn) => { this.close(); fn(); };
    switch (label) {
      case 'Gallery': return out(() => import('../game/proceedings.js').then((m) => m.galleryView(G)));
      case 'Docket': return go('bill');
      case 'Phone': return go('calls');
      case 'Statutes': return go('record');
      case 'Ledger': return out(() => import('./papers.js').then((m) => m.openPapers(G, 'ledger')));
      case 'Purse': return out(() => import('../game/scenes.js').then((m) => m.deskComputer(G, 'money')));
      case 'District Ledger': return out(() => import('../game/casework.js').then((m) => m.caseBook(G)));
      case 'World': return out(() => import('./atlas.js').then((m) => m.openAtlas(G)));
      case 'Offices': return out(() => import('../game/offices.js').then((m) => m.officesSheet(G)));
      case 'Academy': return go('academy');
      case 'Engine': return out(() => import('../game/engine.js').then((m) => m.engineRoom(G)));
      case 'Family': return out(() => G.ui.sheet((doc, done) => {
        const f = G.career.s.family || G.seed.you.family || {}, rows = [...(f.parents || []), ...(f.siblings || []), ...(f.children || []).map((c) => typeof c === 'string' ? c : `${c.name}${c.age ? ', ' + c.age : ''}`)];
        doc.append(el('div', { class: 'kick' }, 'Your family'), el('h2', null, G.seed.you.name), el('p', null, f.marital ? `Married: ${f.marital}.` : 'Unmarried.'));
        if (rows.length) for (const r of rows) doc.append(el('div', { class: 'item' }, r)); else doc.append(el('p', { class: 'note' }, 'Your people are at home. They write when they write.'));
        doc.append(el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, 'Close')));
      }));
    }
  }

  // ------------------------------------------------------------- the Academy Registrar: cadet and midshipman registration, grades, curriculum calendar, Graduation Day
  app_research(b) { import('../game/real_research.js').then((m) => m.researchView(this.G, b, () => this.render())).catch((e) => console.warn('research', e)); }
  app_registrar(b) { import('../game/academylife.js').then((m) => m.registrarView(this.G, b, () => this.render())).catch((e) => console.warn('registrar', e)); }

  // ------------------------------------------------------------- your service, the watch bill and the log
  app_svc(b) { try { serviceAppView(this.G, b, () => this.render()); } catch (e) { console.warn('service app', e); } }   // the standalone Service app: record, trials, uniform, watch, graduates, registrar
  app_almanac(b) { try { serviceAlmanacView(this.G, b, () => this.render()); } catch (e) { console.warn('service almanac', e); } }
  app_service(b) { const h = el('div', { 'data-military-host': '1' }); b.append(h); import('./militaryui.js').then((m) => m.mountService(this.G, h)).catch((e) => console.warn('military', e)); }

  // ------------------------------------------------------------- the Academy, from anywhere
  app_academy(b) { academyView(this.G, b, { close: () => this.close() }); }

  // ------------------------------------------------------------- the bill before the House, and the acts on the desk, in full
  app_bill(b) {
    const s = this.C.s;
    b.append(spqrSeal(this.G));
    if (s.bill) { b.append(el('div', { class: 'm', style: { margin: '2px 2px 8px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Before the House today'));
      // where it stands: the road from introduction to your desk
      const SS = this.BS?.stageSteps(s) || [];
      if (SS.length) { const track = el('div', { style: { display: 'flex', gap: '4px', margin: '0 0 12px', flexWrap: 'wrap' } });
        for (const x of SS) track.append(el('div', { style: { flex: '1 1 90px', padding: '6px 7px', borderRadius: '6px', fontSize: '11.5px', lineHeight: '1.3', border: '1px solid ' + (x.state === 'now' ? 'var(--gold)' : 'rgba(255,255,255,.1)'), background: x.state === 'now' ? 'rgba(232,207,150,.14)' : x.state === 'done' ? 'rgba(127,209,154,.08)' : 'transparent', opacity: x.state === 'ahead' ? 0.6 : x.state === 'dead' ? 0.35 : 1 } },
          el('div', { style: { fontWeight: '600' } }, (x.state === 'done' ? '\u2713 ' : x.state === 'now' ? '\u25b8 ' : '') + x.t), el('div', { style: { opacity: 0.75 } }, x.d)));
        b.append(track, el('p', { class: 'note', style: { margin: '0 0 10px' } }, `Today: the ${s.bill.title} is ${this.BS.stageText(s)}.`)); }
      b.append(this.sponsorCard(s.bill));
      b.append(billDoc(this.G, s.bill, { small: true })); }
    this.draftBox(b);
    for (const a of s.desk || []) { b.append(el('div', { class: 'm', style: { margin: '22px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'On your desk, passed by both chambers')); b.append(billFold(this.G, a, { small: true, dark: true, label: a.title })); }
  }

  // who carries the bill: their party, state and record, why they wrote it, who signed on with them
  sponsorCard(bl) {
    const G = this.G, C = this.C, s = C.s, P = G.seed.parties || {}, pc = P[bl.party]?.color || '#777';
    const law = (s.statute || []).filter((x) => x.text?.sponsor === bl.sponsor), lost = (s.lastActs || []).filter((x) => x.sponsor === bl.sponsor && !/carried|signed|law/.test(x.fate || ''));
    const pp = C.person?.(bl.sponsorId) || (G.seed.people || []).find((x) => x.name === bl.sponsor);
    const box = el('div', { class: 'item', style: { borderLeft: `3px solid ${pc}`, paddingLeft: '8px', marginBottom: '10px' } },
      el('div', { class: 'm' }, bl.byRequest ? `Sponsor (${bl.byRequest})` : bl.mine ? 'Your bill' : 'Sponsor'),
      el('div', { style: { fontWeight: 600 } }, `${bl.sponsor || 'The Speaker'}`, el('span', { title: P[bl.party]?.name || '', style: { marginLeft: '6px', fontSize: '11px', padding: '1px 5px', borderRadius: '3px', background: pc, color: '#fff' } }, bl.party || '')),
      el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, [bl.state && `Member for ${bl.state}`, bl.town && `from ${bl.town}`, pp?.role && !/member/i.test(pp.role) && pp.role].filter(Boolean).join(' \u00b7 ')),
      bl.cosponsor ? el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, `Co-sponsored by ${bl.cosponsor}${bl.party ? ' across the aisle' : ''}`) : null,
      bl.why ? el('div', { style: { fontSize: '13px', marginTop: '4px' } }, bl.why) : null,
      bl.does ? el('div', { style: { fontSize: '13px' } }, `What it does: it ${bl.does}.`) : null,
      bl.fisc ? el('div', { style: { fontSize: '13px', color: '#e8c56a' } }, `It changes the budget: ${Object.entries(bl.fisc).map(([k, d]) => `${k === 'tax' ? 'income tax' : k === 'breadAid' ? 'bread aid' : k} ${d > 0 ? '+' : ''}${Math.abs(d) < 1 ? Math.round(d * 100) + ' points' : Math.round(d)}`).join(', ')}, if it becomes law.`) : null,
      el('div', { style: { fontSize: '12px', opacity: 0.7, marginTop: '3px' } }, `On the record: ${law.length} act${law.length === 1 ? '' : 's'} carried${lost.length ? `, ${lost.length} lost` : ''}${law.length ? ` (${law.slice(0, 2).map((x) => x.title).join('; ')})` : ''}.`),
      bl.gain?.length || bl.lose?.length ? el('div', { style: { fontSize: '12px', opacity: 0.7 } }, `${bl.gain?.length ? 'Helps ' + bl.gain.join(', ') : ''}${bl.gain?.length && bl.lose?.length ? '; ' : ''}${bl.lose?.length ? 'costs ' + bl.lose.join(', ') : ''}.`) : null);
    if (this.G.folk && bl.sponsor) { const open = this._spOpen === bl.sponsor; box.append(el('button', { class: 'btn small', style: { marginTop: '4px' }, onclick: () => { this._spOpen = open ? null : bl.sponsor; this.render(); } }, open ? 'Less' : 'More about them'));
      if (open) { try { for (const [k, v] of this.G.folk.profile(this.G, bl.sponsor)) box.append(el('div', { style: { fontSize: '12.5px' } }, el('b', null, k + ': '), v)); } catch (e) { } } }
    return box;
  }
  // write a bill: the kind of law, and its schedule of rates and money; it goes into the hopper with your name
  draftBox(b) {
    const G = this.G, s = this.C.s, off = s.office || (G.isHead ? 'sov' : 'house');
    if (!['house', 'senate', 'sov'].includes(off)) return;
    const head = el('div', { class: 'm', style: { margin: '22px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, off === 'sov' ? 'Send Congress a bill' : 'Write a bill');
    const box = el('div', { class: 'item' }); b.append(head, box);
    if ((s.ownBillDay ?? -99) > s.day - 5) { box.append(el('p', { class: 'note' }, `You introduced one on day ${s.ownBillDay}. The clerk takes one from each member a week; the next from day ${s.ownBillDay + 5}.`)); return; }
    import('../game/fiscal.js').then(async (FI) => {
      const kinds = await FI.KIND_LABELS(), sel = el('select', { 'aria-label': 'Kind of bill', style: { width: '100%', padding: '6px', background: 'rgba(0,0,0,.35)', color: 'var(--text)', border: '1px solid rgba(255,255,255,.2)', borderRadius: '8px' } }, ...kinds.map((k) => el('option', { value: k.k }, `${k.t} (${k.dom})`)));
      const info = el('div', { style: { fontSize: '12.5px', opacity: 0.85, margin: '6px 0' } }), sched = el('div');
      let fisc = {};
      const draw = () => { const K = kinds.find((k) => k.k === sel.value); fisc = K.fisc ? { ...K.fisc } : {}; info.textContent = `It ${K.does}.`; sched.textContent = '';
        for (const k of Object.keys(fisc)) { const step = FI.STEP[k], row = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', padding: '3px 0' } });
          const lab = el('b'), upd = () => { lab.textContent = `${fisc[k] > 0 ? '+' : ''}${Math.abs(fisc[k]) < 1 ? Math.round(fisc[k] * 100) + ' points' : Math.round(fisc[k])}`; };
          row.append(el('span', null, FI.WORD[k]), el('span', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, el('button', { class: 'btn small', onclick: () => { fisc[k] = +(fisc[k] - step).toFixed(3); upd(); } }, '\u2212'), lab, el('button', { class: 'btn small', onclick: () => { fisc[k] = +(fisc[k] + step).toFixed(3); upd(); } }, '+')));
          upd(); sched.append(row); } };
      sel.addEventListener('change', draw); sel.addEventListener('keydown', (e) => e.stopPropagation()); draw();
      box.append(sel, info, sched, el('button', { class: 'btn small primary', style: { marginTop: '6px' }, onclick: async () => { const r = await FI.draftOwn(G, sel.value, Object.fromEntries(Object.entries(fisc).filter(([, v]) => Math.abs(v) > 1e-9))); G.ui.toast(r.err || `The ${r.b.title} is in the hopper.`); this.render(); } }, off === 'sov' ? 'Send it to Congress' : 'Introduce it'),
        el('p', { class: 'note', style: { marginTop: '6px' } }, 'It comes to the floor in a day or two and goes through committee and the vote like any other. Whether it passes is up to the count.'));
    });
  }

  // ------------------------------------------------------------- mail
  app_mail(b) {
    const C = this.C, s = C.s;
    if (this.sub != null) return this.mailItem(b, s.mail.find(m => m.id === this.sub));
    if (!s.mail.length) { b.append(el('p', { class: 'note' }, 'Nothing in the box.')); return; }
    const list = s.mail.slice().sort((a, b2) => (a.answered - b2.answered) || (b2.day - a.day));
    for (const m of list) {
      const it = el('button', { class: 'item' + (m.read ? '' : ' unread'), style: { display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid rgba(255,255,255,.06)', cursor: 'pointer' }, onclick: () => { this.stack.push([this.app, this.sub]); this.sub = m.id; this.render(); } },
        el('div', { class: 'm' }, `${m.answered ? 'Answered · ' : ''}${m.at || ''}${m.day && m.day !== s.day ? ' · day ' + m.day : ''}`), el('div', { class: 'h' }, m.subject || '(no subject)'), el('div', { style: { color: 'var(--dim)', fontSize: '13px' } }, m.from || ''));
      b.append(it);
    }
  }
  mailItem(b, m) {
    if (!m) { this.sub = null; return this.app_mail(b); }
    const C = this.C; m.read = true;
    // the whole letter, in the sender's hand: written from the world at once, and in their own words when the model is there
    const L = this.L; const full = L ? L.writeOut(this.G, m) : m.body;
    const paper = el('div', { style: { lineHeight: '1.6', fontSize: '14.5px', whiteSpace: 'pre-wrap', fontFamily: m.kind === 'cable' ? 'ui-monospace,Menlo,monospace' : 'var(--serif)', background: m.kind === 'cable' ? 'rgba(240,232,200,.06)' : 'rgba(255,250,235,.04)', padding: '12px 14px', borderRadius: '6px', border: '1px solid rgba(255,255,255,.07)' } }, full || '');
    b.append(el('div', { class: 'm', style: { color: 'var(--dim)', fontSize: '12px' } }, `${m.from || ''} · ${m.at || ''}${m.penned ? ' · in their own words' : ''}`), el('div', { class: 'h', style: { fontFamily: 'var(--serif)', fontSize: '19px', margin: '4px 0 8px' } }, m.subject || ''), paper);
    if (L && !m.penned && !m.penning) L.pen(this.G, m).then((ok) => { if (ok && this.isOpen && this.app === 'mail' && this.sub === m.id) this.render(); });
    if (m.penning) b.append(el('p', { class: 'note' }, 'They are still writing…'));
    const opts = m.options?.length ? m.options : DEFAULT_OPTS[m.kind] || ['Acknowledge it'];
    if (m.answered) { b.append(el('p', { class: 'note', style: { marginTop: '12px', whiteSpace: 'pre-wrap' } }, `You answered: “${m.replyFull || m.reply || 'yes'}”.`)); return; }
    const row = el('div', { class: 'acts', style: { marginTop: '14px', display: 'flex', flexWrap: 'wrap', gap: '6px' } });
    opts.forEach((o, i) => row.append(el('button', { class: 'btn small', onclick: () => { this.answer(m, i, o); this.render(); } }, o)));
    b.append(row);
    // or write back yourself
    const ta = el('textarea', { rows: 5, placeholder: m.kind === 'cable' ? 'Write your reply to the mission…' : 'Write back in your own words…', style: { width: '100%', boxSizing: 'border-box', marginTop: '12px', font: '14px/1.5 var(--serif,Georgia,serif)', background: 'rgba(0,0,0,.25)', color: 'inherit', border: '1px solid rgba(255,255,255,.15)', borderRadius: '6px', padding: '8px' } });
    ta.addEventListener('keydown', (e) => e.stopPropagation());
    const send = el('button', { class: 'btn small primary', onclick: async () => { const t = ta.value.trim(); if (!t || !L) return; send.disabled = true; send.textContent = 'Sealed and sent'; const p = L.writeBack(this.G, m, t); bus.emit('sfx', 'send'); if (this.C.unread() === 0) this.C.done('mail'); this.render(); await p; } }, m.kind === 'cable' ? 'Send the reply' : 'Seal it and send');
    b.append(ta, el('div', { style: { marginTop: '6px' } }, send), el('p', { class: 'note' }, 'They read what you write, and they may write back.'));
  }
  answer(m, i, o) {
    const C = this.C, s = C.s;
    m.answered = true; m.reply = o;
    const realm = m.realm || Object.keys(REALMS).find(k => (m.from + ' ' + m.subject).includes(REALMS[k].replace(/^the /, '')));
    if (m.kind === 'note' && m.fromId != null) { if (i === 0) C.bumpRel(m.fromId, 5, 1); }
    else if (m.kind === 'press') {
      if (i === 0) { C.nudge('approval', 0.4, 0, 100); C.wire(`The President, on the ${s.bill.title}: “The House will do its job.”`, m.from?.split(',')[0] || 'The Wire'); }
      else if (i === 2) C.nudge('approval', -0.2, 0, 100);
      if (m.fromId != null) C.bumpRel(m.fromId, i === 0 ? 3 : i === 1 ? 1 : -3);
    } else if (m.kind === 'cable' && realm) { s.realms[realm] = clamp((s.realms[realm] || 0) + (i === 0 ? 2 : 1), -100, 100); }
    else if ((m.kind === 'home' || m.kind === 'homeback') && m.caseId) { import('../game/casework.js').then((cw) => { const r = cw.answerLetter(this.G, m, i); if (r) this.G.ui.toast(r); }); }
    else if (m.kind === 'home') { C.nudge('mood', 0.3); if (i === 1) C.nudge('approval', 0.2, 0, 100); }
    C.note(`Answered ${m.from}: “${o}”.`);
    bus.emit('sfx', 'send');
    if (C.unread() === 0) C.done('mail');
  }

  // ------------------------------------------------------------- calls: the whip by telephone
  app_calls(b) {
    const C = this.C, s = C.s, h = C.house;
    if (s.whip.result) { b.append(el('p', null, `The roll has been called: ${s.whip.result.aye} to ${s.whip.result.no}. Nobody is taking calls about it now.`)); return; }
    if (this.sub != null) return this.callScreen(b, this.sub);
    const c = h.count();
    b.append(el('p', { class: 'note', style: { margin: '0 0 8px' } }, `${c.aye} aye, ${c.no} no, ${c.und} open — ${c.need} carries it. A call is harder than a word in the hall.`));
    const rows = h.seats.map((st, i) => ({ st, i, v: h.vote(i) })).filter(x => x.st.id != null && x.v !== 'y');
    rows.sort((a, b2) => (a.v === 'u' ? 0 : 1) - (b2.v === 'u' ? 0 : 1) || h.lean[b2.i] - h.lean[a.i]);
    for (const { st, v } of rows) {
      const called = s.asked['call:' + st.id] || s.asked[st.id + ':done'];
      const r = C.rel(st.id)[0];
      b.append(el('div', { class: 'item', style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        el('div', { style: { flex: '1' } }, el('div', { class: 'h' }, st.name), el('div', { class: 'm' }, `${st.state} · ${v === 'n' ? 'against' : 'undecided'} · ${relWord(r).toLowerCase()}`)),
        el('button', { class: 'btn small', disabled: called ? true : null, onclick: () => { this.stack.push([this.app, this.sub]); this.sub = st.id; this.render(); } }, called ? 'Called' : 'Call')));
    }
    if (!rows.length) b.append(el('p', null, 'Every one of your named members is with you. The rest is the floor’s business.'));
  }
  async callScreen(b, id) {
    const C = this.C, p = C.person(id) || {}, odds = phoneOdds(this.G, id);
    const who = el('div', { class: 'h', style: { fontFamily: 'var(--serif)', fontSize: '22px', textAlign: 'center', marginTop: '18px' } }, p.name || 'Member');
    const st = el('div', { class: 'm', style: { textAlign: 'center', color: 'var(--dim)' } }, 'Ringing…');
    try { const o = this.G.origins?.originOf?.(this.G, p.name || ''); if (o) b.append(el('div', { class: 'm', style: { textAlign: 'center', fontSize: '12px', opacity: 0.75 } }, o.line)); } catch (e) { }
    const line = el('div', { style: { fontFamily: 'var(--serif)', fontSize: '16px', lineHeight: '1.5', margin: '18px 4px', minHeight: '48px' } });
    const row = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } });
    b.append(who, st, line, row);
    bus.emit('sfx', 'ring');
    await sleep(1100);
    if (!this.isOpen || this.sub !== id) return;
    st.textContent = `${p.state || ''} · on the line`;
    line.textContent = p.lines?.say ? `“${p.lines.say}”` : '“' + (this.G?.address || 'sir') + '.”';
    const ask = [['party', `It is a good bill, and it is ${lastName(C.s.bill.sponsor || '')}’s.`], ['place', `${p.lines?.town || p.state} needs it.`], ['trade', 'Name what you need.']];
    for (const [k, t] of ask) row.append(el('button', { class: 'btn small', onclick: () => {
      row.querySelectorAll('button').forEach(x => x.disabled = true);
      const r = phoneWhip(this.G, id, k); line.textContent = `“${r.line}”`; st.textContent = r.ok ? 'Coming over' : 'Not yet';
      bus.emit('sfx', r.ok ? 'chime' : 'hangup');
      row.append(el('button', { class: 'btn small primary', onclick: () => this.back() }, 'Hang up'));
    } }, `${t}  · ${oddsWord(odds[k])}`));
    row.append(el('button', { class: 'btn small', onclick: () => { this.C.s.asked['call:' + id] = 1; this.back(); } }, 'Never mind'));
  }

  // ------------------------------------------------------------- the papers, the public, the journal, the statutes
  app_wire(b) {
    const s = this.C.s, seed = this.G.seed;
    for (const w of s.wire.slice(0, 40)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${w.paper} · day ${w.d}${w.at ? ', ' + w.at : ''}`), el('div', { class: 'h' }, w.h)));
    for (const w of (seed.wire || [])) for (const h of (w.heads || []).slice(0, 4)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${h.paper.replace(/^the /, 'The ')} · day ${w.d}`), el('div', { class: 'h' }, h.h)));
  }
  app_vox(b) {
    const C = this.C, seed = this.G.seed;
    // live: the feed as it moves. Likes, dislikes, reposts and answers come in all day
    const G = this.G, M = G.minds, ta = el('textarea', { placeholder: 'Say something to the country…', maxlength: '280', 'aria-label': 'Post to Vox' });
    b.append(ta, el('div', { class: 'acts', style: { display: 'flex', gap: '6px', margin: '6px 0 10px' } }, el('button', { class: 'btn small primary', onclick: () => { const t = ta.value.trim(); if (!t || !M) return; M.post(null, t, 'you'); if (C.s.running && C.s.camp) C.s.camp.posts++; C.note(`You posted on Vox: \u201c${t.slice(0, 100)}\u201d`); this.render(); } }, 'Post'), el('span', { class: 'm', style: { alignSelf: 'center', color: 'var(--dim)', fontSize: '12px' } }, `${Math.round(C.s.followers || 0).toLocaleString()} follow you`)));
    // JAP-89: your permanent standing Vox account. The handle is locked in once; the display name can change any time.
    try {
      const PG = G.pop || null; const acc = G.population?.playerVox?.();
      if (acc) {
        const card = el('div', { class: 'item', style: { margin: '0 0 8px' } });
        card.append(el('div', { class: 'm' }, 'Your standing Vox account'), el('div', { class: 'h' }, `${acc.displayName} · ${acc.handle}${acc.locked ? '' : ' · not locked in yet'}`));
        const dn = el('input', { type: 'text', value: acc.displayName, maxlength: '40', 'aria-label': 'Display name', style: { flex: '1', minWidth: '90px' } });
        const row = el('form', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } });
        row.append(dn);
        let hd = null;
        if (!acc.locked) { hd = el('input', { type: 'text', value: acc.handle, maxlength: '25', 'aria-label': 'Handle', style: { flex: '1', minWidth: '90px' } }); row.append(hd); }
        const msg = el('div', { class: 'm' });
        row.append(el('button', { class: 'btn small primary', type: 'submit' }, acc.locked ? 'Save display name' : 'Lock in my account'));
        row.onsubmit = (e) => { e.preventDefault(); const r = G.population.setPlayerVox({ displayName: dn.value, handle: hd ? hd.value : undefined }); if (!r.ok) { msg.textContent = r.why; return; } this.render(); };
        card.append(row, msg); b.append(card);
      }
    } catch (e) { console.warn('vox account', e); }
    const nameOf = (id, mine) => (mine || id === 0 ? (() => { const a = G.career?.s?.voxAccount; return a ? `${a.displayName} ${a.handle}` : 'You'; })() : (() => { const p = C.person(id); return p ? (p.handle ? '@' + String(p.handle).replace(/^@+/, '') : p.name) : 'A voter'; })());
    const count = (n, sym, on) => el('span', { style: { color: on ? 'var(--gold2)' : 'var(--dim)', marginRight: '10px', fontSize: '12.5px' } }, `${sym} ${n || 0}`);
    const small = (t, fn, on) => el('button', { class: 'btn small' + (on ? ' primary' : ''), style: { padding: '3px 8px', fontSize: '12px' }, onclick: fn }, t);
    for (const v of (C.s.vox || []).filter((x) => x.id).slice(0, 40)) {
      const open = this._voxOpen === v.id, you = v.you || {};
      const rep = v.repostOf ? el('div', { class: 'm', style: { color: 'var(--dim)' } }, `\u27f2 reposted from ${nameOf(v.repostBy, v.repostBy === 0)}`) : null;
      const box = el('div', { class: 'item' }, el('div', { class: 'm' }, `${nameOf(v.by, v.mine)} · day ${v.day}${v.at ? ', ' + v.at : ''}`), rep, el('div', null, v.t),
        el('div', { style: { margin: '4px 0' } }, count(v.likes, '\u2665', you.r === 'like'), count(v.dislikes, '\u2717', you.r === 'dislike'), count(v.reposts, '\u27f2', you.rp), count(v.replies.length, '\u275d')));
      if (!v.mine) box.append(el('div', { class: 'acts', style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } }, small('Like', () => { M.you(v, 'like'); this.render(); }, you.r === 'like'), small('Dislike', () => { M.you(v, 'dislike'); this.render(); }, you.r === 'dislike'), small(you.rp ? 'Reposted' : 'Repost', () => { M.you(v, 'repost'); this.render(); }, you.rp), small(open ? 'Hide' : `Answer${v.replies.length ? ' · ' + v.replies.length : ''}`, () => { this._voxOpen = open ? null : v.id; this.render(); })));
      else box.append(el('div', { class: 'acts' }, small(open ? 'Hide' : `Answers${v.replies.length ? ' · ' + v.replies.length : ''}`, () => { this._voxOpen = open ? null : v.id; this.render(); })));
      const shown = open ? v.replies.slice(-20) : v.replies.slice(-2);
      for (const q of shown) { const qy = q.you || {}, qi = v.replies.indexOf(q), ans = this._voxQ === `${v.id}:${qi}`;
        const row = el('div', { style: { borderLeft: '2px solid rgba(201,164,92,.4)', padding: '3px 8px', margin: '4px 0 0 6px', fontSize: '13.5px' } }, el('div', { class: 'm' }, `${nameOf(q.by, q.mine)} · ${q.at || ''}${q.live ? ' · live' : ''}`), q.t,
          el('div', { style: { display: 'flex', alignItems: 'center', gap: '3px', flexWrap: 'wrap', marginTop: '2px' } }, count(q.likes, '\u2665', qy.r === 'like'), count(q.dislikes, '\u2717', qy.r === 'dislike'), count(q.reposts, '\u27f2', qy.rp),
            ...(q.mine || !q.by ? [] : [small('Like', () => { M.youReply(v, q, 'like'); this.render(); }, qy.r === 'like'), small('Dislike', () => { M.youReply(v, q, 'dislike'); this.render(); }, qy.r === 'dislike'), small(qy.rp ? 'Reposted' : 'Repost', () => { M.youReply(v, q, 'repost'); this.render(); }, qy.rp), small(ans ? 'Hide' : 'Answer', () => { this._voxQ = ans ? null : `${v.id}:${qi}`; this._voxOpen = v.id; this.render(); })])));
        if (ans) { const inp = el('input', { type: 'text', maxlength: '260', placeholder: `Answer ${nameOf(q.by)}…`, 'aria-label': 'Answer this reply', style: { flex: '1', minWidth: '0', padding: '5px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.2)', background: 'rgba(0,0,0,.35)', color: 'var(--text)' } }); inp.addEventListener('keydown', (e) => e.stopPropagation());
          row.append(el('form', { style: { display: 'flex', gap: '6px', marginTop: '4px' }, onsubmit: (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; this._voxQ = null; M.youReply(v, q, 'reply', t); this.render(); } }, inp, el('button', { class: 'btn small primary', type: 'submit' }, 'Send'))); setTimeout(() => inp.focus(), 0); }
        box.append(row); }
      if (open) { const inp = el('input', { type: 'text', maxlength: '280', placeholder: 'Your answer…', 'aria-label': 'Answer on Vox', style: { flex: '1', minWidth: '0', padding: '6px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.2)', background: 'rgba(0,0,0,.35)', color: 'var(--text)' } }); inp.addEventListener('keydown', (e) => e.stopPropagation()); box.append(el('form', { style: { display: 'flex', gap: '6px', marginTop: '6px' }, onsubmit: (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; M.you(v, 'reply', t); this.render(); } }, inp, el('button', { class: 'btn small primary', type: 'submit' }, 'Answer'))); }
      b.append(box);
    }
    if ((C.s.vox || []).length) b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Earlier'));
    for (const v of (seed.vox || []).slice(0, 30)) {
      const p = C.person(v.by);
      b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${p ? '@' + (p.handle || p.name) : 'A voter'} · day ${v.day}${v.at ? ', ' + v.at : ''}`), el('div', null, v.t)));
    }
    for (const f of (seed.feed || []).filter(f => f.kind === 'news').slice(0, 12)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, f.at || ''), el('div', null, f.t.replace(/#{2,}\s*/g, ''))));
  }
  app_journal(b) {
    const s = this.C.s, seed = this.G.seed;
    const ta = el('textarea', { placeholder: 'Write tonight\u2019s entry\u2026', maxlength: '600', 'aria-label': 'Write in your journal' });
    b.append(ta, el('div', { class: 'acts', style: { margin: '6px 0 10px' } }, el('button', { class: 'btn small primary', onclick: () => { const t = ta.value.trim(); if (!t) return; this.C.note(t); this.render(); } }, 'Write it down')));
    if (!s.journal.length && !(seed.journal || []).length) b.append(el('p', { class: 'note' }, 'Nothing written yet. Each evening the day is set down here on its own; write your own entry above whenever you like.'));
    for (const j of s.journal.slice(0, 60)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${j.day}${j.at ? ' · ' + j.at : ''}`), el('div', null, j.t)));
    for (const j of (seed.journal || [])) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${j.day}`), el('div', null, j.t)));
    if ((seed.annals || []).length) {
      b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'The annals'));
      for (const a of seed.annals) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${a.d}`), el('div', { style: { fontFamily: 'var(--serif)' } }, a.t)));
    }
  }
  // the day, hour by hour: what is fixed, what is open, and what is done
  app_schedule(b) {
    const G = this.G, s = this.C.s, now = ((G.clock.minute % 1440) + 1440) % 1440, hr = (h) => fmtTime(Math.round(h * 60));
    const rows = [];
    const g = (k) => s.goals.find((x) => x.key === k);
    if (g('desk')) rows.push({ h: 8, span: 'any time', t: g('desk').t, done: g('desk').done, where: 'Your office' });
    if (g('cabinet')) rows.push({ h: 8.5, span: 'any time before the vote', t: 'Convene the cabinet', done: g('cabinet').done, where: 'The Cabinet Room' });
    if (g('press')) rows.push({ h: 9, span: '9:00 am – 8:00 pm, not during the vote', t: 'Take questions in the Press Room', done: g('press').done, where: 'The Press Room' });
    if (g('mail')) rows.push({ h: 9.5, span: 'any time', t: `Clear your inbox (${this.C.unread()} waiting)`, done: g('mail').done, where: 'Your phone' });
    // everything else on today's list, as the diary in the Staff Room has it (the vote and the trip have their own rows)
    const roomName = (k) => (k ? G.B?.rooms?.find((r) => r.key === k)?.name || '' : '');
    s.goals.filter((x) => !['desk', 'cabinet', 'press', 'mail', 'vote', 'svote', 'visit', 'esopus'].includes(x.key)).forEach((x, i) => rows.push({ h: 10 + i * 0.01, span: 'any time', t: x.t, done: x.done, where: roomName(x.room) }));
    // the sittings and committees of the day ahead, as the morning card has them, and whether you are on your way to each
    const ahead = this._ahead?.day === s.day ? this._ahead.list : null;
    if (!ahead && !this._aheadP) this._aheadP = import('../game/week.js').then((m) => m.dayAhead(G)).then((list) => { this._ahead = { day: s.day, list }; }).catch(() => { this._ahead = { day: s.day, list: [] }; }).finally(() => { this._aheadP = null; if (b.isConnected) this.render(); });
    const att = s.attend?.day === s.day ? s.attend.list : [], going = (x) => att.some((a) => a.room === x.room && a.h === x.h);
    for (const x of ahead || []) if (!/votes on/.test(x.t) && !(x.room === 'cabinet' && g('cabinet'))) rows.push({ h: x.h, fixed: true, span: hr(x.h), t: x.t + (x.yours ? ' (your committee)' : ''), where: x.room === 'committee' ? 'The Committee Room' : roomName(x.room), sitting: x, going: going(x) });
    for (const e of s.events) rows.push({ ev: e, fixed: true, h: e.hour ?? 12, span: hr(e.hour ?? 12), t: e.t, sub: e.d, done: e.state === 'done', missed: e.state === 'missed', where: e.room === 'district' ? 'Esopus, by the River Road' : e.room === 'exec' ? 'Your office' : '' , by: e.by });
    if (s.bill) rows.push({ fixed: true, h: s.bill.voteHour, span: hr(s.bill.voteHour), t: `The House votes on the ${s.bill.title}`, sub: s.whip.result ? `It ${s.whip.result.passed ? 'passed' : 'failed'}, ${s.whip.result.aye} to ${s.whip.result.no}.` : 'Members take their seats from half past four.', done: !!s.whip.result, where: 'The House Floor' });
    if (s.election) { const left = s.election.day - s.day; if (left <= 14) rows.push({ fixed: left === 0, h: left === 0 ? 20 : 23, span: left === 0 ? 'tonight' : `in ${left} day${left === 1 ? '' : 's'}`, t: `Election${s.running ? ': you stand for ' + ({ sov: 'the chair', house: 'the House', senate: 'the Senate', gov: 'governor' }[s.running.office]) : ''}`, sub: 'Every office is decided. File and campaign from H \u2192 Career.' }); }
    rows.push({ h: 22, span: hr(22), t: 'The day ends', sub: 'Or earlier, when you go to bed at the Residence.', where: '' });
    // what each thing is about, and what turns on it
    const whip = this.C.house.count ? this.C.house.count() : null, act = s.desk[0], seed = G.seed;
    const ctx = {
      desk: act ? [`The ${act.title} has passed both chambers${act.house ? ` (House ${act.house[0]}–${act.house[1]}${act.senate ? `, Senate ${act.senate[0]}–${act.senate[1]}` : ''})` : ''} and waits for your signature.`, act.clauses?.length ? 'It provides: ' + act.clauses.join('; ') + '.' : '', act.note || '', 'Sign it and it is law. Veto it and it goes back; its sponsors will remember either way.'] : ['Nothing is waiting for your signature.'],
      cabinet: ['Your staff sit with you and you settle the day in turn: the phones before the vote, the grain reserve, how to receive the delegation, whether cameras come to the river.', 'Each choice moves bread, the treasury, your approval or a foreign realm, and each stops being available once its hour has passed.'],
      press: [`The reporters put questions about the ${s.bill?.title || 'bill'} and the day's troubles. Anything you promise there is written in your journal.`, 'A promise kept raises approval and standing; a promise broken costs both.'],
      mail: [`${this.C.unread()} letters, cables and notes are waiting. ${s.mail.filter((m) => !m.answered).slice(0, 3).map((m) => m.from).filter(Boolean).join(', ') || ''}`.trim(), 'Each answer moves how the sender feels about you; cables from the realms move relations.'],
    };
    for (const r of rows) {
      const k = /desk/.test(r.t) ? 'desk' : /cabinet/i.test(r.t) ? 'cabinet' : /Press Room/.test(r.t) ? 'press' : /inbox/.test(r.t) ? 'mail' : null;
      if (k) r.ctx = ctx[k].filter(Boolean);
    }
    for (const r of rows) if (r.fixed && !r.ctx && /House votes/.test(r.t)) {
      const b2 = s.bill; r.ctx = [b2.why || '', b2.clauses?.length ? 'It provides: ' + b2.clauses.join('; ') + '.' : '', `${b2.sponsor ? 'Sponsor: ' + b2.sponsor + (b2.state ? ' of ' + b2.state : '') + '. ' : ''}${b2.stakes ? 'Stakes: ' + b2.stakes + '.' : ''}`, whip && !s.whip.result ? `The count now: ${whip.aye} aye, ${whip.no} no, ${whip.und ?? whip.maybe ?? ''} undecided of ${seed.seats?.total || ''}. Talk to members before the roll is called to move it.`.replace(/, +undecided of +\./, '.') : '', 'If it carries, your approval rises and its sponsor warms to you. If it fails, both fall.'].filter(Boolean);
    }
    for (const r of rows) if (r.fixed && !r.ctx) r.ctx = [r.sub || '', /Travel/.test(r.t) ? 'Drive the River Road to Esopus (or have the car brought round from the phone). Knock on the doors along Elm Street and hear what the storm took. Going raises approval at home; staying away is noticed.' : /delegation/i.test(r.t) ? 'They come to your office with a letter and an ask. You can give, hold firm or send them away; the realm\u2019s relation, the price of bread and the mood of the country all move with the answer.' : ''].filter(Boolean);
    rows.sort((a, c) => a.h - c.h);
    b.append(el('p', { class: 'note', style: { margin: '0 0 8px' } }, `Day ${s.day} · it is ${fmtTime(now)}.`));
    for (const r of rows) {
      const late = !r.done && r.fixed && r.h * 60 + 60 < now;
      b.append(el('div', { class: 'item', style: { opacity: r.done ? '0.6' : '1' } },
        el('div', { class: 'm' }, `${r.span}${r.where ? ' · ' + r.where : ''}${r.by ? ' · ' + r.by : ''}`),
        el('div', { class: 'h', style: { textDecoration: r.done ? 'line-through' : 'none' } }, r.t),
        r.sub && !r.ctx ? el('div', null, r.sub) : null,
        r.ctx?.length ? el('details', { style: { margin: '4px 0' } }, el('summary', { style: { cursor: 'pointer', color: 'var(--gold2)', fontSize: '13px' } }, 'What this is about'), ...r.ctx.map((t) => el('p', { style: { margin: '6px 0 0', fontSize: '14px', lineHeight: '1.45' } }, t))) : null,
        el('div', { class: 'm', style: { color: r.done ? '#8fd19e' : r.missed || late ? '#f0a08c' : r.going ? 'var(--gold2)' : 'var(--dim)' } }, r.done ? 'Done' : r.missed ? 'Missed' : late ? 'The hour has passed' : r.sitting ? (r.going ? 'On your list: you will be brought there ten minutes before' : 'Not on your list: you can still walk in') : 'Open'),
        r.sitting && !late && r.h * 60 > now ? el('div', { class: 'acts' }, el('button', { class: 'btn small', onclick: () => {
          if (s.attend?.day !== s.day) s.attend = { day: s.day, list: [] };
          const L = s.attend.list, i = L.findIndex((a) => a.room === r.sitting.room && a.h === r.sitting.h);
          if (i >= 0) L.splice(i, 1); else L.push({ room: r.sitting.room, h: r.sitting.h, t: r.sitting.t });
          this.render();
        } }, r.going ? 'Take it off my list' : 'Bring me there')) : null,
        r.ev && r.ev.state === 'pending' && r.ev.key === 'reach' && G.isHead !== false ? el('div', { class: 'acts' }, el('button', { class: 'btn small', onclick: () => { G.director.early('reach', r.ev.realm || 'reach'); this.close(); } }, 'Send for them now')) : r.ev && r.ev.state === 'pending' && (r.ev.key === 'visit' || r.ev.key === 'esopus') ? el('div', { class: 'm' }, 'Go early if you like: the trip begins when you reach Esopus.') : null));
    }
    if ((s.hopper || []).length) {
      b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, 'Coming to the floor'));
      s.hopper.slice(0, 5).forEach((h, i) => b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, i === 0 ? 'Tomorrow' : `In ${i + 1} days`), el('div', { class: 'h' }, h.title), h.sponsor ? el('div', null, `Sponsor: ${h.sponsor}`) : null)));
    }
  }
  app_market(b) { marketView(this.G, b, () => this.render()); }
  app_economy(b) { economyView(this.G, b, () => this.render()); }
  app_travel(b) { import('../game/cities.js').then((m) => m.timetable(this.G, b, () => this.render())); }
  app_un(b) { import('../game/un_delegates.js').then((m) => m.renderUNPhoneApp(this.G, b, () => this.render())); }
  app_papers(b) { this.close?.(); import('./papers.js').then((m) => m.openPapers(this.G)); }
  app_ballot(b) { import('../game/folk.js').then((m) => m.ballotView(this.G, b, () => this.render())); }
  app_bets(b) { import('../game/betting.js').then((m) => m.bettingView(this.G, b, () => this.render())); }
  app_taxi(b) { import('../game/taxi.js').then((m) => m.taxiView(this.G, b, () => this.render())); }
  // JAP-81: the Stadium app (Speak Aloud, Chant, Cheer, Clap, live box feed, seats, Ad Auction, Ref Commission, Players, Jerseys, Open Court Pickup, Close)
  app_stadium(b) {
    import('../game/stadiumlife.js').then((m) => { if (this.app === 'stadium' && b.isConnected) { m.stadiumPanel(this.G, b, this); this._stadNav?.(true); } }).catch((e) => console.warn('stadium app', e));
  }
  // keyboard navigation inside the Stadium app: arrows move the golden ring, Enter presses
  _stadNav(reset) {
    const items = () => [...this.el.querySelectorAll('[data-stadnav]')].filter((e) => e.offsetParent !== null);
    if (reset) { this._stadIdx = 0; }
    const paint = () => { const L = items(); L.forEach((e, i) => e.classList.toggle('stadfocus', i === this._stadIdx)); const c = L[this._stadIdx]; if (c) { try { c.focus({ preventScroll: true }); } catch (x) {} c.scrollIntoView({ block: 'nearest' }); } };
    if (!this._stadKeys) {
      this._stadKeys = (e) => {
        if (!this.isOpen || this.app !== 'stadium') return;
        const a = document.activeElement, typing = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
        const L = items(); if (!L.length) return;
        if (typing && e.key !== 'Escape') return;
        const k = e.key;
        if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowLeft') {
          e.preventDefault(); e.stopPropagation();
          const d = (k === 'ArrowDown' || k === 'ArrowRight') ? 1 : -1;
          this._stadIdx = ((this._stadIdx | 0) + d + L.length) % L.length; paint();
        } else if (k === 'Enter' && !typing) {
          e.preventDefault(); e.stopPropagation(); (L[this._stadIdx | 0] || L[0]).click();
        }
      };
      window.addEventListener('keydown', this._stadKeys, true);
      this._stadBack = () => { if (this.stack.length) this.back(); else { this.app = null; this.render(); } };
    }
    setTimeout(paint, 0);
  }
  app_league(b) {
    if (this._lgTimer) { clearInterval(this._lgTimer); this._lgTimer = null; }
    const host = document.createElement('div');
    b.append(host);
    let pongRefresh = null, api = null;
    import('./leagues_ui.js').then((m) => {
      if (!host.isConnected || this.app !== 'league') return;
      api = m.multiLeagueView(this.G, host, (fn) => { pongRefresh = fn; });
    }).catch((e) => console.warn('leagues_ui', e));
    // Only auto-refresh when viewing live Pong and user is not interacting with a control
    this._lgTimer = setInterval(() => {
      if (!document.body.contains(host) || !this.isOpen || this.app !== 'league') { clearInterval(this._lgTimer); this._lgTimer = null; return; }
      if (api?.getSport?.() !== 'pong' || this._busyControl()) return;
      pongRefresh?.();
    }, 3000);
  }
  app_polls(b) { import('./polls.js').then((m) => m.pollsView(this.G, b)); }
  app_corridor(b) { import('../game/statecraft.js').then((m) => m.corridorView(this.G, b)); }
  app_orgs(b) { import('../game/interests.js').then((m) => m.page(this.G, b)).catch((e) => { console.warn('interests', e); import('./ticker.js').then((m) => m.orgsView(this.G, b)); }); }
  app_work(b) { import('../game/whoever.js').then((m) => m.jobsBoard(this.G, b, () => this.render())); }
  // the house on the canal (its own key: 'home' is the phone's own front page)
  app_household(b) { import('../game/household.js').then((m) => m.houseView(this.G, b, () => this.render())); }
  app_craft(b) { import('../game/craft.js').then((m) => m.bookView(this.G, b, () => this.render())); }
  app_diplomacy(b) { import('../game/diplomacy.js').then((m) => m.diplomacyView(this.G, b, () => this.render())); }
  // the lore box: what the country tells about itself, as the record holds it
  // the colleges' terms: what is taught at each hour, the syllabus for the term, your notebook and the term reports
  app_classes(b) {
    const G = this.G, s = this.C.s, again = () => { if (this.app === 'classes') this.render(); };
    Promise.all([import('../game/terms.js'), import('../game/college.js')]).then(([TM, CL]) => {
      const T = TM.termOf(s.day), dt = dateOf(s.day), mins = ((G.clock.minute % 1440) + 1440) % 1440;
      const head = (t) => b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t));
      b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${T.name.charAt(0).toUpperCase() + T.name.slice(1)}, ${T.year}`), el('div', { class: 'm' }, `Week ${T.week} of ${T.weeks}. Lectures on weekdays at 9, 10, 11, 1 and 2. Go in at the hour and take any free chair, and you are in the lecture.`)));
      const open = (this._clsOpen ||= {});
      const block = (title, sub, inst, term, decideFn, where) => {
        head(title);
        if (!term) {
          b.append(el('div', { class: 'item' }, el('div', null, `${sub} has not posted this term\u2019s courses where you have seen them.`), el('div', { class: 'acts' },
            el('button', { class: 'btn small', onclick: (e) => { e.target.disabled = true; e.target.textContent = 'Asking\u2026'; decideFn().then(again, again); } }, 'Ask for the term\u2019s courses'))));
          return;
        }
        for (const c of term.courses) {
          const k = inst + ':' + c.id, W = c.weeks, wk = W?.[T.week - 1], a = term.att?.[c.id], now = dt.weekday !== 'Saturday' && dt.weekday !== 'Sunday' && Math.floor(mins / 60) === c.h;
          const card = el('div', { class: 'item' },
            el('div', { class: 'm', style: { color: now ? 'var(--gold2)' : 'var(--dim)' } }, `${TM.hourName(c.h)}, every weekday${now ? ' \u00b7 on now' : ''}${c.src === 'standing' ? ' \u00b7 the standing course' : ''}`),
            el('div', { class: 'h' }, c.title), el('div', null, c.blurb || ''),
            wk ? el('div', { class: 'm', style: { marginTop: '4px' } }, `This week: ${wk.t}${wk.d ? ` \u2014 ${wk.d}` : ''}`) : null,
            a?.sat ? el('div', { class: 'm', style: { color: '#8fd19e' } }, `You have sat in ${a.sat} time${a.sat > 1 ? 's' : ''}${a.asked ? `, ${a.right} of ${a.asked} right` : ''}`) : null);
          const acts = el('div', { class: 'acts' }, el('button', { class: 'btn small', onclick: (e) => {
            open[k] = !open[k]; if (open[k] && !c.weeks) { e.target.disabled = true; e.target.textContent = 'Writing it out\u2026'; TM.syllabus(G, where(), c).then(again, again); } else again();
          } }, open[k] ? 'Hide the syllabus' : 'The syllabus'));
          card.append(acts);
          if (open[k] && W) { const ol = el('ol', { style: { margin: '8px 0 0 18px', padding: 0, fontSize: '13px', lineHeight: '1.45' } });
            W.forEach((x, i) => ol.append(el('li', { style: { color: i + 1 === T.week ? 'var(--gold2)' : i + 1 < T.week ? 'var(--dim)' : '' } }, `${x.t}${x.d ? ` \u2014 ${x.d}` : ''}${a?.weeks?.includes(i + 1) ? ' \u2713' : ''}`))); card.append(ol); }
          b.append(card);
        }
      };
      const I = CL.instOf(G);
      block('The Military College, on the River Road', 'The College', 'college', TM.current(G, 'college'), () => TM.decide(G, I, { fg: true }), () => CL.instOf(G));
      b.append(el('div', { class: 'acts', style: { margin: '6px 2px' } }, el('button', { class: 'btn small', onclick: () => { const sp = G.director?.spots?.find((x) => x.kind === 'college'); if (sp) { G.waypoint = { x: sp.x, y: sp.y, z: sp.z, label: 'The Military College' }; G.ui.toast('Waypoint: the Hall of the Military College.'); } } }, 'Set a waypoint to the College')));
      for (const [key, t] of Object.entries(TM.termsOf(G))) if (key.startsWith('school') && t && t.key === T.key)
        block(t.name, t.name, key, t, () => Promise.resolve(t), () => ({ key, name: t.name, kind: 'school', standing: [], ctx: () => `You teach the upper class at ${t.name}: children of nine to twelve. Teach real, correct things, put simply. Plain text, no markdown.` }));
      const N = TM.notebook(G);
      head('Your notebook');
      if (!N.length) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, 'Nothing yet. What is chalked up in a lecture you sit through is copied in here.')));
      for (const n of N.slice(0, 24)) { const d = dateOf(n.d);
        b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${d.short} \u00b7 ${n.inst} \u00b7 ${n.course}${n.week ? `, week ${n.week}` : ''}${n.asked ? ` \u00b7 ${n.right} of ${n.asked} right` : ''}`),
          el('div', { class: 'h' }, n.t), el('ul', { style: { margin: '4px 0 0 18px', padding: 0, fontFamily: 'var(--serif)', fontSize: '14px', lineHeight: '1.45' } }, ...(n.board || []).map((x) => el('li', null, x))))); }
      const R = s.termReports || [];
      if (R.length) { head('Term reports'); for (const r of R.slice(0, 8)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${r.key.replace(':', ', the ')} term \u00b7 ${r.inst}`), ...r.lines.map((x) => el('div', null, x)))); }
      const sf = el('div', { 'data-schoolfin-host': '1' }); b.append(sf); import('../game/school_finance.js').then((m) => m.mountFinance(G, sf)).catch((e) => console.warn('school finance', e));
    }).catch((e) => { b.append(el('div', { class: 'item' }, 'The timetable could not be read.')); console.warn(e); });
  }
  app_worldsport(b) { import('../game/worldsports.js').then((m) => m.worldSportsView(this.G, b, () => this.render())); }
  app_lore(b) {
    try { this.G.lore?.sections?.(b); } catch (e) { console.warn('lore app', e); }
    const seed = this.G.seed, L = seed.lore || {}, s = this.C.s;
    const head = (t) => b.append(el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t));
    const item = (m, t) => b.append(el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, el('div', { style: { fontFamily: 'var(--serif)' } }, t)));
    let any = false;
    if (L.note) { item(null, L.note); any = true; }
    if ((L.greatest || []).length) { head('The greatest'); for (const t of L.greatest) item(null, typeof t === 'string' ? t : `${t.rank ? t.rank + '. ' : ''}${t.name}${t.note ? ' \u2014 ' + t.note : ''}`); any = true; }
    if ((L.public || []).length) { head('What is said in public'); for (const l of L.public) item(l.d != null ? `Day ${l.d}` : null, l.t); any = true; }
    if ((L.tales || []).length) { head('Tales of the Consular Rite'); for (const t of L.tales) item(null, t); any = true; }
    if ((L.rite || []).length) { head('The precepts kept at the bronze'); for (const c of L.rite) item(c.by ? `Given by ${c.by}` : null, c.t); any = true; }
    if ((L.history || []).length) { head('Earlier Congresses'); for (const h of L.history) item(`${h.c != null ? 'Congress ' + h.c : ''}${h.who ? ' · ' + h.who : ''}`, h.act); any = true; }
    if ((seed.dynasty || []).length) { head('The house'); for (const t of seed.dynasty) item(null, t); any = true; }
    const found = (seed.relics || []).filter((r, i) => s.relics.includes(i));
    head(`Relics you have read (${found.length} of ${(seed.relics || []).length})`);
    for (const r of found) item(r.t, r.d);
    if (!found.length) b.append(el('p', { class: 'note' }, 'None yet. They are in the cases in the Statuary Corridor and the rooms off it.'));
    if (!any) b.append(el('p', { class: 'note' }, 'This country has no lore yet. It builds from what is done and remembered.'));
  }
  app_record(b) {
    const s = this.C.s, seed = this.G.seed;
    b.append(spqrSeal(this.G));
    const mine = actsOf(s.statute), all = [...mine, ...(seed.lastActs || []).map(a => ({ title: a.title, day: a.day, fate: a.signed ? 'signed' : 'vetoed' })), ...(seed.statute || [])];
    b.append(el('p', { class: 'note', style: { margin: '0 0 8px' } }, `${(seed.lawCount || 0) + mine.filter(x => x.fate === 'signed').length} laws carry your signature.`));
    for (const a of all.slice(0, 60)) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${a.day}${a.aye != null ? ` · ${a.aye}–${a.no}` : ''}`), el('div', { class: 'h' }, a.title), el('div', { style: { color: /veto|reject|fail|not/.test(a.fate || '') ? '#f0a08c' : '#8fd19e', fontSize: '13px' } }, a.fate || ''), a.text ? billFold(this.G, { title: a.title, day: a.day, ...a.text }, { small: true, dark: true, label: 'Read it as written' }) : null));
  }

  // ------------------------------------------------------------- the map
  // Giving: its own app. Campaigns (your own first), the treasury, schools, the Hospitals' Fund and the charities
  app_give(b) { import('../game/giving.js').then((m) => { if (!b.isConnected) return; const draw = () => { const top = b.scrollTop; b.replaceChildren(...m.givingBlock(this.G, draw)); b.scrollTop = top; }; draw(); }).catch((e) => console.warn('giving', e)); }
  app_exec(b) { import('./executive.js').then((m) => { if (b.isConnected) m.executiveView(this.G, b, this); }).catch((e) => console.warn('executive', e)); }
  app_gov(b) { this.close(); import('../game/offices.js').then((m) => m.govCard(this.G)); }
  app_atlas(b) { this.close(); import('./atlas.js').then((m) => m.openAtlas(this.G)); }

  app_map(b) {
    const G = this.G;
    b.append(spqrSeal(G));
    const cv = el('canvas', { width: 700, height: 700, style: { width: '100%', aspectRatio: '1', borderRadius: '14px', background: '#0a0d12', touchAction: 'none', cursor: 'crosshair' }, 'aria-label': 'Map of the capital and Esopus' });
    const view = this.mapView || (this.mapView = { cx: G.player.body.pos.x, cz: G.player.body.pos.z, scale: 0.9 });
    view.cx = G.player.body.pos.x; view.cz = G.player.body.pos.z;
    const draw = () => drawWorld(G, cv, view);
    const zoom = (k) => { view.scale = clamp(view.scale * k, 0.18, 4); draw(); };
    const row = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '8px 0' } },
      el('button', { class: 'btn small', onclick: () => zoom(1.4) }, 'Closer'), el('button', { class: 'btn small', onclick: () => zoom(1 / 1.4) }, 'Wider'),
      el('button', { class: 'btn small', onclick: () => { Object.assign(view, { cx: 545, cz: 0, scale: 0.36 }); draw(); } }, 'Everything'),
      el('button', { class: 'btn small', onclick: () => { G.waypoint = null; draw(); } }, 'Clear waypoint'));
    const places = [['The Capitol', 0, 0], ['The Academy', -180, 0], ['The Residence', 231, -31], ['The Situation Room (through the Engine)', -42, -20], ['The Cannon Building', -10, 159], ['Esopus', 990, -30]];
    const row2 = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
    for (const [n, x, z] of places) row2.append(el('button', { class: 'btn small', onclick: () => { G.waypoint = { x, z, y: 0.2, label: n }; Object.assign(view, { cx: x, cz: z }); draw(); bus.emit('sfx', 'tick'); } }, n));
    b.append(cv, row, el('div', { class: 'm', style: { color: 'var(--dim)', fontSize: '12px', margin: '2px 2px 6px' } }, 'Tap the map to set a waypoint. Drag to look around.'), row2);
    // drag to pan, tap to mark
    let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; const r = cv.getBoundingClientRect(), k = cv.width / r.width / view.scale; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); view.cx -= dx * k; view.cz -= dy * k; drag.x = e.clientX; drag.y = e.clientY; draw(); });
    cv.addEventListener('pointerup', (e) => { if (drag && drag.moved < 6) { const w = worldPick(cv, view, e); G.waypoint = { x: w.x, z: w.z, y: 0.2, label: 'Your waypoint' }; draw(); bus.emit('sfx', 'tick'); } drag = null; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    draw();
  }

  // ------------------------------------------------------------- the car service
  app_car(b) {
    const G = this.G, car = G.car, pp = G.player.body.pos, d = car.body.pos.distanceTo(pp);
    b.append(el('p', { class: 'note', style: { margin: '0 0 10px' } }, car.driving ? 'You are driving.' : d < 8 ? 'The car is right here.' : `The car is ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'} away.`));
    const col = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
    if (!car.driving) col.append(el('button', { class: 'btn', onclick: () => { const o = G.bringCar(); this.close(); G.ui.toast(o ? 'Your driver brings the car round.' : 'The car is on its way.'); G.waypoint = { x: car.body.pos.x, z: car.body.pos.z, y: car.body.pos.y, label: 'The state car' }; } }, 'Have the car brought round'));
    const dests = [
      ['Ride to Esopus', 'Esopus, by the Town Hall', { x: 952, y: 0.15, z: -8.6, yaw: Math.PI / 2 }, { x: 956, y: 0.2, z: -3.4, yaw: Math.PI / 2 }],
      ['Ride to the Capitol', 'the East Plaza', { x: 59.6, y: 0.15, z: 30.4, yaw: -Math.PI / 2 }, G.city.carSpawn],
      ['Ride home to the Residence', 'the Residence', { x: 229, y: 0.15, z: -12.5, yaw: Math.PI }, G.city.carHome],
      ['Ride to the Cannon Building', 'the Cannon Building', { x: 1, y: 0.15, z: 137.5, yaw: 0 }, { x: 14, y: 0.2, z: 130.5, yaw: Math.PI / 2 }],
      ['Ride to the Military Academy', 'the Military College gate', { x: 615, y: 0.15, z: -51.5, yaw: Math.PI }, { x: 618.2, y: 0.2, z: -44.0, yaw: Math.PI }],
      ['Ride straight to the Commander-in-Chief\u2019s Office', 'the Commander-in-Chief\u2019s Office (Military College)', { x: G.city.collegeOfficeEntry?.x ?? 672.4, y: G.city.collegeOfficeEntry?.y ?? 0.15, z: G.city.collegeOfficeEntry?.z ?? -146.6, yaw: Math.PI }, { x: 674.8, y: 0.2, z: -138.6, yaw: Math.PI }],
      ...(G.city?.collegeStadBoard ? [['Ride to the Academy Field', 'The Collegiate Stadium (Military College field)', { x: 615, y: 0.15, z: -243.5, yaw: Math.PI }, { x: 619.5, y: 0.2, z: -239.5, yaw: Math.PI }]] : []),
      ...(G.city?.airAcademy ? [['Ride to the Air Force Academy', 'The Air Force Academy gate', { x: 773, y: 0.15, z: -334, yaw: Math.PI }, { x: 777.5, y: 0.2, z: -330, yaw: Math.PI }], ['Ride to the Air Force Academy Stadium', 'The Aviators\u2019 home field', { x: 720, y: 0.15, z: -384, yaw: -Math.PI / 2 }, { x: 724, y: 0.2, z: -380, yaw: -Math.PI / 2 }]] : []),
      ...(G.city?.intelHQ ? [['Ride to the Bureau of State Intelligence', 'The Bureau\u2019s headquarters, west of the Military College', { x: 450, y: 0.15, z: -133, yaw: Math.PI }, { x: 454.5, y: 0.2, z: -129, yaw: Math.PI }]] : []),
      ...(G.city?.navalStadBoard ? [['Ride to the Naval Academy Stadium', 'The Naval Academy Stadium', { x: 822, y: 0.15, z: -237.5, yaw: Math.PI }, { x: 826.5, y: 0.2, z: -233.5, yaw: Math.PI }]] : []),
      ...(G.city?.naval?.gate ? [
        ['Ride to the Naval Academy', 'the Naval Academy gate', { x: G.city.naval.gate.x, y: 0.15, z: G.city.naval.gate.z + 6, yaw: Math.PI }, { x: G.city.naval.gate.x + 3.2, y: 0.2, z: G.city.naval.gate.z + 12, yaw: Math.PI }],
        ['Ride straight to the Supreme Admiral\u2019s Office', 'the Supreme Admiral\u2019s Office (Naval Academy)', { x: G.city.navalOfficeDoor?.x ?? 780.0, y: G.city.navalOfficeDoor?.y ?? 0.15, z: G.city.navalOfficeDoor?.z ?? -158.6, yaw: Math.PI }, { x: G.city.naval.gate.x + 3.2, y: 0.2, z: G.city.naval.gate.z + 12, yaw: Math.PI }],
      ] : []),
      ...((G.city?.unHq || G.city?.unHQ || G.city?.un) ? [['Ride to the United Nations', 'United Nations Headquarters', { x: (G.city.unHq || G.city.unHQ || G.city.un).gate?.x ?? 250, y: 0.15, z: ((G.city.unHq || G.city.unHQ || G.city.un).gate?.z ?? -100) + 6, yaw: Math.PI }, { x: ((G.city.unHq || G.city.unHQ || G.city.un).gate?.x ?? 250) + 3.4, y: 0.2, z: ((G.city.unHq || G.city.unHQ || G.city.un).gate?.z ?? -100) + 12, yaw: Math.PI }]] : []),
      ...(G.city?.fort ? [['Ride to Fort Steadfast', 'the main gate of Fort Steadfast', { x: G.city.fort.gate.x, y: 0.15, z: G.city.fort.gate.z - 8, yaw: 0 }, { x: G.city.fort.gate.x + 3.2, y: 0.2, z: G.city.fort.gate.z - 14, yaw: 0 }]] : []),
      ...(G.city?.airfield ? [['Ride to Republic Airfield (FVII7 · Wraith · Phantom)', 'Republic Airfield apron', { x: 716, y: 0.15, z: -462, yaw: Math.PI }, { x: 722, y: 0.2, z: -456, yaw: Math.PI }]] : []),   // MARS
      ...(G.city?.navalCombatDock ? [['Ride to Esopus Wharf (Naval Combat)', 'Esopus Wharf Naval Command', { x: 1068, y: 0.15, z: 11.5, yaw: Math.PI / 2 }, { x: 1060, y: 0.2, z: 10, yaw: Math.PI / 2 }]] : []),   // MARS
      ...(G.city?.stadium?.gate ? [['Ride to the Pong Stadium', 'Kings Bend Ground (Pong Stadium)', { x: G.city.stadium.gate.x + 1.5, y: 0.15, z: G.city.stadium.gate.z, yaw: Math.PI / 2 }, { x: G.city.stadium.gate.x + 4.5, y: 0.2, z: G.city.stadium.gate.z, yaw: Math.PI / 2 }]] : []),
    ];
    for (const [t, where, to, carAt, spotKind] of dests) col.append(el('button', { class: 'btn', onclick: async () => {
      await this.ride(where, to, carAt);
      if (spotKind && G.director?.use) { try { await G.director.use({ kind: spotKind }); } catch (e) { console.warn('office ride', e); } }
    } }, t, el('div', { style: { fontSize: '12px', color: 'var(--dim)' } }, `Your driver takes you. ${Math.max(6, Math.round(Math.hypot(to.x - pp.x, to.z - pp.z) / 900 * 22))} minutes.`)));
    b.append(col);
  }
  async ride(where, to, carAt) {
    const G = this.G, ui = G.ui, pp = G.player.body.pos;
    this.close();
    if (G.car.driving) G.car.exit(true);
    await ui.fade(true, 500);
    const mins = Math.max(6, Math.round(Math.hypot(to.x - pp.x, to.z - pp.z) / 900 * 22));
    G.clock.minute += mins;
    G.teleport(to.x, to.y, to.z, to.yaw);
    G.car.place(carAt.x, carAt.y ?? 0.2, carAt.z, carAt.yaw ?? 0);
    bus.emit('sfx', 'door');
    await sleep(350); await ui.fade(false, 700);
    ui.toast(`Your driver sets you down at ${where}.`);
  }
}
