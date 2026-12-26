// The books on the shelves, written by the country's own people: members past and present, the writers of the
// papers, the townspeople. Histories of the states from their own records, the chronicle of the Republic from its
// annals, the tales told about the First Consul, memoirs of members, novels of Esopus, verse, and cookery by state.
// Every bookcase holds its own few, always the same ones; take one down and read it through.
import { rng, el } from '../util.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];

function authors(G) {
  const s = G.career.s, out = [];
  for (const p of G.seed.people || []) if (p.name && p.name !== G.seed.you?.name) out.push({ name: p.name, bg: p.bg, state: p.state, role: p.role, house: p.house, terms: p.terms, say: p.lines?.say });
  for (const f of s.formerList || []) if (f.name) out.push({ name: f.name, state: f.state, role: f.role || 'a former member', former: true });
  for (const n of (G.cast?.list || []).slice(0, 300)) if (n.wset === 'esopus' && n.name && n.job) out.push({ name: n.name, bg: n.job?.title, state: 'Nieuw Oranje', role: n.job?.title });
  return out;
}

const GENRES = ['history', 'chronicle', 'tales', 'memoir', 'novel', 'verse', 'cookery', 'novel', 'memoir', 'history'];
export function bookOf(G, key) {
  const r = rng('book:' + key), S = G.seed, s = G.career.s, A = authors(G), a = pick(r, A) || { name: 'Anonymous' };
  const g = pick(r, GENRES), st = (S.states || []).find((x) => x.n === a.state) || pick(r, S.states || [{ n: 'Nieuw Oranje', note: '' }]);
  const y0 = S.clock?.year0 || 1812, year = y0 + Math.floor(r() * Math.max(1, Math.floor((s.day || 541) / 365) + 1));
  const P = [];
  if (g === 'history') {
    const races = (S.raceBook || []).filter((x) => x.st === st.n).slice(-8);
    P.push(`${st.n}. ${st.note || ''}`, `It sends ${st.seats} members to the House. Its people hold to the ${st.creed === 'latin' ? 'old Latin rite' : st.creed === 'consul' ? 'Consular Rite' : st.creed || 'faith of their fathers'}, and its manners are ${st.cult || 'its own'}. About ${st.pop} million live there, and they do not all agree with each other, which this book will try to show.`);
    if (races.length) P.push('Its elections, as the returns record them:\n\n' + races.map((x) => `In the ${x.c}th Congress, ${x.k === 'gov' ? 'for Governor' : x.k === 'house' ? 'for the House' : 'for the Republic'}: ${x.w} (${x.p}), by ${x.m} points.`).join('\n'));
    P.push(`What the state wants from the capital is what it has always wanted: ${st.bill ? 'the ' + st.bill + ', and to be listened to before it is taxed' : 'to be listened to before it is taxed'}. Its unrest, the statisticians say, stands at ${Math.round(st.unrest || 0)} in a hundred. The author would put it higher.`);
    return { key, t: pick(r, [`A History of ${st.n}`, `${st.n}: Its People and Its Votes`, `The Making of ${st.n}`]), by: a.name, g: 'history', year, P, state: st.n };
  }
  if (g === 'chronicle') {
    const an = (s.annals || S.annals || []).slice().sort((x, y) => x.d - y.d), start = Math.floor(r() * Math.max(1, an.length - 12)), seg = an.slice(start, start + 12);
    P.push('A chronicle of the Republic, day by day, from the papers and the Record. The author has added nothing and left out only what was printed twice.');
    for (let i = 0; i < seg.length; i += 4) P.push(seg.slice(i, i + 4).map((x) => `Day ${x.d}. ${x.t}`).join('\n\n'));
    return { key, t: pick(r, ['The Republic in Its Own Words', 'A Chronicle of the Long Session', 'Days of the Congress']), by: a.name, g: 'chronicle', year, P, state: st.n };
  }
  if (g === 'tales') {
    const T = S.lore?.tales || [];
    P.push('What people say of the First Consul, set down as they say it. None of it is sworn to. All of it is believed somewhere.');
    for (let i = 0; i < 3; i++) { const t = pick(r, T) || 'that he will come back'; P.push(`They say ${t}.\n\n${pick(r, ['An old woman in Zeeland told the author this over a fence, and would not give her name.', 'A dockhand in Esopus swore it on his mother, who was standing beside him and did not contradict him.', 'It is told in three states, in three ways, and in each the teller is sure the other two have it wrong.', 'The parish priest says it is nonsense, and then tells it better than anyone.'])}`); }
    return { key, t: pick(r, ['Tales of the First Consul', 'What They Say of the Bronze', 'Seven Remainders']), by: a.name, g: 'tales', year, P, state: st.n };
  }
  if (g === 'memoir') {
    P.push(`I was ${a.bg || 'nobody in particular'} before I was anything else, and I came to the capital from ${a.state || 'the country'} ${a.terms ? 'and stayed ' + a.terms + ' terms' : 'for a while'}. ${a.house ? 'My people are the ' + a.house + 's, and they have opinions about the capital that I will not print.' : ''}`);
    P.push(`The first thing they tell you in the House is where to sit. The second is who not to sit near. Nobody tells you the third thing, which is that the corridor decides more than the floor, and that the corridor has no minutes.`);
    if (a.say) P.push(`People ask me what I believe. I have said it on the floor and I will say it here: \u201c${String(a.say).slice(0, 260)}\u201d`);
    P.push(pick(r, ['I lost more votes than I won. I would cast every one of them again, bar two, and I will not say which.', 'If I have a regret it is the evenings. The House sat late, and my children grew up while I was voting on the drainage of somewhere I had never been.', 'I leave this for whoever sits in my seat after me. Read the bill. Then read it again. Then ask who wrote it.']));
    return { key, t: pick(r, [`${a.role ? 'From the Benches' : 'A Life'}`, 'The Corridor Has No Minutes', `Member for ${a.state || 'Somewhere'}`, 'Ayes and Noes']), by: a.name, g: 'memoir', year, P, state: st.n };
  }
  if (g === 'verse') {
    const things = ['the river', 'the bridge at Kings Bend', 'the bells of St. Willibrord\u2019s', 'the bread at dawn', 'the House at night', 'the first frost on Front Street', 'my mother\u2019s kitchen', 'the trains to the capital'];
    for (let i = 0; i < 4; i++) { const t = pick(r, things); P.push(`${t[0].toUpperCase() + t.slice(1)}\n\n${pick(r, ['It does not ask us anything.', 'I have seen it a thousand times.', 'Nobody built it for us.', 'In the morning it is still there.'])}\n${pick(r, ['It goes on, and we go with it,', 'And every time it is the first,', 'And yet it is the thing we keep,', 'And we stand by it in the cold,'])}\n${pick(r, ['as far as the next lamp.', 'and nobody says so.', 'which is all we were promised.', 'counting what we owe.'])}`); }
    return { key, t: pick(r, ['Poems of the River Towns', 'Front Street at Dawn', 'Bells and Ballots']), by: a.name, g: 'verse', year, P, state: st.n };
  }
  if (g === 'cookery') {
    const D = { dutch: ['erwtensoep, thick enough to stand a spoon in', 'stamppot with smoked sausage', 'oliebollen for the new year', 'herring, raw, with onions, standing up'], nordic: ['rye bread, three days in the making', 'salt cod with mustard', 'cardamom buns'], anglo: ['a pork pie with hot-water crust', 'a roast on Sunday, and soup from it on Monday', 'treacle tart'], latin: ['rice with saffron and whatever the market had', 'a stew of beans and pork', 'flan'] }[st.cult] || ['a soup of whatever is left', 'bread', 'a pie'];
    P.push(`The kitchens of ${st.n}, as its grandmothers keep them. Weights are given in the old measure. If you have no scales, use your hands; they did.`);
    for (const d of D.slice(0, 3)) P.push(`${d[0].toUpperCase() + d.slice(1)}.\n\nTake what is fresh. Take your time. ${pick(r, ['Do not let anyone hurry it.', 'Salt it more than you think.', 'Make twice as much: someone will come.', 'It is better the next day.'])} ${pick(r, ['Serve it hot, at a full table.', 'Eat it standing at the stove if no one is looking.', 'This is how it was made in ' + st.n + ' before anyone wrote it down.'])}`);
    return { key, t: `The ${st.n} Kitchen`, by: a.name, g: 'cookery', year, P, state: st.n };
  }
  // a novel of Esopus
  const hero = pick(r, ['a ferryman', 'a schoolteacher', 'a clerk at the Town Hall', 'a widow who ran the bakery', 'a young member from the country', 'a reporter on the Courier']);
  P.push(`Chapter One\n\nThe river was high the spring ${hero} came to Esopus. ${pick(r, ['Nobody noticed, which suited everyone.', 'The whole of Front Street noticed, and said so.', 'It rained for eleven days, and on the twelfth the town met them properly.'])}`);
  P.push(`Chapter Two\n\n${pick(r, ['There was a letter that should not have been opened, and it was.', 'The vote at the Town Hall went the wrong way by one.', 'A stranger took the room above the chemist and paid a month in advance, in coin.'])} ${pick(r, ['By evening everyone knew, except the one person who should have.', 'By morning it was in the Courier, wrong in every particular but the one that mattered.', 'Nobody slept on Elm Street that night.'])}`);
  P.push(`Chapter Three\n\n${pick(r, ['On the bridge at Kings Bend, halfway across, the two of them finally spoke plainly.', 'At the Kings Bend Ground, in the noise of a match, it was easy to say what could not be said in a quiet room.', 'In the café, over a chess game neither of them was watching, it was settled.'])}\n\n${pick(r, ['The river went down. The town went on. That is the end of this part of it.', 'It was not the ending anyone wanted, but it was the one they had.', 'And in the spring, the river came up again, as it does.'])}`);
  return { key, t: pick(r, ['The Second Step', 'High Water', 'Front Street', 'The Ferryman\u2019s Daughter', 'A Room above the Chemist', 'Halfway Across']), by: a.name, g: 'novel', year, P, state: st.n };
}

