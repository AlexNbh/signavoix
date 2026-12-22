// SignaVoix — reconnaissance de signes sur l'appareil + voix du téléphone.
// Compatible iOS Safari 16.4+ et Android Chrome. Aucune donnée ne quitte le téléphone.
import { FilesetResolver, HandLandmarker, PoseLandmarker, FaceLandmarker } from './vendor/vision_bundle.mjs';
import { DIM, FULL, N, FACE_ANCHORS, bodyFrame, assignHands, frameFeatures, faceExtra, isResting, motionOf, resample, holdHands, newHold } from './features.js';
import { loadBaseModel } from './model.js';
import { loadSpeller } from './spell.js';
import { rawFrame, resampleRaw, encodeRaw, sampleFromRaw } from './raw.js';
import { kvGet, kvSet, kvDel, writer } from './kv.js';
import { rankVoices, recLang, sosRegion } from './voices.js';
import { forSpeech } from './parle.js';
import { osTextScale, defaultTextSize } from './textscale.js';
import { loadDict } from './dict.js';
import { loadWords } from './words.js';
import { loadContext } from './ctx.js';
import { loadCollect } from './collect.js';
const usage = loadContext(); // enchaînements de mots de la personne
import qrcode from './vendor/qrcode.mjs';
import { ls } from './store.js';

const $ = id => document.getElementById(id);
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const params = new URLSearchParams(location.search);

