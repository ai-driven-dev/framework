import { afterEach, describe, expect, it } from "vitest";
import { aGitPublication } from "../../testing/git-publication.builder.js";
import { failureOf } from "../../testing/publication-run.builder.js";

const tagRef = (version: string) => `refs/tags/claude-${version}`;
const BRANCH = "refs/heads/claude";

describe("when a catalog is published to a real git remote", () => {
  const worlds: Awaited<ReturnType<typeof aGitPublication>>[] = [];

  afterEach(async () => {
    for (const world of worlds.splice(0)) await world.dispose();
  });

  async function given(catalog?: Parameters<typeof aGitPublication>[0], variant?: "models") {
    const world = await aGitPublication(catalog, variant);
    worlds.push(world);
    return world;
  }

  it("puts the first release on its tag and its branch, on one commit", async () => {
    const { bare, tag, advance } = await given();

    await tag("v1.0.0");
    await advance("v1.0.0");

    expect(bare.refNames().sort()).toEqual([BRANCH, tagRef("v1.0.0")]);
    expect(bare.refCommit(BRANCH)).toBe(bare.refCommit(tagRef("v1.0.0")));
  });

  it("serves the default catalog and its variant on branches and tags of their own, advanced independently", async () => {
    const { bare, tagged, advance, variant } = await given(undefined, "models");

    await tagged("v1.0.0");
    await advance("v1.0.0");
    await variant.tagged("v1.0.0");
    await variant.advance("v1.0.0");
    await tagged("v1.1.0");
    await advance("v1.1.0");

    expect(bare.refNames().sort()).toEqual([
      BRANCH,
      "refs/heads/claude-models",
      "refs/tags/claude-models-v1.0.0",
      tagRef("v1.0.0"),
      tagRef("v1.1.0"),
    ]);
    expect(bare.refCommit("refs/heads/claude-models")).toBe(
      bare.refCommit("refs/tags/claude-models-v1.0.0")
    );
    expect(bare.refCommit(BRANCH)).toBe(bare.refCommit(tagRef("v1.1.0")));
  });

  it("builds the next release on the commit the branch served, and fast-forwards the branch to it", async () => {
    const { bare, tagged, advance } = await given();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    const served = bare.refCommit(BRANCH) ?? "";

    await tagged("v1.1.0");
    const result = await advance("v1.1.0");

    const next = bare.refCommit(tagRef("v1.1.0")) ?? "";
    expect(result.outcome).toBe("advanced");
    expect(bare.parentsOf(next)).toEqual([served]);
    expect(bare.refCommit(BRANCH)).toBe(next);
  });

  it("changes no ref when a release is replayed with the same tree", async () => {
    const { tag, advance, refs } = await given();
    await tag("v1.0.0");
    await advance("v1.0.0");
    const before = refs();

    await tag("v1.0.0");
    const again = await advance("v1.0.0");

    expect([again.outcome, refs()]).toEqual(["current", before]);
  });

  it("refuses a release replayed with another tree, and pushes nothing", async () => {
    const { tag, tagged, refs } = await given();
    await tag("v1.0.0");
    const before = refs();

    const failure = await failureOf(() => tagged("v1.0.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "catalog-tag-conflict" }));
    expect(refs()).toEqual(before);
  });

  it("tags an older release apart from the history it serves, and leaves the branch on the newer one", async () => {
    const { bare, tagged, advance } = await given();
    await tagged("v1.1.0");
    await advance("v1.1.0");
    const served = bare.refCommit(BRANCH);

    await tagged("v1.0.1");
    const result = await advance("v1.0.1");

    expect(result.outcome).toBe("stale");
    expect(bare.parentsOf(bare.refCommit(tagRef("v1.0.1")) ?? "")).toEqual([]);
    expect(bare.refCommit(BRANCH)).toBe(served);
  });

  it("refuses a stable branch that ends on a commit with no release tag, and pushes nothing", async () => {
    const { bare, tag, tagged, advance, refs } = await given();
    await tag("v1.0.0");
    await advance("v1.0.0");
    await tagged("v1.1.0");
    bare.untagBranch(BRANCH);
    const before = refs();

    const failures = [
      await failureOf(() => tagged("v1.2.0")),
      await failureOf(() => advance("v1.1.0")),
    ];

    expect(failures).toEqual([
      expect.objectContaining({ code: "untagged-stable-tip", branch: "claude" }),
      expect.objectContaining({ code: "untagged-stable-tip", branch: "claude" }),
    ]);
    expect(refs()).toEqual(before);
  });

  it("refuses a release tagged before a newer one was served, and says no retry can serve it", async () => {
    const { tagged, advance, refs } = await given();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    await tagged("v1.2.0");
    await tagged("v1.1.0");
    await advance("v1.1.0");
    const before = refs();

    const failure = await failureOf(() => advance("v1.2.0"));

    expect(failure).toEqual(
      expect.objectContaining({ code: "release-built-on-older-history", tag: "claude-v1.2.0" })
    );
    expect(refs()).toEqual(before);
  });

  it("refuses to advance a version nobody tagged", async () => {
    const { advance, refs } = await given();

    const failure = await failureOf(() => advance("v1.0.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "catalog-tag-missing" }));
    expect(refs()).toEqual({});
  });

  it("refuses a catalog named otherwise before it reaches the remote", async () => {
    const { tag, refs } = await given({ name: "aidd-marketplace" });

    const failure = await failureOf(() => tag("v1.0.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "hosted-catalog-name" }));
    expect(refs()).toEqual({});
  });

  it("refuses a plugin manifest without a version before it pushes anything", async () => {
    const { tag, refs } = await given({ plugins: { "aidd-dev": undefined } });

    const failure = await failureOf(() => tag("v1.0.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "plugin-version-missing" }));
    expect(refs()).toEqual({});
  });

  it("refuses to move a branch another run moved while this one was publishing", async () => {
    const { bare, other, tagged, advance, interruptedBy, refs } = await given();
    await tagged("v1.0.0");
    await advance("v1.0.0");
    await tagged("v1.1.0");
    const racer = interruptedBy(async () => {
      await other.tagged("v1.2.0");
      await other.advance("v1.2.0");
    });
    const before = bare.refCommit(BRANCH);

    const failure = await failureOf(() => racer.advance("v1.1.0"));

    expect(failure).toEqual(expect.objectContaining({ code: "catalog-ref-race", ref: BRANCH }));
    expect(bare.refCommit(BRANCH)).toBe(bare.refCommit(tagRef("v1.2.0")));
    expect(bare.refCommit(BRANCH)).not.toBe(before);
    expect(refs()[tagRef("v1.1.0")]).toBeDefined();
  });

  it("refuses to take a tag another run made while this one was publishing, and reads it on replay", async () => {
    const { bare, other, interruptedBy, tag, dir, fs } = await given();
    await fs.writeFile(`${dir}/RELEASE.txt`, "mine");
    const racer = interruptedBy(async () => {
      await fs.writeFile(`${dir}/RELEASE.txt`, "theirs");
      await other.tag("v1.0.0");
      await fs.writeFile(`${dir}/RELEASE.txt`, "mine");
    });
    const theirs = () => bare.refCommit(tagRef("v1.0.0"));

    const race = await failureOf(() => racer.tag("v1.0.0"));
    const taken = theirs();
    const replay = await failureOf(() => tag("v1.0.0"));

    expect(race).toEqual(
      expect.objectContaining({ code: "catalog-ref-race", ref: tagRef("v1.0.0") })
    );
    expect(replay).toEqual(expect.objectContaining({ code: "catalog-tag-conflict" }));
    expect(theirs()).toBe(taken);
  });
});
