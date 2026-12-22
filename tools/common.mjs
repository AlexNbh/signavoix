// Code partagé par les convertisseurs : augmentations et calcul des entrées du modèle
// (exactement le même code que l'application, via features.js).
import fs from 'node:fs';
import { bodyFrame, assignHands, frameFeatures, isResting, modelInput, dropIdleHand, holdHands, newHold } from '../features.js';

// Augmentations réalistes : autre cadrage, autre taille, léger tangage, vitesse différente.
export function augment(clip, rnd) {
  const ang = (rnd() - 0.5) * 0.3, sc = 0.88 + rnd() * 0.24, dx = (rnd() - 0.5) * 0.12, dy = (rnd() - 0.5) * 0.12;
  const c = Math.cos(ang), s = Math.sin(ang), a = clip.aspect;
  const tf = p => { const x = (p.x - 0.5) * a, y = p.y - 0.5; return { x: ((c * x - s * y) * sc) / a + 0.5 + dx, y: (s * x + c * y) * sc + 0.5 + dy, z: p.z * sc }; };
  // vitesse : rééchantillonne et coupe un peu les extrémités
  const n = clip.frames.length, k0 = Math.floor(rnd() * n * 0.1), k1 = n - Math.floor(rnd() * n * 0.1);
  const speed = 0.75 + rnd() * 0.5, frames = [];
  for (let t = k0; t < k1; t += speed) frames.push(clip.frames[Math.min(n - 1, Math.round(t))]);
  // main parfois perdue une image (comme sur un vrai téléphone)
  return { aspect: a, dropCalm: rnd() < 0.5, frames: frames.map(f => ({ pose: f.pose?.map(tf), hands: f.hands.filter(() => rnd() > 0.03).map(h => h.map(tf)) })) };
}
export function features(clip) {
  const seq = [], hh = newHold(); let t = 0;
  for (const f of clip.frames) {
    // même maintien de la main perdue que l'app (1 à 3 images), pour que l'entraînement voie la même chose
    const slots = holdHands(assignHands(f.pose, f.hands, f.labels, clip.aspect), hh, t += 33);
    const body = bodyFrame(f.pose, slots.filter(Boolean), clip.aspect);
    if (!slots.some(L => L && !isResting(L, body))) continue; // images sans main active : ignorées, comme dans l'app
    seq.push(frameFeatures(slots, body, clip.aspect));
  }
  if (seq.length < 4) return null;
  // la main la plus calme est souvent hors du cadre d'un téléphone : on apprend aussi sans elle
  return modelInput(clip.dropCalm ? dropIdleHand(seq, 0.9) : seq);
}
let seed = 1;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export class Writer {
  constructor(out) { this.out = out; this.fd = fs.openSync(out + '.X.f32', 'w'); this.meta = { labels: [], y: [], signers: [], aug: [], D: 0 }; this.idx = new Map(); this.n = 0; this.skipped = 0; }
  add(label, signer, clip, nAug) {
    if (!this.idx.has(label)) { this.idx.set(label, this.meta.labels.length); this.meta.labels.push(label); }
    const versions = [clip]; for (let i = 0; i < nAug; i++) versions.push(augment(clip, rnd));
    versions.forEach((v, i) => {
      const x = features(v); if (!x) { if (!i) this.skipped++; return; }
      this.meta.D = x.length; fs.writeSync(this.fd, Buffer.from(x.buffer));
      this.meta.y.push(this.idx.get(label)); this.meta.signers.push(String(signer ?? '')); this.meta.aug.push(i ? 1 : 0); this.n++;
    });
  }
  close() {
    fs.closeSync(this.fd); fs.writeFileSync(this.out + '.meta.json', JSON.stringify(this.meta));
    console.log(`\n${this.n} exemples, ${this.meta.labels.length} signes, ${this.skipped} clips sans main active ignorés, D=${this.meta.D}`);
  }
}
