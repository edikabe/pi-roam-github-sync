import { admin, arr, bool, editor, int, method, nul, obj, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { sync } from "./plugin.ts";

export type State =
	| "sync"
	| "ahead"
	| "behind"
	| "diverged"
	| "unpublished"
	| "missing"
	| "unknown"
	| "detached"
	| "empty"
	| "cloud"
	| "local"
	| "unmatched"
	| "external"
	| "error";
const Branch = obj({
	name: str(),
	active: bool(),
	state: str<State>(),
	ahead: opt(int()),
	behind: opt(int()),
	date: opt(str()),
});
const Row = obj({
	name: str(),
	private: opt(bool()),
	archived: opt(bool()),
	path: opt(str()),
	modified: opt(int()),
	untracked: opt(int()),
	branches: arr(Branch),
	status: opt(str<State>()),
});
const fields = { login: str(), time: int(), total: int(), skipped: int(), rows: arr(Row) };
const Previous = obj({ login: str(), root: str(), time: int(), total: int(), skipped: int(), rows: arr(Row) });
export const Roots = arr(str({ min: 1, max: 4096 }), { max: 32 });
const V3Snapshot = obj({ ...fields, roots: arr(str()) });
export const Snapshot = obj({ ...fields, roots: arr(str()), focused: opt(bool()), limited: opt(bool()) });
export type Line = Static<typeof Branch>;
export type Repo = Static<typeof Row>;
export type Report = Static<typeof Snapshot>;
export const Dashboard = sync.view("dashboard");
export const CACHE_MS = 120_000;
const V1 = sync.thing("panel", {
	version: 1,
	make: { atLeast: editor },
	placeAtLeast: admin,
	state: {},
	methods: { inspect: method(obj({}), Previous) },
	ticks: { read: { label: messages.message("read"), gives: ["inspect"], atLeast: { people: admin, agents: editor } } },
});

const V2 = V1.evolve((e) => e.args("inspect", obj({ force: opt(bool()) })));

const V3 = V2.evolve(
	(e) =>
		e
			.result("inspect", V3Snapshot)
			.addMethod("configure", obj({ roots: Roots }), nul())
			.addTick("setup", { label: messages.message("folders"), gives: ["read", "configure"] }),
	{ for: { setup: "people" }, atLeast: { setup: admin } },
);

export const Panel = V3.evolve((e) =>
	e.args("inspect", obj({ force: opt(bool()), full: opt(bool()) })).result("inspect", Snapshot),
);
