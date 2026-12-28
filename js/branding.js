// Owner branding: every business belongs to somebody, the player or a townsperson, and whoever owns it may name it and
// choose its sign, its facade colours and its decor. The same rules for everyone: nothing here asks whether the owner is
// the player. Brands live in s.brands, keyed by the shop's own (unchanging) name, so the town's books, tills and leases
// keep working while the sign over the door says what the owner chose.
// The signs are laid over the fascia signs the towns were built with (B.shopfronts, recorded by townkit.js and city.js).
import * as THREE from 'three';
import { bus, rng } from '../util.js';
import { ownerOf } from './shoptrade.js';

export const STYLES = {
  classic: { t: 'Classic cream on green', bg: '#1d2b22', fg: '#f0dfb5', border: '#c9a45c', font: 'Georgia, serif' },
  gilt:    { t: 'Gilt on black', bg: '#141414', fg: '#e8c56a', border: '#e8c56a', font: 'Georgia, serif' },
  crimson: { t: 'Cream on crimson', bg: '#5a1a1e', fg: '#f6ead0', border: '#e2c27a', font: 'Georgia, serif' },
  navy:    { t: 'White on navy', bg: '#1b2c4a', fg: '#f4f1ea', border: '#d8d8d8', font: 'Georgia, serif' },
  enamel:  { t: 'Blue enamel on white', bg: '#f2efe6', fg: '#1d3550', border: '#1d3550', font: 'Georgia, serif' },
  timber:  { t: 'Carved timber', bg: '#4a2f1b', fg: '#f3dcae', border: '#2a1a0e', font: 'Georgia, serif' },
};
export const FACADES = {
  plain: { t: 'As built', col: null },
  green: { t: 'Bottle green', col: 0x1f4a3a },
  red: { t: 'Oxblood red', col: 0x6e1f22 },
  blue: { t: 'Prussian blue', col: 0x223a5e },
  cream: { t: 'Cream', col: 0xe6dcc0 },
  black: { t: 'Gloss black', col: 0x1a1a1c },
};
export const DECOR = {
  none: { t: 'Plain' },
  lamps: { t: 'Brass lamps either side of the sign' },
  garland: { t: 'A garland of leaves over the fascia' },
  hanging: { t: 'A hanging sign on an iron bracket' },
  boxes: { t: 'Flower boxes under the windows' },
};
const STYLE_KEYS = Object.keys(STYLES), FACADE_KEYS = Object.keys(FACADES), DECOR_KEYS = Object.keys(DECOR);

export const brandKey = (name) => String(name || '').toUpperCase().trim();
export function brandsOf(G) { const s = G.career.s; return (s.brands ||= {}); }
export const brandOf = (G, name) => brandsOf(G)[brandKey(name)] || null;

