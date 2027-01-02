// Live 3D Graduation & Ribbon-Pinning Ceremonies on the Military College and Naval Academy parade squares.
// Supports both Ribbon Pinning ('pin') and Boot Camp Graduation ('boot') with real students from acadService,
// drill-squad hold/release, V POV toggle (Ceremony / First-Person / Third-Person), E primary action, Esc exit,
// and strict try/finally teardown so G.ui.busy and camera/player state can never get stuck.
import { serviceLook } from '../actors/uniform_service.js';
import { el } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { serviceOf, pinRibbon, ribbonName } from './academyservice.js';
import { earnedRack, rackStripes } from './ribbons.js';

let ACTIVE = null;
export const ceremonyOn = () => ACTIVE;

const CSS = `
#ceremony-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;width:min(820px,95vw);z-index:9999;pointer-events:auto;background:rgba(13,16,22,.9);color:#f3ead3;border:1px solid rgba(218,186,112,.52);border-radius:10px;padding:12px 16px;box-shadow:0 12px 32px rgba(0,0,0,.45);font:14px/1.45 Georgia,serif}
#ceremony-bar .hdr{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:4px}
#ceremony-bar .kick{font:600 11px system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#dfc178}
#ceremony-bar .cnt{font:600 11px system-ui,sans-serif;letter-spacing:.08em;color:#c9c1ad}
#ceremony-bar .msg{margin:4px 0 10px;font-size:15px;color:#fbf6e8}
#ceremony-bar .acts{display:flex;flex-wrap:wrap;gap:8px}
#ceremony-bar button{font:600 12px system-ui,sans-serif;color:#f5ebd4;background:rgba(44,38,26,.88);border:1px solid rgba(223,193,120,.65);border-radius:6px;padding:7px 12px;cursor:pointer;transition:background .15s}
#ceremony-bar button:hover{background:rgba(74,60,34,.95)}
#ceremony-bar button.primary{background:rgba(122,92,34,.92);border-color:#f0d284;color:#fff8e6}
#ceremony-bar button:disabled{opacity:.48;cursor:default}
`;

function ensureCss() {
  if (document.getElementById('ceremonyCss')) return;
  const st = document.createElement('style');
  st.id = 'ceremonyCss';
  st.textContent = CSS;
  document.head.append(st);
}

function siteFor(acad) {
  if (acad === 'naval') {
    return {
      name: 'Naval Academy',
      who: 'Midshipmen',
      title: 'Midshipman',
      dais: { x: 822, y: 0.05, z: -136, yaw: 0 },
      step: { x: 822, y: 0.05, z: -133.2, yaw: Math.PI },
      rankZ: [-127.5, -124.5],
      cx: 822,
      camWide: { pos: { x: 829.0, y: 2.8, z: -139.5 }, look: { x: 822, y: 1.4, z: -128.5 }, fov: 48 },
      camClose: { pos: { x: 825.2, y: 1.75, z: -135.6 }, look: { x: 822, y: 1.38, z: -133.2 }, fov: 42 },
      camInspect: { pos: { x: 814.0, y: 2.1, z: -131.5 }, look: { x: 824.5, y: 1.35, z: -127.0 }, fov: 45 },
    };
  }
  return {
    name: 'Military College',
    who: 'Cadets',
    title: 'Cadet',
    dais: { x: 615, y: 0.05, z: -110, yaw: 0 },
    step: { x: 615, y: 0.05, z: -107.2, yaw: Math.PI },
    rankZ: [-101.5, -98.5],
    cx: 615,
    camWide: { pos: { x: 622.0, y: 2.8, z: -113.5 }, look: { x: 615, y: 1.4, z: -102.5 }, fov: 48 },
    camClose: { pos: { x: 618.2, y: 1.75, z: -109.6 }, look: { x: 615, y: 1.38, z: -107.2 }, fov: 42 },
    camInspect: { pos: { x: 607.0, y: 2.1, z: -105.5 }, look: { x: 617.5, y: 1.35, z: -101.0 }, fov: 45 },
  };
}

function dressLook(G, st, acad) {
  const L = randomLook(st.seed || 7, { fem: !!st.fem });
  const navy = acad === 'naval';
  L[29] = 11; L[22] = 0; L[25] = null; L[26] = null; L[27] = 0; L[28] = null;
  L[30] = 0; L[31] = 0; L[33] = navy ? 21 : 0; L[34] = 0; L[35] = 0; L[36] = 1;
  L[37] = navy ? 0 : 12;
  try {
    L[32] = rackStripes(earnedRack(G, st.name, { veteran: st.status !== 'student', branch: navy ? 'navy' : 'army', officer: st.status !== 'student' }));
  } catch (e) { L[32] = []; }
  return navy ? serviceLook(L, 'navy', 1) : L;
}

