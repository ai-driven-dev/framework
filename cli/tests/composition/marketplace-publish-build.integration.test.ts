import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { wireTools } from "../../src/composition/contexts/tools.js";
import { createFrameworkBuildUseCase } from "../../src/composition/contexts/translate.js";
import { marketplaceBuildOf } from "../../src/composition/orchestration/marketplace-publish.js";
import { BundledAssetProviderAdapter } from "../../src/shared/infrastructure/asset-loader.js";
import { FileAdapter } from "../../src/shared/infrastructure/file-adapter.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import { TOOL } from "../shared/testing/registered-tools.builder.js";
import { REPOSITORY_ROOT } from "../shared/testing/repository-root.builder.js";

const SOURCE = join(REPOSITORY_ROOT, "cli", "tests", "fixtures", "framework");

describe("the marketplace build a publication runs", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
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

  it("writes the tree `aidd translate` writes for the tool's marketplace, no agent model pinned", async () => {
    const tools = wireTools();
    const fs = new FileAdapter();
    const assetProvider = new BundledAssetProviderAdapter(tools);
    const logger = new CapturingLogger();
    const published = await emptyDir();
    const translated = await emptyDir();

    await marketplaceBuildOf(tools, { fs, logger, assetProvider }).build({
      tool: TOOL.claude,
      sourceDir: SOURCE,
      outDir: published,
    });
    await createFrameworkBuildUseCase(
      tools,
      { fs, logger, assetProvider },
      { target: TOOL.claude, mode: "marketplace", outDir: translated, force: false }
    )?.execute({ sourceDir: SOURCE, outDir: translated, target: TOOL.claude, mode: "marketplace" });

    expect(await filesOf(published)).toEqual(await filesOf(translated));
    expect((await filesOf(published)).size).toBeGreaterThan(0);
  });
});
