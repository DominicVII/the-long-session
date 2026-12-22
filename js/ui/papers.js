// The papers. Four of them, and every one reads the same day differently. The Capitol Ledger, the old independent
// daily at five cents, with the money pages and the daily ledger of the country's figures; the Republic Record,
// which leans to whoever governs; the Commonwealth Courier, which leans against them; and the paper from home.
// Every edition is made from what really happened: the wire, the bill and its count, the Court's list, the
// corridor, the realms, the markets, the bread, your own day. Back issues are kept. N opens them anywhere.
import { el, dateOf, clamp, rng, lastName } from '../util.js';

const PAPERS = [
  { k: 'ledger', name: 'The Capitol Ledger', motto: 'Independent daily record \u00b7 five cents', lean: 0, money: true, wire: /Ledger|Wire/ },
  { k: 'record', name: 'The Republic Record', motto: 'The paper of the government of the day \u00b7 four cents', lean: 1, wire: /Record/ },
  { k: 'courier', name: 'The Commonwealth Courier', motto: 'For the loyal opposition and the reading public \u00b7 four cents', lean: -1, wire: /Commonwealth/ },
  { k: 'home', name: null, motto: 'The home paper \u00b7 two cents', lean: 0, home: true, wire: /Courier|Gazette|Herald/ },
];
const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const NOT_NEWS = /^(You (open|close|check|read|look|walk|sit|stand)|Saved|Settings)/;

function homeName(G) {
  const st = G.career.s.officeState || G.seed.you?.state || 'the district';
  const town = G.seed.you?.town || G.seed.places?.home || '';
  return town ? `The ${town} Courier` : `The ${st} Gazette`;
}

// is the government yours, theirs, or nobody's in particular, seen from each paper
function govSide(G) { const you = G.seed.you || {}, govP = G.career.s.headParty || G.seed.head?.party || null; return G.isHead ? 1 : govP && you.party ? (govP === you.party ? 1 : -1) : 0; }

// the day's stories, from what is on the record for that day
function storiesOf(G, day) {
  const C = G.career, s = C.s, out = [], seen = new Set();
  const add = (t, sec, w = 1, extra = {}) => { t = String(t || '').trim(); if (!t || NOT_NEWS.test(t)) return; const q = t.match(/\u201c([^\u201d]{8,})\u201d/), key = (q ? q[1] : t).slice(0, 50).toLowerCase(); if (seen.has(key)) return; seen.add(key); out.push({ t, sec, w, ...extra }); };
  for (const x of (s.wire || []).filter((w) => w.d === day || w.d === day - 1)) add(x.h, /Ledger/.test(x.paper) ? 'Money' : /Court|Justice|Charter/.test(x.h) ? 'The Courts' : /envoy|treaty|realm|embass|border|Pact|Kingdom|Regency/i.test(x.h) ? 'Abroad' : /\bSenate\b/.test(x.h) ? 'The Senate' : /House|bill|vote|Act\b|committee|caucus|Speaker|Leader/i.test(x.h) ? 'The House' : 'The Capitol', x.d === day ? 3 : 2, { paper: x.paper, at: x.at });
  for (const x of (s.corridor || []).filter((c) => c.d === day && !c.live && c.out)) add(x.out, 'Around the Capitol', 2);
  for (const t of (s.dip?.news || []).slice(0, 4)) add(t, 'Abroad', 1.5);
  if (day === s.day || day === s.day - 1) for (const x of (s.log || []).slice(-30)) if (/speech|corridor|vote|law|signed|whip|bill/.test(x.kind || '')) add(x.t.replace(/^You /, `${G.seed.you?.name || 'The member'} `), x.kind === 'speech' ? (/Senate/.test(x.t) ? 'The Senate' : 'The House') : 'The Capitol', 1.2);
  for (const j of (s.journal || []).filter((x) => x.day === day).slice(0, 10)) if (/\b(spoke|signed|vetoed|pledged|won|lost|carried|failed|announced|gave|met|promised)\b/.test(j.t)) add(j.t.replace(/^You /, `${G.seed.you?.name || 'The member'} `), 'The Capitol', 1);
  // from the seed's own back issues, for the days before this career's record
  for (const w of (G.seed.wire || []).filter((x) => x.d === day)) for (const h of (w.heads || [])) add(h.h, 'The Capitol', 1.5, { paper: h.paper });
  return out.sort((a, b) => b.w - a.w);
}

