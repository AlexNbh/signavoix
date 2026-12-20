// Après que le téléphone a parlé, l'écoute reprend avec une reconnaissance neuve (sur iPhone, une
// reconnaissance qui a vu jouer du son peut ne plus rien rendre, sans erreur : WebKit 321436).
// Vérifie : nouvelle instance, texte d'avant gardé, et une ancienne instance qui se réveille est ignorée.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__recs = [];
    class FakeSR { constructor() { __recs.push(this); this.starts = 0; } start() { this.starts++; setTimeout(() => this.onstart?.(), 5); } stop() { this.onend?.(); } abort() { setTimeout(() => this.onend?.(), 5); } }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {},
      speak(u) { if (!u.text.trim()) return; setTimeout(() => u.onstart?.(), 20); setTimeout(() => u.onend?.(), 200); } };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.evaluate(() => document.getElementById('btnListen').click()); await p.waitForTimeout(100);
  // (les propriétés ajoutées à un tableau se perdent en passant par evaluate : on construit dans la page)
  await p.evaluate(() => { window.__res = t => ({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: true })] }); });
  const res = r => r;
  await p.evaluate(r => __recs[0].onresult(__res(r)), res('bonjour'));
  await p.evaluate(() => __sv.speak('Je voudrais un café')); await p.waitForTimeout(900);
  const n = await p.evaluate(() => __recs.length);
  await p.evaluate(r => __recs[__recs.length - 1].onresult(__res(r)), res('quel sucre'));
  // l'ancienne instance « se réveille » (résultat tardif, fin) : doit être ignorée
  await p.evaluate(r => { __recs[0].onresult(__res(r)); __recs[0].onend(); }, res('fantôme'));
  await p.waitForTimeout(400);
  const txt = (await p.textContent('#heard')).replace(/\s+/g, ' ').trim();
  const ancienRelance = await p.evaluate(() => __recs[0].starts);
  const ok = n === 2 && txt === 'bonjour quel sucre' && ancienRelance === 1 && !errs.length;
  console.log(`instances : ${n} (attendu 2) ; texte : « ${txt} » ; ancienne instance relancée ${ancienRelance - 1} fois ; erreurs : ${errs.length}`);
  console.log(ok ? 'reprise de l\'écoute après la voix : OK' : 'reprise de l\'écoute après la voix : ÉCHEC');
  await b.close();
})();