/* ---------------- Stockage local ---------------- */
const store = {
  get(k, d) { try { const v = ls.getItem('sv_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { ls.setItem('sv_' + k, JSON.stringify(v)); } catch {} }
};
const settings = Object.assign({
  voiceURI: '', pitch: 1, rate: 1.05, mode: 'word', hold: 350, strict: 2, showSkel: true, vibrate: true, facing: 'user', leftHanded: false, useBase: true, textSize: 24
}, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
// Tant que la personne n'a pas choisi elle-même, la transcription suit la taille de texte du téléphone.
if (!settings.textSizeSet) { try { settings.textSize = defaultTextSize(osTextScale()); } catch {} }
// vocab : [{id, text, samples:[Float32 frames as arrays], thr}]
// Signes enregistrés dans un ancien format (avant l'ajout du visage, par ex.) : on garde la liste
// des mots, seuls les exemples sont à refaire.
// Depuis cette version, chaque exemple garde aussi ses points bruts (v.raw) : les caractéristiques
// sont recalculées au chargement, donc une amélioration future ne fait plus rien perdre.
function restore(v) {
  const raw = v.raw || [], auto = v.auto || [], out = [], keep = [], kAuto = [];
  (v.samples || raw).forEach((x, i) => {
    const smp = raw[i] ? sampleFromRaw(raw[i]) : x;
    if (smp?.[0]?.length === FULL) { out.push(smp); keep.push(raw[i] || null); kAuto.push(!!auto[i]); }
  });
  const lost = (v.samples || raw).length && !out.length;
  v.samples = out; v.raw = keep; v.auto = kAuto; return lost;
}
// Remise à zéro demandée (décembre 2026) : on repart d'un vocabulaire vide, une seule fois.
if (ls.getItem('sv_reset') !== '2') {
  ['sv_vocab', 'sv_letters'].forEach(k => ls.removeItem(k)); ls.setItem('sv_reset', '2');
  await kvDel('vocab').catch(() => {});
}
// Signes appris : IndexedDB (voir kv.js). Ancienne copie dans localStorage : migrée puis effacée.
let vocab = [];
try {
  // délai de garde : certains Safari en navigation privée ne répondent jamais à indexedDB.open
  vocab = (await Promise.race([kvGet('vocab'), new Promise((_, rej) => setTimeout(() => rej(new Error('IndexedDB muette')), 3000))])) ?? null;
  if (vocab === null) {
    vocab = store.get('vocab', []);
    if (vocab.length) { await kvSet('vocab', vocab); ls.removeItem('sv_vocab'); }
  }
} catch { vocab = store.get('vocab', []); }
const toRelearn = vocab.filter(restore).map(v => v.text);
// on n'enregistre pas les caractéristiques quand les points bruts suffisent à les recalculer
const vocabWriter = writer('vocab', (e, data) => {
  // IndexedDB indisponible (navigation privée ancienne…) : localStorage, et on prévient si c'est plein
  try { ls.setItem('sv_vocab', JSON.stringify(data)); }
  catch { setStatus('Mémoire du téléphone pleine : ce signe n\'est pas enregistré. Exportez puis supprimez des signes.', 'bad'); }
});
const saveVocab = () => { askPersist(); return vocabWriter(vocab.map(v => ({ ...v, samples: v.samples.map((x, i) => v.raw?.[i] ? null : x) }))); };
// Demande au navigateur de ne pas effacer les données de l'app quand il manque de place.
// Safari efface les données d'un site non visité depuis 7 jours, sauf pour une app ajoutée à l'écran d'accueil.
let persistAsked = false;
function askPersist() { if (persistAsked || !vocab.length) return; persistAsked = true; navigator.storage?.persist?.().catch(() => {}); }
// auto = exemple appris pendant l'utilisation (signe reconnu et gardé), pas enregistré exprès :
// au plus 5 par signe, ils se renouvellent entre eux et ne remplacent jamais ceux de la personne (8 au plus).
function addSample(entry, s, auto = false) {
  const r = s.every(f => f.raw) ? encodeRaw(resampleRaw(s.map(f => f.raw))) : null;
  entry.raw ||= []; while (entry.raw.length < entry.samples.length) entry.raw.push(null);
  entry.auto ||= []; while (entry.auto.length < entry.samples.length) entry.auto.push(false);
  entry.samples.push(r ? sampleFromRaw(r) : resample(s).map(f => Array.from(f, x => Math.round(x * 1000) / 1000)));
  entry.raw.push(r); entry.auto.push(auto);
  const drop = i => { entry.samples.splice(i, 1); entry.raw.splice(i, 1); entry.auto.splice(i, 1); };
  if (entry.auto.filter(Boolean).length > 5) drop(entry.auto.indexOf(true));
  if (entry.auto.filter(x => !x).length > 8) drop(entry.auto.indexOf(false));
}

/* ---------------- Voix (sort du haut-parleur du téléphone) ---------------- */
const synth = window.speechSynthesis;
let voices = [];
let lastSpoken = '';
let speaking = false;

function loadVoices() {
  if (!synth) return;
  const all = synth.getVoices();
  if (!all.length) return;
  voices = rankVoices(all, navigator.languages || [navigator.language]);
  const sel = $('voiceSel');
  sel.innerHTML = voices.map((v, i) => `<option value="${i}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  const idx = Math.max(0, voices.findIndex(v => v.voiceURI === settings.voiceURI));
  sel.value = idx;
}
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); setTimeout(loadVoices, 600); setTimeout(loadVoices, 2000); }

// iPhone : le bouton silencieux coupe la synthèse vocale. Une piste audio silencieuse
// en boucle fait passer la page en mode « lecture », comme une vidéo : la voix sort alors
// même en mode silencieux. Sur Android cela garde simplement le canal audio actif.
let keepAlive;
function silentWavURL() {
  const sr = 8000, n = sr; // 1 s
  const b = new ArrayBuffer(44 + n * 2), d = new DataView(b);
  const w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  w(36, 'data'); d.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function unlockAudio() {
  // Doit être appelé dans un geste de l'utilisateur (toucher).
  try {
    if (!keepAlive) {
      keepAlive = new Audio(silentWavURL());
      keepAlive.loop = true; keepAlive.setAttribute('playsinline', '');
      keepAlive.volume = 0.01;
    }
    keepAlive.play().catch(() => {});
  } catch {}
  if (synth) {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0; synth.speak(u); // amorce : iOS n'autorise la voix qu'après un premier appel dans un geste
  }
}

// Un appel, Siri ou une autre app qui joue du son mettent la piste silencieuse en pause, et
// iOS refuse de la relancer hors d'un geste : en mode silencieux la voix serait coupée jusqu'au
// prochain « Commencer ». N'importe quel toucher sur l'écran la relance donc, sans rien d'autre.
function rearmAudio() { if (keepAlive && keepAlive.paused) keepAlive.play().catch(() => {}); }
for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, rearmAudio, { capture: true, passive: true });

function speak(text, { interrupt = false } = {}) {
  text = (text || '').trim();
  if (!text) return;
  lastSpoken = text; $('btnShow').hidden = false; $('quickShow').disabled = false;
  $('said').textContent = text; // toujours affiché aussi, lisible par l'interlocuteur
  if (!synth) { setStatus('Voix indisponible sur ce navigateur', 'bad'); return; }
  if (interrupt) synth.cancel();
  // Chrome Android peut rester « en pause » après une mise en veille
  if (synth.paused) synth.resume();
  const u = new SpeechSynthesisUtterance(forSpeech(text)); // « RDV » dit « rendez-vous » ; le texte affiché ne change pas
  const v = voices[+$('voiceSel').value];
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'fr-FR';
  u.pitch = settings.pitch; u.rate = settings.rate; u.volume = 1;
  let done = false, started = false;
  const finish = () => { if (done) return; done = true; speaking = synth.speaking; if (!speaking) { speakingUI(false); resumeListening(); } else watchSpeech(); };
  u.onstart = () => { started = true; speaking = true; speakingUI(true); voiceWarn(null); pauseListening(); watchSpeech(); };
  u.onend = finish;
  u.onerror = e => { if (!/interrupted|canceled/.test(e?.error || '')) voiceWarn(e?.error || 'erreur'); finish(); };
  synth.speak(u);
  // La personne sourde n'entend pas si la voix est sortie : si elle ne démarre pas, on le lui montre.
  let checks = 0;
  const check = () => { if (started || done) return; if (synth.speaking && ++checks < 4) return setTimeout(check, 3000); voiceWarn('silence'); };
  setTimeout(check, 3000);
  keepAlive?.play().catch(() => {});
}

// Safari (iPhone, Mac) ne déclenche pas toujours onend sur une phrase lancée juste après
// cancel() (WebKit 295518). Sans filet, l'écoute de l'interlocuteur resterait en pause
// pour toujours. On vérifie donc nous-mêmes, deux fois par seconde, si la voix s'est tue.
let speechWatch = 0;
// Pendant que le téléphone parle : un signe visible (la personne sourde ne l'entend pas).
function speakingUI(on) { $('said').classList.toggle('speaking', on); }
function voiceWarn(code) {
  const el = $('voiceWarn'); if (!el) return;
  el.hidden = !code; if (!code) return;
  el.textContent = 'La voix n\'est pas sortie. Touchez ↻ pour réessayer, ou montrez l\'écran. Vérifiez aussi le volume.';
  el.dataset.code = code; speakingUI(false);
  if (settings.vibrate) navigator.vibrate?.([200, 100, 200]);
}
function watchSpeech() {
  clearInterval(speechWatch);
  speechWatch = setInterval(() => {
    if (synth.speaking || synth.pending) return;
    clearInterval(speechWatch); speaking = false; speakingUI(false); resumeListening();
  }, 500);
}

/* Préréglages de voix : la « voix générée » de l'utilisateur */
const PRESETS = [
  { n: 'Neutre', p: 1, r: 1.05 }, { n: 'Grave', p: 0.7, r: 0.95 }, { n: 'Aiguë', p: 1.4, r: 1.05 },
  { n: 'Posée', p: 0.95, r: 0.85 }, { n: 'Dynamique', p: 1.1, r: 1.3 }
];
$('presets').innerHTML = PRESETS.map((p, i) => `<button data-p="${i}">${p.n}</button>`).join('');
$('presets').onclick = e => {
  const p = PRESETS[e.target.dataset.p]; if (!p) return;
  settings.pitch = p.p; settings.rate = p.r; syncSettingsUI(); saveSettings();
  speak(`Bonjour, voici ma voix ${p.n.toLowerCase()}.`, { interrupt: true });
};

/* ---------------- Écoute de l'interlocuteur (parole -> texte) ---------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec, listening = false, recPaused = false, finalTxt = '', recNetFail = 0;
// Annonce aux lecteurs d'écran (VoiceOver, TalkBack, plage braille des personnes sourdaveugles) :
// on ajoute seulement le nouveau texte. Remplacer tout #heard à chaque mot faisait relire la conversation entière.
function announce(t) {
  t = (t || '').trim(); if (!t) return;
  const box = $('heardLive'), sp = document.createElement('span'); sp.textContent = t + ' ';
  box.appendChild(sp); while (box.childNodes.length > 6) box.firstChild.remove();
}
function startListening() {
  if (!SR) {
    $('hear').hidden = false;
    $('heard').innerHTML = '<i>La transcription vocale n\'est pas disponible ici. ' +
      (IS_IOS ? 'Sur iPhone, ouvrez la page dans Safari (pas depuis l\'écran d\'accueil) et activez Siri / la dictée.' : 'Utilisez Chrome.') + '</i>';
    return;
  }
  // Région refusée une fois par le service (« language-not-supported ») : on n'y revient plus.
  const refused = (() => { try { return JSON.parse(ls.getItem('sv_recRefused') || '[]'); } catch { return []; } })();
  rec = new SR(); rec.lang = recLang(navigator.languages || [navigator.language], refused); rec.continuous = true; rec.interimResults = true;
  const me = rec; // une ancienne écoute (remplacée) ne doit plus rien toucher
  // On reconstruit le texte de la session à partir de tous les résultats, en enlevant les doublons
  // connus de Chrome Android : une phrase rendue deux fois (l'une avec une confiance de 0),
  // ou des résultats « cumulés » qui répètent le début de la phrase précédente.
  // base = texte d'avant cette session. Pris à onstart, sauf si des résultats sont déjà arrivés
  // (onstart en retard) : sinon la première phrase serait comptée deux fois.
  let base = finalTxt, sessRes = false;
  rec.onstart = () => { if (rec !== me) return; if (!sessRes) base = finalTxt; recNetFail = 0; };
  rec.onresult = e => {
    if (rec !== me) return;
    sessRes = true;
    const finals = []; let interim = '';
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i], t = (r[0]?.transcript || '').trim(), c = r[0]?.confidence;
      if (!t) continue;
      if (!r.isFinal) { interim += ' ' + t; continue; }
      const last = finals[finals.length - 1]; // pas .at() : absent avant iOS 15.4
      if (last && t.toLowerCase().startsWith(last.t.toLowerCase()) && (t.length > last.t.length || c === 0 || last.c === 0)) finals[finals.length - 1] = { t, c: Math.max(c || 0, last.c || 0) };
      else if (last && last.t.toLowerCase().startsWith(t.toLowerCase()) && (c === 0 || last.c === 0)) continue;
      else finals.push({ t, c });
    }
    const sess = finals.map(f => f.t).join(' ');
    const before = finalTxt;
    finalTxt = (base + ' ' + sess).trim().split(/\s+/).slice(-60).join(' ');
    if (finalTxt !== before) { // ce qui vient d'être compris pour de bon (pas les mots provisoires)
      // la fin de l'ancien texte = le début du nouveau (le texte garde ses 60 derniers mots) : le reste est nouveau
      const bw = before.split(/\s+/).filter(Boolean), aw = finalTxt.split(/\s+/);
      let j = 0; while (j < bw.length && bw.slice(j).join(' ') !== aw.slice(0, bw.length - j).join(' ')) j++;
      announce(j < bw.length ? aw.slice(bw.length - j).join(' ') : sess); // texte corrigé : on redit la phrase en cours
    }
    interim = interim.trim();
    if (interim && sess && sess.toLowerCase().endsWith(interim.toLowerCase())) interim = '';
    recNetFail = 0;
    $('heard').innerHTML = heardHTML(finalTxt) + (interim ? ' <i>' + esc(interim) + '</i>' : '');
    $('hear').scrollTop = 1e6;
  };
  rec.onerror = e => {
    if (rec !== me) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { stopListening(); $('heard').innerHTML = '<i>Micro refusé. Autorisez le micro dans les réglages du navigateur.</i>'; $('hear').hidden = false; announce($('heard').textContent); }
    else if (e.error === 'network') { recNetFail++; $('heard').innerHTML = heardHTML(finalTxt) + ' <i class="neterr">Transcription impossible sans réseau : elle passe par les serveurs de Google ou d\'Apple. Nouvel essai dans quelques secondes…</i>'; if (recNetFail === 1) announce(document.querySelector('#heard .neterr').textContent); }
    else if (e.error === 'language-not-supported' && rec.lang !== 'fr-FR') { // région inconnue du service : retour au français de France
      try { ls.setItem('sv_recRefused', JSON.stringify([...refused, rec.lang])); } catch {}
      rec.lang = 'fr-FR'; // onend relance l'écoute avec cette langue
    }
    else if (e.error === 'audio-capture') { stopListening(); $('heard').innerHTML = '<i>Aucun micro disponible (il est peut-être utilisé par une autre application).</i>'; $('hear').hidden = false; announce($('heard').textContent); }
  };
  // Safari et Chrome coupent l'écoute après un silence : on relance tant que l'utilisateur ne l'a pas arrêtée
  // Sans réseau, on espace les essais (5 s, puis jusqu'à 30 s) au lieu de relancer 4 fois par seconde.
  rec.onend = () => { if (rec !== me) return; if (sessRes) base = finalTxt; sessRes = false; if (listening && !recPaused) setTimeout(() => { try { rec.start(); } catch {} }, recNetFail ? Math.min(30000, 5000 * recNetFail) : 250); };
  listening = true; recPaused = false;
  try { rec.start(); } catch {}
  $('hear').hidden = false; $('btnListen').setAttribute('aria-pressed', 'true');
  if (!finalTxt) $('heard').innerHTML = '<i>J\'écoute…</i>';
}
function stopListening() { listening = false; try { rec?.stop(); } catch {} $('btnListen').setAttribute('aria-pressed', 'false'); $('hear').hidden = true; }
// Pendant que le téléphone parle, on n'écoute pas : sinon il transcrirait sa propre voix
function pauseListening() { if (listening && rec) { recPaused = true; try { rec.abort(); } catch {} } }
// Nouvelle instance après chaque phrase dite : sur iPhone, une reconnaissance qui a vu jouer du son
// peut ne plus rien rendre, sans erreur (WebKit 321436) ; une instance neuve repart normalement.
function resumeListening() { if (listening && rec && recPaused) { recPaused = false; setTimeout(() => { if (listening && !recPaused) startListening(); }, 300); } }
$('btnListen').onclick = () => listening ? stopListening() : startListening();
$('hear').onclick = e => {
  const b = e.target.closest('.hw'); if (b) { showSign(dict.find(b.dataset.k)); return; } // un mot entendu : son signe en LSF
  finalTxt = ''; $('heard').innerHTML = '<i>J\'écoute…</i>';
  if (listening && !recPaused) try { rec.abort(); } catch {} // nouvelle session : les résultats déjà reçus ne reviennent pas
};
// Les mots entendus qui existent dans le dictionnaire LSF deviennent touchables : la personne sourde
// voit le signe (sa langue) et la personne entendante peut apprendre à le faire.
function heardHTML(txt) {
  if (!dict) return esc(txt);
  return dict.tokens(txt).map(x => x.m ? `<button class="hw" data-k="${esc(x.m.mot)}">${esc(x.t)}</button>` : esc(x.t)).join(' ');
}

/* ---------------- Caméra + détection des mains ---------------- */
const video = $('cam'), canvas = $('overlay'), ctx = canvas.getContext('2d');
let landmarker, poser, facer, base, speller, words, spelling = false, stream, running = false;

async function fetchWithProgress(url, onP) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 7.8e6;
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const reader = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onP(Math.min(1, got / total)); }
  const out = new Uint8Array(got); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

async function loadModel() {
  const msg = $('loadMsg');
  msg.textContent = 'Chargement du moteur…';
  const [fileset, buf] = await Promise.all([
    FilesetResolver.forVisionTasks(new URL('vendor/wasm', location.href).href.replace(/\/$/, '')),
    fetchWithProgress('vendor/hand_landmarker.task', p => msg.textContent = `Chargement du modèle de mains : ${Math.round(p * 100)} %`)
  ]);
  const opts = d => ({
    baseOptions: { modelAssetBuffer: buf, delegate: d }, runningMode: 'VIDEO', numHands: 2,
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
  });
  try { landmarker = await HandLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch (e) { console.warn('GPU indisponible, passage CPU', e); landmarker = await HandLandmarker.createFromOptions(fileset, opts('CPU')); }
  // Buste (épaules, tête) : sert de repère pour l'emplacement des mains. Facultatif.
  msg.textContent = 'Chargement du repère du corps…';
  try {
    const pbuf = new Uint8Array(await (await fetch('vendor/pose_landmarker_lite.task')).arrayBuffer());
    const popts = d => ({ baseOptions: { modelAssetBuffer: pbuf, delegate: d }, runningMode: 'VIDEO', numPoses: 1 });
    try { poser = await PoseLandmarker.createFromOptions(fileset, popts('GPU')); }
    catch { poser = await PoseLandmarker.createFromOptions(fileset, popts('CPU')); }
  } catch (e) { console.warn('Buste indisponible', e); }
  // Visage détaillé : 478 points + expressions. Facultatif aussi.
  msg.textContent = 'Chargement du visage…';
  try {
    const fbuf = new Uint8Array(await (await fetch('vendor/face_landmarker.task')).arrayBuffer());
    const fopts = d => ({ baseOptions: { modelAssetBuffer: fbuf, delegate: d }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { facer = await FaceLandmarker.createFromOptions(fileset, fopts('GPU')); }
    catch { facer = await FaceLandmarker.createFromOptions(fileset, fopts('CPU')); }
  } catch (e) { console.warn('Visage indisponible', e); }
  base = await loadBaseModel();
  speller = await loadSpeller();
  words = await loadWords(); feedWords();
  dict = await loadDict(); initDict();
  $('btnSpell').hidden = !speller;
  base?.applyNames();
  msg.textContent = '';
}

async function startCamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: settings.facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, max: 60 } }
  });
  video.srcObject = stream;
  video.setAttribute('playsinline', ''); video.muted = true; // indispensable sur iPhone
  await video.play();
  const mirror = settings.facing === 'user';
  video.classList.toggle('mirror', mirror); canvas.classList.toggle('mirror', mirror);
}

let wakeLock;
// Écran allumé pendant qu'on signe (sinon l'iPhone se verrouille après 30 s sans toucher l'écran).
// Si le système relâche le verrou (économie d'énergie…), on le reprend, 3 fois par minute au plus.
// S'il est impossible à tenir, on explique une fois comment régler le verrouillage automatique.
let wakeRetries = [];
function iosVersion() { const m = /(?:iPhone|iPad|iPod).*? OS (\d+)_(\d+)/.exec(navigator.userAgent); return m ? +m[1] + m[2] / 100 : 0; }
function wakeLockUnusable() {
  if (!navigator.wakeLock) return true;
  const ios = iosVersion(), standalone = navigator.standalone || matchMedia?.('(display-mode: standalone)').matches;
  return !!(ios && standalone && ios < 18.04); // bug WebKit 254545 : sans effet dans les applis d'écran d'accueil avant iOS 18.4
}
function awakeTip() {
  if (ls.getItem('sv_awakeTip')) return;
  const el = $('awakeTip'); if (!el) return;
  el.querySelector('span').textContent = iosVersion()
    ? 'Pour que l\'écran ne s\'éteigne pas pendant que vous signez : Réglages › Luminosité et affichage › Verrouillage automatique › Jamais (pensez à le remettre après).'
    : 'Pour que l\'écran ne s\'éteigne pas pendant que vous signez, allongez la mise en veille de l\'écran dans les réglages du téléphone.';
  el.hidden = false;
}
async function keepAwake() {
  if (wakeLockUnusable()) { awakeTip(); return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener?.('release', () => {
      const now = Date.now(); wakeRetries = wakeRetries.filter(t => now - t < 60000);
      if (running && document.visibilityState === 'visible' && wakeRetries.length < 3) { wakeRetries.push(now); setTimeout(keepAwake, 1000); }
    });
  } catch { awakeTip(); }
}
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && running) {
    keepAwake();
    // iOS coupe la caméra en arrière-plan : on la relance
    if (!stream || stream.getVideoTracks().every(t => t.readyState === 'ended')) { try { await startCamera(); } catch {} }
    if (synth?.paused) synth.resume();
  }
});

/* ---------------- Filtre One Euro : lissage sans retard ---------------- */
class OneEuro {
  constructor(minCut = 1.6, beta = 0.08, dCut = 1) { this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; this.t = 0; }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  f(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, (t - this.t) / 1000); this.t = t;
    const dx = (x - this.x) / dt; this.dx += OneEuro.a(this.dCut, dt) * (dx - this.dx);
    const cut = this.minCut + this.beta * Math.abs(this.dx);
    this.x += OneEuro.a(cut, dt) * (x - this.x); return this.x;
  }
}
const filters = [[], []], poseF = [];
for (const F of filters) for (let i = 0; i < 63; i++) F.push(new OneEuro());
for (let i = 0; i < 33 * 2; i++) poseF.push(new OneEuro(1, 0.05));
const faceF = []; for (let i = 0; i < FACE_ANCHORS.length * 2; i++) faceF.push(new OneEuro(1.2, 0.05));
const lastSeen = [0, 0]; const handHold = newHold();

/* ---------------- Comparaison de gestes : DTW sur séquences rééchantillonnées ---------------- */
// Poids par caractéristique, appris sur les signes de la personne : ce qui DISTINGUE ses signes
// (ex. bouche ou menton) compte plus, ce qui est pareil partout (forme de main commune) compte moins.
let FW = new Float32Array(FULL).fill(1);
function fd(a, b) { let s = 0; for (let k = 0; k < FULL; k++) { const d = a[k] - b[k]; s += FW[k] * d * d; } return Math.sqrt(s); }
function learnWeights() {
  FW = new Float32Array(FULL).fill(1);
  const cls = compiled.filter(c => c.S.length >= 2); if (cls.length < 2) return;
  const W = new Float64Array(FULL), B = new Float64Array(FULL);
  for (let t = 0; t < N; t++) {
    const means = cls.map(c => { const m = new Float64Array(FULL); for (const S of c.S) for (let k = 0; k < FULL; k++) m[k] += S[t][k] / c.S.length; return m; });
    cls.forEach((c, i) => { for (const S of c.S) for (let k = 0; k < FULL; k++) W[k] += (S[t][k] - means[i][k]) ** 2 / (c.S.length - 1) / cls.length / N; });
    for (let k = 0; k < FULL; k++) { let mu = 0; for (const m of means) mu += m[k] / means.length; for (const m of means) B[k] += (m[k] - mu) ** 2 / means.length / N; }
  }
  let eps = 0; for (let k = 0; k < FULL; k++) eps += (W[k] + B[k]) / FULL; eps = eps * 0.1 + 1e-4;
  let sum = 0;
  for (let k = 0; k < FULL; k++) { FW[k] = Math.min(3, Math.max(0.4, Math.sqrt((B[k] + eps) / (W[k] + eps)))); sum += FW[k]; }
  for (let k = 0; k < FULL; k++) FW[k] *= FULL / sum; // même échelle moyenne : les seuils restent valables
}
const BAND = 7, SKIP = 8, SKIP_COST = 0.35; // SKIP : début du geste qu'on peut ignorer (transition depuis le signe précédent)
const D = new Float32Array((N + 1) * (N + 1)), PL = new Uint8Array((N + 1) * (N + 1));
// DTW à début libre : le geste mesuré (A) peut commencer jusqu'à SKIP images « en retard » sur l'exemple (B).
// Coût moyen par étape du chemin, pour comparer équitablement des alignements de longueurs différentes.
function dtw(A, B, cutoff = Infinity, openBegin = true) {
  D.fill(Infinity); PL.fill(0);
  const W = N + 1;
  // le geste peut avoir un début en trop (transition) ou manquant ; sauter coûte un peu, pour ne pas
  // ignorer un début qui compte (la main posée sur la bouche ou le menton avant de partir)
  D[0] = 0;
  if (openBegin) for (let i = 1; i <= SKIP; i++) { D[i * W] = i * SKIP_COST; PL[i * W] = i; D[i] = i * SKIP_COST; PL[i] = i; }
  for (let i = 1; i <= N; i++) {
    let rowMin = Infinity;
    for (let j = Math.max(1, i - BAND - (openBegin ? SKIP : 0)); j <= Math.min(N, i + BAND + (openBegin ? SKIP : 0)); j++) {
      const c = fd(A[i - 1], B[j - 1]);
      let p = (i - 1) * W + j - 1, best = D[p]; // diagonale
      if (D[(i - 1) * W + j] < best) { p = (i - 1) * W + j; best = D[p]; }
      if (D[i * W + j - 1] < best) { p = i * W + j - 1; best = D[p]; }
      if (best === Infinity) continue;
      const k = i * W + j; D[k] = best + c; PL[k] = PL[p] + 1;
      const avg = D[k] / PL[k]; if (avg < rowMin) rowMin = avg;
    }
    if (rowMin > cutoff * 1.5) return Infinity; // abandon anticipé : rapide même avec beaucoup de signes
  }
  const k = N * W + N; return PL[k] ? D[k] / PL[k] : Infinity;
}
const toF32 = s => s.map(f => Float32Array.from(f));
let compiled = []; // vocab compilé en Float32Array
function compile() { compiled = vocab.filter(v => v.samples.length).map(v => ({ v, S: v.samples.map(toF32) })); learnWeights(); calibrateAll(); feedWords(); }

// Seuils d'acceptation : on tient compte de la variabilité des exemples d'un signe (spread)
// ET de la distance au signe connu le plus proche (nearest) : un signe très différent des autres
// peut être accepté plus largement, deux signes proches demandent plus de précision.
function calibrateAll() {
  for (const a of compiled) {
    let s = 0, n = 0, near = Infinity;
    for (let i = 0; i < a.S.length; i++) for (let j = i + 1; j < a.S.length; j++) { s += dtw(a.S[i], a.S[j], Infinity, false); n++; }
    let who = null;
    for (const b of compiled) if (b !== a) for (const x of a.S) for (const y of b.S) { const d = dtw(x, y, Infinity, false); if (d < near) { near = d; who = b.v; } }
    a.v.spread = n ? s / n : 0.6; a.v.nearest = near; a.v.nearestText = who?.text;
  }
}
function calibrate() {} // conservé pour compatibilité : le calibrage se fait dans compile()
compile();

function classifyPersonal(seq) {
  if (!compiled.length) return null;
  const A = resample(seq);
  const best = new Map();
  for (const { v, S } of compiled) {
    for (const B of S) {
      const d = dtw(A, B, 6);
      if (d < (best.get(v.id)?.d ?? Infinity)) best.set(v.id, { v, d });
    }
  }
  // contexte : un signe que la personne enchaîne souvent après le mot d'avant est un peu favorisé (au plus 18 %)
  const prev = phraseDone ? null : phraseWords[phraseWords.length - 1];
  for (const x of best.values()) x.d *= 1 - 0.06 * Math.min(3, Math.log1p(usage.count(prev, x.v.text)));
  const ranked = [...best.values()].sort((a, b) => a.d - b.d);
  if (!ranked.length || !isFinite(ranked[0].d)) return null;
  const top = ranked[0], v = top.v, k = settings.strict / 2; // exigence : 0,6 (stricte) à 1,5 (souple)
  const thr = Math.max(0.8, v.spread * 4, Math.min(isFinite(v.nearest) ? v.nearest * 0.5 : 1.4, 2.2)) * k;
  const margin = ranked[1] ? ranked[1].d / top.d : 2;
  const conf = Math.max(0, Math.min(1, 1 - top.d / thr));
  return { v, d: top.d, thr, conf, ok: top.d < thr && margin > 1.2, src: 'perso' };
}
// Deux niveaux : les signes appris par l'utilisateur passent en priorité (c'est SA façon de signer),
// puis le vocabulaire de base pré-entraîné, accepté seulement s'il est sûr de lui.
function classify(seq) {
  if (seq.length < 4) return null;
  const r1 = classifyPersonal(seq);
  if (r1?.ok) return r1;
  if (base && settings.useBase) {
    const r = base.predict(seq, { leftHanded: settings.leftHanded });
    const need = 0.35 + 0.15 * (3 - settings.strict); // exigence : 0,6 (stricte) à 0,35 (souple)
    const ok = r.p > need && r.p > r.p2 * 1.8;
    const r2 = { v: { id: 'base:' + r.label.gloss, text: r.label.text }, conf: r.p, ok, src: 'base', top: r.top };
    if (ok || !r1 || r2.conf > r1.conf) return r2;
  }
  return r1;
}

/* ---------------- Découpage automatique des signes ---------------- */
// Un signe commence quand les mains bougent, se termine par une courte pause immobile
// ou quand les mains sortent du champ. Pas de bouton : on signe naturellement.
// Seuils de mouvement adaptés à chaque téléphone : on mesure en continu le « tremblement »
// de base de la détection (caméra, lumière, appareil) et on place les seuils au-dessus.
let MOVE_ON = 0.06, MOVE_OFF = 0.028; // prudent tant que la caméra n'est pas mesurée
const noise = { vals: [], n: 0 };
function adapt(m) {
  if (window.__fixedThresholds) return; // tests uniquement
  // ~10 s d'historique, et seulement les moments les plus calmes (10 %) : signer sans
  // s'arrêter ne doit pas faire croire que la caméra tremble
  noise.vals.push(m); if (noise.vals.length > 450) noise.vals.shift();
  if (++noise.n % 15 || noise.vals.length < 30) return;
  const v = [...noise.vals].sort((a, b) => a - b), floor = v[Math.floor(v.length * 0.1)];
  // plafonds : sous la vitesse médiane d'un vrai signe (≈0,044, mesurée sur le corpus LSFB)
  MOVE_OFF = Math.min(0.034, Math.max(0.02, floor * 2.2));
  MOVE_ON = Math.min(0.06, Math.max(0.04, MOVE_OFF * 1.8));
}
const seg = { keepMsg: 0, evalEvery: 110, buf: [], bt: [], prev: null, stillSince: 0, lostSince: 0, moved: false, armed: true, lastEval: 0, lastHands: 0 };
let phraseWords = [];

// Tout est mesuré en TEMPS, pas en images : 30 ou 60 im/s donnent les mêmes seuils.
// Mouvement mesuré sur ≈130 ms, ramené à « par 1/30 s » : un vrai geste avance dans une direction,
// le tremblement de la détection va dans tous les sens et s'annule.
const FR = 1000 / 30, WIN_MS = 133, PRE_MS = 270, hist = [], preroll = [];
let lastT = 0;
function onFrame(feat, present, t) {
  const dtn = Math.min(3, Math.max(0.2, (t - (lastT || t - FR)) / FR)); lastT = t; // durée de cette image, en 1/30 s
  if (!present) { hist.length = 0; preroll.length = 0; }
  else {
    hist.push({ f: feat, t }); while (hist.length > 2 && t - hist[1].t >= WIN_MS) hist.shift();
    preroll.push({ f: feat, t }); while (preroll.length && t - preroll[0].t > PRE_MS) preroll.shift();
  }
  const h0 = hist[0];
  const m = !present || hist.length < 2 ? 0 : motionOf(feat, h0.f) / Math.max(1, (t - h0.t) / FR);
  seg.prev = present ? feat : null;
  if (present) seg.path = (seg.path || 0) + m * dtn;

  if (!present) {
    seg.prevPresent = false;
    if (!seg.lostSince) seg.lostSince = t;
    if (seg.buf.length && t - seg.lostSince > 160) endSegment('mains baissées');
    if (seg.lastHands && t - seg.lostSince > 1100) { seg.lastHands = 0; endPhrase(); }
    seg.armed = true; if ((seg.keepMsg -= dtn) <= 0) showGuess(null);
    return;
  }
  seg.lostSince = 0; seg.lastHands = t;
  if (seg.prevPresent) adapt(m);
  seg.prevPresent = true;
  if (settings.diag) diag(m);

  if (m > MOVE_ON) {
    seg.stillSince = 0;
    // reprise après une pause : on garde les ~0,25 s précédentes, le début lent du signe
    if (!seg.armed && !seg.buf.length) { seg.armed = true; seg.path = m; const p = preroll.slice(0, -1); seg.buf = p.map(e => e.f); seg.bt = p.map(e => e.t); }
  }
  else if (m < MOVE_OFF) { if (!seg.stillSince) seg.stillSince = t; }

  if (seg.armed) {
    seg.buf.push(feat); seg.bt.push(t);
    if (m > MOVE_ON) seg.moved = true;
    while (t - seg.bt[0] > 5000) { seg.buf.shift(); seg.bt.shift(); } // 5 s max
    const dur = t - seg.bt[0];
    // Pause immobile après un mouvement = fin du signe
    if (seg.moved && seg.stillSince && t - seg.stillSince > settings.hold && dur >= 230) {
      endSegment('pause'); seg.armed = false;
    } else if (!seg.moved && seg.stillSince && t - seg.stillSince > settings.hold * 2.2 && dur >= 370) {
      // signe statique (lettre, forme de main tenue) : la main apparaît déjà formée et reste immobile
      endSegment('tenue'); seg.armed = false;
    } else if (t - seg.lastEval > seg.evalEvery && dur >= 170 && !training) {
      // aperçu en direct ; sur un téléphone lent on l'espace pour ne jamais ralentir la caméra
      const c0 = performance.now(); seg.lastEval = t; seg.keepMsg = 0;
      const g = knowsSomething() ? classify(trimStill(seg.buf, seg.bt)) : null;
      if (g?.v) showGuess(g); else if (seg.moved) { $('guessTxt').textContent = '● Geste en cours…'; $('guessBar').style.width = '0'; }
      seg.evalEvery = Math.max(110, (performance.now() - c0) * 5);
    }
  }
}
function trimStill(buf, bt) { // retire l'immobilité finale pour comparer le geste lui-même
  let e = buf.length, j = e - 1;
  for (;;) {
    while (j > 0 && bt[e - 1] - bt[j] < WIN_MS) j--;
    if (j <= 0 || bt[e - 1] - bt[0] < 200 + WIN_MS) break;
    if (motionOf(buf[e - 1], buf[j]) / ((bt[e - 1] - bt[j]) / FR) >= MOVE_OFF * 0.5) break;
    e--;
  }
  // garde ≈100 ms d'immobilité finale
  let k = e; while (k < buf.length && bt[k] - bt[e - 1] < 100) k++;
  return buf.slice(0, k);
}
function endSegment() {
  const dur = seg.bt.length ? seg.bt[seg.bt.length - 1] - seg.bt[0] : 0;
  const s = trimStill(seg.buf, seg.bt), path = seg.path || 0; seg.buf = []; seg.bt = []; seg.moved = false; seg.stillSince = 0; seg.path = 0;
  if (s.length < 4 || dur < 140 || path < MOVE_ON * 6) { window.__segLog?.push({ rej: [s.length, dur | 0, +path.toFixed(3), +MOVE_ON.toFixed(3)] }); return; } // trop peu de déplacement : du bruit, pas un signe
  if (training) return trainSample(s);
  if (!knowsSomething()) { // rien à reconnaître : on le dit clairement au lieu de rester muet
    say('Je ne connais encore aucun signe : touchez « Apprendre un signe »', 90);
    $('btnLearn').classList.add('pulse'); return;
  }
  const r = classify(s);
  window.__segLog?.push({ n: s.length, text: r?.v?.text, ok: r?.ok, d: r?.d, thr: r?.thr, conf: r?.conf, top: r?.top?.map(c => [c.label.text, +c.p.toFixed(3)]) }); // tests
  showGuess(null);
  if (r?.ok) { hideChoices(); accept(r.v.text); learnLater(r, s); }
  else if (r?.top && showChoices(r.top, s)) say('Pas sûr : touchez le bon mot', 120);
  else say('Signe non reconnu : refaites-le plus nettement, ou apprenez-le', 60);
}
// Apprendre en utilisant : un signe personnel reconnu, que la personne n'efface pas (⌫) dans les 4 s,
// devient un exemple de plus — l'app suit l'évolution de sa façon de signer (vitesse, cadrage, fatigue).
// Seulement s'il est reconnu avec assurance, et s'il apporte du neuf (pas une copie d'un exemple existant).
// Effacé aussitôt : c'était une erreur ; si un exemple appris tout seul en est la cause, il est retiré.
let pending = null;
function learnLater(r, s) {
  confirmPending(); if (r.src !== 'perso') return;
  pending = { r, s, n: phraseWords.length, timer: setTimeout(confirmPending, 4000) };
}
function confirmPending() {
  const p = pending; pending = null; if (!p) return; clearTimeout(p.timer);
  const { r, s } = p, v = r.v;
  if (!vocab.includes(v) || r.d > r.thr * 0.85 || r.d < Math.max(0.05, (v.spread || 0.3) * 0.6)) return;
  // en signant à la suite, le geste capté contient souvent la fin du signe d'avant : la comparaison en
  // direct l'ignore (début libre), mais un exemple doit être propre du début à la fin. On compare donc sans
  // ce début libre : il doit rester aussi proche que les exemples entre eux.
  const A = resample(s), c = compiled.find(x => x.v === v); if (!c) return;
  const whole = Math.min(...c.S.map(S => dtw(A, S, Infinity, false)));
  if (whole > Math.max(r.d * 1.25, (v.spread || 0.3) * 2.5)) { window.__autoLog?.push('~' + v.text); return; }
  addSample(v, s, true); saveVocab(); compile();
  window.__autoLog?.push(v.text); // tests
}
function rejectPending() {
  const p = pending; pending = null; if (!p) return false; clearTimeout(p.timer);
  const v = p.r.v, A = resample(p.s);
  // l'exemple appris tout seul le plus proche de ce geste raté : c'est lui qui a trompé l'app
  let worst = -1, wd = Infinity;
  (v.auto || []).forEach((au, i) => { if (!au) return; const d = dtw(A, v.samples[i]); if (d < wd) { wd = d; worst = i; } });
  if (worst >= 0 && wd <= p.r.d * 1.05) { v.samples.splice(worst, 1); v.raw.splice(worst, 1); v.auto.splice(worst, 1); saveVocab(); compile(); window.__autoLog?.push('-' + v.text); }
  return true;
}

// Signe incertain : on propose les mots les plus probables. Un toucher le fait dire,
// ET garde ce geste comme exemple personnel : l'app apprend la façon de signer de la personne.
let choiceTimer = 0;
function showChoices(top, s) {
  const c = top.filter(x => x.p > 0.03).slice(0, 3); if (!c.length) return false;
  const box = $('choices');
  box.innerHTML = '<small>Vouliez-vous dire :</small>' + c.map((x, i) => `<button data-i="${i}">${esc(x.label.text)}</button>`).join('') + '<button class="no">Aucun</button>';
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    hideChoices(); seg.keepMsg = 0; showGuess(null);
    if (b.classList.contains('no')) return;
    const text = c[+b.dataset.i].label.text;
    let entry = vocab.find(v => v.text.toLowerCase() === text.toLowerCase());
    if (!entry) { entry = { id: Date.now().toString(36), text, samples: [] }; vocab.push(entry); }
    addSample(entry, s);
    saveVocab(); compile();
    accept(text);
  };
  box.hidden = false; clearTimeout(choiceTimer); choiceTimer = setTimeout(hideChoices, 15000);
  return true;
}
/* ---------------- Épeler (alphabet LSF) ---------------- */
let spellWord = [], spellLast = 0;
function setSpelling(on) {
  spelling = on; spellWord = []; speller?.reset(); renderSpell();
  $('btnSpell').setAttribute('aria-pressed', on); $('btnSpell').classList.toggle('on', on);
  seg.buf = []; seg.bt = []; seg.moved = false;
  say(on ? 'Épelez lettre par lettre, puis baissez la main pour dire le mot' : '', on ? 150 : 0);
}
function spellFrame(slots, aspect, t) {
  const dom = settings.leftHanded ? 1 : 0, hand = slots[dom] || slots[1 - dom];
  const r = speller.update(hand, aspect, t, settings.leftHanded);
  if (hand) spellLast = t;
  if (r) { spellWord.push(r); renderSpell(); feedback(); }
  // main baissée un instant : le mot est fini, on le dit
  if (!hand && spellWord.length && t - spellLast > 900) finishSpell();
}
const cap = w => w.length === 1 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1);
const spellObs = () => spellWord.map(x => ({ letter: x.letter, p: x.fixed ? null : x.p }));
// Mot épelé terminé : on dit le mot le plus probable (« IZA » -> « IA »), pas forcément les lettres brutes,
// et on propose les autres lectures, lettres telles quelles comprises. Le choix est retenu.
function finishSpell(chosen) {
  const obs = spellObs(); spellWord = []; renderSpell();
  if (chosen) { words?.learn(chosen.w, 2); accept(cap(chosen.w)); return; }
  const r = words ? words.decode(obs) : [{ w: obs.map(o => o.letter).join(''), literal: true }];
  const best = r[0]; accept(cap(best.w)); if (!best.literal || words?.known(best.w)) words?.learn(best.w, 0.5); // un mot inconnu n'est retenu que s'il est choisi
  const lit = obs.map(o => o.letter).join('');
  const alts = r.slice(1, 3); if (!best.literal && !alts.some(x => x.literal)) alts.push({ w: lit, literal: true });
  if (!alts.length || obs.length < 2) return;
  const box = $('choices');
  box.innerHTML = `<small>Dit : « ${esc(cap(best.w))} ». Ou bien :</small>` + alts.map((x, i) => `<button data-i="${i}">${esc(x.literal ? lit.toUpperCase() : cap(x.w))}</button>`).join('');
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; hideChoices();
    const x = alts[+b.dataset.i], w = x.literal ? (lit.length <= 4 ? lit.toUpperCase() : lit) : x.w; // un sigle court reste en majuscules (« IA »)
    words.forget(best.w); words.learn(w, 3);
    if (phraseWords[phraseWords.length - 1] === cap(best.w)) phraseWords.pop();
    accept(cap(w));
  };
  box.hidden = false; clearTimeout(choiceTimer); choiceTimer = setTimeout(hideChoices, 10000);
}
// mots connus de la personne en dehors de l'épellation : ses signes, ses phrases
function feedWords() { words?.setExtra(vocab.map(v => v.text)); }
function renderSpell() {
  const box = $('spellBox');
  box.hidden = !spelling;
  const comp = spellWord.length >= 2 && words ? words.complete(spellObs()) : [];
  box.innerHTML = spellWord.length
    ? spellWord.map((x, i) => `<button data-i="${i}">${x.letter.toUpperCase()}</button>`).join('')
      + comp.map(c => `<button class="comp" data-w="${esc(c.w)}">${esc(cap(c.w))}</button>`).join('')
      + `<small>${comp.length ? 'touchez un mot pour le dire tout de suite, ou une lettre pour la corriger' : 'touchez une lettre pour la corriger'}</small>`
    : '<small>ABC : faites une lettre et tenez-la un instant</small>';
}
// Corriger une lettre : les autres lettres probables, et la correction devient un exemple de SA main
$('spellBox').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.w) { speller.reset(); finishSpell({ w: b.dataset.w }); return; } // mot complété : dit sans finir d'épeler
  const i = +b.dataset.i, x = spellWord[i]; if (!x) return;
  const alts = x.top.filter(l => l !== x.letter).slice(0, 3);
  const box = $('choices');
  box.innerHTML = `<small>Ce n'était pas « ${x.letter.toUpperCase()} » ?</small>` + alts.map(l => `<button data-l="${l}">${l.toUpperCase()}</button>`).join('') +
    '<button data-l="del" class="no">Effacer</button>';
  box.hidden = false; clearTimeout(choiceTimer); choiceTimer = setTimeout(hideChoices, 15000);
  box.onclick = ev => {
    const c = ev.target.closest('button'); if (!c) return; hideChoices();
    if (c.dataset.l === 'del') spellWord.splice(i, 1);
    else { speller.teach(c.dataset.l, x.x); x.letter = c.dataset.l; x.fixed = true; }
    renderSpell();
  };
};
$('btnSpell').onclick = () => setSpelling(!spelling);
function hideChoices() { $('choices').hidden = true; clearTimeout(choiceTimer); }
function knowsSomething() { return compiled.length > 0 || (base && settings.useBase); }
function say(msg, frames) { $('guessTxt').textContent = msg; $('guessBar').style.width = '0'; seg.keepMsg = frames; }
function diag(m) {
  const st = training ? 'apprentissage' : !seg.armed ? 'attend un mouvement' : seg.moved ? (seg.stillSince ? 'pause…' : 'geste') : 'prêt';
  $('fps').textContent = `${$('fps').dataset.f || ''} · mvt ${m.toFixed(3)} · pause<${MOVE_OFF.toFixed(3)} geste>${MOVE_ON.toFixed(3)} · ${st} · ${compiled.length} signes`;
}
let phraseDone = false;
function accept(text) {
  feedback();
  if (phraseDone) { phraseWords = []; phraseDone = false; } // nouvelle phrase
  usage.add(phraseWords[phraseWords.length - 1] || null, text);
  if (settings.mode === 'word') { speak(text); phraseWords.push(text); renderPhrase(); }
  else { phraseWords.push(text); renderPhrase(); $('said').textContent = phraseWords.join(' '); }
}
function endPhrase() {
  if (settings.mode === 'phrase' && phraseWords.length) speak(phraseWords.join(' '));
  // la phrase reste affichée (lisible par l'interlocuteur) jusqu'au prochain signe
  if (phraseWords.length) { phraseDone = true; renderNext(); }
}
function renderPhrase() { $('phrase').innerHTML = phraseWords.slice(-8).map(w => `<span>${esc(w)}</span>`).join(''); renderNext(); }
// Mots qui suivent souvent, d'après les phrases de la personne : un toucher les dit
function renderNext() {
  const prev = phraseDone ? null : phraseWords[phraseWords.length - 1] || null;
  const L = spelling ? [] : usage.next(prev, 3).filter(w => w.toLowerCase() !== String(prev).toLowerCase());
  $('next').innerHTML = L.length ? '<small>Ensuite ?</small>' + L.map(w => `<button>${esc(cap(w))}</button>`).join('') : '';
  $('next').hidden = !L.length;
}
$('next').onclick = e => { if (e.target.tagName === 'BUTTON') { pending && confirmPending(); accept(e.target.textContent); } };
function showGuess(r) {
  if (!r || !r.v) { $('guessTxt').textContent = knowsSomething() ? '' : 'Aucun signe connu : touchez « Apprendre un signe »'; $('guessBar').style.width = '0'; return; }
  $('guessTxt').textContent = (r.ok ? '' : '… ') + r.v.text;
  $('guessBar').style.width = Math.round(r.conf * 100) + '%';
}
function feedback() {
  const f = $('flash'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  if (settings.vibrate) navigator.vibrate?.(40); // pas de vibration web sur iPhone : le flash vert la remplace
}

/* ---------------- Boucle principale (synchronisée sur les images de la caméra) ---------------- */
let lastVT = -1, fpsN = 0, fpsT = 0;
// Veille : sans aucune main visible depuis 2 s, on analyse une image sur deux et on saute le
// visage (le buste reste suivi pour le guide de cadrage). Le téléphone chauffe moins et la batterie
// tient plus longtemps pendant les silences d'une conversation ; dès qu'une main apparaît,
// tout repart à pleine vitesse à l'image suivante.
let handT = -1e9, skipOdd = false;
const calls = { img: 0, h: 0, f: 0, p: 0 }; // compteurs (diagnostic et tests)
const idle = now => now - handT > 2000;
function loop() {
  if (!running) return;
  const now = performance.now();
  if (video.readyState >= 2 && video.currentTime !== lastVT && landmarker) {
    lastVT = video.currentTime; calls.img++;
    if (idle(now) && (skipOdd = !skipOdd)) { schedule(); return; }
    let res;
    calls.h++;
    try { res = landmarker.detectForVideo(video, now); } catch (e) { console.warn(e); }
    if (res) process(res, now, video);
    fpsN++; if (now - fpsT > 1000) { $('fps').dataset.f = fpsN + ' im/s'; if (!settings.diag) $('fps').textContent = fpsN + ' im/s'; fpsN = 0; fpsT = now; }
  }
  schedule();
}
const schedule = () => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);

let pose = null, poseT = 0, frameNo = 0, face = null, faceT = 0, mesh = null, goodFace = null, goodT = 0, prevSlots = [null, null];
// La main devant la bouche ou le menton cache justement les repères qui comptent : pendant ce
// temps on garde le visage vu juste avant (il bouge peu), au lieu d'un maillage faussé par la main.
function handOnFace(F, aspect) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of F.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const m = F.w * 0.15;
  return prevSlots.some(L => L && L.some(p => p.x * aspect > x0 - m && p.x * aspect < x1 + m && p.y > y0 - m && p.y < y1 + m));
}
function process(res, t, src) {
  const aspect = (src.videoWidth || src.width || 640) / (src.videoHeight || src.height || 480);
  // Mains à chaque image ; buste et visage en alternance (ils bougent moins vite que les doigts)
  const fn = frameNo++, odd = (fn & 1) === 1, sleepy = idle(t);
  if (facer && (odd || !poser) && !sleepy) {
    try {
      calls.f++;
      const fr = facer.detectForVideo(src, t), M = fr.faceLandmarks?.[0];
      const hold = goodFace && t - goodT < 2500 && handOnFace(goodFace, aspect);
      if (hold) { face = goodFace; faceT = t; if (M) mesh = M; }
      else if (M) {
        mesh = M; faceT = t;
        const pts = FACE_ANCHORS.map((k, i) => ({ x: faceF[i * 2].f(M[k].x * aspect, t), y: faceF[i * 2 + 1].f(M[k].y, t) }));
        const w = Math.hypot((M[454].x - M[234].x) * aspect, M[454].y - M[234].y);
        const blend = new Map((fr.faceBlendshapes?.[0]?.categories || []).map(c => [c.categoryName, c.score]));
        face = goodFace = { pts, w, blend }; goodT = t;
      }
    } catch {}
  }
  if (t - faceT > 500) { face = null; mesh = null; }
  if (poser && !odd && (!sleepy || (fn & 7) === 0)) {
    try {
      calls.p++;
      const pr = poser.detectForVideo(src, t);
      const P = pr.landmarks?.[0];
      if (P) { pose = P.map((p, k) => k > 16 ? p : { x: poseF[k * 2].f(p.x, t), y: poseF[k * 2 + 1].f(p.y, t), z: p.z }); poseT = t; }
    } catch {}
  }
  if (t - poseT > 1000) pose = null;
  const raw = res.landmarks || [];
  if (raw.length) handT = t;
  const labels = raw.map((_, i) => (res.handedness || res.handednesses)?.[i]?.[0]?.categoryName);
  let slots = assignHands(pose, raw, labels, aspect).map((L, s) => {
    if (!L) return null;
    if (t - lastSeen[s] > 250) filters[s].forEach(f => f.x = null); // réinitialise le lissage après une absence
    lastSeen[s] = t; const F = filters[s];
    return L.map((p, k) => ({ x: F[k * 3].f(p.x, t), y: F[k * 3 + 1].f(p.y, t), z: F[k * 3 + 2].f(p.z, t) }));
  });
  slots = holdHands(slots, handHold, t); // main perdue 1 à 3 images : dernière position gardée
  draw(slots, pose); prevSlots = slots;
  frameHint(tooDark(src, t) ? DARK_MSG : framing(pose, slots, aspect), t);
  const body = bodyFrame(pose, slots.filter(Boolean), aspect);
  const present = slots.some(L => L && !isResting(L, body));
  let feat = null;
  if (present) {
    feat = new Float32Array(FULL); feat.set(frameFeatures(slots, body, aspect));
    feat.raw = rawFrame(slots, pose, face, aspect);
    feat.set(faceExtra(face, slots.map(L => L && !isResting(L, body) ? L : null), aspect), DIM);
  }
  if (spelling && speller) { spellFrame(slots, aspect, t); return; }
  onFrame(feat, present, t);
}

// Guide de cadrage : la position d'un signe se mesure par rapport aux épaules et au visage.
// S'ils sortent du cadre, la reconnaissance se trompe : on le dit, simplement, au lieu de se tromper en silence.
function framing(pose, slots, aspect) {
  const hands = slots.some(Boolean);
  if (!pose) return hands ? 'Reculez un peu : on doit voir vos épaules' : null;
  const ls = pose[11], rs = pose[12], sw = Math.abs(ls.x - rs.x);
  const out = p => p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98;
  if (sw > 0.75 || out(ls) || out(rs)) return 'Reculez un peu : on doit voir vos deux épaules';
  if (pose[0].y < 0.04) return 'Baissez un peu le téléphone : le haut de la tête est coupé';
  if (sw < 0.16) return 'Approchez-vous un peu de la caméra';
  return null;
}
// Lumière : dans la pénombre, MediaPipe ne trouve presque plus les mains (mesuré : 7 % des mains
// trouvées à 40 % de luminosité, et baisser les seuils ou éclaircir l'image n'aide pas). On le dit.
// Indicateur : 95e centile de la luminosité sur une vignette 32×24, une fois par seconde. Sur les
// vidéos du dictionnaire bien éclairées (fond noir compris), il ne descend jamais sous 104.
const DARK_MSG = 'Il fait trop sombre : mettez-vous face à une lumière', DARK_P95 = 95;
const lumCv = document.createElement('canvas'); lumCv.width = 32; lumCv.height = 24;
const lumCx = lumCv.getContext('2d', { willReadFrequently: true });
let lumT = -1e9, isDark = false;
function tooDark(src, t) {
  if (t - lumT < 1000) return isDark;
  lumT = t;
  try {
    lumCx.drawImage(src, 0, 0, 32, 24);
    const d = lumCx.getImageData(0, 0, 32, 24).data, L = new Uint8Array(768);
    for (let i = 0; i < 768; i++) L[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    L.sort(); isDark = L[Math.floor(768 * 0.95)] < DARK_P95;
  } catch { isDark = false; }
  return isDark;
}
// affiché si le problème dure plus de 1,2 s, pendant 6 s au plus, puis pas avant 30 s : aider sans harceler
let hintMsg = null, hintSince = 0, hintShown = -1e9;
function frameHint(msg, t) {
  if (msg !== hintMsg) { hintMsg = msg; hintSince = t; }
  if (hintMsg && t - hintSince > 1200 && t - hintShown > 30000) hintShown = t;
  const show = !!hintMsg && t - hintShown < 6000;
  const el = $('frameHint'); if (el.hidden === !show && (!show || el.textContent === hintMsg)) return;
  el.hidden = !show; if (show) el.textContent = hintMsg;
}

const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function draw(hands, pose) {
  const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  if (!settings.showSkel) return;
  // reproduit object-fit: cover
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const s = Math.max(W / vw, H / vh), ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
  const P = p => [ox + p.x * vw * s, oy + p.y * vh * s];
  if (mesh) { // maillage du visage : 478 points
    ctx.fillStyle = '#ffffff55';
    for (const p of mesh) { const [x, y] = P(p); ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }
    ctx.fillStyle = '#ffffffdd';
    for (const k of FACE_ANCHORS) { const [x, y] = P(mesh[k]); ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
  } else if (pose) { // repères du visage utilisés pour l'emplacement des mains
    ctx.fillStyle = '#ffffffcc';
    for (const i of [0, 2, 5, 7, 8, 9, 10]) { const [x, y] = P(pose[i]); ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
  }
  hands.forEach((L, side) => {
    if (!L) return;
    ctx.strokeStyle = side ? '#ffb547' : '#6fe0b5'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); for (const [a, b] of BONES) { const A = P(L[a]), B = P(L[b]); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); } ctx.stroke();
    ctx.fillStyle = '#fff'; for (const p of L) { const [x, y] = P(p); ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); }
  });
}

/* ---------------- Apprentissage ---------------- */
let training = null; // {entry, n}
const REPS = 3;
const SUGGEST = ['Bonjour', 'Merci', 'Oui', 'Non', 'Je suis sourd', 'Je suis sourde', 'Pouvez-vous écrire ?', 'Je ne comprends pas', 'Répétez s\'il vous plaît', 'Aidez-moi', 'Combien ça coûte ?', 'Où sont les toilettes ?', 'J\'ai mal', 'Au revoir', 'S\'il vous plaît', 'D\'accord'];
function renderSuggest() {
  const have = new Set(vocab.map(v => v.text.toLowerCase()));
  $('suggest').innerHTML = SUGGEST.filter(s => !have.has(s.toLowerCase())).slice(0, 10).map(s => `<button>${esc(s)}</button>`).join('');
}
$('suggest').onclick = e => { if (e.target.tagName === 'BUTTON') { $('learnText').value = e.target.textContent; onLearnText(); $('learnText').focus(); } };
$('learnGo').onclick = () => {
  const text = $('learnText').value.trim();
  if (training) return stopTraining();
  if (!text) { $('learnText').focus(); return; }
  let entry = vocab.find(v => v.text.toLowerCase() === text.toLowerCase());
  if (!entry) { entry = { id: Date.now().toString(36), text, samples: [] }; vocab.push(entry); }
  training = { entry, n: 0 };
  seg.buf = []; seg.bt = []; seg.armed = true; seg.moved = false;
  $('rec').hidden = false; $('dots').hidden = false; $('learnGo').textContent = 'Arrêter';
  $('recMsg').textContent = `Faites le signe « ${text} »`;
  [...$('dots').children].forEach(d => d.classList.remove('done'));
  // la feuille devient transparente pour se voir signer
  $('learn').style.background = 'transparent'; $('learn').querySelector('.sheet-in').style.opacity = .92;
};
function trainSample(s) {
  window.__trainLog?.push(s.length); // tests
  const { entry } = training;
  addSample(entry, s);
  training.n++;
  [...$('dots').children].forEach((d, i) => d.classList.toggle('done', i < training.n));
  feedback();
  if (training.n >= REPS) {
    stopTraining(); speak(entry.text);
    // deux signes trop proches (ex. Bonjour / Merci) : on le dit, et on propose d'insister
    const e = vocab.find(v => v === entry);
    if (e && e.nearestText && e.nearest < Math.max(0.8, e.spread * 4) * 1.3) {
      $('rec').hidden = false; $('dots').hidden = true;
      $('recMsg').textContent = `« ${e.text} » ressemble beaucoup à « ${e.nearestText} ». Ajoutez 2 exemples de chacun (bouton « + exemple ») en marquant bien l'endroit de départ (bouche, menton…) : l'app apprendra ce qui les distingue.`;
    }
  }
  else $('recMsg').textContent = `Encore ${REPS - training.n} fois…`;
}
function stopTraining() {
  if (training) {
    const e = training.entry;
    if (!e.samples.length) vocab = vocab.filter(v => v !== e); else calibrate(e);
    saveVocab(); compile();
  }
  training = null; $('rec').hidden = true; $('learnGo').textContent = 'Enregistrer'; $('learnText').value = ''; $('refBox').hidden = true; $('refVid').pause();
  $('learn').style.background = ''; $('learn').querySelector('.sheet-in').style.opacity = '';
  renderVocab(); renderSuggest();
}
/* ---------------- Partager ses signes pour la recherche (facultatif, avec accord) ---------------- */
let collect = null;
async function openCollect() {
  collect ||= await loadCollect();
  const inv = collect.inventory(vocab);
  $('colLic').textContent = collect.cfg.licence || 'ouverte';
  $('colWho').textContent = collect.open ? `Responsable des données : ${collect.cfg.responsable} — contact : ${collect.cfg.contact}.` : '';
  $('colState').textContent = collect.open
    ? (collect.hasSent() ? 'Merci ! Vous pouvez envoyer vos nouveaux signes.' : 'Choisissez les signes à partager.')
    : 'L\'envoi n\'est pas encore ouvert. Vous pouvez déjà préparer un fichier de vos signes (bouton « Fichier ») et le garder.';
  $('colCount').textContent = inv.length ? `(${inv.length})` : '';
  $('colList').innerHTML = inv.length ? inv.map(w => `<li><label><input type="checkbox" data-id="${esc(w.id)}" checked> ${esc(w.text)} <small>${w.items.length} ex.${collect.open && w.n < w.items.length ? `, ${w.n} nouveau${w.n > 1 ? 'x' : ''}` : ''}</small></label></li>`).join('')
    : '<li class="small">Aucun signe enregistré pour l\'instant.</li>';
  $('colAge').checked = $('colOk').checked = collect.consented();
  $('colSend').hidden = !collect.open; $('colRemove').hidden = !(collect.open && collect.hasSent());
  $('colAge').parentElement.hidden = $('colOk').parentElement.hidden = !collect.open; // l'accord ne se donne que pour un envoi réel
  syncCollect(); openSheet('collect');
}
const colIds = () => [...$('colList').querySelectorAll('input:checked')].map(i => i.dataset.id);
function syncCollect() { $('colSend').disabled = !($('colAge').checked && $('colOk').checked && colIds().length); }
$('colAge').onchange = $('colOk').onchange = $('colList').onchange = syncCollect;
$('openCollect').onclick = openCollect;
$('colSend').onclick = async () => {
  if (!collect.consented()) collect.giveConsent();
  $('colSend').disabled = true;
  try {
    const n = await collect.send(vocab, colIds(), { leftHanded: settings.leftHanded }, (d, t) => { $('colState').textContent = `Envoi… ${d} / ${t}`; });
    $('colState').textContent = n ? `Merci ! ${n} exemple${n > 1 ? 's' : ''} envoyé${n > 1 ? 's' : ''}.` : 'Tout était déjà envoyé. Merci !';
    $('colRemove').hidden = false;
  } catch (e) { $('colState').textContent = 'Envoi impossible pour l\'instant (réseau ?). Réessayez plus tard.'; console.warn(e); }
  syncCollect();
};
$('colFile').onclick = async () => {
  const file = await collect.file(vocab, colIds(), { leftHanded: settings.leftHanded });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Mes signes SignaVoix' }); return; } catch {} }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
};
$('colRemove').onclick = async e => {
  if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Confirmer : tout retirer'; return; }
  try { await collect.removeAll(); $('colState').textContent = 'Vos signes ont été retirés du serveur.'; e.target.hidden = true; $('colAge').checked = $('colOk').checked = false; }
  catch { $('colState').textContent = 'Retrait impossible pour l\'instant (réseau ?). Réessayez plus tard.'; }
  delete e.target.dataset.sure; e.target.textContent = 'Retirer tout ce que j\'ai envoyé'; syncCollect();
};

/* ---------------- Dictionnaire LSF en vidéo ---------------- */
let dict = null, popWord = null;
function initDict() {
  $('dictBox').hidden = !dict; if (!dict) return;
  $('dictCount').textContent = `(${dict.size} signes)`;
  $('dictCat').innerHTML = '<option value="">Tout</option>' + dict.categories.map(c => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('');
  renderDict();
}
function renderDict() {
  if (!dict) return;
  const L = dict.search($('dictSearch').value, $('dictCat').value, 120);
  $('dictList').innerHTML = L.map(m => `<button data-k="${esc(m.mot)}">${esc(m.mot)}</button>`).join('') || '<span class="small">Aucun mot</span>';
}
$('dictSearch').oninput = renderDict; $('dictCat').onchange = renderDict;
$('dictList').onclick = e => { const k = e.target.dataset.k; if (k) showSign(dict.find(k)); };
// Vidéos du dictionnaire : celles déjà regardées sont gardées sur le téléphone (60 au plus, environ 1,2 Mo)
// pour se revoir sans réseau. Lues depuis une copie locale (blob), sinon directement en ligne.
const VIDS = 'sv-videos', OFFLINE_VID = 'Vidéo indisponible sans réseau. Les signes déjà regardés restent disponibles hors ligne.';
async function playVideo(vid, url, onFail) {
  vid.dataset.want = url; let src = url;
  try {
    const c = await caches.open(VIDS); let r = await c.match(url);
    if (!r) { r = await fetch(url); if (r.ok) { await c.put(url, r.clone()); const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - 60))) c.delete(k); } }
    if (r?.ok) src = URL.createObjectURL(await r.blob());
  } catch {}
  if (vid.dataset.want !== url) { if (src.startsWith('blob:')) URL.revokeObjectURL(src); return; } // une autre vidéo a été demandée entre-temps
  if (vid._blob) URL.revokeObjectURL(vid._blob); vid._blob = src.startsWith('blob:') ? src : null;
  vid.onerror = () => onFail?.();
  vid.src = src; vid.play().catch(() => {});
}
function showSign(m, i = 0) {
  if (!m) return; popWord = m;
  const v = m.v[i % m.v.length], vid = $('popVid');
  playVideo(vid, dict.url(v), () => { $('popCap').querySelector('small').textContent = OFFLINE_VID; });
  $('popCap').innerHTML = `<b>${esc(m.mot)}</b><small>Signe de ${esc(dict.author(v))}${m.v.length > 1 ? ` · <a href="#" data-i="${i + 1}">autre version</a>` : ''}</small>`;
  $('vidPop').hidden = false;
}
$('popCap').onclick = e => { if (e.target.dataset.i) { e.preventDefault(); showSign(popWord, +e.target.dataset.i); } };
const closePop = () => { const v = $('popVid'); $('vidPop').hidden = true; v.pause(); v.onerror = null; v.dataset.want = ''; v.removeAttribute('src'); v.load(); if (v._blob) { URL.revokeObjectURL(v._blob); v._blob = null; } };
$('popClose').onclick = closePop;
$('vidPop').onclick = e => { if (e.target.id === 'vidPop') closePop(); };
$('popLearn').onclick = () => {
  const m = popWord; closePop(); if (!m) return;
  renderVocab(); renderBase(); openSheet('learn');
  $('learnText').value = m.mot; onLearnText();
};
// Pendant qu'on écrit le mot à apprendre : mots du dictionnaire proposés, et vidéo du signe de référence
function onLearnText() {
  const q = $('learnText').value.trim(), m = dict?.find(q), box = $('refBox');
  if (dict && q && !m) {
    const L = dict.search(q, '', 8);
    $('suggest').innerHTML = L.map(x => `<button>${esc(x.mot)}</button>`).join('');
  } else if (!q) renderSuggest();
  else $('suggest').innerHTML = '';
  if (!m) { box.hidden = true; $('refVid').pause(); return; }
  showRef(m, 0);
}
function showRef(m, i) {
  const v = m.v[i % m.v.length], vid = $('refVid');
  $('refCap').textContent = `Signe du dictionnaire (${dict.author(v)}) — faites-le à votre façon.`;
  if (vid.dataset.v !== v) { vid.dataset.v = v; playVideo(vid, dict.url(v), () => { $('refCap').textContent = OFFLINE_VID; }); } else vid.play().catch(() => {});
  $('refSrc').innerHTML = m.v.length > 1 ? m.v.map((x, j) => `<button data-i="${j}" class="${j === i % m.v.length ? 'on' : ''}">${esc(dict.author(x))}</button>`).join('') : '';
  $('refBox').hidden = false;
}
$('refSrc').onclick = e => { const i = e.target.dataset.i; if (i != null) showRef(dict.find($('learnText').value), +i); };
$('learnText').addEventListener('input', onLearnText);

function renderVocab() {
  $('vocabCount').textContent = vocab.length ? `(${vocab.length})` : '';
  $('vocab').innerHTML = vocab.length ? vocab.map(v => `<li data-id="${esc(v.id)}"><span>${esc(v.text)}</span><small>${v.samples.length} ex.</small><button data-a="more">+ exemple</button><button data-a="del" aria-label="Supprimer ${esc(v.text)}">Suppr.</button></li>`).join('')
    : '<li class="small">Aucun signe pour l\'instant. Commencez par « Bonjour » et « Merci ».</li>';
  renderBackup();
}
// Sauvegarde : les signes appris n'existent que sur ce téléphone. Safari efface les données d'un
// site non ouvert depuis 7 jours (sauf app sur l'écran d'accueil, où la transcription vocale ne
// marche pas sur iPhone) : l'export est la seule vraie protection. On le rappelle sans insister.
const DAY = 864e5;
function backupState(now = Date.now()) {
  const b = store.get('backup', null), n = vocab.reduce((a, v) => a + v.samples.length, 0);
  const changed = !b || n !== b.n || vocab.length !== b.s;
  const due = vocab.length >= 3 && changed && (!b || now - b.t > 7 * DAY);
  return { b, n, due };
}
function renderBackup() {
  const el = $('backupInfo'); if (!el) return;
  const { b, due } = backupState();
  const days = b ? Math.floor((Date.now() - b.t) / DAY) : null;
  el.textContent = !vocab.length ? '' : (b ? `Dernière sauvegarde : ${days === 0 ? 'aujourd\'hui' : days === 1 ? 'hier' : `il y a ${days} jours`}.` : 'Jamais sauvegardés.')
    + (due ? ' Exportez vos signes : ils ne sont gardés que sur ce téléphone' + (IS_IOS ? ', et Safari peut les effacer après 7 jours sans ouvrir l\'app.' : '.') : '');
  el.classList.toggle('warn', due);
}
const markBackup = () => { store.set('backup', { t: Date.now(), n: vocab.reduce((a, v) => a + v.samples.length, 0), s: vocab.length }); renderBackup(); };
$('vocab').onclick = e => {
  const a = e.target.dataset.a, id = e.target.closest('li')?.dataset.id; if (!a || !id) return;
  const v = vocab.find(x => x.id === id);
  if (a === 'del') { if (e.target.dataset.sure) { vocab = vocab.filter(x => x.id !== id); saveVocab(); compile(); renderVocab(); renderSuggest(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Confirmer'; } }
  if (a === 'more') { $('learnText').value = v.text; $('learnGo').click(); }
};
// Export / import : pour sauvegarder ou transférer son vocabulaire vers un autre téléphone
$('exportV').onclick = async () => {
  // Tout ce que l'app a appris de la personne, pas seulement les signes : ses lettres corrigées
  // (alphabet), ses mots (épellation) et ses enchaînements de mots. Sinon, changer de téléphone
  // faisait perdre la personnalisation du mode ABC et des suggestions.
  usage?.flush?.();
  const extra = {}; for (const k of PERSO) { const v = ls.getItem(k); if (v) try { extra[k] = JSON.parse(v); } catch {} }
  const blob = new Blob([JSON.stringify({ app: 'signavoix', v: 2, vocab, extra })], { type: 'application/json' });
  const file = new File([blob], 'signavoix-vocabulaire.json', { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Vocabulaire SignaVoix' }); markBackup(); return; }
    catch (e) { if (e?.name === 'AbortError') return; } // partage annulé : pas de sauvegarde
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); markBackup();
};
const PERSO = ['sv_letters', 'sv_words', 'sv_ctx', 'sv_typed'];
const sumCounts = (a = {}, b = {}) => { const o = { ...a }; for (const [k, n] of Object.entries(b)) if (typeof n === 'number') o[k] = (o[k] || 0) + n; return o; };
function mergePerso(extra) {
  if (!extra || typeof extra !== 'object') return false;
  usage?.flush?.();
  const cur = k => { try { return JSON.parse(ls.getItem(k)) || {}; } catch { return {}; } };
  let done = false;
  try {
    if (extra.sv_letters) { const m = cur('sv_letters'); for (const [l, ex] of Object.entries(extra.sv_letters)) if (/^[a-z]$/.test(l) && Array.isArray(ex)) m[l] = (m[l] || []).concat(ex.filter(x => Array.isArray(x) && x.length === 60)).slice(-6); ls.setItem('sv_letters', JSON.stringify(m)); done = true; }
    if (extra.sv_words) { const m = cur('sv_words'); for (const [k, e] of Object.entries(extra.sv_words)) if (typeof e?.w === 'string' && e.w.length <= 40) m[k] = { w: e.w, n: (m[k]?.n || 0) + (+e.n || 0) }; ls.setItem('sv_words', JSON.stringify(m)); done = true; }
    if (Array.isArray(extra.sv_typed)) { const m = new Map(); for (const x of [...extra.sv_typed, ...(Array.isArray(cur('sv_typed')) ? cur('sv_typed') : [])]) if (typeof x?.t === 'string' && x.t.length <= 200) { const k = x.t.toLowerCase(), o = m.get(k); m.set(k, { t: x.t, n: (o?.n || 0) + (+x.n || 1), d: Math.max(o?.d || 0, +x.d || 0) }); } ls.setItem('sv_typed', JSON.stringify([...m.values()].sort((a, b) => b.d - a.d).slice(0, 30))); done = true; }
    if (extra.sv_ctx) { const m = cur('sv_ctx'); ls.setItem('sv_ctx', JSON.stringify({ bi: sumCounts(m.bi, extra.sv_ctx.bi), uni: sumCounts(m.uni, extra.sv_ctx.uni) })); done = true; }
  } catch { return false; }
  return done;
}
$('importV').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    // un fichier abîmé ou fabriqué : on garde ce qui est valide au lieu de tout refuser
    const okText = t => typeof t === 'string' && t.trim().length > 0 && t.length <= 80;
    const list = (Array.isArray(data.vocab) ? data.vocab : []).filter(v => v && typeof v === 'object' && okText(v.text));
    for (const v of list) {
      if (!Array.isArray(v.samples)) delete v.samples; if (!Array.isArray(v.raw)) v.raw = []; if (!Array.isArray(v.auto)) v.auto = [];
      restore(v); // ancien format sans points bruts : mot gardé, exemples à refaire
      const ex = vocab.find(x => x.text.toLowerCase() === v.text.toLowerCase());
      if (ex) { restore(ex); ex.samples = ex.samples.concat(v.samples).slice(-8); ex.raw = ex.raw.concat(v.raw).slice(-8); } else vocab.push(v);
    }
    vocab.forEach(calibrate); await saveVocab(); compile(); renderVocab(); renderSuggest();
    const merged = mergePerso(data.extra);
    setStatus(`${list.length} signes importés` + (merged ? ', avec vos lettres et vos mots' : ''));
    if (merged) setTimeout(() => location.reload(), 1500); // lettres, mots et suites de mots sont relus au démarrage
  } catch { setStatus('Fichier illisible', 'bad'); }
  e.target.value = '';
};

/* ---------------- Phrases rapides (selon le lieu du QR code) ---------------- */
const PLACES = {
  general: { n: '', p: ['Bonjour', 'Je suis sourd(e), je communique en langue des signes', 'Pouvez-vous parler face à moi, lentement ?', 'Pouvez-vous l\'écrire ?', 'Merci beaucoup', 'Je ne comprends pas', 'Oui', 'Non', 'Un instant s\'il vous plaît', 'Au revoir'] },
  pharmacie: { n: '· Pharmacie', p: ['J\'ai une ordonnance', 'Avez-vous ce médicament ?', 'Comment dois-je le prendre ?', 'J\'ai mal à la tête', 'J\'ai de la fièvre', 'Est-ce remboursé ?', 'Voici ma carte Vitale'] },
  medecin: { n: '· Médecin', p: ['J\'ai rendez-vous', 'J\'ai mal ici', 'Depuis quelques jours', 'Je suis allergique', 'Pouvez-vous écrire le diagnostic ?', 'J\'ai besoin d\'un interprète en langue des signes'] },
  guichet: { n: '· Accueil', p: ['Je voudrais un renseignement', 'Je viens pour un dossier', 'Quels documents faut-il ?', 'Où dois-je aller ?', 'Combien de temps d\'attente ?'] },
  restaurant: { n: '· Restaurant', p: ['Une table pour deux s\'il vous plaît', 'Je voudrais commander', 'L\'addition s\'il vous plaît', 'Je suis allergique', 'De l\'eau s\'il vous plaît'] },
  // Le 114 sert à la personne sourde elle-même (SMS, appli, visio en LSF) ; la personne entendante,
  // elle, appelle le 112. Le 114 demande une adresse précise : d'où « Quelle est l'adresse ici ? ».
  urgence: { n: '· Urgence', p: ['Appelez les secours, le 112, s\'il vous plaît', 'Je suis sourd(e), je ne peux pas téléphoner', 'Quelle est l\'adresse exacte ici ?', 'Quelqu\'un est blessé', 'J\'ai du mal à respirer', 'Restez avec moi s\'il vous plaît', 'Je suis perdu(e)'] }
};
// Le moyen de joindre soi-même les secours dépend du pays (le 114 n'existe qu'en France).
let tzName = ''; try { tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
const SOS = sosRegion(tzName, navigator.languages || [navigator.language]);
const SOS_NUM = SOS === 'CA' ? '911' : '112';
const SOS_HELP = SOS === 'FR' ? 'Pour joindre vous-même les secours : <a href="sms:114" id="sms114">SMS au 114</a> ou l\'appli <a href="https://www.urgence114.fr" target="_blank" rel="noopener">Urgence 114</a> (visio en LSF, tchat), gratuit, jour et nuit.'
  : SOS === 'BE' ? 'Pour joindre vous-même les secours : l\'appli <b>112 BE</b>, bouton de chat direct pour les personnes sourdes, gratuit. Il existe aussi des numéros SMS d\'urgence, à demander à l\'avance (<a href="https://112.be/fr/sms" target="_blank" rel="noopener">112.be/fr/sms</a>). Le 112 ne reçoit pas les SMS.'
  : 'Pour joindre vous-même les secours, renseignez-vous à l\'avance sur le service pour personnes sourdes de votre pays (en France le 114, en Belgique l\'appli 112 BE).';
// La carte Vitale n'existe qu'en France : en Belgique, le pharmacien lit la carte d'identité (eID),
// qui donne accès aux ordonnances électroniques ; en Suisse et au Canada, c'est la carte d'assurance maladie.
if (SOS !== 'FR') PLACES.pharmacie.p = PLACES.pharmacie.p.map(p => p === 'Voici ma carte Vitale' ? (SOS === 'BE' ? 'Voici ma carte d\'identité' : 'Voici ma carte d\'assurance maladie') : p);
const place = PLACES[params.get('lieu')] ? params.get('lieu') : 'general';
function renderQuick() {
  $('placeName').textContent = PLACES[place].n;
  const own = vocab.map(v => v.text);
  const block = (title, list) => list.length ? `<h3>${title}</h3>` + list.map(p => `<button>${esc(p)}</button>`).join('') : '';
  // L'urgence est toujours proposée (en tête si le QR code est celui d'un lieu d'urgence, sinon en bas)
  const urg = block('Urgence', PLACES.urgence.p.map(p => SOS_NUM === '112' ? p : p.replace('le 112', 'le ' + SOS_NUM))) + '<p class="small sos">' + SOS_HELP + ' <button type="button" class="linkish" id="sosPos">📍 Ma position</button> (lue sur le téléphone, jamais envoyée par l\'appli : elle s\'affiche en grand' + (SOS === 'FR' ? ' et s\'ajoute au SMS' : ', à montrer ou à recopier') + ')</p>';
  const typed = typedTop(); const mine = typed.length ? block('Déjà écrites', typed) + '<p class="small"><button type="button" class="linkish" id="typedClear">Oublier les phrases écrites</button></p>' : '';
  $('quickList').innerHTML = (place === 'urgence' ? urg : place !== 'general' ? block(PLACES[place].n.replace('· ', ''), PLACES[place].p) : '') + mine + block('Essentiel', PLACES.general.p) + block('Mes signes', own) + (place !== 'urgence' ? urg : '');
}
$('quickList').onclick = e => { if (e.target.id === 'sosPos') { myPosition(); return; } if (e.target.id === 'typedClear') { ls.removeItem('sv_typed'); renderQuick(); return; } if (e.target.tagName === 'BUTTON') { speak(e.target.textContent, { interrupt: true }); feedback(); } };
// « Ma position » : seulement sur toucher, gardée en mémoire le temps de la page, jamais envoyée par
// l'appli. Le 114 demande où l'on est ; on l'affiche en grand (pour l'aidant) et on la met dans le SMS.
// « sms:114?&body= » est la forme comprise à la fois par iOS et Android.
function posText(c) { return `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)} (précision ${Math.round(c.accuracy)} m)`; }
function myPosition() {
  const b = $('sosPos');
  if (!navigator.geolocation) { b.textContent = 'Position indisponible sur ce téléphone'; return; }
  b.textContent = '📍 Recherche de la position…';
  navigator.geolocation.getCurrentPosition(p => {
    const t = posText(p.coords);
    b.textContent = '📍 ' + t;
    const sms = $('sms114'); if (sms) sms.href = 'sms:114?&body=' + encodeURIComponent('Je suis sourd(e), j\'ai besoin d\'aide. Ma position GPS : ' + t);
    openShow('Ma position : ' + t);
  }, err => { b.textContent = err.code === 1 ? '📍 Position refusée (réglages du téléphone)' : '📍 Position introuvable, réessayer'; },
  { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
}
// Phrases déjà écrites : redites d'un toucher au lieu d'être retapées (gardées sur le téléphone seulement).
function typedList() { try { return JSON.parse(ls.getItem('sv_typed') || '[]'); } catch { return []; } }
function rememberTyped(t) {
  t = t.trim().replace(/\s+/g, ' '); if (t.length < 2 || t.length > 200) return;
  const L = typedList().filter(x => x.t.toLowerCase() !== t.toLowerCase());
  const old = typedList().find(x => x.t.toLowerCase() === t.toLowerCase());
  L.unshift({ t, n: (old?.n || 0) + 1, d: Date.now() });
  ls.setItem('sv_typed', JSON.stringify(L.slice(0, 30)));
}
function typedTop() { // les plus utiles : souvent et récemment écrites
  const now = Date.now();
  return typedList().map(x => ({ ...x, s: Math.log2(1 + x.n) + 2 * Math.exp(-(now - x.d) / 864e5 / 7) }))
    .sort((a, b) => b.s - a.s).slice(0, 8).map(x => x.t);
}
$('typeGo').onclick = () => { const t = $('typeSay').value; if (!t.trim()) return; speak(t, { interrupt: true }); rememberTyped(t); $('typeSay').value = ''; renderQuick(); };
$('typeSay').onkeydown = e => { if (e.key === 'Enter') $('typeGo').click(); };

/* ---------------- Interface ---------------- */
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function setStatus(t, kind) { const s = $('status'); s.textContent = t; s.className = 'pill' + (kind === 'live' ? ' live' : ''); s.style.color = kind === 'bad' ? 'var(--bad)' : ''; }
function openSheet(id) { document.querySelectorAll('.sheet').forEach(s => { s.hidden = s.id !== id; if (s.hidden) s.classList.remove('over'); }); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (training) stopTraining(); openSheet(null); });
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s && !training) openSheet(null); }));
$('btnLearn').onclick = () => { $('btnLearn').classList.remove('pulse'); renderVocab(); renderSuggest(); renderBase(); openSheet('learn'); };
$('btnQuick').onclick = () => { renderQuick(); openSheet('quick'); };
$('openMenu').onclick = () => { loadVoices(); syncSettingsUI(); openSheet('menu'); };
$('btnUndo').onclick = () => { if (pending && phraseWords.length === pending.n) rejectPending(); phraseWords.pop(); renderPhrase(); };
$('btnRepeat').onclick = () => speak(lastSpoken, { interrupt: true });

// Montrer la phrase en très grand à l'interlocuteur : quand la voix ne s'entend pas (bruit, vitre
// d'un guichet, personne malentendante en face). Taille ajustée pour remplir l'écran.
function fitShow() {
  const el = $('showTxt'), t = el.firstChild; let lo = 16, hi = 400;
  if (!t) return;
  el.classList.remove('casse');
  const trop = () => t.offsetHeight > el.clientHeight || t.scrollWidth > el.clientWidth;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; el.style.fontSize = m + 'px'; trop() ? hi = m : lo = m; }
  el.style.fontSize = lo + 'px';
  if (trop()) el.classList.add('casse'); // un mot trop long même en petit (adresse, lien) : on le coupe
}
let showBack = null;
function openShow(txt) {
  txt = typeof txt === 'string' ? txt : lastSpoken; if (!txt) return;
  showBack = document.activeElement;
  const sp = document.createElement('span'); sp.textContent = txt; $('showTxt').replaceChildren(sp); $('show').hidden = false; fitShow(); $('showClose').focus();
}
function closeShow() { $('show').hidden = true; $('show').classList.remove('flip'); showBack?.focus?.(); }
$('btnShow').onclick = openShow; $('quickShow').onclick = openShow;
$('showFlip').onclick = () => $('show').classList.toggle('flip');
$('showClose').onclick = closeShow;
$('showTxt').onclick = closeShow;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('show').hidden) closeShow(); });
addEventListener('resize', () => { if (!$('show').hidden) fitShow(); });
$('flipCam').onclick = async () => { settings.facing = settings.facing === 'user' ? 'environment' : 'user'; saveSettings(); try { await startCamera(); } catch (e) { setStatus('Caméra indisponible', 'bad'); } };

