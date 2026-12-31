// Conversations: stop someone in the hall and talk. Members can be asked for their vote, staff brief you,
// reporters want a line, the public wants your hand. Everything said moves something in the career.
import { clamp, rng, firstName, lastName, bus, lc1 } from '../util.js';
import { REALMS } from './state.js';
import { topicsFor, logTalk, recall, lifeOf } from './topics.js';

const relWord = (a) => a >= 60 ? 'Warm' : a >= 20 ? 'Friendly' : a > -20 ? 'Neutral' : a > -60 ? 'Cool' : 'Hostile';
const oddsWord = (p) => p >= 0.7 ? 'likely' : p >= 0.5 ? 'fair odds' : p >= 0.32 ? 'a gamble' : 'a long shot';
const shortBill = (b) => b.domain === 'public land' ? 'the land bill' : `the ${(b.domain || 'bill').replace(/^the /, '')} bill`;
import * as PS from './psyche.js';
import * as PE from './peoples.js';
import * as AL from './alma.js';
import * as CR from './craft.js';
import * as OR from './origins.js';
import * as GEO from './geopolitics.js';
export { shortBill };
import * as GS from './generative_speech.js';   // JAP-88

export function roleLabel(G, n) {
  const p = n.p, party = G.seed.parties[p?.party || n.party]?.name;
  switch (n.role) {
    case 'member': return `${party || ''} · Member for ${p?.state || ''}`;
    case 'staff': return n.staff ? n.staff.title : 'Staff';
    case 'press': return p?.outlet ? `${p.outlet}` : 'Press';
    case 'senator': return `Senator${p?.state ? ' · ' + p.state : ''}`;
    case 'speaker': return 'Speaker of the House';
    case 'guard': return n.title || 'Officer of the Capitol Police';
    case 'public': case 'tourist': return n.title || 'Visitor';
    case 'town': return n.title || 'Your neighbour in Esopus';
    case 'wander': return n.title || 'Of the House staff';
    case 'envoy': return n.title || 'Envoy';
    default: return p?.role || (party ? party : '');
  }
}

export async function talkTo(G, n, opt = {}) {
  const { ui, player, camRig, career: C } = G;
  if (ui.busy || G.talking) return;
  G.talking = n; n.hold(true); if (n.id != null) C.met?.(n.id);
  // from the gallery or your seat while a room sits: the camera stays where you are and turns to them
  const afar = opt.afar;
  if (afar) { const h = n.head; camRig.setShot({ pos: afar.pos, look: { x: h.x, y: h.y - 0.32, z: h.z }, fov: 20 }, 0.7); }
  else {
  player.state = 'talk'; player.talkTo = n.pos;
  camRig._resume = camRig.mode === 'first' ? 'first' : 'third';
  camRig.talk = { me: player.head, them: G.talkHead.copy(n.head), side: 1, npc: n };
  camRig.setMode('talk', 0.6);
  }
  bus.emit('talk', n);
  let next = null;
  try { next = await converse(G, n); }
  catch (e) { console.error(e); }
  finally {
    ui.endTalk(); n.hold(false);
    if (opt.afar) opt.afar.done?.();
    else { player.state = 'walk'; player.talkTo = null; camRig.setMode(camRig._resume || 'third', 0.6); }
    G.talking = null; bus.emit('talk-end', n);
  }
  if (next === 'counter' && G.inShop) { try { const m = await import('../world/shopinterior.js'); await m.counterScene(G); } catch (e) { console.warn(e); } }
}

// one line from them, with the mouth going
let _G = null;
// when the voices are on, the mouth is driven by the speech engine's own start/word/end events (voices.js), not by a
// guess from the length of the line; muted or without speech, the old length estimate still animates the mouth
const voiced = (G) => !!(G?.voices?.on && G?.voices?.ok);
function mouthFor(G, n, sec) {
  if (!voiced(G)) { n.speak(sec); return; }
  const V = G.voices;   // a streamed reply may already be speaking: never cut its mouth short
  if (V._activeActor === n && (V._started || V._openStreams > 0 || V._q > 0 || V._out?.length > 0)) return;
  n.speak(0); if (n.onAir) { n.onAir.talk = 0; n.onAir.speaking = false; }
}
function speak(n, text) { mouthFor(_G, n, Math.min(5, 0.8 + text.length * 0.04)); _G?.voices?.say(n, text); _G?.livetalk?.rememberNpc(n, text); return text; }

