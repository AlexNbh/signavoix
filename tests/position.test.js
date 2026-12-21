// « Ma position » (phrases d'urgence) : lue seulement sur toucher, affichée en grand pour l'aidant,
// (Téléphone réglé en France : le SMS au 114 n'est proposé qu'en France, voir secours-pays.test.js.)
// ajoutée au SMS au 114 (que la personne envoie elle-même) et jamais envoyée ailleurs par l'appli.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(); const errs = [], pb = [];
  const run = async (perm) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Europe/Paris', locale: 'fr-FR', permissions: perm ? ['geolocation'] : [], geolocation: { latitude: 50.4669, longitude: 4.86746, accuracy: 12.4 } });
    await c.addInitScript(() => {
      window.__said = []; window.__geo = 0;
      const g = navigator.geolocation, f = g.getCurrentPosition.bind(g); g.getCurrentPosition = (...a) => { __geo++; return f(...a); };
      Object.defineProperty(window, 'speechSynthesis', { value: { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { if (u.text.trim()) __said.push(u.text); setTimeout(() => u.onend?.(), 20); } } });
    });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    const ext = []; p.on('request', r => { const u = new URL(r.url()); if (u.origin !== new URL(BASE).origin) ext.push(u.host); });
    await p.goto(BASE + 'index.html?lieu=urgence&ouvrir=phrases');
    await p.waitForSelector('#quick:not([hidden]) #sosPos');
    const avant = await p.evaluate(() => __geo);
    await p.click('#sosPos');
    if (perm) {
      await p.waitForSelector('#show:not([hidden])', { timeout: 10000 }).catch(() => {});
      const r = await p.evaluate(() => ({ show: !document.getElementById('show').hidden && document.getElementById('showTxt').textContent, href: document.getElementById('sms114').getAttribute('href'), said: __said.length, fs: parseFloat(getComputedStyle(document.querySelector('#showTxt span')).fontSize), ls: JSON.stringify(localStorage) }));
      const body = decodeURIComponent((r.href.split('body=')[1] || ''));
      console.log(`autorisée : lue avant toucher ${avant} fois · en grand « ${r.show} » (${Math.round(r.fs)} px) · SMS ${r.href.slice(0, 16)}… « ${body} » · parlé ${r.said} · hôtes externes ${ext.length}`);
      if (avant) pb.push('position lue sans toucher');
      if (!/50\.46690, 4\.86746 \(précision 12 m\)/.test(r.show || '')) pb.push('pas affichée en grand');
      if (!r.href.startsWith('sms:114?&body=') || !body.includes('50.46690, 4.86746')) pb.push('SMS sans la position');
      if (r.said) pb.push('la position a été dite à voix haute');
      if (/50\.466/.test(r.ls)) pb.push('position gardée dans le téléphone');
      if (ext.length) pb.push('requête externe : ' + ext.join(','));
    } else {
      await p.waitForFunction(() => /refusée|introuvable/.test(document.getElementById('sosPos').textContent), null, { timeout: 10000 }).catch(() => {});
      const r = await p.evaluate(() => ({ t: document.getElementById('sosPos').textContent, show: !document.getElementById('show').hidden, href: document.getElementById('sms114').getAttribute('href') }));
      console.log(`refusée : bouton « ${r.t} » · en grand ${r.show} · SMS ${r.href}`);
      if (!/refusée/.test(r.t) || r.show || r.href !== 'sms:114') pb.push('refus mal géré');
    }
    await c.close();
  };
  await run(true); await run(false);
  await b.close();
  console.log({ pb, errs });
  console.log(!pb.length && !errs.length ? 'ma position : OK' : 'ma position : ÉCHEC');
})();
