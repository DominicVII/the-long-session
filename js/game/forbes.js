// Forbes: the business daily, as the original had it. Markets, the floor, the street, the sounding, and the list of who
// holds what. Written in the third person, as the papers are; it does not flatter anyone, you included.
import { rng, el, hashStr } from '../util.js';
const hash = (t) => Math.abs(hashStr(t));

const coin = (v) => '\u00a4' + Math.round(v).toLocaleString('en-US');
export function forbesView(G, b) {
  const s = G.career.s, r = rng('forbes:' + s.day), pick = (a) => a[Math.floor(r() * a.length)];
  const M = s.mkt?.stocks || {}, info = Object.fromEntries((G.seed.market?.stocks || []).map((x) => [x.k, x]));
  const rows = Object.entries(M).map(([k, x]) => { const o = (x.day?.length > 1 ? x.day[0] : null) ?? x.series?.[x.series.length - 2] ?? x.px; return { k, t: info[k]?.t || k, px: x.px, ch: Math.round((x.px - o) * 10) / 10, chief: info[k]?.chief, rev: info[k]?.rev || 0, debt: info[k]?.debt || 0, own: x.own || 0 }; });
  const movers = rows.slice().sort((a, c) => Math.abs(c.ch) - Math.abs(a.ch)), quiet = movers[movers.length - 1];
  const E = s.eco || {}, you = G.seed.you?.name || 'The member';
  const H = (t) => el('div', { style: { margin: '16px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const P = (t) => el('p', { style: { margin: '4px 0', fontSize: '13.5px', lineHeight: '1.5' } }, t);
  b.append(el('div', { style: { font: '700 26px Georgia, serif', margin: '0 0 2px' } }, 'Forbes'), el('div', { class: 'note', style: { fontSize: '12px', opacity: 0.75 } }, `The business daily. Day ${s.day}. Not the campaign chest.`));

  b.append(H('Markets'));
  if (!rows.length) b.append(P('The exchange has not opened its books to this paper today.'));
  for (const x of movers.slice(0, 3)) b.append(P(`${x.t}, ${coin(x.px)}. ${x.ch === 0 ? 'Unchanged since the last close.' : (x.ch > 0 ? 'Up ' : 'Down ') + Math.abs(x.ch) + ' since the last close.'} ${pick([`${x.chief || 'The chief'} was not available for comment, which is a comment.`, 'The floor traders say it was the news; the news says it was the floor traders.', `Revenue at last count, ${coin(x.rev)}; debt, ${coin(x.debt)}. Read the second number twice.`])}`));
  if (quiet) b.append(el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.8 } }, `${quiet.t} barely moved. That is also news, and it is not the same sentence as the one above.`));

  b.append(H('The floor'));
  const bill = s.bill?.title; let stage = ''; try { stage = G.billStage ? G.billStage(s, s.bill) : ''; } catch (e) { }
  b.append(P(bill ? `Before the House: the ${bill}${stage ? ', ' + stage : ''}. ${pick(['Business has read it, which is more than some members can say.', 'The exchange has priced it in, both ways, twice.', 'Who pays for it is the only question this paper asks, and the bill does not answer it.'])}` : 'No bill on the floor. The exchange likes a quiet House, and says so.'));

  b.append(H('The street'));
  b.append(P(`Bread is ${Number(s.bread || 2.6).toFixed(2)}. ${E.unemp != null ? `Out of work: ${(E.unemp * 100).toFixed(1)} in a hundred. ` : ''}${E.conf != null ? `Confidence among lenders: ${E.conf > 0.55 ? 'lending, carefully' : 'not lending, mostly'}.` : ''} ${pick(['The walk to a cheaper door is the customer\u2019s; the markup is the shop\u2019s.', 'Front Street is open, and the tills are honest about it.', 'Half the street is buying on tick, and the other half is extending it.'])}`));

  b.append(H('The sounding'));
  const pol = (s.polls || []).slice(-2), last = pol.length ? (pol[pol.length - 1].v ?? Math.round(s.approval)) : Math.round(s.approval || 0), prev = pol.length > 1 ? (pol[0].v ?? last) : last;
  b.append(P(`${you} stands at ${last} in the latest sounding, ${last - prev >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(last - prev))}. The country is not a single household, and this paper will not pretend it is.`));

  // the list: who holds what, as near as the paper can work it out
  b.append(H('The Forbes list'));
  const L = [];
  for (const x of rows) if (x.chief) L.push({ n: x.chief, how: `chief of ${x.t}`, v: x.px * (900 + (hash('stake:' + x.chief) % 2400)) + x.rev * 2 - x.debt });
  try { const B = s.biz?.shops || {}; let bz = 0; for (const k of Object.keys(B)) bz += (B[k].till || 0) + (B[k].level || 1) * 1200; const st = rows.reduce((a, x) => a + x.own * x.px, 0); L.push({ n: you, how: `purse, holdings${Object.keys(B).length ? ' and ' + Object.keys(B).length + ' businesses' : ''}`, v: (s.cash || 0) + st + bz, you: true }); } catch (e) { }
  for (const p of (G.seed.people || []).filter((x) => /business|merchant|banker|shipping|owner|industr/i.test(x.bg || '')).slice(0, 6)) L.push({ n: p.name, how: `${p.bg}, ${p.state}`, v: 40000 + (hash('w:' + p.name) % 260000) });
  L.sort((a, c) => c.v - a.v);
  L.slice(0, 12).forEach((x, i) => b.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,.07)', fontSize: '13px', fontWeight: x.you ? '600' : '400' } }, el('span', null, `${i + 1}. ${x.n}`, el('span', { style: { opacity: 0.65, fontSize: '12px' } }, ` \u00b7 ${x.how}`)), el('b', null, coin(Math.max(0, x.v))))));
  b.append(el('p', { class: 'note', style: { fontSize: '12px', opacity: 0.7, marginTop: '8px' } }, 'Estimates from shareholdings, filings and the tills. Nobody on the list agrees with their number.'));
}
