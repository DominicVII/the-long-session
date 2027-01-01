// United Nations Delegations: ambassadors & attachés for the Republic, all six founding realms, and any risen
// powers seated at their Assembly/Security Council desks in canonical cultural dress and headwear, mingling in
// the Delegates' Lobby during recesses, plus UN phone app and fast-travel/map hooks.
import { rng, clamp, el } from '../util.js';
import { envoyRecord } from './topics.js';
import { PEOPLES, lookFor, femOf, NAME } from './peoples.js';
import { listForeignNations, generateDelegation, titleFor, NATIONS } from './foreign_nations.js';

const FOUNDING = ['reach', 'marches', 'horn', 'pale', 'rift', 'isles'];
const PERMANENT_DEFAULT = ['us', 'reach', 'marches', 'horn', 'pale'];

// Canonical cultural headwear & dress table (maps to rig.js L[22]=hat, L[23]=hatBand, L[24]=hatC).
// Founding realms inherit directly from PEOPLES[realm] via lookFor(); risen nations & the Republic use these.
export const CANONICAL_UN_DRESS = {
  us:         { hat: 7, hatC: 0x161922, hatBand: 0x8b1e24, suit: 0x1a2030, shirt: 0xf4f2ec, tie: 0x7a1c24, label: 'Silk top hat' },
  reach:      { hat: 2, hatC: 0x2b2118, hatBand: 0x6b1d23, suit: 0x4a1c1c, shirt: 0xefe8da, tie: 0x1a1414, label: 'Tall fur cap' },
  marches:    { hat: 3, hatC: 0x4a3828, hatBand: 0x5a1a14, suit: 0x4a5030, shirt: 0xf2ead8, tie: 0x7a2a20, label: 'Wide felt hat' },
  horn:       { hat: 5, hatC: 0x6a1a22, hatBand: 0xb08d40, suit: 0x1f4f55, shirt: 0xf4efe3, tie: 0x7a1a22, label: 'Gilt-banded cap' },
  pale:       { hat: 2, hatC: 0xcfd6de, hatBand: 0x6c859e, suit: 0x7c90a4, shirt: 0xf2f6fa, tie: 0x3b4d63, label: 'White fur cap' },
  rift:       { hat: 6, hatC: 0x35393e, hatBand: 0x7a1c1c, suit: 0x681d22, shirt: 0xede6da, tie: 0x3d1418, label: 'Flat-crowned felt hat' },
  isles:      { hat: 4, hatC: 0x1e4a44, hatBand: 0xd8c8a2, suit: 0x204d46, shirt: 0xf2ead6, tie: 0x204d46, label: 'Ribbed sea-wool cap' },
  grey:       { hat: 4, hatC: 0x3d4954, hatBand: 0x2d4f7c, suit: 0x3c444c, shirt: 0xe8edf0, tie: 0x2d4f7c, label: 'Slate wool cap' },
  amber:      { hat: 6, hatC: 0x2d241c, hatBand: 0xc48224, suit: 0x2d2a26, shirt: 0xf4ebd9, tie: 0xb06c18, label: 'Guild felt hat' },
  northwater: { hat: 4, hatC: 0x34463e, hatBand: 0xd2c4a8, suit: 0x3a4a42, shirt: 0xf0ece0, tie: 0x4a5a50, label: 'Knitted lake cap' },
  verdant:    { hat: 3, hatC: 0x2c4a2e, hatBand: 0x9c7c32, suit: 0x2d4e30, shirt: 0xf4efe2, tie: 0x4a6b38, label: 'Orchard felt hat' },
  iron:       { hat: 8, hatC: 0x2a2d30, hatBand: 0x60666c, suit: 0x3b3f44, shirt: 0xe8eaec, tie: 0x26292c, label: 'Cantonal bowler' },
  lantern:    { hat: 5, hatC: 0x1e222e, hatBand: 0xc8a448, suit: 0x222634, shirt: 0xf6f3ea, tie: 0x9c7a24, label: 'Scholar cap' },
  copper:     { hat: 5, hatC: 0x7c2e1c, hatBand: 0xc9963b, suit: 0x6b281a, shirt: 0xf2e8d6, tie: 0x8c3a1e, label: 'Copper-dyed cap' },
  tidewater:  { hat: 5, hatC: 0x1a2c44, hatBand: 0xd8d4c8, suit: 0x1c2e48, shirt: 0xf8f6f0, tie: 0x1a2c44, label: 'Estuary pilot cap' },
};

const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

