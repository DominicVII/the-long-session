// The chain of command as it stands today, on the boards in the Command Building's anteroom (behind the duty desk) and
// in the Admiralty's Hall of the Fleet (world/chainboard.js). Every post shows whoever holds it in this world now:
//   at the head, the Commander-in-Chief: the head of state, styled by the nation's form (the President of a republic,
//     the Leader of a national state, the Consul of a consular republic, the Sovereign of a crown, the Emperor of an
//     empire), in their own likeness;
//   then the Cabinet's secretary for the service (the Secretary of War; at the Admiralty the Secretary of the Navy, or
//     the Secretary of War while that seat is empty) and the head of the school (the College's Commandant, the Naval
//     Academy's Superintendent);
//   then the officer at the board's own door (the College's orderly officer of the day; the Supreme Admiral's flag
//     lieutenant), named citizens on the academy service's staff record (game/academyservice.js).
// The player's own photograph hangs wherever their title puts them: at the head when they hold the chair of state, and
// at the foot as a cadet or midshipman of that school, or as an officer or rating of its service. A player with no place
// in the chain (a Representative, a Senator, a Governor, a private citizen) is not on the board. The First Consul, the
// nation's founder (game/founder.js), is history and stands in bronze (world/consulstatue.js); they head the board only
// in the founder's own world, while the founder holds the chair of state.
import { CHAIN_BOARDS, CHAIN_LAYOUT, paintCaption, slideSlot } from '../world/chainboard.js';
import { headOfState, playerSubject } from '../render/portraitstudio.js';
import { holder as cabinetHolder } from './executive.js';
import { holderOf } from './careers.js';
import { staffFor, staffLookFor } from './academyservice.js';
import { collegeStaff } from './college.js';
import { navalOf } from './academies.js';
import { RANKS } from './military.js';
import { lifeOf } from './academylife.js';
import * as DO from './dressorder.js';
import { hashStr } from '../util.js';
import { isFounderWorld } from './founder.js';

const NEAR = 45;          // metres from a board within which it is kept up to date
const EVERY = 1.5;        // seconds between looks at the holders
const TIE = 0x2a2d33;

// the head of state's style, from the form of the nation
export function headStyle(G, founder = false) {
  const f = String(G?.seed?.nation?.form || '');
  if (/monarch|crown|king/i.test(f)) return 'Sovereign';
  if (/empire|imperial/i.test(f)) return 'Emperor';
  if (/national/i.test(f)) return 'Leader';
  if (/consul/i.test(f)) return founder ? 'First Consul' : 'Consul';
  return 'President';
}
const youHead = (G) => !!(G?.isHead || G?.career?.s?.office === 'sov');

