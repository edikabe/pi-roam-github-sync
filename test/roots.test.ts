import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { inventoryCache } from "../src/cache.ts";
import { inRoot, parseFolders } from "../src/presentation.ts";
import { discoverRoots, expandRoot, repositoryRoot, validateRoots } from "../src/roots.ts";

async function sandbox(t: TestContext) {
	const home = await realpath(await mkdtemp(join(tmpdir(), "github-sync-roots-")));
	t.after(() => rm(home, { recursive: true, force: true }));
	return home;
}
it("expands explicit home paths and filters by whole path segments", () => {
	assert.equal(expandRoot(" ~/repos/./clone ", "/home/test"), "/home/test/repos/clone");
	assert.throws(() => expandRoot("repos", "/somewhere"));
	assert.deepEqual(parseFolders(" ~/repo \r\n\n ~/repo\n/opt/project "), ["~/repo", "/opt/project"]);
	assert.ok(inRoot("/repo", "/repo") && inRoot("/repo/a", "/repo"));
	assert.ok(!inRoot("/repo-sibling", "/repo") && !inRoot(undefined, "/repo"));
	assert.ok(inRoot(undefined, ""));
});
it("only adds direct dotfiles repositories including worktrees, not an unrestricted home scan", async (t) => {
	const home = await sandbox(t);
	for (const path of [
		"code/repos/app/.git",
		"dotfiles/.git",
		".dotfiles-personal/.git",
		"other/.git",
		"dotfiles-no-repo/nested/.git",
		"dotfilesx/.git",
		"dotfiles-common",
	])
		await mkdir(join(home, path), { recursive: true });
	await writeFile(join(home, "dotfiles-common", ".git"), "gitdir: ../elsewhere");
	await symlink(join(home, "other"), join(home, "dotfiles-link"));
	const result = await discoverRoots([], home);
	assert.deepEqual(
		result.paths,
		["code/repos/app", ".dotfiles-personal", "dotfiles", "dotfiles-common"].map((x) => join(home, x)),
	);
	assert.equal(result.skipped, 0);
	assert.deepEqual(result.failed, []);
});
it("deduplicates aliases and overlap, preserves separate clones and explicit hidden roots, isolates missing folders", async (t) => {
	const home = await sandbox(t);
	const a = join(home, "repos", "a"),
		b = join(home, "repos", ".hidden");
	for (const dir of [a, b]) await mkdir(join(dir, ".git"), { recursive: true });
	await symlink(a, join(home, "alias"));
	const roots = await validateRoots(["~/repos", "~/repos/a", "~/alias", "~/repos/.hidden"], home);
	assert.deepEqual(roots, [join(home, "repos"), a, b]);
	const missing = join(home, "gone");
	const result = await discoverRoots([missing, ...roots], home);
	assert.deepEqual(result.failed, [missing]);
	assert.deepEqual(result.paths, [a, b]);
});
it("rejects home, ancestors, links to home, files and nonexistent directories", async (t) => {
	const home = await sandbox(t);
	await symlink(home, join(home, "alias"));
	await writeFile(join(home, "file"), "");
	for (const value of ["~/", "~/..", "/", "~/alias", "~/file", "~/gone"])
		await assert.rejects(validateRoots([value], home));
});
it("coalesces requests for identical scopes but never returns a different folder list", async () => {
	let calls = 0;
	const read = inventoryCache(
		async (roots) => ({ roots, login: "me", total: ++calls, time: 0, skipped: 0, rows: [] }),
		() => 1,
	);
	const a = read(["/one"]);
	assert.equal(read(["/one"]), a);
	const b = read(["/two"]);
	assert.equal(calls, 2);
	assert.deepEqual((await b).roots, ["/two"]);
	assert.deepEqual((await a).roots, ["/one"]);
	assert.deepEqual((await read(["/two"])).roots, ["/two"]);
	assert.deepEqual((await read([])).roots, []);
});
it("selects only the closest checkout, including worktrees, and never home or siblings", async (t) => {
	const home = await sandbox(t);
	const repo = join(home, "craft");
	const nested = join(repo, "worktree");
	await mkdir(join(repo, ".git"), { recursive: true });
	await mkdir(join(nested, "src"), { recursive: true });
	assert.equal(await repositoryRoot(nested, home), repo);
	await writeFile(join(nested, ".git"), "gitdir: ../.git");
	assert.equal(await repositoryRoot(join(nested, "src"), home), nested);
	await mkdir(join(home, ".git"));
	await mkdir(join(home, "elsewhere"));
	assert.equal(await repositoryRoot(join(home, "elsewhere"), home), undefined);
	assert.equal(await repositoryRoot(home, home), undefined);
});
it("never shares full and focused scans even for identical folders", async () => {
	let calls = 0;
	const scan = inventoryCache(
		async (roots) => ({ roots, login: "me", time: 0, total: ++calls, skipped: 0, rows: [] }),
		() => 0,
	);
	const a = scan(["/craft"], false, true);
	const b = scan(["/craft"], false, false);
	assert.notEqual(a, b);
	assert.equal((await a).total, 1);
	assert.equal((await b).total, 2);
});
