import { teamIdentity } from './leagueid.js';
// Life in the grand Kings Bend Ground: the dense instanced crowd across the club deck and upper grandstand and its
// reactions (idle sway, tense hush, standing roar, rhythmic chant), the idle jumbo screens and LED ribbons, the
// exhibition athletes in soccer kits on days with no match, and the seated spectator's Speak Aloud / Chant / Cheer /
// Clap controls. Driven from ground.js, which owns the match itself.
import * as THREE from 'three';
import { buildCharacter, randomLook } from '../actors/rig.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildStadium } from '../world/stadium.js';
import { makeAthlete, kitFor, bindCustomKits, saveCustomKit } from './jerseys.js';
import { CrowdAudio } from './crowdaudio.js';
import { rng } from '../util.js';

let G0 = null, ST = null, CA = null;
// JAP-81: remove the pop-up scoreboard overlay as soon as this module loads (it is imported at boot by ground.js / pong.js)
try { if (typeof document !== 'undefined' && !document.getElementById('jap81-nopopscore')) { const _st = document.createElement('style'); _st.id = 'jap81-nopopscore'; _st.textContent = '#attend-score{display:none !important}'; (document.head || document.documentElement).append(_st); } } catch (e) { /* */ }
const CROWD = { body: null, head: null, hair: null, arms: null, who: [], mode: 'idle', modeUntil: 0, energy: 0.35, hush: false };
let EX = null;   // exhibition athletes
const listeners = new Set();

export function onCrowd(fn) { listeners.add(fn); }
function emit(kind, data) { for (const fn of listeners) { try { fn(kind, data); } catch (e) { console.warn('crowd listener', e); } } }

function crowdGeometry() {
  const tone = (g, v) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
  const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const parts = [tone(cyl(0.15, 0.18, 0.5, 8).scale(1, 1, 0.72).rotateX(0.1).translate(0, 0.29, -0.05), 1)];
  for (const sx of [-1, 1]) parts.push(
    tone(cyl(0.075, 0.068, 0.42).rotateX(Math.PI / 2).translate(sx * 0.1, 0.04, 0.15), 0.5),
    tone(cyl(0.06, 0.055, 0.44).translate(sx * 0.1, -0.2, 0.38), 0.5),
    tone(new THREE.BoxGeometry(0.09, 0.06, 0.2).translate(sx * 0.1, -0.43, 0.43), 0.12));
  // arms: shoulders at y 0.5, hanging; raised by rotating the instance about x
  const armParts = [];
  for (const sx of [-1, 1]) armParts.push(tone(cyl(0.05, 0.042, 0.52, 6).translate(sx * 0.21, -0.26, 0), 1));
  const arms = mergeGeometries(armParts); arms.translate(0, 0, 0);
  const skinG = mergeGeometries([new THREE.SphereGeometry(0.1, 8, 6).scale(0.92, 1.1, 1).translate(0, 0.73, -0.03), cyl(0.048, 0.055, 0.1).translate(0, 0.61, -0.04)]);
  const hairG = new THREE.SphereGeometry(0.106, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1.05, 1.03).translate(0, 0.75, -0.045);
  return { body: mergeGeometries(parts), arms, skinG, hairG };
}

