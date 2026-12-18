// Liste des mots du dictionnaire de LSF française (orthographe exacte, avec accents) et de leurs vidéos.
// Source : lexique-data.js du projet adja2023/French-Sign-Language (LSF_data, licence MIT),
// lu comme simple donnée JSON (aucun code exécuté).
// Usage : node fr_lexique.mjs <lexique-data.js> <sortie.json>
import fs from 'node:fs';
const [, , src, out] = process.argv;
const txt = fs.readFileSync(src, 'utf8'), a = txt.indexOf('{', txt.indexOf('LSF_LEXIQUE')), b = txt.lastIndexOf('}');
const L = JSON.parse(txt.slice(a, b + 1));
const AUTEUR = { jauvert: 'Laura Jauvert', 'education-nationale': 'LSF @ Éducation nationale', elix: 'Elix' };
const mots = L.entrees.filter(e => e.categorie !== 'alphabet' && e.videos?.length).map(e => ({
  id: e.id, mot: e.mot, cat: e.categorie,
  v: e.videos.map(v => v.fichier.replace(/^videos\//, '').replace(/\.webm$/, ''))
}));
fs.writeFileSync(out, JSON.stringify({
  credit: 'Vidéos : LSF_data (licence MIT) — Laura Jauvert, LSF @ Éducation nationale, Elix (Signes de sens).',
  auteurs: AUTEUR, categories: L.categories.filter(c => c.id !== 'alphabet'), mots
}));
console.log(mots.length, 'mots');
