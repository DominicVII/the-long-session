// Saving the career: a copy in this browser at once, and one private slot in the account (the page's own
// per-person store) when something real has happened. Export and import as a file. Nothing is saved on load.
import { bus, sleep } from '../util.js';
import { isOriginalSave } from './seed.js';

const LS = 'onu-next:save';
const LSW = 'onu-next:world';
const VERSION = 1;
// IndexedDB beside localStorage: a long career outgrows localStorage's 5 MB, and IndexedDB has room for it.
// One connection, opened when first wanted and kept; if it fails, the next call tries again.
const IDB_NAME = 'onu-next-idb', IDB_STORE = 'kv';
let _idb = null;
function idbOpen() {
  if (_idb) return _idb;
  _idb = new Promise((res) => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); };
      req.onsuccess = () => { const db = req.result; db.onversionchange = () => { try { db.close(); } catch (e) { /* */ } _idb = null; }; db.onclose = () => { _idb = null; }; res(db); };
      req.onerror = () => res(null);
      req.onblocked = () => res(null);
    } catch (e) { res(null); }
  }).then((db) => { if (!db) _idb = null; return db; });
  return _idb;
}
async function idbGet(key) {
  const db = await idbOpen(); if (!db) return null;
  return new Promise((res) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => res(req.result ?? null);
      req.onerror = () => res(null);
    } catch (e) { _idb = null; res(null); }
  });
}
async function idbSet(key, val) {
  const db = await idbOpen(); if (!db) return false;
  return new Promise((res) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
      tx.onabort = () => res(false);
    } catch (e) { _idb = null; res(false); }
  });
}
async function idbDel(key) {
  const db = await idbOpen(); if (!db) return false;
  return new Promise((res) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
      tx.onabort = () => res(false);
    } catch (e) { _idb = null; res(false); }
  });
}
// localStorage when it has room; when the quota is hit, a slimmed copy (without the heavy nets that are rebuilt),
// marked as slim so the full copy in IndexedDB is preferred when both are there
function safeStringify(obj) {
  const seen = new WeakSet();
  return JSON.stringify(obj, (k, v) => {
    if (typeof v === 'bigint') return Number(v);
    if (v && typeof v === 'object') {
      // an actor or a live system (it reaches the 3D scene, and serialising that freezes the page for a minute): never saved
      if (v.scene?.isScene || v.cast?.scene?.isScene) return undefined;
      if (v.isObject3D || v.isMesh || v.isTexture || v.isMaterial || v.isBufferGeometry || (typeof HTMLElement !== 'undefined' && v instanceof HTMLElement)) return undefined;
      if (seen.has(v)) return undefined;
      seen.add(v);
    }
    return v;
  });
}
const SLIM_DROP = new Set(['minds', 'talkLog', 'engMind', 'academy', 'vox', 'psy', 'talkMem', 'concepts', 'ties', 'folk', 'formerList', 'reg']);
function tryLsSet(key, snap, json) {
  // Never attempt a synchronous multi-MB localStorage write that will throw QuotaExceededError and stall the UI.
  if (json.length <= 3600000) {
    try { localStorage.setItem(key, json); return true; } catch (e) { /* fall through to single slim pass */ }
  }
  try {
    const career = snap?.career ? Object.fromEntries(Object.entries(snap.career).filter(([k]) => !SLIM_DROP.has(k))) : snap?.career;
    const slimJson = safeStringify({ ...snap, career, slim: true });
    if (slimJson.length <= 4200000) {
      localStorage.setItem(key, slimJson);
      return true;
    }
  } catch (e2) { /* fall through */ }
  // take the older copy away, so it can never shadow the newer one in IndexedDB
  try { localStorage.removeItem(key); } catch (e4) { /* */ }
  return false;
}