const surname = (n) => { const p = String(n || '').trim().split(/\s+/); return p[p.length - 1] || ''; };
const titleCase = (n) => String(n).toLowerCase().replace(/(^|[\s'&-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

// who owns a shopfront: the player if their books name it, else the townsperson who keeps it
export function ownerFor(G, f) {
  try {
    const nm = String(f.name).toUpperCase(), s2 = G.career.s;
    if (f.key === 'counter') { const b = Object.values(s2.biz?.shops || {}).find((x) => x.kind === 'counter'); if (b || s2.office === 'gov' || true) return { player: true, name: G.seed?.you?.name || '' }; }
    const o = ownerOf(G, f.town, f.name);
    const real = Object.values(s2.biz?.shops || {}).some((b) => String(b.name).toUpperCase() === nm) || Object.values(s2.town?.firms || {}).some((x) => String(x.name).toUpperCase() === nm && x.owner) || (G.cast?.list || []).some((n) => n.job?.place && String(n.job.place).toUpperCase() === nm);
    if (o?.name && (o.player || real)) return { player: !!o.player, name: o.name };
    if (o?.name && !f.street) return { player: false, name: o.name };
  } catch (e) { }

  return { player: false, name: '' };
}

// the name on the sign
export function displayName(G, name) {
  const b = brandOf(G, name); if (b?.name) return b.name;
  return titleCase(name);
}
// a label that says whose place this is: "Van Dijk's Bakery · kept by Pieter van Dijk · Esopus"
export function ownerLabel(G, name, town) {
  const f = (G.B?.shopfronts || []).find((q) => brandKey(q.name) === brandKey(name)) || { name, town };
  const o = ownerFor(G, f), b = brandOf(G, name);
  const who = o.player ? `${o.name} (yours)` : o.name;
  return [displayName(G, name), who ? `${o.player ? 'owned' : 'kept'} by ${who}` : '', town || f.town || ''].filter(Boolean).join(' \u00b7 ') + (b?.decor && b.decor !== 'none' ? '' : '');
}

// NPC owners name and dress their own shops, the same choices the player has
const CIVIC = /^(parish|union|campaign|market|townhall|wharf)$/;
function npcChoose(G, f, o) {
  const r = rng('brand:' + brandKey(f.name) + ':' + o.name), last = surname(o.name).toUpperCase();
  const base = titleCase(f.name), civic = CIVIC.test(f.key || '');
  // the owner keeps what the place is and puts their own name to it; civic halls and public buildings keep their names
  const forms = civic ? [f.name, f.name, `${base} \u00b7 ${titleCase(last)}`] : [`${last}'S ${base.toUpperCase()}`, `${base} \u00b7 ${titleCase(last)}`, `${titleCase(last)} & Co. ${base}`, `${last}'S ${base.toUpperCase()}`, base];
  const pick = (a) => a[Math.floor(r() * a.length)];
  return { name: pick(forms).replace(/\s+/g, ' ').trim(), style: pick(STYLE_KEYS), facade: pick(FACADE_KEYS), decor: pick(DECOR_KEYS), by: o.name, player: false, d: G.career.s.day };
}
export function npcBrands(G) {
  const B = brandsOf(G); let n = 0;
  if (!G.career.s.brandV2) { for (const [k, b] of Object.entries(B)) if (!b.player) delete B[k]; G.career.s.brandV2 = 1; }
  for (const f of G.B?.shopfronts || []) {
    if (f.street === false) continue;
    const k = brandKey(f.name); if (B[k]) continue;
    const o = ownerFor(G, f); if (o.player || !o.name) continue;
    const r = rng('brandchance:' + k);
    if (r() < 0.7) { B[k] = npcChoose(G, f, o); n++; }
  }
  return n;
}
// an owner changes their mind now and then
export function npcRethink(G) {
  const B = brandsOf(G), L = (G.B?.shopfronts || []).filter((f) => B[brandKey(f.name)] && !B[brandKey(f.name)].player);
  if (!L.length) return;
  const f = L[Math.floor(rng('rethink:' + G.career.s.day)() * L.length)], o = ownerFor(G, f);
  if (o.player) return;
  B[brandKey(f.name)] = npcChoose(G, f, o); refreshBrands(G);
}

export function setBrand(G, name, patch, by, player) {
  const B = brandsOf(G), k = brandKey(name);
  const cur = B[k] || { name: '', style: 'classic', facade: 'plain', decor: 'none' };
  B[k] = { ...cur, ...patch, by: by || cur.by, player: player ?? cur.player, d: G.career.s.day };
  if (B[k].name) B[k].name = String(B[k].name).slice(0, 32).toUpperCase();
  refreshBrands(G); return B[k];
}

// ------------------------------------------------------------------ the signs in the world
function signTex(lines, st) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = st.bg; x.fillRect(0, 0, 1024, 128); x.strokeStyle = st.border; x.lineWidth = 6; x.strokeRect(8, 8, 1008, 112);
  x.fillStyle = st.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = lines.length > 1 ? 46 : 70; x.font = `600 ${fs}px ${st.font}`;
  while (Math.max(...lines.map((l) => x.measureText(l).width)) > 960 && fs > 16) { fs -= 2; x.font = `600 ${fs}px ${st.font}`; }
  lines.forEach((l, i) => x.fillText(l, 512, lines.length > 1 ? 40 + i * 50 : 66));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let GROUP = null;
const matCache = new Map();
const colMat = (c) => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); return matCache.get(c); };

export function refreshBrands(G) {
  const F = G.B?.shopfronts; if (!F || !G.scene) return 0;
  if (GROUP) { G.scene.remove(GROUP); GROUP.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  GROUP = new THREE.Group(); GROUP.name = 'branding';
  let n = 0;
  for (const f of F) {
    const b = brandOf(G, f.name);
    // the original fascia sign stays until the owner has branded the shop
    if (f.mesh) f.mesh.visible = !b;
    if (!b) continue;
    const st = STYLES[b.style] || STYLES.classic, o = ownerFor(G, f);
    const nm = b.name || titleCase(f.name).toUpperCase();
    const sub = o.name ? `${o.name}` : '';
    const nrm = new THREE.Vector3(Math.sin(f.ry), 0, Math.cos(f.ry));
    const w = f.w || 6, h = f.h || w * 0.125 + 0.12;
    const tex = signTex(sub ? [nm, sub] : [nm], st);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }));
    m.position.set(f.x + nrm.x * 0.03, f.y, f.z + nrm.z * 0.03); m.rotation.y = f.ry; m.userData.zone = 'out'; GROUP.add(m);
    const right = new THREE.Vector3(Math.cos(f.ry), 0, -Math.sin(f.ry));
    const put = (geo, mat, dx, dy, dn, ry = f.ry) => { const q = new THREE.Mesh(geo, mat); q.position.set(f.x + right.x * dx + nrm.x * dn, f.y + dy, f.z + right.z * dx + nrm.z * dn); q.rotation.y = ry; q.castShadow = true; q.userData.zone = 'out'; GROUP.add(q); return q; };
    const fc = FACADES[b.facade];
    if (fc?.col != null) {   // the facade: the pilasters and the stall riser dressed in the owner's colour
      for (const dx of [-w / 2 - 0.45, w / 2 + 0.45]) put(new THREE.BoxGeometry(0.5, 4.2, 0.08), colMat(fc.col), dx, 0.15 + 2.1 - f.y, 0.2);
      put(new THREE.BoxGeometry(w + 0.4, 0.62, 0.06), colMat(fc.col), 0, 0.46 - f.y, 0.17);
      put(new THREE.BoxGeometry(w + 1.2, 0.12, 0.1), colMat(fc.col), 0, 4.32 - f.y + (f.h ? 0 : 0), 0.3);
    }
    if (b.decor === 'lamps') for (const dx of [-w / 2 - 0.2, w / 2 + 0.2]) { put(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), colMat(0xc9a45c), dx, 0.25, 0.25); put(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 1.2 }), dx, 0.02, 0.28); }
    if (b.decor === 'garland') { for (let dx = -w / 2; dx <= w / 2; dx += 0.35) { const sag = 0.18 * Math.cos((dx / w) * Math.PI); put(new THREE.SphereGeometry(0.13, 7, 6), colMat(0x2f5a2a), dx, h / 2 + 0.12 - sag, 0.12); } }
    if (b.decor === 'hanging') {
      put(new THREE.BoxGeometry(0.04, 0.04, 0.9), colMat(0x1d1f22), w / 2 + 0.3, -0.9, 0.45);
      const ht = signTex([nm], st); const hs = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.7), new THREE.MeshStandardMaterial({ map: ht, roughness: 0.6, side: THREE.DoubleSide }));
      hs.position.set(f.x + right.x * (w / 2 + 0.3) + nrm.x * 0.65, f.y - 1.35, f.z + right.z * (w / 2 + 0.3) + nrm.z * 0.65); hs.rotation.y = f.ry + Math.PI / 2; hs.userData.zone = 'out'; GROUP.add(hs);
    }
    if (b.decor === 'boxes') for (const dx of [-w / 3, w / 3]) { put(new THREE.BoxGeometry(1.2, 0.28, 0.3), colMat(0x3a2216), dx, 0.85 - f.y, 0.3); for (let k = -2; k <= 2; k++) put(new THREE.SphereGeometry(0.14, 7, 6), colMat(k % 2 ? 0xb03a4a : 0x3f6b32), dx + k * 0.22, 1.08 - f.y, 0.3); }
    n++;
  }
  G.scene.add(GROUP);
  return n;
}

