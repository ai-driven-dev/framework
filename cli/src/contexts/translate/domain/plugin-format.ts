import { SOURCE_PLUGIN_MANIFEST_RELATIVE } from "../../../shared/domain/plugin/canon-paths.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { TranslateToolCatalog } from "./translate-profile.js";

export interface DistributionProbe {
  /** The tool whose layout a plugin distribution follows. */
  readonly format: AiToolId;
  readonly relativePath: string;
}

/** Order is behaviour: the first probe that resolves wins, and copilot's bare root matches any. */
export function distributionProbesOf(
  tools: TranslateToolCatalog,
  kind: "manifest" | "marketplace"
): readonly DistributionProbe[] {
  const probes: DistributionProbe[] = [];
  for (const format of tools.inHelpOrder("ai")) {
    for (const relativePath of tools.aiProfile(format).distributionPaths(kind)) {
      probes.push({ format, relativePath });
    }
  }
  // `sort` is stable: equally deep paths keep the order the tools were registered in.
  return probes
    .map((probe) => ({ probe, depth: probe.relativePath.split("/").length }))
    .sort((a, b) => b.depth - a.depth)
    .map((entry) => entry.probe);
}

/** Where a plugin manifest can sit, across every registered tool's layout. */
export function pluginManifestProbes(tools: TranslateToolCatalog): readonly DistributionProbe[] {
  return distributionProbesOf(tools, "manifest");
}

/** The tool whose manifest sits where the source plugin's does; `null` when none reads there. */
export function canonFormatOf(tools: TranslateToolCatalog): AiToolId | null {
  const probe = pluginManifestProbes(tools).find(
    (candidate) => candidate.relativePath === SOURCE_PLUGIN_MANIFEST_RELATIVE
  );
  return probe?.format ?? null;
}
