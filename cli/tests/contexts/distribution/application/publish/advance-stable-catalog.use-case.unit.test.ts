import { describe, expect, it } from "vitest";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { aBuiltCatalog } from "../../testing/built-catalog.builder.js";
import { InMemoryCatalogRemote } from "../../testing/catalog-remote.fake.js";
import { aPublicationRun, failureOf } from "../../testing/publication-run.builder.js";

const REMOTE = "memory://marketplaces";
const DIR = "/build/claude";
const BRANCH = "refs/heads/claude";
const tagRef = (version: string) => `refs/tags/claude-${version}`;

async function publishing() {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR);
  const remote = new InMemoryCatalogRemote(fs);
  return { remote, ...aPublicationRun(fs, remote, REMOTE, DIR) };
}

describe("when a tagged release is advanced to the stable branch", () => {
  it("makes the branch name the commit of the tag", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");

    const result = await advance("v1.0.0");

    expect(result.outcome).toBe("advanced");
    expect(remote.refCommit(REMOTE, BRANCH)).toBe(remote.refCommit(REMOTE, tagRef("v1.0.0")));
  });

  it("moves the branch from the release it serves to a newer one built on it", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    await tagged("v1.1.0");

    const result = await advance("v1.1.0");

    expect(result.outcome).toBe("advanced");
    expect(remote.refCommit(REMOTE, BRANCH)).toBe(remote.refCommit(REMOTE, tagRef("v1.1.0")));
  });

  it("leaves the branch on a newer release when an older one is tagged", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.1.0");
    await advance("v1.1.0");
    await tagged("v1.0.1");

    const result = await advance("v1.0.1");

    expect(result.outcome).toBe("stale");
    expect(remote.refCommit(REMOTE, BRANCH)).toBe(remote.refCommit(REMOTE, tagRef("v1.1.0")));
  });

  it("changes nothing when the release is the one already served", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    const pushes = remote.calls.filter((call) => call === "pushRef").length;

    const result = await advance("v1.0.0");

    expect(result.outcome).toBe("stale");
    expect(remote.calls.filter((call) => call === "pushRef")).toHaveLength(pushes);
  });

  it("refuses a version that was never tagged", async () => {
    const { remote, advance } = await publishing();

    const failure = await failureOf(() => advance("v1.0.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "catalog-tag-missing", tag: "claude-v1.0.0" })
    );
    expect(remote.calls).not.toContain("pushRef");
  });

  it("refuses a stable branch that ends on a commit with no release tag", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");
    const byHand = await remote.stageTree({ remote: REMOTE, dir: DIR, message: "by hand" });
    remote.serve(REMOTE, "claude", byHand.commit);
    const pushes = remote.calls.filter((call) => call === "pushRef").length;

    const failure = await failureOf(() => advance("v1.0.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "untagged-stable-tip", branch: "claude" })
    );
    expect(remote.calls.filter((call) => call === "pushRef")).toHaveLength(pushes);
  });

  it("refuses a version that is not a release before it asks the remote anything", async () => {
    const { remote, advance } = await publishing();

    const failure = await failureOf(() => advance("1.0.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "invalid-release-version" }));
    expect(remote.calls).toEqual([]);
  });

  it("refuses to move a branch another run moved off the history it read", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    await tagged("v1.1.0");
    remote.beforePush = () => remote.serve(REMOTE, "claude", "another-run");

    const failure = await failureOf(() => advance("v1.1.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "catalog-ref-race", ref: BRANCH }));
    expect(remote.refCommit(REMOTE, BRANCH)).toBe("another-run");
  });

  it("closes the remote whether the branch moved or a rule refused", async () => {
    const { remote, tagged, advance } = await publishing();
    await tagged("v1.0.0");

    await advance("v1.0.0");
    await failureOf(() => advance("v9.9.9"));

    expect(remote.closes).toBe(3);
  });
});
