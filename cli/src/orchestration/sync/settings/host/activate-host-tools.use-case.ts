import type { SyncServerPlugins } from "../../../../contexts/host-registration/application/server/sync-server-plugins.use-case.js";
import type { ToolId } from "../../../../shared/domain/tool.js";
import type { Logger } from "../../../../shared/ports/logger.js";
import {
  type ActivateNativeTools,
  type ActivateNativeToolsRequest,
  type ActivationRun,
  warnBinaryMissing,
} from "../activate-native-tools.use-case.js";
import type { BuildMarketplaceForTool } from "../build-marketplace-for-tool.use-case.js";

export interface ActivateHostToolsDeps {
  readonly native: Pick<ActivateNativeTools, "execute">;
  readonly serverPlugins: Pick<SyncServerPlugins, "execute">;
  readonly buildMarketplace: Pick<BuildMarketplaceForTool, "execute">;
  readonly logger: Logger;
  readonly frameworkName: string;
}

type Served = Omit<ActivationRun, "outcomes">;

const NOTHING: Served = { served: new Map(), binaryMissing: [], warnings: [], errors: [] };

/** The server is the user's: a project run leaves it; a tool's failure returns as an error. */
export class ActivateHostTools {
  constructor(private readonly deps: ActivateHostToolsDeps) {}

  async execute(request: ActivateNativeToolsRequest): Promise<ActivationRun> {
    const run = await this.deps.native.execute(request);
    if (request.scope !== "user") return run;
    const results: Served[] = [run];
    for (const toolId of request.context.toolIds) {
      results.push(await this.serve(toolId, request));
    }
    return {
      outcomes: run.outcomes,
      served: new Map(results.flatMap((result) => [...result.served])),
      binaryMissing: results.flatMap((result) => result.binaryMissing),
      warnings: results.flatMap((result) => result.warnings),
      errors: results.flatMap((result) => result.errors),
    };
  }

  private async serve(toolId: ToolId, request: ActivateNativeToolsRequest): Promise<Served> {
    try {
      const result = await this.deps.serverPlugins.execute({
        toolId,
        names: request.enablePlugins,
        builtDir: () => this.builtDir(toolId, request),
      });
      if (result.status === "binary-missing") {
        warnBinaryMissing(this.deps.logger, result.binary, request.enablePlugins.length > 0);
        return { ...NOTHING, binaryMissing: [{ toolId, binary: result.binary }] };
      }
      if (result.status !== "installed") return NOTHING;
      for (const problem of result.problems) this.deps.logger.warn(problem);
      return {
        ...NOTHING,
        served: new Map(result.installed.length > 0 ? [[toolId, result.installed]] : []),
        warnings: result.problems,
      };
    } catch (error) {
      return { ...NOTHING, errors: [{ scope: toolId, error }] };
    }
  }

  private async builtDir(
    toolId: ToolId,
    { context, projectRoot }: ActivateNativeToolsRequest
  ): Promise<string | null> {
    const framework = context.marketplaces.find(
      (marketplace) => marketplace.name === this.deps.frameworkName
    );
    if (framework === undefined) return null;
    // A host served by its own plugin server is given no hosted catalog: it reads a built tree.
    const built = await this.deps.buildMarketplace.execute({
      toolId,
      marketplace: framework,
      projectRoot,
    });
    return typeof built === "string" ? built : null;
  }
}
