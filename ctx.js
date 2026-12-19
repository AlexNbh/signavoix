import { ls } from './store.js';
// Contexte : l'app retient quels mots la personne enchaîne (« je » -> « voudrais » -> « un rendez-vous »).
// Sert à deux choses, tout reste sur le téléphone :
//  - départager deux signes proches selon le mot d'avant (après « je », « voudrais » plutôt que « voiture »),
//  - proposer le mot suivant probable, qu'un toucher fait dire (plus rapide que signer).
const LOCAL = 'sv_ctx';
const k = w => String(w).toLowerCase().trim();

export function loadContext() {
  let d = { bi: {}, uni: {} }; try { d = JSON.parse(ls.getItem(LOCAL)) || d; } catch {}
  let dirty = 0;
  const save = () => { if (++dirty % 3 === 0) flush(); };
  const flush = () => {
    // borne la taille : on oublie les enchaînements rares quand il y en a trop
    const keys = Object.keys(d.bi); if (keys.length > 3000) for (const x of keys) if (d.bi[x] < 2) delete d.bi[x];
    ls.setItem(LOCAL, JSON.stringify(d));
  };
  return {
    // un mot vient d'être dit (prev = mot d'avant dans la phrase, ou null en début de phrase)
    add(prev, w) {
      const a = prev ? k(prev) : '^', b = k(w); if (!b) return;
      d.bi[a + '\t' + b] = (d.bi[a + '\t' + b] || 0) + 1; d.uni[b] = (d.uni[b] || 0) + 1; save();
    },
    // nombre de fois où w a suivi prev
    count: (prev, w) => d.bi[(prev ? k(prev) : '^') + '\t' + k(w)] || 0,
    // les mots qui suivent le plus souvent prev (au moins 2 fois)
    next(prev, n = 3, texts = new Map()) {
      const a = (prev ? k(prev) : '^') + '\t';
      return Object.entries(d.bi).filter(([x, c]) => x.startsWith(a) && c >= 2).sort((x, y) => y[1] - x[1]).slice(0, n)
        .map(([x]) => texts.get(x.slice(a.length)) || x.slice(a.length));
    },
    flush, clear() { d = { bi: {}, uni: {} }; flush(); }
  };
}
