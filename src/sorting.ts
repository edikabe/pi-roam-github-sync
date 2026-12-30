import type { Repo } from "./contract.ts";
import { groupByRepository, summary } from "./presentation.ts";

// Keep the two original preference values, name and priority, readable in both versions.
export const columns = [
	{ label: "repo", first: "name", reverse: "nameDesc" },
	{ label: "state", first: "priority", reverse: "priorityReverse" },
	{ label: "files", first: "filesDesc", reverse: "filesAsc" },
] as const;
export const orders = columns.flatMap(({ first, reverse }) => [first, reverse]);
export type Order = (typeof orders)[number];
export const defaultOrder: Order = "name";

export function readOrder(value: string): Order {
	return orders.find((order) => order === value) ?? defaultOrder;
}

export function nextOrder(column: (typeof columns)[number], current: Order): Order {
	return current === column.first ? column.reverse : column.first;
}

// Unknown counts (e.g. a repository not detected locally) are not zero changes.
export function fileCount(rows: readonly Repo[]): number | undefined {
	let count = 0;
	for (const row of rows) {
		if (row.modified === undefined && row.untracked === undefined) return undefined;
		count += (row.modified ?? 0) + (row.untracked ?? 0);
	}
	return count;
}

export function sortedResults(
	rows: readonly Repo[],
	grouped: boolean,
	order: Order,
	locale: string | undefined,
): Repo[][] {
	const groups = grouped ? groupByRepository(rows) : rows.map((row) => [row]);
	const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
	function score(group: Repo[]) {
		switch (order) {
			case "priority":
			case "priorityReverse": {
				// The same most urgent clone represents a group in both directions.
				const rank = group.reduce((best, row) => Math.min(best, summary(row).rank), Infinity);
				return order === "priority" ? rank : -rank;
			}
			case "filesDesc":
			case "filesAsc": {
				const count = fileCount(group);
				if (count === undefined) return Infinity;
				return order === "filesDesc" ? -count : count;
			}
			default:
				return 0;
		}
	}
	const direction = order === "nameDesc" ? -1 : 1;
	return groups
		.map((group) => ({ group, score: score(group) }))
		.sort(
			(a, b) =>
				(a.score === b.score ? 0 : a.score - b.score) ||
				direction * collator.compare(a.group[0].name, b.group[0].name) ||
				collator.compare(a.group[0].path ?? "", b.group[0].path ?? ""),
		)
		.map(({ group }) => group);
}
