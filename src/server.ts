import {
	bool,
	type Ctx,
	callerKeyOf,
	defineFacet,
	forbidden,
	invalid,
	nul,
	type PiRoamPrincipal,
	union,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { OneThing, OwnerAccess, ServerRuntime, thingServer, WorkspaceKindOf } from "@earendil-works/pi-roam/v1/server";
import { foldersNow, PlaceFoldersOf } from "@earendil-works/pi-roam/v1/server/files";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";

import { inventoryCache } from "./cache.ts";
import { Panel, type Report, Roots } from "./contract.ts";
import { hostingSession, sessionRoot, usesDefault } from "./follow.ts";
import { inventory } from "./inventory.ts";
import { messages } from "./messages.ts";
import { sync } from "./plugin.ts";
import { repositoryRoot, validateRoots } from "./roots.ts";
import { labelPlugins } from "./switchboard.ts";

// Additive flag: explicitly saving the original checkout pins it too.
const Pinned = sync.thingValue(Panel, "pinned", { version: 1, schema: bool(), empty: false });
const Folders = sync.thingValue(Panel, "roots", { version: 1, schema: Roots, empty: [] });
// null identifies a pre-existing panel; [] means a new panel without a unique local repository.
const Initial = sync.thingValue(Panel, "initial", { version: 1, schema: union([Roots, nul()]), empty: null });
// Sessions expose live working folders. Projects store theirs in fixed session defaults.
async function panelRoot(workspace: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) {
	const machine = (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value;
	if (!machine) return;
	if ((await ctx.get(WorkspaceKindOf, { workspace })).kind.value === Project.name) {
		const { location } = await nearestDefaults(workspace, ctx);
		if (location?.kind !== "folder" || location.location.machine !== machine) return;
		return repositoryRoot(location.location.folder);
	}
	const paths = await foldersNow(await ctx.get(PlaceFoldersOf, { workspace, machine: machine as MachineId }), ctx);
	return paths.length === 1 ? repositoryRoot(paths[0]) : undefined;
}
function v8(report: Report) {
	return {
		...report,
		rows: report.rows.map(({ localHeads: _heads, worktrees, ...row }) =>
			worktrees
				? {
						...row,
						worktrees: worktrees
							.filter((tree) => !tree.prunable)
							.map(({ locked: _locked, prunable: _prunable, ...tree }) => tree),
					}
				: row,
		),
	};
}
function v6(report: Report) {
	return {
		...report,
		rows: report.rows.map(({ worktrees: _trees, localHeads: _heads, boardMissing, plugin, ...row }) =>
			plugin && !boardMissing ? { ...row, plugin } : row,
		),
	};
}
function v5({ following: _following, ...report }: Report) {
	return v6(report);
}
function v3({ focused: _focused, limited: _limited, ...report }: Report) {
	return v5(report);
}
function previous(value: Report) {
	const { roots, ...report } = v3(value);
	return { ...report, root: roots.join(" · ") };
}
export function server(scan: (roots: string[], limited?: boolean, local?: boolean) => Promise<Report>, now = Date.now) {
	return defineFacet((host) => {
		const inspect = inventoryCache(scan, now);
		thingServer(host, Panel, {
			values: [Folders, Initial, Pinned],
			making: async ({ workspace, thing }, ctx) => {
				const root = await panelRoot(workspace, ctx);
				await Initial.start(thing, root ? [root] : [], ctx);
				if (root) await Folders.start(thing, [root], ctx);
			},
			accepts: {
				1: { methods: { inspect: { args: () => ({ force: true }), result: previous } } },
				2: { methods: { inspect: { args: (args) => args, result: previous } } },
				3: { methods: { inspect: { args: (args) => args, result: v3 } } },
				4: { methods: { inspect: { args: (args) => args, result: v5 } } },
				5: { methods: { inspect: { args: (args) => args, result: v5 } } },
				6: { methods: { inspect: { args: (args) => args, result: v6 } } },
				7: { methods: { inspect: { result: v6 } } },
				8: { methods: { inspect: { result: v8 } } },
			},
			implement: ({ caller, self, thing, workspace }) => {
				const runtime = self.registry(ServerRuntime);
				const pinned = Pinned.at(self, thing);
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
					inspect: async ({ force = false, full = false, local, session }, ctx) => {
						await requireOwner(ctx);
						try {
							let roots = folders.value.value;
							const original = initial.value.value;
							const focused = original !== null;
							const automatic = usesDefault(original, roots, pinned.value.value);
							const hostSession = automatic
								? await hostingSession(
										workspace,
										(await ctx.get(WorkspaceKindOf, { workspace })).kind.value,
										session,
										ctx,
									)
								: undefined;
							if (hostSession) {
								const machine = (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value;
								const root = machine && (await sessionRoot(hostSession, machine, ctx));
								roots = root ? [root] : [];
							} else if (automatic && !roots.length) {
								const root = await panelRoot(workspace, ctx);
								if (root) roots = [root];
							}
							// An empty automatic target must never trigger broad local discovery.
							const limited = automatic ? !full : undefined;
							const report = await inspect(roots, force, limited, local ?? false);
							return {
								...report,
								following: !!hostSession,
								rows:
									local === undefined
										? report.rows
										: labelPlugins(report.rows, runtime.value.plugins.rows().all),
								focused,
								limited: local ? undefined : limited,
							};
						} catch {
							throw invalid("args", messages("unavailable"), { message: messages.message("unavailable") });
						}
					},
					configure: async ({ roots }, ctx) => {
						await requireOwner(ctx);
						const normalized = await validateRoots(roots).catch(() => {
							throw invalid("args", messages("invalidFolder"), { message: messages.message("invalidFolder") });
						});
						await pinned.update(
							() => normalized.length > 0 && usesDefault(initial.value.value, normalized, false),
							ctx,
						);
						await folders.update(() => (normalized.length ? normalized : (initial.value.value ?? [])), ctx);
						return null;
					},
				};
			},
		});
	});
}
export default server(inventory);
