// Safari peut oublier l'événement « fin de phrase » (onend) après cancel() : l'écoute de
// l'interlocuteur, mise en pause pendant que le téléphone parle, doit quand même reprendre.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => {
    window.__starts = 0;
    class FakeSR { start() { __starts++; } stop() {} abort() {} }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    // Synthèse factice : parle 600 ms, déclenche onstart mais jamais onend (le bug de WebKit)
    const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() { this.speaking = false; }, resume() {},
      speak(u) { if (u.text.trim()) { this.speaking = true; setTimeout(() => u.onstart?.(), 20); setTimeout(() => { this.speaking = false; }, 600); } } };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
  });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.click('#btnListen'); await p.waitForTimeout(300);
  const s0 = await p.evaluate(() => __starts);
  await p.evaluate(() => document.querySelector('#presets button').click()); // fait parler le téléphone
  await p.waitForTimeout(2500);
  const s1 = await p.evaluate(() => __starts);
  console.log({ avant: s0, apres: s1, errs });
  console.log(s1 > s0 && !errs.length ? 'voix sans fin : OK (l\'écoute reprend)' : 'voix sans fin : ÉCHEC (l\'écoute reste en pause)');
  await b.close();
})();
