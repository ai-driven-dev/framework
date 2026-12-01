import { join } from "node:path";
import type { GitRunner } from "../../../../shared/ports/git-runner.js";
import { CatalogRefRaceError, CatalogRemoteError } from "../../contract/distribution.error.js";
import type { CatalogRefs, ReleaseTagState } from "../../domain/publish/catalog-refs.js";
import type { CatalogSession, PushMode, StagedTree } from "../../ports/publish/catalog-session.js";
import { runCatalogGit } from "./catalog-git.js";

/** What every git call of a session runs with: the runner and the `-c` of a redirect. */
export interface GitInvocation {
  readonly git: GitRunner;
  readonly redirect: readonly string[];
}

/** Where a call runs, what it adds to its environment, and whether it needs the user's own git
 * configuration: only a call to the remote does, for a credential helper. */
interface GitRun {
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly userConfig?: boolean;
}

/** The identity a release commit carries, set here so no machine configuration is needed. */
const IDENTITY = ["-c", "user.name=AIDD Release", "-c", "user.email=release@ai-driven-dev.fr"];

/** What git prints for a push whose ref is not what the run read: a non-fast-forward, an existing
 * tag and a lease that no longer holds all say `[rejected]`. */
const REFUSED_PUSH = /\[rejected\]/;

/** One run over real git: what it stages exists only in `scratch`, which its pushes read. */
class GitCatalogSession implements CatalogSession {
  constructor(
    private readonly remote: string,
    private readonly scratch: string,
    private readonly invocation: GitInvocation
  ) {}

  async readRefs(request: { branch: string; tag: string }): Promise<CatalogRefs> {
    const family = `refs/tags/${request.branch}-v*`;
    await this.git({ cwd: this.scratch, userConfig: true }, [
      "fetch",
      "--quiet",
      "--no-tags",
      this.remote,
      "+refs/heads/*:refs/remotes/origin/*",
      `+${family}:${family}`,
    ]);
    const tip = await this.commitOf(`refs/remotes/origin/${request.branch}`);
    const tagged = await this.commitOf(`refs/tags/${request.tag}`);
    return {
      ...(tip !== undefined && { stable: { commit: tip, tags: await this.tagsOn(tip) } }),
      ...(tagged !== undefined && { release: await this.releaseOf(tagged) }),
    };
  }

  async stageTree(request: { dir: string; parent?: string; message: string }): Promise<StagedTree> {
    const index = join(this.scratch, "stage-index");
    await this.git({ cwd: request.dir, env: { GIT_INDEX_FILE: index } }, [
      `--git-dir=${join(this.scratch, ".git")}`,
      `--work-tree=${request.dir}`,
      "add",
      "--all",
      "--force",
    ]);
    const tree = await this.git({ cwd: this.scratch, env: { GIT_INDEX_FILE: index } }, [
      "write-tree",
    ]);
    const commit = await this.git({ cwd: this.scratch }, [
      ...IDENTITY,
      "commit-tree",
      tree,
      ...(request.parent === undefined ? [] : ["-p", request.parent]),
      "-m",
      request.message,
    ]);
    return { commit, tree };
  }

  async pushRef(request: { commit: string; ref: string; mode: PushMode }): Promise<void> {
    // An empty expectation makes the lease "the ref does not exist": a plain push would take a
    // branch that exists and builds on its own tip for a fast-forward.
    const lease = request.mode === "create" ? [`--force-with-lease=${request.ref}:`] : [];
    try {
      await this.git({ cwd: this.scratch, userConfig: true }, [
        "push",
        "--quiet",
        ...lease,
        this.remote,
        `${request.commit}:${request.ref}`,
      ]);
    } catch (error) {
      if (error instanceof CatalogRemoteError && REFUSED_PUSH.test(error.detail)) {
        throw new CatalogRefRaceError(request.ref);
      }
      throw error;
    }
  }

  private async commitOf(ref: string): Promise<string | undefined> {
    const found = await this.git({ cwd: this.scratch }, [
      "for-each-ref",
      "--format=%(objectname)",
      ref,
    ]);
    return found === "" ? undefined : found;
  }

  private async releaseOf(commit: string): Promise<ReleaseTagState> {
    const tree = await this.git({ cwd: this.scratch }, ["rev-parse", `${commit}^{tree}`]);
    // A release commit has one parent or none: this flow makes no merge.
    const parent = await this.git({ cwd: this.scratch }, ["log", "-1", "--format=%P", commit]);
    return { commit, tree, ...(parent !== "" && { parent }) };
  }

  private async tagsOn(tip: string): Promise<string[]> {
    const listed = await this.git({ cwd: this.scratch }, ["tag", "--points-at", tip]);
    return listed.split("\n").filter(Boolean);
  }

  private git(run: GitRun, args: readonly string[]): Promise<string> {
    return runCatalogGit(this.invocation.git, {
      ...run,
      args: [...this.invocation.redirect, ...args],
    });
  }
}

/** The session of one run over `remote`, staging in `scratch`. */
export function catalogSessionOver(
  remote: string,
  scratch: string,
  invocation: GitInvocation
): CatalogSession {
  return new GitCatalogSession(remote, scratch, invocation);
}
