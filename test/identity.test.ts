import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { Panel } from "../src/contract.ts";
import { sync } from "../src/plugin.ts";

it("binds new panels to the Git Sync manifest and package", () => {
	const manifest = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));
	const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	assert.equal(pkg.name, "@edikabe/git-sync");
	assert.equal(pkg.version, manifest.version);
	assert.equal(manifest.title, "Git Sync");
	assert.equal(manifest.name, "edikabe.git-sync");
	assert.equal(sync.name, manifest.name);
	assert.equal(Panel.name, "edikabe.git-sync.panel");
});
