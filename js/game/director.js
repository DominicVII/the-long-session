// The day, by the clock: warnings and events, the five o'clock roll call on the House board, the Senate,
// the evening desk, hunger, the objective marker, the end of the day and the next morning.
import { voteToday, stageText, senateVote, STAGE_NAME } from './billstage.js';
import * as THREE from 'three';
import { el, clamp, rng, bus, sleep, fmtTime, dateOf, lastName, lc1 } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { envoyRecord } from './topics.js';
import { lookFor, femOf, PEOPLES } from './peoples.js';
import { REALMS } from './state.js';
import { shortBill } from './talk.js';
import * as SC from './scenes.js';
import * as CA from './careers.js';
import { engineRoom } from './engine.js';
import * as HH from './household.js';

const Y = 3;
// the day's weather is fixed by the day: the barometer in the hall can read tomorrow's
// JAP-95: the day's weather is the natural atmosphere's dominant daytime condition for that calendar day
// (season from the calendar, never the fixed lore season, never mood or story).
export function weatherOn(G, day) { try { if (G.naturalWeather) return G.naturalWeather.dayKey(day); } catch (e) { /* */ } return 'cloudy'; }

import * as AMD from './amend.js';
// whoever holds a staff post in this world sends the message under their own name, from the world's own staff list
const STAFF_FALLBACK = { chief: 'Your Chief of Staff', polit: 'Your political advisor', foreign: 'Your foreign advisor', press: 'Your press secretary' };
const staffName = (G, k) => G.seed?.staff?.find((x) => x.k === k)?.name || STAFF_FALLBACK[k] || 'Your staff';
export class Director {
  constructor(G) {
    this.G = G; const { B, cap, scene } = G;
    this.spots = B.spots.slice(); G.weatherOn = (day) => weatherOn(G, day);
    this.spots.push({ kind: 'hearing', x: 23, y: 3.9, z: -14.5, r: 2.6, room: 'committee', label: 'Take your seat at the committee' });
    // a seat among the public in every room that sits: sit down and watch it work
    this.spots.push({ kind: 'watch', key: 'court', x: -22, y: 3.9, z: -38.6, r: 2.4, room: 'court', label: 'Sit on the public benches and watch the Court' },
      { kind: 'watch', key: 'senate', x: 9, y: 3.9, z: -34.6, r: 2.4, room: 'senate', label: 'Sit in the Senate gallery and watch' },
      { kind: 'watch', key: 'committee', x: 16.6, y: 3.9, z: -7.6, r: 1.6, room: 'committee', label: 'Sit in the public rows and watch the hearing' });
    { const f4 = G.city?.cannon?.floor4; if (f4) this.spots.push({ kind: 'mydesk', x: -1, y: f4.y + 0.9, z: 159, r: 2.8, room: 'office', label: 'Sit at your own desk' }); }
    const k = cap.bronzeKneel;
    this.spots.push({ kind: 'rite', x: k.x, y: k.y + 1, z: k.z, r: 1.7, room: 'corridor', label: 'Kneel before the First Consul' });
    // relic cases: one brass plate per room that has relics
    const places = new Map((B.relicSpots || []).map(r => [r.room, r]));
    const off = B.rooms.find(r => r.key === 'office');
    if (off) places.set('office', { room: 'office', x: off.x0 + 0.08, y: off.y0 + 0.5 + 1.6, z: (off.z0 + off.z1) / 2, ry: Math.PI / 2 });
    places.set('district', { room: 'district', x: 960.6, y: 1.7, z: -17.96, ry: 0 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, metalness: 1, roughness: 0.32, emissive: 0x4a3510, emissiveIntensity: 0.6 });
    const pg = new THREE.BoxGeometry(0.46, 0.34, 0.035);
    this.plaques = [];
    for (const [room, r] of places) {
      if (!SC.relicsFor(G, room).length) continue;
      const m = new THREE.Mesh(pg, brass); m.position.set(r.x, r.y, r.z); m.rotation.y = r.ry; m.translateZ(0.03);
      m.userData.rooms = [room]; m.userData.relicRoom = room; scene.add(m); this.plaques.push(m);
      if (G.zones && room !== 'district' && room !== 'office' && room !== 'steps') G.zones.zoneIn.push(m);
      this.spots.push({ kind: 'relic', room, x: m.position.x, y: r.y, z: m.position.z, r: 1.9, label: 'Read the relics' });
    }
    this.board = this.makeBoard();
    this.marker = this.makeMarker();
    this.last = G.clock.minute; this.rolling = null; this.ending = false; this.boardKey = '';
    bus.on('whip', () => this.drawBoard());
    this.drawBoard();
  }

