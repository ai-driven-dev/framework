import { describe, expect, it } from "vitest";
import { runGit } from "../../../../../src/contexts/telemetry/infrastructure/git/run-git.js";
import type { GitOptions } from "../../../../../src/shared/ports/git-runner.js";

describe("running git in a repository of the person's", () => {
  it("asks for the configuration of the person, which the runner reads only when asked", () => {
    const asked: (GitOptions | undefined)[] = [];
    const git = {
      runSync: (_cwd: string, _args: readonly string[], options?: GitOptions) => {
        asked.push(options);
        return { status: 0, stdout: "" };
      },
      run: async () => "",
    };

    runGit(git, "/repository", ["status"]);

    expect(asked).toEqual([{ userConfig: true }]);
  });
});
