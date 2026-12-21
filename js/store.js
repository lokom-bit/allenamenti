// store.js — archivio sul dispositivo (IndexedDB, con localStorage come riserva).
// Niente server: i dati non lasciano mai il telefono.

const NAME = 'diario-allenamenti';
let dbp = null;
let mode = null; // 'idb' | 'ls'

function open() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      if (!('indexedDB' in self)) return rej(new Error('IndexedDB assente'));
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('workouts')) d.createObjectStore('workouts', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB bloccato'));
    });
  }
  return dbp;
}

function run(store, rw, fn) {
  return open().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, rw ? 'readwrite' : 'readonly');
    const q = fn(t.objectStore(store));
    t.oncomplete = () => res(q ? q.result : undefined);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}

async function pick() {
  if (mode) return mode;
  try { await open(); mode = 'idb'; } catch { mode = 'ls'; }
  return mode;
}

const lsGet = (k, d) => {
  try { return JSON.parse(localStorage.getItem(NAME + ':' + k)) ?? d; } catch { return d; }
};
const lsSet = (k, v) => {
  try { localStorage.setItem(NAME + ':' + k, JSON.stringify(v)); } catch { /* spazio finito */ }
};

export const db = {
  async all() {
    if (await pick() === 'idb') return run('workouts', false, s => s.getAll());
    return Object.values(lsGet('workouts', {}));
  },
  async put(w) {
    if (await pick() === 'idb') return run('workouts', true, s => s.put(w));
    const all = lsGet('workouts', {}); all[w.id] = w; lsSet('workouts', all);
  },
  async del(id) {
    if (await pick() === 'idb') return run('workouts', true, s => s.delete(id));
    const all = lsGet('workouts', {}); delete all[id]; lsSet('workouts', all);
  },
  async clear() {
    if (await pick() === 'idb') return run('workouts', true, s => s.clear());
    lsSet('workouts', {});
  },
  async get(k) {
    if (await pick() === 'idb') return run('kv', false, s => s.get(k));
    return lsGet('kv:' + k, undefined);
  },
  async set(k, v) {
    if (await pick() === 'idb') return run('kv', true, s => s.put(v, k));
    lsSet('kv:' + k, v);
  },
  mode: () => mode,
};