function syncSettingsUI() {
  $('pitch').value = settings.pitch; $('pitchV').textContent = (+settings.pitch).toFixed(2);
  $('rate').value = settings.rate; $('rateV').textContent = (+settings.rate).toFixed(2);
  $('textSize').value = settings.textSize; $('textSizeV').textContent = settings.textSize + ' px';
  document.documentElement.style.setProperty('--heard', settings.textSize + 'px');
  $('mode').value = settings.mode; $('hold').value = settings.hold; $('holdV').textContent = settings.hold + ' ms';
  $('strict').value = settings.strict; $('strictV').textContent = settings.strict < 1.7 ? 'stricte' : settings.strict > 2.4 ? 'souple' : 'normale';
  $('showSkel').checked = settings.showSkel; $('diag').checked = !!settings.diag; $('leftHanded').checked = settings.leftHanded; $('useBase').checked = settings.useBase;
  $('baseInfo').textContent = base ? `(${base.size} signes, ${base.language})` : '(pas encore installé)'; $('useBase').disabled = !base; $('vibrate').checked = settings.vibrate;
  [...$('presets').children].forEach((b, i) => b.classList.toggle('on', PRESETS[i].p === +settings.pitch && PRESETS[i].r === +settings.rate));
}
for (const id of ['pitch', 'rate', 'hold', 'strict', 'textSize']) $(id).oninput = e => { settings[id] = +e.target.value; if (id === 'textSize') settings.textSizeSet = true; syncSettingsUI(); saveSettings(); };
$('mode').onchange = e => { settings.mode = e.target.value; saveSettings(); };
$('showSkel').onchange = e => { settings.showSkel = e.target.checked; saveSettings(); };
$('leftHanded').onchange = e => { settings.leftHanded = e.target.checked; saveSettings(); };
$('useBase').onchange = e => { settings.useBase = e.target.checked; saveSettings(); };
function renderBase() {
  $('baseBox').hidden = !base; if (!base) return;
  const q = $('baseSearch').value.trim().toLowerCase();
  const list = base.labels.filter(l => !q || l.text.toLowerCase().includes(q) || l.gloss.toLowerCase().includes(q));
  $('baseCount').textContent = `(${base.size - base.hidden.size} actifs sur ${base.size})`;
  $('baseList').innerHTML = list.slice(0, 80).map(l => `<li data-g="${esc(l.gloss)}"><span data-a="name">${esc(l.text)}</span><button data-a="tog">${base.hidden.has(l.gloss) ? 'Activer' : 'Désactiver'}</button></li>`).join('')
    + (list.length > 80 ? `<li class="small">… ${list.length - 80} autres, affinez la recherche</li>` : '');
}
$('baseSearch').oninput = renderBase;
$('baseList').onclick = e => {
  const li = e.target.closest('li'), g = li?.dataset.g, a = e.target.dataset.a; if (!g) return;
  if (a === 'tog') { base.setHidden(g, !base.hidden.has(g)); renderBase(); }
  if (a === 'name') {
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = e.target.textContent;
    e.target.replaceWith(inp); inp.focus();
    const done = () => { base.rename(g, inp.value.trim() || g); renderBase(); };
    inp.onblur = done; inp.onkeydown = k => { if (k.key === 'Enter') inp.blur(); };
  }
};
$('vibrate').onchange = e => { settings.vibrate = e.target.checked; saveSettings(); };
$('diag').onchange = e => { settings.diag = e.target.checked; saveSettings(); };
$('awakeTip').querySelector('button').onclick = () => { $('awakeTip').hidden = true; ls.setItem('sv_awakeTip', '1'); };
$('voiceSel').onchange = e => { settings.voiceURI = voices[+e.target.value]?.voiceURI || ''; saveSettings(); };
$('testVoice').onclick = () => speak('Bonjour, je suis votre voix. Enchanté.', { interrupt: true });
if (!navigator.vibrate) $('vibrate').closest('label').hidden = true; // iPhone

