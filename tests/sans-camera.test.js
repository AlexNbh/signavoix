// Parler sans caméra : depuis l'accueil, phrases toutes prêtes et clavier, sans attendre les modèles.
// Cas mesurés : caméra refusée ; réseau lent (1re visite, 18 Mo à télécharger), lien « urgence ».
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
async function run(b, { deny, slow, lieu }) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(deny => {
    window.__said = [];
    const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {},
      speak(u) { if (u.text.trim()) { __said.push([u.text, performance.now()]); setTimeout(() => u.onstart?.(), 10); setTimeout(() => u.onend?.(), 50); } } };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
    if (deny) navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('refus'), { name: 'NotAllowedError' }));
  }, deny);
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (slow) { const s = await c.newCDPSession(p); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.5e6 / 8, uploadThroughput: 5e5 / 8 }); }
  await p.goto(BASE + 'index.html' + (lieu ? '?lieu=' + lieu : ''), { waitUntil: 'commit' });
  await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 120000 }).catch(() => {});
  const has = await p.isVisible('#quickNoCam');
  let t = null, txt = null;
  if (has) {
    await p.click('#quickNoCam');
    await p.click('#quickList button >> nth=0');
    await p.waitForFunction(() => __said.length, null, { timeout: 30000 }).catch(() => {});
    [txt, t] = (await p.evaluate(() => __said[0])) || [null, null];
  }
  const r = { bouton: has, dit: txt, ms: t && Math.round(t), urgenceEnTete: await p.evaluate(() => document.getElementById('quickNoCam')?.classList.contains('sos-btn') ?? false), errs };
  await c.close(); return r;
}
(async () => {
  const b = await chromium.launch();
  const A = await run(b, { deny: true });
  const B = await run(b, { slow: true, lieu: 'urgence' });
  console.log({ 'caméra refusée': A, 'réseau lent, lien urgence': B });
  const ok = A.dit && B.dit && /112/.test(B.dit) && B.urgenceEnTete && B.ms < 15000 && !A.errs.length && !B.errs.length;
  console.log(ok ? 'sans caméra : OK' : 'sans caméra : ÉCHEC');
  await b.close();
})();