async function converse(G, n) {
  _G = G;
  const { ui, career: C } = G, s = C.s, p = n.p, house = C.house;
  const name = p?.name || n.name, role = (() => { const r = roleLabel(G, n); try { const o = OR.originOf(G, n); return `${r ? r + ' \u00b7 ' : ''}from ${o.home.label}`; } catch (e) { return r; } })();
  const rel = () => (n.id != null ? C.rel(n.id) : [20, 30, 0, 0]);
  const header = () => {
    const r = rel(); let txt = n.id != null ? relWord(r[0]) : '';
    const st = n.id != null ? house.stance(n.id) : null;
    if (st && !s.whip.result) txt += ` · ${shortBill(s.bill)}: ${st === 'y' ? 'aye' : st === 'n' ? 'no' : 'undecided'}`;
    return txt;
  };
  // someone from abroad greets you as their people do, once a week, and expects the answer a host should know
  let met = null; if (n.realm && !n.deleg) { try { met = await PE.meet(G, n, { name, role, speak: (t) => speak(n, t) }); } catch (e) { console.error(e); } }
  const L = p?.lines || {};
  const said = new Set();
  const lineOf = (...keys) => { for (const k of keys) if (L[k] && !said.has(k)) { said.add(k); return L[k]; } return null; };
  // their own mind: how they feel this minute, and whether they are even listening
  const M = G.minds, feel = p && M ? M.feel(p) : null, inner = p && M ? (M.of(p).brain.inner || M.innerLine(p)) : null;
  lifeOf(G, n); const back = recall(G, n);
  let line = met ? `${met} ${PE.opener(n.realm, G.address || 'sir')}` : (feel && feel.attend < -0.2 && inner ? `(${inner}.) ` : '').replace(/\.\.\) /, '.) ') + (back || greeting(G, n));
  // Fix #6: Memory comes first—never let role-specific openers overwrite a remembered greeting
  const _appendRole = (roleLine) => { if (!roleLine) return; line = back ? (line + ' ' + roleLine) : roleLine; };
  if (G.inShop) { try { const SI = await import('../world/shopinterior.js'); const sl = SI.shopTalkLine(G, n); _appendRole(sl); const cx = SI.shopTalkCtx(G, n); if (cx) n._ctx = n._ctx || cx; } catch (e) { } }
  if (n.pit) { _appendRole(n.pit.line()); n._ctx = n._ctx || n.pit.ctx(); }   // a trader in the Grain Exchange pit
  if (n.hosp || n.mil) { const d = n.hosp || n.mil; _appendRole(d.line()); n._ctx = n._ctx || d.ctx(); }   // staff and patients on a hospital ward; a watch on duty
  // Fix #7: If the citizen approached you, continue the exact thread they started
  if (n._approachContext && Date.now() - n._approachContext.at < 30000) {
    const _ac = n._approachContext; n._approachContext = null;
    line = _ac.text;
    n._ctx = (n._ctx ? n._ctx + ' ' : '') + 'You just approached them saying: "' + _ac.text + '". Continue that exact thread.';
  }
  // how they meet you this minute: their body, their mood, what is between you, and sometimes a question of their own
  if (!met && !n.realm) { try { const al = AL.greet(G, n); if (al) line = line + ' ' + al; } catch (e) { } }
  const ps = PS.open(G, n); if (ps.pre) line = line + ' ' + ps.pre; let testQ = ps.test; if (testQ) line += ' ' + testQ; let recs = null;
  // the things they like to talk about, and the ones you have already asked about in this conversation
  const topics = topicsFor(G, n), asked = new Set(); logTalk(G, n, null, null);
  // their default speech is their own, live: the greeting and what is on their mind come from the model when it is there
  let liveAsk = G.livetalk?.up && !G._firstSay ? { ins: `${G.seed.you.name} (${G.address}) has just walked up to you ${n.roomKey ? 'here' : ''}. Greet them and say what is on your mind right now, in one to three sentences, in your own voice.${testQ ? ` Then, because you are still deciding what kind of person they are, ask them this in your own words: "${testQ}"` : ''}`, fb: line } : null;
  if (!liveAsk) speak(n, line); else line = '\u2026';
  let youSaid = null, talkNote = null;
  for (let turn = 0; turn < 14; turn++) {
    const ch = [];
    if (recs) { for (const r of recs) ch.push({ t: r.act ? r.t : `${r.t}?`, sub: r.effect, k: 'rec', r }); }
    if (testQ && turn === 0) { testQ = null; for (const a of PS.testAnswers(G)) ch.push({ t: a.t, k: 'answer', a: a.k }); }
    const isMember = n.role === 'member' && house.seatOf(n.id) >= 0;
    const voteOpen = !s.whip.result && (!(s.bill.stage && s.bill.stage !== 'vote') ? (G.clock.minute % 1440) < s.bill.voteHour * 60 : true);
    if (isMember && voteOpen && !s.asked[n.id + ':done']) ch.push({ t: `About ${shortBill(s.bill)}…`, k: 'whip' });
    if (n.role === 'speaker' && voteOpen && !s.asked['speaker']) ch.push({ t: 'Will your side give me anything at five?', k: 'speaker' });
    if (p && p.party && G.seed.you?.party && p.party !== G.seed.you.party && (p.kind === 'member' || (G.seed.senate || []).some((x) => x[2] === p.name)) && (s.asked['court:' + p.id] ?? -99) <= s.day - 10 && turn > 0) ch.push({ t: `Have you thought about sitting with the ${G.seed.parties?.[G.seed.you.party]?.name || 'us'}?`, k: 'court' });
    if (n.role === 'staff') { ch.push({ t: 'Brief me.', k: 'brief' }); if (n.staff?.k === 'chief') ch.push({ t: 'What should I see to next?', k: 'next' }); }
    if (n.role === 'press' && !s.asked['press:' + (n.id ?? n.name)]) ch.push({ t: `A line for your readers on ${shortBill(s.bill)}…`, k: 'press' });
    if ((n.role === 'public' || n.role === 'tourist') && !n.realm && !s.asked['hand:' + n.name]) ch.push({ t: 'Shake their hand.', k: 'hand' });   // from abroad: their own greeting did that
    for (const tp of topics.filter((x) => !asked.has(x.k)).slice(0, 3)) ch.push({ t: tp.q, k: 'topic', tp });
    { const tk = CR.tradeOfNpc(n); if (tk && CR.BOOKS[tk] && !s.asked['craft:' + (n.id ?? n.name) + ':' + s.day]) ch.push({ t: `Teach me something about ${CR.lc(CR.BOOKS[tk].t)}.`, sub: CR.cap(CR.progress(G, tk)), k: 'craft', tk }); }
    if (p?.lines && (L.thought || L.now || L.want || L.hope) && said.size < 6) ch.push({ t: n.role === 'press' ? 'Off the record — how is it out there?' : 'What is on your mind?', k: 'mind' });
    if (p?.life && (p.life.team || p.life.music) && !s.talked[n.id + ':life']) ch.push({ t: smallTalkQ(p.life), k: 'life' });
    try { const GS = await import('./gossip.js'); if (GS.hasHeard(G, n)) ch.push({ t: 'What have you heard lately?', k: 'heard' }); } catch (e) { }
    try { for (const c of (G.court?.courtChoices?.(G, n, p) || [])) ch.push(c); } catch (e) { }
    if (G.inShop) { try { const SI = await import('../world/shopinterior.js'); for (const c of SI.shopTalkChoices(G, n)) ch.push(c); } catch (e) { } }
    if (n.pit) ch.push(...n.pit.choices());
    if (n.hosp) ch.push(...n.hosp.choices());
    if (n.mil) ch.push(...n.mil.choices());
    try { for (const c of GEO.envoyChoices(G, n)) ch.push(c); } catch (e) { }   // an envoy: how their country stands, and direct diplomacy
    try { const OS = await import('./officestaff.js'); for (const c of OS.staffChoices(G, n)) ch.push(c); } catch (e) { }
    try { const FD = await import('./family_dialogue.js'); for (const c of FD.familyTalkChoices(G, n)) ch.push(c); } catch (e) { }
    ch.push({ t: 'Where are you from?', k: 'origin' });
    ch.push({ t: n.role === 'guard' ? 'Carry on.' : 'Goodbye.', k: 'bye' });
    const sayP = ui.say({ name, role, rel: header(), line, you: youSaid, note: talkNote, choices: ch.map(c => ({ t: c.t, sub: c.sub })), ask: 'Or say something in your own words…' });
    // once you have chosen or spoken, a line still coming in is dropped: no late words over the next one
    let gone = false, pending = false, heard = line;
    if (liveAsk) { const la = liveAsk; liveAsk = null; pending = true; mouthFor(G, n, 20); G.livetalk.line(n, la.ins, la.fb, (t) => { if (!gone) { heard = t; ui.setLine(t); } }, 0, 220, true, () => gone).then((r) => { pending = false; if (gone) return; heard = r.text; ui.setLine(r.text); mouthFor(G, n, Math.min(5, 0.8 + r.text.length * 0.03)); G.voices?.say(n, r.text); }); }
    const i = G._firstSay ? (ui.endTalk && null, { text: (() => { const t = G._firstSay; G._firstSay = null; return t; })() }) : await sayP;
    gone = true; if (pending) { G.livetalk.abort(); if (heard !== '\u2026') G.livetalk.rememberNpc(n, heard); }
    youSaid = null; talkNote = null;
    if (i && typeof i === 'object') {   // your own words, answered live by the model on this machine when it is there
      const LT = G.livetalk; turn--;
      // a request to go or do something: they decide, and if they agree they really do it (errands.js)
      // [jupiter/family] free-text romance, marriage & kids intent detection
      const romRes = G.romance?.freeTextIntent ? await G.romance.freeTextIntent(G, n, p, i.text) : null;
      if (romRes) { youSaid = `You: ${i.text}`; line = speak(n, romRes.reply); continue; }
      const RQ = G.errands?.requestOf?.(G, i.text);
      if (RQ) { const out = G.errands.ask(G, n, RQ); youSaid = `You: ${i.text}`; line = speak(n, out.line); talkNote = out.yes && RQ.k !== 'release' ? 'They will do it, until about ' + (G.errands.until(n) || 'later') + '.' : null;
        if (LT?.up) { liveAsk = { ins: `${G.seed.you.name} just asked you: "${i.text}". You have decided ${out.yes ? 'to do it' : 'not to'}${out.yes ? '' : ' (' + out.line + ')'}. Say so in your own voice, one or two sentences, and do not change your decision.`, fb: out.line }; line = '\u2026'; }
        continue; }
      const ltState = () => (LT.up ? `Live talk: connected \u00b7 ${LT.model}. Waiting for their words\u2026` : 'Live talk: checking for the model on this machine\u2026');
      const stopP = ui.say({ name, role, rel: header(), you: `You: ${i.text}`, line: '…', note: ltState(), choices: [{ t: 'Stop waiting' }] }).then(() => { LT.abort(); return null; });
      mouthFor(G, n, 30);
      const u = p && M ? M.intentOf(i.text) : M ? M.intentOf(i.text) : null; if (u && !p) PS.heard(G, n, u);
      if (u && p) { M.train(p, u); M.remember(p, 'experience', `${G.seed.you.name} said to me: \u201c${i.text.slice(0, 120)}\u201d`); PS.heard(G, n, u); if (n.id != null) { const d = { praise: 3, apology: 2, agree: 2, offer: 2, insult: -6, threat: -7, disagree: -1 }[u.intent] || 0; if (d) C.bumpRel(n.id, d, d > 0 ? 1 : -1); } }
      const r = (await Promise.race([LT.reply(n, i.text, (t) => ui.setLine(t), heard), stopP])) || { live: false, text: LT.offline(n, i.text), why: 'You stopped waiting.' };
      mouthFor(G, n, Math.min(5, 0.8 + r.text.length * 0.02)); G.voices?.say(n, r.text);
      line = r.text; youSaid = `You: ${i.text}`;
      talkNote = r.live ? `Live \u00b7 ${LT.model}` : `Answered from the record, not live. Click the Live talk light at the bottom left to see exactly why and how to fix it.`;
      if (n.id != null && !s.talked[n.id + ':own:' + s.day]) { s.talked[n.id + ':own:' + s.day] = 1; C.met(n.id); C.bumpRel(n.id, 1); }
      continue;
    }
    const k = ch[i].k;
    if (k === 'topic') { const tp = ch[i].tp; asked.add(tp.k); PS.notice(G, n, PS.PERSONAL.has(tp.k) ? 'person' : tp.k === 'bill' ? 'vote' : 'person'); logTalk(G, n, tp.k, tp.q); youSaid = `You: ${tp.q}`; if (n.id != null && !s.talked[n.id + ':t:' + tp.k + ':' + s.day]) { s.talked[n.id + ':t:' + tp.k + ':' + s.day] = 1; C.bumpRel(n.id, 1); }
      if (G.livetalk?.up) { liveAsk = { ins: `${G.address} asks you: "${tp.q}" Answer in your own voice, two to four sentences. What you would say, from your own life: ${tp.a}`, fb: tp.a }; line = '\u2026'; } else line = speak(n, GS.replyTo(G, n, tp.q)); continue; }   // JAP-88: generated, on the asked topic
    if (k === 'craft') { s.asked['craft:' + (n.id ?? n.name) + ':' + s.day] = 1; youSaid = null; PS.notice(G, n, 'person'); line = speak(n, await CR.teachOne(G, n, ch[i].tk, name, role)); if (n.id != null) C.bumpRel(n.id, 1); continue; }
    if (k === 'answer') { youSaid = `You: ${ch[i].t}`; line = speak(n, PS.testReply(G, n, ch[i].a)); continue; }
    if (k === 'mil') { youSaid = `You: ${ch[i].t}`; line = speak(n, n.mil.answer(ch[i].q)); continue; }
    if (k === 'hosp') { youSaid = `You: ${ch[i].t}`; line = speak(n, n.hosp.answer(ch[i].q)); continue; }
    if (k === 'pit') { youSaid = `You: ${ch[i].t}`; line = speak(n, n.pit.answer(ch[i].q)); continue; }
    if (k === 'shoptalk') {
      const SI = await import('../world/shopinterior.js');
      if (ch[i].q === 'buy') return 'counter';   // talkTo ends the talk as it ends every talk, then opens the counter
      line = speak(n, SI.shopTalkAnswer(G, n, ch[i].q)); continue;
    }
    if (k === 'geo') { youSaid = 'You: ' + ch[i].t; const fb = GEO.envoyAnswer(G, n, ch[i]); if (G.livetalk?.up) { liveAsk = { ins: G.address + ' says to you: "' + ch[i].t + '" Answer in your own voice, as your country’s envoy, in two to four sentences. What is so: ' + fb, fb }; line = '…'; } else line = speak(n, GS.replyTo(G, n, ch[i].t)); continue; }   // JAP-88
    if (k === 'origin') { youSaid = 'You: Where are you from?'; PS.notice(G, n, 'person'); const fb = OR.originAnswer(G, n); if (G.livetalk?.up) { liveAsk = { ins: `${G.address} asks where you are from. ${OR.originPrompt(G, n)} Answer in your own voice, one to three sentences, true to where you were born and where you live now.`, fb }; line = '\u2026'; } else line = speak(n, GS.replyTo(G, n, 'Where are you from?')); continue; }   // JAP-88
    if (k === 'heard') { youSaid = `You: ${ch[i].t}`; let hl = null; try { const GS = await import('./gossip.js'); hl = GS.heardLine(G, n); } catch (e) { } try { const LL = G.lore?.mouthLine?.(n); const nm = n.name || n.p?.name; if (LL) hl = hl && hl !== LL ? hl + ' ' + LL : LL; } catch (e) { } line = speak(n, hl || GS.generate(G, n, { intent: 'rumour' })); continue; }
    if (k === 'cssched' || k === 'csbills' || k === 'csbiz' || k === 'csdiary' || k === 'csres') { youSaid = `You: ${ch[i].t}`; const OS = await import('./officestaff.js'); line = speak(n, OS.staffAnswer(G, n, k)); continue; }
    if (k === 'family_ask' || k === 'family_event' || k === 'family_ancestors' || k === 'family_feud') { youSaid = `You: ${ch[i].t}`; const FD = await import('./family_dialogue.js'); line = speak(n, FD.answerFamilyChoice(G, n, ch[i])); continue; }
    if (k === 'bye') { const bye = farewell(n); speak(n, bye); ui.say({ name, role, rel: header(), line: bye, choices: [] }); await waitShort(G, 900); return; }
    if (k === 'mind') { PS.notice(G, n, 'person'); const told = lineOf('thought', 'now', 'want', 'hope', 'vision'); const mm = p && M ? M.of(p) : null; const fb = told || (mm && (mm.thoughts[0]?.t || mm.brain.inner)) || 'Nothing I would say in a hallway, sir.'; if (p && M) M.train(p, { intent: 'question', aboutThem: true }); if (G.livetalk?.up) { liveAsk = { ins: `${G.address} asks what is on your mind. Tell them, honestly and in your own voice, in two to four sentences.`, fb }; line = '\u2026'; } else line = speak(n, GS.replyTo(G, n, 'What is on your mind?')); continue; }   // JAP-88
    if (k === 'life') { PS.notice(G, n, 'person'); line = speak(n, GS.replyTo(G, n, smallTalkQ(p.life || {}))); s.talked[n.id + ':life'] = 1; if (n.id != null) C.bumpRel(n.id, 4); continue; }
    if (k === 'brief') { try { const AD = await import('./advisors.js'), A = await AD.advise(G, n.staff?.k); recs = A.recs.length ? A.recs : null; line = speak(n, A.read + (recs ? ' Here is what I would do.' : '')); } catch (e) { line = speak(n, brief(G, n.staff?.k)); } continue; }
    if (k === 'rec') { const r = ch[i].r; recs = null; youSaid = `You: ${r.t}${r.act ? '.' : '?'}`; line = speak(n, r.act ? (await r.act()) || 'Done.' : `${r.effect}${r.no ? ' ' + r.no : ''}`); continue; }
    if (k === 'next') { line = speak(n, nextThing(G)); continue; }
    if (k.startsWith('rom:') || ['woo', 'date', 'propose', 'unwoo'].includes(k)) { youSaid = `You: ${ch[i].t}`; line = speak(n, await G.court.courtAct(G, n, p, k)); continue; }
    if (k === 'court') { const PT = await import('./party.js'); youSaid = `You: ${ch[i].t}`; line = speak(n, PT.court(G, { id: p.id })); continue; }
    if (k === 'hand') {
      s.asked['hand:' + n.name] = 1; C.nudge('approval', 0.15, 0, 100);
      line = speak(n, rng(n.name)() < 0.5 ? 'They will not believe this at home. Thank you, sir.' : `Keep the river off us, ${G.address || 'sir'}. That is all we ask.`);
      bus.emit('anim', 'shake'); continue;
    }
    if (k === 'press') { line = await pressLine(G, n, name, role, header); continue; }
    if (k === 'speaker') { PS.notice(G, n, 'vote'); line = await speakerAsk(G, n, header); continue; }
    if (k === 'whip') { PS.notice(G, n, 'vote'); line = await whip(G, n, name, role, header); continue; }
  }
}

