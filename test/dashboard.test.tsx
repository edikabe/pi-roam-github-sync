import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, invalid } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns, standIn } from "@earendil-works/pi-roam/v1/testing/page";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { PaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { waitFor, within } from "@testing-library/dom";
import { useState } from "react";
import { Dashboard, Panel } from "../src/contract.ts";
import { messages } from "../src/messages.ts";
import web from "../src/web.tsx";

function Page() {
	const [shown, setShown] = useState(true);
	return (
		<>
			<button type="button" onClick={() => setShown(!shown)}>
				Toggle pane
			</button>
			<PaneShown value={shown}>
				<PageView current page={usePageView()} />
			</PaneShown>
		</>
	);
}
it("localizes the dashboard in place, filters clones and refreshes on demand", async () => {
	let calls = 0;
	let saved: string[] | undefined;
	const requests: boolean[] = [];
	const date = "2026-03-19T12:15:00Z";
	const pi = ids.workspace("pi"),
		panel = ids.thing("p1", Panel);
	const page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: panel, kind: Panel.name, name: "Git Sync", ticks: ["read", "setup"] }],
			},
			serve: [
				standIn(Panel, () => ({
					configure: async ({ roots }) => {
						saved = roots;
						return null;
					},
					inspect: async ({ force }) => {
						requests.push(!!force);
						if (++calls === 4)
							throw invalid("args", messages("unavailable"), { message: messages.message("unavailable") });
						return {
							login: "demo",
							total: 12345,
							roots: saved ?? ["/repos", "/dotfiles"],
							time: calls === 2 ? Date.now() - 120_001 : Date.now(),
							skipped: 1,
							rows: [
								{
									name: "example",
									private: true,
									path: "/repos/clone",
									modified: 1,
									branches: [
										{ name: "dev", active: true, state: "unpublished" },
										{ name: "main", active: false, state: "behind", behind: 2, date },
									],
								},
								{ name: "absent", private: false, status: "cloud", branches: [] },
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
	try {
		page.render(<Page />);
		await page.screen.findByText("Behind ↓2");
		page.screen.getByRole("searchbox", { name: "Search" });
		const scannedOnly = page.screen.getByRole("checkbox", { name: "In scanned folders only", checked: false });
		await page.user.click(scannedOnly);
		assert.ok(!page.screen.queryByRole("link", { name: "absent" }));
		page.screen.getByRole("button", { name: "0 Not detected" });
		page.screen.getByText("1 result");
		page.screen.getByRole("img", { name: "Active branch" });
		page.screen.getByText("1 modified file");
		page.screen.getByText(/could not read 1 folder\./);
		page.screen.getByText("@demo");
		assert.equal(page.screen.queryByText(/GitHub repositories/), null);
		page.screen.getByText("on main");
		assert.ok(!page.screen.queryByText("/repos/clone"));
		const disclosure = page.screen.getByRole("button", { name: "Details for example", expanded: false });
		const link = page.screen.getByRole("link", { name: "example" });
		await page.user.click(link);
		assert.equal(disclosure.getAttribute("aria-expanded"), "false");
		await page.user.click(page.screen.getByText("Behind ↓2"));
		assert.equal(disclosure.getAttribute("aria-expanded"), "true");
		await page.user.click(page.screen.getByText("/repos/clone"));
		assert.equal(disclosure.getAttribute("aria-expanded"), "true");
		await page.user.click(page.screen.getByText("1 modified file"));
		assert.equal(disclosure.getAttribute("aria-expanded"), "false");
		disclosure.focus();
		await page.user.keyboard("{Enter}");
		page.screen.getByText("/repos/clone");
		page.screen.getByText("Local branch only", { selector: "span" });
		const day: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "2-digit" };
		page.screen.getByText(new Date(date).toLocaleDateString("en", day));
		await page.user.click(page.screen.getByRole("button", { name: /Scan folders/ }));
		page.screen.getByRole("textbox", { name: "Scan folders" });
		page.behavior.setLanguage("fr");
		await page.screen.findByText("sur main");
		const scannedFr = page.screen.getByRole("checkbox", {
			name: "Dans les dossiers analysés uniquement",
			checked: true,
		});
		await page.user.click(scannedFr);
		page.screen.getByText("2 résultats");
		page.screen.getByRole("textbox", { name: "Dossiers analysés" });
		await page.user.click(page.screen.getByRole("button", { name: "Annuler" }));
		assert.equal(page.screen.getAllByText("En retard ↓2").length, 2);
		page.screen.getByRole("button", { name: "Détails de example", expanded: true });
		page.screen.getByRole("searchbox", { name: "Recherche" });
		page.screen.getByRole("img", { name: "Branche active" });
		page.screen.getByText("1 fichier modifié");
		page.screen.getByText(/1 dossier illisible\./);
		page.screen.getByText("@demo");
		page.screen.getByText(new Date(date).toLocaleDateString("fr", day));
		page.screen.getByText("dev");
		assert.equal(calls, 1);
		await page.screen.findByText("/repos/clone");
		page.screen.getByRole("link", { name: "absent" });
		const folders = page.screen.getByRole("combobox", { name: "Dossiers analysés" });
		await page.user.selectOptions(folders, "/repos");
		assert.ok(!page.screen.queryByRole("link", { name: "absent" }));
		await page.user.selectOptions(folders, "");
		const states = page.screen.getByRole("combobox", { name: "État" });
		await page.user.selectOptions(states, "unpublished");
		assert.equal(page.screen.queryByText("sur dev"), null);
		await page.user.selectOptions(states, "");
		await page.user.selectOptions(page.screen.getByRole("combobox", { name: "Ordre de tri" }), "name");
		assert.equal(page.screen.getAllByRole("article")[0].getAttribute("aria-label"), "absent");
		page.screen.getByRole("button", { name: /Non détectés/ }).click();
		await waitFor(() => assert.ok(!page.screen.queryByRole("article", { name: "example" })));
		await page.user.click(scannedFr);
		page.screen.getByRole("article", { name: "example" });
		assert.ok(!page.screen.queryByRole("article", { name: "absent" }));
		assert.ok(page.screen.getByRole("button", { name: /Non détectés/ }).hasAttribute("disabled"));
		assert.ok(page.screen.getByRole("option", { name: "Non détectés" }).hasAttribute("disabled"));
		await page.user.selectOptions(folders, "/dotfiles");
		page.screen.getByText("Aucun résultat pour ces filtres.");
		await page.user.selectOptions(folders, "");
		await page.user.click(scannedFr);
		await page.user.click(page.screen.getByRole("button", { name: /Non détectés/ }));
		const toggle = () => page.user.click(page.screen.getByRole("button", { name: "Toggle pane" }));
		await toggle();
		window.dispatchEvent(new window.Event("focus"));
		await toggle();
		assert.deepEqual(requests, [false]);
		page.screen.getByRole("button", { name: /Non détectés/, pressed: true });
		page.screen.getByRole("button", { name: /Actualiser/ }).click();
		await waitFor(() => assert.equal(calls, 2));
		page.behavior.setLanguage("en");
		await page.screen.findByRole("button", { name: /Not detected/, pressed: true });
		assert.ok(!page.screen.queryByText("/repos/clone"));
		assert.deepEqual(requests, [false, true]);
		await toggle();
		await toggle();
		window.dispatchEvent(new window.Event("focus"));
		await waitFor(() => assert.deepEqual(requests, [false, true, false]), { timeout: 2000 });
		await page.user.click(await page.screen.findByRole("button", { name: /Refresh/ }));
		await page.screen.findByText(/Inventory unavailable/);
		page.behavior.setLanguage("fr");
		await page.screen.findByText(/Inventaire indisponible/);
		assert.deepEqual(requests, [false, true, false, true]);
		await page.user.click(page.screen.getByRole("button", { name: /Dossiers analysés/ }));
		const editor = page.screen.getByRole("textbox", { name: "Dossiers analysés" });
		await page.user.clear(editor);
		await page.user.type(editor, "/repos{enter}/projects");
		await page.user.click(page.screen.getByRole("button", { name: "Enregistrer et analyser" }));
		await page.screen.findByRole("option", { name: "/projects" }, { timeout: 2000 });
		assert.deepEqual(saved, ["/repos", "/projects"]);
		assert.deepEqual(requests, [false, true, false, true, true]);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});

it("groups only visible clones, preserves their details and counts, and switches language without scanning", async () => {
	let calls = 0;
	const pi = ids.workspace("pi"),
		panel = ids.thing("groups", Panel);
	const page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: panel, kind: Panel.name, name: "Git Sync", ticks: ["read"] }],
			},
			serve: [
				standIn(Panel, () => ({
					configure: async () => assert.fail("Unexpected scan folder change"),
					inspect: async () => {
						calls++;
						return {
							login: "demo",
							total: 2,
							roots: ["/work", "/home"],
							time: Date.now(),
							skipped: 0,
							rows: [
								{
									name: "project",
									private: false,
									path: "/home/project",
									modified: 1,
									branches: [
										{ name: "dev", active: true, state: "sync", date: "2026-02-01T10:00:00Z" },
										{ name: "master", active: false, state: "sync" },
									],
								},
								{
									name: "alpha",
									private: true,
									path: "/work/alpha",
									modified: 0,
									branches: [{ name: "main", active: true, state: "ahead", ahead: 1 }],
								},
								{
									name: "project",
									private: false,
									path: "/work/project",
									modified: 0,
									branches: [{ name: "main", active: true, state: "behind", behind: 2 }],
								},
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
	try {
		page.render(<Page />);
		const { screen, user } = page;
		const box = await screen.findByRole("checkbox", { name: "Group by repository", checked: true });
		await user.click(box);
		assert.equal(screen.getAllByRole("link", { name: "project" }).length, 2);
		await user.click(box);
		screen.getByText("3 results");
		screen.getByRole("button", { name: "3 Clones" });
		assert.deepEqual(
			screen.getAllByRole("link").map((a: HTMLElement) => a.getAttribute("href")),
			["https://github.com/demo/alpha", "https://github.com/demo/project"],
		);
		const order = screen.getByRole("combobox", { name: "Sort order" });
		const first = () => screen.getAllByRole("article")[0].getAttribute("aria-label");
		assert.equal(order.value, "name");
		await user.click(screen.getByRole("button", { name: "Repository", pressed: true }));
		assert.equal(order.value, "nameDesc");
		assert.equal(first(), "project");
		await user.click(screen.getByRole("button", { name: "Status", pressed: false }));
		assert.equal(order.value, "priority");
		assert.equal(first(), "project");
		await user.keyboard("{Enter}");
		assert.equal(order.value, "priorityReverse");
		assert.equal(first(), "alpha");
		screen.getByText("2 clones");
		screen.getByText("1 file");
		screen.getByText("1 to review");
		screen.getByText("1 modified clone");
		const show = screen.getByRole("button", { name: "Show branches · project", expanded: false });
		assert.ok(!screen.queryByRole("region", { name: "Branches of project" }));
		await user.click(screen.getByText("2 clones"));
		assert.equal(show.getAttribute("aria-expanded"), "true");
		await user.click(show);
		assert.equal(show.getAttribute("aria-expanded"), "false");
		await user.click(show);
		await user.click(screen.getByRole("button", { name: "Local files" }));
		assert.equal(order.value, "filesDesc");
		assert.equal(first(), "project");
		const details = screen.getByRole("region", { name: "Branches of project" });
		assert.equal(show.getAttribute("aria-controls"), details.id);
		const panel = within(details);
		panel.getByText("/work/project");
		panel.getByText("/home/project");
		panel.getByText("● main");
		panel.getByText("● dev");
		panel.getByText("master");
		panel.getByText("Behind ↓2");
		panel.getByText("1 modified file");
		panel.getByText("No changes");
		assert.equal(panel.getAllByText("Last commit").length, 2);
		assert.equal(details.querySelector("time")?.dateTime, "2026-02-01T10:00:00Z");
		assert.ok(!panel.queryByText("/work/alpha"));
		page.behavior.setLanguage("fr");
		await screen.findByRole("checkbox", { name: "Grouper par dépôt", checked: true });
		screen.getByRole("region", { name: "Branches de project" });
		await user.click(screen.getByRole("button", { name: "Fichiers locaux", pressed: true }));
		assert.equal(order.value, "filesAsc");
		assert.equal(first(), "alpha");
		screen.getByText("1 fichier");
		panel.getByText("En retard ↓2");
		panel.getByText("1 fichier modifié");
		screen.getByText("1 à vérifier");
		screen.getByText("1 clone modifié");
		await user.click(screen.getByRole("button", { name: "Masquer les branches · project", expanded: true }));
		assert.ok(!screen.queryByText("/home/project"));
		screen.getByRole("button", { name: "Voir les branches · project", expanded: false });
		await user.selectOptions(screen.getByRole("combobox", { name: "Ordre de tri" }), "name");
		assert.equal(screen.getAllByRole("article")[0].getAttribute("aria-label"), "alpha");
		await user.click(screen.getByRole("button", { name: "1 Modifiés" }));
		screen.getByText("1 résultat");
		screen.getByText("/home/project");
		screen.getByText("Aucun dépôt n’a plusieurs clones dans ces résultats.");
		assert.ok(!screen.queryByText("/work/project"));
		await user.click(box);
		screen.getByRole("button", { name: "1 Modifiés", pressed: true });
		assert.equal(calls, 1);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});

it("starts locally, keeps results on GitHub failure and isolates view settings across sources", async () => {
	const pi = ids.workspace("pi"),
		panel = ids.thing("offline", Panel);
	const requests: boolean[] = [];
	const page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: panel, kind: Panel.name, name: "Git Sync", ticks: ["read"] }],
			},
			serve: [
				standIn(Panel, () => ({
					configure: async () => null,
					inspect: async ({ local }) => {
						requests.push(!!local);
						if (!local && requests.length === 2)
							throw invalid("args", messages("unavailable"), { message: messages.message("unavailable") });
						return {
							login: local ? "" : "demo",
							roots: ["/repos"],
							time: Date.now(),
							total: 1,
							skipped: 0,
							focused: true,
							rows: local
								? [
										{
											name: "sample",
											path: "/repos/sample",
											noRemote: true,
											branches: [{ name: "dev", active: true, state: "noUpstream" }],
										},
									]
								: [{ name: "online", path: "/repos/online", private: false, branches: [] }],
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
	try {
		page.render(<Page />);
		const { screen, user } = page;
		await screen.findByRole("button", { name: "Local Git", pressed: true });
		await screen.findByText("sample");
		assert.equal(screen.queryByRole("link"), null);
		await user.click(screen.getByRole("checkbox", { name: "Group by repository", checked: true }));
		page.behavior.setLanguage("fr");
		await screen.findByRole("button", { name: "Git local", pressed: true });
		screen.getByText(/Git local · Comparaison/);
		assert.deepEqual(requests, [true]);
		await user.click(screen.getByRole("button", { name: "Compte GitHub" }));
		await screen.findByText(/Inventaire indisponible/);
		await screen.findByText("sample");
		await user.click(screen.getByRole("button", { name: "Compte GitHub" }));
		await screen.findByRole("link", { name: "online" });
		screen.getByRole("checkbox", { name: "Grouper par dépôt", checked: true });
		await user.click(screen.getByRole("button", { name: "Git local" }));
		await screen.findByText("sample");
		screen.getByRole("checkbox", { name: "Grouper par dépôt", checked: false });
		assert.deepEqual(requests, [true, false, false, true]);
	} finally {
		await page.close(context);
	}
});

it("shows gated Switchboard requests on summaries and localizes worktrees without a refresh", async () => {
	const pi = ids.workspace("pi"),
		panel = ids.thing("trees", Panel);
	let calls = 0;
	const sha = "abcde123456789";
	const page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: panel, kind: Panel.name, name: "Git Sync", ticks: ["read"] }],
			},
			serve: [
				standIn(Panel, () => ({
					configure: async () => null,
					inspect: async () => {
						calls++;
						return {
							login: "demo",
							total: 2,
							roots: ["/repos"],
							time: Date.now(),
							skipped: 0,
							rows: [
								{ name: "project", group: 0, path: "/repos/first", branches: [] },
								{
									name: "project",
									group: 0,
									path: "/repos/second",
									branches: [],
									plugin: "edikabe.test",
									boardMissing: true,
									worktrees: [
										{ path: "/repos/second", main: true, branch: "integration", modified: 0, sha },
										{ path: "/repos/dev", main: false, branch: "feat/ui", modified: 1, untracked: 2 },
										{ path: "/repos/release", main: false, branch: "main" },
										{ path: "/repos/detached", main: false, sha: "1234" },
										{ path: "/repos/gone", main: false, prunable: true, branch: "gone" },
									],
								},
								{ name: "other", path: "/repos/other", branches: [], plugin: "edikabe.other" },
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
	try {
		page.render(<Page />);
		const { screen, user } = page;
		const show = await screen.findByRole("button", { name: "Show branches · project", expanded: false });
		const unavailable = () =>
			screen.getByRole("button", {
				name: /Open in Switchboard/,
				description: "Switchboard is not enabled on this Pi.",
			});
		assert.ok(unavailable().hasAttribute("disabled"));
		assert.ok(
			screen
				.getByRole("button", { name: /Open in Switchboard/, description: "The Switchboard card is unavailable." })
				.hasAttribute("disabled"),
		);
		await user.click(unavailable());
		assert.equal(show.getAttribute("aria-expanded"), "false");
		assert.equal(screen.queryByText("Worktrees"), null);
		await user.click(show);
		screen.getByRole("tab", { name: /Branches/, selected: true });
		await user.click(screen.getByRole("button", { name: "Show worktree /repos/dev" }));
		screen.getByRole("tab", { name: /Worktrees/, selected: true });
		await user.click(screen.getByRole("button", { name: "Show branch feat/ui" }));
		screen.getByRole("tab", { name: /Branches/, selected: true });
		await user.click(screen.getByRole("tab", { name: /Worktrees/ }));
		const trees = within(screen.getByRole("region", { name: "Worktrees" }));
		for (const label of [
			"TEST",
			"PROD",
			"DEV",
			"· Main worktree",
			"↳ feat/ui",
			"Detached HEAD",
			"1 modified file",
			"2 untracked files",
			"No changes",
		])
			trees.getByText(label);
		assert.equal(trees.getByTitle(sha).textContent, sha.slice(0, 8));
		await user.click(trees.getByText("Missing folder · review cleanup"));
		trees.getByText("git worktree prune --dry-run --verbose");
		assert.equal(trees.queryByRole("button", { name: "Show branch gone" }), null);
		page.behavior.setLanguage("fr");
		await screen.findByRole("region", { name: "Arbres de travail" });
		trees.getByText("HEAD détachée");
		trees.getByText("2 fichiers non suivis");
		await user.click(screen.getByRole("checkbox", { name: "Grouper par dépôt" }));
		assert.ok(
			screen
				.getByRole("button", {
					name: /Ouvrir dans Switchboard/,
					description: "Switchboard n’est pas activé sur ce Pi.",
				})
				.hasAttribute("disabled"),
		);
		assert.equal(screen.queryByText("Arbres de travail"), null);
		assert.equal(calls, 1);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
