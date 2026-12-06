import {
  CATALOG_VARIANT,
  type CatalogVariant,
  FRAMEWORK_MARKETPLACE_NAME,
} from "../../../contexts/distribution/contract/marketplace.js";
import type {
  AdvanceStableCatalogRequest,
  AdvanceStableCatalogResult,
} from "../../../contexts/distribution/contract/publish/advance-stable-catalog.js";
import type {
  TagCatalogReleaseRequest,
  TagCatalogReleaseResult,
} from "../../../contexts/distribution/contract/publish/tag-catalog-release.js";
import type { VerifyCatalogInstallRequest } from "../../../contexts/host-registration/contract/verify/catalog-install.js";
import type { GitRedirect } from "../../../shared/domain/git/git-redirect.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { TemporaryDirectory } from "../../../shared/ports/file-writer.js";
import type { MarketplaceBuild } from "../../ports/marketplace-build.js";
import type { HostedCatalog } from "./hosted-catalog.js";
import { type PublicationProgress, ToolPublicationFailure } from "./tool-publication.error.js";

export interface PublishToolCatalogRequest {
  readonly tool: AiToolId;
  readonly release: string;
  readonly sourceDir: string;
  readonly remote: string;
  /** A remote read as another one, by the hosts' git as by the CLI's. */
  readonly redirect?: GitRedirect;
  /** Its `variant` set, the tool's model variant is published instead of its default catalog. */
  readonly catalog: HostedCatalog;
}

/** One tool's release, in the one order that keeps the stable branch proven: build, tag, install
 * from the tag with the tool's own host, and only then serve it on the stable branch. A failure
 * is raised with how far the release got. */
export class PublishToolCatalog {
  constructor(
    private readonly build: MarketplaceBuild,
    private readonly createWorkDirectory: () => Promise<TemporaryDirectory>,
    private readonly tagRelease: {
      execute(request: TagCatalogReleaseRequest): Promise<TagCatalogReleaseResult>;
    },
    private readonly verifyInstall: {
      execute(request: VerifyCatalogInstallRequest): Promise<void>;
    },
    private readonly advanceStable: {
      execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult>;
    }
  ) {}

  async execute(request: PublishToolCatalogRequest): Promise<AdvanceStableCatalogResult> {
    const progress: { reached: PublicationProgress } = { reached: "started" };
    const work = await this.createWorkDirectory();
    try {
      return await this.publish(request, work.path, progress);
    } catch (error) {
      throw new ToolPublicationFailure(progress.reached, error);
    } finally {
      await work.dispose();
    }
  }

  private async publish(
    request: PublishToolCatalogRequest,
    catalogDir: string,
    progress: { reached: PublicationProgress }
  ): Promise<AdvanceStableCatalogResult> {
    const { tool, release, remote, redirect, catalog } = request;
    const { variant } = catalog;
    const channel: { variant?: CatalogVariant } =
      variant === undefined ? {} : { variant: CATALOG_VARIANT };
    await this.build.build({
      tool,
      sourceDir: request.sourceDir,
      outDir: catalogDir,
      ...(variant === undefined ? {} : { provider: variant.provider }),
    });
    const tagged = await this.tagRelease.execute({
      remote,
      redirect,
      tool,
      ...channel,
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
    return this.advanceStable.execute({ remote, redirect, tool, ...channel, version: release });
  }
}
