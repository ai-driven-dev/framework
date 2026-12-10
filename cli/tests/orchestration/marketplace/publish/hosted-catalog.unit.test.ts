import { describe, expect, it } from "vitest";
import { hostedCatalogOf } from "../../../../src/orchestration/marketplace/publish/hosted-catalog.js";

const GIT = {
  ref: { form: "url-fragment" },
  catalogFormat: "plugin-root",
  stateVariables: [],
} as const;

const profile = (unattendedGitCatalog?: typeof GIT, hostedVariant?: string) => ({
  agentModels: () => ({ hostedVariant: () => hostedVariant }),
  nativeActivation: () => ({ cliShape: () => ({ unattendedGitCatalog }) }),
  distributionPaths: (kind: "manifest" | "marketplace") =>
    kind === "marketplace" ? ["c/catalog.json", "other.json"] : ["c/plugin.json"],
});

describe("the catalog a tool hosts", () => {
  it("is its first probed catalog and manifest, written in the format its host declares", () => {
    expect(hostedCatalogOf(profile(GIT))).toEqual({
      file: "c/catalog.json",
      pluginManifestFile: "c/plugin.json",
      format: "plugin-root",
    });
  });

  it("names the provider of its model variant when the tool declares one", () => {
    expect(hostedCatalogOf(profile(GIT, "anthropic"))?.variant).toEqual({ provider: "anthropic" });
    expect(hostedCatalogOf(profile(GIT))?.variant).toBeUndefined();
  });

  it("is nothing for a host that adds no Git catalog without a login", () => {
    expect(hostedCatalogOf(profile())).toBeUndefined();
  });

  it("is nothing for a tool with no native CLI", () => {
    expect(
      hostedCatalogOf({
        ...profile(),
        nativeActivation: () => undefined,
      })
    ).toBeUndefined();
  });
});
