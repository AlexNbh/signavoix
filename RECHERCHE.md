# Journal de recherche

Veille pour améliorer SignaVoix : ce qui a été cherché, trouvé, et ce qu'on en a fait. Les recherches automatiques (toutes les heures) s'ajoutent en bas.

## Déjà exploré (décembre 2026)
- **Données** : LSFB-ISOL / LSFB-CONT (Université de Namur, LSF de Belgique, CC BY-NC-SA 4.0) → vocabulaire de base actuel (466 signes). LSF_data (Hugging Face, MIT, 1 140 vidéos de LSF française) → dictionnaire en vidéo. MEDIAPI-SKEL (Ortolang, CC BY-NC), Dicta-Sign-LSF-v2, Matignon-LSF : connus, pas encore utilisés.
- **Projets** : CodeEliott/lsf-alphabet (Apache 2.0) → alphabet. adja2023/French-Sign-Language (liste des mots du dictionnaire). lsfb-live, pytalk-LSF, sign-language-processing/segmentation, OpenHands, Fingloo, SignOn, Signa : comparés.
- **Méthodes** : gagnants Kaggle ASL (convolutions 1D + transformeur sur points MediaPipe) ; classe « fond » pour la signature continue (essayée : 65 % des transitions détectées mais 30 % des signes rejetés, pas activée) ; prototypes / empreintes pour apprendre avec peu d'exemples.
- **Mesure** : reconnaître un signe du dictionnaire à partir d'une seule vidéo d'une autre personne : 3 % en tête, 26 % dans les 10 premiers → non activé ; l'apprentissage personnel reste le cœur.
- **LiDAR / Face ID** : inaccessibles depuis une page web ; piste pour une future app native.

## 18/12/2026, 11 h 48 UTC : nouvelles données LSF, méthodes « peu d'exemples », MediaPipe
**Cherché** : jeux de données de LSF française parus en 2026 ; reconnaissance à partir de peu d'exemples sur des points du corps ; nouvelle version de MediaPipe pour le navigateur.

