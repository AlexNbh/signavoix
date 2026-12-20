// Après une interruption (appel, Siri, autre app), iOS met en pause la piste silencieuse qui
// permet à la voix de sortir en mode silencieux, et refuse de la relancer hors d'un geste.
// Vérifie qu'un simple toucher n'importe où sur l'écran la relance (sans relancer « Commencer »).
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => {
    const A = window.Audio; window.__pistes = [];
    window.Audio = function (src) { const a = new A(src); __pistes.push(a); return a; };
    // Comme iOS : play() n'est accepté que pendant un geste de l'utilisateur.
    // (Playwright exécute evaluate() comme un geste : on suit donc nous-mêmes les vrais gestes.)
    let geste = -1e9;
    for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, e => { if (e.isTrusted) geste = performance.now(); }, true);
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { return performance.now() - geste < 1000 ? play.call(this) : Promise.reject(new DOMException('geste requis', 'NotAllowedError')); };
  });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html');
  await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 120000 });
  await p.click('#quickNoCam');
  await p.waitForFunction(() => __pistes[0] && !__pistes[0].paused, null, { timeout: 10000 });
  const res = [];
  for (const [nom, geste] of [['toucher le titre de la feuille', () => p.click('#quick h2', { force: true })], ['touche du clavier', () => p.keyboard.press('Shift')]]) {
    await p.evaluate(() => __pistes[0].pause()); // interruption
    await p.waitForTimeout(1200); // le dernier geste n'est plus « récent »
    // Hors geste (la voix lancée par la reconnaissance) : refusé, comme sur iPhone.
    await p.evaluate(() => __sv.speak('test'));
    await p.waitForTimeout(100);
    const avant = await p.evaluate(() => __pistes[0].paused);
    await geste(); await p.waitForTimeout(200);
    const apres = await p.evaluate(() => __pistes[0].paused);
    res.push(avant && !apres); console.log(`${nom} : piste en pause ${avant ? 'oui' : 'non'} → après le geste ${apres ? 'toujours en pause ✗' : 'relancée ✓'}`);
  }
  console.log({ errs });
  console.log(res.every(Boolean) && !errs.length ? 'reprise du son après interruption : OK' : 'reprise du son après interruption : ÉCHEC');
  await b.close();
})();
