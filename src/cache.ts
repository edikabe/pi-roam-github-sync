import { CACHE_MS, type Report } from "./contract.ts";

// Reuse a scan only for identical roots, including during concurrent refreshes.
export function inventoryCache(scan: (roots: string[], limited?: boolean) => Promise<Report>, now: () => number) {
	let cached: { key: string; report: Report; expires: number } | undefined;
	const running = new Map<string, Promise<Report>>();
	return (roots: string[], force = false, limited?: boolean) => {
		const key = JSON.stringify([roots, limited]);
		const pending = running.get(key);
		if (pending) return pending;
		if (!force && cached?.key === key && now() < cached.expires) return cached.report;
		cached = undefined;
		const request = scan(roots, limited)
			.then((report) => {
				cached = { key, report, expires: now() + CACHE_MS };
				return report;
			})
			.finally(() => running.delete(key));
		running.set(key, request);
		return request;
	};
}