/* ---------------- Démarrage ---------------- */
const modelReady = loadModel().catch(e => { $('loadMsg').textContent = 'Erreur de chargement du moteur : ' + e.message; throw e; });
$('start').onclick = async () => {
  unlockAudio(); // dans le geste : condition pour que la voix sorte sur iPhone
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    $('camMsg').textContent = 'La caméra demande une adresse sécurisée (https). Ouvrez le lien du QR code dans Safari ou Chrome.';
    return;
  }
  $('start').disabled = true; $('start').textContent = 'Démarrage…'; $('camMsg').textContent = '';
  try {
    await startCamera();
  } catch (e) {
    $('start').disabled = false; $('start').textContent = 'Réessayer';
    // message à part : le chargement du moteur, qui finit plus tard, réécrit loadMsg et l'effaçait
    $('camMsg').textContent = e.name === 'NotAllowedError'
      ? (IS_IOS ? 'Caméra refusée. Réglages > Safari > Caméra > Autoriser, puis réessayez.' : 'Caméra refusée. Touchez le cadenas dans la barre d\'adresse > Autorisations > Caméra.')
      : e.name === 'NotFoundError' ? 'Aucune caméra trouvée sur cet appareil.'
      : e.name === 'NotReadableError' ? 'La caméra est déjà utilisée par une autre application (visio, appareil photo). Fermez-la, puis réessayez.'
      : 'Impossible d\'ouvrir la caméra : ' + e.message;
    return;
  }
  try { await modelReady; } catch { $('start').disabled = false; $('start').textContent = 'Réessayer'; return; }
  $('welcome').hidden = true; running = true; keepAwake();
  if (toRelearn.length) setTimeout(() => {
    $('btnLearn').click();
    $('recMsg').parentElement.hidden = false;
    $('recMsg').textContent = `Mise à jour : refaites une dernière fois ces signes 3 fois — à partir de maintenant, ils seront gardés même après les mises à jour de l'app (bouton « + exemple ») : ${toRelearn.join(', ')}`;
    $('dots').hidden = true;
  }, 700);
  setStatus('En direct', 'live'); showGuess(null);
  schedule();
  if (!synth) setStatus('Pas de voix sur ce navigateur', 'bad');
  if (!vocab.length && !base) setTimeout(() => $('btnLearn').click(), 600);
};
syncSettingsUI();

