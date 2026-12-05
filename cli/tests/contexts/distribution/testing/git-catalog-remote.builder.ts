import { GitCatalogRemoteAdapter } from "../../../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { makeTemporaryDirectory } from "../../../../src/shared/infrastructure/file-adapter.js";
import type { GitRunner } from "../../../../src/shared/ports/git-runner.js";

/** The catalog remote over real files, running git through `git`. */
export function aGitCatalogRemote(git: GitRunner): GitCatalogRemoteAdapter {
  return new GitCatalogRemoteAdapter(git, makeTemporaryDirectory);
}
