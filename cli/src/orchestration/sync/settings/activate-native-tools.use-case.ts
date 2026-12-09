import type { PlanRefsToEnable } from "../../../contexts/host-registration/application/register/plan-refs-to-enable.use-case.js";
import type {
  RegisterPluginWithHost,
  RegisterPluginWithHostResult,
} from "../../../contexts/host-registration/application/register/register-plugin-with-host.use-case.js";
import type { HostRegistrationOutcome } from "../../../contexts/host-registration/application/register/registration-outcome.js";
import type { CatalogSwitchConsent } from "../../../contexts/host-registration/application/register/registration-run.js";
import type { BuiltCatalogs } from "../../../contexts/host-registration/contract/built-catalogs.js";
import type { ClaimsView } from "../../../contexts/host-registration/contract/claims-view.js";
import type { SyncContext } from "../../../contexts/installation/application/sync/load-sync-context.use-case.js";
import type { HintedMessage } from "../../../shared/domain/describe-error.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { ToolId } from "../../../shared/domain/tool.js";
import type { Logger } from "../../../shared/ports/logger.js";
import type { BuildMarketplaceForTool } from "./build-marketplace-for-tool.use-case.js";
import type { SyncedMarketplaces } from "./plugin-refs-run.js";

export interface ActivationRun {
  outcomes: ReadonlyMap<ToolId, HostRegistrationOutcome>;
  served: ReadonlyMap<ToolId, readonly string[]>;
  binaryMissing: readonly { toolId: ToolId; binary: string }[];
  warnings: readonly (string | HintedMessage)[];
  errors: readonly { scope: string; error: unknown }[];
}

interface ActivationAccumulator {
  outcomes: Map<ToolId, HostRegistrationOutcome>;
  served: Map<ToolId, readonly string[]>;
  binaryMissing: { toolId: ToolId; binary: string }[];
  warnings: (string | HintedMessage)[];
  errors: { scope: string; error: unknown }[];
}

export interface ActivateNativeToolsRequest {
  projectRoot: string;
  context: SyncContext;
  claims: (toolId: ToolId) => ClaimsView;
  scope: Scope;
  enablePlugins: readonly string[];
}

export interface ActivationMarketplace {
  /** Drift is decided against the version of `builtDir`, never a path recomputed without one. */
  readonly userCacheRoot: () => string;
  /** Whether a host's catalog may be moved where its removal loses plugin data. */
  readonly consentToSwitch: CatalogSwitchConsent;
}

export interface ActivateNativeToolsDeps {
  readonly registerPluginWithHost: Pick<RegisterPluginWithHost, "execute">;
  readonly buildMarketplace: Pick<BuildMarketplaceForTool, "execute">;
  readonly logger: Logger;
  readonly marketplace: ActivationMarketplace;
  readonly planRefs: Pick<PlanRefsToEnable, "execute">;
}

export class ActivateNativeTools {
  constructor(private readonly deps: ActivateNativeToolsDeps) {}

  /** A tool with no native activation or no binary wrote nothing: a settings diff is a person's. */
  async execute(request: ActivateNativeToolsRequest): Promise<ActivationRun> {
    const run: ActivationAccumulator = {
      outcomes: new Map(),
      served: new Map(),
      binaryMissing: [],
      warnings: [],
      errors: [],
    };
    for (const toolId of request.context.toolIds) {
      try {
        const result = await this.register(toolId, request, run.warnings);
        this.record({ run, toolId, result, enablePlugins: request.enablePlugins });
      } catch (error) {
        run.errors.push({ scope: toolId, error });
      }
    }
    return run;
  }

  private register(
    toolId: ToolId,
    request: ActivateNativeToolsRequest,
    warnings: (string | HintedMessage)[]
  ) {
    const { projectRoot, context, claims, scope, enablePlugins } = request;
    const { manifest, records, marketplaces } = context;
    return this.deps.registerPluginWithHost.execute({
      toolId,
      projectRoot,
      scope,
      marketplaces,
      claims: claims(toolId),
      build: this.builtFor(toolId, projectRoot),
      refsToEnable: (hostNameByAlias) =>
        this.deps.planRefs.execute({
          scope,
          recordedPlugins: manifest
            .getRecordedPlugins(toolId)
            .map(({ plugin, marketplace }) => ({ pluginName: plugin.name, marketplace })),
          marketplaceAliases: marketplaces.map((m) => m.name),
          hostNameByAlias,
          nativeRecord: records.get(toolId),
          enablePlugins,
        }),
      userCacheRoot: this.deps.marketplace.userCacheRoot,
      consentToSwitch: this.deps.marketplace.consentToSwitch,
      sink: { logger: this.deps.logger, warnings },
    });
  }

  private record(outcome: {
    run: ActivationAccumulator;
    toolId: ToolId;
    result: RegisterPluginWithHostResult;
    enablePlugins: readonly string[];
  }): void {
    const { run, toolId, result, enablePlugins } = outcome;
    if (result.status === "activated") {
      run.outcomes.set(toolId, result.outcome);
    } else if (result.status === "binary-missing") {
      warnBinaryMissing(this.deps.logger, result.binary, enablePlugins.length > 0);
      run.binaryMissing.push({ toolId, binary: result.binary });
    }
  }

  private builtFor(toolId: ToolId, projectRoot: string): BuiltCatalogs<SyncedMarketplaces[number]> {
    return (marketplace, held) =>
      this.deps.buildMarketplace.execute({ toolId, marketplace, projectRoot, held });
  }
}

/** Says a host's CLI is not on the PATH, so its plugins were not activated. */
export function warnBinaryMissing(logger: Logger, binary: string, pluginsAsked: boolean): void {
  logger.warn({
    text: `${binary} CLI not found on PATH — skipping native plugin activation.`,
    hint: pluginsAsked ? "rerun-setup-global" : undefined,
  });
}
