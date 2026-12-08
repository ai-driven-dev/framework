import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git, sandboxGitEnv } from "../../../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

/** The commit dates are fixed so a replay of the same tree and parent names the same commit;
 * the identity is the adapter's own to set, so none is given. */
const FIXED_DATES = {
  GIT_AUTHOR_DATE: "@0 +0000",
  GIT_COMMITTER_DATE: "@0 +0000",
};

export interface GitRemote {
  /** The bare repository, usable as a remote. */
  readonly path: string;
  /** The environment a git run against it takes: no configuration of the machine is read. */
  readonly env: NodeJS.ProcessEnv;
  /** The commit a ref points at, or undefined when the ref does not exist. */
  refCommit(ref: string): string | undefined;
  /** The names of every ref the remote holds. */
  refNames(): string[];
  /** Moves a branch to a commit that carries no tag, as a person pushing by hand would. */
  untagBranch(ref: string): void;
  /** Every file path the tree of a commit holds. */
  filesOf(commit: string): string[];
  treeOf(commit: string): string;
  parentsOf(commit: string): string[];
  authorOf(commit: string): string;
  dispose(): Promise<void>;
}

/** An empty bare repository in a temporary directory, read by real git under a sandbox environment. */
export async function aBareRemote(): Promise<GitRemote> {
  const home = await mkdtemp(join(tmpdir(), "aidd-git-remote-"));
  const env = sandboxGitEnv(home, FIXED_DATES);
  const path = join(home, "marketplaces.git");
  git(home, env, "init", "--bare", "-q", path);
  const read = (...args: string[]): string => git(path, env, ...args).trim();
  return {
    path,
    env,
    refCommit: (ref) => read("for-each-ref", "--format=%(objectname)", ref) || undefined,
    refNames: () => read("for-each-ref", "--format=%(refname)").split("\n").filter(Boolean),
    untagBranch: (ref) => {
      const tip = read("rev-parse", ref);
      const bare = read("commit-tree", `${tip}^{tree}`, "-p", tip, "-m", "by hand");
      read("update-ref", ref, bare);
    },
    filesOf: (commit) => read("ls-tree", "-r", "--name-only", commit).split("\n").filter(Boolean),
    treeOf: (commit) => read("rev-parse", `${commit}^{tree}`),
    parentsOf: (commit) => read("log", "-1", "--format=%P", commit).split(" ").filter(Boolean),
    authorOf: (commit) => read("log", "-1", "--format=%an <%ae>", commit),
    dispose: () => removeTree(home),
  };
}