// how a paper heads a story: its own angle
function slant(P, t, side, r) {
  const you = /\b(you|your)\b/i.test(t);
  if (P.lean === 0 || !you) return t;
  const kind = P.lean * side;   // >0 friendly to you, <0 hostile
  if (kind > 0) return t + pick(r, [' \u2014 a firm hand, say colleagues', ' \u2014 and the country is better for it', '']);
  return t + pick(r, [' \u2014 critics ask at what cost', ' \u2014 and the opposition wants to know who pays', ' \u2014 but the numbers tell another story', '']);
}

function billPiece(G, P, side, r) {
  const s = G.career.s, b = s.bill; if (!b) return null;
  const H = G.career.house, k = ((c) => ({ y: c.aye, n: c.no, u: c.und }))(H?.count?.() || {}), args = b.args || {};
  const stage = b.stage === 'committee' ? 'in committee' : s.whip?.result ? (s.whip.result.passed ? 'carried on the floor' : 'lost on the floor') : 'before the full House';
  const body = [`The ${b.title}${b.sponsor ? `, brought by ${b.sponsor}` : ''}, is ${stage}.`];
  if (k.y != null) body.push(`By this paper's count, ${k.y} are for it, ${k.n} against, and ${k.u} have not said.`);
  if (args.does) body.push(cap(args.does) + '.');
  if (args.cost) body.push(`It would cost ${args.cost}.`);
  if (args.gain?.length) body.push(`${args.gain.slice(0, 3).join(', ')} stand to gain; ${args.pay?.length ? args.pay.slice(0, 3).join(', ') + ' would pay' : 'the rest would pay'}.`);
  const lean = P.lean === 0 ? 0 : P.lean * (b.party === (G.seed.head?.party || s.headParty) ? 1 : -1);
  const ed = lean > 0 ? (args.pro?.[0] || 'It deserves to pass.') : lean < 0 ? (args.con?.[0] || 'It should be voted down.') : null;
  return { h: s.whip?.result ? `${b.title} ${s.whip.result.passed ? 'carries' : 'goes down'}` : k.u > 0 && Math.abs((k.y || 0) - (k.n || 0)) < 8 ? `A close count on the ${b.title}` : `The House turns to the ${b.title}`, body: body.join(' '), ed };
}

