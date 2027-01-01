import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import { associations, compactPath } from "./associations.ts";
import type { Repo } from "./contract.ts";
import styles from "./dashboard.module.css";
import { messages } from "./messages.ts";
import { Badge, CommitDate, LocalFiles } from "./status.tsx";

export function CheckoutDetails({ row }: { row: Repo }) {
	const { t } = useMessages(messages);
	const id = useId();
	const { trees, branches, primary } = associations(row);
	const [view, setView] = useState<{ trees: boolean; target?: string }>({ trees: false });
	const showTrees = trees.length > 0 && (view.trees || !branches.length);
	const tabs = trees.length > 0 && branches.length > 0;
	function activate(tree: boolean, target?: string) {
		setView({ trees: tree, target });
		window.requestAnimationFrame(() =>
			document
				.getElementById(`${id}-${target === undefined ? "tab" : "item"}-${tree}-${target ?? ""}`)
				?.focus({ preventScroll: false }),
		);
	}
	const item = (tree: boolean, target: string) => ({
		id: `${id}-item-${tree}-${target}`,
		tabIndex: -1,
		"data-target": view.target === target,
	});
	return (
		<>
			{tabs && (
				<div role="tablist" aria-label={t("details", row.name)} className={styles.tabs}>
					{[false, true].map((tree) => (
						<button
							type="button"
							key={String(tree)}
							role="tab"
							id={`${id}-tab-${tree}-`}
							aria-selected={showTrees === tree}
							aria-controls={`${id}-panel-${tree}`}
							tabIndex={showTrees === tree ? 0 : -1}
							onClick={() => activate(tree)}
							onKeyDown={(e) => {
								if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
								e.preventDefault();
								activate(e.key === "Home" ? false : e.key === "End" ? true : !tree);
							}}
						>
							{t(tree ? "worktrees" : "branchesTab")}{" "}
							<span>{t("count", tree ? trees.length : branches.length)}</span>
						</button>
					))}
				</div>
			)}
			<div
				id={`${id}-panel-false`}
				{...(tabs ? { role: "tabpanel", "aria-labelledby": `${id}-tab-false-` } : {})}
				hidden={showTrees}
			>
				{!showTrees && branches.length > 0 && (
					<>
						<div className={styles.columns}>
							<span>{t("branch")}</span>
							<span>{t("state")}</span>
							<span>{t("lastCommit")}</span>
						</div>
						{branches.map(({ line, name, date, trees: linked }) => (
							<div key={name} className={styles.branch} {...item(false, name)}>
								<div>
									<code data-active={!!line?.active} title={line?.active ? t("active") : undefined}>
										{line?.active ? "● " : ""}
										{name}
									</code>
									{linked.map((tree) => (
										<button
											className={styles.association}
											type="button"
											key={tree.path}
											title={tree.path}
											aria-label={t("toTree", tree.path)}
											onClick={() => activate(true, tree.path)}
										>
											↳ {compactPath(tree, primary)}
										</button>
									))}
								</div>
								{line ? <Badge state={line.state} line={line} /> : <span title={t("notCompared")}>—</span>}
								<CommitDate date={date} />
							</div>
						))}
						{row.branches.some((b) => b.ahead || b.behind) && <div className={styles.sub}>{t("legend")}</div>}
					</>
				)}
			</div>
			<div
				id={`${id}-panel-true`}
				{...(tabs ? { role: "tabpanel", "aria-labelledby": `${id}-tab-true-` } : {})}
				hidden={!showTrees}
			>
				{showTrees && (
					<section aria-label={t("worktrees")}>
						{trees.map((tree) => {
							const name = tree.branch;
							const stage =
								name === "integration"
									? "TEST"
									: name === "main" || name === "master"
										? "PROD"
										: name
											? "DEV"
											: undefined;
							return (
								<div key={tree.path} className={styles.tree} {...item(true, tree.path)}>
									<div>
										<details>
											<summary title={tree.path}>
												{compactPath(tree, primary)} {tree.main && <small> · {t("primaryTree")}</small>}{" "}
												{row.path === tree.path && <small> · {t("currentTree")}</small>}
											</summary>
											<code>{tree.path}</code>
										</details>
										{tree.prunable ? (
											<details className={styles.stale}>
												<summary>{t("staleTree")}</summary>
												<p>{t("reviewTree")}</p>
												<code>git worktree prune --dry-run --verbose</code>
											</details>
										) : (
											<>
												{name ? (
													<button
														type="button"
														className={styles.association}
														aria-label={t("toBranch", name)}
														onClick={() => activate(false, name)}
													>
														↳ {name}
													</button>
												) : (
													t("detached")
												)}
												{tree.locked && <small>{t("lockedTree")}</small>}
											</>
										)}
									</div>
									<div>
										{stage && !tree.prunable && <small className={styles.stage}>{stage}</small>}{" "}
										{tree.sha && <code title={tree.sha}>{tree.sha.slice(0, 8)}</code>}
									</div>
									{!tree.prunable && <LocalFiles row={tree} />}
								</div>
							);
						})}
					</section>
				)}
			</div>
		</>
	);
}
