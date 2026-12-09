import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { GitRedirect } from "../../../../../src/shared/domain/git/git-redirect.js";
import { AiddError } from "../../../../../src/shared/domain/shared.error.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { aBuiltCatalog, type BuiltCatalogOptions } from "../../testing/built-catalog.builder.js";
import { InMemoryCatalogRemote } from "../../testing/catalog-remote.fake.js";
import { aPublicationRun } from "../../testing/publication-run.builder.js";

const REMOTE = "memory://marketplaces";
/** Absolute on every platform: the use case resolves the plugin directories, and on Windows that adds a drive. */
const DIR = resolve("/build/claude").replaceAll("\\", "/");

async function tagging(
  catalog: BuiltCatalogOptions = {},
  redirect?: GitRedirect,
  variant?: "models"
) {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR, catalog);
  const remote = new InMemoryCatalogRemote(fs);
  return { fs, remote, tag: aPublicationRun(fs, remote, REMOTE, DIR, redirect, variant).tag };
}

/** The decisions are held by `publication-decision.unit.test.ts` and, on a real remote, by
 * `publish-catalog.integration.test.ts`: what is held here is what the use case does around them. */
describe("when a built catalog is tagged as a release", () => {
  it("lists each plugin with the version its manifest declares", async () => {
    const { tag } = await tagging();

    const result = await tag("v1.0.0");

    expect(result.plugins).toEqual([
      { plugin: "aidd-dev", version: "1.0.0" },
      { plugin: "aidd-vcs", version: "2.1.0" },
    ]);
  });

  it("opens its session with the redirect it was asked for", async () => {
    const redirect = { from: REMOTE, to: "/bare.git" };
    const { remote, tag } = await tagging({}, redirect);

    await tag("v1.0.0");

    expect(remote.redirects).toEqual([redirect]);
  });

  it("pushes the tag once, in create mode, and no branch", async () => {
    const { remote, tag } = await tagging();

    await tag("v1.0.0");

    expect(remote.pushes).toEqual([
      { ref: "refs/tags/claude-v1.0.0", mode: "create", commit: expect.any(String) },
    ]);
  });

  it("pushes a variant on the tag family of its own", async () => {
    const { remote, tag } = await tagging({}, undefined, "models");

    const result = await tag("v1.0.0");

    expect([result.tag, remote.pushes.map((push) => push.ref)]).toEqual([
      "claude-models-v1.0.0",
      ["refs/tags/claude-models-v1.0.0"],
    ]);
  });

  it("refuses a variant catalog named otherwise before any push", async () => {
    const { remote, tag } = await tagging({ name: "aidd-marketplace" }, undefined, "models");

    await expect(tag("v1.0.0")).rejects.toThrow();

    expect(remote.pushes).toEqual([]);
  });

  it("stages the catalog once when the release builds on nothing", async () => {
    const { remote, tag } = await tagging();

    await tag("v1.0.0");

    expect(remote.stagedParents).toEqual([undefined]);
  });

  it("stages it again on the served tip the decision names", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.0.0");
    const served = remote.refCommit(REMOTE, "refs/tags/claude-v1.0.0");
    remote.serve(REMOTE, "claude", served);
    await fs.writeFile(`${DIR}/README.md`, "next");
    remote.stagedParents.length = 0;

    await tag("v1.1.0");

    expect(remote.stagedParents).toEqual([undefined, served]);
  });

  it.each([
    ["a version that is not a release", {}, "1.2.0"],
    ["a catalog named otherwise", { name: "aidd-marketplace" }, "v1.0.0"],
    [
      "a plugin whose manifest declares no version",
      { plugins: { "aidd-dev": undefined } },
      "v1.0.0",
    ],
    ["a plugin whose manifest is missing", { withoutManifest: ["aidd-dev"] }, "v1.0.0"],
    ["a plugin the catalog reads from a repository", { fromRepository: ["aidd-dev"] }, "v1.0.0"],
  ])("sends nothing to the remote for %s", async (_case, catalog, version) => {
    const { remote, tag } = await tagging(catalog);

    await expect(tag(version)).rejects.toBeInstanceOf(AiddError);

    expect(remote.calls).toEqual([]);
  });
});