// ---- JAP-81: unlimited saves. IndexedDB is the one store for the career; saves go in gzip-compressed
// ({ __gz: 1, bytes }) with the browser's own CompressionStream, and come back out through DecompressionStream.
// Anything written before (a plain JSON string, or a plain object) still loads. localStorage keeps only a
// tiny pointer (when, which day, which build), never the save itself, so its 5 MB cap can never freeze play.
const canGz = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && typeof Response === 'function' && typeof Blob === 'function';
async function gzCompress(str) {
  const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(buf);
}
async function gzDecompress(bytes) {
  const b = bytes instanceof Blob ? bytes : new Blob([bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes.buffer || bytes)]);
  return await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
async function packForIdb(json) {
  if (!canGz()) return json;
  try { const bytes = await gzCompress(json); return { __gz: 1, bytes, len: json.length, at: Date.now() }; } catch (e) { return json; }
}
// whatever IndexedDB holds -> the save object (gzip record, legacy JSON string, or legacy plain object)
async function unpackIdb(raw) {
  if (raw == null) return null;
  if (typeof raw === 'string') return JSON.parse(raw);
  if (raw.__gz) {
    if (typeof DecompressionStream !== 'function') return null;
    return JSON.parse(await gzDecompress(raw.bytes));
  }
  if (typeof Blob === 'function' && raw instanceof Blob) { const t = await raw.text(); return t.charCodeAt(0) === 0x1f ? JSON.parse(await gzDecompress(raw)) : JSON.parse(t); }
  if (raw instanceof Uint8Array || raw instanceof ArrayBuffer) { const u = raw instanceof Uint8Array ? raw : new Uint8Array(raw); return u[0] === 0x1f ? JSON.parse(await gzDecompress(u)) : JSON.parse(new TextDecoder().decode(u)); }
  return raw;
}
let _persistAsked = false;
export function requestPersistentStorage() {
  if (_persistAsked) return; _persistAsked = true;
  try { const p = globalThis.navigator?.storage?.persist?.(); if (p && p.catch) p.catch(() => { }); } catch (e) { /* not offered here */ }
}
try { setTimeout(requestPersistentStorage, 0); } catch (e) { /* */ }
// the tiny pointer in localStorage: under 4 KB, and skipped silently if even that will not fit
const LS_META_MAX = 4000;
function lsMeta(key, snap, jsonLen, gz) {
  try {
    const c = snap?.career || {};
    const meta = { ptr: 1, idb: 1, at: snap?.at || Date.now(), day: snap?.day ?? c.day ?? null, build: (typeof window !== 'undefined' && window.__onu?.build) || null, gz: !!gz, bytes: jsonLen, world: snap?.world || null,
      summary: ('Day ' + (snap?.day ?? c.day ?? '?') + (c.name ? ' · ' + String(c.name).slice(0, 60) : '')).slice(0, 120) };
    const s = JSON.stringify(meta);
    if (s.length <= LS_META_MAX) localStorage.setItem(key, s);
  } catch (e) { /* full or off: the pointer is optional, IndexedDB has the save */ }
}
function lsPointer(key) { try { const raw = localStorage.getItem(key); if (!raw) return null; const v = JSON.parse(raw); return v && v.ptr ? v : null; } catch (e) { return null; } }
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
async function settleWithin(p, ms) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(p).then((value) => ({ done: true, value }), () => ({ done: true, value: false })),
      new Promise((resolve) => { timer = setTimeout(() => resolve({ done: false, value: false }), ms); }),
    ]);
  } finally { clearTimeout(timer); }
}
const caps = (name) => (window.claude?.use ? window.claude.use(name) : Promise.resolve(null));
// the download permission is asked for once, at load, so it is ready by the time you press the button
let _dl, _dlP = null;
const dlCap = () => (_dlP ||= caps('downloads').then((d) => (_dl = d || null)).catch(() => (_dl = null)));
setTimeout(dlCap, 0);
// an ordinary browser download, where the page is allowed one (the repository copy, a local copy, most browsers)
function blobDownload(name, data) {
  try {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
    document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000); return true;
  } catch (e) { return false; }
}

