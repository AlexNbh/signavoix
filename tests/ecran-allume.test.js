// Écran allumé : le verrou est repris si le système le relâche, et un conseil s'affiche
// (une seule fois) quand il ne peut pas être tenu (iPhone en appli d'écran d'accueil avant iOS 18.4, ou pas d'API).
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
async function run(b, { ua, standalone, noApi, release }) {
  const c = await b.newContext({ serviceWorkers: 'block', userAgent: ua, permissions: ['camera'] });
  await c.addInitScript(({ standalone, noApi }) => {
    window.__req = 0; window.__sentinels = [];
    if (standalone) Object.defineProperty(navigator, 'standalone', { get: () => true });
    if (noApi) { try { delete Navigator.prototype.wakeLock; } catch {} Object.defineProperty(navigator, 'wakeLock', { get: () => undefined }); }
    else Object.defineProperty(navigator, 'wakeLock', { get: () => ({ request: async () => { __req++; const s = new EventTarget(); __sentinels.push(s); return s; } }) });
  }, { standalone, noApi });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.click('#start'); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 90000 }).catch(() => {});
  let apres = null;
  if (release) { await p.evaluate(() => __sentinels.at(-1)?.dispatchEvent(new Event('release'))); await p.waitForTimeout(1500); apres = await p.evaluate(() => __req); }
  const r = { demandes: await p.evaluate(() => __req), apresRelache: apres, conseil: await p.isVisible('#awakeTip'), errs };
  if (r.conseil) { await p.click('#awakeTip button'); await p.reload(); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    await p.click('#start'); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 90000 }).catch(() => {});
    r.conseilApresOK = await p.isVisible('#awakeTip'); }
  await c.close(); return r;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ios17 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const ios18 = ios17.replace('17_5', '18_4').replace('17.5', '18.4');
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const A = await run(b, { ua: android, release: true });
  const B = await run(b, { ua: ios17, standalone: true });
  const C = await run(b, { ua: ios18, standalone: true });
  const D = await run(b, { ua: android, noApi: true });
  console.log({ 'Android, relâché par le système': A, 'iPhone 17.5 écran d\'accueil': B, 'iPhone 18.4 écran d\'accueil': C, 'sans API': D });
  const ok = A.demandes === 2 && !A.conseil && B.conseil && B.demandes === 0 && B.conseilApresOK === false && !C.conseil && C.demandes === 1 && D.conseil
    && ![A, B, C, D].some(x => x.errs.length);
  console.log(ok ? 'écran allumé : OK' : 'écran allumé : ÉCHEC');
  await b.close();
})();
