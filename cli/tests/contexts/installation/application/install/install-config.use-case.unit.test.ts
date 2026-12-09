import { describe, expect, it } from "vitest";
import { wireTools } from "../../../../../src/composition/contexts/tools.js";
import { InstallConfig } from "../../../../../src/contexts/installation/application/install/install-config.use-case.js";
import { BundledAssetProviderAdapter } from "../../../../../src/shared/infrastructure/asset-loader.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { StubAssetProvider } from "../../../../shared/testing/stub-asset-provider.fake.js";

const PROJECT_ROOT = "/test-project";

/** The settings file copilot declares for the editor: its content is an asset the tool names. */
function copilotSettings() {
  const [settings] = registeredTools().aiProfile(TOOL.copilot).settingsFiles();
  return settings;
}

/** A settings file the editor declares, one that only consumes what a framework carries. */
function consumingSettings() {
  const [settings] = registeredTools().profile(TOOL.vscode).settingsFiles();
  return settings;
}

function buildUseCase() {
  const fs = new InMemoryFileAdapter({});
  return { useCase: new InstallConfig(fs), fs };
}

describe("InstallConfig - staticContent", () => {
  it("an asset-backed capability does not need a matching configRef", async () => {
    const { useCase } = buildUseCase();

    const results = await useCase.execute({
      writes: [{ kind: "settings", capability: copilotSettings() }],
      projectRoot: PROJECT_ROOT,
      assetProvider: new BundledAssetProviderAdapter(wireTools()),
      toolId: TOOL.copilot,
    });

    expect(results.map((f) => f.relativePath)).toStrictEqual([".vscode/settings.json"]);
    expect(results[0].mergeStrategy).toBe("user-prime");
  });

  it("copilot staticContent contains all required Copilot keys", async () => {
    const { useCase } = buildUseCase();
    const assetProvider = new BundledAssetProviderAdapter(wireTools());

    const results = await useCase.execute({
      writes: registeredTools().aiProfile(TOOL.copilot).configWrites(),
      projectRoot: PROJECT_ROOT,
      assetProvider,
      toolId: TOOL.copilot,
    });

    const settingsFile = results.find((f) => f.relativePath === ".vscode/settings.json");
    expect(settingsFile).toBeDefined();
    if (!settingsFile) return;

    const parsed = JSON.parse(settingsFile.content);
    expect(parsed).toHaveProperty("github.copilot.enable");
    expect(parsed).toHaveProperty("chat.tools.global.autoApprove", true);
    expect(parsed).toHaveProperty("github.copilot.chat.cli.mcp.enabled", true);
    expect(parsed).toHaveProperty("accessibility.signals.chatResponseReceived");
  });

  it("leaves a consumes-only capability alone even with an asset provider at hand", async () => {
    const { useCase } = buildUseCase();
    const capability = consumingSettings();

    const results = await useCase.execute({
      writes: [{ kind: "settings", capability: capability }],
      projectRoot: PROJECT_ROOT,
      assetProvider: new BundledAssetProviderAdapter(wireTools()),
      toolId: TOOL.copilot,
    });

    expect(results).toStrictEqual([]);
  });

  describe("an asset-backed capability", () => {
    const fromAsset = copilotSettings();

    it("produces nothing without an asset provider", async () => {
      const { useCase } = buildUseCase();

      const results = await useCase.execute({
        writes: [{ kind: "settings", capability: fromAsset }],
        projectRoot: PROJECT_ROOT,
        toolId: TOOL.copilot,
      });

      expect(results).toStrictEqual([]);
    });

    it("produces nothing without a tool to ask the asset for", async () => {
      const { useCase } = buildUseCase();

      const results = await useCase.execute({
        writes: [{ kind: "settings", capability: fromAsset }],
        projectRoot: PROJECT_ROOT,
        assetProvider: new BundledAssetProviderAdapter(wireTools()),
      });

      expect(results).toStrictEqual([]);
    });

    it("carries an asset answered as text verbatim", async () => {
      const { useCase } = buildUseCase();
      const text = '{\n  // kept as written\n  "t": 1\n}';

      const results = await useCase.execute({
        writes: [{ kind: "settings", capability: fromAsset }],
        projectRoot: PROJECT_ROOT,
        assetProvider: new StubAssetProvider({ "copilot/vscode-settings.json": text }),
        toolId: TOOL.copilot,
      });

      expect(results.map((f) => f.content)).toStrictEqual([text]);
    });
  });
});
