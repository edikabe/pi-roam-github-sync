import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { combine, direction, focusedCatalog } from "../src/inventory.ts";
import { discover, distance, githubName, inspectLocal, parseStatus } from "../src/local.ts";

it("matches only GitHub remotes without carrying credentials", () => {
	for (const input of [
		"git@GitHub.com:User/Name.git",
		"https://user:example@github.com/user/name",
		"ssh://git@ssh.github.com:443/user/name.git/",
	])
		assert.deepEqual(githubName(input), { owner: "user", name: "name" });
	for (const input of [
		"https://other.invalid/github.com/user/name",
		"git@github.com.fake:user/name",
		"https://github.com/user/name/extra",
	])
		assert.equal(githubName(input), null);
});
it("counts renames, conflicts and untracked files without confusing paths and status", () => {
	const status = parseStatus("# branch.head main\x002 R. file\x00? old\x00u UU file\x00? new\nname\x00");
	assert.equal(status.modified, 2);
	assert.equal(status.untracked, 1);
});
it("compares real commit graphs without changing the index; keeps duplicate clones and detached HEAD", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "sync-test-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const path = join(root, "group", "renamed");
	await mkdir(path, { recursive: true });
	const git = (...args: string[]) =>
		execFileSync(
			"git",
			[
				"-c",
				"user.name=edikabe",
				"-c",
				"user.email=test@example.invalid",
				"-c",
				"commit.gpgsign=false",
				"-c",
				"core.hooksPath=/dev/null",
				...args,
			],
			{ cwd: path, encoding: "utf8" },
		).trim();
	git("init", "-q", "-b", "main");
	git("remote", "add", "origin", "git@github.com:Test/Example.git");
	git("commit", "--allow-empty", "-qm", "base");
	const base = git("rev-parse", "HEAD");
	git("switch", "-qc", "other");
	git("commit", "--allow-empty", "-qm", "other");
	const other = git("rev-parse", "HEAD");
	git("switch", "-q", "main");
	git("commit", "--allow-empty", "-qm", "local");
	const local = git("rev-parse", "HEAD");
	git("switch", "-q", "--detach");
	await writeFile(join(path, "new.txt"), "new");
	await symlink(path, join(root, "alias"));
	assert.deepEqual(await discover(root), { paths: [path], skipped: 0 });
	const index = join(path, ".git", "index");
	const before = await readFile(index);
	const clone = await inspectLocal(path);
	assert.equal(clone.untracked, 1);
	assert.deepEqual(await distance(path, local, base), { ahead: 1, behind: 0 });
	assert.deepEqual(await distance(path, base, local), { ahead: 0, behind: 1 });
	assert.equal(direction(0, 0), "sync");
	assert.equal(direction(0, 1), "behind");
	assert.equal(direction(2, 0), "ahead");
	const main = { name: "main", target: { oid: other, committedDate: "2026-01-10" } };
	const repo = { name: "Example", isPrivate: true, isArchived: false, defaultBranchRef: main, main, master: null };
	const rows = await combine({ login: "Test", repos: [repo, { ...repo, name: "Other" }] }, [
		clone,
		{ ...clone, active: "main" },
		{ ...clone, urls: [] },
		{ ...clone, urls: [githubName("git@github.com:test/gone")] },
		{ ...clone, urls: [githubName("git@github.com:foreign/Example")] },
	]);
	assert.deepEqual(
		rows[0].branches.map((b) => b.state),
		["detached", "diverged"],
	);
	assert.deepEqual(
		rows[1].branches.map((b) => b.state),
		["diverged"],
	);
	assert.deepEqual(
		rows.slice(2).map((r) => r.status),
		["local", "unmatched", "external", "cloud"],
	);
	assert.deepEqual(await readFile(index), before);
});
it("looks up at most one personal repository: prefer remote over folder, never guess over another owner", async () => {
	const names: string[] = [];
	const clone = { path: "/code/craft", active: "main", heads: new Map(), modified: 0, untracked: 0, unborn: true };
	const lookup = async (name: string) => {
		names.push(name);
		return { name, isArchived: false, isPrivate: true, main: null, master: null, defaultBranchRef: null };
	};
	const own = { owner: "demo", name: "pi-roam-craft" },
		foreign = { owner: "other", name: "craft" };
	for (const urls of [[own, { ...own, name: "second" }], [], [foreign], [null]])
		await focusedCatalog({ ...clone, urls }, "Demo", lookup);
	assert.deepEqual(names, ["pi-roam-craft", "craft"]);
	assert.deepEqual((await focusedCatalog({ ...clone, urls: [own] }, "Demo", async () => null)).repos, []);
	await assert.rejects(
		focusedCatalog({ ...clone, urls: [own] }, "Demo", async () => {
			throw Error("offline");
		}),
		/offline/,
	);
});
