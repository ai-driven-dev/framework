import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { RegisteredCatalog } from "../../../../../src/composition/contexts/tools.js";
import { PropagateAiSettingsToIde } from "../../../../../src/contexts/installation/application/install/propagate-ai-settings-to-ide.use-case.js";
import { Manifest } from "../../../../../src/contexts/installation/domain/manifest.js";
import type { SettingsFileAnswers } from "../../../../../src/contexts/tools/contract/tool-profile.js";
import { FileHash } from "../../../../../src/shared/domain/file-hash.js";
import type { AssetProvider } from "../../../../../src/shared/ports/asset-provider.js";
import {
  buildInstallationDeps,
  initAndInstall,
  initProject,
} from "../../../../shared/testing/installation-deps.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { StubAssetProvider } from "../../../../shared/testing/stub-asset-provider.fake.js";

const PROJECT_ROOT = "/test-project";
const VERSION = "1.0.0";

type Deps = Awaited<ReturnType<typeof buildInstallationDeps>>;

function propagate(
  deps: Deps,
  assetProvider: AssetProvider | null = deps.assetProvider,
  tools: RegisteredCatalog = registeredTools()
) {
  return new PropagateAiSettingsToIde(
    {
      manifestRepo: deps.manifestRepo,
      trackedConfigFiles: deps.trackedConfigFiles,
      runPostInstallPipeline: deps.runPostInstallPipeline,
      assetProvider: assetProvider ?? undefined,
    },
    tools
  ).execute({ ideId: TOOL.vscode, projectRoot: PROJECT_ROOT });
}

async function withCopilotRegistered(
  deps: Deps,
  mergeFiles: Parameters<Manifest["updateToolMergeFiles"]>[1] = []
): Promise<Manifest> {
  const manifest = (await deps.manifestRepo.load()) ?? Manifest.create();
  manifest.addTool(TOOL.copilot, VERSION, []);
  manifest.updateToolMergeFiles(TOOL.copilot, mergeFiles);
  await deps.manifestRepo.save(manifest);
  return manifest;
}

function parsed(deps: Deps, relativePath: string) {
  return JSON.parse(deps.fs.getFile(join(PROJECT_ROOT, relativePath)) ?? "");
}

describe("propagating AI tool settings to an IDE", () => {
  it("merges under the strategy the capability declares", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.copilot);
    const merge = vi.spyOn(deps.merger, "mergeConfigFile");

    await propagate(deps);

    expect(merge).toHaveBeenCalledExactlyOnceWith(
      join(PROJECT_ROOT, ".vscode/settings.json"),
      expect.any(String),
      { strategy: "user-prime", recorded: {} }
    );
  });

  it("runs the post-install pipeline over the manifest after merging the file", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.copilot);
    const pipeline = vi.spyOn(deps.runPostInstallPipeline, "execute");

    await propagate(deps);

    expect(pipeline).toHaveBeenCalledExactlyOnceWith({
      projectRoot: PROJECT_ROOT,
      manifest: await deps.manifestRepo.load(),
    });
  });

  it("merges nothing for an AI tool that is not installed", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.cursor);
    const before = (await deps.manifestRepo.load())?.getMergeFiles(TOOL.cursor);

    await propagate(deps);

    expect(deps.fs.getFile(join(PROJECT_ROOT, ".vscode/settings.json"))).toBeUndefined();
    expect((await deps.manifestRepo.load())?.getMergeFiles(TOOL.cursor)).toStrictEqual(before);
  });

  it("merges only the settings an AI tool requires of this IDE, not those it requires of another", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.copilot);
    const tools = registeredTools();
    const profile = tools.aiProfile(TOOL.copilot);
    const [forVscode] = profile.settingsFiles();
    const forOtherIde: SettingsFileAnswers = {
      consumes: () => false,
      consumedRefs: () => [],
      writes: () => false,
      appliesWith: (installed) => installed("other-ide"),
      requires: (toolId) => toolId === "other-ide",
      outputPath: () => ".other-ide/settings.json",
      resolveOutputPath: async () => ".other-ide/settings.json",
      keepsPersonsValues: () => true,
      fileOf: (content) => forVscode.fileOf(content, { relativePath: ".other-ide/settings.json" }),
      resolveStaticContent: () => '{"other": true}',
    };
    vi.spyOn(tools, "aiProfile").mockImplementation((id) =>
      Object.assign(Object.create(profile), {
        settingsFiles: () => (id === TOOL.copilot ? [forOtherIde, forVscode] : []),
      })
    );

    await propagate(deps, deps.assetProvider, tools);

    expect(deps.fs.getFile(join(PROJECT_ROOT, ".other-ide/settings.json"))).toBeUndefined();
    expect(parsed(deps, ".vscode/settings.json")).toHaveProperty(["github.copilot.enable"]);
  });

  it("keeps a manifest entry for every settings file the AI tool requires of this IDE", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.copilot);
    const tools = registeredTools();
    const profile = tools.aiProfile(TOOL.copilot);
    const [first] = profile.settingsFiles();
    const second: SettingsFileAnswers = {
      consumes: () => false,
      consumedRefs: () => [],
      writes: () => false,
      appliesWith: () => true,
      requires: (toolId) => toolId === TOOL.vscode,
      outputPath: () => ".vscode/extra.json",
      resolveOutputPath: async () => ".vscode/extra.json",
      keepsPersonsValues: () => true,
      fileOf: (content) => first.fileOf(content, { relativePath: ".vscode/extra.json" }),
      resolveStaticContent: () => '{"extra": true}',
    };
    vi.spyOn(tools, "aiProfile").mockImplementation((id) =>
      Object.assign(Object.create(profile), {
        settingsFiles: () => (id === TOOL.copilot ? [first, second] : []),
      })
    );

    await propagate(deps, deps.assetProvider, tools);

    const paths = (await deps.manifestRepo.load())
      ?.getMergeFiles(TOOL.copilot)
      .map((entry) => entry.relativePath);
    expect(paths).toContain(".vscode/settings.json");
    expect(paths).toContain(".vscode/extra.json");
  });

  it("does nothing when no manifest exists", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });

    await propagate(deps);

    expect(deps.fs.getFile(join(PROJECT_ROOT, ".vscode/settings.json"))).toBeUndefined();
  });

  it("keeps the tool's other merge entries and replaces a stale one for the same file", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    const mcpEntry = { relativePath: ".vscode/mcp.json", sectionKey: null, entries: {} };
    const stale = {
      relativePath: ".vscode/settings.json",
      sectionKey: null,
      entries: { stale: FileHash.of("0") },
    };
    const manifest = await withCopilotRegistered(deps, [mcpEntry, stale]);
    const assets = new StubAssetProvider({ "copilot/vscode-settings.json": '{"a": 1}' });

    await propagate(deps, assets);

    const [kept, replaced] = manifest.getMergeFiles(TOOL.copilot);
    expect(kept).toStrictEqual(mcpEntry);
    expect(replaced.relativePath).toBe(".vscode/settings.json");
    expect(replaced.entries).not.toHaveProperty("stale");
    expect(replaced.entries).toHaveProperty("a", FileHash.of("1"));
  });

  it("merges nothing of an asset-backed capability when no asset provider was given", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    await withCopilotRegistered(deps);

    await propagate(deps, null);

    expect(parsed(deps, ".vscode/settings.json")).not.toHaveProperty("github.copilot.enable");
  });
});
