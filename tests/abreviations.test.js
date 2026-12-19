// Abréviations tapées (SMS) : la voix dit « rendez-vous », pas « R D V ». Le texte affiché ne change pas.
// Garde-fous : aucun mot du lexique français (40 000 mots) n'est modifié, hors svp/stp/rdv ; « AVC », « PK » intacts.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const { forSpeech } = await import(path.join(__dirname, '..', 'parle.js'));
  const words = fs.readFileSync(path.join(__dirname, '..', 'models', 'mots_fr.txt'), 'utf8').split('\n').filter(Boolean);
  const changed = words.filter(w => forSpeech(w) !== w);
  const garde = ['J\'ai fait un AVC', 'PK 12', 'dans ds', 'Je vais pr toi'].every(t => forSpeech(t) === t);
  const b = await chromium.launch(); const c = await b.newContext({ serviceWorkers: 'block' });
  await c.addInitScript(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { if (u.text.trim()) { __said.push(u.text); u.onstart?.(); u.onend?.(); } } } }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
  await p.evaluate(() => __sv.speak('Bjr, j\'ai RDV à 14h svp, dsl'));
  const dit = await p.evaluate(() => __said.at(-1)), affiche = await p.textContent('#said');
  console.log({ dit, affiche, motsChanges: changed, gardeFous: garde, errs });
  const ok = dit === "bonjour, j'ai rendez-vous à 14h s'il vous plaît, désolé" && affiche === 'Bjr, j\'ai RDV à 14h svp, dsl'
    && changed.join() === 'svp,stp,rdv' && garde && !errs.length;
  console.log(ok ? 'abréviations : OK' : 'abréviations : ÉCHEC');
  await b.close();
})();
