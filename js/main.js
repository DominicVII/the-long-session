// One Nation, Under, ME. — Next Gen. Boot, world assembly and the frame loop.
// For later, virtual reality: three.js can put this world in a headset (renderer.xr, WebXR) once headsets and
// browsers can hold the frame rate it needs. Kept as a note, not built: see NEXT-GEN.md, "Notes for later".
import * as RB from './game/ribbons.js';
import * as THREE from 'three';
import { nightly } from './game/enginemind.js';
import { founderLookOf } from './game/founder.js';
import { startClassic, keepOriginal } from './game/classic.js';
import { startOffices } from './game/offices.js';
import { startLives } from './game/topics.js';
import { startAcademy } from './game/academy.js';
import { startPlaces } from './game/places.js';
import { startResearch } from './game/research.js';
import { agiDay } from './game/agi.js';
import { startAgiWorks } from './world/agiworks.js';
import { startProceedings } from './game/proceedings.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Renderer } from './render/renderer.js';
import { PerfSupervisor, disposeObject } from './render/perf.js';
import { startPortraits } from './render/portraitstudio.js';
import { startChainWalls, startArtFinish } from './world/chainwall.js';   // JAP-98
import { buildMaterials, weather } from './world/materials.js';
import { Sky } from './world/sky.js';
import { installNaturalWeather } from './game/natural_weather.js';   // JAP-95
import { Physics, Props } from './physics.js';
import { Builder, STREAM } from './world/kit.js';
import { buildCapitol, insideCapitol } from './world/capitol.js';
import { buildCity, inWater } from './world/city.js';
import { placeFirstConsulStatues } from './world/consulstatue.js';   // JAP-85
import { installHonored } from './world/honored.js';   // JAP-105
import { createFirstPersonGesture } from './actors/fpgesture.js';   // JAP-105
import { buildFestive, buildTrees, buildFlags, updateFlags, updateDoors, buildBronze, buildNicheStatues, LightPool } from './world/dressing.js';
import { buildCharacter, pinFor, CHAR_LIGHT, sexOfName, realifyPending, judicialRobeLook, IDENT } from './actors/rig.js';
import { installIdentity } from './game/commands.js';
import { Animator } from './actors/anim.js';
import { Player } from './actors/controller.js';
import { Cast, Nav } from './actors/npc.js';
import { StreetCrowd } from './actors/streetcrowd.js';
import { townNight } from './world/towndetail.js';
import { makeSmoke, makeSpray } from './world/smoke.js';
import { makeStreetBits } from './world/streetbits.js';
import { Realism } from './world/realism.js';
import { CameraRig } from './camera.js';
import { Input } from './input.js';
import { Car, Traffic, carMesh } from './vehicle.js';
import { Career } from './game/state.js';
import { startRegalia, playerService, playerArmyRank } from './game/regalia.js';
import { Director } from './game/director.js';
import { startCabinetGaze } from './game/cabinetgaze.js';
import { startOrigins } from './game/origins.js';
import { talkTo, shortBill } from './game/talk.js';
import { delegationScene } from './game/scenes.js';
import { housePanels } from './game/scenes.js';
import { UI } from './ui/ui.js';
import { Saver } from './game/save.js';
import { seedFromSave, freshSeed, harden, worldKey } from './game/seed.js';
import { LiveTalk } from './game/livetalk.js';
import { Minds } from './game/minds.js';
import { Radio } from './radio.js';
import { Voices } from './game/voices.js';
import { preloadFamilyAdapters, setFamilyAdapters } from './game/family_adapter.js';
import { inheritAppearance, inheritAppearanceFromParents, inheritPersonality } from './game/family_heredity.js';
import { familyDialogueContext, generateFamilyLine, reactToFamilyEvent, checkFamilyGreeting } from './game/family_dialogue.js';
import { startPadNav } from './ui/padnav.js';
import { careerOf, applyTitle, officeGoals, headSigns } from './game/careers.js';
import { Phone } from './ui/phone.js';
import { initGamepad } from './game/gamepad.js';
import { Menu } from './ui/menu.js';
import { Minimap } from './ui/minimap.js';
import { keepScroll } from './ui/keepscroll.js';
keepScroll();
import { Sound } from './audio.js';
import { $, el, clear, sleep, clamp, bus, wrapAngle, fmtTime, dateOf, holidaysFor } from './util.js';

