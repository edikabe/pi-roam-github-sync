import assert from "node:assert/strict";
import { it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { applicable, cards, defaults, otherStates, ViewSchema } from "../src/filters.ts";

it("groups by default without overwriting a saved flat view", () => {
	assert.equal(defaults.grouped, true);
	assert.equal(applicable({ ...defaults, grouped: false }, ["/a"]).grouped, false);
});

it("defaults to A–Z and preserves legacy priority sorting and new column choices", () => {
	assert.equal(defaults.order, "name");
	for (const order of ["name", "priority", "nameDesc", "priorityReverse", "filesAsc", "filesDesc"]) {
		assert.equal(applicable({ ...defaults, order }, []).order, order);
	}
	assert.equal(applicable({ ...defaults, order: "bogus" }, []).order, "name");
});

it("validates stored controls and rejects missing fields, wrong types and unexpected data", () => {
	assert.equal(checkValue(ViewSchema, defaults), undefined);
	for (const value of [null, {}, { ...defaults, grouped: "true" }, { ...defaults, rows: [] }]) {
		assert.ok(checkValue(ViewSchema, value));
	}
});

it("keeps valid filters, clears unavailable choices and never mutates the saved view", () => {
	const roots = ["/a", "/b"];
	const view = { ...defaults, query: "dev", visibility: "private", order: "name", grouped: true, folder: "/a" };
	for (const filter of [...cards.map(([key]) => key), ...otherStates]) {
		const saved = { ...view, filter };
		assert.deepEqual(applicable(saved, roots), saved);
	}
	const stale = { ...view, visibility: "hidden", order: "last", filter: "invalid" };
	assert.deepEqual(applicable(stale, roots), { ...defaults, query: "dev", grouped: true, folder: "/a" });
	for (const changed of [["/b", "/c"], ["/a"], []]) {
		assert.deepEqual(applicable(view, changed), { ...view, folder: "" });
	}
	assert.equal(view.folder, "/a");
});

it("does not restore the incompatible Not detected and scanned-only combination", () => {
	const saved = { ...defaults, scannedOnly: true, filter: "cloud", hideArchived: true };
	assert.deepEqual(applicable(saved, ["/x"]), { ...saved, filter: "" });
});
