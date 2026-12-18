// Compare deux versions du moteur MediaPipe sur les vidéos du dictionnaire (temps par image, mains trouvées).
// Préparer un dossier servi sur le port 8766 avec : b.html (= mediapipe.html), v010 -> vendor/, v14 -> paquet npm, videos -> videos/.
const { chromium } = require('playwright');
const files = require('fs').readdirSync(require('path').join(__dirname, '../../videos/jauvert')).slice(0, 300).filter((_, i) => i % 15 === 0).map(f => 'jauvert/' + f.replace('.mp4', ''));
(async () => {
  const b = await chromium.launch(); const out = {};
  for (const v of ['v010', 'v14', 'v010', 'v14']) {
    const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:8766/b.html?v=${v}&f=${encodeURIComponent(JSON.stringify(files))}`);
    await p.waitForFunction(() => window.res, null, { timeout: 600000 });
    const r = await p.evaluate(() => window.res); (out[v] ||= []).push(r);
    console.log(v, { images: r.n, main_ms: r.mainMs, buste_ms: r.buste_ms, mainsParImage: r.mainsParImage }, errs);
    await p.close();
  }
  const a = out.v010[0].pts, c = out.v14[0].pts; let same = 0; a.forEach((x, i) => same += x === c[i]); console.log('points identiques image par image :', same + '/' + a.length);
  await b.close();
})();
