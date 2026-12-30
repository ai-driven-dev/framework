import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { GitRedirect } from "../../../../../src/shared/domain/git/git-redirect.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { aBuiltCatalog } from "../../testing/built-catalog.builder.js";
import { InMemoryCatalogRemote } from "../../testing/catalog-remote.fake.js";
import { aPublicationRun } from "../../testing/publication-run.builder.js";

const REMOTE = "memory://marketplaces";
/** Absolute on every platform: the use case resolves the plugin directories, and on Windows that adds a drive. */
const DIR = resolve("/build/claude").replaceAll("\\", "/");

async function publishing(redirect?: GitRedirect, variant?: "models") {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR);
  const remote = new InMemoryCatalogRemote(fs);
  return { remote, ...aPublicationRun(fs, remote, REMOTE, DIR, redirect, variant) };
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

  it("pushes the commit of the variant tag to the variant branch of the tool", async () => {
    const { remote, tagged, advance } = await publishing(undefined, "models");
    await tagged("v1.0.0");
    remote.pushes.length = 0;

    await advance("v1.0.0");

    expect(remote.pushes).toEqual([
      {
        ref: "refs/heads/claude-models",
        mode: "fast-forward",
        commit: remote.refCommit(REMOTE, "refs/tags/claude-models-v1.0.0"),
      },
    ]);
  });

  it("opens its session with the redirect it was asked for", async () => {
    const redirect = { from: REMOTE, to: "/bare.git" };
    const { remote, tagged, advance } = await publishing(redirect);
    await tagged("v1.0.0");
    remote.redirects.length = 0;

    await advance("v1.0.0");

    expect(remote.redirects).toEqual([redirect]);
  });

  it("sends nothing to the remote for a version that is not a release", async () => {
    const { remote, advance } = await publishing();

    await expect(advance("1.0.0")).rejects.toThrow();

    expect(remote.calls).toEqual([]);
  });
});
