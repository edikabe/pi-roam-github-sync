import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { MonitoringIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { Dashboard, Panel } from "./contract.ts";
import { Screen } from "./dashboard.tsx";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	thingPage(self, Panel, {
		title: messages.message("title"),
		icon: MonitoringIcon,
		views: [
			{
				id: Dashboard,
				title: messages.message("view"),
				area: "main",
				component: Screen,
				read: [],
				keepMounted: true,
			},
		],
	});
	self.contribute(Translations, messages.translations);
});