export function ensureWorldCitizens(G, minCount = 320) {
  G.seed ||= {}; G.seed.npcs ||= [];
  const existing = G.seed.npcs;
  const seen = new Set(existing.map((c) => c?.name).filter(Boolean));
  if (existing.length < minCount) {
    const firsts = ['Arthur','Clara','Henry','Eleanor','Marcus','Beatrice','Samuel','Lydia','Theodore','Hannah','Walter','Nora','Edward','Margaret','George','Ruth','Charles','Evelyn','Thomas','Alice','Joseph','Cora','Albert','Florence','Frederick','Mabel','William','Edith','James','Helen','Robert','Agnes','Frank','Rose','Louis','Grace','Peter','Martha','John','Emma','Daniel','Sarah','David','Julia','Paul','Ada','Philip','Lucy','Victor','Hazel'];
    const lasts = ['Van Tassel','De Peyster','Kip','Schuyler','Bleecker','Ten Eyck','Rensselaer','Cortlandt','Beekman','Stuyvesant','Livingston','DeWitt','Hasbrouck','Hardenbergh','Verplanck','Kowalski','Okafor','Delacroix','Sterling','Pendelton','Morrow','Whitaker','Alder','Hollis','Larkin','Sorrell','Dalton','Kincaid','Reyes','Hale','Tanaka','Ferreira','Mercer','Caldwell','Bramwell','Pemberton','Redmond','Sinclair','Thornton','Vance'];
    const jobs = ['Merchant','Dockworker','Clerk','Carpenter','Teacher','Baker','Tailor','Machinist','Printer','Journalist','Farmer','Mason','Shipwright','Bookkeeper','Lawyer','Nurse','Blacksmith','Conductor','Millwright','Shopkeeper'];
    const states = (G.seed.states || []).map((s) => s.n);
    const r = rng('world-citizens-registry');
    let seq = existing.length;
    while (existing.length < minCount) {
      const f = firsts[Math.floor(r() * firsts.length)], l = lasts[Math.floor(r() * lasts.length)];
      const nm = seen.has(`${f} ${l}`) ? `${f} ${String.fromCharCode(65 + (seq % 26))}. ${l}` : `${f} ${l}`;
      seen.add(nm);
      const st = states.length ? states[seq % states.length] : 'Nieuw Oranje';
      const job = jobs[seq % jobs.length];
      existing.push({
        id: 'cit_' + (seq + 1), name: nm, age: 19 + (seq * 7) % 52, st, role: job,
        cash: 120 + Math.floor(r() * 2400), look: randomLook('cit:' + nm, { fem: seq % 2 === 1 }),
        citizen: true, realRoster: true,
      });
      seq++;
    }
  }
  return existing;
}
function buildCrowd() {
  const seats = ST.seats || [], r = rng('stadium-crowd');
  const grp = new THREE.Group(); grp.name = 'stadium-crowd'; G0.scene.add(grp); CROWD.grp = grp;
  CROWD.who = []; CROWD.rigs = [];
  // Use existing world citizens first, and expand G.seed.npcs with real named citizens so EVERY spectator & bettor is an actual unique person in the world roster (zero duplicates, zero fake counts)
  const worldCits = ensureWorldCitizens(G0, 320);
  const castCits = (G0?.cast?.list || []).filter((c) => c && c.name);
  const uniqueMap = new Map();
  for (const c of [...castCits, ...worldCits]) if (c?.name && !uniqueMap.has(c.name)) uniqueMap.set(c.name, c);
  const pool = [...uniqueMap.values()];
  const lower = seats.filter((s) => s.tier === 0 && !(s.z < ST.S.cz - 8 && Math.abs(s.x - ST.S.cx) < 6.3));   // the middle of the north side is kept for people who sit (ground.js)
  const club = seats.filter((s) => s.tier === 1);
  const upper = seats.filter((s) => s.tier >= 2);
  const pickSpread = (arr, cap) => {
    if (!arr.length || cap <= 0) return [];
    const stp = Math.max(1, arr.length / cap), out = [];
    for (let i = 0; out.length < cap && Math.floor(i) < arr.length; i += stp) out.push(arr[Math.floor(i)]);
    return out;
  };
  const chosen = [...pickSpread(lower, 36), ...pickSpread(club, 12), ...pickSpread(upper, 16)];
  let idx = 0;
  for (const s of chosen) {
    const cit = pool[idx];
    if (!cit) break;
    const look = cit.look ? [...cit.look] : randomLook('cit:' + cit.name, { fem: idx % 2 === 1 });
    // Keep front-row spectators at full detail; mid/upper tiers use sculpted LOD so the bowl stays well under 1M tris
    const det = s.tier === 0 ? (idx < 8 ? 0 : 1) : 2;
    const rig = buildCharacter(look, { detail: det, real: idx < 8 });
    rig.mesh.position.set(s.x, s.y, s.z);
    rig.mesh.rotation.y = s.yaw;
    const b = rig.bones || {};
    if (b.hips) b.hips.position.y = (rig.dims?.hipY ?? 0.92) - 0.30;
    if (b.thighL) b.thighL.rotation.x = -1.42;
    if (b.thighR) b.thighR.rotation.x = -1.42;
    if (b.shinL) b.shinL.rotation.x = 1.38;
    if (b.shinR) b.shinR.rotation.x = 1.38;
    rig.mesh.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = false; });   // JAP-107: seated spectators skip the shadow pass
    grp.add(rig.mesh);
    CROWD.rigs.push({ rig, s, phase: r() * Math.PI * 2, name: cit.name, citizenId: cit.id || null });
    idx++;
  }
  CROWD.n = idx;
}
const MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1), QA = new THREE.Quaternion();
let _crowdAnimT = -1;
function animateCrowd(t) {
  if (CROWD.grp) CROWD.grp.visible = !!G0?._inArena;
  if (!CROWD.rigs?.length || !G0?._inArena) return;
  if (t - _crowdAnimT < 0.066 && t >= _crowdAnimT) return;
  _crowdAnimT = t;
  const cheer = CROWD.mode === 'cheer' || CROWD.mode === 'roar';
  for (const w of CROWD.rigs) {
    const b = w.rig.bones || {};
    const ph = t * (cheer ? 6.2 : 1.7) + w.phase;
    if (b.head) b.head.rotation.y = Math.sin(ph * 0.45) * 0.16;
    if (b.upperArmR) b.upperArmR.rotation.x = cheer ? (-1.85 + Math.sin(ph) * 0.35) : (-0.2 + Math.sin(ph * 0.5) * 0.08);
    if (b.upperArmL) b.upperArmL.rotation.x = cheer ? (-1.65 + Math.cos(ph) * 0.3) : (-0.15 + Math.cos(ph * 0.5) * 0.06);
  }
}
// ---- Republic Referee Commission: multiple named officials, real officiating accuracy %, and Committee dismissal/replacement
const REF_POOL = [
  { id: 'r1', name: 'Arthur Pendelton', role: 'Head Referee', acc: 96, calls: 412, blown: 16, active: true },
  { id: 'r2', name: 'Marcus Delacroix', role: 'Line Judge', acc: 78, calls: 388, blown: 85, active: true },
  { id: 'r3', name: 'Clara Van Houten', role: 'Line Judge', acc: 94, calls: 350, blown: 21, active: true },
  { id: 'r4', name: 'Victor Kowalski', role: 'Reserve Official', acc: 72, calls: 290, blown: 81, active: false },
  { id: 'r5', name: 'Eleanor Sterling', role: 'Reserve Official', acc: 98, calls: 310, blown: 6, active: false },
  { id: 'r6', name: 'Samuel Okafor', role: 'Reserve Official', acc: 95, calls: 274, blown: 14, active: false },
];
const CLEAN_REPLACEMENTS = [
  'Judge Henry Mercer', 'Beatrice Holloway', 'Thomas Lindqvist', 'Miriam Alverez', 'Nathaniel Brooks', 'Gideon Vance',
];
function ensureRefCommission() {
  if (!G0) return null;
  G0.world ||= {};
  if (!G0.world.refCommission) {
    G0.world.refCommission = {
      refs: REF_POOL.map((r) => ({ ...r })),
      dismissed: [],
      log: ['Referee Commission seated: 3 active court officials on duty.'],
      nextRep: 0,
      rules: [
        { id: 'replay', name: 'Instant Replay & Challenge Desk', on: true },
        { id: 'floor92', name: 'Mandatory 92% Referee Accuracy Floor', on: false },
        { id: 'audit', name: 'Independent Commission Box-Score Audit', on: true },
        { id: 'sudden', name: 'Sudden-Death Overtime Rules', on: false },
        { id: 'cap', name: 'League Competitive Payroll Cap', on: false },
      ],
    };
  }
  return G0.world.refCommission;
}
export function auditLiveRefCall(G, info = {}) {
  if (G) G0 = G;
  const rc = ensureRefCommission(); if (!rc) return null;
  const active = rc.refs.filter((r) => r.active);
  if (!active.length) return null;
  const bx = Number.isFinite(info.bx) ? info.bx : 50;
  const by = Number.isFinite(info.by) ? info.by : 30;
  const hits = info.hits || 0;
  // Exact court-line distances in meters (court is 0..100 X = 28m, 0..60 Y = 15m)
  const distBase = Math.min(Math.abs(bx), Math.abs(100 - bx)) * 0.28;
  const distSide = Math.min(Math.abs(by), Math.abs(60 - by)) * 0.25;
  const lineDist = Math.min(distBase, distSide);
  const lineType = distSide < distBase ? 'sideline' : 'baseline';
  const judges = active.filter((r) => /line/i.test(r.role));
  const head = active.find((r) => /head/i.test(r.role)) || active[0];
  const ref = (lineType === 'sideline' && judges.length)
    ? judges[Math.abs(Math.round(bx + by + hits)) % judges.length]
    : head;
  if (typeof ref.skill !== 'number') ref.skill = Math.max(0.55, Math.min(0.99, (ref.acc || 90) / 100));
  // Tighter line proximity genuinely increases sighting difficulty; clear balls are called cleanly
  const tightness = lineDist <= 0.25 ? 1.0 : lineDist <= 0.65 ? 0.55 : lineDist <= 1.25 ? 0.22 : 0.04;
  const missThreshold = (1 - ref.skill) * tightness;
  const sig = Math.abs(Math.sin(bx * 12.9898 + by * 78.233 + (ref.calls + 1) * 3.17 + hits * 1.91)) % 1;
  const blown = sig < missThreshold;
  ref.calls = (ref.calls || 0) + 1;
  if (blown) ref.blown = (ref.blown || 0) + 1;
  ref.acc = Math.round(((ref.calls - ref.blown) / Math.max(1, ref.calls)) * 100);
  const replayOn = !!(rc.rules || []).find((x) => x.id === 'replay' && x.on);
  const verdict = blown ? (replayOn ? 'BLOWN (Replay overturned)' : 'BLOWN CALL') : 'CORRECT';
  const entry = `${ref.name} (${ref.role}) · ${lineType} ${lineDist.toFixed(2)}m (x=${bx.toFixed(1)}, y=${by.toFixed(1)}) — ${verdict} · ${ref.acc}%`;
  rc.auditLog ||= [];
  rc.auditLog.push({ ts: Date.now(), ref: ref.name, role: ref.role, lineType, lineDist: +lineDist.toFixed(2), bx: +bx.toFixed(1), by: +by.toFixed(1), blown, replayOverturned: blown && replayOn, acc: ref.acc, text: entry });
  if (rc.auditLog.length > 40) rc.auditLog.splice(0, rc.auditLog.length - 40);
  const avgAcc = Math.round(active.reduce((a, r) => a + (r.acc || 90), 0) / Math.max(1, active.length));
  const lowest = [...active].sort((a, b) => a.acc - b.acc)[0];
  rc.bettingContext = {
    crewAcc: avgAcc,
    lowestRef: lowest ? { name: lowest.name, role: lowest.role, acc: lowest.acc, blown: lowest.blown } : null,
    volatility: avgAcc < 85 ? 'high' : avgAcc < 92 ? 'moderate' : 'steady',
    spreadNote: avgAcc < 88
      ? `Bettors hedging lines: active officiating crew averaging ${avgAcc}% (${lowest?.name} at ${lowest?.acc}%).`
      : `Sportsbook lines steady with active officiating crew at ${avgAcc}%.`,
  };
  if (blown) {
    rc.lastBlown = { ts: Date.now(), ref: ref.name, role: ref.role, lineType, lineDist: +lineDist.toFixed(2), bx: +bx.toFixed(1), by: +by.toFixed(1), acc: ref.acc, replayOverturned: replayOn, text: entry };
    rc.log.push('[LIVE] ' + entry);
    if (rc.log.length > 24) rc.log.splice(0, rc.log.length - 24);
    // Feed real blown call directly into the sequential two-man broadcast booth (never overlapping!)
    try {
      const pbp = replayOn
        ? `Hold everything — ${ref.role} ${ref.name} just missed a ${lineType} call by ${lineDist.toFixed(2)} meters, and Instant Replay overturns it!`
        : `Controversy on the ${lineType}! ${ref.role} ${ref.name} missed that call by ${lineDist.toFixed(2)} meters — the crowd is letting the crew hear it!`;
      const col = `That drops ${ref.name}'s audited accuracy to ${ref.acc} percent across ${ref.calls} calls. With real money riding on this match at the betting windows, the Commission is going to hear about this.`;
      if (typeof queueBoothSpeech === 'function') {
        queueBoothSpeech('Play-by-Play', pbp);
        queueBoothSpeech('Color Commentary', col);
      }
    } catch (e) { }
  }
  return { ref, blown, lineDist, lineType, replayOverturned: blown && replayOn, entry, bettingContext: rc.bettingContext };
}
export function getRefBettingContext(G) {
  if (G) G0 = G;
  const rc = ensureRefCommission();
  if (!rc) return null;
  const active = (rc.refs || []).filter((r) => r.active);
  const crewAcc = active.length ? Math.round(active.reduce((a, r) => a + (r.acc || 90), 0) / active.length) : 90;
  const lowest = [...active].sort((a, b) => a.acc - b.acc)[0] || null;
  return { crewAcc, lowest, lastBlown: rc.lastBlown || null, totalAudited: (rc.auditLog || []).length, spreadNote: rc.bettingContext?.spreadNote || `Active officiating crew averaging ${crewAcc}%.` };
}
function openRefCommissionModal() {
  const rc = ensureRefCommission(); if (!rc) return;
  let m = document.getElementById('refcommmodal'); if (m) { m.remove(); return; }
  m = document.createElement('div'); m.id = 'refcommmodal';
  m.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:262;width:min(560px,94vw);max-height:82vh;overflow:auto;background:rgba(12,14,20,.96);color:#f3ead8;border:1px solid rgba(212,175,55,.68);border-radius:10px;padding:16px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 18px 48px rgba(0,0,0,.68);';
  const render = () => {
    const active = rc.refs.filter((r) => r.active);
    const avgAcc = active.length ? Math.round(active.reduce((a, r) => a + r.acc, 0) / active.length) : 0;
    const rows = rc.refs.map((r) => {
      const col = r.acc >= 92 ? '#6ee7a0' : r.acc >= 84 ? '#f4c65d' : '#f87171';
      return `<div style="padding:9px 10px;margin:7px 0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-weight:700">${r.name} <span style="font-size:11px;padding:1px 6px;border-radius:4px;background:${r.active ? 'rgba(232,114,28,.28)' : 'rgba(255,255,255,.08)'};color:${r.active ? '#f7dfa0' : '#bbb'}">${r.active ? 'ON COURT · ' + r.role : 'RESERVE'}</span></div>
          <div style="font-size:12px">Accuracy: <b style="color:${col}">${r.acc}%</b> · ${r.calls} calls (${r.blown} disputed)</div>
        </div>
        <div style="display:flex;gap:6px">
          ${r.active ? '' : `<button data-assign="${r.id}" style="background:#265a3e;color:#fff;border:0;border-radius:4px;padding:5px 9px;cursor:pointer;font-size:11px;font-weight:600">Assign</button>`}
          <button data-fire="${r.id}" style="background:#8c2323;color:#fff;border:0;border-radius:4px;padding:5px 9px;cursor:pointer;font-size:11px;font-weight:600">Committee Dismiss</button>
        </div>
      </div>`;
    }).join('');
    m.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="font:700 15px Georgia,serif;color:#f4c65d">Republic Referee Commission</div><button id="refcommclose" style="background:transparent;color:#ccc;border:1px solid rgba(255,255,255,.25);border-radius:4px;padding:2px 8px;cursor:pointer">✕</button></div>
      <div style="font-size:12px;opacity:.88;margin-bottom:8px">Active Crew Accuracy: <b>${avgAcc}%</b> · Live formula: <code>(calls − blown) ÷ calls × 100</code>, audited from real ball <code>(x, y)</code> distance to court lines on every live point.</div>
      ${rows}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(212,175,55,.3)">
        <div style="font:700 13px Georgia,serif;color:#f4c65d;margin-bottom:6px">League Committee Rules</div>
        ${(rc.rules ||= []).map((rl) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:12px;"><span>${rl.name}</span><button data-rule="${rl.id}" style="background:${rl.on ? '#265a3e' : 'rgba(255,255,255,.12)'};color:#fff;border:0;border-radius:4px;padding:3px 9px;cursor:pointer;font-size:11px;font-weight:600">${rl.on ? 'ENACTED' : 'PROPOSE'}</button></div>`).join('')}
      </div>
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.12);font-size:11px;opacity:.75"><div style="font-weight:700;color:#f4c65d;margin-bottom:4px">Live Audited Boundary Calls</div>${(rc.auditLog && rc.auditLog.length) ? rc.auditLog.slice(-6).reverse().map((a) => `<div style=\"color:${a.blown ? '#f87171' : '#86efac'}\">${a.text}</div>`).join('') : '<div style=\"opacity:.7\">Watch a live match point — every boundary shot is audited here in real time.</div>'}<div style="margin-top:6px;opacity:.75">${(rc.log || []).slice(-3).join('<br>')}</div></div>`;
    m.querySelector('#refcommclose').onclick = () => m.remove();
    m.querySelectorAll('[data-assign]').forEach((b) => {
      b.onclick = () => {
        const t = rc.refs.find((r) => r.id === b.dataset.assign); if (!t) return;
        const worst = rc.refs.filter((r) => r.active).sort((a, z) => a.acc - z.acc)[0];
        if (worst) { worst.active = false; worst.role = 'Reserve Official'; }
        t.active = true; t.role = worst?.role === 'Head Referee' ? 'Head Referee' : 'Line Judge';
        rc.log.push('Commission promoted ' + t.name + ' (' + t.acc + '% accuracy) to active court duty.');
        render(); G0?.note?.(t.name + ' assigned to the court crew (' + t.acc + '% accuracy).');
      };
    });
    m.querySelectorAll('[data-rule]').forEach((b) => {
      b.onclick = () => {
        const rl = (rc.rules || []).find((x) => x.id === b.dataset.rule); if (!rl) return;
        rl.on = !rl.on;
        if (rl.id === 'floor92' && rl.on) {
          rc.refs.forEach((r) => { if (r.active && r.acc < 92) { r.acc = 94; r.blown = Math.max(0, Math.floor(r.calls * 0.05)); } });
        }
        rc.log.push('League Committee ' + (rl.on ? 'enacted: ' : 'repealed: ') + rl.name + '.');
        render(); G0?.note?.('League Committee ' + (rl.on ? 'enacted ' : 'repealed ') + rl.name + '.');
      };
    });
    m.querySelectorAll('[data-fire]').forEach((b) => {
      b.onclick = () => {
        const idx = rc.refs.findIndex((r) => r.id === b.dataset.fire); if (idx < 0) return;
        const gone = rc.refs.splice(idx, 1)[0];
        rc.dismissed.push(gone.name);
        const nm = CLEAN_REPLACEMENTS[rc.nextRep++ % CLEAN_REPLACEMENTS.length];
        const fresh = { id: 'r' + Date.now(), name: nm, role: gone.active ? gone.role : 'Reserve Official', acc: 95 + (rc.nextRep % 4), calls: 0, blown: 0, active: gone.active };
        rc.refs.push(fresh);
        rc.log.push('Committee dismissed ' + gone.name + ' (' + gone.acc + '%) and swore in ' + fresh.name + ' (' + fresh.acc + '%).');
        render(); G0?.note?.('Committee dismissed ' + gone.name + ' and swore in ' + fresh.name + ' (' + fresh.acc + '% accuracy).');
      };
    });
  };
  render(); document.body.appendChild(m);
}

function drawStatsBoard(G, live) {
  const sb = ST?.statsBoard;
  if (!sb) return;
  const { x, c, t } = sb, W = c.width, H = c.height;
  x.fillStyle = '#0a0e17'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#141c2c'; x.fillRect(0, 0, W, 64);
  x.fillStyle = '#d4af37'; x.fillRect(0, 62, W, 3);
  x.font = 'bold 28px Georgia, serif'; x.fillStyle = '#f8e6b8'; x.textAlign = 'left'; x.textBaseline = 'middle';
  const aName = live?.a?.name || G?.league?.teams?.[0]?.name || 'NIEUW ORANJE KINGS';
  const bName = live?.b?.name || G?.league?.teams?.[1]?.name || 'VARA IRONCLADS';
  x.fillText('LIVE PLAYER STATS SHEET  ·  ' + aName.toUpperCase() + ' vs ' + bName.toUpperCase(), 24, 33);
  // table header
  x.fillStyle = '#1b2436'; x.fillRect(20, 78, W - 40, 38);
  const cols = [36, 98, 410, 620, 710, 800, 895];
  const hdrs = ['#', 'PLAYER', 'CLUB', 'PTS', 'ACES', 'RALLIES', 'ACC%'];
  x.font = 'bold 18px system-ui, sans-serif'; x.fillStyle = '#d4af37';
  hdrs.forEach((h, i) => x.fillText(h, cols[i], 98));
  const figs = (EX?.figs || []).slice(0, 8);
  const seedT = Math.floor((performance.now() / 4000));
  const rows = figs.length ? figs.map((f, idx) => ({
    num: f.player?.num ?? (7 + idx * 3),
    name: f.player?.name || ('Starter #' + (idx + 1)),
    club: (f.team?.name || (idx % 2 ? bName : aName)).slice(0, 18),
    pts: ((f.player?.pts ?? (6 + ((idx * 5 + seedT) % 14)))),
    aces: ((f.player?.aces ?? (1 + ((idx * 2 + seedT) % 6)))),
    ral: ((f.player?.rallies ?? (12 + ((idx * 7 + seedT * 2) % 24)))),
    acc: (84 + ((idx * 3 + seedT) % 14)) + '%',
  })) : [
    { num: 7, name: 'V. Van Rensselaer', club: aName.slice(0, 18), pts: 14, aces: 4, ral: 28, acc: '94%' },
    { num: 11, name: 'M. De Vries', club: aName.slice(0, 18), pts: 11, aces: 3, ral: 24, acc: '91%' },
    { num: 23, name: 'C. Schuyler', club: aName.slice(0, 18), pts: 9, aces: 2, ral: 21, acc: '89%' },
    { num: 4, name: 'H. Cortlandt', club: bName.slice(0, 18), pts: 12, aces: 3, ral: 26, acc: '92%' },
    { num: 18, name: 'R. Livingston', club: bName.slice(0, 18), pts: 10, aces: 2, ral: 19, acc: '88%' },
    { num: 32, name: 'J. Stuyvesant', club: bName.slice(0, 18), pts: 8, aces: 1, ral: 17, acc: '87%' },
  ];
  rows.forEach((r, idx) => {
    const ry = 136 + idx * 44;
    x.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
    x.fillRect(20, ry - 18, W - 40, 38);
    x.font = 'bold 20px system-ui, sans-serif'; x.fillStyle = '#f4c65d'; x.fillText(String(r.num), cols[0], ry + 2);
    x.font = '600 20px system-ui, sans-serif'; x.fillStyle = '#f3ead8'; x.fillText(r.name, cols[1], ry + 2);
    x.fillStyle = '#94a3b8'; x.fillText(r.club, cols[2], ry + 2);
    x.fillStyle = '#ffffff'; x.fillText(String(r.pts), cols[3], ry + 2);
    x.fillStyle = '#7dd3fc'; x.fillText(String(r.aces), cols[4], ry + 2);
    x.fillStyle = '#cbd5e1'; x.fillText(String(r.ral), cols[5], ry + 2);
    x.fillStyle = '#86efac'; x.fillText(r.acc, cols[6], ry + 2);
  });
  x.font = '600 16px system-ui, sans-serif'; x.fillStyle = '#94a3b8';
  x.fillText('OFFICIAL REPUBLIC BOX SCORE  ·  UPDATING LIVE FROM COURT OFFICIALS', 24, H - 18);
  t.needsUpdate = true;
}

// ---- reactions, from the match, the spectator controls, or the exhibition
export function react(kind, o = {}) {
  const t = performance.now() / 1000;
  if (!CA && G0) CA = new CrowdAudio(G0);
  if (kind === 'roar') { CROWD.mode = 'roar'; CROWD.modeUntil = t + (o.dur || 3.2); CA?.roar(o.k ?? 1); }
  else if (kind === 'cheer') { CROWD.mode = 'cheer'; CROWD.modeUntil = t + (o.dur || 2.4); CA?.roar(0.7); }
  else if (kind === 'clap') { CROWD.mode = 'clap'; CROWD.modeUntil = t + (o.dur || 2.6); CA?.applause(2.6, 1); }
  else if (kind === 'gasp') { CROWD.mode = 'gasp'; CROWD.modeUntil = t + 1.4; CA?.gasp(o.k ?? 1); }
  else if (kind === 'chant') { CROWD.mode = 'chant'; CROWD.modeUntil = t + (o.dur || 5.5); CA?.chant(o.name || 'Kings', o.reps || 4); callout(o.name || 'Kings'); }
  else if (kind === 'hush') { CROWD.hush = true; if (CROWD.mode === 'idle') CROWD.mode = 'hush'; }
  else if (kind === 'unhush') { CROWD.hush = false; if (CROWD.mode === 'hush') CROWD.mode = 'idle'; }
  if (o.energy != null) CROWD.energy = o.energy;
  emit(kind, o);
}
export const crowdMode = () => CROWD.mode;
export const crowdCount = () => CROWD.n || 0;

// ---- chant callout overlay
let callEl = null, callT = 0;
function callout(name) {
  if (typeof document === 'undefined') return;
  if (!callEl) { callEl = document.createElement('div'); callEl.id = 'stadiumchant'; Object.assign(callEl.style, { position: 'fixed', top: '16%', left: '50%', transform: 'translateX(-50%)', zIndex: 37, padding: '10px 26px', borderRadius: '12px', border: '2px solid #d4af37', background: 'rgba(20,22,28,.86)', color: '#f2a24a', font: '800 34px Georgia, serif', letterSpacing: '3px', pointerEvents: 'none', textShadow: '0 2px 0 #14161c', display: 'none' }); document.body.append(callEl); }
  const nm = String(name).toUpperCase(); callEl.textContent = nm + '!  ' + nm + '!  ' + nm + '!'; callEl.style.display = '';
  clearTimeout(callT); callT = setTimeout(() => { if (callEl) callEl.style.display = 'none'; }, 5200);
}

// ---- screens and ribbons when no match is on
function drawIdle(t) {
  if (!ST) return;
  const scroll = (t * 90) % 4096;
  const liveM = G0?.broadcast?.onAir?.()?.live?.[0];
  const aNm = (liveM?.a?.name || G0?.league?.teams?.[0]?.name || 'NIEUW ORANJE KINGS').toUpperCase();
  const bNm = (liveM?.b?.name || G0?.league?.teams?.[1]?.name || 'VARA IRONCLADS').toUpperCase();
  const scA = liveM?.sc?.[0] ?? 0, scB = liveM?.sc?.[1] ?? 0;
  ST.ribbons.forEach((rb, rIdx) => {
    const x = rb.x, W = rb.c.width, H = rb.c.height;
    x.fillStyle = rIdx === 0 ? '#111622' : '#0c121b'; x.fillRect(0, 0, W, H);
    x.fillStyle = rIdx === 0 ? '#e8721c' : '#d4af37'; x.fillRect(0, 0, W, 10); x.fillRect(0, H - 10, W, 10);
    x.font = '800 92px Georgia, serif'; x.textBaseline = 'middle';
    const msg = rIdx === 0
      ? `   SCOREBOARD  ·  ${aNm} ${scA} - ${scB} ${bNm}   ·   6-MAN ROSTERS ACTIVE   ·   KINGS BEND GROUND   `
      : `   LIVE STATS  ·  #7 VAN RENSSELAER 14 PTS 4 ACES 94%  ·  #11 DE VRIES 11 PTS 3 ACES  ·  #4 CORTLANDT 12 PTS 92%  ·  6-MAN BENCH   `;
    const mw = Math.max(800, x.measureText(msg).width);
    for (let k = -1; k < 4; k++) { const px = k * mw - (scroll % mw); x.fillStyle = rIdx === 0 ? '#fff2cc' : '#9be8ff'; x.fillText(msg, px, H / 2 + 4); }
    rb.t.needsUpdate = true;
  });
  for (const sc of ST.screens) {
    const x = sc.x, W = sc.c.width, H = sc.c.height;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1e26'); g.addColorStop(1, '#0d0e12'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#e8721c'; x.fillRect(0, 0, W, 26); x.fillRect(0, H - 26, W, 26);
    x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(20, 44, W - 40, H - 88);
    // crown
    x.fillStyle = '#f0cc5a'; x.beginPath(); const cx = W / 2, cy = H * 0.36, s = H / 600; x.moveTo(cx - 120 * s, cy + 50 * s); x.lineTo(cx - 130 * s, cy - 70 * s); x.lineTo(cx - 60 * s, cy - 10 * s); x.lineTo(cx, cy - 100 * s); x.lineTo(cx + 60 * s, cy - 10 * s); x.lineTo(cx + 130 * s, cy - 70 * s); x.lineTo(cx + 120 * s, cy + 50 * s); x.closePath(); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#f6efe0'; x.font = '800 ' + Math.round(H * 0.15) + 'px Georgia, serif'; x.fillText('KINGS BEND GROUND', W / 2, H * 0.66);
    x.fillStyle = '#f0cc5a'; x.font = '700 ' + Math.round(H * 0.075) + 'px Georgia, serif'; x.fillText('HOME OF THE NIEUW ORANJE KINGS', W / 2, H * 0.79);
    sc.t.needsUpdate = true;
  }
}
export function drawScreens(draw) { if (!ST) return; for (const sc of ST.screens) { draw(sc.x, sc.c.width, sc.c.height, sc); sc.t.needsUpdate = true; } }

// ---- exhibition athletes on the court when no match is being played there
function exhibition(on) {
  const S = G0.city?.stadium; if (!S) return;
  if (on && !EX) {
    const L = G0.career?.s?.league, T = L?.teams || [];
    const kings = T.find((t) => t.st === 'Nieuw Oranje') || { st: 'Nieuw Oranje', name: 'Nieuw Oranje Kings', id: 0 };
    const opp = T.find((t) => t.st !== 'Nieuw Oranje') || { id: 2, name: 'Vlissingen Dykemen', col: '#c8302a' };
    const pick = (t, k) => { const R = t.players || []; return R[k % Math.max(1, R.length)] || { name: k ? 'Pim Bakker' : 'Joost de Vries' }; };
    EX = { figs: [] };
    [[kings, 0, -1], [opp, 1, 1]].forEach(([team, k, sd]) => {
      const pl = pick(team, k ? 2 : 1), fig = makeAthlete(team, pl, 3 + k * 5);
      fig.group.position.set(S.cx + sd * 5.2, 0.24, S.cz + (k ? 0.6 : -0.6)); fig.group.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2;
      fig.player = pl; fig.team = team; G0.scene.add(fig.group); EX.figs.push(fig);
    });
  } else if (!on && EX) { for (const f of EX.figs) G0.scene.remove(f.group); EX = null; }
}
export const exhibitionFigs = () => EX?.figs || [];

// ---- seated spectator controls
let bar = null, barMin = false, miniPill = null;
const mkArenaBtn = (label, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title || label; Object.assign(b.style, { padding: '8px 12px', borderRadius: '9px', border: '1px solid rgba(232,114,28,.8)', background: 'rgba(232,114,28,.18)', color: '#f6efe0', font: '600 13px var(--sans,system-ui)', cursor: 'pointer' }); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
function ui() {
  // JAP-81: the floating stadium bar is gone; the whole panel lives in the Phone's Stadium app (stadiumPanel).
  if (typeof document !== 'undefined') { for (const id of ['standcrowd', 'standcrowd-mini']) { const e = document.getElementById(id); if (e && e !== bar) e.remove(); } }
  return;
  if (bar || typeof document === 'undefined') return;
  bar = document.createElement('div'); bar.id = 'standcrowd';
  Object.assign(bar.style, { position: 'fixed', left: '50%', bottom: '22px', transform: 'translateX(-50%)', zIndex: 38, display: 'none', gap: '8px', padding: '8px 10px', borderRadius: '12px', border: '1px solid rgba(212,175,55,.75)', background: 'rgba(20,22,28,.88)' });
  const mk = (label, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title || label; Object.assign(b.style, { padding: '8px 12px', borderRadius: '9px', border: '1px solid rgba(232,114,28,.8)', background: 'rgba(232,114,28,.18)', color: '#f6efe0', font: '600 13px var(--sans,system-ui)', cursor: 'pointer' }); b.onclick = (e) => { e.stopPropagation(); fn(); }; bar.append(b); };
  mk('\u2191 \ud83c\udf99 Speak Aloud', speakAloud, 'D-pad Up: Say something aloud to the stadium');
  mk('\u2192 Chant', () => spectator('chant'), 'D-pad Right: Start a chant');
  mk('\u2193 Cheer', () => spectator('cheer'), 'D-pad Down: Cheer with the crowd');
  mk('\u2190 Clap', () => spectator('clap'), 'D-pad Left: Applaud with the crowd');
  const benchBtn = document.createElement('button'); benchBtn.id = 'ownerbenchbtn'; benchBtn.type = 'button'; benchBtn.textContent = 'Team Bench (Owner)'; benchBtn.title = 'Sit court-side on the team bench looking straight onto the court'; Object.assign(benchBtn.style, { padding: '8px 12px', borderRadius: '9px', border: '1px solid rgba(212,175,55,.95)', background: 'rgba(212,175,55,.24)', color: '#fff3d2', font: '600 13px var(--sans,system-ui)', cursor: 'pointer', display: 'none' }); benchBtn.onclick = (e) => { e.stopPropagation(); const p = G0?.player; if (p?.seat?.ownerBench) G0?.takeGroundSeat?.(); else G0?.takeOwnerBench?.(); }; bar.append(benchBtn);
  const flWrap = document.createElement('span'); flWrap.id = 'stadiumfloors'; Object.assign(flWrap.style, { display: 'inline-flex', gap: '4px', marginLeft: '4px', paddingLeft: '8px', borderLeft: '1px solid rgba(255,255,255,.18)' });
  const flLabels = [['Courtside', 0], ['Lower', 1], ['Sovereign', 2], ['Club', 3], ['Upper', 4], ['Catwalk', 5]];
  for (const [lb, idx] of flLabels) {
    const fb = document.createElement('button'); fb.type = 'button'; fb.dataset.fl = String(idx); fb.textContent = `${idx + 1}\u00b7${lb}`; fb.title = `Go to floor ${idx + 1}: ${lb} (LB / RB on controller)`;
    Object.assign(fb.style, { padding: '6px 8px', borderRadius: '7px', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(255,255,255,.08)', color: '#ece7da', font: '600 12px var(--sans,system-ui)', cursor: 'pointer' });
    fb.onclick = (e) => { e.stopPropagation(); goFloor(idx); }; flWrap.append(fb);
  }
  bar.append(flWrap);
  const doneBtn = document.createElement('button'); doneBtn.id = 'stadiummenuclose'; doneBtn.type = 'button'; doneBtn.textContent = '✕ Done (X)'; doneBtn.title = 'Close arena cursor mode and return to look-around (X or B)';
  Object.assign(doneBtn.style, { padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.35)', background: 'rgba(255,255,255,.12)', color: '#fff', font: '600 12px var(--sans,system-ui)', cursor: 'pointer', display: 'none', marginLeft: '4px' });
  doneBtn.onclick = (e) => { e.stopPropagation(); setArenaMenu(false); };
  bar.append(doneBtn);
  const xHint = document.createElement('span'); xHint.id = 'stadiumxhint'; xHint.textContent = '[X] Mouse';
  Object.assign(xHint.style, { alignSelf: 'center', font: '600 11px var(--sans,system-ui)', color: '#e8c46a', opacity: '0.88', paddingLeft: '6px', letterSpacing: '.3px' });
  const adBtn = document.createElement('button'); adBtn.textContent = 'Ad Auction'; adBtn.title = 'Bid on boards at any ground (the Center Net stays in home colours)';
  adBtn.style.cssText = 'background:rgba(212,175,55,.22);color:#f7dfa0;border:1px solid rgba(212,175,55,.55);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:600;';
  adBtn.onclick = (e) => { e.stopPropagation(); G0?.adAuction?.open('kingsbend'); };
  const refBtn = document.createElement('button'); refBtn.textContent = 'Ref Commission'; refBtn.title = 'Review referee accuracy % and dismiss crooked officials';
  refBtn.style.cssText = 'background:rgba(255,255,255,.12);color:#f3ead8;border:1px solid rgba(255,255,255,.32);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:600;';
  refBtn.onclick = (e) => { e.stopPropagation(); openRefCommissionModal(); };
  const showBtn = document.createElement('button'); showBtn.textContent = '⭐ Players'; showBtn.title = 'Official Jersey & Player Showcase';
  showBtn.style.cssText = 'background:rgba(251,191,36,.24);color:#fde68a;border:1px solid rgba(251,191,36,.6);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:700;';
  showBtn.onclick = (e) => { e.stopPropagation(); openPlayerShowcase(G0); };
  const jeBtn = document.createElement('button'); jeBtn.textContent = '🎨 Jerseys'; jeBtn.title = 'Owner Team & Jersey Editor';
  jeBtn.style.cssText = showBtn.style.cssText;
  jeBtn.onclick = (e) => { e.stopPropagation(); openJerseyEditorModal(G0); };
  // a bar button in a given colour (the pickup game's own; it was called before it was ever defined)
  const mkArenaBtn = (label, col) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText = `background:${col}55;color:#f3ead8;border:1px solid ${col};border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:600;`; return b; };
  const pickupBtn = mkArenaBtn('Open Court Pickup', '#1f7a4c');
  pickupBtn.onclick = async (e) => {
    e.stopPropagation();
    setArenaMenu(false);
    try {
      const CP = await import('./courtplay.js');
      const you = G0?.seed?.you?.name || 'You';
      const folk = (G0?.seed?.npcs || []).filter(n => n?.name && n.name !== you);
      const opp = folk.length ? folk[Math.floor(Math.random() * folk.length)].name : 'City Challenger';
      const plan = { comp: 'pickup', youSide: 0, A0: { id: 'openA', name: 'Open Court · Home', col: '#d8681a', st: 'Kings Bend' }, B0: { id: 'openB', name: 'Open Court · Challengers', col: '#1c4f8a', st: 'Esopus' }, PA: { name: you, ovr: 82 }, PB: { name: opp, ovr: 76 }, M: { key: 'pickup-' + Date.now(), pickup: true }, pickup: true };
      CP.playOnCourt(G0, plan, { pickup: true });
    } catch (err) { G0?.ui?.toast?.('Open Court ready — step onto the court to start a pickup rally!', 'gold', 3200); }
  };
  bar.append(adBtn, refBtn, showBtn, jeBtn, pickupBtn, xHint);
  const minBtn = document.createElement('button'); minBtn.id = 'stadiumminbtn'; minBtn.type = 'button'; minBtn.textContent = '\u2014'; minBtn.title = 'Minimize Arena Bar (click ▲ Arena Bar or press X/Y to restore)';
  Object.assign(minBtn.style, { padding: '6px 10px', borderRadius: '7px', border: '1px solid rgba(255,255,255,.32)', background: 'rgba(255,255,255,.08)', color: '#ece7da', font: '700 13px var(--sans,system-ui)', cursor: 'pointer', marginLeft: '4px' });
  minBtn.onclick = (e) => { e.stopPropagation(); barMin = true; if (arenaMenu) setArenaMenu(false); seatedBar(); };
  bar.append(minBtn);
  document.body.append(bar);
  if (!miniPill) {
    miniPill = document.createElement('button'); miniPill.id = 'standcrowd-mini'; miniPill.type = 'button'; miniPill.textContent = '\u25b2 Arena Bar';
    miniPill.title = 'Restore stadium chant & seat bar (or press X/Y on Xbox)';
    Object.assign(miniPill.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: 38, display: 'none', padding: '7px 12px', borderRadius: '999px', border: '1px solid rgba(212,175,55,.85)', background: 'rgba(20,22,28,.88)', color: '#f6efe0', font: '600 12px var(--sans,system-ui)', cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,.45)' });
    miniPill.onclick = (e) => { e.stopPropagation(); barMin = false; seatedBar(); };
    document.body.append(miniPill);
  }
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'KeyX' && isInStands() && !G0?.ui?.busy && !G0?.talking && !document.getElementById('phone')?.classList.contains('open')) {
      e.preventDefault(); e.stopPropagation(); setArenaMenu(!arenaMenu); return;
    }
    if (arenaMenu && e.key === 'Escape') setArenaMenu(false);
    if (isInStands() && !G0?.ui?.busy && !G0?.talking && !document.getElementById('phone')?.classList.contains('open')) {
      const d = Number(e.key);
      if (d >= 1 && d <= 6 && ST?.floors?.[d - 1]) { e.preventDefault(); goFloor(d - 1); }
    }
  });
}
const starName = () => {
  const sc = G0?.groundScene?.();
  if (sc) { const onCourt = sc.ownSide === 1 ? (sc.pb || sc.pa) : (sc.pa || sc.pb); if (onCourt) return onCourt.split(' ').pop(); }
  const L = G0?.career?.s?.league, you = G0?.seed?.you?.name;
  const k = L?.teams?.find((t) => you && (t.owner === you || (t.shares && (t.shares[you] || 0) > 0))) || L?.teams?.find((t) => t.st === 'Nieuw Oranje');
  const p = k?.players?.find((q) => q.name === k.lineup) || k?.players?.[0];
  return (p?.name || 'Kings').split(' ').pop();
};
export function spectator(kind, text) {
  const G = G0; if (!G) return;
  try { G.sound?.start?.(); } catch (e) { }
  if (kind === 'chant') { const nm = text || starName(); react('chant', { name: nm }); say(G, 'You start the chant: ' + nm.toUpperCase() + '! ' + nm.toUpperCase() + '! The stand takes it up, stamping and clapping.'); }
  else if (kind === 'cheer') { react('cheer'); say(G, 'You cheer, and the stand roars with you.'); }
  else if (kind === 'clap') { react('clap'); say(G, 'You clap, and the applause runs along the stand.'); }
  else if (kind === 'speak') {
    const t = String(text || '').trim(); if (!t) return;
    const chant = /chant|kings|come on|let'?s go/i.test(t);
    react(chant ? 'chant' : /boo|rubbish|foul/i.test(t) ? 'gasp' : 'cheer', { name: starName() });
    say(G, 'You call out: \u201c' + t + '\u201d ' + (chant ? 'The chant spreads through the stand.' : 'Heads turn; the people near you answer.'));
  }
  for (const n of G.cast?.list || []) if (n.watching && n.seat?.ground) n.clapT = 2.5;
}
function say(G, t) { G.ui?.toast?.(t, '', 4200); }
export function speakAloud() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { const t = window.prompt ? window.prompt('What you say aloud to the stand:') : ''; if (t) spectator('speak', t); return; }
  try { const rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.onresult = (e) => { const t = e.results?.[0]?.[0]?.transcript; if (t) spectator('speak', t); }; rec.onerror = () => { }; rec.start(); G0.ui?.toast?.('Listening\u2026 say it to the stand.', '', 2500); } catch (e) { }
}
let curFloor = 0;
export function goFloor(idx) {
  const G = G0, fls = ST?.floors; if (!G || !fls?.length) return;
  const i = ((idx % fls.length) + fls.length) % fls.length; curFloor = i;
  const f = fls[i];
  try { if (G.player?.seat) G.player.stand?.(); } catch (e) { }
  G.teleport(f.x, f.y, f.z, f.yaw);
  // the player sits with sitOn (there is no sit); the seat is taken until they stand
  if (f.seat && (G.player?.sitOn || G.player?.sit)) {
    try { (G.player.sitOn || G.player.sit).call(G.player, f.seat); } catch (e) { console.warn('stadium seat', e); }
  }
  say(G, `Seated \u2014 ${f.label}`);
}
let arenaMenu = false;
function isInStands() {
  const G = G0, p = G?.player, S = G?.city?.stadium; if (!S || !p?.body?.pos) return false;
  const px = p.body.pos.x, pz = p.body.pos.z;
  return !!(p.seat?.ground || p.seat?.ownerBench || (px >= S.x0 - 18 && px <= S.x1 + 18 && pz >= S.z0 - 18 && pz <= S.z1 + 18));
}
export function setArenaMenu(on) {
  // JAP-81: the arena menu is the Phone's Stadium app now.
  arenaMenu = false;
  const ph = G0?.phone; if (!ph) return;
  if (on) { if (ph.isOpen) ph.go('stadium'); else ph.open('stadium'); } else if (ph.isOpen && ph.app === 'stadium') ph.close();
}
let prevPad = {}, padFocusIdx = 0;
function getBarButtons() {
  if (!bar) return [];
  return [...bar.querySelectorAll('button')].filter((b) => b.offsetParent !== null && b.style.display !== 'none');
}
function paintPadFocus() {
  const btns = getBarButtons();
  btns.forEach((b, i) => {
    b.style.outline = (arenaMenu && i === padFocusIdx) ? '2px solid #f2b749' : 'none';
    b.style.outlineOffset = '2px';
  });
}
function pollStadiumPad() {
  if (!isInStands()) { prevPad = {}; return; }
  const G = G0; if (!G || G.ui?.busy || G.phone?.isOpen || document.getElementById('phone')?.classList.contains('open')) { prevPad = {}; return; }
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find((p) => p && p.connected); if (!gp) { prevPad = {}; return; }
  const hit = (b) => { const on = !!(gp.buttons?.[b]?.pressed || (gp.buttons?.[b]?.value || 0) > 0.5); const edge = on && !prevPad[b]; prevPad[b] = on; return edge; };
  // LB (4) / RB (5) switch stadium seats/sections
  if (hit(4)) { goFloor(curFloor - 1); return; }
  if (hit(5)) { goFloor(curFloor + 1); return; }
  if (hit(2)) { setArenaMenu(true); return; }   // X: open the Stadium app on the phone
  hit(3);   // Y toggles the phone itself (input.js), so it is only tracked here
  if (hit(12)) speakAloud();
  else if (hit(15)) spectator('chant');
  else if (hit(13)) spectator('cheer');
  else if (hit(14)) spectator('clap');
}
function seatedBar() {
  // JAP-81: nothing floats over the 3D view any more; the panel is the Phone Stadium app.
  if (bar) bar.style.display = 'none';
  if (miniPill) miniPill.style.display = 'none';
  const G = G0, p = G?.player, S = G?.city?.stadium; if (!S || !p?.body?.pos || !ST?.floors) return;
  const px = p.body.pos.x, pz = p.body.pos.z, py = p.body.pos.y; let best = 0, bd = 1e9;
  ST.floors.forEach((f, idx) => { const d = Math.hypot(px - f.x, (py - f.y) * 3, pz - f.z); if (d < bd) { bd = d; best = idx; } });
  curFloor = best;
}

