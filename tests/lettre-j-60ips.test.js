const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ permissions: ['camera'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html' + (process.argv[2] || '')); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()); document.querySelectorAll('.sheet').forEach(s => s.hidden = true);
    window.__said = []; window.__J = +(new URLSearchParams(location.hash.slice(1)).get('J') || 0.05); window.__fixedThresholds = location.hash.includes('fixe'); const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (u.text.trim()) __said.push(u.text); o(u); };
    const R = +(new URLSearchParams(location.hash.slice(1)).get('fps') || 30) / 30; let T = performance.now() + 1e5; const S = (f, pr) => __sv.onFrame(f, pr, T += 33.3 / R);
    const J = window.__J; // tremblement fort : bien au-dessus de l'ancien seuil « immobile » (0,028)
    const jit = f => f.map((x, k) => k < 98 && f[k % 41 === 40 ? 0 : k] !== undefined && k % 41 !== 40 ? x + (Math.random() - .5) * J * 1.7 : x);
    const pose = (kind, u) => { const f = new Float32Array(200); for (let k = 0; k < 41; k++) f[k] = Math.sin((k + 1) * 0.3 + kind * 1.7) * 0.8; f[36] += Math.cos(u * Math.PI * (kind + 1)) * 2.5; f[37] += Math.sin(u * Math.PI * 2) * 2.5; f[40] = 2; return f; };
    window.rest = n => { const f = pose(0, 0); for (let i = 0; i < n * R; i++) S(jit(f), true); };
    window.sign = k => { const n = Math.round(22 * R); for (let i = 0; i < n; i++) S(jit(pose(k, i / (n - 1))), true); const last = pose(k, 1); for (let i = 0; i < 16 * R; i++) S(jit(last), true); };
    window.low = () => { for (let i = 0; i < 20 * R; i++) S(null, false); };
  });
  await p.evaluate(() => { rest(60); sign(0); });
  console.log('vocabulaire vide, après un geste :', await p.textContent('#guessTxt'), '| bouton mis en avant :', await p.evaluate(() => document.getElementById('btnLearn').classList.contains('pulse')));
  for (const [txt, k] of [['Bonjour', 0], ['Merci', 1], ['Au revoir', 2]]) {
    await p.evaluate(() => document.getElementById('btnLearn').click()); await p.fill('#learnText', txt); await p.click('#learnGo');
    for (let i = 0; i < 3; i++) await p.evaluate(k => { rest(10); sign(k); }, k);
    console.log(`apprentissage « ${txt} » : ${await p.evaluate(t => __sv.vocab().find(v => v.text === t)?.samples.length || 0, txt)} exemples captés (mains restées levées, pause seule)`);
    await p.evaluate(() => document.querySelector('#learn [data-close]').click());
  }
  await p.evaluate(() => { window.__segLog = []; __said.length = 0; rest(20); sign(1); sign(0); sign(2); sign(1); low(); });
  console.log('signé en continu (Merci, Bonjour, Au revoir, Merci) → dit :', (await p.evaluate(() => __said)).join(' | '));
  console.log('segments :', JSON.stringify(await p.evaluate(() => __segLog.map(x => ({ ...x, d: x.d?.toFixed(2), conf: x.conf?.toFixed(2) })))));
  console.log('écarts des exemples appris :', JSON.stringify(await p.evaluate(() => __sv.vocab().map(v => v.text + ' ' + v.spread.toFixed(2)))));
  await p.evaluate(() => __sv.settings.diag = true); await p.evaluate(() => { rest(5); });
  console.log('diagnostic :', await p.textContent('#fps'));
  console.log('erreurs JS :', errs); await b.close();
})();
