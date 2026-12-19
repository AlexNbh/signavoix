// Accès sûr à localStorage. Sur Safari avec « Bloquer tous les cookies » (et dans certains modes
// privés), le simple fait de lire localStorage lève une erreur : l'app ne démarrait plus du tout.
// Ici, chaque appel est protégé ; si le stockage est inaccessible, on garde les valeurs en mémoire
// le temps de la visite (l'app marche, elle oublie seulement les réglages en partant).
const mem = new Map();
let real = null;
try { real = globalThis.localStorage; real.getItem('sv_reset'); } catch { real = null; }
export const persistent = !!real;
export const ls = {
  getItem(k) { try { if (real) return real.getItem(k); } catch {} return mem.has(k) ? mem.get(k) : null; },
  setItem(k, v) { v = String(v); mem.set(k, v); try { real?.setItem(k, v); } catch (e) { if (e?.name !== 'SecurityError') throw e; } },
  removeItem(k) { mem.delete(k); try { real?.removeItem(k); } catch {} }
};
