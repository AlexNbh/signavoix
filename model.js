// Vocabulaire de base pré-entraîné : petit réseau de neurones (couches denses, poids int8),
// exécuté en JavaScript pur. Fichiers : models/base.json (description) + models/base.bin (poids).
import { modelInput, mirrorFrame } from './features.js';

function half(u) { // float16 -> float32
  const o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) {
    const h = u[i], e = (h >> 10) & 31, f = h & 1023, sg = h >> 15 ? -1 : 1;
    o[i] = e === 0 ? sg * f * 2 ** -24 : e === 31 ? (f ? NaN : sg * Infinity) : sg * (1 + f / 1024) * 2 ** (e - 15);
  }
  return o;
}

export async function loadBaseModel(url = 'models/base.json') {
  let meta;
  try { const r = await fetch(url); if (!r.ok) return null; meta = await r.json(); } catch { return null; }
  const buf = await (await fetch(new URL(meta.bin, new URL(url, location.href)))).arrayBuffer();
  const f32 = (o, n) => new Float32Array(buf.slice(o, o + n * 4));
  const W8 = L => L.q === 'f16' ? half(new Uint16Array(buf, L.w, L.in * L.out * (L.k || 1))) : new Int8Array(buf, L.w, L.in * L.out * (L.k || 1));
  const layers = meta.layers.map(L => ({
    ...L, W: W8(L), scale: f32(L.s, L.out), b: f32(L.b, L.out),
    g: L.gn_g != null ? f32(L.gn_g, L.out) : null, gb: L.gn_b != null ? f32(L.gn_b, L.out) : null
  }));
  const mean = f32(meta.mean, meta.inDim), istd = f32(meta.std, meta.inDim).map(s => 1 / (s || 1));
  const labels = meta.labels; // [{gloss, text}]
  const hidden = new Set(JSON.parse(localStorage.getItem('sv_baseHidden') || '[]'));
  const N = meta.N, DIM = meta.DIM, BG = labels.findIndex(l => l.gloss === '_FOND'); let lastBg = 0;

  // Convolution temporelle 1D (dilatée) + normalisation de groupe + ReLU (+ résidu)
  function conv(L, x, T) {
    const { in: I, out: O, k: K, dil, pad, W, scale, b, g, gb } = L, Tout = T + 2 * pad - dil * (K - 1);
    const o = new Float32Array(O * Tout);
    for (let oc = 0; oc < O; oc++) {
      const wo = oc * I * K, sc = scale[oc];
      for (let t = 0; t < Tout; t++) {
        let s = 0;
        for (let j = 0; j < K; j++) {
          const ti = t + j * dil - pad; if (ti < 0 || ti >= T) continue;
          for (let ic = 0, wi = wo + j; ic < I; ic++, wi += K) s += W[wi] * x[ic * T + ti];
        }
        o[oc * Tout + t] = s * sc + b[oc];
      }
    }
    let mu = 0; for (let i = 0; i < o.length; i++) mu += o[i]; mu /= o.length;
    let v = 0; for (let i = 0; i < o.length; i++) v += (o[i] - mu) ** 2; const r = 1 / Math.sqrt(v / o.length + 1e-5);
    for (let oc = 0; oc < O; oc++) for (let t = 0; t < Tout; t++) {
      const i = oc * Tout + t, z = Math.max(0, (o[i] - mu) * r * g[oc] + gb[oc]);
      o[i] = L.res ? z + x[i] : z;
    }
    return [o, Tout];
  }

  function forward(xflat, wantEmb = false) {
    // normalisation puis réorganisation [position|vitesse][temps][caractéristique] -> [canal][temps]
    let x = new Float32Array(2 * DIM * N);
    for (let part = 0; part < 2; part++) for (let t = 0; t < N; t++) for (let k = 0; k < DIM; k++) {
      const i = part * N * DIM + t * DIM + k;
      x[(part * DIM + k) * N + t] = (xflat[i] - mean[i]) * istd[i];
    }
    let T = N, h;
    for (const L of layers) {
      if (L.type === 'conv') { [x, T] = conv(L, x, T); continue; }
      const C = L.in / 2, pooled = new Float32Array(L.in); // moyenne et maximum dans le temps
      for (let c = 0; c < C; c++) { let s = 0, m = -Infinity; for (let t = 0; t < T; t++) { const v = x[c * T + t]; s += v; if (v > m) m = v; } pooled[c] = s / T; pooled[C + c] = m; }
      if (wantEmb) return pooled; // empreinte du geste (avant la couche de décision)
      h = new Float32Array(L.out);
      for (let j = 0; j < L.out; j++) { let s = 0; const row = j * L.in; for (let i = 0; i < L.in; i++) s += L.W[row + i] * pooled[i]; h[j] = s * L.scale[j] + L.b[j]; }
    }
    // softmax en masquant les signes que l'utilisateur a désactivés, et la classe « fond »
    // (transition, rien à dire : apprise sur la signature continue) dont on garde la probabilité à part
    const off = j => j === BG || hidden.has(labels[j].gloss);
    let mx = -Infinity; for (let j = 0; j < h.length; j++) if (h[j] > mx) mx = h[j];
    let zAll = 0; for (let j = 0; j < h.length; j++) zAll += Math.exp(h[j] - mx);
    lastBg = BG >= 0 ? Math.exp(h[BG] - mx) / zAll : 0;
    let z = 0; for (let j = 0; j < h.length; j++) { h[j] = off(j) ? 0 : Math.exp(h[j] - mx); z += h[j]; }
    for (let j = 0; j < h.length; j++) h[j] /= z;
    return h;
  }

  return {
    name: meta.name, language: meta.language, size: labels.length - (BG >= 0), labels: labels.filter((_, j) => j !== BG), hidden,
    predict(seq, { leftHanded = false } = {}) {
      const s = leftHanded ? seq.map(mirrorFrame) : seq;
      const p = forward(modelInput(s));
      let a = 0, b = -1;
      for (let j = 1; j < p.length; j++) { if (p[j] > p[a]) { b = a; a = j; } else if (b < 0 || p[j] > p[b]) b = j; }
      const top = [...p.keys()].sort((i, j) => p[j] - p[i]).slice(0, 5).map(i => ({ label: labels[i], p: p[i] }));
      return { label: labels[a], p: p[a], p2: b >= 0 ? p[b] : 0, top, pBg: lastBg };
    },
    // empreinte normalisée d'un geste : sert à reconnaître des signes que le modèle n'a jamais appris
    // (dictionnaire de LSF française, signes personnels) en les comparant à un exemple de référence
    embed(seq, { leftHanded = false } = {}) {
      const e = forward(modelInput(leftHanded ? seq.map(mirrorFrame) : seq), true);
      let n = 0; for (const v of e) n += v * v; n = 1 / Math.sqrt(n || 1); return e.map(v => v * n);
    },
    probs: x => forward(x), // pour les tests
    setHidden(gloss, off) { off ? hidden.add(gloss) : hidden.delete(gloss); localStorage.setItem('sv_baseHidden', JSON.stringify([...hidden])); },
    rename(gloss, text) { const l = labels.find(x => x.gloss === gloss); if (l) l.text = text; const m = JSON.parse(localStorage.getItem('sv_baseNames') || '{}'); m[gloss] = text; localStorage.setItem('sv_baseNames', JSON.stringify(m)); },
    applyNames() { const m = JSON.parse(localStorage.getItem('sv_baseNames') || '{}'); for (const l of labels) if (m[l.gloss]) l.text = m[l.gloss]; }
  };
}
