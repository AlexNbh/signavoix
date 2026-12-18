// Veille sans mains : moins d'analyses par image de caméra, le buste reste suivi, et
// une main qui apparaît relance la pleine vitesse.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera'], serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.waitForTimeout(4000); // la caméra factice ne montre aucune main : passage en veille après 2 s
  const a = await p.evaluate(() => ({ ...__sv.calls })); await p.waitForTimeout(12000);
  const z = await p.evaluate(() => ({ ...__sv.calls }));
  const n = z.img - a.img, r = { images: n, mains: (z.h - a.h) / n, visage: (z.f - a.f) / n, buste: (z.p - a.p) / n };
  r.analysesParImage = r.mains + r.visage + r.buste; // sans veille : 1 + 0,5 + 0,5 = 2
  console.log(JSON.stringify(r));
  const ok = n > 5 && r.mains < 0.6 && r.visage === 0 && r.buste > 0 && r.analysesParImage < 0.8 && !errs.length;
  console.log(ok ? 'veille : OK' : 'veille : ÉCHEC', '| erreurs JS :', errs);
  await b.close();
})();
