// Le conseil « écran allumé » (iPhone sans verrou d'écran) ne doit cacher ni la transcription, ni le texte dit, ni les boutons.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }); const R = [];
  for (const [w, h] of [[390, 844], [375, 667], [844, 390]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', permissions: ['camera'], isMobile: true, hasTouch: true });
    await c.addInitScript(() => Object.defineProperty(navigator, 'wakeLock', { get: () => undefined }));
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    await p.click('#start'); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
    await p.evaluate(() => { document.getElementById('hear').hidden = false; document.getElementById('heard').textContent = 'Bonjour, que puis-je faire pour vous aujourd\'hui ?'; document.getElementById('said').textContent = 'Je voudrais un renseignement'; });
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const t = document.getElementById('awakeTip'); if (t.hidden) return { visible: false };
      const a = t.getBoundingClientRect(), inter = id => { const e = document.getElementById(id); if (!e || e.hidden) return 0; const q = e.getBoundingClientRect();
        return Math.max(0, Math.min(a.right, q.right) - Math.max(a.left, q.left)) * Math.max(0, Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top)); };
      return { visible: true, hear: Math.round(inter('hear')), said: Math.round(inter('said')), dock: Math.round(inter('dock')), status: Math.round(inter('status')) };
    });
    R.push([`${w}×${h}`, r, errs]); await c.close();
  }
  console.log(JSON.stringify(R));
  console.log(R.every(([, r, e]) => r.visible && !r.hear && !r.said && !r.dock && !r.status && !e.length) ? 'conseil écran : OK' : 'conseil écran : ÉCHEC');
  await b.close();
})();
