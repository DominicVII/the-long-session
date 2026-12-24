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

function buildCrowd() {
  const seats = ST.seats, r = rng('stadium-crowd'), n = seats.length;
  const geo = crowdGeometry(), grp = ST.group;
  const mk = (g) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, vertexColors: true }), n); m.frustumCulled = false; m.castShadow = false; grp.add(m); return m; };
  // paint a clean procedural human face texture onto the instanced crowd heads (tinted per-person by skin instanceColor)
  const fc = document.createElement('canvas'); fc.width = 256; fc.height = 128; const fx = fc.getContext('2d');
  fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, 256, 128);
  // SphereGeometry UV: +z front of face sits at u = 0.25 (x = 64), equator at v = 0.5 (y = 64)
  const drawFaceAt = (cx) => {
    // soft cheek & brow shading
    fx.fillStyle = 'rgba(180,95,85,0.22)';
    fx.beginPath(); fx.ellipse(cx - 18, 72, 10, 6, 0, 0, Math.PI * 2); fx.fill();
    fx.beginPath(); fx.ellipse(cx + 18, 72, 10, 6, 0, 0, Math.PI * 2); fx.fill();
    // eyebrows
    fx.strokeStyle = '#2a1d14'; fx.lineWidth = 3.2; fx.lineCap = 'round';
    fx.beginPath(); fx.moveTo(cx - 22, 48); fx.quadraticCurveTo(cx - 14, 44, cx - 6, 48); fx.stroke();
    fx.beginPath(); fx.moveTo(cx + 6, 48); fx.quadraticCurveTo(cx + 14, 44, cx + 22, 48); fx.stroke();
    // eyes (white sclera + dark iris + bright catchlight)
    for (const dx of [-14, 14]) {
      fx.fillStyle = '#f8f6f2'; fx.beginPath(); fx.ellipse(cx + dx, 58, 6.5, 4.2, 0, 0, Math.PI * 2); fx.fill();
      fx.fillStyle = '#263445'; fx.beginPath(); fx.arc(cx + dx, 58, 3.2, 0, Math.PI * 2); fx.fill();
      fx.fillStyle = '#090b10'; fx.beginPath(); fx.arc(cx + dx, 58, 1.7, 0, Math.PI * 2); fx.fill();
      fx.fillStyle = '#ffffff'; fx.beginPath(); fx.arc(cx + dx - 1.1, 56.8, 0.9, 0, Math.PI * 2); fx.fill();
    }
    // nose bridge & tip
    fx.strokeStyle = 'rgba(90,55,40,0.45)'; fx.lineWidth = 2.2;
    fx.beginPath(); fx.moveTo(cx, 56); fx.lineTo(cx - 2, 70); fx.lineTo(cx + 3, 71); fx.stroke();
    // mouth / lips
    fx.strokeStyle = '#8b4540'; fx.lineWidth = 3;
    fx.beginPath(); fx.moveTo(cx - 10, 82); fx.quadraticCurveTo(cx, 86, cx + 10, 82); fx.stroke();
  };
  drawFaceAt(64);
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace;
  CROWD.body = mk(geo.body);
  {
    const hm = new THREE.InstancedMesh(geo.skinG, new THREE.MeshStandardMaterial({ color: 0xffffff, map: faceTex, roughness: 0.72 }), n);
    hm.frustumCulled = false; hm.castShadow = false; grp.add(hm); CROWD.head = hm;
  }
  CROWD.hair = mk(geo.hairG);
  const am = new THREE.InstancedMesh(geo.arms, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }), n); am.frustumCulled = false; grp.add(am); CROWD.arms = am;
  const coats = [0xe8721c, 0xe8721c, 0xd8681a, 0xf08a34, 0x1b1e26, 0x2a2d33, 0x3a3f47, 0x4a3b2e, 0x2e3a4a, 0x5a5e66, 0xd4af37, 0x7a6a55, 0x8a8f96, 0x31402f, 0xf1ece0, 0x6a1f2b];
  const skins = [0xecc9b0, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624, 0xe8c0a2], hairs = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45, 0x6e6e6e, 0xa8a8a8, 0x2b1d14, 0xb9925e];
  const c = new THREE.Color(); let i = 0;
  for (const s of seats) {
    if (r() > 0.94) continue;
    const coat = coats[Math.floor(r() * coats.length)];
    CROWD.who.push({ i, s, coat, phase: r() * Math.PI * 2, scarf: r() < 0.3 });
    CROWD.body.setColorAt(i, c.set(coat)); CROWD.arms.setColorAt(i, c.set(coat));
    CROWD.head.setColorAt(i, c.set(skins[Math.floor(r() * skins.length)])); CROWD.hair.setColorAt(i, c.set(hairs[Math.floor(r() * hairs.length)]));
    i++;
  }
  for (const m of [CROWD.body, CROWD.head, CROWD.hair, CROWD.arms]) { m.count = i; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  CROWD.n = i;
  // Place 16 real everyday street-character spectators (buildCharacter) along the front Club Deck & Sovereign's Box rows
  try {
    const vipSpots = [
      [636 - 4.5, 6.22, 30 - 20.5, 0], [636 - 2.2, 6.22, 30 - 20.5, 0], [636 + 2.2, 6.22, 30 - 20.5, 0], [636 + 4.5, 6.22, 30 - 20.5, 0],
      [636 - 7.5, 6.22, 30 - 19.6, 0.15], [636 + 7.5, 6.22, 30 - 19.6, -0.15],
      [636 - 11.5, 6.22, 30 - 17.8, 0.35], [636 + 11.5, 6.22, 30 - 17.8, -0.35],
      [636 - 18.2, 6.22, 30 - 4.5, Math.PI / 2], [636 - 18.2, 6.22, 30 + 4.5, Math.PI / 2],
      [636 + 18.2, 6.22, 30 - 4.5, -Math.PI / 2], [636 + 18.2, 6.22, 30 + 4.5, -Math.PI / 2],
      [636 - 5.5, 6.22, 30 + 20.2, Math.PI], [636 - 1.8, 6.22, 30 + 20.2, Math.PI], [636 + 1.8, 6.22, 30 + 20.2, Math.PI], [636 + 5.5, 6.22, 30 + 20.2, Math.PI],
    ];
    vipSpots.forEach(([vx, vy, vz, yaw], idx) => {
      const rig = buildCharacter(randomLook('stad-vip:' + idx, { fem: idx % 2 === 1 }), { detail: 1 });
      rig.mesh.position.set(vx, vy, vz);
      rig.mesh.rotation.y = yaw;
      grp.add(rig.mesh);
    });
  } catch (e) { console.warn('vip spectators', e); }
}

const MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1), QA = new THREE.Quaternion();
function animateCrowd(t) {
  if (!CROWD.who.length) return;
  if (CROWD.mode !== 'idle' && CROWD.mode !== 'hush' && t > CROWD.modeUntil) { CROWD.mode = CROWD.hush ? 'hush' : 'idle'; emit('mode', CROWD.mode); }
  const mode = CROWD.mode;
  for (const w of CROWD.who) {
    const s = w.s, ph = w.phase; let dy = 0, lean = 0, armUp = 0, sway = 0, stand = 0;
    if (mode === 'roar') { const u = Math.max(0, Math.sin(t * 9 + ph)); dy = u * 0.32; armUp = 2.75 + Math.sin(t * 11 + ph) * 0.15; }
    else if (mode === 'cheer') { dy = Math.max(0, Math.sin(t * 6 + ph)) * 0.12; armUp = 1.2 + Math.max(0, Math.sin(t * 12 + ph)) * 1.4; }
    else if (mode === 'clap') { armUp = 0.95; lean = Math.sin(t * 10 + ph * 0.2) * 0.04; }
    else if (mode === 'chant') { sway = Math.sin(t * 3.4) * 0.09; armUp = 1.9 + Math.sin(t * 3.4 + 0.3) * 0.25; dy = Math.max(0, Math.sin(t * 3.4)) * 0.05; }
    else if (mode === 'gasp') { lean = -0.12; armUp = 0.6; }
    else if (mode === 'hush') { lean = 0.16; armUp = 0.25; }
    else { sway = Math.sin(t * 0.9 + ph) * 0.025; armUp = 0.35 + Math.sin(t * 1.3 + ph) * 0.08; if (((t * 0.35 + ph) % 23) < 0.9) { armUp = 2.4; dy = 0.08; } }   // idle: now and then someone waves
    void stand;
    E.set(lean, s.yaw, sway, 'YXZ'); Q.setFromEuler(E);
    const seatY = s.y + 0.44;
    P.set(s.x, seatY + dy, s.z); MX.compose(P, Q, SC);
    CROWD.body.setMatrixAt(w.i, MX); CROWD.head.setMatrixAt(w.i, MX); CROWD.hair.setMatrixAt(w.i, MX);
    // clamp raised arms beneath overhead decks so hands never poke through the Club or Upper deck floor
    const clubY = ST?.CLUB ?? 4.8, upY = ST?.UP0 ?? 8.9;
    if ((seatY < clubY && seatY + 1.25 > clubY) || (seatY < upY && seatY + 1.25 > upY)) { armUp = Math.min(armUp, 0.7); dy = Math.min(dy, 0.04); }
    // arms: hang from shoulder (-0.26); rotating by -armUp raises them UP cleanly into the air, never through the floor
    E.set(-armUp + lean, s.yaw, sway, 'YXZ'); QA.setFromEuler(E);
    P.set(s.x, seatY + dy + 0.5, s.z); MX.compose(P, QA, SC);
    CROWD.arms.setMatrixAt(w.i, MX);
  }
  for (const m of [CROWD.body, CROWD.head, CROWD.hair, CROWD.arms]) m.instanceMatrix.needsUpdate = true;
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
      <div style="font-size:12px;opacity:.88;margin-bottom:8px">Active Crew Accuracy: <b>${avgAcc}%</b> · Low-accuracy refs blow close calls until the Committee removes them and appoints clean replacements.</div>
      ${rows}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(212,175,55,.3)">
        <div style="font:700 13px Georgia,serif;color:#f4c65d;margin-bottom:6px">League Committee Rules</div>
        ${(rc.rules ||= []).map((rl) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:12px;"><span>${rl.name}</span><button data-rule="${rl.id}" style="background:${rl.on ? '#265a3e' : 'rgba(255,255,255,.12)'};color:#fff;border:0;border-radius:4px;padding:3px 9px;cursor:pointer;font-size:11px;font-weight:600">${rl.on ? 'ENACTED' : 'PROPOSE'}</button></div>`).join('')}
      </div>
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.12);font-size:11px;opacity:.75">${(rc.log || []).slice(-3).join('<br>')}</div>`;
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

// ---- Competitive Court & Center-Net Advertising Auction (businesses & benefactors bid for prime court & net slots)
const AD_BIDDERS = [
  { name: 'ESOPUS POWER & LIGHT', tag: 'BRIGHTENING THE VALLEY', bg: '#142640', fg: '#f4c65d' },
  { name: 'NIEUW ORANJE MOTORS', tag: 'BUILT FOR THE RIVER ROAD', bg: '#c85a14', fg: '#fff8ec' },
  { name: 'HUDSON VALLEY TRUST', tag: 'CAPITAL OF THE REPUBLIC', bg: '#19352a', fg: '#e7cf8b' },
  { name: 'KINGS BEND UNION LOCAL 7', tag: 'SOLIDARITY ON EVERY COURT', bg: '#7a1c22', fg: '#f8e9d2' },
  { name: 'THE ESOPUS COURIER', tag: 'PRINTED DAILY SINCE YEAR ONE', bg: '#1e1c1a', fg: '#f0e6d2' },
  { name: 'AURELIS RAIL LINES', tag: 'COAST TO CAPITOL EXPRESS', bg: '#22314a', fg: '#e8721c' },
  { name: 'RIVERVUE GRAND HOTEL', tag: 'ESOPUS WATERFRONT SUITES', bg: '#47202b', fg: '#e8c474' },
  { name: 'VAN DER BILT SHIPPING', tag: 'HUDSON CARGO & PACKET LINE', bg: '#203244', fg: '#e9c878' },
];
function ensureStadiumAds() {
  if (!G0) return null;
  G0.world ||= {};
  if (!G0.world.stadiumAds) {
    G0.world.stadiumAds = {
      slots: {
        net: { label: 'Center Net', holder: AD_BIDDERS[0].name, tag: AD_BIDDERS[0].tag, bg: AD_BIDDERS[0].bg, fg: AD_BIDDERS[0].fg, bid: 45000, log: ['Esopus Power & Light opened Center Net at $45,000'] },
        courtNorth: { label: 'North Court Apron', holder: AD_BIDDERS[1].name, tag: AD_BIDDERS[1].tag, bg: AD_BIDDERS[1].bg, fg: AD_BIDDERS[1].fg, bid: 28000, log: ['Nieuw Oranje Motors took North Apron at $28,000'] },
        courtSouth: { label: 'South Court Apron', holder: AD_BIDDERS[2].name, tag: AD_BIDDERS[2].tag, bg: AD_BIDDERS[2].bg, fg: AD_BIDDERS[2].fg, bid: 28000, log: ['Hudson Valley Trust took South Apron at $28,000'] },
      },
      lastAuctionAt: 0,
      revenue: 101000,
    };
  }
  return G0.world.stadiumAds;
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

function drawStadiumAds() {
  const ads = ensureStadiumAds();
  const spots = ST?.adSpots;
  if (!ads || !spots) return;
  if (spots.net) {
    const { x, c, t } = spots.net, W = c.width, H = c.height, s = ads.slots.net;
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(20,24,28,0.48)'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(235,232,222,0.28)'; x.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 18) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
    for (let gy = 0; gy < H; gy += 16) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
    x.fillStyle = s.bg; x.fillRect(150, 22, W - 300, H - 44);
    x.strokeStyle = s.fg; x.lineWidth = 3; x.strokeRect(152, 24, W - 304, H - 48);
    x.fillStyle = s.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 38px Georgia, serif'; x.fillText(s.holder, W / 2, H / 2 - 10);
    x.font = '600 18px system-ui, sans-serif'; x.fillText(s.tag + '  ·  $' + (s.bid || 0).toLocaleString(), W / 2, H / 2 + 24);
    t.needsUpdate = true;
  }
  for (const key of ['courtNorth', 'courtSouth']) {
    const sp = spots[key], s = ads.slots[key]; if (!sp || !s) continue;
    const { x, c, t } = sp, W = c.width, H = c.height;
    x.fillStyle = s.bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = s.fg; x.lineWidth = 6; x.strokeRect(6, 6, W - 12, H - 12);
    x.fillStyle = s.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 54px Georgia, serif'; x.fillText(s.holder, W / 2, H / 2 - 18);
    x.font = '600 24px system-ui, sans-serif'; x.fillText(s.tag + '  ·  SPONSOR BID $' + (s.bid || 0).toLocaleString(), W / 2, H / 2 + 34);
    t.needsUpdate = true;
  }
}
function tickStadiumAdAuction(now) {
  const ads = ensureStadiumAds(); if (!ads) return;
  if (now - (ads.lastAuctionAt || 0) < 42) return;
  ads.lastAuctionAt = now;
  const keys = ['net', 'courtNorth', 'courtSouth'];
  const k = keys[Math.floor(Math.random() * keys.length)];
  const slot = ads.slots[k];
  const rival = AD_BIDDERS[Math.floor(Math.random() * AD_BIDDERS.length)];
  if (rival.name === slot.holder) return;
  const raise = 2500 + Math.floor(Math.random() * 6) * 1500;
  slot.bid = Math.min(250000, (slot.bid || 25000) + raise);
  slot.holder = rival.name; slot.tag = rival.tag; slot.bg = rival.bg; slot.fg = rival.fg;
  slot.log = (slot.log || []).slice(-5);
  slot.log.push(rival.name + ' outbid for ' + slot.label + ' ($' + slot.bid.toLocaleString() + ')');
  ads.revenue = (ads.revenue || 0) + raise;
  drawStadiumAds(); drawStatsBoard(G0, G0?.broadcast?.onAir?.()?.live?.[0]);
}
function openAdAuctionModal() {
  const _air = G0?.broadcast?.onAir?.();
  if (_air?.live?.length) {
    G0?.ui?.toast?.('Ad Auction is closed during live play — bidding reopens at intermission and pre-game.', 'gold', 3800);
    return;
  }
  const ads = ensureStadiumAds(); if (!ads) return;
  let m = document.getElementById('stadadmodal'); if (m) { m.remove(); return; }
  m = document.createElement('div'); m.id = 'stadadmodal';
  m.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:260;width:min(520px,92vw);background:rgba(12,14,20,.96);color:#f3ead8;border:1px solid rgba(212,175,55,.65);border-radius:10px;padding:16px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 18px 48px rgba(0,0,0,.65);';
  const youName = (G0?.seed?.you?.name || 'SOVEREIGN HOUSE').toUpperCase();
  const render = () => {
    const rows = Object.entries(ads.slots).map(([k, s]) => {
      const next = (s.bid || 25000) + 5000;
      return `<div style="padding:10px;margin:8px 0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div><div style="font-weight:700;color:#f4c65d">${s.label}</div><div>Held by <b>${s.holder}</b> · $${(s.bid || 0).toLocaleString()}</div><div style="font-size:11px;opacity:.7">${(s.log || []).slice(-1)[0] || ''}</div></div>
        <button data-bid="${k}" style="background:#d46b1a;color:#fff;border:0;border-radius:5px;padding:7px 11px;cursor:pointer;font-weight:700;white-space:nowrap;">Outbid $${next.toLocaleString()}</button>
      </div>`;
    }).join('');
    m.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="font:700 15px Georgia,serif;color:#f4c65d">Court & Center-Net Ad Rights</div><button id="stadadclose" style="background:transparent;color:#ccc;border:1px solid rgba(255,255,255,.25);border-radius:4px;padding:2px 8px;cursor:pointer">✕</button></div>
      <div style="font-size:12px;opacity:.85;margin-bottom:6px">Businesses & benefactors compete live for the Center Net and Court Apron ads. Stadium ad revenue: <b>$${(ads.revenue || 0).toLocaleString()}</b></div>${rows}`;
    m.querySelector('#stadadclose').onclick = () => m.remove();
    m.querySelectorAll('[data-bid]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.bid, s = ads.slots[k], next = (s.bid || 25000) + 5000;
        s.bid = next; s.holder = youName; s.tag = 'OFFICIAL STADIUM PARTNER'; s.bg = '#b85012'; s.fg = '#fff7e6';
        s.log = (s.log || []).slice(-5); s.log.push(youName + ' won ' + s.label + ' at $' + next.toLocaleString());
        ads.revenue = (ads.revenue || 0) + 5000;
        drawStadiumAds(); drawStatsBoard(G0, G0?.broadcast?.onAir?.()?.live?.[0]); render();
        G0?.note?.(youName + ' claimed ' + s.label + ' ad rights for $' + next.toLocaleString() + '.');
      };
    });
  };
  render(); document.body.appendChild(m);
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
  for (const rb of ST.ribbons) {
    const x = rb.x, W = rb.c.width, H = rb.c.height;
    x.fillStyle = '#14161c'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#e8721c'; x.fillRect(0, 0, W, 10); x.fillRect(0, H - 10, W, 10);
    x.font = '800 104px Georgia, serif'; x.textBaseline = 'middle';
    const msg = '   \u265b  NIEUW ORANJE KINGS   \u265b   KINGS BEND GROUND   \u265b   THE NATIONAL GROUND   \u265b   PONG LEAGUE   ';
    const mw = x.measureText(msg).width;
    for (let k = -1; k < 3; k++) { const px = k * mw - (scroll % mw); x.fillStyle = '#f0cc5a'; x.fillText(msg, px, H / 2 + 4); }
    rb.t.needsUpdate = true;
  }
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
let bar = null;
function ui() {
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
  const flLabels = [['Court', 0], ['Club', 1], ['Upper', 2], ['Overhead', 3]];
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
  const adBtn = document.createElement('button'); adBtn.textContent = 'Ad Auction'; adBtn.title = 'Bid on Center Net & Court advertising';
  adBtn.style.cssText = 'background:rgba(212,175,55,.22);color:#f7dfa0;border:1px solid rgba(212,175,55,.55);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:600;';
  adBtn.onclick = () => openAdAuctionModal();
  const refBtn = document.createElement('button'); refBtn.textContent = 'Ref Commission'; refBtn.title = 'Review referee accuracy % and dismiss crooked officials';
  refBtn.style.cssText = 'background:rgba(255,255,255,.12);color:#f3ead8;border:1px solid rgba(255,255,255,.32);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:600;';
  refBtn.onclick = () => openRefCommissionModal();
  const showBtn = document.createElement('button'); showBtn.textContent = '⭐ Players'; showBtn.title = 'Official Jersey & Player Showcase';
  showBtn.style.cssText = 'background:rgba(251,191,36,.24);color:#fde68a;border:1px solid rgba(251,191,36,.6);border-radius:4px;padding:4px 9px;font-size:11px;cursor:pointer;font-weight:700;';
  showBtn.onclick = () => openPlayerShowcase(G);
  const jeBtn = document.createElement('button'); jeBtn.textContent = '🎨 Jerseys'; jeBtn.title = 'Owner Team & Jersey Editor';
  jeBtn.style.cssText = showBtn.style.cssText;
  jeBtn.onclick = () => openJerseyEditorModal(G);
  bar.append(adBtn, refBtn, showBtn, jeBtn, xHint);
  document.body.append(bar);
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'KeyX' && isInStands() && !G0?.ui?.busy && !G0?.talking && !document.getElementById('phone')?.classList.contains('open')) {
      e.preventDefault(); e.stopPropagation(); setArenaMenu(!arenaMenu); return;
    }
    if (arenaMenu && e.key === 'Escape') setArenaMenu(false);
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
function speakAloud() {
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
  say(G, `Stadium \u2014 ${f.label}`);
}
let arenaMenu = false;
function isInStands() {
  const G = G0, p = G?.player, S = G?.city?.stadium; if (!S || !p?.body?.pos) return false;
  const px = p.body.pos.x, pz = p.body.pos.z;
  return !!(p.seat?.ground || p.seat?.ownerBench || (px >= S.x0 - 4 && px <= S.x1 + 4 && pz >= S.z0 - 4 && pz <= S.z1 + 4));
}
export function setArenaMenu(on) {
  arenaMenu = !!on;
  const G = G0;
  if (arenaMenu) {
    if (G) G._noMenuOnUnlock = true;
    try { G?.input?.releaseLock?.(); } catch (e) { }
    try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch (e) { }
    setTimeout(() => { if (G) G._noMenuOnUnlock = false; }, 350);
    if (bar) { bar.style.display = 'flex'; bar.style.zIndex = '55'; bar.style.border = '2px solid #f2b749'; bar.style.boxShadow = '0 8px 30px rgba(0,0,0,.65)'; }
    const cl = document.getElementById('stadiummenuclose'), xh = document.getElementById('stadiumxhint');
    if (cl) cl.style.display = 'inline-block'; if (xh) xh.style.display = 'none';
  } else {
    if (bar) { bar.style.display = 'none'; bar.style.zIndex = '38'; bar.style.border = '1px solid rgba(212,175,55,.75)'; bar.style.boxShadow = 'none'; }
    const cl = document.getElementById('stadiummenuclose'), xh = document.getElementById('stadiumxhint');
    if (cl) cl.style.display = 'none'; if (xh) xh.style.display = 'inline';
    try { const cv = document.querySelector('canvas'); if (cv && !G?.ui?.open && !G?.ui?.busy && !document.getElementById('phone')?.classList.contains('open')) cv.requestPointerLock?.(); } catch (e) { }
  }
}
let prevPad = {};
function pollStadiumPad() {
  if (!isInStands()) { if (arenaMenu) setArenaMenu(false); prevPad = {}; return; }
  const G = G0; if (!G || G.ui?.open || document.getElementById('phone')?.classList.contains('open')) return;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find((p) => p && p.connected); if (!gp) return;
  const hit = (b) => { const on = !!gp.buttons?.[b]?.pressed; const edge = on && !prevPad[b]; prevPad[b] = on; return edge; };
  if (hit(2)) { setArenaMenu(!arenaMenu); return; }
  if (arenaMenu && hit(1)) { setArenaMenu(false); return; }
  if (hit(12)) speakAloud();
  else if (hit(15)) spectator('chant');
  else if (hit(13)) spectator('cheer');
  else if (hit(14)) spectator('clap');
  else if (hit(4)) goFloor(curFloor - 1);
  else if (hit(5)) goFloor(curFloor + 1);
}
function seatedBar() {
  ui(); if (!bar) return;
  const G = G0, p = G.player, S = G.city?.stadium; if (!S || !p?.body?.pos) { bar.style.display = 'none'; return; }
  const px = p.body.pos.x, pz = p.body.pos.z;
  const inStands = p.seat?.ground || p.seat?.ownerBench || (px >= S.x0 - 4 && px <= S.x1 + 4 && pz >= S.z0 - 4 && pz <= S.z1 + 4);
  const busy = document.getElementById('courton') || document.getElementById('pongtv') || document.getElementById('courtdesk');
  const bb = document.getElementById('ownerbenchbtn');
  if (bb) { const own = !!G.isClubOwner?.(); bb.style.display = own ? 'inline-block' : 'none'; bb.textContent = p.seat?.ownerBench ? 'North Stand' : 'Team Bench (Owner)'; }
  if (!inStands || busy) { if (arenaMenu) setArenaMenu(false); bar.style.display = 'none'; } else { bar.style.display = arenaMenu ? 'flex' : 'none'; }
  if (inStands && !busy && ST?.floors) {
    const py = p.body.pos.y; let best = 0, bd = 1e9;
    ST.floors.forEach((f, idx) => { const d = Math.abs(py - f.y); if (d < bd) { bd = d; best = idx; } });
    curFloor = best;
    bar.querySelectorAll('#stadiumfloors button').forEach((b) => { const on = Number(b.dataset.fl) === best; b.style.background = on ? 'rgba(232,114,28,.42)' : 'rgba(255,255,255,.08)'; b.style.borderColor = on ? 'rgba(232,114,28,.95)' : 'rgba(255,255,255,.25)'; });
  }
}

// ---- lifecycle
export function initStadiumLife(G) {
  if (G0 === G) return; G0 = G;
  try { ST = buildStadium(G); } catch (e) { console.warn('stadium', e); }
  if (!ST) return;
  try { buildCrowd(); } catch (e) { console.warn('stadium crowd', e); }
  try { drawStadiumAds(); drawStatsBoard(G0, G0?.broadcast?.onAir?.()?.live?.[0]); } catch (e) { console.warn('stadium ads', e); }
  CA = new CrowdAudio(G);
  G.stadiumLife = { react, spectator, crowdMode, crowdCount, drawScreens, exhibitionFigs, goFloor, audio: () => CA }; G.stadiumFloor = goFloor;
  let last = 0, uiT = 0, scrT = 0, idle = true;
  (G.tickers ||= []).push(() => {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (last || now)); last = now;
    const p = G.player?.body?.pos, S = G.city?.stadium; if (!p || !S) return;
    const d = Math.hypot(p.x - S.cx, p.z - S.cz);
    ST.group.visible = d < 900;
    if (d > 420) { if (CA?.on) CA.setOn(false); exhibition(false); if (bar) bar.style.display = 'none'; return; }
    animateCrowd(now);
    tickStadiumAdAuction(now);
    idle = !G._groundMatchOn;
    exhibition(idle && !(G.rallyLive));
    if (EX) EX.figs.forEach((f, i) => f.update(now + i, 'ready'));
    if (now - scrT > 0.12 && idle) { scrT = now; drawIdle(now); }
    if (CA) { if (!CA.on) CA.setOn(true); CA.setEnergy(CROWD.energy * (1 - Math.min(1, Math.max(0, d - 30) / 200)), CROWD.mode === 'hush'); }
    pollStadiumPad();
    if (now - uiT > 0.4) { uiT = now; seatedBar(); }
    void dt;
  });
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
  const clubs = [
    ...T.slice(0, 8),
    { acad: 'naval', name: 'Naval Academy Admirals', st: 'River Road', players: [{ name: 'Midshipman Sterling', reach: 94, speed: 91, nerve: 96 }] },
    { acad: 'college', name: 'Military College Generals', st: 'Esopus', players: [{ name: 'Cadet Captain Vance', reach: 93, speed: 92, nerve: 95 }] },
    { acad: 'airforce', name: 'Air Force Academy Bombers', st: 'Highlands', players: [{ name: 'Cadet Major Hayes', reach: 92, speed: 94, nerve: 93 }] },
  ];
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
