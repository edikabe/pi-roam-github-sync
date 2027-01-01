import { basename } from "node:path";
import type { Line, Repo } from "./contract.ts";

import { type Clone, direction, distance, git } from "./local.ts";

async function branch(clone: Clone, name: string): Promise<Line> {
	const head = clone.heads.get(name);
	const base = { name, active: name === clone.active, date: head?.date };
	if (!head) return clone.unborn ? { ...base, state: "empty" } : { ...base, name: "HEAD", state: "detached" };
	if (!head.upstream) return { ...base, state: "noUpstream" };
	try {
		const oid = (await git(clone.path, "rev-parse", "--verify", "--quiet", "--end-of-options", head.upstream)).trim();
		if (oid === head.sha) return { ...base, state: "sync" };
		const counts = await distance(clone.path, head.sha, oid);
		return { ...base, ...counts, state: direction(counts.ahead, counts.behind) };
	} catch (error) {
		return {
			...base,
			state: error instanceof Error && "code" in error && error.code === 1 ? "lostUpstream" : "unknown",
		};
	}
}

export async function localRow(clone: Clone, groups: Map<string, number>): Promise<Repo> {
	const { identity, path, active, modified, untracked } = clone;
	if (identity && !groups.has(identity)) groups.set(identity, groups.size);
	const names = new Set([active]);
	for (const name of ["main", "master"]) if (clone.heads.has(name)) names.add(name);
	return {
		name: basename(path),
		path,
		modified,
		untracked,
		noRemote: clone.urls.length === 0,
		group: identity ? groups.get(identity) : undefined,
		branches: await Promise.all([...names].map((name) => branch(clone, name))),
	};
}