export function unHQOf(G) {
  return G?.city?.unHq || G?.city?.unHQ || G?.city?.un || null;
}

export function unPhase(G) {
  if (G?.un?.inSession || G?.un?.activeSession) return 'session';
  const min = ((G?.clock?.minute ?? 630) % 1440 + 1440) % 1440;
  const hr = min / 60;
  if ((hr >= 10 && hr < 12.5) || (hr >= 14 && hr < 16.5)) return 'session';
  if ((hr >= 8.5 && hr < 10) || (hr >= 12.5 && hr < 14)) return 'recess';
  if (hr >= 16.5 && hr < 19.5) return 'reception';
  return 'afterhours';
}

function makeCulturalLook(realm, seed, fem) {
  if (PEOPLES[realm]) {
    const L = lookFor(realm, seed, fem == null ? {} : { fem });
    if (L) {
      const D = CANONICAL_UN_DRESS[realm];
      if (D && !L[22]) { L[22] = D.hat; L[23] = D.hatBand; L[24] = D.hatC; }
      return L;
    }
  }
  const D = CANONICAL_UN_DRESS[realm] || CANONICAL_UN_DRESS.us;
  const r = rng('unlook:' + realm + ':' + seed);
  const isFem = fem ?? r() < 0.42;
  const skins = [0xf0cdb4, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0xc8946c];
  const hairs = [0x1a1410, 0x2b1d14, 0x4a3424, 0x7a5c3c, 0xb8a890, 0xc8b48a];
  const eyes = [0x3a2a1a, 0x4a5a6a, 0x5a6a4a, 0x2a1a10];
  const pick = (a) => a[Math.floor(r() * a.length)];
  const L = [
    pick(skins), D.suit, D.shirt, pick(hairs),
    clamp(isFem ? 1.62 + r() * 0.14 : 1.72 + r() * 0.16, 1.54, 1.96),
    0.94 + r() * 0.18, isFem ? 1 : 0,
    Math.floor(r() * 5), r() < 0.16 ? 1 : 0, pick(eyes), !isFem && r() < 0.32 ? 1 : 0, isFem ? 3 : 2,
    0.95 + r() * 0.1, 0.95 + r() * 0.1, 0.96 + r() * 0.08, 0.94 + r() * 0.12, 0.94 + r() * 0.12, 0.96 + r() * 0.08, 0.3 + r() * 0.4,
    isFem ? 1 : 0, 0x1e2026, 0,
    D.hat, D.hatBand, D.hatC, null, null, 0, null,
  ];
  return L;
}

function republicAmbassadorName(G) {
  const s = G?.career?.s;
  const saved = s?.un?.republicAmbassador || s?.staff?.foreign?.name;
  if (saved) return saved;
  const r = rng('un:us:amb:' + (G?.seed?.id || 1));
  const first = ['Arthur', 'Eleanor', 'Thomas', 'Margaret', 'Charles', 'Clara', 'Henry', 'Evelyn'];
  const last = ['Vance', 'Caldwell', 'Mercer', 'Whitmore', 'Harrington', 'Sinclair', 'Aldridge', 'Sterling'];
  return `${first[Math.floor(r() * first.length)]} ${last[Math.floor(r() * last.length)]}`;
}

function activeMemberIds(G) {
  const ids = ['us'];
  for (const k of FOUNDING) if (!ids.includes(k)) ids.push(k);
  try {
    const listed = listForeignNations(G) || [];
    for (const n of listed) {
      const id = typeof n === 'string' ? n : n?.id;
      if (id && !ids.includes(id)) ids.push(id);
    }
  } catch (e) { /* */ }
  const geoN = G?.career?.s?.geo?.n;
  if (geoN && typeof geoN === 'object') {
    for (const k of Object.keys(geoN)) {
      if (k !== 'us' && !ids.includes(k) && (NATIONS[k] || PEOPLES[k])) ids.push(k);
    }
  }
  return ids;
}

