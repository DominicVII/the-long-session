// Speaking aloud to the room: you say it, everyone in earshot hears it. Heads come round, people standing turn to
// you, and when you finish the room answers in its own way: applause, a murmur, a heckle, and one or two who
// answer you out loud, in their own voices and from where they stand.
import { bus, clamp, rng } from '../util.js';

const WARM = /\b(thank|together|people|families|work|bread|peace|future|freedom|republic|union|serve|promise|help|home|children|honest|fair|justice|hope|build)\w*/gi;
const COLD = /\b(traitor|shut|fool|idiot|liar|hate|stupid|coward|crush|destroy|punish|silence|enemy|enemies)\w*/gi;
const LEAN = [[/\b(tax cut|market|business|trade|enterprise)\w*/gi, 0], [/\b(law and order|police|order|security)\b/gi, 1], [/\b(army|defen[cs]e|war|soldier|navy)\w*/gi, 2], [/\b(relief|welfare|pension|poor|hungry|wages|union)\w*/gi, 3]];

export function score(said) {
  const w = (said.match(WARM) || []).length, c = (said.match(COLD) || []).length;
  const axis = [0, 0, 0, 0]; for (const [re, i] of LEAN) axis[i] += (said.match(re) || []).length;
  return { tone: clamp((w - c * 1.6) / 4, -1, 1), axis, long: clamp(said.split(/\s+/).length / 60, 0, 1) };
}

// how one person takes what you said: the same judgement wherever you say it
export function reception(G, n, sc, r = Math.random) {
  const C = G.career, s = C.s, you = G.seed.you, p = n.p || {}, mine = p.party && p.party === you.party, rel = (C.rel(p.id ?? -1)[0] || 0) / 100;
  let v = sc.tone * 0.6 + (mine ? 0.25 : p.party ? -0.12 : 0.05) + rel * 0.4 + (s.approval - 50) / 200 + (r() - 0.5) * 0.3;
  for (let i = 0; i < 4; i++) if (sc.axis[i] && p.pos) v += Math.sign(p.pos[i] || 0) * Math.sign(you.pos?.[i] ?? 0) * 0.08 * sc.axis[i];
  return v;
}


// ---- who is being spoken to
const EARSHOT = 9;          // anyone this close hears you speak aloud
const GENERAL = /\b(everyone|everybody|all of you|you all|y'all|friends|ladies and gentlemen|folks|people|my friends|colleagues|fellow|citizens|good evening|good morning|good afternoon|hello all|hi all|listen up|hear me)\b/i;
const HONORIFIC = /^(mr|mrs|ms|miss|dr|sir|madam|the|senator|representative|congressman|judge|justice|captain|general|colonel|major|professor|cadet|midshipman|father|reverend)\.?$/i;
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z'\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (text, w) => !!w && new RegExp("(^|[^a-z])" + esc(w) + "($|[^a-z'])", 'i').test(text);

// the names and titles by which a nearby person can be called
export function namesOf(n) {
  const full = norm(n.p?.name || n.name), parts = full.split(' ').filter((w) => w && !HONORIFIC.test(w));
  const out = new Set();
  if (full) out.add(full);
  if (parts.length) { out.add(parts[0]); if (parts.length > 1) out.add(parts[parts.length - 1]); }
  for (const t of [n.title, n.p?.title]) { const k = norm(t); if (k && k.length > 3 && !/^(member|citizen|visitor)$/.test(k)) out.add(k); }
  return [...out].filter((w) => w.length >= 3);
}

// the people in earshot, each with how far off they are and how squarely the camera looks at them
export function listeners(cast, pos, yaw, reach = EARSHOT) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), out = [];
  for (const n of cast?.list || []) {
    if (!n.shown || n.state === 'gone' || n.noTalk || (n.dist ?? 0) > 30) continue;
    const dx = n.pos.x - pos.x, dz = n.pos.z - pos.z, d = Math.hypot(dx, dz);
    if (d > reach || Math.abs((n.pos.y ?? 0) - (pos.y ?? 0)) > 2.2) continue;
    out.push({ n, d, dot: d > 0.01 ? (dx * fx + dz * fz) / d : 1 });
  }
  return out.sort((a, b) => a.d - b.d);
}

