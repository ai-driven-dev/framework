import { WriteCatalogReadme } from "../../contexts/distribution/application/publish/write-catalog-readme.use-case.js";
import type { ToolCatalog } from "../../contexts/tools/contract/tool-catalog.js";
import { PublishMarketplaces } from "../../orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import { PublishToolCatalog } from "../../orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import type { MarketplaceBuild } from "../../orchestration/ports/marketplace-build.js";
import { makeTemporaryDirectory } from "../../shared/infrastructure/file-adapter.js";
import type { AssetProvider } from "../../shared/ports/asset-provider.js";
import { createFrameworkBuildUseCase, type FrameworkBuildDeps } from "../contexts/translate.js";
import type { Base } from "../shared.js";

/** The marketplace tree of a tool, built as `aidd translate` builds it: with no agent model pinned,
 * unless a provider is given. */
export function marketplaceBuildOf(tools: ToolCatalog, deps: FrameworkBuildDeps): MarketplaceBuild {
  return {
    build: async ({ tool, sourceDir, outDir, provider }) => {
      await createFrameworkBuildUseCase(tools, deps, {
        target: tool,
        mode: "marketplace",
        outDir,
        force: false,
        provider,
      })?.execute({ sourceDir, outDir, target: tool, mode: "marketplace" });
    },
  };
}

/** Publishing the marketplace of each tool, through the one git runner and the tag and advance use cases. */
export function wireMarketplacePublish(base: Base, assetProvider: AssetProvider) {
  return {
    publishMarketplaces: new PublishMarketplaces(
      base.tools,
      new PublishToolCatalog(
        {
          ...marketplaceBuildOf(base.tools, { fs: base.fs, logger: base.logger, assetProvider }),
          writeReadme: (request) => new WriteCatalogReadme(base.fs, base.fs).execute(request),
        },
        () => makeTemporaryDirectory("aidd-publish-"),
        base.tagCatalogRelease,
        base.verifyCatalogInstall,
        base.advanceStableCatalog
      )
    ),
  };
}