export function buildDelegationRoster(G) {
  const s = G?.career?.s || {};
  const perms = new Set(G?.un?.permanentMembers || PERMANENT_DEFAULT);
  const ids = activeMemberIds(G);
  const roster = [];
  ids.forEach((realm, idx) => {
    const dress = CANONICAL_UN_DRESS[realm] || CANONICAL_UN_DRESS.us;
    if (realm === 'us') {
      const amb = republicAmbassadorName(G);
      const r = rng('un:us:att:' + (G?.seed?.id || 1));
      const att = ['Samuel Brooks', 'Claire Donovan', 'Martin Hale', 'Nora Prescott'][Math.floor(r() * 4)];
      const nationName = cap(G?.seed?.nation?.name || 'the Republic');
      roster.push({
        realm: 'us', nationName, ambassador: amb, attache: att,
        title: `Permanent Representative of ${nationName}`,
        nativeTitle: 'Permanent Representative',
        rel: 100, permanentMember: true, seatIndex: idx,
        seed: 7001,
        lookAmb: makeCulturalLook('us', 7001, false),
        lookAtt: makeCulturalLook('us', 7008, true),
        tie: dress.tie, headwearLabel: dress.label,
        want: `Advance ${nationName}'s charter priorities and build a working majority in the General Assembly.`,
      });
      return;
    }
    const isFounding = !!PEOPLES[realm];
    let amb = '', att = '', seed = 8000 + idx * 31, want = '', nationName = '';
    if (isFounding) {
      const E = envoyRecord(G, realm);
      amb = E.name; att = E.attache; seed = E.seed || seed;
      want = E.want; nationName = cap(E.realmName || NAME[realm] || realm);
    } else {
      const N = NATIONS[realm];
      nationName = cap(s.geo?.n?.[realm]?.name || N?.name || realm);
      try {
        const del = generateDelegation(realm, { size: 2, seed: 'un:' + realm });
        amb = del?.members?.[0]?.name || `${nationName} Envoy`;
        att = del?.members?.[1]?.name || `${nationName} Attach\u00e9`;
      } catch (e) {
        amb = `${nationName} Envoy`; att = `${nationName} Attach\u00e9`;
      }
      want = `${nationName} seeks recognition, trade access, and a voice on the Assembly floor.`;
    }
    const nativeTitle = (() => { try { return titleFor(realm, 'ambassador') || 'Ambassador'; } catch (e) { return 'Ambassador'; } })();
    const femA = isFounding ? femOf(amb, realm) : null;
    const femB = isFounding ? femOf(att, realm) : null;
    const rel = Math.round((s.realms && s.realms[realm] != null) ? s.realms[realm] : (s.geo?.n?.[realm]?.rel ?? 0));
    roster.push({
      realm, nationName, ambassador: amb, attache: att,
      title: `${nativeTitle} of ${nationName}`,
      nativeTitle, rel, permanentMember: perms.has(realm), seatIndex: idx, seed,
      lookAmb: makeCulturalLook(realm, seed, femA),
      lookAtt: makeCulturalLook(realm, seed + 7, femB),
      tie: PEOPLES[realm]?.dress?.tie ?? dress.tie,
      headwearLabel: dress.label,
      want,
    });
  });
  return roster;
}

function resolveSeatPose(hq, entry, total, isCouncil) {
  const cSeats = hq?.council?.seats || hq?.councilSeats;
  const aSeats = hq?.assembly?.desks || hq?.assemblySeats;
  const pool = isCouncil && Array.isArray(cSeats) && cSeats.length
    ? cSeats
    : (Array.isArray(aSeats) && aSeats.length ? aSeats : null);
  if (pool && pool[entry.seatIndex % pool.length]) {
    const s = pool[entry.seatIndex % pool.length];
    return { x: s.x, y: s.y ?? 0.05, z: s.z, yaw: s.yaw ?? 0, seat: s.seat || (s.pos ? s : null) };
  }
  // Fallback semicircular Assembly arc around hq.rostrum or HQ centre
  const rost = hq?.assembly?.rostrum || hq?.rostrum;
  const cx = rost?.x ?? hq?.assembly?.x ?? (((hq?.x0 ?? 210) + (hq?.x1 ?? 290)) / 2);
  const cz = rost?.z ?? hq?.assembly?.z ?? (((hq?.z0 ?? -180) + (hq?.z1 ?? -100)) / 2);
  const row = Math.floor(entry.seatIndex / 5);
  const col = entry.seatIndex % 5;
  const cols = Math.min(5, Math.max(1, total - row * 5));
  const spread = Math.PI * 0.72;
  const ang = -spread / 2 + (cols === 1 ? 0 : (col / (cols - 1)) * spread);
  const rad = 6.2 + row * 2.6;
  const x = cx + Math.sin(ang) * rad;
  const z = cz + Math.cos(ang) * rad;
  return { x, y: hq?.floorY ?? 0.05, z, yaw: Math.atan2(cx - x, cz - z), seat: null };
}