function greeting(G, n) {
  const p = n.p, r = n.id != null ? G.career.rel(n.id)[0] : 20, h = (G.clock.minute % 1440) / 60;
  const AD = G.address || 'Sir', LN = lastName(G.seed.you.name || '') || AD;
  // JAP-88: greetings in the citizen's own generated words (people from abroad keep their people's greeting)
  try { const g = GS.greet(G, n); if (g) return g; } catch (e) { console.warn('generative greeting', e); }   // JAP-88: everyone, envoys included
  if (n.realm) return `${PE.hello(n.realm, AD)} ${p?.lines?.say && r > -20 ? p.lines.say : PE.opener(n.realm, AD)}`.trim();
  const tod = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  if (n.role === 'guard') { const A = G.address || 'Sir'; return [`${A}.`, `Good ${tod}, ${A}.`, `${A}. Quiet ${h < 6 || h >= 22 ? 'night' : 'day'} so far.`, `${A}. Mind the step, it is wet by the door.`][(n.seed >>> 0) % 4]; }
  if (n.role === 'staff') return ['Sir.', AD + '.', `${n.staff?.k === 'chief' ? 'There you are, sir.' : 'Sir — a minute?'}`][(n.seed >>> 0) % 3];
  if (n.role === 'press') return `${AD}. Do you have a minute for the ${p?.outlet || 'paper'}?`;
  if (n.role === 'public' || n.role === 'tourist' || n.role === 'wander') return `Good ${tod}, ${AD}.`;
  if (r < -60) return p?.lines?.say && Math.random() < 0.4 ? p.lines.say : `${AD}. What do you want?`;
  if (r < -20) return `${LN}. ${p?.lines?.say && Math.random() < 0.5 ? p.lines.say : 'Make it quick.'}`;
  return p?.lines?.say || `Good ${tod}, ${AD}.`;
}
function farewell(n) { try { const g = _G && GS.farewell(_G, n); if (g) return g; } catch (e) { console.warn('generative farewell', e); } return n.role === 'guard' ? ((A) => [`${A}.`, `Good to talk, ${A}.`, `I will be here, ${A}.`, `Mind how you go, ${A}.`])(_G?.address || 'sir')[(n.seed >>> 0) % 4] : n.role === 'staff' ? 'Sir.' : [(_G?.address || 'Sir') + '.', 'Sir.', 'Good luck at five.', 'We will talk.'][(n.seed >>> 0) % 4]; }
function smallTalkQ(life) { return life.team ? `How are the ${life.team} doing?` : life.hobby ? `Still ${life.hobby}?` : life.music ? `Heard ${life.music} lately?` : 'How is the family?'; }
function smallTalkA(p) {
  const l = p.life || {};
  if (l.team) return `${l.team}? Do not start me. ${l.sport ? `There is no ${l.sport} worth watching this season` : 'They will break my heart again'} — and I will be there anyway.`;
  if (l.hobby) return `When the House lets me. ${l.hobby} is the only thing in my week that does what I ask.`;
  return 'Better than the building, sir. Thank you for asking.';
}
function waitShort(G, ms) { return new Promise(r => setTimeout(r, ms)); }

