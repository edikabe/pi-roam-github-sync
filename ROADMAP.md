# Git Sync roadmap

## Released versions

- [0.1.0](https://github.com/edikabe/pi-roam-github-sync/releases/tag/v0.1.0) (2026-12-29) — Read-only personal inventory, multi-folder clone discovery and a bilingual dashboard.

## First release scope — 0.1.0

- [x] [#1](https://github.com/edikabe/pi-roam-github-sync/issues/1) Personal GitHub inventory via `gh`, matched by remote URL.
- [x] [#2](https://github.com/edikabe/pi-roam-github-sync/issues/2) Read-only comparison of active, main and master branches; separate local file counts.
- [x] [#3](https://github.com/edikabe/pi-roam-github-sync/issues/3) English and French dashboard, status badges, filters, priority sorting and expandable details.
- [x] Keep pane state and reuse successful checks for two minutes. Manual refresh bypasses the cache.
- [x] [#5](https://github.com/edikabe/pi-roam-github-sync/issues/5) Multiple scan folders per panel, automatic dotfiles discovery, deduplication and folder filtering. Describe missing matches as “Not detected”.
- [x] Optional “In scanned folders only” filter for confirmed local repositories across all roots.
- [x] Manual validation of multiple roots and the scanned-only filter.

## In progress — 0.2.0

- [x] Group filtered results by GitHub repository, keeping each clone’s path and status.
- [x] Enable grouping by default, respect a saved flat view and reveal all visible clones’ inspected branches in one panel.
- [x] [#7](https://github.com/edikabe/pi-roam-github-sync/issues/7) Remember filters, search, sort order and grouping locally per person, panel and GitHub account. Restore the view on startup.
- [x] Manual validation by Julien: default grouping, branch panel and restoration of saved filters.
- [x] Sort the dashboard by repository (A–Z by default), status or local file count in either direction. Remember the choice in grouped and flat views.
- [x] Enlarge and align the search, filters and sort controls. Keep the three checkboxes together and support narrow dashboard panes.
- [ ] Manual validation by Julien of sorting and the new controls alongside the other 0.2.0 features.

## Other candidates for 0.2.0 (suggestions)

- [ ] [#9](https://github.com/edikabe/pi-roam-github-sync/issues/9) Open a clone in Finder or Pi Roam.
- [ ] [#7](https://github.com/edikabe/pi-roam-github-sync/issues/7) Favorites (remaining scope).

## In progress — 0.3.0

- [x] Scope new panels to their working repository, query only its personal GitHub match and enable the scanned-only filter.
- [x] Resolve direct project panels from local project defaults and retry empty trial panels.
- [ ] Manual validation of repository defaults and switching back to account view.

## In progress — 0.4.0 · Git Sync

- [x] Start a separate plugin identity (`edikabe.git-sync`) without importing or deleting GitHub Sync panels or browser preferences.
- [x] Start with offline Git and keep the GitHub account optional (adapted from `7315670`).
- [x] Compact toolbar, counters and aligned expandable repository details.
- [x] Offer an optional Switchboard card request for recognized plugins in a session.
- [x] Expand from the whole summary row and visually separate branch details.
- [x] List registered worktrees and show Switchboard on plugin summaries, including linked checkouts.
- [x] Split branches and worktrees into linked tabs, dock Switchboard, and identify stale registrations without deletion.
- [ ] Validate worktree details and the collapsed Switchboard action with Julien.
- [x] Validate the compact local dashboard and Switchboard request on `5bf4236`.
- [x] Follow the main conversation’s checkout in both session panels and a single shared project panel, preserving manual folders and isolating simultaneous views (validated on `d54f9b1`).

## Unscheduled ideas

- [#4](https://github.com/edikabe/pi-roam-github-sync/issues/4) Organization repositories, [#6](https://github.com/edikabe/pi-roam-github-sync/issues/6) all branches, [#8](https://github.com/edikabe/pi-roam-github-sync/issues/8) optional background refresh.
- Outside the read-only scope: [#10](https://github.com/edikabe/pi-roam-github-sync/issues/10) clone, [#11](https://github.com/edikabe/pi-roam-github-sync/issues/11) explicit fetch, [#12](https://github.com/edikabe/pi-roam-github-sync/issues/12) guarded pull and push.
