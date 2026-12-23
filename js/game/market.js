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
        const drift = (S.storm || 0) * rain + (S.realms || 0) * rAvg + (S.mood || 0) * (s.mood / 50) + (S.bread || 0) * clamp((s.bread - 2) / 2, -1, 1) + (S.land || 0) * land + (S.vote || 0) * close * 0.3 + (S.cold || 0) * 0.2 + fairPull(G, k);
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
export function graph(vals, { w = 300, h = 70, col = '#c9a45c', label = '' } = {}) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label || 'price graph'); svg.style.display = 'block'; svg.style.maxWidth = '460px';
  if (vals.length < 2) vals = [vals[0] ?? 0, vals[0] ?? 0];
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || Math.max(1, hi * 0.02), y0 = lo - pad, y1 = hi + pad;
  const X = (i) => 4 + (i / (vals.length - 1)) * (w - 44), Y = (v) => h - 6 - ((v - y0) / (y1 - y0)) * (h - 14);
  const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); svg.append(e); return e; };
  for (const v of [lo, hi]) { mk('line', { x1: 4, x2: w - 40, y1: Y(v), y2: Y(v), stroke: 'rgba(255,255,255,.12)', 'stroke-width': 1 }); const t = mk('text', { x: w - 36, y: Y(v) + 4, fill: '#a9b0bb', 'font-size': 10 }); t.textContent = v.toFixed(1); }
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  mk('path', { d: `${d} L${X(vals.length - 1)} ${h - 4} L${X(0)} ${h - 4} Z`, fill: col, opacity: 0.12 });
  mk('path', { d, fill: 'none', stroke: vals[vals.length - 1] >= vals[0] ? '#8fd19e' : '#f0a08c', 'stroke-width': 2, 'stroke-linejoin': 'round' });
  mk('circle', { cx: X(vals.length - 1), cy: Y(vals[vals.length - 1]), r: 3, fill: '#f1ead9' });
  return svg;
}

// the stock book as a page (the desk computer and the phone both show it)
export function marketView(G, b, redraw) {
  const s = G.career.s, m = tickMarket(G), M = G.seed.market || {}, h = ((G.clock.minute % 1440) + 1440) % 1440 / 60, open = h >= 9 && h < 17;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const worth = holdings(G);
  b.append(el('p', { class: 'note', style: { margin: '0 0 6px' } }, `The exchange is ${open ? 'open until five' : 'shut; it trades from nine to five'}. Purse \u00a4${Math.round(s.cash).toLocaleString()} · shares worth \u00a4${Math.round(worth).toLocaleString()}. A share is a named company at the book price, paid from your own purse; buying costs a little over the book and selling a little under.`));
  const msg = el('div', { class: 'note', 'aria-live': 'polite', style: { minHeight: '1.4em', color: 'var(--gold2)' } }, G._mktMsg || ''); b.append(msg); G._mktMsg = '';
  for (const meta of [...(M.stocks || []), ...(m.listed || [])]) {
    const st = m.stocks[meta.k]; if (!st) continue;
    const vals = [...st.series, ...st.day.slice(1)], first = st.series[0] ?? st.px, chg = (st.px - first) / (first || 1) * 100;
    const act = (n, t) => el('button', { class: 'btn small', disabled: !open || (n < 0 && !st.own) ? true : null, onclick: () => { G._mktMsg = trade(G, meta.k, n); redraw(); } }, t);
    b.append(el('div', { class: 'item' },
      el('div', { class: 'm' }, `${meta.chief ? 'Chief: ' + meta.chief + ' · ' : ''}low ${Math.min(meta.lo ?? st.px, ...vals).toFixed(0)} · high ${Math.max(meta.hi ?? st.px, ...vals).toFixed(0)}${meta.rev ? ' · revenue ' + meta.rev : ''}${meta.debt ? ' · debt ' + meta.debt : ''}`),
      el('div', { class: 'h' }, `${meta.t} · ${st.px.toFixed(1)} `, el('span', { style: { fontSize: '13px', color: chg >= 0 ? '#8fd19e' : '#f0a08c' } }, `${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% over ${vals.length} marks`)),
      graph(vals, { label: `${meta.t} price` }),
      el('div', null, ABOUT[meta.k] || meta.about || ''), st.why ? el('div', { class: 'm' }, st.why) : null,
      el('div', { class: 'acts' }, el('span', { style: { alignSelf: 'center', marginRight: '6px' } }, `You hold ${st.own}`), act(1, 'Buy 1'), act(10, 'Buy 10'), act(-1, 'Sell 1'), act(-10, 'Sell 10'), act(-st.own, 'Sell all'))));
  }
  if (Object.keys(M.px || {}).length) {
    b.append(head('The commodity board'));
    for (const [k, v] of Object.entries(M.px)) { const ser = (M.board || []).map((x) => x[k]).filter((x) => x != null); const now = k === 'bread' ? s.bread : v; b.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${k[0].toUpperCase() + k.slice(1)} · ${Number(now).toFixed(2)}`), ser.length > 1 ? graph([...ser, now], { h: 44, label: k + ' price' }) : null)); }
  }
  if ((M.shops || []).length) { b.append(head('Who owns the doors')); for (const x of M.shops) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${x.town || ''} · sells ${x.book || ''} at ${Math.round((x.markup || 1) * 100)}% of the book`), el('div', { class: 'h' }, `${x.owner}\u2019s ${x.kind}`))); }
  if (m.tape.length) { b.append(head('Your tape')); for (const t of m.tape) b.append(el('div', { class: 'item' }, t)); }
  if ((M.teams || []).length) { b.append(head('The sides')); for (const t of M.teams.slice().sort((a, c) => c.w - a.w)) b.append(el('div', { class: 'item' }, `${t.name} · won ${t.w}, lost ${t.l}`)); for (const x of M.matches || []) b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `Day ${x.d}`), x.t, x.line ? el('div', { class: 'm' }, x.line) : null)); }
}
