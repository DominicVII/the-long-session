// The advisors at work. Each one reads their own portfolio from the live numbers, says what is wrong, and puts
// options on the table: what to do, what it will do, and what it costs. The Treasury's options are tested
// against its own four-week forecast before they are offered, so the numbers in a recommendation are the
// economy's own. The head of government can act on them on the spot; anyone else is told who can.
import { clamp, bus } from '../util.js';
import { REALMS } from './state.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pct = (v) => (v * 100).toFixed(1);
const head = (G) => G.career.s.office === 'sov';
const RATESAY = (k) => (['tax', 'tariff', 'excise'].includes(k) ? 'A rate can only be changed by act of Congress.' : 'Only Congress can vote that.');

// ------------------------------------------------------------------ Treasury: run the forecast for each measure
const MEASURES = [
  { k: 'works', d: +100, t: 'Put a hundred a day more into public works', who: 'works' },
  { k: 'relief', d: +50, t: 'Raise relief by fifty a day' },
  { k: 'breadAid', d: +0.1, t: 'Hold bread ten percent nearer the ration price' },
  { k: 'tax', d: -0.02, t: 'Cut the income tax by two points' },
  { k: 'tax', d: +0.02, t: 'Raise the income tax by two points' },
  { k: 'tariff', d: -0.02, t: 'Lower the tariff at the docks by two points' },
  { k: 'tariff', d: +0.02, t: 'Raise the tariff at the docks by two points' },
  { k: 'excise', d: -0.02, t: 'Lower the excise by two points' },
  { k: 'dole', d: +0.25, t: 'Raise out-of-work pay a quarter' },
  { k: 'army', d: -20, t: 'Trim the army by twenty a day' },
  { k: 'works', d: -100, t: 'Take a hundred a day out of public works' },
];
let CACHE = { key: '', out: null };
async function treasury(G) {
  const s = G.career.s, E = s.eco; if (!E) return null;
  const key = `${s.day}:${Math.floor(((G.clock.minute % 1440) + 1440) % 1440 / 120)}:${['tax', 'tariff', 'works', 'relief', 'army', 'excise', 'dole', 'breadAid'].map((k) => E[k]).join(',')}`;
  if (CACHE.key === key) return CACHE.out;
  const EC = await import('./economy.js');
  const base = EC.forecast(G, null, 28);
  // what the country needs most right now decides how a measure is judged
  const need = { jobs: E.unemp > 0.08 ? 2 : E.unemp > 0.06 ? 1 : 0.3, bread: Number(s.bread) > 2.7 ? 1.6 : Number(s.bread) > 2.55 ? 0.8 : 0.2, money: (E.rev - E.spend) < 0 ? 1.4 : 0.4 };
  const out = [];
  for (const m of MEASURES) {
    const L = EC.LEVERS[m.k]; if (!L) continue;
    const v = clamp((E[m.k] ?? 0) + m.d, L.lo, L.hi); if (Math.abs(v - (E[m.k] ?? 0)) < 1e-9) continue;
    let f; try { f = EC.forecast(G, { [m.k]: v }, 28); } catch (e) { continue; }
    const dU = f.unemp - base.unemp, dB = f.bread - base.bread, dN = f.net - base.net, dA = (f.approval ?? 0) - (base.approval ?? 0);
    const score = -dU * 100 * need.jobs - dB * 10 * need.bread + (dN / 20000) * need.money + dA * 0.3;
    const eff = [];
    if (Math.abs(dU) > 0.0005) eff.push(`${pct(f.unemp)} in a hundred out of work instead of ${pct(base.unemp)}`);
    if (Math.abs(dB) > 0.005) eff.push(`bread at ${f.bread.toFixed(2)} instead of ${base.bread.toFixed(2)}`);
    if (Math.abs(dN) > 500) eff.push(`the treasury ${dN > 0 ? 'better off' : 'worse off'} by ${fmt(Math.abs(dN))}`);
    if (Math.abs(dA) > 0.2) eff.push(`approval ${dA > 0 ? 'up' : 'down'} ${Math.abs(dA).toFixed(1)}`);
    out.push({ ...m, v, show: L.show(v), from: L.show(E[m.k] ?? 0), score, effect: eff.length ? `Four weeks from now: ${eff.join('; ')}.` : 'In four weeks it makes little difference either way.' });
  }
  out.sort((a, b) => b.score - a.score);
  CACHE = { key, out: { base, recs: out.filter((x) => x.score > 0.05).slice(0, 3), worst: out[out.length - 1], need } };
  return CACHE.out;
}
function applyLever(G, m) {
  const E = G.career.s.eco; E[m.k] = m.v;
  const t = `On the Treasury's advice: ${m.t.charAt(0).toLowerCase() + m.t.slice(1)} (now ${m.show}).`;
  E.why.unshift({ d: G.career.s.day, t }); G.career.log(t, 'money'); G.career.wire?.(t, 'money'); CACHE.key = '';
  return `Done. ${m.t} from today, ${m.from} to ${m.show}. I will tell you in a week whether the forecast holds.`;
}