**Trouvé**
- **Signaire LSF de ~2 000 signes** (≈ 25 000 occurrences), extrait automatiquement de 86 h d'émissions télévisées sous-titrées : de la Garza et al., « Extracting Signs from Weakly Aligned Sign Language Corpora: A Study on LSF and LSM », atelier langues des signes de LREC 2026 ([page](https://www.sign-lang.uni-hamburg.de/lrec/pub/26039.html), [ACL Anthology](https://aclanthology.org/2026.signlang-1.19/), [LISN](https://www.lisn.upsaclay.fr/publications/extracting-signs-from-weakly-aligned-sign-language-corpora-a-study-on-lsf-and-lsm/)). L'article est sous CC BY-NC 4.0 ; **aucune publication des données trouvée**. Intérêt : **très fort** (ce serait la première grande base de signes de LSF française, interprètes à la télévision) → écrire aux auteurs (LISN, Université Paris-Saclay) pour demander l'accès, dans le cadre d'un projet non commercial et ouvert.
- **STVD-LSF** : ≈ 7,5 h de LSF, 15 interprètes ([site](https://dataset-stvd.univ-tours.fr/lsf/index.html)), recherche non commerciale. Phrases continues sans annotation signe par signe évidente : intérêt moyen (entraînement de la segmentation).
- **Matignon-LSF** : un article de 2026 sur les entités nommées (lieux, personnes) ; corpus déjà connu, utile pour la traduction plus que pour la reconnaissance de signes isolés.
- **Peu d'exemples** : prototypes sur squelette pour l'ASL ([arXiv 2512.10562](https://arxiv.org/abs/2512.10562v1), ≈ 30 % sur un jeu jamais vu sans réentraînement) ; reconnaissance « un seul exemple » sur points du corps ([arXiv 2502.20171](https://arxiv.org/html/2502.20171v1)). Cohérent avec notre mesure (3 % / 26 % sur 1 085 mots d'un signeur à l'autre) : même l'état de l'art reste loin de ce qu'il faut pour parler à la place de quelqu'un. Confirme le choix : apprentissage personnel + données collectives.
- **MediaPipe Tasks Vision 1.4.0** est paru le 11/12/2026 sur npm (nous utilisons 0.10.21). Aucune note de version trouvée. Intérêt : possible gain de vitesse ou de précision, mais changement de version majeure.

**Décision** : rien n'est changé sur le site cette heure-ci.
- À faire : comparer 0.10.21 et 1.4.0 (temps par image, points détectés sur les vidéos du dictionnaire) avant toute mise à jour ; une mise à jour du moteur doit être vérifiée sur un vrai iPhone.
- À proposer à l'utilisateur : demander l'accès au signaire LSF de 2 000 signes.

## 18/12/2026, 12 h 52 UTC : MediaPipe 1.4.0 mesuré, pas de mise à jour
**Mesuré** : la version actuelle (0.10.21) contre la 1.4.0, avec les mêmes modèles (mains, buste), sur 712 images de 20 vidéos du dictionnaire (Laura Jauvert), dans Chromium, sur le processeur (deux passages chacun). Outil : `tools/bench/mediapipe.js`.

| | 0.10.21 (actuelle) | 1.4.0 |
|---|---|---|
| temps par image, mains | 117 et 122 ms | 139 et 133 ms (≈ +14 %) |
| temps par image, buste | 42 et 44 ms | 46 et 44 ms |
| mains trouvées par image | 1,080 | 1,003 (≈ 7 % de mains en moins) |

Les points ne sont identiques que sur 272 images sur 712 : le moteur a changé. Les temps absolus sont ceux d'un serveur sans carte graphique ; un téléphone, lui, utilise sa carte graphique.

**Décision** : **pas de mise à jour**. La 1.4.0 est un peu plus lente et trouve moins de mains ici. Les signes appris sont gardés en points bruts : un changement de moteur ne les effacerait pas, mais il pourrait les rendre moins bien reconnus. À refaire avec la version suivante, ou sur un vrai téléphone.

## 18/12/2026, 13 h 52 UTC : ce que les personnes sourdes attendent (et redoutent) de ces outils
**Cherché** : avis et études de la communauté sourde sur les outils de reconnaissance et de traduction de la langue des signes ; applications françaises proches.

**Trouvé**
- Enquête mondiale « Nothing about us without us » ([arXiv 2512.08839](https://arxiv.org/html/2512.08839)) et dossier de Northeastern University (mars 2026, [article](https://news.northeastern.edu/2026/03/19/sign-language-technology-skepticism/)) : **scepticisme répandu**. Ce qui est reproché : des outils faits *sans* les personnes sourdes, qui appauvrissent la langue, et qui prétendent remplacer les interprètes. Ce qui est attendu : conception menée avec ou par des personnes sourdes, données de qualité, « un outil, pas un remplaçant ». Une étude CHI 2026 sur des créateurs sourds ([arXiv 2602.10235](https://arxiv.org/html/2602.10235v1)) va dans le même sens, ainsi que l'étude de 2023 de Microsoft Research sur la communauté sourde aux États-Unis ([lien](https://microsoft.com/en-us/research/?p=979521)).
- En France : Rogervoice (sous-titrage des appels), Acceo (visio-interprétation LSF), Elix (dictionnaire de 13 500 signes), SignEveil (apprentissage avec un avatar). Aucune application de reconnaissance de la LSF avec des avis de personnes sourdes n'a été trouvée : SignaVoix comble un vide, avec les précautions ci-dessus ([veille INSEI, avril 2026](https://www.insei.fr/sites/default/files/inline-fles/Bulletin%20de%20veille%20Sourds_Malentendants%20n%C2%B096%20-%20avril%202026.pdf)).

**Ce qui conforte nos choix** : l'app apprend la façon de signer de la personne (elle ne lui impose pas une norme), se tait plutôt que de se tromper, et la collecte se fait avec un accord explicite.

**Fait** : deux principes ajoutés à CONTRIBUTING.md (« un outil, pas un remplaçant d'interprète » ; « rien sur nous sans nous »).

**À proposer à l'utilisateur** : faire tester l'app par quelques personnes sourdes en plus de son ami (association locale) avant d'ouvrir la collecte, et les associer aux choix.

## 18/12/2026, 14 h 52 UTC : projets GitHub récents, et guide de cadrage ajouté
**Cherché** : dépôts GitHub actifs depuis juin 2026 sur la LSF et la reconnaissance de signes dans le navigateur.

**Trouvé**
- **SignBridge** (app iPhone gratuite, hors ligne, de Mehdi Desmartin ; [site](https://signbridge-app.com/), [dépôt du site](https://github.com/mdesmartin/signbridge-site)) : reconnaît des signes LSF et affiche une phrase associée, lue à voix haute, en particulier pour les urgences (« J'ai mal ici », « Je voudrais voir un docteur »). Code de l'app non public. Idée reprise : **un guide de cadrage** pour aider la personne à bien se placer.
- **obs-sign-language-subtitles** ([dépôt](https://github.com/Royalxm/obs-sign-language-subtitles), MIT) : sous-titres en direct pour les personnes sourdes qui font des diffusions en direct, par DTW sur les points des mains, signes appris par la personne (5 répétitions), alphabet. Même constat que nous : « il n'existe pas de jeu de données public de LSF signe par signe, chacun signe différemment, enregistrer ses propres signes est ce qui marche ».
- CodeEliott/lsf-alphabet toujours actif (déjà utilisé). Plusieurs petits projets étudiants sur la LSF (GRU, MediaPipe), sans données ni résultats réutilisables.

**Fait : guide de cadrage.** Quand les épaules sortent du cadre, que la personne est trop près ou trop loin, ou que le haut de la tête est coupé, un message court s'affiche en haut de l'écran. Il n'apparaît que si le problème dure plus de 1,2 s, reste au plus 6 s, et ne revient pas avant 30 s. La position d'un signe se mesure par rapport aux épaules : un buste mal cadré fausse la reconnaissance.

**Mesuré** :
- 0 fausse alerte sur 3 362 images bien cadrées (57 vidéos du dictionnaire) ;
- les 5 cas de mauvais cadrage sont bien détectés (`tests/cadrage.test.js`) ;
- toute la suite de tests passe.

## 18/12/2026, 15 h 52 UTC : transcription de l'interlocuteur sans envoyer sa voix

**Cherché** : où part la voix de la personne entendante quand on appuie sur « Écouter ». Existe-t-il une reconnaissance vocale sur l'appareil, depuis une page web ?

**Trouvé** :
- Chrome 139 et plus : la reconnaissance vocale peut tourner sur l'appareil. Elle utilise `SpeechRecognition.available()`, `install()` et `processLocally`, avec un pack d'environ 60 Mo par langue. Sources : [MDN processLocally](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally), [MDN available()](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/available_static), [Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM).
- Ce mode a été désactivé sur ChromeOS parce qu'il était incomplet. Brave signale aussi un `install()` qui ne se termine jamais ([brave-browser#55414](https://github.com/brave/brave-browser/issues/55414)).
- Une option `quality` est en discussion (mai 2026).
- Safari (iPhone) : pas d'`available()`. `webkitSpeechRecognition` n'offre aucune garantie de traitement local ([Addpipe](https://blog.addpipe.com/apple-speechanalyzer-api/)).

**Intérêt** : réel. Aujourd'hui, la voix de l'interlocuteur part chez Google ou Apple (c'est indiqué dans `confidentialite.html`). En local, elle resterait sur le téléphone et la transcription marcherait sans réseau.

**Fait** :
- Implémenté sur la branche `essai-transcription-locale`, **non mise en ligne** :
  - un bouton « Transcrire sans envoyer la voix » qui installe le français ;
  - la mention « transcrit sur ce téléphone » ;
  - un retour au service du navigateur en cas d'erreur ;
  - le test `ecoute-locale.test.js`, avec une fausse API.
- Le test avec la fausse API passe.

**Pourquoi ce n'est pas en ligne** : dans le Chromium 158 de test, sans interface, appeler `available()` ou `start()` avec `processLocally` **fait planter la page**. La reconnaissance vocale classique, elle, ne plante pas. C'est sans doute lié à ce Chromium de test, mais je ne peux pas le vérifier sur un vrai téléphone. Or un plantage en pleine conversation serait pire que le gain.

**À faire** : essayer cette branche sur un vrai Chrome Android. Si ça marche, la fusionner en gardant l'appel derrière un geste de l'utilisateur, jamais au chargement.

## 18/12/2026, 16 h 52 UTC : batterie et chauffe pendant les silences

**Cherché** : comment limiter la consommation d'un suivi des mains en continu dans un navigateur mobile. Une conversation, c'est beaucoup de moments où la personne écoute, les mains baissées.

**Trouvé** :
- Aucune mesure publiée sur la batterie pour MediaPipe dans le web.
- MediaPipe ne relance déjà son détecteur de paume que lorsque le suivi est perdu ([Google Research](https://research.google/blog/on-device-real-time-hand-tracking-with-mediapipe/)). Le principe « ne calculer que quand c'est utile » est donc celui du modèle lui-même.
- Le fil [AR Guitar](https://discuss.ai.google.dev/t/ar-guitar-mobile-phone-performance/191962) signale des téléphones qui ralentissent avec le suivi en continu.

**Fait : mode veille (mis en ligne)**
- Sans aucune main visible depuis 2 s, l'app analyse une image de caméra sur deux, saute le visage et suit le buste environ 4 fois par seconde, ce qui suffit au guide de cadrage.
- Dès qu'une main apparaît, tout repart à pleine vitesse à l'image suivante.

**Mesuré** :
- Analyses par image de caméra sans mains : de 2 à **0,56**, soit **72 % de calcul en moins**, d'après `tests/veille.test.js`.
- Reconnaissance inchangée : mêmes résultats avant et après sur les tests `signes`, `phrases`, `apprendre-en-utilisant`, `epeler`, `lettre-j-60ips` et `dictionnaire`. Les distances ne varient qu'au centième.
- Toute la suite de tests passe.
- Le gain réel en autonomie reste à confirmer sur un téléphone.

## 18/12/2026, 17 h 52 UTC : bugs de la voix sur iPhone (Safari)

**Cherché** : les bugs connus de la synthèse vocale web dans Safari iOS et en appli sur l'écran d'accueil, qui pourraient toucher SignaVoix.

**Trouvé** (WebKit Bugzilla) :
- Les événements `onstart` / `onend` ne sont pas fiables pour une phrase lancée juste après `speechSynthesis.cancel()` ([295518](https://bugs.webkit.org/show_bug.cgi?id=295518)). Un bug plus ancien du même type existe depuis iOS 13.4 ([211776](https://bugs.webkit.org/show_bug.cgi?id=211776)).
- Des voix manquent dans l'API web depuis iOS 18 ([forum Apple](https://developer.apple.com/forums/thread/764438)).
- Avec le bouton silencieux activé, le son d'une appli installée peut être joué sans volume ([airi#894](https://github.com/moeru-ai/airi/issues/894)). SignaVoix contourne déjà ce problème avec la piste audio silencieuse.

**Problème réel dans SignaVoix** : l'app appelle `cancel()` puis `speak()` (avec `interrupt`, les préréglages, l'amorce). Pendant que le téléphone parle, elle met en pause l'écoute de l'interlocuteur, et elle n'attendait que `onend` pour la relancer. Si Safari oublie `onend`, **la transcription reste coupée** sans que la personne sourde puisse l'entendre ou s'en rendre compte.

**Fait (mis en ligne)** : un filet de sécurité. Deux fois par seconde, l'app vérifie `speechSynthesis.speaking` et `pending`, et relance l'écoute dès que la voix s'est tue, même sans `onend`.

**Mesuré** avec `tests/voix-sans-fin.test.js` (une fausse synthèse qui ne déclenche jamais `onend`) :
- avant : l'écoute ne reprend jamais ;
- après : elle reprend moins d'une seconde après la fin de la voix.

Toute la suite de tests passe.

## 18/12/2026, 18 h 52 UTC : conservation des signes appris sur le téléphone

**Cherché** : quand un navigateur efface-t-il les données d'un site ? Quelle place laisse-t-il ?

**Trouvé** :
- Safari efface tout le stockage écrit par une page (localStorage, IndexedDB) si le site n'a pas été ouvert depuis **7 jours d'utilisation de Safari**. Une app **ajoutée à l'écran d'accueil** a son propre compteur, remis à zéro à chaque utilisation ([WebKit, politique de stockage](https://webkit.org/?p=14403), [forum Apple](https://developer.apple.com/forums/thread/710157)).
- `navigator.storage.persist()` est accordé selon des critères propres à chaque navigateur, par exemple l'ajout à l'écran d'accueil. Rien n'est garanti.

**Problème réel trouvé en mesurant** :
- Un exemple de signe avec ses points bruts pèse environ 14 600 caractères. Un signe complet (8 exemples personnels et 5 appris en utilisant l'app) pèse environ 190 000 caractères.
- localStorage plafonne à environ **5,2 millions de caractères** dans Chromium (mesuré). Cela fait environ 27 signes complets, ou 71 signes de 5 exemples. Safari a une limite comparable.
- Au-delà, `store.set` échouait **sans aucun message** : les nouveaux signes disparaissaient au rechargement. L'apprentissage pendant l'utilisation remplit justement cette mémoire.

**Fait (mis en ligne)** :
- Les signes appris sont rangés dans **IndexedDB** (nouveau fichier `kv.js`), qui offre des centaines de Mo.
- L'ancien vocabulaire est migré automatiquement depuis localStorage, puis effacé de localStorage.
- Repli sur localStorage si IndexedDB ne marche pas, avec un délai de garde de 3 s.
- Si la mémoire est pleine, un message le dit et propose d'exporter des signes.
- `navigator.storage.persist()` est demandé au premier signe appris.

**Mesuré** avec `tests/memoire.test.js` :
- 60 signes de 5 exemples, soit 4,4 millions de caractères, sont tous retrouvés après rechargement ;
- la migration depuis l'ancien format marche ;
- toute la suite de tests passe.

**Conseil à transmettre** (corrigé à 19 h 52, voir plus bas) : sur iPhone, ajouter SignaVoix à l'écran d'accueil protège les signes. Mais la transcription vocale n'y marche pas : il faut choisir.

## 18/12/2026, 19 h 52 UTC : appli sur l'écran d'accueil d'un iPhone et transcription

**Cherché** : la reconnaissance vocale du navigateur (`webkitSpeechRecognition`) marche-t-elle dans une app ajoutée à l'écran d'accueil d'un iPhone ? Il s'agit de vérifier le conseil donné à 18 h 52.

**Trouvé** :
- Non, toujours pas. Le bug WebKit [225298](https://bugs.webkit.org/show_bug.cgi?id=225298) est toujours ouvert : un ingénieur WebKit confirme que l'API n'est pas disponible dans ces apps.
- Les tables de compatibilité la notent absente dans les apps de l'écran d'accueil ([forum Apple 748048](https://developer.apple.com/forums/thread/748048), [Firtman](https://firt.dev/ios-14.5/)).
- Aucune source d'iOS 18 ou plus récente n'annonce de correction.

**Conséquence** : sur iPhone, il faut choisir.
- Depuis l'écran d'accueil, les signes sont protégés de l'effacement après 7 jours, mais le bouton « Écouter » ne marche pas.
- Dans Safari, la transcription marche, mais Safari peut effacer les signes si l'app reste 7 jours sans être ouverte.

La seule protection valable dans les deux cas, c'est **l'export**.

**Fait (mis en ligne)** : un rappel de sauvegarde discret dans l'écran « Apprendre ».
- Il indique la date de la dernière sauvegarde.
- Il passe en orange à partir de 3 signes jamais exportés, ou si des signes ont changé depuis un export de plus de 7 jours. Sur iPhone, il précise le risque lié à Safari.
- L'export enregistre la date. Un partage annulé ne compte pas comme une sauvegarde.

**Testé** avec `tests/sauvegarde.test.js` (les 5 situations) ; toute la suite de tests passe. C'est une protection, pas un gain de reconnaissance : rien à mesurer côté précision.

## 18/12/2026, 20 h 52 UTC : lisibilité de la transcription pour les personnes sourdes

**Cherché** : les recommandations de la recherche sur l'affichage des sous-titres et des transcriptions en direct pour les personnes sourdes et malentendantes (taille, couleur, personnalisation).

**Trouvé** :
- Les lecteurs sont sensibles aux réglages d'affichage : vitesse, taille de police, décorations ([Rochester, lisibilité des sous-titres](https://www.cs.rochester.edu/hci/pubs/pdfs/caption_readability.pdf)).
- La personnalisation des sous-titres (taille, couleur, position) est un besoin reconnu ([Jain et al., ASSETS 2018](https://soundability.eecs.umich.edu/img/portfolio/Jain_DHHMobileContexts_ASSETS18.pdf)).
- Sur la couleur et le poids de la police, l'étude Caption Royale ([arXiv 2404.10153](https://www.arxiv.org/pdf/2404.10153)) apporte des résultats.
- Les applis du commerce mettent en avant « un texte aussi grand que vous voulez » ([Live Captions +](https://apps.apple.com/us/app/live-captions/id6449623259)).
- Aucune valeur chiffrée universelle : c'est la personne qui doit pouvoir choisir.

**Intérêt** : le texte de l'interlocuteur était fixé à 24 px. C'est trop petit pour une personne qui voit mal, ou si le téléphone est posé sur une table, et c'est inutilement grand pour d'autres.

**Fait (mis en ligne)** : un réglage « Taille du texte de l'interlocuteur », de 18 à 56 px, dans les réglages de la voix. Il est gardé après rechargement.

**Testé** avec `tests/taille-texte.test.js` (24 px par défaut, 44 px après réglage et après rechargement). Toute la suite de tests passe. C'est un confort d'accessibilité, sans précision à mesurer.

**Pistes non faites** : surligner les mots-clés, qui faciliterait la lecture d'après Rochester ; régler le contraste et la couleur. À discuter avec l'utilisateur sourd.

## 18/12/2026, 21 h 52 UTC : apprendre un signe à partir d'un seul exemple, et angles des doigts

**Cherché** : les publications récentes sur la reconnaissance de signes isolés à partir d'un seul exemple, ou de quelques-uns (one-shot / few-shot), sur les points du squelette.

**Trouvé** :
- **Geometry-Aware Metric Learning for Cross-Lingual Few-Shot SLR on Static Hand Keypoints** ([arXiv 2603.09213](https://arxiv.org/html/2603.09213), mars 2026, CC BY-NC-ND 4.0). Décrire la main par des angles, qui ne changent pas si la main tourne ou change de taille, plutôt que par des coordonnées, transfère mieux d'un alphabet manuel à l'autre.
- **Representing Signs as Signs: One-Shot ISLR** ([arXiv 2502.20171](https://arxiv.org/abs/2502.20171), Vandendriessche et al.). Les auteurs le présentent comme indépendant de la langue des signes et valable pour de grands vocabulaires. Le texte complet n'a pas pu être lu ici, car arxiv.org n'est pas accessible depuis cet environnement. À lire, en vérifiant la licence du code s'il est publié.
- **Few-Shot Prototypical Networks for ASL** ([arXiv 2512.10562](https://arxiv.org/abs/2512.10562), décembre 2025). Environ 30 % de réussite sur un jeu de données jamais vu, sans réentraînement : du même ordre que notre essai d'empreintes.

**Mesuré** : j'ai ajouté 38 angles de doigts (flexion des 3 articulations de chaque doigt et écartement entre doigts voisins, pour chaque main) aux caractéristiques de la comparaison DTW. Le test porte sur le banc d'essai du dictionnaire : 88 requêtes, chaque signe étant fait par une autre personne, parmi 1 085 mots.

| Méthode | top-1 | top-5 | top-10 |
|---|---|---|---|
| DTW actuel (98) | 3 | 10 | 14 |
| + angles ×2 | 6 | 11 | 15 |
| + angles ×4 | 6 | 13 | 13 |
| + angles ×8 | 5 | 13 | 15 |

**Conclusion** : le gain va dans le bon sens mais reste **trop faible pour être significatif**. Passer de 3 à 6 réussites sur 88, c'est dans le bruit de la mesure. **Rien n'a été mis en ligne.** À retester sur ce qui compte vraiment, les signes appris par la personne elle-même, quand on aura de vraies séances de ton ami.

## 18/12/2026, 22 h 52 UTC : volume téléchargé (forfait mobile)

**Cherché** : combien l'app coûte en données mobiles, et si les modèles sont téléchargés deux fois à la première visite (une fois par la page, une fois par le service worker).

**Mesuré sur le site en ligne** :
- **1re visite : 18,2 Mo.** L'essentiel vient de quatre fichiers : le modèle des mains (5,9 Mo), le buste (5,0 Mo), le visage (3,3 Mo) et le moteur WebAssembly (2,9 Mo).
- Aucun doublon : le service worker réutilise ce que la page a déjà reçu.
- **2e visite : environ 0 Mo.** Tout sort du cache.
- Tous les fichiers texte (JS, JSON, liste de mots) sont bien compressés par GitHub Pages.

**Conclusion** : pas de gaspillage à corriger, rien de modifié. Les 18 Mo sont le minimum tant qu'on garde ces trois modèles. Seule piste : charger le modèle du visage plus tard, mais il sert à distinguer bonjour de merci ; à ne pas faire. À dire à ton ami : ouvrir l'app une première fois en Wi-Fi.

## 18/12/2026, 23 h 52 UTC : urgences, le 114

**Cherché** : comment une personne sourde joint les secours en France, et ce que SignaVoix doit proposer en situation d'urgence.

**Trouvé** :
- Le **114** est le numéro d'urgence national, gratuit, pour les personnes sourdes, sourdaveugles, malentendantes et aphasiques. Il est joignable 24 h sur 24 par SMS, par l'appli « Urgence 114 » (visio en LSF, tchat, images) ou par le site urgence114.fr.
- Ses agents, sourds ou entendants, sont formés à la LSF ; ils transmettent l'appel au SAMU, aux pompiers, à la police ou à la gendarmerie.
- Le 114 demande le **nom**, l'**adresse précise** et le **motif**.
- Sources : [service-public.gouv.fr](https://www.service-public.gouv.fr/particuliers/vosdroits/F33954), [Gendarmerie](https://www.gendarmerie.interieur.gouv.fr/gendinfo/actualites/2024/journee-mondiale-des-sourds-le-114-est-leur-numero-d-urgence), [AP-HP](https://www.aphp.fr/actualites/le-114-est-le-service-public-gratuit-reserve-aux-personnes-sourdes-sourdaveugles).
- Un article de 2026 dit que le 114 reste trop méconnu ([infirmiers.com](https://www.infirmiers.com/profession-ide/interprofessionnalite/numero-durgence-pour-les-sourds-et-les-malentendants-le-114-reste-encore-trop-meconnu)).

**Problème trouvé dans l'app** :
- Les phrases d'urgence n'apparaissaient qu'avec un QR code « lieu=urgence ».
- La première phrase demandait à la personne entendante d'appeler « le 114 par SMS ». Or le 114 est fait pour la personne sourde elle-même ; une personne entendante appelle le 112.

**Fait (mis en ligne)** :
- Le bloc « Urgence » est **toujours** présent dans les phrases rapides : en bas d'habitude, en tête avec le QR d'urgence.
- Phrases corrigées et complétées : « Appelez les secours, le 112 », « Je suis sourd(e), je ne peux pas téléphoner », « Quelle est l'adresse exacte ici ? » (le 114 la demande), « Restez avec moi ».
- Liens directs « SMS au 114 » et appli Urgence 114.

**Testé** avec `tests/urgence.test.js` ; toute la suite de tests passe.

## 19/12/2026, 00 h 52 UTC : projets GitHub récents (LSF / LSFB), et les vidéos LSFB sont-elles écrasées ?

**Cherché** : les dépôts GitHub sur la LSF ou la LSFB mis à jour en novembre et décembre 2026 (via `gh search repos`).

**Trouvé** :
- **ananalab/Sign-recognition-with-a-Conv-Transformer** (licence non indiquée) : signes isolés à partir de points MediaPipe, avec démo dans le navigateur. Sur 100 signes LSFB, testé sur 40 personnes jamais vues à l'entraînement : 68,3 % en tête. Ses observations :
  - pré-entraîner sur l'ASL n'aide jamais la LSFB ;
  - **remettre chaque clip dans la main dominante** est le réglage qui compte le plus ;
  - la quantification INT8 naïve fait tomber le modèle de 68 % à 34 % ;
  - les **vidéos LSFB seraient anamorphosées (16:9 PAL)**, donc l'axe vertical serait à corriger.
- **khaledboujel-cloud/signbridge** (MIT) : 30 signes LSFB évalués sur des personnes jamais vues, et version Python du modèle d'alphabet de CodeEliott, le même que le nôtre. Il l'annonce franchement comme un prototype, « pas un interprète ».
- **lingua-libre/SignIt** (MIT) : extension de navigateur qui montre le signe LSF d'un mot à partir des vidéos de **Lingua Libre**, enregistrées par des signeurs bénévoles et déposées sur Wikimedia Commons (en général CC BY-SA 4.0). **Piste majeure pour le dictionnaire** : plus de mots, et plusieurs signeurs par mot pour une vraie évaluation. Mais lingualibre.org et commons.wikimedia.org ne sont pas accessibles depuis cet environnement : à faire ailleurs, en respectant le partage à l'identique (CC BY-SA) pour les données.

**Vérifié : l'écrasement des vidéos LSFB.** Notre modèle de base suppose des pixels carrés (aspect 720/576 = 1,25).
- Le fichier vidéo annonce bien des pixels carrés (SAR 1:1).
- Pourtant, à l'œil, la personne paraît étroite. Les proportions du visage et des épaules, comparées à LSF_data, donnent un aspect réel estimé entre 1,48 et 1,62.
- J'ai donc testé l'effet sur la reconnaissance : 192 vidéos de LSF française dont le mot existe dans le modèle LSFB, en faisant varier l'aspect.

| aspect × | 0,6 | 0,703 | 0,8 | 0,9 | **1** | 1,1 | 1,2 | 1,42 |
|---|---|---|---|---|---|---|---|---|
| top-1 | 25 | 28 | 27 | 30 | **28** | 26 | 25 | 23 |
| top-5 | 48 | 54 | 56 | 61 | **63** | 63 | 63 | 61 |

**Conclusion** : si l'entraînement avait vraiment été faussé, compenser en écrasant à 0,703 devrait aider. Au contraire, ça fait baisser le top-5 (63 → 54). Entre 0,9 et 1,2, les écarts sont dans le bruit. **Le réglage actuel est le meilleur : rien de modifié.** Une ré-entraînement avec un aspect corrigé reste une piste non prouvée.

**Retenu pour plus tard** : vérifier que l'entraînement remet bien les gauchers dans la main dominante. C'est le réglage qui compte le plus d'après ananalab ; aujourd'hui, `mirrorFrame` n'agit que si la personne coche « gaucher ».

## 19/12/2026, 01 h 52 UTC : détecter automatiquement les gauchers ?

**Cherché** : suite de la piste d'ananalab (« remettre chaque clip dans la main dominante compte le plus »). Peut-on éviter à un gaucher de cocher « gaucher », en essayant le geste tel quel et en miroir, puis en gardant la version la plus sûre ?

**Mesuré** sur les mêmes 192 vidéos de LSF française (modèle LSFB), en ne choisissant le miroir que s'il est 1,5 fois plus sûr :

| | top-1 | top-5 |
|---|---|---|
| tel quel (actuel) | 28 | 63 |
| toujours en miroir | 25 | 44 |
| le plus sûr des deux | 28 | 57 |

**Conclusion** : le choix automatique se trompe. Il prend le miroir pour 45 vidéos sur 192 alors que ces signeurs sont droitiers, et fait **perdre** 6 bonnes réponses dans le top-5. **Rien de modifié** : la case « gaucher » cochée par la personne reste la bonne solution. À reconsidérer seulement avec un modèle entraîné sur des clips tous remis dans la main dominante.

## 19/12/2026, 02 h 52 UTC : signer dans la pénombre

**Cherché** : comment se comporte la détection des mains quand la lumière baisse (café, soirée), et si on peut y remédier dans l'app.

**Mesuré** (banc d'essai : 398 images de 14 vidéos du dictionnaire, moteur de l'app ; image assombrie avec du bruit, comme un capteur dans la pénombre ; « rappel » = part des mains vues en pleine lumière qui sont encore trouvées) :

| condition | mains trouvées | en trop | rappel |
|---|---|---|---|
| bonne lumière, seuil 0,5 (actuel) | 424 | 0 | 100 % |
| bonne lumière, seuil 0,25 | 525 | 132 | 93 % |
| pénombre (40 %), seuil 0,5 | 43 | 11 | 7,5 % |
| pénombre, seuil 0,35 | 37 | 10 | 6,4 % |
| pénombre, image éclaircie par logiciel | 22 | 9 | 3,1 % |
| très sombre (22 %), tous seuils | 0 | 0 | 0 % |

**Conclusion** : dans le noir, aucun réglage logiciel ne sauve la détection. Baisser les seuils ajoute de fausses mains, même en pleine lumière, et éclaircir l'image n'aide pas. Les seuils actuels (0,5) sont les bons. La seule solution est la lumière, mais la personne ne savait pas pourquoi rien ne marchait.

**Fait (mis en ligne)** : le guide de cadrage dit « Il fait trop sombre : mettez-vous face à une lumière ».
- **Indicateur** : 95e centile de la luminosité sur une vignette 32×24, calculé une fois par seconde, ce qui ne coûte presque rien. Le 95e centile plutôt que la moyenne, pour ne pas confondre un fond noir avec la pénombre.
- **Seuil** : 95. Sur 566 images bien éclairées du dictionnaire, cet indicateur ne descend jamais sous 104.
- **Testé** avec `tests/lumiere.test.js`, sur 57 images de 3 sources :
  - 0 fausse alerte en bonne lumière ;
  - 57 sur 57 détectées à 22 % de luminosité ;
  - 48 sur 57 à 40 %.
- La caméra factice des tests ne déclenche pas le message. Toute la suite de tests passe.

**Limite** : sur un vrai téléphone, l'exposition automatique éclaircit une scène sombre, avec du bruit. Le message pourrait alors se déclencher moins souvent que dans ces mesures. À vérifier en conditions réelles.

## 19/12/2026, 03 h 52 UTC : jeux de données ouverts pour l'alphabet LSF

**Cherché** : un jeu de données ouvert d'épellation (dactylologie) en LSF, pour mesurer ou améliorer le mode ABC.

**Trouvé** : **aucun pour la LSF.** Il en existe pour d'autres langues des signes :
- LSE-FS-UVigo, épellation continue en langue des signes espagnole : 3 010 séquences, 42 signeurs ([Zenodo](https://zenodo.org/doi/10.5281/zenodo.15797079)) ;
- Bukva, alphabet russe, avec code et modèles publiés ([arXiv 2410.08675](https://arxiv.org/html/2410.08675v1)) ;
- FSboard, plus de 3 millions de caractères en ASL filmés au smartphone ([arXiv 2407.15806](https://arxiv.org/pdf/2407.15806)).

Un recensement liste 120 jeux de données dans 35 langues des signes ([arXiv 2512.14489](https://arxiv.org/pdf/2512.14489v1)) ; il reste à vérifier s'il en signale un pour la LSF.

**Intérêt** : faible à court terme. Notre modèle d'alphabet (CodeEliott) n'a pas d'équivalent français à comparer. Les lettres que ton ami corrige à la main dans le mode ABC sont la seule source réaliste de données. Une évolution possible : apprendre de ces corrections, comme on le fait déjà pour les signes. **Rien de modifié.**

## 19/12/2026, 04 h 52 UTC : une voix de synthèse propre à SignaVoix (Piper dans le navigateur)

**Cherché** : peut-on générer une voix française de qualité directement dans le navigateur, hors ligne, au lieu de dépendre des voix système (différentes sur chaque téléphone, voix manquantes depuis iOS 18) ?

**Trouvé** :
- **Piper**, synthèse vocale neuronale VITS du projet Rhasspy (licence MIT d'après [cet article](https://romkakn.github.io/voice-reader/offline-neural-tts-browser-piper-webassembly.html)). Elle tourne en WebAssembly dans la page, plusieurs paquets npm l'emballent : `piper-tts-web`, [Mintplex-Labs/piper-tts-web](https://github.com/Mintplex-Labs/piper-tts-web), [piper-plus](https://github.com/ayutaz/piper-plus/).
- Il existe des voix françaises (siwis, upmc, tom…). Elles pèsent environ 60 à 75 Mo, mises en cache après le premier téléchargement.
- **La licence de chaque voix est à vérifier une par une** : certains jeux d'enregistrements sont non commerciaux.
- Une version allégée pour mobile a été présentée ([forum three.js](https://discourse.threejs.org/t/browser-local-piper-tts-smaller-faster-built-for-mobile-with-a-romanian-accent-demo/91628)).

**Intérêt** :
- Pour : la même voix sur tous les téléphones, 100 % hors ligne, plus de voix qui disparaît après une mise à jour d'iOS. Ça répond à la demande d'origine, « une voix que tu vas générer ».
- Contre : 60 à 75 Mo de plus, soit quatre fois l'app actuelle. Un délai avant chaque phrase sur un téléphone d'entrée de gamme. Et le contournement du bouton silencieux de l'iPhone serait à refaire.

**Décision** : rien de modifié cette nuit, car ce n'est pas « peu risqué ». C'est à proposer à l'utilisateur : une voix Piper **en option**, téléchargée seulement si la personne le choisit, la voix du système restant par défaut. Avant cela, il faudra mesurer le délai de la première phrase sur un vrai téléphone.

## 19/12/2026, 05 h 52 UTC : audit d'accessibilité automatique (axe-core)

**Cherché** : les défauts d'accessibilité détectables automatiquement (contrastes, libellés, titres, rôles ARIA), avec [axe-core](https://github.com/dequelabs/axe-core) 4 (MPL 2.0, utilisé seulement pour le test, rien d'ajouté à l'app). L'audit a porté sur l'accueil, l'écran caméra et les 4 panneaux (réglages, phrases rapides, apprendre, partager).

**Trouvé** : **un seul défaut** dans les phrases rapides, `heading-order` : on passait d'un titre de niveau 2 à des titres de niveau 4, ce qui gêne la navigation par titres des lecteurs d'écran (utiles aux personnes sourdaveugles).

**Fait (mis en ligne)** : ces titres passent au niveau 3. Résultat : **0 défaut** sur les 6 écrans. Toute la suite de tests passe.

**Limite** : un audit automatique ne remplace pas un essai réel avec VoiceOver ou TalkBack et une personne qui s'en sert.

## 19/12/2026, 06 h 52 UTC : quand la caméra est refusée

**Cherché** : ce que voit la personne quand le démarrage échoue (caméra refusée, absente, ou déjà prise par une autre appli). C'est le premier contact avec l'app ; un refus par erreur arrive souvent quand on ouvre un QR code pour la première fois.

**Trouvé (bug)** : l'explication « Caméra refusée. Réglages > Safari > Caméra… » existait, mais elle s'écrivait dans la même zone que la progression du chargement du moteur. Le moteur finit de charger après le refus et **vidait cette zone** : il ne restait qu'un bouton « Réessayer », qui ne peut pas marcher tant que la caméra est bloquée. Je l'ai vu sur une capture d'écran.

**Fait (mis en ligne)** :
- Le message sur la caméra a sa propre zone, bien visible, annoncée aux lecteurs d'écran (`role="alert"`), et le chargement ne l'efface plus.
- Deux cas fréquents ont maintenant un message clair : aucune caméra trouvée ; caméra déjà utilisée par une autre appli (visio, appareil photo).

**Testé** avec `tests/camera-refusee.test.js` (refus simulé) : le message reste affiché après la fin du chargement. Toute la suite de tests passe. Un essai `bouche-menton` a donné une fois 39 sur 40, puis 40 sur 40 deux fois de suite : c'est un aléa de minutage du navigateur de test, sans lien avec ce changement.

## 19/12/2026, 07 h 52 UTC : l'app marche-t-elle vraiment sans réseau ?

**Cherché** : vérifier sur le site en ligne la promesse « l'app s'ouvre même sans réseau après la première visite ». C'est utile dans un sous-sol, un hôpital ou à l'étranger.

**Mesuré** (Chromium, site en ligne) : une première visite, puis passage hors ligne et rechargement.
- **Elle démarre hors ligne en 0,6 s**, sans aucune erreur : caméra, moteur, vocabulaire de base, alphabet et liste de mots.
- 33 fichiers sont en cache.
- Seules les **vidéos du dictionnaire** (23 Mo) ne sont pas gardées hors ligne. C'est un choix fait pour ne pas surcharger le téléphone ; le reste du dictionnaire (recherche, mots) marche.

**Conclusion** : rien à corriger. Une idée pour plus tard : garder hors ligne les vidéos des signes **déjà consultés**, pour que ceux qui ont servi une fois restent visibles sans réseau. À faire seulement si ton ami en a besoin, car Safari ne lit pas bien les vidéos servies par le service worker (requêtes Range).

## 19/12/2026, 08 h 52 UTC : longues conversations (fuite de mémoire ?)

**Cherché** : une fuite de mémoire finirait par faire planter la page en pleine conversation sur un téléphone. Elle grossirait au fil des minutes.

**Mesuré** (Chromium, app réelle, caméra factice, ramasse-miettes forcé avant chaque mesure, 3 minutes, environ 1 900 images analysées) :
- mémoire JavaScript : 10,3 → 11,3 Mo, puis **stable** (11,2 à 11,3 Mo de 60 s à 180 s) ;
- éléments de la page : 1 433 → 1 435, stables ;
- écouteurs d'événements : 97, constants.

**Limite** : la caméra factice ne montre pas de mains, donc l'app était surtout en veille. J'ai essayé de faire tourner la reconnaissance en continu sur des vidéos du dictionnaire, mais ce conteneur n'a pas de carte graphique : 4,5 s par image, impossible de tenir plusieurs minutes. **À refaire** sur une machine avec carte graphique, ou sur téléphone avec le débogage à distance.

**Conclusion** : aucune fuite visible dans la boucle caméra et la veille. Rien de modifié.

## 19/12/2026, 09 h 52 UTC : Safari « Bloquer tous les cookies », l'app ne démarrait plus

**Cherché** : comment l'app réagit quand le navigateur interdit le stockage local. C'est le cas sur Safari avec le réglage « Bloquer tous les cookies », dans certains modes privés, ou sur un téléphone géré par une entreprise ou une école. Dans ces cas, même *lire* `localStorage` lève une erreur `SecurityError`.

**Trouvé (bug grave)** : six fichiers (`app.js`, `model.js`, `words.js`, `ctx.js`, `spell.js`, `collect.js`) lisaient ou écrivaient `localStorage` sans protection, dont une lecture dès le chargement d'`app.js`. Résultat mesuré : **l'app ne démarrait pas du tout**, sans aucun message.

**Fait (mis en ligne)** : un module `store.js` donne un accès protégé au stockage. Si le stockage est interdit, les valeurs sont gardées en mémoire le temps de la visite : l'app marche normalement et oublie seulement les réglages en partant. Une mémoire pleine continue d'être signalée, comme avant. Tous les accès des six fichiers passent maintenant par ce module.

**Testé** avec `tests/stockage-bloque.test.js`, où le stockage lève `SecurityError` :
- avant : l'app ne démarre pas ;
- après : elle démarre sans erreur, avec le moteur et le vocabulaire de base.

Toute la suite de tests passe, y compris les tests en Node (`mots`, `alphabet`).

## 19/12/2026, 10 h 52 UTC : avis d'utilisateurs d'applis comparables

**Cherché** : ce que reprochent les utilisateurs aux applis signes → voix et aux applis de transcription pour personnes sourdes (avis App Store, agrégateurs). Les extraits sont rares et anecdotiques.

**Trouvé** :
- **Signer (ASL → voix)** : « n'arrivait pas à lire ma façon de signer », « ne traduit qu'une dizaine de mots » ([App Store](https://goo.gle/3SoheHr)). Ça confirme notre choix : apprendre les signes *de la personne*, et dire clairement ce que l'app connaît.
- **SpeakLiz** : vocabulaire volontairement limité, d'abord des signes d'urgence ([App Store](https://apps.apple.com/app/id1239857536)).
- **Hand Talk** : un utilisateur réclame l'autre sens, signer pour obtenir du texte ([avis](https://justuseapp.com/en/app/659816995/hand-talk/reviews)). C'est le cœur de SignaVoix.
- **Ava (sous-titres)** : marche en Wi-Fi mais mal en données mobiles ; ne sait pas *qui* parle ([avis](https://justuseapp.com/en/app/1030067058/ava-24-7-accessible-life/reviews), source peu fiable).

**Intérêt pour SignaVoix** :
- La critique « marche mal en données mobiles » nous concerne aussi : notre transcription passe par le service du navigateur. C'est un argument de plus pour la transcription sur le téléphone, branche `essai-transcription-locale`, à tester sur un vrai Chrome Android.
- « Qui parle ? » : dans une conversation à plusieurs, rien ne distingue les voix. C'est hors de portée d'une page web aujourd'hui ; à noter pour plus tard.

**Vérifié au passage** : le code n'utilise aucune fonction JavaScript ou CSS récente qui exclurait les iPhone sous iOS 15, le minimum déjà imposé par MediaPipe. **Rien de modifié.**

## 19/12/2026, 11 h 52 UTC : changer de téléphone sans perdre ce que l'app a appris

**Cherché** : ce qu'emporte vraiment l'export « Exporter » (sauvegarde ou changement de téléphone).

**Trouvé (manque)** : l'export ne contenait que les **signes**. Trois autres choses que l'app apprend de la personne étaient perdues :
- les **lettres corrigées** à la main dans le mode ABC (`sv_letters`) ;
- les **mots** qu'elle épelle souvent (`sv_words`), qui font passer « IA » devant « ira » ;
- ses **enchaînements de mots** (`sv_ctx`), qui servent aux suggestions « Ensuite ? » et au bonus de contexte.

**Fait (mis en ligne)** :
- L'export (format v2) contient aussi ces trois éléments.
- L'import les **fusionne** avec ce que le nouveau téléphone sait déjà : les compteurs s'additionnent et on garde au plus 6 exemples par lettre. Puis l'app se recharge pour en tenir compte.
- Un ancien fichier (v1, signes seulement) s'importe toujours.

**Testé** avec `tests/export-complet.test.js` : export depuis un téléphone, import sur un autre qui sait déjà d'autres choses. On vérifie que la lettre est arrivée, que « IA » passe de 1 à 4 utilisations (1 + 3), que « pizza » est gardé et que « je → voudrais » passe de 1 à 3 (1 + 2). Toute la suite de tests passe ; `bouche-menton` a encore donné une fois 39 sur 40, puis 40 sur 40 (aléa de minutage connu).

## 19/12/2026, 12 h 52 UTC : nouveaux corpus LSF 2026

**Question :** des jeux de données LSF sortis récemment pourraient-ils enrichir le vocabulaire de base (aujourd'hui 466 signes LSFB) ?

**Trouvé :**
- *Matignon-LSF* (atelier LREC 2026) : LSF interprétée, repérage lexical. Licence de recherche.
- Corpus bilingue français–LSF (Gibet, Reverdy, Marteau) : CC BY-NC 4.0.
- Déjà sur Ortolang : Mediapi-RGB (86 h, usage académique), MEDIAPI-SKEL, CREAGEST, Dicta-Sign-LSF-v2.
- *Signes en famille* (Hugging Face) : CC BY-NC-ND 3.0.

**Conclusion :** aucun n'est utilisable aujourd'hui. Les licences sont « non commercial », « pas de modification » ou « usage académique ». Elles ne collent pas à un logiciel libre redistribué avec ses poids de modèle. La voie la plus réaliste reste un **partenariat avec un laboratoire** : il entraîne de son côté et publie des poids sous une licence compatible, ou bien la collecte consentie de SignaVoix est ouverte.

**Noté aussi :** `tests/bouche-menton.test.js` tire ses données au hasard. Un 39/40 de temps en temps est donc normal et ne signale pas une régression.

## 19/12/2026, 13 h 52 UTC : quelle voix parle par défaut ?

**Cherché** : quelles voix françaises les téléphones exposent à la synthèse web, et lesquelles sont à éviter. Source principale : le projet [readium/speech](https://github.com/readium/speech) (licence BSD 3 clauses). Il tient une liste des voix par langue, de leur qualité, et deux listes noires : les voix « Eloquence » d'Apple, très robotiques (Eddy, Flo, Grand-mère, Grand-père, Jacques, Reed, Rocko, Sandy, Shelley), et les voix fantaisie (Cloches, Murmure, Bulles…).

**Problème réel dans SignaVoix** : sans choix de la personne, l'app prenait la première voix française locale **par ordre alphabétique**. Résultat :
- sur iPhone : « Amélie », une voix du **Canada** ;
- sur Android : « Belgique » ou « Canada » passaient avant « France » ;
- sur Edge (Windows) : « Microsoft Claude », une voix du Canada aussi.

La première impression d'une personne entendante était donc un accent qui n'est pas celui de la personne sourde, voire une voix robotique.

**Fait (mis en ligne)** : `voices.js` classe les voix selon ces critères, dans l'ordre :
1. la région du téléphone (fr-BE, fr-CH, fr-CA…, sinon la France) ;
2. jamais une voix Eloquence ni une voix fantaisie ;
3. la voix par défaut du téléphone ;
4. une voix qui marche sans réseau ;
5. une voix « améliorée », « Premium » ou « Natural ».

Si la personne a déjà choisi une voix, son choix est gardé.

**Mesuré** avec `tests/voix-choix.test.js`, sur 5 listes imitées (iPhone, iPhone avec Audrey améliorée, Android France, Android Belgique, Edge) : bonne voix choisie **1 fois sur 5 avant, 5 fois sur 5 maintenant**. La suite complète passe.

**Limite** : ces listes sont imitées. Les noms exacts varient selon la version du téléphone, et rien n'a été vérifié sur un vrai appareil. Le classement repose donc sur des règles générales (région, nom), pas sur des noms exacts.

## 19/12/2026, 14 h 52 UTC : l'écran qui s'éteint pendant qu'on signe

**Cherché** : sur iPhone, le verrouillage automatique coupe l'écran après 30 s sans toucher, par défaut. Or on ne touche pas l'écran quand on signe. L'API Screen Wake Lock (que SignaVoix utilise déjà) est-elle fiable ?

**Trouvé** :
- [WebKit 254545](https://bugs.webkit.org/show_bug.cgi?id=254545) : le verrou d'écran ne faisait **rien** dans les applis ajoutées à l'écran d'accueil. Corrigé seulement dans iOS 18.4 ([notes de Safari 18.4](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes)). Or c'est justement le mode conseillé pour protéger les signes appris (voir 18/12, 18 h 52).
- [WebKit 255363](https://bugs.webkit.org/show_bug.cgi?id=255363) : le verrou peut ne pas revenir après un passage par l'écran d'accueil. SignaVoix le redemandait déjà au retour.
- De façon générale, le système peut relâcher le verrou de lui-même (mode économie d'énergie, batterie faible). SignaVoix ne le reprenait pas.

**Fait (mis en ligne)** :
- Si le système relâche le verrou pendant l'utilisation, l'app le reprend 1 s plus tard (3 fois par minute au plus, pour ne pas boucler).
- Quand le verrou ne peut pas marcher (iPhone avant 18.4 en appli d'écran d'accueil, ou navigateur sans l'API), un conseil s'affiche **une seule fois** : « Réglages › Luminosité et affichage › Verrouillage automatique › Jamais (pensez à le remettre après) ». Il se ferme avec « OK » et ne revient plus.

**Mesuré** avec `tests/ecran-allume.test.js` (verrou simulé) :

| Situation | Avant | Après |
|---|---|---|
| Android, verrou relâché | pas repris | repris |
| iPhone 17.5, écran d'accueil | rien (verrou sans effet, et pas de conseil) | conseil |
| iPhone 18.4, écran d'accueil | verrou | verrou, sans conseil inutile |
| sans API | rien | conseil |

La suite complète passe.

**Écarté** : la vidéo invisible en boucle (méthode NoSleep.js) pour forcer l'écran allumé sur les anciens iPhone. Son effet réel sur iOS récent est incertain, et il est invérifiable sans appareil.

## 19/12/2026, 15 h 52 UTC : la personne sourde ne sait pas si la voix est sortie

**Cherché** : dans quels cas la synthèse vocale web échoue sans rien dire, et comment la personne sourde peut le savoir, puisqu'elle n'entend pas le téléphone.

**Trouvé** (spécification [Web Speech API](https://webaudio.github.io/web-speech-api/#speechsynthesiserrorevent) et bugs connus) :
- `speak()` peut échouer avec l'erreur `not-allowed`. Chrome et Safari refusent la voix sans geste récent de l'utilisateur (règles de lecture automatique).
- Il peut aussi échouer avec `synthesis-failed`, `voice-unavailable` ou `audio-busy` (un appel en cours, par exemple).
- La file de Chrome peut rester bloquée : `pending` vaut vrai et rien ne sort.
- Enfin, le bouton silencieux ou un volume à zéro rendent la voix inaudible. Le web ne peut pas le détecter.

Avant, SignaVoix ne montrait rien dans aucun de ces cas. La personne croyait avoir parlé alors que son interlocuteur n'avait rien entendu.

**Fait (mis en ligne)** :
- Pendant que le téléphone parle, une pastille verte pulse à côté du texte dit. Elle reste fixe si l'option « animations réduites » est activée.
- Si la voix échoue, ou ne démarre pas dans les 3 s, un bandeau rouge s'affiche : « La voix n'est pas sortie. Touchez ↻ pour réessayer, ou montrez l'écran. Vérifiez aussi le volume. » Le téléphone vibre aussi deux fois, sur Android.
- Une interruption volontaire (quand on parle de nouveau par-dessus) ne déclenche pas d'alerte.

**Mesuré** avec `tests/voix-visible.test.js` (synthèse factice) : avant, aucun signal dans aucun cas. Maintenant :

| Cas | Pastille pendant la voix | Alerte |
|---|---|---|
| voix normale | oui (puis s'éteint) | non |
| refusée (`not-allowed`) | non | oui |
| file bloquée (muette) | non | oui |
| interrompue | non | non |

La suite complète passe.

**Limite** : un volume à zéro ou le mode silencieux restent indétectables. La pastille dit « le téléphone parle », pas « on l'entend ». D'où la mention du volume dans l'alerte.

## 19/12/2026, 16 h 52 UTC : la transcription de l'interlocuteur qui se répète

**Cherché** : les défauts connus de `webkitSpeechRecognition` en mode continu, qui touchent ce que la personne sourde lit.

**Trouvé** :
- Sur Chrome Android, chaque phrase peut revenir **deux fois**. Les doublons sont marqués « finaux » mais ont une confiance de 0 ([question Stack Overflow 35112561](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/35112561/speech-recognition-api-duplicated-phrases-on-android)). Certains appareils renvoient aussi des résultats « cumulés », qui répètent le début de la phrase.
- Le comportement de `isFinal` en mode continu varie d'un navigateur à l'autre ([wicg/speech-api#91](https://github.com/wicg/speech-api/issues/91)). Sur Safari, des résultats provisoires se répètent aussi ([forum Apple](https://developer.apple.com/forums/thread/694847)).
- Sans réseau, l'erreur `network` survient. SignaVoix l'ignorait et relançait l'écoute **4 fois par seconde** sans fin. Il affichait toujours « J'écoute… » alors que rien ne pouvait marcher.

**Fait (mis en ligne)** :
- Le texte de chaque session d'écoute est maintenant reconstruit à partir de tous les résultats. Les doublons à confiance 0 et les résultats cumulés sont fusionnés, mais deux « oui » vraiment dits restent deux « oui ».
- Le texte des sessions précédentes est gardé à chaque relance après un silence.
- Sans réseau, un message clair s'affiche : « Transcription impossible sans réseau : elle passe par les serveurs de Google ou d'Apple ». Les essais sont espacés (5 s, puis jusqu'à 30 s), ce qui épargne la batterie.
- Si le micro est occupé par une autre application (`audio-capture`), un message s'affiche.
- Toucher la zone de texte pour l'effacer ouvre une nouvelle session, pour que les anciens résultats ne reviennent pas.

**Mesuré** avec `tests/transcription.test.js` (reconnaissance factice, 6 cas) : **3/6 avant, 6/6 maintenant**. Les cas qui échouaient avant : doublon Android, résultats cumulés, absence de réseau. La suite complète passe.

**Limite** : les comportements Android sont reproduits d'après les rapports publiés. Ils n'ont pas été vérifiés sur un vrai téléphone.

## 19/12/2026, 17 h 52 UTC : plusieurs découpes du même geste (augmentation au moment de la reconnaissance)

**Idée** : l'app devine le début et la fin d'un geste de façon imprécise. On fait donc lire au modèle de base plusieurs découpes du même geste (un peu raccourci, un peu allongé) et on moyenne ses réponses. C'est la « test-time augmentation », courante en reconnaissance de gestes. Elle ne demande ni réentraînement ni téléchargement.

**Mesuré** sur 192 vidéos de LSF française dont le mot existe dans le modèle (dictionnaire LSF_data, licence MIT), avec un script de test hors dépôt (`ev/tta_eval.mjs`) :

| Découpes | top-1 | top-5 | gagnés / perdus (top-1) | temps de calcul |
|---|---|---|---|---|
| aucune (actuel) | 28 | 63 | — | 19 ms |
| 3 symétriques (±10 %) | 33 | 64 | +6 / −1 | 55 ms |
| 5 (±15 %) | 33 | 68 | +6 / −1 (top-5 : +7 / −2) | 92 ms |

**Conclusion : pas mis en ligne.** Le gain va dans le bon sens, mais il n'est pas démontré. Un test du signe sur les gestes gagnés et perdus donne p ≈ 0,06 (top-1) et p ≈ 0,09 (top-5). Et le temps de calcul est multiplié par 3 à 5, soit environ 100 à 250 ms de plus par geste sur un téléphone moyen. C'est contraire à la fluidité demandée.

**À refaire** sur des gestes LSFB d'autres signeurs (jeu de test du modèle, plus grand). Si le gain se confirme (p < 0,05), on pourra ne faire les découpes que lorsque le modèle hésite (écart faible entre ses 2 premiers choix). La latence ne s'ajouterait alors que dans les cas difficiles.

## 19/12/2026, 18 h 52 UTC : découpes multiples, vérification sur la LSFB (piste abandonnée)

**Suite de 17 h 52** : même essai, cette fois sur 4 000 gestes tirés au hasard parmi les 14 signeurs LSFB que le modèle n'a **jamais vus** (même séparation que l'entraînement, graine 0). 2 208 de ces gestes sont des signes ; les autres sont des passages « fond », que le modèle n'a pas à nommer. Sur ces gestes, le modèle actuel trouve 1 136 / 2 208 = 51 %, ce qui recoupe les 50 % annoncés.

| Découpes | top-1 | gagnés / perdus | top-5 |
|---|---|---|---|
| aucune (actuel) | 1 136 | — | 1 723 |
| 3 symétriques | 1 135 | +19 / −20 (p = 1) | 1 720 |
| 5 (±15 %) | 1 124 | +17 / −29 (p ≈ 0,10) | 1 720 |
| 3, seulement si le modèle hésite | 1 135 | +19 / −20 | 1 721 |

**Conclusion : abandonné.** Le petit gain vu sur la LSF française (+6 / −1) était du hasard. Sur un échantillon 20 fois plus grand, il n'y a aucun effet, et même une légère perte avec 5 découpes. Le modèle a déjà appris cette tolérance aux bornes, puisqu'il a été entraîné avec des variantes décalées.

Autre constat : le modèle hésite (écart < 0,3 entre ses deux premiers choix) sur 89 % des gestes. N'appliquer les découpes qu'en cas d'hésitation ne réduirait donc presque pas le calcul. Rien n'est modifié dans l'app.

## 19/12/2026, 19 h 52 UTC : la classe « fond » du modèle, inutilisée par l'app

**Constat** : le modèle de base calcule une probabilité « fond », c'est-à-dire « ceci est une transition, pas un signe ». Il l'a apprise sur la signature continue de la LSFB. Mais l'app n'en tient pas compte pour décider de parler. Question : l'utiliser éviterait-il de dire un mot pendant une transition ?

**Mesuré** sur les 19 149 extraits des 14 signeurs jamais vus : 10 569 signes et 8 580 transitions. Avec le réglage par défaut (exigence 0,5 et écart ×1,8), l'app dirait :
- 906 mots justes ;
- 64 mauvais mots ;
- **120 mots pendant des transitions**.

Au total, 17 % des mots du vocabulaire de base prononcés seraient faux, dont deux tiers pendant des transitions.

On a ensuite comparé deux façons de refuser davantage : filtrer par la probabilité « fond », ou simplement relever l'exigence.

| Règle | Justes | Erreurs |
|---|---|---|
| exigence 0,36 | 1 730 | 625 |
| exigence 0,35 + fond < 0,5 | 1 715 | 591 |
| exigence 0,44 | 1 220 | 318 |
| exigence 0,40 + fond < 0,4 | 1 240 | 312 |

**Conclusion : pas de changement.** À nombre de mots justes égal, le filtre « fond » n'enlève que 2 à 5 % d'erreurs de plus. C'est dans le bruit, et cela complique le code. La probabilité « fond » est presque redondante avec la confiance du modèle. Le réglage d'exigence déjà proposé dans l'app (strict / souple) fait le même travail.

**Ce que ça apprend** : le principal risque du vocabulaire de base, ce sont les mots dits pendant les transitions entre signes, plus que les confusions entre signes. C'est un argument de plus pour que les signes appris par la personne passent en priorité, ce qui est déjà le cas.

## 19/12/2026, 20 h 52 UTC : pouvoir parler sans caméra (urgence, caméra refusée, réseau lent)

**Constat** (relecture du parcours d'arrivée) : l'écran d'accueil ne proposait qu'un bouton, « Activer la caméra et la voix ». Les phrases toutes prêtes et le clavier n'étaient accessibles qu'**après** la caméra et le téléchargement des modèles. Conséquences :
- **caméra refusée ou absente** : aucun moyen de faire parler le téléphone, même pour une phrase toute prête ;
- **1re visite sur un réseau lent** : attendre les 18,2 Mo de modèles (environ 100 s à 1,5 Mbit/s) avant de pouvoir dire « Appelez les secours » ;
- le QR code « urgence » (`?lieu=urgence`) ne changeait rien à ce parcours.

**Fait (mis en ligne)** :
- Un bouton « Phrases toutes prêtes et clavier (sans caméra) » ouvre directement les phrases et le clavier, sans caméra ni modèle. Il active aussi la voix, car toucher ce bouton compte comme le geste que les navigateurs exigent.
- Avec le lien d'urgence, ce bouton devient rouge, passe en premier et s'intitule « Urgence : phrases tout de suite ».
- Le bouton n'apparaît que lorsqu'il est prêt à répondre. Sur un réseau lent, il ne reste donc pas inactif au toucher.

**Mesuré** avec `tests/sans-camera.test.js` :

| Situation | Avant | Maintenant |
|---|---|---|
| caméra refusée | impossible de parler | « Bonjour » dit en 0,5 s |
| 1re visite, réseau 1,5 Mbit/s, lien urgence | environ 100 s (calcul : 18,2 Mo à télécharger d'abord) | « Appelez les secours, le 112 » dit 3,6 s après l'ouverture de la page |

La suite complète passe.

## 19/12/2026, 21 h 52 UTC : abréviations tapées au clavier

**Constat** : le clavier « Taper pour dire » est souvent utilisé comme un SMS (« Bjr, j'ai RDV svp »). Or les voix du téléphone lisent ces abréviations lettre par lettre, ou les écorchent (« R D V », « B J R »). La personne sourde ne peut pas s'en rendre compte, puisqu'elle n'entend pas le résultat.

**Fait (mis en ligne)** : `parle.js` développe une trentaine d'abréviations courantes, **seulement pour la voix**. Le texte affiché à l'écran reste celui qui a été tapé. Exemples :
- svp, stp, rdv, bjr, bsr, slt ;
- mrc, dsl, bcp, pk, qd, tjrs, auj ;
- pb, tkt, jsp, mtn, qqn, qqch, dac, a+.

**Liste volontairement prudente.** Sont exclus les termes ambigus :
- « AVC » (accident vasculaire cérébral, et non « avec »), important en contexte médical ;
- « ds », « pr », « cv », « pq », « vs » ;
- « PK » en capitales (point kilométrique) reste intact.

**Mesuré** avec `tests/abreviations.test.js` :
- « Bjr, j'ai RDV à 14h svp, dsl » est dit « bonjour, j'ai rendez-vous à 14h s'il vous plaît, désolé », et affiché tel que tapé.
- Sur le lexique français de l'app (40 000 mots les plus fréquents), seuls 3 mots sont modifiés : svp, stp et rdv, qui y figurent justement en tant qu'abréviations. Aucun vrai mot n'est donc déformé.
- La suite complète passe.

**Limite** : l'effet sur la prononciation dépend de la voix du téléphone. Certaines voix développent peut-être déjà « svp » d'elles-mêmes ; ici, c'est garanti pour toutes.

## 19/12/2026, 22 h 52 UTC : téléphone posé à l'horizontale

**Constat** : posé à l'horizontale, le téléphone voit mieux les deux mains et le buste. Mais la mise en page était pensée pour la verticale. La transcription de l'interlocuteur, le texte dit et les boutons s'étalaient sur toute la largeur et recouvraient **les trois quarts** de l'image caméra. La personne ne voyait plus si ses mains étaient bien cadrées.

**Fait (mis en ligne)** : sur un téléphone à l'horizontale (hauteur ≤ 560 px), la caméra occupe la partie gauche (58 %). Les textes et les boutons forment une colonne à droite, et les boutons gardent une taille d'au moins 44 px. En vertical, rien ne change.

**Mesuré** avec `tests/paysage.test.js`. On teste une grille de 800 points sur l'image caméra et on compte ceux qui ne sont recouverts par rien :

| Écran | Avant | Maintenant |
|---|---|---|
| vertical 390×844 | 51 % dégagé | 51 % (inchangé) |
| horizontal 844×390 | 26 % | **85 %** |
| horizontal 932×430 | 21 % | **85 %** |

Dans tous les cas, les boutons restent entièrement visibles et la transcription ne chevauche pas le reste. La suite complète passe.

**Limite** : l'image affichée est plus étroite (58 % de l'écran), mais le modèle analyse toujours l'image complète de la caméra. Seul l'affichage change, pas la reconnaissance.

## 20/12/2026, 00 h 52 UTC (recherche de 23 h 52) : MediaPipe 1.5.0 mesuré, pas de mise à jour

**Trouvé** : MediaPipe Tasks Vision **1.5.0** est paru sur npm le 18/12/2026 (Apache 2.0). Une 1.5.1 est déjà en préversion (rc du 19/12). Toujours aucune note de version publiée.

**Mesuré** avec le même banc d'essai que pour la 1.4.0 (`tools/bench/mediapipe.js`) : 712 images de 20 vidéos du dictionnaire, mêmes modèles, Chromium sur processeur, deux passages.

| | 0.10.21 (actuelle) | 1.5.0 |
|---|---|---|
| temps par image, mains | 79,6 / 80,0 ms | 79,7 / 79,5 ms (identique) |
| temps par image, buste | 30,0 / 29,9 ms | 29,6 / 29,2 ms |
| mains trouvées par image | 1,080 | 1,147 (+6 %) |
| poignets visibles (selon le buste) où une main est trouvée | 450 / 1 270 | 462 / 1 270 (+1 %) |

La 1.5.0 n'est plus plus lente, contrairement à la 1.4.0. Elle trouve 6 % de mains en plus. Mais sur ces 48 mains supplémentaires, seules 13 tombent sur un poignet que le modèle du buste voit. Les 35 autres ne correspondent à aucun poignet, et il pourrait s'agir de fausses détections. Le gain réel ne porte donc que sur 1 % des poignets visibles. Les points ne sont identiques que sur 220 images sur 712 : le moteur a de nouveau changé.

**Décision : pas de mise à jour.** Le gain est minime et douteux, alors qu'un changement de moteur risque de modifier la reconnaissance des signes déjà appris. Il faudrait le vérifier sur un vrai iPhone. Prochaine vérification à la sortie de la 1.5.1 ou d'une note de version.

## 20/12/2026, 00 h 52 UTC : redire une phrase déjà écrite d'un seul toucher

**Constat** : les phrases tapées au clavier (« Je voudrais un café allongé sans sucre ») reviennent souvent d'un jour à l'autre : commande habituelle, présentation, adresse. Il fallait pourtant les retaper à chaque fois. Les phrases toutes prêtes de l'app sont générales, pas celles de la personne.

**Fait (mis en ligne)** :
- Chaque phrase tapée est gardée sur le téléphone (30 au plus).
- Les 8 plus utiles, c'est-à-dire écrites souvent et récemment, apparaissent en tête des phrases rapides sous « Déjà écrites ».
- Le lien « Oublier les phrases écrites » efface tout, utile si le téléphone est prêté.
- Ces phrases font partie de la sauvegarde et sont fusionnées à l'import, comme les autres données personnelles.

**Mesuré** avec `tests/phrases-ecrites.test.js` : après rechargement, la phrase de 38 caractères se redit en 1 toucher au lieu de 38 frappes, et « Oublier » la retire bien. La suite complète passe.

Note : `lumiere.test.js` a échoué une fois pendant la suite complète (54 / 57 images sombres détectées au lieu de 57, parce que la machine était très chargée), puis est passé seul (57 / 57). Ce test est sensible à la charge du processeur, car la mesure de luminosité ne se fait qu'une fois par seconde. Ce n'est pas lié à ce changement.

## 20/12/2026, 01 h 52 UTC : le conseil « écran allumé » cachait la transcription

**Constat** (en relisant les captures d'écran des heures précédentes) : sur un iPhone où le verrou d'écran ne marche pas, le conseil « Réglages › Verrouillage automatique » s'affichait **par-dessus** ce que dit l'interlocuteur. Or c'est précisément le texte que la personne sourde doit lire, et le conseil reste affiché tant qu'on n'a pas touché « OK ».

**Fait (mis en ligne)** :
- En vertical, le conseil s'insère dans la zone du bas, au-dessus du texte dit. Il ne recouvre plus rien.
- À l'horizontale, il se place en bas de l'image caméra, à gauche, hors de la colonne de texte.

**Mesuré** avec `tests/conseil-ecran.test.js`, en surface de transcription cachée :

| Écran | Avant | Maintenant |
|---|---|---|
| 390×844 | 18 822 px² | 0 |
| 375×667 | 18 098 px² | 0 |
| horizontal 844×390 | 0 (32 393 px² avec une première version de la correction) | 0 |

Le texte dit, les boutons et le bandeau d'état ne sont pas recouverts non plus. La suite complète passe.

**Aussi** : `lumiere.test.js` attend maintenant que l'image vidéo soit vraiment prête (`requestVideoFrameCallback`) avant de la mesurer. C'est la cause probable de l'échec isolé de 00 h 52. Je n'ai pas pu reproduire cet échec, même avec 4 exécutions en parallèle, avant comme après la correction : son effet n'est donc pas démontré, mais elle est sans risque.

## 20/12/2026, 02 h 52 UTC : nouvel audit d'accessibilité après les changements du jour

**Pourquoi** : depuis l'audit de 05 h 52, l'interface a beaucoup changé : bouton sans caméra, conseil d'écran, pastille et alerte de voix, phrases déjà écrites, mise en page horizontale. On relance donc axe-core (règles WCAG 2.1 AA) sur les mêmes écrans, plus de nouveaux : verticale et horizontale, lien d'urgence, phrases sans caméra, états avec alerte et phrases écrites.

**Trouvé : 1 problème « sérieux »** (`label-content-name-mismatch`). Le bouton « OK » du conseil d'écran s'annonçait « Fermer ce conseil ». Quelqu'un qui commande son téléphone à la voix (Commande vocale sur iPhone, Voice Access sur Android) dit « OK » en voyant le bouton, et rien ne se passe. Le défaut venait de l'ajout de 14 h 52.

**Corrigé (mis en ligne)** : le bouton s'annonce désormais « OK, fermer ce conseil ».

**Résultat** : 0 problème sur les 13 écrans et états audités, contre 1 sur 6 écrans avant correction. La suite complète passe.

## 20/12/2026, 03 h 52 UTC : fichiers de sauvegarde reçus d'une autre personne

**Pourquoi** : la sauvegarde sert aussi à **partager** des signes, par exemple entre amis sourds ou par une association (« voici mon fichier »). Un fichier venu d'ailleurs peut être abîmé, ou fabriqué pour nuire. Deux questions se posent : peut-il exécuter du code dans l'app ? Peut-il la casser ?

**Audit** :
- Tous les textes affichés passent bien par `esc()`. Les seuls `innerHTML` sans `esc()` affichent des textes fixes de l'app ou des lettres du modèle. **Aucune injection possible.** Un test avec des balises `<img onerror>` placées dans tous les champs (signes, lettres, mots, suites de mots, phrases écrites) le confirme : rien ne s'exécute.
- **Fragilité trouvée** : un seul élément mal formé (texte manquant ou numérique, `null`…) faisait échouer **tout** l'import avec « Fichier illisible ». Les signes valides du même fichier étaient alors perdus. Pire, les premiers signes restaient à moitié chargés en mémoire, sans être enregistrés.

**Fait (mis en ligne)** :
- L'import garde ce qui est valide et ignore le reste : un texte de signe de 1 à 80 caractères, des exemples sous forme de tableaux.
- Côté données personnelles, seules sont acceptées des clés de lettre a à z, des mots de 40 caractères au plus et des phrases écrites de 200 caractères au plus.
- Le message indique le nombre de signes réellement importés.

**Mesuré** avec `tests/import-piege.test.js`, sur un fichier qui mélange champs piégés et éléments abîmés autour d'un signe valide « Café » :
- avant : aucun code exécuté, mais « Café » perdu (tout l'import refusé) ;
- maintenant : aucun code exécuté, « Café » importé, aucune clé de lettre invalide gardée.

La suite complète passe.

## 20/12/2026, 04 h 52 UTC : vidéos du dictionnaire sans réseau

**Suite de 07 h 52** (19/12), où l'on avait noté que les vidéos du dictionnaire ne sont pas gardées hors ligne. Sans réseau, toucher un mot entendu ou chercher un signe ouvrait une fenêtre **noire, sans explication**, même pour un signe déjà regardé, à moins qu'il ne soit resté par hasard dans le cache du navigateur. Les 1 144 vidéos pèsent 23 Mo : les télécharger toutes d'avance serait trop lourd pour un forfait mobile.

**Fait (mis en ligne)** :
- Chaque vidéo regardée est gardée sur le téléphone, dans un cache à part (`sv-videos`, 60 vidéos au plus, soit environ 1,2 Mo). Elle est lue depuis cette copie, ce qui évite aussi la question des requêtes « Range » de Safari.
- Ce cache survit aux mises à jour de l'app : le service worker ne l'efface plus.
- Si la vidéo est indisponible, un message s'affiche : « Vidéo indisponible sans réseau. Les signes déjà regardés restent disponibles hors ligne. »
- La vidéo est vraiment libérée à la fermeture (`load()`), et pas seulement cachée.

**Mesuré** avec `tests/dico-hors-ligne.test.js` (réseau coupé après une première consultation) :

| | Avant | Maintenant |
|---|---|---|
| signe déjà regardé, sans réseau | écran noir | la vidéo se lit |
| signe jamais regardé, sans réseau | écran noir, sans message | message clair |

La suite complète passe, y compris la vidéo de référence de l'écran « Apprendre », qui utilise le même mécanisme.

**Limite** : la lecture depuis une copie locale (URL `blob:`) est prise en charge par Safari iOS depuis longtemps, mais n'a pas été vérifiée ici sur un vrai iPhone.

**Coût mesuré** : la vidéo est maintenant téléchargée entière avant d'être lue, au lieu d'être lue en flux. Sur un réseau lent simulé (1,5 Mbit/s, 150 ms de latence), le temps jusqu'à la première image d'une vidéo jamais vue passe de 261–393 ms à 273–474 ms (+10 à +80 ms, 5 vidéos testées). C'est imperceptible ; ensuite, la vidéo vient du téléphone. Une fois, sur le site en ligne, le vieux test `dictionnaire.test.js` a trouvé la vidéo de référence pas encore prête 1,5 s après (serveur froid). Le relancer l'a trouvée chargée.

## 20/12/2026, 05 h 52 UTC : vérifier que l'app ne parle à aucun serveur tiers

**Pourquoi** : la page de confidentialité promet que rien ne quitte le téléphone. Depuis hier, beaucoup de code a été ajouté (voix, vidéos gardées, phrases écrites…). Il fallait le **vérifier** plutôt que le supposer.

**Mesuré** avec `tests/tiers.test.js`, qui écoute toutes les requêtes réseau pendant une utilisation complète : accueil, caméra, menus, phrases, dictionnaire avec lecture d'une vidéo, page de confidentialité.
- Sur le site en ligne : 81 requêtes, toutes vers `alexnbh.github.io`. **Aucun autre serveur.**
- En local : 38 requêtes, aucun tiers.
- Seule exception, voulue et déjà indiquée : la transcription du bouton « Écouter » passe par Apple ou Google, via le navigateur et non via l'app. Elle n'est pas visible dans ce test.

**Corrigé (mis en ligne)** :
- La page de confidentialité liste maintenant ce qui est gardé sur le téléphone : signes, lettres, mots, phrases tapées (avec le moyen de les oublier), réglages et vidéos regardées.
- Elle dit honnêtement que l'hébergeur (GitHub Pages) reçoit l'adresse IP à chaque téléchargement, comme tout hébergeur de site.
- Le service worker laissait passer des requêtes vers des serveurs Google (gstatic, googleapis), un reste de l'époque où MediaPipe n'était pas embarqué. Elles ne servaient plus : elles sont supprimées.
- Le README présente les fonctions ajoutées depuis hier.

La suite complète passe, avec un test de plus (33 au total).

## 20/12/2026, 06 h 52 UTC : publications 2026 sur l'apprentissage à partir de peu d'exemples

**Cherché** : de nouveaux travaux sur la reconnaissance de signes appris avec peu d'exemples et personnalisée sur l'appareil, à partir des points de MediaPipe.

**Trouvé** :
- [arXiv 2603.09213](https://arxiv.org/abs/2603.09213) (mars 2026, CC BY-NC-ND 4.0). **Déjà noté le 18/12 à 21 h 52**, et retrouvé par erreur. Il apprend des signes en peu d'exemples, d'une langue des signes à l'autre, à partir des angles entre articulations de la main. Cette piste avait été mesurée ce jour-là : 3 → 6 sur 88, non significatif. L'article porte sur des signes **statiques**, donc proche de notre alphabet plus que des signes en mouvement.
- Hastavāṇī (actes BIORISE 2026, hors arXiv). Système dans le navigateur, avec les points des mains et du buste de MediaPipe et une personnalisation à partir des enregistrements vérifiés de la personne. C'est la même architecture que SignaVoix : rien à reprendre, mais une validation de l'approche.
- [arXiv 2512.10562](https://arxiv.org/abs/2512.10562) (décembre 2025). Réseaux « prototypiques » sur squelette pour l'ASL. Cela correspond à la piste « empreinte » déjà mesurée le 18/12 sur le dictionnaire, insuffisante d'un signeur à l'autre.

**Conclusion** : rien de neuf à mettre en œuvre. La seule nouveauté est Hastavāṇī. Les trois pistes rejoignent ce que SignaVoix fait déjà ou a déjà mesuré. Le texte complet d'arXiv reste inaccessible depuis cet environnement, ce qui limite la lecture aux résumés.

## 20/12/2026, 07 h 52 UTC : nouveaux dépôts GitHub (décembre 2026)

**Cherché** (API de recherche GitHub) : dépôts créés depuis le 1er décembre qui mentionnent « langue des signes », et dépôts « LSF sign language » mis à jour depuis le 15/12.

**Trouvé** : 4 projets récents.
- Yaxin02/langue-des-signes : petit vocabulaire suivi à la caméra.
- ElfriedFiona/SignaConnect : apprentissage de la LSF.
- imo-ne/SignWrod- : signes d'urgence en ASL avec MediaPipe.
- haifa237925/SignSight-AR : langue des signes arabe.

**Aucun n'a de licence**, donc rien n'est réutilisable légalement. Ce sont des projets d'étudiants, sans données nouvelles en LSF. L'idée des « signes d'urgence » rejoint ce que SignaVoix propose déjà, sous forme de phrases rapides plutôt que de signes reconnus.

**Conclusion** : rien à reprendre.

## 20/12/2026, 08 h 52 UTC : veille rapide

- **MediaPipe** : pas de nouvelle version stable depuis la 1.5.0, déjà mesurée à 23 h 52. La 1.5.1 n'existe encore qu'en préversion.
- **Affiche QR par lieu** (`qr.html`) : vérifiée, elle propose déjà les 6 lieux, dont l'urgence, et le nom du lieu.

Rien de neuf à mettre en œuvre.

## 20/12/2026, 09 h 52 UTC : compatibilité des ajouts récents avec les anciens iPhone

**Vérifié** : le code ajouté depuis le 19/12 utilise-t-il des fonctions JavaScript ou CSS trop récentes ? Le contrôle du 19/12 à 11 h 52 garantissait iOS 15.

**Trouvé : 1 cas.** La correction de la transcription (16 h 52) utilisait `Array.prototype.at()`, qui n'existe qu'à partir de Safari **15.4**. Sur un iPhone en iOS 15.0 à 15.3, chaque résultat de la dictée aurait déclenché une erreur : plus aucune transcription de l'interlocuteur.

Rien d'autre trouvé. Aucune trace de `static {}`, `findLast`, `toSorted`, `structuredClone`, `:has()`, `dvh` ou `@container`.

**Corrigé (mis en ligne)** : `finals[finals.length - 1]` à la place. La suite complète passe, dont `transcription.test.js` (6/6).

## 20/12/2026, 10 h 52 UTC : la taille de texte choisie dans le téléphone

**Cherché.** Une personne qui a agrandi le texte dans les réglages de son téléphone (fréquent chez les personnes âgées, et la transcription de l'interlocuteur est ce qu'elle lit le plus) retrouve-t-elle cette taille dans SignaVoix ?

**Trouvé.**
- Chrome Android 146 (mars 2026) a ajouté `<meta name="text-scale">`, qui applique la taille de texte du système à toute la page ([MDN](https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/meta/name/text-scale), [web-features](https://web-platform-dx.github.io/web-features-explorer/features/meta-text-scale/)). La variable CSS `env(preferred-text-scale)` donne le facteur seul ([explication CSSWG](https://drafts.csswg.org/css-env-1/explainers/env-preferred-text-scale.html), [Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/bZuQAcwcEig)). Safari ne prend en charge ni l'une ni l'autre.
- Sur iPhone, seule la police système `-apple-system-body` suit Dynamic Type (17 px à la taille normale).
- SignaVoix écrit toutes ses tailles en px : le réglage du téléphone était ignoré partout. La transcription démarrait toujours à 24 px, et il fallait trouver le curseur dans les réglages de l'app.

**Fait.** Je n'ai pas ajouté la balise meta à toute la page : avec la mise en page fixe (caméra, barre de boutons), un texte à 200 % casserait l'écran. À la place, `textscale.js` lit le facteur du téléphone (iOS : `-apple-system-body` ; Chrome : `env(preferred-text-scale)`) et ne change que la taille par défaut de la transcription : 24 px × facteur, arrondi au pas du curseur, entre 24 et 56 px. Ces tailles étaient déjà possibles avec le curseur. Dès que la personne touche le curseur, son choix l'emporte.

**Mesure** (`tests/taille-texte.test.js`, Dynamic Type simulé) :

| Réglage du téléphone | Avant | Après |
|---|---|---|
| Normal | 24 px | 24 px |
| Plus petit | 24 px | 24 px |
| Très grand (23 px) | 24 px | 32 px |
| Accessibilité maximale | 24 px | 56 px |
| Choix manuel de 30 px | 30 px | 30 px (respecté) |

Rien ne change pour les autres navigateurs. Ce n'est pas encore vérifié sur un vrai iPhone ni sur un vrai Android avec texte agrandi.

## 20/12/2026, 11 h 52 UTC : la voix coupée après un appel ou Siri (mode silencieux)

**Cherché.** Le contournement du bouton silencieux de l'iPhone (piste audio silencieuse en boucle, voir 18/12) tient-il dans la durée ? Et l'Audio Session API de Safari (`navigator.audioSession.type`) le remplacerait-elle ?

**Trouvé.**
- Audio Session API ([W3C](https://www.w3.org/TR/audio-session/), [MDN](https://developer.mozilla.org/docs/Web/API/AudioSession/type)) : Safari est seul à l'implémenter. Le type par défaut, `ambient`, est coupé par le bouton silencieux ; le type `playback` aide pour l'audio des pages ([WebKit 251532](https://bugs.webkit.org/show_bug.cgi?id=251532), [discussion WebKit](https://lists.webkit.org/pipermail/webkit-unassigned/2024-September/1186593.html)). Des rapports disent pourtant que ça ne suffit pas toujours ([WebKit 252746](https://bugs.webkit.org/show_bug.cgi?id=252746)). Rien ne confirme son effet sur `speechSynthesis`, qui a par ailleurs ses propres soucis ([WebKit 278598](https://bugs.webkit.org/show_bug.cgi?id=278598), atténuation du son). Autre risque : `playback` pourrait gêner le micro de la transcription. **Pas adopté** sans essai sur un vrai iPhone.
- Faille repérée dans notre contournement : un appel, Siri ou une autre app qui joue du son mettent en pause la piste silencieuse. iOS refuse ensuite de la relancer hors d'un geste, et `speak()` est souvent lancé par la reconnaissance, pas par un toucher. Une personne sourde, dont le téléphone est très probablement en mode silencieux, perdait donc la voix jusqu'au prochain « Commencer », sans le savoir (la voix « démarre », donc l'alerte du 19/12 ne se déclenche pas forcément).

**Fait.** N'importe quel toucher ou touche du clavier relance la piste si elle est en pause (`rearmAudio`, écouteurs passifs sur touchend, click et keydown). Ça ne fait rien d'autre.

**Mesure** (`tests/reprise-son.test.js`, règle « lecture seulement pendant un geste » d'iOS reproduite) : après une interruption, piste relancée au premier geste dans 0 cas sur 2 avant, 2 sur 2 après. Pas encore vérifié sur un vrai iPhone.

## 20/12/2026, 12 h 52 UTC : quand la voix ne s'entend pas (bruit, guichet) : montrer la phrase en grand

**Cherché.** Que font les applis de communication par synthèse vocale (CAA) quand la voix est couverte par le bruit ? Angle « retours d'usage d'apps comparables », côté interlocuteur.

**Trouvé.** Presque toutes ont un mode « plein écran » qu'on peut retourner pour la personne en face. Les avis d'utilisateurs le citent pour les pièces bruyantes. Exemples : [Speech Assistant AAC](https://apps.apple.com/us/app/speech-assistant-aac/id1139762358), [Speaxt](https://apps.apple.com/us/app/id1461772589), [Proloquo4Text](https://apps.apple.com/us/app/proloquo4text-aac/id751646884), [Spoken](https://play.google.com/store/apps/details?id=com.spoken.app) (« Show Large »), [Listen and Speak](https://apple.co/2NUQQEh), [Flip Writer AAC](https://apps.apple.com/us/app/flip-writer-aac-unique-supports-for-speech-hearing/id946640730) (deux affichages face à face). Ce sont des applis payantes et fermées : seule l'idée est reprise, pas de code. SignaVoix n'avait rien d'équivalent. La phrase dite s'affiche bien (26 à 42 px), mais en blanc sur la vidéo, illisible à plus d'un mètre ou au soleil.

**Fait.**
- Un bouton ⤢ apparaît à côté de la phrase dite dès qu'une phrase a été prononcée. Il est placé à côté de la phrase et pas dans la barre du bas : un bouton de plus y ajoutait une troisième rangée sur un écran de 360 px, au détriment de la caméra (mesuré). Un bouton « Montrer en grand la dernière phrase » est aussi dans la feuille des phrases.
- Plein écran noir sur blanc. La taille est ajustée par recherche dichotomique pour remplir l'écran sans couper de mot. « Retourner ⟲ » pivote le texte de 180° pour la personne en face. Toucher le texte, « Fermer » ou Échap ferme, et le focus revient où il était.

**Mesure** (`tests/montrer.test.js`, portrait 390 × 844 et paysage) :

| Phrase | Avant (`#said`) | Après |
|---|---|---|
| « Bonjour » | 27 px | 100 px (paysage : 228 px) |
| Phrase de 10 mots | 27 px | 78 px |
| Phrase de 17 mots | 27 px | 63 px |

Le texte tient toujours dans l'écran, sans mot coupé. axe : 0 violation (feuille, plein écran retourné, écran principal). La barre du bas garde 2 rangées à 360, 390 et 844 px.

## 20/12/2026, 13 h 52 UTC : raccourcis de l'icône installée (appui long)

**Cherché.** L'installation de l'app sur l'écran d'accueil : qu'offre le manifeste web qu'on n'utilise pas encore ?

**Trouvé.**
- Les raccourcis d'app (`shortcuts`) sont pris en charge par Chrome et Edge depuis la version 96 ; Android n'en affiche que trois ([web.dev, App shortcuts](https://web.dev/articles/app-shortcuts), [web.dev, enhancements](https://web.dev/learn/pwa/enhancements)). Firefox ne les gère pas. Safari ne les gère que pour les apps web du Mac (17.4), pas sur iPhone. Les icônes de raccourci ne sont pas toujours affichées, donc les noms doivent suffire.
- SignaVoix n'avait aucun raccourci. En urgence, sur Android, il fallait ouvrir l'app, attendre l'accueil, toucher « Parler sans caméra », puis choisir la phrase.

**Fait.**
- Deux raccourcis dans `manifest.webmanifest` : « Urgence », qui ouvre les phrases d'urgence en tête (`?lieu=urgence&ouvrir=phrases`), et « Phrases » (`?ouvrir=phrases`).
- Le paramètre `ouvrir` est retiré de l'adresse une fois les phrases ouvertes. Il n'apparaît jamais dans le lien du QR code, qui ne garde que `lieu`.
- Hors ligne, le service worker sert déjà `index.html` sans tenir compte des paramètres.
- Le son n'est pas débloqué par un geste à l'ouverture : c'est le premier toucher sur une phrase qui le fait (voir 11 h 52).

**Mesure** (`tests/raccourcis.test.js`) :
- Avant : 0 raccourci.
- Après : phrases ouvertes en 0,2 à 0,5 s depuis le raccourci, et le premier toucher parle. Un toucher de moins, sans passer par l'accueil.
- Le test hors ligne ne tourne que sur le site en https, où le service worker est enregistré.

Rien ne change sur iPhone, faute de prise en charge.

## 20/12/2026, 14 h 52 UTC : transcription réglée sur la région du téléphone

**Vérifié d'abord.** MediaPipe tasks-vision : toujours 1.5.0 en version stable (1.5.1 seulement en `rc.20261220`). Pas de mise à jour.

**Cherché.** La transcription de l'interlocuteur était figée sur `fr-FR`. Or la base de signes vient de la LSFB, donc de Belgique, et une partie des utilisateurs probables sont belges, suisses ou québécois.

**Trouvé.**
- Les deux services qui font la transcription, Google (Chrome) et Apple (Safari, dictée), proposent chacun des modèles fr-BE, fr-CH et fr-CA en plus de fr-FR. Le modèle de la région comprend mieux l'accent (québécois surtout) et les mots régionaux (septante, nonante, dîner/souper).
- La spécification prévoit l'erreur `language-not-supported` si une langue n'est pas proposée ([Web Speech API](https://webaudio.github.io/web-speech-api), [MDN](https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)).
- Je n'ai pas trouvé de liste officielle des langues acceptées par `webkitSpeechRecognition` dans Chrome : d'où le retour automatique à `fr-FR` prévu en cas de refus.

**Fait.**
- `recLang()` (dans `voices.js`, déjà utilisé pour la voix) choisit la région du téléphone parmi fr-FR, fr-BE, fr-CH et fr-CA. Toute autre région (fr-LU…) ou une langue non française donne fr-FR.
- Si le service répond `language-not-supported`, l'écoute repart aussitôt en fr-FR. La région refusée est retenue dans `sv_recRefused` (un simple code de langue, sur le téléphone) pour ne plus être retentée.

**Mesure** (`tests/transcription-region.test.js`, service simulé) :
- Avant : fr-FR dans les 7 cas.
- Après : la bonne langue dans 7 cas sur 7 (Belgique, Suisse et Québec sur leur région, les autres en fr-FR), avec retour à fr-FR en cas de refus, retenu à la réouverture.

Le gain de compréhension réel reste à vérifier avec une personne belge ou québécoise : impossible à tester ici, la reconnaissance passe par les serveurs de Google ou d'Apple.

## 20/12/2026, 15 h 52 UTC : vibrations sur iPhone et apps installées sur iOS 26/27 (rien à changer)

**Cherché.** (1) L'iPhone n'a pas `navigator.vibrate` : les vibrations de SignaVoix (alerte « voix pas sortie », retour au toucher) n'y font rien. Existe-t-il un contournement fiable ? (2) Sur iOS 26 et 27, la transcription et le son marchent-ils dans l'app installée sur l'écran d'accueil ?

**Trouvé.**
- Vibrations sur iPhone : le seul contournement connu actionne une case `<input type="checkbox" switch>` cachée, ce qui produit un retour haptique. Il est utilisé par [ios-haptics](https://unpkg.com/ios-haptics@3.1.1/README.md) (MIT) et [web-haptics-polyfill](https://doublej.github.io/web-haptics-polyfill/).
  - Selon ces projets, Apple l'a corrigé dans iOS 26.5 : il ne marche plus que d'iOS 17.4 à 26.4. Aucune note d'Apple ne le confirme.
  - Une demande WebKit veut en plus réserver ce retour aux gestes de l'utilisateur ([WebKit 301917](https://bugs.webkit.org/show_bug.cgi?id=301917)).
  - **Pas adopté** : c'est fragile, déjà cassé sur les iPhone à jour, et une alerte doit fonctionner hors geste. Toutes les alertes de SignaVoix ont déjà un équivalent visuel (bandeau rouge `#voiceWarn`, pastille « parle »). C'est la bonne règle, et je l'ai vérifiée dans le code.
- Apps installées : depuis iOS 26, un site ajouté à l'écran d'accueil s'ouvre par défaut comme une app ([heise](https://heise.de/-10749652)). La transcription y est annoncée comme disponible ([whatpwacando.today](https://whatpwacando.today/speech-recognition)).
  - Un rapport sur iOS 27 bêta signale un souci de reconnaissance vocale pendant que l'app parle ([WebKit 321436](https://bugs.webkit.org/show_bug.cgi?id=321436)). SignaVoix n'est pas concerné : il coupe déjà l'écoute pendant que le téléphone parle.
  - Un autre rapport dit que le son d'une app installée ne repart pas quand on la rouvre ([WebKit 301994](https://bugs.webkit.org/show_bug.cgi?id=301994)). C'est exactement le cas que couvre la relance au premier toucher ajoutée à 11 h 52.

**Conclusion.** Aucun changement de code. Points à vérifier sur un vrai iPhone sous iOS 26.x : la transcription dans l'app installée, et la voix après réouverture.

## 20/12/2026, 16 h 52 UTC : veille (rien de neuf)

- Aucune nouvelle publication sur la LSF ce mois-ci.
- Le catalogue [TUB Sign Language Corpus Collection](https://arxiv.org/abs/2508.05374) (catalogue sous licence MIT, vidéos sous les licences de leurs sources, souvent la licence standard YouTube) recense pour la LSF Matignon-LSF, MEDIAPI-SKEL, Dicta-Sign-LSF-v2 et Rosetta-LSF. Ces corpus sont déjà connus (voir 18/12) et annotés par phrase : rien d'utilisable pour la reconnaissance de signes isolés.
- Les gros fichiers (moteur wasm, modèles `.task`, `base.bin`) sont déjà compressés par GitHub Pages (wasm : 9,6 Mo → 2,9 Mo transférés).

## 20/12/2026, 17 h 52 UTC : politique de sécurité du contenu (CSP)

**Cherché.** L'app affiche des textes venus de l'extérieur : transcription, fichiers de sauvegarde importés, noms de signes. Tout est échappé, mais un seul oubli permettrait d'exécuter un script et d'envoyer les signes ou les phrases de la personne ailleurs. GitHub Pages ne permet pas d'ajouter des en-têtes HTTP ; une balise `<meta http-equiv="Content-Security-Policy">` fait le même travail pour la page.

**Constaté.**
- Tout est servi depuis le même site (test `tiers` du 20/12, 05 h 52).
- Aucun script en ligne dans `index.html`, aucun `eval` ni `new Function` dans le moteur MediaPipe.
- Le moteur a besoin de `wasm-unsafe-eval`. Safari 15 ne connaît que `unsafe-eval` pour WebAssembly, et l'app vise iOS 15 : les deux sont donc gardés. Ça reste sans danger ici, puisque les scripts en ligne sont interdits.
- Les vidéos et la piste audio silencieuse passent par des adresses `blob:`.

**Fait.** Politique dans `index.html` :
- `default-src 'self'` ;
- `script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'` ;
- `connect-src 'self' https://*.supabase.co`, pour la collecte, fermée mais prévue (noté dans COLLECTE.md) ;
- `img-src` et `media-src` limités à `'self'`, `data:` et `blob:` ;
- `object-src 'none'`, `base-uri 'self'`.

**Mesure** (`tests/csp.test.js`) :
- Aucune violation sur l'app entière : chargement, QR code, caméra et moteur, vidéo du dictionnaire, voix.
- Texte piégé injecté (balise `<img onerror>`, lien `javascript:`, `<script>`, envoi vers un serveur tiers par `fetch` et par une image) : avant, script exécuté et 0 blocage ; après, rien d'exécuté et 5 blocages.
- `partage.test.js` simule désormais un serveur `*.supabase.co`.
- Un échec isolé de `transcription.test.js` (minutage, machine chargée) n'a pas été reproduit sur 3 essais.

## 20/12/2026, 18 h 52 UTC : transcription qui se fige sur iPhone après la voix, et texte doublé

**Point de départ.** L'échec isolé de `transcription.test.js` à 17 h 52 (« bonjour bonjour » au lieu de « bonjour »). Ce n'était pas qu'un problème de test : si `onstart` arrive après les premiers résultats, l'app prenait la phrase déjà reçue pour du texte d'avant, et l'affichait deux fois.

**Cherché.** L'ordre des évènements de `webkitSpeechRecognition` sur Safari, et ses blocages connus.

**Trouvé.**
- Rien de documenté sur `onresult` avant `onstart` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start_event)). Le code ne doit donc pas dépendre de cet ordre.
- [WebKit 321436](https://bugs.webkit.org/show_bug.cgi?id=321436) (iOS 26.6, un seul appareil) : après qu'un son a joué, la reconnaissance peut ne plus rendre aucun résultat, sans erreur ni `onend`. Le contournement qui a marché pour le rapporteur : `abort()` avant la synthèse vocale, puis **une nouvelle instance** ensuite. SignaVoix faisait `abort()` puis relançait **la même instance**.
- Autre rapport proche : résultats qui s'arrêtent après la première phrase sur iOS ([web-speech-api#96](https://github.com/WebAudio/web-speech-api/issues/96)).

**Fait.**
- Le texte d'avant la session n'est repris à `onstart` que si aucun résultat n'est encore arrivé. Il est aussi mis à jour à `onend`.
- Après chaque phrase dite par le téléphone, l'écoute repart avec une instance neuve de la reconnaissance.
- Une ancienne instance qui se manifeste après coup (résultat tardif, fin) est ignorée. Elle ne peut plus ni écrire, ni se relancer.

**Mesure** :
- `transcription.test.js`, nouveau cas « onstart en retard » : avant, « bonjour bonjour » ; après, « bonjour » (7/7).
- `transcription-reprise.test.js` : avant, 1 instance réutilisée, et l'ancienne relancée 2 fois par un évènement tardif ; après, une instance neuve, le texte gardé (« bonjour quel sucre »), et l'ancienne ignorée.

L'effet réel sur iOS 26.6 n'est pas vérifiable ici (il faut un iPhone).

## 20/12/2026, 19 h 52 UTC : la transcription pour les lecteurs d'écran et les plages braille

**Cherché.** Une personne sourde qui voit mal, ou sourdaveugle, lit l'écran avec VoiceOver ou TalkBack, souvent sur une plage braille. Comment lui transmettre la transcription en direct ?

**Trouvé.**
- Une zone `aria-live` annonce chaque changement une fois ; VoiceOver sur Safari restitue ces annonces sur la plage braille ([MDN](https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Guides/Live_regions), [échanges W3C WAI-IG](https://lists.w3.org/Archives/Public/w3c-wai-ig/2020OctDec/0065.html), [W3C WAI-IG 2018, sous-titres](https://lists.w3.org/Archives/Public/w3c-wai-ig/2018OctDec/0155.html)).
- Bonne pratique : ajouter le nouveau texte au lieu de remplacer tout le contenu. Le comportement varie selon les lecteurs ([tests d'Adrian Roselli, janvier 2026](https://adrianroselli.com/2026/01/live-region-support.html)).
- Le défaut de SignaVoix : `#hear` entier était `aria-live`, et `#heard` était réécrit à chaque mot provisoire. Toute la conversation était donc relue, mot après mot.

**Fait.**
- `#hear` n'est plus une zone annoncée. Une zone invisible `#heardLive` (classe `sr-only`) reçoit uniquement le texte **nouveau et définitif**. Les mots provisoires ne sont pas annoncés. La zone garde les 6 dernières annonces.
- Le nouveau texte est calculé en recouvrant la fin de l'ancien texte avec le début du nouveau, ce qui reste juste quand le texte ne garde que ses 60 derniers mots. Si le service corrige la phrase, c'est la phrase en cours qui est redite.
- Les messages « micro refusé », « pas de réseau » (la première fois) et « aucun micro » sont annoncés aussi.

**Mesure** (`tests/annonces.test.js` : 4 phrases dites mot à mot, avec résultats provisoires puis définitifs comme dans Chrome ; on compte le texte ajouté dans les zones `aria-live`) :
- Avant : 18 annonces, 897 caractères lus pour 82 de texte utile (×10,9).
- Après : 4 annonces, 82 caractères (×1,0).

Le texte affiché à l'écran ne change pas. axe : 0 violation. Pas encore testé avec une vraie plage braille.

## 20/12/2026, 20 h 52 UTC : débit de la voix et lisibilité du QR code (mesuré, rien changé)

**1. Débit de la voix pour un interlocuteur âgé ou dans le bruit.** La vitesse par défaut est 1,05.
- [Tiffin & Gordon-Hickey, JAAA 2018](https://www.thieme-connect.com/products/ejournals/html/10.3766/jaaa.16159) : dans le bruit, la parole rapide est la moins bien comprise, et le débit normal donne les meilleurs résultats.
- Pour la voix de synthèse, ralentir n'aide pas toujours ([Weill Cornell 2007](https://vivo.weill.cornell.edu/display/pubid17315840)). [Wolters et al. 2007](https://www.cs.stir.ac.uk/~kjt/research/match/resources/documents/isca07-wolters.pdf) : des mots familiers et du contexte aident davantage.
- **Pas de changement.** 1,05 reste proche du débit normal, et les réglages proposent déjà des voix plus lentes. Un nouveau défaut ne toucherait d'ailleurs que les nouveaux utilisateurs, puisque la vitesse est enregistrée avec les réglages.

**2. Lisibilité du QR code de l'app filmé par un autre téléphone.** La norme QR demande une marge claire de 4 modules ; l'app n'en a qu'environ 1,5 à 2 (la marge blanche de la boîte), sur un fond sombre.
- Banc d'essai : capture de la zone, fond sombre compris, puis réduite (distance : 6 échelles) et floutée (mise au point : 4 niveaux), décodée par [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0). 24 essais par écran.

| Variante | Accueil (ordinateur) | Plein écran (téléphone) |
|---|---|---|
| Actuel (correction M, sans marge) | 13/24 | 14/24 |
| Marge de 4 modules | 10/24 | 9/24 (pire : modules plus petits) |
| Correction L (moins de modules) | 15/24 | 15/24 |

- **Pas de changement.** Ajouter la marge réduit la taille des modules et fait plus de mal que de bien. La correction L ne gagne qu'un ou deux essais (dans le bruit de la mesure) et résiste moins aux reflets et aux affiches abîmées.
- Le levier efficace reste la taille du QR à l'écran : le plein écran est déjà au maximum.

## 20/12/2026, 21 h 52 UTC : veille rapide (rien de neuf)

- MediaPipe tasks-vision : toujours 1.5.0 en stable (1.5.1 seulement en rc).
- Dépôts GitHub créés depuis le 19/12 sur la langue des signes : une quinzaine, tous pour d'autres langues des signes (arabe, ASL, indienne, pakistanaise, chinoise), sans étoile, souvent sans licence. Rien pour la LSF ou la LSFB, rien de réutilisable.

## 20/12/2026, 22 h 52 UTC : affiche QR, l'adresse écrite en clair

**Cherché.** Que fait une personne dont le téléphone ne lit pas le QR code de l'affiche ? Certains anciens Android n'ont pas de lecteur intégré à l'appareil photo, et l'appareil peut aussi être cassé ou désactivé.

**Constaté.** L'affiche (`qr.html`) ne montrait que le QR code. L'adresse complète n'apparaissait qu'à l'écran de préparation, pas sur l'affiche imprimée.

**Vérifié.** L'adresse courte, sans `https://` ni `index.html` (`alexnbh.github.io/signavoix?lieu=pharmacie`), est redirigée par GitHub Pages vers la bonne page en gardant le lieu : 301 vers `…/signavoix/?lieu=pharmacie`. Le `http://` tapé est lui aussi redirigé vers `https://`.

**Fait.** Sous le QR code : « Pas de lecteur de QR code ? Tapez : *adresse courte* ».

**Mesure** (`tests/affiche.test.js`, avec impression A4 en PDF) :
- Adresse à taper : 18 caractères de moins que le lien complet (27 au lieu de 45 pour « urgence » en local ; en ligne : `alexnbh.github.io/signavoix?lieu=urgence`).
- Elle mène bien à la même page, avec le même lieu.
- L'affiche tient toujours sur 1 page A4, même avec un nom de lieu de 80 caractères.
- L'image toute prête `affiche-qr.png` a été refaite à 23 h 52 avec l'adresse en clair (même QR code, décodé : `https://alexnbh.github.io/signavoix/index.html`).

## 20/12/2026, 23 h 52 UTC : affiche toute prête mise à jour

L'image `affiche-qr.png` (proposée en téléchargement sur `qr.html` et dans le dépôt) n'avait pas l'adresse en clair ajoutée à 22 h 52. Je l'ai régénérée depuis `qr.html` : même taille (1200 × 1698), même QR code, vérifié par décodage avec jsQR (`https://alexnbh.github.io/signavoix/index.html`). Elle porte maintenant « Tapez : alexnbh.github.io/signavoix ». Pas d'autre recherche cette heure-ci.

## 21/12/2026, 00 h 52 UTC : nouveautés du LSFB-Lab (Namur) en 2026

- MediaPipe : toujours 1.5.0 en stable.
- **Mot-Signe (MOSI)**, [mot-signe.be](https://mot-signe.be) ([article sign-lang@LREC 2026](https://www.sign-lang.uni-hamburg.de/lrec/pub/26022.html), [annonce UNamur](https://unamur.be/en/newsroom/mosi-word-sign-bilingual-reading-aid-french-langue-des-signes-de-belgique-francophone-lsfb)) :
  - outil bilingue français–LSFB (site et extension de navigateur) ;
  - plus de 3 000 signes LSFB enregistrés par la communauté, « en conditions réelles » ;
  - aucune licence ni téléchargement en masse annoncés pour les vidéos.
  - **Intérêt** : c'est exactement le type de données qui manque à SignaVoix (signeurs variés, téléphones, lumière ordinaire). Pas utilisable sans accord de l'équipe.
- **GeoQuery-LSFB** ([sign-lang@LREC 2026](https://www.sign-lang.uni-hamburg.de/lrec/pub/26002.html), CC BY-NC 4.0) : des phrases en LSFB (questions de géographie), pour la traduction. Inutile pour reconnaître des signes isolés.
- **Conclusion** : le LSFB-Lab de Namur, déjà à l'origine de la base de signes de l'app (LSFB-ISOL/CONT), est le partenaire le plus logique si la collecte ou un partage de données est envisagé. À garder pour un éventuel message au laboratoire, qui reste la décision de l'utilisateur.

## 21/12/2026, 01 h 52 UTC : nouvelle version des données LSFB ? (non)

- Le paquet Python `lsfb-dataset` en est toujours à la version 2.0.1 (août 2023), sur PyPI.
- Le site [lsfb.info.unamur.be](https://lsfb.info.unamur.be/) est une application JavaScript, et sa page ne contient aucun texte annonçant une nouvelle version.
- Les données utilisées par l'app (LSFB-ISOL et LSFB-CONT, CC BY-NC-SA 4.0) sont donc à jour. Rien à refaire.

## 21/12/2026, 02 h 52 UTC : relecture des changements du 20/12 (rien à corriger)

J'ai relu les ajouts de la journée en cherchant les cas limites, sans recherche externe nouvelle. Aucun défaut trouvé :
- `announce` après effacement de la transcription : le texte d'avant est vide, c'est donc la phrase en cours qui est annoncée ;
- la région de transcription refusée est relue à chaque nouvelle instance ;
- les gardes `rec !== me` couvrent onstart, onresult, onerror et onend ;
- la sonde de taille de texte s'exécute une fois le `body` prêt (script module, chargé en différé) ;
- la CSP ne s'applique qu'à `index.html`, et `qr.html` garde son script en ligne.

La transcription sur l'appareil (Chrome 139+) reste en attente d'un essai sur un vrai Android (voir 18/12).

## 21/12/2026, 06 h 52 UTC : deux travaux récents sur la reconnaissance à partir des points du corps

- **Transformeur « sensible au mouvement », léger et indépendant du signeur** ([Springer, décembre 2026](https://link.springer.com/article/10.1007/s44584-026-00019-4)) :
  - points MediaPipe Holistic (corps et mains), séquences de 30 images de 225 valeurs, avec en plus les vitesses des points ;
  - son but rejoint le nôtre : reconnaître des signeurs jamais vus ;
  - licence de l'article et du code non vérifiée.
- **Sous-ensemble de points pour la LIBRAS** ([arXiv 2510.24887](https://arxiv.org/html/2510.24887v4)) : un sous-ensemble bien choisi de points rend la reconnaissance plus juste **et** 5 fois plus rapide qu'avec tous les points.
- **Pour SignaVoix.** Le modèle de base utilise déjà un sous-ensemble choisi : 98 valeurs par image (mains dans le repère du corps, quelques points du visage, épaules). Il reçoit aussi déjà les vitesses : `modelInput` (dans `features.js`) ajoute les différences d'une image à l'autre, soit 28 × 98 × 2 valeurs. Les deux idées sont donc déjà appliquées. *(Corrigé à 07 h 52 : la première version de cette note disait à tort que les vitesses n'étaient pas données au modèle.)*

## 21/12/2026, 07 h 52 UTC : vérification

En préparant un essai « ajouter les vitesses au modèle », j'ai vu que `modelInput` les fournit déjà (28 images × 98 positions + 28 × 98 différences). La note de 06 h 52 est corrigée. Il n'y a pas d'essai à faire, et rien d'autre de neuf.

## 21/12/2026, 09 h 52 UTC : applis et prototypes francophones (rien de neuf d'utile)

- Applis déjà recensées (Rogervoice, Acceo, Elix, SignEveil, SpeakLiz) : rien de nouveau. Il n'existe toujours aucune appli grand public de reconnaissance de la LSF.
- [arXiv 2510.22011](https://arxiv.org/abs/2510.22011v1), un article en français : CNN-LSTM sur points MediaPipe, 92 % selon ses propres tests. C'est un prototype de recherche, avec la même famille d'entrées que SignaVoix. Il ne dit pas comment il se comporte sur des signeurs jamais vus. Rien à reprendre.

## 21/12/2026, 10 h 52 UTC : donner sa position aux secours (adopté : « Ma position »)

- **Ce que dit la recherche.**
  - Le 114 (SMS, appli, visio LSF) demande d'abord **où** l'on est ; ses agents posent la question par SMS ([gendarmerie, 2024](https://www.gendarmerie.interieur.gouv.fr/gendinfo/actualites/2024/journee-mondiale-des-sourds-le-114-est-leur-numero-d-urgence), [Selectra](https://selectra.info/telecom/actualites/marche/114-numero-urgence-sms-quand-utiliser)).
  - Android et iOS ont la localisation automatique (AML) pendant un appel d'urgence ; elle est souvent mal exploitée ([JeChange](https://www.jechange.fr/telecom/mobile/news/appel-112-position-telephone-10-metres-pourquoi-secours-ignorent)). Aucune source ne confirme que le 114 la reçoit pour un **SMS**.
  - L'appli officielle Urgence 114 partage la position ([INC](https://www.inc-conso.fr/content/urgence-114-une-application-pour-les-personnes-atteintes-de-deficiences-auditives)). SignaVoix renvoie déjà vers elle et ne la remplace pas.
- **Adopté.** Un bouton « 📍 Ma position » sous les phrases d'urgence :
  - la position n'est lue **que sur toucher** ;
  - elle s'affiche en grand pour l'aidant, par exemple « 50.46690, 4.86746 (précision 12 m) » ;
  - elle est ajoutée au lien « SMS au 114 » (`sms:114?&body=…`, forme comprise par iOS et Android) ;
  - elle n'est ni dite à voix haute, ni gardée dans le téléphone, ni envoyée par l'appli. C'est la personne qui envoie le SMS.
- **Mesure** (`tests/position.test.js`, position simulée) :
  - avant, le SMS ne contenait aucune position ; après, il contient les coordonnées et la précision ;
  - l'affichage en grand fait 73 px sur un écran de 390 px ;
  - la position n'est jamais lue avant le toucher (0 lecture), et il n'y a aucune requête vers un autre site ;
  - si l'accès est refusé, un message clair s'affiche et le SMS reste vide.
- **À vérifier sur de vrais téléphones :**
  - que l'appli SMS de l'iPhone et celle d'Android remplissent bien le texte ;
  - qu'une précision de plus de 100 m (en intérieur) reste utile.

## 21/12/2026, 11 h 52 UTC : les secours ne sont pas les mêmes selon le pays (corrigé)

- **Ce qui a été cherché.** Comment une personne sourde joint les secours en Belgique, en Suisse et au Canada. L'ami qui teste SignaVoix signe en LSFB, donc il vit sans doute en Belgique.
- **Ce qui a été trouvé.**
  - Le **114 n'existe qu'en France**.
  - En Belgique, depuis le 3 décembre 2026, l'appli **112 BE** a un bouton de **chat direct** pour les personnes sourdes ou malentendantes ([DH](https://www.dhnet.be/dernieres-depeches/2026/12/03/le-112-est-desormais-accessible-aux-personnes-sourdes-et-malentendantes-HPYW7BJLDFELTLJJA766P5G2O4/), [Brussels Times](https://www.brusselstimes.com/2434443/belgiums-112-app-launches-direct-emergency-chat-for-deaf-and-speech-impaired-users)). Avant, il fallait d'abord passer un appel.
  - Le 112, le 100 et le 101 belges ne reçoivent pas les SMS. Il existe des numéros SMS spéciaux, à demander à l'avance avec une carte SIM belge ([112.be/fr/sms](https://112.be/en/SMS), [police.be](https://www.police.be/5342/fr/questions/sourd-ou-malentendant)).
  - En Suisse, je n'ai pas trouvé de service SMS d'urgence confirmé ([ch.ch](https://www.ch.ch/fr/numeros-urgence-premiers-secours/)).
  - Au Canada, le numéro est le 911.
- **Défaut trouvé dans SignaVoix.** L'appli proposait « SMS au 114 » partout, y compris sur un téléphone belge, où ce SMS ne marche pas.
- **Corrigé.**
  - Le pays est déduit du **fuseau horaire**, et de la langue en repli : un téléphone belge est souvent réglé en fr-FR.
  - **France** : 114 (SMS avec la position, appli Urgence 114).
  - **Belgique** : appli 112 BE (chat direct) et lien vers la page des numéros SMS. Il est précisé que le 112 ne reçoit pas les SMS.
  - **Canada** : la phrase dit « le 911 ».
  - **Ailleurs** : conseil de se renseigner à l'avance, sans faux numéro.
  - « Ma position » marche partout. Hors de France, elle est seulement affichée en grand.
- **Mesure** (`tests/secours-pays.test.js`, 7 cas de fuseau et de langue) : 2/7 corrects avant, 7/7 après. Les tests urgence et position sont maintenant réglés sur la France pour rester stables.
- **Pas d'intérêt** pour la reconnaissance elle-même. MediaPipe tasks-vision est toujours en 1.5.0 (1.5.1 seulement en `nightly`), et lsfb-dataset toujours en 2.0.1.

## 21/12/2026, 12 h 52 UTC : phrases adaptées au pays (carte de santé)

- **Ce qui a été cherché.** Après la correction des secours, les autres phrases toutes faites propres à la France. La phrase de pharmacie « Voici ma carte Vitale » ne veut rien dire en Belgique.
- **Ce qui a été trouvé.** En Belgique, le pharmacien lit la **carte d'identité électronique (eID)**. Elle donne accès aux ordonnances électroniques, qui sont rattachées au numéro NISS ([INAMI](https://www.inami.fgov.be/fr/themes/soins-de-sante-cout-et-remboursement/les-prestations-de-sante-que-vous-rembourse-votre-mutualite/medicaments/prescrire-un-medicament/la-dematerialisation-de-la-prescription-electronique), [Le Quotidien du pharmacien](https://www.lequotidiendupharmacien.fr/exercice-pro/politique-de-sante/interview-de-koen-straetmans-la-belgique-montre-la-voie)). La carte SIS est en voie de disparition ([Wikipédia](https://en.wikipedia.org/wiki/SIS_Card)). En Suisse et au Québec, on présente la carte d'assurance maladie.
- **Adopté.** Selon le pays détecté (même règle que pour les secours) :
  - Belgique : « Voici ma carte d'identité » ;
  - Suisse, Canada et ailleurs : « Voici ma carte d'assurance maladie » ;
  - France : la phrase reste « Voici ma carte Vitale ».
- **Mesure** (`tests/secours-pays.test.js`, 7 cas) :
  - avant, la carte était juste dans 2 cas sur 7 (les deux cas France) ;
  - après, elle est juste dans 7 cas sur 7.
- **Vérifié, rien d'autre à changer.** Les autres phrases toutes faites conviennent dans les quatre pays. « L'addition » se dit « la facture » au Québec, mais reste comprise.

## 21/12/2026, 13 h 52 UTC : veille données (rien de neuf)

- Cherché : un nouveau jeu de données LSF ou LSFB publié en décembre 2026. Rien trouvé. Les sources restent LSFB-ISOL/CONT ([Fink et al., 2021](https://humalearn.info.unamur.be/publication/fink_2021_ijcnn/)) et le Corpus LSFB (CC BY-NC-SA 4.0, inscription requise, [compendium de Hambourg](https://www.sign-lang.uni-hamburg.de/lr/compendium/corpus/lsfbcorpus.html)).
- Trouvé : une revue de 120 jeux de données publics de langues des signes, dans 35 langues ([arXiv 2606.19352](https://arxiv.org/html/2606.19352), licence arXiv non exclusive). Elle cite LSFB parmi les jeux de référence. C'est une revue : elle n'apporte pas de nouvelles données.
- Rien à changer dans SignaVoix.

## 21/12/2026, 14 h 52 UTC : dépôts GitHub mis à jour cette semaine (rien de neuf pour la LSF)

- Cherché : les dépôts « sign language » mis à jour depuis le 14/12/2026, triés par étoiles (`gh search repos`).
- Trouvé :
  - [signdict/website](https://github.com/signdict/website) (MPL-2.0) : un dictionnaire de langue des signes allemande, sans reconnaissance.
  - [SignRAG](https://github.com/shahelaojieraozhi/SignRAG) (sans licence) : de la traduction par serveur.
  - [Sign-Language-Mocap-Archive](https://github.com/StudioGalt/Sign-Language-Mocap-Archive) (CC0) : des signes ASL en capture de mouvement, donc pas de la LSF.
  - [sanket](https://github.com/aashoday/sanket) (AGPL-3.0) : la reconnaissance continue de la langue des signes indienne. Sa licence est incompatible avec une reprise de code dans SignaVoix.
  - Le reste : des alphabets ASL et d'autres langues, avec MediaPipe et Python.
- Rien de neuf pour la LSF ou la LSFB, et rien à reprendre.

## 22/12/2026, 09 h 52 UTC : interprétation LSFB à distance en Belgique (piste, rien d'adopté)

- *La session était en pause de 15 h 52 (21/12) à 09 h 52 (22/12). Les 19 recherches horaires en retard sont regroupées en une seule.*
- **Cherché.** Un service belge d'interprétation LSFB à distance, à proposer dans la feuille « Médecin » ou « Accueil » pour la Belgique, comme la feuille Urgence propose le 112 BE.
- **Trouvé.**
  - Relais-Signes existe : un cours de l'UCLouvain (2025-2026) traite de l'interprétation français-LSFB pour ses utilisateurs ([UCLouvain LLSTI2481](https://uclouvain.be/en-cours-2025-llsti2481)).
  - Aucune source récente ne donne ses horaires, ses tarifs ni son adresse officielle. Le seul texte sur la gratuité date de 2013 et concerne un autre dispositif : la visio-interprétation dans les hôpitaux ([news.belgium.be](https://news.belgium.be/fr/node/16222/pdf)).
- **Décision.** Rien n'est ajouté : un lien aux conditions non vérifiées pourrait tromper la personne au mauvais moment. Ce serait à confirmer avec l'ami ou avec le LSFB-Lab.
- **Vérifié aussi.** MediaPipe tasks-vision est toujours en 1.5.0 (la 1.5.1 n'existe qu'en préversion, `nightly` du 21/12).

## 22/12/2026, 10 h 52 UTC : notes de version de Safari 27.2 et 27.3 (rien à changer)

- **Cherché.** Les corrections de Safari 27.2 (26/10/2026) et 27.3 (14/12/2026) qui touchent ce qu'utilise SignaVoix : la voix, la caméra et le micro, le son, l'appli installée, le service worker, VoiceOver ([27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes.md), [27.2](https://developer.apple.com/documentation/safari-release-notes/safari-27_2-release-notes.md)).
- **Trouvé, et vérifié dans le code.**
  - Aucun changement sur Web Speech, l'écran allumé (Wake Lock) ou la géolocalisation.
  - 27.2 corrige VoiceOver, qui répétait le texte quand une zone `aria-live` est **réécrite**. SignaVoix **ajoute** déjà les nouveaux morceaux (`#heardLive`, 20/12), donc il n'était pas touché.
  - 27.3 corrige des doubles `pointerdown` avec VoiceOver sur iOS. SignaVoix n'utilise pas `pointerdown`.
  - 27.3 corrige un problème quand on coupe `echoCancellation` du micro. SignaVoix ne touche pas à ce réglage.
  - 27.2 corrige le micro bloqué pour toujours par `NotAllowedError` après une réinitialisation du son par iOS. SignaVoix passe par la reconnaissance vocale, pas par `getUserMedia` audio. Le message « micro refusé » reste le bon repli.
- **Rien à changer.**

## 22/12/2026, 11 h 52 UTC : modèles légers sur points du corps (une piste notée, rien d'adopté)

- **TransSLR** ([arXiv 2608.06407](https://arxiv.org/pdf/2608.06407), août 2026, licence non vérifiée) :
  - un petit Transformer qui lit des séquences de points du corps de 64 images ;
  - 80,4 % de bonnes réponses (91,1 % parmi ses 5 premières propositions) sur des signeurs absents de l'entraînement ;
  - les chiffres ne se comparent pas aux nôtres : ce n'est ni le même vocabulaire ni les mêmes données.
- **De Coster et al. 2023** ([arXiv 2306.17558](https://arxiv.org/abs/2306.17558)), sur la langue des signes flamande :
  - pour reconnaître des signeurs jamais vus, trois choses aident nettement : **normaliser les points**, **reconstituer les points manquants** et **apprendre une représentation** des poses ;
  - SignaVoix fait déjà la normalisation (repère du corps) ;
  - il ne reconstitue pas les points manquants : quand MediaPipe perd une main pendant 1 à 3 images, elle est traitée comme absente, ce qui crée de fausses vitesses.
- **Piste, non adoptée maintenant.** Combler les trous courts (3 images au plus) par interpolation, dans `features.js`.
  - Mais le modèle de base a été entraîné avec ces trous (`cw2.X.f32` est déjà calculé) : changer seulement l'appli décalerait l'entrée par rapport à l'entraînement.
  - Il faudrait refaire les données d'entraînement depuis les points bruts, réentraîner, et mesurer sur les signeurs de test LSFB.
  - C'est une tâche de plusieurs heures, pas un petit changement sans risque. Elle est notée pour un prochain entraînement.

## 22/12/2026, 12 h 52 UTC : main perdue quelques images (adopté, mesuré)

- **Suite de la piste de 11 h 52** ([De Coster et al. 2023](https://arxiv.org/abs/2306.17558) : reconstituer les points manquants).
- **Constat.** Les poses LSFB-ISOL n'ont **aucune** main manquante : 0 image sur 5 620, sur un échantillon de 134 clips. Le jeu de données est déjà comblé. Le modèle de base a donc appris sur des mains continues (à part 3 % de pertes aléatoires ajoutées à l'entraînement). En direct, MediaPipe perd parfois une main 1 à 3 images (flou, main de profil) : l'entrée devient différente de ce que le modèle a appris.
- **Essai** (`tools/bench/main_perdue_eval.mjs`, 1 991 gestes de **14 signeurs jamais vus**, même modèle, sans réentraîner). On simule des pertes en rafales de 1 à 3 images :

| pertes simulées | top-1 sans → avec maintien | top-5 sans → avec |
|---|---|---|
| 0 % | 52,8 → 52,8 % (inchangé) | 79,4 → 79,4 % |
| 5 % | 49,8 → 53,0 % | 76,9 → 79,3 % |
| 10 % | 45,8 → 52,1 % | 73,6 → 78,3 % |
| 15 % (interpolation, non causale) | 44,2 → 52,0 % | 71,4 → 79,2 % |

  Les gains sont tous très sûrs (p < 0,0001, test des signes), par exemple +178 gestes gagnés contre −53 perdus à 10 %.
- **Choix : garder la dernière position vue** (au plus 3 images et 150 ms) plutôt qu'interpoler. Le résultat est presque le même (52,1 % contre 52,4 % à 10 %), mais c'est **causal** : aucun retard ajouté, ce qui compte pour la fluidité.
- **Adopté.** `holdHands` dans `features.js`, appelé dans la boucle caméra de `app.js`. Test unitaire : `tests/maintien-main.test.mjs`.
- **À faire plus tard.** Le prochain entraînement pourra appliquer ce même maintien aux pertes simulées, pour que l'entraînement et l'appli restent identiques.

## 22/12/2026, 14 h 52 UTC : à quelle fréquence la main est-elle vraiment perdue ? (vérification de 12 h 52)

- *13 h 52 et 14 h 52 sont regroupées : la session était occupée.*
- **Question.** Les taux de pertes simulés à 12 h 52 (5 à 15 %) sont-ils réalistes ?
- **Mesure.** J'ai repris les points MediaPipe que nous avions extraits nous-mêmes de 1 139 vraies vidéos de LSF française (dictionnaire Éducation nationale, 15 images par seconde, 384×288, sans nettoyage après coup) :
  - 7,1 % des images où une main est présente tombent dans un trou court, de 1 à 3 images ;
  - il y a 2 815 trous d'une image, 689 de deux et 453 de trois ;
  - 978 vidéos sur 1 139 (86 %) en ont au moins un.
- **Conclusion.** Le cas réel se situe entre les simulations à 5 % et à 10 %. Le gain attendu en direct est donc d'environ **+3 à +6 points** de bonnes réponses du premier coup.
  - Sur téléphone, la caméra tourne à environ 30 images par seconde : la limite de 150 ms couvre bien 3 images.
  - À 15 images par seconde, elle n'en couvrirait que 2. Une limite en nombre d'images seulement serait plus juste, mais il n'y a rien à changer tant que l'appli tourne à 30 images par seconde.
- **Rien d'autre à changer.**

## 22/12/2026, 15 h 52 UTC : maintien de la main sur les téléphones lents (ajusté)

- **Suite de 14 h 52.** À 15 images par seconde (téléphone ancien, mode économie d'énergie de l'appli), la limite de 150 ms ne comblait que 2 des 3 images perdues.
- **Ajusté.** La limite passe à 250 ms, la même valeur que la remise à zéro du lissage des mains. Rien ne change à 30 images par seconde : 3 images y font 100 ms.
- **Mesure** (`tests/maintien-main.test.mjs`) : à 15 images par seconde, 2 images comblées sur 3 avant, 3 sur 3 après. Les 44 tests passent.

## 22/12/2026, 16 h 52 UTC : le maintien de la main sur les signes appris (dictionnaire LSF française)

- **Question.** Le maintien de la main (12 h 52) aide aussi le modèle de base. Aide-t-il aussi la comparaison de gestes (DTW, empreinte) qui sert aux signes appris par l'utilisateur ?
- **Essai.** Dictionnaire LSF française (LSF_data, MIT), un mot signé par une personne comparé aux vidéos d'autres personnes. `tools/fr_dict.mjs` refait maintenant la même chaîne que l'appli, maintien compris. `SANS_MAINTIEN=1` donne l'ancienne version.
  - Avec maintien, 1 136 vidéos sont utilisables au lieu de 1 129 : 7 vidéos n'avaient plus « aucune main levée » à cause des pertes.
  - DTW mains et corps : top-1 3/88 sans maintien, 3/92 avec (top-5 : 10 et 11).
  - Empreinte du réseau : top-1 3/88 sans, 8/92 avec (top-5 : 12 et 15).
  - Il n'y a que 88 à 92 requêtes, et la tâche est très difficile : personne différente, un seul exemple par mot. Les écarts sont **trop petits pour conclure**.
- **Pour les signes appris par l'utilisateur**, c'est la même personne qui enregistre et qui signe, et le maintien s'applique dans les deux cas. Il n'y a donc pas de décalage nouveau. Rien à changer dans l'appli.
- **Changé.** Seulement l'outil `tools/fr_dict.mjs`, aligné sur l'appli pour les prochains essais.

## 22/12/2026, 17 h 52 UTC : veille rapide (rien de neuf)

- MediaPipe tasks-vision est toujours en 1.5.0 (1.5.1 seulement en préversion `nightly`, du 22/12). lsfb-dataset est toujours en 2.0.1.
- Dépôts GitHub francophones mis à jour depuis le 20/12 :
  - [yasso-isma/ishara](https://github.com/yasso-isma/ishara) : une page web qui « traduit la langue des signes », sans langue précisée ;
  - [imo-ne/SignWrod-](https://github.com/imo-ne/SignWrod-) : des signes d'urgence en ASL (MediaPipe + GRU, évaluation par signeur).
- Ni LSF ni LSFB, rien à reprendre.

## 22/12/2026, 19 h 52 UTC : applis concurrentes annoncées (Gboard, IRIS)

- *18 h 52 et 19 h 52 sont regroupées : la session était inactive.*
- **Gboard « Sign-to-Text » (Google)** ([Root-Nation](https://root-nation.com/fr/news-fr/it-news-fr/fr-gboard-sign-to-text/)) : une saisie par signes repérée dans une version bêta du clavier, avec la reconnaissance **dans le cloud**. L'ASL viendrait probablement en premier, et rien n'est annoncé pour la LSF.
  - SignaVoix garde ses différences : tout reste sur le téléphone, il marche sans réseau, il est fait pour la LSF et la LSFB, et il apprend les signes de la personne.
- **IRIS** (Sopra Steria et Université Paris-Saclay, [présentation](https://www.universite-paris-saclay.fr/sites/default/files/2025-03/IRIS-SOPRA.pdf)) : un agent conversationnel qui **signe** (avatar). C'est l'autre sens, de l'entendant vers le sourd : il ne fait pas concurrence à la reconnaissance.
- Pas d'appli grand public de reconnaissance de la LSF annoncée. Rien à changer.
- **Point à suivre.** Si Gboard sort avec la LSF, SignaVoix pourra se présenter comme l'option **sans cloud**. Le README le dit déjà (« rien ne quitte le téléphone »).

## 22/12/2026, 20 h 52 UTC : garder la main plus longtemps ? (mesuré, non adopté)

- **Longueur réelle des trous** (1 139 vidéos de LSF française, MediaPipe) :
  - 1 image : 2 815 trous ; 2 images : 689 ; 3 images : 453 ;
  - 4 à 8 images : 1 413 trous en tout ; 9 images et plus : 782.
- **Essai** (`main_perdue_eval.mjs`, `REAL=1`, pertes tirées selon cette répartition jusqu'à 10 images, 1 990 gestes de signeurs jamais vus). Sans maintien, le top-1 est de 49,6 % ; on fait varier la durée maximale de maintien :

| durée max. | top-1 | top-5 |
|---|---|---|
| 3 images (actuel) | 51,3 % | 78,1 % |
| 5 images | 51,5 % | 78,6 % |
| 8 images | 51,9 % | 78,9 % |

- **Décision : on garde 3 images.**
  - Passer de 3 à 8 images ne gagne que 0,6 point (12 gestes sur 1 990), dans une simulation qui suppose que **tous** les longs trous sont des pertes du détecteur.
  - En vrai, une partie des trous de 4 images ou plus correspond à une main réellement baissée. La garder 8 images (environ 270 ms) retarderait la fin du signe et laisserait une main fantôme. Le petit gain ne vaut pas ce risque pour la fluidité.

## 22/12/2026, 21 h 52 UTC : veille rapide (rien de neuf)

- MediaPipe tasks-vision est toujours en 1.5.0 (pas de nouvelle préversion depuis le 22/12). Aucun dépôt LSF ou LSFB mis à jour depuis le 21/12.

## 22/12/2026, 22 h 52 UTC : maintien de la main aussi dans la préparation des données d'entraînement

- **Ce qui a été fait.** C'était le point « à faire plus tard » de 12 h 52. `tools/common.mjs`, la fonction `features()` que partagent les convertisseurs LSFB, CONT et clips, applique maintenant `holdHands` comme l'appli. Les pertes simulées à l'entraînement (3 % des images) seront donc comblées de la même façon qu'en direct.
- **Effet aujourd'hui : aucun.** Le modèle en ligne ne change pas. Ce changement ne jouera qu'au prochain entraînement, et il faudra alors le mesurer sur les signeurs de test.
- **Vérifié.** Un geste synthétique avec une main perdue une image sur quatre donne bien une entrée de 5 488 valeurs.

## 22/12/2026, 23 h 52 UTC : vérification du site en ligne (rien de neuf)

- Pas de nouvelle source à noter. J'ai revérifié sur le site en ligne les ajouts récents : secours selon le pays, « Ma position », « Montrer en grand » et la CSP. Tous passent.

## 23/12/2026, 00 h 52 UTC : veille rapide (rien de neuf)

- MediaPipe tasks-vision est toujours en 1.5.0. Rien de nouveau sur la LSF ou la LSFB depuis la veille de 21 h 52.

## 23/12/2026, 01 h 52 UTC : rien de neuf

- Nuit calme : aucune nouvelle publication, aucun nouveau jeu de données ni nouvelle version à noter. Réentraîner avec le maintien de la main appliqué aux pertes simulées (3 % des images) n'apporterait qu'un effet minime pour plusieurs heures de calcul. Ce sera fait au prochain vrai entraînement.

## 23/12/2026, 02 h 52 UTC : rien de neuf

- MediaPipe tasks-vision est toujours en 1.5.0, et aucune nouvelle source n'est parue.

## 23/12/2026, 03 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 04 h 52 UTC : prolonger le mouvement au lieu de garder la main immobile ? (mesuré, non adopté)

- **Essai.** Pendant une perte, prolonger le dernier mouvement de la main (vitesse amortie de moitié) au lieu de la figer à sa dernière position. Même banc que 20 h 52, avec la répartition réelle des pertes à 4 %, sur 1 990 gestes de signeurs jamais vus :
  - top-1 : 51,3 % en figeant la main, 51,6 % en prolongeant ;
  - top-5 : 78,1 % en figeant, 78,0 % en prolongeant.
- **Décision.** La différence est nulle à l'erreur près. On garde la version la plus simple : la dernière position figée.

## 23/12/2026, 05 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 06 h 52 UTC : prépublications de décembre (rien à reprendre)

- [arXiv 2612.17634](https://papers.cool/arxiv/2612.17634) (10/12/2026, licence non vue) compare, sur MS-ASL, la reconnaissance sur l'image (ResNet-18 + LSTM) et la reconnaissance sur les points du corps. Je n'ai vu que le résumé. C'est la question que SignaVoix a déjà tranchée : les points du corps sont plus légers, tiennent sur le téléphone et se comportent mieux avec des signeurs jamais vus.
- [arXiv 2508.09372](https://arxiv.org/html/2508.09372v1) : un Conformer « indépendant du signeur » pour la reconnaissance continue. C'est trop lourd pour un téléphone, à garder en tête pour la reconnaissance continue (tâche #3).
- Rien à changer.

## 23/12/2026, 07 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source depuis 06 h 52.

## 23/12/2026, 08 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 09 h 52 UTC : vérification du lien 112.be (impossible d'ici)

- J'ai voulu vérifier que le lien `112.be/fr/sms`, affiché aux téléphones belges, ouvre bien une page. Le site n'est pas joignable depuis l'environnement de travail (réseau limité). Les moteurs de recherche indexent bien la page ([112.be/en/SMS](https://112.be/en/SMS)), et la page de la police renvoie vers `112.be/fr/sms`. Le lien est donc gardé.
- Ce serait à vérifier un jour sur un téléphone, en même temps que le reste.

## 23/12/2026, 10 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 11 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 12 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 13 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 14 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 15 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 16 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 17 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 18 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 23/12/2026, 19 h 52 UTC : rien de neuf

- Aucune nouvelle version ni nouvelle source.

## 29/12/2026, 04 h 52 UTC : projets LSF récents sur GitHub

**Cherché** : dépôts LSF et LSFB mis à jour récemment (recherche GitHub « LSFB » et « langue des signes », triée par date).

**Trouvé** :
- **[Astralale/lsf-recognition](https://github.com/Astralale/lsf-recognition)** (MIT, mis à jour le 23/12/2026). Il passe des points MediaPipe Holistic à un Transformer, exporté en ONNX et exécuté dans le navigateur avec ONNX Runtime Web. Le dépôt comprend :
  - un mode continu avec CTC : le tampon grandit et une transcription n'est jugée stable qu'après 3 confirmations ;
  - un onglet de collecte qui exporte en JSON ;
  - 36 signes LSF tirés de 103 vidéos réelles de Wikimedia Commons, avec plusieurs signeurs et des licences libres, téléchargées par script.

  L'auteur précise que les phases continues n'ont été validées que sur des données synthétiques.
- AnaisBZR/signes-en-main : son README n'a pas pu être lu depuis cet environnement.

**Intérêt réel** :
1. Ce dépôt montre que les vidéos LSF de Wikimedia Commons (Lingua Libre, voir plus haut) se téléchargent par script et donnent plusieurs signeurs par signe. C'est la piste déjà notée pour une vraie évaluation sur des signeurs jamais vus en LSF française. Commons reste inaccessible d'ici : à faire ailleurs, en respectant CC BY-SA pour les données.
2. La règle « stable après N confirmations » est une idée simple pour le futur mode continu (tâche de reconnaissance sans pause). Rien n'est mesurable aujourd'hui : il n'y a pas de modèle continu entraîné.

Aucun changement de code.

## 29/12/2026, 07 h 52 UTC : retours d'usage d'applis similaires

**Cherché** : avis de personnes sourdes sur des applis qui reconnaissent la langue des signes (recherche web en français).

**Trouvé** : pas d'avis ni de test indépendant pour une appli de reconnaissance de la LSF, et toujours aucune appli grand public de ce type.

**Point à vérifier, en contradiction avec l'entrée du 22/12** :
- Un article de [Presse-citron](https://www.presse-citron.net/google-lance-une-ia-qui-traduit-la-langue-des-signes-en-texte-sur-android-vous-pourrez-tout-comprendre-sans-interprete/) présente le modèle **SL2T** de Google (signes vers texte, sur Android) comme évitant d'envoyer la vidéo dans le cloud.
- L'entrée du 22/12, qui s'appuyait sur Root-Nation, parlait d'une reconnaissance dans le cloud.
- L'article n'a pas pu être lu depuis cet environnement : je n'en ai vu que le résumé du moteur de recherche.

Si la reconnaissance se fait vraiment sur le téléphone, l'argument « sans cloud » ne distinguera plus SignaVoix. Il resterait à SignaVoix :
- la LSF et la LSFB (Google vise d'abord l'ASL) ;
- le fonctionnement sur iPhone ;
- les signes personnels.

Aucun changement de code.

## 29/12/2026, 08 h 52 UTC : SL2T de Google, suite de l'entrée précédente

**Cherché** : où SL2T fait réellement son calcul (téléphone ou serveur), et sa disponibilité.

**Trouvé** (articles de presse et page d'aide Gboard ; le billet de DeepMind n'est pas accessible d'ici) :
- **Date et appareils** : sorti le **12/08/2026**, uniquement sur les **Pixel 11**, dans Gboard (dictée par signes) et Transcription instantanée. C'est donc déjà sorti, et non une simple bêta comme le notait l'entrée du 22/12. Sources : [aide Gboard](https://support.google.com/gboard/answer/17468449), [blog Google](https://blog.google/products-and-platforms/devices/pixel/american-sign-language-sign-to-text-pixel-11/), [Engadget](https://engadget.com/2234618/deepmind-newest-model-allows-pixel-11-devices-to-transcribe-sign-language-into-text).
- **Langues** : **ASL vers anglais seulement**. Le modèle aurait été entraîné sur plus de 100 000 heures dans plus de 50 langues des signes, dont environ un quart d'ASL. D'autres langues pourraient donc suivre.
- **Méthode** : environ 130 points du visage, du corps et des mains, traduits directement en texte sans gloses. C'est le même principe d'entrée que SignaVoix (des points, pas l'image).
- **Vie privée** : la presse se contredit.
  - Pour certains, tout se fait sur le téléphone.
  - Pour d'autres, **seules les coordonnées des points partent vers un serveur**, qui fait la traduction, et la vidéo reste sur le téléphone.
  - Les deux versions s'accordent à dire que la vidéo ne quitte pas l'appareil.

**Intérêt réel** :
- Pour la personne sourde, SignaVoix reste aujourd'hui la seule option pour la **LSF ou la LSFB**, sur **iPhone** ou sur un Android qui n'est pas un Pixel 11, et avec des **signes personnels**.
- Il faut surveiller l'arrivée de la LSF dans SL2T. Si elle arrive, SignaVoix gardera l'iPhone, la LSFB, les signes personnels et le « rien ne part » au sens strict, coordonnées comprises.
- Aucun changement de code.
