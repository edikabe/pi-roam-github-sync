import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { inventory } from "../src/inventory.ts";

it("queries only the working repository, never a sibling, nested clone or paginated catalog", async (t) => {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "sync-focused-")));
	const original = process.env.PATH;
	t.after(async () => {
		process.env.PATH = original;
		await rm(dir, { recursive: true, force: true });
	});
	const repo = join(dir, "craft");
	await mkdir(repo);
	const git = (...args: string[]) => execFileSync("git", ["-C", repo, ...args]);
	git("init", "-qb", "main");
	git("remote", "add", "another", "git@github.com:demo/ignored.git");
	git("remote", "add", "origin", "git@github.com:Demo/pi-roam-craft.git");
	const log = join(dir, "calls");
	await writeFile(
		join(dir, "gh"),
		`#!/bin/sh
printf '%s\\n' "$*" >> "$(dirname "$0")/calls"
case "$*" in
 *'github.com user') echo '{"login":"Demo"}';;
 *'name=pi-roam-craft') echo '{"data":{"viewer":{"login":"Demo","repository":{"name":"pi-roam-craft","isArchived":false,"isPrivate":true,"main":null,"master":null,"defaultBranchRef":null}}}}';;
 *'name=craft') echo '{"errors":[{"type":"NOT_FOUND"}]}'; exit 1;;
 *) exit 2;;
esac\n`,
		{ mode: 0o700 },
	);
	process.env.PATH = `${dir}:${original}`;
	const report = await inventory([repo], true);
	assert.equal(report.total, 1);
	assert.equal(report.rows[0].name, "pi-roam-craft");
	assert.equal(report.rows[0].path, repo);
	git("remote", "remove", "origin");
	git("remote", "remove", "another");
	const missing = await inventory([repo], true);
	assert.equal(missing.rows[0].status, "local");
	await mkdir(join(repo, "nested", ".git"), { recursive: true });
	await rm(join(repo, ".git"), { recursive: true });
	assert.equal((await inventory([repo], true)).rows[0].status, "error");
	assert.deepEqual((await inventory([], true)).roots, []);
	const calls = await readFile(log, "utf8");
	assert.doesNotMatch(calls, /--paginate|repositories\(|ignored/);
	assert.equal(calls.match(/graphql/g)?.length, 2);
});
