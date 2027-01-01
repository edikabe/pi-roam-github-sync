import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { parseFolders } from "./presentation.ts";

export function Folders({
	roots,
	following,
	inSession,
	busy,
	onSave,
}: {
	roots: string[];
	following?: boolean;
	inSession?: boolean;
	busy: boolean;
	onSave: (roots: string[]) => Promise<boolean>;
}) {
	const { t } = useMessages(messages);
	// Keep untouched editors live, but never overwrite an edit in progress.
	const [draft, setDraft] = useState<string | null>();
	const text = draft ?? roots.join("\n");
	const paths = parseFolders(text);
	async function save(next: string[]) {
		if (await onSave(next)) setDraft(undefined);
	}
	return (
		<div className={styles.folderPanel}>
			<button
				type="button"
				aria-expanded={draft !== undefined}
				onClick={() => setDraft(draft === undefined ? null : undefined)}
				disabled={busy}
			>
				{t("folders")} {following ? `· ${t("following")}` : inSession ? `· ${t("manual")}` : null}{" "}
				{draft === undefined ? "▸" : "▾"}
			</button>
			{draft !== undefined && (
				<fieldset disabled={busy}>
					{(following || inSession) && <p>{following ? t("followHint") : t("manualHint")}</p>}
					<label>
						{t("foldersHint")}
						<textarea
							aria-label={t("folders")}
							spellCheck={false}
							rows={Math.min(10, Math.max(4, paths.length + 1))}
							value={text}
							onChange={(event) => setDraft(event.target.value)}
						/>
					</label>
					<div>
						<button type="button" disabled={!paths.length || paths.length > 32} onClick={() => save(paths)}>
							{t("save")}
						</button>
						<button type="button" onClick={() => save([])}>
							{t("reset")}
						</button>
						<button type="button" onClick={() => setDraft(undefined)}>
							{t("cancel")}
						</button>
					</div>
				</fieldset>
			)}
		</div>
	);
}
