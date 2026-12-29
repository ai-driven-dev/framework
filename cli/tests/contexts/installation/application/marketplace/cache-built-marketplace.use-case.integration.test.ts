import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createFrameworkBuildUseCase } from "../../../../../src/composition/contexts/translate.js";
import type {
  ResolveMarketplace,
  ResolveMarketplaceRequest,
} from "../../../../../src/contexts/distribution/application/resolve-marketplace.use-case.js";
import { CacheBuiltMarketplace } from "../../../../../src/contexts/installation/application/marketplace/cache-built-marketplace.use-case.js";
import type { FrameworkBuilds } from "../../../../../src/contexts/installation/application/marketplace/framework-builds.js";
import type { DeclaredMarketplace } from "../../../../../src/contexts/installation/ports/marketplace-sources.js";
import { EnsureBuiltMarketplace } from "../../../../../src/orchestration/marketplace/ensure-built-marketplace.use-case.js";
import { builtMarketplaceDir } from "../../../../../src/shared/domain/layout/aidd-layout.js";
import type { AssetProvider } from "../../../../../src/shared/ports/asset-provider.js";
import { CapturingLogger } from "../../../../shared/testing/capturing-logger.fake.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../../../../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { seedFromDirectory } from "../../../../shared/testing/seed-from-directory.builder.js";

const PROJECT = "/proj";

const FIXTURE_DIR = resolve(process.cwd(), "tests/fixtures/framework");
const PLUGIN = "aidd-test";

function stubAssetProvider(): AssetProvider {
  return {
    loadConfigAsset: () => {
      throw new Error("not used");
    },
  };
}

function makeMarketplace(): DeclaredMarketplace {
  return {
    name: "aidd-framework",
    source: { kind: "local", path: "/src/framework" },
    scope: "project",
  };
}

function fakeResolve(localPath: string, version: string): Pick<ResolveMarketplace, "execute"> {
  return {
    execute: async ({ marketplace }: ResolveMarketplaceRequest) => ({
      marketplace,
      localPath,
      catalog: { version, plugins: [] },
    }),
  } satisfies Pick<ResolveMarketplace, "execute">;
}

type BuildFor = FrameworkBuilds["buildFor"];

/** Every target's build, with no variant unless one is named. */
function buildsOf(buildFor: BuildFor, variant?: string): FrameworkBuilds {
  return {
    variant: async () => variant,
    tiers: ["light", "standard", "smart"],
    overrides: async () => undefined,
    buildFor,
  };
}

const USER_CACHE_ROOT = "/user-cache";
const TMP = "/tmp/given";

/** A fresh private directory per call, as the production wiring makes one. */
function freshStagingDirectory(): () => Promise<string> {
  let count = 0;
  return async () => join(TMP, `aidd-built-${++count}`);
}

function buildEnsurer(
  fs: InMemoryFileAdapter,
  resolveMarketplace: Pick<ResolveMarketplace, "execute">,
  builds: FrameworkBuilds,
  version: string = "5.0.0"
): EnsureBuiltMarketplace {
  const cache = new CacheBuiltMarketplace({
    fs,
    builds,
    version,
    userCacheRoot: () => USER_CACHE_ROOT,
    createStagingDirectory: freshStagingDirectory(),
  });
  return new EnsureBuiltMarketplace(resolveMarketplace, cache);
}

// outDir is an aidd-owned disposable cache: a collision means a previous build.
describe("force behavior at the cache-rebuild path", () => {
  it("overwrites a colliding file already present in the build cache instead of throwing FlatTargetExistsError", async () => {
    const memFs = new InMemoryFileAdapter();
    await seedFromDirectory(memFs, FIXTURE_DIR, { useAbsolutePaths: true });

    // The seeded stale file must sit at the resolved key, or win32 misses the prefix.
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", "copilot"));
    const agentPath = `${builtDir}/.github/agents/${PLUGIN}-code-reviewer.agent.md`;
    memFs.setFile(agentPath, "stale cache content from a previous build");

    const realBuildFor: BuildFor = () => {
      const build = createFrameworkBuildUseCase(
        registeredTools(),
        {
          fs: mergingFiles(memFs),
          assetProvider: stubAssetProvider(),
          logger: new CapturingLogger(),
        },
        // force:true mirrors deps.ts wiring for every *:flat target
        { target: TOOL.copilot, mode: "flat", outDir: builtDir, force: true }
      );
      if (build === undefined) throw new Error("copilot declares no flat build contract");
      return build;
    };

    const uc = buildEnsurer(memFs, fakeResolve(FIXTURE_DIR, "1.0.0"), buildsOf(realBuildFor));

    const result = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.copilot,
      mode: "flat",
    });

    expect(result.rebuilt).toBe(true);
    expect(memFs.getFile(agentPath)).not.toBe("stale cache content from a previous build");
  });
});
