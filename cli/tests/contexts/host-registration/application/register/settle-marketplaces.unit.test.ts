import { describe, expect, it } from "vitest";
import { settleMarketplaces } from "../../../../../src/contexts/host-registration/application/register/settle-marketplaces.js";
import type { NativeMarketplaceSource } from "../../../../../src/contexts/host-registration/domain/record/native-marketplace-source.js";
import { catalogAt, DIR, NONE, OWN, setup } from "../../testing/registration-run.builder.js";

const marketplace = { name: "aidd", scope: "project" as const };

describe("settling registered marketplaces", () => {
  it("settles a registered marketplace as added this run", async () => {
    const { run } = setup({ files: catalogAt(DIR, []) });
    const settled = await settleMarketplaces(run, {
      marketplaces: [marketplace],
      claims: NONE,
      build: async () => DIR,
    });
    expect(settled.marketplaces).toEqual([{ alias: "aidd", hostName: "aidd", provenance: OWN }]);
    expect(settled.catalogClaims).toEqual(settled.marketplaces);
    expect([...settled.addedHostNames]).toEqual(["aidd"]);
    expect(settled.buildFailed).toBe(false);
  });

  it("tells the build which Git catalog and ref the host already holds, and none for a local one", async () => {
    const hosted = { url: "https://example.test/catalogs.git", ref: "claude-models-v1.2.3" };
    const heldBy = async (source: NativeMarketplaceSource) => {
      const { run } = setup({ sources: new Map([["aidd", source]]) });
      const told: unknown[] = [];
      await settleMarketplaces(run, {
        marketplaces: [marketplace],
        claims: NONE,
        build: async (_marketplace, held) => {
          told.push(await held());
          return null;
        },
      });
      return told;
    };

    expect(await heldBy({ kind: "git", source: hosted.url, ref: hosted.ref })).toEqual([hosted]);
    expect(await heldBy(OWN)).toEqual([undefined]);
  });

  it("flags a build that failed and settles nothing for it", async () => {
    const { run, activator } = setup();
    const settled = await settleMarketplaces(run, {
      marketplaces: [marketplace],
      claims: NONE,
      build: async () => null,
    });
    expect(settled.buildFailed).toBe(true);
    expect(settled.marketplaces).toEqual([]);
    expect(activator.addedMarketplaces).toEqual([]);
  });
});
