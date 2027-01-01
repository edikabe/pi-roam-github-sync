import type { Line, Repo } from "./contract.ts";
export type Tree = NonNullable<Repo["worktrees"]>[number];
export function compactPath(tree: Tree, primary?: string) {
	if (tree.main) return tree.path.split("/").at(-1) || tree.path;
	return primary && tree.path.startsWith(`${primary}/`) ? tree.path.slice(primary.length + 1) : tree.path;
}
export function associations(row: Repo) {
	const trees = row.worktrees ?? [];
	const byName = new Map<string, { name: string; line?: Line; date?: string; trees: Tree[] }>();
	for (const line of row.branches) byName.set(line.name, { name: line.name, line, date: line.date, trees: [] });
	for (const head of row.localHeads ?? [])
		if (!byName.has(head.name)) byName.set(head.name, { name: head.name, date: head.date, trees: [] });
	for (const tree of trees) {
		if (!tree.branch || tree.prunable) continue;
		const entry = byName.get(tree.branch) ?? { name: tree.branch, trees: [] as Tree[] };
		entry.trees.push(tree);
		byName.set(tree.branch, entry);
	}
	return { branches: [...byName.values()], trees, primary: trees.find((tree) => tree.main)?.path };
}