/* ---------------- QR code du site (pour qu'une autre personne l'ouvre en scannant) ---------------- */
const appLink = (() => { const u = new URL(location.href); u.hash = ''; for (const k of [...u.searchParams.keys()]) if (k !== 'lieu') u.searchParams.delete(k); return u.href; })();
function drawQR(el) {
  try {
    const q = qrcode(0, 'M'); q.addData(appLink); q.make();
    const img = new Image(); img.alt = 'QR code vers ' + appLink; img.src = q.createDataURL(10, 0); // image classique : fiable sur Safari
    el.replaceChildren(img);
  } catch (e) { el.textContent = appLink; }
}
drawQR($('qrHome')); drawQR($('qrBig'));
const showQR = () => { openSheet(null); $('qrFull').hidden = false; };
// Parler tout de suite, sans attendre la caméra ni le téléchargement des modèles (18 Mo la 1re fois) :
// indispensable en urgence, ou si la caméra est refusée.
if (place === 'urgence') { $('quickNoCam').textContent = 'Urgence : phrases tout de suite'; $('quickNoCam').className = 'primary sos-btn'; $('start').before($('quickNoCam')); }
$('quickNoCam').onclick = () => { unlockAudio(); renderQuick(); $('quick').classList.add('over'); openSheet('quick'); };
$('quickNoCam').hidden = false; // visible seulement une fois prêt à répondre
// Raccourcis de l'icône (appui long sur Android) : ?ouvrir=phrases ouvre directement les phrases.
// Hors geste, iOS refuserait le son : le premier toucher sur une phrase le débloque (rearmAudio, speak).
if (params.get('ouvrir') === 'phrases') {
  $('quickNoCam').click();
  try { const u = new URL(location.href); u.searchParams.delete('ouvrir'); history.replaceState(history.state, '', u); } catch {}
}
$('showQR').onclick = showQR; $('menuQR').onclick = showQR;
$('qrClose').onclick = () => { $('qrFull').hidden = true; };

// Hors-ligne après la première visite
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Accès pour les tests
window.__sv = {
  speak,
  recLang: () => rec?.lang,
  keepAlive: () => keepAlive,
  wakeLockUnusable,
  voices: () => voices.map(v => v.name),
  framing, tooDark: (src, t) => tooDark(src, t), calls, saveVocab, kvGet, backupState, renderVocab: () => renderVocab(),
  classify, resample, dtw, onFrame, vocab: () => vocab, settings, spellFrame: (s, a, t) => spellFrame(s, a, t), speller: () => speller,
  // tests : traite une image fixe comme si elle venait de la caméra, à l'instant t (ms)
  stop() { running = false; },
  frame(img, t) { const r = landmarker.detectForVideo(img, t); process(r, t, img); return (r.landmarks || []).length; }
};
