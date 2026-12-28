// The Executive: the head of state's own tab. One screen: how the government stands, the map (click a state or a
// realm for what can be done there), the armed forces and how they are built, and every system of government a tap away.
import { el } from '../util.js';

const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
const TYPE = { inf: ['Infantry', 'divisions'], arm: ['Vehicles', 'armoured brigades'], art: ['Artillery', 'batteries'], nav: ['Navy', 'squadrons'], air: ['Air', 'wings'] };
const COSTN = { inf: 1, arm: 3.2, art: 1.8, nav: 6, air: 4.5 };
const DEFAULT_PLAN = { inf: 46, arm: 14, art: 16, nav: 12, air: 12 };

const css = `
.exq{display:grid;gap:8px}
.exq .strip{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.exq .st{background:rgba(255,255,255,.06);border:1px solid rgba(201,162,74,.35);border-radius:8px;padding:5px 6px;text-align:center}
.exq .st b{display:block;font-size:15px}.exq .st span{font-size:10px;opacity:.7;letter-spacing:.08em;text-transform:uppercase}
.exq .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.exq .tile{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:7px 4px;font-size:11px;line-height:1.15;color:inherit;cursor:pointer}
.exq .tile i{display:block;font-style:normal;font-size:17px;color:var(--gold,#c9a24a)}
.exq .tile:hover,.exq .tile:focus{border-color:var(--gold,#c9a24a);outline:none}
.exq h4{margin:4px 2px 0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold,#c9a24a)}
.exq .frow{display:grid;grid-template-columns:5.5em 1fr 2.2em 2.2em 2.6em 5.6em;gap:4px;align-items:center;font-size:12px}
.exq .frow .bar{height:7px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden}.exq .frow .bar>div{height:100%;background:var(--gold,#c9a24a)}
.exq .frow button{padding:1px 0;font-size:13px}
.exq .mapbox{max-height:300px;overflow:auto;border-radius:9px;background:#f7f3ea;color:#222;padding:4px 6px}
`;
let injected = false;

