import assert from "node:assert/strict";
import { it } from "node:test";
import type { Repo } from "../src/contract.ts";
import { dirty, inScannedFolders, matches, summary } from "../src/presentation.ts";

it("shows the most important difference without masking other branches in filters", () => {
	const row: Repo = {
		name: "project",
		branches: [
			{ name: "topic", active: true, state: "unpublished" },
			{ name: "main", active: false, state: "behind", behind: 2 },
		],
	};
	assert.equal(summary(row).branch?.name, "main");
	assert.equal(summary(row, "unpublished").branch?.name, "topic");
	assert.ok(matches(row, "unpublished") && matches(row, "behind") && matches(row, "attention"));
	assert.ok(!matches(row, "sync"));
	row.branches[0].state = "diverged";
	assert.equal(summary(row).state, "diverged");
});
it("sorts by urgency and keeps working tree changes separate from synchronization", () => {
	const clean: Repo = { name: "repo", branches: [{ name: "main", active: true, state: "sync" }] };
	const edits = { ...clean, untracked: 1 };
	const absent: Repo = { name: "cloud", status: "cloud", branches: [] };
	const failed: Repo = { name: "broken", status: "error", branches: [] };
	assert.ok(dirty(edits) && matches(edits, "sync"));
	assert.ok(summary(failed).rank < summary(edits).rank);
	assert.ok(summary(edits).rank < summary(clean).rank);
	assert.ok(summary(clean).rank < summary(absent).rank);
	assert.equal(summary(absent).state, "cloud");
});

it("limits the view to detected repositories across all scan roots, regardless of remotes", () => {
	const roots = ["/code", "/dotfiles"];
	const clone: Repo = { name: "demo", private: true, path: "/code/app", branches: [] };
	assert.ok(inScannedFolders(clone, roots));
	for (const status of ["local", "unmatched", "external"] as const) {
		assert.ok(inScannedFolders({ name: "dotfiles", status, path: "/dotfiles", branches: [] }, roots));
	}
	assert.ok(!inScannedFolders({ name: "demo", status: "cloud", branches: [] }, roots));
	assert.ok(!inScannedFolders({ ...clone, status: "error" }, roots));
	assert.ok(!inScannedFolders({ ...clone, path: "/code-other/app" }, roots));
	assert.ok(!inScannedFolders(clone, []));
});
