// Calcul des caractéristiques d'un geste, partagé par l'application ET par le script
// d'entraînement (Node) : le modèle voit exactement les mêmes nombres dans les deux cas.
//
// Entrée d'une image : { pose: [33 points {x,y,z}] | null, hands: [[21 points], ...], aspect: largeur/hauteur }
// Les positions sont mesurées par rapport au corps (milieu des épaules, largeur d'épaules),
// pas par rapport au cadre : le cadrage de la caméra ne change donc rien.

export const KP = [4, 8, 12, 16, 20, 2, 5, 9, 13, 17, 6, 10];
export const FACE_DIM = 8;
export const HAND_DIM = KP.length * 3 + 5 + FACE_DIM;
export const DIM = HAND_DIM * 2;
export const N = 28; // longueur d'un geste après rééchantillonnage

// Repère du corps ; si le buste n'est pas visible, on estime un repère à partir de la main.
export function bodyFrame(pose, hands, aspect) {
  if (pose) {
    const ls = pose[11], rs = pose[12], nose = pose[0];
    const ox = (ls.x + rs.x) / 2 * aspect, oy = (ls.y + rs.y) / 2;
    const sw = Math.hypot((ls.x - rs.x) * aspect, ls.y - rs.y);
    // un buste tourné de trois quarts paraît plus étroit : la hauteur nez-épaules, elle, ne change pas
    const neck = Math.hypot(nose.x * aspect - ox, nose.y - oy);
    const s = Math.max(sw, neck * 1.6);
    if (s > 0.02) {
      // Repères du visage, fournis par le squelette (aucun calcul en plus) :
      // 0 nez, 2/5 yeux, 7/8 oreilles, 9/10 coins de la bouche
      const P = i => ({ x: pose[i].x * aspect, y: pose[i].y });
      const eyeL = P(2), eyeR = P(5), mouth = { x: (P(9).x + P(10).x) / 2, y: (P(9).y + P(10).y) / 2 };
      const face = {
        cx: (eyeL.x + eyeR.x) / 2, cy: (eyeL.y + eyeR.y) / 2, fs: s * 0.45, // une « taille de visage » ≈ 0,45 largeur d'épaules
        pts: [P(0), mouth, eyeL, eyeR, P(7), P(8)] // nez, bouche, yeux, oreilles
      };
      return { ox, oy, s, nx: nose.x * aspect, ny: nose.y, real: true, face };
    }
  }
  const h = hands.find(Boolean);
  if (!h) return null;
  const palm = Math.hypot((h[9].x - h[0].x) * aspect, h[9].y - h[0].y) || 0.05;
  const s = palm * 3.3; // une largeur d'épaules ≈ 3,3 paumes
  return { ox: 0.5 * aspect, oy: 0.5 + s * 0.4, s, nx: 0.5 * aspect, ny: 0.5 - s * 0.6, real: false };
}

// Attribue chaque main détectée à « main droite du signeur » (case 0) ou « gauche » (case 1)
// en la rapprochant des poignets du squelette : plus stable que l'étiquette gauche/droite du détecteur.
export function assignHands(pose, hands, labels, aspect) {
  const slots = [null, null];
  if (!hands.length) return slots;
  if (pose) {
    const W = [pose[16], pose[15]]; // poignet droit du signeur, poignet gauche
    const d = (h, w) => Math.hypot((h[0].x - w.x) * aspect, h[0].y - w.y);
    if (hands.length === 1) { slots[d(hands[0], W[0]) <= d(hands[0], W[1]) ? 0 : 1] = hands[0]; }
    else {
      const a = d(hands[0], W[0]) + d(hands[1], W[1]), b = d(hands[0], W[1]) + d(hands[1], W[0]);
      if (a <= b) { slots[0] = hands[0]; slots[1] = hands[1]; } else { slots[0] = hands[1]; slots[1] = hands[0]; }
    }
    return slots;
  }
  // Sans squelette : image non inversée, la main droite du signeur apparaît à gauche de l'image.
  if (hands.length === 2) {
    const [a, b] = hands[0][0].x <= hands[1][0].x ? [hands[0], hands[1]] : [hands[1], hands[0]];
    slots[0] = a; slots[1] = b; return slots;
  }
  const lab = labels?.[0];
  slots[lab === 'Left' ? 1 : 0] = hands[0];
  return slots;
}

