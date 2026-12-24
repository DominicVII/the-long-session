import * as GEO from './geopolitics.js';
const GEO_DRIFT = (G, k) => { try { return GEO.marketDrift(G, k); } catch (e) { return 0; } };
// The stock book: named companies at a book price, bought and sold from your own purse. Prices move by the
// hour on what is happening: the weather on the docks and the grain, the realms on shipping and ordnance,
// the mood on the press, and the day's bill on whatever it touches. Graphs are drawn from the closes.
import { el, clamp, rng, fmtTime } from '../util.js';
import { fairPull } from './economy.js';

// what moves each company, and by how much (per hour, in thousandths)
const SENS = {
  dock: { storm: -5, realms: 2, mood: 1, land: 1 }, line: { storm: -6, realms: 3, land: 2 }, seam: { storm: 1, cold: 3, mood: 1 },
  grange: { storm: 4, bread: 5, land: 3 }, ord: { realms: -4, mood: -1 }, press: { mood: -2, vote: 3 }, isle: { storm: -4, realms: 2 }, silv: { mood: -2, realms: -1 },
};
const ABOUT = {
  dock: 'The wharves of Nieuw Oranje. Storms close them; open borders fill them.', line: 'Coastal shipping out of Havenport. Weather and quiet seas are everything.',
  seam: 'The coal seam at Coalport. It sells when the frost comes early.', grange: 'Mills and elevators. It rises when bread is dear and land is opened.',
  ord: 'The ordnance works. It rises when the border is hot.', press: 'The evening papers. A bad mood and a close vote sell copies.',
  isle: 'The Salt Isle fishing fleet. It needs calm water and the Isles\u2019 goodwill.', silv: 'The Kestrel silver mines. People buy silver when they are afraid.',
};

export function marketOf(G) {
  const s = G.career.s, M = G.seed.market || {};
  if (!s.mkt) s.mkt = { h: Math.floor(s.day * 24 + s.minute / 60), stocks: Object.fromEntries((M.stocks || []).map((x) => [x.k, { px: x.px, own: x.own || 0, series: (x.series || []).slice(-20), day: [x.px], why: x.why || '' }])), tape: (M.tape || []).slice(0, 8), paid: 0 };
  return s.mkt;
}

// bring prices up to the present hour
export function tickMarket(G) {
  const s = G.career.s, m = marketOf(G), now = Math.floor(s.day * 24 + (G.clock?.minute ?? s.minute) % 1440 / 60);
  if (now <= m.h) return m;
  const rain = G.sky?.w?.rain ?? 0, realms = Object.values(s.realms || {}), rAvg = realms.length ? realms.reduce((a, b) => a + b, 0) / realms.length / 100 : 0;
  const land = /land|survey|settle/i.test(s.bill?.title || '') && s.whip?.result?.passed ? 1 : 0, close = s.bill && !s.whip?.result ? 1 : 0;
  for (let h = m.h + 1; h <= Math.min(now, m.h + 24 * 6); h++) {
    const open = (h % 24) >= 9 && (h % 24) < 17;
    for (const [k, st] of Object.entries(m.stocks)) {
      if (st.gone) continue;
      const S = SENS[k] || {}, r = rng(h * 131 + k.charCodeAt(0) * 7 + k.length)();
      if (open) {
        const drift = (S.storm || 0) * rain + (S.realms || 0) * rAvg + (S.mood || 0) * (s.mood / 50) + (S.bread || 0) * clamp((s.bread - 2) / 2, -1, 1) + (S.land || 0) * land + (S.vote || 0) * close * 0.3 + (S.cold || 0) * 0.2 + fairPull(G, k) + GEO_DRIFT(G, k);
        const before = st.px; st.px = +clamp(st.px * (1 + drift / 1000 + (r - 0.5) * 0.016), 2, 9999).toFixed(1);
        st.day.push(st.px); if (st.day.length > 40) st.day.shift();
        if (Math.abs(st.px - before) / before > 0.006) st.why = `Day ${Math.floor(h / 24)}, ${fmtTime((h % 24) * 60)}. ${st.px > before ? 'Up' : 'Down'} from ${before} to ${st.px}${Math.abs((S.storm || 0) * rain) > 2 ? ' on the weather' : Math.abs(fairPull(G, k)) > 2 ? (fairPull(G, k) > 0 ? ' on a busy week for the trade' : ' on a slack week for the trade') : Math.abs((S.realms || 0) * rAvg) > 1 ? ' on the cables from abroad' : land && S.land ? ' on the land act' : ''}.`;
      }
      if (h % 24 === 17) { st.series.push(st.px); if (st.series.length > 30) st.series.shift(); st.day = [st.px]; }
    }
  }
  m.h = now; return m;
}

