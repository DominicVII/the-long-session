import * as U from '../util.js';
// The Wire along the bottom of the screen, as the original had it: tagged headlines that move in readable steps
// (Floor, Money, Standings, Mood, Union, Guilder, Abroad, Bread, Dead, Diary, Wire, Rumour, Broadcast, Town),
// written from the live state of the country, never from a fixed list. The organizations that put money behind
// or against a bill live here too, and so does the evening broadcast: at seven the wireless reads the day out.
// Click the wire to open it on the phone.
import { el, bus, clamp, fmtTime, rng } from '../util.js';

// the bodies with money and a view (the original's lobbies, and the ones a living country grows)
export const ORGS = [
  { k: 'freight', n: 'The Freight Combine', axis: 'econ', want: 70, purse: 70, who: 'the railways and the river barges' },
  { k: 'under', n: 'Coastal Underwriters', axis: 'econ', want: -45, purse: 55, who: 'the insurance houses on the coast' },
  { k: 'grange', n: 'The Grange Union', axis: 'wel', want: 65, purse: 48, who: 'the farms, county by county' },
  { k: 'ordnance', n: 'Ordnance and Shipbuilders', axis: 'def', want: 75, purse: 66, who: 'the yards and the powder works' },
  { k: 'liberties', n: 'The Liberties Society', axis: 'lib', want: 70, purse: 34, who: 'lawyers, clergy and printers' },
  { k: 'sheriffs', n: "Sheriffs' Association", axis: 'lib', want: -65, purse: 40, who: 'county sheriffs and their deputies' },
  { k: 'teamsters', n: 'The Teamsters and Dockmen', axis: 'wel', want: 55, purse: 38, who: 'the wharves, the carters and the warehouses' },
  { k: 'chamber', n: 'The Chamber of Commerce', axis: 'econ', want: 50, purse: 62, who: 'shopkeepers and the banks behind them' },
];
export function orgsOf(G) {
  const s = G.career.s; s.orgs ||= {};
  for (const o of ORGS) s.orgs[o.k] ||= { spent: 0, backing: 0, met: 0 };
  return s.orgs;
}
// how hard each one is pushing a bill (today's, unless another is named), and which way (−100 … 100). A body the
// bill's kind of law sets for or against (the lawbook's orgsFor and orgsAgainst) is always in the fight.
export const HOOK = { sides: null, day: null };   // interests.js: the sides of an old bill, and the day's spending
export function orgStance(G, bill) {
  const s = G.career.s, b = bill || s.bill, O = orgsOf(G), cur = b === s.bill;
  let sd = null; try { sd = b && (b.orgsFor || b.orgsAgainst) ? { f: b.orgsFor || [], a: b.orgsAgainst || [] } : b && HOOK.sides ? HOOK.sides(G, b) : null; } catch (e) { sd = null; }
  sd ||= { f: [], a: [] };
  return ORGS.map((o) => {
    const p = b?.pos?.[o.axis] ?? 0, aligned = (o.want > 0) === (p > 0), str = Math.abs(p) / 100 * (o.purse / 70);
    let v = Math.round((aligned ? 1 : -1) * str * 100);
    if (sd.f.includes(o.k)) v = Math.max(v, 30 + Math.round(o.purse / 2)); else if (sd.a.includes(o.k)) v = Math.min(v, -30 - Math.round(o.purse / 2));
    if (cur) O[o.k].backing = v;
    return { ...o, backing: v, rec: O[o.k] };
  });
}
// what the money does in a day: it spends where the bill moves it, and the papers notice
function orgDay(G) {
  if (HOOK.day) return HOOK.day(G);   // interests.js spends it state by state, and the papers take their lines
  const s = G.career.s, C = G.career, r = rng('orgs:' + s.day);
  const st = orgStance(G).sort((a, b) => Math.abs(b.backing) - Math.abs(a.backing));
  const top = st[0];
  if (top && Math.abs(top.backing) > 12 && s.bill) {
    const amt = Math.round(Math.abs(top.backing) * (8 + r() * 10)); top.rec.spent += amt;
    C.wire(`${top.n} spends \u0192 ${amt.toLocaleString('en-US')} ${top.backing > 0 ? 'for' : 'against'} the ${s.bill.title}`, 'The Ledger');
    C.nudge?.('mood', top.backing > 0 ? 0.15 : -0.15);
  }
  const quiet = st.find((o) => Math.abs(o.backing) < 6);
  if (quiet && r() < 0.5) C.wire(`${quiet.n} stays out of the ${s.bill?.title || 'fight'}: \u201cnot our quarrel\u201d`, 'The Republic Record');
}

