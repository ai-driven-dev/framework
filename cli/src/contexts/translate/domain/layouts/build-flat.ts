import { artifactPath } from "../../../../shared/domain/materialization/artifact-path.js";
import type {
  SupportedArtifact,
  ToolBuildContract,
} from "../../../../shared/domain/materialization/build-contract.js";
import type { CommandsArtifact } from "../../../../shared/domain/materialization/command-markdown.js";
import { basename } from "../../../../shared/domain/paths.model.js";
import { PLUGIN_HOOKS_RELATIVE } from "../../../../shared/domain/plugin/canon-paths.js";
import type {
  PluginComponentFile,
  PluginDistribution,
} from "../../../../shared/domain/plugin/plugin-distribution.js";
import { flatAgentPath, flatCommandFolders, flatLinkTarget } from "../flat-layout.js";
import { agentLinks } from "../rules/agent-markdown.js";
import { commandSource, flatCommandPlan } from "../rules/command-plan.js";
import { agentShape, type ComponentPlan } from "../rules/component-pipeline.js";
import { foldsFlatMcp } from "../rules/flat-mcp.js";
import { relativeLinks } from "../rules/links.js";
import { flatHooks } from "./build-flat-hooks.js";
import { flatRules } from "./build-flat-rules.js";
import { agentFiles, namedByFolder } from "./build-shared.js";

/** A flat build's files and its bridge's warnings; the sink merges its MCP and hooks file. */
export function buildFlatPlans(canon: PluginDistribution, contract: ToolBuildContract) {
  const { agents, commands, hooks, rules, skills } = contract.artifacts;
  const hookPlans = hooks.supported ? flatHooks(canon, hooks) : { plans: [], warnings: [] };
  return {
    plans: [
      ...flatCommandFiles(canon, contract),
      ...(commands?.supported ? flatSlashCommands(canon, contract, commands) : []),
      ...(agents.supported ? flatAgents(canon, contract, agents) : []),
      ...hookPlans.plans,
      ...(skills.supported ? flatSkills(canon, contract, skills) : []),
      ...(rules?.supported ? flatRules(canon, rules) : []),
    ],
    warnings: hookPlans.warnings,
  };
}

/** Only the folders a command names, never every extra folder. */
function flatCommandFiles(canon: PluginDistribution, contract: ToolBuildContract): ComponentPlan[] {
  const { hooks } = contract.artifacts;
  const plugin = canon.manifest.name;
  const commands = [
    ...(hooks.supported ? canon.components.hooks.filter(isHooksManifest) : []),
    ...(foldsFlatMcp(contract) ? canon.components.mcp : []),
  ];
  const folders = new Set(
    commands.flatMap((file) => flatCommandFolders(contract, file.content, plugin))
  );
  return canon.files
    .filter(
      ({ relativePath }) => folders.has(relativePath.split("/")[0]) && relativePath.includes("/")
    )
    .map(({ relativePath, content }) => ({
      source: relativePath,
      path: `${plugin}/${relativePath}`,
      content,
    }));
}

/** A plugin's commands, each placed, named and linked as an install of them is. */
function flatSlashCommands(
  canon: PluginDistribution,
  contract: ToolBuildContract,
  artifact: CommandsArtifact
): ComponentPlan[] {
  const plugin = canon.manifest.name;
  const { commandMarkdown } = artifact;
  return canon.components.commands.map((file) =>
    flatCommandPlan(file, {
      plugin,
      path: artifactPath(artifact, plugin, commandSource(file.relativePath, commandMarkdown)),
      prefix: commandMarkdown.namePrefix,
      linkSyntax: commandMarkdown.linkSyntax,
      unnamed: commandMarkdown.unnamed,
      asSkill: commandMarkdown.asSkill,
      target: (rel) => flatLinkTarget(contract, plugin, rel),
    })
  );
}

const isHooksManifest = (file: PluginComponentFile): boolean =>
  file.relativePath === PLUGIN_HOOKS_RELATIVE;

function flatAgents(
  canon: PluginDistribution,
  contract: ToolBuildContract,
  artifact: SupportedArtifact
): ComponentPlan[] {
  const plugin = canon.manifest.name;
  return agentFiles(canon).map((file) => ({
    ...flatAgentPlan(file, { plugin, contract, artifact, unshaped: "links" }),
    guard: { plugin, name: file.relativePath },
  }));
}

/** An agent in a flat layout, placed, linked and shaped as a build and an install share. */
export function flatAgentPlan(
  { relativePath, content }: PluginComponentFile,
  at: {
    plugin: string;
    contract: ToolBuildContract;
    artifact: SupportedArtifact;
    /** An agent the tool does not reshape: a build rewrites its links, an install carries it. */
    unshaped: "links" | "carry";
  }
): ComponentPlan {
  const { plugin, contract, artifact, unshaped } = at;
  const base = basename(relativePath);
  const path = flatAgentPath(artifact, plugin, base);
  const place = {
    plugin,
    outName: base,
    from: path,
    resolveTarget: (rel: string) => flatLinkTarget(contract, plugin, rel),
    unshaped,
  } as const;
  return {
    source: relativePath,
    path,
    content,
    links: agentLinks(artifact, place),
    shape: agentShape(artifact, place),
  };
}

/** How a flat layout reads a skill's links: relative to where the skill lands. */
export function flatSkillLinks(
  contract: ToolBuildContract,
  plugin: string,
  path: string
): ComponentPlan["links"] {
  return relativeLinks(path, (rel) => flatLinkTarget(contract, plugin, rel));
}

function flatSkills(
  canon: PluginDistribution,
  contract: ToolBuildContract,
  artifact: SupportedArtifact
): ComponentPlan[] {
  const plugin = canon.manifest.name;
  return canon.components.skills.map(({ relativePath, content }) => {
    const path = artifactPath(artifact, plugin, relativePath);
    if (!relativePath.endsWith(".md")) return { source: relativePath, path, content };
    return {
      source: relativePath,
      path,
      content,
      guard: { plugin, name: relativePath.slice("skills/".length) },
      links: flatSkillLinks(contract, plugin, path),
      namedAfterFolder: namedByFolder(artifact, relativePath),
    };
  });
}
