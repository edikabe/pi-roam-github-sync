import assert from "node:assert/strict";
import { it } from "node:test";
import type { Repo } from "../src/contract.ts";
import { labelPlugins } from "../src/switchboard.ts";

const source = (name: string, dir: string, kind = "chosen") => ({
	manifest: { name },
	dir,
	origin: "user",
	verdict: { kind },
});
const board = source("edikabe.switchboard", "/switchboard");
const craft = source("edikabe.craft", "/repo/craft");
const rows: Repo[] = ["/repo/craft", "/other/craft", undefined].map((path) => ({ path, name: "craft", branches: [] }));
it("matches the selected plugin by its exact folder without changing cached clones", () => {
	assert.deepEqual(
		labelPlugins(rows, [board, craft]).map((r) => r.plugin),
		["edikabe.craft", undefined, undefined],
	);
	assert.equal(rows[0].plugin, undefined);
});
it("ignores absent, disabled, ambiguous and untrusted plugin suggestions", () => {
	for (const sources of [
		[board, source("edikabe.craft", craft.dir, "shadowed")],
		[board, craft, source("another.plugin", craft.dir)],
		[board, source("x.y\nmessage", craft.dir)],
		[board, { ...craft, origin: "earendil" }],
	])
		assert.deepEqual(labelPlugins(rows, sources), rows);
});
it("keeps recognized plugins visible when Switchboard is absent or disabled", () => {
	for (const sources of [[craft], [craft, source("edikabe.switchboard", "/board", "off")]]) {
		const [row] = labelPlugins(rows, sources);
		assert.equal(row.plugin, craft.manifest.name);
		assert.equal(row.boardMissing, true);
	}
});
it("resolves a linked checkout via its verified primary but never via another linked checkout", () => {
	const linked = {
		...rows[1],
		worktrees: [
			{ path: craft.dir, main: true },
			{ path: "/other/craft", main: false },
		],
	};
	assert.equal(labelPlugins([linked], [board, craft])[0].plugin, "edikabe.craft");
	assert.equal(
		labelPlugins([{ ...linked, worktrees: [{ path: craft.dir, main: false }] }], [board, craft])[0].plugin,
		undefined,
	);
	assert.equal(
		labelPlugins([linked], [board, craft, source("other.plugin", "/other/craft")])[0].plugin,
		"other.plugin",
	);
});