// where spoken words go.
//  said: what was said;  near: listeners();  scene: a live event around you (a match, a sitting), or null
// returns { kind: 'one', npc } | { kind: 'room', near } | { kind: 'scene', near } | { kind: 'none' }
export function resolveSpoken(said, near, { scene = null, room = null } = {}) {
  const t = norm(said);
  // 1. a name or title in what you said: that person, if exactly one nearby answers to it
  const named = near.filter(({ n }) => namesOf(n).some((w) => hasWord(t, w)));
  if (named.length === 1) return { kind: 'one', npc: named[0].n, why: 'named' };
  if (named.length > 1) {   // "Anna" may fit two Annas: take the one looked at, if clearly
    const byGaze = named.slice().sort((a, b) => (b.dot - b.d * 0.08) - (a.dot - a.d * 0.08));
    if (byGaze[0].dot > 0.5 && byGaze[0].dot - byGaze[1].dot > 0.25) return { kind: 'one', npc: byGaze[0].n, why: 'named, looked at' };
  }
  const crowd = near.length;
  if (!crowd) return scene ? { kind: 'scene', near } : { kind: 'none', near };
  // 2. a live event, a room with company, a crowd, or words said to everyone: the scene or the room hears it
  if (scene) {
    if (crowd === 1 && !GENERAL.test(t) && near[0].dot > 0.75 && near[0].d < 3 && scene.kind !== 'ground') return { kind: 'one', npc: near[0].n, why: 'alone beside you at the event' };
    return { kind: 'scene', near };
  }
  if (GENERAL.test(t) || crowd >= 3 || (room && crowd >= 2)) return { kind: 'room', near };
  // 3. one or two people: the one you are looking at, if you plainly are and the other is not
  const looked = near.filter((x) => x.dot > 0.55).sort((a, b) => (b.dot - b.d * 0.1) - (a.dot - a.d * 0.1));
  if (crowd === 1) return looked.length ? { kind: 'one', npc: looked[0].n, why: 'the one here, looked at' } : { kind: 'room', near };
  if (looked.length && looked[0].dot > 0.8 && (looked.length === 1 || looked[0].dot - looked[1].dot > 0.35) && looked[0].d < 4.5) return { kind: 'one', npc: looked[0].n, why: 'looked straight at' };
  return { kind: 'room', near };
}

// called by speakAloud in main: decide, then hand the words on
export async function deliverSpoken(G, said, player, yaw) {
  said = String(said || '').trim(); if (!said) return null;
  const P = player.body.pos, cast = G.cast;
  const room = G.B?.roomAt?.(P.x, P.y + 0.6, P.z)?.key || null;
  const near = listeners(cast, P, yaw ?? player.yaw, room ? 12 : EARSHOT).filter((x) => !room || !x.n.roomKey || x.n.roomKey === room || x.d < 5);
  let scene = null; try { scene = (await import('./commentary.js')).sceneNow(G); } catch (e) { scene = null; }
  const sitting = !!(room && G.proceedings?.sits?.(room));
  const r = resolveSpoken(said, near, { scene: sitting ? { kind: 'sitting' } : scene, room });
  G._lastSpoken = { said, kind: r.kind, who: r.npc ? (r.npc.p?.name || r.npc.name) : null, why: r.why || null, near: near.length, at: Date.now() };
  if (r.kind === 'one' && !G.talking && !G.ui?.busy) { G._firstSay = said; const m = await import('./talk.js'); return m.talkTo(G, r.npc); }
  if (sitting) { const m = await import('./sessionspeech.js'); return m.sessionSpeech(G, room, said); }
  if (r.kind === 'scene' && scene) { const m = await import('./commentary.js'); return m.sceneComment(G, said, player, scene); }
  return roomAddress(G, said, player);
}

