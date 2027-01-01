import { sessionOf } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { usePageView } from "@earendil-works/pi-roam/v1/web";
import { useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";

// A project thing stays owned by the project even when opened beside a session.
export function useHostingSession() {
	const side = useSessionSide();
	const page = usePageView();
	if (!side || page.kind !== "app" || page.focus?.kind !== "workspace") return;
	const last = page.path.at(-1);
	if (last?.kind === SessionWorkspace.name && last.workspace === page.focus.workspace)
		return sessionOf(last.workspace);
}
