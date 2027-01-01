import { sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useRef } from "react";

// Location is an invalidation signal only. The server independently resolves the checkout.
export function FollowLocation({
	workspace,
	active,
	onMove,
}: {
	workspace: WorkspaceId;
	active: boolean;
	onMove: () => void;
}) {
	const location = useConversationLocation(sessionOf(workspace), undefined);
	const key =
		location.kind === "ready" ? JSON.stringify([location.chosen?.machine, location.chosen?.folder]) : undefined;
	const seen = useRef<string | undefined>(undefined);
	useEffect(() => {
		if (key === undefined) return;
		if (seen.current === undefined) {
			seen.current = key;
			return;
		}
		if (!active || seen.current === key) return;
		seen.current = key;
		onMove();
	}, [active, key, onMove]);
	return null;
}
