// Asking someone to do something, in your own words: "come to my office", "wait here", "walk the halls", "follow
// me", "meet me at the café", "you can go". Whether they do it is theirs to decide: a guard on duty takes an order
// from the head of government and few others; your own staff will usually come; a member of the House comes if they
// like you and are not due on the floor; a stranger in the street may laugh. If they agree, they really go: they
// walk there, wait as long as they said they would, and then go back to their own day.
import { rng, clamp, fmtTime } from '../util.js';

const Y = 3;
function placeNamed(G, t) {
  const PL = G.cast?.B?.places || { shops: [] }, N = G.cast?.B?.nodes, pp = G.player.body.pos;
  const shop = (kind) => { const sh = PL.shops.find((x) => x.kind === kind); const q = sh && (N?.get(sh.i) || N?.get(String(sh.p).replace(/:p$/, ':o'))); return q ? { x: q.x, y: q.y, z: q.z, t: sh.name } : null; };
  const desk = G.cap?.desk;
  if (/\b(my office|your office|the office|my desk)\b/.test(t) && desk) return { x: desk.front.x - 0.8, y: Y, z: desk.front.z + 1.2, t: 'your office' };
  if (/\b(here|where i am|with me now)\b/.test(t)) return { x: pp.x + 1.2, y: pp.y, z: pp.z + 0.6, t: 'here' };
  const named = [[/caf[eé]/, 'cafe'], [/parish|church|chapel/, 'parish'], [/union hall|the union/, 'union'], [/barber/, 'barber'], [/bakery/, 'bakery'], [/town ?hall/, 'townhall'], [/wharf|river|dock/, 'wharf']];
  for (const [re, k] of named) if (re.test(t)) { const p = shop(k); if (p) return p; }
  const fixed = [[/press room/, { x: 31.2, y: Y, z: 20.4, t: 'the Press Room' }], [/corridor|statuary|the bronze/, { x: 21, y: Y, z: 1.5, t: 'the statuary corridor' }], [/cabinet room/, { x: -30, y: Y, z: 19, t: 'the Cabinet Room' }], [/steps|plaza|outside/, { x: 74, y: 0.2, z: 0, t: 'the Capitol steps' }], [/hearing room|committee room/, { x: 23, y: Y, z: -8, t: 'the hearing room' }]];
  for (const [re, p] of fixed) if (re.test(t)) return p;
  return null;
}

