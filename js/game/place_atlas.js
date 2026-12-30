// Place Atlas: a geographical relief map and a place photograph for every proper place in
// One Nation, Under, ME. — the Republic and its capital landmarks, the six founding foreign nations
// and the eight risen nations — plus a one-line DOM block that any sheet (world map, UN, charter,
// UN Headquarters) can embed.
//
// Standalone: no imports, no game state is written, nothing is random. Asset paths are relative to the
// site root (index.html), so callers served from a sub-path can pass opts.base.
//
//   import { renderPlaceAtlasBlock } from './place_atlas.js';
//   container.append(renderPlaceAtlasBlock('reach'));

export const VERSION = 1;
export const ATLAS_ROOT = 'assets/places';

const photo = (id) => ATLAS_ROOT + '/photos/' + id + '.jpg';
const map = (id) => ATLAS_ROOT + '/maps/' + id + '.jpg';

// kind: 'nation' | 'capital' | 'landmark'
const ENTRIES = [
  { id: 'republic', name: 'The Republic', kind: 'nation', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: ['Nieuw Oranje', 'Esopus', 'Havenport', 'Meriden', 'Grantham'], climate: 'temperate continental, four seasons',
    terrain: 'A broad continent of twenty states: western mountains, central plains and prairies, eastern river lowlands and bays.',
    summary: 'The Republic of twenty states, governed from the Capitol in Nieuw Oranje. Esopus is its seventh district.',
    aliases: ['republic', 'the republic', 'us', 'home'] },
  { id: 'nieuw_oranje', name: 'Nieuw Oranje', kind: 'capital', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: ['Esopus', 'Esopus East', 'Esopus South', 'Esopus North', 'Esopus Heights'], climate: 'temperate continental',
    terrain: 'Commercial capital on a broad river, with canals, wharves and Dutch colonial step-gabled brick.',
    summary: 'The commercial capital of the Republic: banks, docks, and the loudest press in the country.',
    aliases: ['nieuw oranje', 'capital', 'the capital', 'alden'], photoOf: 'republic', mapOf: 'capitol' },
  { id: 'capitol', name: 'The Capitol', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Capitol Hill, above the formal gardens, reflecting pool and west lawn.',
    summary: 'The Capitol: House, Senate, Rotunda, Executive Wing and the Situation Room under one roof.',
    aliases: ['the capitol', 'capitol hill'] },
  { id: 'first_congress', name: 'The First Congress Obelisk', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'West lawn of the Capitol Grounds, inside a gravel ring.',
    summary: 'A stone obelisk on a stepped granite plinth with a bronze plaque, raised to the First Congress.',
    aliases: ['first congress', 'first congress square', 'first congress obelisk', 'obelisk', 'alden square', 'alden_square', 'alden'] },
  { id: 'unhq', name: 'United Nations Headquarters', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Riverfront complex: Secretariat tower, flag plaza, General Assembly Hall.',
    summary: 'Where the nations meet: the General Assembly, the Security Council and the rostrum.',
    aliases: ['un', 'united nations', 'un headquarters', 'un hq', 'secretariat'] },
  { id: 'navyyard', name: 'Esopus Navy Yard', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Esopus waterfront: graving drydock, cranes, quays and naval workshops.',
    summary: 'The Republic\u2019s naval shipyard, where the fleet is built, refitted and commanded from the Quarterdeck.',
    aliases: ['esopus navy yard', 'navy yard', 'the navy yard'] },
  { id: 'fortsteadfast', name: 'Fort Steadfast', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Bastioned army post on the rise west of the river.',
    summary: 'The Army post: main gate guardhouse, parade ground, rifle range and the postings board.',
    aliases: ['fort steadfast', 'the fort'] },
  { id: 'academy', name: 'The Academy', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Academy Quarter: collegiate halls, quadrangle lawns and old trees.',
    summary: 'The Academy, where the Republic works out its open questions.',
    aliases: ['the academy', 'academy quarter'] },
  { id: 'chapel', name: 'The Chapel', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: [], climate: 'temperate continental', terrain: 'Stone chapel with arched windows and a square tower, in the Academy Quarter.',
    summary: 'The college chapel of the Academy Quarter.',
    aliases: ['the chapel', 'st jude', 'st. jude', 'st jude cathedral', 'cathedral', 'college chapel'] },
  { id: 'esopus', name: 'Esopus', kind: 'landmark', nationId: 'republic', capital: 'Nieuw Oranje',
    towns: ['Esopus East', 'Esopus South', 'Esopus North', 'Esopus Heights'], climate: 'temperate continental',
    terrain: 'Riverside town of step-gabled brick, the canal, wharves and Union Station.',
    summary: 'Nieuw Oranje\u2019s seventh district: Main Street, Town Hall, the County of Nieuw Oranje.',
    aliases: ['esopus', 'seventh district'] },

  { id: 'reach', name: 'The Reach', kind: 'nation', nationId: 'reach', capital: 'Vara', towns: ['Vara', 'Holt', 'Terpborg', 'Aldkerk'],
    climate: 'humid continental grain plain', terrain: 'Lowland polders, drainage canals and sea dykes on a wind-swept North Sea coast.',
    summary: 'A synodal republic of farm towns and grey harbour streets, with a cathedral half finished for two centuries. Capital: Vara.',
    founding: true, aliases: ['the reach'] },
  { id: 'marches', name: 'The Free Marches', kind: 'nation', nationId: 'marches', capital: 'Holt', towns: ['Holt', 'Brack', 'Pontefranco', 'Sasso Alto'],
    climate: 'temperate foothill', terrain: 'Northern hill cantons, stone viaducts and high mountain passes.',
    summary: 'A confederation of free cantons governed from the Diet at the Free Bridge. Capital: Holt.',
    founding: true, aliases: ['the free marches', 'free marches'] },
  { id: 'horn', name: 'The Horn League', kind: 'nation', nationId: 'horn', capital: 'Sefet', towns: ['Sefet', 'Qasr', 'Mina al-Sur', 'Dar al-Tujjar'],
    climate: 'hot semi-arid coast', terrain: 'Sandstone citadel on an arid headland above a spice-trade harbour.',
    summary: 'Eleven harbours under a Council of Consuls; salt, heat, and the best harbour anyone has seen. Capital: Sefet.',
    founding: true, aliases: ['the horn league', 'horn league'] },
  { id: 'pale', name: 'The Pale', kind: 'nation', nationId: 'pale', capital: 'Winterkirk', towns: ['Winterkirk', 'Sela', 'J\u00e4\u00e4salmi', 'Valkeakoski'],
    climate: 'subarctic continental', terrain: 'Northern spruce forests, frozen lake basins and a timber-and-stone winter port.',
    summary: 'A marshal\u2019s directorate of iron cartels; snow seven months of the year. Capital: Winterkirk.',
    founding: true, aliases: ['the pale'] },
  { id: 'rift', name: 'The Rift', kind: 'nation', nationId: 'rift', capital: 'Lowbridge', towns: ['Lowbridge', 'Dunscar', 'Fossvik', 'Elvegard'],
    climate: 'wet river valley, oceanic-continental', terrain: 'Volcanic gorge and steep fjords, waterfalls, and a timber-and-basalt bridge.',
    summary: 'A river commune of towns under a Council of Reeves; a city built down a cliff. Capital: Lowbridge.',
    founding: true, aliases: ['the rift'] },
  { id: 'isles', name: 'The Salt Isles', kind: 'nation', nationId: 'isles', capital: 'Culm', towns: ['Culm', 'Skerry', 'Innis M\u00f2r', 'Port nan Long'],
    climate: 'cool maritime oceanic', terrain: 'Insular sea cliffs, basalt harbours, kelp coves and whitewashed cottages.',
    summary: 'An island moot of clan heads meeting at the Moot Stone above the harbour. Capital: Culm.',
    founding: true, aliases: ['the salt isles', 'salt isles', 'the isles'] },

  { id: 'grey', name: 'The Grey Coast', kind: 'nation', nationId: 'grey', capital: 'Greyhaven', towns: ['Greyhaven', 'Slatewick'],
    climate: 'mild maritime coast', terrain: 'Slate cliffs, quarries and fog-bound harbours.',
    summary: 'A coast of slate quarries and wreckers that broke away to run its own ports. Capital: Greyhaven.',
    risen: true, aliases: ['the grey coast', 'grey coast'] },
  { id: 'amber', name: 'The Amber Union', kind: 'nation', nationId: 'amber', capital: 'Bursztyn', towns: ['Bursztyn', 'Gintaras'],
    climate: 'continental plain and coast', terrain: 'Baltic dunes, pine forest and a red-brick gabled port.',
    summary: 'Forest and coast cities rich in amber, united by guild charters. Capital: Bursztyn.',
    risen: true, aliases: ['the amber union', 'amber union'] },
  { id: 'northwater', name: 'The Northwater League', kind: 'nation', nationId: 'northwater', capital: 'Vesist\u00f6', towns: ['Vesist\u00f6', 'Pohjalahti'],
    climate: 'boreal lake country', terrain: 'Pine archipelago, lake straits and timber floats.',
    summary: 'Lake towns that lived by timber floating and broke away to keep their own tolls. Capital: Vesist\u00f6.',
    risen: true, aliases: ['the northwater league', 'northwater league'] },
  { id: 'verdant', name: 'The Verdant Compact', kind: 'nation', nationId: 'verdant', capital: 'Zelengrad', towns: ['Zelengrad', 'Lipova'],
    climate: 'temperate orchard hills', terrain: 'Terraced green river valley, orchards, mills and a stone fortress.',
    summary: 'Orchard and mill communes bound together by harvest oath. Capital: Zelengrad.',
    risen: true, aliases: ['the verdant compact', 'verdant compact'] },
  { id: 'iron', name: 'The Iron Cantons', kind: 'nation', nationId: 'iron', capital: 'Eisenbruck', towns: ['Eisenbruck', 'Stahlberg'],
    climate: 'alpine mountain', terrain: 'Snowy alpine peaks, stone viaducts, passes and valley forge towns.',
    summary: 'Forge towns in high passes that broke away to hold their ore and their passes. Capital: Eisenbruck.',
    risen: true, aliases: ['the iron cantons', 'iron cantons'] },
  { id: 'lantern', name: 'The Lantern Republic', kind: 'nation', nationId: 'lantern', capital: 'Lucerna', towns: ['Lucerna', 'Fanal'],
    climate: 'temperate lowland', terrain: 'River citadel, hillside domes and warm lowland hills.',
    summary: 'A republic of academies and lighthouses that prizes learning and public debate. Capital: Lucerna.',
    risen: true, aliases: ['the lantern republic', 'lantern republic'] },
  { id: 'copper', name: 'The Copper Dominion', kind: 'nation', nationId: 'copper', capital: 'Bakir', towns: ['Bakir', 'Maden'],
    climate: 'continental highland steppe', terrain: 'Red-earth plateau, copper-domed bazaar and caravanserai, dry mountain passes.',
    summary: 'A mining dominion of caravan roads that broke away to keep its copper. Capital: Bakir.',
    risen: true, aliases: ['the copper dominion', 'copper dominion'] },
  { id: 'tidewater', name: 'The Tidewater Federation', kind: 'nation', nationId: 'tidewater', capital: 'Marisma', towns: ['Marisma', 'Salinas'],
    climate: 'estuary marshes', terrain: 'Estuary marshes, salt pans, rice fields and a whitewashed salt-port.',
    summary: 'Estuary towns of salt pans and rice fields federated around their pilots. Capital: Marisma.',
    risen: true, aliases: ['the tidewater federation', 'tidewater federation'] },
];

