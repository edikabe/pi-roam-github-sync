import { basename } from "node:path";
import type { Line, Repo, Report, State } from "./contract.ts";
import { activeLogin, type Catalog, catalog, compare, personalRepository, type Remote, tip } from "./github.ts";
import { type Clone, direction, distance, inspectLocal } from "./local.ts";

import { localRow } from "./offline.ts";
import { discoverRoots, repositoryRoot } from "./roots.ts";

import { listWorktrees } from "./worktrees.ts";

export { direction } from "./local.ts";

async function branch(login: string, repo: Remote, clone: Clone, name: string): Promise<Line> {
	const active = name === clone.active;
	const head = clone.heads.get(name);
	const base = { name, active, date: head?.date };
	if (name === "(detached)" && !head) return { ...base, name: "HEAD", state: "detached" };
	try {
		const ref = await tip(login, repo, name);
		if (!head) return { ...base, date: ref?.target.committedDate, state: ref ? "missing" : "empty" };
		if (!ref) return { ...base, state: "unpublished" };
		const remote = ref.target.oid;
		if (remote === head.sha) return { ...base, state: "sync" };
		// Prefer the local graph. A fresh GitHub commit may not be in the local object database.
		const counts = await distance(clone.path, head.sha, remote).catch(() =>
			compare(login, repo.name, head.sha, remote),
		);
		return { ...base, ...counts, state: direction(counts.ahead, counts.behind) };
	} catch {
		return { ...base, state: "unknown" };
	}
}
function meta(repo: Remote) {
	return { name: repo.name, private: repo.isPrivate, archived: repo.isArchived };
}
export async function combine({ login, repos }: Catalog, clones: Clone[]): Promise<Repo[]> {
	const index = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
	const matched = new Set<Remote>();
	const rows: Repo[] = [];
	for (const clone of clones) {
		const { path, modified, untracked, active, heads } = clone;
		const base = { path, modified, untracked };
		const personal = clone.urls.filter((url) => url?.owner === login.toLowerCase());
		const targets = new Set(personal.flatMap((url) => index.get(url!.name) ?? []));
		if (!targets.size) {
			const status: State = !clone.urls.length ? "local" : personal.length ? "unmatched" : "external";
			rows.push({
				...base,
				name: basename(path),
				status,
				branches: [{ name: active, active: true, state: status, date: heads.get(active)?.date }],
			});
		}
		for (const repo of targets) {
			matched.add(repo);
			const names = new Set([active]);
			for (const name of ["main", "master"] as const) if (heads.has(name) || repo[name]) names.add(name);
			const branches = await Promise.all([...names].map((name) => branch(login, repo, clone, name)));
			rows.push({ ...meta(repo), ...base, branches });
		}
	}
	for (const repo of repos) {
		if (matched.has(repo)) continue;
		const ref = repo.defaultBranchRef;
		rows.push({
			...meta(repo),
			status: "cloud",
			branches: ref ? [{ name: ref.name, active: false, state: "cloud", date: ref.target.committedDate }] : [],
		});
	}
	return rows;
}
export async function focusedCatalog(
	clone: Clone | undefined,
	login: string,
	lookup = personalRepository,
): Promise<Catalog> {
	const empty = { login, repos: [] };
	if (!clone) return empty;
	const personal = clone.urls.find((url) => url?.owner === login.toLowerCase());
	// A foreign remote is evidence against guessing a namesake on the personal account.
	if (!personal && clone.urls.length) return empty;
	const name = personal?.name ?? basename(clone.path);
	if (!/^[a-z0-9_.-]{1,100}$/i.test(name)) return empty;
	const repo = await lookup(name, login);
	if (!repo) return empty;

	return { login, repos: [repo] };
}
// undefined: legacy or custom folder discovery. Both focused views keep the exact local checkout.
export async function inventory(roots: string[] = [], limited?: boolean, offline = false): Promise<Report> {
	const local =
		limited !== undefined
			? {
					roots,
					skipped: 0,
					...(roots.length === 1 && (await repositoryRoot(roots[0])) === roots[0]
						? { paths: roots, failed: [] }
						: { paths: [], failed: roots }),
				}
			: await discoverRoots(roots);
	const errors: Repo[] = local.failed.map((path) => ({ path, name: basename(path), status: "error", branches: [] }));
	const clones: Clone[] = [];
	const trees = new Map<string, Pick<Repo, "worktrees" | "localHeads">>();
	const identities = new Map<string, number>();
	const rowsOffline: Repo[] = [];
	const remaining = local.paths.values();
	async function worker() {
		for (const path of remaining) {
			try {
				const clone = await inspectLocal(path);
				const worktrees = await listWorktrees(path, clone).catch(() => []);
				// Include every local branch for navigation, without changing summary priority or asking GitHub for more comparisons.
				const localHeads = Array.from(clone.heads, ([name, { date, sha }]) => ({ name, date, sha }));
				if (offline) rowsOffline.push({ ...(await localRow(clone, identities)), worktrees, localHeads });
				else {
					clones.push(clone);
					trees.set(path, { worktrees, localHeads });
				}
			} catch {
				errors.push({ path, name: basename(path), status: "error", branches: [] });
			}
		}
	}
	await Promise.all(Array.from({ length: 4 }, worker));
	if (offline) {
		const rows = [...rowsOffline, ...errors];
		rows.sort((a, b) => a.path?.localeCompare(b.path ?? "") ?? 0);
		return {
			login: "",
			roots: local.roots,
			time: Date.now(),
			total: rowsOffline.length,
			skipped: local.skipped + errors.length,
			rows,
		};
	}
	const account = limited ? await focusedCatalog(clones[0], await activeLogin()) : await catalog();
	const match = account.repos[0];
	if (limited && match)
		clones[0] = { ...clones[0], urls: [{ owner: account.login.toLowerCase(), name: match.name.toLowerCase() }] };
	const rows = await combine(account, clones);
	for (const row of rows) if (row.path) Object.assign(row, trees.get(row.path));
	rows.push(...errors);
	rows.sort((a, b) => a.name.localeCompare(b.name) || (a.path ?? "").localeCompare(b.path ?? ""));
	return {
		login: account.login,
		roots: local.roots,
		time: Date.now(),
		total: account.repos.length,
		skipped: local.skipped + errors.length,
		rows,
	};
}
