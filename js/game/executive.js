// The executive's own work, as the original had it at the desk: choose the cabinet (three names for a post, an
// interview, the Senate's vote), fill a seat on the High Court when one falls vacant, clemency for three people with
// towns, a treaty for the Senate's advice and consent, a call to a foreign capital, and your party called in.
// Each comes back as the day's business, and each moves something you can see: the room, the wire, the realms.
import { rng, bus, clamp, freeFirst, freeLast } from '../util.js';
import { REALMS } from './state.js';
import { randomLook } from '../actors/rig.js';
import { appoint } from './offices.js';

const POSTS = ['Secretary of State', 'Secretary of the Treasury', 'Secretary of War', 'Attorney General', 'Secretary of the Interior', 'Secretary of Commerce', 'Secretary of Labour', 'Secretary of Agriculture', 'Postmaster General', 'Secretary of the Navy', 'Chief of Staff'];
const AX = { 'Secretary of State': 3, 'Secretary of the Treasury': 0, 'Secretary of War': 2, 'Attorney General': 1, 'Secretary of the Interior': 3, 'Secretary of Commerce': 0, 'Secretary of Labour': 3, 'Secretary of Agriculture': 0, 'Postmaster General': 1, 'Secretary of the Navy': 2, 'Chief of Staff': 1 };
const AXN = [['the economy', 'the market left to itself', 'the state steering the market'], ['liberty', 'order first', 'the citizen left alone'], ['defence', 'a small army and talk', 'a strong army'], ['welfare', 'people looking after their own', 'relief for those who need it']];
const BG = ['a county sheriff', 'a river-town banker', 'a schoolmaster for thirty years', 'a harbour engineer', 'a judge on the circuit', 'a general, retired', 'a union organiser', 'a mill owner', 'a professor of law', 'a newspaper editor', 'a mayor of a mill town', 'a diplomat in the Horn League', 'a country doctor', 'a grain merchant'];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const words = (pos) => { const out = []; (pos || []).forEach((v, i) => { if (Math.abs(v) >= 22) out.push(v > 0 ? AXN[i][2] : AXN[i][1]); }); return out.length ? out.join(', ') : 'the middle of every road'; };
const near = (a, b) => { let d = 0; for (let i = 0; i < 4; i++) d += Math.abs((a?.[i] || 0) - (b?.[i] || 0)); return 100 - d / 4; };
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
const btn = (t, fn, cls = 'btn') => { const b = el('button', cls, t); b.type = 'button'; b.onclick = fn; return b; };
const acts = (...b) => { const a = el('div', 'acts'); a.style.flexWrap = 'wrap'; a.append(...b); return a; };

export function execOf(G) {
  const s = G.career.s;
  if (!s.exec) s.exec = { people: [], cab: {}, vac: null, treaty: null, calls: {}, mercy: {}, seq: 0 };
  const E = s.exec; E.people = E.people || []; E.cab = E.cab || {};
  for (const p of E.people) if (!G.seed.people.some((x) => x.id === p.id)) G.seed.people.push(p);   // the people you brought in stay in the world
  surgeonGeneral(G, E);
  for (const t of POSTS) if (!E.cab[t]) { const h = G.seed.people.find((x) => x.role === t); if (h) E.cab[t] = h.id; }
  return E;
}
// The Surgeon General, Brandi de Lorraine: a fixed post, not one the executive fills or empties. She heads the Medical
// Corps, its highest-ranking medical officer, and sits in the cabinet. She wears the Corps' mint scrubs, her ribbons
// over the left breast as an officer wears them, a stethoscope and her card; light-brown hair, straight to the shoulder.
export const SG_ID = 77007;
export function surgeonGeneral(G, E = null) {
  const S = G.seed; S.people ||= [];
  let p = S.people.find((x) => x.id === SG_ID);
  if (!p) {
    const look = randomLook(SG_ID, { fem: true });
    look[0] = 0xe9c3a6; look[1] = 0x5fae9c; look[2] = 0x5fae9c; look[3] = 0x74583f; look[4] = 1.66; look[6] = 1; look[7] = 4; look[8] = 0; look[9] = 0x5a4030; look[19] = 2; look[20] = 0x5fae9c; look[18] = 0.42;
    look[32] = [[0xc81e2a, 0xffffff, 0xc81e2a], [0x1f3a6e, 0xe8c45a, 0x1f3a6e], [0xffffff, 0xc81e2a, 0xffffff], [0x2f6b3a, 0xffffff, 0x2f6b3a], [0x7a1a28, 0xe8c45a, 0x7a1a28], [0x1d6f7a, 0xffffff, 0x1d6f7a], [0xe8c45a, 0x1f3a6e, 0xe8c45a], [0xffffff, 0x1d6f7a, 0xffffff], [0xc81e2a, 0x1f3a6e, 0xc81e2a]];
    const town = (S.states || [])[0]?.n || 'the capital';
    p = { id: SG_ID, kind: 'civ', name: 'Brandi de Lorraine', party: 'IND', state: town, role: 'Surgeon General', room: 'away', bg: 'a surgeon who rose through the Medical Corps to command it', pos: [0, 0, 0, 30], look, gait: 0.55, fixed: true,
      traits: { ambition: 60, conviction: 88, loyalty: 80, temper: 30 },
      lines: { town, bio: 'Brandi de Lorraine, Surgeon General: the highest-ranking medical officer of the Republic and head of the Medical Corps.', say: 'Tell me who is hurt and where. The rest we can argue after.', thought: 'Every ward I walk through is someone\u2019s whole world tonight.' },
      rel: [0, 40, 0, 0], goal: { k: 'own', t: 'a field hospital within reach of every line, and a medical school worthy of the Corps' }, fear: { k: 'own', t: 'the wounded who wait too long' } };
    S.people.push(p);
  }
  p.role = 'Surgeon General'; p.fixed = true;
  if (Array.isArray(p.look)) { p.look[1] = p.look[2] = p.look[20] = 0x5fae9c; p.look[3] = 0x74583f; p.look[19] = 2; p.look[6] = 1; p.look[7] = 4; }
  if (E) E.cab['Surgeon General'] = SG_ID;
  return p;
}
export const holder = (G, post) => { const a = (G.career.s.appointed || []).filter((x) => x.role === post).at(-1), id = a ? a.id : execOf(G).cab[post]; return id != null ? G.seed.people.find((x) => x.id === id) : null; };

