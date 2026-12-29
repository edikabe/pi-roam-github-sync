import { callerKeyOf, defineFacet, forbidden, invalid } from "@earendil-works/pi-roam/v1";
import { OwnerAccess, thingServer } from "@earendil-works/pi-roam/v1/server";
import { inventoryCache } from "./cache.ts";
import { Panel, type Report, Roots } from "./contract.ts";
import { inventory } from "./inventory.ts";
import { messages } from "./messages.ts";
import { sync } from "./plugin.ts";
import { validateRoots } from "./roots.ts";

const Folders = sync.thingValue(Panel, "roots", { version: 1, schema: Roots, empty: [] });
function previous({ roots, ...report }: Report) {
	return { ...report, root: roots.join(" · ") };
}
export function server(scan: (roots: string[]) => Promise<Report>, now = Date.now) {
	return defineFacet((host) => {
		const inspect = inventoryCache(scan, now);
		thingServer(host, Panel, {
			values: [Folders],
			accepts: {
				1: { methods: { inspect: { args: () => ({ force: true }), result: previous } } },
				2: { methods: { inspect: { result: previous } } },
			},
			implement: ({ caller, self, thing }) => {
				const folders = Folders.at(self, thing);
				async function requireOwner(ctx: Parameters<typeof folders.update>[1]) {
					if (
						caller.kind !== "person" ||
						!(await ctx.get(OwnerAccess, { callerKey: callerKeyOf(caller) })).owner.value
					)
						throw forbidden(messages("ownerOnly"), { message: messages.message("ownerOnly") });
				}
				return {
					inspect: async ({ force = false }, ctx) => {
						await requireOwner(ctx);
						try {
							return await inspect(folders.value.value, force);
						} catch {
							throw invalid("args", messages("unavailable"), { message: messages.message("unavailable") });
						}
					},
					configure: async ({ roots }, ctx) => {
						await requireOwner(ctx);
						const normalized = await validateRoots(roots).catch(() => {
							throw invalid("args", messages("invalidFolder"), { message: messages.message("invalidFolder") });
						});
						await folders.update(() => normalized, ctx);
						return null;
					},
				};
			},
		});
	});
}
export default server(inventory);
