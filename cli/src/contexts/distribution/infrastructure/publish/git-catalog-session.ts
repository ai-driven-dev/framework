import { join } from "node:path";
import { errorMessage } from "../../../../shared/domain/describe-error.js";
import {
  type GitRedirect,
  gitRedirectEnvironment,
} from "../../../../shared/domain/git/git-redirect.js";
import type { GitOptions, GitRunner } from "../../../../shared/ports/git-runner.js";
import { CatalogRefRaceError, CatalogRemoteError } from "../../contract/distribution.error.js";
import { withoutCredentials } from "../../domain/inject-token.model.js";
import type { CatalogRefs, ReleaseTagState } from "../../domain/publish/catalog-refs.js";
import type { CatalogSession, PushMode, StagedTree } from "../../ports/publish/catalog-session.js";

/** One git call: where, with what, and under which options. */
interface GitCall extends GitOptions {
  readonly cwd: string;
  readonly args: readonly string[];
}

/** Runs `git`, and says a failure as a `CatalogRemoteError` without the credential it ran with. */
export async function runCatalogGit(git: GitRunner, call: GitCall): Promise<string> {
  const { cwd, args, ...options } = call;
  try {
    return await git.run(cwd, args, options);
  } catch (error) {
    throw new CatalogRemoteError(withoutCredentials(errorMessage(error)));
  }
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
    private readonly git: GitRunner,
    private readonly redirect: NodeJS.ProcessEnv
  ) {}

  async readRefs(request: { branch: string; tag: string }): Promise<CatalogRefs> {
    const family = `refs/tags/${request.branch}-v*`;
    await this.run({ cwd: this.scratch, userConfig: true }, [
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
    await this.run({ cwd: request.dir, env: { GIT_INDEX_FILE: index } }, [
      `--git-dir=${join(this.scratch, ".git")}`,
      `--work-tree=${request.dir}`,
      "add",
      "--all",
      "--force",
    ]);
    const tree = await this.run({ cwd: this.scratch, env: { GIT_INDEX_FILE: index } }, [
      "write-tree",
    ]);
    const commit = await this.run({ cwd: this.scratch }, [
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
      await this.run({ cwd: this.scratch, userConfig: true }, [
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
    const found = await this.run({ cwd: this.scratch }, [
      "for-each-ref",
      "--format=%(objectname)",
      ref,
    ]);
    return found === "" ? undefined : found;
  }

  private async releaseOf(commit: string): Promise<ReleaseTagState> {
    const tree = await this.run({ cwd: this.scratch }, ["rev-parse", `${commit}^{tree}`]);
    // A release commit has one parent or none: this flow makes no merge.
    const parent = await this.run({ cwd: this.scratch }, ["log", "-1", "--format=%P", commit]);
    return { commit, tree, ...(parent !== "" && { parent }) };
  }

  private async tagsOn(tip: string): Promise<string[]> {
    const listed = await this.run({ cwd: this.scratch }, ["tag", "--points-at", tip]);
    return listed.split("\n").filter(Boolean);
  }

  private run(call: Omit<GitCall, "args">, args: readonly string[]): Promise<string> {
    return runCatalogGit(this.git, { ...call, env: { ...this.redirect, ...call.env }, args });
  }
}

/** The session of one run over `remote`, staging in `scratch`, and reading `redirect.from` as
 * `redirect.to` when given. */
export function catalogSessionOver(over: {
  readonly remote: string;
  readonly scratch: string;
  readonly git: GitRunner;
  readonly redirect?: GitRedirect;
}): CatalogSession {
  const { remote, scratch, git, redirect } = over;
  const environment = redirect === undefined ? {} : gitRedirectEnvironment(redirect);
  return new GitCatalogSession(remote, scratch, git, environment);
}
