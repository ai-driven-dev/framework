import { describe, expect, it } from "vitest";
import { LocateHostedVariant } from "../../../../../src/contexts/distribution/application/publish/locate-hosted-variant.use-case.js";
import { CatalogRemoteError } from "../../../../../src/contexts/distribution/contract/distribution.error.js";
import { HOSTED_CATALOG_REMOTE } from "../../../../../src/contexts/distribution/contract/marketplace.js";

const remoteHolding = (...tags: string[]) => ({
  holdsTag: async (remote: string, tag: string) =>
    remote === HOSTED_CATALOG_REMOTE && tags.includes(tag),
});

describe("locating a tool's hosted catalog with models at a release", () => {
  it("finds it at the variant tag of that release on the hosted remote", async () => {
    const locate = new LocateHostedVariant(remoteHolding("claude-models-v1.2.3", "claude-v1.2.3"));

    expect(await locate.execute({ tool: "claude", release: "v1.2.3" })).toEqual({
      found: { url: HOSTED_CATALOG_REMOTE, ref: "claude-models-v1.2.3" },
    });
  });

  it("names the tag it misses when only the default catalog was published", async () => {
    const locate = new LocateHostedVariant(remoteHolding("codex-v1.2.3"));

    expect(await locate.execute({ tool: "codex", release: "v1.2.3" })).toEqual({
      missing: "codex-models-v1.2.3",
    });
  });

  it("answers the release a host already holds without asking the remote", async () => {
    const locate = new LocateHostedVariant({
      holdsTag: async () => {
        throw new CatalogRemoteError("asked");
      },
    });
    const held = { url: HOSTED_CATALOG_REMOTE, ref: "claude-models-v1.2.3" };

    expect(await locate.execute({ tool: "claude", release: "v1.2.3", held })).toEqual({
      found: held,
    });
  });

  it("lets an unreachable remote throw rather than read it as missing", async () => {
    const locate = new LocateHostedVariant({
      holdsTag: async () => {
        throw new CatalogRemoteError("could not resolve host");
      },
    });

    await expect(locate.execute({ tool: "claude", release: "v1.2.3" })).rejects.toThrow(
      CatalogRemoteError
    );
  });
});
