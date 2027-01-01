import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, realpath } from "node:fs/promises";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, sessionOf, until } from "@earendil-works/pi-roam/v1";
import { Machine, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { callerKey, makeThing, OneThing, SessionAccess, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ids, owner, testServer, thingsStore, within } from "@earendil-works/pi-roam/v1/testing";
import { Panel } from "../src/contract.ts";
import { usesDefault } from "../src/follow.ts";

it("follows untouched panels but not legacy, pinned or multi-folder inventories", () => {
	assert.ok(usesDefault([], [], false));
	assert.ok(usesDefault(["/removed"], ["/removed"], false));
	assert.ok(!usesDefault(null, [], false));
	assert.ok(!usesDefault(["/a"], ["/b"], false));
	assert.ok(!usesDefault(["/a"], ["/a"], true));
	assert.ok(!usesDefault(["/a"], ["/a", "/b"], false));
});
it("follows session moves between linked checkouts and back, honors pins, reset and no repository", async (t) => {
	const pi = await testServer({ plugins: [process.cwd()] }, context);
	t.after(() => pi.close(context));
	const user = await owner(pi, context);
	const home = await realpath(pi.home);
	const repo = join(home, "test"),
		dev = join(repo, ".worktrees", "dev"),
		none = join(home, "none");
	await mkdir(none);
	const git = (...args: string[]) => execFileSync("git", args, { cwd: home });
	git("init", "-qb", "integration", repo);
	git(
		"-C",
		repo,
		"-c",
		"user.name=Edikabe",
		"-c",
		"user.email=test@example.com",
		"commit",
		"-qm",
		"base",
		"--allow-empty",
	);
	git("-C", repo, "worktree", "add", "-qb", "feat/example", dev);
	await mkdir(join(dev, "nested"));
	const { params, machine, agentId } = await pi.host.root(async (ctx) => {
		const store = await thingsStore(pi.host, ctx);
		const by = { kind: "person", person: user.person } as const;
		const device = await ctx.get(OneThing, { kind: ThisDevice.name });
		const machine = ids.thing(await until(device.thing, (id) => !!id, within("device", ctx)), Machine);
		const workspace = await store.makeWorkspace(
			{
				kind: SessionWorkspace.name,
				workspace: store.pi,
				name: "follow",
				input: { location: { kind: "folder", location: { folder: ids.folder(repo), machine } } },
				by,
			},
			ctx,
		);
		const { thing } = await makeThing(
			await ctx.get(Things, {}),
			Panel,
			{ workspace, by, name: "Git Sync", input: {} },
			ctx,
		);
		const access = await ctx.get(SessionAccess, { session: sessionOf(workspace), callerKey: callerKey(user) });
		const answer = await until(access.answer, (v) => !!v, within("agent", ctx));
		assert.ok(answer);
		return { params: { workspace, thing }, machine, agentId: answer.agentThing };
	}, context);
	const client = await pi.client(user, context);
	await client.root(async (ctx) => {
		const agent = await ctx.get(AgentKind.contract, { workspace: params.workspace, thing: agentId });
		const panel = await ctx.get(Panel.contract, params);
		const move = (folder: string) => agent.moveLocation!({ location: { folder: ids.folder(folder), machine } }, ctx);
		const inspect = () => panel.inspect!({ local: true }, ctx);
		assert.deepEqual((await inspect()).roots, [repo]);
		await move(join(dev, "nested"));
		const report = await inspect();
		assert.equal(report.following, true);
		assert.deepEqual(report.roots, [dev]);
		assert.equal(report.rows[0].branches[0].name, "feat/example");
		await move(repo);
		assert.deepEqual((await inspect()).roots, [repo]);
		await panel.configure!({ roots: [repo] }, ctx);
		await move(dev);
		const fixed = await inspect();
		assert.equal(fixed.following, false);
		assert.deepEqual(fixed.roots, [repo]);
		await panel.configure!({ roots: [] }, ctx);
		assert.deepEqual((await inspect()).roots, [dev]);
		await panel.configure!({ roots: [repo, dev] }, ctx);
		await move(none);
		assert.deepEqual((await inspect()).roots, [repo, dev]);
		await panel.configure!({ roots: [] }, ctx);
		assert.deepEqual((await inspect()).roots, []);
		await move(repo);
		assert.deepEqual((await inspect()).roots, [repo]);
	}, context);
});