function moneyPage(G) {
  const s = G.career.s, E = s.eco, rows = [];
  if (E) {
    const H = E.hist || [], prev = H[H.length - 2] || {}, wk = H[Math.max(0, H.length - 8)] || {};
    const d = (a, b, inv) => b == null || a == null ? '' : (a - b === 0 ? ' \u00b7 steady' : ` \u00b7 ${(a - b > 0) !== !!inv ? '\u25b2' : '\u25bc'} ${Math.abs(a - b) < 1 ? Math.abs(a - b).toFixed(2) : Math.round(Math.abs(a - b)).toLocaleString('en-US')}`);
    rows.push(['Bread, the loaf', Number(s.bread).toFixed(2) + d(Number(s.bread), prev.bread)]);
    rows.push(['Out of work', (E.unemp * 100).toFixed(1) + '%' + d(E.unemp * 100, prev.unemp != null ? prev.unemp * 100 : null)]);
    rows.push(['Prices (index)', E.cpi.toFixed(1) + d(E.cpi, prev.cpi)]);
    rows.push(['Wages (ordinary year = 1)', E.wage.toFixed(2)]);
    rows.push(['The treasury', '\u0192 ' + Math.round(s.money?.treasury || 0).toLocaleString('en-US') + d(s.money?.treasury || 0, prev.tre)]);
    rows.push(['A day in, out', `\u0192 ${Math.round(E.rev).toLocaleString('en-US')} in \u00b7 \u0192 ${Math.round(E.spend).toLocaleString('en-US')} out`]);
    rows.push(['Grain in store', Math.round(E.grain * 100) + '% of need']);
    { const du = wk.unemp != null ? (E.unemp - wk.unemp) * 100 : null, db = wk.bread != null ? s.bread - wk.bread : null, f = (v, u, n) => Math.abs(v) < 0.05 ? `${n} steady` : `${n} ${v > 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(u)}`;
      rows.push(['The week', du == null ? 'too soon to say' : `${f(du, 1, 'out of work')}${Math.abs(du) >= 0.05 ? ' pts' : ''} \u00b7 ${f(db ?? 0, 2, 'bread')}`]); }
  }
  const stocks = Object.entries(s.mkt?.stocks || {}).map(([k, x]) => { const ser = x.series || [], a = ser[ser.length - 2] ?? x.px; return [G.seed.market?.stocks?.find((q) => q.k === k)?.name || k, `${Number(x.px).toFixed(2)} ${x.px >= a ? '\u25b2' : '\u25bc'} ${Math.abs(x.px - a).toFixed(2)}${x.own ? ` \u00b7 you hold ${x.own}` : ''}`]; }).slice(0, 10);
  const why = (E?.why || []).slice(0, 4).map((w) => `Day ${w.d}. ${w.t}`);
  return { rows, stocks, why };
}