// ------------------------------------------------------------------ each advisor
export async function advise(G, k) {
  const C = G.career, s = C.s, E = s.eco, sov = head(G), recs = [];
  const not = (who) => `Only ${who} can do that; from where you sit, you can press for it.`;
  switch (k) {
    case 'econ': {
      if (!E) return { read: 'The books are not drawn up yet. Ask me tomorrow.', recs };
      const T = await treasury(G), daily = E.rev - E.spend;
      const prob = [];
      if (E.unemp > 0.08) prob.push(`${pct(E.unemp)} in a hundred are out of work, which is too many`); else if (E.unemp > 0.06) prob.push(`${pct(E.unemp)} in a hundred out of work, a little high`);
      if (Number(s.bread) > 2.7) prob.push(`bread at ${Number(s.bread).toFixed(2)} is what people feel first`);
      if (daily < 0) prob.push(`the treasury loses ${fmt(-daily)} a day`);
      if ((E.inflM || 0) > 0.05) prob.push('prices are running ahead of wages');
      const read = `${prob.length ? 'Where we are: ' + prob.join('; ') + '.' : `We are in fair shape: ${pct(E.unemp)} in a hundred out of work, bread ${Number(s.bread).toFixed(2)}, the treasury ${daily >= 0 ? 'gaining' : 'losing'} ${fmt(Math.abs(daily))} a day.`} I ran the Treasury forecast four weeks forward for every measure in our hands. Left alone, it has ${pct(T?.base?.unemp ?? E.unemp)} in a hundred out of work and bread at ${(T?.base?.bread ?? Number(s.bread)).toFixed(2)} by then.${T?.recs.length ? ' These are the ones that help:' : ' Nothing in our hands improves on the present course; I would leave it alone.'}`;
      const FI = await import('./fiscal.js'), office = s.office, legis = office === 'house' || office === 'senate' || office === 'sov';
      const KIND = { tax: 'incomeTax', excise: 'incomeTax', tariff: null, works: 'works', relief: 'pensions', dole: 'pensions', army: 'army', breadAid: 'breadPrice' };
      for (const m of T?.recs || []) {
        const P = FI.powerOver(G, m.k), inBand = P.can && m.v >= (P.lo ?? -Infinity) - 1e-9 && m.v <= (P.hi ?? Infinity) + 1e-9;
        const kind = m.k === 'tariff' ? (m.d > 0 ? 'tariff' : 'treaty') : KIND[m.k];
        if (inBand) recs.push({ t: m.t, effect: m.effect, act: () => applyLever(G, m) });
        else if (legis && kind) recs.push({ t: `${m.t}: send it to Congress as a bill`, effect: `${m.effect} ${P.can ? 'It is beyond what you may move without them.' : RATESAY(m.k)}`, act: async () => { const r = await FI.draftOwn(G, kind, { [m.k]: m.d }); return r.err || `The ${r.b.title} is in the hopper${r.b.byRequest ? ', carried by ' + r.b.sponsor : ''}. It comes to the floor within two days; the count is up to you.`; } });
        else recs.push({ t: m.t, effect: m.effect, act: null, no: P.why });
      }
      if (T?.worst && T.worst.score < -0.2) recs.push({ t: `Whatever you do, do not ${T.worst.t.charAt(0).toLowerCase() + T.worst.t.slice(1)}`, effect: T.worst.effect, act: null, warn: true });
      return { read, recs };
    }
    case 'polit': {
      const b = s.bill, c = C.house.count();
      if (s.whip?.result) return { read: `It is done: ${s.whip.result.aye} to ${s.whip.result.no}. ${s.whip.result.passed ? 'Now the Senate, and then your desk.' : 'It is lost. We can bring it back amended; I would not bring it back as it was.'}`, recs };
      const short = c.need - c.aye;
      const { phoneOdds } = await import('./talk.js');
      // every named member not yet with us, nearest the line first, and the way most likely to bring them
      const H = C.house, inB = new Map((G.cast?.list || []).filter((n) => n.id != null && n.state !== 'gone').map((n) => [n.id, n]));
      const cands = H.seats.map((st, i) => ({ st, i })).filter(({ st, i }) => st.id != null && H.vote(i) !== 'y' && !s.asked[st.id + ':done'])
        .map(({ st, i }) => { const o = phoneOdds(G, st.id), best = Object.entries(o).sort((x, y) => y[1] - x[1])[0]; return { n: inB.get(st.id) || { id: st.id, name: C.person(st.id)?.name || st.name, p: C.person(st.id) }, o, best, und: H.vote(i) === 'u', lean: H.lean[i] }; })
        .sort((x, y) => (y.und - x.und) || (y.best[1] - x.best[1])).slice(0, 3);
      const how = { party: 'the party line', place: 'what it does for their state', trade: 'a trade, your vote for theirs later' };
      const read = `If they called it now: ${c.aye} aye, ${c.no} no, ${c.und} who could go either way; ${c.need} carries it. ${short > 0 ? `We are ${short} short.` : `${short === 0 ? 'We have it, with not one vote to spare.' : `We have it with ${-short} to spare, if it holds.`}`}`;
      for (const x of cands) recs.push({ t: `Ring ${x.n.p?.name || x.n.name}, on ${how[x.best[0]]}`, effect: `${x.und ? 'Undecided' : 'Against us for now'}${x.n.p?.state ? ', ' + x.n.p.state : ''}. About ${Math.round(x.best[1] * 100)} in a hundred they come over that way. ${x.n.roomKey ? 'They are in the building now; a word in person goes further than the phone.' : 'They are away from the building; it has to be the phone.'}`, act: () => { G.phone?.open?.('calls'); return 'I have put them at the top of your calls.'; } });
      // the seats without a name in the papers: where the undecided are, by state
      const byState = {}; H.seats.forEach((st, i) => { if (st.id == null && H.vote(i) === 'u') byState[st.state] = (byState[st.state] || 0) + 1; });
      const topSt = Object.entries(byState).sort((x, y) => y[1] - x[1])[0];
      if (topSt && c.und > 0 && recs.length < 3) recs.push({ t: `Put the staff on the phones to the ${topSt[0]} delegation`, effect: `${topSt[1]} of the ${c.und} undecided sit for ${topSt[0]}. A morning of calls moves two or three, nearest the line first; it moves nobody who has made up their mind.`, act: () => { if (s.asked['staffcalls:' + s.day]) return 'They are already on the phones today. Tomorrow.'; s.asked['staffcalls:' + s.day] = 1; const m = H.swing(2, { state: topSt[0], d: 0.1 }); bus.emit('whip'); C.log(`The staff rang the ${topSt[0]} delegation: ${m || 'nobody'} moved.`, 'house'); return m ? `Done. ${m} of the ${topSt[0]} members are leaning our way now.` : 'We rang them all. Nobody moved; they want to hear it from you.'; } });
      if (short >= -1 && short <= 2) recs.push({ t: 'Hold your own side in the room at the vote', effect: `With a margin of ${Math.max(0, -short)}, one of ours in the cloakroom loses it. Have the whips at the doors.`, act: null });
      if (short > 4 && b?.voteDay != null) recs.push({ t: 'Let the vote slip a day', effect: 'A day more to work the undecided; the papers will say we did not have it.', act: null });
      return { read, recs };
    }
    case 'legal': {
      const a = s.desk?.[0];
      if (!a) return { read: 'Your desk is clear. Nothing waits on your hand, and nothing before the High Court today touches us.', recs };
      const tot = a.house[0] + a.house[1], need = Math.ceil(tot * 2 / 3), holds = a.house[0] < need;
      const read = `The ${a.title} is on your desk. It is lawful as written. It passed the House ${a.house[0]} to ${a.house[1]}; an override needs ${need}.`;
      recs.push({ t: 'Sign it', effect: 'It becomes law today and the levers it sets move with it.', act: null });
      recs.push({ t: 'Veto it', effect: holds ? `They had ${a.house[0]}, short of the ${need} an override needs: the veto would most likely stand.` : `They had ${a.house[0]}, more than the ${need} an override needs: they would override you, and you would have spent the veto for nothing.`, act: null, warn: !holds });
      return { read, recs };
    }
    case 'foreign': {
      const R = s.realms || {}, rs = Object.entries(R).sort((x, y) => x[1] - y[1]), worst = rs[0], best = rs[rs.length - 1];
      const DP = await import('./diplomacy.js'), dip = DP.dipOf(G), open = Object.entries(dip.realms).filter(([, x]) => x.issue);
      const word = (v) => (v >= 60 ? 'close' : v >= 25 ? 'warm' : v > -25 ? 'correct' : v > -60 ? 'cold' : 'hostile');
      const read = `${REALMS[worst[0]].replace(/^t/, 'T')} ${worst[1] < -25 ? 'are' : 'is'} the worst of the six, ${word(worst[1])} at ${Math.round(worst[1])}; ${REALMS[best[0]]} the best, ${word(best[1])} at ${Math.round(best[1])}. ${open.length ? `Talks are open with ${open.map(([k, x]) => `${REALMS[k]} on ${x.issue.t.toLowerCase()}`).join(', and with ')}.` : 'No talks are open.'}`;
      for (const [k, x] of open.slice(0, 2)) recs.push({ t: `Settle ${REALMS[k]} on ${x.issue.t.toLowerCase()} halfway`, effect: `${x.issue.ask} Meeting them halfway keeps the relation and costs us half. They have ${Math.max(0, x.issue.patience - x.issue.rounds)} rounds of patience left.`, act: () => { G.phone?.open?.('diplomacy'); return 'The terms are on your phone.'; } });
      const cares = DP.REALM[worst[0]]?.cares?.[0];
      if (!dip.realms[worst[0]]?.issue && cares) recs.push({ t: `Send for the envoy of ${REALMS[worst[0]]}`, effect: `They care most about ${cares}. Talks we open ourselves start with more patience, and a settlement is worth more to them than another cold month.`, act: sov ? () => DP.invite(G, worst[0], cares) : null, no: not('the head of government') });
      return { read, recs };
    }
    case 'press': {
      const hist = s.approvalHist || [], trend = hist.length > 3 ? s.approval - hist[hist.length - 4] : 0;
      const read = `Approval is ${Math.round(s.approval)}${Math.abs(trend) > 0.5 ? `, ${trend > 0 ? 'up' : 'down'} ${Math.abs(trend).toFixed(1)} in three days` : ''}. The country's mood is ${s.mood.toFixed(1)}. ${(s.flood || 0) > 0.2 ? 'The desks are on the river; they want you in that picture or they will put someone else in it.' : s.bill && !s.whip?.result ? `They are writing about the ${s.bill.title}.` : 'It is a slow day on the desks.'}`;
      if (!s.goals?.find((g) => g.key === 'press')?.done) recs.push({ t: 'Take questions in the Press Room today', effect: 'A good briefing is worth a point or two; a bad one costs more. Know the numbers before you go in.', act: null });
      recs.push({ t: (s.flood || 0) > 0.2 ? 'Go out to Esopus and be seen on the river wall' : 'Say one plain thing on Vox about the bill', effect: (s.flood || 0) > 0.2 ? 'Pictures from the water beat any statement from the building.' : 'Short, in your own words; the replies will come all day.', act: () => { if ((s.flood || 0) > 0.2) return 'The car can take you; it is on your phone.'; G.phone?.open?.('vox'); return 'Vox is open.'; } });
      return { read, recs };
    }
    case 'chief': default: {
      const { nextThing } = await import('./talk.js');
      // the chief weighs today against yesterday and picks one thing that matters most, and says why
      const E = s.eco || {}, prev = (s._chiefSeen ||= {}), worry = [];
      const dA = (s.approval ?? 50) - (prev.approval ?? s.approval ?? 50), dM = (s.mood || 0) - (prev.mood ?? s.mood ?? 0);
      const daily = (E.rev || 0) - (E.spend || 0);
      if (dA <= -2) worry.push([3 - dA, `approval fell ${Math.abs(dA).toFixed(0)} since I last briefed you, so the first job is to find out why before the papers decide for us`]);
      if ((s.mood || 0) < -10) worry.push([-(s.mood) / 5, `the country is sour (mood ${(s.mood).toFixed(0)})${dM < 0 ? ' and getting worse' : ''}; I would put you in front of people today, not behind a desk`]);
      if (daily < 0) worry.push([Math.min(6, -daily / 400), `the treasury is losing ${Math.round(-daily)} a day; it is not a crisis yet, but every day we wait the bond houses notice`]);
      if ((E.inflM || 0) > 0.04) worry.push([E.inflM * 80, `prices rose ${Math.round(E.inflM * 100)}% this month; wages will not keep up, and that is the thing people remember at the polls`]);
      if ((E.unemp || 0) > 0.07) worry.push([E.unemp * 60, `${(E.unemp * 100).toFixed(1)} in a hundred are out of work`]);
      if (s.bill?.title) worry.push([2, `the ${s.bill.title} is the business on the floor; the count decides whether today is a win or a story`]);
      worry.sort((a, b) => b[0] - a[0]);
      prev.approval = s.approval; prev.mood = s.mood; prev.day = s.day;
      const head1 = worry.length ? `My read: ${worry[0][1]}.` + (worry[1] ? ` After that, ${worry[1][1]}.` : '') : 'My read: a quiet day, which is the time to get ahead of next week, not to rest.';
      const read = head1 + ' On the diary: ' + nextThing(G);
      const left = (s.goals || []).filter((g) => !g.done).slice(0, 2);
      for (const g of left) recs.push({ t: g.t, effect: 'Still open today.', act: null });
      return { read, recs };
    }
  }
}