// ------------------------------------------------------------------ the whip
async function whip(G, n, name, role, header) {
  const { ui, career: C } = G, s = C.s, house = C.house, p = n.p || {}, tr = p.traits || {};
  const b = s.bill, st = house.stance(n.id), r = C.rel(n.id), aff = r[0], resp = r[1];
  const sponsorLast = lastName(b.sponsor || '');
  if (st === 'y') {
    const opts = [];
    if (!s.asked[n.id + ':bring'] && (p.influence ?? 0) > 20) opts.push({ t: 'Bring someone with you.', sub: oddsWord(0.35 + aff / 250 + (p.influence ?? 30) / 300) });
    opts.push({ t: 'Good. Thank you.' });
    const i = await ui.say({ name, role, rel: header(), line: speak(n, `You have my vote. ${sponsorLast === lastName(p.name || '') ? 'It is my bill, sir.' : `It is ${sponsorLast}'s bill and it is a decent one.`}`), choices: opts });
    if (opts[i].t.startsWith('Bring')) {
      s.asked[n.id + ':bring'] = 1;
      const pr = 0.35 + aff / 250 + (p.influence ?? 30) / 300;
      if (roll(C, n, 'bring') < pr) { const m = house.swing(2, { state: p.state }); C.log(`${p.name} brought ${m} more from ${p.state}.`, 'whip'); bus.emit('whip'); return speak(n, `I will walk ${p.state} over myself. Call it ${m} more.`); }
      return speak(n, 'I have done what I can, sir. They will not move for me.');
    }
    return speak(n, 'Five o\'clock, then.');
  }
  if (s.asked[n.id] === 'no') return speak(n, 'You have had my answer, sir.');
  const town = p.lines?.town || p.state;
  const same = p.party === b.party;
  const P = {
    party: clamp(0.18 + (tr.loyalty ?? 50) / 150 + aff / 500 + (same ? 0.08 : -0.15), 0.05, 0.92),
    place: clamp(0.24 + (tr.ambition ?? 50) / 230 + (b.state === p.state ? 0.25 : 0) + resp / 600, 0.05, 0.9),
    trade: clamp(0.6 + (aff < -50 ? -0.16 : 0) + (G.seed.exec?.temper === 'a dealer' ? 0.04 : 0), 0.1, 0.9),
    lean: clamp(0.36 + resp / 380 - (tr.temper ?? 50) / 260, 0.05, 0.85),
  };
  for (const k of Object.keys(P)) P[k] = clamp(P[k] + PS.tilt(G, n, k), 0.04, 0.94);   // their mood, what is between you, their own will
  const opts = [
    { t: same ? `It is ${sponsorLast}'s bill. It is ours.` : `It is a good bill, whoever wrote it.`, k: 'party' },
    { t: b.state === p.state ? `${p.state} gets the first call on the money.` : `${town} needs this as much as ${b.town || b.state || 'anywhere'}.`, k: 'place' },
    { t: 'Name what you need.', k: 'trade', x: 'you will owe a favour' },
    { t: 'I will remember how you vote.', k: 'lean', x: 'they may resent it' },
    { t: 'Never mind.', k: 'no' },
  ];
  const intro = st === 'n' ? `I am against it, sir. ${p.lines?.private && Math.random() < 0.4 ? p.lines.private : 'You know why.'}` : `I have not decided. ${s.asked[n.id] === 'think' ? 'I said I would think. I am thinking.' : 'Convince me.'}`;
  const i = await ui.say({ name, role, rel: header(), line: speak(n, intro), choices: opts.map(o => ({ t: o.t, sub: o.k === 'no' ? null : `${oddsWord(P[o.k])}${o.x ? ' · ' + o.x : ''}` })) });
  const k = opts[i].k; if (k === 'no') return speak(n, 'Sir.');
  { const wr = PS.willRefuse(G, n, k); if (wr) { s.asked[n.id] = 'no'; s.asked[n.id + ':done'] = 1; if (k === 'lean') PS.notice(G, n, 'pressed'); return speak(n, wr); } }
  const x = roll(C, n, k), pr = P[k];
  if (x < pr) {
    const moved = house.win(n.id);
    s.asked[n.id + ':done'] = 1; s.asked[n.id] = 'yes';
    if (k === 'trade') { PS.notice(G, n, 'took'); C.bumpRel(n.id, 4, 0, -1); C.note(`You owe ${p.name} a favour for the vote on the ${b.title}.`); }
    else if (k === 'lean') { C.bumpRel(n.id, -8, 6); PS.notice(G, n, 'pressed'); } else C.bumpRel(n.id, 3);
    C.log(`${p.name} came over on the ${b.title}${moved ? `, with ${moved} more` : ''}.`, 'whip'); bus.emit('whip');
    const yes = whipReplyVoice(p, b, town, k, C.s.day);
    return speak(n, yes + (moved ? ` ${moved === 1 ? 'One more' : moved + ' more'} will come with me.` : ''));
  }
  if (x < pr + 0.12 && s.asked[n.id] !== 'think') { s.asked[n.id] = 'think'; house.push(house.seatOf(n.id), 0.035); bus.emit('whip'); return speak(n, 'I will think about it. Ask me again before five.'); }
  s.asked[n.id] = 'no'; s.asked[n.id + ':done'] = 1;
  if (k === 'lean') { PS.notice(G, n, 'pressed'); PS.shock(G, n, -0.35); C.bumpRel(n.id, -20, -4); house.lose(n.id, 0.08); bus.emit('whip'); return speak(n, `Is that a threat, ${G.address || 'sir'}? Then the answer is no.`); }
  C.bumpRel(n.id, -2);
  return speak(n, { party: 'The party is not a reason, sir. Not on this one.', place: `${town} will manage without it. No.`, trade: 'There is nothing you have that I want enough. No.' }[k]);
}
function roll(C, n, k) { return rng('ask' + C.s.day + ':' + n.id + ':' + k + ':' + (C.s.asked[n.id] || ''))(); }

async function speakerAsk(G, n, header) {
  const { ui, career: C } = G, s = C.s, house = C.house;
  s.asked['speaker'] = 1;
  const r = C.rel(n.id ?? -1)[0];
  const pr = clamp(0.3 + r / 300 + (s.approval - 50) / 250, 0.1, 0.8);
  const i = await ui.say({ name: n.p?.name || n.name, role: 'Speaker of the House', rel: header(), line: speak(n, 'I run the floor, sir. I do not run my members. What are you asking?'), choices: [{ t: 'Free a few of yours to vote their districts.', sub: oddsWord(pr) }, { t: 'Nothing. Just making sure you have the room.' }] });
  if (i === 1) return speak(n, `I always have the room, ${G.address || 'sir'}.`);
  if (rng('spk' + s.day)() < pr) { const m = house.swing(5, { party: n.p?.party || 'COM' }); C.log(`The Speaker loosened the whip: ${m} of hers came free.`, 'whip'); bus.emit('whip'); return speak(n, `I will tell the cloakroom it is a conscience vote. Call it ${m}.`); }
  return speak(n, 'Not on a bill of yours, sir. Not this week.');
}

async function pressLine(G, n, name, role, header) {
  const { ui, career: C } = G, s = C.s, b = s.bill;
  s.asked['press:' + (n.id ?? n.name)] = 1;
  const town = b.town || b.state || 'the counties';
  const opts = [
    { t: `“${town} has waited long enough.”`, d: [0.6, 1], sw: 2 },
    { t: `“Ask ${lastName(b.sponsor || '')}. It is her bill, and a good one.”`, d: [0.3, 0], sw: 1 },
    { t: '“The House will do its job at five.”', d: [0, 0], sw: 0 },
    { t: '“No comment.”', d: [-0.4, -1], sw: 0 },
  ];
  const i = await ui.say({ name, role, rel: header(), line: speak(n, 'Anything on the record, sir?'), choices: opts.map(o => ({ t: o.t })) });
  const o = opts[i];
  C.nudge('approval', o.d[0], 0, 100); C.nudge('mood', o.d[1]);
  let moved = 0; if (o.sw && !s.whip.result) moved = C.house.swing(o.sw, { d: 0.08 });
  if (moved) bus.emit('whip');
  C.wire(`${o.t.replace(/[“”]/g, '')} — the President, on the ${b.title}`, n.p?.outlet || 'The Wire');
  return speak(n, i === 3 ? 'That is a comment too, sir.' : `Thank you, ${G.address || 'sir'}. That runs tonight.`);
}

// ------------------------------------------------------------------ staff briefings
export function brief(G, k) {
  const C = G.career, s = C.s, b = s.bill, c = C.house.count();
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  switch (k) {
    case 'chief': return nextThing(G);
    case 'polit': {
      if (s.whip.result) return `It is done: ${s.whip.result.aye} to ${s.whip.result.no}. ${s.whip.result.passed ? 'Now the Senate.' : 'We count again tomorrow.'}`;
      const short = c.need - c.aye;
      const gettable = G.cast.list.filter(n => n.role === 'member' && n.state !== 'gone' && C.house.stance(n.id) !== 'y' && !s.asked[n.id + ':done']).slice(0, 3)
        .map(n => `${n.p?.name}${n.roomKey ? ' (' + (G.B.rooms.find(r => r.key === n.roomKey)?.name || 'in the building') + ')' : ''}`);
      return `If they called it now: ${c.aye} aye, ${c.no} no, ${c.und} who could go either way. ${short > 0 ? `${lastName(b.sponsor || '')} needs ${short} more.` : 'We have it, if it holds.'} ${gettable.length ? 'Worth a word: ' + gettable.join('; ') + '.' : 'Use the phone for the ones who are away.'}`;
    }
    case 'econ': if (s.eco) { const E = s.eco; return `${(E.unemp * 100).toFixed(1)} in a hundred are out of work, wages are ${E.wage.toFixed(2)} of an ordinary year, and bread is ${s.bread.toFixed(2)}. The treasury holds ${fmt(s.money.treasury)} and ${E.rev >= E.spend ? 'gains' : 'loses'} ${fmt(Math.abs(E.rev - E.spend))} a day. ${E.why[0]?.t || ''}`; }
      return `Bread is ${s.bread.toFixed(2)} a loaf. The guilder index stands at ${s.money.index.toFixed(1)} and the treasury at ${fmt(s.money.treasury)} thousand. ${s.desk.length ? `The ${s.desk[0].title} spends some of it; the country can bear it.` : 'Nothing on the desk costs us this week.'}`;
    case 'legal': {
      const a = s.desk[0]; if (!a) return 'Your desk is clear, sir. Nothing waits on your hand.';
      const need = Math.ceil((a.house[0] + a.house[1]) * 2 / 3);
      return `The ${a.title} is clean. If you veto it, they need ${need} to override and they had ${a.house[0]}. Either way it stands.`;
    }
    case 'foreign': {
      const worst = Object.entries(s.realms).sort((x, y) => x[1] - y[1])[0];
      const ev = s.events.find(e => e.key === 'reach' && e.state !== 'done' && e.state !== 'missed') || s.events.find(e => e.key === 'reach');
      return `${REALMS[worst[0]].replace(/^t/, 'T')} sit at ${Math.round(worst[1])} with us, the worst of the six. ${ev && ev.state !== 'done' ? `They come at ${ev.hour > 12 ? ev.hour - 12 : ev.hour} for ${ev.realm ? 'something' : 'grain and a quiet border'}.` : ''} Every concession since day 488 has bought a week.`;
    }
    case 'press': return `Approval is ${Math.round(s.approval)}. The country's mood is ${s.mood > 0 ? 'up' : 'down'} at ${s.mood.toFixed(1)}. The desks will write the river story whatever you do — the question is whether you are in the picture.`;
  }
  return 'Sir.';
}
export function nextThing(G) {
  const C = G.career, s = C.s, m = (G.clock.minute % 1440);
  const ev = s.events.filter(e => e.state !== 'done' && e.state !== 'missed').sort((a, b) => a.hour - b.hour);
  // what the room you sit in is doing now is not "still open": it is done when the room rises
  const sitting = G.proceedings?.room && G.proceedings.sits?.(G.proceedings.room) ? G.proceedings.room : null;
  const left = s.goals.filter(g => !g.done && !(sitting && g.room === sitting)).map(g => lc1(g.t));
  const at = (h) => { const m = Math.round(h * 60), hh = Math.floor(m / 60) % 24, mm = m % 60, h12 = ((hh + 11) % 12) + 1; return mm ? `${h12}:${String(mm).padStart(2, '0')}` : `${h12} o'clock`; };
  const evs = ev.map(e => `${at(e.hour)}: ${lc1(e.t.replace(/^Travel: /, ''))}`);
  const voteH = s.bill.voteHour;
  const parts = [];
  if (evs.length) parts.push(evs.join('; '));
  if (s.bill.stage && s.bill.stage !== 'vote') parts.push(`the ${s.bill.title} is ${s.bill.stage === 'committee' ? 'in committee' : 'in floor debate'}${s.bill.voteDay == null ? '' : s.bill.voteDay <= s.day ? ', and the House votes on it today' : s.bill.voteDay === s.day + 1 ? ', and the House votes on it tomorrow' : `, and the House votes on it on day ${s.bill.voteDay}`}`);
  else if (!s.whip.result && m < voteH * 60) parts.push(`${at(voteH)}: the vote`);
  return `${parts.length ? parts.map((x) => x.replace(/^./, c => c.toUpperCase())).join('. ') + '.' : 'The rest of the day is yours.'} ${left.length ? 'Still open: ' + left.slice(0, 3).join('; ') + '.' : ''}`.trim();
}

// ------------------------------------------------------------------ the whip by telephone (harder than in the hall)
export function phoneOdds(G, id) {
  const C = G.career, b = C.s.bill, p = C.person(id) || {}, tr = p.traits || {}, r = C.rel(id), aff = r[0], resp = r[1], same = p.party === b.party;
  const o = {
    party: clamp(0.08 + (tr.loyalty ?? 50) / 150 + aff / 500 + (same ? 0.08 : -0.15), 0.04, 0.82),
    place: clamp(0.14 + (tr.ambition ?? 50) / 230 + (b.state === p.state ? 0.25 : 0) + resp / 600, 0.04, 0.82),
    trade: clamp(0.5 + (aff < -50 ? -0.16 : 0), 0.08, 0.8),
  };
  const pn = { p, id, name: p.name }; for (const k of Object.keys(o)) o[k] = clamp(o[k] + PS.tilt(G, pn, k), 0.04, 0.86);
  return o;
}
export { oddsWord, relWord };
export function phoneWhip(G, id, k) {
  const C = G.career, s = C.s, p = C.person(id) || {}, b = s.bill, town = p.lines?.town || p.state;
  s.asked['call:' + id] = 1;
  const pn = { p, id, name: p.name }; PS.notice(G, pn, 'vote');
  { const wr = PS.willRefuse(G, pn, k); if (wr) { s.asked[id] = 'no'; s.asked[id + ':done'] = 1; return { ok: false, line: wr }; } }
  const pr = phoneOdds(G, id)[k], x = rng('call' + s.day + ':' + id + ':' + k)();
  if (x < pr) {
    const moved = C.house.win(id); s.asked[id + ':done'] = 1; s.asked[id] = 'yes';
    if (k === 'trade') { PS.notice(G, pn, 'took'); C.bumpRel(id, 3, 0, -1); C.note(`You owe ${p.name} a favour for the vote on the ${b.title}.`); } else C.bumpRel(id, 2);
    C.log(`${p.name} came over on the ${b.title}, by telephone${moved ? `, with ${moved} more` : ''}.`, 'whip'); bus.emit('whip');
    return { ok: true, line: ({ party: 'All right. Put me down. Do not make a habit of ringing.', place: `For ${town}. Put me down.`, trade: 'Fine. You owe me, and I keep a list.' })[k] + (moved ? ` ${moved === 1 ? 'One more' : moved + ' more'} will come with me.` : '') };
  }
  if (x < pr + 0.1) { C.house.push(C.house.seatOf(id), 0.03); bus.emit('whip'); return { ok: false, line: 'Let me think about it. Come and find me before the bell.' }; }
  C.bumpRel(id, -2);
  return { ok: false, line: ({ party: 'You rang me for that? No, sir.', place: `${town} will manage. No.`, trade: 'Not over the telephone. No.' })[k] };
}

export function whipReplyVoice(p, b, town, k, day = 1) {
  const tr = p?.traits || {};
  const warm = (tr.warmth ?? 50) > 60, blunt = (tr.temper ?? 50) > 62, loyal = (tr.loyalty ?? 50) > 65;
  const st = p?.state || town || 'my district', title = b?.title || 'the bill';
  const r = rng('whipvoice:' + String(p?.id ?? p?.name ?? '0') + ':' + k + ':' + day);
  const pools = {
    party: loyal
      ? [`I have never broken with the caucus yet, and I will not start on ${title}.`, `Mark me aye for the party whip — ${st} expects us to hold the line.`]
      : [`All right — I will stand with the party on ${title} this once.`, `Put ${st} in the aye column for the caucus, though I have my doubts.`],
    place: [`If ${title} delivers for ${town || st}, you have my vote.`, `For the people of ${town || st}, I will vote aye when the clerk calls my name.`, `${town || st} has waited long enough — count me in.`],
    trade: blunt
      ? [`Done. You have my aye on ${title}, and I will be in your office when my bill comes up.`, `You bought ${st}'s vote — keep your end of the ledger.`]
      : [`Very well. I will back ${title}, and I trust you will remember ${st} when I ask.`, `Agreed — one hand washes the other in this House.`],
    lean: warm
      ? [`You drive a hard bargain, sir. Put me down aye, though I will not forget how you asked.`, `Fine — I will cast the aye vote, but our accounts are not settled.`]
      : [`Do not mistake my vote on ${title} for friendship. Put me down.`, `You have my aye today. Do not lean on ${st} like that twice.`],
  };
  const arr = pools[k] || pools.party;
  return arr[Math.floor(r() * arr.length)];
}
