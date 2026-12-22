// Dictionnaire de LSF FRANÇAISE (vidéos LSF_data, licence MIT : jauvert, education-nationale, elix)
// -> un exemple de référence par vidéo, calculé EXACTEMENT comme l'app en direct (même lissage,
// même attribution des mains, même mémoire du visage quand la main le cache), puis découpé au signe.
//
// Entrée : un dossier de .json produits par l'extracteur Python (points MediaPipe image par image).
// Usage : node fr_dict.mjs <dossier json> <sortie.json>
import fs from 'node:fs';
import { FACE_ANCHORS, bodyFrame, assignHands, isResting, frameFeatures, motionOf, holdHands, newHold } from '../features.js';
import { rawFrame } from '../raw.js';

class OneEuro { // copie de celui de app.js
  constructor(minCut = 1.6, beta = 0.08, dCut = 1) { Object.assign(this, { minCut, beta, dCut, x: null, dx: 0, t: 0 }); }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  f(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, (t - this.t) / 1000); this.t = t;
    const dx = (x - this.x) / dt; this.dx += OneEuro.a(this.dCut, dt) * (dx - this.dx);
    this.x += OneEuro.a(this.minCut + this.beta * Math.abs(this.dx), dt) * (x - this.x); return this.x;
  }
}
const P = a => ({ x: a[0], y: a[1], z: a[2] || 0 });

export function videoFrames(v) {
  const aspect = v.w / v.h;
  const filters = [0, 1].map(() => Array.from({ length: 63 }, () => new OneEuro()));
  const poseF = Array.from({ length: 66 }, () => new OneEuro(1, 0.05)), faceF = Array.from({ length: 24 }, () => new OneEuro(1.2, 0.05));
  const lastSeen = [0, 0], hh = newHold(), HOLD = process.env.SANS_MAINTIEN !== '1'; let goodFace = null, goodT = 0, prevSlots = [null, null];
  const out = [];
  for (const e of v.frames) {
    const t = e.t;
    let face = null;
    const hold = goodFace && t - goodT < 2500 && (() => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of goodFace.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      const m = goodFace.w * 0.15;
      return prevSlots.some(L => L && L.some(p => p.x * aspect > x0 - m && p.x * aspect < x1 + m && p.y > y0 - m && p.y < y1 + m));
    })();
    if (hold) face = goodFace;
    else if (e.face) {
      const pts = e.face.map((q, i) => ({ x: faceF[i * 2].f(q[0] * aspect, t), y: faceF[i * 2 + 1].f(q[1], t) }));
      const w = Math.hypot((e.fw[0] - e.fw[2]) * aspect, e.fw[1] - e.fw[3]);
      face = goodFace = { pts, w, blend: new Map(Object.entries(e.blend || {})) }; goodT = t;
    }
    const pose = e.pose ? e.pose.map((q, k) => k > 16 ? P(q) : { x: poseF[k * 2].f(q[0], t), y: poseF[k * 2 + 1].f(q[1], t), z: q[2] }) : null;
    let slots = assignHands(pose, e.hands.map(L => L.map(P)), e.lab, aspect).map((L, s) => {
      if (!L) return null;
      if (t - lastSeen[s] > 250) filters[s].forEach(f => f.x = null);
      lastSeen[s] = t; const F = filters[s];
      return L.map((p, k) => ({ x: F[k * 3].f(p.x, t), y: F[k * 3 + 1].f(p.y, t), z: F[k * 3 + 2].f(p.z, t) }));
    });
    if (HOLD) slots = holdHands(slots, hh, t); // comme l'app (main perdue 1 à 3 images)
    prevSlots = slots;
    const body = bodyFrame(pose, slots.filter(Boolean), aspect);
    const present = slots.some(L => L && !isResting(L, body));
    out.push({ t, present, raw: present ? rawFrame(slots, pose, face, aspect) : null, f: present ? frameFeatures(slots, body, aspect) : null });
  }
  return out;
}

// Le signe = de la première à la dernière image où une main est levée ; on retire les immobilités
// du début et de la fin (main qui monte puis attend, pose finale tenue pour la caméra).
export function cut(fr) {
  let a = fr.findIndex(x => x.present), b = fr.length - 1 - [...fr].reverse().findIndex(x => x.present);
  if (a < 0) return null;
  const seg = fr.slice(a, b + 1).filter(x => x.present);
  if (seg.length < 4) return null;
  const m = seg.map((x, i) => i ? motionOf(seg[i - 1].f, x.f) : 0);
  const sm = m.map((_, i) => (m[i - 1] || 0) / 4 + m[i] / 2 + (m[i + 1] || 0) / 4), peak = Math.max(...sm);
  let s = 0, e = seg.length - 1;
  while (s < e - 4 && sm[s + 1] < peak * 0.12) s++;
  while (e > s + 4 && sm[e] < peak * 0.12) e--;
  return seg.slice(Math.max(0, s - 1), e + 2);
}

if (process.argv[1].endsWith('fr_dict.mjs')) {
  const [, , dir, outFile] = process.argv;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort(), res = [];
  let bad = 0;
  for (const f of files) {
    const v = JSON.parse(fs.readFileSync(`${dir}/${f}`));
    const seg = cut(videoFrames(v));
    if (!seg) { bad++; continue; }
    const [src, word] = f.replace(/\.json$/, '').split('__');
    res.push({ word: word.replace(/_\d+$/, ''), src, file: v.file, n: seg.length, raw: seg.map(x => Array.from(x.raw, y => Math.round(y * 10000) / 10000)) });
  }
  fs.writeFileSync(outFile, JSON.stringify(res));
  console.log(`${res.length} signes de référence, ${bad} vidéos sans main levée`);
}
