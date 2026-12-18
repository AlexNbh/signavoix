import fs from 'node:fs';
globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
globalThis.fetch = async u => ({ ok: true, text: async () => fs.readFileSync(new URL('../' + u, import.meta.url), 'utf8') });
const { loadWords } = await import('../words.js');
const W = await loadWords();
// lettre vue : sûre (0.85) ou hésitante (0.55, avec une 2e lettre possible)
const L = (s) => [...s].map(c => c === c.toUpperCase() && c !== c.toLowerCase() ? { letter: c.toLowerCase(), p: { [c.toLowerCase()]: 0.55 } } : { letter: c, p: { [c]: 0.88 } });
const alt = (o, c, q) => (o.p[c] = q, o);
const cases = [
  ['iZa', 'IZA : Z hésitant (lettre de passage)'], ['iza', 'IZA : Z net'], ['bonjur', 'bonjur (O manquant)'], ['bonjoir', 'bonjoir (U vu comme I)'],
  ['mrci', 'mrci'], ['ele', 'ele (L doublé vu une fois)'], ['salut', 'salut juste'], ['alex', 'alex (prénom connu)'], ['karim', 'karim'], ['xqzw', 'xqzw (charabia)'],
  ['merxi', 'merxi'], ['pharmacei', 'pharmacei'], ['ete', 'ete -> été'], ['aujourdhui', 'aujourdhui']
];
for (const [s, name] of cases) { const t0 = performance.now(); const r = W.decode(L(s)); console.log(name.padEnd(32), '→', r.map(x => `${x.w}${x.literal ? '*' : ''} ${x.cost.toFixed(1)}`).join(' | '), `(${(performance.now() - t0).toFixed(0)} ms)`); }
// avec l'avis du modèle : le U de « bonjoir » avait aussi U à 0.3
const o = L('bonjoir'); alt(o[5], 'u', 0.3); console.log('bonjoir avec U possible →', W.decode(o).map(x => x.w).join(' | '));
for (const s of ['bo', 'bonj', 'merc', 'pha', 'au']) console.log('complétion', s.padEnd(6), '→', W.complete(L(s)).map(x => x.w).join(' | '));
W.learn('IA', 2); console.log('après avoir appris « IA » : iza →', W.decode(L('iza')).map(x => x.w).join(' | '));
