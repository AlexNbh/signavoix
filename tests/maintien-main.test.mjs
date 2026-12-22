// Main perdue 1 à 3 images par MediaPipe : la dernière position est gardée (au plus 3 images et 250 ms),
// puis la main redevient absente. Une main revue remplace aussitôt la position gardée.
import { holdHands, newHold, HOLD_FRAMES } from '../features.js';
const A = [{ x: 0.1, y: 0.2, z: 0 }], B = [{ x: 0.5, y: 0.5, z: 0 }];
const st = newHold(), pb = []; let t = 0;
const step = (slots, dt = 33) => { t += dt; return holdHands(slots, st, t); };
if (step([A, null])[0] !== A) pb.push('main vue non rendue');
for (let k = 1; k <= HOLD_FRAMES; k++) if (step([null, null])[0] !== A) pb.push(`perte ${k} non comblée`);
if (step([null, null])[0] !== null) pb.push('main gardée trop longtemps (images)');
step([A, null]); if (step([null, null], 300)[0] !== null) pb.push('main gardée trop longtemps (temps)');
step([A, null]); step([null, null]); if (step([B, null])[0] !== B) pb.push('nouvelle main non prise');
if (step([null, null])[1] !== null) pb.push('main jamais vue inventée');
console.log(pb.length ? 'maintien de la main : ÉCHEC ' + pb.join(', ') : 'maintien de la main : OK');
// Téléphone lent (15 images/s, 67 ms entre images) : les 3 images perdues sont aussi comblées.
{ const s2 = newHold(); let t2 = 0, n = 0; holdHands([A, null], s2, t2);
  for (let k = 0; k < 3; k++) { t2 += 67; if (holdHands([null, null], s2, t2)[0] === A) n++; }
  console.log(n === 3 ? 'maintien à 15 images/s : OK (3/3)' : `maintien à 15 images/s : ÉCHEC (${n}/3)`); }
