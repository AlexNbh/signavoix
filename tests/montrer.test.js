// « Montrer en grand » : la dernière phrase en plein écran pour l'interlocuteur (bruit, guichet),
// retournable pour la personne en face. Mesure la taille du texte avant (#said) et après.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const PHRASES = ['Bonjour', "Je voudrais un rendez-vous chez le médecin s'il vous plaît", "Pouvez-vous m'écrire le numéro du quai et l'heure du prochain train pour Lille ? Merci beaucoup"];
(async () => {
  const b = await chromium.launch(); const errs = []; let ok = 0, n = 0;
  for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const c = await b.newContext({ viewport: vp, serviceWorkers: 'block' });
    await c.addInitScript(() => {
      const fake = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { setTimeout(() => u.onend?.(), 20); } };
      Object.defineProperty(window, 'speechSynthesis', { value: fake });
    });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'index.html');
    await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 120000 });
    await p.click('#quickNoCam');
    for (const ph of PHRASES) {
      n++;
      await p.fill('#typeSay', ph); await p.click('#typeGo');
      await p.click('#quickShow');
      const r = await p.evaluate(() => {
        const s = document.getElementById('showTxt'), sp = s.firstChild, box = s.getBoundingClientRect(), t = sp.getBoundingClientRect();
        const said = document.getElementById('said');
        return { avant: parseFloat(getComputedStyle(said).fontSize), apres: parseFloat(s.style.fontSize), dedans: t.top >= box.top - 1 && t.bottom <= box.bottom + 1 && t.left >= box.left - 1 && t.right <= box.right + 1 && sp.scrollWidth <= s.clientWidth, texte: sp.textContent, focus: document.activeElement.id };
      });
      await p.click('#showFlip');
      const flip = await p.evaluate(() => getComputedStyle(document.getElementById('showTxt')).transform !== 'none');
      await p.keyboard.press('Escape');
      const ferme = await p.isHidden('#show');
      const bon = r.dedans && r.texte === ph && r.apres > r.avant && flip && ferme && r.focus === 'showClose'; ok += bon;
      console.log(`${vp.width}×${vp.height} « ${ph.slice(0, 28)}… » : ${r.avant} px → ${r.apres} px, tient dans l'écran ${r.dedans ? 'oui' : 'NON'}, retourné ${flip ? 'oui' : 'non'} ${bon ? '✓' : '✗'}`);
    }
    // Depuis l'écran principal : le bouton ⤢ à côté de la phrase dite.
    await p.click('#quick [data-close]');
    await p.evaluate(() => { const o = document.getElementById('out').closest('section'); o.hidden = false; o.style.display = 'block'; document.getElementById('welcome').style.display = 'none'; });
    await p.click('#btnShow');
    const viaBouton = await p.evaluate(t => !document.getElementById('show').hidden && document.getElementById('showTxt').textContent === t, PHRASES[PHRASES.length - 1]);
    n++; ok += viaBouton; console.log(`${vp.width}×${vp.height} bouton ⤢ de l'écran principal : ${viaBouton ? 'ouvre la phrase ✓' : '✗'}`);
    await c.close();
  }
  console.log({ errs });
  console.log(ok === n && !errs.length ? 'montrer en grand : OK' : `montrer en grand : ÉCHEC (${ok}/${n})`);
  await b.close();
})();