function placeNpc(n, x, z, yaw) {
  if (!n) return;
  try {
    if (n.pos) { n.pos.x = x; n.pos.z = z; }
    if (n.group?.position) { n.group.position.x = x; n.group.position.z = z; }
    if (typeof n.yaw === 'number') n.yaw = yaw;
    if (n.group?.rotation) n.group.rotation.y = yaw;
    n.script = { type: 'spot', key: 'cerem:' + n.id, x, y: n.pos?.y ?? 0.05, z, yaw };
  } catch (e) { /* */ }
}

function applyPov(G, st, shotKey = 'camWide') {
  const cam = G.camRig;
  if (!cam) return;
  if (st.pov === 'ceremony') {
    const v = st.site[shotKey] || st.site.camWide;
    cam.setShot(v, 0.45);
  } else if (st.pov === 'first') {
    if (cam.mode === 'shot') { cam._resume = 'first'; cam.clearShot(0.35); }
    else cam.setMode('first', 0.35);
    cam.yaw = st.site.dais.yaw;
    cam.pitch = 0.02;
  } else {
    if (cam.mode === 'shot') { cam._resume = 'third'; cam.clearShot(0.35); }
    else cam.setMode('third', 0.35);
  }
}

export function stopCeremony(G) {
  const st = ACTIVE;
  if (!st) return;
  ACTIVE = null;
  try { window.removeEventListener('keydown', st.onKey, true); } catch (e) { /* */ }
  try { st.bar?.remove(); } catch (e) { /* */ }
  for (const entry of st.spawned) {
    try { G?.cast?.remove?.(entry.npc); } catch (e) { /* */ }
  }
  for (const n of st.held) {
    try { n.hold?.(false); } catch (e) { /* */ }
  }
  try {
    const cam = G?.camRig;
    if (cam) {
      cam._resume = st.prevMode || 'third';
      if (cam.mode === 'shot') cam.clearShot(0.35);
      else if (st.prevMode && cam.mode !== st.prevMode) cam.setMode(st.prevMode, 0.35);
    }
  } catch (e) { /* */ }
  try {
    if (G?.player) {
      if (G.player.state === 'locked' || G.player.state === 'talk') G.player.state = 'walk';
    }
  } catch (e) { /* */ }
  try { G?.ui?.endTalk?.(); } catch (e) { /* */ }
  st.resolve?.({ done: true, completed: st.completed, kind: st.kind, acad: st.acad });
}