export function holdings(G) { const m = tickMarket(G); let v = 0; for (const st of Object.values(m.stocks)) v += st.px * st.own; return v; }

function trade(G, k, n) {
  const s = G.career.s, m = tickMarket(G), st = m.stocks[k], meta = [...(G.seed.market.stocks || []), ...(m.listed || [])].find((x) => x.k === k), name = meta?.t || k;
  const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
  let line;
  if (h < 9 || h >= 17) line = 'The exchange is shut. It trades from nine to five.';
  else if (n > 0) { const cost = +(st.px * 1.012 * n).toFixed(1); if (s.cash < cost) line = `Your purse does not cover ${n} ${name} at ${(st.px * 1.012).toFixed(1)}.`; else { s.cash = +(s.cash - cost).toFixed(1); st.own += n; line = `Bought ${n} ${name} at ${(st.px * 1.012).toFixed(1)}. You hold ${st.own}.`; G.career.log(line, 'money'); } }
  else { const q = Math.min(-n, st.own); if (!q) line = `You do not hold ${name}.`; else { const got = +(st.px * 0.988 * q).toFixed(1); s.cash = +(s.cash + got).toFixed(1); st.own -= q; line = `Sold ${q} ${name} at ${(st.px * 0.988).toFixed(1)}. You hold ${st.own}.`; G.career.log(line, 'money'); } }
  m.tape.unshift(`Day ${s.day} · ${line}`); if (m.tape.length > 14) m.tape.length = 14;
  return line;
}

