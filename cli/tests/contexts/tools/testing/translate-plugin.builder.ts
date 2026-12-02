import { createPluginTranslation } from "../../../../src/composition/contexts/translate.js";
import type { ToolProfile } from "../../../../src/contexts/tools/contract/tool-profile.js";
import type { TranslateDistributionResult } from "../../../../src/contexts/translate/application/translate-distribution.use-case.js";
import type { PluginDistribution } from "../../../../src/shared/domain/plugin/plugin-distribution.js";
import { registeredTools } from "../../../shared/testing/registered-tools.builder.js";

export function translatePlugin(
  distribution: PluginDistribution,
  tool: ToolProfile
): TranslateDistributionResult {
  return createPluginTranslation(registeredTools()).execute({ distribution, tool });
}

export function translatePluginIntoProject(
  distribution: PluginDistribution,
  tool: ToolProfile
): TranslateDistributionResult {
  const result = translatePlugin(distribution, tool);
  const location = tool.kind === "ai" ? tool.projectHooksDelivery() : null;
  const { manifest, scripts } = result.projectHooks;
  if (location === null || manifest === null) return result;
  const merged = location.format.merge(null, manifest, distribution.manifest.name).content;
  return {
    ...result,
    files: [...result.files, ...scripts, { relativePath: location.relativePath, content: merged }],
  };
}
