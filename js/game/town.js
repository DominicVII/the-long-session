// Businesses rise and fall, and you can see it in the street.
// Every shop on Main Street in Esopus is somebody's living. Each morning it feels the economy: what households have to
// spend, and its own trade (the bakery lives on grain and bread, the Grain Exchange on the docks, the ironmonger on coal,
// the hotel on shipping, the Courier on the papers). A shop that loses money week on week closes: its people are laid off
// and stand outside the Union Hall in working hours, the door is boarded and a TO LET bill goes up over the old sign. When
// spending comes back, someone new takes the lease and opens under their own name, and the old hands are hired again.
// Across the country, a trade that booms long enough founds a company, which lists on the exchange; a trade that starves
// long enough breaks one, and its shares are struck off.
// In the street: the bakery chalks the day's bread price on a board; sacks and crates pile up at the wharf when the docks
// are busy and thin out when they are not; a HANDS WANTED card goes up in shop windows when work is easy to find.
import * as THREE from 'three';
import { rng, bus, clamp, lastName } from '../util.js';
import { signTexture } from '../world/furniture.js';
import { SECTORS } from './economy.js';

const FIXED = /^(parish|townhall|union|campaign|counter)/;
// which trade a Main Street shop lives on, besides what households spend
const LIVES = { bakery: 'mill', grocer: 'farm', market: 'farm', wharf: 'dock', iron: 'coal', chandlery: 'ship', hotel: 'ship', courier: 'print', kiosk: 'print', cafe: 'town', barber: 'town', tailor: 'town', apothecary: 'town' };
const TRADE_WORD = { bakery: 'Bakers', grocer: 'Grocers', market: 'Market Row', wharf: 'Grain & Coal', iron: 'Ironmongers', chandlery: 'Chandlers', hotel: 'Hotel', courier: 'Printers', cafe: 'Café', barber: 'Barber', tailor: 'Tailors', apothecary: 'Apothecary', kiosk: 'News' };
const SURN = ['Vos', 'de Wit', 'Hendriks', 'Brandt', 'Okafor', 'Marsh', 'Lindqvist', 'Dekker', 'Albers', 'Quill', 'Moreau', 'Van Dam', 'Harrow', 'Sato', 'Kowal', 'Pryce', 'Ostrander', 'Bell'];
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');

export function townOf(G) {
  const s = G.career.s;
  if (!s.town) s.town = { firms: {}, listed: [], struck: [], day: s.day };
  const T = s.town, PL = G.B?.places?.shops || [], owned = s.biz?.shops || {};
  for (const sh of PL) {
    const k = sh.key; if (FIXED.test(sh.kind) || T.firms[k]) continue;
    if (Object.values(owned).some((o) => o.name === sh.name && o.kind === sh.kind)) continue;   // yours: business.js keeps its books
    const keeper = G.cast?.list.find((n) => n.job?.place === sh.name && n.job.owner) || G.cast?.list.find((n) => n.job?.place === sh.name);
    T.firms[k] = { key: k, kind: sh.kind, name: sh.name, owner: keeper?.name || null, open: true, health: 0.55 + (k.length * 7 % 10) / 25, since: s.day - 400, sign: null };
  }
  return T;
}