export const PLACE_ATLAS = {};
for (const e of ENTRIES) {
  const { aliases, photoOf, mapOf, ...rest } = e;
  PLACE_ATLAS[e.id] = Object.freeze({ ...rest, towns: Object.freeze(rest.towns.slice()), founding: !!e.founding, risen: !!e.risen,
    photo: photo(photoOf || e.id), map: map(mapOf || e.id) });
}
Object.freeze(PLACE_ATLAS);

export const PLACE_ORDER = Object.freeze(ENTRIES.map((e) => e.id));

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[\u2019'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');

const INDEX = new Map();
const add = (key, id, strong) => {
  const k = fold(key); if (!k) return;
  const prev = INDEX.get(k);
  if (!prev || (strong && !prev.strong)) INDEX.set(k, { id, strong });
};
for (const e of ENTRIES) {
  add(e.id, e.id, true);
  add(e.id.replace(/_/g, ' '), e.id, true);
  add(e.name, e.id, true);
  for (const a of e.aliases || []) add(a, e.id, true);
}
// Capitals and towns resolve to their nation. A capital wins over a town of the same name
// (Holt is both the Free Marches' capital and a town of the Reach).
for (const e of ENTRIES) if (e.kind === 'nation') for (const t of e.towns) add(t, e.id, false);
for (const e of ENTRIES) if (e.kind === 'nation' && e.nationId !== 'republic') { const k = fold(e.capital); const prev = INDEX.get(k); if (!prev || !prev.strong) INDEX.set(k, { id: e.id, strong: false }); }
INDEX.set('vara', { id: 'reach', strong: false });

