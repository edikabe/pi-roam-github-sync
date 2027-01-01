import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { listWorktrees } from "../src/worktrees.ts";

async function sandbox(t: TestContext) {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "git-trees-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const main = join(dir, "main");
	execFileSync("git", ["init", "-qb", "main", main]);
	const git = (...args: string[]) =>
		execFileSync(
			"git",
			[
				"-C",
				main,
				"-c",
				"user.name=Edikabe",
				"-c",
				"user.email=test@example.invalid",
				"-c",
				"commit.gpgsign=false",
				"-c",
				"core.hooksPath=/dev/null",
				...args,
			],
			{ encoding: "utf8" },
		).trim();
	return { dir, main, git };
}

it("lists the verified main checkout first from a linked checkout with independent status and detached HEAD", async (t) => {
	const { dir, main, git } = await sandbox(t);
	const linked = join(dir, "linked tree\nsecond line");
	await writeFile(join(main, "file"), "original");
	git("add", "file");
	git("commit", "-qm", "initial");
	const sha = git("rev-parse", "HEAD");
	git("worktree", "add", "-q", "--detach", linked);
	await writeFile(join(main, "file"), "changed");
	await writeFile(join(linked, "new"), "new");
	const expected = [
		{ main: true, path: main, branch: "main", sha, modified: 1, untracked: 0 },
		{ main: false, path: linked, sha, modified: 0, untracked: 1 },
	];
	assert.deepEqual(await listWorktrees(linked), expected);
	assert.deepEqual(await listWorktrees(main), expected);
	const known = { modified: 3, untracked: 4 };
	assert.deepEqual(await listWorktrees(linked, known), [expected[0], { ...expected[1], ...known }]);
});

it("does not present an all-zero SHA for an unborn branch", async (t) => {
	const { main } = await sandbox(t);
	assert.deepEqual(await listWorktrees(main), [{ main: true, path: main, branch: "main", modified: 0, untracked: 0 }]);
});

it("reports prunable registrations but ignores replacement repositories and copied git pointers", async (t) => {
	const { dir, main, git } = await sandbox(t);
	git("commit", "--allow-empty", "-qm", "initial");
	const linked = join(dir, "linked");
	const fake = join(dir, "fake");
	const missing = join(dir, "missing");
	git("worktree", "add", "-qb", "dev", linked);
	git("worktree", "add", "-qb", "gone", missing);
	await mkdir(fake);
	await copyFile(join(linked, ".git"), join(fake, ".git"));
	assert.deepEqual(await listWorktrees(fake), []);
	await rm(missing, { recursive: true });
	await rm(linked, { recursive: true });
	execFileSync("git", ["init", "-qb", "unrelated", linked]);
	const trees = await listWorktrees(main);
	assert.deepEqual(
		trees.map((t) => t.path),
		[main, missing],
	);
	assert.equal(trees[1].prunable, true);
	assert.equal(trees[1].modified, undefined);
	assert.match(git("worktree", "list", "--porcelain"), /prunable/);
});

it("keeps verified branch metadata without inventing clean counts when status fails", async (t) => {
	const { dir, main, git } = await sandbox(t);
	git("commit", "--allow-empty", "-qm", "initial");
	const linked = join(dir, "linked");
	git("worktree", "add", "-qb", "feature/test", linked);
	await writeFile(join(main, ".git", "worktrees", "linked", "index"), "corrupt");
	const [, tree] = await listWorktrees(main);
	assert.deepEqual(tree, { main: false, path: linked, branch: "feature/test", sha: git("rev-parse", "HEAD") });
});

it("identifies locked worktrees without proposing cleanup", async (t) => {
	const { dir, main, git } = await sandbox(t);
	git("commit", "--allow-empty", "-qm", "base");
	const linked = join(dir, "held");
	git("worktree", "add", "-qb", "held", linked);
	git("worktree", "lock", linked);
	const [, held] = await listWorktrees(main);
	assert.equal(held.locked, true);
	assert.equal(held.prunable, undefined);
	await rm(linked, { recursive: true });
	assert.equal((await listWorktrees(main)).length, 1);
});