// one morning on Main Street and on the exchange
function townDay(G) {
  const s = G.career.s, E = s.eco, T = townOf(G); if (!E) return;
  const r = rng('town' + s.day), spend = E.sec.town.out, C = G.career;
  for (const f of Object.values(T.firms)) {
    const sec = E.sec[LIVES[f.kind] || 'town'], own = sec ? sec.out : 1;
    if (f.open) {
      f.health = clamp(f.health + (spend - 0.8) * 0.07 + (own - 0.85) * 0.04 + (r() - 0.5) * 0.04, 0, 1);
      if (f.health < 0.04 && r() < 0.3) {
        f.open = false; f.closed = s.day; f.health = 0;
        C.log(`${f.name} has closed its doors on Main Street. ${f.owner ? f.owner + ' could not make the rent.' : ''}`, 'town');
        C.wire(`Esopus: ${f.name} closes; the hands are laid off.`, 'The Esopus Courier');
        E.why.unshift({ d: s.day, t: `${f.name} in Esopus closed: ${own < 0.9 ? SECTORS[LIVES[f.kind] || 'town'].word + ' are slack' : 'people are not spending'}.` });
      }
    } else if (s.day - f.closed >= 3 && spend > 0.85 && r() < 0.1 + (spend - 0.85) * 0.8) {
      // whoever takes the lease is somebody in town: a hand who has saved, or one of the town's grown children
      const cand = [...(G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.job && n.name && !Object.values(T.firms).some((x) => x.open && x.owner === n.name)).map((n) => n.name), ...((s.folk?.grown || []).filter((g) => g.state === 'Nieuw Oranje').map((g) => g.name))];
      const who = cand.length ? cand[Math.floor(r() * cand.length)] : `${(G.seed.people || [])[Math.floor(r() * 50)]?.name?.split(' ')[0] || 'Jan'} ${SURN[Math.floor(r() * SURN.length)]}`;
      const sur = lastName(who);
      f.open = true; f.health = 0.45; f.since = s.day; f.owner = who; f.name = `${sur} ${r() < 0.5 ? '& Daughter' : r() < 0.5 ? '& Sons' : ''} ${TRADE_WORD[f.kind] || 'Trading'}`.replace(/\s+/g, ' ').trim();
      f.sign = [f.name, `Est. day ${s.day} · Open`];
      C.log(`${f.owner} has taken the lease and opened ${f.name} on Main Street.`, 'town');
      C.wire(`Esopus: ${f.name} opens where the old shop stood empty.`, 'The Esopus Courier');
      E.why.unshift({ d: s.day, t: `${f.owner} opened ${f.name} in Esopus: people are spending again.` });
    }
  }
  // empty shopfronts are jobs and trade Main Street does not have
  const shut = Object.values(T.firms).filter((f) => !f.open).length;
  E.sec.town.cap = clamp(E.sec.town.cap * (1 - shut * 0.0015 + (shut ? 0 : 0.0008)), 0.5, 2);
  // the country: booming trades found companies, starving trades break them
  for (const [k, d] of Object.entries(SECTORS)) {
    const h = E.sec[k].hist.slice(-8); if (h.length < 8 || k === 'works') continue;
    const avg = h.reduce((a, b) => a + b, 0) / h.length;
    if (avg > 1.12 && r() < 0.12 && T.listed.filter((x) => x.sec === k && !x.gone).length < 2) list(G, k, r);
    if (avg < 0.72 && r() < 0.15) { const f = T.listed.find((x) => x.sec === k && !x.gone); if (f) strike(G, f); }
  }
  // the out of work get taken on: a shop doing well hires, and more readily when hands are scarce
  T.hires ||= {};
  const open = Object.values(T.firms).filter((f) => f.open && f.health > 0.5).sort((a, b) => b.health - a.health);
  for (const n of G.cast?.list || []) {
    const J = n.job; if (!J?.out || !open.length) continue;
    const f = open[Math.floor(r() * Math.min(3, open.length))], p = clamp(0.15 + (0.09 - E.unemp) * 2 + (f.health - 0.5), 0.05, 0.6);
    if (r() < p) {
      T.hires[n.name] = f.key;
      C.log(`${n.name} has been taken on at ${f.name}.`, 'town'); C.wire(`Esopus: ${n.name}, laid off when the old shop shut, is taken on at ${f.name}.`, 'The Esopus Courier');
      E.why.unshift({ d: s.day, t: `${f.name} in Esopus took on ${n.name}: trade is good enough to need another pair of hands.` });
    }
  }
  T.day = s.day; dress(G);
}

