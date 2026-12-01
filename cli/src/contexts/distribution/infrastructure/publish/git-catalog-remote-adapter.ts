import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CatalogRefRaceError, CatalogRemoteError } from "../../contract/distribution.error.js";
import type { CatalogRefs, ReleaseTagState } from "../../domain/publish/catalog-refs.js";
import type { CatalogRemote, PushMode, StagedTree } from "../../ports/catalog-remote.js";
import { runGit } from "./git-process.js";

/** A remote address a run reaches at another one: every git call reads `from` as `to`. */
export interface CatalogRedirect {
  readonly from: string;
  readonly to: string;
}

export interface GitCatalogRemoteOptions {
  /** What git runs with. Production keeps the ambient configuration, which holds the credential helper. */
  readonly env?: NodeJS.ProcessEnv;
  readonly redirect?: CatalogRedirect;
  /** Where the scratch repositories are made. */
  readonly scratchRoot?: string;
}

interface GitRun {
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
}

/** The identity a release commit carries, set here so no machine configuration is needed. */
const IDENTITY = ["-c", "user.name=AIDD Release", "-c", "user.email=release@ai-driven-dev.fr"];

/** What git prints for a push whose ref is not what the run read: a non-fast-forward, an existing
 * tag and a lease that no longer holds all say `[rejected]`. */
const REFUSED_PUSH = /\[rejected\]/;

/** Serves hosted catalogs over real git. A commit a run stages exists only in the scratch
 * repository of its remote, which the run's pushes read: `close` removes it.
 * A scratch outlives a hard kill of the process: only `close` removes it. */
export class GitCatalogRemoteAdapter implements CatalogRemote {
  private readonly scratches = new Map<string, string>();
  private readonly env: NodeJS.ProcessEnv;
  private readonly redirect: readonly string[];
  private readonly scratchRoot: string;

  constructor(options: GitCatalogRemoteOptions = {}) {
    this.env = { ...(options.env ?? process.env), GIT_TERMINAL_PROMPT: "0" };
    this.redirect =
      options.redirect === undefined
        ? []
        : ["-c", `url.${options.redirect.to}.insteadOf=${options.redirect.from}`];
    this.scratchRoot = options.scratchRoot ?? tmpdir();
  }

  async readRefs(request: { remote: string; branch: string; tag: string }): Promise<CatalogRefs> {
    const scratch = await this.scratchOf(request.remote);
    const family = `refs/tags/${request.branch}-v*`;
    await this.git({ cwd: scratch }, [
      "fetch",
      "--quiet",
      "--no-tags",
      request.remote,
      "+refs/heads/*:refs/remotes/origin/*",
      `+${family}:${family}`,
    ]);
    const tip = await this.commitOf(scratch, `refs/remotes/origin/${request.branch}`);
    const tagged = await this.commitOf(scratch, `refs/tags/${request.tag}`);
    return {
      ...(tip !== undefined && {
        stable: { commit: tip, tags: await this.tagsOn(scratch, tip) },
      }),
      ...(tagged !== undefined && { release: await this.releaseOf(scratch, tagged) }),
    };
  }

  async stageTree(request: {
    remote: string;
    dir: string;
    parent?: string;
    message: string;
  }): Promise<StagedTree> {
    const scratch = await this.scratchOf(request.remote);
    const index = join(scratch, "stage-index");
    await this.git({ cwd: request.dir, env: { GIT_INDEX_FILE: index } }, [
      `--git-dir=${join(scratch, ".git")}`,
      `--work-tree=${request.dir}`,
      "add",
      "--all",
      "--force",
    ]);
    const tree = await this.git({ cwd: scratch, env: { GIT_INDEX_FILE: index } }, ["write-tree"]);
    const commit = await this.git({ cwd: scratch }, [
      ...IDENTITY,
      "commit-tree",
      tree,
      ...(request.parent === undefined ? [] : ["-p", request.parent]),
      "-m",
      request.message,
    ]);
    return { commit, tree };
  }

  async pushRef(request: {
    remote: string;
    commit: string;
    ref: string;
    mode: PushMode;
  }): Promise<void> {
    const scratch = await this.scratchOf(request.remote);
    // An empty expectation makes the lease "the ref does not exist": a plain push would take a
    // branch that exists and builds on its own tip for a fast-forward.
    const lease = request.mode === "create" ? [`--force-with-lease=${request.ref}:`] : [];
    try {
      await this.git({ cwd: scratch }, [
        "push",
        "--quiet",
        ...lease,
        request.remote,
        `${request.commit}:${request.ref}`,
      ]);
    } catch (error) {
      if (error instanceof CatalogRemoteError && REFUSED_PUSH.test(error.detail)) {
        throw new CatalogRefRaceError(request.ref);
      }
      throw error;
    }
  }

  async close(): Promise<void> {
    const dirs = [...this.scratches.values()];
    this.scratches.clear();
    await Promise.all(dirs.map((dir) => rm(dir, { recursive: true })));
  }

  private async scratchOf(remote: string): Promise<string> {
    const known = this.scratches.get(remote);
    if (known !== undefined) return known;
    const dir = await mkdtemp(join(this.scratchRoot, "aidd-catalog-"));
    this.scratches.set(remote, dir);
    await this.git({ cwd: dir }, ["init", "--quiet"]);
    return dir;
  }

  private async commitOf(scratch: string, ref: string): Promise<string | undefined> {
    const found = await this.git({ cwd: scratch }, ["for-each-ref", "--format=%(objectname)", ref]);
    return found === "" ? undefined : found;
  }

  private async releaseOf(scratch: string, commit: string): Promise<ReleaseTagState> {
    const tree = await this.git({ cwd: scratch }, ["rev-parse", `${commit}^{tree}`]);
    // A release commit has one parent or none: this flow makes no merge.
    const parent = await this.git({ cwd: scratch }, ["log", "-1", "--format=%P", commit]);
    return { commit, tree, ...(parent !== "" && { parent }) };
  }

  private async tagsOn(scratch: string, tip: string): Promise<string[]> {
    const listed = await this.git({ cwd: scratch }, ["tag", "--points-at", tip]);
    return listed.split("\n").filter(Boolean);
  }

  private git(run: GitRun, args: readonly string[]): Promise<string> {
    return runGit({ cwd: run.cwd, env: { ...this.env, ...run.env } }, [...this.redirect, ...args]);
  }
}
