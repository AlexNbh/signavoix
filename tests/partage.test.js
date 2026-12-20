// Partager ses signes : accord obligatoire, ce qui part (points seulement), retrait, et mode « fichier »
// quand la collecte n'est pas ouverte. Le serveur est simulé (aucun envoi réel).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/';
const signes = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/3signes.json')));
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const run = async (ouvert) => {
    const ctxb = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'], acceptDownloads: true, serviceWorkers: 'block' });
    const p = await ctxb.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const sent = [], rpc = [];
    await p.route('**/collecte.json', r => r.fulfill({ json: ouvert ? { ouvert: true, endpoint: 'https://exemple.supabase.co', cle: 'cle-publique', responsable: 'Association test', contact: 'contact@exemple.test', licence: 'CC BY 4.0' } : { ouvert: false } }));
    await p.route('https://exemple.supabase.co/rest/v1/signes', r => { sent.push(...JSON.parse(r.request().postData())); r.fulfill({ status: 201, body: '' }); });
    await p.route('https://exemple.supabase.co/rest/v1/rpc/retirer_mes_signes', r => { rpc.push(JSON.parse(r.request().postData())); r.fulfill({ json: sent.length }); });
    await p.goto(BASE + 'index.html'); await p.click('#start');
    await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
    await p.evaluate(() => document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()));
    // apprend 3 signes à partir de vrais points (vidéos du dictionnaire), 3 fois chacun
    await p.evaluate(async (signes) => {
      const { featuresFromRaw } = await import('./raw.js'); let T = performance.now() + 1e5;
      window.play = raw => { for (const a of raw) { const r = Float32Array.from(a), f = featuresFromRaw(r); f.raw = r; __sv.onFrame(f, true, T += 33); } for (let i = 0; i < 25; i++) __sv.onFrame(null, false, T += 33); };
      window.signes = signes;
    }, signes);
    await p.evaluate(() => { if (document.getElementById('learn').hidden) document.getElementById('btnLearn').click(); });
    for (const s of signes) { await p.fill('#learnText', s.mot); await p.click('#learnGo'); for (let i = 0; i < 3; i++) await p.evaluate(m => play(signes.find(x => x.mot === m).raw), s.mot); }
    await p.click('#learn [data-close]');
    await p.click('#openMenu'); await p.click('#openCollect'); await p.waitForSelector('#collect:not([hidden])');
    const state = await p.textContent('#colState'), list = await p.$$eval('#colList li', l => l.map(x => x.textContent.trim()));
    const sendBefore = await p.evaluate(() => document.getElementById('colSend').disabled);
    let res = { ouvert, state, list, envoiBloqueSansAccord: sendBefore };
    if (ouvert) {
      await p.uncheck('#colList input >> nth=2'); // ne partage pas « oui »
      await p.check('#colAge'); await p.check('#colOk'); await p.click('#colSend');
      await p.waitForFunction(() => /Merci/.test(document.getElementById('colState').textContent));
      res.apresEnvoi = await p.textContent('#colState');
      res.envoyes = sent.length; res.mots = [...new Set(sent.map(x => x.mot))];
      res.champs = Object.keys(sent[0] || {}).sort().join(',');
      res.pointsSeulement = sent.every(x => x.raw.startsWith('r1:') && !/data:image|base64,/.test(JSON.stringify(x)));
      await p.click('#colSend'); await p.waitForTimeout(500); res.renvoiSansDoublon = sent.length;
      await p.click('#colRemove'); await p.click('#colRemove'); await p.waitForTimeout(500);
      res.retrait = rpc.length && rpc[0].p_contrib === sent[0].contrib && !!rpc[0].p_secret; res.apresRetrait = await p.textContent('#colState');
      res.secretJamaisEnvoyeAvecLesSignes = !sent.some(x => 'secret' in x);
    } else {
      res.boutonEnvoyerCache = await p.evaluate(() => document.getElementById('colSend').hidden);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#colFile')]);
      const f = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      res.fichier = `${f.format}, ${f.signes.length} exemples, mots ${[...new Set(f.signes.map(x => x.mot))].join('/')}`;
      await p.screenshot({ path: path.join(__dirname, 'capture-partage.png'), fullPage: true });
    }
    res.erreurs = errs; await ctxb.close(); return res;
  };
  console.log(JSON.stringify(await run(false), null, 1));
  console.log(JSON.stringify(await run(true), null, 1));
  await b.close();
})();
