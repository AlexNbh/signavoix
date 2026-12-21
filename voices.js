// Choix de la voix par défaut (quand la personne n'en a pas choisi une).
// Avant : la première voix française par ordre alphabétique. Sur iPhone, c'était souvent
// « Amélie » (français du Canada), et sur Android « Belgique » ou « Canada » passaient avant « France ».
// Les listes de voix médiocres viennent de readium/speech (licence BSD 3 clauses) :
// voix « Eloquence » d'Apple (très robotiques) et voix fantaisie (cloches, murmure…).
const LOW = /^(eddy|flo|grandma|grandpa|grand-m[eè]re|grand-p[eè]re|jacques|reed|rocko|sandy|shelley)\b/i;
const NOVELTY = /^(albert|bad news|mauvaises nouvelles|bahh|bells|cloches|boing|bubbles|bulles|cellos|violoncelles|good news|bonnes nouvelles|jester|bouffon|organ|orgue|superstar|trinoids|trino[iï]des|whisper|murmure|wobble|zarvox)\b/i;
const GOOD = /natural|neural|premium|enhanced|amélioré|am[ée]lior[ée]e|siri/i;

const norm = l => String(l || '').replace('_', '-').toLowerCase();

// Région voulue : celle du téléphone si elle est française (fr-BE, fr-CH, fr-CA…), sinon la France.
export function wantedLang(navLangs = []) {
  const fr = navLangs.map(norm).find(l => /^fr-[a-z]{2}$/.test(l));
  return fr || 'fr-fr';
}

export function voiceScore(v, want = 'fr-fr') {
  const lang = norm(v.lang), name = String(v.name || '').trim();
  let s = 0;
  if (lang === want) s += 100;
  else if (lang.startsWith('fr')) s += 40;
  if (LOW.test(name) || NOVELTY.test(name)) s -= 80;
  if (v.default) s += 15;      // la voix choisie dans les réglages du téléphone
  if (v.localService) s += 10; // marche sans réseau
  if (GOOD.test(name)) s += 8;
  return s;
}

export function rankVoices(all, navLangs = []) {
  const want = wantedLang(navLangs);
  const fr = all.filter(v => /^fr/i.test(v.lang));
  return (fr.length ? fr : all).slice()
    .sort((a, b) => (voiceScore(b, want) - voiceScore(a, want)) || String(a.name).localeCompare(String(b.name)));
}

// Langue de la transcription de l'interlocuteur : même région que le téléphone quand Google et Apple
// la reconnaissent (Belgique, Suisse, Canada), sinon la France. Accents et mots régionaux
// (septante, nonante, déjeuner/dîner/souper, québécismes) sont mieux compris par le modèle de la région.
const REC_REGIONS = ['fr-FR', 'fr-BE', 'fr-CH', 'fr-CA'];
export function recLang(navLangs = [], refused = []) {
  const w = wantedLang(navLangs), r = REC_REGIONS.find(x => x.toLowerCase() === w);
  return r && !refused.includes(r) ? r : 'fr-FR';
}

// Pays pour les secours : le fuseau horaire dit où est le téléphone (un téléphone belge est souvent
// réglé en fr-FR), la langue sert de repli. Le 114 n'existe qu'en France ; en Belgique c'est l'appli
// 112 BE (chat direct pour les personnes sourdes) ou des numéros SMS à demander d'avance.
const TZ = { 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Luxembourg': 'LU', 'Europe/Monaco': 'FR',
  'America/Toronto': 'CA', 'America/Montreal': 'CA', 'America/Moncton': 'CA', 'America/Halifax': 'CA', 'America/Vancouver': 'CA', 'America/Winnipeg': 'CA', 'America/Edmonton': 'CA',
  'Indian/Reunion': 'FR', 'America/Guadeloupe': 'FR', 'America/Martinique': 'FR', 'America/Cayenne': 'FR', 'Indian/Mayotte': 'FR' };
export function sosRegion(tz = '', navLangs = []) {
  if (TZ[tz]) return TZ[tz];
  for (const l of navLangs) { const m = /^[a-z]{2,3}-([a-z]{2})\b/i.exec(l || ''); if (m) return m[1].toUpperCase(); }
  return 'FR';
}
