import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { owner, testServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { Panel } from "../src/contract.ts";

it("finds the repository when a person adds a panel directly to a Pi project", async (t) => {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "sync-project-")));
	const original = process.env.PATH;
	t.after(async () => {
		process.env.PATH = original;
		await rm(dir, { recursive: true, force: true });
	});
	const folder = join(dir, "craft");
	await mkdir(folder);
	execFileSync("git", ["init", "-qb", "main", folder]);
	await writeFile(
		join(dir, "gh"),
		`#!/bin/sh
case "$*" in
 *'github.com user') echo '{"login":"Demo"}';;
 *'name=craft') echo '{"errors":[{"type":"NOT_FOUND"}]}'; exit 1;;
 *) exit 2;;
esac\n`,
		{ mode: 0o700 },
	);
	process.env.PATH = `${dir}:${original}`;
	const pi = await testServer({ plugins: [fileURLToPath(new URL("../", import.meta.url))] }, context);
	t.after(() => pi.close(context));
	const person = await owner(pi, context);
	const make = () =>
		pi.host.root(async (ctx) => {
			const store = await thingsStore(pi.host, ctx);
			const by = { kind: "person", person: person.person } as const;
			const workspace = await store.makeWorkspace(
				{ kind: Project.name, workspace: store.pi, name: "craft", input: { folder }, by },
				ctx,
			);
			const { thing } = await makeThing(
				await ctx.get(Things, {}),
				Panel,
				{ workspace, by, name: "Git Sync", input: {} },
				ctx,
			);
			return { workspace, thing };
		}, context);
	const params = await make();
	await rm(join(folder, ".git"), { recursive: true });
	const empty = await make();
	execFileSync("git", ["init", "-qb", "main", folder]);
	const client = await pi.client(person, context);
	await client.root(async (ctx) => {
		const panel = await ctx.get(Panel.contract, params);
		const recovered = await ctx.get(Panel.contract, empty);
		const restored = await recovered.inspect!({}, ctx);
		assert.deepEqual(restored.roots, [folder]);
		assert.equal(restored.limited, true);
		const local = await panel.inspect!({ local: true }, ctx);
		assert.equal(local.login, "");
		assert.equal(local.rows[0].path, folder);
		assert.equal(local.rows[0].plugin, undefined);
		const report = await panel.inspect!({}, ctx);
		assert.deepEqual(report.roots, [folder]);
		assert.equal(report.limited, true);
		assert.equal(report.rows[0].name, "craft");
		await panel.configure!({ roots: [dir] }, ctx);
		await panel.configure!({ roots: [] }, ctx);
		assert.deepEqual((await panel.inspect!({}, ctx)).roots, [folder]);
	}, context);
});
