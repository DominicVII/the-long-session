// Forbes: the business daily, as the original had it. Markets, the floor, the street, the sounding, and the list of who
// holds what. Written in the third person, as the papers are; it does not flatter anyone, you included.
import { rng, el, hashStr } from '../util.js';
import { SECTORS } from './economy.js';
const await_sectors = () => SECTORS;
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
  const L = [], SEC = s.eco?.sec || {}, SD = await_sectors(G);
  const pct = (v) => Math.round(v * 100) + '% of normal';
  const driver = (k) => { const e = Object.entries(SD).filter(([, d]) => d.stock === k).map(([sk, d]) => ({ d, x: SEC[sk] })).filter((q) => q.x); if (!e.length) return '';
    const q = e.sort((a, c) => Math.abs(c.x.out - 1) - Math.abs(a.x.out - 1))[0], o = q.x.out;
    const why = { arms: 'the border is hot and the army buys everything the works can cast', farm: 'the harvest', mill: 'flour moves at any price', coal: 'the frost burns coal', ship: 'the realms are filling the ships', dock: 'the ships are in', fish: 'the fleet is out and the catch is good', mine: 'silver is dear', print: 'the country is reading the news' }[Object.keys(SD).find((sk) => SD[sk] === q.d)] || q.d.word;
    return o > 1.15 ? `${q.d.t} run at ${pct(o)}: ${why}. Every share is worth more for it.` : o < 0.9 ? `${q.d.t} run at ${pct(o)}, and the share price feels it.` : `${q.d.t} run near normal (${pct(o)}).`; };
  const origin = (n, t, st) => ['founded ' + t + ' in a rented shed and has never sold a controlling share', 'inherited the chair from a parent who built the first works, and has doubled it since', 'started as a clerk on the floor at nineteen and was chief by forty', 'bought ' + t + ' out of bankruptcy for a song, and the song has paid', 'married into the founding family and outlasted them all'][hash('origin:' + n) % 5];
  const trend = (k) => { const ser = M[k]?.series || []; if (ser.length < 3) return ''; const a0 = ser[0], a1 = ser[ser.length - 1], d = a1 - a0; return Math.abs(d) < a0 * 0.01 ? 'The share has held level this fortnight.' : `The share has ${d > 0 ? 'risen' : 'fallen'} from ${coin(a0)} to ${coin(a1)} this fortnight.`; };
  for (const x of rows) if (x.chief) { const sh = 900 + (hash('stake:' + x.chief) % 2400), stake = x.px * sh, v = stake + x.rev * 2 - x.debt;
    L.push({ n: x.chief, how: `chief of ${x.t}`, v, story: [`${x.chief} ${origin(x.chief, x.t)}.`, `Holds ${sh.toLocaleString('en-US')} shares of ${x.t} at ${coin(x.px)}: ${coin(stake)}. Two years of the chief\u2019s pay and dividends: ${coin(x.rev * 2)}. Their share of the company\u2019s debts: \u2212${coin(x.debt).slice(1)}.`, driver(x.k), trend(x.k)].filter(Boolean) }); }
  try { const B = s.biz?.shops || {}; let bz = 0; const parts = []; for (const k of Object.keys(B)) { const w = (B[k].till || 0) + (B[k].level || 1) * 1200; bz += w; parts.push(`${B[k].name || k} ${coin(w)}`); }
    const hold = rows.filter((x) => x.own).sort((a, c) => c.own * c.px - a.own * a.px), st = hold.reduce((a, x) => a + x.own * x.px, 0);
    L.push({ n: you, how: `purse, holdings${Object.keys(B).length ? ' and ' + Object.keys(B).length + (Object.keys(B).length === 1 ? ' business' : ' businesses') : ''}`, v: (s.cash || 0) + st + bz, you: true,
      story: [`In the purse: ${coin(s.cash || 0)}.`, hold.length ? `Shares: ${coin(st)}, of which ${hold.slice(0, 3).map((x) => `${x.own} ${x.t} (${coin(x.own * x.px)})`).join(', ')}.` : 'No shares on the exchange.', parts.length ? `Businesses, valued at the till and the premises: ${parts.join(', ')}.` : 'No businesses of their own yet.', hold[0] ? driver(hold[0].k) : ''].filter(Boolean) }); } catch (e) { }
  for (const p of (G.seed.people || []).filter((x) => /business|merchant|banker|shipping|owner|industr/i.test(x.bg || '')).slice(0, 6)) { const v = 40000 + (hash('w:' + p.name) % 260000), bg = p.bg || 'business';
    const how = /bank/i.test(bg) ? `Lends to the farms and the shops of ${p.state}; the interest comes in whether the harvest does or not.` : /shipping/i.test(bg) ? `Owns hulls on the river and a share in the coastal trade out of ${p.state}.` : /merchant/i.test(bg) ? `Buys in bulk at the docks and sells across ${p.state}, a little dearer than they paid.` : `Runs a ${/small/i.test(bg) ? 'handful of shops' : 'concern'} in ${p.state}: the till, the premises and the goodwill of the street.`;
    L.push({ n: p.name, how: `${bg}, ${p.state}`, v, story: [how, `Valued at ${coin(v)}, most of it in property in ${p.state} that would not sell quickly.`, `Out of work in the country: ${((E.unemp ?? 0.08) * 100).toFixed(1)}%. ${(E.unemp ?? 0.08) < 0.05 ? 'Busy streets, full tills.' : 'Thinner tills than last year.'}`] }); }
  L.sort((a, c) => c.v - a.v);
  b.append(el('p', { class: 'note', style: { fontSize: '12px', opacity: 0.7, margin: '0 0 6px' } }, 'Tap a name to see where the money comes from.'));
  L.slice(0, 12).forEach((x, i) => { const d = el('details', { style: { padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,.07)', fontSize: '13px' } });
    d.append(el('summary', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', cursor: 'pointer', listStyle: 'none', fontWeight: x.you ? '600' : '400' } }, el('span', null, `${i + 1}. ${x.n}`, el('span', { style: { opacity: 0.65, fontSize: '12px' } }, ` \u00b7 ${x.how}`)), el('b', null, coin(Math.max(0, x.v)))));
    const box = el('div', { style: { margin: '4px 0 4px 18px', fontSize: '12.5px', lineHeight: 1.45, opacity: 0.85 } }); for (const t of x.story || []) box.append(el('div', null, t)); d.append(box); b.append(d); });
  b.append(el('p', { class: 'note', style: { fontSize: '12px', opacity: 0.7, marginTop: '8px' } }, 'Estimates from shareholdings, filings and the tills. Nobody on the list agrees with their number.'));
}