function resolveLobbyPose(hq, entry, roster) {
  if (Array.isArray(hq?.lobbySpots) && hq.lobbySpots.length) {
    const sp = hq.lobbySpots[entry.seatIndex % hq.lobbySpots.length];
    return { x: sp.x, y: sp.y ?? 0.05, z: sp.z, yaw: sp.yaw ?? 0 };
  }
  const lx = hq?.lobby?.x ?? hq?.gate?.x ?? 250;
  const lz = (hq?.lobby?.z ?? hq?.gate?.z ?? -135) + 8;
  // Group delegates organically into 2-3 small diplomatic clusters by relation band
  const band = entry.rel >= 25 ? 0 : entry.rel <= -15 ? 2 : 1;
  const clusterCx = lx + (band - 1) * 5.2;
  const clusterCz = lz + (band === 1 ? 2.4 : -0.6);
  const peers = roster.filter((d) => (d.rel >= 25 ? 0 : d.rel <= -15 ? 2 : 1) === band);
  const idxInBand = Math.max(0, peers.findIndex((d) => d.realm === entry.realm));
  const ang = (idxInBand / Math.max(1, peers.length)) * Math.PI * 2;
  const rad = peers.length > 1 ? 1.65 : 0.4;
  const x = clusterCx + Math.cos(ang) * rad;
  const z = clusterCz + Math.sin(ang) * rad;
  return { x, y: hq?.floorY ?? 0.05, z, yaw: Math.atan2(clusterCx - x, clusterCz - z) };
}

export function syncUNDelegates(G) {
  const cast = G?.cast;
  const hq = unHQOf(G);
  if (!cast || !hq) return [];
  const roster = buildDelegationRoster(G);
  const phase = unPhase(G);
  const isCouncil = !!(G?.un?.activeChamber === 'council' || G?.un?.chamber === 'council');
  const active = [];

  for (const entry of roster) {
    const idAmb = 'un:amb:' + entry.realm;
    let n = cast.list?.find((x) => x.id === idAmb);
    const pose = phase === 'session'
      ? resolveSeatPose(hq, entry, roster.length, isCouncil)
      : resolveLobbyPose(hq, entry, roster);

    if (phase === 'afterhours' && entry.realm !== 'us' && entry.seatIndex > 1) {
      if (n && cast.summon) cast.summon(n, { type: 'gone', key: 'un:gone' });
      continue;
    }

    if (!n && cast.spawn) {
      n = cast.spawn({
        id: idAmb, name: entry.ambassador, title: entry.title,
        role: entry.realm === 'us' ? 'public' : 'envoy',
        seed: entry.seed, look: entry.lookAmb, tie: entry.tie, party: 'IND',
        x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw,
      });
    }
    if (!n) continue;
    n.unDelegate = true;
    n.deleg = entry.realm !== 'us';
    n.realm = entry.realm;
    n.unRole = 'ambassador';
    n.unPhase = phase;
    n.unSeatIndex = entry.seatIndex;
    n.unPermanent = entry.permanentMember;
    if (n.p) {
      n.p.lines = n.p.lines || {};
      const resTitle = G?.un?.currentResolution?.title || G?.un?.activeResolution?.title;
      n.p.lines.bio = `${entry.ambassador}, ${entry.title} at the United Nations (${entry.headwearLabel}).${entry.permanentMember ? ' Permanent member of the Security Council.' : ''}`;
      n.p.lines.want = resTitle ? `${entry.want} Watching the resolution on ${resTitle}.` : entry.want;
    }
    if (cast.summon) {
      // A delegate keeping its own seat must remain seated when delegations are synchronized again.
      if (phase === 'session' && pose.seat && (!pose.seat.taken || pose.seat.taken === n)) {
        cast.summon(n, { type: 'seat', key: 'un:seat:' + entry.realm, seat: pose.seat });
      } else {
        cast.summon(n, { type: 'spot', key: 'un:' + phase + ':' + entry.realm, x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw });
      }
    }
    active.push(n);

    // Seat/station attaché behind founding realms & the Republic during active session
    if (phase === 'session' && (entry.realm === 'us' || PEOPLES[entry.realm])) {
      const idAtt = 'un:att:' + entry.realm;
      const ax = pose.x - Math.sin(pose.yaw) * 1.15;
      const az = pose.z - Math.cos(pose.yaw) * 1.15;
      let att = cast.list?.find((x) => x.id === idAtt);
      if (!att && cast.spawn) {
        att = cast.spawn({
          id: idAtt, name: entry.attache, title: `Attach\u00e9 \u00b7 ${entry.nationName}`,
          role: entry.realm === 'us' ? 'public' : 'envoy',
          seed: entry.seed + 7, look: entry.lookAtt, tie: entry.tie, party: 'IND',
          x: ax, y: pose.y, z: az, yaw: pose.yaw,
        });
      }
      if (att) {
        att.unDelegate = true; att.deleg = entry.realm !== 'us'; att.realm = entry.realm; att.unRole = 'attache'; att.unPhase = phase;
        if (cast.summon) cast.summon(att, { type: 'spot', key: 'un:att:' + entry.realm, x: ax, y: pose.y, z: az, yaw: pose.yaw });
        active.push(att);
      }
    }
  }
  return active;
}