/** Forgiving lookup by id, nation name (with or without "the"), capital or town. Returns the entry or null. */
export function getPlaceAtlas(idOrName) {
  if (idOrName && typeof idOrName === 'object') idOrName = idOrName.id || idOrName.name || idOrName.capital;
  const k = fold(idOrName);
  if (!k) return null;
  const hit = INDEX.get(k);
  if (hit) return PLACE_ATLAS[hit.id];
  const k2 = k.replace(/^(realm|nation|capital|place|landmark) /, '');
  const hit2 = INDEX.get(k2);
  return hit2 ? PLACE_ATLAS[hit2.id] : null;
}

const RISEN_BY_NAME = {};
for (const e of ENTRIES) if (e.risen) { RISEN_BY_NAME[fold(e.name)] = e.id; RISEN_BY_NAME[e.id] = e.id; }

/**
 * Every proper place, in atlas order. Each item is the atlas entry plus:
 *   live   — the Republic, its places and the founding nations are always live; a risen nation is live once it
 *            exists in G.career.s.geo.n and is not dead
 *   status — 'home' | 'domestic' | 'founding' | 'risen' | 'potential' | 'fallen'
 */
export function listProperPlaces(G = null) {
  const gn = G?.career?.s?.geo?.n || {};
  const risenState = {};
  for (const [k, v] of Object.entries(gn)) {
    const id = RISEN_BY_NAME[fold(v?.name)] || RISEN_BY_NAME[fold(k)];
    if (id) risenState[id] = { live: !v?.dead };
  }
  return PLACE_ORDER.map((id) => {
    const e = PLACE_ATLAS[id];
    let live = true, status = 'domestic';
    if (id === 'republic') status = 'home';
    if (e.kind === 'nation' && e.founding) status = 'founding';
    if (e.risen) {
      const r = risenState[id];
      live = !!r && r.live; status = !r ? 'potential' : (r.live ? 'risen' : 'fallen');
    }
    return { ...e, towns: e.towns.slice(), live, status };
  });
}

