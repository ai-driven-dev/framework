import { assertReleaseVersion } from "../../../contexts/distribution/contract/publish/release-version.js";
import type { UnattendedGitCatalog } from "../../../contexts/host-registration/contract/native-registration-spec.js";
import type { CatalogAnswering } from "../../../contexts/tools/contract/tool-catalog.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import {
  NoHostedCatalogToolError,
  type PublicationProgress,
  ToolPublicationError,
} from "../../orchestration.error.js";
import type {
  PublishToolCatalog,
  PublishToolCatalogRequest,
} from "./publish-tool-catalog.use-case.js";

/** The tools, each answering whether its host adds a Git catalog with no login. */
type HostedCatalogTools = CatalogAnswering<{
  nativeActivation():
    | { cliShape(): { readonly unattendedGitCatalog?: UnattendedGitCatalog } }
    | undefined;
}>;

export interface PublishMarketplacesRequest {
  readonly release: string;
  readonly sourceDir: string;
  readonly remote: string;
  readonly redirect?: PublishToolCatalogRequest["redirect"];
}

export type ToolPublication =
  | { readonly tool: AiToolId; readonly status: "advanced" | "stale" }
  | {
      readonly tool: AiToolId;
      readonly status: "failed";
      readonly reached: PublicationProgress;
      readonly error: unknown;
    };

export interface PublishMarketplacesResult {
  readonly tools: readonly ToolPublication[];
  readonly failedCount: number;
}

/** Publishes the marketplace of every tool whose host adds a Git catalog unattended, each in
 * isolation from the others. */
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
      tools.push(await this.publishOne({ ...request, tool, catalog }));
    }
    return { tools, failedCount: tools.filter((entry) => entry.status === "failed").length };
  }

  /** The tools whose profile declares the capability and a marketplace build to serve. */
  private hostedTools(): readonly {
    tool: AiToolId;
    catalog: PublishToolCatalogRequest["catalog"];
  }[] {
    return this.tools.idsInCanonicalOrder("ai").flatMap((tool) => {
      const profile = this.tools.aiProfile(tool);
      const git = profile.nativeActivation()?.cliShape().unattendedGitCatalog;
      const file = profile.distributionPaths("marketplace")[0];
      const pluginManifestFile = profile.distributionPaths("manifest")[0];
      if (git === undefined || profile.buildContract("marketplace") === null) return [];
      if (file === undefined || pluginManifestFile === undefined) return [];
      return [{ tool, catalog: { file, pluginManifestFile, format: git.catalogFormat } }];
    });
  }

  // @policy report-and-continue: one tool's failure, whatever its step, must not stop the others;
  // it is reported through the result with how far that tool got, never thrown.
  private async publishOne(request: PublishToolCatalogRequest): Promise<ToolPublication> {
    try {
      const { outcome } = await this.publishTool.execute(request);
      return { tool: request.tool, status: outcome };
    } catch (error) {
      const reached = error instanceof ToolPublicationError ? error.reached : "started";
      const cause = error instanceof ToolPublicationError ? error.cause : error;
      return { tool: request.tool, status: "failed", reached, error: cause };
    }
  }
}