  // ------------------------------------------------------------- the House board
  makeBoard() {
    const T = this.G.cap.tally; if (!T) return null;
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * T.h / T.w);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(T.w, T.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(T.x, T.y, T.z - 0.07); m.rotation.y = Math.PI; m.userData.rooms = ['floor'];
    this.G.scene.add(m); this.G.zones?.zoneIn.push(m);
    return { c, ctx: c.getContext('2d'), tex, m };
  }
  drawBoard(roll = null) {
    const b = this.board; if (!b) return;
    const C = this.G.career, s = C.s, bill = s.bill;
    let head, nums, foot, tone = null;
    if (roll) { head = 'ROLL CALL'; nums = [['AYE', roll.aye, '#7fd19a'], ['NO', roll.no, '#f08c7a'], ['NOT YET', roll.left, '#e8cf96']]; foot = roll.last || ''; }
    else if (s.whip.result) { const r = s.whip.result; head = r.passed ? 'PASSED' : 'NOT PASSED'; tone = r.passed ? '#7fd19a' : '#f08c7a'; nums = [['AYE', r.aye, '#7fd19a'], ['NO', r.no, '#f08c7a']]; foot = r.staged ? (r.passed ? 'TO THE SENATE' : 'THE BILL IS DEAD') : r.senate ? `SENATE ${r.senate.aye} – ${r.senate.no} · ${r.senate.passed ? 'CONCURS' : 'REJECTS'}` : ''; }
    else { const c = C.house.count(); head = 'WHIP COUNT'; nums = [['AYE', c.aye, '#7fd19a'], ['NO', c.no, '#f08c7a'], ['OPEN', c.und, '#e8cf96'], ['TO CARRY', c.need, '#c8c2b4']]; foot = voteToday(s) ? `ROLL CALL AT ${fmtTime(bill.voteHour * 60).toUpperCase()}` : `${(STAGE_NAME[bill.stage] || '').toUpperCase()} · HOUSE VOTES DAY ${bill.voteDay}`; }
    const key = JSON.stringify([head, nums, foot, bill.title]); if (key === this.boardKey) return; this.boardKey = key;
    const { ctx: x, c } = b, W = c.width, H = c.height;
    x.fillStyle = '#07090c'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#8a6a2e'; x.lineWidth = 6; x.strokeRect(8, 8, W - 16, H - 16);
    x.fillStyle = '#c9a45c'; x.font = '600 26px Georgia, serif'; x.textAlign = 'center';
    x.fillText('THE HOUSE · ' + head, W / 2, 52);
    x.fillStyle = '#efe6d2'; x.font = '34px Georgia, serif';
    x.fillText(bill.title.toUpperCase(), W / 2, 98, W - 60);
    const n = nums.length, cw = (W - 80) / n;
    nums.forEach(([lab, v, col], i) => {
      const cx = 40 + cw * (i + 0.5);
      x.fillStyle = col; x.font = 'bold 104px ui-monospace, Menlo, monospace'; x.fillText(String(v), cx, 214);
      x.fillStyle = '#9c9484'; x.font = '600 22px system-ui, sans-serif'; x.fillText(lab, cx, 248);
    });
    if (tone) { x.fillStyle = tone; x.fillRect(40, H - 58, W - 80, 4); }
    x.fillStyle = '#c9a45c'; x.font = '24px system-ui, sans-serif'; x.fillText(foot, W / 2, H - 24, W - 60);
    b.tex.needsUpdate = true;
  }

