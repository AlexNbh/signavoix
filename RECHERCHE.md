# Journal de recherche

Veille pour améliorer SignaVoix : ce qui a été cherché, trouvé, et ce qu'on en a fait. Les recherches automatiques (toutes les heures) s'ajoutent en bas.

## Déjà exploré (décembre 2026)
- **Données** : LSFB-ISOL / LSFB-CONT (Université de Namur, LSF de Belgique, CC BY-NC-SA 4.0) → vocabulaire de base actuel (466 signes). LSF_data (Hugging Face, MIT, 1 140 vidéos de LSF française) → dictionnaire en vidéo. MEDIAPI-SKEL (Ortolang, CC BY-NC), Dicta-Sign-LSF-v2, Matignon-LSF : connus, pas encore utilisés.
- **Projets** : CodeEliott/lsf-alphabet (Apache 2.0) → alphabet. adja2023/French-Sign-Language (liste des mots du dictionnaire). lsfb-live, pytalk-LSF, sign-language-processing/segmentation, OpenHands, Fingloo, SignOn, Signa : comparés.
- **Méthodes** : gagnants Kaggle ASL (convolutions 1D + transformeur sur points MediaPipe) ; classe « fond » pour la signature continue (essayée : 65 % des transitions détectées mais 30 % des signes rejetés, pas activée) ; prototypes / empreintes pour apprendre avec peu d'exemples.
- **Mesure** : reconnaître un signe du dictionnaire à partir d'une seule vidéo d'une autre personne : 3 % en tête, 26 % dans les 10 premiers → non activé ; l'apprentissage personnel reste le cœur.
- **LiDAR / Face ID** : inaccessibles depuis une page web ; piste pour une future app native.