// Main au repos (sur les genoux, le long du corps) : traitée comme absente, qu'elle soit
// visible ou hors du cadre. Ainsi un téléphone cadré serré et une vidéo plein buste donnent le même résultat.
export function isResting(L, body) { return body?.real && (L[0].y - body.oy) > body.s * 1.15; }

export function frameFeatures(slots, body, aspect) {
  const f = new Float32Array(DIM);
  if (!body) return f;
  for (let s = 0; s < 2; s++) {
    const L = slots[s]; if (!L || isResting(L, body)) continue;
    const o = s * HAND_DIM, w = L[0], m = L[9];
    const sc = Math.hypot((m.x - w.x) * aspect, m.y - w.y, (m.z - w.z) * aspect) || 1e-3;
    for (let j = 0; j < KP.length; j++) {
      const p = L[KP[j]];
      f[o + j * 3] = (p.x - w.x) * aspect / sc;
      f[o + j * 3 + 1] = (p.y - w.y) / sc;
      f[o + j * 3 + 2] = (p.z - w.z) * aspect / sc * 0.6;
    }
    const k = o + KP.length * 3, wx = w.x * aspect;
    // emplacement : compte beaucoup en langue des signes (près du visage, devant la poitrine…)
    f[k] = (wx - body.ox) / body.s * 2.5; f[k + 1] = (w.y - body.oy) / body.s * 2.5;
    f[k + 2] = (wx - body.nx) / body.s * 2.5; f[k + 3] = (w.y - body.ny) / body.s * 2.5;
    f[k + 4] = 2; // main présente
    // Emplacement par rapport au VISAGE (menton, bouche, joue, front, oreille…) : bout de l'index
    // et centre de la paume, en « tailles de visage », + distance au repère du visage le plus proche.
    const F = body.face; if (!F) continue;
    const c = (v, m) => Math.max(-m, Math.min(m, v));
    [L[8], L[9]].forEach((q, i) => {
      const x = q.x * aspect, y = q.y, o = k + 5 + i * 4;
      f[o] = c((x - F.cx) / F.fs, 4) * 1.5; f[o + 1] = c((y - F.cy) / F.fs, 4) * 1.5;
      let dmin = Infinity, which = 0;
      F.pts.forEach((p, j) => { const d = Math.hypot(x - p.x, y - p.y); if (d < dmin) { dmin = d; which = j; } });
      f[o + 2] = Math.min(dmin / F.fs, 3) * 1.5;        // contact ou presque : valeur proche de 0
      f[o + 3] = dmin / F.fs < 1 ? (which + 1) / 3 : 0;  // quel repère est touché (nez, bouche, œil, oreille)
    });
  }
  return f;
}

// Signeur gaucher : on inverse le geste pour le comparer au modèle appris sur des droitiers.
export function mirrorFrame(f) {
  const g = new Float32Array(DIM);
  for (let s = 0; s < 2; s++) {
    const src = s * HAND_DIM, dst = (1 - s) * HAND_DIM;
    for (let i = 0; i < HAND_DIM; i++) g[dst + i] = f[src + i];
    for (let j = 0; j < KP.length; j++) g[dst + j * 3] = -g[dst + j * 3];
    const k = dst + KP.length * 3; g[k] = -g[k]; g[k + 2] = -g[k + 2];
    g[k + 5] = -g[k + 5]; g[k + 9] = -g[k + 9]; // x par rapport au visage
    // œil/oreille gauche <-> droit : (3 <-> 4) et (5 <-> 6) dans le code du repère touché
    for (const o of [k + 8, k + 12]) { const w = Math.round(g[o] * 3); g[o] = ({ 3: 4, 4: 3, 5: 6, 6: 5 }[w] ?? w) / 3; }
  }
  return g;
}

export function motionOf(a, b) {
  if (!a || !b) return 0; let s = 0;
  for (let i = 0; i < DIM; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s / DIM);
}

