import { afterEach, describe, expect, it } from "vitest";
import { runGit } from "../../../../../src/contexts/distribution/infrastructure/publish/git-process.js";
import { aFailingGit } from "../../testing/stub-git.builder.js";

describe("when git is run for a catalog remote", () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  it("answers what git printed, without its trailing newline", async () => {
    await expect(runGit({ cwd: process.cwd(), env: process.env }, ["--version"])).resolves.toMatch(
      /^git version \S+$/
    );
  });

  it("names the failure when git cannot be run at all", async () => {
    await expect(runGit({ cwd: process.cwd(), env: { PATH: "" } }, ["--version"])).rejects.toThrow(
      expect.objectContaining({ code: "catalog-remote", detail: expect.stringContaining("ENOENT") })
    );
  });

  it.skipIf(process.platform === "win32")(
    "says a failure by what git printed, without the credential the remote address carried",
    async () => {
      const stub = await aFailingGit("fatal: unable to access 'https://tok3n@host.invalid/m.git/'");
      cleanups.push(stub.dispose);

      await expect(runGit({ cwd: process.cwd(), env: stub.env }, ["fetch"])).rejects.toThrow(
        expect.objectContaining({
          detail: "fatal: unable to access 'https://host.invalid/m.git/'",
        })
      );
    }
  );
});
