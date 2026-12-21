// Urgence : bloc toujours présent dans les phrases rapides (en bas, ou en tête avec ?lieu=urgence),
// avec le lien SMS vers le 114, et une phrase « 112 » pour la personne entendante.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const look = async q => {
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html' + q); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    await p.evaluate(() => document.getElementById('btnQuick').click());
    return p.evaluate(() => { const h = [...document.querySelectorAll('#quickList h3')].map(x => x.textContent); return { titres: h, sms: !!document.querySelector('#quickList a[href="sms:114"]'), p112: [...document.querySelectorAll('#quickList button')].some(x => /112/.test(x.textContent)) }; });
  };
  const normal = await look(''), urg = await look('?lieu=urgence');
  console.log(JSON.stringify({ normal, urg, errs }));
  const ok = normal.titres.at(-1) === 'Urgence' && urg.titres[0] === 'Urgence' && urg.titres.filter(t => t === 'Urgence').length === 1 && normal.sms && urg.sms && normal.p112 && !errs.length;
  console.log(ok ? 'urgence : OK' : 'urgence : ÉCHEC');
  await b.close();
})();
