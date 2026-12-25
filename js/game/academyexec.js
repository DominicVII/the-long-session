// JAP-87: what happens in the Academy Executive Wings (world/academyexec.js): the replica Capitol desk in each
// Executive Office, the Cabinet Room and the Press Room, at the Military College and at the Naval Academy.
// The desk offers the Capitol desk's own business and calls the same handlers; the Cabinet Room convenes the cabinet with
// the Capitol's cabinet scene and brings you back to the academy table afterwards; the Press Room holds the briefing on site.

const WHERE = { mc: 'The Military College', na: 'The Naval Academy' };
const headT = (G) => G.headTitle || 'Sovereign';

async function refuse(G, what, where) {
  await G.ui.say({ name: what, role: where, line: 'This is the desk of the ' + headT(G) + ', ' + (G.career.s.headName || '') + '. It is kept for whoever holds that office.', choices: [{ t: 'Very well.' }] });
  G.ui.endTalk();
}

// ------------------------------------------------------------------ the replica desk: the Capitol desk's business
async function deskScene(G, which) {
  const { ui, player, career: C } = G, s = C.s, where = WHERE[which];
  if (!G.isHead) return refuse(G, 'The Desk', where);
  const seat = G.city?.academyExec?.[which]?.exec?.seat;
  try { if (seat && !(player.state === 'seat' && player.seat === seat)) { G.teleport(seat.x, seat.y - 0.48, seat.z, seat.yaw); player.sitOn(seat); } } catch (e) { console.warn('academy exec seat', e); }
  for (;;) {
    const late = (G.clock.minute % 1440) >= 17 * 60;
    const pick = await ui.sheet((doc, done) => {
      const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
      doc.append(el('div', 'kick', 'The Desk \u00b7 the Executive Office \u00b7 ' + where), el('h2', null, s.desk.length ? (s.desk.length > 1 ? s.desk.length + ' acts wait for your hand.' : 'The ' + s.desk[0].title + ' waits for your hand.') : 'Your desk is clear.'));
      doc.append(el('p', 'note', s.desk.length ? 'An act that has passed both chambers becomes law when you sign it, or goes back when you refuse. Read it first.' : 'Nothing waits on your signature. The papers, the computer and the chair are yours.'));
      const col = el('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:14px';
      const row = (t, sub, k, primary) => { const b = el('button', 'btn' + (primary ? ' primary' : ''), t); b.type = 'button'; b.style.textAlign = 'left'; b.append(el('div', 'note', sub)); b.onclick = () => done(k); col.append(b); };
      if (s.desk.length) row('Read and sign or veto: ' + s.desk[0].title, 'The text, the votes it passed by, and what each choice does.', 'sign', true);
      row('The business of the office', 'Your cabinet and its nominations, the High Court, clemency, a treaty, a call to a foreign capital, your party called in, orders and war.', 'exec', !s.desk.length);
      row('Decrees, orders and war', 'Executive orders, a request for war, the report on the state of the Union.', 'orders');
      row('The ceremonies of state', 'The State of the Union, the State Balls and the Military Parades: what is coming, and calling one.', 'ceremonies');
      row('Read the bills', 'The ' + (s.bill?.title || 'bills before the chambers') + '. Then what is coming.', 'bills');
      row('Wake the desk computer', 'Inbox, bills, schedule, the wire, polls, money, the parties, your staff, the lore, the statute book and your journal.', 'pc');
      row('Sit a while', 'Ten minutes. No paper, no telephone, nobody\u2019s name in your mouth.', 'rest');
      if (late) row('Finish here for the day', 'Put the pen down in your own chair. The day ends and the night passes.', 'night');
      row('Stand up', 'Back to the room.', 'stand');
      doc.append(col);
    });
    if (!pick || pick === 'stand') break;
    try {
      if (pick === 'sign') { const SC = await import('./scenes.js'); while (s.desk.length) { const r = await SC.actSheet(G, s.desk[0]); if (!r) break; } if (!s.desk.length) C.done('desk'); }
      else if (pick === 'exec') { const m = await import('./executive.js'); await m.execDesk(G); }
      else if (pick === 'orders') { const m = await import('./offices.js'); await m.officesSheet(G, 'mine'); }
      else if (pick === 'ceremonies') { const m = await import('./ceremonies.js'); await m.deskCeremonies(G); }
      else if (pick === 'bills') { const m = await import('./scenes.js'); await m.deskComputer(G, 'bills'); }
      else if (pick === 'pc') { const m = await import('./scenes.js'); await m.deskComputer(G, 'inbox'); if (C.unread?.() === 0) C.done?.('mail'); }
      else if (pick === 'rest') { G.clock.minute += 10; C.log('You sat ten minutes at your desk and did nothing.'); ui.toast('Ten minutes. The building goes on without you, and is still there after.'); }
      else if (pick === 'night') { if (player.state === 'seat') player.stand(); await G.director.dayEnd('desk'); return; }
    } catch (e) { console.warn('academy exec desk', e); }
  }
  if (player.state === 'seat') player.stand();
}

// ------------------------------------------------------------------ the Cabinet Room
async function cabinetHere(G, which) {
  if (!G.isHead) { G.ui.toast('The cabinet meets with the ' + headT(G) + ' at the head of the table.', 4500); return; }
  const p = G.player.body.pos, yaw = G.player.yaw ?? G.camRig?.yaw ?? 0;
  const back = { x: p.x, y: p.y, z: p.z, yaw };
  const SC = await import('./scenes.js');
  try {
    if (G.career.goal('cabinet')?.done) await SC.cabinetScene(G, { again: true });
    else await SC.cabinetScene(G);
  } finally {
    // the Capitol scene seats you at the Capitol table; bring you back to the academy Cabinet Room
    try {
      await G.ui.fade?.(true, 200);
      if (G.player.state === 'seat') G.player.stand();
      G.teleport(back.x, back.y, back.z, back.yaw);
      await G.ui.fade?.(false, 250);
    } catch (e) { console.warn('academy cabinet return', e); }
  }
}

// ------------------------------------------------------------------ the Press Room
async function pressHere(G, which) {
  const pr = G.city?.academyExec?.[which]?.press;
  const SC = await import('./scenes.js');
  if (!pr) return SC.presserScene(G);
  const yaw = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[pr.back];
  await SC.presserScene(G, { venue: { lec: pr.lec, seats: pr.seats, pod: pr.pod, yaw, academy: which } });
}

async function useSpot(G, sp) {
  const [, what, which] = sp.kind.split(':');
  if (what === 'desk') return deskScene(G, which);
  if (what === 'cabinet') return cabinetHere(G, which);
  if (what === 'press') return pressHere(G, which);
}

export function initAcademyExec(G) {
  const D = G.director; if (!D || D._aeHook) return; D._aeHook = 1;
  const prev = D.use.bind(D);
  D.use = async (sp) => { if (sp && typeof sp.kind === 'string' && sp.kind.startsWith('ae:')) { try { return await useSpot(G, sp); } catch (e) { console.warn('academy exec spot', e); } return; } return prev(sp); };
  // the day's desk and cabinet objectives point to the nearest desk / Cabinet Room when you are at an academy
  try {
    const po = D.objective.bind(D);
    D.objective = () => {
      const o = po(); if (!o) return o;
      const p = G.player?.body?.pos; if (!p || p.x < 560) return o;
      const A = G.city?.academyExec; if (!A) return o;
      const near = Math.hypot(p.x - 678, p.z + 190) < Math.hypot(p.x - 780, p.z + 172) ? 'mc' : 'na';
      if (o.label === 'Your desk' && A[near]?.exec?.desk) return { ...o, x: A[near].exec.desk.x, z: A[near].exec.desk.z, y: 0.2 };
      if (o.label === 'The Cabinet Room' && A[near]?.cabinet?.at) return { ...o, x: A[near].cabinet.at.x, z: A[near].cabinet.at.z, y: 0.2 };
      return o;
    };
  } catch (e) { console.warn('academy exec objective', e); }
}
export const _academyExecUse = useSpot;
