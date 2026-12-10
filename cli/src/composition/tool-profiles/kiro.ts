// biome-ignore lint/correctness/noUnresolvedImports: a source text the bundler inlines, never run here
import adapter from "../../../assets/hooks-runtime/host-kiro.cjs";
import { buildKiroFlatContract } from "../../contexts/tools/domain/behaviours/kiro/kiro-build.model.js";
import { kiroHooksFormat } from "../../contexts/tools/domain/behaviours/kiro/kiro-hooks.model.js";
import { agentFrontmatterOf } from "../../contexts/tools/domain/formats/agents/agent-format.js";
import {
  convertCommandFrontmatter,
  topLevelCommandsUnder,
} from "../../contexts/tools/domain/formats/command.js";
import { declareHooks } from "../../contexts/tools/domain/formats/hooks/declaration.js";
import {
  flatHooksSupport,
  flatProjectHooksDelivery,
} from "../../contexts/tools/domain/formats/hooks/flat-routes.js";
import { inclusionModesRule } from "../../contexts/tools/domain/formats/rule-frontmatter.js";
import { contract } from "../../contexts/tools/domain/profile/contract-builders.js";
import { defineAiTool } from "../../contexts/tools/domain/profile/define-tool.js";
import { installUnder } from "../../contexts/tools/domain/profile/tool-suffix.js";
import { flatPlacement } from "../../contexts/tools/domain/sections/layout-section.js";
import type { AgentMarkdown } from "../../shared/domain/materialization/build-contract.js";
import {
  type FlatArtifactLayout,
  flatArtifactLayout,
} from "../../shared/domain/materialization/flat-paths.js";

const DIRECTORY = ".kiro/";
const TOOL_SUFFIX = ".kiro.md";
const STEERING = "steering/";
/** Kiro lists a prompt of `.kiro/prompts/` as `/<file stem>`; its docs document no frontmatter. */
const PROMPTS = `${DIRECTORY}prompts/`;
const MCP_PATH = `${DIRECTORY}settings/mcp.json`;

/** `tools: ["*"]` would widen a plugin agent's list, yet none declares one; model ids differ. */
const AGENT_FRONTMATTER = agentFrontmatterOf({
  keep: ["name", "description"],
  set: { tools: ["*"] },
});

const AGENT_MARKDOWN: AgentMarkdown = {
  frontmatter: AGENT_FRONTMATTER,
  pluginPrefixedName: true,
};

/** A skill's `name` must equal its folder, so the folder carries the plugin. */
const KIRO_FLAT_LAYOUT: FlatArtifactLayout = flatArtifactLayout(DIRECTORY, {
  skills: "single-level",
  rules: "top-level",
  rulesDir: `${DIRECTORY}${STEERING}`,
  commandsDir: PROMPTS,
  agent: { ext: ".md" },
});

const FLAT_PLACEMENT = flatPlacement({ namespacePrefix: "aidd-", artifacts: KIRO_FLAT_LAYOUT });

/** `Delete` and `PowerShell` rest on vendor docs alone; each tag gets its own hook, no regex. */
const MATCHER_TOOLS: ReadonlyMap<string, string> = new Map([
  ["Write", "write"], // seen matching fs_write and str_replace
  ["Edit", "write"],
  ["Delete", "write"],
  ["Bash", "shell"], // seen matching execute_bash
  ["Shell", "shell"],
  ["PowerShell", "shell"],
]);

const hooks = declareHooks(
  { toolId: "kiro", directory: DIRECTORY, adapter },
  {
    // Only events with a captured payload ship; SessionEnd fired in one of six runs: skipped.
    undeclaredEvents: "skipped",
    events: {
      SessionStart: "SessionStart",
      UserPromptSubmit: "UserPromptSubmit",
      PreToolUse: "PreToolUse",
      PostToolUse: "PostToolUse",
      Stop: "Stop",
      SubagentStop: "SubagentStop",
    },
    toolNames: MATCHER_TOOLS,
    // Kiro loads every `.kiro/hooks/*.json`: all plugins' entries share AIDD's one file.
    flat: { scriptsDir: `${DIRECTORY}hooks/`, sharedFile: `${DIRECTORY}hooks/aidd.json` },
  }
);

const hooksDelivery = flatProjectHooksDelivery(
  flatHooksSupport(hooks),
  hooks.flat,
  kiroHooksFormat(hooks)
);

export const kiro = defineAiTool({
  toolId: "kiro",
  directory: DIRECTORY,
  toolSuffix: TOOL_SUFFIX,
  displayName: "Kiro",
  signalDir: null,
  hooks,
  buildContracts: {
    flat: contract(
      buildKiroFlatContract,
      hooks,
      {
        layout: KIRO_FLAT_LAYOUT,
        mcpPath: MCP_PATH,
        commandMarkdown: {
          namePrefix: FLAT_PLACEMENT.namespacePrefix,
          unnamed: true,
          linkSyntax: [],
        },
      },
      AGENT_MARKDOWN
    ),
  },

  capabilities: {
    agents: { format: "markdown", frontmatter: AGENT_FRONTMATTER },
    skills: { directory: DIRECTORY },
    rules: {
      buildInstallPath: installUnder(DIRECTORY, TOOL_SUFFIX, STEERING),
      convertFrontmatter: inclusionModesRule,
    },
    commands: {
      buildInstallPath: topLevelCommandsUnder(PROMPTS, FLAT_PLACEMENT.namespacePrefix),
      convertFrontmatter: convertCommandFrontmatter,
    },
    hooks: { delivery: hooksDelivery },
    layout: FLAT_PLACEMENT,
  },

  linkSyntax: [],
});