export function roomAddress(G, said, player) {
  const cast = G.cast, C = G.career, s = C.s, you = G.seed.you, P = player.body.pos;
  const room = G.B.roomAt?.(P.x, P.y + 0.6, P.z)?.key || null;
  const near = cast.list.filter((n) => n.shown && n.state !== 'gone' && n.pos.distanceTo(P) < (room ? 22 : 14) && (!room || n.roomKey === room || n.pos.distanceTo(P) < 8));
  if (!near.length) { G.ui.toast(`You say aloud: \u201c${said}\u201d. Nobody is near enough to hear it.`, '', 5000); C.note(`Said aloud to nobody: \u201c${said.slice(0, 100)}\u201d`); return; }
  if (room && G.proceedings?.sits?.(room)) { import('./sessionspeech.js').then((m) => m.sessionSpeech(G, room, said)); return; }   // a sitting hears you as a sitting
  const sc = score(said), hear = 2.5 + said.length * 0.045, r = rng('addr:' + s.day + said.length);
  G._hush = performance.now() + hear * 1000 + 6000;   // the room falls quiet to hear you, and to answer
  bus.emit('bark', { name: you.name, text: said, why: 'you' });
  const rx = near.map((n) => { n.listenT = hear + 4; return { n, v: reception(G, n, sc, r) }; });
  const avg = rx.reduce((a, x) => a + x.v, 0) / rx.length;
  setTimeout(() => {
    for (const { n, v } of rx) { if (v > 0.2) n.clapT = 1.5 + v * 2.5; if (n.p?.id != null) C.bumpRel(n.p.id, Math.round(v * 3)); }
    const howl = avg > 0.35 ? 'The room applauds.' : avg > 0.1 ? 'Some applause, and a murmur under it.' : avg > -0.15 ? 'A murmur. Nobody is sure yet what to make of it.' : 'Silence, then a voice from the back.';
    bus.emit('bark', { name: '', text: howl, why: 'room' }); bus.emit('sfx', avg > 0.1 ? 'applause' : 'murmur');
    // one or two answer, the ones who feel it most
    const loud = rx.filter((x) => x.n.p).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, near.length > 6 ? 2 : 1);
    loud.forEach(({ n, v }, i) => setTimeout(() => {
      const rr = rng('ans:' + (n.p?.name || n.name) + said.length), P2 = (a) => a[Math.floor(rr() * a.length)];
      const fb = v > 0.45 ? P2(['Hear, hear. Say it again louder, so the back rows have it.', 'Hear, hear!', 'That is the first thing said in here this week worth saying.', 'Yes! Put that in the record.']) : v > 0.15 ? P2(['Well said. Now let us see it written down.', 'Fine. I will hold you to it.', 'Good. Now do it.']) : v > -0.15 ? P2(['Fine words. What does it cost, and who pays?', 'And how, exactly?', 'We have all heard speeches.']) : v > -0.45 ? P2(['We have heard that before, and the bread is still dear.', 'Tell it to the county.', 'Words. Always words.']) : P2(['Sit down. You do not speak for this room.', 'Shame!', 'Not in my name.']);
      const go = (t) => { n.listenT = 0; n.speak?.(Math.min(6, 1 + t.length * 0.045)); bus.emit('bark', { npc: n, name: n.p?.name || n.name, text: t, why: 'answer' }); };
      const L = G.livetalk;
      if (L?.up) L.line(n, `${you.name} (${G.address}) has just said aloud to the whole room, where you are: "${said}"\nYou heard it with everyone else. Answer out loud from where you are, in one or two sentences, in your own voice and from your own views, replying to what was actually said; ${v > 0.2 ? 'you are moved by it' : v < -0.2 ? 'you disagree' : 'you are unconvinced'}.`, fb, null, 0, 120, true).then((a) => go(a?.text || fb)).catch(() => go(fb));
      else go(fb);
    }, 1200 + i * 4200));
    C.nudge('standing', clamp(avg * 2 * (0.5 + sc.long), -2, 2), 0, 100);
    C.note(`Spoke aloud to ${room ? 'the room' : 'the people near you'} (${near.length} heard): \u201c${said.slice(0, 140)}\u201d ${howl}`);
    if (near.length >= 8) C.wire(`${you.name} speaks to ${room === 'floor' ? 'the House' : room === 'senate' ? 'the Senate' : 'a crowd'}: \u201c${said.slice(0, 70)}${said.length > 70 ? '\u2026' : ''}\u201d`);
  }, hear * 1000);
}
