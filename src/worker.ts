import { defineFacet, type IdOf, obj, str } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, makeAsAgents, thingTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { Panel } from "./contract.ts";
export default defineFacet((_host, self) => {
	thingTools(self, Panel, {
		description: "GitHub Sync: a read-only dashboard for personal repositories.",
		tools: ({ here }) => [
			defineTool({
				name: "make",
				description: "Create a GitHub Sync dashboard. Only the human Pi owner can inspect repositories.",
				parameters: obj({}),
				structuredOutputSchema: obj({ thing: str<IdOf<typeof Panel>>() }),
				execute: async (_args, _api, context) =>
					answered({
						thing: await chord(
							(ctx) => makeAsAgents(here, undefined, Panel, { name: "GitHub Sync", input: {} }, ctx),
							context,
						),
					}),
			}),
		],
	});
});
