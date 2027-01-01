# Git Sync

[English](README.md) · **Français**

[Feuille de route (en anglais)](https://github.com/edikabe/pi-roam-github-sync/blob/main/ROADMAP.md)

`edikabe.git-sync` — tableau de bord personnel en lecture seule, par Edikabe. Dépôt : `edikabe/pi-roam-github-sync`.

**Tu utilisais GitHub Sync 0.1.0 ?** Git Sync 0.4.0 utilise un nouvel identifiant (`edikabe.git-sync`). Crée un panneau Git Sync et sélectionne à nouveau tes dossiers personnalisés. Les panneaux et filtres associés à `edikabe.github-sync` ne sont ni importés ni supprimés.

## Langue

Le tableau de bord suit la langue choisie dans Pi Roam ou, à défaut, celle de l’appareil. Il est disponible en anglais et en français, avec l’anglais comme langue de repli. Les dates, les nombres, les états et les erreurs suivent cette préférence. Un changement de langue conserve les filtres et ne relance pas l’inventaire. Les noms de comptes, de dépôts et de branches ainsi que les chemins restent inchangés.

## Installation et utilisation

1. Sur la machine Pi, installer Git récent (avec `--no-lazy-fetch`) uniquement. Pour la vue facultative **Compte GitHub**, installer aussi GitHub CLI (`gh api --paginate --slurp`). Vérifier `gh auth status` pour github.com et l’accès en lecture aux dépôts privés. Utiliser uniquement des dépôts de confiance dans les dossiers analysés : Git peut appliquer leurs filtres locaux.
2. Dans Pi Roam → Plugins → Ajouter un plugin, saisir `git:github.com/edikabe/pi-roam-github-sync`. Pour le développement, utiliser le dossier local à la place. Ne pas installer les deux sources. Demander « Crée un panneau Git Sync ». Seul un propriétaire humain de Pi disposant des droits du panneau peut interroger le compte. La création repère la racine Git sans interroger GitHub.
3. Ouvrir le panneau, cliquer sur un compteur ou filtrer par état, visibilité, nom, chemin ou branche. Changer d’onglet dans le même volet conserve la recherche et les filtres. Le dernier relevé réussi est réutilisé en mémoire pendant deux minutes, même entre fenêtres. Passé ce délai, le retour sur le panneau relance la vérification. **Actualiser** ignore le cache, par exemple après un changement de compte `gh`. Pas de tâche en arrière-plan.

La barre compacte permet de changer de source, de modifier les dossiers et d’actualiser le relevé. Clique sur la ligne de résumé pour afficher ou masquer les branches, ou utilise son bouton au clavier. Le lien GitHub reste indépendant. L’état ne précise la branche que si elle diffère de celle déjà affichée.

Passe de **Branches** à **Arbres de travail** par les onglets. Clique sur un chemin lié ou sur une branche pour surligner la ligne correspondante. Déplie le nom du dossier pour voir son chemin complet. Toutes les branches locales figurent dans la liste ; un tiret indique qu’aucune comparaison n’a été demandée. Switchboard est à côté du chevron (⇄ dans un volet étroit). Pour les dossiers absents que Git signale comme obsolètes, une commande permet de prévisualiser le nettoyage sans rien supprimer. Une HEAD détachée n’est pas une référence obsolète.

Déplie un dépôt pour voir ses **Arbres de travail** (worktrees) : dossier principal et copies liées vérifiées par Git, y compris hors des dossiers analysés. Utilise des dépôts dont tous les worktrees sont de confiance : Git lit aussi leur état local. Chaque entrée indique le chemin, la branche ou HEAD détachée, le commit et les fichiers modifiés ou non suivis. Les badges indiquent une convention de branche, pas un déploiement : TEST pour `integration`, PROD pour `main` ou `master`, DEV pour les autres branches. Les compteurs du tableau restent ceux des copies analysées.

**Ouvrir dans Switchboard** est visible sans déplier le dépôt pour un plugin reconnu à son emplacement configuré ou depuis un worktree lié à cet emplacement principal. Un bouton grisé indique pourquoi la demande est indisponible. Vérifie et confirme la demande à l’agent de la discussion (un tour d’agent). Elle indique l’identifiant du plugin, jamais le chemin. L’agent doit avoir accès à l’outil Switchboard. La bascule se décide séparément dans sa carte.

## Git local ou compte GitHub

Le panneau démarre en **Git local** sans appeler `gh`. Il compte les copies locales, y compris les dépôts sans remote. La branche active, `main` et `master` sont comparées à leurs références de suivi **enregistrées localement**. Ces références peuvent dater : **Actualiser** ne lance jamais de fetch. Le panneau distingue l’absence de suivi, une référence de suivi absente, une HEAD détachée et une branche sans commit d’une branche synchronisée.

Le regroupement utilise `origin` ou le seul remote configuré, avec des URL GitHub équivalentes ou des URL réseau reconnues identiques. Un nom de dossier commun ne suffit pas. La vue locale se limite aux dossiers analysés ; les filtres d’archives et de visibilité nécessitent GitHub. Choisis **Compte GitHub** pour les informations en direct et **Git local** pour revenir. Chaque vue garde ses filtres. En cas d’échec de la connexion au compte, les résultats locaux restent visibles.

## Mémorisation de la vue

Sous la recherche et les filtres, clique sur la case ou le libellé de **Dans les dossiers analysés uniquement**, **Masquer les archives** ou **Grouper par dépôt** pour changer l’option. Dans un volet étroit, les options s’empilent et le menu de tri reste à côté du nombre de résultats ou juste en dessous.

Git Sync conserve dans ce navigateur le texte de recherche, l’état, le dossier sélectionné, la visibilité, les deux cases de filtrage, le tri et le regroupement. Tu retrouves ces choix à la réouverture du même panneau avec les mêmes comptes Pi et GitHub. Si le dossier n’est plus proposé ou si le sélecteur est masqué, ce filtre est ignoré. **Réinitialiser la vue** efface ces choix sans modifier les dossiers analysés. Si le stockage du navigateur est indisponible, la vue fonctionne jusqu’au rechargement.

## Dossiers analysés

**Dossiers analysés · Auto** suit le dossier de la discussion principale sur cet appareil. Le panneau visible se met à jour dès le passage dans un worktree ou au retour à la racine, sans attendre le cache. Un sous-dossier renvoie à son dépôt ; hors dépôt, aucune analyse locale automatique. Les sous-agents ne changent pas la cible. Utilise uniquement des dépôts de confiance.

**Enregistrer et analyser** fixe la sélection, même pour un seul dossier. **Par défaut** réactive le suivi. Les panneaux de discussion restés sur leur dépôt initial passent automatiquement en suivi ; un ancien enregistrement identique au dépôt initial ne peut pas être distingué du réglage par défaut. Ouvre **un seul panneau de projet** dans plusieurs discussions du projet. Chaque vue suit sa propre discussion et garde ses filtres séparément. Ouvert directement depuis le projet, le panneau utilise le dépôt du projet. Le mode **Manuel** fixe les dossiers pour tout le panneau, toutes discussions confondues.

Un panneau créé dans `~/code/repos/pi-roam-plugins/craft` ou un de ses sous-dossiers analyse uniquement la racine de `craft`. **Dans les dossiers analysés uniquement** est coché. En mode GitHub, le panneau recherche un seul dépôt sur le compte GitHub personnel : priorité au remote `origin` de ce compte, puis à un autre remote du compte. Sans remote, il essaie le nom exact du dossier. Un remote externe ne déclenche pas de recherche par nom. Sans correspondance, le dépôt reste visible localement. Si aucun dépôt local unique n’est identifiable, choisis un dossier : aucune analyse globale ne démarre automatiquement.

Les panneaux existants conservent leurs réglages. Sans réglage explicite, un ancien panneau analyse `~/code/repos` et les dépôts placés directement dans le dossier personnel nommés `dotfiles` ou `.dotfiles`, y compris les variantes comme `dotfiles-common` (suffixe séparé par `-`, `_` ou `.`). Seuls ces noms sont vérifiés pour la présence d’un fichier ou dossier `.git` : pas de parcours récursif de tout le dossier personnel.

En tant que propriétaire de Pi, ouvre **Dossiers analysés** et saisis un dossier de confiance par ligne (32 maximum, chemins absolus ou `~/…`). **Enregistrer et analyser** remplace la liste automatique pour ce panneau. **Par défaut** rétablit le suivi de la discussion, le dossier du projet ou la détection des anciens panneaux. Le panneau enregistre seulement les réglages des dossiers, jamais l’inventaire. Aucun fichier n’est déplacé ni supprimé. Le dossier personnel et ses parents sont refusés. Une racine explicite peut être cachée. Les alias et les dossiers imbriqués ne créent pas de doublons ; les clones distincts restent séparés. Utilise **Tous les dossiers** pour filtrer par emplacement.

En mode GitHub, coche **Dans les dossiers analysés uniquement** pour ne voir que les dépôts trouvés sur la machine, y compris ceux sans remote ou absents de la liste GitHub. Sur un nouveau panneau gardant son dossier initial, décoche la case pour demander l’inventaire complet du compte. La recocher relance la recherche ciblée. Dans les anciens panneaux ou avec une liste personnalisée différente, le filtre agit sur l’inventaire complet déjà chargé.

**Non détecté** signifie qu’aucun clone n’a été trouvé dans les emplacements analysés. **Absent de la liste GitHub** indique qu’un remote local vise le compte connecté mais que le dépôt ne figure pas dans son inventaire. Vérifie les renommages et les autorisations avant de conclure à une suppression.

## Interpréter le relevé

Le tri par défaut est **Nom A–Z**, sauf si un autre tri est mémorisé. Clique sur **Dépôt**, **État** ou **Fichiers locaux** pour trier, puis clique à nouveau pour inverser le sens. **État** affiche les problèmes les plus urgents en premier. **Fichiers locaux** additionne les fichiers modifiés et non suivis, du plus grand nombre au plus petit ; les valeurs inconnues restent en fin de liste. Pour un groupe, le tri utilise la priorité la plus élevée ou la somme des fichiers des clones visibles. Le menu de tri propose les six choix, même sur un petit écran. **Réinitialiser la vue** rétablit le tri A–Z.

Le badge résume l’écart prioritaire entre branches ou, si tu filtres sur un état précis, la branche qui correspond au filtre. Les changements de fichiers sont indiqués séparément. Sur un résultat individuel, le chevron affiche le chemin local, le détail par branche et les dates.

**Grouper par dépôt** est coché par défaut. Quand plusieurs clones d’un même dépôt GitHub sont visibles, une seule ligne indique combien sont à vérifier et combien ont des modifications locales. **Voir les branches** ouvre un panneau qui présente, pour chaque clone, le chemin, les fichiers modifiés et les branches analysées (branche active, `main` et `master` si présentes), avec leur état, les écarts de commits et les dates. **Masquer les branches** referme le panneau. Ces actions ne relancent pas l’analyse.

Les filtres s’appliquent avant le regroupement et les compteurs restent individuels. Les dossiers homonymes sans correspondance GitHub restent séparés. Décoche la case pour retrouver la liste à plat. Ce choix est mémorisé ; **Réinitialiser la vue** réactive le regroupement.

- En mode GitHub, l’en-tête compte les dépôts GitHub interrogés dans le périmètre choisi, y compris forks et archives accessibles à `gh`. Les cartes comptent les lignes : un même dépôt peut avoir plusieurs clones. Les cartes se recoupent : des fichiers en cours de modification ne changent pas la synchronisation des commits.
- Dans l’inventaire complet, rapprochement par URL de remote SSH ou HTTPS, pas par nom de dossier. Un clone par chemin et par dépôt personnel associé. Les autres propriétaires ne sont pas interrogés. **Hors compte** inclut les URL non reconnues.
- Comparaison par nom de branche : active (●), `main` et `master` si présentes. ↑ commits locaux en avance ; ↓ commits distants en avance. La date est celle du dernier commit local, ou distant si la branche locale est absente. Pour un dépôt non détecté, la branche par défaut est affichée.
- Les références GitHub sont lues en direct. Si les deux commits ne sont pas disponibles localement ou si le clone est superficiel, l’API Compare de GitHub est interrogée avec les deux identifiants de commit. Si l’écart reste inconnu (ex. historique divergent non publié), **Écart indéterminé** remplace les chiffres. Aucun fetch, pull, push, clone ni stockage du jeton. L’inventaire n’est pas persisté.
- Le parcours récursif s’arrête au premier `.git` par chemin. Il ignore les liens symboliques, dossiers cachés, sous-modules, `node_modules`, `vendor`, `dist`, `build`, `target` et dépôts bare. Les fichiers ignorés par Git ne sont pas comptés.

## Développement

Node 26.15.1+, SDK Pi Roam 1.10.0. Le runtime Pi installé peut fournir le SDK de développement. Avec les dépendances de développement disponibles : `npm run check`, `npm test` et `npm run test:page`. Les tests utilisent des données fictives ou des dépôts temporaires, sans accès GitHub.
