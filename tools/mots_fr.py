# Liste de mots français pour le mode ABC (correction des mots épelés), triés du plus au moins fréquent.
# Source : FrequencyWords de Hermit Dave (fréquences des sous-titres OpenSubtitles 2018, fr_50k.txt),
# https://github.com/hermitdave/FrequencyWords — contenu sous licence CC BY-SA 4.0.
# Une seule forme par suite de lettres sans accents (la plus fréquente : « ete » -> « été »).
# Usage : python3 mots_fr.py fr_50k.txt ../models/mots_fr.txt
import sys, re, unicodedata
seen, out = set(), []
for line in open(sys.argv[1], encoding='utf8'):
    w = line.rsplit(' ', 1)[0].strip()
    if not re.fullmatch(r"[a-zàâäçéèêëîïôöùûüÿœæ'\-]+", w) or len(w) > 25 or w[0] in "'-" or w[-1] in "'-": continue
    k = re.sub('[^a-z]', '', unicodedata.normalize('NFD', w.replace('œ', 'oe').replace('æ', 'ae')).encode('ascii', 'ignore').decode())
    if not k or k in seen: continue
    seen.add(k); out.append(w)
    if len(out) >= 40000: break
open(sys.argv[2], 'w').write('\n'.join(out))
print(len(out), 'mots')
