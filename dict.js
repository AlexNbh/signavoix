// Dictionnaire de LSF FRANÇAISE en vidéo (1 093 mots, LSF_data, licence MIT :
// Laura Jauvert, LSF @ Éducation nationale, Elix). Sert à :
//  - montrer le signe de référence quand on apprend un mot (pour la personne qui aide, ou pour vérifier),
//  - montrer en LSF les mots que l'interlocuteur entend dit à voix haute (mode « Écouter »),
//  - fournir l'orthographe exacte (accents) des mots reconnus.
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export async function loadDict(url = 'models/lsf_fr_mots.json') {
  let d; try { const r = await fetch(url); if (!r.ok) return null; d = await r.json(); } catch { return null; }
  const byKey = new Map();
  for (const m of d.mots) { m.k = norm(m.mot); if (!byKey.has(m.k)) byKey.set(m.k, m); }
  const MAXN = Math.max(...d.mots.map(m => m.k.split(' ').length));
  return {
    ...d, size: d.mots.length,
    find: text => byKey.get(norm(text)) || null,
    search(q, cat, n = 60) {
      const k = norm(q);
      const L = d.mots.filter(m => (!cat || m.cat === cat) && (!k || m.k.includes(k)));
      if (k) L.sort((a, b) => (b.k.startsWith(k) - a.k.startsWith(k)) || a.k.length - b.k.length);
      return L.slice(0, n);
    },
    url: v => `videos/${v}.mp4`,
    author: v => d.auteurs[v.split('/')[0]] || '',
    // découpe une phrase entendue en morceaux, en reconnaissant les expressions les plus longues d'abord
    // (« je n'aime pas » avant « aime ») ; renvoie [{t: texte d'origine, m: mot du dictionnaire | null}]
    tokens(text) {
      const words = String(text).split(/\s+/).filter(Boolean), out = [];
      for (let i = 0; i < words.length;) {
        let hit = null, len = 0;
        for (let n = Math.min(MAXN, words.length - i); n >= 1 && !hit; n--) {
          const m = byKey.get(norm(words.slice(i, i + n).join(' ')));
          if (m && norm(m.mot).length > 1) { hit = m; len = n; }
        }
        if (hit) { out.push({ t: words.slice(i, i + len).join(' '), m: hit }); i += len; }
        else { out.push({ t: words[i], m: null }); i++; }
      }
      return out;
    }
  };
}
