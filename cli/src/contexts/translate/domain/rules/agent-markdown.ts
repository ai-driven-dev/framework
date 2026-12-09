import { reshapeFrontmatter } from "../../../../shared/domain/markdown.js";
import type {
  AgentMarkdown,
  SupportedArtifact,
} from "../../../../shared/domain/materialization/build-contract.js";
import { pluginAgentName } from "../../../../shared/domain/materialization/flat-paths.js";
import { type LinkForm, relativeLinks } from "./links.js";

/** Where an agent is written and how its links are read from there. */
export interface AgentPlace {
  readonly plugin: string;
  readonly outName: string;
  readonly from: string;
  readonly resolveTarget?: (pluginRelPath: string) => string;
  readonly unshaped: "carry" | "links";
}

const KEEPS_FRONTMATTER: AgentMarkdown = { frontmatter: (frontmatter) => frontmatter };

export function namedByPlugin(
  frontmatter: Record<string, unknown>,
  shape: AgentMarkdown | undefined,
  at: { readonly plugin: string; readonly outName: string }
): Record<string, unknown> {
  return shape?.pluginPrefixedName
    ? { ...frontmatter, name: pluginAgentName(at.plugin, at.outName) }
    : frontmatter;
}

export function agentContent(content: string, artifact: SupportedArtifact, at: AgentPlace): string {
  const shape = artifact.agentMarkdown;
  if (shape === undefined && artifact.transform) {
    return artifact.transform(content, at.plugin, at.outName);
  }
  if (shape === undefined && at.unshaped === "carry") return content;
  const kept = shape ?? KEEPS_FRONTMATTER;
  return reshapeFrontmatter(content, {
    frontmatter: (frontmatter) =>
      kept.frontmatter(namedByPlugin(frontmatter, kept, at), {
        plugin: at.plugin,
        outName: at.outName,
      }),
    quote: kept.quote,
  });
}

export function agentLinks(artifact: SupportedArtifact, at: AgentPlace): LinkForm | undefined {
  const shaped = artifact.agentMarkdown !== undefined;
  if (!shaped && (artifact.transform !== undefined || at.unshaped === "carry")) return undefined;
  return relativeLinks(at.from, at.resolveTarget);
}