export class Saver {
  constructor(G) {
    this.G = G; this.db = null; this.uid = null; this.ref = null; this.writing = false; this.queued = null;
    this.lastDb = ''; this.status = 'local'; this.newer = null; this.dbAt = 0; this.readDone = false;
    // something real happened: save to the account a few seconds later (coalesced)
    let tm = 0; const soon = () => { clearTimeout(tm); tm = setTimeout(() => this.save('event'), 4000); };
    bus.on('goal', soon); bus.on('whip', soon); bus.on('relic', soon); bus.on('families', soon);
  }

  // ---- loading: the local copy, the account copy (if it answers in time), and the hot-reload copy
  async load() {
    const cands = [];
    try { const raw = localStorage.getItem(LS); if (raw) { const v = JSON.parse(raw); if (valid(v)) cands.push(v); } } catch (e) { /* no storage */ }
    // a long wait: the world builds while this reads, and a short guard lost the race and started from an older record
    try { const rawIdb = await timeout(idbGet(LS).then(unpackIdb), 60000); if (rawIdb && valid(rawIdb)) cands.push(rawIdb); } catch (e) { this.holdAuto = !!lsPointer(LS); console.warn('save: IndexedDB copy did not read', e); }
    const hot = window.claude?.hot;
    if (hot) {
      try { const data = await timeout(new Promise((res) => (hot.ready ? hot.ready(res) : res(hot.data ?? {}))), 1500); if (valid(data?.save)) cands.push(data.save); } catch (e) { /* none */ }
    }
    // the account slot: up to ten seconds, then carry on without it and look again later
    const acct = this.connect().then(() => this.readSlot()).catch(() => null);
    let fromDb = null;
    try { fromDb = await timeout(acct, cands.length ? 6000 : 10000); } catch (e) { acct.then((v) => this.late(v)); }
    if (valid(fromDb)) cands.push(fromDb);
    cands.sort((a, b) => ((b.at || 0) - (a.at || 0)) || ((a.slim ? 1 : 0) - (b.slim ? 1 : 0)));   // the newest; of two the same age, the whole one
    // a term belongs to the world it was played in
    // (a term saved before worlds were named was played in the bundled one)
    const B0 = this.bundledKey || null, best = cands.find((v) => (v.world || B0) === (this.worldKey || B0)) || null;
    if (best && fromDb && best === fromDb) this.lastDb = careerKey(fromDb);
    return best;
  }
  // ---- the world itself, when it is not the bundled one: this browser first, then the account
  async loadWorld() {
    try { const raw = localStorage.getItem(LSW); if (raw) { const v = JSON.parse(raw); if (v && v.people && v.you) return v; } } catch (e) { /* none */ }
    try { const v = await timeout(idbGet(LSW).then(unpackIdb), 6000); if (v && v.people && v.you) return v; } catch (e) { /* none */ }
    try {
      const ref = await timeout(this.connect(), 4000); if (!ref) return null;
      const snap = await timeout(this.db.doc('data/users/' + this.uid + '/world').get(), 5000);
      const v = snap.exists ? snap.data() : null;
      if (v && v.json) { const w = JSON.parse(v.json); try { await timeout(packForIdb(v.json).then((x) => idbSet(LSW, x)), 4000); } catch (e) { /* */ } return w; }
    } catch (e) { /* carry on with the bundled record */ }
    return null;
  }
  async storeWorld(w) {
    const json = w ? JSON.stringify(w) : null;
    // the world lives in IndexedDB (compressed); localStorage only ever held a copy, and a big one could stall, so it is cleared
    try { localStorage.removeItem(LSW); } catch (e) { /* */ }
    try { if (json) await timeout(packForIdb(json).then((v) => idbSet(LSW, v)), 4000); else await timeout(idbDel(LSW), 4000); } catch (e) { /* */ }
    try {
      const ref = await timeout(this.connect(), 4000); if (!ref) return;
      const doc = this.db.doc('data/users/' + this.uid + '/world');
      await timeout(json ? doc.set({ at: Date.now(), json }) : doc.delete(), 10000);
    } catch (e) { /* this browser has it */ }
  }
  async connect() {
    if (this.ref) return this.ref;
    const [db, user] = await Promise.all([caps('db'), caps('user')]);
    if (!db || !user) { this.status = 'local'; return null; }
    const uid = await user.id?.();
    if (!uid) { this.status = 'local'; return null; }
    this.db = db; this.uid = uid; this.ref = db.doc('data/users/' + uid + '/career');
    this.status = 'account';
    bus.emit('save-status', this.status);
    return this.ref;
  }
  async readSlot() {
    if (!this.ref) return null;
    const snap = await this.ref.get();
    this.readDone = true;
    if (!snap.exists) return null;
    let v = unpackL(snap.data());
    // a long career keeps its larger parts in documents of their own: the copy counts only when every part is there
    if (v?.parts) {
      const P = v.parts; let str = '';
      for (let i = 0; i < P.n; i++) {
        const d = await timeout(this.db.doc(partPath(this.uid, P.slot, i)).get(), 8000);
        const x = d?.exists ? d.data() : null;
        if (!x || x.at !== P.at || x.i !== i || typeof x.s !== 'string') { console.warn('account copy: a part is missing or out of step'); return null; }
        str += x.s;
      }
      let heavy; try { heavy = JSON.parse(str); } catch (e) { console.warn('account copy: the parts do not read'); return null; }
      v = { ...v, career: { ...v.career, ...unpackL(heavy) } }; delete v.parts;
      this.parts = { slot: P.slot, n: P.n, at: P.at, hash: hashS(str), wrote: Date.now() };
    }
    this.dbAt = v?.at || 0;
    return valid(v) ? JSON.parse(JSON.stringify(v)) : null;
  }
  // the account answered after the game had started: offer its copy if it is newer
  late(v) {
    if (!valid(v)) return;
    const cur = this.G.career?.s;
    if (!cur || (v.at || 0) <= (this.loadedAt || 0)) { this.lastDb = careerKey(v); return; }
    this.newer = v;
    bus.emit('notify', { from: 'Your Chief of Staff', text: `There is a later record of your term in your account — day ${v.career.day}. Open the menu to pick it up.` });
  }

