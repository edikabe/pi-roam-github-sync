import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { inventoryCache } from "../src/cache.ts";
import { inventory } from "../src/inventory.ts";
import { localRow } from "../src/offline.ts";
import { groupByRepository, matches } from "../src/presentation.ts";

it("separates local and hosted reads even while requests overlap", async () => {
	let calls = 0;
	const scan = inventoryCache(
		async (roots, _, local) => ({ login: local ? "" : "demo", roots, time: 0, skipped: 0, total: ++calls, rows: [] }),
		() => 0,
	);
	const reports = await Promise.all([scan([], false, true), scan([], false, true, true), scan([], false, true, true)]);
	assert.deepEqual(
		reports.map((r) => r.login),
		["demo", "", ""],
	);
	assert.equal(calls, 2);
});

it("distinguishes no upstream from no remote and groups only equal origins", async () => {
	const groups = new Map<string, number>();
	const clone = {
		path: "/a/demo",
		active: "dev",
		unborn: false,
		modified: 0,
		untracked: 1,
		heads: new Map([["dev", { sha: "a", date: "2020-01-01" }]]),
		urls: [null],
	};
	const a = await localRow({ ...clone, identity: "one" }, groups);
	const b = await localRow({ ...clone, path: "/b/renamed", identity: "one" }, groups);
	const c = await localRow({ ...clone, path: "/c/demo", identity: "two" }, groups);
	const d = await localRow({ ...clone, path: "/d/demo", urls: [] }, groups);
	assert.deepEqual(groupByRepository([a, b, c, d]), [[a, b], [c], [d]]);
	assert.equal(a.branches[0].state, "noUpstream");
	assert.ok(matches(d, "local"));
	assert.ok(!matches(a, "local"));
	assert.ok(matches(a, "clone"));
});

it("reads real checkouts without gh, fetching, exposing credentials or updating the index", async (t) => {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "git-offline-")));
	const original = process.env.PATH;
	t.after(async () => {
		process.env.PATH = original;
		await rm(dir, { recursive: true, force: true });
	});
	await writeFile(join(dir, "gh"), '#!/bin/sh\ntouch "$(dirname "$0")/called"; exit 1\n', { mode: 0o700 });
	process.env.PATH = `${dir}:${original}`;
	const path = join(dir, "local");
	const other = join(dir, "other");
	for (const root of [path, other]) execFileSync("git", ["init", "-qb", "main", root]);
	const git = (...args: string[]) =>
		execFileSync("git", [
			"-C",
			path,
			"-c",
			"user.name=Edikabe",
			"-c",
			"user.email=test@example.invalid",
			"-c",
			"commit.gpgsign=false",
			"-c",
			"core.hooksPath=/dev/null",
			...args,
		]);
	const read = async () => (await inventory([path], true, true)).rows[0];
	const fresh = await inventory([dir, path], undefined, true);
	assert.equal(fresh.total, 2);
	assert.equal(fresh.login, "");
	assert.equal(fresh.rows[0].branches[0].state, "empty");
	git("commit", "--allow-empty", "-qm", "base");
	assert.equal((await read()).branches[0].state, "noUpstream");
	git("remote", "add", "forge", "https://user:secret@forge.invalid/team/example.git");
	git("config", "branch.main.remote", "forge");
	git("config", "branch.main.merge", "refs/heads/trunk");
	assert.equal((await read()).branches[0].state, "lostUpstream");
	git("update-ref", "refs/remotes/forge/trunk", "HEAD");
	assert.equal((await read()).branches[0].state, "sync");
	git("commit", "--allow-empty", "-qm", "next");
	await writeFile(join(path, "new"), "x");
	const index = join(path, ".git/index");
	const before = await readFile(index);
	const row = await read();
	assert.equal(row.branches[0].state, "ahead");
	assert.equal(row.branches[0].ahead, 1);
	assert.equal(row.untracked, 1);
	assert.deepEqual(row.worktrees, [
		{ path, main: true, branch: "main", sha: git("rev-parse", "HEAD").toString().trim(), modified: 0, untracked: 1 },
	]);
	assert.doesNotMatch(JSON.stringify(row), /secret|forge.invalid/);
	assert.deepEqual(await readFile(index), before);
	git("switch", "--detach", "-q");
	assert.equal((await read()).branches[0].state, "detached");
	assert.ok(!(await readdir(dir)).includes("called"));
});
