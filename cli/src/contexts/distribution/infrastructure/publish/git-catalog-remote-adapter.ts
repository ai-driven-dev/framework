import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GitRunner } from "../../../../shared/ports/git-runner.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";
import type { CatalogSession } from "../../ports/publish/catalog-session.js";
import { runCatalogGit } from "./catalog-git.js";
import { catalogSessionOver, type GitInvocation } from "./git-catalog-session.js";

/** A remote address a run reaches at another one: every git call reads `from` as `to`. */
export interface CatalogRedirect {
  readonly from: string;
  readonly to: string;
}

export interface GitCatalogRemoteOptions {
  readonly redirect?: CatalogRedirect;
  /** Where the scratch repositories are made. */
  readonly scratchRoot?: string;
}

/** Serves hosted catalogs over real git, each session in a scratch repository of its own that
 * is removed when the session ends. A scratch outlives a hard kill of the process. */
export class GitCatalogRemoteAdapter implements CatalogRemote {
  private readonly invocation: GitInvocation;
  private readonly scratchRoot: string;

  constructor(git: GitRunner, options: GitCatalogRemoteOptions = {}) {
    this.invocation = {
      git,
      redirect:
        options.redirect === undefined
          ? []
          : ["-c", `url.${options.redirect.to}.insteadOf=${options.redirect.from}`],
    };
    this.scratchRoot = options.scratchRoot ?? tmpdir();
  }

  async session<Result>(
    remote: string,
    work: (session: CatalogSession) => Promise<Result>
  ): Promise<Result> {
    const scratch = await mkdtemp(join(this.scratchRoot, "aidd-catalog-"));
    try {
      await runCatalogGit(this.invocation.git, { cwd: scratch, args: ["init", "--quiet"] });
      return await work(catalogSessionOver(remote, scratch, this.invocation));
    } finally {
      await rm(scratch, { recursive: true });
    }
  }
}
