import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { kindServer } from "@earendil-works/pi-roam/v1/testing";
import { Panel } from "../src/contract.ts";
import { messages } from "../src/messages.ts";
import { sync } from "../src/plugin.ts";
import { server } from "../src/server.ts";

it("only serves human owners, never leaks command errors", async (t) => {
	let calls = 0;
	const facet = server(async () => {
		if (calls++) throw Error("sensitive details");
		return { login: "owner", rows: [], time: 1, roots: ["/tmp"], total: 0, skipped: 0 };
	});
	const k = await kindServer(
		{ name: sync.name, root: fileURLToPath(new URL("../", import.meta.url)), server: facet },
		Panel,
		context,
	);
	t.after(() => k.close());
	const panel = await k.thingIn(k.pi);
	const ann = await k.person("Ann");
	await k.role(k.pi, panel, { kind: "person", person: ann.person }, "admin");
	await k.holding(ann, k.pi, panel, async (ref, ctx) => {
		await assert.rejects(ref.inspect!({ force: true }, ctx), {
			code: "forbidden",
			details: { message: messages.message("ownerOnly") },
		});
	});
	assert.equal(calls, 0);
	await k.things.setOwner({ person: ann.person, owner: true }, context);
	await k.holding(ann, k.pi, panel, async (ref, ctx) => {
		assert.equal((await ref.inspect!({}, ctx)).login, "owner");
		await assert.rejects(ref.inspect!({ force: true }, ctx), {
			message: messages("unavailable"),
			details: { message: messages.message("unavailable") },
		});
	});
});

it("reuses a successful scan across remounts for two minutes without extending its deadline", async (t) => {
	let now = 0,
		calls = 0;
	let fail = false;
	const facet = server(
		async () => {
			calls++;
			if (fail) throw Error("offline");
			return { login: "owner", rows: [], time: now, roots: ["/tmp"], total: calls, skipped: 0 };
		},
		() => now,
	);
	const k = await kindServer(
		{ name: sync.name, root: fileURLToPath(new URL("../", import.meta.url)), server: facet },
		Panel,
		context,
	);
	t.after(() => k.close());
	const panel = await k.thingIn(k.pi);
	const ann = await k.person("Ann");
	await k.things.setOwner({ person: ann.person, owner: true }, context);
	const inspect = async (force = false) => {
		await k.holding(ann, k.pi, panel, async (ref, ctx) => {
			const report = await ref.inspect!({ force }, ctx);
			assert.equal(report.total, calls);
		});
	};
	await inspect();
	now = 119999;
	await inspect();
	assert.equal(calls, 1);
	now = 120000;
	await inspect();
	assert.equal(calls, 2);
	now++;
	await inspect(true);
	await inspect();
	assert.equal(calls, 3);
	const bob = await k.person("Bob");
	await k.role(k.pi, panel, { kind: "person", person: bob.person }, "admin");
	await k.holding(bob, k.pi, panel, async (ref, ctx) => {
		await assert.rejects(ref.inspect!({}, ctx), { code: "forbidden" });
	});
	assert.equal(calls, 3);
	fail = true;
	await assert.rejects(inspect(true), { message: messages("unavailable") });
	fail = false;
	await inspect();
	assert.equal(calls, 5);
});

it("scopes settings to the panel, rejects non-owners, and restores settings after reload", async (t) => {
	const facet = server(async (roots) => ({ roots, login: "owner", rows: [], time: 1, total: 0, skipped: 0 }));
	const dir = fileURLToPath(new URL("../", import.meta.url));
	const k = await kindServer({ name: sync.name, root: dir, server: facet }, Panel, context);
	t.after(() => k.close());
	const panel = await k.thingIn(k.pi),
		other = await k.thingIn(k.pi);
	const ann = await k.person("Ann");
	await k.role(k.pi, panel, { kind: "person", person: ann.person }, "admin");
	await k.holding(ann, k.pi, panel, async (ref, ctx) => {
		await assert.rejects(ref.configure!({ roots: [dir] }, ctx), { code: "forbidden" });
	});
	await k.things.setOwner({ person: ann.person, owner: true }, context);
	await k.holding(ann, k.pi, panel, async (ref, ctx) => {
		assert.deepEqual((await ref.inspect!({}, ctx)).roots, []);
		await ref.configure!({ roots: [dir, dir] }, ctx);
		await assert.rejects(ref.configure!({ roots: ["relative"] }, ctx), {
			code: "invalid",
			details: { message: messages.message("invalidFolder") },
		});
		assert.deepEqual((await ref.inspect!({}, ctx)).roots, [dir.slice(0, -1)]);
	});
	await k.reload();
	await k.holding(ann, k.pi, other, async (ref, ctx) => {
		assert.deepEqual((await ref.inspect!({}, ctx)).roots, []);
	});
	await k.holding(ann, k.pi, panel, async (ref, ctx) => {
		assert.deepEqual((await ref.inspect!({}, ctx)).roots, [dir.slice(0, -1)]);
		await ref.configure!({ roots: [] }, ctx);
		assert.deepEqual((await ref.inspect!({}, ctx)).roots, []);
	});
});
