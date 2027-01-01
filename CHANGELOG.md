# Changelog / Historique

## [0.4.0] - 2027-01-01

- **EN:** Git Sync uses a separate Pi plugin ID (`edikabe.git-sync`). Create a new panel. GitHub Sync data stays under the old ID.
- **FR :** Git Sync utilise un identifiant Pi distinct (`edikabe.git-sync`). Crée un nouveau panneau. Les données de GitHub Sync restent associées à l’ancien identifiant.

- **EN:** Inspect registered worktrees and request a Switchboard card from the repository summary, including from linked checkouts.
- **FR :** Consultation des worktrees et demande de carte Switchboard depuis le résumé du dépôt, y compris depuis une copie liée.

- **EN:** Navigate between branches and worktrees in separate tabs. Review stale registrations without deletion.
- **FR :** Navigation entre branches et worktrees dans deux onglets. Vérification des références obsolètes sans suppression.

- **EN:** Start in Local Git without a hosting account or GitHub CLI. Compare branches with locally stored upstream refs without fetching. Switch to the optional GitHub account view for live comparisons and repositories not detected locally.
- **FR :** Démarre en Git local sans compte de forge ni GitHub CLI. Compare les branches aux références de suivi locales sans fetch. La vue facultative Compte GitHub permet les comparaisons en direct et affiche les dépôts non détectés localement.

- **EN:** A single project panel can follow each session’s local checkout independently. Save folders to pin them or use defaults to resume following.
- **FR :** Un même panneau de projet suit indépendamment le dépôt local de chaque discussion. Enregistre les dossiers pour les fixer ou réactive le suivi avec « Par défaut ».

- **EN:** Group filtered clones by GitHub repository by default. Show each clone’s inspected branches, commit differences, dates and local changes in a single expandable panel.
- **FR :** Regroupement par dépôt GitHub activé par défaut. Un panneau dépliable affiche les branches analysées, les écarts de commits, les dates et les modifications locales de chaque clone.

- **EN:** Restore filters, search text, sort order and grouping from browser storage for each person, panel and GitHub account. Reset the view without rescanning.
- **FR :** Restauration des filtres, de la recherche, du tri et du regroupement depuis le navigateur, par personne, panneau et compte GitHub. Réinitialisation de la vue sans nouvelle analyse.

- **EN:** Sort the results by repository name (A–Z by default), status priority or local file count in either direction, including grouped results.
- **FR :** Tri des résultats par dépôt (A–Z par défaut), priorité de l’état ou nombre de fichiers locaux, dans les deux sens, y compris pour les groupes.

- **EN:** Larger, aligned search, filter and sort controls. The three display options now sit together with full clickable labels and stack in narrow panes.
- **FR :** Recherche, filtres et tri agrandis et alignés. Les trois options d’affichage sont réunies, avec des libellés entièrement cliquables. Elles s’empilent dans les volets étroits.

## [0.1.0] - 2026-12-29

- **EN:** Read-only personal dashboard: clone matching, active branch and main/master comparison, local changes, filters and manual refresh.
- **FR :** Tableau de bord personnel en lecture seule : rapprochement des clones, comparaison de la branche active et de main/master, modifications locales, filtres et actualisation manuelle.

- **EN:** Filter the dashboard and counters to repositories found in scanned folders without a new scan.
- **FR :** Une case limite la liste et les compteurs aux dépôts trouvés dans les dossiers analysés, sans relancer l’analyse.

- **EN:** Select multiple scan folders per panel. Include top-level dotfiles repositories by default, avoid duplicate clones, filter by folder and distinguish missing local matches from remotes absent on GitHub.
- **FR :** Plusieurs dossiers par panneau avec détection des dépôts de dotfiles par défaut, dédoublonnage, filtre par dossier et distinction entre clone non détecté et dépôt absent de la liste GitHub.

- **EN:** Status badges, priority sorting and expandable branch details. Local changes remain visible independently of commit status.
- **FR :** Badges d’état, tri par priorité et détail des branches dépliable. Les changements locaux restent visibles indépendamment de la synchronisation des commits.

- **EN:** Switching panes keeps the search and filters. A two-minute in-memory cache avoids repeated Git and GitHub scans. Refresh bypasses it.
- **FR :** Les changements d’onglet conservent la recherche et les filtres. Un cache de deux minutes en mémoire évite les relevés Git et GitHub répétés. Actualiser ignore ce cache.

- **EN:** The dashboard now follows Pi Roam’s language in English and French, including status labels, filters, accessibility labels, counts, dates and errors. Switching languages keeps filters and the current inventory. Documentation is available in both languages.
- **FR :** Le tableau de bord suit désormais la langue de Pi Roam en anglais et en français : états, filtres, libellés d’accessibilité, compteurs, dates et erreurs. Le changement de langue conserve les filtres et l’inventaire en cours. La documentation est disponible dans les deux langues.
