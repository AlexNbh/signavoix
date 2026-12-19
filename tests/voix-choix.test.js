// Voix par défaut : une voix française de la bonne région, naturelle, jamais robotique ni fantaisie.
// Listes de voix imitées (iPhone, Android, Windows/Edge) ; on compare l'ancien choix et le nouveau.
const { chromium } = require('playwright');
const v = (name, lang, localService = true, def = false) => ({ name, lang, localService, default: def, voiceURI: name + lang });
const CAS = [
  { nom: 'iPhone (France)', langs: ['fr-FR'], voeu: /^Thomas/, voix: [
    v('Amélie', 'fr-CA'), v('Thomas', 'fr-FR'), v('Eddy (français (France))', 'fr-FR'), v('Eddy (français (Canada))', 'fr-CA'),
    v('Flo (français (France))', 'fr-FR'), v('Grand-mère (français (France))', 'fr-FR'), v('Jacques', 'fr-FR'),
    v('Rocko (français (France))', 'fr-FR'), v('Samantha', 'en-US', true, true)] },
  { nom: 'iPhone (France), voix Audrey améliorée installée', langs: ['fr-FR'], voeu: /^Audrey/, voix: [
    v('Amélie', 'fr-CA'), v('Thomas', 'fr-FR'), v('Audrey (Enhanced)', 'fr-FR'), v('Eddy (français (France))', 'fr-FR')] },
  { nom: 'Android (France)', langs: ['fr-FR', 'fr'], voeu: /France/, voix: [
    v('Français Belgique', 'fr-BE'), v('Français Canada', 'fr-CA'), v('Français France', 'fr-FR', true, true), v('Français Suisse', 'fr-CH')] },
  { nom: 'Android (Belgique)', langs: ['fr-BE'], voeu: /Belgique/, voix: [
    v('Français Belgique', 'fr-BE'), v('Français Canada', 'fr-CA'), v('Français France', 'fr-FR', true, true)] },
  { nom: 'Edge Windows (hors ligne possible)', langs: ['fr-FR'], voeu: /Hortense|Denise/, voix: [
    v('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', false), v('Microsoft Charline Online (Natural) - French (Belgium)', 'fr-BE', false),
    v('Microsoft Hortense - French (France)', 'fr-FR'), v('Microsoft Claude - French (Canada)', 'fr-CA')] }
];
// Ancien algorithme (avant ce changement), pour la comparaison.
const ancien = l => { const fr = l.filter(x => /^fr/i.test(x.lang)); return (fr.length ? fr : l).slice().sort((a, b) => (b.localService - a.localService) || a.name.localeCompare(b.name))[0].name; };
(async () => {
  const b = await chromium.launch(); let ok = 0; const errs = [];
  for (const c of CAS) {
    const ctx = await b.newContext({ serviceWorkers: 'block', locale: c.langs[0] });
    await ctx.addInitScript(({ voix, langs }) => {
      Object.defineProperty(navigator, 'languages', { get: () => langs });
      speechSynthesis.getVoices = () => voix;
    }, { voix: c.voix, langs: c.langs });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html');
    await p.waitForFunction(() => window.__sv?.voices?.().length, null, { timeout: 60000 });
    const choisi = (await p.evaluate(() => __sv.voices()))[0];
    const bon = c.voeu.test(choisi); ok += bon;
    console.log(`${c.nom} : avant « ${ancien(c.voix)} » → maintenant « ${choisi} » ${bon ? '✓' : '✗'}`);
    await ctx.close();
  }
  console.log({ errs });
  console.log(ok === CAS.length && !errs.length ? 'choix de la voix : OK' : `choix de la voix : ÉCHEC (${ok}/${CAS.length})`);
  await b.close();
})();
