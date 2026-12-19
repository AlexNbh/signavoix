// Safari « Bloquer tous les cookies » (ou certains modes privés) : lire localStorage lève une erreur.
// L'app doit quand même démarrer et reconnaître ; les réglages ne sont simplement pas gardés.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
  let started = true;
  try { await p.click('#start', { timeout: 20000 }); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 }); } catch { started = false; }
  const r = started ? await p.evaluate(() => ({ base: !!document.getElementById('baseInfo') && __sv.vocab().length >= 0, msg: document.getElementById('loadMsg').textContent })) : {};
  console.log({ demarre: started, ...r, errs: errs.slice(0, 3) });
  console.log(started && !errs.length ? 'stockage bloqué : OK' : 'stockage bloqué : ÉCHEC');
  await b.close();
})();
