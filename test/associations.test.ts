import assert from "node:assert/strict";
import { it } from "node:test";
import { associations, compactPath } from "../src/associations.ts";

it("links by local branch name, never shared commit, detached or stale registrations", () => {
	const first = { main: true, path: "/repo", branch: "integration", sha: "abcd" };
	const linked = { main: false, path: "/repo/.worktrees/dev", branch: "dev", sha: "abcd" };
	const result = associations({
		name: "repo",
		localHeads: [{ name: "idle", date: "", sha: "abcd" }],
		branches: [{ name: "dev", active: true, state: "sync" }],
		worktrees: [
			first,
			linked,
			{ ...linked, path: "/gone", prunable: true },
			{ main: false, path: "/other", sha: "abcd" },
		],
	});
	assert.deepEqual(
		result.branches.map((b) => [b.name, b.trees]),
		[
			["dev", [linked]],
			["idle", []],
			["integration", [first]],
		],
	);
	assert.equal(compactPath(first, result.primary), "repo");
	assert.equal(compactPath(linked, result.primary), ".worktrees/dev");
	assert.equal(compactPath(linked, "/rep"), linked.path);
});
