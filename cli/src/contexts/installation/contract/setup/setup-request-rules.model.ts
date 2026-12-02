import type { Scope } from "../../../../shared/domain/scope.js";
import type { AiToolId, IdeToolId, ToolId } from "../../../../shared/domain/tool.js";
import {
  InvalidPluginModeConfigError,
  InvalidSetupToolIdError,
  UserScopeIdeToolsError,
  UserScopeNoToolsError,
  UserScopePluginModeError,
  UserScopeUnsupportedAiToolsError,
} from "../installation.error.js";

export type PluginInstallMode = "interactive" | "all" | "recommended" | "named" | "none";

/** A name no candidate bears is refused, naming every registered id. */
export function idsAmong<T extends ToolId>(
  registered: readonly ToolId[],
  candidates: readonly T[],
  names: readonly string[]
): T[] {
  return names.map((name) => {
    const id = candidates.find((candidate) => candidate === name);
    if (id === undefined) throw new InvalidSetupToolIdError(name, registered);
    return id;
  });
}

/** Plugin names go with mode `named` and with no other. */
export function validatePluginMode(mode: PluginInstallMode, names: readonly string[]): void {
  if (mode === "named" && names.length === 0) {
    throw new InvalidPluginModeConfigError(
      'Plugin mode "named" requires at least one plugin name.'
    );
  }
  if (mode !== "named" && names.length > 0) {
    throw new InvalidPluginModeConfigError(
      `Plugin names provided but mode is "${mode}" (expected "named").`
    );
  }
}

/** `--scope user` writes nothing under the project, so what has nowhere to land is refused rather than silently dropped: an IDE tool, an AI tool with neither native activation nor a user-scope directory, an empty `--ai`, an interactive pick. */
export function validateUserScope({
  supportsUserScopeActivation,
  scope,
  aiTools,
  ideTools,
  pluginMode,
}: {
  supportsUserScopeActivation: (toolId: ToolId) => boolean;
  scope: Scope;
  aiTools: readonly AiToolId[];
  ideTools: readonly IdeToolId[];
  pluginMode: PluginInstallMode;
}): void {
  if (scope !== "user") return;
  if (ideTools.length > 0) throw new UserScopeIdeToolsError(ideTools);
  if (aiTools.length === 0) throw new UserScopeNoToolsError();
  const unsupported = aiTools.filter((id) => !supportsUserScopeActivation(id));
  if (unsupported.length > 0) throw new UserScopeUnsupportedAiToolsError(unsupported);
  if (pluginMode === "interactive") throw new UserScopePluginModeError();
}
