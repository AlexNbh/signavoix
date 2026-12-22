// Combler les trous courts d'une main (1 à MAXG images) : effet sur les signeurs de test LSFB, sans réentraîner.
// Usage : HOLD=1 node main_perdue_eval.mjs 3 2000 0.10  (trou max, nb de gestes, taux de pertes simulées). Données LSFB (CC BY-NC-SA 4.0) à télécharger à part.
import fs from 'node:fs';
const R = '/home/user/signavoix/', DIR = '/tmp/claude-0/s/391147193536/scratchpad/lsfb/isol';
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.location = { href: 'file://' + R };
globalThis.fetch = async u => { u = String(u); const p = u.startsWith('file:') ? new URL(u).pathname : R + u; const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { loadBaseModel } = await import(R + 'model.js');
const F = await import(R + 'features.js');
const model = await loadBaseModel('models/base.json');
const lab = new Map(JSON.parse(fs.readFileSync(R + 'models/base.json')).labels.map((l, i) => [l.gloss ?? l, i]));
const TEST = new Set(['S007','S015','S018','S023','S039','S040','S055','S071','S074','S083','S084','S085','S096','S097']);
const MAXG = +(process.argv[2] || 3), LIMIT = +(process.argv[3] || 4000), RATE = +(process.argv[4] || 0);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// pertes simulées : rafales de 1 à 3 images où une main disparaît (comme MediaPipe en direct)
function drop(frames) { const out = frames.map(f => ({ pose: f.pose, hands: f.hands.slice() })); for (let t = 0; t < out.length; t++) if (rnd() < RATE && out[t].hands.length) { const h = Math.floor(rnd() * out[t].hands.length), L = 1 + Math.floor(rnd() * 3); const ref = out[t].hands[h]; for (let k = t; k < Math.min(out.length - 1, t + L); k++) out[k].hands = out[k].hands.filter(x => x !== ref && x !== frames[k].hands[h]); t += L; } return out; }
function half(h) { const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1; return e === 0 ? s * f * 2 ** -24 : e === 31 ? NaN : s * (1 + f / 1024) * 2 ** (e - 15); }
function readNpy(file) { const b = fs.readFileSync(file), hl = b.readUInt16LE(8), hdr = b.toString('latin1', 10, 10 + hl);
  const shape = hdr.match(/'shape': \(([^)]*)\)/)[1].split(',').filter(x => x.trim()).map(Number); const descr = hdr.match(/'descr': '([^']+)'/)[1], off = 10 + hl, n = shape.reduce((a, c) => a * c, 1);
  const data = new Float32Array(n); if (descr === '<f2') for (let i = 0; i < n; i++) data[i] = half(b.readUInt16LE(off + i * 2)); else for (let i = 0; i < n; i++) data[i] = b.readFloatLE(off + i * 4); return { shape, data }; }
