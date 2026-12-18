// Contributions (serveur ou fichiers) -> jeu d'entraînement pour tools/train.py.
//
// Entrées acceptées : export JSON de la table « signes » (tableau de lignes), ou fichiers de contribution
// produits par l'app (bouton « Fichier »). Chaque exemple est en points bruts (raw.js) : on recalcule les
// caractéristiques avec le code ACTUEL de l'app, et on ajoute des variantes (cadrage, taille, inclinaison,
// vitesse) pour que le modèle ne dépende pas du téléphone ni de la façon de le tenir.
// Les mots sont regroupés sans tenir compte des majuscules ni des accents ; un mot n'est gardé que s'il
// vient d'au moins --min-personnes personnes (sinon le modèle apprendrait une personne, pas un signe).
//
// Usage : node collecte_vers_entrainement.mjs <sortie> <fichier.json>... [--aug 4] [--min-personnes 3] [--sans-auto]
// Puis   : python3 tools/train.py <sortie> --out models --name "LSF collective" --lang "LSF (France)"
import fs from 'node:fs';
import { decodeRaw, featuresFromRaw, LAYOUT } from '../raw.js';
import { modelInput, DIM } from '../features.js';

const args = process.argv.slice(2), opt = (k, d) => args.includes(k) ? +args[args.indexOf(k) + 1] : d;
const out = args[0], files = args.slice(1).filter((a, i, A) => a.endsWith('.json') && !['--aug', '--min-personnes'].includes(A[i - 1]));
const AUG = opt('--aug', 4), MINP = opt('--min-personnes', 3), NOAUTO = args.includes('--sans-auto');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const key = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9' -]/g, '').replace(/\s+/g, ' ').trim();

// lecture
const rows = [];
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of Array.isArray(d) ? d : d.signes || []) if (r.raw && r.mot && r.contrib && !(NOAUTO && r.auto)) rows.push(r);
}
const byWord = new Map();
for (const r of rows) { const k = key(r.mot); if (!k) continue; (byWord.get(k) || byWord.set(k, { text: r.mot.trim(), rows: [] }).get(k)).rows.push(r); }
const kept = [...byWord.entries()].filter(([, w]) => new Set(w.rows.map(r => r.contrib)).size >= MINP);
console.log(`${rows.length} exemples, ${byWord.size} mots, ${kept.length} mots gardés (au moins ${MINP} personnes)`);

// variante d'un geste : même transformation pour les mains, le buste et le visage
const { O_H, O_P, O_F, NA, NP } = LAYOUT;
function augment(frames) {
  const ang = (rnd() - 0.5) * 0.3, sc = 0.88 + rnd() * 0.24, dx = (rnd() - 0.5) * 0.12, dy = (rnd() - 0.5) * 0.12;
  const c = Math.cos(ang), s = Math.sin(ang), a = frames[0][0];
  const tf = (x, y) => { const X = (x - 0.5) * a, Y = y - 0.5; return [((c * X - s * Y) * sc) / a + 0.5 + dx, (s * X + c * Y) * sc + 0.5 + dy]; };
  const n = frames.length, k0 = Math.floor(rnd() * n * 0.1), k1 = n - Math.floor(rnd() * n * 0.1), speed = 0.75 + rnd() * 0.5, res = [];
  for (let t = k0; t < k1; t += speed) {
    const r = Float32Array.from(frames[Math.min(n - 1, Math.round(t))]);
    for (let h = 0; h < 2; h++) { const o = O_H + h * 64; if (!r[o]) continue; for (let k = 0; k < 21; k++) { const i = o + 1 + k * 3; [r[i], r[i + 1]] = tf(r[i], r[i + 1]); r[i + 2] *= sc; } }
    if (r[O_P]) for (let k = 0; k < NP; k++) { const i = O_P + 1 + k * 2; [r[i], r[i + 1]] = tf(r[i], r[i + 1]); }
    if (r[O_F]) { for (let k = 0; k < NA; k++) { const i = O_F + 1 + k * 2; const [x, y] = tf(r[i] / a, r[i + 1]); r[i] = x * a; r[i + 1] = y; } r[O_F + 1 + NA * 2] *= sc; }
    res.push(r);
  }
  return res.length >= 4 ? res : frames;
}
const toX = frames => { const seq = frames.map(featuresFromRaw).filter(f => f.slice(0, DIM).some(v => v !== 0)).map(f => f.slice(0, DIM)); return seq.length >= 4 ? modelInput(seq) : null; };

// écriture au format de tools/train.py (X.f32 + meta.json)
const fd = fs.openSync(out + '.X.f32', 'w'), meta = { labels: [], y: [], signers: [], aug: [], D: 0 }, texts = {};
let n = 0, bad = 0;
kept.forEach(([k, w], li) => {
  meta.labels.push(k); texts[k] = w.text;
  for (const r of w.rows) {
    const fr = decodeRaw(r.raw); if (!fr) { bad++; continue; }
    [fr, ...Array.from({ length: AUG }, () => augment(fr))].forEach((v, i) => {
      const x = toX(v); if (!x) { if (!i) bad++; return; }
      meta.D = x.length; fs.writeSync(fd, Buffer.from(x.buffer)); meta.y.push(li); meta.signers.push(r.contrib); meta.aug.push(i ? 1 : 0); n++;
    });
  }
});
fs.closeSync(fd); fs.writeFileSync(out + '.meta.json', JSON.stringify(meta)); fs.writeFileSync(out + '.textes.json', JSON.stringify(texts));
console.log(`${n} exemples écrits (${bad} illisibles), ${meta.labels.length} signes, ${new Set(meta.signers).size} personnes -> ${out}.X.f32 / .meta.json / .textes.json`);
