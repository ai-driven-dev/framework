import type { PluginSource } from "../../../../../shared/domain/plugin/source.js";
import type { AiToolId } from "../../../../../shared/domain/tool.js";

export interface AddPluginRequest {
  source: PluginSource;
  toolIds: AiToolId[] | "all";
  projectRoot: string;
  interactive: boolean;
  marketplace?: string;
  /** Whether the marketplace is a github one, whose native tools register without a fetch. */
  readonly githubMarketplace: boolean;
  requiredVersion?: string;
  pluginMetadata?: { name: string; version?: string; strict: boolean };
  /** When true, drops any entry of the same name before adding (a setup re-run). */
  replace?: boolean;
}

export interface PluginAdd {
  execute(options: AddPluginRequest): Promise<void>;
}
