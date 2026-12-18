// Exemples appris conservés en POINTS BRUTS (mains, buste, visage), pas en caractéristiques calculées :
// quand l'app apprend à mieux mesurer un geste, on recalcule tout à partir des points, et la personne
// n'a JAMAIS à refaire ses signes.
import { N, bodyFrame, frameFeatures, faceExtra, isResting, FULL, DIM } from './features.js';

const POSE = [0, 2, 5, 7, 8, 9, 10, 11, 12];
const BLEND_NAMES = ['browInnerUp', 'browDownLeft', 'browDownRight', 'browOuterUpLeft', 'browOuterUpRight', 'eyeSquintLeft', 'eyeSquintRight',
  'eyeWideLeft', 'eyeWideRight', 'jawOpen', 'mouthPucker', 'mouthFunnel', 'cheekPuff', 'mouthSmileLeft', 'mouthSmileRight',
  'mouthFrownLeft', 'mouthFrownRight', 'mouthRollLower', 'mouthRollUpper', 'mouthPressLeft', 'mouthPressRight', 'tongueOut'];
const NA = 12; // repères du visage (FACE_ANCHORS)
// [aspect | main0 : présent + 63 | main1 : présent + 63 | buste : présent + 18 | visage : présent + 24 + largeur + expressions]
const O_H = 1, O_P = O_H + 2 * 64, O_F = O_P + 1 + POSE.length * 2, RAW = O_F + 1 + NA * 2 + 1 + BLEND_NAMES.length;
// disposition, pour les outils (augmentations à l'entraînement)
export const LAYOUT = { O_H, O_P, O_F, NA, NP: POSE.length, RAW };

export function rawFrame(slots, pose, face, aspect) {
  const r = new Float32Array(RAW); r[0] = aspect;
  slots.forEach((L, s) => { const o = O_H + s * 64; if (!L) return; r[o] = 1; L.forEach((p, k) => { r[o + 1 + k * 3] = p.x; r[o + 2 + k * 3] = p.y; r[o + 3 + k * 3] = p.z; }); });
  if (pose) { r[O_P] = 1; POSE.forEach((k, i) => { r[O_P + 1 + i * 2] = pose[k].x; r[O_P + 2 + i * 2] = pose[k].y; }); }
  if (face) {
    r[O_F] = 1; face.pts.forEach((p, i) => { r[O_F + 1 + i * 2] = p.x; r[O_F + 2 + i * 2] = p.y; });
    r[O_F + 1 + NA * 2] = face.w; BLEND_NAMES.forEach((n, i) => { r[O_F + 2 + NA * 2 + i] = face.blend?.get(n) || 0; });
  }
  return r;
}
// Caractéristiques actuelles d'une image brute (même calcul que l'app en direct)
export function featuresFromRaw(r) {
  const aspect = r[0];
  const slots = [0, 1].map(s => { const o = O_H + s * 64; if (!r[o]) return null; return Array.from({ length: 21 }, (_, k) => ({ x: r[o + 1 + k * 3], y: r[o + 2 + k * 3], z: r[o + 3 + k * 3] })); });
  let pose = null;
  if (r[O_P]) { pose = []; POSE.forEach((k, i) => { pose[k] = { x: r[O_P + 1 + i * 2], y: r[O_P + 2 + i * 2], z: 0 }; }); }
  let face = null;
  if (r[O_F]) face = { pts: Array.from({ length: NA }, (_, i) => ({ x: r[O_F + 1 + i * 2], y: r[O_F + 2 + i * 2] })), w: r[O_F + 1 + NA * 2], blend: new Map(BLEND_NAMES.map((n, i) => [n, r[O_F + 2 + NA * 2 + i]])) };
  const body = bodyFrame(pose, slots.filter(Boolean), aspect);
  const f = new Float32Array(FULL); f.set(frameFeatures(slots, body, aspect));
  f.set(faceExtra(face, slots.map(L => L && !isResting(L, body) ? L : null), aspect), DIM);
  return f;
}
// N images (plus proche voisine : pas de mélange entre « main présente » et « absente »)
export function resampleRaw(frames, n = N) {
  const L = frames.length; return Array.from({ length: n }, (_, i) => frames[Math.round(L === 1 ? 0 : i * (L - 1) / (n - 1))]);
}
// Stockage compact : entiers 16 bits (précision 1/10 000), en base64
export function encodeRaw(frames) {
  const q = new Int16Array(frames.length * RAW);
  frames.forEach((r, i) => { for (let k = 0; k < RAW; k++) q[i * RAW + k] = Math.max(-32767, Math.min(32767, Math.round(r[k] * 10000))); });
  let s = ''; const b = new Uint8Array(q.buffer); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return 'r1:' + btoa(s);
}
export function decodeRaw(str) {
  if (typeof str !== 'string' || !str.startsWith('r1:')) return null;
  const bin = atob(str.slice(3)), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  const q = new Int16Array(b.buffer), n = q.length / RAW; if (n !== Math.floor(n)) return null;
  return Array.from({ length: n }, (_, i) => Float32Array.from(q.subarray(i * RAW, (i + 1) * RAW), v => v / 10000));
}
export const sampleFromRaw = str => { const fr = decodeRaw(str); return fr ? fr.map(featuresFromRaw).map(f => Array.from(f, x => Math.round(x * 1000) / 1000)) : null; };
