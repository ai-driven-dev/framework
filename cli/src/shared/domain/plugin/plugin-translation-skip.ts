import type { AiToolId } from "../tool.js";

export interface PluginTranslationSkip {
  readonly pluginName: string;
  readonly component: "hooks" | "mcp" | "scripts";
  readonly toolId: AiToolId;
  readonly reason: string;
}

export type ReadonlySkipList = readonly PluginTranslationSkip[];

export function toolWarning(tool: string, warning: string): string {
  return `${tool}: ${warning}`;
}

export function hooksSkip(
  pluginName: string,
  toolId: AiToolId,
  reason: string
): PluginTranslationSkip {
  return { pluginName, component: "hooks", toolId, reason };
}