  makeMarker() {
    const g = new THREE.ConeGeometry(0.2, 0.46, 4); g.rotateX(Math.PI); g.translate(0, 0.23, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8cf96, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }));
    m.visible = false; m.renderOrder = 5; this.G.scene.add(m); return m;
  }

  // ------------------------------------------------------------- where you should be going
  objective() {
    const G = this.G, C = G.career, s = C.s, m = this.min(), room = G.room?.key;
    if (G.waypoint) { const w = G.waypoint, pp = G.player.body.pos; if (Math.hypot(w.x - pp.x, w.z - pp.z) < 7) { G.waypoint = null; bus.emit('sfx', 'tick'); } else return { label: w.label || 'Your waypoint', x: w.x, y: w.y ?? pp.y, z: w.z }; }
    const ev = s.events.find(e => e.state === 'active' && (e.key === 'esopus' || e.key === 'visit'));
    if (ev && room !== 'district') return G.car && !G.car.driving && G.player.body.pos.x < 300 && G.car.body.pos.distanceTo(G.player.body.pos) > 6 ? { label: 'The state car', x: G.car.body.pos.x, y: G.car.body.pos.y + 1.2, z: G.car.body.pos.z } : { label: 'Esopus', x: 962, y: 0.15, z: -6 };
    if (ev && room === 'district') return { label: 'Elm Street', x: 1024, y: 0.15, z: -40 };
    const dl = s.events.find(e => e.state === 'active' && e.key === 'reach');
    if (dl) return { label: `The delegation · the sofas in your office`, x: -34.4, y: Y, z: 0 };
    if (!s.whip.result && voteToday(s) && m >= s.bill.voteHour * 60 - 45 && m < s.bill.voteHour * 60 + 5) return { label: 'The House floor', x: 2, y: Y, z: 31 };
    const g = s.goals.find(x => !x.done && (x.key === 'desk' || x.key === 'cabinet'));
    if (g?.key === 'desk') return { label: 'Your desk', x: -45.4, y: Y, z: 0 };
    if (g?.key === 'cabinet') return { label: 'The Cabinet Room', x: -39, y: Y, z: 19 };
    return null;
  }
  min() { return ((this.G.clock.minute % 1440) + 1440) % 1440; }

  // the interactable you are standing at
  near(pos) {
    // bookcases built since the last look (shop interiors and rooms are built as you reach them)
    const SH = this.G.shelves; if (SH && SH.length > (this._sh || 0)) { for (let i = this._sh || 0; i < SH.length; i++) { const b = SH[i]; this.spots.push({ kind: 'shelf', i: b.i, x: b.x, y: b.y + 1.1, z: b.z, r: 1.3, label: 'The bookcase: take a book down' }); } this._sh = SH.length; }
    let best = null, bd = 1e9;
    for (const s of this.spots) {
      if (Math.abs(pos.y + 1 - s.y) > 2.2) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d > s.r || d >= bd) continue;
      if (s.kind === 'cabinet' && this.G.career.goal('cabinet')?.done) continue;
      if ((s.kind === 'cabinet') && !this.G.isHead) continue;
      if (s.kind === 'hearing' && !['house', 'senate'].includes(this.G.career.s.office)) continue;
      if (s.kind === 'mydesk' && this.G.isHead) continue;
      if (s.kind === 'caucus' && (!['house', 'senate', 'sov'].includes(this.G.career.s.office) || this.G.career.s.flags?.caucusDay === this.G.career.s.day)) continue;   // a party meets once a day: on its bill, or on its own business
      best = s; bd = d;
    }
    if (!best && this.G.crowd?.ready && !this.G.car?.driving) { const p = this.G.crowd.nearest(pos); if (p) { p.persona ||= {}; return { kind: 'passer', ped: p, x: p.x, y: pos.y + 1, z: p.z, r: 2, label: 'Stop and talk' }; } }
    return best;
  }
  label(sp) {
    const s = this.G.career.s;
    if (sp.kind === 'desk' && !this.G.isHead) return `The ${this.G.headTitle}\u2019s desk`;
    if (sp.kind === 'block' && sp.key === 'counter' && s.office === 'gov') return `Your office as Governor${s.stateDesk?.length ? ' \u00b7 ' + s.stateDesk.length + ' acts to sign' : ''}`;
    if (sp.kind === 'desk') return s.desk.length ? (s.desk.length > 1 ? `Sign the ${s.desk.length} acts on your desk` : `Sign the ${s.desk[0].title}`) : 'Sit at the Desk';
    if (sp.kind === 'relic') { const L = SC.relicsFor(this.G, sp.room), seen = L.filter(r => s.relics.includes(r.i)).length; return `Read the relics (${seen}/${L.length})`; }
    if (sp.kind === 'house') { const hh = this.G.seed.town?.hh?.[sp.i]; return hh ? `Knock at the ${hh.fam} house` : 'Knock'; }
    if (sp.kind === 'block') return sp.inside ? `${sp.label}: see what you can do` : `Step into ${sp.label.replace(/^The /, 'the ')}`;
    if (sp.kind === 'pantry') return 'Eat from the pantry shelf';
    if (sp.kind === 'agency') { const n = (sp.agencies || []).length; return `Go in: ${sp.label}${n > 1 ? ` (${n} windows)` : ''}`; }
    if (sp.kind === 'civicx') return 'Go back out to the street';
    if (sp.kind === 'civicdesk') return sp.civic === 'labour' ? 'Step up to the jobs window' : sp.civic === 'statehouse' ? "The governor's office: speak with the secretary" : 'Step up to the counter';
    if (sp.kind === 'civicboard') return sp.civic === 'labour' ? 'Read the jobs board' : 'Read the notice board';
    if (sp.kind === 'hospital') return `Go in: ${sp.label}`;
    if (sp.kind === 'hospx') return 'Go back out to the street';
    if (sp.kind === 'hospdesk') return 'Reception: see a doctor';
    if (sp.kind === 'hospledger') return 'Read the hospital and medical school ledger';
    if (sp.kind === 'cpost') return `Go in: ${sp.label}`;
    if (sp.kind === 'cpx') return 'Go back out';
    if (sp.kind === 'cpdesk') return 'The watch desk: enlist, stand watch, the log';
    if (sp.kind === 'cpboard') return 'Read the watch bill and the service ledger';
    if (sp.kind === 'station') return `${sp.label}: the timetable`;
    if (sp.kind === 'stadium') return `${sp.label}: what is on`;
    if (sp.kind === 'cinema') return `Go into ${sp.label}`;
    if (sp.kind === 'rexticket') return 'The ticket booth: buy a ticket';
    if (sp.kind === 'rexsnack') return 'The concession stand: popcorn and drinks';
    if (sp.kind === 'rexx') return 'Go back out to the street';
    if (sp.kind === 'chess') return 'The chess table: play a game';
    if (sp.kind === 'statehouse') return `Go in: ${sp.label.replace(/^The /, 'the ')}`;
    if (sp.kind === 'passer') return 'Stop and talk';
    if (sp.kind === 'event') return sp.label;
    if (sp.kind === 'ceremony') return this.G.ceremonies?.label?.(sp) || sp.label;
    if (sp.kind === 'tshop') return `Go into ${sp.label}`;
    if (sp.kind === 'shopc') return 'Step up to the counter';
    if (sp.kind === 'shopg') return `Look over ${sp.where}`;
    if (sp.kind === 'shopx') return 'Go back out to the street';
    if (sp.kind === 'school') return `Go into ${sp.label.replace(/^The /, 'the ')}`;
    if (sp.kind === 'schoolx') return 'Go back out to the street';
    if (sp.kind === 'schoollesson') return 'Sit in on the lesson at the back';
    if (sp.kind === 'schoolhead') return 'A word with the teacher about the school';
    if (sp.kind === 'schoolboard') return 'Read the blackboard';
    if (sp.kind === 'college') return 'Go into the Hall of the Military College';
    if (sp.kind === 'collegex') return 'Go back out to the square';
    if (sp.kind === 'collegelesson') return 'Sit in on the lecture from the gallery';
    if (sp.kind === 'collegeboard') return 'Read the board and the map';
    if (sp.kind === 'acadrange') return 'The marksmanship range: take a firing point';
    if (sp.kind === 'collegecourse') return 'The assault course: run it against the clock';
    if (['navalboard', 'acadroll', 'navalgrad', 'acadboot', 'navalpin', 'acadpin', 'navyyard', 'fortspot', 'unhq', 'airfield', 'navalcombat'].includes(sp.kind)) return sp.label;
    if (sp.kind === 'motorcar') { const m = this.G.motors?.CATALOG?.find((c) => c.id === sp.car); return m ? 'Look over the ' + m.name : 'Look over the car'; }
    return sp.label;
  }
  async use(sp) {
    const G = this.G;
    switch (sp.kind) {
      case 'desk': if (!G.isHead) { G.ui.toast(`That is the ${G.headTitle}\u2019s desk, and ${G.career.s.headName || 'they'} will not thank you for sitting at it. Your own is in Office 416, Cannon Building.`, 6000); return; } return SC.deskScene(G);
      case 'mydesk': return CA.officeDesk(G);
      case 'homedesk': return CA.homeDesk(G);
      case 'watch': return import('./proceedings.js').then((m) => m.watch(G, sp.key, { public: true }));
      case 'hearing': return import('./proceedings.js').then((m) => m.watch(G, 'committee'));
      case 'cabinet': return SC.cabinetScene(G);
      case 'caucus': return import('./caucus.js').then((m) => m.caucusScene(G));
      case 'engine': return engineRoom(G);
      case 'xsec': return import('./offices.js').then((m) => m.secretaryDesk(G));
      case 'tv': return import('./newsdesk.js').then((m) => m.watchNews(G));
      case 'sitroom': return import('./sitroom.js').then((m) => m.situationTable(G));
      case 'warboard': return import('../ui/warboard.js').then((m) => m.openWarBoard(G));
      case 'sitlines': return import('./sitroom.js').then((m) => m.directLines(G));
      case 'sitduty': return import('./sitroom.js').then((m) => m.dutyOfficer(G));
      case 'academy': return import('./academy.js').then((m) => m.academySheet(G));
      case 'gallery': return import('./proceedings.js').then((m) => m.watch(G, 'floor'));
      case 'tally': return SC.tallyScene(G);
      case 'buffet': case 'pantry': return SC.eatScene(G, sp);
      case 'bed': return SC.bedScene(G);
      case 'wardrobe': return import('../ui/dresser.js').then((m) => m.openDresser(G, 'home')).then((r) => { if (r) G.ui.toast(r); });
      case 'elevator': return SC.liftScene(G, sp);
      case 'sovstair': return import('./officestaff.js').then((m) => m.stairScene(G, sp));
      case 'sovdesk': return import('./officestaff.js').then((m) => m.studyDeskScene(G));
      case 'passer': return import('./streetlife.js').then((m) => m.passerScene(G, sp));
      case 'event': return import('./streetlife.js').then((m) => m.eventScene(G, sp));
      case 'tshop': return import('../world/shopinterior.js').then((m) => m.enterShop(G, sp));
      case 'shopc': return import('../world/shopinterior.js').then((m) => m.counterScene(G));
      case 'shopg': return import('../world/shopinterior.js').then((m) => m.waresScene(G, sp));
      case 'tv': return import('./pong.js').then((m) => m.tvScene(G));
      case 'shopx': return import('../world/shopinterior.js').then((m) => m.exitShop(G));
      case 'school': return import('./schools.js').then((m) => m.enterSchool(G, sp));
      case 'schoolx': return import('./schools.js').then((m) => m.exitSchool(G));
      case 'schoollesson': return import('./schools.js').then((m) => m.lessonScene(G));
      case 'schoolhead': return import('./schools.js').then((m) => m.headScene(G));
      case 'schoolboard': return import('./schools.js').then((m) => m.boardScene(G));
      case 'college': return import('./college.js').then((m) => m.enterHall(G, sp));
      case 'collegex': return import('./college.js').then((m) => m.exitHall(G));
      case 'collegelesson': return import('./college.js').then((m) => m.lectureScene(G));
      case 'collegeboard': return import('./college.js').then((m) => m.boardScene(G));
      case 'acadrange': return import('./range.js').then((m) => m.rangeScene(G, { acad: sp.acad }));
      case 'collegecourse': return import('./college.js').then((m) => m.courseScene(G));
      case 'navalboard': case 'acadroll': case 'navalgrad': case 'acadboot': case 'navalpin': case 'acadpin': return import('./academyservice.js').then((m) => m.useSpot(G, sp));
      case 'navyyard': return import('../world/navyyard.js').then((m) => m.useNavyYardSpot(G, sp));
      case 'fortspot': return import('../world/fortsteadfast.js').then((m) => m.useFortSpot(G, sp));
      case 'airfield': return import('./flight.js').then((m) => m.startSortie(G, { aircraft: sp.aircraft || 'fvii7', mission: sp.aircraft === 'wraith' ? 'stealth_strike' : sp.aircraft === 'phantom' ? 'cas_recon' : 'air_superiority' }));   // MARS
      case 'navalcombat': return import('./navalcombat.js').then((m) => m.startNavalCombat(G));   // MARS
      case 'cmdpost': return import('./commands.js').then((m) => m.commandPostSheet(G, sp.unit));
      case 'seamanship': return import('./commands.js').then((m) => m.seamanshipDrill(G, sp.where));
      case 'unhq': return import('../world/unhq.js').then((m) => m.useUnSpot(G, sp));
      case 'agency': return import('../world/civicinterior.js').then((m) => m.enterCivic(G, sp));
      case 'civicx': return import('../world/civicinterior.js').then((m) => m.exitCivic(G));
      case 'civicdesk': return import('../world/civicinterior.js').then((m) => m.counterScene(G));
      case 'civicboard': return import('../world/civicinterior.js').then((m) => m.boardScene(G));
      case 'hospital': return import('../world/hospital.js').then((m) => m.enterHospital(G, sp));
      case 'hospx': return import('../world/hospital.js').then((m) => m.exitHospital(G));
      case 'hospdesk': return import('../world/hospital.js').then((m) => m.deskScene(G));
      case 'hospledger': return import('../world/hospital.js').then((m) => m.ledgerScene(G));
      case 'cpost': return import('../world/commandpost.js').then((m) => m.enterPost(G, sp));
      case 'cpx': return import('../world/commandpost.js').then((m) => m.exitPost(G));
      case 'cpdesk': return import('../world/commandpost.js').then((m) => m.deskScene(G));
      case 'cpboard': return import('../world/commandpost.js').then((m) => m.ledgerScene(G));
      case 'station': return import('./cities.js').then((m) => m.stationScene(G, sp));
      case 'stadium': return import('./rallies.js').then((m) => m.stadiumScene(G, sp));
      case 'stadintx': return import('../world/stadiuminterior.js').then((m) => m.exitStadiumInterior(G));
      case 'stadboard': case 'stadlocker': case 'stadconcess': return import('../world/stadiuminterior.js').then((m) => m.stadiumInteriorSpot(G, sp));
      // VENUS-INTERIORS
      case 'baseint': return import('../world/base_interiors.js').then((m) => m.enterBaseInterior(G, sp));
      case 'baseintx': return import('../world/base_interiors.js').then((m) => m.exitBaseInterior(G));
      case 'baseintprop': return import('../world/base_interiors.js').then((m) => m.baseInteriorSpot(G, sp));
      // /VENUS-INTERIORS
      case 'hostground': return import('./broadcast.js').then((m) => m.hostGroundScene(G, sp));
      case 'cinema': return import('../world/cinemarex.js').then((m) => m.enterCinema(G, sp));
      case 'rexticket': return import('../world/cinemarex.js').then((m) => m.ticketScene(G));
      case 'rexsnack': return import('../world/cinemarex.js').then((m) => m.concessionScene(G));
      case 'rexx': return import('../world/cinemarex.js').then((m) => m.exitCinema(G));
      case 'chess': return import('./chess.js').then((m) => m.chessScene(G, sp));
      case 'motorcar': return import('./motors.js').then((m) => m.showroomSheet(G, sp.car));
      case 'motordesk': return import('./motors.js').then((m) => m.showroomSheet(G));
      case 'fuelpump': return import('./motors.js').then((m) => m.pumpSheet(G));
      case 'shelf': return import('./books.js').then((m) => m.shelfScene(G, sp));
      case 'statehouse': return import('../world/civicinterior.js').then((m) => m.enterCivic(G, sp));
      case 'church': G.ui.toast(`${sp.label}. ${sp.sub || ''} You sit a while in the quiet at the back.`, 5000); G.career.nudge?.('mood', 0.05, -100, 100); return;
      case 'block': if (sp.key === 'counter' && await CA.governorDesk(G)) return; return import('./shops.js').then((m) => m.storeScene(G, sp));
      case 'house': return SC.houseScene(G, sp);
      case 'rite': return SC.riteScene(G);
      case 'relic': return SC.relicScene(G, sp);
      case 'agiwork': return import('../world/agiworks.js').then((m) => m.readWork(G, sp.id));
      case 'presser': return SC.presserScene(G);
      case 'ceremony': return import('./ceremonies.js').then((m) => m.startCeremonies && G.ceremonies?.scene(sp));
      case 'homegood': return HH.useGood(G, sp);
    }
  }

  // ------------------------------------------------------------- per frame
  tick(dt) {
    try { HH.tick(this.G, dt); } catch (e) { if (!this._hhErr) { this._hhErr = 1; console.warn('household', e); } }
    const G = this.G, C = G.career, s = C.s, ui = G.ui;
    const dm = G.clock.minute - this.last; this.last = G.clock.minute;
    s.minute = G.clock.minute;
    const m = this.min();
    if (dm > 0 && dm < 60) { s.hunger = Math.min(1, s.hunger + dm / 720); if (s.hunger > 0.85 && !s.flags.hungry) { s.flags.hungry = 1; ui.toast('You could eat. The Cloakroom keeps a buffet.'); } }
    if (this.ending) return;
    // events
    for (const e of s.events) {
      if (String(e.key || '').startsWith('ceremony:')) continue;   // the ceremonies of state keep their own hours (ceremonies.js)
      const t0 = e.hour * 60;
      if (e.state === 'pending' && m >= t0 - 30 && !e.warned) { e.warned = 1; bus.emit('notify', { from: e.by || 'The Chief of Staff', text: `${e.t} — at ${fmtTime(t0)}. ${e.d || ''}` }); }
      if (e.state === 'pending' && m >= t0) { e.state = 'active'; ui.toast(e.t, 'gold'); if (e.key === 'reach') this.delegation(e); }
      // you need not wait for the hour: turn up in Esopus early and the trip begins when you arrive
      if (e.state === 'pending' && (e.key === 'esopus' || e.key === 'visit') && G.room?.key === 'district' && m < t0) { e.state = 'active'; e.hour = Math.floor(m / 60); e.early = 1; ui.toast(`${e.t}: you are here early, and Elm Street is glad of it.`, 'gold'); }
      if (e.state === 'active') {
        const isTrip = e.key === 'esopus' || e.key === 'visit';
        if (isTrip && G.room?.key === 'district' && !e.arrived) { e.arrived = 1; ui.toast('Esopus. The river is over the wharf. Knock on two doors on Elm Street.', 'gold'); }
        const end = t0 + (isTrip ? (G.room?.key === 'district' ? 300 : 180) : 90);
        if (m >= end) this.missed(e);
      }
    }
    // the vote
    const vt = s.bill.voteHour * 60;
    if (s.senateBill && !s.senateBill.done && s.day >= s.senateBill.voteDay && m >= 18 * 60 && !G.ui.busy) { senateVote({ career: C, bus }); this.drawBoard(); }
    if (!s.whip.result && !this.rolling && voteToday(s)) {
      if (m >= vt - 30 && !s.flags.voteWarn) { s.flags.voteWarn = 1; bus.emit('notify', { from: staffName(G, 'polit'), text: `The ${shortBill(s.bill)} is called at ${fmtTime(vt)}. ${C.house.count().aye} aye on the count; ${C.house.count().need} carries it.` }); }
      if (m >= vt) this.roll(G.room?.key === 'floor' && !G.car?.driving);
    }
    const r = s.whip.result;
    if (r && r.passed && !r.sDone && m >= (r.at ?? vt) + 40) {
      r.sDone = 1; C.log(`The Senate ${r.senate.passed ? 'concurred' : 'refused it'}, ${r.senate.aye} to ${r.senate.no}.`, 'vote');
      bus.emit('notify', { from: 'The Senate', text: r.senate.passed ? `The Senate concurs in the ${s.bill.title}, ${r.senate.aye} to ${r.senate.no}. It comes to your desk tonight.` : `The Senate rejects the ${s.bill.title}, ${r.senate.aye} to ${r.senate.no}.` });
      this.drawBoard();
    }
    if (r && r.passed && r.senate?.passed && r.sDone && !r.desked && m >= (r.at ?? vt) + 90) {
      r.desked = 1;
      s.desk.push({ id: s.bill.id, title: s.bill.title, party: s.bill.party, sponsor: s.bill.sponsor, house: [r.aye, r.no], senate: [r.senate.aye, r.senate.no], clauses: s.bill.clauses || [], note: s.bill.why || '', ...AMD.carry(s.bill) });
      const g = C.goal('desk'); if (g) { g.done = false; g.t = 'Sign or veto the acts on your desk'; } else s.goals.unshift({ key: 'desk', t: `Sign or veto the ${s.bill.title}`, room: 'exec', done: false });
      ui.toast(`The ${s.bill.title} is on your desk.`, 'gold'); bus.emit('goal');
    }
    if (C.unread() === 0) C.done('mail');
    if (m >= 22 * 60 && !G.ui.busy && !G.talking) this.dayEnd('late');
    // objective marker
    const o = this.objective(); this.obj = o;
    const mk = this.marker;
    if (o) {
      const pp = G.player.body.pos, d = Math.hypot(o.x - pp.x, o.z - pp.z);
      mk.visible = d > 3 && d < 140 && Math.abs(o.y - pp.y) < 8;
      mk.position.set(o.x, o.y + 2.4 + Math.sin(performance.now() / 380) * 0.12, o.z); mk.rotation.y += dt * 1.6;
      o.d = d;
    } else mk.visible = false;
  }

  missed(e) {
    const G = this.G, C = G.career, s = C.s;
    e.state = 'missed';
    if (e.key === 'reach') {
      import('./diplomacy.js').then((m) => m.missedMeeting(G, e.realm || 'reach')).catch(() => { }); C.keep('peace', false);
      C.log(`You kept ${REALMS[e.realm || 'reach']} waiting. They left with nothing.`, 'foreign');
      bus.emit('notify', { from: staffName(G, 'foreign'), text: 'They waited ninety minutes, sir. They have gone. I said you were detained.' });
      for (const n of G.cast.list) if (n.deleg && (n.realm || 'reach') === (e.realm || 'reach')) G.cast.summon(n, { type: 'gone', key: 'gone' });   // only theirs: another delegation may be waiting
    } else {
      C.nudge('approval', -1, 0, 100); C.log('The cameras went to the river without you.', 'trip'); C.keep('trip', false);
      bus.emit('notify', { from: staffName(G, 'press'), text: 'The cameras went to the river without you, sir. They will say so.' });
    }
  }

  // the delegation can be received before its hour, if you send for them
  // each delegation is sent for by its own realm (they share the key 'reach')
  early(key, realm) { const e = this.G.career.s.events.find((x) => x.key === key && x.state === 'pending' && (!realm || (x.realm || 'reach') === realm)); if (!e) return false; e.state = 'active'; e.hour = Math.floor(this.min() / 60); e.early = 1; this.G.ui.toast(`${e.t}: sent for early.`, 'gold'); if (key === 'reach') this.delegation(e); return true; }
  delegation(e) {
    const G = this.G, cast = G.cast, s = G.career.s;
    const realm = e.realm || 'reach';
    // the realm's own ambassador: one person with a tenure, who may be new since the last delegation
    const E = envoyRecord(G, realm); E.met = (E.met || 0) + 1; const er = s.envoys[realm]; if (er) er.met = E.met;
    const amb = E.name;
    const at = [{ x: -42.3, z: -0.8 }, { x: -41.6, z: 0.9 }];
    at.forEach((a, i) => {
      // one of their own people, in their own dress
      const who = i === 0 ? amb : E.attache, fem = femOf(who, realm), look = PEOPLES[realm] ? lookFor(realm, E.seed + i * 7, fem == null ? {} : { fem }) : null;
      const n = cast.spawn({ id: 'deleg:' + realm + ':' + i, name: who, title: i === 0 ? `Ambassador of ${E.realmName}` : `Attach\u00e9 of ${E.realmName}`, role: 'envoy', seed: E.seed + i * 7, look, tie: PEOPLES[realm]?.dress.tie, party: 'IND', x: -24, y: Y, z: (i - 0.5) * 1.4 });
      n.deleg = true; n.delegIdx = i; n.envoyRec = E; n.realm = realm; if (n.p) { n.p.lines = n.p.lines || {}; n.p.lines.bio = i === 0 ? `${amb}, ambassador of ${E.realmName} since day ${E.since}, ${E.temper}. ${E.before ? 'Succeeded ' + E.before.name + ' (' + E.before.why.toLowerCase() + ').' : ''} ${E.want}` : `${E.attache}, attach\u00e9 to ${amb} of ${E.realmName}.`; n.p.lines.want = E.want; }
      const sofa = (G.cap?.seats?.cabinet || []).filter((q) => q.room === 'exec' && q.kind === 'sofa')[i];
      if (sofa && !sofa.taken) cast.summon(n, { type: 'seat', key: 'deleg:sofa' + i, seat: sofa });
      else cast.summon(n, { type: 'spot', key: 'deleg' + i, x: a.x, y: Y, z: a.z, yaw: Math.PI / 2 });
    });
  }

  // ------------------------------------------------------------- five o'clock
  async roll(watch) {
    const G = this.G, C = G.career, s = C.s, ui = G.ui;
    const res = C.house.roll(); this.rolling = res;
    const finish = () => {
      s.whip.result = { aye: res.aye, no: res.no, passed: res.passed, senate: res.senate, at: this.min(), ...(s.bill.stage ? { sDone: 1, desked: 1, staged: 1 } : {}) };
      const sp = s.bill.sponsorId;
      C.keep('bill', res.passed);
      if (res.passed) { C.done('vote'); C.nudge('approval', s.bill.stakes === 'landmark' ? 3 : 1.5, 0, 100); if (sp != null) C.bumpRel(sp, 12, 4); }
      else { C.nudge('approval', -2, 0, 100); if (sp != null) C.bumpRel(sp, -4); const g = C.goal('vote'); if (g) g.failed = true; }
      C.log(`The House ${res.passed ? 'passed' : 'rejected'} the ${s.bill.title}, ${res.aye} to ${res.no}.`, 'vote');
      C.note(`Roll call on the ${s.bill.title}: ${res.aye} aye, ${res.no} no. ${res.passed ? 'Carried.' : 'Lost.'}`);
      C.wire(res.passed ? `The House carries the ${s.bill.title}${AMD.takenCount(s.bill) ? ', as amended' : ''}, ${res.aye} to ${res.no}` : `The ${s.bill.title} falls in the House, ${res.aye} to ${res.no}`, 'The Republic Record');
      this.rolling = null; this.drawBoard(); bus.emit('goal');
    };
    if (!watch) {
      bus.emit('notify', { from: 'The House', text: `The roll is being called on the ${s.bill.title}.` });
      await sleep(4000); finish();
      bus.emit('notify', { from: 'The Clerk', text: `${res.passed ? 'Passed' : 'Not passed'}: the ${s.bill.title}, ${res.aye} to ${res.no}.` });
      return;
    }
    // watched from the floor
    const P = G.player; const was = P.state; P.state = 'locked';
    ui.bars(true); G.camRig._resume = 'third'; G.camRig.setShot({ pos: new THREE.Vector3(2, Y + 4.2, 31.5), look: new THREE.Vector3(2, 6.6, 58), fov: 50 }, 1.4);
    bus.emit('bark', { name: 'The Clerk', text: `The clerk will call the roll on the ${s.bill.title}.`, why: 'roll' });
    bus.emit('sfx', 'gavel');
    await sleep(2200);
    const order = res.list.map((x, i) => i).sort((a, b) => lastName(res.list[a].name).localeCompare(lastName(res.list[b].name)));
    let ay = 0, no = 0, fast = false;
    const skip = () => { fast = true; };
    const off = bus.on('skip', skip);
    for (let k = 0; k < order.length; k++) {
      const x = res.list[order[k]]; if (x.v === 'y') ay++; else no++;
      const named = x.id != null;
      if (!fast && (named || k % 9 === 0)) bus.emit('bark', { name: 'The Clerk', text: `${named ? x.name : (/^[AEIOU]/i.test(lastName(x.name)) ? 'Mx. ' : 'Mr. ') + lastName(x.name)}${named ? '' : ' of ' + x.state} — ${x.v === 'y' ? 'aye' : 'no'}.`, why: 'roll' });
      if (k % 3 === 0 || k === order.length - 1) this.drawBoard({ aye: ay, no, left: order.length - k - 1, last: `${lastName(x.name).toUpperCase()} — ${x.v === 'y' ? 'AYE' : 'NO'}` });
      if (!fast) await sleep(named ? 520 : 70);
    }
    off();
    await sleep(600); bus.emit('sfx', 'gavel');
    bus.emit('bark', { name: 'The Speaker', text: `On this vote the ayes are ${res.aye}, the noes ${res.no}. The bill is ${res.passed ? 'passed' : 'not passed'}.`, why: 'roll' });
    finish();
    await sleep(3200);
    ui.bars(false); G.camRig.clearShot(0.9); P.state = was === 'locked' ? 'walk' : was;
    if (P.state !== 'walk' && P.state !== 'seat') P.state = 'walk';
  }

  // ------------------------------------------------------------- the end of the day
  async dayEnd(why) {
    if (this.ending) return; this.ending = true;
    const G = this.G, C = G.career, s = C.s, ui = G.ui;
    const day0 = s.day; let slept = false;
    const safe = (what, f) => { try { return f(); } catch (e) { console.warn('dayEnd', what, e); G.errors?.push(`dayEnd ${what}: ${e?.message || e}`); } };
    try {
      safe('vote', () => { if (!s.whip.result && !this.rolling && voteToday(s)) { const res = C.house.roll(); s.whip.result = { aye: res.aye, no: res.no, passed: res.passed, senate: res.senate, at: this.min(), sDone: 1 }; C.log(`The House ${res.passed ? 'passed' : 'rejected'} the ${s.bill.title}, ${res.aye} to ${res.no}, while you slept.`, 'vote'); if (res.passed) C.done('vote'); C.keep('bill', res.passed); } });
      safe('missed', () => { for (const e of s.events) if (e.state === 'pending' || e.state === 'active') this.missed(e); });
      safe('settle', () => C.settle());
      safe('car', () => { if (G.car?.driving) { if (G.car.exit) G.car.exit(true); else G.exitCar?.(true); } });
      safe('tv', () => { G._tvHold = false; });
      await ui.fade(true, 800);
      G.clock.paused = true;
      const d0 = s.dayStart || { approval: s.approval, mood: s.mood, cash: s.cash, standing: s.standing };
      const dt = dateOf(s.day, G.seed.clock.year0 || 1812);
      await ui.sheet((doc, done) => {
        doc.append(kick(`Day ${s.day} · ${dt.full}`), h2(why === 'bed' ? 'You turn in.' : 'The building empties. Your driver takes you home.'));
        const ul = el('ul'); for (const l of s.log) ul.append(el('li', null, l.t)); if (!s.log.length) ul.append(el('li', null, 'A quiet day. Nobody will write it down.'));
        doc.append(ul);
        const delta = (a, b) => { const v = +(b - a).toFixed(1); return v > 0 ? ` (+${v})` : v < 0 ? ` (${v})` : ''; };
        const grid = el('div', { class: 'tally' },
          el('div', null, el('b', null, String(Math.round(s.approval))), 'approval' + delta(d0.approval, s.approval)),
          el('div', null, el('b', null, s.mood.toFixed(1)), 'the country' + delta(d0.mood, s.mood)),
          el('div', null, el('b', null, String(Math.round(s.standing))), 'standing' + delta(d0.standing, s.standing)),
          el('div', null, el('b', null, String(s.relics.length)), `relics of ${(G.seed.relics || []).length}`));
        doc.append(grid);
        const open = s.goals.filter(g => !g.done).map(g => g.t);
        if (open.length) doc.append(p('Left undone: ' + open.join('; ') + '.', { fontSize: '14px', opacity: '0.8' }));
        doc.append(acts(btn(`Sleep · day ${s.day + 1}`, () => done(), 'primary')));
      }, { closable: false });
      if (s.election && s.day >= s.election.day) await CA.electionNight(G);
      try { C.newDay(); } catch (e) { console.warn('dayEnd newDay', e); G.errors?.push(`dayEnd newDay: ${e?.message || e}`); if (s.day === day0) s.day = day0 + 1; s.minute = 8 * 60 + 5; }
      slept = true;
      s.dayStart = { approval: s.approval, mood: s.mood, cash: s.cash, standing: s.standing };
      G.clock.day = s.day; G.clock.minute = s.minute; this.last = s.minute; G.clock.paused = false;
      const wx = weatherOn(G, s.day);
      // JAP-95: a new morning does not jump the sky to a preset; the atmosphere carries on continuously
      if (G.naturalWeather) { G.naturalWeather.override = null; G.naturalWeather.apply(0.016); }
      else G.sky.setWeather(wx, true);
      G.cast.wet = wx === 'rain' || wx === 'storm' || wx === 'snow';
      try { HH.morning(G, why); } catch (e) { console.warn('household', e); }
      s.flood = wx === 'storm' ? 1 : (s.flood ?? 1) * (wx === 'rain' ? 0.85 : 0.45); if (s.flood < 0.1) s.flood = 0;
      G.city?.flood?.set(s.flood);
      for (const n of G.cast.list.slice()) if (n.deleg) G.cast.remove(n);
      G.cast.resetDay(s.minute);
      bus.emit('newday', s.day);
      let home = G.city?.homeBed || { x: 225, y: 0.2, z: -37.5, yaw: Math.PI };
      // JAP-111: Military Academy Full-Schedule Stay Mode wakes you at the cadet quarters at 06:30, not at the residence
      try { const AS = await import('./academy_stay.js'); const q = AS.morningFor(G); if (q) { home = q; G.clock.minute = s.minute; this.last = s.minute; } } catch (e) { console.warn('academy stay morning', e); }
      G.teleport(home.x, home.y, home.z, home.yaw);
      this.boardKey = ''; this.drawBoard();
      await sleep(400);
      await ui.fade(false, 1000);
      { const dd = dateOf(s.day, G.seed.clock.year0 || 1812); ui.toast(`Day ${s.day} · ${dd.full}${(dd.holiday?.k === 'taylor' || dd.holiday?.k === 'consul') ? '. The flags are up for the First Consul.' : ''}`, 'gold', 6000); }
      bus.emit('notify', { from: staffName(G, 'chief'), text: `Good morning, sir. Today: the ${s.bill.title} at five${s.events.map(e => `, ${lc1(e.t.replace(/^Travel: /, 'a trip: '))} at ${fmtTime(e.hour * 60)}`).join('')}. The car is at the residence when you want it.` });
    } catch (e) {
      console.warn('dayEnd', e); G.errors?.push(`dayEnd: ${e?.stack || e}`);
    } finally {
      // whatever went wrong, the night ends: morning on the clock, time running, you on your feet, no shot or television held, the screen lit
      try {
        if (!slept && s.day === day0) { try { C.newDay(); } catch (e2) { console.warn('dayEnd newDay', e2); if (s.day === day0) s.day = day0 + 1; } }
        if (!Number.isFinite(s.minute) || s.minute >= 22 * 60 || s.minute < 0) s.minute = 8 * 60 + 5;
        G.clock.day = s.day; G.clock.minute = s.minute; this.last = s.minute;
      } catch (e3) { console.warn('dayEnd recover', e3); G.clock.minute = 8 * 60 + 5; }
      G.clock.paused = false;
      try { const P = G.player; if (P && P.state !== 'walk') { if ((P.state === 'seat' || P.state === 'kneel') && P.stand) P.stand(); P.state = 'walk'; } } catch (e4) { if (G.player) G.player.state = 'walk'; }
      try { if (G.camRig?.mode === 'shot') G.camRig.clearShot(0.01); } catch (e5) { /* no shot to clear */ }
      G._tvHold = false;
      try { ui.closeAll?.(); } catch (e6) { /* nothing open */ }
      try { await ui.fade(false, 600); } catch (e7) { /* the fade layer is gone */ }
      this.ending = false;
      if (s.day !== day0) G.saver?.save?.('morning');
    }
  }
}
