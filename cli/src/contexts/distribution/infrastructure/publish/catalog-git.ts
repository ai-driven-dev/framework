import { errorMessage } from "../../../../shared/domain/describe-error.js";
import type { GitOptions, GitRunner } from "../../../../shared/ports/git-runner.js";
import { CatalogRemoteError } from "../../contract/distribution.error.js";
import { withoutCredentials } from "../../domain/inject-token.model.js";

/** One git call: where, with what, and under which options. */
export interface GitCall extends GitOptions {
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
