import { isChordError, type MessageData, type SessionId } from "@earendil-works/pi-roam/v1";
import {
	CheckIcon,
	CloudIcon,
	CloudOffIcon,
	EditIcon,
	ErrorLine,
	FolderIcon,
	messageOf,
	type ThingViewProps,
	useAction,
	useMe,
	useMessages,
	useMessageText,
	WarningIcon,
} from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { useEffect, useEffectEvent, useState } from "react";
import { CACHE_MS, type Panel, type Report } from "./contract.ts";
import styles from "./dashboard.module.css";
import { cards } from "./filters.ts";
import { Folders } from "./folders.tsx";
import { FollowLocation } from "./follow-location.tsx";
import { messages } from "./messages.ts";
import { inRoot, inScannedFolders, matches } from "./presentation.ts";
import { RepositoryList } from "./repository-list.tsx";
import { useFilters } from "./use-filters.ts";
import { useHostingSession } from "./use-hosting-session.ts";
import { ViewControls } from "./view-controls.tsx";

const icons = {
	clone: FolderIcon,
	sync: CheckIcon,
	attention: WarningIcon,
	dirty: EditIcon,
	cloud: CloudIcon,
	local: CloudOffIcon,
};
export function Screen(props: ThingViewProps<typeof Panel>) {
	const session = useHostingSession();
	return <DashboardView {...props} key={JSON.stringify([props.thing, props.workspace, session])} session={session} />;
}
function DashboardView({ thing, held, workspace, session }: ThingViewProps<typeof Panel> & { session?: SessionId }) {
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
	async function refresh(force: boolean, roots?: string[], full = false, local = !report?.login) {
		if (!read || (roots && !setup)) return false;
		const result = await action.run(async (ctx) => {
			try {
				if (roots && setup) {
					await setup.configure({ roots }, ctx);
					setReport(undefined);
				}
				return await read.inspect(
					{ force, full, local, ...(session && session !== workspace ? { session } : {}) },
					ctx,
				);
			} catch (error) {
				if (isChordError(error) && error.code === "forbidden") setReport(undefined);
				setFailure(messageOf(error));
				throw error;
			}
		});
		if (result.kind !== "done") return false;
		setReport(result.value);
		return true;
	}
	const shown = usePaneShown();
	const load = useEffectEvent(() => {
		if (action.pending) return;
		const age = report ? Date.now() - report.time : Infinity;
		if (!action.error && age >= 0 && age < CACHE_MS) return;
		refresh(false, undefined, report?.limited === false);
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
			{report?.following && (
				<FollowLocation
					workspace={session ?? workspace}
					active={shown && !action.pending}
					onMove={() => refresh(true, undefined, report.limited === false)}
				/>
			)}
			<div className={styles.toolbar}>
				<div className={styles.modes}>
					{[true, false].map((local) => (
						<button
							type="button"
							key={String(local)}
							aria-pressed={local === !report?.login}
							disabled={action.pending || local === !report?.login}
							onClick={() => refresh(false, undefined, false, local)}
						>
							{local ? t("localView") : t("githubView")}
							{!local && report?.login && <span title={t("repositories", report.total)}> @{report.login}</span>}
						</button>
					))}
				</div>
				{setup && report && (
					<Folders
						following={report.following}
						inSession={!!session}
						roots={report.roots}
						busy={action.pending}
						onSave={(roots) => refresh(true, roots)}
					/>
				)}
				<span className={styles.stamp}>{report && t("snapshot", report.time)}</span>
				<button
					type="button"
					disabled={action.pending}
					onClick={() => refresh(true, undefined, report?.limited === false)}
				>
					{action.pending ? t("checking") : `↻ ${t("refresh")}`}
				</button>
			</div>
			{report && !report.login && <p className={styles.sub}>{t("offlineHint")}</p>}
			<ErrorLine text={action.error && failure ? messageText(failure) : action.error} />
			{report && me && (
				<Inventory
					busy={action.pending}
					failed={!!action.error}
					changeScope={(full) => refresh(false, undefined, full)}
					key={report.login}
					panel={session && session !== workspace ? `${thing}:${session}` : thing}
					report={report}
				/>
			)}
		</div>
	);
}

function Inventory({
	panel,
	report,
	busy,
	failed,
	changeScope,
}: {
	panel: string;
	report: Report;
	busy: boolean;
	failed: boolean;
	changeScope: (full: boolean) => Promise<boolean>;
}) {
	const { t } = useMessages(messages);
	const offline = !report.login;
	const controls = useFilters(panel, report.login, report.roots, offline || report.focused);
	const { view, update } = controls;
	const { query, filter, folder, visibility, hideArchived, scannedOnly, order, grouped } = view;
	// Only the account-specific preference can widen a targeted first read.
	const switchScope = useEffectEvent(() => {
		void changeScope(!scannedOnly);
	});
	useEffect(() => {
		if (!busy && !failed && report.limited !== undefined && report.focused && report.limited !== scannedOnly) {
			const timer = setTimeout(() => switchScope(), 0);
			return () => clearTimeout(timer);
		}
	}, [report, scannedOnly, busy, failed]);
	const rows = report.rows.filter(
		(r) =>
			inRoot(r.path, folder) &&
			(!scannedOnly || inScannedFolders(r, report.roots)) &&
			(!hideArchived || !r.archived) &&
			(!visibility || r.private === (visibility === "private")) &&
			[
				r.name,
				r.path,
				...r.branches.map((b) => b.name),
				...(r.localHeads ?? []).map((b) => b.name),
				...(r.worktrees ?? []).flatMap((tree) => [tree.branch, tree.path]),
			].some((x) => x?.toLowerCase().includes(query.trim().toLowerCase())),
	);
	const shown = rows.filter((r) => matches(r, filter));
	return (
		<>
			{report.focused && !report.roots.length && <output>{t("noRoot")}</output>}
			{report.skipped > 0 && <div role="alert">{t("partial", report.skipped)}</div>}
			<div className={styles.cards}>
				{cards
					.filter(([key]) => !offline || key !== "cloud")
					.map(([key, title]) => {
						const Icon = icons[key];
						return (
							<button
								type="button"
								key={key}
								data-filter={key}
								disabled={scannedOnly && key === "cloud"}
								aria-pressed={key === filter}
								onClick={() => update({ filter: key === filter ? "" : key })}
							>
								<Icon aria-hidden="true" />
								<strong>{t("count", rows.filter((r) => matches(r, key)).length)}</strong> {t(title)}
							</button>
						);
					})}
			</div>
			<ViewControls offline={offline} roots={report.roots} count={shown.length} controls={controls} />
			<RepositoryList
				report={report}
				shown={shown}
				filter={filter}
				grouped={grouped}
				order={order}
				onOrder={(order) => update({ order })}
			/>
		</>
	);
}
