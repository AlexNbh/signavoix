// La transcription de l'interlocuteur utilise la région du téléphone (Belgique, Suisse, Canada)
// quand le service la reconnaît ; si le service la refuse, retour au français de France, retenu.
const { chromium } = require('playwright');
const CAS = [
  { nom: 'Belgique', langs: ['fr-BE', 'fr'], voeu: 'fr-BE' },
  { nom: 'Suisse', langs: ['fr-CH'], voeu: 'fr-CH' },
  { nom: 'Québec', langs: ['fr-CA', 'en-CA'], voeu: 'fr-CA' },
  { nom: 'France', langs: ['fr-FR'], voeu: 'fr-FR' },
  { nom: 'Luxembourg (non proposé)', langs: ['fr-LU'], voeu: 'fr-FR' },
  { nom: 'Anglais seulement', langs: ['en-US'], voeu: 'fr-FR' },
  { nom: 'Belgique refusée par le service', langs: ['fr-BE'], voeu: 'fr-FR', refuse: true }
];
(async () => {
  const b = await chromium.launch(); let ok = 0; const errs = [];
  for (const c of CAS) {
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(({ langs, refuse }) => {
      Object.defineProperty(navigator, 'languages', { get: () => langs });
      window.__starts = [];
      class FakeSR { constructor() { window.__rec = this; }
        start() { __starts.push(this.lang); setTimeout(() => { if (refuse && this.lang === 'fr-BE') { this.onerror?.({ error: 'language-not-supported' }); this.onend?.(); } else this.onstart?.(); }, 5); }
        stop() { this.onend?.(); } abort() { this.onend?.(); } }
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    }, { langs: c.langs, refuse: !!c.refuse });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    await p.evaluate(() => document.getElementById('btnListen').click()); await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ lang: __rec.lang, starts: __starts.slice(), refused: localStorage.getItem('sv_recRefused') }));
    let bon = r.lang === c.voeu;
    if (c.refuse) { // rouvrir : ne retente plus la région refusée
      bon = bon && r.starts[0] === 'fr-BE' && r.starts.slice(1).every(l => l === 'fr-FR') && /fr-BE/.test(r.refused || '');
      await p.reload(); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
      await p.evaluate(() => document.getElementById('btnListen').click()); await p.waitForTimeout(300);
      const s2 = await p.evaluate(() => __starts.slice()); bon = bon && s2[0] === 'fr-FR';
      r.starts.push('| après réouverture :', ...s2);
    }
    ok += bon; console.log(`${c.nom} (${c.langs.join(',')}) : avant fr-FR → maintenant ${r.lang}  [${r.starts.join(' ')}] ${bon ? '✓' : '✗'}`);
    await ctx.close();
  }
  console.log({ errs });
  console.log(ok === CAS.length && !errs.length ? 'région de la transcription : OK' : `région de la transcription : ÉCHEC (${ok}/${CAS.length})`);
  await b.close();
})();