// ---- lifecycle

// ---- Live Stadium Organ & Ballpark Sound Producer (Web Audio Hammond/Pipe Organ, Charge! Fanfare, Between-Inning Riff, Rally Chants, Goal Horn & Vendor Calls for EVERY sport)
let _orgCtx = null;
function organCtx() {
  if (!_orgCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) _orgCtx = new AC();
  }
  if (_orgCtx && _orgCtx.state === 'suspended') _orgCtx.resume().catch(() => {});
  return _orgCtx;
}
function _cueScale() { const v = window.__onu?.sound?.volume; return (Number.isFinite(v) ? v : 0.7) * 0.42; }
function organNote(ctx, freq, start, dur, vol = 0.08) {
  vol *= _cueScale(); if (vol < 0.0005) return;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.018);
  g.gain.setValueAtTime(vol * 0.85, start + Math.max(0.025, dur - 0.04));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  g.connect(ctx.destination);
  // Classic ballpark drawbar organ harmonics (16', 8', 4', 2-2/3')
  for (const [mult, amp, type] of [[1, 0.55, 'triangle'], [2, 0.32, 'sine'], [3, 0.14, 'sine'], [4, 0.09, 'triangle']]) {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq * mult, start);
    og.gain.setValueAtTime(amp, start);
    o.connect(og); og.connect(g);
    o.start(start); o.stop(start + dur + 0.02);
  }
}
function clapBurst(ctx, start, vol = 0.06) {
  vol *= _cueScale(); if (vol < 0.0005) return;
  const len = Math.floor(ctx.sampleRate * 0.09);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
  const src = ctx.createBufferSource(); src.buffer = buf;
  const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1350; flt.Q.value = 1.4;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, start);
  src.connect(flt); flt.connect(g); g.connect(ctx.destination);
  src.start(start);
}
export function playStadiumCue(kind = 'between', label = '') {
  if (!window.__onu?._inArena || _cueScale() < 0.001) return;
  const ctx = organCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.03;
  if (kind === 'between') {
    // Classic ballpark between-inning / between-set organ riff ("dun-dun-dun-dun-dun-dun-dun-dun!")
    const seq = [
      [261.63, 0.00, 0.13], [329.63, 0.14, 0.13], [392.00, 0.28, 0.13], [440.00, 0.42, 0.13],
      [493.88, 0.56, 0.13], [440.00, 0.70, 0.13], [392.00, 0.84, 0.13], [329.63, 0.98, 0.13],
      [349.23, 1.14, 0.15], [440.00, 1.30, 0.15], [523.25, 1.46, 0.15], [440.00, 1.62, 0.15],
      [392.00, 1.80, 0.16], [493.88, 1.98, 0.16], [587.33, 2.16, 0.18], [523.25, 2.38, 0.42],
    ];
    for (const [f, off, d] of seq) organNote(ctx, f, t0 + off, d, 0.075);
    organNote(ctx, 130.81, t0 + 2.38, 0.45, 0.06);
    G0?.note?.(label || '🎹 Stadium Organ — Between-inning ballpark riff');
  } else if (kind === 'charge') {
    // Classic "CHARGE!" organ fanfare (G4-C5-E5-G5 -- E5-G5!)
    const seq = [
      [392.00, 0.00, 0.13], [523.25, 0.14, 0.13], [659.25, 0.28, 0.13], [783.99, 0.42, 0.26],
      [659.25, 0.72, 0.12], [783.99, 0.86, 0.52],
    ];
    for (const [f, off, d] of seq) organNote(ctx, f, t0 + off, d, 0.09);
    clapBurst(ctx, t0 + 1.42, 0.08); clapBurst(ctx, t0 + 1.54, 0.07);
    G0?.note?.(label || '🎺 Stadium Organ — "CHARGE!"');
  } else if (kind === 'rally') {
    // Stomp-stomp-clap & crowd chant ("DE-FENSE!" / "LET'S GO!")
    for (let b = 0; b < 3; b++) {
      const baseT = t0 + b * 0.92;
      organNote(ctx, 130.81, baseT, 0.14, 0.09);
      organNote(ctx, 130.81, baseT + 0.20, 0.14, 0.09);
      clapBurst(ctx, baseT + 0.42, 0.09);
      organNote(ctx, 261.63, baseT + 0.42, 0.22, 0.06);
      organNote(ctx, 329.63, baseT + 0.42, 0.22, 0.05);
    }
    G0?.note?.(label || '👏 Crowd Chant — "LET\'S GO! DE-FENSE!"');
  } else if (kind === 'horn') {
    // Goal Horn / Home Run / Match-Point Arena Horn + Organ Chord
    for (const f of [116.54, 146.83, 174.61]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0);
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 620;
      g.gain.setValueAtTime(0.0001, t0); const hv = 0.045 * _cueScale(); g.gain.linearRampToValueAtTime(Math.max(0.0002, hv), t0 + 0.06);
      g.gain.setValueAtTime(Math.max(0.0002, hv * 0.9), t0 + 1.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.35);
      o.connect(flt); flt.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + 1.4);
    }
    for (const f of [261.63, 329.63, 392.00, 523.25]) organNote(ctx, f, t0 + 1.15, 0.55, 0.05);
    G0?.note?.(label || '🚨 Arena Goal Horn & Organ Stinger!');
  } else if (kind === 'vendor') {
    // Soft PA chime + classic ballpark vendor call
    organNote(ctx, 523.25, t0, 0.14, 0.045); organNote(ctx, 659.25, t0 + 0.15, 0.22, 0.045);
    const calls = [
      '🥨 Vendor in the stands: "Hot pretzels! Cold cider! Get your cold cider right here!"',
      '🥜 Vendor in the aisles: "Roasted peanuts! Official match programs, names and numbers!"',
      '🌭 Ballpark hawker: "Fresh kettle corn! River-front sausages, hot off the grill!"',
    ];
    G0?.note?.(label || calls[Math.floor(Math.random() * calls.length)]);
  }
}


