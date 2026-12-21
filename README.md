# SignaVoix

Une personne sourde ou malentendante scanne un QR code, signe devant la caméra de son téléphone, et le téléphone parle à sa place. Fonctionne sur iPhone (Safari, iOS 16.4+) et Android (Chrome). Tout est calculé sur le téléphone : aucune image n'est envoyée.

## Ce que fait l'app
- **Reconnaissance en direct**, jusqu'à 60 images par seconde : mains, buste et visage détaillé (MediaPipe, 478 points + expressions), lissage, découpage automatique des signes (pause courte ou mains baissées).
- **Dictionnaire LSF française en vidéo** (1 093 signes) : le signe de référence s'affiche quand on apprend un mot ; en mode « Écouter », les mots entendus deviennent touchables et montrent leur signe.
- **Épeler (bouton ABC)** : alphabet LSF lettre par lettre, le mot est dit quand la main se baisse ; une lettre corrigée devient un exemple de la main de la personne.
  - **Le mot voulu est retrouvé malgré les erreurs** (« IZA » → « IA », « bonjur » → « bonjour ») : lettre de passage, lettre confondue, lettre doublée manquée, deux lettres inversées. Les autres lectures, et les lettres brutes, restent à un toucher.
  - **Complétion** : dès 2 lettres, les mots probables s'affichent (« BONJ » → « Bonjour ») ; un toucher les dit.
  - Les prénoms, sigles et mots choisis par la personne sont retenus et passent ensuite en priorité.
