// In-world event commentary. When you speak during a live event — a League match or the Pong Classic on the
// television or at the Kings Bend Ground, a sitting of the House, a committee or the Court, a rally or a town
// gathering — what you say is commentary on that moment: it is shown beside the other voices of the scene, with the
// score, the sides, the clause or the occasion attached, and the people there (the booth, the stand, the floor)
// answer it in the context of that exact play or moment.
import { bus } from '../util.js';

const nick = (t) => (t?.name || '').replace((t?.st || '') + ' ', '');
const ROOM_NAME = { floor: 'the House', senate: 'the Senate', committee: 'the committee', court: 'the Court', exec: 'the executive chamber', cabinet: 'the cabinet' };

// the live scene you are in right now, or null
export function sceneNow(G) {
  const s = G.career?.s; if (!s) return null;
  // the League on the television
  if (G._pongLive && typeof document !== 'undefined' && document.getElementById('pongtv')) {
    const L = G._pongLive, sc = L.score();
    return { kind: 'tv', title: L.classic ? 'the Pong Classic' : 'the League on television', a: L.a, b: L.b, pa: L.pa, pb: L.pb, sc, rally: L.rally(), done: L.done(), live: L.live, classic: L.classic,
      text: `${L.classic ? 'The Pong Classic' : 'The League'}, ${L.live ? 'live' : 'a replay'}: ${L.a} ${sc[0]}\u2013${sc[1]} ${L.b}${L.pa ? ` (${L.pa} v ${L.pb})` : ''}${L.done() ? ', full time' : L.rally() ? `, rally of ${L.rally()}` : ''}` };
  }
  // the Kings Bend Ground, from the stands
  const g = G.groundScene?.();
  if (g) return g;
  // a sitting room
  const room = G.room?.key;
  if (room && ROOM_NAME[room] && G.proceedings?.sits?.(room)) {
    const b = s.bill || {}, cnt = (() => { try { return G.career.house.count(); } catch (e) { return null; } })();
    return { kind: 'sitting', room, title: ROOM_NAME[room], bill: b.title, clause: (b.clauses || [])[0] || null,
      text: `${ROOM_NAME[room]} sitting${b.title ? ` on the ${b.title}` : ''}${cnt ? `, the count ${cnt.aye} aye, ${cnt.no} no, ${cnt.und} undecided` : ''}${(b.clauses || [])[0] ? `; the clause in question: ${(b.clauses || [])[0]}` : ''}` };
  }
  // a rally or a town gathering under way near you
  const P = G.player?.body?.pos;
  const ev = (s.events || []).find((e) => e.state === 'active' && /rally|gather|meeting|townhall|town hall|festival|parade|market/i.test(`${e.key} ${e.kind || ''} ${e.t || ''}`));
  if (ev && P) return { kind: 'town', title: ev.t || ev.key, text: `a town event under way: ${ev.t || ev.key}` };
  if (G.rallyLive) return { kind: 'town', title: 'the rally', text: 'the rally at the Kings Bend Ground' };
  return null;
}

// what people there say back, from the snapshot and what you said
function fallbackReply(scene, said, who, i) {
  const t = said.toLowerCase(), sc = scene.sc || [0, 0];
  const speaker = who?.name || 'The analyst', favA = (String(speaker).length % 2 === 0);
  if (scene.kind === 'tv' || scene.kind === 'ground') {
    const diff = Math.abs(sc[0] - sc[1]);
    const leader = sc[0] > sc[1] ? (scene.pa || scene.a) : (scene.pb || scene.b);
    const trailer = sc[0] > sc[1] ? (scene.pb || scene.b) : (scene.pa || scene.a);
    const mySide = favA ? (scene.pa || scene.a) : (scene.pb || scene.b);
    if (/lucky|let/.test(t)) return speaker + ': Nothing lucky about ' + leader + ' leading ' + sc[0] + '\u2013' + sc[1] + ' — that placement came straight off their form.';
    if (/win|beat/.test(t)) return speaker + ': At ' + sc[0] + '\u2013' + sc[1] + (diff >= 3 ? ', ' + leader + ' has real daylight over ' + trailer : ', ' + mySide + ' is still right in this') + '.';
    return diff === 0
      ? speaker + ': Dead level at ' + sc[0] + '\u2013' + sc[1] + ' — watch ' + mySide + ' on the next exchange.'
      : speaker + ': ' + leader + ' leads ' + trailer + ' ' + sc[0] + '\u2013' + sc[1] + (scene.done ? ' at the final whistle.' : ', and ' + trailer + ' needs an answer quickly.');
  }
  if (scene.kind === 'sitting') return [`On ${scene.clause ? 'that clause' : 'the bill'}, the House will want more than that.`, `The ${scene.bill || 'bill'} turns on the undecided, and they heard you.`][i % 2];
  return ['Heard, and noted by everyone here.', 'That is one way to see it.'][i % 2];
}