const pts = (a, t) => { const [, J, C] = a.shape, o = t * J * C, r = []; for (let j = 0; j < J; j++) r.push({ x: a.data[o + j * C], y: a.data[o + j * C + 1], z: a.data[o + j * C + 2] }); return r; };
const valid = P => P.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) && P.some(p => p.x !== 0 || p.y !== 0);
const ASPECT = 720 / 576;
const HOLD = process.env.HOLD === '1';
function hold(S, maxg) { let filled = 0; for (let s = 0; s < 2; s++) { let last = null, miss = 0; for (let t = 0; t < S.length; t++) { if (S[t][s]) { last = S[t][s]; miss = 0; } else if (last && ++miss <= maxg) { S[t][s] = last; filled++; } } } return filled; }
function fill(S, maxg) { if (HOLD) return hold(S, maxg); // S : liste de [slot0, slot1] par image ; comble les trous ≤ maxg entourés de mesures
  let filled = 0;
  for (let s = 0; s < 2; s++) { let last = -1;
    for (let t = 0; t < S.length; t++) { if (!S[t][s]) continue;
      const g = t - last - 1;
      if (last >= 0 && g > 0 && g <= maxg) for (let k = 1; k <= g; k++) { const u = k / (g + 1), A = S[last][s], B = S[t][s];
        S[last + k][s] = A.map((p, j) => ({ x: p.x + (B[j].x - p.x) * u, y: p.y + (B[j].y - p.y) * u, z: p.z + (B[j].z - p.z) * u })); filled++; }
      last = t; } }
  return filled;
}
function feats(frames, maxg) {
  const S = frames.map(f => F.assignHands(f.pose, f.hands, null, ASPECT));
  const n = maxg ? fill(S, maxg) : 0; const seq = [];
  frames.forEach((f, t) => { const slots = S[t]; const body = F.bodyFrame(f.pose, slots.filter(Boolean), ASPECT);
    if (!slots.some(L => L && !F.isResting(L, body))) return; seq.push(F.frameFeatures(slots, body, ASPECT)); });
  return seq.length < 4 ? null : { x: F.modelInput(seq), n };
}
const rows = fs.readFileSync(DIR + '/selected.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.trim().split(',')).filter(r => TEST.has(r[2]) && lab.has(r[1]));
// échantillon déterministe réparti
const step = Math.max(1, Math.floor(rows.length / LIMIT)), pick = rows.filter((_, i) => i % step === 0).slice(0, LIMIT);
const top = p => [...p.keys()].sort((i, j) => p[j] - p[i]).slice(0, 5);
const CL = [0, 0]; let n = 0, withGap = 0, totFilled = 0; const A = [0, 0], B = [0, 0], G = [0, 0], Bg = [0, 0], gain = [0, 0], loss = [0, 0];
for (const [id, sign] of pick) {
  const f = t => `${DIR}/poses/${t}/${id}.npy`;
  if (!['pose', 'left_hand', 'right_hand'].every(t => fs.existsSync(f(t)) && fs.statSync(f(t)).size > 128)) continue;
  const P = readNpy(f('pose')), L = readNpy(f('left_hand')), Rh = readNpy(f('right_hand'));
  const T = Math.min(P.shape[0], L.shape[0], Rh.shape[0]), frames = [];
  for (let t = 0; t < T; t++) { const pose = pts(P, t); frames.push({ pose: valid(pose) ? pose : null, hands: [pts(L, t), pts(Rh, t)].filter(valid) }); }
  const D = RATE ? drop(frames) : frames; const a = feats(D, 0), b = feats(D, MAXG), c = feats(frames, 0); if (!a || !b || !c) continue;
  const tc = top(model.probs(c.x)); CL[0] += tc[0] === lab.get(sign); CL[1] += tc.slice(0, 5).includes(lab.get(sign));
  const y = lab.get(sign); n++;
  const ta = top(model.probs(a.x)), tb = b.n ? top(model.probs(b.x)) : ta;
  const ra = [ta[0] === y, ta.includes(y)], rb = [tb[0] === y, tb.includes(y)];
  for (const m of [0, 1]) { A[m] += ra[m]; B[m] += rb[m]; gain[m] += rb[m] && !ra[m]; loss[m] += ra[m] && !rb[m]; }
  if (b.n) { withGap++; totFilled += b.n; for (const m of [0, 1]) { G[m] += ra[m]; Bg[m] += rb[m]; } }
}
const bin = (k, w) => { let c = 0, s = 0; for (let i = 0; i <= k; i++) { c = i ? c * (w - i + 1) / i : 1; s += c; } return w ? 2 * Math.min(1, s / 2 ** w) : 1; };
console.log(`sans perte (référence) : top-1 ${(100 * CL[0] / n).toFixed(2)} %, top-5 ${(100 * CL[1] / n).toFixed(2)} % · pertes simulées ${RATE}`);
console.log(`trous ≤ ${MAXG} images : ${n} gestes de test, ${withGap} (${(100 * withGap / n).toFixed(1)} %) avec au moins un trou comblé, ${totFilled} images comblées`);
for (const m of [0, 1]) console.log(`top-${m ? 5 : 1} : ${A[m]}/${n} (${(100 * A[m] / n).toFixed(2)} %) → ${B[m]}/${n} (${(100 * B[m] / n).toFixed(2)} %)  +${gain[m]}/-${loss[m]}  p≈${bin(Math.min(gain[m], loss[m]), gain[m] + loss[m]).toFixed(4)} · sur les gestes à trou : ${G[m]} → ${Bg[m]} / ${withGap}`);
