import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ComponentProps } from "react";
import { cards, otherStates } from "./filters.ts";
import { messages } from "./messages.ts";
import { orders } from "./sorting.ts";
import type { useFilters } from "./use-filters.ts";
import styles from "./view-controls.module.css";

// Keep native keyboard and touch pickers, with the same height and arrow on each platform.
function Choice(props: ComponentProps<"select">) {
	return (
		<span className={styles.choice}>
			<select {...props} />
		</span>
	);
}

export function ViewControls({
	offline,
	roots,
	count,
	controls,
}: {
	offline?: boolean;
	roots: readonly string[];
	count: number;
	controls: ReturnType<typeof useFilters>;
}) {
	const { t } = useMessages(messages);
	const { view, update, reset, unsaved } = controls;
	const { query, filter, folder, visibility, hideArchived, scannedOnly, order, grouped } = view;
	return (
		<div className={styles.controls}>
			<div className={styles.filters}>
				<div className={styles.search}>
					<svg
						aria-hidden="true"
						width="17"
						height="17"
						viewBox="0 0 20 20"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.7"
					>
						<circle cx="8.5" cy="8.5" r="5.8" />
						<path d="m13 13 4.5 4.5" />
					</svg>
					<input
						type="search"
						aria-label={t("search")}
						placeholder={t("searchHint")}
						value={query}
						onChange={(e) => update({ query: e.target.value })}
					/>
				</div>
				<Choice aria-label={t("state")} value={filter} onChange={(e) => update({ filter: e.target.value })}>
					<option value="">{t("allStates")}</option>
					{cards
						.filter(([key]) => !offline || key !== "cloud")
						.map(([key, title]) => (
							<option key={key} value={key} disabled={scannedOnly && key === "cloud"}>
								{t(title)}
							</option>
						))}
					{otherStates
						.filter((key) =>
							offline
								? !["external", "unmatched", "missing", "unpublished"].includes(key)
								: !["noUpstream", "lostUpstream"].includes(key),
						)
						.map((key) => (
							<option key={key} value={key}>
								{t(key)}
							</option>
						))}
				</Choice>
				{roots.length > 1 && (
					<Choice
						aria-label={t("folders")}
						value={folder}
						title={folder || t("allFolders")}
						onChange={(e) => update({ folder: e.target.value })}
					>
						<option value="">{t("allFolders")}</option>
						{roots.map((path) => (
							<option key={path} value={path}>
								{path}
							</option>
						))}
					</Choice>
				)}
				<Choice
					disabled={offline}
					aria-label={t("visibility")}
					value={visibility}
					onChange={(e) => update({ visibility: e.target.value })}
				>
					<option value="">{t("allVisibility")}</option>
					<option value="private">{t("privateRepos")}</option>
					<option value="public">{t("publicRepos")}</option>
				</Choice>
				<button type="button" onClick={reset}>
					<svg
						aria-hidden="true"
						width="16"
						height="16"
						viewBox="0 0 20 20"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.7"
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						<path d="M3 3v5h5M3 8a7 7 0 1 1 1 6" />
					</svg>
					{t("resetView")}
				</button>
			</div>
			<div className={styles.options}>
				<fieldset aria-label={t("displayOptions")} className={styles.toggles}>
					<label>
						<input
							type="checkbox"
							disabled={offline}
							checked={scannedOnly}
							onChange={(e) => update({ scannedOnly: e.target.checked })}
						/>
						{t("scannedOnly")}
					</label>
					<label>
						<input
							type="checkbox"
							disabled={offline}
							checked={hideArchived}
							onChange={(e) => update({ hideArchived: e.target.checked })}
						/>
						{t("hideArchived")}
					</label>
					<label>
						<input type="checkbox" checked={grouped} onChange={(e) => update({ grouped: e.target.checked })} />
						{t("groupByRepo")}
					</label>
				</fieldset>
				<div className={styles.listBar}>
					<span className={styles.resultCount}>{t("results", count)}</span>
					<Choice
						aria-label={t("order")}
						title={t(order)}
						value={order}
						onChange={(e) => update({ order: e.target.value })}
					>
						{orders.map((value) => (
							<option key={value} value={value}>
								{t(value)}
							</option>
						))}
					</Choice>
				</div>
			</div>
			{unsaved && <div role="alert">{t("filtersNotSaved")}</div>}
			{filter === "cloud" && <div className={styles.sub}>{t("scopeHint")}</div>}
		</div>
	);
}
