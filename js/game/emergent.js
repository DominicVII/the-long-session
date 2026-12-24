// The world moves without you. People are promoted by their own merit and their superiors' eye; the House chooses,
// now and then, someone to stand in the hall of the Greatest; and the people of Esopus make things (a carved bench,
// a painting of the river, a printed broadside) that end up in the rooms, to be read like any other relic.
// None of it is yours to decide alone. You may second a nomination and cast your vote, as one member among many.
import { rng, bus, el, clamp } from '../util.js';

const LADDER = {
  guard: ['Officer', 'Sergeant', 'Lieutenant', 'Captain of the Capitol Police'],
  staff: ['Aide', 'Senior aide', 'Deputy chief of staff'],
  worker: ['Hand', 'Senior hand', 'Manager'],
  press: ['Reporter', 'Senior correspondent', 'Bureau chief'],
};
const idOf = (n) => String(n.id ?? n.name);
export function worldOf(G) { const s = G.career.s; const W = (s.world ||= { promo: {}, greatest: { list: [], nom: [], vote: null, seconded: {} }, made: [] });
  // the hall as an uploaded save left it: everyone the House named before, in their order, kept ahead of anyone chosen since
  const L = (G.seed?.lore?.greatest || []).filter((g) => g && typeof g === 'object' && g.name);
  if (L.length) {
    const have = new Set(W.greatest.list.map((x) => x.name));
    const add = L.filter((g) => !have.has(g.name)).map((g) => ({ name: g.name, why: g.note || 'Named among the Greatest by an earlier Congress.', day: null, rank: g.rank, sealed: !!g.sealed, saved: true }));
    if (add.length) W.greatest.list = [...add, ...W.greatest.list];
    W.greatest.fromSave = true;
  }
  if (!G.seed?.from?.fresh && !W.greatest.list.some((g) => g.sealed)) {
    W.greatest.list.unshift({ name: 'Dominic Zachary Taylor', why: 'First Consul under God the Most High — sealed. A man. Not God.', day: null, rank: 1, sealed: true, saved: true });
  }
  if (W.greatest.list.length > 1) {
    const sealed = W.greatest.list.filter((g) => g.sealed).sort((a, b) => (a.rank || 1) - (b.rank || 1));
    const saved = W.greatest.list.filter((g) => g.saved && !g.sealed).sort((a, b) => (a.rank || 99) - (b.rank || 99));
    const since = W.greatest.list.filter((g) => !g.saved && !g.sealed);
    W.greatest.list = [...sealed, ...saved, ...since];
  }
  return W; }

// ---------------------------------------------------------------- promotions
function rankOf(G, n) { const W = worldOf(G), L = LADDER[n.role]; if (!L) return null; return L[Math.min(L.length - 1, W.promo[idOf(n)]?.k ?? 0)]; }
function applyRank(G, n) {
  const W = worldOf(G), pr = W.promo[idOf(n)]; if (!pr) return;
  const L = LADDER[n.role]; if (!L) return; const rank = L[Math.min(L.length - 1, pr.k)];
  const base = String(n.title || '').replace(/^(Officer|Sergeant|Lieutenant|Captain of the Capitol Police|Aide|Senior aide|Deputy chief of staff|Hand|Senior hand|Manager|Reporter|Senior correspondent|Bureau chief) \u00b7 /, '');
  n.title = `${rank} \u00b7 ${base}`; if (n.p) { n.p.rank = rank; (n.p.lines ||= {}).promo = `Made ${rank} on day ${pr.d}.`; }
}
function promotions(G) {
  const C = G.career, s = C.s, W = worldOf(G), r = rng('promo:' + s.day);
  if (r() > 0.22) return;
  const pool = (G.cast?.list || []).filter((n) => LADDER[n.role] && n.name && n.state !== 'gone' && !n.former && !/^(page|tour|town:former)/.test(String(n.id)));
  if (!pool.length) return;
  // merit: how steady and able they are, how long since they were last raised, and a little luck
  const score = (n) => { const t = n.p?.traits || {}; const pr = W.promo[idOf(n)]; return ((t.diligence ?? t.conscientiousness ?? 50) + (t.ambition ?? 50)) / 100 + Math.min(1, (s.day - (pr?.d ?? s.day - 60)) / 60) + r() * 0.8 - (pr?.k ?? 0) * 0.35; };
  const n = pool.sort((a, b) => score(b) - score(a))[0], L = LADDER[n.role], k = (W.promo[idOf(n)]?.k ?? 0) + 1;
  if (k >= L.length) return;
  W.promo[idOf(n)] = { k, d: s.day }; applyRank(G, n);
  const t = `${n.name} is made ${L[k]}${n.role === 'worker' && n.job?.place ? ' at ' + n.job.place : n.role === 'guard' ? '' : ''}.`;
  C.wire?.(t, n.role === 'guard' ? 'Capitol Police orders' : n.role === 'press' ? 'The Press Gallery' : 'The Esopus Courier'); C.log(t, 'town');
}

