const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
  await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  // Coupe la vraie boucle caméra : on injecte nous-mêmes des images
  await p.evaluate(() => { window.__said = []; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (u.text.trim()) __said.push(u.text); o(u); }; });
  await p.evaluate(() => { document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()); });
  // Un geste synthétique : trajectoire propre à chaque signe + bruit, durée variable
  await p.evaluate(() => {
    const DIM = 200; let T = performance.now() + 1e5;
    window.gesture = (kind, { speed = 1, noise = 0.05 } = {}) => {
      const S = __sv.onFrame; const frames = Math.round(22 / speed);
      for (let i = 0; i < frames; i++) {
        const u = i / (frames - 1), f = new Float32Array(DIM);
        for (let k = 0; k < 41; k++) f[k] = Math.sin((k + 1) * 0.3 + kind * 1.7) * 0.8 + (Math.random() - 0.5) * noise;
        // mouvement : la main droite se déplace selon une trajectoire propre au signe
        f[36] += Math.cos(u * Math.PI * (kind + 1)) * 1.5; f[37] += Math.sin(u * Math.PI * (2 - kind * 0.5)) * 1.5 * (kind === 2 ? -1 : 1);
        f[40] = 2; S(f, true, T += 33);
      }
      const last = new Float32Array(DIM);
      for (let i = 0; i < 18; i++) S(null, false, T += 33); // mains baissées
    };
  });
  await p.evaluate(() => { if (document.getElementById('learn').hidden) document.getElementById('btnLearn').click(); }); await p.waitForTimeout(300);
  await p.fill('#learnText', 'Bonjour');
  await p.click('#learnGo');
  for (let i = 0; i < 3; i++) await p.evaluate(() => gesture(0));
  await p.fill('#learnText', 'Merci'); await p.click('#learnGo');
  for (let i = 0; i < 3; i++) await p.evaluate(() => gesture(1, { speed: 0.9 + Math.random() * 0.3 }));
  await p.fill('#learnText', 'Au revoir'); await p.click('#learnGo');
  for (let i = 0; i < 3; i++) await p.evaluate(() => gesture(2));
  console.log('vocab:', await p.evaluate(() => __sv.vocab().map(v => v.text + ':' + v.samples.length + ' spread=' + v.spread.toFixed(2))));
  await p.click('#learn [data-close]');
  await p.evaluate(() => { __said.length = 0; window.__autoLog = []; });
  // utilisation : signes reconnus, gardés (pas effacés) -> deviennent des exemples
  for (const [k, sp] of [[0, 1.35], [1, 0.75], [0, 0.7], [2, 1.3], [1, 1.3]]) { await p.evaluate(([k, sp]) => gesture(k, { speed: sp, noise: 0.13 }), [k, sp]); await p.waitForTimeout(4300); }
  console.log('dit :', (await p.evaluate(() => __said)).join(' | '));
  console.log('appris en utilisant :', await p.evaluate(() => __autoLog));
  console.log('exemples (perso + auto) :', await p.evaluate(() => __sv.vocab().map(v => `${v.text}: ${v.auto.filter(x => !x).length}+${v.auto.filter(Boolean).length}`)));
  // reconnu puis effacé aussitôt : pas appris
  const before = await p.evaluate(() => __sv.vocab().reduce((a, v) => a + v.samples.length, 0));
  await p.evaluate(() => gesture(0, { speed: 1.4, noise: 0.13 })); await p.click('#btnUndo'); await p.waitForTimeout(4300);
  console.log('effacé aussitôt -> exemples', before, '->', await p.evaluate(() => __sv.vocab().reduce((a, v) => a + v.samples.length, 0)), '| journal :', await p.evaluate(() => __autoLog.slice(-1)));
  await p.reload(); await p.click('#start'); await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  console.log('après rechargement :', await p.evaluate(() => __sv.vocab().map(v => `${v.text}: ${v.samples.length} (auto ${v.auto.filter(Boolean).length})`)));
  await p.screenshot({ path: 'capture.png' });
  console.log('erreurs JS :', errs);
  await b.close();
})();
