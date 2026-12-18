// Deux signes presque identiques : même forme de main, même trajet ; seul change l'endroit du visage
// (main sur la bouche ou sur le menton) au DÉBUT du signe. Variabilité réaliste ajoutée.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.evaluate(() => { __sv.stop(); document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()); __sv.settings.useBase = false;
    window.__said = []; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (u.text.trim()) __said.push(u.text); o(u); };
    let T = performance.now() + 1e5; const S = (f, pr) => __sv.onFrame(f, pr, T += 33);
    const R = () => Math.random() - 0.5, LOW = 98 + 72 + 12;
    window.gest = (kind) => {
      const sp = 0.8 + Math.random() * 0.4, n = Math.round(24 / sp), ox = R() * 0.6, oy = R() * 0.6, amp = 1 + R() * 0.4;
      const shape = Array.from({ length: 36 }, (_, k) => Math.sin((k + 1) * 0.7) * 0.8);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), f = new Float32Array(200);
        for (let k = 0; k < 36; k++) f[k] = shape[k] + R() * 0.12;
        // trajet : la main part du visage et avance (identique pour les deux signes)
        f[36] = ox + u * 8 * amp + R() * 0.08; f[37] = oy + 3 * u + (kind ? 0.18 : 0) + R() * 0.1; f[40] = 2;
        f[38] = f[36] * 0.8; f[39] = f[37] + 1.2;
        // contact : au début seulement (u < 0.3), bouche (kind 0) ou menton (kind 1)
        const g = u < 0.3 ? 1 - u / 0.3 : 0;
        f[LOW] = 0*(kind ? 1 : 0) * 1.5 * g + R() * 0.2 * g; 
        // contact repère bouche (index 3) / menton (index 0) de la paume
        f[98 + 12 + 3] = kind ? 0.6 * g : 2 * g; f[98 + 12 + 0] = kind ? 2 * g : 0.6 * g;
        S(f, true);
      }
      for (let i = 0; i < 14; i++) S(null, false);
    };
  });
  await p.evaluate(() => { if (document.getElementById('learn').hidden) document.getElementById('btnLearn').click(); });
  await p.waitForTimeout(300);
  for (const [txt, k] of [['Bonjour', 0], ['Merci', 1]]) { await p.fill('#learnText', txt); await p.click('#learnGo'); for (let i = 0; i < 3; i++) await p.evaluate(k => gest(k), k); }
  console.log('message après apprentissage :', await p.textContent('#recMsg'));
  await p.click('#learn [data-close]');
  const r = await p.evaluate(() => { const out = { ok: 0, faux: 0, rien: 0 }; for (let i = 0; i < 40; i++) { const k = i % 2, before = __said.length; gest(k); const s = __said.slice(before); if (!s.length) out.rien++; else if (s[0] === (k ? 'Merci' : 'Bonjour')) out.ok++; else out.faux++; } return out; });
  console.log('40 essais (20 Bonjour, 20 Merci) :', JSON.stringify(r), '| erreurs JS :', errs);
  await b.close();
})();
