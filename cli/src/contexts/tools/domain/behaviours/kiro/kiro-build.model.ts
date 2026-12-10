/** Flat only. A skill sits one level under `.kiro/skills/`, its folder named as its `name`. */

import {
  agentsIn,
  commandsIn,
  flatMcpFileArtifact,
  rulesArtifact,
  skillsIn,
} from "../../../../../shared/domain/materialization/artifact-path.js";
import type {
  AgentMarkdown,
  ToolBuildContract,
} from "../../../../../shared/domain/materialization/build-contract.js";
import type { CommandMarkdown } from "../../../../../shared/domain/materialization/command-markdown.js";
import type { FlatArtifactLayout } from "../../../../../shared/domain/materialization/flat-paths.js";
import { flatHooksArtifact } from "../../formats/hooks/flat-routes.js";
import { inclusionModesRule } from "../../formats/rule-frontmatter.js";
import { type KiroHooks, mergeKiroHooks } from "./kiro-hooks.model.js";

export interface KiroFlatPaths {
  readonly layout: FlatArtifactLayout;
  readonly mcpPath: string;
  readonly commandMarkdown: CommandMarkdown;
}

export function buildKiroFlatContract(
  hooks: KiroHooks,
  { layout, mcpPath, commandMarkdown }: KiroFlatPaths,
  agentMarkdown: AgentMarkdown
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
        agentMarkdown,
      },
      rules: rulesArtifact(layout, { frontmatter: inclusionModesRule, quote: "double" }),
      commands: {
        supported: true,
        source: { kind: "fullTree", srcDir: "commands" },
        placement: commandsIn(layout),
        commandMarkdown,
      },
      mcp: flatMcpFileArtifact(mcpPath),
      hooks: flatHooksArtifact(hooks, { tool: "kiro" }, (existing, shipped) =>
        mergeKiroHooks(hooks, existing, shipped)
      ),
    },
    buildMarketplaceCatalog: null,
    buildMarketplaceEntry: null,
  };
}
