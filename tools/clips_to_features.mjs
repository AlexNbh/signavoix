// Convertit des clips de points (mains + buste) en entrées du modèle, avec EXACTEMENT
// le même code que l'application (features.js).
// Entrée : fichier JSONL, une ligne par clip :
//   {"label":"MANGER","signer":"12","aspect":1.33,"frames":[{"pose":[[x,y,z]*33]|null,"hands":[[[x,y,z]*21],...]}]}
// Sortie : <out>.X.f32 (float32 [n, D]), <out>.meta.json (labels, y, signers, D)
// Usage : node clips_to_features.mjs clips.jsonl sortie --aug 4
import fs from 'node:fs';
import readline from 'node:readline';
import { Writer } from './common.mjs';

const [, , inFile, out, ...rest] = process.argv;
const AUG = rest.includes('--aug') ? +rest[rest.indexOf('--aug') + 1] : 0;
const P = a => a && ({ x: a[0], y: a[1], z: a[2] ?? 0 });
const w = new Writer(out);
for await (const line of readline.createInterface({ input: fs.createReadStream(inFile) })) {
  if (!line.trim()) continue;
  const raw = JSON.parse(line);
  w.add(raw.label, raw.signer, { aspect: raw.aspect || 1, frames: raw.frames.map(f => ({ pose: f.pose ? f.pose.map(P) : null, hands: (f.hands || []).filter(Boolean).map(h => h.map(P)), labels: f.labels })) }, AUG);
  if (w.n % 2000 < AUG + 1) process.stdout.write(`\r${w.n} exemples`);
}
w.close();