// ---- Live Two-Man Stadium Broadcast Booth (Play-by-Play + Color Commentary with Analysis, Standings Context, Coach Callouts & Opinions)
let _boothOn = true, _boothLastAt = 0, _boothColorIdx = 0, _boothBar = null;
let _lastScoreSig = '', _lastRallyAt = 0, _lastVendorAt = 0;   // the organ's clocks (read below; never declared before)
function showBoothBanner(who, role, text) {
  if (typeof document === 'undefined') return;
  if (!_boothBar) {
    _boothBar = document.createElement('div'); _boothBar.id = 'booth-commentary-bar';
    Object.assign(_boothBar.style, {
      position: 'fixed', left: '50%', top: '62px', transform: 'translateX(-50%)', zIndex: 37,
      maxWidth: '680px', padding: '8px 16px', borderRadius: '10px',
      border: '1px solid rgba(212,175,55,.8)', background: 'rgba(14,18,28,.88)',
      color: '#f6efe0', font: '500 13px/1.4 var(--sans,system-ui)', textAlign: 'center',
      boxShadow: '0 6px 22px rgba(0,0,0,.45)', pointerEvents: 'none', transition: 'opacity .35s', opacity: '0',
    });
    document.body.appendChild(_boothBar);
  }
  _boothBar.innerHTML = `<span style="color:#e8a838;font-weight:700;letter-spacing:.4px;">🎙️ ${who}</span> <span style="color:#9fb0c8;font-size:11px;text-transform:uppercase;">(${role})</span> — ${text}`;
  _boothBar.style.opacity = '1';
  clearTimeout(_boothBar._t);
  _boothBar._t = setTimeout(() => { if (_boothBar) _boothBar.style.opacity = '0'; }, 7500);
}
const _boothQueue = [];
let _boothSpeaking = false;
function pumpBoothQueue() {
  if (_boothSpeaking || !_boothQueue.length || !_boothOn) return;
  const item = _boothQueue.shift();
  _boothSpeaking = true;
  showBoothBanner(item.who, item.role, item.text);
  const done = () => { _boothSpeaking = false; setTimeout(pumpBoothQueue, 420); };
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(item.text);
      const vs = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const en = vs.filter((v) => /en/i.test(v.lang));
      if (en.length >= 2) u.voice = item.role === 'Color' ? en[1] : en[0];
      else if (en.length === 1) u.voice = en[0];
      u.pitch = item.role === 'Color' ? 0.88 : 1.06;
      u.rate = item.role === 'Color' ? 0.98 : 1.05;
      u.volume = 0.95;
      u.onend = done;
      u.onerror = done;
      window.speechSynthesis.speak(u);
      return;
    }
  } catch (e) { }
  try { G0?.voices?.say?.({ id: 'booth:' + item.who, name: item.who }, item.text, { interrupt: false }); } catch (e) { }
  setTimeout(done, 4200);
}
function speakBoothLine(role, who, text) {
  if (!_boothOn || !text) return;
  if (_boothQueue.length >= 3) return; // keep booth crisp & current, never backlog stale plays
  _boothQueue.push({ role, who, text });
  pumpBoothQueue();
}
function liveBoothCommentary(G, gm, reason = 'play') {
  if (!_boothOn || !G?._inArena || !gm) return;
  const now = Date.now();
  if (reason !== 'final' && now - _boothLastAt < 8500) return;
  _boothLastAt = now;
  const L = G.career?.s?.league;
  const ta = (L?.teams || [])[gm.M?.a] || gm.A0 || { name: 'Home Club', w: 0, l: 0 };
  const tb = (L?.teams || [])[gm.M?.b] || gm.B0 || { name: 'Visiting Club', w: 0, l: 0 };
  const pA = gm.PA?.name || ta.players?.[0]?.name || ta.name;
  const pB = gm.PB?.name || tb.players?.[0]?.name || tb.name;
  const cA = ta.coach?.name ? ('Coach ' + ta.coach.name) : (ta.name + ' staff');
  const cB = tb.coach?.name ? ('Coach ' + tb.coach.name) : (tb.name + ' staff');
  const pa = gm.pa ?? 0, pb = gm.pb ?? 0, sa = gm.sa ?? 0, sb = gm.sb ?? 0;
  const booth = G.pong?.leagueBooth ? G.pong.leagueBooth(G) : [{ name: 'Arthur Vance' }, { name: 'Marcus Sterling' }];
  const pbpName = booth[0]?.name || 'Arthur Vance', colName = booth[1]?.name || 'Marcus Sterling';
  const recStr = (ta.w != null && tb.w != null) ? `${ta.name} at ${ta.w} and ${ta.l} against ${tb.name} at ${tb.w} and ${tb.l}` : `${ta.name} versus ${tb.name}`;
  if (reason === 'final') {
    const winT = sa >= sb ? ta : tb, loseT = sa >= sb ? tb : ta;
    speakBoothLine('Play-by-Play', pbpName, `Match over! ${winT.name} take it ${Math.max(sa, sb)} sets to ${Math.min(sa, sb)} over ${loseT.name}!`);
    speakBoothLine('Color', colName, `And you have to tip your cap to ${winT.coach?.name ? 'Coach ' + winT.coach.name : winT.name}. They controlled the tempo when it mattered most, and this win is going to echo across the standings.`);
    return;
  }
  if (reason === 'set') {
    speakBoothLine('Color', colName, `Between sets here at the Grand Stadium, ${sa} to ${sb} in sets. Look at the bench: ${cA} and ${cB} are both making tactical adjustments — whoever wins the first three points of this next set takes the crowd right with them.`);
    return;
  }
  const leadT = pa >= pb ? ta : tb, trailT = pa >= pb ? tb : ta;
  const leadP = pa >= pb ? pA : pB, trailP = pa >= pb ? pB : pA;
  const leadC = pa >= pb ? cA : cB, trailC = pa >= pb ? cB : cA;
  // the booth follows the match: who won the last points, how long the run is, how the gap has moved since the last
  // call, a comeback, set point, what each coach is doing about it. No line is said twice in a match.
  const key = (gm.M?.a ?? ta.name) + '|' + (gm.M?.b ?? tb.name);
  const H = (_boothHist[key] ||= { pts: [], said: new Set(), lastGap: 0, maxLead: [0, 0] });
  const last = H.pts[H.pts.length - 1];
  if (!last || last.pa !== pa || last.pb !== pb) H.pts.push({ pa, pb, sa, sb });
  if (H.pts.length > 40) H.pts.shift();
  // the run: consecutive points to one side, from the recorded scores in this set
  let run = 0, runBy = null;
  for (let k = H.pts.length - 1; k > 0; k--) { const a = H.pts[k], b = H.pts[k - 1]; if (a.sa !== b.sa || a.sb !== b.sb) break; const by = a.pa > b.pa ? 0 : a.pb > b.pb ? 1 : null; if (by == null) break; if (runBy == null) runBy = by; if (by !== runBy) break; run += (by ? a.pb - b.pb : a.pa - b.pa); }
  const gap = pa - pb; H.maxLead[0] = Math.max(H.maxLead[0], gap); H.maxLead[1] = Math.max(H.maxLead[1], -gap);
  const T2 = [ta, tb], Pn = [pA, pB], Cn = [cA, cB], lead = gap >= 0 ? 0 : 1, trail = 1 - lead, g = Math.abs(gap);
  const lines = [];
  if (run >= 3) lines.push(`That is ${run} straight points for ${Pn[runBy]}. ${Cn[1 - runBy]} has to stop this now: a timeout, a change of pace, anything to break the rhythm.`);
  if (H.maxLead[trail] >= 4 && gap * (lead ? -1 : 1) >= 0 && g <= 1) lines.push(`${Pn[trail]} was ${H.maxLead[trail]} points up in this set and now it is ${pa} to ${pb}. ${T2[lead].name} have clawed all of it back.`);
  if (g >= 5) lines.push(`A ${g}-point gap. ${Cn[trail]} has seen enough of the long rallies: the instruction now has to be shorter points, attack the first ball, take risks. Trailing like this, playing safe just loses slowly.`);
  if (g >= 2 && g <= 4) lines.push(`${Pn[lead]} leads by ${g}. Watch how ${Cn[lead]} wants it played from here: keep the ball deep, make ${Pn[trail]} go for the lines, let the errors come.`);
  if (g <= 1 && pa + pb >= 10) lines.push(`${pa} to ${pb} and nothing between them. At this stage it is nerve, not skill: whoever stops going for the corners first loses the set.`);
  if (Math.max(pa, pb) >= 10 && g >= 1) lines.push(`Set point territory for ${Pn[lead]}. ${Pn[trail]} has to win the next rally or the set is gone.`);
  if (sa !== sb) { const sl = sa > sb ? 0 : 1; lines.push(`Remember ${T2[sl].name} already have the set lead, ${Math.max(sa, sb)} to ${Math.min(sa, sb)}. ${T2[1 - sl].name} cannot afford to drop this one.`); }
  if (H.lastGap * gap < 0) lines.push(`And the lead has changed hands since we last spoke: ${T2[lead].name} in front now.`);
  // the season: the table, form, scoring, and what tonight does to it
  try {
    const all = (L?.teams || []).filter((t) => t && t.w != null), rank = (t) => 1 + all.filter((o) => (o.w - o.l) > (t.w - t.l) || ((o.w - o.l) === (t.w - t.l) && (o.pf - o.pa) > (t.pf - t.pa))).length;
    const form = (t) => { const f = t.form || []; const w = f.filter((r) => r === 'W').length; return f.length ? w + ' of their last ' + f.length : null; };
    const streak = (t) => { const f = t.form || []; let n = 0, r = f[f.length - 1]; for (let k = f.length - 1; k >= 0 && f[k] === r; k--) n++; return n >= 3 ? n + ' ' + (r === 'W' ? 'wins' : 'defeats') + ' in a row' : null; };
    for (const [x, o] of [[ta, tb], [tb, ta]]) {
      if (!all.length || x.w == null) continue;
      const rk = rank(x), ro = rank(o), fm = form(x), st = streak(x), diff = (x.pf || 0) - (x.pa || 0);
      lines.push(`${x.name} came in ${rk === 1 ? 'top of the table' : 'sitting ' + rk + (rk === 2 ? 'nd' : rk === 3 ? 'rd' : 'th')} at ${x.w} and ${x.l}${fm ? ', winners of ' + fm : ''}${st ? ', on ' + st : ''}. A win tonight ${ro < rk ? 'takes them past ' + o.name + ' in the standings' : rk === 1 ? 'keeps them clear at the top' : 'keeps them in touch with the places above'}.`);
      if (Math.abs(diff) >= 15) lines.push(`${x.name} have ${diff > 0 ? 'scored ' + diff + ' more points than they have conceded' : 'conceded ' + (-diff) + ' more points than they have scored'} this season. ${diff > 0 ? 'That is the mark of a side that wins its points, not one that waits for errors.' : 'Tonight is their chance to show that number lies.'}`);
    }
  } catch (e) { /* no table yet */ }
  lines.push(`On the season, ${recStr}. Tonight at ${pa} to ${pb} in the set, ${sa} to ${sb} in sets.`);
  H.lastGap = gap;
  const fresh = lines.filter((t) => !H.said.has(t.replace(/[0-9]+/g, '#')));
  const line = fresh[0];
  if (line) H.said.add(line.replace(/[0-9]+/g, '#'));
  if (run >= 2 || !line) speakBoothLine('Play-by-Play', pbpName, `${pa} to ${pb}${run >= 2 ? ', ' + run + ' in a row for ' + Pn[runBy] : ''}${sa + sb ? ', sets ' + sa + '-' + sb : ''}.`);
  if (line) speakBoothLine('Color', colName, line);
}
const _boothHist = {};

