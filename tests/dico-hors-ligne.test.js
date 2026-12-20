// Vidéos du dictionnaire hors ligne : un signe déjà regardé se revoit sans réseau ; sinon, message clair.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.evaluate(() => { document.getElementById('welcome').hidden = true; document.getElementById('btnLearn').click(); });
  await p.click('#dictBox summary');
  const voir = async mot => {
    await p.fill('#dictSearch', mot); await p.waitForFunction(m => document.querySelector('#dictList button')?.textContent.toLowerCase().includes(m), mot, { timeout: 5000 }).catch(() => {}); await p.click('#dictList button >> nth=0');
    await p.waitForFunction(() => { const v = document.getElementById('popVid'); return (v.getAttribute('src') && v.readyState >= 2 && v.videoWidth > 0) || /sans réseau/.test(document.getElementById('popCap').textContent); }, null, { timeout: 8000 }).catch(() => {});
    const r = await p.evaluate(() => ({ image: !!document.getElementById('popVid').getAttribute('src') && document.getElementById('popVid').readyState >= 2 && document.getElementById('popVid').videoWidth > 0, message: /sans réseau/.test(document.getElementById('popCap').textContent) }));
    await p.click('#popClose'); return r;
  };
  const enLigne = await voir('aime');
  await c.setOffline(true); await c.route('**/*', r => r.abort('internetdisconnected')); // localhost échappe parfois au mode hors ligne
  const revu = await voir('aime');
  const jamaisVu = await voir('abbaye');
  console.log({ enLigne, horsLigneDejaVu: revu, horsLigneJamaisVu: jamaisVu, errs });
  const ok = enLigne.image && revu.image && !jamaisVu.image && jamaisVu.message && !errs.length;
  console.log(ok ? 'dictionnaire hors ligne : OK' : 'dictionnaire hors ligne : ÉCHEC');
  await b.close();
})();