function headPost(G) {
  const you = youHead(G), subj = headOfState(G);
  const name = subj?.name || G?.career?.s?.headName || '';
  return { post: 'Commander-in-Chief', name: 'The ' + headStyle(G, you && isFounderWorld(G.seed)) + (name ? ' \u00b7 ' + name : ''), subj, you };
}
const personSubj = (p) => (p && Array.isArray(p.look) ? { id: 'p' + (p.id ?? p.name), name: p.name, look: p.look, tie: TIE } : null);
function cabinetPost(G, titles) {
  for (const t of titles) {
    let p = null;
    try { p = cabinetHolder(G, t); } catch (e) { p = null; }
    if (!p && t === 'Secretary of War') {
      let h = null; try { h = holderOf(G, 'cab:war'); } catch (e) { h = null; }
      if (h) p = (G.seed.people || []).find((x) => x.id === h.i) || (G.seed.people || []).find((x) => x.name === h.n) || { name: h.n };
    }
    if (p?.name) return { post: t, name: p.name, subj: personSubj(p) };
  }
  return { post: titles[0], name: 'Vacant', subj: null };
}
// the sex a first name is carried by in the world roster (for a head of school who is not on it)
function femByFirst(G, nm) {
  const first = String(nm || '').trim().split(/\s+/)[0]; let f = 0, m = 0;
  for (const c of G.seed?.npcs || []) { if (!Array.isArray(c?.look) || String(c.name || '').split(/\s+/)[0] !== first) continue; if (c.look[6]) f++; else m++; }
  return f > m;
}
function schoolHead(G, acad) {
  if (acad === 'college') {
    const T = collegeStaff('cmdt'), name = T.full || [T.first, T.sur].filter(Boolean).join(' ');
    const look = DO.staffLook('college', T.seed, T.fem, 'service', { rank: 3, cap: false });
    return { post: 'Commandant of the Military College', name: T.rank + ' ' + name, subj: { id: 'cmdt:' + name, name, look, tie: TIE } };
  }
  const S = navalOf(G).superintendent || {}, name = S.name || '', seed = hashStr('supt:' + name) % 100000;
  const look = DO.staffLook('naval', seed, femByFirst(G, name), 'service', { rank: 3, cap: false });
  return { post: 'Superintendent of the Naval Academy', name: (S.rank ? S.rank + ' ' : '') + name, subj: name ? { id: 'supt:' + name, name, look, tie: TIE } : null };
}
function dutyPost(G, acad) {
  const post = acad === 'college' ? 'duty' : 'flag', who = staffFor(G, post, new Set());
  if (!who) return null;
  const c = who.c, seed = hashStr('cit:' + c.name) % 100000;
  const rank = acad === 'college' ? 'Captain' : 'Lieutenant';
  return { post: acad === 'college' ? 'Orderly Officer of the Day' : 'Flag Lieutenant to the Supreme Admiral', name: rank + ' ' + c.name, note: who.standIn && who.holder ? 'standing in for ' + who.holder : '', subj: { id: 'c' + c.name, name: c.name, look: staffLookFor(post, c, seed), tie: TIE } };
}
// the player, where their own title puts them in this school's chain (not when they already head it)
function playerPost(G, acad) {
  const s = G.career?.s, you = G.seed?.you;
  if (!s || !you?.name || youHead(G)) return null;
  try {
    const r = lifeOf(G)?.you;   // game/academylife.js: [0] the academy (1 the Naval Academy), [1] the class year, [14] 0 while enrolled
    if (r && r[14] === 0 && (r[0] ? 'naval' : 'college') === acad) {
      const naval = acad === 'naval';
      return { post: naval ? 'Midshipman of the Naval Academy' : 'Cadet of the Military College', name: (naval ? 'Midshipman ' : 'Cadet ') + you.name, note: 'class year ' + (r[1] || 1), subj: playerSubject(G) };
    }
  } catch (e) { /* not enrolled */ }
  const m = s.military?.you, svc = acad === 'naval' ? 'navy' : 'army';
  if (m && m.svc === svc) {
    const rank = RANKS[m.track]?.[m.svc]?.[Math.max(1, m.g | 0) - 1] || '';
    return { post: svc === 'navy' ? 'The Navy' : 'The Army', name: (rank ? rank + ' ' : '') + you.name, subj: playerSubject(G) };
  }
  return null;
}
// the five places on a board, top to bottom: null where a post has no one in it to show
export function chainOf(G, acad) {
  const out = [headPost(G)];
  out.push(acad === 'naval' ? cabinetPost(G, ['Secretary of the Navy', 'Secretary of War']) : cabinetPost(G, ['Secretary of War']));
  out.push(schoolHead(G, acad));
  out.push(dutyPost(G, acad));
  out.push(playerPost(G, acad));
  return out;
}

function show(slot, on) { for (const m of [slot.photo, slot.mat, slot.cap]) m.visible = on; }
function refresh(G, b) {
  const acad = b.key === 'naval' ? 'naval' : 'college', posts = chainOf(G, acad);
  posts.forEach((P, i) => {
    const slot = b.slots[i]; if (!slot) return;
    if (!P) { show(slot, false); slot.photo.userData.subject = null; slot.sig = ''; return; }
    show(slot, true);
    slot.photo.userData.sitter ||= () => slot.photo.userData.subject || null;
    slot.photo.userData.subject = P.subj;
    slot.photo.visible = !!P.subj;          // a vacant post: the mat and the plate, and no one in the frame
    const sig = [P.post, P.name, P.note || ''].join('|');
    if (sig !== slot.sig) { slot.sig = sig; paintCaption(slot.capT, P.post, P.name, P.note || ''); }
  });
  // the last row: two photographs on a bar, or one hanging in the middle from the spine
  const two = !!posts[3] && !!posts[4], s3 = b.slots[3];
  slideSlot(b, s3, two || !posts[3] ? CHAIN_LAYOUT[3].u : 0);
  if (!two && posts[4] && !posts[3]) slideSlot(b, b.slots[4], 0); else slideSlot(b, b.slots[4], CHAIN_LAYOUT[4].u);
  const any = !!posts[3] || !!posts[4];
  b.last.bar.visible = two; for (const d of b.last.drops) d.visible = two; b.last.stub.visible = any && !two;
}

export function initChainOfCommand(G) {
  let t = 0;
  const tick = (dt) => {
    t -= dt; if (t > 0) return; t = EVERY;
    if (!G.career?.s || !CHAIN_BOARDS.length) return;
    const p = G.player?.body?.pos; if (!p) return;
    for (const b of CHAIN_BOARDS) {
      const dx = p.x - b.x, dz = p.z - b.z;
      if (dx * dx + dz * dz > NEAR * NEAR && b.done) continue;
      if (!b.slots[0]?.photo?.parent) continue;   // not in the scene (yet)
      try { refresh(G, b); b.done = true; } catch (e) { if (!b.warned) { b.warned = true; console.warn('chain of command', b.key, e); } }
    }
  };
  (G.tickers ||= []).push(tick);
  G.chainOfCommand = { boards: CHAIN_BOARDS, chainOf: (acad) => chainOf(G, acad), refresh: () => { for (const b of CHAIN_BOARDS) { try { refresh(G, b); } catch (e) { console.warn('chain of command', e); } } } };
  return G.chainOfCommand;
}
