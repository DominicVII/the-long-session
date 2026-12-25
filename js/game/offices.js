// The offices of the Union: who holds each one, what it may do alone, what only with others, and what never.
// The duties are the original game's own table (OFFICE_DUTIES). Your own office's powers act on the world here:
// an executive order, a request for war, a nomination, a pardon, an address. And two things the original's
// JUPITER left open: the Capitol Police as people with posts and shifts, and a uniform decreed to suit the form
// of the state.
import { el, clear, clamp, rng, bus, fmtTime, freeLast } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { reg, holderOf } from './careers.js';
import { REALMS } from './state.js';
import * as PE from './peoples.js';

export const DUTIES = {"pres": {"title": "President of the Union","duties": ["Signs or vetoes the bills Congress passes","Negotiates treaties","Nominates the cabinet, ambassadors and judges","Commands the armed forces","Grants pardons","Reports to the Union on its state"],"coop": [["the House and the Senate","a bill becomes law only if both pass it and the President signs it, or two thirds overrule a veto"],["the Senate","a treaty is ratified, and a cabinet officer, ambassador or judge confirmed, only with its consent"],["Congress","war must be declared and paid for by Congress"]],"limits": ["Makes no law","Rules on no case","Has no vote in Congress"]},"vp": {"title": "Vice President","duties": ["Presides over the Senate and casts the vote that breaks a tie","Stands ready to take the President's place"],"coop": [["the President","succeeds only if the President cannot serve"]],"limits": ["Has no other powers of their own"]},"cab": {"title": "Cabinet officer","duties": ["Runs one department of the executive","Carries out the laws that concern it","Advises the President on it"],"coop": [["the President","serves at the President's pleasure"],["the Senate","confirmed by it"]],"limits": ["Makes no law","Rules on no case","Speaks for the department, not for the Union"]},"speaker": {"title": "Speaker of the House","duties": ["Presides over the House and keeps its order","Recognises members and sets the floor schedule","Refers bills to committees"],"coop": [["the Senate","a bill must pass both houses"],["the Senate","articles of impeachment go to it for trial"]],"limits": ["Cannot pass a bill alone","Does not try impeachments"]},"house": {"title": "Representative","duties": ["Speaks and votes for one district","Introduces bills, and every bill to raise revenue begins in the House","Votes to impeach"],"coop": [["the Senate and the President","nothing the House passes becomes law without them"]],"limits": ["Cannot confirm or ratify","Cannot try an impeachment"]},"sen": {"title": "Senator","duties": ["Speaks and votes for a state","Confirms nominations and ratifies treaties by two thirds","Tries impeachments"],"coop": [["the House and the President","nothing the Senate passes becomes law without them"]],"limits": ["Cannot originate a revenue bill","Cannot impeach"]},"bench": {"title": "Justice","duties": ["Decides cases and constitutional questions","Rules a law valid or void"],"coop": [],"limits": ["Makes no law","Enforces nothing","Hears no case that is not brought"]},"gov": {"title": "Governor","duties": ["Runs the executive of one state","Signs or vetoes the state's bills","Makes the state's appointments and grants its pardons","Calls out the state's guard in an emergency"],"coop": [["the state legislature","state law needs both"],["the Union","federal money and federal law reach the state through its own officers"]],"limits": ["Makes no federal law","Cannot sit in judgement of a case"]}};