// ------------------------------------------------------------------ choosing: the same menu for any owner
export function brandChoices(G, name) {
  const b = brandOf(G, name) || {};
  return { name: b.name || '', styles: STYLE_KEYS.map((k) => ({ k, t: STYLES[k].t, on: (b.style || 'classic') === k })), facades: FACADE_KEYS.map((k) => ({ k, t: FACADES[k].t, on: (b.facade || 'plain') === k })), decors: DECOR_KEYS.map((k) => ({ k, t: DECOR[k].t, on: (b.decor || 'none') === k })) };
}
// the player's menu entries, added wherever the owner stands in a shop they own
export function brandActs(G, name, add) {
  const who = G.seed?.you?.name || 'the owner';
  add({ t: 'Name the business', sub: `Now: ${displayName(G, name)}`, run: () => { const v = typeof prompt === 'function' ? prompt('The name over the door', displayName(G, name)) : null; if (v == null || !v.trim()) return 'The sign stays as it is.'; setBrand(G, name, { name: v.trim() }, who, true); G.career.log?.(`Named the business ${v.trim()}.`, 'town'); return `The painter letters ${v.trim().toUpperCase()} over the door.`; } });
  add({ t: 'Choose the sign', menu: () => STYLE_KEYS.map((k) => ({ t: STYLES[k].t + ((brandOf(G, name)?.style || 'classic') === k ? ' (now)' : ''), run: () => { setBrand(G, name, { style: k }, who, true); return `${STYLES[k].t} it is.`; } })) });
  add({ t: 'Choose the facade colour', menu: () => FACADE_KEYS.map((k) => ({ t: FACADES[k].t + ((brandOf(G, name)?.facade || 'plain') === k ? ' (now)' : ''), run: () => { setBrand(G, name, { facade: k }, who, true); return `The front is dressed in ${FACADES[k].t.toLowerCase()}.`; } })) });
  add({ t: 'Choose the decor', menu: () => DECOR_KEYS.map((k) => ({ t: DECOR[k].t + ((brandOf(G, name)?.decor || 'none') === k ? ' (now)' : ''), run: () => { setBrand(G, name, { decor: k }, who, true); return `${DECOR[k].t}.`; } })) });
}

