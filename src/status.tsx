import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Line, Repo, State } from "./contract.ts";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
export function LocalFiles({ row }: { row: Pick<Repo, "modified" | "untracked"> }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.files} data-dirty={!!(row.modified || row.untracked)}>
			{row.modified || row.untracked ? (
				<>
					{!!row.modified && <span>{t("modified", row.modified)}</span>}
					{!!row.untracked && <span>{t("untracked", row.untracked)}</span>}
				</>
			) : row.modified !== undefined ? (
				t("clean")
			) : (
				"—"
			)}
		</div>
	);
}

export function Badge({ state, line }: { state: State; line?: Line }) {
	const { t } = useMessages(messages);
	return (
		<span className={styles.badge} data-state={state}>
			{t(state)}
			{line?.ahead ? ` ↑${t("count", line.ahead)}` : ""}
			{line?.behind ? ` ↓${t("count", line.behind)}` : ""}
		</span>
	);
}
export function CommitDate({ date }: { date?: string }) {
	const { t } = useMessages(messages);
	if (!date || Number.isNaN(Date.parse(date))) return <span>{date ?? "—"}</span>;
	return (
		<time title={t("commitTime", date)} dateTime={date}>
			{t("commitDate", date)}
		</time>
	);
}
