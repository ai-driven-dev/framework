import { cp, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { wireTools } from "../../src/composition/contexts/tools.js";
import { createFrameworkBuildUseCase } from "../../src/composition/contexts/translate.js";
import { marketplaceBuildOf } from "../../src/composition/orchestration/marketplace-publish.js";
import { BundledAssetProviderAdapter } from "../../src/shared/infrastructure/asset-loader.js";
import { FileAdapter } from "../../src/shared/infrastructure/file-adapter.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import { projectFiles } from "../shared/testing/project-files.builder.js";
import { TOOL } from "../shared/testing/registered-tools.builder.js";
import { removeTree } from "../shared/testing/remove-tree.builder.js";
import { REPOSITORY_ROOT } from "../shared/testing/repository-root.builder.js";

const SOURCE = join(REPOSITORY_ROOT, "cli", "tests", "fixtures", "framework");

describe("the marketplace build a publication runs", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    for (const dir of dirs.splice(0)) await removeTree(dir);
  });

  async function emptyDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "aidd-publish-build-"));
    dirs.push(dir);
    return dir;
  }

  async function filesOf(dir: string): Promise<Map<string, string>> {
    const fs = new FileAdapter();
    const files = await fs.listFilesRecursive(dir);
    return new Map(
      await Promise.all(
        files.map(async (file) => [file.slice(dir.length), await fs.readFile(file)] as const)
      )
    );
  }

  /** The fixture framework with an agent whose role the framework tiers, so a provider has a model to pin. */
  async function sourceWithTieredAgent(): Promise<string> {
    const source = await emptyDir();
    await cp(SOURCE, source, { recursive: true });
    await writeFile(
      join(source, "plugins", "aidd-test", "agents", "executor.md"),
      "---\nname: executor\ndescription: Runs a task.\n---\n\nRun it.\n"
    );
    return source;
  }

  const dependencies = () => {
    const tools = wireTools();
    return {
      tools,
      deps: {
        fs: projectFiles(),
        logger: new CapturingLogger(),
        assetProvider: new BundledAssetProviderAdapter(tools),
      },
    };
  };

  it.each([
    ["claude", TOOL.claude],
    ["codex", TOOL.codex],
    ["copilot", TOOL.copilot],
  ])(
    "writes the %s tree `aidd translate` writes, with no agent model pinned",
    async (_name, tool) => {
      const { tools, deps } = dependencies();
      const source = await sourceWithTieredAgent();
      const published = await emptyDir();
      const translated = await emptyDir();
      const pinned = await emptyDir();
      const request = (outDir: string) => ({
        sourceDir: source,
        outDir,
        target: tool,
        mode: "marketplace" as const,
      });

      await marketplaceBuildOf(tools, deps).build({ tool, sourceDir: source, outDir: published });
      await createFrameworkBuildUseCase(tools, deps, {
        target: tool,
        mode: "marketplace",
        outDir: translated,
        force: false,
      })?.execute(request(translated));
      await createFrameworkBuildUseCase(tools, deps, {
        target: tool,
        mode: "marketplace",
        outDir: pinned,
        force: false,
        provider: tools.aiProfile(tool).agentModels()?.providers()[0],
      })?.execute(request(pinned));

      expect(await filesOf(published)).toEqual(await filesOf(translated));
      expect(await filesOf(pinned)).not.toEqual(await filesOf(translated));
    }
  );

  it.each([
    ["claude", TOOL.claude],
    ["codex", TOOL.codex],
  ])("pins the %s agents of a variant build to the provider it is given", async (_name, tool) => {
    const { tools, deps } = dependencies();
    const source = await sourceWithTieredAgent();
    const published = await emptyDir();
    const pinned = await emptyDir();
    const provider = tools.aiProfile(tool).agentModels()?.hostedVariant();

    await marketplaceBuildOf(tools, deps).build({
      tool,
      sourceDir: source,
      outDir: published,
      provider,
    });
    await createFrameworkBuildUseCase(tools, deps, {
      target: tool,
      mode: "marketplace",
      outDir: pinned,
      force: false,
      provider,
    })?.execute({ sourceDir: source, outDir: pinned, target: tool, mode: "marketplace" });

    expect(provider).toBeDefined();
    expect(await filesOf(published)).toEqual(await filesOf(pinned));
  });
});
