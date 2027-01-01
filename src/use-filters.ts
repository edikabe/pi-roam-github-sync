import { plugin, slotOf, useHost } from "@earendil-works/pi-roam/v1/web";
import { useState, useSyncExternalStore } from "react";
import { applicable, defaults, type View, ViewSchema } from "./filters.ts";
import { sync } from "./plugin.ts";

const filters = plugin(sync.name).pageSlot<View>("filters", {
	initial: defaults,
	stored: { version: 1, schema: ViewSchema },
});

export function useFilters(panel: string, login: string, roots: readonly string[], focused = false) {
	// Pi scopes stored slots to a person and browser. Each panel/account gets its own part.
	const slot = slotOf(useHost(), filters, JSON.stringify([panel, login.toLowerCase()]));
	const saved = useSyncExternalStore(slot.subscribe, slot.read);
	const view = applicable(focused && saved === defaults ? { ...defaults, scannedOnly: true } : saved, roots);
	const [unsaved, setUnsaved] = useState(false);
	function update(changes: Partial<View>) {
		setUnsaved(!slot.set(applicable({ ...view, ...changes }, roots)));
	}
	function reset() {
		slot.remove();
		setUnsaved(false);
	}
	return { view, update, reset, unsaved };
}
