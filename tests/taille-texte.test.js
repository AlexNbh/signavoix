// Taille du texte de l'interlocuteur : réglable, appliquée et gardée après rechargement.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async () => { await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 }); };
  const size = () => p.evaluate(() => getComputedStyle(document.getElementById('heard')).fontSize);
  await go(); const avant = await size();
  await p.evaluate(() => { const r = document.getElementById('textSize'); r.value = 44; r.dispatchEvent(new Event('input')); });
  const apres = await size(); await go(); const recharge = await size();
  console.log({ avant, apres, recharge, errs });
  console.log(avant === '24px' && apres === '44px' && recharge === '44px' && !errs.length ? 'taille du texte : OK' : 'taille du texte : ÉCHEC');
  await b.close();
})();