export function resample(seq, n = N) {
  const out = [], L = seq.length, D = seq[0].length; // DIM, ou FULL avec le visage détaillé
  for (let i = 0; i < n; i++) {
    const t = L === 1 ? 0 : i * (L - 1) / (n - 1), a = Math.floor(t), b = Math.min(L - 1, a + 1), u = t - a;
    const f = new Float32Array(D);
    for (let k = 0; k < D; k++) f[k] = seq[a][k] * (1 - u) + seq[b][k] * u;
    out.push(f);
  }
  return out;
}

// Sur la durée d'un geste, une main quasi immobile pendant que l'autre bouge ne fait pas
// partie du signe (main posée, main tenant le téléphone…) : on l'efface du geste.
export function dropIdleHand(seq, ratio = 0.25) {
  const stats = [0, 1].map(s => {
    const o = s * HAND_DIM, k = o + KP.length * 3; let path = 0, shape = 0, n = 0, y = 0, prev = null;
    for (const f of seq) {
      if (f[k + 4] <= 0) { prev = null; continue; }
      n++; y += f[k + 1];
      if (prev) { path += Math.hypot(f[k] - prev[k], f[k + 1] - prev[k + 1]); for (let i = o; i < k; i++) shape += Math.abs(f[i] - prev[i]); }
      prev = f;
    }
    return { n, y: n ? y / n : 0, move: path + shape / (KP.length * 3) * 2 };
  });
  const [a, b] = stats; if (a.n < seq.length * 0.3 || b.n < seq.length * 0.3) return seq;
  const idle = a.move < b.move * ratio && a.y > b.y ? 0 : b.move < a.move * ratio && b.y > a.y ? 1 : -1;
  if (idle < 0) return seq;
  return seq.map(f => { const g = Float32Array.from(f); g.fill(0, idle * HAND_DIM, (idle + 1) * HAND_DIM); return g; });
}

// Entrée du modèle : le geste rééchantillonné + ses vitesses, aplati.
export function modelInput(seq) {
  const R = resample(dropIdleHand(seq)), x = new Float32Array(N * DIM * 2);
  for (let i = 0; i < N; i++) for (let k = 0; k < DIM; k++) {
    x[i * DIM + k] = R[i][k];
    x[N * DIM + i * DIM + k] = i ? (R[i][k] - R[i - 1][k]) * 3 : 0;
  }
  return x;
}

// ---- Visage détaillé (maillage de 478 points) : uniquement pour les signes appris par l'utilisateur.
// Le vocabulaire de base reste sur les DIM premières valeurs (son corpus n'a pas ce maillage).
// Repères : menton, front, bout du nez, bouche, joue G, joue D, œil G, œil D, tempe G, tempe D, lèvre inf., sourcils.
export const FACE_ANCHORS = [152, 10, 1, 13, 205, 425, 159, 386, 234, 454, 17, 9];
// Expressions du visage : en LSF elles font partie de la grammaire (question, négation, intensité).
export const BLEND = [['browInnerUp'], ['browDownLeft', 'browDownRight'], ['browOuterUpLeft', 'browOuterUpRight'],
  ['eyeSquintLeft', 'eyeSquintRight'], ['eyeWideLeft', 'eyeWideRight'], ['jawOpen'], ['mouthPucker'],
  ['mouthFunnel'], ['cheekPuff'], ['mouthSmileLeft', 'mouthSmileRight'], ['mouthFrownLeft', 'mouthFrownRight'], ['mouthRollLower']];
const HP = [8, 9, 4]; // bout de l'index, centre de la paume, bout du pouce
// Bas du visage, très fin : bouche / menton / nez sont à quelques centimètres et distinguent
// des signes proches (ex. main sur la bouche ou sur le menton). Repère propre au visage :
// 0 = bouche, 1 = menton, axe nez→menton (suit l'inclinaison de la tête).
const LP = [9, 8, 12]; // centre de la paume, bout de l'index, bout du majeur
const LOW_DIM = LP.length * 2 + 3;
export const EX_DIM = 2 * HP.length * FACE_ANCHORS.length + BLEND.length + 2 * LOW_DIM;
export const FULL = DIM + EX_DIM;

