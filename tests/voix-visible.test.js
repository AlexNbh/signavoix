// La personne sourde n'entend pas si la voix est sortie : on le lui montre.
// Synthèse factice : normale, refusée (« not-allowed »), muette (ne démarre jamais), interrompue.
const { chromium } = require('playwright');
async function run(b, mode) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(mode => {
    const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {},
      speak(u) {
        if (!u.text.trim()) return;
        if (mode === 'ok') { this.speaking = true; setTimeout(() => u.onstart?.(), 20); setTimeout(() => { this.speaking = false; u.onend?.(); }, 1500); }
        if (mode === 'refus') setTimeout(() => u.onerror?.({ error: 'not-allowed' }), 20);
        if (mode === 'interrompu') setTimeout(() => u.onerror?.({ error: 'interrupted' }), 20);
        if (mode === 'muet') this.pending = true; // file bloquée, rien ne sort
      } };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
  }, mode);
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.evaluate(() => __sv.speak('Bonjour'));
  await p.waitForTimeout(500);
  const pendant = await p.evaluate(() => document.getElementById('said').classList.contains('speaking'));
  await p.waitForTimeout(3500);
  const r = { mode, pendant, apres: await p.evaluate(() => document.getElementById('said').classList.contains('speaking')),
    alerte: await p.evaluate(() => { const e = document.getElementById('voiceWarn'); return !!e && !e.hidden; }), errs };
  await c.close(); return r;
}
(async () => {
  const b = await chromium.launch(); const R = {};
  for (const m of ['ok', 'refus', 'muet', 'interrompu']) R[m] = await run(b, m);
  console.log(R);
  const ok = R.ok.pendant && !R.ok.apres && !R.ok.alerte && R.refus.alerte && R.muet.alerte && !R.interrompu.alerte
    && !Object.values(R).some(x => x.errs.length);
  console.log(ok ? 'voix visible : OK' : 'voix visible : ÉCHEC');
  await b.close();
})();
