import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns, standIn } from "@earendil-works/pi-roam/v1/testing/page";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { within } from "@testing-library/dom";
import { Dashboard, Panel } from "../src/contract.ts";
import web from "../src/web.tsx";

function Page() {
	return <PageView current page={usePageView()} />;
}

type StorageSnapshot = Record<string, string>;

// A fresh page and host each time: only the browser's persisted records cross the boundary.
async function open(
	storage: StorageSnapshot = {},
	{ login = "demo", name = "owner", id = "panel", roots = ["/a", "/b"], focused = false, language = "en" } = {},
) {
	const pi = ids.workspace("pi");
	const panel = ids.thing(id, Panel);
	let calls = 0;
	const page = await pageStandIns(
		{
			as: { person: ids.person(name), name, owner: true },
			storage,
			language,
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: panel, kind: Panel.name, name: "Git Sync", ticks: ["read"] }],
			},
			serve: [
				standIn(Panel, () => ({
					configure: async () => assert.fail("View preferences must not change the scan folders"),
					inspect: async ({ full }) => {
						calls++;
						return {
							login,
							focused,
							limited: focused ? !full : undefined,
							total: focused && !full ? 1 : 2,
							roots,
							time: Date.now(),
							skipped: 0,
							rows: [
								{
									name: "project",
									private: true,
									path: "/a/one",
									modified: 1,
									branches: [{ name: "dev", active: true, state: "behind", behind: 2 }],
								},
								{
									name: "project",
									private: true,
									path: "/a/two",
									modified: 1,
									branches: [{ name: "dev", active: true, state: "sync" }],
								},
								{ name: "unrelated", private: false, status: "cloud", branches: [] },
							],
						};
					},
				})),
			],
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "edikabe.git-sync", facet: web }],
			address: `/w/${pi}/t/${panel}?view=${Dashboard}`,
		},
		context,
	);
	page.render(<Page />);
	return { ...page, calls: () => calls, close: () => page.close(context) };
}

function snapshot(): StorageSnapshot {
	return Object.fromEntries(Object.entries(window.localStorage));
}

async function selectView() {
	const { screen, user, close, calls } = await open();
	try {
		await user.type(await screen.findByRole("searchbox"), "dev");
		await user.selectOptions(screen.getByRole("combobox", { name: "Scan folders" }), "/a");
		await user.selectOptions(screen.getByRole("combobox", { name: "Visibility" }), "private");
		await user.selectOptions(screen.getByRole("combobox", { name: "Sort order" }), "filesAsc");
		screen.getByRole("button", { name: "Local files", pressed: true });
		for (const name of ["In scanned folders only", "Hide archived repositories"]) {
			await user.click(screen.getByRole("checkbox", { name }));
		}
		await user.click(screen.getByRole("button", { name: "2 Modified" }));
		screen.getByRole("button", { name: "Show branches · project" });
		assert.equal(calls(), 1);
		const stored = snapshot();
		assert.ok(!JSON.stringify(stored).includes("unrelated"));
		return stored;
	} finally {
		await close();
	}
}

it("restores the full view on a fresh page in French and can clear it without scanning", async () => {
	const stored = await selectView();
	const { screen, user, close, calls } = await open(stored, { login: "Demo", language: "fr" });
	let cleared: StorageSnapshot;
	try {
		await screen.findByRole("button", { name: "Voir les branches · project" });
		assert.equal(screen.getByRole("searchbox").value, "dev");
		screen.getByRole("button", { name: "2 Modifiés", pressed: true });
		assert.equal(screen.getByRole("combobox", { name: "Dossiers analysés" }).value, "/a");
		assert.equal(screen.getByRole("combobox", { name: "Visibilité" }).value, "private");
		assert.equal(screen.getByRole("combobox", { name: "Ordre de tri" }).value, "filesAsc");
		screen.getByRole("button", { name: "Fichiers locaux", pressed: true });
		for (const name of ["Dans les dossiers analysés uniquement", "Masquer les archives", "Grouper par dépôt"]) {
			screen.getByRole("checkbox", { name, checked: true });
		}
		assert.ok(!screen.queryByRole("link", { name: "unrelated" }));
		await user.click(screen.getByRole("button", { name: "Réinitialiser la vue" }));
		screen.getByText("3 résultats");
		assert.equal(calls(), 1);
		cleared = snapshot();
	} finally {
		await close();
	}
	const next = await open(cleared);
	try {
		await next.screen.findByText("3 results");
		assert.equal(next.screen.getByRole("searchbox").value, "");
		next.screen.getByRole("checkbox", { name: "Group by repository", checked: true });
		assert.equal(next.screen.getByRole("combobox", { name: "Sort order" }).value, "name");
	} finally {
		await next.close();
	}
});

it("defaults to grouping, remembers an explicit flat view and resets to grouping", async () => {
	const first = await open();
	let stored: StorageSnapshot;
	try {
		const box = await first.screen.findByRole("checkbox", { name: "Group by repository", checked: true });
		await first.user.click(box);
		await first.user.type(first.screen.getByRole("searchbox"), "proj");
		stored = snapshot();
	} finally {
		await first.close();
	}
	const second = await open(stored);
	try {
		await second.screen.findByRole("checkbox", { name: "Group by repository", checked: false });
		assert.equal(second.screen.getAllByRole("link", { name: "project" }).length, 2);
		assert.equal(second.screen.getByRole("searchbox").value, "proj");
		await second.user.click(second.screen.getByRole("button", { name: "Reset view" }));
		second.screen.getByRole("checkbox", { name: "Group by repository", checked: true });
		second.screen.getByRole("button", { name: "Show branches · project" });
		assert.equal(second.calls(), 1);
	} finally {
		await second.close();
	}
});

