import type { GitRunner } from "../../../../src/shared/ports/git-runner.js";

/** A git that is only awaited, as a clone is, answering through `run`. */
export function anAwaitedGit(run: GitRunner["run"]): GitRunner {
  return {
    run,
    runSync: () => {
      throw new Error("this git is only awaited");
    },
  };
}