export function unFastTravelDest(G) {
  const hq = unHQOf(G);
  const gx = hq?.gate?.x ?? (hq ? ((hq.x0 ?? 210) + (hq.x1 ?? 290)) / 2 : 250);
  const gz = hq?.gate?.z ?? (hq?.z1 ?? -100);
  const yaw = hq?.gate?.yaw ?? Math.PI;
  return [
    'Ride to the United Nations',
    'United Nations Headquarters',
    { x: gx, y: 0.15, z: gz + 6, yaw },
    { x: gx + 3.4, y: 0.2, z: gz + 12, yaw },
  ];
}

export function renderUNPhoneApp(G, b, rerender) {
  const hq = unHQOf(G);
  const roster = buildDelegationRoster(G);
  const phase = unPhase(G);
  const phaseLabel = phase === 'session' ? 'General Assembly in Session'
    : phase === 'recess' ? 'Lobby Recess (Delegates Mingling)'
    : phase === 'reception' ? 'Evening Diplomatic Reception'
    : 'Secretariat Night Watch';

  const card = el('div', { class: 'card' });
  card.append(
    el('div', { style: { fontWeight: '600', fontSize: '15px' } }, 'United Nations Headquarters'),
    el('div', { style: { fontSize: '12px', color: 'var(--dim)', marginTop: '3px' } }, `${phaseLabel} \u00b7 ${roster.length} accredited missions`),
  );
  const activeRes = G?.un?.currentResolution || G?.un?.activeResolution;
  if (activeRes) {
    card.append(el('div', { style: { marginTop: '6px', fontSize: '12px', color: 'var(--gold)' } }, `On the floor: ${activeRes.title || activeRes.id || 'Active Resolution'}`));
  }

  const dest = unFastTravelDest(G);
  const btnRow = el('div', { style: { display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' } });
  btnRow.append(
    el('button', {
      class: 'btn',
      onclick: async () => {
        if (G?.phone?.ride) await G.phone.ride(dest[1], dest[2], dest[3]);
        else if (G?.teleport) { G.teleport(dest[2].x, dest[2].y, dest[2].z, dest[2].yaw); G.ui?.toast?.(`Arrived at ${dest[1]}.`); }
      },
    }, 'Ride to UN HQ'),
    el('button', {
      class: 'btn',
      onclick: () => {
        G.waypoint = { x: dest[2].x, y: 0.2, z: dest[2].z, label: 'United Nations HQ' };
        G.ui?.toast?.('Waypoint set: United Nations Headquarters.', 'gold');
        if (rerender) rerender();
      },
    }, 'Mark on Compass'),
  );
  card.append(btnRow);
  b.append(card);

  const list = el('div', { class: 'card', style: { marginTop: '8px' } });
  list.append(el('div', { style: { fontWeight: '600', fontSize: '13px', marginBottom: '6px' } }, 'Accredited Delegations'));
  const where = phase === 'session' ? 'Seated at Desk' : phase === 'afterhours' ? 'Mission Chancery' : 'Delegates\u2019 Lobby';
  for (const d of roster) {
    const row = el('div', { style: { padding: '5px 0', borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '12px' } });
    const scBadge = d.permanentMember ? ' \u00b7 SC' : '';
    const relTxt = d.realm === 'us' ? 'Host Republic' : `Rel ${d.rel >= 0 ? '+' : ''}${d.rel}`;
    row.append(
      el('div', { style: { fontWeight: '600' } }, `${d.nationName}${scBadge}`),
      el('div', { style: { color: 'var(--dim)' } }, `${d.ambassador} (${d.nativeTitle}) \u00b7 ${d.headwearLabel}`),
      el('div', { style: { color: 'var(--dim)', fontSize: '11px' } }, `${where} \u00b7 ${relTxt}`),
    );
    list.append(row);
  }
  if (!hq) list.append(el('div', { style: { marginTop: '6px', fontSize: '11px', color: 'var(--dim)' } }, 'UN Headquarters campus loads with the riverfront district.'));
  b.append(list);
}
