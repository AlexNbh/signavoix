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
