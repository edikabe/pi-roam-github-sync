import {
	type Ctx,
	Locate,
	NOT_ASKED,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { callerKey, SessionAccess } from "@earendil-works/pi-roam/v1/server";
import { AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { repositoryRoot } from "./roots.ts";

// Earlier panels stored their initial checkout as if it were a folder choice.
export function usesDefault(initial: string[] | null, roots: string[], pinned: boolean) {
	return (
		initial !== null &&
		!pinned &&
		initial.length === roots.length &&
		initial.every((root, index) => roots[index] === root)
	);
}

// Resolve the main conversation under the caller's access. A subagent's folder is never a fallback.
export async function sessionRoot(workspace: WorkspaceId, machine: string, ctx: Ctx<PiRoamPrincipal>) {
	if (!ctx.principal) return;
	const access = await ctx.get(SessionAccess, { session: sessionOf(workspace), callerKey: callerKey(ctx.principal) });
	try {
		const answer = await until(access.answer, (v) => v !== undefined, ctx);
		if (!answer?.ticks.includes("read")) return;
		const agent = await ctx.get(AgentKind.contract, { workspace, thing: answer.agentThing });
		try {
			const main = await until(agent.main, (v) => v !== undefined, ctx);
			const { rows } = await until(agent.settings, (v) => v !== undefined, ctx);
			const own = rows.find((row) => row.conversation === main)?.location;
			const location = own === undefined ? await until(agent.location, (v) => v !== undefined, ctx) : own;
			if (location?.machine === machine) return repositoryRoot(location.folder);
		} finally {
			agent.release();
		}
	} finally {
		access.release();
	}
}

// A view supplies a session ID, never a path. Reject sessions outside this project, including nested projects.
export async function hostingSession(
	workspace: WorkspaceId,
	kind: string | null,
	session: SessionId | undefined,
	ctx: Ctx<PiRoamPrincipal>,
) {
	if (kind === SessionWorkspace.name) return sessionOf(workspace);
	if (kind !== Project.name || !session) return;
	const lookup = await ctx.get(Locate, { ...NOT_ASKED, workspace: session });
	try {
		const value = lookup.located.value;
		if (value.kind !== "ready" || value.path.at(-1)?.kind !== SessionWorkspace.name) return;
		if (value.path.findLast((row) => row.kind === Project.name)?.workspace === workspace) return session;
	} finally {
		lookup.release();
	}
}