// what you are asking for, if it is a request to go or do something at all
export function requestOf(G, text) {
  const t = text.toLowerCase().replace(/[’']/g, "'");
  if (/\b(you can go|you may go|carry on|that's all|dismissed|go back to (work|what you were doing))\b/.test(t)) return { k: 'release' };
  if (/\b(follow me|come with me|walk with me)\b/.test(t)) return { k: 'follow', t: 'walk with you' };
  if (/\b(walk (the halls|around|the corridors?|the building)|patrol|go (for a )?walk|take a walk|look around)\b/.test(t)) return { k: 'patrol', t: 'walk the halls' };
  if (/\b(wait|stay|stand) (here|there|by|at|outside)\b/.test(t) && !/\b(my office|caf|parish|union|press room|corridor|steps)\b/.test(t)) return { k: 'stay', t: 'wait here', at: placeNamed(G, 'here') };
  if (/\b(come|meet me|go|head|walk|be|wait|stay|join me|see me)\b.*\b(to|in|at|over to|outside)\b/.test(t) || /\bmy office\b/.test(t)) { const at = placeNamed(G, t); if (at) return { k: 'go', t: `come to ${at.t}`, at, stay: /\b(stay|wait|until)\b/.test(t) || /my office|here/.test(at.t) }; }
  return null;
}

// whether they will: who asks, who they are, how they feel, and what they are meant to be doing
function willing(G, n, q) {
  const C = G.career, s = C.s, rel = n.id != null ? C.rel(n.id)?.[0] ?? 0 : 0, tr = n.p?.traits || {}, head = ['sov', 'pres'].includes(s.office), h = ((G.clock.minute % 1440) + 1440) % 1440 / 60;
  const r = rng('errand:' + (n.id ?? n.name) + ':' + s.day + ':' + q.k + ':' + Math.floor(G.clock.minute / 30))();
  if (q.k === 'release') return { yes: true };
  let o = 0.2 + rel / 150 + (55 - (tr.pride ?? tr.ambition ?? 50)) / 300, why = '';
  switch (n.role) {
    case 'guard': o += head ? 0.6 : -0.1; why = head ? '' : 'my post is my post, and you are not the one who sets it'; if (q.k === 'follow' && head) o += 0.2; break;
    case 'staff': o += 0.45; break;
    case 'member': case 'senator': o += 0.05; if (h >= 16.4 && h < 17.8) { o -= 0.6; why = 'the House votes within the hour, and I will be in my seat for it'; } break;
    case 'press': o += q.k === 'go' && /office/.test(q.t) ? 0.35 : -0.1; why = why || 'I am on deadline'; break;
    case 'worker': o -= 0.15; why = `I am ${n.doing || 'at work'}, and the shop does not mind itself`; break;
    case 'justice': o -= 0.4; why = 'a justice does not come to anyone\u2019s office; that is rather the point of a justice'; break;
    default: o += 0; why = why || 'I have my own day to see to';
  }
  if (rel < -20) why = 'I do not take errands from you';
  return r < clamp(o, 0.02, 0.97) ? { yes: true } : { yes: false, why: why || 'not today' };
}

const active = new Map();   // npc -> { q, until, follow }
export function ask(G, n, q) {
  const w = willing(G, n, q), cast = G.cast, s = G.career.s;
  if (q.k === 'release') { if (active.has(n)) { active.delete(n); cast.summon(n, null); return { yes: true, line: 'Right. I will get back to it.' }; } return { yes: true, line: 'I was not doing anything for you, but thank you all the same.' }; }
  if (!w.yes) return { yes: false, line: `No. ${w.why.charAt(0).toUpperCase() + w.why.slice(1)}.` };
  const until = G.clock.minute + (q.k === 'patrol' ? 120 : q.stay ? 90 : 60);
  if (q.k === 'go' || q.k === 'stay') { const g = { type: 'spot', key: 'errand:' + (n.id ?? n.name), x: q.at.x, y: q.at.y, z: q.at.z, yaw: Math.atan2(G.player.body.pos.x - q.at.x, G.player.body.pos.z - q.at.z) }; cast.summon(n, g); }
  if (q.k === 'patrol') { n.wset = n.inside === false ? 'out' : 'in'; cast.summon(n, { type: 'wander', key: 'wander' }); }
  active.set(n, { q, until, follow: q.k === 'follow' });
  G.career.log(`${n.name} agreed to ${q.t}.`, 'town');
  return { yes: true, line: q.k === 'go' ? `All right. I will be in ${q.at.t} directly${q.stay ? ', and I will wait' : ''}.` : q.k === 'stay' ? `I will be here.` : q.k === 'patrol' ? 'I will walk the halls for a while and keep my eyes open.' : 'Lead on.', until };
}

export function startErrands(G) {
  let last = performance.now();
  (G.tickers ||= []).push(() => {
    const t = performance.now(); if (t - last < 600) return; last = t;
    const pp = G.player?.body?.pos; if (!pp) return;
    for (const [n, a] of active) {
      if (G.clock.minute > a.until || n.state === 'gone') { active.delete(n); G.cast.summon(n, null); continue; }
      if (a.follow) { const d = Math.hypot(n.pos.x - pp.x, n.pos.z - pp.z); if (d > 3.2 && (!n.path || n.state !== 'walk' || Math.hypot((n.goal?.x ?? 0) - pp.x, (n.goal?.z ?? 0) - pp.z) > 3)) G.cast.summon(n, { type: 'spot', key: 'follow:' + (n.id ?? n.name) + ':' + Math.round(pp.x) + ',' + Math.round(pp.z), x: pp.x - 1.2, y: pp.y, z: pp.z - 1.2, yaw: 0 }); }
    }
  });
}
export const busyWith = (n) => active.get(n)?.q?.t || null;
export const until = (n) => { const a = active.get(n); return a ? fmtTime(Math.round(a.until)) : null; };
