# VEEC Volley Loisirs

Site des équipes loisirs du Val d'Europe Esbly Coupvray Volley-Ball : actus (épinglables), agenda des prochains matchs, résultats et classements, récupérés automatiquement sur le site de la FFVolley (Comité 77).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Le site public (onglets Actus, Agenda, Résultats, Classement ; l'accueil montre une tuile par équipe) |
| `admin.html` | Page d'admin : équipes (surnom, capitaine, couleur), actus épinglables, message WhatsApp, mise à jour manuelle |
| `data/equipes.json` | Liste des équipes suivies |
| `data/news.json` | Les actus |
| `data/resultats.json` | Généré automatiquement (ne pas modifier à la main) |
| `scripts/maj-resultats.mjs` | Script qui lit les pages des poules FFVolley |
| `.github/workflows/maj.yml` | Mise à jour automatique chaque soir (~23h45) et chaque matin (~7h15) + publication du site |
| `img/bandeau.jpg`, `img/bandeau-800.jpg` | Le bandeau (grand écran / téléphone) |

## Mise en ligne (une seule fois, ~10 minutes)

1. **Créer le dépôt** sur GitHub, par exemple `veec-loisirs` (public, c'est nécessaire pour GitHub Pages gratuit).
2. **Envoyer les fichiers** : sur la page du dépôt, *Add file → Upload files*, glisser tout le contenu du dossier (y compris le dossier `.github`, voir remarque plus bas), puis *Commit changes* sur la branche `main`.
3. **Activer le site** : *Settings → Pages → Build and deployment → Source : GitHub Actions*.
4. **Lancer une première fois** : onglet *Actions → Mise à jour des résultats et du site → Run workflow*. Au bout de 1 à 2 minutes le site est en ligne à l'adresse `https://<ton-compte>.github.io/veec-loisirs/`.

> Le dossier `.github` est caché sur Mac/Windows. Si l'envoi par glisser-déposer ne le prend pas, crée le fichier directement sur GitHub : *Add file → Create new file*, nom `.github/workflows/maj.yml`, et colle le contenu.

## Jeton pour la page admin

La page `admin.html` enregistre les modifications directement dans le dépôt. Il lui faut un jeton :

1. GitHub → photo de profil → *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*.
2. *Repository access* : **Only select repositories** → `veec-loisirs`.
3. *Permissions* : **Contents : Read and write** et **Actions : Read and write**.
4. Copier le jeton (`github_pat_…`) et le coller dans `admin.html` avec ton compte et le nom du dépôt.

Le jeton reste uniquement dans le navigateur de l'appareil utilisé (bouton « Oublier ce jeton » pour l'effacer). Donne une date d'expiration au jeton et renouvelle-le quand GitHub te prévient.

## Ajouter une équipe

Dans `admin.html` → *Ajouter une équipe* :

- **Lien de la poule** : ouvre la poule sur le site FFVolley et copie l'adresse (elle contient `saison=…&codent=…&poule=…`).
- **Nom exact FFVolley** : tel qu'il est écrit dans le classement, par ex. `VAL D'EUROPE 3`.
- **Nom affiché** : ce que verront les visiteurs, par ex. `Val d'Europe 3`.
- **Surnom** et **capitaine** (facultatifs) : affichés à côté du nom officiel pour distinguer les équipes.
- **Couleur** : sert de repère partout sur le site (bordure des matchs, filtres, classement).

Le bouton **Modifier** permet de changer tout ça plus tard.

Enregistre : le site se met à jour tout seul dans les 2 minutes. Pour la saison suivante, il suffira d'ajouter les équipes avec les nouveaux liens et de supprimer les anciennes.

## Photos dans les actus

Dans `admin.html`, le formulaire d'actu a un champ « Photo » : elle est réduite automatiquement puis enregistrée dans `img/news/` au moment où tu cliques « Enregistrer les actus ».

## Message WhatsApp

Le partage n'est disponible que dans `admin.html` (section « Message WhatsApp ») : choisis la période des résultats et des prochains matchs, coche les options, puis « Générer le message ». Tu peux retoucher le texte avant de le copier ou de l'envoyer. Les derbys entre deux équipes du club n'apparaissent qu'une fois.

Le bouton « 🖼️ Générer l'image » crée un visuel (bandeau, dernier résultat et prochain match de chaque équipe) à partager sur téléphone ou à télécharger.

## Si quelque chose ne va pas

- **Un bandeau orange « mise à jour impossible »** s'affiche : le site FFVolley était injoignable ou a changé de présentation. Les dernières données connues restent affichées. Regarde le journal dans l'onglet *Actions* (le script indique ce qui a coincé).
- **Une équipe n'a aucun match** : le nom exact FFVolley ne correspond pas (attention aux espaces et aux apostrophes).
- **Tester le script en local** (Node 20+) : `node scripts/maj-resultats.mjs`, ou sur une page enregistrée : `node scripts/maj-resultats.mjs --fichier page.html --poule L43 --equipe "VAL D'EUROPE 4"`.

Le script interroge le site fédéral au plus deux fois par jour, avec une pause entre deux poules.
