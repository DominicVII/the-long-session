// Standalone Installable PWA shell for The Forge (forge.html).
// 100% offline. Reads/writes the same-origin One Nation save (onu-next-idb / localStorage['onu-next:save']),
// or imports any save JSON file, runs the exact same Engine/lexicon/sandbox, and exports Forge patches or full saves.
import { el, clear } from '../util.js';
import { initForge, ensureForge, exportForgePatch, importForgePatch } from '../engine/forge.js';
import { forgeView } from './forge_app.js';

const LS_KEY = 'onu-next:save';
const IDB_NAME = 'onu-next-idb';
const IDB_STORE = 'kv';

function openIdb() {
  return new Promise((res) => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch (_) { res(null); }
  });
}

async function unpackIdb(val) {
  if (!val) return null;
  if (typeof val === 'string') return JSON.parse(val);
  if (val && typeof val === 'object' && (val.__gz || val.gz) && val.bytes && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip');
    const txt = await new Response(new Blob([val.bytes]).stream().pipeThrough(ds)).text();
    return JSON.parse(txt);
  }
  if (val && typeof val === 'object') return val;
  return null;
}

async function loadSameOriginSave() {
  try {
    const db = await openIdb();
    if (db) {
      const raw = await new Promise((res) => {
        try { const tx = db.transaction(IDB_STORE, 'readonly'); const rq = tx.objectStore(IDB_STORE).get(LS_KEY); rq.onsuccess = () => res(rq.result ?? null); rq.onerror = () => res(null); } catch (_) { res(null); }
      });
      const unpacked = await unpackIdb(raw);
      if (unpacked && (unpacked.career || unpacked.s || unpacked.day)) return { save: unpacked, source: 'IndexedDB (same-origin)' };
    }
  } catch (_) { /* fallback */ }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (v && (v.career || v.s || v.day)) return { save: v, source: 'localStorage (same-origin)' };
    }
  } catch (_) { /* none */ }
  return null;
}

async function writeSameOriginSave(saveObj) {
  const payload = { ...saveObj, at: Date.now() };
  const json = JSON.stringify(payload);
  let ok = false;
  try {
    const db = await openIdb();
    if (db) {
      ok = await new Promise((res) => {
        try { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(json, LS_KEY); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (_) { res(false); }
      });
    }
  } catch (_) { /* */ }
  try { if (json.length < 3500000) { localStorage.setItem(LS_KEY, json); ok = true; } } catch (_) { /* */ }
  return ok;
}

function makeFreshSave() {
  return {
    v: 1,
    at: Date.now(),
    career: {
      day: 1, bread: 2.15, approval: 54, mood: 8, money: { treasury: 1400 },
      eco: { bread: 2.15, wage: 1.0, unemp: 0.068, sec: { town: { cap: 1 }, food: { cap: 1 }, housing: { cap: 1 }, ind: { cap: 1 } } },
      town: { firms: {} },
      agi: { fund: 120, mw: 2.4, tracks: { cog: { i: 1, p: 0.2 }, compute: { i: 1, p: 0.1 }, mind: { i: 0, p: 0.6 } }, log: [] },
      eng: { log: [], plans: [] },
      league: { pace: 1.0, attendanceBoost: 1.0, teams: [{ name: 'Esopus Blues' }, { name: 'Oranje Reds' }] },
      statute: [],
    },
  };
}

// Wrap a raw save object into a compatible G shim for forge.js / sandbox.js / cosmology.js.
function buildGFromSave(rawSave) {
  const s = rawSave?.career || rawSave?.s || rawSave || makeFreshSave().career;
  const wireLog = [];
  const G = {
    career: {
      s,
      log: (t) => wireLog.unshift({ d: s.day || 1, t }),
      wire: (t, out) => wireLog.unshift({ d: s.day || 1, t, out }),
      note: () => {},
    },
    seed: {
      nation: { name: rawSave?.nation || 'The Republic' },
      states: rawSave?.states || [{ n: 'Nieuw Oranje', unrest: 10 }, { n: 'Esopus', unrest: 8 }],
      npcs: rawSave?.npcs || [],
    },
    B: { places: { shops: [] } },
    perf: { fps: 60 },
    _rawSave: rawSave,
    _wireLog: wireLog,
  };
  initForge(G, { fromSave: true });
  return G;
}

function downloadJson(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 2500);
}

export async function bootForgePWA() {
  const root = document.getElementById('forge-pwa-root');
  const statusEl = document.getElementById('forge-pwa-status');
  const toolbarEl = document.getElementById('forge-pwa-toolbar');
  const uiState = { tab: 'tasks', filter: 'all', selectedId: null };
  let loaded = await loadSameOriginSave();
  let rawSave = loaded ? loaded.save : makeFreshSave();
  let sourceLabel = loaded ? loaded.source : 'Standalone Offline Sandbox (no local save yet)';
  let G = buildGFromSave(rawSave);
  window.__forgePWA = { get G() { return G; }, exportPatch: () => exportForgePatch(G) };

  function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

  function mount() {
    setStatus(sourceLabel + ' · Day ' + (G.career.s.day || 1));
    forgeView(G, root, { uiState, onChange: () => setStatus(sourceLabel + ' · Unsaved changes') });
  }

  // Build mobile-friendly bottom/top toolbar for Save, Import, Export Patch, Export Save
  const fileInp = el('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  fileInp.onchange = async () => {
    const f = fileInp.files?.[0]; if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (parsed?.format === 'onu-forge-patch-v1') {
        const r = importForgePatch(G, parsed);
        setStatus('Imported Forge patch (' + (r.count || 0) + ' modules)');
      } else {
        rawSave = parsed; sourceLabel = 'Imported: ' + f.name; G = buildGFromSave(rawSave);
      }
      mount();
    } catch (e) { setStatus('Import failed: ' + (e?.message || e)); }
    fileInp.value = '';
  };

  const mkBtn = (label, fn) => el('button', {
    type: 'button',
    style: { flex: '1 1 80px', minHeight: '42px', padding: '6px 8px', borderRadius: '9px', border: '1px solid rgba(232,207,150,.28)', background: 'rgba(24,30,42,.95)', color: '#f6e7c1', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' },
    onclick: fn,
  }, label);

  clear(toolbarEl);
  toolbarEl.append(
    fileInp,
    mkBtn('Import JSON', () => fileInp.click()),
    mkBtn('Save Local', async () => {
      const ok = await writeSameOriginSave(rawSave);
      setStatus(ok ? 'Saved to same-origin browser storage.' : 'Storage unavailable; use Export JSON.');
    }),
    mkBtn('Export Patch', () => {
      downloadJson('onu-forge-patch-day-' + (G.career.s.day || 1) + '.json', exportForgePatch(G));
      setStatus('Exported Forge patch JSON.');
    }),
    mkBtn('Export Save', () => {
      downloadJson('onu-save-forge-day-' + (G.career.s.day || 1) + '.json', rawSave);
      setStatus('Exported full save JSON.');
    })
  );

  // Register Service Worker for offline PWA installability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./forge-sw.js').then((reg) => {
      window.__forgeSW = reg;
    }).catch((e) => console.warn('forge sw', e));
  }

  mount();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootForgePWA);
  else bootForgePWA();
}