const FORM = (G) => { const f = String(G.seed?.nation?.form || 'republic').toLowerCase(); return /monarch|crown|king/.test(f) ? 'crown' : /consul/.test(f) ? 'consulate' : /democr/.test(f) ? 'democracy' : 'republic'; };
const FORM_NAME = { crown: 'an Elective Monarchy', consulate: 'a Consular Republic', democracy: 'a Mass Democracy', republic: 'a Constitutional Republic' };
// what the state may dress its officers in, by the form it has taken
export const UNIFORMS = {
  crown: [
    { k: 'household', name: 'Household dress', suit: 0x5a1820, shirt: 0xf2ecdf, tie: 0xc9a227, why: 'Crown scarlet with gold at the throat: the officers are the Sovereign\u2019s own household.' },
    { k: 'guards', name: 'Guards blue', suit: 0x1a2440, shirt: 0xf4efe3, tie: 0xb8902a, why: 'Dark blue and gold, the old regiments\u2019 colours, worn to the palace doors.' },
    { k: 'mourning', name: 'Court mourning', suit: 0x141416, shirt: 0xe8e4da, tie: 0x2a2a2e, why: 'Black, for a reign that remembers its dead.' }],
  consulate: [
    { k: 'field', name: 'Consular field grey', suit: 0x4a4d48, shirt: 0xdcdcd2, tie: 0x7a1e1e, why: 'Grey and a red tie: the service of the First Consul, plain and severe.' },
    { k: 'eagle', name: 'Lictor black', suit: 0x18181b, shirt: 0xcfc8b8, tie: 0x8c6a2a, why: 'Black with bronze, after the lictors who walked before the consuls.' },
    { k: 'olive', name: 'Frontier olive', suit: 0x3c4430, shirt: 0xd6d2bc, tie: 0x2f3524, why: 'Olive, the colour of the frontier posts, for a state at war.' }],
  democracy: [
    { k: 'civic', name: 'Civic blue', suit: 0x2a3e5c, shirt: 0xe8eef6, tie: 0x3d5a7a, why: 'Light civic blue: the people\u2019s police, not the state\u2019s guard.' },
    { k: 'shirt', name: 'Shirtsleeves', suit: 0x3a3f47, shirt: 0xc9d6e6, tie: 0x1c2430, why: 'Grey and pale blue, the least uniform a uniform can be.' }],
  republic: [
    { k: 'service', name: 'Service navy', suit: 0x161b26, shirt: 0xc9d6e6, tie: 0x0d0d10, why: 'Navy, pale blue shirt, black tie: the Capitol Police as the old Republic dressed them.' },
    { k: 'dress', name: 'Dress blues', suit: 0x1d2a4a, shirt: 0xf4efe3, tie: 0x8a1c1c, why: 'Blue with a red tie, for the days the Republic wants to be seen.' },
    { k: 'charcoal', name: 'Charcoal plain', suit: 0x2a2d33, shirt: 0xf2f2ee, tie: 0x2a2d33, why: 'Charcoal and white: officers who look like clerks.' }],
};
const PALETTE = [0x161b26, 0x1d2a4a, 0x2a3e5c, 0x5a1820, 0x7a1e1e, 0x18181b, 0x2a2d33, 0x4a4d48, 0x3c4430, 0x4a3b2e, 0xc9d6e6, 0xf2ecdf, 0xdcdcd2, 0xc9a227, 0x8c6a2a, 0x0d0d10];
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// the Capitol Police: who stands each post, their rank, their watch and what they look for
const POSTS = [
  ['the East Door, north leaf', 'everyone who comes up the East Steps', 'Sergeant'],
  ['the East Door, south leaf', 'bags, coats and anyone who will not meet your eye', 'Officer'],
  ['the Rotunda, north-east', 'the crowd under the dome, and the stairs to the gallery', 'Officer'],
  ['the West Corridor', 'the doors to the Executive Wing', 'Corporal'],
  ['the basement steps', 'the way down to the Engine Room', 'Officer'],
];
export function police(G) {
  const s = G.career.s; if (s.police) return s.police;
  const r = rng('police' + (G.seed.you?.name || ''));
  const guards = (G.cast?.list || []).filter((n) => n.role === 'guard');
  const out = guards.map((n, i) => { const [post, watch, rank] = POSTS[i] || POSTS[POSTS.length - 1]; return { id: n.id, name: n.p?.name || n.name, rank, badge: 1100 + Math.floor(r() * 880), post, watch, shift: i % 2 ? 'the long watch, through the night' : 'the day watch, 6:00 to 22:00', years: 2 + Math.floor(r() * 24), from: r.pick(['Nieuw Oranje', 'Esopus', 'Havenport', 'Meriden', 'Zeeland', 'Riverbend']), note: r.pick(['never misses the noon relief', 'knows every member by their walk', 'came over from the river police', 'keeps a list of who visits after hours', 'was on the door the night of the riot vote', 'trains the new officers on the steps']) }; });
  s.police = { chief: { name: r.pick(G.seed.namePool?.first || ['Anna']) + ' ' + r.pick(freeLast(G.seed.namePool?.last || ['Visser'], G.seed)), since: Math.max(1, (s.day || 1) - 80 - Math.floor(r() * 200)) }, officers: out };
  return s.police;
}
// the officers' own words and bios carry their post
export function dressPolice(G) {
  const P = police(G);
  for (const o of P.officers) { const n = G.cast?.byId?.get(o.id); if (!n?.p) continue; n.title = `${o.rank}, Capitol Police`; n.police = o; n.p.role = `${o.rank} of the Capitol Police`; n.p.lines = n.p.lines || {}; n.p.lines.bio = `${o.rank} ${o.name}, badge ${o.badge}. On ${o.post}, ${o.shift}. ${o.years} years on the force, from ${o.from}; ${o.note}. Watches ${o.watch}.`; }
  applyUniform(G);
}
export function revokeUniform(G) {
  const s = G.career.s; if (!s.uniform?.by) return;
  s.uniform = { ...s.uniform, revoked: s.day }; applyUniform(G);
  try { G.restyle?.(s.look?.length ? s.look : G.seed.you.look); } catch (e) { }
  G.career.wire(`The ${G.title} lifts the uniform decree: members and officers wear their own clothes again.`); G.career.note('Revoked the uniform decree.');
}
export function uniformNow(G) { const s = G.career.s; return s.uniform || { ...UNIFORMS[FORM(G)][0], by: null, day: null, form: FORM(G) }; }
export function applyUniform(G) {
  const u = uniformNow(G), all = !!(G.career.s.uniform?.by && !G.career.s.uniform.revoked);
  const PUBLIC = new Set(['guard', 'member', 'senator', 'cabinet', 'speaker', 'staff']);
  for (const n of G.cast?.list || []) {
    if (!PUBLIC.has(n.role) || !n.look) continue;
    if (!n.look0) n.look0 = n.look.slice();
    // the guards always wear the state's uniform; everyone else in public life only while one is decreed
    const look = n.role === 'guard' || all ? n.look0.slice() : n.look0.slice();
    if (n.role === 'guard' || all) { look[1] = u.suit; look[2] = u.shirt; if (look[6]) look[19] = 2; else look[11] = 1; }
    const tie = n.role === 'guard' || all ? u.tie : n.tie0 ?? n.tie; if (n.tie0 === undefined) n.tie0 = n.tie ?? null;
    if (look.every((x, i) => x === n.look[i]) && n.tie === tie) continue;
    n.look = look; n.tie = tie;
    // the body is drawn again in the new cloth the next time it is seen
    if (n.rig) { G.cast.scene.remove(n.rig.mesh); for (const g of n.geos) g?.dispose?.(); n.geos = [null, null, null]; n.rig = null; n.anim = null; n.lvl = -1; n.shown = false; }
  }
}