export function edition(G, k = 'ledger', day = G.career.s.day) {
  const C = G.career, s = C.s, P = PAPERS.find((x) => x.k === k) || PAPERS[0], side = govSide(G), r = rng(`paper:${k}:${day}`);
  const name = P.home ? homeName(G) : P.name, dd = dateOf(day, G.seed.clock?.year0 || 1812);
  let st = storiesOf(G, day);
  // each paper leads with what it would lead with
  if (P.k === 'ledger') st = st.sort((a, b) => (b.sec === 'Money') - (a.sec === 'Money') || b.w - a.w);
  if (P.home) { const home = new RegExp(s.officeState || G.seed.you?.state || '^$', 'i'); st = st.sort((a, b) => home.test(b.t) - home.test(a.t) || b.w - a.w); }
  if (P.wire) st = st.sort((a, b) => (P.wire.test(b.paper || '') ? 1 : 0) - (P.wire.test(a.paper || '') ? 1 : 0) || b.w - a.w);
  const bp = day === s.day ? billPiece(G, P, side, r) : null;
  const lead = st[0] ? { h: slant(P, st[0].t, side, r), sec: st[0].sec } : bp ? { h: bp.h, sec: 'The House' } : { h: 'A quiet day in the Capitol', sec: 'The Capitol' };
  const approval = Math.round(s.approval ?? 50), mood = approval > 60 ? 'warm' : approval < 40 ? 'cool' : 'making up its mind';
  const poll = P.lean === 0 ? `The country's opinion of ${G.seed.you?.name || 'the member'} stands at ${approval}; it is ${mood}.` : P.lean * side > 0 ? `${approval} in a hundred approve, and the trend, our correspondents say, is with ${lastName(G.seed.you?.name || '')}.` : approval >= 60 ? `${approval} in a hundred approve, for now. Ask them again when the bread runs out.` : `Only ${approval} in a hundred approve. The rest are waiting to be persuaded.`;
  const wx = G.sky?.w?.name ? `Weather: ${G.sky.w.name.toLowerCase()} over the capital.` : '';
  const ph = s.pollHist || [], pq = ph.find((q) => q.d === day) || (day === s.day ? ph[ph.length - 1] : null), pq0 = pq && ph[ph.indexOf(pq) - 7];
  const pollLine = pq ? Object.entries(pq.p || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${G.seed.parties?.[k]?.name || k} ${v}%${pq0?.p?.[k] != null ? ` (${v - pq0.p[k] >= 0 ? '+' : ''}${(v - pq0.p[k]).toFixed(1)} on the week)` : ''}`).join(' \u00b7 ') : '';
  return { P, name, date: dd.full, day, lead, pollLine, stories: st.slice(1, 9), bill: bp, money: P.money ? moneyPage(G) : null, poll, wx, cases: day === s.day ? courtList(G) : [] };
}
function courtList(G) { try { const S = G.proceedings; const d = S?.docket ? S.docket(G) : null; return (d || []).slice(0, 2).map((c) => `${c.name}: ${c.q}`); } catch (e) { return []; } }

// ------------------------------------------------------------------ the broadsheet
let box = null;
export function papersOpen() { return !!box; }
export function closePapers(G) { if (!box) return; box.remove(); box = null; G.ui.close('sheet'); }
export function openPapers(G, k = 'ledger', day = null) {
  if (box) closePapers(G);
  const s = G.career.s; day ??= s.day;
  G.ui.open('sheet');
  box = el('div', { id: 'papers', role: 'dialog', 'aria-label': 'The papers', style: { position: 'fixed', inset: '0', zIndex: 60, background: 'rgba(10,12,16,.82)', overflow: 'auto', padding: '18px 10px' } });
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || e.code === 'KeyN') closePapers(G); });
  box.addEventListener('keyup', (e) => e.stopPropagation());
  const sheet = el('article', { style: { maxWidth: '980px', margin: '0 auto', background: '#f1ead8', color: '#1b1a17', font: '15.5px/1.5 Georgia, "Times New Roman", serif', padding: 'clamp(16px,3.5vw,40px)', boxShadow: '0 20px 70px #000a', border: '1px solid #cbbf9f' } });
  box.append(sheet);
  const days = [...new Set([s.day, ...(s.wire || []).map((w) => w.d), ...(G.seed.wire || []).map((w) => w.d)])].filter((d) => d <= s.day).sort((a, b) => b - a).slice(0, 14);
  const draw = () => {
    const E = edition(G, k, day); sheet.replaceChildren();
    const sm = { font: '600 11px/1.4 system-ui, sans-serif', letterSpacing: '.14em', textTransform: 'uppercase', color: '#5b5547' };
    const bar = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' } });
    for (const p of PAPERS) bar.append(el('button', { type: 'button', class: 'btn small', style: { background: p.k === k ? '#1b1a17' : 'transparent', color: p.k === k ? '#f1ead8' : '#1b1a17', border: '1px solid #1b1a17', borderRadius: '3px', padding: '5px 10px', cursor: 'pointer', font: '600 12px system-ui' }, onclick: () => { k = p.k; draw(); } }, p.home ? homeName(G) : p.name));
    const sel = el('select', { 'aria-label': 'Edition', style: { marginLeft: 'auto', padding: '5px', font: '13px system-ui', background: '#fff8e8', color: '#1b1a17', border: '1px solid #1b1a17' }, onchange: (e) => { day = Number(e.target.value); draw(); } });
    for (const d of days) sel.append(el('option', { value: String(d), ...(d === day ? { selected: 'selected' } : {}) }, d === s.day ? `Today, day ${d}` : `Day ${d}`));
    bar.append(sel, el('button', { type: 'button', style: { padding: '5px 12px', font: '600 12px system-ui', cursor: 'pointer', background: '#1b1a17', color: '#f1ead8', border: '0', borderRadius: '3px' }, onclick: () => closePapers(G) }, 'Fold it (N)'));
    sheet.append(bar);
    sheet.append(el('header', { style: { textAlign: 'center', borderBottom: '4px double #1b1a17', paddingBottom: '10px' } },
      el('div', { style: sm }, E.P.motto),
      el('h1', { style: { font: '700 clamp(34px,6.5vw,64px)/0.95 Georgia, serif', letterSpacing: '-.03em', margin: '8px 0' } }, E.name),
      el('div', { style: { ...sm, display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #1b1a17', paddingTop: '6px', flexWrap: 'wrap', gap: '8px' } }, el('span', null, E.date), el('span', null, `No. ${E.day}`), el('span', null, E.wx || 'Printed in the capital'))));
    sheet.append(el('section', { style: { padding: '14px 0', borderBottom: '1px solid #bfb393' } }, el('div', { style: sm }, 'Front page \u00b7 ' + E.lead.sec), el('h2', { style: { font: '700 clamp(24px,3.6vw,38px)/1.1 Georgia, serif', margin: '6px 0' } }, E.lead.h), el('p', { style: { fontStyle: 'italic', color: '#4a4538', margin: '4px 0' } }, E.poll)));
    const cols = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0 28px', marginTop: '10px' } });
    const col = (title, ...kids) => el('section', { style: { borderTop: '3px solid #1b1a17', padding: '8px 0 14px' } }, el('div', { style: sm }, title), ...kids);
    if (E.bill) cols.append(col('The House', el('h3', { style: { margin: '4px 0', font: '700 20px/1.2 Georgia' } }, E.bill.h), el('p', { style: { margin: '4px 0' } }, E.bill.body), E.bill.ed ? el('p', { style: { margin: '6px 0', borderLeft: '3px solid #7a2a1a', paddingLeft: '8px', fontStyle: 'italic' } }, `The paper's view: ${E.bill.ed}`) : null));
    const bySec = {}; for (const x of E.stories) (bySec[x.sec] ||= []).push(x);
    for (const [sec, xs] of Object.entries(bySec)) cols.append(col(sec, ...xs.slice(0, 5).map((x) => el('p', { style: { margin: '6px 0', paddingBottom: '6px', borderBottom: '1px dotted #bfb393' } }, el('b', null, slant(E.P, x.t, govSide(G), rng(x.t)).replace(/[.!?\u201d]?$/, (m) => m || '.') + ' '), x.at ? el('span', { style: { color: '#6b6453', fontSize: '13px' } }, `(${x.at})`) : null))));
    if (E.pollLine) cols.append(col('The tracking poll', el('p', { style: { margin: '5px 0' } }, `If the House were chosen today: ${E.pollLine}.`), el('p', { style: { margin: '5px 0', fontSize: '13px', color: '#5b5547' } }, 'The full charts are on your phone, under The Polls.')));
    if (E.cases.length) cols.append(col('Before the High Court today', ...E.cases.map((c) => el('p', { style: { margin: '5px 0' } }, c))));
    if (E.money) {
      const M = E.money, tbl = (rows) => el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' } }, ...rows.map(([a, b]) => el('tr', null, el('td', { style: { padding: '3px 0', borderBottom: '1px dotted #bfb393' } }, a), el('td', { style: { padding: '3px 0', textAlign: 'right', borderBottom: '1px dotted #bfb393', fontVariantNumeric: 'tabular-nums' } }, b))));
      if (M.rows.length) cols.append(col('The daily ledger', tbl(M.rows), ...M.why.map((w) => el('p', { style: { margin: '5px 0', fontSize: '13.5px' } }, w))));
      if (M.stocks.length) cols.append(col('The Exchange, at the close', tbl(M.stocks)));
    }
    if (!cols.children.length) cols.append(col('The Capitol', el('p', null, 'The galleries were thin and the clerks went home on time.')));
    sheet.append(cols);
    sheet.append(el('footer', { style: { ...sm, borderTop: '1px solid #1b1a17', marginTop: '14px', paddingTop: '8px', textAlign: 'center' } }, `${E.name} \u00b7 printed in the capital \u00b7 back issues kept at the newsstand`));
  };
  draw();
  document.body.append(box); box.tabIndex = -1; box.focus();
  if (!s.flags) s.flags = {}; s.flags.paperRead = s.day;
}

export function startPapers(G) {
  if (G._papers) return; G._papers = true;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyN' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) return;
    if (box) { e.preventDefault(); closePapers(G); return; }
    if (G.ui.busy) return;
    e.preventDefault(); openPapers(G);
  });
}