export function executiveView(G, root, phone) {
  if (!injected) { injected = true; document.head.append(el('style', null, css)); }
  const s = G.career.s;
  const draw = async () => {
    const W = await import('../game/wargames.js');
    let F = null; try { F = W.forcesOf(G, 'us'); } catch (e) { F = null; }
    const E = s.eco || {};
    // keep the reader's place: every scrolling ancestor keeps its offset across the redraw
    const keep = []; for (let n = root; n; n = n.parentElement) if (n.scrollTop) keep.push([n, n.scrollTop]);
    root.style.minHeight = root.offsetHeight + 'px';
    root.replaceChildren();
    queueMicrotask(() => {});
    root._keep = keep;
    const box = el('div', { class: 'exq' });
    // 1. how it stands
    box.append(el('div', { class: 'strip' },
      stat('Approval', Math.round(s.approval) + '%'), stat('Treasury', fmt(s.money?.treasury)), stat('Mood', (s.mood > 0 ? '+' : '') + Number(s.mood || 0).toFixed(1)), stat('Forces', F ? Math.round(F.strength) : '\u2013')));
    // 2. the map: tap a state or a realm for what can be done there
    box.append(el('h4', null, 'The map \u00b7 tap a state or a realm'));
    const mapbox = el('div', { class: 'mapbox' }); box.append(mapbox);
    import('./atlas.js').then((m) => { G._execAtlas ||= { view: 'nation', mode: 'lean', sel: null }; m.atlasView(G, mapbox, G._execAtlas); }).catch(() => mapbox.append('The atlas could not be drawn.'));
    // 3. every system of government
    box.append(el('h4', null, 'The government'));
    const tiles = el('div', { class: 'tiles' });
    for (const [k, t, g] of [['advisors', 'Cabinet', '\u2630'], ['bill', 'The Bill', '\u2761'], ['house', 'The House', '\u25a6'], ['committees', 'Committees', '\u2691'],
      ['diplomacy', 'Diplomacy', '\u2709'], ['economy', 'Economy', '\u224b'], ['finance', 'Treasury', '\u0192'], ['polls', 'Polls', '\u25b2'],
      ['party', 'Party', '\u2690'], ['offices', 'Offices', '\u2696'], ['gov', 'The government', '\u2696'], ['schedule', 'Schedule', '\u29d6'],
      ['service', 'Service', '\u2693'], ['registrar', 'Academies', '\ud83c\udf93'], ['record', 'The record', '\u270e'], ['atlas', 'Full atlas', '\u2316']])
      tiles.append(el('button', { class: 'tile', onclick: () => phone?.launch?.(k) }, el('i', null, g), t));
    box.append(tiles);
    // 4. the armed forces, and how they are built
    box.append(el('h4', null, 'The armed forces'));
    if (F) {
      const plan = s.forcePlan || DEFAULT_PLAN, tot = Object.values(plan).reduce((a, b) => a + b, 0) || 1;
      for (const t of Object.keys(TYPE)) {
        const pct = Math.round(100 * (plan[t] || 0) / tot);
        const bump = (d) => { const P = (s.forcePlan ||= { ...DEFAULT_PLAN }); P[t] = Math.max(0, Math.min(80, (P[t] || 0) + d)); draw(); };
        box.append(el('div', { class: 'frow' }, el('span', null, TYPE[t][0]), el('div', { class: 'bar' }, el('div', { style: { width: pct + '%' } })),
          el('button', { class: 'btn small ghost', 'aria-label': 'Less ' + TYPE[t][0], onclick: () => bump(-4) }, '\u2212'), el('button', { class: 'btn small ghost', 'aria-label': 'More ' + TYPE[t][0], onclick: () => bump(4) }, '+'),
          el('b', { title: TYPE[t][1] }, String(F.n[t] || 0)),
          el('button', { class: 'btn small', title: 'Buy one now: ' + fmt(W.PRICE[t]) + ', then ' + fmt(COSTN[t] * 12) + ' a day', onclick: () => { const r = W.buyFormation(G, t); if (!r.ok) G.ui?.toast?.(r.why, '', 2400); else G.ui?.toast?.('One ' + TYPE[t][0].toLowerCase() + ' formation raised for ' + fmt(W.PRICE[t]) + '.' + (r.congress ? ' Congress took it up and ' + (r.congress === 'approves' ? 'let it stand.' : 'censured the spending.') : ''), r.congress === 'censures' ? '' : 'gold', 3600); draw(); } }, 'Buy ' + fmt(W.PRICE[t]))));
      }
      const spend = Number.isFinite(E.army) ? E.army : 60;
      const setSpend = (d) => { if (!s.eco) return; s.eco.army = Math.max(20, Math.min(400, (s.eco.army ?? 60) + d)); draw(); };
      box.append(el('div', { class: 'frow', style: { gridTemplateColumns: '5.5em 1fr 2.2em 2.2em' } }, el('span', null, 'Budget'), el('span', null, Math.round(spend) + ' (60 is the usual)'),
        el('button', { class: 'btn small ghost', 'aria-label': 'Cut the defence budget', onclick: () => setSpend(-10) }, '\u2212'), el('button', { class: 'btn small ghost', 'aria-label': 'Raise the defence budget', onclick: () => setSpend(10) }, '+')));
      box.append(el('div', { class: 'muted', style: { fontSize: '11px' } },
        `${F.men.toLocaleString('en-US')} under arms \u00b7 training ${Math.round(F.training)} \u00b7 readiness ${Math.round(F.readiness)}. The budget buys formations; the bars say how it is split. ` +
        `An air wing costs ${COSTN.air}\u00d7 a division, a squadron ${COSTN.nav}\u00d7: with too little money the dear arms round down to none. Industry and the treasury decide how much of the budget is real. Buy puts one formation in service at once, paid from the treasury, then its keep every day.` + (s.forceBought ? ' Bought so far: ' + Object.entries(s.forceBought).filter(([, v]) => v).map(([k, v]) => v + ' ' + TYPE[k][1]).join(', ') + ', costing ' + fmt(W.upkeepOf(s.forceBought)) + ' a day.' : '')));
    }
    // 5. the Reserve, bonds and the mint
    box.append(el('h4', null, 'The Reserve, bonds and the mint'));
    try { const R = await import('../game/reserve.js'); box.append(...R.reserveBlock(G, draw)); } catch (e) { box.append(el('div', { class: 'muted' }, 'The Reserve\u2019s books are closed.')); }
    root.append(box);
    root.style.minHeight = '';
    for (const [n, t] of root._keep || []) n.scrollTop = t;
  };
  draw();
}
function stat(k, v) { return el('div', { class: 'st' }, el('b', null, String(v)), el('span', null, k)); }
