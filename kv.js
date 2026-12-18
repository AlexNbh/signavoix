// Stockage des signes appris dans IndexedDB : localStorage plafonne à ~5 Mo par site, soit une
// vingtaine de signes avec leurs points bruts ; au-delà, les nouveaux signes étaient perdus sans
// message. IndexedDB offre des centaines de Mo. Repli sur localStorage si IndexedDB est absent.
const DB = 'signavoix', OS = 'kv';
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!globalThis.indexedDB) return rej(new Error('pas d\'IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(OS);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('IndexedDB bloquée'));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
const tx = (mode, f) => open().then(db => new Promise((res, rej) => {
  const t = db.transaction(OS, mode), r = f(t.objectStore(OS));
  t.oncomplete = () => res(r?.result); t.onerror = t.onabort = () => rej(t.error || new Error('transaction annulée'));
}));
export const kvGet = k => tx('readonly', s => s.get(k));
export const kvSet = (k, v) => tx('readwrite', s => s.put(v, k));
export const kvDel = k => tx('readwrite', s => s.delete(k));
// Écritures dans l'ordre, la dernière gagne : on ne garde en attente que la plus récente.
export function writer(k, onError) {
  let busy = false, next;
  const run = async () => {
    busy = true;
    while (next !== undefined) { const v = next; next = undefined; try { await kvSet(k, v); } catch (e) { onError?.(e, v); } }
    busy = false;
  };
  const w = v => { next = v; if (!busy) w.done = run(); return w.done; };
  w.done = Promise.resolve();
  return w;
}
