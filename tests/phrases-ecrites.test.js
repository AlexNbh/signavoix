// Phrases déjà écrites : une phrase tapée une fois se redit ensuite d'un toucher, même après rechargement ; on peut tout oublier.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { if (u.text.trim()) { __said.push(u.text); u.onstart?.(); u.onend?.(); } } } }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async () => { await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 60000 }); await p.click('#quickNoCam'); };
  await go();
  const phrase = 'Je voudrais un café allongé sans sucre';
  await p.fill('#typeSay', phrase); await p.click('#typeGo');
  await p.fill('#typeSay', 'Merci, bonne journée'); await p.click('#typeGo');
  await go(); // rechargement
  const boutons = await p.$$eval('#quickList button', bs => bs.map(x => x.textContent));
  const tapes = phrase.length, avant = await p.evaluate(() => __said.length);
  await p.click(`#quickList button:text-is("${phrase}")`);
  const dit = await p.evaluate(() => __said.at(-1));
  await p.click('#typedClear');
  const apresOubli = await p.$$eval('#quickList button', bs => bs.some(x => x.textContent === 'Je voudrais un café allongé sans sucre'));
  console.log({ proposees: boutons.slice(0, 3), dit, caracteresEvites: tapes, apresOubli, errs });
  const ok = boutons.includes(phrase) && dit === phrase && !apresOubli && !errs.length;
  console.log(ok ? 'phrases écrites : OK' : 'phrases écrites : ÉCHEC');
  await b.close();
})();
