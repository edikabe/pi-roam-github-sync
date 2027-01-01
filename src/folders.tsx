import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { parseFolders } from "./presentation.ts";

export function Folders({
	roots,
	following,
	busy,
	onSave,
}: {
	roots: string[];
	following?: boolean;
	busy: boolean;
	onSave: (roots: string[]) => Promise<boolean>;
}) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<string>();
	const paths = parseFolders(draft ?? "");
	async function save(next: string[]) {
		if (await onSave(next)) setDraft(undefined);
	}
	return (
		<div className={styles.folderPanel}>
			<button
				type="button"
				aria-expanded={draft !== undefined}
				onClick={() => setDraft(draft === undefined ? roots.join("\n") : undefined)}
				disabled={busy}
			>
				{t("folders")} {following && `· ${t("following")}`} {draft === undefined ? "▸" : "▾"}
			</button>
			{draft !== undefined && (
				<fieldset disabled={busy}>
					{following && <p>{t("followHint")}</p>}
					<label>
						{t("foldersHint")}
						<textarea
							aria-label={t("folders")}
							spellCheck={false}
							rows={Math.min(10, Math.max(4, paths.length + 1))}
							value={draft}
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