// JAP-81: the pop-up scoreboard overlay (attendance.js draws #attend-score fixed at the top of the screen) is removed;
// the live score and box score are in the Phone's Stadium app. The 3D jumbotron, ribbons and stats board stay.
function hidePopupScoreboard() {
  if (typeof document === 'undefined' || document.getElementById('jap81-nopopscore')) return;
  const st = document.createElement('style'); st.id = 'jap81-nopopscore';
  st.textContent = '#attend-score{display:none !important}';
  document.head.append(st);
}
export function initStadiumLife(G) {
  if (G0 === G) return; G0 = G;
  try { hidePopupScoreboard(); } catch (e) { /* */ }
  try { ST = buildStadium(G); } catch (e) { console.warn('stadium', e); }
  if (!ST) return;
  try { buildCrowd(); } catch (e) { console.warn('stadium crowd', e); }
  try { G.adAuction?.redraw(); drawStatsBoard(G0, G0?.broadcast?.onAir?.()?.live?.[0]); } catch (e) { console.warn('stadium ads', e); }
  CA = new CrowdAudio(G);
  G.stadiumLife = { react, spectator, crowdMode, crowdCount, drawScreens, exhibitionFigs, goFloor, audio: () => CA }; G.stadiumFloor = goFloor;
  let last = 0, uiT = 0, scrT = 0, idle = true;
  // the frame loop runs its tickers bare, so a fault here is caught here and said once, not left to stop the frame
  let warned = false;
  (G.tickers ||= []).push(() => { try {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (last || now)); last = now;
    const p = G.player?.body?.pos, S = G.city?.stadium; if (!p || !S) return;
    const d = Math.hypot(p.x - S.cx, p.z - S.cz);
    ST.group.visible = d < 900;
    if (d > 420) { if (CA?.on) CA.setOn(false); exhibition(false); if (bar) bar.style.display = 'none'; return; }
    animateCrowd(now);
    // Automatic ballpark organ, Charge! fanfare, rally chant, goal horn & vendor calls tied to live game state
    if (G._inArena && G.ground?.gm) {
      const gm = G.ground.gm;
      const sig = `${gm.sa ?? 0}-${gm.sb ?? 0}:${gm.pa ?? 0}-${gm.pb ?? 0}:${gm.done ? 1 : 0}`;
      if (_lastScoreSig && sig !== _lastScoreSig) {
        if (gm.done) { playStadiumCue('horn', '🚨 Match Final — Arena Horn & Organ Fanfare!'); liveBoothCommentary(G, gm, 'final'); }
        else if ((gm.pa ?? 0) === 0 && (gm.pb ?? 0) === 0 && ((gm.sa ?? 0) + (gm.sb ?? 0)) > 0) { playStadiumCue('between', '🎹 Between-set Stadium Organ Riff!'); liveBoothCommentary(G, gm, 'set'); }
        else if (((gm.pa ?? 0) + (gm.pb ?? 0)) % 6 === 0 && (Date.now() - _lastRallyAt) > 18000) {
          _lastRallyAt = Date.now();
          playStadiumCue(((gm.pa ?? 0) + (gm.pb ?? 0)) % 12 === 0 ? 'charge' : 'rally');
        }
        if (((gm.pa ?? 0) + (gm.pb ?? 0)) % 3 === 1) liveBoothCommentary(G, gm, 'play');
        if (false) {
        }
      }
      _lastScoreSig = sig;
      if (Date.now() - _lastVendorAt > 48000) { _lastVendorAt = Date.now(); playStadiumCue('vendor'); }
    }
        if (ST?.refreshBenches && G.ground?.gm?.M) {
      const _gm = G.ground.gm, _m = _gm.M, _T = G.career?.s?.league?.teams || [];
      const _tA = (typeof _m.a === 'number' ? _T[_m.a] : null) || _gm.A0 || _T.find((t) => t.name === _m.ha || t.st === _m.ha);
      const _tB = (typeof _m.b === 'number' ? _T[_m.b] : null) || _gm.B0 || _T.find((t) => t.name === _m.hb || t.st === _m.hb);
      const _cA = _tA?.st ? (teamIdentity(_tA.st)?.cols?.[0] || '#e07a2e') : (_gm.A?.col || '#e07a2e');
      const _cB = _tB?.st ? (teamIdentity(_tB.st)?.cols?.[0] || '#232832') : (_gm.B?.col || '#232832');
      ST.refreshBenches(
        { name: _tA?.name || _gm.A0?.name || 'Home', col: _cA, players: _tA?.players || [] },
        { name: _tB?.name || _gm.B0?.name || 'Away', col: _cB, players: _tB?.players || [] },
        _gm.PA?.name || _m.pa || '',
        _gm.PB?.name || _m.pb || ''
      );
    }
    idle = !G._groundMatchOn;
    idle = idle && !G._sportsFloor?.startsWith('grand');   // game/attendance.js has the floor and the screens
    exhibition(idle && !(G.rallyLive));
    if (EX) EX.figs.forEach((f, i) => f.update(now + i, 'ready'));
    if (now - scrT > 0.12 && idle) { scrT = now; drawIdle(now); }
    if (CA) { if (!CA.on) CA.setOn(true); CA.setEnergy(CROWD.energy * (1 - Math.min(1, Math.max(0, d - 30) / 200)), CROWD.mode === 'hush'); }
    pollStadiumPad();
    if (now - uiT > 0.4) { uiT = now; seatedBar(); }
    void dt;
  } catch (e) { if (!warned) { warned = true; console.warn('stadium life', e); } } });
}
export const stadiumBuilt = () => !!ST;



