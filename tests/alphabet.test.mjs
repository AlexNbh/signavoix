import fs from 'node:fs';
globalThis.localStorage = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } };
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL('../' + u, import.meta.url))) });
const { loadSpeller } = await import('../spell.js');
const sp = await loadSpeller();
const model = JSON.parse(fs.readFileSync(new URL('../models/letters.json', import.meta.url)));
// une main « typique » par lettre : on part de la moyenne et on monte la probabilité de la lettre
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const toHand = (x, cx = 0.5, cy = 0.6, size = 0.12) => [{ x: cx, y: cy, z: 0 }].concat(Array.from({ length: 20 }, (_, i) => ({ x: cx + x[i * 3] * size, y: cy + x[i * 3 + 1] * size, z: x[i * 3 + 2] * size })));
const jit = (x, a) => x.map(v => v + (rnd() - 0.5) * a);
const proto = {};
for (const [li, l] of model.letters.entries()) {
  let x = model.mean.slice(), best = sp.predict(sp.features(toHand(x), 1))[li];
  for (let it = 0; it < 4000 && best < 0.9; it++) {
    const y = x.map((v, i) => v + (rnd() - 0.5) * model.scale[i] * 0.3); let p = 1; for (let r = 0; r < 3; r++) p = Math.min(p, sp.predict(sp.features(toHand(jit(y, 0.05)), 1))[li]);
    if (p > best) { best = p; x = y; }
  }
  proto[l] = x;
}
globalThis.DBG = 0;
function spell(word, { noise = 0.06, holdMs = 500, fps = 30 } = {}) {
  sp.reset(); const out = []; let t = 1e4, cx = 0.5; const dt = 1000 / fps;
  for (let k = 0; k < word.length; k++) {
    const l = word[k];
    if (k && word[k - 1] === l) for (let i = 0; i < 6; i++) { cx += 0.025; sp.update(toHand(jit(proto[l], noise), cx), 1, t += dt); } // petit déplacement pour la lettre doublée
    else for (let i = 0; i < 4; i++) sp.update(toHand(jit(proto[l], noise * 2), cx), 1, t += dt); // transition
    for (let i = 0; i < holdMs / dt; i++) { const r = sp.update(toHand(jit(proto[l], noise), cx), 1, t += dt); if (r) out.push(r.letter); }
  }
  return out.join('');
}
for (const w of ['bonjour', 'elle', 'anne', 'marc', 'sophie', 'alexandre'])
  for (const fps of [30, 60]) console.log(w.padEnd(10), fps + ' im/s ->', spell(w, { fps }));
console.log('rapide 300ms:', spell('alexandre', { holdMs: 300 }), spell('anne', { holdMs: 300 }), 'bruit fort:', spell('bonjour', { noise: 0.15 }), '| tenue courte 250 ms:', spell('bonjour', { holdMs: 250 }));
for (const l of ['a', 'm', 'n']) { const c = {}; for (let i = 0; i < 200; i++) { const p = sp.predict(sp.features(toHand(jit(proto[l], 0.06)), 1)); const k = p.indexOf(Math.max(...p)); c[model.letters[k]] = (c[model.letters[k]] || 0) + 1; } console.log(l, JSON.stringify(c)); }