// the advisors on the phone: each one's read and their options, with the buttons where you can act
export async function advisorsView(G, b, redraw) {
  const { el } = await import('../util.js');
  const staff = G.seed.staff || [];
  b.append(el('p', { style: { fontSize: '12.5px', opacity: 0.75, margin: '2px 0 8px' } }, head(G) ? 'Your staff, each on their own portfolio. Where an option is yours to take, you can take it here.' : 'The staff of the government, as the papers have their thinking. Only the head of government can act on it; you can press for it on the floor.'));
  for (const st of staff) {
    let A; try { A = await advise(G, st.k); } catch (e) { console.warn('advise', e); continue; }
    const box = el('div', { class: 'item' }, el('div', { class: 'm' }, `${st.title} \u00b7 ${st.name}`), el('div', { style: { margin: '2px 0 4px' } }, A.read));
    for (const r of A.recs) {
      const row = el('div', { style: { borderLeft: `2px solid ${r.warn ? 'rgba(200,90,80,.7)' : 'rgba(201,164,92,.5)'}`, padding: '3px 8px', margin: '5px 0 0 4px' } }, el('div', { style: { fontWeight: 600, fontSize: '13.5px' } }, r.t), el('div', { style: { fontSize: '12.5px', opacity: 0.8 } }, r.effect));
      if (r.act) row.append(el('button', { class: 'btn small primary', style: { marginTop: '4px' }, onclick: async () => { const t = await r.act(); G.ui?.toast?.(t || 'Done.'); redraw(); } }, 'Do it'));
      else if (r.no) row.append(el('div', { style: { fontSize: '11.5px', opacity: 0.6, marginTop: '2px' } }, r.no));
      box.append(row);
    }
    b.append(box);
  }
}

// approval, day by day, so the press office can speak of a trend
export function startAdvisors(G) {
  const rec = () => { const s = G.career.s; const h = (s.approvalHist ||= []); if (h._d !== s.day) { h.push(Math.round(s.approval * 10) / 10); h._d = s.day; if (h.length > 60) h.shift(); } };
  rec(); bus.on('newday', rec);
}