const COMPANY = { farm: ['Prairie Grain', 'Holland Fields', 'Sandhill Agricultural'], mill: ['Union Milling', 'Riverside Flour'], coal: ['Northern Seam', 'Black Ridge Collieries'], ship: ['Havenport Packet', 'Tidewater Lines'], dock: ['Harbour Stevedoring', 'Wharf & Warehouse'], fish: ['Salt Isle Fisheries', 'Grey Banks Fleet'], arms: ['Frontier Arms', 'Kestrel Foundry'], mine: ['Silver Ridge', 'Kestrel Deep'], print: ['The Evening Standard Co.', 'National Press'], town: ['Main Street Mercantile', 'Republic Stores'] };
function list(G, k, r) {
  const s = G.career.s, T = s.town, m = s.mkt; if (!m) return;
  const used = new Set(T.listed.map((x) => x.t)), names = (COMPANY[k] || ['New Venture']).filter((x) => !used.has(x)); if (!names.length) return;
  const t = names[Math.floor(r() * names.length)] + ' Co.', key = 'n' + s.day + k, px = +(18 + r() * 14).toFixed(1);
  const meta = { k: key, t, sec: k, about: `Founded on day ${s.day}, when ${SECTORS[k].word} were booming. It lives on ${SECTORS[k].word}.`, listed: s.day };
  T.listed.push(meta); m.stocks[key] = { px, own: 0, series: [px], day: [px], why: `Listed on day ${s.day} at ${px}.`, sec: k };
  (G.seed.market.stocks = G.seed.market.stocks || []).push(meta);
  G.career.wire(`New on the exchange: ${t}, at ${px} a share. ${SECTORS[k].t} have been booming.`, 'money');
  s.eco.why.unshift({ d: s.day, t: `${t} was founded and listed on the exchange: ${SECTORS[k].word} have boomed for a week.` });
}
function strike(G, f) {
  const s = G.career.s, st = s.mkt?.stocks[f.k]; f.gone = s.day;
  if (st) { if (st.own) G.career.log(`${f.t} went under. Your ${st.own} shares are worth nothing.`, 'money'); st.own = 0; st.px = 0; st.gone = true; }
  G.seed.market.stocks = (G.seed.market.stocks || []).filter((x) => x.k !== f.k);
  T_struck(s, f); G.career.wire(`${f.t} has failed; its shares are struck off the exchange.`, 'money');
  s.eco.why.unshift({ d: s.day, t: `${f.t} failed: ${SECTORS[f.sec].word} have been starved for a week.` });
}
const T_struck = (s, f) => { s.town.struck.unshift({ t: f.t, d: s.day }); if (s.town.struck.length > 20) s.town.struck.length = 20; };

