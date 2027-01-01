import { callerKeyOf, defineFacet, forbidden, invalid, nul, union } from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { OneThing, OwnerAccess, thingServer } from "@earendil-works/pi-roam/v1/server";
import { foldersNow, PlaceFoldersOf } from "@earendil-works/pi-roam/v1/server/files";
import { inventoryCache } from "./cache.ts";
import { Panel, type Report, Roots } from "./contract.ts";
import { inventory } from "./inventory.ts";
import { messages } from "./messages.ts";
import { sync } from "./plugin.ts";
import { repositoryRoot, validateRoots } from "./roots.ts";

const Folders = sync.thingValue(Panel, "roots", { version: 1, schema: Roots, empty: [] });
// null identifies a pre-existing panel; [] means a new panel without a unique local repository.
const Initial = sync.thingValue(Panel, "initial", { version: 1, schema: union([Roots, nul()]), empty: null });
function v3({ focused: _focused, limited: _limited, ...report }: Report) {
	return report;
}
function previous(value: Report) {
	const { roots, ...report } = v3(value);
	return { ...report, root: roots.join(" · ") };
}
export function server(scan: (roots: string[], limited?: boolean) => Promise<Report>, now = Date.now) {
	return defineFacet((host) => {
		const inspect = inventoryCache(scan, now);
		thingServer(host, Panel, {
			values: [Folders, Initial],
			making: async ({ workspace, thing }, ctx) => {
				const machine = (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value;
				const paths = machine
					? await foldersNow(await ctx.get(PlaceFoldersOf, { workspace, machine: machine as MachineId }), ctx)
					: [];
				const root = paths.length === 1 ? await repositoryRoot(paths[0]) : undefined;
				await Initial.start(thing, root ? [root] : [], ctx);
				if (root) await Folders.start(thing, [root], ctx);
			},
			accepts: {
				1: { methods: { inspect: { args: () => ({ force: true }), result: previous } } },
				2: { methods: { inspect: { args: (args) => args, result: previous } } },
				3: { methods: { inspect: { args: (args) => args, result: v3 } } },
			},
			implement: ({ caller, self, thing }) => {
				const initial = Initial.at(self, thing);
				const folders = Folders.at(self, thing);
				async function requireOwner(ctx: Parameters<typeof folders.update>[1]) {
					if (
						caller.kind !== "person" ||
						!(await ctx.get(OwnerAccess, { callerKey: callerKeyOf(caller) })).owner.value
					)
						throw forbidden(messages("ownerOnly"), { message: messages.message("ownerOnly") });
				}
				return {
					inspect: async ({ force = false, full = false }, ctx) => {
						await requireOwner(ctx);
						try {
							const roots = folders.value.value;
							const original = initial.value.value;
							const focused = original !== null;
							const limited = focused && roots.length <= 1 && roots[0] === original[0] ? !full : undefined;
							return { ...(await inspect(roots, force, limited)), focused, limited };
						} catch {
							throw invalid("args", messages("unavailable"), { message: messages.message("unavailable") });
						}
					},
					configure: async ({ roots }, ctx) => {
						await requireOwner(ctx);
						const normalized = await validateRoots(roots).catch(() => {
							throw invalid("args", messages("invalidFolder"), { message: messages.message("invalidFolder") });
						});
						await folders.update(() => (normalized.length ? normalized : (initial.value.value ?? [])), ctx);
						return null;
					},
				};
			},
		});
	});
}
export default server(inventory);
