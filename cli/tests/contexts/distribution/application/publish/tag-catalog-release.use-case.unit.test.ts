import { describe, expect, it } from "vitest";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { aBuiltCatalog, type BuiltCatalogOptions } from "../../testing/built-catalog.builder.js";
import { InMemoryCatalogRemote } from "../../testing/catalog-remote.fake.js";
import { aPublicationRun, failureOf } from "../../testing/publication-run.builder.js";

const REMOTE = "memory://marketplaces";
const DIR = "/build/claude";

async function tagging(catalog: BuiltCatalogOptions = {}) {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR, catalog);
  const remote = new InMemoryCatalogRemote(fs);
  return { fs, remote, tag: aPublicationRun(fs, remote, REMOTE, DIR).tag };
}

describe("when a built catalog is tagged as a release", () => {
  it("tags it, and lists each plugin with the version its manifest declares", async () => {
    const { remote, tag } = await tagging();

    const result = await tag("v1.0.0");

    expect(result).toEqual({
      outcome: "tagged",
      plugins: [
        { plugin: "aidd-dev", version: "1.0.0" },
        { plugin: "aidd-vcs", version: "2.1.0" },
      ],
    });
    expect(remote.refCommit(REMOTE, "refs/tags/claude-v1.0.0")).toBeDefined();
  });

  it("stages the catalog once when the release builds on nothing", async () => {
    const { remote, tag } = await tagging();

    await tag("v1.0.0");

    expect(remote.calls.filter((call) => call === "stageTree")).toHaveLength(1);
  });

  it("moves no branch", async () => {
    const { remote, tag } = await tagging();

    await tag("v1.0.0");

    expect(remote.refCommit(REMOTE, "refs/heads/claude")).toBeUndefined();
  });

  it("closes the remote when it is done", async () => {
    const { remote, tag } = await tagging();

    await tag("v1.0.0");

    expect(remote.closes).toBe(1);
  });

  it("answers a replay of the same content as already tagged, and pushes nothing more", async () => {
    const { remote, tag } = await tagging();
    await tag("v1.0.0");
    const pushes = remote.calls.filter((call) => call === "pushRef").length;

    const replay = await tag("v1.0.0");

    expect(replay.outcome).toBe("already-tagged");
    expect(remote.calls.filter((call) => call === "pushRef")).toHaveLength(pushes);
  });

  it("refuses the same version with another tree, and pushes nothing", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.0.0");
    const pushes = remote.calls.filter((call) => call === "pushRef").length;
    await fs.writeFile(`${DIR}/README.md`, "changed");

    const failure = await failureOf(() => tag("v1.0.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "catalog-tag-conflict", tag: "claude-v1.0.0" })
    );
    expect(remote.calls.filter((call) => call === "pushRef")).toHaveLength(pushes);
  });

  it("builds a new release on the commit its stable branch serves", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.0.0");
    const served = remote.refCommit(REMOTE, "refs/tags/claude-v1.0.0");
    remote.serve(REMOTE, "claude", served);
    await fs.writeFile(`${DIR}/README.md`, "next");

    await tag("v1.1.0");

    const next = remote.refCommit(REMOTE, "refs/tags/claude-v1.1.0");
    expect(next && remote.parentOf(next)).toBe(served);
  });

  it("makes an older release a root commit, apart from the one its stable branch serves", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.1.0");
    remote.serve(REMOTE, "claude", remote.refCommit(REMOTE, "refs/tags/claude-v1.1.0"));
    await fs.writeFile(`${DIR}/README.md`, "patch");

    await tag("v1.0.1");

    const older = remote.refCommit(REMOTE, "refs/tags/claude-v1.0.1");
    expect(older && remote.parentOf(older)).toBeUndefined();
  });

  it("refuses to take a tag another run made, even onto history the release builds on, and reads it as a conflict on replay", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.0.0");
    const served = remote.refCommit(REMOTE, "refs/tags/claude-v1.0.0");
    remote.serve(REMOTE, "claude", served);
    await fs.writeFile(`${DIR}/README.md`, "next");
    remote.beforePush = () => remote.tagAt(REMOTE, "claude-v1.1.0", served);

    const race = await failureOf(() => tag("v1.1.0"));
    remote.beforePush = undefined;
    const replay = await failureOf(() => tag("v1.1.0"));

    expect(race).toEqual(
      expect.objectContaining({ code: "catalog-ref-race", ref: "refs/tags/claude-v1.1.0" })
    );
    expect(replay).toEqual(expect.objectContaining({ code: "catalog-tag-conflict" }));
    expect(remote.refCommit(REMOTE, "refs/tags/claude-v1.1.0")).toBe(served);
  });

  it("refuses a stable branch that ends on a commit with no release tag, and pushes nothing", async () => {
    const { fs, remote, tag } = await tagging();
    const staged = await remote.stageTree({ remote: REMOTE, dir: DIR, message: "by hand" });
    remote.serve(REMOTE, "claude", staged.commit);
    await fs.writeFile(`${DIR}/README.md`, "next");

    const failure = await failureOf(() => tag("v1.0.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "untagged-stable-tip", branch: "claude" })
    );
    expect(remote.calls).not.toContain("pushRef");
  });

  it.each(["1.2.0", "v1.2.0-rc.1"])(
    "refuses the version %s before it asks the remote anything",
    async (version) => {
      const { remote, tag } = await tagging();

      const failure = await failureOf(() => tag(version));

      expect(failure).toEqual(
        expect.objectContaining({ code: "invalid-release-version", version })
      );
      expect(remote.calls).toEqual([]);
    }
  );

  it("refuses a catalog named otherwise before it asks the remote anything", async () => {
    const { remote, tag } = await tagging({ name: "aidd-marketplace" });

    const failure = await failureOf(() => tag("v1.0.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "hosted-catalog-name", found: "aidd-marketplace" })
    );
    expect(remote.calls).toEqual([]);
  });

  it.each([
    ["declares no version", { plugins: { "aidd-dev": "1.0.0", "aidd-vcs": undefined } }],
    ["is missing", { withoutManifest: ["aidd-vcs"] }],
  ])(
    "refuses a plugin whose manifest %s, before it asks the remote anything",
    async (_case, catalog) => {
      const { remote, tag } = await tagging(catalog);

      const failure = await failureOf(() => tag("v1.0.0"));

      expect(failure).toEqual(
        expect.objectContaining({ code: "plugin-version-missing", plugin: "aidd-vcs" })
      );
      expect(remote.calls).toEqual([]);
    }
  );

  it("closes the remote when a rule refuses the release", async () => {
    const { fs, remote, tag } = await tagging();
    await tag("v1.0.0");
    await fs.writeFile(`${DIR}/README.md`, "changed");

    await failureOf(() => tag("v1.0.0"));

    expect(remote.closes).toBe(2);
  });
});