it("starts fresh without reading or overwriting GitHub Sync filters", async () => {
	const stored = await selectView();
	const key = Object.keys(stored).find((key) => key.includes("edikabe.git-sync.filters"));
	assert.ok(key);
	const legacy = key.replace("edikabe.git-sync", "edikabe.github-sync");
	const page = await open({ [legacy]: stored[key] });
	try {
		const search = await page.screen.findByRole("searchbox");
		assert.equal(search.value, "");
		await page.user.type(search, "abc");
		assert.equal(snapshot()[legacy], stored[key]);
		assert.ok(snapshot()[key]);
	} finally {
		await page.close();
	}
});

it("isolates people, panels and accounts and ignores a removed folder", async () => {
	const stored = await selectView();
	for (const options of [{ login: "other" }, { id: "elsewhere" }, { name: "second" }]) {
		const page = await open(stored, options);
		try {
			await page.screen.findByText("3 results");
			assert.equal(page.screen.getByRole("searchbox").value, "");
		} finally {
			await page.close();
		}
	}
	const page = await open(stored, { roots: ["/b", "/c"] });
	try {
		await page.screen.findByRole("checkbox", { name: "Group by repository", checked: true });
		assert.equal(page.screen.getByRole("combobox", { name: "Scan folders" }).value, "");
		assert.equal(page.screen.getByRole("searchbox").value, "dev");
	} finally {
		await page.close();
	}
});

it("keeps working with a damaged record or denied browser writes and translates the warning", async () => {
	const stored = await selectView();
	const key = Object.keys(stored).find((key) => key.includes("edikabe.git-sync.filters"));
	assert.ok(key);
	const { screen, user, close, behavior } = await open({ ...stored, [key]: "{" });
	const proto = Object.getPrototypeOf(window.localStorage);
	const original = proto.setItem;
	try {
		await screen.findByText("3 results");
		proto.setItem = () => {
			throw new Error("Unavailable");
		};
		await user.click(screen.getByRole("button", { name: "2 Modified" }));
		screen.getByText("2 results");
		screen.getByText(/Browser storage unavailable/);
		behavior.setLanguage("fr");
		await screen.findByText(/Stockage du navigateur indisponible/);
		proto.setItem = original;
		await user.click(screen.getByRole("button", { name: "2 Modifiés" }));
		assert.ok(!screen.queryByRole("alert"));
	} finally {
		proto.setItem = original;
		await close();
	}
});

it("keeps all three clickable labels together and accessible after a language switch", async () => {
	const { screen, user, behavior, calls, close } = await open({}, { roots: ["/a"] });
	try {
		const options = await screen.findByRole("group", { name: "Display options" });
		assert.equal(within(options).getAllByRole("checkbox").length, 3);
		assert.equal(screen.queryByRole("combobox", { name: "Scan folders" }), null);
		for (const name of ["In scanned folders only", "Hide archived repositories", "Group by repository"]) {
			const label = within(options).getByText(name, { selector: "label" });
			await user.click(label);
			within(options).getByRole("checkbox", { name, checked: name !== "Group by repository" });
		}
		assert.equal(screen.getAllByRole("link", { name: "project" }).length, 2);
		await user.selectOptions(screen.getByRole("combobox", { name: "Sort order" }), "filesDesc");
		behavior.setLanguage("fr");
		const translated = await screen.findByRole("group", { name: "Options d’affichage" });
		const box = within(translated).getByRole("checkbox", { name: "Grouper par dépôt", checked: false });
		box.focus();
		await user.keyboard(" ");
		screen.getByRole("button", { name: "Voir les branches · project" });
		const order = screen.getByRole("combobox", { name: "Ordre de tri" });
		assert.equal(order.title, "Le plus de fichiers");
		await user.type(screen.getByRole("searchbox"), "no-match");
		screen.getByText("0 résultat");
		await user.selectOptions(order, "nameDesc");
		assert.equal(order.title, "Nom Z–A");
		await user.click(screen.getByRole("button", { name: "Réinitialiser la vue" }));
		assert.equal(order.value, "name");
		screen.getByText("3 résultats");
		assert.equal(calls(), 1);
	} finally {
		await close();
	}
});
it("starts checked on a focused panel, expands on demand and honors a saved opt-out", async () => {
	const opts = { focused: true, roots: ["/a"] };
	const page = await open({}, opts);
	let stored: StorageSnapshot;
	try {
		const box = await page.screen.findByRole("checkbox", { name: "In scanned folders only", checked: true });
		assert.equal(page.calls(), 1);
		await page.user.click(box);
		await page.screen.findByText("@demo · 2 GitHub repositories");
		assert.equal(page.calls(), 2);
		stored = snapshot();
	} finally {
		await page.close();
	}
	const next = await open(stored, opts);
	try {
		await next.screen.findByText("@demo · 2 GitHub repositories");
		const box = next.screen.getByRole("checkbox", { name: "In scanned folders only", checked: false });
		await next.user.click(box);
		await next.screen.findByText("@demo · 1 GitHub repository");
		assert.equal(next.calls(), 3);
	} finally {
		await next.close();
	}
});