// someone who put their name forward: a whole person, with a town, a past and a view
function candidate(G, post, i, salt) {
  const s = G.career.s, E = execOf(G), r = rng('cand:' + post + ':' + salt + ':' + i), NP = G.seed.namePool || {};
  const fN = freeFirst(NP.first || ['Anna'], G.seed), lN = freeLast(NP.last || ['Vos'], G.seed);
  const states = (G.seed.states || []).map((x) => x.n), ax = AX[post] ?? 0;
  const pos = [0, 1, 2, 3].map(() => Math.round((r() - 0.5) * 60)); pos[ax] = i === 0 ? 45 + Math.round(r() * 20) : i === 1 ? -45 - Math.round(r() * 20) : Math.round((r() - 0.5) * 16);
  const party = pick(r, ['FED', 'COM', 'OWN', 'IND']), id = 91000 + (E.seq = (E.seq || 0) + 1) * 3 + i;
  const name = `${pick(r, fN)} ${pick(r, lN)}`, town = pick(r, states.length ? states : ['the capital']);
  return { id, kind: 'civ', name, party, state: town, role: `Nominee for ${post}`, room: 'away', bg: pick(r, BG), pos, look: randomLook(id * 7 + 3), gait: 0.5,
    traits: { ambition: Math.round(30 + r() * 60), conviction: Math.round(30 + r() * 60), loyalty: Math.round(30 + r() * 60), temper: Math.round(20 + r() * 70) },
    lines: { town, bio: `${name}, ${pick(r, BG)} from ${town}.`, say: 'I will serve, if the Senate lets me.', thought: `I could be ${post}. I keep saying it to myself to see if it sounds true.` },
    rel: [0, 30, 0, 0], goal: { k: 'own', t: `to be confirmed as ${post}` }, fear: { k: 'own', t: 'the file the Senate is reading' } };
}
function backers(c) { const L = []; const [e, l, d, w] = c.pos; if (e > 25) L.push('the mill trusts'); if (e < -25) L.push('the unions'); if (l > 25) L.push('the press'); if (l < -25) L.push('the constabulary'); if (d > 25) L.push('the army'); if (d < -25) L.push('the churches'); if (w > 25) L.push('the relief committees'); if (w < -25) L.push('the taxpayers\u2019 leagues'); return L; }
function odds(G, c) { const s = G.career.s; return Math.round(clamp(55 + (s.standing - 50) / 2 + (c.party === G.seed.you.party ? 8 : c.party === 'IND' ? 3 : -6) - Math.abs(c.pos[AX[c.role?.replace('Nominee for ', '')] ?? 0]) / 6, 15, 95)); }

