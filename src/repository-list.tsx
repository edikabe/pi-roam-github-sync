import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useState } from "react";
import type { Line, Repo, Report, State } from "./contract.ts";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { cloneCounts, dirty, groupByRepository, inRoot, summary } from "./presentation.ts";

export function RepositoryList({
	report,
	shown,
	filter,
	grouped,
}: {
	report: Report;
	shown: Repo[];
	filter: string;
	grouped: boolean;
}) {
	const { t } = useMessages(messages);
	if (!shown.length) return <p className={styles.empty}>{t("noResults")}</p>;
	const groups = grouped ? groupByRepository(shown) : shown.map((row) => [row]);
	const seen = new Set<string>();
	const duplicates = new Set<string>();
	for (const row of report.rows) {
		if (seen.has(row.name)) duplicates.add(row.name);
		seen.add(row.name);
	}
	return (
		<>
			{grouped && groups.length === shown.length && <p className={styles.sub}>{t("noCloneGroups")}</p>}
			<div className={styles.list}>
				<div className={styles.head}>
					<span>{t("repo")}</span>
					<span>{t("state")}</span>
					<span>{t("files")}</span>
				</div>
				{groups.map((rows) => {
					const row = rows[0];
					if (rows.length > 1)
						return <CloneGroup key={row.name} rows={rows} login={report.login} filter={filter} />;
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

function CloneGroup({ rows, login, filter }: { rows: Repo[]; login: string; filter: string }) {
	const { t } = useMessages(messages);
	const [expanded, toggle] = useState(false);
	const id = useId();
	const { attention, changed } = cloneCounts(rows);
	const first = rows[0];
	return (
		<article className={styles.item} aria-label={first.name}>
			<div className={styles.row}>
				<Identity row={first} login={login}>
					<span>{t("cloneCount", rows.length)}</span>
				</Identity>
				<div className={styles.status}>
					<span className={styles.badge} data-state={attention ? "attention" : "sync"}>
						{attention ? t("reviewCount", attention) : t("synced")}
					</span>
				</div>
				<div className={styles.files} data-dirty={changed > 0}>
					{changed ? t("changedClones", changed) : t("clean")}
				</div>
				<Expand label={t("clonesOf", first.name)} expanded={expanded} id={id} onClick={() => toggle(!expanded)} />
			</div>
			<div className={styles.clones} id={id} hidden={!expanded}>
				{expanded &&
					rows.map((row) => <Repository key={row.path} row={row} login={login} filter={filter} nested />)}
			</div>
		</article>
	);
}

function Identity({
	row,
	login,
	nested,
	path,
	children,
}: {
	row: Repo;
	login: string;
	nested?: boolean;
	path?: string;
	children: ReactNode;
}) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.identity}>
			{nested ? (
				<code className={styles.path}>{row.path}</code>
			) : row.private === undefined ? (
				<strong>{row.name}</strong>
			) : (
				<a href={`https://github.com/${login}/${row.name}`} target="_blank" rel="noreferrer">
					{row.name} <span aria-hidden="true">↗</span>
				</a>
			)}
			<div className={styles.meta}>
				{children}
				{!nested && (
					<>
						{row.private !== undefined && <span>{t(row.private ? "private" : "public")}</span>}
						{row.archived && <span>{t("archived")}</span>}
					</>
				)}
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
	expanded,
	id,
	onClick,
}: {
	label: string;
	expanded: boolean;
	id: string;
	onClick: () => void;
}) {
	return (
		<button
			className={styles.expand}
			type="button"
			aria-controls={id}
			aria-expanded={expanded}
			aria-label={label}
			onClick={onClick}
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
	);
}

function Repository({
	row,
	login,
	path,
	nested = false,
	filter,
}: {
	row: Repo;
	login: string;
	path?: string;
	nested?: boolean;
	filter: string;
}) {
	const { t } = useMessages(messages);
	const [expanded, toggle] = useState(false);
	const id = useId();
	const { state, branch } = summary(row, filter);
	const active = row.branches.find((b) => b.active);
	const name = active?.name ?? branch?.name;
	const label = nested && row.path ? row.path : row.name;
	return (
		<article className={styles.item} aria-label={label}>
			<div className={styles.row}>
				<Identity row={row} login={login} nested={nested} path={path}>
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
					<Expand label={t("details", label)} expanded={expanded} id={id} onClick={() => toggle(!expanded)} />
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
