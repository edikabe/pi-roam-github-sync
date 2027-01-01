import type { Repo } from "./contract.ts";

type Source = { origin: string; verdict: { kind: string }; dir: string; manifest: { name: string } | null };
// Only trust the host's selected source, never repository contents or a matching basename.
export function labelPlugins(rows: Repo[], sources: readonly Source[]): Repo[] {
	const chosen = sources.filter((s) => s.origin !== "earendil" && s.verdict.kind === "chosen");
	if (!chosen.some((s) => s.manifest?.name === "edikabe.switchboard")) return rows;
	const plugins = new Map<string, string | undefined>();
	for (const { dir, manifest } of chosen) {
		const id = manifest?.name;
		if (id && id.length <= 128 && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(id))
			plugins.set(dir, plugins.has(dir) ? undefined : id);
	}
	return rows.map((row) => {
		const plugin = row.path && plugins.get(row.path);
		return plugin ? { ...row, plugin } : row;
	});
}
