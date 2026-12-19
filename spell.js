import { ls } from './store.js';
// Alphabet LSF (dactylologie) : reconnaissance lettre par lettre, puis le mot épelé est dit à voix haute.
//
// Modèle de lettres : « Open LSF alphabet model » v0.1, Eliott Montagnon et Leonardo (CentraleSupélec),
// https://github.com/CodeEliott/lsf-alphabet — licence Apache 2.0. Fichier models/letters.json et
// fonctions features()/predict() reprises de leur demo.js (93 % de lettres justes sur des signeurs inconnus).
//
// Ce que SignaVoix ajoute autour :
//  - une lettre n'est validée que si la main est TENUE immobile un court instant, avec un avis stable ;
//  - lettre doublée (« ll », « nn ») : il faut un petit rebond ou un déplacement de la main entre les deux ;
//  - J (le I qui trace une courbe) et Z (l'index qui trace un Z) : reconnus au mouvement ;
//  - corrections : toucher une lettre propose les autres lettres probables ; le choix est gardé comme
//    exemple de la main de la personne, et ses exemples comptent ensuite autant que le modèle.

const LOCAL = 'sv_letters'; // exemples personnels : { lettre: [[60 nombres], ...] }

export async function loadSpeller(url = 'models/letters.json') {
  let model;
  try { const r = await fetch(url); if (!r.ok) return null; model = await r.json(); } catch { return null; }
  const L = model.letters;
  let mine = {}; try { mine = JSON.parse(ls.getItem(LOCAL) || '{}'); } catch {}

  function features(hand, aspect, leftHanded = false) {
    const w = hand[0], m = hand[9], sx = leftHanded ? -1 : 1;
    const size = Math.hypot((m.x - w.x) * aspect, m.y - w.y, (m.z - w.z) * aspect) || 1e-6;
    const out = new Array(60);
    for (let i = 1; i < 21; i++) {
      const p = hand[i], o = (i - 1) * 3;
      out[o] = sx * (p.x - w.x) * aspect / size; out[o + 1] = (p.y - w.y) / size; out[o + 2] = (p.z - w.z) * aspect / size;
    }
    return out;
  }
  function predictModel(x) {
    let z = x.map((v, i) => (v - model.mean[i]) / model.scale[i]);
    model.layers.forEach(({ w, b }, n) => {
      z = b.map((bj, j) => { let s = bj; for (let i = 0; i < z.length; i++) s += z[i] * w[i][j]; return s; });
      if (n < model.layers.length - 1) z = z.map(v => Math.max(0, v));
    });
    const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
    return e.map(v => v / sum);
  }
  // Exemples de la personne : plus proche voisin dans l'espace standardisé du modèle.
  const std = x => x.map((v, i) => (v - model.mean[i]) / model.scale[i]);
  function predict(x) {
    const p = predictModel(x), letters = Object.keys(mine).filter(k => mine[k].length);
    if (!letters.length) return p;
    const zx = std(x), d = L.map(() => Infinity);
    for (const k of letters) { const i = L.indexOf(k); for (const e of mine[k]) { const ze = std(e); let s = 0; for (let j = 0; j < 60; j++) s += (zx[j] - ze[j]) ** 2; d[i] = Math.min(d[i], Math.sqrt(s / 60)); } }
    const best = Math.min(...d); if (best > 0.9) return p; // rien de proche dans ses exemples : le modèle seul
    const q = d.map(v => Math.exp(-(((v - best) / 0.12) ** 2)) * (v < Infinity));
    const qs = q.reduce((a, b) => a + b, 0) || 1, wq = Math.max(0, 1 - best / 0.9); // plus c'est proche, plus ça compte
    return p.map((v, i) => v * (1 - wq) + q[i] / qs * wq);
  }
  function teach(letter, x) {
    (mine[letter] ||= []).push(x.map(v => Math.round(v * 1000) / 1000));
    if (mine[letter].length > 6) mine[letter].shift();
    ls.setItem(LOCAL, JSON.stringify(mine));
  }

  // --- suivi en continu ---
  const HOLD = 180, SMOOTH = 6;
  let hist = [], trail = [], last = null, needChange = false, lastSeen = 0, cand = null, candSince = 0, rawCand = null, rawSince = 0;
  function reset() { hist = []; trail = []; last = null; needChange = false; cand = null; rawCand = null; }

  // Appelé à chaque image avec la main qui épelle (ou null). Renvoie { letter, x, top } quand une lettre est validée.
  function update(hand, aspect, t, leftHanded) {
    if (!hand) { if (t - lastSeen > 300) reset(); return null; }
    lastSeen = t;
    const x = features(hand, aspect, leftHanded), p = predict(x);
    hist.push(p); if (hist.length > SMOOTH) hist.shift();
    const avg = L.map((_, i) => hist.reduce((s, q) => s + q[i], 0) / hist.length);
    const size = Math.hypot((hand[9].x - hand[0].x) * aspect, hand[9].y - hand[0].y) || 1e-3;
    trail.push({ t, wx: hand[0].x * aspect, wy: hand[0].y, ix: hand[8].x * aspect, iy: hand[8].y, px: hand[20].x * aspect, py: hand[20].y });
    while (trail.length && t - trail[0].t > 1500) trail.shift();
    let k = 0; for (let i = 1; i < L.length; i++) if (avg[i] > avg[k]) k = i;
    let letter = L[k];
    if (letter !== rawCand) { rawCand = letter; rawSince = t; }
    // étendue du trajet (diagonale du rectangle parcouru), en tailles de main : insensible au tremblement
    const ext = (a, b, from) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, n = 0; for (const q of trail) { if (q.t < from) continue; n++; x0 = Math.min(x0, q[a]); x1 = Math.max(x1, q[a]); y0 = Math.min(y0, q[b]); y1 = Math.max(y1, q[b]); } return n > 2 ? Math.hypot(x1 - x0, y1 - y0) / size : 0; };
    // J et Z se TRACENT, une fois la forme de main prise : on ne mesure que depuis ce moment
    const pinky = ext('px', 'py', rawSince), index = ext('ix', 'iy', rawSince), wristSince = ext('wx', 'wy', rawSince), wrist = ext('wx', 'wy', t - 200);
    const traced = (letter === 'i' || letter === 'j') && pinky > 0.8 ? 'j'
      : (letter === 'z' || letter === 'd' || letter === 'x') && index > 1.2 && wristSince < index * 0.8 ? 'z' : null;
    if (traced) letter = traced;
    // la main se déplace (rebond entre deux lettres, passage d'une lettre à l'autre) : on attend
    if (!traced && wrist > 0.6) { cand = null; if (last) needChange = true; return null; }
    if (letter !== cand) { cand = letter; candSince = t; if (last && letter !== last) needChange = false; }
    const sure = traced || avg[k] > 0.55;
    if (!sure || t - candSince < HOLD) return null;
    if (letter === last && !needChange) return null;
    last = letter; needChange = false; trail = [];
    const top = L.map((l, i) => [l, avg[i]]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([l]) => l);
    // avis du modèle sur cette lettre (sert à retrouver le mot voulu malgré une lettre mal lue)
    const probs = {}; L.forEach((l, i) => { if (avg[i] > 0.01) probs[l] = +avg[i].toFixed(3); });
    if (traced) probs[traced] = Math.max(probs[traced] || 0, 0.8);
    return { letter, x, top, p: probs };
  }
  return { letters: L, update, reset, teach, features, predict, count: () => Object.values(mine).reduce((a, b) => a + b.length, 0) };
}