const isHead = (G) => ['pres', 'sov'].includes(G.career.s.office);
const myKey = (G) => ({ pres: 'pres', sov: 'pres', house: 'house', sen: 'sen', gov: 'gov' }[G.career.s.office] || 'house');

// the people who hold the offices of the Union, from the world as it stands
function holders(G) {
  const P = G.seed.people || [], R = reg(G), byRole = (re) => P.filter((p) => re.test(p.role || ''));
  const pres = holderOf(G, 'pres');
  const rows = [];
  rows.push({ g: 'The Union executive', k: 'pres', title: isHead(G) ? G.title : 'President of the Union', name: isHead(G) ? G.seed.you.name + ' (you)' : pres?.n || 'vacant', past: (R.pres?.holders || []).filter((h) => h.t != null) });
  for (const x of byRole(/^(Secretary of (State|War|the Treasury|Defense)|Attorney General)/)) rows.push({ g: 'The Union executive', k: 'cab', title: x.role, name: x.name, id: x.id, post: 'the Executive Wing' });
  for (const x of byRole(/^Speaker of the House/)) rows.push({ g: 'Congress', k: 'speaker', title: x.role, name: x.name, id: x.id, post: 'the House floor' });
  for (const x of byRole(/^Senate (Majority|Minority) Leader|^Secretary of the Senate/)) rows.push({ g: 'Congress', k: 'sen', title: x.role, name: x.name, id: x.id, post: 'the Senate' });
  const seats = Object.entries(R).filter(([k]) => k.startsWith('house:')), sens = Object.entries(R).filter(([k]) => k.startsWith('sen:'));
  rows.push({ g: 'Congress', k: 'house', title: `The House: ${seats.length} seats on the record`, name: '', list: seats.map(([k, v]) => [v.title, holderOf(G, k)?.n || 'vacant']) });
  rows.push({ g: 'Congress', k: 'sen', title: `The Senate: ${sens.length} seats on the record`, name: '', list: sens.map(([k, v]) => [v.title, holderOf(G, k)?.n || 'vacant']) });
  for (const x of byRole(/^(Chief Justice|Associate Justice)/)) rows.push({ g: 'The bench', k: 'bench', title: x.role, name: x.name, id: x.id, post: 'the Court' });
  for (const [k, v] of Object.entries(R).filter(([k2]) => k2.startsWith('gov:'))) rows.push({ g: 'State executives', k: 'gov', title: v.title, name: holderOf(G, k)?.n || 'vacant', past: v.holders.filter((h) => h.t != null) });
  return rows;
}

function find(G, id, name) {
  const n = G.cast?.byId?.get(id);
  if (!n) return `${name} is not in the Capitol today.`;
  if (n.state === 'gone') return `${name} has gone for the day. They keep their post from 8 in the morning.`;
  G.waypoint = { x: n.pos.x, y: n.pos.y, z: n.pos.z, label: name };
  return `${name} is marked on your map.`;
}

// ---- what your office can do, and does
const casesFor = (G) => { const s = G.career.s, r = rng('pardons' + Math.floor(s.day / 7)); const NP = G.seed.namePool || { first: ['Anna'], last: ['Visser'] }; const crimes = [['sedition', 'spoke against the war at a rally in Coalport', -2, 2], ['theft of grain', 'took two sacks from a ration depot to feed a family of six', 2, 0], ['desertion', 'walked away from the frontier after the battle at the ford', -1, 1], ['assault', 'struck a tax officer who came for the family cow', 1, -1], ['forgery', 'forged ration cards for the street', 0, 1], ['libel', 'printed that a minister took a bribe, and could not prove it', 1, 1]]; return Array.from({ length: 4 }, (_, i) => { const c = crimes[Math.floor(r() * crimes.length)]; return { id: s.day + ':' + i, name: r.pick(NP.first) + ' ' + r.pick(freeLast(NP.last, G.seed)), crime: c[0], story: c[1], pub: c[2], base: c[3], years: 2 + Math.floor(r() * 9) }; }); };

