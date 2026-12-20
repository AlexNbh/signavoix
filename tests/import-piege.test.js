// Un fichier de sauvegarde reçu de quelqu'un d'autre ne doit ni exécuter de code, ni casser l'app.
// Fichier piégé (balises HTML dans les textes) et abîmé (types inattendus) : les éléments valides (« Café ») sont quand même importés.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const X = '<img src=x onerror="window.__pwn=1">';
const piege = { v: 2, vocab: [{ text: X, samples: [], raw: [] }, { text: 42 }, null, { samples: 'x' }, { text: 'Café', samples: [[1, 2]], raw: ['zz'] }],
  extra: { sv_letters: { [X]: [[...Array(60).fill(0)]], a: 'pas un tableau' }, sv_words: { [X]: { w: X, n: 'beaucoup' }, ok: null }, sv_ctx: { bi: { [X + '\t' + X]: 5 }, uni: { [X]: 5 } }, sv_typed: [{ t: X, n: 2, d: Date.now() }, { t: 7 }, 'x'] } };
(async () => {
  const file = path.join(os.tmpdir(), 'sv-piege.json'); fs.writeFileSync(file, JSON.stringify(piege));
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, cancel() {}, resume() {}, speak(u) { u.onstart?.(); u.onend?.(); } } }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const BASE = (process.env.BASE || 'http://localhost:8765/') + 'index.html';
  await p.goto(BASE); await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 60000 });
  await p.setInputFiles('#importV', file);
  await p.waitForEvent('load', { timeout: 8000 }).catch(() => {}); await p.waitForSelector('#quickNoCam', { state: 'visible', timeout: 60000 });
  // parcourir les écrans qui affichent ces données
  await p.click('#quickNoCam'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelectorAll('[data-close]').forEach(x => x.offsetParent && x.click()); });
  await p.evaluate(() => { document.getElementById('welcome').hidden = true; document.getElementById('btnLearn').click(); });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ pwn: window.__pwn === 1, imgInjectees: document.querySelectorAll('img[src="x"]').length, vocab: __sv.vocab().map(v => typeof v.text), cafe: __sv.vocab().some(v => v.text === 'Café'), lettres: Object.keys(JSON.parse(localStorage.getItem('sv_letters') || '{}')), demarre: !!window.__sv }));
  console.log({ ...r, errs });
  const ok = !r.pwn && !r.imgInjectees && r.demarre && r.vocab.every(t => t === 'string') && r.cafe && !r.lettres.some(l => l.length > 1) && !errs.length;
  console.log(ok ? 'import piégé : OK' : 'import piégé : ÉCHEC');
  await b.close();
})();
