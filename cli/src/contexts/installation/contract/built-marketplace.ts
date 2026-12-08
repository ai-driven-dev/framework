import type { PluginSource } from "../../../shared/domain/plugin/source.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { FrameworkBuildMode } from "../../tools/contract/tool-profile.js";

export interface MarketplaceToBuild {
  readonly name: string;
  readonly source: PluginSource;
  readonly scope: Scope;
}

export interface EnsureBuiltMarketplaceRequest {
  readonly projectRoot: string;
  readonly marketplace: MarketplaceToBuild;
  readonly target: AiToolId;
  readonly mode: FrameworkBuildMode;
  readonly forceRefresh?: boolean;
}

export interface EnsureBuiltMarketplaceResult {
  readonly builtDir: string;
  readonly version: string | undefined;
  readonly rebuilt: boolean;
}

/** The distribution resolves it and hands over the real one, which satisfies this shape. */
export interface ResolvedMarketplace {
  readonly localPath: string;
  readonly catalog: { readonly version?: string } | null;
}

/** Caches a per-target built tree, so install consumers read what a build produces. */
export interface BuiltMarketplaceEnsurer {
  readonly execute: (
    options: EnsureBuiltMarketplaceRequest
  ) => Promise<EnsureBuiltMarketplaceResult>;
}