// a line graph, drawn in place
// A graph that explains itself: a title, what the line is now and how far it has come, the scale on the right in
// its own units, the days along the bottom, and one line in words saying what it means. The colour of the line says
// whether the change is good news or bad (for out-of-work, bread or the bond yield, up is bad), not merely up or down.
// good: +1 (up is good), -1 (up is bad), 0 (neither). fmt: how a value is written. d0/d1: the first and last day.
export function graph(vals, { w = 300, h = 76, col = '#c9a45c', label = '', fmt = null, good = 1, d0 = null, d1 = null, what = '', unit = '' } = {}) {
  vals = (vals || []).filter((v) => v != null && isFinite(v));
  const F = fmt || ((v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)) + unit);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.style.display = 'block';
  if (vals.length < 2) vals = [vals[0] ?? 0, vals[0] ?? 0];
  const first = vals[0], last = vals[vals.length - 1], ch = last - first, lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.15 || Math.max(Math.abs(hi) * 0.05, 0.01), y0 = lo - pad, y1 = hi + pad;
  const L = 4, R = w - 58, X = (i) => L + (i / (vals.length - 1)) * (R - L), Y = (v) => h - 16 - ((v - y0) / (y1 - y0)) * (h - 24);
  const mk = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  const flat = Math.abs(ch) <= Math.max(Math.abs(first), 1e-9) * 0.001, better = flat || good === 0 ? null : (ch > 0) === (good > 0);
  const lineCol = better == null ? '#c8cdd6' : better ? '#8fd19e' : '#f0a08c';
  // the scale: the highest and lowest the line has been, and nought if the line crosses it
  for (const [v, tag] of [[hi, 'high'], [lo, 'low']]) { mk('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: 'rgba(255,255,255,.12)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }); mk('text', { x: R + 4, y: Y(v) + 3.5, fill: '#a9b0bb', 'font-size': 9.5 }, `${tag} ${F(v)}`); }
  if (lo < 0 && hi > 0) { mk('line', { x1: L, x2: R, y1: Y(0), y2: Y(0), stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1 }); mk('text', { x: R + 4, y: Y(0) + 3.5, fill: '#d8dde5', 'font-size': 9.5 }, 'nought'); }
  const dpath = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  mk('path', { d: `${dpath} L${X(vals.length - 1)} ${h - 16} L${X(0)} ${h - 16} Z`, fill: col, opacity: 0.12 });
  mk('path', { d: dpath, fill: 'none', stroke: lineCol, 'stroke-width': 2, 'stroke-linejoin': 'round' });
  mk('circle', { cx: X(vals.length - 1), cy: Y(last), r: 3, fill: '#f1ead9' });
  // the days along the bottom
  const n = vals.length;
  mk('text', { x: L, y: h - 3, fill: '#8d95a1', 'font-size': 9 }, d0 != null ? `day ${d0}` : `${n - 1} ${n - 1 === 1 ? 'day' : 'days'} ago`);
  mk('text', { x: R, y: h - 3, fill: '#8d95a1', 'font-size': 9, 'text-anchor': 'end' }, d1 != null ? `day ${d1} (today)` : 'today');
  svg.setAttribute('aria-label', `${label || 'graph'}: ${F(first)} to ${F(last)}`);
  // hover or touch: a line down to the day under the pointer, with that day's value
  const vline = mk('line', { x1: 0, x2: 0, y1: 4, y2: h - 16, stroke: 'rgba(255,255,255,.45)', 'stroke-width': 1, visibility: 'hidden' });
  const dot = mk('circle', { cx: 0, cy: 0, r: 3.5, fill: lineCol, stroke: '#111', 'stroke-width': 1, visibility: 'hidden' });
  const tip = mk('text', { x: 0, y: 11, fill: '#f1ead9', 'font-size': 10, visibility: 'hidden' });
  const hit = mk('rect', { x: 0, y: 0, width: R + 2, height: h, fill: 'transparent', style: 'cursor:crosshair;touch-action:none' });
  const move = (e) => { const bb = svg.getBoundingClientRect(); if (!bb.width) return; const px = (e.clientX - bb.left) / bb.width * w; const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / (R - L) * (n - 1)))); const xx = X(i), yy = Y(vals[i]);
    for (const el2 of [vline, dot, tip]) el2.setAttribute('visibility', 'visible'); vline.setAttribute('x1', xx); vline.setAttribute('x2', xx); dot.setAttribute('cx', xx); dot.setAttribute('cy', yy);
    const dn = d0 != null && d1 != null ? Math.round(d0 + (d1 - d0) * i / Math.max(1, n - 1)) : null; tip.textContent = `${dn != null ? 'day ' + dn : i === n - 1 ? 'today' : (n - 1 - i) + ' back'}: ${F(vals[i])}`;
    tip.setAttribute('x', Math.min(xx + 5, R - 70)); };
  const hide = () => { for (const el2 of [vline, dot, tip]) el2.setAttribute('visibility', 'hidden'); };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move); hit.addEventListener('pointerleave', hide);
  // the words: title and value above, the reading below
  const wrap = document.createElement('div'); wrap.style.cssText = 'max-width:460px;margin:2px 0 10px';
  const top = document.createElement('div'); top.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12.5px;margin-bottom:1px';
  const t1 = document.createElement('b'); t1.textContent = label || ''; t1.style.fontWeight = '600';
  const t2 = document.createElement('span'); t2.style.cssText = `font-size:12px;color:${lineCol}`; t2.textContent = flat ? `${F(last)} · unchanged` : `${F(last)} · ${ch > 0 ? 'up' : 'down'} ${F(Math.abs(ch)).replace(/^-/, '')}`;
  top.append(t1, t2);
  const span = d0 != null && d1 != null ? `since day ${d0}` : `over ${n - 1} days`;
  const reading = flat ? `Level ${span}.` : `${ch > 0 ? 'Risen' : 'Fallen'} from ${F(first)} to ${F(last)} ${span}${better == null ? '.' : better ? ': good news.' : ': bad news.'}`;
  const p = document.createElement('div'); p.style.cssText = 'font-size:11.5px;opacity:.72;line-height:1.35;margin-top:1px'; p.textContent = reading + (what ? ' ' + what : '');
  wrap.append(top, svg, p);
  return wrap;
}

