import { afterEach, describe, expect, it } from "vitest";
import { runCatalogGit } from "../../../../../src/contexts/distribution/infrastructure/publish/catalog-git.js";
import { sandboxGitRunner } from "../../../../shared/testing/git-sandbox.builder.js";
import { aFailingGit } from "../../../../shared/testing/stub-git.builder.js";

describe("when git is run for a catalog remote", () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
  });

  it("names the failure when git cannot be run at all", async () => {
    await expect(
      runCatalogGit(sandboxGitRunner({ PATH: "" }), { cwd: process.cwd(), args: ["--version"] })
    ).rejects.toThrow(
      expect.objectContaining({ code: "catalog-remote", detail: expect.stringContaining("ENOENT") })
    );
  });

  it.skipIf(process.platform === "win32")(
    "says a failure by what git printed, without the credential the remote address carried",
    async () => {
      const stub = await aFailingGit("fatal: unable to access 'https://tok3n@host.invalid/m.git/'");
      cleanups.push(stub.dispose);

      await expect(
        runCatalogGit(sandboxGitRunner(stub.env), { cwd: process.cwd(), args: ["fetch"] })
      ).rejects.toThrow(
        expect.objectContaining({
          detail: "fatal: unable to access 'https://host.invalid/m.git/'",
        })
      );
    }
  );
});
