import type { PluginName } from "./plugin-name.js";

export interface SourceMarketplaceRef {
  readonly name: string;
  readonly version?: string;
  readonly description?: string;
  readonly owner?: unknown;
  readonly plugins: readonly SourcePluginEntryRef[];
  readonly [key: string]: unknown;
}

export interface SourcePluginEntryRef {
  readonly name: PluginName;
  readonly version?: string;
  readonly description?: string;
  readonly strict?: boolean;
  readonly metadata?: { readonly recommended?: boolean };
  readonly [key: string]: unknown;
}