// ---- the sheet for one post: who holds it, three names, an interview, a nomination
export function postSheet(G, post) {
  const C = G.career, s = C.s, E = execOf(G);
  const pending = (s.noms || []).find((n) => !n.done && n.seat === post);
  const salt = s.day + ':' + (E.seq || 0), cands = [0, 1, 2].map((i) => candidate(G, post, i, salt));
  return G.ui.sheet((doc, done) => {
    const h = holder(G, post);
    doc.append(el('div', 'kick', 'Appointments'), el('h2', null, `Who will be ${post}?`), el('p', 'note', h ? `${h.name} holds it now: ${h.bg || 'a long career'}, for ${words(h.pos)}.` : 'The post is empty. The department is run by its deputy until you send a name.'));
    if (pending) { doc.append(el('p', null, `${pending.name} is before the Senate for it; the vote is on day ${pending.vote}.`), acts(btn('Back', () => done(null)))); return; }
    doc.append(el('p', 'note', 'Three people have put their names forward. The Senate votes three days after you send one.'));
    for (const c of cands) {
      const it = el('div', 'item'), say = el('p', 'note'), b = backers(c), o = odds(G, c);
      it.append(el('div', 'h', `${c.name} \u00b7 ${c.party} \u00b7 ${c.state}`), el('div', 'note', `${c.bg[0].toUpperCase() + c.bg.slice(1)}. Stands for ${words(c.pos)}. Backed by ${b.length ? b.join(' and ') : 'no organised group'}. Their chances in the Senate: about ${o} in 100.`), say);
      it.append(acts(btn('Interview', () => { const v = c.pos[AX[post] ?? 0], A = AXN[AX[post] ?? 0]; say.textContent = `\u201c${Math.abs(v) < 14 ? `On ${A[0]} I follow the evidence and the room. I would rather tell you that than a doctrine.` : `On ${A[0]} I will be plain: I am for ${v > 0 ? A[2] : A[1]}, and the department will feel it from the first week.`} ${c.traits.temper > 65 ? 'I will argue with you in private. Never in public.' : 'You will hear the bad news from me first.'}\u201d`; }, 'btn small'),
        btn(`Send ${c.name.split(' ')[0]}\u2019s name to the Senate`, () => { nominate(G, post, c, h); done(null); G.ui.toast(`${c.name}\u2019s name is before the Senate. The vote is on day ${s.day + 3}.`, 'gold'); }, 'btn small primary')));
      doc.append(it);
    }
    doc.append(acts(btn('Not today', () => done(null))));
  });
}
function nominate(G, post, c, h) {
  const C = G.career, s = C.s, E = execOf(G);
  c.role = `Nominee for ${post}`; E.people.push(c); G.seed.people.push(c);
  s.noms = s.noms || [];
  s.noms.push({ seat: post, seatId: h ? h.id : null, name: c.name, id: c.id, day: s.day, vote: s.day + 3, exec: 1 });
  C.wire(`The ${G.title || 'President'} nominates ${c.name} as ${post}`, 'The Republic Record'); C.note(`Nominated ${c.name}, ${c.bg}, as ${post}.`); C.log(`You sent ${c.name}'s name to the Senate for ${post}.`, 'exec');
}
// the Senate's vote on an executive nomination (posts with nobody in them, and anyone brought in from outside)
function voteNoms(G) {
  const C = G.career, s = C.s, E = execOf(G);
  for (const nm of (s.noms || []).filter((x) => x.exec && !x.done && x.vote <= s.day)) {
    const c = G.seed.people.find((x) => x.id === nm.id); if (!c) { nm.done = true; continue; }
    const p = odds(G, c) / 100, r = rng('vote:' + nm.id)(), sen = (G.seed.senate || []).length || 46;
    const aye = clamp(Math.round(sen * (p * 0.7 + 0.15 + (r - 0.5) * 0.25)), 0, sen); nm.done = true; nm.aye = aye; nm.ok = aye > sen / 2;
    if (nm.ok) {
      const post = nm.seat; c.role = post; c.room = 'exec';
      if (nm.seatId != null) { (s.appointed = s.appointed || []).push({ seatId: nm.seatId, id: c.id, role: post, day: s.day, old: G.seed.people.find((x) => x.id === nm.seatId)?.name }); try { appoint(G, s.appointed[s.appointed.length - 1]); } catch (e) { console.warn(e); } }
      E.cab[post] = c.id;
      C.wire(`The Senate confirms ${c.name} as ${post}, ${aye} to ${sen - aye}`, 'The Republic Record'); C.log(`The Senate confirmed ${c.name} as ${post}, ${aye} to ${sen - aye}.`, 'exec'); C.nudge('standing', 1, 0, 100);
      bus.emit('notify', { from: 'The Senate', text: `${c.name} is confirmed as ${post}, ${aye} to ${sen - aye}. They take the oath tomorrow morning.` });
    } else { c.role = `Former nominee for ${post}`; C.wire(`The Senate rejects ${c.name} for ${post}, ${aye} to ${sen - aye}`, 'The Republic Record'); C.nudge('standing', -2, 0, 100); bus.emit('notify', { from: 'The Senate', text: `The Senate rejects ${c.name} for ${post}, ${aye} to ${sen - aye}.` }); }
  }
  // a High Court nomination
  const V = E.vac;
  if (V && V.nom && s.day >= V.vote) {
    const c = G.seed.people.find((x) => x.id === V.nom); const sen = (G.seed.senate || []).length || 46;
    const p = c ? odds(G, c) / 100 : 0.5, aye = clamp(Math.round(sen * (p * 0.7 + 0.15 + (rng('bench:' + V.nom)() - 0.5) * 0.25)), 0, sen), ok = aye > sen / 2;
    if (ok && c) { c.role = 'Associate Justice'; c.room = 'court'; if (V.seatId != null) { (s.appointed = s.appointed || []).push({ seatId: V.seatId, id: c.id, role: 'Associate Justice', day: s.day, old: V.was }); try { appoint(G, s.appointed[s.appointed.length - 1]); } catch (e) { console.warn(e); } } E.vac = null; C.wire(`The Senate confirms ${c.name} to the High Court, ${aye} to ${sen - aye}`, 'The Republic Record'); bus.emit('notify', { from: 'The Senate', text: `${c.name} is confirmed to the High Court, ${aye} to ${sen - aye}.` }); }
    else { V.nom = null; V.fails = (V.fails || 0) + 1; C.wire(`The Senate rejects ${c?.name || 'the nominee'} for the High Court, ${aye} to ${sen - aye}`, 'The Republic Record'); bus.emit('notify', { from: 'The Senate', text: `The Senate rejects ${c?.name || 'your nominee'} for the High Court. The seat is still empty.` }); }
  }
}

