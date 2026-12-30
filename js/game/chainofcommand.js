// JAP-98: the live military chain of command, resolved only from the game state (G). No names or office
// titles are frozen here: every title follows the form of government and the head of state's style of the day, and
// every holder is read from the register of offices, the appointments, the cabinet and the academies' own rosters.
import { holderOf, reg } from './careers.js';
import { headOfState } from '../render/portraitstudio.js';
import { titleOfHead } from './regime.js';

const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// the form of the state now: the regime the country has moved to, else the nation's own form
export function formNow(G) {
  const s = G?.career?.s;
  return String(s?.regime?.form || G?.seed?.nation?.form || 'republic').toLowerCase();
}

// the head of state's style now (Sovereign, First Consul, Emperor, Leader, President ...)
export function headStyleNow(G) {
  const f = formNow(G);
  let t = null;
  try { t = titleOfHead(f); } catch (e) { t = null; }
  // the Consulate is its own style even where the regime table names it otherwise
  if (/consul/.test(f)) t = 'First Consul';
  if (!t || t === 'President') {
    const crown = /monarch|crown|king/.test(f);
    if (crown) t = 'Sovereign';
    else if (G?.headTitle && !/president/i.test(G.headTitle)) t = G.headTitle;
    else t = t || 'President';
  }
  return t;
}

const deputyStyle = (head) => (/^(sovereign|president|emperor)$/i.test(head) ? 'Vice ' + head : /consul/i.test(head) ? 'Deputy ' + head : 'Deputy to the ' + head);

function people(G) { return G?.seed?.people || []; }
// every citizen the world knows, the roster of named people first, then the town's citizens
const everyone = (G) => [...people(G), ...((G?.seed?.npcs || []).filter((p) => p && p.name && Array.isArray(p.look)))];
function byId(G, id) { return id == null ? null : everyone(G).find((p) => p.id === id) || null; }
function byName(G, n) { return n ? everyone(G).find((p) => p.name === n) || null : null; }

// a register seat's current holder, as a person record where the world has one
function fromRegister(G, key) {
  // the seat's sitting holder: of those not yet stood down, the one seated most recently
  let h = null; try { const R = reg(G)[key]; const live = (R?.holders || []).filter((x) => x && x.t == null); h = live.length ? live.reduce((a, b) => ((b.f ?? 0) >= (a.f ?? 0) ? b : a)) : holderOf(G, key); } catch (e) { try { h = holderOf(G, key); } catch (e2) { h = null; } }
  if (!h) return null;
  const p = (h.i === 'you' ? null : byId(G, h.i)) || byName(G, h.n);
  return { name: h.n || p?.name || '', person: p, you: h.i === 'you' };
}

function playerLook(G) {
  const s = G?.career?.s;
  const base = (Array.isArray(s?.look) && s.look.length ? s.look : null) || G?.seed?.you?.look || null;
  try { return G?.dressNow ? G.dressNow(base) : base; } catch (e) { return base; }
}
function lookFor(G, who, salt) {
  if (who?.you) return playerLook(G);
  if (Array.isArray(who?.person?.look) && who.person.look.length) return who.person.look;
  if (Array.isArray(who?.look) && who.look.length) return who.look;
  return null;   // the wall draws a seeded likeness when the world has none
}

// 1. Commander-in-Chief
function commanderInChief(G) {
  const s = G?.career?.s, style = headStyleNow(G);
  const youHead = !s || G?.isHead || s.office === 'sov';
  if (youHead) return { slot: 'cinc', office: 'Commander-in-Chief', title: style, name: G?.seed?.you?.name || '', look: playerLook(G), id: 'you', you: true };
  // the same sitter the anteroom board and the hall portrait use, so the three never disagree
  try { const H = headOfState(G); if (H?.name) { const you = H.id === 'you' || H.name === G?.seed?.you?.name; return { slot: 'cinc', office: 'Commander-in-Chief', title: style, name: H.name, look: you ? playerLook(G) : H.look, id: you ? 'you' : H.id, you }; } } catch (e) { /* the register below */ }
  const r = fromRegister(G, 'pres');
  const name = r?.name || s?.headName || G?.seed?.nation?.head || '';
  const person = r?.person || byName(G, name);
  const you = r?.you || name === G?.seed?.you?.name;
  return { slot: 'cinc', office: 'Commander-in-Chief', title: style, name, look: you ? playerLook(G) : (person?.look || null), id: you ? 'you' : (person ? 'p' + person.id : 'n' + name), you };
}