const STYLE_ID = 'place-atlas-style';
const CSS = [
  ".place-atlas{font-family:Georgia,'DejaVu Serif',serif;color:#efe6cf;background:linear-gradient(180deg,#1d2530,#141a22);border:1px solid #6b5634;border-radius:6px;padding:10px 12px;margin:8px 0}",
  ".place-atlas h4{margin:0 0 2px;font-size:17px;color:#f3d98a;letter-spacing:.3px}",
  ".place-atlas .pa-sub{font-size:12px;font-style:italic;color:#c9bfa6;margin-bottom:8px}",
  ".place-atlas .pa-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
  "@media (max-width:640px){.place-atlas .pa-pair{grid-template-columns:1fr}}",
  ".place-atlas figure{margin:0}",
  ".place-atlas figure img{display:block;width:100%;height:auto;aspect-ratio:8/5;object-fit:cover;border:1px solid #8a7044;border-radius:3px;cursor:zoom-in;background:#2a2f37}",
  ".place-atlas figcaption{font-size:11px;color:#bfb49a;margin-top:3px;text-align:center}",
  ".place-atlas .pa-missing{display:flex;align-items:center;justify-content:center;aspect-ratio:8/5;border:1px dashed #6b5634;border-radius:3px;color:#9a907a;font-size:12px}",
  ".place-atlas .pa-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}",
  ".place-atlas .pa-tag{font-size:11px;padding:1px 7px;border-radius:9px;border:1px solid #6b5634;color:#e4d6ac;background:rgba(255,255,255,.04)}",
  ".place-atlas .pa-summary{font-size:13px;line-height:1.4;margin:7px 0 0}",
  ".place-atlas-lightbox{position:fixed;inset:0;background:rgba(6,8,12,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:99999;cursor:zoom-out;padding:20px}",
  ".place-atlas-lightbox img{max-width:94vw;max-height:84vh;border:2px solid #c9a45c;box-shadow:0 10px 40px rgba(0,0,0,.6)}",
  ".place-atlas-lightbox .pa-cap{color:#f3ead2;font:14px Georgia,serif;margin-top:10px}",
].join('\n');

