import { describe, expect, it } from "vitest";
import { enabledEntryOf } from "../../../../src/contexts/host-registration/application/catalog-host-name.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";

const plugin = { name: "a", marketplace: "alias" };
const query = (proof: boolean, hostRef?: string) => ({
  toolId: TOOL.claude,
  settings: { requiresNativeProof: () => proof },
  plugin,
  projectRoot: "/project",
  hostRef,
});
const named = (name: string | undefined) => enabledEntryOf(async () => name);

describe("the entry that enables a plugin, as its tool wrote it", () => {
  it("is the ref the host proved for a tool that enables only proven refs", async () => {
    expect(await named("catalog")(query(true, "a@hosted"))).toBe("a@hosted");
    expect(await named("catalog")(query(true))).toBeUndefined();
  });

  it("is the ref the host recorded for a tool that registers by its settings file", async () => {
    expect(await named("catalog")(query(false, "a@hosted"))).toBe("a@hosted");
  });

  it("is the plugin on the name its built catalog declares when the host recorded no ref", async () => {
    expect(await named("catalog")(query(false))).toBe("a@catalog");
  });

  it("is the plugin on the marketplace's alias when no catalog name can be read", async () => {
    expect(await named(undefined)(query(false))).toBe("a@alias");
  });
});
