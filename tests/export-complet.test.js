// Export / import complet : signes + lettres corrigées + mots appris + enchaînements de mots,
// fusionnés avec ce que le nouveau téléphone sait déjà.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.env.BASE || 'http://localhost:8765/') + 'index.html';
(async () => {
  const b = await chromium.launch();
  const ready = p => p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  // téléphone 1 : un signe, une lettre corrigée, un mot, un enchaînement
  const c1 = await b.newContext({ serviceWorkers: 'block', acceptDownloads: true }); const p1 = await c1.newPage();
  await p1.goto(BASE); await ready(p1);
  await p1.evaluate(() => {
    localStorage.setItem('sv_letters', JSON.stringify({ a: [Array(60).fill(0.1)] }));
    localStorage.setItem('sv_words', JSON.stringify({ ia: { w: 'IA', n: 3 } }));
    localStorage.setItem('sv_ctx', JSON.stringify({ bi: { 'je\tvoudrais': 2 }, uni: { voudrais: 2 } }));
  });
  await p1.reload(); await ready(p1);
  await p1.evaluate(() => __sv.vocab().push({ id: 'x1', text: 'Bonjour', samples: [], raw: [], auto: [] }));
  const dl = p1.waitForEvent('download'); await p1.evaluate(() => document.getElementById('exportV').click());
  const file = await (await dl).path(); const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  // téléphone 2 : sait déjà d'autres choses
  const c2 = await b.newContext({ serviceWorkers: 'block' }); const p2 = await c2.newPage(); const errs = []; p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(BASE); await ready(p2);
  await p2.evaluate(() => {
    localStorage.setItem('sv_words', JSON.stringify({ ia: { w: 'IA', n: 1 }, pizza: { w: 'pizza', n: 2 } }));
    localStorage.setItem('sv_ctx', JSON.stringify({ bi: { 'je\tvoudrais': 1 }, uni: { voudrais: 1 } }));
  });
  await p2.reload(); await ready(p2);
  await p2.setInputFiles('#importV', file);
  await p2.waitForEvent('load', { timeout: 15000 }); await ready(p2); // rechargement après fusion
  const r = await p2.evaluate(() => ({ letters: JSON.parse(localStorage.getItem('sv_letters') || '{}'), words: JSON.parse(localStorage.getItem('sv_words') || '{}'), ctx: JSON.parse(localStorage.getItem('sv_ctx') || '{}'), vocab: __sv.vocab().map(v => v.text) }));
  const res = { exportV: data.v, exportExtra: Object.keys(data.extra || {}), lettreA: r.letters.a?.length, ia: r.words.ia?.n, pizza: r.words.pizza?.n, jeVoudrais: r.ctx.bi?.['je\tvoudrais'], vocab: r.vocab, errs };
  console.log(JSON.stringify(res));
  const ok = data.v === 2 && res.exportExtra.length === 3 && res.lettreA === 1 && res.ia === 4 && res.pizza === 2 && res.jeVoudrais === 3 && res.vocab.includes('Bonjour') && !errs.length;
  console.log(ok ? 'export complet : OK' : 'export complet : ÉCHEC');
  await b.close();
})();
