import { PLUGIN_MCP_RELATIVE } from "../plugin/canon-paths.js";
import type {
  ArtifactPlacement,
  FlatHooksBridge,
  RuleMarkdown,
  SupportedArtifact,
} from "./build-contract.js";
import type { CommandMarkdown } from "./command-markdown.js";
import {
  belowSection,
  flatAgentFilePath,
  flatHooksRoutePath,
  flatRulesPlacement,
  flatSectionPath,
  flatSkillPath,
  genericFlatHooksFile,
  rulesGlobOf,
} from "./flat-paths.js";

export const skillsIn = (layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"]) =>
  ({ kind: "layout", layout, of: "skill" }) as const;

export const agentsIn = (layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"]) =>
  ({ kind: "layout", layout, of: "agent" }) as const;

export const rulesIn = (layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"]) =>
  ({ kind: "layout", layout, of: "rule" }) as const;

export const commandsIn = (layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"]) =>
  ({ kind: "layout", layout, of: "command" }) as const;

/** A command written as a file, where `commandsIn` the tool's layout places it. */
export const commandsArtifact = (
  layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"],
  commandMarkdown: CommandMarkdown
) =>
  ({
    supported: true,
    source: { kind: "fullTree", srcDir: "commands" },
    placement: commandsIn(layout),
    commandMarkdown,
  }) as const;

/** A tool that loads no command file but invokes a skill by name: each command is written as one. */
export const commandsAsSkills = (placement: ArtifactPlacement) =>
  ({
    supported: true,
    source: { kind: "fullTree", srcDir: "commands" },
    placement,
    commandMarkdown: { namePrefix: "", linkSyntax: [], asSkill: true },
  }) as const;

export const commandsAsSkillsIn = (
  layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"]
) => commandsAsSkills(skillsIn(layout));

/** Their frontmatter is kept as shipped unless `ruleMarkdown` converts it. */
export const rulesArtifact = (
  layout: Extract<ArtifactPlacement, { kind: "layout" }>["layout"],
  ruleMarkdown?: RuleMarkdown
) =>
  ({
    supported: true,
    source: { kind: "fullTree", srcDir: "rules" },
    placement: rulesIn(layout),
    ...(ruleMarkdown === undefined ? {} : { ruleMarkdown }),
  }) as const;

export const flatMcpFileArtifact = (mcpPath: string, serversKey = "mcpServers") =>
  ({
    supported: true,
    source: { kind: "configFile", srcPath: PLUGIN_MCP_RELATIVE },
    placement: { kind: "file", at: mcpPath },
    mcpServersKey: serversKey,
  }) as const;

export function artifactPath(artifact: SupportedArtifact, plugin: string, relPath: string): string {
  const { placement } = artifact;
  switch (placement.kind) {
    case "layout":
      return layoutPath(placement, plugin, relPath);
    case "relative":
      return relPath;
    case "file":
      return placement.at;
    case "agentFiles":
      return `${placement.dir}/${relPath.replace(/^agents\//, "").replace(/\.md$/, placement.ext)}`;
    case "hooks":
      return flatHooksRoutePath(placement, plugin, relPath);
  }
}

export function hooksFilePath(
  file: NonNullable<SupportedArtifact["hooksFile"]>,
  plugin: string
): string {
  return "shared" in file.at ? file.at.shared : genericFlatHooksFile(file.at.own, plugin);
}

export function hooksBridgeFilePath(bridge: FlatHooksBridge, plugin: string): string {
  return `${bridge.dir}${plugin}-hooks.js`;
}

function layoutPath(
  { layout, of }: Extract<ArtifactPlacement, { kind: "layout" }>,
  plugin: string,
  relPath: string
): string {
  if (of === "agent") return flatAgentFilePath(layout, plugin, relPath);
  if (of === "rule") {
    return flatSectionPath(layout, "rules", { plugin, name: belowSection("rules", relPath) });
  }
  if (of === "command") {
    return flatSectionPath(layout, "commands", { plugin, name: relPath });
  }
  return flatSkillPath(layout, plugin, relPath);
}

/** For a rules artifact that sits at the top of a folder, the one place a config can name them. */
export function placedRulesGlobOf(
  rules: SupportedArtifact | { readonly supported: false } | undefined,
  plugin: string,
  paths: Iterable<string>
): string | null {
  if (rules === undefined || !rules.supported || rules.placement.kind !== "layout") return null;
  return rulesGlobOf(flatRulesPlacement(rules.placement.layout, plugin), paths);
}
