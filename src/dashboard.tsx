import { isChordError, type MessageData } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	messageOf,
	type ThingViewProps,
	useAction,
	useMessages,
	useMessageText,
} from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { useEffect, useEffectEvent, useState } from "react";
import { CACHE_MS, type Panel, type Report, type State } from "./contract.ts";
import styles from "./dashboard.module.css";
import { Folders } from "./folders.tsx";
import { messages } from "./messages.ts";
import { inRoot, inScannedFolders, matches, summary } from "./presentation.ts";
import { RepositoryList } from "./repository-list.tsx";

export function Screen({ held }: ThingViewProps<typeof Panel>) {
	const { t, locale } = useMessages(messages);
	const action = useAction(held);
	// useAction keeps the last error as text. Keep its message too so a visible refusal follows language changes.
	const messageText = useMessageText();
	const [failure, setFailure] = useState<MessageData>();
	const [report, setReport] = useState<Report>();
	const read = held.can.read;
	const setup = held.can.setup;
	async function refresh(force: boolean, roots?: string[]) {
		if (!read || (roots && !setup)) return false;
		const result = await action.run(async (ctx) => {
			try {
				if (roots && setup) {
					await setup.configure({ roots }, ctx);
					setReport(undefined);
				}
				setReport(await read.inspect({ force }, ctx));
			} catch (error) {
				if (isChordError(error) && error.code === "forbidden") setReport(undefined);
				setFailure(messageOf(error));
				throw error;
			}
		});
		return result.kind === "done";
	}
	const shown = usePaneShown();
	const load = useEffectEvent(() => {
		if (action.pending) return;
		const age = report ? Date.now() - report.time : Infinity;
		if (!action.error && age >= 0 && age < CACHE_MS) return;
		refresh(false);
	});
	const allowed = !!read;
	useEffect(() => {
		if (!allowed || !shown) return;
		// A tab switch may fire visibilitychange and focus together. Only check the visible pane.
		let timer: ReturnType<typeof setTimeout> | undefined;
		function resume() {
			clearTimeout(timer);
			if (!document.hidden) timer = setTimeout(() => load(), 0);
		}
		resume();
		window.addEventListener("focus", resume);
		document.addEventListener("visibilitychange", resume);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("focus", resume);
			document.removeEventListener("visibilitychange", resume);
		};
	}, [allowed, shown]);
	if (!read) return <p lang={locale}>{t("ownerOnly")}</p>;
	return (
		<div className={styles.dashboard} lang={locale}>
			<div className={styles.toolbar}>
				<div>
					<strong>{report ? `@${report.login} · ${t("repositories", report.total)}` : t("title")}</strong>
					<div className={styles.sub}>
						{report ? `${t("locations", report.roots.length)} · ${t("snapshot", report.time)}` : t("personal")}
					</div>
				</div>
				<button type="button" disabled={action.pending} onClick={() => refresh(true)}>
					{action.pending ? t("checking") : `↻ ${t("refresh")}`}
				</button>
			</div>
			{setup && report && (
				<Folders roots={report.roots} busy={action.pending} onSave={(roots) => refresh(true, roots)} />
			)}
			<ErrorLine text={action.error && failure ? messageText(failure) : action.error} />
			{report && <Inventory key={report.login} report={report} />}
		</div>
	);
}
const cards = [
	["clone", "clones"],
	["sync", "synced"],
	["attention", "attention"],
	["dirty", "dirty"],
	["cloud", "notCloned"],
	["local", "local"],
] as const;
const otherStates = [
	"ahead",
	"behind",
	"diverged",
	"unpublished",
	"missing",
	"unknown",
	"detached",
	"empty",
	"unmatched",
	"external",
	"error",
] as const satisfies readonly State[];
function Inventory({ report }: { report: Report }) {
	const { t, locale } = useMessages(messages);
	const [query, search] = useState("");
	const [filter, select] = useState("");
	const [folder, choose] = useState("");
	const root = report.roots.includes(folder) ? folder : "";
	const [visibility, restrict] = useState("");
	const [hide, hideArchives] = useState(false);
	const [scannedOnly, setScannedOnly] = useState(false);
	const [order, setOrder] = useState("priority");
	const [grouped, setGrouped] = useState(false);
	const rows = report.rows.filter(
		(r) =>
			inRoot(r.path, root) &&
			(!scannedOnly || inScannedFolders(r, report.roots)) &&
			(!hide || !r.archived) &&
			(!visibility || r.private === (visibility === "private")) &&
			[r.name, r.path, ...r.branches.map((b) => b.name)].some((x) =>
				x?.toLowerCase().includes(query.trim().toLowerCase()),
			),
	);
	const shown = rows.filter((r) => matches(r, filter));
	shown.sort((a, b) => {
		const rank = order === "priority" ? summary(a).rank - summary(b).rank : 0;
		return rank || a.name.localeCompare(b.name, locale);
	});
	return (
		<>
			{report.skipped > 0 && <div role="alert">{t("partial", report.skipped)}</div>}
			<div className={styles.cards}>
				{cards.map(([key, title]) => (
					<button
						type="button"
						key={key}
						data-filter={key}
						disabled={scannedOnly && key === "cloud"}
						aria-pressed={key === filter}
						onClick={() => select(key === filter ? "" : key)}
					>
						<strong>{t("count", rows.filter((r) => matches(r, key)).length)}</strong> {t(title)}
					</button>
				))}
			</div>
			<div className={styles.filters}>
				<input
					type="search"
					aria-label={t("search")}
					placeholder={t("searchHint")}
					value={query}
					onChange={(e) => search(e.target.value)}
				/>
				<select aria-label={t("state")} value={filter} onChange={(e) => select(e.target.value)}>
					<option value="">{t("allStates")}</option>
					{cards.map(([key, title]) => (
						<option key={key} value={key} disabled={scannedOnly && key === "cloud"}>
							{t(title)}
						</option>
					))}
					{otherStates.map((key) => (
						<option key={key} value={key}>
							{t(key)}
						</option>
					))}
				</select>
				{report.roots.length > 1 && (
					<select aria-label={t("folders")} value={root} onChange={(e) => choose(e.target.value)}>
						<option value="">{t("allFolders")}</option>
						{report.roots.map((path) => (
							<option key={path} value={path}>
								{path}
							</option>
						))}
					</select>
				)}
				<select aria-label={t("visibility")} value={visibility} onChange={(e) => restrict(e.target.value)}>
					<option value="">{t("allVisibility")}</option>
					<option value="private">{t("privateRepos")}</option>
					<option value="public">{t("publicRepos")}</option>
				</select>
				<label>
					<input
						type="checkbox"
						checked={scannedOnly}
						onChange={(e) => {
							setScannedOnly(e.target.checked);
							if (e.target.checked && filter === "cloud") select("");
						}}
					/>
					{t("scannedOnly")}
				</label>
				<label>
					<input type="checkbox" checked={hide} onChange={(e) => hideArchives(e.target.checked)} />{" "}
					{t("hideArchived")}
				</label>
			</div>
			{filter === "cloud" && <div className={styles.sub}>{t("scopeHint")}</div>}
			<div className={styles.listBar}>
				<span>{t("results", shown.length)}</span>
				<label>
					<input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
					{t("groupByRepo")}
				</label>
				<select aria-label={t("order")} value={order} onChange={(e) => setOrder(e.target.value)}>
					<option value="priority">{t("priority")}</option>
					<option value="name">{t("alphabetical")}</option>
				</select>
			</div>
			<RepositoryList report={report} shown={shown} filter={filter} grouped={grouped} />
		</>
	);
}
