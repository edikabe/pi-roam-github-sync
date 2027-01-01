import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type MouseEvent, type ReactNode, useId, useState } from "react";
import type { Line, Repo, Report, State } from "./contract.ts";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { cloneCounts, inRoot, summary } from "./presentation.ts";
import { columns, fileCount, nextOrder, type Order, sortedResults } from "./sorting.ts";
import { Switchboard } from "./switchboard-action.tsx";

export function RepositoryList({
	report,
	shown,
	filter,
	grouped,
	order,
	onOrder,
}: {
	report: Report;
	shown: Repo[];
	filter: string;
	grouped: boolean;
	order: Order;
	onOrder: (order: Order) => void;
}) {
	const { t, locale } = useMessages(messages);
	if (!shown.length) return <p className={styles.empty}>{t("noResults")}</p>;
	const groups = sortedResults(shown, grouped, order, locale);
	const seen = new Set<string>();
	const duplicates = new Set<string>();
	for (const row of report.rows) {
		if (seen.has(row.name)) duplicates.add(row.name);
		seen.add(row.name);
	}
	return (
		<>
			{grouped && groups.length === shown.length && <p className={styles.sub}>{t("noCloneGroups")}</p>}
			<div className={styles.list} data-groups={groups.length < shown.length}>
				<SortHeading order={order} onOrder={onOrder} />
				{groups.map((rows) => {
					const row = rows[0];
					if (rows.length > 1) return <CloneGroup key={row.group ?? row.name} rows={rows} login={report.login} />;
					const root = report.roots.find((dir) => inRoot(row.path, dir));
					const path =
						!grouped && root && row.path?.startsWith(`${root}/`) ? row.path.slice(root.length + 1) : row.path;
					return (
						<Repository
							key={JSON.stringify([row.name, row.path])}
							row={row}
							filter={filter}
							login={report.login}
							path={duplicates.has(row.name) ? path : undefined}
						/>
					);
				})}
			</div>
		</>
	);
}

function SortHeading({ order, onOrder }: { order: Order; onOrder: (order: Order) => void }) {
	const { t } = useMessages(messages);
	const ascending = order === "name" || order === "priorityReverse" || order === "filesAsc";
	return (
		<fieldset className={styles.head} aria-label={t("order")}>
			{columns.map((column) => {
				const active = column.first === order || column.reverse === order;
				const next = nextOrder(column, order);
				return (
					<button
						key={column.label}
						type="button"
						aria-pressed={active}
						aria-description={active ? t(order) : undefined}
						title={t(next)}
						onClick={() => onOrder(next)}
					>
						{t(column.label)} <span aria-hidden="true">{!active ? "↕" : ascending ? "↑" : "↓"}</span>
					</button>
				);
			})}
		</fieldset>
	);
}

// Delegate to the existing keyboard-accessible disclosure button, not a second focus target.
function expandFromRow(event: MouseEvent<HTMLDivElement>) {
	const { currentTarget: row, target } = event;
	if (event.defaultPrevented || event.button !== 0 || !(target instanceof Element) || target.closest("a,button"))
		return;
	const selection = row.ownerDocument.getSelection();
	if (selection && !selection.isCollapsed && selection.anchorNode && row.contains(selection.anchorNode)) return;
	row.querySelector<HTMLButtonElement>("button[aria-expanded]")?.click();
}

function CloneGroup({ rows, login }: { rows: Repo[]; login: string }) {
	const { t } = useMessages(messages);
	const [expanded, toggle] = useState(false);
	const id = useId();
	const { attention, changed } = cloneCounts(rows);
	const files = fileCount(rows);
	const first = rows[0];
	return (
		<article className={styles.item} aria-label={first.name}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: Larger pointer target for the native disclosure button. */}
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard activation is handled by the disclosure button. */}
			<div className={styles.row} onClick={expandFromRow}>
				<Identity row={first} login={login}>
					<span>{t("cloneCount", rows.length)}</span>
				</Identity>
				<div className={styles.status}>
					<span className={styles.badge} data-state={attention ? "attention" : "sync"}>
						{attention ? t("reviewCount", attention) : t("synced")}
					</span>
				</div>
				<div className={styles.files} data-dirty={changed > 0}>
					{files !== undefined && files > 0 && <span>{t("fileCount", files)}</span>}
					{changed ? t("changedClones", changed) : files === undefined ? "—" : t("clean")}
				</div>
				<Expand expanded={expanded} id={id} onClick={() => toggle(!expanded)} label={first.name}>
					{t(expanded ? "hideBranches" : "showBranches")}
				</Expand>
			</div>
			<PluginActions rows={rows} />
			<section className={styles.detail} aria-label={t("branchesOf", first.name)} id={id} hidden={!expanded}>
				{expanded && <BranchDetails rows={rows} />}
			</section>
		</article>
	);
}

function Identity({ row, login, path, children }: { row: Repo; login: string; path?: string; children: ReactNode }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.identity}>
			{row.private === undefined ? (
				<strong>{row.name}</strong>
			) : (
				<a href={`https://github.com/${login}/${row.name}`} target="_blank" rel="noreferrer">
					{row.name} <span aria-hidden="true">↗</span>
				</a>
			)}
			<div className={styles.meta}>
				{children}
				{row.private !== undefined && <span>{t(row.private ? "private" : "public")}</span>}
				{row.noRemote && <span>{t("local")}</span>}
				{row.archived && <span>{t("archived")}</span>}
			</div>
			{path && (
				<div className={styles.path} title={row.path}>
					{path}
				</div>
			)}
		</div>
	);
}

