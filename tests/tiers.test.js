// Vie privée : pendant une utilisation complète (accueil, caméra, menus, dictionnaire, phrases), l'app ne contacte
// aucun autre serveur que celui qui l'héberge.
const { chromium } = require('playwright');
(async () => {
  const BASE = (process.env.BASE || 'http://localhost:8765/'), host = new URL(BASE).host;
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const hosts = new Map(); c.on('request', r => { try { const h = new URL(r.url()).host; if (h) hosts.set(h, (hosts.get(h) || 0) + 1); } catch {} });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.click('#start'); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.waitForTimeout(3000);
  for (const id of ['openMenu', 'btnQuick', 'btnLearn']) { await p.evaluate(id => document.getElementById(id).click(), id); await p.waitForTimeout(800); await p.evaluate(() => document.querySelectorAll('[data-close]').forEach(x => x.offsetParent && x.click())); }
  await p.evaluate(() => document.getElementById('btnLearn').click()); await p.click('#dictBox summary'); await p.fill('#dictSearch', 'merci'); await p.click('#dictList button >> nth=0'); await p.waitForTimeout(1500);
  await p.goto(BASE + 'confidentialite.html'); await p.waitForTimeout(1000);
  const autres = [...hosts.keys()].filter(h => h !== host);
  console.log({ serveur: host, requetes: hosts.get(host), autresServeurs: autres, errs });
  console.log(!autres.length && !errs.length ? 'aucun tiers : OK' : 'aucun tiers : ÉCHEC');
  await b.close();
})();
