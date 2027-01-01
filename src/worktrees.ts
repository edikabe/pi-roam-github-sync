import { lstat, readFile, realpath } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { git, readStatus } from "./local.ts";

export type Worktree = {
	path: string;
	branch?: string;
	sha?: string;
	modified?: number;
	untracked?: number;
	main: boolean;
	locked?: boolean;
	prunable?: boolean;
};

// A stale registration can now point at another clone or a subfolder of a checkout.
// Check the marker before running Git there, then verify Git's effective root and common directory.
async function verified({ path, main }: Worktree, common: string) {
	if ((await realpath(path)) !== path) return false;
	const marker = join(path, ".git");
	const info = await lstat(marker);
	if (main) {
		if (!info.isDirectory() || marker !== common) return false;
	} else {
		if (!info.isFile() || info.size > 8192) return false;
		const pointer = (await readFile(marker, "utf8")).replace(/\r?\n$/, "");
		if (!pointer.startsWith("gitdir: ")) return false;
		const admin = resolve(path, pointer.slice(8));
		if (dirname(admin) !== join(common, "worktrees") || (await realpath(admin)) !== admin) return false;
		const backlink = join(admin, "gitdir");
		const file = await lstat(backlink);
		if (!file.isFile() || file.size > 8192) return false;
		if (resolve(admin, (await readFile(backlink, "utf8")).replace(/\r?\n$/, "")) !== marker) return false;
	}
	const roots = await git(path, "rev-parse", "--path-format=absolute", "--git-common-dir", "--show-toplevel");
	return roots === `${common}\n${path}\n`;
}

function parseList(raw: string) {
	const trees: Worktree[] = [];
	for (const [index, record] of raw.split("\0\0").entries()) {
		const [header, ...fields] = record.split("\0");
		if (!header.startsWith("worktree ") || fields.includes("bare")) continue;
		const tree: Worktree = { path: header.slice(9), main: index === 0 };
		for (const field of fields) {
			if (/^locked( |$)/.test(field)) tree.locked = true;
			if (/^prunable( |$)/.test(field)) tree.prunable = true;
			if (field.startsWith("branch refs/heads/")) tree.branch = field.slice("branch refs/heads/".length);
			if (field.startsWith("HEAD ") && !/^HEAD 0+$/.test(field)) tree.sha = field.slice(5);
		}
		trees.push(tree);
	}
	return trees;
}

export async function listWorktrees(
	path: string,
	known?: { modified: number; untracked: number },
): Promise<Worktree[]> {
	const root = await realpath(path);
	const common = (await git(root, "rev-parse", "--path-format=absolute", "--git-common-dir")).replace(/\n$/, "");
	const trees = parseList(await git(root, "worktree", "list", "--porcelain", "-z"));
	const current = trees.find((tree) => tree.path === root);
	if (!current || current.prunable || !(await verified(current, common))) return [];
	const result: Worktree[] = [];
	for (const tree of trees) {
		// Only report a missing registration when Git agrees and the directory is actually absent.
		if (tree.prunable) {
			if (
				!tree.main &&
				!tree.locked &&
				(await lstat(tree.path).then(
					() => false,
					(err) => err.code === "ENOENT",
				))
			)
				result.push(tree);
			continue;
		}
		if (tree !== current && !(await verified(tree, common).catch(() => false))) continue;
		const status = tree === current && known ? known : await readStatus(tree.path).catch(() => undefined);
		if (status) {
			tree.modified = status.modified;
			tree.untracked = status.untracked;
		}
		result.push(tree);
	}
	return result;
}
