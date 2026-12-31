// The set pieces you walk into: the Desk, the cabinet, the Reach at six, the bronze, the relic cases, the Engine,
// Esopus doors and shops, food, the lift and the bed.
import { bizBlock } from './business.js';
import { voteToday, stageText } from './billstage.js';
import * as THREE from 'three';
import { el, clamp, rng, bus, sleep, lastName, firstName, fmtTime, warName } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { REALMS, fit, enact } from './state.js';
import * as AN from './answers.js';
import { brief, nextThing, shortBill } from './talk.js';
import { marketView, graph } from './market.js';
import { campaignBlock } from './careers.js';
import { buildStand } from './stance.js';
import { billFold } from './billtext.js';
import * as AMD from './amend.js';
import * as PS from './psyche.js';

// a bill's cost in guilders; a bill that raises money says so
const costText = (c) => (c == null || c === '' ? null : typeof c === 'number' ? (c < 0 ? `\u0192${Math.round(-c).toLocaleString('en-US')} a year raised` : `\u0192${Math.round(c).toLocaleString('en-US')}`) : String(c));

const Y = 3;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ helpers
function shot(G, pos, look, fov = 46, dur = 0.9) { G.camRig._resume = G.camRig._resume || 'third'; G.camRig.setShot({ pos, look, fov }, dur); }
function unshot(G) { G.camRig.clearShot(0.8); }
async function lines(G, who, list, choicesLast = null) {
  let out = 0;
  for (let i = 0; i < list.length; i++) {
    const last = i === list.length - 1;
    out = await G.ui.say({ name: who.name, role: who.role, line: list[i], choices: last && choicesLast ? choicesLast : [{ t: last ? 'Go on' : 'Go on' }] });
    who.npc?.speak(Math.min(5, 0.8 + list[i].length * 0.04));
  }
  return out;
}

// ------------------------------------------------------------------ the Desk
export async function deskScene(G, o = {}) {
  const { ui, player, career: C } = G, s = C.s;
  // from another desk (the Commandant's at the Military College) the same papers open where you sit: no move to the Capitol
  if (o.inPlace || G.room?.key?.startsWith?.('co:') || G.roomKey?.startsWith?.('co:')) o.inPlace = true;
  // already in the chair (you sat down yourself, or closed the papers and stayed): no fade, no walk back to the chair
  const seated = o.inPlace || (player.state === 'seat' && player.seat?.kind === 'desk');
  if (!seated) {
    const seat = { x: -47.0, y: Y + 0.46, z: 0, yaw: Math.PI / 2, kind: 'desk', room: 'exec', taken: null };
    await ui.fade(true, 260);
    player.place(-47.0, Y, 0, Math.PI / 2); player.sitOn(seat); player._seatFrom.set(-47.4, Y, -1.3);
  }
  if (!o.inPlace) shot(G, V(-48.3, Y + 1.85, 1.15), V(-45.3, Y + 0.85, -0.25), 48, seated ? 0.6 : 0.01);
  if (!seated) { await sleep(120); await ui.fade(false, 300); }
  // at the desk: what waits for your hand, the bills to read, the computer, a rest, or the end of the day
  for (;;) {
    const late = (G.clock.minute % 1440) >= 17 * 60;
    const pick = await ui.sheet((doc, done) => {
      doc.append(kick('The Desk · the Sovereign\u2019s Office'), h2(s.desk.length ? (s.desk.length > 1 ? `${s.desk.length} acts wait for your hand.` : `The ${s.desk[0].title} waits for your hand.`) : 'Your desk is clear.'));
      doc.append(p(s.desk.length ? 'An act that has passed both chambers becomes law when you sign it, or goes back when you refuse. Read it first.' : 'Nothing waits on your signature. The papers, the computer and the chair are yours.'));
      const col = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' } });
      const row = (t, sub, k, primary) => col.append(el('button', { class: 'btn' + (primary ? ' primary' : ''), style: { textAlign: 'left' }, onclick: () => done(k) }, t, el('div', { style: { fontSize: '12px', opacity: '.75', marginTop: '2px' } }, sub)));
      if (s.desk.length) row(`Read and sign or veto: ${s.desk[0].title}`, 'The text, the votes it passed by, and what each choice does.', 'sign', true);
      if (G.isHead) row('The business of the office', 'Your cabinet and its nominations, the High Court, clemency, a treaty, a call to a foreign capital, your party called in, orders and war.', 'exec', !s.desk.length);
      row('The ceremonies of state', 'The State of the Union, the State Balls and the Military Parades: what is coming, and calling one.', 'ceremonies');
      row('Read the bills', `The ${s.bill.title}, ${stageText(s)}.${s.senateBill ? ` In the Senate: the ${s.senateBill.title}, vote on day ${s.senateBill.voteDay}.` : ''} Then what is coming.`, 'bills');
      row('Wake the desk computer', 'Inbox, bills, schedule, the wire, polls, money, the parties, your staff, the lore, the statute book and your journal.', 'pc');
      { let st = ''; try { st = localStorage.getItem('onu.officeStyle') || ''; } catch (e) { }
        if (G.cap?.royalNation) row(st === 'engine' ? 'Redecorate: back to the palace' : 'Redecorate: the Engine\u2019s design', st === 'engine' ? 'Crimson damask, gilt and mirrors again. It is done when you next come back to the Capitol (the next time the game is opened).' : 'The office as the Engine drew it: dark wood, brown walls with a gilt pattern, black granite, blue velvet and a crimson rug. It is done when you next come back to the Capitol (the next time the game is opened).', 'deco'); }
      row('Sit a while', 'Ten minutes. No paper, no telephone, nobody\u2019s name in your mouth.', 'rest');
      if (late) row('Finish here for the day', 'Put the pen down in your own chair. The day ends and the night passes.', 'night');
      row('Stand up', 'Back to the room. (Close this to stay in the chair: E opens the desk again.)', 'stand');
      doc.append(col);
    });
    if (!pick) { unshot(G); G.ui.toast('You stay in the chair. E: the desk again. Walk to stand up.', '', 3500); return; }   // closed: you stay seated
    if (pick === 'stand') break;
    if (pick === 'sign') { while (s.desk.length) { const r = await actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) C.done('desk'); }
    else if (pick === 'exec') { const m = await import('./executive.js'); await m.execDesk(G); }
    else if (pick === 'bills') await deskComputer(G, 'bills');
    else if (pick === 'ceremonies') { const m = await import('./ceremonies.js'); await m.deskCeremonies(G); }
    else if (pick === 'pc') await deskComputer(G, 'inbox');
    else if (pick === 'deco') { let st = ''; try { st = localStorage.getItem('onu.officeStyle') || ''; localStorage.setItem('onu.officeStyle', st === 'engine' ? 'palace' : 'engine'); } catch (e) { }
      C.log(st === 'engine' ? 'You had the office put back as the palace had it.' : 'You had the office redone as the Engine drew it.', 'office');
      ui.toast(st === 'engine' ? 'The palace decorators come tonight. It is done when you next come back to the Capitol.' : 'The decorators come tonight with the Engine\u2019s drawings. It is done when you next come back to the Capitol.', '', 6000); }
    else if (pick === 'rest') { G.clock.minute += 10; C.log('You sat ten minutes at your desk and did nothing.'); ui.toast('Ten minutes. The building goes on without you, and is still there after.'); }
    else if (pick === 'night') { player.stand(); unshot(G); await G.director.dayEnd('desk'); return; }
  }
  player.stand(); unshot(G);
}

export function actSheet(G, a) {
  const { career: C } = G, s = C.s, you = G.seed.you;
  const need = Math.ceil((a.house[0] + a.house[1]) * 2 / 3);
  return G.ui.sheet((doc, done) => {
    doc.append(kick('Enrolled act · for the signature of the President'), h2(a.title));
    doc.append(p(`Passed the House ${a.house[0]} to ${a.house[1]}, the Senate ${a.senate[0]} to ${a.senate[1]}.${a.sponsor ? ' Carried by ' + a.sponsor + '.' : ''}`));
    doc.append(AMD.changeBlock(a, { title: 'What changed on its way to you', you: you.name }));
    const ol = el('ol'); for (const c of a.clauses || []) ol.append(el('li', AMD.isAmendClause(c) ? { style: { fontStyle: 'italic' } } : null, AMD.isAmendClause(c) ? AMD.clauseText(c) + ' (added by amendment)' : c)); doc.append(ol);
    doc.append(billFold(G, a, { label: 'Read the enrolled act in full, as written' }));
    if (a.note) doc.append(p(a.note, { fontSize: '14px', fontStyle: 'italic', opacity: '0.8' }));
    if (G.seed.exec?.note) doc.append(p(`In your own hand, in the margin of the last one: “${G.seed.exec.note}.”`, { fontSize: '14px', opacity: '0.75' }));
    const sig = el('div', { class: 'sig', 'aria-live': 'polite' }); doc.append(sig);
    const row = acts();
    const fin = async (kind) => {
      row.querySelectorAll('button').forEach(b => b.disabled = true);
      if (kind === 'sign' || kind === 'trade') { await writeSig(sig, you.name); bus.emit('sfx', 'pen'); }
      else if (kind === 'veto') { sig.style.color = '#8a2a1a'; await writeSig(sig, 'Returned without signature — ' + String(you.name || '').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + '.').join('')); bus.emit('sfx', 'stamp'); }
      decide(G, a, kind, need);
      await sleep(900); done(kind);
    };
    row.append(btn('Sign it', () => fin('sign'), 'primary'), btn('Veto it', () => fin('veto')), btn('Sign it for two appointments', () => fin('trade')), btn('Leave it on the desk', () => done(null)));
    doc.append(row);
  });
}
async function writeSig(elx, text) { elx.textContent = ''; for (let i = 1; i <= text.length; i++) { elx.textContent = text.slice(0, i); await sleep(38); } }
export function publicReactionByGroup(G, a, kind) {
  const s = G.career?.s || {}, yourParty = G.seed?.you?.party || 'OWN';
  const hTot = Math.max(1, (a.house?.[0] || 0) + (a.house?.[1] || 0));
  const popularity = ((a.house?.[0] || 91) / hTot) - 0.5; // -0.5..+0.5
  const aligned = a.party === yourParty;
  const isRelief = /relief|grain|bread|wage/i.test(a.title || '');
  const baseDelta = kind === 'veto' ? (aligned ? -2.4 : 1.4) : (aligned ? 1.8 : -0.4);
  const oppDelta = kind === 'veto' ? (aligned ? 0.8 : -2.2) : (aligned ? -0.5 : 1.6);
  const indepDelta = (kind === 'veto' ? -popularity * 4.5 : popularity * 4.0) + (isRelief && kind !== 'veto' ? 1.4 : 0);
  const totalApproval = Math.round((baseDelta * 0.4 + oppDelta * 0.25 + indepDelta * 0.35) * 10) / 10;
  const moodDelta = Math.round((totalApproval * 0.9 + (isRelief && kind !== 'veto' ? 2.2 : 0)) * 10) / 10;
  return { baseDelta, oppDelta, indepDelta, totalApproval, moodDelta };
}
function decide(G, a, kind, need) {
  const C = G.career, s = C.s, yourParty = G.seed.you.party;
  s.desk.shift();
  C.keep('desk', kind !== 'veto');
  const react = publicReactionByGroup(G, a, kind);
  if (kind === 'sign' || kind === 'trade') {
    C.nudge('approval', react.totalApproval, 0, 100); C.nudge('mood', react.moodDelta);
    if (/Relief/.test(a.title)) { s.money.treasury -= 420; s.bread = Math.max(1, s.bread - 0.25); }
    enact(s, { title: a.title, day: s.day, aye: a.house[0], no: a.house[1], fate: 'signed', text: { id: a.id, domain: a.domain, sponsor: a.sponsor, state: a.state, why: a.why, cost: a.cost, clauses: (a.clauses || []).slice(0, 8), house: a.house, senate: a.senate } });
    if (kind === 'trade') { s.standing = clamp(s.standing + 3, 0, 100); C.nudge('approval', -0.8, 0, 100); C.note(`Signed the ${a.title} — and named two of your own to the bench and the board.`); C.wire(`Two appointments and a signature: the ${a.title} is law`, 'The Commonwealth Courier'); }
    else { C.note(`Signed the ${a.title}.`); C.wire(`The President signs the ${a.title}`, 'The Republic Record'); }
    C.log(`You signed the ${a.title}${kind === 'trade' ? ', for two appointments' : ''}.`, 'desk');
  } else {
    C.nudge('approval', react.totalApproval, 0, 100); C.nudge('mood', react.moodDelta);
    recordExecutiveVeto(G, a);
    const ovrRes = attemptVetoOverride(G, a);
    const over = !!ovrRes?.overridden;
    enact(s, { title: a.title, day: s.day, aye: a.house[0], no: a.house[1], fate: over ? 'law over your veto' : 'vetoed', text: { id: a.id, domain: a.domain, sponsor: a.sponsor, state: a.state, why: a.why, cost: a.cost, clauses: (a.clauses || []).slice(0, 8), house: a.house, senate: a.senate } });
    C.note(`Vetoed the ${a.title}. ${over ? 'They overrode you.' : 'The veto stands.'}`);
    C.wire(over ? `Congress overrides the President on the ${a.title}` : `The President vetoes the ${a.title}; the veto stands`, 'The Oranje Tribune');
    C.log(`You vetoed the ${a.title}. ${over ? 'Overridden.' : 'It stood.'}`, 'desk');
  }
}