// ------------------------------------------------------------------ what you see in the street
let layer = null;
const mats = {};
const board = (lines, opt) => new THREE.MeshStandardMaterial({ map: signTexture(lines, opt), roughness: 0.7 });
function dress(G) {
  const s = G.career.s, T = s.town, E = s.eco, PL = G.B?.places?.shops || []; if (!G.scene || !PL.length) return;
  if (layer) { layer.traverse((o) => { if (o.material?.map) o.material.map.dispose(); o.material?.dispose?.(); o.geometry?.dispose?.(); }); G.scene.remove(layer); }
  layer = new THREE.Group(); layer.name = 'townDress'; G.scene.add(layer);
  const wood = mats.wood || (mats.wood = new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 0.9 }));
  const node = (id) => G.B.nodes.get(id);
  const shopAt = (sh) => { const p = node(sh.p); if (!p) return null; const front = sh.side < 0 ? -18 : 18, out = sh.side < 0 ? 1 : -1; return { x: p.x, front, out, ry: sh.side > 0 ? Math.PI : 0 }; };
  for (const sh of PL) {
    const f = T.firms[sh.key], at = shopAt(sh); if (!at) continue;
    if (f && !f.open) {
      // boards across the door and a bill over the sign
      for (const a of [0.7, -0.7]) { const g = new THREE.BoxGeometry(3.4, 0.22, 0.06); const m = new THREE.Mesh(g, wood); m.position.set(at.x, 1.6, at.front + at.out * 0.12); m.rotation.set(0, at.ry, a); layer.add(m); }
      const bill = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), board(['TO LET', `Enquire at the Town Hall · closed day ${f.closed}`], { w: 1024, h: 190, size: 70, bg: '#e9e1cc', fg: '#3a2a1a' }));
      bill.position.set(at.x, 3.8, at.front + at.out * 0.34); bill.rotation.y = at.ry; layer.add(bill);
    } else if (f?.sign) {
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), board(f.sign, { w: 1024, h: 150, size: 60, bg: '#1e2a22', fg: '#f3e2b0' }));
      sg.position.set(at.x, 3.8, at.front + at.out * 0.33); sg.rotation.y = at.ry; layer.add(sg);
    }
    if (f?.open && E && E.unemp < 0.06 && (sh.key.charCodeAt(sh.key.length - 1) % 2)) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), board(['HANDS', 'WANTED'], { w: 256, h: 140, size: 44, bg: '#f4eedc', fg: '#7a1f12' }));
      card.position.set(at.x + 2.2, 1.5, at.front + at.out * 0.42); card.rotation.y = at.ry; layer.add(card);
    }
    // the bakery chalks the price of bread on a board on the pavement
    if (sh.kind === 'bakery' && (!f || f.open)) {
      const z = at.front + at.out * 1.3, bd = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), board(['BREAD', Number(s.bread).toFixed(2), s.bread > 2.7 ? 'dear today' : s.bread < 2.3 ? 'fresh & cheap' : 'fresh at six'], { w: 256, h: 330, size: 58, bg: '#1d2421', fg: '#f2efe6', font: 'Georgia, serif' }));
      face.position.set(0, 0.55, 0.03); face.rotation.x = -0.18; bd.add(face);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.0, 0.04), wood); leg.position.set(0, 0.52, -0.02); leg.rotation.x = -0.18; bd.add(leg);
      bd.position.set(at.x + 1.6, 0.15, z); bd.rotation.y = at.ry + Math.PI * (at.out < 0 ? 0 : 1) + Math.PI; layer.add(bd);
    }
  }
  // the wharf: what the docks moved shows in the stacks
  const w = node('wharf');
  if (w && E) {
    const n = clamp(Math.round(E.sec.dock.out * 10 + E.sec.farm.out * 4), 2, 22), r = rng('stack' + s.day);
    const crate = mats.crate || (mats.crate = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.85 }));
    const sack = mats.sack || (mats.sack = new THREE.MeshStandardMaterial({ color: 0xb59c6a, roughness: 1 }));
    const cg = new THREE.BoxGeometry(0.9, 0.8, 0.9), sg = new THREE.CapsuleGeometry(0.28, 0.35, 3, 8); sg.rotateZ(Math.PI / 2);
    const ci = new THREE.InstancedMesh(cg, crate, n), si = new THREE.InstancedMesh(sg, sack, n * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) { V.set(w.x + 4 + (i % 4) * 1.0, w.y + 0.4 + Math.floor(i / 8) * 0.8, w.z - 3 + Math.floor((i % 8) / 4) * 1.0); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.3); ci.setMatrixAt(i, M.compose(V, Q, S1)); }
    for (let i = 0; i < n * 2; i++) { V.set(w.x - 6 + (i % 5) * 0.65, w.y + 0.3 + Math.floor(i / 10) * 0.42, w.z - 3 + Math.floor((i % 10) / 5) * 0.62); Q.identity(); si.setMatrixAt(i, M.compose(V, Q, S1)); }
    ci.castShadow = si.castShadow = true; layer.add(ci, si);
  }
  // who is laid off: their working hours go on asking at every shop that is open, and the board at the Union Hall
  const union = PL.find((x) => x.kind === 'union'), up = union && node(union.p);
  const front = (sh, k2) => { const q = node(String(sh.p).replace(/:p$/, ':o')); return q ? { type: 'spot', key: 'ask:' + sh.key + ':' + k2, x: q.x + ((k2 % 3) - 1) * 0.7, y: q.y, z: q.z, yaw: sh.side < 0 ? Math.PI : 0 } : null; };
  let k = 0;
  for (const n of G.cast?.list || []) {
    const J = n.job; if (!J?.g || !J.kind) continue;
    // taken on somewhere new: the new shop is where they work now
    const hk = T.hires?.[n.name], hf = hk && T.firms[hk], hsh = hf && PL.find((p) => p.key === hk);
    if (hf && hsh && hf.open && J.place !== hsh.name) {
      J.orig ||= { place: J.place, kind: J.kind, trade: J.trade };
      J.place = hsh.name; J.kind = hsh.kind; J.trade = `Hand at ${hf.name}`; J.g.work = { type: 'spot', key: 'work:' + n.id + ':h', ...hsh.work, x: hsh.work.x - 1.2 - (k % 3) * 0.7, enter: J.g.work.enter };
      const st = front(hsh, 0); if (st) J.step = st;
      if (n.p) { n.p.role = `Hand at ${hf.name}`; n.title = `Hand · ${hf.name}`; }
    }
    const firm = Object.values(T.firms).find((x) => PL.find((p) => p.key === x.key)?.name === J.place);
    if (firm && !firm.open && up) {
      J.out = { type: 'spot', key: 'idle:' + n.id, x: up.x - 3 + (k % 6) * 1.1, y: up.y, z: up.z + (union.side < 0 ? -1.5 : 1.5) - Math.floor(k / 6) * 0.9, yaw: union.side < 0 ? Math.PI : 0, enter: J.g.work.enter }; J.outWhy = `laid off from ${J.place}, looking for work`;
      const asks = PL.filter((p) => { const f2 = T.firms[p.key]; return f2 && f2.open; }).map((p, j) => ({ g: front(p, k + j), why: `asking for work at ${T.firms[p.key].name}` })).filter((x) => x.g);
      for (let a = asks.length - 1; a > 0; a--) { const b2 = (n.seed * 7 + a * 13) % (a + 1); [asks[a], asks[b2]] = [asks[b2], asks[a]]; }   // each in their own order
      J.hunt = [{ g: J.out, why: `reading the board at the Union Hall: laid off from ${J.place}` }, ...asks.slice(0, 5)];
      k++;
    }
    else { J.out = null; J.outWhy = null; J.hunt = null; }
    if (firm && firm.open && firm.sign) J.place2 = firm.name;
  }
  if (G.cast) G.cast.lastMin = -1;   // everyone looks at their schedule again
}