// ------------------------------------------------------------------ the headlines
const fmtG = (n) => '\u0192 ' + Math.round(n).toLocaleString('en-US');
export function headlines(G) {
  const C = G.career, s = C.s, H = [], add = (tag, t) => { if (t) H.push([tag, t]); };
  const tr = (fn) => { try { fn(); } catch (e) { /* a headline that cannot be written is left out */ } };
  // what came over the wire today first
  tr(() => (s.wire || []).filter((w) => w.d >= s.day - 1).slice(0, 4).forEach((w) => add(/Ledger/.test(w.paper || '') ? 'Money' : 'Wire', w.h)));
  tr(() => { const b = s.bill; if (!b) return; const res = s.whip?.result;
    if (res) add('Floor', `The ${b.title} ${res.passed ? 'carried' : 'fell'}, ${res.aye} to ${res.no}`);
    else { const n = C.house?.count?.(), today = !b.stage || b.stage === 'vote'; add('Floor', today ? `${b.title} \u2014 roll call at ${fmtTime((b.voteHour || 17) * 60)}${n ? `, projected ${n.aye ?? n[0]} aye, ${n.no ?? n[1]} no` : ''}` : `${b.title} \u2014 ${b.stage === 'committee' ? `in committee, hearing day ${b.stageDay} of ${b.plan?.committee}` : `floor debate, day ${b.stageDay} of ${b.plan?.floor}`}; the roll is called on day ${b.voteDay}${n ? `; count so far ${n.aye ?? n[0]} aye, ${n.no ?? n[1]} no` : ''}`); } });
  tr(() => { const st = orgStance(G).sort((a, b) => Math.abs(b.backing) - Math.abs(a.backing))[0]; if (st && Math.abs(st.backing) > 10 && s.bill) add('Money', `${st.n} is spending hard ${st.backing > 0 ? 'for' : 'against'} the ${s.bill.title.split(' ').slice(0, 3).join(' ')}`); });
  tr(() => add('Mood', `National mood ${s.mood > 0 ? '+' : ''}${Math.round(s.mood)}${s.mood > 8 ? ', running warm' : s.mood < -8 ? ', running sour' : ', flat'} \u00b7 your approval ${Math.round(s.approval)}%`));
  tr(() => { const sts = (G.seed.states || []).filter((x) => x.unrest != null).sort((a, b) => b.unrest - a.unrest); const h = sts[0]; if (h) add('Union', `${h.n} unrest at ${Math.round(h.unrest)}${h.unrest > 66 ? ' \u2014 the governor wants federal help' : ''}`); });
  tr(() => { const E = s.eco; if (!E) return; add('Guilder', `${(E.unemp * 100).toFixed(1)}% out of work \u00b7 wages ${E.wage.toFixed(2)} of an ordinary year${E.why?.[0]?.t ? ' \u00b7 ' + E.why[0].t : ''}`); });
  tr(() => add('Bread', `A loaf is ${Number(s.bread).toFixed(2)}${(G.sky?.w?.rain ?? 0) > 0.3 ? ' \u00b7 rain on the river' : ''}`));
  tr(() => { const W = G.seed.world || {}; if (W.war) add('War', `${U.warName(W).replace(/^t/, 'T')} on the northern border goes on`); if (W.war && W.dead) add('War dead', `${Number(W.dead).toLocaleString('en-US')} named and unnamed, in ${U.warName(W)}`); });
  tr(() => { const w = G.sky?.w; if (w?.name) add('Weather', `${w.name}${G.seed.world?.last && /frost|harvest|rain|flood|drought/i.test(G.seed.world.last) ? ' \u00b7 ' + G.seed.world.last : ''}`); });
  tr(() => { const d = s.dip; for (const n of (d?.news || []).slice(-2)) add('Abroad', n.t || n); });
  tr(() => { const m = G.seed.market && s.mkt; if (!m) return; const st = Object.entries(s.mkt.stocks).filter(([, x]) => !x.gone && x.day?.length > 1).map(([k, x]) => [k, (x.px - x.day[0]) / x.day[0]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; if (st && Math.abs(st[1]) > 0.004) add('Exchange', `${st[0].toUpperCase()} ${st[1] > 0 ? 'up' : 'down'} ${(Math.abs(st[1]) * 100).toFixed(1)}% on the day`); });
  tr(() => { const now = ((G.clock.minute % 1440) + 1440) % 1440 / 60; const e = (s.events || []).find((x) => x.state === 'pending' && x.hour >= now); if (e) add('Diary', `${e.t} at ${fmtTime(e.hour * 60)}`); });
  tr(() => { const rp = Object.entries(s.rep || {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; if (rp && Math.abs(rp[1]) >= 6) add('Town', `In ${rp[0]} they ${rp[1] > 0 ? 'speak well of you' : 'do not speak well of you'}${(s.deeds || []).length ? ' \u2014 ' + (s.deeds.at(-1).t || 'they remember what you did') : ''}`); });
  tr(() => { const ppl = (G.seed.people || []).filter((p) => p.traits && p.traits.loyalty < 34 && p.kind !== 'civ'); const p = ppl[(s.day * 7) % Math.max(1, ppl.length)]; if (p) add('Rumour', `Talk that ${p.name} is unhappy where they sit`); });
  tr(() => { if (s.money?.treasury != null) add('Treasury', `${fmtG(s.money.treasury)} in the treasury`); });
  tr(() => { if (s.cast) add('Broadcast', s.cast); });
  tr(() => (s.corridor || []).filter((x) => !x.live && x.d === s.day).slice(0, 3).forEach((x) => add('Corridor', x.t)));
  // dedupe
  const seen = new Set(); return H.filter(([, t]) => { const k = t.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

// ------------------------------------------------------------------ the bar
export function startTicker(G) {
  const hud = document.getElementById('hud'); if (!hud || document.getElementById('tick')) return;
  const css = document.createElement('style');
  css.textContent = `#tick{position:absolute;left:max(170px,calc(env(safe-area-inset-left) + 170px));right:220px;bottom:14px;display:flex;align-items:center;height:30px;background:rgba(14,17,22,.82);border:1px solid rgba(255,255,255,.08);border-radius:6px;overflow:hidden;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:3}
#tick .tag{flex:none;background:#8c2f2a;color:#fff;font-size:9px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;padding:0 11px;height:100%;display:flex;align-items:center}
#tick .win{flex:1;overflow:hidden;position:relative;height:100%}
#tick .run{position:absolute;left:0;top:0;height:100%;display:flex;align-items:center;white-space:nowrap;transition:transform 1.1s cubic-bezier(.4,.1,.2,1)}
#tick .run span{color:#e7eaee;font-size:12px;padding:0 22px}
#tick .run b{color:#d9b35f;font-weight:700;letter-spacing:.1em;font-size:9.5px;text-transform:uppercase;margin-right:8px}
@media (max-width:820px),(pointer:coarse){#tick{left:10px;right:10px;bottom:auto;top:calc(env(safe-area-inset-top) + 4px);height:24px;opacity:.9}#tick .run span{font-size:11px}}
.talking #tick,.hide-tick #tick{display:none}`;
  document.head.append(css);
  const run = el('div', { class: 'run' }), box = el('div', { id: 'tick', title: 'The Wire: click to read it on the phone', role: 'marquee', 'aria-label': 'The Wire' }, el('div', { class: 'tag' }, 'The Wire'), el('div', { class: 'win' }, run));
  box.addEventListener('click', () => { try { G.phone?.open?.('wire'); } catch (e) { /* */ } });
  let hover = false; box.addEventListener('pointerenter', () => { hover = true; }); box.addEventListener('pointerleave', () => { hover = false; });
  hud.append(box);
  let spans = [], at = 0, t = 0, painted = 0;
  const paint = () => {
    const H = headlines(G); painted = performance.now();
    run.replaceChildren(...H.map(([tag, txt]) => el('span', null, el('b', null, tag), txt)));
    spans = [...run.children]; at = Math.min(at, Math.max(0, spans.length - 1)); step(0);
  };
  const step = (d) => { if (!spans.length) return; at = (at + d) % spans.length; run.style.transform = `translateX(${-spans[at].offsetLeft}px)`; };
  G.tickers.push((dt) => {
    if (!G.running) return;
    { const bd = G.talking || G.ui?.choices ? 'none' : ''; if (box._d !== bd) { box._d = bd; box.style.display = bd; } }   // JAP-72: write only on change
    t += dt; if (hover) return;
    if (performance.now() - painted > 45000) paint();
    if (t > 6.5) { t = 0; step(1); }
  });
  bus.on('wire', () => { setTimeout(paint, 50); });
  bus.on('newday', () => { try { orgDay(G); } catch (e) { console.warn('orgs', e); } paint(); });
  // the evening broadcast: at seven the wireless reads the day out, wherever you are
  let castDay = -1;
  G.tickers.push(() => {
    const s = G.career?.s; if (!s || !G.running) return; const m = ((G.clock.minute % 1440) + 1440) % 1440;
    if (m >= 19 * 60 && m < 19 * 60 + 30 && castDay !== s.day) { castDay = s.day; broadcast(G); paint(); }
  });
  paint();
}
export function broadcast(G) {
  const C = G.career, s = C.s, H = headlines(G).filter(([tag]) => tag !== 'Broadcast');
  const press = (G.seed.people || []).filter((p) => /press|correspondent|reporter|editor/i.test(p.role || '') || p.kind === 'press');
  const r = rng('cast:' + s.day), host = press.length ? press[Math.floor(r() * press.length)] : { name: 'The announcer', id: 'cast' };
  const outlet = host.outlet || ['the Republic Wireless', 'the National Service', 'Station WRVR'][Math.floor(r() * 3)];
  const lead = H.slice(0, 3).map(([, t]) => t.replace(/\.$/, '')).join('. ');
  s.cast = `${host.name} on ${outlet}, the seven o'clock: ${H[0]?.[1] || 'a quiet day in the capital'}`;
  C.wire(`The seven o'clock on ${outlet}: ${H[0]?.[1] || 'a quiet day'}`, outlet.replace(/^the /, 'The '));
  G.ui?.toast?.(`On the wireless, ${outlet}: \u201c${lead}.\u201d`, 'gold', 9000);
  try { G.voices?.say(host, `This is ${outlet}. ${lead}.`, { interrupt: false, queue: 1 }); } catch (e) { /* no voice */ }
}
// the phone's page for them
export function orgsView(G, b) {
  const s = G.career.s;
  b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, s.bill ? `On the ${s.bill.title}` : 'No bill before the House'), el('div', { class: 'h' }, 'Who is spending, and which way')));
  for (const o of orgStance(G).sort((a, c) => Math.abs(c.backing) - Math.abs(a.backing))) {
    const w = o.backing > 10 ? 'for it, and paying' : o.backing < -10 ? 'against it, and paying' : 'staying out of it';
    b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${o.who} \u00b7 spent ${fmtG(o.rec.spent)} this session`), el('div', { class: 'h' }, `${o.n}: ${w}`),
      el('div', { style: { height: '5px', background: 'rgba(255,255,255,.08)', borderRadius: '3px', margin: '6px 0 2px', position: 'relative' } }, el('i', { style: { position: 'absolute', top: 0, bottom: 0, left: o.backing >= 0 ? '50%' : (50 + o.backing / 2) + '%', width: Math.abs(o.backing) / 2 + '%', background: o.backing >= 0 ? '#5e9c62' : '#b0493d', borderRadius: '3px' } }))));
  }
}