// JAP-60: the cabinet meeting seats the Sovereign's real appointed Cabinet Secretaries (executive.js), each as their own citizen
const CAB_POST_FOR = { chief: 'Chief of Staff', polit: 'Secretary of Commerce', econ: 'Secretary of the Treasury', legal: 'Attorney General', foreign: 'Secretary of State', press: 'Postmaster General', health: 'Surgeon General' };
const CAB_ORDER = ['Chief of Staff', 'Surgeon General', 'Secretary of State', 'Secretary of the Treasury', 'Secretary of War', 'Secretary of the Navy', 'Attorney General', 'Secretary of the Interior', 'Secretary of Commerce', 'Secretary of Labour', 'Secretary of Agriculture', 'Postmaster General'];
async function cabinetBench(G, staff) {
  const EX = await import('./executive.js'), { cast } = G;
  try { EX.execOf(G); } catch (e) { /* */ }
  const seated = [], speakers = {};
  for (const post of CAB_ORDER) {
    let h = null; try { h = EX.holder(G, post); } catch (e) { h = null; }
    if (!h) continue;
    let n = cast.byId?.get(h.id) || cast.list.find((x) => x.id === h.id || (x.p && x.p.id === h.id)) || cast.list.find((x) => x.name === h.name && x.role !== 'staff');
    if (!n) { try { n = cast.spawn({ id: 'cab:' + h.id, p: h, name: h.name, title: post, role: 'cabinet', look: h.look, gait: h.gait ?? 0.5, seed: (h.id * 7919) % 100003, party: h.party || 'IND', x: -31.6, y: 3, z: -7.6 }); } catch (e) { console.warn('cabinet secretary', e); n = null; } }
    if (!n) continue;
    if (n.state === 'gone') { try { n.show?.(true); n.state = 'idle'; } catch (e) { /* */ } }
    n.title = post; n._cabPost = post;
    if (!seated.includes(n)) seated.push(n);
    speakers[post] = n;
  }
  for (const [k, post] of Object.entries(CAB_POST_FOR)) {
    if (speakers[post]) { speakers[k] = speakers[post]; continue; }
    const stf = staff.find((x) => x.staff?.k === k);   // only a genuinely vacant post is covered by a staffer
    if (stf) { speakers[k] = stf; if (!seated.includes(stf)) seated.push(stf); }
  }
  return { seated, speakers };
}
function cabPolicy(n) {
  const p = n?.p; if (!p) return '';
  const AXN = [['', 'a market left to itself', 'the state steering the market'], ['', 'order first', 'the citizen left alone'], ['', 'a small army and talk', 'a strong army'], ['', 'people looking after their own', 'relief for those who need it']];
  const out = []; (p.pos || []).forEach((v, i) => { if (Math.abs(v) >= 22 && AXN[i]) out.push(v > 0 ? AXN[i][2] : AXN[i][1]); });
  const t = p.traits || {};
  const temper = t.temper > 65 ? ' I will say it plainly, even if the table disagrees.' : t.conviction > 65 ? ' I hold to that.' : '';
  return (p.bg ? 'Speaking as ' + p.bg + ': ' : '') + (out.length ? 'I stand for ' + out.join(' and ') + '.' : 'I weigh each case on its merits.') + temper;
}

