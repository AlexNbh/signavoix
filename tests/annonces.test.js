// Lecteurs d'écran et plages braille (personnes sourdaveugles) : seules les phrases nouvelles et
// définitives de l'interlocuteur sont annoncées, pas toute la conversation à chaque mot.
// Mesure : nombre de caractères « annoncés » (texte ajouté dans une zone aria-live) pour une conversation.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    class FakeSR { constructor() { window.__rec = this; } start() { setTimeout(() => this.onstart?.(), 5); } stop() { this.onend?.(); } abort() { this.onend?.(); } }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    window.__annonce = [];
    // ce qu'un lecteur d'écran lirait : le texte ajouté ou changé dans toute zone aria-live (sa région entière si aria-atomic)
    new MutationObserver(ms => { for (const m of ms) { const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; const live = el?.closest?.('[aria-live]:not([aria-live=off])');
      if (!live || live.closest('[hidden]')) continue;
      const t = m.type === 'characterData' ? m.target.data : [...m.addedNodes].map(n => n.textContent).join(' ');
      if (t.trim()) __annonce.push(t.trim()); } }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.evaluate(() => document.getElementById('btnListen').click()); await p.waitForTimeout(100);
  await p.evaluate(() => { __annonce.length = 0; });
  // Deux phrases, dites mot à mot (résultats provisoires puis définitifs), comme Chrome.
  const phrases = ['bonjour madame', 'votre ordonnance est prête', 'cela fait douze euros', 'vous voulez un sac'];
  await p.evaluate(phrases => {
    const R = (t, fin) => Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: fin });
    const done = [];
    for (const ph of phrases) {
      const w = ph.split(' ');
      for (let i = 1; i <= w.length; i++) __rec.onresult({ resultIndex: done.length, results: [...done.map(t => R(t, true)), R(w.slice(0, i).join(' '), false)] });
      done.push(ph); __rec.onresult({ resultIndex: done.length - 1, results: done.map(t => R(t, true)) });
    }
  }, phrases);
  await p.waitForTimeout(200);
  const a = await p.evaluate(() => __annonce.slice());
  const chars = a.join(' ').length, utile = phrases.join(' ').length;
  const texte = await p.evaluate(() => document.getElementById('heard').textContent.replace(/\s+/g, ' ').trim());
  const ok = texte === phrases.join(' ') && chars <= utile * 1.2 && phrases.every(ph => a.some(x => x.includes(ph))) && !errs.length;
  console.log(`annonces : ${a.length}, ${chars} caractères lus pour ${utile} de texte utile (×${(chars / utile).toFixed(1)})`);
  console.log(`dernières annonces : ${a.slice(-3).map(x => '« ' + x.slice(0, 60) + ' »').join(' ; ')}`);
  console.log({ texte, errs });
  console.log(ok ? 'annonces aux lecteurs d\'écran : OK' : 'annonces aux lecteurs d\'écran : ÉCHEC');
  await b.close();
})();
