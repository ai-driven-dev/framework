import type { GitRun, GitRunner } from "../../../../shared/ports/git-runner.js";

/** One git call in a repository of the person's, so under their git configuration: their
 * `safe.directory` and their `insteadOf` are read there and nowhere else. */
export function runGit(git: GitRunner, cwd: string, args: readonly string[]): GitRun {
  return git.runSync(cwd, args, { userConfig: true });
}
