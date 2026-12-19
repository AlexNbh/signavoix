// Caméra refusée : l'explication (comment autoriser la caméra) doit rester affichée,
// même après la fin du chargement du moteur qui réécrit le message de chargement.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({  });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // refus de la personne, tel que le navigateur le signale
  await c.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('loadMsg').textContent === '', null, { timeout: 120000 }); // moteur chargé
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ msg: document.getElementById('camMsg').textContent, visible: !!document.getElementById('camMsg').offsetParent, bouton: document.getElementById('start').textContent }));
  console.log(r, errs);
  console.log(/refusée/.test(r.msg) && r.visible && r.bouton === 'Réessayer' && !errs.length ? 'caméra refusée : OK' : 'caméra refusée : ÉCHEC');
  await b.close();
})();
