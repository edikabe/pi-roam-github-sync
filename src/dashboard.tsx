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
import { useEffect, useEffectEvent, useId, useState } from "react";
import { CACHE_MS, type Line, type Panel, type Repo, type Report, type State } from "./contract.ts";
import styles from "./dashboard.module.css";
import { Folders } from "./folders.tsx";
import { messages } from "./messages.ts";
import { dirty, inRoot, inScannedFolders, matches, summary } from "./presentation.ts";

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
	const seen = new Set<string>();
	const duplicates = new Set<string>();
	for (const row of report.rows) {
		if (seen.has(row.name)) duplicates.add(row.name);
		seen.add(row.name);
	}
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
				<select aria-label={t("order")} value={order} onChange={(e) => setOrder(e.target.value)}>
					<option value="priority">{t("priority")}</option>
					<option value="name">{t("alphabetical")}</option>
				</select>
			</div>
			{!shown.length ? (
				<p className={styles.empty}>{t("noResults")}</p>
			) : (
				<div className={styles.list}>
					<div className={styles.head}>
						<span>{t("repo")}</span>
						<span>{t("state")}</span>
						<span>{t("files")}</span>
					</div>
					{shown.map((row) => (
						<Repository
							key={JSON.stringify([row.name, row.path])}
							row={row}
							filter={filter}
							login={report.login}
							root={report.roots.find((dir) => inRoot(row.path, dir)) ?? ""}
							duplicate={duplicates.has(row.name)}
						/>
					))}
				</div>
			)}
		</>
	);
}

function Repository({
	row,
	login,
	root,
	duplicate,
	filter,
}: {
	row: Repo;
	filter: string;
	login: string;
	root: string;
	duplicate: boolean;
}) {
	const { t } = useMessages(messages);
	const [expanded, toggle] = useState(false);
	const id = useId();
	const { state, branch } = summary(row, filter);
	const active = row.branches.find((b) => b.active);
	const name = active?.name ?? branch?.name;
	const path = row.path?.startsWith(`${root}/`) ? row.path.slice(root.length + 1) : row.path;
	return (
		<article className={styles.item} aria-label={row.name}>
			<div className={styles.row}>
				<div className={styles.identity}>
					{row.private === undefined ? (
						<strong>{row.name}</strong>
					) : (
						<a href={`https://github.com/${login}/${row.name}`} target="_blank" rel="noreferrer">
							{row.name} <span aria-hidden="true">↗</span>
						</a>
					)}
					<div className={styles.meta}>
						{name && (
							<code>
								{active && (
									<svg
										aria-label={t("active")}
										role="img"
										viewBox="0 0 16 16"
										width="13"
										height="13"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.5"
									>
										<title>{t("active")}</title>
										<circle cx="4" cy="3" r="2" />
										<circle cx="4" cy="13" r="2" />
										<circle cx="12" cy="4" r="2" />
										<path d="M4 5v6M12 6c0 5-8 1-8 5" />
									</svg>
								)}
								{name}
							</code>
						)}
						{row.private !== undefined && <span>{t(row.private ? "private" : "public")}</span>}
						{row.archived && <span>{t("archived")}</span>}
					</div>
					{duplicate && path && (
						<div className={styles.path} title={row.path}>
							{path}
						</div>
					)}
				</div>
				<div className={styles.status}>
					<Badge state={state} line={branch} />
					{branch && row.branches.length > 1 && state !== "sync" && <small>{t("onBranch", branch.name)}</small>}
					{state === "cloud" && !branch && <small>{t("empty")}</small>}
				</div>
				<div className={styles.files} data-dirty={dirty(row)}>
					{dirty(row) ? (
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
				{(row.path || branch) && (
					<button
						className={styles.expand}
						type="button"
						aria-controls={id}
						aria-expanded={expanded}
						aria-label={t("details", row.name)}
						onClick={() => toggle(!expanded)}
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 16 16"
							width="16"
							height="16"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.6"
						>
							<path d="m5 3 5 5-5 5" />
						</svg>
					</button>
				)}
			</div>
			<div hidden={!expanded} className={styles.detail} id={id}>
				{expanded && (
					<>
						{row.path && (
							<div className={styles.location}>
								{t("localPath")} <code>{row.path}</code>
							</div>
						)}
						{row.branches.length > 0 && (
							<>
								<div className={styles.columns}>
									<span>{t("branch")}</span>
									<span>{t("state")}</span>
									<span>{t("lastCommit")}</span>
								</div>
								{row.branches.map((b) => (
									<div key={b.name} className={styles.branch}>
										<code>
											{b.active ? "● " : ""}
											{b.name}
										</code>
										<Badge state={b.state} line={b} />
										<CommitDate date={b.date} />
									</div>
								))}
								{row.branches.some((b) => b.ahead || b.behind) && (
									<div className={styles.sub}>{t("legend")}</div>
								)}
							</>
						)}
					</>
				)}
			</div>
		</article>
	);
}
function Badge({ state, line }: { state: State; line?: Line }) {
	const { t } = useMessages(messages);
	return (
		<span className={styles.badge} data-state={state}>
			{t(state)}
			{line?.ahead ? ` ↑${t("count", line.ahead)}` : ""}
			{line?.behind ? ` ↓${t("count", line.behind)}` : ""}
		</span>
	);
}
function CommitDate({ date }: { date?: string }) {
	const { t } = useMessages(messages);
	if (!date || Number.isNaN(Date.parse(date))) return <span>{date ?? "—"}</span>;
	return (
		<time title={t("commitTime", date)} dateTime={date}>
			{t("commitDate", date)}
		</time>
	);
}