export function startTown(G) {
  townOf(G);
  for (const meta of G.career.s.town.listed) if (!meta.gone && !(G.seed.market.stocks || []).some((x) => x.k === meta.k)) (G.seed.market.stocks = G.seed.market.stocks || []).push(meta);
  setTimeout(() => { try { dress(G); } catch (e) { console.warn('town dress', e); } }, 1500);
  bus.on('newday', () => setTimeout(() => { try { townDay(G); } catch (e) { console.warn('town day', e); } }, 0));
}

// for the Economy page
export function townView(G, b, el, head, row) {
  const T = townOf(G), s = G.career.s, firms = Object.values(T.firms);
  b.append(head(`Main Street, Esopus · ${firms.filter((f) => f.open).length} open, ${firms.filter((f) => !f.open).length} to let`));
  for (const f of firms) b.append(row(f.name + (f.owner ? ' · ' + f.owner : ''), f.open ? (f.health > 0.6 ? 'doing well' : f.health > 0.3 ? 'getting by' : 'struggling') : `closed since day ${f.closed}`, f.open ? f.health - 0.4 : -1));
  if (T.listed.length || T.struck.length) {
    b.append(head('Companies founded and failed'));
    for (const x of T.listed) b.append(row(x.t, x.gone ? `failed day ${x.gone}` : `listed day ${x.listed}`, x.gone ? -1 : 1));
  }
}
