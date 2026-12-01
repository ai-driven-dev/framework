import type { GitRunner } from "../../../../shared/ports/git-runner.js";
import type { GitUserSource } from "../../ports/identity/git-user-source.js";
import { runGit } from "./run-git.js";

export class GitUserSourceAdapter implements GitUserSource {
  constructor(private readonly git: GitRunner) {}

  async userIn(cwd: string): Promise<string | null> {
    for (const key of ["user.name", "user.email"]) {
      // A key not set, or a config git cannot read, prints nothing: `on` refuses the latter.
      const value = runGit(this.git, cwd, ["config", "--get", key]).stdout.trim();
      if (value !== "") return value;
    }
    return null;
  }
}