// your remark, placed in the scene as commentary, and answered there
export async function sceneComment(G, said, player, scene = null) {
  said = String(said || '').trim(); if (!said) return null;
  scene = scene || sceneNow(G); if (!scene) { const m = await import('./address.js'); return m.roomAddress(G, said, player); }
  const C = G.career, you = G.seed?.you?.name || 'You', P = player?.body?.pos || G.player?.body?.pos;
  const snap = scene.text;
  C.note(`Commentary at ${scene.title}: \u201c${said.slice(0, 140)}\u201d (${snap})`);
  (G.sceneLog ||= []).push({ d: C.s.day, scene: scene.kind, snap, said }); if (G.sceneLog.length > 40) G.sceneLog.shift();

  // the television: your line goes on the commentary plate and into the live feed, attributed as commentary from the scene
  const tv = scene.kind === 'tv' ? G._pongLive : null;
  if (tv) tv.comment(you, said, snap);
  else bus.emit('bark', { name: you, text: said, why: 'you' });

  // who answers: the people in the stand or the room, else the watchers of the broadcast, else the booth
  let near = [];
  if (scene.kind === 'ground' && scene.fans?.length) near = scene.fans.filter((n) => n.state !== 'gone');
  if (!near.length && P && G.cast) near = G.cast.list.filter((n) => n.shown && n.state !== 'gone' && n.p && !n.noTalk && Math.hypot(n.pos.x - P.x, n.pos.z - P.z) < 16);
  if (!near.length && tv) near = tv.watchers();
  const answerers = near.slice(0, 2);
  const LT = G.livetalk;
  const answer = async (n, i) => {
    const fb = fallbackReply(scene, said, n, i);
    let t = fb;
    if (LT?.up) {
      try {
        const a = await LT.line(n, `You are at ${snap}. ${you} (${G.address}) has just said, as commentary on this very moment: "${said}"\nAnswer out loud, in one or two sentences, as someone there: react directly to what ${you} said about this exact moment (this score, these players, this clause), in your own voice and for your own side or view. Do not drift to other subjects.`, fb, null, 0, 110, true);
        if (a?.text) t = a.text;
      } catch (e) { /* the fallback stands */ }
    }
    const nm = n?.p?.name || n?.name || 'Someone nearby';
    if (tv) tv.reply(n, t);
    else { n?.speak?.(Math.min(6, 1 + t.length * 0.045)); bus.emit('bark', { npc: n, name: nm, text: t, why: 'answer' }); }
  };
  if (!answerers.length && tv) { setTimeout(() => tv.booth(`From the commentary: ${you} says, \u201c${said.slice(0, 120)}\u201d. ${fallbackReply(scene, said, null, 0)}`), 1400); return; }
  answerers.forEach((n, i) => setTimeout(() => answer(n, i), 1300 + i * 3200));
  if (tv && answerers.length) setTimeout(() => tv.booth(`${you}, watching with us: \u201c${said.slice(0, 110)}\u201d. ${scene.sc ? `At ${scene.sc[0]}\u2013${scene.sc[1]}, ` : ''}${/\?$/.test(said) ? 'a fair question.' : 'the stand has heard it.'}`), 900);
}
