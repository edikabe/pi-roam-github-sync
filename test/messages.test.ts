import assert from "node:assert/strict";
import { it } from "node:test";
import { createLanguage } from "@earendil-works/pi-roam/v1";
import { messages } from "../src/messages.ts";

it("renders the same server messages for English and French readers without fallback", () => {
	const translate = (locale: string) =>
		messages.in(
			createLanguage(locale, { catalogs: new Map(), own: new Map(), locales: ["en", "fr"] }, (report) =>
				assert.fail(JSON.stringify(report)),
			),
		);
	const en = translate("en");
	const fr = translate("fr");
	assert.match(en("switchRequest", "edikabe.craft"), /edikabe.craft.*Do not switch/);
	assert.match(fr("switchRequest", "edikabe.craft"), /edikabe.craft.*Ne bascule/);
	assert.match(en("followHint"), /Use defaults/);
	assert.match(fr("followHint"), /Par défaut/);
	assert.equal(en("manual"), "Manual");
	assert.equal(fr("manual"), "Manuel");
	const denial = messages.message("ownerOnly");
	const failure = messages.message("unavailable");
	assert.equal(messages.in(undefined).render(denial), en.render(denial));
	assert.match(en.render(denial), /Only the Pi owner/);
	assert.match(fr.render(denial), /propriétaire de Pi/);
	assert.match(en.render(failure), /Inventory unavailable/);
	assert.match(fr.render(failure), /Inventaire indisponible/);
	assert.equal(en("repositories", 1), "1 GitHub repository");
	assert.equal(fr("repositories", 1), "1 dépôt GitHub");
	assert.equal(en("results", 0), "0 results");
	assert.equal(fr("results", 0), "0 résultat");
	assert.equal(en("changedClones", 2), "2 modified clones");
	assert.equal(fr("changedClones", 2), "2 clones modifiés");
	assert.equal(en("cloneCount", 1), "1 clone");
	assert.equal(fr("cloneCount", 1), "1 clone");
	assert.equal(en("displayOptions"), "Display options");
	assert.equal(fr("displayOptions"), "Options d’affichage");
	assert.equal(en("fileCount", 1), "1 file");
	assert.equal(fr("fileCount", 2), "2 fichiers");
	assert.equal(en("untracked", 2), "2 untracked files");
	assert.equal(fr("untracked", 2), "2 fichiers non suivis");
});

it("keeps English and French message keys, kinds and argument counts aligned", () => {
	const [en, fr] = messages.translations;
	assert.equal(en.locale, "en");
	assert.equal(fr.locale, "fr");
	const signatures = (catalog: typeof en) =>
		Object.fromEntries(
			Object.entries(catalog.messages).map(([key, value]) => [
				key,
				typeof value === "function" ? value.length : typeof value,
			]),
		);
	assert.deepEqual(signatures(fr), signatures(en));
});
