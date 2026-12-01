import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ToolCatalog } from "../../contexts/tools/contract/tool-catalog.js";
import { PublishMarketplaces } from "../../orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import { PublishToolCatalog } from "../../orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import type { MarketplaceBuild } from "../../orchestration/ports/marketplace-build.js";
import type { CreateStagingDirectory } from "../../orchestration/ports/staging-directory.js";
import type { AssetProvider } from "../../shared/ports/asset-provider.js";
import type { PublicationOptions } from "../contexts/distribution.js";
import { createFrameworkBuildUseCase, type FrameworkBuildDeps } from "../contexts/translate.js";
import type { Base } from "../shared.js";

/** The marketplace tree of a tool, built as `aidd translate` builds it, with no agent model pinned. */
export function marketplaceBuildOf(tools: ToolCatalog, deps: FrameworkBuildDeps): MarketplaceBuild {
  return {
    build: async ({ tool, sourceDir, outDir }) => {
      const build = createFrameworkBuildUseCase(tools, deps, {
        target: tool,
        mode: "marketplace",
        outDir,
        force: false,
      });
      if (build === undefined) throw new Error(`No marketplace build for target '${tool}'.`);
      await build.execute({ sourceDir, outDir, target: tool, mode: "marketplace" });
    },
  };
}

const createStagingDirectory: CreateStagingDirectory = async () => {
  const path = await mkdtemp(join(tmpdir(), "aidd-publish-"));
  return { path, dispose: () => rm(path, { recursive: true, force: true }) };
};

/** Publishing the marketplace of each tool, over a git remote of the run's own. */
export function wireMarketplacePublish(base: Base, assetProvider: AssetProvider) {
  return {
    publishMarketplaces(options: PublicationOptions): Pick<PublishMarketplaces, "execute"> {
      const { tagCatalogRelease, advanceStableCatalog } = base.publication(options);
      return new PublishMarketplaces(
        base.tools,
        new PublishToolCatalog(
          marketplaceBuildOf(base.tools, { fs: base.fs, logger: base.logger, assetProvider }),
          createStagingDirectory,
          tagCatalogRelease,
          base.verifyCatalogInstall,
          advanceStableCatalog
        )
      );
    },
  };
}
