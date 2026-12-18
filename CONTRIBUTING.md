# Contribuer à SignaVoix

SignaVoix est fait **avec** et **pour** les personnes sourdes et malentendantes. Les retours de personnes signeuses comptent plus que tout le reste : un signe mal reconnu, une manipulation pénible, une formulation maladroite… ouvrez une *issue*, même sans savoir coder.

## Lancer l'app en local
Aucune compilation : ce sont des fichiers statiques.
```bash
python3 -m http.server 8765
```
Puis ouvrez http://localhost:8765 (la caméra fonctionne en local ; sur un téléphone il faut une adresse https).

## Tests
```bash
tests/run.sh
```
Il faut Node 18+ et Playwright avec Chromium. Les tests injectent des gestes et des lettres synthétiques dans l'app (pas besoin de caméra) et vérifient ce que la voix dit.

## Comment c'est organisé
| Fichier | Rôle |
|---|---|
| `app.js` | caméra, découpage des signes, reconnaissance des signes personnels (DTW), apprentissage, interface |
| `features.js` | calcul des caractéristiques d'un geste (partagé avec les outils d'entraînement) |
| `raw.js` | stockage des exemples en points bruts : les signes appris survivent aux changements de calcul |
| `model.js` | réseau du vocabulaire de base, exécuté en JavaScript pur |
| `spell.js` | alphabet LSF (dactylologie) |
| `words.js` | retrouver le mot voulu à partir des lettres épelées (correcteur + complétion) |
| `ctx.js` | enchaînements de mots de la personne (mot suivant, départage des signes proches) |
| `collect.js` | partage facultatif des signes pour la recherche (voir COLLECTE.md) |
| `dict.js` | dictionnaire LSF française en vidéo |
| `tools/` | extraction de points, entraînement, construction des listes |

## Principes
- **Un outil, pas un remplaçant d'interprète.** Pour un rendez-vous médical, juridique ou administratif, un interprète LSF reste la bonne réponse ; SignaVoix sert au quotidien, quand il n'y en a pas.
- **Rien sur nous sans nous.** Les décisions importantes (vocabulaire, voix, ce qui est dit automatiquement, collecte de données) se prennent avec des personnes sourdes, pas seulement pour elles.
- **Tout reste sur le téléphone.** Aucune image, aucun geste n'est envoyé. Une évolution qui enverrait des données doit être facultative, expliquée et soumise à un accord explicite (la surdité est une donnée de santé au sens du RGPD).
- **Mieux vaut se taire que se tromper.** Parler à la place de quelqu'un engage : en cas de doute, l'app propose des mots à toucher.
- **Ne jamais faire refaire ses signes à la personne.** Les exemples sont gardés en points bruts : un changement de calcul se fait en recalculant.
- **Chiffres honnêtes.** Une amélioration se mesure (sur des signeurs absents de l'entraînement) avant d'être activée.

## Idées bienvenues
- Données de LSF française pour un vrai vocabulaire de base : tout est prêt côté app (COLLECTE.md), il manque un responsable des données et un serveur.
- Reconnaissance sans pause entre les signes.
- Grammaire : passer de l'ordre des signes à une phrase française.
- Traductions de l'interface, accessibilité.
