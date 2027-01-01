# Git Sync roadmap

## Released versions

- [0.4.0](https://github.com/edikabe/pi-roam-git-sync/releases/tag/v0.4.0) (2027-01-01) — Offline Git, optional GitHub, session-aware panels, linked branches and worktrees, and Switchboard access.
- [0.1.0](https://github.com/edikabe/pi-roam-git-sync/releases/tag/v0.1.0) (2026-12-29) — Read-only personal inventory, multi-folder clone discovery and a bilingual dashboard.

## First release scope — 0.1.0

- [x] [#1](https://github.com/edikabe/pi-roam-git-sync/issues/1) Personal GitHub inventory via `gh`, matched by remote URL.
- [x] [#2](https://github.com/edikabe/pi-roam-git-sync/issues/2) Read-only comparison of active, main and master branches; separate local file counts.
- [x] [#3](https://github.com/edikabe/pi-roam-git-sync/issues/3) English and French dashboard, status badges, filters, priority sorting and expandable details.
- [x] Keep pane state and reuse successful checks for two minutes. Manual refresh bypasses the cache.
- [x] [#5](https://github.com/edikabe/pi-roam-git-sync/issues/5) Multiple scan folders per panel, automatic dotfiles discovery, deduplication and folder filtering. Describe missing matches as “Not detected”.
- [x] Optional “In scanned folders only” filter for confirmed local repositories across all roots.
- [x] Manual validation of multiple roots and the scanned-only filter.

## Validated locally — 0.2.0 (included in 0.4.0, not published separately)

- [x] Group filtered results by GitHub repository, keeping each clone’s path and status.
- [x] Enable grouping by default, respect a saved flat view and reveal all visible clones’ inspected branches in one panel.
- [x] [#7](https://github.com/edikabe/pi-roam-git-sync/issues/7) Remember filters, search, sort order and grouping locally per person, panel and GitHub account. Restore the view on startup.
- [x] Manual validation by Julien: default grouping, branch panel and restoration of saved filters.
- [x] Sort the dashboard by repository (A–Z by default), status or local file count in either direction. Remember the choice in grouped and flat views.
- [x] Enlarge and align the search, filters and sort controls. Keep the three checkboxes together and support narrow dashboard panes.
- [x] Julien validated sorting and the new controls alongside the other 0.2.0 features on `afb94d0`.

## Validated locally — 0.3.0 (included in 0.4.0, not published separately)

- [x] Scope new panels to their working repository, query only its personal GitHub match and enable the scanned-only filter.
- [x] Resolve direct project panels from local project defaults and retry empty trial panels.
- [x] Julien validated repository defaults and switching back to account view on `e633e7c`.

## Released scope — 0.4.0 · Git Sync

- [x] Start a separate plugin identity (`edikabe.git-sync`) without importing or deleting GitHub Sync panels or browser preferences.
- [x] Start with offline Git and keep the GitHub account optional (adapted from `7315670`).
- [x] Compact toolbar, counters and aligned expandable repository details.
- [x] Offer an optional Switchboard card request for recognized plugins in a session.
- [x] Expand from the whole summary row and visually separate branch details.
- [x] List registered worktrees and show Switchboard on plugin summaries, including linked checkouts.
- [x] Split branches and worktrees into linked tabs, dock Switchboard, and identify stale registrations without deletion.
- [x] Julien validated worktree details, the collapsed Switchboard action and the combined dashboard on `fdba1ed`.
- [x] Validate the compact local dashboard and Switchboard request on `5bf4236`.
- [x] Follow the main conversation’s checkout in both session panels and a single shared project panel, preserving manual folders and isolating simultaneous views (validated on `d54f9b1`).

## Proposed 0.5.0 — Remote tracking

- [ ] [#6](https://github.com/edikabe/pi-roam-git-sync/issues/6) Extend comparisons to all local branches with configured upstreams, beyond the active branch, `main` and `master`.
- [ ] Show multiple remotes and distinguish locally known state from any future explicit network refresh. Leave Git transport credentials to Git.

## Proposed 0.6.0 — Optional hosting integrations

- [ ] Support simultaneous accounts and instances. Match by instance and full repository path, not display name. Isolate credentials, cached results and failures per account and instance.
- [ ] GitHub: retain personal inventory and remote matching through the common integration interface.
- [ ] Gitea: discover accessible repositories on configured instances, including self-hosted servers.
- [ ] GitLab: support GitLab.com and self-managed instances, including nested groups.
- [ ] Verify that two hosts serving the same repository path stay distinct and that an unavailable host does not block the others.

## Unscheduled ideas

- [ ] [#9](https://github.com/edikabe/pi-roam-git-sync/issues/9) Open a clone in Finder or Pi Roam.
- [ ] [#7](https://github.com/edikabe/pi-roam-git-sync/issues/7) Favorites (remaining scope).

- [#4](https://github.com/edikabe/pi-roam-git-sync/issues/4) Organization repositories, [#8](https://github.com/edikabe/pi-roam-git-sync/issues/8) optional background refresh.
- Outside the read-only scope: [#10](https://github.com/edikabe/pi-roam-git-sync/issues/10) clone, [#11](https://github.com/edikabe/pi-roam-git-sync/issues/11) explicit fetch, [#12](https://github.com/edikabe/pi-roam-git-sync/issues/12) guarded pull and push.

## Non-regression checklist

Use this checklist for every milestone. Record results in the change review, not here. Run `npm run check`, `npm test` and `npm run test:page` before manual validation. Add a regression test for each changed behavior.

- **Inventory:** scan multiple roots, including dotfiles, without duplicating paths. Keep distinct clones. A project panel starts focused on its checkout and can expand to the full GitHub account, including repositories not detected locally.
- **Grouping:** group by repository by default. Filter before counting clones. Toggle to a flat list and back without rescanning. Expand a group to inspect each visible clone’s path, local changes, active branch, `main` and `master` when present, commit differences and dates.
- **Controls:** keep all three checkboxes together with clickable labels: “In scanned folders only”, “Hide archived repositories” and “Group by repository”. Verify keyboard access and narrow panes in English and French.
- **Search and sort:** combine text search with status, visibility and folder filters. Sort both views by repository, status or local file count in either direction. Missing host metadata must not hide local repositories by default.
- **Preferences:** reopen the panel and verify the saved search, filters, sort and grouping, including an explicit flat view. Keep preferences separate by person, panel and account. Reset without changing scan roots or rescanning.
- **Refresh:** preserve the view across tab and language changes. A language switch must not rescan. Reuse successful results for two minutes; manual refresh bypasses the cache. Neither action may fetch or write to a repository.
