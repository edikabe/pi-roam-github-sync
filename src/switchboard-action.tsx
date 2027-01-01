import { agentTool, type SessionId, uuidv7 } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, useAction, useHeld, useMessages, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { ToolCards } from "@earendil-works/pi-roam/v1/web/transcript";
import { useId, useState } from "react";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { useHostingSession } from "./use-hosting-session.ts";

function Disabled({ reason }: { reason: "switchMissing" | "switchCardMissing" | "switchSession" | "switchSender" }) {
	const { t } = useMessages(messages);
	const id = useId();
	return (
		<div className={styles.switchboard}>
			<button type="button" disabled aria-label={t("openSwitch")} title={t(reason)} aria-describedby={id}>
				⇄ <span>Switchboard</span>
			</button>
			<small id={id}>{t(reason)}</small>
		</div>
	);
}

export function Switchboard({ plugin, boardMissing }: { plugin: string; boardMissing?: boolean }) {
	const session = useHostingSession();
	const cards = useRegistry(ToolCards);
	if (boardMissing) return <Disabled reason="switchMissing" />;
	if (!cards?.has(agentTool("edikabe.switchboard.tools", "show"))) return <Disabled reason="switchCardMissing" />;
	if (!session) return <Disabled reason="switchSession" />;
	return <Request key={`${session}:${plugin}`} session={session} plugin={plugin} />;
}
function Request({ session, plugin }: { session: SessionId; plugin: string }) {
	const main = useMainConversation(session);
	const feed = useHeld(
		AgentConversation,
		main.kind === "ready" ? { session, conversation: main.main } : undefined,
		[],
	);
	const held = feed.kind === "ready" ? feed.held : undefined;
	const action = useAction(held);
	const sender = held?.can.send;
	const { t } = useMessages(messages);
	const [state, set] = useState<"closed" | "confirm" | "sent">("closed");
	if (!sender) return <Disabled reason="switchSender" />;
	const prompt = t("switchRequest", plugin);
	return (
		<div className={styles.switchboard}>
			{state === "sent" ? (
				<output>{t("sentSwitch")}</output>
			) : state === "closed" ? (
				<button type="button" aria-label={t("openSwitch")} title={t("openSwitch")} onClick={() => set("confirm")}>
					⇄ <span>Switchboard</span>
				</button>
			) : (
				<>
					<p>{prompt}</p>
					<button
						type="button"
						disabled={action.pending}
						onClick={async () => {
							const result = await action.run((ctx) =>
								sender.submit({ parts: [prompt], whenBusy: "followUp", requestId: uuidv7() }, ctx),
							);
							if (result.kind === "done") set("sent");
						}}
					>
						{t("askSwitch")}
					</button>
					<button type="button" disabled={action.pending} onClick={() => set("closed")}>
						{t("cancel")}
					</button>
					<ErrorLine text={action.error} />
				</>
			)}
		</div>
	);
}