  // ---- what gets written
  snapshot() {
    const G = this.G, C = G.career; if (!C) return null;
    const s = C.s;
    trim(s);
    const p = G.inShop?.out || G.inHospital?.out || G.inCommandPost?.out || G.sportsSeatOut || G.player?.body?.pos, car = G.car;   // inside a shop, you are saved at its door
    return {
      v: VERSION, at: Date.now(), game: 'onu-next', world: this.worldKey || this.bundledKey || null, day: s.day, minute: G.clock?.minute ?? s.minute,
      career: { ...s, minute: G.clock?.minute ?? s.minute },
      player: p ? { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +(((G.inShop || G.inHospital || G.inCommandPost) ? (G.inShop || G.inHospital || G.inCommandPost).out.yaw : G.player.yaw) || 0).toFixed(3), drive: !!car?.driving } : null,
      car: car ? { x: +car.body.pos.x.toFixed(2), y: +car.body.pos.y.toFixed(2), z: +car.body.pos.z.toFixed(2), yaw: +car.yaw.toFixed(3) } : null,
      wx: G.sky?.wKey || null,
      atmo: G.naturalWeather?.save?.() || undefined,   // JAP-95: compact natural-atmosphere state (seed + snow cover)
    };
  }
  async save(reason = 'auto') {
    // JAP-107: an automatic save never lands mid-stride. While you are walking, running or driving it waits for a pause
    // (checked every 0.5 s, at most 20 s), then runs in idle time. Manual, hidden and page-hide saves are never delayed.
    if (reason === 'auto') {
      const G = this.G, v = G?.player?.body?.vel;
      const moving = (v && Math.hypot(v.x || 0, v.z || 0) > 0.3) || (G?.car?.driving && Math.abs(G.car.vF || 0) > 0.3);
      if (moving) {
        this._autoSince ||= Date.now();
        if (Date.now() - this._autoSince < 20000) {
          if (!this._autoDefer) { this._autoDefer = setTimeout(() => { this._autoDefer = null; this.save('auto').catch(() => {}); }, 500); }
          return false;
        }
      }
      this._autoSince = 0;
      if (typeof requestIdleCallback === 'function' && !this._autoIdled) {
        this._autoIdled = true;
        await new Promise((res) => requestIdleCallback(() => res(), { timeout: 1000 }));
        this._autoIdled = false;
      }
    }
    // A manual save reuses an in-flight manual save only for the same career and only if it succeeds.
    if (reason === 'manual' && !this.frozen) {
      while (this._saving) {
        const pending = this._saving;
        const reusable = this._savingReason === 'manual' && this._savingCareer === this.G.career;
        const ok = await pending.catch(() => false);
        if (reusable && ok) return true;
        if (this._saving === pending) this._saving = null;
      }
    }
    if (this._saving) return this._saving;
    this._savingReason = reason;
    this._savingCareer = this.G.career;
    const pending = this._saveInner(reason).finally(() => { if (this._saving === pending) this._saving = null; });
    this._saving = pending;
    return pending;
  }
  async _saveInner(reason = 'auto') {
    const G = this.G;
    // frozen: a file is being brought in. holdAuto: the stored career did not read, so nothing automatic may write over it
    if (this.frozen || this.holdAuto && reason !== 'manual') return false;
    if (!G.career || !G.running && reason !== 'manual') return false;
    if ((G.director?.ending && reason !== 'morning' && reason !== 'manual') || G.director?.rolling) return false;
    if (reason === 'manual') await sleep(0);   // let "Saving..." paint before serializing
    const snap = this.snapshot(); if (!snap) return false;
    let json;
    try { json = safeStringify(snap); } catch (e) { console.warn('save serialize failed', e); return false; }
    requestPersistentStorage();
    // IndexedDB first, compressed, off the main thread's critical path.
    // Large careers can take more than 4 s to commit, especially just after loading an imported file.
    // Keep waiting for that same transaction: abandoning it falls back to localStorage, which cannot hold a long career.
    let packed = json; try { packed = await packForIdb(json); } catch (e) { packed = json; }
    let write = idbSet(LS, packed);
    let result = await settleWithin(write, 4000);
    if (!result.done) result = await settleWithin(write, 56000);
    if (result.done && !result.value) {
      // The transaction really failed. Reopen the connection and retry once; the previous stored save remains until success.
      const old = _idb;
      _idb = null;
      if (old) Promise.resolve(old).then((db) => { try { db?.close(); } catch (e) { /* already closed */ } }).catch(() => {});
      write = idbSet(LS, packed);
      result = await settleWithin(write, 60000);
    }
    const idbOk = !!result.value;
    this.lastSaveError = idbOk ? null : (result.done ? 'IndexedDB write failed' : 'IndexedDB write timed out');
    let lsOk = false;
    if (idbOk) {
      // the old full localStorage copy (if any) is no longer needed and is what used to hit the 5 MB wall
      lsMeta(LS, snap, json.length, packed !== json);
      try { const cur = localStorage.getItem(LS); if (cur && cur.length > LS_META_MAX) localStorage.removeItem(LS); } catch (e) { /* */ }
      lsOk = true;
    } else {
      // IndexedDB refused: only then fall back to localStorage, and only through the guarded slim path
      lsOk = tryLsSet(LS, snap, json);
    }
    if (!lsOk && !idbOk) { bus.emit('save-status', 'failed', 'Browser storage full'); return false; }
    this.loadedAt = snap.at;
    // the account: only when the career itself changed (not the clock or where you stand), or when asked
    const key = careerKey(snap);
    const toDb = reason === 'manual' || reason === 'morning' || ((reason === 'event' || reason === 'hidden') && key !== this.lastDb);
    if (toDb) { this.reasonNow = reason; const dbOk = await this.write(snap, key); return this.ref ? dbOk : (lsOk || idbOk); }
    return true;
  }
  async write(snap, key) {
    if (this.writing) { this.queued = [snap, key]; return true; }
    const ref = await this.connect().catch(() => null);
    if (!ref) return false;
    // never write over the account copy before it has been read
    if (!this.readDone) { try { const v = await timeout(this.readSlot(), 10000); if (valid(v) && (v.at || 0) > snap.at) { this.late(v); return false; } } catch (e) { return false; } }
    this.writing = true;
    try {
      const body = JSON.parse(safeStringify(snap));
      delete body.career.minds;   // the nets are large: they stay in this browser's copy, and start again from the record elsewhere
      const { core, heavy } = splitBody(body);
      fitBody(core);
      if (heavy) {
        const str = JSON.stringify(packL(heavy)), h = hashS(str), P = this.parts;
        // the parts are rewritten when they changed and the moment suits (a morning, a manual save, leaving the page),
        // or when the account has none from this session yet, or the last are a quarter of an hour old
        const due = !P || P.hash !== h && (this.reasonNow !== 'event' || Date.now() - (P.wrote || 0) > 15 * 60000);
        if (due) {
          const slot = P ? P.slot ^ 1 : 0, n = Math.ceil(str.length / CHUNK), at = snap.at;
          for (let i = 0; i < n; i++) await timeout(this.db.doc(partPath(this.uid, slot, i)).set({ at, i, n, s: str.slice(i * CHUNK, (i + 1) * CHUNK) }), 20000);
          this.parts = { slot, n, at, hash: h, wrote: Date.now() };
        }
        core.parts = { slot: this.parts.slot, n: this.parts.n, at: this.parts.at };
      }
      const wire = packL(core);
      Object.defineProperty(snap, '__body', { value: wire, enumerable: false, configurable: true });
      await timeout(ref.set(wire), 15000);
      this.lastDb = key; this.status = 'account'; this.dbAt = snap.at;
      bus.emit('save-status', 'saved');
      return true;
    } catch (e) {
      const code = e?.code;
      if (code === 'unavailable') { await sleep(1200 + Math.random() * 1500); try { await timeout(ref.set(JSON.parse(JSON.stringify(snap.__body || packL(snap)))), 15000); this.lastDb = key; this.dbAt = snap.at; bus.emit('save-status', 'saved'); return true; } catch (e2) { /* give up for now */ } }
      this.status = code === 'invalid_argument' || code === 'not_granted' || code === 'revoked' ? 'local' : this.status;
      bus.emit('save-status', 'failed', code || String(e?.message || e));
      return false;
    } finally {
      this.writing = false;
      if (this.queued) { const [s2, k2] = this.queued; this.queued = null; if (k2 !== this.lastDb) this.write(s2, k2); }
    }
  }
  async wipe() {
    try { localStorage.removeItem(LS); } catch (e) { /* */ }
    await idbDel(LS).catch(() => false);
    try { const ref = await timeout(this.connect(), 6000); if (ref) await timeout(ref.delete(), 8000); } catch (e) { /* the account copy stays; the next save replaces it */ }
    this.lastDb = '';
  }