function ensureStyle(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const st = doc.createElement('style'); st.id = STYLE_ID; st.textContent = CSS;
  (doc.head || doc.documentElement).append(st);
}

function openLightbox(doc, src, caption) {
  const box = doc.createElement('div'); box.className = 'place-atlas-lightbox'; box.setAttribute('role', 'dialog');
  const img = doc.createElement('img'); img.src = src; img.alt = caption;
  const cap = doc.createElement('div'); cap.className = 'pa-cap'; cap.textContent = caption + '  \u00b7  click to close';
  box.append(img, cap);
  const close = () => { box.remove(); doc.removeEventListener('keydown', onKey); };
  const onKey = (ev) => { if (ev.key === 'Escape') close(); };
  box.addEventListener('click', close);
  doc.addEventListener('keydown', onKey);
  doc.body.append(box);
}

function figure(doc, src, caption, alt, enlarge) {
  const fig = doc.createElement('figure');
  const img = doc.createElement('img');
  img.src = src; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async'; img.width = 640; img.height = 400;
  img.addEventListener('error', () => {
    const miss = doc.createElement('div'); miss.className = 'pa-missing'; miss.textContent = caption + ' unavailable';
    img.replaceWith(miss);
  });
  if (enlarge) { img.tabIndex = 0; img.addEventListener('click', () => openLightbox(doc, src, caption)); }
  const fc = doc.createElement('figcaption'); fc.textContent = caption;
  fig.append(img, fc);
  return fig;
}

/**
 * A styled block with the geographical map and the place photo side by side, click-to-enlarge.
 * opts: { base: '' (prefix for asset paths), enlarge: true, summary: true, tags: true, doc: document }
 * Unknown places return a small note rather than throwing.
 */
export function renderPlaceAtlasBlock(idOrName, opts = {}) {
  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('renderPlaceAtlasBlock needs a DOM document');
  ensureStyle(doc);
  const root = doc.createElement('div'); root.className = 'place-atlas';
  const e = getPlaceAtlas(idOrName);
  if (!e) {
    root.classList.add('place-atlas-unknown');
    root.textContent = 'No atlas entry for ' + String(idOrName ?? '');
    return root;
  }
  root.dataset.place = e.id;
  const base = opts.base || '';
  const h = doc.createElement('h4'); h.textContent = e.name; root.append(h);
  const sub = doc.createElement('div'); sub.className = 'pa-sub';
  sub.textContent = e.kind === 'nation' && e.nationId !== 'republic'
    ? 'Capital: ' + e.capital + (e.towns.length > 1 ? ' \u00b7 Towns: ' + e.towns.filter((t) => t !== e.capital).join(', ') : '')
    : (e.kind === 'capital' ? 'Capital of the Republic' : (e.id === 'republic' ? 'Capital: Nieuw Oranje \u00b7 twenty states' : 'Nieuw Oranje, the Republic'));
  root.append(sub);
  const pair = doc.createElement('div'); pair.className = 'pa-pair';
  const enlarge = opts.enlarge !== false;
  pair.append(figure(doc, base + e.map, 'Geographical map \u00b7 ' + e.name, 'Geographical relief map of ' + e.name, enlarge));
  pair.append(figure(doc, base + e.photo, 'Place photograph \u00b7 ' + e.name, 'Photograph of ' + e.name, enlarge));
  root.append(pair);
  if (opts.tags !== false) {
    const tags = doc.createElement('div'); tags.className = 'pa-tags';
    for (const t of [e.climate, e.terrain]) { const s = doc.createElement('span'); s.className = 'pa-tag'; s.textContent = t; tags.append(s); }
    root.append(tags);
  }
  if (opts.summary !== false) { const p = doc.createElement('p'); p.className = 'pa-summary'; p.textContent = e.summary; root.append(p); }
  return root;
}

export default { VERSION, PLACE_ATLAS, PLACE_ORDER, getPlaceAtlas, listProperPlaces, renderPlaceAtlasBlock };
