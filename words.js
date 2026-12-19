import { ls } from './store.js';
// Mode ABC : retrouver le MOT voulu à partir des lettres vues, comme le correcteur d'un clavier de téléphone.
//
// Les lettres épelées arrivent avec des erreurs typiques :
//  - une lettre de passage s'intercale (I…Z…A : la main passe par une forme proche en allant de I à A),
//  - une lettre est confondue avec une voisine (M/N, U/V, R/U…),
//  - une lettre doublée n'est vue qu'une fois (« ll », « nn »),
//  - une lettre manque.
// On cherche le mot qui explique le mieux les lettres vues ET qui est probable :
//   coût = coût des erreurs (alignement lettre à lettre, avec l'avis du modèle sur chaque lettre)
//        + rareté du mot (fréquence en français parlé)          — ou presque rien pour les mots de la personne.
// Les mots de la personne (prénoms, sigles comme « IA », ses mots à elle) s'apprennent à l'usage.
const LOCAL = 'sv_words';
export const keyOf = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[^a-z]/g, '');

const INS = 2.0, INS_UNSURE = 1.1, DEL = 2.3, DEL_DOUBLE = 0.35, SUB_MAX = 3.0, SWAP = 1.6, EPS = 0.004;
const PRIOR = 0.33, MINE = 2.6, UNKNOWN = 2.2; // UNKNOWN : supplément pour un mot jamais vu (prénom, sigle…)

export async function loadWords(url = 'models/mots_fr.txt') {
  let list = [];
  try { const r = await fetch(url); if (r.ok) list = (await r.text()).split('\n').filter(Boolean); } catch {}
  const entries = list.map((w, i) => ({ w, k: keyOf(w), c: PRIOR * Math.log(i + 2) }));
  const byKey = new Map(entries.map(e => [e.k, e]));
  const maxC = PRIOR * Math.log(list.length + 2);
  let mine = {}; try { mine = JSON.parse(ls.getItem(LOCAL) || '{}'); } catch {}
  const save = () => ls.setItem(LOCAL, JSON.stringify(mine));
  let extra = []; // mots venant d'ailleurs dans l'app (signes appris, phrases rapides)

  // coût d'un mot « a priori » : les mots de la personne passent devant, plus ils servent
  function prior(k) {
    const m = mine[k];
    if (m) return Math.max(0.3, MINE - 0.5 * Math.log(1 + m.n)); // 1 choix explicite ≈ mot courant ; davantage avec l'usage
    const e = byKey.get(k); return e ? e.c : maxC + UNKNOWN;
  }
  // obs : [{ letter, p: {lettre: probabilité} | null }] ; p = null pour une lettre sûre (corrigée à la main)
  function subCost(o, ch) {
    if (o.letter === ch) return 0;
    if (!o.p) return SUB_MAX * 2; // lettre corrigée à la main
    const top = o.p[o.letter] ?? 1, q = o.p[ch] ?? 0;
    return Math.min(SUB_MAX, Math.log((top + EPS) / (q + EPS)));
  }
  const unsure = o => o.p && (o.p[o.letter] ?? 1) < 0.7;
  // alignement : coût d'expliquer les lettres vues par le mot k ; open = le mot peut continuer (complétion)
  function align(obs, k, open = false, cut = Infinity) {
    const n = obs.length, m = k.length, W = m + 1;
    let pp = new Float64Array(W).fill(Infinity), prev = new Float64Array(W), cur = new Float64Array(W);
    for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + (j > 1 && k[j - 1] === k[j - 2] ? DEL_DOUBLE : DEL);
    for (let i = 1; i <= n; i++) {
      const o = obs[i - 1], ins = !o.p ? SUB_MAX * 2 : unsure(o) ? INS_UNSURE : INS; // lettre corrigée à la main : on la garde
      cur[0] = prev[0] + ins; let best = cur[0];
      for (let j = 1; j <= m; j++) {
        const del = j > 1 && k[j - 1] === k[j - 2] ? DEL_DOUBLE : DEL;
        cur[j] = Math.min(prev[j - 1] + subCost(o, k[j - 1]), prev[j] + ins, cur[j - 1] + del);
        // deux lettres inversées (« pharmacei »)
        if (i > 1 && j > 1 && o.letter === k[j - 2] && obs[i - 2].letter === k[j - 1] && k[j - 1] !== k[j - 2]) cur[j] = Math.min(cur[j], pp[j - 2] + SWAP);
        if (cur[j] < best) best = cur[j];
      }
      if (best > cut) return Infinity;
      [pp, prev, cur] = [prev, cur, pp];
    }
    if (!open) return prev[m];
    let b = Infinity; for (let j = Math.max(1, n - 2); j <= m; j++) b = Math.min(b, prev[j]); return b;
  }
  const display = k => mine[k]?.w || byKey.get(k)?.w || k;
  function candidates() {
    const ks = new Set(Object.keys(mine)); for (const w of extra) ks.add(keyOf(w));
    return [...ks].filter(Boolean).map(k => ({ k, c: prior(k) })).concat(entries);
  }

  return {
    size: entries.length, keyOf, mine: () => mine,
    setExtra(words) { extra = words.flatMap(w => String(w).split(/\s+/)).filter(w => keyOf(w).length > 1); },
    // mot fini : les meilleures explications, la lecture littérale toujours incluse
    decode(obs, n = 4) {
      const lit = obs.map(o => o.letter).join('');
      if (obs.length < 2) return [{ k: lit, w: display(lit), cost: 0, literal: true }];
      const litCost = prior(lit); // garder les lettres telles quelles : aucun coût d'erreur, seulement la rareté
      let res = [{ k: lit, cost: litCost }], cut = litCost + 3;
      for (const e of candidates()) {
        if (e.k === lit || Math.abs(e.k.length - obs.length) > Math.max(2, obs.length * 0.5)) continue;
        if (e.c > cut) continue;
        const a = align(obs, e.k, false, cut - e.c); if (a === Infinity) continue;
        const cost = a + e.c; if (cost < cut) res.push({ k: e.k, cost });
      }
      const seen = new Set();
      res = res.sort((a, b) => a.cost - b.cost).filter(r => !seen.has(r.k) && seen.add(r.k)).slice(0, n);
      return res.map(r => ({ ...r, w: display(r.k), literal: r.k === lit }));
    },
    // pendant qu'on épelle : les mots les plus probables qui commencent ainsi (au moins une lettre de plus)
    complete(obs, n = 3) {
      if (obs.length < 2) return [];
      const res = [];
      for (const e of candidates()) {
        if (e.k.length <= obs.length) continue;
        if (e.c > 6.5) continue;
        const a = align(obs, e.k.slice(0, obs.length + 2), true, 2.5); if (a === Infinity) continue;
        res.push({ k: e.k, cost: a * 1.3 + e.c });
      }
      const seen = new Set();
      return res.sort((a, b) => a.cost - b.cost).filter(r => !seen.has(r.k) && seen.add(r.k)).slice(0, n).map(r => ({ ...r, w: display(r.k) }));
    },
    // le mot a été dit et gardé (ou choisi) : il devient un mot de la personne
    learn(word, weight = 1) {
      const k = keyOf(word); if (k.length < 2) return;
      const m = mine[k] || (mine[k] = { w: word, n: 0 });
      m.w = word; m.n += weight; save();
    },
    known: word => byKey.has(keyOf(word)) || !!mine[keyOf(word)],
    forget(word) { delete mine[keyOf(word)]; save(); }
  };
}