// face : { pts: [{x,y}] (FACE_ANCHORS, déjà en x*aspect), w: largeur du visage, blend: Map nom -> score } | null
export function faceExtra(face, slots, aspect, out = new Float32Array(EX_DIM)) {
  out.fill(0);
  if (!face || !(face.w > 0.01)) return out;
  for (let s = 0; s < 2; s++) {
    const L = slots[s]; if (!L) continue;
    HP.forEach((h, i) => {
      const x = L[h].x * aspect, y = L[h].y;
      face.pts.forEach((p, j) => {
        // « contact » : 2 quand le doigt touche le repère, 0 au-delà d'un demi-visage
        const d = Math.hypot(x - p.x, y - p.y) / face.w;
        out[(s * HP.length + i) * FACE_ANCHORS.length + j] = Math.max(0, 1 - d / 0.5) * 2;
      });
    });
  }
  const o = 2 * HP.length * FACE_ANCHORS.length;
  BLEND.forEach((names, i) => {
    let v = 0; for (const n of names) v += face.blend?.get(n) || 0;
    out[o + i] = v / names.length * 1.5;
  });
  const chin = face.pts[0], nose = face.pts[2], mouth = face.pts[3];
  const ax = chin.x - nose.x, ay = chin.y - nose.y, al = Math.hypot(ax, ay) || 1e-3, ux = ax / al, uy = ay / al;
  const mc = Math.max(1e-3, (chin.x - mouth.x) * ux + (chin.y - mouth.y) * uy); // bouche -> menton
  const c = (v, m) => Math.max(-m, Math.min(m, v));
  for (let s = 0; s < 2; s++) {
    const L = slots[s]; if (!L) continue;
    const b = o + BLEND.length + s * LOW_DIM;
    LP.forEach((h, i) => {
      const dx = L[h].x * aspect - mouth.x, dy = L[h].y - mouth.y;
      const g = Math.max(0, 1 - Math.hypot(dx, dy) / (0.9 * face.w)); // ne compte que près du bas du visage
      out[b + i * 2] = c((dx * ux + dy * uy) / mc, 3) * g * 1.5;      // hauteur : 0 bouche, 1 menton, <0 nez
      out[b + i * 2 + 1] = c((dx * uy - dy * ux) / face.w, 2) * g * 1.5; // côté
    });
    // la main COUVRE-t-elle la bouche, le menton, le nez ?
    const H = hull(L.map(p => ({ x: p.x * aspect, y: p.y })));
    [mouth, chin, nose].forEach((q, i) => { out[b + LP.length * 2 + i] = inHull(H, q) ? 2 : 0; });
  }
  return out;
}
function hull(P) { // enveloppe convexe (chaîne monotone)
  const p = [...P].sort((a, b) => a.x - b.x || a.y - b.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function inHull(H, q) {
  if (H.length < 3) return false; let sg = 0;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], c = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
    if (c !== 0) { if (sg && Math.sign(c) !== sg) return false; sg = Math.sign(c); }
  }
  return true;
}

// Main perdue une à trois images par MediaPipe (flou, main de profil) : on garde la dernière position
// vue, au lieu d'une main absente qui fausse la forme et crée de fausses vitesses. Les poses du
// corpus LSFB n'ont aucune main manquante (déjà comblées) : le modèle a appris sur des mains continues.
// Mesuré sur 1991 gestes de 14 signeurs jamais vus, avec 10 % de pertes simulées : 45,8 → 52,1 % (top-1),
// 73,6 → 78,3 % (top-5) ; sans perte, aucun changement. Causal : aucun retard ajouté.
export const HOLD_FRAMES = 3, HOLD_MS = 250; // 3 images même à 15 images/s (téléphone lent), comme la remise à zéro du lissage
export function holdHands(slots, st, t) {
  return slots.map((L, s) => {
    if (L) { st.last[s] = L; st.miss[s] = 0; st.t[s] = t; return L; }
    if (st.last[s] && ++st.miss[s] <= HOLD_FRAMES && t - st.t[s] <= HOLD_MS) return st.last[s];
    st.last[s] = null; return null;
  });
}
export const newHold = () => ({ last: [null, null], miss: [0, 0], t: [0, 0] });
