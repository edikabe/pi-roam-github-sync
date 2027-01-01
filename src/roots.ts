import { lstat, readdir, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, parse, relative, resolve, sep } from "node:path";
import { discover } from "./local.ts";

// Probe only the .git marker of named dotfiles folders. Never recurse through the home directory.
export async function defaultRoots(home = homedir()) {
	const roots = [join(home, "code", "repos")];
	const folders = await readdir(home, { withFileTypes: true });
	for (const name of folders
		.filter((entry) => entry.isDirectory() && /^\.?dotfiles(?:[-_.].+)?$/i.test(entry.name))
		.map((entry) => entry.name)
		.sort()) {
		const dir = join(home, name);
		const marker = await lstat(join(dir, ".git")).catch(() => undefined);
		if (marker?.isFile() || marker?.isDirectory()) roots.push(dir);
	}
	return roots;
}

export function expandRoot(input: string, home: string) {
	const path = input.trim();
	if (path.startsWith("~/")) return join(home, path.slice(2));
	if (!isAbsolute(path)) throw Error("Absolute path required");
	return resolve(path);
}

// Reject broad scans even if the configured directory is a link to the home folder or its parent.
async function canonical(path: string, home: string) {
	const dir = await realpath(expandRoot(path, home));
	const toHome = relative(dir, home);
	if (
		dir === parse(dir).root ||
		!toHome ||
		(!toHome.startsWith(`..${sep}`) && toHome !== ".." && !isAbsolute(toHome)) ||
		!(await stat(dir)).isDirectory()
	)
		throw Error("Choose a narrower directory");
	return dir;
}
export async function validateRoots(input: string[], home = homedir()) {
	const base = await realpath(home);
	const unique = new Set<string>();
	for (const path of input) unique.add(await canonical(path, base));
	return [...unique];
}

export async function discoverRoots(input: string[], home = homedir()) {
	const base = await realpath(home);
	const folders = input.length ? input : await defaultRoots(base);
	const roots = new Set<string>();
	const paths = new Set<string>();
	const visited = new Set<string>();
	const failed: string[] = [];
	let skipped = 0;
	for (const folder of folders) {
		let dir = folder;
		try {
			dir = await canonical(folder, base);
			if (roots.has(dir)) continue;
			roots.add(dir);
			const result = await discover(dir, visited);
			for (const path of result.paths) paths.add(path);
			skipped += result.skipped;
		} catch {
			roots.add(dir);
			failed.push(dir);
		}
	}
	return { roots: [...roots], paths: [...paths], failed, skipped };
}

// Stop at the nearest checkout, including a linked worktree. Never enter a sibling.
export async function repositoryRoot(folder: string, home = homedir()) {
	try {
		const base = await realpath(home);
		let dir = await canonical(folder, base);
		while (dir !== base && dir !== parse(dir).root) {
			const marker = await lstat(join(dir, ".git")).catch(() => undefined);
			if (marker?.isDirectory() || marker?.isFile()) return await canonical(dir, base);
			dir = resolve(dir, "..");
		}
	} catch {
		return undefined;
	}
	return undefined;
}
