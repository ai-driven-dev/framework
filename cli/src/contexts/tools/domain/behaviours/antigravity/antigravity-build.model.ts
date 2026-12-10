/** Flat only. A skill sits one level under `.agents/skills/`: `agy` expands none nested deeper. */

import {
  agentsIn,
  commandsAsSkills,
  commandsAsSkillsIn,
  flatMcpFileArtifact,
  rulesArtifact,
  skillsIn,
} from "../../../../../shared/domain/materialization/artifact-path.js";
import type {
  AgentMarkdown,
  ToolBuildContract,
} from "../../../../../shared/domain/materialization/build-contract.js";
import type { FlatArtifactLayout } from "../../../../../shared/domain/materialization/flat-paths.js";
import type { AgentFrontmatter } from "../../formats/agents/agent-format.js";
import { portableAgentFrontmatter } from "../../formats/agents/portable-agent.js";
import { flatHooksArtifact } from "../../formats/hooks/flat-routes.js";
import { hostToolNames } from "../../formats/host-tool-names.js";
import { pluginTreeContract } from "../../formats/plugin-tree-contract.js";
import { activationTriggersRule } from "../../formats/rule-frontmatter.js";
import {
  type AntigravityHooks,
  antigravityPluginHooks,
  mergeAntigravityHooks,
} from "./antigravity-hooks.model.js";

export type AntigravityAgentTools = ReadonlyMap<string, string>;

/** A tool with no agy name is dropped (an unknown one may hang agy); inline so empty stays `[]`. */
function agyTools(declared: string[] | undefined, byClaudeTool: AntigravityAgentTools): string {
  const claudeTools = declared ?? [...byClaudeTool.keys()];
  return JSON.stringify(hostToolNames(claudeTools, byClaudeTool));
}

/** An agent's frontmatter as `agy` reads it: the portable keys, and the tools it maps to. */
export function antigravityAgentFrontmatter(agentTools: AntigravityAgentTools): AgentFrontmatter {
  return (frontmatter) => {
    const { tools, ...portable } = portableAgentFrontmatter(frontmatter, String(frontmatter.name));
    return { ...portable, tools: agyTools(tools, agentTools) };
  };
}

function antigravityAgentMarkdown(agentTools: AntigravityAgentTools): AgentMarkdown {
  return { frontmatter: antigravityAgentFrontmatter(agentTools), pluginPrefixedName: true };
}

export function buildAntigravityFlatContract(
  hooks: AntigravityHooks,
  { layout, mcpPath }: { layout: FlatArtifactLayout; mcpPath: string },
  agentTools: AntigravityAgentTools
): ToolBuildContract {
  return {
    manifestFileRelative: null,
    synthesizeManifest: null,
    manifestSchemaName: null,
    artifacts: {
      skills: {
        supported: true,
        source: { kind: "fullTree", srcDir: "skills" },
        placement: skillsIn(layout),
        rewriteSkillName: true,
      },
      agents: {
        supported: true,
        source: { kind: "filteredTree", srcDir: "agents", inputExt: ".md" },
        placement: agentsIn(layout),
        agentMarkdown: antigravityAgentMarkdown(agentTools),
      },
      rules: rulesArtifact(layout, { frontmatter: activationTriggersRule, quote: "double" }),
      commands: commandsAsSkillsIn(layout),
      mcp: flatMcpFileArtifact(mcpPath),
      hooks: flatHooksArtifact(hooks, { tool: "antigravity" }, (existing, shipped) =>
        mergeAntigravityHooks(hooks, existing, shipped)
      ),
    },
    buildMarketplaceCatalog: null,
    buildMarketplaceEntry: null,
  };
}

/** Where `agy` reads a plugin's manifest and its MCP servers, at the plugin's root. */
export interface AntigravityPluginFiles {
  readonly manifest: string;
  readonly mcp: string;
  /** The directory every plugin sits in, from the project root, ending in a slash. */
  readonly pluginsDir: string;
  /** The variable `agy` expands to a plugin's directory. */
  readonly rootVariable: string;
  /** Where the catalog the build writes goes: no host reads it. */
  readonly marketplace: string;
}

/** Limit: a later install or sync rewrites `hooks.json`, losing a person's `enabled` flags. */
export function buildAntigravityPluginTreeContract(
  hooks: AntigravityHooks,
  files: AntigravityPluginFiles,
  agentTools: AntigravityAgentTools
): ToolBuildContract {
  const tree = pluginTreeContract(hooks, {
    manifestRelative: files.manifest,
    marketplaceRelative: files.marketplace,
    agentMarkdown: antigravityAgentMarkdown(agentTools),
    mcpRelative: files.mcp,
    hooksConversion: antigravityPluginHooks(hooks, files.pluginsDir),
  });
  return {
    ...tree,
    pluginRootToken: files.rootVariable,
    // `agy plugin validate`: a plugin loads no commands, so each is a skill in `skills/`.
    artifacts: { ...tree.artifacts, commands: commandsAsSkills({ kind: "relative" }) },
  };
}
