// Raccourcis de l'icône (appui long sur l'icône installée, Android) : « Urgence » et « Phrases »
// ouvrent directement les phrases, sans passer par l'accueil ; ça marche aussi hors ligne.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/';
(async () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  const sc = m.shortcuts || [], pb = [];
  if (!sc.length || sc.length > 3) pb.push('0 ou plus de 3 raccourcis (Android n\'en montre que 3)');
  for (const s of sc) { if (!s.name || !s.url) pb.push('raccourci incomplet'); if ((s.short_name || '').length > 12) pb.push('nom court trop long : ' + s.short_name);
    if (!new URL(s.url, BASE + 'manifest.webmanifest').href.startsWith(new URL(m.scope, BASE + 'manifest.webmanifest').href)) pb.push('hors du périmètre : ' + s.url); }
  const b = await chromium.launch(); const errs = []; let ok = 0;
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => {
    window.__said = [];
    Object.defineProperty(window, 'speechSynthesis', { value: { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { if (u.text.trim()) __said.push(u.text); setTimeout(() => u.onend?.(), 20); } } });
  });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  // Le service worker (hors ligne) n'est enregistré qu'en https : la partie hors ligne ne tourne que sur le site en ligne.
  const https = BASE.startsWith('https:'), modes = https ? [false, true] : [false];
  await p.goto(BASE + 'index.html');
  if (https) { await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 180000 }).catch(() => {}); if (!(await p.evaluate(() => !!navigator.serviceWorker.controller))) { await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 180000 }); } }
  for (const hors of modes) {
    if (hors) await c.setOffline(true);
    for (const s of sc) {
      const t0 = Date.now();
      await p.goto(new URL(s.url, BASE + 'manifest.webmanifest').href);
      const vu = await p.waitForSelector('#quick:not([hidden]) #quickList button', { timeout: 20000 }).then(() => true).catch(() => false);
      const ms = Date.now() - t0;
      const r = vu ? await p.evaluate(() => ({ h3: document.querySelector('#quickList h3')?.textContent, url: location.search })) : {};
      if (vu) await p.click('#quickList button >> nth=0');
      const dit = vu && await p.waitForFunction(() => __said.length, null, { timeout: 5000 }).then(() => true).catch(() => false);
      const urgOk = !/urgence/.test(s.url) || r.h3 === 'Urgence';
      const bon = vu && dit && urgOk && !/ouvrir/.test(r.url); ok += bon;
      console.log(`${hors ? 'hors ligne' : 'en ligne'} · ${s.short_name} : phrases ouvertes ${vu ? `en ${ms} ms` : 'NON'}, 1er bloc « ${r.h3} », 1er toucher parle ${dit ? 'oui' : 'non'} ${bon ? '✓' : '✗'}`);
      await p.evaluate(() => { __said.length = 0; });
    }
  }
  console.log({ pb, errs });
  console.log(!pb.length && !errs.length && ok === sc.length * modes.length ? 'raccourcis de l\'icône : OK' : `raccourcis de l'icône : ÉCHEC (${ok}/${sc.length * modes.length})`);
  await b.close();
})();