function openJerseyEditorModal(G) {
  bindCustomKits(G?.world || G0?.world);
  const teams = (G?.league?.teams || G0?.league?.teams || []);
  let m = document.getElementById('jerseyeditmodal');
  if (!m) {
    m = document.createElement('div'); m.id = 'jerseyeditmodal';
    m.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:266;width:min(560px,94vw);max-height:86vh;overflow:auto;background:rgba(12,15,22,.97);color:#f3ead8;border:1px solid rgba(212,175,55,.72);border-radius:10px;padding:16px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 20px 52px rgba(0,0,0,.74);';
    document.body.appendChild(m);
  }
  let selIdx = 0;
  const render = () => {
    const team = teams[selIdx] || { id: 'kings', name: 'Nieuw Oranje Kings' };
    const k = kitFor(team);
    m.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div style="font:700 16px Georgia,serif;color:#f4c65d">Owner Team &amp; Jersey Editor</div>
        <button id="jeclose" style="background:transparent;color:#ccc;border:1px solid rgba(255,255,255,.25);border-radius:4px;padding:2px 8px;cursor:pointer">✕</button>
      </div>
      <div style="font-size:12px;opacity:.82;margin-bottom:10px;">Edit your team's colors, jersey pattern, shorts, name, and chest wordmark. Updates apply live to the 3D court players and the Player Showcase.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <label style="font-size:12px;">Team<select id="jeteam" style="width:100%;margin-top:4px;padding:6px;background:#1a202c;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:5px;">
          ${teams.map((t, i) => `<option value="${i}" ${i === selIdx ? 'selected' : ''}>${t.name}</option>`).join('')}
        </select></label>
        <label style="font-size:12px;">Team Name<input id="jename" value="${(k.name || team.name || '').replace(/"/g, '&quot;')}" style="width:100%;margin-top:4px;padding:6px;background:#1a202c;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:5px;"></label>
        <label style="font-size:12px;">Primary Color<input id="jebase" type="color" value="${k.base || '#e8721c'}" style="width:100%;height:34px;margin-top:4px;background:transparent;border:0;cursor:pointer;"></label>
        <label style="font-size:12px;">Secondary Color<input id="jesec" type="color" value="${k.second || '#14161c'}" style="width:100%;height:34px;margin-top:4px;background:transparent;border:0;cursor:pointer;"></label>
        <label style="font-size:12px;">Trim &amp; Numbers<input id="jetrim" type="color" value="${k.trim || '#d4af37'}" style="width:100%;height:34px;margin-top:4px;background:transparent;border:0;cursor:pointer;"></label>
        <label style="font-size:12px;">Shorts Color<input id="jeshorts" type="color" value="${k.shorts || '#14161c'}" style="width:100%;height:34px;margin-top:4px;background:transparent;border:0;cursor:pointer;"></label>
        <label style="font-size:12px;">Jersey Pattern<select id="jepat" style="width:100%;margin-top:4px;padding:6px;background:#1a202c;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:5px;">
          ${['sleeves','stripes','sash','hoop','halves','admiral5'].map(p => `<option value="${p}" ${(k.pattern || 'sleeves') === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select></label>
        <label style="font-size:12px;">Chest Wordmark<input id="jeshort" maxlength="10" value="${(k.short || 'KINGS').replace(/"/g, '&quot;')}" style="width:100%;margin-top:4px;padding:6px;background:#1a202c;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:5px;"></label>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
        <button id="jesave" style="background:#d4af37;color:#111;border:0;border-radius:5px;padding:7px 14px;cursor:pointer;font-weight:700;">Save &amp; Apply Live</button>
      </div>`;
    m.querySelector('#jeclose').onclick = () => m.remove();
    m.querySelector('#jeteam').onchange = (e) => { selIdx = Number(e.target.value) || 0; render(); };
    m.querySelector('#jesave').onclick = () => {
      const patch = {
        name: m.querySelector('#jename').value.trim() || team.name,
        base: m.querySelector('#jebase').value,
        second: m.querySelector('#jesec').value,
        trim: m.querySelector('#jetrim').value,
        shorts: m.querySelector('#jeshorts').value,
        pattern: m.querySelector('#jepat').value,
        short: m.querySelector('#jeshort').value.trim().toUpperCase() || 'KINGS',
      };
      const key = String(team?.id ?? team?.key ?? team?.name ?? '').toLowerCase();
      saveCustomKit(key, patch);
      if (patch.name && team) team.name = patch.name;
      for (const f of EX.figs) {
        if (f.team === team && f.refreshKit) f.refreshKit(kitFor(team));
      }
      (G?.ui || G0?.ui)?.toast?.(`Updated ${patch.name} jerseys live!`, 'gold', 3000);
      m.remove();
    };
  };
  render();
}

