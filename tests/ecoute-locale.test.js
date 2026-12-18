// Transcription sur le téléphone : avec un faux SpeechRecognition (API Chrome 139+),
// l'app propose d'installer le français, puis transcrit en local (processLocally = true).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const run = async (initial) => {
    const c = await b.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.addInitScript(st => {
      window.__st = st; window.__inst = 0;
      class FakeSR { constructor() { window.__rec = this; } start() { this.started = (this.started || 0) + 1; } stop() {} abort() { setTimeout(() => this.onend?.(), 10); } }
      FakeSR.prototype.processLocally = false;
      FakeSR.available = async o => (o.processLocally && o.langs[0] === 'fr-FR') ? window.__st : 'unavailable';
      FakeSR.install = async () => { window.__inst++; window.__st = 'available'; return true; };
      window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    }, initial);
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
    await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
    await p.click('#btnListen'); await p.waitForTimeout(300);
    const s = { avant: await p.evaluate(() => ({ local: !!__rec.processLocally, bouton: !document.getElementById('hearLocal').hidden })) };
    if (s.avant.bouton) { await p.click('#hearLocal'); await p.waitForTimeout(300); }
    s.apres = await p.evaluate(() => ({ local: !!__rec.processLocally, bouton: !document.getElementById('hearLocal').hidden, mode: document.getElementById('hearMode').textContent, inst: __inst, texte: document.getElementById('heard').textContent }));
    s.errs = errs; await c.close(); return s;
  };
  const dl = await run('downloadable'), deja = await run('available'), non = await run('unavailable');
  console.log(JSON.stringify({ dl, deja, non }, null, 1));
  const ok = dl.avant.bouton && !dl.avant.local && dl.apres.local && dl.apres.inst === 1 && !dl.apres.bouton
    && deja.apres.local && !deja.avant.bouton && deja.apres.inst === 0
    && !non.apres.local && !non.avant.bouton && !non.apres.mode
    && dl.apres.texte.includes('écoute') && ![dl, deja, non].some(x => x.errs.length);
  console.log(ok ? 'écoute locale : OK' : 'écoute locale : ÉCHEC');
  await b.close();
})();
