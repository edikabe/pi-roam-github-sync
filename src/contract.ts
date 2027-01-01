import {
	admin,
	arr,
	bool,
	editor,
	int,
	method,
	nul,
	obj,
	opt,
	SessionId,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { sync } from "./plugin.ts";

export type State =
	| "noUpstream"
	| "lostUpstream"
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
const rowFields = {
	name: str(),
	private: opt(bool()),
	archived: opt(bool()),
	path: opt(str()),
	modified: opt(int()),
	untracked: opt(int()),
	branches: arr(Branch),
	status: opt(str<State>()),
};
const Row = obj(rowFields);
const localFields = { ...rowFields, plugin: opt(str()), group: opt(int()), noRemote: opt(bool()) };
const LocalRow = obj(localFields);
const fields = { login: str(), time: int(), total: int(), skipped: int(), rows: arr(Row) };
const Previous = obj({ login: str(), root: str(), time: int(), total: int(), skipped: int(), rows: arr(Row) });
export const Roots = arr(str({ min: 1, max: 4096 }), { max: 32 });
const V3Snapshot = obj({ ...fields, roots: arr(str()) });
const V4Snapshot = obj({ ...fields, roots: arr(str()), focused: opt(bool()), limited: opt(bool()) });
const snapshotFields = {
	...fields,
	rows: arr(LocalRow),
	roots: arr(str()),
	focused: opt(bool()),
	limited: opt(bool()),
};
const V5Snapshot = obj(snapshotFields);
// Versions 6 and 7 share a result; v7 adds the viewing session argument.
const v6Fields = { ...snapshotFields, following: opt(bool()) };
const V6Snapshot = obj(v6Fields);
const treeFields = {
	path: str(),
	main: bool(),
	branch: opt(str()),
	sha: opt(str()),
	modified: opt(int()),
	untracked: opt(int()),
};
const v8Row = { ...localFields, boardMissing: opt(bool()), worktrees: opt(arr(obj(treeFields))) };
const V8Snapshot = obj({ ...v6Fields, rows: arr(obj(v8Row)) });
const Worktree = obj({ ...treeFields, prunable: opt(bool()), locked: opt(bool()) });
const ExtendedRow = obj({
	...v8Row,
	worktrees: opt(arr(Worktree)),
	localHeads: opt(arr(obj({ name: str(), date: str(), sha: str() }))),
});
export const Snapshot = obj({ ...v6Fields, rows: arr(ExtendedRow) });
export type Line = Static<typeof Branch>;
export type Repo = Static<typeof ExtendedRow>;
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

const V4 = V3.evolve((e) =>
	e.args("inspect", obj({ force: opt(bool()), full: opt(bool()) })).result("inspect", V4Snapshot),
);
const V5 = V4.evolve((e) =>
	e.args("inspect", obj({ force: opt(bool()), full: opt(bool()), local: opt(bool()) })).result("inspect", V5Snapshot),
);

const V6 = V5.evolve((e) => e.result("inspect", V6Snapshot));
const V7 = V6.evolve((e) =>
	e.args("inspect", obj({ force: opt(bool()), full: opt(bool()), local: opt(bool()), session: opt(SessionId) })),
);

const V8 = V7.evolve((e) => e.result("inspect", V8Snapshot));
export const Panel = V8.evolve((e) => e.result("inspect", Snapshot));