  // ---- files
  async exportFile() {
    await sleep(0);
    const snap = this.snapshot(); if (!snap) return { ok: false, why: 'nothing to save' };
    const name = `one-nation-next-day-${snap.day}.json`;
    let data;
    try { data = safeStringify(snap); } catch (e) { return { ok: false, why: e?.message || 'could not serialize save' }; }
    // inside Claude: the platform's own save dialog (ready from load; waited on a while longer if not yet)
    const dl = _dl !== undefined ? _dl : window.claude?.use ? await timeout(dlCap(), 25000).catch(() => null) : null;
    if (dl) {
      try { await dl.save({ filename: name, data }); return { ok: true }; }
      catch (e) { if (!window.claude?.use) blobDownload(name, data); return { ok: false, why: e?.message || 'the download was declined', data, name }; }
    }
    // anywhere else: the browser's own download
    if (!window.claude?.use && blobDownload(name, data)) return { ok: true, data, name };
    return { ok: false, why: 'this view does not allow downloads', data, name };
  }
  parse(text) {
    let v; try { v = JSON.parse(text); } catch (e) { return { ok: false, why: 'That file is not a saved term (it is not JSON).' }; }
    if (valid1(v)) return { ok: true, save: v };
    if (isOriginalSave(v)) return { ok: true, original: v };
    if (v && (v.state || v.career || v.pol) && !v.game) return { ok: false, why: 'That looks like a save from the original game. This edition starts from your day-541 record instead; its own saves load here.' };
    return { ok: false, why: 'That file is not a saved term from this game.' };
  }
}

