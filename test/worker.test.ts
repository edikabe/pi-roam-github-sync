import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { TEST_MODEL_PROVIDER, testHarness, testServer } from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";

it("lets an ordinary session create an empty panel without accessing the inventory", async (t) => {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const pi = await testServer({ plugins: [root, TEST_MODEL_PROVIDER] }, context);
	t.after(() => pi.close(context));
	const h = await testHarness(pi, { plugins: [root] }, context);
	try {
		h.respond([
			fauxAssistantMessage(
				[
					fauxToolCall("codemode", {
						code: "const {thing} = await tools.edikabe__github_sync__panel__make({}); return {visible:(await tools.pi__things__workspace__things({})).some(x=>x.thing===thing)}",
					}),
				],
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage([fauxText("Done.")]),
		]);
		assert.equal((await h.ask("Create GitHub Sync", context)).status, "done");
		assert.match(h.results()[0].text, /"visible":\s*true/);
	} finally {
		await h.close(context);
	}
});
