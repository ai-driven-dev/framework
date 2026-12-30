import type { PluginDistribution } from "../../../../shared/domain/plugin/plugin-distribution.js";
import type { PluginSource } from "../../../../shared/domain/plugin/source.js";

export type LoadDistribution = (
  source: PluginSource,
  cacheDir: string,
  options?: { forceRefresh?: boolean }
) => Promise<PluginDistribution>;
