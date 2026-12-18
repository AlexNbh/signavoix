// Rappel de sauvegarde : affiché à partir de 3 signes jamais exportés, effacé après un export,
// et de retour seulement si des signes ont changé ET que l'export date de plus de 7 jours.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
  await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  const etat = () => p.evaluate(() => { __sv.renderVocab(); const el = document.getElementById('backupInfo'); return { due: __sv.backupState().due, warn: el.classList.contains('warn'), txt: el.textContent }; });
  const add = k => p.evaluate(k => { __sv.vocab().push({ id: 't' + k, text: 'S' + k, samples: [[], []], raw: [null, null], auto: [false, false] }); }, k);
  const r = {};
  await add(1); await add(2); r.deux = await etat();
  await add(3); r.trois = await etat();
  const dl = p.waitForEvent('download'); await p.evaluate(() => document.getElementById('exportV').click()); await dl;
  r.apresExport = await etat();
  await add(4); r.changeRecent = await etat();
  await p.evaluate(() => { const k = 'sv_backup', v = JSON.parse(localStorage.getItem(k)); v.t -= 8 * 864e5; localStorage.setItem(k, JSON.stringify(v)); });
  r.changeVieux = await etat();
  console.log(JSON.stringify(r, null, 1));
  const ok = !r.deux.due && r.trois.due && r.trois.warn && !r.apresExport.due && /aujourd/.test(r.apresExport.txt) && !r.changeRecent.due && r.changeVieux.due && /8 jours/.test(r.changeVieux.txt) && !errs.length;
  console.log(ok ? 'sauvegarde : OK' : 'sauvegarde : ÉCHEC', '| erreurs JS :', errs);
  await b.close();
})();
