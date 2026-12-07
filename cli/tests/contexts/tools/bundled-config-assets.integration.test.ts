import { describe, expect, it } from "vitest";
import { wireTools } from "../../../src/composition/contexts/tools.js";
import { asPlainObject } from "../../../src/shared/domain/reading/plain-object.js";
import { BundledAssetProviderAdapter } from "../../../src/shared/infrastructure/asset-loader.js";
import { TOOL } from "../../shared/testing/registered-tools.builder.js";

const { vscode } = TOOL;

const provider = new BundledAssetProviderAdapter(wireTools());

describe("BundledAssetProviderAdapter.loadConfigAsset, per registered tool", () => {
  describe("for the claude config assets", () => {
    it("returns parsed settings.json with permissions", () => {
      const asset = provider.loadConfigAsset(TOOL.claude, "settings.json");
      expect(asset).toHaveProperty("permissions");
    });
  });

  describe("for the opencode config assets", () => {
    it("bundles the shared event adapter as executable source text", () => {
      const asset = provider.loadConfigAsset(TOOL.opencode, "opencode-events.js");

      expect(typeof asset).toBe("string");
      expect(asset).toContain("export async function setupOpencodeEvents");
    });

    it("returns parsed opencode.json with instructions array", () => {
      const asset = provider.loadConfigAsset(TOOL.opencode, "opencode.json");
      expect(asset).toHaveProperty("instructions");
    });
  });

  describe("for the kilo config assets", () => {
    it("returns parsed kilo.json with its schema", () => {
      const asset = provider.loadConfigAsset(TOOL.kilo, "kilo.json");
      expect(asset).toMatchObject({
        $schema: "https://app.kilo.ai/config.json",
      });
      expect(asset).not.toHaveProperty("instructions");
    });
  });

  describe("for the codex config assets", () => {
    it("returns config.toml as the settings it parses to, which merge into the person's", () => {
      const asset = provider.loadConfigAsset(TOOL.codex, "config.toml");
      expect(asset).toEqual({ approval_policy: "on-request" });
    });

    // A shipped table would merge keys inside a table the person holds, which rewrites the file whole.
    it("ships top-level keys only, so a merge edits the person's config.toml line by line", () => {
      const asset = provider.loadConfigAsset(TOOL.codex, "config.toml");
      expect(Object.values(asset).filter((value) => asPlainObject(value) !== null)).toStrictEqual(
        []
      );
    });

    // Model choice is the account's: a pinned "gpt-5" is rejected by ChatGPT-account sessions.
    it("writes no model - the account decides which one it can use", () => {
      expect(provider.loadConfigAsset(TOOL.codex, "config.toml")).not.toHaveProperty("model");
    });
  });

  describe("for the copilot config assets", () => {
    it("returns merged vscode-settings.json with ≥26 keys including both asset origins", () => {
      const asset = provider.loadConfigAsset(TOOL.copilot, "vscode-settings.json");
      expect(Object.keys(asset).length).toBeGreaterThanOrEqual(26);
      expect(asset).toHaveProperty("chat.plugins.enabled", true);
      expect(asset).toHaveProperty("chat.useAgentSkills", true);
      expect(asset).toHaveProperty("chat.tools.urls.autoApprove");
      expect(asset).toHaveProperty("github.copilot.chat.agent.autoFix", true);
    });
  });

  describe("for the vscode config assets", () => {
    it("returns settings.json as object", () => {
      const asset = provider.loadConfigAsset(vscode, "settings.json");
      expect(asset).toHaveProperty("editor.formatOnSave");
    });

    it("returns keybindings.json as array", () => {
      const asset = provider.loadConfigAsset(vscode, "keybindings.json");
      expect(Array.isArray(asset)).toBe(true);
    });

    it("returns extensions.json with recommendations", () => {
      const asset = provider.loadConfigAsset(vscode, "extensions.json");
      expect(asset).toHaveProperty("recommendations");
    });
  });
});