export function read(G, b) {
  return new Promise((done) => {
    document.getElementById('bookread')?.remove();
    let pg = Math.min((G.career.s.bookmarks || {})[b.key] ?? -1, b.P.length - 1); const box = el('div', { id: 'bookread', style: { position: 'fixed', inset: '0', background: 'rgba(12,10,8,.78)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' } });
    const page = el('div', { style: { width: 'min(560px, 90vw)', height: 'min(720px, 84vh)', background: 'linear-gradient(#f4ecd8,#e9dfc6)', color: '#2a2218', padding: '44px 48px', boxSizing: 'border-box', font: '17px/1.6 Georgia, serif', boxShadow: '0 20px 60px rgba(0,0,0,.6)', display: 'flex', flexDirection: 'column', borderRadius: '2px 6px 6px 2px' } });
    const body = el('div', { style: { flex: '1', overflow: 'auto', whiteSpace: 'pre-line' } }), foot = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', opacity: 0.8, marginTop: '14px' } });
    // a close button that is always there, and the mouse set free to use it (without the pause menu taking over)
    const X = el('button', { 'aria-label': 'Close the book', style: { position: 'absolute', top: '14px', right: '18px', background: 'rgba(0,0,0,.55)', color: '#f4ecd8', border: '1px solid rgba(244,236,216,.35)', borderRadius: '6px', padding: '6px 12px', cursor: 'pointer', font: '14px var(--sans,system-ui)' }, onclick: () => close() }, '\u2715 Close  (Esc / B)');
    const hint = el('div', { style: { position: 'absolute', bottom: '12px', left: '50%', transform: 'translateX(-50%)', color: 'rgba(244,236,216,.7)', font: '12px var(--sans,system-ui)' } }, 'Turn pages: \u2190 \u2192, A / D, or LB / RB and the D-pad on a controller');
    page.append(body, foot); box.append(page, X, hint); document.body.append(box);
    G._noMenuOnUnlock = true; try { document.exitPointerLock?.(); } catch (e) { }
    const close = () => { window.removeEventListener('keydown', key, true); box.remove(); { const BM = (G.career.s.bookmarks ||= {}); if (pg >= b.P.length - 1) delete BM[b.key]; else BM[b.key] = pg; } setTimeout(() => { G._noMenuOnUnlock = false; }, 300); const s = G.career.s; (s.read ||= []).includes(b.key) || s.read.push(b.key); done(); };
    const go = (d) => { pg = Math.max(-1, Math.min(b.P.length - 1, pg + d)); show(); };
    function show() {
      body.innerHTML = '';
      if (pg < 0) body.append(el('div', { style: { textAlign: 'center', marginTop: '22%' } }, el('div', { style: { font: 'italic 30px/1.2 Georgia, serif', marginBottom: '18px' } }, b.t), el('div', { style: { fontSize: '16px' } }, `by ${b.by}`), el('div', { style: { fontSize: '13px', opacity: 0.6, marginTop: '30px' } }, `${b.g[0].toUpperCase() + b.g.slice(1)} \u00b7 ${b.year}`)));
      else body.append(b.P[pg]);
      foot.innerHTML = '';
      const bs = { background: '#3a2c1c', color: '#f4ecd8', border: 'none', padding: '6px 14px', borderRadius: '4px', cursor: 'pointer', font: '14px var(--sans,system-ui)' };
      foot.append(el('button', { style: { ...bs, opacity: pg < 0 ? 0.3 : 1 }, onclick: () => go(-1) }, '\u2190 Back'), el('span', null, pg < 0 ? 'Title page' : `${pg + 1} / ${b.P.length}`), pg < b.P.length - 1 ? el('button', { style: bs, onclick: () => go(1) }, 'Turn \u2192') : el('button', { style: bs, onclick: close }, 'Put it back'));
    }
    const key = (e) => { if (e.key === 'Escape' || e.key === 'Backspace') { e.stopPropagation(); e.preventDefault(); close(); } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(1); } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); go(-1); } };
    window.addEventListener('keydown', key, true); show();
  });
}