// ---- the High Court: a seat falls vacant now and then; you nominate, the Senate votes five days later
function benchDay(G) {
  const s = G.career.s, E = execOf(G);
  if (E.vac || !G.isHead) return;
  const r = rng('benchvac:' + s.day); if (r() > 0.035) return;
  const J = G.seed.people.filter((x) => x.role === 'Associate Justice'); if (!J.length) return;
  const j = pick(r, J), how = pick(r, ['retired', 'died in office', 'stepped down for their health']);
  E.vac = { seatId: j.id, was: j.name, how, day: s.day, nom: null, vote: null };
  G.career.wire(`Justice ${j.name.split(' ').slice(-1)[0]} ${how}; a seat on the High Court is open`, 'The Republic Record');
  bus.emit('notify', { from: 'The Attorney General', text: `${j.name} has ${how}. There is a seat on the High Court to fill. Three names are on your desk.` });
}
export function benchSheet(G) {
  const C = G.career, s = C.s, E = execOf(G), V = E.vac;
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'The High Court'), el('h2', null, V ? 'A seat on the bench' : 'The bench is full'));
    const J = G.seed.people.filter((x) => /Justice/.test(x.role || ''));
    doc.append(el('p', 'note', J.map((j) => `${j.role === 'Chief Justice' ? 'Chief Justice ' : ''}${j.name} (${words(j.pos)})`).join('; ') + '.'));
    if (!V) { doc.append(el('p', null, 'No seat is open. Justices serve until they leave; when one does, the seat comes to your desk.'), acts(btn('Close', () => done(null)))); return; }
    doc.append(el('p', null, `${V.was} ${V.how} on day ${V.day}.`));
    if (V.nom) { const c = G.seed.people.find((x) => x.id === V.nom); doc.append(el('p', null, `${c?.name} is before the Senate. The Judiciary committee hears them; the Senate votes on day ${V.vote}.`), acts(btn('Close', () => done(null)))); return; }
    const salt = 'bench' + V.day + ':' + (V.fails || 0);
    for (const c of [0, 1, 2].map((i) => candidate(G, 'Attorney General', i, salt))) {
      c.bg = pick(rng(c.name), ['a judge on the circuit for twenty years', 'a professor of law', 'a state supreme court judge', 'a public defender', 'a solicitor general']);
      const it = el('div', 'item'), say = el('p', 'note');
      it.append(el('div', 'h', `${c.name} \u00b7 ${c.state}`), el('div', 'note', `${c.bg[0].toUpperCase() + c.bg.slice(1)}. Reads the law for ${words(c.pos)}. Agrees with you about ${Math.round(near(c.pos, G.seed.you.pos))} in 100. Senate chances about ${odds(G, c)} in 100.`), say,
        acts(btn('Ask how they treat precedent', () => { say.textContent = `\u201cPrecedent binds me until I can show why it should not. I am ${c.traits.temper > 60 ? 'stubborn, and I will say so' : 'careful, and I will say so'}.\u201d`; }, 'btn small'),
          btn('Nominate', () => { c.role = 'Nominee to the High Court'; E.people.push(c); G.seed.people.push(c); V.nom = c.id; V.vote = s.day + 5; C.wire(`The ${G.title || 'President'} nominates ${c.name} to the High Court`, 'The Republic Record'); C.log(`You nominated ${c.name} to the High Court.`, 'exec'); done(null); G.ui.toast(`${c.name} is nominated. The Senate votes on day ${s.day + 5}.`, 'gold'); }, 'btn small primary')));
      doc.append(it);
    }
    doc.append(acts(btn('Not today', () => done(null))));
  });
}