// 2. Vice / deputy head of state
function deputy(G, head) {
  let r = fromRegister(G, 'vp');
  if (r && (r.name === head?.name || (r.you && head?.you))) r = null;   // the head of state is never their own deputy
  const name = r?.name || '';
  return { slot: 'deputy', office: deputyStyle(head.title), title: deputyStyle(head.title), name, look: r?.you ? playerLook(G) : (r?.person?.look || null), id: r?.you ? 'you' : (r?.person ? 'p' + r.person.id : 'n' + name), vacant: !name };
}

// 3. the cabinet officer for defence: Secretary of War / Defense / the Armed Forces, whichever the government keeps
function defenceSecretary(G) {
  const s = G?.career?.s;
  let key = 'cab:war', title = null;
  try {
    const R = reg(G);
    const k = Object.keys(R).find((x) => /^cab:/.test(x) && /war|defen|armed|military|navy/i.test(x + ' ' + (R[x]?.title || '')));
    if (k) { key = k; if (R[k].title && !/^cab:/.test(R[k].title)) title = R[k].title; }
  } catch (e) { /* */ }
  // a Senate-confirmed appointment to that seat since the register was written
  const ap = (s?.appointed || []).filter((a) => /secretary of (war|defen[cs]e)|armed forces|minister of (war|defen[cs]e)/i.test(a.role || '')).at(-1);
  let name = '', person = null;
  if (ap) { person = byId(G, ap.id); name = person?.name || ''; title = ap.role || title; }
  if (!name) { const r = fromRegister(G, key); name = r?.name || ''; person = r?.person || null; }
  if (!name) { person = people(G).find((p) => p.role === 'Secretary of War') || null; name = person?.name || ''; }
  if (!title) title = 'Secretary of War';
  return { slot: 'defence', office: title, title, name, look: person?.look || null, id: person ? 'p' + person.id : 'n' + name, vacant: !name };
}

// 4. the academy's own head and the service chief
function academyHead(G, academy) {
  if (academy === 'naval') {
    const N = G?.career?.s?.naval;
    const sup = N?.superintendent;
    const rank = sup?.rank || 'Commodore';
    const name = sup?.name || '';
    return { slot: 'academy', office: 'Superintendent of the Naval Academy', title: 'Superintendent', rank, name: name ? rank + ' ' + name : '', look: null, id: 'naval:supt:' + name, seed: hashStr('supt:' + name) % 100000, vacant: !name };
  }
  // the Military College Commandant: the College's own seeded officer
  let S = null;
  try { S = G?.collegeStaff ? G.collegeStaff('cmdt') : null; } catch (e) { S = null; }
  if (!S && G?._collegeStaffCmdt) S = G._collegeStaffCmdt;
  const name = S?.full || '';
  return { slot: 'academy', office: 'Commandant of the Military College', title: 'Commandant', rank: S?.rank || 'Brigadier', name: name ? (S.rank || 'Brigadier') + ' ' + name : '', look: null, id: 'college:cmdt:' + name, seed: S?.seed ?? (hashStr('cmdt') % 100000), staff: S, vacant: !name };
}

/**
 * The chain of command for one academy, top to bottom, from the live state.
 * academy: 'college' | 'naval'
 */
export function chainOfCommand(G, academy = 'college') {
  const head = commanderInChief(G);
  const dep = deputy(G, head);
  const def = defenceSecretary(G);
  const acad = academyHead(G, academy);
  return [head, dep, def, acad];
}

// JAP-114: the signature also carries each holder's likeness (look, seeded fallback, id), so a wall portrait is
// redrawn when the holder's dress, uniform, rank, regalia or face changes, not only when the office or the name does.
export function chainSignature(chain) { return chain.map((c) => [c.office, c.title, c.name, c.id || '', c.seed ?? '', Array.isArray(c.look) ? c.look.join(',') : ''].join('~')).join('|'); }