export function startBranding(G) {
  if (G._branding) return; G._branding = true;
  try { counterSign(G); npcBrands(G); refreshBrands(G); } catch (e) { console.warn('branding', e); }
  setTimeout(() => { try { counterSign(G); npcBrands(G); refreshBrands(G); relabel(G); } catch (e) { console.warn('branding late', e); } }, 6000);
  bus.on('newday', () => { try { counterSign(G); npcBrands(G); if (rng('rethinkday:' + G.career.s.day)() < 0.25) npcRethink(G); refreshBrands(G); relabel(G); } catch (e) { console.warn('branding day', e); } });
  relabel(G);
  G.branding = { set: (name, patch) => setBrand(G, name, patch, G.seed?.you?.name, true), refresh: () => refreshBrands(G), label: (name, town) => ownerLabel(G, name, town), display: (name) => displayName(G, name), brands: () => brandsOf(G), fronts: () => G.B?.shopfronts || [] };
}

// the district office on Main Street is signed with its holder's name
function counterSign(G) {
  const f = (G.B?.shopfronts || []).find((q) => q.key === 'counter'); const who = G.seed?.you?.name;
  if (!f || !who || !f.mesh || f._signed === who) return;
  const b = brandOf(G, f.name); if (b) { f._signed = who; return; }
  f.mesh.material.map = signTex([`${surname(who).toUpperCase()} \u2014 ESOPUS`, 'District office'], { bg: '#2a2016', fg: '#f0dfb5', border: '#c9a45c', font: 'Georgia, serif' });
  f.mesh.material.needsUpdate = true; f._signed = who;
}

// the walk-in rooms on Main Street carry their owner's name
export function relabel(G) {
  for (const r of G.B?.rooms || []) {
    if (!/^shop:/.test(r.key || '')) continue;
    if (r._base === undefined) r._base = r.name;
    const key = r.key.slice(5);
    if (key === 'counter') {
      const b = brandOf(G, r._base), who = G.seed?.you?.name || '';
      r.name = b?.name ? titleCase(b.name) : `${surname(who) ? surname(who) + '\u2019s ' : ''}District Office`;
      r.sub = ['Esopus, Main Street', who].filter(Boolean).join(' \u00b7 ');
      continue;
    }
    const f = (G.B.shopfronts || []).find((q) => brandKey(q.name) === brandKey(r._base));
    if (!f) continue;
    r.name = displayName(G, f.name);
    const o = ownerFor(G, f);
    r.sub = ['Esopus, Main Street', o.name ? `${o.player ? 'owned' : 'kept'} by ${o.name}` : ''].filter(Boolean).join(' \u00b7 ');
  }
  for (const r of G.B?.rooms || []) if (r.key === 'home') { const who = G.seed?.you?.name; if (who) { r.name = `${surname(who)} Residence`; r.sub = `${who} \u00b7 Canal side`; } }
  // Elm Street houses: the family who lives there
  for (const r of G.B?.rooms || []) if (/^house:\d+$/.test(r.key || '')) { const hh = G.seed?.town?.hh?.[+r.key.slice(6)]; if (hh?.fam) { r.name = `The ${hh.fam} House`; r.sub = 'Elm Street, Esopus'; } }
}
