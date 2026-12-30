import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { InstallIdeConfig } from "../../../../../../src/contexts/installation/application/install/config/install-ide-config.use-case.js";
import { TrackedConfigFiles } from "../../../../../../src/contexts/installation/application/install/config/tracked-config-files.use-case.js";
import { Manifest } from "../../../../../../src/contexts/installation/domain/manifest.js";
import type { AssetProvider } from "../../../../../../src/shared/ports/asset-provider.js";
import {
  buildInstallationDeps,
  initProject,
} from "../../../../../shared/testing/installation-deps.builder.js";
import { mergingFiles } from "../../../../../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { StubAssetProvider } from "../../../../../shared/testing/stub-asset-provider.fake.js";

const PROJECT_ROOT = "/test-project";
const KEYBINDINGS = ".vscode/keybindings.json";

function buildUseCase(
  deps: Awaited<ReturnType<typeof buildInstallationDeps>>,
  assets: AssetProvider = deps.assetProvider
) {
  return new InstallIdeConfig(
    {
      trackedConfigFiles: new TrackedConfigFiles(mergingFiles(deps.fs), deps.logger),
      assets,
      runPostInstallPipeline: deps.runPostInstallPipeline,
    },
    registeredTools()
  );
}

describe("installing an IDE's config", () => {
  it("writes settings files on fresh install", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();

    const result = await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(result.skipped).toBe(false);
    expect(result.fileCount).toBeGreaterThan(0);
    expect(result.warnings).toStrictEqual([]);
    expect(deps.fs.has(join(PROJECT_ROOT, ".vscode/settings.json"))).toBe(true);

    const saved = await deps.manifestRepo.load();
    expect(saved?.hasTool(TOOL.vscode)).toBe(true);
  });

  it("answers an empty skipped result for an installed IDE", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();
    await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    const result = await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(result).toStrictEqual({
      toolId: TOOL.vscode,
      fileCount: 0,
      files: [],
      skipped: true,
      warnings: [],
    });
  });

  it("merges an asset answered as text as the list it holds", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();
    const text = '[\n  // user comment\n  {"key": "ctrl+k"}\n]';
    const assets = new StubAssetProvider({ "vscode/keybindings.json": text }, deps.assetProvider);

    await buildUseCase(deps, assets).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(
      JSON.parse(await mergingFiles(deps.fs).readConfigFile(join(PROJECT_ROOT, KEYBINDINGS)))
    ).toStrictEqual([{ key: "ctrl+k" }]);
  });

  it("returns skipped without writing when already installed and no force", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();

    await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    const reloaded = (await deps.manifestRepo.load()) ?? Manifest.create();
    const result = await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest: reloaded,
      force: false,
      version: "1.0.0",
    });

    expect(result.skipped).toBe(true);
    expect(result.fileCount).toBe(0);
  });

  it("re-runs install when force is true and preserves user-prime keys", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();

    await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
    await deps.fs.writeFile(settingsPath, '{"modified": true}');

    const reloaded = (await deps.manifestRepo.load()) ?? Manifest.create();
    const result = await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest: reloaded,
      force: true,
      version: "1.0.0",
    });

    expect(result.skipped).toBe(false);
    const content = deps.fs.getFile(settingsPath) ?? "";
    expect(content).toContain('"modified"');
    expect(content).toContain('"editor.formatOnSave"');
  });

  it("leaves a user-owned untracked settings file out of the files it installs", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
    await deps.fs.writeFile(settingsPath, '{"user": true}');
    const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();

    const result = await buildUseCase(deps).execute({
      toolId: TOOL.vscode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(result.files.map((file) => file.relativePath)).not.toContain(".vscode/settings.json");
    expect(deps.fs.getFile(settingsPath)).toBe('{"user": true}');
  });
});
