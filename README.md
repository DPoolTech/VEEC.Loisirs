# VEEC Volley Loisirs

Site des équipes loisirs du Val d'Europe Esbly Coupvray Volley-Ball : actus (épinglables), agenda des prochains matchs, résultats et classements, récupérés automatiquement sur le site de la FFVolley (Comité 77).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Le site public (onglets Actus, Agenda, Résultats, Classement ; l'accueil montre une tuile par équipe) |
| `imprimer.html` | Calendrier à imprimer (une équipe par page, ou PDF) |
| `admin.html` | Page d'admin en onglets : équipes, actus (photos, épinglage), événements, images WhatsApp, réglages |
| `data/equipes.json` | Liste des équipes suivies |
| `data/news.json` | Les actus |
| `data/reglages.json` | Réglages (occupation du gymnase) créés par l'admin |
| `data/evenements.json` | Les événements loisirs (créé par l'admin) |
| `data/resultats.json` | Généré automatiquement (ne pas modifier à la main) |
| `scripts/maj-resultats.mjs` | Script qui lit les pages des poules FFVolley (avec garde-fou anti-données vides) |
| `scripts/pages-partage.mjs` | Génère à chaque publication une page par actu (`actu/<id>.html`) pour un bel aperçu WhatsApp |
| `fonts/` | Police Barlow Condensed hébergée sur le site (téléchargée une fois par le robot) |
| `404.html` | Page « Ballon dehors ! » et redirection des liens d'actu tout juste créés |
| `.github/workflows/menage.yml` | Ménage hebdomadaire des photos d'actus qui ne servent plus |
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

Juste après, l'admin te demande de **choisir un code PIN** (4 à 8 chiffres) : le jeton est chiffré avec ce code et n'est jamais enregistré en clair. Le code est demandé à chaque ouverture de l'admin ; 5 codes faux d'affilée effacent le jeton de l'appareil (il suffit alors de le ressaisir). « Code oublié ? » efface le jeton pour repartir de zéro. Bouton « 🔒 Verrouiller » dans Réglages → Connexion.

Donne une date d'expiration au jeton et renouvelle-le quand GitHub te prévient.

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

Mise en forme du texte des actus et des événements : `*gras*` ou `**gras**` (comme dans WhatsApp), `_italique_`, `~barré~`.

Dans `admin.html`, le formulaire d'actu a un champ « Photo » : elle est réduite automatiquement puis enregistrée dans `img/news/` au moment où tu cliques « Enregistrer les actus ».

## Images WhatsApp

Onglet « Partage » de `admin.html` : deux images à générer puis partager (téléphone) ou télécharger (ordinateur) :
- **Résultats** (à publier le samedi) : matchs joués depuis une date (par défaut le dimanche précédent) ou dernier match de chaque équipe, avec le score de chaque set et la place au classement ;
- **Semaine à venir** (à publier le dimanche soir) : matchs prévus entre deux dates, avec le gymnase ;
- **Terrains disponibles** (à publier en début de semaine) : terrains libres ou occupés du gymnase suivi (réglé dans l'onglet Réglages), sur 1 à 4 semaines.

## Occupation d'un gymnase

Onglet « Réglages » de `admin.html` : choisis le gymnase (nom FFVolley), le jour et le nombre de terrains. Le site affiche alors dans l'Agenda les terrains libres pour les 4 prochains jours concernés (et dans le bandeau du jour J). Tu peux aussi y indiquer des **fermetures** (une date ou une période, avec un motif) : les jours concernés s'affichent « Fermé » sur le site, dans le bandeau et sur l'image « Terrains disponibles ». Enregistré dans `data/reglages.json`.


**Créneaux réservés** : dans Réglages, « Réserver le créneau » bloque tout ou partie des terrains un jour donné pour un événement du club. Ils s'affichent en jaune, avec le motif visible sans cliquer, sur le site et sur l'image « Terrains ».

## Partager une actu

Dans l'onglet « Actus » de `admin.html`, le bouton « WhatsApp » d'une actu prépare le message (titre, texte, lien vers l'actu). Sur téléphone, la photo de l'actu est jointe quand c'est possible.

Le lien pointe vers `actu/<id>.html` : une petite page générée à chaque publication, qui donne dans WhatsApp un aperçu avec le titre, le début du texte et la photo de l'actu, puis renvoie vers l'actu sur le site. Le lien du site lui-même affiche l'image `img/og.jpg`.

## Historique et restauration

Admin → Réglages → « Historique et restauration » : choisis Actus, Équipes, Événements ou Réglages, puis « Restaurer cette version » sur la modification voulue. La restauration crée une nouvelle version : elle peut elle-même être annulée.

## Événements loisirs

Onglet « Événements » de `admin.html` : soirées, tournois internes, entraînements communs… pour toutes les équipes ou certaines seulement. Enregistrés dans `data/evenements.json`, ils apparaissent dans l'agenda, sur l'accueil (30 jours à venir), dans le bandeau du jour J, sur l'image « Semaine à venir » et dans les calendriers abonnés.


Une image peut accompagner l'événement (affiche, plan…) : elle s'affiche en petite vignette dans l'agenda et s'agrandit d'un appui.

## Fiche adversaire

Dans l'agenda, « Adversaire » ouvre sa place au classement, sa forme sur 5 matchs, vos confrontations et ses derniers résultats (le script garde pour cela les matchs joués de toute la poule).

## Calendriers à s'abonner

À chaque mise à jour, le script crée `data/cal/<équipe>.ics` et `data/cal/toutes.ics` (publiés avec le site, pas enregistrés dans le dépôt). Sur le site, onglet Agenda → « 🔔 S'abonner au calendrier » (iPhone/Mac, Google Agenda, Outlook ou lien à copier).

## Petits plus du site

- **Mon équipe** : chaque visiteur choisit son équipe (⭐ sur l'accueil) ; elle s'affiche en premier et sert de filtre par défaut. Mémorisé sur son appareil.
- **Actus** : badge « Nouveau » (moins de 3 jours), date relative, publication programmée et fin d'épinglage automatique, description des photos.
- **Résultats** regroupés par semaine avec le bilan V/D.
- **Touche de saison** (Réglages) : neige en décembre, confettis en juin, ou au choix.
- **État du site** (Réglages) : dernière mise à jour, équipes en erreur, expiration du jeton GitHub avec alerte un mois avant.

## Aide, statistiques et impression

- **Mode d'emploi** : bouton « ? » en bas du site (et astuce à la première visite) : choisir son équipe, s'abonner au calendrier, ajouter le site à l'écran d'accueil.
- **Statistiques de visite** : crée un compte gratuit sur goatcounter.com et indique ton code dans Réglages. Sans cookie, l'admin n'est jamais comptée.
- **Calendrier à imprimer** : `imprimer.html` (lien « Imprimer » dans l'Agenda et dans l'onglet Partage de l'admin) ; une équipe par page A4, ou PDF via « Imprimer ».

## Rappels de publication

`.github/workflows/rappels.yml` + `scripts/rappels.mjs` : samedi 10h (résultats), dimanche 19h (semaine à venir) et lundi 9h (terrains), GitHub crée une « issue » de rappel (notification de l'appli GitHub + e-mail) avec un lien qui ouvre l'admin directement sur la bonne image et la génère. Le rappel précédent se ferme tout seul, et il n'y a pas de rappel s'il n'y a rien à publier. Pour tester : onglet Actions → « Rappels de publication WhatsApp » → Run workflow (type : resultats, semaine ou terrains). Dans l'admin, un bandeau rappelle aussi la publication du moment.

## Alerte en cas de panne

Si une équipe n'a pas pu être mise à jour, la dernière étape du workflow (« Signaler une panne ») échoue : le site est quand même publié, et GitHub t'envoie un e-mail. Réglage : GitHub → photo de profil → Settings → Notifications → System → Actions → coche « Email » et « Only notify for failed workflows ».

## Garde-fou sur les résultats

Si la page FFVolley d'une poule renvoie soudain beaucoup moins de données qu'avant (plus aucun match, nombre de matchs divisé par 2, scores disparus, classement vidé), le robot **garde les anciennes données** de l'équipe et t'envoie l'alerte par e-mail. Le motif s'affiche dans Admin → Réglages → État du site. Un changement de poule (nouveau lien) n'est jamais bloqué.

Si la baisse est normale : onglet *Actions → Mise à jour des résultats et du site → Run workflow*, coche « Forcer », puis *Run workflow*.

## Si quelque chose ne va pas

- **Un bandeau orange « mise à jour impossible »** s'affiche : le site FFVolley était injoignable ou a changé de présentation. Les dernières données connues restent affichées. Regarde le journal dans l'onglet *Actions* (le script indique ce qui a coincé).
- **Une équipe n'a aucun match** : le nom exact FFVolley ne correspond pas (attention aux espaces et aux apostrophes).
- **Tester le script en local** (Node 20+) : `node scripts/maj-resultats.mjs`, ou sur une page enregistrée : `node scripts/maj-resultats.mjs --fichier page.html --poule L43 --equipe "VAL D'EUROPE 4"`.

Le script interroge le site fédéral au plus deux fois par jour, avec une pause entre deux poules.
