import { describe, expect, it } from "vitest";
import { declaresSharedMarketplace } from "../../../../src/contexts/tools/domain/marketplace-entry.js";
import type { PluginSource } from "../../../../src/shared/domain/plugin/source.js";

describe("declaring a shared marketplace", () => {
  it.each<PluginSource>([
    { kind: "local", path: "/marketplace" },
    { kind: "github", repo: "owner/repo" },
  ])("declares a $kind marketplace", (source) => {
    expect(declaresSharedMarketplace({ name: "aidd", source })).toBe(true);
  });

  it.each<PluginSource>([
    { kind: "url", url: "https://example.test/m.git" },
    { kind: "git-subdir", url: "https://example.test/m.git", path: "m" },
    { kind: "npm", package: "m" },
  ])("declares no $kind marketplace, the tool cannot resolve it", (source) => {
    expect(declaresSharedMarketplace({ name: "aidd", source })).toBe(false);
  });
});
