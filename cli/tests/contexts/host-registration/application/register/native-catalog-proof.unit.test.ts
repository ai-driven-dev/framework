import { describe, expect, it } from "vitest";
import {
  nativeCatalogProof,
  proveAddedSource,
} from "../../../../../src/contexts/host-registration/application/register/native-catalog-proof.js";
import { DIR, enabled, OWN, setup } from "../../testing/registration-run.builder.js";

describe("proving a native catalog", () => {
  it("is canonical and owned for a registration made this run, with no foreign ref", async () => {
    const { run } = setup({ sources: new Map([["aidd", OWN]]) });
    expect(
      await nativeCatalogProof(run, "aidd", { alias: "aidd", hostName: "aidd", provenance: OWN })
    ).toEqual({
      canonical: true,
      sourceStatus: "owned",
      source: OWN,
      hostReadable: true,
    });
  });

  it("is not canonical when neither this run nor any record holds the name", async () => {
    const { run } = setup();
    expect(await nativeCatalogProof(run, "aidd")).toMatchObject({
      canonical: false,
      sourceStatus: "absent",
    });
  });

  it("is canonical through a machine record of the name", async () => {
    const { run } = setup({
      claims: {
        machine: async () => ({
          marketplaces: [{ alias: "aidd", hostName: "aidd" }],
          claimedRefs: [],
        }),
      },
    });
    expect(await nativeCatalogProof(run, "aidd")).toMatchObject({ canonical: true });
  });

  it("names a ref enabled on the host under the name that no claim covers", async () => {
    const { run } = setup({ plugins: enabled("x@aidd") });
    expect(await nativeCatalogProof(run, "aidd")).toMatchObject({
      hostReadable: true,
      foreignRef: "x@aidd",
    });
  });

  it("does not name a ref the machine already claims", async () => {
    const { run } = setup({
      plugins: enabled("x@aidd"),
      claims: { machine: async () => ({ marketplaces: [], claimedRefs: ["x@aidd"] }) },
    });
    expect(await nativeCatalogProof(run, "aidd")).not.toHaveProperty("foreignRef");
  });

  it("reports where an unreadable plugin registry is, and is not host readable", async () => {
    const { run } = setup({ plugins: { location: "p" } });
    expect(await nativeCatalogProof(run, "aidd")).toMatchObject({
      hostReadable: false,
      unreadable: "p",
    });
  });

  it("is readable and clear when the plugin registry is absent", async () => {
    const { run } = setup({ plugins: { location: "p", absent: true } });
    expect(await nativeCatalogProof(run, "aidd")).toMatchObject({ hostReadable: true });
  });
});

describe("proving the source the host added", () => {
  it("returns the source the host now follows when it is the built directory", async () => {
    const { run, warnings } = setup({ sources: new Map([["aidd", OWN]]) });
    expect(await proveAddedSource(run, "aidd", DIR)).toEqual(OWN);
    expect(warnings).toEqual([]);
  });

  it("returns the source the host follows through another spelling of the built directory", async () => {
    const linked = { kind: "registry" as const, source: "/link/aidd" };
    const { run, fs, warnings } = setup({
      sources: new Map([["aidd", linked]]),
      files: { [`${DIR}/catalog.json`]: "{}" },
    });
    fs.setSymlink("/link", "/built");
    expect(await proveAddedSource(run, "aidd", DIR)).toEqual(linked);
    expect(warnings).toEqual([]);
  });

  it("warns and returns nothing when the host follows another directory", async () => {
    const { run, warnings } = setup({
      sources: new Map([["aidd", { kind: "registry" as const, source: "/elsewhere" }]]),
    });
    expect(await proveAddedSource(run, "aidd", DIR)).toBeUndefined();
    expect(warnings).toEqual([
      "claude: catalogue 'aidd' add returned but effective host source could not be proven as '/built/aidd'; no AIDD claim or enablement recorded. Reconcile manually.",
    ]);
  });

  it("returns an effective-list entry only when its root is the built directory and its type local", async () => {
    const own = { kind: "effective-list" as const, root: DIR, sourceType: "local", source: DIR };
    const accepted = setup({ sources: new Map([["aidd", own]]) });
    const otherRoot = setup({ sources: new Map([["aidd", { ...own, root: "/elsewhere" }]]) });
    const otherType = setup({ sources: new Map([["aidd", { ...own, sourceType: "git" }]]) });

    expect(await proveAddedSource(accepted.run, "aidd", DIR)).toEqual(own);
    expect(await proveAddedSource(otherRoot.run, "aidd", DIR)).toBeUndefined();
    expect(await proveAddedSource(otherType.run, "aidd", DIR)).toBeUndefined();
  });
});