const valid1 = (v) => valid(v);
// the account's store takes no list directly inside a list (the League's fixtures are rounds of pairings):
// such a list goes in wrapped as {_l: [...]} and comes out unwrapped. The copy in this browser stays plain.
export const packL = (v) => Array.isArray(v) ? v.map((x) => Array.isArray(x) ? { _l: packL(x) } : packL(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, packL(x)])) : v;
export const unpackL = (v) => Array.isArray(v) ? v.map((x) => x && typeof x === 'object' && !Array.isArray(x) && Array.isArray(x._l) && Object.keys(x).length === 1 ? unpackL(x._l) : unpackL(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpackL(x)])) : v;
// the account's documents are capped in size: the career's larger parts go in documents of their own, in pieces
const CORE_MAX = 200000, CHUNK = 180000;
const HEAVY = ['engMind', 'academy', 'vox', 'psy', 'talkMem', 'concepts', 'talkLog', 'ties', 'folk', 'formerList', 'reg'];
const KEEP = new Set(['v', 'day', 'minute', 'bill', 'goals', 'events', 'approval', 'standing', 'mood', 'cash', 'office', 'league', 'eco']);
const partPath = (uid, slot, i) => `data/users/${uid}/career-part-${slot}-${i}`;
const hashS = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + str.length; };
function splitBody(body) {
  const c = body.career, size = () => JSON.stringify(body).length;
  if (size() <= CORE_MAX) return { core: body, heavy: null };
  const heavy = {};
  for (const k of HEAVY) if (k in c) { heavy[k] = c[k]; delete c[k]; }
  // still too big: the largest of the rest, one at a time
  while (size() > CORE_MAX) {
    let best = null, bl = 0; for (const [k, v] of Object.entries(c)) { if (KEEP.has(k)) continue; const l = JSON.stringify(v)?.length || 0; if (l > bl) { bl = l; best = k; } }
    if (!best || bl < 2000) break; heavy[best] = c[best]; delete c[best];
  }
  return { core: body, heavy };
}
// the account copy stays under the store's size: the oldest of what only grows goes first (this browser's copy keeps it all)
function fitBody(body) {
  const c = body.career, size = () => JSON.stringify(body).length, cut = (o, k, n) => { if (Array.isArray(o?.[k]) && o[k].length > n) o[k] = o[k].slice(0, n); };
  if (size() <= CORE_MAX) return;
  cut(c, 'journal', 40); cut(c, 'wire', 20);
  if (size() <= CORE_MAX) return;
  cut(c, 'journal', 15); cut(c, 'wire', 8); cut(c, 'statute', 30); cut(c, 'mail', 15);
  if (c.league) { cut(c.league, 'results', 40); cut(c.league, 'news', 10); }
}
function valid(v) { return !!(v && v.v === VERSION && v.career && v.career.v === 1 && Number.isFinite(v.career.day) && v.career.bill && Array.isArray(v.career.goals)); }
// the career without the clock, for "did anything happen"
function careerKey(snap) { const c = snap.career; return JSON.stringify([c.day, c.approval, c.mood, c.standing, c.cash, c.goals, c.events?.map(e => e.state), c.whip, c.desk?.length, c.relics?.length, c.mail?.map(m => m.answered), c.flags, c.journal?.length]); }
function trim(s) {
  if (s.journal.length > 160) s.journal.length = 160;
  if (s.wire.length > 60) s.wire.length = 60;
  if (s.statute.length > 80) s.statute.length = 80;
  if (s.mail.length > 40) s.mail.length = 40;
  if (s.log.length > 60) s.log.splice(0, s.log.length - 60);
}
