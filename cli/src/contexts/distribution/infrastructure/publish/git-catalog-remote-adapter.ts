import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";
import type { MakeTemporaryDirectory } from "../../../../shared/ports/file-writer.js";
import type { GitRunner } from "../../../../shared/ports/git-runner.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";
import type { CatalogSession } from "../../ports/publish/catalog-session.js";
import { catalogSessionOver, runCatalogGit } from "./git-catalog-session.js";

/** Serves hosted catalogs over real git, each session in a scratch repository of its own that
 * is removed when the session ends. A scratch outlives a hard kill of the process. */
export class GitCatalogRemoteAdapter implements CatalogRemote {
  constructor(
    private readonly git: GitRunner,
    private readonly makeTemporaryDirectory: MakeTemporaryDirectory
  ) {}

  async session<Result>(
    remote: string,
    work: (session: CatalogSession) => Promise<Result>,
    redirect?: GitRedirect
  ): Promise<Result> {
    const scratch = await this.makeTemporaryDirectory("aidd-catalog-");
    try {
      await runCatalogGit(this.git, { cwd: scratch.path, args: ["init", "--quiet"] });
      return await work(
        catalogSessionOver({ remote, scratch: scratch.path, git: this.git, redirect })
      );
    } finally {
      await scratch.dispose();
    }
  }
}
