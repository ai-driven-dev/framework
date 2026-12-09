import type { LocateHostedVariant } from "../../../contexts/distribution/application/publish/locate-hosted-variant.use-case.js";
import { DEFAULT_FRAMEWORK_REPO } from "../../../contexts/distribution/contract/framework-source.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../../contexts/distribution/contract/marketplace.js";
import { isReleaseVersion } from "../../../contexts/distribution/contract/publish/release-version.js";
import type { HostedCatalog } from "../../../contexts/host-registration/contract/built-catalogs.js";
import { nativeActivationWarning } from "../../../contexts/host-registration/contract/native-activation-warning.js";
import type { FrameworkBuilds } from "../../../contexts/installation/application/marketplace/framework-builds.js";
import type {
  BuiltMarketplaceEnsurer,
  MarketplaceToBuild,
} from "../../../contexts/installation/contract/built-marketplace.js";
import type { ToolCatalog } from "../../../contexts/tools/contract/tool-catalog.js";
import type { AiToolId, ToolId } from "../../../shared/domain/tool.js";
import type { Logger } from "../../../shared/ports/logger.js";

/** What decides whether a host takes the hosted catalog with models: the provider and tier
 * models saved for it, and whether the release published that catalog. */
export interface HostedVariantSource {
  readonly choices: Pick<FrameworkBuilds, "variant" | "overrides">;
  readonly locate: Pick<LocateHostedVariant, "execute">;
}

export interface BuildMarketplaceRequest {
  readonly toolId: ToolId;
  readonly marketplace: MarketplaceToBuild;
  readonly projectRoot: string;
  readonly held?: () => Promise<HostedCatalog | undefined>;
}

export class BuildMarketplaceForTool {
  private readonly decisions = new Map<string, Promise<HostedCatalog | "local" | null>>();

  constructor(
    private readonly ensureBuilt: BuiltMarketplaceEnsurer,
    private readonly logger: Logger,
    private readonly tools: ToolCatalog,
    private readonly hosted: HostedVariantSource
  ) {}

  /** `null` when the tool is not an AI tool, after a warning when the build failed, and when the
   * hosted remote cannot say whether the catalog the host should hold exists. Only a request that
   * can read what the host `held` registers with a host, so only it may be answered a hosted
   * catalog; any other is built. */
  async execute({
    toolId,
    marketplace,
    projectRoot,
    held,
  }: BuildMarketplaceRequest): Promise<string | HostedCatalog | null> {
    const aiTool = this.tools.aiToolId(toolId);
    if (aiTool === null) return null;
    const hosted =
      held === undefined ? "local" : await this.hostedVariant(aiTool, { marketplace, held });
    if (hosted !== "local") return hosted;
    // @policy report-and-continue: a tree that cannot be built skips that marketplace only.
    // biome-ignore lint/plugin: a tree that cannot be built skips that marketplace and says so
    try {
      const { builtDir } = await this.ensureBuilt.execute({
        projectRoot,
        marketplace,
        target: aiTool,
        mode: "marketplace",
      });
      return builtDir;
    } catch (error) {
      this.logger.warn(
        nativeActivationWarning(`build '${marketplace.name}' for ${toolId} skipped: `),
        error
      );
      return null;
    }
  }

  /** A host on the provider its profile hosts a catalog for, with no tier override, takes that
   * catalog at the framework release it installs; a release without one is built locally. The
   * remote is asked, and a miss reported, once per host and release for the life of this run. */
  private async hostedVariant(
    toolId: AiToolId,
    {
      marketplace,
      held,
    }: { marketplace: MarketplaceToBuild; held: () => Promise<HostedCatalog | undefined> }
  ): Promise<HostedCatalog | "local" | null> {
    const release = releaseOf(marketplace);
    const provider = this.tools.aiProfile(toolId).agentModels()?.hostedVariant();
    if (release === undefined || provider === undefined) return "local";
    const { choices } = this.hosted;
    if ((await choices.variant(toolId)) !== provider) return "local";
    if (Object.keys((await choices.overrides(toolId)) ?? {}).length > 0) return "local";
    const key = `${toolId}@${release}`;
    const decided = this.decisions.get(key) ?? this.decide(toolId, release, held);
    this.decisions.set(key, decided);
    return decided;
  }

  private async decide(
    toolId: AiToolId,
    release: string,
    held: () => Promise<HostedCatalog | undefined>
  ): Promise<HostedCatalog | "local" | null> {
    // @policy report-and-continue: an unreachable remote leaves the host on what it holds.
    // biome-ignore lint/plugin: a remote that cannot answer never reads as a missing release
    try {
      const lookup = await this.hosted.locate.execute({
        tool: toolId,
        release,
        held: await held(),
      });
      if ("found" in lookup) return lookup.found;
      this.logger.warn(
        `${toolId}: release ${release} has no hosted catalog with models (${lookup.missing}); building it locally with the same models.`
      );
      return "local";
    } catch (error) {
      this.logger.warn(
        `${toolId}: cannot reach the hosted catalog with models; its registration is left as it is.`,
        error
      );
      return null;
    }
  }
}

/** The framework release a marketplace installs, when it is the framework's own at a release. */
function releaseOf({ name, source }: MarketplaceToBuild): string | undefined {
  if (name !== FRAMEWORK_MARKETPLACE_NAME || source.kind !== "github") return undefined;
  if (source.repo !== DEFAULT_FRAMEWORK_REPO || source.ref === undefined) return undefined;
  return isReleaseVersion(source.ref) ? source.ref : undefined;
}
