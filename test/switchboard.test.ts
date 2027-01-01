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
		[craft],
		[craft, source("edikabe.switchboard", "/board", "off")],
		[board, source("edikabe.craft", craft.dir, "shadowed")],
		[board, craft, source("another.plugin", craft.dir)],
		[board, source("x.y\nmessage", craft.dir)],
		[board, { ...craft, origin: "earendil" }],
	])
		assert.deepEqual(labelPlugins(rows, sources), rows);
});