const G = (window.__onu = { ready: false, errors: [], trace: new URLSearchParams(location.search).has('trace') ? [] : null });
const store = { get(k, d) { try { const v = localStorage.getItem('onu-next:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('onu-next:' + k, JSON.stringify(v)); } catch (e) { /* storage off */ } } };
G.store = store;
window.addEventListener('error', (e) => { G.errors.push(String(e.message || e)); });
window.addEventListener('unhandledrejection', (e) => { G.errors.push(String(e.reason?.stack || e.reason)); });

const RATE = 840 / 8100; // game minutes per real second at 1x (8:00–22:00 in two and a quarter hours)
const SPEEDS = [1, 3, 8];
const START = { x: 21.2, y: 3.35, z: 20.2, yaw: Math.PI }; // the press room dais, just after the eleven o'clock briefing

async function boot() {
  const bar = $('#boot-bar'), stage = $('#boot-stage');
  const step = async (p, s) => { bar.style.width = Math.round(p * 100) + '%'; stage.textContent = s; await sleep(0); };
  await step(0.02, 'Reading the record…');
  const militaryModels = import('./world/military_models.js').catch((e) => { console.warn('military models', e); return null; });
  militaryModels.then((m) => m?.preloadMilitaryModels());
  // the world: one you brought in from the original game or began anew, else the bundled day-541 record
  startPadNav(G);
  const res = await fetch('data/aurelis-541.json');
  const base = await res.json();
  const saver = G.saver = new Saver(G);
  const own = await saver.loadWorld();
  const seed = own ? harden(own) : base;
  // a person speaks for their own state: a line of theirs naming another state as home is turned to their own
  try { const SN = (seed.states || []).map((x) => x.n).filter(Boolean);
    for (const p of seed.people || []) { if (!p.state || !p.lines) continue; for (const k of Object.keys(p.lines)) { const v = p.lines[k]; if (typeof v !== 'string') continue;
      p.lines[k] = v.replace(new RegExp(`\\b(In|From|Back in|Back home in|We in|Us in|the people of|my people in|home in) (${SN.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g'), (m0, pre, st) => (st === p.state ? m0 : `${pre} ${p.state}`)); } } } catch (e) { console.warn('homes', e); }
  // which Congress sits: the one the save began in, moved on by every general election since
  G.congressNo = () => { const e = G.career?.s?.election?.congress; return e ? e - 1 : (G.seed?.clock?.congress || 1); };
  G.congressName = () => { const n = G.congressNo(), v = n % 100; return `${n}${v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'} Congress`; };
  G.seed = seed; G.baseSeed = base; saver.worldKey = worldKey(seed); saver.bundledKey = worldKey(base); holidaysFor(!!seed.from?.fresh, seed);
  // what you are called follows the form of the state in the record: under the Crown you are the Sovereign
  const crown = /monarch|crown|king/i.test(seed.nation.form || '');
  G.title = seed.you.office && seed.you.office !== 'pres' ? (seed.you.role || 'Member of the House') : crown ? 'Sovereign' : 'President';
  G.address = G.title === 'Sovereign' ? 'Your Majesty' : G.title === 'President' ? 'Mr. President' : 'sir';
  G.headTitle = crown ? 'Sovereign' : /empire/i.test(seed.nation.form || '') ? 'Emperor' : /national/i.test(seed.nation.form || '') ? 'Leader' : 'President'; G.isHead = true;
  {
    // every line on screen is written for a President; put the right style on it as it appears: what you are
    // called when it is you being addressed, and the head of state's own title when it is them being spoken of
    const fix = (t) => { if (G.isHead && G.title === 'President') return t; const ht = G.isHead ? G.title : G.headTitle; return t.replace(/(Mr\.|Madam) President/g, G.address).replace(/\bPresident(?= [A-Z])/g, ht).replace(/\b([Tt]he|a) President\b/g, `$1 ${ht}`).replace(/\bPresident\b/g, ht); };
    const walk = (n) => { if (n.nodeType === 3) { if (n.nodeValue.includes('President')) { const v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } } else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') for (const c of n.childNodes) walk(c); };
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') walk(m.target); else for (const n of m.addedNodes) walk(n); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
    G.styleText = fix;
  }
  // a different world needs the building filled again, so these start the page over
  G.setWorld = async (w) => { await G.ui?.fade?.(true, 400); await saver.wipe(); await saver.storeWorld(w); location.reload(); };
  G.importOriginal = async (d) => { await keepOriginal(d); return G.setWorld(seedFromSave(d)); };
  G.newCareer = async (name, party, make) => G.setWorld(freshSeed(base, { name, party, make, as: make?.as || null, seedNo: make?.seedNo }));
  G.playAs = () => import('./game/whoever.js').then((W) => W.pickSomeone(G, base, freshSeed, (pick) => { if (pick) G.newCareer(pick.name, pick.party, pick); }));
  // the swearing-in: the figure in front of you, your name, your seat, your faith, six questions, a ticket
  G.makeYou = (done) => Promise.all([import('./ui/dresser.js'), import('./game/topics.js')]).then(([D, T]) => {
    const P = base.namePool || { first: ['Anna'], last: ['Vos'] }, first = (P.first || []).filter((n) => n !== 'Dominic'), last = (P.last || []).filter((n) => !/Taylor/.test(n));
    // a name drawn for the figure in front of you: a woman's name for a feminine frame, a man's for a masculine one
    const nameFor = (st, fem) => { const fit = fem == null ? first : first.filter((n) => { const x = sexOfName(n); return x == null || x === (fem ? 1 : 0); }), F = fit.length ? fit : first; return F[Math.floor(Math.random() * F.length)] + ' ' + last[Math.floor(Math.random() * last.length)]; };
    D.openCreator(G, { states: base.states || [], creeds: T.CREEDS || {}, nameFor, done });
  });
  // the saved career, if there is one (local copy first, the account copy when it answers)
  const savedP = saver.load().catch((e) => { console.warn(e); return null; });

  // ---- renderer and scene
  const canvas = $('#view');
  const coarse = G.coarse = matchMedia('(pointer: coarse)').matches;
  const q = store.get('quality', coarse ? 'medium' : 'auto');
  const R = G.R = new Renderer(canvas, q);
  // GPU context loss (driver reset, memory pressure): never leave the player on a black scene.
  // Save the term, then reload once the context is back (or after 4 s if it never returns).
  {
    let lostAt = 0, timer = 0;
    const recover = async () => {
      clearTimeout(timer);
      try { if (G.ready && G.saver) await G.saver.save('auto'); } catch (e) { console.warn('context-loss save failed', e); }
      location.reload();
    };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lostAt = performance.now();
      console.warn('[render] WebGL context lost; saving and recovering');
      timer = setTimeout(recover, 4000);
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      if (!lostAt) return;
      console.warn('[render] WebGL context restored; reloading on the saved term');
      recover();
    }, false);
  }
  G.disposeObject = disposeObject;
  // Auto, and any tier above Medium, may step down to protect 60 FPS; the saved Graphics setting stays what you picked
  R.canDrop = () => G.running && !G.testing && !document.hidden;
  R.onDrop = (name) => { G.ui?.toast(`Graphics eased to ${name[0].toUpperCase() + name.slice(1)} to keep the game smooth.`, '', 5000); };
  R.r.info.autoReset = false;
  const scene = G.scene = new THREE.Scene();
  const camera = G.camera = new THREE.PerspectiveCamera(62, 1, 0.08, 2600);
  await step(0.08, 'Mixing the marble…');
  const M = G.M = buildMaterials();
  // scans of real stone, marble, wood, brick, paving, turf and cloth (CC0), fetched while the world is laid; Low
  // keeps the painted textures and fetches nothing
  const surfP = R.qualityName === 'low' ? null : import('./world/surfaces.js').then((S) => S.loadSurfaces(R)).catch((e) => { console.warn('surfaces', e); return null; });
  await step(0.3, 'Raising the sky…');
  const sky = G.sky = new Sky(R.r, scene);
  sky.applyQuality(R.q);
  // Dormant tier hooks for the citizens-depth branch (neptune/citizens-depth-on-20261230b). Current citizen code ignores these values.
  // After merging, its NPC update can read C.faceDetailDist, C.npcMidHz and C.npcFarHz (or G.citizenGfx).
  G.citizenGfx = R.q;
  R.onQualityChange = (name, tier) => {
    G.citizenGfx = tier;
    sky.applyQuality(tier);
    if (!G.camera) return;
    STREAM.update(G.camera.position, scene.fog?.density ?? 0.002, true, tier.far, tier.lodScale, tier.shadowSpan);
    G.trees?.update(G.camera.position, tier.far, tier.lodScale);
    G.perf?.update(G.camera.position, tier, !!G.camIndoor, true);
  };
  // JAP-95: the opening sky comes from the natural atmosphere once the clock exists (below), never from the lore seed

  // ---- world
  await step(0.36, 'Laying the Capitol…');
  const phys = G.phys = new Physics();
  const B = G.B = new Builder(phys, M);
  const cap = G.cap = buildCapitol(B, M, 541, { officeStyle: (() => { try { return localStorage.getItem('onu.officeStyle') || ''; } catch (e) { return ''; } })(), royal: /monarch|crown|king|sovereign/i.test(String(seed.nation?.form || '') + ' ' + String(seed.nation?.name || '')) });
  await step(0.55, 'Paving the capital…');
  const city = G.city = buildCity(B, M, G.seed);
  try { const { buildCampusOverhaul, buildHorizon } = await import('./world/campuscape.js'); buildCampusOverhaul(B, city); G.horizon = buildHorizon(scene, R.qualityName); } catch (e) { console.warn('campus overhaul', e); }
  city.homeBed = { x: 225.6, y: 0.15, z: -38.4, yaw: Math.PI / 2 };
  city.carHome = { x: 233, y: 0.2, z: -8.2, yaw: Math.PI / 2 };
  // parked cars along the kerbs, solid to walk into
  const paints = [0x5b1c1c, 0x23344f, 0x8d8a82, 0x2a3b2a, 0x34302c];
  city.parked = city.parking.map((pk, i) => {
    const m = carMesh(paints[i % paints.length]); m.position.set(pk.x, 0.15, pk.z); m.rotation.y = pk.yaw; scene.add(m);
    const along = Math.abs(Math.sin(pk.yaw)) > 0.5;
    phys.addBox(pk.x - (along ? 2.6 : 0.95), 0.15, pk.z - (along ? 0.95 : 2.6), pk.x + (along ? 2.6 : 0.95), 1.45, pk.z + (along ? 0.95 : 2.6), 'car');
    return m;
  });
  await step(0.68, 'Setting the stone…');
  // JAP-87: the Academy Executive Wings (Executive Office with the replica Capitol desk, Cabinet Room, Press Room) at both academies
  try { const AE = await import('./world/academyexec.js'); AE.buildAcademyExec(B, city); } catch (e) { console.warn('academy exec wings', e); }
  try { const m = await militaryModels; if (m) await m.preloadMilitaryModels(['truck', 'sandbags_wall', 'fvii7', 'wraith', 'phantom'], 2500); } catch (e) { console.warn('military models', e); }
  const staticMeshes = B.finish(scene);
  const props = G.props = new Props(phys, scene);
  G.trees = buildTrees(scene, city.trees, M, { near: Math.min(170, R.q.far * 0.4), density: R.q.far < 300 ? 0.75 : 1 });
  const smoke = G.smoke = makeSmoke(scene), streetBits = G.streetBits = makeStreetBits(scene, G), spray = makeSpray(scene, city.fountain);
  G.flags = buildFlags(scene, M, seed.nation.flag, city.flags, cap, Object.fromEntries(Object.entries(seed.parties).map(([k, v]) => [k, v.color])), seed.nation.form);
  try { G.festive = buildFestive(scene, M, city.lamps || [], cap.bronze, seed.nation.form); } catch (e) { console.warn('festive', e); }
  await step(0.78, 'Casting the bronze…');
  G.bronze = buildBronze(scene, founderLookOf(seed), cap.bronze);   // the founder's likeness (game/founder.js), never the player's
  // JAP-85: the First Consul, in the Army dress uniform under the golden laurel: the Capitol statue (in place of the
  // bronze) and one in the middle of every military school courtyard
  try {
    const fcs = placeFirstConsulStatues(G, { scene, cap, phys });
    G.bronze.mesh.visible = false; G.bronze.mesh.traverse?.((o) => { o.visible = false; });
    G.firstConsulCapitol = fcs[0];
  } catch (e) { console.warn('first consul statue', e); }
  G.niche = buildNicheStatues(scene, cap.statues || [], M);
  try { installHonored(G, { scene, cap }); } catch (e) { console.warn('honored', e); }   // JAP-105: Rotunda bust faces, the immutable Three Honored Statues, corridor mural, laurels, banner, portrait plates
  G.rebuildNiche = (i, look, name) => import('./world/dressing.js').then((D) => { const r = D.recarveNiche(scene, G.niche, cap.statues || [], i, look, [...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0)); if (r && G.zones && G.niche[i]) { const zi = G.zones.zoneIn; zi.push(r.mesh); } });
  G.lights = new LightPool(scene, B.lights, R.q.lights);
  // graphical realism: wet-street and water reflections follow the clock, river mist, streetlamp halos
  try { G.realism = new Realism(scene, sky, B.lights, weather); } catch (e) { console.warn('realism', e); }
  // interior/exterior culling: the Capitol's inside is hidden from outside unless the bronze doors stand open, and vice versa
  const zoneIn = [], zoneOut = [];
  for (const m of staticMeshes) if (m.userData.zone !== 'both') (m.userData.zone === 'in' ? zoneIn : zoneOut).push(m);
  if (G.trees) zoneOut.push(...G.trees.meshes);
  for (const f of G.flags) (f.outdoor ? zoneOut : zoneIn).push(f.cloth.mesh);
  zoneIn.push(...(G.firstConsulCapitol ? [] : [G.bronze.mesh]), ...G.niche.map(n => n.mesh));   // JAP-85: the old bronze is replaced and stays hidden
  if (G.firstConsulCapitol) { G.firstConsulCapitol.zoneList = zoneIn; zoneIn.push(G.firstConsulCapitol.group, G.firstConsulCapitol.rig.mesh); }   // JAP-85
  for (const s of G.firstConsulStatues || []) if (s !== G.firstConsulCapitol) zoneOut.push(s.group);
  zoneOut.push(...city.parked);
  // crates the storm knocked about on the Esopus wharf: kick them, drive into them
  if (city.flood) {
    const box = new THREE.BoxGeometry(0.62, 0.62, 0.62), bat = [];
    for (const a of [-0.29, 0.29]) for (const b of [-0.29, 0.29]) { bat.push(new THREE.BoxGeometry(0.07, 0.64, 0.07).translate(a, 0, b)); bat.push(new THREE.BoxGeometry(0.64, 0.07, 0.07).translate(0, a, b)); bat.push(new THREE.BoxGeometry(0.07, 0.07, 0.64).translate(a, b, 0)); }
    const batGeo = mergeGeometries(bat, false);
    for (const c of city.flood.crates) {
      const m = new THREE.Group(); m.add(new THREE.Mesh(box, M.wood), new THREE.Mesh(batGeo, M.woodDark));
      for (const ch of m.children) { ch.castShadow = true; ch.receiveShadow = true; }
      m.position.set(c.x, c.y + 0.31, c.z); m.rotation.y = c.ry; scene.add(m); zoneOut.push(m);
      const b = props.add(m, 0.31, 6, { bounce: 0.2 });
      b.onHit = (k) => G.sound?.thump(120 + Math.random() * 50, 0.16, Math.min(0.3, 0.06 + k * 0.04));
    }
  }
  G.zones = { zoneIn, zoneOut, showIn: true, showOut: true };
  const mainDoor = B.doors.find(d => Math.abs(d.x - 34.2) < 0.5 && Math.abs(d.z) < 0.5);

  // ---- the state car and the traffic
  const car = G.car = new Car({ scene, phys, props, nationFlag: seed.nation.flag, spawn: city.carSpawn });
  const traffic = G.traffic = new Traffic(scene, city.traffic, coarse ? 10 : 22);
  // the people on the pavements: Esopus, and the walks round the Capitol
  const crowd = G.crowd = new StreetCrowd(scene, R.q.crowd ?? 80);
  for (const a of city.crowd || []) crowd.addArea(a.name, a.lanes, a.bounds, 1, a.doors || []);
  { const segs = []; for (const poly of city.peds.filter((pp) => pp[0][0] < 400)) poly.forEach((pt, i) => { const q2 = poly[(i + 1) % poly.length]; segs.push([pt[0], pt[1], q2[0], q2[1]]); }); crowd.addArea('capital', segs, { x0: -120, x1: 340, z0: -140, z1: 140 }, 0.55); }
  G.tickers = [];
  zoneOut.push(car.root, ...traffic.list.map(c => c.m));

  // ---- you
  await step(0.84, 'Finding you…');
  const saved = await savedP;
  G.career = new Career(seed, saved?.career || null);
  // whatever office you hold decides what you are called and what your day asks of you
  G.wireCareer = () => { const s0 = careerOf(G); G.career.officeGoals = (st) => { headSigns(G, st); officeGoals(G, st); }; if (!s0._officeInit) { s0._officeInit = 1; if (s0.office !== 'sov') officeGoals(G, s0); } applyTitle(G); };
  G.wireCareer();
  try { G.refreshFirstConsulStatues?.(); } catch (e) { console.warn('first consul statue', e); }   // JAP-85
  saver.loadedAt = saved?.at || 0;
  G.minds = new Minds(G); G.voices = new Voices(G); G.radio = new Radio(G); G.livetalk = new LiveTalk(G); G.housePanels = (t) => housePanels(G, t); G.livetalk.probe().catch(() => {});
  G.familyPeople = { inheritAppearance, inheritAppearanceFromParents, inheritPersonality, familyDialogueContext, generateFamilyLine, reactToFamilyEvent, checkFamilyGreeting, setFamilyAdapters, preloadFamilyAdapters };
  preloadFamilyAdapters().catch(() => {});
  // Wire family lifecycle events (birth, death, wedding, divorce) so Neptune's citizens react immediately
  const onFamBus = (kind) => (ev) => {
    try {
      const payload = { ...(ev && typeof ev === 'object' ? ev : {}), type: kind, kind, day: ev?.day ?? G.career?.s?.day ?? 0 };
      const subjectId = ev?.id ?? ev?.subjectId ?? ev?.childId ?? ev?.spouseId ?? ev?.personId ?? null;
      const targets = new Set();
      if (subjectId) targets.add(subjectId);
      if (ev?.fatherId) targets.add(ev.fatherId);
      if (ev?.motherId) targets.add(ev.motherId);
      if (ev?.spouseId) targets.add(ev.spouseId);
      if (subjectId && G.genealogy?.familyOf) {
        const f = G.genealogy.familyOf(G, subjectId);
        for (const rel of [f?.father, f?.mother, f?.spouse, ...(f?.siblings || []), ...(f?.children || [])]) {
          if (rel?.id) targets.add(rel.id);
        }
      }
      if (G.cast?.list) {
        for (const n of G.cast.list.slice(0, 24)) {
          const nid = n?.id ?? n?.p?.id;
          if (nid && (targets.has(nid) || n.dist < 24)) targets.add(nid);
        }
      }
      for (const tid of targets) reactToFamilyEvent(G, tid, { ...payload, subjectId, subjectName: ev?.name || ev?.subjectName || ev?.spouseName || null });
      // For newborns, generate inherited face/voice profile through heritableTraits + voices.js layering
      if (kind === 'birth' && subjectId) inheritAppearance(G, subjectId);
    } catch (e) { console.warn('family event react', kind, e); }
  };
  for (const kind of ['birth', 'death', 'wedding', 'divorce']) bus.on('family:' + kind, onFamBus(kind));
  city.flood?.set(G.career.s.flood);
  // a decreed uniform is worn by everyone in public life, you included; your own clothes wait in the wardrobe
  const uniformOn = () => { const u = G.career?.s?.uniform; return u && u.by && !u.revoked ? u : null; };
  // the laurel and the crown go with the head of state's office: out of it, they stay in the chest
  const armyRankNow = (look) => { if (!look || !((look[29] | 0) === 4 || (look[29] | 0) === 11)) return look; let code = 1; try { code = playerArmyRank(G); } catch (e) { code = 1; } if ((look[37] | 0) === code) return look; const l = look.slice(); l[37] = code; return l; };   // JAP-83: the player's Army uniform is dressed by the earned rank / the office held
  const regaliaNow0 = (look) => { if (!look) return look; const uni = look[29] >= 1 && look[29] <= 4; let eggs = 0; if (uni && G.isHead) { try { eggs = playerService(G).veteran ? 1 : 0; } catch (e) { eggs = 0; } } if ((look[31] ? 1 : 0) === eggs) return look; const l = look.slice(); l[31] = eggs; return l; };
  const regaliaNow = (look) => armyRankNow(regaliaNow0(look));
  const dressNow0 = (look) => { look = regaliaNow(look); try { const sk = String(G.career?.s?.seatKey || ''), rl = String(G.seed?.you?.role || ''); if (look && (/^bench:/.test(sk) || /Justice/.test(rl))) look = judicialRobeLook(look, sk === 'bench:0' || /Chief/.test(rl), 1 + ((+sk.split(':')[1] || 1) % 3)); } catch (e) { } if (look && !G.isHead && (look[22] === 9 || look[22] === 10)) { look = look.slice(); look[22] = 0; } if (look && (look[29] | 0) > 0 && [3, 4, 6, 7, 8].includes(look[22] | 0)) { look = look.slice(); look[22] = 0; }   /* in uniform the civilian hat stays in the wardrobe: the uniform has its own cover */ if (look && (look[29] | 0) >= 1 && (look[29] | 0) <= 4) { try { look = look.slice(); look[32] = RB.rackStripes(RB.playerRack(G)); } catch (e) { } }   /* the wearer's own ribbons, as earned, never a stock rack */ const u = uniformOn(); if (!u || !look || (look[29] >= 1 && look[29] <= 4) || (look[29] | 0) === 11) return look; const l = look.slice(); l[1] = u.suit; l[2] = u.shirt; if (l[6]) l[19] = 2; else if (l[11] === 4 || l[11] === 0 || l[11] == null) l[11] = 1; return l; };
  installIdentity(G);
  const dressNow1 = (look) => { const l = dressNow0(look); if (!l || !G.career?.s?.hatOff) return l; const b = l.slice(); b[35] = 1; return b; };   // JAP-100: live hat toggle, bare crown while G.career.s.hatOff
  G.dressNow = (look) => { const l = dressNow1(look); try { return IDENT.of ? IDENT.of(l, seed.you?.name) : l; } catch (e) { return l; } };   // the player's own name tape and command (game/commands.js)   // JAP-100: live hat toggle, bare crown while G.career.s.hatOff
  G.dressTie = () => { const u = uniformOn(); return u ? u.tie : (G.career?.s?.tie ?? seed.you.tie ?? 0x6b3fa0); };
  const rigOpts = () => ({ seed: 0, real: true, tie: G.dressTie ? G.dressTie() : (G.career?.s?.tie ?? seed.you.tie ?? 0x6b3fa0), pin: /house|senate/.test(G.career?.s?.office || '') ? pinFor(G.career.s.officeState || seed.you.state, G.career.s.office === 'house' ? (seed.youDist || 1) : 0) : null });
  const rig = buildCharacter(G.dressNow(G.career.s.look?.length ? G.career.s.look : seed.you.look), rigOpts());
  scene.add(rig.mesh);
  const anim = new Animator(rig, { gait: 0.55, seed: 3 });
  const player = G.player = new Player(rig, anim, phys, props);
  const at = saved?.player;
  if (at && Number.isFinite(at.x)) player.place(at.x, at.y, at.z, at.yaw ?? 0); else player.place(START.x, START.y, START.z, START.yaw);
  if (saved?.car && Number.isFinite(saved.car.x)) car.place(saved.car.x, saved.car.y, saved.car.z, saved.car.yaw ?? 0);
  // ---- the clock
  const clock = G.clock = { day: G.career.s.day, minute: G.career.s.minute, speed: 1, paused: false };
  // ---- everyone else
  await step(0.87, 'Calling the members…');
  const nav = G.nav = new Nav(B, phys);
  // JAP-95: natural atmospheric weather, driven only by the calendar, the hour and the world's climate seed
  const natWx = installNaturalWeather(G, saved);
  natWx.apply(0.016);
  const wx0 = sky.wKey;
  const cast = G.cast = new Cast({ scene, phys, B, cap, seed, nav, wet: wx0 === 'rain' || wx0 === 'storm' });
  for (const n of cast.list) if (n.p) G.career.know(n.p);   // everyone who exists is somebody
  if (cast.crowd) zoneIn.push(...cast.crowd.meshes);
  for (const m of zoneIn) if (m.userData.rooms === undefined && m.userData.zone !== 'in') { m.updateMatrixWorld(true); m.userData.rooms = B.roomsOfObject(m); }
  if (Math.abs(clock.minute - seed.clock.minute) > 1 || clock.day !== seed.clock.day) cast.resetDay(clock.minute);
  await cast.prebuild(player.body.pos, true, 70, () => sleep(0));
  const camRig = G.camRig = new CameraRig(camera, phys);
  camRig.people = cast.list;
  camRig.yaw = player.yaw; camRig.pitch = 0.12; camRig.fovBase = camRig.fov = store.get('fov', 62);
  const input = G.input = new Input(canvas);
  input.sens = store.get('sens', 1); input.invertY = store.get('invertY', false);
  const ui = G.ui = new UI(input);
  G.talkHead = new THREE.Vector3();
  const director = G.director = new Director(G);
  import('./game/academyexec.js').then((m) => m.initAcademyExec(G)).catch((e) => console.warn('academy exec', e));   // JAP-87
  import('./game/academyservice.js').then((m) => m.init(G)).catch((e) => console.warn('academy service', e));   // seed real cadet and midshipman rolls before school sports teams are drawn
  import('./game/benefactors.js').then((m) => m.startBenefactors(G)).catch((e) => console.warn('benefactors', e)); import('./game/jobmerit.js').then((m) => m.startJobMerit(G)).catch((e) => console.warn('jobmerit', e)); import('./game/institutions.js').then((m) => m.startInstitutions(G)).catch((e) => console.warn('institutions', e)); import('./game/school_finance.js').then((m) => m.startSchoolFinance(G)).catch((e) => console.warn('schoolfinance', e)); import('./world/hospital.js').then((m) => m.startHospitals(G)).catch((e) => console.warn('hospitals', e)); import('./world/commandpost.js').then((m) => m.startMilitary(G)).catch((e) => console.warn('military', e)); import('./game/geopolitics.js').then((m) => m.startGeopolitics(G)).then(() => import('./game/wargames.js')).then((m) => m.startWarGames(G)).catch((e) => console.warn('geopolitics', e)); import('./game/foreign_nations.js').then((m) => m.startForeignNations(G, bus)).catch((e) => console.warn('foreign nations', e)); bus.on('newday', () => { import('./game/regime.js').then((m) => m.regimeTick(G)).catch((e) => console.warn(e)); });
  import('./game/statecraft.js').then((m) => m.startStatecraft(G)).catch((e) => console.warn(e)); import('./game/interests.js').then((m) => m.startInterests(G)).catch((e) => console.warn(e)); import('./ui/reader.js').then((m) => m.startReader(G)).catch((e) => console.warn(e)); import('./game/duties.js').then((m) => m.startDuties(G)).catch((e) => console.warn(e)); import('./ui/papers.js').then((m) => m.startPapers(G)).catch((e) => console.warn(e)); import('./ui/polls.js').then((m) => m.startPolls(G)).catch((e) => console.warn(e)); import('./game/newsdesk.js').then((m) => m.startNewsdesk(G)).catch((e) => console.warn(e)); import('./ui/ticker.js').then((m) => m.startTicker(G)).catch((e) => console.warn('ticker', e));   // the Wire along the bottom, the organizations, the seven o'clock broadcast
  import('./game/casework.js').then((m) => { m.startCasework(G); m.casesOf(G); }).catch((e) => console.warn(e)); import('./game/executive.js').then((m) => m.surgeonGeneral(G)).catch((e) => console.warn(e));   // the Surgeon General is part of the world from the first day import('./game/economy.js').then((e) => e.startEconomy(G)).then(() => import('./game/town.js')).then((t) => t.startTown(G)).then(() => import('./game/diplomacy.js')).then((d) => d.startDiplomacy(G)).then(() => import('./game/treaties.js')).then((t) => t.startTreaties(G)).then(() => import('./world/shopinterior.js')).then((m) => m.startBoards(G)).catch((e) => console.warn(e)).then(() => import('./game/whoever.js')).then((w) => w.startCallings(G)).then(() => import('./game/streetlife.js')).then((m) => m.startStreetLife(G)).then(() => import('./game/business.js')).then((m) => m.startBusiness(G)).then(() => import('./game/shoptrade.js')).then((m) => m.startShopTrade(G)).then(() => import('./game/branding.js')).then((m) => { G._brandMod = m; m.startBranding(G); }).then(() => import('./game/storefronts.js')).then((m) => m.startStorefronts(G)).then(() => import('./game/supply_routes.js')).then((m) => { try { m.startSupplyRoutes(G); G._supplyPressure = m.pricePressure.bind(null, G); G._supplyFactor = m.supplyFactor.bind(null, G); } catch (e) { console.warn('supply routes', e); } }).catch((e) => console.warn(e)); /* JAP-110 */ import('./game/real_research.js').then((m) => m.startRealResearch(G)).catch((e) => console.warn('real research', e)); import('./game/executive.js').then((m) => m.startExecutive(G)).catch((e) => console.warn(e)); import('./game/sitroom.js').then((m) => m.startSitroom(G)).catch((e) => console.warn(e));
  const sound = G.sound = new Sound(G);
  const phone = G.phone = new Phone(G);
  try { initGamepad(G); } catch (e) { console.warn('gamepad', e); }
  const menu = G.menu = new Menu(G);
  const minimap = G.minimap = new Minimap(G, $('#minimap'));

  R.buildComposer(scene, camera);
  const onResize = () => { R.resize(); camera.aspect = Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight); camera.updateProjectionMatrix(); };
  window.addEventListener('resize', onResize); onResize();

  // the scans go on before the shaders are compiled, so the first frame has them; if they are still on their way,
  // they go on the moment they arrive
  if (surfP) {
    await step(0.9, 'Bringing in the stone and the wood…');
    const lay = (h, up) => { try { G.surfaces = h.apply({ ...M, treeBark: G.trees?.bark }, up); } catch (e) { console.warn('surfaces', e); } };
    const h = await surfP;
    const got = h ? await Promise.race([h.done.then(() => true, () => false), sleep(6000).then(() => null)]) : false;
    if (got) lay(h, true);
    else if (h && got === null) h.done.then(() => { lay(h); G.warmShaders?.(true); }).catch(() => { });
  }
  // warm up: compile shaders before the doors open
  await step(0.93, 'Lighting the lamps…');
  sky.update(0.016, clock.minute, player.body.pos, 0, true);
  // every room, every person and every car, hidden or not, so that walking into one never stops to compile a shader
  const warm = (async_) => { const hid = []; scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); try { const prev = R.r.getRenderTarget(); R.r.setRenderTarget(R.composer?.renderTarget1 || null);   // the world is drawn into the post buffer (linear, untoned): compile for that, not for the canvas
      if (async_ && R.r.compileAsync) R.r.compileAsync(scene, camera).catch(() => { }); else R.r.compile(scene, camera); R.r.setRenderTarget(prev); } catch (e) { console.warn('warm', e); } for (const o of hid) o.visible = false; };
  G.warmShaders = warm; warm(false);
  await step(1, 'Ready.');
  import('./game/motors.js').then((m) => { try { m.startMotors(G); } catch (e) { console.warn('motors', e); } }).catch((e) => console.warn('motors', e));
  import('./game/jupiter_sentience.js').then((m) => { try { m.initJupiterSentience(G, { bus }); } catch (e) { console.warn('jupiter sentience', e); } }).catch((e) => console.warn('jupiter sentience', e));   // JAP-90: the Jupiter Sentience, every real person's own conscience and choices
  /* jupiter-forge */ import('./engine/forge.js').then((m) => { try { m.initForge(G, { bus, fromSave: !!saved }); } catch (e) { console.warn('forge', e); } }).catch((e) => console.warn('forge', e));
  G.perf = new PerfSupervisor(scene);
  G.perf.indexScene(scene);
  G.perf.update(camera.position, R.q, !!G.camIndoor, true);
  setTimeout(() => { try { G.perf?.indexScene(scene); G.perf?.update(camera.position, R.q, !!G.camIndoor, true); } catch (e) { /* late props */ } }, 2500);
  G.ready = true;

  // ---- start screen
  const start = $('#boot-start');
  start.classList.remove('hide'); clear(start);
  // a career is your own: someone opening this for the first time starts theirs on day 1, never inside another player's record
  const firstVisit = !saved && !own && !new URLSearchParams(location.search).has('autostart');
  const btn = el('button', { class: 'btn primary' }, saved ? 'Continue' : 'Enter the Capitol');
  if (!firstVisit) start.append(btn);
  // day-541 restart button removed so other players cannot click it
  // anyone can start their own: a new career, or a save brought in
  {
    const msg = el('div', { class: 'meta', 'aria-live': 'polite', style: { width: '100%' } });
    const nm = el('input', { type: 'text', placeholder: 'Your name', maxlength: 40, 'aria-label': 'Name for a new career', style: { display: 'none', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.3)', background: 'rgba(0,0,0,.35)', color: '#f1ead9', font: '15px var(--serif)' } });
    const pty = el('select', { 'aria-label': 'Your party', style: { display: 'none', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.3)', background: 'rgba(0,0,0,.35)', color: '#f1ead9' } }, el('option', { value: 'FED' }, 'Federalist Union'), el('option', { value: 'COM' }, 'Commonwealth Party'));
    const fresh = el('button', { class: 'btn small', onclick: () => { G.makeYou((make) => { if (!make) return; msg.textContent = 'Filling the building\u2026'; G.newCareer(make.name, make.party, make); }); } }, 'Begin a new career: a freshman Representative');
    nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') fresh.click(); });
    const file = el('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
    file.addEventListener('change', async () => {
      const f = file.files?.[0]; if (!f) return;
      msg.textContent = 'Reading the file…';
      const r = saver.parse(await f.text());
      if (!r.ok) { msg.textContent = r.why; return; }
      if (r.original) { msg.textContent = `A save from the original game, day ${r.original.day}. Bringing that world in…`; G.importOriginal(r.original); return; }
      if ((r.save.world || saver.bundledKey) !== (saver.worldKey || saver.bundledKey)) { msg.textContent = 'That term was played in a different world. Load the original save it began from first, then this file.'; return; }
      saver.frozen = true;   // nothing on this page may write over the file being brought in
      { const payload = JSON.stringify({ ...r.save, at: Date.now() }); let ok = false; try { localStorage.setItem('onu-next:save', payload); ok = true; } catch (e) { try { localStorage.removeItem('onu-next:save'); } catch (e2) {} } try { await new Promise((res) => { const rq = indexedDB.open('onu-next-idb', 1); rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains('kv')) rq.result.createObjectStore('kv'); }; rq.onsuccess = () => { const tx = rq.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(payload, 'onu-next:save'); tx.oncomplete = () => { ok = true; res(); }; tx.onerror = () => res(); }; rq.onerror = () => res(); }); } catch (e) {} if (ok) location.reload(); else saver.frozen = false, msg.textContent = 'This browser would not store the file.'; }
    });
    if (firstVisit) { start.prepend(el('div', { class: 'meta', style: { width: '100%' } }, 'Your career starts on day 1 of the 1st Congress, as a freshman Representative. First, who you are.')); fresh.className = 'btn primary'; }
    const anyone = el('button', { class: 'btn small', onclick: () => G.playAs() }, 'Play as someone already here');
    start.append(fresh, anyone, nm, pty, el('button', { class: 'btn small', onclick: () => file.click() }, 'Load a save'), file, msg);
  }
  const d = dateOf(clock.day, seed.clock.year0 || 1812);
  if (firstVisit) $('#boot-meta').textContent = 'One Nation, Under, ME.'; else $('#boot-meta').textContent = `Day ${clock.day} · ${d.text} · ${fmtTime(clock.minute % 1440)}\n${seed.you.name}, ${G.title} of the ${seed.nation.name.replace(/^the /i, '')}`;
  $('#boot-meta').style.whiteSpace = 'pre-line';
  // which build this is, and whether the browser is holding an old copy of it
  { const BUILD = new URL(import.meta.url).searchParams.get('v') || "20270101e";   // the build is the stamp this very file was loaded with, so it can never fall behind
    G.build = BUILD; const tag = el('div', { style: { marginTop: '10px', fontSize: '11px', opacity: '.7' } }, `Build ${BUILD}`); $('#boot-meta').append(tag);
    // every file of a build carries the build in its address (see the import map in index.html), so loading the page
    // again is enough to have all of the new one: a button for it, on any device, instead of a key to press
    const newer = () => fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((v) => (v?.build && v.build !== BUILD ? v.build : null)).catch(() => null);
    newer().then((nb) => { if (!nb) return; G.newBuild = nb; tag.style.opacity = '1'; tag.style.color = '#f0c96a'; tag.textContent = `Build ${BUILD} — a newer one (${nb}) is out. `;
      tag.append(el('button', { class: 'btn small', style: { marginLeft: '6px' }, onclick: () => location.reload() }, 'Load it')); });
    // and while you play: checked every few minutes; when there is one, a word, and the pause menu's Save tab loads it
    setInterval(() => { if (!G.running || G.newBuild) return; newer().then((nb) => { if (!nb || G.newBuild) return; G.newBuild = nb; G.ui?.toast?.('A newer build is out. Save and load it from the pause menu, under Save, when you are ready.', 8000); }); }, 5 * 60 * 1000); }
  const go = () => {
    if (G.running) return;
    $('#boot').classList.add('hide'); $('#hud').classList.remove('hide');
    if (coarse) { input.setupTouch($('#touch')); $('#hud-tl').addEventListener('click', () => $('#goals').classList.toggle('flip')); } else input.requestLock();
    sound.start();
    G.startSortie = (opts) => import('./game/flight.js').then((m) => m.startSortie(G, opts));   // MARS: clean sortie API
  G.startNavalCombat = (opts) => import('./game/navalcombat.js').then((m) => m.startNavalCombat(G, opts));   // MARS
  G.running = true;
    intro(!!saved);
    // what was built after the doors opened (the office's own rooms, the trees, the river) is warmed too, a moment later, in the background
    setTimeout(() => warm(true), 1500); setTimeout(() => warm(true), 8000);
  };
  btn.addEventListener('click', go);
  canvas.addEventListener('click', () => { if (G.running && !coarse && !ui.busy && !G._noting && !G.proceedings?.watching && !tvOpen()) input.requestLock(); });
  if (new URLSearchParams(location.search).has('autostart')) go();

  function intro(resumed) {
    const s = G.career.s;
    if (!resumed) bus.emit('notify', { from: seed.staff?.find(x => x.k === 'chief')?.name || 'Your Chief of Staff', text: `Mr. President. The ${s.bill.title} is ${(!s.bill.stage || s.bill.stage === 'vote') ? 'called at ' + fmtTime(s.bill.voteHour * 60) : (s.bill.stage === 'committee' ? 'in committee; the House votes on day ' + s.bill.voteDay : 'in floor debate; the House votes on day ' + s.bill.voteDay)} — ${G.career.house.count().aye} aye on the count, ${G.career.house.count().need} carries it. ${s.desk.length ? `The ${s.desk[0].title} is on your desk.` : ''}` });
    else ui.toast(`Day ${s.day} · ${fmtTime(clock.minute % 1440)}. Where you left it.`, 'gold');
    if (!store.get('hinted', false)) {
      store.set('hinted', true);
      setTimeout(() => ui.toast(coarse ? 'Left stick to walk · drag to look · E to talk or use · Car to drive · Phone for mail and the map · tap the clock for the day’s list' : 'WASD walk · Shift run · E talk or use · F car · Tab phone · M map · T time · V view · Esc menu', '', '', 9000), 2200);
    }
  }

  // ---- the car: in and out
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function enterCar() {
    if (car.driving || ui.busy) return;
    player.state = 'drive'; player.car = car; car.driving = true;
    camRig.carPiv = null; camRig.yaw = car.yaw; camRig.pitch = G.store.get('carView', 'car') === 'carIn' ? 0.06 : 0.18; camRig.setMode(G.store.get('carView', 'car'), 0.7); player.mesh.visible = false;   // the car is lower than a seated body: the driver is behind the tinted glass, not through the roof
    $('#speedo').classList.remove('hide'); car.setRadio(G.radio?.station || null);
    if (!G._carHint || G._carHint < 3) { G._carHint = (G._carHint || 0) + 1; ui.toast(input.lastDevice === 'pad' ? 'D-pad: \u2191 lamps \u00b7 \u2193 cruise control \u00b7 \u2192 radio \u00b7 \u2190 wipers' : 'L lamps \u00b7 R radio \u00b7 Y wipers \u00b7 V the driver\u2019s seat', '', 3500); }
    bus.emit('sfx', 'door'); bus.emit('car', true);
  }
  function freeAt(x, z, y) {
    const gy = phys.groundAt(x, z, y + 1.2, 0); if (!(gy > -1e8) || Math.abs(gy - y) > 1.2 || gy < -0.5) return null;
    const q = { x, y: gy, z }; phys.resolve(q, 0.32, 1.7, 0.45);
    if (Math.hypot(q.x - x, q.z - z) > 0.05) return null;
    return gy;
  }
  function exitCar(force) {
    if (!car.driving) return false;
    if (!force && Math.abs(car.vF) > 3.5) { ui.toast('Slow down first.'); return false; }
    const p = car.body.pos, s = Math.sin(car.yaw), c = Math.cos(car.yaw);
    const tries = [[1.55, 0.25], [-1.55, 0.25], [0, -3.4], [0, 3.4], [2.6, 0]];
    let spot = null;
    for (const [side, fwd] of tries) { const x = p.x + c * side + s * fwd, z = p.z - s * side + c * fwd, gy = freeAt(x, z, p.y); if (gy != null) { spot = [x, gy, z]; break; } }
    if (!spot) { if (!force) { ui.toast('No room to open the door.'); return false; } spot = [p.x + c * 1.6, p.y, p.z - s * 1.6]; }
    car.driving = false; player.car = null; player.state = 'walk';
    player.place(spot[0], spot[1], spot[2], car.yaw); camRig.pivotInit = false; camRig.yaw = car.yaw;
    camRig.setMode('third', 0.6); player.mesh.visible = true;
    $('#speedo').classList.add('hide'); G.radio?.off(); car.setRadio(null);
    bus.emit('sfx', 'door'); bus.emit('car', false);
    return true;
  }
  car.exit = exitCar; G.enterCar = enterCar;
  // bring the car round to wherever you are (the phone, or the morning)
  G.bringCar = (where) => {
    if (car.driving) return false;
    const pp = player.body.pos;
    let best = null;
    const opts = where ? [where] : [city.carSpawn, city.carHome, ...city.parking.map(pk => ({ ...pk, y: 0.2 })), { x: 960, y: 0.2, z: 3.2, yaw: Math.PI / 2 }, { x: 1040, y: 0.2, z: 3.2, yaw: -Math.PI / 2 }];
    for (const o of opts) { if (city.parking.includes(o)) continue; const dd = Math.hypot(o.x - pp.x, o.z - pp.z); if (!best || dd < best.d) best = { o, d: dd }; }
    const o = best.o; car.place(o.x, o.y ?? 0.2, o.z, o.yaw ?? 0);
    return o;
  };
  // keep walkers out of a standing car (yours and the traffic)
  function pushOut(pp, pos, yaw, hl, hw, top) {
    if (pp.y > top || pp.y < pos.y - 1) return false;
    const s = Math.sin(yaw), c = Math.cos(yaw), dx = pp.x - pos.x, dz = pp.z - pos.z;
    const f = dx * s + dz * c, r = -dx * c + dz * s, pf = hl + 0.3 - Math.abs(f), pr = hw + 0.3 - Math.abs(r);
    if (pf <= 0 || pr <= 0) return false;
    if (pr < pf) { const k = Math.sign(r || 1) * pr; pp.x += -c * k; pp.z += s * k; } else { const k = Math.sign(f || 1) * pf; pp.x += s * k; pp.z += c * k; }
    return true;
  }

  // ---- the frame loop
  let last = -1, t = 0;
  const actorsNear = [];
  const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
  // a television is open (the evening news, the League channel): the pointer is free for its buttons, and you neither walk nor look about
  const tvOpen = () => !!(G._tvHold || document.body.classList.contains('onair') || document.getElementById('pongtv') || document.getElementById('tvwatch'));
  const castCtx = { minute: 0, camPos: camera.position, frustum, playerPos: player.body.pos, playerHead: player.head, playerSpeed: 0, showIn: true, showOut: true, wet: false, time: 0 };
  const ZERO = { x: 0, y: 0, mag: 0 };
  const carIn = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  const carEnv = { wet: 0, night: 0, people: cast.list, traffic: traffic.list };
  const carT = { pos: car.body.pos, yaw: 0, speed: 0, cabin: car.cabin?.g, eye: car.eye };
  // the barber and the tailor change you: build the new figure where the old one stands and hand it the controls
  G.toggleHat = (off) => { const s = G.career?.s; if (!s) return false; s.hatOff = off === undefined ? !s.hatOff : !!off; try { G.restyle(s.look?.length ? s.look : seed.you.look); } catch (e) { console.warn('hat', e); } ui.toast(s.hatOff ? 'Hat off (bare crown)' : 'Hat on', '', 1600); return s.hatOff; };   // JAP-100
  G.restyle = (look) => {
    try { G.refreshFirstConsulStatues?.(); } catch (e) { console.warn('first consul statue', e); }   // JAP-85
    const old = player.rig, nr = buildCharacter(G.dressNow(look), rigOpts());
    nr.mesh.position.copy(old.mesh.position); nr.mesh.rotation.set(0, player.yaw, 0); nr.mesh.visible = old.mesh.visible;
    scene.add(nr.mesh); scene.remove(old.mesh);
    player.rig = nr; player.mesh = nr.mesh; player.body.pos = nr.mesh.position;
    try { G.academyService?.syncSovDress?.(); } catch (e) { console.warn('sovereign dress', e); }
    // the new figure carries on the old one's stride, so putting on the crown (or a hat, a suit) does not break the gait mid-step
    const oa = player.anim, na = new Animator(nr, { gait: 0.55, seed: 3 });
    if (oa) { for (const k of ['t', 'phase', 'walk', 'run', 'speed', 'lean', 'bank', 'prevYaw', 'turn', 'sit', 'kneel', 'drive', 'landT']) if (oa[k] !== undefined) na[k] = oa[k]; if (oa.hipOff && na.hipOff) na.hipOff.copy(oa.hipOff); }
    player.anim = na;
    player.body.h = 1.78 * nr.dims.sc;
    // everything that held the old figure's position now follows the new one (the old mesh is gone, and its position stays where it was)
    camTarget.pos = player.body.pos; camTarget.eyeY = nr.dims.eyeY; camTarget.head = player.head;
    blocks[1] = player.body.pos; castCtx.playerPos = player.body.pos; castCtx.playerHead = player.head;
    player.rig.bones.head.getWorldPosition(player.head);
    old.mesh.traverse?.((o) => { o.geometry?.dispose?.(); });
  };
  // the realistic people (assets/people, see js/actors/human.js) arrive after the world is up: then the player and
  // whoever is near are rebuilt with them; everyone else takes them on as they come close. A device already on the Low
  // tier keeps the sculpted figures and skips the download.
  import('./actors/human.js').then((h) => h.loadHuman('assets/people/', G.build || '')).then((ok) => {
    if (!ok) return;
    try { G.restyle(G.career?.s?.look?.length ? G.career.s.look : seed.you.look); } catch (e) { console.warn('people', e); }
    try { cast.realReady(); } catch (e) { console.warn('people', e); }
    try { realifyPending(); } catch (e) { console.warn('people', e); }
  }).catch((e) => console.warn('people', e));
  const camTarget = { pos: player.body.pos, eyeY: rig.dims.eyeY, vel: player.body.vel, sprint: false, head: player.head, facing: 0, indoor: false, autoCenter: false, car: null };
  const blocks = [car.body.pos, player.body.pos];
  const safe = { x: player.body.pos.x, y: player.body.pos.y, z: player.body.pos.z, t: 0 };
  let focus = null, promptT = 0, lastMin = -1, sunkT = 0;
  const promptEl = $('#prompt');
  G.focus = () => focus;
  function frame(now) {
    if (now === undefined) now = performance.now();   // [WebXR] setAnimationLoop drives desktop + XR
    // rAF stamps can run behind performance.now(): never let a frame step backwards
    if (last < 0 || now < last) last = now;
    const ms = Math.min(250, now - last); last = now;
    const dt = Math.max(0.001, Math.min(0.05, ms / 1000));   // JAP-107: clamp frame dt so one slow frame cannot lurch movement or the camera
    t += dt;
    R.track(ms, now);
    R.r.info.reset();
    const tv = tvOpen(), noting = !!G._noting, busy = ui.busy || noting, live = G.running && !busy && !tv;   // the notepad out: you stand still and the mouse is free for its pages
    if ((tv || noting) && input.locked) input.releaseLock();
    // the pause menu stops the clock, and so does talking with the Engine or the Academy: nothing is lost by talking
    if ((G._tsT = (G._tsT || 0) - 1) <= 0) { G._tsT = 6; G._ts = !!document.querySelector('[data-timestop]') || /^(fellow|keeper):/.test(String(G.talking?.id ?? '')); }
    const freeze = ui.layers.has('menu') || G._ts;
    const watchSlow = G._watchingMatch ? 0.15 : 1;
    if (G.running && !clock.paused && !freeze) clock.minute += dt * RATE * clock.speed * watchSlow;
    if (G.running && !clock.paused && !freeze) G.minds?.tick(dt * RATE * clock.speed * watchSlow, t);
    const inp0 = input.poll();
    const look = input.consumeLook();
    const inp = live ? inp0 : ZERO;
    // from a seat in a meeting or a sitting the stick, a finger or a drag turns your head, with the talk still on screen
    if (G._seatLook && !phone.isOpen && !ui.layers.has('menu') && !ui.layers.has('sheet')) { if (look.x || look.y) G._seatLook(look.x, look.y); }
    else if (live) camRig.addLook(look.x, look.y);
    // at a match with the phone up, the right stick still turns your head so the game stays in view
    else if (phone.isOpen && G._watchingMatch && G.running && !ui.layers.has('menu') && (look.x || look.y)) { if (G._seatLook) G._seatLook(look.x, look.y); else camRig.addLook(look.x, look.y); }
    const wheel = input.consumeWheel(); if (wheel && live) camRig.distWant = clamp(camRig.distWant + wheel * 0.4, 1.4, 7);

    // ---- buttons
    if (G.running) {
      if (director.rolling && (input.hit('interact') || input.hit('jump'))) bus.emit('skip');
      // in a meeting or a conversation you can still take out your phone; it carries on beside it
      if (!live && !phone.isOpen && (ui.layers.has('dialog') || director.rolling || G.talking) && !ui.layers.has('sheet') && !ui.typing?.() && input.hit('phone')) phone.open();
      // in a meeting's seat the view button switches between your own eyes and the view over the room, as V does
      if (G._seatFlip && !phone.isOpen && !ui.layers.has('menu') && !ui.layers.has('sheet') && !ui.typing?.() && input.hit('view')) G._seatFlip();
      if (live) {
        // V: a tap switches the view; held down, you speak aloud to whoever is in front of you
        if (car.driving && (camRig.mode === 'car' || camRig.mode === 'carIn') && input.hit('view')) { const m = camRig.mode === 'car' ? 'carIn' : 'car'; camRig.pitch = m === 'carIn' ? 0.06 : 0.18; camRig.setMode(m, 0.35); G.store.set('carView', m); }
        // in a chair too: sit down and look about through your own eyes without getting up
        if (!car.driving && !G._seatFlip && (player.state === 'walk' || player.state === 'seat' || player.state === 'kneel') && (camRig.mode === 'first' || camRig.mode === 'third') && input.hit('view')) { G._vDown = performance.now(); G._vHeard = false; }
        if (G._vDown && !input.is('view')) { if (!G._vHeard && (camRig.mode === 'first' || camRig.mode === 'third')) { const m = camRig.mode === 'first' ? 'third' : 'first'; if (m === 'first' && player.state === 'seat' && player.seat) { camRig.yaw = player.seat.yaw; camRig.pitch = 0.06; } camRig.setMode(m, 0.35); } else if (G._vHeard) G._sr?.stop(); G._vDown = 0; }
        if (G._vDown && !G._vHeard && performance.now() - G._vDown > 320) { G._vHeard = true; speakAloud(); }
        if (input.hit('speed')) { const i = (SPEEDS.indexOf(clock.speed) + 1) % SPEEDS.length; clock.speed = SPEEDS[i]; ui.toast(clock.speed === 1 ? 'Time at its own pace' : `Time ×${clock.speed}`); }
        if (input.hit('phone')) phone.open();
        else if (input.hit('map') && !ui.busy) import('./ui/atlas.js').then((m) => m.openAtlas(G));
        else if (input.hit('panels') && !car.driving && !ui.busy && !G.talking) housePanels(G);

        else if (input.hit('pause')) menu.open();
        if (input.hit('wave') && player.state === 'walk') { player.waveT = 1.4; const n = cast.facing(player.body.pos, player.yaw, 9); if (n) cast.bark(n, 'pass', true); }
        if ((input.down.has('KeyZ') || (input._pad && input._pad('salute', true))) && !input._zHeld && player.state === 'walk' && !ui.busy && !G.talking) { input._zHeld = true; player.saluteT = 2.0; const pp = player.body.pos, fx = Math.sin(player.yaw), fz = Math.cos(player.yaw); let ret = 0; for (const n of (cast.list || [])) { const d = Math.hypot(n.x - pp.x, n.z - pp.z); if (d < 24 && (() => { const ny = n.yaw ?? 0, tx = pp.x - n.x, tz = pp.z - n.z; return (Math.sin(ny) * tx + Math.cos(ny) * tz) / (d || 1) > -0.35; })() && Math.abs((n.pos?.y ?? 0) - pp.y) < 3) {   /* anyone near who can see you, or turn their head and see you */ n.saluteT = n.saluteT0 = 2.2; n._G = G; ret++; if (ret === 1) cast.bark(n, 'pass', true); } } }
        if (!input.down.has('KeyZ')) input._zHeld = false;
        if (input.hit('horn') && car.driving) bus.emit('horn', car.body.pos, true);
        // the A button: a press acts on what is in front of you; held down, you speak aloud (as with V)
        { const gp = input.gpad, down = !!(gp && (gp.buttons[0]?.pressed || gp.buttons[0]?.value > 0.5)); input.padHoldA = true;
          if (down && !G._aDown) { G._aDown = performance.now(); G._aHeard = false; }
          if (G._aDown && down && !G._aHeard && performance.now() - G._aDown > 350) { G._aHeard = true; speakAloud(); }
          if (G._aDown && !down) { if (!G._aHeard) { if (focus) act(focus); } else G._sr?.stop(); G._aDown = 0; } }
        if (input.hit('car')) { if (car.driving) exitCar(false); else if (focus?.kind === 'car' || (car.body?.pos && player.body?.pos && Math.hypot(car.body.pos.x - player.body.pos.x, car.body.pos.z - player.body.pos.z) < 8.5)) enterCar(); else import('./game/taxi.js').then((mod) => mod.taxiSheet(G)).catch(() => ui.toast('Walk closer to your car to enter', '', 2600)); }
        // K: hail the King's Taxi, from anywhere on or beside a road
        if (input.down.has('KeyK') && !input._kHeld && !ui.busy && !G.talking) { input._kHeld = true; import('./game/taxi.js').then((m) => m.taxiSheet(G)).catch((e) => console.warn('taxi', e)); }
        if (!input.down.has('KeyK')) input._kHeld = false;
        if (input.down.has('KeyI') && !input._iHeld && !ui.busy && !G.talking && !car.driving) { input._iHeld = true; G.toggleHat?.(); }   // JAP-100: I = hat on / off (bare crown)
        if (!input.down.has('KeyI')) input._iHeld = false;
        if (input.hit('interact') && focus) act(focus);
      }
    }

    // ---- the car
    if (car.driving && live) {
      let thr = Math.max(0, inp.y), brk = Math.max(0, -inp.y);
      const pad = input.gpad; if (pad) { thr = Math.max(thr, pad.buttons[7]?.value || 0); brk = Math.max(brk, pad.buttons[6]?.value || 0); }
      // cruise control: X (or D-pad down) holds the speed you are doing; the brake (or the same button again) lets it go
      if (input.hit('cruise')) { car.cruise = car.cruise ? null : (car.vF > 4 ? car.vF : null); G.ui?.toast?.(car.cruise ? `Cruise control: holding ${Math.round(car.cruise * 3.6)} km/h.` : car.vF > 4 ? 'Cruise control off.' : 'Cruise control holds a speed: get moving first.', '', 1800); }
      if (car.cruise) { if (brk > 0.05 || input.is('jump')) { car.cruise = null; G.ui?.toast?.('Cruise control off.', '', 1500); } else thr = Math.max(thr, clamp((car.cruise - car.vF) * 0.6 + 0.12, 0, 1)); }
      carIn.throttle = thr; carIn.brake = brk; carIn.steer = -inp.x; carIn.handbrake = input.is('jump');
      // the switches: lamps, wipers, the radio
      if (input.hit('lights')) { const m = car.cycleLights(); bus.emit('sfx', 'click'); ui.toast({ auto: 'Headlamps: automatic (on at dusk and in heavy rain)', on: 'Headlamps on', off: 'Headlamps off' }[m], '', 1600); }
      if (input.hit('wipers')) { const w = car.cycleWipers(); bus.emit('sfx', 'click'); ui.toast(['Wipers off', 'Wipers: slow', 'Wipers: fast'][w], '', 1400); }
      if (input.hit('radio')) { const st = G.radio.next(); car.setRadio(st); bus.emit('sfx', 'click'); if (!st) ui.toast('Radio off', '', 1200); }
    } else { carIn.throttle = 0; carIn.brake = 0; carIn.steer = 0; carIn.handbrake = !!car.driving; }   // phone or a menu open at the wheel: hold the car on the handbrake (the foot brake is also reverse)
    carEnv.wet = sky.w.rain; carEnv.night = sky.night ?? 0;
    const carNear = car.body.pos.distanceToSquared(camera.position) < 250 * 250;
    car.viewInside = car.driving && camRig.mode === 'carIn';
    if (car.driving || carNear) car.update(dt, carIn, carEnv);
    if (car.driving) G.radio?.update(dt);
    if (G.homeSets) for (const k in G.homeSets) G.homeSets[k].update(dt);   // the wireless and the gramophone at home, playing on by themselves
    if (player.state === 'drive') { car.seatPoint(tmp); player.body.pos.set(tmp.x, car.seatTop() - 0.5, tmp.z); player.yaw = car.yaw; }

    // ---- you
    const room = B.roomAt(player.body.pos.x, player.body.pos.y + 0.5, player.body.pos.z);
    G.room = room;
    // a promise to the press to be in Esopus today is kept by being in Esopus (the district, Main Street, a house there)
    if (room && G.career?.s && (room.key === 'district' || /Esopus/.test(`${room.name} ${room.sub || ''}`)) && G.career.pending?.('trip')) G.career.keep('trip', true);
    player.indoor = room ? room.indoor : false; player.surface = room?.surface || 'stone';
    if (city.flood?.wet(player.body.pos)) player.surface = 'water';
    // in third person you look at the person you are talking with (head and eyes follow them)
    if (G.talking?.head && camRig.mode !== 'first') { player.lookTarget.copy(G.talking.head); player.hasLook = true; } else player.hasLook = false;
    player.update(dt, G._taxiRide ? ZERO : inp, camRig.yaw, { sprint: input.is('sprint'), slow: input.is('walk'), jump: live && input.hit('jump') && !car.driving, firstPerson: camRig.mode === 'first', analog: input.lastDevice !== 'kb' });
    if (G.talking?.head) G.talkHead.copy(G.talking.head);
    if (G.trace && G.trace.length < 80) G.trace.push([+player.body.pos.x.toFixed(2), +player.body.pos.y.toFixed(2), +player.body.pos.z.toFixed(2), +player.body.vel.x.toFixed(2), +player.body.vel.y.toFixed(2), +player.body.vel.z.toFixed(2), player.state, player.body.grounded ? 1 : 0, live ? 1 : 0, inp.mag]);
    if (player.state === 'walk') {
      const pp = player.body.pos;
      if (pushOut(pp, car.body.pos, car.yaw, 3.12, 1.04, car.body.pos.y + 1.7)) player.body.vel.multiplyScalar(0.6);
      for (const tc of traffic.list) if (tc.m.visible && Math.abs(tc.pos.x - pp.x) < 4 && Math.abs(tc.pos.z - pp.z) < 4) pushOut(pp, tc.pos, tc.yaw, 2.62, 0.95, tc.pos.y + 1.4);
      // the canal and the river (and only there: rooms below ground are not water): fished out and set back on the bank
      if (pp.y < -0.9 && inWater(pp)) { sunkT += dt; if (sunkT > 1.4) { sunkT = 0; player.place(safe.x, safe.y, safe.z, player.yaw); camRig.pivotInit = false; ui.toast('A boatman fishes you out of the water. Nobody saw. Probably.'); bus.emit('splash'); } }
      else { sunkT = 0; if (player.body.grounded && pp.y > -0.4) { safe.t += dt; if (safe.t > 0.5) { safe.t = 0; safe.x = pp.x; safe.y = pp.y; safe.z = pp.z; } } }
    }

    // ---- camera
    camTarget.seatYaw = player.state === 'seat' && player.seat ? player.seat.yaw : null;   // seated, your head turns only so far
    if (player.state === 'seat' && player.seat && G._satOn !== player.seat) { G._satOn = player.seat; if (camRig.mode === 'first') { camRig.yaw = player.seat.yaw; camRig.pitch = 0.06; } } else if (player.state !== 'seat') G._satOn = null;
    camTarget.sprint = input.is('sprint') && player.state === 'walk'; camTarget.facing = player.yaw; camTarget.indoor = player.indoor; camTarget.autoCenter = input.lastDevice !== 'kb';
    carT.yaw = car.yaw; carT.speed = car.vF; camTarget.car = car.driving ? carT : null;
    if (G.xr?.active) {
      G.xr.update(dt, t, ms, now);   // [WebXR]
    } else {
      camRig.update(dt, camTarget);
      try { (G.fpGesture ||= createFirstPersonGesture(camera, () => player)).update(dt, camRig.mode); } catch (e) { if (!G._fpErr) { G._fpErr = true; console.warn('fp gesture', e); } }   // JAP-105
    }
    if (G.honoredCull && performance.now() - (G._honC || 0) > 500) { G._honC = performance.now(); try { G.honoredCull(); } catch (e) {} }   // JAP-107
    if (G.honoredTick && ((G._honT = (G._honT || 0) + dt) > 2)) { G._honT = 0; G.honoredTick(); try { G.portraitPlates?.update?.(); } catch (e) {} }   // JAP-105
    const _camP = G.xr?.active ? G.xr.headPos : camera.position;   // [WebXR]
    sky.dome.position.copy(_camP);
    const camRoom = B.roomAt(_camP.x, _camP.y, _camP.z);
    G.camIndoor = camRoom ? camRoom.indoor : false;
    const camIn = insideCapitol(_camP.x, _camP.y, _camP.z);
    // only the Kings Bend Ground is roofed over (canopy and skylight): seal its own footprint, not the streets round it.
    // The Collegiate Stadium and the other League grounds are open to the sky.
    const _st = G.city?.stadium; const _inArena = !!_st && camera.position.x > _st.x0 && camera.position.x < _st.x1 && camera.position.z > _st.z0 && camera.position.z < _st.z1 && camera.position.y < (G.stadium?.CAN0 ?? 17.8) + 0.5;
    G._rainSealed = _inArena;
    // the booth, organ and PA cues (stadiumlife.js) read G._inArena: inside the roofed Kings Bend bowl, or at a live field-sport match you are attending
    G._inArena = _inArena || !!G._sportsFloor;
    if (camIn || _inArena) { G.camIndoor = true; if (_inArena) player.indoor = true; }
    const doorOpen = mainDoor && mainDoor.open > 0.02;
    const nearDoor = (camera.position.x - 34) ** 2 + camera.position.z ** 2 < 90 * 90;
    setZones(camIn || (doorOpen && nearDoor), !camIn || doorOpen, camIn ? camRoom?.key : 'portico');
    windowGlow(G.camIndoor);
    camera.updateMatrixWorld(); projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projView);

    // ---- everyone else
    const mm = Math.floor(clock.minute);
    if (mm !== lastMin) { lastMin = mm; cast.day = dayInfo(); }
    castCtx.minute = clock.minute; castCtx.playerSpeed = player.lastSpeed; castCtx.showIn = G.zones.showIn; castCtx.showOut = G.zones.showOut; castCtx.wet = sky.w.rain > 0.3; castCtx.time = t; castCtx.camRoom = camRoom?.key || null; castCtx.lodScale = R.q.lodScale || 1;
    castCtx.faceDetailDist = R.q.faceDetailDist; castCtx.npcMidHz = R.q.npcMidHz; castCtx.npcFarHz = R.q.npcFarHz;
    if (!G.airborneThrottle?.active) {   // MARS: skip ground NPC/crowd updates while airborne for 60 FPS
      cast.update(dt, castCtx);
      G._chat?.();
      traffic.update(dt, blocks, clock.minute);
      crowd.update(dt, player.body.pos, clock.minute, sky.w.rain || 0);
    }
    for (const f of G.tickers) f(dt, blocks, clock.minute);
    if (G.running) director.tick(dt);

    // ---- what you could do here
    promptT -= dt;
    if (promptT <= 0) { promptT = 0.12; setFocus(live ? findFocus() : null); }

    // ---- the world ticks on
    sky.shadowEvery = R.qualityName === 'ultra' || car.driving ? 1 : 2;   // moving fast, the shadows keep up every frame
    try { natWx.apply(dt); } catch (e) { if (!natWx._warned) { natWx._warned = 1; console.warn('natural weather', e); } }
    camera.getWorldDirection(G._skyCamFwd || (G._skyCamFwd = new THREE.Vector3()));
    const flash = sky.update(dt, ((clock.minute % 1440) + 1440) % 1440, player.body.pos, t, G.camIndoor, G._skyCamFwd);
    if (_inArena) { if (sky.rain) sky.rain.visible = false; if (sky.rainU?.uAmt) sky.rainU.uAmt.value = 0; }
    STREAM.update(camera.position, scene.fog?.density ?? 0.002, false, R.q.far, R.q.lodScale, R.q.shadowSpan);
    G.perf?.update(camera.position, R.q, G.camIndoor);
    CHAR_LIGHT.uKeyI.value = 0.2 + 0.4 * sky.indoor;
    R.grade.uniforms.uFlash.value = flash * (G.camIndoor ? 0.25 : 1);
    if (flash > 0.6 && !G._thunder) { G._thunder = true; bus.emit('thunder', G.camIndoor); } else if (flash < 0.2) G._thunder = false;
    if (G.trees) { G.trees.sway.uWind.value = sky.wind; G.trees.sway.uDir.value.copy(sky.windDir); G.trees.update(camera.position, R.q.far, R.q.lodScale); }
    G.lights.update(dt, camera.position, sky.night ?? 0, sky.w.rain);
    G.realism?.update(dt, sky, camera.position, ((clock.minute % 1440) + 1440) % 1440, !G.camIndoor);
    townNight(sky.night ?? 0);
    smoke.update(dt, camera.position, sky, ((clock.minute % 1440) + 1440) % 1440);
    streetBits.update(dt, ((clock.minute % 1440) + 1440) % 1440, sky.night ?? 0);
    if (B.worldClocks && !((G._wcN = (G._wcN | 0) + 1) & 7)) { const mn = ((clock.minute % 1440) + 1440) % 1440; for (const c of B.worldClocks) { const t = mn + c.off * 60; c.m.rotation.z = -(t % 60) / 60 * Math.PI * 2; c.h.rotation.z = -((t / 60) % 12) / 12 * Math.PI * 2; c.m.updateMatrix(); c.h.updateMatrix(); if (c.plaque) c.plaque.paint(clock.minute); } }
    spray.update(dt, camera.position);
    actorsNear.length = 0; actorsNear.push(player.body.pos); cast.doorActors(actorsNear, camera.position);
    updateDoors(B.doors, dt, actorsNear);
    updateFlags(G.flags, dt, sky, camera.position, t);
    props.update(dt);
    sound.update(dt);
    hud(dt);
    minimap.update(dt);
    if (G.running) { try { (G.chainWalls || startChainWalls(G))?.update(dt); (G.artFinish || startArtFinish(G))?.update(dt); } catch (e) { if (!G._chainErr) { G._chainErr = true; console.warn('chain wall', e); } } }   // JAP-98
    if (G.running) { try { (G.portraits || startPortraits(G))?.update(dt); } catch (e) { if (!G._portraitErr) { G._portraitErr = true; console.warn('portraits', e); } } }   // JAP-84
    R.render(dt, t);
    G.cabinetGaze?.update?.();
    input.endFrame();
  }

  // the day as the people in the building know it, for what they say in passing
  function dayInfo() {
    const s = G.career.s, ev = s.events;
    const trip = ev.find(e => (e.key === 'esopus' || e.key === 'visit') && (e.state === 'pending' || e.state === 'active'));
    const dl = ev.find(e => e.key === 'reach' && (e.state === 'pending' || e.state === 'active'));
    return { voteHour: s.bill.voteHour, bill: shortBill(s.bill), voted: !!s.whip.result, trip: trip ? { t: trip.t, hour: trip.hour } : null, deleg: dl ? { t: dl.t, hour: dl.hour, realm: dl.realm } : null, desk: s.desk[0]?.title || null, sponsor: s.bill.sponsor, address: G.address || null };
  }

  // ---- focus: the person, the place or the car in front of you
  function findFocus() {
    if (car.driving) return Math.abs(car.vF) < 3.5 ? { kind: 'exit', key: 'F', verb: 'Leave the car', who: '' } : null;
    // in the desk chair: the papers are a key away
    if (player.state === 'seat' && player.seat?.kind === 'desk') return { kind: 'desk', verb: 'Use the desk', who: '' };
    // still in the audience chair after one delegation: the next one, waiting on the sofas, is received from it
    if (player.state === 'seat' && player.seat?.kind === 'audience') { const st = player.seat, amb = cast.list.find((x) => x.deleg && !x.delegIdx && x.state !== 'gone' && x.goal?.type !== 'gone' && Math.hypot(x.pos.x - st.x, x.pos.z - st.z) < 6 && G.career.s.events.some((e) => e.key === 'reach' && e.state === 'active' && (e.realm || 'reach') === (x.realm || 'reach')));
      if (amb && !G.talking) return { kind: 'npc', npc: amb, verb: 'Receive', who: amb.p?.name || amb.name }; }
    if (player.state !== 'walk') return null;
    const pp = player.body.pos;
    let n = cast.facing(pp, player.yaw);
    if (n?.deleg) {
      // the envoys are received together, through the ambassador, and only while they are expected
      // each delegation by its own realm; whoever is already on their way out is not received
      const rk = n.realm || 'reach', live = n.goal?.type !== 'gone' && G.career.s.events.some(e => e.key === 'reach' && e.state === 'active' && (e.realm || 'reach') === rk);
      n = live ? (cast.list.find(x => x.deleg && (x.realm || 'reach') === rk && !x.delegIdx && x.state !== 'gone' && x.goal?.type !== 'gone') || n) : null;
    }
    // on a stand, an open place right at your knees comes before talking to whoever sits in the next row
    if (n?.seat?.level && player.state === 'walk' && (G.extraSeats || []).some((q) => q.level && !q.taken && Math.abs(pp.y - q.foot) < 0.2 && Math.hypot(q.x - pp.x, q.z - pp.z) < 0.65)) n = null;
    if (n) return { kind: 'npc', npc: n, verb: n.deleg ? 'Receive' : 'Talk to', who: n.p?.name || n.name };
    const dp = car.doorPoint(tmp2);
    if (Math.hypot(dp.x - pp.x, dp.z - pp.z) < 2.2 || Math.hypot(car.body.pos.x - pp.x, car.body.pos.z - pp.z) < 2.9) if (Math.abs(car.body.pos.y - pp.y) < 1.5) return { kind: 'car', key: 'F', verb: 'Drive', who: 'the state car' };
    const sp = director.near(pp);
    // any chair, bench, sofa or pew close by
    if (player.state === 'walk') { let bs = null, bd = sp ? 0.85 : 1.15; for (const L of [B.seats, B.autoSeats || [], G.extraSeats || []]) for (const st of L) { if (st.taken) continue; const dy = pp.y - (st.y - 0.46); if (dy < -0.5 || dy > 0.7 || (st.level && Math.abs(dy) > 0.2)) continue; const d = Math.hypot(st.x - pp.x, st.z - pp.z); if (d < bd) { if (st.auto && B.seats.some((q) => Math.abs(q.x - st.x) < 0.4 && Math.abs(q.z - st.z) < 0.4)) continue; bd = d; bs = st; } } if (bs) return { kind: 'sit', seat: bs, verb: bs.kind === 'king' ? "Take the King's Seat" : bs.kind === 'memberSeat' ? 'Take the chair' : 'Sit down', who: bs.kind === 'memberSeat' ? '(a member\u2019s chair)' : '' }; }
    if (sp) return { kind: 'spot', spot: sp, verb: director.label(sp), who: '' };
    // on or beside a road, with nothing else to hand: hail the King's Taxi (K opens it from anywhere near a road)
    return null;
  }
  function setFocus(f) {
    const same = f && focus && f.kind === focus.kind && f.npc === focus.npc && f.spot === focus.spot && f.seat === focus.seat && f.verb === focus.verb;   // the chair too: along a row, E takes the one you are beside
    if (same) return;
    if (focus?.npc) focus.npc.focus = false;
    focus = f; if (f?.npc) f.npc.focus = true;
    if (!f) { promptEl.classList.add('hide'); return; }
    clear(promptEl);
    const dev = input.lastDevice, k = f.key === 'F' ? (dev === 'pad' ? 'X' : dev === 'touch' || input.touchOn ? 'Car' : 'F') : (dev === 'pad' ? 'A' : input.touchOn ? 'E' : 'E');
    promptEl.append(el('kbd', null, k), ' ' + f.verb + (f.who ? ' ' : ''), f.who ? el('span', { class: 'who' }, f.who) : '');
    // what they do, and what they are about right now
    if (f.npc && (f.npc.title || f.npc.doing)) promptEl.append(el('div', { style: { fontSize: '11px', opacity: '.75', marginTop: '2px' } }, [f.npc.title, f.npc.doing].filter(Boolean).join(' \u00b7 ')));
    promptEl.classList.remove('hide');
  }
  G.act = act;   // [WebXR]
  async function act(f) {
    if (f.kind === 'exit') return exitCar(false);
    if (f.kind === 'car') return enterCar();
    setFocus(null);
    if (f.kind === 'npc') {
      const n = f.npc;
      if (n.deleg) { await delegationScene(G, n); return; }
      if (n.shopKeeper && !G.inShop) { const m = await import('./world/shopinterior.js'); return m.counterScene(G); }
      if (n.child || n.id === 'school:teacher') { const m = await import('./game/schools.js'); return n.child ? m.childScene(G, n) : m.headScene(G); }
      if (n.acadService || n.academyLifeId) { try { const m = await import('./game/academylife.js'); const id = m.talkTargetId(G, n); if (id && await m.studentScene(G, n, id)) return; } catch (e) { console.warn('academylife talk', e); } }
      if (n.college) { import('./game/academyservice.js').then((a) => a.init?.(G)).catch((e) => console.warn('academyservice', e)); const m = await import('./game/college.js'); return m.talk(G, n); }
      if (n.lobby) { const m = await import('./game/interests.js'); return m.talk(G, n); }
      return talkTo(G, n);
    }
    if (f.kind === 'desk') { const m = await import('./game/scenes.js'); return m.deskScene(G); }
    if (f.kind === 'sit') {
      player.sitOn(f.seat);
      // the chair at the head of the sitting area: if a delegation is waiting on the sofas, the audience begins
      if (f.seat.kind === 'caucusHead' && G.career.s.bill && !G.career.s.whip?.result && G.career.s.flags?.caucusDay !== G.career.s.day) { const m = await import('./game/caucus.js'); return m.caucusScene(G); }
      // a chair in a lecture theatre or a schoolroom: if there is a lecture on, you are in it
      if (f.seat.lecture === 'college') { const m = await import('./game/college.js'); return m.sitLecture(G, f.seat); }
      // JAP-109: a seat in a Military College side classroom, a Naval Academy or Esopus University lecture hall joins that room's scheduled class
      if (f.seat.lecture === 'sideclass') { const m = await import('./game/classroom_schedule.js'); return m.sitSideClass(G, f.seat); }
      if (f.seat.lecture === 'school') { const m = await import('./game/schools.js'); return m.sitLesson?.(G, f.seat); }
      if (f.seat.kind === 'audience') { const amb = cast.list.filter((x) => x.deleg && !x.delegIdx && x.state !== 'gone' && x.goal?.type !== 'gone' && G.career.s.events.some((e) => e.key === 'reach' && e.state === 'active' && (e.realm || 'reach') === (x.realm || 'reach'))).sort((a, b) => Math.hypot(a.pos.x - f.seat.x, a.pos.z - f.seat.z) - Math.hypot(b.pos.x - f.seat.x, b.pos.z - f.seat.z))[0]; if (amb && Math.hypot(amb.pos.x - f.seat.x, amb.pos.z - f.seat.z) < 6) { await sleep(700); await delegationScene(G, amb); } return; }
      // the chair at the head of state's desk opens the desk, as if you had come to it by the door
      if (G.isHead && Math.hypot(f.seat.x + 47, f.seat.z) < 1.3 && Math.abs(f.seat.y - 0.46 - 3) < 1.2) { player.seat.kind = 'desk'; const m = await import('./game/scenes.js'); return m.deskScene(G); }
      return;
    }
    if (f.kind === 'taxi') { const m = await import('./game/taxi.js'); return m.taxiSheet(G); }
    if (f.kind === 'spot') {
      try { await director.use(f.spot); } catch (e) { console.error(e); G.errors.push(String(e?.stack || e)); ui.endTalk(); player.state = player.state === 'locked' ? 'walk' : player.state; }
    }
  }

  // the inside is drawn room by room: the room you are in, the rooms through its doors, and theirs
  let visKey = '';
  function setZones(inV, outV, roomKey) {
    const Z = G.zones, vk = inV ? (roomKey || '*') : '-';
    if (Z.showIn !== inV || vk !== visKey) {
      Z.showIn = inV; visKey = vk;
      const vis = inV && roomKey ? nav.visible(roomKey) : null;
      for (const m of Z.zoneIn) { const rr = m.userData.rooms; m.visible = inV && (!vis || !rr || rr.some(r => vis.has(r))); }
    }
    if (Z.showOut !== outV) { Z.showOut = outV; for (const m of Z.zoneOut) m.visible = outV; }
  }
  const winDay = new THREE.Color(0xd6e4ff), winDusk = new THREE.Color(0xffb27a), winNight = new THREE.Color(0x0e1a33), winWarm = new THREE.Color(0xffd29a), winSky = new THREE.Color(0xa9bccb);
  function windowGlow(indoorCam) {
    const W = M.window, day = sky.dayLight ?? 1, night = sky.night ?? 0, dim = sky.w.dim;
    if (indoorCam) { W.emissive.copy(winNight).lerp(winDusk, clamp(day * 2, 0, 1) * (1 - day)).lerp(winDay, day); W.emissiveIntensity = (0.08 + day * 1.35) * (1 - dim * 0.45) + (R.grade.uniforms.uFlash.value * 2); }
    else { W.emissive.copy(winSky).lerp(winWarm, clamp(night * 1.6, 0, 1)); W.emissiveIntensity = 0.04 + day * 0.26 * (1 - dim * 0.35) + night * 0.85; }   // by day the glass gives back the sky; after dark, the lamps inside
    weather.uNight.value = night;
  }

  // ---- what the screen says
  const subEl = $('#subtitle'); let subT = 0;
  // speaking aloud in the world: the browser hears you; the person you face hears it too and answers
  function speakAloud() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { if (ui.busy) return; ui.sheet((doc, done) => { const inp = el('input', { type: 'text', maxlength: '300', placeholder: 'What you say aloud, to whoever is here', style: { width: '100%', padding: '8px', fontSize: '16px' } }); const go = () => { const t = inp.value.trim(); done(null); if (!t) return; import('./game/address.js').then((m) => m.deliverSpoken(G, t, player, camRig.yaw)).catch((e) => console.warn(e)); }; inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }); doc.append(el('div', { class: 'kick' }, 'Speak aloud'), el('h2', null, 'Say it to the room'), inp, el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: go }, 'Say it'), el('button', { class: 'btn', onclick: () => done(null) }, 'Not now'))); setTimeout(() => inp.focus(), 50); }); return; }
    if (G._sr) { try { G._sr.stop(); } catch (e) { } G._sr = null; return; }   // already listening: this press ends it
    const r = G._sr = new SR(); r.lang = 'en-GB'; r.interimResults = true; let said = '';
    const tip = ui.toast('\ud83c\udf99 Listening\u2026 let go of V when you have said it', '', 60000);
    r.onresult = (e) => { said = ''; for (const x of e.results) said += x[0].transcript; if (tip) tip.textContent = '\ud83c\udf99 ' + said; };
    r.onerror = (e) => ui.toast(e.error === 'not-allowed' ? 'The browser was not allowed to use the microphone. Allow it from the padlock in the address bar.' : 'Did not catch that.', '', 4000);
    const err0 = r.onerror; r.onerror = (e) => { if (G._sr === r) G._sr = null; tip?.remove?.(); err0(e); };
    r.onend = () => { if (G._sr === r) G._sr = null; tip?.remove?.(); said = said.trim(); if (!said) return;
      import('./game/address.js').then((m) => m.deliverSpoken(G, said, player, camRig.yaw)).catch((e) => console.warn(e)); };
    try { r.start(); } catch (e) { G._sr = null; }
  }
  // voices: people near you are heard; across a hall they are only seen talking
  bus.on('bark', ({ npc, name, text, why }) => { if (why === 'you' || why === 'room' || !text) return; const P = player.body.pos; if (npc?.pos && Math.hypot(npc.pos.x - P.x, npc.pos.z - P.z) > (why === 'work' || why === 'roll' ? 40 : 12)) return; G.voices?.say(npc || { id: name, name }, text, { interrupt: why === 'ground', queue: why === 'ground' || why === 'chat' ? 1 : 3 }); });
  const byName = (nm) => cast.list.find((x) => (x.p?.name || x.name) === nm) || null;
  ui.onLine = (o) => { if (o.line && o.line !== '\u2026' && o.name) G.voices?.say(byName(o.name) || { id: o.name, name: o.name }, o.line); };
  ui.stopTalk = () => G.livetalk?.abort();
  ui.freeTalk = async (o, text) => {
    const n = byName(o.name) || { id: null, name: o.name, p: { name: o.name, lines: {} } }; const LT = G.livetalk;
    n.speak?.(4); G.career.note(`Said to ${o.name}: \u201c${text.slice(0, 120)}\u201d`);
    try { const r = LT?.up ? await LT.reply(n, text, (t) => ui.setLine(t), o.line) : null; if (r?.text) { n.speak?.(Math.min(6, 1 + r.text.length * 0.03)); return r.text; } } catch (e) { /* */ }
    try { const g = LT?.offline(n, text); if (g) return g; } catch (e) { }
    try { const GS = await import('./game/generative_speech.js'); return GS.replyTo(G, n, text); } catch (e) { return ''; }   // JAP-88: generated words only, never a canned line
  };
  import('./game/chatter.js').then((m) => m.startChatter(G)).catch((e) => console.warn(e));
  import('./game/intel.js').then((m) => m.startIntel(G)).catch((e) => console.warn('intel', e));
  import('./game/intelhq.js').then((m) => m.initIntelHQ(G)).catch((e) => console.warn('intel hq', e));
  import('./game/un.js').then((m) => { m.ensureUN(G); m.unTick(G); bus.on('newday', () => { try { m.unTick(G); } catch (e) { console.warn('un tick', e); } }); }).catch((e) => console.warn('un', e));
  import('./game/un_delegates.js').then((m) => { m.syncUNDelegates(G); bus.on('newday', () => { try { m.syncUNDelegates(G); } catch (e) { console.warn('un delegates', e); } }); }).catch((e) => console.warn('un delegates', e));
  import('./game/alma.js').then((m) => { m.syncAlmaFromRecords(G); bus.on('newday', () => { try { m.syncAlmaFromRecords(G); } catch (e) { console.warn('alma', e); } }); }).catch((e) => console.warn('alma', e));
  import('./game/worldsports.js').then((m) => m.startWorldSports(G)).catch((e) => console.warn('worldsports', e)); import('./game/attendance.js').then((m) => m.initAttendance(G)).catch((e) => console.warn('attendance', e)); import('./game/lore.js').then((m) => m.startLore(G)).catch((e) => console.warn('lore', e));   // world sport, the Olympics, the networks, and the living lore
  import('./game/tronf1.js').then((mod) => mod.initTronF1(G)).catch((e) => console.warn('tronf1', e));
  import('./game/gossip.js').then((m) => m.startGossip(G)).catch((e) => console.warn('gossip', e));   // ambient NPC-to-NPC talk and organic gossip
  if (city.college) import('./game/college.js').then((m) => m.init(G, { ...city.college, clock: city.collegeClock || [], course: city.collegeCourse })).catch((e) => console.warn(e));
  cast.live = (n, why, fb) => { const LT = G.livetalk; if (!LT?.up || LT.busy) return Promise.resolve(fb); return LT.line(n, `${G.seed.you.name} (${G.address}) is walking past you. Say one short sentence to them, as you would in passing, in your own voice: about what is on your mind, the day, or them.`, fb, null, 8000, 45).then((r) => r.text); };
  bus.on('bark', ({ name, text }) => {
    clear(subEl); if (name) subEl.append(el('span', { class: 'who' }, name + ': '));
    subEl.append(text); subEl.style.opacity = 1; clearTimeout(subT); subT = setTimeout(() => { subEl.style.opacity = 0; }, 1800 + text.length * 55);
  });
  bus.on('notify', (n) => { ui.toast(el('span', null, n.from ? el('b', { class: 'from' }, n.from + ' · ') : '', n.text), 'gold', Math.min(9000, 3500 + (n.text || '').length * 45)); phone.push(n); });
  // the mouse goes back into the game only when nothing is open: one panel often hands straight on to another
  // (the desk to its computer), and capturing it in between left the pointer dead over the second
  bus.on('ui', (on) => { $('#app').classList.toggle('busy', !!on); if (on) { input.releaseLock(); return; } input.edge.clear(); setTimeout(() => { if (G.running && !coarse && !menu.isOpen && !ui.busy && !G.proceedings?.watching) input.requestLock(); }, 180); });
  const inCombat = () => !!document.querySelector('#flight-sortie, #naval-combat');
  G._releaseCursorForCombat = () => {
    if (document.pointerLockElement) { G._combatUnlock = true; input.releaseLock(); }
  };
  G._leaveCombat = () => {
    input.edge.delete('Escape'); input.down.delete('Escape');
    G._combatLeftAt = performance.now();
    if (document.pointerLockElement) { G._combatUnlock = true; input.releaseLock(); }
  };
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement && (ui.busy || menu.isOpen || document.getElementById('dress') || inCombat())) {
      if (inCombat()) G._combatUnlock = true;
      input.releaseLock();
    } else if (document.pointerLockElement) G._combatUnlock = false;
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && G._combatUnlock) { G._combatUnlock = false; return; }
    if (inCombat()) return;
    if (!document.pointerLockElement && G._combatLeftAt && performance.now() - G._combatLeftAt < 1500) return;
    if (!document.pointerLockElement && G.running && !coarse && !ui.busy && !menu.isOpen && !G.testing && !G.proceedings?.watching && !G._noMenuOnUnlock && !tvOpen() && !document.getElementById('dress') && !G.pocket?.notesOpen && !document.getElementById('pocket-note')) menu.open(); });
  bus.on('crash', (imp) => { camRig.shake(clamp(imp / 14, 0.15, 0.8)); });
  bus.on('ped', (n) => { cast.bark(n, 'bump', true); G.career.nudge('approval', -0.05, 0, 100); });
  bus.on('sunk', () => { ui.toast('The state car went into the water. Your driver has it fished out and waiting on the bank.'); G.career.nudge('approval', -0.3, 0, 100); });
  bus.on('newday', (d) => { try { nightly(G, d ?? G.career.s.day); } catch (e) { console.warn('engine night', e); } });
  // the original's own panels on this career: docket, phone, statutes, gallery, ledgers, purse, family, world, offices
  try { startAcademy(G); } catch (e) { console.warn('academy', e); }
  try { startPlaces(G); } catch (e) { console.warn('places', e); }
  try { startResearch(G); } catch (e) { console.warn('research', e); }
  // the research into general minds: a day of it each morning, and what it builds standing in the world
  bus.on('newday', (d) => { try { agiDay(G, d ?? G.career.s.day); } catch (e) { console.warn('research day', e); } });
  try { startAgiWorks(G); } catch (e) { console.warn('research works', e); }
  try { startCabinetGaze(G); } catch (e) { console.warn('cabinet gaze', e); }
  try { startOrigins(G); } catch (e) { console.warn('origins', e); }
  try { startRegalia(G); } catch (e) { console.warn('regalia', e); }
  import('./game/garrison.js').then((m) => m.startGarrison(G)).catch((e) => console.warn('garrison', e));   // Fort Steadfast's garrison: the graduates posted there, on the post
  import('./game/giving.js').then((m) => m.startGiving(G)).catch((e) => console.warn('giving', e));   // money as influence, for everyone (game/giving.js)
  import('./game/energy.js').then((m) => { m.startEnergy(G); setInterval(() => { try { if (G.running) G._energy.tick(); } catch (e) { /* */ } }, 500); }).catch((e) => console.warn('energy', e));   // energy and fitness (game/energy.js)
  import('./game/academy_stay.js').then((m) => m.initAcademyStay(G)).catch((e) => console.warn('academy stay', e));   // JAP-111: Military Academy Full-Schedule Stay Mode
  import('./game/academylife.js').then((m) => m.initAcademyLife(G)).catch((e) => console.warn('academylife', e));   // academy registration, grades, campus residence, curriculum calendar and Graduation Day
  import('./game/real_schools.js').then((m) => m.initRealSchools(G, { bus })).catch((e) => console.warn('real schools', e));   // JAP-92: real functioning school curriculums, transcripts, classrooms, drop-in study and campus movement
  import('./game/pocketai.js').then((m) => m.startPocket(G)).catch((e) => console.warn('pocket', e));
  try { startProceedings(G); } catch (e) { console.warn('proceedings', e); }
  import('./game/docket.js').then((m) => m.startDocket(G)).catch((e) => console.warn('docket', e));
  import('./ui/pocket.js').then((m) => m.initPocket(G)).catch((e) => console.warn('pocket hud', e));   // JAP-93: pocket watch, notepad, first-person immersive view, compass
  import('./game/proceedings.js').then((m) => m.plates(G, 'floor')).catch(() => {});
  try { startClassic(G); } catch (e) { console.warn('classic', e); }
  // the offices of the Union: holders, duties, your powers, the Capitol Police and the uniform
  // every meeting is live chat: wherever someone speaks to you in a scene (the cabinet, a delegation, a hearing, a
  // caucus), you may answer in your own words, and they answer you live, then the meeting goes on where it was
  { const say0 = G.ui.say.bind(G.ui);
    G.ui.say = async (o) => {
      if (!o || 'ask' in o || !o.name || o.live === false || (G.talking && !G.talking.deleg)) return say0(o);
      const who = G.cast?.list.find((n) => (n.p?.name || n.name) === o.name) || { name: o.name, p: { name: o.name, role: o.role, lines: {} }, speak() {}, seed: 0 };
      let cur = { ...o, ask: 'Or say something in your own words\u2026' };
      for (let k = 0; k < 12; k++) {
        const r = await say0(cur);
        if (!r || typeof r !== 'object') return r;
        const LT = G.livetalk; who._ctx = `${o.role ? o.role + '. ' : ''}You are in the middle of a working meeting with ${G.seed.you.name} (${G.address}). You had just said: "${String(cur.line || '').slice(0, 400)}" This is work: answer as your office requires, on the business you were discussing and what was just put to you, with facts, a recommendation or an objection. Do not drift into small talk, pleasantries or your own life.`;
        say0({ name: o.name, role: o.role, you: `You: ${r.text}`, line: '\u2026', choices: [{ t: 'Stop waiting' }] }).then(() => LT?.abort?.());
        const a = LT ? ((await LT.reply(who, r.text, (t) => G.ui.setLine(t), cur.line)) || { text: LT.offline(who, r.text) }) : { text: 'Let us keep to the matter in hand.' };
        who._ctx = null; try { who.speak?.(Math.min(5, 0.8 + a.text.length * 0.02)); G.voices?.say(who, a.text); } catch (e) { }
        cur = { ...o, you: `You: ${r.text}`, line: a.text, note: a.live ? `Live \u00b7 ${LT.model}` : 'Answered from the record, not live.', ask: 'Or say something in your own words\u2026' };
      }
      return say0({ ...o, ask: undefined });
    }; }
  try { startOffices(G); } catch (e) { console.warn('offices', e); }
  try { startLives(G); } catch (e) { console.warn('lives', e); }
  import('./game/errands.js').then((m) => { G.errands = m; try { m.startErrands(G); } catch (e) { console.warn('errands', e); } }).catch((e) => console.warn(e));
  import('./game/court.js').then((m) => { G.court = m; }).catch((e) => console.warn(e));
  // [jupiter/family] Generational dynasties, family life & romance progression
  import('./game/genealogy.js').then((m) => m.startGenealogy(G)).then(() => import('./game/family.js')).then((m) => m.startFamily(G)).then(() => import('./game/romance.js')).then((m) => m.startRomance(G)).catch((e) => console.warn('family', e));
  import('./world/kit.js').then((m) => { G.shelves = m.SHELVES; }).catch(() => { });
  import('./game/billstage.js').then((m) => { G.billStage = m.stageText; }).catch(() => { });
  import('./game/cinema.js').then((m) => { G.cinema = m; try { m.startCinema(G); } catch (e) { console.warn('cinema', e); } }).then(() => import('./world/cinemarex.js')).then((m) => { try { m.startCinemaRex(G); } catch (e) { console.warn('cinema rex', e); } }).catch((e) => console.warn(e));
  import('./game/police.js').then((m) => { G.police = m; try { m.startPolice(G); } catch (e) { console.warn('police', e); } }).catch((e) => console.warn(e));
  import('./game/local_gov.js').then((m) => m.startLocalGov(G)).catch((e) => console.warn('local gov', e)); import('./game/town_condition.js').then((m) => m.startTownCondition(G)).catch((e) => console.warn('town condition', e)); import('./game/street_police.js').then((m) => m.startStreetPolice(G)).catch((e) => console.warn('street police', e)); import('./game/hidden_achievements.js').then((m) => m.startHiddenAchievements(G)).catch((e) => console.warn('hidden achievements', e));   // JAP-106
  import('./game/rallies.js').then((m) => { G.rallies = m; try { m.startRallies(G); } catch (e) { console.warn('rallies', e); } }).catch((e) => console.warn(e));
  import('./game/emergent.js').then((m) => { G.emergent = m; try { m.startEmergent(G); } catch (e) { console.warn('emergent', e); } }).catch((e) => console.warn(e));
  import('./game/faith.js').then((m) => { G.faith = m; try { m.startFaith(G); } catch (e) { console.warn('faith', e); } }).catch((e) => console.warn(e));
  import('./game/gather.js').then((m) => { G.gather = m; try { m.startGatherings(G); } catch (e) { console.warn('gatherings', e); } }).catch((e) => console.warn(e));
  import('./game/ceremonies.js').then((m) => { G.ceremoniesModule = m; try { m.startCeremonies(G); } catch (e) { console.warn('ceremonies', e); } }).catch((e) => console.warn(e));
  import('./game/grand_parade.js').then((m) => m.startGrandParade(G)).catch((e) => console.warn('grand parade', e));   // JAP-103
  import('./game/marching_band.js').then((m) => m.startMarchingBand(G)).catch((e) => console.warn('marching band', e));   // JAP-103
  import('./ui/phone_music.js').then((m) => m.installMusicApp(G)).catch((e) => console.warn('music app', e));   // JAP-104
  import('./audio_binaural.js').then((m) => m.startBinaural(G)).catch((e) => console.warn('binaural', e));   // JAP-104
  import('./game/week.js').then((m) => { G.week = m; try { m.startWeek(G); } catch (e) { console.warn('week', e); } }).catch((e) => console.warn(e));
  import('./game/party.js').then((m) => { G.party = m; try { m.startParties(G); } catch (e) { console.warn('parties', e); } }).catch((e) => console.warn(e));
  import('./game/advisors.js').then((m) => { G.advisors = m; try { m.startAdvisors(G); } catch (e) { console.warn('advisors', e); } }).catch((e) => console.warn(e));
  import('./game/population_growth.js').then((m) => { G.pop = m; try { m.startPopulation(G); } catch (e) { console.warn('population', e); } }).catch((e) => console.warn('population', e));
  import('./game/folk.js').then((m) => { G.folk = m; try { m.startFolk(G); } catch (e) { console.warn('folk', e); } }).catch((e) => console.warn(e));
  import('./game/pulse.js').then((m) => m.startPulse(G)).catch((e) => console.warn('pulse', e));
  import('./game/betting.js').then((m) => { G.betting = m; try { m.startBetting(G); } catch (e) { console.warn('betting', e); } }).catch((e) => console.warn(e));
  import('./game/taxi.js').then((m) => { G.taxi = m; try { m.startTaxi(G); } catch (e) { console.warn('taxi', e); } }).catch((e) => console.warn(e));
  import('./game/pong.js').then((m) => { G.league = m; try { m.startLeague(G); } catch (e) { console.warn('league', e); } }).catch((e) => console.warn(e));
  import('./game/broadcast.js').then((m) => { try { m.startBroadcast(G); } catch (e) { console.warn('broadcast', e); } }).catch((e) => console.warn(e));
  import('./game/officestaff.js').then((m) => { try { m.startOfficeStaff(G); } catch (e) { console.warn('office staff', e); } }).catch((e) => console.warn(e));   // officials' staffs, the Cannon suites and the Sovereign's Residence
  import('./game/ties.js').then((m) => { G.ties = m; setTimeout(() => { try { m.startTies(G); } catch (e) { console.warn('ties', e); } }, 1500); }).catch((e) => console.warn(e));
  bus.on('newday', () => { if (!car.driving) car.place(city.carHome.x, city.carHome.y, city.carHome.z, city.carHome.yaw); clock.speed = 1; props.tidy(); saver.save('morning'); });
  bus.on('goal', () => { goalKey = ''; });

  const hTime = $('#h-time'), hDate = $('#h-date'), hWx = $('#h-wx'), hSpd = $('#h-spd'), placeN = $('#place-n'), placeS = $('#place-s');
  const hNow = $('#h-now'), trEl = $('#hud-tr'), goalEl = $('#goal-list'), wpEl = $('#waypoint'), wpArrow = $('#wp-arrow'), wpText = $('#wp-text'), speedo = $('#speedo'), reticle = $('#reticle');
  // tap Energy for a cup of coffee where there is one to be had: a café, a bakery, a hotel, the mess, a cloakroom or an office
  trEl?.addEventListener('click', (e) => {
    const t = e.target; if (!t || !/Energy/.test(t.textContent + (t.previousElementSibling?.textContent || ''))) return;
    let room = null; try { room = B.roomAt(G.player.body.pos.x, G.player.body.pos.y + 0.5, G.player.body.pos.z); } catch (er) { room = null; } const nm = String(room?.name || room?.id || '') + ' ' + String(G.room?.name || '');
    if (!/caf|coffee|bak|hotel|mess|cloak|kitchen|office|canteen|tavern|inn|wardroom/i.test(nm)) { ui.toast('No coffee here. A café, the mess or an office will have some.', '', 2600); return; }
    ui.toast(G._energy?.coffee() || '', 'gold', 2600);
  });
  // the Today list sits under the clock panel, however tall the Now and bill lines make it: it never covers them
  { const tl = $('#hud-tl'), gl = $('#goals'); if (tl && gl && window.ResizeObserver) { const place = () => { const r = tl.getBoundingClientRect(); if (r.height) gl.style.top = Math.round(r.bottom + 8) + 'px'; }; new ResizeObserver(place).observe(tl); addEventListener('resize', place); place(); } }
  let lastRoom = null, hudT = 0, goalKey = '', statKey = '';
  const camDir = new THREE.Vector3();
  function hud(dt) {
    // fast: the speedometer and the waypoint arrow
    if (car.driving) {
      // the speed, and the posted limit where you are in a red ring beside it, as the signs on the road show it: the
      // number goes amber a little over the limit and red well over
      const kmh = Math.round(Math.abs(car.vF) * 3.6), lim = G.zone?.limit ?? null, over = lim == null ? 0 : kmh > lim + 8 ? 2 : kmh > lim ? 1 : 0;
      const sk = kmh + (car.cruise ? 'c' + Math.round(car.cruise * 3.6) : '') + ':' + lim + ':' + (car.vF < -0.3 ? 'R' : car.gear);
      if (speedo._k !== sk) { speedo._k = sk; clear(speedo);
        if (lim != null) speedo.append(el('span', { class: 'limsign', title: `${G.zone.name}: the limit is ${lim} km/h` }, String(lim)));
        speedo.append(el('span', { style: { color: over === 2 ? '#ff6b5a' : over === 1 ? '#f0c96a' : '' } }, String(kmh)), el('small', null, `km/h · ${car.vF < -0.3 ? 'R' : car.gear}${car.cruise ? ' · cruise ' + Math.round(car.cruise * 3.6) : ''}`)); } }
    const o = director.obj;
    if (o && G.running && !ui.busy && o.d > 4) {
      camera.getWorldDirection(camDir);
      const rel = wrapAngle(Math.atan2(o.x - camera.position.x, o.z - camera.position.z) - Math.atan2(camDir.x, camDir.z));
      const wrot = `rotate(${(-rel).toFixed(3)}rad)`; if (wpArrow._t !== wrot) { wpArrow._t = wrot; wpArrow.style.transform = wrot; }   // JAP-72: write only on change
      const dd = o.d > 1000 ? (o.d / 1000).toFixed(1) + ' km' : Math.round(o.d) + ' m';
      const txt = `${o.label} · ${dd}`; if (wpText.textContent !== txt) wpText.textContent = txt;
      if (wpEl._h !== false) { wpEl._h = false; wpEl.classList.remove('hide'); }
    } else if (wpEl._h !== true) { wpEl._h = true; wpEl.classList.add('hide'); }
    { const rh = camRig.mode !== 'first' || ui.busy; if (reticle._h !== rh) { reticle._h = rh; reticle.classList.toggle('hide', rh); } }
    hudT -= dt; if (hudT > 0) return; hudT = 0.25;
    const s = G.career.s;
    const m = ((clock.minute % 1440) + 1440) % 1440;
    { const ht = fmtTime(m); if (hTime._t !== ht) { hTime._t = ht; hTime.textContent = ht; } }
    { const dd = dateOf(clock.day, seed.clock.year0 || 1812); const hdt = `Day ${clock.day} · ${dd.holiday ? dd.holiday.name + ', ' + dd.dom + ' ' + dd.month : dd.short} · ${dd.season} · ${G.congressName()}`; if (hDate._t !== hdt) { hDate._t = hdt; hDate.textContent = hdt; } const htt = `Day ${clock.day} of your time in office, ${dd.text}`; if (hDate._tt !== htt) { hDate._tt = htt; hDate.title = htt; } if (G.festive) G.festive.set(dd.holiday); }
    { const nwA = natWx.last; const hw = nwA ? `${nwA.label} · ${Math.round(nwA.tempF)}°` : `${sky.label}`; if (hWx._t !== hw) { hWx._t = hw; hWx.textContent = hw; } }
    { const hs = clock.speed > 1 ? `×${clock.speed}` : ''; if (hSpd._t !== hs) { hSpd._t = hs; hSpd.textContent = hs; } }
    // what you are doing now, and where your bill stands: always in view
    { let now = '';
      const W = G.proceedings?.watching, rn = G.room?.name;
      if (document.getElementById('rexscreen')) now = 'At the pictures, Cinema Rex';
      else if (document.getElementById('bookread')) now = 'Reading';
      else if (G.activity) now = G.activity;
      else if (W) now = `${G.proceedings?.member ? 'In your seat' : 'Watching'}: ${rn || W}`;
      else if (G.talking?.name) now = `Talking with ${G.talking.name}`;
      else if (car.driving) now = `Driving${G.zone ? ' \u00b7 ' + G.zone.name + ', limit ' + G.zone.limit : ''}`;
      else if (G.inShop) now = `In ${G.inShop.name.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w/g, (c) => c.toLowerCase())}`;
      else if (rn) now = `${/\b(Road|Street|Avenue|Lane|Square|Green|Lawn|Steps|Quay|Bridge)$/.test(rn) ? 'On' : 'In'} ${rn.replace(/^The /, 'the ')}`;
      const b = s.bill; let bl = '';
      if (b) { try { bl = `Your bill: ${b.title} \u2014 ${G.billStage ? G.billStage(s, b) : ''}`; } catch (e) { } }
      const k = now + '|' + bl; if (hNow && hNow._k !== k) { hNow._k = k; clear(hNow); if (now) hNow.append(el('div', null, el('b', null, 'Now: '), now)); if (bl) hNow.append(el('div', { style: { opacity: 0.85 } }, bl)); } }
    const rk = G.room?.key || null;
    if (rk !== lastRoom) { lastRoom = rk; placeN.textContent = G.room?.name || ''; placeS.textContent = G.room?.sub || ''; const pl = $('#place'); pl.classList.remove('show'); void pl.offsetWidth; if (G.room) pl.classList.add('show'); }
    // the numbers that matter
    const c = G.career.house.count();
    const stats = [['Approval', Math.round(s.approval) + '%'], ['The country', (s.mood > 0 ? '+' : '') + s.mood.toFixed(1)], ['Standing', Math.round(s.standing)], ['Influence', Math.round(Number.isFinite(s.influence) ? s.influence : (G.seed?.you?.influence ?? 40)) + ' / 100'], s.whip.result ? ['The vote', `${s.whip.result.aye}–${s.whip.result.no}`] : ['Whip', `${c.aye} / ${c.need}`], ['Purse', 'ƒ' + Math.round(s.cash).toLocaleString('en-US'), 'wide'], ['Bread', s.bread.toFixed(2), 'wide'], ...(G._energy?.me() ? [['Energy', Math.round(G._energy.me().energy) + ' / ' + (70 + Math.round(60 * G._energy.me().fitness)), 'wide']] : [])];
    const sk = JSON.stringify(stats);
    if (sk !== statKey) { statKey = sk; clear(trEl); for (const [k, v, cls] of stats) trEl.append(el('span', { class: cls || null }, k), el('b', { class: cls || null }, String(v))); }
    // today
    const evs = s.events.filter(e => e.state === 'pending' || e.state === 'active');
    const list = [...s.goals.map(g => ({ t: g.key === 'mail' && G.career.unread() ? `${g.t} (${G.career.unread()})` : g.t, done: g.done, failed: g.failed })), ...evs.map(e => ({ t: `${fmtTime(e.hour * 60)} · ${e.t}`, done: false, now: e.state === 'active' }))];
    const gk = JSON.stringify(list);
    if (gk !== goalKey) {
      goalKey = gk; clear(goalEl);
      for (const g of list) goalEl.append(el('li', { class: (g.done ? 'done' : '') + (g.failed ? ' failed' : '') + (g.now ? ' now' : '') }, el('i'), el('span', null, g.t)));
    }
  }
  import('./xr/xr.js').then((m) => m.initWebXR(G)).catch((e) => console.warn('webxr', e));   // [WebXR]
  R.r.setAnimationLoop(frame);   // [WebXR] drives both desktop rAF and WebXR sessions

  // ---- saving: on the hour of the game, when the tab hides, and at the start of each day
  setInterval(() => { if (G.running && !ui.busy && !director.ending) saver.save('auto'); }, 60000);   // JAP-107: gentler autosave cadence; the save itself waits for idle / standing still
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.running) saver.save('hidden'); });
  window.addEventListener('pagehide', () => { if (G.running) saver.save('hidden'); });
  window.claude?.hot?.snapshot?.(() => ({ save: saver.snapshot() }));

  // ---- a different term: from a file, the account, or day one again
  G.applySave = async (sv, why) => {
    await ui.fade(true, 500);
    // Finish any write of the previous career before replacing it.
    if (saver._saving) await saver._saving.catch(() => false);
    if (car.driving) exitCar(true);
    if (why === 'fresh') { await saver.wipe(); phone.notes.length = 0; }
    G.career = new Career(seed, sv?.career || null); try { G.restyle?.(G.career.s.look?.length ? G.career.s.look : seed.you.look); } catch (e) { } for (const n of cast.list) if (n.p) G.career.know(n.p); G.minds = new Minds(G); G.wireCareer();
    saver.loadedAt = sv?.at || Date.now();
    try { G.jupiterSentience?.init(G, { bus }); } catch (e) { console.warn('jupiter sentience', e); }   // JAP-90: rebind to the loaded career
    /* jupiter-forge */ try { G.forge?.initForge(G, { bus, fromSave: why !== 'fresh' }); } catch (e) { console.warn('forge', e); }
    clock.day = G.career.s.day; clock.minute = sv?.career?.minute ?? G.career.s.minute; clock.speed = 1; clock.paused = false;
    director.last = clock.minute; director.rolling = null; director.ending = false; director.boardKey = ''; director.drawBoard();
    natWx.load(sv?.atmo || null); natWx.apply(0.016); const wx = sky.wKey; cast.wet = wx === 'rain' || wx === 'storm' || wx === 'snow';   // JAP-95
    city.flood?.set(G.career.s.flood); props.tidy();
    for (const n of cast.list.slice()) if (n.deleg) cast.remove(n);
    try { G.refreshFirstConsulStatues?.(); } catch (e) { console.warn('first consul statue', e); }   // JAP-85
    cast.resetDay(clock.minute); lastMin = -1; goalKey = ''; statKey = ''; G.waypoint = null;
    const at = sv?.player; if (at && Number.isFinite(at.x)) G.teleport(at.x, at.y, at.z, at.yaw ?? 0); else G.teleport(START.x, START.y, START.z, START.yaw);
    const cp = sv?.car && Number.isFinite(sv.car.x) ? sv.car : city.carSpawn; car.place(cp.x, cp.y ?? 0.2, cp.z, cp.yaw ?? 0);
    if (why !== 'fresh') {
      saver.holdAuto = false;   // a valid career was just brought in
      await saver.save('manual');
    }
    await sleep(300); await ui.fade(false, 700);
    ui.toast(why === 'fresh' ? `Day ${clock.day}. From the beginning.` : `Day ${clock.day} · ${fmtTime(clock.minute % 1440)}. Picked up where that record left off.`, 'gold');
  };

  // debug hooks for testing
  G.teleport = (x, y, z, yaw) => { if (car.driving) exitCar(true); if (player.state === 'seat' || player.state === 'kneel') player.stand(); player.place(x, y, z, yaw ?? player.yaw); camRig.pivotInit = false; if (yaw != null) camRig.yaw = yaw; safe.x = x; safe.y = y; safe.z = z; };
  G.setTime = (m) => { clock.minute = m; director.last = m; };
  G.setWeather = (k) => { natWx.override = k; sky.atmo = null; sky.natLabel = null; sky.setWeather(k, true); cast.wet = k === 'rain' || k === 'storm' || k === 'snow'; };   // debug only
  G.stats = () => ({ calls: R.r.info.render.calls, tris: R.r.info.render.triangles, geos: R.r.info.memory.geometries, tex: R.r.info.memory.textures, ft: R.ft, scale: R.scale, room: G.room?.key, pos: player.body.pos.toArray().map(v => +v.toFixed(2)), state: player.state, focus: focus ? focus.verb + ' ' + (focus.who || '') : null, cam: camRig.mode });
}

boot().catch((e) => {
  console.error(e);
  G.errors.push(String(e?.stack || e));
  const el2 = $('#boot-err'); el2.classList.remove('hide'); el2.textContent = 'The doors would not open: ' + (e?.message || e);
});
