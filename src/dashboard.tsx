import { isChordError, type MessageData } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	messageOf,
	type ThingViewProps,
	useAction,
	useMe,
	useMessages,
	useMessageText,
} from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { useEffect, useEffectEvent, useState } from "react";
import { CACHE_MS, type Panel, type Report } from "./contract.ts";
import styles from "./dashboard.module.css";
import { cards, otherStates } from "./filters.ts";
import { Folders } from "./folders.tsx";
import { messages } from "./messages.ts";
import { inRoot, inScannedFolders, matches, summary } from "./presentation.ts";
import { RepositoryList } from "./repository-list.tsx";
import { useFilters } from "./use-filters.ts";

export function Screen({ thing, held }: ThingViewProps<typeof Panel>) {
	const { t, locale } = useMessages(messages);
	const action = useAction(held);
	// Wait for the person before showing results: stored slots need that identity on first read.
	const me = useMe();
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
			{report && me && <Inventory key={report.login} panel={thing} report={report} />}
		</div>
	);
}

function Inventory({ panel, report }: { panel: string; report: Report }) {
	const { t, locale } = useMessages(messages);
	const { view, update, reset, unsaved } = useFilters(panel, report.login, report.roots);
	const { query, filter, folder, visibility, hideArchived, scannedOnly, order, grouped } = view;
	const rows = report.rows.filter(
		(r) =>
			inRoot(r.path, folder) &&
			(!scannedOnly || inScannedFolders(r, report.roots)) &&
			(!hideArchived || !r.archived) &&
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
						onClick={() => update({ filter: key === filter ? "" : key })}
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
					onChange={(e) => update({ query: e.target.value })}
				/>
				<select aria-label={t("state")} value={filter} onChange={(e) => update({ filter: e.target.value })}>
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
					<select aria-label={t("folders")} value={folder} onChange={(e) => update({ folder: e.target.value })}>
						<option value="">{t("allFolders")}</option>
						{report.roots.map((path) => (
							<option key={path} value={path}>
								{path}
							</option>
						))}
					</select>
				)}
				<select
					aria-label={t("visibility")}
					value={visibility}
					onChange={(e) => update({ visibility: e.target.value })}
				>
					<option value="">{t("allVisibility")}</option>
					<option value="private">{t("privateRepos")}</option>
					<option value="public">{t("publicRepos")}</option>
				</select>
				<label>
					<input
						type="checkbox"
						checked={scannedOnly}
						onChange={(e) => update({ scannedOnly: e.target.checked })}
					/>
					{t("scannedOnly")}
				</label>
				<label>
					<input
						type="checkbox"
						checked={hideArchived}
						onChange={(e) => update({ hideArchived: e.target.checked })}
					/>{" "}
					{t("hideArchived")}
				</label>
				<button type="button" onClick={reset}>
					{t("resetView")}
				</button>
			</div>
			{unsaved && <div role="alert">{t("filtersNotSaved")}</div>}
			{filter === "cloud" && <div className={styles.sub}>{t("scopeHint")}</div>}
			<div className={styles.listBar}>
				<span>{t("results", shown.length)}</span>
				<label>
					<input type="checkbox" checked={grouped} onChange={(e) => update({ grouped: e.target.checked })} />
					{t("groupByRepo")}
				</label>
				<select aria-label={t("order")} value={order} onChange={(e) => update({ order: e.target.value })}>
					<option value="priority">{t("priority")}</option>
					<option value="name">{t("alphabetical")}</option>
				</select>
			</div>
			<RepositoryList report={report} shown={shown} filter={filter} grouped={grouped} />
		</>
	);
}
