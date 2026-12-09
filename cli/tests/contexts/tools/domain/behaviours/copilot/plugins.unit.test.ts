import { describe, expect, it } from "vitest";
import { copilot } from "../../../../../../src/composition/tool-profiles/copilot.js";
import { registeredAiConfig } from "../../../../../shared/testing/catalog-of.builder.js";
import { nativeOf } from "../../../../../shared/testing/native-plugin-answers.builder.js";
import { TOOL } from "../../../../../shared/testing/registered-tools.builder.js";

describe("copilot plugins", () => {
  describe("with Copilot's plugins capability", () => {
    it("is native mode", () => {
      expect(copilot.plugins()?.kind).toBe("native");
    });

    it("uses .github/plugins/ as plugins directory", () => {
      expect(nativeOf(copilot.plugins()).pluginOutputDir("x")).toBe(".github/plugins/x/");
    });

    it("uses .plugin/plugin.json as plugin manifest path", () => {
      expect(nativeOf(copilot.plugins()).manifestPath()).toBe(".plugin/plugin.json");
    });

    it("pluginOutputDir returns correct path for a plugin name", () => {
      expect(nativeOf(copilot.plugins()).pluginOutputDir("my-plugin")).toBe(
        ".github/plugins/my-plugin/"
      );
    });
  });

  describe("with Copilot's marketplace settings", () => {
    const ms = registeredAiConfig(TOOL.copilot).marketplaceRegistration();

    it("has marketplaceSettings configured", () => {
      expect(ms).not.toBeNull();
    });

    it("writes to .github/copilot/settings.json", () => {
      expect(ms?.sharedSettingsFile()).toBe(".github/copilot/settings.json");
    });

    it("uses extraKnownMarketplaces as settings key", () => {
      expect(ms?.marketplacesKey()).toBe("extraKnownMarketplaces");
    });

    it("uses enabledPlugins as enabled plugins key", () => {
      expect(ms?.enabledPluginsKey()).toBe("enabledPlugins");
    });

    describe("whether a marketplace is recorded", () => {
      it.each([
        ["github", { kind: "github", repo: "ai-driven-dev/framework" }],
        ["local", { kind: "local", path: "/dev/aidd" }],
      ] as const)("records a %s marketplace", (_, source) => {
        expect(ms?.declaresMarketplace({ name: "aidd-framework", source })).toBe(true);
      });

      it.each([
        ["npm", { kind: "npm", package: "my-plugin" }],
        ["url", { kind: "url", url: "https://example.com/plugin.zip" }],
      ] as const)("records no %s marketplace", (_, source) => {
        expect(ms?.declaresMarketplace({ name: "my-plugin", source })).toBe(false);
      });
    });
  });
});
