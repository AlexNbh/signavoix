// Pénombre : le message « trop sombre » ne doit jamais apparaître sur des vidéos bien éclairées
// (fonds noirs compris) et doit apparaître quand l'image est très assombrie.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '../videos');
const vids = fs.readdirSync(dir).flatMap(d => fs.readdirSync(path.join(dir, d)).filter((_, i) => i % 40 === 0).slice(0, 8).map(f => `videos/${d}/${f}`));
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
  await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  const r = await p.evaluate(async vids => {
    let t = 0; const out = { normal: [0, 0], x022: [0, 0], x04: [0, 0] };
    const cv = document.createElement('canvas'), cx = cv.getContext('2d');
    for (const src of vids) {
      const v = document.createElement('video'); v.src = src; v.muted = true; await v.play().catch(() => {}); v.pause();
      await new Promise(r => v.readyState >= 2 ? r() : v.onloadeddata = r);
      cv.width = v.videoWidth; cv.height = v.videoHeight;
      for (const s of [0.2, 0.5, 0.8].map(x => x * v.duration)) {
        v.currentTime = s; await new Promise(r => v.onseeked = r);
        // image vraiment prête (sinon, machine chargée : on dessinerait l'image précédente)
        await Promise.race([new Promise(r => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => r()) : r()), new Promise(r => setTimeout(r, 400))]);
        for (const [k, f] of [['normal', 'none'], ['x022', 'brightness(0.22)'], ['x04', 'brightness(0.4)']]) {
          cx.filter = f; cx.drawImage(v, 0, 0); t += 2000; out[k][0] += __sv.tooDark(cv, t) ? 1 : 0; out[k][1]++;
        }
      }
    }
    return out;
  }, vids);
  console.log(JSON.stringify(r), errs);
  const ok = r.normal[0] === 0 && r.x022[0] === r.x022[1] && r.normal[1] >= 30 && !errs.length;
  console.log(ok ? 'lumière : OK' : 'lumière : ÉCHEC');
  await b.close();
})();
