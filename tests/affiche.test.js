// Affiche QR à imprimer : l'adresse est aussi écrite en clair, courte, pour les téléphones sans lecteur
// de QR code ; l'affiche tient toujours sur une seule page A4, même avec un long nom de lieu.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'qr.html'); let ok = 0, n = 0;
  for (const [lieu, nom] of [['', ''], ['pharmacie', 'Pharmacie du Centre'], ['urgence', 'Centre hospitalier universitaire Sainte-Marguerite, service des urgences adultes']]) {
    n++;
    await p.selectOption('#lieu', lieu); await p.fill('#nom', nom);
    const r = await p.evaluate(() => ({ court: document.getElementById('urlTxt').textContent, lien: document.getElementById('link').textContent }));
    const attendu = new URL(r.lien); const tape = new URL('https://' + r.court);
    const memeCible = tape.host === attendu.host && attendu.pathname.startsWith(tape.pathname) && tape.search === attendu.search;
    await p.emulateMedia({ media: 'print' });
    const pdf = await p.pdf({ format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    const deborde = await p.evaluate(() => { const po = document.getElementById('poster'); return po.scrollHeight > po.clientHeight + 1; });
    await p.emulateMedia({ media: 'screen' });
    const bon = memeCible && !/^https?:|index\.html/.test(r.court) && r.court.length <= r.lien.length - 18 && pages === 1 && !deborde; ok += bon;
    console.log(`${lieu || 'général'} : « ${r.court} » (${r.court.length} car. au lieu de ${r.lien.length}), ${pages} page(s), débordement ${deborde ? 'OUI' : 'non'} ${bon ? '✓' : '✗'}`);
  }
  console.log({ errs });
  console.log(ok === n && !errs.length ? 'affiche à imprimer : OK' : `affiche à imprimer : ÉCHEC (${ok}/${n})`);
  await b.close();
})();
