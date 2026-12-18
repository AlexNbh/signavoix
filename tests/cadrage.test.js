// Guide de cadrage : messages selon la position du buste (calcul pur, puis affichage dans l'app).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const pose = (cx, sw, top = 0.3) => { const P = Array.from({ length: 33 }, () => ({ x: cx, y: top + 0.1, z: 0 })); P[0] = { x: cx, y: top, z: 0 }; P[11] = { x: cx + sw / 2, y: top + 0.25, z: 0 }; P[12] = { x: cx - sw / 2, y: top + 0.25, z: 0 }; return P; };
    const hand = [Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 })), null], f = __sv.framing;
    return { bien: f(pose(0.5, 0.4), hand, 0.75), tropPres: f(pose(0.5, 0.85), hand, 0.75), epauleCoupee: f(pose(0.8, 0.5), hand, 0.75), teteCoupee: f(pose(0.5, 0.4, 0.01), hand, 0.75), loin: f(pose(0.5, 0.1), hand, 0.75), sansBusteAvecMain: f(null, hand, 0.75), personne: f(null, [null, null], 0.75) };
  });
  console.log(JSON.stringify(r, null, 1));
  const ok = r.bien === null && r.personne === null && [r.tropPres, r.epauleCoupee, r.teteCoupee, r.loin, r.sansBusteAvecMain].every(Boolean);
  console.log(ok ? 'cadrage : OK' : 'cadrage : ÉCHEC', '| erreurs JS :', errs);
  await b.close();
})();