// ---- clemency: three names a week, each with a town
export function mercySheet(G) {
  const C = G.career, s = C.s, E = execOf(G), wk = Math.floor(s.day / 7), r = rng('mercy:' + wk), NP = G.seed.namePool || {};
  const fN = freeFirst(NP.first || ['Anna'], G.seed), lN = freeLast(NP.last || ['Vos'], G.seed), towns = (G.seed.states || []).map((x) => x.n);
  const CASES = [['served eleven years of fifteen for a warehouse theft; the family of the watchman is split', 1], ['a protest conviction from the spring; the papers have already taken sides', -1], ['a tax case the Attorney General calls sloppy and the county calls theft', 0], ['took two sacks from a ration depot to feed six children', 1], ['struck a foreman who had not paid the shift in a month', 0], ['wrote a pamphlet the court called sedition', -1]];
  const cases = [0, 1, 2].map((i) => { const c = CASES[(wk * 3 + i) % CASES.length]; return { id: wk + ':' + i, name: `${pick(r, fN)} ${pick(r, lN)}`, town: pick(r, towns.length ? towns : ['the capital']), t: c[0], pop: c[1] }; });
  const ag = holder(G, 'Attorney General');
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'Clemency'), el('h2', null, 'Three names, not a pile'), el('p', 'note', 'Each one has a town. The Attorney General speaks after, in their own voice.'));
    for (const c of cases) {
      const it = el('div', 'item'), out = el('p', 'note', E.mercy[c.id] ? (E.mercy[c.id] === 'g' ? 'Granted.' : 'Denied.') : '');
      it.append(el('div', 'h', `${c.name} \u00b7 ${c.town}`), el('div', 'note', c.t[0].toUpperCase() + c.t.slice(1) + '.'), out);
      if (!E.mercy[c.id]) it.append(acts(btn('Grant clemency', () => { E.mercy[c.id] = 'g'; C.nudge('approval', c.pop, 0, 100); C.nudge('standing', 0.5, 0, 100); C.log(`You granted clemency to ${c.name} of ${c.town}.`, 'exec'); C.wire(`Clemency for ${c.name} of ${c.town}`, 'The Republic Record'); out.textContent = `Granted. ${c.name} goes home to ${c.town}.${ag ? ` ${ag.name}: \u201c${(ag.pos?.[1] || 0) > 10 ? 'Mercy here is the law remembering it is about people.' : 'Mercy is yours to give. The county will not thank you for it.'}\u201d` : ''}`; it.querySelector('.acts')?.remove(); }, 'btn small primary'),
        btn('Deny', () => { E.mercy[c.id] = 'd'; C.nudge('approval', -c.pop * 0.5, 0, 100); C.log(`You denied clemency to ${c.name}.`, 'exec'); out.textContent = `Denied. The family in ${c.town} will hear it from a clerk.`; it.querySelector('.acts')?.remove(); }, 'btn small')));
      doc.append(it);
    }
    doc.append(acts(btn('Close', () => done(null))));
  });
}

