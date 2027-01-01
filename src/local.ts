import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import type { State } from "./contract.ts";

export async function git(path: string, ...args: string[]) {
	const { stdout } = await promisify(execFile)(
		"git",
		[
			"--no-optional-locks",
			"--no-lazy-fetch",
			"--no-replace-objects",
			"-c",
			"core.fsmonitor=false",
			"-c",
			"core.hooksPath=/dev/null",
			"-C",
			path,
			...args,
		],
		{
			timeout: 12000,
			maxBuffer: 8 * 1024 * 1024,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_ALLOW_PROTOCOL: "" },
		},
	);
	return stdout;
}
const ignore = new Set(["node_modules", "vendor", "dist", "build", "target"]);
export async function discover(root: string, visited = new Set<string>()) {
	const paths: string[] = [];
	let skipped = 0;
	async function walk(path: string) {
		if (visited.has(path)) return;
		const entries = await readdir(path, { withFileTypes: true });
		visited.add(path);
		if (entries.some((entry) => entry.name === ".git" && (entry.isDirectory() || entry.isFile()))) {
			paths.push(path);
			return;
		}
		for (const entry of entries) {
			if (!entry.isDirectory() || entry.name.startsWith(".") || ignore.has(entry.name)) continue;
			await walk(join(path, entry.name)).catch(() => {
				skipped++;
			});
		}
	}
	await walk(root);
	return { paths, skipped };
}
export function githubName(url: string) {
	const match =
		/^(?:(?:https?|ssh|git):\/\/(?:[^/@\s]+@)?(?:ssh\.)?github\.com(?::\d+)?\/|(?:git@)?github\.com:)([a-z0-9-]+)\/([a-z0-9_.-]+)\/?$/i.exec(
			url.trim(),
		);
	return match ? { owner: match[1].toLowerCase(), name: match[2].replace(/\.git$/i, "").toLowerCase() } : null;
}
export function parseStatus(raw: string) {
	let active = "",
		modified = 0,
		untracked = 0,
		unborn = false;
	const entries = raw.split("\0");
	for (let i = 0; i < entries.length; i++) {
		const entry = entries[i];
		if (entry.startsWith("# branch.head ")) active = entry.slice(14);
		if (entry === "# branch.oid (initial)") unborn = true;
		if (entry.startsWith("? ")) untracked++;
		if (/^[12u] /.test(entry)) modified++;
		if (entry.startsWith("2 ")) i++; // rename: second path is a separate NUL record
	}
	if (!active) throw Error("Missing HEAD");
	return { active, modified, untracked, unborn };
}
export async function readStatus(path: string) {
	return parseStatus(
		await git(
			path,
			"status",
			"--porcelain=v2",
			"--branch",
			"--no-ahead-behind",
			"--untracked-files=all",
			"--ignore-submodules=all",
			"-z",
		),
	);
}
export async function inspectLocal(path: string) {
	const status = await readStatus(path);
	const remotes = (await git(path, "remote")).split("\n").filter(Boolean);
	const urls = [];
	let identity: string | undefined;
	remotes.sort((a, b) => Number(b === "origin") - Number(a === "origin"));
	for (const remote of remotes) {
		const url = (await git(path, "remote", "get-url", "--", remote)).trim();
		const github = githubName(url);
		urls.push(github);
		// Only compare unambiguous endpoints. Never put remote URLs in reports.
		if (remote === "origin" || remotes.length === 1) {
			if (github) identity = `github:${github.owner}/${github.name}`;
			else if (/^(?:https?|ssh|git):\/\/|^[^/:\s]+@[^/:\s]+:/.test(url)) identity = `url:${url}`;
		}
	}
	const heads = new Map<string, { sha: string; date: string; upstream?: string }>();
	const refs = await git(
		path,
		"for-each-ref",
		"--format=%(refname:lstrip=2)%09%(objectname)%09%(committerdate:iso-strict)%09%(upstream)",
		"refs/heads/",
	);
	for (const line of refs.trim().split("\n")) {
		const [name, sha, date, upstream] = line.split("\t");
		if (name) heads.set(name, { sha, date, upstream });
	}
	return { path, ...status, urls, heads, ...(identity ? { identity } : {}) };
}
export type Clone = Awaited<ReturnType<typeof inspectLocal>>;
export async function distance(path: string, local: string, remote: string) {
	if ((await git(path, "rev-parse", "--is-shallow-repository")).trim() !== "false") throw Error("Incomplete history");
	const counts = await git(path, "rev-list", "--left-right", "--count", `${local}...${remote}`);
	const [ahead, behind] = counts.trim().split(/\s+/).map(Number);
	if (!Number.isInteger(ahead) || !Number.isInteger(behind)) throw Error("Invalid counts");
	return { ahead, behind };
}

export function direction(ahead: number, behind: number): State {
	return ahead ? (behind ? "diverged" : "ahead") : behind ? "behind" : "sync";
}
