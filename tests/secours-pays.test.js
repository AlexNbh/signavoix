// Les secours dépendent du pays : le 114 n'existe qu'en France. En Belgique (LSFB), l'appli 112 BE
// a un chat direct pour les personnes sourdes et le 112 ne reçoit pas les SMS ; au Canada c'est le 911.
// La carte de santé aussi : carte Vitale (France), carte d'identité (Belgique), carte d'assurance maladie (Suisse, Canada).
// Le pays vient du fuseau horaire (un téléphone belge est souvent réglé en français de France).
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const CAS = [
  { tz: 'Europe/Paris', loc: 'fr-FR', att: 'FR' },
  { tz: 'Europe/Brussels', loc: 'fr-FR', att: 'BE' },
  { tz: 'Europe/Brussels', loc: 'nl-BE', att: 'BE' },
  { tz: 'Europe/Zurich', loc: 'fr-CH', att: 'CH' },
  { tz: 'America/Montreal', loc: 'fr-CA', att: 'CA' },
  { tz: 'UTC', loc: 'fr-BE', att: 'BE' },
  { tz: 'UTC', loc: 'fr-FR', att: 'FR' },
];
(async () => {
  const b = await chromium.launch(); const errs = []; let ok = 0;
  for (const k of CAS) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: k.tz, locale: k.loc, permissions: ['geolocation'], geolocation: { latitude: 50.85, longitude: 4.35, accuracy: 20 } });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'index.html?lieu=urgence&ouvrir=phrases');
    await p.waitForSelector('#quick:not([hidden]) #sosPos');
    const r = await p.evaluate(() => { const s = document.querySelector('#quickList .sos'); return { t: s.textContent, sms: !!document.getElementById('sms114'), p1: document.querySelector('#quickList button').textContent }; });
    await p.click('#sosPos'); await p.waitForSelector('#show:not([hidden])', { timeout: 10000 }).catch(() => {});
    const grand = await p.evaluate(() => !document.getElementById('show').hidden);
    const bon = { FR: r.sms && /114/.test(r.t) && /112/.test(r.p1), BE: !r.sms && /112 BE/.test(r.t) && !/au 114/.test(r.t) && /112/.test(r.p1), CH: !r.sms && !/SMS au 114/.test(r.t), CA: !r.sms && /911/.test(r.p1) }[k.att] && grand;
    ok += !!bon;
    console.log(`${k.tz} · ${k.loc} → ${k.att} : SMS 114 ${r.sms ? 'oui' : 'non'} · « ${r.p1} » · position en grand ${grand ? 'oui' : 'non'} ${bon ? '✓' : '✗'}`);
    await p.goto(BASE + 'index.html?lieu=pharmacie&ouvrir=phrases');
    await p.waitForSelector('#quick:not([hidden]) #quickList button');
    const carte = await p.evaluate(() => [...document.querySelectorAll('#quickList button')].map(x => x.textContent).find(t => /^Voici ma carte/.test(t)));
    const cBon = carte === { FR: 'Voici ma carte Vitale', BE: 'Voici ma carte d\'identité', CH: 'Voici ma carte d\'assurance maladie', CA: 'Voici ma carte d\'assurance maladie' }[k.att];
    ok += cBon; console.log(`   pharmacie : « ${carte} » ${cBon ? '✓' : '✗'}`);
    await c.close();
  }
  await b.close();
  console.log({ errs });
  console.log(ok === 2 * CAS.length && !errs.length ? 'secours selon le pays : OK' : `secours selon le pays : ÉCHEC (${ok}/${2 * CAS.length})`);
})();