// ---- a treaty: the realm's terms, who backs it, who objects, and the Senate's two thirds (treaties.js counts the votes
// by name, holds the vote two days later, and follows what the treaty does once it is in force)
export function weekTreaty(G) {
  const C = G.career, s = C.s, E = execOf(G), keys = Object.keys(REALMS), wk = Math.floor(s.day / 7);
  if (E.treaty && E.treaty.wk === wk) return E.treaty;
  // the realm whose turn it is, unless it is at war with us: then the next one round
  let k = keys[wk % keys.length]; for (let i = 0; i < keys.length; i++) { const c = keys[(wk + i) % keys.length]; if (!(s.dip?.realms?.[c]?.war)) { k = c; break; } }
  const ASK = { reach: ['grain at the old price', 'the river forts left unmanned', 'a seat at the tariff table'], marches: ['open passes for their herds', 'their courts trusted for their own people', 'no garrison past the fords'], horn: ['a lower duty on their cloth', 'free harbour for their ships', 'their merchants heard in our courts'], pale: ['the border survey redone', 'coal on credit', 'no soldiers within a day\u2019s ride'], rift: ['the refugees counted and fed', 'their envoy given a house', 'their dead brought home'], isles: ['the fishing banks shared', 'salt duty lifted', 'a lighthouse on the south reef'] };
  const GIVE = ['grain sold to us in a bad winter', 'their ports open to our ships', 'an end to raids on the border farms', 'their vote with us in the councils', 'coal and timber at the treaty price'];
  // last week's, if nobody decided it, lapses on the desk
  if (E.treaty && !E.treaty.done && !E.treaty.lapsed) { E.treaty.lapsed = true; s.realms[E.treaty.k] = clamp((s.realms[E.treaty.k] || 0) - 3, -100, 100); C.log(`The treaty with ${REALMS[E.treaty.k]} lapsed on your desk, undecided.`, 'exec'); }
  const A = ASK[k] || ASK.reach;
  return (E.treaty = { wk, k, ask: A[wk % A.length], give: GIVE[wk % GIVE.length], done: null });
}
export function treatySheet(G) {
  const C = G.career, s = C.s, E = execOf(G), T = weekTreaty(G), k = T.k, rn = REALMS[k], Rn = rn[0].toUpperCase() + rn.slice(1);
  return import('./treaties.js').then((TR) => G.ui.sheet((doc, done) => {
    const rel = Math.round(s.realms?.[k] || 0), A1 = TR.ART[T.ask] || {}, A2 = TR.ART[T.give] || {};
    const name = TR.treatyName(k, T.ask), title = name[0].toUpperCase() + name.slice(1);
    doc.append(el('div', 'kick', 'Treaties and foreign business'), el('h2', null, title), el('p', 'note', `${Rn} stands at ${rel} toward the Union. Advice and consent: two thirds of the Senate. The vote is two days after you send it.`));
    doc.append(el('p', null, `Article I. What they ask: ${T.ask}. ${A1.fx ? 'In force: ' + A1.fx + '.' : ''}`), el('p', null, `Article II. What they give: ${T.give}. ${A2.fx ? 'In force: ' + A2.fx + '.' : ''}`), el('p', null, 'Article III. Three years, renewable, with an exit on ninety days\u2019 notice.'));
    const cost = [A1.week ? `\u0192${Math.abs(A1.week)} thousand a week from the treasury` : '', A1.cash ? `\u0192${Math.abs(A1.cash)} thousand at signing` : ''].filter(Boolean);
    if (cost.length) doc.append(el('p', 'note', `What it costs: ${cost.join(', and ')}.`));
    // the whips' count, and the loudest voices on each side, by name and state
    const show = (res) => {
      const W = TR.whip(G, T, res), by = W.rows.slice().sort((a, b) => a.v - b.v);
      const box = el('div', 'note'); box.style.margin = '6px 0';
      box.append(el('div', null, `${res ? 'With a reservation on Article I' : 'As written'}: the whips count ${W.aye} for, ${W.nay} against${W.doubt ? `, ${W.doubt} of them unsure` : ''}. ${W.need} are needed. ${W.aye >= W.need ? (W.aye - W.need < 3 ? 'It would pass, narrowly.' : 'It would pass.') : `It is ${W.need - W.aye} short.`}`));
      if (!res) {
        const ag = by.filter((r) => !r.aye && r.why.some((x) => x[0] < 0)).slice(0, 3), fo = by.reverse().filter((r) => r.aye && r.why.some((x) => x[0] > 0)).slice(0, 3);
        for (const r of ag) box.append(el('div', null, `Against: Senator ${r.name} (${r.party}, ${r.st}): ${r.why.find((x) => x[0] < 0)[1]}.`));
        for (const r of fo) box.append(el('div', null, `For: Senator ${r.name} (${r.party}, ${r.st}): ${r.why.find((x) => x[0] > 0)[1]}.`));
      }
      return box;
    };
    const out = el('p', 'note', T.done || (T.held ? `You are holding it. ${Rn} will say you are stalling.` : '')); 
    const V = s.exec?.vote, past = (s.exec?.past || []).find((x) => x.wk === T.wk);
    if (V && V.wk === T.wk) out.textContent = `With the Senate. The vote is on day ${V.day}, in the evening.`;
    else if (past?.voted) out.textContent = past.voted.ok ? `Ratified, ${past.voted.aye} to ${past.voted.nay}. It is in force: the Diplomacy page follows what it does.` : `It fell short in the Senate, ${past.voted.aye} to ${past.voted.nay}; ${past.voted.need} were needed.`;
    if (!T.done) doc.append(show(false), show(true));
    doc.append(out);
    if (past?.voted?.roll) {
      const roll = el('details'); roll.append(el('summary', null, 'The roll call'));
      roll.append(el('div', 'note', past.voted.roll.map(([n, st, a]) => `${n} (${st}): ${a ? 'aye' : 'no'}`).join(' \u00b7 '))); doc.append(roll);
    }
    if (!T.done) doc.append(acts(...[['Send it to the Senate', false], ['Send it with a reservation', true], ['Hold it', null], ['Refuse it', -1]].map(([t, b]) => btn(t, () => {
      if (b === null) { if (!T.held) { s.realms[k] = clamp(rel - 2, -100, 100); T.held = s.day; C.log(`You hold the treaty with ${rn}.`, 'exec'); } out.textContent = `You hold it for now. ${Rn} will say you are stalling. It lapses at the end of the week if nothing is decided.`; return; }
      if (b === -1) { s.realms[k] = clamp(rel - 8, -100, 100); C.nudge('standing', 1, 0, 100); T.done = `You refuse it. Their envoy asks for a meeting.`; C.wire(`The Republic refuses the treaty ${rn} offered`, 'The Republic Record'); C.done('treaty'); }
      else TR.send(G, T, b);
      C.log(T.done, 'exec'); out.textContent = T.done; doc.querySelectorAll('.acts')[0]?.remove();
    }, b === false ? 'btn small primary' : 'btn small'))));
    doc.append(acts(btn('Close', () => done(null))));
  }));
}

