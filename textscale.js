// Taille du texte choisie dans les réglages du téléphone (« Taille du texte » /
// « Texte plus grand »). Sert seulement à choisir la taille par défaut de la
// transcription de l'interlocuteur, tant que la personne n'a pas touché le curseur.
// iOS : la police système -apple-system-body suit Dynamic Type (17 px par défaut).
// Chrome Android : env(preferred-text-scale) donne le facteur choisi (1 ailleurs).
export function osTextScale(doc = document) {
  let s = 1;
  const p = doc.createElement('div');
  p.setAttribute('aria-hidden', 'true');
  p.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:-9999px;top:0';
  doc.body.appendChild(p);
  try {
    if (window.CSS && CSS.supports && CSS.supports('font', '-apple-system-body')) {
      p.style.font = '-apple-system-body';
      const px = parseFloat(getComputedStyle(p).fontSize);
      if (px > 0) s = Math.max(s, px / 17);
    }
    p.style.font = '';
    p.style.width = 'calc(100px * env(preferred-text-scale, 1))';
    const w = p.getBoundingClientRect().width;
    if (w > 0) s = Math.max(s, w / 100);
  } catch {}
  p.remove();
  return s;
}

// 24 px de base, multiplié par le facteur, arrondi au pas du curseur (2 px),
// jamais plus petit que 24 ni plus grand que le maximum du curseur (56).
export function defaultTextSize(scale) {
  const v = Math.round((24 * (scale > 0 ? scale : 1)) / 2) * 2;
  return Math.min(56, Math.max(24, v));
}
