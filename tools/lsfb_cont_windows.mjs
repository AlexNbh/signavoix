// Fenêtres d'entraînement tirées de la signature CONTINUE (corpus LSFB-CONT, conversations
// entre signeurs, annotées signe par signe). But : reconnaître les signes ENCHAÎNÉS, sans pause.
//
//  - signe connu, fenêtre légèrement décalée/élargie (contexte du signe voisin)   -> ce signe
//  - classe « _FOND » : transitions entre signes, signes hors vocabulaire, moitié de signe,
//    fenêtre à cheval sur deux signes, mains au repos…                            -> rien à dire
// Ainsi le modèle, appliqué en continu sur des fenêtres glissantes, ne « tire » qu'au moment
// où un signe complet vient d'être fait.
//
// Usage : node lsfb_cont_windows.mjs <dossier cont> <selected.csv> <sortie> [--cap 500] [--neg 0.9]
// Données : LSFB, Université de Namur — licence CC BY-NC-SA 4.0.
import fs from 'node:fs';
import { Writer, rnd } from './common.mjs';

const [, , dir, csv, out, ...rest] = process.argv;
const opt = (k, d) => rest.includes(k) ? +rest[rest.indexOf(k) + 1] : d;
const CAP = opt('--cap', 500), NEG = opt('--neg', 0.9), FPS = 50, ASPECT = 720 / 576;
const BG = '_FOND';

function half(h) { const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1; return e === 0 ? s * f * 2 ** -24 : e === 31 ? NaN : s * (1 + f / 1024) * 2 ** (e - 15); }
function readNpy(file) {
  const b = fs.readFileSync(file), hl = b.readUInt16LE(8), hdr = b.toString('latin1', 10, 10 + hl);
  const shape = hdr.match(/'shape': \(([^)]*)\)/)[1].split(',').filter(x => x.trim()).map(Number);
  const descr = hdr.match(/'descr': '([^']+)'/)[1], off = 10 + hl, n = shape.reduce((a, c) => a * c, 1);
  const data = new Float32Array(n);
  if (descr === '<f2') for (let i = 0; i < n; i++) data[i] = half(b.readUInt16LE(off + i * 2));
  else if (descr === '<f4') for (let i = 0; i < n; i++) data[i] = b.readFloatLE(off + i * 4);
  else throw new Error('type ' + descr);
  return { shape, data };
}
const pts = (a, t) => { const [, J, C] = a.shape, o = t * J * C, r = []; for (let j = 0; j < J; j++) r.push({ x: a.data[o + j * C], y: a.data[o + j * C + 1], z: a.data[o + j * C + 2] }); return r; };
const valid = P => P.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) && P.some(p => p.x !== 0 || p.y !== 0);

const vocab = new Set(fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1).map(l => l.split(',')[1]));
const ann = ['both_hands', 'right_hand', 'left_hand'].map(k => JSON.parse(fs.readFileSync(`${dir}/annotations/signs_${k}.json`)));
let ids = fs.readFileSync(`${dir}/instances.csv`, 'utf8').trim().split('\n').slice(1).map(l => l.split(',')[0].trim());
if (opt('--limit', 0)) ids = ids.slice(0, opt('--limit', 0));

// intervalles (en images à 50 im/s), sans doublons
const videos = ids.map(id => {
  const m = new Map();
  for (const a of ann) for (const x of a[id] || []) m.set(`${x.start}_${x.end}_${x.value}`, { s: Math.round(x.start * FPS / 1000), e: Math.round(x.end * FPS / 1000), g: x.value });
  return { id, signer: id.split('_')[1], iv: [...m.values()].filter(x => x.e > x.s).sort((a, b) => a.s - b.s) };
});
// plafond par signe (les mots très fréquents ne doivent pas tout écraser) : tirage aléatoire
const occ = new Map();
for (const v of videos) for (const x of v.iv) if (vocab.has(x.g)) (occ.get(x.g) || occ.set(x.g, []).get(x.g)).push(x);
for (const [g, L] of occ) { L.sort(() => rnd() - 0.5); L.slice(0, CAP).forEach(x => x.keep = true); occ.set(g, L.length); }