// the stock book as a page (the desk computer and the phone both show it)
export function marketView(G, b, redraw) {
  const s = G.career.s, m = tickMarket(G), M = G.seed.market || {}, h = ((G.clock.minute % 1440) + 1440) % 1440 / 60, open = h >= 9 && h < 17;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const worth = holdings(G);
  b.append(el('button', { class: 'btn small', style: { float: 'right' }, onclick: () => import('./betting.js').then((m) => m.bettingSheet(G, 'market')) }, 'Bet on the close'));
  b.append(el('p', { class: 'note', style: { margin: '0 0 6px' } }, `The exchange is ${open ? 'open until five' : 'shut; it trades from nine to five'}. Purse \u0192${Math.round(s.cash).toLocaleString()} · shares worth \u0192${Math.round(worth).toLocaleString()}. A share is a named company at the book price, paid from your own purse; buying costs a little over the book and selling a little under.`));
  const leg = el('details', { style: { margin: '2px 0 8px', fontSize: '12.5px' } }, el('summary', { style: { cursor: 'pointer', color: 'var(--gold2)' } }, 'How to read the exchange'),
    el('div', { style: { lineHeight: 1.5, opacity: 0.85, margin: '4px 0 0 4px' } },
      el('div', null, el('b', null, 'Price'), ': what one share costs now, in \u0192. ', el('b', null, 'The % beside it'), ': how far it has moved over the marks shown.'),
      el('div', null, el('b', null, 'low / high'), ': the cheapest and dearest it has been. ', el('b', null, 'Revenue / debt'), ': what the company takes in a year and what it owes; more revenue and less debt make a sounder share.'),
      el('div', null, el('b', null, 'The line'), ': green when the price has risen over the marks shown, red when it has fallen. Hover or touch the graph to read any mark.'),
      el('div', null, el('b', null, 'The small print under it'), ': the last thing that moved the price (a bill, the weather, the realms, the trade it lives on).'),
      el('div', null, el('b', null, 'What moves shares'), ': the trade each company lives on (see The trades on the Economy page). A busy trade lifts its company; a slack one sinks it.')));
  b.append(leg);
  const msg = el('div', { class: 'note', 'aria-live': 'polite', style: { minHeight: '1.4em', color: 'var(--gold2)' } }, G._mktMsg || ''); b.append(msg); G._mktMsg = '';
  for (const meta of [...(M.stocks || []), ...(m.listed || [])]) {
    const st = m.stocks[meta.k]; if (!st) continue;
    const vals = [...st.series, ...st.day.slice(1)]; if (vals[vals.length - 1] !== st.px) vals.push(st.px); const first = vals[0] ?? st.px, chg = (st.px - first) / (first || 1) * 100;
    const act = (n, t) => el('button', { class: 'btn small', disabled: !open || (n < 0 && !st.own) ? true : null, onclick: () => { G._mktMsg = trade(G, meta.k, n); redraw(); } }, t);
    b.append(el('div', { class: 'item' },
      el('div', { class: 'm' }, `${meta.chief ? 'Chief: ' + meta.chief + ' · ' : ''}low ${Math.min(meta.lo ?? st.px, ...vals).toFixed(0)} · high ${Math.max(meta.hi ?? st.px, ...vals).toFixed(0)}${meta.rev ? ' · revenue ' + meta.rev : ''}${meta.debt ? ' · debt ' + meta.debt : ''}`),
      el('div', { class: 'h' }, `${meta.t} · ${st.px.toFixed(1)} `, el('span', { style: { fontSize: '13px', color: chg >= 0 ? '#8fd19e' : '#f0a08c' } }, `${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% over ${vals.length} marks`)),
      graph(vals, { label: 'Share price', good: 1, fmt: (v) => '\u0192' + v.toFixed(1), what: `Each mark is one trading tick. ${st.own ? `Your ${st.own} shares are worth \u0192${Math.round(st.own * st.px).toLocaleString('en-US')} at this price.` : ''}` }),
      el('div', null, ABOUT[meta.k] || meta.about || ''), st.why ? el('div', { class: 'm' }, st.why) : null,
      el('div', { class: 'acts' }, el('span', { style: { alignSelf: 'center', marginRight: '6px' } }, `You hold ${st.own}`), act(1, 'Buy 1'), act(10, 'Buy 10'), act(-1, 'Sell 1'), act(-10, 'Sell 10'), act(-st.own, 'Sell all'))));
  }
  if (Object.keys(M.px || {}).length) {
    b.append(head('The commodity board'));
    const CM = { grain: ['Grain, a bushel', -1, 'Made by the harvest and the weather; it becomes flour and then bread.', 'Dearer grain means dearer bread within the week.'],
      bread: ['Bread, a loaf', -1, 'Follows grain, the mills and any bread aid.', 'The price people feel most; it moves approval more than anything.'],
      iron: ['Iron, a hundredweight', 0, 'Dug in the north and bought from the Pale; the ordnance works and the railways eat it.', 'A hot border makes it dear.'],
      coal: ['Coal, a ton', 0, 'From the seams at Coalport; the frost and the factories burn it.', 'Dear in a hard winter; it lifts the Coalport Seam share.'],
      cloth: ['Cloth, a bolt', -1, 'Woven in the mill towns; tariffs and the ships set its price.', 'What a suit and a coat cost on Main Street.'],
      rail: ['Rail freight, a wagon', 0, 'What it costs to send goods by train; more trade, dearer wagons.', 'Dear freight means dearer goods far from the docks.'],
      press: ['Newsprint, a ream', 0, 'The paper the papers are printed on; news-heavy weeks use more.', 'Lifts the Evening Press share when the country is reading.'],
      medicine: ['Medicine, a case', -1, 'Imported through the docks; dearer in a fever season.', 'Hospitals and the aged pay it first.'],
      sport: ['A League ticket', 0, 'What a seat at a League match costs; a good season fills the stands.', 'Follows the League\u2019s form, not the bread price.'] };
    b.append(el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.8, margin: '0 0 6px' } }, 'What things cost at the exchange, in \u0192, the unit given with each. Green means the change is good for ordinary people, red means it hurts them; grey means it cuts both ways. Hover or touch a graph to read any day.'));
    for (const [k, v] of Object.entries(M.px)) { const ser = (M.board || []).map((x) => x[k]).filter((x) => x != null); const now = k === 'bread' ? s.bread : v; const c = CM[k] || [k[0].toUpperCase() + k.slice(1), 0, '', ''];
      b.append(el('div', { class: 'item' }, ser.length > 1 ? graph([...ser, now], { h: 56, label: c[0], good: c[1], fmt: (x) => '\u0192' + Number(x).toFixed(2), what: [c[2], c[3]].filter(Boolean).join(' ') }) : el('div', null, el('b', null, c[0]), ` \u0192${Number(now).toFixed(2)}. ${c[2]}`))); }
  }
  if ((M.shops || []).length) { b.append(head('Who owns the doors')); for (const x of M.shops) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${x.town || ''} · sells ${x.book || ''} at ${Math.round((x.markup || 1) * 100)}% of the book`), el('div', { class: 'h' }, `${x.owner}\u2019s ${x.kind}`))); }
  if (m.tape.length) { b.append(head('Your tape')); for (const t of m.tape) b.append(el('div', { class: 'item' }, t)); }
  if ((M.teams || []).length) { b.append(head('The sides')); for (const t of M.teams.slice().sort((a, c) => c.w - a.w)) b.append(el('div', { class: 'item' }, `${t.name} · won ${t.w}, lost ${t.l}`)); for (const x of M.matches || []) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${x.d}`), x.t, x.line ? el('div', { class: 'm' }, x.line) : null)); }
}