export async function shelfScene(G, sp) {
  // the academies' libraries keep their own shelves: two service manuals or histories to every general book
  let rid = ''; try { rid = String(G.B?.roomAt?.(sp.x, sp.y, sp.z)?.id || ''); } catch (e) { /* */ }
  const svc = /^(college:|co:|mc:|ae:mc|cabinet:ae:mc|press:ae:mc)/.test(rid) ? 'army' : /^(na:|naval|ae:na|cabinet:ae:na|press:ae:na)/.test(rid) ? 'navy' : null;
  const BW = await import('./bookwriter.js');
  const ui = G.ui, B = [0, 1, 2].map((k) => BW.volume(G, bookOf(G, `${sp.i}:${k}`), svc && k < 2 ? { svc } : {}));
  const bm = G.career.s.bookmarks || {};
  const i = await ui.say({ name: 'The bookcase', role: '', line: svc ? 'Service manuals and histories, worn at the corners, and one book that is not.' : 'Three spines at eye level that look read.', choices: [...B.map((b) => ({ t: `\u201c${b.t}\u201d`, sub: `${b.g}, by ${b.by} \u00b7 ${b.P.length} pages${bm[b.key] > 0 ? ' \u00b7 bookmarked at ' + (bm[b.key] + 1) : ''}` })), { t: 'Ask the Engine to write a book on something else' }, ...((G.career.s.engineBooks || []).length ? [{ t: 'Your books from the Engine', sub: `${G.career.s.engineBooks.length} kept` }] : []), { t: 'Leave them' }] });
  ui.endTalk();
  if (i < 3) await read(G, B[i]);
  else if (i === 3) { const EB = await import('./enginebook.js'); await EB.commission(G); }
  else if (i === 4 && (G.career.s.engineBooks || []).length) { const EB = await import('./enginebook.js'); await EB.myShelf(G); }
}