// ---- a call to a foreign capital: their words, then yours
export function callSheet(G) {
  const C = G.career, s = C.s, E = execOf(G);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'The telephone'), el('h2', null, 'Call a foreign capital'), el('p', 'note', 'One call to each capital a day. What you say moves how they stand toward the Union.'));
    for (const [k, rn] of Object.entries(REALMS)) {
      const rel = Math.round(s.realms?.[k] || 0), it = el('div', 'item'), out = el('p', 'note');
      it.append(el('div', 'h', `${rn[0].toUpperCase() + rn.slice(1)} \u00b7 ${rel}`), out);
      if (E.calls[k] === s.day) out.textContent = 'You have spoken to them today.';
      else it.append(acts(...[['Warmly', 6, 0.4], ['Firmly', 2, 0.8], ['With a warning', -6, 1.2]].map(([t, d, v]) => btn(t, () => {
        const ok = rng('call:' + k + s.day)() < 0.65 + (rel > 0 ? 0.1 : -0.1); E.calls[k] = s.day;
        s.realms[k] = clamp(rel + (ok ? d : -Math.abs(d) / 2), -100, 100); if (d < 0) C.nudge('approval', v, 0, 100);
        out.textContent = ok ? `They hear you. ${d > 0 ? 'The line is warmer when you put it down.' : d < 0 ? 'A long silence, then: \u201cWe understand you.\u201d' : 'Business, plainly done.'}` : 'They take it badly. Their envoy will hear about it.';
        C.log(`You called ${rn}, ${t.toLowerCase()}.`, 'exec'); it.querySelector('.acts')?.remove();
      }, 'btn small'))));
      doc.append(it);
    }
    doc.append(acts(btn('Close', () => done(null))));
  });
}

// ---- your party called in: five members, how loyal, and a word with each
export function partySheet(G) {
  const C = G.career, s = C.s, mine = (G.seed.people || []).filter((m) => m.kind === 'member' && m.party === G.seed.you.party).slice(0, 6);
  return G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'Your party'), el('h2', null, 'They are not one voice'), el('p', 'note', `On the ${s.bill?.title || 'bill'}. A word costs a little influence and moves them.`));
    for (const m of mine) {
      const st = (C.rel(m.id)[0] || 0) > 20 ? 'y' : (C.rel(m.id)[0] || 0) < -10 ? 'n' : 'u', it = el('div', 'item'), out = el('p', 'note');
      it.append(el('div', 'h', `${m.name} \u00b7 ${m.state}`), el('div', 'note', `Loyalty ${m.traits?.loyalty ?? 50}. ${st === 'y' ? 'With you on the bill.' : st === 'n' ? 'Against you on the bill.' : 'Not yet decided.'}`), out,
        acts(btn('Ask for their vote', () => { const inf = Number.isFinite(s.influence) ? s.influence : 30; if (inf < 2) { out.textContent = 'You need 2 influence.'; return; } s.influence = inf - 2; C.bumpRel(m.id, (m.traits?.loyalty ?? 50) > 55 ? 8 : 4); out.textContent = `\u201c${(m.traits?.loyalty ?? 50) > 55 ? 'You have it. Do not make me regret it.' : 'I will think about it. Ask me again before the vote.'}\u201d`; bus.emit('whip'); }, 'btn small')));
      doc.append(it);
    }
    doc.append(acts(btn('Close', () => done(null))));
  });
}