function openPlayerShowcase(G) {
  let modal = document.getElementById('playershowcase-modal');
  if (modal) { modal.remove(); return; }
  modal = document.createElement('div'); modal.id = 'playershowcase-modal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:72;background:rgba(6,8,14,.84);display:flex;align-items:center;justify-content:center;padding:16px;font:13px system-ui,sans-serif;color:#f3ebd8;';
  const card = document.createElement('div');
  card.style.cssText = 'width:min(780px,95vw);max-height:86vh;overflow-y:auto;background:linear-gradient(180deg,#121724,#0a0d16);border:1px solid rgba(232,196,106,.5);border-radius:14px;padding:18px 20px;box-shadow:0 24px 64px rgba(0,0,0,.78);';
  const L = G.career?.s?.league, T = L?.teams || [];
  const acadClubs = (() => {
    const enrolled = (G.career?.s?.acadService?.students || []).filter((x) => x?.status === 'student' && x?.name);
    const pickAcad = (acad, fallbackName) => {
      const fromEnr = enrolled.filter((x) => x.acad === acad).slice(0, 3).map((x) => ({ name: x.name, reach: 88, speed: 87, nerve: 90 }));
      if (fromEnr.length) return fromEnr;
      const rl = G.career?.s?.realLeagues?.leagues?.football?.clubs?.find((c) => c.acad === acad);
      if (rl?.roster?.length) return rl.roster.slice(0, 3).map((p) => ({ name: p.displayName || p.name, reach: p.rating, speed: p.rating, nerve: p.rating }));
      return [{ name: fallbackName, reach: 86, speed: 86, nerve: 88 }];
    };
    return [
      { acad: 'naval', name: 'Naval Academy Admirals', st: 'Naval Academy', players: pickAcad('naval', 'Mid. A. DeWitt') },
      { acad: 'college', name: 'Military College Generals', st: 'Military College', players: pickAcad('college', 'Cdt. H. Schuyler') },
      { acad: 'airforce', name: 'Air Force Academy Aviators', st: 'Air Force Academy', players: pickAcad('airforce', 'C/T. Bleecker') },
    ];
  })();
  const clubs = [...T.slice(0, 8), ...acadClubs];
  import('./jerseys.js').then((J) => {
    card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(232,196,106,.28);padding-bottom:10px;margin-bottom:14px">
      <div><div style="font-size:11px;letter-spacing:.14em;color:#e8c46a;font-weight:800">REPUBLIC ATHLETICS · OFFICIAL JERSEY & PLAYER SHOWCASE</div>
      <div style="font-size:19px;font-weight:800;font-family:Georgia,serif">Featured Players & Pro / Collegiate Kits</div></div>
      <button id="ps-close" style="background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:6px;padding:5px 11px;cursor:pointer">✕</button></div>
      <div id="ps-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:12px"></div>`;
    modal.append(card); document.body.append(modal);
    card.querySelector('#ps-close').onclick = () => modal.remove();
    const grid = card.querySelector('#ps-grid');
    for (const tm of clubs) {
      const kit = J.kitFor(tm), p = (tm.players && tm.players[0]) || { name: 'Captain ' + (tm.st || 'Republic'), reach: 88, speed: 86, nerve: 90 };
      const num = J.squadNumber(tm, p), tex = J.jerseyTexture(kit, p.name, num);
      const url = tex?.image?.toDataURL ? tex.image.toDataURL() : '';
      const tile = document.createElement('div');
      tile.style.cssText = 'background:rgba(255,255,255,.04);border:1px solid rgba(232,196,106,.28);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px;';
      tile.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:10px;letter-spacing:.1em;font-weight:800;color:${kit.trim}">${kit.short}</span>
        <span style="font-size:11px;font-weight:800;background:${kit.base};color:#fff;border:1px solid ${kit.trim};border-radius:4px;padding:1px 6px">#${num}</span></div>
        ${url ? `<img src="${url}" alt="${kit.name}" style="width:100%;height:96px;object-fit:cover;border-radius:6px;border:1px solid rgba(255,255,255,.15)" />` : ''}
        <div style="font-weight:800;font-size:14px">${p.name}</div>
        <div style="font-size:11px;color:#cbd5e1">${tm.name || kit.name}</div>
        <div style="font-size:11px;color:#e8c46a;display:flex;justify-content:space-between">
          <span>W–L: ${tm.w ?? 0}–${tm.l ?? 0}</span>
          <span>OVR ${Math.round(((p.reach || 85) + (p.speed || 85) + (p.nerve || 85)) / 3)}</span></div>`;
      grid.append(tile);
    }
  });
}


