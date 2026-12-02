import type { AiToolId } from "../../../shared/domain/tool.js";
import type { ToolCatalog } from "../../tools/contract/tool-catalog.js";
import {
  FRAMEWORK_BUILD_MODES,
  type FrameworkBuildMode,
} from "../../tools/contract/tool-profile.js";

/** An alias, not its own union: a new tool is a new target by construction. */
export type FrameworkBuildTarget = AiToolId;

export interface FrameworkBuildTargetMode {
  readonly target: FrameworkBuildTarget;
  readonly mode: FrameworkBuildMode;
}

/** Takes the catalog explicitly so the rule can be probed with synthetic tools. */
export function buildTargetModesOf(tools: ToolCatalog): readonly FrameworkBuildTargetMode[] {
  const pairs: FrameworkBuildTargetMode[] = [];
  for (const target of tools.idsInCanonicalOrder("ai")) {
    const profile = tools.aiProfile(target);
    for (const mode of FRAMEWORK_BUILD_MODES) {
      if (profile.buildContract(mode) !== null) pairs.push({ target, mode });
    }
  }
  return pairs;
}

/** Every target with at least one supported build mode. */
export function supportedBuildTargets(tools: ToolCatalog): readonly FrameworkBuildTarget[] {
  return [...new Set(buildTargetModesOf(tools).map((entry) => entry.target))];
}

export interface FrameworkBuildRequest {
  readonly sourceDir: string;
  readonly outDir: string;
  readonly target: FrameworkBuildTarget;
  /** Output layout. Defaults to "marketplace" (Mode A) when absent. */
  readonly mode?: FrameworkBuildMode;
}

export interface BuildPluginResult {
  readonly name: string;
  readonly filesWritten: number;
  readonly skippedSections: readonly string[];
}

export interface FrameworkBuildResult {
  readonly outDir: string;
  readonly plugins: readonly BuildPluginResult[];
  readonly totalFiles: number;
}
