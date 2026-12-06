import {
  CATALOG_VARIANT,
  type CatalogVariant,
} from "../../../contexts/distribution/contract/marketplace.js";
import { assertReleaseVersion } from "../../../contexts/distribution/contract/publish/release-version.js";
import type { CatalogAnswering } from "../../../contexts/tools/contract/tool-catalog.js";
import type { GitRedirect } from "../../../shared/domain/git/git-redirect.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import { NoHostedCatalogToolError } from "../../orchestration.error.js";
import {
  type HostedCatalog,
  type HostedCatalogProfile,
  hostedCatalogOf,
} from "./hosted-catalog.js";
import type {
  PublishToolCatalog,
  PublishToolCatalogRequest,
} from "./publish-tool-catalog.use-case.js";
import { type PublicationProgress, ToolPublicationFailure } from "./tool-publication.error.js";

/** The tools, each answering which catalog its host adds from Git. */
type HostedCatalogTools = CatalogAnswering<HostedCatalogProfile>;

export interface PublishMarketplacesRequest {
  readonly release: string;
  readonly sourceDir: string;
  readonly remote: string;
  readonly redirect?: GitRedirect;
}

export type ToolPublication =
  | {
      readonly tool: AiToolId;
      readonly variant?: CatalogVariant;
      readonly status: "advanced" | "current" | "stale";
    }
  | {
      readonly tool: AiToolId;
      readonly variant?: CatalogVariant;
      readonly status: "failed";
      readonly reached: PublicationProgress;
      readonly error: unknown;
    };

export interface PublishMarketplacesResult {
  readonly tools: readonly ToolPublication[];
  readonly failedCount: number;
}

/** Publishes the marketplace of every tool whose host adds a Git catalog unattended, and its model
 * variant where it hosts one, each catalog in isolation from the others. */
export class PublishMarketplaces {
  constructor(
    private readonly tools: HostedCatalogTools,
    private readonly publishTool: Pick<PublishToolCatalog, "execute">
  ) {}

  async execute(request: PublishMarketplacesRequest): Promise<PublishMarketplacesResult> {
    assertReleaseVersion(request.release);
    const hosted = this.hostedTools();
    if (hosted.length === 0) throw new NoHostedCatalogToolError();
    const tools: ToolPublication[] = [];
    for (const { tool, catalog } of hosted) {
      const { variant, ...defaultCatalog } = catalog;
      tools.push(await this.publishOne({ ...request, tool, catalog: defaultCatalog }));
      if (variant !== undefined) tools.push(await this.publishOne({ ...request, tool, catalog }));
    }
    return { tools, failedCount: tools.filter((entry) => entry.status === "failed").length };
  }

  private hostedTools(): readonly { tool: AiToolId; catalog: HostedCatalog }[] {
    return this.tools.idsInCanonicalOrder("ai").flatMap((tool) => {
      const catalog = hostedCatalogOf(this.tools.aiProfile(tool));
      return catalog === undefined ? [] : [{ tool, catalog }];
    });
  }

  // @policy report-and-continue: one tool's failure, whatever its step, must not stop the others;
  // it is reported through the result with how far that tool got, never thrown.
  private async publishOne(request: PublishToolCatalogRequest): Promise<ToolPublication> {
    try {
      const { outcome } = await this.publishTool.execute(request);
      return { tool: request.tool, ...variantOf(request), status: outcome };
    } catch (error) {
      const reached = error instanceof ToolPublicationFailure ? error.reached : "started";
      const cause = error instanceof ToolPublicationFailure ? error.cause : error;
      return { tool: request.tool, ...variantOf(request), status: "failed", reached, error: cause };
    }
  }
}

function variantOf({ catalog }: PublishToolCatalogRequest): { variant?: CatalogVariant } {
  return catalog.variant === undefined ? {} : { variant: CATALOG_VARIANT };
}
