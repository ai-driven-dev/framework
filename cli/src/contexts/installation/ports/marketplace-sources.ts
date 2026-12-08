import type { PluginSource } from "../../../shared/domain/plugin/source.js";
import type { Scope } from "../../../shared/domain/scope.js";

export interface DeclaredMarketplace {
  readonly name: string;
  readonly source: PluginSource;
  readonly scope: Scope;
}

export interface UserPluginChoice {
  readonly marketplaceName: string;
  readonly entry: {
    readonly name: string;
    readonly version?: string;
    readonly strict: boolean;
  };
  readonly source: PluginSource;
}

export interface InstallationMarketplaceRegistry {
  list(projectRoot: string): Promise<readonly DeclaredMarketplace[]>;
  delete(projectRoot: string, name: string, scope: Scope): Promise<void>;
}

/** Registers the machine-scope framework source again, from the source a caller carries. */
export interface FrameworkMarketplaceRegistrar {
  execute(options: { projectRoot: string; pluginSource?: PluginSource }): Promise<unknown>;
}
