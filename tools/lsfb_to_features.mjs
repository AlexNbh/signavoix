// Convertit le corpus LSFB-ISOL (points MediaPipe en .npy float16) en entrées du modèle.
// Usage : node lsfb_to_features.mjs <dossier lsfb isol> <selected.csv> <sortie> --aug 4
// Données : LSFB, Université de Namur — licence CC BY-NC-SA 4.0.
import fs from 'node:fs';
import { Writer } from './common.mjs';

const [, , dir, csv, out, ...rest] = process.argv;
const AUG = rest.includes('--aug') ? +rest[rest.indexOf('--aug') + 1] : 0;
const ASPECT = 720 / 576; // vidéos du corpus : 720×576, pixels carrés

function half(h) { const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1; return e === 0 ? s * f * 2 ** -24 : e === 31 ? NaN : s * (1 + f / 1024) * 2 ** (e - 15); }
function readNpy(file) { // lecteur .npy minimal (float16 ou float32, ordre C)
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

const rows = fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
const w = new Writer(out); let missing = 0;
for (const [id, sign, signer] of rows) {
  const f = t => `${dir}/poses/${t}/${id}.npy`;
  if (!['pose', 'left_hand', 'right_hand'].every(t => fs.existsSync(f(t)) && fs.statSync(f(t)).size > 128)) { missing++; continue; }
  const P = readNpy(f('pose')), L = readNpy(f('left_hand')), R = readNpy(f('right_hand'));
  const T = Math.min(P.shape[0], L.shape[0], R.shape[0]), frames = [];
  for (let t = 0; t < T; t++) {
    const pose = pts(P, t), hands = [pts(L, t), pts(R, t)].filter(valid);
    frames.push({ pose: valid(pose) ? pose : null, hands });
  }
  w.add(sign, signer, { aspect: ASPECT, frames }, AUG);
  if (w.n % 2000 < AUG + 1) process.stdout.write(`\r${w.n} exemples`);
}
w.close(); console.log(`${missing} clips non téléchargés ignorés`);
