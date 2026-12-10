import { artifactPath } from "../../../../shared/domain/materialization/artifact-path.js";
import type {
  SupportedArtifact,
  ToolBuildContract,
} from "../../../../shared/domain/materialization/build-contract.js";
import type { CommandsArtifact } from "../../../../shared/domain/materialization/command-markdown.js";
import { basename } from "../../../../shared/domain/paths.model.js";
import {
  PLUGIN_HOOKS_RELATIVE,
  PLUGIN_MCP_RELATIVE,
} from "../../../../shared/domain/plugin/canon-paths.js";
import type {
  PluginComponentFile,
  PluginDistribution,
} from "../../../../shared/domain/plugin/plugin-distribution.js";
import { PLUGIN_AGENT_INPUT_EXT, PLUGIN_SKILL_ENTRY_FILE } from "../canon-format.js";
import { asSkillFrontmatter, commandSource } from "../rules/command-plan.js";
import type { ComponentPlan } from "../rules/component-pipeline.js";
import { relativeLinks } from "../rules/links.js";

export const isEntry = (relativePath: string): boolean =>
  basename(relativePath) === PLUGIN_SKILL_ENTRY_FILE;

/** Whether a skill file is an entry the tool finds by its folder name, so it carries that name. */
export const namedByFolder = (
  skills: ToolBuildContract["artifacts"]["skills"] | undefined,
  relativePath: string
): true | undefined =>
  skills?.supported && skills.rewriteSkillName && isEntry(relativePath) ? true : undefined;

export function agentFiles(canon: PluginDistribution): PluginComponentFile[] {
  return canon.components.agents.filter((file) =>
    file.relativePath.endsWith(PLUGIN_AGENT_INPUT_EXT)
  );
}

// Only the hooks manifest has a place of its own; a script stays where the plugin ships it.
export function hooksPath(
  artifact: SupportedArtifact,
  plugin: string,
  relativePath: string
): string {
  return relativePath === PLUGIN_HOOKS_RELATIVE
    ? artifactPath(artifact, plugin, relativePath)
    : relativePath;
}

export function convertedHooksFile(
  artifact: SupportedArtifact,
  { relativePath, content }: PluginComponentFile,
  { plugin, carriesRelease }: { readonly plugin: string; readonly carriesRelease: boolean }
): Pick<ComponentPlan, "content" | "shape"> & { readonly warnings: readonly string[] } {
  const { convertHooks, transform } = artifact;
  if (relativePath === PLUGIN_HOOKS_RELATIVE && convertHooks !== undefined) {
    return convertHooks(content, plugin, carriesRelease);
  }
  const shape =
    transform !== undefined && relativePath.endsWith(".json")
      ? (text: string) => transform(text, plugin, basename(relativePath))
      : undefined;
  return { content, shape, warnings: [] };
}

/** A plugin tree loads its commands from where it ships them, or as the skills they are written as. */
export function marketplaceCommands(
  canon: PluginDistribution,
  artifact: CommandsArtifact
): ComponentPlan[] {
  const plugin = canon.manifest.name;
  const { asSkill } = artifact.commandMarkdown;
  return canon.components.commands.map(({ relativePath, content }) => {
    const place = (source: string) => `plugins/${plugin}/${artifactPath(artifact, plugin, source)}`;
    if (!asSkill) {
      return {
        source: relativePath,
        path: place(relativePath),
        content,
        links: relativeLinks(relativePath),
      };
    }
    const skill = commandSource(`${plugin}-${basename(relativePath)}`, { asSkill });
    return {
      source: relativePath,
      path: place(skill),
      content,
      links: relativeLinks(skill),
      shape: asSkillFrontmatter,
      namedAfterFolder: true,
    };
  });
}

export function marketplaceMcp(
  canon: PluginDistribution,
  artifact: SupportedArtifact,
  rootToken: string | undefined
): ComponentPlan[] {
  const plugin = canon.manifest.name;
  return canon.components.mcp.map(({ relativePath, content }) => ({
    source: relativePath,
    path: `plugins/${plugin}/${artifactPath(artifact, plugin, PLUGIN_MCP_RELATIVE)}`,
    content,
    shape: artifact.transform
      ? (text) => artifact.transform?.(text, plugin, PLUGIN_MCP_RELATIVE) ?? text
      : undefined,
    rootToken,
  }));
}
