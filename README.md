# Git Sync

**English** · [Français](README.fr.md)

[Roadmap](https://github.com/edikabe/pi-roam-github-sync/blob/main/ROADMAP.md)

`edikabe.git-sync` — a read-only personal dashboard by Edikabe. Repository: `edikabe/pi-roam-github-sync`.

**Moving from GitHub Sync 0.1.0?** Git Sync 0.4.0 uses a new plugin ID (`edikabe.git-sync`). Create a new Git Sync panel and reselect any custom scan folders. Panels and filters under `edikabe.github-sync` are neither imported nor deleted.

## Language

The dashboard follows your Pi Roam language setting or, if none is set, your device language. It supports English and French, with English as the fallback. Dates, numbers, statuses and errors follow that preference. Switching languages keeps your filters and does not trigger a new scan. Account, repository and branch names and local paths stay unchanged.

## Installation and use

1. On the Pi machine, install a recent Git (with `--no-lazy-fetch`) only. For the optional **GitHub account** view, also install GitHub CLI (with `gh api --paginate --slurp`). Check `gh auth status` for github.com and read access to private repositories. Use only trusted repositories in all scan folders: Git can run their local filters.
2. In Pi Roam → Plugins → Add plugin, enter `git:github.com/edikabe/pi-roam-github-sync`. For local development, use the plugin folder instead. Do not install both sources. Ask “Create a Git Sync dashboard.” Only a human Pi owner with the panel’s permissions can inspect the account. Creation locates the Git root without querying GitHub.
3. Open the dashboard, click a counter or filter by status, visibility, name, path or branch. Switching tabs in the same pane keeps the search and filters. The last successful inventory is reused in memory for two minutes, even across windows. After that, returning to the panel checks again. **Refresh** bypasses the cache immediately, for example after switching `gh` accounts. There is no background job.

Use the compact toolbar to change source, edit folders or refresh. Click anywhere on a summary row to show or hide branches, or use its disclosure button with the keyboard. GitHub links open separately. The status names a branch only when it differs from the one already shown.

Use **Branches** and **Worktrees** to switch views. Click a linked path or branch to highlight its counterpart. Expand a folder name for its full path. The branch list includes all local heads; a dash means no comparison was requested. Switchboard sits beside the disclosure arrow (⇄ in narrow panels). Missing folders marked prunable by Git offer a read-only cleanup preview command. Detached HEAD is not a stale registration.

Expand a repository to see its **Worktrees**: the primary checkout and verified linked checkouts, even outside the scan folders. Only use repositories whose worktrees you trust: Git reads their local status too. Each entry shows its path, branch or detached HEAD, commit and modified or untracked files. Badges reflect branch conventions, not deployments: TEST for `integration`, PROD for `main` or `master`, DEV for other branches. Dashboard totals still count scanned clones.

**Open in Switchboard** appears on the collapsed summary for a plugin recognized at its configured path or via a linked checkout of that primary folder. Disabled buttons explain why the request is unavailable. Review and confirm the request to the session agent (one agent turn). Only the plugin ID is included, not the path. The agent needs access to the Switchboard tool. Choose any version change separately in its card.

## Local Git or GitHub account

The panel opens in **Local Git** without calling `gh`. It counts local checkouts, including repositories with no remote. The active branch, `main` and `master` are compared against their configured upstream refs **as stored locally**. These refs may be stale. Refresh never fetches. No upstream, a missing upstream ref, detached HEAD and a branch without commits are distinct from being in sync.

Grouping uses `origin` or the sole remote, matching equivalent GitHub URLs or identical supported network URLs. The same folder name alone never groups checkouts. Local scans are restricted to scanned folders; archive and visibility controls require GitHub. Select **GitHub account** for live information and **Local Git** to return. Filters are separate. A failed account lookup leaves the local results visible.

## Remembered view

Below the search field and filters, click anywhere on **In scanned folders only**, **Hide archived repositories** or **Group by repository** to toggle that option. In a narrow pane the options stack, and the sort menu stays next to the results count or just below it.

Git Sync saves your search text, status, folder filter, visibility, both filter checkboxes, sort order and grouping in this browser. It restores them when you reopen the same panel with the same Pi user and GitHub account. A folder filter is ignored if the folder is no longer available or the selector is hidden. **Reset view** clears these choices without changing scan folders. If browser storage is unavailable, the view still works until you reload.

## Scan folders

**Scan folders · Auto** follows the main conversation’s working folder on this device. Switching to a worktree or back updates the visible panel without waiting for the cache. A subfolder resolves to its checkout; outside Git there is no automatic local scan. Subagents do not redirect the panel. Use trusted checkouts only.

**Save and scan** pins your selection, even a single folder. **Use defaults** resumes following. Existing session panels still set to their initial checkout start following automatically; earlier saves identical to that initial checkout are indistinguishable from the default. You can open **one project panel** in several sessions under that project. Each view follows its own conversation and remembers its filters separately. Opening the panel directly from the project uses the project checkout. **Manual** scan folders apply to the entire panel, across sessions.

A panel created in `~/code/repos/pi-roam-plugins/craft` or a subfolder scans only the root of `craft`. **In scanned folders only** starts checked. In GitHub mode the panel looks up just one repository on your personal GitHub account: your `origin` remote first, then another remote owned by you. With no remote, it tries the exact folder name. A foreign remote prevents name guessing. Unmatched repositories remain visible locally. If no single local checkout can be identified, choose a folder; no broad scan starts automatically.

Existing panels keep their settings. Without explicit settings, a legacy panel scans `~/code/repos` and direct child repositories of your home directory named `dotfiles` or `.dotfiles`, including variants such as `dotfiles-common` (suffixes separated by `-`, `_` or `.`). It checks only these names for a `.git` file or directory; it does not walk your whole home directory.

Open **Scan folders** as the Pi owner. Enter one trusted folder per line (up to 32, absolute paths or `~/…`). **Save and scan** replaces the automatic list for this panel; **Use defaults** restores session tracking, the project folder or legacy discovery. The panel stores only the folder settings, never the inventory. No files are moved or deleted. Home and its parent directories are rejected. Explicit roots may be hidden. Root aliases and overlapping trees are deduplicated; distinct clones remain separate. Use **All folders** to filter by location.

In GitHub mode, select **In scanned folders only** to show repositories found locally, including those without a remote or absent from the GitHub inventory. On a new panel with its original folder, clear the checkbox to request the full account inventory. Check it again to return to a targeted lookup. Legacy panels and other custom folder lists filter the already loaded full inventory.

**Not detected** means no matching clone was found in the scanned locations. **Not listed by GitHub** means a local remote points at the signed-in user but is missing from their GitHub inventory. Check for renamed repositories and token permissions before assuming deletion.

## Reading the dashboard

Results start in **Name A–Z** order unless you have a saved sort. Click **Repository**, **Status** or **Local files** to sort; click again to reverse. **Status** puts the most urgent issue first. **Local files** counts modified and untracked files, most first; unknown counts stay last. Groups use the highest priority and the sum of files across visible clones. The sort menu offers all six orders, even on narrow screens. **Reset view** restores A–Z.

Each badge shows the highest-priority branch status or the matching branch when you filter by a specific status. Local file changes are shown separately. Use the chevron on an individual result to see its local path, branches and commit dates.

**Group by repository** is on by default. Each GitHub repository with multiple visible clones has one row showing how many need review and how many have local changes. **Show branches** opens a single panel with each clone’s path, local file changes and inspected branches (active, `main` and `master` when present), including status, commit differences and dates. **Hide branches** closes it. Neither action runs a scan.

Filters apply first; counters still count individual results. Unmatched folders with the same name stay separate. Turn grouping off for a flat list. This choice is remembered; **Reset view** turns grouping back on.

- In GitHub mode, the header counts GitHub repositories in the selected scope, including forks and archived repositories visible to `gh`. Cards count rows: one repository can have several clones. Categories overlap because uncommitted changes do not affect commit synchronization.
- The full inventory matches SSH or HTTPS remote URLs, not directory names. It shows one clone per path and matching personal repository. It does not query other owners. **Outside this account** includes unrecognized URLs.
- In GitHub mode, branches are compared by name: the active branch (●), `main` and `master` when present. ↑ counts commits ahead locally; ↓ counts commits ahead on GitHub. Dates refer to the latest local commit, or the remote commit if the local branch is absent. Undetected repositories show their default branch.
- GitHub refs are read live. If either commit is missing locally or the clone is shallow, the dashboard queries GitHub’s Compare API with both commit IDs. If the difference remains unknown (e.g. unpublished divergent history), **Difference unknown** replaces the counts. No fetch, pull, push, clone or token storage. The inventory is not persisted.
- The recursive scan stops at the first `.git` on each path. It skips symbolic links, hidden directories, submodules, `node_modules`, `vendor`, `dist`, `build`, `target` and bare repositories. Git-ignored files do not count.

## Development

Node 26.15.1+, Pi Roam SDK 1.10.0. The development SDK can be provided by the installed Pi runtime. With development dependencies in place, run `npm run check`, `npm test` and `npm run test:page`. Tests use fixtures or temporary repositories, without contacting GitHub.