// ---------------------------------------------------------------- the Greatest
const GAP = 90;   // the House chooses about once a season
function nominees(G) {
  const s = G.career.s, W = worldOf(G), done = new Set(W.greatest.list.map((x) => x.name)), out = [];
  for (const f of s.formerList || []) if (!done.has(f.name) && (f.seats?.length || 0) >= 1) out.push({ name: f.name, why: `${f.last}${f.seats?.length > 1 ? ', after ' + f.seats.length + ' seats' : ''}. ${f.how || ''}`.trim(), party: f.party });
  for (const r of G.seed.relics || []) { const m = /^\u201c([^,]+), ([^,]+), (\d+) terms?\. ([^\u201d]+)\u201d$/.exec(r.d || ''); if (m && !done.has(m[1]) && !out.some((x) => x.name === m[1])) out.push({ name: m[1], why: `${m[2]}, ${m[3]} terms. ${m[4]}`, terms: +m[3] }); }
  return out;
}
function greatestDay(G) {
  const C = G.career, s = C.s, W = worldOf(G), Gr = W.greatest, r = rng('greatest:' + s.day);
  if (!Gr.vote && (s.day - (Gr.last ?? (s.day - GAP + 10))) >= GAP) {
    const pool = nominees(G).sort((a, b) => (b.terms || 0) - (a.terms || 0) + (r() - 0.5) * 6).slice(0, 4);
    if (pool.length >= 2) { Gr.nom = pool.map((x) => ({ ...x, votes: 0 })); Gr.vote = s.day + 7; Gr.seconded = {}; const t = `The House opens nominations for the hall of the Greatest: ${pool.map((x) => x.name).join(', ')}. The House votes in a week.`; C.wire?.(t, 'The House'); C.log(t, 'house'); }
  }
  if (Gr.vote && s.day >= Gr.vote) {
    // the members vote: by party lean, by the record, and by what you did to second one
    const H = C.house?.seats || [], parts = Gr.nom.map((x) => ({ x, v: 0 }));
    for (const seat of H) { const rr = rng('gv:' + s.day + ':' + seat.id + seat.state)(); let best = null, bv = -1; for (const p of parts) { const v = (p.x.terms || 3) / 10 + (p.x.party && p.x.party === seat.party ? 0.35 : 0) + (Gr.seconded[p.x.name] ? 0.18 : 0) + rr * 0.9 * ((p.x.name.length % 5) / 5 + 0.5); if (v > bv) { bv = v; best = p; } } if (best) best.v++; }
    if (Gr.mine) { const m = parts.find((p) => p.x.name === Gr.mine); if (m) m.v++; }
    parts.sort((a, b) => b.v - a.v); const w = parts[0];
    Gr.list.push({ name: w.x.name, why: w.x.why, day: s.day, votes: parts.map((p) => [p.x.name, p.v]) }); Gr.last = s.day; Gr.vote = null; Gr.nom = []; Gr.mine = null;
    W.made.push({ k: 'greatest', t: `The Greatest: ${w.x.name}`, d: `\u201c${w.x.name}. ${w.x.why} Chosen by the House on day ${s.day}, ${w.v} votes of ${H.length}.\u201d`, room: 'corridor', day: s.day, by: 'The House' });
    const t = `${w.x.name} is chosen for the hall of the Greatest, ${w.v} votes to ${parts[1]?.v ?? 0}. The sculptors start on the marble this week.`; C.wire?.(t, 'The House'); C.log(t, 'house');
    bus.emit('greatest', w.x.name); dressStatues(G);
  }
}
// the two niches in the statuary corridor hold the latest two of the Greatest, carved in their likeness
export function dressStatues(G) {
  const W = worldOf(G), L = W.greatest.list.filter((g) => !g.sealed).slice(-2); if (!L.length || !G.niche?.length || !G.rebuildNiche) return;
  L.forEach((g, i) => { const p = (G.seed.people || []).find((x) => x.name === g.name); try { G.rebuildNiche(i, p?.look || null, g.name); } catch (e) { console.warn('statue', e); } });
}

