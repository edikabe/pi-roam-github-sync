import { basename } from "node:path";
import type { Line, Repo, Report, State } from "./contract.ts";
import { type Catalog, catalog, compare, type Remote, tip } from "./github.ts";
import { type Clone, distance, inspectLocal } from "./local.ts";

import { discoverRoots } from "./roots.ts";
export function direction(ahead: number, behind: number): State {
	return ahead ? (behind ? "diverged" : "ahead") : behind ? "behind" : "sync";
}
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
export async function inventory(roots: string[] = []): Promise<Report> {
	const [account, local] = await Promise.all([catalog(), discoverRoots(roots)]);
	const errors: Repo[] = local.failed.map((path) => ({ path, name: basename(path), status: "error", branches: [] }));
	const clones: Clone[] = [];
	const remaining = local.paths.values();
	async function worker() {
		for (const path of remaining) {
			try {
				clones.push(await inspectLocal(path));
			} catch {
				errors.push({ path, name: basename(path), status: "error", branches: [] });
			}
		}
	}
	await Promise.all(Array.from({ length: 4 }, worker));
	const rows = [...(await combine(account, clones)), ...errors];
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
