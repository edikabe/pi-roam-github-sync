import { execFile } from "node:child_process";
import { promisify } from "node:util";

export type Tip = { name: string; target: { oid: string; committedDate: string } };
export type Remote = {
	name: string;
	isPrivate: boolean;
	isArchived: boolean;
	defaultBranchRef: Tip | null;
	main: Tip | null;
	master: Tip | null;
};
export type Catalog = { login: string; repos: Remote[] };
const fields = `{name target{oid ... on Commit{committedDate}}}`;
const repoFields = `name isPrivate isArchived defaultBranchRef${fields}
 main:ref(qualifiedName:"refs/heads/main")${fields} master:ref(qualifiedName:"refs/heads/master")${fields}`;
const query = `query($endCursor:String){viewer{login repositories(first:50, after:$endCursor,ownerAffiliations:[OWNER]){
 pageInfo{hasNextPage endCursor} nodes{${repoFields}}}}}`;
async function api(...args: string[]) {
	const { stdout } = await promisify(execFile)("gh", ["api", "--hostname", "github.com", ...args], {
		timeout: 30000,
		maxBuffer: 16 * 1024 * 1024,
		env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" },
	});
	return JSON.parse(stdout);
}
// A missing repository is normal for a local project. Never turn auth/network failures into a missing match.
export async function personalRepository(name: string, login: string): Promise<Remote | null> {
	try {
		const result = await api(
			"graphql",
			"-f",
			`query=query($name:String!){viewer{login repository(name:$name){${repoFields}}}}`,
			"-f",
			`name=${name}`,
		);
		if (result.data.viewer.login !== login) throw Error("Account changed");
		return result.data.viewer.repository;
	} catch (error) {
		if (error instanceof Error && "stdout" in error && typeof error.stdout === "string" && error.stdout) {
			const errors = JSON.parse(error.stdout).errors;
			if (errors?.length === 1 && errors[0].type === "NOT_FOUND") return null;
		}
		throw error;
	}
}
export async function activeLogin(): Promise<string> {
	return (await api("user")).login;
}
export async function catalog(): Promise<Catalog> {
	const pages: { data: { viewer: { login: string; repositories: { nodes: Remote[] } } } }[] = await api(
		"graphql",
		"--paginate",
		"--slurp",
		"-f",
		`query=${query}`,
	);
	const login = pages[0].data.viewer.login;
	const repos = pages.flatMap(({ data }) => {
		if (!login || data.viewer.login !== login) throw Error("Account changed");
		return data.viewer.repositories.nodes;
	});
	return { login, repos };
}
export async function tip(login: string, repo: Remote, name: string): Promise<Tip | null> {
	const cached = [repo.main, repo.master, repo.defaultBranchRef].find((ref) => ref?.name === name);
	if (cached) return cached;
	if (name === "main" || name === "master" || !repo.defaultBranchRef) return null;
	const result = await api(
		"graphql",
		"-f",
		`query=query($owner:String!,$repo:String!,$ref:String!){repository(owner:$owner,name:$repo){ref(qualifiedName:$ref)${fields}}}`,
		"-f",
		`owner=${login}`,
		"-f",
		`repo=${repo.name}`,
		"-f",
		`ref=refs/heads/${name}`,
	);
	return result.data.repository.ref;
}
export async function compare(login: string, repo: string, local: string, remote: string) {
	const result = await api(
		`repos/${login}/${repo}/compare/${local}...${remote}?per_page=1`,
		"--jq",
		"{ahead:.behind_by,behind:.ahead_by}",
	);
	if (!Number.isInteger(result.ahead) || !Number.isInteger(result.behind)) throw Error("Comparison unavailable");
	return { ahead: Number(result.ahead), behind: Number(result.behind) };
}
