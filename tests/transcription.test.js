// Transcription de l'interlocuteur : pas de doublons (comportements connus de Chrome Android),
// texte gardé d'une session à l'autre, message clair sans réseau.
const { chromium } = require('playwright');
const R = (t, fin, c = 0.9) => ({ t, fin, c });
const CAS = {
  // resultIndex = premier résultat qui a changé (comme Chrome ordinateur) ; 0 pour les cas Android rapportés.
  'ordinaire': { attendu: 'bonjour comment ça va', idx: [0, 0, 1, 1], ev: [[R('bonjour', false)], [R('bonjour', true)], [R('bonjour', true), R('comment ça', false)], [R('bonjour', true), R('comment ça va', true)]] },
  'Android : phrase rendue deux fois': { attendu: 'bonjour', ev: [[R('bonjour', true, 0)], [R('bonjour', true, 0), R('bonjour', true, 0.92)]] },
  'Android : résultats cumulés': { attendu: 'bonjour comment ça va', ev: [[R('bonjour', true)], [R('bonjour', true), R('bonjour comment ça va', true)]] },
  'deux « oui » distincts': { attendu: 'oui oui', idx: [0, 1], ev: [[R('oui', true)], [R('oui', true), R('oui', true)]] },
  // onstart qui arrive après les premiers résultats (machine chargée) : la phrase ne doit pas être doublée.
  'onstart en retard': { attendu: 'bonjour', retard: 300, ev: [[R('bonjour', true, 0)], 'attente', [R('bonjour', true, 0), R('bonjour', true, 0.92)]] },
  'relance après un silence': { attendu: 'bonjour au revoir', ev: [[R('bonjour', true)], 'restart', [R('au revoir', true)]] }
};
(async () => {
  const b = await chromium.launch(); const out = {}; let ok = 0;
  for (const [nom, c] of [...Object.entries(CAS), ['sans réseau', { net: true }]]) {
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(retard => {
      window.__starts = 0;
      class FakeSR { constructor() { window.__rec = this; } start() { __starts++; setTimeout(() => this.onstart?.(), retard); } stop() { this.onend?.(); } abort() { this.onend?.(); } }
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    }, c.retard || 5);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.BASE || 'http://localhost:8765/') + 'index.html'); await p.waitForFunction(() => window.__sv, null, { timeout: 60000 });
    await p.evaluate(() => document.getElementById('btnListen').click()); await p.waitForTimeout(c.retard ? 0 : 100);
    let got;
    if (c.net) {
      await p.evaluate(() => { __rec.onerror({ error: 'network' }); __rec.onend(); });
      await p.waitForTimeout(1500);
      got = { message: await p.isVisible('#heard .neterr'), relances: await p.evaluate(() => __starts) };
      const bon = got.message && got.relances === 1; ok += bon; out[nom] = { ...got, bon, errs };
    } else {
      for (const [k, e] of c.ev.entries()) {
        if (e === 'attente') { await p.waitForTimeout(500); continue; }
        if (e === 'restart') { await p.evaluate(() => __rec.onend()); await p.waitForTimeout(400); continue; }
        await p.evaluate(list => __rec.onresult({ resultIndex: list.i, results: list.e.map(x => Object.assign([{ transcript: x.t, confidence: x.c }], { isFinal: x.fin })) }), { e, i: c.idx?.[k] || 0 });
      }
      got = (await p.textContent('#heard')).replace(/\s+/g, ' ').trim();
      const bon = got === c.attendu; ok += bon; out[nom] = { obtenu: got, attendu: c.attendu, bon, errs };
    }
    await ctx.close();
  }
  console.log(out);
  const n = Object.keys(CAS).length + 1;
  console.log(ok === n && !Object.values(out).some(x => x.errs.length) ? `transcription : OK (${ok}/${n})` : `transcription : ÉCHEC (${ok}/${n})`);
  await b.close();
})();