export function runCeremony(G, acad = 'college', kind = 'pin') {
  if (ACTIVE) return Promise.resolve({ busy: true });
  ensureCss();
  const A = serviceOf(G);
  const site = siteFor(acad);
  const isBoot = kind === 'boot';

  // Build candidate list from real academy students
  let roster;
  if (isBoot) {
    roster = A.students.filter((x) => x.acad === acad && x.status === 'student' && x.year === 1).slice(0, 10);
    if (!roster.length) roster = A.students.filter((x) => x.acad === acad).slice(0, 8);
  } else {
    roster = A.students.filter((x) => x.acad === acad && Array.isArray(x.ribbons) && x.ribbons.some((rb) => !rb.pinned)).slice(0, 10);
    if (!roster.length) roster = A.students.filter((x) => x.acad === acad && Array.isArray(x.ribbons) && x.ribbons.length).slice(0, 8);
    if (!roster.length) roster = A.students.filter((x) => x.acad === acad).slice(0, 8);
  }

  return new Promise((resolve) => {
    const prevMode = G.camRig?.mode === 'first' ? 'first' : 'third';
    const st = {
      acad, kind, site, roster, idx: 0, completed: 0,
      pov: 'ceremony', prevMode, spawned: [], held: [],
      bar: null, onKey: null, resolve, activeEntry: null,
    };
    ACTIVE = st;

    try {
      // 1. Hold nearby academy drill squads so they don't march through the ceremony
      for (const n of G.cast?.list || []) {
        if (!n || !n.pos) continue;
        if (Math.hypot(n.pos.x - site.cx, n.pos.z - site.dais.z) < 42) {
          try { n.hold?.(true); st.held.push(n); } catch (e) { /* */ }
        }
      }

      // 2. Position player at the reviewing dais facing the formation
      if (G.player?.body?.pos) {
        G.player.body.pos.set(site.dais.x, site.dais.y, site.dais.z);
        if (G.player.body.vel) G.player.body.vel.set(0, 0, 0);
        G.player.yaw = site.dais.yaw;
        G.player.state = 'locked';
      }

      // 3. Spawn formation in two crisp ranks on the parade square
      const perRank = Math.max(1, Math.ceil(roster.length / 2));
      roster.forEach((student, i) => {
        const rank = i < perRank ? 0 : 1;
        const col = rank === 0 ? i : i - perRank;
        const colsInRank = rank === 0 ? Math.min(perRank, roster.length) : roster.length - perRank;
        const x = site.cx + (col - (colsInRank - 1) / 2) * 2.15;
        const z = site.rankZ[rank];
        let npc = null;
        try {
          npc = G.cast?.spawn?.({
            id: 'cerem:' + acad + ':' + kind + ':' + student.id,
            name: student.name,
            title: (student.status === 'veteran' && student.rank ? student.rank : site.title) + ' · ' + site.name,
            role: 'public',
            seed: student.seed || (100 + i),
            look: dressLook(G, student, acad),
            party: 'IND',
            x, y: 0.05, z, yaw: Math.PI,
          });
        } catch (e) { /* */ }
        if (npc) {
          npc.dressLock = true;
          npc.keepDoing = true;
          npc.doing = isBoot ? 'drawn up for Boot Camp graduation' : 'drawn up in ribbon dress';
          npc.hold?.(true);
        }
        st.spawned.push({ student, npc, home: { x, z, yaw: Math.PI } });
      });

      // 4. Camera setup & release pointer lock for clean UI interaction
      G._noMenuOnUnlock = true;
      G.input?.releaseLock?.();
      try { document.exitPointerLock?.(); } catch (e) { /* */ }
      setTimeout(() => { G._noMenuOnUnlock = false; }, 350);
      applyPov(G, st, 'camWide');

      // 5. Build interactive ceremony bar
      const bar = el('div', { id: 'ceremony-bar', role: 'dialog', 'aria-label': isBoot ? 'Boot Camp Graduation Ceremony' : 'Ribbon Pinning Ceremony' });
      const kick = el('div', { class: 'kick' }, site.name + ' · ' + (isBoot ? 'Boot Camp Graduation' : 'Ribbon Pinning Ceremony'));
      const cnt = el('div', { class: 'cnt' });
      const msg = el('div', { class: 'msg' });
      const acts = el('div', { class: 'acts' });

      const pendingCount = () => isBoot
        ? roster.filter((x) => !x.bootGraduated).length
        : roster.filter((x) => Array.isArray(x.ribbons) && x.ribbons.some((rb) => !rb.pinned)).length;

      const updateHdr = (text) => {
        const rem = pendingCount();
        cnt.textContent = isBoot
          ? `Formation: ${roster.length} · Graduated: ${st.completed} · POV: ${st.pov}`
          : `Formation: ${roster.length} · Pending: ${rem} · Pinned: ${st.completed} · POV: ${st.pov}`;
        if (text) msg.textContent = text;
      };

      const returnActive = () => {
        if (st.activeEntry) {
          placeNpc(st.activeEntry.npc, st.activeEntry.home.x, st.activeEntry.home.z, st.activeEntry.home.yaw);
          st.activeEntry = null;
        }
      };

      const doInspect = () => {
        returnActive();
        applyPov(G, st, 'camInspect');
        updateHdr(`You inspect the ${roster.length} ${site.who.toLowerCase()} drawn up in full dress on the ${site.name} parade square. Ranks steady, dress immaculate.`);
        G.ui?.toast?.(`Formation inspected: ${roster.length} ${site.who.toLowerCase()} at attention.`, 3000);
      };

      const doPrimary = () => {
        returnActive();
        if (isBoot) {
          const entry = st.spawned.find((e) => !e.student.bootGraduated) || st.spawned[st.idx % Math.max(1, st.spawned.length)];
          if (!entry) { updateHdr('No recruits in formation.'); return; }
          st.activeEntry = entry;
          st.idx++;
          placeNpc(entry.npc, site.step.x, site.step.z, site.step.yaw);
          if (entry.npc?.onAir) entry.npc.onAir.talk = 2.5;
          entry.student.bootGraduated = G.career?.s?.day || 1;
          entry.student.ribbons ||= [];
          if (!entry.student.ribbons.some((r) => r.id === 'boot')) {
            entry.student.ribbons.push({ id: 'boot', why: 'Boot Camp Graduation', day: G.career?.s?.day || 1, pinned: true, pinnedBy: G.seed?.you?.name || 'you', pinnedDay: G.career?.s?.day || 1 });
          }
          st.completed++;
          try { G.career?.log?.('Conferred Boot Camp Graduation on ' + entry.student.name + ' at the ' + site.name + '.', 'town'); } catch (e) { /* */ }
          applyPov(G, st, 'camClose');
          updateHdr(`${site.title} ${entry.student.name} steps forward, takes the oath, and receives Boot Camp Graduation.`);
          G.ui?.toast?.('Boot Camp Graduation conferred on ' + entry.student.name + '.', 'gold', 3500);
        } else {
          const entry = st.spawned.find((e) => Array.isArray(e.student.ribbons) && e.student.ribbons.some((rb) => !rb.pinned));
          if (!entry) {
            updateHdr('Every earned ribbon in this formation has been pinned. Dismiss the formation when ready.');
            G.ui?.toast?.('All earned ribbons in formation have been pinned.', 3000);
            return;
          }
          st.activeEntry = entry;
          placeNpc(entry.npc, site.step.x, site.step.z, site.step.yaw);
          if (entry.npc?.onAir) entry.npc.onAir.talk = 2.5;
          const toPin = entry.student.ribbons.filter((rb) => !rb.pinned);
          const names = toPin.map((rb) => ribbonName(rb.id)).join(', ');
          // Pin via official pinRibbon when authorized, and guarantee persistence when presiding
          const ok = pinRibbon(G, entry.student.id);
          if (!ok) {
            for (const rb of toPin) {
              rb.pinned = true;
              rb.pinnedBy = G.seed?.you?.name || 'you';
              rb.pinnedDay = G.career?.s?.day || 1;
            }
            A.pinned ||= [];
            A.pinned.push({ id: entry.student.id, day: G.career?.s?.day || 1 });
            try { G.career?.log?.('Pinned ' + names + ' on ' + entry.student.name + ' at the ' + site.name + '.', 'town'); } catch (e) { /* */ }
          }
          st.completed++;
          applyPov(G, st, 'camClose');
          updateHdr(`${site.title} ${entry.student.name} steps forward and salutes. You pin ${names} to their tunic.`);
          G.ui?.toast?.('Pinned ' + names + ' on ' + entry.student.name + '.', 'gold', 3500);
        }
      };

      const doSalute = () => {
        returnActive();
        applyPov(G, st, 'camWide');
        for (const e of st.spawned) { if (e.npc?.onAir) e.npc.onAir.talk = 1.6; }
        updateHdr(`Present arms! The entire ${site.name} formation renders a crisp ceremonial salute.`);
        G.ui?.toast?.('Ceremonial salute rendered across the parade square.', 2800);
      };

      const doPov = () => {
        const order = ['ceremony', 'first', 'third'];
        st.pov = order[(order.indexOf(st.pov) + 1) % order.length];
        applyPov(G, st, st.activeEntry ? 'camClose' : 'camWide');
        updateHdr();
      };

      const doLeave = () => {
        if (st.completed > 0) {
          G.ui?.toast?.(isBoot ? `Boot Camp Graduation concluded (${st.completed} conferred).` : `Pinning ceremony concluded (${st.completed} pinned).`, 3500);
        }
        stopCeremony(G);
      };

      const btnInspect = el('button', { type: 'button', onclick: doInspect }, 'Inspect Formation');
      const btnPrimary = el('button', { type: 'button', class: 'primary', onclick: doPrimary }, isBoot ? 'Confer Boot Graduation (E)' : 'Pin Ribbon (E)');
      const btnSalute = el('button', { type: 'button', onclick: doSalute }, 'Salute');
      const btnPov = el('button', { type: 'button', onclick: doPov }, 'POV (V)');
      const btnLeave = el('button', { type: 'button', onclick: doLeave }, 'Dismiss Formation (Esc)');

      acts.append(btnInspect, btnPrimary, btnSalute, btnPov, btnLeave);
      bar.append(el('div', { class: 'hdr' }, kick, cnt), msg, acts);
      (document.getElementById('app') || document.body).append(bar);
      st.bar = bar;

      st.onKey = (e) => {
        if (!ACTIVE) return;
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); doLeave(); }
        else if (e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); doPrimary(); }
        else if (e.code === 'KeyV') { e.preventDefault(); e.stopPropagation(); doPov(); }
      };
      window.addEventListener('keydown', st.onKey, true);

      updateHdr(isBoot
        ? `The graduating class of ${roster.length} recruits stands at attention on the ${site.name} parade square. Press E or click Confer Boot Graduation to pass them out.`
        : `The ${site.who.toLowerCase()} are drawn up in ribbon dress on the ${site.name} parade square. Press E or click Pin Ribbon to step the next recipient forward.`);
    } catch (e) {
      console.warn('ribbonceremony', e);
      stopCeremony(G);
    }
  });
}