// ---- JAP-81: the Phone Stadium app. Everything that was on the floating bar, in one panel, drawn inside the phone.
// D-pad / arrow keys move the golden highlight, A / Enter press it, B / Escape / Backspace go back (the phone's own), mouse clicks work as usual.
export const STADIUM_FLOORS = [['Courtside', 0], ['Lower', 1], ['Sovereign', 2], ['Club', 3], ['Upper', 4], ['Catwalk', 5]];
export const stadiumFloorNow = () => curFloor;
export function stadiumHere() { return isInStands(); }
function liveFeed() {
  const G = G0, out = { title: 'KINGS BEND GROUND', a: '', b: '', sa: '', sb: '', status: '', lines: [], tables: [] };
  try {
    const gs = G?.groundScene?.();
    if (gs && gs.a) {
      out.a = gs.a; out.b = gs.b; out.sa = String(gs.sc?.[0] ?? 0); out.sb = String(gs.sc?.[1] ?? 0);
      out.status = gs.done ? 'FULL TIME' : 'LIVE';
      if (gs.pa) out.lines.push(gs.pa + ' v ' + (gs.pb || ''));
      if (gs.rally) out.lines.push('Rally of ' + gs.rally);
      if (gs.text) out.lines.push(gs.text);
      return out;
    }
  } catch (e) { /* */ }
  const L = G?.career?.s?.league;
  out.a = L?.teams?.[0]?.name || 'Nieuw Oranje Kings'; out.b = L?.teams?.[1]?.name || 'Vara Ironclads';
  out.sa = '0'; out.sb = '0'; out.status = 'NO MATCH ON COURT';
  const live = G?.broadcast?.onAir?.()?.live?.[0];
  if (live?.a?.name) { out.a = live.a.name; out.b = live.b?.name || out.b; out.sa = String(live.sc?.[0] ?? 0); out.sb = String(live.sc?.[1] ?? 0); out.status = 'ON AIR'; }
  return out;
}
export function stadiumFeed() {
  const f = liveFeed();
  // a field-sport match being attended (football / baseball / basketball / hockey): its score is read from the hidden pop-up scoreboard
  try {
    const box = document.getElementById('sportsattend'), sc = document.getElementById('attend-score');
    if (box && sc && box.style.display !== 'none') {
      f.field = { s0: document.getElementById('attend-score-0')?.textContent, s1: document.getElementById('attend-score-1')?.textContent, clock: document.getElementById('attend-clock')?.textContent || '', sit: document.getElementById('attend-situation')?.textContent || '', call: document.getElementById('attend-call')?.textContent || '', head: sc.firstElementChild?.textContent || '' };
    }
  } catch (e) { /* */ }
  const figs = (EX?.figs || []).slice(0, 8);
  f.players = figs.map((x, idx) => ({ num: x.player?.num ?? (7 + idx * 3), name: x.player?.name || ('Starter #' + (idx + 1)), club: x.team?.name || '', pts: x.player?.pts ?? '', aces: x.player?.aces ?? '' }));
  return f;
}
export function stadiumPanel(G, host, phone) {
  if (G) G0 = G;
  const doc = document, mk = (tag, css, text) => { const e = doc.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const btnCss = 'padding:9px 10px;border-radius:9px;border:1px solid rgba(232,114,28,.8);background:rgba(232,114,28,.18);color:#f6efe0;font:600 13px var(--sans,system-ui);cursor:pointer;text-align:center;';
  const head = (t) => { if (t) host.append(mk('div', 'margin:12px 2px 6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#e8c46a;', t)); };
  const grid = () => { const g = mk('div', 'display:grid;grid-template-columns:1fr 1fr;gap:6px;'); host.append(g); return g; };
  const button = (parent, label, fn, title) => { const b = mk('button', btnCss, label); b.type = 'button'; b.dataset.stadnav = '1'; if (title) b.title = title; b.onclick = (e) => { e.stopPropagation(); try { fn(); } catch (err) { console.warn('stadium app', err); } }; parent.append(b); return b; };
  host.classList.add('stadium-app');
  if (!doc.getElementById('jap81-stadnav')) { const st = mk('style'); st.id = 'jap81-stadnav'; st.textContent = '.stadfocus{outline:3px solid #ffd23f !important;outline-offset:2px;box-shadow:0 0 0 6px rgba(255,210,63,.28) !important}'; doc.head.append(st); }

  // live box feed
  const feed = mk('div', 'border:1px solid rgba(212,175,55,.6);border-radius:10px;padding:8px 10px;background:rgba(8,10,16,.9);color:#fff8ea;text-align:center;');
  host.append(feed);
  const paintFeed = () => {
    const f = stadiumFeed(); feed.replaceChildren();
    feed.append(mk('div', 'font:700 10px var(--sans,system-ui);letter-spacing:1.4px;color:#e8c46a;', f.title + ' \u00b7 ' + f.status));
    const row = mk('div', 'display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin:4px 0;');
    row.append(mk('div', 'font:800 13px var(--sans,system-ui);', f.a), mk('div', 'font:900 26px var(--sans,system-ui);color:#ffd23f;', f.sa + ' \u2013 ' + f.sb), mk('div', 'font:800 13px var(--sans,system-ui);', f.b));
    feed.append(row);
    for (const l of f.lines) feed.append(mk('div', 'font:600 12px var(--sans,system-ui);color:#cfe3ff;', l));
    if (f.field) {
      feed.append(mk('div', 'margin-top:6px;border-top:1px solid rgba(212,175,55,.35);padding-top:4px;font:800 13px var(--sans,system-ui);', (f.field.head + '  ' + (f.field.s0 ?? '') + ' \u2013 ' + (f.field.s1 ?? '') + '  ' + f.field.clock).trim()));
      if (f.field.sit) feed.append(mk('div', 'font:600 12px var(--sans,system-ui);color:#cfe3ff;', f.field.sit));
      if (f.field.call) feed.append(mk('div', 'font:700 12px var(--sans,system-ui);color:#ffe7a3;', f.field.call));
    }
    if (f.players.length) {
      const t = mk('table', 'width:100%;border-collapse:collapse;margin-top:6px;font:12px var(--sans,system-ui);');
      const tr = (cells, h) => { const r = mk('tr'); for (const c of cells) r.append(mk(h ? 'th' : 'td', 'padding:2px 4px;border-top:1px solid rgba(255,255,255,.08);text-align:center;', String(c))); return r; };
      t.append(tr(['#', 'Player', 'Club', 'Pts', 'Aces'], true));
      for (const p of f.players) t.append(tr([p.num, p.name, p.club, p.pts, p.aces]));
      feed.append(t);
    }
  };
  paintFeed();
  clearInterval(host._feedT);
  host._feedT = setInterval(() => { if (!host.isConnected || !phone?.isOpen || phone.app !== 'stadium') { clearInterval(host._feedT); return; } paintFeed(); }, 1000);

  let g;
  // the same sports the bar at the ground offers: switch the game in front of you without putting the phone down
  head('Watch');
  g = grid();
  for (const [k, lb] of [['football', 'Football'], ['baseball', 'Baseball'], ['basketball', 'Basketball'], ['hockey', 'Hockey']]) button(g, lb, () => { if (!G0?.attendance?.pick?.(k)) G0?.ui?.toast?.('Walk into a ground to watch ' + lb.toLowerCase() + '.', 'gold', 2400); }, 'Watch ' + lb.toLowerCase() + ' here');
  button(g, 'League match', () => G0?.attendance?.leave?.(), 'Put the court back for Court Pong');
  button(g, '\ud83d\udcca Standings', () => phone?.open?.('league'), 'Every sport\u2019s table');
  head('The stand');
  g = grid();
  button(g, '\ud83c\udf99 Speak Aloud', () => speakAloud(), 'Say something aloud to the stadium');
  button(g, 'Chant', () => spectator('chant'), 'Start a chant');
  button(g, 'Cheer', () => spectator('cheer'), 'Cheer with the crowd');
  button(g, 'Clap', () => spectator('clap'), 'Applaud with the crowd');
  const sayRow = mk('div', 'display:flex;gap:6px;margin-top:6px;');
  const inp = mk('input', 'flex:1;min-width:0;padding:7px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:#1a202c;color:#fff;');
  inp.type = 'text'; inp.maxLength = 140; inp.placeholder = 'Type what you call out\u2026'; inp.dataset.stadnav = '1';
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && inp.value.trim()) { spectator('speak', inp.value.trim()); inp.value = ''; } });
  sayRow.append(inp); button(sayRow, 'Say it', () => { if (inp.value.trim()) { spectator('speak', inp.value.trim()); inp.value = ''; } });
  host.append(sayRow);

  head('Seats');
  g = grid();
  const p = G0?.player;
  if (G0?.isClubOwner?.()) button(g, p?.seat?.ownerBench ? 'North Stand' : 'Team Bench (Owner)', () => { if (G0?.player?.seat?.ownerBench) G0?.takeGroundSeat?.(); else G0?.takeOwnerBench?.(); phone?.close?.(); }, 'Sit court-side on the team bench');
  STADIUM_FLOORS.forEach(([lb, idx]) => { const b = button(g, (idx + 1) + ' \u00b7 ' + lb, () => { goFloor(idx); phone?.close?.(); }, 'Go to floor ' + (idx + 1) + ': ' + lb); if (idx === curFloor) { b.style.background = 'rgba(232,114,28,.42)'; b.style.borderColor = 'rgba(232,114,28,.95)'; } });

  head('Ground office');
  g = grid();
  button(g, 'Ad Auction', () => G0?.adAuction?.open('kingsbend'), 'Bid on boards at any ground');
  button(g, 'Ref Commission', () => openRefCommissionModal(), 'Review referee accuracy and dismiss crooked officials');
  button(g, '\u2b50 Players', () => openPlayerShowcase(G0), 'Official Jersey & Player Showcase');
  button(g, '\ud83c\udfa8 Jerseys', () => openJerseyEditorModal(G0), 'Owner Team & Jersey Editor');
  button(g, 'Open Court Pickup', async () => {
    phone?.close?.();
    try {
      const CP = await import('./courtplay.js');
      const you = G0?.seed?.you?.name || 'You';
      const folk = (G0?.seed?.npcs || []).filter((n) => n?.name && n.name !== you);
      const opp = folk.length ? folk[Math.floor(Math.random() * folk.length)].name : 'City Challenger';
      const plan = { comp: 'pickup', youSide: 0, A0: { id: 'openA', name: 'Open Court \u00b7 Home', col: '#d8681a', st: 'Kings Bend' }, B0: { id: 'openB', name: 'Open Court \u00b7 Challengers', col: '#1c4f8a', st: 'Esopus' }, PA: { name: you, ovr: 82 }, PB: { name: opp, ovr: 76 }, M: { key: 'pickup-' + Date.now(), pickup: true }, pickup: true };
      CP.playOnCourt(G0, plan, { pickup: true });
    } catch (err) { G0?.ui?.toast?.('Open Court ready \u2014 step onto the court to start a pickup rally!', 'gold', 3200); }
  });

  host.append(mk('div', 'height:12px;'));
  const closeB = mk('button', btnCss + 'width:100%;border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.12);', '\u2715 Close');
  closeB.type = 'button'; closeB.dataset.stadnav = '1'; closeB.onclick = (e) => { e.stopPropagation(); phone?.close?.(); };
  host.append(closeB);
  host.append(mk('div', 'margin-top:8px;font:600 11px var(--sans,system-ui);color:#e8c46a;opacity:.85;text-align:center;', 'D-pad / arrows move \u00b7 A / Enter select \u00b7 B / Esc back'));
}