- **L'app apprend en servant** : un signe reconnu que la personne n'efface pas devient un exemple de plus (5 au plus par signe, jamais à la place de ses propres exemples, seulement s'il est net et apporte du neuf) ; effacé aussitôt, il n'est pas appris.
- **Partager ses signes pour la recherche** (facultatif, avec accord explicite) : seulement des points, jamais d'image ; retrait possible à tout moment. Prêt à brancher sur un serveur : voir [COLLECTE.md](COLLECTE.md).
- **Mot suivant** : l'app retient les enchaînements de la personne et propose le mot qui suit d'habitude (« Je » → « voudrais »), et s'en sert pour départager deux signes proches.
- **Deux niveaux de vocabulaire** :
  1. *Signes personnels* : la personne apprend un signe en le faisant 3 fois. Ses signes passent en priorité.
  2. *Vocabulaire de base* pré-entraîné (`models/base.json` + `base.bin`), à désactiver ou renommer signe par signe.
- **Voix du téléphone** (synthèse vocale du système), réglable : voix, hauteur, débit, préréglages. Elle sort même avec le bouton silencieux de l'iPhone activé.
- **Retour de l'interlocuteur** : sa parole est transcrite en grand à l'écran.
- **Phrases rapides** adaptées au lieu (`?lieu=pharmacie|medecin|guichet|restaurant|urgence`) et saisie de texte.
- **Parler sans caméra** : phrases toutes prêtes et clavier dès l'accueil (en rouge et en premier avec `?lieu=urgence`) ; les phrases déjà tapées reviennent en un toucher ; les abréviations tapées sont dites en entier (« RDV » → « rendez-vous »).
- **Raccourcis de l’icône** (Android, appui long) : « Urgence » et « Phrases » ouvrent directement les phrases, même hors ligne.
- **Montrer en grand** : le bouton ⤢ affiche la dernière phrase en plein écran, noir sur blanc, et la retourne pour la personne en face (bruit, guichet derrière une vitre).
- **Pensée pour une personne qui n'entend pas la voix** : pastille pendant que le téléphone parle, alerte si la voix ne sort pas, choix automatique d'une voix française de la bonne région (jamais robotique), écran gardé allumé.
- Mise en page à l'horizontale (caméra à gauche, textes à droite), option gaucher, export et import (fusion) de tout ce que l'app a appris, fonctionnement hors-ligne après la première visite (y compris les vidéos du dictionnaire déjà regardées).
- **Vie privée** : aucun serveur tiers contacté (vérifié par `tests/tiers.test.js`) ; voir `confidentialite.html`.

## Mise en ligne
La caméra exige une adresse **https**. N'importe quel hébergement statique convient (GitHub Pages, Netlify…). Publiez ce dossier tel quel, ouvrez `qr.html` sur le site publié et imprimez l'affiche.

## Entraîner le vocabulaire de base
1. Convertir les clips (points des mains et du buste, format décrit en tête du script) :
   `node tools/clips_to_features.mjs clips.jsonl donnees --aug 4`
2. Entraîner et exporter (validation sur des signeurs jamais vus) :
   `python tools/train.py donnees --out models --name "LSFB" --lang LSF`

Le script choisit tout seul des poids 8 bits ou 16 bits, selon ce qui préserve les décisions du modèle.

## Limites connues

- Reconnaître directement les 1 093 signes du dictionnaire à partir d'une seule vidéo de référence a été mesuré (88 vidéos d'un signeur comparées aux vidéos d'un autre) : bon mot en 1re position 3 % du temps, dans les 10 premiers 26 % (méthodes testées : DTW sur les points, empreinte du réseau). Trop peu fiable pour parler à la place de quelqu'un : ce n'est pas activé. Le dictionnaire sert de référence visuelle, et la reconnaissance repose sur les signes appris par la personne elle-même.
- Les expressions du visage, qui font partie de la grammaire de la LSF, ne sont pas encore prises en compte.
- Les données d'entraînement publiques les plus proches viennent de la LSFB (Belgique francophone). Les signes qui diffèrent en LSF française se corrigent par l'apprentissage personnel.
- Une seule langue de transcription vocale pour l'instant (fr-FR).

## Tests et contribution
`tests/run.sh` lance tous les tests ; voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Licences des composants
- Code de SignaVoix : licence MIT (fichier `LICENSE`).
- Liste de mots français du mode ABC (`models/mots_fr.txt`, outil `tools/mots_fr.py`) : FrequencyWords, Hermit Dave, https://github.com/hermitdave/FrequencyWords (fréquences OpenSubtitles 2018), contenu sous licence CC BY-SA 4.0.
- MediaPipe Tasks Vision et ses modèles (`vendor/`) : Google, licence Apache 2.0.
- Police Atkinson Hyperlegible (`vendor/fonts/`) : Braille Institute, licence SIL Open Font License 1.1, hébergée avec l'app (aucune requête vers Google).
- qrcode-generator (`vendor/qrcode.mjs`) : Kazuhiko Arase, licence MIT.
- Modèle de l'alphabet LSF (`models/letters.json`, fonctions de calcul dans `spell.js`) : « Open LSF alphabet model » v0.1, Eliott Montagnon et Leonardo (CentraleSupélec), https://github.com/CodeEliott/lsf-alphabet, licence Apache 2.0.
- Vidéos du dictionnaire (`videos/`, liste `models/lsf_fr_mots.json`) : jeu de données LSF_data (Hugging Face « Langue-des-signes-francaise/LSF_data », origine Laura Jauvert, LSF @ Éducation nationale, Elix — Signes de sens), licence MIT, réencodées en H.264 320 px ; liste des mots reprise du projet https://github.com/adja2023/French-Sign-Language. Outils : `tools/fr_lexique.mjs`, `tools/fr_dict.mjs`.
- **Secours selon le pays** : SMS au 114 en France, appli 112 BE (chat direct) en Belgique, 911 au Canada. Le pays est déduit du fuseau horaire.
- **Ma position** (phrases d'urgence) : sur toucher seulement, la position GPS s'affiche en grand et, en France, s'ajoute au SMS au 114. L'appli ne l'envoie jamais elle-même et ne la garde pas.
- Corpus LSFB (pour le vocabulaire de base) : Université de Namur, licence CC BY-NC-SA 4.0. Un modèle entraîné sur ce corpus ne peut pas être utilisé commercialement et se partage sous la même licence.
