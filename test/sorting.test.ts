import assert from "node:assert/strict";
import { it } from "node:test";
import type { Repo } from "../src/contract.ts";
import { columns, fileCount, nextOrder, type Order, sortedResults } from "../src/sorting.ts";

const sync: Repo = {
	name: "delta",
	path: "/one",
	private: false,
	modified: 3,
	untracked: 2,
	branches: [{ name: "main", active: true, state: "sync" }],
};
const behind: Repo = {
	...sync,
	path: "/two",
	modified: 1,
	untracked: 0,
	branches: [{ name: "dev", active: true, state: "behind", behind: 2 }],
};
const ahead: Repo = {
	...sync,
	name: "alpha",
	path: "/other",
	modified: 4,
	untracked: 0,
	branches: [{ name: "main", active: true, state: "ahead", ahead: 1 }],
};
const cloud: Repo = { name: "absent", private: true, status: "cloud", branches: [] };
const names = (order: Order, rows: Repo[]) => sortedResults(rows, true, order, "fr").map(([row]) => row.name);

it("starts each column in its useful direction and toggles only the active one", () => {
	assert.equal(nextOrder(columns[0], "name"), "nameDesc");
	assert.equal(nextOrder(columns[1], "nameDesc"), "priority");
	assert.equal(nextOrder(columns[2], "priority"), "filesDesc");
	for (const c of columns) {
		assert.equal(nextOrder(c, c.first), c.reverse);
		assert.equal(nextOrder(c, c.reverse), c.first);
	}
});
it("sorts names naturally, breaks ties by path, and leaves the inventory intact", () => {
	const rows = [{ ...behind, name: "Test10" }, { ...behind, name: "test2" }, behind, sync];
	const before = structuredClone(rows);
	assert.deepEqual(names("name", rows), ["delta", "test2", "Test10"]);
	assert.deepEqual(names("nameDesc", rows), ["Test10", "test2", "delta"]);
	assert.deepEqual(
		sortedResults(rows, false, "name", "en")
			.map(([row]) => row.path)
			.slice(0, 2),
		["/one", "/two"],
	);
	assert.deepEqual(rows, before);
	assert.deepEqual(sortedResults([], true, "priority", "fr"), []);
});
it("uses the most urgent visible clone in both directions", () => {
	const rows = [sync, cloud, ahead, behind];
	assert.deepEqual(names("priority", rows), ["delta", "alpha", "absent"]);
	assert.deepEqual(names("priorityReverse", rows), ["absent", "alpha", "delta"]);
	assert.deepEqual(names("priority", [sync, ahead]), ["alpha", "delta"]);
});
it("sums modified and untracked files per visible group and puts unavailable counts last", () => {
	const clean = { ...ahead, name: "clean", modified: 0 };
	const failed: Repo = { name: "broken", status: "error", branches: [] };
	const rows = [failed, clean, cloud, sync, behind, ahead];
	assert.equal(fileCount([sync, behind]), 6);
	assert.equal(fileCount([cloud]), undefined);
	assert.deepEqual(names("filesDesc", rows), ["delta", "alpha", "clean", "absent", "broken"]);
	assert.deepEqual(names("filesAsc", rows), ["clean", "alpha", "delta", "absent", "broken"]);
	assert.deepEqual(names("filesDesc", [ahead, behind]), ["alpha", "delta"]);
	assert.deepEqual(sortedResults([sync, behind, ahead], false, "filesDesc", "en"), [[sync], [ahead], [behind]]);
});
