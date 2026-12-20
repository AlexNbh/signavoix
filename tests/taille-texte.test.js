// La transcription de l'interlocuteur suit la taille de texte réglée dans le téléphone
// (iOS Dynamic Type, simulé ici), tant que la personne n'a pas choisi elle-même dans les réglages.
const { chromium } = require('playwright');
const CAS = [
  { nom: 'iPhone, taille normale (17 px)', px: 17, voeu: 24 },
  { nom: 'iPhone, texte plus petit (14 px)', px: 14, voeu: 24 },
  { nom: 'iPhone, texte très grand (23 px)', px: 23, voeu: 32 },
  { nom: 'iPhone, « Texte plus grand » accessibilité max (53 px)', px: 53, voeu: 56 },
  { nom: 'iPhone 53 px mais la personne a choisi 30 px', px: 53, voeu: 30, choisi: 30 },
  { nom: 'Navigateur sans réglage (Chromium)', px: 0, voeu: 24 }
];
(async () => {
  const b = await chromium.launch(); let ok = 0; const errs = [];
  for (const c of CAS) {
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(({ px, choisi }) => {
      if (choisi) localStorage.setItem('sv_settings', JSON.stringify({ textSize: choisi, textSizeSet: true }));
      if (!px) return;
      const sup = CSS.supports.bind(CSS);
      CSS.supports = (a, v) => (a === 'font' && v === '-apple-system-body') || sup(a, v);
      const d = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'font');
      Object.defineProperty(CSSStyleDeclaration.prototype, 'font', { configurable: true, get() { return d.get.call(this); },
        set(v) { if (v === '-apple-system-body') { this.fontSize = px + 'px'; } else d.set.call(this, v); } });
    }, { px: c.px, choisi: c.choisi });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
    await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    const r = await p.evaluate(() => ({ heard: getComputedStyle(document.documentElement).getPropertyValue('--heard').trim(), slider: document.getElementById('textSize').value }));
    const bon = r.heard === c.voeu + 'px' && +r.slider === c.voeu; ok += bon;
    console.log(`${c.nom} : avant 24 px → maintenant ${r.heard} (curseur ${r.slider}) ${bon ? '✓' : '✗'}`);
    await ctx.close();
  }
  console.log({ errs });
  console.log(ok === CAS.length && !errs.length ? 'taille du texte du téléphone : OK' : `taille du texte du téléphone : ÉCHEC (${ok}/${CAS.length})`);
  await b.close();
})();
