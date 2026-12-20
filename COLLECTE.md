# Collecte collective de signes (LSF française)

Il n'existe presque pas de données ouvertes de LSF **française** pour entraîner une reconnaissance automatique (le vocabulaire de base actuel vient de la LSFB belge). SignaVoix permet à chaque personne qui le souhaite de partager les signes qu'elle a appris à l'app. Avec assez de personnes, on peut entraîner un vrai vocabulaire de base en LSF française, qui marchera pour quelqu'un dès la première utilisation.

## Ce qui est envoyé, et ce qui ne l'est jamais
| Envoyé | Jamais envoyé |
|---|---|
| le mot (ex. « bonjour ») | vidéo, photo, son |
| les points des mains, des épaules et 12 repères du visage (+ expressions), image par image | nom, e-mail, téléphone, position |
| si la personne signe de la main gauche, la version de l'app, la date du jour | les signes non cochés |
| un identifiant tiré au hasard sur le téléphone | le secret qui permet le retrait (seule son empreinte SHA-256) |

Seuls les exemples enregistrés par la personne et choisis par elle partent, uniquement quand elle appuie sur « Envoyer ». Rien n'est envoyé en arrière-plan.

## Mettre en place le serveur (≈ 15 minutes, gratuit pour commencer)
1. Créer un projet sur [Supabase](https://supabase.com), de préférence dans une région de l'Union européenne.
2. Dans *SQL Editor*, coller et exécuter [`server/supabase.sql`](server/supabase.sql). Résultat :
   - une table `signes` où la clé publique peut seulement **ajouter** (pas lire, ni modifier) ;
   - une limite de 400 exemples par personne et par jour ;
   - une fonction `retirer_mes_signes` : chacun peut effacer tout ce qu'il a envoyé, grâce au secret gardé sur son téléphone.
3. Dans *Project Settings → API*, copier l'URL du projet et la clé **anon** (publique). Ne jamais publier la clé `service_role`.
4. Remplir [`collecte.json`](collecte.json) : `endpoint` (URL), `cle` (clé anon), `responsable` (qui est responsable des données : une personne, une association…), `contact` (adresse pour exercer ses droits), puis `"ouvert": true`. Publier.
   L'app n'accepte d'envoyer des données qu'à une adresse `https://….supabase.co` (règle `connect-src` de la politique de sécurité dans `index.html`). Pour un autre serveur, ajouter son adresse à cette règle.

Tant que `ouvert` est à `false`, l'app ne propose que de préparer un **fichier** de contribution que la personne garde (ou envoie elle-même).

## Du serveur à un nouveau modèle
```bash
# export (avec la clé service_role, sur une machine de confiance)
curl "$URL/rest/v1/signes?select=*" -H "apikey: $SERVICE_KEY" -H "Authorization: Bearer $SERVICE_KEY" > export.json
# jeu d'entraînement : recalcul des caractéristiques avec le code actuel, variantes, mots d'au moins 3 personnes
node tools/collecte_vers_entrainement.mjs donnees/collective export.json --aug 4 --min-personnes 3
# entraînement, évalué sur des personnes absentes de l'entraînement
python3 tools/train.py donnees/collective --out models --name "LSF collective" --lang "LSF (France)" --texts donnees/collective.textes.json
```
Les fichiers de contribution (bouton « Fichier ») s'utilisent de la même façon : `node tools/collecte_vers_entrainement.mjs sortie fichier1.json fichier2.json …`.

Remplacer `models/base.*` seulement si le nouveau modèle fait mieux que l'actuel sur des personnes jamais vues.

## Qui peut être responsable des données ?
Le RGPD impose d'afficher l'**identité** et un **contact** du responsable des données avant de demander l'accord : la collecte ne peut pas être anonyme de ce côté-là. Trois possibilités :
1. **Une association loi 1901** créée pour le projet : c'est son nom et une adresse générique (ex. contact@…) qui sont affichés, pas ceux d'une personne ; elle porte aussi la responsabilité juridique.
2. **Un laboratoire ou une association existante** (recherche sur la langue des signes, association de personnes sourdes) qui accepte d'être responsable : il a souvent déjà un délégué à la protection des données et un comité d'éthique.
3. **Une personne**, à son nom (déconseillé si elle ne souhaite pas être visible).

Sans responsable, la collecte reste fermée : l'app propose seulement de préparer un fichier que la personne garde. Rien n'est transmis, donc aucun responsable n'est nécessaire.

## RGPD : à faire AVANT d'ouvrir la collecte
Les points du visage et des mains, associés au fait de signer, peuvent révéler qu'une personne est sourde : c'est une **donnée de santé** (article 9 du RGPD). La base légale est le **consentement explicite** : c'est ce que fait l'écran « Partager mes signes » (deux cases à cocher, rien de coché par défaut, texte clair, retrait possible à tout moment).

Liste de contrôle :
- [ ] Un **responsable de traitement** identifié (personne ou association) et un **contact**, affichés dans l'app (`collecte.json`).
- [ ] Hébergement dans l'UE (région Supabase européenne) ou garanties équivalentes.
- [ ] Une **analyse d'impact (AIPD)** : la CNIL la recommande pour des données de santé de personnes vulnérables ; son outil PIA est gratuit.
- [ ] Une durée de conservation décidée et écrite (ex. 5 ans, revue annuelle).
- [ ] Un registre des traitements (une page suffit pour une association).
- [ ] Avant de **publier** un jeu de données : vérifier qu'on ne peut pas retrouver les personnes (le visage n'est réduit qu'à 12 repères, mais la combinaison mot + date + identifiant reste une donnée personnelle ; publier sans `contrib`, sans `jour`, et regrouper).
- [ ] Mineurs : l'écran demande d'avoir 18 ans ou plus.
- [ ] Idéalement : associer une association de personnes sourdes à la gouvernance des données.

Changer le texte de l'accord impose d'augmenter `CONSENT_VERSION` dans `collect.js` : l'app redemandera l'accord.

## Licence des données
Proposée : **CC BY 4.0** (réutilisable par tous, y compris la recherche et les autres projets d'accessibilité, en citant la source). Elle est affichée à la personne avant l'envoi : la choisir avant l'ouverture et ne plus la changer pour les données déjà reçues.