// ---- the cabinet: every post, who holds it, and the pen to change it
export async function cabinetSheet(G) {
  execOf(G);
  for (;;) {
  const post = await G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'Your cabinet'), el('h2', null, 'Who runs the departments'), el('p', 'note', 'Choose who holds each post. Three names for each; the Senate confirms.'));
    for (const post of POSTS) {
      const h = holder(G, post), pend = (G.career.s.noms || []).find((n) => !n.done && n.seat === post), it = el('div', 'item');
      it.append(el('div', 'h', post), el('div', 'note', h ? `${h.name}${h.bg ? ', ' + h.bg : ''}. For ${words(h.pos)}.` : 'Empty.'), pend ? el('div', 'note', `${pend.name} before the Senate, vote on day ${pend.vote}.`) : acts(btn(h ? 'Replace' : 'Fill the post', () => done(post), 'btn small')));
      doc.append(it);
    }
    doc.append(acts(btn('Back', () => done(null))));
  });
  if (!post) return;
  await postSheet(G, post);
  }
}

// ---- the executive desk: everything the office does, in one place
export async function execDesk(G) {
  const s = G.career.s, E = execOf(G);
  // each choice opens its own page, and when it closes you are back here, until you close this page
  for (;;) {
  const fn = await G.ui.sheet((doc, done) => {
    doc.append(el('div', 'kick', 'The executive'), el('h2', null, 'The business of the office'));
    const row = (t, sub, fn) => { const b = btn(t, () => done(fn), 'btn'); b.style.textAlign = 'left'; b.style.display = 'block'; b.style.width = '100%'; b.append(el('div', 'note', sub)); doc.append(b); };
    const empty = POSTS.filter((p) => !holder(G, p)).length;
    row('Your cabinet', `${POSTS.length - empty} of ${POSTS.length} posts filled. Appoint or replace a secretary: three names, the Senate confirms.`, () => cabinetSheet(G));
    row('The High Court', E.vac ? (E.vac.nom ? 'Your nominee is before the Senate.' : `A seat is open: ${E.vac.was} ${E.vac.how}. Nominate.`) : 'The bench is full.', () => benchSheet(G));
    row('Clemency', 'Three lives this week.', () => mercySheet(G));
    row('A treaty for the Senate', E.treaty?.done && E.treaty.wk === Math.floor(s.day / 7) ? E.treaty.done : s.exec?.vote ? `With the Senate: the vote is on day ${s.exec.vote.day}.` : 'Advice and consent: this week\u2019s terms.', () => treatySheet(G));
    row('Call a foreign capital', 'Their words, then yours.', () => callSheet(G));
    row('Call your party in', 'They are not one voice.', () => partySheet(G));
    row('Orders, war, the address', 'Executive orders, a request for war, the report on the state of the Union.', () => import('./offices.js').then((m) => m.officesSheet(G, 'mine')));
    doc.append(acts(btn('Back to the desk', () => done(null))));
  });
  if (!fn) return;
  try { await fn(); } catch (e) { console.warn(e); }
  }
}

export function startExecutive(G) {
  try { execOf(G); } catch (e) { console.warn('exec', e); }
  bus.on('newday', () => {
    try {
      voteNoms(G); benchDay(G);
      const s = G.career.s, E = execOf(G);
      if (G.isHead && s.goals) {
        s.goals = s.goals.filter((g) => !['bench', 'cab', 'treaty'].includes(g.key));
        if (E.vac && !E.vac.nom) s.goals.push({ key: 'bench', t: `Nominate a justice to the High Court (${E.vac.was}\u2019s seat)`, room: 'exec', done: false });
        const empty = POSTS.filter((p) => !holder(G, p) && !(s.noms || []).some((n) => !n.done && n.seat === p));
        if (empty.length) s.goals.push({ key: 'cab', t: `Fill the cabinet: ${empty.length} posts empty (${empty[0]}${empty.length > 1 ? '\u2026' : ''})`, room: 'exec', done: false });
        { const T = weekTreaty(G); if (!T.done) s.goals.push({ key: 'treaty', t: `A treaty with ${REALMS[T.k]} waits for your decision`, room: 'exec', done: false }); }
      }
    } catch (e) { console.warn('exec day', e); }
  });
}
