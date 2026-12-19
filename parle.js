// Abréviations courantes à l'écrit (SMS) : la voix les lirait lettre par lettre (« R D V »).
// On les développe seulement pour la voix ; le texte affiché reste celui qui a été tapé.
// Liste volontairement prudente : rien d'ambigu (pas « AVC », « ds », « pr », « cv », « pq »…).
const ABR = {
  svp: "s'il vous plaît", stp: "s'il te plaît", rdv: 'rendez-vous', bjr: 'bonjour', bsr: 'bonsoir', slt: 'salut',
  mrc: 'merci', mrci: 'merci', mci: 'merci', dsl: 'désolé', bcp: 'beaucoup', pk: 'pourquoi', qd: 'quand',
  tjr: 'toujours', tjrs: 'toujours', auj: "aujourd'hui", ajd: "aujourd'hui", ajrd: "aujourd'hui",
  pb: 'problème', pbm: 'problème', tkt: "t'inquiète", jsp: 'je sais pas', stv: 'si tu veux', mtn: 'maintenant', mnt: 'maintenant',
  qqn: "quelqu'un", qqch: 'quelque chose', jtm: "je t'aime", dac: "d'accord", dak: "d'accord"
};
const RE = new RegExp(`(^|[^\\p{L}\\p{N}'’])(${Object.keys(ABR).join('|')})(?=$|[^\\p{L}\\p{N}'’])`, 'giu');
const LOWER_ONLY = new Set(['pk']); // « PK » (point kilométrique) en capitales : on n'y touche pas
export function forSpeech(text) {
  return String(text).replace(RE, (m, pre, w) => { const k = w.toLowerCase(); return LOWER_ONLY.has(k) && w === w.toUpperCase() ? m : pre + ABR[k]; }).replace(/(^|\s)a\+(?=\s|$|[.!?])/gi, '$1à plus');
}
