import { bool, obj, type Static, str } from "@earendil-works/pi-roam/v1";
import type { State } from "./contract.ts";
import { defaultOrder, type Order, readOrder } from "./sorting.ts";

export const cards = [
	["clone", "clones"],
	["sync", "synced"],
	["attention", "attention"],
	["dirty", "dirty"],
	["cloud", "notCloned"],
	["local", "local"],
] as const;
export const otherStates = [
	"noUpstream",
	"lostUpstream",
	"ahead",
	"behind",
	"diverged",
	"unpublished",
	"missing",
	"unknown",
	"detached",
	"empty",
	"unmatched",
	"external",
	"error",
] as const satisfies readonly State[];

const states = new Set<string>([...cards.map(([key]) => key), ...otherStates]);

// Only the controls belong in browser storage, never the report or the scan configuration.
export const ViewSchema = obj({
	query: str(),
	filter: str(),
	folder: str(),
	visibility: str(),
	hideArchived: bool(),
	scannedOnly: bool(),
	order: str(),
	grouped: bool(),
});
export type View = Static<typeof ViewSchema>;
export const defaults: View = {
	query: "",
	filter: "",
	folder: "",
	visibility: "",
	hideArchived: false,
	scannedOnly: false,
	order: defaultOrder,
	grouped: true,
};

// Validate the current choices on both read and edit. A hidden folder selector must
// not keep filtering out undetected repositories after the scan roots change.
export function applicable(view: View, roots: readonly string[]): View & { order: Order } {
	return {
		...view,
		filter: states.has(view.filter) && !(view.scannedOnly && view.filter === "cloud") ? view.filter : "",
		folder: roots.length > 1 && roots.includes(view.folder) ? view.folder : "",
		visibility: view.visibility === "private" || view.visibility === "public" ? view.visibility : "",
		order: readOrder(view.order),
	};
}
