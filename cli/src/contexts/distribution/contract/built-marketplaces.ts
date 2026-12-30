import type { ToolId } from "../../../shared/domain/tool.js";

/** A registered marketplace, with where this run's build of it lives for one tool. */
export interface BuiltMarketplace {
  readonly name: string;
  readonly builtDir: string;
}

/** A marketplace never built, or gone since, is left out of its tool's list. */
export interface MarketplaceBuilds {
  /** A machine-scope one lives in the host's own registry instead. */
  readonly projectScopedNames: readonly string[];
  /** Root of the machine-scope built tree these builds were looked for under. */
  readonly userCacheRoot: string;
  readonly built: ReadonlyMap<ToolId, readonly BuiltMarketplace[]>;
}