function powers(G, redraw) {
  const C = G.career, s = C.s, out = el('div');
  const say = (t) => { G.ui.toast(t, 'gold'); redraw(); };
  s.orders = s.orders || []; s.noms = s.noms || []; s.pardons = s.pardons || [];
  const key = myKey(G), D = DUTIES[key];
  out.append(kick('Your office'), h2(isHead(G) ? G.title : D?.title || 'Your office'));
  if (D) { out.append(el('p', { class: 'note' }, 'What it does: ' + D.duties.join('; ') + '.')); for (const [w, why] of D.coop) out.append(el('p', { class: 'note' }, `Only together with ${w}: ${why}.`)); out.append(el('p', { class: 'note' }, 'Never: ' + D.limits.join('; ') + '.')); }
  if (isHead(G)) {
    const worst = Object.entries(s.realms).sort((a, b) => a[1] - b[1])[0]?.[0] || 'reach', rn = REALMS[worst];
    const block = s.orders.find((o) => o.k === 'blockade' && !o.lifted);
    out.append(kick('Executive orders'));
    if (!block) out.append(acts(btn(`Order a grain blockade of ${rn}`, () => { s.orders.unshift({ k: 'blockade', realm: worst, day: s.day, t: `A grain blockade of ${rn}` }); s.realms[worst] = clamp(s.realms[worst] - 10, -100, 100); s.bread = +(s.bread + 0.12).toFixed(2); C.nudge('approval', 1.5, 0, 100); C.wire(`The ${G.title} orders a grain blockade of ${rn}. It takes effect at once.`); C.note(`Ordered a grain blockade of ${rn}.`); say(`The blockade is in force. ${rn} will feel it this week, and so will the price of bread.`); }, 'primary')));
    else out.append(el('p', null, `In force since day ${block.day}: ${block.t}. Bread is ${s.bread.toFixed(2)}.`), acts(btn('Lift the blockade', () => { block.lifted = s.day; s.realms[block.realm] = clamp(s.realms[block.realm] + 4, -100, 100); C.wire(`The blockade of ${REALMS[block.realm]} is lifted.`); C.note('Lifted the blockade.'); say('Lifted. The ports open in the morning.'); })));
    out.append(kick('War'));
    const asked = (s.hopper || []).some((b) => b.war) || (s.bill?.war);
    out.append(el('p', { class: 'note' }, 'You command the armed forces, but war must be declared and paid for by Congress.'));
    if (!asked) out.append(acts(btn(`Ask Congress to declare war on ${rn}`, () => { const b = { id: 7000 + s.day, war: worst, title: `Declaration of War against ${rn}`, domain: 'the army', sponsor: G.seed.you.name, sponsorId: null, party: G.seed.you.party, state: G.seed.you.state, pos: { econ: 0, lib: -18, def: 48, wel: -14 }, clauses: [`a state of war between the Union and ${rn}`, 'the army and the fleet to be raised to a war footing', 'a war levy on incomes over two thousand guilders', 'the declaration to lapse if not renewed in two sessions'], why: `The ${G.title} asked for it on day ${s.day}.`, stakes: 'grave' }; s.hopper.unshift(b); C.wire(`The ${G.title} asks Congress to declare war on ${rn}.`); C.note(`Asked Congress to declare war on ${rn}.`); say('The request goes to the House. It is next on the calendar.'); })));
    else out.append(el('p', null, 'Your request for war is before Congress.'));
    out.append(kick('Nominations'));
    const seatsCab = (G.seed.people || []).filter((x) => /^(Secretary of (State|War|the Treasury|Defense)|Attorney General)/.test(x.role || ''));
    for (const nm of s.noms.filter((x) => !x.done)) out.append(el('p', null, `${nm.name} for ${nm.seat}: before the Senate, a vote on day ${nm.vote}.`));
    const pick = el('select', null, ...seatsCab.map((x) => el('option', { value: x.id }, `${x.role} (now ${x.name})`)));
    const cands = (G.seed.people || []).filter((x) => x.kind === 'member').map((x) => ({ x, r: C.rel(x.id)[0] || 0 })).sort((a, b) => b.r - a.r).slice(0, 8);
    const who = el('select', null, ...cands.map(({ x }) => el('option', { value: x.id }, `${x.name}, ${x.party}, ${x.state}`)));
    out.append(el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '6px 0' } }, pick, who), acts(btn('Send the nomination to the Senate', () => { const seat = seatsCab.find((x) => String(x.id) === pick.value), m = cands.find((c) => String(c.x.id) === who.value)?.x; if (!seat || !m) return; s.noms.push({ seat: seat.role, seatId: seat.id, name: m.name, id: m.id, day: s.day, vote: s.day + 3 }); C.wire(`The ${G.title} nominates ${m.name} as ${seat.role}.`); C.note(`Nominated ${m.name} as ${seat.role}.`); say(`The Senate will vote on ${m.name} on day ${s.day + 3}.`); })));
    out.append(kick('Pardons'));
    const done = new Set(s.pardons.map((x) => x.id));
    for (const c of casesFor(G)) { const row = el('div', { class: 'item' }, el('div', { class: 'h' }, `${c.name}: ${c.crime}, ${c.years} years`), el('div', { class: 'note' }, c.story + '.')); if (done.has(c.id)) row.append(el('div', { class: 'm' }, 'Pardoned.')); else row.append(acts(btn('Grant a pardon', () => { s.pardons.push({ id: c.id, name: c.name, crime: c.crime, day: s.day }); C.nudge('approval', c.pub * 0.8, 0, 100); C.wire(`${c.name}, convicted of ${c.crime}, is pardoned by the ${G.title}.`); C.note(`Pardoned ${c.name} (${c.crime}).`); say(c.pub >= 0 ? 'The street approves. The papers will ask why.' : 'The papers are already writing about it.'); }))); out.append(row); }
    out.append(kick('The state of the Union'));
    const last = s.addressDay ?? -99;
    if (s.day - last >= 30) out.append(acts(btn('Report to the Union on its state', () => { s.addressDay = s.day; const m = G.seed.mood ?? 0; C.nudge('approval', m > 0 ? 2 : 1, 0, 100); C.wire(`The ${G.title} reports to the Union: bread at ${s.bread.toFixed(2)}, ${Object.values(s.realms).filter((v) => v < -50).length} realms hostile, and the work not done.`); C.note('Reported to the Union on its state.'); say('Said. The country heard it; the House will answer it.'); })));
    else out.append(el('p', { class: 'note' }, `You last reported on day ${last}. Once a month.`));
  } else if (key === 'gov') {
    out.append(kick('The state\u2019s guard'));
    out.append(acts(btn('Call out the state guard for the flood', () => { s.guardOut = s.day; C.nudge('approval', 1, 0, 100); C.wire(`The Governor calls out the state guard along the river.`); say('The guard is on the river road by nightfall.'); })));
  } else {
    out.append(el('p', { class: 'note' }, 'Your power is your vote, your bills and the people you can bring with you: the Docket, the floor and the cloakroom.'));
  }
  return out;
}

