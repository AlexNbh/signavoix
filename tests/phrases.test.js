const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ permissions: ['camera'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start'); await p.evaluate(() => window.__autoLog = []);
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.evaluate(() => { document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()); window.__said = []; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (u.text.trim()) __said.push(u.text); o(u); };
    let T = performance.now() + 1e5; const S = (f, pr) => __sv.onFrame(f, pr, T += 33);
    const pose = (kind, u) => { const f = new Float32Array(200); for (let k = 0; k < 41; k++) f[k] = Math.sin((k + 1) * 0.3 + kind * 1.7) * 0.8 + (Math.random() - .5) * .08; f[36] += Math.cos(u * Math.PI * (kind + 1)) * 1.5; f[37] += Math.sin(u * Math.PI * 2) * 1.5; f[40] = 2; return f; };
    // signe, puis PAUSE immobile (mains levées), signe suivant, etc.
    window.flow = (kinds, holdMs) => { for (const k of kinds) { for (let i = 0; i < 22; i++) S(pose(k, i / 21), true); const last = pose(k, 1); for (let i = 0; i < Math.ceil(holdMs / 33); i++) S(last.map(x => x + (Math.random() - .5) * 0.01), true); } for (let i = 0; i < 50; i++) S(null, false); };
    window.__trainLog = [];
    window.learn = k => { for (let i = 0; i < 22; i++) S(pose(k, i / 21), true); for (let i = 0; i < 18; i++) S(null, false); };
  });
  await p.evaluate(() => { if (document.getElementById('learn').hidden) document.getElementById('btnLearn').click(); }); await p.waitForTimeout(300);
  for (const [txt, k] of [['Je', 0], ['voudrais', 1], ['un rendez-vous', 2]]) { await p.fill('#learnText', txt); await p.click('#learnGo'); for (let i = 0; i < 3; i++) await p.evaluate(k => learn(k), k); }
  await p.click('#learn [data-close]'); await p.evaluate(() => __said.length = 0);
  await p.evaluate(() => { window.__segLog = []; flow([0, 1, 2], 450); });
  console.log('segments :', JSON.stringify(await p.evaluate(() => __segLog.map(x => [x.n, x.text, x.ok, x.d?.toFixed(2), x.thr?.toFixed(2)]))));
  console.log('longueurs captées à l apprentissage :', JSON.stringify(await p.evaluate(() => __trainLog)));
  console.log('appris :', JSON.stringify(await p.evaluate(() => __sv.vocab().map(v => [v.text, v.samples.length, v.spread.toFixed(2), v.nearest.toFixed(2)]))));
  await p.waitForTimeout(4500); console.log('appris en route :', JSON.stringify(await p.evaluate(() => __autoLog || []))); console.log('enchaîné (pauses 450 ms) :', (await p.evaluate(() => __said)).join(' | '));
  // mode phrase : une seule prise de parole quand les mains sont baissées
  await p.evaluate(() => { __sv.settings.mode = 'phrase'; __said.length = 0; flow([0, 1, 2], 450); });
  console.log('mode phrase :', JSON.stringify(await p.evaluate(() => __said)));
  console.log('mots proposés ensuite (début de phrase) :', await p.$$eval('#next button', bs => bs.map(b => b.textContent)));
  await p.evaluate(() => __said.length = 0);
  if (await p.isVisible('#next button')) { await p.click('#next button >> nth=0'); console.log('touché →', JSON.stringify(await p.textContent('#phrase')), '| proposé ensuite :', await p.$$eval('#next button', bs => bs.map(b => b.textContent))); }
  console.log('erreurs JS :', errs); await b.close();
})();