// ---------------------------------------------------------------- makers
const WORKS = {
  'Baker': [['A sugar model of the Capitol', 'piped in white icing, the dome a little lopsided; it is meant to last the week and will not', 'district']],
  'Tailor and cutter': [['A bolt of party cloth', 'woven in the colours of every party in the House, side by side, with a note: \u201cFor whoever needs a coat that agrees with everyone\u201d', 'district']],
  'Printer at the Courier': [['A printed broadside', 'the week\u2019s votes set in large type with every member\u2019s name, so that nobody can say they did not know', 'district']],
  'Ironmonger': [['A wrought-iron boot scraper', 'for the Capitol door, with the date and the maker\u2019s mark; the doorkeepers have started using it', 'corridor']],
  default: [['A painting of the river', 'oil on board, the water up to the second step and the bakery\u2019s awning bright against it, signed in the corner', 'district'], ['A carved bench end', 'walnut, cut with the names of the families on Elm Street; it has been fitted to a bench and sat on already', 'district'], ['A hand-bound book of recipes', 'collected from the kitchens of Esopus, every dish with the name of the person who taught it', 'district']],
};
function makers(G) {
  const C = G.career, s = C.s, W = worldOf(G), r = rng('make:' + s.day); if (r() > 0.08) return;
  const pool = (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.job && n.name); if (!pool.length) return;
  const n = pool[Math.floor(r() * pool.length)], trade = (n.job.trade || '').replace(/,.*$/, ''), L = WORKS[trade] || WORKS.default;
  const [t, d, room] = L[Math.floor(r() * L.length)]; if (W.made.some((m) => m.t === t && m.by === n.name)) return;
  W.made.push({ k: 'made', t, d: `${d}. Made by ${n.name}, ${n.job.trade.toLowerCase()}, and given on day ${s.day}.`, room, day: s.day, by: n.name });
  C.log(`${n.name} made ${t.toLowerCase()} and gave it to the ${room === 'corridor' ? 'Capitol' : 'district office'}.`, 'town');
  G.ui?.toast?.(`${n.name} has made something for the ${room === 'corridor' ? 'Capitol' : 'district office'}: ${t.toLowerCase()}.`, '', 5000);
}
// made things sit in the rooms with the relics, read the same way
export const madeRelics = (G) => (worldOf(G).made || []).map((m, i) => ({ ...m, i: 'm' + i }));

export function startEmergent(G) {
  const all = () => { for (const n of G.cast?.list || []) applyRank(G, n); };
  setTimeout(() => { all(); dressStatues(G); }, 1500);
  bus.on('newday', () => { try { promotions(G); greatestDay(G); makers(G); all(); } catch (e) { console.warn('emergent', e); } });
}

// the phone page: the hall of the Greatest, the nominations, and who has been raised lately
export function greatestView(G, b, redraw) {
  const C = G.career, s = C.s, W = worldOf(G), Gr = W.greatest;
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'The Greatest'), el('p', { style: { fontSize: '13px', opacity: 0.8 } }, 'About once a season the House opens nominations for the hall of the Greatest in the statuary corridor. The two most recent are carved for the niches. You may second a nomination and cast your vote; the House decides.'));
  if (Gr.vote) {
    b.append(head(`Nominations: the House votes on day ${Gr.vote}`));
    for (const x of Gr.nom) b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, x.name), el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, x.why),
      el('div', { class: 'acts' },
        el('button', { class: 'btn small', disabled: Gr.seconded[x.name] ? true : null, onclick: () => { Gr.seconded[x.name] = s.day; C.log(`You seconded the nomination of ${x.name} for the Greatest.`, 'house'); redraw(); } }, Gr.seconded[x.name] ? 'Seconded' : 'Second it'),
        el('button', { class: 'btn small primary', disabled: Gr.mine === x.name ? true : null, onclick: () => { Gr.mine = x.name; redraw(); } }, Gr.mine === x.name ? 'Your vote' : 'Vote for'))));
  } else b.append(el('p', { class: 'note' }, Gr.last ? `The next nominations open around day ${Gr.last + GAP}.` : 'No nominations are open. They open about once a season.'));
  if (Gr.list.length) { b.append(head('In the hall')); const sealed = Gr.list.filter((g) => g.sealed), saved = Gr.list.filter((g) => g.saved && !g.sealed), since = Gr.list.filter((g) => !g.saved && !g.sealed).reverse(); for (const g of [...sealed, ...saved, ...since]) b.append(el('div', { class: 'item' }, el('div', { style: { fontWeight: 600 } }, `${g.rank && g.saved ? g.rank + '. ' : ''}${g.name}${g.sealed ? ' \u00b7 sealed' : g.day != null ? ` \u00b7 day ${g.day}` : ' \u00b7 from your record'}`), el('div', { style: { fontSize: '12.5px', opacity: 0.85 } }, g.why))); }
  const pr = Object.entries(W.promo).sort((a, c) => c[1].d - a[1].d).slice(0, 10);
  if (pr.length) { b.append(head('Raised lately')); for (const [id, x] of pr) { const n = (G.cast?.list || []).find((m) => idOf(m) === id); if (n) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0' } }, `Day ${x.d}: ${n.name}, ${LADDER[n.role]?.[x.k] || ''}`)); } }
  if (W.made.filter((m) => m.k === 'made').length) { b.append(head('Made in Esopus')); for (const m of W.made.filter((x) => x.k === 'made').slice(-8).reverse()) b.append(el('div', { style: { fontSize: '12.5px', padding: '3px 0' } }, `${m.t}: ${m.d}`)); }
}