export async function officesSheet(G, tab = 'holders') {
  return G.ui.sheet((doc, done) => {
    const draw = () => {
      clear(doc);
      const T = [['holders', 'Who holds them'], ['mine', 'Your office'], ['police', 'Capitol Police'], ['uniform', 'Uniform'], ['former', 'Former office-holders'], ['envoys', 'Envoys']];
      doc.append(kick('The offices of the Union'), el('div', { class: 'tabs' }, ...T.map(([k, t]) => el('button', { class: 'btn small' + (k === tab ? ' on primary' : ''), onclick: () => { tab = k; draw(); } }, t))));
      const body = el('div'); doc.append(body);
      if (tab === 'holders') {
        let g0 = null;
        for (const r of holders(G)) {
          if (r.g !== g0) { g0 = r.g; body.append(h2(r.g)); }
          const D = DUTIES[r.k];
          const det = el('details', { class: 'item' }, el('summary', null, el('b', null, r.title), r.name ? ' \u00b7 ' + r.name : ''));
          if (D) det.append(el('p', { class: 'note' }, 'Its own duties: ' + D.duties.join('; ') + '.'), el('p', { class: 'note' }, 'Only together with: ' + D.coop.map(([w, y]) => `${w} (${y})`).join('; ') + '.'), el('p', { class: 'note' }, 'Never: ' + D.limits.join('; ') + '.'));
          if (r.post) det.append(el('p', { class: 'note' }, `Works at ${r.post}, 8 to 8. Reachable by phone.`));
          if (r.past?.length) det.append(el('p', { class: 'note' }, 'Held before by: ' + r.past.slice(-4).map((h) => `${h.n} (to day ${h.t}${h.h ? ', ' + h.h : ''})`).join('; ')));
          if (r.list) { const ul = el('div', { style: { columns: '2', fontSize: '12px' } }); for (const [t, n] of r.list) ul.append(el('div', null, `${t.replace(/^(Representative for|Senator from) /, '')}: ${n}`)); det.append(ul); }
          if (r.id != null) det.append(acts(btn('Find them', () => { G.ui.toast(find(G, r.id, r.name)); })));
          body.append(det);
        }
      } else if (tab === 'mine') body.append(powers(G, draw));
      else if (tab === 'police') {
        const P = police(G), u = uniformNow(G);
        body.append(h2('The Capitol Police'), el('p', null, `Chief of the Capitol Police: ${P.chief.name}, since day ${P.chief.since}. The force answers to the Speaker and the Senate together, and to the ${G.title} only through them.`), el('p', { class: 'note' }, `In ${u.name.toLowerCase()}${u.by ? `, by the decree of day ${u.day}` : ''}.`));
        for (const o of P.officers) body.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${o.rank} ${o.name} \u00b7 badge ${o.badge}`), el('div', null, `On ${o.post}: ${o.shift}.`), el('div', { class: 'note' }, `Watches ${o.watch}. ${o.years} years on the force, from ${o.from}; ${o.note}.`), acts(btn('Find them', () => G.ui.toast(find(G, o.id, `${o.rank} ${o.name}`))))));
      } else if (tab === 'former') {
        const L = G.career.s.formerList || [];
        body.append(h2('Out of office, not out of the world'), el('p', { class: 'note' }, 'Everyone who has left an office of the Union is still somebody. Some are in Esopus today; the rest have gone home.'));
        for (const f of L) { const n = G.cast?.byId?.get('former:' + f.name); body.append(el('div', { class: 'item' }, el('div', { class: 'h' }, f.name, f.party && G.seed.parties?.[f.party] ? ` \u00b7 ${G.seed.parties[f.party].name}` : ''), el('div', null, `${f.seats.join(', then ')}, to day ${f.until}. ${String(f.how).replace(/^./, (c) => c.toUpperCase())}${f.lostTo ? '; lost to ' + f.lostTo : ''}.`), el('div', { class: 'note' }, `Now ${f.now}. ${f.where}.`), n ? acts(btn('Find them', () => { G.waypoint = { x: n.pos.x, y: n.pos.y, z: n.pos.z, label: f.name }; G.ui.toast(`${f.name}: ${n.doing || 'in Esopus'}.`); })) : '')); }
        if (!L.length) body.append(el('p', null, 'Nobody has left office yet.'));
      } else if (tab === 'envoys') {
        const E = G.career.s.envoys || {};
        body.append(h2('The ambassadors accredited here'), el('p', { class: 'note' }, 'Each realm keeps one ambassador at a time. When relations swing hard, or a tenure runs long, they are recalled and somebody new presents credentials.'));
        for (const [k, e] of Object.entries(E)) body.append(el('div', { class: 'item' }, el('div', { class: 'h' }, `${REALMS[k] || k}: ${e.name}`), ...PE.rows(G, k).slice(0, 2).map(([a, b]) => el('div', { class: 'note' }, el('b', null, a + ' '), b)), el('div', null, `Since day ${e.since}; ${e.temper}. Attach\u00e9: ${e.attache}. Received ${e.met || 0} time${e.met === 1 ? '' : 's'}.`), (e.past || []).length ? el('div', { class: 'note' }, 'Before: ' + e.past.slice(-3).reverse().map((x) => `${x.name} (day ${x.since} to ${x.until}, ${x.why.toLowerCase()})`).join('; ') + '.') : ''));
      } else if (tab === 'uniform') {
        const f = FORM(G), u = uniformNow(G);
        body.append(h2('The uniform of the state'), el('p', null, `The state is ${FORM_NAME[f]}. What its officers wear says what it thinks it is.`), el('p', { class: 'note' }, `Now: ${u.name}${u.by ? `, decreed by ${u.by} on day ${u.day}` : ', as it has always been'}.`));
        const can = isHead(G);
        if (!can) body.append(el('p', { class: 'note' }, `Only the ${G.headTitle || 'head of state'} decrees the uniform.`));
        const swatch = (c) => el('span', { style: { display: 'inline-block', width: '16px', height: '16px', borderRadius: '3px', background: hex(c), border: '1px solid rgba(255,255,255,.3)', verticalAlign: 'middle', marginRight: '3px' } });
        const decree = (o) => { G.career.s.uniform = { ...o, by: G.seed.you.name, day: G.career.s.day, form: f }; applyUniform(G); try { G.restyle?.(G.career.s.look?.length ? G.career.s.look : G.seed.you.look); } catch (e) { } G.career.wire(`By decree of the ${G.title}, the officers of the state now wear ${o.name.toLowerCase()}.`); G.career.note(`Decreed the uniform: ${o.name}.`); G.ui.toast('Decreed. The officers are in it by the next watch.', 'gold'); draw(); };
        if (can && G.career.s.uniform?.by && !G.career.s.uniform.revoked) body.append(el('p', null, `By decree, everyone in public life wears the ${G.career.s.uniform.name.toLowerCase()}, the ${G.title} included.`), acts(btn('Revoke the uniform decree', () => { revokeUniform(G); draw(); })));
        for (const o of UNIFORMS[f]) body.append(el('div', { class: 'item' }, el('div', { class: 'h' }, swatch(o.suit), swatch(o.shirt), swatch(o.tie), ' ', o.name), el('div', { class: 'note' }, o.why), can ? acts(btn(u.k === o.k ? 'Worn now' : 'Decree it', () => decree(o), u.k === o.k ? '' : 'primary')) : ''));
        if (can) {
          body.append(kick('Or design it yourself'));
          const pick = (label, cur) => { const sel = el('select', { 'aria-label': label }, ...PALETTE.map((c) => el('option', { value: c, selected: c === cur ? '' : null, style: { background: hex(c) } }, hex(c)))); return [el('label', { style: { marginRight: '6px' } }, label + ' '), sel]; };
          const [l1, a] = pick('Coat', u.suit), [l2, b] = pick('Shirt', u.shirt), [l3, c] = pick('Tie', u.tie);
          const nm = el('input', { type: 'text', placeholder: 'What it is called', maxlength: 40, style: { padding: '6px 8px' } });
          body.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, l1, a, l2, b, l3, c, nm), acts(btn('Decree this uniform', () => decree({ k: 'own:' + Date.now(), name: nm.value.trim() || 'The new uniform', suit: +a.value, shirt: +b.value, tie: +c.value, why: 'Of the head of state\u2019s own design.' }), 'primary')));
        }
      }
      doc.append(acts(btn('Close', () => done(null))));
    };
    draw();
  });
}

// a confirmed nominee takes the office as themselves: their own face, history and mind. The one they replace
// keeps theirs, leaves the building and lives on among the former office-holders.
export function appoint(G, a) {
  const P = G.seed.people || [], seat = P.find((x) => x.id === a.seatId), m = P.find((x) => x.id === a.id), cast = G.cast;
  if (!seat || !m) return;
  if (!a.moved) { a.from = m.role || 'Member'; m.role = a.role; m.post = a.role; seat.role = `Formerly ${a.role}`; seat.room = 'away'; seat.kind = seat.kind === 'civ' ? 'civ' : seat.kind; a.moved = 1; }
  const s = G.career.s; (s.exOffice = s.exOffice || []).find((x) => x.name === seat.name && x.title === a.role) || s.exOffice.push({ name: seat.name, id: seat.id, title: a.role, until: a.day, how: `Replaced by ${m.name}, confirmed by the Senate`, lostTo: m.name });
  if (!cast) return;
  const old = cast.byId.get(seat.id), nn = cast.byId.get(m.id);
  // JAP-60: the appointee takes the office's true role (a Vice President stays a senator of the Senate, a Justice a justice), not always 'cabinet'
  const trueRole = /Justice/i.test(a.role || '') ? 'justice' : /Vice President|Vice Sovereign|Deputy to the Sovereign|Senator/i.test(a.role || '') ? 'senator' : (old?.role && old.role !== 'staff' ? old.role : 'cabinet');
  if (old && nn) { nn.role = trueRole; nn.title = a.role; if (nn.p) nn.p.role = a.role; nn.homeGoal = old.homeGoal; nn.voteGoal = nn.afterGoal = null; cast.remove(old); nn.setGoal?.(old.homeGoal); nn.where?.(); cast.lastMin = -1; }
  else if (!old && nn) { nn.role = trueRole; nn.title = a.role; if (nn.p) nn.p.role = a.role; nn.voteGoal = nn.afterGoal = null; cast.lastMin = -1; }
  else if (old) { old.p = m; old.name = m.name; old.title = a.role; if (m.look) old.look = m.look.slice(); if (old.rig) { cast.scene.remove(old.rig.mesh); for (const g of old.geos) g?.dispose?.(); old.geos = [null, null, null]; old.rig = null; old.anim = null; old.lvl = -1; old.shown = false; } }
}

// each morning: a nomination comes to its vote, a blockade bites
export function officesDay(G) {
  const C = G.career, s = C.s;
  for (const nm of (s.noms || []).filter((x) => !x.exec && !x.done && x.vote <= s.day)) {
    const m = (G.seed.people || []).find((x) => x.id === nm.id), lean = clamp((C.rel(nm.id)[0] || 0) / 100, -0.6, 0.6) + (m?.party === G.seed.you.party ? 0.4 : -0.1) + (s.approval - 50) / 100;
    const ayes = clamp(Math.round(24 + lean * 12 + (rng('nom' + nm.id + nm.day)() - 0.5) * 8), 4, 46); nm.done = true; nm.aye = ayes; nm.ok = ayes > 23;
    if (nm.ok) { const seat = (G.seed.people || []).find((x) => x.id === nm.seatId); const old = seat?.name; if (seat && m) { (s.appointed = s.appointed || []).push({ seatId: seat.id, id: m.id, role: nm.seat, day: s.day, old }); appoint(G, s.appointed[s.appointed.length - 1]); } C.wire(`The Senate confirms ${nm.name} as ${nm.seat}, ${ayes} to ${46 - ayes}.${old ? ` ${old} leaves the office.` : ''}`); }
    else C.wire(`The Senate rejects ${nm.name} for ${nm.seat}, ${ayes} to ${46 - ayes}.`);
    C.note(`The Senate ${nm.ok ? 'confirmed' : 'rejected'} ${nm.name} for ${nm.seat}.`);
  }
  const block = (s.orders || []).find((o) => o.k === 'blockade' && !o.lifted);
  if (block) { s.realms[block.realm] = clamp(s.realms[block.realm] - 1, -100, 100); s.bread = +(s.bread + 0.02).toFixed(2); }
}

export function startOffices(G) {
  try { dressPolice(G); } catch (e) { console.warn('police', e); }
  try { for (const a of G.career.s.appointed || []) appoint(G, a); } catch (e) { console.warn('appointments', e); }
  bus.on('newday', () => { try { officesDay(G); dressPolice(G); } catch (e) { console.warn('offices day', e); } });
}

// the Executive's secretary, at her desk in the Staff Room: the diary, who is waiting, and the pen for the address and the pardons
export function secretaryDesk(G) {
  const s = G.career.s;
  if (!isHead(G)) { G.ui.toast(`The ${G.headTitle}\u2019s secretary looks up, kindly. \u201cThe diary is the ${G.headTitle}\u2019s. I can take a message.\u201d`, 6000); return; }
  return G.ui.sheet((doc, done) => {
    const draw = () => {
      clear(doc);
      doc.append(kick('The Staff Room \u00b7 the Executive\u2019s secretary'), h2('The diary, the pens, and who is waiting'));
      const hr = (h) => (h == null ? '' : fmtTime(h * 60) + ' \u00b7 ');
      const open = (s.goals || []).filter((g) => !g.done), ev = (s.events || []).filter((e) => e.state === 'pending' || e.state === 'active');
      doc.append(kick('Today'));
      if (!open.length && !ev.length) doc.append(p('Nothing else in the diary today. \u201cA rare thing,\u201d she says. \u201cEnjoy it.\u201d'));
      for (const g of open) doc.append(el('div', { class: 'item' }, el('div', { class: 'h' }, g.t)));
      for (const e of ev) {
        const row = el('div', { class: 'item' }, el('div', { class: 'h' }, hr(e.hour) + e.t), e.d ? el('div', { class: 'note' }, e.d) : '');
        if (e.state === 'pending' && e.realm) row.append(acts(btn('Send for them now', () => { G.director?.early(e.key, e.realm); draw(); }, 'small')));
        doc.append(row);
      }
      doc.append(kick('The pen'));
      const last = s.addressDay ?? -99;
      doc.append(p(s.day - last >= 30 ? 'The report on the state of the Union is due. She has the last one in a folder, with your notes in the margin.' : `You last reported on the state of the Union on day ${last}. Once a month.`));
      doc.append(p(`Pardons signed: ${(s.pardons || []).length}. The petitions this week are on her desk, each with the file.`));
      doc.append(acts(btn('The address and the pardons', () => { done(null); officesSheet(G, 'mine'); }), btn('The Situation Room', () => { done(null); import('./sitroom.js').then((m) => m.situationTable(G)); }, 'ghost'), btn('Thank her', () => done(null), 'ghost')));
    };
    draw();
  });
}

// ------------------------------------------------------------------ the government: what the state is, who rules it, how it is holding, and the dress code
export async function govCard(G) {
  const { REGIMES } = await import('./regime.js');
  const s = G.career.s, N = G.seed.nation || {}, f = N.form || 'republic', R = REGIMES[f] || { t: f, d: '' };
  const seats = G.career.house?.seats || [], by = {}; for (const x of seats) by[x.party] = (by[x.party] || 0) + 1;
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]), bloc = top[0] ? `${({ FED: 'the Federalists', COM: 'the Commonwealth', OWN: 'the Movement', IND: 'the independents' })[top[0][0]] || top[0][0]}, ${top[0][1]} of ${seats.length} seats in the House${top[0][1] * 2 > seats.length ? '' : ', short of a majority and governing by arrangement'}` : 'no settled bloc';
  const states = G.seed.states || [], unrest = states.length ? states.reduce((a, x) => a + (x.unrest || 0), 0) / states.length : 0;
  const pop = Math.round(clamp(s.approval ?? 50, 0, 100)), stab = Math.round(clamp(100 - unrest * 100 * 1.4 - Math.max(0, -(s.mood || 0)) * 0.8 - Math.max(0, ((s.eco?.inflM || 0) - 0.02) * 120) - Math.max(0, ((s.eco?.unemp || 0) - 0.05) * 150), 0, 100));   // unrest is 0-1 per state; prices racing ahead and joblessness shake it too
  const bar = (v) => el('span', { style: { display: 'inline-block', width: '140px', height: '8px', background: 'rgba(0,0,0,.15)', verticalAlign: 'middle', marginRight: '6px' } }, el('span', { style: { display: 'block', height: '8px', width: v * 1.4 + 'px', background: '#7a2a2a' } }));
  const NICK = { republic: ['the Republic', 'the old firm', 'the House that talks'], democracy: ['the People\u2019s House', 'the mob\u2019s parliament', 'the franchise'], monarchy: ['the Crown', 'the court', 'the palace'], consular: ['the Consulate', 'the fasces', 'the Consul\u2019s men'] };
  const nk = NICK[f] || [R.t.toLowerCase(), 'the government', 'them up there'];
  return G.ui.sheet((doc, done) => {
    const draw = () => {
      clear(doc);
      const u = s.uniform?.by && !s.uniform.revoked ? s.uniform : null, lead = isHead(G);
      doc.append(kick('The government'), h2(N.name || 'The Republic'),
        p(`${R.t}. ${R.d}`, { fontStyle: 'italic' }),
        p(`What people call it. Officially ${N.name || R.t}. The press: \u201c${nk[0]}\u201d. Its rivals: \u201c${nk[1]}\u201d. In the street: \u201c${nk[2]}\u201d.`),
        p(`Ruling bloc. ${bloc}. ${isHead(G) ? `You are the ${G.title}.` : `The head of state: the ${G.headTitle || 'President'}${holderOf(G, 'pres')?.n ? ', ' + holderOf(G, 'pres').n : ''}.`}`),
        el('p', null, el('b', null, 'Popularity '), bar(pop), String(pop)), el('p', null, el('b', null, 'Stability '), bar(stab), String(stab)),
        p(stab < 40 ? 'Drift. There is talk of the state turning into something else. Nothing is settled.' : 'Drift. The form is holding.'),
        p((N.forms || []).length ? `History. The form of the state has changed ${N.forms.length} time${N.forms.length > 1 ? 's' : ''}: ${N.forms.map((x) => (x.t || x.form || x) + (x.day != null ? ' (day ' + x.day + ')' : '')).join(', ')}.` : `History. It has been ${R.t.toLowerCase().replace(/^the /, 'a ')} since it was founded.`),
        el('p', null, el('b', null, 'Dress code. '), u ? `By decree of ${u.by} on day ${u.day}, everyone in public life wears the ${u.name.toLowerCase()}: members, officers and the ${G.title} alike.` : `No uniform is decreed. Members wear their own clothes and their home state\u2019s pin; only the Capitol Police are in uniform.${lead ? '' : ' Only the ' + (G.headTitle || 'head of state') + ' can change it.'}`));
      const b = [];
      if (lead) {
        if (u) b.push(btn('Revoke the uniform decree', () => { revokeUniform(G); draw(); }));
        else b.push(btn('Decree a uniform', () => { const o = uniformNow(G); s.uniform = { ...UNIFORMS[FORM(G)][0], ...(o.by ? o : {}), by: G.seed.you.name, day: s.day, form: FORM(G), revoked: null }; applyUniform(G); try { G.restyle?.(s.look?.length ? s.look : G.seed.you.look); } catch (e) { } G.career.wire(`By decree of the ${G.title}, everyone in public life now wears ${s.uniform.name.toLowerCase()}.`); G.career.note(`Decreed the uniform: ${s.uniform.name}.`); draw(); }, 'primary'));
        b.push(btn('Choose or design the uniform', () => { done(null); officesSheet(G, 'uniform'); }));
      }
      b.push(btn('The Atlas', () => { done(null); import('../ui/atlas.js').then((m) => m.openAtlas(G)); }), btn('Back', () => done(null)));
      doc.append(acts(...b));
    };
    draw();
  });
}