// ------------------------------------------------------------------ the cabinet
export async function cabinetScene(G, opt = {}) {
  const { ui, player, career: C, cast, cap } = G, s = C.s;
  // already met today: you can still take your chair and sit with them while they work through the rest of the day
  // convened from the Commander-in-Chief's Office: the cabinet sits round its war-map table, and you never leave the building
  // opt.site: 'cmd', or { head, chairs, fy } for an academy Cabinet Room's own table
  const SITE = opt.site === 'cmd' ? G.city?.collegeCommandBuilding?.cab && { ...G.city.collegeCommandBuilding.cab, fy: G.city.collegeCommandBuilding.fy } : (opt.site?.head ? opt.site : null);
  if (SITE && SITE.wx == null) { const ch = SITE.chairs; SITE.wx = ch.reduce((a, c) => a + c.x, 0) / ch.length; SITE.wz = ch.reduce((a, c) => a + c.z, 0) / ch.length; }
  const CB = SITE ? { cab: SITE, fy: SITE.fy ?? 0 } : null, CY = CB ? CB.fy : Y;
  const HEADSEAT = CB?.cab?.head || cap.cabinetHead;
  if (C.goal('cabinet')?.done && CB) { ui.toast('The cabinet has met today. It sits again tomorrow.'); return; }
  if (C.goal('cabinet')?.done && !opt.again) { ui.toast('The cabinet has met today. From the gallery you can sit in your chair while they work.'); return; }
  if (opt.again && !CB) return sitAtHead(G);
  const staffAides = cast.list.filter(n => n.role === 'staff' && n.state !== 'gone');
  const BENCH = await cabinetBench(G, staffAides);
  const staff = BENCH.seated.length >= 3 ? BENCH.seated : staffAides;
  if (staff.length < 3) { ui.toast('Your staff have gone home.'); return; }
  const seatedHere0 = player.state === 'seat' && player.seat === HEADSEAT;
  if (!seatedHere0) await ui.fade(true);
  ui.bars(true);
  const chairs = CB ? CB.cab.chairs : (cap.seats.cabinet || []).filter(x => x.kind === 'cab');
  const order = ['chief', 'polit', 'econ', 'legal', 'foreign', 'press'];
  if (staff === staffAides) staff.sort((a, b) => order.indexOf(a.staff?.k) - order.indexOf(b.staff?.k));
  staff.forEach((n, i) => { let seat = chairs[i < 3 ? i * 2 : (i - 3) * 2 + 1] || chairs[i]; if (seat && seat.taken && seat.taken !== n && seat.taken !== 'you') seat = chairs.find((c) => c !== seat && (!c.taken || c.taken === n) && !cast.list.some((o) => o !== n && o.state === 'sit' && o.seat === c)) || null; if (seat) { if (seat.taken === n || !seat.taken) seat.taken = null; if (n.seat && n.seat !== seat && n.seat.taken === n) n.seat.taken = null; const g = { type: 'seat', key: 'cab:' + i, seat }; cast.summon(n, g); n.placeAt(g); } });
  const seatedHere = player.state === 'seat' && player.seat === HEADSEAT;
  const hx = HEADSEAT.x, hz = HEADSEAT.z, tx = CB ? CB.cab.wx : -38.5, tz = CB ? CB.cab.wz : 19;
  if (!seatedHere) { const fy = CB ? Math.atan2(tx - hx, tz - hz) : Math.PI / 2; player.place(hx - (CB ? Math.sin(fy) * 0.6 : -0.6), CY, hz - (CB ? Math.cos(fy) * 0.6 : 0), fy); player.sitOn(HEADSEAT); }
  if (!seatedHere) { shot(G, CB ? V(hx - (tx - hx) * 0.4, CY + 1.95, hz - (tz - hz) * 0.4 + 1.2) : V(-48.9, Y + 1.95, 20.6), V(tx, CY + 0.85, CB ? tz : 18.7), 50, 0.01); await sleep(300); }
  await ui.fade(false);
  // as in the gallery: the camera turns to whoever speaks, the mouse looks round the table, and a click on anyone at it
  // catches their eye: they turn to you when the item in hand is done
  const HEAD = CB ? { x: hx, y: CY + 1.6, z: hz } : { x: -46.9, y: Y + 1.6, z: 19 }, ROOM = { x: tx, y: CY + 0.85, z: tz };
  let asked = null;
  const PM = await import('./proceedings.js');
  const mouse = PM.roomMouse(G, { pos: HEAD, look: ROOM, fov: 50, whileTalking: true, hint: 'click: they will speak with you after this item', only: (n) => staff.includes(n),
    pick: (n) => { asked = n; ui.toast(`You catch ${n.name.split(' ')[0]}\u2019s eye. They will turn to you when this item is done.`, '', 3500); } });
  // your own eyes from the head of the table, or the view over the room from the far corner: V or the button switches
  const EYE = CB ? { x: hx + Math.sign(tx - hx) * 0.15, y: CY + 1.22, z: hz + Math.sign(tz - hz) * 0.15 } : { x: -46.75, y: Y + 1.22, z: 19 }, OVER = CB ? { x: tx + 3.2, y: CY + 3.8, z: tz + 4.0 } : { x: -29.6, y: Y + 3.8, z: 24.6 };
  let eyes = true; mouse.setPos(EYE, 50);
  const vb = el('button', { class: 'btn small', style: { position: 'fixed', top: '14px', left: '50%', transform: 'translateX(-50%)', zIndex: 40 }, onclick: () => flip() }, el('kbd', null, 'V'), ' The view over the room');
  G._meeting = 'cabinet';
  const rb = el('button', { class: 'btn small', style: { position: 'fixed', top: '14px', left: 'calc(50% + 150px)', zIndex: 40 }, onclick: () => import('../ui/reader.js').then((m) => m.toggleReader(G)) }, el('kbd', null, 'B'), ' Read the bill');
  document.body.append(rb);
  const SS = await import('./sessionspeech.js');
  const sbx = el('div', { style: { position: 'fixed', top: '52px', left: '50%', transform: 'translateX(-50%)', width: 'min(560px, 92vw)', zIndex: 40, color: '#f0e6d2' } }, SS.speakBox(G, 'cabinet', { people: staff }));
  document.body.append(sbx);
  document.body.append(vb);
  const flip = () => { eyes = !eyes; mouse.setPos(eyes ? EYE : OVER, eyes ? 50 : 44); vb.lastChild.textContent = eyes ? ' The view over the room' : ' Through your own eyes'; G.camRig.setShot({ pos: mouse.pos, look: G.camRig.shot?.look || ROOM, fov: eyes ? 50 : 44 }, 0.6); };
  const vkey = (e) => { if (e.code !== 'KeyV') return; const t = e.target; if (t && /INPUT|TEXTAREA/.test(t.tagName)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown' && !e.repeat) flip(); };
  window.addEventListener('keydown', vkey, true); window.addEventListener('keyup', vkey, true); mouse.setFlip(flip);   // the controller's view button does what V does
  const turnTo = (n) => { if (!n?.head || mouse.looking) return; const h = n.head; G.camRig.setShot({ pos: mouse.pos, look: { x: h.x, y: h.y - 0.3, z: h.z }, fov: eyes ? 34 : 26 }, 0.8); };
  const aside = async () => { while (asked) { const n = asked; asked = null; ui.endTalk(); const TK = await import('./talk.js'); n._ctx = 'The cabinet is sitting at the long table, and the head of the table has turned to you between items. Answer as a member of the cabinet, on the business of the government.'; await TK.talkTo(G, n, { afar: { pos: mouse.pos, done: () => {} } }); n._ctx = null; } };
  const who = (k) => { const n = (staff === BENCH.seated && BENCH.speakers[k]) || staff.find(x => x.staff?.k === k) || staff[0]; return n ? { name: n.p?.name || n.name, role: n._cabPost || n.title || n.staff?.title, npc: n } : null; };
  const say = async (k, line, choices) => { const w0 = who(k); if (w0?.npc?._cabPost && !choices && !/adjourned/.test(line)) line = line + ' ' + cabPolicy(w0.npc); const w = who(k); if (!w) return 0; turnTo(w.npc); w.npc.speak(Math.min(5, 0.8 + line.length * 0.04)); const r = await ui.say({ name: w.name, role: w.role, line, choices: choices || [{ t: 'Go on' }] }); await aside(); return r; };
  try {
  await say('chief', `The cabinet is in session, ${G.address || 'sir'}. ${nextThing(G)}`);
  if (!s.whip.result) {
    const i = await say('polit', brief(G, 'polit'), [{ t: 'Put the whole staff on the phones.' }, { t: 'Go on' }]);
    if (i === 0) { const m = C.house.swing(2, { d: 0.1 }); bus.emit('whip'); await say('polit', m ? `I will have the interns ringing districts by the hour. Call it ${m}.` : 'We will ring them all. I would not count on it.'); C.log(`The staff worked the phones: ${m} came over.`, 'whip'); }
  }
  {
    const i = await say('econ', brief(G, 'econ') + ' The grain reserve is ours to open.', [{ t: 'Release the grain reserve.', sub: 'bread falls, the treasury pays' }, { t: 'Hold it for the winter.' }]);
    C.keep('reserve', i === 0);
    if (i === 0 && s.eco) { s.eco.lever.reserveOpen = true; s.eco.why.unshift({ d: s.day, t: 'The cabinet opened the grain reserve.' }); }
    if (i === 0) { s.money.treasury -= 380; s.bread = Math.max(1, +(s.bread - 0.3).toFixed(2)); C.nudge('mood', 4); C.nudge('approval', 0.8, 0, 100); C.log('You opened the grain reserve. Bread fell.', 'cabinet'); C.wire('The reserve opens: bread falls in the capital', 'The Republic Record'); await say('econ', 'Then the price falls by Friday. The Pale will notice.'); }
    else { C.nudge('mood', -1); await say('econ', 'Held. The winter will thank you, if anyone does.'); }
  }
  await say('legal', brief(G, 'legal'));
  if (staff === BENCH.seated && BENCH.speakers.health) {   // the Surgeon General reports on the nation's health and the wounded
    const hurt = (G.player?.hp != null && G.player.hp < 100) ? ` And you, ${G.address || 'sir'}: let my people look at that wound before the day is out.` : '';
    const hl = `The Medical Corps reports. ${s.flood > 0.3 ? 'The river at Esopus has the wards full of fever and broken bones; the field station there is short of hands.' : (s.bread > 1.6 ? 'Bread is dear and the children\u2019s wards show it first.' : 'The wards are steady and the stores are full.')} ${(s.mood ?? 0) < -10 ? 'The country is tired, and tired people fall ill.' : ''}${hurt}`.replace(/\s+/g, ' ').trim();
    const i = await say('health', hl, [{ t: 'Fund the field hospitals.', sub: '\u0192 160 from the treasury' }, { t: 'Carry on, Doctor.' }]);
    if (i === 0) { s.money.treasury -= 160; C.nudge('mood', 1.5); C.log('You funded the Medical Corps\u2019 field hospitals on the Surgeon General\u2019s report.', 'cabinet'); await say('health', 'Thank you. They will be open by the end of the week.'); }
  }
  {
    const ev = s.events.find(e => e.key === 'reach' && e.state !== 'done' && e.state !== 'missed');
    if (ev) {
      const realm = REALMS[ev.realm || 'reach'];
      const i = await say('foreign', brief(G, 'foreign') + ` How do you want to meet ${realm}?`, [{ t: 'We hold firm today.' }, { t: 'Find me something to give them.' }]);
      s.flags.reachStance = i === 0 ? 'firm' : 'give';
      await say('foreign', i === 0 ? 'Firm, then. I will tell them to bring their patience.' : 'I will find something that costs us less than it looks.');
    } else await say('foreign', brief(G, 'foreign'));
  }
  {
    const ev = s.events.find(e => (e.key === 'esopus' || e.key === 'visit') && e.state === 'pending');
    const i = await say('press', brief(G, 'press'), ev ? [{ t: 'Put me in the picture at the river.' }, { t: 'Keep the cameras off me.' }] : [{ t: 'Adjourn.' }]);
    if (ev) { s.flags.cameras = i === 0; await say('press', i === 0 ? 'Then wear the old coat, sir. The good one photographs badly in rain.' : 'Then you were never there. Understood.'); }
  }
  await say('chief', 'The cabinet stands adjourned.', [{ t: 'Adjourn' }]);
  } finally { mouse.stop(); vb.remove(); rb.remove(); sbx.remove(); G._meeting = null; import('../ui/reader.js').then((m) => { if (m.readerOpen()) m.toggleReader(G); }); window.removeEventListener('keydown', vkey, true); window.removeEventListener('keyup', vkey, true); }
  ui.endTalk();
  C.done('cabinet'); C.note('The cabinet stands adjourned.'); C.log('You convened the cabinet.', 'cabinet');
  await ui.fade(true);
  for (const n of staff) cast.summon(n, null);
  for (const n of staffAides) if (!staff.includes(n)) cast.summon(n, null);
  player.stand(); unshot(G); ui.bars(false);
  await sleep(200); await ui.fade(false);
}

// ------------------------------------------------------------------ a delegation at six
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export async function delegationScene(G, amb) {
  const { ui, career: C, cast } = G, s = C.s;
  // the meeting is with this ambassador's own realm: two delegations can be in the building on one afternoon
  const ev = s.events.find(e => e.key === 'reach' && e.state === 'active' && (e.realm || 'reach') === (amb.realm || 'reach')) || (!amb.realm && s.events.find(e => e.key === 'reach' && e.state === 'active')); if (!ev) return false;
  const realmK = ev.realm || 'reach', realm = REALMS[realmK];
  const seated = G.player.state === 'seat';
  amb.hold(true); if (!seated) { G.player.state = 'talk'; G.player.talkTo = amb.pos; }
  G.camRig.talk = { me: G.player.head, them: G.talkHead.copy(amb.head), side: 1, npc: amb }; G.camRig._resume = 'third'; G.camRig.setMode('talk', 0.6); G.talking = amb;
  const name = amb.name, role = amb.title || `Envoy of ${realm}`;
  const speak = (t) => { amb.speak(Math.min(5, 0.8 + t.length * 0.04)); return t; };
  // they greet you as their people greet a host, and watch how you answer
  let met = null; try { const PE = await import('./peoples.js'); amb.realm = amb.realm || realmK; met = await PE.meet(G, amb, { name, role, speak }); } catch (e) { console.error(e); }
  const pre = met ? met + ' ' : '';
  const DP = await import('./diplomacy.js'), T = DP.meetingTerms(G, realmK);
  if (!T) { await ui.say({ name, role, line: speak(pre + 'We came to pay our respects. There is nothing between us tonight that cannot wait.'), choices: [{ t: 'Good evening.' }] }); ui.endTalk(); ev.state = 'done'; }
  else {
    await ui.say({ name, role, line: speak(pre + (T.round > 1 ? `We meet again on ${T.q.t.toLowerCase()}. Our Council has read what you said last time.` : (ev.d || 'We have brought a letter.'))), choices: [{ t: 'Read the letter.' }] });
    ui.endTalk();
    const pick = await ui.sheet((doc, done) => {
      doc.append(kick(`${cap1(realm)} · ${T.q.t}`), h2(T.round > 1 ? 'The talks resume' : `A letter from ${realm}`));
      doc.append(p(T.q.ask), p(T.history, { opacity: 0.8 }), p(`Relations: ${Math.round(T.v)}. They are ${T.temper}.`, { opacity: 0.7, fontSize: '13px' }));
      doc.append(acts(...T.choices.map((c, i) => btn(c.t + (c.sub ? ` \u2014 ${c.sub}` : ''), () => done(c.k), i === 1 ? 'primary' : undefined))));
    }, { closable: false });
    const res = DP.meetingAnswer(G, realmK, pick);
    await ui.say({ name, role, line: speak(res.line), choices: [{ t: 'Good evening.' }] });
    ui.endTalk();
    ev.state = 'done'; C.keep('peace', !res.broke);
  }
  amb.hold(false); if (!seated) { G.player.state = 'walk'; G.player.talkTo = null; } G.camRig.setMode('third', 0.6); G.talking = null;
  for (const n of cast.list) if (n.deleg && (n.realm || 'reach') === realmK) cast.summon(n, { type: 'gone', key: 'gone' });   // they go; the next delegation stays where it is
  return true;
}

// ------------------------------------------------------------------ Esopus
export async function houseScene(G, spot) {
  const { ui, career: C } = G, s = C.s, hh = G.seed.town?.hh?.[spot.i];
  if (!hh) return;
  const fx = s.flags.hh || (s.flags.hh = {}), st = fx[spot.i] || (fx[spot.i] = { mood: hh.mood, seen: 0 });
  if (s.running && s.camp && !s.asked['door:' + spot.i]) { s.asked['door:' + spot.i] = 1; s.camp.doors++; }
  const ev = s.events.find(e => (e.key === 'esopus' || e.key === 'visit') && e.state === 'active');
  G.player.state = 'locked';
  shot(G, V(spot.x + (spot.x < 1024 ? 2.4 : -2.4), 2.0, spot.z + 1.6), V(spot.x + (spot.x < 1024 ? -1.4 : 1.4), 1.3, spot.z - 0.2), 44);
  await sleep(500);
  const CW = await import('./casework.js');
  const storm = (G.sky?.w?.rain ?? 0) > 0.3, A = G.address || 'sir';
  // who is in: each of the family has their own day (work, the shops, home), and anyone who lodges here is at work in hours
  const hr = (((G.clock.minute % 1440) + 1440) % 1440) / 60, dr = rng(hh.fam + ':day:' + s.day);
  const lodgers = (G.cast?.list || []).filter((n) => n.job?.hmI === spot.i);
  const lodgerIn = lodgers.find((n) => n.state !== 'gone' && n.goal && /^(f?home|f?bed)/.test(String(n.goalKey)));
  const fam = hh.people.map((nm, k) => { const v = dr(); const works = k === 0 || v < 0.45; const out = works && hr >= 7.5 && hr < 17.5 ? 'at work' : hr >= 10 && hr < 16 && v > 0.7 ? 'at the shops' : null; return { nm, out }; });
  const inFam = fam.filter((f) => !f.out);
  if (!inFam.length && !lodgerIn) {
    // nobody home: you can come back, leave a card (they will write), or ask next door
    const where = fam.map((f) => `${f.nm.split(' ')[0]} is ${f.out}`).join(', ');
    const nb = (G.seed.town?.hh || [])[(spot.i + 1) % (G.seed.town?.hh?.length || 1)];
    const i0 = await ui.say({ name: `The ${hh.fam} house`, role: `${hh.street}, ${G.seed.town?.name || 'Esopus'}`, line: `No answer. The curtains are open and the stove is cold. ${nb && nb !== hh ? `Over the fence, the ${nb.fam}s' window: ` : ''}\u201cThey\u2019re out. ${where}. Back after six, most days.\u201d`, choices: [{ t: 'Leave a card through the letterbox', sub: 'They will write to you' }, { t: 'Knock again' }, { t: 'Come back later' }] });
    if (i0 === 0) { const L = await import('./letters.js'); (s.pendingMail ||= []).push({ id: 76000 + spot.i * 50 + (s.day % 50), from: `${hh.people[0]}, ${hh.street}, ${G.seed.town?.name || 'Esopus'}`, subject: 'You called when we were out', kind: 'home', day: s.day + 1, at: '7:15 am', read: false, answered: false, body: `We found your card on the mat. ${hh.need ? `Since you ask: it is ${hh.need}.` : ''} ${hh.kid ? `${hh.kid} ${hh.kidNews}.` : ''} Come by after six and we will put the kettle on.` }); C.nudge('approval', 0.1, 0, 100); ui.toast('The card goes through the letterbox.'); void L; }
    else if (i0 === 1) ui.toast('Nothing. A cat looks at you from the windowsill.');
    ui.endTalk(); G.player.state = 'walk'; unshot(G);
    if (i0 === 0 || i0 === 1) doorCounted(G, ev, spot);   // you called; the cameras saw you at the door
    return;
  }
  const who = lodgerIn && (!inFam.length || dr() < 0.3) ? lodgerIn.name : inFam[st.seen % inFam.length].nm;
  const night = hr >= 22 || hr < 6.5;
  const dl = CW.doorLine(G, spot.i); let c = dl.c;
  // something new each time: what is on their minds today, never the same thing twice running
  const heard = (st.heard ||= []), E = s.eco || {}, topics = [];
  const add = (k, t) => { if (!heard.includes(k) && t) topics.push([k, t]); };
  add('bread:' + Number(s.bread).toFixed(1), Number(s.bread) > 2.7 ? `Bread is ${Number(s.bread).toFixed(2)} now. We buy the day-old.` : Number(s.bread) < 2.3 ? `Bread came down to ${Number(s.bread).toFixed(2)}. First good news in a month.` : `Bread is ${Number(s.bread).toFixed(2)}. Not cheap, not dear.`);
  add('work:' + Math.round((E.unemp || 0) * 100), E.unemp > 0.09 ? `Half the street is at the Union Hall board in the mornings.` : E.unemp < 0.05 ? `There is work if you want it. The bakery took someone on last week.` : `Work is steady. Nobody is getting rich.`);
  const hire = Object.keys(s.town?.hires || {})[0]; if (hire) add('hire:' + hire, `${hire} got taken on, did you hear? After all those weeks at the board.`);
  if (s.bill) add('bill:' + s.bill.id + ':' + (s.bill.stage || 'v'), `This ${s.bill.title}. ${s.bill.stage === 'committee' ? 'Still in committee, the paper says.' : s.bill.stage === 'floor' ? 'They are arguing it on the floor now.' : 'They vote on it today.'} ${st.mood > 60 ? 'I trust you on it.' : 'What does it do for us?'}`);
  if (storm) add('storm:' + s.day, 'The water is up to the second step again. We moved the coal upstairs.');
  if (hh.kid) add('kid', `${hh.kid} ${hh.kidNews}.`);
  if (hh.last) add('last', `We still talk about ${hh.last}.`);
  const tp = topics[Math.floor(dr() * Math.max(1, topics.length))]; if (tp) { heard.push(tp[0]); if (heard.length > 12) heard.shift(); }
  let line = `${who} opens the door${night ? ' in a dressing gown, blinking at the hour' : storm ? ', a towel over one shoulder' : ''}. ${st.seen && !c ? `\u201cYou came back.\u201d ` : ''}${dl.line}${tp ? ` ${tp[1]}` : ''}`;
  st.seen++;
  const done = new Set();
  for (let t = 0; t < 6; t++) {
    const ch = [];
    if (c && c.state === 'open') { const o = CW.caseOptions(G, c); o.forEach((x, k) => ch.push({ t: x, k: 'case', w: CW.wayFromOption(G, c, k) })); }
    if (!done.has('give') && s.cash >= 50) ch.push({ t: 'Here, for the week.', k: 'give', sub: '\u0192 50 from your own pocket' });
    if (!done.has('listen')) ch.push({ t: 'How are you all, really?', k: 'listen' });
    if (!done.has('else')) ch.push({ t: 'Is there anything else?', k: 'else' });
    ch.push({ t: storm ? 'Good night. Keep dry.' : 'I will let you get on.', k: 'bye' });
    const i = await ui.say({ name: `The ${hh.fam} house`, role: `${hh.street}, ${G.seed.town?.name || 'Esopus'}`, line, choices: ch });
    if (i && typeof i === 'object' && i.text) {   // your own words: they answer as themselves
      const n = { id: 'hh:' + spot.i + ':' + who, name: who, p: { name: who, role: `lives at the ${hh.fam} house on ${hh.street}, ${G.seed.town?.name || 'Esopus'}`, state: 'Nieuw Oranje', lines: { now: `The family needs ${hh.need}.`, bio: `${hh.kid ? hh.kid + ' ' + hh.kidNews + '. ' : ''}${hh.last ? 'Remembers ' + hh.last + '.' : ''}` } }, _ctx: `Standing at your own front door on ${hh.street}, talking with ${G.title || 'the visitor'} who knocked.` };
      const r = G.livetalk ? await G.livetalk.reply(n, i.text) : null; line = r?.text || '\u201cI am not sure what to say to that.\u201d'; t--; continue;
    }
    const k = ch[i]?.k; if (!k) break; done.add(k);
    if (k === 'bye') break;
    if (k === 'case') { line = CW.work(G, c, ch[i].w); }
    if (k === 'give') { s.cash -= 50; st.mood = Math.min(100, st.mood + 5); C.nudge('approval', 0.3, 0, 100); line = `\u201cWe do not need\u2014\u201d and then, quieter: \u201cThank you.\u201d The door stays open a moment longer.`; }
    if (k === 'listen') { st.mood = Math.min(100, st.mood + 4); line = `${rng(hh.fam + s.day)() < 0.5 ? 'The cellar, the coal, and the photographs in the bottom drawer.' : 'Tired. Better than last month.'} ${hh.last ? `They still talk about ${hh.last}.` : ''}`; }
    if (k === 'else') { const others = (G.seed.town?.hh || []).map((h, j) => [h, CW.openCaseFor(G, j)]).filter(([h, oc], j) => oc && h !== hh); line = others.length ? `\u201cThe ${others[0][0].fam}s on ${others[0][0].street} are waiting on ${others[0][1].t}. Nobody likes to say.\u201d` : `\u201cNo. That is the whole of it, ${A}.\u201d`; }
  }
  ui.endTalk(); G.player.state = 'walk'; unshot(G);
  doorCounted(G, ev, spot);
}
// the walk on Elm Street: each house you call at counts, whoever is in (in working hours most are out)
function doorCounted(G, ev, spot) {
  const { ui, career: C } = G, s = C.s;
  if (ev) {
    s.flags.families = s.flags.families || [];
    if (!s.flags.families.includes(spot.i)) s.flags.families.push(spot.i);
    bus.emit('families', s.flags.families.length);
    if (s.flags.families.length >= 2 && ev.state === 'active') {
      ev.state = 'done'; C.keep('trip', true); const cam = s.flags.cameras !== false;
      C.nudge('approval', cam ? 2.5 : 1, 0, 100); C.nudge('mood', 1.5);
      C.log(`You walked Elm Street in Esopus${cam ? ' with the cameras behind you' : ''}.`, 'trip');
      C.wire(cam ? 'The President in Esopus, at the doors on Elm Street' : 'The President went home to Esopus, and said nothing about it', 'The Commonwealth Courier');
      ui.toast('Esopus will remember you came.', 'gold');
    }
  }
}

const BLOCKS = {
  counter: (G) => ({ line: 'Your counter. Three people waiting with letters, and Okafor’s handwriting on the sign-up sheet.', ch: [['Take the letters yourself.', (C) => { C.nudge('approval', 0.5, 0, 100); C.nudge('mood', 0.5); G.clock.minute += 20; return 'Twenty minutes, three letters, one pension found in a drawer at the county office.'; }], ['Leave it to the counter.', () => 'They know what they are doing.']] }),
  parish: (G) => ({ line: 'Klein Oranje Parish. The back pews are stacked with sandbags.', ch: [['Kneel a minute.', (C) => { C.s.standing = clamp(C.s.standing + 0.5, 0, 100); return G.seed.you.lines?.prayer || 'You pray where nobody is scoring it.'; }], ['Leave quietly.', () => 'The door sighs shut behind you.']] }),
  union: () => ({ line: 'Kings Bend Union Hall, Local 7. Tonight it is a shelter: cots, a kettle, a radio.', ch: [['Carry a cot in.', (C) => { C.nudge('mood', 0.6); return 'Somebody takes a photograph. Nobody makes a speech.'; }], ['Not tonight.', () => 'Local 7 keeps the light on anyway.']] }),
  campaign: () => ({ line: 'The campaign block. Two phones, a kettle, and volunteers who still believe it.', ch: [['Thank them.', (C) => { C.nudge('approval', 0.2, 0, 100); return '“We would knock for you in the rain,” one says. “We have.”'; }], ['Keep walking.', () => 'The kettle goes on without you.']] }),
  market: (G) => ({ line: `Market Row. Bread is ${G.career.s.bread.toFixed(2)} a loaf and the fish came in wet.`, ch: [['Buy a loaf.', (C) => { if (C.s.cash < 3) return 'Your pockets are empty.'; C.s.cash -= 3; C.s.hunger = 0; return 'Still warm. You eat half of it before the corner.'; }], ['Just looking.', () => 'The baker knows you were just looking.']] }),
  townhall: () => ({ line: 'Esopus Town Hall. The county clerk has a list of roads out and a pencil behind one ear.', ch: [['Promise the county a crew.', (C) => { C.s.money.treasury -= 20; C.nudge('approval', 0.3, 0, 100); return 'The clerk writes your name at the top of the list, and underlines it.'; }], ['Ask for the list.', () => 'Mill Road, the river road past the wharf, and the bridge nobody fixed.']] }),
  wharf: (G) => ({ line: `The Grain Exchange. ${G.seed.world?.last ? G.seed.world.last.replace(/^./, c => c.toUpperCase()) + '.' : 'Weights and chalk.'}`, ch: [['Read the board.', (C) => `Bread ${C.s.bread.toFixed(2)}, the guilder ${C.s.money.index.toFixed(1)}, and a note in chalk: NO CREDIT TO THE PALE.`], ['Leave.', () => 'The weights clack behind you.']] }),
  obelisk: (G) => { const A = (G.career.s.annals || G.seed.annals || []).filter((x) => x && x.t).slice().sort((x, y) => y.d - x.d).slice(0, 1).map((x) => String(x.t).split(/(?<=\.)\s/)[0].replace(/\.$/, ''));
    return { where: 'The Capitol Grounds', line: 'The First Congress Obelisk. Granite, nine metres of it, and a bronze plaque at eye height that the rain has turned green at the edges.', ch: [
      ['Read the plaque.', () => `“To the First Congress of ${G.seed.from?.fresh ? String(G.seed.nation?.founded?.name || G.seed.nation?.name || 'the Republic').replace(/^The /, 'the ') : 'the Crown of Aurelis'}, who met when there was no building to meet in, and made one.”${A.length ? ' Under it, a strip of paper someone has tucked behind the plaque: \u201c' + A[0] + '.\u201d' : ''}`],
      ['Walk once round the gravel.', (C) => { C.nudge?.('standing', 0.05, 0, 100); return 'The gravel is loud underfoot. A gardener straightens up from the yews, nods, and goes back to them.'; }],
      ['Leave it be.', () => 'You leave it to the pigeons.']] }; },
  kiosk: (G) => ({ line: 'The press kiosk. Today’s papers, damp at the edges.', ch: [['Buy the evening paper.', (C) => { C.s.cash -= 1; const w = C.s.wire[0]?.h || (G.seed.wire?.[0]?.heads?.[0]?.h) || 'Storm on the river.'; return `Front page: “${w}”`; }], ['Not today.', () => 'The vendor shrugs.']] }),
};
export async function blockScene(G, spot) {
  const B = BLOCKS[spot.key]; if (!B) return;
  const { ui, career: C } = G, s = C.s, b = B(G);
  const key = 'block:' + spot.key; const once = s.flags[key];
  const i = await ui.say({ name: spot.label, role: b.where || 'Esopus', line: b.line, choices: b.ch.map(([t]) => ({ t, dis: once && t !== b.ch[b.ch.length - 1][0] })) });
  const res = b.ch[i][1](C); if (i < b.ch.length - 1) s.flags[key] = 1;
  await ui.say({ name: spot.label, role: b.where || 'Esopus', line: res, choices: [{ t: 'Go on' }] });
  ui.endTalk();
}

// ------------------------------------------------------------------ the bronze, the relics, the Engine
export async function riteScene(G) {
  const { ui, player, career: C, cap } = G, s = C.s, L = G.seed.lore || {};
  const k = cap.bronzeKneel;
  player.kneelLocked = true; player.kneelAt({ x: k.x, y: k.y, z: k.z, yaw: k.yaw });
  ui.bars(true); shot(G, V(k.x + 2.4, Y + 1.5, 1.7), V(k.x - 1.9, Y + 3.0, 0), 44, 1.4);
  const words = (L.rite || []).filter(r => r.t).map(r => r.t);
  const tales = (L.tales || []).slice(0, 6);
  const seq = [s.riteSince > 30 ? `${s.riteSince} days since you last knelt here.` : 'The bronze is warm where the hands go.', ...(words.length ? [words[s.day % words.length]] : []), tales.length ? `They say ${tales[s.day % tales.length]}.` : '', L.note || ''].filter(Boolean);
  for (const t of seq) { bus.emit('bark', { name: '', text: t, why: 'rite' }); await sleep(Math.max(2400, t.length * 55)); }
  s.riteSince = 0; s.standing = clamp(s.standing + 1, 0, 100); C.log('You knelt at the bronze of the First Consul.', 'rite'); G.faith?.knelt?.(G);
  ui.bars(false); unshot(G); player.kneelLocked = false; player.stand();
}

export function relicsFor(G, room) {
  const map = { govoffice: 'office', visit: 'district' };
  let made = []; try { made = G.emergent?.madeRelics?.(G) || []; } catch (e) { }
  return [...(G.seed.relics || []).map((r, i) => ({ ...r, i })), ...made].filter(r => (map[r.room] || r.room) === room);
}
export async function relicScene(G, spot) {
  const { career: C } = G, s = C.s, list = relicsFor(G, spot.room);
  if (!list.length) return;
  let i = 0;
  await G.ui.sheet((doc, done) => {
    const draw = () => {
      doc.textContent = '';
      const r = list[i];
      if (typeof r.i === 'number' && !s.relics.includes(r.i)) { s.relics.push(r.i); bus.emit('relic', s.relics.length); }
      doc.append(kick(`Relic ${i + 1} of ${list.length} · ${G.B.rooms.find(x => x.key === spot.room)?.name || ''}`), h2(r.t), p(r.d));
      if (r.day) doc.append(p(`Entered on day ${r.day}.`, { fontSize: '13px', opacity: '0.7' }));
      doc.append(acts(btn('Previous', () => { i = (i - 1 + list.length) % list.length; draw(); }), btn('Next', () => { i = (i + 1) % list.length; draw(); }), btn('Close', () => done(), 'primary')));
    };
    draw();
  });
}

export async function engineScene(G) {
  const { career: C } = G, s = C.s, E = G.seed.engine || {};
  const made = E.made || [];
  await G.ui.sheet((doc, done) => {
    doc.append(kick('Sub-basement · the Engine'), h2(`Day ${(E.agiDay ?? 0) + (s.day - G.seed.clock.day)} since it woke`));
    doc.append(p(`Posture: ${s.flags.posture || E.posture || 'open'}. The House relies on it for ${E.reliance ?? 0} of every hundred answers.`));
    const em = E.emerge || {}; const ul = el('ul');
    for (const [k, d] of Object.entries(em)) ul.append(el('li', null, `${{ tongues: 'Tongues', selfmodel: 'A model of itself', tools: 'Tools', persuasion: 'Persuasion', hypotheses: 'Hypotheses', foresight: 'Foresight' }[k] || k} — ${d <= (E.agiDay ?? 0) ? 'since day ' + d : 'expected by day ' + d}`));
    doc.append(ul);
    const out = el('p', { style: { fontFamily: 'ui-monospace,Menlo,monospace', fontSize: '14px', minHeight: '3em' } }, made[s.day % Math.max(1, made.length)] || '');
    doc.append(out);
    doc.append(acts(
      btn('Ask it about five o’clock', () => { const c = C.house.count(); out.textContent = s.whip.result ? `It has the roll already: ${s.whip.result.aye} to ${s.whip.result.no}. It does not comment.` : `It reads the count as ${c.aye} to ${c.no}, ${c.und} open, ${c.need} needed. It will not call it. It notes that you asked.`; }),
      btn('Another line', () => { out.textContent = made[Math.floor(Math.random() * made.length)] || ''; }),
      btn(s.flags.posture === 'guarded' ? 'Open it again' : 'Guard it tonight', () => { s.flags.posture = s.flags.posture === 'guarded' ? 'open' : 'guarded'; C.log(`You set the Engine's posture: ${s.flags.posture}.`, 'engine'); done(); }),
      btn('Leave it humming', () => done(), 'primary'),
    ));
  }, { dark: true });
}

// ------------------------------------------------------------------ food, the lift, the gallery, the count
export async function eatScene(G, spot) {
  const C = G.career, s = C.s, you = G.seed.you;
  const food = spot.kind === 'buffet' ? 'a plate from the steam tray' : (you.cult?.food || you.life?.dish || 'bread and cheese');
  const L = s.larder || {}, have = Object.keys(L).filter((k) => L[k] > 0 && k !== 'flowers');
  if (spot.kind === 'pantry' && have.length) {
    const pick2 = have.slice(0, 3); for (const k of pick2) { L[k]--; if (!L[k]) delete L[k]; }
    s.hunger = 0; G.clock.minute += 20; C.nudge('mood', 0.3);
    const N = { bread: 'bread', cheese: 'Gouda', eggs: 'eggs', milk: 'milk', apples: 'an apple', coffee: 'coffee', herring: 'smoked herring', beef: 'cold beef', wine: 'a glass of Rhenish' };
    const words = pick2.map((k) => N[k] || k); G.ui.toast(`From your own larder: ${words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1] : words[0]}. Better than anything in the Capitol.`);
    return;
  }
  s.hunger = 0; G.clock.minute += 10;
  G.ui.toast(spot.kind === 'buffet' ? `You eat ${food} standing up, like everyone else in the Cloakroom.` : `${food[0].toUpperCase() + food.slice(1)}, from the shelf. It will do.`);
}
export async function liftScene(G, spot) {
  const c = G.city?.cannon; if (!c) return;
  await G.ui.fade(true);
  const to = spot.to === 4 ? c.floor4 : c.lobby;
  G.teleport(to.x, to.y, to.z, spot.to === 4 ? Math.PI : 0);
  await sleep(250); await G.ui.fade(false);
}
export async function galleryScene(G) {
  const { ui, career: C } = G;
  ui.bars(true); shot(G, V(2, Y + 4.6, 30.5), V(2, 2.4, 56), 52, 1.2);
  const c = C.house.count(), s = C.s;
  await ui.say({ name: 'The House Floor', role: 'From the gallery rail', line: s.whip.result ? `The roll is done: ${s.whip.result.aye} to ${s.whip.result.no}.` : `The board has it at ${c.aye} aye, ${c.no} no, ${c.und} open. ${c.need} carries it. The roll is called at ${s.bill.voteHour - 12} o'clock.`, choices: [{ t: 'Step back from the rail' }] });
  ui.endTalk(); ui.bars(false); unshot(G);
}
export async function tallyScene(G) {
  const { career: C } = G, h = C.house, c = h.count(), s = C.s;
  await G.ui.sheet((doc, done) => {
    doc.append(kick('The whip count'), h2(s.bill.title));
    const t = el('div', { class: 'tally' }, el('div', null, el('b', null, String(c.aye)), 'aye'), el('div', null, el('b', null, String(c.no)), 'no'), el('div', null, el('b', null, String(c.und)), 'open'), el('div', null, el('b', null, String(c.need)), 'to carry'));
    doc.append(t);
    const by = {}; h.seats.forEach((st, i) => { const v = h.vote(i); const o = by[st.party] || (by[st.party] = { y: 0, n: 0, u: 0 }); o[v]++; });
    const parties = G.seed.parties;
    doc.append(p(Object.entries(by).map(([k, o]) => `${parties[k]?.name || k}: ${o.y} aye, ${o.n} no, ${o.u} open`).join(' · '), { fontFamily: 'var(--sans)', fontSize: '14px' }));
    const grid = el('div', { class: 'grid' });
    h.seats.forEach((st, i) => { if (st.id == null) return; const v = h.vote(i); grid.append(el('span', { class: v }, `${st.name} — ${v === 'y' ? 'aye' : v === 'n' ? 'no' : 'open'}`)); });
    doc.append(p('Your party’s members:', { fontFamily: 'var(--sans)', fontSize: '13px', marginBottom: '4px' }), grid);
    doc.append(acts(btn('Close', () => done(), 'primary')));
  }, { dark: true });
}
export async function bedScene(G) {
  const h = (G.clock.minute % 1440) / 60;
  if (h < 19) {
    const i = await G.ui.say({ name: 'Your bed', role: 'The Residence', line: 'It is early. The day is still running without you.', choices: [{ t: 'Sleep anyway.' }, { t: 'Not yet.' }] });
    G.ui.endTalk(); if (i === 1) return;
  }
  await G.director.dayEnd('bed');
}

// ------------------------------------------------------------------ questions at the lectern
// What the press corps wants to know today, most pressing first. Every answer moves something and makes a
// headline in the asker's paper; the boldest are promises the rest of the day keeps or breaks.
export function pressQuestions(G) {
  const C = G.career, s = C.s, W = G.seed.world || {}, bill = s.bill, sb = shortBill(bill);
  const std = (d) => (C2) => { C2.s.standing = clamp(C2.s.standing + d, 0, 100); };
  const Q = [];
  if (!s.whip.result) {
    const c = C.house.count();
    Q.push({ topic: sb, q: `The ${bill.title} is called at ${fmtTime(bill.voteHour * 60)}. Your count has ${c.aye} aye, and ${c.need} carries it. Will it pass?`, a: [
      { t: ['It will pass. You can print that.', 'It carries tonight. Write it down.', 'It passes. I have counted it myself.'], sub: 'A promise: it pays if the House carries it, and costs if it falls', pk: 'bill', promise: `${sb.charAt(0).toUpperCase() + sb.slice(1)} will pass`, fx: (C2) => C2.nudge('approval', 0.3, 0, 100) },
      { t: ['That is the House’s business, and it does it well.', 'The members will decide. That is how it should be.', 'The House votes, not the lectern.'], sub: 'Measured: a little standing', fx: std(0.6) },
      { t: ['Ask me at five o’clock.', 'You will know when I know.', 'Count the hands yourself tonight.'], sub: 'A dodge: nothing at stake, a little approval lost', fx: (C2) => C2.nudge('approval', -0.3, 0, 100) },
    ] });
  } else {
    const r = s.whip.result;
    Q.push({ topic: sb, q: `The House ${r.passed ? 'carried' : 'rejected'} the ${bill.title}, ${r.aye} to ${r.no}. Your reaction?`, a: r.passed ? [
      { t: ['The House did its job. So will I.', 'A good day for the House, and for the country.', 'The members carried it. The credit is theirs.'], sub: 'Gracious: approval', fx: (C2) => C2.nudge('approval', 0.6, 0, 100) },
      { t: ['I said it would carry. It carried.', 'I told you it would pass.', 'Now you can print it.'], sub: 'Triumphant: standing, and the country notices', fx: (C2) => { std(1)(C2); C2.nudge('mood', -0.4); } },
      { t: ['Ask the Senate.', 'The Senate has it now.', 'One chamber down.'], sub: 'A dodge', fx: () => {} },
    ] : [
      { t: ['We bring it back, and we win it.', 'It comes back, and next time it carries.', 'This is not the end of it.'], sub: 'Defiant: standing', fx: std(0.8) },
      { t: ['The House has spoken. I accept it.', 'The members said no. That is their right.', 'We lost the count fairly.'], sub: 'Gracious: approval', fx: (C2) => C2.nudge('approval', 0.5, 0, 100) },
      { t: ['Some members will answer for it.', 'I know who walked away from it, and so will their towns.', 'Their districts will hear about this.'], sub: 'Blame: standing up, the country uneasy', fx: (C2) => { std(0.6)(C2); C2.nudge('mood', -0.8); } },
    ] });
  }
  if (s.desk.length) {
    const a = s.desk[0], six = (a.clauses || []).some(x => /section 6/i.test(x));
    Q.push({ topic: `the ${a.title}`, q: `The ${a.title} is on your desk.${six ? ' Section 6 lets the relief convoys cross private land.' : ''} Will you sign it?`, a: [
      { t: ['I will sign it today.', 'It will have my name on it before tonight.', 'Today. The pen is on the desk.'], sub: 'A promise: kept if you sign it before you sleep', pk: 'desk', promise: `I will sign the ${a.title} today`, fx: (C2) => C2.nudge('mood', 0.4) },
      { t: ['I am reading it. Every clause.', 'I read what I sign. All of it.', 'Give me the evening with it.'], sub: 'Measured: a little standing', fx: std(0.3) },
      { t: six ? 'Section 6 troubles me.' : 'I have concerns.', sub: 'Doubt: your party approves, the country frets', fx: (C2) => { std(0.7)(C2); C2.nudge('mood', -0.6); } },
    ] });
  }
  const dl = s.events.find(e => e.key === 'reach' && (e.state === 'pending' || e.state === 'active'));
  if (W.war && (W.heat ?? 0) > 40) {
    const realm = REALMS[dl?.realm || W.foe || 'reach'] || 'the Reach';
    Q.push({ topic: warName(W), q: `${(W.dead || 0).toLocaleString('en-US')} dead in ${warName(W)}${dl ? `, and ${realm} has a delegation here at ${fmtTime(dl.hour * 60)}` : ''}. Is peace coming?`, a: [
      { t: ['We hold the line until they stop.', 'We do not give ground we have paid for.', 'They started it. They can end it.'], sub: 'Hawkish: approval up, the country weary', fx: (C2) => { C2.nudge('approval', 0.5, 0, 100); C2.nudge('mood', -0.6); } },
      dl ? { t: ['If they want peace, they can have it tonight.', 'There is a bargain on the table tonight, if they want it.', 'Tonight, if they mean it, we settle this.'], sub: 'A promise: kept if the delegation leaves with a bargain', pk: 'peace', promise: `There will be a bargain with ${realm} tonight`, fx: (C2) => C2.nudge('mood', 0.8) }
        : { t: ['Peace is the only thing I want from them.', 'Every day of this costs families. I want it over.', 'I will talk to anyone who wants it ended.'], sub: 'Dovish: the country breathes', fx: (C2) => C2.nudge('mood', 0.6) },
      { t: ['Not from this lectern.', 'That is for the room, not the cameras.', 'Not today, and not here.'], sub: 'Guarded: a little standing', fx: std(0.3) },
    ] });
  }
  const opened = C.goal('cabinet')?.done;
  // bread: the question follows the loaf. Dear bread asks when it comes down (and the blunt answer names what is
  // really behind it); cheap bread asks who pays for it; in between, whether it holds. A different turn of phrase each day.
  {
    const E = s.eco || {}, b = Number(s.bread), un = E.unemp, pr = rng('press:bread:' + s.day), pk3 = (a) => a[Math.floor(pr() * a.length)];
    const work = un == null ? '' : un < 0.03 ? ', and there is work for anyone who wants it' : un > 0.08 ? `, and ${Math.round(un * 100)} in a hundred are out of work` : '';
    const worst = Object.entries(s.realms || {}).sort((a, c) => a[1] - c[1])[0];
    const cause = W.war ? 'When the war ends. Not a day before.' : worst && worst[1] < -40 ? `When ${REALMS[worst[0]]} ${/s$/.test(REALMS[worst[0]]) ? 'stop' : 'stops'} squeezing the grain trade.` : (s.flood || 0) > 0.3 ? 'When the river gives the farms back.' : 'When the harvest is in, and not before.';
    if (b >= 2.4) Q.push({ topic: 'bread', q: pk3([`Bread is ƒ${b.toFixed(2)} a loaf${W.ration ? ', and the ration holds' : ''}${work}. When does it come down?`, `ƒ${b.toFixed(2)} for a loaf${work}. What do you say to a family that cannot afford it?`]), a: [
      !opened ? { t: pk3(['I am opening the grain reserve.', 'The reserve opens today. You have my word.']), sub: 'A promise: kept if the cabinet opens it today', pk: 'reserve', promise: 'I am opening the grain reserve', fx: (C2) => C2.nudge('mood', 0.6) }
        : { t: pk3(['It is coming down. Watch the price.', 'Lower by the end of the week.']), sub: 'Reassuring: approval', fx: (C2) => C2.nudge('approval', 0.3, 0, 100) },
      { t: cause, sub: 'Blunt: the country frets', fx: (C2) => C2.nudge('mood', -0.3) },
      W.ration ? { t: 'The ration is working.', sub: 'Firm: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); C2.nudge('approval', -0.3, 0, 100); } }
        : { t: 'Wages first. Then the loaf.', sub: 'Firm: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); C2.nudge('approval', -0.3, 0, 100); } },
    ] });
    else if (b <= 1.6) Q.push({ topic: 'bread', q: pk3([`Bread is down to ƒ${b.toFixed(2)}${work}. The farmers say it no longer pays for the seed. What do you tell them?`, `ƒ${b.toFixed(2)} a loaf${work}. Who gets the credit for that?`, `Cheap bread, ƒ${b.toFixed(2)}${work}. How long can it last?`]), a: [
      { t: pk3(['Cheap bread is the point. It stays.', 'A loaf a family can afford. That is the job.']), sub: 'Popular: approval, the farms grumble', fx: (C2) => { C2.nudge('approval', 0.3, 0, 100); C2.nudge('mood', 0.2); } },
      { t: pk3(['The farms will not carry it alone. There will be a floor under them.', 'Nobody should lose the farm so the city eats cheap.']), sub: 'Even-handed: standing', fx: std(0.4) },
      { t: pk3(['The harvest and the mills did that, not me.', 'Thank the weather. I would rather be lucky than clever.']), sub: 'Modest: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); C2.nudge('approval', -0.2, 0, 100); } },
    ] });
    else Q.push({ topic: 'bread', q: pk3([`Bread is holding at ƒ${b.toFixed(2)}${work}. Will it stay there?`, `ƒ${b.toFixed(2)} a loaf this week${work}. Are you satisfied?`]), a: [
      { t: pk3(['It will hold. Watch the price.', 'Steady is what I want. Steady is what we have.']), sub: 'Reassuring: approval', fx: (C2) => C2.nudge('approval', 0.3, 0, 100) },
      { t: cause.replace(/^When /, 'It comes down further when ').replace(' Not a day before.', ''), sub: 'Blunt: the country frets', fx: (C2) => C2.nudge('mood', -0.3) },
      W.ration ? { t: 'The ration is working.', sub: 'Firm: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); C2.nudge('approval', -0.3, 0, 100); } }
        : { t: 'I watch wages, not loaves.', sub: 'Firm: standing, a little approval lost', fx: (C2) => { std(0.3)(C2); C2.nudge('approval', -0.3, 0, 100); } },
    ] });
  }
  const trip = s.events.find(e => (e.key === 'esopus' || e.key === 'visit') && (e.state === 'pending' || e.state === 'active'));
  const seen = s.visited?.Esopus, away = seen != null ? s.day - seen : null, wet = (s.flood || 0) > 0.25;
  if (trip) Q.push({ topic: 'Esopus', q: `${wet ? 'The river is over the wharf at Esopus' : away != null && away > 5 ? `You have not been home to Esopus in ${away} days` : 'Esopus has the cameras booked for Elm Street'}${trip.state === 'pending' ? `, and you are expected at ${fmtTime(trip.hour * 60)}` : ''}. Will you go down there?`, a: [
    { t: ['This afternoon. I will knock on the doors myself.', 'Today. I will be on Elm Street this afternoon.', 'I will be in Esopus today. It is home.'], sub: 'A promise: kept if you set foot in Esopus today', pk: 'trip', promise: 'I will be in Esopus today', fx: (C2) => C2.nudge('approval', 0.3, 0, 100) },
    { t: ['The county has what it needs.', 'Esopus is in good hands without me.', 'The county is managing. I am needed here.'], sub: 'Distant: approval lost', fx: (C2) => C2.nudge('approval', -0.4, 0, 100) },
    { t: ['Leave the cameras at home on this one.', 'If I go, I go without the cameras.', 'Some visits are not for the papers.'], sub: 'Private: no pictures from the river', fx: (C2) => { C2.s.flags.cameras = false; std(0.2)(C2); } },
  ] });
  const eq = rng('press:engine:' + s.day);
  Q.push({ topic: 'the Engine', q: ['They say the House takes its answers from the Engine in the basement. Who governs here?', 'How much of what the House does today was the Engine\u2019s idea?', 'The Engine ran the numbers on the bill before the House saw it. Who decides, the Engine or you?'][Math.floor(eq() * 3)], a: [
    { t: ['I do. The Engine counts. It does not vote.', 'People decide. The Engine adds up what we give it.', 'I sign my own name. The Engine does not have one.'], sub: 'Assertive: standing and approval', fx: (C2) => { std(0.5)(C2); C2.nudge('approval', 0.2, 0, 100); } },
    { t: ['It is a tool, and it is ours.', 'A ledger does not govern. Neither does the Engine.', 'It is a very good calculator. That is all.'], sub: 'Plain: the country calms', fx: (C2) => C2.nudge('mood', 0.3) },
    { t: ['No comment.', 'I am not going to talk about the basement.', 'That is a question for the Clerk, not for me. No comment.'], sub: 'A dodge: approval lost', fx: (C2) => C2.nudge('approval', -0.2, 0, 100) },
  ] });
  if (s.approval >= 85) Q.push({ topic: 'the numbers', q: `You are at ${Math.round(s.approval)} percent. What will you spend it on?`, a: [
    { t: Number(s.bread) > 1.8 ? ['Bread first. Then the border.', 'The price of a loaf. Everything else can wait.'] : W.war && (W.heat ?? 0) > 40 ? ['Peace. Then the roads.', 'On bringing them home from the front.'] : ['Work and wages. The loaf is done; the pay packet is next.', 'On the things that last: schools, roads, the river wall.', 'On the towns that have not had a good year yet.'], sub: 'The country likes it', fx: (C2) => C2.nudge('mood', 0.5) },
    { t: ['One bill that is actually mine.', 'A law with my name on it that outlasts me.', 'Something the next one cannot undo.'], sub: 'Your own ambition: standing', fx: std(0.5) },
    { t: ['Nothing. I keep it.', 'It is not for spending. It is for a bad day.', 'I do not spend what I may need later.'], sub: 'Cold: standing up, approval down', fx: (C2) => { std(0.4)(C2); C2.nudge('approval', -0.3, 0, 100); } },
  ] });
  // today's bill leads; the rest come in a different order each day
  const r = rng('press' + s.day), rest = Q.slice(1);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [Q[0], ...rest];
}

const pickLine = (round, G) => [`${G.address}! Over here!`, 'Hands everywhere. Somebody at the back is standing.', `${G.address}, a follow-up!`, 'They are all on their feet now.', `${G.address}! One more!`][round % 5];
export async function presserScene(G, opt = {}) {
  const VEN = opt.venue || null;   // JAP-60: an academy Press Briefing Room holds the briefing where you stand
  const { ui, player, career: C, cast, cap } = G, s = C.s;
  if (s.flags.presser) { ui.toast('You have taken their questions today. They will want more tomorrow.'); return; }
  const h = G.director.min() / 60;
  if (h < 9 || h >= 20) { ui.toast('The press corps keeps its own hours: nine until eight.'); return; }
  if (!s.whip.result && voteToday(s) && h >= s.bill.voteHour - 0.6 && h < s.bill.voteHour + 0.3) { ui.toast('Not now. The House is about to vote.'); return; }
  const named = cast.list.filter(n => n.role === 'press' && n.p?.outlet && n.state !== 'gone' && !n.held);
  if (named.length < 2) { ui.toast('The seats are empty. The press corps is elsewhere.'); return; }
  const lec = VEN ? { x: VEN.lec.x, y: VEN.lec.y ?? 0.1, z: VEN.lec.z, yaw: VEN.yaw ?? 0 } : cap.lectern;
  const seats = VEN ? VEN.seats.filter(st => !st.taken) : (cap.seats.press || []).filter(st => !st.taken || named.includes(st.taken));
  seats.sort((a, b) => b.z - a.z || Math.abs(a.x - lec.x) - Math.abs(b.x - lec.x));
  const corps = named.slice(0, Math.min(6, seats.length));
  const Q = pressQuestions(G), heads = [], made = [];

  await ui.fade(true, 500); ui.bars(true);
  const was = player.state; player.place(lec.x, lec.y, lec.z, lec.yaw); player.state = 'locked';
  corps.forEach((n, i) => { const g = { type: 'seat', key: 'presser:' + i, seat: seats[i] }; cast.summon(n, g); n.placeAt(g); });
  const sec = cast.list.find(n => n.role === 'staff' && n.staff?.k === 'press' && n.state !== 'gone' && !n.held);
  if (sec) { const g = { type: 'spot', key: 'presser:sec', x: lec.x + 2.3, y: lec.y, z: lec.z + 0.5, yaw: Math.PI + 0.4 }; cast.summon(sec, g); sec.placeAt(g); }
  if (VEN) { const fy = Math.sin(lec.yaw), fz = Math.cos(lec.yaw); shot(G, V(lec.x + fy * 6.5, lec.y + 2.6, lec.z + fz * 6.5), V(lec.x, lec.y + 1.5, lec.z), 48, 0.01); }
  else shot(G, V(lec.x, Y + 2.7, 6.4), V(lec.x, Y + 1.5, 20), 48, 0.01);
  await sleep(300); await ui.fade(false, 600);
  bus.emit('sfx', 'gavel');
  if (sec) { sec.speak(2.4); await ui.say({ name: sec.name, role: sec.staff.title, line: `The ${G.title || 'President'} will take your questions.`, choices: [{ t: 'Go on' }] }); }

  // open questions: each reporter brings their own, about what is actually happening, never what was asked before
  const PR = await import('./presser.js');
  const std = (d) => (C2) => { C2.s.standing = clamp(C2.s.standing + d, 0, 100); };
  const beats = PR.beatsOf(G, Q), today = new Set(); today.qs = [];
  const asked = new Set(), times = new Map(), title = G.title || 'President';
  // a line from a reporter that is still being written: shown as it comes, and you may stop waiting
  const hear = async (n, make) => {
    const stopP = ui.sayRaw({ name: n.name, role: n.p.outlet, line: '\u2026', choices: [{ t: 'Stop waiting' }] }).then(() => { G.livetalk?.abort?.(); return null; });
    n.speak(30);
    return Promise.race([make((t) => ui.setLine(t)), stopP]);
  };
  const onReporter = (n) => { const hd = n.head.clone(), dx = lec.x - hd.x, dz = lec.z - hd.z, dd = Math.hypot(dx, dz) || 1, fx = dx / dd, fz = dz / dd; shot(G, V(hd.x + fx * 1.5 - fz * 0.32, hd.y + 0.36, hd.z + fz * 1.5 + fx * 0.32), V(hd.x, hd.y - 0.14, hd.z), 40, 0.01); };
  const onYou = () => { shot(G, V(lec.x - 0.75, lec.y + 1.5, lec.z - 2.5), V(lec.x, lec.y + 1.42, lec.z), 38, 0.01); player.waveT = 0; };
  for (let round = 0; round < 10; round++) {
    const up = corps.slice().sort((x, y) => (times.get(x) || 0) - (times.get(y) || 0)).slice(0, 4);
    if (!up.length) break;
    for (const n of up) n.handUp = 60;
    shot(G, V(lec.x + 0.6, lec.y + 1.95, lec.z + 0.95), V(lec.x - 0.3, Y + 1.0, lec.z - 7), 52, round ? 0.5 : 0.9);
    const pick = await ui.say({ name: 'The Press Room', role: round ? 'More hands go up' : 'Hands go up', line: round ? pickLine(round, G) : `${G.address}! ${G.address}!`, choices: [...up.map(n => ({ t: n.name, sub: n.p.outlet + ((times.get(n) || 0) ? ' \u00b7 again' : '') })), { t: round ? 'That will be all.' : 'Not today, after all.' }] });
    for (const n of corps) n.handUp = 0;
    if (pick == null || pick >= up.length) break;
    const n = up[pick]; asked.add(n); times.set(n, (times.get(n) || 0) + 1);
    if (n.id != null) C.bumpRel(n.id, 3);
    const b = PR.choose(G, n, beats, today, rng('pc:' + s.day + ':' + round + ':' + n.name));
    today.add(b.k + ':' + b.title);
    onReporter(n);
    const got = await hear(n, (on) => PR.askQ(G, n, b, today, on));
    const q = got?.text || PR.composeQ(G, n, b, rng('pq2:' + s.day + ':' + round));
    today.qs.push(q); n.speak(Math.min(5, 0.8 + q.length * 0.04)); G.voices?.say(n, q);
    const opts = AN.fitWords(G, b.canned ? 'q:' + b.canned.topic : 'g:' + b.k, b.canned ? b.canned.a : AN.answersFor(G, b, std), rng('pa:' + s.day + ':' + round + ':' + n.name));
    const i = await ui.sayRaw({ name: n.name, role: n.p.outlet, line: q, choices: opts.map(a => ({ t: a.t, sub: a.sub })), ask: 'Or answer in your own words\u2026' });
    let said, j;
    if (i && typeof i === 'object') { said = i.text; j = PR.judge(G, n, said); }
    else { const a = opts[i] || opts[opts.length - 1]; said = a.t; a.fx?.(C); if (a.promise) { C.promise(a.pk, a.promise, n.p.outlet); made.push(a.promise); } j = { v: 0, dodge: /comment|not from this lectern|ask me|next question|nothing i can say|a dodge/i.test(a.t + ' ' + (a.sub || '')) }; }
    const head = `The ${title} on ${b.title}: \u201c${String(said).replace(/\s+/g, ' ').slice(0, 150).replace(/\.$/, '')}\u201d`;
    C.wire(head, n.p.outlet); heads.push([n.p.outlet, head]);
    PR.remember(G, n, b, q, said);
    onYou();
    await ui.say({ name: G.seed.you.name, role: 'At the lectern', line: `\u201c${said}\u201d`, choices: [{ t: 'Go on' }] });
    // the reporter may press
    onReporter(n);
    const f = await hear(n, async (on) => ({ text: await PR.pressOn(G, n, b, q, said, j, on) }));
    if (f?.text) {
      n.speak(Math.min(4, 0.8 + f.text.length * 0.04)); G.voices?.say(n, f.text);
      const k = await ui.sayRaw({ name: n.name, role: `${n.p.outlet} \u00b7 pressing`, line: f.text, choices: [{ t: 'I have answered that.', sub: 'Firm' }, { t: 'Next question.', sub: 'Cut it off: a little approval lost' }], ask: 'Or answer in your own words\u2026' });
      if (k && typeof k === 'object') { PR.judge(G, n, k.text); PR.remember(G, n, { ...b, k: b.k }, f.text, k.text); C.wire(`The ${title}, pressed on ${b.title}: \u201c${k.text.replace(/\s+/g, ' ').slice(0, 140).replace(/\.$/, '')}\u201d`, n.p.outlet); onYou(); await ui.say({ name: G.seed.you.name, role: 'At the lectern', line: `\u201c${k.text}\u201d`, choices: [{ t: 'Next question' }] }); }
      else { PR.remember(G, n, b, f.text, k === 1 ? 'Next question.' : 'I have answered that.'); if (k === 1) C.nudge('approval', -0.2, 0, 100); }
    } else { G.livetalk?.abort?.(); }
  }
  if (sec) { sec.speak(2); await ui.say({ name: sec.name, role: sec.staff.title, line: asked.size ? 'Thank you, everyone. That is all for today.' : 'Nothing today, everyone. Thank you.', choices: [{ t: 'Step down' }] }); }
  ui.endTalk();

  s.flags.presser = 1;
  if (asked.size) { C.done('press'); C.log(`You took ${asked.size} question${asked.size > 1 ? 's' : ''} in the Press Room.`, 'press'); C.note(`Took questions in the Press Room: ${heads.map(x => x[1]).join(' · ')}`); }
  else C.log('You stood at the lectern and took no questions. That is a story too.', 'press');
  await ui.fade(true, 500);
  for (const n of corps) { n.handUp = 0; cast.summon(n, null); }
  if (sec) cast.summon(sec, null);
  player.state = was === 'locked' ? 'walk' : 'walk'; unshot(G); ui.bars(false);
  await sleep(200); await ui.fade(false, 600);
  bus.emit('goal');
  if (!heads.length) { ui.toast('The papers will say you had nothing to say.'); return; }
  await ui.sheet((doc, done) => {
    doc.append(kick('Tomorrow’s papers'), h2('What they will print'));
    const ul = el('ul'); for (const [paper, hh] of heads) ul.append(el('li', null, el('b', null, paper + ': '), hh)); doc.append(ul);
    if (made.length) doc.append(p(`You promised: ${made.map(t => `“${t}”`).join('; ')}. Keep it today and it counts for you; break it and they will print that too.`, { fontSize: '14px', opacity: '0.85' }));
    doc.append(acts(btn('Back to work', () => done(), 'primary')));
  });
}

// ------------------------------------------------------------------ the desk computer
// Everything the office knows, on one screen. The phone's own pages are shown here too, so they read the same.
const PC_TABS = [['inbox', 'Inbox'], ['bills', 'Bills'], ['schedule', 'Schedule'], ['wire', 'The wire'], ['polls', 'Polls'], ['money', 'Money'], ['economy', 'Economy'], ['diplomacy', 'Diplomacy'], ['market', 'Stock book'], ['party', 'Parties'], ['minds', 'Minds'], ['staff', 'Staff'], ['lore', 'Lore'], ['record', 'Statutes'], ['journal', 'Journal']];
// The house panels (H): the day in panes, with the things only you can do to a bill. The same screens as the desk
// computer, opened wherever you stand, with the Floor first.
const HOUSE_TABS = [['floor', 'Floor'], ['party', 'Members'], ['minds', 'Minds'], ['inbox', 'Inbox'], ['vox', 'Vox'], ['record', 'Book'], ['polls', 'Union'], ['risks', 'Risks'], ['journal', 'Journal'], ['career', 'Career'], ['schedule', 'Schedule'], ['market', 'Stock book'], ['lore', 'Lore']];
export const housePanels = (G, tab = 'floor') => deskComputer(G, tab, { tabs: HOUSE_TABS, title: 'House panels' });
const AXIS = { econ: ['the economy', 'toward the market', 'toward the state'], lib: ['liberty', 'toward liberty', 'toward order'], def: ['defence', 'toward a strong hand', 'toward a light one'], wel: ['welfare', 'toward relief', 'toward thrift'] };

export async function deskComputer(G, tab = 'inbox', opt = {}) {
  const C = G.career, s = C.s, seed = G.seed, ph = G.phone;
  const head = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (m, h, ...body) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, ...body.filter(Boolean).map((t) => (typeof t === 'string' ? el('div', null, t) : t)));
  const bar = (v, col = 'var(--gold)') => el('div', { style: { height: '7px', background: 'rgba(255,255,255,.1)', borderRadius: '4px', margin: '4px 0', overflow: 'hidden' } }, el('div', { style: { width: clamp(v, 0, 100) + '%', height: '100%', background: col } }));
  const billBlock = (b, today) => {
    const cnt = today && !s.whip.result ? C.house.count() : null;
    return item(`${b.domain || 'A bill'}${b.sponsor ? ' · ' + b.sponsor : ''}${b.state ? ' of ' + b.state : ''}${b.town ? ' (' + b.town + ')' : ''}`, b.title,
      b.why || null, b.clauses?.length ? el('ol', { style: { margin: '6px 0', paddingLeft: '20px' } }, ...b.clauses.map((c) => el('li', null, c))) : null, billFold(G, b, { dark: true }),
      `${b.stakes ? 'Stakes: ' + b.stakes + '. ' : ''}${costText(b.cost) ? 'Cost: ' + costText(b.cost) + '. ' : ''}${today ? 'Called at ' + fmtTime(b.voteHour * 60) + '.' : ''}`,
      cnt ? `The count now: ${cnt.aye} aye, ${cnt.no} no, ${cnt.und} undecided. ${cnt.aye > cnt.no + cnt.und ? 'It carries as it stands.' : 'It turns on the undecided: speak to them before the roll.'}` : today && s.whip.result ? `It ${s.whip.result.passed ? 'passed' : 'failed'}, ${s.whip.result.aye} to ${s.whip.result.no}.` : null);
  };
  if (!Number.isFinite(s.influence)) s.influence = Math.round(seed.you.influence ?? 40);
  const voteOpen = () => !s.whip.result && (!voteToday(s) || (G.clock.minute % 1440) < s.bill.voteHour * 60);
  const spendT = (min) => { G.clock.minute += min; };
  const act = (b, t, sub, cost, off, run) => b.append(el('div', { class: 'item' }, el('div', { class: 'acts' }, el('button', { class: 'btn', disabled: off ? true : null, onclick: () => { const r = run(); if (r) G._pcMsg = r; redrawPc(); } }, t), el('span', { class: 'm', style: { alignSelf: 'center' } }, cost)), el('div', null, sub)));
  const tabs = {
    floor(b) {
      const cnt = C.house.count(), H = C.house;
      b.append(head('Before the House'), el('p', { class: 'note' }, `The ${s.bill.title} is ${stageText(s)}.`), billBlock(s.bill, true));
      if (s.senateBill) b.append(head('In the Senate'), el('p', { class: 'note' }, `The ${s.senateBill.title} passed the House ${s.senateBill.house[0]} to ${s.senateBill.house[1]}. The Senate votes on day ${s.senateBill.voteDay}. ${AMD.changedNote(s.senateBill)}`));
      if ((s.bill.amended || []).length || (s.bill.clauses || []).some(AMD.isAmendClause)) { b.append(head('Amendments')); b.append(AMD.changeBlock(s.bill, { title: 'What has changed since it was introduced', you: seed.you.name })); }
      b.append(head(`What you can do · influence ${Math.round(s.influence)} · standing ${Math.round(s.standing)}`));
      if (G._pcMsg) { b.append(el('p', { class: 'note', 'aria-live': 'polite', style: { color: 'var(--gold2)' } }, G._pcMsg)); G._pcMsg = ''; }
      { const box = el('div', { class: 'item', style: { border: '1px solid rgba(214,178,94,.35)', borderRadius: '10px', padding: '10px' } }); b.append(head('Where you stand')); b.append(box);
        const d = s.stand?.day === s.day && s.stand.bill === s.bill.title ? s.stand : null;
        if (d && !G._restand) { box.append(el('div', { class: 'h' }, `You said: ${d.v === 'y' ? 'aye' : d.v === 'n' ? 'no' : 'undecided'}`), el('div', null, d.why ? `“${d.why}”` : 'You gave no reasons.'));
          for (const [pk, x] of Object.entries(d.parties)) box.append(el('div', { class: 'm', style: { borderLeft: `3px solid ${seed.parties?.[pk]?.color || '#ccc'}`, paddingLeft: '8px', margin: '4px 0' } }, `${seed.parties?.[pk]?.name || pk}: ${x.read} ${x.heard}`));
          box.append(el('button', { class: 'btn', onclick: () => { G._restand = 1; redrawPc(); } }, 'Change where you stand')); }
        else buildStand(G, box, () => { G._restand = 0; redrawPc(); }); }
      if (voteOpen() && s.office === 'house') { if ((s.myVoteFor === s.bill.id || s.myVoteDay === s.day) && s.myVote) b.append(el('p', { class: 'note', style: { color: 'var(--gold2)' } }, `You have voted ${s.myVote === 'y' ? 'aye' : 'no'} from your seat.`)); else { act(b, `Vote aye on the ${s.bill.title}`, 'Your own seat. Recorded when the roll is called at five.', 'your vote', false, () => { s.myVote = 'y'; s.myVoteDay = s.day; C.done('vote'); C.note(`Voted aye on the ${s.bill.title}.`); return 'Recorded: aye.'; }); act(b, `Vote no on the ${s.bill.title}`, 'Your own seat. Recorded when the roll is called at five.', 'your vote', false, () => { s.myVote = 'n'; s.myVoteDay = s.day; C.done('vote'); C.note(`Voted no on the ${s.bill.title}.`); return 'Recorded: no.'; }); } }
      if (s.office === 'senate' && !(s.whip.result?.sDone)) { if (s.mySVoteDay === s.day && s.mySVote) b.append(el('p', { class: 'note', style: { color: 'var(--gold2)' } }, `You will vote ${s.mySVote === 'y' ? 'aye' : 'no'} when the Senate takes it up.`)); else { act(b, 'Vote aye in the Senate', 'If the House carries it, the Senate takes it up this evening.', 'your vote', false, () => { s.mySVote = 'y'; s.mySVoteDay = s.day; C.done('svote'); return 'Recorded: aye.'; }); act(b, 'Vote no in the Senate', 'If the House carries it, the Senate takes it up this evening.', 'your vote', false, () => { s.mySVote = 'n'; s.mySVoteDay = s.day; C.done('svote'); return 'Recorded: no.'; }); } }
      if (!voteOpen()) { b.append(el('p', { class: 'note' }, s.whip.result ? 'The roll has been called. Nothing more can be done to this bill today.' : 'The House is voting. It is too late to move it.')); }
      else {
        const you = seed.you.pos || [0, 0, 0, 0];
        Object.keys(AXIS).forEach((k, ai) => {
          const cur = s.bill.pos?.[k] || 0, want = you[ai] || 0, dir = want >= cur ? 1 : 2;
          act(b, `File a floor amendment on ${AXIS[k][0]}`, `Moves the bill ${AXIS[k][dir]}, toward where you stand (${cur} now, you ${want}). Members who like that come to it; those who do not, leave. The leadership will read it as a message.`, '55 minutes · 9 influence · 3 standing', s.influence < 9 || Math.abs(want - cur) < 4, () => {
            const before = H.count(), np = { ...s.bill.pos, [k]: Math.round(cur + (want - cur) * 0.4) };
            H.seats.forEach((st, i) => { const d = (fit(st.party, np) - fit(st.party, s.bill.pos)) * 0.8; if (d) H.push(i, d); });
            s.influence -= 9; C.nudge('standing', -3, 0, 100); spendT(55);
            const after = H.count(), line = `Filed at the clerk\u2019s table: on ${AXIS[k][0]}, ${AXIS[k][dir]}. The count went from ${before.aye}\u2013${before.no} to ${after.aye}\u2013${after.no}, ${after.und} undecided.`;
            AMD.enter(C, s.bill, { t: `${AXIS[k][dir]}, from ${cur} to ${np[k]}`, by: seed.you.name, party: seed.you.party, mine: true, axis: k, from: cur, to: np[k], stage: 'floor', note: line });
            s.bill.pos = np;   // the bill itself moves: the next amendment starts from where this one left it
            C.note(`Filed a floor amendment on the ${s.bill.title}.`); C.log(line, 'vote'); bus.emit('whip');
            return line;
          });
        });
        for (const [pk, pn] of Object.entries(seed.parties || {})) {
          const und = H.seats.map((st, i) => i).filter((i) => H.seats[i].party === pk && H.vote(i) === 'u'); if (!und.length) continue;
          act(b, `Promise ${pn.name} an amendment`, `\u201cI\u2019ll get you an amendment.\u201d Cover for their ${und.length} undecided: most of them come over. You will owe it.`, '20 minutes · 6 influence', s.influence < 6, () => {
            let n = 0; for (const i of und) { H.push(i, 0.07); if (H.vote(i) === 'y') n++; const id = H.seats[i].id; if (id != null) C.bumpRel(id, 3, 1); }
            s.influence -= 6; spendT(20); s.flags.owed = (s.flags.owed || 0) + 1; const line = `You promised ${pn.name} an amendment. ${n} of their ${und.length} undecided came over.`; C.note(line); bus.emit('whip'); return line;
          });
        }
        act(b, 'Take the well and speak for it', 'Twenty minutes at the lectern. A popular Sovereign moves the undecided; an unpopular one hardens them.', '20 minutes', !!s.asked['well:' + s.day], () => {
          s.asked['well:' + s.day] = 1; spendT(20); const k = (s.approval - 55) / 600; let n = 0; H.seats.forEach((st, i) => { if (H.vote(i) === 'u') { H.push(i, k); if (H.vote(i) !== 'u') n++; } });
          const line = k >= 0 ? `You spoke from the well. ${n} undecided made up their minds.` : `You spoke from the well, and the room cooled. ${n} undecided made up their minds, not all your way.`; C.note('Spoke for the bill from the well.'); bus.emit('whip'); return line;
        });
        act(b, 'Lean on the leadership', 'Tell the Speaker what you will remember. It moves the Speaker\u2019s party a little and costs you with them later.', '10 minutes · 4 influence', s.influence < 4 || !!s.asked['lean:' + s.day], () => {
          s.asked['lean:' + s.day] = 1; s.influence -= 4; spendT(10); const sp = seed.people.find((x) => /Speaker of the House/.test(x.role || '')), pk = sp?.party; let n = 0;
          H.seats.forEach((st, i) => { if (st.party === pk && H.vote(i) !== 'y') { H.push(i, 0.035); n++; } }); if (sp) C.bumpRel(sp.id, -4);
          const line = `You leaned on the leadership. ${n} of the Speaker\u2019s members felt it.`; C.note(line); bus.emit('whip'); return line;
        });
      }
      b.append(el('p', { class: 'note' }, 'Influence is what you have to spend inside the building. It comes back slowly: a little each morning, more when a bill you backed carries.'));
    },
    // every member's own mind: what their net says this minute, what it has learned from, and what they have made
    minds(b) {
      const M = G.minds; if (!M) { b.append(el('p', { class: 'note' }, 'No minds here.')); return; }
      b.append(el('p', { class: 'note' }, 'Each person carries a small neural net of their own (14 inputs, 11 hidden, 6 outputs) and it keeps learning: from their own hour, from colleagues, and from you only when you speak to them. The bars are what it says this minute. Nobody speaks as a hive.'));
      const con = Object.values(s.concepts || {}).sort((a, c) => (c.real - a.real) || (c.heat - a.heat));
      if (con.length) { b.append(head(`Concepts abroad in the building · ${con.filter((c) => c.real).length} have become real`)); for (const c of con.slice(0, 10)) b.append(item(`${c.real ? 'Real' : 'A working name'} · heat ${c.heat} · ${c.adopters.length} use it · first named by ${C.person(c.by)?.name || 'someone'}, day ${c.day}`, c.t, c.d)); }
      b.append(head('The members'));
      const two = (v, col) => el('div', { style: { height: '6px', background: 'rgba(255,255,255,.1)', borderRadius: '3px', position: 'relative', overflow: 'hidden' } }, el('div', { style: { position: 'absolute', left: v >= 0 ? '50%' : (50 + v * 50) + '%', width: Math.abs(v) * 50 + '%', top: '0', bottom: '0', background: col } }));
      for (const p of M.members.slice().sort((a, c) => M.of(c).brain.n - M.of(a).brain.n).slice(0, 60)) {
        const f = M.feel(p), mm = M.of(p), grid = el('div', { style: { display: 'grid', gridTemplateColumns: '70px 1fr', gap: '3px 8px', alignItems: 'center', fontSize: '12px', margin: '4px 0' } });
        for (const [k, v, col] of [['agree', f.agree, '#8fd19e'], ['warmth', f.warm, '#e8b06a'], ['heat', f.heat, '#f0a08c'], ['attend', f.attend, '#8fb7d9'], ['vote', f.vote, '#c9a45c'], ['speak', f.speak, '#b9a0d9']]) grid.append(el('span', null, k), two(clamp(v, -1, 1), col));
        b.append(el('div', { class: 'item' }, el('div', { class: 'm' }, `${seed.parties?.[p.party]?.name || p.party || ''}${p.state ? ' · ' + p.state : ''} · trained on ${mm.brain.n.toLocaleString()} moments`), el('div', { class: 'h' }, p.name), grid,
          mm.brain.inner ? el('div', { style: { fontStyle: 'italic' } }, `\u201c${mm.brain.inner}\u201d`) : null,
          el('details', null, el('summary', { style: { cursor: 'pointer', color: 'var(--gold2)', fontSize: '13px' } }, 'Their own life'),
            p.goal ? el('div', null, `Came here ${p.goal.t} (${Math.round(mm.goalAt || 0)} of 100). Fears ${p.fear?.t || 'nothing they will name'}.`) : null, (() => { try { const pn = { p, id: p.id, name: p.name }, w = PS.willOf(G, pn), m = PS.mood(G, pn), b = PS.bond(G, pn); return el('div', null, w ? el('div', null, `Will: ${w.line}`) : null, el('div', { class: 'm' }, `Today: ${m.word}. Of you: ${PS.VERDICT_WORD[b.verdict]}.${b.top && b.top.w > 0.4 ? ' Still holds against you ' + b.top.t + '.' : ''}${b.owe > 1.5 ? ' Feels in your debt.' : b.owe < -1.5 ? ' Feels you owe them.' : ''}`)); } catch (e) { return null; } })(),
            ...mm.thoughts.slice(0, 3).map((t) => el('div', { class: 'm' }, `Thought, day ${t.day}: ${t.t}`)), ...mm.experiences.slice(0, 3).map((t) => el('div', { class: 'm' }, `Lived, day ${t.day}: ${t.t}`)), ...mm.concepts.slice(0, 3).map((c) => el('div', { class: 'm' }, `Coined: ${c.t} \u2014 ${c.d}`)))));
      }
    },
    risks(b) {
      const R = [];
      if (s.approval < 45) R.push(['Approval', `At ${Math.round(s.approval)} percent you are below the line where members stop fearing you.`]);
      if (s.mood < -15) R.push(['The country', `The national mood is ${Number(s.mood).toFixed(1)}. Bread at ${Number(s.bread).toFixed(2)} and the storm are most of it.`]);
      if (s.bread > 2.4) R.push(['Bread', `A loaf is ${Number(s.bread).toFixed(2)}. Above two and a half, towns begin to count it aloud.`]);
      for (const [k, v] of Object.entries(s.realms || {})) if (v < -40) R.push([REALMS[k] || k, `Relations are at ${Math.round(v)}. A hostile realm sends harder letters and dearer grain.`]);
      for (const st of (seed.states || []).filter((x) => (x.unrest || 0) > 18).sort((a, c) => c.unrest - a.unrest).slice(0, 5)) R.push([st.n, `Unrest ${Math.round(st.unrest)}. ${st.note || ''}`]);
      const cnt = C.house.count(); if (voteOpen() && cnt.aye < cnt.need) R.push([`The ${s.bill.title}`, `${cnt.aye} aye and ${cnt.need} carries it. ${cnt.und} are undecided.`]);
      for (const pr of (s.flags.promises || []).filter((x) => !x.kept && !x.broken)) R.push(['A promise on the record', pr.t || String(pr)]);
      if (s.flood > 0.3) R.push(['The river', 'It is over the wharf at Esopus. Home is waiting to see whether you come.']);
      for (const r of seed.rivals || []) if (!r.out) R.push([`A rival: ${r.name}`, r.why || 'They are watching for a mistake.']);
      if (s.election && s.election.day - s.day <= 7) R.unshift(['The election', `${s.election.day - s.day <= 0 ? 'Tonight' : 'In ' + (s.election.day - s.day) + ' days'}. ${s.running ? 'You are on the ballot.' : 'You are not on the ballot.'}`]);
      if (!R.length) b.append(el('p', { class: 'note' }, 'Nothing is burning this hour.'));
      for (const [h, t] of R) b.append(item(null, h, t));
    },
    career(b) {
      campaignBlock(G, b, () => redrawPc());
      { const pb = el('div'); b.append(pb); import('../ui/polls.js').then((m) => m.pollsView(G, pb)).catch(() => {}); }
      b.append(head(`${seed.you.name} · ${G.title} of ${seed.nation.name}`), item(null, null, `Day ${s.day}${seed.clock.congress ? ' of the ' + seed.clock.congress + 'th Congress' : ''}${seed.clock.term ? ' · term ' + seed.clock.term : ''}. ${(seed.lawCount || 0) + s.statute.filter((x) => x.fate === 'signed').length} laws carry your signature.`));
      { const ab = el('div'); b.append(ab); import('./alma.js').then((m) => m.almaView(G, ab, () => redrawPc(), { head })).catch((e) => console.warn('alma', e)); }
      if ((seed.career || []).length) { b.append(head('The ladder')); for (const c of seed.career) b.append(item(`Term ${c.term}`, c.post, c.note)); }
      if ((seed.races || []).length) { b.append(head('Your races')); for (const r of seed.races.slice().reverse()) b.append(item(`Day ${r.d} · Congress ${r.congress}`, `${r.seeking === 'pres' ? 'For the chair itself' : 'The midterm'}: ${r.won ? 'won' : 'lost'} by ${r.margin}`, `Polled at ${r.poll} in ${r.paper || 'the papers'}; approval ${r.approval}; swing ${r.swing > 0 ? '+' : ''}${r.swing}.`)); }
      if ((seed.raceBook || []).length) { b.append(head('The race book')); for (const r of seed.raceBook.slice().reverse()) b.append(item(`Congress ${r.c} · day ${r.d}`, null, `${{ pres: 'The chair', house: 'House', gov: 'Governor', senate: 'Senate' }[r.k] || r.k}${r.st ? ' · ' + r.st : ''}: ${r.w} (${seed.parties?.[r.p]?.name || r.p}) by ${r.m}.`)); }
      if ((seed.polls || []).length) { b.append(head('The polls')); b.append(graph(seed.polls.map((q) => q.v), { label: 'approval in the polls' })); for (const q of seed.polls.slice().reverse().slice(0, 6)) b.append(item(`Day ${q.d}${q.paper ? ' · ' + q.paper : ''}`, null, `${q.v} percent${q.ask ? ', asked about ' + q.ask : ''}.`)); }
      const fam = seed.you.family || {}; if ((fam.parents || []).length || (fam.siblings || []).length) { b.append(head('Your people')); for (const x of [...(fam.parents || []), ...(fam.siblings || [])]) b.append(item(null, null, x)); }
    },
    bills(b) {
      b.append(head('Before the House'), el('p', { class: 'note' }, `The ${s.bill.title} is ${stageText(s)}.`), billBlock(s.bill, true));
      if ((s.bill.amended || []).length || (s.bill.clauses || []).some(AMD.isAmendClause)) b.append(AMD.changeBlock(s.bill, { title: 'What has changed since it was introduced', you: seed.you.name }));
      if (s.senateBill) b.append(head('In the Senate'), el('p', { class: 'note' }, `The ${s.senateBill.title} passed the House ${s.senateBill.house[0]} to ${s.senateBill.house[1]}. The Senate votes on day ${s.senateBill.voteDay}. ${AMD.changedNote(s.senateBill)}`));
      if (s.desk.length) { b.append(head('On your desk, passed by both chambers')); for (const a of s.desk) b.append(item(a.house ? `House ${a.house[0]}–${a.house[1]}${a.senate ? ' · Senate ' + a.senate[0] + '–' + a.senate[1] : ''}` : null, a.title, a.clauses?.length ? el('ol', { style: { margin: '6px 0', paddingLeft: '20px' } }, ...a.clauses.map((c) => el('li', null, AMD.isAmendClause(c) ? AMD.clauseText(c) + ' (added by amendment)' : c))) : null, [AMD.changedNote(a), a.note].filter(Boolean).join(' '))); }
      if (s.hopper.length) { b.append(head('Coming to the floor')); s.hopper.forEach((h, i) => { const x = billBlock(h, false); x.prepend(el('div', { class: 'm' }, i === 0 ? 'Next, when the House is done with this one' : `After that (${i + 1})`)); b.append(x); }); }
    },
    polls(b) {
      b.append(head('You'), item(null, `Approval ${Math.round(s.approval)} percent`, bar(s.approval), 'How the country answers when asked if you are doing the job. Votes carried, promises kept and being seen at home raise it.'),
        item(null, `Standing ${Math.round(s.standing)}`, bar(s.standing, '#8fb7d9'), 'Your weight inside the building: what members think crossing you would cost.'),
        item(null, `The country ${Number(s.mood).toFixed(1)}`, bar(50 + s.mood, s.mood < 0 ? '#f0a08c' : '#8fd19e'), 'The national mood, from -50 to +50. Two things move it, separately: life at home (bread, jobs, the weather and the harvest), and the war (the dead, and how the border stands).'),
        item(null, `${Math.round(s.followers || 0).toLocaleString()} follow you on Vox`));
      if ((seed.states || []).length) { b.append(head('The states')); for (const st of seed.states) b.append(item(`${st.seats ?? '?'} seats · lean ${st.lean ?? '?'} · unrest ${st.unrest != null ? Math.round(st.unrest) : '?'}${st.creed ? ' · ' + st.creed : ''}`, st.n, bar(st.unrest ?? 0, '#f0a08c'), st.note || null, st.bill ? `Its bill: ${st.bill}` : null)); }
    },
    diplomacy(b) { import('./diplomacy.js').then((m) => m.diplomacyView(G, b, () => redrawPc?.())); },
    economy(b) { import('./economy.js').then((m) => m.economyView(G, b, () => redrawPc?.())); },
    money(b) {
      try { for (const x of bizBlock(G, head, item)) b.append(x); } catch (e) { console.warn(e); }
      b.append(head('Your purse'), item(null, `\u0192${Math.round(s.cash).toLocaleString()}`, 'Guilders in your own pocket, for bread, a loaf at Market Row, a coat.'),
        head('The Republic'), item(null, `Treasury \u0192${Math.round(s.money.treasury).toLocaleString()}`, 'What the state holds. Relief, the grain reserve and bargains with the realms are paid from it. It is the state\u2019s money, never a private purse: anyone may give to it, and no one draws from it for themselves.'),
        item(null, `Price index ${Number(s.money.index).toFixed(1)}`, 'One hundred was the first day of the Republic.'),
        item(null, `Bread ${Number(s.bread).toFixed(2)} a loaf`, 'Storm, flood, the ration and grain sold abroad all move it. People count it every morning.'),
        );
      { const gg = el('div', { 'data-give-host': '1' }); b.append(gg); import('./giving.js').then((m) => { try { gg.replaceChildren(...m.givingBlock(G, () => redrawPc())); } catch (e) { console.warn('giving', e); } }).catch(() => {}); }
      { const bb = el('div', { 'data-benef-host': '1' }); b.append(bb); import('./benefactors.js').then((m) => { try { bb.replaceChildren(...m.purseBenefactorsBlock(G, () => redrawPc())); } catch (e) { console.warn('benefactors', e); } }); }
      { const jb = el('div', { 'data-jobs-host': '1' }); b.append(jb); import('./jobmerit.js').then((m) => { try { jb.replaceChildren(...m.jobsBlock(G)); } catch (e) { console.warn('jobmerit', e); } }); }
      { const ib = el('div', { 'data-inst-host': '1' }); b.append(ib); import('./institutions.js').then((m) => { try { ib.replaceChildren(...m.institutionsBlock(G, () => redrawPc())); } catch (e) { console.warn('institutions', e); } }); }
      b.append(head('The realms'));
      for (const [k, v] of Object.entries(s.realms || {})) b.append(item(null, `${REALMS[k] || k}: ${Number(v).toFixed(0)}`, bar(50 + v / 2, v < 0 ? '#f0a08c' : '#8fd19e')));
      if ((seed.purseLog || []).length) { b.append(head('Your books')); for (const x of seed.purseLog) b.append(item(`Day ${x.d}`, null, `${x.t}${x.a ? ' · ' + (x.a > 0 ? '+' : '') + x.a : ''}`)); }
    },
    party(b) {
      const by = seed.seats?.by || {}, tot = seed.seats?.total || 1;
      b.append(head(`The House · ${tot} seats`));
      for (const [k, n] of Object.entries(by)) if (n) b.append(item(null, `${seed.parties?.[k]?.name || k}: ${n}`, bar(n / tot * 100, seed.parties?.[k]?.color || 'var(--gold)'), k === seed.you.party ? 'Your own.' : null));
      const cnt = C.house.count(); b.append(item(null, s.whip.result ? `Today\u2019s vote: ${s.whip.result.aye} to ${s.whip.result.no}` : `Today\u2019s count: ${cnt.aye} aye · ${cnt.no} no · ${cnt.und} undecided`));
      const sen = {}; for (const x of seed.senate || []) sen[x[1]] = (sen[x[1]] || 0) + 1;
      if (Object.keys(sen).length) { b.append(head(`The Senate · ${(seed.senate || []).length} seats`)); for (const [k, n] of Object.entries(sen)) b.append(item(null, `${seed.parties?.[k]?.name || k}: ${n}`)); }
      const mem = seed.people.filter((x) => x.kind === 'member').slice().sort((a, c) => C.rel(c.id)[0] - C.rel(a.id)[0]);
      if (mem.length) { b.append(head('Members who know you, warmest first')); for (const m of mem.slice(0, 40)) { const st = C.house.stance(m.id); b.append(item(`${seed.parties?.[m.party]?.name || m.party || ''}${m.state ? ' · ' + m.state : ''}${m.cmte ? ' · ' + m.cmte : ''}`, m.name, `Warmth ${C.rel(m.id)[0]} · trust ${C.rel(m.id)[1]}${st && !s.whip.result ? ' · today: ' + (st === 'y' ? 'aye' : st === 'n' ? 'no' : 'undecided') : ''}`)); } }
    },
    market(b) { marketView(G, b, () => redrawPc()); },
    staff(b) { for (const st of seed.staff || []) b.append(item(`${st.title}${st.beat ? ' · ' + st.beat : ''}`, st.name, brief(G, st.k))); if (!(seed.staff || []).length) b.append(el('p', { class: 'note' }, 'You have no staff yet.')); },
  };
  let redrawPc = () => {};
  await G.ui.sheet((doc, done) => {
    doc.style.width = 'min(880px,100%)';
    const nav = el('div', { class: 'tabs', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0 10px' } }), body = el('div', { class: 'pc', style: { minHeight: '50vh' } });
    // the phone's pages, drawn here: a stand-in phone whose redraw is this screen
    const proxy = Object.create(ph); proxy.sub = null; proxy.stack = [];
    // like a browser: every page you open goes on a history; B (or the back arrow) goes back, D goes forward again
    const hist = [], fwd = [];
    const here = () => ({ tab, sub: proxy.sub });
    const goto = (t, sub = null) => { const h = here(); if (h.tab === t && h.sub === sub) return; hist.push(h); fwd.length = 0; tab = t; proxy.sub = sub; draw(); };
    const back = () => { if (!hist.length) return false; fwd.push(here()); const h = hist.pop(); tab = h.tab; proxy.sub = h.sub; draw(); return true; };
    const forward = () => { if (!fwd.length) return false; hist.push(here()); const h = fwd.pop(); tab = h.tab; proxy.sub = h.sub; draw(); return true; };
    const bBack = el('button', { class: 'btn small', title: 'Back (B)', 'aria-label': 'Back', onclick: () => back() }, '\u2190 Back'), bFwd = el('button', { class: 'btn small', title: 'Forward (D)', 'aria-label': 'Forward', onclick: () => forward() }, 'Forward \u2192');
    const draw = () => {
      bBack.disabled = !hist.length; bFwd.disabled = !fwd.length;
      nav.replaceChildren(bBack, bFwd, el('span', { style: { width: '10px' } }), ...(opt.tabs || PC_TABS).map(([k, n]) => el('button', { class: 'btn small' + (k === tab ? ' primary' : ''), onclick: () => goto(k) }, k === 'inbox' && C.unread() ? `${n} (${C.unread()})` : n)));
      body.replaceChildren();
      if (tabs[tab]) tabs[tab](body); else { const fn = ph['app_' + (tab === 'inbox' ? 'mail' : tab)]; if (fn) fn.call(proxy, body); }
    };
    redrawPc = draw; proxy.render = draw; proxy.go = (k, sub = null) => goto(k, sub); proxy.back = () => { if (!back()) { proxy.sub = null; draw(); } }; proxy.close = () => {};
    Object.defineProperty(proxy, 'app', { get: () => (tab === 'inbox' ? 'mail' : tab), set: (v) => { if (v && v !== (tab === 'inbox' ? 'mail' : tab)) goto(v === 'mail' ? 'inbox' : v); } });
    const keys = (e) => {
      const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return;
      const isBack = e.code === 'KeyB' || (e.altKey && e.code === 'ArrowLeft') || e.code === 'BrowserBack', isFwd = e.code === 'KeyD' || (e.altKey && e.code === 'ArrowRight') || e.code === 'BrowserForward';
      if (isBack || isFwd) { e.preventDefault(); e.stopPropagation(); isBack ? back() : forward(); }
    };
    window.addEventListener('keydown', keys, true);
    // the pad: the left and right shoulders go back and forward
    let padT = 0; const pad = () => { if (!doc.isConnected) return; const gp = navigator.getGamepads?.()[0]; if (gp) { const L = gp.buttons[4]?.pressed, R = gp.buttons[5]?.pressed, t = performance.now(); if ((L || R) && t - padT > 300) { padT = t; L ? back() : forward(); } } requestAnimationFrame(pad); }; requestAnimationFrame(pad);
    const fin = () => { window.removeEventListener('keydown', keys, true); done(); };
    doc.append(kick(`${opt.title || 'The desk computer'} · day ${s.day} · ${C.time()}`), nav, body, acts(btn(opt.title ? 'Put the panels away' : 'Close the screen', fin, 'primary')));
    new MutationObserver((m, o) => { if (!doc.isConnected) { window.removeEventListener('keydown', keys, true); o.disconnect(); } }).observe(document.body, { childList: true, subtree: true });
    draw();
  }, { dark: true });
}

// in the chair at the head of the cabinet table, through your own eyes, while the room works the day's business
async function sitAtHead(G) {
  const { ui, player, cap } = G;
  await ui.fade(true);
  player.place(cap.cabinetHead.x + 0.6, Y, cap.cabinetHead.z, Math.PI / 2); player.sitOn(cap.cabinetHead);
  const PM = await import('./proceedings.js');
  const mouse = PM.roomMouse(G, { pos: { x: -46.75, y: Y + 1.22, z: 19 }, look: { x: -38.5, y: Y + 0.85, z: 19 }, fov: 50, whileTalking: true, hint: 'the cabinet at work', only: () => true, pick: () => { } });
  await ui.fade(false);
  const done = await ui.say({ name: 'The Cabinet Room', role: 'In your chair at the head of the table', line: 'They go on with the day’s papers around you: the count, the treasury, the cables. Nobody stands when you sit; they know you came to listen.', choices: [{ t: 'Rise and leave them to it' }] });
  void done; ui.endTalk(); mouse?.stop?.(); await ui.fade(true); player.stand(); unshot(G); await sleep(150); await ui.fade(false);
}