function Expand({
	label,
	children,
	expanded,
	id,
	onClick,
}: {
	label: string;
	children?: string;
	expanded: boolean;
	id: string;
	onClick: () => void;
}) {
	return (
		<button
			className={children ? styles.branchToggle : styles.expand}
			type="button"
			aria-controls={id}
			aria-expanded={expanded}
			aria-label={children ? `${children} · ${label}` : label}
			onClick={onClick}
		>
			{children}
			<svg
				aria-hidden="true"
				viewBox="0 0 16 16"
				width="20"
				height="20"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.6"
			>
				<path d="m5 3 5 5-5 5" />
			</svg>
		</button>
	);
}

function Repository({ row, login, path, filter }: { row: Repo; login: string; path?: string; filter: string }) {
	const { t } = useMessages(messages);
	const [expanded, toggle] = useState(false);
	const id = useId();
	const { state, branch } = summary(row, filter);
	const active = row.branches.find((b) => b.active);
	const name = active?.name ?? branch?.name;
	return (
		<article className={styles.item} aria-label={row.name}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: Larger pointer target for the native disclosure button. */}
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard activation is handled by the disclosure button. */}
			<div className={styles.row} onClick={expandFromRow}>
				<Identity row={row} login={login} path={path}>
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
				</Identity>
				<div className={styles.status}>
					<Badge state={state} line={branch} />
					{branch && name !== branch.name && <small>{t("onBranch", branch.name)}</small>}
					{state === "cloud" && !branch && <small>{t("empty")}</small>}
				</div>
				<LocalFiles row={row} />
				{(row.path || branch) && (
					<Expand label={t("details", row.name)} expanded={expanded} id={id} onClick={() => toggle(!expanded)} />
				)}
			</div>
			{row.plugin && <Switchboard key={row.plugin} plugin={row.plugin} boardMissing={row.boardMissing} />}
			<div hidden={!expanded} className={styles.detail} id={id}>
				{expanded && <BranchDetails rows={[row]} />}
			</div>
		</article>
	);
}

function PluginActions({ rows }: { rows: Repo[] }) {
	const plugins = new Map<string, Repo>();
	for (const row of rows) if (row.plugin) plugins.set(row.plugin, row);
	return Array.from(plugins, ([plugin, row]) => (
		<div key={plugin}>
			{plugins.size > 1 && <code>{plugin}</code>}
			<Switchboard plugin={plugin} boardMissing={row.boardMissing} />
		</div>
	));
}

function Worktrees({ trees }: { trees: NonNullable<Repo["worktrees"]> }) {
	const { t } = useMessages(messages);
	const id = useId();
	return (
		<section className={styles.worktrees} aria-labelledby={id}>
			<h4 id={id}>{t("worktrees")}</h4>
			{trees.map((tree) => {
				const stage =
					tree.branch === "integration"
						? "TEST"
						: tree.branch === "main" || tree.branch === "master"
							? "PROD"
							: tree.branch
								? "DEV"
								: undefined;
				return (
					<div key={tree.path} className={styles.tree}>
						{stage && <span className={styles.badge}>{stage}</span>}
						<code>{tree.branch ?? t("detached")}</code>
						{tree.main && <small>{t("primaryTree")}</small>}
						<span>
							{t("commitSha")} <code title={tree.sha}>{tree.sha?.slice(0, 8) ?? "—"}</code>
						</span>
						<LocalFiles row={tree} />
						<code className={styles.path}>{tree.path}</code>
					</div>
				);
			})}
		</section>
	);
}

function LocalFiles({ row }: { row: Pick<Repo, "modified" | "untracked"> }) {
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

function BranchDetails({ rows }: { rows: Repo[] }) {
	const { t } = useMessages(messages);
	return (
		<>
			{rows.map((row) => (
				<div key={row.path ?? row.name} className={styles.clone}>
					{row.path && (
						<div className={styles.location}>
							{t("localPath")} <code>{row.path}</code>
							{rows.length > 1 && <LocalFiles row={row} />}
						</div>
					)}
					{!!row.worktrees?.length && <Worktrees trees={row.worktrees} />}
					{row.branches.length > 0 && (
						<>
							<div className={styles.columns}>
								<span>{t("branch")}</span>
								<span>{t("state")}</span>
								<span>{t("lastCommit")}</span>
							</div>
							{row.branches.map((b) => (
								<div key={b.name} className={styles.branch}>
									<code data-active={b.active} title={b.active ? t("active") : undefined}>
										{b.active ? "● " : ""}
										{b.name}
									</code>
									<Badge state={b.state} line={b} />
									<CommitDate date={b.date} />
								</div>
							))}
						</>
					)}
				</div>
			))}
			{rows.some((row) => row.branches.some((b) => b.ahead || b.behind)) && (
				<div className={styles.sub}>{t("legend")}</div>
			)}
		</>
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