const iou = (a0, a1, b0, b1) => { const i = Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)); return i / (Math.max(a1, b1) - Math.min(a0, b0)); };
const w = new Writer(out); let missing = 0, nPos = 0, nNeg = 0; const kinds = {};
for (const v of videos) {
  const f = t => `${dir}/poses/${t}/${v.id}.npy`;
  if (!['pose', 'left_hand', 'right_hand'].every(t => fs.existsSync(f(t)) && fs.statSync(f(t)).size > 128)) { missing++; continue; }
  const P = readNpy(f('pose')), L = readNpy(f('left_hand')), R = readNpy(f('right_hand'));
  const T = Math.min(P.shape[0], L.shape[0], R.shape[0]);
  const frame = t => { const pose = pts(P, t), hands = [pts(L, t), pts(R, t)].filter(valid); return { pose: valid(pose) ? pose : null, hands }; };
  const clip = (a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(T, Math.round(b)); if (b - a < 4) return null; const fr = []; for (let t = a; t < b; t++) fr.push(frame(t)); return { aspect: ASPECT, frames: fr }; };
  const voc = v.iv.filter(x => vocab.has(x.g));
  const maxIou = (a, b) => voc.reduce((m, x) => Math.max(m, iou(a, b, x.s, x.e)), 0);
  const addNeg = (a, b, kind, lim = 0.3) => { if (maxIou(a, b) >= lim) return 0; const c = clip(a, b); if (!c) return 0; w.add(BG, v.signer, c, 0); nNeg++; kinds[kind] = (kinds[kind] || 0) + 1; return 1; };

  // positifs : bords décalés de -15 % à +35 % de la durée (contexte voisin, découpage imparfait)
  let pos = 0;
  for (const x of voc) {
    if (!x.keep) continue;
    const d = x.e - x.s, a = x.s - d * (rnd() * 0.5 - 0.15), b = x.e + d * (rnd() * 0.5 - 0.15);
    if (iou(a, b, x.s, x.e) < 0.6) continue;
    const c = clip(a, b); if (!c) continue;
    w.add(x.g, v.signer, c, occ.get(x.g) < 250 ? 1 : 0); pos++; nPos++;
  }
  // négatifs, en proportion des positifs
  const want = Math.round(pos * NEG);
  for (let got = 0, tries = 0; got < want && tries < want * 6; tries++) {
    const r = rnd(), x = v.iv[Math.floor(rnd() * v.iv.length)]; if (!x) break;
    const d = x.e - x.s;
    if (r < 0.3) { // signe à moitié fait (début seulement, ou fin seulement)
      const y = voc[Math.floor(rnd() * voc.length)]; if (!y) continue; const dy = y.e - y.s, cut = 0.3 + rnd() * 0.2;
      got += rnd() < 0.6 ? addNeg(y.s - dy * 0.1, y.s + dy * cut, 'moitié', 0.55) : addNeg(y.e - dy * cut, y.e + dy * 0.3, 'moitié', 0.55);
    } else if (r < 0.6) { // signe hors vocabulaire
      if (vocab.has(x.g)) continue;
      got += addNeg(x.s - d * 0.1, x.e + d * 0.1, 'hors-vocab');
    } else if (r < 0.75) { // à cheval sur deux signes consécutifs
      const i = v.iv.indexOf(x), y = v.iv[i + 1]; if (!y) continue;
      got += addNeg(x.s + d * 0.5, y.s + (y.e - y.s) * 0.5, 'à-cheval');
    } else { // n'importe où (transitions, pauses, mains qui descendent…)
      const len = 8 + rnd() * 35, a = rnd() * (T - len); got += addNeg(a, a + len, 'ailleurs');
    }
  }
  process.stdout.write(`\r${w.n} exemples (${nPos} signes, ${nNeg} fond) — ${v.id}      `);
}
w.close();
console.log(`${missing} vidéos absentes ; fond :`, kinds);
