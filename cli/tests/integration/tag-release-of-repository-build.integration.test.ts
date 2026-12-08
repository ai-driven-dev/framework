import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { TagCatalogRelease } from "../../src/contexts/distribution/application/publish/tag-catalog-release.use-case.js";
import { BundledSchemaProviderAdapter } from "../../src/contexts/translate/infrastructure/schema-provider.js";
import { AjvSchemaValidatorAdapter } from "../../src/contexts/translate/infrastructure/schema-validator.js";
import type { CatalogFormat } from "../../src/shared/domain/plugin/catalog-format.js";
import { BundledAssetProviderAdapter } from "../../src/shared/infrastructure/asset-loader.js";
import { InMemoryCatalogRemote } from "../contexts/distribution/testing/catalog-remote.fake.js";
import { buildTree } from "../contexts/translate/testing/build-tree.builder.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import { InMemoryFileAdapter } from "../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../shared/testing/merging-files.builder.js";
import { registeredTools } from "../shared/testing/registered-tools.builder.js";
import { REPOSITORY_ROOT } from "../shared/testing/repository-root.builder.js";
import { seedFromDirectory } from "../shared/testing/seed-from-directory.builder.js";

const OUT = resolve("/aidd-publish-out").replaceAll("\\", "/");
const PLUGINS = readdirSync(join(REPOSITORY_ROOT, "plugins"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

describe("when the build of this repository is tagged as a release", () => {
  let seeded: InMemoryFileAdapter;

  beforeAll(async () => {
    seeded = new InMemoryFileAdapter();
    // Only what a build reads: seeding the whole checkout reads its dependency folders too.
    for (const dir of [".claude-plugin", "plugins"]) {
      await seedFromDirectory(seeded, join(REPOSITORY_ROOT, dir), { useAbsolutePaths: true });
    }
  });

  async function builtFor(target: string) {
    const tools = registeredTools();
    const fs = new InMemoryFileAdapter();
    for (const path of seeded.listAll()) fs.setFile(path, seeded.getFile(path) ?? "");
    await fs.createDirectory(OUT);
    const id = tools.aiToolId(target);
    if (id === null) throw new Error(`${target} is not an AI tool`);
    const profile = tools.aiProfile(id);
    const contract = profile.buildContract("marketplace");
    if (contract === null) throw new Error(`no marketplace contract for ${target}`);
    await buildTree(
      mergingFiles(fs),
      new AjvSchemaValidatorAdapter(),
      new BundledAssetProviderAdapter(tools),
      new CapturingLogger(),
      contract,
      "marketplace",
      false,
      new BundledSchemaProviderAdapter()
    ).execute({ sourceDir: REPOSITORY_ROOT, outDir: OUT, target: id, mode: "marketplace" });
    return { fs, id, profile };
  }

  async function tagBuildFor(target: string, catalogFormat: CatalogFormat) {
    const { fs, id, profile } = await builtFor(target);
    const [catalogFile] = profile.distributionPaths("marketplace");
    const [pluginManifestFile] = profile.distributionPaths("manifest");
    return new TagCatalogRelease(fs, new InMemoryCatalogRemote(fs)).execute({
      remote: "memory://marketplaces",
      tool: id,
      version: "v1.0.0",
      catalogDir: OUT,
      catalogFile: catalogFile ?? "",
      catalogFormat,
      pluginManifestFile: pluginManifestFile ?? "",
    });
  }

  it.each([
    ["claude", "typed-source"],
    ["codex", "local-source"],
    ["copilot", "plugin-root"],
  ] as const)(
    "tags the %s build with every plugin of the repository at a version",
    async (target, format) => {
      const result = await tagBuildFor(target, format);

      expect(result.plugins.map((published) => published.plugin).sort()).toEqual(PLUGINS);
      expect(result.plugins.every((published) => /^\d+\.\d+\.\d+/.test(published.version))).toBe(
        true
      );
    },
    120000
  );
});
