// Épeler dans l'app : bouton ABC, lettres, mot dit quand la main baisse, correction d'une lettre.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.click('#start');
  await p.waitForFunction(() => document.getElementById('welcome').hidden, null, { timeout: 120000 });
  await p.evaluate(() => { __sv.stop(); document.getElementById('cam').srcObject.getTracks().forEach(t => t.stop()); document.querySelectorAll('.sheet').forEach(s => s.hidden = true);
    window.__said = []; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (u.text.trim()) __said.push(u.text); o(u); }; });
  console.log('bouton ABC visible :', await p.isVisible('#btnSpell'));
  await p.click('#btnSpell');
  console.log('mode épeler :', await p.getAttribute('#btnSpell', 'aria-pressed'), '|', await p.textContent('#spellBox'));
  await p.evaluate(async () => {
    const sp = __sv.speller(), m = await (await fetch('models/letters.json')).json(); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const toHand = (x, cx = 0.5, cy = 0.6, size = 0.12) => [{ x: cx, y: cy, z: 0 }].concat(Array.from({ length: 20 }, (_, i) => ({ x: cx + x[i * 3] * size, y: cy + x[i * 3 + 1] * size, z: x[i * 3 + 2] * size })));
    const jit = (x, a) => x.map(v => v + (rnd() - 0.5) * a), proto = {};
    for (const [li, l] of m.letters.entries()) { let x = m.mean.slice(), best = 0; for (let it = 0; it < 3000 && best < 0.9; it++) { const y = x.map((v, i) => v + (rnd() - 0.5) * m.scale[i] * 0.3); let pr = 1; for (let r = 0; r < 3; r++) pr = Math.min(pr, sp.predict(sp.features(toHand(jit(y, 0.05)), 1))[li]); if (pr > best) { best = pr; x = y; } } proto[l] = x; }
    let T = performance.now() + 1e5;
    window.spellWord = (w) => { for (const l of w) { for (let i = 0; i < 4; i++) __sv.spellFrame([toHand(jit(proto[l], 0.12)), null], 1, T += 33); for (let i = 0; i < 12; i++) __sv.spellFrame([toHand(jit(proto[l], 0.06)), null], 1, T += 33); } };
    window.handsDown = () => { for (let i = 0; i < 40; i++) __sv.spellFrame([null, null], 1, T += 33); };
  });
  await p.evaluate(() => spellWord('marc'));
  console.log('lettres affichées :', await p.$$eval('#spellBox button', bs => bs.map(b => b.textContent).join('')));
  // correction : on touche la 1re lettre, on choisit la 1re alternative
  await p.click('#spellBox button[data-i="0"]');
  const alt = await p.textContent('#choices button[data-l]:not(.no)');
  console.log('propositions :', await p.textContent('#choices'));
  await p.click('#choices button[data-l]:not(.no)');
  console.log('après correction :', await p.$$eval('#spellBox button', bs => bs.map(b => b.textContent).join('')), '| exemples perso :', await p.evaluate(() => __sv.speller().count()));
  await p.evaluate(() => handsDown());
  console.log('dit :', await p.evaluate(() => __said), '| phrase :', await p.textContent('#phrase'));
  // mots avec une erreur : « iza » -> IA, « bonjur » -> bonjour ; puis on choisit les lettres brutes, qui sont retenues
  for (const w of ['iza', 'bonjur', 'mrci']) { await p.evaluate(w => { spellWord(w); handsDown(); }, w); console.log(`épelé ${w} → dit`, await p.evaluate(() => __said.slice(-1)), '| choix :', await p.textContent('#choices')); }
  await p.evaluate(() => spellWord('bonj'));
  console.log('complétion pendant BONJ :', await p.$$eval('#spellBox button.comp', bs => bs.map(b => b.textContent)));
  await p.click('#spellBox button.comp >> nth=0'); console.log('touché →', await p.evaluate(() => __said.slice(-1)));
  await p.evaluate(() => { spellWord('lina'); handsDown(); }); console.log('lina →', await p.evaluate(() => __said.slice(-1)), await p.textContent('#choices'));
  await p.screenshot({ path: 'capture-abc2.png' });
  await p.click('#btnSpell');
  console.log('retour mode signes :', await p.getAttribute('#btnSpell', 'aria-pressed'), '| erreurs JS :', errs);
  await p.screenshot({ path: 'capture-abc.png' });
  await b.close();
})();
