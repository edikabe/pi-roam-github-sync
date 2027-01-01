import type { Repo, State } from "./contract.ts";

// A clean active branch must not mask a problem on main/master. Ties keep the active branch first.
const priority: Record<State, number> = {
	error: 0,
	noUpstream: 5,
	lostUpstream: 2,
	unmatched: 0,
	diverged: 1,
	unknown: 2,
	detached: 2,
	behind: 3,
	ahead: 4,
	unpublished: 5,
	missing: 5,
	empty: 5,
	sync: 7,
	local: 8,
	external: 9,
	cloud: 10,
};
export const dirty = (row: Repo) => !!(row.modified || row.untracked);
export function summary(row: Repo, filter = "") {
	const branch =
		row.branches.find((b) => b.state === filter) ??
		row.branches.toSorted((a, b) => priority[a.state] - priority[b.state])[0];
	const state = row.status ?? branch?.state ?? "unknown";
	const rank = dirty(row) ? Math.min(priority[state], 6) : priority[state];
	return { state, branch, rank };
}
export function matches(r: Repo, key: string): boolean {
	switch (key) {
		case "":
			return true;
		case "local":
			return !!r.noRemote || r.status === "local";
		case "clone":
			return !!r.path && (r.private !== undefined || r.noRemote !== undefined);
		case "dirty":
			return dirty(r);
		case "sync":
			return summary(r).state === "sync";
		case "attention":
			return r.status === "error" || r.status === "unmatched" || (!r.status && !matches(r, "sync"));
		default:
			return r.status === key || r.branches.some((b) => b.state === key);
	}
}

export function parseFolders(value: string) {
	return [
		...new Set(
			value
				.split(/\r?\n/)
				.map((line) => line.trim())
				.filter(Boolean),
		),
	];
}
export function inRoot(path: string | undefined, root: string) {
	return !root || path === root || !!path?.startsWith(`${root}/`);
}

// A failed scan can also have a path, but it does not confirm a local repository.
export function inScannedFolders(row: Repo, roots: readonly string[]): boolean {
	return !!row.path && row.status !== "error" && roots.some((root) => inRoot(row.path, root));
}

// A report covers one account. Local group numbers identify equal origins; the rest
// may just share a folder name. First occurrence preserves the current sort order.
export function groupByRepository(rows: readonly Repo[]): Repo[][] {
	return [
		...Map.groupBy(
			rows,
			(row) => row.group ?? (row.private !== undefined && row.path ? row.name.toLowerCase() : row),
		).values(),
	];
}

export function cloneCounts(rows: readonly Repo[]) {
	return {
		attention: rows.filter((row) => matches(row, "attention")).length,
		changed: rows.filter(dirty).length,
	};
}
