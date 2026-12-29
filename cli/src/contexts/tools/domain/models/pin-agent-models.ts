import { reshapeFrontmatter } from "../../../../shared/domain/markdown.js";
import type { ToolBuildContract } from "../../../../shared/domain/materialization/build-contract.js";
import type { ModelChoice } from "../../contract/tool-profile.js";
import { type ModelTier, roleTier } from "./agent-models.js";

/** Each agent of a tiered role gets its tier's model; a model the agent declares itself is kept. */
export function pinAgentModels(
  contract: ToolBuildContract,
  modelOf: (tier: ModelTier) => ModelChoice
): ToolBuildContract {
  const agents = contract.artifacts.agents;
  if (!agents.supported) return contract;
  const modelled = (
    frontmatter: Record<string, unknown>,
    fileName: string
  ): Record<string, unknown> => {
    const tier = roleTier(fileName);
    return tier === undefined || frontmatter.model !== undefined
      ? frontmatter
      : { ...frontmatter, ...modelOf(tier) };
  };
  const shape = agents.agentMarkdown;
  if (shape !== undefined) {
    const agentMarkdown = {
      ...shape,
      frontmatter: (
        frontmatter: Record<string, unknown>,
        of: { plugin: string; outName: string }
      ) => shape.frontmatter(modelled(frontmatter, of.outName), of),
    };
    return {
      ...contract,
      artifacts: { ...contract.artifacts, agents: { ...agents, agentMarkdown } },
    };
  }
  const write = agents.transform ?? ((content: string) => content);
  const transform = (content: string, plugin: string, fileName: string): string =>
    write(
      reshapeFrontmatter(content, { frontmatter: (fm) => modelled(fm, fileName) }),
      plugin,
      fileName
    );
  return { ...contract, artifacts: { ...contract.artifacts, agents: { ...agents, transform } } };
}
