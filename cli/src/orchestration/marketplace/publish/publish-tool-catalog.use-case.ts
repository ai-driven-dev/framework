import { FRAMEWORK_MARKETPLACE_NAME } from "../../../contexts/distribution/contract/marketplace.js";
import type {
  AdvanceStableCatalogRequest,
  AdvanceStableCatalogResult,
} from "../../../contexts/distribution/contract/publish/advance-stable-catalog.js";
import type {
  TagCatalogReleaseRequest,
  TagCatalogReleaseResult,
} from "../../../contexts/distribution/contract/publish/tag-catalog-release.js";
import type {
  CatalogInstallProof,
  VerifyCatalogInstallRequest,
} from "../../../contexts/host-registration/contract/verify/catalog-install.js";
import type { CatalogFormat } from "../../../shared/domain/plugin/catalog-format.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import { type PublicationProgress, ToolPublicationError } from "../../orchestration.error.js";
import type { MarketplaceBuild } from "../../ports/marketplace-build.js";
import type { CreateStagingDirectory } from "../../ports/staging-directory.js";

export interface PublishToolCatalogRequest {
  readonly tool: AiToolId;
  readonly release: string;
  readonly sourceDir: string;
  readonly remote: string;
  /** A remote read as another one, by the hosts' git as by the CLI's. */
  readonly redirect?: { readonly from: string; readonly to: string };
  /** Where the tool's build puts its catalog and plugin manifests, and how it writes the catalog. */
  readonly catalog: {
    readonly file: string;
    readonly pluginManifestFile: string;
    readonly format: CatalogFormat;
  };
}

export interface PublishToolCatalogResult {
  readonly outcome: "advanced" | "stale";
}

/** One tool's release, in the one order that keeps the stable branch proven: build, tag, install
 * from the tag with the tool's own host, and only then serve it on the stable branch. A failure
 * is raised with how far the release got. */
export class PublishToolCatalog {
  constructor(
    private readonly build: MarketplaceBuild,
    private readonly createStagingDirectory: CreateStagingDirectory,
    private readonly tagRelease: {
      execute(request: TagCatalogReleaseRequest): Promise<TagCatalogReleaseResult>;
    },
    private readonly verifyInstall: {
      execute(request: VerifyCatalogInstallRequest): Promise<CatalogInstallProof>;
    },
    private readonly advanceStable: {
      execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult>;
    }
  ) {}

  async execute(request: PublishToolCatalogRequest): Promise<PublishToolCatalogResult> {
    const progress: { reached: PublicationProgress } = { reached: "started" };
    const staging = await this.createStagingDirectory();
    try {
      return await this.publish(request, staging.path, progress);
    } catch (error) {
      throw new ToolPublicationError(progress.reached, error);
    } finally {
      await staging.dispose();
    }
  }

  private async publish(
    request: PublishToolCatalogRequest,
    catalogDir: string,
    progress: { reached: PublicationProgress }
  ): Promise<PublishToolCatalogResult> {
    const { tool, release, remote, redirect, catalog } = request;
    await this.build.build({ tool, sourceDir: request.sourceDir, outDir: catalogDir });
    progress.reached = "built";
    const tagged = await this.tagRelease.execute({
      remote,
      tool,
      version: release,
      catalogDir,
      catalogFile: catalog.file,
      catalogFormat: catalog.format,
      pluginManifestFile: catalog.pluginManifestFile,
    });
    progress.reached = "tagged";
    await this.verifyInstall.execute({
      tool,
      url: remote,
      ref: tagged.tag,
      marketplace: FRAMEWORK_MARKETPLACE_NAME,
      plugins: tagged.plugins.map(({ plugin, version }) => ({ name: plugin, version })),
      redirect,
    });
    progress.reached = "verified";
    return this.advanceStable.execute({ remote, tool, version: release });
  }
}
