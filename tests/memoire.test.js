// Mémoire : 60 signes de 5 exemples (≈ 4,4 millions de caractères de points bruts) doivent
// survivre au rechargement. Avant (localStorage, ~5 Mo), ils étaient perdus sans message.
// Vérifie aussi la migration d'un ancien vocabulaire rangé dans localStorage.
const { chromium } = require('playwright');
const BASE = (process.env.BASE || 'http://localhost:8765/') + 'index.html';
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const ready = async () => { await p.waitForFunction(() => window.__sv, null, { timeout: 60000 }); };
  await p.goto(BASE); await ready();
  const n = await p.evaluate(async () => {
    const { encodeRaw, sampleFromRaw, LAYOUT } = await import('./raw.js');
    const V = __sv.vocab();
    for (let k = 0; k < 60; k++) {
      const raw = []; for (let j = 0; j < 5; j++) raw.push(encodeRaw(Array.from({ length: 28 }, () => Float32Array.from({ length: LAYOUT.RAW }, () => Math.random() * 0.5))));
      V.push({ id: 'test' + k, text: 'Signe ' + k, samples: raw.map(sampleFromRaw), raw, auto: raw.map(() => false), thr: 3 });
    }
    await __sv.saveVocab();
    return JSON.stringify(V.map(v => ({ ...v, samples: null }))).length;
  });
  await p.reload(); await ready();
  const apres = await p.evaluate(() => __sv.vocab().length);
  // migration : ancien vocabulaire dans localStorage, base IndexedDB vide
  await p.evaluate(async () => {
    localStorage.setItem('sv_vocab', JSON.stringify([{ id: 'old', text: 'Ancien', samples: [], raw: [], auto: [] }]));
    await new Promise(r => { const q = indexedDB.deleteDatabase('signavoix'); q.onsuccess = q.onerror = q.onblocked = r; });
  });
  await p.reload(); await ready();
  const mig = await p.evaluate(async () => ({ n: __sv.vocab().length, ls: localStorage.getItem('sv_vocab'), idb: ((await __sv.kvGet('vocab')) || []).length }));
  console.log({ caracteres: n, signesApresRechargement: apres, migration: mig, errs });
  const ok = apres === 60 && mig.n === 1 && mig.ls === null && mig.idb === 1 && !errs.length;
  console.log(ok ? 'mémoire : OK' : 'mémoire : ÉCHEC');
  await b.close();
})();
