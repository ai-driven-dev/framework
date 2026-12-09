import { describe, expect, it } from "vitest";
import type { CatalogRefs } from "../../../../../src/contexts/distribution/domain/publish/catalog-refs.js";
import {
  advanceDecision,
  tagDecision,
} from "../../../../../src/contexts/distribution/domain/publish/publication-decision.js";

const NEW_TREE = "tree-new";

/** A remote serving `served` on its stable branch, with `tagged` as the version tag asked about. */
function remote(
  options: { served?: string[]; tipCommit?: string; tagged?: string; builtOn?: string | null } = {}
) {
  const refs: CatalogRefs = {
    ...(options.served !== undefined && {
      stable: {
        commit: options.tipCommit ?? "tip",
        tags: options.served.map((version) => `claude-${version}`),
      },
    }),
    ...(options.tagged !== undefined && {
      release: {
        commit: "tagged",
        tree: options.tagged,
        // Built on the tip it is served after, unless the case says otherwise; null is a root commit.
        ...(options.builtOn !== null && { parent: options.builtOn ?? options.tipCommit ?? "tip" }),
      },
    }),
  };
  return refs;
}

const tagging = (refs: CatalogRefs, version = "v1.1.0", tree = NEW_TREE) =>
  tagDecision({ channel: "claude", refs, tree, version });
const advancing = (refs: CatalogRefs, version = "v1.1.0") =>
  advanceDecision({ channel: "claude", refs, version });

describe("when a release is tagged", () => {
  it("makes a root commit when nothing is served yet", () => {
    expect(tagging(remote())).toEqual({ kind: "tag" });
  });

  it("builds on the served tip when the release is newer", () => {
    expect(tagging(remote({ served: ["v1.0.0"], tipCommit: "served-tip" }))).toEqual({
      kind: "tag",
      parent: "served-tip",
    });
  });

  it("makes a root commit when the release is older than the one served", () => {
    expect(tagging(remote({ served: ["v1.2.0"] }), "v1.1.0")).toEqual({ kind: "tag" });
  });

  it("is already tagged when the tag holds the same tree", () => {
    expect(tagging(remote({ tagged: NEW_TREE }))).toEqual({ kind: "already-tagged" });
  });

  it("conflicts when the tag holds another tree", () => {
    expect(tagging(remote({ tagged: "tree-old" }))).toEqual({ kind: "conflict" });
  });

  it("refuses a served tip that carries no release tag", () => {
    expect(tagging(remote({ served: [] }))).toEqual({ kind: "untagged-tip" });
  });

  it("answers a replay before it looks at the served tip", () => {
    expect(tagging(remote({ served: [], tagged: NEW_TREE }))).toEqual({ kind: "already-tagged" });
  });
});

describe("when a tagged release is to be served", () => {
  it("advances when nothing is served yet", () => {
    expect(advancing(remote({ tagged: "t" }))).toEqual({ kind: "advance", commit: "tagged" });
  });

  it("advances when the release is newer than the one served", () => {
    expect(advancing(remote({ served: ["v1.0.0"], tagged: "t" }))).toEqual({
      kind: "advance",
      commit: "tagged",
    });
  });

  it("refuses a release built on a stable history that is no longer the one served", () => {
    const refs = remote({ served: ["v1.1.0"], tagged: "t", builtOn: "older-tip" });

    expect(advancing(refs, "v1.2.0")).toEqual({ kind: "built-on-older-history" });
  });

  it("refuses a newer release that is a root commit when the branch serves another release", () => {
    const refs = remote({ served: ["v1.0.0"], tagged: "t", builtOn: null });

    expect(advancing(refs, "v1.1.0")).toEqual({ kind: "built-on-older-history" });
  });

  it("serves a first release whatever it was built on", () => {
    expect(advancing(remote({ tagged: "t", builtOn: "anything" }))).toEqual({
      kind: "advance",
      commit: "tagged",
    });
  });

  it("calls an older release stale before it asks what it was built on", () => {
    const refs = remote({ served: ["v1.2.0"], tagged: "t", builtOn: null });

    expect(advancing(refs, "v1.1.0")).toEqual({ kind: "stale" });
  });

  it("stays stale when the release is older than the one served", () => {
    expect(advancing(remote({ served: ["v1.2.0"], tagged: "t" }), "v1.1.0")).toEqual({
      kind: "stale",
    });
  });

  it("calls the release the one already served current, not stale", () => {
    expect(advancing(remote({ served: ["v1.1.0"], tagged: "t" }))).toEqual({ kind: "current" });
  });

  it("says the tag is missing when the version was never tagged", () => {
    expect(advancing(remote({ served: ["v1.0.0"] }))).toEqual({ kind: "tag-missing" });
  });

  it("refuses a served tip that carries no release tag", () => {
    expect(advancing(remote({ served: [], tagged: "t" }))).toEqual({ kind: "untagged-tip" });
  });
});
