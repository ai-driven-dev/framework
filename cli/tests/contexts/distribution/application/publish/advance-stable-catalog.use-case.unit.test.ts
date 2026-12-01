import { describe, expect, it } from "vitest";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { aBuiltCatalog } from "../../testing/built-catalog.builder.js";
import { InMemoryCatalogRemote } from "../../testing/catalog-remote.fake.js";
import { aPublicationRun, failureOf } from "../../testing/publication-run.builder.js";

const REMOTE = "memory://marketplaces";
const DIR = "/build/claude";

async function publishing() {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR);
  const remote = new InMemoryCatalogRemote(fs);
  return { remote, ...aPublicationRun(fs, remote, REMOTE, DIR) };
}

/** The decisions are held by `publication-decision.unit.test.ts` and, on a real remote, by
 * `publish-catalog.integration.test.ts`: what is held here is what the use case does around them. */
describe("when a tagged release is advanced to the stable branch", () => {
  it("pushes the commit of the tag to the branch of the tool, in fast-forward mode", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");
    remote.pushes.length = 0;

    await advance("v1.0.0");

    expect(remote.pushes).toEqual([
      {
        ref: "refs/heads/claude",
        mode: "fast-forward",
        commit: remote.refCommit(REMOTE, "refs/tags/claude-v1.0.0"),
      },
    ]);
  });

  it("closes the remote when it is done", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");

    await advance("v1.0.0");

    expect(remote.closes).toBe(2);
  });

  it("closes the remote when the release is refused", async () => {
    const { remote, advance } = await publishing();

    await failureOf(() => advance("v1.0.0"));

    expect(remote.closes).toBe(1);
  });

  it("sends nothing to the remote for a version that is not a release", async () => {
    const { remote, advance } = await publishing();

    await expect(advance("1.0.0")).rejects.toThrow();

    expect(remote.calls).toEqual([]);
  });
});
