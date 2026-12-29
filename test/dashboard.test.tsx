import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, invalid } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns, standIn } from "@earendil-works/pi-roam/v1/testing/page";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { PaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { waitFor } from "@testing-library/dom";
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
				things: [{ thing: panel, kind: Panel.name, name: "GitHub Sync", ticks: ["read", "setup"] }],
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
			facets: [{ name: "edikabe.github-sync", facet: web }],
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
		page.screen.getByText("@demo · 12,345 GitHub repositories");
		page.screen.getByText("on main");
		assert.ok(!page.screen.queryByText("/repos/clone"));
		await page.user.click(page.screen.getByRole("button", { name: "Details for example", expanded: false }));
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
		page.screen.getByText("@demo · 12 345 dépôts GitHub");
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
		page.screen.getByText("sur dev");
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
