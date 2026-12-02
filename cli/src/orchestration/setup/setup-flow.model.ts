import type { FrameworkSource } from "../../contexts/distribution/contract/framework-source.js";
import {
  idsAmong,
  type PluginInstallMode,
  validatePluginMode,
  validateUserScope,
} from "../../contexts/installation/contract/setup/setup-request-rules.model.js";
import type { Scope } from "../../shared/domain/scope.js";
import type { AiToolId, IdeToolId, ToolId } from "../../shared/domain/tool.js";

export interface SetupFlowParams {
  projectRoot: string;
  registeredToolIds: readonly ToolId[];
  aiToolIds: readonly AiToolId[];
  ideToolIds: readonly IdeToolId[];
  supportsUserScopeActivation: (toolId: ToolId) => boolean;
  source?: FrameworkSource;
  aiTools?: readonly string[];
  ideTools?: readonly string[];
  pluginMode?: PluginInstallMode;
  pluginNames?: readonly string[];
  interactive?: boolean;
  force?: boolean;
  registerDefaultMarketplace?: boolean;
  /** `"user"` registers the shared source and native activation machine-wide and writes nothing under `projectRoot`. */
  scope?: Scope;
}

function withDefaults(params: SetupFlowParams) {
  return {
    aiTools: params.aiTools ?? [],
    ideTools: params.ideTools ?? [],
    pluginMode: params.pluginMode ?? "none",
    pluginNames: params.pluginNames ?? [],
    interactive: params.interactive ?? false,
    force: params.force ?? false,
    registerDefaultMarketplace: params.registerDefaultMarketplace ?? true,
    scope: params.scope ?? "project",
  };
}

export class SetupFlow {
  readonly projectRoot: string;
  readonly source?: FrameworkSource;
  readonly aiTools: readonly AiToolId[];
  readonly ideTools: readonly IdeToolId[];
  readonly pluginMode: PluginInstallMode;
  readonly pluginNames: readonly string[];
  readonly interactive: boolean;
  readonly force: boolean;
  readonly registerDefaultMarketplace: boolean;
  readonly scope: Scope;

  constructor(params: SetupFlowParams) {
    const given = withDefaults(params);
    const aiTools = idsAmong(params.registeredToolIds, params.aiToolIds, given.aiTools);
    const ideTools = idsAmong(params.registeredToolIds, params.ideToolIds, given.ideTools);
    validatePluginMode(given.pluginMode, given.pluginNames);
    validateUserScope({
      supportsUserScopeActivation: params.supportsUserScopeActivation,
      scope: given.scope,
      aiTools,
      ideTools,
      pluginMode: given.pluginMode,
    });
    this.projectRoot = params.projectRoot;
    this.source = params.source;
    this.aiTools = aiTools;
    this.ideTools = ideTools;
    this.pluginMode = given.pluginMode;
    this.pluginNames = given.pluginNames;
    this.interactive = given.interactive;
    this.force = given.force;
    this.registerDefaultMarketplace = given.registerDefaultMarketplace;
    this.scope = given.scope;
  }
}
